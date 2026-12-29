import * as THREE from 'three';
import { V, UP, TAU, cnt, seg, rdir, ease, clamp, lerp, rand, SH } from '../../stage.js';
import { groundRing, star, sparks, dust, gather } from '../../kit.js';
import { solid, STONE, SOIL, EP } from './core.js';
import { crater, voltRing, voltWeb } from './cards.js';
import { bolt, crackle } from './bolt.js';

// Size factor of a fighter: ~0.75 for the smallest, 1 for a starter, ~1.8 for Onix.
export const sizeOf = (s) => clamp((s.h * 0.6 + Math.min(s.r, 2.8) * 0.95) / 1.8, 0.72, 1.85);
export const radOf = (s) => clamp(s.r, 0.7, 2.8);
export const pick = (a) => a[Math.floor(rand(0, a.length))];
export const side = (C) => V(-C.dir.z, 0, C.dir.x);
export const around = (c, a, r, y = 0) => V(c.x + Math.cos(a) * r, y, c.z + Math.sin(a) * r);
export const camAngle = (S, c) => Math.atan2(S.cam.position.z - c.z, S.cam.position.x - c.x);
export const angDiff = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
export const accel = (t) => t * 0.5 + t * t * 0.5;
export function lean(dir, amt, yaw = rand(0, TAU)) {
  const ax = V(dir.z, 0, -dir.x); if (ax.lengthSq() < 1e-6) ax.set(1, 0, 0);
  return new THREE.Quaternion().setFromAxisAngle(ax.normalize(), amt).multiply(new THREE.Quaternion().setFromAxisAngle(UP, yaw));
}
// Orient a shelf so its broken face (+Z) looks along `face` and that edge lifts by `amt`.
export const heave = (face, amt, twist = 0) => lean(V(-face.x, 0, -face.z), amt, Math.atan2(face.x, face.z) + twist);
export const bez = (a, c, b, t, out = V()) => { const s = 1 - t; return out.set(0, 0, 0).addScaledVector(a, s * s).addScaledVector(c, 2 * s * t).addScaledVector(b, t * t); };

// ---------- camera ----------
/** Corner points of a vertical cylinder, for framing. */
export function hull(c, r, y0, y1) { const o = []; for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; o.push(around(c, a, r, y0), around(c, a, r, y1)); } return o; }
export const body = (s, pad = 0.2, lift = 0) => hull(s.home, radOf(s) + pad, 0, s.h + pad + lift);

// Solve a camera that holds every point. yaw 0 sits behind the attacker looking down the line; +yaw swings to +X.
function solve(C, pts, yaw, pitch, fov, fill) {
  // Leave headroom for the letterbox and the zoom punch the battle adds on heavy hits.
  // On narrow screens the stage widens the lens for us, so solve against that effective aspect.
  const a = C.S.cam.aspect || 1.78, asp = C.directed && a < 1.6 ? a * (1.6 / a) ** 0.75 : Math.max(0.8, a);
  const t0 = Math.tan((fov * Math.PI) / 360) * Math.min(fill, 1.02) * 0.95, tv = t0 * 0.92, th = t0 * asp;
  const back = C.dir.clone().multiplyScalar(-Math.cos(yaw)); back.x += Math.sin(yaw); back.normalize();
  const off = back.multiplyScalar(Math.cos(pitch)).setY(Math.sin(pitch));
  const fw = off.clone().negate(), rt = fw.clone().cross(UP).normalize(), up = rt.clone().cross(fw);
  const look = V(); for (const p of pts) look.add(p); look.divideScalar(pts.length);
  let d = 10; const q = V();
  for (let it = 0; it < 4; it++) {
    d = 1.5;
    for (const p of pts) { q.subVectors(p, look); const z = q.dot(fw); d = Math.max(d, Math.abs(q.dot(rt)) / th - z, Math.abs(q.dot(up)) / tv - z); }
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const p of pts) { q.subVectors(p, look); const z = Math.max(0.1, q.dot(fw) + d), x = q.dot(rt) / z, y = q.dot(up) / z; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    look.addScaledVector(rt, ((x0 + x1) / 2) * d).addScaledVector(up, ((y0 + y1) / 2) * d);
  }
  const pos = look.clone().addScaledVector(off, d);
  const lim = C.B.arena?.camLimit || 22, rr = Math.hypot(pos.x, pos.z); // arenas keep scenery outside ~r=22
  if (lim && rr > lim * 0.97) { // stay inside the arena and widen the lens
    let s = 1; for (let i = 0; i < 20 && Math.hypot(pos.x, pos.z) > lim * 0.97; i++) { s *= 0.93; pos.copy(look).addScaledVector(off, d * s); }
    fov = Math.min(75, (Math.atan(Math.tan((fov * Math.PI) / 360) / s) * 360) / Math.PI);
  }
  pos.y = Math.max(0.45, pos.y);
  return { pos, look, fov };
}
/** Cut to a shot holding `pts`, then drift. o: yaw, pitch, fov, fill, orbit, push, rise, k. */
export function shoot(C, pts, o = {}) {
  const { yaw = 1.1, pitch = 0.12, fov = 44, fill = 0.86, orbit = 0.12, push = 0.06, rise = 0, k = 2 } = o;
  const a = solve(C, pts, yaw, pitch, fov, fill), b = solve(C, pts, yaw + orbit, pitch + rise, fov, fill * (1 + push));
  C.cam(a.pos, a.look, a.fov, o.cut ?? true, k);
  C.cam(b.pos, b.look, b.fov, false, k);
  return a;
}
/** Directly driven dolly between two framings. */
export function dolly(C, pts, from, to, dur) {
  const a = solve(C, pts, from.yaw, from.pitch ?? 0.1, from.fov ?? 48, from.fill ?? 0.88), b = solve(C, to.pts || pts, to.yaw, to.pitch ?? 0.1, to.fov ?? 48, to.fill ?? 0.88);
  const S = C.S, id = (C.dollyId = (C.dollyId || 0) + 1); C.camOn = true;
  C.cam(a.pos, a.look, a.fov);
  S.task(dur, (k) => { if (!C.camOn || C.dollyId !== id) return; const e = ease.io(k); S.camLock(a.pos.clone().lerp(b.pos, e), a.look.clone().lerp(b.look, e), lerp(a.fov, b.fov, e)); });
}
// Hero angle on the attacker.
export const shotA = (C, o = {}) => shoot(C, [...body(C.A, o.pad ?? 0.5, o.lift || 0), C.at(radOf(C.A) + 1.2, 0, C.A.cy), ...(o.pts || [])], { yaw: Math.PI - 0.85, pitch: 0.02, fov: 40, orbit: -0.1, push: 0.1, k: 3, ...o });
// Both fighters.
// Both fighters, with room for the defender's knockback.
export const shot2 = (C, o = {}) => shoot(C, [...body(C.A, 0.5), ...body(C.D, 0.7), C.at(C.dist + radOf(C.D) + 1.1, 0, C.D.cy), ...(o.pts || [])], { yaw: 1.15, pitch: 0.1, fov: 42, fill: 0.9, orbit: 0.12, ...o });
// The defender.
export const shotD = (C, o = {}) => { const s = Math.max(C.D.h, radOf(C.D) * 1.4, 1.5); return shoot(C, [...hull(C.dh, radOf(C.D) + (o.pad ?? s * 0.6), 0, Math.max(C.D.h, 1.4) + (o.lift ?? s * 0.45)), ...(o.pts || [])], { yaw: 0.95, pitch: 0.12, fov: 42, orbit: 0.12, push: 0.08, k: 3, ...o }); };

// ---------- shared beats ----------
export function surgeOn(C, pal) { if (!C.surge) return; C.S.setDim(0.65); C.S.setVig(0.45); gather(C.S, C.mid(), 36, 3.5, { pal, over: 0.3, s: 0.06 }); groundRing(C.S, C.home, 6, { pal, life: 0.6 }); }
export function surgeHit(C, pal, p = C.target()) {
  if (!C.surge) return; const S = C.S;
  S.post({ impact: 0.5, flash: 0.3, col: pal[2], blur: 0.6, ab: 0.7, shock: 1, at: p }); S.shake(1.3);
  for (let i = 0; i < 2; i++) S.after(i * 0.1, () => groundRing(S, p, 7 + i * 4, { pal, life: 0.7, w: 0.15 }));
  S.grassWave(p, 16, 1.1); S.setDim(0, 2.5);
}
export function hitPost(C, p, k = 1) { C.S.post({ ab: 0.3 * k, blur: 0.25 * k, shock: 0.4 * k, at: p }); C.S.grassWave(p, 5 * k, 0.6); }
export const dFlash = (C, col, v) => { C.dFlash = true; C.D.c.flash?.(col, v); };
export const aFlash = (C, col, v) => C.A.c.flash?.(col, v);

export async function stomp(C, h = 0.8, up = 0.22, down = 0.1) {
  await C.tw(up, (k) => { C.o.position.y = h * k; C.lunge(-0.6 * k); }, ease.out);
  await C.tw(down, (k) => { C.o.position.y = h * (1 - k); C.lunge(lerp(-0.6, 1, k)); }, ease.in);
  C.o.position.y = 0;
}
// Toss the defender if the hit landed.
export const toss = (C, dur, h, fn) => C.tw(dur, (k, t) => { if (C.landed) C.D.c.obj.position.y = Math.max(0, Math.sin(Math.PI * t)) * h; fn?.(t); }, ease.lin);

// ---------- earth ----------
export const DUST = 0xf0e2c8;
export function puff(S, p, n = 6, o = {}) { dust(S, p, n * 0.7, { c: DUST, a: 0.55, ...o, s: (o.s || 0.6) * 0.85 }); }
export function cloud(S, p, n, o = {}) {
  const { r = 0.4, s = 0.5, sp = 2, life = 0.7, c = DUST, a = 0.5, up = 0.5 } = o;
  for (let i = 0, N = cnt(n); i < N; i++) { const v = rdir(sp * rand(0.4, 1)); v.y = v.y * 0.5 + up; if (o.v) v.add(o.v); const z = s * rand(0.7, 1.3); S.P.add(SH.puff, p.clone().add(rdir(r * rand())), v, { c, s: z * 0.5, s1: z * 1.3, grow: 1, life: life * rand(0.7, 1.2), drag: 3, a, spin: rand(-1, 1) }); }
}
export function debris(S, p, n, sp = 6, o = {}) {
  const { s = 0.14, up = 5, cols = STONE, life = 1.0, kind = 'chip' } = o;
  for (let i = 0, N = cnt(n * 0.8); i < N; i++) {
    const v = rdir(sp * rand(0.4, 1)); if (o.dir) v.multiplyScalar(o.spread ?? 0.7).addScaledVector(o.dir, sp * rand(0.4, 1));
    v.y = Math.abs(v.y) * 0.5 + up * rand(0.5, 1.2);
    const q = p.clone().add(rdir((o.r || 0.2) * rand())); q.y = Math.max(0.15, q.y);
    solid(S, kind, { pos: q, vel: v, s: s * rand(0.5, 1.4), col: pick(cols), life: life * rand(0.7, 1.2), glow: o.glow || 0, delay: o.over ? rand(0, o.over) : 0, g: o.g });
  }
}
export function grit(S, p, n, sp = 6, o = {}) {
  for (let i = 0, N = cnt(n); i < N; i++) { const v = rdir(sp * rand(0.4, 1)); v.y = Math.abs(v.y) + 2; S.P.add(SH.shard, p, v, { c: pick(o.cols || STONE), s: rand(0.04, 0.08) * (o.s || 1), s1: 0.03, life: rand(0.5, 0.9), g: 18, spin: 12, I: 0, floor: 1 }); }
}
// A boulder bursting apart.
export function shatter(S, p, r, o = {}) {
  const K = Math.sqrt(r / 0.5), pal = o.pal || EP.rock;
  debris(S, p, 4 + r * 3, 4 + r * 4, { s: r * 0.3, life: 0.9 + r * 0.2, r: r * 0.5, dir: o.dir, glow: o.glow, up: 4 + r * 3, kind: r > 0.7 ? 'rock' : 'chip' });
  debris(S, p, 5 + r * 5, 6 + r * 3, { s: 0.08 + r * 0.08, r: r * 0.6, dir: o.dir });
  grit(S, p, 10 * K, 7 * K);
  cloud(S, p, 2 + r * 2.5, { s: 0.3 + r * 0.6, r: r * 0.6, sp: 2.5 * K, life: 0.55 + r * 0.3, a: 0.45 });
  if (o.star !== false) star(S, p, Math.min(2.6, 0.5 + r * 1.1), { pal, life: 0.18, glow: 0.5 });
}
// Chunky impact accent for stone: a burst, a ring and hot chips of light.
export function crack(S, p, K = 1, pal = EP.rock, dir) {
  star(S, p, Math.min(2.4, 0.95 * K), { pal, life: 0.18, glow: 0.6, n: 9 });
  sparks(S, p, 14 * K, 13 * K, { pal, s: 0.05, dir, spread: 0.9 });
}
// Heavy ground slam.
export function slam(S, p, K = 1, o = {}) {
  const pal = o.pal || EP.earth, g = V(p.x, 0, p.z);
  puff(S, g, 7 + 3 * K, { r: 0.8 * K, sp: 4.5 * K, s: 0.55 * K, life: 0.9 });
  if (o.ring !== false) groundRing(S, g, 3.2 * K, { pal, life: 0.45, glow: 0.4, w: 0.16, op: 0.55 });
  if (o.crater !== false) crater(S, g, 2.2 * K, { pal, glow: o.glow ?? 0 });
  debris(S, g.clone().setY(0.3), 5 * K, 5 * K, { s: 0.11 * K, cols: o.cols || SOIL, r: 0.6 * K });
  S.grassWave(g, 5 * K, 0.7);
}
// A stone that erupts from the ground, holds, then sinks away.
export function erupt(S, kind, p, o = {}) {
  const { s = 1, h = 3, delay = 0, rise = 0.16, hold = 0.8, sink = 0.4, quat = lean(V(1, 0, 0), 0), glow = 0 } = o;
  const sc = s.isVector3 ? s : V(s, s, s), H = h * sc.y;
  return solid(S, kind, { pos: p, s: sc, quat, col: o.col, delay, life: rise + hold + sink, ao: 1, glow, fn: (it) => {
    const t = it.t, up = ease.back(seg(t, 0, rise)), dn = ease.in(seg(t, rise + hold, rise + hold + sink));
    it.pos.set(p.x, (p.y || 0) - H * (1 - up) - H * dn, p.z);
    if (o.quake && t > rise) { it.pos.x += Math.sin(t * 70 + it.seed * 9) * 0.025 * o.quake; it.pos.y += Math.sin(t * 55 + it.seed * 5) * 0.02 * o.quake; }
    it.glow = glow * (1 - dn) * (o.glowFade ? 1 - seg(t, rise, rise + hold) * o.glowFade : 1);
  } });
}
// Ring of spires around a point, kept low on the camera side so the target stays visible.
export function spireRing(S, c, r, n, o = {}) {
  const ca = camAngle(S, c), s = o.s || 0.7;
  for (let i = 0; i < n; i++) {
    const a = ca + ((i + 0.5) / n) * TAU + rand(-0.15, 0.15), near = 1 - seg(angDiff(a, ca), 0.5, 1.5);
    if (near > 0.85 && o.gap !== false) continue;
    const out = V(Math.cos(a), 0, Math.sin(a)), q = around(c, a, r * rand(0.95, 1.15));
    const z = s * rand(0.8, 1.2) * lerp(1, 0.45, near);
    erupt(S, 'spire', q, { s: z, h: 3.3, delay: (o.delay || 0) + i * (o.stag ?? 0.03), hold: o.hold ?? 0.6, sink: 0.35, quat: lean(out, o.tilt ?? 0.4), glow: o.glow || 0, col: o.cols ? pick(o.cols) : undefined, glowFade: 0.6 });
  }
}
// Ribbon trailing a projectile that covers the path in `life` seconds.
export function trail(S, a, c, b, r, life, o = {}) {
  const e = o.ease || ease.lin, len = o.len || 0.5, hot = !!o.pal;
  return S.band('energy', { a, b, c1: c || undefined, pal: o.pal || [0xc8b090, 0xe8d8bc, 0xf8f0e0, 0xffffff], life: life * (1 + len), r0: r * 0.3, r1: r * 0.8, taper: 0.8, cap: 0.1, round: 0,
    mask: [1, 0.9, 0.1, 1.0], ext: [0, hot ? 0.8 : 0.45, 0, 0], flow: [0.6, 0.2, 0, -2], glow: hot ? o.glow ?? 0.8 : 0, order: 8,
    fn: (f) => { const h = f.t < life ? e(f.t / life) : 1 + (f.t - life) / life; f.win(clamp(h - len, 0, 1), clamp(h, 0, 1)); f.ero = (hot ? 0.1 : 0.2) + seg(f.t, life, life * 1.5) * 0.7; } });
}
// Pebbles drifting upward around a charging fighter.
export function levitate(S, c, r, dur, o = {}) {
  for (let i = 0, N = cnt(o.n || 10); i < N; i++) {
    const q = around(c, rand(0, TAU), r + rand(0.1, 1.2), 0.05), h = rand(0.5, 1.6) * (o.h || 1), s = rand(0.06, 0.15) * (o.s || 1), ax = rdir(1).normalize();
    solid(S, 'chip', { pos: q, s, col: pick(o.cols || STONE), glow: o.glow || 0, life: dur, delay: rand(0, dur * 0.3), fn: (it, k) => { it.pos.y = 0.05 + h * ease.out(k) + Math.sin(it.t * 40 + i) * 0.015; it.quat.setFromAxisAngle(ax, it.t * 3 + i); it.scale.setScalar(s * (1 - seg(k, 0.85, 1)) + 0.001); } });
  }
}

// ---------- electric ----------
export function zaps(S, p, n, len, o = {}) {
  for (let i = 0; i < n; i++) { const d = rdir(1); if (o.up) d.y = Math.abs(d.y); const b = p.clone().addScaledVector(d, len * rand(0.6, 1.2)); b.y = Math.max(0.06, b.y); bolt(S, p, b, { w: o.w || 0.04, life: rand(0.12, 0.25), levels: 3, jag: len * 0.18, pal: o.pal, delay: rand(0, o.over || 0.05), prof: (u) => 1 - u * 0.8 }); }
}
export const bodyR = (s) => Math.max(Math.min(radOf(s), 2.4), s.h * 0.5);
export function voltHit(C, p, K = 1, pal = EP.volt) {
  const S = C.S, D = C.D;
  star(S, p, 1.2 * K, { pal, life: 0.2, glow: 0.8, n: 13 });
  voltRing(S, p, 1.7 * K, { pal, life: 0.3 });
  voltRing(S, C.dh, 2.6 * K, { pal, ground: true, life: 0.45 });
  voltWeb(S, C.dh, 2.1 * K, { pal, life: 0.7, glow: 0.8 });
  sparks(S, p, 24 * K, 16 * K, { pal, g: 4, s: 0.05 });
  zaps(S, p, Math.round(5 + 2 * K), 1.8 * K, { pal, w: 0.06 * Math.sqrt(K) });
  S.light(p, pal[1], 140 * K);
  crackle(S, () => C.mid(D), bodyR(D), 0.6 + K * 0.3, { pal, rate: 14, w: 0.04 });
}
export async function shockHold(C, dur, pal = EP.volt, shake = 0.15) {
  await C.tw(dur, (k, t) => { if (C.landed) { const on = Math.floor(t * dur * 16) % 2; dFlash(C, pal[1], on ? 0.5 : 0.08); C.D.c.wobble = 0.8; } if (shake) C.S.shake(shake); }, ease.lin);
  if (C.landed) dFlash(C, pal[1], 0);
}
