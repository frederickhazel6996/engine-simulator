// What you can see when something fails: smoke, steam, drips, escaping air, sparks and flames from the exhaust.
import * as THREE from 'three';

// smoke from parts that broke in the Garage
const FROM = {
  piston: [-2.2, 1.6, -2.6],
  valve: [0, 4.4, 0.4],
  turbo: [-1.86, 2.5, 0.8],
  clutch: [0, 1.6, -4.6],
  bearing: [0, 0.4, 0.6],
};
const COUNT = 110,
  rnd = (a = 1) => (Math.random() * 2 - 1) * a;

function dot(stops) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d'),
    g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [at, a] of stops) g.addColorStop(at, `rgba(255,255,255,${a})`);
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

// spot(name) gives the place of a part in the scene; floorY() the height of the ground
export function createSmoke(scene, spot, floorY) {
  const soft = dot([
      [0, 0.9],
      [0.5, 0.35],
      [1, 0],
    ]),
    hard = dot([
      [0, 1],
      [0.7, 0.95],
      [1, 0],
    ]),
    puffs = Array.from({ length: COUNT }, () => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, transparent: true, depthWrite: false, opacity: 0 }));
      s.raycast = () => {};
      s.visible = false;
      s.userData = { life: 0, v: new THREE.Vector3() };
      scene.add(s);
      return s;
    }),
    // a pool of coolant under a dripping pump
    pool = new THREE.Mesh(
      new THREE.CircleGeometry(1, 40),
      new THREE.MeshStandardMaterial({
        color: 0x2f9fc4,
        roughness: 0.08,
        metalness: 0.2,
        transparent: true,
        opacity: 0.75,
        depthWrite: false,
      }),
    ),
    // the spark: a jagged line, drawn afresh each time it jumps
    arc = new THREE.LineSegments(
      new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * 2 * 24), 3)),
      new THREE.LineBasicMaterial({ color: 0xbfe0ff, transparent: true, blending: THREE.AdditiveBlending, depthTest: false }),
    );
  pool.rotation.x = -Math.PI / 2;
  pool.visible = arc.visible = false;
  pool.raycast = arc.raycast = () => {};
  arc.frustumCulled = false;
  scene.add(pool, arc);
  let next = 0,
    wet = 0,
    last = null,
    spark = 0;
  const due = {}; // how much of the next puff is ready, for each source
  function puff(p, { v, ...o }) {
    const s = puffs[(next = (next + 1) % COUNT)],
      d = s.userData;
    Object.assign(d, { life: 1, secs: 1.6, from: 0.3, to: 1.8, op: 0.4, g: 0, drag: 1, ...o });
    s.position.set(p.x + rnd(o.wide ?? 0.1), p.y + rnd((o.wide ?? 0.1) * 0.5), p.z + rnd(o.wide ?? 0.1));
    d.v.set(...v);
    const m = s.material;
    m.map = o.drop ? hard : soft;
    m.color.setHex(o.c);
    m.blending = o.glow ? THREE.AdditiveBlending : THREE.NormalBlending;
    s.visible = true;
  }
  // rate puffs a second
  function stream(key, rate, dt, make) {
    due[key] = (due[key] || 0) + rate * dt;
    while (due[key] > 1) {
      due[key]--;
      make();
    }
  }
  const smoke = (p, c, op = 0.4, k = 1) =>
    puff(p, { c, op, wide: 0.25 * k, from: 0.4 * k, to: 1.9 * k, secs: 2.4, v: [rnd(0.25), 1.2, rnd(0.25)] });
  return {
    // unburnt fuel catching fire in the exhaust
    pop(E) {
      const p = spot('tail');
      if (!p) return;
      for (let i = 0; i < 4; i++)
        puff(p, {
          c: i ? 0xff8a2a : 0xfff0c0,
          glow: true,
          op: 0.95,
          wide: 0.08,
          from: 0.28,
          to: 0.75,
          secs: 0.16 + i * 0.05,
          v: [0, 0, -2 - i * 1.6],
        });
      for (let i = 0; i < 4; i++)
        puff(p, {
          c: 0x4a4d50,
          op: 0.5,
          wide: 0.12,
          from: 0.25,
          to: 1.5,
          secs: 1.5,
          v: [rnd(0.3), 0.5, -1.8 - Math.random() * 1.5],
          drag: 2,
        });
    },
    update(dt, E, show) {
      const f = E.fault,
        id = f?.id,
        live = E.state === 'running';
      if (id !== last) {
        last = id;
        if (id !== 'water') wet = 0;
      }
      if (show && f) {
        if (f.broke && FROM[id] && (E.rpm > 200 || id === 'bearing')) {
          const [x, y, z] = FROM[id];
          stream('broke', 9, dt, () => smoke({ x, y, z }, 0xa9aeb0));
        }
        if (id === 'leak' && live) {
          const p = spot('bad'),
            k = Math.min(1, E.turbo / 110);
          if (p)
            stream('leak', 16 + 40 * k, dt, () =>
              puff(p, {
                c: 0xf4f8fa,
                op: 0.3 + 0.35 * k,
                wide: 0.05,
                from: 0.1,
                to: 0.55 + 0.7 * k,
                secs: 0.45,
                drag: 1.5,
                v: [rnd(0.7 + k), 0.8 + 1.4 * k + rnd(0.6), 1.6 + 4.2 * k], // forwards, out of the front of the pipe
              }),
            );
        }
        if (id === 'wastegate' && live) {
          const p = spot('bad'),
            sx = -1; // the turbo and its pipes sit on this side
          if (p)
            stream('gate', 12 + 14 * E.throttle, dt, () =>
              puff(p, {
                c: 0xc4bfb7,
                op: 0.6,
                wide: 0.08,
                from: 0.18,
                to: 1.25,
                secs: 1.3,
                drag: 1.6,
                v: [sx * rnd(0.7), 1.5 + E.throttle, 0.5 + rnd(0.6)],
              }),
            );
        }
        if (id === 'oil' && live) {
          const p = spot('cover');
          if (p)
            stream('oil', 12 + 14 * Math.min(1, E.rpm / 5000), dt, () =>
              puff(
                { ...p, z: p.z + rnd(4.6) },
                {
                  c: 0xa9bbd6,
                  op: 0.55,
                  wide: 0.6,
                  from: 0.3,
                  to: 1.6,
                  secs: 2.2,
                  v: [rnd(0.2), 0.95, rnd(0.2)],
                },
              ),
            );
        }
        if (id === 'water') {
          const p = spot('drip'),
            fy = floorY();
          if (p && live) {
            stream('drip', 7, dt, () =>
              puff(p, {
                c: 0x53c4ea,
                drop: true,
                op: 0.95,
                wide: 0.22,
                from: 0.085,
                to: 0.075,
                secs: 3,
                g: 7,
                drag: 0,
                v: [0, -0.2, 0.15],
              }),
            );
            wet = Math.min(1, wet + dt / 14);
            pool.position.set(p.x, fy + 0.012, p.z);
          }
        }
      }
      if (show && E.water > 97 && live) {
        const p = spot('steam');
        if (p) stream('steam', Math.min(16, (E.water - 97) * 1.6), dt, () => smoke(p, 0xf2f5f5, 0.34, 1.1));
      }
      pool.visible = !!show && wet > 0.02;
      if (pool.visible) pool.scale.setScalar(0.25 + Math.sqrt(wet) * 0.95);
      // sparks from a dead coil
      spark -= dt;
      const p = show && live && id === 'misfire' && spot('bad');
      if (p && spark < 0) {
        spark = 0.05 + Math.random() * 0.13;
        arc.visible = Math.random() < 0.7;
        if (arc.visible) {
          const a = arc.geometry.attributes.position;
          for (let j = 0, i = 0; j < 4; j++) {
            let q = [p.x + rnd(0.05), p.y + 0.12, p.z + rnd(0.05)];
            const dir = [rnd(0.12), 0.02 + rnd(0.09), rnd(0.12)];
            for (let k = 0; k < 6; k++) {
              a.setXYZ(i++, ...q);
              q = q.map((v, n) => v + dir[n] + rnd(0.07));
              a.setXYZ(i++, ...q);
            }
          }
          a.needsUpdate = true;
          puff(p, { c: 0x9fd0ff, glow: true, op: 0.8, wide: 0.04, from: 0.6, to: 1.0, secs: 0.09, v: [0, 0, 0] });
        }
      } else if (!p) arc.visible = false;
      for (const s of puffs) {
        const d = s.userData;
        if (!s.visible) continue;
        d.life -= dt / d.secs;
        if (d.life <= 0 || !show || (d.drop && s.position.y < floorY() + 0.03)) {
          s.visible = false;
          continue;
        }
        d.v.y -= d.g * dt;
        d.v.multiplyScalar(Math.max(0, 1 - d.drag * dt * 0.6));
        s.position.addScaledVector(d.v, dt);
        const t = 1 - d.life;
        s.scale.setScalar(d.from + (d.to - d.from) * Math.sqrt(t));
        s.material.opacity = d.drop ? d.op : d.op * Math.min(1, t * 10) * d.life;
      }
    },
  };
}
