// The 3D side of the Trent XWB bench. React calls the functions returned here and reads the store.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import engineFile from '../assets/airbus.bin?url';
import { loadPieces } from '../bench/pack.js';
import { accent, clip, hot, mFade, mG, mat, mX, uCut, uGlow } from '../bench/materials.js';
import { createFlow } from './flow.js';
import { COMPS } from './parts.js';
import { createFire } from './fire.js';
import { createPlace, GROUND } from './place.js';
import { STEPS, Trent } from './sim.js';
import { Sound } from './sound.js';

accent.set(0x00a3b4);
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  D = Math.PI / 180,
  calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
// where each component goes when the whole engine is pulled apart
// (model axes: -x is up, y is aft, z is towards the left wing tip)
const OUT = {
  intake: [0, -4.4, 0],
  fancowl: [0, -0.2, 0],
  fan: [0, -2.9, 0],
  fancase: [0, -1.9, 0],
  ipc: [0, 0.3, 0],
  vsv: [0, 0.3, 0],
  intercase: [0, 0.95, 0],
  hpc: [0, 1.45, 0],
  combustor: [0, 2.0, 0],
  fuel: [0, 2.0, 0],
  hpt: [0, 2.35, 0],
  ipt: [0, 2.65, 0],
  lpt: [0, 3.2, 0],
  tcc: [0, 2.9, 0],
  exhaust: [0, 6.6, 0],
  corecowl: [0, 1.4, 0],
  reverser: [0, 5.6, 0],
  shafts: [2.7, 1.3, 0],
  bearings: [3.7, 1.3, 0],
  gearbox: [1.5, 1.0, 0],
  generators: [2.0, -0.8, 0],
  starter: [1.9, 2.0, 0],
  hydraulics: [1.9, 0.1, 1.2],
  fuelsys: [1.8, -1.9, 0],
  oil: [0.6, -1.9, -2.4],
  control: [0.4, -1.9, 1.6],
  sensors: [-1.9, 1.6, 0],
  bleed: [-1.9, 0.6, 0],
  drains: [3.0, 0.4, 0],
  mounts: [-2.6, 3.4, 0],
  pylon: [-4.4, 3.6, 0],
};
// cowls in two halves: when the engine is pulled apart, the left half drops down and the right half goes up
const SPLIT = {
  'fancowl.left': [4.6, 0, 0.4],
  'fancowl.right': [-3.4, 0, -1.8],
  'corecowl.left': [4.2, 1.6, 0.4],
  'corecowl.right': [-2.9, 1.6, -1.8],
};
// outer shells that turn to glass
const HOUSE = new Set(
  (
    'intake.lip intake.outer intake.barrel intake.bulkhead fancowl.left fancowl.right fancowl.latches fancowl.strake reverser.sleeve reverser.cascades reverser.frame reverser.doors corecowl.left corecowl.right corecowl.front exhaust.sleeve ' +
    'fancase.case fancase.attrition fancase.acoustic fancase.ring ipc.case intercase.outer intercase.inner hpc.case combustor.case combustor.liner hpt.shroud ipt.case lpt.case gearbox.case pylon.fairing mounts.beam'
  ).split(' '),
);
// never cut: they turn, or are too small to be worth it
const WHOLE = new Set(
  'fan.blades fan.disc fan.fillers fan.spinner fan.spiral fan.roots ipc.rotor ipc.drum hpc.rotor hpc.drum hpt.blades hpt.disc ipt.blades ipt.disc lpt.blades lpt.disc fancase.struts intake.probe reverser.motor reverser.actuators reverser.links'.split(
    ' ',
  ),
);
const WHOLECOMP = new Set(
  'gearbox generators hydraulics starter fuelsys oil control sensors drains bleed mounts shafts bearings fuel vsv pylon wing'.split(' '),
);
// small pieces spread over the engine: they open in place, with a ghost of the rest around them
const GHOST = new Set('generators hydraulics starter fuelsys oil control sensors drains bleed fuel vsv tcc'.split(' '));
const HOME = V3(-1, 0.1, 0.8);
const DIRS = {
  intake: V3(-1, 0.2, 0.8),
  reverser: V3(-0.8, 0.3, 1),
  corecowl: V3(-0.6, 0.3, 1),
  exhaust: V3(1, 0.25, 0.8),
  fan: V3(-1, 0.2, 0.75),
  oil: V3(-0.5, -0.05, -1),
  fuelsys: V3(-0.6, -0.15, -1),
  gearbox: V3(-0.6, -0.12, 1),
  generators: V3(-0.6, -0.15, 1),
  hydraulics: V3(-0.6, -0.05, 1),
  starter: V3(0.5, 0.05, 1),
  drains: V3(-0.6, -0.15, 1),
  lpt: V3(-0.7, 0.3, 1),
};

export function createStage(store) {
  const E = new Trent(),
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
    turn: [0, 0, 0],
  };
  let cv, box, R, ctl, fire, place, flow;
  const scene = new THREE.Scene(),
    cam = new THREE.PerspectiveCamera(32, 1, 0.1, 900),
    eng = new THREE.Group(),
    fixed = new THREE.Group(); // the aeroplane
  const body = new THREE.Group();
  body.rotation.z = fixed.rotation.z = -Math.PI / 2; // modelled standing on its nose
  eng.add(body);
  scene.add(eng, fixed);
  cam.position.copy(HOME).multiplyScalar(24);
  const frameFns = new Set(),
    units = [];
  const publish = (extra = {}) =>
    store.set({
      state: E.state,
      view: S.view,
      unit: S.unit,
      sub: S.sub,
      slow: S.slow,
      ...extra,
    });

  function studio() {
    const s = new THREE.Scene();
    s.add(new THREE.Mesh(new THREE.BoxGeometry(30, 16, 30), new THREE.MeshBasicMaterial({ color: 0x76879c, side: THREE.BackSide })));
    const p = (x, y, z, w, h, i, c = 0xffffff) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(c).multiplyScalar(i),
          side: THREE.DoubleSide,
        }),
      );
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      s.add(m);
    };
    p(0, 7.6, 0, 16, 12, 2.4, 0xdcebff);
    p(-13, 2, 6, 6, 9, 2.6, 0xfff2dc); // the sun side
    p(12, 3, 5, 4, 11, 2.4, 0xe8f0ff);
    p(2, 3, -13, 16, 3, 2.2, 0xbcd4f4);
    p(3, 1, 14, 9, 2.5, 2.4);
    p(0, -7, 0, 28, 28, 0.55, 0xc8c2b8);
    scene.environment = new THREE.PMREMGenerator(R).fromScene(s, 0.025).texture;
    scene.environmentIntensity = 0.8;
  }
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.6);
  sun.position.set(-13, 16, 19);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {
    left: -13,
    right: 16,
    top: 12,
    bottom: -13,
    near: 1,
    far: 70,
  });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.12;
  const rim = new THREE.DirectionalLight(0xbfd6ff, 0.5);
  rim.position.set(12, 5, 8);
  scene.add(sun, sun.target, rim);

  // ---------- assembly
  // a ring of blades is stored as one blade; repeat it round the axis
  const rings = new Map();
  function ringOf(geo, n) {
    const key = geo.uuid + n;
    if (rings.has(key)) return rings.get(key);
    const P = geo.attributes.position,
      Q = geo.attributes.normal,
      A = geo.attributes.shade,
      I = geo.index,
      c = P.count,
      pos = new Float32Array(c * n * 3),
      nor = new Int8Array(c * n * 4), // the fourth value is the baked shade
      ix = new Uint32Array(I.count * n);
    for (let k = 0; k < n; k++) {
      const a = (k * 2 * Math.PI) / n,
        C = Math.cos(a),
        N = Math.sin(a);
      for (let i = 0; i < c; i++) {
        const j = (k * c + i) * 3,
          x = P.getX(i),
          z = P.getZ(i),
          u = Q.getX(i),
          w = Q.getZ(i);
        pos[j] = x * C + z * N;
        pos[j + 1] = P.getY(i);
        pos[j + 2] = z * C - x * N;
        nor.set([(u * C + w * N) * 127, Q.getY(i) * 127, (w * C - u * N) * 127, A.getX(i) * 127], (k * c + i) * 4);
      }
      for (let i = 0; i < I.count; i++) ix[k * I.count + i] = I.getX(i) + k * c;
    }
    const g = new THREE.BufferGeometry(),
      nb = new THREE.InterleavedBuffer(nor, 4);
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.InterleavedBufferAttribute(nb, 3, 0, true));
    g.setAttribute('shade', new THREE.InterleavedBufferAttribute(nb, 1, 3, true));
    g.setIndex(new THREE.BufferAttribute(ix, 1));
    rings.set(key, g);
    return g;
  }
  function build(by) {
    for (const [id, list] of Object.entries(by)) {
      const comp = id.split('#')[0],
        g = new THREE.Group(),
        u = {
          id,
          comp,
          g,
          objs: [],
          out: V3(...(OUT[id] || [0, 0, 0])),
        };
      (comp === 'wing' ? fixed : body).add(g);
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
            half: SPLIT[comp + '.' + d.sub] && V3(...SPLIT[comp + '.' + d.sub]),
            meshes: [],
          },
          key = comp + '.' + d.sub;
        o.traverse((m) => {
          if (!m.isMesh) return;
          if (d.rep) m.geometry = ringOf(m.geometry, d.rep);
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
      if (comp === 'reverser') u.doors = u.objs.filter((r) => r.anim === 'door').sort((p, q) => p.d.i - q.d.i);
      units.push(u);
    }
    flow = createFlow(body);
    fire = createFire(body);
    place = createPlace(scene);
  }
  const a = V3(),
    b = V3(),
    UP = V3(0, 1, 0),
    X = V3(1, 0, 0),
    tq = new THREE.Quaternion();
  const SLIDE = 0.68, // metres the rear cowl moves
    SHUT = 1.42; // radians a door swings
  function pose() {
    const s = E.sleeve * E.sleeve * (3 - 2 * E.sleeve),
      away = s * SLIDE,
      swing = SHUT * clamp((s - 0.12) / 0.88),
      vane = -0.55 * (1 - clamp((E.n2 - 0.4) / 0.55));
    for (const u of units) {
      if (!u.g.visible) continue;
      const foc = S.unit === u,
        k = foc ? S.open : 0;
      u.g.position.copy(u.out).multiplyScalar(foc ? 0 : S.ex);
      for (const r of u.objs) {
        const o = r.o;
        o.position.copy(r.pos);
        if (r.anim === 'lp') o.rotation.y = S.turn[0];
        else if (r.anim === 'ip') o.rotation.y = S.turn[1];
        else if (r.anim === 'hp') o.rotation.y = -S.turn[2];
        else if (r.anim === 'own') o.quaternion.copy(r.q).multiply(tq.setFromAxisAngle(UP, (S.turn[2] * 2.2) % (Math.PI * 2)));
        else if (r.anim === 'unison') o.rotation.y = vane * 0.06;
        else if (r.anim === 'sleeve') o.position.y += away;
        else if (r.anim === 'door') {
          o.position.y += away;
          o.quaternion.copy(r.q).multiply(tq.setFromAxisAngle(X, -swing));
        } else if (r.anim === 'link') {
          // from the inner wall to a point halfway down the door
          const d = u.doors[r.d.i];
          a.set(0, 0.34 * Math.cos(swing), -0.34 * Math.sin(swing) - 0.01)
            .applyQuaternion(d.q)
            .add(d.pos);
          a.y += away;
          b.copy(a).sub(r.pos);
          o.scale.set(1, b.length(), 1);
          o.quaternion.setFromUnitVectors(UP, b.normalize());
        }
        if (k) o.position.addScaledVector(r.ex, k);
        else if (r.half && !foc) o.position.addScaledVector(r.half, S.ex);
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
        plane = u.comp === 'wing';
      u.g.visible = plane
        ? !S.unit && S.ex < 0.02 && S.explode === 0 && S.view === 'solid' && !S.flow
        : foc || !S.unit || fade > 0 || GHOST.has(S.unit.comp);
      for (const r of u.objs)
        for (const m of r.meshes) {
          const d = m.userData;
          let k = cut ? d.cut : d.solid,
            shadow = true,
            pick = !plane;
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
          m.visible = !(u.comp === 'wing' && r.sub === 'gear' && E.h > 0.12);
          m.castShadow = shadow;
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
    fly = {
      t: calm ? 1 : 0,
      p0: cam.position.clone(),
      t0: ctl.target.clone(),
      p1: c.clone().addScaledVector(f, d),
      t1: c.clone(),
    };
  }
  const goTo = (at, dir, dist) => to(V3(...at), V3(...dir).normalize(), dist * Math.max(1, 1.1 / cam.aspect));
  // the whole engine; in flight, step back to see the wing too
  function whole(dir = HOME) {
    const wide = S.flight && S.explode < 0.02;
    frame(
      units.filter((u) => u.comp !== 'wing' && !(u.comp === 'pylon' && S.explode < 0.02)).map((u) => u.g),
      dir,
      wide ? 1.5 : 1.05,
    );
    moved = false;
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
      S.openT = GHOST.has(u.comp) ? 0 : 1;
      fade = calm ? 0 : 1;
    }
    S.sub = sub;
    S.hover = null;
    dress();
    publish({ explode: Math.round(S.openT * 100), tip: null });
    measure(() =>
      frame(
        u.objs.filter((r) => !sub || r.sub === sub).map((r) => r.o),
        same ? cam.position.clone().sub(ctl.target) : (DIRS[u.id] || DIRS[u.comp] || HOME).clone(),
        sub ? 1.35 : 1.08,
      ),
    );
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
          units.filter((u) => u.g.visible && u.comp !== 'wing').map((u) => u.g),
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
    cv.addEventListener('wheel', () => ((moved = true), (fly = null)), {
      passive: true,
    });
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
              text: S.unit ? c.subs[h.r.sub]?.[0] : c.name,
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
    seen = -1,
    aloft = false;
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
    const dt = real * (S.slow ? 0.2 : 1);
    for (let i = 0, n = Math.max(1, Math.ceil(dt / 0.01)); i < n; i++) E.step(dt / n);
    const was = store.get();
    for (const e of E.events.splice(0)) {
      snd.event(e);
      const say = {
        liftoff: 'Lift-off',
        cruise: 'Cruise, 11.9 km up at 85 % of the speed of sound',
        touchdown: 'Touchdown. Now the reverser opens',
        open: 'Doors shut: the fan air now blows forward',
        gate: 'Back at the gate',
      }[e];
      if (say) store.set({ note: { text: say, at: performance.now() } });
      if (e === 'unlock' || e === 'stowed') dress();
    }
    if (was.state !== E.state) {
      if (E.state === 'running') {
        marked.clear();
        if (S.pending) {
          S.pending = false;
          E.fly('takeoff');
        }
      }
      dress();
      publish();
    }
    if (was.phase !== E.phase || (was.lever !== Math.round(E.lever * 100) && E.trip) || was.rev !== E.rev)
      store.set({
        phase: E.phase,
        lever: Math.round(E.lever * 100),
        rev: E.rev,
      });
    if (aloft !== E.h > 0.12) {
      aloft = !aloft;
      dress(); // wheels up or down
    }
    const st = E.stage;
    if (st !== seen) {
      seen = st;
      marked.clear();
      if (store.get().mode === 'start' && st >= 0)
        for (const c of {
          starter: ['starter', 'gearbox'],
          ipc: ['ipc', 'fan'],
          igniters: ['control'],
          fuel: ['fuel', 'fuelsys'],
          hpt: ['hpt', 'ipt', 'lpt'],
          fan: ['fan'],
        }[STEPS[st].look] || [])
          marked.add(c);
      dress();
      store.set({ step: st });
    }
    const alt = Math.round(E.h * 10) / 10;
    if (alt !== was.alt) store.set({ alt });
    snd.update(E);
    // real speed would only flicker on a screen, so the shafts are shown slower than they turn
    const v = S.slow || S.unit || S.ex > 0.02 ? 5 : 21;
    [E.n1, E.n2 * 1.15, E.n3 * 1.3].forEach((n, i) => (S.turn[i] = (S.turn[i] + v * n * real) % (Math.PI * 2)));
    uGlow.value = 0;
    S.ex += (S.explode - S.ex) * Math.min(1, real * 7);
    if (Math.abs(S.explode - S.ex) < 0.0008 && S.ex !== S.explode) {
      S.ex = S.explode;
      dress();
    }
    S.open += (S.openT - S.open) * Math.min(1, real * 6);
    if (fade > 0) {
      fade = Math.max(0, fade - real * 2.6);
      mFade.uniforms.o.value = Math.max(fade * 0.3, S.unit && GHOST.has(S.unit.comp) ? 0.2 : 0);
      if (!fade) dress();
    }
    const flat = S.unit || S.ex > 0.02;
    shake += ((flat || calm ? 0 : E.n1 ** 3 * 0.6 + (E.h === 0 ? Math.min(1, E.v / 60) * 0.6 : 0)) - shake) * Math.min(1, real * 5);
    if (fly) {
      fly.t = Math.min(1, fly.t + real / 1.05);
      const k = 1 - (1 - fly.t) ** 3;
      cam.position.lerpVectors(fly.p0, fly.p1, k);
      ctl.target.lerpVectors(fly.t0, fly.t1, k);
      if (fly.t >= 1) fly = null;
    }
    const show = !S.unit && S.ex < 0.02 && S.explode === 0;
    flow.update(
      real * (S.slow ? 0.4 : 1),
      E,
      S.flow && show ? store.get().kinds : null,
      clamp(cam.position.distanceTo(ctl.target) / 9, 0.25, 1),
    );
    fire.update(dt, E, show && (S.view !== 'solid' || S.flow), show && !S.slow && !S.flow);
    place.update(real, E, show && S.view === 'solid' && !S.flow, S.flight, cam);
    R.toneMappingExposure += ((show ? 0.95 : 1.25) - R.toneMappingExposure) * Math.min(1, real * 5); // a brighter room to study parts in
  }
  const off = V3();
  function draw() {
    ctl.update();
    if (E.h < 0.01 && !S.unit && S.ex < 0.02 && cam.position.y < GROUND + 0.35) cam.position.y = GROUND + 0.35; // stay above the ground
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
      k = shake * 0.0007 * cam.position.distanceTo(ctl.target);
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
        api.lever(0);
        E.rate = 3;
        E.start();
      } else {
        S.pending = false;
        E.trip = null;
        api.reverse(false);
        E.stop();
      }
      publish();
    },
    // start again from cold, at real speed, with each step lit up
    slowStart() {
      snd.init();
      if (S.unit) closeUnit(false);
      S.explode = 0;
      S.slow = false;
      S.pending = false;
      S.view = 'xray';
      E.hold(0);
      Object.assign(E, {
        state: 'off',
        n1: 0,
        n2: 0,
        n3: 0,
        lit: 0,
        spark: 0,
        air: 0,
        tgt: 15,
        sleeve: 0,
        rev: false,
        rate: 1,
      });
      api.lever(0);
      seen = -2;
      E.start();
      dress();
      publish({ explode: 0, alt: 0 });
      goTo([2.1, -0.1, 0], [-0.45, 0.12, 1], 11);
      moved = true;
    },
    lever(p) {
      p = Math.round(clamp(p, 0, 100));
      E.trip = null;
      E.lever = p / 100;
      store.set({ lever: p });
    },
    reverse(on = !E.rev) {
      if (on && E.h > 0)
        return store.set({
          note: {
            text: 'The reverser is locked in the air',
            at: performance.now(),
          },
        });
      if (on && E.state !== 'running')
        return store.set({
          note: { text: 'Start the engine first', at: performance.now() },
        });
      if (on && !E.rev) api.lever(0); // back to idle, then the cowl unlocks
      E.rev = on;
      if (!on) api.lever(0);
      if (on && !moved && !S.unit && !S.flight) whole(V3(-0.62, 0.2, 1));
      store.set({ rev: on });
    },
    fly(kind) {
      snd.init();
      if (S.unit) closeUnit(false);
      S.slow = false;
      if (kind === 'takeoff' && E.state !== 'running') {
        // a quick start first
        E.hold(0);
        E.rate = 9;
        S.pending = true;
        E.rev = false;
        if (E.state !== 'starting') E.start();
        store.set({
          note: { text: 'Starting the engine first', at: performance.now() },
        });
      } else {
        E.rev = false;
        E.fly(kind);
      }
      publish({ rev: false, phase: E.phase });
      if (!moved) measure(() => whole(V3(-1, 0.12, 0.85)));
    },
    mode(m) {
      if (S.unit) closeUnit(false);
      const was = store.get().mode;
      S.flow = m === 'flow';
      S.flight = m === 'flight';
      if (m !== 'parts') S.explode = 0;
      if (S.flight || m === 'flow') S.view = 'solid';
      if (was === 'start' && S.view === 'xray') S.view = 'solid';
      if (!S.flight && (E.h > 0 || E.trip)) {
        E.hold(0);
        api.lever(0);
      }
      S.pending = false;
      marked.clear();
      store.set({
        mode: m,
        stop: null,
        phase: E.phase,
        alt: E.h,
        explode: Math.round(S.explode * 100),
      });
      dress();
      publish();
      measure(() => whole(m === 'flow' ? V3(-0.5, 0.16, 1) : S.flight ? V3(-1, 0.12, 0.85) : HOME));
    },
    kind(k) {
      store.set({
        kinds: { ...store.get().kinds, [k]: !store.get().kinds[k] },
      });
    },
    stopAt(i, s) {
      store.set({ stop: i });
      goTo(s[2], s[3], s[4]);
      moved = true;
    },
    altitude(h) {
      E.hold(clamp(h, 0, 12));
      store.set({ alt: E.h, phase: E.phase, rev: E.rev });
      if (E.state === 'running' && h > 0 && E.lever < 0.3) api.lever(80);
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
      R = new THREE.WebGLRenderer({
        canvas: cv,
        antialias: true,
        powerPreference: 'high-performance',
      });
      R.toneMapping = THREE.ACESFilmicToneMapping;
      R.shadowMap.enabled = true;
      R.shadowMap.type = THREE.PCFShadowMap;
      R.localClippingEnabled = true;
      ctl = new OrbitControls(cam, cv);
      ctl.target.set(2, 0, 0);
      ctl.enableDamping = true;
      ctl.dampingFactor = 0.09;
      ctl.minDistance = 0.5;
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
        loadPieces(engineFile, (p) => store.set({ progress: p }), mat)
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
