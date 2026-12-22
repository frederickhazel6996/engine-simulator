// Jet engine sound, made in code: the soft whine of the fan, the growl at take-off and the roar of the air. No recordings.
const rand = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function brown(sr, secs) {
  const n = Math.round(sr * secs),
    over = Math.round(sr * 0.5),
    x = new Float32Array(n + over),
    r = rand(23);
  let v = 0;
  for (let i = 0; i < x.length; i++) x[i] = v = v * 0.994 + (r() - 0.5) * 0.11;
  const o = x.slice(0, n);
  let m = 0;
  for (let i = 0; i < over; i++) {
    const k = i / over;
    o[i] = o[i] * Math.sqrt(k) + x[n + i] * Math.sqrt(1 - k);
  }
  for (const w of o) m = Math.max(m, Math.abs(w));
  for (let i = 0; i < n; i++) o[i] /= m;
  return o;
}
export class Sound {
  constructor() {
    this.on = true;
    this.tick = 0;
  }
  init() {
    if (this.ctx) {
      this.ctx.resume();
      return;
    }
    const c = (this.ctx = new (window.AudioContext || window.webkitAudioContext)()),
      sr = c.sampleRate;
    this.master = c.createGain();
    this.master.gain.value = this.on ? 0.6 : 0;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 5;
    this.far = c.createBiquadFilter();
    this.far.type = 'lowpass';
    this.far.frequency.value = 15000;
    this.master.connect(this.far).connect(comp).connect(c.destination);
    const buf = (d) => {
      const b = c.createBuffer(1, d.length, sr);
      b.copyToChannel(d, 0);
      return b;
    };
    const deep = buf(brown(sr, 6)),
      w = new Float32Array(sr * 4);
    for (let i = 0; i < w.length; i++) w[i] = Math.random() * 2 - 1;
    this.white = buf(w);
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
      return { l, g };
    };
    this.rumble = loop(deep, 'lowpass', 120, 0.6, 1);
    this.roar = loop(deep, 'lowpass', 520, 0.4, 1.9);
    this.rush = loop(this.white, 'bandpass', 700, 0.4, 0.8);
    this.hiss = loop(this.white, 'bandpass', 2600, 0.4, 1);
    this.whirr = loop(this.white, 'bandpass', 400, 9, 1); // air singing at the blade rate
    this.core = loop(this.white, 'bandpass', 1500, 7, 1);
    this.start = loop(this.white, 'bandpass', 900, 1.2, 1);
    const tone = (type) => {
      const o = c.createOscillator(),
        g = c.createGain();
      if (type.length) {
        o.setPeriodicWave(c.createPeriodicWave(new Float32Array(type.length), Float32Array.from(type)));
      } else o.type = 'sine';
      g.gain.value = 0;
      return { o, g };
    };
    const r = rand(5);
    this.fan = tone([0, 1, 0.22, 0.06]);
    this.fan2 = tone([0, 1, 0.1]);
    // supersonic blade tips: every blade a little different, so the sound repeats once a turn
    this.saw = tone([0, ...Array.from({ length: 30 }, (_, i) => (0.35 + r()) / (1 + i * 0.13))]);
    this.hp = tone([0, 1]);
    this.sawLow = c.createBiquadFilter();
    this.sawLow.type = 'lowpass';
    this.sawLow.frequency.value = 900;
    for (const t of [this.fan, this.fan2, this.hp]) t.o.connect(t.g).connect(this.master);
    this.saw.o.connect(this.sawLow).connect(this.saw.g).connect(this.master);
    for (const t of [this.fan, this.fan2, this.saw, this.hp]) t.o.start();
  }
  setOn(v) {
    this.on = v;
    if (this.ctx) this.master.gain.setTargetAtTime(v ? 0.6 : 0, this.ctx.currentTime, 0.03);
  }
  puff(type, f, f1, secs, vol, rise = 0.02) {
    const c = this.ctx,
      t = c.currentTime,
      s = c.createBufferSource(),
      b = c.createBiquadFilter(),
      g = c.createGain();
    s.buffer = this.white;
    b.type = type;
    b.Q.value = 0.7;
    b.frequency.setValueAtTime(f, t);
    b.frequency.exponentialRampToValueAtTime(f1, t + secs);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + rise);
    g.gain.setTargetAtTime(0, t + rise, secs / 3);
    s.connect(b).connect(g).connect(this.master);
    s.start(t, Math.random());
    s.stop(t + secs * 1.8);
  }
  event(e) {
    if (!this.ctx) return;
    if (e === 'light') this.puff('lowpass', 260, 90, 1.1, 0.5, 0.25);
    if (e === 'unlock' || e === 'stowed') this.puff('lowpass', 420, 120, 0.25, 0.5);
    if (e === 'open') this.puff('lowpass', 300, 90, 0.4, 0.6);
    if (e === 'touchdown') {
      this.puff('bandpass', 1500, 700, 0.35, 0.35);
      this.puff('lowpass', 200, 60, 0.6, 0.9);
    }
  }
  update(E) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime,
      set = (p, v, k = 0.06) => p.setTargetAtTime(v, t, k),
      n = E.n1,
      x = E.x,
      rev = E.sleeve * x,
      shaft = 45 * n, // turns a second
      air = Math.min(1, E.v / 90) * (E.h > 0 ? 1 : 0.8),
      flutter = 1 + 0.1 * Math.sin(t * 7.1) * Math.sin(t * 2.3);
    set(this.rumble.g.gain, (0.32 * Math.min(1, E.lit * 3) + 1.15 * x ** 1.3 + 0.5 * rev) * flutter);
    set(this.roar.g.gain, (0.15 * Math.min(1, E.lit * 3) + 0.62 * x ** 1.5 + 0.55 * rev) * flutter);
    set(this.rush.g.gain, 0.05 * Math.min(1, n * 5) + 0.12 * x + 0.05 * air + 0.13 * rev);
    set(this.hiss.g.gain, 0.012 * Math.min(1, n * 5) + 0.03 * x + 0.012 * air);
    const bpf = Math.max(20, 22 * shaft);
    set(this.whirr.l.frequency, bpf);
    set(this.whirr.g.gain, n > 0.01 ? 0.6 * Math.min(1, n * 6) * (1 - 0.45 * x) : 0);
    set(this.fan.o.frequency, bpf);
    set(this.fan.g.gain, n > 0.02 ? 0.055 * Math.min(1, n * 6) * (1 - 0.5 * x) : 0);
    set(this.fan2.o.frequency, bpf * 0.5 + 2);
    set(this.fan2.g.gain, n > 0.02 ? 0.02 * Math.min(1, n * 6) : 0);
    // the growl comes in as the tips pass the speed of sound
    set(this.saw.o.frequency, Math.max(1, shaft));
    set(this.saw.g.gain, 0.1 * Math.min(1, Math.max(0, (n - 0.7) / 0.2)));
    set(this.sawLow.frequency, 500 + 700 * x);
    set(this.core.l.frequency, 500 + 2600 * E.n3);
    set(this.core.g.gain, E.n3 > 0.02 ? 0.07 * Math.min(1, E.n3 * 2) * (1 - 0.6 * x) : 0);
    set(this.hp.o.frequency, 120 + 1500 * E.n3);
    set(this.hp.g.gain, E.n3 > 0.02 ? 0.006 * Math.min(1, E.n3 * 2) * (1 - x) : 0);
    set(this.start.l.frequency, 500 + 1500 * E.n3);
    set(this.start.g.gain, 0.24 * E.air);
    if (E.spark > 0.5 && t > this.tick) {
      this.tick = t + 0.42; // igniters
      this.puff('bandpass', 3400, 2600, 0.02, 0.09, 0.001);
    }
    set(this.far.frequency, 15000 - 9500 * Math.min(1, E.h / 8), 0.3);
  }
}
