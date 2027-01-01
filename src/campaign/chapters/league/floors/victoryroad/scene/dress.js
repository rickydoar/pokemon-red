import * as THREE from 'three';
import { mul } from '../../../../../../hd/town/kit.js';
import { QUALITY } from '../../../../../../hd/shared.js';
import * as CP from '../../../../../../hd/cave/props.js';
import { woodpile } from '../../../../../../hd/town/props.js';
import { bush, leaf } from '../../../../../../hd/town/parts.js';
import { alongTunnel } from '../../../../../../hd/cave/path.js';
import { curve as smoothPath } from '../../../../../geo.js';
import { exits as grandExits } from '../../../scene/victory/dress.js';
import { daylight } from '../../../scene/victory/fx.js';
import { K2, lowerAt } from '../../../scene/victory/mats.js';
import { LAVA_Y } from '../../../scene/victory/shell.js';
import { trialBoulder } from '../../../scene/victory/puzzle.js';
import { PAL, metal, crest, pillar, brazier, bowl, standard, stele, guardian, rubble, jar, surf, boulder, column, basalt, archRing } from '../../../scene/victory/kit.js';
import { archGeo, floorMark, floorInlay, stairDown, stairUp, hoist, spring, kiln, bricks, marker } from './props.js';

// Dressing of the upper floors. Nothing stands inside the reserved trial hall.

const PI = Math.PI, TAU = PI * 2, FIX = [0, 0, 2];
const SHAFT = new THREE.Vector3(0.3, 1, -0.25).normalize();
export const HOIST_CH = 6;

/** Places the shell leaves open for set pieces. */
export function reserved(P) {
  const list = [];
  for (const e of P.exits) for (let t = 2; t <= e.len; t += 2) list.push([e.at[0] + e.dir[0] * t, e.at[1] + e.dir[1] * t, e.w + 1.2]);
  if (P.win) for (let t = 0; t <= 6; t += 1.5) list.push([P.win.at[0], P.win.at[1] - t, P.win.w + 0.8]);
  return (x, z) => list.some(([a, b, r]) => Math.hypot(x - a, z - b) < r);
}

export function dress(W) {
  const { P, K, T, C } = W, F = P.F, S = F.spots, r = (a, b) => W.r(a, b);
  const hot = !!F.ember, gemC = hot ? 0xff8a38 : 0x70c8ff, gemAlt = hot ? 0xffc040 : 0xb8e8ff, cloth = hot ? PAL.red : PAL.teal;
  for (const [k, [x, z, yaw]] of Object.entries(S)) if (/^t\d/.test(k)) for (let d = 2; d <= 7; d += 1.5) W.take(x + Math.sin(yaw) * d, z + Math.cos(yaw) * d, 1.2);
  for (const [x, z, rr] of W.D.roam || []) W.take(x, z, rr * 0.8);

  const ok = (x, z, rad) => P.hallD(x, z) > rad + 1 && W.free(x, z, rad) && W.clear(x, z, rad) && P.road.d(x, z, 4) > rad * 0.6;
  const around = (c, n, inset, rad, fn, a0 = 0) => {
    let k = 0;
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * TAU, x = c.x + Math.cos(a) * (c.r - inset), z = c.z + Math.sin(a) * (c.r - inset);
      if (P.walk(c.x + Math.cos(a) * (c.r + 1.5), c.z + Math.sin(a) * (c.r + 1.5)) < 0.3 || !ok(x, z, rad)) continue;
      fn(x, z, Math.atan2(c.x - x, c.z - z), k++, a);
    }
  };
  /** First free spot on the rim of a chamber, measured from its way in. */
  const place = (c, o, inset, rad, fn) => {
    for (const k of [0, 0.25, -0.25, 0.5, -0.5, 0.8, -0.8, 1.1, -1.1]) {
      const e = P.rim(c.x, c.z, c.inA + o + k, -inset);
      if (e.t < c.r + 1 && W.free(e.x, e.z, rad * 0.5) && W.clear(e.x, e.z, -0.8)) { W.piece(e.x, e.z, () => fn(e.x, e.z, e.ry, e)); W.take(e.x, e.z, rad); return e; }
    }
    return null;
  };
  const shaft = (x, z, rad, col = 0xffe2b0, power = 0.8) => {
    W.bake.shaft(x, 0, z, rad, SHAFT, col, power, true);
    const top = new THREE.Vector3(x, 0, z).addScaledVector(SHAFT, 16);
    W.beam(top.toArray(), [x, -0.5, z], rad * 0.6, rad * 1.05, col, 0.09, 0.12);
    W.spark(x + 0.8, 0.5, z - 0.6, { n: 16, spread: rad, h: 3, rise: 2, speed: 0.08, size: 0.05, col, k: 2.5, a: FIX });
  };
  const at = (x, z, ry, fn, mode = 3) => W.piece(x, z, () => { K.push(x, 0, z, ry); fn(); K.pop(); }, mode);
  const statue = (x, z, ry, s = 1, o) => { at(x, z, ry, () => guardian(K, s, o)); W.solid(x, z, 1.05 * s); W.halo(x + Math.sin(ry) * 0.7 * s, 2.67 * s, z + Math.cos(ry) * 0.7 * s, 1.2, o?.orb ?? 0xffc060, 0.25, { a: [x, z, 3] }); };
  const col = (x, z, rad, h, o = {}) => { W.piece(x, z, () => pillar(K, x, z, rad, h, o)); W.solid(x, z, rad * 1.3); };
  const gem = (x, z, a, s) => { W.gem(x + Math.cos(a) * 0.5, 0, z + Math.sin(a) * 0.5, s, gemC, [-Math.cos(a) * 0.4, 1, -Math.sin(a) * 0.4], { alt: gemAlt }); boulder(K, x + Math.cos(a) * 0.8, -0.2, z + Math.sin(a) * 0.8, 1, 1, P.rockCol(x, z)); W.solid(x, z, 0.8); };
  const nook = (k) => P.nooks.find((n) => n.key === k);

  // ---------- set pieces first, so the rest keeps clear of them ----------
  if (S.cairn) marker(W, S.cairn);
  if (S.spring) spring(W, S.spring);
  if (S.hoist) hoist(W, S.hoist, HOIST_CH);

  // ---------- stairs ----------
  stairDown(W, P.exits[0], hot ? 0xffa060 : 0xff7a40);
  if (P.grand) grandExits(W, { statue, shaft, only: 'north', carpet: -12 });
  else { stairUp(W, P.exits[1], 0xa8c0ff); W.plazas.push({ x: P.north.x, z: P.north.z, rx: 4.2, style: 0, wear: 0.2 }); }
  W.plazas.push({ x: P.south.x, z: P.south.z, rx: 4.4, style: 0, wear: 0.3 });
  floorInlay(W, P.south.x, P.south.z - 0.5, F.floor);
  for (const c of [P.south, P.north]) {
    for (const a of hot ? [-0.6, -2.5, -0.2, -2.9, 0.4, 2.7] : c === P.north ? [1.0, 2.1] : [-0.5, -2.6, 0.2, 2.9]) {
      const e = P.rim(c.x, c.z, a, -0.7);
      if (e.t < c.r + 0.8 && W.free(e.x, e.z, 0.6) && W.clear(e.x, e.z, -0.5)) { floorMark(W, e.x, e.z, e.ry * 0.6, F.floor); break; }
    }
  }
  for (const c of P.grand ? [P.south] : [P.south, P.north]) around(c, 9, 0.8, 0.6, (x, z, ry, k) => {
    if (k % 2 === 0) brazier(W, x, z, 0.85); else standard(W, x, z, ry, 4.4, k % 4 === 1 ? cloth : PAL.indigo, k % 4 === 1 ? 1 : 0);
  }, 0.3);

  hall(W, { hot, cloth });

  // ---------- chambers on the way ----------
  for (const c of P.rooms) {
    if (c === P.south || c === P.north) continue;
    if (P.grand && c.z < P.site.at[1]) {
      W.plazas.push({ x: c.x, z: c.z, rx: c.r - 1, style: 1, wear: 0.15, glow: 0.25 });
      around(c, 10, 0.8, 0.6, (x, z, ry, k) => (k % 2 ? standard(W, x, z, ry, 4.6, PAL.indigo, 0) : brazier(W, x, z, 0.9)), 0.2);
      shaft(c.x, c.z, 2.6, 0xfff0d8, 0.7);
      continue;
    }
    W.plazas.push({ x: c.x, z: c.z, rx: c.r - 1.2, style: 1, wear: 0.5, glow: 0.08 });
    around(c, 8, 0.7, 0.6, (x, z, ry, k, a) => {
      if (k % 3 === 0) brazier(W, x, z, 0.85);
      else if (k % 3 === 1) gem(x, z, a, r(1.6, 2.4));
      else { col(x, z, 0.5, r(1.4, 2.8), { broken: true }); rubble(K, x, z, 1.1, 4); }
    }, 0.5);
    W.light(c.x, 5, c.z, hot ? 0xffd0b0 : 0xc8d8ff, 0.5, 12, { through: true });
    if (!hot) shaft(c.x, c.z, 2.4, 0xd8e8ff, 0.8);
  }

  // ---------- along the passages ----------
  let n = 0;
  for (const g of P.paths) {
    if (g.sharp) continue;
    for (const s of alongTunnel({ pts: smoothPath(g.path, g.w) }, 6)) {
      if (s.u === 0) continue;
      const sg = n++ % 2 ? 1 : -1, x = s.x - s.dz * sg * (s.w - 0.4), z = s.z + s.dx * sg * (s.w - 0.4);
      if (P.walk(x, z) < -1 || P.walk(x, z) > 0.2 || !ok(x, z, 0.7)) continue;
      const ry = Math.atan2(s.dz * sg, -s.dx * sg);
      if (n % 3 === 0) { at(x, z, ry, () => stele(K, 0.9, 1.7, 0.35, { lit: 0.5 })); W.solid(x, z, 0.6); W.light(x + Math.sin(ry), 1.5, z + Math.cos(ry), 0xffc070, 0.9, 6); }
      else if (n % 3 === 1) brazier(W, x, z, 0.8, 1.1);
      else if (hot) { col(x, z, 0.45, r(1.2, 2.4), { broken: true }); rubble(K, x, z, 1.1, 5); }
      else standard(W, x, z, ry, 4.4, cloth, 1);
    }
  }

  // ---------- 2F ----------
  for (const [cx, cz, cr] of P.chasms) chasm(W, cx, cz, cr);
  const kn = nook('kiln');
  if (kn) {
    place(kn, -PI / 2 + 0.3 - kn.inA, -0.8, 2.6, (x, z, ry) => kiln(W, x, z, ry));
    place(kn, 1.6, 0.6, 1.2, (x, z, ry) => { bricks(K, x, z, ry); W.solid(x, z, 0.8); });
    place(kn, -1.5, 0.6, 1.2, (x, z, ry) => { T.push(x, 0, z, ry); woodpile(T, 1.6); T.pop(); W.solid(x, z, 0.8); });
    place(kn, 2.4, 0.6, 1.0, (x, z) => { for (let j = 0; j < 4; j++) jar(K, x + r(-0.5, 0.5), z + r(-0.5, 0.5), r(0.8, 1.3)); W.solid(x, z, 0.8); });
    place(kn, -2.3, 0.7, 1.2, (x, z, ry) => { bricks(K, x, z, ry); W.solid(x, z, 0.8); });
    W.plazas.push({ x: kn.x, z: kn.z, rx: 4, style: 0, wear: 0.7 });
    W.light(kn.x, 4, kn.z, 0xffa060, 0.7, 10, { through: true });
  }
  const ash = nook('ash');
  if (ash) {
    around(ash, 9, 0.3, 0.5, (x, z, ry, k, a) => {
      if (k % 3 === 1) gem(x, z, a, r(1.5, 2.3));
      else for (let j = 0; j < 3; j++) basalt(K, x + Math.cos(a) * 0.6 + r(-0.6, 0.6), -0.3, z + Math.sin(a) * 0.6 + r(-0.6, 0.6), r(0.35, 0.55), r(1, 2.8), PAL.basalt, 0.6);
    });
    W.light(ash.x, 3, ash.z, 0xff8a50, 1.2, 9, { through: true });
    W.spark(ash.x, 0.2, ash.z, { n: 40, spread: 3.5, rise: 5, speed: 0.15, size: 0.08, col: 0xff8a30, a: FIX });
  }

  // ---------- 3F ----------
  const sp = nook('spring');
  if (sp) {
    around(sp, 10, 0.3, 0.5, (x, z, ry, k, a) => {
      if (k % 3 === 0) { W.gem(x + Math.cos(a) * 0.6, 0, z + Math.sin(a) * 0.6, r(1.6, 2.4), gemC, [-Math.cos(a) * 0.4, 1, -Math.sin(a) * 0.4], { alt: gemAlt, power: 0.6, reach: 6 }); W.solid(x, z, 0.7); }
      else if (k % 3 === 1) { bush(T, x + Math.cos(a) * 0.3, 0, z + Math.sin(a) * 0.3, r(0.6, 0.9), { n: 3, col: 0x5a8a58, flowers: [0xfff4e0, 0xa8d8ff] }); }
      else for (let j = 0; j < 7; j++) leaf(T, x, 0, z, j * 0.9, r(0.6, 1.0), 0.24, 0.8, 0.6, j % 2 ? 0x5aa060 : 0x86bd65);
    });
    shaft(sp.x, sp.z, 2.6, 0xf0f4ff, 0.6);
  }
  const dj = nook('dojo');
  if (dj) {
    W.plazas.push({ x: dj.x, z: dj.z, rx: 4.3, style: 1, wear: 0.5, glow: 0.05 });
    // spare trial boulders waiting along the wall
    place(dj, PI, 0.4, 1.6, (x, z, ry) => { K.push(x, 0, z, ry); trialBoulder(K, -1, 0.9, 3); K.pop(); W.solid(x, z, 1.1); });
    place(dj, 2.0, 0.5, 1.5, (x, z, ry) => { K.push(x, 0, z, ry); trialBoulder(K, -1, 0.75, 5); K.pop(); W.solid(x, z, 0.9); });
    place(dj, -1.9, 0.8, 1.6, (x, z, ry) => CP.supplies(C, x, z, ry));
    around(dj, 8, 0.6, 0.5, (x, z, ry, k) => (k % 2 ? standard(W, x, z, ry, 4.2, cloth, 2) : brazier(W, x, z, 0.8)), 0.4);
    shaft(dj.x, dj.z, 2.8, 0xe0ecff, 0.8);
  }
  const lk = nook('lookout');
  if (lk && P.win) {
    const [wx, wz] = P.win.end, w = P.win.w;
    const m = daylight(archGeo(w * 2 + 0.6, 5.2), 0.5); m.position.set(wx, -0.4, wz); W.extra.push(m);
    W.ups.push(() => { m.scale.y = 1 - 0.85 * lowerAt(W, wx, wz); });
    W.piece(wx, wz, () => {
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) column(K, wx + s * (w + 0.9), -0.4, wz + i * 1.6, 1.1, 5.5 - i * 0.8, P.rockCol(wx, wz));
      for (const s of [-1, 1]) { column(K, wx + s * (w + 0.1), -0.4, wz + 0.5, 0.9, 4.5, P.rockCol(wx, wz), { rz: s * 0.18 }); boulder(K, wx + s * 1.5, 3.4, wz + 0.6, 1.3, 1.8, P.rockCol(wx, wz)); }
      boulder(K, wx, 4.0, wz + 0.6, 2.2, 2.2, P.rockCol(wx, wz));
      surf(K, 0x4a5060, K2.rock, 1); K.box(wx, 3, wz - 1, 14, 10, 1, { b: 0 });
    }, 0);
    for (let i = 0; i < 5; i++) boulder(K, wx - 1.8 + i * 0.9, -0.1, wz + 3.6 + r(-0.2, 0.2), 0.5, r(0.5, 0.8), P.rockCol(wx, wz));
    W.light(wx, 2.5, wz + 1.5, 0xd8ecff, 2.4, 12, { through: true });
    W.halo(wx, 2.2, wz + 0.5, 4.5, 0xd8ecff, 0.2, { a: [wx, wz, 0] });
    W.beam([wx, 3.5, wz], [lk.x, 0, lk.z + 2], 1.8, 3.2, 0xd8ecff, 0.12, 0.3);
    around(lk, 8, 0.3, 0.5, (x, z, ry, k, a) => { if (Math.abs(x - wx) < 3 && z < lk.z) return; if (k % 2) gem(x, z, a, 1.8); else bush(T, x, 0, z, 0.7, { n: 3, col: 0x5a8a58, flowers: [0xfff4e0, 0xffc93a] }); });
  }
  const hw = nook('hoistway');
  if (hw) place(hw, 1.8, 0.3, 0.6, (x, z, ry) => CP.lampPost(C, x, z, ry - PI / 2));

  scatter(W, hot);
}

/** Frames the empty trial hall from outside its walls. */
function hall(W, { hot, cloth }) {
  const { P, K } = W, s = P.site, [hx, hz] = s.at, hw = s.size[0] / 2, hd = s.size[1] / 2;
  // flat paving only
  W.plazas.push({ x: hx, z: hz, rx: hw - 0.6, rz: hd - 0.6, style: 4, wear: 0.25 });
  W.plazas.push({ x: hx, z: hz, rx: 6, style: 5, wear: 0.2, glow: 0.12 });
  // a thin inlaid border marks the square
  metal(K, PAL.bronze);
  for (const q of [-1, 1]) { K.box(hx, 0.012, hz + q * (hd - 0.5), hw * 2 - 1, 0.02, 0.12, { b: 0 }); K.box(hx + q * (hw - 0.5), 0.012, hz, 0.12, 0.02, hd * 2 - 1, { b: 0 }); }
  for (const [ox, oz] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) W.light(hx + ox, 6, hz + oz, hot ? 0xffc8a0 : 0xd0dcff, 0.55, 14, { through: true });

  // braziers set into niches outside the walls
  for (let i = 0; i < 4; i++) for (const t of [-6, 0, 6]) {
    const nx = [1, 0, -1, 0][i], nz = [0, 1, 0, -1][i];
    const x = hx + nx * (hw + 1.9) + (nz ? t : 0), z = hz + nz * (hd + 1.9) + (nx ? t : 0);
    if (P.open(x, z) < 1.5) continue;
    W.piece(x, z, () => { pillar(K, x, z, 0.6, 4.6); bowl(K, x, 4.6, z, 1.0); W.fire(x, 4.95, z, 0.85, { power: 2.2, reach: 11, ...(hot ? {} : { col: 0x80b8ff }) }); }, 0);
  }
  // corner towers
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    const x = hx + a * (hw + 1.4), z = hz + b * (hd + 1.4);
    W.piece(x, z, () => {
      K.push(x, 0, z, Math.atan2(-a, -b));
      surf(K, PAL.stone, K2.brick); K.box(0, 2.6, 0, 2.4, 5.6, 2.4, { b: 0.08, ao: 0.3 });
      surf(K, PAL.stoneL); K.box(0, 5.5, 0, 2.8, 0.4, 2.8, { b: 0.06 });
      crest(K, 0, 3.4, 1.25, 0.7, { glow: 0.6, core: hot ? 0xff9040 : 0x80c8ff });
      K.pop();
      bowl(K, x, 5.7, z, 1.3); W.fire(x, 6.15, z, 1.1, { power: 2.4, reach: 13 });
    }, 0);
  }
  // gateway over the narrow way out, and guardians beside the way in
  const gate = ([gx, gz], half, grand) => {
    const out = Math.abs(gz - hz) > Math.abs(gx - hx) - 0.01 ? [0, Math.sign(gz - hz)] : [Math.sign(gx - hx), 0];
    const ry = Math.atan2(-out[0], -out[1]), d = 1.6, cx = gx + out[0] * d, cz = gz + out[1] * d;
    const px = -out[1], pz = out[0];
    for (const q of [-1, 1]) {
      const x = cx + px * q * (half + 0.75), z = cz + pz * q * (half + 0.75);
      W.piece(x, z, () => {
        K.push(x, 0, z, ry);
        surf(K, PAL.slate); K.box(0, 0.4, 0, 1.5, 1.0, 1.6, { b: 0.06 });
        surf(K, PAL.stoneL, K2.brick); K.box(0, 2.6, 0, 1.2, 3.8, 1.3, { b: 0.06, ao: 0.25 });
        surf(K, cloth); K.box(0, 2.6, 0.66, 0.6, 3.0, 0.04, { b: 0 });
        surf(K, PAL.stoneL); K.box(0, 4.6, 0, 1.5, 0.35, 1.6, { b: 0.05 });
        K.pop();
        if (!grand) { bowl(K, x, 4.78, z, 0.9); W.fire(x, 5.1, z, 0.75); }
      }, 0);
      W.take(x, z, 1.5);
    }
    if (grand) W.piece(cx, cz, () => {
      K.push(cx, 0, cz, ry);
      archRing(K, 0, 4.7, 0, half + 0.2, 0.9, 1.3, { n: 9, col: PAL.stoneL, key: PAL.gold });
      crest(K, 0, 4.7 + half + 1.2, 0.7, 0.75, { glow: 0.8, core: hot ? 0xff9040 : 0x80c8ff, both: true });
      K.pop();
    }, 1);
    W.light(gx - out[0] * 2, 3, gz - out[1] * 2, 0xffc080, 1.0, 9);
    for (let t = 0; t < 7; t += 1.5) W.take(gx + out[0] * t, gz + out[1] * t, half + 1);
  };
  gate(s.exit, s.exitW / 2, true);
  gate(s.entry, 2.4, false);
}

/** A pit of lava beside the path. */
function chasm(W, cx, cz, cr) {
  const { P, K } = W, r = (a, b) => W.r(a, b), E = P.ember, ext = cr + 4;
  const inRoost = (x, z) => Math.abs(x - E.x) < E.r + 9 && Math.abs(z - E.z) < E.r + 9;
  W.lava.pool({ x0: cx - ext, z0: cz - ext, w: ext * 2, d: ext * 2, s: 0.7 }, LAVA_Y, (x, z) => (inRoost(x, z) ? -1 : Math.min(P.walk(x, z) - 0.5, 1.5 - P.open(x, z), 1.5 - P.chasmD(x, z))));
  W.light(cx, 1.5, cz, 0xff7a38, 2.2, 13);
  W.halo(cx, 0.3, cz, cr, 0xff5a18, 0.14, { a: FIX });
  W.spark(cx, LAVA_Y, cz, { n: 30, spread: cr * 0.7, rise: 7, speed: 0.2, size: 0.09, col: 0xff7a28, a: FIX });
  W.mist(cx, 1, cz, cr, 0xff5a20, 0.07);
  // crust where the pit meets the path
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * TAU;
    for (let d = 0; d < cr + 3; d += 0.3) {
      const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      if (P.walk(x, z) < 0.7) { if (P.walk(x, z) > 0.2) basalt(K, x, -1.4, z, r(0.4, 0.6), r(1.4, 2.0), PAL.basalt, 0.5); break; }
    }
  }
  for (let k = 0; k < 2; k++) {
    const a = r(0, TAU), x = cx + Math.cos(a) * cr * 0.35, z = cz + Math.sin(a) * cr * 0.35;
    if (P.walk(x, z) < 2) continue;
    W.piece(x, z, () => { for (let i = 0; i < 5; i++) { const b = i * 1.3, q = i ? 0.8 : 0; basalt(K, x + Math.cos(b) * q, -1.5, z + Math.sin(b) * q, 0.55, 1.5 + (i ? r(0.5, 2) : 3), PAL.basalt, 0.8); } });
  }
}

function scatter(W, hot) {
  const { P, K } = W, R = W.R, r = (a, b) => W.r(a, b), skip = reserved(P);
  for (const L of W.loops) for (const p of L) {
    if (R() > 0.55 * QUALITY.k || skip(p.x, p.z)) continue;
    const o = r(0.2, 1.4), x = p.x - p.nx * o, z = p.z - p.nz * o;
    if (P.walk(x, z) > 0.3 || !W.clear(x, z, 0) || P.hallD(x, z) < 1.2) continue;
    const c = mul(P.rockCol(x, z), 1.05), n = 1 + ((R() * 4) | 0);
    for (let k = 0; k < n; k++) { const s = r(0.08, 0.26) * (k ? 1 : 1.5); boulder(K, x + r(-0.5, 0.5), -0.02, z + r(-0.5, 0.5), s, s * 1.1, c, { lo: true }); }
  }
  const [x0, z0, x1, z1] = W.D.box;
  for (let i = 0, n = 0; i < 400 && n < 45; i++) {
    const x = r(x0, x1), z = r(z0, z1);
    if (P.walk(x, z) > -1) continue;
    W.spark(x, 0.4, z, { n: 5, spread: 4, h: 3, rise: hot ? 2.5 : 1.2, speed: hot ? 0.1 : 0.08, size: 0.055, col: hot ? 0xffa060 : 0xd8e8ff, k: 1.8, a: FIX }); n++;
  }
}
