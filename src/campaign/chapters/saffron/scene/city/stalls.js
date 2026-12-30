import { sign } from '../../../../../hd/world/civic/common.js';
import { POSTS, FOUNTAIN } from '../../layout/city.js';
import { C, FX, CFX, HP, PI, LO, blk, soft, mul, BLOOMS, FESTIVE } from './util.js';
import { box, drum, sack, rocketCrate, rocketR, hangingBanner, balloons, shrub, blooms, awning, chochin } from './props.js';

// The shared 4 x 2 m posts: Rocket checkpoints and shuttered stalls under occupation,
// busy market stalls and flower stands once the city is free. Front faces +Z.

const KINDS = [
  ['flowers', 'FLOWERS', 0xe0607a, 'barricade'],
  ['sweets', 'SWEETS', 0x3a9a9a, 'dump'],
  ['flowers', 'BLOSSOMS', 0x8a6ac8, 'checkpoint'],
  ['balloons', 'TOYS', 0x4a80d0, 'barricade'],
  ['noodles', 'NOODLES', 0xc8402e, 'shut'],
  ['fruit', 'GOLDEN APPLES', 0xe8a020, 'dump'],
  ['bakery', 'BAKERY', 0x4a9a5a, 'shut'],
  ['pottery', 'POTTERY', 0x3a6ab0, 'shut'],
  ['dango', 'DANGO', 0xe07a9a, 'barricade'],
];

export function buildPosts(X) {
  POSTS.forEach(([x, z, ry], i) => {
    const [kind, name, col, held] = KINDS[i % KINDS.length];
    // posts on the south side of the plaza turn to face the fountain, on the same footprint
    if (ry === 0 && z > FOUNTAIN.z && z < 30) ry = PI;
    X.rect(x, z, 2, 1, ry);
    X.take(x, z, 3);
    X.free.at(x, z, ry, (K, L) => stall(K, L, kind, name, col, i));
    X.held.at(x, z, ry, (K, L) => HELD[held](K, L, i));
  });
}

// ---------------- freed ----------------
function goods(K, kind, i) {
  const y = 1.0;
  const pile = (x, z, col, r = 0.09) => {
    K.mat(C.woodLight, 'planks'); K.rbox(x, y + 0.08, z, 0.8, 0.14, 0.55, 0.25, 0, 0, { b: 0 });
    K.mat(col, 'plain', CFX.enamel);
    const n = LO ? 4 : 9;
    for (let k = 0; k < n; k++) { const a = (k % 3) - 1, b = Math.floor(k / 3) - 1; K.col(K.vary(col, 0.1)); K.ball(x + a * 0.22 + (LO ? K.rnd(-0.1, 0.1) : 0), y + 0.2 - b * 0.04, z + b * 0.15, r, r, r, 6, 4); }
    K.ball(x, y + 0.32, z, r, r, r, 6, 4);
  };
  if (kind === 'fruit') { pile(-1.3, 0.5, 0xf2c030); pile(-0.43, 0.5, 0xe8402e); pile(0.43, 0.5, 0xf08a20); pile(1.3, 0.5, 0x8ac040); pile(-0.9, -0.5, 0x8a4ab0, 0.07); }
  else if (kind === 'flowers') {
    for (let k = 0; k < 5; k++) {
      const x = -1.4 + k * 0.7;
      K.mat(0x9aa8b0, 'plain', FX.gloss); K.lathe(x, y, 0.5, [[0.16, 0], [0.22, 0.3]], 8);
      shrub(K, x, y + 0.42, 0.5, 0.26); blooms(K, x, y + 0.44, 0.5, 0.28, 0.24, 0.28, 9, BLOOMS[(k + i) % 4], 0.12);
    }
    for (let k = 0; k < 4; k++) { const x = -1.2 + k * 0.8; K.mat(C.terra, 'clay'); K.lathe(x, 1.5, -0.7, [[0.14, 0], [0.2, 0.25]], 8); shrub(K, x, 1.85, -0.7, 0.24); blooms(K, x, 1.87, -0.7, 0.26, 0.22, 0.26, 6, BLOOMS[(k + 1) % 4], 0.12); }
  } else if (kind === 'noodles' || kind === 'dango') {
    if (kind === 'noodles') {
      K.mat(0xb8bcc4, 'plain', FX.gloss); K.cyl(-1.0, y, 0.3, 0.38, 0.38, 0.55, 12); K.mat(0xe8a050); K.lathe(-1.0, y + 0.56, 0.3, [[0.33, 0], [0, 0]], 12);
      for (let k = 0; k < 4; k++) { const x = -0.1 + k * 0.45; K.mat(0xc8402e, 'plain', CFX.enamel); K.lathe(x, y, 0.55, [[0.08, 0], [0.18, 0.14], [0.16, 0.14]], 10); K.mat(0xf0d080); K.lathe(x, y + 0.12, 0.55, [[0.16, 0], [0, 0.03]], 10); }
      for (let k = 0; k < 3; k++) { K.mat(0xd8b880, 'thatch'); K.cyl(1.2, 1.5 + k * 0.16, -0.7, 0.28, 0.28, 0.15, 10); }
    } else {
      for (let k = 0; k < 3; k++) { K.mat(0x3a2a2a, 'plain', CFX.enamel); K.box(-1.1 + k * 1.1, y + 0.03, 0.5, 0.9, 0.05, 0.5, { b: 0 });
        for (let j = 0; j < (LO ? 2 : 4); j++) [0xf4a0b0, 0xfff8ec, 0x9ac870].forEach((c, m) => { K.mat(c, 'plain', CFX.enamel); K.ball(-1.4 + k * 1.1 + j * 0.2, y + 0.12, 0.36 + m * 0.14, 0.075, 0.075, 0.075, 6, 4); }); }
      for (let k = 0; k < 6; k++) { K.mat([0xf4a0b0, 0xfff8ec, 0x9ac870][k % 3]); K.box(-1.4 + k * 0.55, 1.62, -0.7, 0.4, 0.22, 0.3, { b: 0.02 }); }
    }
  } else if (kind === 'bakery') {
    for (let k = 0; k < 10; k++) { K.mat(K.vary(0xd89a50, 0.12)); K.ball(-1.4 + (k % 5) * 0.7, y + 0.1, 0.35 + Math.floor(k / 5) * 0.3, 0.24, 0.12, 0.13, 8, 4); }
    for (let k = 0; k < 6; k++) { K.mat(K.vary(0xc88840, 0.1)); K.ball(-1.4 + k * 0.55, 1.65, -0.7, 0.2, 0.16, 0.15, 8, 4); }
  } else if (kind === 'pottery') {
    for (let k = 0; k < 11; k++) {
      const top = k > 5, x = top ? -1.3 + (k - 6) * 0.65 : -1.4 + k * 0.56, h = 0.3 + ((k * 7) % 3) * 0.12;
      K.mat([0x3a6ab0, 0xe8e0d0, 0x5a9a8a, 0xc8703a][k % 4], 'plain', FX.gloss);
      K.lathe(x, top ? 1.5 : y, top ? -0.7 : 0.5, [[0.08, 0], [0.17, h * 0.4], [0.14, h * 0.75], [0.07, h * 0.9], [0.09, h]], 8);
    }
  } else if (kind === 'sweets') {
    for (let k = 0; k < 5; k++) {
      const x = -1.3 + k * 0.65;
      K.mat(FESTIVE[k], 'plain', CFX.enamel); K.cyl(x, y, 0.5, 0.16, 0.16, 0.32, 8); K.mat(0xffffff); K.cyl(x, y + 0.32, 0.5, 0.12, 0.12, 0.06, 8);
      K.mat(0xfff8f0); K.rod([x, 1.5, -0.7], [x, 1.9, -0.7], 0.015, 0.015, 3);
      K.mat(FESTIVE[(k + 2) % 6], 'plain', FX.gloss); K.ball(x, 2.0, -0.7, 0.16, 0.16, 0.05, 10, 6);
    }
  } else {
    for (let k = 0; k < 6; k++) {
      const x = -1.4 + k * 0.56;
      K.mat(0xffffff, 'plain', FX.gloss); K.lathe(x, y, 0.5, [[0, 0], [0.11, 0.05], [0.16, 0.16]], 8);
      K.mat(FESTIVE[k]); K.lathe(x, y + 0.16, 0.5, [[0.16, 0], [0.11, 0.11], [0, 0.16]], 8);
      K.mat(FESTIVE[(k + 3) % 6]); K.box(x, 1.65, -0.7, 0.35, 0.3, 0.3, { b: 0.03 });
    }
  }
}

function stall(K, L, kind, name, col, i) {
  const wood = 0xa8744a;
  // counter
  K.mat(wood, 'planks'); soft(K, 0, 0, 0.5, 3.7, 0.95, 0.8, 0.03, 0.2);
  K.mat(col, 'cloth'); K.box(0, 0.55, 0.91, 3.5, 0.7, 0.03, { b: 0, skip: 'z' });
  K.mat(0xfff4e0, 'cloth'); for (let k = 0; k < 7; k++) K.face([[-1.75 + k * 0.5, 0.9, 0.93], [-1.25 + k * 0.5, 0.9, 0.93], [-1.5 + k * 0.5, 0.62, 0.93]], [0, 0, 1]);
  K.mat(0xd8a870, 'wood'); soft(K, 0, 0.94, 0.5, 3.9, 0.07, 0.95, 0.02);
  // frame and back shelf
  K.mat(C.woodDark, 'wood');
  for (const s of [-1, 1]) { blk(K, s * 1.85, 0, 0.85, 0.12, 2.6, 0.12); blk(K, s * 1.85, 0, -0.9, 0.12, 3.1, 0.12); }
  K.mat(mul(wood, 0.85), 'boards'); blk(K, 0, 0, -0.95, 3.7, 2.4, 0.06);
  K.mat(wood, 'wood'); K.box(0, 1.47, -0.72, 3.6, 0.06, 0.45, { b: 0 });
  // canopy
  K.push(0, 0, -1.05); awning(K, 0, 4.1, 3.15, 2.3, 0.55, col); K.pop();
  const hex = '#' + col.toString(16).padStart(6, '0');
  sign(L, name, 0, 3.5, -0.9, 3.0, 0.6, { bg: '#fff6e6', fg: hex, style: 'round', frame: C.woodDark, tex: 'wood', f: 0.07, d: 0.06, px: 64 });
  K.mat(C.woodDark, 'wood'); for (const s of [-1, 1]) blk(K, s * 1.2, 3.0, -0.88, 0.08, 0.3, 0.08);
  goods(K, kind, i);
  if (kind === 'noodles' || kind === 'dango') for (const s of [-1, 1]) chochin(K, s * 1.6, 2.2, 1.0, 0.7, 0xff5a30);
  else for (let k = 0; k < 6; k++) { K.mat(0xffd890, 'plain', CFX.lamp); K.ball(-1.5 + k * 0.6, 2.5, 1.0, 0.06, 0.06, 0.06, 5, 3); }
  if (kind === 'balloons') { balloons(L, -1.85, 2.6, 0.85, 7, 2.2); balloons(L, 1.85, 2.6, 0.85, 6, 1.8); }
  else if (i % 2 === 0 || kind === 'flowers') balloons(L, i % 4 ? 1.85 : -1.85, 2.6, 0.85, 5, 1.9);
  if (kind === 'fruit' || kind === 'noodles') box(K, 1.3, 0, -0.4, 0.6);
  // the back is dressed too, for the stalls that face away from the square
  K.push(0, 0, -0.99, PI);
  K.mat(col, 'cloth'); K.box(0, 1.3, 0.01, 3.3, 1.5, 0.02, { b: 0, skip: 'z' });
  sign(L, name, 0, 1.6, 0.03, 3.0, 0.6, { bg: '#fff6e6', fg: hex, style: 'round', f: 0, px: 64 });
  sign(L, name, 0, 3.5, -0.07, 3.0, 0.6, { bg: '#fff6e6', fg: hex, style: 'round', f: 0, px: 64 });
  for (let k = 0; k < 5; k++) { shrub(K, -1.4 + k * 0.7, 0.75, 0.12, 0.25, C.leaf, { n: 4 }); blooms(K, -1.4 + k * 0.7, 0.77, 0.12, 0.27, 0.22, 0.27, 5, BLOOMS[(k + i) % 4], 0.12); }
  K.mat(wood, 'planks'); K.box(0, 0.55, 0.12, 3.5, 0.25, 0.3, { b: 0 });
  K.pop();
}

// ---------------- occupied ----------------
function barrier(K, x, z, w, ry = 0) {
  K.push(x, 0, z, ry);
  K.mat(0x8a8a90, 'stone');
  K.push(0, 0, 0, HP);
  K.extrude([[-0.35, 0], [0.35, 0], [0.3, 0.25], [0.14, 0.5], [0.12, 1.05], [-0.12, 1.05], [-0.14, 0.5], [-0.3, 0.25]], -w / 2, w / 2, { b: 0.02 });
  K.pop();
  const n = Math.round(w / 0.4);
  for (let k = 0; k < n; k++) { K.mat(k % 2 ? 0x1e1e24 : 0xd02a2a); K.box(-w / 2 + ((k + 0.5) * w) / n, 0.85, 0, w / n, 0.28, 0.28, { b: 0, skip: 'xXyY' }); }
  K.pop();
}
function beacon(K, x, y, z) {
  K.mat(0x2a2a30); K.cyl(x, y, z, 0.14, 0.14, 0.1, 8);
  K.mat(0xff2a20, 'plain', CFX.pulse); K.phase = K.R(); K.lathe(x, y + 0.1, z, [[0.11, 0], [0.11, 0.14], [0.06, 0.22], [0, 0.24]], 8);
}
function standard(K, L, x, z, h = 4.2) {
  K.mat(0x2a2a30, 'plain', FX.gloss); K.cyl(x, 0, z, 0.06, 0.05, h, 6); K.cyl(x, 0, z, 0.25, 0.2, 0.2, 8);
  K.push(x, 0, z); hangingBanner(L, 0, h - 0.2, 0.1, 0.85, 2.1, 'rocket'); K.pop();
}
function fence(K, w, z) {
  K.mat(0x3a3a44, 'plain', FX.gloss);
  for (const s of [-1, 1]) { blk(K, s * w / 2, 0, z, 0.1, 2.2, 0.1); K.box(s * w / 2, 0.05, z, 0.2, 0.1, 0.8, { b: 0 }); }
  for (const y of [0.3, 2.1]) K.box(0, y, z, w, 0.08, 0.08, { b: 0 });
  const n = Math.round(w / (LO ? 0.5 : 0.25));
  for (let k = 1; k < n; k++) K.box(-w / 2 + (k * w) / n, 1.2, z, 0.04, 1.8, 0.04, { b: 0, skip: 'yY' });
}

const HELD = {
  barricade(K, L) {
    barrier(K, -1.0, 0.55, 1.9); barrier(K, 1.0, 0.55, 1.9);
    fence(K, 3.8, -0.3);
    K.mat(0x1e1c24); K.box(0, 1.25, -0.24, 1.3, 1.3, 0.05, { b: 0 });
    rocketR(K, 0, 1.25, -0.2, 0.95); K.push(0, 0, -0.28, PI); rocketR(K, 0, 1.25, 0, 0.95); K.pop();
    for (let k = 0; k < 5; k++) sack(K, -1.6 + k * 0.8, 0, -0.75, 0x8a8068);
    for (let k = 0; k < 4; k++) sack(K, -1.2 + k * 0.8, 0.28, -0.75, 0x8a8068);
    beacon(K, -1.6, 1.05, 0.55); beacon(K, 1.6, 1.05, 0.55);
    standard(K, L, 1.7, -0.6);
  },
  dump(K, L) {
    K.mat(0x8a6a48, 'planks'); blk(K, 0, 0, 0, 3.9, 0.15, 1.9);
    rocketCrate(K, -1.3, 0.15, -0.35, 1.1, 0.05); rocketCrate(K, -0.1, 0.15, -0.4, 1.0, -0.08); rocketCrate(K, -1.2, 1.09, -0.35, 0.9, 0.3);
    rocketCrate(K, -0.9, 0.15, 0.55, 0.7, 0.2);
    drum(K, 1.0, 0.15, -0.5, 0x3a3a44); drum(K, 1.6, 0.15, -0.3, 0xa82a2a); drum(K, 1.2, 0.15, 0.2, 0x3a3a44); drum(K, 0.5, 0.15, 0.55, 0x5a5a64);
    // tarp over one corner
    K.mat(0x3e4a40, 'cloth'); K.grid(4, 4, (u, v) => [0.6 + u * 1.4, 1.15 - Math.max(0, Math.abs(u - 0.5) * 2 - 0.6) * 1.5 - Math.max(0, v - 0.7) * 1.2 + Math.sin(u * 9) * 0.03, -0.95 + v * 0.9], { two: true });
    standard(K, L, -0.1, -0.85, 4.4);
  },
  checkpoint(K, L) {
    // guard booth and striped boom
    K.mat(0x4a4a54, 'plain', CFX.enamel); soft(K, -1.1, 0, -0.1, 1.6, 2.5, 1.6, 0.04);
    K.mat(0x2a2a30); soft(K, -1.1, 2.5, -0.1, 1.9, 0.2, 1.9, 0.03);
    K.mat(0x8aa0b8, 'plain', CFX.dome); K.box(-1.1, 1.7, -0.1, 1.63, 0.8, 1.2, { b: 0 }); K.box(-1.1, 1.7, -0.1, 1.2, 0.8, 1.63, { b: 0 });
    rocketR(K, -1.1, 0.75, 0.72, 0.7);
    beacon(K, -1.1, 2.7, -0.1);
    K.mat(0x2a2a30); blk(K, 0.1, 0, 0.5, 0.35, 1.1, 0.35);
    for (let k = 0; k < 6; k++) { K.mat(k % 2 ? 0xf0f0f0 : 0xd02a2a); K.box(0.35 + k * 0.3, 1.0, 0.5, 0.3, 0.14, 0.1, { b: 0 }); }
    barrier(K, 1.0, -0.5, 1.8);
    for (const x of [0.6, 1.7]) { K.mat(0xe85a20); K.lathe(x, 0, 0.1, [[0.22, 0], [0.22, 0.05], [0.16, 0.06], [0.04, 0.65], [0, 0.65]], 8); K.mat(0xffffff); K.lathe(x, 0.3, 0.1, [[0.118, 0], [0.095, 0.12]], 8); }
    standard(K, L, 1.8, -0.85);
  },
  shut(K, L) {
    K.mat(0x7a6a5a, 'planks'); soft(K, 0, 0, 0, 3.7, 2.6, 1.8, 0.03, 0.25);
    K.mat(0x5a5a60, 'plain'); K.rbox(0, 2.75, 0.1, 4.1, 0.12, 2.3, 0.12, 0, 0, { b: 0 });
    K.mat(0x8a8c94, 'plain', CFX.enamel);
    for (let k = 0; k < 10; k++) K.box(0, 0.2 + k * 0.22, 0.92, 3.3, 0.19, 0.05, { b: 0.015, skip: 'z', ao: 0.35 });
    // crossed tape
    for (const s of [-1, 1]) { K.mat(0xd02a2a); K.rbox(0, 1.2, 0.97 + s * 0.005, 3.6, 0.16, 0.01, 0, 0, s * 0.5, { b: 0 }); }
    sign(L, 'CLOSED', 0, 1.25, 1.0, 1.5, 0.5, { bg: '#1e1c24', fg: '#ff4a3a', style: 'sans', track: 0.1, f: 0, px: 64 });
    K.mat(C.brass, 'plain', FX.gloss); K.box(0, 0.35, 0.98, 0.16, 0.18, 0.06, { b: 0.01 });
    K.mat(0x1e1c24); K.box(0, 3.25, -0.6, 0.9, 0.9, 0.08, { b: 0 }); rocketR(K, 0, 3.25, -0.55, 0.65);
  },
};
