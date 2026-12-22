// The flame inside the combustor, and the blur of the fan at speed. Both turn round the engine axis (y).
import * as THREE from 'three';
const lathe = (pts, seg = 128) =>
  new THREE.LatheGeometry(
    pts.map(([r, y]) => new THREE.Vector2(r, y)),
    seg,
  );

export function createFire(parent) {
  const time = { value: 0 },
    lit = { value: 0 },
    blur = { value: 0 };
  const noise = `float h(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
  const flame = new THREE.Mesh(
    lathe([
      [0.43, 2.93],
      [0.385, 2.97],
      [0.383, 3.07],
      [0.415, 3.2],
      [0.48, 3.2],
      [0.512, 3.07],
      [0.51, 2.97],
      [0.465, 2.93],
    ]),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { time, lit },
      vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 p;uniform float time,lit;${noise}
void main(){float a=atan(p.x,p.z),k=clamp((p.y-2.93)/.27,0.,1.);float jet=.5+.5*cos(a*20.);
float q=n(vec3(p.x*26.,p.y*22.-time*9.,p.z*26.))*.65+n(vec3(p.x*60.,p.y*50.-time*17.,p.z*60.))*.35;
float f=smoothstep(.15,.85,q+.35*jet*(1.-k)-.1);
vec3 c=mix(vec3(.25,.45,1.5),vec3(1.9,.75,.18),smoothstep(.02,.35,k+q*.12));c=mix(c,vec3(1.6,.42,.08),smoothstep(.6,1.,k));
gl_FragColor=vec4(c*f*(.35+.65*lit)*step(.02,lit)*min(1.,lit*4.)*.62,1.);}`,
    }),
  );
  flame.raycast = () => {};
  flame.renderOrder = 4;
  flame.visible = false;
  parent.add(flame);

  // what the eye sees of fast blades: a smooth grey disc with faint, slow streaks
  const disc = new THREE.Mesh(
    lathe(
      [
        [0.41, 0.0],
        [0.6, -0.06],
        [0.85, -0.09],
        [1.1, -0.06],
        [1.32, 0.01],
        [1.49, 0.08],
      ],
      160,
    ),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { time, blur },
      vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 p;uniform float time,blur;
void main(){float r=length(p.xz),a=atan(p.x,p.z);
float s=.5+.5*sin(a*22.-time*3.+r*5.)*.5+.25*sin(a*5.+time*1.7);
float up=.5-.5*p.x/r;
vec3 c=mix(vec3(.045,.047,.052),vec3(.17,.175,.185),smoothstep(.4,1.5,r))*(.8+.35*up+.10*s);
gl_FragColor=vec4(c,blur*(.80-.12*s)*smoothstep(1.495,1.47,r)*smoothstep(.40,.46,r));
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
    }),
  );
  disc.raycast = () => {};
  disc.renderOrder = 1;
  disc.visible = false;
  parent.add(disc);
  return {
    update(dt, E, inside, spin) {
      time.value = (time.value + dt) % 600;
      lit.value = E.lit;
      flame.visible = inside && E.lit > 0.03;
      blur.value = Math.min(1, Math.max(0, (E.n1 - 0.12) / 0.4));
      disc.visible = spin && blur.value > 0.01;
    },
  };
}
