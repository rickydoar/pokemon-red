import { V, TAU, cnt, seg, rdir, ease, clamp, lerp, rand, SH } from '../../stage.js';
import { snd, faceCam, ring, groundRing, star, flare, glowAt, sparks, glints } from '../../kit.js';
import { MP, scr, camRight, camUp } from './core.js';
import { G, spr } from './sprites.js';
import { K, card, wave, seal, glintLine, rays } from './cards.js';
import { R, PROF, ribbon, bez, bez3, line } from './ribbons.js';
import { M, solid, starGeo, column } from './solids.js';
import { sizeOf, scaleOf, radOf, flash, expr, frame, two, surgeOn, impact, scatter, motes, orbiters, spiral } from './common.js';

// ---------- Recover ----------
export async function recover(C) {
  const S = C.S, A = C.A, Sg = C.surge, pal = MP.heal, pal2 = MP.heal2, ka = scaleOf(A), rd = radOf(A), K = Sg ? 1.5 : 1;
  surgeOn(C, pal); if (!Sg) S.setDim(0.35);
  frame(C, A, { room: Sg ? 3.2 : 2.6, ang: 0.7, h: 0.8 * ka, up: 0.3 * ka, push: 0.1 });
  expr(C, A, 'closed'); snd('heal');
  const c = C.mid(), gatherT = 0.65;
  seal(S, C.home, (rd + 1.3) * K, 2.0, { kind: K.lotus, pal, glow: 1 });
  // motes of vitality spiral inward
  const n = Sg ? 14 : 8;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * TAU, r0 = (rd + 1.8 * ka) * K, y0 = rand(0.3, A.h + 0.8), pp = i % 2 ? pal2 : pal;
    const path = (u, out) => { const an = a0 + u * 3.2, r = r0 * (1 - u); return out.set(c.x + Math.cos(an) * r, lerp(y0, c.y, u) + Math.sin(Math.PI * u) * 0.6, c.z + Math.sin(an) * r); };
    const d = (i / n) * 0.25, life = gatherT - 0.1;
    spr(S, G.mote, c, { c: pp[1], life, delay: d, I: 1.3, fn: (s, k) => { path(ease.in(k) * 0.5 + k * 0.5, s.p); s.size = 0.32 * ka * Math.min(1, k * 5) * (1 - seg(k, 0.85, 1) * 0.7); } });
    ribbon(S, path, { st: R.line, pal: pp, w: 0.1 * ka, life: life + d * 0, delay: d, fn: (r, k) => { const h = ease.in(k) * 0.5 + k * 0.5; r.b = h; r.a = h - 0.35; r.op = 1 - seg(k, 0.8, 1); } });
  }
  await C.tw(gatherT, (k) => { flash(A, pal[1], 0.25 * k); C.o.position.y = 0.25 * k * K; }, ease.io);

  C.hit(); expr(C, A, 'happy');
  // lotus petals of light unfurl around the body
  const np = Sg ? 10 : 7;
  for (let i = 0; i < np; i++) {
    const an = (i / np) * TAU, d = V(Math.cos(an), 0, Math.sin(an)), L = (rd + 1.1 * ka) * K, H = (A.h * 0.9 + 0.4) * K;
    const p0 = C.home.clone().addScaledVector(d, rd * 0.5).setY(0.1), p1 = C.home.clone().addScaledVector(d, L * 1.5).setY(H * 0.1), p2 = C.home.clone().addScaledVector(d, L * 0.8).setY(H);
    ribbon(S, bez(p0, p1, p2), { pal: i % 2 ? pal2 : pal, w: 0.4 * ka * K, life: 1.0, prof: PROF.leaf, op: 0.75, n: 24, fn: (r, k) => { r.b = ease.out(seg(k, 0, 0.35)); r.ero = seg(k, 0.5, 1); } });
  }
  column(S, { pal, life: 1.3, glow: 1, fn: (f, k) => { f.mesh.position.copy(C.home); const r = (rd + 0.5) * K; f.mesh.scale.set(r, (A.h + 5) * K * ease.out(seg(k, 0, 0.3)) + 0.01, r); f.op = 1 - seg(k, 0.5, 1); } });
  spiral(S, C.home, rd + 0.4, A.h + 1.5 * K, 1.1, { n: 2, pals: [pal, pal2], w: 0.16 * ka * K, spin: 6, turns: 1.2 });
  wave(S, c, sizeOf(A) * 1.3 * K, { pal, wob: 0, w: 0.035, life: 0.5 });
  flare(S, c, 1.8 * ka * K, { pal: pal2, life: 0.4 });
  rays(S, scr(S, c, 0, 0, -rd), sizeOf(A) * 2.2 * K, 1.1, { pal: pal2, glow: 0.8 });
  glowAt(S, C.home, 5 * ka, { pal, ground: true, life: 1.3, glow: 0.6 });
  for (let i = 0, N = cnt(9 * K); i < N; i++) {
    const an = (i / N) * TAU + rand(0.4), r = rd + rand(0.2, 0.9);
    spr(S, G.plus, V(C.home.x + Math.cos(an) * r, rand(0.3, A.h), C.home.z + Math.sin(an) * r), { v: V(0, rand(1.2, 2.2), 0), c: i % 3 ? 0x50e898 : 0xffd050, s: rand(0.2, 0.32) * clamp(ka, 0.9, 1.5), life: rand(0.8, 1.1), delay: rand(0, 0.5), I: 0.7 });
  }
  for (let i = 0, N = cnt(30 * K); i < N; i++) { const an = rand(0, TAU), r = rand(0.3, rd + 1.2); S.P.add(SH.spark, V(C.home.x + Math.cos(an) * r, rand(0, 1), C.home.z + Math.sin(an) * r), V(0, rand(2, 5), 0), { c: i % 2 ? pal[2] : pal2[2], s: 0.04, life: rand(0.6, 1), delay: rand(0, 0.6), str: 0.05, I: 2 }); }
  glints(S, c, 14 * K, sizeOf(A), { pal, over: 0.9, rise: 1, s: 0.28 });
  if (Sg) S.post({ flash: 0.15, col: 0xc0ffd8, shock: 0.6, at: c });
  await C.tw(1.0, (k, t) => { flash(A, pal[1], 0.45 * (1 - ease.out(t))); C.o.position.y = 0.25 * K * (1 - ease.io(t)); }, ease.lin);
}

// ---------- Swift ----------
function starMesh(S, o) {
  return solid(S, M.gem, starGeo(), { pal: MP.star, glow: 0.7, ...o });
}
function starPop(S, p, s, big) {
  star(S, p, s * (big ? 4 : 2.6), { pal: MP.star, life: 0.2, glow: 0.7, n: 10 });
  scatter(S, G.star, p, big ? 8 : 3, 7, { cols: [0xffc830, 0xffe870], s: s * 0.6, life: 0.6, spin: 8, g: 4 });
  sparks(S, p, big ? 20 : 6, 12, { pal: MP.star });
}
export async function swift(C) {
  const S = C.S, A = C.A, D = C.D, Sg = C.surge, pal = MP.star, ka = scaleOf(A), kd = scaleOf(D);
  surgeOn(C, pal); if (!Sg) S.setDim(0.25);
  two(C, { top: Sg ? 4 : 1.8, ang: 0.55, pad: Sg ? 1.15 : 1, bias: 0.5 });
  const n = Sg ? 16 : 8, ch = Sg ? 0.6 : 0.35, fly = Sg ? 0.5 : 0.42, gap = Sg ? 0.04 : 0.06;
  const s0 = 0.42 * clamp(ka, 0.9, 1.4) * (Sg ? 1.3 : 1);
  C.play('charge', ch); snd('item');
  const c = C.mid(), rt = camRight(S), up = V(0, 1, 0);
  let hits = 0;
  for (let i = 0; i < n; i++) {
    // fan out in an arc over the attacker, then swoop in
    const m = n > 1 ? i / (n - 1) : 0.5, an = lerp(-0.15, Math.PI + 0.15, m);
    const order = i % 2 ? n - 1 - (i >> 1) : i >> 1, d = ch + (i * 0.618 % 1) * gap * n;
    const fan = (radOf(A) + 0.9 * ka) * (Sg ? 1.8 + (i % 2) * 0.6 : 1);
    const st = c.clone().addScaledVector(rt, Math.cos(an) * fan * 0.8).add(V(Math.cos(an) * fan * 0.7, Math.sin(an) * fan + 0.2, 0)); st.y = Math.max(0.5, st.y);
    const e = C.front(0.3).add(rdir(0.5 * kd));
    const c1 = st.clone().addScaledVector(C.dir, 1.5).add(V(Math.cos(an) * 2.5 * C.K, 1 + Math.sin(an) * 1.5 * C.K, 0));
    const c2 = st.clone().lerp(e, 0.7).add(V(-Math.cos(an) * 1.5, rand(-0.2, 1.5), 0));
    const path = bez3(st, c1, c2, e), born = (order / n) * ch * 0.6;
    const ez = (t) => t * t * 0.6 + t * 0.4;
    const sz = s0 * rand(0.85, 1.15);
    starMesh(S, { life: d + fly, fn: (f, k) => {
      const g = Math.max(0, ease.back(seg(f.t, born, born + 0.2))), t = seg(f.t, d, d + fly);
      if (t <= 0) { f.mesh.position.lerpVectors(c, st, ease.out(seg(f.t, born, born + 0.25))); f.mesh.position.y += Math.sin(f.t * 8 + i) * 0.08; }
      else path(ez(t), f.mesh.position);
      faceCam(S, f.mesh, f.t * (t > 0 ? 14 : 4) * (i % 2 ? 1 : -1) + i); f.mesh.rotateY(Math.sin(f.t * 6 + i) * 0.5);
      f.mesh.scale.setScalar(Math.max(0.001, sz * g));
      if (k >= 1) {
        if (!hits++) { C.hit(); impact(C, e, pal); ring(S, e, 2.6 * kd * C.K, { pal, face: 'cam', life: 0.4 }); starPop(S, e, sz, true); }
        else { starPop(S, e, sz, false); D.c.wobble = 0.8; if (hits % 3 === 0) snd('pop'); }
      }
    } });
    ribbon(S, path, { st: R.silk, pal: i % 3 === 2 ? [0, 0xff8a50, 0xffe0a0] : pal, w: sz * 0.75, life: fly * 1.5, delay: d, n: 32, fn: (r, k, t) => { const h = t < fly ? ez(t / fly) : 1; r.b = h; r.a = t < fly ? h - 0.6 : lerp(0.4, 1, (t - fly) / (fly * 0.5)); } });
  }
  await C.windup(ch, 0.35);
  C.play('shoot', 0.8); C.lunge(1); snd('whoosh');
  C.recoil(0.3, 0.5);
  if (Sg) {
    // one giant star crowns the volley
    const top = C.at(0.5, 0, A.h + 3), e = C.target(), T0 = 0.75, mid = top.clone().lerp(e, 0.5).add(V(0, 3, 0)), path = bez(top, mid, e);
    starMesh(S, { life: T0 + 0.3, glow: 1, fn: (f, k) => {
      const t = seg(f.t, T0, T0 + 0.3); path(ease.in(t), f.mesh.position); faceCam(S, f.mesh, f.t * 6);
      f.mesh.scale.setScalar(Math.max(0.01, 1.8 * ease.back(seg(f.t, 0, 0.4))));
      if (k >= 1) {
        snd('bighit'); S.post({ flash: 0.3, col: 0xffe080, shock: 1, blur: 0.6, at: e }); S.shake(1.2);
        star(S, e, 5, { pal, life: 0.35 }); glintLine(S, e, 8, { pal, life: 0.4 });
        for (let j = 0; j < 3; j++) wave(S, e, 4 + j * 1.5, { pal, life: 0.5, delay: j * 0.08, wob: 0, w: 0.04 });
        scatter(S, G.star, e, 30, 16, { cols: [0xffc830, 0xffe870, 0xff9a50], s: 0.45, life: 1.2, spin: 8, g: 6, drag: 2 });
        groundRing(S, C.dh, 10, { pal, life: 0.7 }); rays(S, e, 7, 0.8, { pal });
      }
    } });
    ribbon(S, path, { st: R.beam, pal, w: 1.3, life: 0.6, delay: T0, fn: (r, k, t) => { r.b = ease.in(seg(t, 0, 0.3)); r.a = seg(t, 0.3, 0.6); } });
    await C.wait(T0 + 0.3); S.setDim(0, 2.5);
  } else await C.wait(fly + gap * n);
  glints(S, C.target(), 14 * C.K, 2 * kd * C.K, { pal, over: 0.8, s: 0.3 });
  await C.wait(Sg ? 0.6 : 0.25); await C.back(0.2);
}
