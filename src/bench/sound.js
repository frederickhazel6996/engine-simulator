// Synthesised engine sound. Loops are computed once from the real firing order, then played at the rate the crank turns.
const BANK = [0, 1, 0, 0, 1, 0, 1, 1]; // bank of each firing event for 1-5-4-2-6-3-7-8
function resonate(x, sr, f, q, g, out) {
  // two passes round the loop so that the ends meet
  const w = (2 * Math.PI * f) / sr,
    a = Math.sin(w) / (2 * q),
    b0 = a / (1 + a),
    a1 = (-2 * Math.cos(w)) / (1 + a),
    a2 = (1 - a) / (1 + a);
  let x1 = 0,
    x2 = 0,
    y1 = 0,
    y2 = 0;
  const n = x.length;
  for (let k = 0; k < 2 * n; k++) {
    const i = k % n,
      y = b0 * x[i] - b0 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x[i];
    y2 = y1;
    y1 = y;
    if (k >= n) out[i] += g * y;
  }
}
export function makeLoop(sr, rpm, load) {
  const cycles = Math.max(6, Math.round((rpm / 600) * 3)),
    cyc = (sr * 120) / rpm,
    n = Math.round(cyc * cycles);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const banks = [new Float32Array(n), new Float32Array(n)];
  for (let c = 0; c < cycles; c++)
    for (let k = 0; k < 8; k++) {
      const at = (c + k / 8) * cyc + (rnd() - 0.5) * cyc * 0.006,
        amp = 1 + (rnd() - 0.5) * (load ? 0.16 : 0.42),
        b = banks[BANK[k]],
        len = Math.min(cyc * 0.34, sr * 0.022);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        b[(Math.floor(at) + i + n) % n] +=
          amp * (Math.sin(Math.PI * Math.min(1, t * 5.5)) * Math.exp(-4.4 * t) + (load ? 0.2 : 0.09) * (rnd() - 0.5) * Math.exp(-6 * t));
      }
    }
  const out = new Float32Array(n);
  [
    [44, 1.5, 4.2],
    [74, 2, 4],
    [122, 2.4, 3.4],
    [196, 2.8, 2.5],
    [310, 2.8, 1.35],
    [500, 2.2, load ? 0.8 : 0.3],
    [840, 1.8, load ? 0.45 : 0.12],
    [1500, 1.4, load ? 0.22 : 0.05],
    [2700, 1.2, load ? 0.1 : 0.02],
  ].forEach(([f, q, g]) => {
    resonate(banks[0], sr, f, q, g, out);
    resonate(banks[1], sr, f * 1.09, q, g * 0.68, out);
  });
  let m = 0,
    mean = 0;
  for (const v of out) mean += v / n;
  for (let i = 0; i < n; i++) {
    out[i] -= mean;
    m = Math.max(m, Math.abs(out[i]));
  }
  for (let i = 0; i < n; i++) out[i] = Math.tanh((2.4 * out[i]) / m);
  return out;
}
// Starter turning a cold V8: solenoid clack, then a heavy thud for every compression, with a soft gear whirr that
// sags as each cylinder comes up on compression. Rendered once, faded out the moment the engine catches.
export function makeCrank(sr) {
  const n = Math.round(sr * 1.3),
    out = new Float32Array(n);
  let seed = 11,
    low = 0,
    mid = 0,
    turn = 0,
    whirr = 0;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  for (let i = 0; i < n; i++) {
    const t = i / sr,
      white = rnd(),
      spin = 1 - Math.exp(-Math.max(0, t - 0.05) / 0.09); // starter comes up to speed
    low += (white - low) * 0.022;
    mid += (white - mid) * 0.11;
    const ph = turn % 1, // 0..1 between compressions
      squeeze = Math.exp(-(((ph - 0.9) / 0.13) ** 2)),
      sag = 1 - 0.16 * squeeze;
    turn += (13.5 * spin * (1 - 0.3 * squeeze)) / sr;
    whirr += (2 * Math.PI * 236 * spin * sag) / sr;
    const sec = ph * 0.074,
      thud =
        Math.sin(2 * Math.PI * (52 * sec + 1.1 * (1 - Math.exp(-sec / 0.012)))) * Math.exp(-sec / 0.034) + low * 5 * Math.exp(-sec / 0.02),
      gear = (Math.sin(whirr) + 0.5 * Math.sin(2 * whirr + 0.4) + 0.22 * Math.sin(3 * whirr)) * (0.55 + 0.45 * squeeze),
      clack = t < 0.09 ? (Math.sin(2 * Math.PI * 92 * t) * 0.9 + mid * 1.6) * Math.exp(-t / 0.014) : 0;
    out[i] = 0.85 * Math.tanh(2.3 * (clack + spin * (0.95 * thud + 0.085 * gear + (mid - low) * 0.3 * (0.4 + 0.6 * squeeze))));
  }
  return out;
}
const BASE = [800, 1500, 2600, 4200, 6400];
export class Sound {
  constructor() {
    this.on = true;
  }
  init() {
    if (this.ctx) {
      this.ctx.resume();
      return;
    }
    const c = (this.ctx = new (window.AudioContext || window.webkitAudioContext)()),
      sr = c.sampleRate;
    this.master = c.createGain();
    this.master.gain.value = this.on ? 0.75 : 0;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 5;
    this.master.connect(comp).connect(c.destination);
    this.lp = c.createBiquadFilter();
    this.lp.type = 'lowpass';
    this.lp.frequency.value = 900;
    this.lp.Q.value = 0.5;
    this.eng = c.createGain();
    this.eng.gain.value = 0;
    // weight: lift the bass, thicken the low mids so small speakers carry it, then saturate gently
    const shelf = c.createBiquadFilter();
    shelf.type = 'lowshelf';
    shelf.frequency.value = 120;
    shelf.gain.value = 5;
    const body = c.createBiquadFilter();
    body.type = 'peaking';
    body.frequency.value = 185;
    body.Q.value = 0.8;
    body.gain.value = 5;
    const sat = c.createWaveShaper();
    sat.curve = Float32Array.from({ length: 1025 }, (_, i) => 0.8 * Math.tanh(((i - 512) / 512) * 2.2));
    sat.oversample = '2x';
    const trim = c.createGain();
    trim.gain.value = 0.8;
    this.lp.connect(shelf).connect(body).connect(this.eng).connect(sat).connect(trim).connect(this.master);
    // deep pulse at twice crank speed, half the firing rate: the cross-plane V8 throb
    this.sub = c.createOscillator();
    this.sub.type = 'triangle';
    this.subG = c.createGain();
    this.subG.gain.value = 0;
    this.sub.connect(this.subG).connect(trim);
    this.sub.start();
    this.sub2 = c.createOscillator(); // and once per turn, felt more than heard
    const g2 = c.createGain();
    g2.gain.value = 0.7;
    this.sub2.connect(g2).connect(this.subG);
    this.sub2.start();
    this.layers = [];
    for (const load of [0, 1])
      for (const rpm of BASE) {
        const d = makeLoop(sr, rpm, load),
          b = c.createBuffer(1, d.length, sr);
        b.copyToChannel(d, 0);
        const s = c.createBufferSource();
        s.buffer = b;
        s.loop = true;
        const g = c.createGain();
        g.gain.value = 0;
        s.connect(g).connect(this.lp);
        s.start();
        this.layers.push({ s, g, rpm, load });
      }
    const nb = c.createBuffer(1, sr * 2, sr),
      nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    this.noise = nb;
    const mk = (type, f, q) => {
      const s = c.createBufferSource();
      s.buffer = nb;
      s.loop = true;
      const bq = c.createBiquadFilter();
      bq.type = type;
      bq.frequency.value = f;
      bq.Q.value = q;
      const g = c.createGain();
      g.gain.value = 0;
      s.connect(bq).connect(g).connect(this.master);
      s.start();
      return { bq, g };
    };
    this.intake = mk('bandpass', 700, 0.8);
    this.whistle = mk('bandpass', 3000, 28);
    this.valves = mk('bandpass', 3400, 1.6);
    const o = c.createOscillator();
    o.type = 'sine';
    this.wo = o;
    this.wg = c.createGain();
    this.wg.gain.value = 0;
    o.connect(this.wg).connect(this.master);
    o.start();
    this.road = mk('lowpass', 240, 0.4);
    this.gears = mk('bandpass', 900, 22);
    this.squeal = mk('bandpass', 1150, 9);
    const crank = makeCrank(sr);
    this.crankBuf = c.createBuffer(1, crank.length, sr);
    this.crankBuf.copyToChannel(crank, 0);
  }
  setOn(v) {
    this.on = v;
    if (this.ctx) this.master.gain.setTargetAtTime(v ? 0.75 : 0, this.ctx.currentTime, 0.03);
  }
  burst(f, dur, vol, type = 'bandpass', q = 0.7, f1) {
    if (!this.ctx) return;
    const c = this.ctx,
      t = c.currentTime,
      s = c.createBufferSource();
    s.buffer = this.noise;
    const b = c.createBiquadFilter();
    b.type = type;
    b.Q.value = q;
    b.frequency.setValueAtTime(f, t);
    if (f1) b.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    s.connect(b).connect(g).connect(this.master);
    s.start(t, Math.random());
    s.stop(t + dur);
  }
  crankStop(fade) {
    if (!this.crank) return;
    this.crank.g.gain.setTargetAtTime(0, this.ctx.currentTime, fade);
    this.crank.s.stop(this.ctx.currentTime + fade * 6);
    this.crank = null;
  }
  // the engine catches: a deep boom, a rasp from the open exhaust flaps, and a few uneven pops as it settles
  bark() {
    this.crankStop(0.02);
    this.burst(95, 0.5, 2.2, 'lowpass', 1.1, 48);
    this.burst(300, 0.32, 1.1, 'lowpass', 1.3, 140);
    this.burst(720, 0.2, 0.28, 'bandpass', 0.8, 380);
  }
  event(e, E) {
    if (!this.ctx) return;
    if (e === 'crank') {
      const s = this.ctx.createBufferSource(),
        g = this.ctx.createGain();
      s.buffer = this.crankBuf;
      g.gain.value = 0.85;
      s.connect(g).connect(this.master);
      s.start();
      this.crank = { s, g };
    }
    if (e === 'stop') this.crankStop(0.03);
    if (e === 'dump') this.burst(4200, 0.42, 0.32, 'bandpass', 0.9, 1300);
    if (e === 'up') {
      if (E.throttle > 0.45) {
        this.burst(190, 0.13, 1.1, 'lowpass', 1.6);
        this.burst(900, 0.06, 0.3);
      }
      this.burst(1700, 0.035, 0.1);
    }
    if (e === 'down') {
      this.burst(240, 0.12, 0.5, 'lowpass', 1.2);
      this.burst(1500, 0.04, 0.1);
    }
    if (e === 'clunk') {
      this.burst(320, 0.09, 0.7, 'lowpass', 2);
      this.burst(2100, 0.03, 0.1);
    }
    if (e === 'deny') this.burst(1250, 0.09, 0.12, 'bandpass', 14);
    if (e === 'fire') this.bark();
    if (e === 'limit') this.burst(260, 0.1, 0.55, 'lowpass', 1);
  }
  update(E, dt) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime,
      r = Math.max(E.rpm, 60),
      k = 0.025,
      set = (p, v) => p.setTargetAtTime(v, t, k),
      run = E.state === 'running' && !E.cut ? 1 : 0,
      on = E.throttle * 0.75 + E.boost * 0.4;
    const flare = E.state === 'running' ? 0.85 * Math.max(0, 1 - E.sinceStart / 1.1) : 0; // full voice as it catches
    const load = Math.min(1, on * 1.15 + flare);
    for (const l of this.layers) {
      const i = BASE.indexOf(l.rpm),
        lo = BASE[i - 1],
        hi = BASE[i + 1];
      let w = 0;
      if (r <= l.rpm) w = lo ? Math.max(0, Math.log(r / lo) / Math.log(l.rpm / lo)) : 1;
      else w = hi ? Math.max(0, 1 - Math.log(r / l.rpm) / Math.log(hi / l.rpm)) : 1;
      set(l.s.playbackRate, r / l.rpm);
      set(l.g.gain, Math.sqrt(w) * (l.load ? Math.sqrt(load) : Math.sqrt(1 - load * 0.85)));
    }
    const rn = Math.min(1, r / 7200);
    set(this.sub.frequency, r / 30);
    set(this.sub2.frequency, r / 60);
    set(this.subG.gain, E.state === 'running' ? run * (0.12 + 0.36 * load) : 0);
    set(this.lp.frequency, 420 + rn * 1900 + load * 4200 * (0.35 + rn));
    set(
      this.eng.gain,
      (E.state === 'running' ? 1 : E.rpm > 40 && E.state === 'off' ? 0.12 : 0) * (run ? 0.3 + 0.42 * load + 0.22 * rn : 0.16),
    );
    set(this.intake.g.gain, run * (0.015 + 0.12 * load * rn));
    set(this.intake.bq.frequency, 380 + rn * 1500);
    set(this.valves.g.gain, E.rpm > 40 ? 0.006 + 0.02 * rn : 0);
    const tf = 1400 + E.turbo * 44;
    set(this.wo.frequency, tf);
    set(this.wg.gain, 0.014 * Math.max(0, E.boost - 0.05));
    set(this.whistle.bq.frequency, tf);
    set(this.whistle.g.gain, 0.35 * E.boost);
    const kv = E.kmh;
    set(this.road.g.gain, Math.min(0.5, kv / 420));
    set(this.road.bq.frequency, 120 + kv * 2.6);
    set(this.gears.bq.frequency, 200 + kv * 13);
    set(this.gears.g.gain, E.gear ? Math.min(0.16, kv / 900) * (0.4 + load) : 0);
    set(this.squeal.g.gain, E.tcs > 0.04 ? 0.9 * E.tcs : 0);
    if (E.state === 'running' && E.throttle < 0.08 && E.rpm > 2600 && Math.random() < dt * (E.rpm / 7200) * 13)
      this.burst(110 + Math.random() * 190, 0.07 + Math.random() * 0.08, 0.35 + Math.random() * 0.75, 'lowpass', 1.4);
  }
}
