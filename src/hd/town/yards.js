import { FLOWERS, bush } from './parts.js';
import * as P from './props.js';

const HP = Math.PI / 2;
const face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);

export function clearAt(L, x, z, r = 0.3) {
  if (L.pathDist(x, z) < r + 0.2) return false;
  if (L.KEEP_CLEAR.some(([a, b]) => Math.hypot(a - x, b - z) < 3 + r)) return false;
  if (Math.hypot(L.START.x - x, L.START.z - z) < 4 + r) return false;
  for (const [gx, gz, gr] of L.GRASS) if (Math.hypot(gx - x, gz - z) < gr + 1.6 + r) return false;
  return L.freshDist(x, z) > r + 0.8;
}

// Drop a prop at (x,z); r is its collision radius (0 = handled inside).
function placer(C) {
  return (x, z, ry, r, fn, ext = r) => {
    if (!clearAt(C.L, x, z, ext)) { C.warn?.(x, z); return; }
    C.put(x, z, ry, (c) => { fn(c.K, c); if (r) { c.circ(0, 0, r); if (r > 0.3) c.mow(0, 0, r, r, 0, 0.3); } c.block(0, 0, Math.max(0.6, ext)); });
  };
}
const bench = (put, x, z, ry) => put(x, z, ry, 0, (K, c) => { P.bench(K); c.rect(0, 0, 1, 0.35); c.mow(0, 0.2, 1.1, 0.6, 0, 0.3); }, 1.0);
const lamp = (put, x, z, ry, fl) => put(x, z, ry, 0.25, (K) => P.lampPost(K, fl), 0.3);

export function buildYards(chunk) {
  // home yard
  chunk(0, 0, 0, 0, (C) => {
    const put = placer(C);
    P.picketFence(C, [[-15.6, 152.6], [-17.6, 152.6], [-19.6, 151.2], [-19.6, 146.5]], 0xfbf3e0, { wave: true });
    P.picketFence(C, [[-9.6, 153.0], [-6.2, 153.0], [-6.2, 148.5]], 0xfbf3e0, { wave: true });
    put(-15.2, 153.3, 0.3, 0.2, (K) => P.mailbox(K, 0xd8483a));
    [[-16.3, 152.0], [-17.4, 151.9], [-18.9, 150.6], [-7.0, 152.3]].forEach(([x, z], i) => C.put(x, z, 0, (c) => bush(c.K, 0, 0.3, 0, 0.45, { flowers: FLOWERS[i], nf: 7 })));
    // vegetable patch west of the house
    put(-23.6, 147.5, 0.15, 0, (K, c) => P.vegPatch(c, 4.6, 3.6), 2.3);
    put(-21.0, 149.8, 0.6, 0, (K) => P.wateringCan(K), 0.3);
    for (let i = 0; i < 5; i++) C.put(-24.2 + i * 0.75, 145.0 - i * 0.11 - (i % 2) * 0.3, 0.3, (c) => P.sunflower(c.K, 1.7 + (i % 3) * 0.2));
    // laundry behind the house
    P.laundry(C, [-19.5, 139.8], [-13.8, 138.6]);
    put(-16.5, 140.6, 0, 0.35, (K) => P.basket(K));
    put(-18.3, 143.6, -HP, 0, (K, c) => { P.woodpile(K, 2.2); c.rect(0, 0, 1.1, 0.4); }, 1.1);
    put(-7.2, 149.3, 0, 0.38, (K) => P.barrel(K));
    put(-7.3, 150.2, 0, 0.33, (K) => P.barrel(K, 0.85));
    bench(put, -8.0, 159.6, face(-8, 159.6, -14, 164));
    lamp(put, -4.6, 152.6, 2.6, FLOWERS[0]);
    lamp(put, -3.6, 137.5, 0.3, FLOWERS[1]);
  }, 160);

  // rival yard
  chunk(0, 0, 0, 0, (C) => {
    const put = placer(C);
    P.picketFence(C, [[9.6, 151.8], [6.6, 151.8], [6.6, 146]], 0xffffff);
    P.picketFence(C, [[16.2, 152.2], [20, 152.2], [20, 144]], 0xffffff);
    put(15.8, 153.0, -0.3, 0.2, (K) => P.mailbox(K, 0x3a6ab8));
    C.put(18.6, 151.2, 0, (c) => bush(c.K, 0, 0.4, 0, 0.6, { flowers: [0x7fa8ff, 0xb8a0ff], nf: 10, fs: 0.12 }));
    C.put(18.9, 146, 0, (c) => bush(c.K, 0, 0.4, 0, 0.6, { flowers: FLOWERS[1], nf: 8 }));
    put(18.4, 143.2, 0.3, 0.5, (K) => P.crate(K, 0.8));
    put(14.5, 136.5, 0.3, 0, (K, c) => P.well(c), 1.3);
    put(4.6, 150.2, 0, 0, (K, c) => P.flowerBed(c, 1.3, FLOWERS[0]), 1.5);
    lamp(put, 3.6, 144.5, Math.PI, FLOWERS[3]);
    bench(put, 10.5, 133.5, -0.9);
  }, 160);

  // lab surroundings and shore
  chunk(0, 0, 0, 0, (C) => {
    const put = placer(C);
    lamp(put, 4.4, 167.6, Math.PI + 0.5, FLOWERS[2]);
    put(18.0, 160.5, 0, 0.38, (K) => P.barrel(K));
    put(18.1, 161.5, 0.4, 0.5, (K) => { P.crate(K, 0.85); K.push(0, 0.85, 0, 0.5); P.crate(K, 0.55); K.pop(); });
    put(17.9, 159.6, 0, 0.33, (K) => P.barrel(K, 0.85, 0x8a6a50));
    P.railFence(C, [[19.5, 157.5], [21.5, 163], [20.5, 169]]);
    bench(put, -8.6, 171.5, 0.25);
    put(-7.4, 174.2, 0.2, 0.5, (K) => P.crate(K, 0.8));
    put(-8.4, 174.8, 0, 0.38, (K) => P.barrel(K));
    put(-7.3, 175.3, 0, 0.3, (K) => P.barrel(K, 0.8, 0x9a6440));
    put(12, 173.6, 0.2, 0, (K, c) => { // net drying rack
      K.mat(0x9a6a44, 'wood'); for (const s of [-1.5, 1.5]) K.cyl(s, -0.3, 0, 0.07, 0.06, 2.2, 7);
      K.rod([-1.7, 1.8, 0], [1.7, 1.8, 0], 0.05, 0.05, 6, { bottom: true });
      for (let i = 0; i <= 12; i++) { K.mat(0xe8dcc0, 'rope'); const x = -1.3 + (i * 2.6) / 12; K.tube([[x, 1.8, 0], [x * 0.95, 1.1, 0.12], [x * 0.9, 0.5 + 0.1 * Math.sin(i), 0.05]], 0.012, 3); }
      for (let j = 1; j < 7; j++) { const y = 1.8 - j * 0.2, w = 1.3 - j * 0.02; K.tube([[-w, y, 0.08], [0, y - 0.08, 0.14], [w, y, 0.08]], 0.012, 3); }
      for (let i = 0; i < 5; i++) { K.mat(i % 2 ? 0xf2b83a : 0xe8603a, 'plain', 1); K.ball(-1.1 + i * 0.55, 1.72, 0.06, 0.09, 0.09, 0.09, 7, 5); }
      c.rect(0, 0, 1.6, 0.2);
    }, 1.6);
  }, 160);
}

export function buildRoute(chunk) {
  chunk(0, 0, 0, 0, (C) => {
    const put = placer(C);
    const lant = (x, z, tx, tz) => put(x, z, face(x, z, tx, tz) - HP, 0.25, (K) => P.routeLantern(K), 0.3);
    lant(-1.6, 116, 3, 116);
    lant(10.6, 108, 6, 107);
    lant(3.6, 78.3, 0, 80);
    lant(-9.8, 70, -5, 71);
    lant(0.6, 60.5, -3, 61);
    // Moved back from the side trail. The scatter keeps the old spot so the trees stay put.
    C.block(8.2, 119.5, 0.6);
    C.put(8.4, 123.6, 0, (c) => { P.signpost(c, [['VIRIDIAN', 0.25], ['PALLET', -2.6]]); c.circ(0, 0, 0.25); });
    put(1.2, 99.2, 0, 0.25, (K, c) => P.signpost(c, [['FALLS', Math.PI + 0.2], ['VIRIDIAN', 0.8]]), 0.3);
    put(-10.6, 76.5, 0, 0.25, (K, c) => P.signpost(c, [['PALLET', -0.5]]), 0.3);
    P.lowWall(C, [[-6, 118.5], [-9, 114], [-12.5, 112.5]]);
    P.lowWall(C, [[-14.5, 69.5], [-13, 73.5], [-15, 77]]);
    P.lowWall(C, [[14, 95.5], [19, 95], [23, 97]]);
    P.railFence(C, [[1.5, 63], [3.5, 58], [5, 55]]);
    P.railFence(C, [[-6, 96.6], [-12, 96.6]]);
    bench(put, -16.5, 102.2, Math.PI + 0.5);
    put(20, 102.5, 0.6, 0, (K, c) => { P.hayBale(K); K.push(1.5, 0, 0.4, 0.8); P.hayBale(K); K.pop(); c.circ(0.7, 0.2, 1.4); c.mow(0.7, 0.2, 1.2, 0.7, 0, 0.3); }, 1.6);
    put(-9.5, 118.5, 0.5, 0, (K, c) => { P.cart(K); c.rect(0.3, 0, 1.5, 0.9); c.mow(0.3, 0, 1.4, 0.9, 0, 0.3); }, 1.8);
  }, 170);
}
