// The exhaust: light marched through a jet, with shock diamonds at sea level and a wide, faint fan in space.
import * as THREE from 'three';

const NOISE = `float h(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}`;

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
  };
  const jet = new THREE.Mesh(
    new THREE.CylinderGeometry(1, 1, 1, 40, 1).translate(0, -0.5, 0),
    new THREE.ShaderMaterial({
      uniforms: u,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader:
        'varying vec3 vP;uniform float uR,uH;void main(){vP=position*vec3(uR,uH,uR);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 vP;uniform vec3 uCam;uniform float uT,uX,uE,uA,uR,uH;${NOISE}
vec3 glow(vec3 p){
  float s=-p.y/1.3, r=length(p.xz)/1.3;
  float sea=1.-smoothstep(.0,.42,uE);
  float sep=1.-smoothstep(.10,.34,uX);                       // low pressure at sea level: the jet breaks away from the bell
  float n=vn(vec3(p.x*1.5,p.y*.55+uT*15.,p.z*1.5))-.5, n2=vn(vec3(p.x*3.7,p.y*1.3+uT*29.,p.z*3.7))-.5;
  float rough=(n*1.1+n2*.55)*(.05+.045*s)*(.35+.65*sea)*(1.+3.*sep*sea);
  float fan=uE*uE*7.5;
  float edge=1.-.11*sea*exp(-pow((s-1.15)/.8,2.))+.028*s*sea+fan*(1.-exp(-s*.42))*1.15-.35*sep*sea;
  edge*=.98; float q=(r+rough)/max(edge,.05);
  float thin=1./(1.+fan*1.9*(1.-exp(-s*.5)));                   // spreads out, so it dims
  float body=exp(-q*q*2.3)*(1.-smoothstep(.9,1.25,q));
  float rim=exp(-pow((q-.93)/(.13+.02*s),2.));                 // burns where it meets the air
  float L=2.65*sqrt(uX+.08), w=s/L, k=fract(w), id=floor(w);
  float fade=exp(-s*.15)*sea*(1.-sep);
  float cone=abs(q-abs(2.*k-1.)*.92);
  float x=exp(-pow(cone/.10,2.))*.55*fade*step(q,1.);
  float dk=(k-.5)*L; float disk=exp(-dk*dk*34.)*exp(-q*q*16.)+exp(-dk*max(dk,0.)*5.)*step(0.,dk)*exp(-q*q*20.)*.55;
  disk*=fade*2.1;
  float gone=exp(-s*mix(.085,.16,uE))*(1.-smoothstep(uH/1.3*.72,uH/1.3*.99,s));
  vec3 c=vec3(.26,.30,1.)*body*mix(.40,.72,uE)+vec3(.72,.38,.95)*body*exp(-q*q*4.)*.32*sea;
  c+=vec3(1.,.40,.14)*rim*(.10+.50*smoothstep(0.,5.,s))*sea*(1.+.9*n2);
  c+=vec3(1.,.50,.20)*body*smoothstep(3.,11.,s)*.62*sea;
  c+=vec3(1.,.62,.45)*x*1.3+vec3(1.,.80,.62)*disk*1.7;
  c+=vec3(1.,.55,.22)*sep*sea*body*1.3;
  c*=gone*thin*(1.+.25*n)*smoothstep(0.,.12,uX)*(.45+.55*uX);
  // methane left in the pipes burns with a lazy orange flame
  float w2=(r+n*.9*(.25+s*.12))/(.75+.04*s-.05*s*s*.3); c+=vec3(1.,.42,.10)*uA*sea*exp(-w2*w2*2.6)*smoothstep(.36,.62,vn(vec3(p.x*1.3,p.y*.8+uT*5.,p.z*1.3))+.18)*exp(-s*.42)*1.5;
  return c;
}
void main(){
  vec3 o=uCam, d=normalize(vP-uCam);
  float a=dot(d.xz,d.xz),b=dot(o.xz,d.xz),c=dot(o.xz,o.xz)-uR*uR,D=b*b-a*c; if(D<0.)discard; D=sqrt(D);
  float t0=(-b-D)/a,t1=(-b+D)/a; float y0=(0.-o.y)/d.y,y1=(-uH-o.y)/d.y;
  t0=max(max(t0,min(y0,y1)),0.); t1=min(t1,max(y0,y1)); if(t1<=t0)discard;
  float n=mix(44.,30.,uE), ds=(t1-t0)/n, j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233))+uT*7.)*43758.5453);
  vec3 sum=vec3(0.); for(float i=0.;i<n;i++) sum+=glow(o+d*(t0+(i+j)*ds))*ds;
  sum=1.-exp(-sum*mix(.52,.40,uE)); gl_FragColor=vec4(sum,1.);
  #include <colorspace_fragment>
}`,
    }),
  );
  jet.frustumCulled = false;
  jet.raycast = () => {};
  jet.renderOrder = 6;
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
  const light = new THREE.PointLight(0xffa070, 0, 60, 1.6),
    inner = new THREE.PointLight(0xb9a4ff, 0, 9, 1.6);
  light.position.set(0, -5, 0);
  inner.position.set(0, -0.9, 0);
  parent.add(light, inner);
  const inv = new THREE.Matrix4(),
    v = new THREE.Vector3();
  return {
    light,
    update(dt, E, cam, show, cutaway) {
      u.uT.value = (u.uT.value + dt) % 600;
      const x = E.x,
        s = E.spread;
      u.uX.value = x;
      u.uE.value += (s - u.uE.value) * Math.min(1, dt * 5);
      u.uA.value = E.state === 'stopping' || E.after ? E.after : 0;
      const e = u.uE.value,
        sea = Math.max(0, 1 - e / 0.42);
      u.uR.value = 3.2 + 26 * e * e;
      u.uH.value = 13.4 + 22 * e * (1 - 0.0 * sea);
      jet.scale.set(u.uR.value, u.uH.value, u.uR.value);
      const lit = x > 0.015 || u.uA.value > 0.01;
      jet.visible = show && lit;
      core.visible = lit && x > 0.015 && (show || cutaway);
      const flick = 1 + 0.1 * Math.sin(u.uT.value * 71) + 0.08 * Math.sin(u.uT.value * 113);
      light.intensity = (show ? 1 : 0) * (520 * x * (0.25 + 0.75 * sea) + 60 * u.uA.value) * flick;
      u.uK.value = cutaway ? 0.38 : 1;
      inner.intensity = (show ? 1 : 0) * (cutaway ? 2.5 : 26) * x * flick;
      burnO.material.opacity = 0.55 * E.pbO * flick;
      burnF.material.opacity = 0.6 * E.pbF * flick;
      burnO.visible = burnF.visible = cutaway && E.pbO + E.pbF > 0.02;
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
