import { PI, TAU, Q, seg, mul, curve, sag } from '../../../../../hd/rooms/civic/kit.js';
import { gem, polyPts } from '../../../../../hd/world/civic/common.js';
import { GKit, M, C } from './mat.js';

// Machinery and field kit for Vermilion Gym. Props stand at the origin facing +Z.

const HP = PI / 2;
const parts = {};
const part = (k, fn) => (parts[k] ||= (() => { const K = new GKit(k.length * 7 + 3); fn(K); const g = K.geometry(); K.release(); return g; })());
export const n = (count, min = 1) => Math.max(min, Math.round(count * Math.min(1.2, Q)));

/** Lightning bolt outline, about 2 units tall, centred. */
export const BOLT = [[0.12, 1], [0.62, 1], [0.22, 0.22], [0.62, 0.22], [-0.3, -1], [-0.06, -0.12], [-0.5, -0.12]];
export const boltPts = (s, x = 0, y = 0, sx = 1) => BOLT.map(([a, b]) => [x + a * s * sx, y + b * s]);
export function bolt(K, x, y, z, s, d = 0.06, o = {}) { K.extrude(boltPts(s, x, y, o.sx || 1), z, z + d, { back: false, b: Math.min(d * 0.4, s * 0.05), ...o }); }
export const starPts = (r, k = 8, inner = 0.6, a0 = 0) => Array.from({ length: k * 2 }, (_, i) => { const a = a0 + (i / (k * 2)) * TAU, q = i % 2 ? r * inner : r; return [Math.cos(a) * q, Math.sin(a) * q]; });

export function cable(K, pts, col = C.rubber, r = 0.05, fx = M.paint) {
  K.s(col, fx); if (fx === M.flow) { K.us = 1; K.uo = 0; }
  K.tube(curve(pts, Math.max(6, pts.length * 4)), r, Q < 0.6 ? 4 : 6);
}
export function hang(K, a, b, drop, col = C.rubber, r = 0.045) { K.s(col, M.paint); K.tube(sag(a, b, drop, 12), r, 5); }

/** Ceramic insulator stack. */
export function insulator(K, x, y, z, h, r = 0.12, col = 0xb8683c) {
  const k = Math.max(2, Math.round(h / (r * 1.3))), pr = [[r * 0.5, 0]];
  for (let i = 0; i < k; i++) { const y0 = (i / k) * h, s = h / k; pr.push([r * 0.5, y0 + s * 0.2, 0.7], [r, y0 + s * 0.4], [r, y0 + s * 0.55], [r * 0.5, y0 + s * 0.85, 0.8]); }
  pr.push([r * 0.4, h], [0, h]);
  K.s(col, M.paint); K.lathe(x, y, z, pr, seg(10, 6), { crease: 0.2 });
}

export function gauge(K, x, y, z, r = 0.16, col = C.cream) {
  K.s(C.brass, M.metal); K.disc(x, y, z, r * 1.18, 0.06, 14);
  K.s(col, M.glow); K.k = 0.75; K.disc(x, y, z + 0.05, r, 0.02, 14, { b: 0 });
  K.s(C.red, M.matte); const a = K.rnd(-1.2, 1.2);
  K.rbox(x - Math.sin(a) * r * 0.35, y + Math.cos(a) * r * 0.35, z + 0.08, r * 0.14, r * 0.8, 0.01, 0, 0, a, { b: 0 });
  K.s(C.ink, M.matte); K.box(x, y, z + 0.085, r * 0.25, r * 0.25, 0.01, { b: 0 });
}
export function lamps(K, x, y, z, count, gap = 0.16, cols = [C.green, C.volt, 0xff5038, C.spark], r = 0.045) {
  for (let i = 0; i < count; i++) { K.g(cols[(i + Math.floor(K.R() * 4)) % cols.length], 1.5, i % 3 === 2 ? M.glow : M.blink, K.R()); K.ball(x + (i - (count - 1) / 2) * gap, y, z, r, r, r * 0.6, 6, 4, { ao: 0 }); }
}
export function vent(K, x, y, z, w, h, count = 5) {
  K.s(C.ink, M.matte); K.box(x, y, z, w, h, 0.03, { b: 0 });
  K.s(C.steelD, M.metal);
  for (let i = 0; i < count; i++) K.rbox(x, y - h / 2 + ((i + 0.5) / count) * h, z + 0.03, w - 0.04, (h / count) * 0.6, 0.03, 0.5, 0, 0, { b: 0 });
}

/** Tesla coil. Returns the height of its toroid. */
export function tesla(K, h = 4, s = 1, o = {}) {
  const body = o.body || C.olive, glow = o.glow || C.spark, N = seg(20, 12);
  K.push(0, 0, 0, 0, 0, 0, s);
  const H = h / s;
  K.s(C.iron, M.metal); K.lathe(0, 0, 0, [[0.95, 0, 0.7], [0.95, 0.22], [0.85, 0.3], [0, 0.3]], 8, { a0: PI / 8 });
  K.s(C.yellow, M.hazard); K.lathe(0, 0.04, 0, [[0.965, 0], [0.965, 0.14]], 8, { a0: PI / 8 });
  K.s(body, M.paint); K.lathe(0, 0.3, 0, [[0.72, 0, 0.75], [0.72, 0.5], [0.6, 0.68], [0.3, 0.72]], N);
  K.g(glow, 1.4, M.core); K.lathe(0, 0.5, 0, [[0.735, 0], [0.735, 0.1]], N);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; K.s(C.steel, M.metal); K.rbox(Math.cos(a) * 0.74, 0.62, Math.sin(a) * 0.74, 0.12, 0.6, 0.14, 0, -a, 0, { b: 0.02 }); }
  // primary winding
  K.s(C.copper, M.metal);
  for (let i = 0; i < 3; i++) K.ring(0, 1.08 + i * 0.1, 0, 0.52 - i * 0.03, 0.035, N, 5);
  K.s(C.cream, M.paint); for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4; K.cyl(Math.cos(a) * 0.5, 0.95, Math.sin(a) * 0.5, 0.03, 0.03, 0.4, 5, { b: 0 }); }
  const top = H - 0.55;
  K.s(C.copper, M.coil); K.lathe(0, 1.0, 0, [[0.24, 0, 0.7], [0.22, (top - 1) * 0.5], [0.2, top - 1]], N);
  K.s(C.ink, M.paint); K.cyl(0, 0.98, 0, 0.3, 0.28, 0.14, N); K.cyl(0, top - 0.05, 0, 0.27, 0.25, 0.14, N);
  K.s(C.chrome, M.metal); K.cyl(0, top, 0, 0.1, 0.1, 0.6, 8);
  K.ring(0, top + 0.35, 0, 0.62, 0.24, seg(28, 16), seg(10, 6));
  K.s(C.steelD, M.metal); K.cyl(0, top + 0.3, 0, 0.45, 0.45, 0.08, N, { b: 0 });
  K.s(C.chrome, M.metal); K.cyl(0, top + 0.4, 0, 0.04, 0.03, 0.5, 6); K.ball(0, top + 0.92, 0, 0.1, 0.1, 0.1, 10, 8);
  K.g(glow, 1.6, M.core); K.ring(0, top + 0.35, 0, 0.855, 0.025, seg(28, 16), 4);
  K.pop();
  return (top + 0.35) * s;
}

/** Big horizontal generator along X. */
export function generator(K, len = 3.6, r = 1.05, col = C.olive, glow = C.spark) {
  const y = r + 0.45, N = seg(24, 14);
  K.s(C.iron, M.metal); K.box(0, 0.15, 0, len + 0.8, 0.3, r * 2 + 0.2, { b: 0.04, ao: 0.3 });
  K.s(C.yellow, M.hazard); K.box(0, 0.15, r + 0.105, len + 0.7, 0.2, 0.02, { b: 0 });
  K.s(C.steelD, M.metal);
  for (const s of [-1, 1]) K.box(s * len * 0.3, 0.55, 0, 0.4, 0.6, r * 1.7, { b: 0.04 });
  K.push(-len / 2, y, 0, 0, 0, -HP);
  K.s(col, M.paint);
  K.lathe(0, 0, 0, [[0, -0.35], [r * 0.5, -0.33], [r * 0.85, -0.18], [r, 0.05], [r, len - 0.05], [r * 0.85, len + 0.18], [r * 0.5, len + 0.33], [0, len + 0.35]], N);
  // cooling fins
  K.s(mul(col, 0.8), M.paint);
  const fins = n(9, 5);
  for (let i = 0; i < fins; i++) { const t = len * (0.22 + (0.56 * i) / (fins - 1)); K.lathe(0, t, 0, [[r, -0.04, 0.7], [r + 0.09, -0.03], [r + 0.09, 0.03], [r, 0.04, 0.7]], N); }
  K.s(C.yellow, M.paint); for (const t of [0.12, len - 0.3]) K.lathe(0, t, 0, [[r + 0.02, 0], [r + 0.03, 0.18]], N);
  K.s(C.steel, M.metal); for (const t of [-0.42, len + 0.3]) K.cyl(0, t, 0, r * 0.32, r * 0.32, 0.14, 14, { bottom: true });
  K.g(glow, 1.5, M.core); for (const t of [len * 0.17, len * 0.83 - 0.06]) K.lathe(0, t, 0, [[r + 0.015, 0], [r + 0.015, 0.06]], N);
  K.pop();
  // junction box and insulators on top
  K.s(C.steelD, M.metal); K.box(0, y + r + 0.15, 0, len * 0.5, 0.4, 0.8, { b: 0.05 });
  for (let i = -1; i <= 1; i++) { insulator(K, i * len * 0.16, y + r + 0.35, 0, 0.6, 0.13); K.s(C.copper, M.metal); K.ball(i * len * 0.16, y + r + 1.0, 0, 0.08, 0.08, 0.08, 8, 6); }
  // control panel
  K.s(C.iron, M.paint); K.box(len * 0.05, y, r + 0.12, 1.3, 0.75, 0.3, { b: 0.05 });
  gauge(K, len * 0.05 - 0.32, y + 0.08, r + 0.27, 0.17); gauge(K, len * 0.05 + 0.12, y + 0.08, r + 0.27, 0.17);
  lamps(K, len * 0.05, y - 0.24, r + 0.28, 6);
  K.g(C.red, 1.4); K.ball(len * 0.05 + 0.45, y + 0.1, r + 0.28, 0.08, 0.08, 0.05, 8, 6);
  return y + r + 1.0;
}

/** Transformer with radiator banks. */
export function transformer(K, w = 1.8, h = 1.9, d = 1.3, col = 0x6a7c8c) {
  K.s(C.concrete, M.matte, 'stone'); K.box(0, 0.12, 0, w + 0.9, 0.24, d + 0.5, { b: 0.04 });
  K.s(col, M.paint); K.box(0, 0.24 + h / 2, 0, w, h, d, { b: 0.08, ao: 0.3 });
  K.s(mul(col, 0.8), M.paint); K.box(0, 0.3 + h, 0, w + 0.16, 0.14, d + 0.16, { b: 0.04 });
  const f = n(7, 4);
  K.s(mul(col, 0.9), M.metal);
  for (const s of [-1, 1]) for (let i = 0; i < f; i++) K.box(s * (w / 2 + 0.2), 0.3 + h / 2, -d / 2 + 0.15 + (i / (f - 1)) * (d - 0.3), 0.36, h * 0.75, 0.05, { b: 0 });
  K.s(C.yellow, M.paint); K.extrude([[-0.4, 0.8], [0.4, 0.8], [0, 1.5]], d / 2, d / 2 + 0.03, { back: false, b: 0.01 });
  K.s(C.ink, M.matte); bolt(K, 0, 1.05, d / 2 + 0.03, 0.2, 0.01);
  for (let i = -1; i <= 1; i++) { insulator(K, i * w * 0.3, 0.36 + h, 0, 0.75, 0.13, 0xc8ccd8); K.s(C.copper, M.metal); K.cyl(i * w * 0.3, 1.1 + h, 0, 0.06, 0.06, 0.12, 6); }
  return 1.2 + h;
}

/** Tall capacitor cell glowing inside a cage. */
export function cell(K, h = 3, r = 0.5, glow = C.spark) {
  const N = seg(16, 10);
  K.s(C.iron, M.metal); K.lathe(0, 0, 0, [[r * 1.35, 0, 0.7], [r * 1.35, 0.3], [r * 1.15, 0.45], [r * 1.1, 0.6], [0, 0.6]], N);
  K.s(C.yellow, M.hazard); K.lathe(0, 0.06, 0, [[r * 1.37, 0], [r * 1.37, 0.18]], N);
  K.g(glow, 1.1, M.core); K.lathe(0, 0.6, 0, [[r * 0.8, 0], [r * 0.8, h - 1.1]], N);
  K.s(C.steel, M.metal);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; K.cyl(Math.cos(a) * r, 0.6, Math.sin(a) * r, 0.05, 0.05, h - 1.1, 5, { top: false }); }
  K.s(C.copper, M.metal); for (let i = 1; i < 4; i++) K.ring(0, 0.6 + ((h - 1.1) * i) / 4, 0, r * 0.86, 0.05, N, 5);
  K.s(C.iron, M.metal); K.lathe(0, h - 0.5, 0, [[0, 0], [r * 1.1, 0], [r * 1.15, 0.2], [r * 0.8, 0.4], [r * 0.3, 0.5], [0, 0.52]], N);
  K.s(C.chrome, M.metal); K.cyl(0, h, 0, 0.06, 0.05, 0.3, 6); K.ball(0, h + 0.35, 0, 0.14, 0.14, 0.14, 10, 8);
}

/** Wall of switchgear. */
export function switchgear(K, w = 3, h = 2.6, col = 0x7a8a78) {
  const d = 0.8, bays = Math.max(1, Math.round(w / 1.0)), bw = w / bays;
  K.s(C.ink, M.matte); K.box(0, 0.08, 0, w, 0.16, d, { b: 0.02 });
  K.s(col, M.paint); K.box(0, 0.16 + h / 2, 0, w, h, d, { b: 0.04, ao: 0.25 });
  K.s(mul(col, 0.75), M.paint); K.box(0, h + 0.22, 0.02, w + 0.1, 0.12, d + 0.08, { b: 0.03 });
  for (let i = 0; i < bays; i++) {
    const x = -w / 2 + (i + 0.5) * bw, z = d / 2;
    K.s(mul(col, 1.1), M.paint); K.box(x, 0.2 + h / 2, z + 0.02, bw - 0.1, h - 0.16, 0.05, { b: 0.02 });
    K.s(C.ink, M.paint); K.box(x, h - 0.35, z + 0.05, bw - 0.24, 0.62, 0.03, { b: 0.01 });
    gauge(K, x - bw * 0.18, h - 0.28, z + 0.06, 0.12); gauge(K, x + bw * 0.18, h - 0.28, z + 0.06, 0.12);
    lamps(K, x, h - 0.55, z + 0.07, 4, 0.15);
    // breaker lever
    K.s(C.steelD, M.metal); K.box(x, h * 0.48, z + 0.07, 0.3, 0.5, 0.06, { b: 0.02 });
    const up = K.R() < 0.6 ? 1 : -1;
    K.s(C.chrome, M.metal); K.rod([x, h * 0.48, z + 0.1], [x, h * 0.48 + up * 0.22, z + 0.3], 0.025, 0.025, 5);
    K.s(C.red, M.paint); K.rod([x - 0.1, h * 0.48 + up * 0.22, z + 0.3], [x + 0.1, h * 0.48 + up * 0.22, z + 0.3], 0.045, 0.045, 8, { bottom: true });
    vent(K, x, 0.55, z + 0.05, bw - 0.36, 0.4, 4);
    K.s(C.yellow, M.hazard); K.box(x, 0.9, z + 0.05, bw - 0.3, 0.08, 0.01, { b: 0 });
  }
}

/** Sloped control console; screens are added by the caller at the returned frame. */
export function consoleDesk(K, w = 2.6, col = C.oliveD) {
  K.s(col, M.paint); K.box(0, 0.45, 0, w, 0.9, 0.9, { b: 0.05, ao: 0.3 });
  K.s(C.yellow, M.hazard); K.box(0, 0.12, 0.455, w - 0.1, 0.14, 0.01, { b: 0 });
  K.push(0, 1.0, 0.05, 0, 0.35);
  K.s(C.steelD, M.paint); K.box(0, 0, 0, w + 0.1, 0.14, 1.0, { b: 0.04 });
  K.s(C.ink, M.paint); K.box(0, 0.075, 0, w - 0.2, 0.02, 0.8, { b: 0 });
  const cols = [C.green, C.volt, 0xff5038, C.spark];
  const cnt = Math.floor((w - 0.4) / 0.2);
  for (let j = 0; j < 3; j++) for (let i = 0; i < cnt; i++) {
    if (K.R() < 0.2) continue;
    K.g(K.pick(cols), 1.3, K.R() < 0.5 ? M.blink : M.glow, K.R());
    K.box(-w / 2 + 0.3 + i * 0.2, 0.1, -0.2 + j * 0.2, 0.11, 0.04, 0.1, { b: 0 });
  }
  K.pop();
  K.s(col, M.paint); K.box(0, 1.55, -0.35, w, 1.3, 0.3, { b: 0.05 });
  K.s(C.ink, M.matte); K.box(0, 1.68, -0.19, w - 0.2, 0.9, 0.04, { b: 0.01 });
  K.s(C.steelD, M.metal); K.box(0, 2.25, -0.3, w + 0.15, 0.12, 0.5, { b: 0.03 });
}

// ---------------------------------------------------------------- field kit
export function sandbag(K, x, y, z, ry = 0, s = 1) {
  const g = part('bag', (k) => {
    k.s(C.sand, M.cloth, 'cloth'); k.us = 2;
    k.loft(Array.from({ length: 9 }, (_, i) => [-0.4 + i * 0.1, 0.13, 0]), (t) => { const e = Math.sin(t * PI); const q = Math.pow(e, 0.35); return [0.2 + 0.04 * q - (1 - q) * 0.06, 0.03 + 0.12 * Math.pow(e, 0.5)]; }, seg(10, 6), { cap: true, ao: 0.5 });
    k.s(mul(C.sand, 0.6), M.cloth, 'cloth'); k.box(0, 0.13, 0, 0.84, 0.025, 0.36, { b: 0 });
  });
  K.push(x, y, z, ry, 0, K.rnd(-0.04, 0.04), s); const v = K.rnd(0.78, 1.12); K.stamp(g, [v, v * K.rnd(0.95, 1.03), v * 0.95]); K.pop();
}
/** Stacked sandbag wall along X, optionally bowed. */
export function sandbags(K, len, rows = 3, bow = 0, depth = 1) {
  const cnt = Math.max(1, Math.round(len / 0.76));
  for (let r = 0; r < rows; r++) for (let d = 0; d < depth; d++) {
    const c = cnt - (r % 2);
    for (let i = 0; i < c; i++) {
      const t = (i + 0.5 + (r % 2) * 0.5) / cnt - 0.5, x = t * len, z = -bow * (1 - 4 * t * t) + d * 0.44;
      sandbag(K, x, r * 0.22, z, Math.atan((8 * bow * t) / len) * -1 + K.rnd(-0.08, 0.08));
    }
  }
}

export function ammo(K, x, y, z, ry = 0, s = 1, col = C.olive) {
  const g = part('ammo' + col, (k) => {
    const w = 1.3, h = 0.62, d = 0.7;
    k.s(col, M.matte, 'planks'); k.box(0, h / 2, 0, w, h, d, { b: 0.03, ao: 0.3 });
    k.s(mul(col, 0.8), M.matte, 'wood'); k.box(0, h - 0.07, 0, w + 0.05, 0.14, d + 0.05, { b: 0.025 });
    for (const e of [-1, 1]) { k.box(e * (w / 2 - 0.12), h / 2, 0, 0.14, h + 0.01, d + 0.04, { b: 0.02 }); k.box(e * 0.4, 0.03, 0, 0.14, 0.06, d + 0.06, { b: 0.01 }); }
    k.s(C.steel, M.metal); for (const e of [-1, 1]) k.box(e * 0.32, h - 0.17, d / 2 + 0.03, 0.1, 0.16, 0.04, { b: 0.01 });
    k.s(C.khaki, M.cloth, 'rope'); for (const e of [-1, 1]) k.tube(curve([[e * (w / 2), 0.38, -0.14], [e * (w / 2 + 0.1), 0.3, 0], [e * (w / 2), 0.38, 0.14]], 6), 0.025, 4);
    k.s(C.yellow, M.matte); bolt(k, -0.05, 0.25, d / 2, 0.16, 0.012, { b: 0 });
    k.s(C.cream, M.matte); for (let i = 0; i < 3; i++) k.box(0.28, 0.32 - i * 0.08, d / 2 + 0.005, 0.26 - i * 0.06, 0.035, 0.01, { b: 0 });
    k.box(-0.3, 0.25, d / 2 + 0.005, 0.2, 0.2, 0.01, { b: 0 });
    k.s(col, M.matte); k.box(-0.3, 0.25, d / 2 + 0.012, 0.12, 0.12, 0.01, { b: 0 });
  });
  K.push(x, y, z, ry, 0, 0, s); K.stamp(g); K.pop();
}
export function ammoStack(K, kind = 0) {
  ammo(K, 0, 0, 0, 0.05); ammo(K, 0.1, 0, -0.8, -0.04, 1, C.oliveD); ammo(K, 0.05, 0.62, -0.4, 0.25, 0.95);
  if (kind) { ammo(K, 1.5, 0, -0.2, -0.3, 0.9, 0x8a7a50); ammo(K, 0.1, 1.21, -0.4, -0.2, 0.7, 0x8a7a50); }
}
/** Small metal ammo tin. */
export function tin(K, x, y, z, ry = 0) {
  K.push(x, y, z, ry);
  K.s(C.oliveD, M.paint); K.box(0, 0.18, 0, 0.5, 0.36, 0.24, { b: 0.02 });
  K.s(C.olive, M.paint); K.box(0, 0.37, 0, 0.52, 0.06, 0.26, { b: 0.015 });
  K.s(C.yellow, M.matte); K.box(0, 0.2, 0.122, 0.26, 0.06, 0.005, { b: 0 });
  K.s(C.ink, M.metal); K.box(0, 0.42, 0, 0.2, 0.03, 0.04, { b: 0 });
  K.pop();
}
export function drum(K, x, y, z, col = C.olive, s = 1) {
  const g = part('drum' + col, (k) => {
    const N = seg(16, 10);
    k.s(col, M.paint); k.lathe(0, 0, 0, [[0.36, 0, 0.7], [0.38, 0.03], [0.37, 0.06], [0.37, 0.36], [0.395, 0.38], [0.37, 0.41], [0.37, 0.72], [0.395, 0.74], [0.37, 0.77], [0.37, 1.06], [0.39, 1.08], [0.38, 1.12], [0.34, 1.12], [0.34, 1.08, 0.8], [0, 1.08, 0.8]], N);
    k.s(C.yellow, M.paint); k.lathe(0, 0.48, 0, [[0.375, 0], [0.375, 0.18]], N);
    k.s(C.ink, M.matte); bolt(k, 0, 0.57, 0.372, 0.08, 0.01, { b: 0 });
    k.s(C.steel, M.metal); k.cyl(0.18, 1.08, 0.1, 0.05, 0.05, 0.03, 6, { b: 0 });
  });
  K.push(x, y, z, K.rnd(-0.6, 0.6), 0, 0, s); K.stamp(g); K.pop();
}
/** Wooden cable reel lying on its side or standing. */
export function reel(K, r = 0.7, col = C.rubber) {
  K.push(0, r, 0, 0, HP);
  K.s(0xb08458, M.matte, 'planks');
  for (const s of [-1, 1]) K.cyl(0, s * 0.35 - 0.04, 0, r, r, 0.08, seg(18, 10), { bottom: true, b: 0.02 });
  K.s(col, M.paint); K.lathe(0, -0.31, 0, Array.from({ length: 13 }, (_, i) => [r * (i % 2 ? 0.74 : 0.7), (i / 12) * 0.62, i % 2 ? 1.1 : 0.7]), seg(16, 10));
  K.s(C.iron, M.metal); K.cyl(0, -0.42, 0, r * 0.22, r * 0.22, 0.84, 10, { bottom: true });
  K.pop();
}
export function cone(K, x, z) {
  K.s(C.ink, M.matte); K.box(x, 0.03, z, 0.42, 0.06, 0.42, { b: 0.02 });
  K.s(C.orange, M.paint); K.lathe(x, 0.06, z, [[0.17, 0], [0.04, 0.62], [0, 0.63]], 10);
  K.s(0xf4f0e8, M.paint); K.lathe(x, 0.3, z, [[0.124, 0], [0.098, 0.13]], 10);
}
/** Camouflage netting hung against a wall. */
export function camoNet(K, w, h, y) {
  K.s(0x7c8a4c, M.camo, 'cloth', K.R());
  K.grid(n(14, 8), n(8, 5), (u, v) => {
    const e = Math.sin(u * PI * 3) ;
    return [(u - 0.5) * w, y - v * h - Math.abs(e) * 0.35 * (1 - v * 0.5) + Math.sin(u * 20) * 0.08 * v, 0.1 + Math.sin(u * 25) * 0.06 + v * 0.25 + Math.abs(e) * 0.1, 0.8 + 0.25 * Math.sin(u * 25)];
  }, { flip: true, su: w, sv: h });
}
/** I-beam column. */
export function girder(K, x, z, h, w = 0.7, col = C.steelD, ry = 0) {
  K.push(x, 0, z, ry);
  K.s(col, M.paint);
  for (const s of [-1, 1]) K.box(0, h / 2, s * w * 0.4, w, h, 0.12, { b: 0.02, ao: 0.3 });
  K.s(mul(col, 0.8), M.paint); K.box(0, h / 2, 0, 0.14, h, w * 0.8, { b: 0 });
  K.s(C.iron, M.metal); K.box(0, 0.25, 0, w + 0.3, 0.5, w + 0.3, { b: 0.05 });
  K.s(C.yellow, M.hazard); K.box(0, 0.9, 0, w + 0.06, 0.8, w * 0.8 + 0.18, { b: 0.02 });
  if (Q > 0.5) { K.s(C.steel, M.metal); for (let y = 1.8; y < Math.min(h, 7); y += 0.9) for (const s of [-1, 1]) K.box(s * w * 0.3, y, w * 0.4 + 0.07, 0.07, 0.07, 0.04, { b: 0 }); }
  K.pop();
}
/** Lattice truss between two points. */
export function truss(K, a, b, d = 0.6, col = C.steelD) {
  K.s(col, M.paint);
  const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), cnt = Math.max(2, Math.round(L / (d * 1.6)));
  const P = (t, o) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + o, a[2] + (b[2] - a[2]) * t];
  K.beam(P(0, 0), P(1, 0), 0.16, 0.14, { b: 0 }); K.beam(P(0, d), P(1, d), 0.16, 0.14, { b: 0 });
  for (let i = 0; i < cnt; i++) K.beam(P(i / cnt, i % 2 ? d : 0), P((i + 1) / cnt, i % 2 ? 0 : d), 0.08, 0.08, { b: 0 });
}
/** Caged bulkhead lamp on a wall, facing +Z. */
export function bulkhead(K, x, y, z, col = 0xffc070) {
  K.s(C.iron, M.metal); K.disc(x, y, z, 0.24, 0.1, 12);
  K.g(col, 1.8); K.ball(x, y, z + 0.14, 0.16, 0.16, 0.14, 10, 6, { ao: 0 });
  K.s(C.ink, M.metal); K.torus(x, y, z + 0.16, 0.18, 0.02, 12, 4);
  for (const a of [0.7, -0.7]) K.rbox(x, y, z + 0.28, 0.36, 0.025, 0.025, 0, 0, a, { b: 0 });
}
/** Floodlight on a tripod. */
export function floodlight(K, h = 2.6, col = 0xfff0c8) {
  K.s(C.iron, M.metal);
  for (let i = 0; i < 3; i++) { const a = i * 2.094; K.rod([Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5], [0, 0.9, 0], 0.03, 0.03, 5); }
  K.cyl(0, 0.8, 0, 0.04, 0.035, h - 0.8, 6);
  K.push(0, h, 0, 0, 0.45);
  K.s(C.oliveD, M.paint); K.box(0, 0, 0, 0.8, 0.5, 0.3, { b: 0.05 });
  K.g(col, 2.0); K.box(0, 0, 0.16, 0.66, 0.38, 0.03, { b: 0 });
  K.pop();
}
export function railing(K, a, b, h = 1.0, col = C.yellow) {
  const L = Math.hypot(b[0] - a[0], b[2] - a[2]), cnt = Math.max(1, Math.round(L / 1.4));
  K.s(col, M.paint);
  K.rod([a[0], a[1] + h, a[2]], [b[0], b[1] + h, b[2]], 0.045, 0.045, 6);
  K.rod([a[0], a[1] + h * 0.5, a[2]], [b[0], b[1] + h * 0.5, b[2]], 0.03, 0.03, 5);
  for (let i = 0; i <= cnt; i++) { const t = i / cnt, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, z = a[2] + (b[2] - a[2]) * t; K.cyl(x, y, z, 0.045, 0.045, h, 6, { b: 0 }); }
}
/** Pipe run with flanges. */
export function pipe(K, pts, r = 0.18, col = C.copper) {
  K.s(col, M.metal); K.tube(curve(pts, pts.length * 5), r, seg(10, 6));
  K.s(C.steelD, M.metal);
  for (let i = 1; i < pts.length - 1; i++) K.ball(...pts[i], r * 1.3, r * 1.3, r * 1.3, 8, 6);
}

/** Gym statue: the classic winged guardian on a plinth, crowned with a bolt. */
export function statue(K) {
  const stone = 0xa4a8b4, gold = 0xd8a040, dark = 0x9a6a30;
  K.s(C.iron, M.metal); K.block(0, 0, 0, 1.5, 0.22, 1.5, 0.12);
  K.s(C.yellow, M.hazard); K.box(0, 0.11, 0.755, 1.2, 0.12, 0.01, { b: 0 });
  K.s(stone, M.matte, 'stone'); K.block(0, 0.22, 0, 1.2, 0.95, 1.2, 0.08);
  K.s(mul(stone, 0.8), M.matte, 'stone'); K.block(0, 0.22, 0, 1.3, 0.14, 1.3, 0.1);
  K.s(mul(stone, 1.12), M.matte, 'stone'); K.block(0, 1.17, 0, 1.42, 0.16, 1.42, 0.1);
  K.s(C.brass, M.metal); K.panel(0, 0.75, 0.6, 0.86, 0.54, 0.03, 0.05);
  K.push(0, 1.33, 0);
  const B = (c = gold) => K.s(c, M.metal), N = seg(18, 12);
  B(dark); K.lathe(0, 0, 0, [[0.5, 0], [0.5, 0.08], [0.3, 0.16], [0.16, 0.3], [0.2, 0.42], [0.34, 0.52], [0, 0.52]], N);
  // orb body split by a band
  B(); K.ball(0, 0.95, 0, 0.46, 0.46, 0.46, N, 12, { ao: 0.2 });
  B(dark); K.lathe(0, 0.9, 0, [[0.465, 0], [0.48, 0.05], [0.465, 0.1]], N);
  K.disc(0, 0.95, 0.42, 0.17, 0.08, 16); B(0xf0c860); K.disc(0, 0.95, 0.48, 0.1, 0.06, 12);
  // swept wings of three feathers each
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    B(i % 2 ? dark : gold);
    K.push(s * 0.36, 1.0 - i * 0.12, -0.05, -s * 0.35, 0, s * (0.75 - i * 0.42));
    const L = 0.95 - i * 0.2;
    K.extrude([[0, -0.1], [s * L * 0.6, -0.13], [s * L, 0.04], [s * L * 0.55, 0.14], [0, 0.12]], -0.04, 0.04, { b: 0.03 });
    K.pop();
  }
  // crown and floating bolt
  B(dark); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; K.cyl(Math.cos(a) * 0.2, 1.33, Math.sin(a) * 0.2, 0.06, 0.0, 0.2, 5); }
  K.g(C.volt, 1.5, M.core); bolt(K, 0, 1.85, -0.05, 0.4, 0.1, { back: true, sx: 1.2 });
  K.pop();
}

/** The Thunder Badge: an eight-pointed star. */
export function badge(K, r, d = 0.2) {
  K.push(0, 0, 0);
  gem(K, starPts(r, 8, 0.72, PI / 2), d, C.brass, M.metal);
  K.push(0, 0, d * 0.9);
  gem(K, polyPts(r * 0.55, 8, PI / 8), d * 0.6, C.orange, M.paint);
  K.pop(); K.pop();
}
