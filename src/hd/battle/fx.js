import * as THREE from 'three';
import { TYPES, DEX } from '../../data.js';
import { V, TAU, cnt, seg, rdir, anim, wait, ease, clamp, lerp, rand, SH, PAL, CARD, palOf } from '../vfx/stage.js';
import { GEO } from '../vfx/geo.js';
import { faceCam } from '../vfx/kit.js';
import { vortex } from '../vfx/water.js';
import { extents } from './framing.js';

export { V, TAU, cnt, seg, rdir, anim, wait, ease, clamp, lerp, rand, SH, PAL, CARD, GEO };

export const play = (s, n, o) => { try { return s.c.play?.(n, o) || 0; } catch (e) { return 0; } };
export const act = (h, n, o) => { try { return h?.play?.(n, o) || 0; } catch (e) { return 0; } };
export const mid = (s) => s.home.clone().setY(s.cy);
export const size = (s) => clamp(Math.max(s.h, Math.min(s.r, 2.5) * 1.2) / 1.8, 0.8, 2);
export const rad = (s) => clamp(s.r, 0.7, 2.2);
export const head = (s, up = 0.3) => { const e = extents(s); return V(s.home.x, s.h + up, s.home.z + (s.mine ? -1 : 1) * (e.len > e.w * 3.4 && s.h > 3 ? e.front * 0.4 : 0)); };
// A random point on the fighter's body.
export function onBody(s, k = 0.9) {
  const e = extents(s), f = s.mine ? -1 : 1, a = rand(0, TAU);
  return V(s.home.x + Math.cos(a) * e.w * k, rand(e.lo + e.body * 0.15, e.hi - e.body * 0.1), s.home.z + f * e.zc * 0.6 + Math.sin(a) * e.len * 0.4 * k);
}
export const pace = (B) => B.pace?.fx || 1;

export const TPAL = {
  normal: PAL.gold,
  fire: PAL.fire,
  water: PAL.surgewater,
  electric: [0xd88a00, 0xffd21a, 0xfff27a, 0xfffff0],
  grass: [0x1c7a3a, 0x4cc850, 0xa8f070, 0xf4ffe0],
  fighting: [0x8a1410, 0xe8442a, 0xff9a50, 0xfff0d8],
  poison: [0x4a1480, 0xa040e0, 0xe090ff, 0xfbe8ff],
  ground: [0x8a4a1c, 0xd8903c, 0xf6cc80, 0xfff4dc],
  flying: [0x4a70e8, 0x86c0ff, 0xd4ecff, 0xffffff],
  psychic: [0xa01878, 0xff4ca8, 0xffa8e0, 0xfff0fa],
  bug: [0x5a7a10, 0xa8d020, 0xe0f070, 0xfcffe0],
  rock: [0x6a5038, 0xb89460, 0xe8cc98, 0xfff6e4],
  dark: [0x120820, 0x4a2478, 0x9a60e0, 0xe8d0ff],
  steel: [0x4a5c78, 0x9cb4d0, 0xdce8f8, 0xffffff],
  fairy: [0xd050a8, 0xff98d8, 0xffd4f0, 0xffffff],
  ice: [0x2a90c8, 0x80dcf8, 0xd0f6ff, 0xffffff],
  ghost: [0x2a1858, 0x6a50c0, 0xb0a0ff, 0xf0eaff],
  dragon: [0x2a18a0, 0x6a48ff, 0x60d8ff, 0xf0f0ff],
};
export const XPAL = {
  heal: [0x1a9a60, 0x48e08a, 0xb0ffc0, 0xf4fff0],
  up: [0xd04a10, 0xff8a2a, 0xffd070, 0xfff8e0],
  down: [0x1c2a90, 0x4a68f0, 0x90b0ff, 0xeef2ff],
  sleep: [0x3a4a90, 0x8aa0f0, 0xc8d4ff, 0xffffff],
  cure: [0x2a70c0, 0x70c8ff, 0xc0f0ff, 0xffffff],
  pp: [0x7a40c0, 0xc090ff, 0xe8d0ff, 0xffffff],
  mist: [0x8090c0, 0xc0d0ff, 0xe8f0ff, 0xffffff],
};
export const typePal = (t) => TPAL[t] || (TYPES[t] ? palOf(TYPES[t][0]) : PAL.gold);
export const speciesType = (s) => DEX[s.b?.m?.id]?.types?.[0] || 'normal';
export const speciesPal = (s) => typePal(speciesType(s));

export function sigil(S, p, r, pal, life, spin = 2, o = {}) {
  return S.card(CARD.sigil, { pal, life, glow: o.glow ?? 1, order: 3, ext: [spin, 0, 0, 0], fn: (f, k) => { f.mesh.position.set(p.x, o.y ?? 0.1, p.z); f.mesh.rotation.x = -Math.PI / 2; f.mesh.scale.setScalar(r); f.k = ease.out(seg(k, 0, 0.3)); f.op = (1 - seg(k, 0.7, 1)) * (o.op ?? 1); } });
}
export const helices = (S, p, r, h, dur, pal, n = 3, w = 0.25, o = {}) => vortex(S, p, r, h, dur, { energy: true, pal, n, w, glow: 1, turns: 1, ...o });

// Soft sustained aura around a fighter.
export function aura(S, p, r, h, pal, life, o = {}) {
  return S.shape('energy', GEO.cyl(o.top ?? 0.8), { pal, life, glow: o.glow ?? 0.9, flow: [3, 0.35, 0.1, o.down ? 1.4 : -1.4], mask: [0, 0.08, 0.85, 1.2], ext: [0, o.a ?? 0.45, 1, 0], fn: (f, k) => {
    f.mesh.position.set(p.x, o.y || 0, p.z); const e = ease.out(seg(k, 0, 0.25)); f.mesh.scale.set(r * (0.8 + 0.2 * e), h * (0.4 + 0.6 * e), r * (0.8 + 0.2 * e)); f.ero = 0.3 + seg(k, 0.6, 1) * 0.7;
  } });
}
// A sustained beam between two points that may move.
export function beam(S, a, b, r0, r1, pal, life, o = {}) {
  const A = V(), B = V();
  const get = (q, out) => out.copy(typeof q === 'function' ? q() : q);
  return S.tube('energy', { lo: true, a: get(a, A), b: get(b, B), c1: o.c1, pal, life, r0, r1, glow: o.glow ?? 1.1, flow: [1, 0.3, 0.3, o.rev ? 3 : -3], mask: [0, 0.05, 0.15, 0.6], ext: [0, o.a ?? 0.75, 0, 0], hel: o.hel, order: 16,
    fn: (f, k) => { f.path(get(a, A), get(b, B), o.c1); if (o.hel) f.u.uHel.value.w = o.hel[3] + f.t * 12; f.win(0, ease.out(seg(k, 0, o.grow ?? 0.2))); f.ero = seg(k, 0.7, 1) * 0.9; } });
}
// Jagged lightning made of short segments.
export function bolt(S, a, b, o = {}) {
  const { pal = TPAL.electric, n = 5, jit = 0.18, r = 0.07, life = 0.16 } = o;
  const L = a.distanceTo(b); let prev = a.clone();
  for (let i = 1; i <= n; i++) {
    const q = a.clone().lerp(b, i / n); if (i < n) q.add(rdir(L * jit * rand(0.5, 1)));
    S.band('energy', { a: prev, b: q, pal, life, r0: r, r1: r * (i === n ? 0.4 : 1), glow: 1.6, mask: [1, 0, 0, 0.15], ext: [0, 1, 0, 0], order: 27, depthTest: o.depthTest ?? false, fn: (f, k) => { f.op = (1 - k * k) * (Math.sin(f.t * 70) > -0.7 ? 1 : 0.5); } });
    prev = q;
  }
}
// Ring that travels vertically.
export function sweep(S, p, r, y0, y1, pal, life = 0.6, o = {}) {
  return S.shape('energy', GEO.torus(0.03), { pal, life, glow: 0.9, flow: [1, 4, 0, -1], mask: [0, 0, 0, 0.8], ext: [0, 0.8, 2, 0], fn: (f, k) => {
    const d = o.delay || 0, t = seg(f.t, d, life); f.mesh.visible = t > 0;
    f.mesh.rotation.x = Math.PI / 2; f.mesh.position.set(p.x, lerp(y0, y1, ease.out(t)), p.z); f.mesh.scale.setScalar(r * lerp(1, o.grow ?? 1, t)); f.ero = seg(t, 0.5, 1) * 0.9; f.op = Math.min(1, t * 8);
  } });
}
export function shield(S, p, r, pal, life = 1, op = 0.6) {
  return S.shape('energy', GEO.dome(), { pal, life, glow: 0.7, op, order: 14, flow: [2, 1, 0, 0], ext: [0, 0.5, 0, 0.01], fn: (f, k) => { f.mesh.position.set(p.x, 0, p.z); f.mesh.scale.setScalar(r * (0.8 + 0.2 * ease.back(seg(k, 0, 0.3)))); f.u.uExt.value.w = 0.01 + seg(k, 0, 0.45); f.ero = seg(k, 0.65, 1); } });
}
// Contracting ring.
export function implode(S, p, r, pal, life = 0.4, face = 'cam') {
  return S.card(CARD.ring, { pal, life, glow: 0.9, ext: [0.25, 0.8, 0, 0], order: 14, fn: (f, k) => { f.mesh.position.copy(p); if (face === 'cam') faceCam(S, f.mesh); else f.mesh.rotation.x = -Math.PI / 2; f.mesh.scale.setScalar(r * (1 - ease.in(k) * 0.85)); f.k = 0.2 + k * 0.3; f.op = Math.min(1, k * 4); } });
}
// Brief colored pulse on a fighter. A newer pulse on the same fighter wins.
export function pulse(S, s, c, v = 0.8, dur = 0.6, n = 2) {
  const id = (s._pulse = (s._pulse || 0) + 1);
  S.task(dur, (k) => { if (s._pulse === id) s.c.flash(c, v * Math.abs(Math.sin(k * Math.PI * n)) * (1 - k * 0.5)); }, () => { if (s._pulse === id) s.c.flash(); });
}
export const unpulse = (s) => { s._pulse = (s._pulse || 0) + 1; };
// Camera-relative right vector.
export const camRight = (S) => V(1, 0, 0).applyQuaternion(S.cam.quaternion);
export const camUp = (S) => V(0, 1, 0).applyQuaternion(S.cam.quaternion);
export const orbit = (s, r, a, w, r1 = r) => ({ x: s.home.x, z: s.home.z, r, r1, a, w });
