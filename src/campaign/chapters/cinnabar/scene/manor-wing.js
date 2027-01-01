import { fbm, smooth } from '../../../../core.js';
import { MANOR } from '../layout/mansion.js';
import { F, mul, mix, PI, HP, TAU, cnt, seg, Q, ART } from './manor-kit.js';
import { buildShell, blot, runs } from './manor-shell.js';
import { PAINT } from './manor-art.js';
import * as P from './manor-props.js';
import { sag, curve } from '../../../../hd/town/kit.js';
import { f, sci } from './manor-props.js';
import * as E from './manor-lab.js';
import { L } from './manor-lab.js';
import { serviceLift } from '../floors/mansion/scene/lift.js';

// The sealed research wing where Mewtwo was grown.

const stripe = (col, inset = 1.2) => (g, [x0, z0, x1, z1]) => { g.strokeStyle = col; g.lineWidth = 0.18; g.setLineDash([1.2, 0.5]); g.strokeRect(x0 + inset, z0 + inset, x1 - x0 - inset * 2, z1 - z0 - inset * 2); g.setLineDash([]); };
const STYLES = {
  landing: { floor: 0x6a6c78, pat: 3, wall: 0x7a7884, wallFx: F.scorch, burn: 0.5, band: 0x60c8c0 },
  lab: { floor: 0x7c8a94, pat: 5, wall: 0x9aa8b4, burn: 0.4, band: L.teal, paint: stripe('rgba(60,200,190,.35)', 2.2) },
  archive: { floor: 0x6e6a70, pat: 7, wall: 0x8a8a98, burn: 0.5, band: 0x9080ff },
  cells: { floor: 0x5e606c, pat: 7, wall: 0x6e7284, burn: 0.7, band: L.violet, wear: 1, paint: stripe('rgba(220,170,60,.4)', 3.6) },
  core: { floor: 0x565c70, pat: 6, wall: 0x6a7088, burn: 0.55, band: L.teal, paint: stripe('rgba(220,170,60,.35)', 1.6) },
  sanctum: { floor: 0x4e4a66, pat: 6, wall: 0x625c80, burn: 0.8, band: L.violet, wear: 1, H: 5 },
  store: { floor: 0x6a6a6a, pat: 7, wall: 0x80868c, burn: 0.55, band: 0x50c0a0 },
  office: { floor: 0x7a6a64, pat: 0, wall: 0x8e9490, burn: 0.4, band: 0x70b0d0 },
};
export const WING = {
  seed: 23, H: 4.2, sunDir: [0.35, 0.9, -0.3], age: 0.12, soot: 0.25, shaftCol: 0x90b0ff, shaftK: 0.14, leaf: 0.6,
  gaps: [['landing', 's', 0, 2.2]],
  light: { sky: [0.36, 0.4, 0.6], gnd: [0.24, 0.22, 0.34], key: [0.26, 0.3, 0.44], sun: [0.4, 0.48, 0.8], fill: [0.18, 0.2, 0.28], fog: 0x0b0b14, fogR: [30, 60] },
};

function jamb(S, x, h) {
  S.s(L.dark, 'plain', F.metal); S.box(x, (h - 0.2) / 2, -0.15, 0.46, h - 0.2, 0.72, { b: 0.04, ao: 0.3, skip: 'y' });
  S.s(L.warn, 'plain', F.hazard); S.box(x, 0.5, -0.15, 0.5, 0.8, 0.76, { b: 0 });
  S.s(L.mid, 'plain', F.metal); S.box(x, h - 0.4, -0.12, 0.62, 0.4, 0.84, { b: 0.04 });
}

export function buildWing(R) {
  buildShell(R, STYLES, { floor: 0x6a6c78, pass: 6, passCol: 0x4a4e5e, wall: 0x8a90a0, wallFx: F.panel, wallTex: 'plain', dado: 0x3a4052, dadoTex: 'plain', dadoFx: F.metal, dadoH: 1.0, trim: 0x2a2e3c, trimTex: 'plain', trimFx: F.metal, cap: 0x1c1e2a, core: 0x2e303c, mass: 0x14151e, massY: 0.5, bandK: 0.7, jamb, passWall: { wall: 0x5a6074, wallFx: F.panel, burn: 0.5 } });
  const rooms = { landing, lab, archive, cells, core, sanctum, store, office };
  for (const [id, fn] of Object.entries(rooms)) { R.room = id; fn(R, R.K); }
  R.room = null;
  scatter(R);
  bedrock(R);
}
const low = { tall: false };
const lampW = (R, s, w, c, fl) => R.wall(s, w, () => E.wallLamp(R, 0, 3.3, c, fl));
const signW = (R, s, w, t, e, y = 3.2) => R.wall(s, w, () => E.sign(R, t, y, 2.6, e));
const boardW = (R, s, w, k, p, y, bw, bh, o) => R.wall(s, w, () => E.board(R, k, p, y, bw, bh, o));
const pipesW = (R, s, w, len, y = 3.5) => R.wall(s, w, () => { E.pipe(R.K, [[-len / 2, y, 0.3], [len / 2, y, 0.3]], 0.16); E.pipe(R.K, [[-len / 2, y - 0.4, 0.22], [len / 2, y - 0.4, 0.22]], 0.09, 0x9a6a58); });
const tankAt = (R, x, z, c, st, ins, r = 0.75, h = 2.2) => R.tall(x, z, () => R.round(x, z, r * 1.25, () => E.tank(R, r, h, c, st, ins), { age: 0.05 }));
const heap = (R, x, z, r = 1) => R.round(x, z, r * 0.8, () => { P.rubble(R.K, 0, 0, r, r * 0.6, 12, [0x7a7e8c, 0x5a5e6c, 0x4a4e5a, 0x8a8e9a]); R.K.s(L.mid, 'plain', F.metal); R.K.beam([-r, 0.1, 0], [r * 0.7, r * 0.8, 0.3], 0.2, 0.3); });
const claws = (R, s, w, y = 2) => R.wall(s, w, () => { const K = R.K; K.lit(L.violet, 0.5, F.soft); for (let i = 0; i < 3; i++) { const x = (i - 1) * 0.4; K.face([[x + 0.5, y + 0.9, 0.03], [x + 0.08, y, 0.03], [x - 0.5, y - 0.9, 0.03], [x - 0.08, y + 0.05, 0.03]], [0, 0, 1]); } R.glow(0, y, 0.3, L.violet, 1.4, 0.25); });

// ---------------------------------------------------------------- landing
function landing(R, K) {
  // stairs climb south toward the warm house, kept low for the camera
  K.s(0x5a5a66, 'stone'); K.box(0, -0.3, 24.5, 4.6, 0.6, 1, { b: 0 });
  for (let i = 0; i < 10; i++) { const y = 0.14 * (i + 1); K.s(K.vary(i % 2 ? 0x5a5664 : 0x6a6474, 0.05), 'stone'); K.box(0, y - 1.5, 25.25 + i * 0.5, 4.4, 3, 0.5, { b: 0.02 }); K.s(L.warn, 'plain', F.hazard); K.flat(-2.1, 25.02 + i * 0.5, 2.1, 25.1 + i * 0.5, y + 0.01); }
  K.s(0x4a4a58, 'masonry'); for (const s of [-1, 1]) K.box(s * 2.5, -0.6, 27.5, 0.6, 4, 6, { b: 0.03 });
  K.s(0x3a3640, 'stone'); K.box(0, -0.1, 32, 4.4, 3, 4, { b: 0 });
  R.glow(0, 2.4, 31, 0xffa060, 3, 0.3, 0.1); R.light(0, 24, 0xffa060, 1.3, 6, true);
  R.flat('exit', PAINT.exit, 0, 0.03, 23.1, 3, 1.3, { px: 128 });
  // decontamination arch
  for (const s of [-1, 1]) R.tall(s * 2.9, 13, () => R.round(s * 2.9, 13, 0.5, () => {
    K.s(L.dark, 'plain', F.metal); K.box(0, 1.7, 0, 0.7, 3.4, 0.9, { b: 0.06 });
    K.lit(L.teal, 1, F.flow); K.box(-s * 0.36, 1.7, 0, 0.04, 2.8, 0.5, { b: 0 });
    K.lit(L.teal, 0.8); K.box(0, 3.45, 0, 0.5, 0.1, 0.6, { b: 0 });
  }));
  R.light(0, 13.5, L.teal, 1.2, 6);
  K.s(L.warn, 'plain', F.hazard); K.flat(-2.4, 13.6, 2.4, 14.1, 0.02);
  signW(R, 'n', -5.4, 'SECTOR 150', '#b080ff', 3.3); signW(R, 'n', 5.4, 'RESTRICTED', '#ff6080', 3.3);
  R.against('n', -5.4, 2.6, 0.7, () => E.lockers(K, 4));
  R.against('n', 5.4, 2.4, 0.9, () => E.console_(R, 2.4, L.teal, 3, { dead: 1 }), low);
  R.against('w', 17.5, 3.2, 0.7, () => E.lockers(K, 5, 0x4e6a70));
  R.put(-5.8, 17.5, HP, 2.4, 0.6, () => { K.s(0x6a6a78, 'plain', F.metal); K.box(0, 0.5, 0, 2.4, 0.1, 0.55); for (const s of [-1, 1]) K.box(s, 0.25, 0, 0.08, 0.5, 0.5, { b: 0 }); K.s(0xd0d4d8, 'cloth'); K.puff(0.4, 0.62, 0, 0.6, 0.14, 0.45, 0.5, 10); });
  // hazmat suits on a rack
  R.against('w', 21.5, 2.4, 0.7, () => {
    K.s(L.steel, 'plain', F.metal); K.rod([-1.2, 2.2, 0], [1.2, 2.2, 0], 0.04, 0.04, 6); for (const s of [-1, 1]) K.rod([s * 1.2, 0, 0], [s * 1.2, 2.2, 0], 0.04, 0.04, 6);
    for (let i = 0; i < 3; i++) { const x = -0.75 + i * 0.75, c = i === 1 ? 0xc8c8c0 : 0xc8a040; K.s(c, 'cloth', F.cloth); K.puff(x, 1.35, 0, 0.55, 0.9, 0.35, 0.5, 10); K.ball(x, 1.95, 0, 0.22, 0.24, 0.22, 10, 6); for (const s of [-1, 1]) K.rod([x + s * 0.13, 1, 0], [x + s * 0.15, 0.3, 0], 0.12, 0.1, 6); K.s(0x2a3a48, 'plain', F.glass); K.ball(x, 1.97, 0.17, 0.15, 0.1, 0.08, 8, 5); }
  });
  boardW(R, 'e', 21.5, 'warn', PAINT.warn, 2.4, 1.2, 1.2, { px: 128 });
  boardW(R, 'e', 13.6, 'lboard', PAINT.board, 2.4, 2.2, 1.5);
  R.round(7, 22.8, 0.8, () => { E.crate(K, 1.1); K.push(0, 1.1, 0, 0.3); E.crate(K, 0.7); K.pop(); });
  lampW(R, 'w', 14, L.teal); lampW(R, 's', -5, 0x8090ff, true); lampW(R, 's', 5, 0x8090ff);
  pipesW(R, 'w', 18, 11, 3.8);
  R.light(0, 18, 0x8090d0, 0.6, 9);
  P.pages(K, 3, 19, 2, 8);
}

// ---------------------------------------------------------------- lab
function lab(R, K) {
  // incubator dais in the middle, low enough to see over
  const cx = 0, cz = 1.5;
  R.flat('padT', PAINT.pad('#38c8b8'), cx, 0.02, cz, 8, 8, { round: true, mode: 4, k: 0.55, px: 384 });
  R.round(cx, cz, 1.7, () => {
    K.s(L.dark, 'plain', F.metal); K.lathe(0, 0, 0, [[1.8, 0], [1.8, 0.2], [1.5, 0.3], [1.3, 0.7], [1.1, 0.8], [0, 0.8]], seg(24));
    K.lit(L.teal, 0.9, F.flow); K.cyl(0, 0.45, 0, 1.43, 1.4, 0.08, seg(24), { top: false });
    K.s(L.steel, 'plain', F.metal); K.ring(0, 0.82, 0, 1.05, 0.08, 24, 6);
    // holographic double helix
    for (let i = 0; i < 18; i++) {
      const t = i / 17, a = t * TAU * 1.6, y = 1.1 + t * 2.2, r = 0.5;
      const p = [Math.cos(a) * r, y, Math.sin(a) * r], q = [-p[0], y, -p[2]];
      K.lit(L.teal, 0.9, F.holo); K.ball(...p, 0.08, 0.08, 0.08, 6, 4); K.lit(L.violet, 0.9, F.holo); K.ball(...q, 0.08, 0.08, 0.08, 6, 4);
      if (i % 2 === 0) { K.lit(0x8090ff, 0.5, F.holo); K.rod(p, q, 0.02, 0.02, 4); }
    }
    for (let i = 0; i < 4; i++) { const a = i * HP + 0.78; K.s(L.mid, 'plain', F.metal); K.tube(curve([[Math.cos(a) * 1.3, 0.6, Math.sin(a) * 1.3], [Math.cos(a) * 1.5, 1.2, Math.sin(a) * 1.5], [Math.cos(a) * 1.15, 1.6, Math.sin(a) * 1.15]], 6), 0.07, 6); K.lit(L.teal, 1); K.ball(Math.cos(a) * 1.15, 1.62, Math.sin(a) * 1.15, 0.09); }
  }, { age: 0 });
  R.beam([cx, 4.6, cz], [cx, 0.7, cz], 0.7, 0.9, L.teal, 0.3);
  R.glow(cx, 2.2, cz, 0x70c0e0, 2.4, 0.3); R.light(cx, cz, 0x50c8e0, 1.8, 10);
  R.fx(3, 14, cx, 1, cz, L.teal, 0.07, { a: 2.6, b: 1, k: 1.8 });
  for (const a of [0.6, 2.5, 4.2]) E.cable(K, [[cx + Math.cos(a) * 1.7, cz + Math.sin(a) * 1.7], [cx + Math.cos(a + 0.2) * 4, cz + Math.sin(a + 0.2) * 4], [cx + Math.cos(a) * 7.5, Math.max(-5.8, Math.min(9.8, cz + Math.sin(a) * 8))]], undefined, 0.05, a > 2 && a < 3 ? L.violet : null);

  // north wall: the great chalkboard between specimen tanks
  boardW(R, 'n', 0.5, 'chalk', PAINT.chalk, 2.5, 5, 2.5, { px: 512, col: 0x5a4a40 });
  R.against('n', 0.5, 4.4, 1.0, () => E.bench(R, 4.4, L.teal, 0), low);
  tankAt(R, 5, -4.8, L.violet, 'full', 1); tankAt(R, 7.6, -4.8, L.teal, 'full', 3); tankAt(R, -3.6, -4.9, L.pink, 'broken');
  R.against('e', -3.6, 2.6, 1.0, () => E.bench(R, 2.6, L.violet, 2), low);
  boardW(R, 'e', -3.6, 'xr0', PAINT.xray(0), 2.6, 1.3, 1.5, { lit: true, light: 0x60a0ff, x: -0.8, px: 192 });
  boardW(R, 'e', -3.6, 'xr1', PAINT.xray(1), 2.6, 1.3, 1.5, { lit: true, x: 0.8, px: 192 });
  R.against('e', 6.6, 3.6, 1.0, () => E.console_(R, 3.6, L.teal, 5), low);
  R.against('w', 7, 3.6, 1.0, () => E.bench(R, 3.6, L.pink, 3), low);
  R.against('w', -1.4, 1.8, 0.9, () => E.mainframe(R, 1.8, 2.8, L.teal, 2));
  boardW(R, 'w', 7, 'anat', PAINT.anatomy, 2.7, 1.8, 2.2, { px: 320 });
  R.against('s', -6, 3, 1.0, () => E.bench(R, 3, L.teal, 4), low);
  R.against('s', 6, 3, 0.8, () => E.rack(R, 3, 2.4, 1));
  R.put(5.6, 5.4, -0.5, 2.2, 1.0, () => E.gurney(R));
  R.put(-5.6, 5.2, 0.4, 0.6, 0.6, () => P.tipped(K, () => sci.officeChair(K, 0x4a5a70)));
  P.shards(K, -3.4, -3, 1.8, 20, 0xe0b0f0); P.pages(K, 4, -2.5, 2, 10);
  lampW(R, 'n', -7.5, L.teal, true); lampW(R, 's', 3.4, L.violet);
}

// ---------------------------------------------------------------- archive
function archive(R, K) {
  const rk = (s, w, len = 3.2, kind = 0) => R.against(s, w, len, 0.8, () => E.rack(R, len, 3, kind));
  rk('w', 1); rk('w', 4.6); rk('n', -15); rk('s', -19.5);
  R.against('e', -3, 3.8, 0.9, () => E.files(K, 5));
  R.against('e', 6.8, 3, 0.9, () => E.files(K, 4, 0x5e6a80));
  R.against('s', -14.5, 1.8, 0.9, () => E.mainframe(R, 1.8, 2.6, 0x9080ff, 0));
  // free-standing stacks kept off the trainer's sight line
  R.tall(-21.5, 1.5, () => R.put(-21.5, 1.5, HP, 3.6, 1.0, () => { E.rack(R, 3.6, 2.2, 0); }));
  R.put(-24.8, 2.6, 1.3, 2.6, 1.4, () => { K.push(0, 0.45, 0, 0, -1.35); K.push(0, -1.2, 0); E.rack(R, 2.6, 2.4, 0); K.pop(); K.pop(); });
  for (const [x, z] of [[-23, 0], [-20, 4.5], [-18, -3], [-25.5, 5.5], [-14.5, -1]]) P.pages(K, x, z, 1.8, 12);
  for (const [x, z] of [[-22.8, -5.3], [-27.3, 9.3], [-12.8, 9.4]]) R.round(x, z, 0.45, () => { for (let i = 0; i < 3; i++) { K.s(K.vary(0xa89070), 'cloth'); K.rbox(0, 0.25 + i * 0.48, 0, 0.7, 0.46, 0.6, 0, i * 0.3, 0, { b: 0.02 }); } });
  signW(R, 'n', -15, 'ARCHIVE', '#a090ff', 3.6);
  boardW(R, 'e', -3, 'aboard', PAINT.board, 2.9, 2.6, 1.6);
  lampW(R, 'w', -3.5, 0x9080ff); lampW(R, 'n', -23.5, 0x9080ff, true); lampW(R, 's', -24, L.teal); lampW(R, 'e', 7, 0x9080ff);
  R.light(-20, 2, 0x8070d0, 0.6, 10);
}

// ---------------------------------------------------------------- cells
function cell(R, x, z, ry, w, d, i) {
  const K = R.K, col = i % 2 ? L.teal : L.violet;
  R.at(x, 0, z, ry, () => {
    // side partitions
    for (const s of [-1, 1]) { K.s(0x5a5e70, 'plain', F.panel); K.phase = 0.6; K.box(s * (w / 2), 1.5, d / 2, 0.3, 3, d, { b: 0.03, ao: 0.3 }); K.phase = 0; K.s(L.dark, 'plain', F.metal); K.box(s * (w / 2), 3.05, d / 2, 0.4, 0.12, d + 0.05, { b: 0 }); }
    K.push(0, 0, d); E.bars(K, w, 3, { bend: i === 1, glow: col, flick: i === 2 }); K.pop();
    K.s(0x3a3c48, 'stone'); K.flat(-w / 2, 0, w / 2, d, 0.02);
    // cot, bowl, chains
    K.s(L.mid, 'plain', F.metal); K.box(-w / 2 + 0.8, 0.45, 1.2, 1.0, 0.1, 2.0, { b: 0.02 }); K.s(0x7a7068, 'cloth'); K.box(-w / 2 + 0.8, 0.56, 1.2, 0.9, 0.12, 1.9, { b: 0.04 });
    K.s(L.steel, 'plain', F.metal); K.lathe(0.8, 0, 2.2, [[0.2, 0], [0.28, 0.15], [0.24, 0.15], [0, 0.05]], 10);
    for (const s of [0.2, 1.2]) { K.s(L.dark, 'plain', F.metal); K.tube(curve([[s, 1.8, 0.05], [s + 0.1, 0.8, 0.4], [s - 0.2, 0.05, 1.0], [s, 0.06, 1.6]], 8), 0.04, 4); K.ring(s, 0.08, 1.75, 0.16, 0.05, 10, 4); }
    if (i === 0) R.art('tally', PAINT.tally, 0.6, 2.1, 0.03, 1.8, 1.1, { px: 192 });
    if (i === 1) { E.puddle(R, 0.3, 1.6, 1.1, L.violet); }
    if (i === 2) { K.s(0x8a6a50, 'cloth', F.velvet); K.ball(0.6, 0.25, 1.2, 0.22, 0.26, 0.2); K.ball(0.6, 0.6, 1.2, 0.18); for (const s of [-1, 1]) K.ball(0.6 + s * 0.14, 0.75, 1.2, 0.07); }
    E.wallLamp(R, 0, 3.5, col, i !== 0, 0.9);
    R.art('cn' + i, PAINT.sign('0' + (i + 1), '#e8e8f0', '#2a2a3a', '#b080ff'), 0, 3.0, d + 0.14, 0.9, 0.4, { mode: 1, px: 96 });
  });
  const c = Math.cos(ry), s = Math.sin(ry);
  R.A.rect(x + (d / 2) * s, z + (d / 2) * c, w / 2 + 0.1, d / 2, ry);
}
function cells(R, K) {
  const put = (x, z, ry, i, nx, nz) => { R.tag([x, z, nx * 2, nz * 2]); cell(R, x, z, ry, 4.2, 3.2, i); R.tag(); };
  put(-28, -16.6, HP, 0, 1, 0); put(-28, -12.1, HP, 1, 1, 0); put(-19.8, -24, 0, 2, 0, 1);
  put(-14.8, -8, PI, 3, 0, -1);
  // observation post
  R.against('e', -21, 2.6, 1.0, () => E.console_(R, 2.6, L.violet, 1, { dead: 0 }), low);
  boardW(R, 'e', -21, 'holo1', PAINT.holo(1), 3.1, 2.4, 1.4, { lit: true, light: L.violet });
  R.against('s', -25, 2.4, 0.9, () => E.mainframe(R, 2.2, 2.6, L.violet, 2));
  claws(R, 'n', -13.8, 2.2); claws(R, 'w', -21.5, 2.4);
  // restraint chair
  R.put(-14.2, -12.9, -2.2, 1.2, 1.2, () => {
    K.s(L.dark, 'plain', F.metal); K.cyl(0, 0, 0, 0.5, 0.3, 0.5, 10); K.box(0, 0.6, 0, 0.9, 0.15, 0.9, { b: 0.04 }); K.rbox(0, 1.3, -0.45, 0.9, 1.4, 0.15, -0.15, 0, 0, { b: 0.04 });
    K.s(L.steel, 'plain', F.metal); for (const s of [-1, 1]) { K.box(s * 0.55, 0.9, 0.05, 0.15, 0.1, 0.8); K.torus(s * 0.55, 1.02, 0.3, 0.12, 0.04, 10, 4); }
    K.torus(0, 2.2, -0.4, 0.3, 0.05, 14, 5); K.lit(L.violet, 0.9, F.pulse); K.ball(0, 2.2, -0.4, 0.1); K.phase = 0;
  });
  E.cable(K, [[-14.2, -12.9], [-13, -12.6], [-12.2, -12.8]]);
  lampW(R, 'n', -16.5, L.violet, true);
  R.put(-22.5, -10.5, 0.5, 2.2, 1.0, () => E.gurney(R, false));
  for (const [x, z] of [[-27.3, -23.3], [-12.8, -23.3]]) R.round(x, z, 0.4, () => E.canister(R, L.violet));
  E.puddle(R, -23.3, -12.8, 1.2, L.teal, 0.3);
  K.s(L.dark, 'plain', F.metal); for (let i = 0; i < 5; i++) { K.push(-22.5 + i * 0.5, 0.06, -14.5 + Math.sin(i) * 0.6, i * 1.3); K.rod([-0.8, 0, 0], [0.8, 0, 0.2], 0.04, 0.04, 5); K.pop(); }
  R.wall('s', -25, () => E.sign(R, 'HOLDING', 3.4, 2.4, '#b080ff'));
  pipesW(R, 'e', -16, 14, 3.95);
  R.light(-19, -16, 0x7050c0, 0.7, 10);
  R.fx(6, 5, -20, 0.6, -16, 0x8060ff, 3, { k: 0.12, spread: [4, 0, 4] });
  P.debris(K, -22, -13, 2.5, 14, [0x6a6e7c, 0x4a4e5a]);
}

// ---------------------------------------------------------------- core
function core(R, K) {
  // reactor against the north wall, clear of the trainer's lane
  const cx = -2, cz = -22.6;
  R.flat('padC', PAINT.pad('#40d8d0'), cx, 0.02, cz, 6.8, 6.8, { round: true, mode: 4, k: 0.55, px: 384 });
  R.tall(cx, cz, () => R.round(cx, cz, 2.5, () => {
    K.s(L.dark, 'plain', F.metal); K.lathe(0, 0, 0, [[2.6, 0], [2.6, 0.3], [2.2, 0.45], [2.0, 0.9], [1.5, 1.1], [0, 1.1]], seg(28));
    K.s(L.warn, 'plain', F.hazard); K.cyl(0, 0.05, 0, 2.62, 2.62, 0.2, seg(28), { top: false });
    K.s(L.dark, 'plain', F.metal);
    K.lathe(0, 4.0, 0, [[0, 0], [1.5, 0], [1.8, 0.3], [1.8, 0.7], [1.0, 1.2], [0.6, 1.3], [0.6, 2.2], [0, 2.2]], seg(28));
    K.lit(0x80fff0, 1.3, F.liquid); K.ball(0, 2.55, 0, 0.75, 0.95, 0.75, 16, 12);
    K.lit(L.teal, 1, F.flow); K.cyl(0, 1.1, 0, 0.25, 0.25, 2.9, 10);
    E.fluid(R, 0, 1.1, 0, 1.35, 2.9, L.teal, 0.8);
    for (let i = 0; i < 3; i++) { K.push(0, 2.55, 0, i * 1.05, 0.5 + i * 0.5); K.s(i % 2 ? 0xc88a50 : L.pale, 'plain', F.metal); K.torus(0, 0, 0, 1.15, 0.07, 24, 5); K.pop(); }
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; K.s(L.mid, 'plain', F.metal); K.tube(curve([[Math.cos(a) * 2.1, 0.6, Math.sin(a) * 2.1], [Math.cos(a) * 2.2, 2.5, Math.sin(a) * 2.2], [Math.cos(a) * 1.7, 4.3, Math.sin(a) * 1.7]], 8), 0.13, 6); K.lit(L.violet, 1, F.pulse, i / 6); K.ball(Math.cos(a) * 2.2, 2.5, Math.sin(a) * 2.2, 0.2); }
    K.phase = 0;
  }, { age: 0 }), true);
  R.A.rect(cx, -25, 2.2, 1);
  R.glow(cx, 2.6, cz, L.teal, 4.5, 0.45, 0.06); R.light(cx, cz + 1.5, L.teal, 2.6, 14);
  R.fx(3, 24, cx, 1, cz, 0x90fff0, 0.09, { a: 3.5, b: 2.4, k: 2 });
  R.beam([cx, 12, cz], [cx, 5.5, cz], 1.2, 0.6, L.teal, 0.3);
  for (const [x, z, c] of [[-8.6, -20.3, L.teal], [8.6, -24.4, L.violet], [-3.5, -9.5, null], [3, -9.5, L.teal]]) E.cable(K, [[cx + Math.sign(x - cx) * 1.8, cz + (z > -15 ? 1.8 : 0)], [(cx + x) / 2 + 0.8, (cz + z) / 2 + 0.6], [(cx + x * 3) / 4 - 0.6, (cz + z * 3) / 4], [x, z]], undefined, 0.07, c);

  for (const [x, z, c] of [[-8.6, -20.3, L.violet], [8.6, -24.4, L.violet], [-8.4, -10, L.teal], [8.4, -10, L.teal]]) R.tall(x, z, () => R.round(x, z, 0.85, () => E.coil(R, 3, c), { age: 0 }));
  R.against('s', -3.5, 3.2, 1.6, () => E.generator(R, L.teal));
  R.against('s', 3, 3.2, 1.6, () => E.generator(R, L.violet));
  R.against('e', -13.6, 3, 1.0, () => E.console_(R, 3, L.teal, 4), low);
  R.against('w', -12.4, 1.8, 0.9, () => E.mainframe(R, 1.8, 2.8, L.teal, 1));
  R.against('n', 6.6, 1.8, 0.9, () => E.mainframe(R, 1.8, 2.8, L.violet, 2));
  pipesW(R, 'n', 5, 9, 3.7); pipesW(R, 's', 0, 18, 3.8); pipesW(R, 'w', -21, 8, 3.8);
  signW(R, 'e', -21.5, 'CONTAINMENT', '#b080ff', 3.0);
  boardW(R, 'e', -21.5, 'warn', PAINT.warn, 1.8, 1, 1, { px: 128 });
  R.fx(5, 5, -3.5, 2.4, -9, 0x8090b0, 0.7, { a: 2.5, b: 0.25 });
  R.light(0, -14, 0x5060c0, 0.6, 12);
}

// ---------------------------------------------------------------- sanctum
function greatTank(R) {
  const K = R.K, r = 1.8, y0 = 0.9, h = 3.6, y1 = y0 + h, n = seg(36, 20);
  K.s(L.dark, 'plain', F.metal); K.lathe(0, 0, 0, [[2.3, 0, 0.7], [2.3, 0.3], [2.1, 0.4], [2.05, 0.75], [1.9, y0], [0, y0]], n);
  K.s(L.steel, 'plain', F.metal); K.cyl(0, 0.3, 0, 2.32, 2.32, 0.08, n, { top: false }); K.ring(0, y0, 0, r + 0.05, 0.12, n, 6);
  K.lit(L.violet, 1.1, F.flow); K.cyl(0, 0.52, 0, 2.1, 2.09, 0.12, n, { top: false });
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; K.s(L.mid, 'plain', F.metal); K.rbox(Math.cos(a) * 2.2, 0.45, Math.sin(a) * 2.2, 0.3, 0.7, 0.3, 0, -a, 0); }
  // remaining fluid
  K.lit(L.violet, 0.55, F.liquid); K.cyl(0, y0, 0, r * 0.97, r * 0.97, 0.2, n, { b: 0 });
  // the back half survives around a blast hole; the front is gone but for stubs
  {
    const G = R.G, n = 22, col = 0x8a78e8, J = Array.from({ length: n }, (_, i) => (i % 2 ? 1 : -0.6) * R.rnd(0.02, 0.16)), J2 = Array.from({ length: n }, (_, i) => (i % 2 ? -1 : 0.6) * R.rnd(0.02, 0.14));
    const lo = [], hi = [];
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * TAU, d = Math.cos(a - HP), j = i % n, tooth = J[j];
      const hole = smooth(-0.75, 0.2, d + 0.25 * Math.sin(a * 2 + 1));
      lo.push(Math.max(0.03, Math.min(0.6, 0.55 - hole * 0.5 + tooth)));
      hi.push(Math.min(0.98, Math.max(0.45, 0.5 + hole * 0.45 + J2[j])));
    }
    const P = (i, t) => { const a = (i / n) * TAU; return [Math.cos(a) * r, y0 + t * h, Math.sin(a) * r]; };
    G.mat(col, 'plain', 0.2); G.phase = 1;
    const v = (i, t, e) => { const a = (i / n) * TAU; return G.rawUV(G.v(...P(i, t), Math.cos(a), 0, Math.sin(a)), i * 0.3, e); };
    for (let i = 0; i < n; i++) {
      G.quad(v(i, 0, 0), v(i + 1, 0, 0), v(i + 1, lo[i + 1], 1), v(i, lo[i], 1));
      G.quad(v(i, 1, 0), v(i + 1, 1, 0), v(i + 1, hi[i + 1], 1), v(i, hi[i], 1));
    }
    G.phase = 0;
    K.lit(0xb0a0ff, 1.1, F.soft);
    for (let i = 0; i < n; i++) { K.rod(P(i, lo[i]), P(i + 1, lo[i + 1]), 0.028, 0.028, 4); K.rod(P(i, hi[i]), P(i + 1, hi[i + 1]), 0.025, 0.025, 4); }
    // long splinters
    for (const [a, t0, t1] of [[0.3, 0, 0.55], [2.7, 0, 0.7], [1.0, 0, 0.3], [2.1, 0, 0.38], [0.9, 1, 0.6], [2.3, 1, 0.68]]) {
      const q = (da, t, o = 0) => [Math.cos(a + da) * (r + o), y0 + t * h, Math.sin(a + da) * (r + o)];
      const pts = [q(-0.16, t0), q(0.16, t0), q(0.03, t1, 0.35)];
      G.mat(col, 'plain', 0.3); G.phase = 1;
      G.otri(...pts.map((p, i) => G.rawUV(G.v(...p, Math.cos(a), 0, Math.sin(a)), i, i === 2 ? 1 : 0.3))); G.phase = 0;
      K.rod(pts[0], pts[2], 0.035, 0.015, 4); K.rod(pts[1], pts[2], 0.035, 0.015, 4);
    }
  }
  // big panes thrown clear of the base
  for (const [a, d, s] of [[0.25, 3.1, 0.9], [2.9, 3.2, 1.0], [2.4, 3.0, 0.6], [0.7, 3.3, 0.55]]) {
    K.push(Math.cos(a) * d, 0.05, Math.sin(a) * d, a * 3, 0.12);
    const pts = [[-0.6 * s, 0, -0.4 * s], [0.7 * s, 0.1, -0.2 * s], [0.1 * s, 0.05, 0.8 * s]];
    R.G.mat(0x9a80f0, 'plain', 0.3); R.G.phase = 1;
    const ids = pts.map((p, i) => R.G.rawUV(R.G.v(...p, 0, 1, 0), i, i === 2 ? 1 : 0.6)); R.G.otri(...ids); R.G.phase = 0;
    K.lit(0x9a80f0, 0.7, F.soft); for (let i = 0; i < 3; i++) K.rod(pts[i], pts[(i + 1) % 3], 0.02, 0.02, 3);
    K.pop();
  }
  // cap, knocked askew
  K.push(0.2, y1 - 0.1, 0, 0, 0.1, -0.1);
  K.s(L.dark, 'plain', F.metal); K.lathe(0, 0, 0, [[0, 0], [1.95, 0], [2.15, 0.2], [2.15, 0.7], [1.5, 1.2], [0.8, 1.4], [0.7, 2.0], [0, 2.0]], n);
  K.lit(L.violet, 1.1, F.flow); K.cyl(0, 0.38, 0, 2.17, 2.17, 0.12, n, { top: false });
  K.lit(0xc8a0ff, 1.2); K.cyl(0, -0.05, 0, 1.2, 1.2, 0.05, n, { bottom: true });
  // torn umbilicals and restraints
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05, l = R.rnd(1.0, 2.3), x = Math.cos(a) * 0.8, z = Math.sin(a) * 0.8, e = [x * 1.3 + R.rnd(-0.3, 0.3), -l, z * 1.3];
    K.s(i % 2 ? 0x3a3050 : 0x24242e, 'plain', F.gloss); K.swayFn = (px, py) => -py * 0.03; K.tube(curve([[x, 0, z], [x * 1.2, -l * 0.4, z], [x, -l * 0.7, z * 1.4], e], 8), 0.05, 5); K.swayFn = null;
    K.lit(i % 2 ? L.pink : L.teal, 1.2, F.pulse, i * 0.2); K.ball(...e, 0.08); K.phase = 0;
  }
  K.pop();
  // struts: the front pair bent outward
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU, c = Math.cos(a), s = Math.sin(a), R0 = r + 0.18;
    K.s(L.steel, 'plain', F.metal);
    if (s > 0.5) { K.tube(curve([[c * R0, y0, s * R0], [c * R0, y0 + 1, s * R0], [c * (R0 + 0.5), y0 + 1.8, s * (R0 + 0.4)], [c * (R0 + 1.0), y0 + 2.1, s * (R0 + 0.6)]], 8), 0.11, 6, { cap: true }); K.rod([c * R0, y1 + 0.1, s * R0], [c * (R0 + 0.3), y1 - 0.9, s * (R0 + 0.3)], 0.11, 0.08, 6); }
    else K.rod([c * R0, y0 - 0.1, s * R0], [c * R0, y1 + 0.2, s * R0], 0.12, 0.12, 6);
  }
  for (const s of [-1, 1]) { K.s(L.mid, 'plain', F.metal); K.push(s * 0.7, y0 + 1.6, 0.2, s * 0.6, 0.3); K.torus(0, 0, 0, 0.3, 0.07, 12, 5, 4.5); K.pop(); K.rod([s * 0.8, y0 + 1.8, 0.1], [s * 1.2, y1, -0.6], 0.04, 0.04, 4); }
  // feed pipes into the wall
  for (const s of [-1, 1]) { E.pipe(K, [[s * 1.6, 0.5, -1.2], [s * 2.8, 0.5, -2.2], [s * 2.8, 5, -2.3]], 0.22, L.mid); E.pipe(K, [[s * 0.6, y1 + 1.2, -0.6], [s * 1.4, y1 + 1.6, -2.3]], 0.25, L.steel); }
}
function sanctum(R, K) {
  const [tx, tz0] = MANOR.tank, tz = tz0 - 0.5, [kx, kz] = MANOR.key;
  R.flat('padS', PAINT.pad('#a070ff'), tx, 0.02, -16.5, 11, 11, { round: true, mode: 4, k: 0.55, px: 512 });
  blot(R.g, tx, tz + 3, 8, '20,10,30', 0.6, R);
  // radial cracks from the blast
  const g = R.g; g.strokeStyle = 'rgba(170,120,255,.22)'; g.lineWidth = 0.07;
  for (let i = 0; i < 14; i++) { let a = (i / 14) * PI - 0.1 + R.rnd(0, 0.2), x = tx + Math.cos(a) * 2.2, z = tz + Math.sin(a) * 2.2; g.beginPath(); g.moveTo(x, z); for (let j = 0; j < 8; j++) { a += R.rnd(-0.7, 0.7); x += Math.cos(a) * 0.7; z += Math.sin(a) * 0.7; g.lineTo(x, z); } g.stroke(); }
  R.tall(tx, tz, () => R.round(tx, tz, 2.2, () => greatTank(R), { solid: false, age: 0 }), true);
  R.A.rect(tx, -25.3, 3.1, 0.7);
  R.glow(tx, 2.6, tz - 0.5, L.violet, 4.5, 0.22, 0.06); R.glow(tx, 1.3, tz + 0.5, L.pink, 2.2, 0.2, 0.1);
  R.light(tx, tz + 2.5, L.violet, 2.2, 15); R.light(tx, tz + 1, L.pink, 1.2, 6);
  R.fx(3, 28, tx, 1.2, tz, [0xc090ff, 0xff90e0, 0x80f0ff], 0.1, { a: 4, b: 1.8, k: 2 });
  R.fx(6, 8, tx, 0.5, tz + 4, 0x9060ff, 3.2, { k: 0.14, spread: [5, 0, 3] });
  // spill and shrapnel fanning toward the room, kept flat around the key
  K.lit(L.violet, 0.32, F.liquid); K.patch(tx - 1.6, 0.03, tz + 3.2, 1.8, 1.3, 14, 0.3, 1, 0.4); K.patch(tx + 2.2, 0.03, tz + 3.0, 1.3, 1.0, 12, 0.3, 1, 0.4); K.patch(tx + 0.6, 0.03, tz + 5.6, 1.2, 0.7, 12, 0.3, 0.8, 0.3);
  for (let i = 0; i < cnt(90); i++) {
    const a = R.rnd(0.15, PI - 0.15), d = 2.4 + Math.pow(R.R(), 1.5) * 8, x = tx + Math.cos(a) * d, z = tz + Math.sin(a) * d;
    if (Math.hypot(x - kx, z - kz) < 1.1) continue;
    const s = R.rnd(0.08, 0.35) * (1.3 - d / 12), t = R.R() * 6;
    K.s(K.vary(0xb8a8f0, 0.15), 'plain', i % 4 ? F.gloss : F.soft); if (i % 4 === 0) K.c = mul(0x9070e0, 0.6);
    K.face([[x + Math.cos(t) * s, 0.05, z + Math.sin(t) * s], [x + Math.cos(t + 2) * s, 0.05, z + Math.sin(t + 2) * s], [x + Math.cos(t + 3.5) * s * 0.7, 0.09, z + Math.sin(t + 3.5) * s * 0.7]], [0.3, 1, 0.2]);
  }
  // marker under the key until it is taken
  K.lit(0xffc860, 0.8, F.key);
  for (let i = 0; i < 16; i++) K.lathe(kx, 0.045, kz, [[1.0, 0], [0.9, 0]], 3, { a0: (i / 16) * TAU, arc: TAU / 24 });
  R.fx(3, 10, kx, 0.1, kz, 0xffd080, 0.07, { a: 2, b: 0.8, k: 1.8, grp: 5 });

  // flanking apparatus
  tankAt(R, 14.2, -24.4, L.teal, 'full', 2, 0.9, 2.6); tankAt(R, 16.4, -25, L.violet, 'broken', 0, 0.6, 2);
  R.against('e', -17.5, 4, 1.0, () => E.console_(R, 4, L.violet, 5, { dead: 1 }), low);
  boardW(R, 'e', -17.5, 'holo1', PAINT.holo(1), 3.6, 3.6, 2.0, { lit: true, light: L.violet, px: 384 });
  boardW(R, 'w', -22.3, 'holo0', PAINT.holo(0), 3.0, 3.2, 1.9, { lit: true, light: L.teal, px: 384 });
  R.against('w', -13, 3.4, 1.0, () => E.console_(R, 3.4, L.teal, 1, { dead: 2 }), low);
  R.against('s', 17, 1.8, 0.9, () => E.mainframe(R, 1.8, 2.8, L.violet, 1));
  R.against('s', 23.5, 1.8, 0.9, () => E.mainframe(R, 1.8, 2.8, L.violet, 2));
  for (const [x, z] of [[14.5, -14.5], [26, -13]]) R.tall(x, z, () => R.round(x, z, 0.8, () => E.coil(R, 2.8, L.violet), { age: 0 }));
  for (const [x, z, s] of [[14.5, -14.5, -1], [26, -13, 1]]) E.cable(K, [[tx + s * 2.2, tz + 0.4], [tx + s * 4, tz + 2.5], [x - s * 0.5, (tz + z) / 2 + 1], [x + s * 0.6, z - 2.5], [x, z]], undefined, 0.07, L.violet);
  claws(R, 's', 20.2, 2.4); claws(R, 'e', -21.5, 2.6); claws(R, 'n', 23.6, 3.2);
  heap(R, 27, -11, 1); heap(R, 13.2, -11, 0.9);
  // debris hanging in the psychic residue
  for (let i = 0; i < cnt(12); i++) { const a = R.rnd(0, TAU), d = R.rnd(2.8, 4.5), x = tx + Math.cos(a) * d, z = Math.max(-25.5, tz + Math.abs(Math.sin(a)) * d * 0.6); K.s(0x8a78c0, 'plain', F.gloss); K.sway = 0.12; K.phase = R.R(); K.chunky(x, R.rnd(2.6, 4.5), z, 0.16, 0.22, 0.05); }
  K.sway = 0; K.phase = 0;
  lampW(R, 'w', -15, L.red, true);
  serviceLift(R);
}

// ---------------------------------------------------------------- store
function store(R, K) {
  const rk = (s, w, len, kind) => R.against(s, w, len, 0.8, () => E.rack(R, len, 3, kind));
  rk('n', 15.5, 4, 2); rk('n', 19.8, 3.6, 1); rk('e', 1.5, 3.4, 2); rk('w', 5.8, 3, 1); rk('s', 13.8, 2.6, 2);
  const stack = (x, z, ry) => R.put(x, z, ry, 2.6, 1.3, () => { K.push(-0.65, 0, 0); E.crate(K, 1.2); K.pop(); K.push(0.7, 0, 0.05, 0.1); E.crate(K, 1.1, 1.2, 0x5a5070); K.pop(); K.push(-0.4, 1.2, 0, -0.2); E.crate(K, 0.9); K.pop(); });
  stack(22.5, 0.2, 1.4); stack(15.5, -2.6, 0.15); stack(22.4, 7.2, 0);
  for (const [x, z, c] of [[12.7, -2.4, 0x5a4a8a], [12.8, -3.4, 0x3a6a68], [13.6, -5.2, 0x5a4a8a], [25.4, 7.4, 0x3a6a68]]) R.round(x, z, 0.45, () => E.drum(R, c, L.teal));
  R.put(21.5, 3.6, 0.7, 1.3, 0.9, () => { K.push(-0.6, 0.4, 0, 0, 0, -HP); E.drum(R, 0x3a6a68); K.pop(); });
  E.puddle(R, 20.4, 4.6, 1.4, 0x40e0a0, 0.35);
  for (const [x, z] of [[12.6, -4.4], [25.4, -0.9]]) R.round(x, z, 0.4, () => E.canister(R, x > 20 ? L.violet : L.teal));
  // pallet truck
  R.put(15, 5.5, 0.5, 1.2, 1.8, () => { K.s(0x8a7050, 'planks'); K.box(0, 0.12, 0, 1.2, 0.14, 1.4); K.push(0, 0.2, 0); E.crate(K, 0.9); K.pop(); K.s(L.warn, 'plain', F.metal); K.box(0, 0.4, -0.85, 0.7, 0.6, 0.3); K.rod([0, 0.6, -0.9], [0, 1.4, -1.2], 0.04, 0.04, 5); });
  signW(R, 'n', 17.6, 'STORAGE B', '#50d8a0', 3.65);
  lampW(R, 'e', 5.5, 0x50c0a0); lampW(R, 'w', -4, 0x50c0a0, true); lampW(R, 's', 22.5, L.teal);
  pipesW(R, 'e', 1, 13, 3.8);
  R.light(19, 1, 0x60a0b0, 0.6, 10);
}

// ---------------------------------------------------------------- office
function office(R, K) {
  R.rug('rugO', ART.rug('#3a4a5a', '#8aa0a8', '#b8c0c0', '#2a3040'), 18.5, 17.5, 5, 4, 0.55);
  R.against('n', 14, 2.4, 1.0, () => E.officeDesk(R, L.teal, 2), low);
  R.against('n', 22, 2.4, 1.0, () => E.officeDesk(R, 0x9080ff, 4), low);
  boardW(R, 'n', 14, 'oboard', PAINT.board, 2.8, 2.4, 1.5);
  boardW(R, 'n', 22, 'ophoto', PAINT.photo, 2.8, 1.8, 1.3, { tilt: 0.06 });
  R.against('e', 15, 3, 0.9, () => E.files(K, 4, 0x6a7a78));
  R.against('e', 19.5, 2.6, 1.1, () => P.sofa(K, 2.6, 0x4a5a6a), low);
  R.against('s', 18, 3, 0.65, () => P.shelf(K, 3, 2.6, { col: 0x5a4a44 }));
  R.put(14, 13.9, PI + 0.3, 0.6, 0.6, () => sci.officeChair(K, 0x4a5a70));
  R.put(21.4, 14.3, 1, 0.8, 0.8, () => P.tipped(K, () => sci.officeChair(K, 0x5a4a60)));
  // water cooler and a dead plant
  R.round(12.7, 21.2, 0.4, () => { K.s(0xb8bcc4, 'plain', F.gloss); K.box(0, 0.55, 0, 0.5, 1.1, 0.5, { b: 0.05 }); K.lit(0x4a90d0, 0.5, F.liquid); K.cyl(0, 1.1, 0, 0.22, 0.22, 0.5, 10); });
  R.round(23.2, 21.2, 0.45, () => { f.planter(K, 1.3, 0x7a6a60); for (let i = 0; i < 8; i++) f.blade(K, 0, 0.6, 0, i * 2.4, 0.9, 0.2, 1.0, 1.6, 0x7a6a40, 0); });
  R.round(14.5, 21.2, 0.5, () => { f.roundTable(K, 0.5, 0.8, 0x5a4a44); f.tableLamp(R, 0, 0.8, 0, 0xffd0a0, 0x5a6a7a, 1.2); });
  boardW(R, 'w', 20.3, 'ocal', PAINT.old(ART.calendar, 0.3), 2.4, 1, 1.3, { px: 160 });
  boardW(R, 'w', 13.6, 'odip', PAINT.old(ART.diploma, 0.3), 2.5, 1.3, 1, { px: 160 });
  P.pages(K, 18, 15.5, 2.5, 14); P.pages(K, 21, 18, 1.5, 8);
  lampW(R, 'e', 17.4, 0x90b0e0); lampW(R, 's', 21.5, 0x90b0e0, true);
  R.light(18, 17, 0x8090c0, 0.6, 9);
}

function scatter(R) {
  const K = R.K;
  for (const [id, [x0, z0, x1, z1]] of Object.entries(R.plan.rooms)) {
    for (let i = 0; i < 4; i++) blot(R.g, R.rnd(x0 + 2, x1 - 2), R.rnd(z0 + 2, z1 - 2), R.rnd(1.5, 3.5), '15,12,25', R.rnd(0.2, 0.45), R);
    for (const side of ['n', 's', 'w', 'e']) {
      const { out, toW, f: fr } = runs(R, id, side);
      for (const [a, b] of out) for (let l = a + 1; l < b - 1; l += R.rnd(2.5, 4.5)) {
        const [x, z] = toW(l, 0.5);
        if (R.A.blocked(x, z, 0.6)) continue;
        const k = R.R();
        if (k < 0.4) P.debris(K, x, z, 0.8, 6, [0x6a6e7c, 0x4a4e5a, 0x8a8e9a]);
        else if (k < 0.55) P.shards(K, x, z, 0.8, 8);
        else if (k < 0.7) { const wx = x - fr.nx * 0.5, wz = z - fr.nz * 0.5; R.tag([wx, wz, fr.nx * 2, fr.nz * 2]); R.at(wx, 0, wz, fr.ry, () => { E.vent(K, 0, 0.55, 1, 0.5); K.s(0x22242c); K.tube(sag([-1, 3.9, 0.15], [1, 3.9, 0.15], 0.9, 8), 0.04, 4); }); R.tag(); }
      }
    }
    R.fx(1, 14, (x0 + x1) / 2, 1.8, (z0 + z1) / 2, id === 'sanctum' || id === 'cells' ? 0xb090ff : 0x80d0e0, 0.04, { k: 1.2, spread: [(x1 - x0) / 2 - 1, 1.2, (z1 - z0) / 2 - 1] });
  }
  R.shaft(0, 18.5, 1.8, 0.8); R.shaft(18, 1, 1.6, 0.7);
}

function bedrock(R) {
  const O = R.O, n = Q < 0.6 ? 50 : 80, S = 64;
  O.s(0xffffff, 'stone'); O.us = 0.2;
  const hole = (x, z) => Math.abs(x) < 3.5 && z > 23 && z < 35;
  O.grid(n, n, (u, v) => { const x = (u - 0.5) * 2 * S, z = (v - 0.5) * 2 * S, d = Math.max(0, R.edge(x, z)); return [x, hole(x, z) ? -4 : -0.6 + smooth(3, 18, d) * fbm(x * 0.08, z * 0.08, 3) * 5, z]; }, {
    flip: true, su: S * 2, sv: S * 2,
    col: (u, v) => { const x = (u - 0.5) * 2 * S, z = (v - 0.5) * 2 * S, d = Math.max(0, R.edge(x, z)); return mul(mix(0x3a3c50, 0x4a3a60, fbm(x * 0.1, z * 0.1, 2)), 0.8 * (1 - smooth(3, 22, d)) + 0.03); },
  });
  for (let i = 0, m = cnt(70); i < m; i++) {
    const x = R.rnd(-38, 38), z = R.rnd(-36, 34), d = R.edge(x, z);
    if (d < 3 || d > 11 || hole(x, z)) continue;
    if (R.R() < 0.25) { const c = R.pick([L.violet, L.teal]); for (let j = 0; j < 3; j++) { O.lit(c, 0.35, F.soft); O.push(x + j * 0.3, -0.6, z, j * 2, 0.3); O.lathe(0, 0, 0, [[0.2, 0, 0.5], [0.2, 0.6 + j * 0.3], [0, 1 + j * 0.4, 1.5]], 5, { crease: 2 }); O.pop(); } R.motes.add(0, [x, 0.3, z], c, 1.6, { k: 0.15 }); }
    else { O.s(0x34364a, 'stone'); O.chunky(x, -0.4, z, R.rnd(0.6, 1.4), R.rnd(0.4, 1), R.rnd(0.6, 1.2)); }
  }
}
