import * as THREE from 'three';
import { shader } from '../../../../../hd/shared.js';
import { FX, rgb } from '../../../../../hd/town/kit.js';
import { CFX } from '../../../../../hd/world/civic/mat.js';
import { Q, HP, TAU } from '../../../../../hd/world/civic/common.js';

// Shared shapes for the Saffron landmarks. Tower massing is emitted as loose quads and unbeveled
// boxes: the civic and world simplifiers keep those whole at every distance.

export const LOW = Q < 0.6, MID = Q < 0.9;
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp01 = (t) => Math.max(0, Math.min(1, t));

/** Unbeveled box standing on y0. */
export const blk = (K, x, y0, z, w, h, d, skip = 'y') => K.box(x, y0 + h / 2, z, w, h, d, { b: 0, skip });
/** Beveled box standing on y0. */
export const soft = (K, x, y0, z, w, h, d, b = 0.05, o = {}) => K.box(x, y0 + h / 2, z, w, h, d, { b: LOW ? 0 : b, skip: 'y', ...o });

/** Flat rectangle on the XY plane facing +Z. */
export function pane(K, x0, y0, x1, y1, z = 0, k0 = 1, k1 = k0) {
  const a = K.v(x0, y0, z, 0, 0, 1, x0, y0, k0), b = K.v(x1, y0, z, 0, 0, 1, x1, y0, k0), c = K.v(x1, y1, z, 0, 0, 1, x1, y1, k1), d = K.v(x0, y1, z, 0, 0, 1, x0, y1, k1);
  K.quad(a, b, c, d);
  return [a, b, c, d];
}
/** Rectangle with 0..1 uvs, for the glass and room effects. */
export function uvPane(K, x0, y0, x1, y1, z = 0, v0 = 0, v1 = 1, u0 = 0, u1 = 1) {
  K.quad(K.rawUV(K.v(x0, y0, z, 0, 0, 1), u0, v0), K.rawUV(K.v(x1, y0, z, 0, 0, 1), u1, v0), K.rawUV(K.v(x1, y1, z, 0, 0, 1), u1, v1), K.rawUV(K.v(x0, y1, z, 0, 0, 1), u0, v1));
}
/** Convex polygon on the XY plane with 0..1 uvs over its bounds. */
export function uvPoly(K, pts, z = 0) {
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const ids = pts.map(([x, y]) => K.rawUV(K.v(x, y, z, 0, 0, 1), (x - x0) / (x1 - x0 || 1), (y - y0) / (y1 - y0 || 1)));
  for (let i = 1; i < ids.length - 1; i++) K.otri(ids[0], ids[i], ids[i + 1]);
}
/** Flat convex polygon on the XY plane. */
export function poly(K, pts, z = 0, k = 1) {
  const ids = pts.map(([x, y]) => K.v(x, y, z, 0, 0, 1, x, y, k));
  for (let i = 1; i < ids.length - 1; i++) K.otri(ids[0], ids[i], ids[i + 1]);
}
/** Any flat quad with its normal taken from the winding (counter-clockwise seen from outside). */
export function quad3(K, a, b, c, d, k0 = 1, k1 = k0) {
  const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2];
  const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  const w = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), h = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
  K.quad(K.v(...a, ...n, 0, 0, k0), K.v(...b, ...n, w, 0, k0), K.v(...c, ...n, w, h, k1), K.v(...d, ...n, 0, h, k1));
}
/** Flat triangle, counter-clockwise seen from outside. */
export function tri3(K, a, b, c, k0 = 1, k1 = k0) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  K.otri(K.v(...a, ...n, 0, 0, k0), K.v(...b, ...n, 1, 0, k0), K.v(...c, ...n, 0.5, 1, k1));
}

/** Tapered rectangular block from half size (w0, d0) at y0 to (w1, d1) at y1. */
export function frustum(K, x, z, y0, y1, w0, d0, w1, d1, o = {}) {
  const k0 = o.k0 ?? 0.9, k1 = o.k1 ?? 1.05, tx = x + (o.dx || 0), tz = z + (o.dz || 0);
  const B = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
  const lo = B.map(([i, j]) => [x + i * w0, y0, z + j * d0]), hi = B.map(([i, j]) => [tx + i * w1, y1, tz + j * d1]);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    if (w1 < 1e-4 && d1 < 1e-4) tri3(K, lo[i], lo[j], hi[i], k0, k1); else quad3(K, lo[i], lo[j], hi[j], hi[i], k0, k1);
  }
  if (o.top !== false && w1 > 1e-4 && d1 > 1e-4) quad3(K, hi[0], hi[1], hi[2], hi[3], k1);
  if (o.bottom) quad3(K, lo[3], lo[2], lo[1], lo[0], k0 * 0.8);
}
/** Faceted n-sided prism or spire, one loose face per side. */
export function prism(K, x, y0, z, r0, r1, h, n = 8, o = {}) {
  const a0 = o.a0 ?? Math.PI / n, k0 = o.k0 ?? 0.9, k1 = o.k1 ?? 1.05;
  const P = (i, r, y) => { const a = a0 + (i / n) * TAU; return [x + Math.sin(a) * r, y, z + Math.cos(a) * r]; };
  for (let i = 0; i < n; i++) {
    if (r1 < 1e-4) tri3(K, P(i, r0, y0), P(i + 1, r0, y0), [x, y0 + h, z], k0, k1);
    else quad3(K, P(i, r0, y0), P(i + 1, r0, y0), P(i + 1, r1, y0 + h), P(i, r1, y0 + h), k0, k1);
  }
  if (o.top !== false && r1 > 1e-4) K.face(Array.from({ length: n }, (_, i) => P(i, r1, y0 + h)), [0, 1, 0], k1);
  if (o.bottom) K.face(Array.from({ length: n }, (_, i) => P(i, r0, y0)), [0, -1, 0], k0 * 0.8);
}

/** Run fn in the frame of each side of a rectangle: 0 front, 1 right, 2 back, 3 left. */
export function sides(K, hw, hd, fn) {
  for (let i = 0; i < 4; i++) { K.push(0, 0, 0, i * HP); K.push(0, 0, i % 2 ? hw : hd); fn(i % 2 ? hd : hw, i); K.pop(); K.pop(); }
}

/** Moulding around a rectangle from loose quads. prof: [[out, dy, k?]] bottom to top. */
export function mould(K, hw, hd, y, prof, o = {}) {
  const C = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
  const P = (i, e, dy) => [C[i % 4][0] * (hw + e), y + dy, C[i % 4][1] * (hd + e)];
  const first = prof[0], last = prof[prof.length - 1];
  for (let i = 0; i < 4; i++) {
    if (o.under !== false && first[0] > 0) quad3(K, P(i, -0.1, first[1]), P(i + 1, -0.1, first[1]), P(i + 1, first[0], first[1]), P(i, first[0], first[1]), 0.7);
    for (let j = 0; j < prof.length - 1; j++) {
      const [e0, d0, k0 = 0.92] = prof[j], [e1, d1, k1 = 1.05] = prof[j + 1];
      quad3(K, P(i, e0, d0), P(i + 1, e0, d0), P(i + 1, e1, d1), P(i, e1, d1), k0, k1);
    }
    if (o.top !== false && last[0] > 0) quad3(K, P(i, last[0], last[1]), P(i + 1, last[0], last[1]), P(i + 1, -0.1, last[1]), P(i, -0.1, last[1]), 1.05);
  }
}

/** Rectangular ring band standing on y, `out` proud of (hw, hd). */
export const belt = (K, hw, hd, y, h, out = 0.15) => mould(K, hw, hd, y, [[out, 0, 0.9], [out, h, 1.05]]);

// ---------------- outlines ----------------
/** Pointed (ogee-free gothic) arch outline, base at y=0. */
export function pointed(w, h, rise = w * 0.8, n = 6) {
  const r = w / 2, s = h - rise, R = (rise * rise + r * r) / (2 * r), a1 = Math.acos((R - r) / R), out = [[-r, 0], [r, 0]];
  for (let i = 0; i <= n; i++) { const a = (i / n) * a1; out.push([r - R + Math.cos(a) * R, s + Math.sin(a) * R]); }
  for (let i = n - 1; i >= 0; i--) { const a = (i / n) * a1; out.push([-(r - R + Math.cos(a) * R), s + Math.sin(a) * R]); }
  return out;
}
export const shift = (pts, x, y, s = 1) => pts.map(([a, b]) => [x + a * s, y + b * s]);
/** Almond outline centred on the origin. */
export function almond(w, h, n = 10) {
  const out = [];
  for (let i = 0; i <= n; i++) { const t = i / n, x = (t * 2 - 1) * w; out.push([x, -h * (1 - (t * 2 - 1) ** 2)]); }
  for (let i = n - 1; i > 0; i--) { const t = i / n, x = (t * 2 - 1) * w; out.push([x, h * (1 - (t * 2 - 1) ** 2)]); }
  return out;
}
/** Crescent outline opening toward +X. */
export function crescent(r, n = 14, cut = 0.42) {
  const out = [], a0 = 0.95;
  for (let i = 0; i <= n; i++) { const a = a0 + (i / n) * (TAU - 2 * a0); out.push([Math.cos(a) * r, Math.sin(a) * r]); }
  const ex = Math.cos(a0) * r, ey = Math.sin(a0) * r;
  for (let i = n - 1; i > 0; i--) { const t = (i / n) * 2 - 1, s = 1 - t * t; out.push([ex - s * (ex + r * (1 - cut * 1.6)), -t * ey]); }
  return out;
}
export function star(r, n = 4, inner = 0.35, a0 = HP) {
  return Array.from({ length: n * 2 }, (_, i) => { const a = a0 + (i / (n * 2)) * TAU, q = i % 2 ? r * inner : r; return [Math.cos(a) * q, Math.sin(a) * q]; });
}
/** Flat star-shaped polygon (fan from its centre) on the XY plane. */
export function fan(K, pts, x, y, z, k0 = 1.1, k1 = 0.9) {
  const c = K.v(x, y, z, 0, 0, 1, x, y, k0), ids = pts.map(([a, b]) => K.v(x + a, y + b, z, 0, 0, 1, x + a, y + b, k1));
  for (let i = 0; i < ids.length; i++) K.otri(c, ids[i], ids[(i + 1) % ids.length]);
}
/** Raised border following an open path on the XY plane. */
export function trim(K, path, w, d, z = 0) {
  K.sweep(path.map(([x, y]) => [x, y, z + d / 2]), [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]], { up: [0, 0, 1] });
}
/** Outline path of an arch (right foot, over the top, left foot). */
export const archPath = (pts) => [pts[1], ...pts.slice(2), pts[0]];

/** Faceted double-pointed crystal around the origin. */
export function crystal(K, r, up, down, n = 6) {
  prism(K, 0, 0, 0, r, 0, up, n, { k0: 0.95, k1: 1.2 });
  K.push(0, 0, 0, 0, Math.PI); prism(K, 0, 0, 0, r, 0, down, n, { a0: -Math.PI / n, k0: 0.85, k1: 0.65 }); K.pop();
}

/** Slowly bobbing part: swings about a far pivot so the motion reads as vertical drift. */
export function bob(C, x, y, z, amp, speed, fn) {
  const L = 12;
  C.spin(x - L, y, z, [0, 0, 1], speed, (S) => { S.push(L, 0, 0); fn(S); S.pop(); }, amp / L);
}

// ---------------- soft glows ----------------
let glowMat;
const glows = new WeakMap();
function glowMaterial() {
  return (glowMat ||= shader({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute vec4 aG; attribute vec4 aC; varying vec2 vQ; varying vec3 vC;
      void main(){
        vec4 mv = viewMatrix * modelMatrix * vec4(position, 1.);
        float d = length(mv.xyz);
        float r = max(aG.z, d * aG.w);
        float p = aC.w < 0. ? .35 + 1.1 * pow(.5 + .5 * sin(uTime * 2.6 - aC.w), 4.) : aC.w > 0. ? .82 + .22 * sin(uTime * 2.4 + aC.w * 6.283) : 1.;
        mv.xyz += normalize(-mv.xyz) * min(min(r * .4, 2.2), d * .5);
        mv.xy += aG.xy * r;
        vQ = aG.xy;
        vC = hdDim(aC.rgb * p * mix(1., .55, 1. - exp(-d * uFogDensity * 1.5)));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vQ; varying vec3 vC;
      void main(){ float r = length(vQ); float a = max(0., 1. - r); a = a * a * (.55 + .9 * a * a); gl_FragColor = vec4(vC * a, 1.); }`,
  }));
}
/**
 * Adds a soft additive halo at (x,y,z) in K's frame. Every halo of an area shares one draw call.
 * pulse > 0 breathes with that phase, pulse < 0 blinks. minAng keeps far beacons readable.
 */
export function halo(C, x, y, z, r, col, power = 0.6, pulse = 0, minAng = 0) {
  let G = glows.get(C.area);
  if (!G) {
    G = { P: [], A: [], C: [], I: [], dirty: false, mesh: new THREE.Mesh(new THREE.BufferGeometry(), glowMaterial()) };
    G.mesh.name = 'landmark-glow'; G.mesh.renderOrder = 6; G.mesh.userData.keep = true; G.mesh.frustumCulled = false;
    glows.set(C.area, G); C.add(G.mesh);
    C.anim(() => {
      if (!G.dirty) return;
      G.dirty = false;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(G.P, 3));
      g.setAttribute('aG', new THREE.Float32BufferAttribute(G.A, 4));
      g.setAttribute('aC', new THREE.Float32BufferAttribute(G.C, 4));
      g.setIndex(G.I); g.computeBoundingSphere();
      G.mesh.geometry.dispose(); G.mesh.geometry = g;
    });
  }
  const p = C.K.world(x, y, z), c = rgb(col), n = G.P.length / 3;
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { G.P.push(p.x, p.y, p.z); G.A.push(a, b, r, minAng); G.C.push(c[0] * power, c[1] * power, c[2] * power, pulse); }
  G.I.push(n, n + 1, n + 2, n, n + 2, n + 3); G.dirty = true;
}

// ---------------- lettering ----------------
/** Fits and draws centred text in a canvas box. */
export function lettering(g, font, text, cx, cy, maxW, size, o = {}) {
  const style = o.style || 'sans', track = o.track || 0;
  let fs = size;
  const set = () => { g.font = font(style, fs); if ('letterSpacing' in g) g.letterSpacing = `${fs * track}px`; };
  set(); const tw = g.measureText(text).width;
  if (tw > maxW) { fs *= maxW / tw; set(); }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const x = cx + (fs * track) / 2, y = cy + fs * 0.05;
  if (o.glow) { g.save(); g.shadowColor = o.glow; g.shadowBlur = fs * 0.35; g.fillStyle = o.glow; g.fillText(text, x, y); g.restore(); }
  if (o.shadow) { g.fillStyle = o.shadow; g.fillText(text, x + fs * 0.04, y + fs * 0.07); }
  if (o.outline) { g.strokeStyle = o.outline; g.lineWidth = fs * (o.lw || 0.14); g.strokeText(text, x, y); }
  if (o.grad) { const gr = g.createLinearGradient(0, cy - fs * 0.45, 0, cy + fs * 0.45); o.grad.forEach((c, i) => gr.addColorStop(i / (o.grad.length - 1), c)); g.fillStyle = gr; } else g.fillStyle = o.fill || '#fff';
  g.fillText(text, x, y);
  if ('letterSpacing' in g) g.letterSpacing = '0px';
  return fs;
}

export { FX, CFX, HP, TAU };
