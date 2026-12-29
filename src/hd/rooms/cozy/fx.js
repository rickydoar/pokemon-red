import * as THREE from 'three';
import { shader, QUALITY } from '../../shared.js';
import { rng } from '../../../core.js';
import { BEAM_GLSL } from './mat.js';

const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };

// Volumetric shafts: each window's prism is ray-marched against the same mask the surfaces use.
export function shafts(U2, wins, strength = 1) {
  const pos = [], idx = [], ids = [];
  wins.forEach((w, i) => {
    if (!w.beam) return;
    const D = w.dir;
    const T = new THREE.Vector3(w.tx, 0, w.tz), c = new THREE.Vector3(w.x, w.y, w.z);
    const len = (w.y + w.hh) / D.y;
    const base = pos.length / 3;
    for (const s of [0, 1]) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const p = c.clone().addScaledVector(T, a * (w.hw + 0.05)); p.y += b * (w.hh + 0.05);
      p.addScaledVector(D, -s * len); pos.push(p.x, p.y, p.z); ids.push(i);
    }
    for (const [a, b, cc, d] of [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]) idx.push(base + a, base + b, base + cc, base + a, base + cc, base + d);
  });
  if (!idx.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aI', new THREE.Float32BufferAttribute(ids, 1)); g.setIndex(idx);
  const steps = QUALITY.low ? 6 : 14;
  const m = shader({
    ...ADD, side: THREE.DoubleSide, depthTest: false,
    uniforms: { ...U2, uStr: { value: strength } },
    vertexShader: `attribute float aI; varying vec3 vW; varying float vI; void main(){ vW = position; vI = aI; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
    fragmentShader: /* glsl */`
      ${BEAM_GLSL}
      uniform float uStr; varying vec3 vW; varying float vI;
      void main(){
        int i = int(vI + .5);
        vec4 A = uWinA[i], B = uWinB[i], C = uWinC[i]; vec3 D = uWinD[i].xyz;
        vec3 n = vec3(-B.y, 0., B.x), T = vec3(B.x, 0., B.y);
        float dn = -dot(D, n);
        // map world -> prism space (u, v, depth along normal)
        vec3 ro = cameraPosition - A.xyz, rd = normalize(vW - cameraPosition);
        float o0 = dot(ro, n), d0 = dot(rd, n);
        vec3 so = ro + D * (o0 / dn), sd = rd + D * (d0 / dn);
        vec3 O = vec3(dot(so, T), so.y, o0), R = vec3(dot(sd, T), sd.y, d0);
        R += vec3(equal(R, vec3(0.))) * 1e-5;
        float L = (A.y + B.z) / D.y * dn;
        vec3 lo = vec3(-A.w, -B.z, 0.), hi = vec3(A.w, B.z, L);
        vec3 t1 = (lo - O) / R, t2 = (hi - O) / R;
        vec3 tn = min(t1, t2), tf = max(t1, t2);
        float a = max(max(tn.x, tn.y), max(tn.z, 0.)), b = min(min(tf.x, tf.y), tf.z);
        // draw once: only the exit face
        float here = length(vW - cameraPosition);
        if (here < (a + b) * .5) discard;
        if (rd.y < 0.) b = min(b, -cameraPosition.y / rd.y);
        if (b <= a) discard;
        float st = (b - a) / ${steps}.;
        float j = hdIGN(gl_FragCoord.xy);
        float acc = 0.;
        for (int k = 0; k < ${steps}; k++) {
          vec3 P = O + R * (a + st * (float(k) + j));
          vec2 hs = vec2(A.w, B.z);
          float d = czShape(P.xy, hs, B.w);
          float m = 1. - smoothstep(-.25, .02, d);
          vec2 uv = P.xy / hs * .5 + .5;
          vec2 cell = abs(fract(uv * C.xy) - .5) * 2.;
          m *= 1. - .6 * smoothstep(.75, 1., max(cell.x, cell.y));
          float streak = textureLod(uNoise, P.xy * .4 + float(i) * .2 + vec2(uTime * .006, 0.), 0.).r;
          streak = smoothstep(.25, .85, streak);
          float fall = 1. - smoothstep(.15, 1., P.z / L) * .7;
          acc += m * (.3 + streak * 1.4) * fall * smoothstep(0., .5, P.z);
        }
        acc *= st * C.z * uStr * .2;
        gl_FragColor = vec4(uBeamCol * (acc / (1. + acc * 1.5)) * (1. - uDim), 1.);
      }`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 6;
  return mesh;
}

// One batched billboard system for motes, steam, bubbles, glows and sparkles.
// kind: 0 dust mote, 1 steam, 2 bubble, 3 glow, 4 rising spark, 5 orbiting spark, 6 petal/butterfly drift, 7 ember
export class Sprites {
  constructor(seed = 5) { this.list = []; this.R = rng(seed); }
  add(kind, p, col, size, o = {}) {
    const c = col.isColor ? col : new THREE.Color(col), k = o.k ?? 1;
    this.list.push({ kind, p, c: [c.r * k, c.g * k, c.b * k], size, a: o.a ?? 0, b: o.b ?? 0, seed: o.seed ?? this.R(), grp: o.grp ?? 0 });
  }
  many(kind, n, p, col, size, o) { n = Math.max(1, Math.round(n * QUALITY.k)); for (let i = 0; i < n; i++) this.add(kind, p, Array.isArray(col) ? col[i % col.length] : col, size * (0.7 + this.R() * 0.6), o); }
  build(U2) {
    const n = this.list.length; if (!n) return null;
    const P = new Float32Array(n * 12), C = new Float32Array(n * 12), A = new Float32Array(n * 16), B = new Float32Array(n * 16), I = [];
    this.list.forEach((s, i) => {
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([x, y], k) => {
        const v = i * 4 + k; P.set(s.p, v * 3); C.set(s.c, v * 3); A.set([x, y, s.kind, s.size], v * 4); B.set([s.a, s.b, s.seed, s.grp], v * 4);
      });
      I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aC', new THREE.BufferAttribute(C, 3));
    g.setAttribute('aA', new THREE.BufferAttribute(A, 4)); g.setAttribute('aB', new THREE.BufferAttribute(B, 4)); g.setIndex(I);
    const m = shader({
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { ...U2 },
      vertexShader: /* glsl */`
        ${BEAM_GLSL}
        uniform float uEvent; uniform float uPhase;
        attribute vec3 aC; attribute vec4 aA; attribute vec4 aB;
        varying vec2 vQ; varying vec3 vC; varying vec3 vK;
        void main(){
          float kind = aA.z, size = aA.w, s = aB.z, t = uTime;
          vec3 p = position; float al = 1.;
          float h1 = fract(s * 91.7), h2 = fract(s * 47.3), h3 = fract(s * 13.1);
          if (kind < .5) {
            p += vec3(sin(t * .23 + s * 40.) * .35, sin(t * .17 + s * 20.) * .3, cos(t * .19 + s * 30.) * .35);
            al = (.4 + .6 * sin(t * (1. + h1) + s * 50.)) * min(czBeam(p, .2) * 1.5, 1.);
          } else if (kind < 1.5) {
            float k = fract(t * .3 + s);
            p += vec3(sin(k * 6. + s * 30.) * .1 * k + k * .12, k * aB.x, cos(k * 4. + s * 20.) * .06 * k);
            size *= .35 + k * 1.2; al = smoothstep(0., .2, k) * (1. - smoothstep(.3, 1., k)) * .2;
          } else if (kind < 2.5) {
            float k = fract(t * (.25 + h1 * .25) + s);
            float an = h2 * 6.283;
            p += vec3(cos(an) * aB.y * h3 + sin(t * 3. + s * 50.) * .03, k * aB.x, sin(an) * aB.y * h3);
            al = smoothstep(0., .1, k) * (1. - smoothstep(.85, 1., k));
          } else if (kind < 3.5) {
            al = 1. + aB.x * sin(t * (2. + aB.y) + s * 30.);
            p += normalize(cameraPosition - p) * .25;
          } else if (kind < 4.5) {
            float k = fract(t * (.2 + h1 * .2) + s);
            float an = h2 * 6.283 + t * .5;
            p += vec3(cos(an) * aB.y * (.3 + h3 * .7), k * aB.x, sin(an) * aB.y * (.3 + h3 * .7));
            al = sin(k * 3.1416) * (.6 + .4 * sin(t * 6. + s * 60.));
          } else if (kind > 6.5) {
            float k = fract(t * (.5 + h1 * .5) + s);
            p += vec3((h2 - .5) * aB.y + sin(t * 4. + s * 30.) * .05, k * aB.x, (h3 - .5) * aB.y * .5);
            al = (1. - k) * (.6 + .4 * sin(t * 12. + s * 50.));
          } else if (kind > 5.5) {
            float an = t * (.25 + h1 * .2) + s * 6.283;
            p += vec3(cos(an) * aB.y * (.5 + h3 * .5), sin(t * .7 + s * 20.) * aB.x + sin(t * 3. + s * 9.) * .08, sin(an * 1.3) * aB.y * (.5 + h2 * .5));
            size *= 1.; al = abs(sin(t * 14. + s * 40.));
          } else {
            float an = (aB.w > 0. ? uPhase * 1.5 : t) * (1. + h1) + s * 6.283;
            p += vec3(cos(an) * aB.y, (h2 - .5) * aB.x + sin(t * 1.3 + s * 20.) * .1, sin(an) * aB.y);
            al = .5 + .5 * sin(t * 4. + s * 70.);
          }
          if (aB.w > 0.) { al *= aB.w > 1.5 ? uEvent : 1. + uEvent * 1.5; }
          else if (aB.w < 0.) al *= 1. - uEvent;
          vec4 mv = viewMatrix * vec4(p, 1.);
          vec2 ext = aA.xy * size;
          if (kind > 5.5 && kind < 6.5) ext.x *= .25 + .75 * al;
          mv.xy += ext;
          vQ = aA.xy; vC = aC; vK = vec3(kind, al, s);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */`
        varying vec2 vQ; varying vec3 vC; varying vec3 vK;
        void main(){
          float r = length(vQ); if (r > 1. && (vK.x < 5.5 || vK.x > 6.5)) discard;
          float kind = vK.x, a;
          if (kind > .5 && kind < 1.5) {
            float n = texture2D(uNoise, vQ * vec2(.5, .25) + vK.z * 7. - vec2(0., uTime * .08)).r;
            a = smoothstep(1., .0, length(vQ * vec2(1.3, 1.)) + (n - .5) * .7) * (1. - r) * vK.y * 1.6;
            gl_FragColor = vec4(vC * a, a * .7); return;
          }
          if (kind > 5.5 && kind < 6.5) { // butterfly
            vec2 q = vec2(abs(vQ.x), vQ.y);
            float w = min(length((q - vec2(.5, .25)) / vec2(.5, .45)), length((q - vec2(.38, -.35)) / vec2(.35, .35)));
            a = 1. - smoothstep(.85, 1., w);
            vec3 c = mix(vC * 1.1, vC * .4, smoothstep(.6, .95, w));
            gl_FragColor = vec4(c * a, a); return;
          }
          if (kind > 1.5 && kind < 2.5) a = smoothstep(.55, .85, r) * (1. - smoothstep(.85, 1., r)) * .8 + (1. - smoothstep(.1, .3, length(vQ - vec2(-.35, .35))));
          else if (kind > 2.5 && kind < 3.5) { a = 1. - r; a = a * a * a; }
          else if (kind > 3.5 && kind < 5.5) { vec2 q = abs(vQ); a = (1. - smoothstep(0., .5, r)) + max(0., 1. - (q.x * 8. + q.y)) + max(0., 1. - (q.y * 8. + q.x)); a *= .8; }
          else a = 1. - smoothstep(.1, 1., r);
          gl_FragColor = vec4(vC * max(a * vK.y, 0.) * (1. - uDim), 0.);
        }`,
    });
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 7; return mesh;
  }
}

// Animated screens, all in one draw. mode: 0 TV cartoon, 1 scope, 2 scrolling text, 3 radar, 4 bars, 5 helix, 6 aquarium
export class Screens {
  constructor() { this.P = []; this.T = []; this.C = []; this.D = []; this.I = []; }
  add(M, x, y, z, w, h, mode, col = 0x50e0ff, seed = (this.I.length * 0.137) % 1) {
    const c = new THREE.Color(col), b = this.P.length / 3;
    [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(([u, v]) => {
      const p = new THREE.Vector3(x + (u - 0.5) * w, y + (v - 0.5) * h, z).applyMatrix4(M);
      this.P.push(p.x, p.y, p.z); this.T.push(u, v); this.C.push(c.r, c.g, c.b); this.D.push(mode, seed, w / h);
    });
    this.I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  build(U2) {
    if (!this.I.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.T, 2));
    g.setAttribute('aC', new THREE.Float32BufferAttribute(this.C, 3)); g.setAttribute('aD', new THREE.Float32BufferAttribute(this.D, 3)); g.setIndex(this.I);
    const m = shader({
      uniforms: { uEvent: U2.uEvent, uPhase: U2.uPhase },
      vertexShader: `attribute vec3 aC; attribute vec3 aD; varying vec2 vUv; varying vec3 vC; varying vec3 vD; void main(){ vUv = uv; vC = aC; vD = aD; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: /* glsl */`
        uniform float uEvent; uniform float uPhase; varying vec2 vUv; varying vec3 vC; varying vec3 vD;
        float circ(vec2 p, float r){ return 1. - smoothstep(r - .01, r + .01, length(p)); }
        void main(){
          float mode = floor(vD.x + .5), s = vD.y * 10., t = uTime + s;
          vec2 uv = vUv, p = (uv - .5) * vec2(vD.z, 1.);
          vec3 c = vC * .06; float v = 0.;
          if (mode < .5) { // a cheerful cartoon: four friends walking down the tracks
            c = mix(vec3(.95, .75, .5), vec3(.35, .6, .95), smoothstep(.35, 1., uv.y));
            c = mix(c, vec3(1.3, 1.1, .7), circ(p - vec2(.35, .22), .1));
            float hill = .45 + .08 * sin(uv.x * 5. + t * .2);
            c = mix(c, vec3(.3, .55, .35), step(uv.y, hill));
            c = mix(c, vec3(.45, .35, .3), step(uv.y, .3));
            c = mix(c, vec3(.7, .6, .5), step(abs(uv.y - .2), .015));
            for (int i = 0; i < 4; i++) {
              float fi = float(i);
              vec2 q = p - vec2(-.45 + fi * .3, -.22 + abs(sin(t * 5. + fi * 1.3)) * .03);
              vec3 shirt = i == 0 ? vec3(.9, .3, .25) : i == 1 ? vec3(.3, .5, .9) : i == 2 ? vec3(.95, .75, .2) : vec3(.4, .75, .4);
              c = mix(c, shirt, step(abs(q.x), .045) * step(abs(q.y), .08));
              c = mix(c, vec3(1., .78, .6), circ(q - vec2(0., .13), .055));
            }
            c *= .95 + .05 * sin(t * 13.);
          } else if (mode < 5.5) {
            vec2 gr = abs(fract(p * 6.) - .5); v += step(.47, max(gr.x, gr.y)) * .08;
            if (mode < 1.5) {
              float y = sin(p.x * 9. + t * 4.) * .18 * sin(p.x * 2. + t) + sin(p.x * 23. - t * 7.) * .04 * (1. + uEvent * 3.);
              v += 1. - smoothstep(.01, .035, abs(p.y - y));
              v += .4 * (1. - smoothstep(.0, .03, abs(p.y + .28 - sin(p.x * 5. - t * 2.) * .06)));
            } else if (mode < 2.5) {
              float row = floor(uv.y * 10. - t * 1.5); float fy = fract(uv.y * 10. - t * 1.5);
              float len = .2 + .7 * hdHash(vec2(row, s));
              float word = step(.2, hdHash(vec2(floor(uv.x * 14.), row)));
              v += step(.3, fy) * step(fy, .7) * step(uv.x, len) * step(.06, uv.x) * word * .8;
            } else if (mode < 3.5) {
              float r = length(p), a = atan(p.y, p.x);
              v += (1. - smoothstep(.0, .015, abs(fract(r * 8.) - .5) * .12)) * step(r, .45) * .5;
              float sw = fract((a - t * 2.) / 6.2832);
              v += pow(sw, 6.) * step(r, .45) * .8;
              v += circ(p - vec2(.15, .12), .03) + circ(p - vec2(-.2, -.1), .025);
            } else if (mode < 4.5) {
              float i = floor(uv.x * 10.); float h = .25 + .6 * (.5 + .5 * sin(t * (1.5 + hdHash(vec2(i, s)) * 2.) + i * 2.));
              v += step(.2, fract(uv.x * 10.)) * step(uv.y, h) * step(.1, uv.y) * step(.15, fract(uv.y * 16.)) * .85;
            } else {
              for (int i = 0; i < 2; i++) { float ph = p.y * 10. + t * 3. + uPhase * 3. + float(i) * 3.14; v += 1. - smoothstep(.02, .05, abs(p.x - sin(ph) * .2)); }
              float ph = p.y * 10. + t * 3. + uPhase * 3.;
              v += step(abs(p.x), abs(sin(ph) * .2)) * step(.75, fract(uv.y * 12.)) * .5;
              v += step(abs(abs(p.x) - .45), .08) * step(uv.y, .3 + .5 * fract(t * .1 + sign(p.x) * .3)) * .6;
            }
            c += vC * v * (1.3 + uEvent);
          } else { // aquarium backdrop
            c = mix(vec3(.03, .22, .45), vec3(.15, .65, .8), uv.y);
            float ray = texture2D(uNoise, vec2(uv.x * 1.5 + uv.y * .3 + t * .02, .3)).r;
            c += smoothstep(.5, .8, ray) * uv.y * vec3(.15, .3, .3);
            c = mix(c, vec3(.85, .75, .55), step(uv.y, .14 + .03 * sin(uv.x * 9.)));
            for (int i = 0; i < 7; i++) {
              float fi = float(i); float x = (fi + .5) / 7. * vD.z - vD.z * .5; float hh = -.4 + .25 + .3 * hdHash(vec2(fi, 3.));
              float sw = sin(t * 1.5 + uv.y * 6. + fi) * .03 * uv.y * 2.;
              c = mix(c, vec3(.1, .5 + .1 * mod(fi, 2.), .3), step(abs(p.x - x - sw), .025 * (1.2 - uv.y)) * step(p.y, hh));
            }
            for (int i = 0; i < 6; i++) {
              float fi = float(i); float dir = mod(fi, 2.) * 2. - 1.;
              float x = (fract(t * (.04 + fi * .008) + fi * .37) * 1.3 - .65) * vD.z * dir;
              vec2 q = (p - vec2(x, -.15 + fi * .07 + sin(t + fi) * .03)) * vec2(dir, 1.);
              vec3 fc = i % 3 == 0 ? vec3(1.2, .45, .1) : i % 3 == 1 ? vec3(1.2, 1., .2) : vec3(1.1, .4, .7);
              float body = 1. - smoothstep(.95, 1.05, length(q / vec2(.07, .04)));
              float tail = step(-.12, q.x) * step(q.x, -.05) * step(abs(q.y), (-q.x - .04) * .6);
              c = mix(c, fc, max(body, tail));
              c = mix(c, vec3(.05), circ(q - vec2(.035, .01), .008));
            }
            vec2 bq = vec2(p.x * 8., p.y * 8. - t * 1.5); vec2 id = floor(bq);
            c += step(.85, hdHash(id)) * (1. - smoothstep(.02, .06, abs(length(fract(bq) - .5) - .15))) * .4;
          }
          vec2 e = abs(uv - .5) * 2.;
          c *= 1. - .35 * pow(max(e.x, e.y), 4.);
          c *= .93 + .07 * sin(uv.y * 120.);
          c += .06 * step(abs(uv.x + uv.y * .6 - .9), .08);
          gl_FragColor = vec4(hdDim(c), 1.);
        }`,
    });
    return new THREE.Mesh(g, m);
  }
}

// Soft contact shadows under furniture.
export class Blobs {
  constructor() { this.P = []; this.T = []; this.D = []; this.I = []; }
  add(x, z, hw, hd, ry = 0, k = 0.45, y = 0.04) {
    const pad = 0.35, c = Math.cos(ry), s = Math.sin(ry), b = this.P.length / 3;
    for (const [u, v] of [[-1, -1], [-1, 1], [1, 1], [1, -1]]) {
      const lx = u * (hw + pad), lz = v * (hd + pad);
      this.P.push(x + lx * c + lz * s, y, z - lx * s + lz * c); this.T.push(lx, lz); this.D.push(hw, hd, k);
    }
    this.I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  build() {
    if (!this.I.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.T, 2)); g.setAttribute('aD', new THREE.Float32BufferAttribute(this.D, 3)); g.setIndex(this.I);
    const m = shader({
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
      vertexShader: `attribute vec3 aD; varying vec2 vQ; varying vec3 vD; void main(){ vQ = uv; vD = aD; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `varying vec2 vQ; varying vec3 vD; void main(){ vec2 e = abs(vQ) - vD.xy + .15; float d = length(max(e, 0.)) + min(max(e.x, e.y), 0.); float a = (1. - smoothstep(-.1, .5, d)) * vD.z; gl_FragColor = vec4(.12, .05, .08, a); }`,
    });
    const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 1; return mesh;
  }
}
