import { mul, curve, chamferRect } from '../../../../../hd/town/kit.js';
import { bush, tuft, wall, hole, stoneWall } from '../../../../../hd/town/parts.js';
import { rock, disc } from '../../../../../hd/world/civic/common.js';
import { FX, C, HALL, HP, TAU, count, timber, gold, iron, lacquer, cloth, stand, paper } from './kit.js';
import { entryMat } from './art.js';
import * as P from './props.js';

const { X, N, S: SZ, H, bays } = HALL;
const LINTEL = 3.3, TRANSOM = 4.1, CLERE = [4.5, 5.7];

/** Frame on a side wall at world z, facing into the hall. */
export const onSide = (D, side, z, fn, inset = 0) => D.at(side * (X - inset), 0, z, -side * HP, fn);
export const bayZ = (i) => (bays[i] + bays[i + 1]) / 2;

// ---------- wall pieces ----------
function shoji(K, x, y0, z, w, h, o = {}) {
  const kick = o.kick ?? 0.55, k = o.k ?? 1, fr = 0.06;
  paper(K, x, y0 + kick + (h - kick) / 2, z, w - fr, h - kick - fr, k, o.shade ?? 1);
  timber(K, C.wood);
  for (const s of [-1, 1]) K.box(x + s * (w / 2 - fr / 2), y0 + h / 2, z + 0.02, fr, h, 0.06, { b: 0.01 });
  K.box(x, y0 + h - fr / 2, z + 0.02, w, fr, 0.06, { b: 0.01 });
  if (kick > 0) { K.mat(K.vary(C.wain, 0.08), 'wood'); K.box(x, y0 + kick / 2, z + 0.02, w - 0.02, kick, 0.05, { b: 0.01, ao: 0.25 }); timber(K, C.wood); K.box(x, y0 + kick, z + 0.025, w, 0.06, 0.06, { b: 0.01 }); }
  else K.box(x, y0 + fr / 2, z + 0.02, w, fr, 0.06, { b: 0.01 });
  const nx = o.nx ?? 3, ny = o.ny ?? Math.round((h - kick) / 0.42), ph = h - kick;
  K.mat(0x8a5a38, 'wood');
  for (let i = 1; i < nx; i++) K.box(x - w / 2 + (i * w) / nx, y0 + kick + ph / 2, z + 0.015, 0.028, ph, 0.03, { b: 0 });
  for (let j = 1; j < ny; j++) K.box(x, y0 + kick + (j * ph) / ny, z + 0.015, w - fr, 0.028, 0.03, { b: 0 });
  // mended panes
  if (o.patch) {
    const cw = w / nx, ch = ph / ny;
    for (let i = 0; i < o.patch; i++) {
      const cx = x - w / 2 + (Math.floor(K.R() * nx) + 0.5) * cw, cy = y0 + kick + (Math.floor(K.R() * ny) + 0.5) * ch;
      K.mat(mul(i % 2 ? 0xffdcb0 : 0xe8a868, 1.0 * k), 'plain', FX.shoji); K.phase = 0;
      if (i % 2) K.rbox(cx, cy, z + 0.006, cw * 0.7, ch * 0.7, 0.004, 0, 0, K.rnd(-0.3, 0.3), { b: 0 });
      else K.rbox(cx, cy, z + 0.006, cw * 0.75, cw * 0.75, 0.004, 0, 0, Math.PI / 4, { b: 0 });
    }
  }
}

function wainscot(K, w, h = 1.3) {
  K.mat(mul(C.wain, 0.6), 'wood'); K.face([[-w / 2, 0, 0.01], [w / 2, 0, 0.01], [w / 2, h, 0.01], [-w / 2, h, 0.01]], [0, 0, 1]);
  const n = Math.round(w / 0.32);
  K.mat(C.wain, 'wood');
  for (let i = 0; i < n; i++) { K.col(K.vary(C.wain, 0.1)); K.box(-w / 2 + ((i + 0.5) * w) / n, h / 2, 0.03, w / n - 0.015, h, 0.04, { b: 0.01, skip: 'zy', grain: 1, ao: 0.3 }); }
  timber(K, C.beamD); K.box(0, h, 0.06, w, 0.1, 0.12, { skip: 'z' }); K.box(0, 0.08, 0.06, w, 0.16, 0.08, { skip: 'zy' });
}

function plaster(K, w, y0, y1, holes = []) { K.mat(C.plaster, 'plaster', FX.plaster); wall(K, -w / 2, w / 2, y0, y1, holes, [0.9, 1, 0.85]); }

/** Carved transom of vertical slats over the lintel. */
function ranma(K, w, lit) {
  const y = (LINTEL + TRANSOM) / 2, h = TRANSOM - LINTEL - 0.2;
  if (lit) paper(K, 0, y, 0.01, w, h, lit, 0.6); else { K.mat(0x2e1e1a, 'wood'); K.face([[-w / 2, y - h / 2, 0.01], [w / 2, y - h / 2, 0.01], [w / 2, y + h / 2, 0.01], [-w / 2, y + h / 2, 0.01]], [0, 0, 1]); }
  timber(K, C.wood);
  const n = count(Math.round(w / 0.2));
  for (let i = 0; i < n; i++) K.box(-w / 2 + ((i + 0.5) * w) / n, y, 0.05, 0.04, h, 0.05, { b: 0 });
  for (const d of [-0.15, 0.15]) K.box(0, y + d, 0.06, w, 0.04, 0.05, { b: 0 });
}

/** One bay of the long walls. kind: shoji | open | solid. */
function bay(D, w, kind, o = {}) {
  const K = D.S, iw = w - 0.4, lit = o.lit ?? 1;
  if (kind === 'solid') { plaster(K, w, 0, H); wainscot(K, iw, o.wain ?? 1.3); }
  else {
    plaster(K, w, LINTEL, H);
    timber(K, C.beamD); K.box(0, 0.04, 0, w, 0.08, 0.3);
    const pw = iw / 4;
    if (kind === 'open') {
      // the two middle panels are slid aside behind the outer ones
      for (const s of [-1, 1]) { shoji(K, s * pw * 1.5, 0.08, 0.06, pw, LINTEL - 0.18, { k: lit }); shoji(K, s * pw * 1.42, 0.08, -0.04, pw, LINTEL - 0.18, { k: lit }); }
    } else for (let i = 0; i < 4; i++) shoji(K, -iw / 2 + (i + 0.5) * pw, 0.08, i % 2 ? 0.05 : -0.03, pw + 0.04, LINTEL - 0.18, { k: lit, patch: (i + (o.i || 0)) % 3 === 0 ? 2 : 0 });
  }
  timber(K, C.beam); K.box(0, LINTEL, 0.1, w, 0.26, 0.24, { skip: 'z' }); K.box(0, TRANSOM, 0.08, w, 0.2, 0.18, { skip: 'z' });
  ranma(K, iw, kind === 'solid' ? 0 : lit * 0.8);
  // clerestory
  const ch = CLERE[1] - CLERE[0], cy = (CLERE[0] + CLERE[1]) / 2;
  if (o.clere) {
    timber(K, C.beamD); K.box(0, cy, 0.03, iw - 0.5, ch + 0.2, 0.06, { skip: 'z' });
    shoji(K, 0, CLERE[0], 0.07, iw - 0.7, ch, { kick: 0, k: o.clere, nx: 6, ny: 3, shade: 0.3 });
  } else {
    timber(K, C.beam); K.box(0, (TRANSOM + H) / 2, 0.05, 0.16, H - TRANSOM, 0.1, { skip: 'z' });
  }
}

function post(K, x, z, s = 0.44) {
  K.mat(C.stone, 'stone'); stand(K, x, 0, z, s + 0.16, 0.22, s + 0.16, { b: 0.05, ao: 0.3 });
  timber(K, C.beam); stand(K, x, 0.2, z, s, H - 0.2, s, { b: 0.05, ao: 0.25, grain: 1 });
  iron(K); for (const y of [0.45, LINTEL - 0.35]) K.box(x, y, z, s + 0.03, 0.12, s + 0.03, { b: 0.01 });
  gold(K); for (const y of [0.45, LINTEL - 0.35]) for (let i = 0; i < 4; i++) { K.push(x, y, z, i * HP); K.ball(0, 0, s / 2 + 0.02, 0.035, 0.035, 0.02, 5, 3); K.pop(); }
}

/** Stepped bracket cluster on top of a post, reaching toward +Z. */
function bracket(K, x, y, z) {
  timber(K, C.beam);
  K.box(x, y, z + 0.1, 0.6, 0.25, 0.6);
  for (let i = 0; i < 3; i++) {
    K.col(K.vary(i % 2 ? C.beam : mul(C.beam, 1.15), 0.05));
    K.box(x, y + 0.22 + i * 0.24, z + 0.3 + i * 0.3, 0.3, 0.22, 0.9 + i * 0.6);
    K.box(x, y + 0.22 + i * 0.24, z + 0.1 + i * 0.25, 1.0 + i * 0.5, 0.18, 0.26);
  }
  K.col(C.beamD); K.sweep(curve([[x, y - 1.3, z + 0.1], [x, y - 0.6, z + 0.3], [x, y - 0.15, z + 0.8], [x, y + 0.05, z + 1.3]], 6), chamferRect(0.2, 0.24, 0.04), { up: [1, 0, 0] });
}

// ---------- shell ----------
const WEST = ['solid', 'shoji', 'open', 'shoji', 'open', 'shoji', 'shoji'];
const EAST = ['solid', 'solid', 'solid', 'solid', 'solid', 'solid', 'solid'];

export function buildHall(D) {
  const { S: K, O } = D, len = SZ - N, mz = (SZ + N) / 2;

  for (const side of [-1, 1]) {
    const kinds = side < 0 ? WEST : EAST;
    kinds.forEach((kind, i) => {
      const z = bayZ(i), w = bays[i + 1] - bays[i];
      onSide(D, side, z, () => bay(D, w, kind, { i, lit: side < 0 ? 1.15 : 0.55, clere: side < 0 && kind !== 'solid' ? 1.6 : side > 0 && i % 2 ? 0.5 : 0 }));
      if (side < 0) {
        if (kind === 'open') D.win(-X, 1.65, z, 0, -1, 1.75, 3.0, { panes: [1, 1], beam: 1.0, dapple: 0.5 });
        else if (kind === 'shoji') D.win(-X + 0.1, (CLERE[0] + CLERE[1]) / 2, z, 0, -1, w - 1.3, 1.2, { panes: [3, 1], beam: 1.1, dapple: 0.1, spill: 0.5 });
      }
    });
    for (let i = 0; i < bays.length; i++) {
      post(K, side * (X - 0.12), bays[i]);
      if (i > 0 && i < bays.length - 1) { K.push(side * (X - 0.2), 0, bays[i], -side * HP); bracket(K, 0, H - 0.75, 0); K.pop(); }
    }
    // wall plate and purlin
    timber(K, C.beamD); K.box(side * (X - 0.1), H, mz, 0.6, 0.5, len + 0.6, { b: 0.05 });
    timber(K, C.beam); K.box(side * (X - 1.5), H + 0.05, mz, 0.36, 0.4, len, { b: 0.04 });
  }

  // ---------- roof frame ----------
  const rise = 3.6, roofY = (x) => H + 0.3 + rise * (1 - Math.abs(x) / X);
  for (let i = 1; i < bays.length - 1; i++) {
    const z = bays[i];
    timber(O, C.beam);
    // cambered tie beam
    const pts = []; for (let k = 0; k <= 10; k++) { const x = -X + (k / 10) * X * 2; pts.push([x, H - 0.05 + 0.3 * Math.sin((k / 10) * Math.PI), z]); }
    O.sweep(pts, chamferRect(0.42, 0.6, 0.06));
    gold(O); for (const s of [-1, 1]) O.box(s * (X - 2.2), H + 0.12, z, 0.12, 0.66, 0.48, { b: 0.02 });
    timber(O, C.beamD); O.box(0, H + 1.9, z, 10.5, 0.36, 0.32);
    for (const x of [-4.5, -2.2, 0, 2.2, 4.5]) { const y1 = x === 0 ? roofY(0) : Math.abs(x) > 3 ? roofY(x) : H + 1.9; stand(O, x, H + 0.4, z, 0.28, y1 - H - 0.4, 0.28); }
    for (const s of [-1, 1]) O.beam([s * X, H + 0.2, z], [0, roofY(0), z], 0.3, 0.36);
  }
  timber(O, C.beamD);
  for (const x of [-4.5, 0, 4.5]) O.box(x, roofY(x) - 0.1, mz - 1, 0.34, 0.36, len + 2);
  // rafters and the dark underside of the roof, single sided so a high camera sees through
  const step = 9 / count(10);
  O.mat(0x5a3828, 'wood');
  for (let z = N - 2; z < SZ; z += step) for (const s of [-1, 1]) O.beam([s * (X + 0.3), roofY(X) + 0.05, z], [0, roofY(0) + 0.15, z], 0.12, 0.16, { b: 0 });
  O.mat(0x3a2620, 'planks');
  for (const s of [-1, 1]) O.face([[s * (X + 0.4), roofY(X) + 0.2, N - 3], [s * (X + 0.4), roofY(X) + 0.2, SZ + 12], [0, roofY(0) + 0.35, SZ + 12], [0, roofY(0) + 0.35, N - 3]], [-s * 0.35, -1, 0]);

  // ---------- north wall ----------
  D.at(0, 0, N, 0, () => {
    const aw = 5.4; // alcove half width
    K.mat(C.plaster, 'plaster', FX.plaster); wall(K, -X, X, 0, H, [hole(0, 2.5, aw * 2, 5.0)], [0.9, 1, 0.85]);
    // gable
    K.face([[-X, H, 0], [X, H, 0], [0, roofY(0) + 0.3, 0]], [0, 0, 1], [0.85, 0.85, 0.6]);
    timber(K, C.beamD); K.box(0, H, 0.15, X * 2 + 0.6, 0.55, 0.5, { b: 0.05 });
    timber(K, C.beam);
    for (const s of [-1, 1]) K.beam([s * X, H + 0.3, 0.15], [0, roofY(0) + 0.2, 0.15], 0.3, 0.4);
    K.box(0, H + 1.7, 0.1, 11, 0.3, 0.25);
    for (const x of [-5, -2.6, 2.6, 5]) stand(K, x, H, 0.08, 0.26, roofY(x) - H, 0.2);
    // round gable window
    K.mat(mul(C.paper, 1.3), 'plain', FX.shoji); disc(K, 0, H + 1.55, 0.2, 0.85, 0.05, 28, 0);
    timber(K, C.beamD); K.torus(0, H + 1.55, 0.28, 0.9, 0.1, 28, 6);
    for (let i = -2; i <= 2; i++) { const o = i * 0.32, l = Math.sqrt(0.85 * 0.85 - o * o) * 2; K.box(o, H + 1.55, 0.28, 0.04, l, 0.04, { b: 0 }); K.box(0, H + 1.55 + o, 0.28, l, 0.04, 0.04, { b: 0 }); }
    D.glow(0, H + 1.55, 0.6, 0xffb060, 2.2, 0.18, 0);

    for (const s of [-1, 1]) {
      const cx = s * 7.45, w = 3.7;
      D.at(cx, 0, 0, 0, () => {
        timber(K, C.beamD); K.box(0, 1.9, 0.02, w - 0.3, 2.8, 0.04, { b: 0 });
        for (let i = 0; i < 3; i++) shoji(K, (i - 1) * 1.08, 0.6, 0.06 + (i % 2) * 0.05, 1.1, 2.6, { k: 1.05, kick: 0.4, patch: i === 1 ? 1 : 0 });
        wainscot(K, w, 0.55);
        timber(K, C.beam); K.box(0, LINTEL, 0.12, w + 0.2, 0.26, 0.26); K.box(0, TRANSOM, 0.1, w + 0.2, 0.2, 0.2);
        D.at(0, 0, 0.02, 0, () => ranma(K, w - 0.4, 0.8));
      });
      post(K, s * (aw + 0.15), 0.15, 0.56);
    }
  });
  D.win(-7.45, 2.1, N + 0.1, 1, 0, 3.0, 2.0, { aim: [-5.4, -10.2], panes: [3, 2], beam: 0.4, dapple: 0.3, spill: 0.6 });
  D.win(7.45, 2.1, N + 0.1, 1, 0, 3.0, 2.0, { aim: [6.2, -10.6], panes: [3, 2], beam: 0.45, dapple: 0.3, spill: 0.6 });

  entrance(D);
  garden(D);
}

// ---------- entrance ----------
function entrance(D) {
  const { S: K, K: F } = D, gap = 2.0, G = -0.55;
  // low cutaway wall either side of the doorway
  for (const s of [-1, 1]) {
    const w = X - gap, cx = s * (gap + w / 2);
    timber(K, C.wain); stand(K, cx, 0, SZ + 0.15, w, 0.45, 0.3, { ao: 0.3 });
    timber(K, C.beam); K.box(cx, 0.5, SZ + 0.15, w + 0.05, 0.12, 0.42, { b: 0.03 });
    // sliding doors pushed open, cut low with the wall
    for (let i = 0; i < 2; i++) {
      const x = s * (gap + 0.75 + i * 1.0), z = SZ + 0.02 - i * 0.08;
      timber(K, C.wood); stand(K, x, 0, z, 1.1, 0.75, 0.06);
      K.mat(mul(C.paper, 0.7), 'plain', FX.shoji); K.box(x, 0.6, z, 0.98, 0.26, 0.07, { b: 0 });
      timber(K, C.wood); for (let k = -1; k <= 1; k++) K.box(x + k * 0.25, 0.6, z, 0.03, 0.28, 0.09, { b: 0 });
    }
    // gate posts with lanterns
    const px = s * (gap + 0.1);
    K.mat(C.stone, 'stone'); stand(K, px, 0, SZ + 0.15, 0.6, 0.3, 0.6, { b: 0.05 });
    timber(K, C.beam); stand(K, px, 0.3, SZ + 0.15, 0.42, 1.0, 0.42, { b: 0.04 });
    gold(K); K.box(px, 1.2, SZ + 0.15, 0.46, 0.1, 0.46, { b: 0.02 });
    lacquer(K); K.box(px, 1.34, SZ + 0.15, 0.52, 0.08, 0.52, { b: 0.02 });
    K.mat(mul(0xffb060, 0.95), 'plain', FX.lamp); K.box(px, 1.6, SZ + 0.15, 0.32, 0.44, 0.32, { b: 0 });
    lacquer(K); for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(px + a * 0.17, 1.6, SZ + 0.15 + b * 0.17, 0.04, 0.46, 0.04, { b: 0 });
    K.lathe(px, 1.82, SZ + 0.15, [[0.36, 0], [0.3, 0.06], [0.06, 0.26], [0, 0.28]], 4, { a0: Math.PI / 4, crease: 0.9 });
    D.glow(px, 1.6, SZ + 0.15, 0xffa850, 1.3, 0.35);
    D.lamp(px * 0.8, 1.5, SZ - 0.6, 0xffa050, 5, 0.6);
  }
  // threshold with its grooves
  lacquer(K, 0x3a2420); K.box(0, 0.0, SZ + 0.12, gap * 2, 0.08, 0.5, { b: 0.02 });
  gold(K); K.box(0, 0.045, SZ - 0.05, gap * 2 - 0.4, 0.012, 0.05, { b: 0 });
  // entrance mat
  cloth(F, C.indigo); F.box(0, 0.012, 12.95, 3.3, 0.024, 1.5, { b: 0.008, skip: 'y' });
  D.flat('entry', entryMat, 0, 0.028, 12.95, 3.24, 1.44, { px: 512 });

  // foundation and the sunken stone genkan outside
  K.mat(0x3a302c, 'stone'); K.box(0, G / 2 - 0.03, (N + SZ) / 2 - 1, X * 2 + 0.8, -G, SZ - N + 2.6, { b: 0 });
  K.push(0, 0, SZ + 0.3); stoneWall(K, -X - 0.4, X + 0.4, G, -0.04, { row: 0.26, col: 0x6e645c, cols: [0x6e645c, 0x7a7066, 0x625a54], d: 0.08 }); K.pop();
  // wooden step down, with sandals left beside it
  timber(K, C.wood); K.box(0, -0.3, SZ + 0.72, 3.6, 0.1, 0.7, { b: 0.03 });
  timber(K, C.beamD); for (const s of [-1.5, 0, 1.5]) stand(K, s, G, SZ + 0.72, 0.14, 0.22, 0.6);
  // flagstones of the genkan fading into the dusk
  const fade = (x, z) => Math.max(0.12, 1.15 - Math.hypot(x * 0.7, (z - SZ) * 0.75) / 7);
  for (let j = 0; j < 9; j++) for (let i = -4; i <= 4; i++) {
    const x = i * 1.25 + (j % 2) * 0.6, z = SZ + 1.0 + j * 0.95;
    if (Math.abs(x) > 5.2 - j * 0.35) continue;
    K.mat(mul(K.vary(0x8a8078, 0.12), fade(x, z)), 'stone');
    K.rbox(x, G + 0.02, z, 1.17, 0.1, 0.87, 0, K.rnd(-0.03, 0.03), 0, { b: 0.03 });
  }
  for (const [x, z, r, c] of [[-2.3, 0.9, 0.2, C.red], [2.2, 1.0, -0.3, C.indigo], [2.75, 0.85, 0.1, 0x4a7a48]]) { K.push(x, G + 0.07, SZ + z, r, 0, 0, 1.4); P.geta(K, 0, 0, 0, 0, c); K.pop(); }
  K.mat(0x3a3230, 'soil');
  K.grid(16, 10, (u, v) => { const x = (u - 0.5) * 40, z = SZ + v * 16; return [x, G, z, fade(x, z)]; }, { flip: true, su: 40, sv: 16 });
  for (const s of [-1, 1]) {
    K.mat(0x221a18, 'soil'); K.face([[s * X, G, N - 6], [s * 40, G, N - 6], [s * 40, G, SZ], [s * X, G, SZ]], [0, 1, 0], 0.6);
    D.at(s * 4.0, G, SZ + 1.3, 0, () => stoneLantern(D, K, 0.85));
    for (let i = 0; i < 6; i++) {
      const x = s * (5.3 + i * 1.1), z = SZ + 1.1 + (i % 2) * 0.7;
      if (i % 3 === 1) rock(K, x, G + 0.1, z + 0.3, 0.6, 0.35, 0.45, mul(0x8a847c, fade(x, z) * 1.3));
      else { K.mat(mul(0x4a6a3c, Math.min(0.9, fade(x, z) * 1.1)), 'leaf', FX.leaf); tuft(K, x, G + 0.35, z, 0.75, 0.5, 0.65, count(40)); }
    }
  }
}

function stoneLantern(D, K, s = 1, glow = true) {
  K.push(0, 0, 0, 0, 0, 0, s);
  K.mat(C.stone, 'stone');
  K.lathe(0, 0, 0, [[0.4, 0, 0.7], [0.36, 0.15], [0.16, 0.25], [0.13, 0.9], [0.34, 1.0], [0.34, 1.1], [0, 1.1]], 6, { crease: 0.9 });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; K.box(Math.cos(a) * 0.24, 1.3, Math.sin(a) * 0.24, 0.07, 0.4, 0.07, { b: 0 }); }
  K.lathe(0, 1.5, 0, [[0.2, 0], [0.55, 0.02], [0.56, 0.08], [0.25, 0.25], [0.1, 0.35], [0.12, 0.42], [0, 0.55]], 6, { crease: 0.9 });
  K.mat(0xffb060, 'plain', FX.lamp); K.cyl(0, 1.1, 0, 0.2, 0.2, 0.4, 6);
  K.pop();
  if (glow) D.glow(0, 1.3 * s, 0, 0xffa850, 1.2 * s, 0.3);
}

// ---------- garden glimpsed through the open screens ----------
function garden(D) {
  const E = D.E, z0 = -8, z1 = 9, x0 = -X;
  // veranda
  E.mat(0x9a6a44, 'planks'); E.box(x0 - 0.9, -0.1, (z0 + z1) / 2, 1.8, 0.16, z1 - z0, { b: 0.02 });
  E.mat(0x6a7a40, 'soil'); E.face([[x0 - 1.5, -0.6, z0 - 10], [x0 - 1.5, -0.6, z1 + 10], [x0 - 20, -0.6, z1 + 10], [x0 - 20, -0.6, z0 - 10]], [0, 1, 0]);
  E.mat(0x9a9488, 'stone'); E.face([[x0 - 1.8, -0.58, z0 - 10], [x0 - 1.8, -0.58, z1 + 10], [x0 - 4.5, -0.58, z1 + 10], [x0 - 4.5, -0.58, z0 - 10]], [0, 1, 0]);
  for (const zc of [bayZ(2), bayZ(4)]) {
    E.push(-X - 5, -0.6, zc - 1.5); stoneLantern(D, E, 1.3, false); E.pop();
    rock(E, x0 - 4.2, -0.4, zc + 0.8, 0.8, 0.5, 0.6); rock(E, x0 - 4.8, -0.5, zc + 1.7, 0.5, 0.35, 0.4);
    for (let i = 0; i < 4; i++) bush(E, x0 - 6 - E.rnd(0, 2), -0.1, zc - 3 + i * 1.8, E.rnd(0.8, 1.2), { col: 0x4a7a3a });
    // maple
    const tx = x0 - 7.5, tz = zc - 2.5;
    E.mat(0x5a4034, 'wood'); E.tube(curve([[tx, -0.6, tz], [tx + 0.3, 1.5, tz + 0.2], [tx + 1.2, 3.2, tz + 0.8]], 6), (t) => 0.25 - t * 0.12, 7);
    E.tube([[tx + 0.4, 1.8, tz], [tx + 0.6, 3, tz - 1.2]], 0.1, 5);
    for (let i = 0; i < 7; i++) { E.mat(E.pick([0xd8502a, 0xe8802a, 0xc83a28, 0xe8a030]), 'leaf', FX.leaf); tuft(E, tx + 1 + E.rnd(-1.2, 1.4), 3.4 + E.rnd(-0.4, 1), tz + E.rnd(-1.6, 1.8), 1.3, 0.8, 1.3, count(30)); }
  }
  for (let i = 0; i < count(26); i++) P.bamboo(E, x0 - E.rnd(9, 12), -0.6, E.rnd(z0 - 6, z1 + 4), E.rnd(6, 9), 0.08, [E.rnd(-0.5, 0.5), E.rnd(-0.5, 0.5)]);
  // earthen wall and a warm sky behind
  E.mat(0xc8a878, 'plaster'); E.box(x0 - 13, 0.8, 0, 0.4, 3, 50, { b: 0 });
  E.mat(0x4a4048, 'plain'); E.box(x0 - 13, 2.4, 0, 1.0, 0.25, 50, { b: 0 });
  E.mat([0.85, 0.55, 0.3], 'plain', FX.glow);
  E.grid(1, 4, (u, v) => [x0 - 19, -1 + v * 16, -30 + u * 60, 1.1 - v * 0.4]);
}
