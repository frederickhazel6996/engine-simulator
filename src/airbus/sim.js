// Trent XWB-84 model: start-up, thrust lever, reverse thrust and a flight from the gate to cruise and back.
// Published by EASA (E.111): take-off thrust 374.5 kN, 100 % shaft speeds, temperature limits. Rolls-Royce: bypass 9.6, pressure ratio 50.
// The curves between idle and take-off are estimates.
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  mix = (a, b, k) => a + (b - a) * k;
export const SPEC = {
  thrust: 374.5, // kN, take-off, for five minutes
  rpm: [2700, 8200, 12600], // 100 % of the LP, IP and HP shafts
  bypass: 9.6,
  ratio: 50,
  air: 1436, // kg/s
  mass: 7277, // kg, dry
  tgt: 900, // °C, take-off limit
  cont: 850,
};
const TOP = 0.985, // N1 at take-off
  IDLE = 0.2;

// temperature in °C and pressure as a share of sea level, at a height in km
export const airTemp = (h) => (h < 11 ? 15 - 6.5 * h : -56.5);
export const airPress = (h) => (h < 11 ? (1 - (6.5 * h) / 288.15) ** 5.256 : 0.2234 * Math.exp(-(h - 11) / 6.34));

// Seconds in a real start. Published start timings are not available, so these are typical for a big engine.
export const STEPS = [
  {
    at: 0,
    name: 'Air to the starter',
    text: 'Air from the small engine in the tail spins the air turbine starter. Through the gearbox it turns only the innermost shaft.',
    look: 'starter',
  },
  {
    at: 8,
    name: 'The other shafts wake up',
    text: 'Air drawn through the core starts to turn the middle shaft, then the fan. Nothing but air connects the three.',
    look: 'ipc',
  },
  {
    at: 18,
    name: 'Igniters spark',
    text: 'Two igniters begin to spark in the combustor. You can hear them tick.',
    look: 'igniters',
  },
  {
    at: 21,
    name: 'Fuel on',
    text: 'Fuel sprays from 20 nozzles and lights. The temperature behind the turbine jumps.',
    look: 'fuel',
  },
  {
    at: 34,
    name: 'Starter lets go',
    text: 'The turbines now make more power than the compressors need, so the starter disconnects.',
    look: 'hpt',
  },
  {
    at: 42,
    name: 'Up to idle',
    text: 'The engine speeds up on its own and settles at idle.',
    look: 'fan',
  },
];
const DONE = 50,
  RATE = 3; // a normal start runs three times faster than real life

// Flight, played faster than real life: [seconds, height km, speed m/s, lever, reverse]
const TRIPS = {
  takeoff: {
    end: 'cruise',
    keys: [
      [0, 0, 0, 0, 0],
      [1, 0, 0, 100, 0],
      [6, 0, 4, 100, 0],
      [19, 0, 82, 100, 0],
      [21, 0.015, 86, 100, 0],
      [27, 0.45, 100, 96, 0],
      [34, 2.2, 140, 92, 0],
      [52, 11.9, 251, 90, 0],
      [56, 11.9, 251, 84, 0],
    ],
  },
  landing: {
    end: 'gate',
    keys: [
      [0, 11.9, 251, 84, 0],
      [2.5, 11.9, 248, 4, 0],
      [19, 1.6, 120, 6, 0],
      [21, 1.1, 100, 34, 0],
      [29, 0.05, 74, 34, 0],
      [31, 0, 72, 0, 0],
      [32, 0, 70, 0, 1],
      [34.5, 0, 62, 100, 1],
      [40, 0, 24, 100, 1],
      [41, 0, 20, 0, 1],
      [43, 0, 10, 0, 0],
      [46, 0, 0, 0, 0],
    ],
  },
};

export class Trent {
  constructor() {
    this.state = 'off'; // off, starting, running, stopping
    this.t = 0; // real seconds since the start button
    this.rate = RATE;
    this.lever = 0; // 0 idle to 1 take-off
    this.n1 = 0;
    this.n2 = 0;
    this.n3 = 0;
    this.tgt = 15;
    this.lit = 0; // how well the combustor burns
    this.spark = 0;
    this.air = 0; // air to the starter
    this.rev = false; // reverse asked for
    this.sleeve = 0; // 0 stowed, 1 fully open
    this.h = 0; // km
    this.v = 0; // m/s
    this.gone = 0; // metres travelled
    this.trip = null;
    this.phase = 'gate'; // gate, takeoff, cruise, landing
    this.used = 0;
    this.events = [];
  }
  start() {
    if (this.state === 'starting' || this.state === 'running') return;
    this.state = 'starting';
    this.t = 0;
    this.used = 0;
    this.events.push('air');
  }
  stop() {
    if (this.state === 'off' || this.state === 'stopping') return;
    this.state = 'stopping';
    this.t = 0;
    this.events.push('cut');
  }
  get stage() {
    return this.state === 'starting' ? STEPS.findLastIndex((s) => this.t >= s.at) : -1;
  }
  get goal() {
    // on the ground reverse thrust is held to a lower fan speed
    const top = this.sleeve > 0.02 || this.rev ? (this.sleeve > 0.9 && this.rev ? 0.74 : IDLE) : TOP;
    return mix(IDLE + 0.12 * clamp(this.h / 11), top, this.lever ** 0.8);
  }
  fly(kind) {
    this.trip = { ...TRIPS[kind], t: 0, i: 0 };
    this.phase = kind;
    if (kind === 'takeoff') this.h = this.v = 0;
  }
  // stop following the flight and hold a height
  hold(h) {
    this.trip = null;
    this.h = h;
    this.v = h > 0 ? 95 + 156 * clamp(h / 11) : 0;
    this.phase = h > 0 ? 'cruise' : 'gate';
    if (h > 0) this.rev = false;
  }
  step(dt) {
    const go = (k, v, tau, d = dt) => (this[k] += (v - this[k]) * (1 - Math.exp(-d / tau)));
    if (this.trip) {
      const T = this.trip,
        K = T.keys;
      T.t += dt;
      while (T.i < K.length - 2 && T.t > K[T.i + 1][0]) T.i++;
      const a = K[T.i],
        b = K[T.i + 1],
        k = clamp((T.t - a[0]) / (b[0] - a[0]));
      this.h = mix(a[1], b[1], k);
      this.v = mix(a[2], b[2], k);
      this.lever = mix(a[3], b[3], k) / 100;
      this.rev = !!a[4];
      if (!T.up && T.end === 'cruise' && this.h > 0) {
        T.up = true;
        this.events.push('liftoff');
      }
      if (!T.down && T.end === 'gate' && this.h === 0) {
        T.down = true;
        this.events.push('touchdown');
      }
      if (T.t >= K.at(-1)[0]) {
        this.trip = null;
        this.phase = T.end;
        this.events.push(T.end);
      }
    }
    this.gone += this.v * dt;
    if (this.state === 'starting') {
      const d = dt * this.rate,
        was = this.t;
      this.t += d;
      const t = this.t,
        at = (s) => was < s && t >= s;
      go('air', t < 34 ? 1 : 0, 0.8, d);
      if (at(18)) this.events.push('spark');
      if (at(21)) this.events.push('light');
      go('spark', t > 18 && t < 34 ? 1 : 0, 0.3, d);
      go('lit', t > 21 ? 0.35 : 0, 1, d);
      const up = clamp((t - 21) / 27),
        s = up * up * (3 - 2 * up);
      go('n3', t < 21 ? 0.3 : mix(0.3, 0.635, s), t < 21 ? 7 : 1.6, d);
      go('n2', t < 5 ? 0 : mix(0.1, 0.45, s) * clamp((t - 5) / 9), 2.4, d);
      go('n1', t < 9 ? 0 : mix(0.035, IDLE, s) * clamp((t - 9) / 9), 3, d);
      go('tgt', t < 21 ? 15 + 4 * this.n3 : t < 30 ? 560 : 430, t < 30 ? 4 : 5, d);
      if (t >= DONE) {
        this.state = 'running';
        this.rate = RATE;
      }
    } else if (this.state === 'running') {
      // big fans gain speed slowly at first
      const d = this.goal - this.n1;
      this.n1 += clamp(d * dt * 2.6, -dt * (0.05 + 0.22 * this.n1), dt * (0.035 + 0.3 * this.n1 * (1.15 - this.n1)));
      const x = clamp((this.n1 - IDLE) / (TOP - IDLE)),
        push = clamp(d * 2.2, -0.25, 0.4); // extra fuel while speeding up
      go('n3', 0.635 + 0.345 * clamp(x + push * 0.5) ** 0.6, 0.6);
      go('n2', 0.45 + 0.55 * x ** 0.75, 0.5);
      go('lit', clamp(0.35 + 0.65 * x + push * 0.4), 0.15);
      go('tgt', 430 + 425 * x ** 1.25 + 150 * push - 6 * this.h, 1.2);
      go('spark', 0, 0.2);
      go('air', 0, 0.3);
    } else {
      const wind = (this.v / 250) * 0.3; // in flight the wind keeps it turning
      go('lit', 0, 0.12);
      go('spark', 0, 0.1);
      go('air', 0, 0.4);
      go('n3', wind * 0.5, 3.2);
      go('n2', wind * 0.7, 4.2);
      go('n1', wind, 5.5);
      go('tgt', 15, 12);
      if (this.state === 'stopping' && this.n1 < 0.004 && this.n3 < 0.004) {
        this.state = 'off';
        this.n1 = this.n2 = this.n3 = 0;
        this.events.push('still');
      }
    }
    // the cowl may only open on the ground, near idle, with the engine running
    const may = this.rev && this.h < 0.001 && this.state === 'running' && (this.sleeve > 0 || this.n1 < 0.45);
    const s = this.sleeve;
    this.sleeve = clamp(s + (may ? dt : this.n1 < 0.5 || !this.rev ? -dt : 0) / 1.9);
    if (s === 0 && this.sleeve > 0) this.events.push('unlock');
    if (s < 1 && this.sleeve === 1) this.events.push('open');
    if (s > 0 && this.sleeve === 0) this.events.push('stowed');
    this.used += this.fuel * dt;
  }
  get mach() {
    return this.v / (20.05 * Math.sqrt(273.15 + airTemp(this.h)));
  }
  get rho() {
    return (airPress(this.h) * 288.15) / (273.15 + airTemp(this.h));
  }
  // kN if all the air went out of the back
  get forward() {
    return SPEC.thrust * (this.n1 / TOP) ** 2.1 * this.rho ** 0.85 * (1 - 0.48 * this.mach) * (this.lit > 0.02 ? 1 : 0.15);
  }
  // what the aeroplane feels: with the doors shut most of the fan air pushes forward instead
  get thrust() {
    return this.forward * (1 - 1.35 * this.sleeve);
  }
  get flow() {
    return SPEC.air * (this.n1 / TOP) ** 1.05 * this.rho * (1 + 0.35 * this.mach); // kg/s
  }
  get core() {
    return this.flow / (1 + SPEC.bypass);
  }
  get duct() {
    return this.flow - this.core;
  }
  get fuel() {
    if (this.lit < 0.02) return 0;
    return (this.forward * (7.9 + 6.6 * this.mach)) / 1000 + 0.12 * Math.min(1, this.lit * 3); // kg/s
  }
  get x() {
    return clamp((this.n1 - IDLE) / (TOP - IDLE));
  }
  // pressure ratio of the whole compressor
  get ratio() {
    return 1 + (SPEC.ratio - 1) * (this.n3 / 0.98) ** 6.2;
  }
  get p3() {
    return this.ratio * 1.013 * airPress(this.h) * (1 + 0.2 * this.mach ** 2) ** 3.5; // bar
  }
  get t3() {
    const t = (273.15 + airTemp(this.h)) * (1 + 0.2 * this.mach ** 2);
    return t * this.ratio ** 0.318 - 273.15; // °C, compressor 90 % efficient
  }
  get flame() {
    return this.lit > 0.03 ? this.t3 + 900 * (0.55 + 0.45 * this.lit) : this.t3;
  }
  get oil() {
    return 7 * clamp(this.n3 / 0.98) ** 0.8; // bar
  }
  get rpm() {
    return [this.n1, this.n2, this.n3].map((n, i) => n * SPEC.rpm[i]);
  }
}
