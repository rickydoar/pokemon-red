import { css } from '../../../../../../hd/rooms/civic/paint.js';
import { C, FX, PI, HP, TAU } from '../../../scene/silph/kit.js';
import { art, floorNo } from '../../../scene/silph/art.js';
import * as p from '../../../scene/silph/props.js';
import { pic, title } from './art.js';
import * as q from './props.js';

// Recipes for the room kinds of the added floors.

const hex = css;
const TIGHT = { aisle: 1.2, gap: 1.2, s: 1.1 };
const ROUND = { round: true, ...TIGHT };
const con = (B, w, pics, col) => [w, 1.8, () => B.at(0, 0, -0.45, 0, () => p.consoleDesk(B, w, { pics, col })), { col: [w, 0.9, -0.45], blob: [w, 0.9, -0.45], s: 1.05 }];
const wall = (f, sides, [w, d, fn, o], more = {}) => f.wall(sides, w, d, fn, { ...o, ...more });
const hero = (f, w, d, fn, o = {}) => f.put(w, d, f.r.src.hero[0], f.r.src.hero[1], o.ry || 0, fn, { force: true, ...o });
const shield = (r, ft) => { if (ft) (r.shield ||= []).push([ft.x - ft.w / 2, ft.x + ft.w / 2]); return ft; };
const clean = (r, x, z, rad) => (r.clean ||= []).push([x, z, rad]);

function plants(f, F, list = ['nw', 'ne', 'sw', 'se']) {
  f.corners(list, 0.8, (K, c) => p.planter(K, 0, 0, 1.2, F.pot || C.white, c[0] === 's' ? 3 : 1, F.leaf[0]), { s: 1 });
}

/** A feature on the north wall: a coloured backing with one picture. `alt` replaces it once the tower is free. */
function feature(f, F, w, ratio, img, o = {}) {
  return shield(f.r, f.onWall(f.feature(w + 0.8, o.want ?? f.r.cx), (K, ft) => {
    const B = f.B;
    K.m(o.back ?? F.ink, o.fx ?? FX.gloss); K.b(0, 0, 0.04, ft.w, ft.h - 0.05, 0.08, 0.02);
    K.au(); for (const s of [-1, 1]) K.q(s * (ft.w / 2 - 0.06), 0, 0.09, 0.08, ft.h - 0.05, 0.05);
    const lo = o.lo ?? 1.0, h = Math.min((ft.w - 0.8) / ratio, ft.h - lo - 0.4), ww = h * ratio, y = lo + (ft.h - lo - 0.2) / 2;
    const st = { z: 0.08, mode: o.mode ?? 1, frame: o.frame, wood: o.wood };
    if (o.alt) { q.board(B, 0, y, ww, h, o.alt, st); B.on(B.rocket, () => B.decal(img, 0, y, 0.185, ww, h, st.mode, 1.1)); }
    else q.board(B, 0, y, ww, h, img, st);
    if (o.glow) B.halo(0, y, 0.3, ww * 0.7, h, o.glow, 0.12);
  }));
}
const titleWall = (f, F, want, w = 5.2) => feature(f, F, w, 4, title(F), { want, lo: 1.3, frame: F.accent });

function medal(f, F, x, z, r = 2) {
  f.r.disc(x, z, r, 'medal'); clean(f.r, x, z, r);
  f.paint((P) => { P.disc(x, z, r, hex(F.accent)); P.disc(x, z, r - 0.18, hex(F.ink)); P.ring(x, z, r - 0.35, 0.06, '#f0d080'); P.label(F.no, x, z + 0.1, r * (F.no.length > 2 ? 0.85 : 1.05), '#ffffff'); });
}
const nook = (B, col) => [2.6, 1.2, (K) => { for (const s of [-1, 1]) B.at(s * 0.85, 0, 0, -s * HP, () => p.armchair(K, col)); p.coffeeTable(K, 0.38, C.pearl, C.walnut); }, { rys: [0, HP] }];

export const ROOMS = {
  foyer(f, F) {
    const { B, r } = f, door = r.doors[0], lift = r.spot('lift'), down = r.portals[0];
    const far = lift.x < r.cx ? 1 : -1, mx = down.x, mz = r.cz + 0.2;
    medal(f, F, mx, mz, 1.9);
    if (door) r.lane(down.x, down.z, door.x, door.z, 1.6, 'lane');
    const side = far > 0 ? 'e' : 'w';
    // the number again, on whichever stretch of wall is free
    f.onWall(shield(r, f.feature(2.6, r.cx + far * 5, 1.8)), (K, ft) => {
      K.gl(F.accent); K.b(0, 0, 0.04, ft.w, ft.h - 0.05, 0.08, 0.02);
      const s = Math.min(1.9, ft.h - 0.7, ft.w - 0.4); B.decal(floorNo(F.no), 0, ft.h / 2 + 0.05, 0.09, s, s, 1, 1.15);
    });
    f.wall(side, 2.6, 1.0, (K) => p.loungeSeat(K, 2.6, F.accent), { at: 0.45 });
    f.wall(side, 2.4, 0.6, (K) => p.trough(K, 2.4, 0.6, 0.55, F.ink, { pal: F.leaf[0], flowers: [0xffffff, F.accent] }), { at: 0.85 });
    f.wall(far > 0 ? 'w' : 'e', 1.3, 0.9, () => p.vitrine(B, 1.3, 0.9, p.exhibit(F.level), { col: F.ink }), { at: 0.6 });
    f.wall('n', 0.8, 0.5, () => p.kiosk(B, 'worldmap'), { want: r.cx + far * 5 });
    f.wall('s', 2.2, 0.55, (K) => p.bench(K, 2.2, F.ink), { at: far > 0 ? 0.15 : 0.85 });
    plants(f, F);
  },

  // ---------- 2F
  showroom(f, F) {
    const { B, r } = f, [hx, hz] = r.src.hero;
    hero(f, 4.6, 4.6, () => q.showpiece(B), { round: true });
    r.disc(hx, hz, 3.6, 'hero'); clean(r, hx, hz, 4);
    f.paint((P) => {
      P.rug(-16, -5.5, 3.4, 13, '#c83a34', '#f0c060', { r: 0.05, inner: true });
      P.logo(-16, -9, 1.5, '#f0c060', '#8a2028');
      P.disc(hx, hz, 4.6, '#f2d2b0'); P.ring(hx, hz, 4.6, 0.25, '#d8483c'); P.disc(hx, hz, 3.3, '#c83a34'); P.ring(hx, hz, 3.1, 0.1, '#f0c060');
      for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; P.glowLine([[hx + Math.cos(a) * 3.5, hz + Math.sin(a) * 3.5], [hx + Math.cos(a) * 4.3, hz + Math.sin(a) * 4.3]], 0.1, '#e8a040', 0.3); }
    });
    feature(f, F, 7.5, 512 / 192, pic('sale'), { want: hx, lo: 1.2, glow: 0xffa060, frame: C.gold });
    titleWall(f, F, r.x0 + 5);
    f.walls(6, 'n', 2.4, 0.55, (K, i) => p.shelfUnit(B, 2.4, 1.5, { fill: 'balls', col: C.white, v: i }), { gap: 0.1, s: 1.1 });
    [[-12, -9], [-12, -5.5], [-1.2, -11.5], [-1.5, -3], [-19.5, -3.5]].forEach(([x, z], i) => f.near(x, z, 1.2, 1.2, () => q.plinth(B, i, 0.8 + (i % 2) * 0.3), { ...ROUND, rad: 2.5, s: 1.2 }));
    f.near(-12.5, -12.3, 2.0, 1.4, () => q.pyramid(B), { ...TIGHT, rad: 1.5 });
    f.near(-20, -7.5, 2.6, 1.0, () => q.gondola(B, 2.6, 3), { ...TIGHT, rad: 1.5, ry: HP });
    f.near(-8.5, -0.8, 2.0, 1.4, () => q.pyramid(B), { ...TIGHT, rad: 1.5, aisle: 0, gap: 0.8 });
    // pennants strung along the north wall
    for (let i = 0; i < 30; i++) { const x = r.x0 + 0.6 + i * ((r.w - 1.2) / 29), y = 4.55 - Math.sin(((i % 10) / 10) * PI) * 0.35; B.K.gl(q.POP[i % 6]); B.K.face([[x - 0.25, y, r.z0 + 0.7], [x, y - 0.5, r.z0 + 0.7], [x + 0.25, y, r.z0 + 0.7]], [0, 0, 1]); }
    f.walls(3, 'w', 2.4, 0.55, (K, i) => p.shelfUnit(B, 2.4, 1.6, { fill: i % 2 ? 'goods' : 'balls', col: 0xc84a40, v: i + 1 }), { gap: 0.2 });
    f.line(4, 'se', [[2.6, 0.55, (K) => p.trough(K, 2.6, 0.55, 0.5, 0xc84a40, { flowers: [0xffffff, 0xffc040] })], [1.3, 0.9, (K, i) => p.vitrine(B, 1.3, 0.9, p.exhibit(i), { col: 0x8a2a2a })]]);
    plants(f, F, ['ne', 'se']);
  },
  sales(f, F) {
    const { B, r } = f;
    feature(f, F, 3.6, 2, pic('leaders'), { want: r.x0 + 3, mode: 3 });
    for (const [u, v, c] of [[0.3, 0.75, 0xe0604a], [0.75, 0.7, 0xf0a040], [0.3, 0.3, 0xe0604a]]) {
      const it = f.isle(u, v, 3.6, 3.0, () => p.deskPod(B, 2, { screen: c, chair: 0x5a3030 }), { ...TIGHT, rad: 3, col: [3.6, 1.8], blob: [3.6, 1.8], s: 1.0 });
      f.rug(it, 0.4, 0.3, '#e8c8a8', '#c8604a');
    }
    f.line(5, 'new', [[1.5, 0.75, () => B.at(-0.15, 0, 0, 0, () => p.copier(B))], [2.2, 0.6, (K) => { p.cabinet(K, 2.2, 1.0, 0xd8a888); p.trophy(K, 0.5, 1.0, 0, 1.6); p.papers(K, -0.5, 1.0, 0, 4); }], [2.1, 0.6, () => p.whiteboard(B, 2)], [0.5, 0.5, () => p.cooler(B)]]);
    plants(f, F, ['se', 'sw']);
  },
  stock(f) {
    const { B, r } = f;
    f.walls(4, 'we', 3, 1.0, () => q.racking(B, 3, 2.2), { s: 1, gap: 0.3 });
    f.fill(3, [[1.6, 1.3, (K, i) => p.pallet(K, 2), { ry: 0.2 }], [1.6, 1.0, (K) => { p.cardboard(K, -0.4, 0, 0, 0.75, 0.1); p.cardboard(K, 0.42, 0, 0.05, 0.7, -0.15); p.cardboard(K, -0.35, 0.56, 0, 0.6, 0.4); }]], TIGHT);
    f.paint((P) => { P.frame([r.x0 + 2, r.z0 + 1.5, r.x1 - 2, r.z1 - 1.5], 0, 0.15, '#e8b030'); });
  },

  // ---------- 3F
  studio(f, F) {
    const { B, r } = f, [hx, hz] = r.src.hero;
    hero(f, 3.6, 3.6, () => q.mobile(B), { round: true });
    clean(r, hx, hz, 3.5);
    f.paint((P, g) => {
      for (let i = 0; i < 6; i++) { g.fillStyle = hex(q.POP[i]); g.globalAlpha = 0.55; g.beginPath(); g.moveTo(hx, hz); g.arc(hx, hz, 3.6, (i / 6) * TAU, ((i + 1) / 6) * TAU); g.fill(); }
      g.globalAlpha = 1; P.ring(hx, hz, 3.6, 0.15, '#ffffff'); P.disc(hx, hz, 2.3, '#fff6ec');
      for (let i = 0; i < 9; i++) { g.globalAlpha = 0.5; P.disc(r.x0 + 2 + ((i * 0.618) % 1) * (r.w - 4), r.z0 + 2 + ((i * 0.382 + 0.2) % 1) * (r.d - 4), 0.5 + (i % 3) * 0.35, hex(q.POP[i % 6])); }
      g.globalAlpha = 1;
    });
    feature(f, F, 7, 512 / 192, pic('mood'), { want: hx - 2, lo: 1.2, mode: 0, wood: true, frame: C.oak, back: 0xf4e4f0 });
    titleWall(f, F, r.x1 - 4);
    [[-3, -10], [-3, -5.5], [-2.5, -1.5], [17, -10], [17.5, -7.5]].forEach(([x, z], i) => f.near(x, z, 1.8, 1.8, () => q.draftTable(B, i), { ...TIGHT, rad: 2, col: [1.7, 1.0, -0.1], blob: [1.7, 1.1], s: 1.15 }));
    [[7.5, -2], [0, -1.2], [-0.5, -11.3]].forEach(([x, z], i) => f.near(x, z, 1.2, 1.0, () => q.easel(B, i), { ...TIGHT, rad: 2, ry: (i - 1) * 0.4, s: 1.2 }));
    f.near(18, -1, 2.4, 2.4, () => q.beanbags(B, 1), { ...ROUND, rad: 2, col: [1.8, 1.8] });
    f.near(9.5, -4.5, 2.4, 2.4, () => q.beanbags(B, 3), { ...ROUND, rad: 1.5, col: [1.8, 1.8] });
    f.near(14, -11.5, 1.3, 1.1, () => q.printer3d(B, q.POP[4]), { ...TIGHT, rad: 1.5 });
    f.near(8, -0.8, 1.8, 1.8, () => q.draftTable(B, 5), { ...TIGHT, rad: 1.5, col: [1.7, 1.0, -0.1], blob: [1.7, 1.1], s: 1.15 });
    f.fill(3, [[1.2, 1.0, (K, i) => q.easel(B, i + 1), { ry: 0.3 }], [2.4, 2.4, (K, i) => q.beanbags(B, i), { round: true, col: [1.8, 1.8] }], [1.8, 1.8, (K, i) => q.draftTable(B, i + 1), { col: [1.7, 1.0, -0.1], blob: [1.7, 1.1] }]], TIGHT);
    f.walls(4, 'nwe', 2.4, 0.6, () => q.swatches(B, 2.4), { spread: [0.15, 0.4, 0.7, 0.9] });
    f.line(3, 'swe', [[2.2, 0.5, () => p.shelfUnit(B, 2.2, 1.2, { fill: 'goods', col: C.oak, wood: true, cols: q.POP })], [2.1, 0.6, () => p.whiteboard(B, 2)]]);
    plants(f, F, ['nw', 'ne', 'sw']);
  },
  models(f, F) {
    const { B, r } = f;
    f.walls(3, 'nw', 1.3, 1.1, (K, i) => q.printer3d(B, q.POP[i * 2]), { spread: [0.85, 0.3, 0.6], gap: 0.5 });
    const t = f.isle(0.75, 0.4, 2.4, 1.4, (K) => {
      K.wd(C.oak); K.b(0, 0.8, 0, 2.4, 0.08, 1.4, 0.02, { skip: '' }); K.m(C.ink); for (const s of [-1, 1]) K.q(s, 0, 0, 0.1, 0.8, 1.1);
      K.m(0x4a9a70); K.top(0, 0.885, 0, 2.2, 1.2);
      for (let i = 0; i < 5; i++) q.bigBall(K, -0.8 + i * 0.4, 1.05, (i % 2) * 0.5 - 0.25, 0.17, q.POP[i], i);
    }, { ...TIGHT, rad: 3 });
    f.rug(t, 0.6, 0.6, '#d8c8f0', '#8a60c8');
    f.line(3, 'wes', [[2.2, 0.5, () => p.shelfUnit(B, 2.2, 1.5, { fill: 'balls', col: C.white, v: 3 })], [1.3, 0.9, () => p.vitrine(B, 1.3, 0.9, p.exhibit(2))]]);
    plants(f, F, ['ne']);
  },
  photo(f, F) {
    const { B, r } = f;
    const ft = shield(r, f.onWall(f.feature(5, r.x0 + 2.5, 1.8), (K, ft) => {
      const w = ft.w - 0.2, h = ft.h - 0.2;
      B.decal(pic('backdrop'), 0, h / 2, 0.06, w, h, 1, 1.0);
      K.m(0x60b868); K.top(0, 0.012, 1.3, w, 2.6);
    }));
    if (ft) {
      f.put(1.2, 1.2, ft.x, r.z0 + 1.4, 0, () => q.plinth(B, 4, 0.7), { force: true, round: true });
      for (const s of [-1, 1]) f.near(ft.x + s * 2.2, r.z0 + 3.6, 0.8, 0.8, () => q.softbox(B), { rad: 1.5, ry: PI + s * 0.7, gap: 0.5, s: 1 });
      f.near(ft.x + 0.5, r.z0 + 4.6, 0.8, 0.8, () => q.camera(B), { rad: 1.5, ry: PI, gap: 0.5, s: 1.2 });
    }
    f.line(3, 'es', [[2.4, 1.0, (K) => p.sofa(K, 2.4, 0xa868e0, 0xf5b030)], [2, 0.5, () => p.shelfUnit(B, 2, 1.3, { fill: 'boxes', col: C.white, box: 0xc8a8e8 })]]);
  },

  // ---------- 4F
  court(f, F) {
    const { B, r } = f, [hx, hz] = r.src.hero, W = 15, D = 9;
    r.zone([hx - W / 2 + 0.5, hz - D / 2 + 0.5, hx + W / 2 - 0.5, hz + D / 2 - 0.5], 'court'); clean(r, hx, hz, 5); clean(r, hx - 5, hz, 4); clean(r, hx + 5, hz, 4);
    f.paint((P, g) => {
      P.inlay(hx, hz, W + 1.4, D + 1.4, '#2f6ab0', 0.3);
      P.inlay(hx - W / 4, hz, W / 2, D, '#4aa868'); P.inlay(hx + W / 4, hz, W / 2, D, '#3f9c60');
      g.strokeStyle = '#ffffff'; g.lineWidth = 0.18; g.strokeRect(hx - W / 2, hz - D / 2, W, D);
      g.beginPath(); g.moveTo(hx, hz - D / 2); g.lineTo(hx, hz + D / 2); g.stroke();
      P.disc(hx, hz, 2.0, '#ffffff'); P.disc(hx, hz, 1.82, '#e8483c');
      g.fillStyle = '#f4f4f4'; g.beginPath(); g.arc(hx, hz, 1.82, 0, PI); g.fill();
      g.fillStyle = '#2a2e3a'; g.fillRect(hx - 1.85, hz - 0.14, 3.7, 0.28); P.disc(hx, hz, 0.6, '#2a2e3a'); P.disc(hx, hz, 0.4, '#ffffff');
      for (const s of [-1, 1]) { g.strokeStyle = '#ffffff'; g.lineWidth = 0.14; g.strokeRect(hx + s * 5.5 - 1, hz - 1.5, 2, 3); }
    });
    const lk = r.spot('look');
    feature(f, F, 6, 512 / 192, pic('score'), { alt: pic('score2'), want: lk.x + 4, lo: 1.3, mode: 3, frame: 0xf0c040 });
    titleWall(f, F, 1.5, 4.6);
    for (const s of [1]) f.near(hx + s * 11, hz - 6, 1.4, 1.0, () => q.target(B), { rad: 2, ry: -s * 0.6, s: 1.2, gap: 0.8 });
    [[-11, 0], [10.8, -2.5], [10.5, -5.8]].forEach(([x, z], i) => f.near(x, z, 1, 1, () => q.dummy(B, [0x3a78d8, 0xe8604a, 0xf0a030][i]), { ...ROUND, rad: 2, s: 1.25 }));
    f.wall('s', 5, 1.8, () => q.bleacher(B, 5), { at: 0.25, s: 1 }) || f.wall('s', 3.5, 1.8, () => q.bleacher(B, 3.5), { at: 0.75, s: 1 });
    f.wall('s', 3.5, 1.8, () => q.bleacher(B, 3.5, 0x40a868), { at: 0.7, s: 1 });
    f.line(4, 'nwe', [[1.5, 0.9, () => q.ballCart(B)], [2.2, 0.6, () => q.weights(B)], [2, 0.5, (K) => q.cones(K)], [2.4, 0.6, (K) => p.bench(K, 2.4, 0x3a78d8)]]);
    plants(f, F, ['ne', 'sw']);
  },
  supply(f, F) {
    const { B, r } = f, h = r.spot('supply');
    feature(f, F, 4.5, 3, pic('supply'), { want: h.x + 1, lo: 2.2, back: 0xd0ecd8, frame: 0x40a868 });
    f.put(2.3, 1.3, h.x + 2.8, r.z0 + 0.9, 0, () => q.racking(B, 2.2, 2.0), { force: true });
    f.paint((P) => { P.roundRug(h.x + 3, h.z + 4, 2.4, '#c8e4d0', '#40a868'); P.logo(h.x + 3, h.z + 4, 1.5, '#40a868', '#c8e4d0'); });
    for (const z of [-4.5, -2.3, -0.2]) f.put(1.1, 2.2, r.x0 + 1.3, z, HP, () => q.racking(B, 2.0, 2.2), { force: true });
    f.put(1.3, 1.3, -20, -0.6, 0, (K) => { p.cardboard(K, 0, 0, 0, 1.0, 0.2); p.cardboard(K, 0, 0.75, 0, 0.7, -0.2); }, { force: true, round: true });
    f.put(0.9, 0.9, -22, -0.2, 0, (K) => p.crate(K, 0, 0, 0, 0.85, 0x3a78d8), { force: true, round: true });
    f.line(3, 'se', [[1.5, 0.9, () => q.ballCart(B)], [2, 0.5, () => p.shelfUnit(B, 2, 1.3, { fill: 'goods', col: C.white })], [0.9, 0.9, (K) => p.crate(K, 0, 0, 0, 0.85, 0x40a868), { round: true }]]);
  },
  lockers(f, F) {
    const { B } = f;
    feature(f, F, 3.4, 2, pic('types'), { lo: 2.4, mode: 0, wood: true });
    f.walls(6, 'new', 2.5, 0.6, (K, i) => p.lockers(K, 5, [0x3a78d8, 0x40a868, 0xe8a030][i % 3]), { gap: 0.1, s: 1.05 });
    f.fill(2, [[2.4, 0.6, (K) => p.bench(K, 2.4, 0xc89060)], [1.5, 0.9, () => q.ballCart(B)]], TIGHT);
    f.wall('s', 2.2, 0.6, () => q.weights(B), { at: 0.7 });
  },

  // ---------- 5F
  works(f, F) {
    const { B, r } = f, [hx, hz] = r.src.hero;
    hero(f, 8, 2.4, () => B.at(0, 0, 0.4, 0, () => q.conveyor(B, 8)), {});
    f.paint((P) => { P.inlay(hx, hz, 10, 4.2, '#5a6070'); for (const s of [-1, 1]) P.stripes(hx, hz + s * 2.1, 10, 0.3); });
    feature(f, F, 5, 2, pic('proto'), { want: hx, lo: 1.6, mode: 3 });
    titleWall(f, F, r.x0 + 3.5, 4.4);
    f.near(-17.5, -9.5, 2.3, 2.3, () => p.robotArm(B), { ...ROUND, rad: 2.5, s: 1.3 });
    f.near(-3, -11.5, 2.3, 2.3, () => p.robotArm(B), { ...ROUND, rad: 2, s: 1.2, ry: 2 });
    f.walls(3, 'wn', 2.6, 0.9, () => q.workbench(B, 2.6), { spread: [0.2, 0.5, 0.9] });
    f.near(-8, -1.6, 2.6, 0.9, () => q.workbench(B, 2.6), { ...TIGHT, rad: 2 });
    f.near(-18.5, -6, 1.6, 1.3, (K) => p.pallet(K, 2), { ...TIGHT, rad: 1.5 });
    f.line(4, 'swe', [[2.1, 1.1, (K) => p.crateStack(K, 0xd88a30)], [1.6, 1.3, (K) => p.pallet(K, 2)], [2.4, 0.5, () => p.shelfUnit(B, 2.4, 1.3, { fill: 'balls', col: C.slate })]]);
  },
  test(f, F) {
    const { B, r } = f, [hx, hz] = r.src.hero;
    hero(f, 3.8, 3.8, () => q.testRig(B), { round: true });
    f.paint((P) => { P.disc(hx, hz, 3.2, '#3a3450'); P.ring(hx, hz, 3.2, 0.25, '#e8b030'); P.ring(hx, hz, 2.6, 0.1, '#c080ff', 0.7); });
    feature(f, F, 3.6, 2, art('warpmap'), { want: hx, mode: 3, lo: 1.4 });
    f.walls(3, 'n', 1.6, 1.6, (K, i) => p.tank(B, i % 2 ? 0xffa040 : 0xc080ff, 0.55, 1.8, i % 2), { spread: [0.08, 0.25, 0.42], round: true, col: [1.4, 1.4], s: 1 });
    wall(f, 'e', con(B, 2.4, ['dna', 'pc2'], 0x8a80a8), { at: 0.6 });
    f.wall('s', 2.6, 0.9, () => q.workbench(B, 2.6), { at: 0.15 });
    f.fill(2, [[2.1, 1.1, (K) => p.crateStack(K, 0x7a60a8)], [1.6, 1.6, () => p.tank(B, 0x60c0ff, 0.55, 1.3, 1), { round: true }]], TIGHT);
  },

  // ---------- 6F
  core(f, F) {
    const { B, r } = f, [hx, hz] = r.src.hero;
    hero(f, 4.8, 4.8, () => q.dataCore(B), { round: true });
    f.paint((P) => {
      P.disc(hx, hz, 3.6, '#16202e'); P.ring(hx, hz, 3.5, 0.12, '#40f0b0', 0.8); P.ring(hx, hz, 3.0, 0.06, '#40c0ff', 0.8);
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + 0.26, c = Math.cos(a), s = Math.sin(a); P.glowLine([[hx + c * 3.6, hz + s * 3.6], [hx + c * 4.6, hz + s * 4.6], [hx + c * 4.6 + Math.sign(c) * 9, hz + s * 4.6]], 0.08, i % 2 ? '#30d0a0' : '#3090e0', 0.6); }
    });
    feature(f, F, 6.5, 512 / 192, pic('core'), { want: hx, lo: 1.4, mode: 3, glow: 0x30e0b0 });
    titleWall(f, F, r.x1 - 4, 4.4);
    for (const [x, z] of [[6.5, -8], [7.5, -4.5], [-6, -10]]) f.near(x, z, 3.2, 1.0, () => p.rack(B, 4, { two: true, h: 1.7, glow: 0x40f0b0 }), { ...TIGHT, rad: 2 });
    f.walls(8, 'new', 2.4, 1.0, (K, i) => p.rack(B, 3, { glow: i % 2 ? 0x40f0b0 : 0x40b8ff }), { gap: 0.1, s: 1 });
    f.walls(2, 's', 1.8, 1.0, () => q.coolerUnit(B), { spread: [0.2, 0.85], s: 1 });
  },
  ops(f, F) {
    const { B, r } = f;
    feature(f, F, 4, 2, art('servers'), { want: r.x0 + 3, mode: 4, lo: 1.6 });
    wall(f, 'n', con(B, 3.6, ['servers', 'pc2', 'worldmap']), { at: 0.25 });
    wall(f, 'e', con(B, 3, ['pc2', 'servers']), { at: 0.5 });
    f.walls(2, 'se', 2.4, 1.0, () => p.rack(B, 3, { h: 1.2, glow: 0x40f0b0 }), { spread: [0.7, 0.9] });
    f.paint((P) => P.frame(r.b, 1.5, 0.1, '#40d0a0'));
  },
  tapes(f) {
    const { B } = f;
    f.walls(5, 'nws', 2.85, 0.8, () => q.tapeDrive(B, 3), { gap: 0.2, s: 1, where: (c) => c.side !== 's' });
    f.fill(2, [[2.4, 1.0, () => p.rack(B, 3, { two: true, h: 1.4, glow: 0xffb040 })], [1.8, 1.0, () => q.coolerUnit(B)]], TIGHT);
    f.line(3, 's', [[2.4, 0.5, () => p.shelfUnit(B, 2.4, 1.2, { fill: 'boxes', col: 0x6a7a90, box: 0x4a8a80 })], [1.8, 1.0, () => q.coolerUnit(B)]]);
  },

  // ---------- 8F
  promenade(f, F) {
    const { B, r } = f, lk = r.spot('look');
    f.paint((P) => P.rug(r.cx, r.cz, r.w - 1, 3, '#2f5a48', '#e0b860', { r: 0.05, inner: true, pat: 'rgba(255,230,180,.12)' }));
    feature(f, F, 5, 3.2, pic('honour'), { alt: pic('honour2'), want: lk.x, lo: 0.9, mode: 0, wood: true, back: 0x5a3a2c, fx: FX.slat });
    for (let i = 0; i < 9; i++) {
      const at = (i + 0.5) / 9, k = i % 3;
      if (k === 0) f.wall('n', 0.9, 0.9, (K) => q.bust(K), { at, max: 1.5, s: 1 });
      else if (k === 1) f.wall('s', 2.2, 0.55, (K) => p.bench(K, 2.2, 0x2f5a48), { at, max: 1.5, s: 1 });
      else f.wall('s', 2.4, 0.55, (K) => p.trough(K, 2.4, 0.55, 0.5, C.walnut, { pal: 'ginkgo' }), { at, max: 1.5, s: 1 });
    }
    plants(f, F, ['nw', 'ne']);
  },
  suite(f, F) {
    const { B, r } = f, [hx, hz] = r.src.hero;
    const ft = shield(r, f.feature(3.6, hx, 2.4));
    f.onWall(ft, () => q.fireplace(B, ft));
    if (ft) { r.claim([ft.x - 1.9, r.z0, ft.x + 1.9, r.z0 + 1.2], { x: ft.x, z: r.z0 + 0.6, h: 3 }); B.cols.push(['r', ft.x, r.z0 + 0.6, 1.9, 0.6, 0]); }
    hero(f, 3.6, 1.3, () => B.at(0, 0, 0.4, 0, () => p.execDesk(B, 3.2)), { ry: 0 });
    f.paint((P) => P.rug(hx, hz, 6.5, 5, '#7a2e3a', '#e0b860', { inner: true, pat: 'rgba(255,230,180,.12)' }));
    f.walls(3, 'nwe', 2.2, 0.5, () => p.shelfUnit(B, 2.2, 2.2, { fill: 'books', col: C.walnut, wood: true }), { spread: [0.05, 0.5, 0.8] });
    f.fill(2, [nook(B, 0x2f5a48), [0.9, 0.9, (K) => p.globe(K), { round: true }]], TIGHT);
    f.wall('e', 2.6, 0.75, () => p.aquarium(B, 2.6), { at: 0.6 });
    f.corners(['nw', 'se'], 0.6, () => p.floorLamp(B));
  },
  library(f) {
    const { B } = f;
    f.walls(8, 'nwe', 2.4, 0.55, () => p.shelfUnit(B, 2.4, 2.3, { fill: 'books', col: C.walnut, wood: true }), { gap: 0.05, s: 1.05 });
    const t = f.isle(0.4, 0.6, 2.8, 2.8, () => q.readingTable(B), { ...TIGHT, col: [2.6, 1.2], blob: [2.6, 1.3] });
    f.rug(t, 0.8, 0.5, '#2f5a48', '#e0b860', { inner: true });
    f.fill(1, [nook(B, 0x7a2e3a)], TIGHT);
    f.wall('s', 0.9, 0.9, (K) => p.globe(K), { at: 0.2, round: true });
  },

  // ---------- 9F
  garden(f, F) {
    const { B, r } = f, [hx, hz] = r.src.hero;
    hero(f, 6, 6, () => q.pond(B), { round: true });
    clean(r, hx, hz, 5); clean(r, hx - 5, hz, 4); clean(r, hx + 5, hz, 4);
    f.paint((P, g) => {
      P.inlay(r.cx, r.cz, r.w - 2.4, r.d - 2.4, '#7aa860', 3);
      g.strokeStyle = '#e0d4b8'; g.lineWidth = 2.6; g.lineJoin = g.lineCap = 'round'; g.beginPath();
      r.src.lane.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); g.moveTo(hx, hz); g.lineTo(r.x0, -7); g.moveTo(hx, hz); g.lineTo(-7, 0); g.stroke();
      P.disc(hx, hz, 4.4, '#e0d4b8'); P.ring(hx, hz, 4.4, 0.2, '#b8a888');
    });
    const bar = r.spot('barista');
    feature(f, F, 3.6, 3, pic('coffee'), { want: bar.x, lo: 2.2, wood: true, back: 0x6a4a38, fx: FX.slat });
    f.put(4, 1, bar.x, r.z0 + 0.8, 0, () => q.coffeeBar(B, 4), { force: true });
    titleWall(f, F, hx + 1, 5);
    [[-1.5, 0], [8.5, 0], [-1.5, -11.5], [9.5, -11.3]].forEach(([x, z], i) => f.near(x, z, 1.6, 1.6, (K) => { K.wd(0xa87850); K.cyl(0, 0, 0, 0.8, 0.8, 0.5, 14); q.tree(K, 0, 0.45, 0, 0.75, ['ginkgo', 'green', 'blossom', 'warm'][i]); }, { ...ROUND, rad: 2, s: 1 }));
    [[-1.2, -4], [8.8, -3.5]].forEach(([x, z]) => f.near(x, z, 0.7, 0.7, () => q.lantern(B), { rad: 1.5, round: true, gap: 0.6, s: 1.1 }));
    f.walls(6, 'nwse', 3, 1.0, (K, i) => q.bed(B, 3, 1.0, i % 2 ? 'fern' : 'green'), { s: 1 });
    f.fill(2, [[2.2, 2.2, () => p.cafeTable(B, 0x4a8a6a), { round: true, col: [1.4, 1.4], blob: [1.6, 1.6], s: 1 }]], TIGHT);
    f.walls(2, 'se', 2.2, 0.6, (K) => p.bench(K, 2.2, 0xa87850), { spread: [0.4, 0.6] });
  },
  nap(f, F) {
    const { B, r } = f, h = r.spot('heal');
    feature(f, F, 4, 3, pic('nap'), { want: r.cx, lo: 2.0, back: 0x4a4a90, frame: 0xb0a0ff });
    f.put(1.8, 2.7, h.x - 2.6, r.z0 + 1.7, 0, () => q.napPod(B), { force: true });
    f.put(1.8, 2.7, h.x + 2.8, r.z0 + 1.7, 0, () => q.napPod(B, 0x60a0c8), { force: true });
    f.paint((P) => { P.roundRug(r.cx, r.cz + 2, 2.6, '#6a60a8', '#d8d0ff'); for (let i = 0; i < 14; i++) P.disc(r.x0 + 1 + ((i * 0.618) % 1) * (r.w - 2), r.z0 + 1 + ((i * 0.414) % 1) * (r.d - 2), 0.08, '#fff0b0', 0.8); });
    f.wall('w', 1.8, 2.7, () => q.napPod(B, 0xd080b0), { at: 0.85, s: 1 });
    f.near(-17.5, -3.8, 2.4, 2.4, () => q.beanbags(B, 2), { ...ROUND, rad: 1.5, col: [1.8, 1.8] });
    f.corners(['se', 'sw'], 0.6, () => p.floorLamp(B));
  },
  games(f) {
    const { B, r } = f;
    f.paint((P) => { for (let i = 0; i < 24; i++) P.disc(r.x0 + ((i * 0.618) % 1) * r.w, r.z0 + ((i * 0.382) % 1) * r.d, 0.25 + (i % 3) * 0.15, hex(q.POP[i % 6]), 0.4); });
    f.walls(6, 'nw', 0.95, 0.9, (K, i) => q.arcade(B, q.POP[i]), { spread: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6], gap: 0.1, s: 1.15 });
    f.isle(0.6, 0.65, 3, 1.8, () => q.pingPong(B), TIGHT);
    f.fill(1, [[2.4, 2.4, () => q.beanbags(B, 2), { round: true, col: [1.8, 1.8] }]], TIGHT);
  },

  // ---------- 10F
  checkpoint(f, F) {
    const { B, r } = f;
    f.paint((P) => {
      P.inlay(0, r.cz, 4, r.d, '#39445a'); for (const s of [-1, 1]) P.stripes(s * 2.2, r.cz, 0.35, r.d);
      P.label('STOP', 0, r.cz + 1, 1.3, '#f0c040');
    });
    feature(f, F, 6, 4, pic('gate'), { want: -8, lo: 1.4, frame: 0xf0b830 });
    titleWall(f, F, 8, 5);
    for (const s of [-1, 1]) {
      f.put(2.1, 0.9, s * 4, -3, 0, () => q.scanner(B), { force: true, col: [2.1, 0.8] });
      f.put(3.4, 1.2, s * 8.5, -3.5, 0, () => q.xray(B), { force: true });
      for (let i = 0; i < 3; i++) if (s > 0 || i > 0) f.near(s * (7 + i * 2), 1.8, 1.1, 1.4, () => q.turnstile(B), { rad: 1, gap: 0.5, s: 1, col: [0.4, 1.4] });
    }
    f.line(4, 'nws', [[2.5, 0.6, (K) => p.lockers(K, 5, 0x5a6478)], [0.6, 0.6, () => q.camPole(B), { round: true }], [2.2, 0.6, (K) => p.bench(K, 2.2, 0x5a6478)]]);
  },
  command(f, F) {
    const { B, r } = f, [hx, hz] = r.src.hero;
    hero(f, 3.4, 3.4, () => q.holoTower(B), { round: true });
    f.paint((P) => { P.disc(hx, hz, 3, '#1c2436'); P.ring(hx, hz, 3, 0.12, '#ffb040', 0.6); P.ring(hx, hz, 2.4, 0.06, '#50b0ff', 0.6); });
    feature(f, F, 4.4, 2, art('cctv'), { want: hx - 3, lo: 1.8, mode: 4 });
    feature(f, F, 3.6, 2, pic('tower'), { want: 1.2, lo: 1.8, mode: 3 });
    wall(f, 'n', con(B, 4, ['cctv', 'worldmap', 'servers']), { want: hx - 3 });
    wall(f, 'n', con(B, 2.4, ['servers', 'cctv']), { want: 1.5 });
    wall(f, 'e', con(B, 3, ['cctv', 'pc0']), { at: 0.5 });
    const [cw, cd, cf, co] = con(B, 3, ['cctv', 'servers', 'worldmap']);
    f.near(5, -15, cw, cd, cf, { ...co, ...TIGHT, rad: 2 });
    f.near(-7.5, -13.5, cw, cd, cf, { ...co, ...TIGHT, rad: 2 });
    f.walls(4, 'wse', 2.4, 1.0, () => p.rack(B, 3, { h: 1.4, glow: 0xffb040 }), { spread: [0.3, 0.8, 0.85, 0.6], s: 1 });
  },
  armoury(f) {
    const { B, r } = f;
    f.walls(5, 'nwe', 2.5, 0.6, (K) => p.lockers(K, 5, 0x4a5468), { gap: 0.1 });
    f.fill(3, [[2.1, 1.1, (K) => p.crateStack(K, 0x4a5468)], [1.2, 1.0, (K) => p.safe(K, 1.2)]], TIGHT);
    f.paint((P) => { for (const d of r.doors) P.stripes(d.x - d.nx * 0.5, d.z - d.nz * 0.5, d.horiz ? d.len : 0.5, d.horiz ? 0.5 : d.len); });
  },
};
