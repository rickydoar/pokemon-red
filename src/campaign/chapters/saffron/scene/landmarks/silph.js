import { curve } from '../../../../../hd/town/kit.js';
import { hole, glass, bush } from '../../../../../hd/town/parts.js';
import * as c from '../../../../../hd/world/civic/common.js';
import { Curtain } from './curtain.js';
import { FX, CFX, HP, TAU, LOW, lerp, blk, soft, pane, poly, quad3, tri3, frustum, prism, sides, mould, belt, trim, halo, lettering } from './kit.js';

// Silph Co. headquarters: an art-deco skyscraper of gold and glass, about 108 m to the tip of its spire.

const IVORY = 0xf3e6c8, CREAM = 0xe6d2a8, SAND = 0xcdb48a, GOLD = 0xeaa82c, GOLD2 = 0xffc848, BRONZE = 0xa86c24;
const NAVY = 0x1f2c4c, RED = 0xd83a30, GLASS = 0x2456a0, GLASS2 = 0x2c66b0, WARM = 0xffc878;

const gold = (K, col = GOLD) => K.mat(col, 'plain', FX.gloss);
const stone = (K, col = IVORY) => K.mat(col, 'plaster');

// Tiers of the shaft: [y0, y1, hw, hd, taper].
const TIERS = [[11, 30, 9.8, 7.7, 0.5], [30, 46, 8.2, 6.9, 0.5], [46, 59, 6.8, 5.9, 0.45], [59, 69, 5.6, 5.1, 0.4]];
const TZ = -0.3; // shaft centre

// ---------------- signage ----------------
function emblemArt(g, x, y, r) {
  g.save(); g.translate(x, y);
  g.fillStyle = '#f6c850'; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
  g.fillStyle = '#1c2744'; g.beginPath(); g.arc(0, 0, r * 0.84, 0, 7); g.fill();
  g.fillStyle = '#e0453a'; g.beginPath(); g.arc(0, -r * 0.06, r * 0.7, Math.PI, 0); g.fill();
  g.fillStyle = '#fff4dc'; g.beginPath(); g.arc(0, r * 0.06, r * 0.7, 0, Math.PI); g.fill();
  g.fillStyle = '#1c2744'; g.beginPath(); g.arc(0, 0, r * 0.3, 0, 7); g.fill();
  g.fillStyle = '#ffd76a'; g.beginPath(); g.arc(0, 0, r * 0.19, 0, 7); g.fill();
  g.restore();
}
function signArt(icon) {
  return (g, w, h, font) => {
    const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#24345c'); bg.addColorStop(1, '#141c34');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#e8b448'; g.lineWidth = h * 0.035; g.strokeRect(h * 0.08, h * 0.08, w - h * 0.16, h - h * 0.16);
    g.lineWidth = h * 0.012; g.strokeRect(h * 0.14, h * 0.14, w - h * 0.28, h - h * 0.28);
    let maxW = w - h * 1.3;
    if (icon) {
      emblemArt(g, h * 0.62, h / 2, h * 0.3); emblemArt(g, w - h * 0.62, h / 2, h * 0.3); maxW = w - h * 2.3;
    } else {
      g.fillStyle = '#e8b448';
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const l = h * (0.34 - Math.abs(i - 1) * 0.12), x = s < 0 ? h * 0.24 : w - h * 0.24 - l; g.fillRect(x, h * (0.38 + i * 0.11), l, h * 0.035); }
    }
    lettering(g, font, 'SILPH CO.', w / 2, h / 2, maxW, h * 0.7, { style: 'sans', track: 0.08, grad: ['#fff2b8', '#ffd060', '#e09a2c'], shadow: 'rgba(0,0,0,0.6)' });
  };
}
const SIGN = { id: 'saff-silph', bg: '#1c2744', art: signArt(false) }, SIGN_BIG = { id: 'saff-silph-big', bg: '#1c2744', art: signArt(true) };

/** Framed name board on the XY plane. */
function board(C, x, y, z, w, h, big = false, d = 0.25) {
  const { K } = C, f = h * 0.1;
  gold(K); K.box(x, y, z + d / 2, w + f * 2, h + f * 2, d, { b: LOW ? 0 : 0.05, skip: 'z' });
  C.text('SILPH CO.', x, y, z + d + 0.03, w, h, big ? SIGN_BIG : SIGN, big ? 160 : 128);
}

/** Gilded company emblem: a ball inside a sunburst. */
function emblem(K, x, y, z, r, rays = 16) {
  gold(K, BRONZE); c.disc(K, x, y, z, r * 1.32, r * 0.12, c.seg(32, 20), 0);
  K.mat(NAVY, 'plain', CFX.enamel); c.disc(K, x, y, z + r * 0.12, r * 1.2, r * 0.04, c.seg(32, 20), 0);
  gold(K, GOLD2);
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * TAU, l = r * (i % 2 ? 1.65 : 2.0), s = 0.12 * (16 / rays);
    const P = (q, da, e = 0.06) => [x + Math.cos(a + da) * q, y + Math.sin(a + da) * q, z + e];
    K.face([P(r * 1.25, -s), P(l, 0), P(r * 1.25, s)], [0, 0, 1]);
  }
  c.ballBadge(K, x, y, z + r * 0.14, r, { rim: GOLD, top: RED, d: r * 0.2, glow: true });
}

// ---------------- shaft ----------------
/** Vertical blade on a leaning wall, from y0 to y1, ending in a point `tip` above y1. */
function fin(K, x0, x1, y0, y1, z0, z1, w, d, tip = 0) {
  const a = w / 2;
  const L0 = [x0 - a, y0, z0], R0 = [x0 + a, y0, z0], F0l = [x0 - a * 0.6, y0, z0 + d], F0r = [x0 + a * 0.6, y0, z0 + d];
  const L1 = [x1 - a, y1, z1], R1 = [x1 + a, y1, z1], F1l = [x1 - a * 0.6, y1, z1 + d], F1r = [x1 + a * 0.6, y1, z1 + d];
  quad3(K, F0l, F0r, F1r, F1l, 0.85, 1.12);
  quad3(K, L0, F0l, F1l, L1, 0.75, 0.95);
  quad3(K, F0r, R0, R1, F1r, 0.75, 0.95);
  if (tip > 0) {
    const T = [x1, y1 + tip, z1 + d * 0.3];
    tri3(K, F1l, F1r, T, 1.1, 1.25); tri3(K, L1, F1l, T, 0.95, 1.2); tri3(K, F1r, R1, T, 0.95, 1.2); tri3(K, R1, L1, T, 0.9, 1.1);
  } else quad3(K, F1l, F1r, R1, L1, 1.1);
}

function tier(C, W, t, i) {
  const { K } = C, [y0, y1, hw, hd, tp] = t, ch = 1.5 - i * 0.2; // chamfered corners
  const H = y1 - y0, floors = Math.round(H / 3.5);
  // core behind the glass
  K.mat(NAVY); frustum(K, 0, 0, y0, y1, hw - ch * 0.6, hd - ch * 0.6, hw - tp - ch * 0.6, hd - tp - ch * 0.6, { top: false });
  for (let s = 0; s < 4; s++) {
    const a = (s % 2 ? hd : hw) - ch, b = s % 2 ? hw : hd;
    K.push(0, 0, 0, s * HP); K.push(0, 0, b);
    let bays = Math.max(4, Math.round((a * 2) / 2.8)); if (bays % 2) bays++;
    const bw = (a * 2) / bays, k = (a - tp) / a;
    W.wall(-a, a, y0, y1, 0, { col: i % 2 ? GLASS2 : GLASS, cols: bays * 2, rows: floors, lean: tp, inset: tp, lit: 0.1, spandrel: 0.2, gold: 0.6 });
    gold(K);
    for (let f = 0; f <= bays; f++) {
      const x = -a + f * bw, edge = f === 0 || f === bays, mid = 1 - Math.abs(x) / a, major = f % 2 === 0;
      if (LOW && !major) continue;
      const over = edge ? 2.0 : major ? 1.0 + mid * 2.5 : 0.4, w = edge ? 0.8 : major ? 0.55 : 0.3, d = edge ? 0.8 : major ? 0.8 : 0.45;
      K.col(major ? GOLD : GOLD2);
      fin(K, x, x * k, y0, y1 + over, -0.05, -tp - 0.05, w, d, edge ? 2.6 : major ? 1.6 : 0);
    }
    // cornice with a lit reveal
    const e = a - tp + 0.2, z = -tp;
    gold(K);
    quad3(K, [-e, y1 - 1.1, z + 0.35], [e, y1 - 1.1, z + 0.35], [e, y1 + 0.6, z + 0.35], [-e, y1 + 0.6, z + 0.35], 0.85, 1.15);
    quad3(K, [-e, y1 - 1.1, z - 0.1], [e, y1 - 1.1, z - 0.1], [e, y1 - 1.1, z + 0.35], [-e, y1 - 1.1, z + 0.35], 0.7);
    quad3(K, [e, y1 + 0.6, z - 0.3], [-e, y1 + 0.6, z - 0.3], [-e, y1 - 0.2, z - 0.3], [e, y1 - 0.2, z - 0.3], 0.9);
    quad3(K, [-e, y1 + 0.6, z + 0.35], [e, y1 + 0.6, z + 0.35], [e, y1 + 0.6, z - 0.3], [-e, y1 + 0.6, z - 0.3], 1.1);
    K.mat(NAVY); pane(K, -e + 0.2, y1 - 0.8, e - 0.2, y1 + 0.3, z + 0.4);
    K.mat(WARM, 'plain', CFX.lamp); pane(K, -e + 0.3, y1 - 0.42, e - 0.3, y1 - 0.08, z + 0.46);
    K.pop();
    // chamfered corner, glazed, with one heavy gold blade
    const cx = a + ch / 2, cz = b - ch / 2, cw = (ch * Math.SQRT2) / 2, back = tp * Math.SQRT2;
    K.push(cx, 0, cz, HP / 2);
    W.wall(-cw, cw, y0, y1, 0, { col: GLASS, cols: 2, rows: floors, lean: back, lit: 0.1, gold: 0.55 });
    gold(K); quad3(K, [-cw, y1 - 1.1, -back + 0.3], [cw, y1 - 1.1, -back + 0.3], [cw, y1 + 0.6, -back + 0.3], [-cw, y1 + 0.6, -back + 0.3], 0.85, 1.15);
    quad3(K, [-cw, y1 + 0.6, -back + 0.3], [cw, y1 + 0.6, -back + 0.3], [cw, y1 + 0.6, -back - 0.3], [-cw, y1 + 0.6, -back - 0.3], 1.1);
    quad3(K, [cw, y1 + 0.6, -back - 0.3], [-cw, y1 + 0.6, -back - 0.3], [-cw, y1 - 0.2, -back - 0.3], [cw, y1 - 0.2, -back - 0.3], 0.9);
    gold(K, GOLD2); fin(K, 0, 0, y0, y1 + 3.5, -0.1, -back - 0.1, 0.9, 0.9, 3.5);
    K.pop(); K.pop();
  }
  // roof deck
  K.mat(0x7a7468, 'stone');
  const e = hw - tp, f = hd - tp;
  K.face([[-e + ch, y1, f], [e - ch, y1, f], [e, y1, f - ch], [e, y1, -f + ch], [e - ch, y1, -f], [-e + ch, y1, -f], [-e, y1, -f + ch], [-e, y1, f - ch]], [0, 1, 0]);
}

/** Central spine on each face, stepping back with the tiers. */
function spine(C, W) {
  const { K } = C;
  for (let s = 0; s < 4; s++) {
    K.push(0, 0, 0, s * HP);
    TIERS.forEach(([y0, y1, hw, hd], i) => {
      const b = (s % 2 ? hw : hd) + 0.8, w = [3.0, 2.5, 2.0, 1.6][i], top = y1 + 2.5;
      K.push(0, 0, b);
      for (const q of [-1, 1]) {
        const x = q * (w - 0.35);
        stone(K); frustum(K, x, -1.1, y0, top, 0.35, 1.1, 0.32, 1.05, { k0: 0.88, k1: 1.06 });
        gold(K); frustum(K, x, -1.1, top, top + 0.5, 0.45, 1.15, 0.45, 1.15, { bottom: true });
        frustum(K, x, -0.7, top + 0.5, top + 4.2, 0.36, 0.6, 0, 0, { k0: 1, k1: 1.3 });
        gold(K, GOLD2); fin(K, x, x, y0, top, -0.05, -0.08, 0.3, 0.25);
      }
      const g = w - 0.65;
      K.mat(NAVY); frustum(K, 0, -1.5, y0, top - 0.8, g, 1.0, g, 1.0);
      W.wall(-g, g, y0, top - 0.8, -0.45, { col: 0x3a7cc0, cols: i > 1 ? 2 : 3, floor: 3.5, lit: 0.2, spandrel: 0.12, gold: 1 });
      gold(K, GOLD2); fin(K, 0, 0, y0, top - 0.8, -0.5, -0.5, 0.28, 0.35);
      // stepped head
      gold(K); frustum(K, 0, -1.3, top - 0.8, top + 0.4, g, 1.2, g, 1.2, { bottom: true });
      frustum(K, 0, -1.3, top + 0.4, top + 1.6, g * 0.65, 0.9, g * 0.65, 0.9);
      frustum(K, 0, -1.3, top + 1.6, top + 2.8, g * 0.35, 0.6, g * 0.35, 0.6);
      K.mat(WARM, 'plain', CFX.lamp); pane(K, -g * 0.8, top - 0.4, g * 0.8, top, -0.05);
      K.pop();
    });
    K.pop();
  }
}

// ---------------- crown ----------------
/** Sampler for a tall deco arch springing at height `by`. */
const archAt = (by, lift, n) => (q, rr) => { const a = (q / n) * Math.PI, s = Math.sin(a); return [Math.cos(a) * rr * (1 - 0.18 * s * s), by + s * rr * lift]; };
function crown(C, W) {
  const { K } = C, y = TIERS[3][1];
  gold(K); prism(K, 0, y, 0, 5.4, 5.4, 1.0, 8, { bottom: true });
  K.mat(NAVY); prism(K, 0, y + 1.0, 0, 5.0, 5.0, 1.6, 8, { top: false });
  K.mat(WARM, 'plain', CFX.lamp); prism(K, 0, y + 1.5, 0, 5.06, 5.06, 0.6, 8, { top: false });
  gold(K, GOLD2); prism(K, 0, y + 2.6, 0, 5.3, 5.3, 0.5, 8, { bottom: true });
  // telescoping sunburst arches
  const ly = y + 3.1;
  K.mat(NAVY); prism(K, 0, ly, 0, 3.6, 1.8, 11, 8);
  const ap = Math.cos(Math.PI / 8), hs = Math.sin(Math.PI / 8);
  for (let s = 1; s < 8; s += 2) {
    K.push(0, ly, 0, (s / 8) * TAU);
    W.wall(-3.7 * hs, 3.7 * hs, 0, 11, 3.7 * ap, { col: 0x3a7cc0, cols: 2, rows: 4, lean: 1.8 * ap, inset: 1.8 * hs, lit: 0.5, spandrel: 0.1, gold: 1 });
    K.pop();
  }
  for (let s = 0; s < 4; s++) {
    K.push(0, ly, 0, s * HP);
    for (let j = 0; j < 4; j++) {
      const r = 3.9 - j * 0.75, by = j * 2.5, z = 4.3 - j * 0.75, n = 12, P = archAt(by, 1.35, n);
      const pts = Array.from({ length: n + 1 }, (_, q) => P(q, r));
      gold(K, j % 2 ? GOLD2 : GOLD);
      for (let q = 0; q < n; q++) quad3(K, [...pts[q], z], [...pts[q], -0.5], [...pts[q + 1], -0.5], [...pts[q + 1], z], 1.08, 0.8);
      poly(K, pts, z, 1.08);
      K.mat(NAVY, 'plain', CFX.enamel); poly(K, Array.from({ length: n + 1 }, (_, q) => P(q, r - 0.38)), z + 0.06);
      K.mat(WARM, 'plain', CFX.lamp);
      for (let q = 0; q < 6; q++) poly(K, [P(q * 2 + 0.35, r - 1.15), P(q * 2 + 1.65, r - 1.15), P(q * 2 + 1, r - 0.55)], z + 0.12);
    }
    K.pop();
  }
  // beacon orb in a gold cup
  const oy = ly + 10.6, R = 3.0, cy = oy + R + 1.3;
  gold(K); prism(K, 0, oy, 0, 2.6, 2.8, 0.7, 8, { bottom: true });
  K.lathe(0, oy + 0.7, 0, [[2.2, 0], [1.3, 0.8], [1.5, 1.2], [2.6, 2.2], [2.7, 2.5], [2.2, 2.5]], c.seg(20, 12));
  const n = c.seg(32, 16), m = LOW ? 5 : 8;
  const half = (s) => { const p = []; for (let i = 0; i <= m; i++) { const a = 0.1 + (i / m) * (HP - 0.1); p.push([i === m ? 0 : Math.cos(a) * R, s * Math.sin(a) * R]); } return s < 0 ? p.reverse() : p; };
  K.mat(RED, 'plain', FX.gloss); K.lathe(0, cy, 0, half(1), n, { crease: 0 });
  K.mat(0xfff6e6, 'plain', FX.gloss); K.lathe(0, cy, 0, half(-1), n, { crease: 0 });
  K.mat(NAVY, 'plain', FX.gloss); K.lathe(0, cy, 0, [[R * 0.995, -R * 0.11], [R * 0.97, 0], [R * 0.995, R * 0.11]], n);
  for (const s of [0, Math.PI]) {
    K.push(0, cy, 0, s);
    K.mat(NAVY, 'plain', FX.gloss); c.disc(K, 0, 0, R * 0.85, R * 0.36, R * 0.2, 20, 0);
    K.mat(0xfff0c0, 'plain', CFX.lamp); c.disc(K, 0, 0, R * 1.04, R * 0.23, R * 0.08, 16, 0);
    K.pop();
  }
  // four blades sweeping up from the crown's shoulders
  for (let s = 0; s < 4; s++) {
    K.push(0, 0, 0, s * HP + HP / 2);
    gold(K, GOLD2);
    blade(K, curve([[0, ly - 0.2, 4.8], [0, ly + 3, 4.6], [0, ly + 7, 3.7], [0, oy + 1.5, 3.3]], LOW ? 6 : 10), (t) => 1.1 * (1 - t * 0.95), (t) => 1.5 * (1 - t * 0.95));
    K.pop();
  }
  C.spin(0, cy, 0, [0, 1, 0], 0.3, (S) => {
    S.push(0, 0, 0, 0, HP + 0.3);
    S.mat(GOLD, 'plain', FX.gloss); S.torus(0, 0, 0, 5.8, 0.22, c.seg(56, 28), 5);
    for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; S.mat(0xfff0c0, 'plain', CFX.pulse); S.ball(Math.cos(a) * 5.8, Math.sin(a) * 5.8, 0, 0.5, 0.5, 0.5, 8, 6); }
    S.pop();
  });
  // spire
  const sy = cy + R - 0.5, top = 107;
  gold(K); prism(K, 0, sy, 0, 1.7, 1.3, 1.4, 8, { bottom: true });
  gold(K, GOLD2); prism(K, 0, sy + 1.4, 0, 1.6, 1.6, 0.45, 8, { bottom: true });
  const s0 = sy + 1.85, s1 = top - 1.4;
  prism(K, 0, s0, 0, 1.15, 0.18, s1 - s0, 8, { k0: 0.95, k1: 1.3 });
  gold(K, BRONZE);
  for (const u of [0.22, 0.45, 0.66]) { const r = lerp(1.15, 0.18, u) + 0.4; prism(K, 0, lerp(s0, s1, u), 0, r, r * 0.85, 0.45, 8, { bottom: true }); }
  gold(K); prism(K, 0, s1 - 0.2, 0, 0.3, 0.6, 0.4, 8, { bottom: true });
  K.mat(0xff4030, 'plain', CFX.pulse); K.ball(0, top - 0.5, 0, 0.85, 0.85, 0.85, 12, 8, { ao: 0 });
  gold(K); prism(K, 0, top + 0.2, 0, 0.25, 0, 1.8, 6);
  halo(C, 0, top - 0.5, 0, 4, 0xff5030, 1.2, -1, 0.018);
  return top + 2;
}
/** Tapering four-sided blade along a path in the YZ plane. */
function blade(K, path, w, d) {
  const ring = path.map((p, i) => {
    const t = i / (path.length - 1), a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)];
    const ty = b[1] - a[1], tz = b[2] - a[2], l = Math.hypot(ty, tz) || 1, ny = -tz / l, nz = ty / l, W = w(t) / 2, D = d(t) / 2;
    return [[p[0] - W, p[1], p[2]], [p[0], p[1] + ny * D, p[2] + nz * D], [p[0] + W, p[1], p[2]], [p[0], p[1] - ny * D, p[2] - nz * D]];
  });
  for (let i = 0; i < ring.length - 1; i++) for (let j = 0; j < 4; j++) {
    const k = (j + 1) % 4, t = 0.9 + (0.3 * i) / ring.length;
    quad3(K, ring[i][j], ring[i][k], ring[i + 1][k], ring[i + 1][j], t, t + 0.02);
  }
}

// ---------------- podium ----------------
function sconce(K, x, y, z) {
  gold(K, BRONZE); K.box(x, y, z + 0.08, 0.34, 1.1, 0.16, { b: 0.03, skip: 'z' });
  K.mat(WARM, 'plain', CFX.lamp); frustum(K, x, z + 0.3, y - 0.35, y + 0.4, 0.1, 0.1, 0.17, 0.17, { bottom: true });
  gold(K); frustum(K, x, z + 0.3, y + 0.4, y + 0.6, 0.2, 0.2, 0.05, 0.05, { bottom: true });
}

/** One bay of the podium: tall glazing between fluted piers. */
function bay(C, x, w, H, k) {
  const { K } = C, g = w / 2 - 0.55;
  // ground storey
  const y0 = 0.9, y1 = 5.2;
  K.mat(NAVY); pane(K, x - g, y0, x + g, y1, 0.02);
  const lit = k % 3 !== 1;
  for (let i = 0; i < 2; i++) {
    const a = x - g + 0.08 + i * g, b = a + g - 0.16;
    glass(K, [[a, y0 + 0.1], [b, y0 + 0.1], [b, y1 - 1.0], [a, y1 - 1.0]], 0.05, lit, lit ? 0xfff0d8 : 0xd0e4ff);
    glass(K, [[a, y1 - 0.85], [b, y1 - 0.85], [b, y1 - 0.1], [a, y1 - 0.1]], 0.05, false, 0xd0e4ff);
  }
  gold(K);
  blk(K, x, y0, 0.08, 0.12, y1 - y0, 0.14, 'zyY');
  blk(K, x, y1 - 1.0, 0.08, g * 2, 0.15, 0.14, 'zxX');
  blk(K, x, y0 - 0.1, 0.12, g * 2 + 0.2, 0.14, 0.26, 'z');
  if (!LOW) for (const q of [-1, 1]) { // deco grille in the transom
    const cx = x + q * g / 2;
    for (const s of [-1, 1]) K.beam([cx, y1 - 0.85, 0.09], [cx + s * g * 0.4, y1 - 0.1, 0.09], 0.05, 0.05, { up: [0, 0, 1], b: 0 });
  }
  // spandrel with chevrons
  K.mat(NAVY, 'plain', CFX.enamel); blk(K, x, y1, 0.08, g * 2, 1.1, 0.16, 'z');
  gold(K, GOLD2);
  const n = LOW ? 1 : 3;
  for (let i = 0; i < n; i++) {
    const cx = x + (i - (n - 1) / 2) * (g * 2 / n) , s = Math.min(0.4, g / n);
    poly(K, [[cx - s, y1 + 0.3], [cx, y1 + 0.62], [cx, y1 + 0.82], [cx - s, y1 + 0.5]], 0.18);
    poly(K, [[cx + s, y1 + 0.3], [cx + s, y1 + 0.5], [cx, y1 + 0.82], [cx, y1 + 0.62]], 0.18);
  }
  // upper storey
  const u0 = y1 + 1.2, u1 = H - 1.3;
  for (let i = 0; i < 3; i++) {
    const a = x - g + (i * g * 2) / 3;
    glass(K, [[a + 0.05, u0], [a + (g * 2) / 3 - 0.05, u0], [a + (g * 2) / 3 - 0.05, u1], [a + 0.05, u1]], 0.05, (k + i) % 4 === 0, 0xe0ecff);
  }
  gold(K, BRONZE);
  for (let i = 1; i < 3; i++) blk(K, x - g + (i * g * 2) / 3, u0, 0.08, 0.12, u1 - u0, 0.14, 'zyY');
  blk(K, x, u1 - 0.9, 0.08, g * 2, 0.1, 0.12, 'zxX');
  // stepped head
  stone(K, CREAM); blk(K, x, u1, 0.1, g * 2, 0.3, 0.2, 'z');
  gold(K); frustum(K, x, 0.15, u1 + 0.3, u1 + 0.9, g * 0.8, 0.12, g * 0.4, 0.12);
}

function pier(K, x, H, w = 1.1) {
  K.mat(NAVY, 'plain', CFX.enamel); soft(K, x, -0.3, 0.2, w + 0.2, 1.3, 0.6, 0.04, { skip: 'zy' });
  gold(K); blk(K, x, 1.0, 0.2, w + 0.24, 0.12, 0.64, 'z');
  stone(K); soft(K, x, 1.1, 0.18, w, H - 1.1, 0.5, 0.05, { skip: 'zy', ao: 0.15 });
  stone(K, CREAM);
  if (!LOW) for (const q of [-1, 0, 1]) blk(K, x + q * w * 0.28, 1.4, 0.45, w * 0.14, H - 2.2, 0.1, 'z');
  gold(K); blk(K, x, H - 0.6, 0.22, w + 0.16, 0.25, 0.6, 'z'); blk(K, x, H - 0.3, 0.25, w + 0.3, 0.3, 0.66, 'z');
}

function podium(C, hw, hd, H) {
  const { K } = C;
  stone(K, SAND); K.box(0, H / 2 - 0.3, 0, hw * 2, H + 0.6, hd * 2, { b: 0, skip: 'y' });
  sides(K, hw, hd, (w, i) => {
    const spans = i === 0 ? [[-w, -5.2], [5.2, w]] : [[-w, w]];
    for (const [a, b] of spans) {
      const n = Math.max(1, Math.round((b - a) / 3.6)), bw = (b - a) / n;
      K.mat(NAVY, 'plain', CFX.enamel); blk(K, (a + b) / 2, -0.3, 0.08, b - a, 1.15, 0.16, 'zy');
      gold(K, BRONZE); blk(K, (a + b) / 2, 0.8, 0.1, b - a, 0.08, 0.2, 'z');
      for (let j = 0; j < n; j++) bay(C, a + (j + 0.5) * bw, bw, H, i * 7 + j + (a > 0 ? 1 : 0));
      for (let j = 0; j <= n; j++) {
        const x = Math.max(-w + 0.45, Math.min(w - 0.45, a + j * bw));
        pier(K, x, H);
        if (j > 0 && j < n && (i === 0 || j % 2)) sconce(K, x, 3.4, 0.45);
      }
    }
    // parapet
    stone(K, CREAM); blk(K, 0, H + 0.7, -0.1, w * 2, 0.9, 0.4, 'y');
    gold(K); blk(K, 0, H + 1.6, -0.1, w * 2 + 0.5, 0.18, 0.55, '');
    if (i !== 0) {
      // name board at street level, stepped crest on the parapet
      K.mat(NAVY); blk(K, 0, 5.0, 0.3, 8.8, 1.6, 0.6, 'z');
      board(C, 0, 5.8, 0.6, 8.4, 1.3, true, 0.12);
      stone(K); blk(K, 0, H + 0.7, 0, 8, 1.8, 0.6); frustum(K, 0, 0, H + 2.5, H + 3.3, 3.0, 0.3, 2.4, 0.3);
      gold(K); blk(K, 0, H + 3.3, 0, 5, 0.2, 0.7, '');
      K.mat(NAVY); pane(K, -3.4, H + 1.2, 3.4, H + 2.1, 0.33);
      gold(K, GOLD2); for (let q = -3; q <= 3; q++) poly(K, [[q - 0.3, H + 1.65], [q, H + 1.35], [q + 0.3, H + 1.65], [q, H + 1.95]], 0.36);
    }
  });
  // cornice
  stone(K); mould(K, hw, hd, H, [[0.5, 0, 0.8], [0.55, 0.2, 0.9], [0.75, 0.35, 0.95], [0.75, 0.7, 1.08]]);
  gold(K); belt(K, hw, hd, H + 0.42, 0.16, 0.8);
  K.mat(0x9a9284, 'stone'); K.face([[-hw, H + 0.72, -hd], [hw, H + 0.72, -hd], [hw, H + 0.72, hd], [-hw, H + 0.72, hd]], [0, 1, 0]);
  // corner pylons
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * (hw - 0.6), z = sz * (hd - 0.6);
    stone(K); frustum(K, x, z, H, H + 3.4, 1.0, 1.0, 0.9, 0.9);
    gold(K); frustum(K, x, z, H + 3.4, H + 3.8, 1.05, 1.05, 1.05, 1.05, { bottom: true });
    stone(K, CREAM); frustum(K, x, z, H + 3.8, H + 5.0, 0.65, 0.65, 0.6, 0.6);
    gold(K, GOLD2); frustum(K, x, z, H + 5.0, H + 8.0, 0.55, 0.55, 0, 0, { k1: 1.3 });
    K.push(x, 0, z);
    sides(K, 0.98, 0.98, () => { K.mat(WARM, 'plain', CFX.lamp); pane(K, -0.15, H + 1.0, 0.15, H + 3.0, 0.04); });
    K.pop();
  }
}

function entrance(C, zf, H) {
  const { K } = C;
  K.push(0, 0, zf);
  const pw = 5.4, top = H + 6.5;
  // stepped portal mass
  stone(K); blk(K, 0, -0.3, -1.6, pw * 2, top + 0.3, 3.6);
  stone(K, CREAM); blk(K, 0, top, -1.7, 8.4, 1.4, 3.2); blk(K, 0, top + 1.4, -1.8, 6.0, 1.3, 2.8);
  gold(K); blk(K, 0, top - 0.1, -1.6, pw * 2 + 0.3, 0.35, 3.9, ''); blk(K, 0, top + 1.3, -1.7, 8.7, 0.3, 3.5, ''); blk(K, 0, top + 2.6, -1.8, 6.3, 0.3, 3.1, '');
  for (const s of [-1, 1]) {
    // flanking pylons
    stone(K); soft(K, s * (pw - 0.7), -0.3, 0.2, 1.5, top + 2.0, 1.0, 0.06, { ao: 0.12 });
    K.mat(NAVY, 'plain', CFX.enamel); soft(K, s * (pw - 0.7), -0.3, 0.25, 1.7, 1.5, 1.1, 0.05);
    gold(K);
    for (const q of [-0.4, 0, 0.4]) fin(K, s * (pw - 0.7) + q, s * (pw - 0.7) + q, 1.4, top + 1.2 + (q === 0 ? 1.5 : 0), 0.68, 0.68, 0.22, 0.16, 0.8);
    blk(K, s * (pw - 0.7), top + 1.6, 0.2, 1.7, 0.35, 1.2, '');
    frustum(K, s * (pw - 0.7), 0.1, top + 1.95, top + 6.5, 0.6, 0.4, 0, 0, { k1: 1.3 });
    sconce(K, s * (pw - 0.7), 3.0, 0.8);
    halo(C, s * (pw - 0.7), 3.05, 1.3, 1.3, 0xffb050, 0.35);
  }
  const g = pw - 1.45, z = 0.2;
  // lobby glazing
  K.mat(NAVY); pane(K, -g, 0, g, 12.4, z + 0.02);
  const D = hole(0, 1.65, 3.2, 3.1);
  K.push(0, 0, z + 0.3);
  c.glassDoor(K, D, { frame: GOLD, acc: RED, casing: GOLD, reveal: NAVY, transom: 0.5, t: 0.2 });
  K.pop();
  for (const s of [-1, 1]) {
    const a = s < 0 ? -g + 0.1 : 1.9, b = s < 0 ? -1.9 : g - 0.1;
    glass(K, [[a, 0.5], [b, 0.5], [b, 3.6], [a, 3.6]], z + 0.05, true, 0xfff0d8);
    gold(K); blk(K, (a + b) / 2, 0.3, z + 0.1, b - a + 0.1, 0.2, 0.2, 'z'); blk(K, (a + b) / 2, 0.5, z + 0.1, 0.1, 3.1, 0.12, 'zyY');
  }
  gold(K); blk(K, 0, 3.55, z + 0.15, g * 2, 0.3, 0.3, 'z');

  // atrium above the canopy: tall panes under a sunburst fanlight
  const a0 = 5.6, a1 = 9.6, n = 6;
  for (let i = 0; i < n; i++) {
    const x0 = -g + (i * 2 * g) / n, x1 = x0 + (2 * g) / n;
    glass(K, [[x0 + 0.06, a0], [x1 - 0.06, a0], [x1 - 0.06, a1], [x0 + 0.06, a1]], z + 0.05, i % 3 !== 2, 0xfff0d8);
  }
  gold(K);
  for (let i = 0; i <= n; i++) blk(K, -g + (i * 2 * g) / n, a0 - 0.2, z + 0.12, 0.16, a1 - a0 + 0.2, 0.2, 'zyY');
  for (const y of [a0 + 1.4, a0 + 2.8, a1]) blk(K, 0, y - 0.07, z + 0.12, g * 2, 0.14, 0.18, 'zxX');
  const arc = (r, q, m = 16) => [Math.cos((q / m) * Math.PI) * r, a1 + Math.sin((q / m) * Math.PI) * r * 0.72];
  stone(K); pane(K, -g, a1, g, 12.6, z + 0.04);
  glass(K, Array.from({ length: 17 }, (_, q) => arc(g - 0.2, q)), z + 0.08, true, 0xffe8c0);
  gold(K);
  for (let q = 1; q < 10; q++) K.beam([0, a1, z + 0.14], [...arc(g - 0.2, q, 10), z + 0.14], 0.1, 0.1, { up: [0, 0, 1], b: 0 });
  trim(K, Array.from({ length: 17 }, (_, q) => arc(g - 0.15, q)), 0.3, 0.3, z);
  trim(K, Array.from({ length: 13 }, (_, q) => arc(g * 0.55, q, 12)), 0.12, 0.16, z + 0.05);
  poly(K, Array.from({ length: 9 }, (_, q) => arc(1.0, q, 8)), z + 0.22);

  // great name board and emblem
  board(C, 0, 13.9, z, 7.4, 1.75, false, 0.3);
  // arched head carrying the emblem
  const head = (r, y0, y1) => [[r, y0], ...Array.from({ length: 17 }, (_, q) => [Math.cos((q / 16) * Math.PI) * r, y1 + Math.sin((q / 16) * Math.PI) * r]), [-r, y0]];
  stone(K); K.extrude(head(3.3, 14.5, 17.6), -1.2, z + 0.1, { b: 0.06, back: false });
  gold(K); trim(K, head(3.2, 15.0, 17.6), 0.3, 0.3, z + 0.05);
  K.mat(NAVY, 'plain', CFX.enamel); poly(K, head(2.9, 14.9, 17.6), z + 0.14);
  emblem(K, 0, 17.6, z + 0.15, 1.4, LOW ? 12 : 24);

  // canopy
  const cy = 3.75, cw = 5.0, cd = 3.2;
  const plan = [[-cw, 0], [-cw, cd - 1.0], [-cw + 1.0, cd], [cw - 1.0, cd], [cw, cd - 1.0], [cw, 0]];
  const grow = (e) => plan.map(([x, zz], i) => [x + Math.sign(x) * e, i === 0 || i === 5 ? zz : zz + e]);
  K.mat(NAVY, 'plain', CFX.enamel); c.slab(K, plan, cy, cy + 1.25, { b: 0.04 });
  gold(K); c.slab(K, grow(0.1), cy - 0.12, cy + 0.06, { b: 0.03 }); c.slab(K, grow(0.12), cy + 1.2, cy + 1.4, { b: 0.03 });
  gold(K, BRONZE); c.slab(K, grow(-0.5), cy + 1.4, cy + 1.65, { b: 0.03 });
  C.text('SILPH CO.', 0, cy + 0.63, cd + 0.03, 7.4, 1.05, SIGN, 128);
  // speed lines on the canopy flanks
  gold(K, GOLD2);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) blk(K, s * (cw + 0.03), cy + 0.3 + i * 0.28, (cd - 1.0) / 2, 0.06, 0.1, cd - 1.2 - i * 0.4, '');
  // lit soffit
  K.mat(0xffe2b0, 'plain', CFX.lamp);
  for (let i = -2; i <= 2; i++) K.face([[i * 1.7 - 0.5, cy - 0.14, 0.5], [i * 1.7 + 0.5, cy - 0.14, 0.5], [i * 1.7 + 0.5, cy - 0.14, cd - 0.6], [i * 1.7 - 0.5, cy - 0.14, cd - 0.6]], [0, -1, 0]);
  // tie rods
  gold(K);
  for (const s of [-1, 1]) { K.rod([s * 3.4, cy + 1.5, cd - 0.5], [s * 3.4, cy + 5.2, z + 0.1], 0.08, 0.08, 6); K.ball(s * 3.4, cy + 1.7, cd - 0.5, 0.18, 0.18, 0.18, 8, 6); }
  // crest over the canopy
  for (let i = -3; i <= 3; i++) { const h = 1.3 - Math.abs(i) * 0.3; frustum(K, i * 0.45, cd - 0.7, cy + 1.6, cy + 1.6 + h, 0.16, 0.12, 0.08, 0.08); }

  // threshold
  K.mat(0xd8ccb4, 'stone'); K.box(0, -0.1, 1.2, 8.6, 0.3, 2.4, { b: 0.02 });
  K.mat(0xb8322c, 'cloth'); K.box(0, 0.06, 1.25, 2.8, 0.03, 2.3, { b: 0 });
  gold(K); for (const s of [-1, 1]) K.box(s * 1.3, 0.08, 1.25, 0.08, 0.02, 2.3, { b: 0 });
  K.pop();
}

/** Clipped shrubs in a stone trough, kept inside the footprint. */
function trough(K, x, z, w) {
  K.mat(NAVY, 'plain', CFX.enamel); soft(K, x, -0.2, z, w, 0.85, 0.8, 0.05);
  gold(K); blk(K, x, 0.62, z, w + 0.08, 0.1, 0.88, '');
  const n = Math.max(2, Math.round(w / 0.9));
  for (let i = 0; i < n; i++) bush(K, x - w / 2 + ((i + 0.5) / n) * w, 0.95, z, 0.42, { n: 3, col: 0x3f8a48, flowers: i % 2 ? [0xffc93a, 0xfff6dc] : null, nf: 6, fs: 0.1 });
}

export function silph(C, b) {
  const { K } = C, W = new Curtain(K);
  const sx = (b.w || 24) / 24, sz = (b.d || 20) / 20, scaled = Math.abs(sx - 1) + Math.abs(sz - 1) > 0.01;
  if (scaled) K.push(0, 0, 0, 0, 0, 0, [sx, 1, sz]);
  const hw = 11.2, hd = 8.6, H = 11;
  podium(C, hw, hd, H);
  entrance(C, hd + 0.3, H);
  for (const s of [-1, 1]) trough(K, s * 8.4, hd + 0.95, 4.6);

  K.push(0, 0, TZ);
  TIERS.forEach((t, i) => tier(C, W, t, i));
  spine(C, W);
  // name boards high on the shaft, for the view from across the city
  for (let s = 0; s < 4; s++) {
    const [, y1, tw, td] = TIERS[1];
    K.push(0, 0, 0, s * HP);
    const d = (s % 2 ? tw : td) + 1.2, w = (s % 2 ? td : tw) * 2 - 4.4, by = y1 - 3.6;
    K.mat(NAVY); blk(K, 0, by - 1.4, d - 1.6, w + 0.5, 2.8, 3.2, '');
    gold(K); blk(K, 0, by + 1.4, d - 1.6, w + 0.8, 0.3, 3.5, ''); blk(K, 0, by - 1.7, d - 1.6, w + 0.8, 0.3, 3.5, '');
    board(C, 0, by, d, w, 2.3, false, 0.2);
    K.pop();
  }
  const top = crown(C, W);
  K.pop();
  if (scaled) K.pop();
  const m = W.build(); if (m) C.add(m);
  return top;
}
