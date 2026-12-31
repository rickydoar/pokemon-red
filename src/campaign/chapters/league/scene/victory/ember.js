import * as THREE from 'three';
import { G } from '../../../../../state.js';
import { anim, ease, clock, rand, lerp } from '../../../../../core.js';
import { mul, curve } from '../../../../../hd/town/kit.js';
import { POST } from '../../../../../hd/shared.js';
import { alongTunnel } from '../../../../../hd/cave/path.js';
import { wave, beam, setA } from '../../../../../hd/rooms/civic/fx.js';
import { K2, COOLED } from './mats.js';
import { legendGone } from '../../../../legends/state.js';
import { LAVA_Y } from './shell.js';
import { PAL, surf, loft, ngon, boulder, column, basalt, glow } from './kit.js';

// Ember Roost: Moltres' volcanic chamber, ringed by a moat of lava.

const PI = Math.PI, TAU = PI * 2, HOT = 20, OWN = 21, FIX = [0, 0, 2];
const OBSIDIAN = 0x5a4c66;

/** A glowing feather lying on the ground or standing in the air. */
function feather(K, x, y, z, len, ry, tilt = 0, roll = 0) {
  K.push(x, y, z, ry, tilt, roll);
  const n = 6;
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n, w = (t) => Math.sin(Math.min(1, t * 0.9 + 0.08) * PI) * len * 0.2;
    surf(K, t0 < 0.4 ? 0xffc040 : t0 < 0.7 ? 0xff7a20 : 0xe83a18, K2.soft);
    const P = (t, o) => [o * w(t) * s, Math.sin(t * PI) * len * 0.08, t * len];
    K.face([P(t0, 0), P(t0, 1), P(t1, 1), P(t1, 0)], [0, 1, 0], 0.9);
    K.face([P(t0, 0), P(t0, 1), P(t1, 1), P(t1, 0)], [0, -1, 0], 0.7);
  }
  K.pop();
}

export function buildEmber(W) {
  const { P, K } = W, E = P.ember, r = (a, b) => W.r(a, b);
  const [mx, mz, myaw] = P.V.spots.moltres;
  const at = (a, d) => [E.x + Math.cos(a) * d, E.z + Math.sin(a) * d];
  const back = E.mouth + PI; // the far side of the chamber

  // ---- lava moat
  const ext = E.r + 9;
  W.lava.pool({ x0: E.x - ext, z0: E.z - ext, w: ext * 2, d: ext * 2, s: 0.7 }, LAVA_Y, (x, z) => Math.min(P.walk(x, z) - 0.5, 1.5 - P.open(x, z)));
  for (let i = 0; i < 9; i++) {
    const a = E.mouth + 1.3 + (i / 8) * (TAU - 2.6), [x, z] = at(a, E.r + 3);
    W.light(x, 1.5, z, 0xff7a38, 1.5, 10);
    W.halo(x, 0.3, z, 4, 0xff5a18, 0.12, { ch: HOT, a: FIX });
    W.spark(x, LAVA_Y, z, { n: 14, spread: 2.5, rise: 7, speed: 0.22, size: 0.09, col: 0xff7a28, ch: HOT, a: FIX });
    if (i % 3 === 1) W.mist(x, 1, z, 5, 0xff5a20, 0.07);
  }
  // crust along the shore
  for (let i = 0; i < 70; i++) {
    const a = E.mouth + 0.9 + (i / 69) * (TAU - 1.8), [x, z] = at(a, E.r + r(0.2, 0.9));
    if (P.walk(x, z) < 0.1) continue;
    basalt(K, x, -1.4, z, r(0.4, 0.65), r(1.3, 2.1) + (i % 9 === 4 ? 0.8 : 0), PAL.basalt, 0.5);
  }
  // stacks rising from the lava
  for (const [o, d, h] of [[-1.5, 3.4, 3.5], [1.6, 3.2, 2.8], [-0.9, 4.2, 5], [1.0, 4.4, 4.2]]) {
    const [x, z] = at(back + o, E.r + d);
    W.piece(x, z, () => {
      for (let i = 0; i < 6; i++) { const a = i * 1.05, q = i ? 0.9 : 0; basalt(K, x + Math.cos(a) * q, -1.5, z + Math.sin(a) * q, 0.6, 1.5 + h * (i ? r(0.3, 0.8) : 1), PAL.basalt, 0.8); }
    });
  }
  // lava falls down the far wall
  for (const [o, w] of [[-0.62, 2.4], [0.62, 2.4], [-1.9, 1.6], [1.95, 1.6]]) {
    const a = back + o, e = P.rim(E.x, E.z, a, 0.6, P.open), top = 6;
    W.lava.fall(e.x, top, e.z, LAVA_Y - 0.1, w, -e.dx, -e.dz, 1.6);
    W.piece(e.x, e.z, () => {
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) basalt(K, e.x - e.dz * s * (w * 0.6 + 0.6 + i * 0.5) + e.dx * (i * 0.4), -1.5, e.z + e.dx * s * (w * 0.6 + 0.6 + i * 0.5) + e.dz * (i * 0.4), 0.8, top + 2.5 - i, PAL.basalt, 0.8);
      boulder(K, e.x + e.dx * 1.6, -1, e.z + e.dz * 1.6, w, top + 1.2, PAL.basalt, { detail: 1.6, tilt: 0 });
    });
    const fx = e.x - e.dx * 1.8, fz = e.z - e.dz * 1.8;
    W.light(fx, 2.5, fz, 0xff7a38, 1.8, 12);
    W.halo(fx, 0.2, fz, w * 1.4, 0xff7020, 0.2, { ch: HOT, a: FIX });
    W.fire(fx, LAVA_Y, fz, w * 0.35, { ch: HOT, n: 12, power: 0.5 });
  }

  // ---- the perch: a taloned spire of obsidian crowned with fire, behind Moltres
  const bx = -Math.sin(myaw), bz = -Math.cos(myaw);
  // swing it a little north so the usual camera sees it
  const pa = Math.atan2(bz - 0.25, bx), dist = 5.2, px = mx + Math.cos(pa) * dist, pz = mz + Math.sin(pa) * dist, pry = Math.atan2(mx - px, mz - pz);
  const PS = 0.9, PY = -0.3, PH = 0.55;
  W.solid(px, pz, 2.3);
  W.piece(px, pz, () => {
    K.push(px, PY, pz, pry, 0, 0, [PS, PH, PS]);
    const ol = ngon(7).map(([u, v]) => [u * r(0.85, 1.1), v * r(0.85, 1.1)]);
    surf(K, OBSIDIAN, K2.rock, 1.7);
    loft(K, ol, [{ y: -1.5, s: 3.0, k: 0.6 }, { y: 0.5, s: 2.4, k: 0.8 }, { y: 2.2, s: 1.5, k: 0.9 }, { y: 3.6, s: 1.25, k: 1 }, { y: 4.4, s: 1.9, k: 1.05 }, { y: 4.8, s: 2.1, k: 1.15 }], { chamfer: 0.15 });
    surf(K, PAL.ember, K2.lava); K.lathe(0, 4.8, 0, [[1.6, 0.02], [0, 0.1]], 14);
    // talons curling around the nest
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + PI / 2 + PI / 5, c = Math.cos(a), s = Math.sin(a);
      surf(K, mul(OBSIDIAN, 1.2), K2.rock, 1.3);
      K.tube(curve([[c * 1.6, 4.3, s * 1.6], [c * 2.6, 5.0, s * 2.6], [c * 2.7, 6.2, s * 2.7], [c * 2.0, 7.0, s * 2.0]], 8), (t) => 0.42 * (1 - t) + 0.03, 6);
    }
    // great wings of stone spread behind
    for (const q of [-1, 1]) for (let i = 0; i < 5; i++) {
      const t = i / 4, L = 6.2 - t * 2.6, ang = lerp(1.0, 0.1, t);
      const dx = Math.cos(ang) * q, dy = Math.sin(ang);
      K.push(q * 1.2, 2.6 + (1 - t) * 0.8, -1.0 - t * 0.1, q * 0.35, 0, Math.atan2(-dx, dy));
      surf(K, mul(OBSIDIAN, 1 + t * 0.3), K2.rock, 1.4);
      K.push(0, 0, 0, 0, 0, 0, [1, 1, 0.45]);
      loft(K, ngon(5), [{ y: 0, s: 0.5, k: 0.7 }, { y: L * 0.45, s: 0.95, k: 1 }, { y: L * 0.8, s: 0.6, k: 1.1 }, { y: L, s: 0.05, k: 1.2 }], { chamfer: 0.1 });
      glow(K, 0xff6a20, 0.7); K.box(0, L * 0.5, 0.85, 0.12, L * 0.6, 0.3, { b: 0 });
      K.pop(); K.pop();
      if (i < 4) { const f = K.world(q * 1.2 + dx * L * 0.92, 2.6 + (1 - t) * 0.8 + dy * L * 0.92, -1.0 - Math.abs(dx) * L * 0.3); W.flame(f.x, f.y - 0.5, f.z, 0.75 - t * 0.4, { ch: OWN, tall: 1.2 }); }
    }
    // nest of charred branches
    for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU, b = a + 1.3; surf(K, 0x2a2026, K2.rock, 1.5); K.rod([Math.cos(a) * 1.9, 4.85, Math.sin(a) * 1.9], [Math.cos(b) * 1.8, 5.25, Math.sin(b) * 1.8], 0.12, 0.08, 5); }
    K.pop();
    W.fire(px, PY + 4.9 * PH, pz, 1.2, { ch: OWN, power: 3, reach: 16, n: 24, tall: 1.1 });
    W.halo(px, 3.5, pz, 6, 0xff6a20, 0.12, { ch: OWN, flicker: 1 });
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + 0.3; basalt(K, px + Math.cos(a) * 2.3, -0.8, pz + Math.sin(a) * 2.3, r(0.45, 0.7), r(1.2, 2.6), PAL.basalt, 0.7); }
  });

  // ---- scorched ground and a low ring of stones where Moltres stands
  W.plazas.push({ x: mx, z: mz, rx: 5.5, rz: 5.5, style: 3 });
  // a low dais of basalt tiles; Moltres stands on it
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU, x = mx + Math.cos(a) * 3.05, z = mz + Math.sin(a) * 3.05;
    basalt(K, x, -0.3, z, 0.5, 0.42 + (i % 4 === 0 ? 0.25 : 0), 0x6e6074, 0);
    if (i % 4 === 0) W.flame(x, 0.35, z, 0.35, { ch: OWN });
  }
  surf(K, 0x4e4258, K2.rock, 0.5); K.lathe(mx, -0.1, mz, [[2.2, 0, 0.7], [2.2, 0.16], [2.05, 0.22], [0, 0.22]], 12, { crease: 0.95 });
  surf(K, PAL.ember, K2.lava); K.lathe(mx, 0.125, mz, [[1.9, 0], [1.75, 0]], 24);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; K.rbox(mx + Math.cos(a) * 1.1, 0.125, mz + Math.sin(a) * 1.1, 1.2, 0.01, 0.1, 0, -a, 0, { b: 0 }); }
  for (let i = 0; i < 14; i++) { const a = r(0, TAU), d = r(2.5, 8); const x = mx + Math.cos(a) * d, z = mz + Math.sin(a) * d; if (P.walk(x, z) < -0.8 && Math.hypot(x - px, z - pz) > 3) feather(K, x, 0.03, z, r(0.5, 0.9), r(0, TAU)); }
  W.light(mx, 3, mz, 0xffa060, 1.3, 12, { through: true });
  W.light(E.x, 6, E.z, 0xc8a0c0, 0.6, 16, { through: true });
  W.spark(E.x, 0, E.z, { n: 90, spread: E.r, rise: 6, speed: 0.14, size: 0.08, col: 0xff8a30, ch: OWN, a: FIX });
  // vents around the rim
  for (const o of [-2.2, -1.2, 1.25, 2.3]) {
    const [x, z] = at(back + o, E.r - 0.6);
    if (!W.free(x, z, 1.5)) continue;
    for (let i = 0; i < 6; i++) { const a = i * 1.05; boulder(K, x + Math.cos(a) * 0.6, -0.1, z + Math.sin(a) * 0.6, 0.35, 0.6, PAL.basalt, { detail: 1.6 }); }
    surf(K, PAL.ember, K2.lava); K.lathe(x, 0.05, z, [[0.55, 0], [0, 0.1]], 10);
    W.fire(x, 0.1, z, 0.6, { ch: OWN, power: 1.4, reach: 7 });
    W.solid(x, z, 0.8);
  }

  // ---- the way in grows hotter
  const way = alongTunnel({ pts: P.T.ember.pts }, 3.2);
  way.forEach((s, i) => {
    const heat = P.heat(s.x, s.z);
    if (heat < 0.15 || Math.hypot(s.x - E.x, s.z - E.z) < E.r + 1) return;
    const sg = i % 2 ? 1 : -1, x = s.x - s.dz * sg * (s.w + 0.1), z = s.z + s.dx * sg * (s.w + 0.1);
    if (P.walk(x, z) < -0.6) return;
    for (let k = 0; k < 3; k++) basalt(K, x + r(-0.5, 0.5) - s.dz * sg * 0.4, -0.3, z + r(-0.5, 0.5) + s.dx * sg * 0.4, r(0.3, 0.45), r(0.8, 2.2) * (0.6 + heat), PAL.basalt, heat);
    W.light(s.x, 1.5, s.z, 0xff7a40, 0.4 + heat * 0.8, 7);
    W.spark(s.x, 0, s.z, { n: 4 + heat * 10, spread: s.w, rise: 4, speed: 0.18, size: 0.07, col: 0xff7a28, ch: OWN, a: FIX });
    if (heat > 0.5 && i % 2) feather(K, s.x + r(-1, 1), 0.03, s.z + r(-1, 1), 0.6, r(0, TAU));
  });
  // warning stones at the mouth of the tunnel
  const m0 = way.find((s) => P.D.main.d(s.x, s.z, 5) > 1.5);
  if (m0) for (const sg of [-1, 1]) {
    const x = m0.x - m0.dz * sg * (m0.w + 0.5), z = m0.z + m0.dx * sg * (m0.w + 0.5);
    W.piece(x, z, () => {
      column(K, x, -0.3, z, 0.8, 3.6, 0x5a4a50, { detail: 1.5 });
      W.fire(x, 3.1, z, 0.6, { power: 1.8, reach: 8 });
    });
    W.take(x, z, 1.5);
  }

  // ---- Moltres stirs
  const rings = [0, 1, 2].map((i) => { const w = wave(new THREE.Color(1.8, 0.5 - i * 0.1, 0.08)); w.position.set(mx, 0.25 + i * 0.05, mz); setA(w, 0); W.extra.push(w); return w; });
  const col = beam(2.2, 3.4, 12, new THREE.Color(1.6, 0.55, 0.12)); col.position.set(mx, 0, mz); setA(col, 0); W.extra.push(col);
  const H = W.U.uVrHeat;
  let busy = null;
  const stir = () => {
    if (busy) return busy;
    const F = clock.skip || G.noRender ? null : W.area.fx, c = new THREE.Vector3(mx, 1.2, mz);
    if (F) {
      F.burst(c, 0xff7a20, 50, 11, { l: 1.6, s: 1.1, c2: 0xff3010 });
      F.burst(c, 0xffc040, 30, 7, { l: 1.5, pool: 'star' });
      POST.flashColor.setRGB(1, 0.55, 0.2); POST.flash = Math.max(POST.flash, 0.12); POST.shockwave(0.6);
    }
    busy = anim(1.2, (k, t) => {
      H.value = t < 0.2 ? ease.out(t / 0.2) : 1 - ease.io((t - 0.2) / 0.8) * 0.75;
      rings.forEach((w, i) => { const u = Math.min(1, Math.max(0, (t - i * 0.15) / 0.7)); w.scale.setScalar(1 + ease.out(u) * 13); setA(w, u > 0 && u < 1 ? (1 - u) * 0.5 : 0); });
      setA(col, Math.sin(Math.min(1, t * 1.2) * PI) * 0.5);
      if (F && t < 0.6) for (let i = 0; i < 3; i++) { const a = rand(0, TAU); F.glow.spawn(new THREE.Vector3(mx + Math.cos(a) * 2, 0.3, mz + Math.sin(a) * 2), new THREE.Vector3(Math.cos(a) * 3, rand(4, 9), Math.sin(a) * 3), { c: 0xffa030, c2: 0xff3010, size: 0.5, life: 1.1, drag: 1.5 }); }
    }, ease.lin).then(() => { rings.forEach((w) => setA(w, 0)); setA(col, 0); busy = null; });
    return busy;
  };
  // ---- Moltres leaves for good and the fires of its perch die out
  const CH = W.U.uVrCh.value, cold = () => (legendGone('moltres') ? 1 : 0);
  CH[COOLED] = cold();
  const leave = () => {
    const F = clock.skip || G.noRender ? null : W.area.fx;
    if (F) {
      F.burst(new THREE.Vector3(mx, 1.2, mz), 0xff8a30, 40, 6, { l: 1.8, s: 0.9, c2: 0x802010 });
      F.burst(new THREE.Vector3(mx, 1.5, mz), 0xffc040, 20, 4, { l: 1.6, pool: 'star' });
    }
    H.value = 0;
    return anim(1.6, (k) => { CH[COOLED] = k; });
  };
  W.ups.push((dt) => {
    if (!busy && H.value > 0) H.value = Math.max(0, H.value - dt * 0.08);
    if (!G.busy) CH[COOLED] = cold();
  });
  W.area.emberFx = { cooled: () => CH[COOLED] };
  return { stir, leave, get cooled() { return CH[COOLED]; }, reset() { if (!busy) H.value = 0; CH[COOLED] = cold(); } };
}
