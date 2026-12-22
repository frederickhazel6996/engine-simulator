// Follow the flow: bright beads that run through the engine along the real pipes, ports and drillings.
// Paths are in engine space for bank 1 and mirrored for bank 2. They follow the same centre lines the Blender parts were built on.
import * as THREE from 'three';
import { FIRE, PEAK, lift } from './sim.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const STG = 0.11,
  ZC = [1.35, 0.45, -0.45, -1.35],
  Q = Math.SQRT1_2;
const A = (x, y, z) => [(x - y) * Q, (x + y) * Q, z + STG]; // bank frame to engine space
const TP = [-0.68, 2.72, 0.3]; // turbo centre

export const FLOWS = {
  air: { name: 'Air', color: '#7cc7ff' },
  fuel: { name: 'Fuel', color: '#ff62c0' },
  exhaust: { name: 'Exhaust', color: '#ff7a2f' },
  oil: { name: 'Oil', color: '#f2c037' },
  water: { name: 'Coolant', color: '#35dba6' },
};
const COOL = '#7cc7ff',
  WARM = '#ffd9a0',
  FLAME = '#ffb347',
  EXH = '#ff5a1f',
  SPENT = '#b9715a',
  OIL = '#f2c037',
  SUB = '#35dba6',
  HOTW = '#ff8f7a',
  PINK = '#ff62c0';

const spiral = (r0, r1, z, dir, from = 0, turns = 1, n = 14) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n,
      a = from + dir * turns * 2 * Math.PI * t,
      r = r0 + (r1 - r0) * t;
    return [TP[0] + r * Math.cos(a), TP[1] + r * Math.sin(a), TP[2] + z];
  });

// kind, points, [colour at the start, colour at the end], options
function routes() {
  const L = [],
    add = (kind, pts, cols, o = {}) => L.push({ kind, pts, cols, ...o });
  // ---- air
  add(
    'air',
    [
      [-1.6, 3.65, 5.6],
      [-1.25, 3.83, 5.2],
      [-1.25, 3.88, 4.9],
      [-1.25, 3.8, 4.3],
      [-1.25, 3.4, 4.0],
      [-1.25, 3.2, 3.5],
      [-1.15, 3.2, 3.0],
      [-0.85, 3.0, 2.45],
      [-0.68, 2.74, 1.85],
      [-0.68, 2.72, 1.3],
    ],
    [COOL, COOL],
    { car: 1, wide: 0.2, gap: 0.16 },
  );
  add(
    'air',
    [
      [-0.68, 2.72, 1.32],
      [-0.68, 2.72, 1.0],
      [-0.72, 2.75, 0.86],
      ...spiral(0.2, 0.52, 0.5, -1, Math.PI * 1.0, 1),
      [-1.23, 3.02, 0.8],
      [-1.23, 3.34, 0.8],
    ],
    [COOL, WARM],
    {
      wide: 0.07,
      gap: 0.11,
    },
  );
  add(
    'air',
    [
      [-1.23, 3.34, 0.8],
      [-1.23, 3.44, 0.8],
      [-1.39, 3.64, 1.08],
      [-1.75, 3.42, 1.75],
      [-2.45, 3.12, 2.62],
      [-2.95, 2.05, 2.82],
      [-2.72, 1.05, 2.6],
      [-2.12, 0.54, 2.1],
      [-2.12, 0.42, 1.5],
    ],
    [WARM, WARM],
    { wide: 0.08, gap: 0.12, pressed: 1 },
  );
  add(
    'air',
    [
      [-2.12, 0.42, 1.5],
      [-2.1, 0.24, 0.9],
      [-2.08, 0.24, 0.0],
      [-2.05, 0.3, -0.72],
      [-2.02, 0.5, -0.8],
      [-2.02, 0.6, -0.3],
      [-2.04, 0.64, 0.6],
      [-2.07, 0.7, 1.2],
      [-2.1, 0.98, 1.38],
    ],
    [WARM, COOL],
    { wide: 0.16, gap: 0.12, pressed: 1 },
  );
  const tb = A(-1.2, 3.26, 2.28);
  add(
    'air',
    [
      [-2.1, 0.98, 1.38],
      [-2.3, 1.12, 1.5],
      [-2.77, 1.1, 1.9],
      [tb[0] - 0.12, tb[1] - 0.35, 2.72],
      [tb[0], tb[1], 2.62],
      tb,
      A(-1.2, 3.27, 1.8),
    ],
    [COOL, COOL],
    {
      wide: 0.09,
      gap: 0.12,
      leak: 1,
    },
  );
  add('air', [A(-1.2, 3.27, 1.8), A(-1.2, 3.3, 1.3), A(-1.2, 3.3, 0), A(-1.2, 3.3, -1.5)], [COOL, COOL], { wide: 0.18, gap: 0.13 });
  ZC.forEach((z, k) => {
    add(
      'air',
      [
        A(-1.2, 3.3, z),
        A(-1.05, 3.04, z),
        A(-0.9, 2.96, z),
        A(-0.76, 2.92, z),
        A(-0.5, 2.8, z),
        A(-0.3, 2.55, z),
        A(-0.19, 2.3, z),
        A(-0.08, 1.95, z),
      ],
      [COOL, COOL],
      {
        wide: 0.07,
        gap: 0.11,
        cyl: k,
        gate: 'in',
      },
    );
    // ---- fuel, sprayed straight into the cylinder while the intake valves are open
    add(
      'fuel',
      [
        A(0, 4.42, z - 0.12),
        A(0, 4.3, z - 0.12),
        A(0.05, 4.12, z - 0.17),
        A(0, 3.95, z - 0.12),
        A(0, 3.6, z - 0.075),
        A(0, 2.9, z - 0.05),
        A(0, 2.42, z - 0.03),
      ],
      [PINK, PINK],
      {
        wide: 0,
        gap: 0.1,
        size: 0.75,
      },
    );
    for (const [dx, dz] of [
      [-0.26, 0],
      [0.26, 0],
      [0, 0.26],
      [0, -0.26],
      [0, 0],
    ])
      add('fuel', [A(0, 2.42, z - 0.03), A(dx * 0.5, 2.22, z + dz * 0.5), A(dx, 1.98, z + dz)], [PINK, '#ffc2e6'], {
        wide: 0.02,
        gap: 0.07,
        size: 0.6,
        cyl: k,
        gate: 'spray',
      });
    // ---- exhaust
    const x = TP[0] + 0.475,
      y = TP[1] - 0.64,
      tz = TP[2] - 0.51 + (k < 2 ? 0.11 : -0.11),
      p = A(0.87, 2.7, z);
    add(
      'exhaust',
      [
        A(0.05, 2.0, z),
        A(0.17, 2.28, z),
        A(0.3, 2.52, z),
        A(0.52, 2.66, z),
        A(0.74, 2.7, z),
        p,
        [-0.5, 1.86, p[2] + (tz - p[2]) * 0.55],
        [x - 0.06, 1.8, p[2] + (tz - p[2]) * 0.88],
        [x, y - 0.1, tz],
        [x, y + 0.05, tz],
      ],
      [FLAME, EXH],
      { wide: 0.05, gap: 0.12, cyl: k, gate: 'ex' },
    );
  });
  for (const z of [-0.42, -0.6])
    add(
      'exhaust',
      [
        [TP[0] + 0.475, TP[1] - 0.6, TP[2] + z],
        [TP[0] + 0.475, TP[1] - 0.25, TP[2] + z],
        ...spiral(0.46, 0.2, z, 1, 0, 1.1),
        [TP[0] + 0.1, TP[1], TP[2] - 0.85],
        [TP[0], TP[1], TP[2] - 1.0],
      ],
      [EXH, SPENT],
      {
        wide: 0.03,
        gap: 0.11,
      },
    );
  add(
    'exhaust',
    [
      [-0.68, 2.72, -0.7],
      [-0.7, 2.72, -1.04],
      [-0.76, 2.71, -1.6],
      [-0.81, 2.7, -2.18],
      [-0.84, 2.66, -2.5],
      [-0.87, 2.4, -2.73],
      [-0.876, 2.05, -2.8],
      [-0.876, 1.85, -2.8],
    ],
    [SPENT, '#8f8a88'],
    { wide: 0.24, gap: 0.12 },
  );
  // ---- high-pressure fuel
  add(
    'fuel',
    [
      A(0.44, 3.6, -1.72),
      A(0.44, 4.0, -1.72),
      A(0.44, 4.24, -1.72),
      A(0.17, 4.24, -1.72),
      A(0.1, 4.26, -1.8),
      A(0.02, 4.36, -1.86),
      A(0, 4.42, -1.72),
    ],
    [PINK, PINK],
    { wide: 0.01, gap: 0.09, size: 0.8 },
  );
  add('fuel', [A(0, 4.42, -1.72), A(0, 4.42, 0), A(0, 4.42, 1.55)], [PINK, PINK], { wide: 0.02, gap: 0.1, size: 0.9 });
  // ---- coolant: up the front, back along the cylinders, forward through the head
  add(
    'water',
    [
      [0, 1.25, 2.22],
      [-0.2, 1.2, 2.18],
      A(-0.2, 1.32, 1.9),
      A(-0.5, 1.5, 1.6),
      A(-0.52, 1.7, 0.9),
      A(-0.52, 1.75, 0),
      A(-0.52, 1.8, -0.9),
      A(-0.45, 2.0, -1.7),
      A(-0.3, 2.3, -1.85),
      A(-0.1, 2.6, -1.75),
      A(0, 2.62, -0.9),
      A(0, 2.62, 0.9),
      A(0.1, 2.6, 1.75),
      [-0.6, 2.05, 2.2],
      [0.1, 1.98, 2.4],
      [0.52, 1.97, 2.46],
    ],
    [SUB, HOTW],
    {
      wide: 0.06,
      gap: 0.17,
    },
  );
  add(
    'water',
    [[0, 1.25, 2.22], [0.2, 1.1, 2.1], A(0.45, 1.45, 1.75), A(0.5, 1.6, 0.9), A(0.5, 1.7, -0.9), A(0.4, 2.1, -1.7)],
    [SUB, SUB],
    { wide: 0.05, gap: 0.17 },
  );
  // ---- oil: along the main gallery, down to the crank, up to the cams, then back to the pan
  add(
    'oil',
    [
      A(0.35, 0.9, -1.4),
      A(0.0, 1.0, -1.75),
      A(-0.45, 1.6, -1.9),
      A(-0.4, 2.4, -1.9),
      A(-0.35, 3.5, -1.8),
      A(-0.4, 3.66, -0.9),
      A(-0.4, 3.66, 0.9),
      A(-0.4, 3.6, 1.75),
    ],
    [OIL, OIL],
    { wide: 0.03, gap: 0.14 },
  );
  add('oil', [A(-0.35, 3.5, -1.8), A(0.0, 3.6, -1.82), A(0.42, 3.62, -1.4), A(0.42, 3.62, 1.7)], [OIL, OIL], { wide: 0.03, gap: 0.15 });
  add(
    'oil',
    [A(-0.55, 3.3, 1.2), A(-0.58, 2.6, 1.1), A(-0.6, 1.8, 0.9), [-1.05, 0.5, 0.9], [-1.0, -0.3, 0.8], [-0.5, -0.86, 0.5]],
    [OIL, '#c98a2b'],
    { wide: 0.04, gap: 0.2, slow: 0.7 },
  );
  add(
    'oil',
    [
      [-0.1, 1.55, 0.3],
      [-0.45, 1.75, 0.3],
      [-0.62, 2.35, 0.32],
      [-0.68, 2.72, 0.32],
      [-0.6, 2.4, 0.34],
      [-0.25, 1.7, 0.36],
      [0, 1.36, 0.3],
    ],
    [OIL, '#c98a2b'],
    { wide: 0.02, gap: 0.12 },
  );
  const twin = L.flatMap((r) => [
    { ...r, bank: 0 },
    { ...r, bank: 1, pts: r.pts.map(([x, y, z]) => [-x, y, z - 2 * STG]) },
  ]);
  for (const r of twin) if (r.cyl != null) r.cyl += r.bank * 4;
  // the coolant outlet and pump inlet are single, so bank 2 ends where bank 1 does
  L.length = 0;
  for (const r of twin) if (r.kind === 'water' && r.bank && r.pts.length > 10) r.pts.splice(-2, 2, [0.52, 1.97, 2.46]);
  // ---- single paths
  add(
    'oil',
    [
      [0.1, -0.9, -0.6],
      [0.1, -0.82, -0.3],
      [0.1, -0.82, 0.6],
      [0, -0.78, 1.1],
      [0, -0.72, 1.5],
    ],
    [OIL, OIL],
    { wide: 0.04, gap: 0.13 },
  );
  add(
    'oil',
    [
      [0, -0.72, 1.92],
      [0.5, -0.5, 1.95],
      [1.1, -0.3, 1.7],
      [1.4, 0.0, 1.35],
      [1.4, 0.42, 1.35],
      [1.05, 0.5, 1.35],
      [0.6, 0.62, 1.3],
      [0.42, 0.66, 0.9],
      [0.4, 0.66, -1.8],
    ],
    [OIL, OIL],
    { wide: 0.05, gap: 0.12 },
  );
  for (const z of [1.8, 0.9, 0, -0.9, -1.8])
    add(
      'oil',
      [
        [0.4, 0.66, z],
        [0.2, 0.45, z],
        [0, 0.31, z],
        [-0.28, 0, z],
        [-0.1, -0.4, z],
        [-0.05, -0.86, z * 0.8],
      ],
      [OIL, '#c98a2b'],
      { wide: 0.03, gap: 0.12 },
    );
  add(
    'oil',
    [
      [0, -0.72, 1.5],
      [0.95, -0.86, 1.6],
      [1.62, -0.88, 1.0],
      [1.75, -0.55, -0.6],
      [2.15, 0.6, -1.7],
      [2.35, 1.5, -2.5],
      [2.65, 1.5, -2.8],
      [3.35, 1.5, -2.85],
      [3.8, 1.2, -3.35],
      [3.35, 0.9, -3.8],
      [2.9, 0.4, -3.35],
      [3.3, -0.4, -3.2],
      [3.3, -0.75, -3.2],
    ],
    [OIL, OIL],
    { car: 1, wide: 0.05, gap: 0.16 },
  );
  add(
    'oil',
    [
      [3.2, -0.77, -3.2],
      [2.63, -0.77, -2.95],
      [2.35, -0.77, -2.6],
      [2.2, -0.98, -1.6],
      [1.72, -1.12, 0.2],
      [1.35, -1.05, 1.55],
      [0.92, -0.8, 1.95],
      [0.1, -0.72, 1.93],
    ],
    [OIL, OIL],
    { car: 1, wide: 0.05, gap: 0.16 },
  );
  const hose = { car: 1, wide: 0.07, gap: 0.16, stat: 1 };
  add(
    'water',
    [
      [0.52, 1.97, 2.46],
      [0.5, 2.3, 2.75],
      [0, 2.35, 3.6],
      [-1.6, 1.9, 4.6],
      [-2.45, 1.55, 5.1],
      [-2.45, 1.55, 5.6],
      [-2.45, 1.2, 5.95],
    ],
    [HOTW, HOTW],
    hose,
  );
  for (const y of [1.6, 1.0, 0.4, -0.2])
    add(
      'water',
      [
        [-2.45, 1.4, 5.95],
        [-2.4, y, 5.95],
        [-1.2, y, 5.95],
        [0, y, 5.95],
        [1.2, y, 5.95],
        [2.4, y, 5.95],
        [2.45, -0.4, 5.95],
      ],
      [HOTW, SUB],
      { ...hose, wide: 0.04, gap: 0.22 },
    );
  add(
    'water',
    [
      [2.45, -0.45, 5.95],
      [2.45, -0.45, 5.0],
      [1.7, -0.7, 3.9],
      [0.55, 0.35, 3.25],
      [0.1, 0.72, 2.95],
      [0, 0.98, 2.6],
      [0, 1.2, 2.3],
    ],
    [SUB, SUB],
    hose,
  );
  // the small circuit that skips the radiator until the engine is warm
  add(
    'water',
    [
      [0.52, 1.97, 2.46],
      [0.52, 1.7, 2.46],
      [0.42, 1.47, 2.42],
      [0.1, 1.27, 2.3],
    ],
    [HOTW, HOTW],
    { wide: 0.03, gap: 0.12 },
  );
  return [...twin, ...L];
}

const N = 72; // samples stored per path
function build(r) {
  const curve = new THREE.CatmullRomCurve3(
      r.pts.map((p) => new THREE.Vector3(...p)),
      false,
      'centripetal',
    ),
    len = curve.getLength(),
    P = new Float32Array((N + 1) * 3),
    T = new Float32Array((N + 1) * 3);
  curve.arcLengthDivisions = 300;
  for (let i = 0; i <= N; i++) {
    curve.getPointAt(i / N).toArray(P, i * 3);
    curve.getTangentAt(i / N).toArray(T, i * 3);
  }
  return {
    ...r,
    len,
    P,
    T,
    n: Math.max(2, Math.round(len / r.gap)),
    at: 0,
    a: new THREE.Color(r.cols[0]),
    b: new THREE.Color(r.cols[1]),
    open: 0,
  };
}

export function createFlow(parent) {
  const list = routes().map(build),
    total = list.reduce((s, r) => s + r.n, 0) + 60,
    geo = new THREE.SphereGeometry(1, 10, 7),
    mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ toneMapped: false }), total);
  mesh.frustumCulled = false;
  mesh.raycast = () => {};
  mesh.visible = false;
  mesh.renderOrder = 3;
  parent.add(mesh);
  // a fixed spread across the pipe for each bead, so the stream has some width
  const off = Array.from({ length: total }, (_, i) => {
    const a = i * 2.39996,
      r = Math.sqrt(((i * 0.61803) % 1) * 0.9 + 0.05);
    return [Math.cos(a) * r, Math.sin(a) * r, 0.75 + 0.5 * ((i * 0.7548) % 1)];
  });
  const m = new THREE.Matrix4(),
    p = new THREE.Vector3(),
    t = new THREE.Vector3(),
    q = new THREE.Quaternion(),
    s = new THREE.Vector3(),
    X = new THREE.Vector3(1, 0, 0),
    side = new THREE.Vector3(),
    up = new THREE.Vector3(),
    col = new THREE.Color();
  const jets = Array.from({ length: 60 }, (_, i) => ({ age: i / 60 }));

  // speed is evened out: real air runs about 50 times faster than oil, too fast to follow
  function rate(r, E) {
    const run = E.rpm > 40 ? 1 : 0,
      rev = E.rpm / 7200;
    if (r.kind === 'air') return run * (0.35 + 3.2 * Math.sqrt(clamp(E.air / 1500, 0, 1.6)));
    if (r.kind === 'exhaust') return E.state === 'running' ? 0.4 + 3.6 * Math.sqrt(clamp(E.air / 1500, 0, 1.6)) : 0;
    if (r.kind === 'fuel')
      return E.state === 'running' && E.fuel > 0 ? 0.25 + 1.9 * Math.sqrt(clamp(E.fuel / 150)) * clamp(E.fuelP / 90, 0.3, 1) : 0;
    if (r.kind === 'oil') return run * (0.2 + 0.9 * rev) * (E.oilP / (1.2 + rev * 4.4 + 0.01)) ** 1.0 * (r.slow || 1);
    const pump = run * (0.25 + 1.3 * rev) * (E.has('water') ? 0.04 : 1);
    return r.stat ? pump * clamp((E.water - 76) / 10) : pump;
  }
  function gate(r, E, theta) {
    if (r.cyl == null) return 1;
    const rel = theta - FIRE[r.cyl];
    if (r.gate === 'spray') {
      const a = ((rel % 720) + 720) % 720;
      return a > 385 && a < 500 && E.fuel > 0.45 ? 1 : 0;
    }
    return lift((rel - PEAK[r.gate]) / 2) / 0.105;
  }
  return {
    mesh,
    list,
    update(dt, E, S, on, quick) {
      const live = S.flow && !S.unit && S.ex < 0.04;
      mesh.visible = !!live;
      if (!live) return;
      let i = 0;
      const thr = 0.62 + 0.75 * E.throttle + 0.25 * E.boost;
      for (const r of list) {
        const show = on[r.kind] && (!r.car || S.scope === 'car');
        if (!show) continue;
        // at real speed the valves are a blur, so show the average instead of a flicker
        const want = r.cyl == null ? 1 : quick ? (r.gate === 'spray' ? (E.fuel > 0.45 ? 0.7 : 0) : 0.75) : gate(r, E, S.theta);
        r.open += (want - r.open) * Math.min(1, dt * 22);
        let v = rate(r, E);
        if (r.leak && E.has('leak') && r.bank === E.fault.bank) v *= 0.6;
        r.at = (r.at + (dt * v * (r.cyl == null ? 1 : 0.25 + 1.5 * r.open)) / r.len) % 1;
        const size = 0.034 * (r.size || 1) * (r.kind === 'air' || r.kind === 'exhaust' ? thr : 1) * (0.32 + 0.68 * r.open),
          long = 1.25 + 0.55 * Math.min(3, v);
        for (let k = 0; k < r.n; k++, i++) {
          const u = (r.at + k / r.n) % 1,
            f = u * N,
            j = Math.min(N - 1, f | 0),
            w = f - j,
            a = j * 3,
            b = a + 3,
            o = off[i];
          p.set(r.P[a] + (r.P[b] - r.P[a]) * w, r.P[a + 1] + (r.P[b + 1] - r.P[a + 1]) * w, r.P[a + 2] + (r.P[b + 2] - r.P[a + 2]) * w);
          t.set(r.T[a], r.T[a + 1], r.T[a + 2]);
          up.set(0, Math.abs(t.y) > 0.9 ? 0 : 1, Math.abs(t.y) > 0.9 ? 1 : 0);
          side.crossVectors(t, up).normalize();
          up.crossVectors(side, t);
          p.addScaledVector(side, o[0] * r.wide).addScaledVector(up, o[1] * r.wide);
          const e = size * o[2] * Math.min(1, u * 14, (1 - u) * 14);
          q.setFromUnitVectors(X, t);
          m.compose(p, q, s.set(e * long, e, e));
          mesh.setMatrixAt(i, m);
          mesh.setColorAt(i, col.lerpColors(r.a, r.b, u));
        }
      }
      // air escaping from a split pipe
      if (on.air && E.has('leak') && E.boost > 0.04) {
        const sx = E.fault.bank ? 1 : -1,
          dz = E.fault.bank ? -2 * STG : 0;
        for (const [k, j] of jets.entries()) {
          j.age += dt * 2.6;
          if (j.age > 1) j.age -= 1;
          const o = off[k],
            d = j.age * (0.5 + E.boost * 1.6);
          p.set(sx * (2.95 + d), 1.12 + o[0] * d * 0.45 + 0.1 * d, 2.1 + dz + o[1] * d * 0.45);
          const e = 0.035 * (1 - j.age) * o[2];
          m.compose(p, q.identity(), s.set(e * 2.2, e, e));
          mesh.setMatrixAt(i, m);
          mesh.setColorAt(i++, col.set('#ffffff'));
        }
      }
      mesh.count = i;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
  };
}

// The stops of each journey: text, where to look, from which side, and a live reading. car: needs the whole powertrain in view.
const n0 = (v) => Math.round(v).toLocaleString('en');
export const STOPS = {
  air: [
    [
      'Air filter',
      'Outside air is cleaned here on its way to the turbo.',
      [-1.25, 3.5, 4.0],
      [-0.7, 0.45, 1],
      6,
      (E) => n0(E.air) + ' kg/h',
      1,
    ],
    [
      'Compressor',
      'The spinning wheel throws the air outwards and squeezes it.',
      [-0.7, 2.8, 0.8],
      [-0.7, 0.45, 1],
      3.6,
      (E) => n0(E.turbo * 1000) + ' rpm',
    ],
    [
      'Charge-air cooler',
      'Squeezing made the air hot. Coolant takes the heat out again, so more oxygen fits in.',
      [-2.1, 0.7, 0.6],
      [-1, 0.35, 0.8],
      5,
      (E) => n0(28 + E.bar * 98) + ' to ' + n0(28 + E.bar * 14) + ' °C',
    ],
    [
      'Throttle and plenum',
      'The throttle opens with your foot. The plenum shares the air between four cylinders.',
      [-3.0, 1.6, 0.6],
      [-1, 0.6, 0.55],
      5.6,
      (E) => n0(E.throttle * 100) + ' % open',
    ],
    [
      'Intake valves',
      'Each cylinder breathes in only while its valves are open. Slow the motion to see them take turns.',
      [-2.0, 1.75, 0.3],
      [-1, 0.12, 0.75],
      5.2,
      (E) => (1 + E.bar).toFixed(2) + ' bar absolute',
    ],
  ],
  fuel: [
    [
      'High-pressure pump',
      'A cam on the camshaft works this pump. It squeezes the fuel up to 200 bar in this model.',
      [-2.6, 3.1, -1.6],
      [-0.8, 0.5, -1],
      3.4,
      (E) => n0(E.fuelP) + ' bar',
    ],
    [
      'Fuel rail',
      'A strong pipe that keeps fuel waiting at every injector.',
      [-3.1, 3.1, 0],
      [-0.7, 0.8, 0.7],
      5,
      (E) => E.fuel.toFixed(1) + ' L/h',
    ],
    [
      'Injectors',
      'Fuel is sprayed straight into the cylinder as the air rushes in.',
      [-1.9, 2.1, 0.4],
      [-0.75, 0.1, 1],
      5.2,
      (E) => (E.fuel > 0.45 ? 'Spraying' : 'Off'),
    ],
  ],
  exhaust: [
    [
      'Exhaust valves',
      'Burnt gas leaves while it is still very hot and fast.',
      [-0.9, 2.0, 0.1],
      [0.55, 0.95, 0.75],
      4.4,
      (E) => n0(E.egt) + ' °C',
    ],
    [
      'Turbine',
      'The gas spins this wheel, which drives the compressor on the same shaft.',
      [-0.6, 2.7, -0.2],
      [0.25, 0.8, 0.9],
      3.6,
      (E) => n0(E.turbo * 1000) + ' rpm',
    ],
    [
      'Catalytic converter',
      'Coated channels turn most of the harmful gas into water, carbon dioxide and nitrogen.',
      [-0.8, 2.6, -1.7],
      [-0.9, 0.75, -0.9],
      5,
      (E) => n0(E.egt * 0.82) + ' °C',
    ],
  ],
  oil: [
    [
      'Pickup and pump',
      'The pump sucks oil from the pan and pushes it round the engine.',
      [0.1, -0.7, 1.0],
      [0.8, -0.15, 1],
      4.6,
      (E) => E.oilP.toFixed(1) + ' bar',
    ],
    [
      'Filter and main gallery',
      'Clean oil runs along the block and feeds the crank bearings.',
      [0.7, 0.3, 0.6],
      [1, 0.3, 0.8],
      5,
      (E) => n0(E.oil) + ' °C',
    ],
    [
      'Camshafts',
      'Oil climbs to the cams, then runs back down to the pan.',
      [-2.4, 2.4, 0],
      [-0.8, 0.6, 0.8],
      5.6,
      (E) => (E.oilP < 0.8 && E.rpm > 400 ? 'Starved' : 'Oiled'),
    ],
    [
      'Oil tank',
      'A dry sump keeps the oil in its own tank, so hard corners cannot starve the pump.',
      [3.1, 0.4, -2.6],
      [1, 0.35, 0.6],
      8,
      (E) => n0(E.oil) + ' °C',
      1,
    ],
  ],
  water: [
    [
      'Water pump',
      'The belt turns this pump, so faster revs move more coolant.',
      [0, 1.3, 2.3],
      [0.4, 0.35, 1],
      4,
      (E) => n0(E.water) + ' °C',
    ],
    [
      'Around the cylinders',
      'Coolant runs to the back beside the cylinders and returns through the head.',
      [-1.3, 1.5, 0.2],
      [-1, 0.05, 0.7],
      5.6,
      (E) => n0(E.water) + ' °C',
    ],
    [
      'Radiator',
      'The thermostat opens at about 80 °C. Then hot coolant crosses the radiator and gives its heat to the air.',
      [0, 1.0, 4.8],
      [0.75, 0.5, 1],
      11,
      (E) => (E.water > 78 ? 'Thermostat open' : 'Thermostat closed'),
      1,
    ],
  ],
};
