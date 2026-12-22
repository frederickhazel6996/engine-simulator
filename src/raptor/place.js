// Where the engine is: a test stand at dusk, then the sky all the way up to space.
import * as THREE from 'three';
export const GROUND = -19;
const rnd = (a = 1) => (Math.random() * 2 - 1) * a;

export function createPlace(scene, mat) {
  const uH = { value: 0 },
    uL = { value: 0 },
    uS = { value: 0 }; // 1 while parts are studied: a lighter backdrop, so black pieces show
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(400, 48, 32),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { uH, uL, uS },
      vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 d;uniform float uH,uL,uS;
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h2(vec2(i,1.)),h2(vec2(i+1.,1.)),f);}
float n2(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return n2(p)*.5+n2(p*2.1)*.27+n2(p*4.3)*.15+n2(p*8.7)*.08;}
void main(){vec3 v=normalize(d);
  float dip=acos(6371./(6371.+uH)), e=asin(clamp(v.y,-1.,1.))+dip;      // angle above the real horizon
  float az=atan(v.z,v.x), space=smoothstep(8.,75.,uH), up=smoothstep(.0,.9,e);
  float west=.5+.5*cos(az-2.5);
  vec3 low=mix(vec3(.10,.085,.14),vec3(.72,.25,.08),west*west), mid=mix(vec3(.028,.042,.095),vec3(.13,.075,.13),west), top=vec3(.006,.011,.035);
  vec3 c=mix(low,mid,smoothstep(0.,.20,e)); c=mix(c,top,smoothstep(.10,.85,e));
  float cl=fb(vec2(az*3.2,e*17.)); c+=(1.-space)*mix(vec3(.025,.018,.032),vec3(.24,.075,.04),west)*smoothstep(.50,.72,cl)*smoothstep(.02,.10,e)*(1.-smoothstep(.22,.5,e));
  // thin blue shell of air once we are high
  vec3 hi=vec3(.0015,.002,.006)+vec3(.10,.30,.95)*exp(-max(e,0.)*26.)*1.1+vec3(1.,.52,.22)*exp(-max(e,0.)*85.)*(.25+west);
  c=mix(c,hi,space);
  vec2 g=vec2(az*120.,e*170.); vec2 id=floor(g); float st=h2(id); vec2 q=fract(g)-.5-vec2(h2(id+3.)-.5,h2(id+7.)-.5)*.6;
  c+=vec3(.9,.95,1.)*step(.972,st)*exp(-dot(q,q)*70.)*(.35+.65*h2(id+9.))*mix(smoothstep(.12,.7,e)*.5,1.2,space);
  // ground
  float hills=.004+.018*n1(az*9.)+.009*n1(az*31.);
  vec3 land=mix(vec3(.010,.010,.014),vec3(.022,.014,.013),west);
  land=mix(land,vec3(.050,.052,.070)+vec3(.05,.045,.05)*exp(e*3.),uS); float far=smoothstep(3.,14.,uH);
  vec2 gp=v.xz/max(.02,-v.y)*(.5+uH*.05); float cont=fb(gp*.8+3.), cw=fb(gp*1.7+9.);
  vec3 sea=mix(vec3(.012,.035,.075),vec3(.075,.075,.055),smoothstep(.47,.55,cont)); sea=mix(sea,vec3(.34,.33,.36),smoothstep(.52,.78,cw)*.8);
  sea=mix(sea,vec3(.12,.25,.55),exp(e*9.)*.65);
  land=mix(land,sea,far);
  float edge=mix(hills,0.,smoothstep(1.,9.,uH)); c=mix(land,c,smoothstep(edge-.0015,edge+.0015,e));
  c+=vec3(1.,.42,.16)*uL*.10*exp(-abs(e)*5.)*(1.-space);
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    }),
  );
  sky.raycast = () => {};
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  scene.add(sky);

  const pad = new THREE.Group();
  scene.add(pad);
  // ground, one texture made here: concrete slabs with stains
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const x = c.getContext('2d');
  x.fillStyle = '#57555a';
  x.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 16000; i++) {
    const v = 80 + Math.random() * 60;
    x.fillStyle = `rgba(${v},${v - 3},${v - 6},.35)`;
    x.fillRect(Math.random() * 1024, Math.random() * 1024, 2 + Math.random() * 3, 2);
  }
  for (let i = 0; i < 60; i++) {
    const X = Math.random() * 1024,
      Y = Math.random() * 1024,
      R = 30 + Math.random() * 110,
      g = x.createRadialGradient(X, Y, 0, X, Y, R);
    g.addColorStop(0, 'rgba(30,28,28,.22)');
    g.addColorStop(1, 'rgba(30,28,28,0)');
    x.fillStyle = g;
    x.fillRect(X - R, Y - R, 2 * R, 2 * R);
  }
  x.strokeStyle = 'rgba(25,24,24,.8)';
  x.lineWidth = 3;
  for (let i = 0; i <= 4; i++) {
    x.beginPath();
    x.moveTo(i * 256, 0);
    x.lineTo(i * 256, 1024);
    x.moveTo(0, i * 256);
    x.lineTo(1024, i * 256);
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(9, 9);
  t.anisotropy = 8;
  t.colorSpace = THREE.SRGBColorSpace;
  const add = (g, m, X, Y, Z, ry = 0, rz = 0) => {
    const o = new THREE.Mesh(g, m);
    o.position.set(X, Y, Z);
    o.rotation.set(0, ry, rz);
    o.castShadow = o.receiveShadow = true;
    o.raycast = () => {};
    pad.add(o);
    return o;
  };
  const conc = new THREE.MeshStandardMaterial({ map: t, roughness: 0.92 }),
    fadeMat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.92, transparent: true });
  fadeMat.onBeforeCompile = (s) => {
    // the slab melts into the dark land before the horizon
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vG;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvG=position.xy;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vG;')
      .replace('#include <map_fragment>', '#include <map_fragment>\nfloat gd=length(vG);diffuseColor.a*=1.-smoothstep(45.,105.,gd);');
  };
  const slab = add(new THREE.CircleGeometry(110, 64), fadeMat, 0, GROUND, 0);
  slab.rotation.x = -Math.PI / 2;
  slab.castShadow = false;
  // flame deflector: a steel ridge that turns the jet to both sides
  const steel = new THREE.MeshStandardMaterial({ color: 0x4a4644, metalness: 0.75, roughness: 0.6 }),
    dark = new THREE.MeshStandardMaterial({ color: 0x2c2d30, metalness: 0.5, roughness: 0.7 });
  const sh = new THREE.Shape();
  sh.moveTo(-5.2, 0);
  sh.quadraticCurveTo(-1.6, 0.25, 0, 2.6);
  sh.quadraticCurveTo(1.6, 0.25, 5.2, 0);
  const ridge = add(
    new THREE.ExtrudeGeometry(sh, { depth: 5, bevelEnabled: false, curveSegments: 24 }).translate(0, 0, -2.5),
    steel,
    0,
    GROUND + 0.02,
    0,
    Math.PI / 2,
  );
  ridge.castShadow = false;
  // legs of the stand
  const H = 6.65 - GROUND,
    leg = mat('galv');
  const shade = (g) => g.setAttribute('shade', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(1), 1));
  const bar = (a, b, w) => {
    const A = new THREE.Vector3(...a),
      B = new THREE.Vector3(...b),
      g = shade(new THREE.BoxGeometry(w, A.distanceTo(B), w)),
      o = add(g, leg, 0, 0, 0);
    o.position.copy(A).add(B).multiplyScalar(0.5);
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize());
  };
  for (const X of [-8.5, 8.5])
    for (const Z of [-3.4, 3.4]) {
      bar([X, GROUND, Z], [X, 7, Z], 0.42);
      add(new THREE.BoxGeometry(1.3, 0.5, 1.3), conc, X, GROUND + 0.25, Z);
    }
  for (const X of [-8.5, 8.5]) {
    bar([X, 6.8, -3.6], [X, 6.8, 3.6], 0.36);
    for (let i = 0; i < 3; i++) {
      const a = GROUND + 0.6 + (i * H) / 3,
        b = a + H / 3 - 0.3;
      bar([X, a, -3.4], [X, b, 3.4], 0.14);
      bar([X, b, -3.4], [X, a, 3.4], 0.14);
      bar([X, b, -3.4], [X, b, 3.4], 0.2);
    }
  }
  for (const Z of [-0.62, 0.62]) for (const X of [-1, 1]) bar([6 * X, 6.8, Z], [8.5 * X, 6.8, Z], 0.3);
  for (const Z of [-3.4, 3.4]) bar([-8.5, 6.8, Z], [8.5, 6.8, Z], 0.36);
  // tanks and light masts in the distance
  const white = new THREE.MeshStandardMaterial({ color: 0xb9bdc2, roughness: 0.5, metalness: 0.2 }),
    bulb = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 4.6, 3.8) });
  for (const [X, Z, r, l] of [
    [-34, -26, 2.6, 13],
    [-34, -33, 2.6, 13],
    [30, -38, 3.4, 11],
  ]) {
    add(new THREE.CapsuleGeometry(r, l, 8, 24), white, X, GROUND + r + 1.4, Z, 0, Math.PI / 2);
    for (const k of [-0.35, 0.35]) add(new THREE.BoxGeometry(0.8, 2.4, r * 1.7), conc, X + k * l, GROUND + 1.2, Z);
  }
  const glare = (() => {
    const q = document.createElement('canvas');
    q.width = q.height = 64;
    const y = q.getContext('2d'),
      g = y.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,244,220,1)');
    g.addColorStop(0.2, 'rgba(255,238,205,.35)');
    g.addColorStop(1, 'rgba(255,230,190,0)');
    y.fillStyle = g;
    y.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(q);
  })();
  for (const [X, Z] of [
    [-19, -17],
    [21, -15],
    [-24, 17],
    [26, 16],
  ]) {
    add(new THREE.CylinderGeometry(0.12, 0.22, 25, 10), dark, X, GROUND + 12.5, Z);
    for (const k of [-0.6, 0, 0.6]) add(new THREE.BoxGeometry(0.42, 0.42, 0.42), bulb, X + k, GROUND + 25, Z).castShadow = false;
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glare, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.7 }),
    );
    s.position.set(X, GROUND + 25, Z);
    s.scale.setScalar(6);
    s.raycast = () => {};
    pad.add(s);
  }

  // steam from the water that protects the deflector, thrown out both ways
  const puffTex = (() => {
    const q = document.createElement('canvas');
    q.width = q.height = 128;
    const y = q.getContext('2d');
    for (let i = 0; i < 46; i++) {
      const a = Math.random() * 6.28,
        r = Math.random() ** 0.7 * 30,
        X = 64 + Math.cos(a) * r,
        Y = 64 + Math.sin(a) * r,
        R = 12 + Math.random() * 18,
        g = y.createRadialGradient(X, Y, 0, X, Y, R);
      g.addColorStop(0, 'rgba(255,255,255,.20)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      y.fillStyle = g;
      y.fillRect(0, 0, 128, 128);
    }
    return new THREE.CanvasTexture(q);
  })();
  const puffs = Array.from({ length: 210 }, () => {
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false, opacity: 0, rotation: Math.random() * 6.28 }),
    );
    s.raycast = () => {};
    s.visible = false;
    s.userData = { life: 0, v: new THREE.Vector3() };
    s.renderOrder = 7;
    pad.add(s);
    return s;
  });
  let next = 0,
    due = 0;
  const grey = new THREE.Color(0.27, 0.265, 0.3),
    fire = new THREE.Color(1.25, 0.62, 0.32);
  return {
    pad,
    update(dt, E, show, outside, cam) {
      uS.value += ((show || outside ? 0 : 1) - uS.value) * Math.min(1, dt * 5);
      uH.value = outside ? E.alt : 0;
      uL.value = show ? E.x : 0;
      pad.visible = !outside;
      sky.visible = true;
      if (outside) return;
      due += (E.x > 0.03 ? 16 + 62 * E.x : 0) * dt;
      while (due > 1) {
        due--;
        const s = puffs[(next = (next + 1) % puffs.length)],
          d = s.userData,
          side = Math.random() < 0.5 ? -1 : 1,
          f = 0.5 + E.x;
        d.life = 1;
        d.secs = 2.4 + Math.random() * 2;
        d.big = 4.2 + Math.random() * 4.6;
        d.v.set(rnd(3.4) * f, 0.7 + Math.random() * 1.8, side * (11 + Math.random() * 9) * f);
        s.position.set(rnd(1.6), GROUND + 0.7 + Math.random() * 0.8, side * (3 + Math.random() * 2));
        s.visible = true;
      }
      for (const s of puffs) {
        const d = s.userData;
        if (!s.visible) continue;
        d.life -= dt / d.secs;
        if (d.life <= 0) {
          s.visible = false;
          continue;
        }
        d.v.multiplyScalar(1 - dt * 1.05);
        d.v.y += dt * 0.7;
        s.position.addScaledVector(d.v, dt);
        s.material.rotation += dt * 0.15;
        s.scale.setScalar(1.6 + d.big * (1 - d.life) ** 0.6 * 1.5);
        s.material.opacity =
          0.55 * Math.min(1, (1 - d.life) * 9) * d.life ** 0.9 * Math.min(1, Math.max(0, (s.position.distanceTo(cam.position) - 9) / 12));
        const near = Math.exp(-Math.hypot(s.position.x, s.position.z) / 8) * E.x * (show ? 1 : 0);
        s.material.color.lerpColors(grey, fire, Math.min(1, near * 1.5));
      }
    },
  };
}
