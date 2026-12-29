import { ring, groundRing, glowAt, sparks, groundPatch } from '../../kit.js';
import { band, props, sprites } from './core.js';
import { V, TAU, cnt, seg, rdir, ease, clamp, lerp, rand, SH, SP, NC, snd, NP, Q, qbez, env, outBack, camRight, wide, two, close, surgeOn, burst, motes, decal, zaps } from './common.js';

const _p = V(), _q = Q();

// A miss shows up as the defender sidestepping right after C.hit().
async function statusHit(C) { C.hit(); await C.wait(0.07); return C.D.c.obj.position.distanceTo(C.dh) < 0.05; }

// ---------- Sleep Powder ----------
async function sleeppowder(C) {
  const S = C.S, G = C.G, pal = NP.sleep, A = C.a, D = C.d, K = G ? 1.7 : 1;
  surgeOn(C, pal); if (!G) S.setDim(0.3, 4);
  const top = D.h + (G ? 2.6 : 1.2);
  wide(C, top + 1, { bias: 0.5, back: 0.35, extra: 1.5 });
  C.play('shoot', 0.8, C.A, { windup: true });
  const src = C.home.clone().setY(A.h * 0.85), sky = C.dh.clone().setY(top);
  // a drowsy sway shakes the powder loose
  motes(S, src, 16 * K, pal, { r: A.r, sp: 1.5, s: 0.16, up: 1.5, over: 0.3 });
  snd('rustle');
  await C.tw(0.3, (k, t) => { C.o.rotation.z = Math.sin(t * TAU * 2) * 0.1 * Math.sin(t * Math.PI); }, ease.lin);
  C.o.rotation.z = 0; snd('psychic');
  // lazy ribbons drifting up and over
  const nr = G ? 6 : 3, drift = 0.55;
  for (let i = 0; i < nr; i++) {
    const o = (i - (nr - 1) / 2) * 1.3 * K;
    const c1 = src.clone().lerp(sky, 0.3).add(V(o * 1.5, 1.6 * K, 0)), c2 = src.clone().lerp(sky, 0.75).add(V(-o, 1.2 * K, 0));
    band(S, 'mist', { a: src, b: sky.clone().add(V(o * 0.6, 0, 0)), c1, c2, pal, life: 1.3, r0: 0.35 * K, r1: 1.0 * K, taper: 0.3, cap: 0.3, wob: [0.3, 1.5, 4, 0], flow: [0.6, 0.18, 0.05, -0.6], mask: [1, 0.5, 0.4, 0], ext: [0.85, 1, 0, 0], glow: 0.6,
      fn: (f) => { const u = seg(f.t, i * 0.06, 1.2); const h = ease.out(u) * 1.7; f.win(clamp(h - 0.8, 0, 1), clamp(h, 0, 1)); f.ero = seg(u, 0.6, 1); } });
  }
  const N = cnt(70 * K), M = Array.from({ length: N }, (_, i) => ({ d: rand(0, 0.4), c: src.clone().lerp(sky, 0.5).add(V(rand(-2.5, 2.5) * K, rand(1, 2.8), 0)), e: sky.clone().add(rdir(D.r + 0.8 * K)), s: rand(0.07, 0.22), col: i % 4 ? pal[1 + (i % 2)] : 0xe0b0ff, ph: rand(6) }));
  sprites(S, N, { life: drift + 0.4, fn: (B, t) => { for (const m of M) { const u = (t - m.d) / drift; if (u <= 0 || u >= 1) continue; qbez(src, m.c, m.e, u, _p); _p.y += Math.sin(u * 8 + m.ph) * 0.25; B.put(m.s > 0.1 ? SP.mote : SP.flake, _p, m.s * env(u, 0.1, 0.2), m.col, 1, 1.2); } } });
  await C.wait(drift);
  close(C, C.D, Math.max(D.h * 0.8, (top + (G ? 3.5 : 1.6)) * 0.6), { h: 0.8, lift: 0.2 });

  // a soft canopy that snows glitter down
  const W = (D.r + 0.9) * K, fall = 1.5;
  const cs = 0.75 * K * clamp(D.k, 0.9, 1.4);
  for (let i = 0, n = cnt(10 * K); i < n; i++) { const a = (i / n) * TAU, rr = i % 3 ? W * 0.65 : W * 0.2; S.P.add(SH.puff, sky.clone().add(V(Math.cos(a) * rr, rand(-0.1, 0.35), Math.sin(a) * rr)), V(Math.cos(a) * 0.4, -0.15, Math.sin(a) * 0.4), { c: [0xc8c0ff, 0xe0c8ff, 0xb8d0ff][i % 3], s: cs * 0.5, s1: cs * rand(1, 1.4), grow: 1, life: fall * rand(0.85, 1.1), a: 0.8, spin: rand(-0.5, 0.5), delay: i * 0.02 }); }
  for (let i = 0; i < 3; i++) band(S, 'mist', { face: false, a: sky, b: C.dh.clone().setY(0.1), pal, life: 1.4, r: 0.45 * K, taper: 0.4, cap: 0.4, round: 0, hel: [W * 0.8, W, 0.9, i * 2.1], ext: [0.55, 1, 0, 0], glow: 0.6, mask: [1, 0.5, 0.4, 0], fn: (f, k) => { f.u.uHel.value.w = i * 2.1 + f.t * 2.5; f.win(seg(k, 0.4, 1), ease.out(seg(k, 0, 0.6))); f.ero = seg(k, 0.5, 1); } });
  burst(S, 90 * K, 2.4, (B, i) => { const a = rand(TAU), r = W * Math.sqrt(rand()); B.add(i % 3 ? SP.mote : SP.flake, V(C.dh.x + Math.cos(a) * r, top + rand(-0.3, 0.5), C.dh.z + Math.sin(a) * r), V(0, -top / 1.3 * rand(0.8, 1.2), 0), { c: i % 5 ? pal[1 + (i % 2)] : 0xf0b8ff, s: i % 3 ? rand(0.12, 0.24) : rand(0.06, 0.1), life: 1.4, wob: 2.5, delay: rand(0, 0.9), floor: true, I: 1.1 }); });
  for (let i = 0; i < cnt(14 * K); i++) S.P.add(SH.glint, V(C.dh.x + rand(-W, W), rand(0.4, top), C.dh.z + rand(-W, W)), V(0, -0.6, 0), { c: pal[2], s: rand(0.15, 0.3), life: 0.6, delay: rand(0, 1.2), I: 1.4 });
  if (G) {
    const moon = sky.clone().add(V(-1, 1.3, 0)).addScaledVector(C.dir, 1.2);
    sprites(S, 1, { life: 1.8, fn: (B, t, k) => B.put(SP.moon, moon, 2.2 * outBack(seg(t, 0, 0.4)), 0xffe9a0, env(k, 0.1, 0.3), 1.2, -0.3 + Math.sin(t * 2) * 0.1) });
    decal(S, NC.bloom, C.dh, W + 2, pal, { life: 1.8, glow: 0.8 });
    for (let i = 0; i < 3; i++) S.after(i * 0.2, () => groundRing(S, C.dh, 5 + i * 2, { pal, life: 0.9, w: 0.15 }));
  }
  await C.wait(0.15);
  const ok = await statusHit(C);
  if (ok) {
    const rt = camRight(S), o = C.D.c.obj;
    const m = G ? 6 : 3;
    sprites(S, m, { life: 2.2, top: true, init: (B) => { for (let i = 0; i < m; i++) B.add(SP.z, C.dh.clone().setY(D.h + 0.1).addScaledVector(rt, D.r * 0.4 + (G ? (i % 2 ? -1.5 : 0.5) : 0)), rt.clone().multiplyScalar(0.7).setY(1.1), { c: i % 2 ? 0x90b0ff : 0xb8a0ff, s: (0.28 + (i % 3) * 0.08) * clamp(D.k, 0.9, 1.5) * (G ? 1.5 : 1), s1: (0.4 + (i % 3) * 0.1) * clamp(D.k, 0.9, 1.5) * (G ? 1.5 : 1), life: 1.3, delay: i * (0.8 / m), rot: -0.25 + (i % 2) * 0.3, pop: true, att: 0.2, wob: 1, I: 0.6 }); } });
    glowAt(S, C.dh, W + 1, { pal, ground: true, life: 1.2, glow: 0.3 });
    C.dFlash = true;
    await C.tw(G ? 1.0 : 0.75, (k, t) => { const e = Math.sin(Math.PI * t); o.rotation.z = Math.sin(t * TAU * 1.5) * 0.12 * e; o.scale.set(C.D.s * (1 + 0.04 * e), C.D.s * (1 - 0.08 * e), C.D.s * (1 + 0.04 * e)); C.D.c.flash?.(pal[1], 0.2 * e); }, ease.lin);
    C.D.c.flash?.();
  } else await C.wait(0.4);
  S.setDim(0, 3);
}

// ---------- Stun Spore ----------
async function stunspore(C) {
  const S = C.S, G = C.G, pal = NP.stun, A = C.a, D = C.d, K = G ? 1.6 : 1;
  surgeOn(C, pal);
  if (G) wide(C, 5, { extra: 2 }); else two(C, { d: 1, bias: 0.5 });
  C.play('shoot', 0.7, C.A, { windup: true });
  const src = C.home.clone().setY(A.h * 0.8), dst = C.target();
  // three sharp shakes, each coughing out a cluster
  const puffs = G ? 5 : 3, gap = 0.13, fly = 0.42;
  const per = cnt(G ? 14 : 11), N = per * puffs;
  const M = Array.from({ length: N }, (_, i) => {
    const w = Math.floor(i / per), off = rdir(0.7 * K), lane = (w % 2 ? 1 : -1) * (0.6 + w * 0.3) * K;
    return { d: 0.12 + w * gap + rand(0, 0.06), a: src.clone().addScaledVector(off, 0.5), c: src.clone().lerp(dst, 0.5).add(V(lane * 2, 1.5 + (w % 3) * 0.6 * K, 0)).add(off), e: dst.clone().addScaledVector(off, 1.3 * D.k), s: rand(0.14, 0.26) * (G ? 1.4 : 1), col: pal[1 + (i % 2)], ph: rand(6), sp: rand(-8, 8) };
  });
  sprites(S, N, { life: 0.2 + puffs * gap + fly, fn: (B, t) => {
    for (const m of M) {
      const u = (t - m.d) / fly; if (u <= 0 || u >= 1) continue;
      // stuttering advance
      const st = u * 4, j = (Math.floor(st) + ease.out(st % 1)) / 4;
      qbez(m.a, m.c, m.e, lerp(u, j, 0.6), _p);
      B.put(SP.spore, _p, m.s * outBack(seg(u, 0, 0.2)), m.col, 1, 0.8, m.ph + t * m.sp);
    }
  } });
  for (let w = 0; w < puffs; w++) S.after(0.12 + w * gap, () => {
    snd('pop');
    for (let i = 0; i < 3; i++) S.P.add(SH.puff, src.clone().add(rdir(0.3)), rdir(2).addScaledVector(C.dir, 2).setY(rand(0.5, 2)), { c: i % 2 ? 0xffd860 : 0xffc030, s: 0.25 * K, s1: 0.55 * K, grow: 1, life: 0.5, drag: 4, a: 0.7, spin: 1 });
    sparks(S, src, 8, 7, { pal, g: 0 });
  });
  if (G) mushrooms(C, Array.from({ length: 6 }, (_, i) => C.at(1.5 + (i / 5) * (C.dist - 3), -1.8 - (i % 2) * 1.2)), 0.65, 1.2);
  await C.tw(0.12 + fly, (k, t) => { const hop = Math.abs(Math.sin(t * Math.PI * 3)); C.o.position.y = hop * 0.3; C.lunge(hop); }, ease.lin);
  C.o.position.y = 0; C.lunge(0);
  await C.wait(0.08);
  close(C, C.D, (D.r + 1.0) * (G ? 1.8 : 1.15), { h: 0.4 });

  for (let w = 0; w < puffs; w++) S.after(w * gap, () => {
    const q = dst.clone().add(rdir(D.r * 0.6));
    for (let i = 0; i < 3; i++) S.P.add(SH.puff, q, rdir(3 * K), { c: i % 2 ? 0xffd860 : 0xffc030, s: 0.3 * K, s1: 0.7 * K * clamp(D.k, 0.9, 1.4), grow: 1, life: 0.7, drag: 4, a: 0.6, spin: 1 });
    ring(S, q, 1.3 * K * D.k, { pal, face: 'cam', life: 0.25, w: 0.2 });
  });
  burst(S, 40 * K, 2.2, (B, i) => B.add(SP.spore, dst.clone().add(rdir(D.r * 0.7)), rdir(rand(2, 5) * K), { c: pal[1 + (i % 2)], s: rand(0.07, 0.15) * (G ? 1.4 : 1), s1: 0.05, life: rand(1, 1.7), drag: 3, g: 0.4, wob: 6, spin: rand(-6, 6), delay: rand(0, 0.4), I: 0.7 }));
  groundPatch(S, C.dh, (D.r + 1) * K, [0xc88a20, 0xf0c040, 0, 0], { a: 0.5, life: 2.5 });
  if (G) { mushrooms(C, Array.from({ length: 7 }, (_, i) => { const a = 1.2 + (i / 6) * (TAU - 2.4), r = D.r + 2.2 + (i % 2); return V(C.dh.x + Math.cos(a) * r, 0, C.dh.z + Math.sin(a) * r); }), 0.75, 1.8); S.post({ flash: 0.2, col: pal[2], shock: 0.8, at: dst }); }
  const ok = await statusHit(C);
  if (ok) {
    snd('electric'); C.dFlash = true;
    const dur = G ? 1.0 : 0.75, R = D.r + 0.2;
    const around = () => { const a = rand(TAU); return V(C.dh.x + Math.cos(a) * R, rand(0.15, 1) * D.h, C.dh.z + Math.sin(a) * R); };
    zaps(S, G ? 9 : 5, dur + 0.3, pal, () => { const a = around(), b = around(); return [a, b.lerp(a, 0.3)]; }, { w: 0.06 * K * clamp(D.k, 0.9, 1.4), amp: 0.5 });
    burst(S, 8 * K, dur + 0.3, (B) => B.add(SP.zap, around(), null, { c: pal[2], s: 0.45 * K * clamp(D.k, 0.9, 1.4), life: 0.25, rot: rand(-1.2, 1.2), delay: rand(0, dur), I: 1.2 }), { top: true });
    if (G) zaps(S, 5, dur, pal, () => [dst.clone().setY(D.h), C.dh.clone().add(V(rand(-4, 4), 0.05, rand(-4, 4)))], { w: 0.08, amp: 0.3, depthTest: true });
    const o = C.D.c.obj; let tick = -1, jx = 0;
    await C.tw(dur, (k, t) => {
      const n = Math.floor(t * 14);
      if (n !== tick) { tick = n; const on = n % 3 !== 2 && t < 0.95; jx = on ? rand(-0.08, 0.08) : 0; C.D.c.flash?.(pal[1], on ? 0.35 : 0); if (n % 5 === 0) sparks(S, around(), 6, 8, { pal, g: 2 }); }
      o.rotation.z = jx * 1.2; o.position.y = Math.abs(jx) * 0.8;
    }, ease.lin);
    o.rotation.z = 0; o.position.y = 0; C.D.c.flash?.();
  } else await C.wait(0.4);
  S.setDim(0, 3);
}

// Spore-puffing mushrooms for the Surge version.
function mushrooms(C, spots, s, life) {
  const S = C.S, n = spots.length, F = spots.map((p, i) => ({ p, d: i * 0.05, s: s * rand(0.8, 1.3), popped: false }));
  const g = (f, t) => outBack(seg(t, f.d, f.d + 0.25)) * (1 - ease.in(seg(t, life - 0.3, life)));
  const sc = V();
  props(S, 'stem', 'chitin', n, { life, fn: (P, t) => F.forEach((f) => P.put(f.p, _q.identity(), f.s * 0.9 * g(f, t), 0xe8d8b8, 0xfff4e0)) });
  props(S, 'cap', 'cap', n, { life, fn: (P, t) => F.forEach((f, i) => {
    const k = g(f, t), u = t - f.d - 0.25, sq = u > 0 ? Math.sin(u * 25) * 0.2 * Math.exp(-u * 5) : 0;
    if (u > 0 && !f.popped) { f.popped = true; burst(S, 8, 1.2, (B) => B.add(SP.spore, f.p.clone().setY(f.s * 1.3), rdir(3).setY(rand(2, 5)), { c: NP.stun[1], s: 0.16, s1: 0.08, life: 1.1, drag: 2.5, spin: 5 })); }
    P.put(_p.copy(f.p).setY(f.s * 0.8 * k), _q.identity(), sc.set(1 + sq, 1 - sq, 1 + sq).multiplyScalar(f.s * 1.4 * k), 0xf08a18, 0xffc030, 0.3, 0, i * 0.37);
  }) });
}

export const POWDER = { sleeppowder, stunspore };
