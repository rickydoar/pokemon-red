import { smooth, clamp } from '../../../../../../core.js';
import { crag, boulder, buttress } from '../../../../../../hd/cave/forms.js';
import { face } from '../../../../../geo.js';
import { WATER_Y } from '../../../scene/tunnel/plan.js';
import { rockColor, lichenAt } from '../../../scene/tunnel/shell.js';
import { count } from '../../../scene/tunnel/kit.js';
import { exits } from '../../../scene/tunnel/dress.js';
import * as T from '../../../scene/tunnel/props.js';
import * as Fm from '../../../scene/tunnel/forms.js';
import * as fx from '../../../scene/tunnel/fx.js';
import { B1 } from '../layout.js';
import { ALCOVES, POOL_BOX, siteD } from './plan.js';
import { floorBoard } from './steps.js';

// Where everything on B1F goes: an old dig, a still pool and a hollow of ember-coloured mushrooms.

const EMBER = [0xf0a050, 0xf07a58, 0xf0c860, 0xe888c0];
const POOL = 0x58c8d8;
const along = (r, t) => r[clamp(Math.round(t * (r.length - 1)), 0, r.length - 1)];

export function dress(C, shell) {
  const { P, look } = C, D = P.D, { walk, route, trails } = P, S = B1.spots, K = C.K;
  for (const [x, z] of Object.values(S)) C.claim(x, z, 2);
  for (const [x, z, r] of D.spots) C.claim(x, z, Math.min(r, 2.2));

  const beside = (q, s, off = 0.4) => {
    const nx = -q.dz * s, nz = q.dx * s, d = P.cast(walk, q.x, q.z, nx, nz, 20) + off;
    return { x: q.x + nx * d, z: q.z + nz * d, nx, nz, d, ry: Math.atan2(-nx, -nz) };
  };
  const rimAt = (cx, cz, a, off = 0.5) => {
    const nx = Math.cos(a), nz = Math.sin(a), d = P.cast(walk, cx, cz, nx, nz, 20) + off;
    return { x: cx + nx * d, z: cz + nz * d, nx, nz, d, ry: Math.atan2(-nx, -nz) };
  };
  const frame = (q, kind, o = {}) => {
    const a = beside(q, 1, 0.35), b = beside(q, -1, 0.35);
    if (a.d > 6 || b.d > 6) return;
    T.timberSet(C, (a.x + b.x) / 2, (a.z + b.z) / 2, Math.atan2(-(a.z - b.z), a.x - b.x), Math.hypot(a.x - b.x, a.z - b.z), o.h ?? 4.1, { kind, ...o });
  };
  const board = (cx, cz, a) => { const q = rimAt(cx, cz, a, 0.5); floorBoard(C, q.x, q.z, q.ry, 'B1F'); };

  exits(C);
  board(B1.halls.foot[0], B1.halls.foot[1], 2.75);
  board(B1.halls.mouth[0], B1.halls.mouth[1], 1.2);

  // foot of the steps: a siding with a loaded cart
  {
    const [x, z] = ALCOVES.siding;
    T.rails(C, [[x + 1.5, z - 2], [x, z], [x - 3, z + 2], [x - 5.8, z + 6]], { wear: 0.3 });
    T.cart(C, x + 0.2, z - 0.2, face(x, z, x + 1.5, z - 2));
    T.stash(C, x - 0.6, z + 2.6, -1.8, 0.8);
    C.claim(x, z, 3.5);
  }

  // timber sets along the way
  frame(along(route, 0.37), 'full', { lamp: 1 });
  frame(along(route, 0.55), 'broken', { side: -1, lamp: -1 });
  frame(along(route, 0.6), 'posts');
  frame(along(route, 0.78), 'full', { hang: true, lamp: -1, power: 1 });

  // the hiker's camp by the way out
  {
    const [x, z] = ALCOVES.camp, [hx, hz] = S.hiker;
    T.tent(C, x + 2.8, z - 0.6, face(x + 2.8, z - 0.6, hx + 1, hz + 3), 0x8aa0b8, 0x7a4a5a);
    T.lanternRack(C, x - 2.4, z - 0.6, face(x - 2.4, z - 0.6, hx, hz + 4));
    T.campfire(C, x + 0.3, z + 0.6);
    T.pack(K, x - 1.2, z + 1.2, 0.4, 0x7a5a8a);
    T.coil(K, x + 1.6, 0, z + 1.8, 0.3);
    C.claim(x, z, 5.5);
  }

  // flowstone pillar
  for (const [x, z, r] of B1.pillars) {
    const col = rockColor(P, look, x, 2, z);
    Fm.column(C, x, z, r, 6.5, col);
    for (let k = 0; k < 5; k++) { const a = k * 1.26 + 0.3; C.spire(x + Math.cos(a) * r * 0.95, z + Math.sin(a) * r * 0.95, C.r(0.7, 1.6), 0.26, col, 0); }
    C.mask('damp', x, z, 4, 0.7);
    C.rubble(x, z, r + 1, 10, 0.22, col);
    C.claim(x, z, r + 1);
  }

  pool(C);
  dig(C, frame);
  hollow(C, rimAt);

  // dripstone north of the bend passage
  {
    const [ax, az, rx, rz] = ALCOVES.drip, col = rockColor(P, look, ax, 1, az);
    for (let i = 0; i < 12; i++) {
      const x = ax + C.r(-0.85, 0.85) * rx, z = az + C.r(-0.7, 0.7) * rz;
      if (walk(x, z) < 0.6 || P.wall(x, z) > -0.3 || !C.free(x, z, 0.5)) continue;
      const h = C.r(1.2, 3.4); C.spire(x, z, h, h * 0.22, col, 2); C.claim(x, z, 0.8);
    }
    C.mask('damp', ax, az, 7, 0.8);
    C.lightAt(ax, 2.5, az - 2, 0x90c8b0, 0.4, 9);
  }

  // marker at the mouth of the dark passage
  {
    const [x, z] = S.cairn;
    T.cairn(C, x + 0.8, z + 0.6, 1.4);
    C.A.circ(x + 0.8, z + 0.6, 0.6);
    K.mat(0xa88458, 'wood'); K.rbox(x + 0.3, 0.9, z + 0.3, 1.1, 0.36, 0.06, 0, -2.1, 0.15, { b: 0.02 });
    T.lantern(C, x + 1.6, 0.27, z - 0.1, 1.2, { lit: false, body: 0x8a3a2e });
  }

  scatter(C, shell);
  for (const r of [route, trails.dig]) for (let i = 2, j = 0; i < r.length - 1; i += 4, j++) {
    const q = r[i], s = j % 2 ? 1 : -1;
    let e = beside(q, s, -0.5);
    if (e.d > 12) continue;
    if (e.d > 5) { const d = 2.6 + C.r(0, 0.8); e = { x: q.x + e.nx * d, z: q.z + e.nz * d }; }
    if (siteD(e.x, e.z) < 2) continue;
    for (let m = 0; m < 3; m++) { const x = e.x + C.r(-0.7, 0.7), z = e.z + C.r(-0.7, 0.7); C.glint(x, P.floor(x, z) + C.r(0.15, 0.6), z, look.lichen, C.r(0.08, 0.13), C.r(1, 1.8)); }
    if (j % 2 === 0) C.lightAt(e.x, 0.8, e.z, look.lichen, 0.13, 4.5);
  }
}

function pool(C) {
  const P = C.P, [px, pz] = ALCOVES.pool, [qx, qz] = ALCOVES.pool2, col = rockColor(P, C.look, px, 1, pz);
  C.extra.push((U) => fx.water(U, POOL_BOX, WATER_Y, (x, z) => WATER_Y - P.floor(x, z), POOL));
  C.mask('damp', px - 3, pz - 1, 13, 0.8); C.mask('moss', px, pz, 11, 0.5);
  for (const a of [-1.1, -0.4, 0.4, 1.1]) {
    const nx = Math.cos(a), nz = Math.sin(a), d = P.cast(P.wall, px, pz, nx, nz, 14);
    const tips = Fm.overhang(C, px + nx * (d + 0.6), 4.4, pz + nz * (d + 0.6), -nx, -nz, 2.2, 2.8, col, 5);
    for (const [x, y, z] of tips) if (P.pool(x, z) < -0.3) C.drip(x, z, y, WATER_Y, { r: 1.1, k: 1.3, period: C.r(1.8, 3.2) });
  }
  for (const a of [-0.75, 0.05]) {
    const nx = Math.cos(a), nz = Math.sin(a), d = P.cast(P.wall, px, pz, nx, nz, 14) - 0.9, x = px + nx * d, z = pz + nz * d;
    C.extra.push((U) => fx.trickle(U, x, 4.4, z, WATER_Y, 1.1, -nx, -nz, 0x80d8e8));
    C.mist(x - nx, 0.3, z - nz, 2.5, POOL, 0.12);
  }
  for (let i = 0, n = 0; i < 200 && n < count(8); i++) { const x = px + C.r(-10, 6), z = pz + C.r(-5, 6); if (P.pool(x, z) < -1) { C.drip(x, z, 8, WATER_Y, { r: 1.3, k: 1.2, period: C.r(2, 4) }); n++; } }
  C.lightAt(px, 1.5, pz, POOL, 1.2, 13); C.lightAt(qx, 1.2, qz, POOL, 0.7, 8);
  for (let i = 0; i < 4; i++) C.mist(px + C.r(-5, 4), 0.3, pz + C.r(-3, 3), 4, POOL, 0.07);
  for (let i = 0, n = 0; i < 600 && n < count(40); i++) {
    const x = px - 3 + C.r(-12, 12), z = pz + C.r(-9, 9), pd = P.pool(x, z);
    if (pd < -0.3 || pd > 0.8 || P.wall(x, z) > 0) continue;
    C.stone(x, z, C.r(0.15, 0.4), 0x7a7a74, { sy: 0.6 }); n++;
  }
  for (const [ox, oz, h] of [[1.5, -1.5, 2.4], [3, 1.8, 1.7], [-1, 2.5, 1.3]]) {
    const x = px + ox, z = pz + oz; if (P.pool(x, z) > -1) continue;
    C.stone(x, z, 1, col, { y: WATER_Y - 0.3 });
    const g = C.ground; C.ground = () => WATER_Y + 0.2; C.spire(x, z, h, 0.42, col, 0); C.ground = g;
  }
  for (let i = 0; i < count(36); i++) C.mote(px + C.r(-7, 6), C.r(0.3, 3), pz + C.r(-5, 5), 0x90e0e8, { rise: 1, drift: 0.8, k: 1.5 });
}

function dig(C, frame) {
  const L = C.P.trails.dig, [cx, cz] = B1.dig, K = C.K;
  const line = Array.from({ length: 9 }, (_, i) => { const q = along(L, 0.2 + i * 0.08); return [q.x - q.dz * 1.1, q.z + q.dx * 1.1]; });
  T.rails(C, line.reverse(), { wear: 0.35, fade: true });
  frame(along(L, 0.42), 'full', { h: 3.8, lamp: 1, power: 0.9 });
  frame(along(L, 0.62), 'broken', { h: 3.8, side: -1 });
  const [wx, wz] = ALCOVES.works;
  T.scaffold(C, wx - 0.5, wz - 0.8, 0.1, 4.5, 2.6);
  C.rubble(wx + 3.4, wz + 0.6, 1.4, 14, 0.45);
  T.pickaxe(K, wx + 3, 0.3, wz + 1.4, 1, 2.4);
  const [sx, sz] = ALCOVES.store;
  T.stash(C, sx - 0.6, sz - 1.6, 1.5, 0.85);
  T.fallen(C, sx - 0.8, sz + 1.6, 1.4, 3);
  const [x, z] = B1.spots.cart;
  T.cart(C, x - 0.6, z + 0.5, 2.2);
  C.lightAt(cx, 3, cz, 0xffb070, 0.5, 9);
}

function hollow(C, rimAt) {
  const P = C.P, [cx, cz] = B1.den;
  C.mask('moss', cx, cz, 10, 0.5);
  [[2.6, 3.6, 1.6], [3.3, 4.4, 2], [-2.2, 3.2, 1.4], [-1.5, 4.6, 2.1], [-0.8, 3, 1.3]].forEach(([a, h, r], i) => {
    const q = rimAt(cx, cz, a, 1.6 + (i % 2) * 0.8);
    if (q.d > 9) return;
    Fm.glowcap(C, q.x, q.z, h, r, EMBER[i % 4], { lean: [-q.nx * 0.22, -q.nz * 0.22], bell: i % 3 === 1 });
    const o = rimAt(cx, cz, a + 0.3, 1);
    Fm.glowcap(C, o.x, o.z, h * 0.38, r * 0.45, EMBER[(i + 1) % 4], { lean: [-o.nx * 0.2, -o.nz * 0.2], bell: true, power: 0 });
    C.claim(q.x, q.z, 1.4);
  });
  for (let i = 0; i < count(18); i++) {
    const q = rimAt(cx, cz, C.r(0, 6.283), C.r(0, 2.5));
    if (q.d > 9 || P.wall(q.x, q.z) > -0.4 || !C.free(q.x, q.z, 0.2)) continue;
    if (i % 3) C.caps(q.x, q.z, EMBER[i % 4], 5, C.r(0.2, 0.36), i % 2 ? 0.5 : 0); else for (let k = 0; k < 3; k++) C.grass(q.x + C.r(-0.6, 0.6), q.z + C.r(-0.6, 0.6), EMBER[i % 4], 0.5);
  }
  C.lightAt(cx, 3, cz, EMBER[0], 0.6, 12, { through: true });
  for (let i = 0; i < count(60); i++) { const a = C.r(0, 6.28), d = C.r(0, 7); C.mote(cx + Math.cos(a) * d, C.r(0.4, 4), cz + Math.sin(a) * d, EMBER[i % 4], { rise: 1.6, drift: 0.8, k: 2 }); }
  // leaning slabs hide the way in, and a few caps hint at it
  const L = P.trails.den, q = along(L, 0.3), v0 = C.forms.n, wc = rockColor(P, C.look, q.x, 1, q.z);
  for (const s of [-1, 1]) {
    const nx = -q.dz * s, nz = q.dx * s, d = P.cast(P.walk, q.x, q.z, nx, nz, 6);
    crag(C.forms, C.R, q.x + nx * (d + 1.3), -0.4, q.z + nz * (d + 1.3), 1.2, 4.6, 1.6, wc, { rot: Math.atan2(q.dx, q.dz), taper: 0.85, lean: [s * 0.2, 0], tilt: 0.3 });
    boulder(C.forms, C.R, q.x + nx * (d + 1.1) - q.dx * 1.5, 0.8, q.z + nz * (d + 1.1) - q.dz * 1.5, 1.1, 1.3, 1.2, wc);
  }
  Fm.own(C.forms, v0, { form: 0.35 });
  C.claim(q.x, q.z, 4);
  for (let i = 0; i < 5; i++) {
    const m = along(L, 0.4 + i * 0.09), s = i % 2 ? 1 : -1, nx = -m.dz * s, nz = m.dx * s, d = P.cast(P.walk, m.x, m.z, nx, nz, 6);
    C.caps(m.x + nx * d, m.z + nz * d, EMBER[i % 4], 4, 0.22 + i * 0.02, 0.5);
  }
}

function scatter(C, shell) {
  const { P, look } = C, { walk, wall, floor } = P;
  const rim = shell.rim.filter((_, i) => i % 3 === 0);
  for (let i = rim.length - 1; i > 0; i--) { const j = (C.R() * (i + 1)) | 0; [rim[i], rim[j]] = [rim[j], rim[i]]; }
  const quiet = (x, z) => P.groveK(x, z) > 0.2 || P.hidden.d(x, z, 8) < 5 || siteD(x, z) < 4;
  let nS = 0, nB = 0, nR = 0, nC = 0, nL = 0;
  for (const { x, z, nx, nz, H } of rim) {
    if (quiet(x, z) || P.pool(x, z) < 1.5) continue;
    const px = x - nx * 0.7, pz = z - nz * 0.7, col = rockColor(P, look, x, 1, z), roll = C.R();
    if (!C.free(px, pz, 1)) continue;
    if (roll < 0.22 && nB < count(30)) {
      const v0 = C.decor.n;
      buttress(C.decor, C.R, x + nx * 0.9, floor(px, pz), z + nz * 0.9, Math.min(H * 0.9, C.r(2, 5)), C.r(0.9, 1.4), col, { dx: nx, dz: nz, n: 2 + ((C.R() * 2) | 0) });
      const l = lichenAt(P, x, z); Fm.own(C.decor, v0, { form: 0.45, lichen: (a, y) => l * (1 - smooth(0.3, 2.5, y)) });
      C.claim(x, z, 2.2); nB++;
    } else if (roll < 0.5 && nS < count(30) && walk(px, pz) > -0.3) {
      const h = C.r(1, 3), k = Math.min(0.9, Math.max(0.2, walk(x, z) - 0.3)), ox = x - nx * k, oz = z - nz * k;
      C.spire(ox, oz, h, h * C.r(0.2, 0.27), col, 2); C.claim(ox, oz, 1.4); nS++;
      if (C.R() < 0.4) { C.drip(ox - nx * 1.6, oz - nz * 1.6, 7, undefined, { k: 0.7 }); C.mask('damp', ox - nx * 1.6, oz - nz * 1.6, 2.4, 0.8); }
    } else if (roll < 0.78 && nR < count(36)) {
      C.stone(px + nx * 0.3, pz + nz * 0.3, C.r(0.4, 0.9), col);
      C.rubble(px - nx * 0.4, pz - nz * 0.4, 1.3, count(7), 0.28, col); C.claim(px, pz, 1.5); nR++;
    } else if (roll < 0.84 && nC < 7) {
      C.caps(px - nx * 0.4, pz - nz * 0.4, look.lichen, 4, 0.22, 0.4); C.claim(px, pz, 3); nC++;
    }
  }
  for (const { x, z, nx, nz } of rim) {
    if (nL > 20) break;
    if (lichenAt(P, x, z) < 0.8 || quiet(x, z)) continue;
    const px = x - nx, pz = z - nz;
    if (C.lights.some((L) => L.lich && Math.hypot(L.x - px, L.z - pz) < 9)) continue;
    C.lightAt(px, 1.2, pz, look.lichen, 0.2, 5.5, { lich: true }); nL++;
  }
  const b = P.D.box;
  for (let i = 0, n = 0, max = count(200); i < 5000 && n < max; i++) {
    const x = C.r(b[0], b[2]), z = C.r(b[1], b[3]), w = walk(x, z);
    if (w > 0.5 || P.trail(x, z) < 1.6 || siteD(x, z) < 1 || (w < -2.5 && C.R() < 0.6)) continue;
    C.stone(x, z, C.r(0.06, 0.18), 0x8e8276, { planes: 4, lift: 0.1 }); n++;
  }
  for (let i = 0, n = 0, max = count(260); i < 4000 && n < max; i++) {
    const x = C.r(b[0], b[2]), z = C.r(b[1], b[3]); if (wall(x, z) > -1 || siteD(x, z) < 1) continue;
    C.mote(x, C.r(0.5, 4.5), z, 0xb8c8c8, { rise: 1.2, drift: 1, k: 0.9, s: C.r(0.025, 0.05) }); n++;
  }
}
