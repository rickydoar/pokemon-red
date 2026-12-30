import { snd, groundRing, flare, glowAt, scorch, groundPatch, sparks, dust, gather, embers, flames, smoke, fireBurst, fireBloom, mist } from '../../../kit.js';
import { scr, camRight, tint } from '../../mind/core.js';
import { G, spr } from '../../mind/sprites.js';
import { K as CARD, card, place, wave, burst, glintLine, glow } from '../../mind/cards.js';
import { R, ribbon, bez, line, helix, basis } from '../../mind/ribbons.js';
import { skyDome, lightColumn } from '../../mind/solids.js';
import { blaze, behind, radOf, bodyH, flash, expr, frame, two, surgeOn, motes, shards, scatter } from '../../mind/common.js';
import { setGlow } from '../../earth/core.js';
import { bolt, crackle } from '../../earth/bolt.js';
import { zaps, levitate, debris } from '../../earth/common.js';
import { crater, fissure, voltWeb, voltRing } from '../../earth/cards.js';
import { DP } from './core.js';
import { O, D as SIG, E, sigil, emblem, orb, bloom } from './cards.js';
import { BM, stream, crystal, crystalRing, blast } from './forms.js';
import { V, TAU, seg, rdir, ease, rand, pop, env, duel, aheadOf, kOf, hold, muzzle, land, surgeBlast, sustain, settle, toss, rush, spokes, strand, pulses, quake } from './common.js';

const _v = V();
const ELEM = [{ pal: DP.fire, orb: O.flame, snd: 'fire' }, { pal: DP.ice, orb: O.frost, snd: 'water' }, { pal: DP.volt, orb: O.spark, snd: 'electric' }];
const flake = (S, p, r, o = {}) => emblem(S, E.flake, { pal: DP.ice, life: 0.6, ...o, fn: (f, k) => { place(S, f.mesh, p, o.face, k * 1.5); f.mesh.scale.setScalar(r * pop(seg(k, 0, 0.3)) + 0.001); f.op = 1 - seg(k, 0.6, 1); } });

// ---------- Tri Attack: fire, ice and lightning fired from the corners of one triangle ----------
export async function triattack(C) {
  const S = C.S, A = C.A, D = C.D, Sg = C.surge, K = Sg ? 1.4 : 1, ka = kOf(A, 0.9, 1.3), kd = kOf(D);
  surgeOn(C, DP.volt, 0.45);
  const ch = Sg ? 0.75 : 0.6, dur = Sg ? 0.8 : 0.62, travel = 0.16;
  const s = 1.5 * ka * (Sg ? 1.2 : 1), rc = s * 0.716;
  const c = C.at(Math.min(C.dist * 0.4, aheadOf(C) + 0.4 + s * 0.6), 0, Math.max(A.cy + 0.2, rc * 0.5 + 0.7 * K));
  // The triangle leans toward the camera so it reads in both shots.
  const nrm = C.dir.clone().add(V(0.9, 0, 0)).normalize(), rt = V().crossVectors(V(0, 1, 0), nrm).normalize(), up = V().crossVectors(nrm, rt);
  const st = { rev: 0, roll: 0, g: [0, 0, 0], sc: 1 };
  const corner = (i, out = V(), k = 1) => { const an = Math.PI / 2 + (i * TAU) / 3 + st.roll; return out.copy(c).addScaledVector(rt, Math.cos(an) * rc * k * st.sc).addScaledVector(up, Math.sin(an) * rc * k * st.sc); };
  frame(C, A, { ang: 0.75, pad: 0.3, pts: [0, 1, 2].map((i) => corner(i, V(), 1.9)) });
  C.play('charge', ch); expr(C, A, 'determined');
  const tri = (k, dirn) => sigil(S, SIG.tri, { pal: [0xff5a1a, 0x40b8ff, 0xffc800, 0xffffff], life: 6, order: 15, glow: 1, fn: (f) => {
    f.mesh.position.copy(c); f.mesh.lookAt(_v.copy(c).add(nrm)); f.mesh.rotateZ(st.roll * dirn + (dirn < 0 ? Math.PI : 0));
    f.mesh.scale.setScalar(s * k * st.sc + 0.001); f.A.y = st.rev; f.op = Math.min(1, st.sc * 2);
  } });
  const parts = [tri(1, 1)]; if (Sg) parts.push(tri(1.3, -1));
  ELEM.forEach((e, i) => {
    const at = () => corner(i);
    parts.push(orb(S, e.orb, at, () => 0.36 * ka * K * st.g[i], { pal: e.pal, order: 18 }));
    S.after(0.08 + i * 0.13, () => { snd(e.snd); const q = at(); wave(S, q, 1 * ka * K, { pal: e.pal, life: 0.35 }); gather(S, q, 10, 1.3, { pal: e.pal, life: 0.25 }); });
  });
  const drop = hold(C, ...parts);
  await C.tw(ch, (k, t) => {
    st.rev = ease.out(seg(t, 0, 0.5)); st.roll = (1 - ease.out(t)) * -2.1;
    for (let i = 0; i < 3; i++) st.g[i] = pop(seg(t * ch, 0.08 + i * 0.13, 0.3 + i * 0.13));
    C.lunge(-0.7 * k); flash(A, ELEM[Math.min(2, Math.floor(t * 3))].pal[1], 0.2);
  }, ease.out);
  flash(A); C.play('shoot', 1); C.lunge(1); snd('fire'); snd('electric');
  duel(C, 1.8 * K, { ang: 0.4, top: Sg ? 2.5 : 1, topA: 1, extra: Sg ? 1.2 : 0.5, pts: [corner(0, V(), Sg ? 2.2 : 1.4)] });
  const b = C.front(0.2), br = 0.24 * ka * K;
  ELEM.forEach((e, i) => {
    const a = corner(i), d = i * 0.05;
    if (i === 2) {
      bolt(S, a, b, { pal: e.pal, w: br * 0.55, life: dur - d, delay: d, grow: travel, jag: 0.6 * K, branches: 3, maxJag: 0.8 });
      stream(S, BM.elem, a, b, br * 0.6, dur - d, { pal: e.pal, travel, delay: d });
    } else {
      stream(S, i === 0 ? BM.flame : BM.steel, a, b, br * (i === 0 ? 1.5 : 1), dur - d, { pal: e.pal, travel, delay: d, r0: 0.6, flare: i === 0 ? 0.4 : 0.1, lump: i === 0 ? 0.8 : 0 });
      strand(S, helix(line(a, b), a, b, br * 1.6, br * 1.2, 3, 0, 14), dur - d, { travel, delay: d, pal: e.pal, w: 0.06 * K });
    }
    if (i === 0) S.emit(dur, 24, () => flames(S, a.clone().lerp(b, rand(0.1, 0.9)), 1.2, 2, { s: 0.3 * K, dir: C.dir, r: 0.1 }));
    if (i === 1) for (let j = 0; j < 6; j++) {
      const q = a.clone().lerp(b, 0.15 + j * 0.13).add(rdir(0.45 * K)), ax = rdir(1).normalize();
      crystal(S, { pal: e.pal, life: 0.45, delay: 0.05 + j * 0.06, fn: (f, k) => { f.mesh.position.copy(q); f.mesh.quaternion.setFromUnitVectors(_v.set(0, 1, 0), ax); f.mesh.scale.setScalar(0.5 * K * Math.sin(Math.PI * k) + 0.001); } });
    }
    if (Sg) { const a2 = corner(i, V(), 1.8); a2.y = Math.max(0.6, a2.y); stream(S, BM.elem, a2, b, br * 0.8, dur - 0.15, { pal: e.pal, travel, delay: 0.12 }); orb(S, e.orb, a2, (f, k) => 0.4 * env(k, 0.2, 0.3), { pal: e.pal, life: dur }); }
  });
  S.post({ blur: 0.35, at: b });
  await C.wait(travel);
  const p = C.target(), KR = kd * K; land(C, p, DP.volt, 1.4); S.shake(0.7);
  const side = camRight(S);
  // the three elements burst in turn
  sigil(S, SIG.tri, { pal: [0xff5a1a, 0x40b8ff, 0xffc800, 0xffffff], life: 0.6, order: 24, depthTest: false, fn: (f, k) => { place(S, f.mesh, p, 'cam', k * 1.5); f.mesh.scale.setScalar(KR * (1 + 2 * ease.out(k))); f.A.y = 1; f.op = 1 - seg(k, 0.4, 1); } });
  fireBurst(S, p.clone().add(V(0, 0.5 * KR, 0)), 0.9 * KR);
  S.after(0.12, () => {
    const q = p.clone().addScaledVector(side, -0.6 * KR);
    crystalRing(S, C.dh, radOf(D) + 0.4, Sg ? 10 : 7, 1.6 * KR, { pal: DP.ice, life: 0.9 });
    flake(S, q, 1.3 * KR); shards(S, q, 16 * K, 10, DP.ice, { s: 0.2 * KR }); mist(S, q, 3, { s: 0.7 * KR, a: 0.4 });
    groundPatch(S, C.dh, 2.6 * KR, [0x90c8f0, 0xe0f6ff, 0, 0], { a: 0.6, life: 2.2 });
  });
  S.after(0.24, () => {
    const q = p.clone().addScaledVector(side, 0.6 * KR);
    voltRing(S, q, 2.4 * KR); voltWeb(S, C.dh, 3 * KR); zaps(S, q, 7, 2.2 * KR, { w: 0.06 });
    scatter(S, G.bolt, q, 5 * K, 7, { c: 0xffd020, s: 0.35 * KR, life: 0.6 });
    if (C.landed) crackle(S, () => C.mid(D), Math.max(radOf(D), bodyH(D) * 0.5), 0.6, { rate: 14, w: 0.045 });
    if (Sg) for (let i = 0; i < 3; i++) bolt(S, C.dh.clone().add(V(rand(-3, 3), 14, rand(-3, 3))), C.dh.clone().add(V(rand(-1.5, 1.5), 0, rand(-1.5, 1.5))), { w: 0.18, life: 0.35, delay: i * 0.1, branches: 3 });
  });
  if (Sg) { fireBloom(S, p, 2.6, 0.7); surgeBlast(C, DP.volt, DP.ice, { column: false }); }
  await sustain(C, dur - travel, { back: 0.2, fn: (t) => S.light(p, ELEM[Math.floor(t * 8) % 3].pal[1], 140) });
  S.setDim(0, 4);
  await settle(C, 0.35, (k) => { st.sc = 1 - k; st.g.fill(1 - k); st.roll = k; });
  drop();
}

// ---------- Hyper Beam: every last reserve poured into one annihilating beam ----------
export async function hyperbeam(C) {
  const S = C.S, A = C.A, D = C.D, Sg = C.surge, K = Sg ? 1.35 : 1, ka = kOf(A, 0.9, 1.3), kd = kOf(D, 0.95, 1.5), pal = DP.hyper, pal2 = DP.hyper2;
  const ch = Sg ? 0.95 : 0.8, dur = Sg ? 1.05 : 0.9, travel = 0.12, tail = Sg ? 0.7 : 0.55, total = ch + dur + tail;
  S.setDim(0.75, 7); S.setVig(0.55);
  const r = 0.85 * ka * K, lift = Sg ? 0.8 : 0;
  const src = muzzle(C, 0.5 * ka + r * 0.7);
  const F = frame(C, A, { ang: 0.9, pitch: -0.04, fov: 44, pad: 0.8, lead: 0.8 * ka, top: lift + 0.6, push: 0.14, roll: 0.05 });
  let pull = behind(F, A) + 1;
  const dome = skyDome(S, total + 0.2, { pal: [0x1a0610, 0x5a1420, 0xd0501c, 0xffc060], alpha: 0.75, inn: 0.4, out: 0.6, pull, fade: 0.3, floor: 1, r: 40 });
  C.play('charge', ch); expr(C, A, 'determined'); snd('surge');
  let g = 0.01;
  const drop = hold(C,
    orb(S, O.sun, src, () => g, { pal, glow: 1.1, throb: 0.07 }),
    glow(S, src, () => g * 4 + 0.01, 6, { pal, glow: 0.8, out: 1 }),
    card(S, CARD.rays, { pal, life: 6, glow: 0.7, order: 11, fn: (f) => { place(S, f.mesh, src(), 'cam', f.t * 2); f.mesh.scale.setScalar(g * 4 + 0.01); } }));
  // motes of power drawn in from every side
  const goal = src().addScaledVector(C.dir, -0.5).add(V(0, lift, 0));
  for (let i = 0, N = Sg ? 16 : 11; i < N; i++) {
    const an = (i / N) * TAU + rand(0.3), from = scr(S, goal, Math.cos(an) * 3.2 * ka, Math.sin(an) * 2.4 * ka, rand(-1, 1)); from.y = Math.max(0.3, from.y);
    const mid = from.clone().lerp(goal, 0.5).add(rdir(1.2)), pth = bez(from, mid, goal), d = (i / N) * ch * 0.55, L = ch * 0.42;
    spr(S, G.orb, from, { c: i % 2 ? pal[1] : pal[2], life: L, delay: d, I: 1.2, fn: (s, k) => { pth(ease.in(k), s.p); s.size = 0.32 * ka * pop(k * 4) * (1 - k * 0.5); } });
    ribbon(S, pth, { st: R.line, pal: i % 2 ? pal : pal2, w: 0.08 * ka, life: L, delay: d, n: 16, fn: (rb, k) => { rb.b = ease.in(k); rb.a = rb.b - 0.4; } });
  }
  gather(S, src, 50 * K, 3.5 * ka, { pal, over: ch * 0.7, s: 0.06 });
  for (let i = 0; i < 4; i++) wave(S, src, r * 0.8, { pal: i % 2 ? pal2 : pal, r0: 4, ease: ease.in, life: 0.28, delay: i * ch * 0.2, w: 0.04 });
  crackle(S, src, r * 1.6, ch, { pal, rate: 16, w: 0.04, out: true });
  blaze(S, A, radOf(A) + 0.5, bodyH(A) * 1.8, ch + dur, { follow: true, pal, dark: 0.1, speed: 2 });
  setGlow('rock0', pal[1]);
  levitate(S, C.home, radOf(A) + 0.3, ch + 0.4, { n: 16, h: 1.5, s: 1.4, glow: 0.5 });
  groundRing(S, C.home, 6, { pal, life: 0.7 });
  card(S, CARD.speed, { pal, life: ch, order: 5, glow: 0.5, pull, fn: (f, k) => { place(S, f.mesh, scr(S, goal, 0, 0, -3)); f.mesh.scale.setScalar(7 * ka); f.op = k * 0.7; } });
  await C.tw(ch, (k, t) => {
    g = r * 0.75 * (0.2 + 0.8 * t) * (t > 0.88 ? 1 - (t - 0.88) * 3 : 1);
    C.o.position.copy(C.home).addScaledVector(C.dir, -0.5 * k).setY(lift * k); C.o.position.x += Math.sin(t * 120) * 0.03 * t;
    C.lunge(-k); flash(A, pal[1], 0.3 * k); tint(C, 0xffd0b0, k * 0.5); S.shake(0.15 * t); S.light(src(), pal[1], 160 * k);
  }, ease.out);

  // fire
  flash(A); C.play('shoot', dur + 0.2); C.lunge(1.4); snd('bighit'); snd('fire'); snd('surge');
  const F2 = two(C, { ang: 0.55, pitch: 0.04, fov: 48, top: 3.5 * K, topA: lift + 1, extra: 1.4 * K, recoil: 1.4, drift: 1.2, roll: -0.04, pts: [C.dh.clone().addScaledVector(C.dir, 4 * K).setY(1), C.dh.clone().setY(5 * kd * K)] });
  pull = dome.pull = behind(F2, A, D) + 2;
  const b = C.front(0).addScaledVector(C.dir, 0.6), a0 = src().clone(), { X, Y, T } = basis(a0, b);
  stream(S, BM.sheath, src, b, r * 1.55, dur, { pal: pal2, travel, r0: 0.5, flare: 0.6, lump: 0.4, order: 11, speed: 1.4 });
  stream(S, BM.hyper, src, b, r, dur, { pal, travel, r0: 0.55, flare: 0.5, lump: 0.35, pulse: 0.1, kick: 0.8, glow: 1 });
  for (let i = 0; i < 3; i++) strand(S, helix(line(a0, b), a0, b, r * 1.1, r * 1.9, 2, (i / 3) * TAU, -16), dur, { travel, pal: i ? pal : pal2, c2: 0xffffff, w: r * 0.14 });
  for (let i = 0; i < 2; i++) bolt(S, src, b, { pal, w: 0.06 * K, life: dur, grow: travel, jag: r * 1.6, maxJag: r * 1.8, branches: 3 });
  for (let i = 0; i < 8; i++) S.after(i * (dur / 8), () => wave(S, a0.clone().lerp(b, (i % 4) * 0.22 + 0.08), r * (2.6 + (i % 4) * 0.5), { pal: i % 2 ? pal2 : pal, face: T, life: 0.4, w: 0.05 }));
  rush(S, src, b, r, dur, pal, 90);
  S.post({ flash: 0.35, col: 0xffd090, blur: 0.7, ab: 0.7, shock: 0.8, at: a0 }); S.shake(1);
  burst(S, a0, r * 2.6, { pal, life: 0.3 });
  glintLine(S, a0, 6 * K, { pal, life: 0.4, h: 0.1 });
  dust(S, C.home, 12, { r: radOf(A), sp: 7, s: 0.7 });
  quake(S, C.home, 6, pal);
  // the beam ploughs a glowing trench
  fissure(S, C.at(C.dist * 0.25), C.dh, 1.3 * K, { pal, glow: 1.6, grow: travel * 1.5, hold: dur, life: 3.2 });
  S.emit(dur, 30, () => { const q = C.at(C.dist * rand(0.3, 1), rand(-1, 1) * r, 0.2); debris(S, q, 1.3, 5, { s: 0.12, up: 7, glow: 0.5 }); dust(S, q, 1.4, { r: 0.5, sp: 4, s: 0.6 }); });
  glowAt(S, C.at(C.dist / 2), 9 * K, { pal, ground: true, life: dur + 0.4, glow: 0.8 });
  S.grassWave(C.home, 16, 1);
  await C.wait(travel);

  const p = C.target(), KR = kd * K, hit = land(C, p, pal, 2);
  S.post({ impact: 0.5, flash: 0.35, col: 0xffc080, blur: 0.8, ab: 1, shock: 1, at: p }); S.shake(1.4);
  bloom(S, O.sun, p, 2 * KR, { pal, life: 0.4 });
  blast(S, C.dh, 3.6 * KR, { pal, dome: true, life: dur + 0.2, glow: 0.7 });
  const heart = orb(S, O.sun, b, (f, k) => r * 1.3 * env(k, 0.1, 0.2), { pal, life: dur - travel + 0.1, order: 20, glow: 0.7 });
  hold(C, heart);
  const n = Math.floor((dur - travel) / 0.12);
  for (let i = 0; i < n; i++) S.after(i * 0.12, () => {
    wave(S, p, (2.6 + (i % 3) * 0.8) * KR, { pal: i % 2 ? pal2 : pal, life: 0.4, w: 0.05 });
    sparks(S, b, 16, 22, { pal, dir: C.dir, spread: 1.3, g: 6, l: 1.4, s: 0.06 });
    if (i % 2) fireBloom(S, p.clone().add(rdir(1.4 * KR)), 1.1 * KR, 0.45);
    if (i % 2 === 0) groundRing(S, C.dh, 6 * K, { pal, life: 0.5 });
  });
  crater(S, C.dh, 4 * K, { pal, glow: 1.5, hold: dur });
  debris(S, C.dh.clone().setY(0.4), 16 * K, 9, { s: 0.18, up: 9, glow: 0.6, kind: 'rock' });
  if (Sg) { lightColumn(S, C.dh, 2.4, 18, 1.6, { pal, glow: 1.2 }); surgeBlast(C, pal, pal2, { column: false }); }
  await sustain(C, dur - travel, { back: 1.2, shake: 0.4, col: pal[1], fn: () => { g = r * 0.95; } });

  // final detonation
  snd('bighit');
  S.post({ flash: 0.3, col: 0xffd0a0, shock: 1, ab: 0.8, blur: 0.6, at: p }); S.shake(1.3);
  blast(S, C.dh, 4.4 * KR, { pal, dome: true, life: 0.8 });
  burst(S, p, 3.4 * KR, { pal, life: 0.4, n: 18 });
  spokes(S, p, 14, 1.5 * KR, 5.5 * KR, pal, { pals: [pal, pal2], w: 0.14, life: 0.45 });
  pulses(S, p, 3, 0.08, 4 * KR, [pal, pal2]);
  quake(S, C.dh, 8 * K, pal, 3);
  for (let i = 0; i < 4; i++) S.after(i * 0.07, () => fireBloom(S, p.clone().add(rdir(1.8 * KR)).add(V(0, 0.8, 0)), 1.6 * KR, 0.6));
  embers(S, p, 50 * K, 12, { r: 1, l: 1.2, s: 1.4 });
  sparks(S, p, 50, 26, { pal, s: 0.07, l: 1.6 });
  dust(S, C.dh, 16, { r: 2.5 * KR, sp: 8, s: 1.1 * KR, life: 1.3 });
  smoke(S, p, 7, { s: 1.2 * KR, r: 1.5 * KR, over: 0.6 });
  scorch(S, C.dh, 3.5 * K);
  S.setDim(0, 3);
  const from = C.o.position.clone();
  await C.tw(tail, (k, t) => { g = r * 0.95 * (1 - seg(t, 0, 0.4)); C.o.position.lerpVectors(from, C.home, ease.io(t)); C.lunge(1 - t); tint(C, 0xffd0b0, 0.5 * (1 - t)); toss(C, hit, Sg ? 2 : 0.9, t); }, ease.lin);
  drop();
}
