import { stoneWall } from '../../../../../hd/town/parts.js';
import { C, F, f, PI, HP, TAU, mix, curve, slab, cushion, petBed, bowl, temari, bone, duck, plush, daruma, yunomi, kyusu, dango, tetsubin, bonsai, chrysanthemums, crane, andon } from './props.js';
import { PAINT } from './art.js';

// The five pieces of furniture fixed by the layout. Each is built in its own frame facing +Z; w and d are full sizes.

const BOOKS = [0x8a5a6a, 0x5a6a8a, 0x7a8a5a, 0xc8a060, 0x9a6a4a, 0x6a5a80, 0xd8c8a8, 0xa85a48];

/** Raised irori hearth with a hanging kettle, a timber hood and firewood bays. */
export function hearth(R, w, d, back) {
  const { K, H } = R, top = 0.42, cw = 2.0;
  // stone plinth
  K.mat(0x8a8078, 'stone'); K.box(0, 0.16, 0, cw, 0.32, d, { b: 0.02 });
  K.push(0, 0, d / 2 - 0.02); stoneWall(K, -cw / 2, cw / 2, 0, 0.32, { row: 0.16, cols: [0xa89c90, 0x9a9088, 0xb4a898], d: 0.04 }); K.pop();
  // timber frame around the ash bed
  K.mat(C.woodD, 'wood', F.floor);
  const t = 0.16;
  for (const s of [-1, 1]) { K.box(0, top - 0.06, s * (d / 2 - t / 2), cw + 0.06, 0.14, t, { b: 0.025 }); K.box(s * (cw / 2 - t / 2), top - 0.06, 0, t, 0.14, d - t * 2, { b: 0.025 }); }
  K.mat(0xb8aca0, 'soil'); K.box(0, top - 0.08, 0, cw - t * 2, 0.06, d - t * 2, { b: 0 });
  const fy = top - 0.05;
  K.mat(0xb83a0c, 'plain', F.glow); K.ball(0, fy + 0.03, 0.05, 0.36, 0.05, 0.24, 10, 5);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.3; K.mat(0x4a3028, 'wood'); K.rod([Math.cos(a) * 0.42, fy + 0.06, 0.05 + Math.sin(a) * 0.28], [Math.cos(a) * 0.08, fy + 0.16, 0.05 + Math.sin(a) * 0.06], 0.05, 0.04, 6, { bottom: true }); }
  R.mover(0, fy + 0.08, 0.05, (k) => {
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4, r = i ? 0.15 : 0, h = i ? 0.26 + (i % 3) * 0.07 : 0.46, x = Math.cos(a) * r, z = Math.sin(a) * r * 0.7;
      k.mat(i % 2 ? 0xc8480c : 0xd86a14, 'plain', F.glow); k.lathe(x, 0, z, [[0.05, 0, 1.2], [0.085, h * 0.3, 1.1], [0.045, h * 0.65, 0.8], [0, h, 0.5]], 8);
      if (i % 2 === 0) { k.mat(0xe8a040, 'plain', F.glow); k.lathe(x, 0.02, z + 0.05, [[0.03, 0], [0.05, h * 0.2], [0, h * 0.6, 0.7]], 6); }
    }
  }, (m, tt) => { m.scale.set(1 + Math.sin(tt * 9) * 0.05, 1 + Math.sin(tt * 11) * 0.1 + Math.sin(tt * 6.3) * 0.08, 1); m.rotation.z = Math.sin(tt * 5) * 0.05; });
  R.glow(0, fy + 0.4, 0.2, 0xff8a30, 1.5, 0.45, 0.12);
  R.many(7, 12, 0, fy + 0.2, 0.05, 0xffa040, 0.022, { a: 1.3, b: 0.6, k: 3 });
  const fl = R.lamp(0, 1.2, 0.9, 0xff9040, 5.5, 1);
  R.anim((dt, tt) => { const k = 1.0 + 0.1 * Math.sin(tt * 8.1) + 0.07 * Math.sin(tt * 13.7) + 0.05 * Math.sin(tt * 3.1); fl.set(k * 1.3, k * 0.58, k * 0.18); });

  // soot-darkened back wall between two posts
  const bz = -d / 2 - back;
  K.mat(0x9a7a64, 'plaster'); K.grid(4, 6, (u, v) => [(u - 0.5) * w, v * H, bz + 0.16, 0.55 + 0.45 * Math.min(1, Math.abs(u - 0.5) * 2 + (1 - v) * 0.2)]);
  K.mat(C.beam, 'wood');
  for (const s of [-1, 1]) K.box(s * (w / 2 - 0.1), H / 2, bz + 0.2, 0.22, H, 0.22, { b: 0.03 });
  // hood
  const hy = 2.75, hz = bz + 0.2;
  K.mat(C.woodD, 'wood');
  K.box(0, hy, hz + 0.65, 2.7, 0.2, 1.3, { b: 0.03 });
  K.mat(C.wood, 'planks');
  const P4 = (y, a, b) => [[-a, y, hz], [a, y, hz], [a, y, hz + b], [-a, y, hz + b]];
  const lo = P4(hy + 0.1, 1.25, 1.2), hi = P4(hy + 0.9, 0.5, 0.55);
  K.face([lo[3], lo[2], hi[2], hi[3]], [0, 0.6, 0.8]); K.face([lo[2], lo[1], hi[1], hi[2]], [0.7, 0.7, 0]); K.face([lo[0], lo[3], hi[3], hi[0]], [-0.7, 0.7, 0]);
  K.mat(C.woodD, 'wood'); K.box(0, (hy + 0.9 + H) / 2, hz + 0.27, 1.0, H - hy - 0.9, 0.55, { b: 0.02 });
  // things resting on the hood ledge
  K.mat(C.wood, 'wood'); K.box(0, hy + 0.12, hz + 1.3, 2.8, 0.05, 0.2, { b: 0.01 });
  f.jar(K, -1.15, hy + 0.14, hz + 1.3, 0.8, C.celadon); daruma(K, 1.15, hy + 0.14, hz + 1.3, 0.8);
  // drying persimmons
  for (const s of [-1, 1]) for (let j = 0; j < 2; j++) {
    const x = s * (1.0 + j * 0.22), n = 4 - j;
    K.mat(0xd8c8a0, 'rope'); K.rod([x, hy - 0.1, hz + 1.2], [x, hy - 0.15 - n * 0.15, hz + 1.2], 0.006, 0.006, 3);
    K.mat(0xd8702a, 'plain', F.gloss); for (let i = 0; i < n; i++) K.ball(x, hy - 0.25 - i * 0.15, hz + 1.2, 0.05, 0.06, 0.05, 8, 6);
  }
  // pothook with its carved fish, and the kettle
  const ky = fy + 0.55;
  K.mat(0xb89a60, 'plain', F.gloss); K.rod([0, hy, 0.05], [0, 1.75, 0.05], 0.03, 0.03, 8);
  K.mat(C.iron, 'plain', F.metal); K.rod([0, 1.8, 0.05], [0, ky + 0.42, 0.05], 0.012, 0.012, 4);
  K.mat(C.wood, 'wood');
  K.push(0, 1.85, 0.08, 0, 0, 0.12);
  K.ball(0, 0, 0, 0.32, 0.11, 0.05, 14, 8);
  K.extrude([[-0.26, 0], [-0.46, 0.13], [-0.42, 0], [-0.46, -0.13]], -0.02, 0.02, { b: 0.005 });
  K.mat(0x2a2028, 'plain'); K.ball(0.2, 0.03, 0.045, 0.02, 0.02, 0.01, 6, 4);
  K.pop();
  tetsubin(K, 0, ky, 0.05, 1.05);
  R.many(1, 10, 0.3, ky + 0.3, -0.08, 0xfff4e8, 0.14, { a: 0.9 });

  // side bays: firewood on the left, a crock and tea things on the right
  const bw = (w - cw) / 2;
  for (const s of [-1, 1]) {
    const x = s * (cw / 2 + bw / 2);
    K.mat(C.wood, 'wood'); K.box(x, 0.78, -0.05, bw, 0.07, d - 0.1, { b: 0.02 }); K.box(x + s * (bw / 2 - 0.04), 0.38, -0.05, 0.07, 0.76, d - 0.14, { b: 0.015 });
    K.box(x, 0.04, -0.05, bw, 0.06, d - 0.14, { b: 0.01 });
  }
  for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - (r === 2 ? 1 : 0); i++) {
    const x = -cw / 2 - bw / 2 - 0.24 + i * 0.155 + (r % 2) * 0.05, y = 0.15 + r * 0.15;
    K.mat(K.vary(0x7a5440, 0.15), 'wood'); K.rod([x, y, -0.4], [x, y, 0.38], 0.075, 0.075, 7, { b: 0 });
    K.mat(0xd8b088, 'plain'); K.rod([x, y, 0.38], [x, y, 0.39], 0.06, 0.06, 7, { b: 0 });
  }
  const rx = cw / 2 + bw / 2;
  K.mat(0x6a4a3a, 'clay', F.gloss); K.lathe(rx, 0.07, 0.05, [[0.16, 0], [0.26, 0.2], [0.27, 0.38], [0.2, 0.55], [0.21, 0.6], [0, 0.6]], 16);
  K.mat(C.woodL, 'wood'); K.cyl(rx, 0.67, 0.05, 0.23, 0.23, 0.04, 16);
  f.jar(K, rx - 0.15, 0.815, -0.15, 1.1, 0x6a7a9a); f.jar(K, rx + 0.15, 0.815, -0.2, 0.9, 0xc8a070);
  for (let i = 0; i < 3; i++) { K.mat(i % 2 ? C.cream : C.indigo, 'plain', F.gloss); K.lathe(rx, 0.815 + i * 0.05, 0.22, [[0.06, 0], [0.13, 0.08], [0.12, 0.085], [0, 0.03]], 12); }
  f.wicker(K, -rx, 0.815, 0, 0.26, 0.2, [0xe88a30, 0xf0a040, 0xe07a30]);
  // tongs
  K.mat(C.brass, 'plain', F.metal); for (const o of [0, 0.05]) K.rod([0.7 + o, fy, 0.2], [0.82 + o, fy + 0.4, 0.3], 0.008, 0.008, 4);
}

/** Low tea table. */
export function table(R, w, d) {
  const { K } = R, h = 0.46;
  K.mat(0x8a4e34, 'wood', F.gloss); slab(K, 0, h - 0.08, 0, w, d, 0.08, 0.3, 0.03);
  K.mat(0x6a3a2a, 'wood'); slab(K, 0, h - 0.17, 0, w - 0.3, d - 0.3, 0.1, 0.2, 0.01);
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    const x = a * (w / 2 - 0.35), z = b * (d / 2 - 0.3);
    K.sweep(curve([[x, h - 0.12, z], [x + a * 0.1, h * 0.55, z + b * 0.06], [x + a * 0.04, 0.08, z + b * 0.02], [x + a * 0.1, 0.03, z + b * 0.06]], 8), [[-0.06, -0.06], [0.06, -0.06], [0.06, 0.06], [-0.06, 0.06]], { up: [0, 0, 1] });
  }
  // indigo runner
  R.cloth('runner', PAINT.waves(), 2.6, 16, 2, (u, v) => {
    const s = (u - 0.5) * (w + 0.4), e = Math.max(0, Math.abs(s) - w / 2 - 0.005);
    return [Math.sign(s) * (Math.min(Math.abs(s), w / 2 + 0.005) + e * 0.1), h + 0.006 - e, (0.5 - v) * 0.6];
  }, { px: 384 });
  // tray with tea
  K.mat(0x3a2a2a, 'wood', F.gloss); slab(K, -0.35, h + 0.006, 0, 0.75, 0.5, 0.025, 0.08, 0.008);
  K.mat(0xa83a30, 'plain', F.gloss); slab(K, -0.35, h + 0.03, 0, 0.68, 0.43, 0.005, 0.06, 0);
  kyusu(K, -0.45, h + 0.035, -0.05, 0x8a5040, 0.3);
  R.many(1, 7, -0.22, h + 0.24, -0.12, 0xffffff, 0.09, { a: 0.5 });
  yunomi(K, -0.15, h + 0.035, 0.1);
  for (const [x, z, c] of [[0.55, 0.55, C.celadon], [-0.6, 0.58, 0xc8b8d8], [0.3, -0.58, C.celadon], [-0.5, -0.58, 0xd8b890]]) yunomi(K, x, h, z, c);
  R.many(1, 4, 0.55, h + 0.12, 0.55, 0xffffff, 0.06, { a: 0.35 });
  // sweets
  K.mat(0xe8e0d0, 'plain', F.gloss); slab(K, 0.45, h + 0.006, 0, 0.5, 0.32, 0.02, 0.05, 0.005);
  dango(K, 0.45, h + 0.02, -0.07, 0.1); dango(K, 0.45, h + 0.02, 0.07, -0.05);
  // mandarins
  K.mat(0xc89a58, 'rope'); K.lathe(0.85, h, -0.5, [[0.1, 0], [0.2, 0.07], [0.19, 0.08], [0, 0.03]], 14);
  for (let i = 0; i < 4; i++) { K.mat(0xf0902a, 'plain'); K.ball(0.85 + Math.cos(i * 2.1) * (i ? 0.08 : 0), h + 0.1 + (i ? 0 : 0.08), -0.5 + Math.sin(i * 2.1) * (i ? 0.08 : 0), 0.065, 0.055, 0.065, 10, 7); }
  // a single camellia
  f.vase(K, -0.95, h, -0.5, 0.8, 0x5a6a9a);
  f.blade(K, -0.95, h + 0.26, -0.5, 0.5, 0.18, 0.09, 0.8, 0.5); f.blade(K, -0.95, h + 0.26, -0.5, 3, 0.16, 0.08, 0.8, 0.5);
  K.mat(0x4f7a48, 'plain'); K.rod([-0.95, h + 0.25, -0.5], [-0.93, h + 0.42, -0.48], 0.01, 0.01, 4);
  for (let i = 0; i < 2; i++) { K.mat(i ? 0xe86a78 : 0xd84a5a, 'plain'); K.ball(-0.93, h + 0.43 + i * 0.02, -0.48, 0.08 - i * 0.03, 0.04, 0.08 - i * 0.03, 10, 6); }
  K.mat(0xf6d060, 'plain'); K.ball(-0.93, h + 0.48, -0.48, 0.02, 0.02, 0.02, 6, 4);
  crane(K, 0.0, h + 0.04, 0.6, 0xe8a0b0, 0.6, 0.8);
}

/** Bookshelf whose lower half steps forward into a reading ledge for the journal. */
export function shelf(R, w, d) {
  const { K } = R, ledge = 0.95, ud = 0.42, uz = -d / 2 + ud / 2 + 0.02;
  // lower chest
  K.push(0, 0, 0.02);
  f.cabinet(K, w - 0.06, ledge, d - 0.12, C.wood, { n: 4, rows: 2, knob: C.iron, top: C.woodD });
  K.pop();
  // upper shelves
  K.push(0, ledge, uz);
  f.bookshelf(K, w - 0.1, 1.75, ud, C.wood, { base: 0.06, rows: 3, bays: 2, pal: BOOKS, fill: (K, x0, x1, y, rh, r, i) => {
    const m = (x0 + x1) / 2;
    if (r === 0 && i === 1) { // scrolls and a keepsake
      for (let j = 0; j < 5; j++) f.scroll(K, x0 + 0.12 + (j % 3) * 0.1 + (j > 2 ? 0.05 : 0), y + (j > 2 ? 0.08 : 0), 0.02, 0.34, HP);
      f.pokeball(K, x1 - 0.45, y, 0.03, 0.1, 0xc86a5a, -0.3); f.pokeball(K, x1 - 0.2, y, 0.03, 0.1, 0x6a88c0, -0.5); return true;
    }
    if (r === 1 && i === 0) { f.bookRow(K, x0, m, y, 0.02, rh - 0.12, 0.28, BOOKS); plush(K, x1 - 0.25, y, 0.03, 1, 0.3, 0.85); return true; }
    if (r === 2 && i === 1) { f.bookRow(K, m - 0.1, x1, y, 0.02, rh - 0.12, 0.28, BOOKS); f.vase(K, x0 + 0.18, y, 0.02, 1.05, C.celadon); return true; }
    if (r === 2 && i === 0) { for (let j = 0; j < 3; j++) f.jar(K, x0 + 0.15 + j * 0.26, y, 0.02, 1.1 - j * 0.12, [0x8a6aa8, 0xd8c8a8, 0x6a8a7a][j]); f.bookStack(K, x1 - 0.2, y, 0.02, 3, BOOKS, 0.9); return true; }
  } });
  bonsai(K, -0.6, 1.85, 0, 1.1);
  f.smallPlant(K, 0.8, 1.85, 0, 0.7, null, 0xc87a5a); f.vine(K, 0.85, 1.9, ud / 2, 0.8);
  K.pop();

  // the journal on a sloped stand
  const jz = 0.2;
  K.mat(C.woodD, 'wood'); K.box(0, ledge + 0.06, jz - 0.12, 0.5, 0.12, 0.1, { b: 0.01 });
  R.at(0, ledge + 0.1, jz, 0, () => {
    K.mat(C.woodD, 'wood'); K.box(0, -0.01, 0, 0.78, 0.03, 0.52, { b: 0.01 }); K.box(0, 0.02, 0.26, 0.78, 0.05, 0.03, { b: 0.005 });
    K.mat(0x6a3a5a, 'cloth'); K.box(0, 0.015, 0, 0.72, 0.02, 0.48, { b: 0.005 });
    K.mat(0xf0e4c8, 'plain'); K.box(0, 0.035, 0, 0.68, 0.025, 0.44, { b: 0.005 });
    R.cloth('journal', PAINT.journal, 1.5, 10, 1, (u, v) => [(u - 0.5) * 0.66, 0.05 + Math.sin(Math.abs(u - 0.5) * 2 * PI * 0.8) * 0.025, (0.5 - v) * 0.43], { px: 256 });
    K.mat(0xd8a040, 'cloth'); K.box(0.03, 0.06, 0.12, 0.025, 0.005, 0.42, { b: 0 });
  }, 0.32);
  R.many(4, 5, 0, ledge + 0.2, jz, 0xffe0a0, 0.035, { a: 0.5, b: 0.3, k: 1.6 });
  // reading lamp, ink stone and brush
  andon(R, 0.85, ledge, 0.18, 0.5, 0.26, 0.75, 3.2);
  K.mat(0x2e2c36, 'plain', F.gloss); K.box(-0.7, ledge + 0.02, 0.22, 0.18, 0.04, 0.26, { b: 0.01 });
  K.mat(0xb89a60, 'wood'); K.rod([-0.55, ledge + 0.015, 0.35], [-0.52, ledge + 0.015, 0.1], 0.01, 0.01, 5);
  f.bookStack(K, -1.0, ledge, 0.2, 3, BOOKS, 0.85);
}

/** Sleeping corner: a raised platform with futons, a bunk nook and round beds. */
export function beds(R, w, d) {
  const { K } = R, y = 0.22;
  K.mat(C.wood, 'wood'); K.box(0, y / 2 - 0.02, 0, w, y - 0.04, d, { b: 0.03, ao: 0.2 });
  K.mat(C.woodL, 'planks'); K.box(0, y - 0.02, 0, w - 0.1, 0.05, d - 0.1, { b: 0.01 });
  K.mat(C.woodD, 'wood'); for (const s of [-1, 1]) { K.box(0, y - 0.02, s * (d / 2 - 0.05), w + 0.02, 0.07, 0.1, { b: 0.02 }); K.box(s * (w / 2 - 0.05), y - 0.02, 0, 0.1, 0.07, d, { b: 0.02 }); }

  // bunk nook along the back
  const bz = -d / 2 + 0.65, bw = w - 0.2, bd = 1.15, up = 1.25, roof = 2.45;
  K.mat(C.wood, 'wood');
  for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(a * (bw / 2 - 0.06), (y + roof) / 2, bz + b * (bd / 2 - 0.06), 0.12, roof - y, 0.12, { b: 0.02 });
  K.box(0, (y + roof) / 2, bz, 0.1, roof - y, bd - 0.1, { b: 0.02 });
  K.box(0, up, bz, bw, 0.1, bd, { b: 0.02 });
  K.mat(C.woodL, 'planks'); K.box(0, (y + roof) / 2, bz - bd / 2 + 0.04, bw, roof - y, 0.05, { b: 0 });
  K.mat(C.woodD, 'wood');
  for (const s of [-1, 1]) K.box(0, roof, bz + s * (bd / 2 - 0.06), bw + 0.1, 0.12, 0.14, { b: 0.02 });
  for (let i = 0; i <= 8; i++) K.box(-bw / 2 + (i * bw) / 8, roof + 0.09, bz, 0.07, 0.07, bd + 0.3, { b: 0.01 });
  // guard rails with an opening per bunk
  K.mat(C.wood, 'wood');
  for (const s of [-1, 1]) {
    const cx = s * bw / 4;
    K.box(cx - s * 0.35, up + 0.3, bz + bd / 2 - 0.06, 0.9, 0.06, 0.06, { b: 0.01 });
    for (let i = 0; i < 5; i++) K.box(cx - s * 0.35 - 0.4 + i * 0.2, up + 0.17, bz + bd / 2 - 0.06, 0.04, 0.26, 0.04, { b: 0 });
  }
  // little ladder
  K.mat(C.woodL, 'wood');
  for (const s of [-1, 1]) K.beam([-1.35 + s * 0.2, y, bz + bd / 2 + 0.35], [-1.35 + s * 0.2, up + 0.1, bz + bd / 2], 0.05, 0.05, { b: 0 });
  for (let i = 1; i < 4; i++) { const t = i / 4; K.box(-1.35, y + (up + 0.1 - y) * t, bz + bd / 2 + 0.35 * (1 - t), 0.4, 0.04, 0.1, { b: 0.01 }); }

  const futon = (x, yy, z, fw, fd, key, cols, ry = 0) => R.at(x, yy, z, ry, () => {
    cushion(K, 0, 0.07, 0, fw, 0.14, fd, C.cream, 0.2);
    cushion(K, -fw / 2 + 0.25, 0.19, 0, 0.32, 0.14, 0.55, 0xfff8ec, 0.8);
    cushion(K, 0.18, 0.16, 0, fw - 0.45, 0.1, fd - 0.04, cols[0], 0.3);
    R.cloth(key, PAINT.quilt(cols), 1.3, 8, 6, (u, v) => { const a = u * 2 - 1, b = v * 2 - 1, e = Math.max(Math.abs(a), Math.abs(b)); return [0.18 + a * (fw - 0.42) / 2, 0.225 - Math.max(0, e - 0.75) * 0.35 + Math.sin(u * 9 + v * 5) * 0.008, -b * (fd - 0.02) / 2]; }, { px: 192 });
  });
  const Q1 = ['#d88a8a', '#f0c8a0', '#a88ac0'], Q2 = ['#7aa0c8', '#c8dcc0', '#e8c070'], Q3 = ['#8aa878', '#f0dca0', '#d89a6a'];
  futon(-bw / 4, y, bz + 0.03, 1.5, 0.95, 'q1', Q1);
  futon(bw / 4, y, bz + 0.03, 1.5, 0.95, 'q2', Q2, PI);
  futon(-bw / 4, up + 0.05, bz + 0.03, 1.5, 0.95, 'q3', Q3);
  futon(bw / 4, up + 0.05, bz + 0.03, 1.5, 0.95, 'q1', Q1, PI);
  plush(K, -0.5, y + 0.2, bz + 0.1, 0, -0.3, 0.9); plush(K, 0.6, up + 0.26, bz + 0.1, 2, 0.3, 0.9); plush(K, -0.6, up + 0.26, bz, 1, 0.2, 0.85);
  // gathered curtains and name tags
  for (const s of [-1, 1]) {
    R.cloth('cur' + s, PAINT.waves(s < 0 ? '#b86a6a' : '#5a6a9a', '#f4e8d8'), 0.4, 8, 8, (u, v) => [s * (bw / 2 - 0.12) - s * u * (0.45 - 0.25 * Math.sin(v * PI)), roof - 0.06 - v * 1.1, bz + bd / 2 + 0.02 + Math.sin(u * 18) * 0.03], { px: 128 });
  }
  f.stringLights(R, [-bw / 2 + 0.1, roof - 0.08, bz + bd / 2 + 0.05], [bw / 2 - 0.1, roof - 0.08, bz + bd / 2 + 0.05], 0.22, 12, [0xffc070, 0xffa890, 0xffe0a0]);
  R.lamp(0, 1.9, bz + 1.3, 0xffb070, 4.2, 0.7);

  // front half: round beds and a floor futon
  const fz = 0.75;
  petBed(K, 1.0, y, fz + 0.25, 0.62, C.ochre, C.cream, -0.5);
  duck(K, 1.05, y + 0.15, fz + 0.25, -0.6, 1.3);
  petBed(K, -0.15, y, fz + 0.45, 0.48, C.plum, 0xf0e4f4, 0.2);
  bone(K, -0.15, y + 0.16, fz + 0.45, 0.5, 0.9);
  petBed(K, 0.25, y, fz - 0.55 + 0.05, 0.42, C.sage, C.cream, 0.4);
  // folded blankets
  [C.rose, C.cream, 0x7aa0c8, C.ochre].forEach((c, i) => { K.push(-1.2, y + 0.07 + i * 0.13, fz + 0.55, i * 0.12); cushion(K, 0, 0, 0, 0.75 - i * 0.04, 0.14, 0.6 - i * 0.03, c, 0.3); K.pop(); });
  // toy basket
  f.wicker(K, 1.35, y, -0.2 + 0.0, 0.3, 0.32);
  temari(K, 1.3, y + 0.22, -0.2, 0.14); f.pokeball(K, 1.45, y + 0.25, -0.1, 0.1, 0xe2453a, -0.5);
  K.mat(0x6aa878, 'cloth', F.velvet); K.rod([1.25, y + 0.2, -0.3], [1.15, y + 0.6, -0.35], 0.05, 0.05, 8);
}

/** Tansu chest holding the volunteers' supplies. */
export function cabinet(R, w, d) {
  const { K } = R, h = 1.15, dd = d - 0.12, col = 0xa86a40;
  K.mat(C.woodD, 'wood'); K.box(0, 0.05, 0, w - 0.1, 0.1, dd - 0.08, { b: 0.01 });
  K.mat(col, 'wood'); K.box(0, 0.1 + (h - 0.16) / 2, 0, w, h - 0.16, dd, { b: 0.02, ao: 0.15 });
  K.mat(C.woodD, 'wood', F.floor); K.box(0, h - 0.03, 0.01, w + 0.06, 0.07, dd + 0.08, { b: 0.02 });
  const fz = dd / 2;
  const drawer = (x, y, dw, dh) => {
    K.mat(K.vary(mix(col, 0xffffff, 0.08), 0.05), 'wood'); K.box(x, y, fz + 0.01, dw - 0.05, dh - 0.05, 0.04, { b: 0.012, skip: 'z' });
    K.mat(C.iron, 'plain', F.metal);
    for (const o of dw > 1 ? [-dw / 4, dw / 4] : [0]) { K.rod([x + o, y + 0.02, fz + 0.03], [x + o, y + 0.02, fz + 0.04], 0.06, 0.06, 10, { b: 0 }); K.push(x + o, y, fz + 0.055, 0, 0, PI); K.torus(0, 0, 0, 0.06, 0.012, 8, 4, PI); K.pop(); }
    for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(x + a * (dw / 2 - 0.07), y + b * (dh / 2 - 0.07), fz + 0.033, 0.07, 0.07, 0.01, { b: 0 });
  };
  const L = -w / 2;
  drawer(L + 0.8, 0.27, 1.55, 0.32); drawer(L + 0.8, 0.59, 1.55, 0.32);
  for (let i = 0; i < 3; i++) drawer(L + 0.025 + 0.258 + i * 0.517, 0.91, 0.517, 0.32);
  // slatted sliding doors
  const sx = L + 1.6 + (w - 1.62) / 2, sw = w - 1.66;
  K.mat(C.woodD, 'wood'); K.box(sx, 0.59, fz + 0.005, sw, 0.94, 0.02, { b: 0 });
  for (const s of [-1, 1]) {
    const cx = sx + s * sw / 4;
    K.mat(0xe8d8b8, 'plain'); K.box(cx, 0.59, fz + 0.02 + s * 0.01, sw / 2 - 0.06, 0.86, 0.01, { b: 0 });
    K.mat(C.wood, 'wood'); for (let i = 0; i < 7; i++) K.box(cx - sw / 4 + 0.05 + (i * (sw / 2 - 0.1)) / 6, 0.59, fz + 0.035 + s * 0.01, 0.035, 0.9, 0.025, { b: 0 });
    for (const y of [0.15, 0.59, 1.03]) K.box(cx, y, fz + 0.035 + s * 0.01, sw / 2, 0.05, 0.03, { b: 0 });
  }
  // supplies on top
  // first-aid box
  K.push(-0.95, h, 0.05, 0.15);
  K.mat(0xf6f0e6, 'plain', F.gloss); K.box(0, 0.13, 0, 0.5, 0.26, 0.32, { b: 0.04 });
  K.mat(0xe86a7a, 'plain'); K.box(0, 0.13, 0.162, 0.16, 0.05, 0.01, { b: 0 }); K.box(0, 0.13, 0.162, 0.05, 0.16, 0.01, { b: 0 });
  K.mat(0xc8c0c8, 'plain'); K.torus(0, 0.26, 0, 0.08, 0.015, 8, 4, PI);
  K.pop();
  // potions and bandage rolls
  [0xb07ad8, 0x6ab0e8, 0xf0a0b0].forEach((c, i) => {
    const x = -0.5 + i * 0.16, z = 0.15 - (i % 2) * 0.12;
    K.mat(c, 'plain', F.gloss); K.lathe(x, h, z, [[0.05, 0], [0.06, 0.02], [0.06, 0.16], [0.03, 0.21], [0.03, 0.24]], 10);
    K.mat(0xf8f4ec, 'plain'); K.box(x, h + 0.27, z + 0.02, 0.05, 0.06, 0.1, { b: 0.01 });
  });
  for (let i = 0; i < 3; i++) { K.mat(0xfbf6ec, 'cloth'); K.rod([-0.45 + i * 0.13, h + 0.06, -0.25], [-0.45 + i * 0.13, h + 0.06, -0.13], 0.06, 0.06, 10, { bottom: true }); }
  // folded towels
  [0x9ac0d8, C.cream, 0xe8b0b0].forEach((c, i) => cushion(K, 0.25, h + 0.05 + i * 0.09, 0.1, 0.45, 0.1, 0.36, c, 0.3));
  // treat jars
  f.jar(K, 0.2, h, -0.25, 1.3, 0xd8a060); f.jar(K, 0.5, h, -0.25, 1.0, C.celadon);
  andon(R, 1.05, h, -0.1, 0.62, 0.3, 0.7, 3.6);
  bowl(K, 0.85, h, 0.25, C.rose, 'berry', 0.8);
}

/** Wall-hung memorial shelf. Built in a wall frame. */
export function memorial(R, x) {
  const { K } = R, y = 1.25, w = 1.7, d = 0.42;
  // recessed-looking alcove panel
  K.mat(0xc8b090, 'plaster'); K.box(x, 1.95, 0.03, w + 0.1, 1.9, 0.04, { b: 0 });
  K.mat(C.woodD, 'wood');
  for (const s of [-1, 1]) K.box(x + s * (w / 2 + 0.08), 1.95, 0.12, 0.1, 2.1, 0.24, { b: 0.015 });
  K.box(x, 3.0, 0.14, w + 0.36, 0.12, 0.3, { b: 0.02 });
  // valance
  R.cloth('valance', PAINT.waves('#6a5a8a', '#d8c8e8'), 6, 12, 2, (u, v) => [x + (u - 0.5) * w, 2.72 + v * 0.24 + (1 - v) * Math.abs(Math.sin(u * PI * 3)) * -0.06, 0.27], { px: 256 });
  // shelves
  K.mat(0x4a2e2a, 'wood', F.gloss);
  K.box(x, y, d / 2 + 0.04, w, 0.08, d, { b: 0.015 });
  K.box(x, y + 0.14, 0.17, w - 0.3, 0.2, 0.24, { b: 0.015 });
  K.mat(C.woodD, 'wood'); for (const s of [-1, 1]) K.beam([x + s * 0.6, y - 0.4, 0.05], [x + s * 0.6, y - 0.04, 0.36], 0.06, 0.06, { b: 0.01 });
  K.mat(0x8a78b0, 'cloth'); K.box(x, y + 0.045, 0.3, 0.7, 0.01, 0.34, { b: 0 }); K.box(x, y - 0.08, d + 0.045, 0.7, 0.25, 0.01, { b: 0 });
  // portraits
  const frame = (key, kind, tone, fx, fy, fz, s, ry) => R.at(fx, fy, fz, ry, () => {
    K.mat(0x3a2a2a, 'wood', F.gloss); K.box(0, s * 0.6, 0, s, s * 1.2, 0.04, { b: 0.01 });
    K.mat(C.brass, 'plain', F.metal); K.box(0, s * 0.6, 0.021, s * 0.86, s * 1.06, 0.005, { b: 0 });
    R.art(key, PAINT.portrait(kind, tone), 0, s * 0.6, 0.026, s * 0.8, s, { px: 192 });
    K.mat(0x2a2430, 'cloth'); for (const k of [-1, 1]) K.rbox(k * s * 0.4, s * 1.1, 0.03, s * 0.3, s * 0.08, 0.01, 0, 0, -k * 0.785, { b: 0 });
  }, -0.08);
  frame('mem1', 1, '#c8b0d8', x, y + 0.24, 0.2, 0.5, 0);
  frame('mem4', 4, '#e0c0b0', x - 0.5, y + 0.24, 0.22, 0.34, 0.2);
  frame('mem3', 3, '#b0c4d8', x + 0.5, y + 0.24, 0.22, 0.34, -0.2);
  // offerings
  const ty = y + 0.04;
  f.candle(R, x - 0.3, ty, 0.38, 0.14); f.candle(R, x + 0.3, ty, 0.38, 0.14);
  chrysanthemums(K, x - 0.68, ty, 0.3, 0.62); chrysanthemums(K, x + 0.68, ty, 0.3, 0.62, 0xd8d0e8);
  K.mat(0x6a8a80, 'plain', F.gloss); K.lathe(x, ty, 0.38, [[0.05, 0], [0.09, 0.05], [0.08, 0.09], [0, 0.08]], 12);
  K.mat(0x7a5a48, 'plain'); for (const o of [-0.015, 0.015]) K.rod([x + o, ty + 0.08, 0.38], [x + o * 2, ty + 0.24, 0.38], 0.005, 0.005, 3);
  K.mat(0xff7040, 'plain', F.glow); for (const o of [-0.03, 0.03]) K.ball(x + o, ty + 0.24, 0.38, 0.008, 0.008, 0.008, 4, 3);
  R.many(1, 8, x, ty + 0.26, 0.38, 0xe8e0f0, 0.07, { a: 0.9 });
  // an old ball and a folded crane left as keepsakes
  f.pokeball(K, x + 0.47, ty, 0.4, 0.055, 0xb87a70, -0.3);
  crane(K, x - 0.48, ty + 0.04, 0.4, 0xf4f0ff, 0.4, 0.7);
  // hanging string of cranes
  for (const s of [-1, 1]) {
    const cx = x + s * 0.72;
    K.mat(0xf0e8e0, 'plain'); K.rod([cx, 2.75, 0.3], [cx, 2.05, 0.3], 0.004, 0.004, 3);
    for (let i = 0; i < 5; i++) crane(K, cx, 2.62 - i * 0.13, 0.3, [0xf0a0b0, 0xf6d070, 0xa8c8f0, 0xc8a8e8, 0xa8d8b0][i], i * 1.3, 0.55);
  }
  R.lamp(x, 1.8, 0.9, 0xffc890, 2.8, 0.55);
}
