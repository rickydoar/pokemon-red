import { V, TAU, cnt, seg, rdir, ease, clamp, lerp, rand, SH, PAL } from '../../stage.js';
import { snd, faceCam, ring, groundRing, star, flare, glowAt, sparks, glints, dust, gather, leaves, slash, streak } from '../../kit.js';
import { ICON } from './mats.js';
import { G } from './geo.js';
import { P, prop, icon, view, side, lift, orient, bulk, scaleOf, closeUp, heroShot, twoShot, tilt, squash, spring, spot, reach, dash, retreat, jolt, burst, lines, thrust, cleave, pierce, fissure, impact, surgeOn, surgeHit } from './kit.js';

const PI = Math.PI;
const chips = (S, p, n, sp, s, cols = [0xfff6e0, 0xffe0b0]) => { for (let i = 0, N = cnt(n); i < N; i++) S.P.add(SH.shard, p, rdir(sp * rand(0.4, 1)), { c: cols[i % cols.length], s: s * rand(0.6, 1.3), s1: s * 0.4, life: rand(0.4, 0.7), g: 14, drag: 2, spin: rand(-12, 12), I: 0.4 }); };

// A pair of jaws in the view plane. `open` is the gap in prop units.
function jaws(C, geo, p, s, pal, o = {}) {
  const S = C.S, [q, sc] = lift(S, p, o.lift ?? 1), v = view(S), size = s * sc, roll = o.roll || 0;
  const upv = v.u.clone().applyAxisAngle(v.f, roll), rt = v.r.clone().applyAxisAngle(v.f, roll);
  const st = { open: 1.2, g: 0, shake: 0, flash: 0 };
  const parts = [1, -1].map((d) => {
    const f = prop(S, geo, { pal, acc: o.acc ?? 0xfff6e6, glow: o.glow ?? 0.9, order: 26 });
    const place = () => {
      f.mesh.position.copy(q).addScaledVector(upv, d * st.open * size).addScaledVector(rt, (rand(-1, 1) * st.shake) * size);
      if (d < 0) f.mesh.position.addScaledVector(v.f, -0.12 * size).addScaledVector(rt, (o.shift || 0) * size);
      orient(S, f.mesh, roll + (d < 0 ? PI : 0), size * st.g * (d < 0 ? (o.lower ?? 1) : 1), { yaw: (o.yaw || 0) * d, pitch: -0.12 });
      f.flash = st.flash;
    };
    f.fn = place; f.place = place; place(); return f;
  });
  return {
    st, q, upv, rt, size,
    async bite(wind, snap, wide = 1.5, shut = 0.45) {
      await C.tw(wind, (k) => { st.g = ease.back(seg(k, 0, 0.7)); st.open = lerp(wide * 0.6, wide, ease.out(k)); }, ease.lin);
      await C.tw(snap, (k) => { st.open = lerp(wide, shut, k); }, (t) => t * t);
    },
    done(d = 0.4) { const o0 = st.open; parts.forEach((f) => f.release(d, (f, k) => { st.flash = 0.7 * (1 - seg(f.t, 0, 0.12)); st.shake = 0.04 * (1 - k); st.open = o0 + 0.25 * ease.in(seg(k, 0.5, 1)); f.place(); f.ero = seg(k, 0.45, 1); })); },
  };
}

// ---------- Hyper Fang: a full maw clamps down and grinds ----------
export async function hyperfang(C) {
  const S = C.S, A = C.A, D = C.D, sg = C.surge, pal = sg ? P.fangG : P.fang, K = scaleOf(D) * (sg ? 1.75 : 1.1);
  surgeOn(C, pal); if (!sg) S.setDim(0.3);
  const to = spot(C, 0.9, 1.1);
  await dash(C, to, { w: 0.22, d: 0.24, hop: 0.6, pal });
  closeUp(C, { room: sg ? 3.6 : 2.9, lead: 0.2, up: 0.15 });
  const p = C.target().setY(Math.max(D.cy, 1.1 * K));
  const roll = -0.12 * side(C);
  if (sg) for (let i = 0; i < 2; i++) {
    const j = jaws(C, G.jaw(), p, 1.2 * scaleOf(D), pal, { roll: i ? 0.9 : -0.9, shift: 0.1 });
    await j.bite(0.12, 0.07); j.done(0.25); snd('hit'); jolt(C); burst(S, p, 1.6, { pal, life: 0.2 }); chips(S, p, 10, 8, 0.12);
  }
  const J = jaws(C, G.jaw(), p, K, pal, { roll, shift: 0.12, lower: 0.95, yaw: 0.2 * side(C) });
  glowAt(S, p, 3 * K, { pal, life: 0.6, glow: 0.5 });
  gather(S, p, 16, 2.5 * K, { pal, over: 0.1, life: 0.22 });
  S.after(0.12, () => flare(S, J.q.clone().addScaledVector(J.upv, 1.1 * J.size).addScaledVector(J.rt, 0.5 * J.size), 0.9 * K, { pal, life: 0.25 }));
  const lunge = C.tw(0.32, (k, t) => { C.o.position.copy(to).addScaledVector(C.dir, 0.5 * ease.in(t)); tilt(C, A, lerp(-0.2, 0.3, ease.in(t))); }, ease.lin);
  await J.bite(sg ? 0.34 : 0.23, 0.09, 1.5, 0.5); await lunge;
  C.hit();
  impact(C, p, 1.15 * K, pal, { sx: 1.5, sy: 0.8, roll, post: 1.3, n: 12 });
  cleave(S, J.q, 2.6 * K, 0.16 * K, roll, { pal, life: 0.35 });
  for (const d of [1, -1]) thrust(S, p, 2 * K, roll + (d > 0 ? 0 : PI), { pal, n: 5, spread: 0.4 });
  chips(S, p, 16 * (sg ? 2 : 1), 9, 0.12 * Math.sqrt(K), [0xfff6e0, pal[2]]);
  surgeHit(C, pal, p, { beam: true });
  // grind
  const grind = sg ? 0.36 : 0.2;
  S.emit(grind, 60, () => sparks(S, p.clone().addScaledVector(J.rt, rand(-1, 1) * K), 1.5, 10, { pal }));
  await C.tw(grind, (k, t) => { J.st.flash = 0.8 * (1 - seg(t, 0, 0.4)); J.st.shake = 0.05; J.st.open = 0.5 - 0.12 * Math.abs(Math.sin(t * PI * 2)); if (C.landed) { D.c.wobble = 1; squash(D, 0.15 * Math.sin(t * PI)); } S.shake(0.35); }, ease.lin);
  D.c.obj.scale.setScalar(D.s);
  J.done(0.35);
  dust(S, C.dh, 8, { sp: 4, s: 0.55 * K });
  await C.wait(sg ? 0.35 : 0.15);
  await retreat(C, 0.36, 0.5);
}

// ---------- Super Fang: two great incisors and a cut that halves the target ----------
export async function superfang(C) {
  const S = C.S, A = C.A, D = C.D, sg = C.surge, pal = sg ? P.severG : P.sever, kd = scaleOf(D), K = kd * (sg ? 1.6 : 1);
  surgeOn(C, pal); S.setDim(sg ? 0.75 : 0.5); S.setVig(0.45);
  heroShot(C, { ang: 120, room: 1.9 });
  C.play('charge', 0.3);
  flare(S, C.mouth(), 1.3 * scaleOf(A), { pal, life: 0.35, sx: 1.8 }); snd('psychic');
  await C.tw(0.28, (k) => { C.o.position.copy(C.home).addScaledVector(C.dir, -0.4 * k); tilt(C, A, -0.15 * k); A.c.flash(pal[1], k * 0.25); }, ease.out);
  A.c.flash();
  const to = spot(C, 1.2, 1.2);
  closeUp(C, { room: sg ? 4 : 3.3, lead: 0.1, up: 0.45, ang: 55 });
  await dash(C, to, { w: 0, d: 0.16, hop: 0.3, pal, cam: false });
  const p = C.target(), [q] = lift(S, p, 1);
  // mark the halfway line
  cleave(S, q, 2.4 * K, 0.05 * K, 0, { pal, life: 0.5 });
  const gaugeAt = p.clone().setY(Math.max(D.h, D.cy + 1) + 1.5 * K);
  let split = -1;
  const gauge = icon(S, ICON.gauge, { pal: [0x1a5a3a, 0x40c860, 0x90f080, 0xffffff], life: sg ? 1.5 : 1.25, glow: 0.5, order: 31, fn: (f, k) => {
    f.mesh.position.copy(gaugeAt); faceCam(S, f.mesh); const s = 1.1 * kd * ease.back(seg(f.t, 0, 0.2)); f.mesh.scale.set(s, s * 0.25, 1);
    f.k = split < 0 ? 0 : Math.max(0.01, seg(f.t - split, 0, 0.4)); f.op = 1 - seg(k, 0.8, 1);
  } });
  const J = jaws(C, G.greatFangs(), p, 1.05 * K, pal, { lower: 0.8, acc: 0xfbf4ff, glow: 1.1, lift: 1.2 });
  gather(S, p, 24, 3 * K, { pal, over: 0.15 });
  await J.bite(sg ? 0.4 : 0.3, 0.08, 2.3, 1.45);
  const landed = C.hit();
  if (landed) split = gauge.t; else gauge.kill();
  J.done(0.55);
  S.post({ impact: 0.35, ab: 0.6, blur: 0.4, shock: 0.6, at: p }); S.shake(0.8);
  cleave(S, q, 4.5 * K, 0.3 * K, 0, { pal, life: 0.6, glow: 1.3 });
  cleave(S, q, 2 * K, 0.14 * K, PI / 2, { pal, life: 0.35 });
  flare(S, q, 1.8 * K, { pal, life: 0.35, sx: 2.2 });
  ring(S, p, 2.8 * K, { pal, face: 'cam', life: 0.4, w: 0.15, depthTest: false, order: 24 });
  const v = view(S);
  for (const d of [1, -1]) sparks(S, p, 18, 20, { pal, dir: v.r.clone().multiplyScalar(d), spread: 0.25 });
  chips(S, p, 14, 8, 0.13 * kd, [pal[1], pal[2]]);
  surgeHit(C, pal, p);
  if (sg) {
    for (let i = 0; i < 4; i++) S.after(0.08 + i * 0.07, () => { cleave(S, q, 7, 0.25, 0.5 + i * 0.8, { pal, life: 0.5 }); S.shake(0.6); });
    const r = v.r.clone().setY(0).normalize(); fissure(S, C.dh.clone().addScaledVector(r, -7), C.dh.clone().addScaledVector(r, 7), 1.2, { pal, heat: 1.5 });
  }
  S.setDim(0, 3);
  if (landed) C.dFlash = true;
  await C.tw(sg ? 0.7 : 0.45, (k, t) => { if (landed) { squash(D, 0.12 * spring(t * 0.5, 40, 8)); if (t > 0.3) D.c.flash(pal[1], 0.4 * (1 - t)); } }, ease.lin);
  D.c.obj.scale.setScalar(D.s); if (landed) D.c.flash();
  await retreat(C, 0.34, 0.4);
}

// ---------- Peck: quick jabs of a lance-like beak ----------
const FEATHER = [0xfff6e6, 0xe8c898, 0xc89868];
function jab(C, p, s, pal, o = {}) {
  const S = C.S, v = view(S), sd = side(C), [q, sc] = lift(S, p, 0.7), size = s * sc;
  const a = o.a ?? -0.3; // screen pitch
  const d = v.r.clone().multiplyScalar(sd * Math.cos(a)).addScaledVector(v.u, Math.sin(a)).addScaledVector(v.f, -0.25).normalize();
  const go = o.go ?? 0.07, life = go + 0.16;
  const f = prop(S, G.beak(), { pal, acc: 0xffc23a, glow: 0.9, order: 26, life, fn: (f) => {
    const k = seg(f.t, 0, go), out = seg(f.t, go, life);
    f.mesh.position.copy(q).addScaledVector(d, (-1.6 * (1 - k * k) + 0.25 * k - 0.5 * ease.out(out)) * size);
    f.mesh.lookAt(f.mesh.position.clone().add(d));
    const w = size * (1 - out * 0.5); f.mesh.scale.set(w, w, size * (1.3 - 0.3 * k)); f.ero = seg(out, 0.3, 1);
  } });
  streak(S, q.clone().addScaledVector(d, -3.2 * size), q, { pal, r: 0.3 * size, life: 0.25, len: 0.8 });
  return { f, go, ang: sd > 0 ? a : PI - a };
}
export async function peck(C) {
  const S = C.S, A = C.A, D = C.D, sg = C.surge, pal = sg ? [0x4a3ad0, 0x8a7aff, 0xd0c8ff, 0xffffff] : P.sky, K = scaleOf(D) * (sg ? 1.5 : 1.05);
  surgeOn(C, pal);
  const to = spot(C, 0.9, 0.8).setY(reach(C, 0.8) + 0.3);
  await dash(C, to, { w: 0.18, d: 0.24, hop: 1.0, pal });
  closeUp(C, { room: sg ? 3.4 : 2.5, ang: 68 });
  const v = view(S), n = sg ? 7 : 2;
  const poke = (d) => C.tw(d, (k, t) => { const e = Math.sin(t * PI); C.o.position.copy(to).addScaledVector(C.dir, e * 0.6); tilt(C, A, e * 0.45); }, ease.lin);
  for (let i = 0; i < n; i++) {
    const o = C.target().addScaledVector(v.u, (i % 2 ? -0.35 : 0.4) * K * rand(0.6, 1.2)).addScaledVector(v.r, rand(-0.3, 0.3) * K);
    const j = jab(C, o, 0.85 * K, pal, { a: i % 2 ? 0.15 : -0.5 });
    snd('whoosh');
    const mv = poke(sg ? 0.08 : 0.13); await C.wait(j.go);
    pierce(S, o, 0.9 * K, { pal }); thrust(S, o, 1.2 * K, j.ang, { pal, n: 4, spread: 0.35, life: 0.22 });
    sparks(S, o, 8, 10, { pal }); jolt(C, 0.6); snd('weak');
    leaves(S, o, 2, 3, { sh: SH.feather, cols: FEATHER, s: 0.16 });
    await mv;
  }
  const p = C.target(), j = jab(C, p, 1.25 * K, pal, { a: -0.25, go: 0.09 });
  const mv = poke(0.25); await C.wait(j.go);
  C.hit();
  impact(C, p, K, pal, { n: 8, inner: 0.25 });
  pierce(S, p, 1.7 * K, { pal: PAL.gold, life: 0.35 });
  thrust(S, p, 2.2 * K, j.ang, { pal, n: 6, spread: 0.35 });
  leaves(S, p, sg ? 24 : 10, 5, { sh: SH.feather, cols: FEATHER, s: 0.18 });
  surgeHit(C, pal, p);
  if (sg) {
    // a drilling lance of wind bores straight through
    const a = p.clone().addScaledVector(C.dir, -2), b = p.clone().addScaledVector(C.dir, 10);
    streak(S, a, b, { pal, r: 1, life: 0.5, len: 1, glow: 1.2 });
    for (let i = 0; i < 3; i++) streak(S, a, b, { pal: i ? pal : PAL.gold, r: 0.25, life: 0.6, len: 0.9, hel: [1.6, 0.6, 2, i * 2.1] });
    for (let i = 0; i < 4; i++) S.after(i * 0.05, () => ring(S, p.clone().addScaledVector(C.dir, i * 1.5), 2.5 - i * 0.3, { pal, face: C.dir, life: 0.4 }));
  }
  await mv; await C.wait(sg ? 0.5 : 0.18);
  await retreat(C, 0.36, 0.8);
}
