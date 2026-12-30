import { ring, groundRing, star, flare, sparks, gather, dust, leaves, slash, streak } from '../../../kit.js';
import { ribbon, R as RB, PROF, basis, line, helix as rhelix } from '../../mind/ribbons.js';
import { wave, arcs, burst as jag, glintLine } from '../../mind/cards.js';
import { cleave, lines } from '../../brawl/kit.js';
import { bolt } from '../../earth/bolt.js';
import { stormCloud } from '../../earth/shapes.js';
import { debris } from '../../earth/common.js';
import { sprites, SP } from '../../nature/core.js';
import { V, TAU, cnt, seg, rdir, ease, clamp, lerp, rand, SH, snd, SPAL, hull, body, shotA, shot2, dolly, env, qbez, around, zk, flashA, flashD, charge, strike, overcast, facing, scrAng, camUp, _p, _d } from './common.js';
import { SK, SV, scard, vol } from './mats.js';

const FEATHER = [0xfff6e6, 0xe8dcc8, 0xc8d8f0];

// ---------- Air Slash: crescents of compressed air ----------
function airBlade(C, a, c, b, r, fly, tiltA, pal, onHit) {
  const S = C.S, thru = 0.16, life = fly + thru, dir = b.clone().sub(c).normalize(), end = b.clone().addScaledVector(dir, 5);
  const pos = (t, out) => (t <= fly ? qbez(a, c, b, t / fly, out) : out.lerpVectors(b, end, (t - fly) / thru));
  const q = V(), q2 = V();
  for (let i = 0; i < 2; i++) scard(S, SK.blade, a, r, { pal, life, glow: 1, order: 22 - i, depthTest: false, fn: (f) => {
    const t = Math.max(0, f.t - i * 0.025);
    pos(t, q); pos(t + 0.01, q2); _d.subVectors(q2, q).normalize();
    const ang = scrAng(S, _d), g = ease.out(seg(f.t, 0, 0.1));
    f.mesh.position.copy(q); f.mesh.quaternion.copy(S.cam.quaternion); f.mesh.rotateZ(ang);
    // turn the crescent about its line of flight so each cut has its own slant
    f.mesh.rotateX(tiltA); f.mesh.translateX(-r * 0.3);
    f.mesh.scale.set(r * 1.1 * g + 0.01, r * 1.25 * g + 0.01, 1);
    f.ero = seg(f.t, fly, life); f.op = (i ? 0.25 / i : 1) * (1 - seg(f.t, fly + thru * 0.4, life));
  } });
  const { X, Y } = basis(a, b);
  for (const s of [-1, 0, 1]) {
    const off = Y.clone().multiplyScalar(Math.cos(tiltA) * s * r * 0.8).addScaledVector(X, Math.sin(tiltA) * s * r * 0.8);
    ribbon(S, (u, out) => qbez(a, c, b, u, out).addScaledVector(off, 0.4 + 0.6 * u), { st: s ? RB.air : RB.line, pal, w: s ? 0.16 * r : 0.07 * r, life: fly + 0.25, n: 24, I: 0.7, fn: (rb, k, t) => { const h = t / fly; rb.b = h; rb.a = h - 0.6; rb.ero = seg(t, fly, fly + 0.25); } });
  }
  S.after(fly, () => onHit(b, tiltA));
}

async function airslash(C) {
  const S = C.S, G = C.G, pal = SPAL.air, A = C.a, D = C.d, z = zk(C), K = G ? 1.2 : 1;
  charge(C, pal, 0.2);
  const ch = 0.32, fly = 0.26, n = G ? 6 : 3, gap = G ? 0.09 : 0.14, r = 1.2 * z * K;
  shotA(C, { pad: 1.2, lift: 0.8 });
  C.play('charge', ch); snd('whoosh');
  arcs(S, () => C.mid(), (A.r + 1.3) * K, { pal, life: ch + 0.1, n: 3, spin: 14, w: 0.06, r0: 1.3 });
  gather(S, () => C.mid(), 18, 2.5 * K, { pal, over: 0.15 });
  dust(S, C.home, 6, { sp: 4 });
  await C.windup(ch, 0.4, (k) => { C.o.position.y = 0.6 * k; flashA(C, pal[2], 0.15 * k); });
  flashA(C);
  C.play('shoot', 0.8); C.lunge(1.2);
  shot2(C, { pts: [C.at(C.dist / 2, 0, 3.2 * K + 1), ...hull(C.dh, 2.2 * K, 0, D.h + 1.5 * K)], yaw: 1.25, fov: 44 });
  const src = C.mid().addScaledVector(C.dir, Math.min(A.r, 1.6) + 0.4), sd = facing(C);
  const E = clamp(D.k, 0.95, 1.5) * K;
  const tilts = [0.5, -0.6, 0.05, 1.0, -1.0, 0.3, -0.3];
  for (let i = 0; i < n; i++) S.after(i * gap, () => {
    const last = i === n - 1, s = i % 2 ? 1 : -1, b = C.target().add(last ? V() : V(0, (s * 0.25) * D.h, 0));
    const c = src.clone().lerp(b, 0.5).add(V(last ? 0 : s * 2.2 * K, last ? 0.4 : (i % 2 ? -0.3 : 1.8) * K, 0));
    snd('whoosh');
    slash(S, src, 1.4 * K, { pal, roll: (sd > 0 ? 0 : Math.PI) + tilts[i] * sd, w: 0.25, span: 2, life: 0.25 });
    airBlade(C, src.clone(), c, b, r * (last ? 1.3 : 1), fly, tilts[i], pal, (p, tl) => {
      const ang = Math.PI / 2 + tl * 1.3 + (i % 2 ? 0.3 : -0.3);
      cleave(S, p, (last ? 2.8 : 1.9) * E, (last ? 0.22 : 0.13) * E, ang, { pal, life: 0.4 });
      sparks(S, p, 14, 14, { pal, dir: C.dir, spread: 0.7 });
      if (!C.fired) strike(C, p, pal, 1.1);
      if (C.landed) C.D.c.wobble = 1;
      if (!last) { star(S, p, 0.9 * E, { pal, life: 0.16, glow: 0.6 }); snd('hit'); return; }
      snd('bighit'); S.shake(0.8); S.post({ ab: 0.4, shock: 0.6, at: p });
      cleave(S, p, 2.6 * E, 0.18 * E, ang + 1.4, { pal, life: 0.4 });
      jag(S, p, 1.7 * E, { pal, life: 0.25 });
      wave(S, p, 3 * E, { pal, face: C.dir, life: 0.4, w: 0.06 });
      leaves(S, p, 12 * K, 7, { sh: SH.feather, cols: FEATHER, s: 0.2 });
      dust(S, C.dh, 8, { dir: C.dir, sp: 7 });
      for (let j = 0; j < 6; j++) { const o = rdir(1.5 * E); streak(S, p.clone().add(o), p.clone().addScaledVector(o, 2).addScaledVector(C.dir, 5), { pal, r: 0.08, life: 0.35, len: 0.6 }); }
    });
  });
  await C.tw(fly + (n - 1) * gap, (k, t) => { C.o.position.y = 0.6 + Math.sin(t * 18) * 0.06; }, ease.lin);
  if (G) {
    // a cross of giant cuts
    for (let i = 0; i < 4; i++) S.after(i * 0.07, () => { cleave(S, C.target(), 5, 0.3, i * 0.8 + 0.4, { pal, life: 0.45 }); S.shake(0.7); snd('whoosh'); });
    arcs(S, C.target(), 4.5, { pal, life: 0.6, n: 4, spin: 12, w: 0.07 });
    S.setDim(0, 3);
  }
  await C.wait(G ? 0.5 : 0.2);
  await C.back(0.28);
}

// ---------- Hurricane: a towering storm funnel ----------
function funnel(S, follow, r, h, dur, pal, o = {}) {
  const top = r * (o.flare ?? 2.9), st = { g: 0, lit: 0 };
  const rad = (u) => lerp(r, top, u ** 1.3);
  for (let i = 0; i < 2; i++) vol(S, SV.funnel, { pal, r, life: dur, glow: 0.6, order: 10 + i, b: [top, h, r * 0.7, 1.3], c: [i ? 0.45 : 0.8, i ? 1.6 : 1.1, 0, 0], fn: (f, k, dt) => {
    if (!i) { st.g = ease.out(seg(f.t, 0, 0.35)); st.lit = Math.max(0, st.lit - dt * 5); }
    const q = follow(), out = seg(k, 0.78, 1), s = (i ? 0.7 : 1) * (0.3 + 0.7 * st.g) * (1 + out * 0.4);
    f.mesh.position.set(q.x, 0, q.z); f.A.w = r * s; f.B.x = top * s; f.B.y = h * (0.3 + 0.7 * st.g);
    f.C.z = st.lit; f.ero = (i ? 0.2 : 0) + out * 0.9; f.op = 1 - out * out;
  } });
  const n = o.n ?? 6;
  for (let i = 0; i < n; i++) {
    const u0 = rand(0, 0.6), span = rand(0.3, 0.5), ph = i * 2.4, w = rand(9, 13);
    ribbon(S, (u, out, rb) => { const y = Math.min(1, u0 + u * span), a = ph + u * 7 + rb.t * w, rr = rad(y) * (1.15 + 0.1 * (i % 3)) * (0.3 + 0.7 * st.g), q = follow(); return out.set(q.x + Math.cos(a) * rr, y * h * (0.3 + 0.7 * st.g), q.z + Math.sin(a) * rr); },
      { st: i % 3 ? RB.air : RB.line, pal: i % 3 ? [0, 0x6a7cac, 0xa8bce4] : SPAL.air, w: (i % 3 ? 0.4 : 0.07) * (r / 0.9), life: dur, n: 40, prof: PROF.leaf, I: 0.6, fn: (rb, k) => { rb.b = st.g; rb.op = (i % 3 ? 0.55 : 0.45) * (1 - seg(k, 0.75, 1)); } });
  }
  // the storm's eye churns overhead
  const cap = V().copy(follow()).setY(h * 0.95);
  S.task(dur, () => cap.copy(follow()).setY(h * 0.95));
  if (!o.small) st.cloud = stormCloud(S, cap, top * 1.25, dur, [0, 0x90a8ff]);
  scard(S, SK.cyclone, follow, () => top * 1.5, { pal, z: 3, face: 'ground', life: dur, order: 4, glow: 0.3, fn: (f, k) => { f.op = 0.7 * st.g * (1 - seg(k, 0.7, 1)); } });
  const ctr = { x: 0, z: 0 }; S.task(dur, () => { const q = follow(); ctr.x = q.x; ctr.z = q.z; });
  for (let i = 0, N = cnt(o.bits ?? 40); i < N; i++) {
    const orb = { get x() { return ctr.x; }, get z() { return ctr.z; }, r: r * 1.3, r1: top * rand(0.8, 1.3), a: rand(TAU), w: rand(8, 12) };
    S.P.add(i % 3 ? SH.leaf : SH.shard, V(ctr.x, rand(0.1, h * 0.3), ctr.z), V(0, rand(2, 6) * (h / 7), 0), { orb, c: i % 3 ? [0x7cc043, 0xa8d84a, 0x4f9a3a][i % 3] : 0x8a7a68, s: rand(0.14, 0.26), s1: 0.2, life: dur * rand(0.6, 0.95), spin: rand(-12, 12), I: 0.05 });
  }
  S.emit(dur * 0.8, 16, () => dust(S, follow(), 1.4, { r: r * 1.4, sp: 5, s: 0.6 * (r / 0.9), a: 0.35, life: 0.7, c: 0xa8b0c4 }));
  return st;
}

async function hurricane(C) {
  const S = C.S, G = C.G, pal = SPAL.gale, A = C.a, D = C.d, K = G ? 1.35 : 1;
  const ch = 0.45, run = 0.45, holdT = G ? 1.0 : 0.9, total = ch + run + holdT;
  const r = clamp(D.r * 1.0, 1.05, 1.8) * (G ? 1.2 : 1), H = Math.max(6.8, D.h + 4) * (G ? 1.25 : 1);
  charge(C, SPAL.air, 0.6); S.setVig(0.45);
  overcast(C, total + 0.7, [0x1a2038, 0x3a4668, 0x6a7898, 0xd0e0ff], { alpha: 0.8 });
  shotA(C, { pad: 1.6, lift: 1.5, fov: 48, pitch: -0.05 });
  C.play('charge', ch); snd('whoosh');
  for (let i = 0; i < 5; i++) ribbon(S, (u, out, rb) => { const a = i * 1.26 + u * 5 + rb.t * 12, rr = (A.r + 1.8 - u) * K; return out.set(C.home.x + Math.cos(a) * rr, u * (A.h + 1.5), C.home.z + Math.sin(a) * rr); }, { st: RB.air, pal: SPAL.air, w: 0.35, life: ch + 0.3, n: 32, prof: PROF.leaf, win: 0.8 });
  leaves(S, C.mid(), 10, 5, { sh: SH.feather, cols: FEATHER, s: 0.2 });
  // driving rain across the whole field
  const mid = C.at(C.dist / 2);
  S.emit(total, 160 * K, () => S.P.add(SH.spark, _p.set(mid.x + rand(-8, 8), rand(6, 10), mid.z + rand(-10, 10)), _d.copy(C.dir).multiplyScalar(10).setY(-22), { c: 0xb0c8f0, c2: 0xb0c8f0, s: 0.02, s1: 0.02, life: 0.4, str: 0.035, I: 0.5, a: 0.55 }));
  await C.tw(ch, (k, t) => { C.o.position.y = 1.0 * k; C.lunge(Math.sin(t * 14) * 0.6); S.shake(0.1); }, ease.out);

  C.play('shoot', 1.3); C.lunge(1.2); snd('whoosh'); snd('rock');
  dolly(C, [...body(C.A, 0.6, 1), ...hull(C.dh, r * 3.4, 0, H * 1.05)], { yaw: 1.0, pitch: 0.0, fov: 50, fill: 0.98 }, { yaw: 1.2, pitch: 0.0, fov: 50, fill: 1, pts: [...body(C.A, 0.3, 1), ...hull(C.dh, r * 3.4, 0, H * 1.05)] }, run + holdT + 0.4);
  const start = C.at(Math.min(A.r, 1.8) + 1.2), pos = start.clone(), life = run + holdT + 0.35;
  const F = funnel(S, () => pos, r, H, life, pal, { n: G ? 8 : 6, bits: 40 * K });
  // gales sweeping across the field
  for (let i = 0; i < 5; i++) {
    const o = V(rand(-3, 0), rand(0.5, 5), 0), a = C.at(-2).add(o), b = C.at(C.dist + 5).add(o);
    ribbon(S, (u, out) => { out.lerpVectors(a, b, u); out.y += Math.sin(u * 6 + i) * 0.6; return out; }, { st: RB.air, pal: SPAL.air, w: 0.25, life: 0.6, delay: i * 0.2, win: 0.5, ease: ease.lin, prof: PROF.leaf, op: 0.6, I: 0.4 });
  }
  S.grassWave(C.home, 16, 1.2);
  await C.tw(run, (k) => { pos.lerpVectors(start, C.dh, k); pos.x += Math.sin(k * 5) * 1.0 * (1 - k); }, ease.io);

  const p = C.target();
  const landed = strike(C, p, SPAL.air, 1.7); snd('bighit'); S.shake(1);
  if (G) S.setDim(0.65);
  wave(S, p, 3.2 * K, { pal: SPAL.air, life: 0.4, w: 0.05 }); groundRing(S, C.dh, 6 * K, { pal: SPAL.air, life: 0.6, w: 0.12 });
  debris(S, C.dh.clone().setY(0.3), 10 * K, 6, { s: 0.15, up: 10 });
  if (G) for (const s of [-1, 1]) { const q = V(); const a0 = s > 0 ? 0 : Math.PI; S.task(holdT + 0.3, (k, dt, t) => { q.set(C.dh.x + Math.cos(a0 + t * 4) * r * 4, 0, C.dh.z + Math.sin(a0 + t * 4) * r * 4); }); funnel(S, () => q, r * 0.5, H * 0.65, holdT + 0.3, pal, { n: 4, bits: 12, small: true }); }
  for (let i = 0; i < (G ? 4 : 2); i++) S.after(0.15 + i * 0.22, () => {
    F.lit = 0.5; F.cloud.flash(0.8); const a = rand(TAU);
    bolt(S, around(C.dh, a, r * 3, H * 0.85), around(C.dh, a + 1, r * 1.5, H * 0.3), { w: 0.09 * K, life: 0.18, pal: [0x5a60e0, 0xa0b0ff, 0xe0e8ff, 0xffffff], branches: 3 });
    S.post({ flash: 0.08, col: 0xc0d0ff });
  });
  for (let i = 0; i < 4; i++) S.after(i * holdT / 4, () => { slash(S, C.mid(C.D), 2 * K * clamp(D.k, 1, 1.4), { pal: SPAL.air, roll: rand(TAU), w: 0.22, span: 2.4, life: 0.3 }); if (i % 2) snd('whoosh'); });
  const d0 = C.drot0.y;
  await C.tw(holdT, (k, t) => {
    S.shake(0.3 * K); C.lunge(1 - t * 0.5);
    if (landed) { C.D.c.obj.position.y = (G ? 4 : 2.6) * Math.sin(Math.PI * t) ** 0.8; C.D.c.obj.rotation.y = d0 + ease.io(t) * TAU * 3; C.D.c.wobble = 0.8; }
  }, ease.lin);
  C.D.c.obj.position.y = 0;
  if (landed) { dust(S, C.dh, 10, { sp: 6, s: 0.7 }); S.shake(0.6); }
  leaves(S, p.clone().setY(3), 20 * K, 8, { r: 2 });
  S.setDim(0, 3); C.camOn = false;
  await C.back(0.3);
}

// ---------- Bug Buzz: a deafening drone from spectral wings ----------
function wings(C, follow, size, life, pal) {
  const S = C.S, up = V(), back = V();
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) scard(S, SK.wing, follow, size, { pal, life, glow: 0.9, order: 8, k: i * 0.3, fn: (f, k) => {
    camUp(S, up); back.subVectors(S.cam.position, f.mesh.position).normalize();
    const g = ease.out(seg(f.t, 0, 0.2)), buzz = Math.sin(f.t * 95 + i * 2.1);
    const ang = 0.35 + i * 0.3 + buzz * 0.15;
    f.mesh.position.addScaledVector(back, -Math.min(C.a.r, 1.5) * 0.7).addScaledVector(up, C.a.h * 0.15);
    f.mesh.quaternion.copy(S.cam.quaternion); f.mesh.rotateZ(s > 0 ? ang : Math.PI - ang);
    const L = size * g + 0.01;
    f.mesh.scale.set(L, L * s * (0.8 + 0.2 * buzz), 1); f.mesh.translateX(L * 0.9);
    f.op = (i === 0 ? 0.95 : 0.35) * (1 - seg(k, 0.85, 1));
  } });
}
function swarm(S, n, life, at, o = {}) {
  const N = cnt(n), B0 = Array.from({ length: N }, (_, i) => ({ a: rand(TAU), w: rand(5, 10) * (i % 2 ? 1 : -1), r: rand(0.5, 1.2), o: rand(), ph: rand(6), s: (o.s || 0.2) * rand(0.7, 1.3) }));
  sprites(S, N, { life, fn: (B, t, k) => { const e = env(k, 0.15, 0.2); for (const b of B0) { at(b, t, _p); const a = b.a + t * b.w; _p.x += Math.cos(a) * b.r; _p.y += Math.sin(a * 1.3 + b.ph) * b.r * 0.8; _p.z += Math.sin(a) * b.r; B.put(SP.bug, _p, b.s * e, 0xe0e040, 1, 0.7, Math.sin(t * 20 + b.ph) * 0.5, k, b.ph); } } });
}
const buzzRing = (S, p, r, o = {}) => scard(S, SK.buzz, p, r, { pal: o.pal || SPAL.buzz, life: o.life || 0.4, delay: o.delay, z: o.teeth || 28, w: o.span || 0, face: o.face, order: 18, glow: 0.9, fn: (f, k) => { f.A.y = k; f.mesh.scale.setScalar((r / 0.72) * lerp(o.r0 ?? 0.3, 1, ease.out(k))); f.op = Math.min(1, k * 8) * (1 - seg(k, 0.6, 1)); } });

async function bugbuzz(C) {
  const S = C.S, G = C.G, pal = SPAL.buzz, pal2 = SPAL.buzz2, A = C.a, D = C.d, z = zk(C), K = G ? 1.45 : 1;
  charge(C, pal, 0.35);
  const ch = 0.4, travel = 0.25, dur = G ? 1.05 : 0.9, WS = clamp(Math.max(A.h, A.r * 1.5) * 0.65, 1.1, 2.1) * (G ? 1.2 : 1);
  shotA(C, { pad: WS * 1.3, lift: WS * 0.8, fov: 46, yaw: 1.9 });
  C.play('charge', ch); snd('rustle');
  wings(C, () => C.mid(), WS, ch + dur + 0.2, pal);
  for (let i = 0; i < 2; i++) buzzRing(S, () => C.mid(), (A.r + 1.0) * K, { delay: i * 0.15, pal: i % 2 ? pal2 : pal, life: 0.3 });
  swarm(S, 14 * K, ch + 0.2, (b, t, out) => out.copy(C.mid()));
  await C.tw(ch, (k, t) => { C.o.position.copy(C.home); C.o.position.x += Math.sin(t * 90) * 0.05 * k; C.o.position.y = 0.4 * k; flashA(C, pal[1], 0.2 * k); }, ease.out);
  flashA(C);

  C.play('shoot', dur); C.lunge(1); snd('electric'); snd('alert');
  const amp = 1.3 * K * clamp(D.k, 0.95, 1.4);
  shot2(C, { pts: [...hull(C.home, WS * 1.6, 0, A.h + WS), ...hull(C.dh, amp * 1.6, 0, D.cy + amp * 1.6)], yaw: 1.2, fov: 44 });
  const a = C.face(), b = C.target(), { T, X, Y } = basis(a, b);
  S.post({ ab: 0.5, blur: 0.3, at: a });
  // a cone of sawtooth pressure waves
  const nr = Math.round(dur / 0.1), q = V();
  for (let i = 0; i < nr; i++) scard(S, SK.buzz, a, 1, { pal: i % 3 === 2 ? pal2 : pal, life: travel + 0.08, delay: i * 0.1 * ((dur - 0.15) / dur), z: 18, face: T, order: 17, glow: 0.9, fn: (f, k) => {
    f.mesh.position.lerpVectors(a, b, Math.min(1.1, k * 1.25)); f.mesh.lookAt(q.copy(f.mesh.position).add(T)); f.mesh.rotateZ(i);
    f.mesh.scale.setScalar((0.35 + k * amp * 1.05) / 0.72); f.A.y = k * 0.6; f.op = 0.8 * Math.min(1, k * 6) * (1 - seg(k, 0.75, 1));
  } });
  for (let i = 0; i < 4; i++) scard(S, SK.buzz, a, 1, { pal: i % 2 ? pal2 : pal, life: 0.35, delay: i * (dur - 0.3) / 4, z: 40, w: 0.8, order: 19, fn: (f, k) => {
    const s = (1 + k * 2.2) * amp; f.mesh.position.lerpVectors(a, b, k); f.mesh.rotateZ(scrAng(S, T)); f.mesh.scale.setScalar(s); f.mesh.translateX(-s * 0.7); f.A.y = k * 0.7; f.op = Math.min(1, k * 6) * (1 - seg(k, 0.6, 1));
  } });
  // harsh square-edged waveforms
  const nw = G ? 3 : 2;
  for (let i = 0; i < nw; i++) {
    const ax = Y.clone().multiplyScalar(Math.cos(i * 1.1 - 0.6)).addScaledVector(X, Math.sin(i * 1.1 - 0.6) * 0.8).normalize();
    ribbon(S, (u, out, rb) => { const ph = (u * (14 + i * 4) - rb.t * 9 + i) % 1, saw = (ph < 0 ? ph + 1 : ph) * 2 - 1; return out.lerpVectors(a, b, u).addScaledVector(ax, saw * amp * (0.08 + 0.5 * u)); },
      { st: RB.neon, pal: i % 2 ? pal2 : pal, w: 0.07 * K, life: dur, n: 160, prof: PROF.soft, I: 1, fn: (rb, k, t) => { rb.b = seg(t, 0, travel); rb.a = seg(t, dur - 0.2, dur); } });
  }
  ribbon(S, rhelix(line(a, b), a, b, 0.3, amp, 3, 0, 20), { st: RB.air, pal, w: 0.5 * K, life: dur, n: 64, prof: PROF.soft, fn: (rb, k, t) => { rb.b = seg(t, 0, travel); rb.op = 0.6 * (1 - seg(k, 0.8, 1)); } });
  swarm(S, 26 * K, dur + 0.3, (bb, t, out) => out.lerpVectors(a, b, Math.min(1, ((bb.o * 0.6 + t * 1.4) % 1.3))));
  S.grassWave(C.home, 12, 0.8);
  const shakeA = (t) => { C.o.position.copy(C.home).addScaledVector(C.dir, -0.3); C.o.position.x += Math.sin(t * 120) * 0.05; C.o.position.y = 0.4; };
  await C.tw(travel, (k, t) => { shakeA(t); S.shake(0.15); }, ease.lin);

  const landed = strike(C, b, pal, 1.5);
  jag(S, b, 1.8 * K * z, { pal, life: 0.28, n: 18 });
  glintLine(S, b, 3.5 * K, { pal, life: 0.3 });
  const rest = dur - travel;
  for (let i = 0; i < 5; i++) { buzzRing(S, b, amp * (1.4 + (i % 3) * 0.3), { pal: i % 2 ? pal2 : pal, delay: (i / 5) * rest, life: 0.32, teeth: 28 }); if (i % 2 === 0) S.after((i / 5) * rest, () => { S.post({ ab: 0.5, shock: 0.4, at: b }); sparks(S, b, 8, 12, { pal }); if (i) snd('electric'); }); }
  ring(S, b, 3 * K, { pal, face: 'cam', life: 0.35 });
  if (G) {
    lines(S, b, 10, { pal, life: rest, hold: true, inner: 0.45, a: 0.5 });
    for (let i = 0; i < 4; i++) buzzRing(S, C.dh, 7 + i, { face: 'ground', delay: i * 0.18, life: 0.5, teeth: 48, pal: i % 2 ? pal2 : pal });
    flare(S, b, 3, { pal: pal2, life: 0.3 });
  }
  const r0 = C.drot0.z;
  await C.tw(rest, (k, t) => { shakeA(t + 1); S.shake(0.25 * K); if (landed) { C.D.c.wobble = 1; C.D.c.obj.rotation.z = r0 + Math.sin(t * 110) * 0.07; flashD(C, pal[1], Math.floor(t * 20) % 2 ? 0.3 : 0.1); } }, ease.lin);
  C.D.c.obj.rotation.z = r0; if (landed) flashD(C, pal[1], 0);
  S.setDim(0, 3);
  await C.back(0.3);
}

export const WIND = { airslash, hurricane, bugbuzz };
