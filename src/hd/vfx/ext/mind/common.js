import * as THREE from 'three';
import { V, UP, TAU, cnt, seg, rdir, ease, clamp, lerp, rand, SH } from '../../stage.js';
import { snd, groundRing, sparks, gather, chevrons } from '../../kit.js';
import { MP, camRight, camUp } from './core.js';
import { G, spr } from './sprites.js';
import { R, ribbon, bez, line, helix, PROF } from './ribbons.js';

// ---------- body measures ----------
// Body height excluding hover clearance.
export const bodyH = (s) => clamp(Math.min(s.h, (s.h - s.cy) * 2), 0.6, 4.5);
export const sizeOf = (s) => clamp(Math.max(bodyH(s), Math.min(s.r, 3) * 1.2), 0.9, 4.2);
// ~1 for a Squirtle-sized fighter.
export const scaleOf = (s) => clamp(sizeOf(s) / 1.8, 0.72, 1.9);
export const radOf = (s) => clamp(Math.max(Math.min(s.r, 2.6), bodyH(s) * 0.4), 0.6, 2.6);
export const baseOf = (s) => Math.max(0, s.cy - bodyH(s) / 2);

// Measured silhouette of a fighter at home, for long bodies that reach past their radius.
const probes = new WeakMap();
function probe(s) {
  const o = s.c.obj; let P = probes.get(o);
  if (P) return P;
  P = { ext: null, eye: null };
  try {
    o.updateMatrixWorld(true);
    const bb = new THREE.Box3(), tmp = new THREE.Box3(), eyes = V(); let ne = 0;
    o.traverseVisible((m) => {
      if (!m.isMesh || !m.geometry?.attributes.position) return;
      const mat = Array.isArray(m.material) ? m.material[0] : m.material;
      if (!mat || mat.transparent || mat.side === THREE.BackSide) return;
      if (!m.boundingBox && !m.geometry.boundingBox) m.geometry.computeBoundingBox();
      bb.union(tmp.copy(m.boundingBox || m.geometry.boundingBox).applyMatrix4(m.matrixWorld));
      if (!s.c.mouth && mat.roughness === 0.08 && mat.clearcoat === 1) { eyes.add(tmp.getCenter(V())); ne++; } // classic models mark eyes this way
    });
    if (!bb.isEmpty() && Number.isFinite(bb.min.x + bb.max.y)) {
      const lim = Math.max(s.r * 1.6, 1.5), rel = (v, c) => clamp(v - c, -lim, lim);
      P.ext = [rel(bb.min.x, o.position.x), rel(bb.max.x, o.position.x), rel(bb.min.z, o.position.z), rel(bb.max.z, o.position.z)];
      P.top = clamp(bb.max.y - o.position.y, s.h, s.h * 1.25);
    }
    if (ne) { eyes.divideScalar(ne).sub(o.position); eyes.y -= Math.min(0.35, bodyH(s) * 0.12); P.eye = eyes; }
  } catch (e) { /* fall back to the nominal size */ }
  probes.set(o, P); return P;
}
// Measure both fighters before a move displaces them.
export const measure = (C) => { probe(C.A); probe(C.D); };
// Height of the top of the silhouette.
export const topOf = (s) => probe(s).top || s.h;
// Where projectiles leave the attacker.
export function mouthOf(C) {
  const e = !C.A.c.mouth && probe(C.A).eye;
  return e ? C.o.position.clone().add(e).addScaledVector(C.dir, 0.15) : C.mouth();
}

export const flash = (s, c, v) => s.c.flash?.(c, v);
export function expr(C, s, e) {
  if (!s.c || !('expression' in s.c)) return;
  (C._expr ||= new Set()).add(s); try { s.c.expression = e; } catch (err) { /* optional */ }
}
export function unexpr(C) { if (C._expr) for (const s of C._expr) { try { s.c.expression = null; } catch (err) { /* optional */ } } }
export function onEnd(C, fn) { (C._end ||= []).push(fn); }

// ---------- cameras (kept on the +X side like the director) ----------
const tanH = (fov) => Math.tan((fov * Math.PI) / 360);
// Place a camera looking along -back so that every point fits in frame.
function fit(C, pts, back, fov, margin = 0.9) {
  const asp = Math.max(1.6, C.S.cam.aspect || 1.78), tv = tanH(fov) * margin, th = tv * asp;
  const f = back.clone().negate().normalize(), r = V().crossVectors(f, UP).normalize(), u = V().crossVectors(r, f);
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
  const q = pts.map((p) => { const a = [p.dot(r), p.dot(u), p.dot(f)]; x0 = Math.min(x0, a[0]); x1 = Math.max(x1, a[0]); y0 = Math.min(y0, a[1]); y1 = Math.max(y1, a[1]); z0 = Math.min(z0, a[2]); z1 = Math.max(z1, a[2]); return a; });
  let cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; const cz = (z0 + z1) / 2; let d = 1;
  for (let it = 0; it < 4; it++) {
    d = 1; for (const [x, y, z] of q) d = Math.max(d, Math.abs(x - cx) / th - (z - cz), Math.abs(y - cy) / tv - (z - cz));
    let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
    for (const [x, y, z] of q) { const w = z - cz + d, sx = (x - cx) / w, sy = (y - cy) / w; a0 = Math.min(a0, sx); a1 = Math.max(a1, sx); b0 = Math.min(b0, sy); b1 = Math.max(b1, sy); }
    cx += ((a0 + a1) / 2) * d; cy += ((b0 + b1) / 2) * d;
  }
  d = 1; for (const [x, y, z] of q) d = Math.max(d, Math.abs(x - cx) / th - (z - cz), Math.abs(y - cy) / tv - (z - cz));
  const look = V().addScaledVector(r, cx).addScaledVector(u, cy).addScaledVector(f, cz);
  const pos = look.clone().addScaledVector(f, -d);
  const lim = C.B.arena?.camLimit || 24, hr = Math.hypot(pos.x, pos.z);
  if (hr > lim) { // pull in and widen the lens so the camera stays inside the arena
    const nd = Math.max(2, d - (hr - lim)); fov = Math.min(75, (Math.atan((tanH(fov) * d) / nd) * 360) / Math.PI); pos.copy(look).addScaledVector(f, -nd);
  }
  pos.y = Math.max(0.45, pos.y);
  return { pos, look, fov, r, u, back: f.clone().negate(), d: pos.distanceTo(look), asp: C.S.cam.aspect || 1.78 };
}
function cut(C, F, o) {
  C.cam(F.pos, F.look, F.fov, o.cut ?? true, o.k || 5); C.B.roll = o.roll || 0;
  return F;
}
const floorOf = (s) => Math.max(0, baseOf(s) - 0.6);
const box = (s, pad = 0, top = 0, at = s.home) => {
  const r = Math.min(s.r, 2.6), e = probe(s).ext || [-r, r, -r, r], y0 = Math.max(0, baseOf(s) - pad * 0.5), y1 = topOf(s) + top;
  const x0 = at.x + Math.min(-r * 0.8, e[0]) - pad, x1 = at.x + Math.max(r * 0.8, e[1]) + pad, z0 = at.z + Math.min(-r * 0.8, e[2]) - pad, z1 = at.z + Math.max(r * 0.8, e[3]) + pad;
  return [V(x0, y0, z0), V(x1, y0, z1), V(x0, y1, z1), V(x1, y1, z0), V(x1, y0, z0), V(x0, y1, z0), V(x0, y0, z1), V(x1, y1, z1), V(at.x, floorOf(s), at.z)];
};
/**
 * Frame one fighter. ang swings from straight ahead (0) to the side (1.57); pitch raises the camera.
 * pad: extra room in subject sizes. top: extra headroom in meters. wide: extra side room in meters.
 * ground: keep the floor under hovering fighters in view.
 */
export function frame(C, s, o = {}) {
  const { ang = 0.8, pitch = 0.05, fov = 40, pad = 0.35, top = 0, wide = 0, lead = 0, push = 0.07 } = o;
  const sz = sizeOf(s), fwd = s === C.A ? C.dir.clone() : C.dir.clone().negate();
  const back = V(fwd.x * Math.cos(ang) + Math.sin(ang), 0, fwd.z * Math.cos(ang)).normalize().setY(Math.tan(pitch)).normalize();
  const r = V().crossVectors(UP, back).normalize(), P = sz * pad;
  const mid = s.home.clone().setY(s.cy).addScaledVector(fwd, lead);
  const pts = [...box(s, 0, top), mid.clone().addScaledVector(r, radOf(s) + P + wide), mid.clone().addScaledVector(r, -(radOf(s) + P + wide)),
    s.home.clone().setY(topOf(s) + top + P), s.home.clone().setY(o.ground ? -P * 0.35 : floorOf(s) - P * 0.35), ...(o.pts || [])];
  const F = cut(C, fit(C, pts, back, fov), o);
  if (push) C.cam(F.pos.clone().lerp(F.look, push), F.look, F.fov, false, 2.2);
  return F;
}
// Two-shot holding both fighters. ang > 0 swings behind the attacker.
export function two(C, o = {}) {
  const { top = 0, ang = 0.35, pitch = 0.08, fov = 42, drift = 0.8, extra = 0 } = o;
  const back = V(Math.cos(ang), 0, 0).addScaledVector(C.dir, -Math.sin(ang)).setY(Math.tan(pitch)).normalize();
  const pts = [...box(C.A, 0.3 + extra, o.topA ?? 0.2), ...box(C.D, 0.3 + extra, o.topD ?? 0.2), C.at(C.dist / 2, 0, Math.max(C.A.h, C.D.h) + top), C.at(C.dist / 2, 0, -0.3), ...(o.pts || [])];
  const F = cut(C, fit(C, pts, back, fov, 0.94), o);
  if (drift) C.cam(F.pos.clone().addScaledVector(C.dir, drift), F.look.clone().addScaledVector(C.dir, drift * 0.5), F.fov, false, 1.5);
  return F;
}

// World point seen at screen position (x, y in -1..1) of shot F, `depth` meters from its camera.
// Also returns the half height of the view at that depth.
export function inShot(F, x, y, depth) {
  const hh = Math.tan((F.fov * Math.PI) / 360) * depth;
  const p = F.pos.clone().addScaledVector(F.back, -depth).addScaledVector(F.r, x * hh * F.asp).addScaledVector(F.u, y * hh);
  return { p, hh };
}

// ---------- beats ----------
export function surgeOn(C, pal, dim = 0.3) {
  const S = C.S;
  if (!C.surge) { if (dim) S.setDim(dim); return; }
  S.setDim(Math.max(0.65, dim)); S.setVig(0.45);
  gather(S, C.mid(), 36, 3.5 * scaleOf(C.A), { pal, over: 0.3, s: 0.06 });
  groundRing(S, C.home, 6, { pal, life: 0.6 });
}
export function impact(C, p, pal, k = 1) {
  const S = C.S;
  if (C.surge) {
    S.post({ impact: 0.45, flash: 0.25, col: pal[2], blur: 0.6, ab: 0.8, shock: 1, at: p }); S.shake(1.2);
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
    const v = rdir(sp * rand(0.4, 1)); if (o.flat) v.y *= o.flat; if (o.up) v.y += o.up;
    if (o.dir) v.addScaledVector(o.dir, sp * 0.6);
    spr(S, sh, p.clone().add(rdir((o.r || 0.2) * rand())), { drag: 3, rot: rand(-0.5, 0.5), ...o, v, c: cols[i % cols.length],
      s: (o.s || 0.25) * rand(0.7, 1.25), life: (o.life || 0.7) * rand(0.75, 1.25), delay: (o.delay || 0) + rand(0, o.over || 0), spin: (o.spin || 0) * rand(-1, 1) });
  }
}
export const motes = (S, p, n, sp, pal, o = {}) => scatter(S, G.mote, p, n, sp, { cols: [pal[1], pal[2]], s: 0.16, I: 1, ...o });
export const shards = (S, p, n, sp, pal, o = {}) => scatter(S, G.shard, p, n, sp, { cols: [pal[1], pal[2]], s: 0.16, I: 0.8, spin: 12, g: 6, rot: rand(0, 6), flip: 8, ...o });
export function puffs(S, p, n, o = {}) {
  for (let i = 0, N = cnt(n); i < N; i++) {
    const a = rand(0, TAU), r = (o.r ?? 0.8) * rand(0.5, 1.1), s = (o.s || 0.6) * rand(0.7, 1.3), sp = o.sp ?? 1;
    spr(S, G.puff, V(p.x + Math.cos(a) * r, p.y + rand(0, o.h ?? 0.3), p.z + Math.sin(a) * r), { v: V(Math.cos(a) * sp, o.up ?? 0.6, Math.sin(a) * sp), c: o.c ?? MP.dark[1], s: s * 0.6, s1: s * 1.3, life: rand(0.6, 1) * (o.l || 1), delay: rand(0, o.over || 0), pop: 0.2, shrink: false, fade: 0.6, a: o.a ?? 0.7, I: o.I ?? 0.2, drag: 2, rot: rand(-0.4, 0.4) });
  }
}
// Curling aura licks rising around a point.
export function licks(S, p, n, o = {}) {
  const r = o.r ?? 0.8, h = o.h ?? 1.5, pal = o.pal || MP.dark;
  for (let i = 0, N = cnt(n); i < N; i++) {
    const an = (i / N) * TAU + rand(0.6), rr = r * rand(0.8, 1.15), hh = h * rand(0.7, 1.3), ph = rand(0, 6), sw = o.sway ?? 0.22;
    const base = V(p.x + Math.cos(an) * rr, p.y + rand(0, o.y || 0), p.z + Math.sin(an) * rr), tx = -Math.sin(an), tz = Math.cos(an);
    ribbon(S, (u, out, q) => { const w = Math.sin(u * 4 - q.t * 8 + ph) * sw * u * hh, inn = (o.inward ?? 0.25) * u * u * rr; return out.set(base.x + tx * w - Math.cos(an) * inn, base.y + u * hh, base.z + tz * w - Math.sin(an) * inn); },
      { st: R.wisp, pal, w: (o.w || 0.3) * rand(0.8, 1.2), life: (o.life || 0.7) * rand(0.8, 1.2), delay: rand(0, o.over ?? 0.3), n: 12, prof: PROF.lick, I: o.I ?? 0.8,
        fn: (q, k) => { q.b = ease.out(seg(k, 0, 0.4)); q.ero = seg(k, 0.45, 1) * 0.9; } });
  }
}
// Sprites spiralling up around a point (or a function returning one).
export function orbiters(S, sh, c, n, r, o = {}) {
  const cols = o.cols || [0xffffff], N = o.exact ? n : cnt(n), get = typeof c === 'function' ? c : () => c;
  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * TAU + (o.exact ? 0 : rand(0, 1)), y0 = o.y ?? 0.2, rise = (o.rise ?? 2) * (o.exact ? 1 : rand(0.6, 1.3)), s0 = (o.s || 0.2) * (o.exact ? 1 : rand(0.7, 1.3));
    const rr = r * (o.exact ? 1 : rand(0.8, 1.2)), j = o.exact ? 0 : rand(0, o.jit ?? 0.5);
    spr(S, sh, get(), { c: cols[i % cols.length], life: o.life || 1, delay: (o.delay || 0) + (o.exact ? 0 : rand(0, o.over ?? 0.3)), I: o.I ?? 0.7, fn: (s, k, t) => {
      const q = get(), an = a0 + t * (o.w ?? 5), R2 = lerp(rr, rr * (o.r1 ?? 1), (o.e || ease.lin)(k));
      s.p.set(q.x + Math.cos(an) * R2, q.y + y0 + j + rise * k + (o.bob ? Math.sin(t * 6 + i) * o.bob : 0), q.z + Math.sin(an) * R2);
      s.size = s0 * Math.max(0, ease.back(seg(k, 0, 0.2))) * (1 - seg(k, 0.75, 1)); s.par = t * 18 + i; s.rot = (o.spin || 0) * t + (o.rock ? Math.sin(t * 7 + i) * o.rock : 0);
      if (sh === G.petal) { s.rot = t * 6 + i; s.sx = 0.4 + 0.6 * Math.abs(Math.sin(t * 7 + i)); }
    } });
  }
}
// Rising helix ribbons.
export function spiral(S, p, r, h, life, o = {}) {
  const n = o.n || 3, a = V(p.x, p.y + 0.05, p.z), b = V(p.x, p.y + h, p.z);
  for (let i = 0; i < n; i++) {
    const pal = o.pals ? o.pals[i % o.pals.length] : o.pal;
    ribbon(S, helix(line(a, b), a, b, r, o.r1 ?? r * 0.8, o.turns ?? 1, (i / n) * TAU, o.spin ?? 6), { pal, st: o.st ?? R.silk, w: o.w || 0.18, life, win: 0.9, prof: PROF.leaf, I: o.I ?? 0.8, op: o.op, twist: o.twist, n: 48, delay: (o.delay || 0) + i * 0.03 });
  }
}
// Curved strands feeding into a point.
export function feed(S, c, n, rad, life, o = {}) {
  const rt = camRight(S), up = camUp(S);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rand(0.5), d = rt.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)), t = rt.clone().multiplyScalar(-Math.sin(a)).addScaledVector(up, Math.cos(a));
    const from = c.clone().addScaledVector(d, rad); from.y = Math.max(0.1, from.y);
    const mid = c.clone().addScaledVector(d, rad * 0.5).addScaledVector(t, rad * 0.6);
    ribbon(S, bez(from, mid, c), { pal: o.pals ? o.pals[i % o.pals.length] : o.pal, c1: o.st === R.prism ? (i / n) * 0xff0000 | 0 : undefined, st: o.st ?? R.line, w: o.w || 0.1, life, win: 0.6, ease: ease.in, delay: (i / n) * life * 0.3, n: 24 });
  }
}
// Dizzy stars circling a fighter's head.
export function dizzy(S, s, life = 1.2, cols = [0xffd040, 0xff80d0, 0x60d8ff], n = 3) {
  const K = scaleOf(s), r = clamp(s.r, 0.6, 1.6) * 0.75 + 0.2;
  orbiters(S, G.star, () => s.c.obj.position, n, r, { exact: true, cols, y: s.h + 0.15 * K, rise: 0, w: 7, s: 0.26 * Math.sqrt(K), life, spin: 4, bob: 0.05 });
}
export function twinkles(S, p, n, rad, cols, o = {}) {
  for (let i = 0, N = cnt(n); i < N; i++) { const q = p.clone().add(rdir(rad * Math.sqrt(rand()))); q.y = Math.max(0.2, q.y); S.P.add(SH.glint, q, V(0, o.rise ?? 0.4, 0), { c: cols[i % cols.length], s: (o.s || 0.25) * rand(0.5, 1.3), life: rand(0.4, 0.8), delay: rand(0, o.over ?? 0.4), rot: rand(-0.3, 0.3), I: 1.5, drag: 2 }); }
}
