import * as THREE from 'three';
import { V, UP, TAU, cnt, seg, rdir, ease, clamp, lerp, rand, SH, PAL } from '../../stage.js';
import { snd, faceCam, ring, groundRing, flare, glowAt, sparks, glints, dust, gather, streak, pillar } from '../../kit.js';
import { props, sprites, strands, card, band, orient, SP, NC } from './core.js';

export { V, UP, TAU, cnt, seg, rdir, ease, clamp, lerp, rand, SH, PAL, SP, NC, orient, snd };

// deep, body, light, core
export const NP = {
  grass: [0x0c6a48, 0x34c048, 0xb4f04a, 0xf6ffd8],
  vine: [0x0e5a44, 0x3aa83c, 0xa6dc48, 0xf0ffc0],
  life: [0x0a8a5a, 0x48e070, 0xc8ff70, 0xfbffe0],
  mega: [0x087a78, 0x2ee08a, 0xd8ff60, 0xffffe0],
  flare: [0x3aa860, 0xa8f060, 0xfff0a0, 0xffffff],
  sleep: [0x3a2aa8, 0x7a6cf0, 0xb8c8ff, 0xffffff],
  stun: [0xb86a08, 0xffc81c, 0xfff070, 0xffffe8],
  bug: [0x5a7a10, 0xa8c820, 0xe4f060, 0xfcffe0],
  silk: [0x8a98c0, 0xd8e0f4, 0xf0f4ff, 0xffffff],
  leech: [0x7a0c3a, 0xe8285a, 0xff8a90, 0xffe8e0],
  venom: [0x4a1488, 0xa040e0, 0xe090ff, 0xfbe8ff],
  acid: [0x5a1a90, 0x9ad81c, 0xe0ff50, 0xfbffd8],
  sludge: [0x2a0a48, 0x6a249e, 0xb868e0, 0xf4d8ff],
};
export const LEAVES = [[0x2a9a40, 0x8edc40], [0x3aae48, 0xb8ec50], [0x1e8a50, 0x60cc58]];
export const PETALS = [[0xff5a8a, 0xffd0dc], [0xffa030, 0xfff0a0], [0xf4f0ff, 0xffffff], [0xc070f0, 0xf0d0ff]];

export const Q = () => new THREE.Quaternion();
export const bez = (a, b, c, d, t, out = V()) => { const s = 1 - t; return out.set(0, 0, 0).addScaledVector(a, s * s * s).addScaledVector(b, 3 * s * s * t).addScaledVector(c, 3 * s * t * t).addScaledVector(d, t * t * t); };
export const qbez = (a, c, b, t, out = V()) => { const s = 1 - t; return out.set(0, 0, 0).addScaledVector(a, s * s).addScaledVector(c, 2 * s * t).addScaledVector(b, t * t); };
// in-out envelope over [0,1]
export const env = (k, i = 0.15, o = 0.3) => Math.min(seg(k, 0, i), 1 - seg(k, 1 - o, 1));
export const outBack = (k) => (k <= 0 ? 0 : ease.back(Math.min(1, k)));

// Size measures for one fighter.
export function body(s) {
  const h = clamp(s.h || 1.6, 0.8, 4.2), r = clamp(s.r || 0.8, 0.6, 2.6);
  return { h, r, cy: s.cy ?? h * 0.5, k: clamp(Math.max(h, r * 1.6) / 1.8, 0.75, 1.8), top: h };
}
// Attach sizing to the context.
export function prep(C) { C.a = body(C.A); C.d = body(C.D); C.G = C.surge; C.flip = C.dir.z < 0 ? 1 : -1; return C; }
export const camRight = (S) => V(1, 0, 0).applyQuaternion(S.cam.quaternion);
export const camUp = (S) => V(0, 1, 0).applyQuaternion(S.cam.quaternion);
export const toCam = (S, p, out = V()) => out.subVectors(S.cam.position, p).normalize();

// ---------- camera ----------
// Two-shot with headroom `top` (world height that must stay in frame).
export function wide(C, top, o = {}) {
  const { fov = 46, bias = 0.5, back = 0.3, h = 0.3, pad = 1, drift = 1.5 } = o;
  const asp = C.S.cam.aspect || 1.78, tv = Math.tan((fov * Math.PI) / 360);
  const span = C.dist + C.a.r + C.d.r + 3.5 + (o.extra || 0);
  const H = Math.max(top, C.big) + 0.8;
  const d = Math.max((span * 0.5) / (tv * Math.max(asp, 1.6) * 0.95), (H * 0.5) / (tv * 0.85)) * pad;
  const look = C.at(C.dist * bias, 0, H * 0.45);
  const p = look.clone().addScaledVector(C.dir, -d * back).add(V(d * Math.sqrt(1 - back * back), 0, 0)).setY(Math.max(0.6, H * h));
  C.cam(p, look, fov);
  C.cam(p.clone().addScaledVector(C.dir, drift).lerp(look, 0.05), look, fov, false, 2);
  return { p, look };
}
// Two-shot: the director's own framing, or a fitted one when the fighters differ a lot in size.
export function two(C, o = {}) {
  const lo = Math.min(C.a.k, C.d.k), hi = Math.max(C.a.k, C.d.k);
  if (hi > 1.35 || hi - lo > 0.5 || o.top) return wide(C, o.top || C.big + 1.2, { bias: 0.5, back: 0.3, extra: 1 + (hi > 1.35 ? 2 : 0) });
  return C.camTwo(o);
}
// Close shot on one fighter with room for an effect of radius `R`.
export function close(C, s, R, o = {}) {
  const { fov = 42, ang = 0.8, h = 0, lift = 0, lead = 0 } = o, b = body(s);
  if (s === C.D && C.a.k > b.k + 0.3 && lead > 0) R += (C.a.k - b.k) * 1.2;
  const tv = Math.tan((fov * Math.PI) / 360), d = (Math.max(R, b.h * 0.75) / tv) * 1.15 + b.r * 0.5;
  const fw = s === C.A ? 1 : -1;
  const look = s.home.clone().setY(Math.max(b.cy, R * 0.55) + lift).addScaledVector(C.dir, fw * lead);
  const p = s.home.clone().addScaledVector(C.dir, fw * Math.cos(ang) * d).add(V(Math.sin(ang) * d, 0, 0)).setY(Math.max(0.5, b.cy + h));
  C.cam(p, look, fov);
  C.cam(p.clone().lerp(look, 0.07), look, fov, false, 2.5);
}

// ---------- beats ----------
export function surgeOn(C, pal) {
  if (!C.G) return; const S = C.S;
  S.setDim(0.65); S.setVig(0.45);
  gather(S, C.mid(), 36, 3 + C.a.r, { pal, over: 0.3, s: 0.06 });
  groundRing(S, C.home, 6, { pal, life: 0.6 });
}
export function surgeHit(C, pal, p = C.target()) {
  if (!C.G) return; const S = C.S;
  S.post({ impact: 0.5, flash: 0.3, col: pal[2], blur: 0.7, ab: 0.8, shock: 1, at: p }); S.shake(1.2);
  for (let i = 0; i < 2; i++) S.after(i * 0.09, () => { groundRing(S, p, 7 + i * 4, { pal, life: 0.7, w: 0.16 }); ring(S, p, 4.5 + i * 2, { pal, face: 'cam', life: 0.5, w: 0.2 }); });
  S.grassWave(p, 16, 1.1);
  sparks(S, p, 40, 22, { pal, s: 0.07, l: 1.4 });
}
export function hitPost(C, p, k = 1) { C.S.post({ ab: 0.3 * k, blur: 0.25 * k, shock: 0.4 * k, at: p }); C.S.grassWave(p, 5 * k, 0.6); }
export function flashA(C, col, v, d = 0.5) { C.S.task(d, (k) => C.A.c.flash?.(col, Math.sin(k * Math.PI) * v), () => C.A.c.flash?.()); }
export function flashD(C, col, v, d = 0.5) { C.dFlash = true; C.S.task(d, (k) => C.D.c.flash?.(col, Math.sin(k * Math.PI) * v), () => C.D.c.flash?.()); }

export async function dash(C, spot, { w = 0.22, d = 0.24, hop = 0.5, pal } = {}) {
  const S = C.S; C.shot('chase');
  await C.windup(w, 0.5);
  dust(S, C.o.position, 5, { r: 0.5, sp: 3, dir: C.dir.clone().negate() });
  snd('whoosh'); C.play('attack', d + 0.4); C.A.c.move = 1;
  const a = C.mid(), b = spot.clone().setY(C.a.cy + (spot.y || 0));
  for (let i = 0; i < 3; i++) { const o = V(rand(-0.6, 0.6), rand(-0.4, 0.5), 0); streak(S, a.clone().add(o), b.clone().add(o), { c1: a.clone().lerp(b, 0.5).add(o).add(V(0, hop * 2, 0)), pal, r: 0.08 * C.K, life: d + 0.25, len: 0.7, ease: ease.in, glow: 0.6 }); }
  await C.moveTo(spot, d, { hop, e: ease.in, l1: 1.4 });
  C.A.c.move = 0;
}

// ---------- shared dressing ----------
// Tumbling 3D leaves or petals thrown from a point.
export function scatter(S, p, n, o = {}) {
  const { geo = 'leaf', style = geo === 'petal' ? 'petal' : 'leaf', cols = geo === 'petal' ? PETALS : LEAVES, sp = 5, s = 0.35, life = 1.6, up = 2, r = 0.3, glow = 0.15, drag = 3, fall = 1.1 } = o;
  const N = cnt(n), items = [];
  for (let i = 0; i < N; i++) {
    const v = rdir(sp * rand(0.4, 1)); v.y += up * rand(0.3, 1.2); if (o.dir) v.addScaledVector(o.dir, sp * 0.8);
    items.push({ p: p.clone().add(rdir(r * rand())), v, ax: rdir(), q: Q().setFromEuler(new THREE.Euler(rand(6), rand(6), rand(6))), w: rand(4, 10), s: s * rand(0.7, 1.3), c: cols[i % cols.length], ph: rand(6), L: life * rand(0.7, 1), d: rand(0, o.over || 0) });
  }
  const dq = Q();
  return props(S, geo, style, N, { life: life + (o.over || 0), fn: (P, t, k, dt) => {
    for (const it of items) {
      const u = (t - it.d) / it.L; if (u < 0 || u >= 1) continue;
      it.v.multiplyScalar(Math.exp(-drag * dt)); it.v.y -= fall * 3 * dt;
      it.p.addScaledVector(it.v, dt); it.p.x += Math.sin(t * 4 + it.ph) * 0.8 * dt; it.p.z += Math.cos(t * 3.3 + it.ph) * 0.8 * dt;
      if (it.p.y < 0.06) { it.p.y = 0.06; it.v.set(0, 0, 0); } else it.q.multiply(dq.setFromAxisAngle(it.ax, it.w * dt));
      P.put(it.p, it.q, it.s * Math.min(1, u * 10) * (1 - seg(u, 0.75, 1)), it.c[0], it.c[1], glow, 0, it.ph, Math.sin(t * 9 + it.ph) * 0.2);
    }
  } });
}

// A one-shot burst of simulated sprites.
export function burst(S, n, life, fn, o = {}) {
  const N = cnt(n);
  return sprites(S, N, { life, top: o.top, order: o.order, init: (B) => { for (let i = 0; i < N; i++) fn(B, i, N); } });
}
export function goo(S, p, n, sp, pal, o = {}) {
  const { up = 3, s = 0.07, g = 15, life = 1.1 } = o;
  return burst(S, n, life * 1.3, (B, i) => {
    const v = rdir(sp * rand(0.35, 1)); if (o.dir) v.multiplyScalar(0.7).addScaledVector(o.dir, sp * rand(0.4, 1)); v.y += up * rand(0.4, 1.3);
    B.add(SP.drop, o.jit ? p.clone().add(rdir(o.jit)) : p, v, { c: pal[1 + (i % 3 === 0 ? 1 : 0)], s: s * rand(0.6, 1.4) * (i % 7 === 0 ? 1.7 : 1), life: life * rand(0.7, 1.3), g, drag: 0.5, floor: true, str: 0.02, I: 0.5, att: 0.05 });
  });
}
export function fumes(S, p, n, col, o = {}) {
  const { r = 0.8, s = 0.6, life = 1.2, a = 0.45, rise = 1.2, sp = 1, over = 0.3, I = 0.3 } = o;
  return burst(S, n, life + over, (B) => {
    const q = p.clone().add(V(rand(-r, r), rand(-0.3, 0.5) * r, rand(-r, r))); q.y = Math.max(s * 0.5, q.y);
    B.add(SP.cloud, q, V(rand(-sp, sp), rise * rand(0.6, 1.4), rand(-sp, sp)), { c: col, s: s * 0.6, s1: s * rand(1.2, 1.8), life: life * rand(0.7, 1), a, I, drag: 1.5, delay: rand(0, over), att: 0.2, fade: 0.5 });
  }, { order: 18 });
}
export function motes(S, p, n, pal, o = {}) {
  const { r = 1, sp = 2, s = 0.14, life = 1, up = 0.8, over = 0.2, sh = SP.mote } = o;
  return burst(S, n, life + over, (B, i) => B.add(sh, p.clone().add(rdir(r * Math.sqrt(rand()))), rdir(sp * rand(0.3, 1)).add(V(0, up, 0)), { c: pal[1 + (i % 2)], s: s * rand(0.6, 1.4), s1: s * 0.3, life: life * rand(0.6, 1), drag: 2.5, wob: 3, delay: rand(0, over), I: o.I ?? 1.2 }));
}

// Rising helix ribbons.
export function helix(S, p, r, h, dur, pal, o = {}) {
  const n = o.n || 3;
  for (let i = 0; i < n; i++) {
    const ph = (i / n) * TAU;
    band(S, o.kind || 'life', { face: false, a: V(p.x, p.y + 0.05, p.z), b: V(p.x, p.y + h, p.z), pal, life: dur, r: o.w || 0.18, taper: 0.5, cap: 0.35, round: 0, hel: [r, o.r1 ?? r * 0.8, o.turns || 1.1, ph], glow: o.glow ?? 0.9,
      fn: (f, k) => { f.u.uHel.value.w = ph + f.t * (o.spin || 7); f.win(ease.in(seg(k, 0.5, 1)), ease.out(seg(k, 0, 0.45))); f.ero = seg(k, 0.6, 1) * 0.8; } });
  }
}

export function decal(S, kind, p, r, pal, o = {}) {
  const rot = rand(0, TAU), life = o.life || 3;
  return card(S, kind, { pal, life, glow: o.glow ?? 0.5, x: o.x ?? 1, fn: (f, k) => {
    f.mesh.position.set(p.x, 0.09, p.z); f.mesh.rotation.set(-Math.PI / 2, 0, rot);
    const g = ease.out(seg(f.t, 0, o.grow || 0.3));
    f.mesh.scale.setScalar(r * (kind === NC.web || kind === NC.bloom ? 1 : 0.3 + 0.7 * g)); f.kk.y = g;
    if (kind === NC.web || kind === NC.bloom) f.e.y = 1 - seg(k, 0.65, 1); else { f.e.x = seg(k, 0.6, 1); f.e.w = (o.glow ?? 0.5) * (1 - seg(k, 0.2, 0.8)); }
  } });
}
export function rays(S, p, r, pal, o = {}) {
  return card(S, NC.rays, { pal, life: o.life || 0.8, glow: o.glow ?? 1, order: 8, fn: (f, k) => { f.mesh.position.copy(typeof p === 'function' ? p() : p); faceCam(S, f.mesh); f.mesh.scale.setScalar(r * (0.6 + 0.4 * ease.out(k))); f.e.y = env(k, 0.15, 0.6); } });
}

// Jagged arcs between points. pairs: () => [a, b]
export function zaps(S, n, dur, pal, pick, o = {}) {
  const ends = Array.from({ length: n }, () => ({ a: V(), b: V(), off: Array.from({ length: 9 }, () => V()), next: 0, on: false }));
  const amp = o.amp ?? 0.25, w = o.w ?? 0.035;
  return strands(S, 'light', n, { segs: 8, pal, life: dur, glow: 1.2, order: 27, depthTest: o.depthTest ?? false, fn: (B, t, k) => {
    ends.forEach((e, i) => {
      if (t >= e.next) { const [a, b] = pick(i); e.a.copy(a); e.b.copy(b); e.next = t + rand(0.05, 0.1); e.on = rand() < (o.duty ?? 0.75); const L = a.distanceTo(b); e.off.forEach((v, j) => v.copy(rdir(amp * L * 0.5 * Math.sin((Math.PI * j) / 8)))); }
      if (!e.on || k > 0.97) return B.hide(i);
      B.set(i, (u, out, j) => { out.lerpVectors(e.a, e.b, u).add(e.off[j]); return w * (0.3 + 0.7 * Math.sin(Math.PI * u)); });
    });
  } });
}

// Flowers that spring up and open around a point.
export function flowers(S, p, n, r, o = {}) {
  const { s = 0.4, life = 2.2, over = 0.3, cols = PETALS, inner = 0.5, glow = 0.25 } = o;
  const N = Math.max(1, Math.round(n)), F = [];
  for (let i = 0; i < N; i++) {
    // keep the camera side low so the fighter stays visible
    const a = (i / N) * TAU + rand(-0.3, 0.3), d = lerp(r * inner, r, rand()), near = clamp(Math.cos(a), 0, 1), sc = s * rand(0.8, 1.2) * (1 - near * 0.45);
    F.push({ p: V(p.x + Math.cos(a) * d, 0, p.z + Math.sin(a) * d), h: sc * rand(0.7, 1.3), d: rand(0, over), c: cols[i % cols.length], s: sc, rot: rand(6), tilt: V(Math.cos(a) * 0.4 + 0.3, 1, Math.sin(a) * 0.4).normalize() });
  }
  const q = Q(), base = Q(), dir = V(), top = V(), nrm = V();
  const st = (f, t) => { const g = outBack(seg(t, f.d, f.d + 0.35)), out = 1 - ease.in(seg(t, life - 0.4, life)); return [g * out, ease.out(seg(t, f.d + 0.1, f.d + 0.55))]; };
  const head = (f, g, t) => top.copy(f.p).add(V(Math.sin(t * 3 + f.rot) * 0.05 * g, f.h * g, 0));
  strands(S, 'vine', N, { segs: 4, sides: 5, pal: NP.vine, life, fn: (B, t) => F.forEach((f, i) => { const [g] = st(f, t); head(f, g, t); B.set(i, (u, out) => { out.lerpVectors(f.p, top, u); return 0.07 * f.s * Math.min(1, g); }); }) });
  props(S, 'leaf', 'leaf', N * 2, { life, fn: (P, t) => F.forEach((f) => { const [g] = st(f, t); for (let j = 0; j < 2; j++) { const a = f.rot + j * 2.6; orient(q, dir.set(Math.cos(a), 0.7, Math.sin(a)), UP); P.put(f.p, q, f.s * 1.1 * g, LEAVES[j][0], LEAVES[j][1]); } }) });
  props(S, 'petal', 'petal', N * 5, { life, fn: (P, t) => F.forEach((f) => {
    const [g, op] = st(f, t); if (g <= 0.01) return; head(f, g, t); orient(base, f.tilt, V(1, 0, 0));
    for (let j = 0; j < 5; j++) { const a = f.rot + (j / 5) * TAU, sp = lerp(0.2, 1, op); dir.set(Math.cos(a) * sp, lerp(1.5, 0.25, op), Math.sin(a) * sp).applyQuaternion(base); orient(q, dir, nrm.copy(f.tilt)); P.put(top, q, f.s * g, f.c[0], f.c[1], glow); }
  }) });
  props(S, 'ball', 'chitin', N, { life, fn: (P, t) => F.forEach((f) => { const [g] = st(f, t); P.put(head(f, g, t), base.identity(), f.s * 0.4 * g, 0xffb020, 0xffe060, glow + 0.2); }) });
}

// Healing flourish on the attacker.
export function heal(C, pal = NP.life, K = 1) {
  const S = C.S, A = C.a, p = C.home.clone(), c = p.clone().setY(A.cy);
  snd('heal');
  helix(S, p, A.r + 0.25, A.h + 0.6 * K, 0.8, pal, { n: K > 1.2 ? 4 : 2, w: 0.14 * K });
  groundRing(S, p, (A.r + 1.4) * K, { pal, life: 0.6 });
  glowAt(S, p, (A.r + 2) * K, { pal, ground: true, life: 0.8, glow: 0.5 });
  glints(S, c, 10 * K, A.r + 0.5, { pal, over: 0.5, rise: 1.2 });
  burst(S, 5 * K, 1.2, (B, i, N) => { const a = (i / N) * TAU; B.add(SP.plus, V(p.x + Math.cos(a) * (A.r + 0.2), A.cy * rand(0.6, 1.4), p.z + Math.sin(a) * (A.r + 0.2)), V(0, 1.6, 0), { c: pal[1], s: 0.17 * Math.sqrt(A.k * K), life: 0.75, drag: 1, delay: (i / N) * 0.4, pop: true, att: 0.25, I: 0.8 }); }, { top: true });
  if (K > 1.2) pillar(S, p, A.r + 0.4, A.h + 4, { pal, life: 0.9, glow: 0.6 });
  flashA(C, pal[1], 0.3, 0.6);
  flare(S, c, 0.9 * Math.sqrt(K), { pal, life: 0.3, glow: 0.6 });
}
