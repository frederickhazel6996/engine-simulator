// Reads a packed engine (engine.bin, raptor.bin): a gzip file with a JSON index followed by quantised geometry from Blender.
import * as THREE from 'three';

async function bytes(url, onProgress) {
  if (url.startsWith('data:')) return Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (c) => c.charCodeAt(0));
  const res = await fetch(url);
  if (!res.ok) throw Error('engine file: ' + res.status);
  const total = +res.headers.get('content-length') || 6.4e6,
    reader = res.body.getReader(),
    out = [];
  for (let got = 0; ;) {
    const { done, value } = await reader.read();
    if (done) break;
    out.push(value);
    got += value.length;
    onProgress(Math.min(1, got / total));
  }
  return new Uint8Array(await new Blob(out).arrayBuffer());
}

export async function unzipped(url, onProgress = () => {}) {
  const raw = await bytes(url, onProgress);
  // some servers unpack gzip on the way
  if (raw[0] !== 0x1f || raw[1] !== 0x8b) return raw;
  return new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}

// Returns [{unit, sub, ex, anim, ...}, Object3D] for every modelled piece, grouped by unit.
export async function loadPieces(url, onProgress, materialFor) {
  const raw = await unzipped(url, onProgress);
  const buf = raw.buffer,
    head = new DataView(buf),
    len = head.getUint32(4, true),
    base = 8 + len;
  const index = JSON.parse(new TextDecoder().decode(raw.subarray(8, base)));
  const geos = index.geo.map((g) => {
    const q = new Int16Array(buf, base + g.p, g.v * 3),
      pos = new Float32Array(g.v * 3);
    for (let i = 0; i < pos.length; i++) pos[i] = (q[i] / 32767) * g.s + g.c[i % 3];
    const nb = new THREE.InterleavedBuffer(new Int8Array(buf, base + g.n, g.v * 4), 4),
      geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.InterleavedBufferAttribute(nb, 3, 0, true));
    geo.setAttribute('shade', new THREE.InterleavedBufferAttribute(nb, 1, 3, true)); // baked ambient occlusion
    geo.setIndex(new THREE.BufferAttribute(new (g.w === 2 ? Uint16Array : Uint32Array)(buf, base + g.i, g.ic), 1));
    return geo;
  });
  const byUnit = {};
  for (const n of index.nodes) {
    const o = new THREE.Group();
    o.name = n.n;
    o.position.fromArray(n.p);
    o.quaternion.fromArray(n.q);
    o.userData = n.d;
    for (const [name, id] of n.m) {
      const m = new THREE.Mesh(geos[id], materialFor(name));
      m.userData.look = name;
      o.add(m);
    }
    (byUnit[n.d.unit] ??= []).push(o);
  }
  return byUnit;
}
