import { snd, groundRing, flare, cracks, dust, chevrons } from '../../../kit.js';
import { scr, camRight, camUp, tint } from '../../mind/core.js';
import { G, spr } from '../../mind/sprites.js';
import { E as ME, place, wave, ripples, seal, burst, glintLine, crackGlass, veil, glow, rays } from '../../mind/cards.js';
import { R, PROF, ribbon, line, helix, basis } from '../../mind/ribbons.js';
import { hoop, skyDome } from '../../mind/solids.js';
import { ghostSource } from '../../mind/ghost.js';
import { blaze, behind, inShot, headOf, mouthOf, sizeOf, radOf, reachOf, bodyH, baseOf, topOf, flash, expr, onEnd, strike, frame, two, surgeOn, motes, shards, orbiters, spiral, twinkles } from '../../mind/common.js';
import { solid, setGlow, STONE } from '../../earth/core.js';
import { debris } from '../../earth/common.js';
import { DP } from './core.js';
import { D as SIG, E, sigil, emblem } from './cards.js';
import { ward, blast } from './forms.js';
import { V, TAU, cnt, seg, rdir, ease, clamp, lerp, rand, pop, env, kOf, facing, hold, land, surgeBlast, spokes, pulses, quake } from './common.js';

const _v = V();
const brow = (C) => mouthOf(C).add(V(0, bodyH(C.A) * 0.18, 0));
const loom = (F, p, d) => { const v = p.clone().sub(F.pos); return p.clone().addScaledVector(v, d / Math.max(1, v.length())); };

// ---------- Psychic: space itself bends and crushes the target ----------
export async function psychic(C) {
  const S = C.S, A = C.A, D = C.D, Sg = C.surge, K = Sg ? 1.4 : 1, ka = kOf(A), kd = kOf(D), pal = DP.psy, pal2 = DP.psy2;
  surgeOn(C, pal, 0.55);
  const ch = Sg ? 0.6 : 0.5, grip = Sg ? 0.95 : 0.8, tail = Sg ? 0.7 : 0.5, total = ch + grip + tail;
  const F = frame(C, A, { ang: 0.6, pad: 0.7, top: 0.5, roll: -0.05, ground: true });
  C.play('charge', ch); expr(C, A, 'determined'); snd('psychic');
  let pull = behind(F, A) + 1;
  const dome = skyDome(S, total + 0.3, { pal: [0x1a0638, 0x5a1478, 0xc03aa0, 0xffc0f0], alpha: 0.8, inn: 0.3, out: 0.5, pull, fade: 0.3, floor: 1, r: 40 });
  const wc = V(), st = { r: 1, bend: 0.3, op: 0 };
  const hang = (F, p, size = 3.2) => { const s = inShot(F, 0, 0, F.d + 6); const dir = p.clone().sub(F.pos); wc.copy(F.pos).addScaledVector(dir, (F.d + 6) / Math.max(1, -dir.dot(F.back))); st.r = s.hh * size * Math.max(1, F.asp / 1.78); };
  hang(F, C.mid());
  hold(C, sigil(S, SIG.warp, { pal: [0x24084a, 0xd83cb0, 0x7a48f0, 0xffd0f4], life: 6, order: 4, glow: 0.8, fn: (f) => { place(S, f.mesh, wc); f.mesh.scale.setScalar(st.r); f.pull = pull; f.A.z = st.bend; f.op = st.op; } }));
  const lift = 0.4 * K;
  flare(S, brow(C), 0.9 * ka, { pal, life: 0.35 });
  glintLine(S, brow(C), 1.8 * ka, { pal, life: 0.35, h: 0.12 });
  blaze(S, A, radOf(A) + 0.3, bodyH(A) * 1.6, ch + 0.1, { follow: true, pal, dark: 0.2, speed: 1.5 });
  seal(S, C.home, radOf(A) + 1.3 * K, ch + 0.4, { pal, spin: 4, n: 8 });
  for (let i = 0; i < 2; i++) wave(S, () => C.mid(), sizeOf(A) * (1.0 + i * 0.3), { pal: i % 2 ? pal2 : pal, delay: i * 0.12, life: 0.45, wob: 0.03, lobes: 5 });
  await C.tw(ch, (k, t) => { st.op = k * 0.9; st.bend = 0.2 + k * 0.4; C.o.position.y = lift * k; C.lunge(-0.5 * k); flash(A, pal[1], 0.25 * k); tint(C, 0xf0c0ff, k * 0.6); }, ease.out);
  flash(A); C.o.position.y = 0; C.lunge(0); expr(C, A, null);

  const up = (Sg ? 1.6 : 1.0) * clamp(1.3 / kd, 0.6, 1.1), R0 = Math.max(radOf(D) * 1.15, bodyH(D) * 0.62) + 0.15;
  const F2 = frame(C, D, { ground: true, ang: 0.8, pad: 0.8, top: up + 0.6, wide: (Sg ? 2.2 : 1.2) * kd, roll: 0.06, push: 0.1 });
  pull = dome.pull = behind(F2, D) + 1.5;
  const o = D.c.obj, ctr = () => C.mid(D), r0 = C.drot0;
  hang(F2, C.target().add(V(0, up, 0)));
  C.dFlash = true; expr(C, D, 'dizzy'); snd('psychic');
  // telekinetic outline
  const src = ghostSource(D.c); onEnd(C, () => src.release());
  const gs = { k: 0, sq: 0 };
  const ghosts = (src.heavy ? [0] : [0, 1]).map((i) => src.spawn(S, i ? pal2 : pal, grip + 0.1, (f) => {
    const s = 1.1 + i * 0.1 + Math.sin(f.t * 25 + i) * 0.03 + gs.k * 0.1;
    f.obj.scale.set(o.scale.x * s, o.scale.y * s, o.scale.z * s); f.obj.quaternion.copy(o.quaternion);
    f.obj.position.copy(o.position); f.obj.position.y -= D.cy * (s - 1); f.op = (0.6 - i * 0.3) * gs.k;
  }));
  // bands of force cinching around the body
  const nb = Sg ? 5 : 4;
  const bands = Array.from({ length: nb }, (_, i) => hoop(S, { pal: i % 2 ? pal2 : pal, life: grip + 0.1, th: 0.035, glow: 1.1, fn: (f) => {
    const m = i / (nb - 1) - 0.5, e = ease.out(seg(f.t, i * 0.05, 0.3 + i * 0.05));
    f.mesh.position.copy(ctr()); f.mesh.position.y += m * bodyH(D) * 0.9;
    f.mesh.rotation.set(Math.PI / 2 + Math.sin(f.t * 6 + i * 2) * 0.25, Math.cos(f.t * 5 + i) * 0.25, 0);
    f.mesh.scale.setScalar(Math.max(0.01, R0 * (1.05 - Math.abs(m) * 0.5) * lerp(2.6, 1, e) * (1 - gs.sq * 0.25) * (1 + Math.sin(f.t * 30 + i) * 0.04))); f.op = e;
  } }));
  hold(C, ...bands, ...ghosts);
  // stones torn loose and held in the air
  setGlow('rock0', pal[1]);
  const rocks = [];
  for (let i = 0, N = cnt(Sg ? 12 : 8); i < N; i++) {
    const an = (i / N) * TAU + rand(0.4), d = R0 * rand(1.5, 2.3), h = rand(0.6, 1.2) * (up + bodyH(D) * 0.6), s = rand(0.14, 0.28) * kd * (Sg ? 1.15 : 1), ax = rdir(1).normalize();
    const base = C.dh.clone().add(V(Math.cos(an) * d, 0, Math.sin(an) * d));
    rocks.push(solid(S, 'rock', { pos: base, s, glow: 0.8, col: STONE[i % 4], life: grip + 0.2, fn: (it) => {
      const e = ease.out(seg(it.t, i * 0.02, 0.5));
      const a2 = an + it.t * 1.5, dd = d * (1 - gs.sq * 0.35);
      it.pos.set(C.dh.x + Math.cos(a2) * dd, h * e + Math.sin(it.t * 40 + i) * 0.03, C.dh.z + Math.sin(a2) * dd);
      it.quat.setFromAxisAngle(ax, it.t * 2 + i); it.scale.setScalar(s * Math.min(1, e * 3) + 0.001);
    } }));
  }
  onEnd(C, () => rocks.forEach((r) => r.kill()));
  seal(S, C.dh, R0 * 1.8 * K, grip + 0.6, { pal, spin: -5, n: 8 });
  for (let i = 0; i < 4; i++) wave(S, ctr, R0 * 0.8, { pal: i % 2 ? pal2 : pal, r0: 3, ease: ease.in, life: 0.35, delay: i * (grip / 4.5), w: 0.04, wob: 0.03, lobes: 6 });
  orbiters(S, G.mote, ctr, 18 * K, R0 * 2.2, { cols: [pal[1], pal2[2]], y: -R0 * 0.7, jit: R0 * 1.4, rise: 0.4, r1: 0.3, w: 7, life: grip * 0.8, s: 0.18 * kd });
  if (Sg) seal(S, C.dh.clone().setY(topOf(D) + up + 1), R0 * 2.4, grip + 0.6, { pal: pal2, spin: 6, n: 8, face: V(0, 1, 0), order: 10, glow: 1.2 });
  await C.tw(grip, (k, t) => {
    gs.k = seg(t, 0, 0.2); gs.sq = ease.in(seg(t, 0.45, 1)); st.bend = 0.6 + t * 0.9;
    const jit = 0.03 + gs.sq * 0.08;
    o.position.set(C.dh.x + Math.sin(t * 90) * jit, up * ease.out(seg(t, 0, 0.45)) + Math.sin(t * 70) * jit, C.dh.z + Math.cos(t * 80) * jit);
    o.rotation.z = r0.z + Math.sin(t * 20) * 0.12 * t; o.rotation.x = r0.x - 0.15 * t;
    const q = 1 - gs.sq * 0.18 + Math.sin(t * 40) * 0.03; o.scale.set(D.s * q, D.s * (1 + gs.sq * 0.12), D.s * q);
    flash(D, pal[1], 0.3 + Math.sin(t * 35) * 0.15); S.light(ctr(), pal[1], 90); S.shake(0.05 + gs.sq * 0.15);
    S.post({ ab: 0.2 + gs.sq * 0.4 });
  }, ease.lin);
  const p = ctr(), KB = Sg ? 1.15 : 1;
  bands.forEach((f) => f.kill()); ghosts.forEach((f) => f.kill());
  for (const r of rocks) { debris(S, r.pos, 3, 7, { s: 0.1 * kd, glow: 0.6, dir: r.pos.clone().sub(p).normalize() }); r.kill(); }
  o.position.x = C.dh.x; o.position.z = C.dh.z; o.scale.setScalar(D.s); o.rotation.copy(r0); expr(C, D, null);
  const hit = land(C, p, pal, 1.6);
  S.post({ flash: Sg ? 0.3 : 0.18, col: 0xffb0f0, blur: 0.6, ab: 1, shock: 1, at: p }); S.shake(1);
  crackGlass(S, scr(S, p, 0, 0, R0), R0 * 2.4 * KB, { pal: [0, pal[1], pal[2], 0xffffff], life: 0.5, clear: 0.3 });
  burst(S, p, R0 * 1.4 * KB, { pal, life: 0.3 });
  blast(S, p, R0 * 1.9 * KB, { pal, life: 0.55 });
  pulses(S, p, 3, 0.07, R0 * 2.2 * KB, [pal, pal2], { wob: 0.03, lobes: 7 });
  spokes(S, p, 12, R0 * 0.8, R0 * 3 * K, pal, { pals: [pal, pal2], w: 0.09 });
  shards(S, p, 20 * K, 11 * kd, pal, { cols: [pal[1], pal2[2], pal[2]], s: 0.2 * kd, r: R0 * 0.6 });
  quake(S, C.dh, 4.5 * K, pal);
  surgeBlast(C, pal, pal2);
  S.setDim(0, 3);
  const y0 = o.position.y; let down = false;
  await C.tw(tail, (k, t) => {
    st.op = 0.9 * (1 - t); st.bend = 1.5 * (1 - t); tint(C, 0xf0c0ff, 0.6 * (1 - t));
    const f = seg(t, 0.15, 0.6); o.position.y = y0 * (1 - f * f);
    if (f >= 1 && !down) { down = true; dust(S, C.dh, 8, { r: radOf(D) * 0.8, sp: 4, s: 0.5 * kd }); if (hit) cracks(S, C.dh, 2.5 * K, { pal, glow: 1.8 }); }
  }, ease.lin);
}

// ---------- Hypnosis: a swinging golden coin draws the target into sleep ----------
export async function hypnosis(C) {
  const S = C.S, A = C.A, D = C.D, Sg = C.surge, K = Sg ? 1.35 : 1, kd = kOf(D), pal = DP.trance;
  surgeOn(C, pal, 0.5);
  const cs = clamp(sizeOf(A) * 0.3, 0.55, 1.0) * K, L = cs * 3.2;
  const pivot = C.at(Math.max(Math.min(A.r, 2.2), reachOf(A, C.dir)) + L * 0.5 + cs * 1.1, 0, Math.max(A.cy, 0.8) + L * 0.95);
  const F = frame(C, A, { ang: 1.25, pad: 0.3, top: 0.3, pts: [pivot.clone().add(V(0, 0.3, 0)), pivot.clone().addScaledVector(C.dir, L * 0.6 + cs).setY(pivot.y - L - cs), pivot.clone().setY(Math.max(0, pivot.y - L - cs))] });
  const swing = 0.8, coin = V(), rt = camRight(S).setY(0).normalize();
  const ang = (t) => Math.sin(t * 10 - 1.2) * 0.45;
  const at = (t, out) => { const a = ang(t); return out.copy(pivot).addScaledVector(rt, Math.sin(a) * L).add(_v.set(0, -Math.cos(a) * L, 0)); };
  at(0, coin);
  expr(C, A, 'determined'); C.play('charge', swing); snd('psychic');
  veil(S, loom(F, pivot.clone().setY(pivot.y - L), radOf(A) + 1.5), L * 2.4, swing + 0.1, { pal, alpha: 0.6, glow: 0.5, pull: behind(F, A), out: 0.85 });
  let now = 0;
  const pend = (off, op, s) => {
    const q = V();
    ribbon(S, (u, out) => out.lerpVectors(pivot, at(now - off, q), u), { st: R.line, pal: DP.coin, w: 0.035 * K + 0.01, life: swing + 0.05, n: 4, prof: () => 1, op, fn: (r, k) => { r.b = ease.out(seg(k, 0, 0.2)); } });
    emblem(S, E.coin, { pal: DP.coin, life: swing + 0.05, order: op < 1 ? 25 : 26, fn: (f, k) => {
      place(S, f.mesh, at(now - off, q), 'cam', ang(now - off)); f.mesh.scale.setScalar((cs / 0.7) * s * pop(seg(k, 0.05, 0.3)) + 0.001); f.A.y = seg(k, 0.3, 0.7); f.op = op;
    } });
  };
  pend(0.1, 0.25, 0.9); pend(0.05, 0.45, 0.95); pend(0, 1, 1);
  flare(S, pivot, cs * 0.9, { pal: DP.coin, life: 0.4 });
  spr(S, G.glint, pivot, { c: DP.coin[2], life: swing, I: 1.2, fn: (s, k, t) => { s.size = cs * 0.6 * env(k); s.rot = t * 3; } });
  for (let i = 0; i < 4; i++) S.after(0.2 + i * 0.16, () => wave(S, coin.clone(), cs * 3.2, { pal: i % 2 ? DP.psy : pal, life: 0.45, w: 0.035, r0: 0.3 }));
  if (Sg) seal(S, C.home, radOf(A) + 2, swing + 0.5, { pal, n: 6 });
  await C.tw(swing, (k, t) => { now = t * swing; at(now, coin); C.o.rotation.z = C.rot0.z + ang(now) * 0.12; tint(C, 0xd8c0ff, t * 0.6); }, ease.lin);
  C.o.rotation.copy(C.rot0); expr(C, A, null);

  // rings of suggestion roll across the field
  two(C, { ang: 0.45, top: Sg ? 2 : 0.8, extra: Sg ? 0.8 : 0 });
  const a = mouthOf(C).add(V(0, bodyH(A) * 0.15, 0)), b = C.target().add(V(0, bodyH(D) * 0.15, 0)), { T } = basis(a, b), fly = 0.4;
  C.play('shoot', 0.6); snd('psychic');
  for (let i = 0, n = Sg ? 8 : 6; i < n; i++) hoop(S, { pal: i % 2 ? DP.psy : pal, life: fly, delay: i * 0.05, th: 0.05, glow: 1, fn: (f, k) => {
    f.mesh.position.lerpVectors(a, b, k); f.mesh.lookAt(_v.copy(f.mesh.position).add(T));
    f.mesh.scale.setScalar((0.3 + Math.sin(Math.PI * k * 0.8) * 1.1) * K * kd); f.op = env(k, 0.15, 0.2);
  } });
  for (let i = 0; i < 2; i++) ribbon(S, helix(line(a, b), a, b, 0.3, 1.1 * K, 3, i * Math.PI, 10), { st: R.line, pal: i ? DP.coin : pal, w: 0.07 * K, life: fly + 0.35, win: 0.8, ease: ease.lin, n: 80, prof: PROF.leaf });
  await C.wait(fly + 0.1);

  const es = clamp(sizeOf(D) * 0.6, 1.05, 1.9) * (Sg ? 1.2 : 1);
  const F2 = frame(C, D, { ang: 0.7, pad: 0.35, top: es * 1.7, wide: es * (Sg ? 2.2 : 0.9) });
  if (!strike(C)) { S.setDim(0, 4); wave(S, b, sizeOf(D), { pal, life: 0.35, op: 0.6 }); return C.tw(0.4, (k) => tint(C, 0xd8c0ff, 0.6 * (1 - k))); }
  C.dFlash = true; expr(C, D, 'dizzy');
  const doze = 1.0, pull = behind(F2, D);
  const back = loom(F2, C.target(), radOf(D) + 1);
  sigil(S, SIG.hypno, { pal: [0x2a1060, 0xa060ff, 0xff70d0, 0xffffff], life: doze + 0.2, z: 0.8, order: 6, pull, fn: (f, k) => { place(S, f.mesh, back); f.mesh.scale.setScalar(sizeOf(D) * 2.2 * K * (0.6 + 0.4 * ease.out(seg(k, 0, 0.3)))); f.op = env(k, 0.15, 0.4); } });
  const over = headOf(D).add(V(0, es * 0.85, 0));
  const eye = (p, s, d) => emblem(S, E.doze, { pal, life: doze - d, delay: d, fn: (f, k) => {
    place(S, f.mesh, p); f.mesh.scale.setScalar(s * pop(seg(k, 0, 0.18)) + 0.001);
    // two heavy blinks, then shut
    f.A.y = k < 0.25 ? 1 : k < 0.37 ? 1 - 0.6 * Math.sin(Math.PI * seg(k, 0.25, 0.37)) : 1 - ease.io(seg(k, 0.4, 0.58));
    f.op = 1 - seg(k, 0.85, 1);
  } });
  eye(over, es, 0);
  if (Sg) for (const sd of [-1, 1]) eye(scr(S, over, sd * es * 2.1, -es * 0.5), es * 0.6, 0.08);
  const fd = C.dh.clone().setY(baseOf(D));
  spiral(S, fd, radOf(D) + 0.4, bodyH(D) + 0.6, doze, { n: Sg ? 4 : 2, pals: [pal, DP.psy], w: 0.14 * kd, spin: 5, r1: radOf(D) * 0.7, twist: 1 });
  groundRing(S, C.dh, 3 * kd * K, { pal, life: 0.8 });
  S.after(doze * 0.5, () => {
    expr(C, D, 'closed');
    const r2 = camRight(S), zk = kd * (Sg ? 1.2 : 1);
    for (let i = 0; i < (Sg ? 6 : 3); i++) {
      const sd = i > 2 ? -1 : 1, j = i % 3, base = scr(S, headOf(D), sd * (es * 0.9 + j * 0.55 * zk), (-0.3 + j * 0.55) * zk, 0.6), s0 = (0.32 + j * 0.11) * zk;
      spr(S, G.z, base, { c: 0x8c9cff, life: 1.2, delay: j * 0.12, I: 0.6, fn: (s, k, t) => {
        s.p.copy(base).addScaledVector(r2, sd * (k * 0.3 + Math.sin(t * 4 + j) * 0.06) * zk); s.p.y += k * 0.4 * zk;
        s.size = s0 * pop(seg(k, 0, 0.2)) * (1 - seg(k, 0.75, 1)); s.rot = 0.2 * sd + Math.sin(t * 3 + j) * 0.12;
      } });
    }
  });
  if (Sg) { twinkles(S, b, 26, 3.5, [pal[2], DP.coin[2], DP.psy[2]], { over: 0.8, s: 0.4 }); seal(S, C.dh, radOf(D) + 2.5, 1.3, { pal }); }
  await C.tw(doze, (k, t) => {
    const e = Math.sin(Math.PI * t), nod = ease.io(seg(t, 0.4, 0.7)) * (1 - seg(t, 0.9, 1));
    D.c.obj.rotation.z = C.drot0.z + Math.sin(t * 10) * 0.12 * e * (1 - nod);
    D.c.obj.rotation.x = C.drot0.x + nod * 0.12;
    flash(D, pal[1], 0.22 * e); tint(C, 0xd8c0ff, 0.6 * (1 - seg(t, 0.5, 1)));
  }, ease.lin);
}

// ---------- Amnesia: every thought is wiped away, leaving a calm, guarded mind ----------
export async function amnesia(C) {
  const S = C.S, A = C.A, Sg = C.surge, K = Sg ? 1.3 : 1, ka = kOf(A), sz = sizeOf(A), pal = DP.blank;
  surgeOn(C, pal, 0.3);
  const cs = clamp(sz * 0.7, 1.15, 2.2) * (Sg ? 1.2 : 1);
  const F = frame(C, A, { ang: 0.6, top: cs * 1.6, wide: cs * (Sg ? 1.3 : 0.7), pad: 0.3, push: 0.05, ground: true });
  const fl = facing(C), life = 1.75;
  const at = scr(S, headOf(A).add(V(0, cs * 0.72, 0)), fl * cs * 0.65, 0, 0.3);
  veil(S, scr(S, C.mid(), 0, cs * 0.5, -radOf(A) - 1.5), sz * 3, life + 0.2, { pal: [0x2a2060, 0x8070e0, 0, 0], alpha: 0.45, glow: 0.4, pull: behind(F, A) });
  snd('pop'); expr(C, A, 'happy');
  const t0 = 0.5, t1 = 0.85;
  emblem(S, E.thought, { pal: [0x3a2a90, 0x8a78f0, 0xcfc4ff, 0xffffff], life, z: fl, fn: (f) => {
    const t = f.t, g = pop(seg(t, 0, 0.3)) * (1 - ease.in(seg(t, life - 0.2, life)));
    place(S, f.mesh, _v.copy(at).setY(at.y + Math.sin(t * 4) * 0.05 * cs), 'cam', Math.sin(t * 3) * 0.04);
    f.mesh.scale.setScalar(cs * g + 0.001); f.A.y = ease.io(seg(t, t0, t1)); f.A.w = Math.floor(seg(t, t1, t1 + 0.36) * 3.99);
  } });
  await C.wait(t0);
  // the memories tumble out and drift off
  snd('whoosh'); expr(C, A, 'dizzy');
  const rt = camRight(S), up = camUp(S), kinds = [G.star, G.heart, G.note, G.moon, G.star, G.heart, G.notes];
  const cols = [0xffb030, 0xff5c90, 0x5090ff, 0xa070ff, 0xffb030, 0xff5c90, 0x5090ff];
  for (let i = 0; i < (Sg ? 14 : 7); i++) {
    const j = i % 7, from = scr(S, at, ((j % 4) - 1.5) * 0.3 * cs, (j < 4 ? 0.27 : 0) * cs, 0.2);
    spr(S, kinds[j], from, { c: cols[j], v: rt.clone().multiplyScalar(rand(1.5, 4) * cs * 0.8).addScaledVector(up, rand(-0.5, 2.5) * cs * 0.7), s: 0.2 * cs, s1: 0.05, life: 0.8, delay: (j % 4) * 0.07, drag: 1.5, spin: rand(-6, 6), wob: 3, pop: 0.1, I: 0.6 });
  }
  motes(S, at, 14, 3 * cs, pal, { r: cs * 0.5, over: 0.3, life: 0.6 });
  await C.tw(t1 - t0, (k, t) => { C.o.rotation.z = C.rot0.z + Math.sin(t * 18) * 0.06; }, ease.lin);
  for (let i = 0; i < 3; i++) S.after(0.09 + i * 0.09, () => snd('blip'));
  // a puzzled tilt
  const q = scr(S, headOf(A), -fl * (radOf(A) + cs * 0.45), cs * 0.2, 0.4);
  const huh = (p, s, d, roll) => emblem(S, E.huh, { pal: DP.coin, life: 0.75, delay: d, fn: (f, k) => { place(S, f.mesh, p, 'cam', roll + Math.sin(f.t * 8) * 0.12); f.mesh.scale.setScalar(s * pop(seg(k, 0, 0.25)) * (1 - seg(k, 0.8, 1)) + 0.001); } });
  huh(q, cs * 0.5, 0.15, fl * 0.2);
  if (Sg) { huh(scr(S, q, -fl * cs * 0.6, -cs * 0.5), cs * 0.3, 0.3, fl * 0.4); huh(scr(S, at, fl * cs * 1.1, -cs * 0.5), cs * 0.32, 0.25, -fl * 0.3); }
  await C.tw(0.4, (k) => { C.o.rotation.z = C.rot0.z + 0.16 * k; }, ease.out);

  // an empty mind has nothing to trouble it
  const ok = strike(C);
  if (ok) {
    expr(C, A, 'closed'); snd('buff');
    const R0 = Math.max(radOf(A) * 1.25, bodyH(A) * 0.68) + 0.2, c = C.mid();
    ward(S, { pal: Sg ? DP.psy : pal, life: 1.0, fn: (f, k) => { f.mesh.position.copy(c); f.mesh.scale.setScalar(R0 * K * (0.7 + 0.3 * pop(seg(k, 0, 0.3))) + 0.01); f.A.z = lerp(-1.3, 1.3, seg(k, 0.05, 0.7)); f.mesh.rotation.y = f.t; f.op = 0.75 * env(k, 0.1, 0.35); } });
    chevrons(S, A, true, pal, Sg ? 12 : 8);
    S.after(0.2, () => chevrons(S, A, true, DP.psy2, Sg ? 8 : 5));
    groundRing(S, C.home, 3 * ka * K, { pal, life: 0.7 });
    ripples(S, C.home, R0 * 2.2, 0.9, { pal, face: 'ground', order: 4, n: 3, speed: 1.5 });
    twinkles(S, c, 14 * K, R0 * 1.2, [pal[2], 0xffffff, DP.psy[2]], { over: 0.6, s: 0.3, rise: 1 });
    orbiters(S, G.mote, C.home.clone().setY(baseOf(A)), 16 * K, R0, { cols: [pal[1], pal[2]], rise: bodyH(A) + 0.5, w: 3, life: 0.9, s: 0.16 * ka });
    if (Sg) { rays(S, scr(S, c, 0, 0, -R0), R0 * 3.5, 1, { pal, pull: behind(F, A) }); seal(S, C.home, R0 * 2.2, 1.1, { kind: ME.lotus, pal }); S.post({ shock: 0.6, flash: 0.12, col: pal[2], at: c }); }
  }
  const z0 = C.o.rotation.z;
  await C.tw(0.6, (k, t) => { C.o.rotation.z = lerp(z0, C.rot0.z, ease.io(t)); if (ok) flash(A, pal[1], 0.3 * Math.sin(Math.PI * t)); }, ease.lin);
}
