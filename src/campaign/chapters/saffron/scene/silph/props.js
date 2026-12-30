import { planter, vase, ball, sofa as civicSofa, coffeeTable } from '../../../../../hd/rooms/civic/props.js';
import { gem } from '../../../../../hd/rooms/civic/exhibits.js';
import { C, FX, PI, HP, TAU, seg, HI, mul, mix, part, sag, circlePts } from './kit.js';
import { art, plate } from './art.js';

// Furniture of Silph Co. Every piece stands on y = 0 around the origin with its front toward +Z.

export { planter, vase, ball, gem, coffeeTable };
const PCS = ['pc0', 'pc1', 'pc2', 'pc3'];
export const BALLS = [0xe8483c, 0x3a78d8, 0x3a3c48, 0x8a48c8, 0x48a868];

const stampAt = (K, key, fn, x = 0, y = 0, z = 0, ry = 0, s = 1) => { K.push(x, y, z, ry, 0, 0, s); K.stamp(part('silph:' + key, fn)); K.pop(); };

// ---------------------------------------------------------------- seating
function chairGeo(K, col, high) {
  K.m(C.ink);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; K.beam([0, 0.1, 0], [Math.cos(a) * 0.3, 0.05, Math.sin(a) * 0.3], 0.05, 0.04, { b: 0 }); }
  K.mt(); K.cyl(0, 0.08, 0, 0.035, 0.035, 0.36, 6, { top: false });
  K.cl(col); K.box(0, 0.48, 0, 0.52, 0.1, 0.5, { b: 0.04 });
  const bh = high ? 0.85 : 0.52;
  K.rbox(0, 0.56 + bh / 2, -0.25, 0.5, bh, 0.1, -0.12, 0, 0, { b: 0.04 });
  if (high) { K.cl(mul(col, 1.2)); K.rbox(0, 0.62 + bh, -0.31, 0.34, 0.18, 0.12, -0.12, 0, 0, { b: 0.04 }); }
  K.m(C.ink); for (const s of [-1, 1]) { K.box(s * 0.29, 0.68, 0, 0.05, 0.04, 0.34, { b: 0 }); K.box(s * 0.28, 0.58, -0.02, 0.03, 0.2, 0.04, { b: 0 }); }
}
/** Office chair. With `tip`, it lies on its side while the building is occupied. */
export function chair(B, x, z, ry = 0, col = C.blue, o = {}) {
  const key = `ch${col}${o.high ? 1 : 0}`, fn = (K) => chairGeo(K, col, o.high);
  if (o.tip) {
    if (o.tip !== 'only') B.on(B.calm, (K) => stampAt(K, key, fn, x, 0, z, ry));
    B.on(B.rocket, (K) => { K.push(x + 0.1, 0.27, z + 0.15, ry + 0.9, 0, 1.45); K.push(0, -0.5, 0); K.stamp(part('silph:' + key, fn)); K.pop(); K.pop(); });
  } else stampAt(B.K, key, fn, x, 0, z, ry);
}
export function stool(K, x, z, col = C.steel, h = 0.7) {
  K.mt(); K.cyl(x, 0, z, 0.2, 0.16, 0.04, 10, { b: 0 }); K.cyl(x, 0, z, 0.03, 0.03, h, 6, { top: false });
  K.gl(col); K.cyl(x, h, z, 0.21, 0.2, 0.09, seg(12), { b: 0.03, bottom: true });
}
export function cafeChair(B, x, z, ry, col, tip) {
  const fn = (K) => {
    K.mt(C.slate); for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(a * 0.18, 0.22, b * 0.18, 0.035, 0.45, 0.035, { b: 0 });
    K.gl(col); K.box(0, 0.46, 0, 0.46, 0.06, 0.44, { b: 0.025 }); K.rbox(0, 0.74, -0.21, 0.44, 0.34, 0.05, -0.15, 0, 0, { b: 0.02 });
  };
  const key = 'cc' + col;
  if (!tip) return stampAt(B.K, key, fn, x, 0, z, ry);
  B.on(B.calm, (K) => stampAt(K, key, fn, x, 0, z, ry));
  B.on(B.rocket, (K) => { K.push(x, 0.24, z, ry + 0.6, -1.5, 0); K.push(0, -0.45, 0); K.stamp(part('silph:' + key, fn)); K.pop(); K.pop(); });
}
export function sofa(K, w, col = C.steel, pillow = C.gold) {
  stampAt(K, `sofa${w}${col}${pillow}`, (k) => civicSofa(k, w, (s) => k.cl(mul(col, s)), pillow, C.walnut));
}
/** Low modern bench sofa. */
export function loungeSeat(K, w, col = C.white, d = 0.85) {
  K.mt(C.gold); K.b(0, 0.12, 0, w, 0.06, d, 0.01);
  for (const s of [-1, 1]) K.q(s * (w / 2 - 0.1), 0, 0, 0.06, 0.14, d - 0.1);
  const n = Math.max(1, Math.round(w / 0.9)), cw = w / n;
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * cw;
    K.cl(col); K.box(x, 0.32, 0.03, cw - 0.03, 0.28, d - 0.06, { b: 0.08, ao: 0.2 });
    K.box(x, 0.62, -d / 2 + 0.14, cw - 0.03, 0.5, 0.24, { b: 0.08, ao: 0.15 });
  }
}
export function armchair(K, col = C.gold) { loungeSeat(K, 0.95, col); K.cl(mul(col, 0.9)); for (const s of [-1, 1]) K.box(s * 0.47, 0.45, 0, 0.18, 0.5, 0.85, { b: 0.07 }); }
export function bench(K, w = 2, col = C.steel) {
  K.mt(C.slate); for (const s of [-1, 1]) K.b(s * (w / 2 - 0.25), 0, 0, 0.08, 0.4, 0.5, 0);
  K.cl(col); K.b(0, 0.38, 0, w, 0.14, 0.56, 0.05);
}
export function pouf(K, x, z, col) { K.cl(col); K.lathe(x, 0, z, [[0.3, 0, 0.7], [0.38, 0.1], [0.38, 0.32], [0.3, 0.42], [0, 0.44]], seg(14), { crease: 0 }); }

// ---------------------------------------------------------------- desks and small things
export function monitor(B, x, y, z, ry = 0, o = {}) {
  const w = o.w || 0.72, h = w * 0.6, K = B.K;
  B.at(x, y, z, ry, () => {
    K.m(C.ink); K.q(0, 0, 0, 0.24, 0.02, 0.16); K.q(0, 0, -0.04, 0.05, 0.2, 0.04);
    K.box(0, 0.14 + h / 2, 0, w + 0.05, h + 0.05, 0.05, { b: 0.012 });
    B.decal(art(o.pic || PCS[(K.R() * 4) | 0]), 0, 0.14 + h / 2, 0.03, w, h, o.mode ?? 3, 1.05);
    if (o.keys !== false) { K.m(C.mist); K.q(0, 0, 0.3, 0.46, 0.025, 0.16); K.m(C.slate); K.q(0.34, 0, 0.3, 0.07, 0.03, 0.1); }
  });
}
export function mug(K, x, y, z, col = C.white) { if (!HI) return; K.gl(col); K.cyl(x, y, z, 0.045, 0.05, 0.11, 8, { b: 0 }); K.m(0x4a2a1a); K.fdisc(x, y + 0.112, z, 0.04, 8); }
export function papers(K, x, y, z, n = 3) {
  for (let i = 0; i < n; i++) { K.m(i % 3 === 2 ? 0xf0d890 : C.paper); K.rbox(x + K.rnd(-0.03, 0.03), y + 0.012 + i * 0.022, z, 0.26, 0.02, 0.34, 0, K.rnd(-0.2, 0.2), 0, { b: 0, skip: 'y' }); }
}
export function deskLamp(K, x, y, z, col = C.gold) {
  K.au(col); K.cyl(x, y, z, 0.1, 0.08, 0.03, 10, { b: 0 }); K.rod([x, y, z], [x, y + 0.4, z - 0.05], 0.015, 0.015, 4, { top: false });
  K.cyl(x, y + 0.36, z, 0.14, 0.07, 0.14, 10, { b: 0 }); K.e(0xffe0a0, 1.5); K.ball(x, y + 0.36, z, 0.06, 0.04, 0.06, 6, 4);
}
export function smallPlant(K, x, y, z, s = 1) {
  K.gl(C.white); K.cyl(x, y, z, 0.08 * s, 0.11 * s, 0.16 * s, 8, { b: 0 });
  if (K.flora) K.flora.clump(x, y + 0.28 * s, z, 0.16 * s, 0.14 * s, 0.16 * s, { size: 0.2, pal: 'green' });
  else { K.m(0x4f9a48, FX.leaf); K.ball(x, y + 0.27 * s, z, 0.15 * s, 0.14 * s, 0.15 * s, 6, 4); }
}
export function phone(K, x, y, z) { K.m(C.ink); K.rbox(x, y + 0.04, z, 0.2, 0.07, 0.22, 0.15, 0.3, 0, { b: 0.01 }); }

/** Workstation; the user sits on +Z. */
export function desk(B, w = 1.8, o = {}) {
  const K = B.K, d = 0.85, h = 0.78;
  K.gl(o.top || C.white); K.b(0, h - 0.05, 0, w, 0.06, d, 0.02, { skip: '' });
  K.m(C.slate); for (const s of [-1, 1]) K.b(s * (w / 2 - 0.05), 0, 0, 0.05, h - 0.05, d - 0.1, 0);
  K.m(C.mist); K.b(w / 2 - 0.32, 0, 0, 0.46, 0.62, d - 0.15, 0.02, { ao: 0.3 });
  K.m(C.grey); for (let i = 0; i < 3; i++) K.fr(w / 2 - 0.32, 0.14 + i * 0.19, d / 2 - 0.07, 0.2, 0.025);
  if (o.screen !== false) { K.cl(o.screen || C.steel); K.b(0, 0.3, -d / 2, w, 1.0, 0.06, 0.02, { ao: 0.3 }); K.mt(); K.q(0, 1.3, -d / 2, w, 0.03, 0.08); }
  else { K.m(C.mist); K.b(0, 0.3, -d / 2 + 0.05, w - 0.1, 0.42, 0.03, 0); }
  monitor(B, -0.15, h, -0.18, 0, { mode: o.mode });
  if (o.dual) monitor(B, 0.55, h, -0.12, -0.4, { w: 0.55, keys: false });
  papers(K, -w / 2 + 0.3, h, 0.1, 2); mug(K, 0.45, h, 0.25, K.pick([C.white, C.red, C.gold]));
  if (!o.dual && K.R() < 0.5) smallPlant(K, w / 2 - 0.2, h, -0.22);
  chair(B, -0.1 + K.rnd(-0.1, 0.1), 0.72, PI + K.rnd(-0.3, 0.3), o.chair || C.navy, { tip: o.tip });
}
/** Four desks back to back. 3.6 x 3.4 */
export function deskPod(B, n = 2, o = {}) {
  for (let i = 0; i < n; i++) for (const s of [0, 1]) B.at((i - (n - 1) / 2) * 1.8, 0, s ? -0.44 : 0.44, s ? PI : 0, () => desk(B, 1.8, { ...o, tip: (i + s) % 2 === 0, dual: i === 1 && !s, screen: s ? false : o.screen }));
}
export function execDesk(B, w = 2.6) {
  const K = B.K, d = 1.15, h = 0.82;
  K.wd(C.walnut); K.b(0, h - 0.08, 0, w, 0.1, d, 0.03, { skip: '' });
  for (const s of [-1, 1]) K.b(s * (w / 2 - 0.35), 0, 0, 0.6, h - 0.08, d - 0.12, 0.03, { ao: 0.3 });
  K.b(0, 0.15, d / 2 - 0.12, w - 1.2, h - 0.25, 0.06, 0.01);
  K.au(); K.q(0, h - 0.16, d / 2 - 0.05, w - 0.05, 0.04, 0.02); K.fr(0, 0.45, d / 2 - 0.085, 0.9, 0.05);
  K.m(0x2f4a40); K.top(-0.1, h + 0.025, -0.1, 0.9, 0.5);
  // laptop facing the sitter on -Z
  K.mt(); K.q(-0.1, h + 0.02, -0.15, 0.46, 0.025, 0.32); K.rbox(-0.1, h + 0.2, 0.03, 0.46, 0.32, 0.02, 0.25, 0, 0, { b: 0 });
  K.au(); K.b(0.5, h + 0.02, 0.38, 0.4, 0.08, 0.08, 0.01);
  deskLamp(K, -w / 2 + 0.3, h + 0.02, 0.2); papers(K, 0.7, h + 0.02, -0.1, 3); phone(K, -0.75, h + 0.02, -0.2);
  K.gl(C.gold); ball(K, w / 2 - 0.3, h + 0.14, 0.3, 0.11, C.gold);
  chair(B, 0, -1.0, 0.2, 0x5a3428, { high: true });
}
export function cabinet(K, w = 1, h = 1.3, col = C.mist, o = {}) {
  const d = o.d || 0.6, n = Math.max(1, Math.round(w / 0.55)), rows = Math.max(1, Math.round(h / 0.34)), cw = w / n;
  K.m(col, FX.gloss); K.b(0, 0, 0, w, h, d, 0.025, { ao: 0.3 });
  for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) {
    const x = -w / 2 + (i + 0.5) * cw, y = ((j + 0.5) * h) / rows;
    K.m(mul(col, 0.86)); K.fr(x, y, d / 2 + 0.004, cw - 0.06, h / rows - 0.05);
    K.m(C.ink); K.fr(x, y + 0.03, d / 2 + 0.008, 0.16, 0.03);
    if (HI) { K.m(C.paper); K.fr(x, y - 0.06, d / 2 + 0.008, 0.12, 0.06); }
  }
}
export function credenza(B, w = 2.4, col = C.walnut) {
  const K = B.K; K.wd(col); K.b(0, 0.1, 0, w, 0.7, 0.55, 0.03, { ao: 0.3 }); K.m(C.ink); K.q(0, 0, 0, w - 0.2, 0.1, 0.45);
  K.m(C.pearl, FX.marble); K.b(0, 0.8, 0, w + 0.04, 0.05, 0.6, 0.015);
  K.au(); const n = Math.round(w / 0.6); for (let i = 0; i < n; i++) K.fr(-w / 2 + ((i + 0.5) * w) / n, 0.6, 0.28, 0.25, 0.03);
  vase(K, -w / 2 + 0.4, 0.85, 0, [0xffffff, 0xffd860, 0xfff0c0], C.navy, 1.2);
  trophy(K, w / 2 - 0.45, 0.85, 0); papers(K, 0.1, 0.85, 0, 2);
}
export function trophy(K, x, y, z, s = 1) {
  K.m(C.ink); K.q(x, y, z, 0.18 * s, 0.08 * s, 0.18 * s);
  K.au(); K.lathe(x, y + 0.08 * s, z, [[0.06, 0], [0.02, 0.05], [0.02, 0.14], [0.1, 0.22], [0.12, 0.36], [0.1, 0.36], [0, 0.26]].map(([r, h]) => [r * s, h * s]), 10);
}
export function shelfUnit(B, w = 2, h = 2.2, o = {}) {
  const K = B.K, d = o.d || 0.5, rows = Math.max(2, Math.round(h / 0.48)), col = o.col || C.slate, rh = (h - 0.1) / rows;
  o.wood ? K.wd(col) : K.m(col, FX.metal);
  for (const s of [-1, 1]) K.b(s * (w / 2 - 0.03), 0, 0, 0.06, h, d, 0);
  K.m(mul(col, 0.7)); K.q(0, 0, o.two ? 0 : -d / 2 + 0.02, w, h, 0.04);
  for (let i = 0; i <= rows; i++) { o.wood ? K.wd(col) : K.m(col, FX.metal); K.q(0, i * rh + (i ? 0.06 : 0), 0, w, i ? 0.04 : 0.1, d); }
  for (let i = 0; i < rows; i++) for (const s of o.two ? [1, -1] : [1]) {
    const y = 0.1 + i * rh, fill = o.fill || 'binders', z = s * (o.two ? d * 0.22 : 0.02), dd = o.two ? d * 0.4 : d * 0.75;
    K.push(0, 0, 0, s > 0 ? 0 : PI); B.T.push(0, 0, 0, s > 0 ? 0 : PI);
    const fz = Math.abs(z) + dd / 2;
    if (fill === 'boxes' || (fill === 'mixed' && (i + (s > 0 ? 1 : 0)) % 2)) {
      const n = Math.floor((w - 0.1) / 0.48);
      for (let k = 0; k < n; k++) {
        if (K.R() < 0.12) continue;
        const x = -w / 2 + 0.08 + (k + 0.5) * ((w - 0.16) / n), bh = rh * K.rnd(0.6, 0.8);
        K.m(K.vary(o.box || 0xc8a070, 0.08)); K.q(x, y, Math.abs(z), 0.42, bh, dd);
        K.m(C.paper); K.fr(x, y + bh * 0.55, fz + 0.004, 0.18, 0.1);
        K.m(K.pick([C.red, C.blue, C.gold, C.teal])); K.fr(x, y + bh * 0.55 + 0.07, fz + 0.006, 0.18, 0.03);
      }
    } else if (fill === 'goods') {
      for (let x = -w / 2 + 0.2; x < w / 2 - 0.15; x += 0.26) {
        const c = K.pick(o.cols || [0x58b8e8, 0xf0f0f0, 0xf0a050, 0x70c890, 0xe87090]);
        K.gl(c); if (i % 2) K.cyl(x, y, Math.abs(z), 0.08, 0.07, rh * 0.6, 8, { b: 0 }); else K.q(x, y, Math.abs(z), 0.2, rh * K.rnd(0.45, 0.7), dd * 0.7);
      }
    } else if (fill === 'balls') {
      for (let x = -w / 2 + 0.22; x < w / 2 - 0.15; x += 0.3) ball(K, x, y + 0.12, Math.abs(z) + 0.05, 0.11, BALLS[(i + (o.v || 0)) % 5]);
    } else {
      const bh = rh * 0.78; K.m(0x6a7080); K.q(0, y, Math.abs(z), w - 0.14, bh, dd);
      B.decal(art(fill === 'mixed' ? 'binders' : fill), 0, y + bh / 2, fz + 0.005, w - 0.14, bh, 0, 1);
    }
    K.pop(); B.T.pop();
  }
}
export function copier(B) {
  const K = B.K;
  K.gl(C.pearl); K.b(0, 0, 0, 1.0, 0.95, 0.7, 0.04, { ao: 0.3 });
  K.m(C.slate); K.b(0, 0.95, -0.03, 0.96, 0.14, 0.62, 0.03); K.q(0.62, 0.6, 0, 0.3, 0.03, 0.4);
  K.m(C.grey); for (let i = 0; i < 3; i++) K.fr(0, 0.2 + i * 0.2, 0.352, 0.8, 0.02);
  K.e(0x60c0ff, 1.2); K.rbox(0.25, 1.0, 0.36, 0.3, 0.02, 0.18, 0.5, 0, 0, { b: 0 });
  papers(K, 0.62, 0.63, 0, 2);
}
export function cooler(B) {
  const K = B.K; K.gl(C.white); K.b(0, 0, 0, 0.42, 1.0, 0.42, 0.04, { ao: 0.3 });
  K.e(0x70c0f8, 0.9, FX.liquid); K.lathe(0, 1.0, 0, [[0.06, 0], [0.18, 0.1], [0.18, 0.45], [0.12, 0.5], [0, 0.5]], 12);
  K.m(C.red); K.q(-0.07, 0.75, 0.22, 0.05, 0.06, 0.05); K.m(C.blue); K.q(0.07, 0.75, 0.22, 0.05, 0.06, 0.05);
}
export function bin(K, x, z) { K.mt(C.grey); K.cyl(x, 0, z, 0.16, 0.2, 0.42, 10, { b: 0 }); K.m(C.ink); K.fdisc(x, 0.425, z, 0.16, 10); }
export function whiteboard(B, w = 2) {
  const K = B.K; K.mt(); for (const s of [-1, 1]) { K.q(s * w / 2, 0, 0, 0.05, 1.9, 0.05); K.q(s * w / 2, 0, 0, 0.06, 0.05, 0.6); }
  K.box(0, 1.4, 0, w, 1.05, 0.05, { b: 0.01 }); B.decal(art('white'), 0, 1.4, 0.03, w - 0.1, 0.95);
}
export function plant(K, x = 0, z = 0, kind = 0, s = 1.1, pot = C.white) { planter(K, x, z, s, pot, kind, kind === 1 ? 'green' : 'cool'); }
/** Long trough of greenery. */
export function trough(K, w, d = 0.6, h = 0.55, col = C.white, o = {}) {
  K.gl(col); K.b(0, 0, 0, w, h, d, 0.05, { ao: 0.3 });
  K.au(); K.q(0, h - 0.14, 0, w + 0.02, 0.04, d + 0.02);
  K.m(0x4a3a30, 0, 'soil'); K.top(0, h + 0.005, 0, w - 0.12, d - 0.12);
  const n = Math.max(1, Math.round(w / 0.55));
  for (let i = 0; i < n; i++) K.flora.clump(-w / 2 + ((i + 0.5) * w) / n, h + 0.22, 0, 0.36, o.tall ? 0.45 : 0.28, d * 0.5, { pal: o.pal || (i % 2 ? 'green' : 'cool'), size: 0.4, minY: -0.4, flowers: o.flowers, nf: 2 });
}
export function floorLamp(B, x = 0, z = 0) {
  const K = B.K; K.au(); K.cyl(x, 0, z, 0.2, 0.16, 0.05, 12); K.cyl(x, 0, z, 0.025, 0.025, 1.6, 6, { top: false });
  K.e(0xffdca8, 1.25, FX.soft); K.lathe(x, 1.45, z, [[0.28, 0, 1.1], [0.2, 0.38, 0.85], [0, 0.38]], 14);
  B.pool(x, 0.02, z, 1.6, 1.6, 0xffb060, 0.2);
}
export function lowTable(B, w = 1.4, d = 0.8, top = C.pearl) {
  const K = B.K; K.au(); for (const a of [-1, 1]) for (const b of [-1, 1]) K.q(a * (w / 2 - 0.08), 0, b * (d / 2 - 0.08), 0.05, 0.4, 0.05);
  K.m(top, FX.marble); K.block(0, 0.38, 0, w, 0.07, d, 0.12, { seg: 2 });
  K.m(C.blue); K.rbox(-w * 0.2, 0.47, 0, 0.34, 0.04, 0.26, 0, 0.3, 0, { b: 0 }); K.m(C.gold); K.rbox(-w * 0.2, 0.51, 0, 0.28, 0.04, 0.22, 0, 0.1, 0, { b: 0 });
  mug(K, w * 0.22, 0.45, 0.1); smallPlant(K, w * 0.25, 0.45, -0.18, 0.9);
}

// ---------------------------------------------------------------- meeting
export function confTable(B, len, wid = 1.5, o = {}) {
  // long axis along X
  const K = B.K, h = 0.8, top = o.top || C.walnut;
  o.gloss ? K.gl(top) : K.wd(top);
  K.block(0, h - 0.08, 0, len, 0.1, wid, o.round ?? wid * 0.45, { seg: 5, b: 0.03, back: true });
  K.au(); K.block(0, h - 0.12, 0, len - 0.04, 0.05, wid - 0.04, (o.round ?? wid * 0.45) - 0.02, { seg: 5, b: 0 });
  K.m(o.base || C.ink, FX.gloss); for (const s of len > 3 ? [-0.3, 0.3] : [0]) K.block(s * len, 0, 0, Math.min(1.2, len * 0.25), h - 0.1, wid * 0.4, 0.1, { seg: 2 });
  if (o.inlay) { K.e(o.inlay, 0.9, FX.flow); K.top(0, h + 0.025, 0, len - wid, 0.06); }
  else { K.m(mul(top, 0.6), FX.gloss); K.top(0, h + 0.024, 0, len - wid * 0.9, 0.3); }
  const n = Math.max(1, Math.floor((len - 0.6) / 1.05));
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
    const x = (i - (n - 1) / 2) * ((len - 0.8) / n);
    chair(B, x, s * (wid / 2 + 0.38), s > 0 ? PI : 0, o.chair || C.navy, { high: o.high, tip: o.tips !== false && (i * 2 + (s > 0 ? 1 : 0)) % 5 === 1 });
    if ((i + (s > 0 ? 1 : 0)) % 2) papers(K, x, h + 0.02, s * (wid / 2 - 0.3), 1);
    else { K.mt(); K.q(x, h + 0.02, s * (wid / 2 - 0.32), 0.36, 0.02, 0.25); K.rbox(x, h + 0.15, s * (wid / 2 - 0.46), 0.36, 0.24, 0.015, -s * 0.3, 0, 0, { b: 0 }); }
    if (HI && i % 2 === 0) { K.e(0xa8d8f8, 0.8, FX.soft); K.cyl(x + 0.32, h + 0.02, s * (wid / 2 - 0.4), 0.035, 0.04, 0.14, 6, { b: 0 }); }
  }
  if (o.ends !== false) for (const s of [-1, 1]) chair(B, s * (len / 2 + 0.4), 0, -s * HP, o.chair || C.navy, { high: o.high });
}
export function roundTable(B, r = 0.9, n = 4, col = C.white, seat = C.steel) {
  const K = B.K; K.mt(C.slate); K.cyl(0, 0, 0, 0.4, 0.3, 0.05, 14); K.cyl(0, 0, 0, 0.07, 0.07, 0.75, 8, { top: false });
  K.gl(col); K.cyl(0, 0.74, 0, r, r, 0.06, seg(24), { bottom: true });
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU + 0.6; chair(B, Math.sin(a) * (r + 0.3), Math.cos(a) * (r + 0.3), a + PI, seat, { tip: i === 1 }); }
  papers(K, 0.2, 0.8, 0.1, 2); mug(K, -0.3, 0.8, -0.2, C.gold);
}

// ---------------------------------------------------------------- canteen
export function cafeTable(B, col = 0xe88a4a, long) {
  const K = B.K;
  const meal = (x, z) => {
    K.gl(K.pick([0x5a8ac8, 0xe8e0d0, 0x78b890])); K.q(x, 0.79, z, 0.44, 0.025, 0.32);
    K.gl(C.white); K.cyl(x - 0.06, 0.815, z, 0.1, 0.13, 0.03, 10, { b: 0 });
    K.m(K.pick([0xe8a040, 0xc8603a, 0x80b850, 0xf0d070])); K.ball(x - 0.06, 0.85, z, 0.08, 0.04, 0.08, 6, 4);
    K.gl(K.pick([0xe85a4a, 0xf0f0f0, 0x4a90d8])); K.cyl(x + 0.14, 0.815, z - 0.05, 0.04, 0.05, 0.14, 6, { b: 0 });
  };
  if (long) {
    K.wd(C.oak); K.b(0, 0.73, 0, long, 0.06, 1.0, 0.02, { skip: '' });
    K.m(C.ink); for (const s of [-1, 1]) K.q(s * (long / 2 - 0.3), 0, 0, 0.08, 0.73, 0.8);
    const n = Math.floor(long / 0.9);
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const x = (i - (n - 1) / 2) * 0.9; cafeChair(B, x, s * 0.78, s > 0 ? PI : 0, col, i === 1 && s > 0); if ((i + s) % 2) meal(x, s * 0.25); }
    smallPlant(K, 0, 0.79, 0);
    return;
  }
  K.mt(); K.cyl(0, 0, 0, 0.32, 0.25, 0.04, 12); K.cyl(0, 0, 0, 0.05, 0.05, 0.75, 6, { top: false });
  K.gl(C.white); K.cyl(0, 0.74, 0, 0.65, 0.65, 0.05, seg(20), { bottom: true });
  meal(0.05, 0.3); meal(-0.1, -0.3);
  for (let i = 0; i < 4; i++) { const a = i * HP + 0.4; cafeChair(B, Math.sin(a) * 0.92, Math.cos(a) * 0.92, a + PI, col, i === 2); }
}
export function servery(B, w = 5) {
  const K = B.K, d = 0.9;
  K.wd(C.oak); K.b(0, 0, 0, w, 0.92, d, 0.03, { ao: 0.3 });
  K.m(0xd8783a, FX.slat); K.fr(0, 0.48, d / 2 + 0.005, w - 0.2, 0.7);
  K.mt(0xd0d8e0); K.b(0, 0.92, 0, w + 0.06, 0.06, d + 0.1, 0.02);
  K.xc(0, 0.85, d / 2 + 0.25, 0.025, w - 0.2, 6);
  const n = Math.floor((w - 1.2) / 0.6);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + 0.5 + i * 0.6;
    K.mt(C.grey); K.q(x, 0.98, -0.05, 0.52, 0.05, 0.5);
    K.m([0xe8a040, 0x78b850, 0xd85a40, 0xf4ecd8, 0xa8683a, 0xf0d050][i % 6]); K.puff(x, 1.04, -0.05, 0.44, 0.1, 0.42, 0.5, 8);
  }
  K.mt(); for (const s of [-1, 1]) K.q(s * (w / 2 - 0.7) - 0.3, 0.98, 0.25, 0.03, 0.45, 0.03);
  B.glass([[-w / 2 + 0.2, 1.43, -0.3], [w / 2 - 1, 1.43, -0.3], [w / 2 - 1, 1.3, 0.35], [-w / 2 + 0.2, 1.3, 0.35]]);
  // till and stacked trays
  K.m(C.ink); K.b(w / 2 - 0.45, 0.98, 0, 0.4, 0.15, 0.35, 0.02); B.tilt(art('pc1'), w / 2 - 0.45, 1.28, 0.02, 0.36, 0.24, 0.5);
  K.m(C.ink); K.rbox(w / 2 - 0.45, 1.27, 0, 0.4, 0.28, 0.03, -0.5, 0, 0, { b: 0 });
}
export function kitchen(B, w = 4) {
  const K = B.K;
  K.mt(0xc0c8d4); K.b(0, 0, 0, w, 0.92, 0.75, 0.03, { ao: 0.3 });
  K.m(C.ink); K.top(-w / 4, 0.925, 0, 1.4, 0.6);
  for (let i = 0; i < 3; i++) { K.mt(i === 1 ? 0xd08850 : C.chrome); const x = -w / 4 - 0.45 + i * 0.45; K.cyl(x, 0.93, (i % 2) * 0.2 - 0.1, 0.17, 0.17, 0.18 + i * 0.06, 12); }
  K.m(C.slate); for (let i = 0; i < Math.floor(w / 0.8); i++) K.fr(-w / 2 + 0.4 + i * 0.8, 0.45, 0.378, 0.7, 0.6);
  // espresso machine
  K.gl(0xc84a3a); K.b(w / 4, 0.92, -0.1, 0.8, 0.5, 0.45, 0.05); K.mt(); K.q(w / 4, 1.42, -0.1, 0.7, 0.04, 0.4);
  for (let i = 0; i < 4; i++) mug(K, w / 4 - 0.25 + i * 0.16, 1.46, -0.1);
  K.gl(C.white); for (let i = 0; i < 5; i++) K.cyl(w / 2 - 0.35, 0.92 + i * 0.035, 0.1, 0.14, 0.16, 0.03, 10, { b: 0 });
}
export function vending(B, col = 0xd84a40) {
  const K = B.K; K.gl(col); K.b(0, 0, 0, 1.1, 2.0, 0.8, 0.05, { ao: 0.3 });
  B.decal(art('vend'), -0.12, 1.2, 0.405, 0.72, 1.25, 1, 1.1);
  K.m(C.ink); K.fr(0.4, 1.2, 0.405, 0.16, 0.5); K.fr(-0.1, 0.3, 0.405, 0.7, 0.22);
  K.e(0x80ffb0, 1.5); K.fr(0.4, 1.35, 0.41, 0.1, 0.08);
  B.pool(0, 0.02, 0.9, 0.9, 0.7, 0xa0d0ff, 0.18);
}
export function fridge(B) {
  const K = B.K; K.mt(0xc8d0dc); K.b(0, 0, 0, 1.3, 2.1, 0.8, 0.04, { ao: 0.3 });
  for (const s of [-1, 1]) { B.decal(art('vend'), s * 0.31, 1.1, 0.405, 0.54, 1.6, 1, 1.0); }
  K.m(C.ink); K.q(0, 0.25, 0.41, 0.05, 1.7, 0.03);
}

// ---------------------------------------------------------------- security and tech
export function consoleDesk(B, w = 3, o = {}) {
  const K = B.K, pics = o.pics || ['cctv', 'servers', 'pc0'];
  K.gl(o.col || C.slate); K.b(0, 0, 0, w, 0.75, 0.8, 0.04, { ao: 0.3 });
  K.m(C.ink); K.b(0, 0.75, 0.05, w + 0.05, 0.06, 0.95, 0.02);
  K.acc(1.3); K.fr(0, 0.6, 0.405, w - 0.2, 0.05);
  const n = Math.max(1, Math.round(w / 1.0));
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + ((i + 0.5) * w) / n, sw = w / n - 0.1;
    K.m(C.ink); K.q(x, 0.8, -0.25, 0.08, 0.3, 0.08); K.rbox(x, 1.3, -0.22, sw, 0.6, 0.06, -0.2, 0, 0, { b: 0.01 });
    B.tilt(art(pics[i % pics.length]), x, 1.306, -0.185, sw - 0.08, 0.52, 0.2, o.mode ?? 4, 1.1);
    K.m(C.deep); K.rbox(x, 0.83, 0.2, sw * 0.8, 0.04, 0.3, 0.15, 0, 0, { b: 0 });
    for (let k = 0; k < (HI ? 5 : 2); k++) { K.led([0x50ff90, 0x50c8ff, 0xffb040][k % 3], 1.4); K.top(x - sw * 0.3 + k * sw * 0.14, 0.862, 0.2 + (k % 2) * 0.06, 0.07, 0.05); }
  }
  if (o.seats !== false) for (let i = 0; i < Math.max(1, n - 1); i++) chair(B, (i - (Math.max(1, n - 1) - 1) / 2) * 1.3, 0.95, PI + (i ? 0.3 : -0.2), C.ink, { tip: i === 1 });
}
export function rack(B, n = 3, o = {}) {
  const K = B.K, w = 0.8, h = o.h || 2.2, d = 1.0, W = n * w;
  K.m(0x2c3446, FX.metal); K.b(0, 0, 0, W, h, d, 0.03, { ao: 0.3 });
  K.m(C.slate); K.q(0, h, 0, W - 0.1, 0.06, 0.5);
  for (let i = 0; i < n; i++) {
    const x = -W / 2 + (i + 0.5) * w;
    for (const s of o.two ? [1, -1] : [1]) {
      B.at(x, 0, 0, s > 0 ? 0 : PI, () => {
        B.decal(art('rack'), 0, h / 2 + 0.02, d / 2 + 0.005, w - 0.1, h - 0.2, 1, 0.9);
        for (let k = 0; k < (HI ? 6 : 3); k++) { K.led(k % 4 === 3 ? 0xffb040 : k % 2 ? 0x50ffa0 : 0x50c8ff, 1.8); K.fr(-0.25 + (k % 3) * 0.12, 0.35 + ((k * 0.37 + i * 0.21) % (h - 0.6)), d / 2 + 0.012, 0.07, 0.04); }
        K.e(o.glow || 0x40b8ff, 1.1, FX.flow); K.fr(w / 2 - 0.03, h / 2, d / 2 + 0.012, 0.03, h - 0.2);
      });
    }
  }
  B.pool(0, 0.02, d / 2 + 0.6, W * 0.6, 0.9, o.glow || 0x40a0ff, 0.22);
}
export function lockers(K, n = 4, col = 0x5a7aa8) {
  const w = n * 0.5;
  K.m(col, FX.metal); K.b(0, 0, 0, w, 2.0, 0.55, 0.02, { ao: 0.3 });
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + 0.25 + i * 0.5;
    K.m(mul(col, 1.2)); K.fr(x, 1.02, 0.28, 0.44, 1.86);
    K.m(C.ink); for (let k = 0; k < 3; k++) K.fr(x, 1.7 + k * 0.06, 0.284, 0.26, 0.025); K.fr(x + 0.14, 1.0, 0.284, 0.04, 0.16);
  }
}
export function crate(K, x, y, z, s = 0.9, col = 0x7a8aa0, ry = 0) {
  K.push(x, y, z, ry);
  K.m(col, FX.metal); K.b(0, 0, 0, s, s * 0.8, s, 0.04, { ao: 0.3 });
  K.m(mul(col, 0.65)); for (const e of [-1, 1]) K.q(e * s * 0.3, 0, 0, s * 0.1, s * 0.82, s * 1.03);
  K.m(C.gold); K.fr(0, s * 0.45, s * 0.505, s * 0.3, s * 0.14);
  K.pop();
}
export function cardboard(K, x, y, z, s = 0.6, ry = 0) {
  K.push(x, y, z, ry); K.m(K.vary(0xc89c68, 0.08)); K.b(0, 0, 0, s, s * 0.75, s * 0.8, 0.015, { ao: 0.25 });
  K.m(0xe0c8a0); K.top(0, s * 0.75 + 0.004, 0, s, 0.1); K.m(C.paper); K.fr(s * 0.15, s * 0.4, s * 0.4 + 0.004, s * 0.35, s * 0.22); K.pop();
}
export function crateStack(K, col) {
  crate(K, -0.5, 0, 0, 0.95, col, 0.05); crate(K, 0.52, 0, 0.05, 0.9, col, -0.08); crate(K, -0.4, 0.76, 0, 0.75, mul(col || 0x7a8aa0, 1.15), 0.3);
}
export function kiosk(B, pic = 'pc3', col = C.white) {
  const K = B.K; K.gl(col); K.b(0, 0, 0, 0.6, 1.0, 0.4, 0.06, { ao: 0.3 });
  K.m(C.ink); K.rbox(0, 1.2, 0.02, 0.8, 0.56, 0.07, -0.6, 0, 0, { b: 0.02 });
  B.tilt(art(pic), 0, 1.222, 0.052, 0.72, 0.48, 0.6, 3, 1.1);
  K.acc(1.3); K.fr(0, 0.5, 0.205, 0.4, 0.05);
}

// ---------------------------------------------------------------- lab
export function flask(K, x, y, z, col, s = 1) {
  K.e(col, 1.1, FX.liquid); K.lathe(x, y, z, [[0.09 * s, 0], [0.1 * s, 0.03 * s], [0.05 * s, 0.13 * s], [0, 0.13 * s]], 8);
  K.e(0xd8f0ff, 0.8, FX.soft); K.cyl(x, y + 0.12 * s, z, 0.03 * s, 0.03 * s, 0.12 * s, 6, { b: 0 });
}
export function beakers(K, x, y, z) {
  const cols = [0x50f0b0, 0xff70b0, 0x60b0ff, 0xffc040, 0xb080ff];
  K.m(C.mist); K.q(x, y + 0.1, z, 0.5, 0.03, 0.12);
  for (let i = 0; i < 5; i++) { K.e(cols[i], 1.2); K.cyl(x - 0.2 + i * 0.1, y, z, 0.025, 0.025, 0.24, 6, { b: 0 }); }
}
export function microscope(K, x, y, z) {
  K.gl(C.white); K.q(x, y, z, 0.2, 0.05, 0.26); K.rbox(x, y + 0.2, z - 0.08, 0.07, 0.32, 0.08, 0.3, 0, 0, { b: 0.01 });
  K.m(C.ink); K.rod([x, y + 0.22, z + 0.04], [x, y + 0.44, z - 0.06], 0.04, 0.035, 8); K.q(x, y + 0.15, z + 0.03, 0.16, 0.02, 0.14);
}
export function labBench(B, w = 3.2, o = {}) {
  const K = B.K, d = o.island ? 1.5 : 0.9, h = 0.92;
  K.gl(C.white); K.b(0, 0, 0, w, h - 0.06, d - 0.08, 0.03, { ao: 0.3 });
  K.gl(0x4a6a8a); K.b(0, h - 0.06, 0, w + 0.06, 0.07, d, 0.02);
  const n = Math.round(w / 0.8);
  for (const s of o.island ? [1, -1] : [1]) B.at(0, 0, 0, s > 0 ? 0 : PI, () => {
    for (let i = 0; i < n; i++) { const x = -w / 2 + ((i + 0.5) * w) / n; K.m(C.teal); K.fr(x, 0.72, d / 2 - 0.035, w / n - 0.08, 0.12); K.m(C.grey); K.fr(x, 0.5, d / 2 - 0.035, 0.2, 0.03); }
    const z = o.island ? 0.4 : 0.05;
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + ((i + 0.5) * w) / n, k = (i + (o.v || 0) + (s > 0 ? 0 : 2)) % 4;
      if (k === 0) microscope(K, x, h, z);
      else if (k === 1) { flask(K, x - 0.15, h, z, 0x50f0b0, 1.3); flask(K, x + 0.15, h, z + 0.1, 0xff70b0, 1); }
      else if (k === 2) beakers(K, x, h, z);
      else { // prototype ball on a scanner
        K.mt(); K.cyl(x, h, z, 0.2, 0.16, 0.08, 12); ball(K, x, h + 0.22, z, 0.13, BALLS[(i + (o.v || 0)) % 5], 0.4);
        B.fxTube(1, x, h + 0.08, z, 0.17, 0.2, 0.5, 0x50e0ff, 0.5, 10);
      }
    }
  });
  if (o.island) {
    K.mt(); for (const s of [-1, 1]) K.q(s * (w / 2 - 0.2), h, 0, 0.05, 0.6, 0.05);
    K.gl(C.white); K.q(0, h + 0.5, 0, w - 0.3, 0.04, 0.3);
    for (let i = 0; i < n * 2; i++) { K.e([0x60c0ff, 0x70f0b0, 0xffc050][i % 3], 0.9, FX.soft); K.cyl(-w / 2 + 0.45 + i * ((w - 0.9) / (n * 2 - 1)), h + 0.54, 0, 0.06, 0.06, 0.18, 6, { b: 0 }); }
    for (const s of [-1, 1]) stool(K, s * w * 0.25, d / 2 + 0.4, C.teal, 0.6);
  } else {
    K.gl(0xbfe0e4); K.q(0, h, -d / 2 + 0.04, w, 0.7, 0.06);
    K.gl(C.white); K.b(0, h + 0.5, -d / 2 + 0.14, w, 0.05, 0.26, 0.01, { skip: '' });
    for (let i = 0; i < n * 2; i++) { K.e([0x60c0ff, 0xff80b0, 0x70f0b0][i % 3], 0.95, FX.soft); K.cyl(-w / 2 + 0.3 + i * ((w - 0.6) / (n * 2 - 1)), h + 0.55, -d / 2 + 0.15, 0.06, 0.06, 0.2, 6, { b: 0 }); }
  }
}
/** Tall specimen tank. */
export function tank(B, col = 0x40e0c0, r = 0.6, h = 2.0, inner = 0) {
  const K = B.K, n = seg(20, 12);
  K.gl(C.white); K.lathe(0, 0, 0, [[r + 0.15, 0, 0.7], [r + 0.15, 0.3], [r + 0.05, 0.45], [0, 0.45]], n);
  K.gl(C.slate); K.lathe(0, 0.45 + h, 0, [[r - 0.05, 0], [r + 0.08, 0], [r + 0.1, 0.16], [r * 0.7, 0.26], [r * 0.45, 0.26]], n);
  K.e(col, 1.5, FX.breathe); K.fdisc(0, 0.45 + h + 0.25, 0, r * 0.47, n);
  K.au(); K.cyl(0, 0.28, 0, r + 0.16, r + 0.16, 0.05, n, { top: false });
  K.e(col, 1.6); K.fdisc(0, 0.46, 0, r * 0.9, n); K.cyl(0, 0.12, 0, r + 0.155, r + 0.155, 0.06, n, { top: false });
  K.mt(C.slate); for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; K.cyl(Math.cos(a) * (r + 0.06), 0.4, Math.sin(a) * (r + 0.06), 0.035, 0.035, h + 0.1, 5, { top: false }); }
  const cy = 0.45 + h / 2;
  if (inner === 0) ball(K, 0, cy, 0, r * 0.42, 0x8a48c8, 0.3);
  else if (inner === 1) { gem(K, 0, cy - 0.4, 0, r * 0.3, 0.9, col, 0, 0.2, 1.3); gem(K, 0.15, cy - 0.3, 0.1, r * 0.18, 0.55, col, 0.3, -0.5, 1.2); }
  else { K.e(0xfff0d0, 1.0, FX.soft); K.ball(0, cy, 0, r * 0.36, r * 0.46, r * 0.36, 12, 8); K.m(col); for (let i = 0; i < 5; i++) K.ball(Math.cos(i * 1.3) * r * 0.3, cy + (i % 2 ? 0.1 : -0.08), Math.sin(i * 1.3) * r * 0.3, 0.07, 0.07, 0.07, 6, 4); }
  B.fxTube(1, 0, 0.46, 0, r * 0.95, r * 0.95, h, col, 0.55, 16, inner * 0.3);
  B.glassCyl(0, 0.45, 0, r, h, mix(col, 0xffffff, 0.5), n);
  B.motes(0, 0.5, 0, r * 0.7, h - 0.1, 8, col, 0.05);
  B.pool(0, 0.02, 0, r * 3, r * 3, col, 0.3);
  B.light(...wp(B, 0, 1.5, 0.8), 5, col, 0.45);
}
export const wp = (B, x, y, z) => { const v = B.K.world(x, y, z); return [v.x, v.y, v.z]; };

export function fumeHood(B) {
  const K = B.K; K.gl(C.white); K.b(0, 0, 0, 1.8, 0.9, 0.9, 0.03, { ao: 0.3 });
  K.b(0, 1.7, 0, 1.8, 0.6, 0.9, 0.04, { skip: '' }); for (const s of [-1, 1]) K.q(s * 0.86, 0.9, 0, 0.08, 0.8, 0.9);
  K.e(0xc8f0ff, 0.8, FX.soft); K.fr(0, 1.3, -0.4, 1.64, 0.8);
  K.mt(); K.cyl(0, 2.3, -0.1, 0.22, 0.22, 0.5, 10);
  flask(K, -0.4, 0.9, 0, 0xb080ff, 1.6); flask(K, 0.1, 0.9, -0.1, 0xffc040, 1.3); beakers(K, 0.45, 0.9, 0.15);
  B.glass([[-0.82, 1.15, 0.44], [0.82, 1.15, 0.44], [0.82, 1.7, 0.44], [-0.82, 1.7, 0.44]]);
  K.m(0xf0b830, FX.hazard); K.fr(0, 1.8, 0.455, 1.7, 0.1);
}
/** Robotic assembly cell. */
export function robotArm(B) {
  const K = B.K;
  K.m(C.slate, FX.metal); K.cyl(0, 0, 0, 1.1, 1.05, 0.2, 8);
  K.m(0xf0b830, FX.hazard); K.cyl(0, 0.02, 0, 1.13, 1.12, 0.1, 8, { top: false });
  K.gl(C.white); K.cyl(-0.4, 0.2, -0.2, 0.3, 0.25, 0.5, 12);
  K.gl(0xf0a030); K.ball(-0.4, 0.8, -0.2, 0.24, 0.24, 0.24, 10, 8);
  K.beam([-0.4, 0.8, -0.2], [-0.5, 1.9, -0.3], 0.24, 0.24); K.beam([-0.5, 1.9, -0.3], [0.4, 1.6, 0.2], 0.18, 0.18);
  K.m(C.ink); K.ball(-0.5, 1.9, -0.3, 0.18, 0.18, 0.18, 8, 6); K.ball(0.4, 1.6, 0.2, 0.13, 0.13, 0.13, 8, 6); K.cyl(0.4, 1.25, 0.2, 0.03, 0.08, 0.3, 8);
  K.gl(C.white); K.cyl(0.4, 0.2, 0.2, 0.25, 0.22, 0.6, 12); ball(K, 0.4, 0.98, 0.2, 0.17, 0x3a78d8);
  K.e(0x60e0ff, 2); K.ball(0.4, 1.22, 0.2, 0.05, 0.05, 0.05, 6, 4);
  B.motes(0.4, 1.0, 0.2, 0.15, 0.4, 6, 0x80e0ff, 0.04, 2);
}

// ---------------------------------------------------------------- display
export function vitrine(B, w = 1.2, d = 1.0, fill, o = {}) {
  const K = B.K, ph = o.ph ?? 0.95, gh = o.gh ?? 0.8;
  K.gl(o.col || C.white); K.b(0, 0, 0, w, ph, d, 0.03, { ao: 0.3 });
  K.m(C.navy); K.q(0, 0, 0, w + 0.03, 0.12, d + 0.03);
  K.au(); K.q(0, ph - 0.06, 0, w + 0.04, 0.07, d + 0.04); K.fr(0, ph * 0.55, d / 2 + 0.005, Math.min(0.5, w * 0.5), 0.14);
  K.cl(o.cloth || C.navy); K.top(0, ph + 0.015, 0, w - 0.1, d - 0.1);
  K.au(); for (const a of [-1, 1]) for (const b of [-1, 1]) K.q(a * (w / 2 - 0.03), ph, b * (d / 2 - 0.03), 0.03, gh, 0.03);
  for (const s of [-1, 1]) { K.q(0, ph + gh, s * (d / 2 - 0.03), w, 0.04, 0.04); K.q(s * (w / 2 - 0.03), ph + gh, 0, 0.04, 0.04, d); }
  B.glassBox(0, ph, 0, w - 0.06, gh, d - 0.06);
  K.push(0, ph + 0.02, 0); fill?.(K); K.pop();
  B.pool(0, ph + 0.03, 0, w * 0.55, d * 0.55, o.glow || 0xffe0b0, 0.3);
}
export function exhibit(i) {
  return [
    (K) => { K.au(); K.cyl(0, 0, 0, 0.2, 0.15, 0.12, 12); ball(K, 0, 0.36, 0, 0.24, 0xe8483c); },
    (K) => { // Silph Scope
      K.mt(C.ink); K.cyl(0, 0, 0, 0.04, 0.04, 0.3, 6); K.gl(0xe8e8f0); K.puff(0, 0.42, 0, 0.62, 0.26, 0.3, 0.5, 12);
      for (const s of [-1, 1]) { K.m(C.ink); K.zc(s * 0.15, 0.42, 0.1, 0.11, 0.1); K.e(0xff4060, 1.6); K.zc(s * 0.15, 0.42, 0.2, 0.08, 0.01); }
    },
    (K) => { for (let k = 0; k < 3; k++) { K.au(); K.cyl((k - 1) * 0.36, 0, 0, 0.12, 0.1, 0.1 + (k % 2) * 0.15, 10); ball(K, (k - 1) * 0.36, 0.24 + (k % 2) * 0.15, 0, 0.14, BALLS[k + 1]); } },
    (K) => { gem(K, 0, 0, 0, 0.14, 0.6, 0x60c8ff, 0, 0, 1.2); gem(K, 0.18, 0, 0.05, 0.09, 0.38, 0x80e0ff, 0, -0.4, 1.2); gem(K, -0.17, 0, 0, 0.1, 0.42, 0xa0a0ff, 0.1, 0.4, 1.2); },
    (K) => trophy(K, 0, 0, 0, 1.6),
    (K) => { K.au(); K.cyl(0, 0, 0, 0.2, 0.15, 0.12, 12); ball(K, 0, 0.36, 0, 0.24, 0x8a48c8); K.gl(0xff70b0); for (const s of [-1, 1]) K.ball(s * 0.15, 0.5, 0.05, 0.07, 0.06, 0.07, 8, 6); },
  ][i % 6];
}
/** Abstract corporate sculpture. */
export function sculpture(B, s = 1) {
  const K = B.K; K.m(C.navy, FX.marble); K.b(0, 0, 0, 1.1 * s, 0.7, 1.1 * s, 0.04, { ao: 0.3 });
  K.au(); K.q(0, 0.7, 0, 1.14 * s, 0.05, 1.14 * s);
  K.push(0, 0.75, 0, 0.5, 0, 0, s);
  K.au(); K.torus(0, 0.85, 0, 0.6, 0.07, seg(28, 16), 8);
  K.push(0, 0.85, 0, 1.2, 0.3); K.mt(0xd8e0ea); K.torus(0, 0, 0, 0.42, 0.05, seg(24, 14), 6); K.pop();
  K.gl(C.blue); K.ball(0, 0.85, 0, 0.2, 0.2, 0.2, 14, 10); K.au(); K.cyl(0, 0, 0, 0.12, 0.05, 0.28, 10);
  K.pop();
}
export function stanchions(K, pts, col = 0x2a4a8a) {
  pts.forEach(([x, z], i) => {
    K.au(); K.lathe(x, 0, z, [[0.16, 0], [0.15, 0.04], [0.04, 0.1], [0.03, 0.9], [0.06, 0.95], [0, 1.0]], 8);
    if (i < pts.length - 1) { K.cl(col); K.tube(sag([x, 0.88, z], [pts[i + 1][0], 0.88, pts[i + 1][1]], 0.2, 8), 0.035, 5); }
  });
}

// ---------------------------------------------------------------- vault
export function goldStack(K, x, y, z, n = 3) {
  K.au(0xf0c040);
  for (let l = 0; l < n; l++) for (let i = 0; i < n - l; i++) for (let j = 0; j < 2; j++) K.box(x + (i - (n - l - 1) / 2) * 0.2, y + 0.06 + l * 0.12, z + (j - 0.5) * 0.4, 0.18, 0.12, 0.36, { b: 0.03 });
}
export function pallet(K, kind = 0) {
  K.wd(0xa88058); for (let i = 0; i < 5; i++) K.q(0, 0.1, -0.5 + i * 0.25, 1.5, 0.04, 0.18); for (const s of [-1, 0, 1]) K.q(s * 0.65, 0, 0, 0.12, 0.1, 1.2);
  if (kind === 0) { goldStack(K, -0.35, 0.14, 0, 3); goldStack(K, 0.38, 0.14, 0, 2); }
  else if (kind === 1) for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) for (let l = 0; l < 3 - (i % 2); l++) { K.m(0x78b888); K.q(-0.5 + i * 0.34, 0.14 + l * 0.16, -0.36 + j * 0.36, 0.3, 0.15, 0.32); K.m(0xf0e8c0); K.q(-0.5 + i * 0.34, 0.14 + l * 0.16, -0.36 + j * 0.36, 0.08, 0.155, 0.325); }
  else { crate(K, -0.35, 0.14, 0, 0.7, 0x4a6a9a); crate(K, 0.38, 0.14, 0.1, 0.65, 0xc8a048, 0.2); crate(K, -0.3, 0.7, 0, 0.55, 0x4a6a9a, 0.4); }
}
export function safe(K, s = 1.2) {
  K.m(0x3e4a60, FX.metal); K.b(0, 0, 0, s, s * 1.2, s * 0.8, 0.06, { ao: 0.3 });
  K.mt(0x8090a8); K.box(0, s * 0.6, s * 0.4, s * 0.8, s * 0.95, 0.06, { b: 0.02 });
  K.au(); K.zc(0, s * 0.65, s * 0.42, s * 0.16, 0.06, 16);
  for (let i = 0; i < 3; i++) K.rbox(0, s * 0.65, s * 0.42 + 0.08, s * 0.5, 0.04, 0.04, 0, 0, i * 1.047, { b: 0 });
}
export function depositWall(B, w = 3, h = 2.2) {
  const K = B.K; K.mt(0x707c90); K.b(0, 0, 0, w, h, 0.5, 0.03, { ao: 0.3 });
  const n = Math.max(1, Math.round(w / 1.5));
  for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) B.decal(art('deposit'), -w / 2 + ((i + 0.5) * w) / n, 0.1 + ((j + 0.5) * (h - 0.2)) / 2, 0.255, w / n - 0.06, (h - 0.2) / 2 - 0.04);
}
/** Round vault door on a wall at z = 0. */
export function vaultDoor(B, x, y, r = 1.5) {
  const K = B.K, n = seg(36, 20);
  K.mt(0x6a768c); K.disc(x, y, 0, r + 0.35, 0.25, 8, { b: 0.08 });
  K.mt(0xa8b4c4); K.disc(x, y, 0.2, r, 0.3, n, { b: 0.1 });
  K.mt(0x8490a4); K.disc(x, y, 0.48, r * 0.72, 0.08, n);
  K.au(); K.torus(x, y, 0.52, r * 0.86, 0.05, n, 6); K.torus(x, y, 0.72, r * 0.36, 0.06, 20, 6);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; K.rod([x, y, 0.72], [x + Math.cos(a) * r * 0.48, y + Math.sin(a) * r * 0.48, 0.72], 0.04, 0.04, 6); K.ball(x + Math.cos(a) * r * 0.48, y + Math.sin(a) * r * 0.48, 0.72, 0.07); }
  K.zc(x, y, 0.5, r * 0.12, 0.26, 12);
  K.mt(0xd0d8e4); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; K.zc(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, 0.55, 0.06, 0.05, 6); }
  K.mt(0x5a6478); for (const s of [-1, 1]) K.box(x - r - 0.1, y + s * r * 0.5, 0.4, 0.6, 0.3, 0.4);
}

// ---------------------------------------------------------------- care
export function petBed(K, x, z, col = 0xf08aa0, r = 0.6) {
  K.cl(col); K.lathe(x, 0, z, [[r * 0.9, 0, 0.7], [r, 0.15], [r * 0.95, 0.32], [r * 0.75, 0.34], [r * 0.65, 0.14]], seg(18, 12), { crease: 0 });
  K.cl(0xfff4e4); K.lathe(x, 0.12, z, [[r * 0.7, 0], [r * 0.4, 0.06], [0, 0.07]], 14);
}
export function bowl(K, x, z, col = 0x4a90d8) { K.gl(col); K.lathe(x, 0, z, [[0.2, 0], [0.16, 0.12], [0.13, 0.12]], 12); K.m(0x9a6a40); K.fdisc(x, 0.1, z, 0.14, 10); }
export function healMachine(B) {
  const K = B.K; K.gl(C.white); K.block(0, 0, 0, 1.6, 0.95, 0.9, 0.2, { seg: 3 });
  K.gl(0xf07a8a); K.block(0, 0.55, 0, 1.63, 0.14, 0.93, 0.2, { seg: 3, b: 0 });
  K.m(C.slate); K.top(0, 0.955, 0.08, 1.2, 0.55);
  for (let i = 0; i < 6; i++) ball(K, -0.38 + (i % 3) * 0.38, 1.07, -0.06 + ((i / 3) | 0) * 0.28, 0.11);
  K.gl(C.white); K.b(0, 0.95, -0.36, 1.3, 0.8, 0.14, 0.05);
  B.decal(art('care'), 0, 1.38, -0.285, 1.1, 0.6, 3, 1.1);
  B.pool(0, 1.0, 0.1, 0.8, 0.5, 0xff90b0, 0.35);
}
export function incubator(B, col = 0x70c890) {
  const K = B.K; K.gl(C.white); K.cyl(0, 0, 0, 0.4, 0.36, 0.8, 14, { k0: 0.7 });
  K.cl(0xffe8c0); K.cyl(0, 0.8, 0, 0.32, 0.3, 0.08, 12);
  K.gl(0xfff6e0); K.ball(0, 1.1, 0, 0.18, 0.24, 0.18, 12, 8); K.m(col); for (let i = 0; i < 4; i++) K.ball(Math.cos(i * 1.7) * 0.15, 1.05 + (i % 2) * 0.12, Math.sin(i * 1.7) * 0.15, 0.06, 0.06, 0.06, 6, 4);
  B.G.c = [0.8, 0.95, 1]; B.G.lathe(0, 0.8, 0, [[0.36, 0], [0.36, 0.4], [0.25, 0.62], [0, 0.7]], 14);
  B.fxFlat(8, 0, 0.9, 0, 0.4, 0.4, 0xffc080, 0.6);
}

// ---------------------------------------------------------------- lounge extras
export function bar(B, w = 4) {
  const K = B.K;
  K.wd(C.walnut); K.block(0, 0, 0, w, 1.05, 0.8, 0.3, { seg: 3 });
  K.m(C.navy, FX.slat); K.fr(0, 0.55, 0.405, w - 0.6, 0.8);
  K.m(0xf0ece4, FX.marble); K.block(0, 1.05, 0.05, w + 0.15, 0.08, 1.0, 0.35, { seg: 3 });
  K.au(); K.xc(0, 0.25, 0.52, 0.03, w - 0.5, 6);
  K.e(0xffc878, 1.2); K.fr(0, 1.0, 0.41, w - 0.6, 0.04);
  const n = Math.floor(w / 1.1);
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 1.1; stool(K, x, 0.95, C.navy, 0.72);
    if (i % 2 === 0) { K.e(0xffb050, 1.0, FX.soft); K.cyl(x, 1.13, 0.15, 0.04, 0.06, 0.14, 8, { b: 0 }); }
  }
  for (let i = 0; i < 4; i++) { K.gl([0x3a8a5a, 0xc87a30, 0x5a8ad8, 0xd85a6a][i]); K.lathe(-w / 2 + 0.5 + i * 0.2, 1.13, -0.2, [[0.07, 0], [0.07, 0.22], [0.025, 0.3], [0.025, 0.38], [0, 0.38]], 8); }
}
export function piano(B) {
  const K = B.K, pts = [[-0.8, 0.6], [0.8, 0.6], [0.8, 0.1], [0.5, -0.4], [0.1, -0.8], [-0.1, -1.3], [-0.5, -1.45], [-0.8, -1.2]];
  K.push(0, 0, 0.4);
  K.gl(0x1c1e28); K.slab(pts, 0.7, 1.02, { b: 0.03, back: true });
  for (const [x, z] of [[-0.65, 0.45], [0.65, 0.45], [-0.5, -1.2]]) K.cyl(x, 0, z, 0.05, 0.08, 0.7, 8);
  K.au(); K.slab(pts.map(([x, z]) => [x * 0.85 - 0.03, z * 0.85]), 1.02, 1.03, { b: 0 });
  K.push(-0.8, 1.03, 0, 0, 0, 0.5); K.gl(0x1c1e28); K.slab(pts.map(([x, z]) => [x + 0.8, z]), 0, 0.04, { b: 0.01, back: true }); K.pop();
  K.au(); K.rod([0.5, 1.0, 0.2], [0.42, 1.72, 0.2], 0.015, 0.015, 4);
  K.gl(0x1c1e28); K.box(0, 0.72, 0.75, 1.6, 0.1, 0.34); K.m(0xffffff); K.top(0, 0.775, 0.76, 1.44, 0.26);
  K.m(0x111111); for (let i = 0; i < 17; i++) if (i % 7 !== 2 && i % 7 !== 6) K.top(-0.66 + i * 0.082, 0.78, 0.71, 0.045, 0.15);
  K.cl(0x1c1e28); K.b(0, 0.42, 1.3, 0.9, 0.1, 0.4, 0.03); for (const s of [-1, 1]) K.q(s * 0.38, 0, 1.3, 0.06, 0.42, 0.34);
  K.pop();
}
export function globe(K) {
  K.wd(C.walnut); K.lathe(0, 0, 0, [[0.3, 0], [0.25, 0.06], [0.05, 0.15], [0.05, 0.7], [0.1, 0.75]], 10);
  K.au(); K.ring(0, 1.05, 0, 0.42, 0.03, 20, 5);
  K.gl(0x3a78c0); K.ball(0, 1.05, 0, 0.34, 0.34, 0.34, 16, 12);
  K.m(0x78b868); for (const [a, b, s] of [[0.3, 0.4, 0.16], [1.6, 0.1, 0.18], [2.6, -0.3, 0.13], [4, 0.5, 0.17], [5.2, -0.2, 0.14]]) K.ball(Math.cos(a) * Math.cos(b) * 0.27, 1.05 + Math.sin(b) * 0.27, Math.sin(a) * Math.cos(b) * 0.27, s, s, s, 8, 6);
}
export function aquarium(B, w = 2.4) {
  const K = B.K, d = 0.7;
  K.wd(C.walnut); K.b(0, 0, 0, w, 0.8, d, 0.03, { ao: 0.3 });
  K.e(0x2a80c8, 0.8, FX.liquid); K.q(0, 0.8, -d / 2 + 0.05, w - 0.1, 1.0, 0.05);
  K.m(0xe8d8a8); K.q(0, 0.8, 0, w - 0.1, 0.1, d - 0.1);
  for (let i = 0; i < 6; i++) fish(K, -w / 2 + 0.3 + (i * (w - 0.6)) / 5, 1.15 + ((i * 0.37) % 0.45), ((i % 3) - 1) * 0.15, [0xff8a30, 0xffd040, 0x60e0ff][i % 3], i % 2 ? 0 : PI);
  for (let i = 0; i < 5; i++) { K.m(0x40a868, FX.leaf); K.cyl(-w / 2 + 0.25 + i * 0.47 * (w / 2.4), 0.9, -0.15, 0.06, 0.01, 0.3 + (i % 3) * 0.15, 5); }
  B.glassBox(0, 0.8, 0, w - 0.04, 1.0, d - 0.04, 0x80d0ff, false);
  K.m(C.ink); K.b(0, 1.8, 0, w, 0.1, d, 0.02);
  B.pool(0, 0.02, 0.9, w * 0.6, 0.8, 0x40a0ff, 0.25);
}
export function fish(K, x, y, z, col, ry = 0, s = 1) {
  K.push(x, y, z, ry, 0, 0, s); K.e(col, 1.0, FX.soft); K.ball(0, 0, 0, 0.13, 0.08, 0.04, 8, 5);
  K.push(-0.1, 0, 0, 0, 0, -HP); K.cyl(0, -0.1, 0, 0.08, 0.01, 0.1, 4, { b: 0 }); K.pop(); K.pop();
}

// ---------------------------------------------------------------- wall furniture (on z = 0 facing +Z)
export function wallScreen(B, x, y, w, h, pic, mode = 3, z = 0.04) {
  const K = B.K; K.m(C.ink, FX.gloss); K.box(x, y, z + 0.04, w + 0.14, h + 0.14, 0.08, { b: 0.02 });
  B.decal(typeof pic === 'string' ? art(pic) : pic, x, y, z + 0.085, w, h, mode, 1.1);
}
/** A screen that shows an alarm while occupied. */
export function statusScreen(B, x, y, w, h, calm = 'welcome', alarm = 'alert') {
  B.K.m(C.ink, FX.gloss); B.K.box(x, y, 0.08, w + 0.14, h + 0.14, 0.08, { b: 0.02 });
  B.on(B.rocket, () => B.decal(art(alarm), x, y, 0.125, w, h, 3, 1.25));
  B.on(B.calm, () => B.decal(art(calm), x, y, 0.125, w, h, 3, 1.1));
}
export function painting(B, x, y, w, h, pic, col = C.gold) {
  B.K.au(col); B.K.box(x, y, 0.07, w + 0.2, h + 0.2, 0.07, { b: 0.02 });
  B.decal(art(pic), x, y, 0.11, w, h, 0, 1.05);
}
export function poster(B, x, y, i, s = 1) { B.K.m(C.white); B.K.box(x, y, 0.05, 0.86 * s, 1.16 * s, 0.04, { b: 0 }); B.decal(art('poster' + (i % 4)), x, y, 0.075, 0.8 * s, 1.1 * s); }
export function wallClock(B, x, y, r = 0.35) { B.K.au(); B.K.disc(x, y, 0.03, r + 0.06, 0.08, 20); B.poly(art('clock'), circlePts(r, 20).map(([a, b]) => [x + a, y + b]), 0.115); }
export function namePlate(B, label, x, y, w = 2.4, z = 0.06, o) {
  const h = w * 0.225; B.K.au(); B.K.box(x, y, z, w + 0.08, h + 0.08, 0.05, { b: 0.01 });
  B.decal(plate(label, o), x, y, z + 0.03, w, h, 1, 1.0);
}
