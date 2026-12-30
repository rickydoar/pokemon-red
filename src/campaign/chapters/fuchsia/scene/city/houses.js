import * as c from '../../../../../hd/world/civic/common.js';
import { wall, hole, windowUnit, lantern, wallLantern, chimney, pot, flowerBox } from '../../../../../hd/town/parts.js';
import { barrel, crate, bench, woodpile } from '../../../../../hd/town/props.js';
import { lifeRing, bucket, netRack } from '../../../../../hd/world/trails/cerulean/props.js';
import { lobsterPot, ropeCoil, pack } from '../../../../../hd/world/trails/cape/props.js';
import { telescope, sacks } from '../../../../../hd/world/trails/pallet/props.js';
import { rowboat } from '../../../../../hd/world/regions/cape/boats.js';
import { shuriken } from './dojo.js';
import { P, STONES, BLOOMS, BLOOMS2, BLOOMS3, FX, CFX, HP, Q, NB, mix, mul, curve, sag, lacquer, gold, lamp, roof, gable, gableWall, thatch, thatchCone, chochin, noren, koinobori, shoji, moonWindow, slats, logBeam, lash, blossomPts, starPts, broadleaf } from './kit.js';

// Exteriors of Fuchsia's homes, the warden's lodge, the angler's hut and the town services.

const at = (K, x, y, z, ry, fn, s = 1) => { K.push(x, y, z, ry, 0, 0, s); fn(); K.pop(); };
const WOODSIGN = { bg: '#6a4026', fg: '#ffe9b8', edge: '#e0b060', frame: 0x5a3a24, tex: 'wood', r: 0.06, size: 0.74, shadow: 'rgba(30,12,0,0.6)' };

/** Sliding lattice door standing on the wall plane. */
function slideDoor(K, w, h, o = {}) {
  const fr = o.frame ?? P.woodDark;
  K.mat(fr, 'wood'); K.box(0, h / 2 + 0.1, 0.03, w + 0.2, h + 0.2, 0.08, { b: 0, skip: 'z' });
  for (const s of [-1, 1]) shoji(K, (s * w) / 4, h / 2 + 0.12, w / 2 - 0.12, h - 0.12, { z: 0.08 + (s > 0 ? 0.04 : 0), frame: fr, paper: o.paper ?? 0xe8b070, nx: 4, ny: 6, kick: o.kick ?? P.wood, t: 0.09 });
  K.mat(fr, 'wood'); K.box(0, h + 0.25, 0.12, w + 0.6, 0.2, 0.26, { b: 0.03 });
  K.mat(P.stoneLight, 'stone'); K.box(0, 0.04, 0.2, w + 0.4, 0.16, 0.4, { b: 0.03 });
}

/** Plastered box with timber frame and a boarded skirt. */
function frame(K, hw, hd, y0, y1, o = {}) {
  const wd = o.wood ?? P.woodDark;
  K.mat(o.wall ?? P.blush, 'plaster'); K.box(0, (y0 + y1) / 2, 0, hw * 2, y1 - y0, hd * 2, { b: 0, ao: 0.18 });
  c.allSides(K, hw, hd, (w, i) => {
    K.mat(o.skirt ?? P.wood, 'boards'); K.box(0, y0 + 0.45, 0.03, w * 2, 0.9, 0.07, { b: 0, skip: 'z' });
    K.mat(wd, 'wood');
    K.box(0, y0 + 0.93, 0.06, w * 2 + 0.1, 0.12, 0.12, { b: 0, skip: 'z' });
    K.box(0, y1 - 0.15, 0.08, w * 2 + 0.3, 0.3, 0.2, { b: 0.02 });
    K.box(w, (y0 + y1) / 2, 0, 0.28, y1 - y0, 0.28, { b: 0.03, ao: 0.2 });
    for (const x of o.posts?.(w, i) || []) K.box(x, (y0 + y1) / 2, 0.06, 0.2, y1 - y0, 0.16, { b: 0, skip: 'z' });
    o.side?.(w, i);
  });
}

/** Small tiled hood over a door or window. */
function hood(K, x, w, y, dep, col, o = {}) {
  const drop = o.drop ?? 0.45;
  K.mat(col, 'shingle', CFX.enamel);
  K.grid(2, 3, (u, v) => [x + (u - 0.5) * w, y + drop * (0.4 * v + 0.6 * v * v), dep * (1 - v), 0.85 + v * 0.2], { su: w, sv: dep });
  K.mat(o.wood ?? P.woodDark, 'planks'); K.grid(1, 1, (u, v) => [x + (u - 0.5) * w, y + drop * v - 0.1, dep * (1 - v), 0.7], { flip: true });
  K.mat(o.wood ?? P.woodDark, 'wood'); K.box(x, y - 0.05, dep, w + 0.06, 0.14, 0.1, NB);
  for (const s of [-1, 1]) { K.beam([x + (s * w) / 2, y - 0.05, dep], [x + (s * w) / 2, y + drop - 0.05, 0], 0.1, 0.16, NB); K.beam([x + s * (w / 2 - 0.2), y - 0.6, 0.02], [x + s * (w / 2 - 0.2), y + 0.05, dep * 0.75], 0.08, 0.08, NB); }
  if (Q > 0.5) { K.mat(mix(col, 0xffffff, 0.15), 'clay', CFX.enamel); const n = Math.round(w / 0.4); for (let i = 0; i < n; i++) { const px = x - w / 2 + ((i + 0.5) / n) * w; K.tube([0, 0.5, 1].map((v) => [px, y + drop * (0.4 * v + 0.6 * v * v) + 0.03, dep * (1 - v)]), 0.05, 3); } }
}

function potted(K, x, z, s = 1.2, fl = BLOOMS) { pot(K, x, 0, z, s, fl, 0x6a7a9a); }

// ================================================================ pink houses
const HOMES = {
  fuch_home1: { wall: 0xf8c8d0, two: true, fl: BLOOMS, cloth: 0x8e3a66, extra: 'pack' },
  fuch_home2: { wall: 0xf6d0c4, gable: true, fl: BLOOMS3, cloth: 0x3f7a8a, extra: 'birds' },
  fuch_home3: { wall: 0xf4bcd4, two: false, fl: BLOOMS2, cloth: 0x5a4a9a, extra: 'tea' },
  fuch_home4: { wall: 0xe8c0d8, gable: true, fl: BLOOMS2, cloth: 0x4a3468, extra: 'star' },
};

export function pinkHouse(C, b) {
  const { K } = C, S = HOMES[b.id] || HOMES.fuch_home1, hw = b.w / 2 - 0.2, hd = b.d / 2 - 0.5, zc = -0.3;
  const col = b.roof, R = { col, rib: mix(col, 0xffc0d8, 0.3), trim: mul(col, 0.65), edge: P.woodDark };
  const F0 = 0.45, H = 3.4;
  K.push(0, 0, zc);
  c.plinth(K, hw, hd, F0, { gap: 1.1, col: STONES[0], cols: STONES, cap: P.stoneLight });
  // veranda along the front
  for (const s of [-1, 1]) {
    const w = hw - 1.2, x = s * (1.2 + w / 2);
    K.mat(P.deck, 'planks'); K.box(x, F0, hd + 0.4, w, 0.12, 0.8, { b: 0.02 });
    K.mat(P.woodDark, 'wood'); for (const e of [-1, 1]) K.box(x + e * (w / 2 - 0.1), F0 / 2 - 0.1, hd + 0.72, 0.14, F0 + 0.2, 0.14, NB);
  }
  const wx = (hw + 1.2) / 2 + 0.1, ww = Math.min(1.9, hw - 1.9);
  frame(K, hw, hd, F0, H, {
    wall: S.wall, posts: (w, i) => (i === 0 ? [-1.2, 1.2] : [0]),
    side(w, i) {
      if (i === 0) {
        slideDoor(K, 1.9, 2.35);
        for (const s of [-1, 1]) {
          if (S.extra === 'star' && s > 0) moonWindow(K, s * wx, 2.15, 0.62);
          else if (S.gable && s < 0) slats(K, s * wx, 2.15, ww, 1.2, P.wood, 0xd8a060, 0.16, true);
          else shoji(K, s * wx, 2.15, ww, 1.2, { lit: s < 0 || S.two, mid: true, nx: 6, ny: 3 });
          flowerBox(K, s * wx, 1.25, 0.25, ww, S.fl, P.wood);
        }
      } else if (i === 2) { for (const s of [-1, 1]) shoji(K, s * w * 0.5, 2.15, 1.5, 1.1, { lit: s > 0, nx: 4, ny: 3 }); }
      else { shoji(K, -w * 0.45, 2.15, 1.3, 1.1, { lit: i === 1, nx: 4, ny: 3 }); moonWindow(K, w * 0.5, 2.15, 0.5, { lit: i === 3 }); }
    },
  });
  let top;
  if (S.two) {
    roof(K, 0, H + 0.05, 0, hw + 1.0, hd + 1.1, 1.0, { ...R, top: [hw - 0.9, hd - 0.8], lift: 0.45 });
    const uw = hw - 0.9, ud = hd - 0.8, y = H + 0.9;
    frame(K, uw, ud, y, y + 2.3, { wall: S.wall, side(w, i) { if (i % 2 === 0) for (const s of [-1, 1]) shoji(K, s * w * 0.48, y + 1.5, 1.5, 0.9, { lit: (s > 0) === (i === 0), nx: 5, ny: 2 }); else moonWindow(K, 0, y + 1.5, 0.42); } });
    c.railing(K, [-uw, y + 0.25, ud + 0.45], [uw, y + 0.25, ud + 0.45], 0.6, P.woodDark, { tex: 'wood', gap: 0.4 });
    K.mat(P.woodDark, 'planks'); K.box(0, y + 0.22, ud + 0.22, uw * 2 + 0.1, 0.1, 0.5, NB);
    top = roof(K, 0, y + 2.35, 0, uw + 1.0, ud + 1.0, 2.0, { ...R, lift: 0.6 }).top;
  } else if (S.gable) {
    const G = gable(K, hw + 0.8, hd + 1.2, H - 0.15, 3.0, { ...R, kick: 0.4, th: 0.22 });
    K.mat(P.woodDark, 'wood'); K.box(0, H + 0.25, 0, hw * 2, 0.6, hd * 2 - 0.6, NB);
    for (const i of [1, 3]) c.facade(K, i, hw, hd, () => {
      K.mat(S.wall, 'plaster'); gableWall(K, G, hd, H - 0.15);
      K.mat(P.woodDark, 'wood'); K.box(0, H + 0.05, 0.08, hd * 2 + 0.2, 0.26, 0.2);
      for (const s of [-1, 1]) K.box(s * 1.1, H + 0.8, 0.06, 0.16, 1.6, 0.14, NB);
      moonWindow(K, 0, H + 1.0, 0.55, { lit: i === 1 });
    });
    // crossed finials
    for (const e of [-1, 1]) for (const s of [-1, 1]) { K.mat(P.woodDark, 'wood'); K.beam([e * (hw + 0.85), G.top - 0.5, -s * 0.6], [e * (hw + 0.85), G.top + 0.6, s * 0.6], 0.2, 0.1, { up: [1, 0, 0] }); }
    top = G.top;
  } else top = roof(K, 0, H + 0.05, 0, hw + 1.1, hd + 1.2, 2.6, { ...R, lift: 0.7, ridge: hw - hd * 0.6 }).top;

  // entrance
  K.push(0, 0, hd);
  if (S.gable) {
    K.push(0, 0, 0.1, HP); const G = gable(K, 1.3, 1.8, H - 0.25, 1.5, { ...R, open1: true, kick: 0.2, bend: 0.3 }); K.pop();
    K.push(0, 0, 1.05); K.mat(S.wall, 'plaster'); gableWall(K, G, 1.6, H - 0.25);
    K.mat(P.woodDark, 'wood'); K.box(0, H - 0.25, 0.05, 3.2, 0.2, 0.2);
    lacquer(K, col); K.push(0, H + 0.22, 0.05); K.extrude(S.extra === 'star' ? starPts(0.32) : blossomPts(0.28), 0, 0.06, { b: 0.01 }); K.pop();
    K.pop();
    for (const s of [-1, 1]) { K.mat(P.woodDark, 'wood'); K.box(s * 1.3, (H - 0.2) / 2, 1.0, 0.18, H - 0.2, 0.18, { b: 0.03 }); }
  } else hood(K, 0, 2.9, 2.95, 1.0, col);
  noren(C, 0, 2.6, 0.3, 1.9, 0.75, S.cloth, 3, { mark: S.extra === 'star' ? starPts(0.2) : blossomPts(0.18), trim: P.cream });
  for (const s of [-1, 1]) chochin(K, s * 1.55, 2.45, S.gable ? 1.15 : 0.75, 0.85, s > 0 ? P.lampPink : P.lamp, { cord: S.gable ? 0.4 : 0.25 });
  if (S.extra === 'star') { K.push(0.45, 1.3, 0.3, 0, 0, 0.3); K.mat(0xffffff, 'cloth'); K.extrude(starPts(0.22), 0, 0.02, NB); K.pop(); }
  if (S.extra === 'pack') { K.mat(0xfff8e8); K.rbox(-0.45, 1.4, 0.22, 0.3, 0.36, 0.01, 0, 0, 0.1, NB); }
  K.pop();
  K.pop();
  if (S.gable) for (const s of [-1, 1]) C.circ(s * 1.3, hd + zc + 1.0, 0.15);
  c.steps(K, hd + zc, 2.2, P.stoneLight, { mat: S.cloth });

  const fz = b.d / 2;
  if (S.extra === 'pack') {
    at(K, -hw + 0.6, 0, fz + 0.4, 0.3, () => pack(K, 0xc8703a));
    at(K, hw - 0.5, 0, fz + 0.4, 0, () => { K.mat(P.khaki, 'cloth'); K.lathe(0, 0.5, 0, [[0.4, 0], [0.4, 0.03], [0.22, 0.08], [0.18, 0.28], [0, 0.32]], 12); K.mat(P.wood, 'wood'); K.cyl(0, 0, 0, 0.3, 0.3, 0.5, 8); });
    at(K, -hw - 0.7, 0, -0.5, -HP, () => woodpile(K, 2.2)); C.rect(-hw - 0.7, -0.5, 0.4, 1.1);
    C.smoke.push(chimney(K, hw - 1.6, -1.2, H + 2, top + 0.6, 0.8, 0.8, { col: STONES[0], cols: STONES, cap: P.stoneLight }));
  } else if (S.extra === 'birds') {
    // birdhouse on a pole
    at(K, hw + 1.0, 0, fz - 0.4, 0, () => {
      K.mat(P.woodDark, 'wood'); K.cyl(0, -0.2, 0, 0.07, 0.06, 2.6, 6);
      K.mat(0xf0d8a0, 'wood'); K.box(0, 2.6, 0, 0.5, 0.55, 0.5, { b: 0.02 });
      K.mat(P.ink); c.disc(K, 0, 2.65, 0.25, 0.1, 0.02, 10, 0);
      roof(K, 0, 2.88, 0, 0.45, 0.45, 0.35, { ...R, simple: true, th: 0.06, lift: 0.1, horns: false, nu: 4 });
      K.mat(0x5aa0e0, 'plain', FX.gloss); K.ball(0.1, 3.25, 0, 0.1, 0.09, 0.13, 6, 4); K.ball(0.1, 3.35, 0.08, 0.07, 0.07, 0.07, 6, 4);
    });
    C.circ(hw + 1.0, fz - 0.4, 0.2);
    potted(K, -hw + 0.5, fz + 0.4, 1.3, S.fl); potted(K, -hw + 1.3, fz + 0.45, 1.0, BLOOMS);
  } else if (S.extra === 'tea') {
    at(K, wx, F0 + 0.06, fz - 0.4, 0, () => {
      K.mat(P.woodDark, 'wood'); K.cyl(0, 0.25, 0, 0.35, 0.35, 0.05, 10, { bottom: true }); K.cyl(0, 0, 0, 0.06, 0.06, 0.25, 6);
      K.mat(0x4a7a6a, 'plain', FX.gloss); K.ball(0, 0.4, 0, 0.12, 0.1, 0.12, 8, 5);
      K.mat(0xffffff); for (const s of [-1, 1]) { K.cyl(s * 0.2, 0.3, 0.1, 0.04, 0.05, 0.06, 6); K.rbox(s * 0.1, 0.31, -0.18, 0.1, 0.01, 0.14, 0, s, 0, NB); }
      K.mat(0xff8ab0, 'cloth'); for (const s of [-1, 1]) K.box(s * 0.65, 0.04, 0, 0.45, 0.08, 0.45, { b: 0.03 });
    });
    potted(K, -hw + 0.4, fz + 0.4, 1.4, S.fl);
    // carp streamers
    const px = -hw - 1.3, pz = -1;
    K.mat(P.bambooDry, 'wood'); K.cyl(px, -0.2, pz, 0.08, 0.05, 8.2, 6); gold(K); K.ball(px, 8.05, pz, 0.14, 0.14, 0.14, 8, 5);
    koinobori(C, px, 7.6, pz, 3.0, 0.4, 0xe84a7a); koinobori(C, px, 6.6, pz, 2.4, 0.33, 0x3a7ad0); koinobori(C, px, 5.75, pz, 1.9, 0.27, 0xf0a030);
    C.circ(px, pz, 0.15);
  } else {
    for (const [x, y] of [[-wx - 0.5, 3.0], [wx + 0.7, 1.0 + 0.6], [-1.2, 1.6]]) { K.push(x, y, hd + zc + 0.2, 1.1, 0, y); shuriken(K, 0.18); K.pop(); }
    potted(K, hw - 0.5, fz + 0.4, 1.3, S.fl);
  }
  return top;
}

// ================================================================ warden's lodge
export function wardenLodge(C, b) {
  const { K } = C, hw = b.w / 2 - 0.3, hd = b.d / 2 - 1.3, zc = -1.0, F0 = 0.6, H = 3.9;
  const dark = 0x6a4430, log = 0xa8744a, khaki = 0xd8c49a;
  const stones = [0xb09a80, 0xa08c78, 0xbca68a];
  // raised deck over the whole footprint
  const DW = b.w / 2, DD = b.d / 2;
  K.mat(P.deck, 'planks'); K.box(0, F0 - 0.08, 0, DW * 2, 0.16, DD * 2, { b: 0.03 });
  K.mat(dark, 'boards'); K.box(0, F0 / 2 - 0.4, 0, DW * 2 - 0.3, F0 + 0.5, DD * 2 - 0.3, { b: 0, ao: 0.4 });
  K.push(0, 0, zc);
  const win = (h, lit = true) => { K.push(0, 0, 0.14); windowUnit(K, h.x, h.y, h.w, h.h, { trim: 0xf0e0c0, head: dark, sill: dark, reveal: dark, lit, cols: 3, rows: 2, shutter: P.olive, sw: 0.4, louver: true }); K.pop(); };
  const D = hole(0, F0 + 1.3, 2.0, 2.6);
  c.allSides(K, hw, hd, (w, i) => {
    const ws = i === 0 ? [hole(-3.4, 2.3, 1.6, 1.4), hole(3.4, 2.3, 1.6, 1.4)] : i === 2 ? [hole(-2.6, 2.3, 1.4, 1.3), hole(2.6, 2.3, 1.4, 1.3)] : [hole(0, 2.3, 1.5, 1.3)];
    c.logWall(K, -w, w, F0, H, log, i === 0 ? [D, ...ws] : ws, 0.3);
    ws.forEach((h, k) => win(h, (i + k) % 3 !== 2));
    if (i === 0) {
      c.backdrop(K, D, -0.25, 0xd89a50);
      K.mat(dark, 'wood'); c.reveal(K, D, 0.25);
      for (const s of [-1, 1]) { K.box(s * 1.1, F0 + 1.35, 0.1, 0.26, 2.7, 0.3); K.push(s * 1.0, F0, 0.05, s * 1.1); K.mat(P.olive, 'planks'); K.box(-s * 0.48, 1.28, 0, 0.95, 2.5, 0.08, { grain: 1 }); K.mat(dark, 'wood'); K.pop(); }
      K.box(0, F0 + 2.75, 0.1, 2.7, 0.3, 0.34);
      for (const s of [-1, 1]) { K.push(0, 0, 0.2); wallLantern(K, s * 1.7, 2.6); K.pop(); }
    }
  });
  // deep thatched hip roof reaching over the porch
  K.push(0, 0, -zc);
  const top = thatch(K, 0, H + 0.1, 0, DW + 0.9, DD + 0.9, 4.6, { ridge: DW - DD + 0.6, layers: 5, th: 0.45 });
  K.mat(dark, 'planks'); K.box(0, H + 0.05, 0, DW * 2, 0.1, DD * 2, NB);
  // porch posts and rails
  const pz = DD - 0.2;
  for (const x of [-DW + 0.2, -1.8, 1.8, DW - 0.2]) {
    K.mat(K.vary(log, 0.08), 'wood'); K.cyl(x, F0, pz, 0.18, 0.16, H - F0 + 0.3, 8, { k0: 0.8 }); lash(K, x, H - 0.9, pz, 0.17, 2);
    for (const s of [-1, 1]) if (Math.abs(x + s) < DW) logBeam(K, [x, H - 0.8, pz], [x + s * 0.8, H, pz], 0.08, dark, 5);
  }
  logBeam(K, [-DW - 0.3, H, pz], [DW + 0.3, H, pz], 0.18, log);
  for (const s of [-1, 1]) {
    const a = s * 1.8, e = s * (DW - 0.2);
    logBeam(K, [a, F0 + 0.95, pz], [e, F0 + 0.95, pz], 0.08, dark, 6);
    for (let i = 0; i < 3; i++) { const x0 = a + ((e - a) * i) / 3, x1 = a + ((e - a) * (i + 1)) / 3; K.mat(dark, 'wood'); K.beam([x0, F0, pz], [x1, F0 + 0.95, pz], 0.07, 0.07, NB); K.beam([x1, F0, pz], [x0, F0 + 0.95, pz], 0.07, 0.07, NB); }
    logBeam(K, [e, F0 + 0.95, pz], [e, F0 + 0.95, pz - 2.2], 0.08, dark, 6);
    logBeam(K, [e, H, pz], [e, H, pz - 2.4], 0.16, log, 6);
  }
  // entrance gable
  K.push(0, 0, DD - 1.2, HP);
  const G = gable(K, 2.6, 2.7, H + 0.3, 2.9, { col: P.straw, tex: 'thatch', fx: 0, bend: 0.1, kick: 0.1, th: 0.45, simple: true, open1: true, edge: dark, barge: dark, trim: P.strawDark, rw: 0.45, under: P.strawDark });
  for (const s of [1, -1]) for (let l = 0; l < 3; l++) {
    const d0 = 2.7 * (1 - l / 3), d1 = Math.max(0, 2.7 * (1 - (l + 1.3) / 3));
    K.mat(mix(P.straw, P.strawDark, l * 0.15), 'thatch');
    K.grid(10, 2, (u, v) => { const d = d0 + (d1 - d0) * v; return [-2.7 + u * 5.4, G.Y(d) + 0.5 + 0.15 * (1 - v) + (v ? 0 : Math.sin(u * 40 + l) * 0.06), s * (d + 0.1 * (1 - v)), 1.12 - v * 0.4]; }, { su: 5, sv: 1.2, flip: s < 0 });
    K.grid(10, 1, (u, v) => [-2.7 + u * 5.4, G.Y(d0) + 0.65 + Math.sin(u * 40 + l) * 0.06 - v * 0.25, s * (d0 + 0.1)], { n: () => [0, 0.2, s] });
  }
  K.pop();
  K.push(0, 0, DD + 0.6);
  K.mat(khaki, 'thatch'); gableWall(K, G, 2.6, H + 0.3);
  K.mat(dark, 'wood'); K.box(0, H + 0.35, 0.08, 5.6, 0.3, 0.3);
  for (const s of [-1, 1]) { K.beam([s * 1.8, H, -0.8], [s * 1.8, H + 0.3, 0], 0.2, 0.2); K.beam([s * 1.0, H + 0.4, 0.08], [s * 1.0, G.Y(1.0), 0.08], 0.18, 0.16, { up: [0, 0, 1] }); }
  c.ballBadge(K, 0, H + 1.35, 0.12, 0.62, { top: 0x6a8a3a, rim: 0xe0b060 });
  for (const s of [-1, 1]) logBeam(K, [-s * 0.6, H + 3.0, 0.9], [s * 0.7, H + 4.5, 0.9], 0.11, dark, 6);
  // tusks flanking the badge
  K.mat(0xf4ead2, 'plain', CFX.enamel);
  for (const s of [-1, 1]) K.tube(curve([[s * 0.5, H + 0.6, 0.25], [s * 1.2, H + 1.0, 0.3], [s * 1.25, H + 1.8, 0.3], [s * 0.9, H + 2.2, 0.3]], 6), (t) => 0.12 - t * 0.1, 6);
  c.sign(C, "WARDEN'S LODGE", 0, H - 0.25, 0.5, 4.4, 0.75, WOODSIGN);
  K.mat(dark, 'wood'); K.box(0, H - 0.25, 0.3, 4.0, 0.5, 0.5, NB);
  K.pop();
  // lookout cupola on the ridge
  at(K, 0, top - 0.6, 0, 0, () => {
    K.mat(dark, 'wood'); for (let i = 0; i < 6; i++) K.cyl(Math.cos(i * 1.047) * 1.1, 0, Math.sin(i * 1.047) * 1.1, 0.08, 0.08, 2.0, 5);
    lamp(K, 0xd89a50); K.cyl(0, 0.3, 0, 0.95, 0.95, 1.5, 6);
    K.mat(P.deck, 'planks'); K.cyl(0, 0.3, 0, 1.4, 1.4, 0.2, 6, { bottom: true });
    thatchCone(K, 0, 1.9, 0, 2.0, 1.8);
    c.flagPole(C, 0, 4.1, 0, 1.3, 1.6, 0.8, [P.olive, 0xe8a040], { pennant: true, pole: dark });
  });
  // porch clutter
  at(K, -3.8, F0, pz - 1.3, 0, () => bench(K, 0xa8703e));
  at(K, 4.6, F0, pz - 0.9, -0.5, () => telescope(K));
  at(K, 3.0, F0, pz - 1.6, 0.3, () => { crate(K, 0.7); K.push(0, 0.7, 0, 0.4); crate(K, 0.45); K.pop(); });
  lantern(K, 0, H - 0.6, pz - 1.2, 1.4);
  K.pop();
  K.pop();
  for (let i = 0; i < 3; i++) { const h = F0 - i * 0.2; K.mat(K.vary(P.deck, 0.06), 'planks'); K.box(0, h / 2 - 0.1, DD + 0.15 + i * 0.32, 3.2, h + 0.2, 0.36, { b: 0.02 }); }
  const co = { col: stones[0], cols: stones, cap: 0xc8b8a0, row: 0.4 };
  chimney(K, -DW - 0.4, -1.5, -0.4, 3.2, 1.1, 2.0, { ...co, bare: true });
  C.smoke.push(chimney(K, -DW - 0.3, -1.5, 3.2, top + 0.4, 1.0, 1.2, { ...co, pots: false }));
  C.rect(-DW - 0.4, -1.5, 0.6, 1.0);
  C.put(DW + 0.8, -1.5, 0, (Q2) => { barrel(Q2.K); Q2.K.push(0.1, 0, 0.9); barrel(Q2.K, 0.9); Q2.K.pop(); Q2.rect(0, 0.45, 0.4, 0.85); });
  C.put(-4.2, DD + 0.9, 0.2, (Q2) => { sacks(Q2.K); Q2.circ(0, 0, 0.7); });
  C.put(4.4, DD + 0.9, -0.3, (Q2) => { pack(Q2.K, P.olive); Q2.K.push(0.7, 0, 0.1, 0.5); pack(Q2.K, 0xc8703a); Q2.K.pop(); });
  for (const s of [-1, 1]) broadleaf(K, s * 2.4, 0, DD + 0.7, 1.0);
  return top;
}

// ================================================================ angler's hut
function fish(K, s, col) {
  K.push(0, 0, 0, 0, 0, 0, s);
  K.mat(col, 'plain', FX.gloss); K.ball(0, 0, 0, 0.6, 0.3, 0.12, 12, 8);
  K.extrude([[-0.45, 0], [-0.95, 0.35], [-0.8, 0], [-0.95, -0.35]], -0.04, 0.04, { b: 0.01 });
  K.extrude([[-0.1, 0.25], [0.25, 0.25], [-0.15, 0.5]], -0.03, 0.03, NB);
  K.mat(0xfff0d0, 'plain', FX.gloss); K.ball(0.05, -0.12, 0, 0.45, 0.15, 0.125, 10, 6);
  for (const q of [-1, 1]) { K.mat(0xffffff); K.ball(0.35, 0.08, q * 0.09, 0.08, 0.08, 0.04, 6, 4); K.mat(0x202030); K.ball(0.37, 0.08, q * 0.12, 0.04, 0.04, 0.02, 5, 3); }
  K.pop();
}

export function anglerHouse(C, b) {
  const { K } = C, hw = b.w / 2 - 0.3, hd = b.d / 2 - 0.8, zc = -0.5, F0 = 0.7, H = 3.6;
  const blue = b.roof, white = 0xf4f0e4, drift = 0x9a8470, R = { col: blue, rib: 0x6ab8cc, trim: 0x2a5a80, edge: white, under: drift, hornCol: 0xf0c050 };
  const DW = b.w / 2, DD = b.d / 2;
  // stilted deck
  K.mat(0xb89a78, 'planks'); K.box(0, F0 - 0.08, 0, DW * 2, 0.16, DD * 2, { b: 0.03 });
  K.mat(0x4a3c34, 'boards'); K.box(0, 0.2, 0, DW * 2 - 0.6, 0.8, DD * 2 - 0.6, { b: 0, ao: 0.5 });
  for (let i = 0; i <= 4; i++) for (const q of [-1, 1]) { K.mat(K.vary(drift, 0.1), 'wood'); K.cyl(-DW + 0.15 + (i * (DW * 2 - 0.3)) / 4, -0.3, q * (DD - 0.15), 0.16, 0.15, F0 + 0.25, 7); }
  K.push(0, 0, zc);
  K.mat(0x7ab4c4, 'boards'); K.box(0, (F0 + H) / 2, 0, hw * 2, H - F0, hd * 2, { b: 0, ao: 0.2 });
  c.allSides(K, hw, hd, (w, i) => {
    K.mat(white, 'wood'); K.box(w, (F0 + H) / 2, 0, 0.24, H - F0, 0.24); K.box(0, H - 0.1, 0.06, w * 2 + 0.3, 0.24, 0.16, NB); K.box(0, F0 + 0.1, 0.05, w * 2, 0.16, 0.12, NB);
    if (i === 0) {
      K.mat(white, 'wood'); K.box(0, F0 + 1.2, 0.04, 1.6, 2.4, 0.1, { b: 0.02 });
      K.mat(0xe8704a, 'planks'); K.box(0, F0 + 1.12, 0.1, 1.3, 2.2, 0.08, { grain: 1, b: 0.02 });
      K.push(0, 0, 0.13); c.porthole(K, 0, F0 + 1.65, 0.26, { lit: true, cross: white }); K.pop();
      gold(K); K.ball(0.45, F0 + 1.05, 0.2, 0.06, 0.06, 0.06, 6, 4);
      for (const s of [-1, 1]) windowUnit(K, s * 2.3, F0 + 1.6, 1.2, 1.1, { flat: true, trim: white, shutter: 0xe8704a, sw: 0.38, lit: s < 0 });
    } else if (i === 2) for (const s of [-1, 1]) windowUnit(K, s * 1.7, F0 + 1.6, 1.1, 1.1, { flat: true, trim: white });
    else { c.porthole(K, -1.0, F0 + 1.7, 0.4, { lit: i === 1, cross: white }); lifeRing(K, 1.1, F0 + 1.6, 0.12, 0.4); }
  });
  // gable facing front
  K.push(0, 0, 0.5, HP);
  const G = gable(K, DD + 0.7, hw + 1.1, H - 0.1, 3.0, { ...R, kick: 0.45, th: 0.22 });
  K.pop();
  for (const i of [0, 2]) c.facade(K, i, hw, hd, () => {
    K.mat(white, 'boards'); gableWall(K, G, hw, H - 0.1);
    K.mat(blue, 'wood'); K.box(0, H + 0.05, 0.08, hw * 2 + 0.2, 0.24, 0.2);
    c.porthole(K, 0, H + 1.15, 0.5, { lit: i === 0, cross: white });
  });
  K.pop();
  // porch
  const pz = DD - 0.2;
  for (const s of [-1, 1]) {
    K.mat(drift, 'wood'); K.cyl(s * (DW - 0.2), F0, pz, 0.13, 0.12, H - F0 + 0.3, 7); lash(K, s * (DW - 0.2), F0 + 1.2, pz, 0.13);
    K.mat(white, 'wood'); K.box(s * 2.5, F0 + 0.9, pz, 2.6, 0.1, 0.12);
    K.mat(0xdcc08a, 'rope'); K.tube(sag([s * 1.2, F0 + 0.85, pz], [s * (DW - 0.2), F0 + 0.85, pz], 0.35, 6), 0.03, 4);
    K.mat(drift, 'wood'); K.cyl(s * 1.2, F0, pz, 0.08, 0.08, 1.0, 6);
    for (let i = 0; i < 3; i++) { K.mat([0xe8503a, 0xf0c040, 0x50b0a0][i], 'plain', FX.gloss); K.ball(s * (1.7 + i * 0.8), F0 + 0.5, pz + 0.1, 0.16, 0.2, 0.16, 8, 6); }
  }
  K.mat(drift, 'wood'); K.box(0, H - 0.05, pz, DW * 2 + 0.4, 0.26, 0.24);
  K.push(0, 0, pz + 0.12); c.sign(C, 'ANGLER', 0, H - 0.05, 0, 2.6, 0.6, { bg: '#2a5a80', fg: '#fff6e0', edge: '#f0c050', frame: white, tex: 'wood', r: 0.1 }); K.pop();
  noren(C, 0, F0 + 2.4, hd + zc + 0.3, 1.6, 0.6, 0x2a5a80, 3, { trim: white });
  // giant fish weathervane
  K.mat(P.ink, 'plain', FX.gloss); K.cyl(0, G.top, 0.5, 0.05, 0.04, 1.0, 6);
  C.spin(0, G.top + 1.4, 0.5, [0, 1, 0], 0.7, (S) => fish(S, 1.5, 0xf0703a), 0.6);
  // rods leaning on the wall, net, pots
  for (let i = 0; i < 3; i++) { K.mat(i % 2 ? P.bambooDry : 0x6a4a30, 'wood'); K.rod([1.2 + i * 0.2, F0, hd + zc + 0.7], [1.0 + i * 0.25, F0 + 2.9, hd + zc + 0.1], 0.025, 0.012, 4); }
  at(K, -2.6, F0, pz - 0.6, 0.2, () => lobsterPot(K));
  at(K, 2.8, F0, pz - 0.6, 0, () => bucket(K, 0xe8704a));
  at(K, 2.1, F0, pz - 0.5, 0, () => ropeCoil(K));
  for (let i = 0; i < 3; i++) { const h = F0 - i * 0.23; K.mat(K.vary(0xb89a78, 0.06), 'planks'); K.box(0, h / 2 - 0.1, DD + 0.15 + i * 0.32, 2.2, h + 0.2, 0.36, { b: 0.02 }); }
  // upturned boat and drying net beside the hut
  K.push(-DW - 1.3, 0.4, -0.3, 0.1, 0, 0.12); rowboat(K, 0xe8704a); K.pop(); C.rect(-DW - 1.3, -0.3, 0.8, 1.9, 0.1);
  K.mat(drift, 'wood'); for (const z of [-1.3, 0.8]) K.box(-DW - 1.3, 0.08, z, 1.4, 0.25, 0.25, NB);
  at(K, 0.5, 0, -DD - 1.4, 0, () => netRack(K, 3.4)); C.rect(0.5, -DD - 1.4, 1.7, 0.4);
  return G.top;
}

// ================================================================ services
function service(C, b, o) {
  const { K } = C, hw = b.w / 2, hd = b.d / 2 - 0.3, zc = -0.2, F0 = 0.5, H = 4.3, col = o.col;
  const R = { col, rib: mix(col, 0xffffff, 0.25), trim: mul(col, 0.7), edge: 0xfff6ee, under: 0xe8d8cc, hornCol: 0xffffff, th: 0.2 };
  K.push(0, 0, zc);
  c.plinth(K, hw, hd, F0, { gap: b.w > 9 ? 1.4 : 1.2, col: STONES[0], cols: STONES, cap: P.stoneLight, dressed: true });
  const dw = o.dw ?? 2.3, px = dw / 2 + 0.6, D = hole(0, 1.6, dw, 3.0);
  c.allSides(K, hw, hd, (w, i) => {
    const ws = i === 0 ? [hole(-o.wx, 2.2, o.ww, 1.7), hole(o.wx, 2.2, o.ww, 1.7)] : [];
    K.mat(0xfde4e6, 'plaster'); wall(K, -w, w, 0, H, i === 0 ? [D, ...ws] : []);
    K.mat(P.woodDark, 'wood'); K.box(w, H / 2, 0, 0.34, H, 0.34, { b: 0.04, ao: 0.2 }); K.box(0, H - 0.18, 0.08, w * 2 + 0.4, 0.36, 0.22);
    lacquer(K, col); K.box(0, H - 0.5, 0.05, w * 2, 0.22, 0.1, { b: 0, skip: 'z' });
    const spans = i === 0 ? [[-w, -dw / 2 - 0.2], [dw / 2 + 0.2, w]] : [[-w, w]];
    for (const [a, e] of spans) { K.mat(P.wood, 'boards'); K.box((a + e) / 2, F0 + 0.3, 0.04, e - a, 0.6, 0.08, { b: 0, skip: 'z' }); lacquer(K, col); K.box((a + e) / 2, F0 + 0.64, 0.07, e - a, 0.1, 0.12, NB); }
    if (i === 0) {
      c.glassDoor(K, D, { acc: col, casing: 0xffffff });
      ws.forEach((h, k) => {
        if (o.goods) c.shopWindow(K, h, { frame: col, bg: 0xfff0d8, side: 0xf0e4e4, transom: 0.35 }, (q, z) => o.goods(K, q, z, k));
        else windowUnit(K, h.x, h.y, h.w, h.h, { trim: 0xffffff, head: col, sill: col, lit: true, cols: 4, rows: 3 });
        hood(K, h.x, h.w + 0.4, 3.3, 0.6, col, { drop: 0.25 });
      });
    } else {
      for (const s of [-1, 1]) shoji(K, s * w * 0.52, 2.3, 1.5, 1.4, { frame: 0xfff6ee, bars: col, nx: 4, ny: 3, lit: (s > 0) === (i === 1) });
      if (i !== 2) c.ballBadge(K, 0, 2.4, 0.05, 0.5, { top: col, rim: 0xffffff });
    }
  });
  roof(K, 0, H + 0.1, 0, hw + 1.1, hd + 1.1, 1.6, { ...R, top: [hw - 1.8, hd - 1.6], lift: 0.6 });
  const uw = hw - 1.8, ud = hd - 1.6, y = H + 1.5;
  K.mat(0xfff6ee, 'plaster'); K.box(0, y + 0.8, 0, uw * 2, 1.8, ud * 2, NB);
  c.allSides(K, uw, ud, (w) => { slats(K, 0, y + 0.95, w * 1.5, 0.8, col, 0xe8b878, 0.35, true); lacquer(K, col); K.box(w, y + 0.8, 0, 0.25, 1.8, 0.25, NB); });
  const top = roof(K, 0, y + 1.75, 0, uw + 1.2, ud + 1.2, 1.9, { ...R, lift: 0.7, ridge: 0 }).top;
  c.spinner(C, 0, top - 0.1, 0, 0.6, 1.05, o.emblem, 0.8);
  // entrance gable carrying the badge and sign
  K.push(0, 0, hd);
  const gw = 2.1;
  for (const s of [-1, 1]) {
    lacquer(K, col); K.cyl(s * px, 0, 0.55, 0.22, 0.2, 4.4, 10, { k0: 0.85 });
    lacquer(K, 0xffffff); K.cyl(s * px, 0, 0.55, 0.28, 0.26, 0.5, 10);
    chochin(K, s * (px + 0.5), 3.3, 1.0, 1.0, o.lamp, { cord: 0.9 });
  }
  K.push(0, 0, -0.6, HP); const G = gable(K, 1.9, gw + 0.6, 4.5, 2.3, { ...R, open1: true, barge: col, kick: 0.3, bend: 0.35 }); K.pop();
  K.mat(0xfff6ee, 'plaster'); K.box(0, 4.0, 0.25, gw * 2, 1.1, 0.6, NB);
  K.push(0, 0, 0.85); K.mat(0xfff6ee, 'plaster'); gableWall(K, G, gw + 0.4, 4.5); K.box(0, 4.5, -0.2, gw * 2, 0.2, 0.5, NB);
  c.ballBadge(K, 0, 5.3, 0.05, 0.6, { top: col, rim: col, glow: true });
  K.pop();
  c.sign(C, o.title, 0, 3.95, 0.7, o.sw, 0.78, { bg: o.bg, fg: o.fg, frame: o.frame, size: 0.8, icon: o.icon, shadow: 'rgba(20,20,60,0.35)' });
  K.pop();
  K.pop();
  for (const s of [-1, 1]) {
    C.circ(s * px, hd + zc + 0.55, 0.28);
    c.planter(C, s * (o.wx + 0.25), b.d / 2 + 0.1, Math.min(2.0, o.ww), 0.55, { col: P.wood, tex: 'wood', cap: col, h: 0.4, flowers: s < 0 ? BLOOMS : BLOOMS2 });
  }
  c.steps(K, hd + zc, 2.8, P.stoneLight, { mat: col });
  return top;
}

export const center = (C, b) => service(C, b, {
  col: 0xe2452f, wx: 3.45, ww: 1.7, title: 'POKÉMON CENTER', sw: 4.6, bg: '#fff8ee', fg: '#d8382a', frame: 0xe2452f, lamp: P.lampPink,
  emblem: (S) => c.pokeBall(S, 0, 0, 0, 0.95, { glow: true, both: true }),
});

export const mart = (C, b) => service(C, b, {
  col: 0x2f74d0, dw: 1.9, wx: 2.85, ww: 1.3, title: 'POKÉ MART', sw: 4.2, bg: '#2a66c4', fg: '#ffffff', frame: 0xffffff, icon: true, lamp: 0x80c0ff,
  emblem: (S) => c.pokeBall(S, 0, 0, 0, 0.8, { top: 0x2f74d0, glow: true, both: true }),
  goods(K, h, z, k) {
    for (let r = 0; r < 2; r++) {
      const y = h.y0 + 0.15 + r * 0.6, zz = z + 0.3;
      K.mat(0xffffff); K.box(h.x, y - 0.03, zz, h.w - 0.1, 0.06, 0.3, NB);
      for (let i = 0; i < 4; i++) {
        const x = h.x0 + ((i + 0.5) / 4) * h.w;
        if ((r + k) % 2 === 0) c.pokeBall(K, x, y + 0.12, zz, 0.12, { top: i % 2 ? 0x6a8a3a : 0xe8402f });
        else { K.mat([0xa060d8, 0xf0a030, 0x50c080, 0xf06080][i], 'plain', FX.gloss); K.lathe(x, y, zz, [[0.07, 0], [0.08, 0.16], [0.04, 0.22], [0.04, 0.3], [0, 0.3]], 7); }
      }
    }
  },
});
