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
export const side = (C) => V(-C.dir.z, 0, C.dir.x); // perpendicular to the attack
export const around = (c, a, r, y = 0) => V(c.x + Math.cos(a) * r, y, c.z + Math.sin(a) * r);
export const camAngle = (S, c) => Math.atan2(S.cam.position.z - c.z, S.cam.position.x - c.x);
export const angDiff = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
export function lean(dir, amt, yaw = rand(0, TAU)) {
  const ax = V(dir.z, 0, -dir.x); if (ax.lengthSq() < 1e-6) ax.set(1, 0, 0);
  return new THREE.Quaternion().setFromAxisAngle(ax.normalize(), amt).multiply(new THREE.Quaternion().setFromAxisAngle(UP, yaw));
}
export const bez = (a, c, b, t, out = V()) => { const s = 1 - t; return out.set(0, 0, 0).addScaledVector(a, s * s).addScaledVector(c, 2 * s * t).addScaledVector(b, t * t); };

// ---------- camera ----------
// Custom framing around a subject. ang 0 looks from the attacker's side of `at`, swinging toward +X.
export function frame(C, at, size, o = {}) {
  const { ang = 1.0, h = 0.3, fov = 44, push = 0.08, orbit = 0, k = 2.5, from = -1 } = o;
  const d = size / (2 * Math.tan((fov * Math.PI) / 360));
  const place = (a, dd) => { const p = at.clone().addScaledVector(C.dir, from * Math.cos(a) * dd); p.x += Math.sin(a) * dd; p.y = Math.max(0.5, at.y + h * dd * 0.3); return p; };
  const p = place(ang, d); C.cam(p, at, fov, o.cut ?? true, k);
  C.cam(place(ang + orbit, d * (1 - push)), at, fov, false, k);
  return p;
}
// Two-shot with headroom `top` meters.
export function twoShot(C, o = {}) {
  const { top = 3, bias = 0.5, ang = 1.2, h = 0.15, fov = 46, pad = 1 } = o;
  const span = C.dist + radOf(C.A) + radOf(C.D) + 2.5, tv = Math.tan((fov * Math.PI) / 360);
  const size = Math.max(top * 1.35, (span / 1.7) * 1.05, C.big * 2.2) * pad;
  return frame(C, C.at(C.dist * bias, 0, Math.max(C.big * 0.55, top * 0.42)), size, { ang, h, fov, push: o.push ?? 0.06, orbit: o.orbit ?? 0.12, k: 2 });
}

// ---------- shared beats ----------
export function surgeOn(C, pal) { if (!C.surge) return; C.S.setDim(0.65); C.S.setVig(0.45); gather(C.S, C.mid(), 36, 3.5, { pal, over: 0.3, s: 0.06 }); groundRing(C.S, C.home, 6, { pal, life: 0.6 }); }
export function surgeHit(C, pal, p = C.target()) {
  if (!C.surge) return; const S = C.S;
  S.post({ impact: 0.5, flash: 0.3, col: pal[2], blur: 0.6, ab: 0.7, shock: 1, at: p }); S.shake(1.3);
  for (let i = 0; i < 2; i++) S.after(i * 0.1, () => groundRing(S, p, 7 + i * 4, { pal, life: 0.7, w: 0.18 }));
  S.grassWave(p, 16, 1.1); S.setDim(0, 2.5);
}
export function hitPost(C, p, k = 1) { C.S.post({ ab: 0.3 * k, blur: 0.25 * k, shock: 0.4 * k, at: p }); C.S.grassWave(p, 5 * k, 0.6); }
export const dFlash = (C, col, v) => { C.dFlash = true; C.D.c.flash?.(col, v); };
export const aFlash = (C, col, v) => C.A.c.flash?.(col, v);

// A hop that lands with weight.
export async function stomp(C, h = 0.8, up = 0.22, down = 0.1) {
  await C.tw(up, (k) => { C.o.position.y = h * k; C.lunge(-0.6 * k); }, ease.out);
  await C.tw(down, (k) => { C.o.position.y = h * (1 - k); C.lunge(lerp(-0.6, 1, k)); }, ease.in);
  C.o.position.y = 0;
}

// ---------- earth ----------
export const DUST = 0xeedcc0;
export function puff(S, p, n = 6, o = {}) { dust(S, p, n * 0.7, { c: DUST, a: 0.55, ...o, s: (o.s || 0.6) * 0.85 }); }
export function cloud(S, p, n, o = {}) {
  const { r = 0.4, s = 0.5, sp = 2, life = 0.7, c = DUST, a = 0.55, up = 0.5 } = o;
  for (let i = 0, N = cnt(n); i < N; i++) { const v = rdir(sp * rand(0.4, 1)); v.y = v.y * 0.5 + up; if (o.v) v.add(o.v); const z = s * rand(0.7, 1.3); S.P.add(SH.puff, p.clone().add(rdir(r * rand())), v, { c, s: z * 0.5, s1: z * 1.3, grow: 1, life: life * rand(0.7, 1.2), drag: 3, a, spin: rand(-1, 1) }); }
}
export function debris(S, p, n, sp = 6, o = {}) {
  const { s = 0.14, up = 5, cols = STONE, life = 1.1, kind = 'chip' } = o;
  for (let i = 0, N = cnt(n * 0.75); i < N; i++) {
    const v = rdir(sp * rand(0.4, 1)); if (o.dir) v.multiplyScalar(o.spread ?? 0.7).addScaledVector(o.dir, sp * rand(0.4, 1));
    v.y = Math.abs(v.y) * 0.5 + up * rand(0.5, 1.2);
    const q = p.clone().add(rdir((o.r || 0.2) * rand())); q.y = Math.max(0.15, q.y);
    solid(S, kind, { pos: q, vel: v, s: s * rand(0.5, 1.4), col: pick(cols), life: life * rand(0.7, 1.2), glow: o.glow || 0, delay: o.over ? rand(0, o.over) : 0, g: o.g });
  }
}
export function grit(S, p, n, sp = 6, o = {}) {
  for (let i = 0, N = cnt(n); i < N; i++) { const v = rdir(sp * rand(0.4, 1)); v.y = Math.abs(v.y) + 2; S.P.add(SH.shard, p, v, { c: pick(o.cols || STONE), s: rand(0.04, 0.09) * (o.s || 1), s1: 0.04, life: rand(0.5, 0.9), g: 18, spin: 12, I: 0, floor: 1 }); }
}
// A boulder bursting apart.
export function shatter(S, p, r, o = {}) {
  const K = Math.sqrt(r / 0.5), pal = o.pal || EP.rock;
  debris(S, p, 5 + r * 5, 4 + r * 5, { s: r * 0.3, life: 0.9, r: r * 0.5, dir: o.dir, glow: o.glow, up: 4 + r * 3, kind: r > 0.9 ? 'rock' : 'chip' });
  if (r > 0.9) debris(S, p, 10, 9, { s: 0.18, r: r * 0.6 });
  grit(S, p, 10 * K, 7 * K);
  cloud(S, p, 2 + r * 3, { s: 0.3 + r * 0.6, r: r * 0.6, sp: 2.5 * K, life: 0.6 + r * 0.3 });
  if (o.star !== false) star(S, p, 0.6 + r * 1.3, { pal, life: 0.2, glow: 0.6 });
}
// Heavy ground slam.
export function slam(S, p, K = 1, o = {}) {
  const pal = o.pal || EP.earth, g = V(p.x, 0, p.z);
  puff(S, g, 8 + 4 * K, { r: 0.8 * K, sp: 4.5 * K, s: 0.6 * K, life: 1 });
  groundRing(S, g, 3.2 * K, { pal, life: 0.5, glow: 0.5 });
  if (o.crater !== false) crater(S, g, 2.2 * K, { pal, glow: o.glow ?? 0.5 });
  debris(S, g.clone().setY(0.3), 6 * K, 5 * K, { s: 0.13 * K, cols: o.cols || SOIL, r: 0.6 * K });
  S.grassWave(g, 5 * K, 0.7);
}
// A stone that erupts from (or drops onto) the ground, holds, then sinks away.
export function erupt(S, kind, p, o = {}) {
  const { s = 1, h = 3, delay = 0, rise = 0.16, hold = 0.8, sink = 0.4, quat = lean(V(1, 0, 0), 0), glow = 0 } = o;
  const sc = s.isVector3 ? s : V(s, s, s), H = h * sc.y;
  return solid(S, kind, { pos: p, s: sc, quat, col: o.col, delay, life: rise + hold + sink, ao: 1, glow, fn: (it) => {
    const t = it.t, up = ease.back(seg(t, 0, rise)), dn = ease.in(seg(t, rise + hold, rise + hold + sink));
    it.pos.set(p.x, (p.y || 0) - H * (1 - up) - H * dn, p.z);
    if (o.quake && t > rise) it.pos.x += Math.sin(t * 70 + it.seed * 9) * 0.03 * o.quake;
    it.glow = glow * (1 - dn) * (o.glowFade ? 1 - seg(t, rise, rise + hold) * o.glowFade : 1);
    o.fn?.(it, t);
  }, end: o.end });
}
// Ring of spires around a point, leaving the camera side low so the target stays visible.
export function spireRing(S, c, r, n, o = {}) {
  const ca = camAngle(S, c), s = o.s || 0.7;
  for (let i = 0; i < n; i++) {
    const a = ca + ((i + 0.5) / n) * TAU + rand(-0.15, 0.15), near = 1 - seg(angDiff(a, ca), 0.5, 1.5);
    const out = V(Math.cos(a), 0, Math.sin(a)), q = around(c, a, r * rand(0.95, 1.15));
    const z = s * rand(0.8, 1.2) * lerp(1, 0.4, near);
    erupt(S, 'spire', q, { s: z, h: 3.3, delay: (o.delay || 0) + i * (o.stag ?? 0.03), hold: o.hold ?? 0.6, sink: 0.35, quat: lean(out, o.tilt ?? 0.45), glow: o.glow || 0, col: o.cols ? pick(o.cols) : undefined, glowFade: 0.6 });
  }
}
// Dust trail ribbon behind a projectile.
export function trail(S, a, c, b, r, life, o = {}) {
  const e = o.ease || ease.lin, len = 0.5, hot = !!o.pal;
  return S.band('energy', { a, b, c1: c || undefined, pal: o.pal || [0xc8b090, 0xe8d8bc, 0xf8f0e0, 0xffffff], life: life * (1 + len), r0: r * 0.3, r1: r * 0.8, taper: 0.8, cap: 0.1, round: 0,
    mask: [1, 0.9, 0.1, 1.1], ext: [0, hot ? 0.8 : 0.4, 0, 0], flow: [0.6, 0.2, 0, -2], glow: hot ? o.glow ?? 0.8 : 0, order: 8,
    fn: (f) => { const h = f.t < life ? e(f.t / life) : 1 + ((f.t - life) / life); f.win(clamp(h - len, 0, 1), clamp(h, 0, 1)); f.ero = (hot ? 0.1 : 0.25) + seg(f.t, life, life * 1.5) * 0.7; } });
}

// ---------- electric ----------
export function zaps(S, p, n, len, o = {}) {
  for (let i = 0; i < n; i++) { const d = rdir(1); if (o.up) d.y = Math.abs(d.y); const b = p.clone().addScaledVector(d, len * rand(0.6, 1.2)); b.y = Math.max(0.06, b.y); bolt(S, p, b, { w: o.w || 0.04, life: rand(0.12, 0.25), levels: 3, jag: len * 0.18, pal: o.pal, delay: rand(0, o.over || 0.05), prof: (u) => 1 - u * 0.8 }); }
}
export function voltHit(C, p, K = 1, pal = EP.volt) {
  const S = C.S, D = C.D;
  star(S, p, 1.3 * K, { pal, life: 0.22, glow: 0.9, n: 13 });
  voltRing(S, p, 2.2 * K, { pal });
  voltRing(S, C.dh, 3 * K, { pal, ground: true, life: 0.5 });
  voltWeb(S, C.dh, 2.4 * K, { pal, life: 0.8 });
  sparks(S, p, 26 * K, 16 * K, { pal, g: 4, s: 0.05 });
  zaps(S, p, Math.round(5 + 2 * K), 1.8 * K, { pal, w: 0.05 * Math.sqrt(K) });
  S.light(p, pal[1], 140 * K);
  crackle(S, () => C.mid(D), Math.max(radOf(D), D.h * 0.5), 0.6 + K * 0.3, { pal, rate: 16, w: 0.035 });
}
// Flicker the defender while current runs through it.
export async function shockHold(C, dur, pal = EP.volt, shake = 0.15) {
  await C.tw(dur, (k, t) => { const on = Math.floor(t * dur * 18) % 2; dFlash(C, pal[1], on ? 0.55 : 0.1); C.D.c.wobble = 0.8; if (shake) C.S.shake(shake); }, ease.lin);
  dFlash(C, pal[1], 0);
}

