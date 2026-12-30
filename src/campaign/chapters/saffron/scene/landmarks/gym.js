import { curve, circlePts } from '../../../../../hd/town/kit.js';
import { bush } from '../../../../../hd/town/parts.js';
import * as c from '../../../../../hd/world/civic/common.js';
import { FX, CFX, HP, TAU, LOW, MID, lerp, blk, soft, pane, uvPoly, poly, frustum, prism, sides, mould, belt, pointed, shift, almond, crescent, star, fan, trim, archPath, crystal, bob, halo, lettering } from './kit.js';

// Saffron Gym: Sabrina's domed temple in violet, indigo and gold.

const INDIGO = 0x2e2a6e, DEEP = 0x1e1a4a, VIOLET = 0x6a48b8, PLUM = 0x8a52c8, LILAC = 0xb8a0e8, PALE = 0xd8ccf0;
const GOLD = 0xf0c050, GOLD2 = 0xffdc80, GLOW = 0xe070ff, GLOW2 = 0x9a70ff, CYAN = 0x80d8ff;
const gold = (K, col = GOLD) => K.mat(col, 'plain', FX.gloss);
const stone = (K, col = INDIGO) => K.mat(col, 'plaster');
const glow = (K, col = GLOW, fx = CFX.lamp) => K.mat(col, 'plain', fx);

function signArt(g, w, h, font) {
  const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#2a1c66'); bg.addColorStop(0.5, '#3c2488'); bg.addColorStop(1, '#1c1448');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#f0c050'; g.lineWidth = h * 0.04; g.strokeRect(h * 0.08, h * 0.08, w - h * 0.16, h - h * 0.16);
  g.strokeStyle = 'rgba(220,140,255,0.7)'; g.lineWidth = h * 0.015; g.strokeRect(h * 0.15, h * 0.15, w - h * 0.3, h - h * 0.3);
  g.fillStyle = '#ffd870';
  for (const s of [-1, 1]) {
    const x = w / 2 + s * (w / 2 - h * 0.48), r = h * 0.24;
    g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, q = i % 2 ? r * 0.3 : r; g.lineTo(x + Math.cos(a) * q, h / 2 + Math.sin(a) * q); } g.fill();
  }
  lettering(g, font, 'SAFFRON GYM', w / 2, h / 2, w - h * 1.7, h * 0.7, { style: 'serif', track: 0.08, grad: ['#fff4c8', '#ffd870', '#e8a840'], glow: 'rgba(230,110,255,0.9)', shadow: 'rgba(20,0,40,0.7)' });
}
const SIGN = { id: 'saff-gym', bg: '#2a1c66', art: signArt };

// ---------------- motifs ----------------
/** Glowing almond eye on the XY plane. */
function eye(K, x, y, z, w, n = 11) {
  const h = w * 0.44, d = w * 0.12;
  K.push(x, y, z);
  gold(K, GOLD2);
  for (let i = 0; i < n; i++) {
    const a = lerp(0.35, Math.PI - 0.35, i / (n - 1)), l = i % 2 ? 1.45 : 1.8, ca = Math.cos(a), sa = Math.sin(a);
    const P = (r, t) => [ca * w * r * 0.95 - sa * t, sa * h * r * 1.25 + ca * t];
    poly(K, [P(1.12, -w * 0.06), P(1.12, w * 0.06), P(l, 0)], d * 0.3);
  }
  gold(K); K.extrude(almond(w * 1.14, h * 1.3, 12), 0, d, { b: LOW ? 0 : d * 0.3, back: false });
  glow(K, 0x8a50e0, CFX.room); uvPoly(K, almond(w, h, 12), d + 0.01);
  glow(K, 0xd8a8ff, CFX.room); uvPoly(K, almond(w * 0.7, h * 0.8, 10), d + 0.02);
  gold(K); c.disc(K, 0, 0, d + 0.02, h * 0.98, d * 0.3, 24, 0);
  glow(K, GLOW, CFX.pulse); c.disc(K, 0, 0, d * 1.3 + 0.02, h * 0.86, d * 0.2, 24, 0);
  const f = d * 1.5 + 0.03;
  glow(K, 0x7030d0, CFX.lamp); K.torus(0, 0, f, h * 0.6, h * 0.05, 24, 4);
  K.mat(0x140c30, 'plain', FX.gloss); poly(K, almond(h * 0.78, h * 0.2, 6).map(([a, b]) => [b, a]), f + 0.03);
  glow(K, 0xffffff); poly(K, shift(circlePts(h * 0.1, 8), h * 0.36, h * 0.36), f + 0.05);
  K.pop();
}
/** Crescent moon, extruded, centred at the origin of the pushed frame. */
function moon(K, x, y, z, r, rot = 0, d = r * 0.2, both = false) {
  K.push(x, y, z, 0, 0, rot);
  K.extrude(crescent(r, LOW ? 10 : 16), both ? -d / 2 : 0, both ? d / 2 : d, { b: LOW ? 0 : d * 0.25, back: both });
  K.pop();
}
/** Tall pointed window with a glowing pane and gold tracery. */
function lancet(K, x, y0, w, h, col = GLOW2, rich = true) {
  const pts = shift(pointed(w, h, w * 0.95, 5), x, y0);
  stone(K, DEEP); poly(K, shift(pointed(w + 0.5, h + 0.45, w * 1.15, 5), x, y0 - 0.15), 0.03);
  glow(K, col, CFX.room); uvPoly(K, pts, 0.06);
  gold(K);
  if (rich) trim(K, archPath(shift(pointed(w + 0.12, h + 0.1, w, 5), x, y0)), 0.14, 0.18, 0.02);
  blk(K, x, y0 - 0.16, 0.12, w + 0.6, 0.16, 0.26, 'z');
  blk(K, x, y0, 0.1, 0.07, h - w * 0.5, 0.06, 'zyY');
  if (rich && !LOW) {
    const cy = y0 + h - w * 0.75;
    K.torus(x, cy, 0.11, w * 0.24, 0.04, 12, 4);
    for (const t of [0.3, 0.62]) blk(K, x, y0 + (h - w) * t, 0.1, w, 0.06, 0.06, 'zxX');
  }
}
/** Slender column with gold collars. */
function pillar(K, x, y, z, r, h, col = PALE) {
  const n = c.seg(12, 8);
  gold(K); K.lathe(x, y, z, [[r * 1.5, 0], [r * 1.5, r * 0.6], [r * 1.15, r * 1.0], [r * 1.2, r * 1.3], [r, r * 1.5]], n);
  stone(K, col); K.lathe(x, y + r * 1.5, z, [[r, 0, 0.85], [r * 1.04, h * 0.3, 1.02], [r * 0.86, h - r * 3.2, 0.95]], n);
  gold(K); K.lathe(x, y + h - r * 1.7, z, [[r * 0.86, 0], [r * 1.1, r * 0.2], [r * 0.95, r * 0.45], [r * 1.6, r * 1.3], [r * 1.6, r * 1.7], [0, r * 1.7]], n);
  if (!LOW) K.lathe(x, y + h * 0.5, z, [[r, -0.06], [r * 1.15, 0], [r, 0.06]], n);
}
/** Onion dome profile. */
const onion = (r, h, t) => {
  const q = t < 0.4 ? lerp(0.86, 1.06, Math.sin((t / 0.4) * HP)) : 1.06 * Math.pow(Math.cos(((t - 0.4) / 0.6) * HP), 1.25) * (1 - 0.25 * ((t - 0.4) / 0.6));
  return [t >= 1 ? 0 : r * q, h * t];
};
function onionDome(K, x, y, z, r, h, o = {}) {
  const rows = o.rows || 12, n = o.seg || c.seg(32, 16), prof = [];
  for (let i = 0; i <= rows; i++) { const [a, b] = onion(r, h, i / rows); prof.push([a, b, 0.8 + 0.3 * (i / rows)]); }
  K.mat(o.col ?? VIOLET, 'plain', CFX.enamel); K.lathe(x, y, z, prof, n, { crease: 0 });
  const ribs = o.ribs ?? 12;
  gold(K);
  for (let i = 0; i < ribs; i++) {
    const a = (i / ribs) * TAU;
    K.tube(prof.slice(0, rows).map(([q, b]) => [x + Math.cos(a) * (q + 0.02), y + b, z + Math.sin(a) * (q + 0.02)]), (t) => (o.rw ?? 0.09) * (1 - t * 0.5), o.rs || 5);
  }
  const [r0] = onion(r, h, 0);
  K.lathe(x, y - 0.2, z, [[r0, 0], [r0 + r * 0.06 + 0.05, 0.08], [r0 + r * 0.06 + 0.05, 0.3], [r0, 0.4]], n);
  return prof;
}
function finial(K, x, y, z, s = 1) {
  gold(K); K.lathe(x, y, z, [[0.3 * s, 0], [0.14 * s, 0.3 * s], [0.26 * s, 0.55 * s], [0.1 * s, 0.8 * s], [0.05 * s, 1.5 * s], [0, 1.7 * s]], 8);
}

// ---------------- masses ----------------
function hall(C, hw, hd, H) {
  const { K } = C;
  stone(K, DEEP); blk(K, 0, -0.4, 0, hw * 2 + 0.5, 1.2, hd * 2 + 0.5);
  gold(K); belt(K, hw + 0.25, hd + 0.25, 0.8, 0.12, 0.05);
  stone(K, INDIGO); blk(K, 0, 0.8, 0, hw * 2, H - 0.8, hd * 2, 'yY');
  sides(K, hw, hd, (w, i) => {
    const rich = i !== 2, spans = i === 0 ? [[-w + 0.9, -4.0], [4.0, w - 0.9]] : [[-w + 1.0, w - 1.0]];
    for (const [a, b] of spans) {
      const n = Math.max(1, Math.round((b - a) / 2.5)), bw = (b - a) / n;
      for (let j = 0; j < n; j++) {
        const x = a + (j + 0.5) * bw;
        stone(K, VIOLET); pane(K, x - bw / 2 + 0.25, 1.1, x + bw / 2 - 0.25, H - 0.9, 0.015, 0.7, 1.0);
        lancet(K, x, 1.7, Math.min(1.15, bw - 1.1), 3.5, (i + j) % 2 ? GLOW : GLOW2, rich);
      }
      for (let j = 0; j <= n; j++) {
        const x = a + j * bw;
        if (rich) pillar(K, x, 0.9, 0.3, 0.2, H - 1.7);
        else { stone(K, LILAC); blk(K, x, 0.9, 0.12, 0.4, H - 1.7, 0.24, 'zy'); }
      }
    }
    // frieze of stars and moons
    stone(K, DEEP); blk(K, 0, H - 0.8, 0.25, w * 2 + 0.5, 0.8, 0.5, 'z');
    gold(K); blk(K, 0, H - 0.88, 0.28, w * 2 + 0.6, 0.12, 0.56, 'z');
    const m = Math.floor((w * 2) / 1.25);
    for (let j = 0; j < m; j++) {
      const x = -w + ((j + 0.5) * w * 2) / m;
      if (i === 0 && Math.abs(x) < 4.2) continue;
      if (j % 3 === 1 && rich && !LOW) { glow(K, GOLD2); moon(K, x, H - 0.38, 0.5, 0.24, 0.6, 0.05); }
      else { glow(K, j % 2 ? GLOW : GOLD2); fan(K, star(0.26, 4, 0.3), x, H - 0.38, 0.52); }
    }
  });
  stone(K, LILAC); mould(K, hw, hd, H, [[0.55, 0, 0.8], [0.6, 0.15, 0.9], [0.8, 0.3], [0.8, 0.5, 1.08]]);
  gold(K); belt(K, hw, hd, H + 0.34, 0.12, 0.84);
  stone(K, 0x4a3c90); K.face([[-hw - 0.7, H + 0.5, -hd], [hw + 0.7, H + 0.5, -hd], [hw + 0.7, H + 0.5, hd], [-hw - 0.7, H + 0.5, hd]], [0, 1, 0]);
  // lotus-petal parapet
  sides(K, hw + 0.5, hd + 0.5, (w, i) => {
    stone(K, VIOLET); blk(K, 0, H + 0.5, -0.1, w * 2, 0.5, 0.3);
    const n = Math.floor(w * 2 / (LOW ? 2 : 1.1));
    for (let j = 0; j < n; j++) {
      const x = -w + ((j + 0.5) * w * 2) / n;
      if (i === 0 && Math.abs(x) < 4.3) continue;
      if (j % 2) gold(K); else stone(K, LILAC);
      K.extrude(shift(pointed(0.7, 0.8, 0.6, 3), x, H + 0.95), -0.2, 0, { b: 0 });
    }
  });
}

function upper(C, y, hw, hd, H) {
  const { K } = C;
  stone(K, VIOLET); blk(K, 0, y, 0, hw * 2, H, hd * 2, 'yY');
  sides(K, hw, hd, (w, i) => {
    const n = i % 2 ? 3 : 5, bw = (w * 2 - 1) / n;
    for (let j = 0; j < n; j++) {
      const x = -w + 0.5 + (j + 0.5) * bw;
      if (i === 0 && Math.abs(x) < 1) continue;
      lancet(K, x, y + 0.6, 1.0, H - 1.3, j % 2 ? GLOW : GLOW2, i !== 2 && !MID);
    }
    gold(K); blk(K, 0, y + H - 0.45, 0.06, w * 2 + 0.1, 0.12, 0.12, 'z');
  });
  stone(K, LILAC); mould(K, hw, hd, y + H - 0.2, [[0.2, 0, 0.8], [0.5, 0.3], [0.5, 0.55, 1.08]]);
  gold(K); belt(K, hw, hd, y + H + 0.14, 0.14, 0.54);
  // sloping skirt up to the drum
  K.mat(INDIGO, 'plain', CFX.enamel); frustum(K, 0, 0, y + H + 0.35, y + H + 1.5, hw + 0.3, hd + 0.3, hw - 1.6, hd - 0.6, { k0: 0.85, k1: 1.1 });
  gold(K);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    K.beam([sx * (hw + 0.3), y + H + 0.4, sz * (hd + 0.3)], [sx * (hw - 1.6), y + H + 1.55, sz * (hd - 0.6)], 0.16, 0.16, { b: 0 });
    finial(K, sx * (hw + 0.2), y + H + 0.35, sz * (hd + 0.2), 1.1);
  }
  return y + H + 1.5;
}

function turret(C, x, z, H, front) {
  const { K } = C, r = 1.25;
  stone(K, DEEP); prism(K, x, -0.4, z, r + 0.2, r + 0.15, 1.4, 8);
  stone(K, VIOLET); prism(K, x, 1.0, z, r, r * 0.92, H + 2.2, 8, { k0: 0.8, k1: 1.05, top: false });
  gold(K);
  for (const y of [1.0, H - 0.9, H + 0.3]) prism(K, x, y, z, r + 0.1, r + 0.1, 0.18, 8, { bottom: true });
  const ap = r * Math.cos(Math.PI / 8);
  for (let i = 0; i < 8; i++) {
    K.push(x, 0, z, (i / 8) * TAU);
    glow(K, i % 2 ? GLOW : GLOW2, CFX.room); uvPoly(K, shift(pointed(0.42, 1.5, 0.45, 3), 0, H + 1.2), ap * 0.95 + 0.02);
    if (i % 2 === 0) { glow(K, GLOW2, CFX.room); uvPoly(K, shift(pointed(0.4, 2.6, 0.45, 3), 0, 2.2), ap + 0.03); }
    K.pop();
  }
  const t = H + 3.2;
  stone(K, LILAC); prism(K, x, t, z, r, r + 0.35, 0.4, 8, { bottom: true });
  onionDome(K, x, t + 0.5, z, r * 1.05, 2.9, { col: PLUM, ribs: 8, rows: 8, seg: c.seg(16, 10), rw: 0.06, rs: 4 });
  finial(K, x, t + 3.2, z, 0.9);
  if (front) { gold(K, GOLD2); moon(K, x, t + 5.2, z, 0.6, x < 0 ? 0.5 : Math.PI - 0.5, 0.16, true); }
  else { glow(K, GLOW, CFX.pulse); K.ball(x, t + 4.9, z, 0.3, 0.3, 0.3, 8, 6); }
}

function portal(C, zf, H) {
  const { K } = C;
  K.push(0, 0, zf);
  const pw = 4.1, top = H - 0.2;
  // body of the gate
  stone(K, INDIGO); blk(K, 0, -0.4, -1.8, pw * 2, top + 0.4, 3.6);
  // great pointed gable
  const gab = pointed(pw * 2, 5.4, 4.8, 8);
  stone(K, VIOLET); K.extrude(shift(gab, 0, top - 0.1), -3.6, 0, { b: 0.06 });
  stone(K, DEEP); poly(K, shift(pointed(pw * 2 - 1.3, 4.5, 4.1, 8), 0, top + 0.1), 0.03);
  gold(K); trim(K, archPath(shift(gab, 0, top - 0.1)), 0.35, 0.4, -0.05);
  glow(K, GLOW); trim(K, archPath(shift(pointed(pw * 2 - 1.5, 4.3, 4.0, 8), 0, top + 0.15)), 0.1, 0.1, 0.03);
  eye(K, 0, top + 1.5, 0.05, 2.0);
  halo(C, 0, top + 1.5, 0.6, 2.2, GLOW, 0.22, 0.2);
  gold(K, GOLD2);
  for (const s of [-1, 1]) { fan(K, star(0.32, 4, 0.28), s * 2.75, top + 0.65, 0.06); fan(K, star(0.18, 4, 0.28), s * 2.3, top + 2.5, 0.06); }
  fan(K, star(0.32, 4, 0.28), 0, top + 3.65, 0.06);
  finial(K, 0, top + 5.2, -0.2, 1.0);

  // doorway: nested arches
  const dw = 2.9, dh = 3.9, lh = 2.45;
  for (let i = 3; i >= 1; i--) {
    const e = i * 0.3;
    if (i === 2) gold(K); else stone(K, i === 3 ? LILAC : PLUM);
    K.extrude(shift(pointed(dw + e * 2, dh + e * 1.15, 1.5 + e * 0.8, 7), 0, 0), 0, 0.6 - i * 0.15, { b: 0.04, back: false });
  }
  const dz = 0.45;
  glow(K, 0xc080ff, CFX.room); uvPoly(K, shift(pointed(dw, dh, 1.5, 7), 0, 0.05), dz + 0.02);
  // door leaves
  for (const s of [-1, 1]) {
    K.mat(0x3a2a80, 'plain', CFX.enamel); blk(K, s * dw / 4, 0.05, dz + 0.06, dw / 2 - 0.08, lh - 0.05, 0.1, 'zy');
    gold(K);
    const cx = s * dw / 4;
    for (const [y0, y1] of [[0.25, 1.05], [1.3, 2.3]]) {
      const a = cx - 0.52, b = cx + 0.52;
      for (const [p, q, r, t] of [[a, y0, b, y0 + 0.06], [a, y1 - 0.06, b, y1], [a, y0, a + 0.06, y1], [b - 0.06, y0, b, y1]]) pane(K, p, q, r, t, dz + 0.12);
    }
    glow(K, GOLD2); moon(K, cx, 1.8, dz + 0.11, 0.33, s < 0 ? Math.PI : 0, 0.04);
    gold(K); fan(K, star(0.28, 4, 0.3), cx, 0.65, dz + 0.12);
    K.torus(s * 0.2, 1.17, dz + 0.16, 0.11, 0.03, 10, 4);
  }
  gold(K); blk(K, 0, lh, dz + 0.08, dw, 0.16, 0.16, 'z');
  for (let i = 1; i < 6; i++) { const a = (i / 6) * Math.PI; K.beam([0, lh + 0.15, dz + 0.08], [Math.cos(a) * 1.1, lh + 0.15 + Math.sin(a) * 1.1 * (1 - 0.35 * Math.abs(Math.cos(a))), dz + 0.08], 0.06, 0.06, { up: [0, 0, 1], b: 0 }); }
  glow(K, GLOW, CFX.pulse); c.disc(K, 0, lh + 0.5, dz + 0.1, 0.28, 0.08, 16, 0);

  // name board
  const sy = 5.7;
  gold(K); soft(K, 0, sy - 0.7, 0.3, 7.5, 1.4, 0.6, 0.06, { skip: 'z' });
  C.text('SAFFRON GYM', 0, sy, 0.63, 7.2, 1.14, SIGN, 144);
  // flanking obelisks
  for (const s of [-1, 1]) {
    const x = s * (pw + 0.3);
    stone(K, DEEP); soft(K, x, -0.3, 0.2, 1.2, 1.3, 1.2);
    stone(K, LILAC); frustum(K, x, 0.2, 1.0, top + 1.2, 0.45, 0.45, 0.36, 0.36, { k0: 0.85 });
    gold(K); for (const y of [1.0, 3.0, top - 0.2, top + 1.2]) frustum(K, x, 0.2, y, y + 0.2, 0.52, 0.52, 0.52, 0.52, { bottom: true });
    glow(K, GLOW); pane(K, x - 0.07, 3.4, x + 0.07, top - 0.5, 0.66);
    K.push(x, top + 2.3, 0.2); glow(K, GLOW, CFX.pulse); crystal(K, 0.42, 1.3, 0.8); K.pop();
    halo(C, x, top + 2.4, 0.4, 1.8, GLOW, 0.4, s > 0 ? 0.3 : 0.7);
    // pedestal with a drifting crystal beside the door
    const px = s * 3.05, pz = 0.85;
    stone(K, DEEP); prism(K, px, -0.2, pz, 0.5, 0.45, 0.5, 8);
    stone(K, LILAC); K.lathe(px, 0.3, pz, [[0.36, 0], [0.22, 0.2], [0.18, 0.8], [0.4, 1.05], [0.42, 1.15], [0, 1.15]], 10);
    gold(K); K.lathe(px, 1.4, pz, [[0.3, 0], [0.48, 0.15], [0.44, 0.25], [0, 0.15]], 10);
    bob(C, px, 2.35, pz, 0.15, 1.3 + s * 0.2, (S) => {
      S.mat(s < 0 ? GLOW : CYAN, 'plain', CFX.pulse); S.phase = s < 0 ? 0.2 : 0.6; crystal(S, 0.26, 0.6, 0.45);
      S.mat(GOLD, 'plain', FX.gloss); S.push(0, 0, 0, 0, HP + 0.3); S.torus(0, 0, 0, 0.45, 0.03, 20, 4); S.pop();
    });
    halo(C, px, 2.4, pz + 0.2, 1.2, s < 0 ? GLOW : CYAN, 0.45, s < 0 ? 0.2 : 0.6);
  }
  // threshold
  stone(K, LILAC); K.box(0, -0.1, 0.8, 4.6, 0.32, 1.6, { b: 0.03 });
  K.mat(0x5a2a90, 'cloth'); K.box(0, 0.07, 1.05, 2.4, 0.03, 1.1, { b: 0 });
  K.pop();
}

function cupola(C, y, z) {
  const { K } = C, r = 4.3, n = 12;
  K.push(0, 0, z);
  stone(K, LILAC); prism(K, 0, y - 1.2, 0, r + 0.7, r + 0.6, 1.6, n);
  gold(K); prism(K, 0, y + 0.4, 0, r + 0.7, r + 0.7, 0.2, n);
  stone(K, INDIGO); prism(K, 0, y + 0.6, 0, r, r, 3.4, n, { top: false, k0: 0.85 });
  const ap = r * Math.cos(Math.PI / n);
  for (let i = 0; i < n; i++) {
    K.push(0, 0, 0, (i / n) * TAU);
    glow(K, i % 2 ? 0xc060f0 : 0x8060f0, CFX.room); uvPoly(K, shift(pointed(1.2, 2.6, 1.1, 4), 0, y + 1.0), ap + 0.03);
    gold(K); if (!LOW) trim(K, archPath(shift(pointed(1.3, 2.7, 1.15, 4), 0, y + 1.0)), 0.1, 0.12, ap);
    K.pop();
    K.push(0, 0, 0, ((i + 0.5) / n) * TAU);
    stone(K, PALE); K.cyl(0, y + 0.6, r + 0.15, 0.17, 0.15, 3.4, 6, { top: false });
    K.pop();
  }
  const dy = y + 4.0;
  stone(K, LILAC); prism(K, 0, dy, 0, r + 0.1, r + 0.6, 0.45, n, { bottom: true });
  gold(K); prism(K, 0, dy + 0.45, 0, r + 0.65, r + 0.65, 0.2, n);
  // lotus petals around the foot of the dome
  const petals = LOW ? 12 : 24;
  for (let i = 0; i < petals; i++) {
    K.push(0, dy + 0.6, 0, (i / petals) * TAU); K.push(0, 0, r + 0.25, 0, 0.35);
    if (i % 2) gold(K); else K.mat(PLUM, 'plain', CFX.enamel);
    K.extrude(pointed(i % 2 ? 0.8 : 1.0, i % 2 ? 1.5 : 1.9, 1.1, 3), -0.06, 0.06, { b: 0 });
    K.pop(); K.pop();
  }
  const R = 4.6, DH = 7.4, base = dy + 0.7;
  onionDome(K, 0, base, 0, R, DH, { col: 0x5a3cc0, ribs: 12, rw: 0.13, rows: LOW ? 9 : 14 });
  // stars scattered between the ribs
  glow(K, GOLD2);
  for (let i = 0; i < 12; i++) for (const [t, s, o] of LOW ? [[0.42, 0.4, 0.5]] : [[0.36, 0.42, 0.5], [0.58, 0.26, 0.35], [0.22, 0.2, 0.65]]) {
    const [q, b] = onion(R, DH, t), [q2, b2] = onion(R, DH, t + 0.05);
    K.push(0, base + b, 0, ((i + o) / 12) * TAU); K.push(0, 0, q + 0.06, 0, Math.atan2(q2 - q, b2 - b));
    fan(K, star(s, 4, 0.3), 0, 0, 0); K.pop(); K.pop();
  }
  gold(K);
  { const [q, b] = onion(R, DH, 0.72); K.lathe(0, base + b - 0.15, 0, [[q + 0.05, 0], [q + 0.12, 0.12], [q - 0.1, 0.3]], 24); }
  // chalice holding the orb
  const ty = base + DH - 0.5;
  K.lathe(0, ty, 0, [[0.9, 0], [0.5, 0.6], [0.35, 1.0], [0.6, 1.3], [0.4, 1.6], [1.5, 2.4], [1.6, 2.6], [1.3, 2.6, 0.6], [0, 2.2, 0.5]], 16);
  for (let i = 0; i < 6; i++) {
    K.push(0, ty + 2.3, 0, (i / 6) * TAU);
    K.tube(curve([[0, 0, 1.2], [0, 0.5, 2.0], [0, 1.2, 2.4], [0, 1.9, 2.3]], 8), (t) => 0.16 - t * 0.12, 5);
    K.pop();
  }
  const oy = ty + 6.4, OR = 2.0;
  K.mat(0xb040f0, 'plain', CFX.pulse); K.phase = 0.25; K.ball(0, oy, 0, OR, OR, OR, c.seg(24, 14), c.seg(16, 10), { ao: 0 }); K.phase = 0;
  halo(C, 0, oy, 0, 6.5, 0xc060ff, 0.5, 0.25, 0.03);
  // orbiting bands on the orb itself
  C.spin(0, oy, 0, [0.3, 1, 0.1], 0.5, (S) => {
    S.mat(0xffc0ff, 'plain', CFX.lamp);
    for (const [t, a] of [[0.4, 0], [1.9, 1.2], [2.8, 2.5]]) { S.push(0, 0, 0, a, t); S.torus(0, 0, 0, OR + 0.03, 0.07, c.seg(32, 20), 4, Math.PI * 1.3); S.pop(); }
  });
  // armillary rings
  C.spin(0, oy, 0, [0, 1, 0], 0.3, (S) => {
    S.mat(GOLD, 'plain', FX.gloss);
    S.push(0, 0, 0, 0, 0.5); S.torus(0, 0, 0, 3.1, 0.13, c.seg(48, 28), 6);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; S.push(Math.cos(a) * 3.1, Math.sin(a) * 3.1, 0); S.mat(i % 2 ? CYAN : GOLD2, 'plain', CFX.lamp); crystal(S, 0.2, 0.35, 0.35, 4); S.pop(); }
    S.pop();
  });
  C.spin(0, oy, 0, [0, 1, 0], -0.22, (S) => {
    S.mat(GOLD2, 'plain', FX.gloss);
    S.push(0, 0, 0, 1.3, HP - 0.45); S.torus(0, 0, 0, 3.9, 0.11, c.seg(56, 28), 5); S.torus(0, 0, 0, 4.25, 0.05, c.seg(56, 28), 4);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU; S.push(Math.cos(a) * 4.07, Math.sin(a) * 4.07, 0, 0, -HP);
      S.mat(i === 0 ? CYAN : i === 1 ? GLOW : GOLD2, 'plain', CFX.pulse); S.ball(0, 0, 0, 0.42, 0.42, 0.42, 10, 8); S.pop();
    }
    S.pop();
  });
  C.spin(0, oy, 0, [1, 0.25, 0], 0.4, (S) => { S.mat(0xe0a0ff, 'plain', CFX.lamp); S.push(0, 0, 0, HP * 0.6); S.torus(0, 0, 0, 2.5, 0.06, c.seg(40, 24), 4); S.pop(); });
  K.pop();
  return oy + 4.3;
}

export function saffgym(C, b) {
  const { K } = C;
  const sx = (b.w || 20) / 20, sz = (b.d || 14) / 14, scaled = Math.abs(sx - 1) + Math.abs(sz - 1) > 0.01;
  if (scaled) K.push(0, 0, 0, 0, 0, 0, [sx, 1, sz]);
  const hw = 8.6, hd = 5.2, H = 6.6, cz = -0.6;
  K.push(0, 0, cz);
  hall(C, hw, hd, H);
  const y2 = upper(C, H + 0.5, 6.4, 4.3, 3.8);
  for (const s of [-1, 1]) for (const t of [-1, 1]) turret(C, s * (hw - 0.1), t * (hd - 0.2), H, t > 0);
  const top = cupola(C, y2, -0.2);
  // a ring of shards circling the dome
  C.spin(0, y2 + 8.5, -0.2, [0, 1, 0], 0.1, (S) => {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      S.push(Math.cos(a) * 6.3, i % 2 ? 0.6 : -0.4, Math.sin(a) * 6.3, a);
      S.mat(i % 2 ? CYAN : GLOW, 'plain', CFX.pulse); S.phase = i / 6; crystal(S, 0.32, 0.9, 0.7, 6); S.pop();
    }
  });
  K.pop();
  portal(C, cz + hd + 1.0, H);
  // banners and planting on the wings
  for (const s of [-1, 1]) {
    K.push(s * 6.15, 0, cz + hd);
    c.banner(C, 0, H - 1.1, 0.75, 1.1, 3.4, 0x7a2a9a, { trim: GOLD, rod: GOLD, mark: star(1.2, 4, 0.35), markCol: 0xffe090, point: true, amp: 0.05 });
    K.pop();
    stone(K, DEEP); soft(K, s * 6.3, -0.2, cz + hd + 1.25, 2.6, 0.7, 0.8);
    gold(K); blk(K, s * 6.3, 0.48, cz + hd + 1.25, 2.7, 0.08, 0.9, '');
    for (let i = -1; i <= 1; i++) bush(K, s * 6.3 + i * 0.8, 0.8, cz + hd + 1.25, 0.4, { n: 3, col: 0x3c6a6a, flowers: [0xd080ff, 0xff90e0, 0xf0e0ff], nf: 7, fs: 0.11 });
  }
  if (scaled) K.pop();
  return top;
}
