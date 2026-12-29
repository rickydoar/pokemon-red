import { V, TAU, cnt, seg, ease, lerp, rand, SH, PAL } from '../../stage.js';
import { snd, faceCam, ring, groundRing, flare, sparks, glints, gather, streak, pillar, chevrons } from '../../kit.js';
import { vortex } from '../../water.js';
import { ICON } from './mats.js';
import { P, shell, icon, view, lift, scaleOf, fit, heroShot, squash, spring, sticker, crater, lines, bolt, pool, debris, dustWave, shockSkirt, aura, surgeOn } from './kit.js';

// ---------- Harden: armor tiles lock into a shell and take a polish ----------
export async function harden(C) {
  const S = C.S, A = C.A, sg = C.surge, pal = sg ? P.steelG : P.steel, K = scaleOf(A) * (sg ? 1.3 : 1);
  const H = Math.max(A.h * 1.12 + 0.2, Math.min(A.r, 2.8) + 0.3), R = Math.max(Math.min(A.r, 2.8) + 0.5, H * 0.75);
  const top = H * (sg ? 1.3 : 1) + 0.6 * K;
  const rim = R * (sg ? 1.6 : 1.35), pts = [C.home.clone().setY(top + 0.6 * K)];
  for (let i = 0; i < 8; i++) pts.push(C.home.clone().add(V(Math.cos(i * 0.785) * rim, 0, Math.sin(i * 0.785) * rim)));
  fit(C, pts, { ang: 130, fov: 40, h: 0.4, push: 0.05, fill: 0.9 });
  surgeOn(C, pal);
  C.play('charge', 0.6); snd('buff');
  const lock = 0.5, life = sg ? 1.9 : 1.5, c0 = C.home.x * 0.3 + C.home.z * 0.3;
  const layer = (m, delay, op) => shell(S, { pal, life, glow: 0.9, op, aspect: H / R, fn: (f) => {
    const t = f.t - delay, pop = f.t > lock ? 0.05 * spring(f.t - lock, 35, 9) : 0;
    f.mesh.position.copy(C.home); f.mesh.scale.set(R * m * (1 + pop), H * m * (1 + pop), R * m * (1 + pop)); f.mesh.rotation.y = f.t * 0.4 * m;
    f.k = seg(t, 0, lock - delay); f.ero = seg(f.t, life - 0.4, life);
    f.flash = f.t > lock ? 0.7 * (1 - seg(f.t, lock, lock + 0.18)) : 0;
    const sh = seg(f.t, lock + 0.12, lock + 0.62);
    f.sheen = sh > 0 && sh < 1 ? lerp(c0 - R * 0.5, c0 + H * 0.8 + R * 0.5, sh) : -99;
  } });
  layer(1, 0, 1); if (sg) layer(1.3, 0.12, 0.6);
  gather(S, C.mid(), 20, R * 2.5, { pal, over: 0.2, life: 0.25 });
  for (let t = 0; t < 3; t++) S.after(0.12 + t * 0.12, () => { snd('weak'); groundRing(S, C.home, R * (1.3 + t * 0.3), { pal, life: 0.35, w: 0.15 }); });
  await C.tw(lock, (k) => { if (!C.acted) squash(A, 0.1 * k); C.lunge(-0.4 * k); }, ease.out);
  C.hit(); snd('coin'); S.shake(0.25);
  const c = C.mid(), [q] = lift(S, c, R);
  flare(S, q.clone().addScaledVector(view(S).r, R * 0.6).add(V(0, H * 0.3, 0)), 0.6 * K, { pal, life: 0.35, sx: 1.4, glow: 0.9 });
  ring(S, c, R * 2, { pal, face: 'cam', life: 0.35, w: 0.15 });
  sparks(S, c, 18, 10 * K, { pal: PAL.gold, s: 0.04 });
  const at = C.home.clone().setY(top);
  sticker(S, ICON.shield, () => at, 0.55 * K, { pal, life: life - lock, pulse: 0.03, glow: 0.7 });
  chevrons(S, { home: A.home, h: A.h, r: R * (sg ? 1.35 : 1) + 0.1 }, true, [0x3a6a9a, 0x70b8e8, 0xc0e8ff, 0xffffff], 5);
  glints(S, c, 14, R * 1.2, { pal, over: 0.7, s: 0.3 });
  if (sg) { pillar(S, C.home, R, 10, { pal, life: 1.1 }); S.post({ flash: 0.2, col: pal[2], shock: 0.6, at: c }); shockSkirt(S, C.home, 7, 1.2, pal, 0.6); S.setDim(0, 2); }
  await C.tw(life - lock - 0.25, (k, t) => { A.c.flash(pal[2], 0.35 * (1 - seg(t, 0, 0.3)) + 0.12 * Math.sin(t * Math.PI)); if (!C.acted) squash(A, 0.1 + 0.05 * spring(t, 40, 10)); }, ease.lin);
  A.c.flash();
  await C.tw(0.2, (k) => { if (!C.acted) squash(A, 0.1 * (1 - k)); C.lunge(-0.4 * (1 - k)); });
}

// ---------- Focus Energy: draw everything inward, then ignite ----------
export async function focusenergy(C) {
  const S = C.S, A = C.A, sg = C.surge, pal = sg ? P.kiG : P.ki, K = scaleOf(A) * (sg ? 1.4 : 1);
  heroShot(C, { room: 3.1, min: 1.7, up: 0.5, ang: 140, h: -0.3, push: 0.08 });
  surgeOn(C, pal); S.setDim(sg ? 0.75 : 0.55); S.setVig(0.55);
  const R = Math.min(A.r, 2.6) + 0.3, c = C.mid(), ch = sg ? 0.8 : 0.6;
  C.play('charge', ch + 0.2); snd('surge');
  lines(S, c, 6 * K, { pal, life: ch + 0.05, hold: true, inner: 0.3, n: 56, a: 0.6 });
  gather(S, c, 50, 3.2 * K, { pal, over: ch * 0.6, s: 0.05 });
  // reticle closing in
  icon(S, ICON.reticle, { pal, life: ch + 0.15, glow: 1, order: 24, fn: (f) => {
    const k = ease.io(seg(f.t, 0, ch)), o = seg(f.t, ch, ch + 0.15);
    f.mesh.position.copy(c); faceCam(S, f.mesh); f.mesh.scale.setScalar(Math.max(R, A.h * 0.6) * (lerp(2.4, 1.15, k) + o * 1.5));
    f.u.uExt.value.x = (1 - k) * 3; f.op = Math.min(1, f.t * 6) * (1 - o);
  } });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU, from = C.home.clone().add(V(Math.cos(a) * 3.5 * K, 0.1, Math.sin(a) * 3.5 * K));
    streak(S, from, c, { c1: from.clone().lerp(c, 0.5).add(V(-Math.sin(a) * 1.5, 1, Math.cos(a) * 1.5)), pal, r: 0.1 * K, life: ch, delay: i * 0.04, len: 0.6, ease: ease.in });
  }
  await C.tw(ch, (k, t) => { C.o.position.copy(C.home); C.o.position.x += Math.sin(t * 80) * 0.03 * k; if (!C.acted) squash(A, 0.12 * k); A.c.flash(pal[1], k * 0.2); S.shake(0.05 + k * 0.12); }, ease.lin);
  // release
  C.o.position.copy(C.home);
  C.hit(); snd('buff'); snd('fire');
  const hold = sg ? 1.3 : 1.0;
  flare(S, C.mouth().add(V(0, A.h * 0.1, 0)), 0.7 * K, { pal: PAL.gold, life: 0.35, sx: 2.4, glow: 1 });
  S.post({ flash: 0.15, col: pal[2], blur: 0.4, shock: 0.6, at: c }); S.shake(0.5);
  aura(S, () => C.home, A, pal, hold + 0.2, sg ? 1.5 : 1.15, { glow: 0.8 });
  vortex(S, C.home, R + 0.5 * K, A.h + 0.8 * K, hold * 0.8, { energy: true, pal: PAL.gold, n: 2, w: 0.09 * K, spin: 10, turns: 0.8, r1: R * 1.1, glow: 0.9 });
  pool(S, C.home, R * 3, { pal, dark: 0, life: hold + 0.2, glow: 0.7, core: 0, fn: (f, k) => { f.op = Math.sin(Math.PI * Math.min(1, k * 1.2 + 0.2)); } });
  groundRing(S, C.home, 4.5 * K, { pal, life: 0.5 }); shockSkirt(S, C.home, 3.5 * K, 0.8 * K, pal, 0.45);
  dustWave(S, C.home, R, { n: 8, s: 0.35 * K, sp: 7, a: 0.4, l: 0.6 });
  S.grassWave(C.home, 8, 0.8);
  S.emit(hold * 0.8, 50, () => { const a = rand(0, TAU), r = R * rand(0.7, 1.2); S.P.add(SH.spark, V(C.home.x + Math.cos(a) * r, rand(0, A.h * 0.6), C.home.z + Math.sin(a) * r), V(0, rand(5, 9), 0), { c: pal[2], c2: pal[1], s: 0.045, life: 0.4, str: 0.05, I: 2 }); });
  // pebbles float up in the pressure
  for (let i = 0, N = cnt(14); i < N; i++) { const a = rand(0, TAU), r = R + rand(0.3, 1.5); S.P.add(SH.shard, V(C.home.x + Math.cos(a) * r, 0.1, C.home.z + Math.sin(a) * r), V(0, rand(1, 2.5), 0), { c: 0x8a7a80, s: rand(0.06, 0.12), s1: 0.05, life: hold, spin: 3, I: 0, wob: 3 }); }
  const v = view(S);
  for (let i = 0; i < (sg ? 8 : 4); i++) S.after(0.12 + i * 0.14, () => { const sd = i % 2 ? 1 : -1; bolt(S, c.clone().addScaledVector(v.r, sd * (R + 0.35 * K)).add(V(0, rand(-0.2, 0.6) * A.h, 0)), 0.6 * K, { pal, life: 0.18, roll: sd * rand(0.6, 1.3) }); });
  chevrons(S, { home: A.home, h: A.h, r: R * 1.6 + 0.5 }, true, PAL.gold, 3);
  if (sg) { pillar(S, C.home, R * 1.2, 12, { pal, life: 0.7, glow: 1 }); crater(S, C.home, R * 3, { pal, heat: 1.3, cool: 1.4 }); debris(S, C.home.clone().setY(0.2), 10, { r: R + 0.6, sp: 6, up: 8, s: 0.16 }); }
  await C.tw(hold * 0.75, (k, t) => { if (!C.acted) squash(A, -0.08 * spring(t, 20, 5)); A.c.flash(pal[1], 0.4 * (1 - seg(t, 0, 0.25)) + 0.15 * (1 - t) * (0.7 + 0.3 * Math.sin(t * 40))); S.light(c, pal[1], 100); S.shake(0.08); }, ease.lin);
  A.c.flash(); C.o.scale.setScalar(A.s); S.setDim(0, 4);
  await C.wait(0.15);
}
