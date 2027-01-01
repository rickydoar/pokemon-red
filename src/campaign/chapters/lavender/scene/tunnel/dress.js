import { smooth, fbm, clamp } from '../../../../../core.js';
import { crag, boulder, buttress } from '../../../../../hd/cave/forms.js';
import { face } from '../../../../geo.js';
import { TUNNEL } from '../../layout/tunnel.js';
import { ALCOVES, BORES, WATER_Y } from './plan.js';
import { rockColor, lichenAt } from './shell.js';
import { count } from './kit.js';
import * as T from './props.js';
import * as Fm from './forms.js';
import * as fx from './fx.js';
import { sameDungeon } from '../../../../dungeons/floors.js';
import { steps, floorBoard } from '../../floors/rocktunnel/scene/steps.js';

// Where everything in Rock Tunnel goes.

const GLOW = [0x50d8b0, 0x70b8f0, 0xc890f0, 0x50d8b0, 0xf0b060];
const along = (r, t) => r[clamp(Math.round(t * (r.length - 1)), 0, r.length - 1)];

export function dress(C, shell) {
  const { P, look } = C, D = P.D, { walk, wall, floor, route, trails } = P;
  const S = TUNNEL.spots, H = TUNNEL.halls;

  // keep every anchor clear
  for (const [k, [x, z]] of Object.entries(S)) C.claim(x, z, k === 'onix' ? 4 : 2.2);
    for (const [x, z, r] of D.spots) C.claim(x, z, Math.min(r, 2.2));
  for (const [x, z, r] of D.roam || []) C.claim(x, z, r * 0.6);

  /** Point beside a route sample, `off` metres past the edge of the floor on side s. */
  const beside = (q, s, off = 0.4) => {
    const nx = -q.dz * s, nz = q.dx * s, d = P.cast(walk, q.x, q.z, nx, nz, 20) + off;
    return { x: q.x + nx * d, z: q.z + nz * d, nx, nz, d, ry: Math.atan2(-nx, -nz) };
  };
  /** Point on the rim of a round chamber at angle a. */
  const rimAt = (cx, cz, a, off = 0.5) => {
    const nx = Math.cos(a), nz = Math.sin(a), d = P.cast(walk, cx, cz, nx, nz, 20) + off;
    return { x: cx + nx * d, z: cz + nz * d, nx, nz, d, ry: Math.atan2(-nx, -nz) };
  };
  const frame = (q, kind, o = {}) => {
    const a = beside(q, 1, 0.35), b = beside(q, -1, 0.35);
    if (a.d > 7 || b.d > 7) return false;
    const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, w = Math.hypot(a.x - b.x, a.z - b.z);
    T.timberSet(C, mx, mz, Math.atan2(-(a.z - b.z), a.x - b.x), w, o.h ?? 4.3, { kind, ...o });
    return true;
  };
  const offsetLine = (r, t0, t1, off, n = 8) => Array.from({ length: n + 1 }, (_, i) => { const q = along(r, t0 + ((t1 - t0) * i) / n), o = typeof off === 'function' ? off(i / n) : off; return [q.x - q.dz * o, q.z + q.dx * o]; });

  exits(C);
  floorBoard(C, 31.2, -41.2, -1.9, '1F');
  camp(C);
  pillars(C);

  // ---------- the old workings ----------
  // rails run in from the south mouth to a siding
  {
    const E = P.exits[0], [sx, sz] = ALCOVES.siding;
    const cv = T.rails(C, [[E.mx - 1.7, E.mz - 1], [E.x - 1.8, E.z + 1], [-32.6, 42], [-35.5, 39.5], [sx - 0.5, sz + 0.5], [sx - 1, sz - 3]], { wear: 0.25 });
    const p = cv.getPointAt(0.86), t = cv.getTangentAt(0.86);
    T.cart(C, p.x, p.z, Math.atan2(t.x, t.z));
    for (let i = 0; i <= 10; i++) { const q = cv.getPointAt(i / 10); C.claim(q.x, q.z, 1.3); }
    T.stash(C, -37.8, 31.2, 1.9, 0.9);
    C.rubble(sx - 1, sz - 3.6, 1.4, 12, 0.45);
  }
  // timber sets in the narrows
  frame(along(route, 0.135), 'broken', { side: -1, lamp: -1 });
  frame(along(route, 0.175), 'full', { hang: true });
  frame(along(route, 0.285), 'full', { lamp: 1 });
  frame(along(route, 0.315), 'broken', { side: -1 });
  frame(along(route, 0.445), 'broken', { side: 1, lamp: 1, lit: false });
  frame(along(route, 0.47), 'posts');
  frame(along(route, 0.525), 'full', { lag: 2, hang: true });
  frame(along(route, 0.645), 'broken', { side: 1 });
  frame(along(route, 0.685), 'posts');
  frame(along(route, 0.755), 'full', { lamp: -1, power: 0.9 });
  frame(along(route, 0.805), 'broken', { side: 1 });
  frame(along(route, 0.905), 'full', { hang: true });

  // echo hall: the main dig
  {
    const [wx, wz] = ALCOVES.works;
    T.scaffold(C, wx - 1.5, wz - 0.6, 0.1, 5, 2.8);
    T.winch(C, wx + 4.2, wz + 0.6, -0.35);
    T.ropeLine(C, [wx + 0.9, 3.8, wz + 0.5], [wx + 3, 3.5, wz + 0.2], 0.5);
    const [tx, tz] = ALCOVES.store;
    T.stash(C, tx - 0.5, tz + 0.6, Math.PI + 0.3);
    T.fallen(C, tx + 2.2, tz + 0.8, 0.4, 3);
    T.rails(C, [[wx + 3, wz + 3], [1, 16], [-2.5, 18.5], [-6, 20]], { wear: 0.45, fade: true });
    T.lanternPost(C, -6.5, 17.6, 0.9, { sign: true, power: 1.2 });
    C.rubble(wx - 5, wz + 1.5, 1.5, 14, 0.5);
    T.pickaxe(C.K, wx - 4.6, 0.3, wz + 2.2, 1, 2.4);
  }
  // the haulage loop
  if (trails.loop) {
    const L = trails.loop;
    T.rails(C, offsetLine(L, 0.1, 0.47, 1.3, 10), { wear: 0.3, fade: true });
    T.rails(C, offsetLine(L, 0.62, 0.9, -1.3, 8), { wear: 0.5, fade: true });
    for (const [t, k, o] of [[0.17, 'full', { lamp: 1, power: 0.9 }], [0.27, 'full', { hang: true }], [0.37, 'broken', { side: -1 }], [0.68, 'full', {}], [0.78, 'broken', { side: 1, lamp: 1, lit: false }]]) frame(along(L, t), k, { h: 3.8, ...o });
    const [hx, hz] = ALCOVES.haul;
    T.cart(C, hx + 0.6, hz + 0.4, 0.8, { tip: 1.35 });
    C.rubble(hx - 0.8, hz - 0.6, 1.6, 16, 0.35, 0x8a7060);
    T.stash(C, hx + 2.4, hz - 1.8, -2.4, 0.85);
    T.lanternPost(C, hx - 2.6, hz + 1.6, -0.6, { power: 1.1 });
    T.ropeFence(C, [0.55, 0.58, 0.61, 0.64].map((t) => { const b = beside(along(L, t), -1, 0.2); return [b.x, b.z]; }));
    const a = beside(along(L, 0.17), 1, 0.35), b = beside(along(L, 0.27), 1, 0.35);
    T.ropeLine(C, [a.x, 3.2, a.z], [b.x, 3.2, b.z], 0.9, { rags: 0xb85a40 });
  }
  // bend: a winch over an old shaft
  {
    const [x, z] = ALCOVES.shaft;
    T.winch(C, x - 0.6, z, Math.PI / 2 + 0.2);
    T.fallen(C, x + 0.5, z - 3.6, 1.2, 3);
    const b = rimAt(H.bend[0], H.bend[1], 2.75, 0.5);
    T.cairn(C, b.x, b.z);
    T.ropeFence(C, [2.2, 2.4, 2.6].map((a) => { const q = rimAt(H.bend[0], H.bend[1], a, 0.2); return [q.x, q.z]; }));
  }
  // north hall: a cave-in
  {
    const [x, z] = ALCOVES.fall;
    for (let i = 0; i < 16; i++) { const a = C.r(0, 6.28), d = C.r(0, 4.5), s = C.r(0.5, 1.5) * (1.2 - d / 7); C.stone(x + Math.cos(a) * d * 1.2, z - 0.5 + Math.sin(a) * d * 0.5, s, rockColor(P, look, x, 1, z)); }
    C.rubble(x, z + 1.5, 5, 40, 0.35);
    C.group(x, z, 2, (K) => {
      for (const [ox, oz, tx, ty, tz] of [[-3, 0.5, -1.5, 3.2, -1], [2.5, 0.8, 1.2, 2.6, -1.2], [-0.5, 1.2, 1.8, 1.8, -0.5]]) { K.mat(K.vary(T.WOOD_D, 0.1), 'wood'); K.beam([x + ox, 0, z + oz], [x + tx, ty, z + tz], 0.4, 0.4); }
      K.mat(T.WOOD, 'wood'); K.beam([x - 3.5, 2.2, z - 0.6], [x + 1, 3.4, z - 1.2], 0.42, 0.42);
    });
    T.ropeLine(C, [x + 1, 3.4, z - 1.2], [x + 5, 3, z], 0.5, { cut: true });
    T.rails(C, [[x - 1, z + 2.5], [x - 2, z + 5], [x - 5, z + 7.5], [x - 9, z + 8.5]], { wear: 0.5, fade: true });
    C.claim(x, z, 6);
    const b = rimAt(H.north[0], H.north[1], 1.9, 0.6);
    T.cart(C, b.x, b.z + 0.8, 1.3, { tip: -1.4 });
    T.fallen(C, b.x + 4, b.z + 0.5, 0.2, 4);
    // a thin crack of daylight over the fall
    C.beamL.push({ a: [x + 1, 14, z - 1], b: [x - 0.5, 0, z + 3], r0: 0.8, r1: 2, col: 0xc8d8ff, k: 0.07, fade: 0.2 });
    C.lightAt(x - 0.5, 3, z + 3, 0xa8c0ff, 0.7, 7);
    for (let i = 0; i < count(30); i++) C.mote(x + C.r(-1.5, 1.5), C.r(0.5, 6), z + 2 + C.r(-1.5, 1.5), 0xd0dcff, { rise: 1, drift: 0.4, k: 2 });
  }

  deep(C, rimAt);
  nook(C, rimAt);
  grotto(C, rimAt);
  den(C);
  scatter(C, shell, beside);
}

// ---------------- daylight at both mouths ----------------
export function exits(C) {
  const P = C.P;
  P.exits.forEach((E, i) => {
    if (sameDungeon(E.p.area, E.p.to)) return steps(C, E);
    const dusk = E.p.to === 'k_lavender';
    const look = dusk ? { sky: 0x8a78c8, glow: 0xffb890, hill: 0x8a78a8, near: 0x6a7a68, dusk: 1 } : { sky: 0x78b8f0, glow: 0xffe6b8, hill: 0xa8b8c8, near: 0x7aa050 };
    const light = dusk ? 0xffb48c : 0xffe0b0;
    const at = (d, s = 0) => [E.x + E.ox * d - E.oz * s, E.z + E.oz * d + E.ox * s];
    const ry = E.yaw; // local +Z faces into the cave
    const [mx, mz] = at(E.len);
    C.extra.push((U) => { const m = fx.mouth(U, { w: 4.6, h: 6.2, ...look }); m.position.set(mx, 0, mz); m.rotation.y = ry; return m; });
    C.extra.push((U) => { const m = fx.spill(U, 4.5, 16, light, 0.4); const [x, z] = at(E.len + 0.5); m.position.set(x, 0, z); m.rotation.y = ry; return m; });
    // rock jambs and a brow framing the mouth
    const v0 = C.forms.n, col = rockColor(P, C.look, mx, 2, mz);
    for (const s of [-1, 1]) {
      const [x, z] = at(E.len + 0.8, s * 4.4);
      crag(C.forms, C.R, x, -0.4, z, 1.6, 6, 2, col, { rot: ry, taper: 0.85, lean: [-s * 0.12, -0.1], tilt: 0.2 });
      const [x2, z2] = at(E.len - 1.2, s * 4.5);
      crag(C.forms, C.R, x2, -0.4, z2, 1.2, 3 + C.r(0, 1), 1.4, col, { rot: ry, taper: 0.75, lean: [-s * 0.05, 0] });
      const [x3, z3] = at(E.len + 2.6, s * 3.2);
      boulder(C.forms, C.R, x3, 5.6, z3, 2.4, 1.6, 2, col, { rot: ry });
    }
    const [lx, lz] = at(E.len + 3.4);
    boulder(C.forms, C.R, lx, 6.6, lz, 4.5, 1.4, 2.2, col, { rot: ry });
    Fm.own(C.forms, v0, { form: 0.5 });
    // a backing of rock closes the throat behind the view
    { const [x, z] = at(E.len + 6.5); const v1 = C.decor.n; boulder(C.decor, C.R, x, 3, z, 7, 6, 3, col, { rot: ry }); Fm.own(C.decor, v1, { form: 0.5 }); }
    // timber portal
    const [fx0, fz0] = at(1.2), half = Math.max(P.cast(P.walk, fx0, fz0, -E.oz, E.ox, 8), 3) + 0.3;
    T.timberSet(C, fx0, fz0, ry, Math.min(half, 4.6) * 2, 3.9, { kind: 'full', lag: 0, lamp: i ? -1 : 1, power: 0.8 });
    // light
    for (const [d, p, r] of [[E.len - 1, 2.4, 14], [E.len - 6, 1.3, 12], [E.len - 11, 0.5, 10]]) { const [x, z] = at(d); C.lightAt(x, 3, z, light, p, r); }
    C.halo(mx, 2.8, mz, 6.5, light, 0.35);
    const [bx, bz] = at(E.len - 12);
    C.beamL.push({ a: [mx, 3.6, mz], b: [bx, 0.3, bz], r0: 2.4, r1: 3.8, col: light, k: 0.06, fade: 0.8 });
    for (let k = 0; k < count(40); k++) { const [x, z] = at(E.len - C.r(1, 12), C.r(-2.5, 2.5)); C.mote(x, C.r(0.4, 3.5), z, light, { rise: 1, drift: 0.6, k: 2.2 }); }
    // the outside creeps in
    for (let d = E.len + 2; d > E.len - 9; d -= 2) { const [x, z] = at(d); C.mask('grass', x, z, 5, clamp((d - (E.len - 9)) / 7, 0, 0.95)); }
    for (let k = 0; k < count(46); k++) {
      const d = E.len - Math.pow(C.R(), 1.5) * 8, s = (C.R() < 0.5 ? -1 : 1) * C.r(1.6, 3.6), [x, z] = at(d, s);
      Fm.tuft(C, x, z, C.r(0.35, 0.7), dusk ? 0x5e7a54 : 0x6a8c40);
    }
    for (let d = -2; d < E.len + 3; d += 2) { const [x, z] = at(d); C.claim(x, z, 4.5); }
  });
}

// ---------------- the hiker's camp ----------------
function camp(C) {
  const [hx, hz] = TUNNEL.spots.hiker, K = C.K;
  T.tent(C, -19.8, 35.2, face(-19.8, 35.2, hx - 1, hz + 3));
  T.lanternRack(C, -22.6, 31.0, face(-22.6, 31.0, -28, 37));
  T.campfire(C, -23.4, 37.2);
  T.pack(K, -21.6, 38.6, -1.9); T.pack(K, -20.9, 39.4, -1.2, 0xa0603a);
  T.coil(K, -22.4, 0, 39.8, 0.32);
  // a lantern set down by the hiker
  T.lantern(C, -24.9, 0.27, 35.3, 1.2, { power: 0.6, reach: 4, body: 0x3e6a5a });
  T.lantern(C, -21.9, 0.27, 33.0, 1.2, { lit: false, body: 0x8a3a2e });
  C.claim(-21, 36, 5.5);

  // second post near the far mouth
  const [x2, z2] = TUNNEL.spots.hiker2;
  T.lanternPost(C, x2 - 0.6, z2 - 2.8, -0.6, { sign: true, power: 1.8, reach: 10 });
  const [rx, rz] = ALCOVES.rest;
  T.stash(C, rx + 0.8, rz + 0.6, face(rx, rz, 26, -43), 0.85);
  T.cairn(C, x2 - 2.4, z2 - 1.2, 0.9);
  T.pack(K, x2 + 0.6, z2 - 3.1, 0.8, 0x7a5a8a);
}

function pillars(C) {
  TUNNEL.pillars.forEach(([x, z, r], i) => {
    const col = rockColor(C.P, C.look, x, 2, z);
    if (i % 2 === 0) {
      Fm.stack(C, x, z, r, 6.5, col);
      // shoring timbers wedged against it
      C.group(x, z, 1, (K) => {
        for (const a of [0.6, 2.6, 4.4]) { const c = Math.cos(a), s = Math.sin(a); K.mat(K.vary(T.WOOD_D, 0.1), 'wood'); K.beam([x + c * (r + 0.3), -0.2, z + s * (r + 0.3)], [x + c * (r * 0.7), 3.2, z + s * (r * 0.7)], 0.3, 0.3); K.mat(T.ROPE, 'rope'); K.cyl(x + c * (r + 0.3 - (0.3 + r * 0.3) * 0.47), 1.3, z + s * (r + 0.3 - (0.3 + r * 0.3) * 0.47), 0.22, 0.22, 0.2, 8); }
      });
    } else {
      Fm.column(C, x, z, r, 7, col);
      for (let k = 0; k < 6; k++) { const a = k * 1.05 + 0.3; C.spire(x + Math.cos(a) * r * 0.95, z + Math.sin(a) * r * 0.95, C.r(0.8, 2), 0.3, col, 0); }
      C.mask('damp', x, z, 4.5, 0.7);
      for (let k = 0; k < 3; k++) { const a = k * 2.1; C.drip(x + Math.cos(a) * (r + 1.2), z + Math.sin(a) * (r + 1.2), 7, 0, { k: 0.7 }); }
    }
    C.rubble(x, z, r + 1.2, 14, 0.25, col);
    C.claim(x, z, r + 1);
  });
}

// ---------------- deep hall: dripstone ----------------
function deep(C, rimAt) {
  const P = C.P, [cx, cz] = TUNNEL.halls.deep, col = rockColor(P, C.look, cx, 1, cz);
  for (const A of [ALCOVES.dripA, ALCOVES.dripB]) {
    const [ax, az, rx, rz] = A;
    for (let i = 0; i < 9; i++) {
      const x = ax + C.r(-0.85, 0.85) * rx, z = az + C.r(-0.7, 0.7) * rz;
      if (P.walk(x, z) < 0.6 || P.wall(x, z) > -0.3 || !C.free(x, z, 0.5)) continue;
      const h = C.r(1.2, 3.8); C.spire(x, z, h, h * 0.22, col, 2); C.claim(x, z, 0.8);
    }
    C.mask('damp', ax, az, 8, 0.8);
    for (let i = 0; i < count(5); i++) C.drip(ax + C.r(-1, 1) * rx, az + (cz - az) * 0.35 + C.r(-2, 2), 7.5, undefined, { k: 0.7 });
  }
  for (const a of [1.5, -1.3]) {
    const q = rimAt(cx, cz, a, 0), d = P.cast(P.wall, q.x, q.z, q.nx, q.nz, 10);
    const tips = Fm.overhang(C, q.x + q.nx * (d + 0.8), 4.4, q.z + q.nz * (d + 0.8), -q.nx, -q.nz, 1.8, 2, col, 5);
    for (const [x, y, z] of tips.filter((_, i) => i % 2 === 0)) C.drip(x, z, y);
  }
  C.lightAt(cx + 2, 3, cz + 6, 0x90c8a0, 0.35, 10);
}

// ---------------- dripping nook ----------------
function nook(C, rimAt) {
  const P = C.P, [cx, cz] = TUNNEL.nook, col = rockColor(P, C.look, cx, 1, cz), tint = 0x48b8c8;
  C.extra.push((U) => fx.water(U, { x0: cx - 22, z0: cz - 20, w: 36, d: 34 }, WATER_Y, (x, z) => WATER_Y - P.floor(x, z), tint));
  C.mask('damp', cx - 4, cz - 4, 14, 0.8); C.mask('moss', cx - 5, cz - 5, 12, 0.6);
  // overhangs dripping into the pool
  const [px, pz] = ALCOVES.pool;
  for (const a of [-2.6, -1.9, -1.2, 2.9]) {
    const ox = a > 2 ? ALCOVES.pool2[0] : px, oz = a > 2 ? ALCOVES.pool2[1] : pz, nx = Math.cos(a), nz = Math.sin(a), d = P.cast(P.wall, ox, oz, nx, nz, 14);
    const tips = Fm.overhang(C, ox + nx * (d + 0.6), 4.4, oz + nz * (d + 0.6), -nx, -nz, 2.4, 3, col, 6);
    for (const [x, y, z] of tips) if (P.pool(x, z) < -0.3) C.drip(x, z, y, WATER_Y, { r: 1.1, k: 1.3, period: C.r(1.8, 3.2) });
  }
  for (let i = 0, n = 0; i < 200 && n < count(10); i++) { const x = px + C.r(-9, 9), z = pz + C.r(-5, 12); if (P.pool(x, z) < -1) { C.drip(x, z, 8, WATER_Y, { r: 1.3, k: 1.2, period: C.r(2, 4) }); n++; } }
  // a thin trickle down the back wall
  {
    const a = -2.25, nx = Math.cos(a), nz = Math.sin(a), d = P.cast(P.wall, px, pz, nx, nz, 14) - 0.9, x = px + nx * d, z = pz + nz * d;
    C.extra.push((U) => fx.trickle(U, x, 4.2, z, WATER_Y, 0.9, -nx, -nz, 0x70c8d8));
    C.mist(x - nx, 0.3, z - nz, 2.5, tint, 0.12);
  }
  C.lightAt(px, 1.5, pz, tint, 1.1, 12); C.lightAt(ALCOVES.pool2[0], 1.2, ALCOVES.pool2[1], tint, 0.7, 8);
  for (let i = 0; i < 5; i++) C.mist(px + C.r(-5, 4), 0.3, pz + C.r(-3, 5), 4, tint, 0.07);
  // shore stones and dripstone
  for (let i = 0, n = 0; i < 600 && n < count(50); i++) {
    const x = cx - 4 + C.r(-14, 12), z = cz - 3 + C.r(-14, 12), pd = P.pool(x, z);
    if (pd < -0.3 || pd > 0.8 || P.wall(x, z) > 0) continue;
    C.stone(x, z, C.r(0.15, 0.45), 0x7a7a74, { sy: 0.6 }); n++;
  }
  for (const a of [1.5, 1.9, 2.3, -0.6, -0.2, 2.6]) {
    const q = rimAt(cx, cz, a, 1.0);
    if (P.pool(q.x, q.z) < 0.8 || q.d > 10) continue;
    C.spire(q.x, q.z, C.r(1.4, 3), undefined, col, 3); C.claim(q.x, q.z, 1.2);
  }
  // stones standing in the water
  for (const [ox, oz, h] of [[-2, -1, 2.6], [2.5, -2, 1.8], [-4, 2, 1.5]]) {
    const x = px + ox, z = pz + oz; if (P.pool(x, z) > -1) continue;
    C.stone(x, z, 1.1, col, { y: WATER_Y - 0.3 });
    const g = C.ground; C.ground = () => WATER_Y + 0.2; C.spire(x, z, h, 0.45, col, 0); C.ground = g;
  }
  for (let i = 0; i < count(40); i++) C.mote(px + C.r(-7, 7), C.r(0.3, 3), pz + C.r(-5, 8), 0x90e0e8, { rise: 1, drift: 0.8, k: 1.5 });
  // puddles on the way in
  const L = P.trails.nook;
  if (L) for (let t = 0.35; t < 0.9; t += 0.12) { const q = along(L, t), s = (t * 100) % 2 > 1 ? 1 : -1, x = q.x - q.dz * 1.8 * s, z = q.z + q.dx * 1.8 * s; C.drip(x, z, 6.5, 0, { k: 0.8 }); C.mask('damp', x, z, 2.5, 0.8); }
}

// ---------------- glowcap grotto ----------------
function grotto(C, rimAt) {
  const P = C.P, [cx, cz] = TUNNEL.grotto;
  C.mask('moss', cx, cz, 13, 0.5);
  // giants around the back
  const giants = [[-2.9, 4.6, 2.0, 0], [-2.2, 3.4, 1.5, 1], [-1.55, 5.4, 2.4, 0], [-0.9, 3.6, 1.5, 2], [-0.25, 4.4, 1.9, 1], [0.45, 3.0, 1.3, 3], [1.05, 3.8, 1.6, 0], [3.0, 2.8, 1.2, 2]];
  giants.forEach(([a, h, r, c], i) => {
    const q = rimAt(cx, cz, a, 1.8 + (i % 2) * 1.0);
    if (q.d > 13) return;
    Fm.glowcap(C, q.x, q.z, h, r, GLOW[c], { lean: [-q.nx * 0.22, -q.nz * 0.22], bell: i % 3 === 1 });
    for (let k = 0; k < 2; k++) { const b = a + (k ? 0.22 : -0.2), o = rimAt(cx, cz, b, C.r(0.9, 1.6)); Fm.glowcap(C, o.x, o.z, h * C.r(0.3, 0.45), r * 0.45, GLOW[(c + k * 2) % 5], { lean: [-o.nx * 0.2, -o.nz * 0.2], bell: !k, power: 0 }); }
    C.claim(q.x, q.z, 1.5);
    const d = P.cast(P.wall, q.x, q.z, q.nx, q.nz, 8);
    if (i % 2 === 0) Fm.shelves(C, q.x + q.nx * (d - 0.3), 1.2, q.z + q.nz * (d - 0.3), -q.nx, -q.nz, GLOW[(c + 1) % 5], 4);
  });
  for (let i = 0; i < count(26); i++) {
    const a = C.r(0, 6.283), q = rimAt(cx, cz, a, C.r(-0.6, 3.5));
    if (q.d > 13 || P.wall(q.x, q.z) > -0.4 || !C.free(q.x, q.z, 0.2)) continue;
    if (i % 3) C.caps(q.x, q.z, GLOW[i % 5], 5, C.r(0.2, 0.4), i % 2 ? 0.5 : 0); else for (let k = 0; k < 3; k++) C.grass(q.x + C.r(-0.6, 0.6), q.z + C.r(-0.6, 0.6), GLOW[i % 5], 0.5);
  }
  C.lightAt(cx, 3, cz, GLOW[0], 0.6, 14, { through: true });
  for (let i = 0; i < count(90); i++) { const a = C.r(0, 6.28), d = C.r(0, 10); C.mote(cx + Math.cos(a) * d, C.r(0.4, 4.5), cz + Math.sin(a) * d, GLOW[i % 5], { rise: 1.6, drift: 0.8, k: 2 }); }
  for (let i = 0; i < 4; i++) C.mist(cx + C.r(-5, 5), 0.6, cz + C.r(-5, 5), 5, GLOW[i], 0.06);
  // the lost traveller's dropped pack
  const [lx, lz] = TUNNEL.spots.lost; T.pack(C.K, lx + 1.3, lz - 1.4, 2.5, 0x9a4a5a); T.lantern(C, lx + 0.6, 0.25, lz - 2, 1.1, { lit: false });
  // mushrooms lead the way in
  const L = P.trails.grotto;
  if (L) for (let i = 0; i < 9; i++) {
    const q = along(L, 0.3 + i * 0.055), s = i % 2 ? 1 : -1, nx = -q.dz * s, nz = q.dx * s, d = P.cast(P.walk, q.x, q.z, nx, nz, 8) + 0.1;
    C.caps(q.x + nx * d, q.z + nz * d, GLOW[i % 5], 5, 0.25 + i * 0.02, 0.6);
    if (i > 4) Fm.glowcap(C, q.x + nx * (d + 0.6), q.z + nz * (d + 0.6), 1.3, 0.6, GLOW[(i + 1) % 5], { power: 0.4, bell: i % 2 === 0 });
  }
}

// ---------------- Onix's den ----------------
function den(C) {
  const P = C.P, [cx, cz] = TUNNEL.secret, col = rockColor(P, C.look, cx, 1, cz);
  for (const B of BORES) {
    Fm.bore(C, B, col);
    C.claim(B.x, B.z, B.r + 2.5);
    C.lightAt(B.x - B.dx * 3.5, 3, B.z - B.dz * 3.5, 0xe0c0a0, 0.9, 8);
    for (let i = 0; i < count(14); i++) C.mote(B.x - B.dx * C.r(0, 3) + C.r(-2, 2), C.r(0.5, 4), B.z - B.dz * C.r(0, 3) + C.r(-2, 2), 0xd8c0a0, { rise: -1.5, drift: 0.5, k: 1.2 });
  }
  // cast-off segments, split and half buried around the wall
  const shed = [[0.05, 8.5, 1.8, 0.5, 0.9], [0.4, 9, 1.4, 1.3, 1.5], [0.75, 8.3, 1.1, 0.2, 0.7], [1.05, 8.9, 0.8, 1.2, 1.4], [2.25, 8.6, 1.0, 0.4, 0.8], [2.6, 8.5, 1.6, 0.8, 1.2], [-2.3, 9.3, 1.1, 1.3, 1.5], [-1.17, 9.3, 1.0, 0.6, 1.0]];
  for (const [a, d, r, pitch, open] of shed) {
    const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
    Fm.husk(C, x, z, r, { yaw: a + Math.PI + C.r(-1.2, 1.2), pitch, open, lift: open > 1.3 ? -0.1 : 0.35 });
    Fm.flakes(C, cx + Math.cos(a) * (d - 1.8), cz + Math.sin(a) * (d - 1.8), 4, 1.1);
    C.rubble(x, z, r * 1.4, 5, 0.35, col);
    C.claim(x, z, r);
  }
  Fm.flakes(C, cx + 1, cz + 2, 10, 5);
  C.lightAt(cx, 4, cz, 0xc8b8a8, 0.5, 14, { through: true });
  C.beamL.push({ a: [cx - 3, 16, cz - 4], b: [cx, 0, cz], r0: 1.2, r1: 3, col: 0xe0d0c0, k: 0.05, fade: 0.2 });
  for (let i = 0; i < 3; i++) C.mist(cx + C.r(-5, 5), 0.5, cz + C.r(-5, 5), 5, 0xb0a090, 0.06);

  // the way in hides between leaning slabs
  const L = P.trails.secret;
  if (L) {
    const q = along(L, 0.27), v0 = C.forms.n, wc = rockColor(P, C.look, q.x, 1, q.z);
    for (const s of [-1, 1]) {
      const nx = -q.dz * s, nz = q.dx * s, d = P.cast(P.walk, q.x, q.z, nx, nz, 6), sh = s * 0.8;
      const bx = q.x + q.dx * sh, bz = q.z + q.dz * sh;
      crag(C.forms, C.R, bx + nx * (d + 1.4), -0.4, bz + nz * (d + 1.4), 1.3, 5, 1.7, wc, { rot: Math.atan2(q.dx, q.dz), taper: 0.85, lean: [s * 0.2, 0], tilt: 0.3 });
      boulder(C.forms, C.R, bx + nx * (d + 1.1) - q.dx * 1.6, 0.9, bz + nz * (d + 1.1) - q.dz * 1.6, 1.2, 1.5, 1.3, wc);
      C.rubble(bx + nx * (d + 0.1) - q.dx * 2.4, bz + nz * (d + 0.1) - q.dz * 2.4, 1, 8, 0.3, wc);
    }
    // staggered outcrops further in break the line of sight
    [[0.38, 1], [0.5, -1]].forEach(([t, s]) => {
      const m = along(L, t), nx = -m.dz * s, nz = m.dx * s, d = P.cast(P.walk, m.x, m.z, nx, nz, 6);
      crag(C.forms, C.R, m.x + nx * (d + 1.1), -0.4, m.z + nz * (d + 1.1), 1.5, 4.4, 1.6, wc, { rot: Math.atan2(m.dx, m.dz), taper: 0.8, lean: [s * 0.22, 0], tilt: 0.3 });
      C.claim(m.x, m.z, 3);
    });
    Fm.own(C.forms, v0, { form: 0.35 });
    C.claim(q.x, q.z, 5);
    const m = along(L, 0.55); Fm.flakes(C, m.x, m.z, 6, 1.5);
  }
}

// ---------------- scattered dressing ----------------
function scatter(C, shell, beside) {
  const { P, look } = C, { walk, wall, floor, route } = P;
  const rim = shell.rim.filter((_, i) => i % 3 === 0);
  for (let i = rim.length - 1; i > 0; i--) { const j = (C.R() * (i + 1)) | 0; [rim[i], rim[j]] = [rim[j], rim[i]]; }
  const quiet = (x, z) => P.denK(x, z) > 0.1 || P.groveK(x, z) > 0.2 || P.hidden.d(x, z, 8) < 6;
  let nS = 0, nB = 0, nR = 0, nC = 0, nW = 0, nD = 0;
  const maxS = count(46), maxB = count(60), maxR = count(70);
  for (const { x, z, nx, nz, H } of rim) {
    if (quiet(x, z) || P.pool(x, z) < 1.5) continue;
    const px = x - nx * 0.7, pz = z - nz * 0.7, col = rockColor(P, look, x, 1, z), roll = C.R();
    if (!C.free(px, pz, 1)) continue;
    const gap = walk(px, pz);
    if (roll < 0.22 && nB < maxB) {
      // blocks shouldering out of the wall
      const v0 = C.decor.n, h = Math.min(H * 0.9, C.r(2, 5));
      buttress(C.decor, C.R, x + nx * 0.9, floor(px, pz), z + nz * 0.9, h, C.r(0.9, 1.5), col, { dx: nx, dz: nz, n: 2 + ((C.R() * 2) | 0) });
      const l = lichenAt(P, x, z); Fm.own(C.decor, v0, { form: 0.45, lichen: (a, y) => l * (1 - smooth(0.3, 2.5, y)) });
      C.claim(x, z, 2.2); nB++;
    } else if (roll < 0.42 && nS < maxS && gap > -0.3) {
      const h = C.r(1, 3.2) * (0.8 + P.deepK(x, z) * 0.5), ox = x - nx * Math.min(0.9, Math.max(0.2, walk(x, z) - 0.3)), oz = z - nz * Math.min(0.9, Math.max(0.2, walk(x, z) - 0.3));
      C.spire(ox, oz, h, h * C.r(0.2, 0.27), col, 2); C.claim(ox, oz, 1.4); nS++;
      if (nD < 14 && C.R() < 0.5) { const dx = ox - nx * 1.6, dz = oz - nz * 1.6; C.drip(dx, dz, 7, undefined, { k: 0.7 }); C.mask('damp', dx, dz, 2.4, 0.8); nD++; }
    } else if (roll < 0.75 && nR < maxR) {
      C.stone(px + nx * 0.3, pz + nz * 0.3, C.r(0.4, 0.9), col);
      C.rubble(px - nx * 0.4, pz - nz * 0.4, 1.3, count(7), 0.28, col); C.claim(px, pz, 1.5); nR++;
    } else if (roll < 0.8 && nW < 9 && P.deepK(x, z) < 0.3 && P.nookK(x, z) < 0.2) {
      const ry = Math.atan2(-nx, -nz);
      if (nW % 3 === 0) T.fallen(C, px, pz, ry, 3);
      else if (nW % 3 === 1) { T.pickaxe(C.K, px, floor(px, pz), pz, ry, -0.4); T.bucket(C.K, px + nz * 0.7, floor(px + nz * 0.7, pz - nx * 0.7), pz - nx * 0.7); T.coil(C.K, px - nz * 0.8, floor(px - nz * 0.8, pz + nx * 0.8), pz + nx * 0.8); }
      else C.group(px, pz, 2, (K) => { K.mat(T.WOOD_D, 'wood'); K.beam([px - nx * 0.3, -0.2, pz - nz * 0.3], [x + nx * 0.5, 3.6, z + nz * 0.5], 0.32, 0.32); });
      C.claim(px, pz, 2); nW++;
    } else if (roll < 0.84 && nC < 8) {
      C.caps(px - nx * 0.4, pz - nz * 0.4, look.lichen, 4, 0.2, 0.4); C.claim(px, pz, 3); nC++;
    }
  }
  // pebbles across the floor
  const b = P.D.box;
  for (let i = 0, n = 0, max = count(420); i < 8000 && n < max; i++) {
    const x = C.r(b[0], b[2]), z = C.r(b[1], b[3]), w = walk(x, z);
    if (w > 0.5 || P.trail(x, z) < 1.8 || (w < -2.5 && C.R() < 0.6)) continue;
    C.stone(x, z, C.r(0.06, 0.18), 0x8e8276, { planes: 4, lift: 0.1 }); n++;
  }
  // glints and lichen tracing both edges of the way
  const trace = (r, step, k, col) => {
    for (let i = 2, j = 0; i < r.length - 1; i += step, j++) {
      const q = r[i], s = j % 2 ? 1 : -1;
      let e = beside(q, s, -0.5);
      if (e.d > 14) continue;
      if (e.d > 5) { const d = 3.2 + C.r(0, 1); e = { x: q.x + e.nx * d, z: q.z + e.nz * d }; }
      for (let m = 0; m < 3; m++) { const x = e.x + C.r(-0.8, 0.8), z = e.z + C.r(-0.8, 0.8); C.glint(x, floor(x, z) + C.r(0.15, 0.6), z, col, C.r(0.08, 0.13), k * C.r(0.8, 1.5)); }
      if (j % 2 === 0) C.lightAt(e.x, 0.8, e.z, col, 0.1 * k, 4.5);
    }
  };
  trace(route, 4, 1.3, look.lichen);
  for (const k of ['loop', 'nook', 'grotto']) if (P.trails[k]) trace(P.trails[k], 6, 0.8, k === 'nook' ? 0x80d0e0 : look.lichen);
  // lichen light where it grows thickest
  let nL = 0;
  for (const { x, z, nx, nz } of rim) {
    if (nL > 40) break;
    if (lichenAt(P, x, z) < 0.8 || quiet(x, z)) continue;
    const px = x - nx, pz = z - nz;
    if (C.lights.some((L) => L.lich && Math.hypot(L.x - px, L.z - pz) < 9)) continue;
    C.lightAt(px, 1.2, pz, look.lichen, 0.2, 5.5, { lich: true }); nL++;
    for (let m = 0; m < 3; m++) C.glint(x - nx * 0.5 + C.r(-1, 1), C.r(0.4, 2.2), z - nz * 0.5 + C.r(-1, 1), look.lichen, 0.08, 0.8);
  }
  // dust hanging in the air
  for (let i = 0, n = 0, max = count(500); i < 6000 && n < max; i++) {
    const x = C.r(b[0], b[2]), z = C.r(b[1], b[3]); if (wall(x, z) > -1) continue;
    C.mote(x, C.r(0.5, 4.5), z, fbm(x * 0.1, z * 0.1, 2) > 0.5 ? 0xd8c0a0 : 0xb8c8b0, { rise: 1.2, drift: 1, k: 0.9, s: C.r(0.025, 0.05) }); n++;
  }
}
