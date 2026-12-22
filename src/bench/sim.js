// Engine model: a simple mean-value simulation, tuned to the published M178 figures.
export const TUNES = {
  gt: { name: 'AMG GT, 462 PS', nm: 600, from: 1600, to: 5000, ps: 462, at: 6000, boost: 1.0 },
  gts: { name: 'AMG GT S, 510 PS', nm: 650, from: 1750, to: 4750, ps: 510, at: 6250, boost: 1.2 },
  gtc: { name: 'AMG GT C, 557 PS', nm: 680, from: 1900, to: 5750, ps: 557, at: 6250, boost: 1.25 },
  gtr: { name: 'AMG GT R, 585 PS', nm: 700, from: 1900, to: 5500, ps: 585, at: 6250, boost: 1.35 },
};
export const REDLINE = 7200,
  IDLE = 750;
// AMG SPEEDSHIFT DCT 7 in the AMG GT, published ratios. Gear 8 stands for reverse.
export const RATIO = { 1: 3.4, 2: 2.19, 3: 1.63, 4: 1.29, 5: 1.03, 6: 0.84, 7: 0.63, 8: 2.79 },
  FINAL = 3.67;
const TYRE = 0.342,
  MASS = 1720,
  G0 = 9.81,
  CDA = 0.8,
  ETA = 0.9,
  INERTIA = 0.34,
  GRIP = 13800; // rolling radius m, car and driver kg, drag area and tyre grip (estimates)
export const kmhAt = (gear, rpm) => ((rpm / RATIO[gear] / FINAL) * 2 * Math.PI * TYRE * 60) / 1000;
// firing order 1-5-4-2-6-3-7-8: crank angle at which each cylinder fires
export const FIRE = [0, 270, 450, 180, 90, 360, 540, 630];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  lerp = (a, b, t) => a + (b - a) * t,
  W = Math.PI / 30;

// full-load torque in Nm with the turbos fully spooled
export function torqueFull(t, rpm) {
  const peak = (t.ps * 7023.5) / t.at; // Nm at the power peak
  if (rpm < t.from) return lerp(t.nm * 0.46, t.nm, clamp((rpm - 700) / (t.from - 700)) ** 0.8);
  if (rpm < t.to) return t.nm;
  if (rpm < t.at) return lerp(t.nm, peak, (rpm - t.to) / (t.at - t.to));
  return Math.max(0, peak * (1 - 0.9 * ((rpm - t.at) / t.at) - 1.6 * ((rpm - t.at) / t.at) ** 2));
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
      cut: false,
      t: 0,
      theta: 0,
      tune: TUNES.gts,
      pull: null,
      run: [],
      glow: 0,
      events: [],
      sinceStart: 0,
      sel: 'N',
      gear: 0,
      pre: 0,
      v: 0,
      brakePedal: 0,
      brake: 0,
      shift: null,
      locked: false,
      tcs: 0,
      tcsOn: false,
      clutch: 0,
      hold: 0,
      t100: null,
      timer: null,
      launch: false,
    });
  }
  start() {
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
      this.pre = 0;
    } else if (s === 'R') {
      this.gear = 8;
      this.locked = false;
      this.shift = null;
      this.events.push('clunk');
    } else if (was === 'N' || was === 'R') {
      let g = 1;
      while (g < 7 && this.wheelRpm(g) > 4500) g++;
      this.gear = g;
      this.locked = false;
      this.shift = null;
      this.events.push('clunk');
    }
    return true;
  }
  shiftTo(to) {
    if (!(this.gear >= 1 && this.gear <= 7) || this.shift || to < 1 || to > 7 || to === this.gear || this.state !== 'running') return false;
    if (this.wheelRpm(to) > REDLINE - 100) {
      this.why = 'Refused: that gear would over-rev the engine';
      this.events.push('deny');
      return false;
    } // would over-rev
    const up = to > this.gear;
    this.shift = { from: this.gear, to, t: 0, dur: up ? 0.11 : 0.19, up };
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
      up = 2100 + 4850 * th ** 1.3;
    if (th > 0.85 && g > 1 && r < 4200) {
      let k = g;
      while (k > 1 && this.wheelRpm(k - 1) < 6200) k--;
      if (k < g) return void this.shiftTo(k);
    }
    if (g < 7 && r > up && this.brake < 0.1 && this.wheelRpm(g + 1) > 1150) this.shiftTo(g + 1);
    else if (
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
      res = 0.6 * CDA * v * v + (Math.abs(v) > 0.02 ? 0.013 * MASS * G0 : 0) + this.brake * MASS * G0 * 1.12;
    let nv = v + (F / meff) * dt;
    const dv = (res / meff) * dt;
    nv = Math.abs(nv) <= dv ? 0 : nv - Math.sign(nv) * dv;
    if (s && Math.sign(nv) === -s && !F) nv = 0;
    this.v = nv;
  }
  drive(dt, T) {
    // T = engine torque at the crank in Nm
    const dir = this.gear === 8 ? -1 : 1,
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
    if (this.locked) {
      this.clutch = 1;
      this.coast(dt, dir * lim((T * g * ETA) / TYRE), MASS + (INERTIA * g * g) / TYRE ** 2);
      this.rpm = this.wheelRpm();
      if (this.rpm < 980) {
        this.locked = false;
        this.rpm = Math.max(this.rpm, 900);
      }
      return;
    }
    // clutch slipping: pulling away, or creeping
    if (this.gear > 1 && this.gear < 8 && this.v < 3) {
      this.gear = 1;
      return;
    } // the gearbox goes back to first by itself
    const standing = Math.abs(this.v) < 0.6;
    this.launch = standing && this.brake > 0.4 && this.throttle > 0.5;
    let cap =
      this.launch || this.brake > 0.4
        ? 0
        : Math.max(
            this.throttle < 0.05 ? 38 * clamp(1.6 - Math.abs(this.v)) : 0,
            this.tune.nm * clamp((this.rpm - 950) / 2300, 0, 1.25) ** 1.25 * (this.throttle > 0.03 ? 1 : 0),
          );
    if (this.throttle < 0.03 && !standing && wIn > w) cap = 90;
    let Tc = Math.max(-cap, Math.min(cap, (w - wIn) * 60));
    const F = lim((Tc * g * ETA) / TYRE);
    Tc = (F * TYRE) / (g * ETA);
    this.clutch = cap ? clamp(cap / this.tune.nm, 0.08, 0.95) : 0;
    this.coast(dt, dir * F);
    this.rpm = Math.max(0, this.rpm + ((T - Tc) / INERTIA / W) * dt);
    if (cap && Math.abs(w - ((dir * this.v) / TYRE) * g) < 5 && this.rpm > 1150) this.locked = true;
  }
  step(dt) {
    const T = this.tune;
    this.t += dt;
    const running = this.state === 'running';
    let pedal = this.pedal;
    if (this.pull) pedal = this.pull.phase === 'lift' ? 0 : 1;
    if (this.pull?.phase === 'settle') pedal = 0.35;
    if (this.kmh > 310) pedal = Math.min(pedal, 0.35);
    this.brake += (this.brakePedal - this.brake) * Math.min(1, dt * 16);
    this.throttle += (pedal - this.throttle) * Math.min(1, dt * 14);
    if (this.state === 'cranking') {
      this.rpm += (230 + 25 * Math.sin(this.t * 26) - this.rpm) * Math.min(1, dt * 9);
      if (this.t > 0.85) {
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
      this.launch = false;
    }
    const cold = clamp((60 - this.water) / 45),
      idle = IDLE + cold * 350;
    // limiter
    const inGear = this.gear > 0;
    if (this.rpm > (this.launch ? 3600 : REDLINE)) {
      if (!this.cut) this.events.push('limit');
      this.cut = true;
    } else if (this.rpm < (this.launch ? 3500 : REDLINE - 170)) this.cut = false;
    const fuelOn =
      running &&
      (!this.cut || (this.launch && this.rpm < REDLINE)) &&
      !(this.throttle < 0.02 && this.rpm > (this.sinceStart < 0.7 ? 2100 : 1500));
    // air path: turbo speed follows exhaust energy, boost follows turbo speed
    const flow = this.launch ? 1 : clamp(this.rpm / T.from) ** 1.3,
      wantBoost = fuelOn
        ? clamp(this.throttle * 1.15 - 0.12) * Math.min(1, flow) * (this.pull ? 1 : inGear ? 1 : lerp(0.28, 1, clamp(this.load * 2.5)))
        : 0;
    const tau = wantBoost > this.boost ? lerp(0.85, 0.22, clamp(this.rpm / 4500)) : 0.16;
    const was = this.boost;
    this.boost += (wantBoost - this.boost) * Math.min(1, dt / tau);
    if (was > 0.22 && this.throttle < 0.25 && !this.vented) {
      this.vented = true;
      this.events.push('dump');
    }
    if (this.throttle > 0.5) this.vented = false;
    const wantTurbo = running
      ? lerp(9, 186, Math.sqrt(clamp(this.boost)) * 0.86 + 0.14 * clamp(this.rpm / REDLINE) * this.throttle) + this.rpm * 0.0022
      : 0;
    this.turbo += (wantTurbo - this.turbo) * Math.min(1, dt / (wantTurbo > this.turbo ? 0.2 : 0.7));
    this.turbo = Math.min(186, this.turbo);
    // torque
    const full = torqueFull(T, this.rpm),
      na = Math.min(full, T.nm * 0.5 * (1 - 0.35 * clamp((this.rpm - 5500) / 2500)));
    const drag = 22 + this.rpm * 0.0085 + this.rpm ** 2 * 6e-7; // friction and pumping
    let net = 0;
    if (fuelOn) {
      const air = clamp(this.throttle * 1.06) ** 0.8,
        wot = lerp(na, Math.max(full, na), this.boost);
      net = (wot + drag) * air * (1 - this.tcs) * (this.launch && this.cut ? 0.0 : 1);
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
    if (this.gear >= 1 && this.gear <= 7) {
      const g = this.gear;
      if (!this.shift) this.pre = g === 1 ? 2 : g === 7 ? 6 : this.throttle > 0.15 && this.brake < 0.2 ? g + 1 : g - 1;
    } else this.pre = 0;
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
    this.map = running ? lerp(lerp(0.33, 0.95, clamp(this.throttle * 1.3)), 1 + T.boost, this.boost) : 1;
    this.fuel = fuelOn ? (((net * this.rpm * W) / 1000) * 0.27) / 0.745 + 0.4 : 0; // litres per hour
    const heat = clamp((net * this.rpm) / (T.ps * 7023.5));
    this.egt += ((running ? 430 + 520 * Math.sqrt(heat) : 24) - this.egt) * Math.min(1, dt / (running ? 1.6 : 14));
    this.glow += ((this.boost * 0.75 + heat * 0.5) * (running ? 1 : 0) - this.glow) * Math.min(1, dt / (running ? 2.6 : 6));
    const warm = running ? 0.35 + heat * 2.2 : 0;
    this.water += running
      ? ((this.water < 90 ? 1 : 0) * warm * 1.6 + (this.water > 90 ? -(this.water - 90 - heat * 8) * 0.2 : 0)) * dt * 2
      : -(this.water - 22) * dt * 0.004;
    this.oil += running ? (92 + heat * 24 - this.oil) * dt * 0.012 * (1 + heat * 3) : -(this.oil - 24) * dt * 0.003;
    const op = this.rpm < 60 ? 0 : clamp(1.2 + (this.rpm / 7200) * 4.4 - (this.oil - 90) * 0.008, 0, 6);
    this.oilP += (op - this.oilP) * Math.min(1, dt * 4);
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
      if (this.rpm >= 7050) {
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
    R = 10.5,
    L = 1.5 / 0.46,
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
