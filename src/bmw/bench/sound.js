// Synthesised engine sound. Loops are computed once from the real firing order, then played at the rate the crank turns.
// Firing order 1-5-3-6-2-4 is perfectly even, one beat every 120 degrees. Cylinders 1 to 3 and 4 to 6 feed separate halves of
// the turbo, so the beats alternate between two slightly different pipes.
const HALF = [0, 1, 0, 1, 0, 1];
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
    for (let k = 0; k < 6; k++) {
      const at = (c + k / 6) * cyc + (rnd() - 0.5) * cyc * 0.004,
        amp = 1 + (rnd() - 0.5) * (load ? 0.12 : 0.3),
        b = banks[HALF[k]],
        len = Math.min(cyc * 0.34, sr * 0.022);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        b[(Math.floor(at) + i + n) % n] +=
          amp * (Math.sin(Math.PI * Math.min(1, t * 5.5)) * Math.exp(-4.4 * t) + (load ? 0.2 : 0.09) * (rnd() - 0.5) * Math.exp(-6 * t));
      }
    }
  const out = new Float32Array(n);
  [
    // smoother and higher than a V8: less boom, more of the ringing middle that makes a straight six sing
    [52, 1.4, 3.0],
    [92, 2, 3.6],
    [150, 2.4, 3.6],
    [236, 3.0, 3.2],
    [372, 3, 1.9],
    [590, 2.6, load ? 2.1 : 0.55],
    [930, 2.2, load ? 1.35 : 0.22],
    [1650, 1.6, load ? 0.5 : 0.07],
    [2900, 1.2, load ? 0.12 : 0.02],
  ].forEach(([f, q, g]) => {
    resonate(banks[0], sr, f, q, g, out);
    resonate(banks[1], sr, f * 1.06, q, g * 0.74, out);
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
// Starter turning the engine: a few soft, round pulses, one per compression, over a faint hum. No noise and no
// distortion on purpose. It leads quietly into the engine's own sound.
export function makeCrank(sr) {
  const n = Math.round(sr * 1.0),
    out = new Float32Array(n);
  let turn = 0,
    hum = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr,
      spin = 1 - Math.exp(-t / 0.1),
      ph = turn % 1,
      swell = Math.sin(Math.PI * ph) ** 2; // rounded pulse, no hard edge
    turn += (11 * spin) / sr;
    hum += (2 * Math.PI * 150 * spin * (1 - 0.05 * swell)) / sr;
    const pulse = Math.sin(2 * Math.PI * 62 * t) + 0.45 * Math.sin(2 * Math.PI * 124 * t + 0.6);
    out[i] = Math.min(1, t / 0.06) * (0.3 * swell * pulse + 0.05 * Math.sin(hum) + 0.02 * Math.sin(2 * hum));
  }
  return out;
}
// One engine cycle of a dead cylinder: silence where it should have fired, then a shove as the next one catches. Added to the
// engine's volume, so its voice stays the same.
export function makeGap(n = 4096) {
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = i / n;
    out[i] = -Math.exp(-(((x - 0.45) / 0.13) ** 4)) + 0.55 * Math.exp(-(((x - 0.7) / 0.08) ** 2));
  }
  return out;
}
const metal = (out, at, sr, partials, decay, amp) => {
  for (let i = 0; i < sr * decay * 6; i++) {
    let v = 0;
    for (const [f, a] of partials) v += a * Math.sin((2 * Math.PI * f * i) / sr);
    out[(at + i) % out.length] += amp * v * Math.exp(-i / (sr * decay)) * Math.min(1, i / 8);
  }
};
// A loose flap chattering on its seat: thin metal, never quite even.
export function makeRattle(sr) {
  const out = new Float32Array(Math.round(sr * 0.9));
  let seed = 23;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let t = 0; t < 0.88; t += 0.022 + rnd() * 0.034) {
    const d = 0.94 + rnd() * 0.12;
    metal(
      out,
      Math.floor(t * sr),
      sr,
      [
        [1130 * d, 0.5],
        [1870 * d, 0.45],
        [2960 * d, 0.3],
        [4410 * d, 0.15],
      ],
      0.009,
      0.3 + rnd() * 0.7,
    );
  }
  return out;
}
// A dry bearing knocking: two dull thuds per engine cycle, the second one softer.
export function makeKnock(sr) {
  const out = new Float32Array(Math.round(sr * 0.08));
  const hit = [
    [210, 0.8],
    [390, 0.6],
    [820, 0.35],
  ];
  metal(out, Math.floor(out.length * 0.1), sr, hit, 0.0045, 0.8);
  metal(out, Math.floor(out.length * 0.6), sr, hit, 0.0045, 0.5);
  return out;
}
// A loose impeller scraping round in its housing: one turn of the pump.
export function makeScrape(sr) {
  const n = Math.round(sr * 0.08),
    out = new Float32Array(n);
  let seed = 5,
    low = 0;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) {
    const x = i / n;
    low += (rnd() * 2 - 1 - low) * 0.32;
    out[i] = low * (0.12 + Math.exp(-(((x - 0.35) / 0.14) ** 2)) + 0.5 * Math.exp(-(((x - 0.75) / 0.07) ** 2)));
  }
  return out;
}
// Spark jumping to the wrong place: one short crackle per engine cycle.
export function makeSnap(sr) {
  const out = new Float32Array(Math.round(sr * 0.08));
  let seed = 31;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const [at, a] of [
    [0.42, 1],
    [0.46, 0.5],
    [0.49, 0.75],
  ])
    for (let i = 0; i < sr * 0.004; i++) out[Math.floor(at * out.length) + i] += a * (rnd() * 2 - 1) * Math.exp(-i / (sr * 0.0009));
  return out;
}
// One engine cycle of dry metal: six small clicks, each a little different.
export function makeTicks(sr) {
  const n = Math.round(sr * 0.08),
    out = new Float32Array(n);
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 6; k++) {
    const at = Math.floor(((k + rnd() * 0.15) / 6) * n),
      f = 2300 + rnd() * 1500,
      amp = 0.45 + rnd() * 0.55;
    for (let i = 0; i < sr * 0.007; i++) out[(at + i) % n] += amp * Math.sin((2 * Math.PI * f * i) / sr) * Math.exp(-i / (sr * 0.0014));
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
    shelf.gain.value = 4;
    const body = c.createBiquadFilter();
    body.type = 'peaking';
    body.frequency.value = 230;
    body.Q.value = 0.8;
    body.gain.value = 5;
    const sat = c.createWaveShaper();
    sat.curve = Float32Array.from({ length: 1025 }, (_, i) => 0.8 * Math.tanh(((i - 512) / 512) * 2.2));
    sat.oversample = '2x';
    const trim = c.createGain();
    trim.gain.value = 0.8;
    // a misfire leaves a gap in every engine cycle
    this.beat = c.createGain();
    const loop = (data, to, level) => {
      const b = c.createBuffer(1, data.length, sr);
      b.copyToChannel(data, 0);
      const s = c.createBufferSource(),
        g = c.createGain();
      s.buffer = b;
      s.loop = true;
      g.gain.value = level;
      s.connect(g).connect(to);
      s.start();
      return { s, g };
    };
    this.gap = loop(makeGap(), this.beat.gain, 0);
    this.deep = c.createGain(); // the deep pulse misses the same beat
    this.gap.g.connect(this.deep.gain);
    this.lp.connect(shelf).connect(body).connect(this.beat).connect(this.eng).connect(sat).connect(trim).connect(this.master);
    // deep pulse at the firing rate, three beats a turn: a smooth hum instead of a V8's throb
    this.sub = c.createOscillator();
    this.sub.type = 'triangle';
    this.subG = c.createGain();
    this.subG.gain.value = 0;
    this.sub.connect(this.subG).connect(this.deep).connect(trim);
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
    this.hiss = mk('highpass', 1500, 0.5);
    this.hot = mk('bandpass', 5200, 0.6); // steam
    this.ticks = loop(makeTicks(sr), this.master, 0);
    this.knock = loop(makeKnock(sr), this.master, 0);
    this.snap = loop(makeSnap(sr), this.master, 0);
    this.rattle = loop(makeRattle(sr), this.master, 0);
    this.scrape = loop(makeScrape(sr), this.master, 0);
    this.squeak = c.createOscillator(); // dry pump bearing
    this.squeakG = c.createGain();
    this.squeakG.gain.value = 0;
    this.squeak.connect(this.squeakG).connect(this.master);
    this.squeak.start();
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
  // Blow-off: the pressure held at lift-off escapes. More boost means a longer, slightly deeper sigh. It opens and closes
  // softly, and its tail follows the pressure as it drains.
  blowOff(bar) {
    const c = this.ctx,
      t = c.currentTime,
      p = Math.min(1.35, bar / 1.2),
      tail = 0.06 + 0.11 * p, // seconds for the pressure to fall to a third
      end = 0.09 + tail * 6,
      s = c.createBufferSource(),
      band = c.createBiquadFilter(),
      soft = c.createBiquadFilter(),
      g = c.createGain();
    s.buffer = this.noise;
    band.type = 'bandpass';
    band.Q.value = 0.8;
    band.frequency.setValueAtTime(2300 + 900 * p, t);
    band.frequency.setTargetAtTime(850, t + 0.03, tail * 1.5);
    soft.type = 'lowpass';
    soft.frequency.value = 4200;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.045 + 0.065 * p, t + 0.028);
    g.gain.setTargetAtTime(0, t + 0.05, tail);
    s.connect(band).connect(soft).connect(g).connect(this.master);
    s.start(t, Math.random());
    s.stop(t + end);
  }
  crankStop(fade) {
    if (!this.crank) return;
    this.crank.g.gain.setTargetAtTime(0, this.ctx.currentTime, fade);
    this.crank.s.stop(this.ctx.currentTime + fade * 6);
    this.crank = null;
  }
  // the engine catches: the engine's own voice swells in (see flare in update) over one smooth, deep push of air
  bark() {
    this.crankStop(0.05);
    const c = this.ctx,
      t = c.currentTime,
      o = c.createOscillator(),
      g = c.createGain();
    o.frequency.setValueAtTime(78, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.45);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.4, t + 0.04);
    g.gain.setTargetAtTime(0, t + 0.08, 0.13);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + 0.9);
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
    if (e === 'dump') this.blowOff(E.heldBoost);
    if (e === 'pop') {
      this.burst(120 + Math.random() * 70, 0.16, 1.15, 'lowpass', 1.6, 55);
      this.burst(620, 0.06, 0.35, 'bandpass', 0.8, 260);
    }
    if (e === 'break') {
      this.burst(150, 0.5, 1.6, 'lowpass', 1.2, 60);
      this.burst(1900, 0.16, 0.5, 'bandpass', 2.5, 700);
    }
    if (e === 'up') {
      if (E.throttle > 0.45) {
        this.burst(170, 0.11, 0.8, 'lowpass', 1.6);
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
    const since = E.state === 'running' ? E.sinceStart : 9,
      flare = 0.6 * Math.max(0, 1 - since / 1.3), // opens up as it catches, then settles
      swell = Math.min(1, 0.15 + since / 0.22);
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
    const rn = Math.min(1, r / 7000);
    set(this.sub.frequency, r / 20);
    set(this.sub2.frequency, r / 40);
    const alive = E.state === 'running',
      starve = 1 - 0.9 * (E.cough || 0); // no fuel, no bang
    set(this.subG.gain, alive ? run * (0.1 + 0.26 * load) * swell * starve : 0);
    const loud = E.tune.loud || 0; // freer exhausts are brighter and louder; the standard one is unchanged
    set(this.lp.frequency, (420 + rn * 1900 + load * 4200 * (0.35 + rn)) * (1 + 0.35 * loud));
    const dead = E.state === 'running' ? E.dead.length : 0;
    set(this.gap.s.playbackRate, (r / 120) * (4096 / this.ctx.sampleRate));
    set(this.gap.g.gain, dead ? 1 : 0);
    set(this.snap.s.playbackRate, (r / 120) * 0.08);
    set(this.snap.g.gain, alive && E.has('misfire') ? 0.8 : 0);
    const dry = E.state !== 'running' ? 0 : E.has('oil') ? 0.75 : E.has('valve') ? 0.12 : 0.09 * Math.max(0, E.strain.piston - 0.9) * 5;
    set(this.ticks.s.playbackRate, Math.min(4, (r / 120) * 0.08));
    set(this.ticks.g.gain, Math.min(E.has('oil') ? 1 : 0.12, dry) * (0.6 + (E.has('oil') ? 0.9 : 0.4) * rn));
    set(this.knock.s.playbackRate, Math.min(4, (r / 120) * 0.08));
    set(this.knock.g.gain, alive && E.has('oil') ? 0.7 + 0.75 * rn : 0);
    // air rushing out of a split pipe: a breath at idle, a loud rush once the turbos spin
    set(this.hiss.bq.frequency, 1500 + 1500 * Math.min(1, E.turbo / 150));
    set(this.hiss.g.gain, alive && E.has('leak') ? 0.07 + 0.45 * Math.min(1, E.turbo / 120) ** 1.3 : 0);
    // the flap chatters most when little gas holds it, at idle and off the throttle
    set(this.rattle.s.playbackRate, 0.85 + 0.55 * rn);
    set(this.rattle.g.gain, alive && E.has('wastegate') ? 0.6 * (1 - 0.55 * E.throttle) * (1 + 1.2 * rn) : 0);
    const bad = alive && E.has('water');
    set(this.scrape.s.playbackRate, Math.min(4, (r / 60) * 1.5 * 0.08));
    set(this.scrape.g.gain, bad ? 0.6 + 0.9 * rn : 0);
    set(this.squeak.frequency, 1150 + r * 0.16 + 70 * Math.sin(E.t * 17));
    set(this.squeakG.gain, bad ? (0.017 + 0.04 * rn) * (0.55 + 0.45 * Math.sin(E.t * 9.5)) : 0);
    set(this.hot.g.gain, alive && E.water > 101 ? Math.min(0.12, (E.water - 101) * 0.012) : 0);
    set(
      this.eng.gain,
      starve *
        (E.has('oil') || E.has('water') || E.has('leak') || E.has('wastegate') ? 0.6 : 1) * // room for the noise the fault makes
        (E.state === 'running' ? 1 : E.rpm > 40 && E.state === 'off' ? 0.12 : 0) *
        (run ? 0.3 + 0.42 * load + 0.22 * rn : 0.16) *
        swell *
        (1 + 0.3 * loud),
    );
    set(this.intake.g.gain, run * (0.015 + 0.12 * load * rn));
    set(this.intake.bq.frequency, 380 + rn * 1500);
    set(this.valves.g.gain, E.rpm > 40 ? 0.006 + 0.02 * rn : 0);
    const tf = 1400 + E.turbo * 44;
    set(this.wo.frequency, tf);
    set(this.wg.gain, 0.014 * Math.max(0, E.boost - 0.05));
    set(this.whistle.bq.frequency, tf);
    set(this.whistle.g.gain, 0.35 * E.boost * (E.has('turbo') ? 2.2 : 1));
    const kv = E.kmh;
    set(this.road.g.gain, Math.min(0.5, kv / 420));
    set(this.road.bq.frequency, 120 + kv * 2.6);
    set(this.gears.bq.frequency, 200 + kv * 13);
    set(this.gears.g.gain, E.gear ? Math.min(0.16, kv / 900) * (0.4 + load) : 0);
    set(this.squeal.g.gain, E.tcs > 0.04 ? 0.9 * E.tcs : 0);
    if (E.state === 'running' && E.throttle < 0.08 && E.rpm > 2600 && Math.random() < dt * (E.rpm / 7000) * 5 * (1 + 1.2 * loud))
      this.burst(110 + Math.random() * 190, 0.07 + Math.random() * 0.08, 0.35 + Math.random() * 0.75, 'lowpass', 1.4);
  }
}
