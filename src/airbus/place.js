// Where the engine is: under the wing at the airport, on the runway, or above the clouds. One sky shader draws it all.
import * as THREE from 'three';
export const GROUND = -2.75;

export function createPlace(scene) {
  const u = {
    uH: { value: 0 }, // km
    uS: { value: 0 }, // 1 while parts are studied: a plain backdrop
    uX: { value: 0 }, // metres travelled
    uV: { value: 0 }, // metres moved in this frame, to blur the ground
    uR: { value: 0 }, // 0 parked, 1 on the runway
  };
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(400, 48, 32),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: u,
      vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position+cameraPosition,1.);}',
      fragmentShader: `varying vec3 d;uniform float uH,uS,uX,uV,uR;
float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.y);}
float n2(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n2(p);p=p*2.03+17.3;a*=.5;}return s;}
float line(float x,float w,float s){return smoothstep(w+s,max(0.,w-s),abs(x))*min(1.,w/s*1.5);}
void main(){vec3 v=normalize(d);
  float high=smoothstep(2.,12.,uH);
  vec3 sun=normalize(vec3(-13.,16.,19.));
  vec3 low=mix(vec3(.60,.72,.84),vec3(.50,.68,.88),high),top=mix(vec3(.10,.27,.60),vec3(.012,.055,.24),high);
  float e=max(v.y,0.);
  vec3 c=mix(low,top,1.-exp(-e*mix(3.2,5.,high)));
  float g=max(dot(v,sun),0.);c+=vec3(1.,.86,.62)*(pow(g,8.)*.16+pow(g,400.)*2.);
  float D=2.4-uH; // kilometres up to the clouds
  if(D>0.&&v.y>.008){float t=D*1000./v.y;vec2 p=vec2(cameraPosition.x+v.x*t-uX*4.,v.z*t);
    float n=fb(p/2600.),m=smoothstep(.50,.74,n)*smoothstep(.01,.10,v.y);float sh=fb((p+sun.xz*260.)/2600.);
    c=mix(c,mix(vec3(.62,.67,.74),vec3(1.05,1.03,1.),clamp(.75+(n-sh)*4.,0.,1.)),m*.85);}
  if(v.y<0.){
    float t=(cameraPosition.y+2.75+uH*1000.)/max(1e-4,-v.y);vec2 p=vec2(cameraPosition.x+v.x*t-uX,v.z*t);
    vec2 w=vec2(length(dFdx(p)),length(dFdy(p)));float s=max(w.x,w.y)*.6+1e-4,sx=s+uV*.5;
    float close=exp(-uH*9.);
    // grass near the ground, fields and woods from above
    float far=smoothstep(4.,60.,s);
    vec3 grass=mix(vec3(.10,.155,.045),vec3(.17,.20,.075),mix(fb(p*vec2(.05,.35)/(1.+uV*.4)),.5,smoothstep(1.,12.,s)));
    vec2 q=p/420.+vec2(0.,.35*floor(p.x/1300.));float id=h2(floor(q));
    vec3 field=mix(vec3(.10,.16,.06),mix(vec3(.24,.23,.11),vec3(.06,.10,.045),step(.55,id)),fract(id*7.3));
    field=mix(field,vec3(.045,.075,.035),smoothstep(.55,.62,fb(p/900.)));
    vec3 land=mix(field,grass,close);
    if(uH<.6){
      // apron or runway, centred under the fuselage
      float z=p.y+12.;
      float rough=n2(p*vec2(1.6,5.)/(1.+uV))*.5+fb(p*.13)*.5;
      float cx=line(fract(p.x/7.5+.5)*7.5-3.75,.02,sx)+line(fract(p.y/7.5+.5)*7.5-3.75,.02,s);
      vec3 slab=mix(vec3(.30,.295,.28),vec3(.38,.375,.36),rough);slab=mix(slab,vec3(.13),min(1.,cx)*exp(-s*3.)*.8);
      slab=mix(slab,vec3(.80,.58,.05),line(z,.08,s)); // the yellow line to the gate
      slab*=1.-.25*smoothstep(.62,.8,fb(p*.21+4.));
      vec3 tar=mix(vec3(.085,.087,.09),vec3(.13,.13,.13),rough);
      tar=mix(tar,vec3(.045),.55*exp(-pow((abs(z)-5.)/2.2,2.))); // tyre rubber
      float dash=smoothstep(-sx,sx,fract(p.x/60.)*60.-15.)*smoothstep(sx,-sx,fract(p.x/60.)*60.-51.);dash=mix(dash,.6,smoothstep(8.,40.,sx));
      tar=mix(tar,vec3(.74),line(z,.45,s)*dash+line(abs(z)-28.,.45,s));
      vec3 hard=mix(slab,tar,uR);float wide=mix(110.,30.,uR);
      land=mix(land,hard,smoothstep(wide+s,wide-s,abs(z))*smoothstep(.6,.25,uH));
    }
    float haze=1.-exp(-t/mix(2600.,95000.,smoothstep(.3,5.,uH)));
    c=mix(land*mix(1.25,.85,high),mix(low,vec3(.20,.38,.62),high*.6),haze);
    float U=uH-2.4;
    if(U>0.){float t2=U*1000./-v.y;vec2 o=vec2(cameraPosition.x+v.x*t2-uX*3.,v.z*t2);float s2=max(length(dFdx(o)),length(dFdy(o)));
      float n=fb(o/3400.+fb(o/9000.)*.8),sh=fb((o+sun.xz*420.)/3400.+fb(o/9000.)*.8);
      float m=smoothstep(.40,.64,n);
      vec3 k=mix(vec3(.50,.59,.74),vec3(1.5,1.46,1.4),clamp(.55+(n-sh)*4.5,0.,1.));
      c=mix(c,mix(k,low*1.12,1.-exp(-t2/60000.)),m*.96);}
  }
  // inside the cloud layer
  float in_=exp(-pow((uH-2.4)/.16,2.));c=mix(c,vec3(.80,.84,.89),in_);
  vec3 room=mix(vec3(.055,.066,.080),vec3(.165,.195,.225),smoothstep(-.6,.7,v.y));
  c=mix(c,room,uS);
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
  // only the shadow of the aeroplane; the ground itself is in the sky shader
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: 0.5, transparent: true }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = GROUND;
  shadow.receiveShadow = true;
  shadow.raycast = () => {};
  shadow.renderOrder = -5;
  scene.add(shadow);
  let study = 0;
  return {
    update(dt, E, show, flight) {
      study += ((show ? 0 : 1) - study) * Math.min(1, dt * 6);
      if (study < 0.002) study = 0;
      u.uS.value = study;
      u.uH.value = E.h;
      u.uX.value = E.gone % 156000;
      u.uV.value = Math.min(6, E.v * dt);
      u.uR.value += ((flight ? 1 : 0) - u.uR.value) * Math.min(1, dt * 4);
      shadow.material.opacity = 0.5 * Math.max(0, 1 - E.h * 30) * (1 - study);
      shadow.visible = shadow.material.opacity > 0.01;
    },
  };
}
