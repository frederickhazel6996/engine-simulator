// Engine model: a simple mean-value simulation, tuned to the published figures of the first-generation B58.
export const TUNES = {
  // at to flat: engine speeds over which peak power holds. Boost is an estimate, BMW does not publish it
  i540: { name: '540i, 340 PS', nm: 450, from: 1380, to: 5200, ps: 340, at: 5500, flat: 6500, boost: 0.8 },
  i340: { name: '340i, 326 PS', nm: 450, from: 1380, to: 5000, ps: 326, at: 5500, flat: 6500, boost: 0.8 },
  m140: { name: 'M140i, 340 PS and 500 Nm', nm: 500, from: 1520, to: 4500, ps: 340, at: 5500, flat: 6500, boost: 0.95 },
};
export const REDLINE = 7000,
  IDLE = 700;
// ZF 8HP50, published ratios. Gear 9 stands for reverse. The final drive is not confirmed for this car.
export const REV = 9,
  TOP = 8,
  RATIO = { 1: 5.0, 2: 3.2, 3: 2.143, 4: 1.72, 5: 1.314, 6: 1.0, 7: 0.822, 8: 0.64, 9: 3.456 },
  FINAL = 2.813;
// turbo speed at full boost with the standard turbo, thousands of rpm (estimate)
export const SPIN = 150;
const TYRE = 0.33,
  MASS = 1750,
  G0 = 9.81,
  CDA = 0.62,
  ETA = 0.9,
  INERTIA = 0.3,
  GRIP = 13300; // rolling radius m, car and driver kg, drag area and tyre grip (estimates)
// speed limiter: 250 km/h, 155 mph
const VMAX = 249,
  STALL = 2700; // the converter holds the engine near this speed at full torque with the car standing still (estimate)
export const kmhAt = (gear, rpm) => ((rpm / RATIO[gear] / FINAL) * 2 * Math.PI * TYRE * 60) / 1000;
// firing order 1-5-3-6-2-4, one every 120 degrees: crank angle at which each cylinder fires
export const CYL = 6,
  FIRE = [0, 480, 240, 600, 120, 360];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  lerp = (a, b, t) => a + (b - a) * t,
  W = Math.PI / 30;

// ---------- tuning garage. A setup is what you choose; buildTune turns it into what the engine uses.
// With the standard parts and boost, buildTune gives the published figures unchanged. The rest are estimates.
export const TURBOS = {
  small: { name: 'Small', from: 0.82, tau: 0.65, at: 0.93, cap: 400, spin: 1.07, heat: 1.05 },
  std: { name: 'Standard', from: 1, tau: 1, at: 1, cap: 540, spin: 1, heat: 1 },
  large: { name: 'Large', from: 1.5, tau: 1.75, at: 1.1, cap: 800, spin: 0.84, heat: 0.96 },
};
export const EXHAUSTS = {
  std: { name: 'Standard', top: 0, tau: 1, loud: 0 },
  sport: { name: 'Sport', top: 0.025, tau: 0.94, loud: 0.5 },
  race: { name: 'Straight pipe', top: 0.055, tau: 0.86, loud: 1 },
};
export const stockSetup = (base) => ({ base, boost: TUNES[base].boost, turbo: 'std', exhaust: 'std', limit: REDLINE });
export const isStock = (s) => s.boost === TUNES[s.base].boost && s.turbo === 'std' && s.exhaust === 'std' && s.limit === REDLINE;
const choke = (ps, cap) => (1 + (Math.max(0, ps) / cap) ** 7) ** (-1 / 7); // a turbo can only move so much air
export function buildTune(s) {
  const b = TUNES[s.base],
    t = TURBOS[s.turbo],
    x = EXHAUSTS[s.exhaust],
    press = (1 + s.boost) / (1 + b.boost);
  return {
    ...b,
    from: Math.max(1100, b.from * t.from * press ** 0.5),
    to: b.to * t.at,
    at: b.at * t.at,
    flat: b.flat * t.at,
    boost: s.boost,
    limit: s.limit,
    setup: s,
    base: b,
    press,
    cap: t.cap,
    top: x.top,
    loud: x.loud,
    tau: t.tau * x.tau,
    heat: t.heat,
    spin: t.spin * (s.boost / b.boost) ** 0.42,
  };
}
// full-load torque in Nm with the turbos fully spooled
export function torqueFull(t, rpm) {
  if (!t.setup) return curve(t, rpm);
  const nm = curve(t, rpm) * t.press ** 0.92 * (1 + t.top * clamp(rpm / 6000)),
    ps = (nm * rpm) / 7023.5,
    own = (curve(t.base, rpm) * rpm) / 7023.5;
  return (nm * choke(ps, t.cap)) / choke(own, TURBOS.std.cap);
}
function curve(t, rpm) {
  const peak = (t.ps * 7023.5) / t.at; // Nm at the power peak
  if (rpm < t.from) return lerp(t.nm * 0.46, t.nm, clamp((rpm - 700) / (t.from - 700)) ** 0.8);
  if (rpm < t.to) return t.nm;
  if (rpm < t.at) return lerp(t.nm, peak, (rpm - t.to) / (t.at - t.to));
  if (rpm < t.flat) return (t.ps * 7023.5) / rpm; // power stays level here, so torque falls
  const over = (rpm - t.flat) / t.flat;
  return Math.max(0, ((t.ps * 7023.5) / t.flat) * (1 - 1.6 * over - 3 * over ** 2));
}
export class Engine {
  constructor() {
    Object.assign(this, {
      state: 'off',
      rpm: 0,
      pedal: 0,
      throttle: 0,
      load: 0,
      boost: 0,
      turbo: 0,
      oil: 24,
      water: 22,
      egt: 24,
      oilP: 0,
      torque: 0,
      power: 0,
      fuel: 0,
      map: 1,
      charge: 1, // bar of air the cylinder really traps: Valvetronic lets in less than the manifold offers
      vvt: 0, // 0 to 1: how far the intake valves are allowed to open
      cut: false,
      t: 0,
      theta: 0,
      tune: buildTune(stockSetup('i540')),
      fault: null, // {id, cyl, bank, broke}
      strain: { piston: 0, valve: 0, turbo: 0, clutch: 0 }, // 1 is the most each part can take
      damage: { piston: 0, valve: 0, turbo: 0, clutch: 0, bearing: 0 },
      safe: false, // a test run on paper: nothing breaks
      heldBoost: 0, // bar, just before the driver lifts off
      fuelP: 0,
      air: 0,
      work: Array(CYL).fill(0),
      pull: null,
      run: [],
      glow: 0,
      events: [],
      sinceStart: 0,
      cycles: 0, // engine cycles since the start
      kick: 0, // 0 to 1: how hard the engine is being jolted right now by a fault
      cough: 0, // 0 to 1: fuel missing right now
      nextCough: 0,
      sel: 'N',
      gear: 0,
      v: 0,
      brakePedal: 0,
      brake: 0,
      shift: null,
      locked: false,
      tcs: 0,
      tcsOn: false,
      clutch: 0, // how firmly the converter's lock-up clutch holds
      slip: 1, // converter: 1 is standing still behind a running engine, 0 is no slip
      multiply: 1, // converter: torque out over torque in
      hold: 0,
      t100: null,
      timer: null,
      launch: false,
    });
  }
  start() {
    if (this.fault?.id === 'bearing') {
      this.why = 'The engine has seized. Repair it in the Garage or Diagnose tab';
      this.events.push('deny');
      return;
    }
    if (this.state === 'off') {
      this.select('N');
      this.state = 'cranking';
      this.t = 0;
      this.events.push('crank');
    }
  }
  stop() {
    if (this.state !== 'off') {
      this.state = 'off';
      this.pull = null;
      this.shift = null;
      this.locked = false;
      this.events.push('stop');
    }
  }
  repair() {
    this.fault = null;
    for (const k in this.damage) this.damage[k] = 0;
  }
  has(id) {
    return this.fault?.id === id;
  }
  // cylinders that make no power: 0 to 5
  get dead() {
    const f = this.fault;
    return !f ? [] : f.id === 'misfire' || f.id === 'piston' ? [f.cyl] : f.id === 'valve' ? [f.cyl, (f.cyl + 2) % CYL] : [];
  }
  get bar() {
    return this.boost * this.tune.boost;
  }
  // how hard each part is working, and the damage once it is past its limit
  wear(dt, torque) {
    const s = this.strain,
      now = {
        piston: ((1 + this.bar) / 2.75) ** 1.15 * this.tune.heat * clamp(this.throttle * 1.2) * (this.state === 'running' ? 1 : 0),
        valve: (this.rpm / 7450) ** 4,
        turbo: (this.turbo / 188) ** 2,
        clutch: this.gear ? Math.max(0, torque) / 660 : 0,
      };
    for (const k in s) {
      s[k] += (now[k] - s[k]) * Math.min(1, dt * 9);
      if (now[k] > 1 && !this.safe && !this.fault) {
        this.damage[k] += (now[k] - 1) * dt * 2.6; // the speed limiter ends a full-throttle run early, so damage builds up quickly
        if (this.damage[k] >= 1) this.breakPart(k);
      }
    }
    if (this.has('oil') && this.rpm > 3000 && !this.safe) {
      this.damage.bearing += ((this.rpm - 3000) / 4000) * dt * 0.05;
      if (this.damage.bearing >= 1) this.breakPart('bearing');
    }
  }
  // rough running: missed beats, coughs and an idle that will not settle. Returns how far the idle speed is pushed.
  stumble(dt) {
    const f = this.fault,
      t = this.t;
    if (!f || this.state !== 'running') {
      this.kick = this.cough = 0;
      return 0;
    }
    const was = this.cycles % 1;
    this.cycles += (this.rpm / 120) * dt;
    const at = this.cycles % 1,
      calmer = clamp(1.25 - this.rpm / 5200, 0.25, 1);
    if (this.dead.length) {
      // the missing beat: the crank slows, then the next cylinder shoves it on
      this.kick = Math.exp(-at * 5) * calmer;
      if (at < was && Math.random() < 0.07 + 0.1 * this.throttle) this.events.push('pop'); // unburnt fuel lights in the exhaust
      return -30 + 55 * Math.sin(t * 7.1) * Math.sin(t * 2.9);
    }
    if (f.id === 'fuel') {
      const want = clamp((this.rpm * this.throttle - 1200) / 2600);
      this.nextCough -= dt;
      if (this.nextCough < 0) {
        this.starving = !this.starving;
        this.nextCough = this.starving ? 0.07 + Math.random() * (0.05 + 0.16 * want) : (0.1 + Math.random() * 0.22) * (want > 0.1 ? 1 : 5);
        if (!this.starving && Math.random() < 0.25 + 0.5 * want) this.events.push('pop');
      }
      this.cough += ((this.starving ? 0.65 + 0.35 * want : 0) - this.cough) * Math.min(1, dt * 45);
      this.kick = this.cough;
      return 190 * Math.sin(t * 4.4) + 60 * Math.sin(t * 11.3); // it hunts up and down
    }
    // dry metal and loose parts shake at crank speed
    this.kick =
      ({ oil: 0.3, water: 0.22, wastegate: 0.12, leak: 0.1 }[f.id] || 0) * (0.5 + 0.5 * Math.sin(this.cycles * 4 * Math.PI)) * calmer;
    return f.id === 'oil' ? 35 * Math.sin(t * 5) : 0;
  }
  breakPart(id) {
    this.fault = { id, broke: true, cyl: (Math.random() * CYL) | 0 };
    this.pull = null;
    this.events.push('break');
    if (id === 'bearing') this.stop();
  }
  startPull() {
    if (this.state !== 'running') return false;
    this.select('N');
    this.pull = { phase: 'settle', t: 0 };
    this.run = [];
    return true;
  }
  get kmh() {
    return Math.abs(this.v) * 3.6;
  }
  wheelRpm(g = this.gear) {
    return ((Math.abs(this.v) / TYRE) * RATIO[g] * FINAL) / W;
  } // engine speed the wheels ask for in gear g
  // selector: R, N, D (automatic) or M (manual)
  select(s) {
    if (s === this.sel) return true;
    if ((s === 'R' && this.v > 1.5) || ((s === 'D' || s === 'M') && this.v < -1.5)) {
      this.why = 'Stop the car first, then change direction';
      this.events.push('deny');
      return false;
    }
    const was = this.sel;
    this.sel = s;
    this.pull = null;
    if (s === 'N') {
      this.gear = 0;
      this.shift = null;
      this.locked = false;
    } else if (s === 'R') {
      this.gear = REV;
      this.locked = false;
      this.shift = null;
      this.events.push('clunk');
    } else if (was === 'N' || was === 'R') {
      let g = 1;
      while (g < TOP && this.wheelRpm(g) > 4500) g++;
      this.gear = g;
      this.locked = false;
      this.shift = null;
      this.events.push('clunk');
    }
    return true;
  }
  shiftTo(to) {
    if (!(this.gear >= 1 && this.gear <= TOP) || this.shift || to < 1 || to > TOP || to === this.gear || this.state !== 'running')
      return false;
    if (this.wheelRpm(to) > this.tune.limit - 100) {
      this.why = 'Refused: that gear would over-rev the engine';
      this.events.push('deny');
      return false;
    } // would over-rev
    const up = to > this.gear;
    this.shift = { from: this.gear, to, t: 0, dur: up ? 0.16 : 0.22, up };
    this.hold = up ? 0.45 : 0.35;
    this.events.push(up ? 'up' : 'down');
    return true;
  }
  paddle(d) {
    if (this.sel === 'N' || this.sel === 'R') return false;
    this.sel = 'M';
    return this.shiftTo((this.shift?.to ?? this.gear) + d);
  }
  auto(dt) {
    this.hold -= dt;
    if (this.sel !== 'D' || this.shift || !this.locked || this.hold > 0) return;
    const g = this.gear,
      r = this.wheelRpm(),
      th = this.throttle,
      up = 1700 + (this.tune.limit - 1950) * th ** 1.5;
    const top = this.kmh > VMAX - 12; // no hunting between gears at the limiter
    if (!top && th > 0.85 && g > 1 && r < 4200) {
      let k = g;
      while (k > 1 && this.wheelRpm(k - 1) < 5900) k--;
      if (k < g) return void this.shiftTo(k);
    }
    if (g < TOP && r > up && this.brake < 0.1 && this.wheelRpm(g + 1) > 1150) this.shiftTo(g + 1);
    else if (
      !top &&
      g > 1 &&
      r < Math.max(1150 + 2450 * th, this.brake > 0.4 ? 2100 : 0) &&
      this.wheelRpm(g - 1) < Math.max(up - 250, this.brake > 0.4 ? 5200 : 0)
    )
      this.shiftTo(g - 1);
  }
  coast(dt, F = 0, meff = MASS) {
    // road loads on the car, plus drive force F in newtons
    const v = this.v,
      s = Math.sign(v),
      res = 0.6 * CDA * v * v + (Math.abs(v) > 0.02 ? 0.013 * MASS * G0 : 0) + this.brake * MASS * G0 * 1.05;
    let nv = v + (F / meff) * dt;
    const dv = (res / meff) * dt;
    nv = Math.abs(nv) <= dv ? 0 : nv - Math.sign(nv) * dv;
    if (s && Math.sign(nv) === -s && !F) nv = 0;
    this.v = nv;
  }
  drive(dt, T) {
    // T = engine torque at the crank in Nm
    const dir = this.gear === REV ? -1 : 1,
      lim = (F) => {
        const c = Math.max(-GRIP, Math.min(GRIP, F));
        this.tcsOn = F > GRIP * 1.06;
        return c;
      };
    if (this.shift) {
      const h = this.shift;
      h.t += dt;
      const k = Math.min(1, h.t / h.dur),
        e = k * k * (3 - 2 * k),
        g = lerp(RATIO[h.from], RATIO[h.to], e) * FINAL;
      this.rpm = lerp(this.wheelRpm(h.from), this.wheelRpm(h.to), e);
      this.clutch = Math.abs(2 * k - 1);
      this.coast(dt, lim(((Math.max(T, -60) * g * ETA) / TYRE) * (h.up ? 0.6 : 0.25)));
      if (k >= 1) {
        this.gear = h.to;
        this.shift = null;
        this.locked = true;
      }
      return;
    }
    const g = RATIO[this.gear] * FINAL,
      wIn = ((dir * this.v) / TYRE) * g,
      w = this.rpm * W;
    if (this.locked && this.has('clutch') && this.throttle > 0.25) this.locked = false;
    if (this.locked) {
      this.clutch = 1;
      this.slip = 0;
      this.multiply = 1;
      this.coast(dt, dir * lim((T * g * ETA) / TYRE), MASS + (INERTIA * g * g) / TYRE ** 2);
      this.rpm = this.wheelRpm();
      if (this.rpm < 1050 || (this.brake > 0.8 && this.rpm < 1300)) {
        this.locked = false;
        this.clutch = 0;
        this.rpm = Math.max(this.rpm, 900);
      }
      return;
    }
    // the torque converter: oil carries the drive, and multiplies torque while the car is slow
    if (this.gear > 1 && this.gear < REV && this.v < 3) {
      this.gear = 1;
      return;
    } // the gearbox goes back to first by itself
    const standing = Math.abs(this.v) < 0.6;
    this.launch = standing && this.brake > 0.4 && this.throttle > 0.5;
    const stopped = Math.max(0.001, w),
      ratio = clamp(wIn / stopped, 0, 1.2);
    // oil thrown by the pump: grows with the square of engine speed, and fades as the turbine catches up
    let push =
      this.tune.base.nm * (this.rpm / STALL) ** 2 * (ratio < 1 ? clamp((1 - ratio) / 0.32) ** 0.7 : -clamp((ratio - 1) / 0.2) * 0.5);
    this.multiply = 1 + 0.95 * clamp(1 - ratio / 0.85);
    // once the car rolls, a clutch inside the converter closes and ends the slip
    const close = ratio > 0.72 && this.rpm > 1250 && this.brake < 0.3 && !this.has('clutch');
    this.clutch = clamp(this.clutch + (close ? dt / 0.45 : -dt / 0.12));
    const hold = this.clutch ** 2 * 1.3 * Math.max(this.tune.nm, 200),
      grip = Math.max(-hold, Math.min(hold, (w - wIn) * 40));
    if (this.has('clutch')) push *= 0.55; // burnt plates in the gearbox slip
    const F = lim(((push * this.multiply + grip) * g * ETA) / TYRE);
    this.slip = clamp(1 - ratio);
    this.coast(dt, dir * F);
    this.rpm = Math.max(0, this.rpm + ((T - push - grip) / INERTIA / W) * dt);
    if (this.clutch > 0.5 && Math.abs(this.rpm * W - ((dir * this.v) / TYRE) * g) < 6) this.locked = true;
  }
  step(dt) {
    const T = this.tune;
    this.t += dt;
    const running = this.state === 'running';
    let pedal = this.pedal;
    if (this.pull) pedal = this.pull.phase === 'lift' ? 0 : 1;
    if (this.pull?.phase === 'settle') pedal = 0.35;
    if (this.kmh > VMAX - 4) pedal *= clamp((VMAX + 2 - this.kmh) / 6, 0.3, 1); // ease off gently at the limiter
    if (this.water > 118) pedal = Math.min(pedal, 0.45); // too hot: the engine protects itself
    this.brake += (this.brakePedal - this.brake) * Math.min(1, dt * 16);
    this.throttle += (pedal - this.throttle) * Math.min(1, dt * 14);
    if (this.state === 'cranking') {
      this.rpm += (230 + 25 * Math.sin(this.t * 26) - this.rpm) * Math.min(1, dt * 9);
      if (this.t > 0.6) {
        this.state = 'running';
        this.rpm = 420;
        this.sinceStart = 0;
        this.events.push('fire');
      }
    }
    if (running) this.sinceStart += dt;
    if (!running || !this.gear || this.pull) {
      this.coast(dt);
      this.clutch = 0;
      this.slip = 0;
      this.multiply = 1;
      this.launch = false;
    }
    const cold = clamp((60 - this.water) / 45),
      idle = IDLE + cold * 350 + this.stumble(dt);
    // limiter
    const inGear = this.gear > 0;
    const top = T.limit;
    if (this.rpm > top) {
      if (!this.cut) this.events.push('limit');
      this.cut = true;
    } else if (this.rpm < top - 170) this.cut = false;
    const fuelOn = running && !this.cut && !(this.throttle < 0.02 && this.rpm > (this.sinceStart < 0.7 ? 2100 : 1500));
    // air path: turbo speed follows exhaust energy, boost follows turbo speed
    const flow = this.launch ? 1 : clamp(this.rpm / T.from) ** 1.3,
      wantBoost = fuelOn
        ? clamp(this.throttle * 1.15 - 0.12) * Math.min(1, flow) * (this.pull ? 1 : inGear ? 1 : lerp(0.28, 1, clamp(this.load * 2.5)))
        : 0;
    // what a fault does to the boost: a leak or an open wastegate loses it, a broken turbo barely makes any
    const lost = { leak: 0.42, wastegate: 0.38, turbo: 0.3 }[this.fault?.id] ?? 1,
      goal = wantBoost * lost;
    const tau = goal > this.boost ? lerp(0.85, 0.22, clamp(this.rpm / 4500)) * T.tau : 0.16;
    const was = this.boost;
    this.boost += (goal - this.boost) * Math.min(1, dt / tau);
    if (this.throttle > 0.5) this.heldBoost = this.bar;
    if (was > 0.22 && this.throttle < 0.25 && !this.vented) {
      this.vented = true;
      this.events.push('dump');
    }
    if (this.throttle > 0.5) this.vented = false;
    const wantTurbo = running
      ? (lerp(
          8,
          SPIN,
          Math.sqrt(clamp(this.has('leak') ? (this.boost / lost) * 1.04 : this.boost)) * 0.86 +
            0.14 * clamp(this.rpm / REDLINE) * this.throttle,
        ) +
          this.rpm * 0.002) *
        T.spin *
        (this.has('turbo') ? 0.3 : 1)
      : 0;
    this.turbo += (wantTurbo - this.turbo) * Math.min(1, dt / (wantTurbo > this.turbo ? 0.2 : 0.7));
    this.turbo = Math.min(SPIN * T.spin, this.turbo);
    // torque
    const full = torqueFull(T, this.rpm),
      na = Math.min(full, T.nm * 0.5 * (1 - 0.35 * clamp((this.rpm - 5500) / 2500)));
    const drag = 17 + this.rpm * 0.0066 + this.rpm ** 2 * 4.7e-7; // friction and pumping
    let net = 0;
    if (fuelOn) {
      const air = clamp(this.throttle * 1.06) ** 0.8,
        wot = lerp(na, Math.max(full, na), this.boost);
      net = (wot + drag) * air * (1 - this.tcs);
      const dead = this.dead.length;
      net *= 1 - dead / CYL;
      if (this.has('fuel')) {
        const want = clamp((this.rpm * this.throttle - 1900) / 3000); // the pump cannot keep up when much fuel is needed
        net *= 1 - want * (0.25 + 0.7 * this.cough);
      }
      if (dead) net += dead * (18 + 0.05 * net) * Math.sin(this.t * this.rpm * 0.0524); // one missing beat every two turns
      const gov = clamp((idle - this.rpm) / 110 + 0.0);
      net += (drag + gov * 230) * (1 - air) * clamp((idle + 140 - this.rpm) / 140);
      if (this.sinceStart < 0.7) net += 330 * (1 - this.sinceStart / 0.7); // start-up flare
    }
    const shaft = net - (running || this.state === 'off' ? drag * (running ? 1 : 2.2) : 0);
    let brake = (this.load * T.nm * this.rpm) / 2600;
    this.tcs += ((this.tcsOn && running ? 0.14 : 0) - this.tcs) * Math.min(1, dt * (this.tcsOn ? 9 : 3));
    this.tcsOn = false;
    const v0 = this.v;
    if (this.pull) this.stepPull(dt, shaft);
    else if (running && inGear) {
      this.drive(dt, shaft);
      this.auto(dt);
    } else if (this.state !== 'cranking') {
      this.rpm += ((shaft - brake) / 0.34 / W) * dt;
      if (this.rpm < 0) this.rpm = 0;
      if (running && this.rpm < 300 && !inGear) {
        this.stop();
        this.events.push('stall');
      }
    }
    this.torque += ((running ? (this.pull || inGear ? shaft : Math.min(brake, 1e4)) : 0) - this.torque) * Math.min(1, dt * 10);
    if (Math.abs(v0) < 0.05 && this.v >= 0.05 && this.throttle > 0.3) {
      this.timer = 0;
      this.t60 = null;
    }
    if (this.timer != null) {
      this.timer += dt;
      if (this.v >= 26.82 && !this.t60) {
        this.t60 = this.timer;
        this.events.push('sprint');
      }
      if (this.v >= 27.78) {
        this.t100 = this.timer;
        this.timer = null;
      } else if (this.throttle < 0.1) this.timer = null;
    }
    this.power = (this.torque * this.rpm) / 7023.5;
    this.wear(dt, shaft);
    this.air = running ? (this.rpm / 7000) * (0.3 + 0.7 * clamp(this.throttle * 1.2)) * (1 + this.bar) * 0.55 * 1000 : 0; // kg per hour
    // Valvetronic meters the air at the valves, so the manifold stays close to outside pressure even at idle
    this.vvt += ((running ? 0.05 + 0.95 * clamp(this.throttle * 1.35) ** 0.9 : 0.35) - this.vvt) * Math.min(1, dt * 12);
    this.map = running ? lerp(lerp(0.93, 0.99, clamp(this.throttle * 1.3)), 1 + T.boost, this.boost) : 1;
    this.charge = running ? Math.max(0.33, this.map * lerp(0.32, 1, clamp(this.throttle * 1.3))) : 1;
    const needP = running ? 55 + 145 * clamp(this.throttle * (0.4 + this.rpm / 5000)) : 0; // rail pressure, bar
    this.fuelP +=
      (needP * (this.has('fuel') ? 1 - 0.62 * clamp((this.rpm * this.throttle - 1200) / 2600) : 1) - this.fuelP) * Math.min(1, dt * 5);
    const hit = running && fuelOn ? 1 : 0;
    for (let i = 0; i < CYL; i++) this.work[i] += ((this.dead.includes(i) ? 0 : hit) - this.work[i]) * Math.min(1, dt * 3);
    this.fuel = fuelOn ? (((net * this.rpm * W) / 1000) * 0.27) / 0.745 + 0.4 : 0; // litres per hour
    const heat = clamp((net * this.rpm) / (T.ps * 7023.5));
    this.egt += ((running ? 430 + 520 * Math.sqrt(heat) : 24) - this.egt) * Math.min(1, dt / (running ? 1.6 : 14));
    this.glow += ((this.boost * 0.75 + heat * 0.5) * (running ? 1 : 0) - this.glow) * Math.min(1, dt / (running ? 2.6 : 6));
    const warm = running ? 0.35 + heat * 2.2 : 0;
    this.water += running
      ? this.has('water')
        ? (this.water < 130 ? 0.9 + heat * 2.4 + this.rpm / 6000 : 0) * dt // no flow, so the heat stays in the engine
        : ((this.water < 90 ? 1 : 0) * warm * 1.6 + (this.water > 90 ? -(this.water - 90 - heat * 8) * 0.2 : 0)) * dt * 2
      : -(this.water - 22) * dt * 0.004;
    this.oil += running ? (92 + heat * 24 - this.oil) * dt * 0.012 * (1 + heat * 3) : -(this.oil - 24) * dt * 0.003;
    const op = this.rpm < 60 ? 0 : clamp(1.2 + (this.rpm / 7000) * 3.6 - (this.oil - 90) * 0.008, 0, 6);
    this.oilP += ((this.has('oil') ? op * 0.24 : op) - this.oilP) * Math.min(1, dt * 4);
  }
  stepPull(dt, shaft) {
    const p = this.pull;
    p.t += dt;
    if (p.phase === 'settle') {
      this.rpm += (1500 - this.rpm) * Math.min(1, dt * 3);
      if (p.t > 1.6) {
        p.phase = 'pull';
        p.t = 0;
      }
    } else if (p.phase === 'pull') {
      const hold = p.t < 1.4;
      if (!hold) this.rpm += 640 * dt;
      if (!hold && (this.run.length === 0 || this.rpm - this.run.at(-1).rpm > 45))
        this.run.push({ rpm: this.rpm, nm: shaft, ps: (shaft * this.rpm) / 7023.5 });
      if (this.rpm >= this.tune.limit - 150) {
        p.phase = 'lift';
        p.t = 0;
      }
    } else {
      this.rpm += ((shaft - 60) / 0.34 / W) * dt;
      if (this.rpm < 1600) {
        this.pull = null;
        this.events.push('pulldone');
      }
    }
  }
}
// simulated in-cylinder pressure in bar, phi = degrees after this cylinder's firing TDC (0..720)
export function pressure(phi, map, firing) {
  phi = ((phi % 720) + 720) % 720;
  const a = phi > 360 ? phi - 720 : phi,
    R = 11,
    L = 1.482 / 0.473,
    r = (a * Math.PI) / 180;
  const x = 1 - Math.cos(r) + L - Math.sqrt(L * L - Math.sin(r) ** 2),
    v = 1 / (R - 1) + x / 2,
    vmax = 1 / (R - 1) + 1;
  if (a >= -180 && a <= 150) {
    let p = map * (vmax / v) ** 1.32;
    if (firing && a > -12) {
      const q = 1 - Math.exp(-5 * Math.min(1, (a + 12) / 52) ** 2.6);
      p += map * 46 * q * ((1 / (R - 1) + 0.05) / v) ** 1.27;
    }
    return p;
  }
  return a > 150 ? 1 + (map - 1) * 0.3 + 1.5 * Math.exp(-(a - 150) / 25) * map : map;
}
// cam lift, d = cam degrees from peak
const HALF = (1.08 * 180) / Math.PI;
export const lift = (d) => {
  d = ((((d + 180) % 360) + 360) % 360) - 180;
  return Math.abs(d) < HALF ? 0.105 * (0.5 + 0.5 * Math.cos((Math.PI * d) / HALF)) : 0;
};
export const PEAK = { in: 465, ex: 250 };

// Runs a setup on paper: a dyno pull and a sprint, as fast as the computer can. Nothing breaks here; strain shows what would.
export function predict(setup) {
  const fresh = () => {
    const E = new Engine();
    Object.assign(E, { tune: buildTune(setup), safe: true, state: 'running', rpm: 900, sinceStart: 9, water: 90, oil: 92, oilP: 3 });
    return E;
  };
  const strain = { piston: 0, valve: 0, turbo: 0, clutch: 0 },
    go = (E, secs, until) => {
      for (let i = 0; i < secs * 200 && !until?.(); i++) {
        E.step(0.005);
        for (const k in strain) strain[k] = Math.max(strain[k], E.strain[k]);
      }
    };
  const a = fresh();
  a.startPull();
  go(a, 18, () => a.pull?.phase === 'lift');
  const b = fresh();
  b.select('D');
  b.brakePedal = 1;
  go(b, 0.4);
  b.pedal = 1;
  go(b, 1.6);
  b.brakePedal = 0;
  go(b, 14, () => b.t60);
  let roll = 0; // 60 to 130 mph, where power matters more than grip
  go(b, 40, () => ((roll += 0.005), b.v >= 58.12));
  const best = (k) => a.run.reduce((m, q) => (q[k] > m[k] ? q : m));
  return { setup, run: a.run, ps: best('ps'), nm: best('nm'), t60: b.t60, roll: b.v >= 58.12 ? roll : null, strain };
}
