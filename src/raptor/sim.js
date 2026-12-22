// Raptor 3 model: start-up, throttle, thrust with altitude, shutdown.
// Published by SpaceX: 250 tf at sea level, 350 s, mixture 3.6 to 1, nozzle 1.3 m. The rest follows from those or is an estimate.
const G = 9.80665,
  clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  mix = (a, b, k) => a + (b - a) * k;
export const SPEC = {
  thrust: 250 * G, // kN at sea level
  area: (Math.PI * 1.3 ** 2) / 4, // m², nozzle exit
  isp: 350, // s, in vacuum
  ratio: 3.6,
  pc: 350, // bar at full thrust: what this thrust needs with a 34:1 nozzle of this size
  mass: 1525,
};
const PUSH = SPEC.area * 101.325, // kN the air takes away at sea level
  VAC = SPEC.thrust + PUSH, // kN in vacuum
  FLOW = (VAC * 1000) / (SPEC.isp * G); // kg/s

// kPa at a height in km
export function air(h) {
  if (h < 11) return 101.325 * (1 - (6.5 * h) / 288.15) ** 5.256;
  if (h < 20) return 22.632 * Math.exp(-(h - 11) / 6.34);
  return 5.475 * Math.exp(-(h - 20) / 6.9);
}

// The order is how full-flow engines start. SpaceX has not published Raptor's timing, so the seconds are estimates.
export const STEPS = [
  {
    at: 0,
    name: 'Spin the pumps',
    text: 'High-pressure gas blows on both turbines. The pumps have to turn before there is any pressure to burn.',
    look: 'spin',
  },
  { at: 0.7, name: 'Fire the torches', text: 'Spark-lit torch igniters send small flames into both preburners.', look: 'igniter' },
  {
    at: 1.0,
    name: 'Light the oxygen preburner',
    text: 'All of the oxygen meets a little methane. The hot, oxygen-rich gas takes over driving the oxygen pump.',
    look: 'oxpb',
  },
  {
    at: 1.2,
    name: 'Light the methane preburner',
    text: 'Almost all of the methane meets a little oxygen, and drives the methane pump.',
    look: 'fuelpb',
  },
  {
    at: 1.55,
    name: 'Main chamber lights',
    text: 'The two hot gases meet in the main chamber and burn on contact.',
    look: 'injector',
  },
  {
    at: 1.9,
    name: 'Climb to thrust',
    text: 'More pressure drives the pumps harder, and faster pumps make more pressure, until the valves hold it steady.',
    look: 'nozzle',
  },
];
const DONE = 3.1;

export class Raptor {
  constructor() {
    this.state = 'off'; // off, starting, running, stopping
    this.t = 0;
    this.want = 1; // throttle lever, share of full thrust at sea level
    this.x = 0; // chamber pressure as a share of full
    this.ox = 0; // pump speed, share of full
    this.fuel = 0;
    this.gas = 0; // spin gas
    this.torch = 0;
    this.purge = 0; // nitrogen sweeping the lines before start and after cutoff
    this.pbO = 0; // how well each preburner burns
    this.pbF = 0;
    this.after = 0; // methane still burning off after cutoff
    this.alt = 0; // km
    this.climb = 0; // km/s while flying the ascent
    this.tilt = [0, 0]; // degrees
    this.steer = [0, 0];
    this.burn = 0;
    this.used = 0;
    this.events = [];
  }
  start() {
    if (this.state === 'starting' || this.state === 'running') return;
    this.state = 'starting';
    this.t = 0;
    this.burn = 0;
    this.used = 0;
    this.events.push('spin');
  }
  stop() {
    if (this.state === 'off' || this.state === 'stopping') return;
    this.events.push(this.x > 0.1 ? 'cutoff' : 'abort');
    if (this.x > 0.1) this.after = 1;
    this.state = 'stopping';
    this.t = 0;
  }
  // chamber pressure that gives the thrust asked for
  get goal() {
    return (this.want * SPEC.thrust + PUSH) / VAC;
  }
  get stage() {
    if (this.state !== 'starting') return -1;
    return STEPS.findLastIndex((s) => this.t >= s.at);
  }
  step(dt) {
    const was = this.t;
    this.t += dt;
    const at = (s) => this.state === 'starting' && was < s && this.t >= s,
      go = (k, v, tau) => (this[k] += (v - this[k]) * (1 - Math.exp(-dt / tau)));
    if (this.state === 'starting') {
      const t = this.t;
      go('gas', t < 1.5 ? 1 : 0, 0.08);
      go('torch', t > 0.7 && t < 2.2 ? 1 : 0, 0.05);
      go('purge', t < 1.1 ? 1 : 0, 0.1);
      if (at(0.7)) this.events.push('torch');
      if (at(1.0)) this.events.push('preburn');
      if (at(1.2)) this.events.push('preburn');
      if (at(1.55)) this.events.push('ignite');
      go('pbO', t > 1.0 ? 1 : 0, 0.09);
      go('pbF', t > 1.2 ? 1 : 0, 0.09);
      const lit = clamp((t - 1.55) / 0.1),
        up = clamp((t - 1.7) / 1.1),
        s = up * up * (3 - 2 * up);
      go('x', lit * mix(0.13, this.goal, s), 0.07);
      const spin = clamp(t / 0.7) * 0.28 + 0.14 * this.pbO + 0.1 * this.pbF;
      go('ox', Math.max(spin, Math.sqrt(this.x)), 0.12);
      go('fuel', Math.max(spin * 1.05, Math.sqrt(this.x)), 0.12);
      if (t >= DONE) this.state = 'running';
    } else if (this.state === 'running') {
      const d = this.goal - this.x;
      this.x += clamp(d * (1 - Math.exp(-dt / 0.12)), -dt * 0.9, dt * 0.9);
      go('ox', Math.sqrt(this.x), 0.1);
      go('fuel', Math.sqrt(this.x), 0.08);
      go('torch', 0, 0.1);
      go('gas', 0, 0.1);
      go('purge', 0, 0.1);
    } else {
      go('x', 0, 0.1);
      go('pbO', 0, 0.12);
      go('pbF', 0, 0.2);
      go('gas', 0, 0.1);
      go('torch', 0, 0.1);
      go('purge', this.state === 'stopping' && this.t > 0.15 && this.ox > 0.03 ? 1 : 0, 0.12);
      go('ox', 0, 0.75);
      go('fuel', 0, 0.85);
      this.after = Math.max(0, this.after - dt / 2.2);
      if (this.state === 'stopping' && this.ox < 0.01) {
        this.state = 'off';
        this.x = this.ox = this.fuel = 0;
        this.events.push('still');
      }
    }
    if (this.x > 0.05) {
      this.burn += dt;
      this.used += this.flow * dt;
    }
    if (this.climb) {
      this.alt = Math.min(120, this.alt + dt * this.climb * (0.12 + this.alt * 0.14));
      if (this.alt >= 120) {
        this.climb = 0;
        this.events.push('space');
      }
    }
    for (const i of [0, 1]) {
      const d = this.steer[i] - this.tilt[i];
      this.tilt[i] += clamp(d * dt * 9, -dt * 22, dt * 22);
    }
  }
  get air() {
    return air(this.alt);
  }
  get thrust() {
    return this.x < 0.02 ? 0 : Math.max(0, this.x * VAC - SPEC.area * this.air); // kN
  }
  get tf() {
    return this.thrust / G;
  }
  get pc() {
    return this.x * SPEC.pc;
  }
  get flow() {
    return this.x * FLOW; // kg/s
  }
  get oxygen() {
    return (this.flow * SPEC.ratio) / (1 + SPEC.ratio);
  }
  get methane() {
    return this.flow / (1 + SPEC.ratio);
  }
  get isp() {
    return this.x > 0.1 ? (this.thrust * 1000) / (this.flow * G) : 0;
  }
  // exit pressure in kPa, from the area ratio
  get exit() {
    return this.x * 78;
  }
  // preburner gas, °C. A published design study of a Raptor-like engine gives about 810 K on both sides.
  get hotO() {
    return this.pbO > 0.02 ? mix(-180, 537 * (0.72 + 0.28 * Math.sqrt(this.x)), this.pbO) : -180;
  }
  get hotF() {
    return this.pbF > 0.02 ? mix(-160, 541 * (0.72 + 0.28 * Math.sqrt(this.x)), this.pbF) : -160;
  }
  // pump power, MW, scaled from the same study (34 and 28 MW at 300 bar)
  get powO() {
    return 34 * ((this.x * SPEC.pc) / 300) ** 1.5;
  }
  get powF() {
    return 28 * ((this.x * SPEC.pc) / 300) ** 1.5;
  }
  // power in the jet, GW
  get jet() {
    const v = this.x > 0.05 ? (this.thrust * 1000) / this.flow : 0;
    return (0.5 * this.flow * v * v) / 1e9;
  }
  // how far the exhaust spreads: 0 at launch, 1 in space
  get spread() {
    return clamp(Math.log(Math.max(1, (0.8 * this.exit + 12) / Math.max(this.air, 1e-4))) / 11);
  }
}
