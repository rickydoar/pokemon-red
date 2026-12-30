import * as THREE from 'three';
import { V, UP, TAU, cnt, seg, rdir, ease, clamp, lerp, rand } from '../../../stage.js';
import { snd, sparks, glints, dust, faceCam } from '../../../kit.js';
import { camRight, camUp, camBack } from '../../mind/core.js';
import { R, ribbon, bez } from '../../mind/ribbons.js';
import { sizeOf, scaleOf, radOf, reachOf, hullOf, frame, two, onEnd, unhide } from '../../mind/common.js';
import { FP, IG, crystals, aim } from './core.js';
import { SP, sp } from './sprites.js';
import { GC, gcard, iceBurst } from './cards.js';

export const ICEC = [0x8cd8ff, 0xc8f2ff, 0x5cb8f8];
const _q = new THREE.Quaternion(), _v = V();
export const pop = (k) => (k <= 0 ? 0 : ease.back(Math.min(1, k)));
export const env = (k, i = 0.15, o = 0.3) => Math.min(seg(k, 0, i), 1 - seg(k, 1 - o, 1));
// +1 when the attack runs left to right on screen.
export const facing = (C) => (C.dir.dot(camRight(C.S, _v)) >= 0 ? 1 : -1);
export const viewOf = (S) => ({ r: camRight(S), u: camUp(S), b: camBack(S) });
// Keep a long-lived effect until the move ends.
export const hold = (C, ...fs) => { onEnd(C, () => fs.forEach((f) => f.kill())); return fs[0]; };
export const dFlash = (C, c, v) => { C.dFlash = true; C.D.c.flash?.(c, v); };

// ---------- particles ----------
export function burstOf(S, sh, p, n, spd, o = {}) {
  const cols = o.cols || [o.c ?? 0xffffff];
  for (let i = 0, N = o.exact ? n : cnt(n); i < N; i++) {
    const v = rdir(spd * rand(0.4, 1)); if (o.flat !== undefined) v.y *= o.flat; if (o.up) v.y += o.up * rand(0.6, 1.2);
    if (o.dir) v.multiplyScalar(o.spread ?? 0.7).addScaledVector(o.dir, spd * rand(0.5, 1));
    const q = p.clone().add(rdir((o.r ?? 0.2) * rand())); q.y = Math.max(0.1, q.y);
    sp(S, sh, q, { drag: 3, ...o, v, c: cols[i % cols.length], s: (o.s || 0.2) * rand(0.7, 1.3), s1: o.s1, life: (o.life || 0.7) * rand(0.75, 1.25),
      delay: (o.delay || 0) + rand(0, o.over || 0), rot: o.rot ?? (o.upright ? 0 : rand(0, 6)), spin: (o.spin || 0) * rand(-1, 1) });
  }
}
export const flakes = (S, p, n, spd, o = {}) => burstOf(S, SP.flake, p, n, spd, { cols: ICEC, s: 0.2, life: 1.1, g: 1.2, drag: 2.5, spin: 4, wob: 3, I: 0.7, ...o });
export const chips = (S, p, n, spd, o = {}) => burstOf(S, SP.chip, p, n, spd, { cols: ICEC, s: 0.14, life: 0.7, g: 12, drag: 1.5, spin: 14, flip: 9, I: 0.6, ...o });
export const motes = (S, p, n, spd, cols, o = {}) => burstOf(S, SP.ember, p, n, spd, { cols, s: 0.16, life: 0.7, I: 1, ...o });
export const souls = (S, p, n, spd, cols, o = {}) => burstOf(S, SP.soul, p, n, spd, { cols, s: 0.28, life: 1, g: -2, drag: 2.5, wob: 5, upright: true, I: 0.9, ...o });
export const wisps = (S, p, n, spd, cols, o = {}) => burstOf(S, SP.wisp, p, n, spd, { cols, s: 0.3, life: 0.6, g: -4, drag: 3, upright: true, I: 0.9, pop: 0.15, ...o });
export function fog(S, p, n, o = {}) {
  const cols = o.cols || [o.c ?? 0xe4f4ff];
  for (let i = 0, N = cnt(n); i < N; i++) {
    const a = rand(0, TAU), r = (o.r ?? 0.8) * rand(0.3, 1.1), s = (o.s || 0.8) * rand(0.7, 1.3), v = V(Math.cos(a), 0, Math.sin(a)).multiplyScalar((o.sp ?? 1.2) * rand(0.5, 1.2));
    v.y = (o.up ?? 0.3) * rand(0.5, 1.5); if (o.dir) v.addScaledVector(o.dir, o.push ?? 3);
    sp(S, SP.fog, V(p.x + Math.cos(a) * r, p.y + rand(0, o.h ?? 0.3), p.z + Math.sin(a) * r), { v, c: cols[i % cols.length], s: s * 0.6, s1: s * 1.4, life: rand(0.7, 1.1) * (o.l || 1), delay: rand(0, o.over || 0), a: o.a ?? 0.55, I: o.I ?? 0.15, drag: 2.2, rot: rand(-0.5, 0.5) });
  }
}
// Sprites circling a point (or a getter).
export function orbit(S, sh, c, n, r, o = {}) {
  const cols = o.cols || [0xffffff], N = o.exact ? n : cnt(n), get = typeof c === 'function' ? c : () => c;
  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * TAU + (o.exact ? 0 : rand(0, 1)), rise = (o.rise ?? 2) * (o.exact ? 1 : rand(0.6, 1.3)), s0 = (o.s || 0.2) * (o.exact ? 1 : rand(0.7, 1.3));
    const rr = r * (o.exact ? 1 : rand(0.8, 1.2)), j = o.exact ? 0 : rand(0, o.jit ?? 0.5), w = (o.w ?? 5) * (o.exact ? 1 : rand(0.85, 1.15));
    sp(S, sh, get(), { c: cols[i % cols.length], life: (o.life || 1) * (o.exact ? 1 : rand(0.8, 1.1)), delay: (o.delay || 0) + (o.exact ? 0 : rand(0, o.over ?? 0.3)), I: o.I ?? 0.7, a: o.a ?? 1, fn: (s, k, t) => {
      const q = get(), an = a0 + t * w, R2 = lerp(rr, rr * (o.r1 ?? 1), (o.e || ease.lin)(k));
      s.p.set(q.x + Math.cos(an) * R2, q.y + (o.y ?? 0.2) + j + rise * k + (o.bob ? Math.sin(t * 6 + i * 2) * o.bob : 0), q.z + Math.sin(an) * R2);
      s.size = s0 * pop(seg(k, 0, 0.2)) * (1 - seg(k, 0.75, 1)); s.par = t * 20 + i;
      if (o.spin) s.rot = t * o.spin + i;
      if (o.face) { // mirror toward the direction of travel on screen
        const tx = -Math.sin(an) * w, tz = Math.cos(an) * w, rt = camRight(S, _v); s.sx = tx * rt.x + tz * rt.z >= 0 ? 1 : -1;
      }
    } });
  }
}

// ---------- ice ----------
/**
 * Spikes that erupt, hold and break. list: [{ p, dir, len, w, d }].
 * o.brk: time at which they shatter (pieces vanish; the caller adds debris). Without it they sink away.
 */
export function spikes(S, list, life, o = {}) {
  const grow = o.grow || 0.16;
  for (const s of list) { s.q = aim(s.dir || UP); s.d ||= 0; s.w ||= 1; }
  return crystals(S, o.geo || IG.spike(), list.length, { pal: o.pal || FP.ice, life, glow: o.glow ?? 0.7, edge: o.edge, order: o.order, over: o.over, fn: (items, f) => {
    for (let i = 0; i < items.length; i++) {
      const it = items[i], s = list[i], t = f.t - s.d, g = pop(t / grow);
      it.on = t > 0; it.pos.copy(s.p); it.quat.copy(s.q);
      let k = 1;
      if (o.brk !== undefined) { it.crack = seg(f.t, o.brk - 0.25, o.brk); if (f.t >= o.brk + (s.d * 0.2)) it.on = false; }
      else { const out = seg(f.t, life - (o.sink || 0.35) - s.d * 0.3, life - s.d * 0.3); k = 1 - ease.in(out); it.ero = out * 0.6; }
      it.scale.set(s.len * s.w * Math.min(1, g * 1.2) * (0.5 + 0.5 * k), s.len * g * k, s.len * s.w * Math.min(1, g * 1.2) * (0.5 + 0.5 * k));
      it.flash = (o.flash ?? 0.7) * (1 - seg(t, 0, 0.2)) + (o.brk !== undefined ? 0.5 * seg(f.t, o.brk - 0.06, o.brk) : 0);
    }
  } });
}
// Ring of spikes leaning outward around c. Those between c and the camera stay short.
export function crown(S, c, r, n, len, o = {}) {
  const toCam = V().subVectors(S.cam.position, c).setY(0).normalize(), list = [], a0 = rand(0, TAU);
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * TAU + rand(-0.2, 0.2), out = V(Math.cos(a), 0, Math.sin(a)), near = Math.max(0, out.dot(toCam));
    const L = len * rand(0.7, 1.25) * (1 - (o.clear ?? 0.6) * near * near);
    list.push({ p: V(c.x, o.y || 0, c.z).addScaledVector(out, r * rand(0.85, 1.15)), dir: out.clone().multiplyScalar(o.lean ?? 0.6).add(UP).normalize(), len: L, w: o.w || 1, d: (o.d || 0) + rand(0, o.over ?? 0.1) });
  }
  return list;
}
// Tumbling chunks of ice.
export function debris(S, p, n, o = {}) {
  const N = Math.max(3, cnt(n)), life = o.life || 1, s0 = o.s || 0.25, spd = o.sp || 6;
  const bits = Array.from({ length: N }, (_, i) => {
    const v = rdir(spd * rand(0.4, 1)); if (o.dir) v.multiplyScalar(o.spread ?? 0.7).addScaledVector(o.dir, spd * rand(0.4, 1)); v.y = Math.abs(v.y) * 0.6 + (o.up ?? 3) * rand(0.5, 1.3);
    const from = o.from ? o.from[i % o.from.length].clone() : p.clone().add(rdir((o.r ?? 0.4) * rand()));
    return { p: from, v, s: s0 * rand(0.5, 1.4), ax: rdir(1).normalize(), w: rand(5, 14), q: aim(rdir(1)), st: rand(0.8, 1.6) };
  });
  return crystals(S, IG.chunk(), N, { pal: o.pal || FP.ice, life, edge: 0.008, fn: (items, f, k, dt) => {
    for (let i = 0; i < N; i++) {
      const b = bits[i], it = items[i];
      b.v.y -= 18 * dt; b.p.addScaledVector(b.v, dt);
      if (b.p.y < b.s * 0.3 && b.v.y < 0) { b.p.y = b.s * 0.3; b.v.y *= -0.35; b.v.x *= 0.6; b.v.z *= 0.6; b.w *= 0.5; }
      b.q.premultiply(_q.setFromAxisAngle(b.ax, b.w * dt));
      const s = b.s * (1 - ease.in(seg(k, 0.6, 1)));
      it.pos.copy(b.p); it.quat.copy(b.q); it.scale.set(s, s * b.st, s); it.flash = 0.6 * (1 - seg(f.t, 0, 0.12));
    }
  } });
}
// The standard icy hit.
export function shatter(S, p, K = 1, o = {}) {
  const pal = o.pal || FP.ice;
  iceBurst(S, p, 1.25 * K, { pal, life: 0.3 });
  debris(S, p, 9 * K, { s: 0.2 * Math.sqrt(K), sp: 6 * Math.sqrt(K), dir: o.dir, pal, r: 0.3 * K });
  chips(S, p, 16 * K, 10 * Math.sqrt(K), { s: 0.15 * Math.sqrt(K), dir: o.dir });
  sparks(S, p, 14 * K, 14 * Math.sqrt(K), { pal, g: 4 });
  fog(S, p.clone().add(V(0, -0.3, 0)), 4 * K, { r: 0.5 * K, s: 0.9 * K, sp: 2.5, h: 0.6 * K });
  glints(S, p, 6 * K, 1.3 * K, { pal, s: 0.3, over: 0.4 });
}

// ---------- ghost ----------
// A will-o-wisp that follows `at` (getter). st.s scales it; st.lean tilts the flame.
export function wisp(S, at, size, life, o = {}) {
  const f = gcard(S, GC.wisp, { pal: o.pal || FP.wisp, order: 20, glow: 1, ...o, life, k: o.face ?? 1, w: rand(0, 5), fn: null });
  f.s = o.s ?? 1; f.lean = 0; f.last = at().clone();
  f.fn = (f, k, dt) => {
    o.drive?.(f, k, dt);
    const q = at();
    if (dt > 0) { const vx = _v.subVectors(q, f.last).dot(camRight(S, _r)) / dt; f.lean = lerp(f.lean, clamp(-vx * 0.06, -0.7, 0.7), 1 - Math.exp(-12 * dt)); }
    f.last.copy(q);
    const s = Math.max(0.001, size * f.s);
    f.mesh.position.copy(q).addScaledVector(camUp(S, _r), s * 0.35); faceCam(S, f.mesh); f.mesh.scale.set(s, s, 1);
    f.A.z = f.lean;
  };
  f.fn(f, 0, 0); return f;
}
const _r = V();

// Two-shot with room around the target for the blast (`room` metres) and a little behind the attacker.
export function duel(C, o = {}) {
  const { room = 1.5, ang = 0.3, ...rest } = o, r = radOf(C.D) + room, c = C.target();
  const pts = [c.clone().addScaledVector(C.dir, r), c.clone().addScaledVector(C.dir, r * 0.7).add(V(r * 0.5, 0, 0)), ...(o.pts || [])];
  return two(C, { drift: 0.3, ...rest, ang, pts });
}

// ---------- melee ----------
export function chaseCam(C, o = {}) {
  const gap = sizeOf(C.A) - sizeOf(C.D), big = Math.max(sizeOf(C.A), sizeOf(C.D));
  if (Math.abs(gap) > 1.2 || big > 2.8 || C.surge || o.wide) two(C, { ang: 0.4, drift: 0.8, recoil: 0.8, extra: C.surge ? 1 : 0.3, top: o.top || 0 });
  else { unhide(C); C.B.roll = 0; C.shot('chase'); }
}
// Where a melee attacker stops, `gap` metres clear of the target.
export function meleeAt(C, gap = 0.4, off = 0.8) {
  const A = C.A, D = C.D, back = C.dir.clone().negate();
  const stop = Math.min(C.dist - 1, Math.min(reachOf(A, C.dir), 2.6) + Math.min(reachOf(D, back), 2.6) + gap);
  return C.at(C.dist - stop, -Math.min(A.r, 1.5) * off);
}
export async function dash(C, to, o = {}) {
  const S = C.S, { d = 0.24, hop = 0.5, pal = FP.ice, st = R.line, w = 0.1 } = o, ka = scaleOf(C.A);
  snd('whoosh'); C.play('attack', d + (o.hold ?? 0.4)); C.A.c.move = 1;
  if (!o.quiet) dust(S, C.o.position, 5, { r: 0.5, sp: 3, s: 0.45, dir: C.dir.clone().negate() });
  const a = C.mid(), b = to.clone().setY(to.y + C.A.cy);
  for (let i = 0; i < (o.n || 4); i++) { const off = rdir(0.5 * ka); ribbon(S, bez(a.clone().add(off), a.clone().lerp(b, 0.5).add(off).add(V(0, hop * 2, 0)), b.clone().add(off)), { st, pal, w: w * ka * C.K, life: d + 0.25, win: 0.8, ease: ease.in, n: 20 }); }
  await C.moveTo(to, d, { hop, e: ease.in, l1: 1.3, fn: o.fn });
  C.A.c.move = 0;
}
// Close shot holding the target, the attacker beside it and `ext` metres of effect around p.
export function clashCam(C, p, ext, o = {}) {
  const A = C.A, D = C.D, gap = sizeOf(A) - sizeOf(D), at = C.o.position.clone(), mid = at.clone().setY(A.cy);
  const held = hullOf(A, 0, 0.1, at).map((v) => (gap > 1 ? v.lerp(mid, 0.2) : v));
  const pts = [p.clone().setY(p.y + ext), p.clone().setY(Math.max(-0.3, p.y - ext)), p.clone().addScaledVector(C.dir, ext * (o.ahead ?? 1.1)), ...(o.pts || []), ...held];
  return frame(C, D, { ang: (o.ang ?? 1.15) + clamp(gap * 0.12 + (sizeOf(A) - 2.2) * 0.15, -0.1, 0.3), pad: 0.25, push: 0.05, crowd: true, pitch: o.pitch ?? 0.06, roll: o.roll, pts });
}
export async function retreat(C, F, d = 0.34, hop = 0.45) {
  if (F) C.cam(F.pos.clone().addScaledVector(F.back, F.d * 0.35).addScaledVector(C.dir, -1), F.look.clone().addScaledVector(C.dir, -0.8), F.fov, false, 5);
  await C.back(d, hop);
}
export const jolt = (C, k = 0.8) => { if (!C.connected) return; C.D.c.wobble = k; C.play('hit', 0.35, C.D, { power: 0.35 }); C.S.shake(0.35 * k); };
// Shiver in place.
export const shiver = (C, amp, t) => { C.D.c.obj.rotation.z = C.drot0.z + Math.sin(t * 90) * amp; };
