import * as THREE from 'three';
import { rng, clamp } from '../../../../core.js';
import { shader, QUALITY } from '../../../shared.js';
import { FIELD_GLSL } from '../../../field.js';
import { CUT_GLSL, MAP_GLSL } from './mats.js';
import { MAP } from './layout.js';

const Q = clamp(QUALITY.k, 0.4, 1.4);

function quads(attrs, n) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  for (const k in attrs) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(attrs[k]), 4));
  g.instanceCount = n; return g;
}
const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };
function fxMesh(g, m, name, order = 6) { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; o.name = 'forest-fx-' + name; o.userData.noReflect = true; return o; }

const FADE = `${CUT_GLSL}
// Keeps light effects from veiling the player or the lens.
float fVeil(vec3 w){
  float d = distance(w, cameraPosition);
  float k = smoothstep(1.5, 6., d);
  if (uCut.w > 0. && dot(uCut.xyz,uCut.xyz) != 0.) {
    vec3 ax = uCut.xyz-cameraPosition; float L = max(length(ax),1e-3); ax/=L;
    vec3 r = w-cameraPosition; float t = dot(r,ax);
    float c = smoothstep(1., 3.5, length(r-ax*t));
    k *= mix(c, 1., smoothstep(L, L+4., t));
  }
  return k;
}`;

export function makeFx({ F, mapU, pools, glows, flies, fires }) {
  const R = rng(5150), root = new THREE.Group(); root.name = 'forest-vfx'; root.userData.noReflect = true;
  const uCam = { value: new THREE.Vector3() }, uOn = { value: 1 };
  const base = { ...mapU, ...F.uniforms, uCam, uOn };

  // ---------- shadow-casting roof ----------
  const roofG = new THREE.PlaneGeometry(MAP.size + 160, MAP.size + 160).rotateX(-Math.PI / 2).translate(MAP.x0 + MAP.size / 2, 24, MAP.z0 + MAP.size / 2);

  // ---------- god rays ----------
  const A = [], B = [];
  for (const p of pools) {
    const n = Math.max(2, Math.round((2 + p.r * 1.3) * Math.min(1.2, Q)));
    A.push(p.x, p.y, p.z, p.r * 1.25); B.push(R(), 0.55 * (p.k ?? 1), p.top || 15, 0);
    for (let i = 0; i < n; i++) {
      const a = R() * 6.283, d = Math.sqrt(R()) * p.r * 0.85;
      A.push(p.x + Math.cos(a) * d, p.y, p.z + Math.sin(a) * d, (0.25 + R() * 0.6) * Math.max(0.8, p.r * 0.45)); B.push(R(), (0.5 + R() * 0.6) * (p.k ?? 1), (p.top || 15) * (0.85 + R() * 0.25), 1);
    }
  }
  root.add(fxMesh(quads({ aA: A, aB: B }, A.length / 4), shader({
    ...ADD, uniforms: base,
    vertexShader: `${MAP_GLSL}
      attribute vec4 aA; attribute vec4 aB; uniform vec3 uCam;
      varying vec3 vW; varying vec2 vQ; varying vec4 vB; varying float vK;
      void main(){
        vec3 s = fSun(); float t = position.y*.5+.5;
        float len = aB.z/s.y;
        vec3 c = aA.xyz + s*(mix(-1.5, len, t));
        vec3 toC = cameraPosition-c;
        vec3 side = cross(s, toC); float sl = length(side); side = sl>1e-3 ? side/sl : vec3(1,0,0);
        float w = aA.w*mix(1.1,.8,t);
        vW = c + side*position.x*w; vQ = vec2(position.x,t); vB = aB;
        float d = distance(aA.xyz, uCam);
        // shafts seen end-on thin out
        float facing = sl/max(length(toC),1e-3);
        vK = aB.y*(1.-smoothstep(55.,85.,d))*smoothstep(.1,.5,facing)*(.8+.2*sin(uTime*.5+aB.x*30.));
        gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.);
        if (vK <= .001) gl_Position = vec4(2.,2.,2.,1.);
      }`,
    fragmentShader: `${FADE}${FIELD_GLSL}
      uniform float uOn; varying vec3 vW; varying vec2 vQ; varying vec4 vB; varying float vK;
      void main(){
        float x = vQ.x, t = vQ.y;
        float prof = exp(-x*x*3.2)*(1.-smoothstep(.7,1.,abs(x)));
        float st = texture2D(uNoise, vec2(x*.35+vB.x*7., t*.08+uTime*.004)).r;
        float st2 = texture2D(uNoise, vec2(x*.9+vB.x*3., t*.25-uTime*.012)).a;
        float haze = texture2D(uNoise, vW.xz*.06+vec2(vW.y*.05-uTime*.01, uTime*.006)).g;
        float body = prof*mix(.55,1.35,st)*mix(.75,1.2,st2)*mix(.6,1.3,haze);
        float along = smoothstep(0.,.18,t)*(1.-smoothstep(.6,1.,t))*mix(.75,1.25,t);
        float gh = max(fieldH(vW.xz), uWaterY);
        along *= smoothstep(0., 1.6, vW.y-gh);
        vec3 V = normalize(vW-cameraPosition);
        float fw = max(dot(V,uSunDir),0.);
        float phase = .75 + 1.3*fw*fw*fw;
        float dist = distance(vW,cameraPosition);
        float k = body*along*vK*phase*fVeil(vW)*uOn*exp(-dist*uFogDensity*.5);
        vec3 col = mix(vec3(1.,.82,.5), uSunCol/max(max(uSunCol.r,uSunCol.g),.2), .4);
        float amp = clamp(max(uSunCol.r,uSunCol.g)/.65, .45, 1.2);
        gl_FragColor = vec4(hdDim(col*k*.16*amp), 1.);
      }`,
  }), 'rays', 6));

  // ---------- motes inside the rays ----------
  const MA = [], MB = [];
  for (const p of pools) {
    const n = Math.round(14 * p.r * Q * (p.k ?? 1));
    for (let i = 0; i < n; i++) { MA.push(p.x, p.y, p.z, p.r); MB.push(R(), R(), R(), R()); }
  }
  const SPRITE_F = `varying vec2 vQ; varying vec3 vC;
    void main(){ float r = length(vQ); if (r>1.) discard; float core = smoothstep(.35,.0,r), halo = (1.-r)*(1.-r); gl_FragColor = vec4(hdDim(vC*(core*1.6+halo*.35)),1.); }`;
  root.add(fxMesh(quads({ aA: MA, aB: MB }, MA.length / 4), shader({
    ...ADD, uniforms: base,
    vertexShader: `${MAP_GLSL}
      attribute vec4 aA; attribute vec4 aB; uniform vec3 uCam; uniform float uOn; varying vec2 vQ; varying vec3 vC;
      void main(){
        float life = 10.+aB.x*8., tt = uTime/life+aB.y*7., t = fract(tt), cyc = floor(tt);
        float h1 = hdHash(vec2(cyc,aB.z*91.)), h2 = hdHash(vec2(aB.w*57.,cyc));
        float ang = h1*6.283+t*.8, rr = sqrt(h2)*aA.w*.95;
        vec3 s = fSun();
        float hgt = .4+aB.z*7.+ (t-.5)*1.5;
        vec3 c = aA.xyz + vec3(cos(ang)*rr,0.,sin(ang)*rr) + s*(hgt/s.y);
        c += vec3(sin(uTime*.7+aB.x*20.), sin(uTime*.5+aB.y*20.), cos(uTime*.6+aB.w*20.))*.35;
        float d = distance(c,cameraPosition);
        float tw = .5+.5*sin(uTime*(1.5+aB.w*2.)+aB.x*50.);
        float k = smoothstep(0.,.2,t)*(1.-smoothstep(.8,1.,t))*smoothstep(1.,3.,d)*(1.-smoothstep(30.,45.,d))*(.35+.65*tw)*uOn;
        float sz = max(.035+aB.w*.04, d*.004);
        vec4 mv = viewMatrix*vec4(c,1.); mv.xy += position.xy*sz;
        vQ = position.xy; vC = vec3(1.,.85,.55)*k*1.3;
        gl_Position = k>.002 ? projectionMatrix*mv : vec4(2.,2.,2.,1.);
      }`,
    fragmentShader: SPRITE_F,
  }), 'motes', 7));

  // ---------- fireflies ----------
  const FA = [], FB = [];
  for (const f of flies) {
    const n = Math.max(2, Math.round(f.n * Q));
    for (let i = 0; i < n; i++) { FA.push(f.x, f.y, f.z, f.r); FB.push(R(), R(), R(), f.hue ?? 0); }
  }
  root.add(fxMesh(quads({ aA: FA, aB: FB }, FA.length / 4), shader({
    ...ADD, uniforms: base,
    vertexShader: `
      attribute vec4 aA; attribute vec4 aB; uniform float uOn; varying vec2 vQ; varying vec3 vC;
      void main(){
        float p = aB.x*60., sp = .15+aB.y*.2;
        float ang = aB.x*6.283+uTime*sp*(aB.z>.5?1.:-1.), rr = aA.w*(.3+.7*aB.z);
        vec3 c = aA.xyz + vec3(cos(ang)*rr + sin(uTime*.8+p)*.6, .5+aB.y*2.6+sin(uTime*.6+p*1.3)*.5, sin(ang)*rr + cos(uTime*.7+p)*.6);
        float bl = sin(uTime*(1.1+aB.z*1.4)+p); bl = .18+.82*smoothstep(.1,.9,bl);
        float d = distance(c,cameraPosition);
        float k = bl*smoothstep(.8,2.5,d)*(1.-smoothstep(40.,60.,d))*uOn;
        float sz = max(.16, d*.011);
        vec4 mv = viewMatrix*vec4(c,1.); mv.xy += position.xy*sz;
        vQ = position.xy; vC = mix(vec3(.75,1.,.3), vec3(.35,.95,1.), aB.w)*k*2.2;
        gl_Position = k>.002 ? projectionMatrix*mv : vec4(2.,2.,2.,1.);
      }`,
    fragmentShader: SPRITE_F,
  }), 'fireflies', 7));

  // ---------- soft halos around glowing things ----------
  const GA = [], GB = [];
  for (const g of glows) { GA.push(g.x, g.y, g.z, g.r); GB.push(g.c[0] * g.k, g.c[1] * g.k, g.c[2] * g.k, g.flicker || 0); }
  root.add(fxMesh(quads({ aA: GA, aB: GB }, GA.length / 4), shader({
    ...ADD, uniforms: base,
    vertexShader: `${CUT_GLSL}
      attribute vec4 aA; attribute vec4 aB; varying vec2 vQ; varying vec3 vC;
      void main(){
        vec3 c = aA.xyz; float d = distance(c,cameraPosition);
        float pulse = mix(.88+.12*sin(uTime*1.4+c.x*.7+c.z*.5), .8+.12*sin(uTime*9.)+.08*sin(uTime*14.3), aB.w);
        float k = pulse*smoothstep(1.,4.,d)*(1.-smoothstep(50.,75.,d))*fCut(c,.8);
        vec4 mv = viewMatrix*vec4(c,1.); mv.z += min(aA.w*.4, 1.); mv.xy += position.xy*aA.w;
        vQ = position.xy; vC = aB.rgb*k;
        gl_Position = k>.002 ? projectionMatrix*mv : vec4(2.,2.,2.,1.);
      }`,
    fragmentShader: `varying vec2 vQ; varying vec3 vC; void main(){ float r=dot(vQ,vQ); if(r>1.) discard; float f=(1.-r); gl_FragColor=vec4(hdDim(vC*f*f*f),1.); }`,
  }), 'halos', 7));

  // ---------- low drifting mist ----------
  const nM = Math.round(46 * Q), SA = [];
  for (let i = 0; i < nM; i++) SA.push(R(), R(), R(), R());
  root.add(fxMesh(quads({ aA: SA }, nM), shader({
    transparent: true, depthWrite: false, uniforms: base,
    vertexShader: `${MAP_GLSL}${FIELD_GLSL}${FADE}
      attribute vec4 aA; uniform vec3 uCam; uniform float uOn; varying vec2 vQ; varying float vK; varying float vS; varying vec3 vC;
      void main(){
        float S = 70.;
        vec2 w = aA.xy*S + uWind.xy*uTime*(.3+aA.z*.3);
        vec2 xz = uCam.xz + mod(w-uCam.xz+S*.5,S)-S*.5;
        float gy = max(fieldH(xz),uWaterY);
        vec3 c = vec3(xz.x, gy+1.1+aA.w*.8, xz.y);
        float d = distance(xz,uCam.xz);
        vec4 m = fMap(xz);
        vK = m.g*smoothstep(8.,18.,d)*(1.-smoothstep(26.,34.,d))*uOn*(1.-m.r*.5);
        float sz = 4.+aA.z*3.;
        vec4 mv = viewMatrix*vec4(c,1.); mv.xy += position.xy*vec2(sz*1.6, sz*.5);
        vQ = position.xy; vS = aA.w*10.;
        vC = mix(uFogCol, uFogCol+uSunCol*.3, .5);
        gl_Position = vK>.002 ? projectionMatrix*mv : vec4(2.,2.,2.,1.);
      }`,
    fragmentShader: `varying vec2 vQ; varying float vK; varying float vS; varying vec3 vC;
      void main(){ float r=length(vQ); float n=texture2D(uNoise,vQ*vec2(.4,.2)+vS+uTime*.005).r;
        float a=(1.-smoothstep(.2,1.,r+(n-.5)*.6))*(1.-smoothstep(.75,1.,r))*smoothstep(-.9,-.2,vQ.y);
        gl_FragColor=vec4(hdDim(vC), a*vK*.16); }`,
  }), 'mist', 5));

  // ---------- falling leaves ----------
  const nL = Math.round(70 * Q), LA = [];
  for (let i = 0; i < nL; i++) LA.push(R(), R(), R(), R());
  root.add(fxMesh(quads({ aA: LA }, nL), shader({
    side: THREE.DoubleSide, uniforms: base,
    vertexShader: `${MAP_GLSL}${FIELD_GLSL}
      attribute vec4 aA; uniform vec3 uCam; uniform float uOn; varying vec2 vQ; varying vec3 vC; varying vec3 vW;
      void main(){
        float life=9.+aA.x*6., tt=uTime/life+aA.y*9., t=fract(tt), cyc=floor(tt);
        vec2 h = vec2(hdHash(vec2(cyc,aA.z*91.)), hdHash(vec2(aA.w*57.,cyc)));
        float S=36.; vec2 w = h*S*8.+uWind.xy*t*5.;
        vec2 xz = uCam.xz + mod(w-uCam.xz+S*.5,S)-S*.5;
        float ph=aA.z*30.;
        xz += vec2(sin(uTime*1.7+ph),cos(uTime*1.3+ph))*.5;
        vec3 c = vec3(xz.x, max(fieldH(xz),uWaterY)+mix(11.,0.,t), xz.y);
        float d = distance(c,cameraPosition);
        float k = step(.5,fMap(xz).g)*smoothstep(0.,.05,t)*(1.-smoothstep(.95,1.,t))*smoothstep(1.2,2.5,d)*(1.-smoothstep(13.,18.,length(xz-uCam.xz)))*step(.1,uOn);
        float a1=uTime*(2.+aA.w*2.)+ph, a2=uTime*1.3+ph*2.;
        vec3 o = vec3(position.x*.07, 0., position.y*.12)*k;
        o.yz = mat2(cos(a1),sin(a1),-sin(a1),cos(a1))*o.yz; o.xz = mat2(cos(a2),sin(a2),-sin(a2),cos(a2))*o.xz;
        vW=c+o; vQ=position.xy;
        vec3 alb = aA.w<.6 ? vec3(.25,.45,.06) : aA.w<.85 ? vec3(.6,.5,.08) : vec3(.7,.3,.06);
        vC = alb*(uAmbSky*1.2+uSunCol*(.3+.5*abs(sin(a1))));
        gl_Position = k>.01 ? projectionMatrix*viewMatrix*vec4(vW,1.) : vec4(2.,2.,2.,1.);
      }`,
    fragmentShader: `varying vec2 vQ; varying vec3 vC; varying vec3 vW; void main(){ if (abs(vQ.x) > 1.-vQ.y*vQ.y) discard; gl_FragColor=vec4(hdDim(hdFog(vC,vW)),1.); }`,
  }), 'leaves', 0));

  // ---------- campfire ----------
  if (fires.length) {
    const CA = [], CB = [];
    for (const f of fires) {
      for (let i = 0; i < 7; i++) { CA.push(f.x + (R() - 0.5) * 0.4, f.y, f.z + (R() - 0.5) * 0.4, 0.35 + R() * 0.25); CB.push(R(), 0, 0, 0); }
      for (let i = 0; i < 16; i++) { CA.push(f.x, f.y + 0.3, f.z, 0.05); CB.push(R(), 1, R(), R()); }
    }
    root.add(fxMesh(quads({ aA: CA, aB: CB }, CA.length / 4), shader({
      ...ADD, uniforms: base,
      vertexShader: `attribute vec4 aA; attribute vec4 aB; varying vec2 vQ; varying vec2 vS; varying float vK;
        void main(){
          vec3 c=aA.xyz; vQ=position.xy; vS=aB.xy; vK=1.;
          vec4 mv;
          if (aB.y<.5){ vec3 r=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0])+1e-5); float t=position.y*.5+.5; mv=viewMatrix*vec4(c+r*position.x*aA.w+vec3(0.,t*aA.w*2.6,0.),1.); }
          else { float t=fract(uTime*(.4+aB.z*.4)+aB.x); c+=vec3(sin(t*6.+aB.w*9.)*.3+uWind.x*t, t*3., cos(t*5.+aB.z*9.)*.3+uWind.y*t); vK=1.-t; mv=viewMatrix*vec4(c,1.); mv.xy+=position.xy*aA.w; }
          gl_Position = distance(c,cameraPosition)<80. ? projectionMatrix*mv : vec4(2.,2.,2.,1.);
        }`,
      fragmentShader: `varying vec2 vQ; varying vec2 vS; varying float vK;
        void main(){
          if (vS.y>.5){ float r=length(vQ); if(r>1.)discard; gl_FragColor=vec4(hdDim(vec3(3.,1.2,.3)*(1.-r)*vK),1.); return; }
          float t=vQ.y*.5+.5; float n=texture2D(uNoise,vec2(vQ.x*.3+vS.x*5.,t*.4-uTime*.5)).r;
          float x=vQ.x+(n-.5)*.8*t; float w=(1.-t)*.9*smoothstep(0.,.15,t);
          float f=clamp(1.-abs(x)/max(w,1e-3),0.,1.)*(1.-t*.6)+(n-.5)*.5*(1.-t)*step(.01,w);
          float a=smoothstep(.15,.35,f);
          gl_FragColor=vec4(hdDim(mix(vec3(1.6,.45,.08),vec3(2.4,1.5,.5),smoothstep(.4,.8,f))*a*.6),1.);
        }`,
    }), 'fire', 7));
  }

  return {
    object: root, roofG,
    update(cam, on) { uCam.value.copy(cam); uOn.value = on; root.visible = on > 0.001; },
  };
}
