import * as THREE from 'three';
import { rng } from '../../../../../core.js';
import { shader, toon } from '../../../../../hd/shared.js';
import { makeShafts } from '../../../../../hd/arenas/rock/fx.js';
import { beam, wave, setA } from '../../../../../hd/rooms/civic/fx.js';
import { LIGHT_GLSL, col3 } from './mat.js';
import { count } from './kit.js';

// GPU-driven effects for the League halls. Each batch is one draw call.

export { makeShafts, beam, wave, setA };
export const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true };
export const PREMUL = { transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };

/** n quads; fill(i) -> { p, ...attrs }. */
export function quads(n, sizes, fill) {
  const pos = new Float32Array(n * 12), corner = new Float32Array(n * 8), idx = new Uint32Array(n * 6);
  const A = Object.fromEntries(Object.entries(sizes).map(([k, s]) => [k, new Float32Array(n * 4 * s)]));
  const C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let q = 0; q < n; q++) {
    const d = fill(q);
    for (let k = 0; k < 4; k++) {
      const v = q * 4 + k; pos.set(d.p, v * 3); corner.set(C[k], v * 2);
      for (const a in sizes) A[a].set(d[a], v * sizes[a]);
    }
    idx.set([q * 4, q * 4 + 1, q * 4 + 2, q * 4, q * 4 + 2, q * 4 + 3], q * 6);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aQ', new THREE.BufferAttribute(corner, 2));
  for (const a in sizes) g.setAttribute(a, new THREE.BufferAttribute(A[a], sizes[a]));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}
export function fxMesh(g, m, order = 6) { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; return o; }
const rgbA = (c, k = 1) => col3(c, k).toArray();
/** A list of colors, as opposed to one [r,g,b] triple. */
const isList = (c) => Array.isArray(c) && (c.length !== 3 || c.some((v) => v > 16 || Array.isArray(v) || typeof v === 'string'));

// ---------------------------------------------------------------- flames
export const FIRE = { fire: [[1.15, 0.13, 0.01], [1.7, 0.5, 0.02], [2.3, 1.35, 0.25]], ghost: [[0.35, 0.08, 1.1], [0.7, 0.3, 1.8], [1.3, 1.0, 2.4]], wisp: [[0.02, 0.5, 0.6], [0.1, 1.2, 1.1], [0.8, 2.2, 1.9]], gold: [[1.3, 0.45, 0.04], [2.0, 1.0, 0.15], [2.6, 2.0, 0.9]], crimson: [[1.2, 0.06, 0.02], [1.9, 0.38, 0.03], [2.5, 1.3, 0.3]], frost: [[0.1, 0.4, 1.3], [0.3, 0.9, 1.9], [1.2, 2.0, 2.6]] };

/** Stylized flames. list: [{x,y,z,s,tall,pal,delay}]. uFire scales them; uIgnite lights them in `delay` order. */
export function flames(list, U, pal = 'fire') {
  const R = rng(77), pals = [...new Set(list.map((f) => f.pal || pal))];
  const g = quads(list.length * 2, { aD: 4, aE: 4 }, (q) => {
    const f = list[q >> 1], j = q & 1;
    return { p: [f.x, f.y, f.z], aD: [f.s, R() * 10, j, f.s * (f.tall ?? 1)], aE: [pals.indexOf(f.pal || pal), f.delay ?? 0, f.bob ?? 0, f.grp ?? 0] };
  });
  const cols = []; for (let i = 0; i < 4; i++) for (const c of FIRE[pals[i] || pals[0]]) cols.push(new THREE.Vector3(...c));
  const m = shader({
    ...PREMUL, uniforms: { uExcite: U.uExcite, uFire: { value: 1 }, uIgnite: { value: 9 }, uPal: { value: cols } },
    vertexShader: /* glsl */`
      attribute vec2 aQ; attribute vec4 aD, aE; uniform float uExcite, uFire, uIgnite; varying vec2 vQ; varying vec4 vD; varying vec3 vW;
      void main(){
        vec3 o = position + vec3(sin(uTime*.7+aD.y)*.3, sin(uTime*1.3+aD.y*2.)*.25, cos(uTime*.6+aD.y)*.3)*aE.z;
        vec3 toC = cameraPosition - o; vec3 rt = normalize(vec3(toC.z, 0., -toC.x) + vec3(1e-5,0.,0.));
        vec3 fw = normalize(vec3(toC.x, 0., toC.z) + vec3(0.,0.,1e-5));
        float ig = clamp((uIgnite - aE.y)*4., 0., 1.);
        float pop = 1. + 1.2*exp(-max(uIgnite-aE.y,0.)*5.)*step(uIgnite, 5.);
        float L = aD.z, s = aD.x*(1.-L*.25)*mix(.35,1.,ig)*(.6+.4*uFire);
        float w = s*1.05, h = aD.w*(2.3-L*.8)*(1.+uExcite*.7)*uFire*mix(.25,1.,ig)*pop;
        vQ = vec2(aQ.x, aQ.y*.5+.5); vD = vec4(aD.yz, aE.x, aE.z);
        vec3 c = o + rt*aQ.x*w + fw*(.15+.2*L)*s + vec3(0., vQ.y*h - .06*s, 0.);
        c.xz += uWind.xy*vQ.y*vQ.y*.25*s*uWind.z;
        vW = c; gl_Position = projectionMatrix*viewMatrix*vec4(c,1.);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uPal[12]; varying vec2 vQ; varying vec4 vD; varying vec3 vW;
      float tongue(vec2 p, float o, float w, float h, float sd){
        float y = clamp(p.y/h, 0., 1.);
        float sway = (sin(uTime*6.+sd*7.-y*6.)*.16 + sin(uTime*3.7+sd*2.-y*3.)*.1)*y;
        float x = p.x - o*(1.-y*.5) - sway;
        float prof = w*pow(max(1.-y,0.),.7)*(.75+.35*smoothstep(0.,.3,y));
        return (prof - abs(x))*3. - step(1.,y);
      }
      void main(){
        float t = uTime, sd = vD.x, y = vQ.y;
        float n1 = texture2D(uNoise, vec2(vQ.x*.2+sd, y*.3 - t*.55)).r;
        float n2 = texture2D(uNoise, vec2(vQ.x*.45+sd*1.7, y*.55 - t*.95)).g;
        vec2 p = vec2(vQ.x + (n1-.5)*.6*y, y);
        float f = tongue(p, 0., .5, .95, sd);
        f = max(f, tongue(p, .36, .3, .6+.12*sin(t*6.1+sd*3.), sd+1.));
        f = max(f, tongue(p, -.36, .3, .55+.12*sin(t*5.7+sd*5.), sd+2.));
        f -= (n2-.4)*1.8*smoothstep(.2,.8,y);
        f -= smoothstep(.85,1.,abs(vQ.x));
        float a = smoothstep(.0,.08,f)*smoothstep(0.,.06,y);
        if (a < .01) discard;
        float heat = f*.9 - y*1.1 + vD.y*.25;
        int i = int(vD.z+.5)*3;
        vec3 c = mix(uPal[i], uPal[i+1], smoothstep(.2,.3,heat));
        c = mix(c, uPal[i+2], smoothstep(.6,.72,heat));
        float dist = length(vW-cameraPosition);
        a *= smoothstep(2.5,5.,dist);
        c *= 1.-(1.-exp(-dist*uFogDensity*.5))*.6;
        gl_FragColor = vec4(c*a, a);
      }`,
  });
  return fxMesh(g, m, 6);
}

// ---------------------------------------------------------------- sprites
export const SP = { halo: 0, mote: 1, rise: 2, glint: 3, orbit: 4, fall: 5, smoke: 6, flake: 7, wander: 8, rays: 9 };

/**
 * One batch of billboards. add(kind, [x,y,z], color, size, {k, a, b, grp}).
 * grp 0 always on, 1 boosted by uExcite, 2 only while uExcite, 3 only when uOpen, -1 only while sealed.
 */
export class Sprites {
  constructor(seed = 5) { this.list = []; this.R = rng(seed); }
  add(kind, p, col, size, o = {}) { this.list.push({ kind, p, c: rgbA(col, o.k ?? 1), size, a: o.a ?? 0, b: o.b ?? 0, seed: o.seed ?? this.R(), grp: o.grp ?? 0 }); return this; }
  many(kind, n, p, col, size, o = {}) {
    n = count(n);
    for (let i = 0; i < n; i++) {
      const q = typeof p === 'function' ? p(this.R, i) : p;
      this.add(kind, q, isList(col) ? col[i % col.length] : col, size * (0.7 + this.R() * 0.6), o);
    }
    return this;
  }
  /** Scatter through a box [x0,y0,z0,x1,y1,z1]. */
  box(kind, n, b, col, size, o) { return this.many(kind, n, (R) => [b[0] + R() * (b[3] - b[0]), b[1] + R() * (b[4] - b[1]), b[2] + R() * (b[5] - b[2])], col, size, o); }
  build(U) {
    if (!this.list.length) return null;
    const g = quads(this.list.length, { aC: 3, aA: 2, aB: 4 }, (i) => { const s = this.list[i]; return { p: s.p, aC: s.c, aA: [s.kind, s.size], aB: [s.a, s.b, s.seed, s.grp] }; });
    const m = shader({
      ...PREMUL, uniforms: { uExcite: U.uExcite, uOpen: U.uOpen, uGlow: U.uGlow },
      vertexShader: /* glsl */`
        uniform float uExcite, uOpen, uGlow; attribute vec2 aQ, aA; attribute vec3 aC; attribute vec4 aB;
        varying vec2 vQ; varying vec3 vC; varying vec3 vK;
        void main(){
          float kind = aA.x, size = aA.y, s = aB.z, t = uTime;
          vec3 p = position; float al = 1.;
          float h1 = fract(s*91.7), h2 = fract(s*47.3), h3 = fract(s*13.1);
          if (kind < .5) { al = .9+.1*sin(t*5.+s*30.); p += normalize(cameraPosition-p)*aB.x; }
          else if (kind < 1.5) { float r = max(aB.x,.4); p += vec3(sin(t*.23+s*40.), sin(t*.17+s*20.)*.8, cos(t*.19+s*30.))*r; al = .5+.5*sin(t*(1.+h1)+s*50.); }
          else if (kind < 2.5) { float k = fract(t*(.15+h1*.25)*(aB.y > 0. ? 1.4 : .8)+s); float an = h2*6.283+t*.4;
            p += vec3(cos(an)*aB.y*h3 + sin(t*2.+s*30.)*.2*k, k*aB.x, sin(an)*aB.y*h3); al = smoothstep(0.,.12,k)*(1.-smoothstep(.5,1.,k))*(.65+.35*sin(t*9.+s*60.)); size *= 1.-k*.5; }
          else if (kind < 3.5) { float k = fract(t*(.2+h1*.3)+s); al = pow(max(sin(k*3.1416),0.), 6.); size *= .5+al*.7; }
          else if (kind < 4.5) { float an = t*(.5+h1*.6)+s*6.283; p += vec3(cos(an)*aB.y, (h2-.5)*aB.x + sin(t*1.3+s*20.)*.2, sin(an)*aB.y); al = .6+.4*sin(t*4.+s*70.); }
          else if (kind < 5.5 || (kind > 6.5 && kind < 7.5)) { float k = fract(t*(.06+h1*.06)+s);
            p += vec3(sin(t*.8+s*40.)*.5 + k*aB.y, -k*aB.x, cos(t*.7+s*30.)*.5); al = smoothstep(0.,.08,k)*(1.-smoothstep(.9,1.,k)); }
          else if (kind < 6.5) { float k = fract(t*.12+s); p += vec3(sin(k*5.+s*30.)*.4*k, k*aB.x, cos(k*4.+s*20.)*.4*k); size *= .4+k*1.3; al = smoothstep(0.,.2,k)*(1.-smoothstep(.3,1.,k)); }
          else if (kind < 8.5) { float an = t*(.2+h1*.2)+s*6.283; p += vec3(cos(an)*aB.y, sin(t*.7+s*20.)*aB.x, sin(an*1.3)*aB.y); al = .6+.4*sin(t*2.+s*40.); }
          else { p += normalize(cameraPosition-p)*aB.x; al = .85+.15*sin(t*.8+s*9.); }
          if (aB.w > 2.5) al *= uOpen; else if (aB.w > 1.5) al *= uExcite; else if (aB.w > .5) al *= (1.+uExcite*1.5)*uGlow; else if (aB.w < -.5) al *= 1.-uOpen;
          vec4 mv = viewMatrix*vec4(p,1.);
          float d = -mv.z, rr = max(size, d*.0018);
          al *= (size/rr)*smoothstep(1.5, 5., d);
          mv.xy += aQ*rr;
          vQ = aQ; vC = aC; vK = vec3(kind, al, s);
          gl_Position = al < .003 ? vec4(2.,2.,2.,1.) : projectionMatrix*mv;
        }`,
      fragmentShader: /* glsl */`
        varying vec2 vQ; varying vec3 vC; varying vec3 vK;
        void main(){
          float r = length(vQ); if (r > 1.) discard;
          float kind = floor(vK.x+.5), a;
          if (kind < .5) { a = 1.-r; a = a*a*a; }
          else if (kind > 2.5 && kind < 4.5) { vec2 q = abs(vQ); a = (1.-smoothstep(0.,.4,r)) + max(0., 1.-(q.x*9.+q.y)) + max(0., 1.-(q.y*9.+q.x)); }
          else if (kind > 5.5 && kind < 6.5) { float n = texture2D(uNoise, vQ*.3+vK.z*7.-vec2(0.,uTime*.05)).r; a = 1.-smoothstep(0.,1.,r+(n-.5)*.6)*(1.-r)*vK.y; gl_FragColor = vec4(vC*a, a); return; }
          else if (kind > 6.5 && kind < 7.5) { a = (1.-smoothstep(.3,1.,r))*vK.y*.9; gl_FragColor = vec4(vC*a, a*.8); return; }
          else if (kind > 8.5) { float an = atan(vQ.y, vQ.x); float ray = texture2D(uNoise, vec2(an*.6+uTime*.01, vK.z)).r*texture2D(uNoise, vec2(an*1.3-uTime*.013, .5)).g; a = (smoothstep(.1,.5,ray)*.8+.2)*(1.-r)*(1.-r); }
          else if (kind > 7.5) { a = 1.-r; a = a*a*a + (1.-smoothstep(.1,.22,r)); }
          else { a = 1.-r; a *= a; }
          gl_FragColor = vec4(vC*max(a*vK.y, 0.), 0.);
        }`,
    });
    return fxMesh(g, m, 7);
  }
}

// ---------------------------------------------------------------- mist
/** Low drifting mist. list: [{x,y,z,w,h,a,flat}]. Flat cards lie on the ground. */
export function mist(list, U, col, { drift = 1, gain = 1 } = {}) {
  const R = rng(21);
  const g = quads(list.length, { aD: 4, aE: 2 }, (i) => { const m = list[i]; return { p: [m.x, m.y, m.z], aD: [m.w, m.h ?? m.w, m.a ?? 0.3, R() * 10], aE: [m.flat ? 1 : 0, m.drift ?? drift] }; });
  const m = shader({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    uniforms: { uC: { value: col3(col) }, uGain: { value: gain }, uExcite: U.uExcite },
    vertexShader: /* glsl */`
      attribute vec2 aQ, aE; attribute vec4 aD; varying vec2 vQ; varying vec3 vI; varying vec3 vW;
      void main(){
        vec3 c = position + vec3(sin(uTime*.11+aD.w*3.)*1.6, 0., cos(uTime*.09+aD.w*2.)*.8)*aE.y;
        vec3 toC = cameraPosition - c; vec3 rt = normalize(vec3(toC.z, 0., -toC.x) + vec3(1e-5,0.,0.));
        vW = aE.x > .5 ? c + vec3(aQ.x*aD.x, 0., aQ.y*aD.y) : c + rt*aQ.x*aD.x + vec3(0., aQ.y*aD.y, 0.);
        vQ = aQ; vI = vec3(aD.zw, aE.x);
        gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uC; uniform float uGain, uExcite; varying vec2 vQ; varying vec3 vI; varying vec3 vW;
      void main(){
        float r = max(1.-length(vQ),0.);
        vec2 w = vI.z > .5 ? vW.xz*.05 : vec2(vQ.x*.4+vI.y, vQ.y*.2+vI.y);
        float n = texture2D(uNoise, w+vec2(uTime*.012, uTime*.004)+vI.y).r*.65 + texture2D(uNoise, w*2.3-vec2(uTime*.017,0.)).g*.35;
        float a = smoothstep(0.,.8,r)*smoothstep(.25,.75,n)*vI.x*uGain*(1.+uExcite*.5);
        a *= smoothstep(3.,10.,length(vW-cameraPosition));
        if (vI.z < .5) a *= smoothstep(-.2, .6, vW.y);
        gl_FragColor = vec4(uC*(.85+.3*n), clamp(a,0.,1.));
      }`,
  });
  return fxMesh(g, m, 5);
}

// ---------------------------------------------------------------- bursts
/**
 * One-shot particle burst driven by uT (0..1). Particles fly out from the origin.
 * mode 0 radial, 1 upward fountain, 2 inward swirl, 3 ring on the ground.
 */
export function burst({ n = 120, col = 0xffffff, col2 = col, k = 2.5, r = 5, up = 2, size = 0.12, mode = 0, grav = 0, solid = false, seed = 3, stretch = 1 }) {
  const R = rng(seed); n = count(n, 12);
  const g = quads(n, { aD: 4, aC: 3 }, (i) => {
    const a = R() * 6.283, y = R();
    return { p: [Math.cos(a), y, Math.sin(a)], aD: [R(), R(), 0.5 + R(), R()], aC: rgbA(isList(col) ? col[i % col.length] : i % 2 ? col2 : col, k) };
  });
  const m = shader({
    ...PREMUL, uniforms: { uT: { value: 1 }, uP: { value: new THREE.Vector4(r, up, size, grav) }, uM: { value: new THREE.Vector3(mode, solid ? 1 : 0, stretch) } },
    vertexShader: /* glsl */`
      attribute vec2 aQ; attribute vec4 aD; attribute vec3 aC; uniform float uT; uniform vec4 uP; uniform vec3 uM;
      varying vec2 vQ; varying vec3 vC; varying float vA;
      vec3 at(float t){
        float e = 1.-(1.-t)*(1.-t)*(1.-t), sp = .4+.6*aD.x;
        vec3 d = vec3(position.x, position.y*1.2-.2, position.z);
        vec3 p;
        if (uM.x < .5) p = normalize(d)*uP.x*sp*e + vec3(0., uP.y*t, 0.);
        else if (uM.x < 1.5) p = vec3(position.x, 0., position.z)*uP.x*sp*e + vec3(0., uP.y*(.5+position.y)*e, 0.);
        else if (uM.x < 2.5) { float an = atan(position.z,position.x)+t*5.; float rr = uP.x*sp*(1.-t*.85); p = vec3(cos(an)*rr, uP.y*position.y + t*uP.y*.6, sin(an)*rr); }
        else p = vec3(position.x, 0., position.z)*uP.x*(.8+.2*aD.x)*e + vec3(0., uP.y*position.y*sin(t*3.14), 0.);
        p.y -= uP.w*t*t;
        return p;
      }
      void main(){
        float t = clamp((uT - aD.y*.25)/.75, 0., 1.);
        vec4 mv = modelViewMatrix*vec4(at(t),1.);
        vec4 mv2 = modelViewMatrix*vec4(at(max(t-.04,0.)),1.);
        vec2 dir = mv.xy-mv2.xy; dir = length(dir) > 1e-4 ? normalize(dir) : vec2(0.,1.);
        float s = uP.z*aD.z*(1.-t*.6);
        if (uM.y > .5) s = uP.z*aD.z*(.5+t*1.2);
        mv.xy += (vec2(-dir.y, dir.x)*aQ.x + dir*aQ.y*uM.z)*s;
        vQ = aQ; vC = aC; vA = step(.001,t)*(1.-smoothstep(.55,1.,t))*smoothstep(0.,.05,t);
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uM; varying vec2 vQ; varying vec3 vC; varying float vA;
      void main(){
        float r = length(vQ); if (r > 1.) discard;
        if (uM.y > .5) { float a = (1.-smoothstep(.3,1.,r))*vA*.6; gl_FragColor = vec4(vC*(.8+.3*vQ.y)*a, a); return; }
        float a = (1.-r); a = a*a*1.5; gl_FragColor = vec4(vC*a*vA, 0.);
      }`,
  });
  const o = fxMesh(g, m, 8); o.visible = false;
  o.set = (t, x, y, z) => { m.uniforms.uT.value = t; o.visible = t > 0 && t < 1; if (x !== undefined) o.position.set(x, y, z); };
  return o;
}

// ---------------------------------------------------------------- cloth
/** Hanging banners and flying flags with a painted emblem mask. */
export class Cloth {
  constructor() { this.P = []; this.N = []; this.T = []; this.A = []; this.C = []; this.I = []; this.R = rng(12); }
  _grid(nu, nv, fn, col, A) {
    const base = this.P.length / 3, k = rgbA(col);
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const [p, n, u, v] = fn(i / nu, j / nv); this.P.push(...p); this.N.push(...n); this.T.push(u, v); this.A.push(...A); this.C.push(...k); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i; this.I.push(a, a + nu + 1, a + nu + 2, a, a + nu + 2, a + 1); }
  }
  /** Banner hanging from its top center. tile picks one of the four emblems. */
  hang(x, y, z, ry, w, h, col, tile = 0, amp = 1) {
    const c = Math.cos(ry), s = Math.sin(ry);
    this._grid(6, 12, (u, v) => { const lx = (u - 0.5) * w; return [[x + lx * c, y - v * h, z - lx * s], [s, 0, c], u, v]; }, col, [this.R() * 6.28, tile, h / w, amp * h * 0.06]);
  }
  /** Flag flying from a pole at (x,y,z) toward direction ry. */
  flag(x, y, z, ry, w, h, col, tile = 0, amp = 1) {
    const c = Math.cos(ry), s = Math.sin(ry);
    this._grid(10, 4, (u, v) => [[x + u * w * c, y - v * h, z - u * w * s], [s, 0, c], v, u], col, [this.R() * 6.28, tile + 10, w / h, amp * w * 0.12]);
  }
  /** paint(g, i, S) draws emblem i in white on black, S x S. tail: 0 point, 1 swallow, 2 ragged, 3 straight. */
  build(U, paint, { trim = 0xe8b04a, ink = trim, tail = 0, lift = 0 } = {}) {
    if (!this.P.length) return null;
    const S = 256, cv = document.createElement('canvas'); cv.width = S * 4; cv.height = S;
    const g = cv.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, S * 4, S);
    for (let i = 0; i < 4; i++) { g.save(); g.translate(i * S + S / 2, S / 2); g.beginPath(); g.rect(-S / 2 + 4, -S / 2 + 4, S - 8, S - 8); g.clip(); g.fillStyle = g.strokeStyle = '#fff'; g.lineCap = g.lineJoin = 'round'; paint(g, i, S * 0.42); g.restore(); }
    const tex = new THREE.CanvasTexture(cv);
    const geo = new THREE.BufferGeometry();
    for (const [n, a, w] of [['position', this.P, 3], ['normal', this.N, 3], ['uv', this.T, 2], ['aA', this.A, 4], ['color', this.C, 3]]) geo.setAttribute(n, new THREE.Float32BufferAttribute(a, w));
    geo.setIndex(this.I); geo.computeBoundingSphere();
    const W = `bool fl = aA.y > 9.; float wv = fl ? uv.y : uv.y*uv.y*.8+uv.y*.2; float ph = uTime*(fl ? 5. : 2.2) + aA.x - uv.y*(fl ? 6. : 4.5) + uv.x*1.3; float gust = .6+.4*sin(uTime*.7+aA.x*2.);`;
    const m = toon({
      vertexColors: true, key: 'lg-cloth', side: THREE.DoubleSide, soft: 0.3, trans: 0.5, amb: 1.2,
      uniforms: { ...U, uEm: { value: tex }, uTrim: { value: col3(trim) }, uInk: { value: col3(ink) }, uTail: { value: new THREE.Vector2(tail, lift) } },
      vhead: 'uniform float uExcite; attribute vec4 aA; varying vec4 vA; varying vec2 vUv; varying vec3 vNw;',
      vnorm: `{ ${W} objectNormal = normalize(objectNormal + vec3(cos(ph)*.35*wv, sin(ph)*.4*wv, sin(ph*.7)*.3*wv)); }`,
      vert: `vA = aA; vUv = uv; vNw = normal; { ${W}
        float amp = aA.w*wv*gust*(1.+uExcite);
        transformed += normal*amp*(sin(ph)*.8 + (fl ? 0. : .5) + sin(ph*2.3+uv.x*3.)*.25);
        transformed += vec3(normal.z,0.,-normal.x)*amp*.3*sin(ph*.6);
        transformed.y += amp*.2*(sin(ph)+1.); }`,
      fhead: LIGHT_GLSL + 'uniform sampler2D uEm; uniform vec3 uTrim, uInk; uniform vec2 uTail; varying vec4 vA; varying vec2 vUv; varying vec3 vNw;',
      frag: /* glsl */`
        vec2 u = vUv; float asp = vA.z, x = abs(u.x-.5)*2.; bool fl = vA.y > 9.; float tile = mod(vA.y, 10.);
        float cut = uTail.x < .5 ? 1.-.13*x : uTail.x < 1.5 ? .86+.14*x : uTail.x < 2.5 ? .9+.1*hdHash(vec2(floor(u.x*9.), vA.x)) - .05*abs(fract(u.x*9.)-.5) : 1.;
        if (fl) cut = 1.-.18*(1.-x);
        float edge = (cut-u.y)*asp*2.;
        if (edge < 0.) discard;
        if (uTail.x > 1.5 && uTail.x < 2.5 && !fl && texture2D(uNoise, u*vec2(.6,1.2)+vA.x).r + (1.-u.y)*.9 < .62) discard;
        vec3 c = diffuseColor.rgb*(.9+.14*sin(u.x*16.+vA.x+u.y*2.))*(1.08-u.y*.25);
        float aa = max(fwidth(u.x)*2., .004), d = min(1.-x, edge);
        float trim = smoothstep(.08-aa,.08+aa,d)*(1.-smoothstep(.17-aa,.17+aa,d));
        trim = max(trim, 1.-smoothstep(.1-aa,.1+aa,u.y*asp*2.));
        vec2 e = fl ? vec2((u.y-.42)*asp*1.5, (.5-u.x)*1.5) : vec2((u.x-.5)*1.35, (.36-u.y)*asp*1.35);
        e += .5;
        float em = (e.x > 0. && e.x < 1. && e.y > 0. && e.y < 1.) ? texture2D(uEm, vec2((e.x+floor(tile+.5))*.25, e.y)).r : 0.;
        if (!fl) { vec2 q = vec2((u.x-.5)*2., (u.y-.36)*asp*2.-1.25); float dm = abs(q.x)+abs(q.y); trim = max(trim, 1.-smoothstep(.16-aa,.16+aa,dm)); trim = max(trim, (1.-smoothstep(.04,.04+aa,abs(q.y)))*step(.3,abs(q.x))*step(abs(q.x),.6)); }
        c = mix(c, uInk, em); c = mix(c, uTrim, trim);
        diffuseColor.rgb = c;`,
      outc: 'outgoingLight = hlAir(outgoingLight + diffuseColor.rgb*(hlLight(vHdW, normalize(vNw)) + uTail.y), vHdW);',
    });
    return new THREE.Mesh(geo, m);
  }
}

// ---------------------------------------------------------------- backdrops and portals
/** Sky dome. `body` receives vec3 D and sets vec3 c. */
export function dome(U, body, { r = 300, uniforms = {}, head = '' } = {}) {
  const m = shader({
    side: THREE.BackSide, depthWrite: false, uniforms: { ...U, ...uniforms },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); gl_Position = p.xyww; }',
    fragmentShader: `uniform float uExcite, uOpen; varying vec3 vD; ${head}
      float stars(vec3 D, float sc){ vec2 g = vec2(atan(D.x,D.z), asin(clamp(D.y,-1.,1.)))*sc; vec2 i = floor(g); float h = hdHash(i); vec2 o = fract(g)-.5-(vec2(hdHash(i+3.),hdHash(i+7.))-.5)*.6; return step(.93,h)*(1.-smoothstep(0.,.12,length(o)))*(.6+.4*sin(uTime*2.+h*90.)); }
      void main(){ vec3 D = normalize(vD); vec3 c = vec3(0.); ${body} gl_FragColor = vec4(c,1.); }`,
  });
  const o = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 16), m); o.frustumCulled = false; o.renderOrder = -10; return o;
}

/** Glowing passage behind a door. Outline in XY; brightness follows uOpen. */
export function portal(U, pts, col, col2 = 0xffffff, k = 1.6) {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), x1 = Math.max(...xs), y1 = Math.max(...ys);
  const g = new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))));
  const m = shader({
    uniforms: { uOpen: U.uOpen, uA: { value: col3(col, k) }, uB: { value: col3(col2, k * 1.3) }, uS: { value: new THREE.Vector2(x1, y1) } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float uOpen; uniform vec3 uA, uB; uniform vec2 uS; varying vec2 vP;
      void main(){
        vec2 q = vec2(vP.x/uS.x, (vP.y/uS.y-.4)*1.6); float r = length(q), an = atan(q.y,q.x);
        float n = texture2D(uNoise, vec2(an*.5+r*.3-uTime*.05, r*.4+uTime*.08)).r;
        float ray = texture2D(uNoise, vec2(an*.8, uTime*.02)).g;
        vec3 c = mix(uB, uA, smoothstep(.0,1.1,r+(n-.5)*.4))*(.8+.4*ray);
        gl_FragColor = vec4(mix(vec3(.01,.01,.02)+uA*.03*n, c, uOpen), 1.);
      }`,
  });
  return new THREE.Mesh(g, m);
}

/** Additive light spilling from a doorway onto the floor. */
export function spill(U, w, len, col, k = 0.5) {
  const g = new THREE.PlaneGeometry(w * 1.8, len).rotateX(-Math.PI / 2).translate(0, 0.04, len / 2);
  const m = shader({
    ...ADD, uniforms: { uOpen: U.uOpen, uC: { value: col3(col, k) } },
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float uOpen; uniform vec3 uC; varying vec2 vU;
      void main(){ float t = clamp(1.-vU.y,0.,1.), x = abs(vU.x-.5)*1.8; float w = .5+t*.35; float a = (1.-smoothstep(w*.6,w,x))*pow(1.-t,1.6); gl_FragColor = vec4(uC*a*uOpen,1.); }`,
  });
  return fxMesh(g, m, 4);
}

/** Rotating seal sigil, additive. paint(g, S) draws white on transparent. */
export function sigil(paint, col, k = 2, S = 512) {
  const cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d'); g.translate(S / 2, S / 2); g.strokeStyle = g.fillStyle = '#fff'; g.lineCap = g.lineJoin = 'round'; g.shadowColor = '#fff'; g.shadowBlur = S * 0.02;
  paint(g, S * 0.46);
  const m = shader({
    ...ADD, uniforms: { uMap: { value: new THREE.CanvasTexture(cv) }, uC: { value: col3(col, k) }, uA: { value: 1 }, uSpin: { value: 0.3 } },
    vertexShader: 'varying vec2 vU; void main(){ vU = uv-.5; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform sampler2D uMap; uniform vec3 uC; uniform float uA, uSpin; varying vec2 vU;
      void main(){ float a = uTime*uSpin; vec2 q = mat2(cos(a),sin(a),-sin(a),cos(a))*vU+.5; float m = texture2D(uMap,q).a; gl_FragColor = vec4(uC*m*uA*(.85+.15*sin(uTime*3.)),1.); }`,
  });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); o.renderOrder = 6; return o;
}

/** Generic rune circle for sigils. */
export function runeCircle(g, R, n = 12, inner) {
  g.lineWidth = R * 0.035; for (const r of [1, 0.8, 0.76]) { g.beginPath(); g.arc(0, 0, R * r * 0.97, 0, 7); g.stroke(); }
  const rnd = rng(n * 7); g.lineWidth = R * 0.025;
  for (let i = 0; i < n * 2; i++) {
    g.save(); g.rotate((i / (n * 2)) * Math.PI * 2); g.translate(0, -R * 0.885); const s = R * 0.045;
    g.beginPath(); g.moveTo((rnd() - 0.5) * s * 2, -s); g.lineTo((rnd() - 0.5) * s * 2, s); g.moveTo(-s, (rnd() - 0.5) * s); g.lineTo(s, (rnd() - 0.5) * s * 1.5); g.stroke(); g.restore();
  }
  g.lineWidth = R * 0.03;
  if (inner) inner(g, R * 0.72);
  else { g.beginPath(); for (let i = 0; i <= n; i++) { const a = ((i * (n % 2 ? 3 : 5)) / n) * Math.PI * 2; g.lineTo(Math.cos(a) * R * 0.74, Math.sin(a) * R * 0.74); } g.stroke(); }
}
