import * as THREE from 'three';
import { rng } from '../../../../core.js';
import { shader } from '../../../shared.js';
import { count } from './kit.js';

// Batched ambient effects. Each collector ends in one draw call.

const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };
const OVER = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
const _c = new THREE.Color();
export const lin = (c, k = 1) => { if (Array.isArray(c)) return [c[0] * k, c[1] * k, c[2] * k]; _c.set(c); return [_c.r * k, _c.g * k, _c.b * k]; };

function sprites(attrs, n) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  for (const k in attrs) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(attrs[k]), 4));
  g.instanceCount = n; return g;
}
export function fxMesh(g, m, order = 6, reflect = false) {
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; o.name = 'mind-fx';
  if (!reflect) o.userData.noReflect = true;
  return o;
}
const HEAD = 'attribute vec4 aA; attribute vec4 aB; attribute vec4 aC; uniform float uExcite; varying vec2 vQ; varying vec4 vC; varying vec4 vI; varying vec3 vW;';
const FHEAD = 'uniform float uExcite; varying vec2 vQ; varying vec4 vC; varying vec4 vI; varying vec3 vW;';

class Batch {
  constructor() { this.a = []; this.b = []; this.c = []; this.n = 0; }
  push(a, b, c) { this.a.push(...a); this.b.push(...b); this.c.push(...c); this.n++; }
  mesh(L, blend, vert, frag, order, reflect, uniforms = {}) {
    if (!this.n) return new THREE.Group();
    return fxMesh(sprites({ aA: this.a, aB: this.b, aC: this.c }, this.n), shader({
      ...blend, uniforms: { uExcite: L.uExcite, ...uniforms },
      vertexShader: `${HEAD} void main(){ vQ = position.xy; vI = vec4(0.); vW = aA.xyz; vC = vec4(0.); ${vert} }`,
      fragmentShader: `${FHEAD} uniform float uFloor; void main(){ ${frag} }`,
    }), order, reflect);
  }
}

export class FX {
  constructor(seed = 3) { this.R = rng(seed); this.G = new Batch(); this.S = new Batch(); this.F = new Batch(); this.B = new Batch(); this.W = []; this.floor = -0.6; }
  rnd(a = 0, b = 1) { return a + (b - a) * this.R(); }

  // ---- additive sprites ----
  /** Soft halo. */
  halo(p, r, c, k = 1, push = 0.4) { this.G.push([...p, r], [0, this.rnd(0, 6.28), push, 0], [...lin(c, k), 0]); }
  /** Twinkling four-point star. */
  star(p, r, c, k = 1) { this.G.push([...p, r], [1, this.rnd(0, 6.28), this.rnd(0.6, 1.6), 0], [...lin(c, k), 0]); }
  /** Motes rising (or falling, rise < 0) around p. */
  motes(p, n, { spread = 1, rise = 4, r = 0.08, c = 0xffffff, k = 2, speed = 0.15, swirl = 0.4 } = {}) {
    for (let i = 0, m = count(n); i < m; i++) {
      const a = this.rnd(0, 6.283), d = Math.sqrt(this.R()) * spread;
      this.G.push([p[0] + Math.cos(a) * d, p[1], p[2] + Math.sin(a) * d, r * this.rnd(0.6, 1.4)], [2, this.R(), rise * this.rnd(0.6, 1.3), speed * this.rnd(0.6, 1.4)], [...lin(c, k), swirl]);
    }
  }
  /** Blinking drifters. */
  flies(p, n, spread, c, k = 2.5, r = 0.12) {
    for (let i = 0, m = count(n); i < m; i++) this.G.push([p[0] + this.rnd(-spread, spread), p[1] + this.rnd(-spread, spread) * 0.4, p[2] + this.rnd(-spread, spread), r], [3, this.rnd(0, 60), this.rnd(0.6, 1.4), 0], [...lin(c, k), 0]);
  }
  /** Rising bubbles with a bright rim. */
  bubbles(p, n, { spread = 1, rise = 3, r = 0.15, c = 0xc080ff, k = 1.5, speed = 0.25 } = {}) {
    for (let i = 0, m = count(n); i < m; i++) {
      const a = this.rnd(0, 6.283), d = Math.sqrt(this.R()) * spread;
      this.G.push([p[0] + Math.cos(a) * d, p[1], p[2] + Math.sin(a) * d, r * this.rnd(0.5, 1.4)], [4, this.R(), rise * this.rnd(0.5, 1.3), speed * this.rnd(0.7, 1.3)], [...lin(c, k), 0.25]);
    }
  }
  /** Motes circling a centre in the horizontal plane. */
  orbit(p, n, { rad = 5, h = 2, r = 0.1, c = 0xffffff, k = 2, speed = 0.3 } = {}) {
    for (let i = 0, m = count(n); i < m; i++) this.G.push([...p, r * this.rnd(0.6, 1.5)], [5, this.rnd(0, 6.283), rad * this.rnd(0.7, 1.3), speed * this.rnd(0.6, 1.4)], [...lin(c, k), this.rnd(-h, h)]);
  }

  // ---- smoke ----
  /** Drifting bank of mist. */
  mist(p, w, h, c, a = 0.4, drift = 1.5) { this.S.push([...p, w], [h, a, this.rnd(0, 20), 0], [...lin(c), drift]); }
  /** Column of rising puffs. */
  plume(p, n, { w = 1, rise = 6, c = 0xa060ff, a = 0.5, speed = 0.12, lean = 1 } = {}) {
    const m = count(n, 3);
    for (let i = 0; i < m; i++) this.S.push([...p, w], [rise, a, i / m + this.rnd(0, 0.05), speed], [...lin(c), lean]);
  }

  // ---- flames ----
  flame(p, s, c, tall = 1) { for (let j = 0; j < 2; j++) this.F.push([...p, s], [this.rnd(0, 10), j, tall, 0], [...lin(c), 1]); }

  // ---- beams ----
  beam(a, b, w0, w1, c, k = 0.3) { this.B.push([...a, w0], [...b, w1], [...lin(c, k), this.rnd(0, 10)]); }

  /** A ribbon of vapour or energy flowing along a path of points. */
  wisp(pts, w, c, a = 0.5, speed = 1) { this.W.push({ pts, w, c: lin(c), a, speed, seed: this.rnd(0, 10) }); }

  build(L, { additive = false } = {}) {
    const g = new THREE.Group(); g.name = 'mind-effects';
    if (this.W.length) g.add(wisps(this.W, L, additive));
    g.add(this.G.mesh(L, ADD, /* glsl */`
      float kind = aB.x, r = aA.w, al = 1.; vec3 p = aA.xyz;
      if (kind == 0.) { al = (.9+.1*sin(uTime*2.3+aB.y))*(1.+uExcite*.6); r *= 1.+uExcite*.15; }
      else if (kind == 1.) { float t = pow(.5+.5*sin(uTime*aB.z+aB.y*7.), 4.); al = t*(1.+uExcite); r *= .5+.7*t; }
      else if (kind == 2. || kind == 4.) {
        float t = fract(uTime*aB.w + aB.y); float ph = aB.y*50.;
        p += vec3(sin(t*7.+ph)*aC.w, t*aB.z, cos(t*6.+ph*1.3)*aC.w);
        al = smoothstep(0.,.15,t)*(1.-smoothstep(kind == 4. ? .85 : .55, 1., t))*(1.+uExcite*.8);
        r *= kind == 4. ? .5+.7*t : 1.-.5*t;
      } else if (kind == 3.) {
        float t = uTime*aB.z*.6, ph = aB.y;
        p += vec3(sin(t+ph)*1.5, sin(t*1.3+ph*2.)*.6, cos(t*.8+ph*1.7)*1.5);
        al = .15+1.2*smoothstep(.2,.9,.5+.5*sin(uTime*1.5*aB.z+ph));
      } else if (kind == 5.) {
        float a = aB.y + uTime*aB.w;
        p += vec3(cos(a)*aB.z, aC.w + sin(a*2.+aB.y)*.5, sin(a)*aB.z);
        al = (.6+.4*sin(uTime*3.+aB.y*9.))*(1.+uExcite);
      }
      vec4 mv = viewMatrix*vec4(p,1.); float d = length(mv.xyz);
      if (kind == 0.) mv.xyz -= mv.xyz/max(d,1e-3)*min(r*aB.z, d*.5);
      float rr = max(r, d*.003); al *= r/rr;
      mv.xy += position.xy*rr;
      vI.x = kind; vC = vec4(aC.rgb*al*smoothstep(1.5,5.,d)*exp(-d*uFogDensity*.4)*(1.-uDim*.6), 1.);
      gl_Position = projectionMatrix*mv;`, /* glsl */`
      float l = length(vQ), r = max(1.-l, 0.), v;
      if (vI.x < .5) v = r*r*r;
      else if (vI.x < 1.5) { vec2 q = abs(vQ); v = max(max(1.-q.x*9.-q.y, 1.-q.y*9.-q.x), 0.)*1.5 + r*r*r*.6; }
      else if (vI.x > 3.5 && vI.x < 4.5) { v = smoothstep(.62,.85,l)*(1.-smoothstep(.88,1.,l))*.8 + .12*step(l,.9) + (1.-smoothstep(.1,.25,length(vQ-vec2(-.35,.35))))*1.2; }
      else v = r*r*.7 + smoothstep(.55,.8,r)*1.2;
      gl_FragColor = vec4(vC.rgb*v, 1.);`, 8));

    g.add(this.S.mesh(L, OVER, /* glsl */`
      vec3 p = aA.xyz; float w = aA.w, h = aB.x, al = aB.y;
      if (aB.w > 0.) {
        float t = fract(uTime*aB.w + aB.z);
        p.y += t*aB.x; p.xz += uWind.xy*t*t*aC.w*3. + vec2(sin(aB.z*40.+t*4.), cos(aB.z*30.+t*3.))*w*.5*t;
        w *= .5+1.3*t; h = w*.85; al *= smoothstep(0.,.15,t)*(1.-smoothstep(.45,1.,t))*(1.+uExcite*.5);
      } else {
        p.xz += vec2(sin(uTime*.13+aB.z), cos(uTime*.11+aB.z*1.7))*aC.w;
        al *= (.8+.2*sin(uTime*.3+aB.z))*(1.+uExcite*.4);
      }
      vec3 toC = cameraPosition-p; float d = length(toC);
      vec3 sd = normalize(vec3(toC.z, 0., -toC.x)+vec3(1e-4,0.,0.));
      vW = p + sd*position.x*w + vec3(0., position.y*h, 0.);
      vI = vec4(aB.z, aB.w > 0. ? 1. : 0., 0., 0.);
      vC = vec4(hdDim(aC.rgb), al*smoothstep(w*.5+2., w*1.5+8., d));
      gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.);`, /* glsl */`
      float l = length(vQ);
      vec2 uv = vQ*mix(vec2(.5,.2), vec2(.35), vI.y) + vI.x;
      float n0 = texture2D(uNoise, uv*.7+vec2(uTime*.008, 0.)).g;
      float n = texture2D(uNoise, uv+vec2(uTime*.012, -uTime*.01)+(n0-.5)*.25).r*.65 + texture2D(uNoise, uv*2.3-vec2(uTime*.02, uTime*.015)).g*.35;
      float m = (1.-l) + (n-.5)*1.3;
      float a = smoothstep(.1,mix(.75,1.1,vI.y),m)*(1.-smoothstep(.7,1.,l));
      // two soft cel bands give the puffs body
      float lit = smoothstep(.0,.5, vQ.y*.5 + (n-.5)*1.5 + .2);
      vec3 c = vC.rgb*mix(.62, 1.25, lit);
      a *= vC.a*smoothstep(uFloor, uFloor+1.1, vW.y);
      gl_FragColor = vec4(c*a, a);`, 5, true, { uFloor: { value: this.floor } }));

    g.add(this.F.mesh(L, OVER, /* glsl */`
      vec3 toC = cameraPosition-aA.xyz; float d = length(toC);
      vec3 rt = normalize(vec3(toC.z,0.,-toC.x)+vec3(1e-4,0.,0.)), fw = normalize(vec3(toC.x,0.,toC.z)+vec3(0.,0.,1e-4));
      float s = aA.w*(1.-aB.y*.25), h = aA.w*aB.z*(2.4-aB.y*.9)*(1.+uExcite*.6);
      vQ = vec2(position.x, position.y*.5+.5);
      vW = aA.xyz + rt*position.x*s*1.1 + fw*(.1+.25*aB.y)*s + vec3(0., vQ.y*h-.05*s, 0.);
      vW.xz += uWind.xy*vQ.y*vQ.y*.25*s;
      vI = aB; vC = vec4(aC.rgb, smoothstep(2.,5.,d));
      gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.);`, /* glsl */`
      float t = uTime, sd = vI.x, y = vQ.y;
      float n1 = texture2D(uNoise, vec2(vQ.x*.2+sd, y*.3-t*.5)).r, n2 = texture2D(uNoise, vec2(vQ.x*.45+sd*1.7, y*.55-t*.9)).g;
      float x = vQ.x + (n1-.5)*.6*y, fv = -1.;
      for (int i = -1; i <= 1; i++) {
        float fi = float(i), hh = i == 0 ? .95 : .58+.12*sin(t*6.+sd*3.+fi), ww = i == 0 ? .5 : .3;
        float yy = clamp(y/hh,0.,1.), sw = (sin(t*6.+sd*7.+fi-yy*6.)*.16+sin(t*3.7+sd*2.-yy*3.)*.1)*yy;
        float prof = ww*pow(max(1.-yy,0.),.7)*(.75+.35*smoothstep(0.,.3,yy));
        fv = max(fv, (prof-abs(x-fi*.36*(1.-yy*.5)-sw))*3.-step(1.,yy));
      }
      fv -= (n2-.4)*1.8*smoothstep(.2,.8,y) + smoothstep(.85,1.,abs(vQ.x));
      float a = smoothstep(0.,.08,fv)*smoothstep(0.,.06,y)*vC.a;
      if (a < .01) discard;
      float heat = fv*.9-y*1.1+vI.y*.25;
      vec3 c = mix(vC.rgb*1.1, mix(vC.rgb,vec3(1.),.25)*1.7, smoothstep(.2,.3,heat));
      c = mix(c, mix(vC.rgb,vec3(1.),.7)*2.3, smoothstep(.6,.72,heat));
      gl_FragColor = vec4(hdDim(c)*a, a);`, 6, true));

    g.add(this.B.mesh(L, ADD, /* glsl */`
      float t = position.y*.5+.5;
      vec3 ax = normalize(aB.xyz-aA.xyz), c = mix(aA.xyz, aB.xyz, t), toC = normalize(cameraPosition-c);
      vec3 sd = cross(ax,toC); sd /= max(length(sd),1e-4);
      vW = c + sd*position.x*mix(aA.w,aB.w,t);
      vQ = vec2(position.x,t); vI.x = aC.w;
      vC = vec4(aC.rgb*(1.-smoothstep(.8,.98,abs(dot(ax,toC))))*(1.+uExcite*.8)*(1.-uDim*.8), 1.);
      gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.);`, /* glsl */`
      float e = smoothstep(0.,.9,1.-abs(vQ.x));
      float st = texture2D(uNoise, vec2(vQ.x*.35+vI.x+uTime*.004, vI.x*.3)).r;
      float dust = texture2D(uNoise, vec2(vQ.x*.2+vI.x, vQ.y*.8-uTime*.03)).g;
      float along = smoothstep(0.,.25,vQ.y)*(1.-smoothstep(.75,1.,vQ.y));
      float near = smoothstep(3.,10.,length(vW-cameraPosition));
      gl_FragColor = vec4(vC.rgb*e*along*(.35+1.1*smoothstep(.3,.8,st))*(.75+.5*dust)*near, 1.);`, 9));
    return g;
  }
}

/** Tumbling petals or leaves drifting across the arena. */
export function petals(n, cols, { span = 60, top = 16, size = 0.12, glowK = 0.25 } = {}) {
  const R = rng(404), m = count(n), a = [], c = [];
  for (let i = 0; i < m; i++) { a.push(R() * span, R() * top, R() * span, R()); c.push(...lin(cols[i % cols.length]), R() * 6.28); }
  return fxMesh(sprites({ aA: a, aC: c }, m), shader({
    side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aA; attribute vec4 aC; varying vec2 vQ; varying vec3 vC; varying vec3 vW;
      void main(){
        float t = uTime*(.7+aA.w*.6), ph = aC.w;
        vec3 p = aA.xyz;
        p.xz = mod(p.xz + uWind.xy*t*1.8, ${span.toFixed(1)}) - ${(span / 2).toFixed(1)};
        p.y = mod(p.y - t*.8, ${top.toFixed(1)});
        p += vec3(sin(t*1.3+ph), sin(t*2.+ph)*.3, cos(t*1.1+ph))*.8;
        float a1 = t*2.5+ph, a2 = t*1.7+ph*3.;
        vec3 ax = normalize(vec3(cos(a1), sin(a2)*.8, sin(a1))), ay = normalize(cross(ax, vec3(sin(a2), cos(a2*.7)+1.2, cos(a1))));
        float e = smoothstep(0.,1.5,p.y)*smoothstep(${(top).toFixed(1)},${(top - 2).toFixed(1)},p.y)*smoothstep(${(span / 2).toFixed(1)},${(span / 2 - 5).toFixed(1)},max(abs(p.x),abs(p.z)))*smoothstep(2.5,5.,length(p-cameraPosition));
        vW = p + (ax*position.x + ay*position.y*1.4)*${size.toFixed(3)}*(.7+aA.w*.6)*e; vQ = position.xy;
        vC = aC.rgb*(uAmbSky*1.3 + uSunCol*(.5+.4*sin(a1)) + ${glowK.toFixed(2)});
        gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.); }`,
    fragmentShader: 'varying vec2 vQ; varying vec3 vC; varying vec3 vW; void main(){ if (abs(vQ.x) > (1.-vQ.y*vQ.y)) discard; gl_FragColor = vec4(hdDim(hdFog(vC,vW)),1.); }',
  }), 0);
}

function wisps(list, L, additive) {
  const P = [], T = [], Qd = [], Cc = [], I = [];
  for (const { pts, w, c, a, speed, seed } of list) {
    const cv = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n = Math.max(12, pts.length * 5), o = P.length / 3;
    for (let i = 0; i <= n; i++) {
      const t = i / n, p = cv.getPointAt(t), d = cv.getTangentAt(t), ww = w * Math.sin(Math.PI * Math.min(1, t * 1.05 + 0.02)) ** 0.7;
      for (const s of [-1, 1]) { P.push(p.x, p.y, p.z); T.push(d.x, d.y, d.z, ww * s); Qd.push(t, s, seed, speed); Cc.push(c[0], c[1], c[2], a); }
      if (i) { const b = o + (i - 1) * 2; I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(T, 4));
  g.setAttribute('aQ', new THREE.Float32BufferAttribute(Qd, 4)); g.setAttribute('aC', new THREE.Float32BufferAttribute(Cc, 4)); g.setIndex(I);
  return fxMesh(g, shader({
    ...(additive ? ADD : OVER), uniforms: { uExcite: L.uExcite },
    vertexShader: `attribute vec4 aT; attribute vec4 aQ; attribute vec4 aC; uniform float uExcite; varying vec4 vQ; varying vec4 vC;
      void main(){ vQ = aQ; vec3 p = position + vec3(sin(uTime*.7+aQ.x*9.+aQ.z), cos(uTime*.6+aQ.x*7.+aQ.z), sin(uTime*.5+aQ.x*8.))*.25*aQ.x;
        vec3 toC = cameraPosition-p; float d = length(toC); vec3 sd = normalize(cross(aT.xyz, toC)+1e-5);
        p += sd*aT.w; vC = vec4(aC.rgb, aC.a*smoothstep(4.,12.,d)*(1.+uExcite*.6));
        gl_Position = projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: `varying vec4 vQ; varying vec4 vC; void main(){
      float t = vQ.x, e = 1.-abs(vQ.y);
      float n = texture2D(uNoise, vec2(t*1.2-uTime*.06*vQ.w+vQ.z, vQ.y*.12+vQ.z)).r;
      float n2 = texture2D(uNoise, vec2(t*2.5-uTime*.1*vQ.w, vQ.y*.3+vQ.z*2.)).g;
      float m = smoothstep(.3,.75,n*.7+n2*.4)*smoothstep(0.,.8,e)*smoothstep(0.,.2,t)*(1.-smoothstep(.6,1.,t));
      float a = m*vC.a;
      ${additive ? 'gl_FragColor = vec4(vC.rgb*a*(1.-uDim*.7), 1.);' : 'gl_FragColor = vec4(hdDim(vC.rgb*(.7+.7*smoothstep(.4,.8,n2+e*.3)))*a, a);'} }`,
  }), 6);
}
