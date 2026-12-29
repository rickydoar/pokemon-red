import * as THREE from 'three';
import { V, UP, TAU, cnt, seg, rdir, ease, clamp, lerp, rand, SH, PAL } from '../../stage.js';
import { snd, faceCam, ring, groundRing, flare, glowAt, sparks, glints, dust, gather, streak, pillar, chevrons } from '../../kit.js';
import { vortex } from '../../water.js';
import { ICON } from './mats.js';
import { G } from './geo.js';
import { P, prop, icon, view, lift, scaleOf, heroShot, squash, spring, sticker, lines, bolt, pool, debris, dustWave, shockSkirt, aura, surgeOn } from './kit.js';

const _m = new THREE.Matrix4(), _p = V(), _q = new THREE.Quaternion(), _s = V(), _o = new THREE.Object3D();

// ---------- Harden: armor scales lock into a shell and take a polish ----------
export async function harden(C) {
  const S = C.S, A = C.A, sg = C.surge, pal = sg ? P.steelG : P.steel, K = scaleOf(A) * (sg ? 1.3 : 1);
  surgeOn(C, pal);
  heroShot(C, { room: sg ? 3 : 2.5, up: 0.2, ang: 130, h: 1 });
  C.play('guard', 1.5); snd('buff');
  const R = Math.min(A.r, 2.8) * 1.05 + 0.35, H = Math.max(A.h, 1) + 0.35;
  const toCam = Math.atan2(S.cam.position.z - C.home.z, S.cam.position.x - C.home.x);
  // Tiers of overlapping scales. The front is left open so the fighter stays visible.
  const cells = [], tiers = 3, ps = clamp(H / 3.1, 0.4, 1.3);
  for (let t = 0; t < tiers; t++) {
    const el = 0.15 + t * 0.42, n = Math.max(5, Math.round((TAU * R * Math.cos(el)) / (ps * 0.95)));
    for (let i = 0; i < n; i++) {
      const a = toCam + ((i + (t % 2) * 0.5) / n) * TAU, off = Math.abs(Math.atan2(Math.sin(a - toCam), Math.cos(a - toCam)));
      if (off < (sg ? 0.55 : 0.75) && t < 2) continue;
      if (t === 2 && off < 0.5 && !sg) continue;
      const nrm = V(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el));
      const at = V(C.home.x + Math.cos(a) * Math.cos(el) * R, 0.25 * ps + Math.sin(el) * H + ps * 0.3, C.home.z + Math.sin(a) * Math.cos(el) * R);
      _o.position.copy(at); _o.up.copy(UP); _o.lookAt(at.clone().add(nrm));
      cells.push({ at, nrm, q: _o.quaternion.clone(), d: t * 0.1 + (1 - off / Math.PI) * 0.12, out: rand(0.6, 1.2) });
    }
  }
  const lock = 0.5, life = sg ? 1.9 : 1.5;
  prop(S, G.plate(), { n: cells.length, pal, style: 'metal', glow: 0.8, life, order: 14, ink: 0.012, fn: (f, k) => {
    const out = seg(f.t, life - 0.4, life);
    cells.forEach((c, i) => {
      const u = seg(f.t, c.d, c.d + 0.22), e = ease.out(u);
      _p.copy(c.at).addScaledVector(c.nrm, (1 - e) * 2.2 * K + ease.out(out) * 0.8 * c.out * K);
      _p.addScaledVector(c.nrm, f.t > lock ? 0.06 * spring(f.t - lock, 40, 10) : 0);
      _q.copy(c.q); if (u < 1) _q.multiply(_spin.setFromAxisAngle(UP, (1 - e) * 3));
      f.mesh.setMatrixAt(i, _m.compose(_p, _q, _s.setScalar(Math.max(0.001, ps * 1.15 * Math.min(1, u * 3) * (1 - ease.in(out))))));
    });
    f.mesh.instanceMatrix.needsUpdate = true;
    f.flash = f.t > lock ? 0.7 * (1 - seg(f.t, lock, lock + 0.15)) : 0;
    const sh = seg(f.t, lock + 0.1, lock + 0.6), c0 = C.home.y * 0.8 + C.home.x * 0.3 + C.home.z * 0.3;
    f.sheen = sh > 0 && sh < 1 ? lerp(c0 - R * 0.5, c0 + H + R * 0.5, sh) : -99;
  } });
  for (let t = 0; t < tiers; t++) S.after(0.2 + t * 0.1, () => { snd('weak'); groundRing(S, C.home, R * (1.4 + t * 0.3), { pal, life: 0.35, w: 0.15 }); });
  await C.tw(lock, (k) => { if (!C.acted) squash(A, 0.1 * k); C.lunge(-0.4 * k); }, ease.out);
  C.hit(); snd('coin'); S.shake(0.25);
  const c = C.mid(), [q] = lift(S, c, R);
  flare(S, q.clone().addScaledVector(view(S).r, R * 0.4).add(V(0, H * 0.25, 0)), 1.5 * K, { pal, life: 0.45, sx: 1.5 });
  ring(S, c, R * 2, { pal, face: 'cam', life: 0.35, w: 0.15 });
  sparks(S, c, 18, 10 * K, { pal: PAL.gold, s: 0.04 });
  sticker(S, ICON.shield, () => C.home.clone().setY(H + 0.75 * K), 0.5 * K, { pal, life: life - lock, pulse: 0.03, glow: 0.7 });
  chevrons(S, A, true, [0x3a6a9a, 0x70b8e8, 0xc0e8ff, 0xffffff], 5);
  glints(S, c, 14, R * 1.2, { pal, over: 0.7, s: 0.3 });
  if (sg) { pillar(S, C.home, R, 10, { pal, life: 1.1 }); S.post({ flash: 0.2, col: pal[2], shock: 0.6, at: c }); shockSkirt(S, C.home, 7, 1.2, pal, 0.6); S.setDim(0, 2); }
  await C.tw(life - lock - 0.25, (k, t) => { A.c.flash(pal[2], 0.5 * (1 - seg(t, 0, 0.3)) + 0.12 * Math.sin(t * Math.PI)); if (!C.acted) squash(A, 0.1 + 0.05 * spring(t, 40, 10)); }, ease.lin);
  A.c.flash();
  await C.tw(0.2, (k) => { if (!C.acted) squash(A, 0.1 * (1 - k)); C.lunge(-0.4 * (1 - k)); });
}
const _spin = new THREE.Quaternion();

// ---------- Focus Energy: draw everything inward, then ignite ----------
export async function focusenergy(C) {
  const S = C.S, A = C.A, sg = C.surge, pal = sg ? P.kiG : P.ki, K = scaleOf(A) * (sg ? 1.4 : 1);
  surgeOn(C, pal); S.setDim(sg ? 0.75 : 0.55); S.setVig(0.55);
  heroShot(C, { room: sg ? 3.2 : 2.6, up: 0.25, ang: 140, h: -0.5, push: 0.12 });
  const R = Math.min(A.r, 2.6) + 0.3, c = C.mid(), ch = sg ? 0.8 : 0.6;
  C.play('charge', ch + 0.2); snd('surge');
  lines(S, c, 5 * K, { pal, life: ch + 0.05, hold: true, inner: 0.3, n: 50, a: 0.7 });
  gather(S, c, 50, 3.2 * K, { pal, over: ch * 0.6, s: 0.05 });
  // reticle closing in
  icon(S, ICON.reticle, { pal, life: ch + 0.25, glow: 1, order: 24, fn: (f) => {
    const k = ease.io(seg(f.t, 0, ch)), o = seg(f.t, ch, ch + 0.25);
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
  flare(S, C.mouth().add(V(0, A.h * 0.08, 0)), 1.3 * K, { pal: PAL.gold, life: 0.4, sx: 2.4 });
  S.post({ flash: 0.15, col: pal[2], blur: 0.4, shock: 0.6, at: c }); S.shake(0.5);
  aura(S, () => C.home, A, pal, hold + 0.2, sg ? 1.5 : 1.15, { glow: 0.9 });
  aura(S, () => C.home, A, [pal[1], pal[2], pal[3], 0xffffff], hold, 0.85 * (sg ? 1.4 : 1), { glow: 0.8, a: 0.7 }).mesh.renderOrder = 9;
  vortex(S, C.home, R + 0.2, A.h + 1.2 * K, hold, { energy: true, pal, n: 3, w: 0.16 * K, spin: 10, turns: 1, r1: R * 0.7, glow: 0.9 });
  pool(S, C.home, R * 3, { pal, dark: 0, life: hold + 0.2, glow: 0.7, core: 0, fn: (f, k) => { f.op = Math.sin(Math.PI * Math.min(1, k * 1.2 + 0.2)) ; } });
  groundRing(S, C.home, 4.5 * K, { pal, life: 0.5 }); shockSkirt(S, C.home, 3.5 * K, 0.8 * K, pal, 0.45);
  dustWave(S, C.home, R, { n: 12, s: 0.5 * K, sp: 6 });
  S.grassWave(C.home, 8, 0.8);
  S.emit(hold * 0.8, 50, () => { const a = rand(0, TAU), r = R * rand(0.7, 1.2); S.P.add(SH.spark, V(C.home.x + Math.cos(a) * r, rand(0, A.h * 0.6), C.home.z + Math.sin(a) * r), V(0, rand(5, 9), 0), { c: pal[2], c2: pal[1], s: 0.045, life: 0.4, str: 0.05, I: 2 }); });
  // pebbles float up in the pressure
  for (let i = 0, N = cnt(14); i < N; i++) { const a = rand(0, TAU), r = R + rand(0.3, 1.5); S.P.add(SH.shard, V(C.home.x + Math.cos(a) * r, 0.1, C.home.z + Math.sin(a) * r), V(0, rand(1, 2.5), 0), { c: 0x8a7a80, s: rand(0.06, 0.12), s1: 0.05, life: hold, spin: 3, I: 0, wob: 3 }); }
  for (let i = 0; i < (sg ? 8 : 4); i++) S.after(0.1 + i * 0.14, () => bolt(S, c.clone().add(rdir(R)), 0.7 * K, { pal, life: 0.18 }));
  chevrons(S, A, true, pal, 6);
  if (sg) { pillar(S, C.home, R * 1.3, 12, { pal, life: 1.2, glow: 1.2 }); debris(S, C.home.clone().setY(0.2), 12, { r: R, up: 9, s: 0.2 }); }
  await C.tw(hold * 0.75, (k, t) => { if (!C.acted) squash(A, -0.08 * spring(t, 20, 5)); A.c.flash(pal[1], 0.6 * (1 - seg(t, 0, 0.25)) + 0.15 * (1 - t) * (0.7 + 0.3 * Math.sin(t * 40))); S.light(c, pal[1], 100); S.shake(0.08); }, ease.lin);
  A.c.flash(); C.o.scale.setScalar(A.s); S.setDim(0, 4);
  await C.wait(0.15);
}
