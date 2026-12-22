// Rocket sound, made in code: deep rumble, roar and the crackle of a big engine. No recordings.
const rand = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function brown(sr, secs) {
  const n = Math.round(sr * secs),
    over = Math.round(sr * 0.5),
    x = new Float32Array(n + over),
    r = rand(11);
  let v = 0;
  for (let i = 0; i < x.length; i++) x[i] = v = v * 0.995 + (r() - 0.5) * 0.11;
  const out = x.slice(0, n);
  for (let i = 0; i < over; i++) {
    const k = i / over;
    out[i] = out[i] * Math.sqrt(k) + x[n + i] * Math.sqrt(1 - k);
  }
  return level(out);
}
function level(o) {
  let m = 0;
  for (const v of o) m = Math.max(m, Math.abs(v));
  for (let i = 0; i < o.length; i++) o[i] /= m;
  return o;
}
// Crackle: pressure waves that steepen into small shocks. Each rises at once and falls away slowly.
function crackle(sr, secs) {
  const n = Math.round(sr * secs),
    o = new Float32Array(n),
    r = rand(97);
  for (let t = 0; t < secs; t += 0.0035 + r() ** 2 * 0.05) {
    const a = Math.floor(t * sr),
      amp = 0.15 + r() ** 4,
      len = sr * (0.004 + 0.011 * r());
    for (let i = 0; i < len * 4; i++) o[(a + i) % n] += amp * Math.min(1, i / 9) * (1 - i / len) * Math.exp(-i / len);
  }
  return level(o);
}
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
    this.master.gain.value = this.on ? 0.62 : 0;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 6;
    this.far = c.createBiquadFilter(); // thinner air carries less, and dulls what is left
    this.far.type = 'lowpass';
    this.far.frequency.value = 16000;
    this.master.connect(this.far).connect(comp).connect(c.destination);
    const buf = (d) => {
        const b = c.createBuffer(1, d.length, sr);
        b.copyToChannel(d, 0);
        return b;
      },
      deep = buf(brown(sr, 6)),
      snap = buf(crackle(sr, 5));
    const white = new Float32Array(sr * 3);
    for (let i = 0; i < white.length; i++) white[i] = Math.random() * 2 - 1;
    this.white = buf(white);
    const loop = (b, type, f, q, rate = 1) => {
      const s = c.createBufferSource(),
        g = c.createGain(),
        l = c.createBiquadFilter();
      s.buffer = b;
      s.loop = true;
      s.playbackRate.value = rate;
      l.type = type;
      l.frequency.value = f;
      l.Q.value = q;
      g.gain.value = 0;
      s.connect(l).connect(g).connect(this.master);
      s.start(0, Math.random() * 2);
      return { s, l, g };
    };
    this.rumble = loop(deep, 'lowpass', 95, 0.7, 1);
    this.body = loop(deep, 'lowpass', 420, 0.5, 1.6);
    this.roar = loop(this.white, 'bandpass', 380, 0.45, 0.8);
    this.air = loop(this.white, 'bandpass', 1500, 0.35, 1);
    this.crack = loop(snap, 'lowpass', 2600, 0.4, 0.8);
    this.crack2 = loop(snap, 'lowpass', 900, 0.4, 0.43);
    this.hiss = loop(this.white, 'bandpass', 3200, 0.6, 1);
    // pumps winding up: two soft, round tones with air round them
    this.pumps = [1, 1.31].map((k) => {
      const o = c.createOscillator(),
        g = c.createGain();
      g.gain.value = 0;
      o.connect(g).connect(this.master);
      o.start();
      return { o, g, k };
    });
    this.wind = loop(this.white, 'bandpass', 600, 5, 1);
  }
  setOn(v) {
    this.on = v;
    if (this.ctx) this.master.gain.setTargetAtTime(v ? 0.62 : 0, this.ctx.currentTime, 0.03);
  }
  thump(f0, f1, secs, vol) {
    const c = this.ctx,
      t = c.currentTime,
      o = c.createOscillator(),
      g = c.createGain();
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + secs * 0.7);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.015);
    g.gain.setTargetAtTime(0, t + 0.05, secs / 4);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + secs * 1.6);
  }
  puff(f, f1, secs, vol, q = 0.6) {
    const c = this.ctx,
      t = c.currentTime,
      s = c.createBufferSource(),
      b = c.createBiquadFilter(),
      g = c.createGain();
    s.buffer = this.white;
    b.type = 'lowpass';
    b.Q.value = q;
    b.frequency.setValueAtTime(f, t);
    b.frequency.exponentialRampToValueAtTime(f1, t + secs);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.012);
    g.gain.setTargetAtTime(0, t + 0.03, secs / 4);
    s.connect(b).connect(g).connect(this.master);
    s.start(t, Math.random());
    s.stop(t + secs * 1.5);
  }
  event(e) {
    if (!this.ctx) return;
    if (e === 'torch') this.puff(1800, 700, 0.18, 0.1);
    if (e === 'preburn') {
      this.thump(105, 58, 0.35, 0.35);
      this.puff(900, 240, 0.4, 0.22);
    }
    if (e === 'ignite') {
      this.thump(88, 30, 0.95, 1);
      this.puff(2400, 160, 0.9, 0.75);
    }
    if (e === 'cutoff') {
      this.thump(64, 28, 0.8, 0.8);
      this.puff(1500, 130, 1.1, 0.5);
    }
  }
  update(E) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime,
      set = (p, v, k = 0.04) => p.setTargetAtTime(v, t, k),
      x = E.x,
      p = Math.sqrt(x),
      flutter = 1 + 0.12 * Math.sin(t * 9.3) * Math.sin(t * 3.1);
    set(this.rumble.g.gain, 1.5 * p * flutter);
    set(this.body.g.gain, 0.8 * x * flutter);
    set(this.roar.g.gain, 0.36 * x);
    set(this.air.g.gain, 0.085 * x * x + 0.012 * p);
    set(this.crack.g.gain, 0.75 * Math.max(0, x - 0.18) * flutter);
    set(this.crack2.g.gain, 0.8 * x);
    set(this.crack.l.frequency, 1100 + 2300 * x);
    set(this.hiss.g.gain, 0.05 * E.gas + 0.012 * E.torch);
    const lone = Math.max(0, 1 - x * 4); // the roar covers the pumps
    for (const { o, g, k } of this.pumps) {
      set(o.frequency, 90 + 760 * E.ox * k);
      set(g.gain, E.ox > 0.02 ? (0.012 + 0.03 * E.ox) * lone * Math.min(1, E.ox * 9) : 0, 0.08);
    }
    set(this.wind.l.frequency, 200 + 1500 * E.ox);
    set(this.wind.g.gain, E.ox > 0.01 ? 0.2 * Math.min(0.6, E.ox) * (0.25 + lone) : 0, 0.08);
    const thick = Math.min(1, E.air / 101.3);
    set(this.far.frequency, 260 + 15700 * thick ** 0.45, 0.2);
  }
}
