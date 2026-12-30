import * as THREE from 'three';
import { shader, toon, QUALITY } from '../../../../../hd/shared.js';
import { rng } from '../../../../../core.js';
import { LIGHT, CHAN } from './mat.js';

// Lightning, glows, spark bursts, the barrier field and banners. One draw call each.

const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };
const col3 = (c, k = 1) => { const o = new THREE.Color(c); return [o.r * k, o.g * k, o.b * k]; };
const attr = (g, n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
const fxMesh = (g, m, order = 6) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; return o; };

/**
 * Jagged arcs between fixed points, reshaped on the GPU many times a second.
 * ch 0 runs always; other channels follow uCh[ch].
 */
export class Arcs {
  constructor() { this.A = []; this.B = []; this.D = []; this.E = []; this.C = []; this.I = []; this.R = rng(77); }
  /** o: w width, amp jitter, rate reshapes/s, duty 0..1 share of time on, bow upward sag (negative rises), ch */
  add(a, b, col = 0x70c8ff, o = {}) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const n = Math.max(6, Math.min(22, Math.round(len * 5))), base = this.A.length / 3;
    const seed = o.seed ?? this.R() * 50, c = col3(col, o.k ?? 1);
    for (let i = 0; i <= n; i++) for (const s of [-1, 1]) {
      this.A.push(...a); this.B.push(...b);
      this.D.push(i / n, s, seed, o.amp ?? len * 0.12);
      this.E.push(o.w ?? 0.12, o.rate ?? 14, o.duty ?? 1, (o.ch || 0) + (o.bow || 0) * 0.1);
      this.C.push(...c);
    }
    for (let i = 0; i < n; i++) { const q = base + i * 2; this.I.push(q, q + 1, q + 3, q, q + 3, q + 2); }
  }
  /** A fan of free streamers leaving a point. */
  burst(p, r, n, col, o = {}) {
    for (let i = 0; i < n; i++) {
      const a = (o.a0 ?? 0) + ((i + this.R() * 0.6) / n) * (o.arc ?? Math.PI * 2), up = (o.up ?? 0.2) + (this.R() - 0.3) * 0.7, l = r * (0.7 + this.R() * 0.5);
      this.add(p, [p[0] + Math.cos(a) * l, p[1] + up * l, p[2] + Math.sin(a) * l], col, { duty: 0.35, amp: l * 0.22, w: 0.09, rate: 11 + i, ...o });
    }
  }
  build(u) {
    const g = new THREE.BufferGeometry();
    attr(g, 'position', this.A, 3); attr(g, 'aB', this.B, 3); attr(g, 'aD', this.D, 4); attr(g, 'aE', this.E, 4); attr(g, 'aC', this.C, 3);
    g.setIndex(this.I);
    const m = shader({
      ...ADD, uniforms: { uCh: u.uCh, uPow: u.uPow },
      vertexShader: /* glsl */`
        attribute vec3 aB; attribute vec4 aD; attribute vec4 aE; attribute vec3 aC;
        uniform vec3 uCh[${CHAN}]; uniform vec4 uPow;
        varying vec3 vC; varying float vS;
        float h1(float n){ return fract(sin(n) * 43758.5453); }
        vec3 h3(float n){ return vec3(h1(n), h1(n + 17.1), h1(n + 41.7)) * 2. - 1.; }
        vec3 at(float t, float tick, vec3 ax, vec3 s1, vec3 s2, float bow){
          float env = sin(t * 3.14159);
          float i = floor(t * 7.); float f = fract(t * 7.);
          vec3 lo = mix(h3(i + tick), h3(i + 1. + tick), f);
          vec3 hi = h3(floor(t * 40. + .5) * 3.1 + tick * 1.7);
          vec3 o = lo * .8 + hi * .35;
          vec3 p = mix(position, aB, t);
          p += (s1 * o.x + s2 * o.y) * aD.w * pow(env, .7);
          p.y -= bow * 4. * t * (1. - t);
          return p;
        }
        void main(){
          float ch = floor(aE.w + .5), bow = (aE.w - ch) * 10.;
          float tick = floor(uTime * aE.y + aD.z) * 7.13 + aD.z * 3.7;
          tick = mod(tick, 997.);
          float slot = floor(uTime * 2.6 + aD.z * 1.3);
          float on = step(h1(mod(slot, 311.) + aD.z), aE.z + uPow.x * .6);
          float gain = 1.;
          if (ch > .5) { vec3 c = uCh[int(ch)]; gain = max(c.r, max(c.g, c.b)); }
          vec3 ax = normalize(aB - position);
          vec3 s1 = normalize(cross(ax, abs(ax.y) > .9 ? vec3(1., 0., 0.) : vec3(0., 1., 0.)));
          vec3 s2 = cross(ax, s1);
          vec3 p = at(aD.x, tick, ax, s1, s2, bow);
          vec3 q = at(min(aD.x + .06, 1.), tick, ax, s1, s2, bow) - at(max(aD.x - .06, 0.), tick, ax, s1, s2, bow);
          vec3 side = normalize(cross(normalize(q + ax * .05), normalize(cameraPosition - p)));
          float vis = on * step(.01, gain);
          p += side * aD.y * aE.x * vis;
          vS = aD.y;
          vC = aC * gain * (.65 + .6 * h1(tick + 5.)) * (1. + uPow.x * .5);
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
        }`,
      fragmentShader: /* glsl */`
        varying vec3 vC; varying float vS;
        void main(){
          float d = abs(vS);
          float core = 1. - smoothstep(.08, .24, d);
          float glow = (1. - d) * (1. - d);
          gl_FragColor = vec4(hdDim(vC * glow * 1.3 + mix(vC, vec3(1.), .7) * core * 3.), 1.);
        }`,
    });
    return fxMesh(g, m, 8);
  }
}

/** Soft glows. kind 0 steady billboard, 1 flickering billboard, 2 flat pool on the floor, 3 rising mote. */
export class Glows {
  constructor() { this.P = []; this.Q = []; this.D = []; this.C = []; this.I = []; this.R = rng(9); }
  add(x, y, z, r, col, k = 0.5, kind = 0, ch = 0, push = 0.4) {
    const b = this.P.length / 3, c = col3(col, k), s = this.R() * 20;
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { this.P.push(x, y, z); this.Q.push(u, v, s); this.D.push(r, kind, ch, push); this.C.push(...c); }
    this.I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  motes(x, y, z, spread, rise, n, col, k = 2, size = 0.05, ch = 0) {
    n = Math.max(1, Math.round(n * QUALITY.k));
    for (let i = 0; i < n; i++) this.add(x + (this.R() - 0.5) * spread, y, z + (this.R() - 0.5) * spread, size * (0.6 + this.R() * 0.8), col, k, 3, ch, rise);
  }
  build(u) {
    const g = new THREE.BufferGeometry();
    attr(g, 'position', this.P, 3); attr(g, 'aQ', this.Q, 3); attr(g, 'aD', this.D, 4); attr(g, 'aC', this.C, 3); g.setIndex(this.I);
    const m = shader({
      ...ADD, uniforms: { uCh: u.uCh, uPow: u.uPow },
      vertexShader: /* glsl */`
        attribute vec3 aQ; attribute vec4 aD; attribute vec3 aC; uniform vec3 uCh[${CHAN}]; uniform vec4 uPow;
        varying vec2 vQ; varying vec3 vC;
        void main(){
          vec3 c = aC; float r = aD.x; vec3 p = position;
          if (aD.z > .5) c *= uCh[int(aD.z + .5)];
          if (aD.y > .5 && aD.y < 1.5) c *= .55 + .45 * hdHash(vec2(floor(uTime * 13.), aQ.z)) + .25 * sin(uTime * 5. + aQ.z);
          else if (aD.y < .5) c *= .92 + .08 * sin(uTime * 2. + aQ.z);
          vQ = aQ.xy;
          if (aD.y > 1.5 && aD.y < 2.5) { vC = c; gl_Position = projectionMatrix * viewMatrix * vec4(p + vec3(aQ.x, 0., aQ.y) * r, 1.); return; }
          if (aD.y > 2.5) {
            float k = fract(uTime * (.18 + fract(aQ.z * 3.1) * .2) + aQ.z);
            p += vec3(sin(k * 7. + aQ.z) * .3, k * aD.w, cos(k * 5. + aQ.z * 2.) * .3);
            c *= sin(k * 3.1416) * (.5 + .5 * sin(uTime * 11. + aQ.z * 9.));
          }
          vec4 mv = viewMatrix * vec4(p, 1.);
          float d = length(mv.xyz);
          if (aD.y < 1.5) mv.xyz -= mv.xyz / max(d, 1e-3) * min(aD.w, d * .5);
          mv.xy += aQ.xy * r;
          vC = c * (1. + uPow.x * .4);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `varying vec2 vQ; varying vec3 vC; void main(){ float r = max(1. - length(vQ), 0.); gl_FragColor = vec4(hdDim(vC * r * r * (r * .6 + .4)), 1.); }`,
    });
    return fxMesh(g, m, 7);
  }
}

/** One-shot spray of sparks. */
export function sparks(n = 90) {
  n = Math.round(n * Math.max(0.5, QUALITY.k));
  const R = rng(5), P = [], Q = [], I = [];
  for (let i = 0; i < n; i++) {
    const a = R() * 6.283, s = 1 + R() * 3.2, v = [Math.cos(a) * s, 2 + R() * 4.5, Math.sin(a) * s], d = R();
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(...v); Q.push(x, y, d); }
    I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  }
  const g = new THREE.BufferGeometry(); attr(g, 'position', P, 3); attr(g, 'aQ', Q, 3); g.setIndex(I);
  const m = shader({
    ...ADD, uniforms: { uT: { value: 9 }, uC: { value: new THREE.Color(1, 0.7, 0.2) }, uO: { value: new THREE.Vector3() }, uSp: { value: new THREE.Vector3() } },
    vertexShader: /* glsl */`
      attribute vec3 aQ; uniform float uT; uniform vec3 uO; uniform vec3 uSp; varying vec2 vQ; varying float vA;
      vec3 at(float t, vec3 o){ vec3 p = o + position * t; p.y -= 6. * t * t; p.y = max(p.y, .05); return p; }
      void main(){
        float life = .5 + aQ.z * .8, t = max(uT - fract(aQ.z * 7.) * .25, 0.);
        vec3 o = uO + (fract(vec3(aQ.z * 13.1, aQ.z * 7.7, aQ.z * 3.3)) - .5) * uSp;
        vec4 a = viewMatrix * vec4(at(t, o), 1.), b = viewMatrix * vec4(at(max(t - .05, 0.), o), 1.);
        vec2 dir = a.xy - b.xy; float l = length(dir); dir = l > 1e-4 ? dir / l : vec2(0., 1.);
        vec2 nrm = vec2(-dir.y, dir.x);
        a.xy += dir * (aQ.y * .5 - .5) * (l + .06) + nrm * aQ.x * .025;
        vQ = aQ.xy; vA = (1. - smoothstep(life * .5, life, t)) * step(.0001, t);
        gl_Position = projectionMatrix * a;
      }`,
    fragmentShader: `uniform vec3 uC; varying vec2 vQ; varying float vA; void main(){ gl_FragColor = vec4(hdDim(uC * 3. * vA * (1. - abs(vQ.x) * .6)), 1.); }`,
  });
  const o = fxMesh(g, m, 9); o.visible = false;
  const U = m.uniforms;
  return {
    object: o,
    fire(x, y, z, col, sp = [0.3, 0.1, 0.3]) { U.uO.value.set(x, y, z); U.uC.value.set(col); U.uSp.value.set(...sp); U.uT.value = 0; o.visible = true; },
    update(dt) { if (!o.visible) return; U.uT.value += dt; if (U.uT.value > 1.8) o.visible = false; },
  };
}

/** The shimmering field between the barrier pylons. uK 1 = live, 0 = off. */
export function field(w, h) {
  const g = new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0);
  const m = shader({
    ...ADD, uniforms: { uK: { value: 1 }, uC: { value: new THREE.Color(1, 0.75, 0.2) }, uSz: { value: new THREE.Vector2(w, h) }, uHit: { value: 0 } },
    vertexShader: `varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: /* glsl */`
      uniform float uK; uniform vec3 uC; uniform vec2 uSz; uniform float uHit; varying vec2 vU;
      void main(){
        vec2 p = vU * uSz;
        // hex lattice
        vec2 r = vec2(1., 1.732), q = p * 2.2;
        vec2 a = mod(q, r) - r * .5, b = mod(q - r * .5, r) - r * .5;
        vec2 gv = dot(a, a) < dot(b, b) ? a : b; vec2 id = q - gv;
        vec2 ag = abs(gv); float hx = max(dot(ag, normalize(r)), ag.x);
        float line = smoothstep(.40, .49, hx);
        float cell = step(.82, hdHash(floor(id * 2.) + floor(uTime * 6.))) * .35;
        float n = texture2D(uNoise, vec2(p.x * .25 - uTime * .5, p.y * .5)).r;
        float scan = smoothstep(.85, 1., sin(p.y * 6. - uTime * 6.));
        float edge = 1. - smoothstep(0., 1.2, min(p.x, uSz.x - p.x));
        float base = 1. - smoothstep(0., .8, p.y);
        float top = 1. - smoothstep(uK * .75, uK * 1.02, vU.y);
        float al = (line * (.35 + .5 * n) + cell + scan * .18 + edge * .6 + base * .5 + .08) * top * min(uK * 3., 1.);
        al *= .85 + .15 * hdHash(vec2(floor(uTime * 20.), 1.));
        gl_FragColor = vec4(hdDim(uC * al * (.75 + uHit * 1.5)), 1.);
      }`,
  });
  return fxMesh(g, m, 6);
}

/** Hanging regimental banners. style 0 lightning bolt, 1 chevrons, 2 star. */
export class Banners {
  constructor() { this.P = []; this.N = []; this.T = []; this.A = []; this.C = []; this.I = []; this.R = rng(21); }
  add(x, y, z, ry, w, h, col, style = 0, amp = 1) {
    const nu = 6, nv = QUALITY.low ? 6 : 12, base = this.P.length / 3, c = Math.cos(ry), s = Math.sin(ry), ph = this.R() * 6.28, k = col3(col);
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, lx = (u - 0.5) * w;
      this.P.push(x + lx * c, y - v * h, z - lx * s); this.N.push(s, 0, c); this.T.push(u, v);
      this.A.push(ph, style, h / w, amp * h * 0.05); this.C.push(...k);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i; this.I.push(a, a + nu + 1, a + nu + 2, a, a + nu + 2, a + 1); }
  }
  build(u) {
    const g = new THREE.BufferGeometry();
    attr(g, 'position', this.P, 3); attr(g, 'normal', this.N, 3); attr(g, 'uv', this.T, 2); attr(g, 'aA', this.A, 4); attr(g, 'color', this.C, 3);
    g.setIndex(this.I); g.computeBoundingSphere();
    const wave = 'float wv = uv.y*uv.y*.8+uv.y*.2; float ph = uTime*2. + aA.x - uv.y*4.5 + uv.x*1.3; float gust = .6+.4*sin(uTime*.7+aA.x*2.);';
    const m = toon({
      vertexColors: true, key: 'vgym-cloth', side: THREE.DoubleSide, soft: 0.3, trans: 0.4, amb: 1.25, uniforms: { ...u },
      vhead: 'uniform vec4 uPow; attribute vec4 aA; varying vec4 vA; varying vec2 vU;',
      vnorm: `{ ${wave} objectNormal = normalize(objectNormal + vec3(cos(ph)*.3*wv, sin(ph)*.35*wv, sin(ph*.7)*.3*wv)); }`,
      vert: `vA = aA; vU = uv; { ${wave}
        float amp = aA.w*wv*gust*(1.+uPow.x*1.5);
        transformed += normal*amp*(sin(ph)*.8 + .6 + sin(ph*2.3+uv.x*3.)*.25);
        transformed += vec3(normal.z,0.,-normal.x)*amp*.3*sin(ph*.6); }`,
      fhead: LIGHT + `varying vec4 vA; varying vec2 vU;
        float vgBolt(vec2 p){
          // two skewed wedges meeting in the middle; p.y grows downward
          float t = clamp((p.y + .95) / 1.1, 0., 1.);
          float up = max(max(-p.y - .95, p.y - .15), max(mix(.05, -.55, t) - p.x, p.x - mix(.5, .05, t)));
          vec2 q = -p; float s = clamp((q.y + .95) / 1.1, 0., 1.);
          float lo = max(max(-q.y - .95, q.y - .15), max(mix(.25, -.55, s) - q.x, q.x - mix(.3, .05, s)));
          return min(up, lo);
        }`,
      frag: /* glsl */`
        vec2 u = vU; float asp = vA.z; float x = abs(u.x-.5)*2.;
        float cut = vA.y > .5 && vA.y < 1.5 ? .88+.12*x : 1.-.12*x;
        float edge = (cut-u.y)*asp*2.;
        if (edge < 0.) discard;
        vec3 gold = vec3(1., .62, .06), cream = vec3(.9, .84, .66);
        vec3 c = diffuseColor.rgb*(.9+.14*sin(u.x*15.+vA.x+u.y*2.))*(1.08-u.y*.3);
        float aa = max(fwidth(u.x)*2., .006);
        float d = min(1.-x, edge);
        float trim = smoothstep(.1-aa,.1+aa,d)*(1.-smoothstep(.18-aa,.18+aa,d));
        trim = max(trim, 1.-smoothstep(.14-aa,.14+aa,u.y*asp*2.));
        vec2 p = vec2((u.x-.5)*2., (u.y-.4)*asp*2.);
        if (vA.y < .5) {
          float r = length(p);
          c = mix(c, c*.55, 1.-smoothstep(.72-aa,.72+aa,r));
          c = mix(c, gold, (1.-smoothstep(.74-aa,.74+aa,r))*smoothstep(.64-aa,.64+aa,r));
          c = mix(c, gold*1.15, 1.-smoothstep(-aa,aa,vgBolt(p*1.55)));
          float bar = (1.-smoothstep(.05-aa,.05+aa,abs(p.y-1.05)))*step(x,.45) + (1.-smoothstep(.05-aa,.05+aa,abs(p.y-1.28)))*step(x,.28);
          c = mix(c, gold, clamp(bar,0.,1.));
        } else if (vA.y < 1.5) {
          float ch = fract((u.y*asp + x*.4)*1.5);
          float cv = smoothstep(0.,.04,ch)*(1.-smoothstep(.38,.42,ch))*step(x,.6)*step(.12,u.y)*step(.35,edge);
          c = mix(c, gold, cv);
        } else {
          float a = atan(p.x, -p.y), r = length(p);
          float seg = abs(mod(a + .6283, 1.2566) - .6283);
          float sr = mix(.62, .26, seg / .6283);
          c = mix(c, cream, 1.-smoothstep(sr-aa, sr+aa, r));
          c = mix(c, gold, (1.-smoothstep(.06-aa,.06+aa,abs(p.y-.95)))*step(x,.5));
          c = mix(c, gold, (1.-smoothstep(.06-aa,.06+aa,abs(p.y+ .95)))*step(x,.5));
        }
        diffuseColor.rgb = mix(c, gold, trim);
      `,
      outc: `vec3 Nw = transformDirectionByInverseViewMatrix(normal, viewMatrix);
        outgoingLight = max(outgoingLight, diffuseColor.rgb * .45) + diffuseColor.rgb * (vgField(vHdW) + vgLive(vHdW, Nw));
        outgoingLight = vgHaze(outgoingLight, vHdW);`,
    });
    return new THREE.Mesh(g, m);
  }
}
