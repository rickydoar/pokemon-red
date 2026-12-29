import { V, TAU, seg, rdir, ease, clamp, lerp, rand, SH } from '../../stage.js';
import { snd, groundRing, sparks, gather } from '../../kit.js';
import { MP, scr, camRight, tint } from './core.js';
import { G, spr } from './sprites.js';
import { K as CARD, E, card, emblem, place, wave, arcs, ripples, seal, burst, crackGlass, glow } from './cards.js';
import { R, PROF, ribbon, basis } from './ribbons.js';
import { hoop } from './solids.js';
import { headOf, behind, strike, follows, emote, mouthOf, sizeOf, scaleOf, radOf, bodyH, baseOf, flash, expr, frame, two, surgeOn, debuff, scatter, shards, orbiters, spiral, dizzy, twinkles } from './common.js';

const NOTES = [0xff78b8, 0xffc040, 0x58c0ff, 0x70dc90, 0xb088ff];
const _v = V();
const scrAng = (S, d) => { _v.copy(d).transformDirection(S.cam.matrixWorldInverse); return Math.atan2(_v.y, _v.x); };

// ---------- Sing: notes ride a drifting staff and lull the target ----------
export async function sing(C) {
  const S = C.S, A = C.A, D = C.D, Sg = C.surge, pal = MP.song, ka = scaleOf(A), kd = scaleOf(D), K = Sg ? 1.4 : 1;
  surgeOn(C, pal, 0.35);
  two(C, { top: Sg ? 3.8 : 1.3, ang: 0.4 });
  const sung = C.play('sing', 1.3) > 0; if (!sung) emote(C, A, 'happy', 'happy', 1.0); snd('heal');
  const a = mouthOf(C), b = C.target().add(V(0, bodyH(D) * 0.15, 0)), total = 1.05, grow = 0.6;
  const ns = Sg ? 3 : 1, W = 0.62 * (Sg ? 1.05 : 1) * clamp(ka, 0.9, 1.3);
  for (let j = 0; j < ns; j++) {
    const off = ns > 1 ? j - 1 : 0;
    const path = (u, out, t) => {
      const env = Math.sin(Math.PI * u);
      out.lerpVectors(a, b, u);
      out.y += env * (1.0 * K + off * 1.5 + (Sg ? 0.6 : 0)) + Math.sin(u * 7 - t * 5 + j * 2) * 0.45 * env * K;
      out.x += off * 2.5 * env + Math.cos(u * 6 - t * 4 + j) * 0.4 * env;
      return out;
    };
    const P = (u, out, r) => path(u, out, r.t);
    ribbon(S, P, { st: R.staff, pal: j === 2 ? MP.fairy : pal, w: W, life: total, n: 64, prof: (l, u) => (0.4 + 0.6 * Math.min(1, u * 4)) * (1 - 0.5 * seg(u, 0.8, 1)), I: 0.8,
      fn: (r, k, t) => { r.b = ease.out(seg(t, 0, grow)); r.a = ease.in(seg(t, total - 0.4, total)); r.ero = seg(t, total - 0.35, total) * 0.6; } });
    ribbon(S, (u, out, r) => { path(u, out, r.t); out.y += Math.sin(u * 12 - r.t * 6) * W * 1.1 * Math.sin(Math.PI * u); return out; }, { st: R.silk, pal: MP.fairy, w: 0.12 * K, life: total, win: 0.7, ease: ease.lin, n: 64, prof: PROF.leaf, twist: 1.5 });
    const n = Sg ? 5 : 8;
    for (let i = 0; i < n; i++) {
      const lane = ((i * 3) % 5 - 2) * 0.3 * W, s0 = 0.55 * (Sg ? 1.15 : 1) * clamp(ka, 0.9, 1.3), d = i * (Sg ? 0.09 : 0.07) + j * 0.03;
      spr(S, i % 3 === 1 ? G.notes : G.note, a, { c: NOTES[(i + j) % 5], life: 0.6, delay: d, I: 0.6, fn: (s, k, t) => {
        path(0.04 + k * 0.92, s.p, t + d); s.p.y += lane + Math.abs(Math.sin(t * 9 + i)) * 0.2;
        s.size = s0 * Math.max(0, ease.back(seg(k, 0, 0.2))) * (1 - seg(k, 0.85, 1)); s.rot = Math.sin(t * 8 + i) * 0.25;
      } });
    }
  }
  ripples(S, a, 1.2 * ka * K, 0.9, { pal, n: 3, speed: 2, op: 0.7 });
  S.emit(1.0, 24 * K, () => { const q = a.clone().lerp(b, rand()).add(rdir(0.9)); q.y += 1; S.P.add(SH.glint, q, V(0, 0.5, 0), { c: NOTES[Math.floor(rand(0, 5))], s: 0.28, life: 0.6, I: 1.4 }); });
  await C.tw(1.0, (k, t) => { const e = Math.sin(Math.PI * t) * (sung ? 0.3 : 1); C.o.rotation.z = C.rot0.z + Math.sin(t * TAU * 2) * 0.12 * e; C.o.position.y = Math.abs(Math.sin(t * TAU * 2)) * 0.15 * e; tint(C, 0xd8d0ff, t * 0.5); }, ease.lin);
  C.o.rotation.copy(C.rot0); expr(C, A, null);

  const zk = clamp(kd, 0.9, 1.6) * (Sg ? 1.2 : 1);
  frame(C, D, { ang: 0.8, pad: 0.5, top: 1.6 * zk, wide: Sg ? 1.5 : 0.3 });
  if (!strike(C)) { S.setDim(0, 4); return C.tw(0.4, (k) => tint(C, 0xd8d0ff, 0.5 * (1 - k))); }
  expr(C, D, 'closed'); C.dFlash = true;
  const hand = follows(C) && !Sg;
  const fd = C.dh.clone().setY(baseOf(D));
  orbiters(S, G.note, fd, Sg ? 10 : 6, radOf(D) + 0.6, { cols: NOTES, y: 0.2, rise: bodyH(D) * 0.8, w: 4, life: 1.0, over: 0.3, s: 0.36 * kd, r1: 0.7, rock: 0.3 });
  spiral(S, fd, radOf(D) + 0.4, bodyH(D) + 0.8, 1.1, { n: Sg ? 4 : 2, pals: [pal, MP.fairy], w: 0.16 * kd, spin: 4, r1: radOf(D) * 0.6, twist: 1 });
  groundRing(S, C.dh, 3 * kd * K, { pal, life: 0.8 });
  glow(S, b, sizeOf(D) * 1.4, 1.2, { pal, glow: 0.5, inn: 0.3 });
  const rt = camRight(S);
  for (let i = 0; i < (Sg ? 6 : 3); i++) {
    const sd = i > 2 ? -1 : 1, j = i % 3, base = scr(S, headOf(D), sd * (0.3 + j * 0.5) * zk, (0.15 + j * 0.5) * zk, 0.5), s0 = (0.3 + j * 0.13) * zk;
    spr(S, G.z, base, { c: 0x8090ff, life: hand ? 1.0 - j * 0.14 : 1.5 - j * 0.15, delay: (hand ? 0.05 : 0.1) + j * (hand ? 0.14 : 0.18), I: 0.6, fn: (s, k, t) => {
      s.p.copy(base).addScaledVector(rt, sd * (k * 0.3 + Math.sin(t * 4 + j) * 0.06) * zk); s.p.y += k * 0.5 * zk;
      s.size = s0 * Math.max(0, ease.back(seg(k, 0, 0.18))) * (1 - seg(k, 0.8, 1)); s.rot = 0.2 * sd + Math.sin(t * 3 + j) * 0.12;
    } });
  }
  if (Sg) { seal(S, C.dh, radOf(D) + 3, 1.4, { kind: E.lotus, pal }); twinkles(S, b, 30, 4, NOTES, { over: 1, s: 0.4 }); }
  await C.tw(0.9, (k, t) => {
    const e = Math.sin(Math.PI * t); D.c.obj.rotation.z = C.drot0.z + Math.sin(t * 7) * 0.1 * e;
    if (!D.c.hd) D.c.obj.scale.set(D.s, D.s * (1 - 0.08 * e), D.s);
    flash(D, pal[1], 0.2 * e); tint(C, 0xd8d0ff, 0.5 * (1 - t));
  }, ease.lin);
}

// ---------- Supersonic: a cone of high-frequency pulses scrambles the target ----------
export async function supersonic(C) {
  const S = C.S, A = C.A, D = C.D, Sg = C.surge, pal = MP.sonic, pal2 = MP.sonic2, ka = scaleOf(A), kd = scaleOf(D), K = Sg ? 1.6 : 1;
  surgeOn(C, pal, 0.35);
  frame(C, A, { ang: 0.8, pad: 0.45 });
  C.play('charge', 0.3);
  ripples(S, () => mouthOf(C), 1.1 * ka, 0.35, { pal, n: 3, speed: -3, depthTest: false, order: 26 });
  await C.tw(0.3, (k, t) => { C.lunge(-k); C.o.position.copy(C.home).add(V(Math.sin(t * 60) * 0.04 * k, 0, 0)); }, ease.out);
  C.o.position.copy(C.home);
  C.play('shoot', 1.0); C.lunge(1); snd('psychic'); snd('electric');
  two(C, { ang: 0.6, top: Sg ? 2 : 0.6, extra: Sg ? 1 : 0 });
  const a = mouthOf(C), b = C.target(), { X, Y, T } = basis(a, b), dur = 0.7, amp = 1.0 * K * clamp(kd, 0.9, 1.4);
  const nw = Sg ? 3 : 2;
  for (let i = 0; i < nw; i++) {
    const ax = Y.clone().multiplyScalar(Math.cos(i * 1.2)).addScaledVector(X, Math.sin(i * 1.2) * 0.7).normalize(), fr = (Sg ? 4 : 6) + i * 2;
    ribbon(S, (u, out, r) => out.lerpVectors(a, b, u).addScaledVector(ax, Math.sin(u * fr * TAU - r.t * 40 + i * 3) * amp * 0.55 * (0.1 + 0.9 * Math.sin(Math.PI * Math.min(1, u * 0.8)))),
      { st: R.neon, pal: i % 2 ? pal2 : pal, w: 0.08 * K, life: dur, n: 140, prof: PROF.soft, I: 1, fn: (r, k, t) => { r.b = ease.out(seg(t, 0, 0.3)); r.a = ease.in(seg(t, dur - 0.3, dur)); } });
  }
  const nr = Sg ? 10 : 8;
  for (let i = 0; i < nr; i++) hoop(S, { pal: i % 2 ? pal2 : pal, life: 0.36, delay: i * (0.36 / nr), th: 0.04, glow: 1, fn: (f, k) => {
    f.mesh.position.lerpVectors(a, b, k); f.mesh.lookAt(_v.copy(f.mesh.position).add(T));
    f.mesh.scale.setScalar((0.2 + k * amp * 1.4) * (1 + Math.sin(f.t * 50) * 0.06)); f.op = Math.min(1, k * 8) * (1 - seg(k, 0.8, 1));
  } });
  for (let i = 0; i < 3; i++) card(S, CARD.arc, { pal: i % 2 ? pal2 : pal, life: 0.38, delay: i * 0.12, z: 0.8, b: [0.06, 0, 0, 0], order: 18, fn: (f, k) => {
    const s = (0.8 + k * 1.8) * amp; place(S, f.mesh, _w.lerpVectors(a, b, k * 0.9), 'cam', scrAng(S, T)); f.mesh.scale.setScalar(s); f.mesh.translateX(-s * 0.6); f.A.y = k * 0.7; f.op = 0.7 * Math.min(1, k * 6) * (1 - seg(k, 0.6, 1));
  } });
  await C.tw(0.7, (k, t) => { C.o.position.copy(C.home).add(V(Math.sin(t * 80) * 0.04, 0, 0)); S.shake(0.08); if (t > 0.45) D.c.wobble = 0.6; }, ease.lin);
  C.o.position.copy(C.home); C.lunge(0);

  const hs = clamp(sizeOf(D) * 0.34, 0.55, 1.1) * (Sg ? 1.4 : 1);
  const F = frame(C, D, { ang: 0.85, pad: 0.5, top: hs * 2.2, wide: Sg ? 1.5 : 0.3, roll: 0.05 });
  if (!strike(C)) { S.setDim(0, 4); wave(S, b, sizeOf(D), { pal, life: 0.35, op: 0.6 }); return C.wait(0.4); }
  C.dFlash = true; expr(C, D, 'dizzy');
  const linger = follows(C) ? 0.95 : 1.3;
  S.post({ ab: 0.6 * K, shock: 0.5 * K, at: b });
  ripples(S, scr(S, b, 0, 0, -radOf(D)), sizeOf(D) * 1.6 * K, 0.9, { pal, n: 5, speed: 4, order: 6, pull: behind(F, D) });
  for (let i = 0; i < 4; i++) wave(S, b, sizeOf(D) * (1 + (i % 2) * 0.3) * K, { pal: i % 2 ? pal2 : pal, life: 0.4, delay: i * 0.12, wob: 0.015, lobes: 14, w: 0.035 });
  const over = headOf(D).add(V(0, hs * 1.3, 0));
  emblem(S, E.swirl, { pal: pal2, life: linger, z: 2, w: -2.2, order: 26, depthTest: false, glow: 0.8, fn: (f, k) => {
    place(S, f.mesh, over); f.mesh.scale.setScalar(hs * Math.max(0, ease.back(seg(k, 0, 0.2))) + 0.01); f.op = 1 - seg(k, 0.75, 1);
  } });
  dizzy(S, D, linger, [0x60d8ff, 0xc890ff, 0xffe060], Sg ? 5 : 3);
  if (Sg) { spiral(S, C.dh, radOf(D) + 0.8, D.h + 3, 1, { n: 4, pals: [pal, pal2], st: R.neon, w: 0.14, spin: 12, turns: 2 }); groundRing(S, C.dh, 8, { pal, life: 0.7 }); }
  await C.tw(0.8, (k, t) => { const e = Math.sin(Math.PI * t); D.c.obj.rotation.z = C.drot0.z + Math.sin(t * 16) * 0.16 * e; D.c.wobble = 0.5; flash(D, Math.floor(t * 12) % 2 ? pal[1] : pal2[1], 0.25 * e); }, ease.lin);
}
const _w = V();

// ---------- Screech: a grating shriek that cracks the air around the target ----------
const hash = (i, s) => { const v = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453; return v - Math.floor(v) - 0.5; };
// Sawtooth path between two points, re-rolled many times a second.
function jagPath(a, b, amp, n = 12, ax) {
  const { X, Y } = basis(a, b), seed = rand(0, 100), up = ax || Y;
  return (u, out, r) => {
    const s = seed + Math.floor((r?.t || 0) * 20), x = u * n, i = Math.floor(x), f = x - i;
    const o = (j) => (j % 2 ? 1 : -1) * (0.7 + hash(j, s));
    const env = 0.15 + 0.85 * Math.sin(Math.PI * clamp(u, 0, 1) * 0.85);
    return out.lerpVectors(a, b, u).addScaledVector(up, lerp(o(i), o(i + 1), f) * amp * env).addScaledVector(X, lerp(hash(i, s + 1), hash(i + 1, s + 1), f) * amp * 0.5 * env);
  };
}
export async function screech(C) {
  const S = C.S, A = C.A, D = C.D, Sg = C.surge, pal = MP.screech, pal2 = [0xa04010, 0xffa020, 0xfff0a0, 0xffffff], ka = scaleOf(A), kd = scaleOf(D), K = Sg ? 1.5 : 1;
  surgeOn(C, pal, 0.35);
  frame(C, A, { ang: 0.7, pad: 0.5, roll: -0.06 });
  C.play('charge', 0.3); expr(C, A, 'determined');
  for (let i = 0; i < 2; i++) wave(S, () => mouthOf(C), 0.4 * ka, { pal: i ? pal2 : pal, r0: 4, ease: ease.in, life: 0.24, delay: i * 0.07, jag: 1, wob: 0.04, lobes: 18, w: 0.035, depthTest: false, order: 26 });
  gather(S, mouthOf(C), 16, 1.8 * ka, { pal, over: 0.1, life: 0.22 });
  await C.tw(0.3, (k, t) => { C.lunge(-k); flash(A, pal[1], 0.2 * k); C.o.position.copy(C.home).add(V(Math.sin(t * 50) * 0.03 * k, 0, 0)); if (!A.c.hd) C.o.scale.setScalar(A.s * (1 + 0.1 * k)); }, ease.out);
  flash(A); C.o.position.copy(C.home);
  C.o.scale.setScalar(A.s);
  C.play('shoot', 1.0); C.lunge(1.2); snd('electric'); snd('alert');
  const F = two(C, { ang: 0.5, top: Sg ? 2 : 0.8, roll: 0.04, extra: Sg ? 1 : 0 });
  const a = mouthOf(C), b = C.target(), T = b.clone().sub(a).normalize();
  burst(S, scr(S, a, 0, 0, 0.3), 0.8 * ka * K, { pal, life: 0.3 });
  S.post({ ab: 0.6, at: a });
  const nb = Sg ? 6 : 3;
  for (let i = 0; i < nb; i++) {
    const m = i - (nb - 1) / 2, e = b.clone().addScaledVector(F.u, m * 0.7 * kd * K); e.y = Math.max(0.3, e.y);
    ribbon(S, jagPath(a, e, 0.38 * K, 16, F.u), { st: R.neon, pal: i % 2 ? pal2 : pal, w: 0.11 * K, life: 0.58 - i * 0.03, delay: i * 0.03, n: 16, prof: PROF.soft, I: 1,
      fn: (r, k, t) => { r.b = Math.ceil(seg(t, 0, 0.18) * 16) / 16; r.op = 1 - seg(k, 0.7, 1); } });
  }
  for (let i = 0; i < 4; i++) card(S, CARD.arc, { pal: i % 2 ? pal2 : pal, life: 0.3, delay: i * 0.08, z: 0.7, w: 0, b: [0.065, 0, 0, 0], order: 18, fn: (f, k) => {
    const s = (0.9 + k * 2) * K * clamp(kd, 0.9, 1.4); place(S, f.mesh, _w.lerpVectors(a, b, k * 0.95), 'cam', scrAng(S, T)); f.mesh.scale.setScalar(s); f.mesh.translateX(-s * 0.6); f.A.y = k * 0.6; f.op = 0.85 * Math.min(1, k * 6) * (1 - seg(k, 0.6, 1));
  } });
  scatter(S, G.bolt, a, 5 * K, 6 * ka, { cols: [0xffc030, 0xff6040], s: 0.34 * ka, life: 0.5, dir: C.dir });
  S.grassWave(C.home, 10, 0.7);
  await C.tw(0.6, (k, t) => { S.shake(0.3 * K); C.o.position.copy(C.home).add(V(Math.sin(t * 70) * 0.06, 0, 0)); }, ease.lin);
  C.o.position.copy(C.home); C.lunge(0);

  const F2 = frame(C, D, { ang: 0.85, pad: 0.6, wide: Sg ? 1.5 : 0.3, top: Sg ? 1 : 0.3, roll: -0.06, push: -0.05 });
  expr(C, A, null);
  if (!strike(C)) { S.setDim(0, 4); wave(S, b, sizeOf(D), { pal, life: 0.35, jag: 1, wob: 0.04, lobes: 24, op: 0.6 }); return C.wait(0.4); }
  const q = scr(S, b, 0, 0, radOf(D));
  crackGlass(S, q, sizeOf(D) * 1.2 * K, { pal: [0, 0xff5040, 0xffd8b0, 0xffffff], life: 0.55, clear: 0.4 / K });
  burst(S, scr(S, b, 0, 0, -radOf(D) - 0.4), sizeOf(D) * 1.15 * K, { pal, life: 0.35, n: 16, depthTest: true, order: 7, pull: behind(F2, D) });
  for (let i = 0; i < 2; i++) wave(S, b, sizeOf(D) * (1.1 + i * 0.35) * K, { pal: i ? pal2 : pal, life: 0.4, delay: i * 0.12, jag: 1, wob: 0.04, lobes: 24, w: 0.035, r0: 0.45 });
  scatter(S, G.bolt, headOf(D), 4 * K, 5 * kd, { cols: [0xffc030, 0xff6040], s: 0.36 * kd, life: 0.7, up: 1, over: 0.3 });
  shards(S, q, 22 * K, 6 * K, [0, 0xff9070, 0xffe0c0], { s: 0.18 * kd, r: kd, g: 12, drag: 1.5, life: 0.8, delay: 0.3 });
  sparks(S, q, 12 * K, 12, { pal });
  S.post({ ab: 0.8, shock: 0.6 * K, at: b }); S.shake(0.6 * K);
  if (Sg) { for (let i = 0; i < 6; i++) { const an = (i / 6) * TAU; ribbon(S, jagPath(b.clone().add(V(Math.cos(an), 0, Math.sin(an)).multiplyScalar(radOf(D))), b.clone().add(V(Math.cos(an) * 5, rand(0, 4), Math.sin(an) * 5)), 0.5, 8), { st: R.neon, pal, w: 0.2, n: 8, life: 0.5, win: 1 }); } arcs(S, b, 4, { pal }); }
  await debuff(C, MP.down, 0.7);
}
