import { curve } from '../../../../../hd/town/kit.js';
import { ART } from '../../../../../hd/rooms/cozy/art.js';
import * as sci from '../../../../../hd/rooms/cozy/science.js';
import { barrel } from '../../../../../hd/town/props.js';
import { ROOMS, AT } from '../../layout/ssanne.js';
import { F, C, HP, PI, TAU, Q, many, brass, metal, wood, paint, cloth, rslab, disc, hring, pat, flat } from './kit.js';
import { runner } from './shell.js';
import { PAINT } from './art.js';
import * as P from './props.js';

const { f, sea, FLOWERS } = P;

/** Work on a wall of a room. `t` is the world coordinate along it; in the frame x = 0 there and +Z faces in. */
export function onWall(B, id, side, t, fn) {
  const [x0, z0, x1, z1] = ROOMS[id].r;
  if (side === 'n') B.at(t, 0, z0, 0, fn); else if (side === 's') B.at(t, 0, z1, PI, fn);
  else if (side === 'w') B.at(x0, 0, t, HP, fn); else B.at(x1, 0, t, -HP, fn);
}
/** Furniture backed against a wall. */
export function byWall(B, id, side, t, w, d, fn, o = {}) {
  const [x0, z0, x1, z1] = ROOMS[id].r, k = d / 2 + (o.gap ?? 0.1);
  if (side === 'n') B.put(t, z0 + k, 0, w, d, fn, o); else if (side === 's') B.put(t, z1 - k, PI, w, d, fn, o);
  else if (side === 'w') B.put(x0 + k, t, HP, w, d, fn, o); else B.put(x1 - k, t, -HP, w, d, fn, o);
}
const port = (B, id, side, t, r = 0.27, y = 1.17) => onWall(B, id, side, t, (K) => { P.porthole(K, 0, side === 'n' ? y : 1.02, side === 'n' ? r : Math.min(r, 0.2)); if (side === 'n') B.sun(0, r * 2.4, 1.8, 0.7, 0.07, 0.9); });
const pic = (B, id, side, t, key, w = 0.8, h = 0.52, o = {}) => onWall(B, id, side, t, () => f.picture(B, key, 0, side === 'n' ? (o.y ?? 1.18) : 1.03, w, side === 'n' ? h : Math.min(h, 0.4), C.brass, { t: 0.05, px: 192, ...o }));
const sconce = (B, id, side, t, y = 1.05) => onWall(B, id, side, t, () => f.sconce(B, 0, side === 'n' ? y : 0.95, 0xffc070, true));
const potted = (B, x, z, kind = 'palm', s = 0.9, col = C.navy) => B.round(x, z, 0.38, (K) => f.plant(K, kind, s, col, 2));

// ================================================================ lobby
export function lobby(B) {
  const K = B.K, id = 'lobby';
  runner(K, -1.9, 22, 1.9, 34);
  // compass inlay
  brass(K); K.cyl(0, 0, 28.2, 3.15, 3.15, 0.024, 56, { b: 0.01 });
  B.flat('inlay', PAINT.inlay, 0, 0.03, 28.2, 6.1, 6.1, { round: true, px: 768 });
  runner(K, 3.0, 27.1, 9, 29.4, 0.014, true);

  // reception behind the purser
  byWall(B, id, 'n', -6.1, 4.6, 1.0, (K) => {
    const w = 4.6, d = 1.0, h = 1.08;
    wood(K, C.mahog); K.box(0, h / 2 - 0.04, 0, w, h - 0.08, d, { b: 0.05, ao: 0.25 });
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * 0.88;
      cloth(K, C.navy); K.box(x, 0.52, d / 2 + 0.01, 0.7, 0.62, 0.04, { b: 0.02 });
      brass(K); K.box(x, 0.86, d / 2 + 0.03, 0.76, 0.03, 0.02, { b: 0 }); K.box(x, 0.18, d / 2 + 0.03, 0.76, 0.03, 0.02, { b: 0 });
    }
    P.anchorMark(K, 0, 0.5, d / 2 + 0.05, 0.24);
    K.mat(0xf4ecdc, 'plain', F.gloss); rslab(K, 0, 0.04, w + 0.2, d + 0.2, 0.15, h - 0.08, h, { b: 0.03 });
    brass(K); K.rod([-w / 2, 0.1, d / 2 + 0.12], [w / 2, 0.1, d / 2 + 0.12], 0.03, 0.03, 6);
    // bell, ledger, lamp, flowers
    brass(K); K.lathe(0.9, h, 0.25, [[0.1, 0], [0.1, 0.02], [0.08, 0.03], [0.07, 0.08], [0.02, 0.12], [0, 0.14]], 12);
    f.openBook(B, 0.2, h, 0.15, 0.1, C.navy);
    sci.deskLamp(B, -0.8, h, -0.1, 0.2);
    f.bouquet(K, -1.8, h, 0, 1.1, C.white, FLOWERS[0]);
    f.paperStack(K, 1.5, h, -0.1, 3);
    // telephone
    K.mat(C.ink, 'plain', F.gloss); K.box(1.95, h + 0.06, 0.1, 0.26, 0.12, 0.22, { b: 0.03 }); K.box(1.95, h + 0.16, 0.1, 0.32, 0.06, 0.08, { b: 0.03 });
  }, { gap: 0.5 });
  // key board and crest on a raised back panel
  onWall(B, id, 'n', -6.1, (K) => {
    wood(K, C.mahog); K.box(0, 1.05, 0.2, 4.8, 2.1, 0.3, { b: 0.04 });
    brass(K); K.box(0, 2.12, 0.2, 4.95, 0.08, 0.4, { b: 0.02 });
    B.art('keys', PAINT.keys, -1.2, 1.5, 0.36, 2.0, 0.75, { px: 320 });
    B.sign('RECEPTION', 1.15, 1.62, 0.41, 1.9, 0.45);
  });
  // return of the desk along the west wall
  byWall(B, id, 'w', 24.9, 2.2, 0.9, (K) => {
    wood(K, C.mahog); K.box(0, 0.5, 0, 2.2, 1.0, 0.9, { b: 0.05, ao: 0.25 });
    for (const x of [-0.5, 0.5]) { cloth(K, C.navy); K.box(x, 0.52, 0.46, 0.8, 0.62, 0.04, { b: 0.02 }); }
    K.mat(0xf4ecdc, 'plain', F.gloss); rslab(K, 0, 0.04, 2.3, 1.05, 0.15, 1.0, 1.08, { b: 0.03 });
    sea.shipModel(K, 0.2, 1.08, 0, 1.1);
    f.globe(B, -0.75, 1.08, 0, 0.2);
  });

  // steward's side: model of the liner and a settee
  byWall(B, id, 'n', 6.0, 3.0, 0.8, (K) => {
    f.cabinet(K, 3.0, 0.85, 0.75, C.mahog, { n: 4, top: 0xf4ecdc, topTex: 'plain', topFx: F.gloss });
    linerModel(K, 0, 0.85, 0, 1.25);
    for (const s of [-1, 1]) f.bouquet(K, s * 1.25, 0.85, 0, 0.9, C.navy, FLOWERS[1]);
  });
  onWall(B, id, 'n', 6.0, (K) => {
    wood(K, C.mahog); K.box(0, 1.05, 0.05, 3.4, 2.1, 0.1, { b: 0.03 });
    B.art('deco', PAINT.deco, 0, 1.45, 0.11, 3.2, 1.15, { px: 384 });
    brass(K); K.box(0, 2.12, 0.06, 3.5, 0.08, 0.16, { b: 0.02 });
  });
  potted(B, 8.35, 22.7, 'palm', 1.0); potted(B, 3.75, 22.6, FLOWERS[0], 0.9, C.white); potted(B, -3.45, 22.55, FLOWERS[0], 0.75, C.white);
  byWall(B, id, 'e', 24.6, 1.6, 0.7, (K) => P.bellhopCart(K));

  // seating in the aft corners
  for (const s of [-1, 1]) {
    B.rug('lobrug', ['#26407a', '#e8c070', '#c83a34', '#1a2c58'], s * 5.9, 31.9, 4.4, 2.8);
    byWall(B, id, 's', s * 5.9, 2.8, 1.0, (K) => f.sofa(K, 2.8, C.carpet, [C.gold, C.linen, C.navy], { d: 1.0 }));
    byWall(B, id, s < 0 ? 'w' : 'e', 31.6, 1.05, 0.95, (K) => P.armchair(K, C.navy));
    B.put(s * 5.9, 31.75, 0, 1.5, 0.7, (K) => {
      f.table(K, 1.5, 0.7, 0.5, C.mahog, { r: 0.3 });
      f.teapot(K, -0.3, 0.5, 0, C.white, 1, 0.5); f.mug(K, 0.1, 0.5, 0.12, C.navy); f.mug(K, 0.3, 0.5, -0.1, C.navy, 2);
      f.bookStack(K, 0.5, 0.5, 0.05, 2, [C.red, C.navy, C.gold], 0.7);
    });
    potted(B, s * 8.4, 33.4, 'monstera', 0.9);
    B.round(s * 3.6, 33.4, 0.3, () => f.floorLamp(B, 0xffd090));
  }
  // columns flanking the hall
  for (const s of [-1, 1]) {
    K.push(s * 3.25, 0, 21.6);
    paint(K, C.white); K.lathe(0, 0, 0, [[0.36, 0], [0.36, 0.3], [0.26, 0.4], [0.24, 1.9], [0.34, 2.05], [0.34, 2.15], [0, 2.15]], 16);
    brass(K); K.cyl(0, 0.4, 0, 0.28, 0.28, 0.08, 16); K.cyl(0, 1.8, 0, 0.27, 0.27, 0.08, 16);
    P.globeLamp(K, 0, 2.15, 0, 0.24); K.pop();
    B.glow(s * 3.25, 2.5, 21.6, 0xffc070, 1.0, 0.3);
  }
}

function linerModel(K, x, y, z, s) {
  K.push(x, y, z, 0, 0, 0, s);
  wood(K, C.teakD); K.box(0, 0.03, 0, 1.3, 0.06, 0.3, { b: 0.02 });
  brass(K); for (const d of [-0.3, 0.3]) K.cyl(d, 0.06, 0, 0.02, 0.02, 0.08, 6);
  paint(K, C.navyD); K.extrude([[-0.75, 0.32], [0.8, 0.34], [0.65, 0.14], [-0.65, 0.14]], -0.12, 0.12, { b: 0.04 });
  paint(K, C.red); K.extrude([[-0.7, 0.2], [0.7, 0.2], [0.65, 0.135], [-0.655, 0.135]], -0.125, 0.125, { b: 0.01 });
  paint(K, C.white); K.box(0, 0.38, 0, 1.0, 0.1, 0.2, { b: 0.02 }); K.box(0.05, 0.47, 0, 0.7, 0.09, 0.16, { b: 0.02 });
  for (const d of [-0.12, 0.18]) { paint(K, C.red); K.cyl(d, 0.5, 0, 0.06, 0.055, 0.2, 10); paint(K, C.ink); K.cyl(d, 0.68, 0, 0.057, 0.055, 0.05, 10); }
  K.pop();
}

// ================================================================ hall
export function hall(B) {
  const K = B.K, id = 'hall';
  runner(K, -1.9, -12, 1.9, 22);
  const doors = [15.5, 4.5, -6.5];
  for (const z of doors) for (const s of [-1, 1]) runner(K, s < 0 ? -3 : 1.9, z - 1.1, s < 0 ? -1.9 : 3, z + 1.1, 0.014, true);
  const names = [['101', '103', '105'], ['102', '104', '106']];
  [-1, 1].forEach((s, i) => {
    const side = s < 0 ? 'w' : 'e';
    doors.forEach((z, j) => {
      // number plaque lying on the cap beside each door, readable from above
      brass(K); K.box(s * 3.2, 1.47, z - 2.3, 0.5, 0.03, 0.9, { b: 0.01 });
      B.at(s * 3.2, 1.49, z - 2.3, 0, () => B.sign(names[i][j], 0, 0, 0, 0.8, 0.42, { frame: false, px: 128 }), -HP, s * HP);
      for (const d of [-1, 1]) B.light(s * 2.6, z + d * 1.6, 0.8, 0xffc070, 0.08);
    });
    for (const z of [10, -1]) {
      byWall(B, id, side, z, 1.6, 0.45, (K) => {
        wood(K, C.mahog); K.box(0, 0.85, 0, 1.6, 0.07, 0.45, { b: 0.02 }); K.box(0, 0.75, 0, 1.4, 0.14, 0.38, { b: 0.02 });
        for (const a of [-1, 1]) for (const b of [-1, 1]) f.leg(K, a * 0.68, b * 0.15, 0.75, 0.035, C.mahog);
        f.bouquet(K, 0, 0.885, 0, 0.85, C.white, FLOWERS[(i + (z > 0 ? 0 : 1)) % 4]);
        f.candle(B, -0.55, 0.885, 0, 0.18); f.candle(B, 0.55, 0.885, 0, 0.18);
      }, { gap: 0.08 });
      sconce(B, id, side, z - 1.4); sconce(B, id, side, z + 1.4);
      pic(B, id, side, z - 2.6, i ? 'sunset' : 'ship', 0.7); pic(B, id, side, z + 2.6, i ? 'mountain' : 'meadow', 0.7);
    }
    potted(B, s * 2.6, 20.6, 'ficus', 0.7, C.white);
    sconce(B, id, side, 18.6); sconce(B, id, side, -9.2);
    pic(B, id, side, -10.6, i ? 'chartSea' : 'deco', 0.7, 0.4, i ? {} : { paint: PAINT.deco, matte: false });
  });
  // brass handrails
  for (const s of [-1, 1]) for (const [a, b] of [[-11.6, -8.4], [-4.6, -2.2], [0.2, 2.6], [6.4, 8.8], [11.2, 13.6], [17.4, 19.8]]) { brass(K); K.rod([s * 2.86, 0.8, a], [s * 2.86, 0.8, b], 0.025, 0.025, 5); }
}

// ================================================================ cabins
function vanity(B, col) {
  const K = B.K;
  f.cabinet(K, 1.3, 0.8, 0.5, col, { rows: 2, n: 2 });
  brass(K); K.push(0, 1.25, -0.18, 0, 0, 0, [0.8, 1, 1]); disc(K, 0, 0, 0, 0.42, 0.05, 24); K.mat(0xbfe0f0, 'plain', F.glass); disc(K, 0, 0, 0.05, 0.36, 0.01, 24, 0); K.pop();
  for (let i = 0; i < 3; i++) f.bottle(K, -0.45 + i * 0.12, 0.8, 0.05, 0.5, [0xf080a0, 0x80c0e0, 0xf0c060][i]);
  f.bouquet(K, 0.45, 0.8, 0, 0.6, C.white, FLOWERS[2]);
}
function teaTable(B, x, z, cloth2, pad, chairs = [0, PI]) {
  B.round(x, z, 0.55, (K) => {
    P.clothTable(K, 0.55, 0.78, C.linen, cloth2);
    f.teapot(K, 0, 0.8, 0, cloth2, 0.9, 0.6); f.mug(K, 0.28, 0.8, 0.1); f.mug(K, -0.25, 0.8, -0.12, C.linen, 2);
    f.plate(K, 0.05, 0.8, 0.3, 0.12); K.mat(0xd89048, 'plain'); K.ball(0.05, 0.84, 0.3, 0.06, 0.03, 0.06, 6, 4);
  });
  for (const a of chairs) B.put(x + Math.sin(a) * 0.95, z + Math.cos(a) * 0.95, a + PI, 0.5, 0.5, (K) => f.chair(K, C.teakD, pad));
}
function plush(K, x, y, z, col = 0xf4a8c0, ry = 0.3) {
  K.push(x, y, z, ry);
  cloth(K, col); K.ball(0, 0.17, 0, 0.2, 0.18, 0.18, 12, 8);
  for (const s of [-1, 1]) { K.rod([s * 0.1, 0.28, 0], [s * 0.17, 0.4, 0], 0.06, 0.01, 6); K.ball(s * 0.1, 0.03, 0.1, 0.06, 0.04, 0.07, 6, 4); }
  K.mat(0x3a3040, 'plain'); for (const s of [-1, 1]) K.ball(s * 0.07, 0.2, 0.17, 0.025, 0.035, 0.01, 6, 4);
  K.pop();
}

export const CABINS = {
  // Gentleman traveller: red and mahogany, twin beds, card table. t1 watches the door.
  cabA(B) {
    const id = 'cabA';
    B.rug('rugA', ['#a8322e', '#f0d8a8', '#e0a040', '#5a2430'], -10.2, 16.3, 5, 3.4);
    for (const x of [-14.6, -12.0]) byWall(B, id, 'n', x, 1.3, 2.3, (K) => P.bed(K, 1.3, 2.3, { frame: C.mahog, cover: 0xa8322e, acc: C.gold, throw: C.navy }));
    byWall(B, id, 'n', -13.3, 0.6, 0.5, () => P.nightstand(B, C.mahog, C.red));
    port(B, id, 'n', -13.3, 0.24, 1.25);
    byWall(B, id, 'n', -9.4, 1.4, 0.6, (K) => P.wardrobe(K, 1.4, 1.75, C.mahog));
    port(B, id, 'n', -7.6); pic(B, id, 'n', -6.2, 'ship');
    byWall(B, id, 'n', -7.2, 1.8, 0.7, (K) => {
      sci.desk(K, 1.8, 0.7, 0.82, C.mahog); sci.deskLamp(B, -0.6, 0.82, -0.1); f.papers(B, 0.1, 0.82, 0.05, 2); f.bookStack(K, 0.6, 0.82, -0.1, 3);
      // top hat
      K.mat(C.ink, 'cloth'); K.cyl(0.55, 0.82, 0.18, 0.17, 0.17, 0.02, 14); K.cyl(0.55, 0.82, 0.18, 0.11, 0.12, 0.2, 14);
    });
    byWall(B, id, 'w', 15.6, 1.2, 0.65, (K) => P.trunk(K, 1.2, 0x6a3a2a));
    port(B, id, 'w', 15.6); port(B, id, 'w', 17.8);
    byWall(B, id, 's', -14.9, 1.1, 0.65, (K) => P.luggage(K, [0x8a4a2a, 0x3a5a4a, 0xd8c0a0]));
    B.round(-14.9, 18.2, 0.5, (K) => { f.roundTable(K, 0.5, 0.78, C.mahog); B.flat('cards', PAINT.cards, 0, 0.785, 0, 0.9, 0.9, { round: true, px: 128 }); P.glassOf(K, 0.25, 0.79, 0.2, 0xc86a20); });
    B.put(-14.9, 17.25, 0, 0.5, 0.5, (K) => f.chair(K, C.mahog, C.red));
    byWall(B, id, 's', -8.0, 2.2, 0.95, (K) => f.sofa(K, 2.2, 0x3f6a50, [C.gold, C.linen], { d: 0.95 }));
    potted(B, -5.6, 19.4, 'ficus', 0.8, C.mahog);
  },
  // A seasoned traveller's suite: teal and cream, big soft bed.
  cabB(B) {
    const id = 'cabB';
    B.roundRug('rugB', ['#2a8a98', '#f6ecd8', '#f08a70', '#e8c070'], -10.3, 5.2, 2.3);
    byWall(B, id, 'n', -13.2, 2.3, 2.5, (K) => {
      P.bed(K, 2.3, 2.5, { style: 'soft', frame: C.white, pad: C.teal, cover: 0x4aa8b0, acc: C.coral, acc2: C.gold, throw: C.coral, head: 1.45 });
      // towel swans
      for (const s of [-1, 1]) { cloth(K, C.linen); K.ball(s * 0.22, 0.8, 0.2, 0.16, 0.1, 0.2, 8, 6); K.tube(curve([[s * 0.15, 0.82, 0.3], [s * 0.1, 1.05, 0.35], [s * 0.03, 1.0, 0.3]], 6), 0.035, 5); }
    });
    for (const x of [-14.9, -11.5]) byWall(B, id, 'n', x, 0.6, 0.5, () => P.nightstand(B, C.white, C.coral));
    port(B, id, 'n', -14.9, 0.22, 1.28); port(B, id, 'n', -11.5, 0.22, 1.28);
    byWall(B, id, 'n', -9.3, 1.3, 0.5, () => vanity(B, C.white));
    B.round(-9.3, 1.05, 0.22, (K) => f.stool(K, C.white, C.coral, 0.45));
    pic(B, id, 'n', -7.4, 'sunset', 1.1, 0.55);
    byWall(B, id, 'n', -7.4, 1.6, 0.5, (K) => { f.cabinet(K, 1.6, 0.8, 0.5, C.teal, { n: 2, top: C.white }); f.bouquet(K, -0.4, 0.8, 0, 0.9, C.white, FLOWERS[0]); f.bottle(K, 0.4, 0.8, 0, 1, 0x2a6a40); P.glassOf(K, 0.6, 0.8, 0.1); P.glassOf(K, 0.25, 0.8, 0.12); });
    byWall(B, id, 'w', 5.0, 2.4, 1.0, () => { f.sofa(B.K, 2.4, 0xf0e0c8, [C.teal, C.coral, C.white], { d: 1.0 }); });
    port(B, id, 'w', 4.2); port(B, id, 'w', 5.8);
    potted(B, -15.4, 7.0, 'palm', 0.85, C.white);
    byWall(B, id, 's', -14.6, 1.1, 0.65, (K) => P.luggage(K, [0xf0e0c8, 0xf08a70, 0x4aa8b0]));
    teaTable(B, -8.2, 7.6, C.teal, C.coral, [-HP, HP]);
    potted(B, -5.6, 8.4, FLOWERS[0], 0.85, C.teal);
  },
  // The rest cabin: one irresistible bed.
  cabC(B) {
    const id = 'cabC', K = B.K, [bx, bz] = AT.restBed;
    B.roundRug('moon', ['#e89a8a'], -9.3, -5.9, 1.9, PAINT.moonRug);
    const w = 2.3, l = 2.7, cz = bz - 0.35;
    B.put(bx, cz, 0, w, l, (K) => {
      P.bed(K, w, l, { style: 'soft', frame: 0xe8d0a8, pad: 0x6a8ad0, cover: 0x4a6ad8, acc: 0xffc840, acc2: 0xff88a8, throw: 0xff9070, head: 1.6, open: true, check: 0.7 });
      K.push(-0.5, 0.72, -0.35, 0, 0, 0, 1.3); plush(K, 0, 0, 0, 0xffd860, 0.4); K.pop();
      // draped half tester behind the pillows
      for (const s of [-1, 1]) {
        brass(K); K.cyl(s * (w / 2 + 0.1), 0, -l / 2 - 0.05, 0.04, 0.04, 2.3, 6); K.ball(s * (w / 2 + 0.1), 2.36, -l / 2 - 0.05, 0.08, 0.08, 0.08, 8, 5);
        cloth(K, 0xffd8c8);
        K.grid(10, 8, (u, v) => { const pinch = v < 0.6 ? 1 - 0.6 * (v / 0.6) : 0.4 + 0.4 * ((v - 0.6) / 0.4), fo = Math.sin(u * TAU * 3); return [s * (w / 2 + 0.15 - u * 0.75 * pinch), 2.25 - v * 2.2, -l / 2 + 0.02 + fo * 0.04 + v * 0.05, 0.88 + fo * 0.15]; }, { two: true });
        cloth(K, C.gold); K.box(s * (w / 2), 0.93, -l / 2 + 0.06, 0.36, 0.06, 0.14, { b: 0.02 });
      }
      cloth(K, 0x6a8ad0); K.box(0, 2.28, -l / 2, w + 0.45, 0.12, 0.4, { b: 0.04 });
      cloth(K, 0xffe8d8); K.grid(24, 2, (u, v) => [(u - 0.5) * (w + 0.45), 2.3 - v * (0.14 + 0.12 * Math.sin(((u * 6) % 1) * PI)), -l / 2 + 0.22, 1 - v * 0.1], { two: true });
      P.festoon(B, [-w / 2, 2.0, -l / 2 + 0.26], [w / 2, 2.0, -l / 2 + 0.26], 0.2, [0xffd890, 0xffb0c8], 0.3);
    });
    // the alcove behind the bed
    const back = cz - l / 2, gapD = back - ROOMS[id].r[1];
    wood(K, 0xe8d0a8); K.box(bx, 0.45, back - gapD / 2, w + 0.3, 0.9, gapD, { b: 0.04, ao: 0.2 });
    cloth(K, 0x6a8ad0); K.box(bx, 0.93, back - gapD / 2, w + 0.2, 0.08, gapD - 0.1, { b: 0.03 });
    B.A.rect(bx, back - gapD / 2 + 0.1, w / 2, gapD / 2 + 0.1);
    for (let i = 0; i < 3; i++) f.cushion(K, bx - 0.7 + i * 0.7, 1.1, back - gapD / 2, 0.6, 0.3, Math.min(0.4, gapD - 0.2), [0xffd870, 0xffa8b8, 0xa8d8c8][i], 0.6);
    // slippers and a warm welcome
    for (const s of [-1, 1]) { cloth(K, 0xffa8b8); K.ball(bx + 1.7 + s * 0.14, 0.07, bz + 0.5, 0.11, 0.07, 0.2, 8, 5); cloth(K, C.linen); K.ball(bx + 1.7 + s * 0.14, 0.13, bz + 0.6, 0.07, 0.05, 0.07, 6, 4); }
    B.roundRug('bedrug', ['#ffd890'], bx, bz + 0.6, 2.2, ART.roundRug(['#f0b060', '#fff0d0', '#f6c878', '#fff0d0']));
    B.light(bx, bz + 0.6, 2.8, 0xffc880, 0.2);
    B.many(4, 14, bx, 0.9, bz, [0xffe090, 0xffc0d0, 0xc0d8ff], 0.11, { a: 1.4, b: 1.0, k: 1.6 });
    B.glow(bx, 1.3, bz, 0xffd090, 1.8, 0.18, 0.25);
    // floating Zs
    B.mover(bx + 0.9, 1.6, bz + 0.6, (k) => {
      const Z = [[-1, 1], [1, 1], [1, 0.55], [-0.3, -0.55], [1, -0.55], [1, -1], [-1, -1], [-1, -0.55], [0.3, 0.55], [-1, 0.55]];
      for (let i = 0; i < 3; i++) {
        const s = 0.14 + i * 0.05;
        k.push(i * 0.45, i * 0.42, 0, 0, -0.6, 0.15, s);
        k.mat(0x2c3c90, 'plain', F.enamel); k.extrude(Z.map(([x, y]) => [x * 1.25, y * 1.25]), -0.3, 0, { b: 0 });
        k.mat(0xd8a030, 'plain', F.lamp); k.extrude(Z, 0, 0.15, { b: 0 });
        k.pop();
      }
    }, (m, t) => { m.position.y = 1.55 + Math.sin(t * 1.5) * 0.12; m.rotation.z = Math.sin(t) * 0.08; });

    byWall(B, id, 'n', -15.45, 0.6, 0.5, () => P.nightstand(B, 0xe8d0a8, 0x6a8ad0, 0xffc880));
    B.put(bx + 1.9, -10.6, 0, 0.6, 0.5, () => P.nightstand(B, 0xe8d0a8, 0xffa8b8, 0xffc880));
    onWall(B, id, 'n', -15.45, () => f.picture(B, 'poster2', 0, 1.3, 0.45, 0.55, C.brass, { t: 0.05, matte: false, px: 128 }));
    onWall(B, id, 'n', -9.9, (K) => { P.porthole(K, 0, 1.17, 0.28); P.drapes(K, 0, 0.8, 1.45, 0.6, 0x6a8ad0); B.sun(0, 0.7, 1.8, 0.7, 0.12, 0.9); });
    byWall(B, id, 'n', -9.9, 1.8, 0.6, (K) => { f.cabinet(K, 1.8, 0.42, 0.6, 0xe8d0a8, { n: 2 }); f.cushion(K, 0, 0.5, 0, 1.75, 0.16, 0.58, 0xa8c0e8, 0.2); f.pillow(K, -0.6, 0.72, -0.1, 0.4, 0.36, 0.18, 0xffd870, 0.3, -0.3); f.openBook(B, 0.3, 0.58, 0.05, 0.2, 0x6a8ad0); });
    pic(B, id, 'n', -7.6, 'stars', 0.6, 0.55);
    byWall(B, id, 'n', -7.6, 1.5, 0.5, (K) => { f.cabinet(K, 1.5, 0.8, 0.5, 0xe8d0a8, { rows: 2, n: 2 }); f.bouquet(K, 0.4, 0.8, 0, 0.8, 0x8aa8d8, FLOWERS[3]); for (let i = 0; i < 3; i++) f.cushion(K, -0.35, 0.85 + i * 0.1, 0, 0.5, 0.1, 0.36, [C.linen, 0xa8c0e8, C.linen][i], 0.3); });
    byWall(B, id, 'w', -4.6, 1.05, 0.95, (K) => P.armchair(K, 0xffb8a0, 0x6a8ad0));
    port(B, id, 'w', -6.4);
    B.round(-15.4, -6.2, 0.3, () => f.floorLamp(B, 0xffc880));
    byWall(B, id, 's', -14.8, 1.1, 0.65, (K) => P.luggage(K, [0x6a8ad0, 0xe8c090, 0xffa8b8]));
    teaTable(B, -8.0, -3.3, 0x6a8ad0, 0xffd870, [-HP, HP]);
    potted(B, -5.6, -2.6, FLOWERS[3], 0.85, C.white);
    wood(K, C.teakD); K.box(-4.0, 1.5, -8.6, 0.1, 0.5, 0.1);
    B.at(-4.0, 1.9, -8.55, 0, () => B.sign('CABIN', 0, 0, 0, 1.0, 0.42, { bg: '#2a3a78', fg: '#ffe08a', glow: true }), -0.5);
  },
  // Sailors' berth: bunks, stripes, sea chests.
  cabD(B) {
    const id = 'cabD';
    B.rug('rugD', ['#f4ecd8'], 9.3, 15.8, 4, 2.8, { paint: PAINT.anchorRug('#f4ecd8', '#26407a', '#c83a34') });
    byWall(B, id, 'n', 7.0, 2.3, 1.15, (K) => { K.push(0, 0, 0, HP); P.bunk(K, 1.15, 2.3, { frame: C.white, cover: C.navy, cover2: C.red, stripe: 3, throw: false, ladder: -1 }); K.pop(); }, { gap: 0.15 });
    byWall(B, id, 'n', 10.0, 2.3, 1.15, (K) => { K.push(0, 0, 0, HP); P.bunk(K, 1.15, 2.3, { frame: C.white, cover: C.red, cover2: C.navy, stripe: 3, throw: false, ladder: -1 }); K.pop(); }, { gap: 0.15 });
    port(B, id, 'n', 12.6, 0.3);
    byWall(B, id, 'n', 12.6, 1.6, 0.5, (K) => {
      for (let i = 0; i < 3; i++) { paint(K, [0x5a7aa8, 0x6a8ab8, 0x5a7aa8][i]); K.box((i - 1) * 0.53, 0.45, 0, 0.5, 0.9, 0.5, { b: 0.03, ao: 0.2 }); metal(K); K.box((i - 1) * 0.53 + 0.15, 0.5, 0.26, 0.04, 0.14, 0.03, { b: 0 }); K.mat(C.ink, 'plain'); for (let j = 0; j < 3; j++) K.box((i - 1) * 0.53, 0.72 + j * 0.05, 0.255, 0.25, 0.02, 0.01, { b: 0 }); }
      // sailor cap
      cloth(K, C.linen); K.lathe(-0.4, 0.9, 0, [[0.16, 0], [0.17, 0.08], [0.2, 0.1], [0.14, 0.12], [0.12, 0.2], [0, 0.22]], 12);
    });
    onWall(B, id, 'e', 14.2, (K) => P.lifeRing(K, 0, 0.95, 0.12, 0.26));
    port(B, id, 'e', 16.0); onWall(B, id, 'e', 17.6, (K) => { K.push(0, 0.7, 0.1, 0, 0, 0, 0.6); sea.oars(K, 0, 0, 0); K.pop(); });
    byWall(B, id, 'e', 15.9, 1.2, 0.65, (K) => f.chest(K, 1.2, 0.65, 0.65, C.navy));
    B.round(13.4, 13.4, 0.35, (K) => { cloth(K, 0x6a7a50); K.lathe(0, 0, 0, [[0.25, 0], [0.28, 0.3], [0.26, 0.8], [0.12, 0.95], [0, 0.97]], 10); K.mat(C.rope, 'rope'); hring(K, 0, 0.85, 0, 0.22, 0.02, 10, 3); });
    byWall(B, id, 's', 12.6, 1.1, 0.65, (K) => P.luggage(K, [0x26407a, 0xc83a34, 0]));
    B.put(9.6, 19.2, PI, 1.8, 0.9, (K) => {
      f.table(K, 1.8, 0.9, 0.8, C.teakL);
      B.flat('chess', PAINT.chess, -0.3, 0.806, 0, 0.55, 0.55, { px: 128 });
      for (let i = 0; i < 8; i++) { K.mat(i < 4 ? C.ink : C.linen, 'plain', F.gloss); K.cyl(-0.48 + (i % 4) * 0.12, 0.81, (i < 4 ? -0.15 : 0.12) + (i % 2) * 0.06, 0.03, 0.02, 0.09, 6); }
      f.mug(K, 0.4, 0.8, 0.1, C.navy); f.bottle(K, 0.7, 0.8, 0.2, 1, 0x3a8a50); f.fruitBowl(K, 0.45, 0.8, -0.2);
    });
    for (const x of [8.3, 10.9]) B.round(x, 19.2, 0.25, (K) => f.stool(K, C.teak, C.red, 0.5));
    B.round(5.7, 19.3, 0.4, (K) => barrel(K, 0.9));
    P.coil(B.K, 6.6, 0, 19.4, 0.35);
  },
  // A studious passenger's cabin: green leather, books and plenty of luggage. t2 watches the door.
  cabE(B) {
    const id = 'cabE';
    B.rug('rugE', ['#2f5a44', '#e8d0a0', '#c8803a', '#6a2a2a'], 9.2, 4.6, 4.6, 3.2);
    byWall(B, id, 'n', 12.4, 2.3, 1.3, (K) => { K.push(0, 0, 0, -HP); P.bed(K, 1.3, 2.3, { style: 'brass', frame: C.mahog, cover: 0x3f7a58, acc: 0xd89040, throw: 0x8a3a30, head: 1.2 }); K.pop(); });
    port(B, id, 'n', 11.6); pic(B, id, 'n', 13.0, 'map', 0.8, 0.55);
    byWall(B, id, 'n', 9.6, 2.2, 0.5, (K) => {
      f.bookshelf(K, 2.2, 1.55, 0.45, C.mahog, { base: 0.45, rows: 2, pal: [0x8a2a2a, 0x2f5a44, 0x26407a, 0xc89040, 0x6a4a30] });
      f.globe(B, 0.6, 1.65, 0, 0.2); sea.shipModel(K, -0.5, 1.65, 0, 0.6);
    });
    byWall(B, id, 'n', 7.0, 1.8, 0.75, (K) => {
      sci.desk(K, 1.8, 0.75, 0.82, C.mahog, 0x3f6a50); sci.deskLamp(B, 0.6, 0.82, -0.15, -0.2);
      f.openBook(B, -0.1, 0.82, 0.08, 0.1); f.bookStack(K, -0.65, 0.82, -0.1, 4); f.scroll(K, 0.3, 0.82, 0.2, 0.4, 0.5);
    });
    pic(B, id, 'n', 7.0, 'diploma', 0.6, 0.45);
    B.put(7.0, 1.4, PI + 0.2, 0.5, 0.5, (K) => f.chair(K, C.mahog, 0x3f6a50));
    port(B, id, 'e', 3.0); port(B, id, 'e', 6.0);
    onWall(B, id, 'e', 4.5, () => f.picture(B, 'mountain', 0, 1.03, 0.9, 0.42, C.brass, { t: 0.05, px: 192 }));
    byWall(B, id, 'e', 7.6, 1.2, 0.65, (K) => P.trunk(K, 1.2, 0x2f5a44));
    byWall(B, id, 's', 11.6, 1.05, 0.95, (K) => P.armchair(K, 0x8a4a2a, 0x3f6a50));
    B.round(10.5, 8.4, 0.3, (K) => { f.roundTable(K, 0.32, 0.6, C.mahog); f.bookStack(K, 0, 0.6, 0, 3); });
    B.round(9.6, 8.5, 0.3, () => f.floorLamp(B));
    byWall(B, id, 's', 7.6, 1.1, 0.65, (K) => P.luggage(K, [0xd86a80, 0x8a2a2a, 0xc8a060]));
    byWall(B, id, 'e', 3.0, 1.0, 0.6, (K) => P.luggage(K, [0x8a6ab0, 0xe8c060, 0xf0a0b0]));
    potted(B, 5.6, 8.4, 'monstera', 0.8, 0x8a4a2a);
  },
  // Family cabin: pastels, toys, a round play rug. The find sits in the northeast corner.
  cabF(B) {
    const id = 'cabF';
    B.roundRug('rugF', ['#f08aa0', '#fbe8c8', '#f6c445', '#8ac8b8'], 9.0, -6.3, 2.2);
    byWall(B, id, 'n', 7.2, 1.9, 2.3, (K) => { P.bed(K, 1.9, 2.3, { style: 'soft', frame: C.white, pad: 0xf0a0b0, cover: 0xf08aa0, acc: 0x8ac8b8, acc2: 0xf6c445, throw: 0xf6c445, head: 1.35 }); plush(K, 0.3, 0.72, 0.1); });
    byWall(B, id, 'n', 8.75, 0.6, 0.5, () => P.nightstand(B, C.white, 0x8ac8b8));
    byWall(B, id, 'n', 10.0, 1.1, 2.0, (K) => { P.bed(K, 1.1, 2.0, { frame: 0x8ac8b8, cover: 0xf6c445, acc: 0xf08aa0, stripe: 3, throw: false, head: 1.0 }); plush(K, 0, 0.72, 0.0, 0x8ac0f0, -0.3); });
    port(B, id, 'n', 8.75, 0.22, 1.28); port(B, id, 'n', 11.6);
    pic(B, id, 'n', 13.0, 'drawing', 0.7, 0.52);
    port(B, id, 'e', -7.0); pic(B, id, 'e', -5.2, 'flowers', 0.5);
    byWall(B, id, 'e', -6.4, 1.6, 0.5, (K) => {
      f.cabinet(K, 1.6, 0.75, 0.5, 0x8ac8b8, { rows: 2, n: 2, top: C.white });
      for (let i = 0; i < 3; i++) f.pokeball(K, -0.5 + i * 0.25, 0.75, 0.05, 0.09, [0xe2453a, 0x3a78d8, 0xf0b030][i]);
      f.bouquet(K, 0.5, 0.75, 0, 0.7, C.white, FLOWERS[2]);
    });
    // toy chest and blocks
    byWall(B, id, 's', 12.8, 1.2, 0.6, (K) => { f.chest(K, 1.2, 0.6, 0.6, 0xf08aa0); plush(K, -0.2, 0.6, 0, 0xa8d890, PI); });
    P.beachBall(B.K, 11.6, 0, -2.6, 0.25);
    [[10.9, -2.5, 0], [11.15, -2.45, 0], [11.0, -2.5, 0.22]].forEach(([x, z, y], i) => { B.K.mat([C.red, C.blue, C.gold][i], 'plain', F.gloss); B.K.rbox(x, y + 0.11, z, 0.22, 0.22, 0.22, 0, i * 0.4, 0, { b: 0.02 }); });
    teaTable(B, 8.6, -3.3, 0xf08aa0, 0x8ac8b8, [-HP, HP]);
    byWall(B, id, 'w', -3.6, 1.1, 0.65, (K) => P.luggage(K, [0xf6c445, 0xf08aa0, 0x8ac8b8]));
    byWall(B, id, 'e', -4.0, 1.05, 0.95, (K) => P.armchair(K, 0x8ac8b8, 0xf6c445));
    onWall(B, id, 'n', 9.5, () => P.bunting(B, [-4.3, 1.75, 0.15], [4.3, 1.75, 0.15], 0.12, [0xf08aa0, 0xf6c445, 0x8ac8b8, 0x8ac0f0], 0.26));
  },
};

// ================================================================ galley
export function galley(B) {
  const id = 'galley', K = B.K;
  // range along the north wall
  byWall(B, id, 'n', -18.2, 3.0, 0.95, (K) => {
    const y = P.stove(B, 3.0, 0.95);
    P.pot(K, -1.0, y, -0.12, 0.26, 0.36, C.copper, 0xd86030); P.pot(K, 0, y, 0.15, 0.24, 0.26, C.steel, 0xe8c060);
    P.pan(K, 1.0, y, 0.2, 0.4); P.pot(K, 1.0, y, -0.18, 0.17, 0.2, C.red); P.pan(K, -1.0, y, 0.25, 2.6, 0x80b040);
    B.many(1, 12, -1.0, y + 0.4, -0.12, 0xffffff, 0.24, { a: 1.3 }); B.many(1, 10, 0, y + 0.3, 0.15, 0xffffff, 0.2, { a: 1.1 });
    B.light(0, 1.2, 1.6, 0xff9040, 0.18);
  });
  onWall(B, id, 'n', -18.2, (K) => {
    metal(K); K.box(0, 2.15, 0.45, 3.1, 0.25, 0.9, { b: 0.04 }); K.rbox(0, 2.4, 0.3, 2.8, 0.3, 0.6, 0.3, 0, 0, { b: 0.04 });
    metal(K, C.copper); K.rod([-1.3, 1.75, 0.1], [1.3, 1.75, 0.1], 0.02, 0.02, 5);
    for (let i = 0; i < 6; i++) { const x = -1.1 + i * 0.44; metal(K, i % 2 ? C.copper : C.steel); K.rod([x, 1.75, 0.12], [x, 1.55, 0.12], 0.015, 0.015, 4); disc(K, x, 1.45, 0.1, 0.13 + (i % 3) * 0.02, 0.06, 12); }
  });
  byWall(B, id, 'n', -14.3, 4.4, 0.85, (K) => {
    const y = P.counter(K, 4.4, 0.85, 0xe8eef2);
    // sink
    metal(K, 0x8a96a4); K.box(1.2, y + 0.005, 0.02, 1.0, 0.02, 0.55, { b: 0.01 });
    K.mat(0x8ac8e0, 'plain', F.gloss); K.box(1.2, y + 0.017, 0.02, 0.85, 0.01, 0.42, { b: 0 });
    metal(K); K.tube(curve([[1.2, y, -0.33], [1.2, y + 0.4, -0.33], [1.2, y + 0.45, -0.15], [1.2, y + 0.32, -0.1]], 8), 0.025, 6);
    P.plates(K, 1.95, y, 0.05, 7); P.plates(K, 0.4, y, -0.15, 5);
    // prep board
    wood(K, C.teakL); K.box(-0.7, y + 0.025, 0.05, 0.9, 0.05, 0.5, { b: 0.015 });
    for (let i = 0; i < 4; i++) { K.mat(0xf07a20, 'plain'); K.rod([-1.0 + i * 0.1, y + 0.08, -0.08], [-0.98 + i * 0.1, y + 0.08, 0.15], 0.035, 0.01, 6); }
    K.mat(0x70b040, 'leaf'); K.ball(-0.45, y + 0.15, 0.05, 0.13, 0.12, 0.13, 8, 6, { wob: 0.1 });
    P.loaf(K, -1.7, y, 0.1, 0.3); P.loaf(K, -1.75, y, -0.18, -0.2, 0.9);
    for (let i = 0; i < 4; i++) f.jar(K, -1.2 + i * 0.25 + (i > 1 ? 0.6 : 0), y, -0.3, 0.9, [0xf0c060, 0xe87a6a, 0x8ac8a0, 0xf4e0c0][i]);
  });
  onWall(B, id, 'n', -14.8, () => f.picture(B, 'menu', 0, 1.28, 1.0, 0.5, C.teakD, { paint: PAINT.menu, t: 0.05, matte: false, px: 256 }));
  port(B, id, 'n', -13.1, 0.22, 1.28);
  onWall(B, id, 'n', -16.0, (K) => { brass(K); disc(K, 0, 1.3, 0.02, 0.2, 0.05); K.mat(C.linen, 'plain'); disc(K, 0, 1.3, 0.07, 0.16, 0.01, 16, 0); K.mat(C.ink, 'plain'); K.box(0, 1.35, 0.085, 0.02, 0.12, 0.01, { b: 0 }); K.box(0.04, 1.3, 0.085, 0.09, 0.02, 0.01, { b: 0 }); });

  // west wall: cold store, second range, shelving
  byWall(B, id, 'w', 24.2, 1.6, 0.9, (K) => {
    metal(K, 0xc8d0d8); K.box(0, 0.95, 0, 1.6, 1.9, 0.9, { b: 0.05, ao: 0.2 });
    for (const s of [-1, 1]) { metal(K, 0xd8e0e8); K.box(s * 0.39, 1.0, 0.46, 0.74, 1.6, 0.04, { b: 0.02 }); metal(K, 0x6a7480); K.box(s * 0.1, 1.05, 0.52, 0.04, 0.5, 0.05, { b: 0.01 }); }
    f.wicker(K, -0.3, 1.9, 0, 0.3, 0.22, [0xf08a30, 0xe2453a, 0xf6c83a]);
  });
  byWall(B, id, 'w', 26.6, 2.0, 0.95, (K) => {
    const y = P.stove(B, 2.0, 0.95);
    P.pot(K, -0.5, y, 0, 0.32, 0.42, C.steel, 0xc88a40); P.pot(K, 0.5, y, 0.1, 0.22, 0.24, 0x3a6ab8);
    B.many(1, 12, -0.5, y + 0.45, 0, 0xffffff, 0.26, { a: 1.3 });
    // stirring ladle
    B.mover(-0.5, y + 0.3, 0, (k) => { wood(k, C.teakL); k.rod([0.12, 0, 0], [0.3, 0.5, 0], 0.02, 0.02, 5); }, (m, t) => { m.rotation.y = t * 2.2; });
  });
  byWall(B, id, 'w', 29.4, 2.8, 0.6, (K) => {
    f.bookshelf(K, 2.6, 1.5, 0.55, 0xd8dee4, { rows: 3, base: 0.12, fill: (K, x0, x1, y, rh, r, i) => {
      const n = Math.floor((x1 - x0) / 0.3);
      for (let j = 0; j < n; j++) {
        const x = x0 + 0.15 + j * 0.3;
        if (r === 0) P.pot(K, x, y, 0.03, 0.12, 0.18, j % 2 ? C.copper : C.steel);
        else if (r === 1) (i ? f.bottle : f.jar)(K, x, y, 0.05, 1.1, K.pick([0xe8a040, 0xd85040, 0x80b050, 0xf0e0c0, 0x8a5a30]));
        else P.plates(K, x, y, 0.05, 4 + (j % 3), 0.13);
      }
      return true;
    } });
  });
  // prep island tucked against the east wall, north of the door
  byWall(B, id, 'e', 24.6, 2.4, 0.9, (K) => {
    const y = P.counter(K, 2.4, 0.9, 0x4a78b0, 0xd8a870);
    P.cake(K, -0.6, y, 0, 0.9); P.tray(K, 0.3, y, 0, 0.7, 0.45, 0xc8803a, [0xe8b060, 0xd89048]);
    f.fruitBowl(K, 0.95, y, 0.05);
  });
  byWall(B, id, 'e', 31.6, 0.8, 0.6, (K) => P.vegCrate(K, [0xe2453a, 0xf05a40]));
  byWall(B, id, 'e', 32.6, 0.8, 0.6, (K) => P.vegCrate(K, [0xf6a030, 0xf6c83a]));
  byWall(B, id, 's', -11.8, 0.8, 0.6, (K) => P.vegCrate(K, [0x70b040, 0x9cc84a]));
  P.sack(K, -19.5, 0, 31.1, 1, 0xe8dcc0, 0.4); P.sack(K, -19.5, 0, 33.5, 1.05, 0xd8c098, 1.2); P.sack(K, -17.0, 0, 33.6, 0.9, 0xe8dcc0, 2);
  B.A.circ(-19.5, 31.1, 0.35); B.A.circ(-19.5, 33.5, 0.35); B.A.circ(-17.0, 33.6, 0.32);
  // butcher's block jutting from the west wall
  B.put(-18.15, 29.4, 0, 2.2, 1.1, (K) => {
    wood(K, C.teak); for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(a * 0.95, 0.42, b * 0.42, 0.12, 0.84, 0.12, { b: 0.02 });
    K.box(0, 0.25, 0, 2.0, 0.05, 0.9, { b: 0.01 });
    wood(K, C.teakL); K.box(0, 0.9, 0, 2.2, 0.14, 1.1, { b: 0.03 });
    P.pot(K, -0.5, 0.28, 0, 0.25, 0.3, C.copper); P.pot(K, 0.4, 0.28, 0.05, 0.22, 0.26, C.steel);
    const y = 0.97;
    // a whole fish on a board
    K.mat(0x8ab0c8, 'plain', F.gloss); K.ball(-0.5, y + 0.08, 0.1, 0.38, 0.09, 0.14, 12, 6);
    K.mat(0x5a88a8, 'plain'); K.push(-0.1, y + 0.08, 0.1, 0, HP); K.extrude([[-0.05, 0], [0.18, 0.14], [0.18, -0.14]], -0.02, 0.02, { b: 0 }); K.pop();
    K.mat(C.ink, 'plain'); K.ball(-0.75, y + 0.15, 0.14, 0.025, 0.02, 0.025, 5, 3);
    K.mat(0xf6e060, 'plain', F.gloss); for (let i = 0; i < 3; i++) K.cyl(-0.8 + i * 0.25, y, -0.25, 0.07, 0.07, 0.03, 10, { b: 0 });
    // mixing bowl and pie
    K.mat(C.linen, 'plain', F.gloss); K.lathe(0.35, y, -0.15, [[0.12, 0], [0.24, 0.18], [0.22, 0.18], [0, 0.1]], 14);
    K.mat(0xf0d890, 'plain'); K.cyl(0.35, y + 0.12, -0.15, 0.2, 0.2, 0.01, 12, { b: 0 });
    K.mat(0xd89048, 'plain'); K.cyl(0.7, y, 0.25, 0.2, 0.24, 0.08, 14); K.mat(0xc83040, 'plain', F.gloss); K.cyl(0.7, y + 0.08, 0.25, 0.19, 0.19, 0.01, 14, { b: 0 });
    K.mat(0xe8b060, 'plain'); for (let i = -1; i <= 1; i++) { K.box(0.7 + i * 0.1, y + 0.1, 0.25, 0.04, 0.02, 0.36, { b: 0 }); K.box(0.7, y + 0.105, 0.25 + i * 0.1, 0.36, 0.02, 0.04, { b: 0 }); }
  });
  // floor mats and drain
  K.mat(0x4a5a6a, 'cloth'); K.box(-15.5, 0.012, 23.7, 6, 0.024, 0.7, { b: 0.01 }); K.box(-18.4, 0.012, 26.6, 0.7, 0.024, 2.2, { b: 0.01 });
  metal(K, 0x6a7480); K.cyl(-13.8, 0, 30.5, 0.25, 0.25, 0.01, 12, { b: 0 });
  K.mat(C.ink, 'plain'); for (let i = -2; i <= 2; i++) K.box(-13.8 + i * 0.08, 0.012, 30.5, 0.03, 0.005, 0.3, { b: 0 });
}

// ================================================================ hold
export function hold(B) {
  const id = 'hold', K = B.K, cols = [0xc08a55, 0xa8744a, 0xc89a60, 0x9a7a58], marks = [C.red, C.blue, 0x3a8a50, C.gold, null];
  let n = 0;
  const stack = (x, z, w, h, d, levels = 1, ry = 0) => {
    let y = 0;
    for (let i = 0; i < levels; i++) { const k = 1 - i * 0.18; P.cargo(K, x, y, z, w * k, h * k, d * k, cols[n % 4], ry + (i ? 0.2 * ((n % 3) - 1) : 0), marks[n++ % 5]); y += h * k; }
    B.A.rect(x, z, w / 2, d / 2, ry); B.blobs.add(x, z, w / 2, d / 2, ry, 0.35);
  };
  stack(-19.1, 37.9, 1.5, 1.3, 1.5, 2); stack(-17.4, 37.75, 1.4, 1.1, 1.2, 2, 0.05);
  stack(-11.4, 37.8, 1.5, 1.2, 1.3, 2); stack(-9.0, 38.0, 1.7, 1.4, 1.7, 2);
  stack(-19.2, 39.7, 1.3, 1.1, 1.5, 1); stack(-19.3, 41.3, 1.1, 1.0, 1.2, 2, 0.1);
  stack(-8.9, 40.0, 1.5, 1.2, 1.6, 2); stack(-8.8, 41.8, 1.3, 1.0, 1.4, 1, -0.08);
  stack(-19.4, 46.4, 1.0, 0.9, 1.0, 1);
  stack(-15.6, 46.3, 1.6, 0.9, 1.1, 1); stack(-13.9, 46.35, 1.3, 0.8, 1.0, 1, 0.06);
  stack(-9.0, 46.1, 1.6, 1.0, 1.5, 1); stack(-10.7, 46.4, 1.2, 0.8, 1.0, 1, -0.1);
  for (const [x, z] of [[-19.4, 42.7], [-18.6, 42.9], [-8.6, 43.3], [-8.6, 44.2], [-9.4, 43.7]]) B.round(x, z, 0.38, (K) => barrel(K, 1.05, K.pick([0xa86c40, 0x8a5a3a, 0x6a7a8a])));
  // sacks on a pallet
  B.put(-10.6, 39.6, 0.1, 1.4, 1.1, (K) => { wood(K, 0xb89060); for (let i = 0; i < 5; i++) K.box(0, 0.1, -0.44 + i * 0.22, 1.4, 0.05, 0.18, { b: 0 }); for (const x of [-0.6, 0, 0.6]) K.box(x, 0.04, 0, 0.1, 0.08, 1.1, { b: 0 }); P.sack(K, -0.35, 0.12, -0.2, 0.9); P.sack(K, 0.35, 0.12, -0.2, 0.95, 0xc8b088, 1); P.sack(K, 0, 0.12, 0.25, 0.9, 0xd8c098, 2); });
  P.coil(K, -16.8, 0, 46.3, 0.45); B.A.circ(-16.8, 46.3, 0.4);
  // flush hatch grating in the middle of the hold
  K.mat(0x5a5e68, 'plain', F.plate); pat(K, -16.2, 40.6, -11.8, 44.4, 0.008);
  metal(K, 0x4a4c56); for (const z of [40.6, 44.4]) K.box(-14, 0.015, z, 4.6, 0.03, 0.2, { b: 0.01 }); for (const x of [-16.2, -11.8]) K.box(x, 0.015, 42.5, 0.2, 0.03, 4.0, { b: 0.01 });
  K.mat(0xd8a830, 'plain'); for (let i = 0; i < 11; i++) for (const z of [40.3, 44.7]) flat(K, -16.2 + i * 0.4, z - 0.08, -16.0 + i * 0.4, z + 0.08, 0.01);
  // more cargo along the walls
  stack(-17.9, 39.3, 1.0, 0.9, 1.0, 1, 0.3);
  stack(-10.3, 43.6, 1.0, 0.9, 1.0, 1, 0.25); stack(-14.6, 45.2, 0.9, 0.8, 0.8, 1, -0.2);
  for (const [x, z, r] of [[-19.4, 44.3, 0.3], [-19.3, 45.2, 1.4], [-11.6, 46.5, 2.2], [-18.3, 40.3, 0.8]]) { P.sack(K, x, 0, z, 1, 0xc8b088, r); B.A.circ(x, z, 0.32); }
  // a spare anchor and rolled canvas
  K.push(-12.5, 0.1, 46.0, 0.5, -HP); P.anchorMark(K, 0, 0, 0, 0.8, 0x4a4c56); K.pop(); B.A.circ(-12.5, 46.0, 0.55);
  B.put(-18.3, 41.6, 0.05, 0.8, 1.6, (K) => { for (const [x, y, c] of [[-0.2, 0.2, 0xd8ccb0], [0.2, 0.2, 0x6a8a7a], [0, 0.52, 0xc8b898]]) { cloth(K, c); K.rod([x, y, -0.9], [x, y, 0.9], 0.2, 0.2, 10, { bottom: true }); } });
  // caged lamps, pipes, manifest
  for (const [s, t] of [['n', -16.5], ['n', -12.2], ['w', 42.3], ['e', 42.8]]) onWall(B, id, s, t, (K) => {
    const y = s === 'n' ? 1.3 : 1.1;
    metal(K, C.iron); K.box(0, y, 0.05, 0.25, 0.35, 0.1); K.mat(0xffc060, 'plain', F.lamp); K.ball(0, y, 0.2, 0.12, 0.16, 0.12, 8, 6);
    metal(K, C.iron); hring(K, 0, y, 0.2, 0.14, 0.015, 10, 3);
    B.glow(0, y, 0.3, 0xffa040, 1.2, 0.4, 0.1); B.light(0, 1.5, 2.4, 0xffa040, 0.16);
  });
  onWall(B, id, 'w', 42, (K) => { metal(K, 0xa04a3a); K.rod([-4.8, 1.25, 0.22], [4.8, 1.25, 0.22], 0.06, 0.06, 6); metal(K, 0x4a7a6a); K.rod([-4.8, 1.08, 0.22], [4.8, 1.08, 0.22], 0.045, 0.045, 6); });
  onWall(B, id, 'e', 44.8, () => f.picture(B, 'manifest', 0, 0.85, 0.6, 0.7, C.teakD, { paint: PAINT.manifest, t: 0.04, matte: false, z: 0.05, px: 128 }));
  onWall(B, id, 'n', -18.3, (K) => sea.net(K, 0, 0.3, 0.2, 2.4, 1.2));
}

// ================================================================ lounge
export function lounge(B) {
  const id = 'lounge', K = B.K;
  runner(K, -1.9, -28, 1.9, -14);
  // dance floor under the dancer
  const [dx, dz] = AT.dancer, fx0 = dx - 3.5, fx1 = dx + 3.5, fz0 = dz - 2.5, fz1 = dz + 3.5;
  K.mat(0xffffff, 'plain', F.disco); pat(K, fx0, fz0, fx1, fz1, 0.02, (x, z) => [x - dx - 0.5, z - dz - 0.5]);
  brass(K); for (const z of [fz0, fz1]) K.box(dx, 0.02, z, 7.16, 0.04, 0.12, { b: 0.01 }); for (const x of [fx0, fx1]) K.box(x, 0.02, (fz0 + fz1) / 2, 0.12, 0.04, 6.1, { b: 0.01 });
  B.light(dx, dz + 0.5, 5.5, 0xc080ff, 0.12);

  // stage curtain and banner behind the floor
  onWall(B, id, 'n', dx, (K) => {
    cloth(K, 0x8a1e2e);
    K.grid(40, 2, (u, v) => { const fo = Math.sin(u * TAU * 14); return [(u - 0.5) * 8, v * 1.9, 0.14 + fo * 0.06, 0.8 + fo * 0.25 + v * 0.1]; }, { two: true });
    cloth(K, C.gold); K.box(0, 1.95, 0.1, 8.3, 0.14, 0.4, { b: 0.03 });
    B.art('party', PAINT.party, 0, 1.3, 0.24, 4.4, 0.8, { px: 512 });
    brass(K); K.box(0, 1.3, 0.21, 4.56, 0.96, 0.04, { b: 0.01 });
    for (let i = 0; i < 16; i++) { K.mat(0xffd890, 'plain', F.twinkle); K.phase = (i % 4) / 4; K.ball(-4 + (i * 8) / 15, 2.08, 0.2, 0.07, 0.07, 0.07, 6, 4); }
    K.phase = 0;
  });
  // speakers and a drum kit at the back of the floor
  for (const s of [-1, 1]) B.put(dx + s * 3.9, -27.4, 0, 0.8, 0.7, (K) => { K.mat(C.ink, 'plain'); K.box(0, 0.65, 0, 0.8, 1.3, 0.7, { b: 0.05 }); metal(K, 0x6a6a78); disc(K, 0, 0.45, 0.35, 0.28, 0.03); disc(K, 0, 1.0, 0.35, 0.14, 0.03); });
  B.put(dx - 1.6, -27.0, 0, 2.2, 1.3, (K) => {
    const drum = (x, y, z, r, h, tilt = 0) => { K.push(x, y, z, 0, tilt); K.mat(C.red, 'plain', F.gloss); K.cyl(0, 0, 0, r, r, h, 16, { bottom: true }); K.mat(C.linen, 'plain'); K.cyl(0, h, 0, r * 0.95, r * 0.95, 0.01, 16, { b: 0 }); brass(K); hring(K, 0, h, 0, r, 0.02, 16, 3); K.pop(); };
    drum(0, 0.38, 0.0, 0.38, 0.45, HP); drum(-0.3, 0.85, 0.0, 0.2, 0.22, 0.3); drum(0.3, 0.85, 0.0, 0.2, 0.22, 0.3); drum(0.75, 0.3, 0.1, 0.26, 0.35); drum(-0.7, 0.6, 0.2, 0.22, 0.14);
    for (const [x, y] of [[-0.95, 1.25], [0.95, 1.35]]) { metal(K); K.cyl(x, 0, -0.2, 0.015, 0.015, y, 4); brass(K); K.lathe(x, y, -0.2, [[0.3, 0], [0.05, 0.06], [0, 0.07]], 14); }
    metal(K); K.cyl(-0.7, 0, 0.2, 0.02, 0.02, 0.6, 4);
  });
  B.round(dx + 1.2, -26.9, 0.2, (K) => { metal(K); K.cyl(0, 0, 0, 0.18, 0.15, 0.04, 10); K.cyl(0, 0, 0, 0.015, 0.015, 1.5, 4); K.mat(C.ink, 'plain', F.gloss); K.ball(0, 1.55, 0.05, 0.06, 0.06, 0.06, 8, 6); });

  // buffet along the northwest wall
  byWall(B, id, 'n', -8.4, 8.4, 1.2, (K) => {
    const w = 8.4, d = 1.2, h = 0.9;
    cloth(K, C.linen); K.box(0, h / 2, 0, w, h, d, { b: 0.04, ao: 0.15 });
    cloth(K, C.carpet); K.grid(60, 2, (u, v) => { const sc = Math.sin(((u * 10) % 1) * PI); return [(u - 0.5) * (w + 0.04), h + 0.01 - v * (0.18 + sc * 0.2), d / 2 + 0.03 + sc * 0.03 * v, 1 - v * 0.15]; }, { two: true });
    cloth(K, C.gold); K.box(0, h + 0.005, 0, w - 0.2, 0.012, 0.5, { b: 0 });
    P.plates(K, -3.8, h, 0.25, 8); P.plates(K, -3.8, h, -0.2, 6);
    P.tray(K, -2.9, h, 0, 0.9, 0.6, 0x6aa040, [0xe2453a, 0xf6c83a, 0x9cc84a]);
    P.cloche(K, -1.9, h, 0.1); P.cloche(K, -1.35, h, -0.2, 0.2);
    P.cake(K, -0.3, h, 0, 1.25);
    // roast
    metal(K, 0xd8dee6); K.cyl(0.9, h, 0, 0.42, 0.45, 0.03, 16);
    K.mat(0xb86a28, 'plain', F.gloss); K.ball(0.9, h + 0.2, 0, 0.3, 0.2, 0.22, 12, 8);
    for (const s of [-1, 1]) { K.ball(1.15, h + 0.2, s * 0.17, 0.14, 0.08, 0.08, 8, 5); K.mat(C.linen, 'plain'); K.ball(1.3, h + 0.24, s * 0.2, 0.04, 0.04, 0.04, 5, 3); K.mat(0xb86a28, 'plain', F.gloss); }
    B.many(1, 8, 0.9, h + 0.4, 0, 0xffffff, 0.18, { a: 0.8 });
    // canapes shaped like Poke Balls
    metal(K, 0xd8dee6); K.box(1.95, h + 0.03, 0.05, 0.8, 0.06, 0.55, { b: 0.02 });
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) f.pokeball(K, 1.68 + i * 0.18, h + 0.06, -0.11 + j * 0.16, 0.065);
    for (let i = 0; i < 3; i++) P.loaf(K, 2.8 + (i % 2) * 0.1, h + (i === 2 ? 0.14 : 0), -0.15 + (i % 2) * 0.28 - (i === 2 ? 0.14 : 0), 0.2 * i);
    // punch bowl
    K.mat(0xd8f0ff, 'plain', F.gloss); K.lathe(3.6, h, 0, [[0.12, 0], [0.3, 0.12], [0.36, 0.3], [0.33, 0.3]], 16);
    K.mat(0xe8304a, 'plain', F.gloss); K.cyl(3.6, h + 0.26, 0, 0.33, 0.33, 0.01, 16, { b: 0 });
    for (let i = 0; i < 4; i++) P.glassOf(K, 3.2 + i * 0.22, h, 0.45, 0xe8304a);
    f.bouquet(K, -1.0, h, -0.4, 0.7, C.white, FLOWERS[1]);
  }, { gap: 0.15 });
  for (const x of [-11.5, -8.4, -5.3]) onWall(B, id, 'n', x, () => B.art('deco', PAINT.deco, 0, 1.25, 0.03, 2.2, 0.62, { px: 384 }));
  for (const x of [-13.2, -10, -6.8, -3.8]) sconce(B, id, 'n', x, 1.2);

  // bar on the west wall
  byWall(B, id, 'w', -21.5, 5.0, 0.5, (K) => {
    f.bookshelf(K, 5.0, 1.5, 0.45, C.mahog, { base: 0.6, rows: 2, bays: 3, fill: (K, x0, x1, y) => { for (let x = x0 + 0.1; x < x1 - 0.05; x += Q < 0.6 ? 0.4 : 0.27) f.bottle(K, x, y, 0.05, K.rnd(0.9, 1.15), K.pick([0x3a8a50, 0xc87a20, 0x8a2a3a, 0x4a8ac8, 0xe8d8a0])); return true; } });
  });
  B.put(-12.0, -21.5, HP, 4.6, 0.7, (K) => {
    wood(K, C.mahog); K.box(0, 0.52, 0, 4.6, 1.04, 0.7, { b: 0.05, ao: 0.2 });
    for (let i = 0; i < 6; i++) { cloth(K, C.navy); K.box(-1.9 + i * 0.76, 0.55, 0.36, 0.6, 0.6, 0.03, { b: 0.01 }); }
    K.mat(0xf4ecdc, 'plain', F.gloss); rslab(K, 0, 0.05, 4.8, 0.9, 0.2, 1.04, 1.12, { b: 0.03 });
    brass(K); K.rod([-2.3, 0.2, 0.5], [2.3, 0.2, 0.5], 0.03, 0.03, 6);
    for (let i = 0; i < 6; i++) P.glassOf(K, -1.8 + i * 0.7, 1.12, 0.15, [0xf8c040, 0xe8304a, 0x40c8c0, 0xf08a30][i % 4]);
    f.fruitBowl(K, 0.3, 1.12, -0.15);
  });
  B.A.rect(-13.0, -21.5, 1.0, 2.4);
  for (let i = 0; i < 4; i++) B.round(-11.0, -23.2 + i * 1.15, 0.22, (K) => P.barStool(K));

  // supper tables beside the banquettes, and a medallion rug where the waiter stands
  B.roundRug('galarug', ['#6a2a50'], -7.2, -22.3, 3.0, ART.emblemRug('#5a2a5a', '#e8c070', '#e88aa0'));
  for (const [x, z] of [[-6.6, -16.9], [7.0, -16.9]]) {
    B.round(x, z, 0.8, (K) => {
      P.clothTable(K, 0.8, 0.8, C.linen, 0xe8c890);
      f.bouquet(K, 0, 0.82, 0, 0.8, C.white, FLOWERS[0]);
      for (let i = 0; i < 4; i++) { const a = i * HP + 0.4; f.plate(K, Math.cos(a) * 0.55, 0.82, Math.sin(a) * 0.55, 0.15); P.glassOf(K, Math.cos(a + 0.5) * 0.5, 0.82, Math.sin(a + 0.5) * 0.5, i % 2 ? 0xf8c040 : 0xc8304a); }
    });
    for (let i = 0; i < 4; i++) { const a = i * HP + 0.4, ang = Math.atan2(Math.cos(a), Math.sin(a)); B.put(x + Math.sin(ang) * 1.15, z + Math.cos(ang) * 1.15, ang + PI, 0.5, 0.5, (K) => P.seat(K, C.mahog, C.carpet), { solid: false }); }
    B.A.circ(x, z, 1.3);
  }
  // confetti around the dance floor
  for (let i = 0; i < many(160, 50); i++) {
    const x = dx + K.rnd(-4.5, 6), z = dz + K.rnd(-3.5, 5.5);
    if (x > fx0 - 0.1 && x < fx1 + 0.1 && z > fz0 - 0.1 && z < fz1 + 0.1) continue;
    K.mat(K.pick([C.gold, 0xff6a90, 0x60c0ff, C.linen, 0x80e0a0]), 'plain');
    const a = K.R() * 3, c = Math.cos(a) * 0.06, s = Math.sin(a) * 0.06;
    K.face([[x - c, 0.012, z - s], [x - s * 0.5, 0.012, z + c * 0.5], [x + c, 0.012, z + s], [x + s * 0.5, 0.012, z - c * 0.5]], [0, 1, 0]);
  }
  // grand piano in the southwest
  B.roundRug('pianorug', ['#7a1e2e'], -11.2, -16.6, 2.3, ART.emblemRug('#7a1e2e', '#e8c070', '#f4e4c4'));
  B.put(-11.3, -16.5, 0.75, 1.7, 2.2, (K) => { K.push(0, 0, -0.2); P.piano(K); K.pop(); });
  B.A.circ(-10.4, -15.55, 0.4);
  // notes drifting up
  B.mover(-11.3, 2.0, -16.6, (k) => {
    for (let i = 0; i < 3; i++) { k.mat([0xffd870, 0xff9ac0, 0x90d8ff][i], 'plain', F.lamp); k.push(Math.cos(i * 2.1) * 0.6, i * 0.25, Math.sin(i * 2.1) * 0.6, 0, -0.4); k.ball(0, 0, 0, 0.1, 0.08, 0.04, 8, 5); k.box(0.08, 0.17, 0, 0.03, 0.34, 0.03, { b: 0 }); k.rbox(0.15, 0.3, 0, 0.16, 0.05, 0.03, 0, 0, -0.4, { b: 0 }); k.pop(); }
  }, (m, t) => { m.rotation.y = t * 0.6; m.position.y = 2.1 + Math.sin(t * 1.4) * 0.12; });

  // banquettes along the south wall and a cocktail table
  for (const x of [-6.6, 7.0, 11.2]) byWall(B, id, 's', x, 2.6, 0.9, (K) => f.sofa(K, 2.6, x < 0 ? C.carpet : 0x2a7a8a, [C.gold, C.linen, C.coral], { d: 0.9 }));
  B.round(11.2, -16.0, 0.55, (K) => {
    P.clothTable(K, 0.55, 0.75, C.linen, C.carpet);
    f.candle(B, 0, 0.77, 0, 0.15); P.glassOf(K, 0.28, 0.77, 0.1, 0xf8c040); P.glassOf(K, -0.25, 0.77, -0.1, 0xe8304a);
    f.plate(K, -0.1, 0.77, 0.3, 0.13); K.mat(0xff8aa0, 'plain'); K.cyl(-0.1, 0.79, 0.3, 0.07, 0.07, 0.08, 8);
  });
  // east wall seating
  byWall(B, id, 'e', -25.6, 2.6, 1.0, (K) => f.sofa(K, 2.6, C.carpet, [C.gold, C.linen], { d: 1.0 }));
  byWall(B, id, 'e', -17.0, 1.05, 0.95, (K) => P.armchair(K, C.gold, C.navy));
  for (const z of [-26.4, -24.8, -17.6, -15.6]) port(B, id, 'e', z);
  for (const z of [-25.6, -17.6]) port(B, id, 'w', z);
  potted(B, -13.4, -25.6, 'palm', 1.0, C.white); potted(B, 13.4, -14.6, 'palm', 1.0, C.white); potted(B, -3.6, -14.6, 'palm', 0.9, C.white); potted(B, 3.6, -14.6, 'palm', 0.9, C.white);

  // balloons
  [[-3.5, -27.5], [11.8, -27.4], [-13.5, -18.6], [13.5, -23.7], [13.5, -18.8], [-8.6, -14.5], [9.1, -14.5], [13.0, -27.5]].forEach(([x, z], i) =>
    B.round(x, z, 0.15, (K) => P.balloons(K, 0, 0, 0, 5, undefined, 2.1 + (i % 2) * 0.3), { blob: 0 }));
  // festoons across the ceiling line, high enough to stay out of the way
  for (const s of [-1, 1]) {
    for (const [a, b] of [[[s * 3.2, 2.6, -28.2], [s * 14.2, 2.4, -24.5]], [[s * 14.2, 2.4, -24.5], [s * 14.2, 2.4, -17.5]]]) P.festoon(B, a, b, 0.35);
    for (const [x, z] of [[s * 3.2, -28.2], [s * 14.2, -24.5], [s * 14.2, -17.5]]) { brass(K); K.cyl(x, 1.2, z, 0.04, 0.04, z < -28 ? 1.45 : 1.25, 6); }
  }
}
