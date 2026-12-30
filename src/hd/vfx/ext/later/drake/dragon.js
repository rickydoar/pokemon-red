import { snd, faceCam, groundRing, star, flare, glowAt, cracks, sparks, dust, gather, leaves } from '../../../kit.js';
import { scr, camRight, camUp, tint } from '../../mind/core.js';
import { G, spr } from '../../mind/sprites.js';
import { wave, arcs, burst, glintLine, veil, glow } from '../../mind/cards.js';
import { R, PROF, ribbon, bez, bez3, line, helix, basis } from '../../mind/ribbons.js';
import { blaze, behind, mouthOf, sizeOf, radOf, bodyH, baseOf, topOf, flash, expr, frame, two, surgeOn, motes, shards, feed } from '../../mind/common.js';
import { bolt, crackle } from '../../earth/bolt.js';
import { zaps } from '../../earth/common.js';
import { DP } from './core.js';
import { SPIRIT, spirit } from './spirit.js';
import { O, orb, bloom, gashes, crest } from './cards.js';
import { BM, stream, funnel, serpent, blast } from './forms.js';
import { V, TAU, cnt, seg, rdir, ease, clamp, lerp, rand, pop, duel, accel, kOf, facing, hold, muzzle, land, surgeBlast, sustain, settle, toss, licks, cinders, spokes, wake, strand, pulses, quake, aim, dragonHead, chase, meleeSpot, meleeShot, leave } from './common.js';

const JADE = 0x50f0c8;
const ZAP = [0x18a8a0, 0x60f8d0, 0xc0fff0, 0xffffff];
const _v = V(), _a = V(), _b = V();

// ---------- Twister: a coiling violet cyclone that snakes across the field ----------
function cyclone(S, st, life, o = {}) {
  // st: { p, r, h, g, lean }
  const rad = (v) => lerp(st.r * 0.45, st.r * 1.9, Math.pow(v, 1.5)) * st.g;
  const axis = (v, t, out) => out.set(st.p.x + Math.sin(v * 4 - t * 5) * st.sway * v + st.lean.x * v * v, v * st.h * st.g, st.p.z + Math.cos(v * 3.3 - t * 4) * st.sway * v + st.lean.z * v * v);
  const layers = [[1, DP.violet, 1.3, 1], [0.6, DP.jade, 1.9, 0.8]];
  const fs = layers.map(([k, pal, spin, al], i) => funnel(S, { pal, life, order: 12 - i, fn: (f, q) => {
    f.mesh.position.set(st.p.x, 0, st.p.z);
    f.A.set(st.r * 0.45 * k * st.g + 0.01, st.r * 1.9 * k * st.g + 0.01, st.h * st.g + 0.01, st.sway);
    f.B.set(st.lean.x, st.lean.z, spin, al); f.ero = seg(q, 0.78, 1) * 1.1; f.op = Math.min(1, st.g * 3);
    st.t = f.u.uEro.value.z;
  } }));
  fs[1].u.uEro.value.z = fs[0].u.uEro.value.z;
  const n = o.n || 5;
  for (let i = 0; i < n; i++) {
    const ph = (i / n) * TAU, v0 = rand(0, 0.25), v1 = rand(0.7, 1.05), turns = rand(1.1, 1.6);
    ribbon(S, (u, out, r) => { const v = lerp(v0, v1, u), an = ph + u * turns * TAU - r.t * 11, rr = rad(v) * 1.12; axis(v, st.t, out); out.x += Math.cos(an) * rr; out.z += Math.sin(an) * rr; return out; },
      { st: i % 2 ? R.line : R.silk, pal: i % 2 ? DP.jade : DP.violet, w: (i % 2 ? 0.08 : 0.24) * st.r, life, n: 56, prof: PROF.leaf, I: 0.9, fn: (r, q) => { r.b = ease.out(seg(q, 0, 0.3)); r.a = seg(q, 0.75, 1); r.ero = seg(q, 0.7, 1) * 0.7; } });
  }
  for (let i = 0, N = cnt(o.motes || 26); i < N; i++) {
    const ph = rand(0, TAU), off = rand(), w = rand(8, 13), s0 = rand(0.1, 0.2) * st.r, sh = i % 3 ? G.mote : G.shard;
    spr(S, sh, st.p, { c: i % 2 ? JADE : DP.violet[2], life, I: 1, fn: (s, q, t) => {
      const v = (off + t * 0.9) % 1, an = ph - t * w, rr = rad(v) * 1.25; axis(v, st.t, s.p); s.p.x += Math.cos(an) * rr; s.p.z += Math.sin(an) * rr;
      s.size = s0 * Math.sin(Math.PI * v) * st.g * (1 - seg(q, 0.8, 1)); s.rot = t * 10 + i;
    } });
  }
  S.emit(life * 0.8, 12, () => dust(S, st.p, 1.4, { r: st.r * 0.6, sp: 3, s: 0.45 * st.r, a: 0.45, life: 0.6 }));
}

export async function twister(C) {
  const S = C.S, A = C.A, D = C.D, Sg = C.surge, K = Sg ? 1.5 : 1, kd = kOf(D);
  surgeOn(C, DP.drake, 0.35);
  frame(C, A, { ang: 0.8, pad: 0.6, top: 0.4 });
  const ch = Sg ? 0.45 : 0.32; C.play('charge', ch); snd('whoosh');
  crest(S, C.home, radOf(A) + 1 * K, ch + 0.5, { pal: DP.drake });
  for (let i = 0; i < 3; i++) arcs(S, C.home.clone().setY(baseOf(A) + bodyH(A) * (0.25 + i * 0.3)), radOf(A) + 0.5 + i * 0.2, { pal: i % 2 ? DP.jade : DP.drake, face: V(0, 1, 0), spin: 12, life: ch + 0.1, delay: i * 0.05, r0: 1.6, w: 0.05 });
  await C.tw(ch, (k) => { C.o.position.y = 0.4 * k; C.lunge(-0.7 * k); flash(A, DP.drake[1], 0.2 * k); }, ease.out);
  flash(A); C.play('shoot', 0.8); C.lunge(1); snd('whoosh');

  const r = clamp(radOf(D) * 1.15, 1.1, 2) * (Sg ? 1.25 : 1), h = clamp(topOf(D) + 2.8, 4.6, 6.5) * (Sg ? 1.2 : 1);
  const hh = h * (Sg ? 1.4 : 1.25), rw = r * 2.3 + (Sg ? 1.5 : 0);
  two(C, { ang: 0.15, pitch: 0.05, top: 1, extra: 0.2, drift: 0.5, pts: [C.dh.clone().setY(hh), C.dh.clone().addScaledVector(C.dir, rw).setY(hh), C.dh.clone().addScaledVector(C.dir, -rw).setY(hh), C.dh.clone().add(V(rw, hh, 0))] });
  const fly = 0.5, holdT = Sg ? 0.85 : 0.65, life = fly + holdT + 0.3;
  const start = C.at(Math.min(C.dist * 0.3, radOf(A) + 0.8));
  const mk = (k = 1) => ({ p: start.clone(), r: r * k, h: h * k, g: 0.2, sway: 0.35 * k, lean: V(), t: 0 });
  const main = mk(); cyclone(S, main, life, { n: Sg ? 7 : 5 });
  const side = V(-C.dir.z, 0, C.dir.x);
  const minis = Sg ? [-1, 1].map((s) => { const m = mk(0.6); m.s = s; cyclone(S, m, life - 0.1, { n: 3, motes: 12 }); return m; }) : [];
  for (let i = 0; i < 4; i++) { const o = V(rand(-1, 1), rand(0.5, 2.5), 0); ribbon(S, bez(mouthOf(C), C.at(C.dist * 0.5).add(o).addScaledVector(side, rand(-2, 2)), C.target().add(o)), { st: R.air, pal: DP.drake, w: 0.3 * K, life: 0.6, delay: i * 0.05, win: 0.6, prof: PROF.leaf }); }
  S.grassWave(C.home, 10, 0.8);
  await C.tw(fly, (k, t) => {
    main.p.lerpVectors(start, C.dh, k).addScaledVector(side, Math.sin(t * TAU) * 0.9 * (1 - t));
    main.g = 0.3 + 0.7 * ease.out(t); main.lean.copy(C.dir).multiplyScalar(-1.2 * (1 - t));
    for (const m of minis) { m.p.lerpVectors(start, C.dh, k).addScaledVector(side, m.s * (1 + 1.5 * t)); m.g = main.g; m.lean.copy(main.lean); }
    C.o.position.y = 0.4 * (1 - k);
  }, ease.io);
  const p = C.target(), hit = land(C, p, DP.drake, 1);
  wave(S, p, 2.2 * kd * K, { pal: DP.jade, w: 0.04 });
  arcs(S, p, 2 * kd * K, { pal: DP.drake, spin: 10, life: 0.6 });
  groundRing(S, C.dh, 4 * K, { pal: DP.drake, life: 0.6 });
  if (Sg) { crackle(S, () => C.dh.clone().setY(h * 0.5), r * 1.3, holdT, { pal: ZAP, rate: 16, w: 0.07 }); surgeBlast(C, DP.drake, DP.jade, { column: false }); }
  const r0 = C.drot0;
  await C.tw(holdT, (k, t) => {
    C.lunge(1 - t); main.g = 1 + 0.12 * Math.sin(Math.PI * t);
    for (const m of minis) { const an = t * 7 + (m.s > 0 ? 0 : Math.PI), d = 2.5 * (1 - ease.in(t) * 0.7); m.p.copy(C.dh).addScaledVector(side, Math.cos(an) * d).addScaledVector(C.dir, Math.sin(an) * d); }
    if (!hit) return;
    toss(C, hit, (Sg ? 2.6 : 1.1) * clamp(1.3 / kd, 0.6, 1.2), t);
    D.c.obj.rotation.y = r0.y + ease.io(t) * TAU * (Sg ? 3 : 2); D.c.wobble = 0.6;
  }, ease.lin);
  D.c.obj.rotation.copy(r0);
  shards(S, p.clone().setY(h * 0.4), 12 * K, 7, DP.drake, { cols: [JADE, DP.violet[2]], r: r, g: 2, s: 0.16 });
  if (!S.indoor) leaves(S, p.clone().setY(2), 8 * K, 5, { r: 1.2 });
  S.setDim(0, 4);
  await C.wait(0.15);
}

// ---------- Dragon Breath: a roaring cone of violet fire with a crackling jade heart ----------
function blazeBloom(S, p, r, pal, life = 0.55) { return bloom(S, O.flame, p, r, { pal, life, glow: 0.8 }); }

export async function dragonbreath(C) {
  const S = C.S, A = C.A, D = C.D, Sg = C.surge, K = Sg ? 1.5 : 1, ka = kOf(A, 0.85, 1.3), kd = kOf(D);
  surgeOn(C, DP.drake, 0.45);
  frame(C, A, { ang: 0.95, pad: Sg ? 0.9 : 0.6, lead: 0.6 * ka });
  const ch = Sg ? 0.55 : 0.4; C.play('charge', ch); expr(C, A, 'determined'); snd('fire');
  const src = muzzle(C, 0.35 * ka); let g = 0.01;
  const drop = hold(C, orb(S, O.drake, src, () => g, { pal: DP.ember }), glow(S, src, () => g * 3 + 0.01, 6, { pal: DP.drake, out: 1 }));
  gather(S, src, 26 * K, 2.2 * ka, { pal: DP.jade, over: ch * 0.6 });
  feed(S, src(), Sg ? 7 : 4, 1.7 * ka * K, ch, { pals: [DP.drake, DP.jade], w: 0.1 * ka });
  blaze(S, A, radOf(A) + 0.3, bodyH(A) * 1.4, ch + 0.2, { follow: true, pal: DP.violet, dark: 0.3, speed: 1.5 });
  await C.windup(ch, 0.45, (k) => { g = 0.3 * ka * K * k; flash(A, DP.drake[1], 0.18 * k); S.light(src(), DP.drake[1], 90 * k); });
  flash(A); C.play('shoot', 1.1); C.lunge(1.2); snd('fire'); snd('electric');
  duel(C, 1.6 * K, { ang: 0.35, top: Sg ? 2.5 : 1, extra: Sg ? 1.2 : 0.5, recoil: 0.7, drift: 1 });

  const dur = Sg ? 1.05 : 0.85, travel = 0.18, R0 = 1.3 * K * clamp(kd, 0.9, 1.3);
  const end = C.front(0).addScaledVector(C.dir, 1.8), aimAt = end.clone();
  const o = { travel, r0: 0.2, cone: 0.6, flare: 0.2, lump: 1.0, pulse: 0.06, kick: 0.3 };
  stream(S, BM.flame, src, aimAt, R0 * 1.25, dur, { ...o, pal: [0x1c0a60, 0x4a2ce0, 0x8a5cff, 0xc0a8ff], order: 11, ero: 0.05 });
  stream(S, BM.flame, src, aimAt, R0 * 0.85, dur, { ...o, pal: DP.ember, order: 12, speed: 1.3 });
  stream(S, BM.elem, src, () => _v.lerpVectors(src(), aimAt, 0.8), R0 * 0.32, dur, { ...o, pal: DP.jade, order: 13, flare: -0.6, lump: 0.4, r0: 0.5 });
  for (let i = 0; i < (Sg ? 3 : 2); i++) bolt(S, src, () => aimAt, { pal: ZAP, w: 0.05 * K, life: dur, grow: travel, jag: R0 * 0.9, branches: 2, every: 0.07 });
  const a0 = src().clone(), { X, Y } = basis(a0, end);
  for (let i = 0; i < 2; i++) strand(S, helix(line(a0, end), a0, end, 0.2, R0 * 1.5, 1.6, i * Math.PI, 12), dur, { travel, pal: i ? DP.jade : DP.violet, w: 0.1 * K });
  // tongues peeling off the stream
  const nt = Math.round(10 * K);
  for (let i = 0; i < nt; i++) S.after(0.12 + (i / nt) * (dur - 0.2), () => {
    const q = src().lerp(aimAt, rand(0.35, 0.95)), e = q.clone().addScaledVector(C.dir, rand(1.5, 3)).add(V(rand(-1, 1) * R0, rand(0.8, 2) * K, 0));
    ribbon(S, bez(q, q.clone().lerp(e, 0.5).add(V(0, -0.4, 0)), e), { st: R.silk, pal: i % 2 ? DP.violet : DP.jade, w: 0.28 * K, life: 0.4, win: 0.9, n: 16, prof: PROF.leaf });
  });
  S.emit(dur, 34 * K, (k, t) => { const q = src().lerp(aimAt, rand(0.3, 1) * Math.min(1, t / travel)); licks(S, q, 1.3, 4, DP.ember, { dir: C.dir, s: 0.4 * K, r: R0 * 0.5 }); cinders(S, q, 1.3, 4, DP.jade, { r: R0 * 0.6 }); });
  S.post({ blur: 0.4, flash: 0.1, col: 0xa090ff, at: src() });
  glowAt(S, C.at(C.dist / 2), 7 * K, { pal: DP.drake, ground: true, life: dur + 0.3, glow: 0.5 });
  await C.wait(travel);
  const p = C.target(); land(C, p, DP.drake, 1.4); S.shake(0.6);
  burst(S, C.front(0.4), 1.8 * kd * K, { pal: DP.ember });
  wave(S, p, 2.6 * kd * K, { pal: DP.jade, w: 0.05 });
  for (let i = 0; i < 4; i++) S.after(i * (dur - travel) / 4, () => { blazeBloom(S, p.clone().add(rdir(0.6 * kd)).add(V(0, 0.3, 0)), 1.1 * kd * K, DP.ember); licks(S, p, 6, 6, DP.ember, { s: 0.5 * K, r: 0.6 }); zaps(S, p, 3, 1.8 * kd * K, { pal: ZAP, w: 0.05 }); });
  cracks(S, C.dh, 2.6 * K, { pal: DP.drake, glow: 2 });
  if (Sg) { stream(S, BM.flame, C.dh.clone(), C.dh.clone().setY(11), 1.8, 0.9, { pal: DP.ember, r0: 1, flare: 0.3, lump: 0.9 }); surgeBlast(C, DP.drake, DP.jade, { column: false }); }
  await sustain(C, dur - travel, { col: DP.drake[1], shake: 0.2, fn: (t) => { g = 0.3 * ka * K; aimAt.copy(end).addScaledVector(X, Math.sin(t * 9) * 0.5 * K).addScaledVector(Y, 0.3 + Math.sin(t * 7) * 0.2); } });
  if (C.landed) crackle(S, () => C.mid(D), Math.max(radOf(D), bodyH(D) * 0.5), 0.6, { pal: ZAP, rate: 12, w: 0.04 });
  cinders(S, p, 20 * K, 5, DP.jade, { r: 1, over: 0.4 });
  S.setDim(0, 4);
  await settle(C, 0.3, (k) => { g = 0.3 * ka * K * (1 - k); });
  drop();
}

// ---------- Dragon Claw: a giant spectral talon rakes the target ----------
function rake(C, c, s, fl, o = {}) {
  const S = C.S, sweep = 0.14, life = o.life || 0.7, tilt = o.tilt || 0;
  const rt = camRight(S), up = camUp(S);
  // direction of the swipe on screen: forward and down
  const an = -0.85 + tilt, d = rt.clone().multiplyScalar(Math.cos(an) * fl).addScaledVector(up, Math.sin(an));
  const from = c.clone().addScaledVector(d, -s * 1.0), to = c.clone().addScaledVector(d, s * 0.9);
  spirit(S, SPIRIT.claw, { pal: DP.drake, acc: JADE, flip: fl, life: sweep + 0.12, order: 29, depthTest: false, body: 0.7, fn: (f) => {
    const u = seg(f.t, 0, sweep);
    f.mesh.position.lerpVectors(from, to, u); faceCam(S, f.mesh, fl * (tilt + lerp(0.45, -0.35, u)));
    f.mesh.scale.setScalar(s * 0.95); f.A.w = 0.5 * (1 - u); f.op = Math.min(1, f.t / 0.04); f.ero = seg(f.t, sweep * 0.6, sweep + 0.12);
  } });
  // gashes run along local -y
  const roll = Math.atan2(d.dot(up), d.dot(rt)) + Math.PI / 2;
  gashes(S, c, s * 1.35, roll, { pal: [0x3a18c0, 0x7a58ff, 0x40f0c0, 0xf0fff8], life, flip: fl < 0, delay: 0.03 });
  for (let i = 0; i < 3; i++) S.after((i / 3) * sweep, () => { const q = from.clone().lerp(to, 0.25 + i * 0.3); sparks(S, q, 10, 13, { pal: DP.jade, dir: d, spread: 0.6, g: 4 }); licks(S, q, 3, 3, DP.ember, { s: 0.35 * s * 0.7 }); });
  shards(S, c, 10, 8, DP.drake, { cols: [JADE, DP.violet[2]], r: s * 0.6, s: 0.14 * Math.sqrt(s) });
}

export async function dragonclaw(C) {
  const S = C.S, A = C.A, D = C.D, Sg = C.surge, K = Sg ? 1.4 : 1, ka = kOf(A), kd = kOf(D);
  surgeOn(C, DP.drake, 0.35);
  const hs = clamp(sizeOf(A) * 0.6, 1, 1.9) * K;
  const F0 = frame(C, A, { ang: 0.95, pad: 0.35, top: hs * 0.9, lead: hs * 0.6, pts: [C.at(radOf(A) + hs * 1.8, 0, A.cy + hs)] });
  const w = Sg ? 0.45 : 0.36, fl0 = facing(C);
  expr(C, A, 'determined'); C.play('charge', w); snd('psychic');
  const at = scr(S, C.mid(), fl0 * (radOf(A) * 0.7 + hs * 0.7), hs * 0.45, radOf(A) * 0.5);
  spirit(S, SPIRIT.claw, { pal: DP.drake, acc: JADE, flip: fl0, life: w + 0.05, order: 26, depthTest: false, fn: (f, k) => {
    f.mesh.position.copy(at); f.mesh.position.y += k * 0.3 * hs; faceCam(S, f.mesh, fl0 * lerp(0.1, 0.7, ease.out(k)));
    f.mesh.scale.setScalar(hs * 1.18 * pop(k * 2) + 0.001); f.ero = 1 - seg(k, 0, 0.4);
  } });
  veil(S, scr(S, at, 0, 0, -radOf(A) - 1), hs * 2.6, w + 0.1, { pal: DP.violet, alpha: 0.5, glow: 0.5, inn: 0.1, pull: behind(F0, A) });
  blaze(S, A, radOf(A) + 0.3, bodyH(A) * 1.4, w + 0.3, { follow: true, pal: DP.violet, dark: 0.3, speed: 1.6 });
  S.after(w * 0.6, () => flare(S, scr(S, at, fl0 * hs * 0.6, -hs * 0.3), hs * 0.7, { pal: DP.jade, life: 0.25 }));
  await C.windup(w, 0.5, (k) => flash(A, DP.drake[1], 0.2 * k));
  flash(A);

  chase(C); snd('whoosh'); C.play('attack', 0.7); A.c.move = 1;
  const s = clamp(sizeOf(D) * 0.7, 1.2, 2.4) * (Sg ? 1.2 : 1), spot = meleeSpot(C, s * 0.8);
  const a = C.mid(), b = spot.clone().setY(A.cy);
  for (let i = 0; i < 4; i++) { const o = rdir(0.5 * ka); ribbon(S, bez(a.clone().add(o), a.clone().lerp(b, 0.5).add(o).add(V(0, 1.4, 0)), b.clone().add(o)), { st: i % 2 ? R.line : R.silk, pal: i % 2 ? DP.jade : DP.drake, w: (i % 2 ? 0.08 : 0.25) * ka, life: 0.45, win: 0.8, ease: ease.in }); }
  await C.moveTo(spot, 0.22, { hop: 0.7, e: ease.in, l1: 1.4 }); A.c.move = 0;
  const p = C.target().setY(Math.max(D.cy, s * 0.75));
  const F = meleeShot(C, spot, p, s * (Sg ? 2.3 : 1.7));
  const c = scr(S, p, 0, 0, Math.min(D.r, 2.5) * 0.5), fl = facing(C);
  veil(S, scr(S, p, 0, 0, -radOf(D) - 1), s * 3, Sg ? 1.4 : 0.9, { pal: DP.violet, alpha: 0.6, glow: 0.5, inn: 0.1, pull: behind(F, D) + 1 });
  snd('grass'); rake(C, c, s, fl);
  await C.wait(0.08);
  land(C, p, DP.drake, 1.2);
  star(S, c, s * 0.5, { pal: DP.jade, life: 0.14, glow: 0.5 });
  wave(S, p, s * 1.7, { pal: DP.drake, life: 0.35, w: 0.04 });
  if (Sg) {
    for (let i = 0; i < 3; i++) { await C.wait(0.14); snd('whoosh'); rake(C, c.clone().add(rdir(0.4)), s * 0.9, i % 2 ? fl : -fl, { tilt: [0.3, -0.2, 0.5][i], life: 0.45 }); D.c.wobble = 1; S.shake(0.6); }
    await C.wait(0.2); snd('bighit');
    rake(C, c, s * 1.25, fl, { life: 0.8 }); rake(C, c, s * 1.25, -fl, { life: 0.8 });
    S.post({ impact: 0.4, flash: 0.22, col: DP.jade[2], shock: 1, ab: 0.8, at: p }); S.shake(1.2);
    burst(S, scr(S, p, 0, 0, -radOf(D) - 0.5), s * 2, { pal: DP.ember, life: 0.4, depthTest: true, order: 7, pull: behind(F, D) });
    surgeBlast(C, DP.drake, DP.jade);
  } else {
    await C.wait(0.24); snd('whoosh'); rake(C, c, s * 0.95, -fl, { tilt: 0.1 });
    await C.wait(0.08); if (C.landed) D.c.wobble = 1; S.shake(0.45);
    wave(S, p, s * 1.5, { pal: DP.jade, life: 0.3, w: 0.04 });
  }
  dust(S, C.dh, 6, { s: 0.45 * kd, r: radOf(D) * 0.7 });
  cinders(S, p, 14, 4, DP.jade, { r: s * 0.6 });
  await C.moveTo(spot.clone().addScaledVector(C.dir, -0.6), 0.25, { hop: 0.3, e: ease.out, l1: -0.3 });
  await C.wait(Sg ? 0.35 : 0.18);
  S.setDim(0, 4);
  await leave(C, F);
}

// ---------- Dragon Pulse: a spectral dragon surges out of the shockwave ----------
function wyrm(C, path, fly, s, o = {}) {
  const S = C.S, len = o.len || 0.75, life = fly * (1 + len * 0.8), e = o.ease || accel;
  const headAt = (t) => (t < fly ? e(t / fly) : 1 + ((t - fly) / fly) * 1.1);
  serpent(S, path, { pal: o.pal || DP.violet, acc: JADE, len, r: s * 0.22, meters: (o.meters || 10) * len, life, fn: (f) => { f.head = headAt(f.t); f.ero = seg(f.t, fly, life) * 0.9; } });
  dragonHead(S, { pal: o.pal || DP.violet, acc: JADE, life: fly + 0.3, order: 25, depthTest: false, fn: (f) => {
    const u = Math.min(1, headAt(f.t)), after = seg(f.t, fly, fly + 0.3);
    path(u, _a); path(Math.max(0, u - 0.12), _b); _b.subVectors(_a, _b);
    if (u < 0.01) { path(0.05, _b); _b.sub(_a); }
    _b.normalize(); _a.addScaledVector(_b, s * 0.55 + after * s * 0.5);
    aim(S, f, _a, _b, s * (0.4 + 0.6 * ease.out(seg(f.t, 0, fly * 0.4))) * (1 + after * 0.3));
    // jaws gape on the approach and snap shut on contact
    f.A.z = f.t < fly ? 0.3 + 0.7 * seg(f.t, fly * 0.3, fly * 0.85) : 1 - ease.out(seg(f.t, fly, fly + 0.07));
    f.A.w = f.t < fly ? 0 : 1 - after; f.ero = seg(after, 0.3, 1);
  } });
  wake(S, (u, out, r) => { path(u, out); out.y += Math.sin(u * 12 - (r?.t || 0) * 10) * s * 0.45; out.x += Math.cos(u * 12) * s * 0.45; return out; }, fly, { ease: e, len: 0.6, st: R.line, pal: DP.jade, w: s * 0.04, n: 48 });
  S.emit(fly, 50, (k, t) => { path(Math.min(1, headAt(t)), _a); motes(S, _a, 1.2, 2.5, DP.jade, { cols: [JADE, DP.violet[2]], r: s * 0.5, s: 0.18, life: 0.5 }); });
}

export async function dragonpulse(C) {
  const S = C.S, A = C.A, D = C.D, Sg = C.surge, K = Sg ? 1.35 : 1, ka = kOf(A, 0.85, 1.3), kd = kOf(D);
  surgeOn(C, DP.drake, 0.5);
  const ws = clamp(sizeOf(A) * 0.85, 1.4, 2.8) * K;
  const F = frame(C, A, { ang: 0.6, pad: 0.4, top: ws * 0.9, wide: ws * 1.1, ground: true });
  const ch = Sg ? 0.7 : 0.55, lift = Sg ? 0.8 : 0.25; C.play('charge', ch); expr(C, A, 'determined'); snd('psychic');
  // wings of draconic power unfurl behind the attacker
  const pull = behind(F, A), root = scr(S, C.mid(), 0, bodyH(A) * 0.1 + lift, -radOf(A) - 0.5);
  for (const sd of [-1, 1]) spirit(S, SPIRIT.wing, { pal: DP.violet, acc: JADE, flip: sd, life: ch + 0.1, order: 6, pull, body: 0.6, fn: (f, k) => {
    const e = ease.out(seg(k, 0, 0.6)), flap = Math.sin(f.t * 10) * 0.08;
    f.mesh.position.copy(scr(S, root, sd * ws * (0.5 + 0.4 * e), ws * 0.45 * e)); faceCam(S, f.mesh, sd * (lerp(0.9, 0.05, e) + flap));
    f.mesh.scale.set(ws * 1.18 * (0.3 + 0.7 * e), ws * 1.18 * (0.6 + 0.4 * e), 1); f.op = Math.min(1, k * 5); f.ero = (1 - seg(k, 0, 0.4)) * 0.8;
  } });
  crest(S, C.home, radOf(A) + 1.5 * K, ch + 1.2, { pal: DP.drake });
  const src = muzzle(C, 0.5 * ka); let g = 0.01;
  const drop = hold(C, orb(S, O.drake, src, () => g, { pal: DP.ember }), glow(S, src, () => g * 3 + 0.01, 6, { pal: DP.drake, out: 1 }));
  feed(S, src().add(V(0, lift, 0)), Sg ? 8 : 6, 2.2 * ka * K, ch, { pals: [DP.drake, DP.jade], w: 0.12 * ka });
  gather(S, src, 30 * K, 2.5 * ka, { pal: DP.drake, over: ch * 0.6 });
  await C.tw(ch, (k, t) => { g = 0.45 * ka * K * k; C.o.position.copy(C.home).addScaledVector(C.dir, -0.4 * k).setY(lift * k); C.lunge(-k); flash(A, DP.drake[1], 0.22 * k); tint(C, 0xc8c0ff, k * 0.5); S.shake(0.06 * k); }, ease.out);
  flash(A); C.play('shoot', 1); C.lunge(1.2); snd('fire'); snd('whoosh');

  const s = clamp(2.2 + sizeOf(D) * 0.2, 2.5, 3) * (Sg ? 1.1 : 1);
  const F2 = duel(C, 1.3 * K, { ang: 0.2, top: Sg ? 4.5 : 2.4, topA: lift + 0.5, extra: Sg ? 1.2 : 0.3, recoil: 0.6 });
  const a = src(), b = C.front(0.3).addScaledVector(C.dir, -s * 0.5), fly = Sg ? 0.65 : 0.6, side = V(-C.dir.z, 0, C.dir.x);
  const arc = 1.3 * K;
  const path = (u, out) => { const e = Math.sin(Math.PI * u); out.lerpVectors(a, b, u); out.y += e * arc + Math.sin(u * TAU * 1.25) * 0.75 * e; out.addScaledVector(side, Math.sin(u * TAU + 1) * 0.8 * e); out.y = Math.max(0.4, out.y); return out; };
  wyrm(C, path, fly, s, { meters: C.dist * 1.3, len: 0.85 });
  if (Sg) for (const sd of [-1, 1]) {
    const p2 = bez3(a.clone(), C.at(C.dist * 0.25, 0, sd > 0 ? 7 : 0.5).addScaledVector(side, sd * 3.5), C.at(C.dist * 0.7, 0, sd > 0 ? 6.5 : 0.8).addScaledVector(side, sd * 3), b.clone());
    wyrm(C, p2, fly, s * 0.6, { pal: sd > 0 ? DP.jade : DP.drake, len: 0.55, meters: C.dist * 1.5 });
  }
  // shockwave pulses shed along the way
  const T = b.clone().sub(a).normalize();
  wave(S, a, 1.8 * ka * K, { pal: DP.jade, face: T, life: 0.4 });
  for (let i = 1; i < 4; i++) wave(S, path(accel(i / 4 - 0.1), V()), 1.3 * K, { pal: i % 2 ? DP.drake : DP.jade, face: T, life: 0.35, delay: (i / 4) * fly + 0.08, w: 0.04, r0: 0.5 });
  S.post({ blur: 0.45, at: b }); S.grassWave(C.home, 10, 0.7);
  await C.tw(fly, (k) => { g = 0.45 * ka * K * (1 - k * 0.7); }, ease.lin);
  drop();

  const p = C.target(), KR = kd * K, hit = land(C, p, DP.drake, 1.6);
  S.post({ flash: Sg ? 0.3 : 0.16, col: 0xb0a0ff, blur: 0.5, ab: 0.6, shock: 0.8, at: p }); S.shake(0.9);
  S.after(0.06, () => { blast(S, p, 2.3 * KR, { pal: DP.ember, life: 0.6 }); burst(S, p, 2 * KR, { pal: DP.ember, life: 0.3 }); });
  crest(S, scr(S, p, 0, 0.5, -radOf(D) - 1), 3 * KR, 0.9, { pal: DP.drake, face: 'cam', order: 6, pull: behind(F2, D) });
  pulses(S, p, 3, 0.09, 2.8 * KR, [DP.jade, DP.drake]);
  spokes(S, p, 10, 1 * KR, 3.5 * KR, DP.jade, { pals: [DP.jade, DP.drake], w: 0.1 });
  quake(S, C.dh, 5 * K, DP.drake);
  licks(S, p, 14 * K, 7, DP.ember, { s: 0.55 * K, r: 0.6 });
  cinders(S, p, 30 * K, 8, DP.jade, { r: 0.6 });
  glintLine(S, p, 4 * KR, { pal: DP.jade });
  cracks(S, C.dh, 3 * K, { pal: DP.drake, glow: 2 });
  surgeBlast(C, DP.drake, DP.jade);
  S.after(0.3, () => S.setDim(0, 3));
  const from = C.o.position.clone();
  await C.tw(Sg ? 0.75 : 0.55, (k, t) => { C.o.position.lerpVectors(from, C.home, ease.io(t)); C.lunge(1 - t); tint(C, 0xc8c0ff, 0.5 * (1 - t)); toss(C, hit, Sg ? 1.6 : 0.5, t * 1.3); }, ease.lin);
}
