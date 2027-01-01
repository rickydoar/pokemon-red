import * as THREE from 'three';
import { C, FX, PI, HP, TAU, seg, mul, part } from './kit.js';
import { art, plate, indicator } from './art.js';
import { SIDES } from './layout.js';
import { LOW } from './shell.js';
import { namePlate, wp } from './props.js';

// Stairs, lifts, warp pads and Card Key shutters.

const sideOf = (r, x, z) => {
  const d = { n: z - r.z0, s: r.z1 - z, w: x - r.x0, e: r.x1 - x };
  return Object.keys(d).sort((a, b) => d[a] - d[b])[0];
};
const fixedOf = (r, side) => ({ n: r.z0, s: r.z1, w: r.x0, e: r.x1 })[side];

/** Reserve openings in the shell for portals and the express lift. */
export function planCuts(L, F, order) {
  L.cuts = []; L.busy = []; L.ways = [];
  for (const r of L.rooms) {
    r.panels = [];
    for (const p of r.portals) {
      const side = sideOf(r, p.x, p.z), S = SIDES[side], fixed = fixedOf(r, side), horiz = !!S.nz, a = horiz ? p.x : p.z;
      const to = order.indexOf(p.to), up = to > F.level, out = to < 0;
      const kind = out ? 'exit' : r.kind === 'lift' ? 'lift' : 'stairs';
      const hw = kind === 'lift' ? 2.6 : kind === 'exit' ? 3.2 : 2.2, depth = kind === 'lift' ? 3.2 : kind === 'exit' ? 3 : 5.5;
      const x = horiz ? a : fixed, z = horiz ? fixed : a;
      const ex = x + S.nx * depth, ez = z + S.nz * depth;
      const hole = horiz ? [a - hw, Math.min(z, ez), a + hw, Math.max(z, ez)] : [Math.min(x, ex), a - hw, Math.max(x, ex), a + hw];
      L.cuts.push({ side, fixed, a0: a - hw, a1: a + hw, hole });
      L.busy.push(hole);
      if (side === 'n') r.takeFace(a - hw - 0.3, a + hw + 0.3);
      L.ways.push({ r, p, side, x, z, ry: S.ry, kind, up, hw, depth, to });
    }
    const lift = r.spot('liftHome');
    if (lift) {
      const side = sideOf(r, lift.x, lift.z), S = SIDES[side], fixed = fixedOf(r, side), horiz = !!S.nz, a = horiz ? lift.x : lift.z;
      const x = horiz ? a : fixed, z = horiz ? fixed : a, hw = 2.0, depth = 3.6, ex = x + S.nx * depth, ez = z + S.nz * depth;
      const hole = horiz ? [a - hw, Math.min(z, ez), a + hw, Math.max(z, ez)] : [Math.min(x, ex), a - hw, Math.max(x, ex), a + hw];
      L.cuts.push({ side, fixed, a0: a - hw, a1: a + hw, hole }); L.busy.push(hole);
      L.express = { r, x, z, ry: S.ry, side, spot: lift };
    }
  }
}

export function buildWays(B, L, F) {
  for (const w of L.ways) {
    B.at(w.x, 0, w.z, w.ry, () => {
      if (w.kind === 'exit') entrance(B, w);
      else if (w.kind === 'lift') liftBank(B, w, F);
      else if (w.up) stairsUp(B, w, F);
      else stairsDown(B, w, F);
    });
    const S = SIDES[w.side];
    w.r.paint.push((P) => {
      const cx = w.x - S.nx * 1.3, cz = w.z - S.nz * 1.3, a = w.hw * 2, b = 2.6;
      P.rug(cx, cz + (S.nz > 0 ? 0.3 : 0), S.nz ? a : b, S.nz ? b + 0.6 : a, w.kind === 'exit' ? '#2c4a80' : F.rug || '#3d6299', '#e0b860', { r: 0.1 });
      // the destination beside the mat, clear of the portal marker
      if (w.tag) { P.rug(w.tag, w.z - 1.0, 2.9, 1.5, '#1c2440', '#e0b860', { r: 0.2, lw: 0.06 }); P.label('▼ ' + F.nos[w.to], w.tag, w.z - 0.95, 0.95, '#ffe08a'); }
    });
    if (!w.up && w.kind !== 'exit' && w.side === 's') {
      const off = w.hw + 1.9, r = w.r;
      w.tag = r.x1 - w.x > w.x - r.x0 ? w.x + off : w.x - off;
      r.zone([w.tag - 1.5, w.z - 1.9, w.tag + 1.5, w.z], 'tag'); (r.clean ||= []).push([w.tag, w.z - 1, 1]);
    }
  }
  if (L.express) expressLift(B, L.express, F);
  for (const r of L.rooms) { const s = r.spot('lift'); if (s && r.kind !== 'lift') staffLift(B, r, s, F); }
}

// All built in a frame on the wall line: +Z into the room, -Z outward.

function chevrons(B, z, col = 0x80c8ff, w = 1.6) {
  // flow toward -Z
  B.fxFlat(6, 0, 0.03, z, w / 2, 0.8, col, 0.9, 3);
}

function entrance(B, w) {
  const K = B.K, hw = w.hw;
  // vestibule with a revolving door, cut low like the wall around it
  K.m(0xc8ccd4, FX.marble); K.box(0, -0.1, -1.5, hw * 2, 0.2, 3, { b: 0 });
  B.at(0, 0, 1.0, -w.ry, () => B.flat(art('exitmat'), 0, 0.015, 0, 3.6, 1.35, 0, 1));
  for (const s of [-1, 1]) {
    K.gl(C.white); K.b(s * (hw + 0.1), 0, -1.4, 0.5, 1.3, 3.2, 0.05, { ao: 0.3 });
    K.gl(C.navy); K.b(s * (hw + 0.1), 1.3, -1.4, 0.58, 0.1, 3.28, 0.03);
    K.au(); K.q(s * (hw + 0.1), 1.05, -1.4, 0.53, 0.08, 3.23);
    K.e(0x60f0a0, 1.6); K.b(s * (hw + 0.1), 1.4, 0, 0.3, 0.12, 0.3, 0.03);
    // side sliding doors
    B.glass([[s * 1.7, 0, -1.6], [s * (hw - 0.15), 0, -1.6], [s * (hw - 0.15), 1.25, -1.6], [s * 1.7, 1.25, -1.6]]);
    K.au(); K.box(s * ((hw + 1.55) / 2), 1.25, -1.6, hw - 1.85, 0.07, 0.08, { b: 0 });
  }
  // revolving door drum
  const R = 1.55, cz = -1.6;
  K.au(); for (const a0 of [-0.9, PI - 0.9]) {
    K.lathe(0, 0, cz, [[R, 1.2], [R, 1.3]], 10, { a0, arc: 1.8 });
    B.G.c = [0.75, 0.9, 1]; B.G.lathe(0, 0, cz, [[R, 0], [R, 1.25]], 10, { a0, arc: 1.8 });
    for (const a of [a0, a0 + 1.8]) K.cyl(Math.cos(a) * R, 0, cz + Math.sin(a) * R, 0.06, 0.06, 1.3, 6);
  }
  K.mt(C.slate); K.fdisc(0, 0.01, cz, R, 28);
  K.au(); K.cyl(0, 0, cz, 0.08, 0.08, 1.3, 8);
  for (let i = 0; i < 4; i++) {
    const a = i * HP + 0.6, ex = Math.cos(a) * R, ez = cz + Math.sin(a) * R;
    B.glass([[0, 0.05, cz], [ex, 0.05, ez], [ex, 1.2, ez], [0, 1.2, cz]]);
    K.au(); K.beam([0, 1.2, cz], [ex, 1.2, ez], 0.06, 0.06, { b: 0 });
  }
  // forecourt steps
  for (let i = 0; i < 4; i++) { const top = -0.24 * (i + 1); K.m(mul(0xd8d4cc, 1 - i * 0.05), 0, 'stone'); K.box(0, top - 0.6, -3.3 - i * 0.6, hw * 2 + 1 + i * 0.6, 1.2, 0.62, { b: 0.02 }); }
  for (const s of [-1, 1]) K.box(s * (hw + 0.1), -0.6, -1.5, 0.5, 1.2, 3, { b: 0 });
  B.pool(0, 0.03, -1.2, 4, 2.5, 0xfff0d0, 0.18);
}

function stairsUp(B, w, F) {
  const K = B.K, hw = w.hw, n = 14, run = 0.36, rise = 0.2, sw = hw * 2 - 0.5;
  for (let i = 0; i < n; i++) {
    const y = (i + 1) * rise, z = -0.1 - (i + 0.5) * run;
    K.m(i % 2 ? 0xdfe4ea : 0xd2d8e0, FX.marble); K.b(0, 0, z, sw, y, run, 0.015, { ao: 0.35 });
    K.au(); K.top(0, y + 0.004, z + run / 2 - 0.05, sw, 0.06);
    if (i % 3 === 1) { K.acc(1.2); for (const s of [-1, 1]) K.q(s * (sw / 2 - 0.02), y + 0.25, z, 0.04, 0.06, 0.25); }
  }
  const top = n * rise, end = -0.1 - n * run;
  K.m(0xd2d8e0, FX.marble); K.b(0, 0, end - 0.6, sw, top, 1.2, 0.01);
  K.m(0x8a94a8); K.box(0, -Math.min(F.drop, 30) / 2, end / 2 - 0.75, hw * 2 + 0.3, Math.min(F.drop, 30), -end + 1.5, { b: 0, skip: 'y' });
  // stairwell
  const H = 5.2;
  for (const s of [-1, 1]) {
    K.m(C.pearl); K.b(s * (hw - 0.1), 0, end / 2 - 0.6, 0.3, H - 0.6 + 0.0, -end + 1.2, 0.02, { ao: 0.3 });
    K.gl(C.navy); K.b(s * (hw - 0.1), H - 0.6, end / 2 - 0.6, 0.4, 0.12, -end + 1.3, 0.03);
    K.au(); K.rod([s * (sw / 2 - 0.12), 1.0, 0], [s * (sw / 2 - 0.12), top + 0.9, end], 0.045, 0.045, 6);
    K.gl(C.white); K.b(s * (hw + 0.05), 0, 0.05, 0.6, H, 0.7, 0.05, { ao: 0.25 });
    K.au(); K.q(s * (hw + 0.05), 1.0, 0.05, 0.63, 0.1, 0.73);
  }
  K.m(C.mist); K.b(0, 0, end - 1.35, hw * 2 + 0.1, H, 0.3, 0.02);
  K.e(0xfff0d8, 0.9, FX.soft); K.fr(0, top + 1.1, end - 1.19, 2.2, 2.2);
  // header
  K.gl(C.navy); K.box(0, H - 0.55, 0.05, hw * 2 + 0.7, 1.1, 0.72, { b: 0.05 });
  K.au(); K.q(0, H - 1.14, 0.05, hw * 2 + 0.72, 0.07, 0.74);
  B.decal(plate('UP TO ' + (F.nos[w.to] || ''), { arrow: '▲' }), 0, H - 0.55, 0.42, 4.2, 0.945, 1, 1.15);
  // the same number across the landing, where the high camera sees it best
  B.at(0, top + 0.01, end - 0.6, 0, () => B.flat(indicator(F.nos[w.to] || '', true), 0, 0, 0, 2.6, 0.98, 1, 1.2));
  B.card([[-1.6, top + 2, end - 1.1], [1.6, top + 2, end - 1.1], [1.8, 0.1, 0.5], [-1.8, 0.1, 0.5]], 0xfff0d0, 1, 0.12);
  chevrons(B, 1.3, 0xffd070);
}

function stairsDown(B, w, F) {
  const K = B.K, hw = w.hw, n = 12, run = 0.36, sw = hw * 2 - 0.5, len = n * run + 1.0;
  for (let i = 0; i < n; i++) {
    const y = -(i + 1) * 0.22, z = -(i + 0.5) * run, k = Math.max(0.12, 1 - i * 0.085);
    K.m(mul(0xc8d0dc, k)); K.face([[-sw / 2, y, z + run / 2], [sw / 2, y, z + run / 2], [sw / 2, y, z - run / 2], [-sw / 2, y, z - run / 2]], [0, 1, 0], [0.55, 0.55, 1, 1]);
    K.fr(0, y + 0.11, z + run / 2, sw, 0.22, 0.5);
    K.m(mul(C.gold, k), FX.metal); K.top(0, y + 0.004, z - run / 2 + 0.04, sw, 0.06);
    if (i % 3 === 1) { K.acc(1.3); for (const s of [-1, 1]) K.box(s * (sw / 2 - 0.03), y + 0.5, z, 0.04, 0.08, 0.3, { b: 0 }); }
  }
  K.m(0x1a2030); K.top(0, -n * 0.22 - 0.02, -len / 2, sw, len);
  K.m(0x8a94a8); K.box(0, -18, -len / 2, hw * 2, 30, len + 0.4, { b: 0, skip: 'y' });
  K.e(0x80b8ff, 0.5, FX.soft); K.top(0, -n * 0.22 + 0.01, -len + 0.4, 2, 0.5);
  for (const s of [-1, 1]) {
    K.m(0x9aa6b8); K.box(s * (hw - 0.12), -1.3, -len / 2, 0.26, 3.8, len, { b: 0, ao: 0.85 });
    K.gl(C.white); K.box(s * (hw - 0.12), LOW + 0.08, -len / 2, 0.4, 0.1, len, { b: 0.02 });
    B.glass([[s * (hw - 0.12), LOW + 0.1, 0], [s * (hw - 0.12), LOW + 0.1, -len], [s * (hw - 0.12), 1.15, -len], [s * (hw - 0.12), 1.15, 0]]);
    K.au(); K.box(s * (hw - 0.12), 1.15, -len / 2, 0.08, 0.07, len, { b: 0.01 });
    K.rod([s * (sw / 2 - 0.1), 0.95, 0], [s * (sw / 2 - 0.1), 0.95 - n * 0.22, -n * run], 0.04, 0.04, 6);
    newel(B, s * (hw + 0.15), 0.1, w, F);
  }
  K.m(C.mist); K.box(0, -1.3, -len - 0.1, hw * 2, 3.8, 0.25, { b: 0, ao: 0.6 });
  K.gl(C.white); K.box(0, LOW + 0.08, -len - 0.1, hw * 2 + 0.2, 0.1, 0.4, { b: 0.02 });
  K.au(); K.top(0, 0.012, 0.08, sw, 0.16);
  chevrons(B, 1.3, 0xffd070);
}
function newel(B, x, z, w, F) {
  const K = B.K; K.gl(C.white); K.b(x, 0, z, 0.6, 1.2, 0.6, 0.05, { ao: 0.3 });
  K.gl(C.navy); K.b(x, 1.2, z, 0.68, 0.1, 0.68, 0.03);
  K.au(); K.q(x, 0.95, z, 0.63, 0.07, 0.63);
  // sign readable from the camera whichever way the frame turns
  B.at(x, 0, z, -w.ry, () => B.flat(indicator(F.nos[w.to] || '', w.up), 0, 1.31, 0, 0.6, 0.3, 1, 1.3));
}

/** One elevator front on z = 0. */
export function liftDoor(B, x, o = {}) {
  const K = B.K, w = o.w || 2.2, h = o.h || 2.8, trim = o.trim || C.gold, open = o.open ?? 0;
  K.m(o.surround || C.navy, FX.marble); K.b(x, 0, -0.1, w + 1.0, h + 0.9, 0.4, 0.04, { ao: 0.2 });
  K.au(trim); for (const s of [-1, 1]) K.b(x + s * (w / 2 + 0.1), 0, 0.12, 0.2, h + 0.2, 0.16, 0.03);
  K.box(x, h + 0.1, 0.12, w + 0.4, 0.2, 0.16, { b: 0.03 });
  if (open > 0) {
    K.e(0xffe2b0, 0.95, FX.soft); K.face([[x - w / 2, 0, 0.11], [x + w / 2, 0, 0.11], [x + w / 2, h, 0.11], [x - w / 2, h, 0.11]], [0, 0, 1], [0.7, 0.7, 1.15, 1.15]);
    K.e(0xc89858, 0.8, FX.soft); K.fr(x, 1.0, 0.115, w, 0.06); K.fr(x, 0.25, 0.115, w, 0.5, 0.6);
    for (const s of [-1, 1]) K.fr(x + s * w * 0.18, h / 2, 0.115, 0.03, h, 0.8);
  }
  const lw = (w / 2) * (1 - open);
  for (const s of [-1, 1]) {
    K.mt(o.leaf || 0xd8dce4); K.box(x + s * (w / 2 - lw / 2), h / 2, 0.15, lw - 0.03, h, 0.06, { b: 0.01 });
    if (lw > 0.5) { K.m(C.gold, FX.gloss); const m = x + s * (w / 2 - lw / 2); K.fr(m, h / 2, 0.185, 0.06, h - 0.5); K.fr(m, h * 0.5, 0.186, lw - 0.3, 0.06); K.rbox(m, h / 2, 0.19, 0.36, 0.36, 0.02, 0, 0, PI / 4, { b: 0 }); }
  }
  K.m(C.black); K.box(x, h + 0.52, 0.12, 1.2, 0.46, 0.06, { b: 0.01 });
  B.decal(indicator(o.no || '1F', o.up ?? true, o.col), x, h + 0.52, 0.155, 1.1, 0.41, 1, 1.3);
  // call buttons
  K.au(trim); K.box(x + w / 2 + 0.36, 1.25, 0.12, 0.18, 0.42, 0.05, { b: 0.01 });
  K.e(o.lamp || 0xffd070, 1.8); for (const s of [-1, 1]) K.zc(x + w / 2 + 0.36, 1.25 + s * 0.09, 0.14, 0.045, 0.02, 8);
}

function liftBank(B, w, F) {
  const K = B.K, no = F.nos[w.to] || F.no;
  if (w.side === 'n') {
    const hw = w.hw;
    K.m(C.pearl); K.b(0, 0, -1.75, hw * 2, 4.8, 2.9, 0.03, { ao: 0.2 });
    K.m(0x8a94a8); K.box(0, -15, -1.6, hw * 2, 30, 3.2, { b: 0, skip: 'y' });
    K.gl(C.navy); K.b(0, 4.8, -1.6, hw * 2 + 0.2, 0.16, 3.4, 0.04);
    K.m(C.navy, FX.marble); K.b(0, 0, -0.2, hw * 2 + 0.4, 4.8, 0.4, 0.04);
    B.at(0, 0, 0.1, 0, () => liftDoor(B, 0, { w: 2.6, h: 3.0, open: 0.62, no, up: w.up }));
    namePlate(B, (w.up ? 'UP TO ' : 'DOWN TO ') + no, 0, 4.35, 3.0, 0.02);
    for (const s of [-1, 1]) { K.au(); K.q(s * (hw + 0.1), 0, 0.02, 0.14, 4.8, 0.14); K.e(0xffd890, 1.5); K.q(s * 2.25, 1.0, 0.03, 0.08, 2.4, 0.05); }
    B.card([[-0.8, 0.03, 0.3], [0.8, 0.03, 0.3], [1.8, 0.03, 3.6], [-1.8, 0.03, 3.6]], 0xffd8a0, 1, 0.3);
    B.light(...wp(B, 0, 1.8, 1.2), 6, 0xffc880, 0.5);
    chevrons(B, 1.5, 0xffd070);
    return;
  }
  // an open car seen from above, its walls cut low
  const hw = w.hw - 0.3, d = 2.9;
  K.m(0x6a4a3a, FX.marble); K.box(0, -0.15, -d / 2, hw * 2, 0.3, d, { b: 0 });
  K.m(0x8a94a8); K.box(0, -15.3, -d / 2, hw * 2 + 0.6, 30, d + 0.4, { b: 0, skip: 'y' });
  K.au(); K.top(0, 0.006, -d / 2, hw * 2 - 0.6, d - 0.6); K.m(0x8a6048, FX.marble); K.top(0, 0.012, -d / 2, hw * 2 - 0.8, d - 0.8);
  K.mt(); K.top(0, 0.015, 0, hw * 2, 0.3);
  for (const s of [-1, 1]) {
    K.m(C.navy, FX.marble); K.b(s * (hw + 0.15), -0.3, -d / 2, 0.3, 1.4, d + 0.3, 0.03);
    K.wd(0xa87850); K.box(s * (hw - 0.02), 0.55, -d / 2, 0.05, 1.0, d - 0.1, { b: 0 });
    K.au(); K.box(s * (hw + 0.15), 1.13, -d / 2, 0.38, 0.08, d + 0.36, { b: 0.02 }); K.box(s * (hw - 0.12), 0.85, -d / 2, 0.05, 0.05, d - 0.5, { b: 0 });
    // retracted door leaves
    K.mt(0xc8b088); K.b(s * (hw - 0.3), 0, -0.05, 0.6, 1.1, 0.08, 0.01);
    newel(B, s * (hw + 0.35), 0.15, w, F);
  }
  K.m(C.navy, FX.marble); K.b(0, -0.3, -d - 0.1, hw * 2 + 0.6, 1.4, 0.3, 0.03);
  K.au(); K.box(0, 1.13, -d - 0.1, hw * 2 + 0.68, 0.08, 0.38, { b: 0.02 });
  K.e(0xffd890, 1.4); K.top(0, 1.18, -d - 0.1, hw * 2 - 0.6, 0.08);
  B.pool(0, 0.03, -d / 2, 2.6, 2, 0xffc880, 0.35);
  chevrons(B, 1.3, 0xffd070);
}

/** State dressing for a staff lift door built by liftDoor: barred under occupation, open and green after. */
export function staffLiftState(B, x, w, h, no, up = true) {
  B.on(B.rocket, (K) => {
    K.m(0xf0b830, FX.hazard); K.box(x, 1.0, 0.24, w + 0.3, 0.2, 0.05, { b: 0 });
    K.br(0xff3020, 2); K.box(x + w / 2 + 0.36, 1.62, 0.16, 0.14, 0.14, 0.06, { b: 0.02 });
  });
  B.on(B.calm, (K) => {
    K.e(0xffe2b0, 0.95, FX.soft); K.face([[x - w * 0.3, 0.02, 0.21], [x + w * 0.3, 0.02, 0.21], [x + w * 0.3, h, 0.21], [x - w * 0.3, h, 0.21]], [0, 0, 1], [0.7, 0.7, 1.15, 1.15]);
    K.e(0xc89858, 0.8, FX.soft); K.fr(x, 1.0, 0.215, w * 0.6, 0.06); K.fr(x, 0.25, 0.215, w * 0.6, 0.46, 0.6);
    K.e(0x50f090, 2); K.box(x + w / 2 + 0.36, 1.62, 0.16, 0.14, 0.14, 0.06, { b: 0.02 });
    B.decal(indicator(no, up, '#70ffa0'), x, h + 0.52, 0.165, 1.1, 0.41, 1, 1.3);
    B.card([[x - 0.6, 0.03, 0.3], [x + 0.6, 0.03, 0.3], [x + 1.3, 0.03, 3], [x - 1.3, 0.03, 3]], 0xffd8a0, 1, 0.25);
  });
}

/** A staff lift set into the north wall behind its call spot. */
function staffLift(B, r, s, F) {
  const x = s.x, z = r.z0, wl = r.wallAt(x), H = Math.max(3.4, wl ? wl.h : 0), h = Math.min(2.6, H - 1.3), w = 2.0;
  r.takeFace(x - 1.8, x + 1.8);
  r.zone([x - 1.8, z, x + 1.8, z + 3.6], 'liftfront');
  (r.shield ||= []).push([x - 1.8, x + 1.8]);
  B.at(x, 0, z, 0, (K) => {
    K.m(C.navy, FX.marble); K.b(0, 0, -0.15, 3.5, H, 0.5, 0.03);
    K.au(); K.b(0, H - 0.02, -0.1, 3.6, 0.12, 0.66, 0.03);
    B.at(0, 0, 0.2, 0, () => { liftDoor(B, 0, { w, h, no: F.no, col: '#ff9070' }); staffLiftState(B, 0, w, h, F.no); });
    namePlate(B, 'STAFF LIFT', 0, H - 0.32, 2.2, 0.14);
  });
  B.light(x, 2, z + 1.5, 5, 0xff4030, 0.35, { calm: 0xffd090 });
  r.paint.push((P) => { P.rug(x, z + 1.5, 2.8, 2.4, '#2f6a58', '#e0b860', { r: 0.1 }); P.label('LIFT', x, z + 1.9, 0.7, '#e8fff0'); });
}

/** Glass express capsule in a bay beside its call spot. */
function expressLift(B, E, F) {
  B.at(E.x, 0, E.z, E.ry, () => {
    const K = B.K, cz = -1.75, R = 1.5, n = seg(28, 16), H = 3.0;
    K.m(C.deep); K.top(0, -0.02, -1.8, 4, 3.6);
    K.m(C.navy, FX.marble); K.cyl(0, 0, cz, R + 0.2, R + 0.15, 0.12, n);
    K.au(); K.fdisc(0, 0.125, cz, R, n); K.m(0x7a2a3a, FX.cloth); K.fdisc(0, 0.13, cz, R - 0.2, n);
    K.mt(0xd8c8a0); K.top(0, 0.02, -0.1, 2.6, 0.5);
    // guide rails and crown
    for (const a of [PI * 0.15, PI * 0.85, PI * 1.25, PI * 1.75]) {
      const x = Math.cos(a) * (R + 0.08), z = cz + Math.sin(a) * (R + 0.08);
      K.au(); K.cyl(x, 0, z, 0.09, 0.09, H + 0.6, 8);
    }
    K.au(); K.lathe(0, H, cz, [[R + 0.2, 0], [R + 0.25, 0.1], [R + 0.25, 0.4], [R + 0.1, 0.5], [R - 0.2, 0.5], [R - 0.2, 0.1], [R + 0.2, 0]], n);
    K.gl(C.navy); K.lathe(0, H + 0.45, cz, [[R - 0.15, 0], [R * 0.6, 0.35], [0.3, 0.5], [0, 0.5]], n);
    K.au(); K.ring(0, 1.05, cz, R - 0.08, 0.035, n, 5);
    K.mt(); for (const s of [-0.5, 0.5]) K.cyl(s, H + 0.7, cz, 0.03, 0.03, 1.2, 4, { top: false });
    B.G.c = [0.8, 0.92, 1]; B.G.lathe(0, 0.12, cz, [[R, 0], [R, H - 0.1]], n, { a0: HP + 0.75, arc: TAU - 1.5 });
    // pylons flanking the bay
    for (const s of [-1, 1]) {
      K.m(C.navy, FX.marble); K.b(s * 1.85, 0, -0.15, 0.4, 2.6, 0.5, 0.04, { ao: 0.3 });
      K.au(); K.b(s * 1.85, 2.6, -0.15, 0.48, 0.1, 0.58, 0.02); K.q(s * 1.85, 0.3, 0.11, 0.08, 2.1, 0.03);
    }
    // state lighting
    const state = (layer, col, label) => B.on(layer, (k) => {
      k.e(col, 1.8, layer === B.rocket ? FX.breathe : FX.glow); k.cyl(0, H + 0.18, cz, R + 0.27, R + 0.27, 0.14, n, { top: false });
      k.au(); k.cyl(0, H + 0.8, cz, 0.08, 0.08, 0.4, 6);
      for (const s of [-1, 1]) k.ball(s * 1.85, 2.82, -0.15, 0.16, 0.16, 0.16, 10, 6);
      B.fxFlat(8, 0, 0.16, cz, R, R, col, 0.7);
      B.pool(0, 0.03, 1.0, 2.2, 1.6, col, 0.18);
      if (layer === B.rocket) {
        // barrier across the mouth
        k.m(0xf0b830, FX.hazard); k.box(0, 1.0, -0.2, 3.3, 0.22, 0.08, { b: 0 }); k.box(0, 0.5, -0.2, 3.3, 0.14, 0.06, { b: 0 });
      } else chevrons(B, 1.2, 0x70ffa0, 1.4);
      // sign facing the camera
      B.at(0, H + 1.25, cz, -E.ry, () => B.at(0, 0, 0, 0, () => {
        k.au(); k.box(0, 0, 0, 3.1, 0.82, 0.1, { b: 0.03 });
        B.decal(plate(label, layer === B.rocket ? { bg: '#5a1018', fg: '#ffb0a0', edge: '#ff4040' } : { bg: '#14483a', fg: '#c8ffd8', edge: '#50e090' }), 0, 0, 0.06, 2.96, 0.666, 1, 1.3);
      }, -0.6));
    });
    state(B.rocket, 0xff3020, 'SECURITY HOLD');
    state(B.calm, 0x50f090, 'EXPRESS LIFT');
    B.light(...wp(B, 0, 2, 0.5), 6, 0xff3020, 0.6, { calm: 0x60ffa0 });
  });
  const S = SIDES[E.side];
  E.r.paint.push((P) => { P.disc(E.spot.x, E.spot.z, 1.5, '#d8a848'); P.disc(E.spot.x, E.spot.z, 1.38, '#7a2a3a'); P.ring(E.spot.x, E.spot.z, 1.1, 0.06, '#d8a848'); P.inlay(E.x - S.nx * 0.6, E.z - S.nz * 0.6, S.nx ? 1.4 : 2.4, S.nx ? 2.4 : 1.4, '#7a2a3a'); });
}

// ---------------------------------------------------------------- warp pads
const PAD_COLS = [0x40d8ff, 0xc080ff, 0x50f0b0, 0xffb050];
export function buildPads(B, L) {
  const keys = [];
  L.pads.forEach((p, i) => {
    const key = [p.from, p.dest].sort().join('|'); if (!keys.includes(key)) keys.push(key);
    const col = PAD_COLS[keys.indexOf(key) % PAD_COLS.length], [x, z] = p.at, K = B.K, n = seg(32, 18), ph = i * 0.37;
    K.m(C.ink, FX.metal); K.lathe(x, 0, z, [[1.55, 0], [1.5, 0.05], [1.3, 0.08], [0, 0.08]], 8, { a0: PI / 8 });
    K.mt(0xc0c8d8); K.lathe(x, 0.08, z, [[1.36, 0], [1.3, 0.04], [1.18, 0.04], [1.14, 0]], n);
    K.m(0x101830, FX.gloss); K.fdisc(x, 0.09, z, 1.16, n);
    K.e(col, 1.8); K.fdisc(x, 0.125, z, 1.27, n, 1.21);
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU + PI / 4;
      K.push(x + Math.cos(a) * 1.42, 0, z + Math.sin(a) * 1.42, -a);
      K.au(); K.b(0, 0, 0, 0.3, 0.16, 0.42, 0.04); K.br(col, 1.8, ph); K.q(0, 0.16, 0, 0.14, 0.04, 0.26); K.pop();
    }
    B.fxFlat(0, x, 0.11, z, 1.16, 1.16, col, 1.5, 0, 0, ph);
    B.fxTube(1, x, 0.1, z, 1.1, 1.0, 2.6, col, 0.55, 20, ph);
    B.fxTube(1, x, 0.1, z, 0.5, 0.7, 1.8, col, 0.35, 12, ph + 0.5);
    B.motes(x, 0.1, z, 1.0, 2.6, 16, col, 0.08, 2);
    B.pool(x, 0.02, z, 3.2, 3.2, col, 0.35);
    B.light(x, 1.2, z, 6, col, 0.7, { pulse: 1 });
    const r = L.rooms.find((q) => q.pads.includes(p));
    r?.paint.push((P) => { P.disc(x, z, 2.1, '#39445e'); P.ring(x, z, 2.0, 0.08, '#' + col.toString(16).padStart(6, '0'), 0.5); });
  });
  // landing marks
  for (const p of L.pads) {
    const [x, z] = p.to; B.S.m(0x8a98b0, FX.metal); B.S.fdisc(x, 0.008, z, 0.7, 20, 0.62);
    for (let k = 0; k < 4; k++) { B.S.push(x, 0.008, z, k * HP + PI / 4); B.S.top(0, 0, 0.85, 0.12, 0.25); B.S.pop(); }
  }
}

// ---------------------------------------------------------------- Card Key shutters
function shutterGeo(K) {
  const H = 2.5, W = 3.7;
  // armoured slats
  K.m(0x39445a); K.box(0, H / 2, 0, W, H, 0.16, { b: 0 });
  const n = 10;
  for (let i = 0; i < n; i++) {
    const y = 0.2 + (i + 0.5) * ((H - 0.3) / n);
    K.mt(i % 2 ? 0x9aa8bc : 0x8a98ae); K.box(0, y, 0, W, (H - 0.3) / n - 0.025, 0.26, { b: 0.05 });
  }
  K.m(0xf0b830, FX.hazard); K.box(0, 0.13, 0, W, 0.26, 0.32, { b: 0.02 });
  K.gl(C.navy); K.box(0, H, 0, W + 0.1, 0.22, 0.4, { b: 0.04 });
  K.au(); K.box(0, H - 0.14, 0, W, 0.05, 0.3, { b: 0 });
  // centre lock plate and braces
  for (const s of [-1, 1]) {
    K.push(0, 0, 0, s > 0 ? 0 : PI);
    K.gl(C.navy); K.panel(-0.35, 1.35, 0.12, 1.5, 1.0, 0.08, 0.12, { seg: 2 });
    K.au(); K.box(-0.35, 1.35, 0.13, 1.6, 0.08, 0.06, { b: 0 });
    // padlock
    K.au(); K.box(-0.35, 1.25, 0.23, 0.5, 0.4, 0.08, { b: 0.04 }); K.torus(-0.35, 1.45, 0.23, 0.16, 0.045, 10, 6, PI);
    K.m(C.ink); K.zc(-0.35, 1.27, 0.27, 0.06, 0.01, 8);
    for (const e of [-1, 1]) { K.gl(C.blue); K.box(e * 1.72, H / 2, 0.15, 0.22, H - 0.1, 0.1, { b: 0.02 }); }
    // card reader
    reader(K);
    K.pop();
  }
}
function reader(K) {
  K.push(1.15, 0, 0.14);
  K.gl(C.white); K.box(0, 1.3, 0.1, 0.56, 0.86, 0.2, { b: 0.05 });
  K.m(C.ink); K.box(0, 1.3, 0.2, 0.46, 0.74, 0.03, { b: 0 });
  K.m(0x050608); K.box(0.13, 1.2, 0.23, 0.07, 0.46, 0.06, { b: 0 }); // swipe slot
  K.au(); K.box(0.13, 1.2, 0.215, 0.13, 0.52, 0.02, { b: 0 });
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { K.m(0x8aa0c0); K.box(-0.15 + i * 0.075, 1.04 + j * 0.08, 0.22, 0.055, 0.055, 0.02, { b: 0 }); }
  K.pop();
}
function lampGeo(K, col, fx) {
  K.e(col, 2.2, fx);
  for (const s of [-1, 1]) {
    K.push(0, 0, 0, s > 0 ? 0 : PI);
    K.box(1.15, 1.52, 0.36, 0.36, 0.2, 0.03, { b: 0 });
    K.box(-0.35, 1.98, 0.15, 2.2, 0.07, 0.05, { b: 0 });
    K.box(-0.35, 0.72, 0.15, 2.2, 0.07, 0.05, { b: 0 });
    K.pop();
  }
  K.box(0, 2.63, 0, 3.3, 0.06, 0.16, { b: 0 });
  for (const e of [-1, 1]) K.ball(e * 1.75, 2.68, 0, 0.13, 0.13, 0.13, 10, 6, { ao: 0 });
}

/** Model factory for one shutter. Returns { model, unlock, sync }. */
export function shutter(mat) {
  const views = new Map();
  const body = part('silph:shutter', shutterGeo), red = part('silph:shR', (K) => lampGeo(K, 0xff2a20, FX.breathe)), green = part('silph:shG', (K) => lampGeo(K, 0x30ff70, FX.glow));
  return {
    model(A, b) {
      const g = new THREE.Group(), m = new THREE.Mesh(body, mat), r = new THREE.Mesh(red, mat), gr = new THREE.Mesh(green, mat);
      m.castShadow = m.receiveShadow = true; g.add(m, r, gr); gr.visible = false;
      for (const o of g.children) o.name = 'silph-door';
      views.set(b, { g, r, gr, t: -1 });
      return g;
    },
    unlock(b) { const v = views.get(b); if (v) { v.t = 0; v.r.visible = false; v.gr.visible = true; } },
    sync(dt) {
      for (const v of views.values()) {
        if (v.t < 0) continue;
        v.t += dt; v.gr.visible = v.t > 0.3 || Math.floor(v.t * 14) % 2 === 0;
        if (v.t > 1.5 && v.g.visible && v.g.position.y > -0.01) { v.t = -1; v.r.visible = true; v.gr.visible = false; }
      }
    },
    reset() { for (const v of views.values()) { v.t = -1; v.r.visible = true; v.gr.visible = false; } },
  };
}

/** Fixed jambs and floor track that stay when a shutter has sunk. */
export function shutterFrames(B, L, D) {
  for (const b of D.blocks || []) {
    if (!b.card && b.kind !== 'gate') continue;
    const [x, z] = b.at, ry = b.yaw || 0;
    B.at(x, 0, z, ry, (K) => {
      K.m(C.ink); K.top(0, 0.012, 0, 4, 0.5);
      K.m(0xf0b830, FX.hazard); for (const s of [-1, 1]) K.top(0, 0.012, s * 0.42, 4, 0.22);
      for (const s of [-1, 1]) {
        K.gl(C.navy); K.b(s * 2.2, 0, 0, 0.5, 2.75, 0.8, 0.05, { ao: 0.3 });
        K.mt(); K.q(s * 1.93, 0, 0, 0.08, 2.6, 0.4);
        K.au(); K.b(s * 2.2, 2.75, 0, 0.58, 0.1, 0.88, 0.03); K.q(s * 2.2, 0.7, 0, 0.53, 0.08, 0.83);
        K.acc(1.6, FX.breathe); K.b(s * 2.2, 2.85, 0, 0.3, 0.14, 0.4, 0.04);
        // a second reader on the jamb, turned to the camera
        B.at(s * 2.2, 0, 0, -ry, () => {
          const o = Math.abs(Math.sin(ry)) > 0.5 ? 0.27 : 0.42;
          K.gl(C.white); K.box(0, 1.5, o + 0.05, 0.36, 0.56, 0.12, { b: 0.03 });
          B.decal(art('keypad'), 0, 1.42, o + 0.115, 0.24, 0.3, 1, 1);
          K.acc(2, FX.breathe); K.box(0, 1.68, o + 0.115, 0.24, 0.1, 0.02, { b: 0 });
        });
      }
    });
    L.busy.push([x - 3, z - 3, x + 3, z + 3]);
  }
}
