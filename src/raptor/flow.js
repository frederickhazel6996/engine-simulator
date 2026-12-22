// Beads that follow both propellants from the tanks to the flame. Same coordinates as the Blender model.
import * as THREE from 'three';
const COLD = '#4f8dff',
  WARM = '#38d0c8',
  RICH = '#ff9d2e',
  LOX = '#c9ecff',
  OXG = '#ff6f8f',
  FIRE = '#ffd9a0';
export const KINDS = {
  oxygen: ['Liquid oxygen', LOX],
  oxgas: ['Oxygen-rich gas', OXG],
  methane: ['Liquid methane', COLD],
  warm: ['Warm methane', WARM],
  rich: ['Methane-rich gas', RICH],
};
const FX = 1.35,
  TAU = Math.PI * 2;
// the same bell as in Blender, close enough for beads
const bell = (y) =>
  y > 3.74 ? 0.4 : y > 3.3 ? 0.26 + ((y - 3.3) / 0.44) * 0.14 : 0.262 + 1.08 * Math.sin(((3.3 - y) / 3.3) * 1.25) ** 0.93;

function routes() {
  const L = [],
    add = (kind, pts, cols, o = {}) => L.push({ kind, pts, cols, wide: 0.06, gap: 0.11, size: 1, ...o }),
    around = (n, f, a0 = 0) => {
      for (let i = 0; i < n; i++) f(a0 + (TAU * i) / n);
    },
    at = (r, a, y, x = 0, z = 0) => [x + r * Math.cos(a), y, z + r * Math.sin(a)];
  // ---- oxygen side
  add(
    'oxygen',
    [
      [-5.4, 8.5, 0],
      [-3.2, 8.5, 0],
      [-1, 8.45, 0],
      [-0.25, 8.1, 0],
      [0, 7.4, 0],
      [0, 6.4, 0],
      [0, 6.0, 0],
    ],
    [LOX, LOX],
    { wide: 0.13, gap: 0.075, size: 1.5 },
  );
  around(6, (a) =>
    add(
      'oxygen',
      [
        at(0.12, a, 6.0),
        at(0.14, a + 1, 5.82),
        at(0.17, a + 2, 5.66),
        at(0.36, a + 2.8, 5.5),
        at(0.46, a + 3.2, 5.4),
        at(0.3, a + 3.3, 5.33),
      ],
      [LOX, LOX],
      { wide: 0.03, gap: 0.07 },
    ),
  );
  around(8, (a) =>
    add(
      'oxgas',
      [
        at(0.28, a, 5.27),
        at(0.29, a, 5.05),
        at(0.34, a, 4.94),
        at(0.35, a + 0.25, 4.79),
        at(0.3, a + 0.3, 4.62),
        at(0.2, a + 0.3, 4.45),
        at(0.18, a + 0.3, 4.15),
      ],
      [OXG, OXG],
      { wide: 0.05, gap: 0.07, size: 1.1 },
    ),
  );
  add(
    'oxygen',
    [
      [0.86, 5.5, -0.42],
      [0.93, 5.41, -0.58],
      [1.0, 5.4, -0.72],
      [1.06, 5.52, -0.86],
      [1.16, 5.62, -0.92],
      [1.28, 5.56, -0.92],
      [1.34, 5.42, -0.92],
      [1.35, 5.2, -0.92],
    ],
    [LOX, LOX],
    { wide: 0.018, gap: 0.07, size: 0.7 },
  );
  // ---- methane side
  add(
    'methane',
    [
      [5.4, 8.05, 0],
      [4, 8.05, 0],
      [2.3, 8.05, 0],
      [1.6, 7.85, 0],
      [FX, 7.3, 0],
      [FX, 6.4, 0],
      [FX, 5.66, 0],
    ],
    [COLD, COLD],
    { wide: 0.1, gap: 0.085, size: 1.3 },
  );
  around(4, (a) =>
    add(
      'methane',
      [
        at(0.1, a, 5.66, FX),
        at(0.12, a + 1.6, 5.45, FX),
        at(0.28, a + 2.6, 5.22, FX),
        at(0.38, a + 3.4, 5.12, FX),
        at(0.14, a + 4, 5.04, FX),
        at(0.3, a + 5, 4.94, FX),
        at(0.42, a + 5.8, 4.95, FX),
      ],
      [COLD, COLD],
      { wide: 0.025, gap: 0.08 },
    ),
  );
  add(
    'methane',
    [
      [1.85, 4.95, 0.42],
      [1.87, 4.88, 0.62],
      [1.79, 4.72, 0.82],
      [1.72, 4.55, 0.9],
      [1.7, 4.35, 0.98],
      [1.55, 3.95, 1.0],
      [1.28, 3.5, 0.92],
      [1.02, 3.0, 0.76],
      [0.93, 2.4, 0.61],
      [1.08, 1.8, 0.7],
      [1.2, 1.2, 0.79],
      [1.26, 0.6, 0.83],
      [1.24, 0.12, 0.81],
    ],
    [COLD, COLD],
    { wide: 0.04, gap: 0.08, size: 1.15 },
  );
  const A = 0.58;
  for (const s of [-1, 1])
    add(
      'methane',
      Array.from({ length: 12 }, (_, i) => at(1.4, A + (s * i * Math.PI) / 11.5, 0.11)),
      [COLD, COLD],
      { wide: 0.03, gap: 0.1 },
    );
  around(18, (a) =>
    add(
      'warm',
      Array.from({ length: 18 }, (_, i) => {
        const y = 0.12 + (i / 17) * 3.86;
        return at(bell(y) + 0.025, a, y);
      }),
      [COLD, WARM],
      { wide: 0.012, gap: 0.13, size: 0.85, slow: 0.8 },
    ),
  );
  add(
    'warm',
    [
      [0.33, 3.98, -0.36],
      [0.52, 4.0, -0.62],
      [0.85, 4.05, -1.02],
      [1.3, 4.22, -1.36],
      [1.62, 4.55, -1.4],
      [1.74, 4.95, -1.32],
      [1.68, 5.36, -1.14],
      [1.5, 5.5, -0.98],
      [1.37, 5.35, -0.92],
    ],
    [WARM, WARM],
    { wide: 0.03, gap: 0.075 },
  );
  add(
    'warm',
    [
      [-0.36, 3.98, -0.34],
      [-0.6, 4.05, -0.5],
      [-0.78, 4.3, -0.5],
      [-0.8, 4.7, -0.42],
      [-0.74, 5.1, -0.32],
      [-0.62, 5.33, -0.24],
      [-0.4, 5.33, -0.17],
    ],
    [WARM, WARM],
    { wide: 0.015, gap: 0.08, size: 0.75 },
  );
  around(4, (a) =>
    add(
      'rich',
      [
        at(0.08, a, 5.15, FX, -0.92),
        at(0.12, a, 4.95, FX, -0.92),
        at(0.05, a, 4.82, FX, -0.8),
        [FX, 4.77, -0.6],
        at(0.05, a, 4.755, FX, -0.42),
        at(0.27, -1.57 + (a > 3 ? 0.9 : -0.9), 4.74, FX),
        at(0.24, a, 4.6, FX),
        at(0.12, a, 4.42, FX),
      ],
      [RICH, RICH],
      { wide: 0.03, gap: 0.075, size: 1.1 },
    ),
  );
  add(
    'rich',
    [
      [FX, 4.4, 0],
      [1.15, 4.34, 0],
      [0.98, 4.29, 0],
      [0.8, 4.245, 0],
      [0.6, 4.24, 0],
    ],
    [RICH, RICH],
    { wide: 0.08, gap: 0.05, size: 1.2 },
  );
  for (const s of [-1, 1])
    add(
      'rich',
      Array.from({ length: 10 }, (_, i) => at(0.52, (s * i * Math.PI) / 9.4, 4.24)),
      [RICH, RICH],
      { wide: 0.04, gap: 0.09 },
    );
  around(8, (a) =>
    add('rich', [at(0.5, a, 4.24), at(0.36, a, 4.24), at(0.24, a, 4.22), at(0.2, a, 4.13)], [RICH, RICH], { wide: 0.03, gap: 0.08 }),
  );
  // ---- both, burning
  around(12, (a) => {
    const k = 0.35 + 0.4 * ((a * 7.3) % 1);
    add(
      'fire',
      [4.1, 3.9, 3.7, 3.45, 3.3, 3.0, 2.4, 1.6, 0.8, 0].map((y) => at(bell(y) * k, a, y)),
      [FIRE, '#ff8a4a'],
      { wide: 0.03, gap: 0.14, size: 1.1, quick: 2.4 },
    );
  });
  return L;
}
const N = 60;
export function createFlow(parent) {
  const list = routes().map((r) => {
      const c = new THREE.CatmullRomCurve3(
          r.pts.map((p) => new THREE.Vector3(...p)),
          false,
          'centripetal',
        ),
        len = c.getLength(),
        P = Array.from({ length: N + 1 }, (_, i) => c.getPointAt(i / N)),
        T = Array.from({ length: N + 1 }, (_, i) => c.getTangentAt(i / N));
      return {
        ...r,
        len,
        P,
        T,
        n: Math.max(2, Math.round(len / r.gap)),
        at: 0,
        a: new THREE.Color(r.cols[0]),
        b: new THREE.Color(r.cols[1]),
      };
    }),
    total = list.reduce((s, r) => s + r.n, 0),
    mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ toneMapped: false }), total);
  mesh.frustumCulled = mesh.visible = false;
  mesh.raycast = () => {};
  mesh.renderOrder = 3;
  parent.add(mesh);
  const m = new THREE.Matrix4(),
    p = new THREE.Vector3(),
    q = new THREE.Quaternion(),
    s = new THREE.Vector3(),
    X = new THREE.Vector3(1, 0, 0),
    U = new THREE.Vector3(),
    W = new THREE.Vector3(),
    col = new THREE.Color();
  return {
    update(dt, E, on) {
      mesh.visible = !!on;
      if (!on) return;
      let i = 0;
      for (const r of list) {
        const ox = r.kind === 'oxygen' || r.kind === 'oxgas',
          spin = ox ? E.ox : E.fuel,
          lit = r.kind === 'fire' ? E.x : r.kind === 'oxgas' ? E.pbO : r.kind === 'rich' ? E.pbF : 1;
        if (lit < 0.04 || (on[r.kind] === false && r.kind !== 'fire')) continue;
        const v = (0.12 + 2.2 * spin) * (spin > 0.01 ? 1 : 0) * (r.quick || 1) * (r.slow || 1);
        r.at = (r.at + (dt * v) / r.len) % 1;
        for (let k = 0; k < r.n; k++, i++) {
          const u = (r.at + k / r.n) % 1,
            f = u * N,
            j = Math.min(N - 1, f | 0),
            t = r.T[j];
          p.lerpVectors(r.P[j], r.P[j + 1], f - j);
          U.set(0, Math.abs(t.y) > 0.9 ? 0 : 1, Math.abs(t.y) > 0.9 ? 1 : 0);
          W.crossVectors(t, U).normalize();
          U.crossVectors(W, t);
          const a = k * 2.39996,
            d = Math.sqrt((k * 0.618) % 1) * r.wide,
            e = 0.021 * r.size * (0.75 + 0.5 * ((k * 0.7548) % 1)) * Math.min(1, u * 14, (1 - u) * 14) * Math.min(1, lit * 1.4);
          p.addScaledVector(W, Math.cos(a) * d).addScaledVector(U, Math.sin(a) * d);
          mesh.setMatrixAt(i, m.compose(p, q.setFromUnitVectors(X, t), s.set(e * (1.3 + 0.9 * spin), e, e)));
          mesh.setColorAt(i, col.lerpColors(r.a, r.b, u));
        }
      }
      mesh.count = i;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
  };
}
// The journey, stop by stop: name, text, where to look, from which side, how far, reading
const n0 = (v) => Math.round(v).toLocaleString('en');
export const STOPS = [
  [
    'Oxygen pump',
    'Liquid oxygen drops into the pump on top and is thrown outward to high pressure.',
    [0, 5.6, 0],
    [-0.7, 0.35, 1],
    4.6,
    (E) => n0(E.oxygen) + ' kg/s',
  ],
  [
    'Oxygen preburner',
    'All of it is warmed with a trace of methane, and the gas spins the turbine just below.',
    [0, 5.0, 0],
    [-0.6, 0.15, 1],
    3.4,
    (E) => n0(E.hotO) + ' °C',
  ],
  [
    'Methane pump',
    'Methane goes through two pump stages, because it is much lighter than oxygen.',
    [1.35, 5.2, 0],
    [0.8, 0.3, 1],
    4.2,
    (E) => n0(E.methane) + ' kg/s',
  ],
  [
    'Cooling the bell',
    'Cold methane runs down to the exit, then up through the walls, and picks up heat on the way.',
    [0, 1.9, 0],
    [0.9, 0.1, 1],
    10,
    (E) => (E.x > 0.05 ? 'Cooling' : 'No flow'),
  ],
  [
    'Methane preburner',
    'The warm methane burns with a little oxygen and drives the methane turbine.',
    [1.35, 4.95, -0.9],
    [0.9, 0.25, -1],
    4,
    (E) => n0(E.hotF) + ' °C',
  ],
  [
    'Main injector',
    'Both gases meet here. Nothing was thrown away on the way.',
    [0.2, 4.25, 0],
    [0.35, 0.1, 1],
    3,
    (E) => n0(E.flow) + ' kg/s',
  ],
  [
    'Throat and bell',
    'The gas passes the speed of sound at the throat and leaves at more than 3 km a second, about three times as fast as a rifle bullet.',
    [0, 1.4, 0],
    [0.6, 0, 1],
    12,
    (E) => (E.x > 0.05 ? ((E.thrust * 1000) / E.flow / 1000).toFixed(1) + ' km/s' : '0 km/s'),
  ],
];
