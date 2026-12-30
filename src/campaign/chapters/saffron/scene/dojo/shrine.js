import { mul, curve } from '../../../../../hd/town/kit.js';
import { disc } from '../../../../../hd/world/civic/common.js';
import { tuft } from '../../../../../hd/town/parts.js';
import { AT } from '../../layout/dojo.js';
import { FX, C, HALL, TAU, seg, count, timber, gold, lacquer, cloth, stand } from './kit.js';
import * as art from './art.js';
import * as P from './props.js';

const AW = 5.4, DEPTH = 2.4, TOP = 5.0, DAIS = 0.6, FRONT = 1.5; // FRONT: how far the dais projects from the wall

/** Curved shrine roof spanning w, projecting `dep` from z=0 at eave height y. */
function eave(K, w, y, dep, rise, col = 0x4a4450) {
  const Y = (u, t) => y + rise * Math.pow(t, 1.6) + 0.35 * Math.pow(Math.abs(u), 4) * (1 - t * 0.6);
  const at = (u, t) => [u * w / 2, Y(u, t), dep * (1 - t)];
  K.mat(col, 'clay');
  K.grid(seg(16, 8), 6, (a, t) => [...at(a * 2 - 1, t), 0.85 + t * 0.2], { su: w, sv: dep });
  K.mat(C.beamD, 'planks');
  K.grid(seg(16, 8), 4, (a, t) => { const p = at(a * 2 - 1, t); return [p[0], p[1] - 0.12, p[2], 0.7]; }, { flip: true, su: w, sv: dep });
  // tile rolls
  const n = count(Math.round(w / 0.32));
  K.mat(mul(col, 1.25), 'clay');
  for (let i = 0; i <= n; i++) {
    const u = (i / n) * 2 - 1, pts = [0, 0.25, 0.5, 0.75, 1].map((t) => { const p = at(u, t); return [p[0], p[1] + 0.03, p[2]]; });
    K.tube(pts, 0.06, 5, { cap: true });
  }
  const edge = Array.from({ length: 17 }, (_, i) => at(i / 8 - 1, 0));
  lacquer(K, C.redD); K.tube(edge.map((p) => [p[0], p[1] - 0.1, p[2]]), 0.08, 5, { cap: true });
  gold(K); for (let i = 0; i <= n; i += 2) { const p = at((i / n) * 2 - 1, 0); K.ball(p[0], p[1] + 0.03, p[2] + 0.02, 0.06, 0.06, 0.03, 6, 4); }
  timber(K, C.beamD); K.box(0, y + rise + 0.05, 0.1, w, 0.25, 0.3);
}

/** Miniature shrine cabinet. */
function kamidana(D, s = 1) {
  const { K } = D;
  D.at(0, 0, 0, 0, () => {
    timber(K, C.woodP); stand(K, 0, 0, 0, 1.3, 0.12, 0.7); stand(K, 0, 0.12, -0.05, 1.0, 0.7, 0.5);
    lacquer(K, 0x3a2420); K.box(0, 0.47, 0.205, 0.6, 0.55, 0.02, { b: 0 });
    gold(K); for (const d of [-1, 1]) { K.box(d * 0.15, 0.47, 0.22, 0.26, 0.5, 0.02, { b: 0.005 }); }
    lacquer(K, 0x3a2420); for (const d of [-1, 1]) for (let i = 0; i < 3; i++) K.box(d * 0.15, 0.32 + i * 0.15, 0.232, 0.18, 0.1, 0.01, { b: 0 });
    timber(K, C.woodL); for (const d of [-1, 1]) K.cyl(d * 0.55, 0.12, 0.28, 0.035, 0.035, 0.75, 6);
    for (let i = 0; i < 3; i++) K.box(0, 0.02 + i * 0.04, 0.55 - i * 0.08, 0.6, 0.04, 0.1, { b: 0 });
    K.push(0, 0, -0.45); eave(K, 1.7, 0.85, 1.0, 0.4, 0x5a4a40); K.pop();
    gold(K); for (const d of [-1, 1]) K.beam([d * 0.3, 1.15, -0.3], [-d * 0.12, 1.5, -0.3], 0.04);
  }, 0, 0, s);
}

function offering(K, x, y, z) {
  timber(K, C.woodP); stand(K, x, y, z, 0.26, 0.16, 0.26); K.box(x, y + 0.18, z, 0.36, 0.05, 0.36, { b: 0.01 });
  K.mat(0xfaf6ee, 'plain', FX.gloss); K.ball(x, y + 0.28, z, 0.15, 0.09, 0.15, 12, 6); K.ball(x, y + 0.41, z, 0.11, 0.07, 0.11, 10, 6);
  K.mat(0xf08a20, 'plain', FX.gloss); K.ball(x, y + 0.52, z, 0.06, 0.055, 0.06, 8, 6);
}
function sakaki(K, x, y, z) {
  K.mat(0xf4f0e8, 'plain', FX.gloss); K.lathe(x, y, z, [[0.07, 0], [0.12, 0.12], [0.1, 0.25], [0.05, 0.32], [0.07, 0.38], [0, 0.36]], 10);
  K.mat(0x3e6a38, 'leaf', FX.leaf); tuft(K, x, y + 0.6, z, 0.16, 0.26, 0.14, count(18)); tuft(K, x + 0.1, y + 0.5, z, 0.1, 0.14, 0.1, count(8));
}

export function buildShrine(D) {
  const { A, K, S } = D, N = HALL.N;
  D.at(0, 0, N, 0, () => {
    // recess
    S.mat(0x6a4a34, 'wood');
    S.face([[-AW, 0, -DEPTH], [AW, 0, -DEPTH], [AW, TOP, -DEPTH], [-AW, TOP, -DEPTH]], [0, 0, 1]);
    S.mat(0x8a6a4a, 'plaster', FX.plaster);
    for (const s of [-1, 1]) S.face([[s * AW, 0, 0], [s * AW, 0, -DEPTH], [s * AW, TOP, -DEPTH], [s * AW, TOP, 0]], [-s, 0, 0], [1, 0.8, 0.7, 0.9]);
    S.mat(C.beamD, 'planks'); S.face([[-AW, TOP, 0], [AW, TOP, 0], [AW, TOP, -DEPTH], [-AW, TOP, -DEPTH]], [0, -1, 0], 0.8);
    timber(S, C.beam); for (let x = -AW + 0.9; x < AW; x += 1.2) S.box(x, TOP - 0.08, -DEPTH / 2, 0.14, 0.16, DEPTH);

    // gilded screen across the back
    D.art('gold', art.goldScreen, 0, DAIS + 2.1, -DEPTH + 0.03, AW * 2 - 0.3, 4.1, { px: 1024, fx: 9 });
    lacquer(S); S.box(0, DAIS + 4.18, -DEPTH + 0.05, AW * 2, 0.12, 0.1); S.box(0, DAIS + 0.04, -DEPTH + 0.05, AW * 2, 0.1, 0.1);

    // raised dais with a lacquered edge and one broad step
    const dz = (FRONT - DEPTH) / 2, dd = FRONT + DEPTH;
    timber(K, C.beamD); stand(K, 0, 0, dz, AW * 2, DAIS - 0.06, dd, { ao: 0.35 });
    K.mat(0x8a5a3a, 'planks', FX.gloss); K.box(0, DAIS - 0.03, dz, AW * 2, 0.06, dd, { b: 0.01 });
    lacquer(K); K.box(0, DAIS - 0.08, FRONT, AW * 2 + 0.1, 0.18, 0.14, { b: 0.03 });
    gold(K); for (let i = -4; i <= 4; i++) K.box(i * 1.2, DAIS - 0.08, FRONT + 0.075, 0.16, 0.1, 0.02, { b: 0.005 });
    timber(K, C.wood); for (let i = -5; i <= 5; i++) K.box(i * 0.96, 0.22, FRONT + 0.01, 0.8, 0.26, 0.03, { b: 0.01 });
    timber(K, C.beam); stand(K, 0, 0, FRONT + 0.3, 3.2, 0.3, 0.6, { ao: 0.3, b: 0.04 });
    // tatami on the dais
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * 2.5;
      K.mat(K.vary(0xb8a468, 0.05), 'plain', FX.tatami); K.box(x, DAIS + 0.02, -0.6, 2.48, 0.04, 2.6, { b: 0.01 });
      cloth(K, C.indigo); for (const s of [-1, 1]) K.box(x + s * 1.2, DAIS + 0.025, -0.6, 0.09, 0.045, 2.6, { b: 0 });
    }

    // great scroll
    P.kakejiku(D, 'great', art.greatScroll, 0, DAIS + 2.45, -DEPTH + 0.08, 3.3, 3.0, { px: 640, s: 1.8 });

    // altar
    const az = -1.35;
    lacquer(K, 0x5a1e1c); stand(K, 0, DAIS, az, 3.6, 0.75, 0.9, { ao: 0.3, b: 0.04 });
    lacquer(K); K.box(0, DAIS + 0.79, az, 3.9, 0.1, 1.05, { b: 0.03 });
    gold(K); K.box(0, DAIS + 0.7, az + 0.46, 3.62, 0.04, 0.02, { b: 0 });
    for (let i = -1; i <= 1; i++) { disc(K, i * 1.15, DAIS + 0.38, az + 0.45, 0.2, 0.03, 16); }
    lacquer(K, 0x5a1e1c); for (let i = -1; i <= 1; i++) disc(K, i * 1.15, DAIS + 0.38, az + 0.475, 0.13, 0.02, 12);
    const ay = DAIS + 0.84;
    // the founder's folded black belt on a cushion, and incense
    P.cushion(K, 0, ay + 0.06, az - 0.15, 0.8, 0.12, 0.5, 0x5a3a6a);
    cloth(K, 0x242024); for (let i = 0; i < 3; i++) K.box(0, ay + 0.14 + i * 0.04, az - 0.15, 0.5, 0.04, 0.16, { b: 0.015 });
    gold(K); for (let i = 0; i < 4; i++) K.box(0.1 + i * 0.035, ay + 0.22, az - 0.15, 0.018, 0.045, 0.165, { b: 0 });
    K.mat(0x7a6a48, 'plain', FX.metal); K.lathe(0, ay, az + 0.28, [[0.12, 0], [0.2, 0.08], [0.22, 0.18], [0.18, 0.24], [0.16, 0.2], [0, 0.2]], 12);
    K.mat(0xff5020, 'plain', FX.glow); for (const d of [-1, 0, 1]) { K.rod([d * 0.04, ay + 0.2, az + 0.28], [d * 0.06, ay + 0.42, az + 0.28], 0.008, 0.008, 3); }
    D.many(1, 14, 0, ay + 0.45, az + 0.28, 0xd8d0e0, 0.16, { a: 1.8 });
    for (const s of [-1, 1]) {
      offering(K, s * 0.75, ay, az + 0.1);
      sakaki(K, s * 1.6, ay, az - 0.1);
      gold(K); K.lathe(s * 1.2, ay, az + 0.25, [[0.1, 0], [0.04, 0.06], [0.03, 0.35], [0.1, 0.4], [0, 0.4]], 8);
      P.candle(D, s * 1.2, ay + 0.38, az + 0.25, 0.22);
    }

    // side bays of the alcove: a small shrine and the founder's trophies
    for (const s of [-1, 1]) {
      const x = s * 3.6;
      timber(K, C.beam); stand(K, x, DAIS, az - 0.2, 2.0, 0.9, 0.9, { ao: 0.3 });
      lacquer(K); K.box(x, DAIS + 0.93, az - 0.2, 2.15, 0.08, 1.0);
      cloth(K, s < 0 ? 0x5a3a6a : C.redD); K.box(x, DAIS + 0.98, az - 0.2, 1.2, 0.02, 1.02, { b: 0 }); K.box(x, DAIS + 0.7, az - 0.2 + 0.51, 1.2, 0.56, 0.02, { b: 0 });
      gold(K); K.box(x, DAIS + 0.46, az - 0.2 + 0.525, 1.2, 0.04, 0.01, { b: 0 });
    }
    D.at(-3.6, DAIS + 0.99, az - 0.2, 0.15, () => kamidana(D, 1.0));
    P.trophy(K, 3.6, DAIS + 0.99, az - 0.25, 2.2); P.trophy(K, 2.95, DAIS + 0.99, az - 0.05, 1.2, 0xb8b8c0); P.daruma(K, 4.25, DAIS + 0.99, az - 0.05, 1.5);
    // sword stand before the trophies
    D.at(3.6, DAIS + 0.04, 0.1, -0.2, () => {
      lacquer(K); stand(K, 0, 0, 0, 1.3, 0.06, 0.35);
      for (const s of [-1, 1]) stand(K, s * 0.4, 0, 0, 0.06, 0.6, 0.25);
      [[0.5, 1.5, C.redD], [0.28, 1.1, 0x2a3050]].forEach(([y, l, c]) => {
        lacquer(K, c); K.tube(curve([[-l / 2, y + 0.06, 0.05], [0, y, 0.05], [l / 2, y + 0.08, 0.05]], 8), 0.035, 6, { cap: true });
        gold(K); K.rod([l * 0.18, y + 0.02, 0.05], [l * 0.21, y + 0.025, 0.05], 0.07, 0.07, 8, { bottom: true });
      });
    });
    D.at(-3.6, DAIS + 0.04, 0.1, 0.2, () => { lacquer(K, 0x4a2420); stand(K, 0, 0, 0, 0.9, 0.3, 0.55); P.bonsai(K, 0, 0.3, 0, 1.5); });
    D.at(-1.9, DAIS + 0.04, -0.4, 0, () => P.ikebana(K, -0.3, 0, 0.3, 1.2));
    P.cushion(K, 0, DAIS + 0.1, 0.25, 0.9, 0.12, 0.8, 0x5a3a6a);

    // lintel, sacred rope, canopy and plaque
    timber(S, C.beamD); S.box(0, TOP + 0.1, 0.15, AW * 2 + 1.2, 0.5, 0.6, { b: 0.05 });
    gold(S); for (const s of [-1, 1]) S.box(s * (AW + 0.15), TOP + 0.1, 0.46, 0.7, 0.56, 0.06, { b: 0.02 });
    P.shimenawa(K, [-AW + 0.2, TOP - 0.3, 0.35], [AW - 0.2, TOP - 0.3, 0.35], 0.55, 0.17);
    for (const s of [-1, 1]) {
      lacquer(S, C.red); S.cyl(s * (AW - 0.25), DAIS, FRONT - 0.3, 0.17, 0.15, TOP - DAIS, 12);
      gold(S); S.cyl(s * (AW - 0.25), DAIS, FRONT - 0.3, 0.21, 0.2, 0.25, 12); S.cyl(s * (AW - 0.25), TOP - 0.75, FRONT - 0.3, 0.19, 0.19, 0.15, 12);
      timber(S, C.beam); S.box(s * (AW - 0.25), TOP - 0.2, FRONT / 2, 0.26, 0.3, FRONT + 0.3);
      P.chochin(D, s * (AW - 1.5), TOP - 1.2, FRONT - 0.2, 1.25, 0xff9a50, { cord: 0.9 });
    }
    timber(S, C.beam); S.box(0, TOP - 0.2, FRONT - 0.3, AW * 2 + 0.6, 0.3, 0.3);
    eave(S, AW * 2 + 1.8, TOP - 0.05, FRONT + 0.4, 0.8);
    D.at(0, TOP + 0.95, 0.75, 0, () => P.framed(D, 'plaque', art.plaque, 0, 0, 0, 5.6, 1.15, { px: 1024, f: 0.14, gilt: true, col: 0x2a1a16 }), 0.15);
    timber(S, C.beamD); S.box(0, TOP + 0.9, 0.4, 5.4, 1.0, 0.8);

    D.lamp(0, 3.4, -0.2, 0xffb060, 7.5, 0.8);
    D.lamp(-3.8, 3.2, 1.0, 0xffa050, 5, 0.5); D.lamp(3.8, 3.2, 1.0, 0xffa050, 5, 0.5);
  });
  A.rect(0, N + (FRONT - 1) / 2, AW + 0.1, (FRONT + 1) / 2);
  A.rect(0, N + FRONT + 0.3, 1.6, 0.3);
}

/** Nearly flat octagonal dais for a prize Pokémon. */
export function prizeSpot(D, kind) {
  const { K } = D, [x, z] = AT[kind], r = 1.6, col = kind === 'lee' ? 0x8a5a30 : 0x8e2c2c;
  const oct = (prof) => K.lathe(x, 0, z, prof, 8, { a0: Math.PI / 8, crease: 0.9 });
  timber(K, C.beamD); oct([[r + 0.22, 0], [r + 0.22, 0.018], [r + 0.18, 0.03], [r, 0.03]]);
  lacquer(K, 0x3a2420); oct([[r + 0.06, 0.03], [r + 0.06, 0.045], [r + 0.02, 0.055], [0, 0.055]]);
  K.mat(0xe0b060, 'plain', FX.prize); oct([[r - 0.03, 0.06], [r - 0.15, 0.06]]);
  lacquer(K, col); oct([[r - 0.15, 0.062], [0, 0.062]]);
  D.flat('mat-' + kind, art.prizeMat(kind), x, 0.068, z, 2.68, 2.68, { round: true, px: 384, fx: 9 });
  K.mat(0xe0b060, 'plain', FX.prize);
  for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + (i / 8) * TAU; K.cyl(x + Math.cos(a) * (r + 0.13), 0.025, z + Math.sin(a) * (r + 0.13), 0.06, 0.05, 0.03, 6); }
  // its banner hangs on the alcove pillar behind
  const s = Math.sign(x);
  D.at(s * (AW - 0.25), 0, HALL.N + FRONT - 0.05, 0, () => P.banner(D, kind, 0, TOP - 1.0, 0.05, 0.9, 2.3, { amp: 0.04, kit: K }));
  D.many(4, 22, x, 0.1, z, [0xffd070, 0xfff0b0], 0.1, { a: 2.6, b: 1.5, grp: 2, k: 2 });
  D.glow(x, 0.6, z, 0xffb050, 2.4, 0.3, 0.15, 2);
}
