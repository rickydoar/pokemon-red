import * as THREE from 'three';
import { rng } from '../../../../../core.js';
import { shader, QUALITY } from '../../../../../hd/shared.js';

// Mist, incense smoke, flames, halos and drifting petals. Each kind is one draw call.

const Q = Math.max(0.5, Math.min(1.3, QUALITY.k));
const n_ = (n) => Math.max(1, Math.round(n * Q));

function batch(list) {
  const n = list.length, P = new Float32Array(n * 12), A = new Float32Array(n * 16), B = new Float32Array(n * 16), C = new Float32Array(n * 12), I = [];
  list.forEach((s, i) => {
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([x, y], k) => {
      const v = i * 4 + k; P.set(s.p, v * 3); A.set([x, y, s.a[0], s.a[1]], v * 4); B.set(s.b, v * 4); C.set(s.c, v * 3);
    });
    I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aA', new THREE.BufferAttribute(A, 4));
  g.setAttribute('aB', new THREE.BufferAttribute(B, 4)); g.setAttribute('aC', new THREE.BufferAttribute(C, 3)); g.setIndex(I);
  return g;
}
const mesh = (g, m, order) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; return o; };
const PREMUL = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };

/** Low sheets of mist creeping over the floor. */
export function mistSheets(U2, x0, z0, x1, z1) {
  const layers = QUALITY.low ? [0.3] : [0.18, 0.42, 0.7];
  const pos = [], idx = [];
  layers.forEach((y, i) => { pos.push(x0, y, z0, x0, y, z1, x1, y, z1, x1, y, z0); idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  return mesh(g, shader({
    ...PREMUL, uniforms: { uReveal: U2.uReveal, uB: { value: new THREE.Vector4(x0, z0, x1, z1) }, uK: { value: 1.6 / layers.length } },
    vertexShader: 'varying vec3 vW; void main(){ vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
    fragmentShader: /* glsl */`
      uniform vec4 uReveal; uniform vec4 uB; uniform float uK; varying vec3 vW;
      void main(){
        vec2 p = vW.xz; float l = vW.y * 7.;
        vec2 w = vec2(uTime * .012, uTime * .005);
        float warp = texture2D(uNoise, p * .03 + w * .5 + l).g;
        float a = texture2D(uNoise, p * vec2(.035, .06) + w + warp * .12 + l * .37).r;
        float b = texture2D(uNoise, p * .09 - w * 1.6 + l).g;
        float m = smoothstep(.5, .8, a * .75 + b * .4);
        vec2 e = min(p - uB.xy, uB.zw - p);
        float edge = smoothstep(0., 1.5, min(e.x, e.y));
        // thicker along the walls, thin where Koga stands
        float side = .55 + .6 * (1. - smoothstep(1., 7., min(e.x, e.y)));
        side *= .35 + .65 * smoothstep(2., 6., length((p - vec2(0., -12.)) * vec2(.8, 1.2)));
        float r = length(p - uReveal.xy);
        float near = (1. - smoothstep(0., 5., r)) * uReveal.z;
        float ring = exp(-abs(r - uReveal.w) * .8) * step(.01, uReveal.w) * (1. - smoothstep(8., 24., uReveal.w));
        float al = (m * side * (.24 + uReveal.z * .06) + near * (.12 + m * .3) + ring * (.15 + m * .45)) * uK * edge;
        vec3 c = mix(vec3(.4, .16, .85), vec3(.7, .32, 1.15), b) + ring * vec3(.3, .1, .4);
        al = min(al, .7);
        gl_FragColor = vec4(hdDim(c) * al, al * .8);
      }`,
  }), 3);
}

/** Collects soft sprites: mist puffs, smoke, halos, flames, motes, petals. */
export class Sprites {
  constructor(seed = 3) { this.soft = []; this.glow = []; this.R = rng(seed); }
  // soft kinds: 0 mist puff, 1 smoke, 2 petal
  puff(x, y, z, r, a = 0.16, c = [0.5, 0.3, 0.9]) { this.soft.push({ p: [x, y, z], a: [0, r], b: [a, this.R(), 0, 0], c }); }
  /** Smoke column. `need` 0 shows always; higher values appear as the burner lights. */
  smoke(x, y, z, n, rise, size, c, need = 0, spread = 0.6) {
    n = n_(n);
    for (let i = 0; i < n; i++) this.soft.push({ p: [x, y, z], a: [1, size * (0.7 + this.R() * 0.6)], b: [rise, (i + this.R() * 0.5) / n + Math.floor(this.R() * 9), need, spread], c });
  }
  petals(n, box, top, c) {
    for (let i = 0; i < n_(n); i++) this.soft.push({ p: [box[0] + this.R() * (box[2] - box[0]), top, box[1] + this.R() * (box[3] - box[1])], a: [2, 0.05 + this.R() * 0.03], b: [top, this.R(), 0, 0], c: c[i % c.length] });
  }
  // glow kinds: 0 halo, 1 flame, 2 mote, 3 ember
  halo(x, y, z, r, c, need = 0) { this.glow.push({ p: [x, y, z], a: [0, r], b: [0, this.R(), need, 0], c }); }
  flame(x, y, z, s, c = [0.9, 0.18, 1.8]) {
    for (let i = 0; i < 3; i++) this.glow.push({ p: [x + (i - 1) * s * 0.3, y, z + (i % 2) * s * 0.15], a: [1, s * (i === 1 ? 1 : 0.7)], b: [0, this.R(), 0, 0], c });
    this.embers(x, y + s * 0.5, z, 6, 2.2 * s + 0.6, s * 0.5, c);
  }
  embers(x, y, z, n, rise, spread, c, need = 0) { for (let i = 0; i < n_(n); i++) this.glow.push({ p: [x, y, z], a: [3, 0.035], b: [rise, this.R(), need, spread], c }); }
  motes(n, box, c) { for (let i = 0; i < n_(n); i++) this.glow.push({ p: [box[0] + this.R() * (box[2] - box[0]), 0.4 + this.R() * 3.2, box[1] + this.R() * (box[3] - box[1])], a: [2, 0.05 + this.R() * 0.04], b: [0, this.R(), 0, 0], c }); }

  build(U2) {
    const out = [];
    const head = 'attribute vec4 aA; attribute vec4 aB; attribute vec3 aC; uniform vec4 uReveal; varying vec2 vQ; varying vec3 vC; varying vec4 vK;';
    out.push(mesh(batch(this.soft), shader({
      ...PREMUL, uniforms: { uReveal: U2.uReveal },
      vertexShader: head + /* glsl */`
        void main(){
          float kind = aA.z, size = aA.w, s = fract(aB.y), t = uTime, al = 1., k = 0.;
          vec3 p = position; vec2 ext = vec2(size);
          if (kind < .5) {
            k = fract(t * .035 + s);
            p.x += (k - .5) * 5.; p.z += sin(t * .2 + s * 20.) * .8;
            al = aB.x * sin(k * 3.1416) * (1. + uReveal.z * .4);
            ext = vec2(size * 1.5, size * .55);
          } else if (kind < 1.5) {
            float h1 = fract(aB.y * 7.31), h2 = fract(aB.y * 3.17);
            k = fract(t * (.16 + h1 * .06) + s);
            float an = h2 * 6.283 + k * 3.;
            float sp = aB.w * k * k * (.4 + h1);
            p += vec3(cos(an) * sp + sin(k * 7. + aB.y * 9.) * .12 * k + k * k * .5, k * aB.x, sin(an) * sp);
            ext = vec2(size * (.25 + k * 1.5));
            al = smoothstep(0., .12, k) * (1. - smoothstep(.35, 1., k)) * .6;
            if (aB.z > 0.) al *= smoothstep(aB.z * .8, aB.z * .8 + .2, uReveal.z) * 1.5;
          } else {
            k = fract(t * .07 + s);
            p.y = (1. - k) * aB.x; p.x += sin(t * .8 + s * 30.) * .8 + k * 3.; p.z += cos(t * .6 + s * 20.) * .6;
            al = smoothstep(0., .1, k) * (1. - smoothstep(.9, 1., k));
            ext = vec2(size * (.4 + .6 * abs(sin(t * 2. + s * 40.))), size * .7);
          }
          vec4 mv = viewMatrix * vec4(p, 1.);
          al *= smoothstep(1.5, 5., -mv.z);
          mv.xy += aA.xy * ext;
          vQ = aA.xy; vC = aC; vK = vec4(kind, al, aB.y, k);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */`
        varying vec2 vQ; varying vec3 vC; varying vec4 vK;
        void main(){
          float r = length(vQ); if (r > 1.) discard;
          if (vK.x > 1.5) { float a = (1. - smoothstep(.7, 1., r)) * vK.y; gl_FragColor = vec4(vC * a, a); return; }
          float n = texture2D(uNoise, vQ * .3 + vK.z * 3.7 + vec2(uTime * .02, -uTime * .03)).r;
          float a = min(smoothstep(1., .1, r + (n - .5) * .8) * (1. - r * r) * vK.y, .9);
          vec3 c = vC * (.75 + .5 * n + vQ.y * .15);
          gl_FragColor = vec4(hdDim(c) * a, a * .85);
        }`,
    }), 5));
    out.push(mesh(batch(this.glow), shader({
      ...PREMUL, uniforms: { uReveal: U2.uReveal },
      vertexShader: head + /* glsl */`
        void main(){
          float kind = aA.z, size = aA.w, s = aB.y, t = uTime, al = 1.;
          float h1 = fract(s * 91.7), h2 = fract(s * 47.3);
          vec3 p = position; vec2 ext = vec2(size);
          if (kind < .5) { al = .92 + .08 * sin(t * 3. + s * 30.) * sin(t * 1.7 + s * 11.); p += normalize(cameraPosition - p) * min(size * .4, .6); }
          else if (kind < 1.5) { ext = vec2(size * .75, size * 1.3); p.y += size * 1.1; }
          else if (kind < 2.5) { p += vec3(sin(t * .3 + s * 40.) * .8, sin(t * .4 + s * 20.) * .4, cos(t * .25 + s * 30.) * .8); al = smoothstep(-.2, 1., sin(t * (.8 + h1) + s * 50.)); }
          else { float k = fract(t * (.3 + h1 * .3) + s); p += vec3((h2 - .5) * aB.w * 2. + sin(t * 3. + s * 30.) * .15, k * aB.x, (h1 - .5) * aB.w * 2.); al = (1. - k) * smoothstep(0., .1, k); }
          if (aB.z > 0.) al *= mix(.15, 1., uReveal.z);
          vec4 mv = viewMatrix * vec4(p, 1.);
          if (kind > 1.5) ext = max(ext, vec2(-mv.z * .003));
          mv.xy += aA.xy * ext;
          vQ = aA.xy; vC = aC; vK = vec4(kind, al * (1. - uDim), s, 0.);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */`
        varying vec2 vQ; varying vec3 vC; varying vec4 vK;
        void main(){
          if (vK.x > .5 && vK.x < 1.5) {
            float y = vQ.y * .5 + .5;
            float n = texture2D(uNoise, vec2(vQ.x * .35 + vK.z * 5., y * .5 - uTime * 1.1)).r;
            float n2 = texture2D(uNoise, vec2(vQ.x * .8 + vK.z * 3., y * .9 - uTime * 1.7)).g;
            float x = vQ.x + (n - .5) * .9 * y;
            float w = .75 * sin(3.1416 * pow(y, .6)) * (1. - y * .55);
            float f = (w - abs(x)) * 1.6 - (n2 - .3) * y * 1.3 + .1;
            f *= smoothstep(0., .12, y);
            float a = smoothstep(.0, .12, f), core = smoothstep(.55, .75, f);
            vec3 c = mix(vC * .7, vC, smoothstep(.1, .25, f)); c = mix(c, vec3(1.8, .9, 2.4), core * .7);
            gl_FragColor = vec4(c * a * vK.y, a * .5);
            return;
          }
          float r = max(1. - length(vQ), 0.);
          float a = vK.x < .5 ? r * r * r : r * r;
          gl_FragColor = vec4(vC * a * vK.y, 0.);
        }`,
    }), 7));
    return out;
  }
}
