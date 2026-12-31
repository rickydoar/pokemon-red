import { fbm, smooth } from '../../../../../../core.js';
import { F, mul, mix, PI, HP, cnt, ART, Q } from '../../../scene/manor-kit.js';
import { blot, runs } from '../../../scene/manor-shell.js';
import { PAINT } from '../../../scene/manor-art.js';
import * as P from '../../../scene/manor-props.js';
import { C, f, sci } from '../../../scene/manor-props.js';

// Furniture and fittings shared by the upper floors of the mansion.

export const SHELL = { floor: 0x7a5a44, pass: 3, passCol: 0x6a5e58, wall: 0x9a8a78, dado: C.woodD, trim: 0x3e2a22, cap: 0x2e2628, core: 0x5a4c48, mass: 0x241c1e, massY: 0.5, passWall: { wall: 0x7a6a60, wallFx: F.brick, burn: 0.3 } };
export const low = { tall: false };
export const rug = (a, b, c, d) => ART.rug(a, b, c, d);
export const border = (col, inset = 0.8, w = 0.3) => (g, [x0, z0, x1, z1]) => { g.strokeStyle = col; g.lineWidth = w; g.strokeRect(x0 + inset, z0 + inset, x1 - x0 - inset * 2, z1 - z0 - inset * 2); };
export const win = (R, side, w, o) => R.wall(side, w, () => P.window_(R, o));
export const pic = (R, side, w, key, paint, y = 2.5, pw = 1.3, ph = 1.6, o) => R.wall(side, w, () => P.portrait(R, key, paint, y, pw, ph, o));
export const lampW = (R, side, w, lit = true) => R.wall(side, w, () => P.sconce(R, 0, 2.3, lit));
export const ivyW = (R, side, w, width = 2, h = 2.8, pal) => R.wall(side, w, () => P.ivy(R, 0, R.H - 0.1, width, h, pal));
export const creepW = (R, side, w, pal) => R.wall(side, w, () => P.creeper(R, 0, R.H - 0.2, pal));
export const heap = (R, x, z, r = 1.1) => R.round(x, z, r * 0.8, () => { P.rubble(R.K, 0, 0, r, r * 0.6, 14); P.timber(R.K, [-r, 0.2, -0.3], [r * 0.8, r * 0.7, 0.4], 0.3); }, { age: 0.1 });
export const col = (R, x, z, h, broken) => R.tall(x, z, () => R.round(x, z, 0.5, () => P.column(R.K, h, 0.36, C.stone, broken), { age: 0.1 }));
export const candles = (R, x, z, k = 1.1) => R.round(x, z, 0.35, () => P.floorCandelabra(R, k));
export const palm = (R, x, z) => R.round(x, z, 0.45, () => P.pottedPalm(R, 1.3));
export const sheet = (R, x, z, w = 1.6, h = 1.2, d = 1.2, ry = 0) => R.put(x, z, ry, w * 0.9, d * 0.9, () => P.sheeted(R.K, w, h, d, 0x847c74));
export const trunk = (R, x, z, ry = 0, c = 0x6a4a30) => R.put(x, z, ry, 1.3, 0.75, () => f.chest(R.K, 1.3, 0.8, 0.75, c));
export const crates = (R, x, z) => R.round(x, z, 0.75, () => { P.crate(R.K, 1, 0x9a7048); R.K.push(0.1, 1, 0, 0.4); P.crate(R.K, 0.7, 0x8a6440); R.K.pop(); });

const SERIF = '"Georgia", "DejaVu Serif", serif';
const plaque = (label, sub) => (g, w, h) => {
  g.fillStyle = '#3a2420'; g.fillRect(-6, -6, w + 12, h + 12);
  g.strokeStyle = '#d8b060'; g.lineWidth = h * 0.05; g.strokeRect(h * 0.08, h * 0.08, w - h * 0.16, h * 0.84);
  g.fillStyle = '#f0d090'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `bold ${h * (sub ? 0.5 : 0.62)}px ${SERIF}`; g.fillText(label, w / 2, h * (sub ? 0.42 : 0.53), w * 0.85);
  if (sub) { g.font = `bold ${h * 0.15}px ${SERIF}`; g.fillText(sub, w / 2, h * 0.77, w * 0.85); }
};
/** Brass floor number on a wall and inlaid in the floor. */
export function floorSign(R, side, w, label, sub) { pic(R, side, w, 'fs' + label, plaque(label, sub), 2.6, 1.9, 1.3, { lamp: true, mode: 1, k: 0.8 }); }
export function floorMark(R, x, z, label) { R.flat('fm' + label, plaque(label), x, 0.035, z, 2.4, 1.4, { px: 192, k: 1.1 }); }

function flight(K, w, n, rise, run, c = C.stone, runner) {
  for (let i = 0; i < n; i++) {
    const y = (i + 1) * rise, z = -i * run;
    K.s(K.vary(c, 0.05), 'stone'); K.box(0, y / 2 - 0.3, z - run / 2, w, y + 0.6, run, { b: 0.02, skip: 'y', ao: 0.3 });
    if (runner) { K.s(runner, 'cloth'); K.box(0, y + 0.01, z - run / 2 + 0.03, w * 0.55, 0.02, run + 0.08, { b: 0 }); K.box(0, y - rise / 2, z + 0.03, w * 0.55, rise, 0.02, { b: 0 }); }
  }
}
export function rail(K, a, b, n = 8, c = C.woodD) {
  K.s(c, 'wood'); K.beam([a[0], a[1] + 1, a[2]], [b[0], b[1] + 1, b[2]], 0.14, 0.12);
  for (let i = 0; i <= n; i++) { const t = i / n; K.s(C.iron, 'plain', F.metal); K.box(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + 0.5, a[2] + (b[2] - a[2]) * t, 0.06, 1, 0.06, { b: 0 }); }
  for (const p of [a, b]) { K.s(c, 'wood'); K.box(p[0], p[1] + 0.6, p[2], 0.26, 1.2, 0.26); K.s(C.brass, 'plain', F.metal); K.ball(p[0], p[1] + 1.32, p[2], 0.14); }
}

/** Stairs climbing north out of a room whose north wall is at z. */
export function stairsUp(R, x, z, glow = 0xffb070) {
  const K = R.K;
  K.s(C.stoneD, 'stone'); K.box(x, -0.3, z - 0.4, 4.6, 0.6, 1, { b: 0 });
  K.push(x, 0, z - 0.6);
  flight(K, 4.2, 12, 0.26, 0.5, 0xa89a88, 0x6a2a34);
  for (const s of [-1, 1]) { rail(K, [s * 2.0, 0.26, -0.2], [s * 2.0, 3.12, -5.8], 10); K.s(0x6a5e58, 'masonry'); K.box(s * 2.5, 1.3, -3.3, 0.6, 3.8, 6.6, { b: 0.03, ao: 0.4 }); }
  K.s(C.stoneD, 'stone'); K.box(0, 1.26, -7.5, 5.6, 3.72, 3, { b: 0 });
  K.s(C.woodD, 'wood'); for (const s of [-1, 1]) K.box(s * 1.7, 4.7, -8.6, 0.45, 3.2, 0.5, { b: 0.05 }); K.box(0, 6.4, -8.6, 4, 0.45, 0.6, { b: 0.05 });
  K.lit(glow, 0.7, F.soft); K.box(0, 4.65, -8.8, 3, 3, 0.1, { b: 0 });
  K.pop();
  R.glow(x, 4.7, z - 8.6, glow, 3.6, 0.45, 0.05); R.light(x, z, glow, 1.8, 8, true);
  R.flat('exit', PAINT.exit, x, 0.03, z + 1.1, 3, 1.3, { px: 128, ry: PI });
}

/** Stairs falling away through a wall gap. dir 1 runs south, -1 north. */
export function stairsDown(R, x, z, dir, glow = 0xffa060, n = 10, stone = 0x8a8078, rise = 0.25, run = 0.5) {
  const K = R.K, len = n * run, drop = n * rise;
  K.s(mul(stone, 0.8), 'stone'); K.box(x, -0.3, z + dir * 0.5, 4.6, 0.6, 1, { b: 0 });
  for (let i = 0; i < n; i++) {
    K.s(mul(K.vary(stone, 0.05), 1 - (i / n) * 0.5), 'stone'); K.box(x, -rise * (i + 1) - 0.5, z + dir * (1 + run / 2 + i * run), 4.4, 1, run, { b: 0.02 });
  }
  K.s(0x54484a, 'masonry');
  for (const s of [-1, 1]) K.box(x + s * 2.5, (0.8 - drop - 1.5) / 2, z + dir * (len / 2 + 2), 0.6, drop + 2.3, len + 4, { b: 0.03 });
  K.box(x, (0.8 - drop - 1.5) / 2, z + dir * (len + 4.2), 5.6, drop + 2.3, 0.6, { b: 0.03 });
  K.s(mul(stone, 0.5), 'stone'); K.box(x, -drop - 0.5, z + dir * (len + 2.5), 4.4, 1, 3.2, { b: 0 });
  R.glow(x, -drop + 1, z + dir * (len + 1.5), glow, 3.8, 0.55, 0.1); R.light(x, z, glow, 1.5, 7, true);
  R.flat('exit', PAINT.exit, x, 0.03, z - dir * 1.0, 3, 1.3, { px: 128, ry: dir > 0 ? 0 : PI });
}

/** Writing desk with a loose note. Its collider comes from the layout. */
export function noteDesk(R, [x, z], ry = 0, cover = 0x3a5a80) {
  const K = R.K;
  R.put(x, z, ry, 2, 1.2, () => {
    sci.desk(K, 2.1, 1.25, 0.95, C.wood, C.woodD);
    K.s(0x4a3a50, 'cloth'); K.box(0, 0.96, 0, 1.5, 0.02, 1.0, { b: 0 });
    R.at(0, 1.04, 0.08, 0, () => {
      K.s(cover, 'cloth'); K.box(0, 0.02, 0, 1.0, 0.05, 0.72, { b: 0.015 });
      K.s(0xe8dcc0); K.box(0, 0.07, 0, 0.92, 0.06, 0.64, { b: 0.01 });
      R.cloth('note', ART.notes, 1.45, 10, 1, (u, v) => [(u - 0.5) * 0.9, 0.105 + Math.sin(Math.abs(u - 0.5) * 2 * PI * 0.8) * 0.05, (0.5 - v) * 0.62], { mode: 1, k: 0.8, px: 192 });
    }, 0.18);
    P.candle(R, -0.82, 0.95, -0.3, 0.3); f.paperStack(K, 0.8, 0.95, -0.25, 4);
    K.s(0x2a3040, 'plain', F.gloss); K.cyl(0.82, 0.95, 0.25, 0.08, 0.07, 0.12, 8);
    R.glow(0, 1.35, 0.05, 0xc8e0ff, 1.1, 0.22, 0.1);
    R.fx(3, 6, 0, 1.2, 0.05, 0xd0e4ff, 0.07, { a: 1.3, b: 0.5, k: 1.8 });
    R.light(0, 0.4, 0xffd8a0, 1.0, 4.5);
  }, { solid: false, age: 0.1, soot: 0.1 });
}

/** Four-poster bed with its head at -Z. */
export function bed(R, w = 2.2, l = 2.8, c = C.red, canopy = true) {
  const K = R.K;
  K.s(C.woodD, 'wood'); K.box(0, 0.35, 0, w, 0.3, l, { b: 0.04 });
  K.box(0, 0.9, -l / 2, w + 0.1, 1.5, 0.14, { b: 0.05 }); K.box(0, 0.55, l / 2, w + 0.1, 0.8, 0.12, { b: 0.04 });
  K.s(mul(c, 0.8), 'cloth', F.velvet); K.box(0, 1.15, -l / 2 + 0.08, w - 0.5, 0.7, 0.05, { b: 0.03 });
  K.s(0xd8d0c0, 'cloth', F.cloth); K.puff(0, 0.62, 0, w - 0.1, 0.28, l - 0.15, 0.3, 14);
  K.s(c, 'cloth', F.velvet); K.puff(0, 0.72, 0.4, w + 0.04, 0.24, l - 1.0, 0.3, 14);
  K.s(C.gold, 'cloth'); K.box(0, 0.845, l / 2 - 0.5, w - 0.1, 0.02, 0.3, { b: 0 });
  K.s(0xe8e0d0, 'cloth'); for (const s of w > 1.6 ? [-1, 1] : [0]) K.puff(s * w * 0.24, 0.86, -l / 2 + 0.45, w > 1.6 ? w * 0.4 : w * 0.7, 0.2, 0.5, 0.5, 10);
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    const h = canopy ? 2.9 : b < 0 ? 1.8 : 1.1;
    K.s(C.woodD, 'wood'); K.cyl(a * w / 2, 0, b * l / 2, 0.08, 0.07, h, 8);
    K.s(C.brass, 'plain', F.metal); K.ball(a * w / 2, h + 0.08, b * l / 2, 0.11);
  }
  if (canopy) {
    K.s(C.woodD, 'wood'); for (const s of [-1, 1]) { K.box(0, 2.85, s * l / 2, w, 0.12, 0.1); K.box(s * w / 2, 2.85, 0, 0.1, 0.12, l); }
    K.s(mul(c, 0.85), 'cloth', F.velvet); K.box(0, 2.75, -l / 2, w, 0.4, 0.06); for (const s of [-1, 1]) K.box(s * w / 2, 2.75, -l / 4, 0.06, 0.4, l / 2);
    for (const s of [-1, 1]) { P.drape(K, s * (w / 2 - 0.25), 2.8, -l / 2 + 0.12, 0.6, 2.6, c, s); K.push(s * w / 2, 0, -l / 2 + 0.4, s * HP); P.drape(K, 0, 2.8, 0, 0.7, 2.5, c, s); K.pop(); }
  }
}

export function wardrobe(K, w = 2, c = C.woodD) {
  f.cabinet(K, w, 2.5, 0.8, c, { rows: 1 });
  K.s(mul(c, 0.8), 'wood'); K.box(0, 2.6, 0, w + 0.2, 0.2, 0.95, { b: 0.04 }); K.box(0, 2.8, 0, w * 0.5, 0.25, 0.7, { b: 0.05 });
}

export function nightstand(R, lit = true) {
  const K = R.K;
  f.cabinet(K, 0.7, 0.75, 0.6, C.wood, { rows: 2 });
  if (lit) f.tableLamp(R, 0, 0.75, 0, 0xffc878, 0x8a5a4a, 1.1); else f.bookStack(K, 0, 0.75, 0, 2, P.BOOKS);
}

export function bench(K, c = C.red) {
  K.s(C.woodD, 'wood'); K.box(0, 0.45, 0, 2.2, 0.1, 0.65, { b: 0.02 });
  for (const a of [-1, 1]) for (const b of [-1, 1]) f.leg(K, a * 0.95, b * 0.24, 0.42, 0.05, C.woodD);
  K.s(c, 'cloth', F.velvet); K.puff(0, 0.57, 0, 2.1, 0.16, 0.6, 0.35);
}

export function sideboard(R, side, w, len = 2.4) {
  const K = R.K;
  R.against(side, w, len, 0.7, () => { P.cabinet(K, len, 1.0, 0.7, C.wood, { top: 0xa89c90, topTex: 'plain', topFx: F.marble }); K.push(-len / 2 + 0.5, 1, 0); P.urn(K, 0.6); K.pop(); P.candle(R, len / 2 - 0.5, 1, 0); f.bookStack(K, 0.1, 1, 0, 3, P.BOOKS); }, low);
}

/** Round attic window. */
export function oculus(R, y = 2.5, r = 0.9, v = 0) {
  const K = R.K;
  K.s(C.woodD, 'wood'); K.disc(0, y, 0, r + 0.18, 0.1, 28);
  R.art('view' + v, PAINT.view(v), 0, y, 0.11, r * 2, r * 2, { round: true, mode: 2, k: 1.25, px: 192 });
  K.s(C.woodD, 'wood'); K.box(0, y, 0.14, 0.07, r * 2, 0.06, { b: 0 }); K.box(0, y, 0.14, r * 2, 0.07, 0.06, { b: 0 });
  K.s(C.brass, 'plain', F.metal); K.torus(0, y, 0.13, r, 0.05, 28, 5);
  R.glow(0, y, 0.4, 0xffd8a0, r * 2, 0.14, 0); R.light(0, 1.8, 0xffd0a0, 0.8, 5.5);
}

/** Exposed roof timbers leaning in from a wall. */
export function rafters(R, side, from, to, step = 3) {
  for (let w = from; w <= to + 0.01; w += step) R.wall(side, w, () => {
    const K = R.K, H = R.H;
    K.s(C.char, 'wood'); K.box(0, H / 2, 0.12, 0.28, H, 0.24, { b: 0.03 });
    K.beam([0, H - 1.6, 0.2], [0, H - 0.1, 1.5], 0.22, 0.24);
    K.beam([0, H, 0], [0, H + 0.9, 2.0], 0.24, 0.28);
  });
}

export function scatter(R, { green = true, skip = [], mote = 0xff9040 } = {}) {
  const K = R.K;
  for (const [id, [x0, z0, x1, z1]] of Object.entries(R.plan.rooms)) {
    for (let i = 0; i < 3; i++) blot(R.g, R.rnd(x0 + 2, x1 - 2), R.rnd(z0 + 2, z1 - 2), R.rnd(1.5, 3), '25,15,12', R.rnd(0.15, 0.4), R);
    if (skip.includes(id)) continue;
    for (const side of ['n', 's', 'w', 'e']) {
      const { out, toW, f: fr } = runs(R, id, side);
      for (const [a, b] of out) for (let l = a + 0.8; l < b - 0.8; l += R.rnd(2, 3.4)) {
        const [x, z] = toW(l, 0.5);
        if (R.A.blocked(x, z, 0.5)) continue;
        const k = R.R(), wx = x - fr.nx * 0.5, wz = z - fr.nz * 0.5;
        const onWall = (fn) => { R.tag([wx, wz, fr.nx * 2, fr.nz * 2]); R.at(wx, 0, wz, fr.ry, fn); R.tag(); };
        const clear = l > a + 1.5 && l < b - 1.5 && !R.A.blocked(x, z, 1.6) && !R.used.some(([ux, uz]) => Math.hypot(ux - x, uz - z) < 3);
        if (k < 0.35) P.debris(K, x, z, 0.8, 6);
        else if (k < 0.5) P.planks(K, x, z, 0.6, 3);
        else if (k < 0.65 && green) { for (let i = 0; i < cnt(4); i++) R.flora.grass(x + R.rnd(-0.6, 0.6), 0, z + R.rnd(-0.6, 0.6), R.rnd(0.3, 0.6)); blot(R.g, x, z, 1.3, '60,90,30', 0.45); }
        else if (k < 0.85 && clear) {
          const v = Math.floor(R.R() * 4);
          onWall(() => P.portrait(R, 'gen' + v, [PAINT.old(ART.meadow, 0.6), PAINT.beast(4, 0.7), PAINT.old(ART.sunset, 0.6), PAINT.person(5, 0.7)][v], 2.5, 1.1, 1.3, { tilt: R.rnd(-0.12, 0.12), px: 192 }));
          l += 2;
        } else if (k < 0.95 && green) onWall(() => P.ivy(R, 0, R.H - 0.1, 1.6, R.rnd(1.5, 3)));
        else P.pages(K, x, z, 0.8, 4);
      }
    }
    for (let i = 0; i < 2; i++) P.debris(K, R.rnd(x0 + 3, x1 - 3), R.rnd(z0 + 3, z1 - 3), 2, 5);
    R.fx(2, 6, (x0 + x1) / 2, 0.2, (z0 + z1) / 2, mote, 0.04, { a: 5, b: 1, k: 2.5, spread: [(x1 - x0) / 2 - 1, 0, (z1 - z0) / 2 - 1] });
  }
}

/** Rooftops and dark grounds far below the upper floors. holes: [[x0, z0, x1, z1]] kept clear for stairwells. */
export function below(R, depth, holes) {
  const O = R.O, n = Q < 0.6 ? 50 : 80, S = 64, b = R.D.box, cx = (b[0] + b[2]) / 2, cz = (b[1] + b[3]) / 2;
  const hole = (x, z, m = 0) => holes.some((h) => x > h[0] - m && x < h[2] + m && z > h[1] - m && z < h[3] + m);
  // skirt of masonry under every room
  O.s(0x4a4040, 'masonry');
  for (const [x0, z0, x1, z1] of Object.values(R.plan.rooms)) O.box((x0 + x1) / 2, -depth / 2 - 0.3, (z0 + z1) / 2, x1 - x0 + 0.9, depth, z1 - z0 + 0.9, { b: 0, skip: 'y' });
  O.s(0xffffff, 'soil'); O.us = 0.15;
  O.grid(n, n, (u, v) => { const x = cx + (u - 0.5) * 2 * S, z = cz + (v - 0.5) * 2 * S, d = Math.max(0, R.edge(x, z)); return [x, -depth - 0.5 + smooth(4, 20, d) * (fbm(x * 0.05, z * 0.05, 2) - 0.3) * 3, z]; }, {
    flip: true, su: S * 2, sv: S * 2,
    col: (u, v) => { const x = cx + (u - 0.5) * 2 * S, z = cz + (v - 0.5) * 2 * S, d = Math.max(0, R.edge(x, z)), q = fbm(x * 0.08 + 5, z * 0.08, 2); return mul(mix(0x4a4038, 0x34482e, smooth(1, 6, d + q * 3)), 0.4 * (1 - smooth(3, 22, d)) + 0.02); },
  });
  for (let i = 0, m = cnt(160); i < m; i++) {
    const x = cx + R.rnd(-40, 40), z = cz + R.rnd(-36, 36), d = R.edge(x, z);
    if (d < 3 || d > 14 || hole(x, z, 2)) continue;
    if (R.R() < 0.7) R.flora.clump(x, -depth + 0.6, z, R.rnd(1.2, 2.2), R.rnd(1, 1.8), R.rnd(1.2, 2.2), { pal: R.pick([0x2e4a30, 0x3a5230, 0x28403a]), size: 0.9, dens: 0.4, bias: -0.3 });
    else { // chimney stacks of the wings below
      O.s(0x5a4a48, 'masonry'); O.box(x, -depth + 0.8, z, 1.4, 3, 1.4, { b: 0.05, skip: 'y' });
      O.s(0x3a3234, 'stone'); O.box(x, -depth + 2.35, z, 1.7, 0.25, 1.7, { b: 0.04 });
    }
  }
}
