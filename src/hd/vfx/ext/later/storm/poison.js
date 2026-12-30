import { GEO } from '../../../geo.js';
import { groundRing, glowAt, gather } from '../../../kit.js';
import { NG } from '../../nature/geo.js';
import { tube, band, shape, strands, props, sprites, SP, NC } from '../../nature/core.js';
import { burst, goo, fumes, decal, motes } from '../../nature/common.js';
import { ribbon, R as RB, PROF, bez3 } from '../../mind/ribbons.js';
import { wave, burst as jag, veil } from '../../mind/cards.js';
import { V, TAU, cnt, seg, rdir, ease, clamp, rand, SH, snd, SPAL, hull, shotA, shot2, shotD, env, outBack, qbez, around, zk, flashA, flashD, charge, strike, toss, muzzle, camAngle, _p, _s, _q } from './common.js';
import { SK, scard, plume } from './mats.js';

const ACID = [0x3c6a14, 0x8cc81c, 0xd4f060, 0xf8ffd8];
const SHELL = [0x1c0830, 0x4e1a78, 0xb060e0, 0xf0d0ff];

function gooCrown(S, p, r, h, pal, life = 0.8) {
  return shape(S, 'goo', GEO.crown(Math.floor(rand(0, 3))), { pal, life, flow: [2, 0.6, 0, -0.8], mask: [0, 0, 0.1, 0], ext: [0.05, 0.5, 1, 0], wob: [0, 1, 5, 0.25], glow: 0.5, fn: (f, k) => {
    const m = f.mesh; if (f.t === 0) { m.position.copy(p); m.rotateY(rand(6)); }
    const rr = r * (0.35 + 0.75 * ease.out(seg(k, 0, 0.6)));
    m.scale.set(rr, Math.max(0.01, h * (0.2 + 0.8 * ease.out(seg(k, 0, 0.35))) * (1 - seg(k, 0.4, 1) * 0.6)), rr); f.u.uHel.value.x = 0.5 * k; f.ero = ease.in(seg(k, 0.3, 1)) * 0.8 + k * 0.2;
  } });
}
function gooArms(S, p, n, len, r, pal, life = 0.65) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rand(0.5), d = V(Math.cos(a), rand(0.2, 1.2), Math.sin(a)).normalize(), L = len * rand(0.7, 1.2);
    const b = p.clone().addScaledVector(d, L); b.y = Math.max(0.05, b.y - L * 0.5);
    const c = p.clone().addScaledVector(d, L * 0.6); c.y += L * 0.4;
    tube(S, 'goo', { lo: true, a: p, b, c1: c, pal, life: life * rand(0.8, 1.2), r0: r * 0.8, r1: r * 1.3, taper: 0.6, cap: 0.35, wob: [r * 0.3, 1, 6, 0.3], mask: [0, 0.2, 0, 0], flow: [1, 0.4, 0, -1], fn: (f, k) => { f.win(ease.in(k), ease.out(seg(k, 0, 0.5))); f.ero = seg(k, 0.5, 1) * 0.8; } });
  }
}
const blob = (S, pal, life, o = {}) => shape(S, 'goo', NG.blob(), { pal, life, flow: [1, 0.7, 0.2, -0.4], mask: [0, 0, 0, 0], ext: [0.05, o.acc ?? 0.6, 0, 0], wob: [0, 1, 9, o.wob ?? 0.3], lobe: [0, 0, 0, 1], glow: o.glow ?? 0.7, fn: o.fn });
function bubbles(S, c, r, h, n, pal, o = {}) {
  const over = o.over ?? 1.2;
  burst(S, n, over + 1, (B, i) => B.add(SP.bubble, around(c, rand(TAU), r * rand(0.3, 1.1), (o.y ?? 0.2) + rand(0, h)), V(0, rand(0.8, 1.8), 0), { c: pal[1 + (i % 2)], s: 0.06, s1: rand(0.12, 0.26) * (o.k || 1), life: rand(0.6, 1), delay: rand(0, over), wob: 2, fade: 0.08, I: 0.7 }));
}

// ---------- Sludge Bomb: a fused bomb of sludge that detonates into a toxic cloud ----------
function bomb(S, st, life, pal) {
  const parts = [];
  parts.push(blob(S, pal, life, { wob: 0.18, glow: 1, fn: (f) => { const w = Math.sin(f.t * 24) * st.wob; f.mesh.position.copy(st.p); f.mesh.scale.set(st.r * (1 + w) + 0.001, st.r * (1 - w) + 0.001, st.r * (1 + w) + 0.001); f.u.uEro.value.w = 0.8 + st.heat * 2; } }));
  // glowing seams, a neck and a sputtering fuse
  const tip = V(), up = V();
  parts.push(strands(S, 'light', 2, { segs: 32, pal: ACID, life, glow: 1, order: 12, fn: (B, t) => {
    for (let i = 0; i < 2; i++) B.set(i, (u, out) => {
      const a = u * TAU, rr = st.r * 1.08, x = Math.cos(a) * rr, y = Math.sin(a) * rr, c = Math.cos(st.spin + i * 1.3), s = Math.sin(st.spin + i * 1.3);
      if (i) out.set(x * c, y, x * s); else out.set(x, y * c, y * s);
      out.add(st.p); return st.r * (0.05 + 0.03 * Math.sin(t * 30) + st.heat * 0.05);
    });
  } }));
  parts.push(strands(S, 'flesh', 1, { segs: 10, sides: 6, pal: [0x3a2a30, 0x8a7060, 0xd0b890, 0xffffff], life, order: 11, fn: (B) => {
    up.set(Math.sin(st.spin), Math.cos(st.spin), 0);
    B.set(0, (u, out) => { out.copy(st.p).addScaledVector(up, st.r * (0.9 + u * 0.7)); out.z += u * u * st.r * 0.4; if (u === 1) tip.copy(out); return st.r * (u < 0.25 ? 0.3 : 0.09); });
  } }));
  S.emit(life, 70, () => { if (!parts[0].dead) S.P.add(SH.spark, tip, rdir(4), { c: 0xf0ff80, c2: 0x90e020, s: 0.04, life: 0.25, g: 6, str: 0.04, I: 2.5 }); });
  parts.push(sprites(S, 2, { life, fn: (B, t) => B.put(SP.orb, tip, st.r * (0.5 + 0.15 * Math.sin(t * 60)), ACID[2], 1, 1.5) }));
  return () => parts.forEach((f) => f.kill());
}

function detonate(C, p, E, pal, main = true) {
  const S = C.S, g = V(p.x, 0, p.z);
  jag(S, p, 2.0 * E, { pal, life: 0.22, n: 12 });
  wave(S, p, 3.2 * E, { pal: ACID, life: 0.4, w: 0.06 });
  groundRing(S, g, 5 * E, { pal, life: 0.55 });
  // a swelling ball of sludge that tears apart
  blob(S, pal, 0.45, { wob: 0.8, glow: 1.2, acc: 1, fn: (f, k) => { f.mesh.position.copy(p); f.mesh.scale.setScalar(E * (0.6 + 0.9 * ease.out(k))); f.ero = 0.35 + k * 1.0; } });
  gooArms(S, p, main ? 8 : 3, 2.8 * E, 0.26 * E, pal);
  goo(S, p, main ? 50 : 20, 9 * Math.sqrt(E), pal, { up: 5, s: 0.11 * Math.sqrt(E), life: 1.3 });
  if (main) goo(S, p, 16, 8, ACID, { up: 5, s: 0.08 });
  gooCrown(S, g, 2.4 * E, 1.5 * E, pal);
  decal(S, NC.splat, g, 3 * E, pal, { life: 4, glow: 0.8, grow: 0.2 });
  for (let i = 0, N = cnt(main ? 12 : 5); i < N; i++) {
    const a = (i / N) * TAU, s = rand(0.6, 0.9) * E;
    S.P.add(SH.puff, p.clone().add(rdir(0.5 * E)), V(Math.cos(a) * 6 * E, rand(0.5, 4) * E, Math.sin(a) * 6 * E), { c: i % 4 ? 0x9a50c8 : 0xb8e050, s: s * 0.5, s1: s * 1.3, grow: 1, life: rand(0.7, 1.1), drag: 4, a: 0.7, spin: rand(-1, 1) });
  }
}

async function sludgebomb(C) {
  const S = C.S, G = C.G, pal = SPAL.sludge, A = C.a, D = C.d, z = zk(C), K = G ? 1.5 : 1;
  charge(C, pal, 0.3);
  const R = 0.95 * z * K, ch = 0.4, fly = 0.48, fuse = 0.16;
  const src = C.at(Math.min(A.r, 1.8) * 0.6 + R * 0.6, 0, Math.max(A.h * 0.9, 1.4) + R * (G ? 1.8 : 0.6));
  const dst = C.front(0.2).setY(Math.max(D.cy, R + 0.3));
  const ctl = src.clone().lerp(dst, 0.5).add(V(0, 3.6 * z * (G ? 1.3 : 1), 0));
  shotA(C, { pad: 0.8, pts: hull(src, R * 1.6, src.y - R, src.y + R * 2) });
  C.play('charge', ch); snd('water');
  const st = { p: src.clone(), r: 0.01, spin: 0.3, wob: 0.06, heat: 0 };
  const kill = bomb(S, st, ch + fly + fuse + 0.2, SHELL);
  for (let i = 0; i < 4; i++) { const a = around(C.home, i * 1.57, A.r + 1.2, 0); tube(S, 'goo', { lo: true, a, b: src, c1: a.clone().lerp(src, 0.4).setY(src.y + 0.5), pal, life: ch, r: 0.14 * K, taper: 0.6, cap: 0.3, fn: (f, k) => f.win(clamp(k * 1.8 - 0.8, 0, 1), clamp(k * 1.8, 0, 1)) }); }
  await C.windup(ch, 0.45, (k, t) => { st.r = Math.max(0.01, R * outBack(t)); flashA(C, pal[1], 0.15 * k); });
  flashA(C); C.play('shoot', 0.7); C.lunge(1.2); snd('whoosh');
  const apex = qbez(src, ctl, dst, 0.5);
  shot2(C, { pts: [apex.clone().setY(apex.y + R * 1.8), ...hull(C.dh, 2.2 * K, 0, 2.5 * K + D.h * 0.5)], yaw: 1.25, fov: 44, fill: 0.96 });
  tube(S, 'goo', { lo: true, a: src, b: dst, c1: ctl, pal, life: fly + 0.2, r0: R * 0.1, r1: R * 0.6, taper: 0.7, cap: 0.15, wob: [R * 0.15, 2, 10, 0.6], mask: [0, 0.3, 0, 0], flow: [1, 0.25, 0, -1.5], fn: (f) => { const h = f.t / fly; f.win(clamp(h - 0.3, 0, 1), clamp(h, 0, 1)); } });
  band(S, 'mist', { a: src, b: dst, c1: ctl, pal: [0x3a1a50, 0x7a4a9a, 0xb890d0, 0xffffff], life: fly + 0.5, r0: R * 0.5, r1: R * 1.0, taper: 0.6, ext: [0.75, 0.3, 0, 0], glow: 0.5, fn: (f) => { const h = f.t / fly; f.win(clamp(h - 0.8, 0, 1), clamp(h, 0, 1)); f.ero = seg(f.t, fly, fly + 0.5); } });
  const drip = sprites(S, 60, { life: fly + 1.1 });
  S.emit(fly, 45, () => drip.B.add(SP.drop, st.p.clone().add(rdir(R * 0.6)), rdir(1.5), { c: pal[1], s: rand(0.06, 0.12) * K, life: 1, g: 14, floor: true, str: 0.02 }));
  if (G) for (let i = 0; i < 3; i++) { // cluster bomblets
    const e = around(C.dh, i * 2.09 + 0.8, D.r + 2.2, 0.6), c = src.clone().lerp(e, 0.5).add(V(rand(-3, 3), 6, 0)), b = { p: src.clone(), r: 0.5, spin: 0, wob: 0.08, heat: 0.5 };
    const kb = bomb(S, b, fly + 0.5, SHELL);
    S.task(fly + 0.1 + i * 0.08, (k) => { qbez(src, c, e, k, b.p); b.spin = k * 8; }, () => { kb(); detonate(C, e, 0.8, pal, false); snd('bighit'); });
  }
  C.recoil(0.4, 0.4);
  await C.tw(fly, (k) => { qbez(src, ctl, dst, k, st.p); st.spin = 0.3 + k * 2.5; }, ease.lin);
  snd('pop');
  await C.tw(fuse, (k) => { st.r = R * (1 + 0.45 * k); st.wob = 0.15; st.heat = k; }, ease.in);
  kill();

  const E = K * clamp(D.k, 0.95, 1.35);
  strike(C, dst, pal, 1.6); snd('bighit');
  S.post({ flash: G ? 0.3 : 0.12, col: 0xd890ff, at: dst });
  detonate(C, dst, E, pal);
  // a mushroom of fumes climbs out of the blast
  const ca = camAngle(S, C.dh), back = around(C.dh, ca + Math.PI, D.r * 0.8), H = (D.h + 1.8) * (G ? 1.5 : 1);
  plume(S, back, 0.9 * E, H + 1, 0.8, { pal, alpha: 0.7, spread: 1.2, glow: 0.7 });
  for (let i = 0, N = cnt(10); i < N; i++) { const a = (i / N) * TAU; S.P.add(SH.puff, around(back, a, 0.6 * E, H), V(Math.cos(a) * 3 * E, 1.2, Math.sin(a) * 3 * E), { c: i % 3 ? 0x8a48b8 : 0xb070d8, s: 0.7 * E, s1: 1.3 * E, grow: 1, life: rand(1, 1.4), drag: 2.5, a: 0.75, delay: 0.08 + rand(0.08), spin: 0.6 }); }
  // heavy gobs rain down around the crater
  const ng = G ? 14 : 8, gobs = Array.from({ length: ng }, (_, i) => ({ e: around(C.dh, (i / ng) * TAU + rand(0.5), (D.r + rand(0.8, 2.4)) * K), s: rand(0.35, 0.65) * E, T: rand(0.35, 0.55), h: rand(1.2, 2.4) }));
  props(S, 'ball', 'chitin', ng, { life: 2.4, fn: (P, t, k) => gobs.forEach((q, i) => {
    const u = seg(t, 0, q.T); _p.lerpVectors(dst, q.e, u); _p.y += Math.sin(Math.PI * u) * q.h;
    const l = seg(t, q.T, q.T + 0.5), sq = u < 1 ? 1 : 0.45 + Math.sin(l * 12) * 0.15 * (1 - l), o = (1 - ease.in(seg(k, 0.75, 1))) * q.s, w = u < 1 ? 1 : 1.4;
    P.put(_p, _q.identity(), _s.set(o * w, o * sq, o * w), 0x5a1c8c, 0x8a34b8, 0.1, 0, i, 0, 0.03);
  }) });
  bubbles(S, C.dh, D.r + 1.2, 0.6, 16 * K, pal, { over: 1.6, k: K });
  fumes(S, C.dh.clone().setY(0.5), 6 * K, 0xa070d0, { r: D.r + 0.8, s: 0.7 * K, over: 1, a: 0.35 });
  S.setDim(0, 3);
  await toss(C, G ? 0.75 : 0.5, G ? 1.6 : 0.6, (t) => { if (C.landed) flashD(C, pal[1], 0.3 * (1 - t)); });
  await C.back(0.2);
}

// ---------- Toxic: a creeping miasma and the mark of deadly poison ----------
async function toxic(C) {
  const S = C.S, G = C.G, pal = SPAL.toxic, D = C.d, z = zk(C), K = G ? 1.5 : 1;
  charge(C, pal, 0.4);
  const fly = 0.45, holdT = G ? 1.15 : 1.0, mark = clamp(Math.max(D.h, D.r * 1.4) * 0.5, 0.85, 1.5) * (G ? 1.4 : 1);
  const over = C.dh.clone().setY(D.h + mark * 0.95);
  shot2(C, { pts: hull(C.dh, D.r + 1.5, 0, over.y + mark), yaw: 1.0, pitch: 0.14 });
  C.play('shoot', 0.8, C.A, { windup: true }); snd('psychic');
  gather(S, () => C.face(), 14, 1.5, { pal, over: 0.1 });
  await C.windup(0.25, 0.35, (k) => flashA(C, pal[1], 0.2 * k));
  flashA(C); C.lunge(1); snd('water');

  // globs of venom and coils of miasma slither across
  const a = muzzle(C, 0.2), b = C.front(0.3);
  for (let i = 0; i < (G ? 6 : 4); i++) {
    const s = i % 2 ? 1 : -1, e = C.target().add(rdir(D.r * 0.5));
    ribbon(S, bez3(a, a.clone().lerp(e, 0.3).add(V(s * 2.5 * K, 1.5 + i * 0.4, 0)), a.clone().lerp(e, 0.7).add(V(-s * 2.5 * K, 0.5 + (i % 3), 0)), e), { st: RB.smoke, c1: 0x3a0a5a, c2: pal[2], w: 0.45 * K * z, life: fly + 0.35, delay: i * 0.04, win: 0.7, ease: ease.io, n: 40, prof: PROF.leaf, I: 1 });
  }
  for (let i = 0; i < (G ? 7 : 4); i++) {
    const e = around(C.dh, i * 1.7, D.r * 0.8, 0.1), c = a.clone().lerp(e, 0.5).add(V(rand(-1.5, 1.5), rand(2.5, 4), 0)), d = i * 0.05;
    tube(S, 'goo', { lo: true, a, b: e, c1: c, pal, life: d + fly + 0.15, r0: 0.06, r1: 0.24 * z * K, taper: 0.8, cap: 0.3, glow: 0.8, mask: [0, 0.3, 0, 0], fn: (f) => { const h = (f.t - d) / fly; f.win(clamp(h - 0.3, 0, 1), clamp(h, 0, 1)); } });
  }
  C.recoil(0.3, 0.4);
  await C.wait(fly);
  C.hit();
  const R = (D.r + 1.3) * K;
  shotD(C, { pts: [...hull(C.dh, R, 0, over.y + mark * 1.9)], yaw: 0.9, pitch: 0.14, orbit: 0.2, k: 2 });
  C.o.position.copy(C.home); C.lunge(0);
  goo(S, b, 20, 6, pal, { s: 0.08 });
  if (!C.connected) { fumes(S, C.target(), 5, pal[2], { r: D.r, s: 0.6 }); S.setDim(0, 4); await C.wait(0.45); return; }

  snd('debuff'); S.post({ ab: 0.4, shock: 0.4, at: b });
  decal(S, NC.pool, C.dh, R * 1.25, [0x2a0848, 0x8a24c0, 0xe060f0, 0xffe0ff], { life: 3.2, glow: 1.1, grow: 0.35 });
  gooCrown(S, C.dh, R, 0.9 * K, pal, 0.7);
  glowAt(S, C.dh, R * 2, { pal, ground: true, life: holdT + 0.3, glow: 0.6 });
  // blisters swell and burst in the pool
  const nb = G ? 12 : 8, B0 = Array.from({ length: nb }, (_, i) => ({ p: around(C.dh, (i / nb) * TAU + rand(0.4), rand(D.r * 0.9, R)), s: rand(0.3, 0.55) * K * z, d: rand(0, holdT * 0.7), popped: false }));
  props(S, 'ball', 'chitin', nb, { life: holdT + 0.4, fn: (P, t) => B0.forEach((q) => {
    const u = (t - q.d) / 0.45; if (u < 0) return;
    if (u >= 1) { if (!q.popped) { q.popped = true; goo(S, q.p.clone().setY(0.2), 5, 2.5, pal, { up: 3, s: 0.06 }); } return; }
    P.put(q.p, _q.identity(), q.s * ease.out(u) * (1 + 0.08 * Math.sin(t * 40)), 0x6a18a0, 0xc040e0, 0.4);
  }) });
  bubbles(S, C.dh, R, D.h * 0.5, 22 * K, pal, { over: holdT + 0.6, k: 1.3 * K });
  fumes(S, C.dh.clone().setY(0.4), 8 * K, 0x8a30c0, { r: R * 0.8, s: 0.7 * K, over: holdT, a: 0.4, rise: 1.5 });
  // coils of poison climb the body
  for (let i = 0; i < 3; i++) ribbon(S, (u, out, r) => { const an = i * 2.09 + u * 6 + r.t * 4, rr = (D.r + 0.4) * (1 - u * 0.4); return out.set(C.dh.x + Math.cos(an) * rr, u * (D.h + 0.6), C.dh.z + Math.sin(an) * rr); }, { st: RB.smoke, c1: 0x3a0a5a, c2: pal[2], w: 0.3 * K, life: holdT + 0.2, n: 40, prof: PROF.leaf, win: 0.7, ease: ease.lin });
  // venom drips from above onto the target
  burst(S, 18 * K, holdT + 0.6, (B) => B.add(SP.drop, around(C.dh, rand(TAU), D.r * rand(0.2, 1), D.h + rand(0.3, 1)), V(0, -2, 0), { c: pal[1], s: rand(0.07, 0.12) * K, life: 0.6, g: 14, floor: true, delay: rand(0, holdT), str: 0.02 }));

  // the skull rises
  const life = holdT + 0.25;
  veil(S, over, mark * 2, life, { pal, alpha: 0.5, glow: 0.8, order: 20 });
  scard(S, SK.skull, over, mark, { pal: [0x2a0848, 0xb030f0, 0xe0b0ff, 0xfbf0ff], life, glow: 1, order: 27, depthTest: false, fn: (f, k) => {
    f.mesh.position.y -= (1 - ease.out(seg(f.t, 0, 0.35))) * mark; f.mesh.position.y += Math.sin(f.t * 5) * 0.06;
    f.mesh.rotateZ(Math.sin(f.t * 7) * 0.08);
    f.mesh.scale.setScalar(Math.max(0.01, mark * outBack(seg(f.t, 0.05, 0.35)) * (1 + 0.05 * Math.sin(f.t * 16))));
    f.A.y = Math.abs(Math.sin(f.t * 14)); f.op = 1 - seg(k, 0.8, 1);
  } });
  if (G) {
    const ca = camAngle(S, C.dh);
    for (let i = 0; i < 4; i++) plume(S, around(C.dh, ca + Math.PI + (i - 1.5) * 0.9, R), 0.5, 3.5 + (i % 2) * 1.5, 0.9, { pal, delay: i * 0.07, alpha: 0.7 });
    motes(S, C.target(), 30, pal, { r: R, sp: 3, s: 0.25 });
  }
  for (let i = 0; i < 3; i++) S.after(0.15 + i * holdT / 3, () => { wave(S, C.target(), (D.r + 1.4) * K, { pal, life: 0.4, w: 0.05 }); snd('pop'); });
  C.play('hit', 0.5, C.D, { power: 0.3 });
  const o = C.D.c.obj, r0 = C.drot0.z;
  await C.tw(holdT, (k, t) => { const e = env(t, 0.1, 0.25), th = Math.exp(-((t * 3) % 1) * 4); flashD(C, pal[1], (0.15 + 0.35 * th) * e); o.rotation.z = r0 + Math.sin(t * 30) * 0.05 * e; C.D.c.wobble = 0.5; }, ease.lin);
  o.rotation.z = r0; flashD(C, pal[1], 0);
  S.setDim(0, 3);
}

export const POISON = { sludgebomb, toxic };
