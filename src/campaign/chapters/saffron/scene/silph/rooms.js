import { C, FX, PI, HP, TAU, seg, circlePts, Layer } from './kit.js';
import { art, floorNo, grandNo } from './art.js';
import * as p from './props.js';
import { liftDoor, staffLiftState } from './features.js';

// One recipe per room kind. Each furnishes any room of that kind around its doors, pads and people.

const NAMES = { lobby: 'RECEPTION', hall: 'MAIN HALL', office: 'SALES', canteen: 'CAFÉ', security: 'SECURITY', archive: 'ARCHIVES', stairs: 'STAIRWELL', lab: 'RESEARCH LAB', servers: 'SERVER ROOM', meeting: 'MEETING ROOM', vault: 'VAULT', gallery: 'GALLERY', care: 'CARE WING', lift: 'LIFT LOBBY', exec: 'EXECUTIVE', lounge: 'LOUNGE', padroom: 'TELEPORT', board: 'BOARDROOM' };

const plants = (f, list = ['nw', 'ne', 'sw', 'se'], kinds = [0, 1, 3, 4]) => f.corners(list, 0.8, (K, c) => {
  const k = kinds[(c[0] === 'n' ? 0 : 2) + (c[1] === 'w' ? 0 : 1)];
  p.plant(K, 0, 0, c[0] === 's' && k < 2 ? 3 : k, 1.2);
}, { s: 1 });
const seat = (f, sides, w, col, o = {}) => f.wall(sides, w, 1.0, (K) => p.sofa(K, w, col, o.pillow || C.gold), o);
/** Sofa group: two sofas facing over a table. */
function loungeSet(f, u, v, col, o = {}) {
  const w = o.w || 2.4;
  const it = f.isle(u, v, w + 0.4, 3.6, (K) => {
    f.B.at(0, 0, -1.3, 0, () => (o.modern ? p.loungeSeat(K, w, col) : p.sofa(K, w, col)));
    p.lowTable(f.B, w * 0.6, 0.8);
    if (o.chairs) for (const s of [-1, 1]) f.B.at(s * 0.7, 0, 1.3, PI + s * 0.2, () => p.armchair(K, o.chairs));
    else f.B.at(0, 0, 1.3, PI, () => p.loungeSeat(K, w, o.col2 || col));
  }, { ry: o.ry || 0, ...o.place });
  f.rug(it, 0.5, 0.4, o.rug || '#3d6299', o.edge || '#e0b860', { inner: true, pat: o.pat });
  return it;
}
const screenWall = (f, w, pic, want, mode = 4) => f.onWall(f.feature(w + 0.6, want), (K, ft) => {
  const sw = ft.w - 0.6, sh = Math.min(sw / 2, ft.h - 1.5);
  K.m(C.navy, FX.gloss); K.b(0, 0, 0.03, ft.w, ft.h - 0.1, 0.06, 0.01);
  p.wallScreen(f.B, 0, 1.05 + sh / 2 + Math.max(0, (ft.h - 1.5 - sh) / 2), sw, sh, pic, mode, 0.06);
  K.acc(1.4, FX.flow); K.fr(0, 0.95, 0.07, sw, 0.05);
});
const sign = (f, label, want) => f.onWall(f.feature(3.2, want), (K, ft) => {
  K.m(C.navy, FX.slat); K.b(0, 0, 0.03, ft.w, ft.h - 0.1, 0.06, 0.01);
  p.namePlate(f.B, label, 0, Math.min(ft.h - 0.6, 2.3), Math.min(2.8, ft.w - 0.3), 0.08);
  K.au(); for (const s of [-1, 1]) K.q(s * (ft.w / 2 - 0.05), 0, 0.07, 0.08, ft.h - 0.1, 0.05);
});

const cart = (K) => { // mail trolley
  K.mt(C.slate); K.b(0, 0.15, 0, 1.1, 0.05, 0.6, 0); K.b(0, 0.6, 0, 1.1, 0.05, 0.6, 0);
  for (const a of [-1, 1]) for (const b of [-1, 1]) K.q(a * 0.52, 0, b * 0.27, 0.04, 0.95, 0.04);
  p.cardboard(K, -0.25, 0.65, 0, 0.45); p.papers(K, 0.28, 0.65, 0, 5); p.cardboard(K, 0.1, 0.2, 0, 0.5, 0.3);
};
const roundPlanter = (K, col = C.steel) => {
  K.gl(C.white); K.cyl(0, 0, 0, 1.2, 1.2, 0.45, 24, { k0: 0.7 }); K.cl(col); K.lathe(0, 0.45, 0, [[1.22, 0], [1.2, 0.1], [0.7, 0.1]], 24);
  K.gl(C.navy); K.cyl(0, 0.4, 0, 0.7, 0.7, 0.4, 20); K.push(0, 0.15, 0); p.plant(K, 0, 0, 0, 1.4, C.navy); K.pop();
};
const divider = (w, col = C.white) => [w, 0.6, (K) => p.trough(K, w, 0.6, 0.7, col, { tall: true })];
const nook = (B, col) => [2.6, 1.2, (K) => { for (const s of [-1, 1]) B.at(s * 0.85, 0, 0, -s * HP, () => p.armchair(K, col)); B.at(0, 0, 0, 0, () => { p.coffeeTable(K, 0.38, C.pearl, C.walnut); p.mug(K, 0.1, 0.53, 0.05); }); }, { rys: [0, HP] }];
const R1 = { round: true };

// ---------------------------------------------------------------- signature pieces
function reception(B, w = 5.2) {
  const K = B.K, arc = (off, n = 16) => Array.from({ length: n + 1 }, (_, i) => { const t = (i / n) * 2 - 1; return [t * (w / 2), 0.25 - t * t * 0.55 + off]; });
  const band = (a, b) => [...arc(a), ...arc(b).reverse()];
  K.m(C.navy); K.slab(band(0.3, -0.4), 0, 0.12, { b: 0 });
  K.gl(C.white); K.slab(band(0.38, -0.42), 0.1, 1.0, { b: 0.03, ks: 0.95 });
  K.m(C.blue, FX.gloss); K.slab(band(0.41, 0.2), 0.3, 0.82, { b: 0.01 });
  K.au(); K.slab(band(0.43, 0.2), 0.84, 0.9, { b: 0 }); K.slab(band(0.43, 0.2), 0.24, 0.29, { b: 0 });
  K.acc(1.5); K.slab(band(0.36, 0.2), 0.12, 0.18, { b: 0 });
  K.m(0xf4f0e8, FX.marble); K.slab(band(0.5, -0.5), 1.0, 1.08, { b: 0.03 });
  K.au(); K.disc(0, 0.56, 0.64, 0.3, 0.06, 24); B.poly(art('emblem'), circlePts(0.26, 24).map(([x, y]) => [x, y + 0.56]), 0.705, 1, 1.1);
  for (const s of [-1, 1]) p.monitor(B, s * 1.3, 1.08, 0.2, PI + s * 0.25, { w: 0.6, keys: false });
  p.vase(K, -2.1, 1.08, -0.05, [0xffffff, 0xffd860, 0x8ac0ff], C.navy, 1.3);
  K.au(); K.lathe(0.5, 1.08, 0.4, [[0.09, 0], [0.08, 0.04], [0.04, 0.09], [0, 0.1]], 10);
  p.papers(K, 2.0, 1.08, -0.05, 3);
  B.pool(0, 0.02, 1.0, w * 0.6, 1.0, 0xffe0b0, 0.15);
}
function logoWall(B, ft) {
  const K = B.K, w = ft.w, h = ft.h;
  K.m(C.navy, FX.marble); K.b(0, 0, 0.1, w, h, 0.2, 0.03);
  K.m(0xc8a070, FX.slat, 'wood'); for (const s of [-1, 1]) K.b(s * (w / 2 - 0.45), 0, 0.22, 0.7, h, 0.08, 0.01);
  K.au(); K.b(0, h - 0.02, 0.12, w + 0.1, 0.12, 0.34, 0.03);
  const lw = Math.min(w - 2.2, (h - 1.2) * 4), lh = lw / 4, y = Math.max(1.0 + lh / 2, h * 0.56);
  K.au(); K.box(0, y, 0.24, lw + 0.2, lh + 0.2, 0.1, { b: 0.03 });
  B.decal(art('logo'), 0, y, 0.295, lw, lh, 1, 1.15);
  K.e(0xffe0a8, 1.6); for (const s of [-1, 1]) K.q(s * (w / 2 - 0.9), 0.2, 0.22, 0.06, h - 0.4, 0.04);
  B.halo(0, y, 0.32, lw * 0.7, lh * 1.1, 0xffc870, 0.12);
}
function directory(B) {
  const K = B.K;
  K.m(C.navy, FX.marble); K.b(0, 0, 0, 1.7, 0.2, 0.6, 0.04);
  K.au(); for (const s of [-1, 1]) K.b(s * 0.72, 0.2, 0, 0.12, 2.3, 0.16, 0.02);
  B.at(0, 1.55, 0, 0, () => {
    K.gl(C.navy); K.box(0, 0, 0, 1.4, 1.72, 0.14, { b: 0.04 });
    K.au(); K.box(0, 0, -0.01, 1.5, 1.82, 0.08, { b: 0.02 });
    B.decal(art('directory'), 0, 0, 0.075, 1.28, 1.6, 1, 1.1);
    B.on(B.rocket, () => { B.T.push(0, -0.1, 0.09, 0, 0, 0.18); B.decal(art('scrawl'), 0, 0, 0, 1.3, 0.52, 0, 1.1); B.T.pop(); });
    B.on(B.calm, () => { B.T.push(0.25, -0.62, 0.09, 0, 0, -0.08); B.decal(art('thanks'), 0, 0, 0, 0.7, 0.26, 0, 1.1); B.T.pop(); });
  }, -0.22);
  K.e(0xffe0a8, 1.6); K.b(0, 2.5, 0, 1.6, 0.08, 0.24, 0.02);
}
function towerModel(B) {
  // scale model of the Silph tower under glass
  const K = B.K;
  K.m(C.navy, FX.marble); K.cyl(0, 0, 0, 1.2, 1.15, 0.8, 8, { a0: PI / 8 });
  K.au(); K.cyl(0, 0.78, 0, 1.2, 1.2, 0.06, 8, { a0: PI / 8 });
  K.m(0x6aa860); K.fdisc(0, 0.845, 0, 1.05, 8);
  for (let i = 0; i < 11; i++) { const s = i < 7 ? 0.62 : i < 10 ? 0.48 : 0.34; K.gl(i % 2 ? C.white : 0x6a9ad0); K.q(0, 0.85 + i * 0.11, 0, s, 0.1, s * 0.8); }
  K.au(); K.q(0, 2.06, 0, 0.3, 0.06, 0.24); K.cyl(0, 2.1, 0, 0.02, 0.005, 0.3, 4);
  for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.3; K.m(0xd8c8a8); K.q(Math.cos(a) * 0.72, 0.85, Math.sin(a) * 0.72, 0.18, 0.12 + (i % 3) * 0.1, 0.18); }
  B.glassCyl(0, 0.84, 0, 1.08, 1.65, 0xcfeeff, 16);
  K.au(); K.ring(0, 2.49, 0, 1.08, 0.03, 24, 4);
}

// ---------------------------------------------------------------- recipes
export const ROOMS = {
  lobby(f) {
    const { B, r } = f, d = r.spot('desk') || { x: r.cx, z: r.z0 + 4, yaw: 0, name: 'desk' }, bd = r.spot('board');
    // reception desk in front of the receptionist
    const fx = Math.sin(d.yaw), fz = Math.cos(d.yaw);
    f.put(6.4, 1.5, d.x + fx * 1.6, d.z + fz * 1.6, d.yaw, () => B.at(0, 0, 0, 0, () => reception(B, 6.2), 0, 0, [1, 1.05, 1.25]), { force: true, col: [6.2, 1.2, 0.1] });
    r.zone([d.x - 2.5, d.z + 2, d.x + 2.5, d.z + 4.5], 'front');
    f.onWall(f.feature(8, d.x + 6.5), (K, ft) => logoWall(B, ft));
    if (bd) {
      const z = Math.max(r.z0 + 0.6, bd.z - 1.2), x = Math.min(r.x1 - 1.3, Math.max(r.x0 + 1.3, bd.x + 0.2));
      f.put(2.0, 0.8, x, z, 0.25, () => B.at(0, 0, 0, 0, () => directory(B), 0, 0, 1.15), { force: true });
    }
    f.paint((P, g) => {
      const cz = Math.min(r.z1 - 4.5, d.z + 6.3);
      P.inlay(d.x, (cz + r.z1) / 2, 3.4, r.z1 - cz, '#3d6299'); for (const s of [-1, 1]) P.inlay(d.x + s * 1.5, (cz + r.z1) / 2, 0.1, r.z1 - cz, '#e0b860');
      P.inlay(d.x, d.z + 2.6, 3.4, 2.4, '#3d6299');
      P.disc(d.x, cz, 3.3, '#3d6299'); P.logo(d.x, cz, 2.6);
      for (const s of [-1, 1]) { P.inlay(d.x + s * 7, cz, 6, 0.5, '#c9d3e2'); P.inlay(d.x + s * 7, cz, 6, 0.08, '#d8aa50'); }
      g.strokeStyle = 'rgba(61,98,153,.35)'; g.lineWidth = 0.12;
      for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; g.beginPath(); g.moveTo(d.x + Math.cos(a) * 3.6, cz + Math.sin(a) * 3.6); g.lineTo(d.x + Math.cos(a) * 4.4, cz + Math.sin(a) * 4.4); g.stroke(); }
    });
    loungeSet(f, 0.84, 0.62, C.steel, { ry: HP, w: 2.8, modern: true, col2: 0xe8e4dc, rug: '#c8b48c', edge: '#3d6299', place: { aisle: 0, gap: 1.2, s: 1.1 } });
    f.isle(0.16, 0.68, 2.5, 2.5, () => towerModel(B), { round: true, aisle: 0, gap: 1.5, s: 1.25 });
    loungeSet(f, 0.82, 0.3, C.navy, { w: 2.2, modern: true, chairs: C.gold, rug: '#c8b48c', edge: '#3d6299', place: { aisle: 0, gap: 1.2, s: 1, rad: 3 } });
    f.near(d.x - 6.5, d.z + 3.2, 2.6, 0.6, (K) => p.trough(K, 2.6, 0.6, 0.6, C.white, { flowers: [0xffffff, 0x8ac0ff] }), { rad: 2.5, gap: 1.2 });
    f.wall('n', 3, 0.6, (K) => p.trough(K, 3, 0.6, 0.5, C.white, { flowers: [0xffffff, 0xffd860] }), { at: 0.8 });
    f.walls(2, 's', 3, 0.6, (K) => p.trough(K, 3, 0.6, 0.5), { spread: [0.2, 0.8] });
    f.wall('we', 2.2, 0.6, (K) => p.bench(K, 2.2, C.navy), { at: 0.85 });
    plants(f, ['ne', 'nw', 'sw', 'se'], [0, 0, 3, 3]);
    for (const s of [-1, 1]) f.near(d.x + s * 4.1, d.z + 1.2, 0.8, 0.8, (K) => p.plant(K, 0, 0, 4, 1.2), { rad: 1, round: true, skip: ['front'] });
  },

  hall(f) {
    const { B, r } = f, ax = r.w >= r.d, len = ax ? r.w : r.d;
    f.paint((P) => {
      if (ax) { P.rug(r.cx, r.cz, r.w - 2, 2.6, '#3d6299', '#e0b860', { r: 0.05, inner: true }); for (let x = r.x0 + 14; x < r.x1 - 8; x += 28) P.logo(x, r.cz, 1.5); }
      else P.rug(r.cx, r.cz, 2.6, r.d - 2, '#3d6299', '#e0b860', { r: 0.05, inner: true });
    });
    // name the rooms behind each northern door
    for (const d of r.doors) if (d.side === 'n' && d.o.hall) {
      const to = d.o.doors.map((q) => q.o).find((q) => q !== r && !q.hall);
      if (to) f.onWall(f.feature(3, d.x + (d.x > r.cx ? -3.8 : 3.8), 1.8), (K, ft) => {
        K.m(C.navy, FX.slat); K.b(0, 0, 0.03, ft.w, ft.h - 0.1, 0.06, 0.01);
        p.namePlate(B, NAMES[to.kind] || 'OFFICE', 0, Math.min(1.9, ft.h - 0.5), ft.w - 0.4, 0.08, { arrow: ft.x < d.x ? '▶' : '◀' });
      });
    }
    const n = Math.max(2, Math.floor(len / 7));
    const kinds = [
      () => [2.4, 0.6, (K) => p.trough(K, 2.4, 0.6, 0.6)],
      () => [2.2, 0.6, (K) => p.bench(K, 2.2, C.navy)],
      (i) => [1.3, 0.8, () => p.vitrine(B, 1.3, 0.8, p.exhibit(i), { gh: 0.75 })],
      () => [0.8, 0.5, () => p.kiosk(B, 'worldmap')],
      () => [0.5, 0.5, () => p.cooler(B)],
    ];
    for (let i = 0; i < n; i++) {
      const [w, d, fn] = kinds[i % kinds.length](i);
      f.wall(ax ? 'n' : 'we', w, d, fn, { at: (i + 0.5) / n, max: 4 });
      if (i % 2 === 0) f.wall(ax ? 's' : 'e', 2.6, 0.55, (K) => p.trough(K, 2.6, 0.55, 0.45), { at: (i + 1) / n, max: 4 });
      else f.wall(ax ? 's' : 'w', 2, 0.55, (K) => p.bench(K, 2, C.steel), { at: (i + 1) / n, max: 4 });
    }
    plants(f, ['nw', 'ne'], [1, 1, 3, 3]);
  },

  office(f) {
    const { B, r } = f;
    sign(f, 'SALES DEPT.', r.x0 + 3);
    const podO = (n) => ({ col: [n * 1.8, 1.8], blob: [n * 1.8, 1.8], s: 1.1 });
    const pod = (u, v, n, c = 0x5a8cc4) => f.isle(u, v, n * 1.8, 3.0, () => p.deskPod(B, n, { screen: c }), { aisle: 1.3, gap: 1.3, ...podO(n) });
    let pods = 0;
    for (const [u, v, c] of [[0.65, 0.35, 0x5a8cc4], [0.62, 0.75, 0xe0a848], [0.3, 0.5, 0x58a8a0], [0.8, 0.6, 0x5a8cc4]]) if (pods < 3 && (pod(u, v, 2, c) || pod(u, v, 1, c))) pods++;
    f.walls(3, 'nwe', 1.8, 1.6, () => B.at(0, 0, -0.42, 0, () => p.desk(B, 1.8, { screen: false, dual: true })), { col: [1.8, 0.85, -0.42], blob: [1.8, 0.85, -0.42], spread: [0.75, 0.45, 0.2], gap: 0.1 });
    f.wall('wne', 2.4, 0.5, () => p.shelfUnit(B, 2.4, 1.5, { fill: 'balls', col: C.white }), { at: 0.6 });
    f.wall('nwe', 1.5, 0.75, () => B.at(-0.15, 0, 0, 0, () => p.copier(B)), { at: 0.9 });
    f.wall('wes', 2.2, 0.6, (K) => { p.cabinet(K, 2.2, 1.0); p.smallPlant(K, 0.7, 1.0, 0, 1.4); p.papers(K, -0.5, 1.0, 0, 4); }, { at: 0.3 });
    f.wall('ews', 0.5, 0.5, () => p.cooler(B), { at: 0.8 });
    f.wall('s', 2.4, 0.55, (K) => p.trough(K, 2.4, 0.55, 0.5), { at: 0.7 });
    f.line(3, 'swen', [[1.6, 0.6, (K) => { p.cabinet(K, 1.6, 0.9, 0x8aa4c8); p.papers(K, 0, 0.9, 0, 4); }], [1.2, 0.7, cart]]);
    plants(f, ['ne', 'se', 'sw']);
  },

  canteen(f) {
    const { B, r } = f, cook = r.spots.find((s) => !s.guard), cx = cook ? cook.x : r.cx;
    f.onWall(f.feature(4.4, cx), (K, ft) => {
      K.m(0x3f7a70, 0); K.b(0, 0, 0.03, ft.w, ft.h - 0.1, 0.06, 0.01);
      const w = ft.w - 0.5, h = Math.min(w / 3, ft.h - 1.5);
      p.wallScreen(B, 0, Math.min(ft.h - 0.25 - h / 2, 2.4), w, h, 'menu', 0, 0.06);
    });
    const kw = f.wall('n', 4, 0.8, () => p.kitchen(B, 4), { want: cx }) || f.wall('nwe', 3, 0.8, () => p.kitchen(B, 3), { want: cx });
    if (!kw) f.wall('we', 2.4, 0.8, () => p.kitchen(B, 2.4));
    const sv = (w) => f.near(cx - 0.5, (cook ? cook.z : r.z0 + 3) + 1.7, w, 1.2, () => p.servery(B, w), { rad: 4, gap: 1.2, col: [w, 0.9], skip: cook ? [cook.name] : [], s: 1.1, where: (c) => !cook || c.z > cook.z + 1.5 });
    const bar = sv(4.4) || sv(3.2);
    if (bar) f.paint((P) => P.rect([bar.b[0] - 0.5, r.z0, bar.b[2] + 0.5, bar.b[3] + 0.4], '#e9c9a0'));
    f.wall('nwe', 1.3, 0.8, () => p.fridge(B), { at: 0.1 });
    f.walls(2, 'wen', 1.1, 0.8, (K, i) => p.vending(B, [0xd84a40, 0x3a78c8][i]), { spread: [0.25, 0.35], gap: 0.1 });
    const t = f.isle(0.4, 0.72, 3.6, 2.5, () => p.cafeTable(B, 0xe88a4a, 3.6), { aisle: 1.6, gap: 1.5, col: [3.6, 1.0], blob: [3.6, 1.2] });
    f.rug(t, 0.5, 0.4, '#e8c8a0', '#c8703a');
    f.fill(5, [0x4aa898, 0xf0b840, 0xe86a5a, 0x5a8ad0].map((c) => [2.2, 2.2, () => p.cafeTable(B, c), { round: true, col: [1.4, 1.4], blob: [1.6, 1.6], s: 1.1 }]), { aisle: 1.1, gap: 1.0 });
    f.wall('s', 3, 0.55, (K) => p.trough(K, 3, 0.55, 0.5, 0xd8783a), { at: 0.4 });
    plants(f, ['sw', 'nw']);
  },

  security(f) {
    const { B, r } = f, key = r.spots[0];
    screenWall(f, 6, 'cctv', r.cx + 2);
    const con = (w) => [w, 1.8, () => B.at(0, 0, -0.45, 0, () => p.consoleDesk(B, w, { col: 0x7a88a0 })), { col: [w, 0.9, -0.45], blob: [w, 0.9, -0.45] }];
    f.wall('n', ...con(4).slice(0, 3), { ...con(4)[3], want: r.cx + 2 });
    if (key) {
      // the key cabinet the spare card came from
      f.near(key.x, r.z0 + 0.5, 1.6, 0.6, (K) => {
        K.mt(0x5a6478); K.b(0, 0, 0, 1.6, 2.0, 0.5, 0.04, { ao: 0.3 });
        K.m(0x20283a); K.fr(0, 1.35, 0.255, 1.3, 0.9);
        for (let i = 0; i < 10; i++) { if (i === 7) continue; K.e([0x60c0ff, 0xf0c050, 0x60e090][i % 3], 1.0, FX.soft); K.box(-0.5 + (i % 5) * 0.25, 1.55 - ((i / 5) | 0) * 0.4, 0.27, 0.14, 0.22, 0.02, { b: 0 }); }
        K.mt(0x8090a8); K.rbox(0.95, 1.35, 0.5, 0.05, 0.95, 0.7, 0, 0.5, 0);
        p.namePlate(B, 'CARD KEYS', 0, 2.25, 1.6, 0.1);
      }, { rad: 3, skip: [key.name], gap: 0.2, s: 1 });
      f.paint((P) => { P.ring(key.x, key.z, 1.1, 0.12, '#f0c050', 0.5); P.disc(key.x, key.z, 0.9, '#4a556c'); });
    }
    const t = f.isle(0.42, 0.58, 3.4, 2.6, (K) => {
      // situation table with a holographic floor map
      K.gl(0x8090a8); K.block(0, 0, 0, 2.8, 0.85, 2.0, 0.3, { seg: 3 }); K.m(C.ink, FX.gloss); K.block(0, 0.85, 0, 3.3, 0.1, 2.5, 0.35, { seg: 3 });
      B.flat(art('servers'), 0, 0.96, 0, 2.9, 2.0, 3, 1.2);
      for (let i = 0; i < 9; i++) { const h = 0.15 + ((i * 0.37) % 0.5); B.holo(-1 + (i % 5) * 0.5, 0.97, i < 5 ? -0.45 : 0.45, [[0.16, 0], [0.16, h], [0, h]], i % 3 ? 0x50c8ff : 0x50ffa0, 0.9, 4); }
      K.acc(1.5); K.fr(0, 0.6, 1.01, 2.2, 0.06);
      B.pool(0, 0.02, 0, 3, 2.6, 0x40a0ff, 0.25);
    }, { aisle: 1.6, gap: 1.5, s: 1.1 });
    if (t) f.paint((P) => P.frame([t.b[0] - 0.7, t.b[1] - 0.7, t.b[2] + 0.7, t.b[3] + 0.7], 0, 0.12, '#e8b030'));
    f.isle(0.75, 0.4, ...con(2.4).slice(0, 3), { ...con(2.4)[3], aisle: 1.4, gap: 1.4 });
    f.line(7, 'nwe', [[2.5, 0.6, (K) => p.lockers(K, 5, 0x6a8ab8)], [1.6, 1.0, () => p.rack(B, 2, { glow: 0x50ffa0 })], [1.8, 0.6, (K) => p.cabinet(K, 1.8, 1.35, 0x9aa8bc)], [2, 0.5, () => p.shelfUnit(B, 2, 1.8, { fill: 'boxes', box: 0x6a7a98 })]]);
    f.line(3, 's', [[2, 1, (K) => { p.crate(K, -0.5, 0, 0, 0.9, 0x6a7a98); p.crate(K, 0.5, 0, 0, 0.8, 0x6a7a98, 0.2); }], [2, 0.6, (K) => p.bench(K, 2, 0x6a7a98)]]);
  },

  archive(f) {
    const { B, r } = f;
    const unit = (w, h, two, fill = 'mixed') => () => p.shelfUnit(B, w, h, { two, fill, d: two ? 0.9 : 0.55, col: two ? 0x8a6448 : 0x6a7a90, wood: two });
    sign(f, 'ARCHIVES', r.cx + 3);
    f.walls(5, 'n', 2.4, 0.55, unit(2.4, 2.3, false), { gap: 0.1, s: 1.1 });
    // mobile shelving rows
    let n = 0;
    for (const [u, v] of [[0.7, 0.35], [0.7, 0.65], [0.3, 0.5], [0.3, 0.75], [0.5, 0.5]]) {
      if (n >= 4) break;
      const it = f.isle(u, v, 3.4, 0.9, unit(3.4, 1.45, true, n % 2 ? 'boxes' : 'mixed'), { aisle: 1.5, gap: 1.5, rad: 4, s: 1.1 });
      if (it) { n++; f.paint((P) => { for (const s of [-1, 1]) P.inlay(it.x + s * 1.3, it.z, 0.1, 3, '#4a4a52'); }); }
    }
    f.walls(5, 'we', 2.2, 0.6, (K) => p.cabinet(K, 2.2, 1.35, 0x8a9a8a), { gap: 0.15 });
    f.walls(2, 'swe', 1.6, 1.0, (K) => { p.cardboard(K, -0.4, 0, 0, 0.75, 0.1); p.cardboard(K, 0.42, 0, 0.05, 0.7, -0.15); p.cardboard(K, -0.35, 0.56, 0, 0.6, 0.4); });
    f.isle(0.4, 0.6, 2, 1.8, (K) => {
      K.wd(); K.b(0, 0.74, -0.3, 1.8, 0.06, 0.9, 0.02, { skip: '' }); for (const a of [-1, 1]) for (const b of [-1, 1]) K.q(a * 0.8, 0, -0.3 + b * 0.38, 0.07, 0.74, 0.07);
      p.deskLamp(K, -0.6, 0.8, -0.5); p.papers(K, 0.1, 0.8, -0.25, 4); p.cardboard(K, 0.6, 0.8, -0.4, 0.4); p.chair(B, 0, 0.5, PI, 0x6a4a3a, { tip: true });
    }, { aisle: 1.6, gap: 1.5, col: [1.8, 0.9, -0.3] });
  },

  stairs(f, F) {
    const { B, r } = f;
    f.onWall(f.feature(3.4, r.cx - r.w * 0.2), (K, ft) => {
      K.m(C.blue, FX.gloss); K.b(0, 0, 0.04, ft.w, ft.h - 0.1, 0.08, 0.02);
      const s = Math.min(1.8, ft.h - 1.2); B.decal(floorNo(F.no), 0, ft.h / 2 + 0.2, 0.09, s, s, 1, 1.1);
      K.au(); K.q(0, 0.5, 0.09, ft.w, 0.08, 0.03);
    });
    f.paint((P) => { P.disc(r.cx, r.cz + 0.5, 2.2, '#3d6299'); P.ring(r.cx, r.cz + 0.5, 1.98, 0.1, '#e0b860'); P.label(F.no, r.cx, r.cz + 0.6, 1.8, '#f0f4fa'); });
    r.disc(r.cx, r.cz + 0.5, 2.2, 'medal');
    loungeSet(f, 0.22, 0.68, C.steel, { w: 2.2, modern: true, col2: 0xe8e4dc, rug: '#b8c4d8', edge: '#3d6299', place: { aisle: 1.2, gap: 1.3, s: 1.05 } });
    f.isle(0.78, 0.62, 2.4, 2.4, (K) => roundPlanter(K), { round: true, aisle: 1.3, gap: 1.3, s: 1.1 });
    f.walls(2, 'nwe', 2.4, 1.0, (K) => p.loungeSeat(K, 2.4, C.steel), { spread: [0.25, 0.75] });
    f.wall('wen', 1.1, 0.8, () => p.vending(B, 0x3a78c8), { at: 0.3 });
    f.wall('ewn', 2, 0.6, (K) => p.lockers(K, 4, 0x7a8aa0), { at: 0.6 });
    f.wall('nwe', 0.8, 0.5, () => p.kiosk(B, 'servers'), { at: 0.5 });
    f.wall('we', 0.5, 0.5, () => p.cooler(B), { at: 0.8 });
    f.walls(2, 'sew', 2.6, 0.55, (K) => p.trough(K, 2.6, 0.55, 0.5), { spread: [0.15, 0.85] });
    f.fill(2, [nook(B, C.gold), [1.3, 1.0, () => p.vitrine(B, 1.3, 1.0, p.exhibit(r.i))]], { aisle: 1.4, gap: 1.4 });
    f.line(3, 'wen', [[1.1, 0.8, () => p.vending(B, 0xd84a40)], [2, 0.6, (K) => p.bench(K, 2, C.navy)], [1.2, 0.7, cart]]);
    plants(f);
  },

  lab(f) {
    const { B, r } = f, v = r.nth, cols = v % 2 ? [0xb080ff, 0xff70b0, 0xffc040] : [0x40e0c0, 0x50b0ff, 0x80f070];
    screenWall(f, 4.4, v % 2 ? 'bigchart' : 'dna', r.cx + (v % 2 ? -3 : 2));
    f.walls(3, 'n', 1.6, 1.6, (K, i) => p.tank(B, cols[i], 0.6, 1.9, (i + v) % 3), { spread: v % 2 ? [0.62, 0.76, 0.9] : [0.08, 0.2, 0.92], gap: 0.3, round: true, col: [1.5, 1.5], s: 1.1 });
    f.wall('nwe', 1.8, 0.9, () => p.fumeHood(B), { at: 0.4 });
    const isl = (u, w) => f.isle(u, 0.55, w, 2.6, () => B.at(0, 0, -0.4, 0, () => p.labBench(B, w, { island: true, v: v + (u * 10 | 0) })), { aisle: 1.3, gap: 1.3, col: [w, 1.5, -0.4], blob: [w, 1.5, -0.4], s: 1.15 });
    const a = isl(0.35, 3.6) || isl(0.4, 2.6);
    if (a) f.paint((P) => P.inlay(a.x, a.z, a.b[2] - a.b[0] + 1, a.b[3] - a.b[1] + 1, '#c4e2e6', 0.4));
    if (v % 2) { const m = f.isle(0.7, 0.7, 2.3, 2.3, () => p.robotArm(B), { round: true, aisle: 1.6, gap: 1.5 }); if (m) f.paint((P) => P.ring(m.x, m.z, 1.6, 0.2, '#e8b030')); }
    else isl(0.72, 3.0) || isl(0.7, 2.4);
    f.fill(3, [[1.6, 1.6, (K, i) => p.tank(B, cols[(i + 1) % 3], 0.6, 1.3, (i + 2) % 3), { round: true, col: [1.5, 1.5], s: 1.05 }], v % 2 ? [2.4, 2.4, () => B.at(0, 0, -0.4, 0, () => p.labBench(B, 2.4, { island: true, v: 3 })), { col: [2.4, 1.5, -0.4], blob: [2.4, 1.5, -0.4], s: 1.1 }] : [2.3, 2.3, () => p.robotArm(B), { round: true, s: 1.1 }]], { aisle: 1.4, gap: 1.4 });
    f.walls(4, 'wen', 2.6, 0.9, (K, i) => p.labBench(B, 2.6, { v: i + v }), { s: 1.1, gap: 0.2 });
    f.wall('ewn', 2.2, 0.5, () => p.shelfUnit(B, 2.2, 1.9, { fill: 'goods', col: C.mist }), { at: 0.5 });
    f.wall('swe', 2.4, 1.9, () => B.at(0, 0, -0.5, 0, () => p.consoleDesk(B, 2.4, { col: C.pearl, pics: ['dna', 'pc2'] })), { at: 0.6, col: [2.4, 0.9, -0.5], blob: [2.4, 0.9, -0.5], where: (c) => c.side !== 's' });
    f.walls(2, 's', 2, 0.6, (K) => { p.cabinet(K, 2, 0.9, C.white); p.beakers(K, -0.4, 0.9, 0); p.flask(K, 0.5, 0.9, 0, cols[0], 1.5); });
  },

  servers(f) {
    const { B, r } = f;
    screenWall(f, 4, 'servers', r.x1 - 3);
    // central mainframe core
    const core = f.isle(0.62, 0.6, 2.8, 2.8, (K) => {
      K.m(C.ink, FX.metal); K.cyl(0, 0, 0, 1.4, 1.3, 0.3, 8);
      K.e(0x40c0ff, 1.2, FX.liquid); K.cyl(0, 0.3, 0, 0.55, 0.55, 2.2, 16);
      for (let i = 0; i < 5; i++) { K.mt(0x8090a8); K.cyl(0, 0.45 + i * 0.45, 0, 0.8, 0.8, 0.14, 16, { bottom: true }); K.e(0x50ffa0, 1.5, FX.flow); K.cyl(0, 0.5 + i * 0.45, 0, 0.81, 0.81, 0.04, 16, { top: false }); }
      K.m(C.ink, FX.metal); K.lathe(0, 2.5, 0, [[0.9, 0], [0.9, 0.2], [0.5, 0.45], [0, 0.45]], 8);
      for (let i = 0; i < 6; i++) { const a = i * 1.047; K.m([0x3a78d8, 0xe8b030, 0x40b890][i % 3]); K.tube([[Math.cos(a) * 0.6, 0.5, Math.sin(a) * 0.6], [Math.cos(a) * 1.1, 0.4, Math.sin(a) * 1.1], [Math.cos(a) * 1.35, 0.05, Math.sin(a) * 1.35]], 0.05, 5); }
      B.pool(0, 0.02, 0, 3.5, 3.5, 0x40a0ff, 0.35); B.light(...p.wp(B, 0, 1.6, 0), 7, 0x40a0ff, 0.6);
    }, { round: true, aisle: 1.6, gap: 1.5 });
    if (core) f.paint((P) => { for (let i = 0; i < 8; i++) { const a = i * 0.785; P.glowLine([[core.x + Math.cos(a) * 1.4, core.z + Math.sin(a) * 1.4], [core.x + Math.cos(a) * 2.4, core.z + Math.sin(a) * 2.4], [core.x + Math.cos(a) * 2.4 + (Math.cos(a) > 0 ? 6 : -6), core.z + Math.sin(a) * 2.4]], 0.07, '#3a9ae0', 0.5); } });
    f.walls(5, 'n', 2.4, 1.0, () => p.rack(B, 3), { gap: 0.1, s: 1.05 });
    f.fill(4, [[3.2, 1.0, () => p.rack(B, 4, { two: true, h: 1.6 })], [2.4, 1.0, () => p.rack(B, 3, { two: true, h: 1.6, glow: 0x50ffa0 })]], { aisle: 1.6, gap: 1.6, s: 1.1 });
    f.walls(6, 'ew', 2.4, 1.0, () => p.rack(B, 3, { h: 1.8 }), { gap: 0.1, s: 1.05 });
    f.wall('wse', 2, 1.9, () => B.at(0, 0, -0.5, 0, () => p.consoleDesk(B, 2, { pics: ['pc2', 'servers'] })), { at: 0.85, col: [2, 0.9, -0.5], blob: [2, 0.9, -0.5], where: (c) => c.side !== 's' });
    f.walls(2, 's', 1.6, 0.9, (K) => { K.gl(C.mist); K.b(0, 0, 0, 1.6, 1.0, 0.9, 0.04, { ao: 0.3 }); K.m(C.ink); for (const s of [-1, 1]) { K.fdisc(s * 0.4, 1.005, 0, 0.3, 14); K.mt(); K.fdisc(s * 0.4, 1.01, 0, 0.1, 8); K.m(C.ink); } }, { spread: [0.3, 0.6] });
  },

  meeting(f) {
    const { B, r } = f;
    screenWall(f, 4, 'bigchart', r.cx - 1, 3);
    let t = null;
    for (const len of [5, 4, 3.2]) if ((t = f.isle(0.5, 0.55, len + 1.6, 3.2, () => p.confTable(B, len, 1.5, { top: C.oak, chair: 0x4a5a90 }), { aisle: 1.2, gap: 1.2, col: [len, 1.5], blob: [len, 1.6], s: 1.15 }))) break;
    if (!t) t = f.isle(0.5, 0.55, 3, 3, () => p.roundTable(B, 0.9, 4), { round: true, col: [1.8, 1.8], aisle: 1.5, gap: 1.2 });
    f.rug(t, 0.6, 0.6, '#4a5484', '#c8b0f0', { r: 0.8, inner: true });
    f.wall('nwe', 2.1, 0.6, () => p.whiteboard(B, 2), { at: 0.15 });
    f.wall('ewn', 2.4, 0.6, () => p.credenza(B, 2.4, C.oak), { at: 0.4 });
    f.wall('swe', 2.4, 1.0, (K) => p.loungeSeat(K, 2.4, 0x7a80b8), { at: 0.8 });
    f.fill(2, [[2.8, 2.8, () => p.roundTable(B, 0.8, 3, C.white, 0x7a80b8), { round: true, col: [1.6, 1.6], blob: [1.8, 1.8], s: 1.05 }], nook(B, 0xd8a048)], { aisle: 1.2, gap: 1.2 });
    f.line(3, 'ewns', [[2, 0.5, () => p.shelfUnit(B, 2, 1.3, { fill: 'books', col: C.oak, wood: true })], [0.5, 0.5, () => p.cooler(B)], divider(2.2)]);
    plants(f);
  },

  vault(f) {
    const { B, r } = f, rich = r.nth > 0 || r.src.isle !== 'main';
    f.onWall(f.feature(4.6, r.cx + (rich ? -1 : 1)), (K, ft) => {
      const rad = Math.min(1.6, ft.h / 2 - 0.45);
      K.mt(0x5a6478); K.b(0, 0, 0.05, ft.w, ft.h - 0.05, 0.1, 0.02);
      B.at(0, 0, 0.1, 0, () => p.vaultDoor(B, 0, rad + 0.4, rad));
      for (const s of [-1, 1]) { K.m(0xf0b830, FX.hazard); K.fr(s * (ft.w / 2 - 0.15), ft.h / 2, 0.11, 0.25, ft.h - 0.2); }
      r.zone([ft.x - rad - 0.3, r.z0, ft.x + rad + 0.3, r.z0 + 1.0], 'vault');
      B.cols.push(['r', ft.x, r.z0 + 0.45, rad + 0.2, 0.45, 0]);
      B.light(ft.x, 2.5, r.z0 + 2, 6, 0xffd080, 0.4);
    });
    if (!rich) f.isle(0.6, 0.5, 1.6, 1.6, (K) => p.tank(B, 0xc080ff, 0.6, 1.5, 0), { round: true, aisle: 1.3, gap: 1.3 });
    else f.isle(0.5, 0.6, 1.8, 1.4, () => p.vitrine(B, 1.8, 1.4, (K) => { p.goldStack(K, 0, 0, 0, 3); p.gem(K, 0.6, 0, 0, 0.12, 0.4, 0xff5070, 0, 0, 1.3); p.gem(K, -0.6, 0, 0, 0.12, 0.45, 0x50e090, 0, 0, 1.3); }, { col: C.ink }), { aisle: 1.3, gap: 1.3 });
    f.walls(5, 'nwe', 2.6, 0.5, () => p.depositWall(B, 2.6, 1.9), { gap: 0.15, s: 1.1 });
    f.walls(3, 'ewn', 1.2, 1.0, (K) => p.safe(K, 1.2), { gap: 0.2 });
    f.fill(4, (rich ? [0, 1, 0] : [2, 0, 1]).map((k, i) => [1.6, 1.3, (K) => p.pallet(K, k), { ry: i % 2 ? 0.25 : -0.2 }]), { aisle: 1.3, gap: 1.3, s: 1.3 });
    f.wall('swe', 2.1, 1.1, (K) => p.crateStack(K, 0x5a6a88), { at: 0.15 });
    f.paint((P) => { for (const d of r.doors) P.stripes(d.x - d.nx * 0.5, d.z - d.nz * 0.5, d.horiz ? d.len : 0.5, d.horiz ? 0.5 : d.len); });
  },

  gallery(f) {
    const { B, r } = f, ax = r.w > r.d;
    f.paint((P) => {
      if (ax) P.rug(r.cx, r.cz, r.w, 3, '#8a2a3a', '#e0b860', { r: 0, inner: true });
      else { P.rug(r.cx, r.cz, 3, r.d + 2, '#8a2a3a', '#e0b860', { r: 0, inner: true }); }
    });
    const sides = ax ? 'ns' : 'we', len = ax ? r.w : r.d, n = Math.floor(len / 3.4);
    for (const s of sides) for (let i = 0; i < n; i++) {
      const at = (i + 0.5) / n, k = (i + (s === sides[1] ? 1 : 0)) % 3, o = { at, max: 1.2, route: 1.3, s: 1.1 };
      if (k === 0) f.wall(s, 1.5, 0.9, () => p.vitrine(B, 1.5, 0.9, p.exhibit([2, 0, 5, 1, 3, 4][(i + (s === sides[1] ? 3 : 0)) % 6]), { gh: 0.8 }), o);
      else if (k === 1) f.wall(s, 1.2, 1.2, () => p.sculpture(B, 0.95), o);
      else f.wall(s, 1.8, 0.6, (K) => { p.bench(K, 1.8, 0x8a2a3a); }, o);
    }
    for (let i = 1; i < 4; i++) { const t = i / 4; B.pool(ax ? f.X(t) : r.cx, 0.02, ax ? r.cz : f.Z(t), 3, 3, 0xffe0b0, 0.12); }
  },

  care(f) {
    const { B, r } = f, lp = r.spot('lapras') || { x: r.cx + 2, z: r.z0 + 3.5, name: 'lapras' };
    // pool behind Lapras, running to the nearer side wall
    const east = lp.x >= r.cx, depth = Math.max(1.6, Math.min(2.8, lp.z - r.z0 - 1.15));
    const x0 = east ? Math.max(r.x0 + 3.5, lp.x - 3.6) : r.x0, x1 = east ? r.x1 : Math.min(r.x1 - 3.5, lp.x + 3.6), w = x1 - x0, cx = (x0 + x1) / 2;
    r.takeFace(x0 - 0.2, x1 + 0.2);
    const wl = r.wallAt(cx), H = Math.min(wl ? wl.h : 3, 4.2);
    f.put(w, depth, cx, r.z0 + depth / 2, 0, (K) => {
      const hd = depth / 2, hw = w / 2, rim = 0.5;
      // aquarium wall
      K.gl(C.white); K.b(0, 0, -hd + 0.05, w, H, 0.1, 0.01);
      K.e(0x1a5aa8, 0.9, FX.soft); K.face([[-hw + 0.2, 0.4, -hd + 0.11], [hw - 0.2, 0.4, -hd + 0.11], [hw - 0.2, H - 0.3, -hd + 0.11], [-hw + 0.2, H - 0.3, -hd + 0.11]], [0, 0, 1], [0.45, 0.45, 1.5, 1.5]);
      for (let i = 0; i < 14; i++) p.fish(K, -hw + 0.6 + ((i * 0.618) % 1) * (w - 1.2), 1.0 + ((i * 0.377) % 1) * (H - 1.7), -hd + 0.3 + (i % 3) * 0.08, [0xff8a30, 0xffd040, 0xff7090, 0x90f0ff][i % 4], i % 3 ? 0 : PI, 1.3 + (i % 3) * 0.4);
      for (let i = 0; i < Math.floor(w * 1.5); i++) {
        const x = -hw + 0.4 + (i / Math.floor(w * 1.5)) * (w - 0.8), hh = 0.6 + ((i * 0.53) % 1) * 1.3;
        K.m(i % 4 ? 0x3aa878 : 0xf07a8a, FX.leaf); K.swayFn = (a, b) => Math.max(0, b - 0.5) * 0.05;
        K.tube([[x, 0.4, -hd + 0.3], [x + 0.1, 0.4 + hh / 2, -hd + 0.3], [x - 0.05, 0.4 + hh, -hd + 0.32]], (t) => 0.09 * (1 - t * 0.8), 5); K.swayFn = null;
      }
      B.water([[-hw + 0.2, 0.4, -hd + 0.55], [hw - 0.2, 0.4, -hd + 0.55], [hw - 0.2, H - 0.3, -hd + 0.55], [-hw + 0.2, H - 0.3, -hd + 0.55]], 0x3aa0e8, 1, [0, 0, 1]);
      B.motes(0, 0.6, -hd + 0.4, 0.3, H - 1.2, 10, 0xa0e8ff, 0.06);
      for (const s of [-0.3, 0.3]) B.motes(s * w, 0.6, -hd + 0.4, 0.3, H - 1.2, 8, 0xa0e8ff, 0.06);
      K.gl(C.white); K.box(0, H - 0.15, -hd + 0.3, w, 0.35, 0.65, { b: 0.04 });
      for (const s of [-1, 1]) K.b(s * (hw - 0.12), 0, -hd + 0.3, 0.26, H, 0.65, 0.04);
      K.m(C.white); for (let i = 1; i < 3; i++) K.q(-hw + (w * i) / 3, 0.4, -hd + 0.58, 0.08, H - 0.7, 0.06);
      p.namePlate(B, 'CARE WING', 0, H - 0.15, 1.9, -hd + 0.64, { bg: '#1a6a8a' });
      // basin
      K.m(0x2a78b8); K.top(0, 0.05, 0.25, w - 0.3, depth - 0.7);
      K.m(0xf4f0e6, FX.marble);
      K.block(0, 0, hd - 0.15, w, rim, 0.3, 0.12, { seg: 2 });
      for (const s of [-1, 1]) K.block(s * (hw - 0.15), 0, 0.2, 0.3, rim, depth - 0.4, 0.1, { seg: 2 });
      K.gl(0x4ab0d8); K.fr(0, 0.25, hd + 0.005, w - 0.4, 0.16);
      B.water([[-hw + 0.3, rim - 0.1, hd - 0.3], [hw - 0.3, rim - 0.1, hd - 0.3], [hw - 0.3, rim - 0.1, -hd + 0.6], [-hw + 0.3, rim - 0.1, -hd + 0.6]], 0x40b8f0);
      // spout, float and lily pads
      K.mt(); K.tube([[hw - 1, rim - 0.1, -hd + 0.75], [hw - 1, 1.1, -hd + 0.75], [hw - 1, 1.15, -hd + 1.1]], 0.06, 6);
      K.e(0xc8f0ff, 1.3, FX.flow); K.cyl(hw - 1, rim - 0.1, -hd + 1.12, 0.06, 0.04, 0.72, 6);
      for (let i = 0; i < 4; i++) { K.push(-hw + 1.0, rim - 0.06, 0.35, 0); K.gl(i % 2 ? 0xffffff : 0xf05a4a); K.push(0, 0, 0, 0, HP); K.push(0, 0, 0, (i * PI) / 2); K.torus(0, 0, 0, 0.32, 0.1, 6, 6, HP); K.pop(); K.pop(); K.pop(); }
      for (const [a, b] of [[0.5, 0.1], [1.3, 0.5], [-0.6, 0.55]]) { K.m(0x58b060); K.lathe(a, rim - 0.08, Math.min(b, hd - 0.5), [[0.24, 0], [0, 0.01]], 10, { arc: 5.6 }); }
      K.m(0xffa0c0); K.ball(0.5, rim - 0.02, 0.1, 0.09, 0.07, 0.09, 6, 4);
      B.pool(0, 0.03, hd + 0.8, hw, 1.6, 0x50c0ff, 0.25);
    }, { force: true, blob: false });
    B.light(cx, 1.8, r.z0 + depth + 0.8, 7, 0x50b8ff, 0.55);
    f.paint((P) => { P.disc(lp.x, lp.z + 0.3, 2.0, '#8ad0e8'); P.ring(lp.x, lp.z + 0.3, 2.0, 0.12, '#ffffff'); P.ring(lp.x, lp.z + 0.3, 1.5, 0.06, '#ffffff'); });
    const ox = east ? r.x0 + 1.8 : r.x1 - 1.8, os = east ? 'w' : 'e';
    f.wall('n' + os, 1.7, 1.0, () => p.healMachine(B), { want: ox });
    f.wall(os, 2.2, 0.5, () => p.shelfUnit(B, 2.2, 1.6, { fill: 'goods', col: C.white, cols: [0xc890f0, 0xffa060, 0x80d0a0, 0x80c0f0] }), { at: 0.45 });
    f.walls(2, os + 's', 1.3, 1.3, (K, i) => { p.petBed(K, 0, 0, [0xf08aa0, 0x70b0f0][i]); }, { spread: [0.75, 0.2], round: true, off: 0.3 });
    f.walls(2, 's' + os, 0.9, 0.9, (K, i) => p.incubator(B, [0x70c890, 0xf08060][i]), { spread: [0.5, 0.6], round: true, gap: 0.2 });
    f.near(lp.x + (east ? 2.6 : -2.6), lp.z + 1.8, 1.0, 0.5, (K) => { p.bowl(K, -0.25, 0, 0x4a90d8); p.bowl(K, 0.25, 0, 0xf07a8a); }, { rad: 2, solid: false, blob: false });
    f.isle(east ? 0.75 : 0.25, 0.82, 1.0, 1.0, (K) => { // beach ball
      const cs = [0xf05a4a, 0xffffff, 0x4a90e8, 0xffffff, 0xf0c040, 0xffffff];
      cs.forEach((c, i) => { K.gl(c); K.lathe(0, 0.4, 0, Array.from({ length: 9 }, (_, k) => { const a = -HP + (k / 8) * PI; return [Math.max(0, Math.cos(a) * 0.4), Math.sin(a) * 0.4]; }), 3, { a0: (i / 6) * TAU, arc: TAU / 6, crease: -1 }); });
    }, { round: true, aisle: 0, gap: 1, rad: 2.5, col: [0.8, 0.8] });
    f.fill(2, [[1.8, 1.8, (K) => { // play pen
      K.cl(0xffe0a0); K.cyl(0, 0, 0, 0.9, 0.9, 0.06, 20); p.petBed(K, -0.2, -0.15, 0x90d0a0, 0.5); p.ball(K, 0.5, 0.2, 0.35, 0.14, 0xf0c040); p.pouf(K, 0.45, -0.4, 0xf0a0c0);
    }, R1], [1.6, 0.9, (K) => { K.gl(C.white); K.b(0, 0, 0, 1.6, 0.8, 0.9, 0.08, { ao: 0.3 }); K.cl(0x90d8e8); K.b(0, 0.8, 0, 1.5, 0.12, 0.8, 0.05); K.cl(0xffffff); K.puff(-0.5, 0.98, 0, 0.35, 0.14, 0.6, 0.5, 10); K.gl(0xf07a8a); K.fr(0, 0.45, 0.455, 0.4, 0.12); K.fr(0, 0.45, 0.456, 0.12, 0.4); }]], { aisle: 1.3, gap: 1.3 });
    f.line(2, os + 's', [[1.8, 0.7, () => p.aquarium(B, 1.8)], [1.3, 1.3, (K) => p.petBed(K, 0, 0, 0xf0c060), { round: true }]]);
    plants(f, [east ? 'sw' : 'se', east ? 'se' : 'sw'], [0, 0, 3, 4]);
  },

  lift(f, F) {
    const { B, r } = f, sec = r.spot('secretary');
    f.onWall(f.feature(sec ? 7.5 : 4, sec ? r.cx + 3 : r.cx - 3.5, 2.4), (K, ft) => {
      const n = ft.w >= 7 ? 2 : 1, h = Math.min(2.7, ft.h - 1.0);
      K.m(C.navy, FX.marble); K.b(0, 0, 0.05, ft.w, ft.h, 0.1, 0.02);
      K.au(); K.b(0, ft.h - 0.02, 0.1, ft.w + 0.1, 0.12, 0.3, 0.03);
      for (let i = 0; i < n; i++) B.at((i - (n - 1) / 2) * 3.6, 0, 0.22, 0, () => {
        liftDoor(B, 0, { w: 2.0, h, no: F.no, up: i === 0, col: '#ff9070' });
        if (r.spot('lift')) staffLiftState(B, 0, 2.0, h, F.no, i === 0);
      });
      if (r.spot('lift')) p.namePlate(B, 'STAFF LIFT', 0, ft.h - 0.45, Math.min(2.6, ft.w - 0.4), 0.12);
      r.zone([ft.x - ft.w / 2, r.z0, ft.x + ft.w / 2, r.z0 + 2.2], 'liftfront');
    });
    if (sec) {
      // a desk beside the secretary, leaving her front open for conversation
      const side = sec.x < r.cx ? -1 : 1;
      f.near(sec.x + side * 2.3, sec.z - 0.4, 2.2, 1.1, () => reception(B, 2.3), { rad: 2, st: 0.25, s: 1, skip: ['secretary', 'door'], where: (c) => Math.hypot(Math.max(0, Math.abs(c.x - sec.x) - 1.1), Math.max(0, Math.abs(c.z - sec.z) - 0.55)) > 0.9 && r.doors.every((d) => d.horiz || c.z + 0.6 < d.a0 + 0.3 || c.z - 0.6 > d.a1) });
      f.wall('n', 2.4, 0.6, () => p.credenza(B, 2.4), { want: sec.x, max: 2 });
    }
    r.disc(r.cx, r.cz + (sec ? 0.5 : 1), 2.4, 'medal');
    f.paint((P) => { P.logo(r.cx, r.cz + (sec ? 0.5 : 1), Math.min(2.4, r.d * 0.18)); });
    loungeSet(f, sec ? 0.2 : 0.8, sec ? 0.75 : 0.6, 0x8a3a4a, { w: 2.2, modern: true, col2: 0xe8e0d0, rug: '#d8c8a8', edge: '#8a3a4a', place: { aisle: 1.6, gap: 1.4 } })
      || f.wall('wes', 2.4, 1.0, (K) => p.loungeSeat(K, 2.4, 0x8a3a4a));
    f.wall('nwe', 1.3, 1.3, () => p.sculpture(B, 1), { at: 0.92 });
    f.fill(sec ? 1 : 2, [nook(B, 0x8a3a4a), [1.3, 1.0, () => p.vitrine(B, 1.3, 1.0, p.exhibit(1), { col: C.navy })]], { aisle: 1.4, gap: 1.5 });
    f.wall('wes', 2.2, 0.6, (K) => p.bench(K, 2.2, C.navy), { at: 0.2 });
    f.wall('s', 2.6, 0.55, (K) => p.trough(K, 2.6, 0.55, 0.5, C.navy, { flowers: [0xffffff, 0xffc0d0] }), { at: sec ? 0.75 : 0.2 });
    plants(f, ['nw', 'ne', 'sw', 'se'], [1, 0, 3, 3]);
  },

  exec(f) {
    const { B, r } = f, v = r.nth, rugc = v % 2 ? '#2f5a50' : '#7a2e3a', lea = v % 2 ? 0x3a5a50 : 0x6a3a2a;
    const pic = f.onWall(f.feature(3, v % 2 ? r.x1 - 4 : r.cx), (K, ft) => {
      K.wd(C.walnut); K.b(0, 0, 0.04, ft.w, ft.h - 0.05, 0.08, 0.02);
      const h = Math.min(2.2, ft.h - 1.6); p.painting(B, 0, Math.max(1.1 + h / 2, ft.h * 0.56), v % 2 ? h * 1.4 : h * 0.8, h, v % 2 ? 'art2' : 'portrait');
    });
    const clearOfPic = (c) => !(pic && c.side === 'n' && Math.abs(c.x - pic.x) < pic.w / 2 + 1.2);
    let d = null;
    for (const [u, w] of v % 2 ? [[0.62, 0.3], [0.75, 0.35], [0.4, 0.3]] : [[0.5, 0.28], [0.3, 0.3], [0.7, 0.3]]) {
      d = f.near(f.X(u), f.Z(w), 3.2, 3.6, () => { B.at(0, 0, -0.3, 0, () => p.execDesk(B, 2.8)); for (const s of [-1, 1]) p.chair(B, s * 0.75, 1.25, PI + s * 0.25, lea, { tip: s > 0 }); }, { rad: 4, gap: 1.0, col: [2.8, 1.15, -0.3], blob: [2.8, 1.2, -0.3], s: 1.15 });
      if (d) break;
    }
    d ||= f.near(r.cx, r.cz, 2.8, 2.6, () => B.at(0, 0, 0.6, 0, () => p.execDesk(B, 2.6)), { rad: 9, st: 0.75, gap: 0.8, col: [2.6, 1.15, 0.6], blob: [2.6, 1.2, 0.6], s: 1.05, rys: [0, HP, -HP] });
    f.rug(d, 0.9, 0.7, rugc, '#e0b860', { inner: true, pat: 'rgba(255,230,180,.12)' });
    f.walls(4, 'nwe', 2.2, 0.5, () => p.shelfUnit(B, 2.2, 2.2, { fill: 'books', col: C.walnut, wood: true }), { gap: 0.1, spread: [0.1, 0.9, 0.25, 0.7], where: (c) => clearOfPic(c) && !(c.side === 'n' && r.wallAt(c.x)?.ext && c.a > r.x0 + 3.5 && c.a < r.x1 - 3.5) });
    loungeSet(f, v % 2 ? 0.25 : 0.3, 0.75, lea, { w: 2.2, chairs: 0xc8a878, rug: '#c8b090', edge: rugc, place: { aisle: 1.6, gap: 1.4 } })
      || seat(f, 'wes', 2.2, lea, { at: 0.75 });
    f.wall('ewn', 2.6, 0.75, () => (v % 2 ? p.aquarium(B, 2.6) : p.credenza(B, 2.6)), { at: 0.75, where: clearOfPic });
    f.wall('wens', 0.9, 0.9, (K) => p.globe(K), { at: 0.6, round: true, off: 0.3 });
    f.wall('swe', 1.3, 1.0, () => p.vitrine(B, 1.3, 1.0, p.exhibit(4), { col: C.walnut, gh: 0.85 }), { at: 0.8 });
    f.fill(2, [v % 2 ? [3, 3, () => p.roundTable(B, 0.9, 4, 0xe8e0d0, lea), { round: true, col: [1.8, 1.8], blob: [2, 2], s: 1.05 }] : nook(B, 0x8a4a3a), [1.3, 1.3, () => p.sculpture(B, 1)]], { aisle: 1.4, gap: 1.4 });
    f.corners(['ne', 'nw'], 0.6, () => p.floorLamp(B), { round: true });
    plants(f, ['se', 'sw', 'nw']);
  },

  lounge(f) {
    const { B } = f;
    const barAt = (w) => [w, 2.0, () => B.at(0, 0, -0.5, 0, () => p.bar(B, w)), { at: 0.8, col: [w, 0.9, -0.5], blob: [w, 1, -0.5], s: 1.05 }];
    const [bw, bd, bf, bo] = barAt(3.3);
    f.wall('n', bw, bd, bf, bo) || f.near(f.X(0.78), f.Z(0.25), bw, bd, bf, { ...bo, rad: 4, gap: 1 });
    const pn = f.isle(0.3, 0.72, 2.2, 3.0, () => B.at(0, 0, -0.3, 0, () => p.piano(B)), { ry: 0.5, aisle: 1.5, gap: 1.5, col: [1.7, 2.2, -0.3] });
    if (pn) f.paint((P) => P.roundRug(pn.x, pn.z, 2.3, '#2f4f86'));
    loungeSet(f, 0.68, 0.55, 0xd8a040, { w: 2.4, chairs: 0x3f6a9a, rug: '#e8dcc4', edge: '#3f6a9a', pat: 'rgba(63,106,154,.15)', place: { aisle: 1.6, gap: 1.4 } });
    f.isle(0.3, 0.3, 2.6, 1.4, (K) => {
      for (const s of [-1, 1]) B.at(s * 0.85, 0, 0, -s * HP, () => p.armchair(K, 0x3f8a80));
      K.wd(C.walnut); K.b(0, 0, 0, 0.6, 0.6, 0.6, 0.03); B.flat(art('chess'), 0, 0.605, 0, 0.5, 0.5);
    }, { aisle: 1.4, gap: 1.2, rad: 4 });
    f.wall('nwe', 2.6, 0.75, () => p.aquarium(B, 2.6), { at: 0.15 });
    f.wall('ews', 2, 0.5, () => p.shelfUnit(B, 2, 1.4, { fill: 'books', col: C.walnut, wood: true }), { at: 0.4 });
    f.fill(2, [nook(B, 0xc86a5a), [1.6, 1.6, (K) => { p.coffeeTable(K, 0.45); for (let i = 0; i < 3; i++) p.pouf(K, Math.cos(i * 2.1) * 0.85, Math.sin(i * 2.1) * 0.85, [0xd8a040, 0x3f8a80, 0xc86a5a][i]); }, { round: true, col: [1, 1] }]], { aisle: 1.3, gap: 1.3 });
    f.corners(['nw', 'ne'], 0.6, () => p.floorLamp(B));
    plants(f, ['sw', 'se', 'ne', 'nw'], [0, 1, 4, 3]);
  },

  padroom(f) {
    const { B, r } = f, pad = r.pads[0], [px, pz] = pad ? pad.at : [r.cx, r.cz];
    f.paint((P) => {
      P.disc(px, pz, 4.2, '#2c3254');
      for (let i = 0; i < 3; i++) P.ring(px, pz, 2.6 + i * 0.7, 0.08, i % 2 ? '#b090ff' : '#60d8ff', 0.7);
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; P.glowLine([[px + Math.cos(a) * 4.2, pz + Math.sin(a) * 4.2], [px + Math.cos(a) * 12, pz + Math.sin(a) * 12]], 0.08, '#6a70e0', 0.5); }
    });
    r.disc(px, pz, 3.6, 'ring');
    screenWall(f, 4.4, 'warpmap', px, 3);
    // emitter pylons around the pad
    const pylon = (K) => {
      K.m(C.ink, FX.metal); K.cyl(0, 0, 0, 0.5, 0.42, 0.4, 6);
      K.gl(C.pearl); K.cyl(0, 0.4, 0, 0.26, 0.16, 2.0, 6);
      for (let i = 0; i < 4; i++) { K.au(); K.cyl(0, 0.7 + i * 0.42, 0, 0.36 - i * 0.03, 0.36 - i * 0.03, 0.1, 10, { bottom: true }); }
      K.br(0x80d8ff, 2, K.R()); K.ball(0, 2.65, 0, 0.24, 0.3, 0.24, 10, 8);
      B.fxFlat(8, 0, 0.03, 0, 1.4, 1.4, 0x60a0ff, 0.6);
    };
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + PI / 6, x = px + Math.cos(a) * 4.3, z = pz + Math.sin(a) * 3.6;
      if (z > pz + 1.5 && Math.abs(x - px) < 3) continue; // keep the view of the pad open
      f.near(x, Math.max(z, r.z0 + 0.7), 1, 1, pylon, { rad: 1.2, round: true, skip: ['ring'], gap: 1.5, col: [0.9, 0.9], s: 1 });
    }
    // overhead halo, high enough to stay out of the way
    B.K.au(); B.K.ring(px, 3.6, pz, 1.7, 0.09, seg(36, 20), 6);
    B.K.e(0x80d8ff, 1.8, FX.flow); B.K.ring(px, 3.5, pz, 1.55, 0.05, seg(36, 20), 4);
    B.fxTube(1, px, 0.1, pz, 1.2, 1.6, 3.5, 0x8070ff, 0.3, 20);
    f.walls(2, 'n', 1.6, 1.6, (K, i) => p.tank(B, i ? 0xb080ff : 0x50c8ff, 0.55, 1.8, 1), { spread: [0.1, 0.9], round: true, col: [1.4, 1.4] });
    f.wall('ew', 3, 1.9, () => B.at(0, 0, -0.5, 0, () => p.consoleDesk(B, 3, { pics: ['warpmap', 'pc2', 'servers'], mode: 3 })), { at: 0.5, col: [3, 0.9, -0.5], blob: [3, 0.9, -0.5] });
    f.walls(2, 's', 2.4, 1.0, () => p.rack(B, 3, { h: 1.1, glow: 0xb080ff }), { spread: [0.15, 0.85] });
    f.wall('we', 1.6, 1.0, () => p.rack(B, 2, { h: 1.8, glow: 0xb080ff }), { at: 0.85 });
  },

  board(f, F) {
    const { B, r } = f, boss = r.spot('giovanni') || { x: r.cx, z: r.cz }, pres = r.spot('president');
    const len = Math.min(10, r.d - 10);
    // keep the duelling floor open
    r.zone([boss.x - 5.5, r.z0 + 1, boss.x + 5.5, r.z1], 'arena');
    f.paint((P, g) => {
      P.inlay(boss.x, r.cz, 9, r.d, '#26365e');
      for (const s of [-1, 1]) { P.inlay(boss.x + s * 4.3, r.cz, 0.14, r.d, '#d8a848'); P.inlay(boss.x + s * 4.0, r.cz, 0.05, r.d, '#d8a848'); }
      const cz = boss.z + 2.5;
      P.disc(boss.x, cz, 3.75, '#d8a848'); P.disc(boss.x, cz, 3.6, '#1c2a4c');
      g.strokeStyle = 'rgba(216,168,72,.5)'; g.lineWidth = 0.06;
      for (let z = r.z0 + 1; z < r.z1; z += 1.5) for (const s of [-1, 1]) { g.beginPath(); g.moveTo(boss.x + s * 4.8, z); g.lineTo(boss.x + s * 5.1, z + 0.3); g.lineTo(boss.x + s * 4.8, z + 0.6); g.lineTo(boss.x + s * 4.5, z + 0.3); g.closePath(); g.stroke(); }
    });
    // The floor number, readable while the HUD is hidden: a great inlay before Giovanni
    // and two low plaques behind the president for the closer conversation camera.
    const mz = boss.z + 2.5;
    B.at(boss.x, 0.014, mz, 0, () => B.poly(grandNo(F.no, true), circlePts(3.55, 48), 0, 1, 0.95), -HP);
    (r.clean ||= []).push([boss.x, mz, 3.8]);
    for (const s of [-1, 1]) {
      const x = boss.x + s * Math.min(9, r.w / 2 - 4);
      const t = f.near(x, r.cz + 0.5, len + 1.8, 4.2, () => {
        p.confTable(B, len, 2.2, { top: 0x4a2c24, chair: 0x23283a, high: true, inlay: 0xffc860, round: 0.9 });
        for (const k of [-0.3, 0, 0.3]) p.vase(B.K, k * len, 0.82, 0, [0xffffff, 0xfff0d0, 0xffd860], C.gold, 1.3);
      }, { ry: HP, rad: 3, gap: 1, col: [len, 2.2], blob: [len, 2.4], s: 1.1 });
      f.rug(t, 0.9, 0.6, '#8a94a8', '#26365e', { r: 1.2, inner: true });
      // flanking plinths with the company colours
      f.near(boss.x + s * 6.2, r.z0 + 1.3, 1.4, 1.4, () => p.sculpture(B, 1.15), { rad: 1.5, skip: ['arena'] });
      f.near(boss.x + s * 6.2, r.z1 - 1.2, 1.4, 1.2, () => p.vitrine(B, 1.4, 1.2, p.exhibit(s < 0 ? 5 : 0), { col: C.navy }), { rad: 1.5, skip: ['arena'] });
      f.walls(2, s < 0 ? 'w' : 'e', 3, 0.6, (K) => p.trough(K, 3, 0.6, 0.55, C.navy), { spread: [0.3, 0.7] });
    }
    // gilded crest over the panorama
    const wl = r.wallAt(r.cx);
    if (wl) B.at(r.cx, 0, r.z0, 0, (K) => {
      const y = wl.h - 0.9;
      K.m(C.navy, FX.marble); K.box(0, y, 0.25, 7.4, 1.9, 0.3, { b: 0.06 });
      K.au(); K.box(0, y, 0.22, 7.7, 2.15, 0.26, { b: 0.05 });
      B.decal(art('logo'), 0, y, 0.41, 7.0, 1.75, 1, 1.15);
      for (const s of [-1, 1]) { K.m(C.navy, FX.marble); K.b(s * 4.6, 0, 0.3, 0.9, wl.h, 0.6, 0.05, { ao: 0.3 }); K.au(); for (const o of [-0.25, 0.25]) K.q(s * 4.6 + o, 0.3, 0.61, 0.07, wl.h - 0.6, 0.04); K.b(s * 4.6, 0, 0.3, 1.1, 0.4, 0.8, 0.04); }
    });
    if (wl) for (const s of [-1, 1]) r.takeFace(r.cx + s * 4.6 - 0.6, r.cx + s * 4.6 + 0.6);
    if (pres) {
      // the chairman's seat waits behind him
      const cz = Math.max(r.z0 + 0.8, pres.z - 2.6);
      f.put(1.2, 1.0, pres.x, cz, 0, () => B.at(0, 0, 0, 0, () => p.chair(B, 0, 0, 0, 0x7a2a3a, { high: true }), 0, 0, 1.35), { force: true, col: [0.9, 0.8] });
      f.paint((P) => { P.disc(pres.x, pres.z, 2.3, '#d8a848'); P.disc(pres.x, pres.z, 2.15, '#6a2434'); P.ring(pres.x, pres.z, 1.8, 0.06, '#d8a848'); });
      holdCell(B, pres.x, pres.z);
      r.clean.push([pres.x, pres.z, 3]);
      if (wl) B.at(pres.x, 0, r.z0, 0, (K) => {
        K.m(C.navy, FX.marble); K.b(0, 0, 0.2, 8.4, 2.5, 0.3, 0.03);
        K.au(); K.box(0, 2.5, 0.2, 8.5, 0.1, 0.36, { b: 0.02 });
        for (const s of [-1, 1]) { K.box(s * 2.4, 1.3, 0.38, 3.1, 1.65, 0.1, { b: 0.03 }); B.decal(grandNo(F.no), s * 2.4, 1.3, 0.44, 2.95, 1.475, 1, 1.15); }
      });
    }
    plants(f, ['nw', 'ne', 'sw', 'se'], [1, 1, 3, 3]);
    B.light(boss.x, 4, boss.z, 12, 0xffe0c0, 0.25);
  },
};

/** Energy cell around the captive president. */
function holdCell(B, x, z) {
  const L = (B.cell = new Layer(77)), R = 1.7, H = 2.7, n = 6;
  B.on(L, (K) => {
    for (const k of L.all) k.push(x, 0, z);
    K.m(0x2a2c38, FX.metal); K.lathe(0, 0, 0, [[R + 0.25, 0], [R + 0.2, 0.12], [R - 0.1, 0.12], [R - 0.15, 0]], n, { a0: 0 });
    K.lathe(0, H, 0, [[R - 0.1, 0], [R + 0.2, 0], [R + 0.2, 0.25], [R - 0.1, 0.25], [R - 0.1, 0]], n);
    K.e(0xff3020, 2, FX.breathe); K.lathe(0, 0.12, 0, [[R + 0.12, 0.005], [R, 0.005]], n); K.lathe(0, H + 0.25, 0, [[R + 0.12, 0.005], [R, 0.005]], n);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, b = ((i + 1) / n) * TAU, ax = Math.cos(a) * R, az = Math.sin(a) * R, bx = Math.cos(b) * R, bz = Math.sin(b) * R;
      K.mt(0x4a4e60); K.cyl(ax, 0, az, 0.11, 0.09, H + 0.3, 6);
      K.m(C.red, FX.gloss); K.cyl(ax, 0.1, az, 0.16, 0.14, 0.3, 6); K.cyl(ax, H - 0.3, az, 0.14, 0.16, 0.3, 6);
      K.e(0xff4030, 2.2); K.ball(ax, H + 0.4, az, 0.1, 0.1, 0.1, 8, 6);
      B.quadTo(B.fxSet(7, 0xff3828, az + bz > 1 ? 0.45 : 1.0, 5, 0, i * 0.1), [[ax, 0.12, az], [bx, 0.12, bz], [bx, H, bz], [ax, H, az]]);
    }
    B.fxFlat(3, 0, 0.04, 0, 3.4, 3.4, 0xff2010, 0.5);
    // lock box facing the room
    K.m(0x2a2c38, FX.metal); K.b(R + 0.55, 0, 0.5, 0.5, 1.2, 0.4, 0.05);
    B.decal(art('rmark'), R + 0.55, 0.9, 0.705, 0.4, 0.4, 1, 1.2);
    K.e(0xff4030, 2, FX.breathe); K.top(R + 0.55, 1.21, 0.5, 0.3, 0.2);
    for (const k of L.all) k.pop();
  });
  B.cellAt = [x, z];
  B.light(x, 1.8, z + 1, 7, 0xff3020, 0.8, { cell: true });
}

/** Fill the plain wall panels the shell left. */
export function dressPanels(B, r) {
  const k = r.kind; let i = r.i;
  for (const pn of r.panels) {
    const avail = pn.h - 1.55; if (avail < 0.7 || pn.w < 1.2) continue;
    // skip panels hidden behind tall furniture
    if (r.items.some((it) => it.b[1] < pn.z + 0.6 && it.b[0] < pn.x + 0.6 && it.b[2] > pn.x - 0.6 && it.h > 1.3)) continue;
    const y = 1.1 + avail / 2, w = Math.min(pn.w - 0.4, 2.6, avail * 1.7), h = Math.min(avail - 0.1, w * 0.62);
    i++;
    B.at(pn.x, 0, pn.z, 0, () => {
      const m = i % 4;
      if (k === 'vault') { B.K.mt(0x707c90); B.K.box(0, y, 0.06, w + 0.1, h + 0.1, 0.08); B.decal(art('deposit'), 0, y, 0.105, w, h); }
      else if (k === 'servers' || k === 'padroom') p.wallScreen(B, 0, y, w, h, k === 'servers' ? ['servers', 'pc2'][i % 2] : 'warpmap', 4);
      else if (k === 'security') p.wallScreen(B, 0, y, w, h, ['cctv', 'worldmap'][i % 2], 4);
      else if (k === 'lab') m % 2 ? p.wallScreen(B, 0, y, w, h, 'dna', 3) : p.painting(B, 0, y, w, h, i % 4 ? 'white' : 'blueprint', C.chrome);
      else if (k === 'archive') { B.K.mt(0x6a7a90); B.K.box(0, y, 0.1, w, h, 0.16); for (let j = 0; j < 3; j++) B.decal(art('binders'), 0, y + (j - 1) * (h / 3), 0.185, w - 0.1, h / 3 - 0.08); }
      else if (m === 0) p.statusScreen(B, 0, y, w, Math.min(h, w * 0.5625), 'welcome', i % 8 ? 'alert' : 'hacked');
      else if (k === 'exec' || k === 'lounge' || k === 'lift' || k === 'lobby' || k === 'gallery') p.painting(B, 0, y, w, h, 'art' + (i % 5));
      else if (m === 1) { const s = Math.min(1.1, avail / 1.2); p.poster(B, -0.55 * s, y, i, s); if (pn.w > 2.2) p.poster(B, 0.55 * s, y, i + 1, s); }
      else if (m === 2) p.painting(B, 0, y, w * 0.85, h, k === 'canteen' ? 'art0' : 'notice', C.wood);
      else if (k === 'care') p.wallScreen(B, 0, y, w, h, 'care', 3);
      else { p.wallClock(B, -w * 0.3, y + 0.1, Math.min(0.4, h / 2)); p.painting(B, w * 0.2, y, Math.min(1.2, w * 0.5), h * 0.9, 'art' + (i % 5), C.navy); }
    });
  }
}
