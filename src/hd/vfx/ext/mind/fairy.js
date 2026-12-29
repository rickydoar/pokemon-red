import { GEO } from '../../geo.js';
import { V, TAU, cnt, seg, rdir, ease, clamp, lerp, rand, SH } from '../../stage.js';
import { snd, faceCam, ring, groundRing, star, flare, glowAt, sparks, glints, gather, slash } from '../../kit.js';
import { MP, scr, camRight, camUp, tint } from './core.js';
import { G, spr } from './sprites.js';
import { K, card, wave, seal, glintLine, veil, rays } from './cards.js';
import { R, PROF, ribbon, bez, bez3, line, helix } from './ribbons.js';
import { M, solid, hoop, orb, column } from './solids.js';
import { sizeOf, scaleOf, radOf, flash, expr, frame, two, surgeOn, impact, scatter, motes, orbiters, spiral, feed } from './common.js';

const PETALS = [0xff7ac0, 0xffa8d8, 0xc8a0ff, 0xffd0ec];
const petals = (S, p, n, sp, o = {}) => scatter(S, G.petal, p, n, sp, { cols: PETALS, s: 0.16, life: 1.4, g: 1.2, drag: 2.2, wob: 4, spin: 8, flip: 7, I: 0.4, ...o });
const flies = (S, p, n, sp, o = {}) => scatter(S, G.fly, p, n, sp, { cols: [0xff80c8, 0xb890ff, 0x80d8ff], s: 0.28, life: 1.3, g: -1.5, drag: 2, wob: 6, I: 0.6, ...o });

// A breeze path from a to b with one loop-the-loop in the middle.
function loopPath(a, b, o) {
  const T = V().subVectors(b, a), side = V(-T.z, 0, T.x).normalize();
  return (u, out) => {
    out.lerpVectors(a, b, u);
    const env = Math.sin(Math.PI * u);
    out.addScaledVector(side, o.x * env + Math.sin(u * 7 + o.ph) * 0.3 * env);
    out.y += o.y * env + Math.sin(u * 5 + o.ph) * 0.35 * env;
    const l = seg(u, o.at - 0.18, o.at + 0.18), an = l * TAU, w = Math.sin(Math.PI * l);
    const fw = Math.sin(an) * o.r * 1.3, upw = (1 - Math.cos(an)) * o.r;
    const L = T.length();
    out.addScaledVector(T, fw / L); out.y += upw * (0.6 + 0.4 * w);
    out.addScaledVector(side, Math.sin(an) * o.r * 0.5);
    return out;
  };
}

// ---------- Fairy Wind ----------
export async function fairywind(C) {
  const S = C.S, A = C.A, D = C.D, Sg = C.surge, pal = MP.fairy, pal2 = MP.lilac, ka = scaleOf(A), kd = scaleOf(D), K = Sg ? 1.7 : 1;
  surgeOn(C, pal); if (!Sg) S.setDim(0.2);
  frame(C, A, { room: Sg ? 3 : 2.3, ang: 0.8 });
  const ch = Sg ? 0.55 : 0.35; C.play('charge', ch); snd('whoosh');
  spiral(S, C.home, radOf(A) + 0.5, A.h + 0.8 * K, ch + 0.4, { n: 3, pals: [pal, pal2], w: 0.22 * ka * K, spin: 9 });
  orbiters(S, G.petal, C.home, 18 * K, radOf(A) + 0.6, { cols: PETALS, rise: A.h + 0.5, w: 8, life: ch + 0.3, over: 0.15, s: 0.16 * ka });
  await C.tw(ch, (k) => { C.o.position.y = 0.4 * k * K; C.lunge(-0.6 * k); flash(A, pal[1], 0.2 * k); }, ease.out);
  flash(A); C.play('shoot', 0.8); C.lunge(1); snd('psychic');
  two(C, { top: Sg ? 3.5 : 1.6, ang: 0.4, pad: Sg ? 1.15 : 1 });
  const a = C.mouth(), b = C.target(), fly = 0.5, n = Sg ? 9 : 5;
  for (let i = 0; i < n; i++) {
    const m = i / (n - 1) - 0.5;
    const path = loopPath(a.clone(), b.clone().add(rdir(0.4 * kd)), { x: m * 4 * K, y: (0.6 + Math.abs(m) * 1.5 + (i % 2) * 0.5) * K, ph: i * 1.7, at: 0.35 + (i % 3) * 0.14, r: (i % 2 ? 0.75 : 0.45) * K });
    const d = i * (Sg ? 0.04 : 0.05), life = fly * 1.9;
    ribbon(S, path, { pal: i % 2 ? pal2 : pal, w: (i % 2 ? 0.22 : 0.32) * K, life, delay: d, win: 0.75, ease: ease.lin, n: 72, prof: PROF.leaf, I: 0.6 });
    if (i % 2 === 0) ribbon(S, (u, out) => { path(u, out); out.y += 0.3 * K; return out; }, { st: R.line, pal, c2: 0xffffff, w: 0.06 * K, life, delay: d + 0.05, win: 0.6, ease: ease.lin, n: 72 });
    for (let j = 0, N = cnt(7 * K); j < N; j++) {
      const off = rdir(0.5 * K), lag = rand(0, 0.25), s0 = rand(0.12, 0.2) * Math.sqrt(K);
      spr(S, j === 0 ? G.fly : G.petal, a, { c: PETALS[(i + j) % 4], life: fly * 1.15, delay: d + lag * 0.6, I: 0.5, fn: (s, k, t) => {
        path(k, s.p); s.p.addScaledVector(off, Math.sin(Math.PI * k) * 1.5); s.size = (j === 0 ? s0 * 1.8 : s0) * Math.min(1, k * 6) * (1 - seg(k, 0.85, 1));
        if (j === 0) s.par = t * 22; else { s.rot = t * 9 + j; s.sx = 0.4 + 0.6 * Math.abs(Math.sin(t * 10 + j)); }
      } });
    }
  }
  S.grassWave(C.home, 10, 0.9);
  await C.tw(fly * 0.95, (k) => { C.o.position.y = 0.4 * K * (1 - k); });
  C.hit(); impact(C, b, pal);
  const rd = radOf(D) + 0.4;
  spiral(S, C.dh, rd, D.h + 1.5 * K * (Sg ? 2.5 : 1), 1.0, { n: Sg ? 7 : 4, pals: [pal, pal2], w: 0.26 * kd * K, r1: rd * 1.6, spin: 10, turns: 1.1 });
  orbiters(S, G.petal, C.dh, 26 * K, rd * 1.1, { cols: PETALS, rise: D.h + 1.5 * K, w: 9, r1: 1.7, life: 0.9, over: 0.2, s: 0.18 * kd });
  wave(S, b, 2.4 * kd * K, { pal, wob: 0.04, lobes: 5, w: 0.05 });
  flare(S, b, 1.4 * kd * K, { pal, life: 0.3 });
  scatter(S, G.heart, b, 5 * K, 6 * kd, { cols: [0xff70b8, 0xffa0d8], s: 0.24 * kd, life: 0.8 });
  glints(S, b, 12 * K, 1.8 * kd, { pal, over: 0.6, s: 0.3 });
  if (Sg) {
    seal(S, C.dh, rd + 3, 1.4, { kind: K.lotus, pal, glow: 1 });
    for (let i = 0; i < 2; i++) S.after(0.15 + i * 0.2, () => slash(S, b, 3.5, { pal: i ? pal2 : pal, roll: i * 2.4 + 0.5, w: 0.35, span: 3.2, flip: !!i }));
    S.setDim(0, 2.5);
  }
  const r0 = C.drot0;
  await C.tw(Sg ? 0.75 : 0.5, (k, t) => { D.c.wobble = 0.6; D.c.obj.position.y = Math.sin(Math.PI * t) * (Sg ? 2.2 : 0.4); if (Sg) D.c.obj.rotation.y = r0.y + ease.io(t) * TAU * 2; else D.c.obj.rotation.z = r0.z + Math.sin(t * 12) * 0.1 * (1 - t); C.lunge(1 - t); }, ease.lin);
  petals(S, b, 16 * K, 6 * kd * K, { r: 0.8, up: 1.5 });
  flies(S, b, 4 * K, 4 * kd, { r: 0.8, up: 1 });
  await C.wait(0.15);
}

// ---------- Moonblast ----------
export async function moonblast(C) {
  const S = C.S, A = C.A, D = C.D, Sg = C.surge, pal = MP.moon, ka = scaleOf(A), kd = scaleOf(D), K = Sg ? 1.6 : 1;
  S.setDim(Sg ? 0.9 : 0.75, 6); S.setVig(0.5);
  const MR = (Sg ? 4.2 : 2.6) * clamp(ka, 0.9, 1.3);
  const ch = Sg ? 1.0 : 0.85, fly = Sg ? 0.45 : 0.38;
  const { pos, look } = frame(C, A, { room: 3, min: A.h + MR * 2.6, ang: 0.75, up: MR * 0.55, h: -0.6, fov: 46, push: 0.06 });
  const away = V().subVectors(look, pos).setY(0).normalize();
  const sky = C.home.clone().addScaledVector(away, 7 + MR).setY(A.h + MR * 1.25 + 1.5);
  const moonAt = sky.clone();
  C.play('charge', ch); snd('psychic');
  const mlife = ch + fly + 0.6;
  solid(S, M.moon, GEO.sphere(), { pal: [0x8a70d0, 0xc8a0f0, 0xf0c8e8, 0xfff4dc], life: mlife, glow: 0.8, order: 5, fn: (f, k, dt) => {
    const e = ease.out(seg(f.t, 0, 0.6)); moonAt.copy(sky); moonAt.y -= (1 - e) * MR * 1.2;
    f.mesh.position.copy(moonAt); f.mesh.scale.setScalar(MR * (0.7 + 0.3 * e)); f.mesh.rotation.y += dt * 0.3;
    f.op = Math.min(1, f.t / 0.3) * (1 - seg(f.t, ch + fly, mlife));
  } });
  card(S, K.halo, { pal, life: mlife, order: 4, glow: 1, fn: (f) => { f.mesh.position.copy(moonAt).addScaledVector(V().subVectors(moonAt, S.cam.position).normalize(), MR * 0.2); faceCam(S, f.mesh); f.mesh.scale.setScalar(MR * 2.1); f.A.y = seg(f.t, 0.1, 0.6); f.op = 1 - seg(f.t, ch + fly, mlife); } });
  // starfield
  for (let i = 0, N = cnt(40 * K); i < N; i++) {
    const q = scr(S, sky, rand(-1, 1) * MR * 4, rand(-0.6, 1.4) * MR * 1.8, -2); if (q.y < 2) continue;
    S.P.add(SH.glint, q, null, { c: i % 3 ? 0xfff0c0 : 0xffb0e8, s: rand(0.3, 0.7), life: rand(0.8, 1.6), delay: rand(0, 0.6), I: 1.5, rot: 0 });
  }
  const lift = 0.6 * K, R0 = (Sg ? 1.15 : 0.65) * clamp(ka, 0.9, 1.3);
  const src = C.at(radOf(A) + R0 + 0.2, 0, A.cy + lift + 0.3 * ka), at = src.clone();
  let g = 0.01;
  const ball = orb(S, { pal, life: 4, glow: 1.2, fn: (f, k, dt) => { f.mesh.position.copy(at); f.mesh.scale.setScalar(Math.max(0.01, g * (1 + Math.sin(f.t * 30) * 0.04))); f.mesh.rotation.y += dt * 6; } });
  const hs = [0, 1].map((i) => hoop(S, { pal: i ? MP.lilac : MP.fairy, life: 4, th: 0.04, glow: 1.2, fn: (f) => { f.mesh.position.copy(at); f.mesh.scale.setScalar(Math.max(0.01, g * (1.5 + i * 0.3))); f.mesh.rotation.set(1.1 + i * 1.3 + f.t * 2, f.t * 5 * (i ? -1 : 1), 0); } }));
  const aura = card(S, K.rays, { pal, life: 4, glow: 1, order: 11, fn: (f) => { f.mesh.position.copy(at); faceCam(S, f.mesh, f.t); f.mesh.scale.setScalar(g * 3.5 + 0.01); } });
  // moonlight pouring down into the orb
  for (let i = 0; i < (Sg ? 10 : 6); i++) {
    const from = scr(S, sky, rand(-1, 1) * MR, rand(-0.8, 0.8) * MR, MR);
    ribbon(S, bez(from, from.clone().lerp(src, 0.5).add(rdir(3)), src), { st: R.line, pal: i % 2 ? MP.lilac : pal, c2: 0xfffbe8, w: 0.16 * K, life: 0.6, delay: 0.15 + i * 0.05, win: 0.6, ease: ease.in });
  }
  for (let i = 0, N = cnt(40 * K); i < N; i++) { const from = sky.clone().add(rdir(MR)); S.P.add(SH.spark, from, src.clone().sub(from).divideScalar(0.45), { c: 0xffe0f4, c2: pal[1], s: 0.06, life: 0.45, delay: rand(0.1, ch - 0.3), str: 0.04, I: 2 }); }
  seal(S, C.home, radOf(A) + 1.5 * K, ch + 0.8, { kind: K.lotus, pal, glow: 1 });
  orbiters(S, G.moon, C.home, 4, radOf(A) + 0.7, { exact: true, cols: [0xffe8a0], y: 0.4, rise: A.h, w: 5, life: ch + 0.2, s: 0.3 * ka, I: 1 });
  await C.tw(ch, (k, t) => { g = R0 * ease.out(seg(t, 0.15, 1)); C.o.position.y = lift * k; C.lunge(-0.7 * k); flash(A, pal[1], 0.25 * k); tint(C, 0xc8b8ff, k * 0.7); S.light(src, pal[1], 120 * k); S.shake(0.06 * k); }, ease.out);

  flash(A); C.play('shoot', 0.8); C.lunge(1.1); snd('whoosh');
  two(C, { top: Sg ? 4 : 2, ang: 0.5, pad: Sg ? 1.2 : 1.05, bias: 0.55 });
  const b = C.front(0.2), mid = src.clone().lerp(b, 0.5).add(V(0, 1.2 * K, 0)), path = bez(src, mid, b);
  ribbon(S, path, { st: R.beam, pal, w: R0 * 1.1, life: fly * 2, win: 1, ease: (t) => (t < 0.5 ? ease.in(t * 2) * 0.5 : t) });
  for (let i = 0; i < 3; i++) ribbon(S, helix(path, src, b, R0, R0 * 1.8, 1.5, (i / 3) * TAU, 10), { pal: i % 2 ? MP.lilac : MP.fairy, w: R0 * 0.4, life: fly * 2.2, win: 1, ease: (t) => (t < 0.5 ? ease.in(t * 2) * 0.5 : t) });
  S.emit(fly, 80, () => motes(S, at, 1.2, 2, pal, { r: R0, s: 0.22 * K, life: 0.6 }));
  S.post({ blur: 0.4, at: b });
  await C.tw(fly, (k) => { path(k, at); }, ease.in);
  [ball, aura, ...hs].forEach((f) => f.kill());

  const p = C.target(), KR = clamp(kd, 0.9, 1.5) * K;
  C.hit(); impact(C, p, pal, 1.8);
  S.post({ flash: Sg ? 0.4 : 0.25, col: 0xffd0f0, blur: 0.6, ab: 0.7, shock: 1, at: p }); S.shake(1);
  orb(S, { pal, life: 0.45, glow: 1.5, order: 20, fn: (f, k) => { f.mesh.position.copy(p); f.mesh.scale.setScalar(R0 * (1 + 2.2 * ease.out(k))); f.ero = 0.1 + k * 0.95; } });
  rays(S, p, 6 * KR, 0.9, { pal, glow: 1 });
  glintLine(S, p, 6 * KR, { pal, life: 0.4 });
  flare(S, p, 2.6 * KR, { pal, life: 0.4 });
  for (let i = 0; i < 4; i++) wave(S, p, (2.5 + i * 0.9) * KR, { pal: i % 2 ? MP.lilac : pal, life: 0.6, delay: i * 0.08, wob: 0, w: 0.04 });
  groundRing(S, C.dh, 7 * K, { pal, life: 0.8 });
  seal(S, C.dh, 3.5 * KR, 1.6, { kind: K.lotus, pal, glow: 1 });
  column(S, { pal, life: 1.3, glow: 1.2, fn: (f, k) => { f.mesh.position.copy(C.dh); const e = ease.out(seg(k, 0, 0.15)); const r = (1.3 * KR) * (0.4 + 0.6 * e) * (1 - k * 0.5); f.mesh.scale.set(r, 14, r); f.op = 1 - seg(k, 0.4, 1); } });
  for (let i = 0; i < 3; i++) slash(S, p, 2.6 * KR, { pal: i % 2 ? MP.lilac : pal, roll: i * 2.1, w: 0.35, span: 2.8, life: 0.5 });
  scatter(S, G.moon, p, 10 * K, 11 * KR, { cols: [0xffe8a0, 0xffb0e0], s: 0.38 * KR, life: 1.0, spin: 6, I: 1 });
  scatter(S, G.star, p, 12 * K, 13 * KR, { cols: [0xfff0b0, 0xff90d0, 0xc0a0ff], s: 0.26 * KR, life: 1.0, spin: 5, I: 1 });
  sparks(S, p, 40 * K, 20 * K, { pal, g: 2, l: 1.4 });
  glints(S, p.clone().setY(2), 24 * K, 3.5 * KR, { pal, over: 1.2, s: 0.35, rise: -0.5 });
  glowAt(S, C.dh, 8 * K, { pal, ground: true, life: 1.4, glow: 0.8 });
  if (Sg) {
    spiral(S, C.dh, radOf(D) + 1.2, 11, 1.3, { n: 5, pals: [MP.fairy, MP.lilac], w: 0.5, spin: 8 });
    for (let i = 0; i < 8; i++) { // falling stars
      const an = (i / 8) * TAU, e = C.dh.clone().add(V(Math.cos(an) * 3.5, 0.2, Math.sin(an) * 3.5)), s0 = e.clone().add(V(-3, 12, 2));
      ribbon(S, line(s0, e), { st: R.line, pal, c2: 0xffffff, w: 0.3, life: 0.5, delay: 0.1 + i * 0.05, win: 0.6, ease: ease.lin, n: 8 });
      S.after(0.4 + i * 0.05, () => { groundRing(S, e, 2.5, { pal, life: 0.4 }); scatter(S, G.star, e, 3, 6, { c: 0xffe080, s: 0.3, up: 3 }); });
    }
  }
  S.after(0.4, () => S.setDim(0, 2.5));
  await C.tw(Sg ? 1.0 : 0.75, (k, t) => { tint(C, 0xc8b8ff, 0.7 * (1 - t)); C.o.position.y = lift * (1 - ease.io(t)); C.lunge(1 - t); D.c.obj.position.y = Math.sin(Math.PI * Math.min(1, t * 1.3)) * (Sg ? 1.8 : 0.6); }, ease.lin);
}
