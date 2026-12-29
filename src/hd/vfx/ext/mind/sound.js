import { V, TAU, cnt, seg, rdir, ease, clamp, lerp, rand, SH } from '../../stage.js';
import { snd, faceCam, ring, groundRing, star, flare, sparks, glints, dust } from '../../kit.js';
import { MP, scr, camRight, camUp, scrAng, tint } from './core.js';
import { G, spr } from './sprites.js';
import { K, card, wave, seal, glintLine, burst, crackGlass } from './cards.js';
import { R, PROF, ribbon, bez, line, helix, basis } from './ribbons.js';
import { hoop } from './solids.js';
import { sizeOf, scaleOf, radOf, flash, expr, frame, two, surgeOn, debuff, scatter, motes, orbiters, spiral, dizzy } from './common.js';

const NOTES = [0xff80c0, 0xffc840, 0x60c8ff, 0x80e090, 0xb890ff];

// ---------- Sing ----------
export async function sing(C) {
  const S = C.S, A = C.A, D = C.D, Sg = C.surge, pal = MP.song, ka = scaleOf(A), kd = scaleOf(D), K = Sg ? 1.5 : 1;
  surgeOn(C, pal); if (!Sg) S.setDim(0.3);
  two(C, { top: Sg ? 3 : 1.4, ang: 0.45, drift: 1.5 });
  expr(C, A, 'happy'); snd('heal');
  const a = C.mouth(), b = C.target().add(V(0, D.h * 0.2, 0)), total = 1.5, grow = 0.7;
  const ns = Sg ? 3 : 1;
  for (let j = 0; j < ns; j++) {
    const off = ns > 1 ? j - 1 : 0;
    const path = (u, out, r) => {
      const t = r?.t ?? 0, env = Math.sin(Math.PI * u);
      out.lerpVectors(a, b, u);
      out.y += env * (1.1 * K + off * 1.2) + Math.sin(u * 8 - t * 5 + j * 2) * 0.4 * env * K;
      out.x += off * 2.5 * env + Math.cos(u * 6 - t * 4 + j) * 0.4 * env;
      return out;
    };
    const W = 0.55 * K * clamp(ka, 0.9, 1.3);
    ribbon(S, path, { st: R.staff, pal: j === 2 ? MP.fairy : pal, w: W, life: total, n: 64, prof: (l, u) => 0.35 + 0.65 * Math.min(1, u * 4) * (1 - 0.5 * seg(u, 0.8, 1)), I: 0.7,
      fn: (r, k, t) => { r.b = ease.out(seg(t, 0, grow)); r.a = ease.in(seg(t, total - 0.5, total)); r.ero = seg(t, total - 0.4, total) * 0.6; } });
    const n = Sg ? 7 : 9;
    for (let i = 0; i < n; i++) {
      const lane = ((i * 3) % 5 - 2) * 0.2 * W, s0 = 0.42 * K * clamp(ka, 0.9, 1.3), d = i * 0.09;
      spr(S, i % 3 === 1 ? G.notes : G.note, a, { c: NOTES[(i + j) % 5], life: 0.85, delay: d, I: 0.6, fn: (s, k, t) => {
        path(k * 0.95, s.p, { t: t + d }); s.p.y += lane + Math.abs(Math.sin(t * 9 + i)) * 0.18;
        s.size = s0 * Math.max(0, ease.back(seg(k, 0, 0.2))) * (1 - seg(k, 0.85, 1)); s.rot = Math.sin(t * 8 + i) * 0.25;
      } });
    }
  }
  for (let i = 0; i < 3; i++) wave(S, a, 1.1 * ka * K, { pal, life: 0.5, delay: i * 0.25, wob: 0.02, w: 0.03, op: 0.8 });
  S.emit(1.0, 20 * K, () => { const q = a.clone().lerp(b, rand()).add(rdir(0.8)); q.y += 1; S.P.add(SH.glint, q, V(0, 0.5, 0), { c: NOTES[Math.floor(rand(0, 5))], s: 0.25, life: 0.6, I: 1.4 }); });
  await C.tw(0.85, (k, t) => { const e = Math.sin(Math.PI * t); C.o.rotation.z = C.rot0.z + Math.sin(t * TAU * 2) * 0.12 * e; C.o.position.y = Math.abs(Math.sin(t * TAU * 2)) * 0.15 * e; tint(C, 0xd8d0ff, t * 0.5); }, ease.lin);
  C.o.rotation.copy(C.rot0); expr(C, A, null);

  C.hit(); expr(C, D, 'closed'); C.dFlash = true;
  orbiters(S, G.note, C.dh, Sg ? 10 : 6, radOf(D) + 0.5, { cols: NOTES, y: 0.3, rise: D.h + 0.6, w: 4, life: 1.0, over: 0.3, s: 0.32 * kd, r1: 0.7 });
  spiral(S, C.dh, radOf(D) + 0.4, D.h + 0.8, 1.1, { n: Sg ? 4 : 2, pal, w: 0.18 * kd, spin: 4, r1: radOf(D) * 0.6 });
  groundRing(S, C.dh, 3 * kd * K, { pal, life: 0.8 });
  for (let i = 0; i < (Sg ? 6 : 3); i++) {
    const base = scr(S, C.dh.clone().setY(D.h + 0.1), 0.3 * kd, 0, 0.3), rt = camRight(S), s0 = (0.3 + (i % 3) * 0.1) * clamp(kd, 0.9, 1.6) * (Sg ? 1.3 : 1);
    spr(S, G.z, base, { c: 0x9aa8ff, life: 1.3, delay: 0.15 + i * 0.25, I: 0.6, fn: (s, k, t) => {
      s.p.copy(base).addScaledVector(rt, (k * 0.9 + Math.sin(t * 4) * 0.15) * kd * (i > 2 ? -1.4 : 1)); s.p.y += k * 1.6 * kd;
      s.size = s0 * (0.5 + 0.7 * k) * Math.max(0, ease.back(seg(k, 0, 0.2))) * (1 - seg(k, 0.8, 1)); s.rot = 0.2 + Math.sin(t * 3) * 0.15;
    } });
  }
  if (Sg) { seal(S, C.dh, radOf(D) + 3, 1.4, { kind: K.lotus, pal }); glints(S, b, 30, 4, { pal, over: 1, s: 0.4 }); }
  await C.tw(0.95, (k, t) => {
    const e = Math.sin(Math.PI * t); D.c.obj.rotation.z = C.drot0.z + Math.sin(t * 7) * 0.1 * e;
    if (!D.c.hd) D.c.obj.scale.set(D.s, D.s * (1 - 0.08 * e), D.s);
    flash(D, pal[1], 0.2 * e); tint(C, 0xd8d0ff, 0.5 * (1 - t));
  }, ease.lin);
}

// ---------- Supersonic ----------
export async function supersonic(C) {
  const S = C.S, A = C.A, D = C.D, Sg = C.surge, pal = MP.sonic, pal2 = MP.sonic2, ka = scaleOf(A), kd = scaleOf(D), K = Sg ? 1.7 : 1;
  surgeOn(C, pal); if (!Sg) S.setDim(0.3);
  frame(C, A, { room: 2.2, ang: 0.8 });
  C.play('charge', 0.3);
  await C.tw(0.28, (k, t) => { C.lunge(-k); C.o.position.copy(C.home).add(V(Math.sin(t * 60) * 0.04 * k, 0, 0)); }, ease.out);
  C.o.position.copy(C.home);
  C.play('shoot', 1.0); C.lunge(1); snd('psychic'); snd('electric');
  two(C, { ang: 0.6, top: Sg ? 2 : 0.4, pad: Sg ? 1.1 : 0.95 });
  const a = C.mouth(), b = C.target(), { X, Y, T } = basis(a, b), dur = 0.95, amp = 0.9 * K * clamp(kd, 0.9, 1.4);
  const nw = Sg ? 5 : 3;
  for (let i = 0; i < nw; i++) {
    const an = (i / nw) * Math.PI + 0.3, ax = X.clone().multiplyScalar(Math.cos(an) * 0.6).addScaledVector(Y, i === 0 ? 1 : Math.sin(an)).normalize();
    const fr = 5 + i * 1.5;
    ribbon(S, (u, out, r) => out.lerpVectors(a, b, u).addScaledVector(ax, Math.sin(u * fr * TAU - r.t * 40 + i * 2) * amp * (0.15 + 0.85 * u) * Math.min(1, (1 - u) * 6 + 0.3)),
      { st: R.neon, pal: i % 2 ? pal2 : pal, w: 0.09 * K, life: dur, n: 120, prof: PROF.soft, I: 1, fn: (r, k, t) => { r.b = ease.out(seg(t, 0, 0.35)); r.a = ease.in(seg(t, dur - 0.3, dur)); } });
  }
  const nr = Sg ? 14 : 10;
  for (let i = 0; i < nr; i++) hoop(S, { pal: i % 2 ? pal2 : pal, life: 0.45, delay: i * 0.06, th: 0.035, x: 0.05, y: 10, glow: 1, fn: (f, k) => {
    f.mesh.position.lerpVectors(a, b, k); f.mesh.lookAt(_v.copy(f.mesh.position).add(T));
    f.mesh.scale.setScalar((0.2 + k * amp * 1.5) * (1 + Math.sin(f.t * 50) * 0.08)); f.op = Math.min(1, k * 8) * (1 - seg(k, 0.8, 1));
  } });
  await C.tw(0.4, (k, t) => { C.o.position.copy(C.home).add(V(Math.sin(t * 80) * 0.04, 0, 0)); S.shake(0.08); }, ease.lin);
  C.o.position.copy(C.home); C.lunge(0);
  C.hit(); C.dFlash = true; expr(C, D, 'dizzy');
  S.post({ ab: 0.6 * K, shock: 0.5 * K, at: b });
  for (let i = 0; i < 5; i++) wave(S, b, sizeOf(D) * (1 + (i % 2) * 0.3) * K, { pal: i % 2 ? pal2 : pal, life: 0.4, delay: i * 0.1, wob: 0.06, lobes: 12, w: 0.03 });
  const hs = clamp(sizeOf(D) * 0.35, 0.55, 1.2) * (Sg ? 1.4 : 1);
  card(S, K.swirl, { pal: pal2, life: 1.3, z: 2, w: -2.2, order: 26, depthTest: false, glow: 0.8, fn: (f, k) => {
    f.mesh.position.copy(C.dh).setY(D.h + hs * 0.7); faceCam(S, f.mesh); f.mesh.scale.setScalar(hs * Math.max(0, ease.back(seg(k, 0, 0.2))) + 0.01); f.op = 1 - seg(k, 0.75, 1);
  } });
  dizzy(S, D, 1.3, [0x60d8ff, 0xc890ff, 0xffe060], Sg ? 5 : 3);
  if (Sg) { spiral(S, C.dh, radOf(D) + 0.8, D.h + 3, 1, { n: 4, pals: [pal, pal2], st: R.neon, w: 0.15, spin: 12, turns: 2 }); groundRing(S, C.dh, 8, { pal, life: 0.7 }); }
  await C.tw(0.85, (k, t) => { const e = Math.sin(Math.PI * t); D.c.obj.rotation.z = C.drot0.z + Math.sin(t * 16) * 0.16 * e; D.c.wobble = 0.5; flash(D, Math.floor(t * 12) % 2 ? pal[1] : pal2[1], 0.25 * e); }, ease.lin);
}
const _v = V();

// ---------- Screech ----------
// Jagged bolt path between two points, re-rolled a few times a second.
function jagPath(a, b, amp, n = 10) {
  const { X, Y } = basis(a, b); let seed = rand(0, 100);
  const h = (i, s) => { const v = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453; return v - Math.floor(v) - 0.5; };
  return (u, out, r) => {
    const s = seed + Math.floor((r?.t || 0) * 18), x = u * n, i = Math.floor(x), f = x - i;
    const o = (j) => (j % 2 ? 1 : -1) * (0.6 + h(j, s));
    const env = Math.sin(Math.PI * clamp(u, 0, 1)) * 0.8 + 0.2 * u;
    return out.lerpVectors(a, b, u).addScaledVector(Y, lerp(o(i), o(i + 1), f) * amp * env).addScaledVector(X, lerp(h(i, s + 1), h(i + 1, s + 1), f) * amp * env);
  };
}
export async function screech(C) {
  const S = C.S, A = C.A, D = C.D, Sg = C.surge, pal = MP.screech, ka = scaleOf(A), kd = scaleOf(D), K = Sg ? 1.6 : 1;
  surgeOn(C, pal); if (!Sg) S.setDim(0.35);
  frame(C, A, { room: 2.3, ang: 0.7, roll: -0.07 });
  await C.tw(0.3, (k) => { C.lunge(-k); if (!A.c.hd) C.o.scale.setScalar(A.s * (1 + 0.1 * k)); }, ease.out);
  C.o.scale.setScalar(A.s);
  C.play('shoot', 1.0); C.lunge(1.2); snd('electric'); snd('alert');
  two(C, { ang: 0.5, top: Sg ? 2 : 0.5, roll: 0.05, pad: Sg ? 1.1 : 0.95 });
  const a = C.mouth(), b = C.target();
  burst(S, a, 1.3 * ka * K, { pal, life: 0.4 });
  S.post({ ab: 0.6, at: a });
  const nb = Sg ? 7 : 4;
  for (let i = 0; i < nb; i++) {
    const e = b.clone().add(rdir(0.8 * kd * K)); e.y = Math.max(0.3, e.y);
    ribbon(S, jagPath(a, e, (0.5 + i * 0.12) * K, 14), { st: R.neon, pal: i % 2 ? [0, 0xffa020, 0xfff8c0] : pal, w: (i ? 0.11 : 0.16) * K, life: 0.8, delay: i * 0.04, n: 14, prof: PROF.soft, I: 1,
      fn: (r, k, t) => { r.b = seg(t, 0, 0.2); r.a = seg(t, 0.55, 0.8); } });
  }
  for (let i = 0; i < 5; i++) card(S, K.wave, { pal, life: 0.4, delay: i * 0.1, z: 0.07, w: 16, b: [0.05, 0, 1, 0], order: 18, fn: (f, k) => {
    f.mesh.position.lerpVectors(a, b, k); f.mesh.lookAt(_v.copy(f.mesh.position).add(C.dir)); f.mesh.rotateY(0.5); f.mesh.scale.setScalar((0.5 + k * 2.2) * K); f.A.y = k * 0.6; f.op = 1 - seg(k, 0.7, 1);
  } });
  scatter(S, G.bolt, a, 5 * K, 6 * ka, { cols: [0xffc030, 0xff6040], s: 0.3 * ka, life: 0.5, dir: C.dir });
  S.grassWave(C.home, 10, 0.7);
  await C.tw(0.3, (k, t) => { S.shake(0.3 * K); C.o.position.copy(C.home).add(V(Math.sin(t * 70) * 0.06, 0, 0)); }, ease.lin);
  C.o.position.copy(C.home); C.lunge(0);
  await C.wait(0.15);
  frame(C, D, { room: Sg ? 3 : 2.4, ang: 0.85, roll: -0.06, push: -0.05 });
  const q = scr(S, b, 0, 0, radOf(D));
  crackGlass(S, q, sizeOf(D) * 1.1 * K, { pal: [0, 0xff5040, 0xffd0a0, 0xffffff], life: 0.7 });
  burst(S, b, sizeOf(D) * 1.2 * K, { pal, life: 0.4, n: 18 });
  for (let i = 0; i < 3; i++) wave(S, b, sizeOf(D) * (1.1 + i * 0.3) * K, { pal, life: 0.4, delay: i * 0.1, jag: 1, wob: 0.08, lobes: 18, w: 0.04 });
  scatter(S, G.bolt, C.dh.clone().setY(D.h), 4 * K, 5 * kd, { cols: [0xffc030, 0xff6040], s: 0.32 * kd, life: 0.7, up: 1, over: 0.3 });
  for (let i = 0, N = cnt(24 * K); i < N; i++) S.P.add(SH.shard, q.clone().add(rdir(kd)), rdir(6 * K), { c: i % 2 ? 0xffe0c0 : 0xff8060, s: 0.16 * kd, s1: 0.08, life: 0.8, g: 12, drag: 1.5, spin: 12, I: 0.8, delay: 0.3 });
  S.post({ ab: 0.8, shock: 0.6 * K, at: b }); S.shake(0.6 * K);
  if (Sg) for (let i = 0; i < 6; i++) { const an = (i / 6) * TAU; ribbon(S, jagPath(b, b.clone().add(V(Math.cos(an) * 5, rand(0, 4), Math.sin(an) * 5)), 0.6, 8), { st: R.neon, pal, w: 0.2, n: 8, life: 0.5, win: 1 }); }
  await debuff(C, MP.down, 0.7);
}
