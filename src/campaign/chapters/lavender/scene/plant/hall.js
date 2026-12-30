import { wall, hole } from '../../../../../hd/town/parts.js';
import { C, PX, PI, HP, TAU, seg, cnt, conc, paint, steel, glow, plain, bx, strut, ring, disc, quadZ, boltPts, insulator, hanger, pipe, girder, ivy, vine, clump, shrub, sapling, rubble, rebar, mul } from './kit.js';

// The derelict turbine hall: a brick power station with a stepped central tower, tall stacks and a caved-in wing.

const brick = (K, c = C.brick) => { K.mat(c, 'plain', PX.brick); K.phase = 0; return K; };
const trim = (K, c = C.stone) => { conc(K, c); K.phase = 0; return K; };

/** Tall factory window in a hole of the wall at z=0. */
function factoryWindow(K, h, o = {}) {
  const { x0, x1, y0, y1, w } = h, rec = 0.55, dmg = o.dmg ?? 0.45, lite = o.lite;
  const rise = o.rise ?? w * 0.32;
  const topAt = (x) => y1 - rise + rise * Math.sqrt(Math.max(0, 1 - ((x - h.x) / (w / 2)) ** 2));
  // reveals
  brick(K, C.brickDark);
  K.face([[x0, y0, 0], [x0, y0, -rec], [x0, y1, -rec], [x0, y1, 0]], [1, 0, 0], [0.9, 0.55, 0.55, 0.9]);
  K.face([[x1, y0, 0], [x1, y0, -rec], [x1, y1, -rec], [x1, y1, 0]], [-1, 0, 0], [0.9, 0.55, 0.55, 0.9]);
  K.face([[x0, y0, 0], [x1, y0, 0], [x1, y0, -rec], [x0, y0, -rec]], [0, 1, 0], 0.8);
  // spandrels filling the corners above the arch
  brick(K, o.brick ?? C.brick);
  const n = 8;
  for (let i = 0; i < n; i++) {
    const a = x0 + (w * i) / n, b = x0 + (w * (i + 1)) / n;
    K.face([[a, topAt(a), 0], [b, topAt(b), 0], [b, y1, 0], [a, y1, 0]], [0, 0, 1]);
    K.face([[a, topAt(a), 0], [b, topAt(b), 0], [b, topAt(b), -rec], [a, topAt(a), -rec]], [0, -1, 0], 0.6);
  }
  // arch ring, keystone and sill
  trim(K);
  const arc = []; for (let i = 0; i <= 10; i++) { const x = x0 - 0.15 + ((w + 0.3) * i) / 10; arc.push([x, topAt(Math.max(x0, Math.min(x1, x))) + 0.18, 0.06]); }
  K.sweep(arc, [[-0.2, -0.12], [0.2, -0.12], [0.2, 0.12], [-0.2, 0.12]], { up: [0, 0, 1] });
  K.extrude([[h.x - 0.22, y1 - 0.15], [h.x + 0.22, y1 - 0.15], [h.x + 0.34, y1 + 0.6], [h.x - 0.34, y1 + 0.6]], 0, 0.3, { b: 0, back: false });
  K.box(h.x, y0 - 0.12, 0.05, w + 0.7, 0.28, 0.5, { b: 0.04 });
  // interior
  K.mat([1, 1, 1], 'plain', PX.hollow); K.phase = o.lit ?? 0.25;
  quadZ(K, x0, y0, x1, y1, -rec - 0.02, [1.6, 1.6, 0.6, 0.6]);
  K.phase = 0;
  // panes and mullions
  const nx = lite ? 3 : 4, ny = Math.max(3, Math.round((y1 - y0) / (lite ? 1.6 : 1.05))), pw = w / nx, ph = (y1 - y0) / ny, gz = -rec + 0.12;
  const hx = K.rnd(x0, x1), hy = K.rnd(y0 + 1, y1 - 1), hr = 0.8 + dmg * 2.6;
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const a = x0 + i * pw, b = a + pw, c = y0 + j * ph, d = c + ph, ta = Math.min(d, topAt(a)), tb = Math.min(d, topAt(b));
    if (Math.min(ta, tb) <= c + 0.05) continue;
    const dist = Math.hypot(a + pw / 2 - hx, c + ph / 2 - hy), r = K.R();
    plain(K, K.vary(C.glass, 0.2), PX.glass);
    if (dist < hr || r < dmg * 0.35) {
      if (lite || r < 0.3) continue;
      // shards clinging to the frame
      const s = K.rnd(0.3, 0.7);
      K.face([[a, c, gz], [a + pw * s, c, gz], [a + pw * 0.15, c + ph * 0.3, gz], [a, c + ph * s, gz]], [0, 0, 1]);
      if (r > 0.6) K.face([[b, tb, gz], [b - pw * 0.5, tb, gz], [b, tb - ph * 0.6, gz]], [0, 0, 1]);
    } else K.face([[a, c, gz], [b, c, gz], [b, tb, gz], [a, ta, gz]], [0, 0, 1]);
  }
  steel(K, 0x3e4a50, 0.3);
  for (let i = 1; i < nx; i++) { const x = x0 + i * pw, t = topAt(x); bx(K, x, (y0 + t) / 2, gz + 0.03, i === nx / 2 ? 0.14 : 0.08, t - y0, 0.08); }
  for (let j = 1; j < ny; j++) {
    const y = y0 + j * ph; if (y > y1 - rise * 0.5) continue;
    if (Math.abs(y - hy) < hr * 0.6 && !lite) { strut(K, [x0, y, gz + 0.03], [h.x, y - 0.5, gz + 0.3], 0.07); continue; }
    bx(K, h.x, y, gz + 0.03, w, j % 3 === 0 ? 0.14 : 0.07, 0.08);
  }
  if (o.boards) {
    K.mat(C.wood, 'wood');
    for (let i = 0; i < 4; i++) { K.col(K.vary(C.wood, 0.15)); K.rbox(h.x + K.rnd(-0.1, 0.1), y0 + 0.5 + i * 0.55, -0.1, w + 0.3, 0.32, 0.06, 0, 0, K.rnd(-0.12, 0.12), { b: 0 }); }
  }
}

/** Brick facade with pilasters and a row of windows. */
function facade(P, half, H, bays, o = {}) {
  const { K } = P, bw = (half * 2) / bays, holes = [];
  const wy = o.wy ?? 3.2, wh = o.wh ?? H - 5.6, ww = Math.min(3.4, bw - 1.8);
  for (let i = 0; i < bays; i++) if (!o.skip?.(i)) holes.push({ ...hole(-half + (i + 0.5) * bw, wy + wh / 2, ww, wh), i });
  brick(K); wall(K, -half, half, 0, H, holes, [0.85, 1, 0.92]);
  for (const h of holes) factoryWindow(K, h, { dmg: K.rnd(0.25, 0.75), lit: o.lit?.(h.i) ?? K.rnd(0.1, 0.5), lite: o.lite, boards: !o.lite && K.R() < 0.25 });
  // plinth, string course, cornice, parapet
  trim(K, C.concrete); K.box(0, 0.7, 0.12, half * 2 + 0.3, 1.8, 0.4, { b: 0.05 });
  trim(K); K.box(0, 1.65, 0.15, half * 2 + 0.4, 0.22, 0.5, { b: 0.04 });
  K.box(0, H - 1.3, 0.1, half * 2 + 0.2, 0.3, 0.3, { b: 0.04 });
  K.box(0, H - 0.1, 0.15, half * 2 + 0.8, 0.5, 0.7, { b: 0.06 });
  brick(K, C.brickDark); bx(K, 0, H + 0.6, -0.15, half * 2, 1.0, 0.5);
  trim(K); K.box(0, H + 1.15, -0.15, half * 2 + 0.3, 0.2, 0.7, { b: 0.04 });
  for (let i = 0; i <= bays; i++) {
    const x = -half + i * bw;
    brick(K, mul(C.brick, 1.06)); K.box(x, H / 2 + 0.4, 0.22, 1.0, H - 1.6, 0.5, { b: 0.05, skip: 'z' });
    trim(K); K.box(x, H - 0.75, 0.28, 1.25, 0.8, 0.62, { b: 0.05 }); K.box(x, 2.1, 0.28, 1.2, 0.7, 0.62, { b: 0.05 });
    K.box(x, H + 1.0, 0.05, 1.2, 1.6, 0.9, { b: 0.06 });
    if (!o.lite) { brick(K, C.brickDark); bx(K, x, H / 2, 0.48, 0.3, H - 5, 0.06); }
  }
  return holes;
}

function stack(P, x, y, z, h, r, o = {}) {
  const { K } = P, n = seg(18, 10), r1 = r * 0.68;
  const R = (t) => r + (r1 - r) * t;
  trim(K, C.concrete); K.box(x, y + 1, z, r * 2.5, 4, r * 2.5, { b: 0.1 });
  K.mat(o.col ?? 0xd8ccb8, 'plain', PX.concrete); K.phase = 0;
  const top = o.broken ? 0.72 : 1;
  const pr = [[r * 1.12, 2.5, 0.8], [r, 5]];
  for (let i = 1; i <= 6; i++) { const t = (i / 6) * top; pr.push([R(t), 5 + (h - 5) * t, 1 - Math.max(0, t - 0.75) * 1.6]); }
  K.lathe(x, y, z, pr, n);
  const Y = (t) => y + 5 + (h - 5) * t;
  // flutes
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU, c = Math.cos(a), s = Math.sin(a);
    strut(K, [x + c * R(0) , Y(0), z + s * R(0)], [x + c * R(top * 0.95), Y(top * 0.95), z + s * R(top * 0.95)], 0.35, 0.35);
  }
  // faded warning bands
  if (!o.broken) for (const t of [0.78, 0.9]) { K.mat(C.red, 'plain', PX.concrete); K.cyl(x, Y(t), z, R(t) + 0.2, R(t + 0.06) + 0.2, (h - 5) * 0.06, n, { top: false }); }
  steel(K, C.iron, 0.6);
  for (let t = 0.15; t < top; t += 0.2) K.cyl(x, Y(t), z, R(t) + 0.24, R(t) + 0.24, 0.3, n, { top: false });
  if (o.broken) {
    // jagged crown
    K.mat(0xb8ac98, 'plain', PX.concrete);
    const m = 12, rr = R(top);
    for (let i = 0; i < m; i++) {
      const a0 = (i / m) * TAU, a1 = ((i + 1) / m) * TAU, hh = 0.3 + Math.abs(Math.sin(i * 1.7)) * 2.6 * (i < 7 ? 1 : 0.4);
      const p = (a, q, yy) => [x + Math.cos(a) * q, Y(top) + yy, z + Math.sin(a) * q], am = (a0 + a1) / 2;
      K.face([p(a0, rr, -0.1), p(a1, rr, -0.1), p(a1, rr, hh * 0.6), p(am, rr, hh), p(a0, rr, hh * 0.5)], [Math.cos(am), 0, Math.sin(am)]);
      K.face([p(a0, rr - 0.3, -0.1), p(a1, rr - 0.3, -0.1), p(a1, rr - 0.3, hh * 0.6), p(am, rr - 0.3, hh), p(a0, rr - 0.3, hh * 0.5)], [-Math.cos(am), 0, -Math.sin(am)], 0.5);
    }
    plain(K, 0x15151c); K.lathe(x, Y(top) - 0.05, z, [[rr, 0], [0, 0]], n);
    rebar(K, x + rr * 0.8, Y(top) + 0.5, z, 4, 1.6);
    clump(K, x - rr * 0.5, Y(top) + 0.6, z + 0.3, 1.3, 1.0, 1.3, 0.5);
    vine(K, x - rr * 0.6, Y(top) + 0.3, z + rr * 0.9, 6, 0.4); vine(K, x - rr - 0.1, Y(top) + 0.3, z + 0.4, 4.5, 0.4);
    return K.world(x, Y(top), z).toArray();
  }
  trim(K, 0x8a847e);
  K.lathe(x, Y(1) - 0.6, z, [[r1, 0], [r1 + 0.35, 0.4], [r1 + 0.4, 1.3], [r1 + 0.25, 1.5], [r1 - 0.25, 1.5, 0.6], [r1 - 0.3, 0, 0.3]], n);
  plain(K, 0x15151c); K.lathe(x, Y(1) + 0.2, z, [[r1 - 0.2, 0], [0, 0]], n);
  // catwalk
  steel(K, C.iron, 0.6);
  const cy = Y(0.62), cr = R(0.62) + 1.1;
  K.lathe(x, cy, z, [[cr, 0], [cr, 0.15], [R(0.62), 0.15]], n); K.lathe(x, cy, z, [[R(0.62), 0], [cr, 0]], n);
  ring(K, x, cy + 1.1, z, cr, 0.05, n, 3);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; bx(K, x + Math.cos(a) * cr, cy + 0.6, z + Math.sin(a) * cr, 0.07, 1.1, 0.07); strut(K, [x + Math.cos(a) * cr, cy, z + Math.sin(a) * cr], [x + Math.cos(a) * R(0.6), cy - 1.2, z + Math.sin(a) * R(0.6)], 0.1); }
  // ladder
  for (const s of [-0.3, 0.3]) strut(K, [x + s, Y(0.05), z + R(0.05) + 0.45], [x + s, cy, z + R(0.62) + 0.45], 0.07);
  // lightning rod with a beacon
  steel(K, C.steel); K.rod([x + r1 + 0.3, Y(1), z], [x + r1 + 0.3, Y(1) + 5, z], 0.12, 0.05, 6, { b: 0 });
  const ph = K.R(); glow(K, 0xff5a40, PX.flicker, ph); K.ball(x - r1 - 0.4, Y(1) + 1.2, z, 0.4, 0.4, 0.4, 8, 6); K.phase = 0;
  P.lamps.push({ p: K.world(x - r1 - 0.4, Y(1) + 1.2, z).toArray(), ph, col: 0xff5a40, size: 3.5 });
  return K.world(x + r1 + 0.3, Y(1) + 5, z).toArray();
}

/** Central tower with the great door and the round generator window. */
function tower(P, z, H) {
  const { K } = P, hw = 6.2, d = 9;
  // body
  brick(K, mul(C.brick, 1.04));
  bx(K, 0, H / 2, z - d / 2 - 0.6, hw * 2, H, d - 1.2);
  for (const s of [-1, 1]) bx(K, s * (hw - 0.3), H / 2, z - 0.6, 0.6, H, 1.2);
  K.push(0, 0, z);
  const door = hole(0, 4.2, 7, 8.4), rose = hole(0, 14.2, 7.4, 7.4);
  brick(K, mul(C.brick, 1.04)); wall(K, -hw, hw, 0, H, [door, rose], [0.85, 1, 0.95]);

  // ---- great door ----
  const dw = 3.5, dh = 8.4, rec = 1.15;
  trim(K, C.concreteDark);
  for (const s of [-1, 1]) K.face([[s * dw, 0, 0], [s * dw, 0, -rec], [s * dw, dh, -rec], [s * dw, dh, 0]], [-s, 0, 0], [0.9, 0.5, 0.5, 0.9]);
  K.face([[-dw, dh, 0], [dw, dh, 0], [dw, dh, -rec], [-dw, dh, -rec]], [0, -1, 0], 0.5);
  K.mat([1, 1, 1], 'plain', PX.hollow); K.phase = 1;
  K.grid(6, 6, (u, v) => [(-1 + 2 * u) * dw, v * dh, -rec - 0.03, 0.5 + 1.8 * Math.max(0, 1 - Math.hypot(u - 0.5, v - 0.3) * 2)], {});
  K.phase = 0;
  // silhouettes of machinery inside
  plain(K, 0x1a1620);
  const sz = -rec + 0.03, sil = (pts) => K.extrude(pts, sz, sz + 0.02, { b: 0, back: false });
  sil([[-3.5, 0], [-3.5, 2.6], [-2.8, 2.6], [-2.8, 3.4], [-2.2, 3.4], [-2.2, 1.8], [-1.2, 1.8], [-1.0, 1.2], [0.6, 1.2], [0.8, 0]]);
  sil([[1.3, 0], [1.3, 1.6], [1.7, 1.6], [1.8, 2.8], [2.0, 2.8], [2.1, 1.6], [2.5, 1.6], [2.6, 2.8], [2.8, 2.8], [2.9, 1.6], [3.5, 1.6], [3.5, 0]]);
  for (const x of [-0.6, 0.9]) sil([[x - 0.08, 0], [x + 0.08, 0], [x + 0.08, 5], [x - 0.08, 5]]);
  sil([[-3.5, 3.9], [3.5, 3.9], [3.5, 4.15], [-3.5, 4.15]]);
  sil([[-0.1, 4], [0, 4], [0, 2.9], [-0.1, 2.9]]); sil([[-0.3, 2.9], [0.2, 2.9], [-0.05, 2.5]]);
  // roller shutter, jammed half open and buckled
  K.mat(0x6a7c84, 'plain', PX.sheet); K.phase = 0.6;
  for (let i = 0; i < 9; i++) {
    const y = dh - 0.3 - i * 0.42, sagY = i > 5 ? (i - 5) * 0.12 : 0;
    K.rbox(0, y - sagY, -0.6, dw * 2, 0.4, 0.12, 0, 0, -sagY * 0.25, { b: 0.03 });
  }
  K.mat(C.ochre, 'plain', PX.hazard); K.phase = 0.6; K.rbox(0, dh - 0.3 - 9 * 0.42 - 0.45, -0.6, dw * 2, 0.35, 0.16, 0, 0, -0.12, { b: 0 });
  K.phase = 0;
  // portal surround
  trim(K);
  for (const s of [-1, 1]) { K.box(s * (dw + 0.45), dh / 2, 0.2, 0.9, dh, 0.6, { b: 0.06 }); K.box(s * (dw + 0.45), 0.5, 0.3, 1.2, 1.0, 0.8, { b: 0.06 }); }
  K.box(0, dh + 0.45, 0.25, dw * 2 + 2.4, 0.9, 0.8, { b: 0.06 });
  K.box(0, dh + 1.0, 0.3, dw * 2 + 3, 0.25, 1.0, { b: 0.05 });

  // ---- round window ----
  const cy = rose.y, R = 3.7;
  brick(K, mul(C.brick, 1.04));
  const n = seg(32, 20);
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * TAU, a1 = ((i + 1) / n) * TAU;
    const sq = (a) => { const c = Math.cos(a), s = Math.sin(a), m = Math.max(Math.abs(c), Math.abs(s)); return [(c / m) * R, cy + (s / m) * R, 0]; };
    const ci = (a, zz = 0) => [Math.cos(a) * R, cy + Math.sin(a) * R, zz];
    K.face([ci(a0), ci(a1), sq(a1), sq(a0)], [0, 0, 1]);
    const corner = Math.floor((a0 + PI / 4) / HP) !== Math.floor((a1 + PI / 4) / HP);
    if (corner) { const ca = Math.floor((a1 + PI / 4) / HP) * HP - PI / 4; K.face([ci(a1), sq(a1), sq(ca)], [0, 0, 1]); K.face([ci(a0), ci(a1), sq(ca)], [0, 0, 1]); }
  }
  trim(K, C.concreteDark);
  K.push(0, cy, 0, 0, HP); K.lathe(0, -1.1, 0, [[R, 1.1, 0.9], [R, 0, 0.5]], n); K.pop();
  K.mat([1, 1, 1], 'plain', PX.hollow); K.phase = 1;
  { const c = K.v(0, cy, -1.1, 0, 0, 1, 0, 0, 2.4); let p0 = -1; for (let i = 0; i <= n; i++) { const a = (i / n) * TAU, q = K.v(Math.cos(a) * R, cy + Math.sin(a) * R, -1.1, 0, 0, 1, 0, 0, 0.6); if (i) K.otri(c, p0, q); p0 = q; } }
  K.phase = 0;
  // glass sectors, many gone
  for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) {
    if (K.R() < (i > 2 && i < 8 ? 0.75 : 0.35)) continue;
    const a0 = (i / 16) * TAU, a1 = ((i + 1) / 16) * TAU, r0 = j ? 2.4 : 1.2, r1 = j ? R : 2.4;
    plain(K, K.vary(j ? C.glass : 0xc8a860, 0.2), PX.glass);
    K.face([[Math.cos(a0) * r0, cy + Math.sin(a0) * r0, -0.7], [Math.cos(a0) * r1, cy + Math.sin(a0) * r1, -0.7], [Math.cos(a1) * r1, cy + Math.sin(a1) * r1, -0.7], [Math.cos(a1) * r0, cy + Math.sin(a1) * r0, -0.7]], [0, 0, 1]);
  }
  steel(K, 0x3e4a50, 0.3);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; if (i === 5) continue; strut(K, [Math.cos(a) * 1.2, cy + Math.sin(a) * 1.2, -0.65], [Math.cos(a) * R, cy + Math.sin(a) * R, -0.65], 0.1); }
  K.torus(0, cy, -0.65, 2.4, 0.07, n, 4); K.torus(0, cy, -0.65, 1.2, 0.1, 20, 4);
  trim(K);
  K.push(0, cy, 0, 0, HP); K.lathe(0, -0.1, 0, [[R + 0.75, 0], [R + 0.75, 0.35], [R + 0.5, 0.55], [R + 0.1, 0.55], [R - 0.05, 0.3], [R - 0.05, 0]], n); K.pop();
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + PI / 8; K.rbox(Math.cos(a) * (R + 0.45), cy + Math.sin(a) * (R + 0.45), 0.3, 1.0, 0.6, 0.5, 0, 0, a, { b: 0.05 }); }
  // charged emblem in front of the window
  steel(K, C.iron, 0.2); disc(K, 0, cy, -0.3, 1.75, 0.3, 24);
  steel(K, C.copper, -0.6); K.torus(0, cy, 0.05, 1.8, 0.16, 28, 6);
  glow(K, C.volt, PX.charge, 0.3); K.extrude(boltPts(3.0, 0, cy), 0, 0.25, { b: 0.05 });
  K.phase = 0;
  P.glows.push({ p: K.world(0, cy, 0.8).toArray(), col: C.volt, size: 5, k: 0.5 });
  P.glows.push({ p: K.world(0, 2.2, 0.6).toArray(), col: 0xffb040, size: 5.5, k: 0.45 });
  P.anchors.rose = K.world(0, cy, 0.3).toArray();

  // name band
  steel(K, C.iron, 0.3); K.box(0, 19.6, 0.15, 10.4, 1.7, 0.3, { b: 0.05 });
  P.sign('name', 0, 19.6, 0.32, 10, 1.4);

  // fluted piers
  for (const s of [-1, 1]) {
    brick(K, mul(C.brick, 0.95)); K.box(s * (hw - 0.5), H / 2 + 1, 0.25, 1.6, H + 2, 0.9, { b: 0.06 });
    trim(K); for (const o of [-0.45, 0, 0.45]) bx(K, s * (hw - 0.5) + o, H / 2 + 1, 0.75, 0.2, H - 1, 0.2);
    K.box(s * (hw - 0.5), 0.8, 0.35, 2.0, 1.6, 1.2, { b: 0.06 });
    K.box(s * (hw - 0.5), H + 2.2, 0.25, 1.9, 0.5, 1.3, { b: 0.06 });
    const t = insulator(K, s * (hw - 0.5), H + 2.45, 0.25, 0.5, 2.2, 6, C.ceramic2);
    glow(K, C.volt); K.ball(s * (hw - 0.5), t + 0.4, 0.25, 0.5, 0.5, 0.5, 10, 8); K.phase = 0;
    (P.anchors.piers ||= []).push(K.world(s * (hw - 0.5), t + 0.4, 0.25).toArray());
    // wall lamps beside the door
    const ph = K.R();
    steel(K, C.iron); strut(K, [s * 4.9, 6.2, 0.3], [s * 4.9, 6.2, 1.0], 0.1);
    K.lathe(s * 4.9, 5.9, 1.0, [[0.4, 0], [0.1, 0.35], [0, 0.36]], 8);
    glow(K, 0xffd890, PX.flicker, ph); K.ball(s * 4.9, 5.85, 1.0, 0.2, 0.2, 0.2, 8, 6); K.phase = 0;
    P.lamps.push({ p: K.world(s * 4.9, 5.75, 1.0).toArray(), ph, col: 0xffd890, size: 1.6 });
  }
  ivy(K, -5.2, 0.5, 11, 2.6, 0.9, { s: 0.42, d: 5 });
  ivy(K, 3.2, 9.4, 2.2, 3, 0.85, { s: 0.35, d: 6, hang: true });
  for (let i = 0; i < 5; i++) vine(K, 1.6 + i * 0.5, 8.5, 0.7, K.rnd(1.2, 3.4), 0.3);
  K.pop();

  // stepped crown
  trim(K); K.box(0, H, z - d / 2, hw * 2 + 0.8, 0.7, d + 0.8, { b: 0.08 });
  brick(K); K.box(0, H + 1.6, z - d / 2, hw * 2 - 2.4, 2.8, d - 2, { b: 0.06 });
  trim(K); K.box(0, H + 3.1, z - d / 2, hw * 2 - 1.8, 0.4, d - 1.4, { b: 0.06 });
  for (let i = -3; i <= 3; i++) bx(K, i * 1.3, H + 1.6, z - 0.95, 0.35, 2.4, 0.3);
  brick(K, C.brickDark); K.box(0, H + 4.3, z - d / 2, 5, 2.2, 4.4, { b: 0.06 });
  trim(K); K.box(0, H + 5.5, z - d / 2, 5.5, 0.4, 4.9, { b: 0.06 });
  // crowning coil
  const cz = z - d / 2, t = insulator(K, 0, H + 5.7, cz, 1.1, 3.5, 7);
  steel(K, C.copper, -0.6); ring(K, 0, t + 0.5, cz, 1.8, 0.55, seg(24, 14), 8);
  K.cyl(0, t, cz, 0.4, 0.1, 5, 8, { b: 0 });
  glow(K, C.volt); K.ball(0, t + 5, cz, 0.55, 0.55, 0.55, 10, 8); K.phase = 0;
  P.anchors.crown = K.world(0, t + 5, cz).toArray();
  P.glows.push({ p: P.anchors.crown, col: C.volt, size: 5, k: 0.6 });
  // side slits of the tower
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    K.push(s * hw, 0, z - 2.2 - i * 2.4, s * HP);
    K.mat([1, 1, 1], 'plain', PX.hollow); K.phase = 0.5; quadZ(K, -0.5, 14.5, 0.5, 19.5, 0.02); K.phase = 0;
    trim(K); bx(K, 0, 14.4, 0.1, 1.5, 0.3, 0.3); bx(K, 0, 19.6, 0.1, 1.5, 0.3, 0.3);
    K.pop();
  }
}

/** Barrel-vaulted roof over one wing; `ruin` tears open the far end. */
function vault(P, x0, x1, y, hd, ruin) {
  const { K } = P, rise = 3.2, L = x1 - x0, span = hd - 0.6;
  const at = (u, v, lift = 0) => { const a = (v - 0.5) * PI; return [x0 + u * L, y + Math.cos(a) * rise + lift, Math.sin(a) * span]; };
  const nb = 6, nv = 10;
  const gone = (i, j) => ruin && ((i >= 3 && j > 1 && j < 9 && !(i === 3 && (j < 4 || j > 7))) || (i === 2 && j > 4 && j < 7));
  K.mat(0x6f8a86, 'plain', PX.sheet); K.phase = 0.7;
  for (let i = 0; i < nb; i++) for (let j = 0; j < nv; j++) {
    if (gone(i, j)) continue;
    const u0 = i / nb, u1 = (i + 1) / nb, v0 = j / nv, v1 = (j + 1) / nv;
    const skyl = j === 3 || j === 6;
    if (skyl && !(ruin && i > 1)) plain(K, C.glass, PX.glass); else { K.mat(K.vary(0x6f8a86, 0.08), 'plain', PX.sheet); K.phase = 0.7; }
    K.grid(1, 2, (u, v) => at(u0 + (u1 - u0) * u, v0 + (v1 - v0) * v), { flip: true, two: ruin });
  }
  K.phase = 0;
  // trusses
  for (let i = 0; i <= nb; i++) {
    const u = i / nb, pts = []; for (let j = 0; j <= 10; j++) pts.push(at(u, j / 10, 0.05));
    steel(K, C.iron, 0.7);
    if (ruin && i === 5) { K.tube(pts.slice(0, 5), 0.16, 4); K.tube([pts[10], pts[9], [pts[8][0] + 0.8, pts[8][1] - 1.5, pts[8][2]]], 0.16, 4); continue; }
    K.tube(pts, 0.14, 4);
    if (ruin && i >= 3) { strut(K, at(u, 0), at(u, 1), 0.2); for (let j = 1; j < 5; j++) { strut(K, at(u, j / 5), at(u, j / 5 - 0.1, -rise * Math.cos((j / 5 - 0.6) * PI)), 0.1); } }
  }
  if (ruin) {
    steel(K, C.iron, 0.7);
    for (const v of [0.3, 0.5, 0.7]) strut(K, at(0.5, v), at(v === 0.5 ? 0.72 : 0.85, v), 0.14);
    // a sheet hanging loose
    K.mat(0x6f8a86, 'plain', PX.sheet); K.phase = 1;
    const p = at(0.55, 0.75); K.rbox(p[0] + 1, p[1] - 1.2, p[2], 2.2, 0.06, 2.6, 0.9, 0.3, 0.3, { b: 0 }); K.phase = 0;
    plain(K, 0x1a1a24); K.face([[x0 + L * 0.3, y - 0.5, -span], [x1, y - 0.5, -span], [x1, y - 0.5, span], [x0 + L * 0.3, y - 0.5, span]], [0, 1, 0]);
    // a tree has taken root inside
    sapling(K, x0 + L * 0.72, y - 1, 1.5, 7.5, 0.45);
  }
  // end gables
  for (const [u, s] of [[0, -1], [1, 1]]) {
    if (ruin && s > 0) continue;
    brick(K); const pts = []; for (let j = 0; j <= 10; j++) pts.push(at(u, j / 10));
    K.face(pts, [s, 0, 0]);
  }
  for (let i = 0; i < cnt(5); i++) { const p = at(K.rnd(0.05, ruin ? 0.4 : 0.95), K.pick([0.08, 0.92])); clump(K, p[0], p[1] + 0.3, p[2], K.rnd(0.8, 1.5), 0.7, 1, 0.4); }
}

export function buildHall(P, hall) {
  const { K } = P, hw = hall.w / 2, hd = hall.d / 2, H = 13, TH = 21.5;
  K.push(hall.x, P.hallY, hall.z);
  // foundation down into the water
  conc(K, C.concreteDark); K.phase = 0;
  K.box(0, -3, -0.2, hw * 2 + 1.2, 6.2, hd * 2 + 1.0, { b: 0.1 });
  for (let x = -hw; x <= hw; x += 4.5) bx(K, x, -2.5, -hd - 0.9, 1.2, 5, 1.2);

  const fz = hd - 0.9; // front wall plane; the tower steps forward of it
  const wing = hw - 6.2, wc = 6.2 + wing / 2, depth = fz + hd, zc = (fz - hd) / 2;
  // cores
  brick(K, C.brickDark);
  for (const s of [-1, 1]) bx(K, s * wc, (H - 0.6) / 2, zc, wing - 1.4, H - 0.6, depth - 1.4);
  bx(K, 0, H / 2, -hd + 2.4, 12.4, H, 4);

  for (const s of [-1, 1]) {
    // front
    K.push(s * wc, 0, fz);
    facade(P, wing / 2, H, 2, { lit: (i) => ((s < 0) === (i === 1) ? 0.9 : 0.3) });
    if (s < 0) { ivy(K, -wing / 2 + 1.2, 0.5, 12, 3.6, 0.55, { s: 0.45, d: 4.5 }); ivy(K, 0.2, 0.5, 5, 2.2, 0.55, { s: 0.4, d: 5, autumn: 0.5 }); }
    else { ivy(K, wing / 2 - 1.5, 6, 7.5, 4, 0.55, { s: 0.45, d: 4.5, hang: true }); ivy(K, 0, 0.5, 6, 2, 0.55, { s: 0.4, d: 5 }); for (let i = 0; i < 6; i++) vine(K, 1 + i * 0.8, H + 0.8, 0.7, K.rnd(2, 6), 0.38); }
    // downpipes
    pipe(K, [[s * (wing / 2 - 0.9), H - 0.5, 0.5], [s * (wing / 2 - 0.9), 2.4, 0.5], [s * (wing / 2 - 0.9), 2.0, 0.9]], 0.16, C.tealDark, { n: 6 });
    K.pop();
    // outer end
    K.push(s * hw, 0, zc, s * HP);
    facade(P, depth / 2, H, 2, { lit: () => 0.6 });
    ivy(K, s < 0 ? 3.5 : -4, 0.5, 10, 3.4, 0.55, { s: 0.45, d: 4, autumn: s < 0 ? 0.25 : 0 });
    if (s < 0) {
      // emblem facing the mainland
      steel(K, C.iron, 0.3); disc(K, 0, H + 1.6, -0.2, 2.3, 0.5, 24);
      steel(K, C.copper, -0.6); K.torus(0, H + 1.6, 0.35, 2.3, 0.2, 28, 6);
      glow(K, C.volt, PX.charge, 0.6); K.extrude(boltPts(3.6, 0, H + 1.6), 0.3, 0.6, { b: 0.05 }); K.phase = 0;
      P.glows.push({ p: K.world(0, H + 1.6, 1.2).toArray(), col: C.volt, size: 4.5, k: 0.5 });
      trim(K); K.box(0, H + 0.3, -0.3, 5.5, 1.4, 0.8, { b: 0.06 });
    }
    K.pop();
    // roof deck and vault
    conc(K, C.concreteDark); bx(K, s * wc, H - 0.3, zc, wing, 0.4, depth);
    K.push(0, 0, zc); vault(P, s < 0 ? -hw + 0.6 : 6.2, s < 0 ? -6.2 : hw - 0.6, H + 0.4, depth / 2, s > 0); K.pop();
  }
  // back
  K.push(0, 0, -hd, PI); facade(P, hw, H, 6, { lite: true }); K.pop();
  tower(P, hd - 0.6, TH);

  // stacks
  P.anchors.stacks = [
    stack(P, -10.5, H - 1, -3.8, 32, 2.5),
    stack(P, 10, H - 1, -3.8, 32, 2.5),
    stack(P, -15.6, H - 1, -3.6, 22, 1.7, { broken: true, col: 0xc8b8a4 }),
  ];

  // busbar gantry on the west roof, feeding the lines outside
  steel(K, 0x9aa0aa, 0.5);
  const gx = -hw + 2.5;
  for (const z of [-0.5, 4.5]) { strut(K, [gx, H, z], [gx, H + 8, z], 0.3); strut(K, [gx + 2, H, z], [gx, H + 5, z], 0.18); }
  strut(K, [gx, H + 8, -1], [gx, H + 8, 5], 0.35);
  P.anchors.bus = [0.3, 2, 3.7].map((z) => K.world(...hanger(K, gx, H + 7.9, z, 1.3, 0.22)).toArray());

  // big intake pipes leaving the front of the wings
  for (const s of [-1, 1]) {
    const x = s * (hw - 1.6);
    pipe(K, [[x, 7.5, fz - 0.2], [x, 7.5, hd + 0.2], [x, -0.5, hd + 0.2]], 0.45, s < 0 ? C.teal : C.red, { wear: 0.6 });
  }
  // rubble at the foot of the ruined wing
  rubble(K, hw + 1.5, -0.3, 2, 2.4, 12); rubble(K, hw - 3, 0, hd + 0.6, 1.0, 6);
  for (const x of [-16, -11.5, 11, 15.5]) shrub(K, x, 0, hd + 0.5, K.rnd(0.7, 1.1));
  K.pop();
  return { top: P.hallY + TH };
}
