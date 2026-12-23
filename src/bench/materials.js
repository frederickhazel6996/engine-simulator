// Materials: brushed and cast metal, glowing exhaust steel, X-ray glass and the red cut face.
import * as THREE from 'three';
export const clip = new THREE.Plane(new THREE.Vector3(0, 0, -1), 1.5),
  uCut = { value: 0 },
  uGlow = { value: 0 };
const NOISE = `float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
const LOOK = {
  alu_cast: { c: 0x9a9fa2, m: 0.88, r: 0.5, g: 0.2 },
  alu_mach: { c: 0xd2d6d8, m: 1, r: 0.27 },
  steel: { c: 0xa9adb1, m: 1, r: 0.23 },
  forged: { c: 0x85898e, m: 1, r: 0.38, g: 0.08 },
  hot: { c: 0x8d7a6c, m: 0.95, r: 0.42, hot: 1 },
  black: { c: 0x282b2e, m: 0.15, r: 0.46, g: 0.12 },
  carbon: { c: 0x111, m: 0.4, r: 0.3 },
  red: { c: 0xc4101a, m: 0.1, r: 0.36 },
  copper: { c: 0xd98048, m: 1, r: 0.3 },
  rubber: { c: 0x222425, m: 0, r: 0.78 },
  gold: { c: 0xd8a550, m: 1, r: 0.34 },
  nano: { c: 0xdfe3e6, m: 1, r: 0.09 },
  ceramic: { c: 0xeae5da, m: 0, r: 0.45 },
  plate: { c: 0xe0e2e2, m: 1, r: 0.22 },
  graphite: { c: 0x24272a, m: 0.5, r: 0.5 },
  brass: { c: 0xcfa65a, m: 1, r: 0.3 },
  cfrp: { c: 0x1b1d21, m: 0.45, r: 0.3 },
  pcb: { c: 0x1d7a45, m: 0.1, r: 0.45 },
  disc: { c: 0x85888b, m: 0.7, r: 0.42 },
  blue: { c: 0x2a6fb8, m: 0.1, r: 0.4 },
  yellow: { c: 0xe0a010, m: 0.1, r: 0.4 },
  // rocket engine
  liner: { c: 0xc98a5c, m: 1, r: 0.34, hot: 1 },
  bell: { c: 0x67635f, m: 0.88, r: 0.5, g: 0.07 },
  jacket: { c: 0xb4b8bd, m: 1, r: 0.31 },
  inconel: { c: 0x9b948b, m: 1, r: 0.42, g: 0.1 },
  oxide: { c: 0x8794ad, m: 1, r: 0.38, g: 0.1 },
  cobalt: { c: 0x2b4a94, m: 0.2, r: 0.42 },
  white: { c: 0xdfe2e3, m: 0.05, r: 0.45 },
  galv: { c: 0x5c6266, m: 0.7, r: 0.55, g: 0.06 },
  // jet engine
  titan: { c: 0x8f9297, m: 1, r: 0.33 },
  ti_blue: { c: 0x8890a3, m: 1, r: 0.32 },
  nickel: { c: 0xa59b8d, m: 1, r: 0.38 },
  blade: { c: 0xb9bbbd, m: 1, r: 0.27 },
  paint: { c: 0xe9ecee, m: 0.05, r: 0.36 },
  wing: { c: 0xc6cbd0, m: 0.1, r: 0.42 },
  lip: { c: 0xcfd2d6, m: 1, r: 0.2 },
  liner_g: { c: 0x9da1a4, m: 0.1, r: 0.72 },
  tile: { c: 0xb39a78, m: 0.45, r: 0.6 },
  primer: { c: 0x8f9a6c, m: 0.1, r: 0.6 },
  green: { c: 0x1f8a4c, m: 0.3, r: 0.4 },
  orange: { c: 0xe8742a, m: 0.05, r: 0.5 },
};
export const mats = {};
// colour of the piece under the pointer; a page may change it before anything is drawn
export const accent = new THREE.Color(0xd4141c);
export function mat(name, clipped, cool) {
  const k = name + (clipped ? '|c' : '') + (cool ? '|k' : '');
  if (mats[k]) return mats[k];
  const L = LOOK[name] || LOOK.steel,
    m = new THREE.MeshStandardMaterial({ color: L.c, metalness: L.m, roughness: L.r });
  if (clipped) {
    m.clippingPlanes = [clip];
    m.clipShadows = true;
    m.side = THREE.DoubleSide;
  }
  m.onBeforeCompile = (s) => {
    s.uniforms.uCut = uCut;
    s.uniforms.uGlow = uGlow;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float shade;varying float vS;varying vec3 vO;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position;vS=shade;');
    let f = s.fragmentShader.replace(
      '#include <common>',
      '#include <common>\nvarying vec3 vO;varying float vS;uniform float uCut,uGlow;' + NOISE,
    );
    // vertex colour holds baked ambient occlusion: darken ambient strongly, direct light a little
    f = f.replace('#include <color_fragment>', 'float ao=pow(vS,1.5); diffuseColor.rgb*=mix(.32,1.,ao);');
    if (L.g)
      f = f.replace(
        '#include <normal_fragment_maps>',
        `vec3 q=vO*64.;float n0=vn(q)+.5*vn(q*2.3);vec3 gr=vec3(vn(q+vec3(.35,0,0))+.5*vn((q+vec3(.35,0,0))*2.3)-n0,vn(q+vec3(0,.35,0))+.5*vn((q+vec3(0,.35,0))*2.3)-n0,vn(q+vec3(0,0,.35))+.5*vn((q+vec3(0,0,.35))*2.3)-n0);float fd=smoothstep(26.,5.,length(vViewPosition));normal=normalize(normal-gr*${L.g.toFixed(2)}*fd);`,
      );
    if (L.hot)
      f = f.replace(
        '#include <emissivemap_fragment>',
        `float gl=uGlow*${cool ? '.35' : '1.'};totalEmissiveRadiance+=vec3(1.,.13,.015)*pow(gl,2.2)*.6*(.55+.45*ao)+vec3(1.,.3,.04)*pow(gl,5.)*.10;`,
      );
    if (clipped) f = f.replace('#include <dithering_fragment>', 'if(!gl_FrontFacing&&uCut>.5)gl_FragColor=vec4(.50,.045,.05,1.);');
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => k;
  return (mats[k] = m);
}
export const glass = (col, op) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { c: { value: new THREE.Color(col) }, o: { value: op } },
    vertexShader:
      'varying vec3 n,v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-p.xyz;gl_Position=projectionMatrix*p;}',
    fragmentShader:
      'uniform vec3 c;uniform float o;varying vec3 n,v;void main(){float f=1.-abs(dot(normalize(n),normalize(v)));gl_FragColor=vec4(c,(.05+.6*pow(f,2.6))*o);}',
  });
export const mX = glass(0xbfd3dc, 0.42),
  mG = glass(0xcdd6d8, 0.3),
  mFade = glass(0xcdd6d8, 0);
export const hi = new Map();
export const hot = (m) => {
  if (!hi.has(m)) {
    const h = m.clone();
    h.onBeforeCompile = m.onBeforeCompile;
    h.customProgramCacheKey = m.customProgramCacheKey;
    h.clippingPlanes = m.clippingPlanes;
    h.emissive = accent.clone();
    h.emissiveIntensity = 0.42;
    hi.set(m, h);
  }
  return hi.get(m);
};
// the part that has failed, shown while you study a fault. Its glow pulses.
const badOnes = new Map();
export const bad = (m) => {
  if (!badOnes.has(m)) {
    const h = m.clone();
    h.onBeforeCompile = m.onBeforeCompile;
    h.customProgramCacheKey = m.customProgramCacheKey;
    h.clippingPlanes = m.clippingPlanes;
    h.emissive = new THREE.Color(0xff3b1f);
    badOnes.set(m, h);
  }
  return badOnes.get(m);
};
export const pulseBad = (k) => badOnes.forEach((h) => (h.emissiveIntensity = k));

// each clutch and brake has its own actuator ring material: grey when open, red when it is holding
for (const e of 'ABCDEFK') LOOK['elem' + e] = { c: 0x6b7074, m: 0.8, r: 0.35 };
const OPEN = new THREE.Color(0x6b7074),
  HELD = new THREE.Color(0xe01620);
export function elementColour(e, k) {
  for (const key of ['elem' + e, 'elem' + e + '|c']) {
    const m = mats[key];
    if (!m) continue;
    for (const q of [m, hi.get(m)])
      if (q) {
        q.color.lerpColors(OPEN, HELD, k);
        q.metalness = 0.8 - 0.6 * k;
        q.emissive.copy(HELD).multiplyScalar((q === m ? 0.35 : 0.8) * k);
      }
  }
}
