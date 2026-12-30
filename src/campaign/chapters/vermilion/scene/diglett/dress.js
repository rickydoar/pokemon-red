import { rng, clamp, smooth } from '../../../../../core.js';
import { mul } from '../../../../../hd/town/kit.js';
import { bush, flower, FLOWERS } from '../../../../../hd/town/parts.js';
import { boulder } from '../../../../../hd/cave/forms.js';
import { Burrow, many } from './kit.js';
import { GLOW } from './mat.js';
import * as F from './forms.js';
import * as W from './works.js';
import { daylight } from './fx.js';
import { AT, CAMP, HALL, ROOTS, DEN, HOLLOW, STAIR, MOUNDS, CRATERS, DIPS, CAMP_SET, ENTRY_SET, HOLLOW_SET, GEMS, CAPS, ROOT_COLS, MOUTH, zones } from './plan.js';

// Places everything that fills Diglett's Cave.

const { V } = F;
const SUN = 0xfff0d0, WARM = 0xffd0a0;
const SHAFT = V(0.12, 1, -0.32).normalize();
const CAP_COLS = [0x8ae070, 0xffb850, 0x50d8b8];
const GEM_COLS = [[0xff5a8a, 0xffa0c0], [0xffb030, 0xffe080], [0x40e0a0, 0x90ffd0]];

/** Points around the edge of the open floor, shuffled. */
function rimPoints(S) {
  const R = rng(8), out = [];
  for (let x = -66; x < 68; x += 0.8) for (let z = -46; z < 46; z += 0.8) {
    const px = x + R() * 0.8, pz = z + R() * 0.8, e = S.edge(px, pz);
    if (e < -0.6 || e > 0.4) continue;
    const [dx, dz] = S.out(px, pz);
    out.push({ x: px - dx * e, z: pz - dz * e, dx, dz, top: S.tall(px, pz, dx, dz), Z: zones(px, pz) });
  }
  for (let i = out.length - 1; i > 0; i--) { const j = (R() * (i + 1)) | 0; [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

function shaft(C, x, z, r, col = SUN, o = {}) {
  const len = o.len ?? 13, y = C.ground(x, z);
  C.bake.shaft(x, y, z, r, SHAFT, col, o.power ?? 1.5);
  const top = V(x, y, z).addScaledVector(SHAFT, len);
  C.beamL.push({ a: top.toArray(), b: [x, y - 0.3, z], r0: r * 0.6, r1: r * 1.05, col, k: o.k ?? 0.13, fade: 0.15 });
  C.lightAt(x, y + 1.5, z, col, 0.5, r * 4);
  for (let i = 0, n = many(25 + r * 12); i < n; i++) {
    const t = C.r(0.03, 0.6), a = C.r(0, 6.28), q = Math.sqrt(C.R()) * r * 0.9;
    C.mote(x + SHAFT.x * len * t + Math.cos(a) * q, y + SHAFT.y * len * t, z + SHAFT.z * len * t + Math.sin(a) * q, 0xfff0c8, { rise: 1.2, drift: 0.5, k: 2.5, s: C.r(0.035, 0.06) });
  }
}

/** Spot on a wall face reached from (x, z) heading (dx, dz). */
function onWall(C, x, z, dx, dz, y) {
  const l = Math.hypot(dx, dz); dx /= l; dz /= l;
  const hit = C.shell.face(x, z, dx, dz, y, 22);
  if (!hit) return null;
  const [gx, gz] = C.shell.out(hit[0], hit[1]), n = F.normalAt(C, hit[0], hit[1]);
  n.set(-gx, clamp(n.y, 0.25, 0.7), -gz).normalize();
  return { p: V(hit[0], y, hit[1]), n, gx, gz };
}

/** Like onWall, but only where the face is broad and even enough to hold something of half size (hu, hv). */
function flatWall(C, x, z, dx, dz, y, hu, hv) {
  const w = onWall(C, x, z, dx, dz, y); if (!w) return null;
  const S = C.shell, { gx, gz, p } = w;
  for (const [u, v] of [[-1, 0], [1, 0], [0, 1], [0, -1], [-0.7, 0.7], [0.7, 0.7], [-0.7, -0.7], [0.7, -0.7]]) {
    const qx = p.x - gz * u * hu - gx * 2.5, qz = p.z + gx * u * hu - gz * 2.5;
    const hit = S.face(qx, qz, gx, gz, Math.max(0.2, y + v * hv), 5);
    if (!hit || Math.abs(hit[2] - 2.5) > 0.9 + Math.abs(v) * hv * 1.2 + Math.abs(u) * hu * 0.35) return null;
  }
  return w;
}

export function dress(C, D, exits) {
  const S = C.shell, out = {}; C.posts = [];
  for (const [x, z, r] of D.spots) C.claim(x, z, r);
  for (const [k, [x, z, yaw]] of Object.entries(AT)) {
    C.claim(x, z, 2);
    if (k[0] === 't') for (let d = 1; d <= 7; d++) C.claim(x + Math.sin(yaw) * d, z + Math.cos(yaw) * d, 1.2 + d * 0.12);
  }
  for (const set of [CAMP_SET, ENTRY_SET, HOLLOW_SET]) for (const [x, z, , r] of Object.values(set)) C.claim(x, z, r + 0.5);
  for (const [x, z, r] of MOUNDS) C.claim(x, z, r);
  for (const [x, z, r] of [...CRATERS, ...DIPS]) C.claim(x, z, r * 1.1);
  for (const [x, z, s] of GEMS) C.claim(x, z, s * 0.45);
  for (const [x, z, , r] of CAPS) C.claim(x, z, r * 0.8);
  for (const [x, z, r] of ROOT_COLS) C.claim(x, z, r * 2);
  C.claim(MOUTH.x, MOUTH.z - 2, 4.5); C.claim(MOUTH.x + 1, MOUTH.z - 6, 4);

  for (const E of exits) exit(C, E, out);
  entrances(C);
  hall(C);
  gallery(C);
  den(C);
  hollow(C);
  camp(C);
  fossils(C);
  scatter(C, rimPoints(S));
  ambience(C);
  return out;
}

// ---------------- exits and shoring ----------------

function exit(C, E, out) {
  const gated = !!E.p.gate, end = STAIR.foot + STAIR.len;
  W.stairs(C, E);
  for (let v = -1; v < end + 5; v += 2) { const [x, z] = E.world(0, v); C.claim(x, z, 4.2); }
  const [dx, dz] = E.world(0, end + 2.4);
  const door = daylight(C.U, 5.6, 5.2);
  door.position.set(dx, STAIR.top + 1.9, dz); door.rotation.set(-0.3, E.ry, 0, 'YXZ');
  const [lx, lz] = E.world(0, end);
  C.lightAt(lx, STAIR.top + 2, lz, SUN, 3, 13);
  const [mx, mz] = E.world(0, STAIR.foot + 1);
  C.lightAt(mx, 2.5, mz, SUN, 1.2, 9);
  const [fx, fz] = E.world(0, -1.2);
  const beams = [{ a: [dx, STAIR.top + 3.5, dz], b: [fx, 0.2, fz], r0: 1.8, r1: 2.8, col: SUN, k: 0.1, fade: 0.7 }];
  const halos = [{ x: dx, y: STAIR.top + 2.2, z: dz, r: 5.5, col: SUN, k: 0.35 }];
  if (gated) {
    C.U.uGateAt.value.set(lx, 0, lz);
    out.gate = { beams, halos, E, door };
    C.bake.shaft(fx, 0, fz, 2.2, SHAFT, SUN, 1.3);
    const top = V(fx, 0, fz).addScaledVector(SHAFT, 13);
    beams.push({ a: top.toArray(), b: [fx, -0.3, fz], r0: 1.3, r1: 2.3, col: SUN, k: 0.12, fade: 0.15 });
  } else {
    C.extra.push(door); C.beamL.push(...beams); C.haloL.push(...halos);
    shaft(C, fx, fz, 2.3);
  }
  // greenery creeping in from outside
  for (let i = 0; i < many(18); i++) {
    const s = i % 2 ? 1 : -1, [x, z] = E.world(s * C.r(2.4, 4), C.r(end - 1.5, end + 3));
    if (i % 5 === 0) bush(C.G, x, C.ground(x, z) + 0.1, z, C.r(0.5, 0.8), { flowers: FLOWERS[1], nf: 4, fs: 0.12, n: 3 });
    else if (i % 3 === 0) F.fern(C, x, z, C.r(0.8, 1.2));
    else F.grassTuft(C, x, z, C.r(0.5, 0.9));
  }
  for (let i = 0; i < many(14); i++) {
    const s = i % 2 ? 1 : -1, [x, z] = E.world(s * C.r(2.4, 3.6), C.r(-1.5, 2));
    if (C.ground(x, z) > 1) continue;
    F.grassTuft(C, x, z, C.r(0.35, 0.6));
    if (i % 3 === 0) flower(C.G, x, C.ground(x, z) + 0.4, z, 0.12, C.pick(FLOWERS[1]));
  }
  for (let i = 0; i < many(30); i++) { const [x, z] = E.world(C.r(-2, 2), C.r(-2, end)); C.mote(x, C.r(0.5, 4) + Math.max(0, C.ground(x, z)), z, 0xfff0c8, { rise: 1, drift: 0.6, k: 2 }); }
}

function entrances(C) {
  const S = C.shell, at = (k) => ENTRY_SET[k].slice(0, 3);
  W.stores(C, ...at('stores')); W.barrow(C, ...at('barrow')); W.toolRack(C, ...at('rack'));
  W.post(C, ...at('postA')); W.post(C, ...at('postB'));
  W.timberStack(C, ...at('timber')); W.sacks(C, ...at('sacks'));
  W.stores(C, ...at('wStores')); W.post(C, ...at('wPost')); W.barrow(C, ...at('wBarrow'));
  W.signboard(C, ...at('sign'));
  // shoring against the north walls
  const shore = (x, z, dx, dz, w, h) => {
    const hit = S.rim(x, z, dx, dz, 0.5); if (!hit) return;
    const [gx, gz] = S.out(hit[0], hit[1]);
    W.shoring(C, hit[0], hit[1], Math.atan2(-gx, -gz), w, h); C.claim(hit[0], hit[1], w / 2 + 0.5);
  };
  shore(45.5, 10, 0, -1, 6, 3); shore(49.5, 11, 0.5, -1, 3.4, 2.8); shore(32.8, 8.8, 0.6, -0.8, 3.6, 2.6);
  shore(-49.5, -12, 0, -1, 5, 2.8); shore(-46, -10, 0.6, -0.8, 3, 2.4);
  W.stringLights(C, [37.6, 3.0, 8.0], [45.5, 3.3, 4.6], 8, 0xffb050, 0.6); W.stringLights(C, [45.5, 3.3, 4.6], [50.2, 3.0, 9.0], 6, 0xffb050, 0.5);
  W.stringLights(C, [-47, 3.0, -15.6], [CAMP_SET.postA[0], 3.0, CAMP_SET.postA[1]], 5, 0xffb050, 0.5);
  // the digger's spoil heap
  F.mound(C, 38.6, 9.4, 0.8, 0.55, 0); C.claim(38.6, 9.4, 1);
  W.bucket(C.K, 42.4, 8.3);
  // a few lanterns lead the way in
  for (const [x, z, dx, dz] of [[34.6, 10.2, 0.6, -0.8], [22.8, 7.2, 0.1, -1], [11.5, 9, 0.1, -1], [-16.5, 2.5, -0.6, -0.8], [-22.6, -3.8, 0.7, -0.7], [-31.5, -6, 0, -1]]) {
    const hit = S.rim(x, z, dx, dz, -0.5); if (!hit) continue;
    W.post(C, hit[0], hit[1], Math.atan2(dz, -dx), { power: 1.8 }); C.claim(hit[0], hit[1], 1.2); C.posts.push(hit);
  }
}

// ---------------- central hall ----------------

function hall(C) {
  for (const [x, z, r, h, hole] of MOUNDS) F.mound(C, x, z, r, h * 0.8, hole, { y: Math.min(0, C.ground(x, z)) });
  // low heaps and holes the player can step over
  const low = [[-5.5, -1.5, 0.9], [2.5, -2.2, 1.0], [5.2, -3.6, 0.7], [-0.5, -4.2, 0.8], [4.6, 1.2, 0.7], [-2.5, 6.5, 0.9], [-5.8, 7.2, 0.8], [-1.2, 9.2, 0.7], [8.6, 1.8, 0.7], [-6.8, -3.4, 0.6], [0.8, 6.2, 0.6], [7.5, 10.5, 0.8], [-8.5, 6.8, 0.6]];
  low.forEach(([x, z, r], i) => {
    if (i % 3 === 1) F.burrow(C, x, z, r * 0.75); else F.mound(C, x, z, r * 1.15, r * 0.55, i % 3 === 0 ? 1 : 0, { M: C.decor, clods: 6, sx: i % 3 ? 1.3 : 1, rot: i });
    C.claim(x, z, r + 0.3);
  });
  // a warren of holes in the north wall
  for (let i = 0; i < 18; i++) {
    const a = Math.PI * (1.08 + (i / 17) * 0.86), y = [1.6, 3.2, 2.4, 4.0][i % 4];
    const r = C.r(0.5, 0.85), w = flatWall(C, HALL[0], HALL[1], Math.cos(a), Math.sin(a), y, r, r);
    if (w) F.wallHole(C, w.p, w.n, r);
  }
  // more turned earth wherever the way through stays open
  const R = rng(31);
  for (const [cx, cz] of [[-4.5, -4], [6.5, -1], [-4, 8.5], [0.5, -3], [9.5, 12]]) for (let i = 0, n = 0; i < 30 && n < 3; i++) {
    const a = R() * 6.283, d = 0.8 + R() * 2.2, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, r = 0.35 + R() * 0.45;
    if (C.shell.trail.at(x, z) > -1.8 || C.shell.edge(x, z) > -1 || !C.free(x, z, r * 0.6)) continue;
    F.mound(C, x, z, r * 1.15, r * (0.45 + R() * 0.2), 0, { M: C.decor, clods: 5, sx: 1 + R() * 0.4, rot: R() * 3 });
    C.claim(x, z, r); n++;
  }
  shaft(C, -1, 1.5, 2.8, SUN, { power: 1.3, k: 0.11 });
  shaft(C, 5.5, -3.5, 1.3, SUN, { power: 1.1, k: 0.1 });
  C.trickle(1.2, 9, -8.5, 6.5); C.trickle(8.5, 8, -4, 6.5);
  C.lightAt(0, 5, 0, WARM, 0.7, 16, { through: true });
  C.lightAt(1, 4, -6, 0xffc890, 0.7, 10);
}

// ---------------- root gallery ----------------

function gallery(C) {
  const S = C.shell, line = S.D.trails[0].pts;
  CAPS.forEach(([x, z, h, r, c], i) => {
    F.giantShroom(C, x, z, h, r, CAP_COLS[c], [C.r(-0.12, 0.12), 0.12]);
    F.shrooms(C, x + 0.9, z + 0.8, CAP_COLS[(i + 1) % 3], 5, 0.35, { light: 0.6 });
  });
  ROOT_COLS.forEach(([x, z, r], i) => {
    const [px, pz] = line.reduce((a, b) => (Math.hypot(b[0] - x, b[1] - z) < Math.hypot(a[0] - x, a[1] - z) ? b : a)), l = Math.hypot(x - px, z - pz);
    const gx = (x - px) / l, gz = (z - pz) / l;
    F.rootColumn(C, x, z, r, gx, gz); F.shelves(C, x - gx * r * 0.8, 1.2, z - gz * r * 0.8, -gx, -gz, CAP_COLS[i % 3], 0.45);
  });
  // arches over the narrower stretches
  for (const i of [2, 4, 16, 18]) {
    const [x, z, w] = line[i], [ax, az] = line[i - 1], [bx, bz] = line[i + 1], l = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / l, nz = (bx - ax) / l;
    const a = [x + nx * (w + 0.2), z + nz * (w + 0.2)], b = [x - nx * (w + 0.2), z - nz * (w + 0.2)];
    F.rootArch(C, a, b, 4.6, 0.42, { bud: CAP_COLS[i % 3], hang: 7 });
    C.claim(a[0], a[1], 1.2); C.claim(b[0], b[1], 1.2);
  }
  // the great root mass on the north wall
  for (let i = 0; i < 13; i++) {
    const t = 0.22 + (i / 12) * 0.6, [x, z] = line[Math.round(t * (line.length - 1))];
    const a = -Math.PI / 2 + C.r(-0.5, 0.5), hit = S.rim(x + C.r(-1, 1), z, Math.cos(a), Math.sin(a), 0);
    if (!hit) continue;
    const [gx, gz] = S.out(hit[0], hit[1]);
    const path = F.wallRoot(C, hit[0], hit[1], gx, gz, C.r(0.3, 0.6), { K: i % 2 ? C.G : C.K });
    const p = path[8]; F.dangle(C, p[0] - gx * 0.6, p[1], p[2] - gz * 0.6, C.r(1.2, 2.4), many(4), { out: [-gx, -gz], bud: i % 2 ? CAP_COLS[0] : null, spread: 0.8 });
  }
  // roots creeping over the low south bank
  for (let i = 0; i < 8; i++) {
    const [x, z] = line[7 + i], hit = S.rim(x, z, 0, 1, 0); if (!hit) continue;
    const [gx, gz] = S.out(hit[0], hit[1]);
    F.wallRoot(C, hit[0], hit[1], gx, gz, C.r(0.18, 0.3), { branches: 2, K: C.G });
  }
  // mushrooms and ferns along both sides
  for (let i = 1; i < line.length - 1; i++) for (const s of [-1, 1]) {
    const [x, z] = line[i], [ax, az] = line[i - 1], [bx, bz] = line[i + 1], l = Math.hypot(bx - ax, bz - az);
    const hit = S.rim(x, z, (-(bz - az) / l) * s, ((bx - ax) / l) * s, -0.5); if (!hit) continue;
    const [px, pz] = hit, col = CAP_COLS[(i >> 1) % 3];
    if (C.free(px, pz, 0.6)) {
      if ((i + (s > 0 ? 1 : 0)) % 2) F.shrooms(C, px, pz, col, many(6), C.r(0.3, 0.5));
      else { F.fern(C, px, pz, C.r(0.8, 1.3)); F.shrooms(C, px + 0.6, pz + 0.3, col, 3, 0.22, { light: 0.4 }); }
      C.claim(px, pz, 0.8);
    }
  }
  shaft(C, ROOTS[0] - 1, ROOTS[1] + 0.5, 2.2, 0xe8f0a0, { power: 1.1, k: 0.1 });
  C.lightAt(10, 5, -20, 0xc8e0a0, 0.6, 16, { through: true });
  C.lightAt(27, 4, -6, 0xd8e0a0, 0.5, 10, { through: true }); C.lightAt(-11, 4, -11, 0xd8e0a0, 0.5, 10, { through: true });
  for (let i = 0; i < many(8); i++) { const [x, z] = line[3 + ((C.R() * 16) | 0)]; C.mist(x, 0.6, z, 4, 0xa0d080, 0.06); }
  for (let i = 0; i < many(160); i++) { const [x, z, w] = line[2 + ((C.R() * 18) | 0)]; C.mote(x + C.r(-w, w), C.r(0.4, 3.5), z + C.r(-w, w), C.pick(CAP_COLS), { rise: 1.2, drift: 0.8, k: 2.2 }); }
}

// ---------------- dugtrio den ----------------

function den(C) {
  const S = C.shell, clay = [0x96684e, 0x8a5e48, 0xa27458, 0x7e5644];
  for (const [cx, cz, r, depth] of CRATERS) {
    // three churned holes at the bottom
    for (let k = 0; k < 3; k++) {
      const a = k * 2.094 + cx, x = cx + Math.cos(a) * r * 0.22, z = cz + Math.sin(a) * r * 0.22;
      F.burrow(C, x, z, r * 0.16, { col: 0x6e5040, y: C.ground(x, z) + 0.05 });
    }
    // thrown-up slabs and clods around the rim
    for (let i = 0, n = Math.round(r * 4); i < n; i++) {
      const a = (i / n) * 6.283 + C.r(-0.1, 0.1), d = r * C.r(0.98, 1.3), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, y = C.ground(x, z);
      const s = C.r(0.3, 0.7) * (r / 4) * (Math.sin(a) > 0.3 ? 0.6 : 1);
      if (i % 3 === 0) F.stone(C, C.forms, x, y + s * 0.15, z, s * 1.1, C.pick([0xa08a78, 0x907a6a, 0xae9884]), { rot: -a + 1.57, sx: 1.5, sy: 0.7, sz: 1 }); else F.clod(C, C.decor, x, y + s * 0.2, z, s * 0.7, C.pick(clay));
    }
    for (let i = 0, n = many(r * 8); i < n; i++) {
      const a = C.r(0, 6.28), d = r * C.r(0.4, 1.7), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      F.clod(C, C.small, x, C.ground(x, z) + 0.03, z, C.r(0.08, 0.22), C.pick(clay));
    }
    // furrows spiralling down the bowl
    for (let k = 0; k < 4; k++) for (let i = 0; i < 8; i++) {
      const t = i / 9, a = k * 1.5708 + t * 2.2, d = r * (0.85 - t * 0.5), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      F.clod(C, C.small, x, C.ground(x, z), z, r * 0.06 * (1 - t * 0.5), 0x9a6c52);
    }
    C.mist(cx, 0.4, cz, r * 1.1, 0xd89060, 0.08);
    C.trickle(cx + 0.5, 7, cz - 0.5, 7 + depth * 0.8, 0xc88858);
    C.lightAt(cx, 2.5, cz + 1, 0xffb080, 0.9, r * 2.6);
  }
  for (const [cx, cz, r] of DIPS) {
    for (let i = 0, n = many(16); i < n; i++) {
      const a = C.r(0, 6.28), d = r * C.r(0.9, 1.3), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      F.clod(C, C.small, x, C.ground(x, z) + 0.02, z, C.r(0.06, 0.14), C.pick(clay));
    }
  }
  // great bores in the back walls
  for (const [cx, cz, a, y, r] of [[-13.2, 26.4, 3.3, 2.4, 1.0], [-13.2, 26.4, 4.6, 2.6, 1.1], [6.4, 31.6, 0.0, 2.4, 1.0], [6.4, 31.6, 5.6, 2.6, 0.9], [-6.6, 22.2, 4.7, 2.2, 0.8]]) {
    const w = flatWall(C, cx, cz, Math.cos(a), Math.sin(a), y, r, r);
    if (w) F.wallHole(C, w.p, w.n, r, { col: 0x9a7058 });
  }
  // heaps of spoil along the walls
  for (const [x, z, r, h] of [[-10.2, 33.8, 1.5, 1.0], [-1, 37.6, 1.8, 0.9], [3.6, 26.5, 1.3, 1.1], [-1.8, 21.5, 1.2, 1.0], [7.6, 22.5, 1.4, 1.2], [-11.5, 31.5, 1.2, 1.0]]) {
    F.mound(C, x, z, r, h, 0, { col: C.pick(clay), y: Math.min(0.2, S.h(x, z)) }); C.claim(x, z, r);
  }
  // broken bones turned up by the digging
  for (let i = 0; i < 7; i++) { const a = 2.2 + i * 0.5, x = DEN[0] + Math.cos(a) * 6.2, z = DEN[1] + Math.sin(a) * 6.2; if (!C.free(x, z, 1)) continue; const b = C.r(0, 3); F.bone(C.K, [x, 0.08, z], [x + Math.cos(b) * 0.8, 0.1, z + Math.sin(b) * 0.8], 0.07); }
  C.lightAt(-4, 5, 30, 0xffc8a0, 0.8, 16, { through: true });
  C.lightAt(3, 4, 20, WARM, 0.5, 9, { through: true });
  for (let i = 0; i < many(70); i++) C.mote(DEN[0] + C.r(-9, 9), C.r(0.5, 4), DEN[1] + C.r(-8, 6), 0xffb080, { rise: 1, drift: 1, k: 1.5 });
}

// ---------------- glimmer hollow ----------------

function hollow(C) {
  const S = C.shell, [hx, hz] = HOLLOW;
  for (const [x, z, s, c] of GEMS) {
    const dx = hx - x, dz = hz - z, l = Math.hypot(dx, dz) || 1;
    F.gems(C, x, Math.max(0, C.ground(x, z)) - 0.1, z, s, GEM_COLS[c][0], [(dx / l) * 0.4, 1, (dz / l) * 0.4], { alt: GEM_COLS[c][1], n: s > 3 ? 11 : 7 });
  }
  for (let i = 0; i < 12; i++) {
    const a = Math.PI * (0.85 + (i / 11) * 1.3), w = flatWall(C, hx, hz, Math.cos(a), Math.sin(a), C.r(2.0, 3.6), 0.5, 0.5);
    if (w) F.gems(C, w.p.x, w.p.y, w.p.z, C.r(0.8, 1.7), GEM_COLS[i % 3][0], [w.n.x, w.n.y + 0.3, w.n.z], { base: false, power: i % 3 ? 0 : 0.8, n: 5, glow: 0.1 });
  }
  const [x, z] = HOLLOW_SET.hoard, H = W.hoard(C, x, z, 2.3, 1.3, { light: 1.8 });
  W.crown(C.K, x + 0.1, H(0) - 0.05, z + 0.1, 1.5);
  W.goblet(C.K, x - 1.1, H(0.5) - 0.1, z + 0.6, 1.6); W.goblet(C.K, x + 1.2, H(0.55) - 0.1, z + 0.5, 1.4);
  for (let i = 0; i < 5; i++) { W.coin(C.K, x + C.r(-2, 2), 0.02, z + C.r(2.4, 3.6), 0.11); }
  W.hoard(C, -27.6, -35.6, 1.2, 0.6, { light: 0.8 }); W.hoard(C, -38.2, -29.6, 1.1, 0.55, { light: 0.8 });
  W.treasureChest(C, ...HOLLOW_SET.chest.slice(0, 3));
  W.urns(C, ...HOLLOW_SET.urns.slice(0, 3));
  // nuggets glinting in the floor
  for (let i = 0; i < many(24); i++) {
    const a = C.r(0, 6.28), d = C.r(3.5, 6.5), px = hx + Math.cos(a) * d, pz = hz + Math.sin(a) * d;
    if (S.edge(px, pz) > 0 || !C.free(px, pz, 0)) continue;
    if (i % 2) W.coin(C.K, px, 0.02, pz, 0.1); else { C.K.mat(0xffc23a, 'plain', GLOW.gold); C.K.ball(px, 0.04, pz, 0.12, 0.08, 0.1, 6, 4, { wob: 0.3 }); }
    if (i % 4 === 0) C.glint(px, 0.25, pz, 0.45);
  }
  C.lightAt(hx, 5, hz, 0xffd0c0, 0.4, 12, { through: true });
  for (let i = 0; i < many(80); i++) C.mote(hx + C.r(-6, 6), C.r(0.4, 4.5), hz + C.r(-6, 5), C.pick([0xffd080, 0xff90b0, 0x90ffd0]), { rise: 1.2, drift: 0.6, k: 2.4 });
  C.mist(hx, 0.6, hz - 2, 5, 0xff90b0, 0.07);

  // the way in hides behind an earth arch hung with roots
  const { x: mx, z: mz, rocks } = MOUTH;
  for (const [rx, rz, r] of rocks) { F.stone(C, C.forms, rx, 0.5, rz, r * 1.15, 0xa88c74, { sy: 1.1 }); F.mound(C, rx, rz + 0.6, r * 1.2, 0.6, 0, { M: C.decor }); }
  F.arch(C, mx + 0.1, mz - 1.2, 0.25, -1, 4.4, 3.3, 1.1, { deep: 1.6 });
  F.arch(C, mx + 0.8, mz - 4.2, 0.15, -1, 4.4, 3.1, 1.2, { deep: 2.2 });
  F.arch(C, mx + 1.1, mz - 7.2, 0, -1, 4.4, 3.3, 1.1, { deep: 2 });
  F.wallRoot(C, mx - 2.6, mz - 0.5, -0.6, -0.8, 0.3); F.wallRoot(C, mx + 2.6, mz - 1.2, 0.7, -0.7, 0.28);
  curtain(C, mx - 0.4, mz + 0.9);
  // one faint glimmer gives it away
  F.crystal(C.gems, C.R, V(mx + 1.7, 0, mz + 0.8), V(-0.3, 1, 0.3), 0.45, 0.09, GEM_COLS[1][0]);
  F.crystal(C.gems, C.R, V(mx + 1.85, 0, mz + 0.9), V(0.3, 1, 0.4), 0.3, 0.07, GEM_COLS[1][0]);
  C.glintL.push({ x: mx + 1.6, y: 0.6, z: mz + 1.1, s: 0.6, col: 0xffe0a0 });
  C.lightAt(mx + 1.4, 0.8, mz + 1.2, 0xffb040, 0.5, 3);
  // small crystals lead down the passage
  const line = S.D.trails[2].pts;
  for (let i = 3; i < 7; i++) {
    const [px, pz, w] = line[i], s = i % 2 ? 1 : -1, c = GEM_COLS[i % 3][0];
    F.gems(C, px + s * (w - 0.1), 0, pz, 0.6 + i * 0.1, c, [-s * 0.4, 1, 0], { n: 4, power: 0.7, reach: 4.5, base: false });
  }
}

/** Hanging roots that part as the player comes close. */
function curtain(C, x, z) {
  for (const s of [-1, 1]) {
    const m = C.mover(x + s * 2.0, 3.0, z - s * 0.5, (K) => {
      for (let i = 0; i < 11; i++) {
        const u = -s * (0.1 + i * 0.19), q = (2 - Math.abs(u)) / 2.86, top = 2.7 * Math.sqrt(Math.max(0, 1 - q * q)) - 3.0, len = (3 + top) * C.r(0.7, 0.95);
        F.dangle(C, u, top + 0.2, -u * 0.25 + C.r(-0.2, 0.2), len, 2, { K, spread: 0.08, r: 0.1, sway: 0.03 });
      }
    }, (o, dt) => {
      const P = C.focus, d = P ? Math.hypot(P.x - x, P.z - z) : 99, want = 1 - smooth(2, 5, d);
      o.userData.k = (o.userData.k ?? 0) + (want - (o.userData.k ?? 0)) * Math.min(1, dt * 4);
      o.rotation.z = -s * o.userData.k * 0.75; o.scale.y = 1 - o.userData.k * 0.45;
    });
    m.castShadow = false;
  }
}

// ---------------- camp ----------------

function camp(C) {
  const at = (k) => CAMP_SET[k].slice(0, 3);
  W.tent(C, ...at('tent')); W.fieldTable(C, ...at('table')); W.board(C, ...at('board')); W.campStores(C, ...at('stores'));
  W.seismo(C, ...at('seismo')); W.surveyor(C, ...at('theodolite')); W.listeningHorn(C, ...at('horn'));
  W.post(C, ...at('postA')); W.post(C, ...at('postB'));
  W.campfire(C, ...at('fire').slice(0, 2)); W.digGrid(C, ...at('grid'));
  const [cx, cz, cry] = at('crates');
  W.sacks(C, cx, cz, cry);
  W.rug(C, AT.aide[0] - 0.2, AT.aide[1] + 0.2, 0.3, 3.6, 2.6);
  W.stringLights(C, [CAMP_SET.postA[0], 3.0, CAMP_SET.postA[1]], [CAMP_SET.tent[0], 3.5, CAMP_SET.tent[1] + 1.8], 6, 0xffb050, 0.5);
  W.stringLights(C, [CAMP_SET.tent[0], 3.5, CAMP_SET.tent[1] + 1.8], [CAMP_SET.postB[0], 3.0, CAMP_SET.postB[1]], 9, 0xffb050, 0.7);
  // survey stakes with flags around the rim
  for (let i = 0; i < 9; i++) {
    const a = 0.35 + i * 0.3, x = CAMP[0] + Math.cos(a) * 7.6, z = CAMP[1] + Math.sin(a) * 7.6;
    if (!C.free(x, z, 0.2)) continue;
    const K = C.K; K.mat(0xc8925a, 'wood'); K.rod([x, -0.1, z], [x, 0.9, z], 0.035, 0.03, 5);
    K.mat(i % 2 ? 0xf07a28 : 0xf2c030, 'cloth'); K.phase = i * 0.2; K.swayFn = (px) => (px - x) * 0.15;
    K.grid(3, 1, (u, v) => [x + u * 0.4, 0.88 - v * 0.22 * (1 - u * 0.8) - u * 0.08, z], { two: true }); K.swayFn = null; K.phase = 0;
  }
  C.lightAt(CAMP[0], 5, CAMP[1] - 2, WARM, 0.7, 14, { through: true });
}

// ---------------- fossils ----------------

function fossils(C) {
  const list = [
    ['ribs', 18.5, 9, -0.1, -1, 2.3, 4.4], ['shell', 14, 10, 0, -1, 1.9, 0.85], ['fish', -20, -1, 0.75, -0.65, 2.2, 2.6],
    ['dome', -30.5, -6, -0.2, -1, 2.4, 0.8], ['shell', 27.8, 2, 1, -0.3, 2.0, 0.75], ['fish', 8, 4, 0.8, -0.6, 2.6, 2.4],
    ['shell', -22.5, -3.5, 0.7, -0.7, 1.8, 0.6], ['dome', 37, 12, -0.1, -1, 2.4, 0.8], ['ribs', -12, 27, -0.8, -0.6, 2.6, 3.6],
    ['shell', 4, 19, 1, -0.2, 2.0, 0.7], ['shell', -40, -4, 0.5, -1, 3.6, 0.8],
  ];
  for (const [kind, x, z, dx, dz, y, s] of list) {
    const wide = kind === 'fish' || kind === 'ribs', hu = wide ? s * 0.55 : s, hv = wide ? s * 0.25 : s;
    let w = null;
    for (const off of [0, 0.15, -0.15, 0.3, -0.3]) for (const k of [1, 0.8]) {
      if (w) break;
      const c = Math.cos(off), q = Math.sin(off), t = flatWall(C, x, z, dx * c - dz * q, dx * q + dz * c, Math.max(hv + 0.4, y * k), hu, hv);
      if (t && !C.posts.some(([a, b]) => Math.hypot(a - t.p.x, b - t.p.z) < hu + 1.6)) w = t;
    }
    if (!w) continue;
    F.fossil(C, kind, w.p, w.n, s); C.claim(w.p.x, w.p.z, s * 0.7 + 0.8);
    if (s > 2) C.lightAt(w.p.x + w.n.x * 2.5, w.p.y + 1, w.p.z + w.n.z * 2.5, 0xffd0a0, 0.9, 7);
  }
}

// ---------------- scattered dressing ----------------

function scatter(C, rim) {
  const S = C.shell;
  let holes = 0, roots = 0, heaps = 0, shells = 0;
  for (const p of rim) {
    const { x, z, dx, dz, top, Z } = p, facing = dz < 0.2, tall = top > 2.8 && facing;
    const plain = Z.roots < 0.4 && Z.hollow < 0.3 && Z.camp < 0.5 && Math.hypot(x - HOLLOW[0], z - HOLLOW[1]) > 14;
    if (tall && C.free(x + dx, z + dz, 1.6)) {
      const roll = C.R();
      if (roll < 0.4 && holes < 20 && plain) {
        const r = C.r(0.45, 0.8), w = flatWall(C, x - dx, z - dz, dx, dz, C.r(1.0, Math.min(3.2, top - 1)), r, r);
        if (w) { F.wallHole(C, w.p, w.n, r); if (C.R() < 0.3) C.trickle(w.p.x - dx * 0.4, w.p.y - 0.4, w.p.z - dz * 0.4, w.p.y - 0.4); holes++; C.claim(w.p.x, w.p.z, 1.8); continue; }
      } else if (roll < 0.75 && roots < 30 && Z.hollow < 0.3 && Z.den < 0.5) {
        const hit = S.face(x - dx, z - dz, dx, dz, top * 0.85, 8);
        if (hit) {
          F.dangle(C, hit[0], top * 0.85, hit[1], C.r(1.2, 2.6), many(5), { out: [-dx, -dz], spread: 0.7, r: 0.08 });
          if (C.R() < 0.35 && Z.camp < 0.3) F.wallRoot(C, x, z, dx, dz, C.r(0.15, 0.25), { branches: 2, K: C.G });
          roots++; C.claim(x + dx, z + dz, 1.5); continue;
        }
      } else if (roll < 0.82 && shells < 8 && plain) {
        const w = flatWall(C, x - dx, z - dz, dx, dz, C.r(1.2, 2.6), 0.5, 0.5);
        if (w) { F.fossil(C, C.R() < 0.7 ? 'shell' : 'dome', w.p, w.n, C.r(0.35, 0.55)); shells++; C.claim(w.p.x, w.p.z, 1.5); continue; }
      }
    }
    const ix = x - dx * 0.3, iz = z - dz * 0.3;
    if (!C.free(ix, iz, 0.9)) continue;
    const roll = C.R();
    if (roll < 0.3 && heaps < 40 && Z.hollow < 0.3 && Z.camp < 0.5) {
      const r = C.r(0.6, 1.1);
      if (C.R() < 0.35) F.burrow(C, ix - dx * 0.4, iz - dz * 0.4, r * 0.55); else F.mound(C, ix, iz, r * 1.1, r * C.r(0.4, 0.6), C.R() < 0.3 ? 1 : 0, { M: C.decor, y: 0 });
      C.claim(ix, iz, r + 0.6); heaps++;
    } else if (roll < 0.6) {
      const s = C.r(0.25, 0.6), col = Z.hollow > 0.3 ? 0x8a7088 : C.pick(F.STONES);
      F.stone(C, C.decor, x, 0.1, z, s, col);
      for (let i = 0; i < 3; i++) F.pebble(C, C.small, ix + C.r(-0.8, 0.8), 0.04, iz + C.r(-0.8, 0.8), C.r(0.08, 0.18), col);
      C.claim(ix, iz, 0.9);
    } else if (roll < 0.7 && Z.day > 0.3) { F.fern(C, ix, iz, 0.8); C.claim(ix, iz, 0.8); }
    else if (roll < 0.68 && plain && Z.den < 0.3) { F.shrooms(C, ix, iz, 0xffb040, 4, 0.25, { light: 0.5 }); C.claim(ix, iz, 0.8); }
  }
  // rounded stones bedded in the walls
  for (let i = 0, n = 0, max = many(170); i < rim.length * 2 && n < max; i++) {
    const { x, z, dx, dz, top, Z } = rim[i % rim.length];
    if (top < 1.5 || dz > 0.3) continue;
    const y = C.r(0.5, top * 0.85), hit = S.face(x + C.r(-1, 1), z, dx, dz, y, 8); if (!hit) continue;
    const s = C.r(0.12, 0.42) * (C.R() < 0.1 ? 1.8 : 1);
    F.pebble(C, C.small, hit[0] + dx * s * 0.3, y, hit[1] + dz * s * 0.3, s, Z.hollow > 0.3 ? 0x8a7088 : C.pick(F.STONES), 0.75); n++;
  }
  // pebbles, clods and grass on the floor
  for (let i = 0, n = 0, max = many(520); i < 12000 && n < max; i++) {
    const x = C.r(-60, 62), z = C.r(-40, 40), e = S.edge(x, z);
    if (e > 0.3 || e < -6) continue;
    const tr = S.trail.at(x, z);
    if (tr > -0.3 && C.R() < 0.85) continue;
    if (e < -2.5 && C.R() < 0.6) continue;
    const Z = zones(x, z);
    if (Z.camp > 0.6 && e < -1) continue;
    const y = C.ground(x, z), s = C.r(0.05, 0.17);
    if ((Z.roots > 0.6 || Z.day > 0.5) && C.R() < 0.4) F.grassTuft(C, x, z, C.r(0.3, 0.55), Z.roots > 0.5 ? 0x5a7a40 : 0x6a9040);
    else if (C.R() < 0.5) F.pebble(C, C.small, x, y + 0.02, z, s);
    else F.clod(C, C.small, x, y + 0.02, z, s, Z.den > 0.5 ? 0x96684e : Z.hollow > 0.5 ? 0x7a6070 : undefined);
    n++;
  }
  // boulders and tufts on the shoulders above the tunnels
  for (let i = 0, n = 0, max = many(110); i < 6000 && n < max; i++) {
    const x = C.r(-70, 70), z = C.r(-50, 48), e = S.edge(x, z);
    if (e < 2.5 || e > 11) continue;
    const y = C.ground(x, z), Z = zones(x, z), fade = 1 - smooth(5, 16, S.walk.at(x, z)) * 0.8;
    if ((Z.roots > 0.6 || Z.day > 0.5) && C.R() < 0.7) {
      if (Z.day > 0.5 && C.R() < 0.5) bush(C.G, x, y + 0.1, z, C.r(0.5, 1.0), { col: mul(0x4f8a3c, fade), n: 3 });
      else F.fern(C, x, z, C.r(1, 1.6), mul(0x5a8440, fade));
    } else {
      const s = C.r(0.3, 1.1), v0 = C.decor.n;
      boulder(C.decor, C.R, x, y + s * 0.1, z, s * 1.3, s * 0.8, s, mul(Z.hollow > 0.3 ? 0x7a6078 : C.pick([0x9a7a60, 0x8a6a54, 0xa88468]), fade));
      Burrow.kind(C.decor, v0, 0, 1);
    }
    n++;
  }
}

function ambience(C) {
  const S = C.shell, main = S.D.walk.shapes[0].pts;
  // soft pools of bounce light keep the whole tunnel readable
  for (let i = 1; i < main.length; i += 3) { const [x, z] = main[i]; C.lightAt(x, 4.5, z + 1, i % 2 ? 0xffd8b0 : 0xffe4c8, 0.5, 12, { through: true }); }
  for (let i = 0, n = 0, max = many(380); i < 6000 && n < max; i++) {
    const x = C.r(-58, 58), z = C.r(-36, 38); if (S.edge(x, z) > -0.5) continue;
    const Z = zones(x, z); if (Z.roots > 0.5 || Z.hollow > 0.5 || Z.den > 0.5) continue;
    C.mote(x, C.r(0.5, 4), z, 0xffc890, { rise: 1.2, drift: 1, k: 1.6 }); n++;
  }
  for (let i = 4; i < main.length - 3; i += 5) C.mist(main[i][0], 0.7, main[i][1], 5, 0xd8a070, 0.05);
}
