import * as THREE from 'three';
import { sfx } from '../../audio.js';
import { GEO } from './geo.js';
import { faceAt } from '../battle/framing.js';
import { V, UP, TAU, cnt, seg, rdir, anim, wait, ease, clamp, lerp, rand, SH, PAL, CARD } from './stage.js';

export const snd = (n) => { try { sfx(n); } catch (e) { /* audio is optional */ } };
const _v = V(), _p = V();

// ---------- cards ----------
export function faceCam(S, m, roll = 0) { m.quaternion.copy(S.cam.quaternion); if (roll) m.rotateZ(roll); return m; }
export function towardCam(S, p, d) { return p.clone().addScaledVector(_v.subVectors(S.cam.position, p).normalize(), d); }

export function ring(S, p, r, o = {}) {
  const { pal = PAL.hit, life = 0.45, w = 0.35, face = null, r0 = 0.15, glow = 0.9, op = 0.85 } = o;
  return S.card(CARD.ring, { pal, life, glow, ext: [w, op, 0, 0], order: o.order ?? 14, depthTest: o.depthTest, fn: (f, k) => {
    const m = f.mesh; m.position.copy(p);
    if (k === 0) { if (face === 'cam') faceCam(S, m); else if (face) m.lookAt(_v.copy(p).add(face)); else m.rotation.x = -Math.PI / 2; }
    m.scale.setScalar(lerp(r * r0, r, ease.out(k))); f.k = k; f.op = 1 - k * k * 0.5;
  } });
}
export const groundRing = (S, p, r, o = {}) => ring(S, V(p.x, 0.12, p.z), r, { w: 0.22, op: 0.7, ...o });

export function star(S, p, r, o = {}) {
  const { pal = PAL.hit, life = 0.28, n = 11, glow = 1.2 } = o; const roll = rand(0, 6);
  return S.card(CARD.star, { pal, life, glow, ext: [n, 1, 0, 0], order: 30, depthTest: false, fn: (f, k) => {
    f.mesh.position.copy(p); faceCam(S, f.mesh, roll); f.mesh.scale.setScalar(r * (0.55 + 0.6 * ease.out(Math.min(1, k * 2.5)))); f.k = 0.05 + k * 0.95;
  } });
}
export function flare(S, p, r, o = {}) {
  const { pal = PAL.hit, life = 0.35, glow = 1.4, roll = 0, sx = 1 } = o;
  return S.card(CARD.flare, { pal, life, glow, order: 31, depthTest: false, fn: (f, k) => {
    f.mesh.position.copy(p); faceCam(S, f.mesh, roll + k * 0.3); const s = r * Math.sin(Math.PI * Math.min(1, 0.15 + k * 0.85)) ** 0.7; f.mesh.scale.set(s * sx, s, 1);
  } });
}
export function glowAt(S, p, r, o = {}) {
  const { pal = PAL.hit, life = 0.5, glow = 0.6, ground = false } = o;
  return S.card(CARD.glow, { pal, life, glow, order: ground ? 3 : 9, fn: (f, k) => {
    f.mesh.position.copy(p); if (ground) { f.mesh.position.y = 0.1; f.mesh.rotation.x = -Math.PI / 2; } else faceCam(S, f.mesh);
    f.mesh.scale.setScalar(r); f.op = Math.min(1, k * 8) * (1 - k);
  } });
}
// ---------- decals ----------
function decal(S, kind, p, r, o) {
  const rot = o.rot ?? rand(0, TAU);
  return S.card(kind, { ...o, order: 2, fn: (f, k, dt) => {
    if (f.t === 0) { f.mesh.position.set(p.x, 0.07 + Math.random() * 0.01, p.z); f.mesh.rotation.set(-Math.PI / 2, 0, rot); }
    const g = ease.out(seg(f.t, 0, o.grow || 0.35)); f.mesh.scale.set(r * (0.3 + 0.7 * g) * (o.sx || 1), r * (0.3 + 0.7 * g), 1);
    f.k = k; o.tick?.(f, k, g);
  } });
}
export function puddle(S, p, r = 2, life = 4.5, o = {}) {
  return decal(S, CARD.puddle, p, r, { pal: PAL.water, life, ...o, ext: [1, 0, 0, 0], tick: (f, k) => { f.u.uExt.value.x = 1 - seg(f.t, 0.8, 2.6); f.ero = seg(k, 0.6, 1) * 0.8; f.op = 1 - seg(k, 0.8, 1); } });
}
export function scorch(S, p, r = 2, life = 4.5, o = {}) {
  return decal(S, CARD.scorch, p, r, { pal: PAL.fire, life, grow: 0.2, ...o, ext: [1, 0, 0, 0], tick: (f, k) => { f.u.uExt.value.x = 1 - seg(f.t, 0.3, 2.8); f.ero = seg(k, 0.65, 1); } });
}
export function cracks(S, p, r = 2.5, o = {}) {
  return decal(S, CARD.crack, p, r, { pal: [0x2a2030, (o.pal || PAL.hit)[1], 0, 0], life: o.life || 3, grow: 0.1, glow: o.glow ?? 1.5, tick: (f, k) => { f.glow = (o.glow ?? 1.5) * (1 - seg(f.t, 0, 0.9)); f.ero = seg(k, 0.6, 1); } });
}
export function groundPatch(S, p, r, pal, o = {}) {
  return decal(S, CARD.patch, p, r, { pal, life: o.life || 3, ext: [0, o.a ?? 0.6, 0, 0], ...o, tick: (f, k) => { f.ero = seg(k, 0.55, 1); } });
}

// ---------- particles ----------
export function sparks(S, p, n, sp, o = {}) {
  const pal = o.pal || PAL.hit;
  for (let i = 0, N = cnt(n); i < N; i++) {
    const v = rdir(sp * rand(0.35, 1)); if (o.dir) v.multiplyScalar(o.spread ?? 0.6).addScaledVector(o.dir, sp * rand(0.5, 1)); if (o.up) v.y = Math.abs(v.y) * 0.6 + o.up;
    S.P.add(SH.spark, p, v, { c: pal[2], c2: pal[1], s: (o.s || 0.045) * rand(0.6, 1.4), life: rand(0.2, 0.5) * (o.l || 1), drag: o.drag ?? 4, g: o.g ?? 6, str: o.str ?? 0.05, I: o.I ?? 2.2 });
  }
}
export function glints(S, p, n, rad, o = {}) {
  const pal = o.pal || PAL.gold;
  for (let i = 0, N = cnt(n); i < N; i++) S.P.add(SH.glint, _p.copy(p).add(rdir(rad * Math.sqrt(rand()))), o.v || _v.set(0, o.rise ?? 0.4, 0), { c: i % 2 ? pal[2] : pal[1], s: (o.s || 0.22) * rand(0.5, 1.3), life: rand(0.35, 0.7) * (o.l || 1), delay: rand(0, o.over ?? 0.3), rot: rand(-0.3, 0.3), I: 1.6, drag: 2 });
}
export function dust(S, p, n = 8, o = {}) {
  const { r = 0.8, sp = 3, s = 0.6, life = 0.9, c = S.dustC, a = 0.6, up = 0.6 } = o;
  for (let i = 0, N = cnt(n * 0.7); i < N; i++) {
    const an = (i / N) * TAU + rand(-0.3, 0.3), cs = Math.cos(an), sn = Math.sin(an);
    _v.set(cs * sp * rand(0.6, 1.2), up * rand(0.3, 1.5), sn * sp * rand(0.6, 1.2)); if (o.dir) _v.multiplyScalar(0.4).addScaledVector(o.dir, sp * rand(0.5, 1.2));
    S.P.add(SH.puff, _p.set(p.x + cs * r, (p.y || 0) + s * 0.5, p.z + sn * r), _v, { c, s: s * rand(0.5, 0.7), s1: s * rand(0.9, 1.3), grow: 1, life: life * rand(0.6, 1.1), drag: 3.5, a, spin: rand(-0.6, 0.6) });
  }
}
export function drops(S, p, n, sp, o = {}) {
  const { up = 3, s = 0.06, g = 16, life = 1.1, c = 0x3aa8ff } = o;
  for (let i = 0, N = cnt(n); i < N; i++) {
    const v = rdir(sp * rand(0.3, 1)); if (o.dir) v.multiplyScalar(o.spread ?? 0.6).addScaledVector(o.dir, sp * rand(0.4, 1));
    if (o.flat) v.y *= 0.3; v.y += up * rand(0.4, 1.3);
    const big = rand() < 0.15 ? 1.8 : 1;
    S.P.add(SH.drop, o.jit ? _p.copy(p).add(rdir(o.jit)) : p, v, { c: i % 3 ? c : 0x8fdcff, s: s * rand(0.5, 1.3) * big, life: life * rand(0.7, 1.3), g, drag: 0.6, str: 0.022, I: 0.5, floor: 2, fade: 0.15 });
  }
}
export function mist(S, p, n = 4, o = {}) {
  for (let i = 0, N = cnt(n); i < N; i++) { const s = (o.s || 0.8) * rand(0.7, 1.3); S.P.add(SH.puff, _p.copy(p).add(rdir(o.r || 0.5)), rdir(o.sp || 2).setY(rand(0.2, 1.5)), { c: 0xe8f8ff, s: s * 0.5, s1: s * 1.4, grow: 1, life: rand(0.5, 0.9) * (o.l || 1), drag: 3, a: o.a ?? 0.55, spin: rand(-1, 1) }); }
}
export function embers(S, p, n, sp = 3, o = {}) {
  for (let i = 0, N = cnt(n); i < N; i++) S.P.add(SH.spark, _p.copy(p).add(rdir(o.r || 0.3)), rdir(sp * rand(0.3, 1)).add(_v.set(0, sp * 0.5, 0)), { c: 0xffc040, c2: 0xff3010, s: rand(0.025, 0.05) * (o.s || 1), s1: 0.01, life: rand(0.6, 1.4) * (o.l || 1), drag: 2, g: -2.5, wob: 8, str: 0.03, I: 3, delay: rand(0, o.over || 0) });
}
export function flames(S, p, n, sp = 3, o = {}) {
  for (let i = 0, N = cnt(n); i < N; i++) { const s = (o.s || 0.4) * rand(0.6, 1.3); const v = rdir(sp * rand(0.3, 1)); v.y = Math.abs(v.y) + 1.5; if (o.dir) v.addScaledVector(o.dir, sp); S.P.add(SH.flame, _p.copy(p).add(rdir(o.r || 0.3)), v, { c: 0xff6a10, c2: 0xe02a0a, s, s1: s * 0.7, life: rand(0.35, 0.65) * (o.l || 1), drag: 3, g: -4, str: 0.06, I: 1 }); }
}
export function smoke(S, p, n = 3, o = {}) {
  for (let i = 0, N = cnt(n); i < N; i++) { const s = (o.s || 0.6) * rand(0.7, 1.3); S.P.add(SH.puff, _p.copy(p).add(rdir(o.r || 0.5)), _v.set(rand(-0.6, 0.6), rand(1.2, 2.4), rand(-0.6, 0.6)), { c: o.c || 0x6a6070, s: s * 0.5, s1: s * 1.5, grow: 1, life: rand(0.9, 1.5), drag: 1, a: 0.6, spin: rand(-0.8, 0.8), delay: rand(0, o.over ?? 0.3) }); }
}
export function leaves(S, p, n, sp = 4, o = {}) {
  const cols = o.cols || [0x7cc043, 0xa8d84a, 0x4f9a3a];
  for (let i = 0, N = cnt(n); i < N; i++) S.P.add(o.sh ?? SH.leaf, _p.copy(p).add(rdir(o.r || 0.4)), rdir(sp * rand(0.4, 1)).add(_v.set(0, sp * 0.4, 0)), { c: cols[i % cols.length], s: (o.s || 0.13) * rand(0.7, 1.3), life: rand(1.2, 2.2), drag: 2.5, g: 1.6, wob: 5, spin: rand(-8, 8), I: 0.05, floor: 3 });
}
// Streaks converging on a point.
export function gather(S, p, n, rad, o = {}) {
  const pal = o.pal || PAL.water, life = o.life || 0.3;
  for (let i = 0, N = cnt(n); i < N; i++) {
    const d = rdir(rad * rand(0.7, 1.2)); const c = typeof p === 'function' ? p() : p;
    S.P.add(o.sh ?? SH.spark, _p.copy(c).add(d), d.multiplyScalar(-1 / life), { c: pal[1], c2: pal[2], s: (o.s || 0.04) * rand(0.7, 1.3), s1: 0.01, life, str: 0.035, I: o.I ?? 1.8, delay: rand(0, o.over || 0) });
  }
}

// ---------- shaped meshes ----------
export function crown(S, p, r, h, o = {}) {
  const { life = 0.7, pal = PAL.water, dir = null } = o;
  return S.shape('water', GEO.crown(Math.floor(rand(0, 3))), { pal, life, flow: [3, 0.7, 0, -1.2], mask: [0, 0, 0.2, o.foam ?? 0.4], ext: [0.1, 0.92, 1, -1], wob: [0, 1, 6, 0.2], glow: o.glow ?? 0.3, fn: (f, k) => {
    const m = f.mesh;
    if (f.t === 0) { m.position.copy(p); if (dir) m.quaternion.setFromUnitVectors(UP, dir); m.rotateY(rand(0, 6)); }
    const e = ease.out(seg(k, 0, 0.6)), fall = seg(k, 0.35, 1);
    const rr = r * (0.35 + 0.75 * e); m.scale.set(rr, Math.max(0.01, h * (0.2 + 0.8 * ease.out(seg(k, 0, 0.35))) * (1 - fall * 0.6)), rr);
    f.u.uHel.value.x = 0.5 * k; f.ero = ease.in(seg(k, 0.25, 1)) * 0.8 + k * 0.25;
  } });
}
// Liquid tendrils thrown out from a point.
export function tendrils(S, p, n, len, o = {}) {
  const { pal = PAL.water, r = 0.12, life = 0.5, up = 0.5 } = o;
  for (let i = 0; i < n; i++) {
    const d = o.dirs ? o.dirs[i] : rdir(); if (!o.dirs) { if (o.dir) d.multiplyScalar(o.spread ?? 0.8).add(o.dir); d.y = d.y * 0.6 + up; d.normalize(); }
    const L = len * rand(0.6, 1.2), b = p.clone().addScaledVector(d, L); b.y = Math.max(0.05, b.y - L * 0.35);
    const c = p.clone().addScaledVector(d, L * 0.55); c.y += L * 0.35;
    const lf = life * rand(0.8, 1.2);
    S.tube(o.kind || 'water', { lo: true, a: p, b, c1: c, pal: o.kind === 'fire' ? PAL.fire : pal, life: lf, r0: r * 0.6, r1: r * rand(0.8, 1.3), taper: 0.85, cap: 0.3, wob: [r * 0.5, 1, 8, 0.3], mask: o.kind === 'fire' ? [0, 0.6, 0.1, 0] : [0, 0.5, 0, 0.35], ext: o.kind === 'fire' ? [0.1, -0.3, 0, 0] : undefined, flow: [1, 0.3, 0, -1.5], fn: (f, k) => { f.win(ease.in(k) * 0.9 + k * 0.1, ease.out(seg(k, 0, 0.55))); f.ero = seg(k, 0.4, 1) * 0.8; } });
  }
}
export function splash(S, p, K = 1, o = {}) {
  const pal = o.pal || PAL.water;
  drops(S, p, 36 * K, 7 * Math.sqrt(K), { up: 4 * Math.sqrt(K), s: 0.06 * Math.sqrt(K), dir: o.dir, spread: 0.9 });
  tendrils(S, p, Math.round(4 + 2 * K), 1.8 * Math.sqrt(K), { pal, r: 0.17 * Math.sqrt(K), dir: o.dir, life: 0.45 + K * 0.08 });
  if (o.dir) crown(S, p, 1.1 * Math.sqrt(K), 1.0 * Math.sqrt(K), { pal, dir: o.dir.clone().negate(), life: 0.5 });
  const g = V(p.x, 0.02, p.z);
  crown(S, g, 1.7 * K, 1.1 * K, { pal, life: 0.7 });
  groundRing(S, g, 3.2 * K, { pal, life: 0.6, glow: 0.5 });
  mist(S, V(p.x, 0.4, p.z), 2 + K, { s: 0.55 * K, r: 0.8 * K, a: 0.4 });
  glints(S, p, 5 * K, 1.5 * K, { pal, s: 0.25 });
  S.ripple(p, K);
}
export function fireBurst(S, p, K = 1) {
  flames(S, p, 12 * K, 6 * K, { s: 0.55 * K, r: 0.4 * K });
  fireBloom(S, p, 1.3 * K);
  embers(S, p, 30 * K, 8 * K, { r: 0.4 });
  sparks(S, p, 16 * K, 14 * K, { pal: PAL.fire });
  star(S, p, 1.5 * K, { pal: PAL.fire, glow: 0.6, life: 0.22 });
  ring(S, p, 2.6 * K, { pal: PAL.fire, face: 'cam', life: 0.35 });
  glowAt(S, p, 4 * K, { pal: PAL.fire, ground: true, glow: 0.5, life: 0.8 });
  smoke(S, p, 3 * K, { s: 0.6 * K, over: 0.4 });
  S.light(p, 0xff7020, 140 * K);
}
// Expanding ball of flame that tears apart as it rises.
export function fireBloom(S, p, r, life = 0.6) {
  for (let i = 0; i < 2; i++) S.shape('fire', GEO.orb(), { life: life * (1 - i * 0.25), flow: [2, 1.2, 0.2, -1.2], mask: [0, 0, 0, 0], ext: [i ? 0.35 : -0.05, 0, 0, 0], wob: [0, 1, 10, 0.9], lobe: [0, 0, 0, 1], order: 10 + i, fn: (f, k) => { f.mesh.position.copy(p); f.mesh.position.y += k * r * 0.8; f.mesh.rotation.x = -Math.PI / 2; f.mesh.scale.setScalar(r * (i ? 0.75 : 1) * (0.4 + 0.8 * ease.out(k))); f.ero = 0.05 + k * 0.9; } });
}
// Lingering little flames on the ground.
export function burn(S, p, r, dur = 2.2, n = 5) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, TAU), d = r * rand(0.3, 1), q = V(p.x + Math.cos(a) * d, 0, p.z + Math.sin(a) * d), h = rand(0.5, 1.0) * (0.7 + r * 0.2), lf = dur * rand(0.6, 1.1);
    S.tube('fire', { lo: true, a: q, b: q.clone().setY(h), r0: h * 0.32, r1: h * 0.12, bulge: h * 0.08, life: lf, wob: [0.08, 1, 9, 0.5], flow: [1, 0.7, 0.1, -1.8], mask: [0, 0, 0.9, 0], ext: [0.25, 0.6, 0, 0], fn: (f, k) => { f.ero = seg(k, 0.5, 1); f.win(0, ease.out(seg(k, 0, 0.12))); } });
  }
  embers(S, V(p.x, 0.3, p.z), 14, 1.5, { r, over: dur * 0.8 });
}

// Crescent slash. Placed at p, in a plane facing the camera (or given quaternion).
export function slash(S, p, r, o = {}) {
  const { pal = PAL.hit, life = 0.4, roll = 0, span = 2.6, w = 0.35, tilt = 0, flip = false, glow = 1.1 } = o;
  const q = new THREE.Quaternion();
  const f = S.shape('energy', GEO.arc(span, w), { pal, life, glow, order: 25, depthTest: o.depthTest ?? false, flow: [0.5, 0.8, 0, -1.2], mask: [1, 0.7, 0.08, 0.6], ext: [1, 0.85, 0, 0] });
  f.mesh.position.copy(p);
  if (o.quat) q.copy(o.quat); else { q.copy(S.cam.quaternion); }
  f.mesh.quaternion.copy(q); f.mesh.rotateZ(roll); f.mesh.rotateX(tilt);
  const base = f.mesh.quaternion.clone();
  f.fn = (f, k) => { f.mesh.quaternion.copy(base); f.mesh.rotateZ((flip ? -1 : 1) * lerp(-0.9, 0.35, ease.out(seg(k, 0, 0.5)))); const s = r * (0.85 + 0.25 * ease.out(k)); f.mesh.scale.set(s, flip ? -s : s, s); f.ero = ease.in(seg(k, 0.15, 1)) * 0.9 + k * 0.15; };
  f.fn(f, 0); return f;
}
// A ribbon that sweeps along a path.
export function streak(S, a, b, o = {}) {
  const { pal = PAL.hit, life = 0.4, r = 0.15, len = 0.6, kind = 'energy' } = o;
  const water = kind === 'water';
  const opt = { a, b, c1: o.c1, c2: o.c2, pal, life, r, taper: 0.7, cap: 0.3, round: water ? 1 : 0, hel: o.hel, face: o.face, glow: o.glow, lo: true,
    mask: water ? [0, 0.5, 0, 0.35] : kind === 'fire' ? [0, 0.7, 0.2, 0] : [1, 0.7, 0.15, 0.6], flow: o.flow || (water ? [1, 0.2, 0, -1.5] : [0.5, 0.1, 0, -1.5]), order: o.order,
    fn: (f, k) => { const d = o.delay || 0, t = seg(f.t, d, life); const h = (o.ease || ease.out)(t) * (1 + len); f.win(clamp(h - len, 0, 1), clamp(h, 0, 1)); f.ero = seg(t, 0.5, 1) * 0.7; } };
  return water || kind === 'fire' ? S.tube(kind, opt) : S.band(kind, opt);
}
// Vertical aura / pillar of streaks.
export function pillar(S, p, r, h, o = {}) {
  const { pal = PAL.gold, life = 0.9, glow = 1, top = 1 } = o;
  return S.shape('energy', GEO.cyl(top), { pal, life, glow, flow: [2, 0.5, 0.15, -1.6], mask: [0, 0.05, 0.9, 1.2], ext: [0, 0.4, 2, 0], fn: (f, k) => {
    f.mesh.position.set(p.x, 0, p.z); const e = ease.out(seg(k, 0, 0.3)); f.mesh.scale.set(r * (1.3 - 0.3 * e - k * 0.3), h * (0.3 + 0.7 * e), r * (1.3 - 0.3 * e - k * 0.3)); f.mesh.rotation.y = k * 2; f.ero = 0.2 + seg(k, 0.4, 1) * 0.8;
  } });
}
export function chevrons(S, s, up, pal, n = 6) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + 0.4, rr = s.r + 0.35, x = s.home.x + Math.cos(a) * rr, z = s.home.z + Math.sin(a) * rr, d = i * 0.07;
    S.card(CARD.chevron, { pal, life: 0.75 + d, glow: 0.9, order: 26, fn: (f) => {
      const k = seg(f.t, d, d + 0.75); f.mesh.visible = k > 0;
      const y = up ? lerp(0.3, s.h + 0.6, ease.out(k)) : lerp(s.h + 0.7, 0.3, ease.out(k));
      f.mesh.position.set(x, y, z); faceCam(S, f.mesh, up ? 0 : Math.PI); f.mesh.scale.setScalar(0.42 * Math.min(1.4, 0.6 + s.h * 0.3)); f.op = Math.sin(Math.PI * k);
    } });
  }
}
export function hitBurst(S, p, K = 1, pal = PAL.hit, dir) {
  star(S, p, 1.3 * K, { pal, life: 0.22, glow: 0.7 });
  ring(S, p, 2.2 * K, { pal, face: 'cam', life: 0.32, w: 0.25, depthTest: false, order: 28 });
  sparks(S, p, 26 * K, 16 * K, { pal, s: 0.05 * Math.sqrt(K) });
  if (dir) sparks(S, p, 12 * K, 18 * K, { pal, dir, spread: 0.5 });
}

// ---------- choreography context ----------
export class Ctx {
  constructor(S, B, A, D, mv, surge, impact, outcome) {
    Object.assign(this, { S, B, A, D, mv, surge: !!surge, _impact: impact, fired: false, landed: false });
    // Known up front: missed, immune, and failed (a status move the target will shrug off).
    this.outcome = outcome || null;
    this.missed = !!outcome?.missed; this.immune = !!outcome?.immune; this.failed = !!outcome?.failed;
    this.shown = {}; // beats this effect covered: { stat|status|heal|drain: 'full'|'light' }
    this.o = A.c.obj; this.home = A.home.clone(); this.dh = (D || A).home.clone();
    this.dir = D ? this.dh.clone().sub(this.home).setY(0) : V(0, 0, A.mine ? -1 : 1);
    if (this.dir.lengthSq() < 1e-4) this.dir.set(0, 0, A.mine ? -1 : 1);
    this.dist = Math.max(2, this.dir.length()); this.dir.normalize();
    this.rot0 = this.o.rotation.clone(); this.drot0 = D ? D.c.obj.rotation.clone() : null;
    this.K = surge ? 1.6 : 1;
    this.big = Math.max(A.h, D ? D.h : 0);
    this.sz = clamp(this.big / 1.8, 0.85, 1.7); // framing scale
  }
  // World point in fight space: f along the attack from A's home, x toward +X, y up.
  at(f, x = 0, y = 0) { return V(this.home.x + this.dir.x * f + x, y, this.home.z + this.dir.z * f); }
  mid(s = this.A) { return s.c.obj.position.clone().setY(s.c.obj.position.y + s.cy); }
  target() { return this.dh.clone().setY(this.D.cy); }
  // Contact point on the near side of the defender.
  front(k = 0.6) { return this.target().addScaledVector(this.dir, -Math.min(this.D.r, 1.6) * k); }
  mouth(out = V()) {
    const c = this.A.c;
    if (c.mouth) { try { c.obj.updateMatrixWorld(); const m = c.mouth(out); if (m && m !== out) out.copy(m); if (Number.isFinite(out.x + out.y + out.z) && out.distanceTo(c.obj.position) < this.A.h * 2 + 2) return out; } catch (e) { /* fall through */ } }
    const yaw = c.obj.rotation.y, fw = Math.min(this.A.r, 1.8) * 0.75;
    return out.set(c.obj.position.x + Math.sin(yaw) * fw, c.obj.position.y + this.A.cy + this.A.h * 0.12, c.obj.position.z + Math.cos(yaw) * fw);
  }
  // Where voices and breath leave the attacker. Differs from mouth() on models that fire from a stinger or cannon.
  face(out = V()) { return faceAt(this.A, out) || this.mouth(out); }
  play(name, dur, s = this.A, extra) { let d = 0; const o = { dur, ...extra }; if ((name === 'shoot' || name === 'attack') && o.windup === undefined) o.windup = false;
    try { d = s.c.play?.(name, o) || 0; } catch (e) { d = 0; } if (s === this.A) this.acted = d > 0; return d; }
  lunge(v) { this.A.c.lunge = this.acted ? v * 0.35 : v; }
  // True once hit() has fired and the move took effect, for status moves as well as attacks.
  // `landed` keeps its older meaning and is set only by damaging hits.
  get connected() { return this.fired && !this.missed && !this.immune && !this.failed; }
  hit() {
    if (this.fired) return this.landed; this.fired = true;
    this.S.cur = this; try { this._impact?.(); } finally { this.S.cur = null; }
    return this.landed;
  }
  // --- camera ---
  shot(kind, cut = true) { this.B.shot(kind, this.A, this.D, cut); if (cut && this.B.camPos) { const c = this.S.cam; c.position.copy(this.B.camPos); c.lookAt(this.B.camLook); c.updateMatrixWorld(); } }
  get directed() { return !!this.B.director?.hd; }
  cam(pos, look, fov = 45, cut = true, k = 6) { if (!cut && this.directed && this.B.kind !== 'custom') return; this.S.camSet(pos, look, fov, cut, k); }
  // Close three-quarter on the attacker.
  camA(o = {}) { if (this.directed && !o.ly && (o.d || 1) <= 1.2) return this.shot('attack'); const { d = 1, h = 0, fov = 40, x = 1, push = 0.6 } = o, A = this.A, r = (2.6 + A.h * 1.5 + Math.min(A.r, 2) * 0.5) * d; const look = this.at(0.4, 0, A.cy + (o.ly || 0)); const p = this.at(r * 0.75, r * 0.7 * x, Math.max(0.5, A.cy * 0.85 + h)); this.cam(p, look, fov); this.cam(p.clone().lerp(look, 0.08 * push).add(V(0.3 * push, 0, 0)), look, fov, false, 3); }
  // Three-quarter view holding both fighters.
  camTwo(o = {}) { if (this.directed && !o.ly && (o.d || 1) <= 1.1) { this.shot('side'); return { p: this.B.tPos.clone(), look: this.B.tLook.clone(), auto: true }; } const { d = 1, h = 1.6, fov = 46, bias = 0.5, back = 0.3, ly = 0, cut = true } = o; const r = (this.dist * 1.25 + this.big * 1.3) * d; const look = this.at(this.dist * (0.5 + (bias - 0.5) * 0.5), 0, this.big * 0.6 + ly); const p = look.clone().addScaledVector(this.dir, -r * back).add(V(r * 0.9, 0, 0)).setY(h * this.sz + ly * 0.5); this.cam(p, look, fov, cut, o.k || 5); return { p, look }; }
  camD(o = {}) { if (this.directed && (o.d || 1) <= 1.2) { this.shot('impact'); return { p: this.B.tPos.clone(), look: this.B.tLook.clone() }; } const { d = 1, h = 0.4, fov = 42, x = 0.85, f = 0.7 } = o, D = this.D, r = (3.6 + D.h * 1.6 + Math.min(D.r, 2)) * d; const look = this.target(); const p = this.at(this.dist - r * f, r * x, D.cy + h); this.cam(p, look, fov, o.cut ?? true, o.k || 6); this.cam(p.clone().addScaledVector(this.dir, 0.8), look, fov, false, 2.5); return { p, look }; }

  // --- motion ---
  tw(d, fn, e = ease.io) { return anim(d, fn, e); }
  wait(d) { return wait(d); }
  async windup(d = 0.3, back = 0.6, fn) { const p0 = this.o.position.clone(); await anim(d, (k, r) => { this.o.position.copy(p0).addScaledVector(this.dir, -back * k); this.lunge(-k); fn?.(k, r); }, ease.out); }
  moveTo(to, d, { hop = 0, e = ease.io, l0 = this.A.c.lunge, l1 = 0, fn } = {}) { const p0 = this.o.position.clone(); return anim(d, (k, r) => { this.o.position.lerpVectors(p0, to, k); this.o.position.y += Math.sin(Math.PI * r) * hop; this.A.c.lunge = lerp(l0, this.acted ? l1 * 0.35 : l1, k); fn?.(k, r); }, e); }
  back(d = 0.35, hop = 0) { return this.moveTo(this.home, d, { hop }); }
  // Where a melee attacker stops: short of the target and off to the far side so the hit stays visible.
  meleeSpot(gap = 0.3, off = 0.8) { return this.at(this.dist - (Math.min(this.A.r, 1.8) * 0.75 + Math.min(this.D.r, 1.8) * 0.75 + gap), -off * Math.min(this.A.r, 1.5), 0); }
  recoil(d = 0.5, t = 0.5) { const p0 = this.o.position.clone(); return anim(t, (k) => { this.o.position.copy(p0).addScaledVector(this.dir, -d * Math.sin(Math.PI * Math.min(1, k)) * (1 - k * 0.5)); }, ease.out); }
  restore() {
    const { A, D, o } = this; o.position.copy(this.home); o.rotation.copy(this.rot0); o.scale.setScalar(A.s); A.c.lunge = 0; A.c.move = 0; A.c.flash?.();
    if (D) { D.c.obj.rotation.copy(this.drot0); D.c.obj.scale.setScalar(D.s); D.c.obj.position.y = 0; if (this.dFlash) D.c.flash?.(); }
    this.S.setDim(0, 5); if (this.S.ownVig) this.S.setVig(this.S.vig0);
  }
}
