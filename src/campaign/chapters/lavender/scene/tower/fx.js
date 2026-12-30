import * as THREE from 'three';
import { shader, QUALITY } from '../../../../../hd/shared.js';
import { rgb } from '../../../../../hd/town/kit.js';
import { COMMON } from './mat.js';

// Batched atmosphere: flames, halos, motes and wisps in one additive draw, mist and incense in one
// blended draw, and moonlight shafts in a third.

export const count = (n) => Math.max(1, Math.round(n * QUALITY.k));
export const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };

export const K_HALO = 0, K_FLAME = 1, K_MOTE = 2, K_WISP = 3, K_STAR = 4;

/** Collects billboards: position, color, (kind, size, seed, bay), and four free params. */
export class Sprites {
  constructor() { this.P = []; this.C = []; this.D = []; this.E = []; this.n = 0; }
  add(kind, x, y, z, size, col, k = 1, e = [0, 0, 0, 0], bay = 0, seed) {
    const c = rgb(col), s = seed ?? (this.n * 0.6180339) % 1;
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      this.P.push(x, y, z); this.C.push(c[0] * k, c[1] * k, c[2] * k, kind); this.D.push(a, b, size, s + bay * 2); this.E.push(e[0], e[1], e[2], e[3]);
    }
    this.n++;
  }
  geometry() {
    const g = new THREE.BufferGeometry(), I = new Uint32Array(this.n * 6);
    for (let i = 0; i < this.n; i++) I.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
    g.setAttribute('aC', new THREE.Float32BufferAttribute(this.C, 4));
    g.setAttribute('aD', new THREE.Float32BufferAttribute(this.D, 4));
    g.setAttribute('aE', new THREE.Float32BufferAttribute(this.E, 4));
    g.setIndex(new THREE.BufferAttribute(I, 1));
    return g;
  }
}

export function fxMesh(g, m, order = 10) { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; return o; }

const HEAD = COMMON + /* glsl */`
attribute vec4 aC; attribute vec4 aD; attribute vec4 aE;
varying vec2 vQ; varying vec4 vC; varying vec2 vK;
// path of a wandering wisp
vec3 wispAt(vec3 c, vec4 e, float s, float t){
  float a = t*e.z + s*40.;
  return c + vec3(sin(a)*e.x + sin(a*2.3+s*9.)*e.x*.25, sin(a*1.7+s*5.)*.35 + sin(t*2.1+s*20.)*.06, cos(a*.8+s*3.)*e.y);
}`;

/**
 * Additive sprites. e per kind: halo (flicker, blink, -, -); flame (height ratio, -, -, -);
 * mote (rise, drift, speed, -); wisp (rangeX, rangeZ, speed, trail index).
 */
export function glowSprites(U, S) {
  return fxMesh(S.geometry(), shader({
    uniforms: U, ...ADD,
    vertexShader: HEAD + /* glsl */`
      void main(){
        float kind = aC.w, bay = floor(aD.w*.5), s = fract(aD.w*.5)*2.;
        float keep = 1.-twBay(bay);
        vec3 p = position; vec2 sz = vec2(aD.z); float k = 1.;
        float ph = s*6.283;
        if (kind < .5) {
          k = mix(.92+.08*sin(uTime*1.3+ph), .86+.14*sin(uTime*11.+ph*7.)*sin(uTime*6.3+ph*3.), aE.x);
          if (aE.y > 0.) k = .1+.9*smoothstep(.35,.6,.5+.5*sin(uTime*3.2+aE.y*6.283));
        } else if (kind < 1.5) {
          float f = sin(uTime*13.+ph*9.)*.5+sin(uTime*7.7+ph*4.)*.5;
          sz = vec2(aD.z*(1.-f*.06), aD.z*aE.x*(1.+f*.12));
          p.y += sz.y*.75; p.x += f*aD.z*.12;
          k = .9+.1*f;
        } else if (kind < 2.5 || kind > 3.5) {
          float sp = aE.z, life = fract(uTime*.06*sp + s*7.31);
          p.y += (life-.5)*aE.x;
          p.x += sin(uTime*.5*sp+ph*3.)*aE.y; p.z += cos(uTime*.41*sp+ph*5.)*aE.y;
          k = smoothstep(0.,.2,life)*(1.-smoothstep(.7,1.,life))*(.6+.4*sin(uTime*(2.+sp*2.)+ph*11.));
        } else {
          float tr = aE.w;
          p = wispAt(position, aE, s, uTime - tr*.045);
          float vis = .35+.65*smoothstep(-.6,.4,sin(uTime*.23+ph*5.));
          k = vis*(tr < .5 ? 1. : .3*(1.-tr/14.))*uTwMood.x*(.85+.15*sin(uTime*5.+ph));
          sz *= (1.-tr*.055);
          if (tr < .5) sz.y *= 1.6;
        }
        vec4 mv = viewMatrix*vec4(p,1.); float d = -mv.z;
        if (kind < .5) mv.z += min(aD.z*.4, max(d-1.,0.)*.5);
        if (kind > 1.5 && kind < 2.5) { float m = max(sz.x, d*.0025); k *= sz.x/m; sz = vec2(m); }
        mv.xy += aD.xy*sz;
        vC = vec4(aC.rgb*k*keep*smoothstep(1.,3.5,d)*mix(.4,1.,twFogK(p)), kind);
        vQ = aD.xy; vK = vec2(s, aE.w);
        gl_Position = projectionMatrix*mv;
        if (k*keep < .003) gl_Position = vec4(2.,2.,2.,1.);
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vQ; varying vec4 vC; varying vec2 vK;
      void main(){
        float kind = vC.w, r = length(vQ); vec3 c;
        if (kind < .5) { float a = max(1.-r,0.); c = vC.rgb*a*a*(.55+.45*a); }
        else if (kind < 1.5) {
          // teardrop
          vec2 q = vQ; q.x += sin(uTime*12.+vK.x*30.+q.y*2.)*.12*(q.y+1.)*.5;
          float y = q.y*.5+.5;
          float w = .62*sin(3.1416*pow(clamp(y,0.,1.),.62));
          float d = abs(q.x)/max(w,.001);
          float a = (1.-smoothstep(.55,1.,d))*step(y,.99);
          float core = (1.-smoothstep(.1,.7,d))*(1.-smoothstep(.15,.7,y));
          c = vC.rgb*a*(1.+core) + vec3(1.,.95,.85)*core*a*1.2;
        } else if (kind < 2.5) { float a = max(1.-r,0.); c = vC.rgb*a*a*1.5; }
        else if (kind < 3.5) {
          vec2 q = vQ;
          if (vK.y < .5) { float y = q.y*.5+.5; q.x += sin(uTime*6.+vK.x*20.+y*4.)*.15*y; q.x /= mix(1., .45, smoothstep(.35,1.,y)); }
          float d = length(q);
          float a = max(1.-d,0.);
          float core = 1.-smoothstep(.0,.4,d);
          c = vC.rgb*(a*a*1.3) + mix(vC.rgb, vec3(1.), .45)*core*core*(vK.y < .5 ? 1.5 : .0);
        } else {
          vec2 q = abs(vQ); float a = max(1.-r*2.4,0.) + max(1.-q.x*8.-q.y,0.) + max(1.-q.y*8.-q.x,0.);
          c = vC.rgb*a*step(r,1.);
        }
        gl_FragColor = vec4(hdDim(c), 1.);
      }`,
  }), 12);
}

/** Blended smoke. kind 0: ground mist (e: drift x, drift z, alpha, flatness); kind 1: incense (e: rise, phase, alpha, sway). */
export function smokeSprites(U, S) {
  return fxMesh(S.geometry(), shader({
    uniforms: U, transparent: true, depthWrite: false,
    vertexShader: HEAD + /* glsl */`
      varying vec3 vW;
      void main(){
        float kind = aC.w, s = fract(aD.w*.5)*2., ph = s*6.283;
        vec3 p = position; float a = aE.z, r = aD.z; vec4 mv;
        if (kind < .5) {
          float life = fract(uTime*.035 + s*3.7);
          p.xz += aE.xy*(life-.5)*2.;
          p.x += sin(uTime*.2+ph)*.4;
          a *= smoothstep(0.,.3,life)*(1.-smoothstep(.65,1.,life))*uTwMood.z;
          // lie mostly flat, tilted a little toward the eye
          vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
          vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
          vec3 fwd = normalize(cross(right, vec3(0.,1.,0.))+1e-4);
          vec3 w = p + right*aD.x*r + mix(-fwd, up, aE.w)*aD.y*r*mix(.8,.45,aE.w);
          w.y = max(w.y, .05);
          mv = viewMatrix*vec4(w,1.); vW = w;
          // thin out around the player
          a *= mix(.45, 1., smoothstep(1.,4.,length(p.xz-uPushers[0].xz)));
        } else {
          float life = fract(uTime*.16 + aE.y);
          p.y += life*aE.x;
          float sw = aE.w*life*life;
          p.x += sin(life*7.+ph+uTime*.6)*sw + life*life*.35; p.z += cos(life*5.+ph*2.+uTime*.5)*sw*.7;
          r *= .35+life*1.8;
          a *= smoothstep(0.,.12,life)*(1.-smoothstep(.35,1.,life));
          mv = viewMatrix*vec4(p,1.); mv.xy += aD.xy*r; vW = p;
        }
        float d = -mv.z;
        vC = vec4(aC.rgb, a*smoothstep(2.,6.,d));
        vQ = aD.xy; vK = vec2(s, kind);
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vQ; varying vec4 vC; varying vec2 vK; varying vec3 vW;
      void main(){
        float r = length(vQ);
        vec2 uv = vK.y < .5 ? vW.xz*.09 + vec2(uTime*.012, uTime*.004) + vK.x : vQ*.25 + vK.x*3. + vec2(0., -uTime*.05);
        float n = texture2D(uNoise, uv).r*.65 + texture2D(uNoise, uv*2.3+.3).g*.35;
        float a = (1.-smoothstep(.2, 1., r + (n-.5)*.8)) * (1.-smoothstep(.75, 1., r));
        a *= vK.y < .5 ? .25+smoothstep(.3,.7,n)*1.2 : .6+.6*n;
        gl_FragColor = vec4(hdDim(vC.rgb), clamp(a*vC.a, 0., 1.));
      }`,
  }), 11);
}

/** Moonlight shafts: prisms from a window rectangle down to the floor. */
export class Shafts {
  constructor() { this.P = []; this.C = []; this.D = []; this.I = []; this.n = 0; }
  /** a0,a1: bottom corners of the window; up: vector to the top; dir: vector from window to floor. */
  add(a0, a1, up, dir, col, k, bay = 0) {
    const c = rgb(col).map((v) => v * k), seed = (this.n * 0.0137) % 1;
    const V = (p, q, t) => [p[0] + up[0] * q + dir[0] * t, p[1] + up[1] * q + dir[1] * t, p[2] + up[2] * q + dir[2] * t];
    const L = (u, q, t) => V([a0[0] + (a1[0] - a0[0]) * u, a0[1] + (a1[1] - a0[1]) * u, a0[2] + (a1[2] - a0[2]) * u], q, t);
    const sheet = (u0, q0, u1, q1, w) => {
      const b = this.n;
      for (const [u, q, t, e] of [[u0, q0, 0, 0], [u1, q1, 0, 1], [u1, q1, 1, 1], [u0, q0, 1, 0]]) { this.P.push(...L(u, q, t)); this.C.push(c[0] * w, c[1] * w, c[2] * w); this.D.push(e, t, seed + u * 0.3 + q * 0.7, bay); }
      this.I.push(b, b + 1, b + 2, b, b + 2, b + 3); this.n += 4;
    };
    const n = QUALITY.low ? 3 : 5;
    for (let i = 0; i < n; i++) { const u = (i + 0.5) / n; sheet(u, 0, u, 1, 0.8); }
    for (let i = 0; i < n; i++) { const q = (i + 0.5) / n; sheet(0, q, 1, q, 0.8); }
  }
  mesh(U) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3));
    g.setAttribute('aD', new THREE.Float32BufferAttribute(this.D, 4));
    g.setIndex(this.I);
    return fxMesh(g, shader({
      uniforms: U, vertexColors: true, ...ADD, side: THREE.DoubleSide,
      vertexShader: COMMON + /* glsl */`attribute vec4 aD; varying vec3 vW; varying vec3 vC; varying vec3 vD;
        void main(){ vW = position; vD = aD.xyz; vC = color*mix(1., .35, twBay(aD.w))*uTwMood.y; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }`,
      fragmentShader: /* glsl */`varying vec3 vW; varying vec3 vC; varying vec3 vD;
        void main(){
          float e = sin(3.1416*clamp(vD.x,0.,1.));
          float s = texture2D(uNoise, vec2(vD.x*.6+vD.z, vD.z+uTime*.008)).r;
          float dust = texture2D(uNoise, vW.xz*.1+vW.y*.07+vec2(uTime*.01)).g;
          float along = smoothstep(0.,.08,vD.y)*(1.-smoothstep(.55,1.,vD.y));
          vec3 N = normalize(cross(dFdx(vW), dFdy(vW)));
          vec3 toC = cameraPosition-vW; float d = length(toC);
          float face = smoothstep(.05,.5,abs(dot(N,toC/d)));
          float k = e*e*(.4+1.1*s)*(.7+.6*dust)*along*face*smoothstep(2.,7.,d);
          gl_FragColor = vec4(hdDim(vC*k), 1.);
        }`,
    }), 11);
  }
}

/** One-shot burst of rising or scattering sparks, driven by uT (0..1). */
export function burst({ n = 80, col = 0xffe0a0, r = 2, rise = 4, spread = 1, size = 0.12, swirl = 2, k = 3, seed = 1 }) {
  const S = new Sprites(); let q = seed * 9301;
  const R = () => ((q = (q * 9301 + 49297) % 233280) / 233280);
  for (let i = 0, m = count(n); i < m; i++) S.add(i % 4 ? 0 : 1, 0, 0, 0, size * (0.6 + R() * 0.8), col, k, [R() * 6.283, Math.sqrt(R()) * r, R(), R()]);
  const uT = { value: 0 };
  const m = fxMesh(S.geometry(), shader({
    uniforms: { uT }, ...ADD,
    vertexShader: /* glsl */`uniform float uT; attribute vec4 aC; attribute vec4 aD; attribute vec4 aE; varying vec2 vQ; varying vec3 vC; varying float vS;
      void main(){
        float t = clamp((uT - aE.z*.35)/.65, 0., 1.);
        float e = 1.-(1.-t)*(1.-t);
        float a = aE.x + e*${swirl.toFixed(2)}*(.6+aE.w*.8);
        float rr = aE.y + e*${spread.toFixed(2)}*(.4+aE.w);
        vec3 p = vec3(cos(a)*rr, .1 + e*${rise.toFixed(2)}*(.5+aE.w*.8), sin(a)*rr);
        vec4 mv = modelViewMatrix*vec4(p,1.);
        float s = aD.z*(aC.w > .5 ? 2.4 : 1.)*(1.-t*.5);
        mv.xy += aD.xy*s;
        vC = aC.rgb*smoothstep(0.,.1,t)*(1.-smoothstep(.6,1.,t)); vQ = aD.xy; vS = aC.w;
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: /* glsl */`varying vec2 vQ; varying vec3 vC; varying float vS;
      void main(){ float r = length(vQ); float a = max(1.-r,0.); a *= a;
        if (vS > .5) { vec2 q = abs(vQ); a = max(1.-r*2.4,0.) + max(1.-q.x*8.-q.y,0.) + max(1.-q.y*8.-q.x,0.); }
        gl_FragColor = vec4(vC*a, 1.); }`,
  }), 14);
  m.visible = false; m.userData.t = uT;
  return m;
}

/** Soft vertical column of light. uK drives its strength. */
export function column(r0, r1, h, col, k = 0.5) {
  const g = new THREE.CylinderGeometry(r1, r0, h, 32, 1, true).translate(0, h / 2, 0);
  const uK = { value: k };
  const m = fxMesh(g, shader({
    uniforms: { uK, uCol: { value: new THREE.Color(col) } }, ...ADD, side: THREE.DoubleSide,
    vertexShader: /* glsl */`varying vec2 vU; varying vec3 vN; varying vec3 vW;
      void main(){ vU = uv; vN = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */`uniform float uK; uniform vec3 uCol; varying vec2 vU; varying vec3 vN; varying vec3 vW;
      void main(){
        vec3 V = normalize(cameraPosition-vW); float f = abs(dot(normalize(vN),V));
        float an = vU.x*6.2832; vec2 ring = vec2(cos(an),sin(an))*.4;
        float s = texture2D(uNoise, ring*1.5+vec2(0., vU.y*.3-uTime*.12)).r;
        float s2 = texture2D(uNoise, ring*3.+vec2(uTime*.02, vU.y*.5-uTime*.2)).g;
        float a = f*f*(1.-smoothstep(.1,1.,vU.y))*smoothstep(0.,.06,vU.y)*(.35+1.3*smoothstep(.3,.8,s*.6+s2*.4));
        gl_FragColor = vec4(uCol*a*uK, 1.);
      }`,
  }), 11);
  m.userData.k = uK;
  return m;
}

/** Expanding ring on the floor. */
export function ring(col, size = 12) {
  const g = new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2);
  const uT = { value: 1 };
  const m = fxMesh(g, shader({
    uniforms: { uT, uCol: { value: new THREE.Color(col) } }, ...ADD,
    vertexShader: 'varying vec2 vU; void main(){ vU = uv*2.-1.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: /* glsl */`uniform float uT; uniform vec3 uCol; varying vec2 vU;
      void main(){ float r = length(vU); float e = 1.-(1.-uT)*(1.-uT); float w = .04+.1*uT;
        float a = exp(-(r-e*.95)*(r-e*.95)/(w*w*.3)) + (1.-smoothstep(e*.3, e+.001, r))*.12*step(r,e);
        gl_FragColor = vec4(uCol*a*(1.-uT)*1.3, 1.); }`,
  }), 9);
  m.visible = false; m.userData.t = uT;
  return m;
}

/** Slow clouds far below the floor, seen past the outer walls. */
export function abyss(box, col) {
  const [x0, z0, x1, z1] = box, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const g = new THREE.PlaneGeometry(x1 - x0 + 120, z1 - z0 + 120).rotateX(-Math.PI / 2).translate(cx, -9, cz);
  return fxMesh(g, shader({
    uniforms: { uCol: { value: new THREE.Color(col) }, uC: { value: new THREE.Vector2(cx, cz) } }, ...ADD,
    vertexShader: 'varying vec3 vW; void main(){ vW = position; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: /* glsl */`uniform vec3 uCol; uniform vec2 uC; varying vec3 vW;
      void main(){ vec2 p = vW.xz;
        float a = texture2D(uNoise, p*.018+vec2(uTime*.004,0.)).r, b = texture2D(uNoise, p*.045-vec2(uTime*.006,uTime*.003)).g;
        float f = 1.-smoothstep(20.,70.,length(p-uC));
        gl_FragColor = vec4(uCol*smoothstep(.3,.8,a*.65+b*.35)*f, 1.); }`,
  }), 1);
}
