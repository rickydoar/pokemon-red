import * as THREE from 'three';
import { rng, smooth, clamp } from '../../../../../core.js';
import { shader, POST } from '../../../../../hd/shared.js';
import { rgb } from '../../../../../hd/town/kit.js';
import { CUT_GLSL, glc } from '../../../../../hd/cave/mats.js';
import { many } from './kit.js';

// Moving light of the burrow: glints, trickling sand, daylight at the exits and the Flash burst.

const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };

function sprites(list, fill) {
  const n = list.length, P = new Float32Array(n * 12), C = new Float32Array(n * 12), D = new Float32Array(n * 16), E = new Float32Array(n * 16), I = new Uint32Array(n * 6);
  const K = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  list.forEach((it, i) => {
    const { p, c, d, e = [0, 0, 0, 0] } = fill(it, i);
    for (let k = 0; k < 4; k++) { const o = i * 4 + k; P.set(p, o * 3); C.set(c, o * 3); D.set([K[k][0], K[k][1], d[0], d[1]], o * 4); E.set(e, o * 4); }
    I.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3));
  g.setAttribute('aD', new THREE.BufferAttribute(D, 4)); g.setAttribute('aE', new THREE.BufferAttribute(E, 4)); g.setIndex(new THREE.BufferAttribute(I, 1));
  return g;
}
const fxMesh = (g, m, order = 13) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; return o; };

const STAR = /* glsl */`
float dgStar(vec2 q){
  vec2 a = abs(q); float r = length(q);
  float s = max(1.-a.x*10.-a.y, 0.) + max(1.-a.y*10.-a.x, 0.);
  vec2 b = abs(vec2(q.x+q.y, q.x-q.y)*.7071);
  s += (max(1.-b.x*12.-b.y*1.8, 0.) + max(1.-b.y*12.-b.x*1.8, 0.))*.5;
  float c = max(1.-r*2.5, 0.);
  return s*s*1.6 + c*c*1.5;
}`;

/** Four-pointed stars that wink on and off. */
export function glints(U, list) {
  const R = rng(91);
  const g = sprites(list, (s) => ({ p: [s.x, s.y, s.z], c: rgb(s.col).map((v) => v * (s.k ?? 3)), d: [s.s, R()], e: [0.6 + R() * 1.2, 0, 0, 0] }));
  return fxMesh(g, shader({
    uniforms: U, vertexColors: true, ...ADD,
    vertexShader: CUT_GLSL + /* glsl */`
      attribute vec4 aD; attribute vec4 aE; varying vec2 vQ; varying vec3 vC;
      void main(){
        float t = fract(uTime*.22*aE.x + aD.w);
        float k = smoothstep(0.,.12,t)*(1.-smoothstep(.12,.4,t));
        vec4 mv = viewMatrix*vec4(position,1.); mv.z += .4;
        float a = aD.w*3.+uTime*.5; mat2 m = mat2(cos(a*.2),sin(a*.2),-sin(a*.2),cos(a*.2));
        mv.xy += m*aD.xy*aD.z*(.3+.7*k);
        vC = color*k*cvCut(position); vQ = aD.xy; gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: STAR + /* glsl */`varying vec2 vQ; varying vec3 vC; void main(){ gl_FragColor = vec4(hdDim(vC*dgStar(vQ)),1.); }`,
  }));
}

/** Grains of sand sifting down in bursts. */
export function trickles(U, list) {
  const R = rng(17), grains = [];
  for (const f of list) { const ph = R(); for (let i = 0, n = many(26); i < n; i++) grains.push({ ...f, ph, s: R(), o: [(R() - 0.5) * 0.25, (R() - 0.5) * 0.25] }); }
  const g = sprites(grains, (s) => ({ p: [s.x + s.o[0], s.y, s.z + s.o[1]], c: rgb(s.col), d: [0.035 + s.s * 0.03, s.s], e: [s.len, s.ph, 0, 0] }));
  return fxMesh(g, shader({
    uniforms: U, vertexColors: true, transparent: true, depthWrite: false,
    vertexShader: /* glsl */`
      attribute vec4 aD; attribute vec4 aE; varying vec2 vQ; varying vec4 vC;
      void main(){
        float t = fract(uTime*(.9+aD.w*.5)*2./sqrt(aE.x) + aD.w*7.);
        float burst = smoothstep(.2,.5,sin(uTime*.45+aE.y*40.)*.5+.5);
        vec3 p = position; p.y -= t*t*aE.x;
        vec4 mv = viewMatrix*vec4(p,1.);
        mv.xy += aD.xy*vec2(aD.z, aD.z*(1.+t*3.));
        vC = vec4(color, burst*(1.-smoothstep(.85,1.,t))*.85); vQ = aD.xy; gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: /* glsl */`varying vec2 vQ; varying vec4 vC; void main(){ float a = max(1.-length(vQ),0.); gl_FragColor = vec4(hdDim(vC.rgb), vC.a*a); }`,
  }), 9);
}

/** Sunlit opening at the head of a stair. */
export function daylight(U, w, h) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), shader({
    uniforms: U, side: THREE.DoubleSide, transparent: true, depthWrite: false,
    vertexShader: /* glsl */`varying vec2 vQ; void main(){ vQ = uv*2.-1.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: /* glsl */`
      varying vec2 vQ;
      void main(){
        vec2 q = vQ; float r = length(vec2(q.x, max(q.y,0.)*1.1 + min(q.y,0.)*.5));
        float n = texture2D(uNoise, q*.6).r;
        vec3 sky = mix(${glc(0xfff2d0, 2.6)}, ${glc(0xa8d8ff, 2.2)}, smoothstep(-.2,.8,q.y));
        float hill = -.25+.12*sin(q.x*4.+1.)+.15*n;
        vec3 c = mix(sky, ${glc(0x9ac870, 1.8)}, 1.-smoothstep(hill-.03,hill+.03,q.y));
        float leaf = smoothstep(.45,.7,texture2D(uNoise, q*vec2(1.2,.8)+.3).g)*smoothstep(.2,.9,r);
        c = mix(c, ${glc(0x6a9a48, 1.5)}, leaf*.6);
        c = mix(c, ${glc(0xffe8b8, 2.4)}, .45);
        float a = 1.-smoothstep(.7,1.,r+(n-.5)*.15);
        gl_FragColor = vec4(hdDim(c), a);
      }`,
  }));
  m.renderOrder = 5;
  return m;
}

/** The burst of light when the aide demonstrates Flash. */
export function flashBurst(U, at) {
  const group = new THREE.Group(); group.position.copy(at); group.visible = false;
  const u = { uT: { value: 0 }, uK: { value: 0 } };
  const quad = new THREE.PlaneGeometry(2, 2);
  const star = fxMesh(quad, shader({
    uniforms: u, ...ADD, depthTest: false,
    vertexShader: /* glsl */`uniform float uT; varying vec2 vQ; void main(){ vQ = position.xy; vec4 mv = modelViewMatrix*vec4(0.,0.,0.,1.); mv.xy += position.xy*(3.+9.*(1.-exp(-uT*5.))); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: /* glsl */`
      uniform float uT; uniform float uK; varying vec2 vQ;
      void main(){
        float r = length(vQ), a = atan(vQ.y, vQ.x);
        float rays = pow(.5+.5*sin(a*12.+uT*.8), 6.) + pow(.5+.5*sin(a*7.-uT*.5+1.), 10.)*.8 + pow(.5+.5*sin(a*23.+2.), 8.)*.4;
        float core = exp(-r*7.)*3. + exp(-r*2.6)*.8;
        float cross = (max(1.-abs(vQ.x)*18.,0.) + max(1.-abs(vQ.y)*18.,0.))*max(1.-r,0.);
        float edge = 1.-smoothstep(.5,1.,r);
        vec3 c = mix(vec3(1.,.82,.45), vec3(1.,1.,.95), clamp(core,0.,1.));
        gl_FragColor = vec4(c*(core + rays*.9*exp(-r*2.2) + cross*1.5)*edge*uK, 1.);
      }`,
  }), 20);
  const ring = fxMesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), shader({
    uniforms: u, ...ADD,
    vertexShader: /* glsl */`varying vec2 vQ; void main(){ vQ = position.xz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: /* glsl */`
      uniform float uT; uniform float uK; varying vec2 vQ;
      void main(){
        float r = length(vQ), R = uT*14.;
        float w = exp(-abs(r-R)*1.2) + exp(-abs(r-R*.7)*2.)*.5;
        float pool = exp(-r*.25)*.6;
        gl_FragColor = vec4(vec3(1.,.88,.6)*(w*1.4+pool)*uK, 1.);
      }`,
  }), 14);
  ring.position.y = -at.y + 0.15;
  const R = rng(5), list = Array.from({ length: many(90) }, () => { const a = R() * 6.283, e = R() * 1.2; return { d: [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)], s: 4 + R() * 10, z: 0.2 + R() * 0.4, p: R() }; });
  const sparks = fxMesh(sprites(list, (s) => ({ p: s.d, c: [3, 2.6, 1.8], d: [s.z, s.p], e: [s.s, 0, 0, 0] })), shader({
    uniforms: u, vertexColors: true, ...ADD,
    vertexShader: /* glsl */`
      uniform float uT; uniform float uK; attribute vec4 aD; attribute vec4 aE; varying vec2 vQ; varying vec3 vC;
      void main(){
        vec3 p = position*aE.x*(1.-exp(-uT*2.2)); p.y = max(p.y - uT*.4, -1.6);
        vec4 mv = modelViewMatrix*vec4(p,1.); mv.xy += aD.xy*aD.z;
        vC = color*uK*(.5+.5*sin(uT*14.+aD.w*50.))*1.5; vQ = aD.xy; gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: STAR + /* glsl */`varying vec2 vQ; varying vec3 vC; void main(){ gl_FragColor = vec4(vC*dgStar(vQ),1.); }`,
  }), 15);
  group.add(star, ring, sparks);

  const DUR = 3.2; let t = -1, done = [];
  const stop = () => { t = -1; group.visible = false; U.uFlash.value.w = 0; const d = done; done = []; d.forEach((f) => f()); };
  return {
    object: group, stop,
    play() {
      t = 0; group.visible = true; u.uT.value = 0; u.uK.value = 0;
      POST.flashColor.setRGB(1, 0.96, 0.85); POST.flash = Math.max(POST.flash, 0.7);
      return new Promise((res) => done.push(res));
    },
    update(dt) {
      if (t < 0) return;
      t += dt;
      if (t >= DUR) return stop();
      const k = smooth(0, 0.12, t) * (1 - smooth(0.5, DUR, t));
      u.uT.value = t; u.uK.value = k * (0.55 + 0.45 * Math.exp(-t * 1.5));
      U.uFlash.value.set(at.x, at.y, at.z, clamp(k * 1.2, 0, 1));
      U.uFlashR.value = 4 + t * 16;
      if (t > 1.6 && done.length) { const d = done; done = []; d.forEach((f) => f()); }
    },
  };
}
