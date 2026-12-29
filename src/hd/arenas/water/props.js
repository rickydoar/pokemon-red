import * as THREE from 'three';
import { toon, QUALITY } from '../../shared.js';
import { Kit, curve, archPts, sag } from '../../town/kit.js';
import { leaf, flower, bush, FLOWERS } from '../../town/parts.js';
import { canvasTexture } from '../../town/tex.js';
import { C, S, FX, set, gold, glow, gloss, gem, pearl, mix, mul, seg, AQ_GLSL } from './mat.js';
import { Buf } from './fx.js';

export const BLOOM = [0xff7aa8, 0xffb0cc, 0xfff4f0, 0xffd04a];

/** Teardrop outline (Cascade Badge), height h, centered. */
export function dropPts(h, n = 20) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    const x = Math.sin(t) * Math.pow(Math.sin(t / 2), 1.3) * 0.46, y = Math.cos(t) * 0.5;
    out.push([x * h, y * h]);
  }
  return out;
}
export function starPts(r, inner = 0.45, n = 5, rot = Math.PI / 2) {
  return Array.from({ length: n * 2 }, (_, i) => { const a = rot + (i * Math.PI) / n, rr = i % 2 ? r * inner : r; return [Math.cos(a) * rr, Math.sin(a) * rr]; });
}

/** Fluted column with base and capital. */
export function column(K, x, y, z, r, h, o = {}) {
  const n = o.seg ?? seg(16, 10), c = o.col ?? C.ivory;
  set(K, c);
  K.lathe(x, y, z, [[r * 1.45, 0, 0.8], [r * 1.45, r * 0.5], [r * 1.25, r * 0.62], [r * 1.3, r * 0.8], [r * 1.05, r * 1.0]], n);
  set(K, c, o.plain ? 0 : S.flute);
  K.lathe(x, y, z, [[r * 1.05, r, 0.9], [r, h * 0.5], [r * 0.86, h - r * 1.1, 0.92]], n);
  gold(K); K.lathe(x, y, z, [[r * 0.88, h - r * 1.25], [r * 1.0, h - r * 1.15], [r * 1.0, h - r * 1.0], [r * 0.9, h - r * 0.95]], n);
  set(K, c); K.lathe(x, y, z, [[r * 0.9, h - r * 0.95, 0.85], [r * 1.15, h - r * 0.6], [r * 1.45, h - r * 0.4], [r * 1.5, h - r * 0.35], [r * 1.5, h], [0, h]], n);
}

/** Scallop shell fanning up in the XY plane from the origin, cupping toward +Z. */
export function shell(K, R, o = {}) {
  const ribs = o.ribs ?? 9, span = o.span ?? 2.5, depth = o.depth ?? R * 0.22, c1 = o.c1 ?? 0xfff0e4, c2 = o.c2 ?? 0xffb8a8;
  set(K, c1, 0, FX.gloss);
  const nu = ribs * (QUALITY.low ? 2 : 4), nv = 6;
  const f = (u, v) => {
    const a = (u - 0.5) * span, rib = Math.cos(u * ribs * Math.PI * 2);
    const rr = R * (0.08 + 0.92 * v) * (1 + 0.035 * rib * v) * (1 - 0.18 * Math.pow(Math.abs(u - 0.5) * 2, 2));
    const z = -depth * Math.sin(v * 2.4) + rib * R * 0.05 * v + (o.lean ?? 0) * v;
    return [Math.sin(a) * rr, Math.cos(a) * rr, z, (0.62 + 0.38 * v) * (0.86 + 0.14 * rib)];
  };
  K.grid(nu, nv, f, { two: true, col: (u, v) => mix(c2, c1, Math.min(1, v * 1.1 + 0.25 * Math.cos(u * ribs * Math.PI * 2))) });
  gold(K); const rim = []; for (let i = 0; i <= nu; i++) rim.push(f(i / nu, 1).slice(0, 3));
  K.tube(rim, R * 0.022, 5);
}

/** Faceted, glowing Cascade emblem in the XY plane. */
export function emblem(K, h, d = h * 0.14) {
  gold(K); K.extrude(dropPts(h * 1.16, 32), -d, d * 0.3, { b: d * 0.3 });
  gem(K, 0x1f7cf0);
  const pts = dropPts(h, 32);
  K.grid(32, 5, (u, v) => {
    const i = Math.round(u * 32) % 32, [x, y] = pts[i], s = Math.cos(v * 1.5708);
    return [x * s, -h * 0.15 + (y + h * 0.15) * s, d * 0.3 + Math.sin(v * 1.5708) * d * 1.6];
  }, { n: (p) => [p[0] / h * 2.5, (p[1] + h * 0.15) / h * 2, 0.6] });
  glow(K, 0xbfefff); K.ball(-h * 0.11, -h * 0.12, d * 1.75, h * 0.035, h * 0.07, h * 0.02, 8, 5);
}

/** Domed, five-point star with a gem core, in the XY plane. */
export function starGem(K, r, c = 0xf2b84a, core = 0xff3050) {
  const pts = starPts(r, 0.5, 5);
  const sm = []; for (let i = 0; i < 10; i++) { const a = pts[i], b = pts[(i + 1) % 10]; sm.push(a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); }
  gloss(K, c);
  for (const sg of [1, -1]) K.grid(20, 3, (u, v) => { const [x, y] = sm[Math.round(u * 20) % 20], s = 1 - v * 0.98; return [x * s, y * s, sg * r * 0.28 * Math.sin(v * 1.5708), 0.8 + v * 0.3]; }, { n: (p) => [p[0] / r, p[1] / r, sg * 0.8] });
  gold(K); K.torus(0, 0, r * 0.24, r * 0.3, r * 0.06, 16, 5);
  gem(K, core); K.ball(0, 0, r * 0.26, r * 0.26, r * 0.26, r * 0.16, 12, 8);
}

/** Curved balustrade or wall segment helper: ring sector solid. */
export function drum(K, x, y, z, r, h, o = {}) {
  const b = o.b ?? Math.min(0.12, h * 0.2);
  K.lathe(x, y, z, [[r, 0, o.k0 ?? 0.75], [r, h * 0.5, 0.95], [r, h - b], [r - b, h], [o.inner ?? 0, h]], o.seg ?? seg(32, 18), o);
}

export function palm(K, x, y, z, h, lean = 0.15) {
  const a = K.rnd(0, 6.28), lx = Math.cos(a) * lean * h, lz = Math.sin(a) * lean * h;
  const pts = curve([[x, y - 0.2, z], [x + lx * 0.2, y + h * 0.4, z + lz * 0.2], [x + lx * 0.6, y + h * 0.75, z + lz * 0.6], [x + lx, y + h, z + lz]], 8);
  set(K, 0xc09a70); K.tube(pts, (t) => h * (0.045 - 0.02 * t) * (1 + 0.08 * Math.sin(t * 40)), 7, { k: (t) => 0.7 + 0.3 * t });
  const [tx, ty, tz] = pts[8];
  set(K, 0x8a6a40); K.ball(tx, ty - h * 0.02, tz, h * 0.05, h * 0.045, h * 0.05, 6, 4);
  K.phase = K.R();
  const n = QUALITY.low ? 8 : 11, nl = QUALITY.low ? 6 : 9;
  for (let i = 0; i < n; i++) {
    const up = i % 3 === 0, yaw = (i / n) * 6.283 + K.rnd(-0.2, 0.2), cx = Math.cos(yaw), cz = Math.sin(yaw);
    const len = h * K.rnd(0.5, 0.62), rise = up ? 0.9 : 0.5, droop = up ? 1.0 : 0.95;
    const at = (t) => [tx + cx * len * t * 0.9, ty + len * (rise * t - droop * t * t), tz + cz * len * t * 0.9];
    const base = mix(C.leaf, C.leaf2, up ? 0.7 : K.rnd(0, 0.4));
    leaf(K, tx, ty, tz, yaw, len, h * 0.07, rise * 1.0, droop, base, h * 0.025);
    set(K, base, 0, FX.leaf);
    for (let j = 1; j <= nl; j++) {
      const t = j / (nl + 1), p = at(t), w = len * 0.26 * Math.sin(Math.PI * (0.15 + t * 0.8));
      for (const sd of [-1, 1]) for (const fl of [1, -1]) {
        K.col(mix(base, C.leaf2, t * 0.5));
        const V = (f, o, dn, k) => { K.sway = h * 0.025 * t; return K.v(p[0] + cx * f - cz * o * sd, p[1] - dn, p[2] + cz * f + cx * o * sd, cx * 0.3 - cz * sd * 0.4, fl, cz * 0.3 + cx * sd * 0.4, 0, 0, k * (fl > 0 ? 1 : 0.8)); };
        const a = V(-len * 0.05, 0, 0, 0.7), b = V(len * 0.06, 0, 0, 0.8), m = V(len * 0.1, w * 0.6, w * 0.15, 1), e = V(len * 0.14, w, w * 0.5, 1.1);
        K.quad(a, b, e, m);
      }
    }
    K.sway = 0;
  }
}

export function planter(K, x, y, z, r, o = {}) {
  set(K, o.col ?? C.ivory);
  K.lathe(x, y, z, [[r * 0.6, 0, 0.75], [r * 0.7, r * 0.15], [r * 0.55, r * 0.3], [r * 0.95, r * 0.75], [r * 1.05, r * 0.95, 1.05], [r * 0.9, r], [r * 0.85, r * 0.9, 0.6]], seg(16, 10));
  gold(K); K.lathe(x, y, z, [[r * 0.97, r * 0.74], [r * 1.03, r * 0.78], [r * 1.05, r * 0.86], [r * 1.02, r * 0.88]], seg(16, 10));
  bush(K, x, y + r * 1.15, z, r * 0.95, { flowers: o.flowers ?? BLOOM, nf: o.nf ?? 9, fs: r * 0.2, col: C.leaf });
}

/** Lotus blossom floating at y. */
export function lotus(K, x, y, z, r) {
  for (let l = 0; l < 2; l++) {
    const n = 7 - l * 2;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + l * 0.4, c = Math.cos(a), s = Math.sin(a), L = r * (1 - l * 0.3), rise = l ? 1.1 : 0.45;
      set(K, 0xffffff, 0, FX.leaf);
      K.grid(2, 3, (u, v) => { const w = (u - 0.5) * r * 0.55 * Math.sin(Math.PI * Math.min(0.97, v * 0.9 + 0.08)); const f = L * v * (l ? 0.6 : 1); return [x + c * f - s * w, y + L * rise * v * v + Math.abs(w) * 0.3, z + s * f + c * w]; }, { two: true, col: (u, v) => mix(0xfff6f0, 0xff6aa0, v) });
    }
  }
  glow(K, 0xffc040); K.ball(x, y + r * 0.2, z, r * 0.22, r * 0.18, r * 0.22, 6, 4);
}

export function lilyPad(K, x, y, z, r) {
  set(K, K.vary(0x4fae58, 0.12), 0, FX.leaf);
  const a0 = K.rnd(0, 6);
  K.grid(10, 1, (u, v) => { const a = a0 + u * 5.7, rr = r * (0.05 + v); return [x + Math.cos(a) * rr, y + v * 0.02, z + Math.sin(a) * rr, 0.8 + v * 0.3]; }, { n: () => [0, 1, 0] });
}

/** Striped swim ring in the XY plane. */
export function ring(K, R, r, c = C.coral) {
  for (let i = 0; i < 8; i++) {
    gloss(K, i % 2 ? 0xfaf6ee : c);
    const pts = []; for (let j = 0; j <= 4; j++) { const a = ((i + j / 4) / 8) * 6.2832; pts.push([Math.cos(a) * R, Math.sin(a) * R, 0]); }
    K.tube(pts, r, 8);
  }
}

export function lampPost(K, x, y, z, h, s = 1) {
  set(K, C.navy, 0, FX.gloss);
  K.lathe(x, y, z, [[0.2 * s, 0], [0.18 * s, 0.12 * s], [0.1 * s, 0.2 * s], [0.12 * s, 0.35 * s], [0.06 * s, 0.5 * s], [0.045 * s, h]], 10);
  gold(K); K.lathe(x, y + 0.48 * s, z, [[0.07 * s, 0], [0.1 * s, 0.04 * s], [0.07 * s, 0.08 * s]], 10);
  K.lathe(x, y + h - 0.12 * s, z, [[0.05 * s, 0], [0.09 * s, 0.06 * s], [0.2 * s, 0.2 * s], [0.12 * s, 0.22 * s]], 10);
  K.lathe(x, y + h + 0.46 * s, z, [[0.1 * s, 0], [0.04 * s, 0.08 * s], [0, 0.18 * s]], 8);
  glow(K, 0xffd8a0); K.ball(x, y + h + 0.28 * s, z, 0.19 * s, 0.21 * s, 0.19 * s, 12, 8);
  return [x, y + h + 0.3 * s, z];
}

/** Hanging banners with a shader-drawn emblem, plus pennant strings. */
export class Cloth {
  constructor() { this.B = new Buf({ position: 3, normal: 3, color: 3, aC: 4 }); this.k = 0; }
  banner(x, y, z, ry, w, h, col, amp = 0.25) {
    const c = Math.cos(ry), s = Math.sin(ry), cc = new THREE.Color(col).toArray(), ph = (this.k++ * 0.37) % 1;
    this.B.grid(4, 8, (u, v) => { const lx = (u - 0.5) * w; return { position: [x + c * lx, y - v * h, z - s * lx], normal: [s, 0, c], color: cc, aC: [u, v, ph + amp * 0, w / h] }; });
  }
  bunting(K, A, B, drop, n, size) {
    set(K, 0xf4ecd8); K.tube(sag(A, B, drop, 12), size * 0.03, 3);
    const dx = B[0] - A[0], dz = B[2] - A[2], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L;
    const cols = [C.coral, C.yellow, 0xfaf6ee, C.aqua, C.blue];
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, px = A[0] + dx * t, py = A[1] + (B[1] - A[1]) * t - drop * 4 * t * (1 - t), pz = A[2] + dz * t;
      const cc = new THREE.Color(cols[i % 5]).toArray(), ph = (this.k++ * 0.37) % 1;
      const V = (o, v) => this.B.v({ position: [px + ux * o * size * 0.5, py - v * size * 1.2, pz + uz * o * size * 0.5], normal: [-uz, 0, ux], color: cc, aC: [o * 0.5 + 0.5, v, ph, -1] });
      this.B.i.push(V(-1, 0), V(1, 0), V(0, 1));
    }
  }
  build(amp = 0.3) {
    const m = toon({
      vertexColors: true, key: 'aqua-cloth', side: THREE.DoubleSide, trans: 0.6, soft: 0.3, amb: 1.25,
      uniforms: { uAmp: { value: amp } },
      vhead: 'attribute vec4 aC; uniform float uAmp; varying vec4 vC; varying float vF;',
      vert: `vC=aC; float w=aC.y*aC.y*(aC.w<0.?1.6:1.); float ph=uTime*2.4+aC.z*6.28-aC.y*4.+aC.x*1.5;
        vF=sin(ph); transformed+=normal*(vF*.7+.5+.3*sin(ph*1.9))*w*uAmp;`,
      fhead: `varying vec4 vC; varying float vF; ${AQ_GLSL}`,
      frag: `if(vC.w>0.){
        vec2 q=vec2((vC.x-.5)*vC.w, 1.-vC.y); float aa=fwidth(q.x)+.002;
        float cut=abs(q.x)/vC.w*.3; if(q.y<cut) discard;
        float edge=min(min((.5-abs(vC.x-.5))*vC.w, q.y-cut), vC.y);
        vec3 g=vec3(.95,.62,.18);
        float trim=1.-smoothstep(.012,.012+aa,abs(edge-.035));
        vec2 e=(q-vec2(0.,.58))/vC.w;
        float d=aqDrop(e*1.25);
        float ringm=1.-smoothstep(.02,.02+aa*3.,abs(length(e+vec2(0.,.02))-.36));
        diffuseColor.rgb*=.85+.25*(1.-vC.y)+vF*.06*vC.y;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.95),1.-smoothstep(0.,aa*3.,d));
        diffuseColor.rgb=mix(diffuseColor.rgb,g,max(trim,ringm));
      }`,
    });
    const me = new THREE.Mesh(this.B.geo(), m); me.name = 'aqua-cloth'; return me;
  }
}

let signTex;
export function signMesh(w, h) {
  if (!signTex) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 192; const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 192); gr.addColorStop(0, '#2a86d8'); gr.addColorStop(1, '#164a9a'); g.fillStyle = gr; g.fillRect(0, 0, 1024, 192);
    g.strokeStyle = 'rgba(160,230,255,.25)'; g.lineWidth = 8;
    for (let k = 0; k < 3; k++) { g.beginPath(); for (let x = 0; x <= 1024; x += 16) g.lineTo(x, 150 + k * 16 + Math.sin(x / 40 + k) * 7); g.stroke(); }
    g.strokeStyle = '#f4c25a'; g.lineWidth = 8; g.beginPath(); g.roundRect(10, 10, 1004, 172, 24); g.stroke();
    g.font = '900 104px "Trebuchet MS","Verdana","DejaVu Sans",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const tw = g.measureText('CERULEAN GYM').width; if (tw > 900) g.font = `900 ${(104 * 900) / tw}px "Trebuchet MS","Verdana","DejaVu Sans",sans-serif`;
    g.strokeStyle = '#0e2f6a'; g.lineWidth = 16; g.strokeText('CERULEAN GYM', 512, 106); g.fillStyle = '#fffaf0'; g.fillText('CERULEAN GYM', 512, 100);
    signTex = canvasTexture(c);
  }
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), toon({ map: signTex, key: 'aqua-sign', outc: 'outgoingLight = max(outgoingLight, diffuseColor.rgb*.95);' }));
}

/** Arch frame (moulding) around an opening in the XY plane. */
export function archFrame(K, w, h, t, z = 0, rise = w / 2) {
  const pts = archPts(w, h, rise, 14); const path = [pts[1], ...pts.slice(2), pts[0]].map(([x, y]) => [x, y, z]);
  K.tube(path, t, 6);
}
export { archPts, leaf, flower, bush, FLOWERS, Kit, curve, mul };
