import * as THREE from 'three';
import { rng, clamp } from '../../../../core.js';
import { shader, QUALITY } from '../../../shared.js';
import { FIELD_GLSL } from '../../../field.js';
import { CUT_GLSL, MAP_GLSL } from './mats.js';
import { MAP } from './layout.js';

const Q = clamp(QUALITY.k, 0.4, 1.4);
const OFF = 'vec4(2.,2.,2.,1.)';

function quads(attrs) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  let n = 0;
  for (const k in attrs) { g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(attrs[k].length ? attrs[k] : [0, 0, 0, 0]), 4)); n = attrs[k].length / 4; }
  g.instanceCount = n; return g;
}
const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true };
function fxMesh(g, m, name, order = 6) { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; o.name = 'forest-fx-' + name; o.userData.noReflect = true; return o; }

const VEIL = `
// Keeps light effects from veiling the player or the lens.
float fVeil(vec3 w){
  float d = distance(w, cameraPosition);
  float k = smoothstep(1.2, 5., d);
  if (uCut.w > 0. && dot(uCut.xyz,uCut.xyz) != 0.) {
    vec3 ax = uCut.xyz-cameraPosition; float L = max(length(ax),1e-3); ax/=L;
    vec3 r = w-cameraPosition; float t = dot(r,ax);
    float c = smoothstep(.8, 3.2, length(r-ax*t));
    k *= mix(c, 1., smoothstep(L-.5, L+3., t));
  }
  return k;
}`;
const RAYCOL = `vec3 fRayCol(){ vec3 s = fSunC(); return mix(vec3(1.,.8,.48), s/max(max(s.r,s.g),.2), .35); }`;

export function makeFx({ F, U2, pools, glows, flies, fires, smoke, dappled }) {
  const R = rng(5150), root = new THREE.Group(); root.name = 'forest-vfx'; root.userData.noReflect = true;
  const uOn = { value: 1 };
  const base = { ...U2, ...F.uniforms, uOn };
  const add = (attrs, name, vs, fs, o = {}, order = 6) => { const m = fxMesh(quads(attrs), shader({ ...ADD, ...o, uniforms: base, vertexShader: `${MAP_GLSL}${FIELD_GLSL}uniform float uOn; attribute vec4 aA; attribute vec4 aB;\n${vs}`, fragmentShader: `${MAP_GLSL}uniform float uOn;\n${fs}` }), name, order); root.add(m); return m; };
  const seeds = (n) => Array.from({ length: n * 4 }, () => R());

  const roofG = new THREE.PlaneGeometry(MAP.size + 160, MAP.size + 160).rotateX(-Math.PI / 2).translate(MAP.x0 + MAP.size / 2, 30, MAP.z0 + MAP.size / 2);

  // ---------- god rays: each is a soft cylinder integrated along the view ray ----------
  const A = [], B = [];
  for (const p of pools) {
    const k = (p.k ?? 1) * 0.85, top = p.top || 14;
    A.push(p.x, p.y, p.z, p.r * 1.15); B.push(R(), 0.5 * k, top, 0);
    const n = Math.max(2, Math.round((2 + p.r * 1.6) * Math.min(1.2, Q)));
    for (let i = 0; i < n; i++) {
      const a = R() * 6.283, d = Math.sqrt(R()) * p.r * 0.9;
      A.push(p.x + Math.cos(a) * d, p.y, p.z + Math.sin(a) * d, (0.22 + R() * R() * 0.9) * clamp(p.r * 0.5, 0.8, 1.6)); B.push(R(), (0.55 + R() * 0.7) * k, top * (0.85 + R() * 0.3), 1);
    }
  }
  add({ aA: A, aB: B }, 'rays', `
    varying vec3 vW; varying vec4 vA; varying vec4 vB; varying float vK;
    void main(){
      vec3 s = fSun(); float t = position.y*.5+.5;
      float len = aB.z/s.y;
      vec3 c = aA.xyz + s*mix(-2., len, t);
      vec3 toC = cameraPosition-c; float dl = length(toC);
      vec3 side = cross(s, toC); float sl = length(side); side = sl>1e-3 ? side/sl : vec3(1,0,0);
      float w = aA.w*1.5 + .3;
      // pull the card toward the camera so it covers the near half of the volume
      vec3 fwd = normalize(cross(side, s));
      vW = c + side*position.x*w + fwd*min(aA.w, max(dl-1.,0.)*.5);
      vA = aA; vB = aB;
      float d = distance(aA.xyz, uFCam);
      vK = aB.y*(1.-smoothstep(60.,90.,d))*(.82+.18*sin(uTime*.45+aB.x*30.))*uOn;
      gl_Position = vK>.001 ? projectionMatrix*viewMatrix*vec4(vW,1.) : ${OFF};
    }`, `${FIELD_GLSL}${VEIL}${RAYCOL}
    varying vec3 vW; varying vec4 vA; varying vec4 vB; varying float vK;
    void main(){
      vec3 s = fSun(), ro = cameraPosition, rd = normalize(vW-ro);
      // closest approach between the view ray and the shaft axis
      vec3 w0 = ro-vA.xyz; float b = dot(rd,s), dd = dot(rd,w0), e = dot(s,w0), den = max(1.-b*b, 1e-3);
      float tr = max((b*e-dd)/den, 0.), ta = e+b*tr;
      vec3 P = ro+rd*tr, C = vA.xyz+s*ta;
      float r = vA.w*mix(1.1,.75,clamp(ta*s.y/vB.z,0.,1.));
      float q = length(P-C)/r;
      if (q >= 1.3) discard;
      float prof = exp(-q*q*2.6)*(1.-smoothstep(.9,1.3,q));
      float t = ta*s.y/vB.z;
      // cross-section coordinates fixed in the world give parallax between streaks
      vec3 u1 = normalize(cross(s, vec3(0.,0.,1.))+1e-4), u2 = cross(s,u1);
      vec2 cs = vec2(dot(P-C,u1), dot(P-C,u2))/r;
      float st = textureLod(uNoise, cs*.22+vB.x*7.+vec2(uTime*.004,0.), 0.).r;
      float st2 = textureLod(uNoise, cs*.6+vB.x*3., 0.).a;
      float haze = textureLod(uNoise, P.xz*.05+vec2(P.y*.06-uTime*.012, uTime*.008), 0.).g;
      float body = prof*mix(.45,1.4,st)*mix(.7,1.25,st2)*mix(.55,1.35,haze);
      float along = smoothstep(-.1,.12,t)*(1.-smoothstep(.55,1.,t))*mix(.7,1.3,clamp(t,0.,1.));
      along *= smoothstep(-.2, 1.8, P.y-max(fieldH(P.xz),uWaterY));
      float fw = max(dot(rd,s),0.);
      float phase = .8 + 1.4*fw*fw*fw;
      float chord = mix(.75, 1.5, 1.-sqrt(den))*smoothstep(.02,.2,den);
      float k = body*along*vK*phase*chord*fVeil(P)*exp(-tr*uFogDensity*.4);
      vec3 col = mix(fRayCol(), fRayCol()*vec3(.85,1.,.8), smoothstep(.3,1.,q)*.5);
      gl_FragColor = vec4(hdDim(col*k*(vB.w>.5?.2:.13)), 1.);
    }`);

  // ---------- pools of light on the ground ----------
  {
    const pos = [], uv = [], kk = [], idx = [];
    for (const p of pools) {
      if (p.y <= F.waterY + 0.05) continue;
      const n = 8, ext = p.r * 1.7, b = pos.length / 3, sd = R();
      for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
        const u = (i / n) * 2 - 1, v = (j / n) * 2 - 1, x = p.x + u * ext, z = p.z + v * ext;
        pos.push(x, Math.max(F.height(x, z), F.waterY) + 0.12, z); uv.push(u, v); kk.push(p.k ?? 1, sd);
        if (i && j) { const a = b + j * (n + 1) + i; idx.push(a - n - 2, a - 1, a, a - n - 2, a, a - n - 1); }
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aK', new THREE.Float32BufferAttribute(kk, 2)); g.setIndex(idx);
    // brighten what is already there: dst * (1 + src)
    const m = shader({
      uniforms: base, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
      vertexShader: `attribute vec2 aK; varying vec2 vQ; varying vec2 vK; varying vec3 vW; void main(){ vQ=uv; vK=aK; vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
      fragmentShader: `${MAP_GLSL}${RAYCOL} uniform float uOn; varying vec2 vQ; varying vec2 vK; varying vec3 vW;
        void main(){
          float r = length(vQ); if (r>1.) discard;
          vec2 g = vW.xz+vec2(sin(uTime*.8),cos(uTime*.6))*.06;
          float c = texture2D(uNoise,g/11.).b*.6+texture2D(uNoise,g/6.3+.37).b*.5;
          float n = texture2D(uNoise,g/9.+vK.y).r;
          float a = smoothstep(.95,.25,r+(n-.5)*.5+(.5-c)*.6)*(1.-smoothstep(.8,1.,r));
          a *= .55+.6*smoothstep(.3,.8,c);
          float d = distance(vW,cameraPosition);
          a *= vK.x*uOn*(1.-uDim)*(1.-smoothstep(50.,80.,d));
          gl_FragColor = vec4(fRayCol()*a*${dappled ? '.55' : '.35'},1.);
        }`,
    });
    root.add(fxMesh(g, m, 'pools', 2));
  }

  const SPRITE = `varying vec2 vQ; varying vec3 vC;
    void main(){ float r = length(vQ); if (r>1.) discard; float core = smoothstep(.3,.0,r), halo = (1.-r)*(1.-r); gl_FragColor = vec4(hdDim(vC*(core*1.8+halo*.4)),1.); }`;

  // ---------- motes inside the rays ----------
  const MA = [], MB = [];
  for (const p of pools) for (let i = 0, n = Math.round(16 * p.r * Q * (p.k ?? 1)); i < n; i++) { MA.push(p.x, p.y, p.z, p.r); MB.push(R(), R(), R(), R()); }
  add({ aA: MA, aB: MB }, 'motes', `
    varying vec2 vQ; varying vec3 vC;
    void main(){
      float life = 10.+aB.x*8., tt = uTime/life+aB.y*7., t = fract(tt), cyc = floor(tt);
      float h1 = hdHash(vec2(cyc,aB.z*91.)), h2 = hdHash(vec2(aB.w*57.,cyc));
      float ang = h1*6.283+t*.8, rr = sqrt(h2)*aA.w;
      vec3 s = fSun();
      vec3 c = aA.xyz + vec3(cos(ang)*rr,0.,sin(ang)*rr) + s*((.4+aB.z*aB.z*8.+(t-.5)*1.5)/s.y);
      c += vec3(sin(uTime*.7+aB.x*20.), sin(uTime*.5+aB.y*20.), cos(uTime*.6+aB.w*20.))*.35;
      float d = distance(c,cameraPosition), tw = .5+.5*sin(uTime*(1.5+aB.w*2.)+aB.x*50.);
      float k = smoothstep(0.,.2,t)*(1.-smoothstep(.8,1.,t))*smoothstep(1.,3.,d)*(1.-smoothstep(30.,45.,d))*(.35+.65*tw)*uOn;
      vec4 mv = viewMatrix*vec4(c,1.); mv.xy += position.xy*max(.04+aB.w*.04, d*.0045);
      vQ = position.xy; vC = vec3(1.,.85,.55)*k*1.4;
      gl_Position = k>.002 ? projectionMatrix*mv : ${OFF};
    }`, SPRITE, {}, 7);

  // ---------- drifting spores around the camera ----------
  add({ aA: seeds(Math.round(160 * Q)) }, 'spores', `
    varying vec2 vQ; varying vec3 vC;
    void main(){
      float S=34.; vec2 w = aA.xy*S + uWind.xy*uTime*(.15+aA.z*.25);
      vec2 xz = uFCam.xz + mod(w-uFCam.xz+S*.5,S)-S*.5;
      float t = fract(uTime*(.03+aA.w*.03)+aA.z);
      vec3 c = vec3(xz.x+sin(uTime*.5+aA.x*40.)*.6, max(fieldH(xz),uWaterY)+.3+t*6., xz.y+cos(uTime*.4+aA.y*40.)*.6);
      float d = distance(c,cameraPosition);
      float k = fMap(xz).g*smoothstep(0.,.15,t)*(1.-smoothstep(.7,1.,t))*smoothstep(1.,3.,d)*(1.-smoothstep(12.,17.,length(xz-uFCam.xz)))*uOn;
      vec4 mv = viewMatrix*vec4(c,1.); mv.xy += position.xy*max(.035+aA.w*.03, d*.004);
      vQ=position.xy; vC=mix(vec3(.9,1.,.7),vec3(.6,1.,.9),aA.w)*k*.7;
      gl_Position = k>.002 ? projectionMatrix*mv : ${OFF};
    }`, SPRITE, {}, 7);

  // ---------- fireflies ----------
  const FA = [], FB = [];
  for (const f of flies) for (let i = 0, n = Math.max(2, Math.round(f.n * Q)); i < n; i++) { FA.push(f.x, f.y, f.z, f.r); FB.push(R(), R(), R(), f.hue ?? 0); }
  add({ aA: FA, aB: FB }, 'fireflies', `
    varying vec2 vQ; varying vec3 vC;
    void main(){
      float p = aB.x*60., sp = .15+aB.y*.2;
      float ang = aB.x*6.283+uTime*sp*(aB.z>.5?1.:-1.), rr = aA.w*(.3+.7*aB.z);
      vec3 c = aA.xyz + vec3(cos(ang)*rr + sin(uTime*.8+p)*.6, .5+aB.y*2.8+sin(uTime*.6+p*1.3)*.5, sin(ang)*rr + cos(uTime*.7+p)*.6);
      float bl = .2+.8*smoothstep(.1,.9,sin(uTime*(1.1+aB.z*1.4)+p));
      float d = distance(c,cameraPosition);
      float k = bl*smoothstep(.8,2.5,d)*(1.-smoothstep(45.,65.,d))*uOn;
      vec4 mv = viewMatrix*vec4(c,1.); mv.xy += position.xy*max(.2, d*.012);
      vQ = position.xy; vC = mix(vec3(.8,1.,.3), vec3(.35,.95,1.), aB.w)*k*2.;
      gl_Position = k>.002 ? projectionMatrix*mv : ${OFF};
    }`, SPRITE, {}, 7);

  // ---------- soft halos ----------
  const GA = [], GB = [];
  for (const g of glows) { GA.push(g.x, g.y, g.z, g.r); GB.push(g.c[0] * g.k, g.c[1] * g.k, g.c[2] * g.k, g.flicker || 0); }
  add({ aA: GA, aB: GB }, 'halos', `${CUT_GLSL}
    varying vec2 vQ; varying vec3 vC;
    void main(){
      vec3 c = aA.xyz; float d = distance(c,cameraPosition);
      float pulse = mix(.88+.12*sin(uTime*1.4+c.x*.7+c.z*.5), .8+.12*sin(uTime*9.)+.08*sin(uTime*14.3), aB.w);
      float k = pulse*smoothstep(1.,4.,d)*(1.-smoothstep(55.,80.,d))*fCut(c,.8);
      vec4 mv = viewMatrix*vec4(c,1.); mv.z += min(aA.w*.4, 1.); mv.xy += position.xy*aA.w;
      vQ = position.xy; vC = aB.rgb*k;
      gl_Position = k>.002 ? projectionMatrix*mv : ${OFF};
    }`, `varying vec2 vQ; varying vec3 vC; void main(){ float r=dot(vQ,vQ); if(r>1.) discard; float f=(1.-r); gl_FragColor=vec4(hdDim(vC*f*f*f),1.); }`, {}, 7);

  // ---------- low drifting mist ----------
  add({ aA: seeds(Math.round(50 * Q)) }, 'mist', `
    varying vec2 vQ; varying float vK; varying float vS; varying vec3 vC;
    void main(){
      float S = 70.;
      vec2 w = aA.xy*S + uWind.xy*uTime*(.3+aA.z*.3);
      vec2 xz = uFCam.xz + mod(w-uFCam.xz+S*.5,S)-S*.5;
      vec3 c = vec3(xz.x, max(fieldH(xz),uWaterY)+1.2+aA.w, xz.y);
      float d = distance(xz,uFCam.xz); vec4 m = fMap(xz);
      vK = m.g*smoothstep(9.,20.,d)*(1.-smoothstep(26.,34.,d))*uOn;
      float sz = 4.+aA.z*3.;
      vec4 mv = viewMatrix*vec4(c,1.); mv.xy += position.xy*vec2(sz*1.7, sz*.5);
      vQ = position.xy; vS = aA.w*10.;
      vC = uFogCol*1.15 + fSunC()*(.08+.25*m.b);
      gl_Position = vK>.002 ? projectionMatrix*mv : ${OFF};
    }`, `varying vec2 vQ; varying float vK; varying float vS; varying vec3 vC;
    void main(){ float r=length(vQ); float n=texture2D(uNoise,vQ*vec2(.4,.2)+vS+uTime*.005).r;
      float a=(1.-smoothstep(.2,1.,r+(n-.5)*.6))*(1.-smoothstep(.75,1.,r))*smoothstep(-.9,-.2,vQ.y);
      gl_FragColor=vec4(hdDim(vC), a*vK*.2); }`, { blending: THREE.NormalBlending }, 5);

  // ---------- falling leaves ----------
  add({ aA: seeds(Math.round(80 * Q)) }, 'leaves', `
    varying vec2 vQ; varying vec3 vC; varying vec3 vW;
    void main(){
      float life=9.+aA.x*6., tt=uTime/life+aA.y*9., t=fract(tt), cyc=floor(tt);
      vec2 h = vec2(hdHash(vec2(cyc,aA.z*91.)), hdHash(vec2(aA.w*57.,cyc)));
      float S=36.; vec2 w = h*S*8.+uWind.xy*t*5.;
      vec2 xz = uFCam.xz + mod(w-uFCam.xz+S*.5,S)-S*.5;
      float ph=aA.z*30.;
      xz += vec2(sin(uTime*1.7+ph),cos(uTime*1.3+ph))*.5;
      vec3 c = vec3(xz.x, max(fieldH(xz),uWaterY)+mix(10.,0.,t), xz.y);
      float d = distance(c,cameraPosition);
      float k = step(.5,fMap(xz).g)*smoothstep(0.,.05,t)*(1.-smoothstep(.95,1.,t))*smoothstep(1.5,3.,d)*(1.-smoothstep(13.,18.,length(xz-uFCam.xz)))*step(.1,uOn);
      float a1=uTime*(2.+aA.w*2.)+ph, a2=uTime*1.3+ph*2.;
      vec3 o = vec3(position.x*.06, 0., position.y*.1)*k;
      o.yz = mat2(cos(a1),sin(a1),-sin(a1),cos(a1))*o.yz; o.xz = mat2(cos(a2),sin(a2),-sin(a2),cos(a2))*o.xz;
      vW=c+o; vQ=position.xy;
      vec3 alb = aA.w<.6 ? vec3(.2,.4,.06) : aA.w<.88 ? vec3(.55,.45,.08) : vec3(.65,.28,.06);
      vC = alb*(fAmb(vec3(0,1,0))*1.2+fSunC()*(.2+.5*abs(sin(a1))));
      gl_Position = k>.01 ? projectionMatrix*viewMatrix*vec4(vW,1.) : ${OFF};
    }`, `varying vec2 vQ; varying vec3 vC; varying vec3 vW; void main(){ if (abs(vQ.x) > 1.-vQ.y*vQ.y) discard; gl_FragColor=vec4(hdDim(hdFog(vC,vW)),1.); }`, { transparent: false, depthWrite: true, blending: THREE.NoBlending }, 0);

  // ---------- campfire ----------
  if (fires.length) {
    const CA = [], CB = [];
    for (const f of fires) {
      for (let i = 0; i < 9; i++) { const a = i * 2.4, d = i ? 0.12 + R() * 0.18 : 0; CA.push(f.x + Math.cos(a) * d, f.y, f.z + Math.sin(a) * d, i ? 0.28 + R() * 0.18 : 0.5); CB.push(R(), 0, 0, 0); }
      for (let i = 0; i < 22; i++) { CA.push(f.x, f.y + 0.3, f.z, 0.04 + R() * 0.03); CB.push(R(), 1, R(), R()); }
      CA.push(f.x, f.y + 0.08, f.z, 4.5); CB.push(0, 2, 0, 0);
    }
    add({ aA: CA, aB: CB }, 'fire', `varying vec2 vQ; varying vec2 vS; varying float vK;
      void main(){
        vec3 c=aA.xyz; vQ=position.xy; vS=aB.xy; vK=1.; vec4 mv;
        if (aB.y<.5){ vec3 r=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0])+1e-5); float t=position.y*.5+.5; mv=viewMatrix*vec4(c+r*position.x*aA.w+vec3(0.,t*aA.w*2.8,0.),1.); }
        else if (aB.y<1.5) { float t=fract(uTime*(.35+aB.z*.4)+aB.x); c+=vec3(sin(t*6.+aB.w*9.)*.35+uWind.x*t*1.2, t*3.5, cos(t*5.+aB.z*9.)*.35+uWind.y*t*1.2); vK=1.-t; mv=viewMatrix*vec4(c,1.); mv.xy+=position.xy*aA.w; }
        else { c.xz += position.xy*aA.w; c.y = max(c.y, fieldH(c.xz)+.15); vK=.85+.1*sin(uTime*9.)+.05*sin(uTime*14.3); mv=viewMatrix*vec4(c,1.); }
        gl_Position = distance(c,cameraPosition)<90. ? projectionMatrix*mv : ${OFF};
      }`, `varying vec2 vQ; varying vec2 vS; varying float vK;
      void main(){
        if (vS.y>1.5){ float r=length(vQ); float f=max(1.-r,0.); gl_FragColor=vec4(hdDim(vec3(.5,.22,.06)*f*f*vK),1.); return; }
        if (vS.y>.5){ float r=length(vQ); if(r>1.)discard; gl_FragColor=vec4(hdDim(vec3(3.,1.2,.3)*(1.-r)*vK),1.); return; }
        float t=vQ.y*.5+.5; float n=texture2D(uNoise,vec2(vQ.x*.3+vS.x*5.,t*.4-uTime*.55)).r;
        float x=vQ.x+(n-.5)*.9*t; float w=(1.-t)*.85*smoothstep(0.,.15,t);
        float f=clamp(1.-abs(x)/max(w,1e-3),0.,1.)*(1.-t*.6)+(n-.5)*.6*(1.-t)*step(.01,w);
        float a=smoothstep(.12,.4,f);
        gl_FragColor=vec4(hdDim(mix(vec3(1.8,.5,.08),vec3(2.6,1.7,.6),smoothstep(.4,.85,f))*a*.55),1.);
      }`, {}, 7);
  }
  if (smoke.length) {
    const SA = []; for (const s of smoke) for (let i = 0; i < 10; i++) SA.push(s.x, s.y, s.z, i / 10);
    add({ aA: SA }, 'smoke', `varying vec2 vQ; varying float vK; varying float vS; varying vec3 vC;
      void main(){
        float k=fract(uTime*.13+aA.w); vec3 c=aA.xyz+vec3(uWind.x*k*k*3.+sin(k*6.+aA.w*20.)*.3*k, k*6., uWind.y*k*k*3.);
        float r=mix(.25,1.5,k); vec4 mv=viewMatrix*vec4(c,1.); mv.xy+=position.xy*r;
        vQ=position.xy; vK=k; vS=aA.w*7.; vC=mix(vec3(.5,.4,.32), fAmb(vec3(0,1,0))*1.3+uFogCol*.3, smoothstep(0.,.4,k));
        gl_Position = distance(c,cameraPosition)<90. ? projectionMatrix*mv : ${OFF};
      }`, `varying vec2 vQ; varying float vK; varying float vS; varying vec3 vC;
      void main(){ float r=length(vQ); float n=texture2D(uNoise,vQ*.25+vS+vK*.3).r; float a=(1.-smoothstep(.2,.9,r+(n-.5)*.7))*(1.-smoothstep(.7,1.,r));
        a*=smoothstep(0.,.15,vK)*(1.-smoothstep(.4,1.,vK)); gl_FragColor=vec4(hdDim(vC),a*.28); }`, { blending: THREE.NormalBlending }, 6);
  }

  return { object: root, roofG, update(on) { uOn.value = on; root.visible = on > 0.001; } };
}
