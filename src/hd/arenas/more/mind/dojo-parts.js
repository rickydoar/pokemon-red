import { QUALITY } from '../../../shared.js';
import { M, TAU, seg, mat, wood, stone, gloss, metal, glow, curve, sag, chamferRect, circlePts, w3, hoop, annulus } from './kit.js';

// Architecture and training props of the moonlit dojo.

export const C = {
  timber: 0x6a4a48, dark: 0x3e2e3c, light: 0xa87858, deck: 0x9a7058,
  red: 0xc23c34, redDark: 0x8a2a34, gold: 0xe8b050, ink: 0x2a2436,
  plaster: 0xd8cfc4, roof: 0x34406e, rib: 0x56689c, stone: 0x9a98a8, stoneDark: 0x74728a,
  straw: 0xd0b070, lamp: 0xffa848, venom: 0xb050ff, iron: 0x4a4658,
};
export const lacquer = (K, c = C.red) => gloss(K, c);
export const gold = (K) => metal(K, C.gold);

/** Swept hip roof with upturned corners. Returns the eave corners in world space. */
export function roof(K, x, y, z, hw, hd, h, o = {}) {
  const ridge = o.ridge ?? Math.max(0, hw - hd * 0.9), lift = o.lift ?? h * 0.4, top = o.top ?? 0, th = o.th ?? 0.25;
  const nu = o.nu ?? seg(12, 6), nv = o.simple ? 4 : 6, rx = ridge + top, rz = top * (hd / hw);
  const P = (s4, s, t) => {
    const ex = hw + (rx - hw) * t, ez = hd + (rz - hd) * t, cn = Math.abs(s) ** 3 * (1 - t) ** 2;
    const yy = y + h * (0.25 * t + 0.75 * t * t) + lift * cn + lift * 0.2 * (1 - t) ** 4, fl = 1 + 0.05 * cn;
    return s4 === 0 ? [x + s * ex * fl, yy, z + ez * fl] : s4 === 1 ? [x - s * ex * fl, yy, z - ez * fl] : s4 === 2 ? [x + ex * fl, yy, z - s * ez * fl] : [x - ex * fl, yy, z + s * ez * fl];
  };
  const up = (p, n) => (n[1] < 0 ? n.map((q) => -q) : n);
  for (let s4 = 0; s4 < 4; s4++) {
    const span = s4 < 2 ? hw : hd;
    mat(K, o.col ?? C.roof, 'plain', M.tile);
    K.grid(nu, nv, (u, v) => [...P(s4, u * 2 - 1, v), 0.8 + 0.35 * v], { su: span * 2 / (o.ts ?? 1.6), sv: Math.hypot(hd, h) / (o.ts ?? 1.6), n: up });
    if (!o.simple && !QUALITY.low) {
      const ribs = Math.min(40, Math.max(3, Math.round(span * 2.2 / (o.ts ?? 1.6) * 1.6)));
      gloss(K, o.rib ?? C.rib);
      for (let i = 1; i < ribs; i++) {
        const pts = []; for (let k = 0; k <= 4; k++) { const p = P(s4, (i / ribs) * 2 - 1, (k / 4) * 0.95); pts.push([p[0], p[1] + th * 0.1, p[2]]); }
        K.tube(pts, (t) => th * (0.45 - t * 0.25), 4);
      }
    }
    wood(K, o.under ?? C.dark);
    K.grid(nu, 2, (u, v) => { const p = P(s4, u * 2 - 1, v * 0.7); return [p[0], p[1] - th, p[2], 0.75]; }, { n: () => [0, -1, 0] });
    if (!o.simple && !QUALITY.low && s4 === 0) {
      // rafter tails under the front eave
      lacquer(K, C.redDark); const n = Math.round(span * 2);
      for (let i = 1; i < n; i++) { const s = (i / n) * 2 - 1, a = P(0, s, 0.02), b = P(0, s, 0.35); K.beam([a[0], a[1] - th - 0.08, a[2]], [b[0], b[1] - th - 0.08, b[2]], 0.14, 0.14, { b: 0 }); }
    }
    (o.trim ? gold(K) : lacquer(K, C.redDark));
    const edge = []; for (let i = 0; i <= nu; i++) { const p = P(s4, (i / nu) * 2 - 1, 0); edge.push([p[0], p[1] - th * 0.5, p[2]]); }
    K.sweep(edge, chamferRect(th * 0.7, th * 1.2, th * 0.2), { cap: false });
  }
  const corners = [];
  for (const s of [-1, 1]) for (const s4 of [0, 1]) {
    const pts = []; for (let i = 0; i <= 6; i++) { const p = P(s4, s, i / 6); pts.push([p[0], p[1] + th * 0.3, p[2]]); }
    gloss(K, o.rib ?? C.rib); K.tube(pts, (t) => th * (0.9 - t * 0.4), 6);
    const p = P(s4, s, 0), ox = p[0] - x, oz = p[2] - z, ol = Math.hypot(ox, oz) || 1, e = th * 3.2;
    gold(K); K.tube(curve([[p[0] - (ox / ol) * e * 0.4, p[1], p[2] - (oz / ol) * e * 0.4], [p[0] + (ox / ol) * e * 0.5, p[1] + e * 0.3, p[2] + (oz / ol) * e * 0.5], [p[0] + (ox / ol) * e * 0.8, p[1] + e, p[2] + (oz / ol) * e * 0.8]], 5), (t) => th * (0.9 - t * 0.75), 6);
    const q = P(s4, s * 0.9, 0.06); corners.push([q[0], q[1] - th, q[2]]);
  }
  if (!top && ridge > 0.05) {
    gloss(K, o.rib ?? C.rib); K.box(x, y + h + th * 0.4, z, ridge * 2 + th * 2, th * 1.8, th * 1.8, { b: th * 0.4 });
    gold(K); for (const s of [-1, 1]) K.tube(curve([[x + s * ridge, y + h, z], [x + s * (ridge + th * 2), y + h + th * 2, z], [x + s * (ridge + th), y + h + th * 5, z]], 6), (t) => th * (1.1 - t * 0.8), 6);
  }
  return corners;
}

export function spire(K, x, y, z, h) {
  gold(K); const s = h / 4;
  K.lathe(x, y, z, [[0.5, 0], [0.45, 0.3], [0.2, 0.6], [0.1, 3.5], [0, 4]].map(([r, t]) => [r * s, t * s]), 10);
  for (let i = 0; i < 5; i++) { const r = (0.42 - i * 0.06) * s; K.lathe(x, y + (0.9 + i * 0.45) * s, z, [[0.1 * s, -0.1 * s], [r, -0.04 * s], [r, 0.04 * s], [0.1 * s, 0.1 * s]], 10); }
  K.ball(x, y + 3.3 * s, z, 0.26 * s, 0.32 * s, 0.26 * s, 10, 6, { ao: 0 });
}

/** Collects light sources while props are placed. */
export class Lamps {
  constructor(fx) { this.fx = fx; this.list = []; }
  add(K, x, y, z, { c = C.lamp, halo = 2, k = 0.35, r = 7, i = 1 } = {}) {
    const p = w3(K, x, y, z);
    if (halo) this.fx.halo(p, halo, c, k);
    if (i) this.list.push({ x: p[0], y: p[1], z: p[2], r, c, i });
    return p;
  }
}

/** Ribbed paper lantern hanging from (x,y,z). */
export function chochin(K, Lm, x, y, z, s = 1, { col = C.lamp, cord = 0.4, tall = 1, light = 0, halo = 0.4 } = {}) {
  const cy = y - cord - 0.45 * s * tall;
  mat(K, C.ink); K.rod([x, y, z], [x, cy + 0.4 * s * tall, z], 0.02 * Math.max(1, s), 0.02 * Math.max(1, s), 4, { top: false });
  K.phase = K.R(); K.sway = 0.05 * s;
  mat(K, col, 'plain', M.paper, 1);
  const prof = [], nr = s > 1.8 ? 14 : 8;
  for (let i = 0; i <= nr; i++) { const t = i / nr, a = (t - 0.5) * 2.5; prof.push([Math.cos(a) * (i % 2 ? 0.335 : 0.35) * s, Math.sin(a) * 0.46 * s * tall, (i % 2 ? 0.62 : 1.0) * (0.55 + 0.6 * Math.sin(t * Math.PI))]); }
  K.lathe(x, cy, z, prof, seg(s > 1.8 ? 16 : 10, 8), { crease: -1 });
  mat(K, C.ink);
  K.cyl(x, cy + 0.4 * s * tall, z, 0.19 * s, 0.17 * s, 0.1 * s, 8, { b: 0 });
  K.cyl(x, cy - 0.4 * s * tall - 0.1 * s, z, 0.17 * s, 0.19 * s, 0.1 * s, 8, { b: 0, bottom: true });
  mat(K, C.red, 'cloth', M.cloth); K.cyl(x, cy - 0.4 * s * tall - 0.45 * s, z, 0.06 * s, 0.02 * s, 0.36 * s, 5, { b: 0, bottom: true });
  K.sway = 0; K.phase = 0;
  Lm.add(K, x, cy, z, { c: col, halo: 1.5 * s, k: halo, r: 6 + 2 * s, i: light });
}

/** String of lanterns between two points in K's frame. */
export function lanternString(K, Lm, a, b, drop, n, s = 1, cols = [C.lamp]) {
  const pts = sag(a, b, drop, 14);
  mat(K, C.ink); K.tube(pts, 0.035, 4);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    chochin(K, Lm, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - drop * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t, s, { col: cols[i % cols.length], cord: 0.15, halo: 0.3 });
  }
}

/** Stone garden lantern. */
export function toro(K, Lm, s = 1, col = C.lamp, light = 1) {
  K.push(0, 0, 0, 0, 0, 0, s);
  stone(K, C.stoneDark); K.lathe(0, -0.3, 0, [[0.6, 0, 0.7], [0.6, 0.45], [0.42, 0.62], [0.24, 0.72]], 6, { crease: 0.5 });
  stone(K, C.stone); K.lathe(0, 0.4, 0, [[0.22, 0, 0.8], [0.18, 0.5], [0.26, 0.6], [0.18, 0.7], [0.22, 1.05]], 10);
  K.lathe(0, 1.45, 0, [[0.22, 0], [0.52, 0.2], [0.52, 0.32], [0, 0.32]], 6);
  glow(K, col, 1.1); K.cyl(0, 1.77, 0, 0.27, 0.27, 0.48, 6, { top: false });
  stone(K, C.stoneDark); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; K.box(Math.cos(a) * 0.32, 2.0, Math.sin(a) * 0.32, 0.1, 0.5, 0.1, { b: 0 }); }
  stone(K, C.stone); K.lathe(0, 2.22, 0, [[0, 0.05], [0.75, 0.02], [0.78, 0.14], [0.42, 0.28], [0.16, 0.55], [0, 0.58]], 6, { crease: 0.5 });
  K.ball(0, 2.86, 0, 0.14, 0.17, 0.14, 8, 6);
  Lm.add(K, 0, 2.0, 0, { c: col, halo: 1.8 * s, k: 0.4, r: 5 * s, i: light });
  K.pop();
}

/** Standing floor lantern (andon). */
export function andon(K, Lm, s = 1, col = C.lamp, light = 0.6) {
  K.push(0, 0, 0, 0, 0, 0, s);
  mat(K, col, 'plain', M.paper, 1.1); K.box(0, 0.95, 0, 0.44, 0.9, 0.44, { b: 0, ao: 0.3 });
  wood(K, C.dark);
  for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(a * 0.24, 0.75, b * 0.24, 0.06, 1.5, 0.06, { b: 0 });
  for (const y of [0.5, 0.95, 1.4]) K.box(0, y, 0, 0.5, 0.04, 0.5, { b: 0 });
  K.box(0, 1.52, 0, 0.62, 0.06, 0.62, { b: 0.02 });
  Lm.add(K, 0, 0.95, 0, { c: col, halo: 1.4 * s, k: 0.35, r: 5 * s, i: light });
  K.pop();
}

/** Iron brazier on a tripod. */
export function brazier(K, Lm, s = 1, col = 0xff7a30) {
  K.push(0, 0, 0, 0, 0, 0, s);
  metal(K, C.iron);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; K.tube(curve([[Math.cos(a) * 0.6, 0, Math.sin(a) * 0.6], [Math.cos(a) * 0.35, 0.7, Math.sin(a) * 0.35], [Math.cos(a) * 0.4, 1.3, Math.sin(a) * 0.4]], 5), 0.06, 5); }
  K.lathe(0, 1.2, 0, [[0, 0], [0.4, 0.08], [0.7, 0.5], [0.75, 0.6], [0.65, 0.6]], 12);
  glow(K, col, 1); K.lathe(0, 1.72, 0, [[0.66, 0], [0, 0.1]], 12);
  metal(K, C.iron); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; K.rod([Math.cos(a) * 0.7, 1.75, Math.sin(a) * 0.7], [Math.cos(a) * 0.85, 2.15, Math.sin(a) * 0.85], 0.04, 0.02, 4); }
  hoop(K, 0, 2.05, 0, 0.81, 0.04, 16, 4);
  const p = Lm.add(K, 0, 2.3, 0, { c: col, halo: 3.2 * s, k: 0.4, r: 8 * s, i: 1.3 });
  Lm.fx.flame(w3(K, 0, 1.75, 0), 0.7 * s, col);
  Lm.fx.motes(p, 10, { spread: 0.5 * s, rise: 4 * s, r: 0.06, c: col, k: 3, speed: 0.4 });
  K.pop();
}

/** Bronze censer breathing violet smoke. */
export function censer(K, Lm, s = 1) {
  K.push(0, 0, 0, 0, 0, 0, s);
  stone(K, C.stoneDark, 'masonry'); K.cyl(0, -0.3, 0, 1.5, 1.4, 0.7, 8, { b: 0.05 });
  stone(K, C.stone); K.cyl(0, 0.4, 0, 1.2, 1.15, 0.25, 8, { b: 0.04 });
  metal(K, 0x8a7a6a);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.5; K.tube(curve([[Math.cos(a) * 0.8, 0.65, Math.sin(a) * 0.8], [Math.cos(a) * 0.85, 1.0, Math.sin(a) * 0.85], [Math.cos(a) * 0.6, 1.4, Math.sin(a) * 0.6]], 5), (t) => 0.12 + t * 0.1, 6); }
  K.lathe(0, 1.15, 0, [[0, 0], [0.6, 0.08], [1.05, 0.45], [1.15, 0.85], [1.0, 1.15], [1.15, 1.3], [1.0, 1.32], [0.9, 1.1]], seg(20, 12));
  gold(K); hoop(K, 0, 1.95, 0, 1.15, 0.06, 20, 5);
  for (const d of [-1, 1]) { K.push(d * 1.15, 2.5, 0); K.torus(0, 0, 0, 0.3, 0.07, 12, 5, Math.PI * 1.3); K.pop(); }
  glow(K, C.venom, 1.2); K.lathe(0, 2.32, 0, [[0.95, 0], [0, 0.08]], 16);
  const p = Lm.add(K, 0, 2.8, 0, { c: C.venom, halo: 3.5 * s, k: 0.5, r: 9 * s, i: 1.6 });
  Lm.fx.plume(w3(K, 0, 2.4, 0), 14, { w: 1.1 * s, rise: 7 * s, c: [0.4, 0.16, 0.72], a: 0.32, speed: 0.1, lean: 1.5 });
  Lm.fx.bubbles(w3(K, 0, 2.4, 0), 10, { spread: 0.8 * s, rise: 3.5 * s, r: 0.16 * s, c: 0xc070ff });
  Lm.fx.motes(p, 8, { spread: 1.2 * s, rise: 6, c: 0xd090ff, k: 2.5 });
  K.pop();
}

/** Shoji screen in the local XY plane with its foot at y. */
export function shoji(K, Pn, rect, x, y, z, w, h, { lit = 0.85, gain = 1, kick = 0.18, frame = C.dark } = {}) {
  const kh = h * kick, t = Math.min(0.1, w * 0.06);
  Pn.quad(K, rect, x, y + kh + (h - kh) / 2, z, w - t, h - kh - t, { lit, gain });
  wood(K, frame);
  if (kh > 0.01) { mat(K, C.timber, 'planks'); K.box(x, y + kh / 2, z, w, kh, 0.08, { b: 0 }); wood(K, frame); }
  for (const s of [-1, 1]) K.box(x + s * (w / 2 - t / 2), y + h / 2, z, t, h, 0.12, { b: 0 });
  for (const yy of [y + t / 2, y + kh, y + h - t / 2]) K.box(x, yy, z, w, t, 0.13, { b: 0 });
}

/** Lacquered column with a stone foot and gilded collars. */
export function column(K, x, y, z, r, h, col = C.red) {
  stone(K, C.stone); K.cyl(x, y, z, r * 1.5, r * 1.3, r * 0.8, 10, { b: 0.04 });
  lacquer(K, col); K.cyl(x, y + r * 0.7, z, r, r * 0.9, h - r * 0.7, seg(14, 8), { k0: 0.75, top: false });
  gold(K); K.cyl(x, y + r * 0.9, z, r * 1.1, r * 1.1, r * 0.5, 12, { b: 0 }); K.cyl(x, y + h - r * 2.2, z, r * 1.04, r * 1.04, r * 0.4, 12, { b: 0 });
}

/** Stepped bracket cluster under an eave. */
export function bracket(K, x, y, z, s = 1) {
  lacquer(K, C.redDark);
  for (let i = 0; i < 3; i++) K.box(x, y + i * 0.25 * s, z + i * 0.15 * s, (0.6 + i * 0.6) * s, 0.22 * s, (0.6 + i * 0.5) * s, { b: 0.03 });
  gold(K); K.box(x, y - 0.15 * s, z, 0.5 * s, 0.14 * s, 0.5 * s, { b: 0 });
}

export function railing(K, x0, x1, y, z, h = 1, col = C.red) {
  const n = Math.max(1, Math.round((x1 - x0) / 2.2));
  lacquer(K, col);
  K.box((x0 + x1) / 2, y + h, z, x1 - x0 + 0.2, 0.14, 0.18, { b: 0.03 });
  K.box((x0 + x1) / 2, y + h * 0.5, z, x1 - x0, 0.09, 0.1, { b: 0 });
  K.box((x0 + x1) / 2, y + 0.12, z, x1 - x0, 0.12, 0.14, { b: 0 });
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    lacquer(K, col); K.box(x, y + h / 2 + 0.05, z, 0.2, h + 0.1, 0.2, { b: 0.03 });
    if (i === 0 || i === n) { gold(K); K.lathe(x, y + h + 0.1, z, [[0.12, 0], [0.16, 0.12], [0.1, 0.25], [0, 0.38]], 8); }
  }
}

/** Torii gate. */
export function torii(K, w, h, s = 1) {
  for (const d of [-1, 1]) {
    lacquer(K); K.rod([d * w, -0.5, 0], [d * w * 0.93, h, 0], 0.42 * s, 0.34 * s, 14);
    gloss(K, C.ink); K.cyl(d * w, -0.5, 0, 0.55 * s, 0.5 * s, 1.6 * s, 14);
    gold(K); K.cyl(d * w, 1.1 * s, 0, 0.5 * s, 0.48 * s, 0.15 * s, 14, { b: 0 });
  }
  lacquer(K); K.box(0, h * 0.8, 0, w * 2 + 2.4 * s, 0.5 * s, 0.4 * s, { b: 0.05 });
  K.box(0, h * 0.9, 0, 0.9 * s, h * 0.2, 0.35 * s, { b: 0.04 });
  const arc = (dy, ext) => Array.from({ length: 13 }, (_, i) => { const u = (i / 12) * 2 - 1; return [u * (w + ext), h + dy + u * u * u * u * 0.9 * s + u * u * 0.2 * s, 0]; });
  K.sweep(arc(0, 1.6 * s), chamferRect(0.6 * s, 0.5 * s, 0.06));
  gloss(K, C.ink); K.sweep(arc(0.45 * s, 2.1 * s), chamferRect(0.9 * s, 0.4 * s, 0.1));
}

// ---------- training props ----------
export function dummy(K, s = 1) {
  K.push(0, 0, 0, 0, 0, 0, s);
  wood(K, C.dark); K.box(0, 0.1, 0, 1.5, 0.2, 0.3); K.box(0, 0.1, 0, 0.3, 0.2, 1.5);
  wood(K, C.light); K.cyl(0, 0, 0, 0.2, 0.18, 2.5, 12, { k0: 0.8 });
  K.ball(0, 2.5, 0, 0.18, 0.08, 0.18, 12, 4);
  for (const d of [-1, 1]) K.rod([d * 0.1, 1.95, 0.1], [d * 0.32, 2.05, 0.75], 0.06, 0.045, 6);
  K.rod([0, 1.5, 0.1], [0, 1.5, 0.8], 0.06, 0.045, 6);
  K.tube([[0, 1.0, 0.1], [0, 0.8, 0.6], [0, 0.2, 0.65]], 0.07, 6, { cap: true });
  mat(K, C.straw, 'rope'); K.cyl(0, 2.15, 0, 0.215, 0.21, 0.22, 12, { b: 0.02 });
  mat(K, C.red, 'cloth', M.cloth); K.cyl(0, 1.2, 0, 0.22, 0.22, 0.14, 12, { b: 0 });
  K.pop();
}
export function makiwara(K, s = 1) {
  K.push(0, 0, 0, 0, 0, 0, s);
  wood(K, C.light); K.rbox(0, 1.0, 0, 0.26, 2.1, 0.1, 0.06, 0, 0);
  mat(K, C.straw, 'rope'); K.box(0, 1.75, 0.05, 0.32, 0.5, 0.2, { b: 0.05 });
  wood(K, C.dark); K.box(0, 0.1, 0, 0.6, 0.2, 0.5);
  K.pop();
}
export function taiko(K, Pn, rect, s = 1) {
  K.push(0, 0, 0, 0, 0, 0, s);
  lacquer(K, C.redDark);
  for (const d of [-1, 1]) { K.beam([d * 1.0, 0, 0.7], [d * 0.9, 1.5, 0], 0.18); K.beam([d * 1.0, 0, -0.7], [d * 0.9, 1.5, 0], 0.18); K.box(d * 1.0, 0.1, 0, 0.24, 0.2, 1.9); }
  K.box(0, 0.6, 0, 2.1, 0.16, 0.16);
  K.push(0, 1.9, 0, 0, -0.2);
  K.push(0, 0, 0, 0, Math.PI / 2);
  wood(K, 0x8a4a30); K.lathe(0, -0.7, 0, [[0.95, 0], [1.12, 0.35], [1.18, 0.7], [1.12, 1.05], [0.95, 1.4]], seg(24, 14));
  mat(K, 0xe8d8b8); K.lathe(0, -0.72, 0, [[0, 0], [0.95, 0]], 20); K.lathe(0, 0.71, 0, [[0.95, 0], [0, 0]], 20);
  gold(K); for (const y of [-0.6, 0.6]) hoop(K, 0, y, 0, 1.03, 0.05, 24, 4);
  for (const d of [-1, 1]) K.torus(d * 1.22, 0, 0, 0.2, 0.04, 10, 4);
  K.pop();
  // round drumhead crest
  Pn.quad(K, rect, 0, 0, 0.73, 1.9, 1.9, { lit: 0.25 });
  K.pop(); K.pop();
}
export function rack(K, w = 3) {
  wood(K, C.dark);
  for (const d of [-1, 1]) { K.box(d * w / 2, 1.2, 0, 0.16, 2.4, 0.16); K.box(d * w / 2, 0.08, 0, 0.24, 0.16, 0.9); }
  K.box(0, 2.3, 0, w + 0.5, 0.16, 0.2); K.box(0, 0.5, 0.1, w, 0.12, 0.3); K.box(0, 1.7, 0.05, w, 0.1, 0.14);
  const n = Math.floor(w / 0.4);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + ((i + 0.5) / n) * w, h = 2.2 + ((i * 7) % 3) * 0.35;
    wood(K, i % 2 ? C.light : 0xc8a070); K.rod([x, 0.1, 0.3], [x, h, 0.12], 0.045, 0.04, 6);
    if (i % 3 === 0) { metal(K, 0xc8d0e0); K.rod([x, h, 0.12], [x, h + 0.6, 0.07], 0.08, 0.005, 4); mat(K, C.red, 'cloth', M.cloth); K.cyl(x, h - 0.25, 0.12, 0.1, 0.05, 0.25, 6, { b: 0 }); }
  }
}
export function target(K) {
  wood(K, C.dark); for (const d of [-1, 1]) K.beam([d * 0.7, 0, 0.3], [d * 0.3, 2.4, -0.1], 0.12); K.beam([0, 0, -0.9], [0, 2.2, -0.1], 0.12);
  K.push(0, 1.7, 0.15, 0, Math.PI / 2 - 0.15);
  mat(K, C.straw, 'thatch'); K.cyl(0, -0.2, 0, 0.9, 0.9, 0.4, 20, { bottom: true, b: 0.06 });
  [[0.75, 0xf0e8d8], [0.55, C.ink], [0.4, 0xf0e8d8], [0.2, C.red]].forEach(([r, c], i) => { mat(K, c); K.lathe(0, 0.21 + i * 0.01, 0, [[r, 0], [0, 0]], 20); });
  K.pop();
}
export function jar(K, x, y, z, s = 1, col = 0x5a4a8a) {
  gloss(K, col); K.lathe(x, y, z, [[0.3, 0, 0.7], [0.5, 0.4], [0.52, 0.7], [0.3, 1.0], [0.3, 1.1], [0.34, 1.15]].map(([r, h, k]) => [r * s, h * s, k ?? 1]), 12);
  mat(K, C.red, 'cloth', M.cloth); K.lathe(x, y + 1.05 * s, z, [[0.42 * s, 0], [0.36 * s, 0.15 * s], [0, 0.22 * s]], 10);
}
export function barrel(K, x, y, z, s = 1) {
  mat(K, C.light, 'planks'); K.lathe(x, y, z, [[0.45, 0, 0.8], [0.55, 0.6], [0.45, 1.2], [0, 1.2]].map(([r, h, k]) => [r * s, h * s, k ?? 1]), 12);
  mat(K, C.straw, 'rope'); for (const h of [0.25, 0.95]) hoop(K, x, y + h * s, z, 0.52 * s, 0.04 * s, 12, 4);
}

/** Gilded crest medallion facing +Z. */
export function crest(K, Pn, rect, r) {
  gold(K); annulus(K, r * 0.92, r * 1.12, r * 0.25, seg(40, 20));
  lacquer(K, C.ink); K.extrude(circlePts(r, 32), -r * 0.1, 0, { b: 0 });
  Pn.quad(K, rect, 0, 0, 0.02, r * 1.9, r * 1.9, { lit: 0.6 });
}

/** Tall nobori banner on a pole. */
export function nobori(K, Pn, rect, h = 7, w = 1.3) {
  stone(K, C.stoneDark); K.box(0, 0.2, 0, 0.8, 0.6, 0.8, { b: 0.06 });
  wood(K, C.dark); K.cyl(0, 0.4, 0, 0.09, 0.07, h, 8);
  K.rod([0, h, 0], [w + 0.3, h, 0], 0.05, 0.05, 5);
  gold(K); K.ball(0, h + 0.5, 0, 0.16, 0.2, 0.16, 8, 6);
  const len = h * 0.68;
  Pn.quad(K, rect, w / 2 + 0.15, h - len / 2 - 0.05, 0, w, len, { sway: 0.35, pin: 1, lit: 0.15 });
}

/** Multi-storey pagoda. */
export function pagoda(K, Lm, { tiers = 5, w = 4, h = 3.2, simple = true, lit = 1 } = {}) {
  stone(K, C.stoneDark, 'masonry'); K.us *= 0.5; K.box(0, -3, 0, w * 3, 8, w * 3, { b: 0.2 });
  let y = 1;
  for (let i = 0; i < tiers; i++) {
    const ww = w * (1 - i * 0.11), hh = i ? h : h * 1.3;
    mat(K, C.plaster, 'plaster'); K.box(0, y + hh / 2, 0, ww * 2, hh, ww * 2, { b: 0 });
    for (let s4 = 0; s4 < 4; s4++) {
      K.push(0, y, 0, (s4 * Math.PI) / 2);
      lacquer(K);
      for (const o of [-1, -0.4, 0.4, 1]) K.box(o * ww, hh / 2, ww, w * 0.12, hh, w * 0.12, { b: 0 });
      K.box(0, hh - 0.2, ww + 0.1, ww * 2 + 0.6, w * 0.13, w * 0.13, { b: 0 });
      glow(K, C.lamp, 0.7 * lit); K.box(0, hh * 0.48, ww + 0.04, ww * 0.62, hh * 0.55, 0.08, { b: 0 });
      for (const d of [-1, 1]) K.box(d * ww * 0.7, hh * 0.5, ww + 0.04, ww * 0.3, hh * 0.35, 0.08, { b: 0 });
      wood(K, C.dark); for (const o of [-0.15, 0, 0.15]) K.box(o * ww, hh * 0.48, ww + 0.1, w * 0.03, hh * 0.55, 0.06, { b: 0 });
      K.box(0, hh * 0.5, ww + 0.1, ww * 0.62, w * 0.03, 0.06, { b: 0 });
      if (i) { lacquer(K, C.redDark); K.box(0, 0.2, ww + w * 0.15, ww * 2 + w * 0.6, w * 0.08, w * 0.3, { b: 0 }); K.box(0, h * 0.35, ww + w * 0.28, ww * 2 + w * 0.6, w * 0.05, w * 0.05, { b: 0 }); }
      K.pop();
    }
    y += hh;
    const last = i === tiers - 1;
    roof(K, 0, y, 0, ww + w * 0.75, ww + w * 0.75, last ? w * 0.85 : w * 0.4, { ridge: 0, top: last ? 0 : ww * 0.85, lift: w * 0.28, th: w * 0.07, simple, nu: 8, ts: w * 0.5 });
    y += w * 0.3;
  }
  spire(K, 0, y + w * 0.4, 0, w * 1.8);
  if (Lm) Lm.add(K, 0, y * 0.5, w * 1.5, { halo: w * 3, k: 0.12, i: 0 });
}
