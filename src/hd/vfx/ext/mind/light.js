import { V, TAU, cnt, seg, rdir, ease, clamp, lerp, rand, SH } from '../../stage.js';
import { snd, faceCam, groundRing, star, flare, glowAt, sparks } from '../../kit.js';
import { MP, scr } from './core.js';
import { G, spr } from './sprites.js';
import { E, wave, arcs, seal, glintLine, rays, glow } from './cards.js';
import { R, ribbon, bez, bez3 } from './ribbons.js';
import { M, solid, starGeo, lightColumn, lotus } from './solids.js';
import { behind, follows, emote, sizeOf, scaleOf, radOf, bodyH, baseOf, flash, expr, frame, two, surgeOn, impact, scatter, spiral, twinkles, strike, debuff } from './common.js';

// ---------- Recover: motes of vitality gather and a lotus of light blooms ----------
export async function recover(C) {
  const S = C.S, A = C.A, Sg = C.surge, pal = MP.heal, pal2 = MP.heal2, ka = scaleOf(A), rd = radOf(A), K = Sg ? 1.45 : 1, H = bodyH(A), y0 = baseOf(A);
  surgeOn(C, pal, 0.4);
  const LR = (rd + 1.4 * ka) * (Sg ? 1.2 : 1);
  const F = frame(C, A, { ang: 0.7, pitch: 0.22, pad: 0.5, wide: 1.2 * ka * K + (Sg ? 1.6 : 0), top: 0.8 * ka * K, push: 0.06, pts: [0, 1, 2, 3].map((i) => C.home.clone().add(V(Math.cos(i * 1.571) * LR, y0, Math.sin(i * 1.571) * LR))) });
  expr(C, A, 'closed'); snd('heal');
  const c = C.mid(), gatherT = 0.65, lift = 0.25 * K;
  seal(S, C.home.clone().setY(Math.max(0, y0 - 0.3)), (rd + 1.5) * K, 2.0, { kind: E.lotus, pal, glow: 1, ...(y0 > 0.4 ? { face: V(0, 1, 0) } : {}) });
  const n = Sg ? 14 : 9;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * TAU, r0 = (rd + 1.7 * ka) * K, sy = y0 + rand(0.3, H + 0.8), pp = i % 2 ? pal2 : pal;
    const path = (u, out) => { const an = a0 + u * 3.2, r = r0 * (1 - u); return out.set(c.x + Math.cos(an) * r, lerp(sy, c.y + lift, u) + Math.sin(Math.PI * u) * 0.6, c.z + Math.sin(an) * r); };
    const d = (i / n) * 0.22, life = gatherT - 0.12, ez = (k) => ease.in(k) * 0.5 + k * 0.5;
    spr(S, G.orb, c, { c: pp[1], life, delay: d, I: 1.2, fn: (s, k) => { path(ez(k), s.p); s.size = 0.3 * ka * Math.min(1, k * 5) * (1 - seg(k, 0.85, 1) * 0.7); } });
    ribbon(S, path, { st: R.line, pal: pp, w: 0.1 * ka, life, delay: d, fn: (r, k) => { const h = ez(k); r.b = h; r.a = h - 0.35; r.op = 1 - seg(k, 0.8, 1); } });
  }
  await C.tw(gatherT, (k) => { flash(A, pal[1], 0.25 * k); C.o.position.y = lift * k; }, ease.io);

  C.hit(); emote(C, A, 'happy', 'happy', 1.0);
  const bed = C.home.clone().setY(y0 > 0.4 ? y0 - 0.25 : 0);
  lotus(S, bed, LR, (H * 0.6 + 0.2) * (Sg ? 1.25 : 1), 1.3, { pal, glow: 0.9 });
  lightColumn(S, bed, (rd + 0.3) * K, (H + 5) * K, 1.3, { pal, glow: 0.6, op: 0.8 });
  spiral(S, C.home.clone().setY(y0), rd + 0.4, H + 1.5 * K, 1.1, { n: 2, pals: [pal2, pal], w: 0.14 * ka * K, spin: 6, turns: 1.2, twist: 1 });
  wave(S, bed, (rd + 3) * K, { pal, w: 0.035, life: 0.6, face: bed.y > 0 ? V(0, 1, 0) : 'ground', order: 4 });
  flare(S, c, 1.2 * ka * K, { pal: pal2, life: 0.3 });
  rays(S, scr(S, c, 0, 0, -rd), sizeOf(A) * 2.2 * K, 1.2, { pal: pal2, glow: Sg ? 0.6 : 0.9, pull: behind(F, A) });
  glowAt(S, C.home, 5 * ka, { pal, ground: true, life: 1.3, glow: 0.6 });
  for (let i = 0, N = cnt((follows(C) ? 6 : 9) * K); i < N; i++) {
    const an = Math.atan2(F.r.z, F.r.x) + (i % 2 ? 0 : Math.PI) + rand(-0.6, 0.6), r = rd + rand(0.6, 1.4);
    spr(S, G.plus, V(C.home.x + Math.cos(an) * r, y0 + rand(0.4, H + 0.2), C.home.z + Math.sin(an) * r), { v: V(0, rand(1.2, 2.2), 0), c: i % 3 ? 0x50e898 : 0xffd050, s: rand(0.24, 0.36) * clamp(ka, 0.9, 1.5), life: rand(0.8, 1.1), delay: rand(0.05, 0.5), I: 0.7 });
  }
  for (let i = 0, N = cnt(30 * K); i < N; i++) { const an = rand(0, TAU), r = rand(0.3, rd + 1.2); S.P.add(SH.spark, V(C.home.x + Math.cos(an) * r, y0 + rand(0, 1), C.home.z + Math.sin(an) * r), V(0, rand(2, 5), 0), { c: i % 2 ? pal[2] : pal2[2], s: 0.04, life: rand(0.6, 1), delay: rand(0, 0.6), str: 0.05, I: 2 }); }
  twinkles(S, c, 16 * K, sizeOf(A) * K, [pal[2], pal2[2]], { over: 0.9, rise: 1, s: 0.28 });
  if (Sg) { S.post({ flash: 0.15, col: 0xc0ffd8, shock: 0.6, at: c }); lotus(S, bed.clone().setY(Math.max(0, bed.y - 0.2)), rd + 2.6 * ka, 1.6, 1.4, { pal: pal2 }); }
  await C.tw(1.0, (k, t) => { flash(A, pal[1], 0.3 * (1 - ease.out(t))); C.o.position.y = lift * (1 - ease.io(t)); }, ease.lin);
}

// ---------- Swift: a fan of homing stars ----------
const starMesh = (S, o) => solid(S, M.gem, starGeo(), { pal: MP.star, glow: 0.7, ...o });
function starPop(S, p, s, big) {
  star(S, p, s * (big ? 4 : 2.6), { pal: MP.star, life: 0.2, glow: 0.7, n: 10 });
  scatter(S, G.star, p, big ? 8 : 3, 7, { cols: [0xffc830, 0xffe870], s: s * 0.6, life: 0.6, spin: 8, g: 4 });
  sparks(S, p, big ? 20 : 6, 12, { pal: MP.star });
}
export async function swift(C) {
  const S = C.S, A = C.A, D = C.D, Sg = C.surge, pal = MP.star, ka = scaleOf(A), kd = scaleOf(D);
  surgeOn(C, pal, 0.3);
  const n = Sg ? 16 : 8, ch = Sg ? 0.6 : 0.38, fly = Sg ? 0.5 : 0.42, span = Sg ? 0.6 : 0.48;
  const s0 = 0.44 * clamp(ka, 0.9, 1.4) * (Sg ? 1.25 : 1), fan = (radOf(A) + 0.9 * ka) * (Sg ? 1.7 : 1);
  const c = C.mid(), top = C.at(1.5, 0, A.h + 3.4);
  const fr0 = fan * (Sg ? 1.4 : 1), arc = C.at(C.dist * 0.3, 0, c.y + fr0 + 1.3 * C.K);
  const F = two(C, { top: Sg ? 4 : 1.8, ang: 0.5, drift: 0.5, pts: [c.clone().addScaledVector(C.dir, -fr0).setY(c.y + fr0), c.clone().addScaledVector(C.dir, -fr0), arc, ...(Sg ? [top.clone().add(V(0, 2.2, 0)), C.dh.clone().addScaledVector(C.dir, 3.2).setY(D.cy), C.dh.clone().setY(D.cy + 3.5)] : [])] });
  C.play('charge', ch); snd('item');
  const rt = F.r.clone().setY(0).normalize(), ez = (t) => t * t * 0.6 + t * 0.4;
  let hits = 0;
  for (let i = 0; i < n; i++) {
    const m = i / (n - 1), an = lerp(-0.1, Math.PI + 0.1, m), ca = Math.cos(an), sa = Math.sin(an);
    const slot = (i * 5) % n, d = ch + (slot / n) * span, born = (Math.abs(m - 0.5) * 2) * ch * 0.5;
    const fr = fan * (Sg && i % 2 ? 1.4 : 1);
    const st = c.clone().addScaledVector(rt, ca * fr * 0.75).add(V(ca * fr * 0.6, sa * fr + 0.2, 0)); st.y = Math.max(0.5, st.y);
    const e = C.front(0.3).add(rdir(0.5 * kd));
    const c1 = st.clone().addScaledVector(C.dir, 1.5).add(V(ca * 2.5 * C.K, (0.8 + sa * 1.5) * C.K, 0));
    const c2 = st.clone().lerp(e, 0.7).add(V(-ca * 1.5, rand(-0.2, 1.5), 0));
    const path = bez3(st, c1, c2, e), sz = s0 * rand(0.85, 1.15);
    starMesh(S, { life: d + fly, fn: (f, k) => {
      const g = Math.max(0, ease.back(seg(f.t, born, born + 0.2))), t = seg(f.t, d, d + fly);
      if (t <= 0) { f.mesh.position.lerpVectors(c, st, ease.out(seg(f.t, born, born + 0.25))); f.mesh.position.y += Math.sin(f.t * 8 + i) * 0.08; }
      else path(ez(t), f.mesh.position);
      faceCam(S, f.mesh, f.t * (t > 0 ? 14 : 4) * (i % 2 ? 1 : -1) + i); f.mesh.rotateY(Math.sin(f.t * 6 + i) * 0.5);
      f.mesh.scale.setScalar(Math.max(0.001, sz * g));
      if (k >= 1) {
        if (!hits++) { C.hit(); impact(C, e, pal); wave(S, e, 2.4 * kd * C.K, { pal, life: 0.4 }); starPop(S, e, sz, true); }
        else { starPop(S, e, sz, false); D.c.wobble = 0.8; if (hits % 3 === 0) snd('pop'); }
      }
    } });
    ribbon(S, path, { st: R.beam, pal: i % 3 === 2 ? [0, 0xff8a40, 0xffd890] : pal, w: sz * 0.6, life: fly * 1.5, delay: d, n: 32, I: 0.7,
      fn: (r, k, t) => { r.b = t < fly ? ez(t / fly) : 1; r.a = t < fly ? r.b - 0.55 : lerp(0.45, 1, (t - fly) / (fly * 0.5)); } });
  }
  glow(S, c, fan * 1.6, ch + 0.4, { pal, glow: 0.4, inn: 0.2 });
  await C.windup(ch, 0.35);
  C.play('shoot', 0.8); C.lunge(1); snd('whoosh');
  C.recoil(0.3, 0.5);
  if (Sg) { // one giant star crowns the volley
    const e = C.target(), T0 = 0.75, path = bez(top, top.clone().lerp(e, 0.5).add(V(0, 3, 0)), e);
    starMesh(S, { life: T0 + 0.3, glow: 1, fn: (f, k) => {
      path(ease.in(seg(f.t, T0, T0 + 0.3)), f.mesh.position); faceCam(S, f.mesh, f.t * 6);
      f.mesh.scale.setScalar(Math.max(0.01, 1.8 * ease.back(seg(f.t, 0, 0.4))));
      if (k >= 1) {
        snd('bighit'); S.post({ flash: 0.28, col: 0xffe080, shock: 1, blur: 0.6, at: e }); S.shake(1.2);
        star(S, e, 5, { pal, life: 0.35 }); glintLine(S, e, 8, { pal, life: 0.4 });
        for (let j = 0; j < 3; j++) wave(S, e, 4 + j * 1.5, { pal, life: 0.5, delay: j * 0.08 });
        arcs(S, e, 5, { pal, life: 0.6 });
        scatter(S, G.star, e, 30, 16, { cols: [0xffc830, 0xffe870, 0xff9a50], s: 0.45, life: 1.2, spin: 8, g: 6, drag: 2 });
        groundRing(S, C.dh, 10, { pal, life: 0.7 }); rays(S, e, 7, 0.8, { pal });
      }
    } });
    ribbon(S, path, { st: R.beam, pal, w: 1.3, life: 0.6, delay: T0, fn: (r, k, t) => { r.b = ease.in(seg(t, 0, 0.3)); r.a = seg(t, 0.3, 0.6); } });
    await C.wait(T0 + 0.3); S.setDim(0, 2.5);
  } else await C.wait(fly + span);
  twinkles(S, C.target(), 16 * C.K, 2 * kd * C.K, [pal[1], pal[2]], { over: 0.8, s: 0.3 });
  await C.wait(Sg ? 0.6 : 0.25); await C.back(0.2);
}

// ---------- Flash: light gathers in the user and bursts over the foe ----------
export async function flashbang(C) {
  const S = C.S, A = C.A, D = C.D, Sg = C.surge, pal = [0xffc040, 0xffe890, 0xfff8d8, 0xffffff], ka = scaleOf(A), K = Sg ? 1.4 : 1;
  surgeOn(C, pal, 0.55);
  frame(C, A, { ang: 0.6, pad: 0.4, push: 0.1 });
  C.play('charge', 0.5); expr(C, A, 'determined'); snd('surge');
  const c = scr(S, C.mid(), 0, 0, radOf(A) * 0.8);
  wave(S, c, 2.4 * ka * K, { pal, r0: 2.2, ease: ease.in, life: 0.4, w: 0.05 });
  await C.tw(0.4, (k) => { flash(A, 0xffffff, k * 0.8); C.lunge(-0.4 * k); }, ease.in);
  C.lunge(0.6); expr(C, A, null);
  star(S, c, 4.5 * ka * K, { pal, life: 0.4, n: 14 });
  flare(S, c, 4 * ka * K, { pal, life: 0.45, sx: 1.8 });
  glintLine(S, c, 9 * ka * K, { pal, life: 0.4 });
  wave(S, c, 6 * ka * K, { pal, life: 0.45, w: 0.06 });
  groundRing(S, C.home, 6 * ka * K, { pal, life: 0.5 });
  S.post({ flash: Sg ? 0.8 : 0.6, col: 0xfffbe8, at: c });
  S.light(c, pal[2], 120 * C.K);
  await C.tw(0.2, (k) => flash(A, 0xffffff, 0.8 * (1 - k)));
  flash(A); C.lunge(0);

  frame(C, D, { ang: 0.8, pad: 0.45, push: 0.08 });
  S.setDim(0, 6);
  if (!strike(C)) return C.wait(0.4);
  const p = C.target(), kd = scaleOf(D);
  flare(S, p, 2.6 * kd * K, { pal, life: 0.4 });
  scatter(S, G.glint, p, Sg ? 18 : 10, 5, { cols: [0xffffff, 0xffe890], s: 0.3 * kd, life: 0.6 });
  await debuff(C, MP.down, 0.7);
}
