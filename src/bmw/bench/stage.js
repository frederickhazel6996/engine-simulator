// The 3D side of the bench: assembles the engine and powertrain, moves every part, and handles picking.
// React never touches three.js. It calls the functions returned here and reads the store.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Engine, CYL, FINAL, FIRE, lift, PEAK, buildTune, stockSetup } from './sim.js';
import { createFlow } from './flow.js';
import { createSmoke } from './smoke.js';
import { BREAKS, FAULTS, SUSPECTS } from './faults.js';
import { LOCKED, MEMBER, MEMBERS, TEETH } from './gearsets.js';
import { Sound } from './sound.js';
import { COMPS } from './parts.js';
import { loadPieces } from '../../bench/pack.js';
import engineFile from '../../assets/bmw.bin?url';
import { bad, pulseBad, clip, uCut, uGlow, mat, mX, mG, mFade, hot, elementColour } from '../../bench/materials.js';
const V3 = (x, y, z) => new THREE.Vector3(x, y, z),
  clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  D = Math.PI / 180;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

export function createStage(store) {
  const E = new Engine(),
    snd = new Sound();
  const S = {
    view: 'solid',
    scope: 'engine',
    explode: 0,
    ex: 0,
    cut: 1.365, // through the middle of cylinder 2
    cutX: 0,
    speed: 1,
    unit: null,
    sub: null,
    open: 1,
    openT: 1,
    hover: null,
    theta: 0,
    turboA: 0,
    flow: false,
    fluids: { air: true, fuel: true, exhaust: true, oil: true, water: true, charge: true },
  };
  let flow, smoke;
  const ang = { out: 0, axle: 0, fan: 0 },
    mem = Object.fromEntries(MEMBERS.map((m) => [m, 0])), // angle of every sun, carrier and ring
    held = { A: 0, B: 0, C: 0, D: 0, E: 0, K: 0 }; // how far each clutch or brake is closed
  let cv, R, ctl, box;
  const scene = new THREE.Scene(),
    cam = new THREE.PerspectiveCamera(32, 1, 0.1, 160);
  cam.position.set(-7.4, 5.6, 11.5);
  const frameFns = new Set();
  const publish = (extra = {}) =>
    store.set({
      view: S.view,
      scope: S.scope,
      unit: S.unit,
      sub: S.sub,
      cut: Math.round((S.scope === 'car' ? S.cutX : S.cut) * 100),
      speed: S.speed,
      on: E.state !== 'off',
      sel: E.sel,
      ...extra,
    });
  const studio = () => {
    // studio: soft boxes in a dark room, so metal has something to reflect
    const s = new THREE.Scene(),
      room = new THREE.Mesh(new THREE.BoxGeometry(30, 16, 30), new THREE.MeshBasicMaterial({ color: 0x5b6266, side: THREE.BackSide }));
    s.add(room);
    const p = (x, y, z, w, h, i, c = 0xffffff) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide }),
      );
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      s.add(m);
    };
    p(0, 7.6, 0, 13, 5, 4.2);
    p(-11, 3, 5, 4, 9, 6, 0xf2f7ff);
    p(12, 4, 3, 3, 10, 5.5, 0xfff4e8);
    p(3, 2, -13, 12, 3, 4);
    p(-4, 1, 14, 7, 1.6, 3);
    p(0, -7, 0, 22, 22, 1.1, 0xe9eef2);
    scene.environment = new THREE.PMREMGenerator(R).fromScene(s, 0.025).texture;
    scene.environmentIntensity = 0.85;
  };

  const sun = new THREE.DirectionalLight(0xfff6ea, 1.9);
  sun.position.set(5, 11, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 8, bottom: -6, near: 1, far: 40 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: 0.42 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -1.8;
  floor.receiveShadow = true;
  scene.add(floor);

  // rolling road under the driven wheels
  const road = (() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 512;
    const x = c.getContext('2d');
    x.fillStyle = '#34393b';
    x.fillRect(0, 0, 256, 512);
    for (let i = 0; i < 5200; i++) {
      const v = (40 + Math.random() * 44) | 0;
      x.fillStyle = `rgba(${v + 8},${v + 12},${v + 14},.55)`;
      x.fillRect(Math.random() * 256, Math.random() * 512, 1.6, 1.6);
    }
    x.fillStyle = '#c9cdca';
    x.fillRect(120, 40, 16, 230);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    t.colorSpace = THREE.SRGBColorSpace;
    t.repeat.set(1, 4);
    const a = document.createElement('canvas');
    a.width = a.height = 128;
    const y = a.getContext('2d'),
      im = y.createImageData(128, 128);
    for (let i = 0; i < 128; i++)
      for (let j = 0; j < 128; j++) {
        const f = (q, w) => Math.min(1, Math.min(q, 127 - q) / w),
          v = 255 * f(j, 14) * f(i, 34);
        im.data.set([v, v, v, 255], (i * 128 + j) * 4);
      }
    y.putImageData(im, 0, 0);
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(15, 30),
      new THREE.MeshStandardMaterial({
        map: t,
        alphaMap: new THREE.CanvasTexture(a),
        transparent: true,
        roughness: 0.95,
        depthWrite: false,
      }),
    );
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = Math.PI;
    m.position.set(0, -3.32, -3);
    m.receiveShadow = true;
    m.visible = false;
    scene.add(m);
    return { m, t };
  })();

  // ---------- assembly
  const ZC = [2.275, 1.365, 0.455, -0.455, -1.365, -2.275], // cylinder 1 is at the front
    DECK = 2.28,
    THROW = 0.473,
    ROD = 1.482,
    TDC = [0, 120, 240, 240, 120, 0], // crank angle at which each piston is at the top
    VT = 14 * D, // valve angle
    pitch = (teeth) => (teeth * 0.07) / (2 * Math.PI), // radius of a chain sprocket
    INTER = 26 / 39; // the shaft halfway up the timing drive turns this much slower than the crank
  const root = new THREE.Group(),
    chassis = new THREE.Group();
  scene.add(root, chassis); // the engine shakes, the rest of the car does not
  const units = [];
  let byUnit = {};
  const find = (c) => units.find((u) => u.comp === c);
  const HOUSE = new Set([
    'block.casting',
    'head.casting',
    'head.cam_caps',
    'cover.cover',
    'cover.gasket',
    'cover.bolts',
    'front.casting',
    'rear.casting',
    'sump.pan',
    'intake.plenum',
    'intake.outer',
    'intake.flange',
    'turbo.comp_housing',
    'turbo.turb_housing',
    'turbo.shield',
    'cat.shell',
    'cat.inlet',
    'waterpump.housing',
    'heatmodule.housing',
    'oilpump.pump_body',
    'oilfilter.housing',
    'alternator.housing',
    'accomp.body',
    'starter.motor',
    'gearbox.pan',
    'gearbox.casing',
    'diff.housing',
    'airbox.base',
    'airbox.lid',
    'expansion.tank',
    'topcover.cover',
    'topcover.foam',
  ]);
  // while following the flow, these turn to glass as well
  const PIPES = new Set([
    ...['runners', 'collector', 'flanges', 'gaskets'].map((k) => 'exhaust.' + k),
    ...['core', 'tanks', 'water', 'frame'].map((k) => 'cooler.' + k),
    ...['hot_pipe', 'cold_pipe', 'sensor'].map((k) => 'chargepipe.' + k),
    ...['throttle_body', 'sensor'].map((k) => 'intake.' + k),
    ...['rail', 'lines', 'pump', 'feed'].map((k) => 'fuel.' + k),
    ...['monolith', 'outlet'].map((k) => 'cat.' + k),
    ...['centre', 'wastegate', 'clamps'].map((k) => 'turbo.' + k),
    ...['core', 'tanks', 'hoses', 'shroud'].map((k) => 'radiator.' + k),
    ...['core', 'tanks', 'hoses', 'pump'].map((k) => 'ltcooler.' + k),
    ...['cap', 'hoses'].map((k) => 'expansion.' + k),
    ...['tray', 'pickup'].map((k) => 'sump.' + k),
    ...['element', 'cap', 'cooler'].map((k) => 'oilfilter.' + k),
    ...['levers', 'springs', 'eccentric', 'motor', 'gates'].map((k) => 'valvetronic.' + k),
    'heatmodule.hose',
    'oilpump.vacuum',
    'airbox.filter',
    'cover.coils',
    'cover.oilcap',
    'cover.breather',
    'block.liners',
    'block.caps',
  ]);
  const WHOLE = new Set([
    'crank.shaft',
    'crank.bearings',
    'crank.trigger',
    'crank.flywheel',
    'mounts.*',
    'valvetronic.*',
    'converter.*',
    'radiator.*',
    'ltcooler.*',
    'expansion.*',
    'ecu.*',
  ]); // never cut
  const wholeComp = (c) => c === 'piston' || WHOLE.has(c + '.*');
  const wholeSub = (c, s) =>
    (['driveshaft', 'gearbox', 'diff', 'airbox'].includes(c) && !HOUSE.has(c + '.' + s)) ||
    (c === 'head' && !['casting', 'gasket', 'cam_caps'].includes(s));
  const CAR = new Set([
    ...['driveshaft', 'converter', 'gearbox', 'diff', 'halfshaft', 'wheel'],
    ...['radiator', 'ecu', 'airbox', 'ltcooler', 'expansion', 'topcover'],
  ]); // only shown in the whole-powertrain view
  const inScope = (u) => S.scope === 'car' || !u.car;
  function unit(comp, place, out, label) {
    const g = new THREE.Group(),
      car = CAR.has(comp);
    g.applyMatrix4(place);
    (car ? chassis : root).add(g);
    const u = {
      id: units.length,
      comp,
      g,
      label,
      car,
      home: g.position.clone(),
      out,
      objs: [],
      flip: label === 'left side',
    };
    units.push(u);
    for (const src of byUnit[comp] || []) {
      const o = src.clone();
      addObj(u, o, src.userData);
    }
    return u;
  }
  function addObj(u, o, d) {
    const r = {
      o,
      sub: d.sub,
      anim: d.anim || '',
      i: d.i || 0,
      d,
      pos: o.position.clone(),
      q: o.quaternion.clone(),
      ex: V3(...(d.ex || [0, 0, 0])),
      meshes: [],
    };
    const key = u.comp + '.' + d.sub,
      clipped = !(WHOLE.has(key) || wholeComp(u.comp) || wholeSub(u.comp, d.sub));
    o.traverse((m) => {
      if (m.isMesh) {
        const look = m.userData.look;
        m.userData = { u, r, look };
        m.castShadow = m.receiveShadow = true;
        const n = look;
        m.userData.solid = n ? mat(n, false, u.comp === 'cat') : m.material;
        m.userData.cut = n && clipped ? mat(n, true, u.comp === 'cat') : m.userData.solid;
        m.userData.house = HOUSE.has(key);
        m.userData.pipe = PIPES.has(key);
        m.material = m.userData.solid;
        r.meshes.push(m);
      }
    });
    u.g.add(o);
    u.objs.push(r);
    return r;
  }
  const M = () => new THREE.Matrix4(),
    mv = (x, y, z) => M().makeTranslation(x, y, z),
    mirror = (x, y, z) => mv(x, y, z).multiply(M().makeScale(-1, 1, 1));
  function hull(cs, seg = 96) {
    // outer path of a belt or chain round circles, as evenly spaced points with tangent
    let p = [];
    for (const [x, y, r] of cs)
      for (let i = 0; i < seg; i++) {
        const a = (i / seg) * 2 * Math.PI;
        p.push([x + r * Math.cos(a), y + r * Math.sin(a)]);
      }
    p.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const half = (P) => {
      const h = [];
      for (const q of P) {
        while (
          h.length > 1 &&
          (h.at(-1)[0] - h.at(-2)[0]) * (q[1] - h.at(-2)[1]) - (h.at(-1)[1] - h.at(-2)[1]) * (q[0] - h.at(-2)[0]) <= 1e-9
        )
          h.pop();
        h.push(q);
      }
      return h.slice(0, -1);
    };
    const h = [...half(p), ...half(p.slice().reverse())],
      L = [0];
    for (let i = 0; i < h.length; i++) {
      const a = h[i],
        b = h[(i + 1) % h.length];
      L.push(L[i] + Math.hypot(b[0] - a[0], b[1] - a[1]));
    }
    return {
      len: L.at(-1),
      at(s) {
        s = ((s % this.len) + this.len) % this.len;
        let lo = 0,
          hi = h.length;
        while (hi - lo > 1) {
          const m = (lo + hi) >> 1;
          L[m] <= s ? (lo = m) : (hi = m);
        }
        const a = h[lo],
          b = h[(lo + 1) % h.length],
          t = (s - L[lo]) / (L[lo + 1] - L[lo]);
        return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(b[1] - a[1], b[0] - a[0])];
      },
    };
  }
  const chains = [];
  let belt;
  const white = (g) => {
    const n = g.attributes.position.count;
    g.setAttribute('shade', new THREE.BufferAttribute(new Float32Array(n).fill(1), 1));
    return g;
  };
  function build() {
    unit('block', M(), V3(0, 0, 0));
    unit('crank', M(), V3(0, -2.7, 0));
    unit('oilpump', M(), V3(0, -3.7, -0.4));
    unit('sump', M(), V3(0, -4.9, 0));
    unit('front', M(), V3(0, 0, 2.4));
    unit('timing', M(), V3(0, 0, -1.7));
    unit('rear', M(), V3(0, 0, -3));
    unit('head', M(), V3(0, 2.5, 0));
    unit('valvetronic', M(), V3(0, 3.7, 0));
    unit('cover', M(), V3(0, 5, 0));
    unit('fuel', M(), V3(0, 6.2, 0));
    unit('intake', M(), V3(2.1, 1.6, 0));
    unit('cooler', M(), V3(3.6, 2.4, -0.4));
    unit('chargepipe', M(), V3(0, 1.6, 3.4));
    unit('exhaust', M(), V3(-1.5, 1.7, 0));
    unit('turbo', M(), V3(-3, 1.3, 0.7));
    unit('cat', M(), V3(-3, 0.6, -1.9));
    for (let c = 0; c < CYL; c++) {
      const u = unit('piston', mv(0, 0, ZC[c]), V3(0, 1.3, 0), 'cylinder ' + (c + 1));
      u.cyl = c;
      const f = new THREE.Mesh(
        new THREE.CylinderGeometry(0.4, 0.4, 1, 32),
        new THREE.MeshBasicMaterial({
          color: 0xff7a1e,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      f.visible = false;
      f.raycast = () => {};
      u.flame = f;
      u.g.add(f);
    }
    unit('waterpump', M(), V3(-0.9, 0, 3.4));
    unit('heatmodule', M(), V3(-2.2, 0.6, 3.2));
    unit('alternator', M(), V3(1.8, 0.3, 2.8));
    unit('accomp', M(), V3(1.8, -0.8, 2.8));
    unit('tensioner', M(), V3(0, 0.9, 4.2));
    unit('oilfilter', M(), V3(2.2, -0.4, 0.4));
    unit('starter', M(), V3(1.9, -1.4, -1.0));
    // chains
    const link = white(new THREE.BoxGeometry(0.056, 0.05, 0.08)),
      tu = find('timing'),
      up = (s, k, out) => [s * 0.19 + s * Math.sin(VT) * k + s * Math.cos(VT) * out, DECK + 0.045 + Math.cos(VT) * k - Math.sin(VT) * out],
      camIn = up(1, 1.49, 0.27),
      camEx = up(-1, 1.29, 0),
      drives = [
        // oil pump, crank to middle shaft, middle shaft to both camshafts: circles, height, chain speed, how far it moves when opened
        [
          [
            [0, 0, pitch(24)],
            [0.42, -0.98, pitch(24)],
          ],
          -3.02,
          pitch(24),
          0.55,
        ],
        [
          [
            [0, 0, pitch(26)],
            [0.42, 1.6, pitch(39)],
          ],
          -3.13,
          pitch(26),
          -0.35,
        ],
        [
          [
            [0.42, 1.6, pitch(27)],
            [...camIn, pitch(36)],
            [...camEx, pitch(36)],
          ],
          -3.26,
          pitch(27) * INTER,
          -0.55,
        ],
      ];
    for (const [circles, z, speed, ex] of drives) {
      const h = hull(circles),
        n = Math.round(h.len / 0.07);
      const im = new THREE.InstancedMesh(link, mat('steel'), n);
      im.frustumCulled = false;
      im.userData.look = 'steel';
      chains.push({ im, h, n, z, speed });
      addObj(tu, im, { sub: 'chain', ex: [0, 0, ex] });
    }
    // belt
    const h = hull([
        [0, 0, 0.627],
        [1.36, 1.3, 0.247],
        [1.5, 0.02, 0.307],
        [-0.82, 1.02, 0.367],
      ]),
      N = 360,
      P = [],
      U = [],
      I = [];
    for (let i = 0; i <= N; i++) {
      const [x, y, a] = h.at((h.len * i) / N),
        nx = Math.sin(a),
        ny = -Math.cos(a);
      for (const [o, z] of [
        [0, 3.17],
        [0.035, 3.17],
        [0.035, 3.37],
        [0, 3.37],
      ]) {
        P.push(x + nx * o, y + ny * o, z);
        U.push((h.len * i) / N / 0.12, (z - 3.17) / 0.2);
      }
    }
    for (let i = 0; i < N; i++)
      for (let k = 0; k < 4; k++) {
        const a = i * 4 + k,
          b = i * 4 + ((k + 1) % 4),
          c = a + 4,
          d = b + 4;
        I.push(a, b, c, b, d, c);
      }
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    bg.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    bg.setIndex(I);
    bg.computeVertexNormals();
    const c2 = document.createElement('canvas');
    c2.width = 64;
    c2.height = 64;
    const x = c2.getContext('2d');
    x.fillStyle = '#2b2d2f';
    x.fillRect(0, 0, 64, 64);
    x.fillStyle = '#0e0f10';
    x.fillRect(0, 0, 30, 64);
    x.fillStyle = '#3a3d40';
    for (let i = 0; i < 6; i++) x.fillRect(0, i * 11 + 2, 64, 2);
    const tx = new THREE.CanvasTexture(c2);
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    tx.anisotropy = 8;
    tx.colorSpace = THREE.SRGBColorSpace;
    const bm = new THREE.Mesh(bg, new THREE.MeshStandardMaterial({ map: tx, roughness: 0.75, side: THREE.DoubleSide })),
      bu = unit('belt', M(), V3(0, 0, 5.2));
    addObj(bu, bm, { sub: 'belt', ex: [0, 0, 0] });
    bu.objs[0].meshes[0].userData.cut = Object.assign(bm.material.clone(), { clippingPlanes: [clip] });
    belt = { tx, len: h.len };
    // the rest of the powertrain
    const AXLE = -11.44,
      UP = [0, 0.62, 0]; // the final drive was modelled 0.62 lower; this lifts it into line with the crank
    unit('converter', M(), V3(0, 0, -3.4));
    unit('gearbox', M(), V3(0, 0, -5.4));
    unit('driveshaft', M(), V3(0, 0, -6.5));
    unit('diff', mv(...UP), V3(0, 0, -7.2));
    unit('radiator', M(), V3(0, 0, 4.6));
    unit('ltcooler', M(), V3(0, 0, 6));
    unit('expansion', M(), V3(1.6, 1.4, 2.6));
    unit('airbox', M(), V3(-1.4, 3, 2.4));
    unit('topcover', M(), V3(0, 7.6, 0));
    unit('ecu', M(), V3(-1.6, 1.3, -0.6));
    for (const i of [0, 1]) {
      const s = i ? 1 : -1,
        side = i ? 'left side' : 'right side';
      unit('mounts', i ? mirror(0, 0, 0) : M(), V3(s * 1.5, -1.6, 0), side);
      unit('halfshaft', (i ? mirror : mv)(...UP), V3(s * 1.5, 0, -7.4), side);
      unit('wheel', (i ? mirror : mv)(s * 4.55, 0, AXLE), V3(s * 3.4, 0, -7.4), side);
    }
    for (const u of units) u.g.updateMatrixWorld(true);
    flow = createFlow(root);
    smoke = createSmoke(scene, spot, () => floor.position.y);
  }
  // ---------- the part that has failed
  let marked = null; // {u, objs, id}, in the unit that holds it
  function markFault() {
    const f = E.fault,
      p = f && !f.broke && SUSPECTS[FAULTS[f.id].fix];
    marked = null;
    spots.clear();
    if (!p) return;
    const u = find(p.comp);
    let objs = u.objs.filter((r) => r.sub === p.sub);
    if (f.id === 'misfire') objs = objs.filter((r) => r.i === f.cyl);
    marked = { u, objs, id: f.id };
    pose();
    root.updateMatrixWorld(true);
  }
  const shaking = (u, r) => marked && marked.u === u && E.state === 'running' && !S.unit && marked.objs.includes(r) && !calm;
  // where effects come from, measured once per fault from the model itself
  const spots = new Map(),
    box3 = new THREE.Box3();
  function spot(key) {
    if (!spots.has(key)) {
      const pick = {
        bad: () => marked?.objs,
        tail: () => find('cat').objs,
        cover: () => find('cover').objs.filter((r) => r.sub === 'cover'),
        steam: () => find('waterpump').objs,
        drip: () => find('waterpump').objs,
      }[key]();
      if (!pick) return null;
      box3.makeEmpty();
      for (const r of pick) box3.expandByObject(r.o);
      const c = box3.getCenter(V3());
      if (key === 'tail') c.z = box3.min.z;
      if (key === 'cover' || key === 'steam') c.y = box3.max.y;
      if (key === 'drip') c.set(c.x, box3.min.y + 0.1, box3.max.z + 0.05);
      if (key === 'bad' && marked.id === 'leak') c.set(0.2, c.y, box3.max.z); // the crack is in the front of the pipe
      spots.set(key, c);
    }
    return spots.get(key);
  }
  // ---------- animation of every moving part
  const qx = new THREE.Quaternion(),
    tv = V3(0, 0, 0),
    XA = V3(1, 0, 0),
    YA = V3(0, 1, 0),
    ZA = V3(0, 0, 1),
    dm = new THREE.Object3D();
  let pump = 0,
    alt = 0,
    wp = 0,
    ac = 0,
    roll = 0,
    stator = 0,
    plate = 0.05,
    valve = 0, // position of the coolant valve
    pin = 0;
  function pose() {
    const th = S.theta,
      thR = th * D;
    for (const u of units) {
      if (!u.g.visible) continue;
      const foc = S.unit === u,
        k = foc ? S.open : 0;
      u.g.position.copy(u.home).addScaledVector(u.out, foc ? 0 : S.ex);
      let y = 0,
        lx = 0,
        rz = 0,
        bx = 0,
        by = 0;
      if (u.comp === 'piston') {
        const rel = (th - TDC[u.cyl]) * D;
        by = THROW * Math.cos(rel);
        lx = THROW * Math.sin(rel);
        y = by + Math.sqrt(ROD * ROD - lx * lx);
        bx = lx;
        rz = Math.asin(lx / ROD);
        u.y = y;
        const phi = th - FIRE[u.cyl],
          a = ((phi % 720) + 720) % 720,
          on = E.state === 'running' && !E.cut && E.fuel > 0.45,
          f = u.flame,
          vis = (S.view !== 'solid' || S.ex > 0.02) && !S.unit && on && a < 95;
        f.visible = vis && S.ex < 0.02;
        if (f.visible) {
          const h = Math.max(0.03, DECK + 0.06 - (y + 0.32));
          f.scale.set(1, h, 1);
          f.position.set(0, y + 0.32 + h / 2, 0);
          f.material.opacity = (0.35 + 0.6 * Math.min(1, E.map / 2)) * Math.exp(-a / 42);
          f.material.color.setHSL(0.055 + 0.06 * Math.exp(-a / 18), 1, 0.5 + 0.18 * Math.exp(-a / 16));
        }
      }
      for (const r of u.objs) {
        const o = r.o;
        let moved = false;
        switch (r.anim) {
          case 'crank':
            o.rotation.z = -thR;
            break;
          case 'piston':
            o.position.set(0, y, 0);
            moved = true;
            break;
          case 'rod':
            o.position.set(bx, by, 0);
            o.rotation.z = rz;
            moved = true;
            break;
          case 'cam':
            o.rotation.z = -thR / 2;
            break;
          case 'inter':
            o.rotation.z = -thR * INTER;
            break;
          case 'opump':
            o.rotation.z = -thR;
            break;
          case 'lobe': {
            // the exhaust lobe points down at its follower at full lift, the intake lobe sideways at the Valvetronic lever
            const at = r.d.side === 'in' ? -Math.PI / 2 - VT : VT;
            o.rotation.z = at - ((th - FIRE[r.i >> 1] - PEAK[r.d.side]) * D) / 2;
            break;
          }
          case 'vlever': {
            const push = lift((th - FIRE[r.i >> 1] - PEAK.in) / 2) / lift(0);
            qx.setFromAxisAngle(ZA, 0.13 * (1 - E.vvt) - 0.2 * push);
            o.quaternion.copy(r.q).multiply(qx);
            break;
          }
          case 'ecc':
            o.rotation.z = -1.4 * (1 - E.vvt);
            break;
          case 'worm':
            o.rotation.y = 30 * E.vvt;
            break;
          case 'valve':
          case 'spring':
          case 'follower': {
            const intake = r.d.side === 'in',
              l = lift((th - FIRE[r.i >> 1] - PEAK[r.d.side]) / 2) * (intake ? Math.max(0.05, E.vvt) : 1);
            if (r.anim === 'valve') {
              o.position.copy(r.pos).addScaledVector(tv.copy(YA).applyQuaternion(r.q), -l);
              moved = true;
            } else if (r.anim === 'spring') o.scale.y = (r.d.h - l) / r.d.h;
            else {
              const a = Math.asin(Math.min(0.9, l / 0.33));
              qx.setFromAxisAngle(XA, a);
              o.quaternion.copy(r.q).multiply(qx);
              tv.set(0, 0.33 * -Math.sin(a), -0.33 + 0.33 * Math.cos(a)).applyQuaternion(r.q);
              o.position.copy(r.pos).add(tv);
              moved = true;
            }
            break;
          }
          case 'turbo':
            o.rotation.z = S.turboA;
            break;
          case 'throttle':
            o.rotation.x = (Math.PI / 2) * (1 - plate);
            break;
          case 'pump':
            o.rotation.z = pump * r.d.dir + (r.d.dir > 0 ? Math.PI / 11 : 0);
            break;
          case 'mem':
            o.rotation.z = mem[r.d.m];
            break;
          case 'planet': {
            const n = r.d.set,
              [sun, ring] = TEETH[n],
              c = mem['C' + n],
              pl = (ring - sun) / 2;
            o.position.set(r.d.cd * Math.cos(r.d.phi + c), r.d.cd * Math.sin(r.d.phi + c), r.pos.z);
            o.rotation.z = ((sun + pl) * c - sun * mem['S' + n]) / pl;
            moved = true;
            break;
          }
          case 'elem':
            o.position.copy(r.pos);
            o.position.z += (r.d.el === 'K' ? 0.025 : -0.03) * held[r.d.el];
            o.rotation.z = r.d.el === 'K' ? -thR : r.d.m ? mem[r.d.m] : 0;
            moved = true;
            break;
          case 'pin':
            o.rotation.z = -ang.out;
            break;
          case 'axle':
            o.rotation.x = ang.axle;
            break;
          case 'fan':
            o.rotation.z = ang.fan;
            break;
          case 'alt':
            o.rotation.z = alt;
            break;
          case 'wp':
            o.rotation.z = wp;
            break;
          case 'roll':
            o.rotation.z = roll;
            break;
          case 'stator':
            o.rotation.z = stator;
            break;
          case 'slide':
            o.rotation.x = -1.3 * valve;
            break;
          case 'ac':
            o.rotation.z = ac;
            break;
          case 'plunger':
            o.position.copy(r.pos);
            o.position.y += 0.05 * Math.sin(thR * 1.5);
            moved = true;
            break;
          case 'pinion':
            o.position.copy(r.pos);
            o.position.z -= 0.16 * pin;
            o.rotation.z = thR * 12;
            moved = true;
            break;
        }
        if (!moved) o.position.copy(r.pos);
        if (k) o.position.addScaledVector(r.ex, k);
        if (shaking(u, r)) {
          // loose parts rattle; a scraping pump wobbles as it turns
          const t = performance.now() / 1000,
            a =
              { misfire: 0.012, leak: 0.012 + 0.02 * Math.min(1, E.turbo / 110), wastegate: 0.035 * (1 - 0.6 * E.throttle), water: 0.04 }[
                marked.id
              ] || 0;
          o.position.x += a * Math.sin(t * 71);
          o.position.y += a * Math.sin(t * 89 + 1);
          if (marked.id === 'wastegate') o.position.z += a * Math.sin(t * 57);
        }
      }
    }
    const tu = find('timing');
    if (tu.g.visible)
      for (const c of chains) {
        const adv = -thR * c.speed;
        for (let i = 0; i < c.n; i++) {
          const [x, y, a] = c.h.at(adv + (c.h.len * i) / c.n);
          dm.position.set(x, y, c.z);
          dm.rotation.z = a;
          dm.scale.set(1, 1, i % 2 ? 1 : 0.6);
          dm.updateMatrix();
          c.im.setMatrixAt(i, dm.matrix);
        }
        c.im.instanceMatrix.needsUpdate = true;
      }
    belt.tx.offset.x = ((thR * 0.627) / 0.12) % 1;
  }

  // turn the gearbox, final drive and wheels together, from road speed
  function driveline(dt) {
    const g = E.gear,
      h = E.shift,
      k = dt * S.speed,
      axle = E.v / 0.33,
      out = axle * FINAL;
    ang.axle = ang.axle + axle * k;
    ang.out += out * k;
    // while shifting, the members glide from one gear's speeds to the next
    const from = MEMBER[h ? h.from : g],
      to = MEMBER[h ? h.to : g],
      x = h ? Math.min(1, h.t / h.dur) : 1;
    if (from) for (const m of MEMBERS) mem[m] -= out * (from[m] + (to[m] - from[m]) * x) * k;
    const locked = LOCKED[h ? h.to : g] || '';
    for (const e in held) {
      const want = e === 'K' ? (g ? E.clutch : 0) : locked.includes(e) ? 1 : 0;
      held[e] += (want - held[e]) * Math.min(1, dt * 14);
      elementColour(e, held[e]);
    }
    ang.fan += (E.state === 'running' ? 6 + clamp((E.water - 86) / 10) * 30 : 0) * dt * Math.max(0.12, S.speed);
    road.t.offset.y = (road.t.offset.y + ((E.v * k * 10) / 30) * 4) % 1;
  }
  // ---------- what is shown
  const studying = () => marked && !store.get().fault?.hidden;
  function dress() {
    const cut = S.view === 'cut' && !S.unit;
    uCut.value = cut ? 1 : 0;
    if (S.scope === 'car') clip.set(V3(-1, 0, 0), S.cutX);
    else clip.set(V3(0, 0, -1), S.cut);
    for (const u of units) {
      const foc = S.unit === u;
      u.g.visible = foc || (inScope(u) && (!S.unit || fade > 0));
      for (const r of u.objs)
        for (const m of r.meshes) {
          const d = m.userData;
          let k = cut ? d.cut : d.solid,
            shadow = true,
            pick = true;
          if (S.unit && !foc) {
            k = mFade;
            shadow = pick = false;
          } else if (foc && S.sub && r.sub !== S.sub) {
            k = mG;
            shadow = false;
          } else if (!S.unit && ((S.view === 'xray' && d.house) || (S.flow && S.view !== 'cut' && (d.house || d.pipe)))) {
            k = mX;
            shadow = pick = false;
          } else if (!S.unit && studying() && marked.u === u) {
            if (marked.objs.includes(r)) k = k.isMeshStandardMaterial ? bad(k) : k;
            else if ((marked.id === 'oil' || marked.id === 'water') && !cut) {
              k = mX; // see through to a part that sits inside
              shadow = false;
            }
          } else if (
            !S.unit &&
            !cut &&
            studying() &&
            ((marked.id === 'water' && u.comp === 'front') || (marked.id === 'oil' && u.comp === 'sump'))
          ) {
            k = mX;
            shadow = false;
          }
          if (S.hover && pick && S.hover.u === u && k !== mG && (!S.unit || S.hover.r.sub === r.sub) && k.isMeshStandardMaterial)
            k = hot(k);
          m.material = k;
          m.castShadow = shadow;
          d.pick = pick;
        }
    }
  }
  let fade = 0,
    phone = false,
    fly = null;
  function frame(objs, dir, pad = 1.03) {
    // fit to the real outline as seen from dir, from a sample of vertices
    const f = dir.clone().normalize(),
      rt = V3(0, 1, 0).cross(f).normalize(),
      up = f.clone().cross(rt),
      P = [],
      v = V3(),
      lo = [1e9, 1e9, 1e9],
      hi = [-1e9, -1e9, -1e9];
    for (const o of objs) {
      o.updateWorldMatrix(true, true);
      o.traverse((m) => {
        if (!m.isMesh || !m.userData.r) return;
        const p = m.geometry.attributes.position;
        if (m.isInstancedMesh) {
          for (let i = 0; i < m.count; i += 6) {
            m.getMatrixAt(i, dm.matrix);
            v.setFromMatrixPosition(dm.matrix).applyMatrix4(m.matrixWorld);
            P.push([v.dot(rt), v.dot(up), v.dot(f)]);
          }
          return;
        }
        for (let i = 0, n = Math.max(1, (p.count / 240) | 0); i < p.count; i += n) {
          v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld);
          P.push([v.dot(rt), v.dot(up), v.dot(f)]);
        }
      });
    }
    if (!P.length) return;
    for (const q of P)
      for (let k = 0; k < 3; k++) {
        lo[k] = Math.min(lo[k], q[k]);
        hi[k] = Math.max(hi[k], q[k]);
      }
    const m = lo.map((l, k) => (l + hi[k]) / 2),
      c = V3().addScaledVector(rt, m[0]).addScaledVector(up, m[1]).addScaledVector(f, m[2]),
      ty = Math.tan((cam.fov * D) / 2) * (phone ? 0.56 : 0.8),
      tx = Math.tan((cam.fov * D) / 2) * cam.aspect * 0.9;
    let d = 0.6;
    for (const q of P) d = Math.max(d, q[2] - m[2] + Math.max(Math.abs(q[0] - m[0]) / tx, Math.abs(q[1] - m[1]) / ty));
    fly = { t: 0, p0: cam.position.clone(), t0: ctl.target.clone(), p1: c.clone().addScaledVector(f, d * pad), t1: c };
    if (calm) fly.t = 1;
  }
  const HOME = V3(-0.66, 0.38, 1),
    HOMECAR = V3(-1, 0.42, 0.42);
  const dirs = {
    turbo: V3(-0.95, 0.45, 0.75),
    head: V3(0.8, 0.45, 1),
    valvetronic: V3(-0.75, 0.6, 1),
    piston: V3(0.8, 0.3, 1),
    sump: V3(0.8, 0.55, 0.9),
    oilpump: V3(0.9, 0.35, 0.8),
    oilfilter: V3(1, 0.35, 0.7),
    crank: V3(1, 0.4, 0.8),
    exhaust: V3(-1, 0.35, 0.6),
    cat: V3(-1, 0.4, 0.5),
    timing: V3(-0.55, 0.25, -1),
    rear: V3(-0.5, 0.3, -1),
    front: V3(0.4, 0.2, 1),
    starter: V3(1, 0.4, 0.6),
    intake: V3(0.9, 0.4, 0.8),
    cooler: V3(1, 0.4, 0.7),
    chargepipe: V3(-0.4, 0.5, 1),
    alternator: V3(0.7, 0.3, 1),
    accomp: V3(0.7, 0.3, 1),
    tensioner: V3(0.5, 0.3, 1),
    heatmodule: V3(-0.8, 0.4, 1),
    driveshaft: V3(1, 0.4, 0.55),
    converter: V3(1, 0.35, 0.75),
    gearbox: V3(1, 0.45, 0.5),
    diff: V3(0.75, 0.5, -1),
    halfshaft: V3(-0.45, 0.45, 1),
    wheel: V3(-1, 0.22, 0.6),
    mounts: V3(-1, 0.3, 0.9),
    airbox: V3(-0.55, 0.5, 1),
    radiator: V3(0.75, 0.4, -1),
    ltcooler: V3(0.75, 0.45, 1),
    expansion: V3(0.6, 0.4, 1),
    topcover: V3(-0.5, 0.7, 1),
    ecu: V3(-1, 0.3, 0.7),
  };
  const homeDir = () => (S.scope === 'car' ? HOMECAR : HOME),
    shown = () => units.filter(inScope).map((u) => u.g);
  function dirOf(u) {
    const v = (dirs[u.comp] || HOME).clone();
    if (u.flip) v.x *= -1;
    return v;
  }
  function measure(fn) {
    const o = S.open,
      x = S.ex;
    S.open = S.openT;
    S.ex = S.unit ? S.ex : S.explode;
    pose();
    fn();
    S.open = o;
    S.ex = x;
  }
  function openUnit(u, sub = null) {
    const same = S.unit === u;
    if (!same) {
      S.back = S.unit ? S.back : S.explode;
      S.unit = u;
      S.open = 0;
      S.openT = 1;
      fade = calm ? 0 : 1;
    }
    S.sub = sub;
    S.hover = null;
    u.g.visible = true;
    u.g.updateMatrixWorld(true);
    dress();
    publish({ explode: Math.round(S.openT * 100), tip: null });
    measure(() =>
      frame(
        u.objs.filter((r) => !sub || r.sub === sub).map((r) => r.o),
        same ? cam.position.clone().sub(ctl.target) : dirOf(u),
        sub ? 1.35 : u.comp === 'piston' ? 1.24 : 1.05,
      ),
    );
  }
  function closeUnit() {
    if (!S.unit) return;
    S.unit = null;
    S.sub = null;
    S.hover = null;
    fade = 0;
    S.explode = S.back || 0;
    dress();
    publish({ explode: Math.round(S.explode * 100), tip: null });
    measure(() => frame(shown(), homeDir()));
  }
  function back() {
    if (!S.unit) {
      if (store.get().mode === 'faults' && store.get().fault) api.menu();
      return;
    }
    // a part opened to check it for a fault goes straight back to that fault
    if (S.sub && !(store.get().mode === 'faults' && store.get().fault)) openUnit(S.unit);
    else closeUnit();
  }
  function ground() {
    const car = S.scope === 'car',
      c = sun.shadow.camera,
      s = car ? 12 : 7;
    floor.position.y = car ? -3.31 : -1.8;
    sun.position.set(5, car ? 16 : 11, car ? 5 : 7);
    sun.target.position.set(0, 0, car ? -2.5 : 0);
    Object.assign(c, { left: -s, right: s, top: s + 1, bottom: -s + 1 });
    c.updateProjectionMatrix();
  }
  // ---------- picking
  const ray = new THREE.Raycaster(),
    mp = new THREE.Vector2();
  let down = null,
    last = 0;
  function hit(e) {
    const b = cv.getBoundingClientRect();
    mp.set(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2);
    ray.setFromCamera(mp, cam);
    const l = ray.intersectObjects(
      units.filter((u) => u.g.visible).map((u) => u.g),
      true,
    );
    const cut = S.view === 'cut' && !S.unit;
    return l.find(
      (h) => h.object.userData.pick && !(cut && h.object.userData.cut !== h.object.userData.solid && clip.distanceToPoint(h.point) < 0),
    )?.object.userData;
  }

  function listen() {
    cv.addEventListener('pointerdown', (e) => {
      down = [e.clientX, e.clientY];
      fly = null;
    });
    cv.addEventListener('pointerup', (e) => {
      if (!down) return;
      const m = Math.hypot(e.clientX - down[0], e.clientY - down[1]);
      down = null;
      if (m > 6 || !units.length) return;
      const h = hit(e);
      if (!h) return;
      S.unit ? openUnit(S.unit, h.r.sub) : openUnit(h.u);
    });
    cv.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch' || e.buttons || !units.length || performance.now() - last < 45) return;
      last = performance.now();
      const h = hit(e) || null,
        a = S.hover;
      if ((h && h.r) !== (a && a.r)) {
        S.hover = h;
        dress();
      }
      cv.style.cursor = h ? 'pointer' : 'grab';
      const b = cv.getBoundingClientRect(),
        c = h && COMPS[h.u.comp];
      store.set({
        tip: h
          ? {
              text: S.unit ? c.subs[h.r.sub]?.[0] : c.name + (h.u.label ? ', ' + h.u.label : ''),
              x: e.clientX - b.left,
              y: Math.max(36, e.clientY - b.top),
              w: b.width,
            }
          : null,
      });
    });
    cv.addEventListener('pointerleave', () => {
      S.hover = null;
      store.set({ tip: null });
      dress();
    });
  }
  // ---------- main loop
  let lt = 0,
    run = true,
    alive = true,
    slow = 0,
    tier = 0,
    wantPull = false,
    wantSel = null;
  const pedals = { gas: 0, brake: 0 };
  function size() {
    const b = box.getBoundingClientRect();
    if (!b.width || !b.height) return;
    R.setPixelRatio(tier ? 1 : Math.min(devicePixelRatio, 2));
    R.setSize(b.width, b.height, false);
    cam.aspect = b.width / b.height;
    phone = b.width < 640;
    // on a phone the buttons cover the lower part of the picture, so the engine sits a little higher
    if (phone) cam.setViewOffset(b.width, b.height, 0, Math.min(44, b.height * 0.12), b.width, b.height);
    else cam.clearViewOffset();
    cam.updateProjectionMatrix();
  }
  function ease(ms) {
    // slower computers: first a softer picture, then no shadows
    slow = slow * 0.95 + ms * 0.05;
    if (slow > 38 && tier < 2 && performance.now() > 6000) {
      tier++;
      slow = 16;
      size();
      if (tier === 2) sun.castShadow = false;
    }
  }
  function advance(dt) {
    E.pedal = Math.max(pedals.gas, demoGas(dt));
    if (marked) pulseBad(0.45 + 0.4 * Math.sin(performance.now() / 190));
    E.brakePedal = pedals.brake;
    for (let i = 0, n = Math.ceil(dt / 0.004); i < n; i++) E.step(dt / n);
    if (E.state === 'running' && E.sinceStart > 1.0) {
      if (wantPull) {
        wantPull = false;
        E.startPull();
        publish({ dyno: true });
      }
      if (wantSel) {
        E.select(wantSel);
        wantSel = null;
        publish();
      }
    }
    for (const e of E.events.splice(0)) {
      snd.event(e, E);
      if (['fire', 'stop', 'stall', 'up', 'down', 'clunk'].includes(e)) publish();
      if (e === 'pop' && smoke && floor.visible) smoke.pop(E);
      if (e === 'sprint') publish({ sprint: E.t60 });
      if (e === 'break') broke();
      if (e === 'deny') store.set({ note: { text: E.why, at: performance.now() } });
    }
    snd.update(E, dt);
    const w = E.rpm * 6 * dt * S.speed;
    S.theta = (S.theta + w) % 7200;
    const wr = w * D,
      r = 0.627;
    pump -= wr;
    alt -= (wr * r) / 0.247;
    wp -= (wr * r) / 0.367;
    ac -= (wr * r) / 0.307;
    roll += (wr * r) / 0.195; // runs on the back of the belt, so it turns the other way
    stator -= E.multiply < 1.03 ? wr * 0.97 : 0;
    plate += ((E.state === 'running' ? 0.72 + 0.28 * E.throttle : 0.05) - plate) * Math.min(1, dt * 12);
    valve += (clamp((E.water - 76) / 14) - valve) * Math.min(1, dt * 3);
    S.turboA -= Math.min(((E.turbo * 1000 * Math.PI) / 30) * S.speed * 0.05, 26) * dt;
    pin += ((E.state === 'cranking' ? 1 : 0) - pin) * Math.min(1, dt * 18);
    driveline(dt);
    uGlow.value = clamp(E.glow, 0, 1.05);
    S.ex += (S.explode - S.ex) * Math.min(1, dt * 7);
    if (Math.abs(S.explode - S.ex) < 0.0008) S.ex = S.explode;
    S.open += (S.openT - S.open) * Math.min(1, dt * 6);
    if (fade > 0) {
      fade = Math.max(0, fade - dt * 2.6);
      mFade.uniforms.o.value = fade * 0.3;
      if (!fade) dress();
    }
    if (flow) flow.update(dt, E, S, S.fluids, (E.rpm / 120) * S.speed > 5);
    if (smoke) smoke.update(dt, E, !S.unit && S.ex < 0.05);
    if (!calm && !S.unit) {
      const a = E.rpm > 40 ? (0.002 + 0.0025 * E.boost) * (E.state === 'cranking' ? 2.4 : 1.25 - E.rpm / 8000) : 0,
        t = performance.now() / 1000;
      jolt += ((E.fault ? E.kick : 0) - jolt) * Math.min(1, dt * 40);
      root.rotation.z = a * 0.7 * Math.sin(t * (38 + E.rpm * 0.004)) + jolt * 0.03 * (0.75 + 0.25 * Math.sin(t * 61));
      root.position.y = a * 0.6 * Math.sin(t * 51) - jolt * 0.035 * Math.sin(t * 47);
    } else {
      root.rotation.z = 0;
      root.position.y = 0;
    }
    if (fly) {
      fly.t = Math.min(1, fly.t + dt / 0.95);
      const k = 1 - (1 - fly.t) ** 3;
      cam.position.lerpVectors(fly.p0, fly.p1, k);
      ctl.target.lerpVectors(fly.t0, fly.t1, k);
      if (fly.t >= 1) fly = null;
    }
    floor.visible = !S.unit && S.ex < 0.05;
    road.m.visible = floor.visible && S.scope === 'car';
  }
  function draw() {
    ctl.update();
    pose();
    for (const f of frameFns) f(E);
    R.render(scene, cam);
  }
  function loop(t) {
    if (!alive) return;
    requestAnimationFrame(loop);
    if (!run) return;
    if (lt) ease(Math.min(200, t - lt));
    const dt = Math.min(0.05, (t - lt) / 1000 || 0);
    lt = t;
    advance(dt);
    draw();
  }

  // ---------- faults and tuning
  let setup = stockSetup('i540'),
    jolt = 0,
    demo = null;
  // After you pick a fault the engine idles, revs twice and settles, so that you hear and see the problem at every speed.
  // Touching a pedal takes over.
  const DEMO = [
    [2.6, 0],
    [1.5, 0.5],
    [1.9, 0],
    [2.2, 0.85],
    [1, 0],
  ];
  function demoGas(dt) {
    if (!demo) return 0;
    if (pedals.gas || pedals.brake || E.sel !== 'N' || E.pull || E.state === 'off') {
      endDemo();
      return 0;
    }
    if (E.state !== 'running' || E.sinceStart < 0.9) return 0;
    demo.t += dt;
    let t = demo.t;
    for (const [len, gas] of DEMO) {
      if (t < len) {
        E.load = Math.max(store.get().load / 100, gas ? 0.3 : 0); // some load, so that the turbo has work to do
        return gas;
      }
      t -= len;
    }
    endDemo();
    return 0;
  }
  function endDemo() {
    if (demo) E.load = store.get().load / 100;
    demo = null;
  }
  // look at the engine from the side where the failed part sits
  const SEE = {
    misfire: [V3(-0.6, 0.75, 0.95), 11.5, -0.5],
    leak: [V3(-0.45, 0.4, 1), 11],
    wastegate: [V3(-1, 0.55, 0.35), 9.5, -0.4],
    oil: [V3(0.9, 0.12, 0.8), 14.5, 0],
    water: [V3(-0.45, 0.2, 1), 13, 0.45],
    fuel: [V3(-0.8, 0.5, -1), 14.5, -1.1],
  };
  function lookAtFault() {
    const [d, far, low = 0] = SEE[E.fault.id],
      c = spot(E.fault.id === 'fuel' ? 'tail' : 'bad');
    if (!c) return;
    const at = c.clone().lerp(V3(0, 1, 0), 0.6);
    goTo([at.x, at.y - low, at.z], d.toArray(), phone ? far * 1.3 : far);
  }
  const showFault = (extra = {}) => {
    const f = E.fault;
    store.set({ fault: f && { ...f, tries: 0, msg: null, ...extra } });
  };
  function broke() {
    demo = null;
    markFault();
    showFault();
    store.set({
      note: { text: BREAKS[E.fault.id].name, at: performance.now() },
      mode: store.get().mode === 'faults' ? 'faults' : 'garage',
      dyno: false,
    });
    S.flow = false;
    if (S.unit) closeUnit();
    dress();
    publish();
  }
  const label = (id) => BREAKS[id] || FAULTS[id];
  // fly to a spot on the engine, seen from dir
  function goTo(at, dir, dist) {
    const f = V3(...dir).normalize(),
      c = V3(...at),
      d = dist * Math.max(1, 1.15 / cam.aspect);
    fly = { t: calm ? 1 : 0, p0: cam.position.clone(), t0: ctl.target.clone(), p1: c.clone().addScaledVector(f, d), t1: c };
  }

  const api = {
    engine: E,
    mode(m) {
      if (S.unit) closeUnit();
      if (m !== 'faults') endDemo();
      const was = S.flow;
      S.flow = m === 'flow';
      if (S.flow) S.explode = 0;
      store.set({ mode: m, dyno: false, stop: null, explode: Math.round(S.explode * 100) });
      dress();
      if (was && !S.flow) measure(() => frame(shown(), homeDir()));
    },
    fluid(k, only) {
      const all = Object.keys(S.fluids);
      S.fluids = only ? Object.fromEntries(all.map((q) => [q, q === k || k === 'all'])) : { ...S.fluids, [k]: !S.fluids[k] };
      store.set({ fluids: S.fluids });
    },
    // a stop on a journey: [name, text, at, dir, dist, live, needs the whole powertrain]
    stopAt(key, s) {
      if (s[6] && S.scope !== 'car') api.scope('car');
      store.set({ stop: key });
      goTo(s[2], s[3], s[4]);
    },
    setFault(id, hidden = false) {
      snd.init();
      E.repair();
      E.fault = { id, cyl: (Math.random() * CYL) | 0 };
      E.starving = false;
      // the car comes in warm, and with a dead coolant pump already on its way up
      E.water = id === 'water' ? 95 : clamp(E.water, 88, 95);
      showFault({ hidden });
      store.set({ fixed: null, dyno: false });
      if (S.unit) closeUnit();
      S.explode = S.ex = 0;
      if (S.view === 'cut') S.view = 'solid'; // the cut would hide some of the parts that fail
      markFault();
      dress();
      publish({ explode: 0 });
      if (hidden) measure(() => frame(shown(), homeDir()));
      else lookAtFault();
      api.replay();
    },
    // start the engine if needed, then let it idle and rev
    replay() {
      snd.init();
      if (E.state === 'off') E.start();
      else if (E.sel !== 'N' && Math.abs(E.v) < 0.5) E.select('N');
      demo = { t: 0 };
      publish();
    },
    // back to the list of faults, with a healthy engine
    menu() {
      endDemo();
      E.repair();
      if (E.water > 100) E.water = 95;
      if (S.unit) closeUnit();
      markFault();
      dress();
      store.set({ fault: null, fixed: null, mode: 'faults' });
      measure(() => frame(shown(), homeDir()));
    },
    // where to draw the label of the failed part, in pixels of the picture
    mark() {
      if (!marked || S.unit || !studying() || S.ex > 0.05) return null;
      cam.updateMatrixWorld();
      const v = spot('bad').clone().project(cam);
      return v.z > 1 ? null : { x: ((v.x + 1) / 2) * box.clientWidth, y: ((1 - v.y) / 2) * box.clientHeight };
    },
    mystery() {
      const last = E.fault?.id,
        ids = Object.keys(FAULTS).filter((k) => k !== last);
      api.setFault(ids[(Math.random() * ids.length) | 0], true);
    },
    reveal() {
      store.set({ fault: { ...store.get().fault, hidden: false, gaveUp: true, msg: null } });
      dress();
      lookAtFault();
      api.replay();
    },
    repair() {
      const f = E.fault;
      E.repair();
      if (E.water > 100) E.water = 95;
      endDemo();
      markFault();
      dress();
      store.set({ fault: null, fixed: f && { id: f.id, tries: 0 } });
    },
    // swap one part for a new one
    replace(key) {
      const f = E.fault,
        p = SUSPECTS[key],
        view = store.get().fault,
        tries = (view?.tries || 0) + 1;
      if (!f || !p) return;
      if (FAULTS[f.id]?.fix === key) {
        const id = f.id;
        E.repair();
        if (E.water > 100) E.water = 95;
        store.set({ fault: null, fixed: { id, tries, hidden: view.hidden }, mode: 'faults' });
        markFault();
        if (S.unit) closeUnit();
        dress();
        api.replay(); // the same revs again, now healthy
        return;
      }
      store.set({
        fault: {
          ...view,
          tries,
          msg: `The old ${p.name} ${p.name.endsWith('s') ? 'were' : 'was'} fine, and the problem is still there.`,
        },
      });
    },
    showPart(comp, sub) {
      const l = units.filter((u) => u.comp === comp),
        u = comp === 'piston' ? l.find((q) => q.cyl === E.fault?.cyl) || l[0] : l[0];
      if (!u) return;
      if (u.car && S.scope !== 'car') api.scope('car');
      openUnit(u, sub && u.objs.some((r) => r.sub === sub) ? sub : null);
    },
    faultName: label,
    setup(patch) {
      setup =
        patch.base && patch.base !== setup.base
          ? { ...stockSetup(patch.base), turbo: setup.turbo, exhaust: setup.exhaust, limit: setup.limit }
          : { ...setup, ...patch };
      E.tune = buildTune(setup);
      store.set({ setup, tune: setup.base });
    },
    stock() {
      setup = stockSetup(setup.base);
      E.tune = buildTune(setup);
      store.set({ setup });
    },
    // called by the canvas component; returns the clean-up function
    attach(canvas) {
      cv = canvas;
      box = canvas.parentElement;
      alive = true;
      lt = 0;
      R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance' });
      R.toneMapping = THREE.ACESFilmicToneMapping;
      R.toneMappingExposure = 1.1;
      R.shadowMap.enabled = true;
      R.shadowMap.type = THREE.PCFShadowMap;
      R.localClippingEnabled = true;
      ctl = new OrbitControls(cam, cv);
      ctl.target.set(0, 1.3, 0);
      ctl.enableDamping = true;
      ctl.dampingFactor = 0.09;
      ctl.minDistance = 1.2;
      ctl.maxDistance = 60;
      studio();
      listen();
      size();
      const ro = new ResizeObserver(() => {
        size();
        if (units.length && !S.unit && !fly) {
          measure(() => frame(shown(), cam.position.clone().sub(ctl.target)));
          fly.t = 1;
        }
      });
      ro.observe(box);
      if (!units.length)
        loadPieces(engineFile, (p) => store.set({ progress: p }), mat)
          .then(async (b) => {
            if (!alive || units.length) return;
            byUnit = b;
            build();
            dress();
            frame(shown(), homeDir());
            fly.t = 1;
            publish({ ready: true });
            requestAnimationFrame(loop);
          })
          .catch((e) => {
            console.error(e);
            store.set({ error: e.message });
          });
      if (units.length) requestAnimationFrame(loop);
      return () => {
        alive = false;
        ro.disconnect();
        ctl.dispose();
        R.dispose();
      };
    },
    onFrame(f) {
      frameFns.add(f);
      return () => frameFns.delete(f);
    },
    power() {
      snd.init();
      if (E.state === 'off') E.start();
      else E.stop();
      wantSel = null;
      wantPull = false;
      publish();
    },
    gas(v) {
      pedals.gas = v;
    },
    brake(v) {
      pedals.brake = v;
    },
    select(s) {
      snd.init();
      if (E.state !== 'running') {
        if (s === 'N') return;
        if (E.state === 'off') E.start();
        wantSel = s;
        publish();
        return;
      }
      E.select(s);
      publish();
    },
    paddle(d) {
      if (E.sel === 'N' || E.sel === 'R') {
        if (d > 0) api.select('M');
        return;
      }
      E.paddle(d);
      publish();
    },
    tune(k) {
      api.setup({ base: k });
    },
    load(v) {
      E.load = v / 100;
      store.set({ load: v });
    },
    dyno() {
      if (E.pull) return;
      snd.init();
      if (E.state === 'off') E.start();
      wantPull = true;
      if (S.unit) {
        S.sub = null;
        closeUnit();
      }
      publish();
    },
    sound() {
      snd.setOn(!snd.on);
      store.set({ sound: snd.on });
    },
    view(v) {
      S.view = v;
      dress();
      publish();
    },
    scope(s) {
      if (S.unit) {
        S.sub = null;
        S.unit = null;
        fade = 0;
        S.explode = S.back || 0;
      }
      S.scope = s;
      ground();
      dress();
      publish({ explode: Math.round(S.explode * 100) });
      measure(() => frame(shown(), homeDir()));
    },
    speed(v) {
      S.speed = v;
      publish();
    },
    explode(v) {
      if (v && S.flow && !S.unit) {
        store.set({ note: { text: 'The flow is hidden while the engine is pulled apart', at: performance.now() } });
      }
      if (S.unit) S.openT = v / 100;
      else S.explode = v / 100;
      store.set({ explode: v });
    },
    refit() {
      if (!S.unit) measure(() => frame(shown(), cam.position.clone().sub(ctl.target)));
    },
    cut(v) {
      if (S.scope === 'car') S.cutX = v / 100;
      else S.cut = v / 100;
      clip.constant = v / 100;
      store.set({ cut: v });
    },
    open(comp) {
      const u = comp === 'piston' ? units.find((u) => u.cyl === 0) : find(comp);
      if (u) openUnit(u);
    },
    openUnit,
    piece(sub) {
      if (S.unit) openUnit(S.unit, sub);
    },
    back,
    home() {
      S.sub = null;
      closeUnit();
    },
    siblings: (u) => units.filter((q) => q.comp === u.comp && q !== u),
    has: (u, sub) => u.objs.some((r) => r.sub === sub),
    // for tests
    debug: {
      S,
      units,
      cam,
      ang,
      mem,
      held,
      get flow() {
        return flow;
      },
      advance,
      draw,
      dress,
      pedals,
      openUnit,
      closeUnit,
      stopLoop() {
        run = false;
      },
      get R() {
        return R;
      },
      get ctl() {
        return ctl;
      },
    },
    get theta() {
      return S.theta;
    },
  };
  return api;
}
