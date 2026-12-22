// Beads that follow the air, the fuel and the gas. Same coordinates as the Blender model: y is aft, -x is up, metres.
import * as THREE from 'three';
export const KINDS = {
  bypass: ['Fan air', '#63b3ff'],
  core: ['Core air', '#6ff0dc'],
  fuel: ['Fuel', '#d9ff52'],
  gas: ['Hot gas', '#ff8a3a'],
  bleed: ['Bleed air', '#c79bff'],
  oil: ['Oil', '#ffc93d'],
};
const C = Object.fromEntries(Object.entries(KINDS).map(([k, v]) => [k, v[1]])),
  TAU = Math.PI * 2,
  FAST = '#d8ecff',
  WARM = '#ffd06a',
  SPENT = '#b98a72';
const on = (deg, r, y) => {
  const a = (deg * TAU) / 360;
  return [-r * Math.cos(a), y, -r * Math.sin(a)];
};

function routes() {
  const L = [],
    add = (kind, pts, cols, o = {}) => L.push({ kind, pts, cols, wide: 0.05, gap: 0.12, size: 1, ...o }),
    all = (n, f, a0 = 0) => {
      for (let i = 0; i < n; i++) f(a0 + (360 * i) / n);
    };
  // fan air: two layers, through the fan and round the core
  all(30, (a) => {
    const lay = (a / 12) % 2 ? 0.28 : 0.72,
      mid = (y, i, o) => [y, i + (o - i) * lay];
    const pre = [
      mid(-3.1, 0.7, 2.1),
      mid(-1.4, 0.6, 1.55),
      mid(-0.5, 0.6, 1.4),
      mid(0.1, 0.65, 1.42),
      mid(0.7, 0.82, 1.46),
      mid(1.5, 0.95, 1.48),
    ];
    const put = (l, twist) => l.map(([y, r]) => on(a + (y > 0.05 && y < 1.3 ? twist : y >= 1.3 ? twist * 1.4 : 0), r, y));
    add(
      'bypass',
      put([...pre, mid(2.4, 1.0, 1.5), mid(3.4, 1.0, 1.44), mid(4.3, 0.95, 1.36), mid(5.6, 0.95, 1.42), mid(7.6, 0.95, 1.6)], -9),
      [C.bypass, FAST],
      {
        stowed: true,
        wide: 0.09,
        gap: 0.17,
        size: 1.5,
        quick: 1.7,
      },
    );
    // doors shut: out through the cascades and forward
    if (Math.abs(a - 180) > 14 && a > 15 && a < 345)
      add(
        'bypass',
        put([...pre, mid(2.05, 1.05, 1.5), [2.32, 1.42 + 0.06 * lay], [2.3, 1.75], [2.0, 2.15], [1.2, 2.65], [-0.4, 3.2]], -9),
        [C.bypass, FAST],
        { open: true, wide: 0.08, gap: 0.17, size: 1.5, quick: 1.6 },
      );
  });
  // core air: through both compressors
  all(16, (a) => {
    add(
      'core',
      [
        on(a, 0.55, -2.2),
        on(a, 0.5, -0.9),
        on(a, 0.5, -0.1),
        on(a - 8, 0.6, 0.5),
        on(a - 10, 0.63, 0.86),
        on(a - 14, 0.61, 1.2),
        on(a - 18, 0.55, 1.6),
        on(a - 21, 0.505, 1.95),
        on(a - 21, 0.44, 2.12),
        on(a - 21, 0.33, 2.28),
        on(a - 18, 0.345, 2.55),
        on(a - 15, 0.353, 2.8),
      ],
      [C.core, WARM],
      { wide: 0.03, gap: 0.085, size: 0.95 },
    );
    // round the liner, then through its holes
    for (const [r, r1] of [
      [0.565, 0.5],
      [0.335, 0.4],
    ])
      add(
        'core',
        [on(a - 15, 0.36, 2.82), on(a - 15, (r + 0.4) / 2, 2.89), on(a - 15, r, 2.97), on(a - 15, r, 3.08), on(a - 15, r1, 3.14)],
        [WARM, WARM],
        {
          wide: 0.012,
          gap: 0.05,
          size: 0.7,
        },
      );
  });
  // hot gas: combustor, nine turbine stages, exhaust
  all(20, (a) =>
    add(
      'gas',
      [
        on(a, 0.447, 2.92),
        on(a + 1, 0.45, 3.08),
        on(a + 3, 0.455, 3.24),
        on(a + 9, 0.46, 3.38),
        on(a + 11, 0.5, 3.6),
        on(a + 13, 0.54, 3.85),
        on(a + 13, 0.6, 4.3),
        on(a + 13, 0.65, 4.8),
        on(a + 13, 0.62, 5.2),
        on(a + 13, 0.56, 5.7),
        on(a + 13, 0.5, 7.4),
      ],
      ['#fff2c4', SPENT],
      { wide: 0.045, gap: 0.085, size: 1.05, quick: 1.3 },
    ),
  );
  // fuel: aircraft tank, pump, cooler, metering, round the ring and out of the nozzles
  const F = [
    on(8, 2.1, 1.9),
    on(10, 1.75, 1.75),
    on(30, 1.64, 1.62),
    on(70, 1.63, 1.52),
    on(100, 1.67, 1.46),
    on(118, 1.7, 1.3),
    on(118, 1.7, 0.85),
    on(134, 1.74, 0.78),
    on(152, 1.76, 0.88),
    on(161, 1.735, 1.1),
    on(158, 1.8, 0.8),
  ];
  add('fuel', F, [C.fuel, C.fuel], { wide: 0.016, gap: 0.06, size: 1.15 });
  add(
    'fuel',
    [
      on(158, 1.8, 0.8),
      on(152, 1.66, 1.7),
      on(146, 1.3, 1.9),
      on(140, 0.95, 2.05),
      on(120, 0.87, 2.3),
      on(119, 0.84, 2.72),
      on(122, 0.7, 2.955),
    ],
    [C.fuel, C.fuel],
    {
      wide: 0.01,
      gap: 0.055,
    },
  );
  for (const s of [-1, 1])
    add(
      'fuel',
      Array.from({ length: 13 }, (_, i) => on(122 + s * i * 15, 0.7, 2.955)),
      [C.fuel, C.fuel],
      { wide: 0.005, gap: 0.05, size: 0.8 },
    );
  all(20, (a) =>
    add('fuel', [on(a, 0.7, 2.955), on(a, 0.61, 2.95), on(a, 0.49, 2.875), on(a, 0.447, 2.9), on(a, 0.447, 2.95)], [C.fuel, '#fff2c4'], {
      wide: 0.004,
      gap: 0.045,
      size: 0.7,
    }),
  );
  // bleed air: cabin, wing and starting other engines
  add(
    'bleed',
    [
      on(14, 0.44, 2.74),
      on(14, 0.62, 2.72),
      on(12, 0.82, 2.68),
      on(6, 1.0, 2.6),
      on(0, 1.25, 2.45),
      on(0, 1.6, 2.25),
      on(0, 2.3, 2.8),
      on(0, 2.6, 4.2),
    ],
    [C.bleed, C.bleed],
    {
      wide: 0.022,
      gap: 0.05,
    },
  );
  add(
    'bleed',
    [
      on(200, 1.7, 1.2),
      on(214, 1.7, 0.75),
      on(202, 1.7, 0.3),
      on(200, 1.68, -0.6),
      on(200, 1.62, -1.1),
      ...Array.from({ length: 14 }, (_, i) => on(200 - i * 25, 1.62, -1.1)),
    ],
    [C.bleed, C.bleed],
    {
      wide: 0.01,
      gap: 0.08,
      size: 0.9,
    },
  );
  // oil: tank, cooler, pump, bearings
  add(
    'oil',
    [
      on(97, 1.8, 0.7),
      on(104, 1.72, 0.8),
      on(112, 1.7, 0.86),
      on(118, 1.72, 1.2),
      on(130, 1.77, 1.14),
      on(147, 1.75, 1.08),
      on(149, 1.735, 1.1),
    ],
    [C.oil, C.oil],
    {
      wide: 0.01,
      gap: 0.05,
    },
  );
  add(
    'oil',
    [
      on(149, 1.7, 1.03),
      on(140, 1.59, 1.1),
      on(134, 1.58, 1.5),
      on(140, 1.2, 1.92),
      on(150, 0.96, 2.02),
      on(165, 0.6, 2.02),
      on(165, 0.2, 2.06),
    ],
    [C.oil, C.oil],
    {
      wide: 0.008,
      gap: 0.05,
    },
  );
  add('oil', [on(118, 0.96, 2.05), on(118, 0.9, 2.2), on(118, 0.88, 3.0), on(118, 0.72, 3.45), on(118, 0.24, 3.5)], [C.oil, C.oil], {
    wide: 0.008,
    gap: 0.05,
  });
  return L;
}

export function createFlow(parent) {
  const N = 90,
    list = routes().map((r) => {
      const curve = new THREE.CatmullRomCurve3(
          r.pts.map((p) => new THREE.Vector3(...p)),
          false,
          'centripetal',
        ),
        P = curve.getSpacedPoints(N),
        len = curve.getLength(),
        T = P.map((p, i) =>
          P[Math.min(N, i + 1)]
            .clone()
            .sub(P[Math.max(0, i - 1)])
            .normalize(),
        );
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
    update(dt, E, on, near = 1) {
      mesh.visible = !!on;
      if (!on) return;
      let i = 0;
      for (const r of list) {
        const k = r.kind,
          spin = k === 'bypass' ? E.n1 : k === 'core' || k === 'gas' ? (E.n2 + E.n3) / 2 : E.n3,
          lit =
            (k === 'gas' ? E.lit * 3 : k === 'fuel' ? (E.lit > 0.02 ? 1 : 0) : k === 'bleed' ? (E.n3 - 0.55) * 12 : spin * 14) *
            (r.stowed ? 1 - E.sleeve : r.open ? (E.sleeve - 0.5) * 2 : 1);
        if (lit < 0.05 || on[k] === false) continue;
        const v = (0.1 + 2.5 * spin) * (r.quick || 1);
        r.at = (r.at + (dt * v) / r.len) % 1;
        for (let j = 0; j < r.n; j++, i++) {
          const u = (r.at + j / r.n) % 1,
            f = u * N,
            g = Math.min(N - 1, f | 0),
            t = r.T[g];
          p.lerpVectors(r.P[g], r.P[g + 1], f - g);
          U.set(Math.abs(t.x) > 0.9 ? 0 : 1, 0, Math.abs(t.x) > 0.9 ? 1 : 0);
          W.crossVectors(t, U).normalize();
          U.crossVectors(W, t);
          const a = j * 2.39996,
            d = Math.sqrt((j * 0.618) % 1) * r.wide,
            e = near * 0.0145 * r.size * (0.75 + 0.5 * ((j * 0.7548) % 1)) * Math.min(1, u * 14, (1 - u) * 14) * Math.min(1, lit);
          p.addScaledVector(W, Math.cos(a) * d).addScaledVector(U, Math.sin(a) * d);
          mesh.setMatrixAt(i, m.compose(p, q.setFromUnitVectors(X, t), s.set(e * (1.3 + 1.2 * spin), e, e)));
          mesh.setColorAt(i, col.lerpColors(r.a, r.b, u));
        }
      }
      mesh.count = i;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
  };
}
// The journey, stop by stop: name, text, where to look (across, up, towards you), from which side, how far, reading
const n0 = (v) => Math.round(v).toLocaleString('en');
export const STOPS = [
  [
    'Fan',
    '22 hollow titanium blades swallow all of the air and push it back. At take-off that is about 1,200 cubic metres every second, enough to fill three squash courts.',
    [0.2, 0, 0],
    [-1, 0.12, 0.75],
    6.6,
    (E) => n0(E.flow) + ' kg/s',
  ],
  [
    'Round the core',
    'About nine tenths of the air never burns. It goes round the core and out of the back, and makes most of the thrust.',
    [2.6, 0, 0],
    [-0.35, 0.25, 1],
    9.5,
    (E) => n0(E.duct) + ' kg/s',
  ],
  [
    'Middle compressor',
    'The rest goes into the core. Eight stages on the middle shaft squeeze it, each a little harder than the last.',
    [1.45, 0, 0],
    [-0.4, 0.25, 1],
    3.6,
    (E) => n0(E.core) + ' kg/s',
  ],
  [
    'High-pressure compressor',
    'Six more stages, on the fastest shaft. The air leaves at up to 50 times the pressure it came in with.',
    [2.55, 0, 0],
    [-0.3, 0.3, 1],
    2.8,
    (E) => n0(E.p3) + ' bar',
  ],
  [
    'Combustor',
    'Fuel sprays in from 20 nozzles and burns all the time, like a blowtorch in a ring.',
    [3.05, 0, 0],
    [-0.4, 0.3, 1],
    2.8,
    (E) => n0(E.flame) + ' °C',
  ],
  [
    'High-pressure turbine',
    'One ring of blades takes enough power from the gas to drive the high-pressure compressor.',
    [3.35, 0, 0],
    [0.4, 0.3, 1],
    2.4,
    (E) => n0(E.rpm[2]) + ' rpm',
  ],
  ['Middle turbine', 'Two stages for the middle compressor.', [3.6, 0, 0], [0.4, 0.3, 1], 2.6, (E) => n0(E.rpm[1]) + ' rpm'],
  [
    'Low-pressure turbine',
    'Six stages at the back turn the fan at the front, through a shaft that runs inside the other two.',
    [4.3, 0, 0],
    [0.6, 0.25, 1],
    4.2,
    (E) => n0(E.rpm[0]) + ' rpm',
  ],
  [
    'Exhaust',
    'The gas has given up most of its heat and pressure by now. It leaves in the middle of the cooler fan air.',
    [5.2, 0, 0],
    [0.8, 0.15, 1],
    6.5,
    (E) => n0(E.tgt) + ' °C',
  ],
];
