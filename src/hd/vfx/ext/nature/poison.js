import { GEO } from '../../geo.js';
import { ring, star, flare, sparks, gather, cracks, streak } from '../../kit.js';
import { NG } from './geo.js';
import { tube, band, shape, strands, props, sprites } from './core.js';
import { V, UP, TAU, cnt, seg, rdir, ease, clamp, rand, SP, NC, orient, snd, NP, Q, qbez, env, outBack, wide, two, close, surgeOn, surgeHit, hitPost, burst, goo, fumes, decal, flashD } from './common.js';

const _p = V(), _d = V(), _n = V(), _q = Q(), _s = V();
// Acid reads as a corrosive chartreuse with a violet shadow.
const ACID = [0x3c6a14, 0x8cc81c, 0xd4f060, 0xf8ffd8];
const ACIDV = [0x50188a, 0xa848e8, 0xe0a0ff, 0xfbeaff];

function bubbles(C, n, pal, o = {}) {
  const D = C.d, over = o.over ?? 1.2, r = o.r ?? D.r;
  burst(C.S, n, over + 1, (B, i) => { const a = rand(TAU), d = r * rand(0.4, 1.1); B.add(SP.bubble, V(C.dh.x + Math.cos(a) * d, (o.y ?? 0.2) + rand(0, D.h * (o.spread ?? 0.6)), C.dh.z + Math.sin(a) * d), V(0, rand(0.8, 1.8), 0), { c: pal[1 + (i % 2)], s: 0.06, s1: rand(0.12, 0.24) * (o.k || 1), life: rand(0.6, 1), delay: rand(0, over), wob: 2, fade: 0.08, I: 0.6 }); });
}
function gooCrown(S, p, r, h, pal, o = {}) {
  return shape(S, 'goo', GEO.crown(Math.floor(rand(0, 3))), { pal, life: o.life || 0.7, flow: [2, 0.6, 0, -0.8], mask: [0, 0, 0.1, 0], ext: [0.05, o.acc ?? 0.4, 1, 0], wob: [0, 1, 5, 0.25], glow: o.glow ?? 0.4, fn: (f, k) => {
    const m = f.mesh; if (f.t === 0) { m.position.copy(p); if (o.dir) m.quaternion.setFromUnitVectors(UP, o.dir); m.rotateY(rand(6)); }
    const e = ease.out(seg(k, 0, 0.6)), fall = seg(k, 0.4, 1), rr = r * (0.35 + 0.75 * e);
    m.scale.set(rr, Math.max(0.01, h * (0.2 + 0.8 * ease.out(seg(k, 0, 0.35))) * (1 - fall * 0.6)), rr); f.u.uHel.value.x = 0.5 * k; f.ero = ease.in(seg(k, 0.3, 1)) * 0.8 + k * 0.2;
  } });
}
function gooArms(S, p, n, len, r, pal, o = {}) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rand(0.5), d = V(Math.cos(a), rand(0.3, 1.1), Math.sin(a)).normalize(), L = len * rand(0.7, 1.2);
    const b = p.clone().addScaledVector(d, L); b.y = Math.max(0.05, b.y - L * 0.5);
    const c = p.clone().addScaledVector(d, L * 0.6); c.y += L * 0.4;
    tube(S, 'goo', { lo: true, a: p, b, c1: c, pal, life: (o.life || 0.6) * rand(0.8, 1.2), r0: r * 0.8, r1: r * 1.3, taper: 0.6, cap: 0.35, wob: [r * 0.3, 1, 6, 0.3], mask: [0, 0.2, 0, 0], flow: [1, 0.4, 0, -1], fn: (f, k) => { f.win(ease.in(k), ease.out(seg(k, 0, 0.5))); f.ero = seg(k, 0.5, 1) * 0.8; } });
  }
}
function geyser(S, p, r, h, dur, pal, lo = false) {
  tube(S, 'goo', { lo, a: V(p.x, -0.2, p.z), b: V(p.x, h, p.z), pal, life: dur, r0: r * 1.3, r1: r * 0.8, cap: 0.15, wob: [r * 0.2, 1, 7, 0.5], lobe: [5, 0.2, r, 0], flow: [1, 0.08, 0.2, -1.0], mask: [0, 0, 0.15, 0], ext: [0.05, 0.5, 0, 0], glow: 0.5,
    fn: (f, k) => { f.win(0, ease.out(seg(k, 0, 0.25)) * (1 - 0.5 * ease.in(seg(k, 0.5, 1)))); f.rad(r * 1.3 * (1 - k * 0.5), r * (0.8 + k * 0.5)); f.ero = seg(k, 0.5, 1) * 0.95; f.u.uLobe.value.w = f.t * 4; } });
  if (!lo) gooCrown(S, V(p.x, 0, p.z), r * 3, r * 1.8, pal, { life: dur });
  S.after(dur * 0.2, () => { goo(S, V(p.x, h * 0.85, p.z), lo ? 16 : 40, 8, pal, { up: 5, s: 0.12, life: 1.5 }); gooArms(S, V(p.x, h * 0.85, p.z), lo ? 2 : 6, r * 3, r * 0.35, pal, { life: 0.8 }); });
}

// ---------- Poison Sting ----------
async function poisonsting(C) {
  const S = C.S, G = C.G, pal = NP.venom, A = C.a, D = C.d;
  surgeOn(C, pal);
  const ch = G ? 0.55 : 0.28, fly = G ? 0.22 : 0.16, n = G ? 14 : 5, gap = G ? 0.045 : 0.07, stick = 0.35;
  const len = (G ? 2.4 : 1.3) * clamp(C.sz, 1, 1.3);
  if (G) close(C, C.A, 4.5, { lift: 1, ang: 1.1 }); else close(C, C.A, Math.max(1.8, A.r + 1.2), { lead: 0.8, ang: 1.0 });
  C.play('charge', ch);
  const src = C.mouth().addScaledVector(C.dir, 0.3);
  const N = Array.from({ length: n }, (_, i) => {
    const a = G ? (i / (n - 1)) * Math.PI : 0, j = i - (n - 1) / 2;
    const hold = G ? C.at(-0.8 + Math.cos(a) * (A.r + 2.2), Math.cos(a) * 1.8 + (i % 2 ? 0.6 : -0.6), A.cy + 0.6 + Math.sin(a) * 3.2 + (i % 2) * 0.7) : src.clone().add(V(j * 0.2, 0.2 + (2 - Math.abs(j)) * 0.3, 0)).addScaledVector(C.dir, 0.9 + j * 0.25);
    const hit = C.front(0.5).add(V(rand(-0.5, 0.5) * D.r, rand(-0.25, 0.3) * D.h, 0));
    const order = G ? (i * 5) % n : [2, 0, 4, 1, 3][i];
    return { hold, hit, t0: ch + order * gap, dir: hit.clone().sub(hold).normalize(), done: false, first: order === 0 };
  });
  const total = ch + n * gap + fly + stick;
  const at = (s, t, out) => (t < s.t0 ? out.copy(s.hold).addScaledVector(s.dir, -0.4 * ease.out(seg(t, 0, ch))) : out.lerpVectors(_n.copy(s.hold).addScaledVector(s.dir, -0.4), s.hit, seg(t, s.t0, s.t0 + fly)));
  props(S, 'needle', 'chitin', n, { life: total, fn: (P, t) => {
    for (const s of N) {
      const u = t - s.t0 - fly; if (u > stick) continue;
      at(s, t, _p);
      const g = outBack(seg(t, 0, ch * 0.7));
      _d.copy(s.dir); if (u > 0) { _d.x += Math.sin(u * 80) * 0.12 * (1 - u / stick); _p.addScaledVector(s.dir, -len * 0.25); }
      orient(_q, _d, UP);
      P.put(_p, _q, _s.set(len * 1.3 * g, len * g, len * 1.3 * g), 0x7a28c8, 0xf0d8ff, u > 0 ? 0.2 : 0.5, seg(u, stick * 0.5, stick));
      if (u >= 0 && !s.done) {
        s.done = true; C.D.c.wobble = 0.9;
        star(S, s.hit, (G ? 1.3 : 0.7), { pal, life: 0.16, n: 7, glow: 0.8 });
        sparks(S, s.hit, 6, 10, { pal, dir: s.dir });
        if (s.first) { C.hit(); hitPost(C, s.hit, 0.8); surgeHit(C, pal); ring(S, s.hit, 1.8 * C.K, { pal, face: 'cam', life: 0.3 }); }
      }
    }
  } });
  sprites(S, n, { life: total, order: 5, fn: (B, t) => { for (const s of N) { const u = t - s.t0; if (u < 0 || u > fly + 0.08) continue; at(s, t, _p).addScaledVector(s.dir, -len * 0.6); B.trail(SP.streak, _p, s.dir, Math.min(4, u * 40), 0.13 * (len / 1.5), pal[1], 1 - seg(u, fly, fly + 0.08), 1.2); } } });
  gather(S, src, 12, 1.2, { pal, over: 0.1 });
  await C.windup(ch, 0.35);
  flare(S, src, 0.9, { pal, life: 0.2 });
  C.play('shoot', 0.6); C.lunge(1); snd('whoosh');
  if (G) wide(C, 8, { extra: 3 }); else two(C, { d: 1, bias: 0.55 });
  for (let i = 0; i < n; i += G ? 3 : 2) S.after(i * gap, () => { snd('whoosh'); ring(S, src, 0.9, { pal, face: C.dir, life: 0.2, w: 0.2 }); });
  C.recoil(0.25, 0.4);
  await C.wait(fly + n * gap);
  goo(S, C.front(0.5), 14 * C.K, 5, pal, { s: 0.06 });
  bubbles(C, 8 * C.K, pal, { over: 0.8 });
  if (G) {
    // one colossal lance drops from above
    const end = C.dh.clone().setY(1.4), dir = V(0, -1, 0).addScaledVector(C.dir, 0.3).normalize(), top = end.clone().addScaledVector(dir, -3.6);
    flare(S, top, 2.5, { pal, life: 0.3 });
    props(S, 'needle', 'chitin', 1, { life: 1.0, fn: (P, t) => { _p.lerpVectors(top, end, ease.in(seg(t, 0.15, 0.3))); orient(_q, dir, UP); const g = outBack(seg(t, 0, 0.12)); P.put(_p, _q, _s.set(5.5 * g, 5.5 * g, 5.5 * g), 0x6a1cb8, 0xe8c8ff, 0.6, seg(t, 0.65, 1.0)); } });
    streak(S, top, end, { pal, r: 0.8, life: 0.5, delay: 0.1, len: 0.8, ease: ease.in });
    await C.wait(0.3);
    snd('bighit'); surgeHit(C, pal); cracks(S, C.dh, 5, { pal, glow: 2.5 });
    gooCrown(S, C.dh, 4, 1.8, pal, { life: 0.9 }); goo(S, C.target(), 50, 10, pal, { up: 6, s: 0.12, life: 1.4 });
    decal(S, NC.splat, C.dh, 4.5, pal, { life: 3 }); fumes(S, C.target(), 8, pal[1], { r: 2.5, s: 1.3 });
    S.setDim(0, 2.5); await C.wait(0.6);
  } else await C.wait(0.2);
  await C.back(0.2);
}

// ---------- Acid ----------
function sizzle(S, p, r, dur, rate = 40) {
  S.emit(dur, rate, () => S.P.add(0, V(p.x + rand(-r, r), (p.y || 0.1) + rand(0, 0.3), p.z + rand(-r, r)), V(rand(-1, 1), rand(2, 5), rand(-1, 1)), { c: rand() < 0.7 ? ACID[2] : ACIDV[2], c2: ACID[1], s: 0.03, life: rand(0.2, 0.4), g: 8, str: 0.04, I: 2 }));
}
async function acid(C) {
  const S = C.S, G = C.G, D = C.d, K = G ? 1.6 : 1;
  surgeOn(C, NP.acid);
  C.camA(G ? { d: 1.5, ly: 0.8 } : {});
  const ch = G ? 0.45 : 0.28; C.play('charge', ch);
  gather(S, () => C.mouth(), 16, 1.3, { pal: ACID, over: 0.1 });
  await C.windup(ch, 0.4, (k) => C.A.c.flash?.(ACID[1], k * 0.15));
  C.A.c.flash?.(); C.play('shoot', 0.8); C.lunge(1.1); snd('water');
  if (G) wide(C, 7, { bias: 0.6, extra: 3 }); else two(C, { d: 1, bias: 0.5 });
  // a fanning spray of thin, fast jets
  const a = C.mouth(), b = C.front(0.3), travel = 0.2, dur = G ? 0.8 : 0.55, total = dur + 0.25, R = 0.16 * K * clamp(C.sz, 1, 1.3);
  const nj = G ? 5 : 3;
  for (let i = 0; i < nj; i++) {
    const o = i - (nj - 1) / 2, main = i === (nj - 1) / 2, e = b.clone().add(V(o * 0.4 * D.k, main ? 0 : (i % 2 ? 0.3 : -0.2) * D.h, 0)), c = a.clone().lerp(e, 0.5).add(V(o * 1.2 * K, (main ? 1.3 : 0.8 + (i % 3) * 0.7) * K, 0));
    // the main jet holds; side jets spit in short pulses
    tube(S, 'goo', { lo: !main, a, b: e, c1: c, pal: i === 0 ? ACIDV : ACID, life: total, r0: R * 0.6, r1: R * (main ? 2.4 : 1.1), cap: 0.12, taper: main ? 0.05 : 0.5, wob: [0.1 * K, 2, 20, 0.6], lobe: [4, 0.25, 0, i], flow: [1, 0.2, 0.2, -3], mask: [0, main ? 0.1 : 0.4, 0, 0], ext: [0.05, 0.5, 0, 0], glow: 0.6,
      fn: (f) => {
        if (main) { f.win(ease.in(seg(f.t, dur, total)), ease.out(seg(f.t, 0, travel))); f.ero = seg(f.t, dur - 0.1, total) * 0.8; f.u.uLobe.value.w = f.t * 10; return; }
        const per = 0.26, u = ((f.t + i * 0.09) % per) / per, h = u * 1.5;
        f.win(clamp(h - 0.5, 0, 1), f.t > dur ? 0 : clamp(h, 0, 1));
      } });
  }
  band(S, 'mist', { a, b, c1: a.clone().lerp(b, 0.5).add(V(0, 1.4 * K, 0)), pal: ACID, life: total + 0.2, r0: 0.2, r1: 1.1 * K, ext: [0.45, 0.5, 0, 0], glow: 0.6, flow: [0.6, 0.2, 0, -1.5], fn: (f, k) => { f.win(seg(k, 0.6, 1), ease.out(seg(k, 0, 0.35))); f.ero = seg(k, 0.6, 1); } });
  // spray droplets
  const ns = cnt(120 * K);
  sprites(S, ns, { life: dur + 0.6, init: (B) => { for (let i = 0; i < ns; i++) { const T = rand(0.25, 0.4), g = 12, e = b.clone().add(rdir(0.9 * D.k * K)), v = e.sub(a).divideScalar(T); v.y += 0.5 * g * T; B.add(SP.drop, a, v, { c: i % 4 ? ACID[1 + (i % 2)] : ACIDV[1], s: rand(0.05, 0.11) * K, life: T + 0.05, g, delay: rand(0, dur), str: 0.02, I: 0.8 }); } } });
  C.recoil(0.3, dur);
  await C.wait(travel);
  C.hit(); hitPost(C, b); surgeHit(C, NP.acid, b);
  ring(S, b, 2.2 * K, { pal: ACID, face: 'cam', life: 0.3 });
  for (let i = 0; i < 3; i++) S.after(i * (dur - travel) / 3, () => { goo(S, b, 16 * K, 6 * Math.sqrt(K), ACID, { dir: C.dir.clone().negate(), up: 3 }); gooCrown(S, b, 0.9 * K, 0.8 * K, ACID, { dir: C.dir.clone().negate(), life: 0.35 }); C.D.c.wobble = 0.8; });
  decal(S, NC.pool, C.dh, (D.r + 1.1) * K, [0x3a5a10, 0x8cc820, 0xe0ff60, 0xffffff], { life: 3.2, glow: 1 });
  sizzle(S, C.dh, D.r * K, 1.6); sizzle(S, C.target(), D.r * 0.7, 0.8, 30);
  fumes(S, C.dh.clone().setY(0.4), 8 * K, 0xd0f080, { r: D.r * K, s: 0.6 * K, rise: 1.8, over: 1.0, a: 0.5 });
  bubbles(C, 10 * K, ACID, { over: 1.2, y: 0.1, spread: 0.3 });
  fumes(S, C.target(), 3 * K, ACIDV[2], { r: D.r * 0.6, s: 0.45 * K, over: 0.5, a: 0.35 });
  if (G) {
    for (let i = 0; i < 4; i++) { const an = 1.6 + (i / 3) * (TAU - 3.2); S.after(i * 0.1, () => geyser(S, C.dh.clone().add(V(Math.cos(an) * (D.r + 2), 0, Math.sin(an) * (D.r + 2))), 0.55, 4.5 + (i % 2) * 1.5, 0.9, i % 2 ? ACIDV : ACID, true)); }
    S.setDim(0, 2.5);
  }
  await C.wait(dur - travel + (G ? 0.6 : 0.2));
  if (C.landed) flashD(C, ACID[1], 0.3, 0.4);
  await C.back(0.25);
}

// ---------- Sludge ----------
async function sludge(C) {
  const S = C.S, G = C.G, pal = NP.sludge, A = C.a, D = C.d, K = G ? 2.2 : 1;
  surgeOn(C, pal);
  const R = 0.7 * clamp(C.sz, 1, 1.3) * (G ? 1.9 : 1), ch = G ? 0.65 : 0.35, fly = G ? 0.6 : 0.5;
  const src = G ? C.at(0.5, 0, A.h + R + 1.2) : C.mouth().addScaledVector(C.dir, R * 0.8);
  const dst = C.front(0.2).setY(Math.max(D.cy, R * 0.8));
  const ctl = src.clone().lerp(dst, 0.5).add(V(0, (G ? 5 : 4.5) * clamp(C.sz, 1, 1.3), 0));
  if (G) close(C, C.A, 5, { lift: 1.5, fov: 48 }); else close(C, C.A, Math.max(2, A.r + 1.4), { lead: 0.9, ang: 1.0 });
  C.play('charge', ch); snd('water');
  const pos = src.clone();
  const glob = shape(S, 'goo', NG.blob(), { pal, life: ch + fly + 0.1, flow: [1, 0.7, 0.2, -0.4], mask: [0, 0, 0, 0], ext: [0.05, 0.6, 0, 0], wob: [0, 1, 8, 0.3], lobe: [0, 0, 0, 1], glow: G ? 0.9 : 0.6 });
  glob.mesh.scale.setScalar(0.01);
  // satellite gobs circling the mass
  const nl = G ? 4 : 2; let rad = 0.01;
  const lumps = Array.from({ length: nl }, (_, i) => shape(S, 'goo', NG.blob(), { pal, life: ch + fly + 0.1, flow: [1, 0.8, 0.2, -0.4], mask: [0, 0, 0, 0], ext: [0.05, 0.4, 0, 0], wob: [0, 1, 10, 0.4], lobe: [0, 0, 0, 1], glow: 0.5,
    fn: (f) => { const a = (i / nl) * TAU + f.t * 7; f.mesh.position.set(pos.x + Math.cos(a) * rad * 1.5, pos.y + Math.sin(a + i) * rad * 0.9, pos.z + Math.sin(a) * rad * 1.5); f.mesh.scale.setScalar(Math.max(0.01, rad * (0.22 + (i % 2) * 0.08))); } }));
  if (G) { for (let i = 0; i < 6; i++) { const an = (i / 6) * TAU, g0 = C.home.clone().add(V(Math.cos(an) * 4, 0, Math.sin(an) * 4)); tube(S, 'goo', { lo: true, a: g0, b: src, c1: g0.clone().lerp(src, 0.5).setY(src.y), pal, life: ch, r: 0.25, taper: 0.6, cap: 0.3, fn: (f, k) => f.win(clamp(k * 1.8 - 0.8, 0, 1), clamp(k * 1.8, 0, 1)) }); } decal(S, NC.pool, C.home, 4, pal, { life: 2 }); }
  await C.windup(ch, 0.5, (k, t) => { rad = Math.max(0.01, R * outBack(t)); glob.mesh.position.copy(pos); const w = Math.sin(t * 18) * 0.1; glob.mesh.scale.set(rad * (1 + w), rad * (1 - w), rad); });
  C.play('shoot', 0.7); C.lunge(1.2); snd('whoosh');
  wide(C, ctl.y * 0.5 + src.y * 0.5 + R * 1.5 + (G ? 1 : 0.3), { bias: 0.55, extra: G ? 3 : 0 });
  tube(S, 'goo', { lo: !G, a: src, b: dst, c1: ctl, pal, life: fly + 0.25, r0: R * 0.15, r1: R * 0.7, taper: 0.7, cap: 0.15, wob: [R * 0.2, 2, 10, 0.6], mask: [0, 0.3, 0, 0], flow: [1, 0.25, 0, -1.5], fn: (f) => { const h = seg(f.t, 0, fly); f.win(clamp(h - 0.35 + seg(f.t, fly, fly + 0.25) * 0.35, 0, 1), h); } });
  const drip = sprites(S, 80, { life: fly + 1.2 });
  S.emit(fly, 50 * Math.sqrt(K), () => drip.B.add(SP.drop, pos.clone().add(rdir(R * 0.6)), rdir(1.5), { c: pal[1], s: rand(0.06, 0.12) * Math.sqrt(K), life: 1.1, g: 14, floor: true, str: 0.02 }));
  C.recoil(0.4, 0.4);
  await C.tw(fly, (k) => {
    qbez(src, ctl, dst, k, pos); qbez(src, ctl, dst, Math.min(1, k + 0.02), _d).sub(pos); if (_d.lengthSq() < 1e-6) _d.copy(C.dir);
    glob.mesh.position.copy(pos); glob.mesh.lookAt(_n.copy(pos).add(_d)); glob.mesh.scale.set(R * 0.92, R * 0.92, R * 1.2);
  }, ease.lin);
  glob.kill(); lumps.forEach((l) => l.kill());

  C.hit(); snd('water');
  const E = K * clamp(D.k, 0.95, 1.3);
  S.post({ ab: 0.4, blur: 0.3, shock: 0.6 * K, at: dst }); S.shake(0.6); S.grassWave(C.dh, 6 * K, 0.7);
  surgeHit(C, pal, dst);
  ring(S, dst, 2.4 * E, { pal, face: 'cam', life: 0.3, glow: 0.6 });
  gooArms(S, dst, G ? 9 : 6, 2.2 * E, 0.24 * E, pal, { life: 0.65 });
  goo(S, dst, 40 * Math.sqrt(K), 7 * Math.sqrt(K), pal, { up: 4, s: 0.1 * Math.sqrt(K) });
  gooCrown(S, C.dh, (D.r + 1.2) * E, 1.3 * E, pal, { life: 0.8 });
  decal(S, NC.splat, C.dh, (D.r + 2) * (G ? 1.8 : 1), pal, { life: 4, glow: 0.6, grow: 0.2 });
  // heavy gobs that land and sit in the mess
  const ng = G ? 14 : 7, gobs = Array.from({ length: ng }, (_, i) => { const a = (i / ng) * TAU + rand(0.5), d = (D.r + rand(0.3, 1.6)) * (G ? 1.8 : 1); return { e: V(C.dh.x + Math.cos(a) * d, 0, C.dh.z + Math.sin(a) * d), s: rand(0.35, 0.7) * Math.sqrt(E), T: rand(0.3, 0.5), h: rand(0.6, 1.6) }; });
  props(S, 'ball', 'chitin', ng, { life: 2.6, fn: (P, t, k) => gobs.forEach((g, i) => {
    const u = seg(t, 0, g.T); _p.lerpVectors(dst, g.e, u); _p.y += Math.sin(Math.PI * u) * g.h;
    const land = seg(t, g.T, g.T + 0.5), sq = u < 1 ? 1 : 0.45 + Math.sin(land * 12) * 0.15 * (1 - land), out = 1 - ease.in(seg(k, 0.75, 1));
    P.put(_p, _q.identity(), _s.set(g.s * (u < 1 ? 1 : 1.4) * out, g.s * sq * out, g.s * (u < 1 ? 1 : 1.4) * out), 0x5a1c8c, 0x6a249e, 0, 0, i, 0, 0.03);
  }) });
  // sticky strands sagging off the target
  if (C.landed) {
    const ns = 5, st = Array.from({ length: ns }, (_, i) => { const a = (i / ns) * TAU + rand(0.6); return { a: V(Math.cos(a) * D.r * 0.6, D.h * rand(0.4, 0.7), Math.sin(a) * D.r * 0.6), b: V(C.dh.x + Math.cos(a) * (D.r + 0.8), 0, C.dh.z + Math.sin(a) * (D.r + 0.8)) }; });
    const top = V();
    strands(S, 'flesh', ns, { segs: 16, sides: 8, pal, life: 1.3, glow: 0.3, fn: (B, t, k) => st.forEach((s, i) => { top.copy(C.D.c.obj.position).add(s.a); top.y -= seg(k, 0.5, 1) * s.a.y; B.set(i, (u, out) => { out.lerpVectors(top, s.b, u); out.y -= Math.sin(Math.PI * u) * 0.4; return (0.03 + 0.08 * Math.abs(u * 2 - 1) ** 2) * env(k, 0.1, 0.4) * clamp(D.k, 0.9, 1.5); }); }) });
  }
  bubbles(C, 14 * K, pal, { over: 1.8, y: 0.1, r: D.r + 1, k: Math.sqrt(K) });
  fumes(S, C.dh.clone().setY(0.5), 5 * K, 0xb080d8, { r: D.r + 0.5, s: 0.6 * Math.sqrt(K), over: 1, a: 0.35 });
  if (G) { geyser(S, C.dh, 1.4, 9, 1.2, pal); S.setDim(0, 2.5); }
  await C.wait(G ? 0.9 : 0.4);
  await C.back(0.2);
}

export const POISON = { poisonsting, acid, sludge };
