import * as THREE from 'three';
import { Kit } from '../../../../../hd/town/kit.js';
import { mesh } from '../../../../../hd/town/mat.js';
import { coneRoof, archWindow, bush, FLOWERS } from '../../../../../hd/town/parts.js';
import { hipRoof, dome, ivy, ashlarWall, column, balustrade } from '../../../../../hd/world/civic/common.js';
import { civicMat } from '../../../../../hd/world/civic/mat.js';
import { ROUTE23 } from '../../layout/route23.js';
import { L, PLAQUE, CFX, LOW, seg, mul, mix, gold, iron, stone, masonry, disc, prism, HP, TAU, archWall, archivolt, wedges, quoins, merlons, pillar, cornice, finial, wings, crest, sunburst, plaque, banner, flagPole, fireBowl, brazier, inlay } from './kit.js';
import { badge, medallion, badgeInfo, badgeShape } from './badges.js';
import { guardian, raptor } from './statues.js';

// The four badge checkpoints. Each is grander than the one below it.

const STYLES = [
  { stone: 0xcdbb9c, trim: 0xe2d4b8, dark: 0x8f8070, roof: 0xa84a36, roof2: 0xc0603e, sy: 4.0, pw: 4.4, hd: 2.2, top: 9.6, tower: 11, cloth: 0xa8442e },
  { stone: 0xcfc6b6, trim: 0xe6dfd0, dark: 0x8a8490, roof: 0x2f6a8a, roof2: 0x4488a8, sy: 4.4, pw: 4.8, hd: 2.4, top: 10.6, tower: 14, cloth: 0x2f6a8a },
  { stone: 0xd4c8c4, trim: 0xece4de, dark: 0x857c90, roof: 0x5a3f8a, roof2: 0x7458a8, sy: 4.8, pw: 5.2, hd: 2.6, top: 11.8, tower: 17, cloth: 0x6a3f8a },
  { stone: 0xe2dccf, trim: 0xf4efe4, dark: 0x7c7890, roof: L.roof, roof2: L.roof2, sy: 5.2, pw: 5.6, hd: 2.8, top: 13, tower: 21, cloth: L.red },
];
const ORD = ['I', 'II', 'III', 'IV'];
export const opening = (c) => c.hw + 0.4;

/** Where the lit rings around each badge sit, in checkpoint space. */
export function sockets(c) {
  const S = STYLES[c.i], r = opening(c), px = r + S.pw / 2 + 0.2;
  return c.badges.map((id, k) => ({ id, x: (k ? 1 : -1) * px, y: 4.3 + c.i * 0.3, z: S.hd + 0.5, r: 1.05 + c.i * 0.1 }));
}

export function buildChecks(B) {
  for (const c of ROUTE23.checks) buildCheck(B, c);
}

function buildCheck(B, c) {
  const S = STYLES[c.i], [x, z] = c.at, y = c.y, r = opening(c), crown = S.sy + r;
  const hw = r + S.pw + 0.4, socks = sockets(c), cols = c.badges.map((id) => badgeInfo(id).col);
  B.court(x, z + 10.5, 6.2);
  B.landmark('check' + c.i, x, y, z, 0, (C) => {
    const { K } = C;
    // ---- body ----
    masonry(K, S.stone, 0.55);
    archWall(K, r, S.sy, S.top, hw, -S.hd, S.hd, { n: 18 });
    for (const s of [-1, 1]) {
      const px = s * (r + (hw - r) / 2), w = hw - r;
      // plinth and projecting pier face
      masonry(K, S.dark, 0.7); K.box(px + s * 0.1, 0.2, 0, w + 0.2, 2.4, S.hd * 2 + 0.9, { b: 0.08, ao: 0.35 });
      stone(K, S.trim); K.box(px + s * 0.12, 1.5, 0, w + 0.3, 0.3, S.hd * 2 + 1.1, { b: 0.06 });
      stone(K, S.stone); K.box(px, (1.6 + S.top) / 2, 0, w - 0.5, S.top - 1.6, S.hd * 2 + 0.5, { b: 0.06, ao: 0.15 });
      for (const f of [1, -1]) {
        K.push(0, 0, 0, f > 0 ? 0 : Math.PI);
        ashlarWall(K, px - w / 2 + 0.3, px + w / 2 - 0.3, 1.7, S.top - 0.2, { col: S.stone, row: 0.8, z: S.hd + 0.25, mortar: false, d: 0.07 });
        quoins(K, px + s * (w / 2), S.hd, 1.6, S.top, s, 1, S.trim, 0.9);
        K.pop();
      }
      // impost
      stone(K, S.trim); K.box(s * (r + 0.3), S.sy, 0, 1.0, 0.45, S.hd * 2 + 0.7, { b: 0.06 });
      C.rect(px + s * 0.2, 0, w / 2 + 0.1, S.hd + 0.5, 0, S.top);
    }
    // ribs inside the vault
    for (const rz of [-S.hd * 0.55, S.hd * 0.55]) { stone(K, mul(S.trim, 0.85)); archivolt(K, r + 0.05, S.sy, rz, 0.35, 0.5, { y0: 0 }); }
    gold(K); archivolt(K, r + 0.02, S.sy, 0, 0.12, 0.2);

    // ---- faces ----
    for (const f of [1, -1]) {
      const ry = f > 0 ? 0 : Math.PI;
      K.push(0, 0, 0, ry); C.W.push(0, 0, 0, ry);
      wedges(K, r, S.sy, S.hd - 0.05, 0.9 + c.i * 0.1, 0.5, S.trim, { n: 13 + c.i * 2 });
      gold(K); archivolt(K, r + 0.08, S.sy, S.hd + 0.48, 0.18, 0.16, { y0: 1.6 });
      if (c.i >= 2) { stone(K, S.trim); archivolt(K, r + 1.45 + c.i * 0.1, S.sy, S.hd + 0.1, 0.35, 0.4); }
      // plaque over the arch
      const py = Math.max(crown + 1.9, S.top - 0.9);
      if (f > 0) plaque(C, `CHECKPOINT ${ORD[c.i]}`, 0, py, S.hd + 0.05, 5.2 + c.i * 0.4, 1.05 + c.i * 0.08);
      else plaque(C, 'ROUTE 23', 0, py, S.hd + 0.05, 4.4, 1.0);
      for (const q of socks) {
        const qx = q.x * f;
        if (f > 0) {
          // pilasters framing the badge
          for (const s of [-1, 1]) pillar(K, qx + s * (S.pw / 2 - 0.25), 1.65, S.hd + 0.55, 0.3 + c.i * 0.03, S.top - 1.65, S.trim, S.stone);
          stone(K, S.trim); K.box(qx, S.top - 0.1, S.hd + 0.6, S.pw + 0.6, 0.4, 1.3, { b: 0.06 });
          K.mat(mix(L.roofD, badgeInfo(q.id).col, 0.25), 'plain', CFX.enamel);
          K.box(qx, q.y + 0.6, S.hd + 0.34, S.pw - 1.2, q.y * 2 - 2.2, 0.2, { b: 0.03 });
          gold(K); for (const s of [-1, 1]) K.box(qx + s * (S.pw - 1.2) / 2, q.y + 0.6, S.hd + 0.45, 0.12, q.y * 2 - 2.2, 0.1, { b: 0.02 });
          if (c.i >= 1) sunburst(K, qx, q.y, S.hd + 0.44, q.r * 1.3, q.r * (1.75 + c.i * 0.08), 16);
          medallion(K, q.id, qx, q.y, S.hd + 0.4, q.r, { stone: S.trim });
          plaque(C, badgeInfo(q.id).short.toUpperCase(), qx, q.y - q.r * 1.5 - 0.45, S.hd + 0.42, 2.6, 0.62, { ...PLAQUE, style: 'sans', size: 0.62 });
          // a short pennant above the badge
          const by = S.top - 0.6, len = by - (q.y + q.r * 1.9);
          if (len > 1) banner(C, qx, by, S.hd + 0.75, 1.8, len, mix(badgeInfo(q.id).col, 0x202040, 0.25), { amp: 0.08, one: true, point: true, back: 0.4, mark: badgeShape(q.id), markCol: mix(badgeInfo(q.id).col, 0xffffff, 0.5) });
        } else {
          for (const s of [-1, 1]) pillar(K, qx + s * (S.pw / 2 - 0.25), 1.65, S.hd + 0.45, 0.28, S.top - 1.65, S.trim, S.stone);
          medallion(K, q.id, qx, q.y + 1.2, S.hd + 0.25, q.r * 0.8, { stone: S.trim });
          banner(C, qx, q.y - 0.3, S.hd + 0.6, 1.6, 2.6, S.cloth, { amp: 0.08, one: true, back: 0.4, point: true });
        }
      }
      K.pop(); C.W.pop();
    }
    const roofY = cornice(K, 0, S.top, 0, hw, S.hd + 0.3, 1.2 + c.i * 0.1, S.trim);
    // dentils
    if (!LOW) { stone(K, S.trim); for (let i = -Math.floor(hw / 0.6); i <= Math.floor(hw / 0.6); i++) for (const f of [-1, 1]) K.box(i * 0.6, S.top - 0.12, f * (S.hd + 0.4), 0.28, 0.26, 0.3, { b: 0 }); }

    CROWNS[c.i](B, C, c, S, { r, hw, roofY, cols });

    // ---- wing walls running into the cliffs ----
    for (const s of [-1, 1]) {
      const x0 = hw + 2.5, len = 14, wh = 5 + c.i;
      for (let i = 0; i < 4; i++) {
        const wx = s * (x0 + (i + 0.5) * (len / 4)), g = C.gy(wx, 0), top = Math.max(wh + i * 0.8, g + 2.5), wz = -i * 0.6;
        masonry(K, mix(S.stone, S.dark, 0.3)); K.box(wx, (top - 3) / 2, wz, len / 4 + 0.2, top + 3, 2.4, { b: 0.06, ao: 0.4 });
        stone(K, S.trim); K.box(wx, top, wz, len / 4 + 0.3, 0.4, 2.9, { b: 0.06 });
        merlons(K, wx - len / 8, wx + len / 8, top + 0.2, wz + 1.0, 0.9, 0.8, 0.6, S.stone);
        masonry(K, S.dark); K.box(wx + s * (len / 8), (top * 0.7 - 2) / 2, wz + 1.4, 1.0, top * 0.7 + 2, 0.8, { b: 0.06, ao: 0.3 });
        if (i === 1) banner(C, wx, top - 0.6, wz + 1.6, 1.6, 3.6, S.cloth, { amp: 0.12, one: true, back: 0.4 });
        B.take(x + wx, z + wz, 3);
      }
    }
    // ---- forecourt ----
    // inlaid threshold
    gold(K); K.box(0, 0.03, 0, r * 2, 0.06, 0.3, { b: 0 });
    K.mat(L.roofD, 'stone'); K.box(0, 0.02, 0, r * 2, 0.05, 1.4, { b: 0 });
    for (const s of [-1, 1]) {
      const bx = s * (r + 0.9), bz = S.hd + 1.5;
      K.push(bx, 0, bz); brazier(B, K, 1.0, 0.9, S.stone); K.pop();
      C.circ(bx, bz, 0.6);
      K.push(s * (r + 1.2), 0, -S.hd - 2.2); brazier(B, K, 1.2, 0.9, S.stone); K.pop();
      C.circ(s * (r + 1.2), -S.hd - 2.2, 0.55);
    }
  });
  B.lintel(x, z, r + 0.5, S.hd + 0.8, y + S.sy + r * 0.55, y + 40);
  for (const s of [-1, 1]) { B.take(x + s * (hw - 1), z, 6); for (let i = 0; i < 3; i++) for (const f of [-1, 1]) B.take(x + s * (r + 1 + i * 4), z + f * (S.hd + 1.5), 3); }
  B.take(x, z, 6);

  // crags closing the gap between the walls and the canyon
  const R = B.rock(x, z, 'check' + c.i);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const cx = x + s * (hw + 14 + i * 5), cz = z - 4 - (i % 2) * 3, g = B.low(cx, cz, 3);
    if (B.edge(cx, cz) < 6) continue;
    const top = y + 12 + c.i * 3 + i * 3 + B.R() * 4;
    R.crag(cx, g - 2, cz, 4.5 + i * 0.6, top - g + 2, { col: 0xaaa098, turf: 0.5 - c.i * 0.1, beds: 3, taper: 0.65, crown: 0.5, g, lean: [s * 1.5, -1] });
  }
}

// ---------------- crowns ----------------

function squareTower(C, S, x, z, w, h, roofH) {
  const { K } = C;
  masonry(K, S.stone, 0.55); K.box(x, h / 2 - 1, z, w, h + 2, w, { b: 0.08, ao: 0.25 });
  masonry(K, S.dark, 0.7); K.box(x, 0.5, z, w + 0.6, 3, w + 0.6, { b: 0.08, ao: 0.3 });
  for (const a of [-1, 1]) for (const b of [-1, 1]) quoins(K, x + (a * w) / 2, z + (b * w) / 2, 2, h, a, b, S.trim, 0.8);
  stone(K, S.trim); K.box(x, h * 0.55, z, w + 0.3, 0.35, w + 0.3, { b: 0.05 });
  const top = cornice(K, x, h, z, w / 2, w / 2, 1, S.trim);
  for (let i = 0; i < 4; i++) { K.push(x, 0, z, i * HP); K.push(0, 0, w / 2); archWindow(K, 0, h - 3.4, 1.0, 2.3, { trim: S.trim, lit: true, key: L.gold, bars: 1 }); K.pop(); K.pop(); }
  K.push(x, 0, z); const R = hipRoof(K, w / 2 + 0.7, w / 2 + 0.7, top + 0.2, roofH, { col: S.roof, alt: S.roof2, ridge: L.gold, trim: S.trim, trimTex: 'stone', flare: 0.4, tw: 1.1, step: 0.85, rr: 0.16 }); K.pop();
  finial(K, x, R.top - 0.2, z, 1.3);
  return R.top;
}

function roundTower(C, S, x, z, r, h, roofH) {
  const { K } = C, n = seg(20, 12);
  masonry(K, S.dark, 0.7); K.lathe(x, -2, z, [[r + 0.6, 0, 0.6], [r + 0.5, 3, 0.8], [r + 0.15, 4.5]], n);
  masonry(K, S.stone, 0.55); K.lathe(x, 2.5, z, [[r + 0.05, 0, 0.85], [r, h - 4, 1], [r + 0.45, h - 3.2, 0.85], [r + 0.5, h - 2.5]], n);
  stone(K, S.trim); for (const y of [2.5, h * 0.55]) K.lathe(x, y, z, [[r - 0.1, 0, 0.7], [r + 0.25, 0.15], [r + 0.25, 0.5], [r - 0.1, 0.65]], n);
  gold(K); K.lathe(x, h - 0.1, z, [[r + 0.45, 0], [r + 0.65, 0.08], [r + 0.65, 0.3], [r + 0.4, 0.35]], n);
  for (const a of [0, 1.1, -1.1, Math.PI]) { K.push(x + Math.sin(a) * (r - 0.05), 0, z + Math.cos(a) * (r - 0.05), a); archWindow(K, 0, h - 5.2, 1.0, 2.6, { trim: S.trim, lit: true, key: L.gold, bars: 1 }); K.pop(); }
  coneRoof(K, x, h + 0.3, z, r + 1.0, roofH, { seg: 16, col: S.roof, alt: S.roof2, flare: 0.6, tw: 1.3, step: 1.0, th: 0.12, lite: true, under: mul(S.roof, 0.6) });
  return h + roofH;
}

/** Pair of small badges flanking a crest on the attic. */
function atticBadges(K, c, S, y, z, gap, r) {
  c.badges.forEach((id, k) => medallion(K, id, (k ? 1 : -1) * gap, y, z, r, { stone: S.trim }));
}

const CROWNS = [
  // 1: a sturdy gatehouse with hipped roofs and climbing flowers
  (B, C, c, S, { hw, roofY, cols }) => {
    const { K } = C;
    const R = hipRoof(K, hw + 0.6, S.hd + 1.0, roofY + 0.2, 3.2, { col: S.roof, alt: S.roof2, ridge: mul(S.roof, 0.7), trim: S.trim, trimTex: 'stone', flare: 0.35, tw: 1.2, step: 0.9, rr: 0.18 });
    // dormer carrying the crest
    K.push(0, roofY, S.hd - 0.2);
    stone(K, S.trim); K.extrude([[-2.2, 0], [2.2, 0], [2.2, 2.2], [0, 3.8], [-2.2, 2.2]], -2.5, 0.4, { b: 0.06 });
    gold(K); K.beam([-2.5, 2.1, 0.5], [0, 3.95, 0.5], 0.3, 0.3); K.beam([2.5, 2.1, 0.5], [0, 3.95, 0.5], 0.3, 0.3);
    crest(K, 0, 1.6, 0.4, 0.62);
    K.pop();
    for (const s of [-1, 1]) {
      const tx = s * (hw + 1.6), top = squareTower(C, S, tx, -0.4, 3.8, S.tower, 4.2);
      flagPole(C, tx, top + 1.2, -0.4, 3, 2.6, cols[s > 0 ? 1 : 0]);
      K.push(tx, 0, 1.5); ivy(K, s * 0.8, 0.5, 6, 1.4, FLOWERS[s > 0 ? 3 : 1]); K.pop();
      banner(C, tx, 7.2, 2.0, 1.6, 4, S.cloth, { amp: 0.1, one: true, back: 0.5 });
      for (let i = 0; i < 3; i++) bush(K, tx + s * (i - 0.5) * 1.2, 0.5, 2.6 + (i % 2) * 0.5, 0.8, { flowers: FLOWERS[s > 0 ? 3 : 1], nf: 10, fs: 0.14 });
    }
    for (const s of [-1, 1]) finial(K, s * R.tw, R.top, 0, 1);
  },
  // 2: twin round towers and a battlemented attic
  (B, C, c, S, { hw, roofY, cols }) => {
    const { K } = C;
    masonry(K, S.stone); K.box(0, roofY + 1.6, 0, 11, 3.2, S.hd * 1.6, { b: 0.06, ao: 0.15 });
    cornice(K, 0, roofY + 3.2, 0, 5.5, S.hd * 0.8, 0.9, S.trim);
    atticBadges(K, c, S, roofY + 1.6, S.hd * 0.8, 3.6, 0.75);
    crest(K, 0, roofY + 1.6, S.hd * 0.8, 0.75);
    merlons(K, -5.5, 5.5, roofY + 4, S.hd * 0.8, 0.9, 0.8, 0.6, S.trim);
    for (const s of [-1, 1]) {
      const tx = s * (hw + 1.8), top = roundTower(C, S, tx, -0.6, 2.8, S.tower, 7);
      flagPole(C, tx, top + 0.4, -0.6, 3.2, 3, cols[s > 0 ? 1 : 0]);
      banner(C, tx, 8.2, 2.75, 1.8, 5, S.cloth, { amp: 0.12, one: true, back: 0.7 });
      K.push(s * 3.5, roofY + 4, 0); fireBowl(B, K, 0, 0, 0, 0.8); K.pop();
    }
  },
  // 3: a colonnaded attic, domed towers and guardian statues
  (B, C, c, S, { hw, roofY, cols }) => {
    const { K } = C;
    masonry(K, S.stone); K.box(0, roofY + 2, -0.3, 12, 4, S.hd * 1.4, { b: 0.06, ao: 0.15 });
    for (const x of [-5.6, -2.4, 2.4, 5.6]) column(K, x, roofY, S.hd * 0.7 + 0.2, 0.28, 4, S.trim);
    const t2 = cornice(K, 0, roofY + 4, 0, 6.2, S.hd * 0.9, 1, S.trim);
    atticBadges(K, c, S, roofY + 2, S.hd * 0.7 - 0.3, 4.0, 0.8);
    crest(K, 0, roofY + 2, S.hd * 0.7 - 0.3, 0.7);
    // pediment
    stone(K, S.trim); K.extrude([[-6.6, t2], [6.6, t2], [0, t2 + 3]], -S.hd, S.hd, { b: 0.08 });
    K.mat(L.roofD, 'plain', CFX.enamel); K.extrude([[-5, t2 + 0.4], [5, t2 + 0.4], [0, t2 + 2.5]], S.hd, S.hd + 0.06, { b: 0, back: false });
    sunburst(K, 0, t2 + 0.5, S.hd + 0.06, 0.5, 1.8, 11, L.gold, 0.15, Math.PI - 0.3);
    finial(K, 0, t2 + 2.9, S.hd - 0.3, 1.6);
    for (const s of [-1, 1]) {
      const tx = s * (hw + 2);
      masonry(K, S.stone); K.box(tx, S.tower / 2 - 2, -0.5, 4.6, S.tower - 2, 4.6, { b: 0.08, ao: 0.25 });
      masonry(K, S.dark); K.box(tx, 0.5, -0.5, 5.2, 3, 5.2, { b: 0.08, ao: 0.3 });
      for (const a of [-1, 1]) for (const b of [-1, 1]) quoins(K, tx + a * 2.3, -0.5 + b * 2.3, 2, S.tower - 3, a, b, S.trim, 0.9);
      const ty = cornice(K, tx, S.tower - 3, -0.5, 2.3, 2.3, 1.1, S.trim);
      stone(K, S.trim); K.cyl(tx, ty, -0.5, 2.0, 2.0, 3, seg(16, 10));
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; K.push(tx + Math.sin(a) * 1.98, 0, -0.5 + Math.cos(a) * 1.98, a); archWindow(K, 0, ty + 0.6, 0.7, 1.8, { trim: L.gold, lit: true, bars: 0 }); K.pop(); }
      dome(K, tx, ty + 3.1, -0.5, 2.2, 3.4, { col: S.roof, ribs: 8, rib: L.gold, base: L.gold, rw: 0.08, point: 0.35, seg: seg(20, 12) });
      flagPole(C, tx, ty + 6.3, -0.5, 3.5, 3.2, cols[s > 0 ? 1 : 0]);
      banner(C, tx, 11.5, 2.4, 2.2, 7, S.cloth, { amp: 0.14, one: true, back: 0.6 });
      K.push(s * (hw - 0.6), roofY, 0.6, -s * 0.3); guardian(K, 0.75, S.trim); K.pop();
    }
  },
  // 4: the grand arch, crowned by a sunburst, spires and winged guardians
  (B, C, c, S, { hw, roofY, cols }) => {
    const { K } = C;
    masonry(K, S.stone); K.box(0, roofY + 2.2, 0, hw * 2 - 1, 4.4, S.hd * 1.7, { b: 0.08, ao: 0.15 });
    for (let i = -3; i <= 3; i++) if (i) column(K, i * 2.5 + Math.sign(i) * 0.6, roofY, S.hd * 0.85 + 0.3, 0.3, 4.4, S.trim);
    const t2 = cornice(K, 0, roofY + 4.4, 0, hw - 0.3, S.hd + 0.3, 1.2, S.trim);
    atticBadges(K, c, S, roofY + 2.2, S.hd * 0.85, 6.85, 0.85);
    K.mat(L.roofD, 'plain', CFX.enamel); K.box(0, roofY + 2.2, S.hd * 0.85 + 0.05, 5.4, 3.8, 0.2, { b: 0.03 });
    crest(K, 0, roofY + 2.2, S.hd * 0.85 + 0.15, 0.85);
    // great sunburst
    stone(K, S.trim); K.box(0, t2 + 0.6, 0, 8, 1.2, 3, { b: 0.1 });
    K.push(0, t2 + 1.2, 0);
    for (const f of [0, Math.PI]) {
      K.push(0, 0, 0, f);
      sunburst(K, 0, 0, 0.05, 2.2, 7, 17, L.gold, 0, Math.PI);
      K.mat(L.roof, 'plain', CFX.enamel); K.extrude(Array.from({ length: 17 }, (_, i) => [Math.cos((i / 16) * Math.PI) * 2.6, Math.sin((i / 16) * Math.PI) * 2.6]), 0, 0.3, { b: 0.05, back: false });
      gold(K); K.torus(0, 0, 0.3, 2.6, 0.18, 16, 6, Math.PI);
      c.badges.forEach((id, k) => badge(K, id, (k ? 1 : -1) * (f ? -1 : 1) * 1.05, 1.15, 0.3, 0.75));
      K.pop();
    }
    K.pop();
    for (const s of [-1, 1]) {
      balustrade(K, [s * 4.2, t2, S.hd], [s * (hw - 0.5), t2, S.hd], 0.9, S.trim);
      const tx = s * (hw + 2.4);
      const top = roundTower(C, S, tx, -0.8, 3.3, S.tower, 11);
      // gilded crown of pinnacles
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.5; finial(K, tx + Math.cos(a) * 3.7, S.tower + 0.2, -0.8 + Math.sin(a) * 3.7, 1.6); }
      flagPole(C, tx, top + 0.5, -0.8, 4, 4, cols[s > 0 ? 1 : 0], { cols: [cols[s > 0 ? 1 : 0], L.gold] });
      banner(C, tx, 14.5, 3.2, 2.6, 9.5, S.cloth, { amp: 0.16, one: true, back: 0.9 });
      K.push(s * (hw - 1.6), t2, 0.4, -s * 0.35); raptor(K, 1.25, S.trim); K.pop();
      K.push(s * 4.6, t2, 1.5); fireBowl(B, K, 0, 0, 0, 0.9); K.pop();
    }
  },
];

// ---------------- barrier ----------------

/** One leaf of the barrier, hinged at the origin and reaching toward +X * s. */
function leaf(K, c, s, w, h) {
  const S = STYLES[c.i], id = c.badges[s > 0 ? 0 : 1], col = badgeInfo(id).col, X = (u) => s * u;
  const topAt = (u) => h - 0.9 * (1 - u / w) ** 2;
  // frame
  iron(K, 0x3a3c58);
  K.box(X(0.1), topAt(0.1) / 2, 0, 0.2, topAt(0.1), 0.2, { b: 0.03 });
  K.box(X(w - 0.1), h / 2, 0, 0.2, h, 0.2, { b: 0.03 });
  for (const y of [0.15, 1.3]) K.box(X(w / 2), y, 0, w, 0.18, 0.18, { b: 0.03 });
  const rail = Array.from({ length: 9 }, (_, i) => { const u = (i / 8) * w; return [X(u), topAt(u), 0]; });
  gold(K); K.tube(rail, 0.1, 6, { cap: true });
  K.tube(rail.map(([a, b]) => [a, b - 0.45, 0]), 0.05, 5);
  // lower panel
  K.mat(mix(S.roof, 0x202040, 0.3), 'plain', CFX.enamel); K.box(X(w / 2), 0.72, 0, w - 0.3, 1.0, 0.1, { b: 0.02 });
  gold(K);
  for (let i = 0; i < 3; i++) K.rbox(X(0.55 + i * ((w - 1.1) / 2)), 0.72, 0, 0.42, 0.42, 0.16, 0, 0, Math.PI / 4, { b: 0.03 });
  // bars with spear tips
  const n = 7;
  for (let i = 1; i < n; i++) {
    const u = (i / n) * w, t = topAt(u);
    iron(K, 0x3a3c58); K.cyl(X(u), 1.3, 0, 0.045, 0.045, t - 1.3, 6, { top: false });
    gold(K); K.lathe(X(u), t, 0, [[0.05, 0], [0.1, 0.12], [0, 0.45]], 4);
    if (i % 2) K.torus(X(u + w / n / 2), 1.62, 0, w / n / 2 - 0.03, 0.03, 10, 4);
  }
  // badge roundel on both faces
  const my = h * 0.58;
  gold(K); K.push(X(w / 2), my, -0.1, 0, HP); K.cyl(0, 0, 0, 0.82, 0.82, 0.2, 20, { bottom: true }); K.pop();
  for (const f of [0, Math.PI]) {
    K.push(X(w / 2), my, 0, f);
    K.mat(mix(L.roofD, col, 0.15), 'plain', CFX.enamel); disc(K, 0, 0, 0.1, 0.72, 0.03, 20, 0);
    badge(K, id, 0, 0, 0.12, 0.55);
    K.pop();
  }
}

/** LOOKS.checkgate: a pair of gilded iron leaves. */
export function makeBarrier(A, b) {
  const c = ROUTE23.checks[b.check ?? 0] || ROUTE23.checks[0], w = c.hw + 0.15, h = 3.6 + c.i * 0.15;
  const obj = new THREE.Group(), leaves = [];
  for (const s of [1, -1]) {
    const K = new Kit(40 + c.i); leaf(K, c, s, w, h);
    const m = mesh(K, civicMat()); K.release();
    m.position.x = -s * w; obj.add(m); leaves.push([m, s]);
  }
  // seal where the leaves meet
  const K = new Kit(9);
  gold(K); K.push(0, 0, -0.16, 0, HP); K.cyl(0, 0, 0, 0.36, 0.36, 0.32, 8, { bottom: true }); K.pop();
  K.mat(0xffd890, 'plain', CFX.pulse); K.ball(0, 0, 0, 0.2, 0.2, 0.26, 8, 6);
  const seal = mesh(K, civicMat()); K.release(); seal.position.y = h * 0.36; obj.add(seal);
  obj.userData.swing = (k) => {
    for (const [m, s] of leaves) m.rotation.y = s * k * 1.75;
    seal.scale.setScalar(Math.max(0.001, 1 - k * 4)); seal.visible = k < 0.25;
  };
  return obj;
}

/** Glowing rings and inlays that light up once a checkpoint is cleared. */
export function makeLights(c) {
  const K = new Kit(60 + c.i), S = STYLES[c.i], r = opening(c);
  for (const q of sockets(c)) {
    const col = mix(badgeInfo(q.id).col, 0xffffff, 0.25);
    K.mat(col, 'plain', CFX.pulse); K.phase = q.x > 0 ? 0.5 : 0;
    K.torus(q.x, q.y, S.hd + 0.4 + q.r * 0.36, q.r * 1.27, 0.09, seg(32, 20), 6);
    // light strip up the jamb
    const s = Math.sign(q.x);
    K.box(s * (r - 0.02), (S.sy + 0.3) / 2, S.hd - 0.3, 0.08, S.sy - 0.3, 0.16, { b: 0 });
    K.tube(Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * HP; return [s * Math.cos(a) * (r - 0.03), S.sy + Math.sin(a) * (r - 0.03), S.hd - 0.3]; }), 0.08, 5);
  }
  K.mat(0xffd070, 'plain', CFX.lamp);
  inlay(K, 0, 0.07, 10.5, 3.85, 4.0, 48);
  const m = mesh(K, civicMat(), { cast: false }); K.release();
  m.position.set(c.at[0], c.y, c.at[1]);
  return m;
}
