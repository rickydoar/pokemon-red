import * as THREE from 'three';
import { rng, smooth } from '../../../../core.js';
import { curve as path, shapeSet } from '../../../geo.js';
import { wake } from '../../../../hd/world/regions/cape/fx.js';
import { SEA } from '../layout/sea.js';
import { STONE } from './sea-rock.js';
import { clothMat } from './sea-mat.js';
import { C, SFX, WY, HP, TAU, Q, count, face, paint, gloss, wood, hring, lifeRing, flame, flagPole, lanterns, board, piling, ropeWrap } from './sea-kit.js';
import { buoy, gull, sailboat, outrigger, coral } from './sea-props.js';
import { palm, cycad } from './sea-flora.js';

// What frames the open water: buoys along the lanes, stacks and rocks on the reefs,
// outlying islets and the beacon gate to Cinnabar.

export function buildLanes(B) {
  const east = B.region('reefE', 340), mid = B.region('reefM', 340), west = B.region('reefW', 340);
  const at = (x) => (x > 60 ? east : x > -40 ? mid : west);
  const taken = [];
  const claim = (x, z, r) => taken.push([x, z, r]);
  const open = (x, z, r) => taken.every(([a, b, q]) => Math.hypot(a - x, b - z) > q + r);
  const hidden = shapeSet(B.D.surf.slice(-2), 30);
  const nearCove = (x, z, m) => hidden.d(x, z, 30) < m;

  westGate(B, west); claim(SEA.leave[0] - 3, SEA.leave[1], 20); claim(SEA.leave[0] + 14, SEA.leave[1], 18);
  claim(SEA.raft[0], SEA.raft[1], 9);
  claim(104, -62, 22);

  // ---- reefs ----
  const reefs = B.D.water.filter((s) => s.cut).slice(12);
  const R = rng(77), rnd = (a, b) => a + (b - a) * R();
  // hero heights per reef, in layout order
  const HERO = [5, 5, 9, 5.5, 8, 4.5, 7, 5, 10, 4, 7];
  reefs.forEach((s, i) => {
    const h = HERO[i] || 8;
    if (s.disc) {
      const [x, z, r] = s.disc, g = at(x), cold = Math.hypot(x, z) < 40 || (x === 20 && z === -54);
      if (cold) g.rocks.pal = STONE.cold;
      const room = Math.min(r, B.surf(x, z) - 1);
      const top = g.rocks.stack(x, z, Math.max(2.5, room * 0.85), h, cold ? { snow: 0.6, turf: 0 } : { turf: 0.6 });
      g.rocks.pal = STONE.warm;
      B.fx.foam(x, z, r + 0.5, r + 0.5, 2.5);
      claim(x, z, r + 3);
      if (i === 2) beaconTower(B, g.K, top[0], top[1] - 0.6, top[2]);
      if (!cold && i !== 2) {
        if (i === 4 || i === 8) palm(g.K, g.L, top[0], top[1] - 0.5, top[2], { h: rnd(4.5, 6), lean: 1.6, lite: Q < 0.6 });
        else { cycad(g.L, top[0], top[1] - 0.3, top[2], 1.6); gull(g.K, top[0] + 0.8, top[1] - 0.2, top[2], i, 1.5); }
      }
    } else {
      const P = path([...s.path.slice(0, 1), [(s.path[0][0] + s.path[1][0]) / 2, (s.path[0][1] + s.path[1][1]) / 2], s.path[1]], s.w);
      P.forEach(([x, z], k) => {
        const g = at(x), t = k / (P.length - 1), hh = h * (0.35 + 0.65 * Math.sin(t * Math.PI + i) ** 2) * rnd(0.7, 1.2);
        const top = g.rocks.col(x + rnd(-1, 1), z + rnd(-1, 1), WY - 3, hh, s.w * rnd(0.7, 1.0), { taper: rnd(0.55, 0.8), crown: rnd(0.15, 0.6), turf: hh > 3 ? 0.55 : 0.2 });
        for (let m = 0; m < (Q < 0.6 ? 1 : 2); m++) { const a = R() * TAU; g.rocks.stone(x + Math.cos(a) * s.w * 1.1, WY, z + Math.sin(a) * s.w * 1.1, rnd(0.8, 1.8)); }
        if (k === 2 && hh > 3.5) palm(g.K, g.L, top[0], top[1] - 0.5, top[2], { h: rnd(4, 5.5), lean: 1.5, lite: Q < 0.6 });
        claim(x, z, s.w + 2);
      });
      const [a, b] = s.path;
      B.fx.foam((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, s.w + 0.5, Math.hypot(b[0] - a[0], b[1] - a[1]) / 2 + s.w, 2.5, { ry: face(a[0], a[1], b[0], b[1]) });
    }
  });

  // ---- outlying stacks and a sea arch ----
  for (const [x, z, r, h] of [[160, -5, 5, 13], [70, 100, 5, 10], [-36, 108, 5, 8], [-125, 85, 5, 10], [-160, -30, 5, 10], [-30, -80, 5, 8], [-2, -16, 2.2, 5]]) {
    if (B.surf(x, z) < r + 2) continue;
    const g = at(x), cold = Math.hypot(x, z) < 30;
    if (cold) g.rocks.pal = STONE.cold;
    const top = g.rocks.stack(x, z, r, h, cold ? { snow: 0.6, turf: 0, skirt: 1, n: 3 } : { turf: 0.55 });
    g.rocks.pal = STONE.warm;
    if (!cold && h >= 10) palm(g.K, g.L, top[0], top[1] - 0.5, top[2], { h: 5, lean: 1.8, lite: true });
    B.fx.foam(x, z, r * 1.2, r * 1.2, 2.5); claim(x, z, r + 3);
  }
  mid.rocks.arch([40, 92], [56, 100], 14, 4, { turf: 0.6 });
  B.fx.foam(40, 92, 4.5, 4.5, 2.5); B.fx.foam(56, 100, 4.2, 4.2, 2.5);
  islet(B, east, 165, 75, 16, 3, 1);
  islet(B, west, -150, 110, 14, 2.5, 2);
  islet(B, west, -60, -105, 15, 3, 3);
  islet(B, mid, 10, 125, 13, 2.5, 4);

  // ---- buoys and rocks along the edge of the lanes ----
  const edgePts = boundary(B, 1.6);
  let k = 0;
  for (const p of edgePts) {
    const { x, z, nx, nz } = p;
    if (!open(x, z, 5) || B.coast(x, z) < 5 || nearCove(x, z, 9) || !B.clear(x, z, 6)) continue;
    const side = sideOf(x, z), g = at(x);
    if (k++ % 3 === 2) {
      // a knot of rocks breaking the surface
      const cx = x + nx * 3, cz = z + nz * 3;
      if (B.surf(cx, cz) < 3) continue;
      g.rocks.col(cx, cz, WY - 2.5, rnd(1.2, 3), rnd(1.3, 1.9), { taper: 0.6, crown: 0.5, turf: 0.2 });
      for (let m = 0; m < 3; m++) { const o = (m - 1) * 2.6 + rnd(-0.5, 0.5); g.rocks.stone(cx - nz * o + nx * rnd(0.5, 2.5), WY, cz + nx * o + nz * rnd(0.5, 2.5), rnd(0.6, 1.2)); }
      B.fx.foam(cx, cz, 2.2, 2.2, 1.8);
      if (Q > 0.5) coral(g.K, cx + nx * 3, B.h(cx + nx * 3, cz + nz * 3), cz + nz * 3, 0.9, B.pick([0xff7a8a, 0xffa050, 0xc080f0]));
      claim(cx, cz, 6);
    } else {
      const bx = x + nx * 0.4, bz = z + nz * 0.4;
      B.float(bx, bz, R() * TAU, (K) => {
        if (side === 2) buoy(K, C.sun, 1, R());
        else buoy(K, side ? 0x2fae6a : C.red, side, R());
        if (k % 4 === 0) gull(K, 0.45, 0.5, 0, 1, 1.2);
      }, { amp: 0.1, s: 1.05 });
      B.fx.foam(bx, bz, 0.8, 0.8, 0.9, { k: 0.7, y: 0.15 });
      claim(bx, bz, 11);
    }
  }
  // low rocks loosely screening the hidden channel, with no buoys to point it out
  for (const [x, z, r] of [[-80, 8, 1.6], [-83, 6, 1.2], [-86, -1, 1.6], [-68, -8, 1.2], [-88, 3, 1.8], [-78.5, 10, 0.8]]) {
    if (B.surf(x, z) < r + 0.3) continue;
    west.rocks.stone(x, WY, z, r, { tall: 0.9 });
  }
  for (const [x, z] of [[-80, 8], [-88, 3]]) B.fx.foam(x, z, 1.6, 1.6, 1.5, { k: 0.6 });

  // ---- signposts where the ways fork ----
  forkSign(B, east.K, 80, -26.5, [['DRIFTWOOD KEY', face(80, -26.5, 52, -22)]]);
  forkSign(B, west.K, -66, 50, [["GULL'S REST", face(-66, 50, -58, 78)]]);
  forkSign(B, mid.K, 36, 14, [['SEAFOAM', face(36, 14, 18, -6)]]);

  // ---- sails cruising beyond the lanes ----
  cruise(B, 60, 165, 70, 14, 3, 0, (K, W) => sailboat(K, W, C.coral, C.navy));
  cruise(B, 200, -10, 12, 60, -2.6, 2, (K, W) => sailboat(K, W, C.aqua, C.teal));
  if (Q > 0.5) cruise(B, -120, -110, 50, 16, 2.4, 4, (K, W) => sailboat(K, W, C.sun, 0xa83a50));
  cruise(B, 160, -40, 6, 12, 1.8, 1, (K, W) => outrigger(K, W, C.sun), 1);
}

/** 0 or 1 for the two sides of the main lane, 2 for side channels. */
function sideOf(x, z) {
  let best = 1e9, s = 0;
  const L = SEA.lane;
  for (let i = 0; i < L.length - 1; i++) {
    const [ax, az] = L[i], [bx, bz] = L[i + 1], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)), d = Math.hypot(x - ax - dx * t, z - az - dz * t);
    if (d < best) { best = d; s = dx * (z - az) - dz * (x - ax) > 0 ? 1 : 0; }
  }
  return best > 26 ? 2 : s;
}

/** Points spaced along the edge of the surfable water, with outward normals. */
function boundary(B, off) {
  const [x0, z0, x1, z1] = B.D.box, out = [], st = 3;
  const d = (x, z) => B.surf(x, z);
  for (let z = z0 - 6; z <= z1 + 6; z += st) for (let x = x0 - 6; x <= x1 + 6; x += st) {
    let v = d(x, z); if (Math.abs(v - off) > st * 0.6) continue;
    let px = x, pz = z, nx = 0, nz = 0;
    for (let i = 0; i < 3; i++) {
      nx = d(px + 0.5, pz) - d(px - 0.5, pz); nz = d(px, pz + 0.5) - d(px, pz - 0.5);
      const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
      v = d(px, pz) - off; px -= nx * v; pz -= nz * v;
    }
    out.push({ x: px, z: pz, nx, nz });
  }
  // walk the outline so markers alternate in order
  const sorted = [], left = out.slice();
  let cur = left.shift();
  while (cur) {
    sorted.push(cur);
    let bi = -1, bd = 1e9;
    for (let i = 0; i < left.length; i++) { const q = (left[i].x - cur.x) ** 2 + (left[i].z - cur.z) ** 2; if (q < bd) { bd = q; bi = i; } }
    cur = bi < 0 ? null : left.splice(bi, 1)[0];
  }
  return sorted;
}

function forkSign(B, K, x, z, arms) {
  // slide outward until clear of the lane
  for (let i = 0; i < 30 && B.surf(x, z) < 1.5; i++) {
    const nx = B.surf(x + 0.5, z) - B.surf(x - 0.5, z), nz = B.surf(x, z + 0.5) - B.surf(x, z - 0.5), l = Math.hypot(nx, nz) || 1;
    x += nx / l; z += nz / l;
  }
  piling(K, x, z, WY - 4, 3.6, 0.18, WY); ropeWrap(K, x, 0.4, z, 0.18);
  paint(K, C.coral); K.lathe(x, 3.6, z, [[0.3, 0], [0.3, 0.08], [0, 0.45]], 8);
  for (const [text, a] of arms) {
    // the arm's +X points along heading a
    K.push(x, 2.8, z, a - HP);
    wood(K, C.woodLight); K.extrude([[-0.2, -0.4], [3.2, -0.4], [3.7, 0], [3.2, 0.4], [-0.2, 0.4]], 0.18, 0.3, { b: 0.03 });
    const st = { bg: '#e8c088', fg: '#4a2a14', shadow: null };
    B.text(K, text, 1.6, 0, 0.31, 3.1, 0.7, st);
    K.push(1.6, 0, 0.17, Math.PI); B.text(K, text, 0, 0, 0, 3.1, 0.7, st); K.pop();
    K.pop();
  }
  B.fx.foam(x, z, 0.25, 0.25, 0.8);
}

/** Small striped light on a reef. */
function beaconTower(B, K, x, y, z) {
  K.push(x, y, z);
  K.mat(0xb8b0a4, 'masonry'); K.cyl(0, -1, 0, 1.8, 1.6, 1.8, 12);
  for (let i = 0; i < 5; i++) { paint(K, i % 2 ? C.red : C.white); K.cyl(0, 0.8 + i * 1.3, 0, 1.3 - i * 0.1, 1.2 - i * 0.1, 1.3, 12, { top: false }); }
  K.mat(C.iron); K.cyl(0, 7.3, 0, 1.3, 1.3, 0.2, 12, { bottom: true }); hring(K, 0, 8.1, 0, 1.25, 0.04, 16, 3);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; K.rod([Math.cos(a) * 1.25, 7.5, Math.sin(a) * 1.25], [Math.cos(a) * 1.25, 8.1, Math.sin(a) * 1.25], 0.03, 0.03, 3); }
  K.mat(0xffc060, 'plain', SFX.blink); K.cyl(0, 7.5, 0, 0.6, 0.6, 1.3, 10);
  paint(K, C.red); K.lathe(0, 8.8, 0, [[0.9, 0], [0.7, 0.4], [0.1, 1.1], [0, 1.6]], 12);
  K.pop();
  B.fx.halo(x, y + 8.1, z, 4, [0.35, 0.25, 0.1]);
}

/** Decorative palm islet beyond the lanes. */
function islet(B, { K, L, rocks }, cx, cz, r, h, seed) {
  const shape = (a) => 1 + 0.15 * Math.sin(a * 2 + seed) + 0.08 * Math.sin(a * 3 + seed * 2.3);
  const y = (f) => (f >= 1 ? WY - Math.min(6, (f - 1) * 10) : WY + h * (0.25 * smooth(0, 0.3, 1 - f) + 0.75 * smooth(0.2, 0.9, 1 - f)));
  const P = (a, f) => [cx + Math.cos(a) * r * shape(a) * f, cz + Math.sin(a) * r * shape(a) * f * 0.8];
  const rings = [0.02, 0.25, 0.45, 0.6, 0.72, 0.82, 0.92, 1, 1.15, 1.5], n = 28, base = K.n;
  K.mat(0xffffff, 'plain', SFX.ground);
  for (const f of rings) for (let i = 0; i <= n; i++) {
    const a = (i / n) * TAU, [x, z] = P(a, f), sl = (y(f - 0.05) - y(f + 0.05)) / (0.1 * r);
    K.rawUV(K.v(x, y(f), z, Math.cos(a) * sl, 1, Math.sin(a) * sl), smooth(0.75, 0.55, f), smooth(0.8, 1, f));
  }
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < n; i++) { const a = base + j * (n + 1) + i; K.quad(a, a + 1, a + n + 2, a + n + 1); }
  for (let i = 0; i < count(7); i++) { const a = i * 2.4 + seed, f = 0.2 + (i % 3) * 0.2, [x, z] = P(a, f); palm(K, L, x, y(f), z, { h: 6 + (i % 3) * 1.5, dir: a, lean: 2.5, lite: true }); }
  for (let i = 0; i < 5; i++) { const [x, z] = P(i * 1.3 + seed, 1); rocks.stone(x, WY, z, 1.5 + (i % 2)); }
  B.fx.foam(cx, cz, r, r * 0.8, 3, { k: 0.8 });
}

function cruise(B, cx, cz, rx, rz, speed, phase, fn, s = 1.3) {
  const K = B.kit(); fn(K, K);
  // one double-sided mesh carries hull and sails
  const m = K.build(clothMat(), { cast: false });
  const g = new THREE.Group(), w = wake(12, 1.3); g.add(m, w); g.scale.setScalar(s);
  const dir = Math.sign(speed), om = speed / ((rx + rz) / 2);
  B.anim((dt, t) => {
    const a = phase + t * om;
    g.position.set(cx + Math.cos(a) * rx, WY + 0.1 + Math.sin(t * 0.9 + phase) * 0.08, cz + Math.sin(a) * rz);
    g.rotation.y = Math.atan2(-Math.sin(a) * rx * dir, Math.cos(a) * rz * dir);
  });
  B.object(g);
}

// ---------------- gate to Cinnabar ----------------
function westGate(B, { K, rocks }) {
  const p = B.D.portals.sea_w, back = 2.5, hw = 9;
  const x = p.x - Math.sin(p.yaw) * back, z = p.z - Math.cos(p.yaw) * back;
  const EMBER = 0xe8502e, GOLD = 0xf0b040, BASALT = 0x6a5e66, DARK = [0x7a6c70, 0x6e6268, 0x84746f];
  rocks.pal = DARK;
  B.at(K, x, z, p.yaw, (K, S) => {
    for (const s of [-1, 1]) {
      const a = s * hw, [wx, wz] = S.w(a, 0);
      rocks.col(wx, wz, WY - 4, 0.8, 3.0, { taper: 0.9, crown: 0.05, tilt: 0.05, ledges: 0, lean: [0, 0] });
      for (let i = 0; i < 5; i++) { const t = (i - 2) * 0.7, [ox, oz] = S.w(a + s * Math.cos(t) * 3.1, Math.sin(t) * 3.1); rocks.stone(ox, WY, oz, 1 + (i % 3) * 0.4); }
      B.fx.foam(wx, wz, 3.1, 3.1, 2.2);
      S.circ(a, 0, 2.9);
      // beacon tower
      K.mat(BASALT, 'masonry'); K.lathe(a, 0.2, 0, [[2.2, 0, 0.7], [2.1, 1.1], [1.7, 1.4], [0, 1.4]], 12);
      const rad = (y) => 1.5 - (y - 1.6) * 0.08;
      for (let i = 0; i < 5; i++) { const y = 1.6 + i * 1.3; paint(K, i % 2 ? C.white : EMBER); K.cyl(a, y, 0, rad(y), rad(y + 1.3), 1.3, 14, { top: false }); }
      gloss(K, GOLD); for (const y of [1.7, 8.1]) hring(K, a, y, 0, rad(y) + 0.03, 0.1, 16, 4);
      K.mat(BASALT, 'stone'); K.lathe(a, 8.0, 0, [[0.9, 0], [1.5, 0.4], [1.5, 0.65], [0, 0.65]], 14);
      gloss(K, 0x8a5a30); K.lathe(a, 8.65, 0, [[0.4, 0], [0.3, 0.35], [1.0, 0.7], [1.15, 1.15], [1.0, 1.15], [0, 0.95, 0.5]], 14);
      flame(K, a, 9.65, 0, 1.05, 2.8);
      B.fx.halo(wx, 10.6, wz, 5.5, [0.5, 0.22, 0.06], 10, { spread: 1.5, fall: -5, size: 0.1 });
      for (let i = 0; i < count(5); i++) B.fx.puff(wx + 2, 15, wz + 1.5, 1.8, { d: [4, 6, 3], a: 0.2, speed: 0.12, flat: 1, grow: 1.5 });
      for (const f of [-1, 1]) { K.push(a, 3.6, f * 1.45, f > 0 ? 0 : Math.PI); lifeRing(K, 0, 0, 0, 0.55, C.sun); K.pop(); }
      flagPole(K, B.W, a + s * 1.9, 1.2, 0, 5.5, 2.0, 1.1, [EMBER, GOLD, EMBER]);
    }
    // arch between the towers
    const A = (t, dy = 0) => { const u = t * 2 - 1; return [u * hw, 6.8 + (1 - u * u) * 2.2 + dy, 0]; };
    const arc = (dy, n = 20) => Array.from({ length: n + 1 }, (_, i) => A(i / n, dy));
    paint(K, EMBER); K.sweep(arc(0), [[-0.3, -0.28], [0.3, -0.28], [0.3, 0.28], [-0.3, 0.28]]);
    gloss(K, GOLD); K.tube(arc(0.35), 0.11, 6); K.tube(arc(-1.1), 0.12, 6);
    paint(K, C.white);
    for (let i = 1; i < 12; i++) { if (i > 3 && i < 9) continue; K.rod(A(i / 12, -1.1), A((i + (i % 2 ? 1 : -1)) / 12, -0.2), 0.07, 0.07, 5); }
    board(B, K, 'CINNABAR ISLAND', 0, 7.5, -0.15, 8.0, 1.6, { d: 0.3, f: 0.18, back: 'ROUTE 20', frame: GOLD, px: 128, style: { bg: '#c8402a', fg: '#fff4dc', edge: '#ffc860' } });
    // sun emblem
    K.push(0, 10.4, 0);
    gloss(K, GOLD); K.torus(0, 0, 0, 1.05, 0.12, 24, 6);
    for (let i = 0; i < 12; i++) { K.push(0, 0, 0, 0, 0, (i / 12) * TAU); K.lathe(0, 1.12, 0, [[0.18, 0], [0, i % 2 ? 0.55 : 0.9]], 4); K.pop(); }
    K.mat(0xff7020, 'plain', SFX.gem); K.ball(0, 0, 0, 0.8, 0.8, 0.4, 14, 10, { ao: 0 });
    K.pop();
    B.fx.halo(x, 10.4, z, 4, [0.4, 0.18, 0.05]);
    lanterns(K, A(0.1, -1.1), [-4.2, 6.9, 0], 0.5, 4, [0xff8040, 0xffc050]);
    lanterns(K, [4.2, 6.9, 0], A(0.9, -1.1), 0.5, 4, [0xff8040, 0xffc050]);
    // a funnel of marker buoys leading in
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      const [bx, bz] = S.w(s * (hw + 1.5 + i * 1.8), 8 + i * 8);
      B.float(bx, bz, i, (F) => buoy(F, i % 2 ? GOLD : EMBER, 0, i * 0.25), { amp: 0.1 });
      B.circ(bx, bz, 0.7);
    }
  }, 0);
  // flanking stacks behind the gate
  for (const s of [-1, 1]) {
    rocks.stack(x - 22, z + s * 38, 5, s > 0 ? 11 : 9, { turf: 0 });
    B.fx.foam(x - 22, z + s * 38, 6, 6, 2.5);
  }
  rocks.pal = STONE.warm;
}
