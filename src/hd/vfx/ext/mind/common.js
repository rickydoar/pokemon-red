import { V, TAU, cnt, seg, rdir, ease, clamp, lerp, rand } from '../../stage.js';
import { snd, groundRing, sparks, gather, chevrons } from '../../kit.js';
import { MP, camRight, camUp } from './core.js';
import { G, spr } from './sprites.js';
import { R, ribbon, bez, line, helix, PROF } from './ribbons.js';

// Size of a fighter in meters, and a scale factor around 1 for a Squirtle-sized one.
export const sizeOf = (s) => clamp(Math.max(s.h, Math.min(s.r, 3) * 1.25), 0.9, 4.5);
export const scaleOf = (s) => clamp(sizeOf(s) / 1.8, 0.7, 2.1);
export const radOf = (s) => clamp(Math.max(s.r, s.h * 0.42), 0.6, 3.2);

export const flash = (s, c, v) => s.c.flash?.(c, v);
export function expr(C, s, e) {
  if (!s.c || !('expression' in s.c)) return;
  (C._expr ||= new Set()).add(s); try { s.c.expression = e; } catch (err) { /* optional */ }
}
export function unexpr(C) { if (C._expr) for (const s of C._expr) { try { s.c.expression = null; } catch (err) { /* optional */ } } }

// ---------- cameras (kept on the +X side like the director) ----------
const tanH = (fov) => Math.tan((fov * Math.PI) / 360);
// Frame one fighter. `room` is the framed height in subject sizes; `up` raises the aim; `ang` swings from the front to the side.
export function frame(C, s, o = {}) {
  const { room = 2.1, up = 0, ang = 0.8, h = 0, fov = 40, lead = 0, push = 0.08, cut = true, min = 0, roll = 0 } = o;
  const sz = sizeOf(s), H = Math.max(min, sz * room), d = H / (2 * tanH(fov)) + Math.min(s.r, 3) * 0.5;
  const fwd = s === C.A ? C.dir : C.dir.clone().negate();
  const look = s.home.clone().setY(Math.max(s.cy, H * 0.36) + up).addScaledVector(fwd, lead);
  const pos = look.clone().add(V(fwd.x * Math.cos(ang) + Math.sin(ang), 0, fwd.z * Math.cos(ang)).multiplyScalar(d));
  pos.y = Math.max(0.5, look.y + h - sz * 0.1);
  C.cam(pos, look, fov, cut, o.k || 5); C.B.roll = roll;
  if (push) C.cam(pos.clone().lerp(look, push), look, fov, false, 2.5);
  return { pos, look };
}
// Two-shot holding both fighters, with `top` meters of headroom.
export function two(C, o = {}) {
  const { top = 0, ang = 0.35, h = 0, fov = 44, bias = 0.5, pad = 1, drift = 1.2, cut = true, roll = 0 } = o;
  const big = Math.max(sizeOf(C.A), sizeOf(C.D));
  const span = (C.dist + Math.min(C.A.r, 3) + Math.min(C.D.r, 3) + 2.2) * pad, H = (big + top + 1.2) * pad;
  const asp = Math.max(1.6, C.S.cam.aspect || 1.78);
  const d = Math.max((span * 0.5) / (tanH(fov) * asp), (H * 0.5) / tanH(fov)) + 0.8;
  const look = C.at(C.dist * bias, 0, Math.max(big * 0.55, H * 0.42));
  const pos = look.clone().addScaledVector(C.dir, -Math.sin(ang) * d).add(V(Math.cos(ang) * d, 0, 0));
  pos.y = Math.max(0.6, big * 0.6 + 0.5 + top * 0.25 + h);
  C.cam(pos, look, fov, cut, o.k || 5); C.B.roll = roll;
  if (drift) C.cam(pos.clone().addScaledVector(C.dir, drift), look.clone().addScaledVector(C.dir, drift * 0.4), fov, false, 1.5);
  return { pos, look };
}

// ---------- beats ----------
export function surgeOn(C, pal) {
  if (!C.surge) return; const S = C.S; S.setDim(0.65); S.setVig(0.45);
  gather(S, C.mid(), 36, 3.5 * scaleOf(C.A), { pal, over: 0.3, s: 0.06 });
  groundRing(S, C.home, 6, { pal, life: 0.6 });
}
export function impact(C, p, pal, k = 1) {
  const S = C.S;
  if (C.surge) {
    S.post({ impact: 0.5, flash: 0.3, col: pal[2], blur: 0.6, ab: 0.8, shock: 1, at: p }); S.shake(1.2);
    for (let i = 0; i < 2; i++) S.after(i * 0.1, () => groundRing(S, p, 7 + i * 4, { pal, life: 0.7 }));
    S.grassWave(p, 16, 1.1); sparks(S, p, 40, 22, { pal, s: 0.07, l: 1.4 });
  } else { S.post({ ab: 0.3 * k, blur: 0.2 * k, shock: 0.4 * k, at: p }); S.grassWave(p, 5 * k, 0.6); }
  S.light(p, pal[1], 100 * k * C.K);
}
export async function debuff(C, pal = MP.down, dur = 0.55) {
  const S = C.S, D = C.D; C.hit(); snd('debuff'); C.dFlash = true;
  chevrons(S, D, false, pal, C.surge ? 10 : 6); groundRing(S, C.dh, 2.5 * scaleOf(D), { pal, life: 0.6 });
  D.c.wobble = 0.7; C.play('hit', 0.5, D, { power: 0.2 });
  await C.tw(dur, (k, t) => flash(D, pal[1], Math.sin(t * Math.PI) * 0.2));
  flash(D);
}
export function buff(C, pal) {
  C.hit(); snd('buff'); chevrons(C.S, C.A, true, pal, C.surge ? 10 : 6);
  groundRing(C.S, C.home, 3 * scaleOf(C.A), { pal, life: 0.6 });
}

// ---------- particle recipes ----------
export function scatter(S, sh, p, n, sp, o = {}) {
  const cols = o.cols || [o.c ?? 0xffffff];
  for (let i = 0, N = o.exact ? n : cnt(n); i < N; i++) {
    const v = rdir(sp * rand(0.4, 1)); if (o.up) v.y += o.up; if (o.flat) v.y *= o.flat;
    if (o.dir) v.addScaledVector(o.dir, sp * 0.6);
    spr(S, sh, p.clone().add(rdir((o.r || 0.2) * rand())), { drag: 3, rot: rand(-0.5, 0.5), ...o, v, c: cols[i % cols.length],
      s: (o.s || 0.25) * rand(0.7, 1.25), life: (o.life || 0.7) * rand(0.75, 1.25), delay: (o.delay || 0) + rand(0, o.over || 0), spin: (o.spin || 0) * rand(-1, 1) });
  }
}
export function motes(S, p, n, sp, pal, o = {}) { scatter(S, G.mote, p, n, sp, { cols: [pal[1], pal[2]], s: 0.16, I: 1, ...o }); }
export function wisps(S, p, n, o = {}) {
  for (let i = 0, N = cnt(n); i < N; i++) {
    const a = rand(0, TAU), r = (o.r ?? 0.8) * rand(0.6, 1.1);
    spr(S, G.wisp, V(p.x + Math.cos(a) * r, p.y + rand(0, o.h ?? 0.4), p.z + Math.sin(a) * r), { v: o.v ? o.v.clone().add(rdir(0.6)) : V(0, rand(1.5, 3), 0), c: o.c ?? MP.dark[2], s: (o.s || 0.5) * rand(0.7, 1.3), sy: 1.4, life: rand(0.5, 0.8) * (o.l || 1), delay: rand(0, o.over || 0), pop: 0.15, shrink: false, fade: 0.2, I: o.I ?? 0.8, drag: o.drag || 0 });
  }
}
// Sprites spiralling up around a point.
export function orbiters(S, sh, c, n, r, o = {}) {
  const cols = o.cols || [0xffffff], N = o.exact ? n : cnt(n);
  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * TAU + (o.exact ? 0 : rand(0, 1)), y0 = o.y ?? 0.2, rise = (o.rise ?? 2) * (o.exact ? 1 : rand(0.6, 1.3)), s0 = (o.s || 0.2) * (o.exact ? 1 : rand(0.7, 1.3));
    const rr = r * (o.exact ? 1 : rand(0.8, 1.2)), j = o.exact ? 0 : rand(0, o.jit ?? 0.5);
    spr(S, sh, typeof c === 'function' ? c() : c, { c: cols[i % cols.length], life: o.life || 1, delay: o.exact ? 0 : rand(0, o.over ?? 0.3), I: o.I ?? 0.7, fn: (s, k, t) => {
      const q = typeof c === 'function' ? c() : c, an = a0 + t * (o.w ?? 5), R2 = lerp(rr, rr * (o.r1 ?? 1), (o.e || ease.lin)(k));
      s.p.set(q.x + Math.cos(an) * R2, q.y + y0 + j + rise * k, q.z + Math.sin(an) * R2);
      s.size = s0 * Math.max(0, ease.back(seg(k, 0, 0.2))) * (1 - seg(k, 0.75, 1)); s.par += 0.25; s.rot = (o.spin || 0) * t;
      if (sh === G.petal) { s.rot = t * 6 + i; s.sx = 0.4 + 0.6 * Math.abs(Math.sin(t * 7 + i)); }
    } });
  }
}
// Rising helix ribbons.
export function spiral(S, p, r, h, life, o = {}) {
  const n = o.n || 3, a = V(p.x, p.y + 0.05, p.z), b = V(p.x, p.y + h, p.z);
  for (let i = 0; i < n; i++) {
    const pal = o.pals ? o.pals[i % o.pals.length] : o.pal;
    ribbon(S, helix(line(a, b), a, b, r, o.r1 ?? r * 0.8, o.turns ?? 1, (i / n) * TAU, o.spin ?? 6), { pal, st: o.st ?? R.silk, w: o.w || 0.18, life, win: 0.9, prof: PROF.leaf, I: o.I ?? 0.8, delay: (o.delay || 0) + i * 0.03 });
  }
}
// Curved strands feeding into a point.
export function feed(S, c, n, rad, life, o = {}) {
  const rt = camRight(S), up = camUp(S);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rand(0.5), d = rt.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)), t = rt.clone().multiplyScalar(-Math.sin(a)).addScaledVector(up, Math.cos(a));
    const from = c.clone().addScaledVector(d, rad); from.y = Math.max(0.1, from.y);
    const mid = c.clone().addScaledVector(d, rad * 0.5).addScaledVector(t, rad * 0.6);
    ribbon(S, bez(from, mid, c), { pal: o.pals ? o.pals[i % o.pals.length] : o.pal, st: o.st ?? R.line, w: o.w || 0.1, life, win: 0.6, ease: ease.in, delay: (i / n) * life * 0.3, n: 24 });
  }
}
// Dizzy stars circling a fighter's head.
export function dizzy(S, s, life = 1.2, cols = [0xffd040, 0xff80d0, 0x60d8ff], n = 3) {
  const K = scaleOf(s), r = clamp(s.r, 0.6, 1.6) * 0.8 + 0.15;
  orbiters(S, G.star, () => s.c.obj.position, n, r, { exact: true, cols, y: s.h + 0.15 * K, rise: 0, w: 7, s: 0.24 * Math.sqrt(K) * 1.1, life, spin: 4 });
}
