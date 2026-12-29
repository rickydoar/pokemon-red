import { GEO } from '../../geo.js';
import { V, TAU, cnt, seg, rdir, ease, clamp, lerp, rand, SH } from '../../stage.js';
import { snd, groundRing, flare, glowAt, sparks, slash } from '../../kit.js';
import { MP, scr, tint } from './core.js';
import { G, spr } from './sprites.js';
import { K as CARD, E, card, emblem, place, wave, arcs, seal, glintLine, rays, glow } from './cards.js';
import { R, PROF, ribbon, bez, helix } from './ribbons.js';
import { M, solid, hoop, orb, lightColumn, lotus, skyDome } from './solids.js';
import { behind, strike, mouthOf, scaleOf, radOf, bodyH, baseOf, flash, onEnd, frame, two, inShot, surgeOn, impact, scatter, motes, orbiters, spiral, twinkles } from './common.js';

const PETALS = [0xff5aae, 0xff90cc, 0xb080ff, 0xffc0e4];
const FLIES = [0xff60b8, 0xa070ff, 0x50c8ff];
const petals = (S, p, n, sp, o = {}) => scatter(S, G.petal, p, n, sp, { cols: PETALS, s: 0.17, life: 1.5, g: 1.2, drag: 2.2, wob: 4, spin: 8, flip: 7, I: 0.4, ...o });
const flies = (S, p, n, sp, o = {}) => scatter(S, G.fly, p, n, sp, { cols: FLIES, s: 0.3, life: 1.4, g: -1.5, drag: 2, wob: 6, I: 0.6, ...o });

// A breeze from a to b that curls through one loop on the way.
function loopPath(a, b, o) {
  const T = V().subVectors(b, a), L = Math.max(1, T.length()), side = V(-T.z, 0, T.x).normalize();
  return (u, out) => {
    out.lerpVectors(a, b, u);
    const env = Math.sin(Math.PI * u);
    out.addScaledVector(side, o.x * env + Math.sin(u * 7 + o.ph) * 0.3 * env);
    out.y += o.y * env + Math.sin(u * 5 + o.ph) * 0.3 * env;
    if (o.r) {
      const l = seg(u, o.at - 0.2, o.at + 0.2), an = l * TAU;
      out.addScaledVector(T, (Math.sin(an) * o.r * 1.5) / L); out.y += (1 - Math.cos(an)) * o.r;
      out.addScaledVector(side, Math.sin(an) * o.r * 0.4);
    }
    out.y = Math.max(0.25, out.y);
    return out;
  };
}

// ---------- Fairy Wind: curling ribbons of breeze carrying petals and butterflies ----------
export async function fairywind(C) {
  const S = C.S, A = C.A, D = C.D, Sg = C.surge, pal = MP.fairy, pal2 = MP.lilac, ka = scaleOf(A), kd = scaleOf(D), K = Sg ? 1.6 : 1;
  surgeOn(C, pal, 0.35);
  frame(C, A, { ang: 0.8, pad: Sg ? 0.8 : 0.6, top: 0.6 * K });
  const ch = Sg ? 0.55 : 0.38, lift = 0.35 * K; C.play('charge', ch); snd('whoosh');
  const fa = C.home.clone().setY(baseOf(A));
  spiral(S, fa, radOf(A) + 0.5, bodyH(A) + 0.8 * K, ch + 0.4, { n: Sg ? 5 : 4, pals: [pal, pal2, pal, MP.mint], w: 0.2 * ka * (Sg ? 1.3 : 1), spin: 9, twist: 1 });
  orbiters(S, G.fly, fa, Sg ? 6 : 3, radOf(A) + 0.9, { exact: true, cols: FLIES, y: bodyH(A) * 0.3, rise: bodyH(A) * 0.6, w: 7, life: ch + 0.25, s: 0.3 * ka, bob: 0.25 });
  seal(S, C.home, radOf(A) + 1.2 * K, ch + 0.6, { kind: E.lotus, pal, glow: 0.9 });
  orbiters(S, G.petal, fa, 18 * K, radOf(A) + 0.6, { cols: PETALS, rise: bodyH(A) + 0.5, w: 8, life: ch + 0.3, over: 0.15, s: 0.17 * ka });
  await C.tw(ch, (k) => { C.o.position.y = lift * k; C.lunge(-0.6 * k); flash(A, pal[1], 0.2 * k); }, ease.out);
  flash(A); C.play('shoot', 0.8); C.lunge(1); snd('psychic');
  const rd = radOf(D) + 0.4, fd = C.dh.clone().setY(baseOf(D) * 0.5), H = bodyH(D) + (Sg ? 3.6 : 1.6);
  // hold the whirlwind that closes around the target
  const crown = fd.clone().setY(fd.y + H * 0.95);
  two(C, { top: Sg ? 3 : 1.6, ang: 0.4, extra: Sg ? 0.8 : 0.2, drift: 0.4, pts: [crown, crown.clone().addScaledVector(C.dir, rd * 1.8 + 0.6).add(V(rd, 0, 0)), fd.clone().addScaledVector(C.dir, Sg ? rd + 2.4 : rd * 1.5)] });
  const a = mouthOf(C), b = C.target(), fly = 0.55, n = Sg ? 9 : 6, pals = [pal, pal2, pal, MP.mint];
  for (let i = 0; i < n; i++) {
    const m = i / (n - 1) - 0.5, loop = i % 3 === 1;
    const lane = ((i * 0.618 + 0.3) % 1);
    const path = loopPath(a.clone(), b.clone().add(rdir(0.4 * kd)), { x: m * 3 * K, y: loop ? 0.8 * K : (-0.8 + lane * 3.6) * K, ph: i * 1.7, at: 0.4 + (i % 2) * 0.15 + (i > 3 ? 0.12 : 0), r: loop ? 0.7 * K : 0 });
    const d = i * 0.04, life = fly * 1.8, pp = pals[i % 4];
    ribbon(S, path, { pal: pp, w: (loop ? 0.24 : 0.3) * K, life, delay: d, win: 0.8, ease: ease.lin, n: 80, prof: PROF.leaf, I: 0.7, twist: loop ? 0 : 1.2 });
    ribbon(S, (u, out) => { path(u, out); out.y += 0.28 * K * Math.sin(u * 9 + i); return out; }, { st: i % 2 ? R.line : R.air, pal: pp, c2: 0xffffff, w: (i % 2 ? 0.05 : 0.3) * K, life, delay: d + 0.05, win: 0.7, ease: ease.lin, n: 80, prof: PROF.leaf });
    for (let j = 0, N = cnt(8 * K); j < N; j++) {
      const off = rdir(0.6 * K), fly1 = j === 0, gl = j === 1 || j === 2, s0 = rand(0.16, 0.25) * Math.sqrt(K);
      spr(S, fly1 ? G.fly : gl ? G.mote : G.petal, a, { c: fly1 ? FLIES[i % 3] : PETALS[(i + j) % 4], life: fly * 1.1, delay: d + rand(0, 0.2), I: gl ? 1.2 : 0.5, fn: (s, k, t) => {
        path(k, s.p); s.p.addScaledVector(off, Math.sin(Math.PI * k) * 1.6); s.size = (fly1 ? s0 * 1.9 : s0) * Math.min(1, k * 6) * (1 - seg(k, 0.85, 1));
        if (fly1) s.par = t * 22; else if (!gl) { s.rot = t * 9 + j; s.sx = 0.4 + 0.6 * Math.abs(Math.sin(t * 10 + j)); }
      } });
    }
  }
  // a soft body of wind under the ribbons, and a stream of sparkle
  for (let i = 0; i < 3; i++) ribbon(S, loopPath(a.clone(), b.clone(), { x: (i - 1) * 1.2 * K, y: (0.3 + i * 0.8) * K, ph: i * 2.1 }), { st: R.air, pal: pals[i === 2 ? 3 : i], w: 0.75 * K, life: fly * 1.7, delay: i * 0.05, win: 0.9, ease: ease.lin, n: 48, prof: PROF.leaf, op: 0.55 });
  for (let i = 0, N = cnt(26 * K); i < N; i++) {
    const path = loopPath(a.clone(), b.clone(), { x: rand(-1.5, 1.5) * K, y: rand(-0.5, 2.6) * K, ph: rand(0, 6) }), s0 = rand(0.14, 0.26) * K;
    spr(S, G.glint, a, { c: i % 3 ? 0xffc0e8 : 0xffffff, life: fly, delay: rand(0, 0.35), I: 1.3, fn: (s, k) => { path(k, s.p); s.size = s0 * Math.sin(Math.PI * k); s.rot = k * 3; } });
  }
  S.grassWave(C.home, 10, 0.9);
  await C.tw(fly, (k) => { C.o.position.y = lift * (1 - k); });
  const hit = strike(C); impact(C, b, pal);
  spiral(S, fd, rd, H, 1.0, { n: Sg ? 7 : 4, pals, w: 0.2 * kd * K, r1: rd * 1.6, spin: 10, turns: 1.1, twist: 1 });
  spiral(S, fd, rd * 1.1, H, 0.9, { n: 2, pal, st: R.air, w: 0.4 * kd, r1: rd * 1.5, spin: 8 });
  orbiters(S, G.petal, fd, 28 * K, rd, { cols: PETALS, rise: H, w: 9, r1: 1.5, life: 0.9, over: 0.2, s: 0.19 * kd });
  wave(S, b, 2.3 * kd * K, { pal, w: 0.05 });
  arcs(S, b, 2 * kd * K, { pal: pal2, life: 0.6, spin: 7 });
  glow(S, b, 2.6 * kd * K, 0.7, { pal, glow: 0.7 });
  flare(S, b, 1.4 * kd * K, { pal, life: 0.3 });
  scatter(S, G.heart, b, 5 * K, 6 * kd, { cols: [0xff70b8, 0xffa0d8], s: 0.26 * kd, life: 0.8 });
  scatter(S, G.bloom, b, 5 * K, 6 * kd, { cols: PETALS, s: 0.24 * kd, life: 1.0, spin: 5, g: 1 });
  twinkles(S, b, 14 * K, 1.8 * kd * K, [0xffb0e0, 0xd0c0ff, 0xffffff], { over: 0.6, s: 0.3 });
  if (Sg) {
    lotus(S, C.dh, rd + 2.5, 2.4, 1.3, { pal });
    seal(S, C.dh, rd + 3.5, 1.4, { kind: E.lotus, pal, glow: 1 });
    for (let i = 0; i < 2; i++) S.after(0.15 + i * 0.2, () => slash(S, b, 3.5, { pal: i ? pal2 : pal, roll: i * 2.4 + 0.5, w: 0.3, span: 3.2, flip: !!i }));
    S.setDim(0, 2.5);
  }
  const r0 = C.drot0;
  await C.tw(Sg ? 0.75 : 0.5, (k, t) => { C.lunge(1 - t); if (!hit) return; D.c.wobble = 0.6; D.c.obj.position.y = Math.sin(Math.PI * t) * (Sg ? 2.2 : 0.4); if (Sg) D.c.obj.rotation.y = r0.y + ease.io(t) * TAU * 2; else D.c.obj.rotation.z = r0.z + Math.sin(t * 12) * 0.1 * (1 - t); }, ease.lin);
  petals(S, b, 18 * K, 6 * kd * K, { r: 0.8, up: 1.5 });
  flies(S, b, 4 * K, 4 * kd, { r: 0.8, up: 1 });
  await C.wait(0.15);
}

// ---------- Moonblast: night falls, the moon rises and its power is hurled ----------
export async function moonblast(C) {
  const S = C.S, A = C.A, D = C.D, Sg = C.surge, pal = MP.moon, ka = scaleOf(A), kd = scaleOf(D), K = Sg ? 1.5 : 1;
  S.setDim(Sg ? 0.95 : 0.85, 6); S.setVig(0.5);
  const ch = Sg ? 1.0 : 0.9, fly = Sg ? 0.45 : 0.4, tail = Sg ? 1.0 : 0.8, total = ch + fly + tail;
  const lift = 0.6 * K, R0 = (Sg ? 0.95 : 0.65) * clamp(ka, 0.9, 1.3);
  const src = C.at(radOf(A) * 0.6 + R0 + 0.3, 0, A.h + lift + R0 * 0.5), at = src.clone();
  const F = frame(C, A, { ang: 1.0, pitch: -0.06, fov: 48, pad: 0.3, top: 3.2 + (Sg ? 1 : 0), lead: 0.6, push: 0.05, pts: [src] });
  const fwd = F.r.dot(C.dir) >= 0 ? 1 : -1;
  // Hang the moon at a chosen spot of the current shot, well behind the fighters.
  const sky = V(); let MR = 1;
  const hang = (F, x, y, size, back) => { const s = inShot(F, x, y, F.d + back); sky.copy(s.p); MR = s.hh * size; };
  hang(F, -fwd * 0.32, 0.36, Sg ? 0.44 : 0.4, 9);
  let pull = behind(F, A) + 1;
  const dome = skyDome(S, total + 0.5, { pal: MP.night, alpha: 0.9, stars: 1, src: sky.clone().sub(F.pos).normalize(), srcI: 1, inn: 0.45, out: 0.7, r: 40, pull, fade: 0.3, floor: 1 });
  const moonAt = sky.clone(), mlife = total + 0.3;
  C.play('charge', ch); snd('psychic');
  solid(S, M.moon, GEO.sphere(), { pal: [0x6a58c0, 0xa888e0, 0xf2c8dc, 0xfff6e0], life: mlife, glow: 0.8, order: 5, fn: (f) => {
    const e = ease.out(seg(f.t, 0, 0.7)); moonAt.copy(sky); moonAt.y -= (1 - e) * MR * 1.2;
    f.mesh.position.copy(moonAt); f.mesh.scale.setScalar(MR * (0.8 + 0.2 * e)); f.pull = pull;
    f.op = Math.min(1, f.t / 0.35) * (1 - seg(f.t, mlife - 0.6, mlife));
  } });
  card(S, CARD.halo, { pal, life: mlife, order: 4, glow: 1, fn: (f) => { place(S, f.mesh, moonAt); f.pull = pull; f.mesh.scale.setScalar(MR * 2.4); f.A.y = seg(f.t, 0.15, 0.7); f.op = 1 - seg(f.t, mlife - 0.6, mlife); } });

  let g = 0.01;
  const parts = [
    orb(S, { pal, life: 4, glow: 1.2, fn: (f, k, dt) => { f.mesh.position.copy(at); f.mesh.scale.setScalar(Math.max(0.01, g * (1 + Math.sin(f.t * 30) * 0.04))); f.mesh.rotation.y += dt * 6; } }),
    glow(S, at, () => g * 3 + 0.01, 4, { pal, glow: 0.7, out: 1 }),
    card(S, CARD.rays, { pal, life: 4, glow: 0.6, order: 11, fn: (f) => { place(S, f.mesh, at, 'cam', f.t); f.mesh.scale.setScalar(g * 3.2 + 0.01); } }),
    ...[0, 1].map((i) => hoop(S, { pal: i ? MP.lilac : MP.fairy, life: 4, th: 0.035, glow: 1.2, fn: (f) => { f.mesh.position.copy(at); f.mesh.scale.setScalar(Math.max(0.01, g * (1.5 + i * 0.3))); f.mesh.rotation.set(1.1 + i * 1.3 + f.t * 2, f.t * 5 * (i ? -1 : 1), 0); } })),
  ];
  onEnd(C, () => parts.forEach((f) => f.kill()));
  // moonlight streaming down into the orb
  for (let i = 0; i < (Sg ? 12 : 8); i++) {
    const from = sky.clone().lerp(src, 0.3).add(rdir(MR * 0.6));
    ribbon(S, bez(from, from.clone().lerp(src, 0.6).add(rdir(3)), src), { st: R.line, pal: i % 2 ? MP.lilac : pal, c2: 0xfffbe8, w: 0.18 * K, life: 0.6, delay: 0.15 + i * 0.045, win: 0.5, ease: ease.in, I: 1.1 });
  }
  for (let i = 0, N = cnt(50 * K); i < N; i++) { const from = sky.clone().lerp(src, rand(0.3, 0.5)).add(rdir(MR * 0.7)); S.P.add(SH.spark, from, src.clone().sub(from).divideScalar(0.45), { c: 0xffe0f4, c2: pal[1], s: 0.07, life: 0.45, delay: rand(0.1, ch - 0.35), str: 0.04, I: 2 }); }
  seal(S, C.home, radOf(A) + 1.6 * K, ch + 0.8, { kind: E.lotus, pal, glow: 1 });
  orbiters(S, G.moon, C.home.clone().setY(baseOf(A)), 4, radOf(A) + 0.8, { exact: true, cols: [0xffe8a0], y: 0.4, rise: bodyH(A), w: 5, life: ch + 0.2, s: 0.32 * ka, I: 1 });
  await C.tw(ch, (k, t) => { g = R0 * ease.out(seg(t, 0.15, 1)); C.o.position.y = lift * k; C.lunge(-0.7 * k); flash(A, pal[1], 0.25 * k); tint(C, 0xb8b4ff, k * 0.8); S.light(src, pal[1], 120 * k); S.shake(0.06 * k); }, ease.out);

  flash(A); C.play('shoot', 0.8); C.lunge(1.1); snd('whoosh');
  const F2 = two(C, { top: Sg ? 4.5 : 3, ang: 0.3, pitch: 0.03, fov: 48, extra: Sg ? 1.5 : 0.6, topA: lift + R0 * 2, drift: 0.5 });
  hang(F2, -fwd * 0.3, 0.48, Sg ? 0.34 : 0.3, 10);
  pull = dome.pull = behind(F2, A, D) + 2.5;
  const sd = sky.clone().sub(F2.pos).normalize(); dome.B.set(sd.x, sd.y, sd.z, 1);
  const b = C.front(0.2), path = bez(src, src.clone().lerp(b, 0.5).add(V(0, 1.4 * K, 0)), b);
  const follow = (len) => (r, k, t) => { r.b = ease.in(seg(t, 0, fly)); r.a = Math.max(r.b - len, ease.in(seg(t, fly, fly * 2))); };
  ribbon(S, path, { st: R.beam, pal, w: R0 * 1.05, life: fly * 2, fn: follow(0.8), I: 0.6 });
  for (let i = 0; i < 3; i++) ribbon(S, helix(path, src, b, R0 * 0.8, R0 * 1.8, 1.5, (i / 3) * TAU, 10), { pal: i % 2 ? MP.lilac : MP.fairy, w: R0 * 0.35, life: fly * 2, fn: follow(0.9), twist: 1 });
  S.emit(fly, 80, () => motes(S, at, 1.2, 2, pal, { r: R0, s: 0.22 * K, life: 0.6 }));
  S.post({ blur: 0.4, at: b });
  await C.tw(fly, (k) => { path(k, at); }, ease.in);
  parts.forEach((f) => f.kill());

  const p = C.target(), KR = clamp(kd, 0.9, 1.5) * K;
  const hit = strike(C); impact(C, p, pal, 1.8);
  S.post({ flash: Sg ? 0.35 : 0.22, col: 0xffd0f0, blur: 0.6, ab: 0.7, shock: 1, at: p }); S.shake(1);
  orb(S, { pal, life: 0.45, glow: 1.5, order: 20, fn: (f, k) => { f.mesh.position.copy(p); f.mesh.scale.setScalar(R0 * (1 + 2.2 * ease.out(k))); f.ero = 0.1 + k * 0.95; } });
  // a great crescent blooms behind the blast
  emblem(S, E.moon, { pal, life: 1.1, order: 6, glow: 1, pull: behind(F2, D), fn: (f, k) => {
    place(S, f.mesh, scr(S, p, 0, 1.2 * KR, -radOf(D) - 1.5), 'cam', lerp(-0.8, 0.3, ease.out(k)));
    f.mesh.scale.setScalar(3.2 * KR * (0.5 + 0.5 * ease.out(seg(k, 0, 0.4)))); f.A.y = seg(k, 0, 0.15); f.op = 1 - seg(k, 0.5, 1);
  } });
  rays(S, p, 6 * KR, 1.0, { pal, glow: 1 });
  glintLine(S, p, 6 * KR, { pal, life: 0.4 });
  flare(S, p, 2.6 * KR, { pal, life: 0.4 });
  for (let i = 0; i < 3; i++) wave(S, p, (2.6 + i * 1.1) * KR, { pal: i % 2 ? MP.lilac : pal, life: 0.6, delay: i * 0.09, w: 0.045 });
  arcs(S, p, 3.4 * KR, { pal: MP.lilac, life: 0.7, spin: 4 });
  groundRing(S, C.dh, 7 * K, { pal, life: 0.8 });
  seal(S, C.dh, 3.5 * KR, 1.6, { kind: E.lotus, pal, glow: 1 });
  lightColumn(S, C.dh, 1.3 * KR, 16, 1.3, { pal, glow: 1.2 });
  scatter(S, G.moon, p, 10 * K, 11 * KR, { cols: [0xffe8a0, 0xffb0e0], s: 0.38 * KR, life: 1.0, spin: 6, I: 1 });
  scatter(S, G.star, p, 12 * K, 13 * KR, { cols: [0xfff0b0, 0xff90d0, 0xc0a0ff], s: 0.26 * KR, life: 1.0, spin: 5, I: 1 });
  sparks(S, p, 40 * K, 20 * K, { pal, g: 2, l: 1.4 });
  twinkles(S, p.clone().setY(2.2), 28 * K, 3.5 * KR, [0xfff0c0, 0xffb0e8, 0xc8b0ff], { over: 1.2, s: 0.35, rise: -0.5 });
  glowAt(S, C.dh, 8 * K, { pal, ground: true, life: 1.4, glow: 0.8 });
  if (Sg) {
    spiral(S, C.dh, radOf(D) + 1.2, 11, 1.3, { n: 5, pals: [MP.fairy, MP.lilac], w: 0.45, spin: 8, twist: 1 });
    lotus(S, C.dh, radOf(D) + 3, 3.5, 1.3, { pal });
    for (let i = 0; i < 8; i++) { // falling stars
      const an = (i / 8) * TAU, e = C.dh.clone().add(V(Math.cos(an) * 3.5, 0.2, Math.sin(an) * 3.5)), s0 = e.clone().add(V(-4, 12, 2));
      ribbon(S, (u, out) => out.lerpVectors(s0, e, u), { st: R.line, pal, c2: 0xffffff, w: 0.3, life: 0.5, delay: 0.1 + i * 0.05, win: 0.6, ease: ease.lin, n: 8 });
      S.after(0.4 + i * 0.05, () => { groundRing(S, e, 2.5, { pal, life: 0.4 }); scatter(S, G.star, e, 3, 6, { c: 0xffe080, s: 0.3, up: 3 }); });
    }
  }
  S.after(0.5, () => S.setDim(0, 2.5));
  await C.tw(tail, (k, t) => { tint(C, 0xb8b4ff, 0.8 * (1 - t)); C.o.position.y = lift * (1 - ease.io(t)); C.lunge(1 - t); if (hit) D.c.obj.position.y = Math.sin(Math.PI * Math.min(1, t * 1.3)) * (Sg ? 1.8 : 0.6); }, ease.lin);
}
