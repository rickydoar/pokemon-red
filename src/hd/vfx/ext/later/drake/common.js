import { V, TAU, cnt, seg, rdir, ease, clamp, lerp, rand, SH } from '../../../stage.js';
import { faceCam, groundRing, dust, cracks } from '../../../kit.js';
import { camRight, camUp } from '../../mind/core.js';
import { R, PROF, ribbon, line, basis } from '../../mind/ribbons.js';
import { wave } from '../../mind/cards.js';
import { lightColumn } from '../../mind/solids.js';
import { onEnd, scaleOf, sizeOf, radOf, reachOf, hullOf, frame, two, mouthOf, impact, strike, spiral } from '../../mind/common.js';
import { SPIRIT, spirit } from './spirit.js';

export { V, TAU, cnt, seg, rdir, ease, clamp, lerp, rand };

const _v = V(), _w = V();
export const pop = (k) => (k <= 0 ? 0 : Math.max(0, ease.back(Math.min(1, k))));
export const env = (k, i = 0.15, o = 0.3) => Math.min(seg(k, 0, i), 1 - seg(k, 1 - o, 1));
export const accel = (t) => t * 0.4 + t * t * 0.6;
// Framing scale held to a moderate range so effects stay proportionate on giants.
export const kOf = (s, lo = 0.85, hi = 1.5) => clamp(scaleOf(s), lo, hi);
// +1 when the attack runs left to right on screen.
export const facing = (C) => (C.dir.dot(camRight(C.S, _v)) >= 0 ? 1 : -1);
// Keep long-lived parts from outliving the move.
export function hold(C, ...parts) { const kill = () => parts.forEach((f) => f.kill()); onEnd(C, kill); return kill; }
// Muzzle point a little ahead of the mouth.
export const muzzle = (C, ahead = 0.4) => () => mouthOf(C).addScaledVector(C.dir, ahead);
// How far ahead of the attacker's origin its body reaches.
export const aheadOf = (C) => clamp(Math.max(Math.min(C.A.r, 1.6) * 0.8, reachOf(C.A, C.dir)), 0.5, 3);
// Two-shot that leaves `room` meters around the target for the blast.
export function duel(C, room, o = {}) {
  const t = C.target(), R = room * 1.3 + radOf(C.D) * 0.5;
  return two(C, { drift: 0.3, ...o, ang: (o.ang ?? 0.35) * 0.7, pts: [...(o.pts || []), t.clone().addScaledVector(C.dir, R), t.clone().setY(t.y + R * 0.9), t.clone().addScaledVector(C.dir, R * 0.6).add(V(R * 0.5, 0, 0))] });
}

export function land(C, p, pal, k = 1) { const hit = strike(C); impact(C, p, pal, k); return hit; }

// Extra flourish on a Surge impact.
export function surgeBlast(C, pal, pal2 = pal, o = {}) {
  if (!C.surge) return;
  const S = C.S, p = C.dh, r = radOf(C.D);
  if (o.column !== false) lightColumn(S, p, r + 0.8, 14, 1.2, { pal, glow: 1.1 });
  spiral(S, p, r + 0.8, 9, 1.1, { n: 4, pals: [pal, pal2], w: 0.35, r1: r + 2.2, spin: 9, twist: 1, st: o.st });
  cracks(S, p, 4.5, { pal, glow: 2.2 });
  dust(S, p, 12, { r: r + 0.5, sp: 7, s: 0.9, life: 1.1 });
}

// Hold the beam while the attacker braces and the target shudders.
export function sustain(C, dur, o = {}) {
  const S = C.S, from = o.back ?? 0.6, y = C.o.position.y;
  return C.tw(dur, (k, t) => {
    S.shake((o.shake ?? 0.18) * C.K); if (C.landed) C.D.c.wobble = 0.8;
    C.o.position.copy(C.home).addScaledVector(C.dir, -from + Math.sin(t * 90) * 0.025).setY(y);
    if (o.col) S.light(C.target(), o.col, 130);
    o.fn?.(t);
  }, ease.lin);
}
export function settle(C, dur = 0.3, fn) {
  const from = C.o.position.clone();
  return C.tw(dur, (k, t) => { C.o.position.lerpVectors(from, C.home, k); C.lunge(1 - k); fn?.(k, t); });
}
export const toss = (C, hit, h, t) => { if (hit) C.D.c.obj.position.y = Math.max(0, Math.sin(Math.PI * clamp(t, 0, 1))) * h; };

// ---------- particles ----------
export function licks(S, p, n, sp, pal, o = {}) {
  for (let i = 0, N = cnt(n); i < N; i++) {
    const s = (o.s || 0.4) * rand(0.6, 1.3), v = rdir(sp * rand(0.3, 1)); v.y = Math.abs(v.y) + 1.5; if (o.dir) v.addScaledVector(o.dir, sp);
    S.P.add(SH.flame, _w.copy(p).add(rdir(o.r || 0.3)), v, { c: pal[2], c2: pal[1], s, s1: s * 0.7, life: rand(0.35, 0.65) * (o.l || 1), drag: 3, g: -4, str: 0.06, I: 1 });
  }
}
export function cinders(S, p, n, sp, pal, o = {}) {
  for (let i = 0, N = cnt(n); i < N; i++) S.P.add(SH.spark, _w.copy(p).add(rdir(o.r || 0.3)), rdir(sp * rand(0.3, 1)).add(_v.set(0, sp * 0.5, 0)), { c: pal[2], c2: pal[1], s: rand(0.03, 0.055) * (o.s || 1), s1: 0.01, life: rand(0.6, 1.3) * (o.l || 1), drag: 2, g: -2.5, wob: 8, str: 0.03, I: 2.6, delay: rand(0, o.over || 0) });
}
// Sparks racing along a beam.
export function rush(S, src, b, r, dur, pal, rate = 50) {
  const a0 = src().clone(), { X, Y, T } = basis(a0, b), L = a0.distanceTo(b);
  S.emit(dur, rate, () => {
    const u = rand(0.05, 0.9), an = rand(0, TAU), rr = r * rand(1.1, 2);
    const q = a0.clone().lerp(b, u).addScaledVector(X, Math.cos(an) * rr).addScaledVector(Y, Math.sin(an) * rr);
    S.P.add(SH.spark, q, T.clone().multiplyScalar(18), { c: pal[2], c2: pal[1], s: 0.05, life: Math.min(0.35, ((1 - u) * L) / 18 + 0.05), str: 0.05, I: 2 });
  });
}
// Streaks thrown outward in the picture plane.
export function spokes(S, p, n, r0, r1, pal, o = {}) {
  const rt = camRight(S), up = camUp(S);
  for (let i = 0; i < n; i++) {
    const an = (i / n) * TAU + rand(-0.2, 0.2), d = rt.clone().multiplyScalar(Math.cos(an)).addScaledVector(up, Math.sin(an));
    const a = p.clone().addScaledVector(d, r0), b = p.clone().addScaledVector(d, r1 * rand(0.7, 1.2));
    ribbon(S, line(a, b), { st: o.st ?? R.line, pal: o.pals ? o.pals[i % o.pals.length] : pal, w: o.w || 0.08, life: o.life || 0.35, delay: (o.delay || 0) + rand(0, 0.06), win: 0.7, n: 6, I: 1 });
  }
}
// Ribbon that rides behind a projectile covering `path` in `fly` seconds.
export function wake(S, path, fly, o = {}) {
  const e = o.ease || ease.lin, len = o.len || 0.6;
  return ribbon(S, path, { ...o, life: fly * (1 + len), fn: (r, k, t) => { const h = t < fly ? e(t / fly) : 1 + (t - fly) / fly; r.b = Math.min(1, h); r.a = h - len; r.ero = seg(t, fly, fly * (1 + len)) * 0.6; } });
}
// Ribbon held along a beam for its duration.
export function strand(S, path, dur, o = {}) {
  const travel = o.travel ?? 0.15, total = dur + 0.3, w = o.w || 0.1;
  return ribbon(S, path, { st: R.line, prof: PROF.leaf, n: 64, I: 1, ...o, life: total, fn: (r, k, t) => { r.b = ease.out(seg(t, 0, travel * 1.25)); r.a = ease.in(seg(t, dur - 0.05, total)); r.w = w * (1 + 0.4 * Math.exp(-t * 8)); r.ero = seg(t, dur, total) * 0.6; } });
}
export function pulses(S, p, n, gap, r, pals, o = {}) {
  for (let i = 0; i < n; i++) wave(S, p, r * (1 + (i % 3) * 0.18), { pal: pals[i % pals.length], life: 0.42, w: 0.05, ...o, delay: (o.delay || 0) + i * gap });
}
export function quake(S, p, r, pal, n = 2) { for (let i = 0; i < n; i++) S.after(i * 0.1, () => groundRing(S, p, r * (1 + i * 0.4), { pal, life: 0.6 })); }

// ---------- spectral dragon ----------
// Orient a spirit card so its +x runs along world direction d.
export function aim(S, f, p, d, s, tilt = 0) {
  _w.copy(d).transformDirection(S.cam.matrixWorldInverse);
  const fl = _w.x >= 0 ? 1 : -1, an = Math.atan2(_w.y, Math.abs(_w.x) + 1e-4);
  f.A.y = fl; f.mesh.position.copy(p); faceCam(S, f.mesh, (clamp(an, -0.6, 0.6) + tilt) * fl);
  f.mesh.scale.setScalar(Math.max(0.001, s * 1.18));
  return f;
}
export const dragonHead = (S, o) => spirit(S, SPIRIT.head, o);

// ---------- melee ----------
export function chase(C) {
  const gap = sizeOf(C.A) - sizeOf(C.D), big = Math.max(sizeOf(C.A), sizeOf(C.D));
  if (Math.abs(gap) > 1.2 || big > 2.8) two(C, { ang: 0.4, drift: 0.8, recoil: 0.8, extra: 0.3 }); else C.shot('chase');
}
export function meleeSpot(C, clear = 0) {
  const reachA = reachOf(C.A, C.dir), reachD = Math.max(reachOf(C.D, C.dir.clone().negate()), clear);
  const stop = Math.min(C.dist - 1, reachA + reachD + 0.3);
  return C.at(C.dist - stop, -Math.min(C.A.r, 1.5) * 0.9);
}
export function meleeShot(C, spot, p, ext) {
  const gap = sizeOf(C.A) - sizeOf(C.D), b = spot.clone().setY(C.A.cy);
  const held = hullOf(C.A, 0, 0.1, spot).map((v) => (gap > 1 ? v.lerp(b, 0.15) : v));
  return frame(C, C.D, { ang: 1.1 + clamp(gap * 0.12 + (sizeOf(C.A) - 2.2) * 0.15, -0.1, 0.3), pad: 0.25, push: 0.04, crowd: true,
    pts: [p.clone().setY(p.y + ext), p.clone().setY(Math.max(-0.5, p.y - ext)), p.clone().addScaledVector(C.dir, ext * 1.2), p.clone().addScaledVector(C.dir, ext * 0.8).add(V(ext * 0.8, 0, 0)), ...held] });
}
export async function leave(C, F, d = 0.34) {
  C.cam(F.pos.clone().addScaledVector(F.back, F.d * 0.35).addScaledVector(C.dir, -1), F.look.clone().addScaledVector(C.dir, -0.8), F.fov, false, 5);
  await C.back(d, 0.5);
}
