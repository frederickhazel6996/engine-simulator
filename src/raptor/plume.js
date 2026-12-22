// The exhaust. The shock pattern is not drawn by hand: flame/jet.c solves the flow of a jet leaving this bell for eight
// ratios of exhaust pressure to air pressure, and the result is a small 3D texture that is marched through here.
// Above about 15 km the air no longer shapes the jet, and a wide, faint fan takes over.
import * as THREE from 'three';
import jetFile from '../assets/jet.bin?url';
import { unzipped } from '../bench/pack.js';
import { GROUND } from './place.js';

const RE = 1.3, // nozzle exit radius in scene units
  RIDGE = GROUND + 2.6; // top of the flame deflector
const NOISE = `float h(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float dither(float t){return fract(52.9829189*fract(dot(gl_FragCoord.xy+5.588238*floor(mod(t*60.,64.)),vec2(.06711056,.00583715))));}`;
// colour is added, and the brightest gas also hides what is behind it
const FIRE = {
  transparent: true,
  depthWrite: false,
  blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
  premultipliedAlpha: true,
};

export function createPlume(parent) {
  const u = {
    uT: { value: 0 },
    uX: { value: 0 }, // chamber pressure, share of full
    uE: { value: 0 }, // spread, 0 pad to 1 space
    uA: { value: 0 }, // unburnt methane after cutoff
    uR: { value: 3 },
    uH: { value: 14 },
    uK: { value: 1 }, // dimmer when we look inside
    uCam: { value: new THREE.Vector3() },
    uJet: { value: null },
    uW: { value: 0 }, // which pressure ratio
    uLen: { value: 26 }, // what the texture covers, in exit radii
    uWide: { value: 2.3 },
  };
  let jets = null;
  unzipped(jetFile).then((raw) => {
    const n = new DataView(raw.buffer, raw.byteOffset).getUint32(0, true);
    jets = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + n)));
    const t = new THREE.Data3DTexture(raw.slice(4 + n), ...jets.size);
    t.format = THREE.RGBAFormat;
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    u.uJet.value = t;
  });
  const jet = new THREE.Mesh(
    new THREE.CylinderGeometry(1, 1, 1, 40, 1).translate(0, -0.5, 0),
    new THREE.ShaderMaterial({
      uniforms: u,
      ...FIRE,
      vertexShader:
        'varying vec3 vP;uniform float uR,uH;void main(){vP=position*vec3(uR,uH,uR);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `precision highp sampler3D;varying vec3 vP;uniform vec3 uCam;uniform sampler3D uJet;uniform float uT,uX,uE,uA,uR,uH,uW,uLen,uWide;${NOISE}
vec3 glow(vec3 p){
  float s=-p.y/${RE}, r=length(p.xz)/${RE};
  float sep=1.-smoothstep(.10,.34,uX);                    // low pressure at sea level: the jet breaks away from the bell
  float far=smoothstep(.16,.40,uE), sea=1.-smoothstep(.0,.2,uE);
  vec3 c=vec3(0.);
  // turbulence rides along with the gas: fine and quick at the lip, large and slow further down
  float n1=vn(vec3(p.x*1.25,p.y*.42+uT*13.,p.z*1.25))-.5, n2=vn(vec3(p.x*3.1,p.y*.95+uT*27.,p.z*3.1))-.5, n3=vn(vec3(p.x*7.5,p.y*1.6+uT*52.,p.z*7.5))-.5;
  float grow=min(s*.055,.75);
  if(far<1.){
    float q=r/(1.-.30*sep), edge=smoothstep(.45,1.05,q);
    q+=(n1*1.25*grow+n2*(.03+.85*grow)+n3*(.03+.42*grow))*edge*(1.+2.*sep);
    float sn=(s+n1*.10*s*.12)/uLen;
    vec4 f=texture(uJet,vec3(min(sn,.995),abs(q)/uWide,uW));
    float T=f.r*2.2+.3, P=exp(f.g*8.-4.), Z=f.b, film=f.a*.5;
    float dens=P/max(T,.5), core=smoothstep(.62,.98,Z);
    float hot=min(exp(17.*(1.-1./clamp(T,.6,1.85))),13.+5.*n2);          // light rises steeply with heat, which is why shocks shine
    float heat=smoothstep(.98,1.30,T);
    vec3 gas=mix(vec3(.46,.36,1.),vec3(1.,.74,.86),heat);
    c+=gas*dens*core*(.42+.42*hot)*(1.+.5*n1+.7*n2+.5*n3);
    // where the exhaust meets air, leftover methane and hydrogen burn again
    float mixd=4.*Z*(1.-Z), age=smoothstep(.0,7.,s);
    c+=mix(vec3(1.,.28,.42),vec3(1.,.34,.13),age)*mixd*(.10+.34*age)*max(0.,1.+2.8*n2+2.4*n3)*(.45+.55*sea);
    c+=vec3(1.,.43,.14)*film*max(0.,.85+2.2*n2+1.4*n3)*(.3+.7*sea);    // the cool, methane-rich film along the wall burns orange
    float deep=smoothstep(5.,18.,s); c+=vec3(1.,.60,.52)*Z*deep*.55*sea*max(0.,1.+1.6*n1+1.8*n2+1.2*n3);
    c+=vec3(1.,.42,.12)*sep*sea*Z*(1.1+1.6*n2);
    c+=vec3(.80,.46,.85)*.034*exp(-max(r-1.,0.)*1.9)*sea*smoothstep(0.,3.,s)*(1.-smoothstep(.55,.98,length(p.xz)/uR));
    c*=(1.-far)*smoothstep(0.,.10,uX)*(.45+.55*uX)*(1.-smoothstep(.70,.98,length(p.xz)/uR));
  }
  if(far>0.){                                              // almost no air: opens out and fades
    float fan=uE*uE*7.5, ed=1.+fan*(1.-exp(-s*.42))*1.15, q=(r+(n1*.6+n2*.3)*.03*s)/ed;
    float thin=1./(1.+fan*1.9*(1.-exp(-s*.5)));
    float body=exp(-q*q*5.)+.35*exp(-q*q*26.);
    vec3 v=mix(vec3(.34,.42,1.),vec3(.95,.80,.92),exp(-s*.55)*.6)*body*.66;
    v+=vec3(1.,.66,.45)*exp(-pow((q-.62)/.24,2.))*.05;     // the film again, now thin and pale
    c+=v*thin*exp(-s*.13)*far*(1.+.3*n1)*smoothstep(0.,.12,uX)*(.45+.55*uX);
  }
  // methane left in the pipes burns with a lazy orange flame
  if(uA>.001&&sea>0.){ float l1=vn(vec3(p.x*1.1,p.y*.7+uT*4.2,p.z*1.1)), l2=vn(vec3(p.x*2.9,p.y*1.6+uT*8.,p.z*2.9));
    float w=(r+(l1-.5)*(.5+s*.22))/(.72+.05*s); c+=mix(vec3(1.,.30,.05),vec3(1.,.62,.22),l2)*uA*sea*exp(-w*w*2.8)*smoothstep(.30,.62,l1*.65+l2*.45)*exp(-s*.34)*3.; }
  return c*(1.-smoothstep(uH/${RE}*.90,uH/${RE},s));
}
void main(){
  vec3 o=uCam, d=normalize(vP-uCam);
  float a=dot(d.xz,d.xz),b=dot(o.xz,d.xz),c=dot(o.xz,o.xz)-uR*uR,D=b*b-a*c; if(D<0.)discard; D=sqrt(D);
  float t0=(-b-D)/a,t1=(-b+D)/a; float y0=(0.-o.y)/d.y,y1=(-uH-o.y)/d.y;
  t0=max(max(t0,min(y0,y1)),0.); t1=min(t1,max(y0,y1)); if(t1<=t0)discard;
  float n=mix(46.,32.,smoothstep(.16,.40,uE)), ds=(t1-t0)/n, j=dither(uT);
  vec3 sum=vec3(0.); for(float i=0.;i<n;i++) sum+=glow(o+d*(t0+(i+j)*ds))*ds;
  sum=1.-exp(-sum*.52); float l=max(sum.r,max(sum.g,sum.b)); gl_FragColor=vec4(sum,l*l*.97);
  #include <colorspace_fragment>
}`,
    }),
  );
  jet.frustumCulled = false;
  jet.raycast = () => {};
  jet.renderOrder = 6;
  // the jet hits the deflector and tears along the ground to both sides
  const S = new THREE.Vector3(9, 7, 44),
    splashCam = { value: new THREE.Vector3() },
    splash = new THREE.Mesh(
      new THREE.BoxGeometry(S.x, S.y, S.z).translate(0, GROUND + S.y / 2, 0),
      new THREE.ShaderMaterial({
        uniforms: { uT: u.uT, uX: u.uX, uAt: splashCam },
        ...FIRE,
        vertexShader: 'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec3 vP;uniform vec3 uAt;uniform float uT,uX;${NOISE}
vec3 fire(vec3 p){
  float z=abs(p.z), k=max(0.,1.-z/5.2), lie=${GROUND.toFixed(1)}+2.6*k*k*k*.75+.65*k, y=p.y-lie;
  float n1=vn(vec3(p.x*.55,p.y*.7,z*.32-uT*7.))-.5, n2=vn(vec3(p.x*1.4,p.y*1.6,z*.8-uT*15.))-.5, n3=vn(vec3(p.x*3.3,p.y*3.6,z*1.9-uT*27.))-.5;
  float th=.75+.085*z+n1*(.5+.13*z), wd=1.55+.20*z+n1*1.6;
  float e=exp(-pow(max(y,0.)/max(th,.2),2.)*1.7)*exp(-pow(p.x/max(wd,.5),2.)*1.8)*smoothstep(-.7,-.1,y);
  e*=max(0.,1.+2.2*n2+1.5*n3-.045*z)*exp(-z*.105)*(1.-smoothstep(15.,21.,z));
  float white=exp(-z*.42);
  return (vec3(1.,.36,.11)*.62+vec3(.9,.62,.62)*white*.75)*e;
}
void main(){
  vec3 o=uAt,d=normalize(vP-uAt), lo=vec3(${-S.x / 2}.,${GROUND.toFixed(1)},${(-S.z / 2).toFixed(1)}), hi=vec3(${S.x / 2}.,${(GROUND + S.y).toFixed(1)},${(S.z / 2).toFixed(1)});
  vec3 a=(lo-o)/d,b=(hi-o)/d,m=min(a,b),M=max(a,b); float t0=max(max(m.x,max(m.y,m.z)),0.),t1=min(M.x,min(M.y,M.z)); if(t1<=t0)discard;
  t1=min(t1,t0+26.); float n=40.,ds=(t1-t0)/n,j=dither(uT); vec3 s=vec3(0.); for(float i=0.;i<n;i++) s+=fire(o+d*(t0+(i+j)*ds))*ds;
  s=1.-exp(-s*.62*smoothstep(.05,.3,uX)*(.35+.65*uX)); float l=max(s.r,s.g); gl_FragColor=vec4(s,l*l*.8);
  #include <colorspace_fragment>
}`.replaceAll('.5.,', '.5,'),
      }),
    );
  splash.raycast = () => {};
  splash.renderOrder = 6;
  // hot gas inside the chamber and bell
  const prof = [
      [0.001, 4.1],
      [0.33, 4.1],
      [0.33, 3.76],
      [0.27, 3.52],
      [0.2, 3.3],
      [0.3, 3.1],
      [0.56, 2.6],
      [0.82, 1.9],
      [1.03, 1.2],
      [1.18, 0.55],
      [1.27, 0],
    ].map(([r, y]) => new THREE.Vector2(r, y)),
    core = new THREE.Mesh(
      new THREE.LatheGeometry(prof, 64),
      new THREE.ShaderMaterial({
        uniforms: u,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        vertexShader:
          'varying vec3 p,n,v;void main(){p=position;vec4 q=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-q.xyz;gl_Position=projectionMatrix*q;}',
        fragmentShader: `varying vec3 p,n,v;uniform float uT,uX,uK;${NOISE}
void main(){float f=abs(dot(normalize(n),normalize(v)));float hot=smoothstep(1.2,3.3,p.y);float w=.8+.4*vn(vec3(p.xz*4.,p.y*2.+uT*22.));
vec3 c=mix(vec3(.36,.36,1.),vec3(1.,.62,.40),hot)*mix(.14,.62,hot)*(.35+.65*f)*w*smoothstep(0.,.25,uX)*(.5+.5*uX)*uK;gl_FragColor=vec4(1.-exp(-c),1.);
#include <colorspace_fragment>
}`,
      }),
    );
  core.raycast = () => {};
  core.renderOrder = 5;
  // small flames in the preburners, seen through glass or the cut
  const flame = (geo, x, y, z) => {
      const m = new THREE.Mesh(
        geo,
        new THREE.MeshBasicMaterial({
          color: 0xff8a3c,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
        }),
      );
      m.position.set(x, y, z);
      m.raycast = () => {};
      m.renderOrder = 5;
      parent.add(m);
      return m;
    },
    burnO = flame(new THREE.TorusGeometry(0.29, 0.1, 12, 48).rotateX(Math.PI / 2).scale(1, 1.3, 1), 0, 5.13, 0),
    burnF = flame(new THREE.SphereGeometry(0.17, 24, 16).scale(1, 1.5, 1), 1.35, 4.97, -0.92);
  parent.add(jet, core);
  const light = new THREE.PointLight(0xd9b4ff, 0, 60, 1.6),
    low = new THREE.PointLight(0xff8a48, 0, 70, 1.5),
    inner = new THREE.PointLight(0xb9a4ff, 0, 9, 1.6);
  light.position.set(0, -5, 0);
  low.position.set(0, RIDGE + 2.5, 0);
  inner.position.set(0, -0.9, 0);
  parent.add(light, low, inner);
  const inv = new THREE.Matrix4(),
    v = new THREE.Vector3(),
    mix = (a, k) => a[Math.floor(k)] + (a[Math.min(a.length - 1, Math.floor(k) + 1)] - a[Math.floor(k)]) * (k % 1);
  return {
    light,
    splash, // stays with the ground, so the stage puts it in the scene
    update(dt, E, cam, show, cutaway, flying) {
      u.uT.value = (u.uT.value + dt) % 600;
      const x = E.x,
        s = E.spread;
      u.uX.value = x;
      u.uE.value += (s - u.uE.value) * Math.min(1, dt * 5);
      u.uA.value = E.state === 'stopping' || E.after ? E.after : 0;
      const e = u.uE.value,
        sea = Math.max(0, 1 - e / 0.42);
      if (jets) {
        const R = jets.ratio,
          p = Math.min(R.at(-1), Math.max(R[0], E.exit / Math.max(E.air, 1e-3)));
        let i = 0;
        while (i < R.length - 2 && p > R[i + 1]) i++;
        const k = i + Math.log(p / R[i]) / Math.log(R[i + 1] / R[i]);
        u.uW.value = (k + 0.5) / R.length;
        u.uLen.value = mix(jets.first, k) * jets.cells;
        u.uWide.value = mix(jets.wide, k);
      }
      u.uR.value = Math.max(u.uWide.value * RE * 1.02, 3.0 + 26 * e * e);
      u.uH.value = flying ? 26 + 12 * e : -RIDGE + 0.5;
      jet.scale.set(u.uR.value, u.uH.value, u.uR.value);
      const lit = x > 0.015 || u.uA.value > 0.01;
      jet.visible = show && lit && !!jets;
      splash.visible = show && x > 0.05 && !flying;
      core.visible = lit && x > 0.015 && (show || cutaway);
      const flick = 1 + 0.1 * Math.sin(u.uT.value * 71) + 0.08 * Math.sin(u.uT.value * 113);
      light.intensity = (show ? 1 : 0) * (520 * x * (0.25 + 0.75 * sea) + 60 * u.uA.value) * flick;
      low.intensity = splash.visible ? 900 * x * flick : 0;
      u.uK.value = cutaway ? 0.38 : 1;
      inner.intensity = (show ? 1 : 0) * (cutaway ? 2.5 : 26) * x * flick;
      burnO.material.opacity = 0.55 * E.pbO * flick;
      burnF.material.opacity = 0.6 * E.pbF * flick;
      burnO.visible = burnF.visible = cutaway && E.pbO + E.pbF > 0.02;
      splashCam.value.copy(cam.position);
      splash.material.side =
        Math.abs(cam.position.x) < S.x / 2 + 0.3 && cam.position.y < GROUND + S.y + 0.3 && Math.abs(cam.position.z) < S.z / 2 + 0.3
          ? THREE.BackSide
          : THREE.FrontSide;
      if (jet.visible) {
        jet.updateWorldMatrix(true, false);
        inv.copy(jet.parent.matrixWorld).invert();
        u.uCam.value.copy(cam.position).applyMatrix4(inv);
        v.copy(u.uCam.value);
        const inside = v.y < 0.3 && v.y > -u.uH.value - 0.3 && Math.hypot(v.x, v.z) < u.uR.value * 1.04;
        jet.material.side = inside ? THREE.BackSide : THREE.FrontSide;
      }
    },
  };
}
