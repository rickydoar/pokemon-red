import * as THREE from 'three';
import { BADGES } from '../../../../../data.js';
import { FX, mul, mix, archPts } from '../../../../../hd/town/kit.js';
import { QUALITY } from '../../../../../hd/shared.js';
import { crate, barrel, woodpile } from '../../../../../hd/town/props.js';
import { bush, leaf } from '../../../../../hd/town/parts.js';
import * as CP from '../../../../../hd/cave/props.js';
import { horn, bench } from '../../../../../hd/cave/relics.js';
import { alongTunnel } from '../../../../../hd/cave/path.js';
import { glowcap, glowgrass } from '../../../../../hd/cave/forms.js';
import { daylight } from './fx.js';
import { curve as smoothPath } from '../../../../geo.js';
import { segD } from './plan.js';
import { K2, lowerAt } from './mats.js';
import { rockCol } from './shell.js';
import { PAL, stone, metal, glow, crest, star, pillar, drum, brazier, bowl, standard, niche, glyphs, stele, guardian, rubble, jar, surf, boulder, column, archRing } from './kit.js';

// Dressing of every chamber, passage and exit.

const PI = Math.PI, TAU = PI * 2, FIX = [0, 0, 2], OCT = { a0: PI / 8, crease: 0.95 };
const ECHO = 0x40d8d0, AMBER = 0xffa838, DEEP = 0x8a78ff, DAY = 0xffe2b0;
const SHAFT = new THREE.Vector3(0.3, 1, -0.25).normalize();
const hex = (c) => parseInt(c.slice(1), 16);

/** Places the shell must leave open for set pieces. */
export function reserved(P) {
  const list = [];
  for (const p of P.puzzles) list.push([p.gate[0], p.gate[1], p.hw + 2.2]);
  for (const e of P.exits) for (let t = 2; t <= e.len; t += 2) list.push([e.at[0] + e.dir[0] * t, e.at[1] + e.dir[1] * t, e.w + 1.2]);
  const s = P.side; list.push([s.rest[0], s.rest[1], 2.6]);
  return (x, z) => list.some(([a, b, r]) => Math.hypot(x - a, z - b) < r);
}

export function dress(W) {
  const { P, K, T, C } = W, r = (a, b) => W.r(a, b), V = P.V;
  const near = (g, x, z, m) => segD(x, z, g.a[0], g.a[1], g.c[0], g.c[1]) < m;
  for (const g of P.grooves) for (let t = 0; t <= 1.001; t += 0.25) W.take(g.a[0] + (g.c[0] - g.a[0]) * t, g.a[1] + (g.c[1] - g.a[1]) * t, 2.4);
  for (const p of P.puzzles) for (let t = -5; t <= 6; t += 2) W.take(p.gate[0], p.gate[1] + t, 3.2);
  // keep the lines of sight of trainers open
  for (const [k, [x, z, yaw]] of Object.entries(V.spots)) if (/^t\d/.test(k)) for (let d = 2; d <= 7; d += 1.5) W.take(x + Math.sin(yaw) * d, z + Math.cos(yaw) * d, 1.2);
  for (const [x, z, rr] of W.D.roam || []) W.take(x, z, rr * 0.8);

  const ok = (x, z, rad) => W.free(x, z, rad) && W.clear(x, z, rad) && P.road.d(x, z, 4) > rad * 0.6;
  /** Spots around the rim of a round chamber. inset > 0 moves inward. */
  const around = (c, n, inset, rad, fn, a0 = 0) => {
    let k = 0;
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * TAU, rx = c.rx ?? c.r, rz = c.rz ?? c.r;
      const x = c.x + Math.cos(a) * (rx - inset), z = c.z + Math.sin(a) * (rz - inset);
      // only where the chamber's own wall stands
      if (P.walk(c.x + Math.cos(a) * (rx + 1.5), c.z + Math.sin(a) * (rz + 1.5)) < 0.3 || !ok(x, z, rad)) continue;
      fn(x, z, Math.atan2(c.x - x, c.z - z), k++, a);
    }
  };
  const shaft = (x, z, rad, col = DAY, power = 0.8) => {
    W.bake.shaft(x, 0, z, rad, SHAFT, col, power, true);
    const top = new THREE.Vector3(x, 0, z).addScaledVector(SHAFT, 16);
    W.beam(top.toArray(), [x, -0.5, z], rad * 0.6, rad * 1.05, col, 0.09, 0.12);
    W.spark(x + 0.8, 0.5, z - 0.6, { n: 16, spread: rad, h: 3, rise: 2, speed: 0.08, size: 0.05, col, k: 2.5, a: FIX });
  };
  const at = (x, z, ry, fn, mode = 3) => W.piece(x, z, () => { K.push(x, 0, z, ry); fn(); K.pop(); }, mode);
  const statue = (x, z, ry, s = 1, o) => { at(x, z, ry, () => guardian(K, s, o)); W.solid(x, z, 1.05 * s); W.halo(x + Math.sin(ry) * 0.7 * s, 2.67 * s, z + Math.cos(ry) * 0.7 * s, 1.2, o?.orb ?? 0xffc060, 0.25, { a: [x, z, 3] }); };
  const col = (x, z, rad, h, o = {}) => { W.piece(x, z, () => pillar(K, x, z, rad, h, o)); W.solid(x, z, rad * 1.3); };

  exits(W, { statue, shaft, indoors: W.indoors });

  // ---------- entrance hall ----------
  const S0 = P.south;
  W.plazas.push({ x: S0.x, z: S0.z - 0.5, rx: 5.6, style: 1, wear: 0.45, glow: 0.05 });
  around(S0, 10, 1.0, 0.7, (x, z, ry, k) => {
    if (k % 3 === 0) brazier(W, x, z, 0.9);
    else if (k % 3 === 1) standard(W, x, z, ry, 4.4, k % 2 ? PAL.red : PAL.indigo, k % 2 ? 2 : 0);
    else { col(x, z, 0.5, r(1.6, 2.6), { broken: true }); rubble(K, x + 0.6, z + 0.5, 0.8, 5); }
  }, 0.3);
  // the sapper's gear
  const [sx, sz, syaw] = V.spots.sapper;
  {
    const e = P.rim(sx, sz, Math.atan2(-Math.cos(syaw), -Math.sin(syaw)), -0.6);
    const q = P.rim(S0.x, S0.z, -0.75, -0.9);
    const g = W.clear(e.x, e.z, 0.6) ? e : q;
    if (W.clear(g.x, g.z, 0.5)) {
      W.piece(g.x, g.z, () => {
        T.push(g.x, 0, g.z, g.ry);
        crate(T, 0.8); T.at(0.9, 0, -0.1, 0.4, () => crate(T, 0.65, 0xb07a4a)); T.at(-0.85, 0, 0, 0, () => barrel(T, 0.9));
        T.mat(0xd8b888, 'rope'); for (let i = 0; i < 3; i++) { T.push(0.1, 0.06 + i * 0.08, 0.8, 0, PI / 2); T.torus(0, 0, 0, 0.3 - i * 0.02, 0.05, 12, 5); T.pop(); }
        CP.lamp(C, 0, 1.05, 0, 1.1, { power: 1.6, reach: 7 });
        T.pop();
      });
      W.solid(g.x, g.z, 1.1);
    }
  }
  shaft(S0.x - 1, S0.z - 1, 3.2);

  // ---------- puzzle halls ----------
  for (const p of P.puzzles) {
    const H = p.hall, [gx, gz] = p.gate;
    // guardians flank the approach to the barrier
    for (const s of [-1, 1]) {
      const x = gx + s * (p.hw + 2.6), z = H.z - H.rz * Math.sqrt(Math.max(0, 1 - ((x - H.x) / H.rx) ** 2)) + 1.3;
      if (ok(x, z, 0.6)) statue(x, z, -s * 0.35, 0.95);
      else brazier(W, gx + s * (p.hw + 1.0), gz + 2.6, 0.8);
    }
    around(H, 14, 0.9, 0.6, (x, z, ry, k) => {
      if (k % 2 === 0) brazier(W, x, z, 0.85);
      else standard(W, x, z, ry, 4.6, p.i ? PAL.indigo : PAL.red, p.i ? 0 : 1);
    }, 0.2);
    W.light(H.x, 6, H.z, 0xffe8d0, 0.4, 16, { through: true });
    // an inlaid crest on the open side of the hall, and the remains of earlier trials
    for (const s of [1, -1]) {
      const x = H.x + s * H.rx * 0.45, z = H.z + 0.5;
      if (P.grooves.some((g) => near(g, x, z, 5))) continue;
      W.plazas.push({ x, z, rx: 4.6, style: 5, wear: 0.2, glow: 0.05, ch: 4 + p.i });
      for (const [ox, oz] of [[3.6, -3.2], [2.8, 3.6], [-0.5, -4.6]]) {
        const qx = x + s * ox, qz = z + oz;
        if (P.walk(qx, qz) < -0.8 && ok(qx, qz, 0.5) && P.lanes.d(qx, qz, 4) > 0.5) rubble(K, qx, qz, 0.9, 6, PAL.stone, 0.3);
      }
      break;
    }
  }

  // ---------- middle chambers ----------
  const mids = P.rooms.filter((q) => q !== P.south && q !== P.north);
  mids.forEach((c, i) => {
    const deep = P.depth(c.z), gemC = [AMBER, AMBER, DEEP, 0x58c8ff, DEEP][i % 5];
    if (i !== 2) W.plazas.push({ x: c.x, z: c.z, rx: c.r - 1.8, style: i === 3 ? 1 : 0, wear: i === 3 ? 0.4 : 0.75, glow: 0.05 });
    around(c, 9, 0.7, 0.7, (x, z, ry, k, a) => {
      const m = (k + i) % 4;
      if (m === 0) brazier(W, x, z, 0.85);
      else if (m === 1) { col(x, z, 0.5, r(1.4, 3), { broken: true }); drum(K, x - Math.cos(a) * 0.4 - Math.sin(a) * 1.3, z - Math.sin(a) * 0.4 + Math.cos(a) * 1.3, 0.42, 1.1, -a); rubble(K, x, z, 1.2, 4); }
      else if (m === 2) { W.gem(x + Math.cos(a) * 0.5, 0, z + Math.sin(a) * 0.5, r(1.6, 2.6), gemC, [-Math.cos(a) * 0.4, 1, -Math.sin(a) * 0.4]); boulder(K, x + Math.cos(a) * 0.8, -0.2, z + Math.sin(a) * 0.8, 1, 1, rockCol(P, x, z)); W.solid(x, z, 0.8); }
      else { for (let j = 0; j < 3; j++) jar(K, x + Math.cos(j * 2.1) * 0.45, z + Math.sin(j * 2.1) * 0.45, r(0.8, 1.2)); W.solid(x, z, 0.8); }
    }, i);
    W.light(c.x, 5, c.z, deep > 0.6 ? 0xb8b0ff : 0xffe0c8, 0.4, 13, { through: true });
  });
  const west = mids.reduce((a, b) => (b.x < a.x ? b : a)), east = mids.reduce((a, b) => (b.x > a.x ? b : a));
  // toppled remains of a gateway in the western chamber
  {
    const e = P.rim(west.x, west.z, 2.5, -0.6);
    if (W.clear(e.x, e.z, 0.5)) {
      W.piece(e.x, e.z, () => {
        K.push(e.x, 0, e.z, e.ry);
        pillar(K, -1.5, 0, 0.55, 3.2, { broken: true });
        pillar(K, 1.6, 0, 0.55, 1.5, { broken: true });
        K.push(0.1, 0.35, -0.3, 0.1, -0.12, 0.16); stone(K, PAL.stone); K.box(0, 0, 0, 2.6, 0.6, 0.9, { b: 0.07 }); metal(K, PAL.bronze); K.box(0, 0, 0.46, 2.4, 0.12, 0.04, { b: 0 }); K.pop();
        K.push(0.3, 0.3, 1.1, 0.4, -1.4); crest(K, 0, 0, 0, 0.7, { rim: PAL.bronze }); K.pop();
        K.pop(); rubble(K, e.x - e.dx, e.z - e.dz, 1.8, 8);
      });
      W.solid(e.x, e.z, 1.8);
    }
  }
  // crystal grotto in the east
  for (const a of [-0.9, -0.2, 0.5]) {
    const e = P.rim(east.x, east.z, a, 0.4);
    if (e.t > east.r + 1) continue;
    W.gem(e.x, 0, e.z, a === -0.2 ? 3.6 : 2.4, DEEP, [-e.dx * 0.35, 1, -e.dz * 0.35], { alt: 0x58a8ff, n: 9 });
    W.take(e.x, e.z, 1.5);
  }
  if (mids[3]) shaft(mids[3].x, mids[3].z, 2.6, 0xc8d0ff, 0.8);

  // ---------- along the main passages ----------
  let n = 0;
  for (const g of P.paths) {
    if (g.sharp) continue;
    const pts = smoothPath(g.path, g.w);
    for (const s of alongTunnel({ pts }, 6.5)) {
      if (s.u === 0) continue;
      const sg = n++ % 2 ? 1 : -1, x = s.x - s.dz * sg * (s.w - 0.45), z = s.z + s.dx * sg * (s.w - 0.45);
      if (P.walk(x, z) < -1 || P.walk(x, z) > 0.2 || !ok(x, z, 0.8)) continue;
      const ry = Math.atan2(s.dz * sg, -s.dx * sg), deep = P.depth(z);
      if (deep > 0.75) { if (n % 3) brazier(W, x, z, 0.85); else standard(W, x, z, ry, 4.6, PAL.indigo, 0); }
      else if (n % 3 === 0) { at(x, z, ry, () => stele(K, 0.9, 1.7, 0.35, { lit: 0.5 })); W.solid(x, z, 0.6); W.light(x + Math.sin(ry), 1.5, z + Math.cos(ry), 0xffc070, 0.9, 6); }
      else if (n % 3 === 1) brazier(W, x, z, 0.8, 1.1);
      else { col(x, z, 0.45, r(1.2, 2.4), { broken: true }); rubble(K, x, z, 1.1, 5); }
    }
  }

  echo(W, { ok });
  cache(W, { at, around });
  names(W, { at, around, shaft });
  scatter(W, near);
}

// ---------------------------------------------------------------- exits
export function exits(W, { statue, shaft, only, indoors, carpet }) {
  const { P, K, T } = W;
  const portal = (e, d, y, w, h, warm) => {
    const g = new THREE.ShapeGeometry(new THREE.Shape(archPts(w, h, w / 2, 16).map(([a, b]) => new THREE.Vector2(a, b))));
    const uv = g.attributes.uv, pos = g.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / w + 0.5, pos.getY(i) / h);
    const m = daylight(g, warm);
    m.position.set(e.at[0] + e.dir[0] * d, y, e.at[1] + e.dir[1] * d); m.rotation.y = Math.atan2(-e.dir[0], -e.dir[1]);
    W.extra.push(m);
    return m;
  };
  // local frame: +Z points out of the cave
  const frame = (e) => { const ry = Math.atan2(e.dir[0], e.dir[1]), c = Math.cos(ry), s = Math.sin(ry); return { ry, w: (x, z) => [e.at[0] + x * c + z * s, e.at[1] - x * s + z * c] }; };

  // ---- south: the mouth onto Route 23
  if (only !== 'north') {
    const e = P.exits[0], { ry, w } = frame(e), hw = e.w;
    const D0 = 5.6, R0 = hw + 0.1, H0 = 2.6;
    for (let d = 1.5; d < D0 + 1; d += 2) for (const s of [-1, 1]) {
      const [x, z] = w(s * (hw + 2.1), d);
      W.piece(x, z, () => column(K, x, -0.4, z, 1.6, 4 + W.r(0, 1.5), rockCol(P, x, z)), 0);
    }
    for (const s of [-1, 1]) {
      const [x, z] = w(s * (hw + 0.4), 2.2);
      W.piece(x, z, () => { pillar(K, x, z, 0.55, 3.2, { ry }); bowl(K, x, 3.2, z, 0.9); W.fire(x, 3.5, z, 0.7); });
      W.solid(x, z, 0.7);
      const q = P.rim(...w(0, -1), Math.atan2(e.dir[1], e.dir[0]) + s * 1.3, -0.7); standard(W, q.x, q.z, q.ry, 4.4, PAL.red, 0);
    }
    // daylight beyond an old arch
    const [mx, mz] = w(0, D0);
    const door = portal(e, D0 + 0.3, -0.2, R0 * 2 + 0.2, H0 + R0 + 0.3, 0), dh = door.scale.y;
    W.ups.push(() => { const k = lowerAt(W, mx, mz); door.scale.y = dh * (1 - 0.85 * k); });
    W.piece(mx, mz, () => {
      K.push(mx, 0, mz, ry);
      archRing(K, 0, H0, 0, R0 - 0.1, 1.0, 1.2, { n: 11, col: PAL.stoneD, key: PAL.gold });
      for (const s of [-1, 1]) { surf(K, PAL.stone, K2.brick); K.box(s * (R0 + 0.45), H0 / 2 - 0.1, 0, 0.9, H0 + 0.2, 1.2, { b: 0.06, ao: 0.3 }); surf(K, PAL.stoneL); K.box(s * (R0 + 0.45), H0, 0, 1.2, 0.3, 1.45, { b: 0.05 }); }
      surf(K, 0x7a6a64, K2.rock, 1);
      for (const s of [-1, 1]) K.box(s * (R0 + 4.3), 3.5, 1.8, 8.4, 8, 2, { b: 0 });
      K.box(0, H0 + R0 + 1.2, 1.8, 8, 2.4, 2, { b: 0 });
      K.pop();
      for (let i = -3; i <= 3; i++) { const [x, z] = w(i * 2.6, D0 + 2.2 + Math.abs(i) * -0.3); column(K, x, Math.abs(i) < 2 ? 5.6 - Math.abs(i) * 0.8 : -0.5, z, 2.1, Math.abs(i) < 2 ? 2.6 : 8, rockCol(P, x, z)); }
    }, 0);
    for (const d of [5, 2.5, 0]) { const [x, z] = w(0, d); W.light(x, 3, z, DAY, d === 5 ? 2.0 : d === 2.5 ? 1.1 : 0.6, 12, { through: true }); }
    W.halo(mx, 2.8, mz, 5, DAY, 0.16, { a: [mx, mz, 0] });
    const [ex, ez] = w(0, -3);
    W.beam([mx, 4.2, mz], [ex, 0, ez], 2.2, 3.4, DAY, 0.1, 0.3);
    // greenery creeping in from outside
    for (let i = 0; i < 16; i++) {
      const s = i % 2 ? 1 : -1, d = W.r(3.3, 5.2), [x, z] = w(s * W.r(hw - 0.7, hw + 0.2), d);
      if (i % 3 === 0) bush(T, x, 0, z, W.r(0.5, 0.8), { n: 3, col: 0x5a8a48, flowers: i % 2 ? [0xfff4e0, 0xffc93a] : null });
      else for (let k = 0; k < 5; k++) leaf(T, x, 0, z, k * 1.3 + i, W.r(0.5, 0.9), 0.22, 0.8, 0.6, k % 2 ? 0x5aa040 : 0x86bd45);
    }
    // worn threshold
    K.push(e.at[0], 0, e.at[1], ry);
    for (let i = -2; i <= 2; i++) { stone(K, PAL.stoneD); K.box(i * 1.05, 0.02, 1.6, 1.0, 0.08, 0.9, { b: 0.03 }); }
    K.pop();
  }

  // ---- north: the grand stair to Indigo Plateau
  if (only !== 'south') {
    const e = P.exits[1], { ry, w } = frame(e), hw = e.w, N0 = P.north;
    W.plazas.push({ x: N0.x, z: N0.z, rx: 5.4, style: 1, wear: 0, glow: 0.35 });
    // carpet up to the stair
    const from = carpet ?? -(N0.r + 9), to = 3.4, light = indoors ? 0xffb070 : DAY;
    K.push(e.at[0], 0, e.at[1], ry);
    for (let d = from; d < to; d += 2) {
      const L = Math.min(2, to - d), mid = d + L / 2;
      if (Math.abs(d + 1 + (Math.hypot(N0.x - e.at[0], N0.z - e.at[1]))) < 3.4) continue;
      surf(K, 0x8a2c3a, K2.cloth); K.box(0, 0.02, mid, 2.6, 0.04, L, { b: 0, skip: 'y' });
      metal(K); for (const s of [-1, 1]) K.box(s * 1.15, 0.045, mid, 0.1, 0.01, L, { b: 0 });
      K.push(0, 0.045, mid, 0, -PI / 2); K.face([[0, 0.4, 0], [0.3, 0, 0], [0, -0.4, 0], [-0.3, 0, 0]], [0, 0, 1]); K.pop();
    }
    K.pop();
    // stair
    const steps = 14, d0 = 3.4, rise = 0.32, run = 0.6;
    W.piece(...w(0, 7), () => {
      K.push(e.at[0], 0, e.at[1], ry);
      for (let i = 0; i < steps; i++) {
        const y = (i + 1) * rise, z = d0 + i * run;
        stone(K, i % 2 ? PAL.stoneL : mix(PAL.stoneL, PAL.stone, 0.5)); K.box(0, y / 2 - 0.2, z + run / 2, hw * 2 + 0.4, y + 0.4, run + 0.02, { b: 0.04, skip: 'yZ' });
        surf(K, 0x8a2c3a, K2.cloth); K.box(0, y / 2, z + run / 2 - 0.01, 2.6, y + 0.03, run + 0.03, { b: 0, skip: 'yZ' });
        metal(K); for (const s of [-1, 1]) K.box(s * 1.15, y / 2, z + run / 2 - 0.015, 0.1, y + 0.04, run + 0.04, { b: 0, skip: 'yZ' });
      }
      const top = steps * rise, end = d0 + steps * run;
      stone(K, PAL.stoneL); K.box(0, top / 2 - 0.2, end + 2, hw * 2 + 0.4, top + 0.4, 4, { b: 0.04 });
      // the shining gate at the head of the stair
      for (const s of [-1, 1]) pillar(K, s * (hw + 0.3), end + 1.2, 0.6, 5.5, { y: top, col: 0xe4dcea });
      archRing(K, 0, top + 5, end + 1.2, hw, 0.8, 1.1, { n: 13, col: 0xe4dcea, key: PAL.gold });
      K.push(0, 0, end + 0.5, PI); crest(K, 0, top + 5 + hw + 0.9, 0.1, 1.0, { glow: 0.9, rays: 16 }); K.pop();
      surf(K, PAL.slateD, K2.brick); K.box(0, top + 4, end + 4.5, 16, 20, 1, { b: 0 });
      K.pop();
    }, 2);
    const top = steps * rise, end = d0 + steps * run;
    if (indoors) indoors(e, end + 1.6, top - 0.1, hw * 2 + 0.4, 5 + hw + 0.4);
    else portal(e, end + 1.6, top - 0.1, hw * 2 + 0.4, 5 + hw + 0.4, 0.7);
    // flanking walls of the stair
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
      const d = 3.1 + i * 3.2, [x, z] = w(s * (hw + 0.9), d), h = 3 + i * 1.3;
      W.piece(x, z, () => {
        K.push(x, 0, z, ry);
        surf(K, PAL.stone, K2.brick); K.box(0, h / 2 - 0.2, 0, 1.4, h + 0.4, 3.3, { b: 0.06, ao: 0.4 });
        surf(K, PAL.stoneL); K.box(0, h + 0.15, 0, 1.7, 0.3, 3.4, { b: 0.05 });
        K.pop();
        if (i % 2 === 0) { bowl(K, x, h + 0.3, z, 1); W.fire(x, h + 0.65, z, 0.85, { power: 1.8, reach: 9 }); }
      }, 0);
    }
    // pylons at the foot, each carrying four of the badges
    for (const s of [-1, 1]) {
      const [x, z] = w(s * (hw + 0.9), 0.4);
      W.piece(x, z, () => {
        K.push(x, 0, z, ry + PI);
        surf(K, PAL.slate); K.box(0, 0.4, 0, 2.0, 1.0, 2.0, { b: 0.08, ao: 0.3 });
        surf(K, PAL.stoneL, K2.brick); K.box(0, 3.2, 0, 1.5, 4.8, 1.5, { b: 0.07, ao: 0.25 });
        surf(K, PAL.indigo); K.box(0, 3.2, 0.76, 0.8, 3.8, 0.04, { b: 0 });
        BADGES.slice(s < 0 ? 0 : 4, s < 0 ? 4 : 8).forEach((b, i) => { K.push(0, 1.9 + i * 0.85, 0.8); metal(K); star(K, 0.34, 0.24, 0, 0.05); glow(K, hex(b[2]), 0.75); star(K, 0.25, 0.17, 0.04, 0.16); K.pop(); });
        surf(K, PAL.stoneL); K.box(0, 5.8, 0, 2.0, 0.45, 2.0, { b: 0.07 });
        metal(K); K.box(0, 5.5, 0, 1.62, 0.14, 1.62, { b: 0.03 });
        K.lathe(0, 6.0, 0, [[0.7, 0], [0.45, 0.4], [0.6, 0.8], [0, 2.4]], 8, OCT);
        K.pop();
      });
      W.solid(x, z, 1.0);
    }
    const [lx, lz] = w(0, end), [fx, fz] = w(0, -5);
    W.light(lx, top + 3, lz, light, indoors ? 2.4 : 3.5, 16, { through: true });
    const [qx, qz] = w(0, 5); W.light(qx, 5, qz, light, 1.8, 13, { through: true });
    W.halo(lx, top + 3.5, lz, 8, light, 0.25, { a: FIX });
    W.beam([lx, top + 5, lz], [fx, 0, fz], 2.4, 4, light, indoors ? 0.07 : 0.12, 0.3);
    W.spark(qx, 1, qz, { n: 30, spread: 3, h: 4, rise: 3, speed: 0.1, size: 0.06, col: 0xffe0a0, a: FIX });
    // honour guard
    for (const s of [-1, 1]) {
      const a = Math.atan2(e.dir[1], e.dir[0]) + s * 1.25, q = P.rim(N0.x, N0.z, a, -1.2);
      statue(q.x, q.z, q.ry, 1.05);
      const b = P.rim(N0.x, N0.z, a + s * 0.75, -0.8);
      if (b.t < N0.r + 0.5) brazier(W, b.x, b.z, 1.0, 1.3);
    }
    if (!indoors) shaft(N0.x, N0.z, 3, 0xfff0d8, 0.7);
  }
}

// ---------------------------------------------------------------- Echo Gallery
function echo(W, { ok }) {
  const { P, K, T, C } = W, r = (a, b) => W.r(a, b);
  const way = alongTunnel({ pts: P.T.echo.pts }, 4.5).filter((s) => P.D.main.d(s.x, s.z, 6) > 2);
  way.forEach((s, i) => {
    if (i % 2 === 1) W.plazas.push({ x: s.x, z: s.z, rx: 3.4, style: 2 });
    for (const sg of [-1, 1]) {
      const nx = -s.dz * sg, nz = s.dx * sg, x = s.x + nx * (s.w + 0.5), z = s.z + nz * (s.w + 0.5);
      if (P.walk(x, z) < 0) continue;
      const ry = Math.atan2(-nx, -nz);
      if ((i + (sg > 0 ? 1 : 0)) % 2 === 0) {
        // organ pipes of stone that hum
        W.piece(x, z, () => {
          K.push(x, 0, z, ry);
          for (let k = -2; k <= 2; k++) {
            const h = 4.2 - Math.abs(k) * 0.8 + r(-0.3, 0.3), rad = 0.36 - Math.abs(k) * 0.04;
            const px = k * 0.7, pz = -0.3 - Math.abs(k) * 0.1, o = { crease: 0.95, a0: 0.3 };
            surf(K, K.vary(0x8a9aa8, 0.08), K2.rock, 0.5);
            K.lathe(px, -0.3, pz, [[rad * 1.3, 0, 0.6], [rad * 1.05, 0.9], [rad, h], [rad * 0.82, h + 0.06], [rad * 0.72, h - 0.5, 0.3], [0, h - 0.5, 0.3]], 7, o);
            surf(K, ECHO, K2.soft); K.lathe(px, h - 0.75, pz, [[rad * 0.7, 0], [0, 0]], 7, o);
            for (let j = 0; j < 2; j++) { const y = 1.1 + j * 0.8 + (k % 2) * 0.3; if (y > h - 1) continue; K.push(px, y, pz + rad * 0.97); K.face([[0, 0.22, 0], [0.1, 0, 0], [0, -0.22, 0], [-0.1, 0, 0]], [0, 0, 1], 0.8); K.pop(); }
          }
          K.pop();
          W.light(x - nx * 1.2, 2.5, z - nz * 1.2, 0x60d0d8, 0.9, 8);
          W.halo(x, 3.6, z, 2.4, ECHO, 0.14);
        });
      } else {
        W.gem(x - nx * 0.3, 0, z - nz * 0.3, r(1.3, 2.2), ECHO, [-nx * 0.4, 1, -nz * 0.4], { alt: 0x70a0ff, power: 0.8 });
        for (let k = 0; k < 4; k++) glowcap(T, s.x + nx * (s.w - r(0.3, 0.9)) + s.dx * r(-1.5, 1.5), 0, s.z + nz * (s.w - r(0.3, 0.9)) + s.dz * r(-1.5, 1.5), r(0.15, 0.32), ECHO, 9);
        glowgrass(T, s.x + nx * (s.w - 0.4), 0, s.z + nz * (s.w - 0.4), 0.7, ECHO, 9);
      }
    }
    // a chime tree beside the path
    if (i % 3 === 1) {
      const x = s.x - s.dz * (s.w - 0.2), z = s.z + s.dx * (s.w - 0.2);
      if (ok(x, z, 0.3)) {
        W.piece(x, z, () => {
          surf(K, PAL.slate); K.lathe(x, 0, z, [[0.4, 0, 0.7], [0.35, 0.3], [0, 0.4]], 8, OCT);
          metal(K, PAL.bronze); K.rod([x, 0.3, z], [x, 3.4, z], 0.07, 0.05, 6);
          K.push(x, 3.3, z, 0, PI / 2); K.torus(0, 0, 0, 0.7, 0.04, 16, 5); K.pop();
          for (let k = 0; k < 7; k++) {
            const a = (k / 7) * TAU, cx = x + Math.cos(a) * 0.7, cz = z + Math.sin(a) * 0.7, L = 0.5 + ((k * 5) % 4) * 0.22;
            T.swayFn = (px, py) => (3.3 - py) * 0.07; T.phase = k * 0.13;
            T.mat(0xe0b860, 'plain', FX.gloss); T.rod([cx, 3.2, cz], [cx, 3.2 - L, cz], 0.05, 0.05, 6, { bottom: true });
            T.mat(ECHO, 'plain', 9); T.ball(cx, 3.05 - L, cz, 0.07, 0.1, 0.07, 6, 4);
            T.swayFn = null;
          }
        });
        W.solid(x, z, 0.4);
      }
    }
    W.spark(s.x, 0.3, s.z, { n: 6, spread: s.w, h: 2, rise: 2, speed: 0.1, size: 0.06, col: ECHO, k: 2.2, a: FIX });
    if (i % 3 === 1) W.mist(s.x, 0.6, s.z, 4, ECHO, 0.04);
  });
  // a listening post
  const s = way[Math.floor(way.length * 0.3)];
  if (s) for (const sg of [1, -1]) {
    const x = s.x - s.dz * sg * (s.w - 0.7), z = s.z + s.dx * sg * (s.w - 0.7);
    if (ok(x, z, 0.5)) { W.piece(x, z, () => horn(C, x, z, Math.atan2(s.dx, s.dz))); break; }
  }
}

// ---------------------------------------------------------------- Sealed Cache
function cache(W, { at, around }) {
  const { P, K, T, C } = W, c = P.cache, raw = P.T.cache.raw, S = P.side, r = (a, b) => W.r(a, b);
  const [ax, az] = raw[0], [bx, bz] = raw[1], L = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / L, dz = (bz - az) / L, hw = P.T.cache.w;
  const ry = Math.atan2(dx, dz);
  // timber shoring along the tunnel
  for (let d = L - 9; d < L - 2; d += 3) {
    const x = ax + dx * d, z = az + dz * d;
    if (P.D.main.d(x, z, 5) < 0.5) continue;
    for (const s of [-1, 1]) {
      const px = x - dz * s * (hw + 0.05), pz = z + dx * s * (hw + 0.05);
      W.piece(px, pz, () => {
        T.push(px, 0, pz, Math.atan2(dz * s, -dx * s));
        T.mat(T.vary(CP.WOOD_D, 0.1), 'wood'); T.box(0, 1.6, 0, 0.4, 3.6, 0.4, { b: 0.05, ao: 0.3 });
        T.mat(CP.WOOD, 'wood'); T.box(0, 3.4, 0.3, 0.36, 0.36, 1.1, { b: 0.04 }); T.beam([0, 2.5, 0.1], [0, 3.3, 0.75], 0.2, 0.2);
        T.mat(CP.IRON, 'plain', FX.gloss); T.box(0, 3.0, 0, 0.46, 0.12, 0.46);
        if (s > 0) CP.lamp(C, 0, 2.75, 0.8, 1.1, { power: 1.6, reach: 7 });
        T.pop();
      });
    }
  }
  // the niche that takes the boulder
  const nry = Math.atan2(-S.dir[0], -S.dir[1]), [rx, rz] = S.rest, nc = Math.cos(nry), ns = Math.sin(nry);
  const nw = (x, z) => [rx + x * nc + z * ns, rz - x * ns + z * nc];
  for (const [ox, oz, h, q] of [[0, -3.4, 3.4, 1.8], [-2.4, -2.8, 3, 1.5], [2.4, -2.8, 3, 1.5], [-3.3, -0.9, 2.6, 1.3], [3.3, -0.9, 2.6, 1.3]]) {
    const [x, z] = nw(ox, oz);
    W.piece(x, z, () => column(K, x, -0.4, z, q, h, rockCol(P, x, z)), 0);
  }
  for (const s of [-1, 1]) {
    const [x, z] = nw(s * 2.5, 0.6);
    W.piece(x, z, () => { pillar(K, x, z, 0.4, 2.4, { ry: nry }); bowl(K, x, 2.4, z, 0.6); W.fire(x, 2.6, z, 0.45, { reach: 6 }); });
  }
  // broken seal stones
  for (const s of [-1, 1]) { const x = S.at[0] + dx * 2.2 - dz * s * (hw + 0.3), z = S.at[1] + dz * 2.2 + dx * s * (hw + 0.3); if (P.walk(x, z) > -0.3) at(x, z, ry + PI, () => stele(K, 1.1, 2.4, 0.5, { lit: 0.3 })); }

  // camp of the earlier expedition. Angles are measured from the way in.
  const inA = Math.atan2(bz - c.z, bx - c.x);
  const spot = (o, inset) => P.rim(c.x, c.z, inA + o, -inset);
  const place = (o, inset, rad, fn) => {
    for (const k of [0, 0.2, -0.2, 0.4, -0.4, 0.6, -0.6, 0.9, -0.9]) { const e = spot(o + k, inset); if (e.t < c.r + 1 && W.free(e.x, e.z, rad * 0.4) && W.clear(e.x, e.z, -0.6)) { W.piece(e.x, e.z, () => fn(e.x, e.z, e.ry)); W.take(e.x, e.z, rad); return e; } }
    return null;
  };
  const tent = place(2.3, 1.0, 1.8, (x, z, y) => CP.tent(C, x, z, y, 0xb8864a));
  const sup = place(-2.3, 0.9, 1.5, (x, z, y) => CP.supplies(C, x, z, y));
  place(PI, 0.8, 1.6, (x, z, y) => CP.digTable(C, x, z, y));
  place(-1.3, 0.8, 1.4, (x, z, y) => bench(C, x, z, y, AMBER));
  place(1.2, 0.5, 0.6, (x, z, y) => CP.lampPost(C, x, z, y - PI / 2));
  place(-1.8, 0.6, 1, (x, z, y) => { T.push(x, 0, z, y); woodpile(T, 1.6); T.pop(); W.solid(x, z, 0.8); });
  // lanterns strung along the back wall
  if (tent && sup) for (const e of [tent, sup]) {
    const a = Math.atan2(e.z - c.z, e.x - c.x), p0 = P.rim(c.x, c.z, a - 0.45, 0.2), p1 = P.rim(c.x, c.z, a + 0.45, 0.2);
    W.piece(e.x, e.z, () => {
      for (const p of [p0, p1]) { T.mat(CP.WOOD_D, 'wood'); T.box(p.x, 1.8, p.z, 0.18, 3.8, 0.18); }
      CP.stringLights(C, [p0.x, 3.6, p0.z], [p1.x, 3.6, p1.z], 6, 0xffb050, 0.6);
    });
  }
  // campfire
  for (const o of [2.4, -2.4, PI, 1.8, -1.8]) {
    const x = c.x + Math.cos(inA + o) * 2.6, z = c.z + Math.sin(inA + o) * 2.6;
    if (!W.clear(x, z, 0.2) || !W.free(x, z, 0.6)) continue;
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; boulder(K, x + Math.cos(a) * 0.65, 0, z + Math.sin(a) * 0.65, 0.2, 0.28, 0x8a8088); }
    T.mat(0x4a3228, 'wood'); for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4; T.rod([x + Math.cos(a) * 0.45, 0.05, z + Math.sin(a) * 0.45], [x, 0.4, z], 0.07, 0.05, 5); }
    surf(K, PAL.ember, K2.lava); K.lathe(x, 0.04, z, [[0.4, 0], [0, 0.1]], 8);
    W.fire(x, 0.15, z, 0.5, { power: 2.2, reach: 9, n: 12 });
    for (const q of [-1, 1]) { const a = inA + o + q * 1.5, lx = x + Math.cos(a) * 1.4, lz = z + Math.sin(a) * 1.4; T.mat(CP.WOOD_D, 'wood'); T.rod([lx - Math.sin(a) * 0.6, 0.2, lz + Math.cos(a) * 0.6], [lx + Math.sin(a) * 0.6, 0.2, lz - Math.cos(a) * 0.6], 0.22, 0.2, 8, { bottom: true }); }
    W.solid(x, z, 0.8);
    break;
  }
  // shelves of stores against the wall
  around(c, 12, 0.3, 0.6, (x, z, y, k) => {
    W.piece(x, z, () => {
      if (k % 2) {
        T.push(x, 0, z, y);
        T.mat(CP.WOOD_D, 'wood'); for (const s of [-1, 1]) T.box(s * 1.1, 1.2, 0, 0.14, 2.4, 0.6);
        for (let i = 0; i < 3; i++) {
          T.mat(CP.WOOD, 'wood'); T.box(0, 0.3 + i * 0.85, 0, 2.4, 0.08, 0.65);
          for (let j = 0; j < 5; j++) { if (W.R() < 0.2) continue; T.mat(W.pick([0xc85050, 0x5080c8, 0xe0b040, 0x60a868, 0xa070c0]), 'plain', FX.gloss); T.lathe(-0.8 + j * 0.4, 0.34 + i * 0.85, 0, [[0.12, 0], [0.13, 0.25], [0.06, 0.35], [0.06, 0.45], [0, 0.45]], 8); }
        }
        T.pop();
      } else for (let j = 0; j < 4; j++) jar(K, x + r(-0.6, 0.6), z + r(-0.6, 0.6), r(0.7, 1.2), W.pick([0xb06a48, 0x9a7a58, 0x7a6a88]));
    });
    W.solid(x, z, 1.0);
  });
  // a woven rug
  T.push(c.x, 0, c.z, -inA);
  T.mat(0x7a3c34, 'cloth'); T.box(0, 0.015, 0, 4.2, 0.03, 2.8, { b: 0 });
  T.mat(0xc8a468, 'cloth'); T.box(0, 0.035, 0, 3.7, 0.01, 2.3, { b: 0 });
  T.mat(0x5a3a44, 'cloth'); T.box(0, 0.045, 0, 3.3, 0.01, 1.9, { b: 0 });
  T.mat(0xc8a468, 'cloth');
  for (const o of [-1, 0, 1]) { const q = o ? 0.35 : 0.6; T.face([[o - q, 0.055, 0], [o, 0.055, q * 1.2], [o + q, 0.055, 0], [o, 0.055, -q * 1.2]], [0, 1, 0]); }
  for (let i = -6; i <= 6; i++) for (const s of [-1, 1]) T.box(s * 2.2, 0.01, i * 0.21, 0.2, 0.02, 0.06, { b: 0 });
  T.pop();
  W.light(c.x, 4, c.z, 0xffb070, 0.8, 11, { through: true });
}

// ---------------------------------------------------------------- Hall of Names
function names(W, { at, around, shaft }) {
  const { P, K } = W, c = P.names, [tx, tz, tyaw] = P.V.spots.tablet;
  W.plazas.push({ x: c.x, z: c.z, rx: c.r - 0.9, style: 1, wear: 0.1, glow: 0.3 });
  // the great tablet
  W.piece(tx, tz, () => {
    K.push(tx, 0, tz, tyaw);
    surf(K, PAL.slate); K.lathe(0, -0.05, 0, [[1.5, 0, 0.7], [1.5, 0.18], [1.42, 0.24], [0, 0.24]], 8, OCT);
    surf(K, PAL.stoneL); K.lathe(0, 0.19, 0, [[1.1, 0, 0.8], [1.1, 0.16], [1.02, 0.22], [0, 0.22]], 8, OCT);
    K.push(0, 0.4, 0, 0, -0.12);
    surf(K, 0x4a4a6a); K.extrude(archPts(1.5, 2.5, 0.6), -0.2, 0.2, { b: 0.06 });
    metal(K); K.extrude(archPts(1.62, 2.58, 0.64), -0.12, 0.12, { b: 0.03 });
    glyphs(K, 0, 1.05, 0.212, 1.15, 1.5, 0x5a5a80, 1.0);
    glow(K, 0xffc860, 0.8); K.push(0, 2.1, 0.21); star(K, 0.24, 0.08, 0, 0.08); K.pop();
    K.pop();
    K.pop();
    W.halo(tx, 1.8, tz, 2.6, 0xffc860, 0.16);
    W.spark(tx, 0.3, tz, { n: 16, spread: 1.4, rise: 3, speed: 0.15, size: 0.06, col: 0xffd080 });
  }, 2);
  W.area.circ(tx, tz, 0.7); W.take(tx, tz, 2);
  W.light(tx + Math.sin(tyaw) * 1.5, 2.5, tz + Math.cos(tyaw) * 1.5, 0xffd090, 1.5, 9);
  shaft(tx, tz, 2.4, 0xfff0d0, 0.7);
  // stelae of past challengers, candles at their feet
  around(c, 12, 0.6, 0.5, (x, z, ry, k) => {
    if (k % 4 === 2) { brazier(W, x, z, 0.8, 1.1, { col: 0x80a8ff, power: 1.6 }); return; }
    at(x, z, ry, () => stele(K, 1.0, W.r(1.8, 2.6), 0.4, { lit: W.r(0.2, 0.7), col: W.pick([PAL.stone, PAL.stoneL, 0xb0a8b8]) }));
    W.solid(x, z, 0.65);
    for (let i = 0; i < 3; i++) {
      const o = (i - 1) * 0.35, px = x + Math.sin(ry) * 0.7 + Math.cos(ry) * o, pz = z + Math.cos(ry) * 0.7 - Math.sin(ry) * o, h = W.r(0.15, 0.35);
      surf(K, 0xf0e4c8, K2.plain); K.cyl(px, 0, pz, 0.06, 0.06, h, 6);
      glow(K, 0xffb040); K.ball(px, h + 0.08, pz, 0.04, 0.08, 0.04, 6, 4);
    }
  }, 0.26);
  // a memorial behind the tablet
  const back = Math.atan2(-Math.cos(tyaw), -Math.sin(tyaw)), e = P.rim(c.x, c.z, back, 0.2);
  W.piece(e.x, e.z, () => {
    K.push(e.x, 0, e.z, e.ry);
    surf(K, PAL.stone, K2.brick); K.box(0, 2.8, -0.8, 4.4, 6, 1.4, { b: 0.08, ao: 0.3 });
    surf(K, PAL.stoneL); K.box(0, 5.9, -0.7, 4.9, 0.4, 1.8, { b: 0.06 });
    K.push(0, 0, -0.1); niche(K, 2.8, 4.6, { back: 0x2e2e50 }); glyphs(K, 0, 2.1, 0.06, 2.2, 2.6, 0x5a5a80, 0.8); K.pop();
    crest(K, 0, 6.9, -0.5, 0.8, { glow: 0.7, rays: 12, both: true });
    K.pop();
  }, 0);
  // stelae lining the way in
  const way = alongTunnel({ pts: P.T.names.pts }, 3).filter((s) => P.D.main.d(s.x, s.z, 6) > 1 && Math.hypot(s.x - c.x, s.z - c.z) > c.r + 0.5);
  for (const s of way) for (const sg of [-1, 1]) {
    const x = s.x - s.dz * sg * (s.w + 0.1), z = s.z + s.dx * sg * (s.w + 0.1);
    if (P.walk(x, z) < -0.5) continue;
    at(x, z, Math.atan2(s.dz * sg, -s.dx * sg), () => stele(K, 1.1, W.r(2, 2.8), 0.4, { lit: 0.4 }));
    if (sg > 0) W.light(s.x, 2, s.z, 0xffc880, 1.0, 7);
  }
}

// ---------------------------------------------------------------- loose stones
function scatter(W, near) {
  const { P, K } = W, R = W.R, r = (a, b) => W.r(a, b);
  const skip = reserved(P);
  for (const L of W.loops) for (let i = 0; i < L.length; i++) {
    const p = L[i];
    if (R() > 0.55 * QUALITY.k || skip(p.x, p.z)) continue;
    const o = r(0.2, 1.6), x = p.x - p.nx * o, z = p.z - p.nz * o;
    if (P.walk(x, z) > 0.3 || !W.clear(x, z, 0) || P.grooves.some((g) => near(g, x, z, 2.2))) continue;
    const heat = P.heat(x, z), c = heat > 0.5 ? PAL.basalt : mul(rockCol(P, x, z), 1.05);
    const n = 1 + ((R() * 4) | 0);
    for (let k = 0; k < n; k++) { const s = r(0.08, 0.26) * (k ? 1 : 1.5); boulder(K, x + r(-0.6, 0.6), -0.02, z + r(-0.6, 0.6), s, s * 1.1, c, { lo: true, detail: heat > 0.5 ? 1.3 : 0.4 }); }
  }
  // dust drifting through the halls
  const [x0, z0, x1, z1] = W.D.box;
  for (let i = 0, n = 0; i < 400 && n < 70; i++) {
    const x = r(x0, x1), z = r(z0, z1);
    if (P.walk(x, z) > -1 || P.heat(x, z) > 0.3) continue;
    W.spark(x, 0.4, z, { n: 5, spread: 4, h: 3, rise: 1.5, speed: 0.06, size: 0.05, col: P.depth(z) > 0.6 ? 0xc8c0ff : 0xffd8a8, k: 1.6, a: FIX }); n++;
  }
}
