import * as THREE from 'three';
import { Kit, rgb, mix, mul, roundRect, archPts, circlePts, curve, sag } from '../../town/kit.js';
import { surfaceArray, canvasTexture } from '../../town/tex.js';
import { toon, shader, QUALITY } from '../../shared.js';
import { createIndoorLight } from '../../light.js';
import { createNature } from '../../nature.js';

export { rgb, mix, mul, roundRect, archPts, circlePts, curve, sag };
export const Q = QUALITY.k;
export const seg = (n, min = 6) => Math.max(min, Math.round(n * Math.min(1.2, Math.max(0.6, Q))));
export const PI = Math.PI, TAU = Math.PI * 2;

// Surface kinds understood by the civic material.
export const F = { matte: 0, gloss: 1, metal: 2, glow: 3, cloth: 4, leaf: 5, soft: 6, pulse: 7, marble: 8, bone: 9 };

// ---------------------------------------------------------------- builder
export class CKit extends Kit {
  /** Surface with an optional palette slot (1..6) that each room instance recolors. */
  m(c, fx = 0, layer = 'plain', slot = 0) { this.mat(c, layer, fx + slot * 16); return this; }
  /** Palette-driven surface; k scales the slot color. */
  p(slot, k = 1, fx = 0, layer = 'plain') { this.mat([k, k, k], layer, fx + slot * 16); return this; }
  /** Emissive surface. */
  e(c, k = 1.6, fx = F.glow) { this.mat(mul(c, k), 'plain', fx); return this; }

  /** Vertical extrusion of an XZ outline from y0 to y1. Outline points are [x, z]. */
  slab(pts, y0, y1, o = {}) {
    this.push(o.x || 0, 0, o.z || 0, o.ry || 0, -PI / 2);
    this.extrude(pts.map(([x, z]) => [x, -z]), y0, y1, { back: false, ...o });
    return this.pop();
  }
  /** Rounded-plan block standing on y. */
  block(x, y, z, w, h, d, r = 0.1, o = {}) { return this.slab(roundRect(w, d, Math.min(r, w / 2 - 0.001, d / 2 - 0.001), o.seg ?? 3), y, y + h, { x, z, b: o.b ?? Math.min(0.04, h * 0.3), ...o }); }
  /** Rounded panel in XY, centered, from z to z+d. */
  panel(x, y, z, w, h, d, r = 0.08, o = {}) { this.push(x, y, 0); this.extrude(roundRect(w, h, Math.min(r, w / 2 - 0.001, h / 2 - 0.001), o.seg ?? 3), z, z + d, { back: false, b: o.b ?? Math.min(0.03, d * 0.35), ...o }); return this.pop(); }
  disc(x, y, z, r, d, n = 24, o = {}) { this.push(x, y, 0); this.extrude(circlePts(r, n), z, z + d, { back: false, b: o.b ?? Math.min(0.03, d * 0.35), ...o }); return this.pop(); }
  /** Horizontal ring. */
  ring(x, y, z, R, r, n = 24, rs = 6) { this.push(x, y, z, 0, PI / 2); this.torus(0, 0, 0, R, r, n, rs); return this.pop(); }
  /** Soft cushion: a superellipsoid. */
  puff(x, y, z, w, h, d, e = 0.35, n = 16, o = {}) {
    const rows = Math.max(6, n >> 1), base = this.n, ao = o.ao ?? 0.3;
    const sp = (v, k) => Math.sign(v) * Math.pow(Math.abs(v), k);
    const ev = o.ev ?? e;
    for (let i = 0; i <= rows; i++) {
      const t = -PI / 2 + (i / rows) * PI, ct = Math.cos(t), st = Math.sin(t);
      for (let j = 0; j <= n; j++) {
        const a = (j / n) * TAU, ca = Math.cos(a), sa = Math.sin(a);
        const px = sp(ct, ev) * sp(ca, e), py = sp(st, ev), pz = sp(ct, ev) * sp(sa, e);
        const nx = sp(ct, 2 - ev) * sp(ca, 2 - e), ny = sp(st, 2 - ev), nz = sp(ct, 2 - ev) * sp(sa, 2 - e);
        this.v(x + px * w / 2, y + py * h / 2, z + pz * d / 2, nx / w, ny / h, nz / d, px * w + pz * d, py * h + pz * d, 1 - ao * (0.5 - py * 0.5));
      }
    }
    for (let i = 0; i < rows; i++) for (let j = 0; j < n; j++) { const a = base + i * (n + 1) + j; this.quad(a, a + 1, a + n + 2, a + n + 1); }
    return this;
  }
  /**
   * Lofted tube with elliptical sections along a path.
   * sec(t) -> [rx, ry]; up hints the frame. Used for bones and hulls.
   */
  loft(pts, sec, n = 10, o = {}) {
    const P = pts.map((p) => new THREE.Vector3(...p)), N = P.length, base = this.n;
    const T = new THREE.Vector3(), S = new THREE.Vector3(), Up = new THREE.Vector3(), hint = new THREE.Vector3(...(o.up || [0, 1, 0]));
    const pos = [], frames = [];
    for (let i = 0; i < N; i++) {
      T.subVectors(P[Math.min(N - 1, i + 1)], P[Math.max(0, i - 1)]).normalize();
      S.crossVectors(T, hint); if (S.lengthSq() < 1e-6) S.set(1, 0, 0).cross(T); S.normalize(); Up.crossVectors(S, T);
      frames.push([S.clone(), Up.clone(), T.clone()]);
      const t = i / (N - 1), [rx, ry, oy = 0] = sec(t, i), row = [];
      for (let j = 0; j <= n; j++) {
        const a = (j / n) * TAU; let c = Math.cos(a), s = Math.sin(a);
        if (o.shape) [c, s] = o.shape(c, s, t);
        row.push(P[i].clone().addScaledVector(S, c * rx).addScaledVector(Up, s * ry + oy));
      }
      pos.push(row);
    }
    const du = new THREE.Vector3(), dv = new THREE.Vector3(), nn = new THREE.Vector3(), out = new THREE.Vector3();
    let len = 0;
    for (let i = 0; i < N; i++) {
      if (i) len += P[i].distanceTo(P[i - 1]);
      const t = i / (N - 1);
      for (let j = 0; j <= n; j++) {
        const jj = j % n;
        du.subVectors(pos[i][(jj + 1) % n], pos[i][(jj + n - 1) % n]);
        dv.subVectors(pos[Math.min(N - 1, i + 1)][jj], pos[Math.max(0, i - 1)][jj]);
        nn.crossVectors(dv, du);
        const a = (j / n) * TAU; out.copy(frames[i][0]).multiplyScalar(Math.cos(a)).addScaledVector(frames[i][1], Math.sin(a));
        if (nn.lengthSq() < 1e-12) nn.copy(out); nn.normalize(); if (nn.dot(out) < 0) nn.negate();
        if (o.col) this.c = rgb(o.col(t, a, Math.sin(a)));
        const q = pos[i][j];
        this.v(q.x, q.y, q.z, nn.x, nn.y, nn.z, len, (j / n) * 2, (o.k ? o.k(t) : 1) * (1 - (o.ao ?? 0.2) * (0.5 - nn.y * 0.5)));
      }
    }
    for (let i = 0; i < N - 1; i++) for (let j = 0; j < n; j++) { const a = base + i * (n + 1) + j; this.quad(a, a + 1, a + n + 2, a + n + 1); }
    if (o.cap) for (const [i, s] of [[0, -1], [N - 1, 1]]) {
      const c = new THREE.Vector3(); for (let j = 0; j < n; j++) c.add(pos[i][j]); c.multiplyScalar(1 / n);
      const T2 = frames[i][2].clone().multiplyScalar(s), ci = this.v(c.x, c.y, c.z, T2.x, T2.y, T2.z, 0, 0, 0.8);
      const ids = pos[i].map((q) => this.v(q.x, q.y, q.z, T2.x, T2.y, T2.z, q.x, q.y, 0.8));
      for (let j = 0; j < n; j++) this.otri(ci, ids[j], ids[j + 1]);
    }
    return this;
  }
  /**
   * Sculpted plate: an XY outline with holes, given thickness along Z.
   * half(x, y) is the half thickness, mid(x, y) the center offset. Edges are rounded.
   */
  plate(outline, holes, half, mid = () => 0, o = {}) {
    const fix = (pts, cw) => { const P = pts.map((p) => new THREE.Vector2(p[0], p[1])); if (THREE.ShapeUtils.isClockWise(P) !== cw) P.reverse(); return P; };
    const loops = [fix(outline, false), ...holes.map((h) => fix(h, true))];
    const b = o.b ?? 0.03;
    const inset = loops.map((P) => P.map((p, i) => {
      const n = P.length, a = P[(i + n - 1) % n], c = P[(i + 1) % n];
      const e1 = new THREE.Vector2().subVectors(p, a).normalize(), e2 = new THREE.Vector2().subVectors(c, p).normalize();
      const nx = e1.y + e2.y, ny = -(e1.x + e2.x), l = Math.hypot(nx, ny) || 1;
      return { x: p.x - (nx / l) * b, y: p.y - (ny / l) * b, nx: nx / l, ny: ny / l };
    }));
    const toV = (L) => L.map((p) => new THREE.Vector2(p.x, p.y));
    const tris = THREE.ShapeUtils.triangulateShape(toV(inset[0]), inset.slice(1).map(toV));
    const flat = inset.flat();
    for (const s of [1, -1]) {
      const ids = flat.map((p) => {
        const e = 0.05, f = (x, y) => s * mid(x, y) + half(x, y);
        const dx = (f(p.x + e, p.y) - f(p.x - e, p.y)) / (2 * e), dy = (f(p.x, p.y + e) - f(p.x, p.y - e)) / (2 * e);
        return this.v(p.x, p.y, mid(p.x, p.y) + s * half(p.x, p.y), -dx + p.nx * 0.25, -dy + p.ny * 0.25, s, p.x, p.y, s > 0 || o.both ? 1 : 0.85);
      });
      for (const t of tris) this.otri(ids[t[0]], ids[t[1]], ids[t[2]]);
      let off = 0;
      loops.forEach((P, li) => {
        const I = inset[li], n = P.length, k = li ? 0.6 : 0.9;
        const rim = P.map((p, i) => this.v(p.x, p.y, mid(p.x, p.y) + s * Math.max(0, half(p.x, p.y) - b), I[i].nx, I[i].ny, s * 0.3, p.x, p.y, k));
        for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.quad(ids[off + i], ids[off + j], rim[j], rim[i]); }
        if (s > 0) {
          const A = P.map((p, i) => this.v(p.x, p.y, mid(p.x, p.y) + Math.max(0, half(p.x, p.y) - b), I[i].nx, I[i].ny, 0, p.x, p.y, k));
          const Bq = P.map((p, i) => this.v(p.x, p.y, mid(p.x, p.y) - Math.max(0, half(p.x, p.y) - b), I[i].nx, I[i].ny, 0, p.x, p.y, k));
          for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.quad(A[i], A[j], Bq[j], Bq[i]); }
        }
        off += n;
      });
    }
    return this;
  }
  /** Copy another kit's finished geometry in under the current transform. */
  stamp(g, tint) {
    const P = g.attributes.position.array, N = g.attributes.normal.array, C = g.attributes.color.array, T = g.attributes.uv.array, S = g.attributes.aS.array, I = g.index.array;
    const base = this.n, c0 = this.c, keep = [this.layer, this.sway, this.fx, this.phase, this.us, this.uo, this.vo, this.swayFn];
    this.us = 1; this.uo = this.vo = 0; this.swayFn = null;
    for (let i = 0, n = P.length / 3; i < n; i++) {
      this.c = tint ? [C[i * 3] * tint[0], C[i * 3 + 1] * tint[1], C[i * 3 + 2] * tint[2]] : [C[i * 3], C[i * 3 + 1], C[i * 3 + 2]];
      this.layer = S[i * 4]; this.sway = S[i * 4 + 1]; this.fx = S[i * 4 + 2]; this.phase = S[i * 4 + 3];
      this.v(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], N[i * 3], N[i * 3 + 1], N[i * 3 + 2], T[i * 2], T[i * 2 + 1]);
    }
    for (let i = 0; i < I.length; i += 3) this.tri(base + I[i], base + I[i + 1], base + I[i + 2]);
    [this.layer, this.sway, this.fx, this.phase, this.us, this.uo, this.vo, this.swayFn] = keep; this.c = c0;
    return this;
  }
  /** Flat textured quad in XY facing +Z. */
  quadUV(r, x, y, z, w, h, k = 1) {
    const [u0, v0, u1, v1] = r;
    const a = this.rawUV(this.v(x - w / 2, y - h / 2, z, 0, 0, 1, 0, 0, k), u0, v0), b = this.rawUV(this.v(x + w / 2, y - h / 2, z, 0, 0, 1, 0, 0, k), u1, v0);
    const c = this.rawUV(this.v(x + w / 2, y + h / 2, z, 0, 0, 1, 0, 0, k), u1, v1), d = this.rawUV(this.v(x - w / 2, y + h / 2, z, 0, 0, 1, 0, 0, k), u0, v1);
    this.quad(a, b, c, d); return this;
  }
  /** Textured polygon in XY; uv maps the bounding box onto rect r. */
  polyUV(r, pts, z, k = 1) {
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const ids = pts.map(([x, y]) => this.rawUV(this.v(x, y, z, 0, 0, 1, 0, 0, k), r[0] + ((x - x0) / (x1 - x0)) * (r[2] - r[0]), r[1] + ((y - y0) / (y1 - y0)) * (r[3] - r[1])));
    for (const t of THREE.ShapeUtils.triangulateShape(pts.map((p) => new THREE.Vector2(...p)), [])) this.otri(ids[t[0]], ids[t[1]], ids[t[2]]);
    return this;
  }
  /** Textured quad lying flat, image top toward -Z. */
  flatUV(r, x, y, z, w, d, k = 1) { this.push(x, y, z, 0, -PI / 2); this.quadUV(r, 0, 0, 0, w, d, k); return this.pop(); }
}

// ---------------------------------------------------------------- atlas
export const FONT = { logo: '"Civic Logo", "Arial Rounded MT Bold", "Trebuchet MS", sans-serif', sans: '"Civic Sans", "Trebuchet MS", Arial, sans-serif', serif: '"Civic Serif", Georgia, "DejaVu Serif", serif' };
let fontsReady = null;
function loadFonts() {
  if (fontsReady) return fontsReady;
  if (!document.fonts || !window.FontFace) return (fontsReady = Promise.resolve());
  const list = [['Civic Logo', 'lilita-one-latin-400-normal', '400'], ['Civic Sans', 'figtree-latin-wght-normal', '300 900'], ['Civic Serif', 'cormorant-garamond-latin-wght-normal', '300 700']];
  fontsReady = Promise.all(list.map(([fam, file, weight]) => { const f = new FontFace(fam, `url(${import.meta.env.BASE_URL}hd/fonts/${file}.woff2) format('woff2')`, { weight }); document.fonts.add(f); return f.load().catch(() => null); }));
  fontsReady.then(() => { fontsReady.done = true; });
  return fontsReady;
}
loadFonts();

export class Atlas {
  constructor(W = 2048, H = 1024) {
    this.c = document.createElement('canvas'); this.c.width = W; this.c.height = H; this.g = this.c.getContext('2d');
    this.W = W; this.H = H; this.x = 0; this.y = 0; this.row = 0; this.items = []; this.memo = {};
    this.g.fillStyle = '#808080'; this.g.fillRect(0, 0, W, H);
  }
  add(w, h, fn, key) {
    if (key && this.memo[key]) return this.memo[key];
    const pad = 6;
    if (this.x + w + pad * 2 > this.W) { this.x = 0; this.y += this.row; this.row = 0; }
    if (this.y + h + pad * 2 > this.H) console.warn('civic atlas overflow');
    const it = { x: this.x + pad, y: this.y + pad, w, h, fn };
    this.x += w + pad * 2; this.row = Math.max(this.row, h + pad * 2);
    this.items.push(it); this.paint(it);
    const r = [(it.x + 1) / this.W, 1 - (it.y + h - 1) / this.H, (it.x + w - 1) / this.W, 1 - (it.y + 1) / this.H];
    if (key) this.memo[key] = r;
    return r;
  }
  paint({ x, y, w, h, fn }) {
    const g = this.g; g.save(); g.beginPath(); g.rect(x - 3, y - 3, w + 6, h + 6); g.clip(); g.translate(x, y); fn(g, w, h); g.restore();
  }
  texture() {
    if (this.t) return this.t;
    this.t = canvasTexture(this.c); this.t.anisotropy = 4;
    if (!fontsReady.done) fontsReady.then(() => { for (const it of this.items) this.paint(it); this.t.needsUpdate = true; });
    return this.t;
  }
}

// ---------------------------------------------------------------- materials
const SHARED_HEAD = /* glsl */`
uniform vec3 uPal[6];
uniform vec4 uRoom;      // half width, half depth, haze start, haze range
uniform vec4 uHaze;      // rgb, strength
uniform vec4 uLP[6];     // xyz, radius
uniform vec4 uLC[6];     // rgb, floor-only mix
uniform float uPulse; uniform vec3 uPulseCol;
vec3 civLights(vec3 w, vec3 n){
  vec3 acc = vec3(0.);
  for (int i = 0; i < 6; i++) {
    vec3 d = uLP[i].xyz - w; float l = length(d) + 1e-4;
    float a = clamp(1. - l / max(uLP[i].w, 1e-3), 0., 1.);
    float nl = clamp(dot(n, d / l) * .6 + .4, 0., 1.);
    acc += uLC[i].rgb * (a * a * nl);
  }
  return acc;
}
vec3 civHaze(vec3 c, vec3 w){
  vec2 q = max(abs(w.xz) - uRoom.xy, 0.);
  float d = length(q);
  float f = smoothstep(uRoom.z, uRoom.z + uRoom.w, d) * uHaze.w;
  float edge = smoothstep(.45, 1.6, d);
  c *= mix(vec3(1.), vec3(.78, .8, .9), edge);
  return mix(c, uHaze.rgb, f);
}
`;

export function roomUniforms({ hw, hd, pal = [], haze = 0x6a7a90, hazeRange = [2, 16], hazeK = 0.92, lights = [], pulse = 0xff80a0 }) {
  const u = {
    uPal: { value: Array.from({ length: 6 }, (_, i) => new THREE.Color(pal[i] ?? 0xffffff)) },
    uRoom: { value: new THREE.Vector4(hw, hd, hazeRange[0], hazeRange[1]) },
    uHaze: { value: (() => { const c = new THREE.Color(haze); return new THREE.Vector4(c.r, c.g, c.b, hazeK); })() },
    uLP: { value: Array.from({ length: 6 }, (_, i) => new THREE.Vector4(...(lights[i] ? lights[i].slice(0, 4) : [0, -100, 0, 1]))) },
    uLC: { value: Array.from({ length: 6 }, (_, i) => { if (!lights[i]) return new THREE.Vector4(); const c = new THREE.Color(lights[i][4]).multiplyScalar(lights[i][5] ?? 0.5); return new THREE.Vector4(c.r, c.g, c.b, 0); }) },
    uPulse: { value: 0 }, uPulseCol: { value: new THREE.Color(pulse) },
  };
  return u;
}
export function setLight(u, i, x, y, z, r, col, k) { u.uLP.value[i].set(x, y, z, r); const c = _c.set(col); u.uLC.value[i].set(c.r * k, c.g * k, c.b * k, 0); }
const _c = new THREE.Color();

export function civicMat(u, o = {}) {
  return toon({
    vertexColors: true, key: 'civic-main', soft: 0.2, ramp: 0.0, amb: 1.08, rim: 0.14, shade: o.shade ?? 0xf0ecff,
    uniforms: { ...u, uSurf: { value: surfaceArray() } },
    vhead: 'attribute vec4 aS; varying vec4 vS; varying vec2 vT;',
    vert: /* glsl */`
      vS = aS; vT = uv;
      if (aS.y > 0.) {
        float ph = aS.w * 6.283 + position.x * .9 + position.z * .7;
        float a = aS.y * 1.6;
        transformed.x += a * (sin(uTime * 1.3 + ph) * .7 + sin(uTime * 2.9 + ph * 1.7 + position.y * 2.) * .3);
        transformed.z += a * .7 * sin(uTime * 1.1 + ph * 1.3 + position.y * 1.5);
        transformed.y += a * .25 * sin(uTime * 2.1 + ph);
      }`,
    fhead: `uniform highp sampler2DArray uSurf; varying vec4 vS; varying vec2 vT; ${SHARED_HEAD}`,
    frag: /* glsl */`
      float code = floor(vS.z + .5); float slot = floor(code / 16.); float fx = code - slot * 16.;
      if (slot > .5) diffuseColor.rgb *= uPal[int(slot) - 1];
      vec3 tx = texture(uSurf, vec3(vT, floor(vS.x + .5))).rgb * 1.25;
      float macro = texture2D(uNoise, vHdW.xz * .06 + vHdW.y * .04).r;
      if (fx != 3. && fx != 6. && fx != 7.) diffuseColor.rgb *= tx * (.95 + macro * .1);
      if (fx == 8.) {
        float n = texture2D(uNoise, vHdW.xy * .21 + vHdW.z * .17).g;
        float vein = 1. - smoothstep(0., .05, abs(sin((vHdW.x + vHdW.y * 1.3 + vHdW.z) * 2.2 + n * 7.)));
        diffuseColor.rgb *= 1. - vein * .12;
      }
      if (fx == 9.) {
        float n = texture2D(uNoise, vHdW.xy * .5 + vHdW.z * .4).r;
        diffuseColor.rgb *= mix(vec3(.8, .7, .62), vec3(1.06, 1.04, 1.), smoothstep(.25, .7, n));
      }
    `,
    outc: /* glsl */`
      vec3 Vw = normalize(cameraPosition - vHdW);
      vec3 Nw = transformDirectionByInverseViewMatrix(normal, viewMatrix);
      float nv = max(dot(Nw, Vw), 0.); float fr = 1. - nv;
      vec3 alb = diffuseColor.rgb;
      outgoingLight += alb * civLights(vHdW, Nw);
      if (fx == 1. || fx == 8.) {
        vec3 H = normalize(Vw + uSunDir);
        float s = pow(max(dot(Nw, H), 0.), 40.);
        vec3 R = reflect(-Vw, Nw);
        float env = smoothstep(.55, .75, R.y) * .10 + smoothstep(.1, .2, R.y) * (1. - smoothstep(.25, .35, R.y)) * .06;
        outgoingLight += (alb * .6 + .4) * smoothstep(.35, .6, s) * (fx == 8. ? .25 : .5) * hdShadow + (alb * .5 + .5) * (fr * fr * .22 + env);
      } else if (fx == 2.) {
        vec3 R = reflect(-Vw, Nw);
        float band = smoothstep(-.2, .5, R.y) * .55 + smoothstep(.75, .9, sin(R.x * 4. + R.z * 3. + vHdW.y)) * .25;
        vec3 H = normalize(Vw + uSunDir);
        float s = pow(max(dot(Nw, H), 0.), 24.);
        outgoingLight = outgoingLight * (.62 + band * .75) + (alb * .8 + .25) * smoothstep(.4, .65, s) * .8 * hdShadow + alb * fr * fr * .4;
      } else if (fx == 3.) {
        outgoingLight = alb * (.85 + .35 * nv) * (.97 + .03 * sin(uTime * 2. + vHdW.x));
      } else if (fx == 4.) {
        outgoingLight += alb * fr * fr * .35;
      } else if (fx == 5.) {
        outgoingLight += alb * uSunCol * .10 * hdShadow;
      } else if (fx == 6.) {
        outgoingLight = mix(outgoingLight, alb, .8);
      } else if (fx == 7.) {
        outgoingLight = alb * (.9 + .1 * sin(uTime * 2.2 + vHdW.x * .8)) + uPulseCol * uPulse * (1.6 + .8 * sin(uTime * 14. - vHdW.y * 5. + vHdW.x * 2.));
      } else if (fx == 9.) {
        outgoingLight += vec3(1., .85, .65) * smoothstep(.5, .9, fr) * .12;
      }
      outgoingLight = civHaze(outgoingLight, vHdW);
    `,
  });
}

/** Textured decals. Vertex color scales brightness; aS.z = 1 marks self-lit, 2 marks a window view with parallax shimmer. */
export function decalMat(u, map) {
  return toon({
    map, vertexColors: true, key: 'civic-decal', soft: 0.2, amb: 1.1,
    uniforms: { ...u },
    vhead: 'attribute vec4 aS; varying float vMode; varying vec2 vD;',
    vert: 'vMode = aS.z; vD = uv;',
    fhead: `varying float vMode; varying vec2 vD; ${SHARED_HEAD}`,
    outc: /* glsl */`
      vec3 Nw = transformDirectionByInverseViewMatrix(normal, viewMatrix);
      vec3 Vw = normalize(cameraPosition - vHdW);
      vec3 lit = outgoingLight + diffuseColor.rgb * civLights(vHdW, Nw);
      if (vMode > 1.5) {
        float g = fract((vHdW.x + vHdW.z) * .45 + vHdW.y * .35 + (Vw.x + Vw.z) * .6);
        float gl = smoothstep(.5, .52, g) * (1. - smoothstep(.62, .64, g)) + smoothstep(.7, .71, g) * (1. - smoothstep(.74, .75, g));
        outgoingLight = diffuseColor.rgb + gl * .10;
      } else if (vMode > .5) outgoingLight = diffuseColor.rgb * (.98 + .02 * sin(uTime * 3. + vHdW.y * 20.));
      else outgoingLight = max(lit, diffuseColor.rgb * .55);
      outgoingLight = civHaze(outgoingLight, vHdW);
    `,
  });
}

/**
 * Floor: painted layout texture times a procedural tile pattern, with soft sheen.
 * style 0 square tiles, 1 checker, 2 marble slabs, 3 planks.
 */
export function floorMat(u, map, { style = 0, tile = 1, sheen = 0.12, grout = 0.12, vary = 0.05 } = {}) {
  return toon({
    map, key: 'civic-floor', soft: 0.3, amb: 1.05,
    uniforms: { ...u, uFl: { value: new THREE.Vector4(style, tile, sheen, grout) }, uVar: { value: vary } },
    fhead: `uniform vec4 uFl; uniform float uVar; ${SHARED_HEAD}`,
    frag: /* glsl */`
      vec2 fp = vHdW.xz / uFl.y;
      if (uFl.x == 2.) fp.x += .5 * mod(floor(fp.y), 2.);
      if (uFl.x == 3.) { fp = vec2(vHdW.x / (uFl.y * 5.), vHdW.z / uFl.y); fp.x += hdHash(vec2(floor(fp.y), 3.)); }
      vec2 id = floor(fp), f = fract(fp);
      vec2 sc = uFl.x == 3. ? vec2(5., 1.) : vec2(1.);
      vec2 ed = min(f, 1. - f) * sc;
      float e = min(ed.x, ed.y);
      float aa = fwidth(e) + .004;
      float line = 1. - smoothstep(.012, .012 + aa * 1.5 + .01, e);
      float hsh = hdHash(id + 17.);
      float mask = 1.;
      float n1 = texture2D(uNoise, vHdW.xz * .08).r, n2 = texture2D(uNoise, vHdW.xz * .23 + hsh).g;
      float pat = 1. + (hsh - .5) * 2. * uVar;
      if (uFl.x == 1.) pat *= mod(id.x + id.y, 2.) > .5 ? .93 : 1.03;
      if (uFl.x == 2.) { float v = 1. - smoothstep(0., .06, abs(sin((vHdW.x * .8 + vHdW.z * 1.1) * 2.5 + n2 * 9. + hsh * 6.))); pat *= 1. - v * .07; }
      if (uFl.x == 3.) pat *= .94 + .12 * texture2D(uNoise, vec2(vHdW.x * .05 + hsh, vHdW.z * .9)).a;
      pat *= 1. - line * uFl.w;
      diffuseColor.rgb *= mix(1., pat, mask) * (.95 + n1 * .1);
    `,
    outc: /* glsl */`
      vec3 Vw = normalize(cameraPosition - vHdW);
      outgoingLight += diffuseColor.rgb * civLights(vHdW, vec3(0., 1., 0.));
      // broad painted sheen streaks
      float st = vHdW.x * .35 - vHdW.z * .5 + Vw.x * 1.5 + (n1 - .5) * .6;
      float sh = smoothstep(.55, .95, sin(st * 1.3)) * .6 + smoothstep(.8, 1., sin(st * 3.1 + 1.)) * .4;
      float fr = 1. - max(Vw.y, 0.);
      outgoingLight += vec3(1., .97, .94) * uFl.z * (sh * .8 + fr * fr * 1.5) * (.4 + .6 * hdShadow) * mask * (1. - line);
      outgoingLight = civHaze(outgoingLight, vHdW);
    `,
  });
}

// ---------------------------------------------------------------- glass and light effects
let glassM;
export function glassMat() {
  return (glassM ||= shader({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexColors: true,
    vertexShader: `varying vec3 vW; varying vec3 vN; varying vec3 vC; varying vec2 vU;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vC = color; vU = uv; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec3 vW; varying vec3 vN; varying vec3 vC; varying vec2 vU;
      void main(){
        vec3 V = normalize(cameraPosition - vW); vec3 N = normalize(vN);
        float fr = 1. - abs(dot(N, V));
        float g = fract((vW.x + vW.z) * .7 + vW.y * .6 + (V.x + V.z) * .5);
        float gl = smoothstep(.50, .53, g) * (1. - smoothstep(.60, .63, g)) + smoothstep(.68, .70, g) * (1. - smoothstep(.72, .74, g));
        float a = .10 + fr * fr * .45 + gl * .16;
        gl_FragColor = vec4(hdDim(vC * (1. + gl * .6)), clamp(a, 0., .8));
      }`,
  }));
}

/** Additive light cards. aS.z: 0 soft pool, 1 shaft (uv.y 0 at source), 2 rectangular window patch. */
let addM;
export function addMat() {
  return (addM ||= shader({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexColors: true,
    vertexShader: `attribute vec4 aS; varying vec3 vC; varying vec2 vU; varying float vK; varying vec3 vW;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vC = color; vU = uv; vK = aS.z; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec3 vC; varying vec2 vU; varying float vK; varying vec3 vW;
      void main(){
        float a;
        vec2 q = vU * 2. - 1.;
        if (vK < .5) { a = clamp(1. - length(q), 0., 1.); a = a * a * (3. - 2. * a); a *= a; }
        else if (vK < 1.5) {
          a = smoothstep(1., .2, abs(q.x)) * smoothstep(0., .12, vU.y) * (1. - smoothstep(.25, 1., vU.y));
          a *= .65 + .7 * texture2D(uNoise, vec2(vU.x * .8 + vW.x * .1 + uTime * .01, vU.y * .1)).r;
        } else {
          vec2 e = smoothstep(vec2(1.), vec2(.82), abs(q));
          vec2 m = smoothstep(vec2(.03), vec2(.12), abs(q * vec2(1., 1.)));
          a = e.x * e.y * m.x * m.y;
        }
        gl_FragColor = vec4(hdDim(vC * a), 1.);
      }`,
  }));
}
/** Multiply contact shadows. */
let shadeM;
export function shadeMat() {
  return (shadeM ||= shader({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
    vertexShader: `attribute vec4 aS; varying vec3 vC; varying vec2 vU; varying vec3 vK;
      void main(){ vC = color; vU = uv; vK = aS.yzw; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec3 vC; varying vec2 vU; varying vec3 vK;
      void main(){
        vec2 d = max(abs(vU) - vK.xy, 0.);
        float a = 1. - smoothstep(0., vK.z, length(d));
        gl_FragColor = vec4(mix(vec3(1.), vC, a * a), 1.);
      }`,
  }));
}

// ---------------------------------------------------------------- assembly
/** Collects static geometry for one cached room layout. */
export class Build {
  constructor(seed, hw, hd, atlas = [2048, 1024]) {
    this.hw = hw; this.hd = hd;
    this.K = new CKit(seed);      // shadow casters
    this.S = new CKit(seed + 1);  // shell: receives only
    this.O = new CKit(seed + 2);  // surroundings
    this.T = new CKit(seed + 3);  // decals
    this.G = new CKit(seed + 4);  // glass
    this.L = new CKit(seed + 5);  // additive light
    this.D = new CKit(seed + 6);  // contact shadows
    this.A = new Atlas(...atlas);
    this.cols = [];
    this.T.m(0xffffff);
  }
  rect(x, z, hw, hd, ry = 0) { this.cols.push(['r', x, z, hw, hd, ry]); }
  circ(x, z, r) { this.cols.push(['c', x, z, r]); }
  /** Decal on the XY plane of the current T transform. mode 0 lit, 1 emissive, 2 window. */
  decal(r, x, y, z, w, h, mode = 0, k = 1) { this.T.fx = mode; this.T.c = [k, k, k]; this.T.quadUV(r, x, y, z, w, h); }
  decalPoly(r, pts, z, mode = 0, k = 1) { this.T.fx = mode; this.T.c = [k, k, k]; this.T.polyUV(r, pts, z); }
  /** Run fn with K and T sharing a transform. */
  at(x, y, z, ry, fn, rx = 0, rz = 0, s = 1) { for (const k of [this.K, this.T, this.G, this.L]) k.push(x, y, z, ry, rx, rz, s); fn(); for (const k of [this.K, this.T, this.G, this.L]) k.pop(); }
  card(pts, col, kind = 0, k = 1) {
    const L = this.L; L.c = mul(col, k); L.fx = kind;
    const uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
    const ids = pts.map((p, i) => L.rawUV(L.v(p[0], p[1], p[2], 0, 1, 0), uv[i][0], uv[i][1]));
    L.quad(...ids);
  }
  pool(x, y, z, rx, rz, col, k = 0.3) { this.card([[x - rx, y, z - rz], [x + rx, y, z - rz], [x + rx, y, z + rz], [x - rx, y, z + rz]], col, 0, k); }
  halo(x, y, z, rx, ry, col, k = 0.3) { this.card([[x - rx, y - ry, z], [x + rx, y - ry, z], [x + rx, y + ry, z], [x - rx, y + ry, z]], col, 0, k); }
  /** Soft contact shadow under a footprint. */
  blob(x, z, hw, hd, soft = 0.5, k = 0.45, y = 0.012) {
    const D = this.D; D.c = [1 - k, 1 - k * 1.05, 1 - k * 0.85];
    const ids = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => {
      const i = D.rawUV(D.v(x + a * (hw + soft), y, z + b * (hd + soft), 0, 1, 0), a * (hw + soft), b * (hd + soft));
      D.S.set([0, hw, hd, soft], i * 4); return i;
    });
    D.quad(...ids);
  }
  glass(pts, col = 0xcfeeff) { this.G.c = rgb(col); const G = this.G; const a = new THREE.Vector3(...pts[0]), b = new THREE.Vector3(...pts[1]), c = new THREE.Vector3(...pts[2]); const n = b.sub(a).cross(c.sub(a)).normalize(); G.face(pts, [n.x, n.y, n.z]); }
  finish(extra = {}) {
    const g = (k) => (k.n ? k.geometry() : null);
    return { K: g(this.K), S: g(this.S), O: g(this.O), T: g(this.T), G: g(this.G), L: g(this.L), D: g(this.D), tex: this.T.n ? this.A.texture() : null, cols: this.cols, nature: this.nature, ...extra };
  }
}

const cache = new Map();
export function cached(key, fn) { if (!cache.has(key)) cache.set(key, fn()); return cache.get(key); }
export function part(key, fn) { return cached('part:' + key, () => { const K = new CKit(7); fn(K); return K.geometry(); }); }

export function mesh(geo, mat, cast = true, receive = true) { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = receive; return m; }

export function mount(A, B, R) {
  const S = A.scene, add = (geo, mat, c, r, order = 0) => { if (!geo) return null; const m = mesh(geo, mat, c, r); m.renderOrder = order; m.matrixAutoUpdate = false; S.add(m); return m; };
  add(B.K, R.mat, true, true); add(B.S, R.mat, false, true); add(B.O, R.mat, false, false);
  if (B.T) add(B.T, decalMat(R.u, B.tex), false, true);
  add(B.D, shadeMat(), false, false, 1); add(B.L, addMat(), false, false, 3); add(B.G, glassMat(), false, false, 4);
  if (B.nature) {
    const N = createNature(B.nature);
    N.object.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
    S.add(N.object); A.updaters.push((dt, t, cam) => N.update(dt, t, cam));
  }
  for (const c of B.cols) c[0] === 'r' ? A.rect(c[1], c[2], c[3], c[4], c[5]) : A.circ(c[1], c[2], c[3]);
}

/** Canvas floor layout. fn(g) draws in meters with the origin at the room center. */
export function floorTex(hw, hd, fn, ppm = 64) {
  const c = document.createElement('canvas'); c.width = Math.round(hw * 2 * ppm); c.height = Math.round(hd * 2 * ppm);
  const g = c.getContext('2d'); g.setTransform(ppm, 0, 0, ppm, hw * ppm, hd * ppm); fn(g);
  const t = canvasTexture(c); return t;
}
export function addFloor(A, R, tex, o) {
  const geo = cached(`floor${A.hw}x${A.hd}`, () => new THREE.PlaneGeometry(A.hw * 2, A.hd * 2).rotateX(-PI / 2));
  const m = mesh(geo, floorMat(R.u, tex, o), false, true); A.scene.add(m); return m;
}

export function setupRoom(A, light, opts) {
  const { env } = createIndoorLight(A.scene, { background: opts.haze, far: 32, ...light });
  const u = roomUniforms({ hw: A.hw, hd: A.hd, ...opts });
  return { env, u, mat: civicMat(u, opts) };
}

/** One-shot event timer driven by dt. */
export function eventTimer(dur) {
  const s = { t: -1, k: 0, on: false, fire() { s.t = 0; s.on = true; }, step(dt) { if (!s.on) return; s.t += dt; s.k = s.t / dur; if (s.t >= dur) { s.on = false; s.t = -1; s.k = 0; } } };
  return s;
}
