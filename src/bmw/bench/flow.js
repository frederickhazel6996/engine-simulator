// Follow the flow: bright beads that run through the engine along the real pipes, ports and drillings.
// The paths are in engine space and follow the same centre lines the Blender parts were built on.
import * as THREE from 'three';
import { FIRE, PEAK, lift } from './sim.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ZC = [2.275, 1.365, 0.455, -0.455, -1.365, -2.275],
  TP = [-1.86, 1.72, 0.66], // turbo centre
  K = 1.27; // size of the turbo against its drawing

export const FLOWS = {
  air: { name: 'Air', color: '#7cc7ff' },
  fuel: { name: 'Fuel', color: '#ff62c0' },
  exhaust: { name: 'Exhaust', color: '#ff7a2f' },
  oil: { name: 'Oil', color: '#f2c037' },
  water: { name: 'Coolant', color: '#35dba6' },
  charge: { name: 'Air-cooler circuit', color: '#5b8cff' },
};
const COOL = '#7cc7ff',
  WARM = '#ffd9a0',
  FLAME = '#ffb347',
  EXH = '#ff5a1f',
  SPENT = '#b9715a',
  OIL = '#f2c037',
  SUB = '#35dba6',
  HOTW = '#ff8f7a',
  PINK = '#ff62c0',
  LOW = '#5b8cff',
  LOWHOT = '#b79cff';

const spiral = (r0, r1, z, dir, from = 0, turns = 1, n = 14) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n,
      a = from + dir * turns * 2 * Math.PI * t,
      r = (r0 + (r1 - r0) * t) * K;
    return [TP[0] + r * Math.cos(a), TP[1] + r * Math.sin(a), TP[2] + z * K];
  });

// kind, points, [colour at the start, colour at the end], options
function routes() {
  const L = [],
    add = (kind, pts, cols, o = {}) => L.push({ kind, pts, cols, ...o });
  const slab = [-0.45, -0.15, 0.15, 0.45]; // heights at which the air crosses the cooler
  // ---- air
  add(
    'air',
    [
      [-2.3, 3.2, 6.45],
      [-1.95, 3.38, 6.15],
      [-1.95, 3.4, 5.6],
      [-1.95, 3.1, 5.1],
      [-1.95, 2.86, 4.5],
      [-1.92, 2.7, 3.85],
      [-1.88, 2.15, 3.05],
      [-1.86, 1.77, 2.45],
      [-1.86, 1.72, 1.95],
    ],
    [COOL, COOL],
    { car: 1, wide: 0.24, gap: 0.16 },
  );
  add(
    'air',
    [
      [-1.86, 1.72, 2.35],
      [-1.86, 1.72, 1.8],
      [-1.86, 1.76, 1.6],
      ...spiral(0.2, 0.52, 0.5, -1, Math.PI, 1),
      [-2.56, 2.1, 1.3],
      [-2.56, 2.5, 1.3],
    ],
    [COOL, WARM],
    { wide: 0.09, gap: 0.11 },
  );
  add(
    'air',
    [
      [-2.56, 2.5, 1.3],
      [-2.56, 2.66, 1.3],
      [-2.55, 2.86, 1.55],
      [-2.35, 3.12, 2.35],
      [-1.7, 3.16, 3.05],
      [-0.6, 3.14, 3.36],
      [0.2, 3.1, 3.42],
    ],
    [WARM, WARM],
    { wide: 0.1, gap: 0.12 },
  );
  add(
    'air',
    [
      [0.2, 3.1, 3.42],
      [0.7, 3.06, 3.44],
      [1.72, 2.86, 3.38],
      [2.12, 2.65, 3.12],
      [2.12, 2.62, 2.86],
      [2.12, 2.62, 2.3],
    ],
    [WARM, WARM],
    { wide: 0.12, gap: 0.12, leak: 1 },
  );
  // along the outer half of the manifold, then across the cooler, getting colder on the way
  add(
    'air',
    [
      [2.12, 2.62, 2.3],
      [2.13, 2.5, 1.6],
      [2.14, 2.42, 0],
      [2.14, 2.42, -2.1],
    ],
    [WARM, WARM],
    { wide: 0.22, gap: 0.12, leak: 1 },
  );
  ZC.forEach((z, k) => {
    for (const y of slab)
      add(
        'air',
        [
          [2.13, 2.42 + y, z * 0.95],
          [1.95, 2.42 + y, z * 0.95],
          [1.62, 2.42 + y, z * 0.95],
          [1.52, 2.5 + y * 0.6, z * 0.96],
        ],
        [WARM, COOL],
        { wide: 0.05, gap: 0.12, leak: 1 },
      );
    add(
      'air',
      [
        [1.5, 2.6, z * 0.965],
        [1.36, 2.66, z * 0.985],
        [1.12, 2.74, z],
        [0.8, 2.78, z],
        [0.5, 2.72, z],
        [0.3, 2.52, z],
        [0.19, 2.3, z],
        [0.08, 1.95, z],
      ],
      [COOL, COOL],
      { wide: 0.08, gap: 0.11, cyl: k, gate: 'in' },
    );
    // ---- fuel, sprayed straight into the cylinder while the intake valves are open
    add(
      'fuel',
      [
        [0, 4.42, z - 0.12],
        [0, 4.3, z - 0.12],
        [-0.02, 4.12, z - 0.24],
        [0, 3.98, z - 0.22],
        [0, 3.67, z - 0.075],
        [0, 2.9, z - 0.075],
        [0, 2.4, z - 0.075],
      ],
      [PINK, PINK],
      { wide: 0, gap: 0.1, size: 0.75 },
    );
    for (const [dx, dz] of [
      [-0.26, 0],
      [0.26, 0],
      [0, 0.26],
      [0, -0.26],
      [0, 0],
    ])
      add(
        'fuel',
        [
          [0, 2.4, z - 0.075],
          [dx * 0.5, 2.22, z - 0.03 + dz * 0.5],
          [dx, 1.98, z + dz],
        ],
        [PINK, '#ffc2e6'],
        { wide: 0.02, gap: 0.07, size: 0.6, cyl: k, gate: 'spray' },
      );
    // ---- exhaust: cylinders 1 to 3 into the front channel of the turbine, 4 to 6 into the rear one
    const x = TP[0] + 0.475 * K,
      y = TP[1] + 0.6 * K,
      tz = TP[2] - 0.51 * K,
      far = [0.34, 0.2, 0.06][Math.min(k, 5 - k)],
      ch = tz + (k < 3 ? 0.11 : -0.11) * K;
    add(
      'exhaust',
      [
        [-0.05, 2.0, z],
        [-0.17, 2.28, z],
        [-0.3, 2.52, z],
        [-0.52, 2.66, z],
        [-0.74, 2.7, z],
        [-1.0 - far * 0.5, 2.72 + far * 0.45, z + (ch - z) * 0.16],
        [-1.2 - far * 0.45, 2.76 + far * 0.62, z + (ch - z) * 0.5],
        [x, 2.86 + far * 0.45, z + (ch - z) * 0.86],
        [x, y + 0.14, ch],
        [x, y - 0.1, ch],
      ],
      [FLAME, EXH],
      { wide: 0.06, gap: 0.12, cyl: k, gate: 'ex' },
    );
  });
  for (const z of [-0.42, -0.6])
    add(
      'exhaust',
      [
        [TP[0] + 0.475 * K, TP[1] + 0.6 * K, TP[2] + z * K],
        [TP[0] + 0.475 * K, TP[1] + 0.25 * K, TP[2] + z * K],
        ...spiral(0.46, 0.2, z, -1, 0, 1.1),
        [TP[0] + 0.1, TP[1], TP[2] - 0.85 * K],
        [TP[0], TP[1], TP[2] - K],
      ],
      [EXH, SPENT],
      { wide: 0.04, gap: 0.11 },
    );
  add(
    'exhaust',
    [
      [-1.86, 1.72, -0.6],
      [-1.87, 1.66, -0.9],
      [-1.9, 1.5, -1.5],
      [-1.98, 1.24, -2.3],
      [-2.03, 1.08, -2.7],
      [-2.12, 0.68, -2.9],
      [-2.14, 0.2, -2.95],
    ],
    [SPENT, '#8f8a88'],
    { wide: 0.28, gap: 0.12 },
  );
  // ---- high-pressure fuel
  add(
    'fuel',
    [
      [-0.5, 3.75, 2.74],
      [-0.5, 4.1, 2.74],
      [-0.5, 4.26, 2.74],
      [-0.24, 4.26, 2.74],
      [-0.1, 4.28, 2.74],
      [-0.03, 4.4, 2.7],
      [0, 4.42, 2.55],
    ],
    [PINK, PINK],
    { wide: 0.01, gap: 0.09, size: 0.8 },
  );
  add(
    'fuel',
    [
      [0, 4.42, 2.55],
      [0, 4.42, 0],
      [0, 4.42, -2.45],
    ],
    [PINK, PINK],
    { wide: 0.02, gap: 0.1, size: 0.9 },
  );
  // ---- oil: up from the pan, through the filter, along the main gallery to the crank, and up to the camshafts
  add(
    'oil',
    [
      [0, -1.5, -1.7],
      [0, -1.34, -1.7],
      [0, -1.2, -1.8],
      [0.18, -1.1, -2.05],
      [0.3, -1.02, -2.3],
      [0.42, -0.98, -2.5],
      [0.42, -0.98, -2.7],
    ],
    [OIL, OIL],
    { wide: 0.04, gap: 0.12 },
  );
  add(
    'oil',
    [
      [0.42, -0.86, -2.65],
      [0.7, -0.6, -2.4],
      [0.85, 0.1, -1.6],
      [0.88, 0.8, -0.3],
      [0.95, 0.98, 0.3],
      [1.24, 0.98, 0.5],
      [1.38, 1.1, 0.95],
      [1.22, 1.45, 1.0],
      [1.05, 1.4, 1.0],
      [0.8, 1.1, 1.1],
      [0.55, 0.7, 1.6],
      [0.48, 0.62, 2.6],
    ],
    [OIL, OIL],
    { wide: 0.05, gap: 0.12 },
  );
  add(
    'oil',
    [
      [0.48, 0.62, 2.6],
      [0.48, 0.62, 0],
      [0.48, 0.62, -2.7],
    ],
    [OIL, OIL],
    { wide: 0.04, gap: 0.13 },
  );
  for (const z of [2.73, 1.82, 0.91, 0, -0.91, -1.82, -2.73])
    add(
      'oil',
      [
        [0.48, 0.62, z],
        [0.22, 0.45, z],
        [0, 0.31, z],
        [-0.28, 0, z],
        [-0.1, -0.4, z],
        [-0.05, z < -0.5 ? -1.3 : -0.86, z * 0.95],
      ],
      [OIL, '#c98a2b'],
      { wide: 0.03, gap: 0.12 },
    );
  for (const s of [-1, 1]) {
    const cx = s < 0 ? -0.5 : 0.75,
      cy = s < 0 ? 3.58 : 3.6;
    add(
      'oil',
      [
        [0.48, 0.62, -2.7],
        [0.55, 1.6, -2.85],
        [s * 0.55, 2.5, -2.85],
        [cx, 3.3, -2.85],
        [cx, cy, -2.7],
        [cx, cy, 0],
        [cx, cy, 2.7],
      ],
      [OIL, OIL],
      { wide: 0.04, gap: 0.14 },
    );
    add(
      'oil',
      [
        [cx, 3.3, 1.8],
        [s * 0.66, 2.7, 1.82],
        [s * 0.62, 1.8, 1.82],
        [s * 0.7, 0.4, 1.7],
        [s * 0.5, -0.5, 1.2],
        [s * 0.3, -0.9, 0.4],
        [s * 0.2, -1.3, -0.9],
      ],
      [OIL, '#c98a2b'],
      { wide: 0.05, gap: 0.2, slow: 0.7 },
    );
  }
  add(
    'oil',
    [
      [-0.6, 0.8, 0.7],
      [-1.0, 1.1, 0.68],
      [-1.5, 2.2, 0.69],
      [-1.86, 2.18, 0.69],
      [-1.86, 1.72, 0.66],
      [-1.86, 1.24, 0.69],
      [-1.4, 0.7, 0.69],
      [-0.9, 0.2, 0.69],
      [-0.5, -0.7, 0.5],
    ],
    [OIL, '#c98a2b'],
    { wide: 0.02, gap: 0.12 },
  );
  // ---- coolant: in at the front, back along the cylinders, forward through the head to the valve module
  add(
    'water',
    [
      [-0.82, 1.02, 2.45],
      [-0.6, 1.2, 2.75],
      [-0.52, 1.45, 2.5],
      [-0.52, 1.6, 1.4],
      [-0.52, 1.65, 0],
      [-0.52, 1.7, -1.5],
      [-0.48, 1.95, -2.6],
      [-0.3, 2.35, -2.8],
      [0, 2.62, -2.5],
      [0.02, 2.62, -1],
      [0.02, 2.62, 1],
      [0, 2.6, 2.6],
      [-0.4, 2.45, 2.95],
      [-0.8, 2.25, 3.05],
      [-1.02, 2.02, 3.1],
    ],
    [SUB, HOTW],
    { wide: 0.07, gap: 0.17 },
  );
  add(
    'water',
    [
      [-0.82, 1.02, 2.45],
      [-0.2, 1.15, 2.8],
      [0.4, 1.4, 2.7],
      [0.52, 1.5, 1.6],
      [0.52, 1.6, 0],
      [0.52, 1.7, -1.6],
      [0.4, 2.1, -2.7],
      [0.1, 2.55, -2.6],
    ],
    [SUB, HOTW],
    { wide: 0.06, gap: 0.17 },
  );
  // the small circuit that skips the radiator until the engine is warm
  add(
    'water',
    [
      [-1.02, 2.02, 3.1],
      [-1.02, 1.47, 3.1],
      [-0.98, 1.42, 3.08],
      [-0.9, 1.3, 3.05],
      [-0.82, 1.05, 2.75],
      [-0.82, 1.02, 2.45],
    ],
    [HOTW, HOTW],
    { wide: 0.04, gap: 0.12 },
  );
  const hose = { car: 1, wide: 0.07, gap: 0.16, stat: 1 };
  add(
    'water',
    [
      [-1.14, 2.02, 3.1],
      [-1.14, 2.02, 3.55],
      [-1.1, 2.06, 3.9],
      [-1.5, 1.9, 5.2],
      [-2.45, 1.55, 6.4],
      [-2.45, 1.55, 7.05],
      [-2.45, 1.3, 7.5],
    ],
    [HOTW, HOTW],
    hose,
  );
  for (const y of [1.6, 1.0, 0.4, -0.2])
    add(
      'water',
      [
        [-2.45, 1.4, 7.5],
        [-2.4, y, 7.5],
        [-1.2, y, 7.5],
        [0, y, 7.5],
        [1.2, y, 7.5],
        [2.4, y, 7.5],
        [2.45, -0.4, 7.5],
      ],
      [HOTW, SUB],
      { ...hose, wide: 0.04, gap: 0.22 },
    );
  add(
    'water',
    [
      [2.45, -0.45, 7.5],
      [2.45, -0.45, 7.05],
      [2.4, -0.45, 6.2],
      [1.2, -0.95, 4.6],
      [-0.3, -0.75, 3.95],
      [-0.85, 0.2, 3.62],
      [-0.88, 0.62, 3.4],
      [-0.7, 0.8, 3.05],
      [-0.82, 1.02, 2.45],
    ],
    [SUB, SUB],
    hose,
  );
  // ---- the second, colder coolant circuit that only serves the charge-air cooler
  const cold = { car: 1, wide: 0.045, gap: 0.14 };
  for (const y of [1.3, 0.7, 0.1, -0.35])
    add(
      'charge',
      [
        [2.28, 1.3, 7.98],
        [2.1, y, 7.98],
        [0, y, 7.98],
        [-2.1, y, 7.98],
        [-2.28, y * 0.6, 7.98],
        [-2.1, y - 0.12, 7.98],
        [0, y - 0.12, 7.98],
        [2.1, y - 0.12, 7.98],
        [2.28, -0.25, 7.98],
      ],
      [LOWHOT, LOW],
      { ...cold, gap: 0.24 },
    );
  add(
    'charge',
    [
      [2.62, -0.25, 7.76],
      [2.9, -0.4, 7.0],
      [2.75, -0.52, 5.8],
      [2.55, -0.55, 5.18],
      [2.55, -0.55, 4.8],
      [2.65, -0.2, 4.85],
      [2.65, -0.05, 4.8],
      [2.78, 0.5, 4.3],
      [2.85, 1.5, 2.6],
      [2.8, 1.85, -0.6],
      [2.6, 1.95, -2.0],
      [2.52, 1.96, -2.3],
      [2.32, 1.98, -2.92],
      [1.98, 2.03, -3.04],
      [1.79, 2.08, -2.8],
    ],
    [LOW, LOW],
    cold,
  );
  for (const y of slab)
    add(
      'charge',
      [
        [1.79, 2.08, -2.8],
        [1.72, 2.36 + y, -2.4],
        [1.72, 2.36 + y, 0],
        [1.72, 2.36 + y, 2.2],
        [1.86, 2.36 + y, 2.2],
        [1.86, 2.36 + y, 0],
        [1.86, 2.36 + y, -2.4],
        [1.79, 2.76, -2.8],
      ],
      [LOW, LOWHOT],
      { wide: 0.03, gap: 0.2 },
    );
  add(
    'charge',
    [
      [1.79, 2.76, -2.8],
      [1.98, 2.71, -3.04],
      [2.32, 2.66, -2.92],
      [2.52, 2.64, -2.3],
      [2.7, 2.62, -1.6],
      [3.0, 2.5, 0.8],
      [3.05, 2.2, 3.4],
      [3.05, 1.8, 5.8],
      [2.95, 1.45, 7.2],
      [2.62, 1.35, 7.76],
      [2.28, 1.3, 7.98],
    ],
    [LOWHOT, LOWHOT],
    cold,
  );
  return L;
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
      rev = E.rpm / 7000;
    if (r.kind === 'air') return run * (0.35 + 3.2 * Math.sqrt(clamp(E.air / 1100, 0, 1.6)));
    if (r.kind === 'exhaust') return E.state === 'running' ? 0.4 + 3.6 * Math.sqrt(clamp(E.air / 1100, 0, 1.6)) : 0;
    if (r.kind === 'fuel')
      return E.state === 'running' && E.fuel > 0 ? 0.25 + 1.9 * Math.sqrt(clamp(E.fuel / 110)) * clamp(E.fuelP / 90, 0.3, 1) : 0;
    if (r.kind === 'charge') return E.state === 'running' ? 0.5 + 1.1 * clamp(E.bar) : 0; // electric pump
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
        if (r.leak && E.has('leak')) v *= 0.6;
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
        for (const [k, j] of jets.entries()) {
          j.age += dt * 2.6;
          if (j.age > 1) j.age -= 1;
          const o = off[k],
            d = j.age * (0.5 + E.boost * 1.6);
          p.set(0.2 + o[0] * d * 0.45, 3.12 + o[1] * d * 0.45 + 0.1 * d, 3.6 + d);
          const e = 0.035 * (1 - j.age) * o[2];
          m.compose(p, q.identity(), s.set(e, e, e * 2.2));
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
      [-1.95, 2.9, 4.8],
      [-0.8, 0.45, 1],
      7,
      (E) => n0(E.air) + ' kg/h',
      1,
    ],
    [
      'Compressor',
      'The spinning wheel throws the air outwards and squeezes it.',
      [-1.9, 1.8, 1.3],
      [-0.7, 0.45, 1],
      4.4,
      (E) => n0(E.turbo * 1000) + ' rpm',
    ],
    [
      'Across the front',
      'The hot, squeezed air crosses over from the turbo on one side to the throttle on the other.',
      [0, 2.9, 3.2],
      [-0.1, 0.45, 1],
      7,
      (E) => n0(28 + E.bar * 105) + ' °C',
    ],
    [
      'Charge cooler in the manifold',
      'The air passes a water-cooled core built into the intake manifold. It loses its heat here, so more oxygen fits in.',
      [1.8, 2.45, 0.4],
      [0.9, 0.8, 0.9],
      7,
      (E) => n0(28 + E.bar * 105) + ' to ' + n0(28 + E.bar * 16) + ' °C',
    ],
    [
      'Intake valves',
      'Each cylinder breathes in only while its valves are open. At light throttle they open just a crack. Slow the motion to see them take turns.',
      [0.5, 2.6, 1.2],
      [0.75, 0.75, 1],
      5.6,
      (E) => n0(E.vvt * 100) + ' % of full lift',
    ],
  ],
  fuel: [
    [
      'High-pressure pump',
      'Three bumps on the camshaft work this pump. It squeezes the fuel up to 200 bar.',
      [-0.4, 4.1, 2.6],
      [-0.7, 0.5, 1],
      3.6,
      (E) => n0(E.fuelP) + ' bar',
    ],
    [
      'Fuel rail',
      'A strong pipe that keeps fuel waiting at every injector.',
      [0, 4.3, 0],
      [-0.7, 0.7, 0.8],
      7,
      (E) => E.fuel.toFixed(1) + ' L/h',
    ],
    [
      'Injectors',
      'Fuel is sprayed straight into the cylinder as the air rushes in.',
      [0, 2.9, 0.2],
      [-0.8, 0.25, -0.9],
      6,
      (E) => (E.fuel > 0.45 ? 'Spraying' : 'Off'),
    ],
  ],
  exhaust: [
    [
      'Exhaust valves',
      'Burnt gas leaves while it is still very hot and fast.',
      [-0.6, 2.5, 0.8],
      [-0.8, 0.8, 0.8],
      5.4,
      (E) => n0(E.egt) + ' °C',
    ],
    [
      'Two channels',
      'Cylinders 1 to 3 and 4 to 6 have separate ways into the turbine, so their pulses never get in each other’s way.',
      [-1.3, 2.6, 0.1],
      [-0.75, 0.75, 0.7],
      5.2,
      (E) => n0(E.rpm / 40) + ' pulses per second in each',
    ],
    [
      'Turbine',
      'The gas spins this wheel, which drives the compressor on the same shaft.',
      [-1.9, 1.8, 0],
      [-1, 0.45, -0.35],
      4.2,
      (E) => n0(E.turbo * 1000) + ' rpm',
    ],
    [
      'Catalytic converter',
      'Coated channels turn most of the harmful gas into water, carbon dioxide and nitrogen.',
      [-1.95, 1.3, -1.8],
      [-0.9, 0.25, 0.75],
      6,
      (E) => n0(E.egt * 0.82) + ' °C',
    ],
  ],
  oil: [
    [
      'Pickup and pump',
      'A chain-driven pump sucks oil from the pan and pushes it round the engine.',
      [0.2, -0.95, -2.0],
      [0.9, 0.1, 0.6],
      5,
      (E) => E.oilP.toFixed(1) + ' bar',
    ],
    [
      'Filter and oil cooler',
      'The oil gives its heat to the coolant and leaves its dirt in the filter.',
      [1.1, 1.1, 0.8],
      [1, 0.35, 0.7],
      4.4,
      (E) => n0(E.oil) + ' °C',
    ],
    [
      'Main gallery',
      'Clean oil runs along the block and feeds all seven crank bearings.',
      [0.3, 0.4, 0],
      [1, 0.15, 0.7],
      8,
      (E) => E.oilP.toFixed(1) + ' bar',
    ],
    [
      'Camshafts',
      'Oil climbs to both camshafts, then runs back down to the pan.',
      [0.1, 3.4, 0],
      [-0.7, 0.7, 0.9],
      7.5,
      (E) => (E.oilP < 0.8 && E.rpm > 400 ? 'Starved' : 'Oiled'),
    ],
  ],
  water: [
    [
      'Coolant pump',
      'The belt turns this pump, so faster revs move more coolant.',
      [-0.8, 1.2, 2.7],
      [-0.6, 0.3, 1],
      4.6,
      (E) => n0(E.water) + ' °C',
    ],
    [
      'Around the cylinders',
      'Coolant runs to the back beside the cylinders and returns through the head.',
      [-0.3, 1.8, 0.2],
      [-1, 0.2, 0.8],
      8,
      (E) => n0(E.water) + ' °C',
    ],
    [
      'Heat management module',
      'A motor turns a valve that chooses the way: round again while the engine is cold, out to the radiator once it is warm.',
      [-1.0, 2.0, 3.1],
      [-0.7, 0.35, 1],
      4,
      (E) => n0(Math.min(1, Math.max(0, (E.water - 76) / 14)) * 100) + ' % to the radiator',
    ],
    [
      'Radiator',
      'Hot coolant crosses the radiator and gives its heat to the air.',
      [0, 1.0, 6.4],
      [-0.75, 0.5, 1],
      13,
      (E) => n0(E.water) + ' °C',
      1,
    ],
  ],
  charge: [
    [
      'Low-temperature radiator',
      'A separate, much colder circuit starts in front of the main radiator.',
      [0.4, 0.7, 7.6],
      [0.7, 0.45, 1],
      10,
      (E) => n0(32 + E.bar * 14) + ' °C',
      1,
    ],
    [
      'Electric pump',
      'It does not depend on the engine’s speed, so it can work hardest just when the boost is high.',
      [2.5, -0.2, 4.7],
      [1, 0.4, 0.8],
      5,
      (E) => (E.state === 'running' ? (E.bar > 0.1 ? 'Fast' : 'Slow') : 'Off'),
      1,
    ],
    [
      'Inside the manifold',
      'The cold coolant runs through the core and takes the heat out of the squeezed air.',
      [1.9, 2.4, -0.6],
      [1, 0.6, -0.6],
      7.5,
      (E) => n0(28 + E.bar * 105) + ' to ' + n0(28 + E.bar * 16) + ' °C',
    ],
  ],
};
