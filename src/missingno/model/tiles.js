import * as THREE from 'three';
import { rng } from '../../core.js';

// The corrupted sprite wrapped over the body. 8x8 tiles repeat along diagonals, as in the Game Boy
// original, and are painted into one continuous sheet so the picture runs across blocks.

// Motifs: '.' base tone, 'o' second tone, '#' ink, '+' accent.
const MOTIFS = {
  calm: ['........', '........', '........', '........', '........', '........', '......o.', '........'],
  fade: ['........', '........', '........', 'o.o.o.o.', '.o.o.o.o', 'oooo.ooo', 'oooooooo', 'oooooooo'],
  hatch: ['oo..oo..', 'o..oo..o', '..oo..oo', '.oo..oo.', 'oo..oo..', 'o..oo..o', '..oo..oo', '.oo..oo.'],
  bars: ['........', '........', 'oooooooo', '........', '........', 'oooooooo', 'oooooooo', '........'],
  stair: ['......oo', '.....ooo', '....oooo', '...ooooo', '..oooooo', '.ooooooo', 'oooooooo', 'oooooooo'],
  check: ['........', '........', '........', '........', 'oo..oo..', 'oo..oo..', '..oo..oo', '..oo..oo'],
  comb: ['o.o.o.o.', 'o.o.o.o.', 'o.o.o.o.', 'o.o.o.o.', '........', '........', 'oooooooo', '........'],
  slip: ['oooo....', 'oooo....', '..oooo..', '..oooo..', '....oooo', '....oooo', 'oo....oo', 'oo....oo'],
  // corrupted accents
  tear: ['........', '######++', 'oooooooo', '........', '...+####', '........', 'oooooooo', 'oooooooo'],
  zig: ['##......', '.##.....', '..##...o', '...#+.oo', '..##.ooo', '.##.oooo', '##.ooooo', '#.oooooo'],
  teeth: ['#.#.#.#.', '#.#.#.#.', '#.#.#.#.', '########', 'oooooooo', 'oooooooo', '........', '........'],
};

// 0 light, 1 warm, 2 cool, 3 ink, 4 grey, 5 deep warm, 6 deep cool, 7 accent
export const PALETTES = {
  normal: {
    tones: [0xf1d6aa, 0xdc9254, 0x9b84bd, 0x3a2c48, 0xb8b0b8, 0xbf7046, 0x75609a, 0x3a2c48],
    tearA: 0x22e4ff, tearB: 0xff36b0, core: 0x6ff0ff, void: 0x1c1426,
    line: 0x24182e, shade: 0xe8dcf6, glow: 0x9feeff,
  },
  shiny: {
    tones: [0xcfe08a, 0x9dbb3c, 0x4a8f58, 0x173322, 0xe8b830, 0x73992f, 0x2e6644, 0xffc21e],
    tearA: 0xffb000, tearB: 0xffe680, core: 0xffc21e, void: 0x0c2016,
    line: 0x0e2216, shade: 0xdcecd8, glow: 0xffd860,
  },
};

// Sheet layout in tiles: 16 x 16. Front, back and side pictures take a quadrant each;
// the last holds spare tiles.
export const SHEET = 16;
export const REGION = { front: [0, 0], back: [8, 0], side: [0, 8], spare: [8, 8] };

// Tile kinds: [motif, base, second].
const KINDS = {
  a: ['calm', 0, 1], b: ['hatch', 0, 1], c: ['fade', 0, 1], d: ['bars', 1, 0], e: ['calm', 1, 5], f: ['hatch', 1, 5], g: ['fade', 1, 5], h: ['stair', 1, 2],
  j: ['hatch', 2, 6], k: ['bars', 2, 6], l: ['slip', 2, 6], m: ['fade', 2, 6], n: ['check', 6, 2], o: ['bars', 6, 2], p: ['comb', 4, 0], q: ['check', 4, 2], r: ['stair', 2, 1],
  T: ['tear', 1, 5], U: ['tear', 2, 6], Z: ['zig', 0, 1], V: ['teeth', 6, 2],
};
// Hand-set pictures, top row first. The body spans columns 1-6; the tall column is 4-6 in front.
const PICS = {
  front: [
    'aaabcbdf',
    'aabcbdTh',
    'abcbdThj',
    'bcbThjkU',
    'cbdphjUr',
    'bdZhjUrf',
    'dThjUrfT',
    'fhjmrfgV',
  ],
  back: [
    'bcbdkjbc',
    'cbdkjZfb',
    'bdkjZfhg',
    'dkjZfhjl',
    'kjrfhjlU',
    'jrfqjlUn',
    'rfqjlUnr',
    'fqjlmnro',
  ],
  side: [
    'cbcbcbcb',
    'dededede',
    'fdfTfdfT',
    'kjkjkjkj',
    'pqpqpqpq',
    'lmlmlmlm',
    'gfgTgfgf',
    'nononono',
  ],
};
const SPARE = 'bfjTdlqU';

const T = 8;
let pixels = null;
function paint() {
  if (pixels) return pixels;
  const N = SHEET * T, px = new Uint8Array(N * N), R = rng(0x4d4e);
  const put = (tx, ty, [name, a, b]) => {
    const m = MOTIFS[name];
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const ch = m[y][x]; px[(ty * T + T - 1 - y) * N + tx * T + x] = ch === '#' ? 3 : ch === '+' ? 7 : ch === 'o' ? b : a; }
  };
  for (const [k, pic] of Object.entries(PICS)) {
    const [ox, oy] = REGION[k], n = 8 * T;
    pic.forEach((row, y) => [...row].forEach((ch, x) => put(ox + x, oy + 7 - y, KINDS[ch])));
    // A few pixel rows slip sideways, like a misaligned read.
    for (let s = 0; s < 6; s++) {
      const y0 = oy * T + 3 + Math.floor(((s + R() * 0.7) / 6) * (n - 8)), h = 1 + Math.floor(R() * 2), d = (2 + Math.floor(R() * 3)) * (R() < 0.5 ? 1 : -1);
      for (let y = y0; y < y0 + h; y++) {
        const row = px.slice(y * N + ox * T, y * N + ox * T + n);
        for (let x = 0; x < n; x++) px[y * N + ox * T + x] = row[(x + d + n) % n];
      }
    }
  }
  for (let i = 0; i < 64; i++) put(8 + (i % 8), 8 + (i >> 3), KINDS[SPARE[(i + (i >> 3)) % 8]]);
  return (pixels = px);
}

const PX = 4, cache = {};
/** Shared color sheet for one palette. */
export function atlas(shiny) {
  const key = shiny ? 'shiny' : 'normal';
  if (cache[key]) return cache[key];
  const px = paint(), N = SHEET * T, M = N * PX, data = new Uint8Array(M * M * 4);
  const tones = PALETTES[key].tones.map((h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255]);
  for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) {
    const c = tones[px[(y >> 2) * N + (x >> 2)]], o = (y * M + x) * 4;
    data[o] = c[0]; data[o + 1] = c[1]; data[o + 2] = c[2]; data[o + 3] = 255;
  }
  const t = new THREE.DataTexture(data, M, M, THREE.RGBAFormat);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return (cache[key] = t);
}
