// The 3D side of the Raptor bench. React calls the functions returned here and reads the store.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import raptorFile from '../assets/raptor.bin?url';
import { loadPieces } from '../bench/pack.js';
import { accent, clip, hot, mFade, mG, mat, mX, uCut, uGlow } from '../bench/materials.js';
import { createFlow } from './flow.js';
import { COMPS, LABELS } from './parts.js';
import { createPlace, GROUND } from './place.js';
import { createPlume } from './plume.js';
import { Raptor, STEPS } from './sim.js';
import { Sound } from './sound.js';

accent.set(0x2f6bff);
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  D = Math.PI / 180,
  PIVOT = V3(0, 6.35, 0),
  calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
// where each component goes when the whole engine is pulled apart
const OUT = {
  nozzle: [0, -2.7, 0],
  injector: [0, -0.9, 0],
  oxpb: [0, 0.35, 0],
  oxpump: [0, 1.7, 0],
  fuelpump: [2.3, 0.4, 0],
  fuelpb: [1.6, 0.1, -2.0],
  hotduct: [1.0, -0.6, 0],
  mainline: [1.6, -1.8, 1.7],
  return: [0.1, -0.5, -2.2],
  loxline: [0.9, 1.6, -1.6],
  spin: [-1.6, 0.4, 1.6],
  press: [-1.4, 0.8, -2.2],
  'valve#0': [2.4, -0.7, 1.9],
  'valve#1': [2.6, 0.3, -2.4],
  'valve#2': [-1.7, 0.1, -1.6],
  'valve#3': [1.3, 1.9, -2.1],
  'igniter#0': [-0.9, 0.35, 1.0],
  'igniter#1': [-1.2, 0.35, -0.5],
  'igniter#2': [2.5, 0.2, -2.3],
  'igniter#3': [0.7, 0.2, -2.3],
  ecu: [-2.0, -0.5, 0],
  oxduct: [0, 0.9, -2.6],
  'valve#4': [0, 0.9, -3.8],
  film: [0, -1.5, 0],
  purge: [-1.3, -0.7, 2.4],
  sensors: [0.6, 0.2, 3.4],
  exciter: [-0.6, 1.9, 1.3],
  bleed: [0.3, -1.6, 2.4],
  dock: [-1.9, 2.3, 1.5],
  gimbal: [0, 3.2, 0],
  'tvc#0': [-1.9, 1.6, 0],
  'tvc#1': [0, 1.8, 2.0],
};
// outer shells that turn to glass
const HOUSE = new Set(
  (
    'nozzle.jacket nozzle.inletring nozzle.bellring nozzle.saddle nozzle.liner nozzle.channels nozzle.collector nozzle.exitring injector.manifold injector.dome injector.face oxpump.housing oxpump.inlet oxduct.duct oxduct.flanges film.ring film.feed bleed.oxygen bleed.methane purge.lines ' +
    'oxpb.can fuelpump.housing fuelpump.collector fuelpump.inlet fuelpb.can fuelpb.head fuelpb.duct hotduct.duct mainline.pipe return.tofuel return.frombell return.toox loxline.pipe ' +
    'valve.body press.oxtap press.fueltap ecu.case spin.bottle spin.oxgas spin.fuelgas gimbal.cone gimbal.yoke'
  ).split(' '),
);
// never cut: they turn, or are too small to be worth it
const WHOLE = new Set(
  'oxpump.turbine oxpump.shaft oxpump.impeller oxpump.inducer oxpump.bearings fuelpump.turbine fuelpump.shaft fuelpump.impeller1 fuelpump.impeller2 fuelpump.inducer fuelpump.bearings oxpump.seals fuelpump.seals'.split(
    ' ',
  ),
);
const WHOLECOMP = new Set([
  'igniter',
  'tvc',
  'ecu',
  'spin',
  'press',
  'valve',
  'stand',
  'return',
  'mainline',
  'loxline',
  'oxduct',
  'purge',
  'sensors',
  'exciter',
  'bleed',
  'dock',
]);
// small pieces spread over the engine: they open in place, with a ghost of the rest around them
const GHOST = new Set(['sensors', 'exciter', 'purge', 'bleed', 'dock']);
const HOME = V3(0.62, 0.16, 1);
const DIRS = {
  nozzle: V3(0.5, 0.12, 1),
  injector: V3(0.5, 0.55, 1),
  oxpump: V3(0.55, 0.35, 1),
  oxpb: V3(0.4, 0.6, 1),
  fuelpump: V3(0.8, 0.35, 1),
  fuelpb: V3(1, 0.35, -0.9),
  hotduct: V3(0.2, 0.5, 1),
  mainline: V3(1, 0.1, 0.9),
  return: V3(0.6, 0.35, -1),
  loxline: V3(0.7, 0.5, -1),
  spin: V3(-0.7, 0.35, 1),
  press: V3(-0.6, 0.3, -1),
  gimbal: V3(0.6, 0.5, 1),
  ecu: V3(-1, 0.3, 0.6),
  oxduct: V3(-0.8, 0.3, -1),
  film: V3(0.5, 0.6, 1),
  purge: V3(-0.6, 0.35, 1),
  sensors: V3(0.5, 0.25, 1),
  exciter: V3(0.2, 0.35, 1),
  bleed: V3(0.3, 0.15, 1),
  dock: V3(-0.7, 0.6, 1),
  'valve#4': V3(-1, 0.3, -0.7),
  'valve#0': V3(0.7, 0.3, 1),
  'valve#1': V3(1, 0.3, -0.8),
  'valve#2': V3(-0.8, 0.3, -1),
  'valve#3': V3(0.6, 0.4, -1),
  'igniter#0': V3(-0.6, 0.4, 1),
  'igniter#1': V3(-1, 0.4, -0.4),
  'igniter#2': V3(1, 0.4, -0.8),
  'igniter#3': V3(-0.7, 0.4, -1),
  'tvc#0': V3(-0.35, 0.2, 1),
  'tvc#1': V3(1, 0.2, 0.4),
};

export function createStage(store) {
  const E = new Raptor(),
    snd = new Sound();
  const S = {
    view: 'solid',
    explode: 0,
    ex: 0,
    unit: null,
    sub: null,
    open: 1,
    openT: 1,
    hover: null,
    slow: false,
    flow: false,
    flight: false,
    turnO: 0,
    turnF: 0,
  };
  let cv, box, R, ctl, plume, place, flow;
  const scene = new THREE.Scene(),
    cam = new THREE.PerspectiveCamera(32, 1, 0.1, 900),
    eng = new THREE.Group(), // swings on the gimbal
    fixed = new THREE.Group(); // bolted to the stand
  eng.position.copy(PIVOT);
  const body = new THREE.Group();
  body.position.copy(PIVOT).negate();
  eng.add(body);
  scene.add(eng, fixed);
  cam.position.copy(HOME).multiplyScalar(24);
  const frameFns = new Set(),
    units = [];
  const publish = (extra = {}) => store.set({ state: E.state, view: S.view, unit: S.unit, sub: S.sub, slow: S.slow, ...extra });

  function studio() {
    const s = new THREE.Scene();
    s.add(new THREE.Mesh(new THREE.BoxGeometry(30, 16, 30), new THREE.MeshBasicMaterial({ color: 0x3b4252, side: THREE.BackSide })));
    const p = (x, y, z, w, h, i, c = 0xffffff) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide }),
      );
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      s.add(m);
    };
    p(0, 7.6, 0, 11, 6, 2.6, 0xdfe8ff);
    p(-13, 1, 7, 5, 10, 5.5, 0xffa566); // the sunset
    p(12, 3, 5, 3, 11, 5, 0xe8f0ff);
    p(2, 3, -13, 13, 3, 3.4, 0xaec4ff);
    p(3, 1, 14, 5, 2, 3);
    p(0, -7, 0, 24, 24, 0.5, 0xd9c8bc);
    scene.environment = new THREE.PMREMGenerator(R).fromScene(s, 0.025).texture;
    scene.environmentIntensity = 0.72;
  }
  const sun = new THREE.DirectionalLight(0xdfe6ff, 1.0);
  sun.position.set(9, 15, 12);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 12, bottom: -26, near: 1, far: 60 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.12;
  const rim = new THREE.DirectionalLight(0xff8a4a, 1.5);
  rim.position.set(-12, 5, 6);
  scene.add(sun, sun.target, rim);

  // ---------- assembly
  const TVC = { 'tvc#0': [V3(-0.55, 4.92, 0), V3(-1.55, 6.5, 0)], 'tvc#1': [V3(0, 4.92, 0.55), V3(0, 6.5, 1.55)] };
  function build(by) {
    for (const [id, list] of Object.entries(by)) {
      const comp = id.split('#')[0],
        g = new THREE.Group(),
        u = { id, comp, label: LABELS[id], g, objs: [], out: V3(...(OUT[id] || [0, 0, 0])), tvc: TVC[id] };
      (comp === 'stand' ? fixed : u.tvc ? scene : body).add(g);
      for (const o of list) {
        const d = o.userData,
          r = {
            o,
            sub: d.sub,
            anim: d.anim || '',
            d,
            pos: o.position.clone(),
            q: o.quaternion.clone(),
            ex: V3(...d.ex),
            meshes: [],
            fixed: !!d.fixed,
          },
          key = comp + '.' + d.sub;
        o.traverse((m) => {
          if (!m.isMesh) return;
          const look = m.userData.look;
          m.userData = {
            u,
            r,
            look,
            solid: mat(look),
            cut: WHOLECOMP.has(comp) || WHOLE.has(key) ? mat(look) : mat(look, true),
            house: HOUSE.has(key),
          };
          m.castShadow = m.receiveShadow = true;
          r.meshes.push(m);
        });
        g.add(o);
        u.objs.push(r);
      }
      units.push(u);
    }
    flow = createFlow(body);
    plume = createPlume(body);
    scene.add(plume.splash);
    place = createPlace(scene, mat);
  }
  const tq = new THREE.Quaternion(),
    a = V3(),
    b = V3(),
    UP = V3(0, 1, 0),
    X = V3(1, 0, 0),
    ax = V3(),
    un = new THREE.Quaternion();
  function pose() {
    eng.updateMatrixWorld(true);
    un.copy(eng.quaternion).invert();
    for (const u of units) {
      if (!u.g.visible) continue;
      const foc = S.unit === u,
        k = foc ? S.open : 0;
      if (u.tvc) {
        body.localToWorld(a.copy(u.tvc[0]));
        b.copy(u.tvc[1]);
        u.len = a.distanceTo(b);
        b.sub(a).normalize();
        u.g.position.copy(a);
        u.g.quaternion.setFromUnitVectors(UP, b);
        if (u.id === 'tvc#0') u.g.quaternion.multiply(tq.setFromAxisAngle(UP, Math.PI / 2));
        if (!foc) u.g.position.addScaledVector(u.out, S.ex);
      } else u.g.position.copy(u.out).multiplyScalar(foc ? 0 : S.ex);
      for (const r of u.objs) {
        const o = r.o;
        o.position.copy(r.pos);
        if (r.anim === 'ox') o.rotation.y = S.turnO;
        else if (r.anim === 'fuel') o.rotation.y = S.turnF;
        else if (r.anim === 'body') o.position.y += u.len - 1.9;
        else if (r.anim === 'ball') o.quaternion.setFromAxisAngle(ax.fromArray(r.d.ax), (Math.PI / 2) * (1 - (E.open || 0)));
        if (r.fixed && !S.ex && !k) {
          // the mounting ring stays with the stand while the engine swings
          o.quaternion.copy(un);
          o.position.copy(PIVOT).applyQuaternion(un).negate().add(PIVOT).add(r.pos);
        } else if (r.fixed) o.quaternion.identity();
        if (k) o.position.addScaledVector(r.ex, k);
      }
    }
  }

  // ---------- what is shown
  let fade = 0,
    phone = false,
    fly = null,
    moved = false; // the person has turned the picture
  const glassy = () => S.view === 'xray' || (S.flow && S.view === 'solid');
  const marked = new Set(); // components lit up during the slow start
  function dress() {
    const cut = S.view === 'cut' && !S.unit;
    uCut.value = cut ? 1 : 0;
    clip.set(V3(0, 0, -1), 0);
    for (const u of units) {
      const foc = S.unit === u,
        stand = u.comp === 'stand';
      u.g.visible = stand ? !S.unit && !S.flight && S.ex < 0.02 && S.explode === 0 : foc || !S.unit || fade > 0 || GHOST.has(S.unit.comp);
      for (const r of u.objs)
        for (const m of r.meshes) {
          const d = m.userData;
          let k = cut ? d.cut : d.solid,
            shadow = true,
            pick = !stand;
          if (S.unit && !foc) {
            k = mFade;
            shadow = pick = false;
          } else if (foc && S.sub && r.sub !== S.sub) {
            k = mG;
            shadow = false;
          } else if (!S.unit && glassy() && d.house) {
            k = mX;
            shadow = false;
          }
          const lit = !S.unit && marked.has(u.comp) && k !== mX;
          if (lit || (S.hover && pick && S.hover.u === u && k !== mG && (!S.unit || S.hover.r.sub === r.sub)))
            if (k.isMeshStandardMaterial) k = hot(k);
          m.material = k;
          // fully inside the solid jacket, so there is nothing to see and nothing to flicker through it
          m.visible = !(u.comp === 'nozzle' && r.sub === 'channels' && !S.unit && S.view === 'solid' && !glassy());
          // the bell's inner layers sit right behind the jacket, where their shadows would show through as streaks
          m.castShadow = shadow && !(u.comp === 'nozzle' && !foc && (r.sub === 'liner' || r.sub === 'channels'));
          d.pick = pick;
        }
    }
  }
  function frame(objs, dir, pad = 1.05, extra = []) {
    const f = dir.clone().normalize(),
      rt = V3(0, 1, 0).cross(f).normalize(),
      up = f.clone().cross(rt),
      P = extra.map((p) => [p.dot(rt), p.dot(up), p.dot(f)]),
      v = V3();
    for (const o of objs) {
      o.updateWorldMatrix(true, true);
      o.traverse((m) => {
        if (!m.isMesh || !m.userData.r) return;
        const p = m.geometry.attributes.position;
        for (let i = 0, n = Math.max(1, (p.count / 240) | 0); i < p.count; i += n) {
          v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld);
          P.push([v.dot(rt), v.dot(up), v.dot(f)]);
        }
      });
    }
    if (!P.length) return;
    const m = [0, 1, 2].map((k) => (Math.min(...P.map((q) => q[k])) + Math.max(...P.map((q) => q[k]))) / 2),
      c = V3().addScaledVector(rt, m[0]).addScaledVector(up, m[1]).addScaledVector(f, m[2]),
      ty = Math.tan((cam.fov * D) / 2) * (phone ? 0.62 : 0.8),
      tx = Math.tan((cam.fov * D) / 2) * cam.aspect * 0.9;
    let d = 0.6;
    for (const q of P) d = Math.max(d, q[2] - m[2] + Math.max(Math.abs(q[0] - m[0]) / tx, Math.abs(q[1] - m[1]) / ty));
    c.y -= phone ? 0 : d * 0.012;
    to(c, f, d * pad);
  }
  function to(c, f, d) {
    fly = { t: calm ? 1 : 0, p0: cam.position.clone(), t0: ctl.target.clone(), p1: c.clone().addScaledVector(f, d), t1: c.clone() };
  }
  const goTo = (at, dir, dist) => to(V3(...at), V3(...dir).normalize(), dist * Math.max(1, 1.1 / cam.aspect));
  const firing = () => E.x > 0.05 || E.state === 'starting';
  // the whole engine; while it burns, step back to fit the flame
  function whole(dir = HOME) {
    const e = E.spread,
      deep =
        S.explode > 0.02 || S.flow || !firing()
          ? []
          : S.flight
            ? [V3(-3 - 13 * e * e, -8 - 10 * e, 0), V3(3 + 13 * e * e, -8 - 10 * e, 0)]
            : [V3(0, -12.5, 0)];
    frame(
      units.filter((u) => u.comp !== 'stand').map((u) => u.g),
      dir,
      1.05,
      deep,
    );
    moved = false;
  }
  const again = () => !S.unit && !moved && !S.flow && whole(cam.position.clone().sub(ctl.target));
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
      S.openT = GHOST.has(u.comp) ? 0 : 1;
      fade = calm ? 0 : 1;
    }
    S.sub = sub;
    S.hover = null;
    dress();
    publish({ explode: Math.round(S.openT * 100), tip: null });
    const t = E.tilt;
    measure(() =>
      frame(
        u.objs.filter((r) => !sub || r.sub === sub).map((r) => r.o),
        same ? cam.position.clone().sub(ctl.target) : (DIRS[u.id] || DIRS[u.comp] || HOME).clone(),
        sub ? 1.35 : 1.08,
      ),
    );
    E.tilt = t;
  }
  function closeUnit(look = true) {
    if (!S.unit) return;
    S.unit = null;
    S.sub = null;
    S.hover = null;
    fade = 0;
    S.explode = S.back || 0;
    dress();
    publish({ explode: Math.round(S.explode * 100), tip: null });
    if (look) measure(() => whole());
  }

  // ---------- picking
  const ray = new THREE.Raycaster(),
    mp = new THREE.Vector2();
  let down = null,
    last = 0;
  function hit(e) {
    const q = cv.getBoundingClientRect();
    mp.set(((e.clientX - q.left) / q.width) * 2 - 1, 1 - ((e.clientY - q.top) / q.height) * 2);
    ray.setFromCamera(mp, cam);
    const l = ray
        .intersectObjects(
          units.filter((u) => u.g.visible && u.comp !== 'stand').map((u) => u.g),
          true,
        )
        .filter((h) => {
          const d = h.object.userData;
          return d.pick && !(S.view === 'cut' && !S.unit && d.cut !== d.solid && clip.distanceToPoint(h.point) < 0);
        }),
      // through glass, prefer what is inside
      solid = glassy() && !S.unit ? l.find((h) => !h.object.userData.house) : null;
    return (solid || l[0])?.object.userData;
  }
  function listen() {
    cv.addEventListener('pointerdown', (e) => {
      down = [e.clientX, e.clientY];
      fly = null;
    });
    cv.addEventListener('wheel', () => ((moved = true), (fly = null)), { passive: true });
    cv.addEventListener('pointerup', (e) => {
      if (!down) return;
      const m = Math.hypot(e.clientX - down[0], e.clientY - down[1]);
      down = null;
      if (m > 6) moved = true;
      if (m > 6 || !units.length) return;
      const h = hit(e);
      if (h) S.unit ? openUnit(S.unit, h.r.sub) : openUnit(h.u);
    });
    cv.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch' || e.buttons || !units.length || performance.now() - last < 45) return;
      last = performance.now();
      const h = hit(e) || null;
      if (h?.r !== S.hover?.r) {
        S.hover = h;
        dress();
      }
      cv.style.cursor = h ? 'pointer' : 'grab';
      const q = cv.getBoundingClientRect(),
        c = h && COMPS[h.u.comp];
      store.set({
        tip: h
          ? {
              text: S.unit ? c.subs[h.r.sub]?.[0] : c.name + (h.u.label ? ', ' + h.u.label : ''),
              x: e.clientX - q.left,
              y: Math.max(36, e.clientY - q.top),
              w: q.width,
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
    alive = true,
    slow = 0,
    tier = 0,
    shake = 0,
    seen = -1;
  function size() {
    const q = box.getBoundingClientRect();
    if (!q.width || !q.height) return;
    R.setPixelRatio(tier ? 1 : Math.min(devicePixelRatio, 2));
    R.setSize(q.width, q.height, false);
    cam.aspect = q.width / q.height;
    phone = q.width < 640;
    if (phone) cam.setViewOffset(q.width, q.height, 0, Math.min(44, q.height * 0.12), q.width, q.height);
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
  function advance(real) {
    const dt = real * (S.slow ? 0.12 : 1);
    for (let i = 0, n = Math.max(1, Math.ceil(dt / 0.004)); i < n; i++) E.step(dt / n);
    E.open = clamp(E.state === 'off' ? 0 : E.state === 'stopping' ? E.x * 2 : E.state === 'starting' && E.t < 0.7 ? 0 : 0.12 + 0.88 * E.x);
    const was = store.get();
    for (const e of E.events.splice(0)) {
      snd.event(e);
      if (e === 'still') again();
      if (e === 'space')
        store.set({ climbing: false, note: { text: 'Space. Almost no air pushes back on the exhaust now.', at: performance.now() } });
    }
    if (was.state !== E.state) {
      if (E.state === 'running') marked.clear();
      dress();
      publish();
    }
    const st = E.stage;
    if (st !== seen) {
      seen = st;
      marked.clear();
      if (S.slow && st >= 0)
        for (const c of {
          spin: ['spin'],
          igniter: ['igniter'],
          oxpb: ['oxpb', 'oxpump'],
          fuelpb: ['fuelpb', 'fuelpump'],
          injector: ['injector'],
        }[STEPS[st].look] || [])
          marked.add(c);
      dress();
      store.set({ step: st });
    }
    const alt = Math.round(E.alt * 10) / 10;
    if (alt !== was.alt) store.set({ alt });
    snd.update(E);
    const v = S.slow ? 5 : 31;
    S.turnO = (S.turnO + v * E.ox * real) % (Math.PI * 2);
    S.turnF = (S.turnF - v * 1.17 * E.fuel * real) % (Math.PI * 2);
    uGlow.value = 0.62 * E.x;
    S.ex += (S.explode - S.ex) * Math.min(1, real * 7);
    if (Math.abs(S.explode - S.ex) < 0.0008 && S.ex !== S.explode) {
      S.ex = S.explode;
      dress();
    }
    S.open += (S.openT - S.open) * Math.min(1, real * 6);
    if (fade > 0) {
      fade = Math.max(0, fade - real * 2.6);
      mFade.uniforms.o.value = Math.max(fade * 0.3, S.unit && GHOST.has(S.unit.comp) ? 0.22 : 0);
      if (!fade) dress();
    }
    const flat = S.unit || S.ex > 0.02;
    eng.rotation.set(flat ? 0 : -E.tilt[1] * D, 0, flat ? 0 : E.tilt[0] * D);
    shake += ((flat || calm ? 0 : E.x) - shake) * Math.min(1, real * 9);
    const t = performance.now() / 1000;
    eng.position.set(
      PIVOT.x + 0.006 * shake * Math.sin(t * 83),
      PIVOT.y + 0.005 * shake * Math.sin(t * 97),
      PIVOT.z + 0.006 * shake * Math.sin(t * 71),
    );
    if (fly) {
      fly.t = Math.min(1, fly.t + real / 1.05);
      const k = 1 - (1 - fly.t) ** 3;
      cam.position.lerpVectors(fly.p0, fly.p1, k);
      ctl.target.lerpVectors(fly.t0, fly.t1, k);
      if (fly.t >= 1) fly = null;
    }
    if (S.flight && E.climb && !moved && !fly) {
      // drift back as the exhaust opens out
      const e = E.spread,
        want = 24 + 34 * e;
      a.copy(cam.position).sub(ctl.target);
      a.setLength(a.length() + (Math.max(want, a.length()) - a.length()) * Math.min(1, real * 0.6));
      ctl.target.y += (-1.5 - 6 * e - ctl.target.y) * Math.min(1, real * 0.6);
      cam.position.copy(ctl.target).add(a);
    }
    const show = !S.unit && S.ex < 0.02 && S.explode === 0;
    flow.update(real * (S.slow ? 0.5 : 1), E, S.flow && show ? store.get().kinds : null);
    plume.update(dt, E, cam, show, (S.view !== 'solid' || S.flow) && show, S.flight);
    place.update(real, E, show, S.flight, cam);
    place.pad.visible &&= show;
    sun.intensity = 1.0 + (S.flight ? 1.8 * clamp(E.alt / 60) : 0);
    R.toneMappingExposure += ((show ? 1.05 - 0.55 * E.x : 1.6) - R.toneMappingExposure) * Math.min(1, real * 5); // a brighter room to study parts in, and like a camera, less light when the flame is bright
  }
  const off = V3();
  function draw() {
    ctl.update();
    if (!S.flight && !S.unit && cam.position.y < GROUND + 0.7) cam.position.y = GROUND + 0.7; // stay above the ground
    // keep depth exact when far away, or thin walls flicker
    const near = clamp(cam.position.distanceTo(ctl.target) * 0.03, 0.02, 1);
    if (Math.abs(near - cam.near) > cam.near * 0.05) {
      cam.near = near;
      cam.updateProjectionMatrix();
    }
    pose();
    for (const f of frameFns) f(E);
    // the whole picture trembles a little while it burns
    const t = performance.now() / 1000,
      k = shake * 0.0011 * cam.position.distanceTo(ctl.target);
    off
      .set(Math.sin(t * 61) + Math.sin(t * 89), Math.sin(t * 73) + Math.sin(t * 101), 0)
      .multiplyScalar(k * 0.5)
      .applyQuaternion(cam.quaternion);
    cam.position.add(off);
    R.render(scene, cam);
    cam.position.sub(off);
  }
  function loop(t) {
    if (!alive) return;
    requestAnimationFrame(loop);
    if (api.hold) return;
    if (lt) ease(Math.min(200, t - lt));
    const dt = Math.min(0.05, (t - lt) / 1000 || 0);
    lt = t;
    advance(dt);
    draw();
  }

  const api = {
    engine: E,
    hold: false, // tests stop the clock and step it by hand
    tick(dt, n = 1) {
      for (let i = 0; i < n; i++) advance(dt);
      draw();
    },
    onFrame(f) {
      frameFns.add(f);
      return () => frameFns.delete(f);
    },
    power() {
      snd.init();
      if (E.state === 'off' || E.state === 'stopping') {
        if (S.explode && !S.unit) api.explode(0);
        S.slow = store.get().slow;
        E.start();
        again();
      } else E.stop();
      publish();
    },
    // start again from cold, slowly, with each step lit up
    slowStart() {
      snd.init();
      if (S.unit) closeUnit(false);
      S.explode = 0;
      S.slow = true;
      S.view = 'xray';
      Object.assign(E, { state: 'off', x: 0, ox: 0, fuel: 0, pbO: 0, pbF: 0, gas: 0, torch: 0, purge: 0, after: 0 });
      seen = -2;
      E.start();
      dress();
      publish({ explode: 0 });
      goTo([0.35, 4.3, 0], [0.55, 0.22, 1], 11.5);
      moved = true;
    },
    throttle(p) {
      p = Math.round(clamp(p, 40, 100));
      E.want = p / 100;
      store.set({ throttle: p });
    },
    steer(x, y) {
      const l = Math.hypot(x, y),
        k = l > 1 ? 1 / l : 1;
      E.steer = [x * k * 15, y * k * 15];
    },
    mode(m) {
      if (S.unit) closeUnit(false);
      const was = store.get().mode;
      S.flow = m === 'flow';
      S.flight = m === 'flight';
      if (m !== 'parts') S.explode = 0;
      if (S.flight || m === 'flow') S.view = 'solid';
      if (was === 'start' && S.view === 'xray') S.view = 'solid';
      if (!S.flight) {
        E.climb = 0;
        E.alt = 0;
      }
      marked.clear();
      store.set({ mode: m, stop: null, climbing: false, explode: Math.round(S.explode * 100) });
      dress();
      publish();
      measure(() => whole());
    },
    kind(k) {
      store.set({ kinds: { ...store.get().kinds, [k]: !store.get().kinds[k] } });
    },
    stopAt(i, s) {
      store.set({ stop: i });
      goTo(s[2], s[3], s[4]);
      moved = true;
    },
    altitude(h) {
      E.climb = 0;
      E.alt = clamp(h, 0, 120);
      store.set({ alt: E.alt, climbing: false });
      if (firing() && !moved) measure(() => whole(cam.position.clone().sub(ctl.target)));
    },
    ascend() {
      snd.init();
      if (E.climb) {
        E.climb = 0;
        store.set({ climbing: false });
        return;
      }
      if (E.state === 'off' || E.state === 'stopping') E.start();
      if (E.alt >= 119) E.alt = 0;
      E.climb = 1.7;
      moved = false;
      S.slow = false;
      publish({ climbing: true });
      measure(() => whole(cam.position.clone().sub(ctl.target)));
    },
    slow(v) {
      S.slow = v;
      publish();
    },
    view(v) {
      S.view = v;
      dress();
      publish();
    },
    explode(v) {
      if (S.unit) S.openT = v / 100;
      else {
        S.explode = v / 100;
        dress();
      }
      store.set({ explode: v });
    },
    refit() {
      measure(() => {
        const dir = cam.position.clone().sub(ctl.target);
        if (S.unit)
          frame(
            S.unit.objs.filter((r) => !S.sub || r.sub === S.sub).map((r) => r.o),
            dir,
            1.08,
          );
        else whole(dir);
      });
    },
    open: (id) => openUnit(units.find((u) => u.id === id || u.comp === id)),
    openUnit: (u) => openUnit(u),
    piece: (s) => openUnit(S.unit, s),
    has: (u, s) => u.objs.some((r) => r.sub === s),
    siblings: (u) => units.filter((q) => q.comp === u.comp && q !== u),
    home: () => closeUnit(),
    back() {
      if (S.sub) openUnit(S.unit);
      else closeUnit();
    },
    sound() {
      const v = !store.get().sound;
      snd.setOn(v);
      store.set({ sound: v });
    },
    attach(canvas) {
      cv = canvas;
      box = canvas.parentElement;
      alive = true;
      lt = 0;
      R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
      R.toneMapping = THREE.ACESFilmicToneMapping;
      R.shadowMap.enabled = true;
      R.shadowMap.type = THREE.PCFShadowMap;
      R.localClippingEnabled = true;
      ctl = new OrbitControls(cam, cv);
      ctl.target.set(0, 3, 0);
      ctl.enableDamping = true;
      ctl.dampingFactor = 0.09;
      ctl.minDistance = 0.8;
      ctl.maxDistance = 75;
      studio();
      listen();
      size();
      const ro = new ResizeObserver(() => {
        size();
        if (units.length && !S.unit && !fly && !moved) {
          measure(() => whole(cam.position.clone().sub(ctl.target)));
          fly.t = 1;
        }
      });
      ro.observe(box);
      if (units.length) requestAnimationFrame(loop);
      else
        loadPieces(raptorFile, (p) => store.set({ progress: p }), mat)
          .then((by) => {
            if (!alive || units.length) return;
            build(by);
            dress();
            pose();
            whole();
            fly.t = 1;
            publish({ ready: true });
            requestAnimationFrame(loop);
          })
          .catch((e) => {
            console.error(e);
            store.set({ error: e.message });
          });
      return () => {
        alive = false;
        ro.disconnect();
        ctl.dispose();
        R.dispose();
      };
    },
  };
  return api;
}
