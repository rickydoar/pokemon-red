import * as THREE from 'three';
import { G as BG } from '../../brawl/geo.js';
import { ICON } from '../../brawl/mats.js';
import { icon } from '../../brawl/kit.js';
import { solid as rock, setGlow } from '../../earth/core.js';
import { furrow } from '../../earth/cards.js';
import { shatter, debris as rubble, puff, slam, spireRing } from '../../earth/common.js';
import { V, UP, TAU, PI, seg, rdir, ease, clamp, lerp, PAL, snd, faceCam, ring, groundRing, flare, sparks, dust, gather, fissure, squash, spring, burst, lines, thrust,
  bolt, crater, debris, heave, dustWave, shockSkirt, spikes, aura, surgeHit, orient, prop, side, topOf, baseOf, bodyH, sizeOf, reachOf, hullOf, flash, expr, dizzy, R,
  bez, line, glintLine, crackGlass, shards, shoot, GEO, CARD, acc2, accel, pop, mk, over, ghosts, plane, aimX, size, camA, cam2, camD, spot, lift, pose, midOf, trails,
  dash, home, knock, hold, onEnd, charge, hitFx, land, cut, cross, rush, clang, emblem, trail, coil, chips, lance, hull } from './common.js';

const RUSH = [0xa8200c, 0xff6a1a, 0xffc050, 0xfff6e0];
const RUSH_G = [0x9a0a2a, 0xff2a3a, 0xffa040, 0xfff0d0];
const MIGHT = [0x8a4a10, 0xe89a2a, 0xffd890, 0xffffff];
const MIGHT_G = [0xb03a08, 0xff7a1a, 0xffd050, 0xffffff];
const FLEX = [0x7a1a10, 0xf07a3a, 0xffc890, 0xffffff];
const KICK = [0xb02a10, 0xff7a1a, 0xffd060, 0xffffff];
const BOOT = [0x8a1a10, 0xf04a14, 0xffa040, 0xfff0d0];
const KICK_G = [0xa01030, 0xff3a3a, 0xffb040, 0xfff8e0];
const CHOP = [0xa01a28, 0xff4a3a, 0xffb080, 0xffffff];
const CHOP_G = [0xb05a08, 0xffa81a, 0xffe880, 0xffffff];
const IRON = [0x2c3a58, 0x8498b8, 0xd4e2f4, 0xffffff];
const IRON_FX = [0x3a5a9a, 0x80b0f0, 0xd0e8ff, 0xffffff];
const IRON_G = [0x6a4410, 0xd8a040, 0xfff0b0, 0xffffff];

// Bow wave riding ahead of a charging attacker.
function bow(C, pal, R0, st) {
  const S = C.S;
  const f = icon(S, ICON.bow, { pal, life: 8, glow: 1, order: 14, op: 0.9, fn: (f) => {
    const s = Math.max(0.01, R0 * 1.4 * st.g);
    f.mesh.visible = st.g > 0.02;
    f.mesh.position.copy(C.mid()).addScaledVector(C.dir, Math.min(reachOf(C.A, C.dir), 2.4) + R0 * 0.5);
    faceCam(S, f.mesh, side(C) > 0 ? 0 : PI); f.mesh.translateX(-s * 0.75); f.mesh.scale.set(s * 1.3, s, 1);
  } });
  f.held = true; hold(C, f);
  f.done = () => { f.held = false; const s0 = f.mesh.scale.clone(); f.release(0.25, (f, k) => { f.mesh.scale.set(s0.x * (1 - k * 0.4), s0.y * (1 + k), 1); f.ero = k; }); };
  return f;
}
const bodyR = (s) => clamp(Math.max(bodyH(s) * 0.5, Math.min(s.r, 1.8) * 0.9), 0.7, 1.9);

// ---------- Take Down: a reckless full-tilt charge that hurts both sides ----------
export async function takedown(C) {
  const S = C.S, A = C.A, D = C.D, sg = C.sg, pal = sg ? RUSH_G : RUSH, ka = C.ka, K = Math.max(C.kd, ka * 0.9) * (sg ? 1.6 : 1.15);
  camA(C, { yaw: PI - 1.25, pad: 0.8, top: 0.6 });
  charge(C, pal, 0.25); expr(C, A, 'determined');
  const w = sg ? 0.5 : 0.38, back = C.at(-1.2);
  C.play('charge', w);
  aura(S, () => C.o.position, A, pal, w + 0.4, sg ? 1.4 : 1.0, { a: 0.8, front: false });
  for (let i = 0; i < 3; i++) S.after(i * w * 0.3, () => { dust(S, C.o.position, 6, { r: 0.4, sp: 5, dir: C.back3, s: 0.5 * ka }); snd('weak'); });
  gather(S, () => C.mid(), 20, 2.2 * ka, { pal, over: w * 0.5 });
  await C.tw(w, (k, t) => { const q = C.home.clone().lerp(back, k); q.y = Math.abs(Math.sin(t * PI * 3)) * 0.12; pose(C, q, 0.35 * k); flash(A, pal[1], 0.25 * k); S.shake(0.1); }, ease.out);

  const to = spot(C, -0.2, 0.3).setY(lift(C, 0.8)), fly = sg ? 0.3 : 0.26;
  cam2(C, { yaw: 1.2, back: 1.2, push: 0.08, k: 5, fill: 1.02, top: sg ? 2 : 0.3 });
  rush(C, pal, fly + 0.15, { a: 0.6 });
  snd('whoosh'); snd('fire'); C.play('attack', 0.6); A.c.move = 1;
  const st = { g: 0 }, R0 = bodyR(A) * (sg ? 1.4 : 1), bw = bow(C, pal, R0, st);
  const a0 = midOf(A, back), b0 = midOf(A, to);
  trails(C, a0, b0, pal, fly, { n: 6, e: accel });
  trail(S, line(a0, b0), fly, { st: R.beam, pal, w: R0 * 0.8, len: 0.7, e: accel, n: 8, op: 0.8 });
  coil(S, () => C.mid().addScaledVector(C.dir, -3 * ka), () => C.mid().addScaledVector(C.dir, C.ra), R0 * 0.6, R0 * 1.1, fly + 0.1, { pal, n: sg ? 4 : 2, w: 0.14 * ka, turns: 1.5 });
  if (baseOf(A) < 0.3) furrow(S, back, to, 0.6 * ka, { grow: fly, pal, glow: 1, life: 2.5 });
  S.emit(fly, 50, () => dust(S, C.o.position.clone().setY(0), 1.5, { r: 0.4, s: 0.55 * ka, sp: 2.5 }));
  for (let i = 0; i < 3; i++) S.after((i / 3) * fly, () => ring(S, C.mid(), R0 * 2.2, { pal, face: C.dir, life: 0.3, w: 0.2 }));
  await C.tw(fly, (k) => { st.g = Math.min(1, k * 4); pose(C, back.clone().lerp(to, k), 0.5); }, accel);
  A.c.move = 0; flash(A); bw.done();

  camD(C, { r: 2.2 * K, with: to, yaw: 1.25 });
  const p = C.front(0.3).setY(Math.min(D.cy + 0.2, to.y + A.cy + 0.4 * ka)), F = plane(C, p);
  const ok = land(C);
  hitFx(C, p, 1.25 * K, pal, { post: 1.6, n: 14, dir: C.dir });
  thrust(S, p, 3 * K, F.ang(0), { pal, n: 9, spread: 0.55, life: 0.42 });
  for (let i = 0; i < 3; i++) S.after(0.03 + i * 0.05, () => ring(S, p.clone().addScaledVector(C.dir, (0.6 + i) * K), (1.6 + i * 0.6) * K, { pal, face: C.dir, life: 0.3, w: 0.28, depthTest: false, order: 25 }));
  crater(S, C.dh, 2.4 * K, { pal, heat: 1 });
  debris(S, C.dh.clone().setY(0.3), 14, { dir: C.dir, sp: 6, up: 7, s: 0.16 * Math.sqrt(K) });
  dust(S, C.dh, 12, { dir: C.dir, sp: 7, s: 0.6 * Math.min(K, 1.6) });
  S.shake(1);
  surgeHit(C, pal, p, { crater: false });
  if (sg) {
    lance(S, p, p.clone().addScaledVector(C.dir, 14), 1, 3.2, pal, { life: 0.7 });
    S.tube('fire', { a: p, b: p.clone().addScaledVector(C.dir, 12), pal, life: 0.6, r0: 1, r1: 2.6, cap: 0.2, flow: [2, 0.2, 0.3, -3], mask: [0, 0.2, 0.5, 0], ext: [0.1, 0.3, 0, 0], wob: [0.3, 2, 14, 0.8], fn: (f, k) => { f.win(seg(k, 0.3, 1), ease.out(seg(k, 0, 0.25))); f.ero = seg(k, 0.3, 1); } });
    shockSkirt(S, C.dh, 8, 1.6, pal, 0.6);
  }
  S.setDim(0, 3);
  const drive = to.clone().addScaledVector(C.dir, 0.5);
  await C.tw(0.12, (k) => pose(C, to.clone().lerp(drive, k), 0.5), ease.out);
  // recoil
  const me = C.mid(), rb = to.clone().addScaledVector(C.dir, -1.8).setY(0);
  if (ok) {
    burst(S, me, 1.0 * ka, { pal: PAL.red, life: 0.25, n: 9 }); sparks(S, me, 16, 11, { pal: PAL.red });
    for (let i = 0; i < 3; i++) S.after(i * 0.08, () => bolt(S, C.mid().add(rdir(0.4 * ka)), 0.9 * ka, { pal: PAL.red, life: 0.25 }));
    C.play('hit', 0.5, A, { power: 0.7 });
  }
  await C.tw(sg ? 0.5 : 0.36, (k, t) => {
    const q = drive.clone().lerp(rb, k); q.y += Math.sin(t * PI) * 0.8 * ka; pose(C, q, lerp(0.5, -0.5, seg(t, 0, 0.4)) * (1 - seg(t, 0.7, 1) * 0.7));
    if (ok) flash(A, 0xff3020, (1 - t) * 0.4);
    if (C.landed && sg) D.c.obj.position.y = Math.sin(t * PI) * 1.5;
  }, ease.out);
  D.c.obj.position.y = 0; flash(A); dust(S, rb, 6, { s: 0.5 });
  await home(C, 0.34, 0.3);
}

// ---------- Strength: flex, tear up a boulder and drive it through the target ----------
export async function strength(C) {
  const S = C.S, A = C.A, D = C.D, sg = C.sg, pal = sg ? MIGHT_G : MIGHT, ka = C.ka, K = C.kd * (sg ? 1.5 : 1.1);
  const r = clamp(0.55 + 0.45 * Math.sqrt(ka * C.kd), 0.9, 1.5) * (sg ? 1.6 : 1);
  setGlow('rock0', pal[1]);
  const f0 = Math.min(reachOf(A, C.dir), 2.4) + r * 0.9 + 0.3, base = C.at(f0, -0.2);
  const fs = 1.0 * ka * (sg ? 1.25 : 1);
  shoot(C, [...hullOf(A, 0.6, 0, C.at(-0.5)), C.home.clone().setY(topOf(A) + 0.85 * ka + fs), ...hull(base, r * 1.1, 0, r * 2.1)], { yaw: 1.75, pitch: 0.08, fov: 42, orbit: -0.06, push: 0.03, k: 3, fill: 0.95 });
  charge(C, pal, 0.2); expr(C, A, 'determined');
  const F0 = plane(C, C.mid());
  const w = sg ? 0.6 : 0.48;
  emblem(S, CARD.flex, () => F0.at(0.2 * ka, topOf(A) - A.cy + 0.85 * ka), fs, { pal: FLEX, life: w + 0.1, flip: F0.sd < 0, fn: (f) => { f.A.y = Math.abs(Math.sin(f.t * 9)); } });
  aura(S, () => C.o.position, A, pal, w + 0.5, 0.9, { a: 0.6, front: false });
  snd('rock'); snd('buff'); C.play('charge', w);
  // the boulder heaves out of the ground
  const bp = base.clone().setY(-r), ax = V().crossVectors(UP, C.dir).normalize(), dq = new THREE.Quaternion();
  const st = { y: -r, spin: 0, shake: 1 };
  const B = rock(S, 'rock2', { pos: bp, s: r, life: 8, glow: sg ? 1 : 0.3, fn: (it, k, dt) => {
    it.pos.set(bp.x + Math.sin(it.t * 70) * 0.04 * st.shake, st.y, bp.z); it.quat.premultiply(dq.setFromAxisAngle(ax, st.spin * dt));
  } });
  onEnd(C, () => B.kill());
  slam(S, base, 0.9 * r, { pal });
  await C.tw(w, (k, t) => { st.y = lerp(-r, r * 0.85, ease.back(seg(t, 0, 0.6))); pose(C, C.at(-0.5 * k), -0.2 * k); if (!A.c.hd) squash(A, 0.1 * k); S.shake(0.15); }, ease.out);
  C.o.scale.setScalar(A.s); st.shake = 0;

  // shove
  const endF = C.dist - Math.min(reachOf(D, C.back3), 2.4) * 0.6 - r * 0.6, end = C.at(endF, -0.2), fly = 0.3;
  const me0 = C.at(-0.5), me1 = C.at(Math.max(0.5, endF - r - Math.min(reachOf(A, C.dir), 2.4) - 0.5 * ka));
  cam2(C, { yaw: 1.25, push: 0.06, k: 5, fill: 1.02, top: sg ? 2.5 : 0.5 });
  snd('whoosh'); C.play('attack', 0.6);
  const ps = r * 1.25;
  const palm = mk(C, GEO.palm(), { pal, acc: 0xfff4e0, glow: 1, order: 20, over: 1.5, fn: (f) => {
    f.mesh.position.copy(bp).addScaledVector(C.dir, -r * 1.15).setY(st.y);
    // turn the palm a little toward the camera so the fingers read
    aimX(f.mesh, C.dir.clone().add(V(1.8, 0, 0)).normalize()); size(f.mesh, ps * pop(f.t / 0.1));
  } });
  furrow(S, base, end, r * 0.9, { grow: fly, pal, glow: sg ? 1.2 : 0.5, life: 2.8 });
  trails(C, base.clone().setY(r), end.clone().setY(r), pal, fly, { n: 6, e: accel });
  S.emit(fly, 50, () => puff(S, bp.clone().setY(0), 2, { r: r * 0.6, s: 0.6 * r, sp: 3 }));
  S.emit(fly, 20, () => rubble(S, bp.clone().setY(0.3), 2, 4, { s: 0.12 * r, up: 5 }));
  st.spin = 14;
  await C.tw(fly, (k) => { bp.lerpVectors(base, end, k); pose(C, me0.clone().lerp(me1, k), 0.4); }, accel);

  camD(C, { r: Math.max(2.4 * K, r * 2.4), with: me1, yaw: 1.2 });
  B.kill();
  palm.held = false; palm.release(0.25, (f, k) => { f.flash = 0.5 * (1 - seg(f.t, 0, 0.1)); f.fade(k, 0.1); });
  const p = C.front(0.4), F = plane(C, p);
  land(C); snd('rock');
  shatter(S, bp.clone().setY(st.y), r, { pal, dir: C.dir, glow: sg ? 0.7 : 0 });
  rubble(S, p, 8, 8, { kind: 'rock', s: r * 0.22, dir: C.dir, up: 6 });
  hitFx(C, p, 1.2 * K, pal, { post: 1.6, n: 12 });
  thrust(S, p, 3 * K, F.ang(0), { pal, n: 8, spread: 0.6, life: 0.4 });
  slam(S, C.dh, 1.0 * K, { pal, glow: sg ? 1.4 : 0.5 });
  shockSkirt(S, C.dh, 3.5 * K, 0.9 * K, pal, 0.45);
  S.shake(1.1);
  surgeHit(C, pal, p, { crater: false, beam: true });
  if (sg) { spireRing(S, C.dh, C.rd + 1.6, 9, { s: 1, glow: 1, hold: 0.5 }); heave(S, C.dh, C.rd + 1, { n: 12, s: 0.8 }); }
  S.setDim(0, 3);
  await C.tw(sg ? 0.6 : 0.4, (k, t) => { pose(C, me1.clone().addScaledVector(C.dir, -0.4 * k), 0.4 * (1 - k)); if (C.landed) D.c.obj.position.y = Math.sin(t * PI) * (sg ? 2 : 0.6); }, ease.lin);
  D.c.obj.position.y = 0;
  await home(C, 0.34, 0.4);
}

// ---------- High Jump Kick: soar, hang, and come down boot first ----------
export async function highjumpkick(C) {
  const S = C.S, A = C.A, D = C.D, sg = C.sg, pal = sg ? KICK_G : KICK, ka = C.ka, K = C.kd * (sg ? 1.5 : 1.15);
  charge(C, pal, 0.3);
  const H = (sg ? 4.6 : 3.0) + Math.min(C.big, 3) * 0.3;
  const s = 1.5 * K;
  const apex = C.at(Math.max(1.5, C.dist - 3.2 - C.rd * 0.5), -0.4, H);
  const miss = C.missed;
  const p = miss ? C.dh.clone().addScaledVector(C.dir, -C.rd - 0.3).setY(0.3) : C.target().setY(Math.max(D.cy, 0.9));
  const dive = p.clone().sub(midOf(A, apex)).normalize();
  const stop = p.clone().addScaledVector(dive, -(1.5 * s + C.ra * 0.6)).add(V(0, -A.cy, 0)); stop.y = Math.max(0, stop.y);
  cam2(C, { yaw: 1.25, pts: hullOf(A, 0.5, 0.6, apex), push: 0, orbit: 0.05 });
  C.play('charge', 0.22); expr(C, A, 'determined');
  await C.tw(0.2, (k) => { squash(A, 0.2 * k); pose(C, C.home, 0.2 * k); }, ease.out);
  snd('jump'); snd('whoosh'); C.play('attack', 1.0);
  dustWave(S, C.home, C.ra * 0.8, { n: 10, s: 0.5 * ka, sp: 6, a: 0.55 }); groundRing(S, C.home, 3 * ka, { pal });
  crater(S, C.home, 1.6 * ka, { pal, heat: 0.6, life: 2 });
  const c0 = C.at(0.5, 0, H * 1.1), up = V(0, A.cy, 0), path = bez(C.home.clone(), c0, apex);
  trail(S, bez(C.home.clone().add(up), c0.clone().add(up), apex.clone().add(up)), 0.32, { st: R.beam, pal, w: 0.4 * ka, e: ease.out, len: 0.7 });
  trails(C, up.clone().add(C.home), apex.clone().add(up), pal, 0.32, { c: c0.clone().add(up), e: ease.out });
  const flip = sizeOf(A) < 2.6 ? TAU : 0;
  await C.tw(0.32, (k, t) => { squash(A, -0.15 * (1 - t)); pose(C, path(k, V()), flip * k - 0.3 * k); }, ease.out);
  C.o.scale.setScalar(A.s);

  // hang
  const hang = sg ? 0.32 : 0.2;
  const top = apex.clone().add(V(0, 0.15, 0)), fall = 0.18;
  camD(C, { at: p, r: 2.2 * K, with: stop, pts: [...hullOf(A, 0.8, 0.8, top), midOf(A, top).addScaledVector(dive, -1.2 * ka - 0.5)], yaw: 1.3, push: 0.03, fill: 0.93 });
  const F = plane(C, p), sd3 = dive.clone().transformDirection(S.cam.matrixWorldInverse);
  const a = Math.atan2(sd3.y, sd3.x * F.sd), d = F.dir(a);
  const x0 = -clamp((midOf(A, top).distanceTo(p) - C.ra * 0.5) / s - 1.0, 1, 5), st = { x: x0, g: 0 };
  const foot = prop(S, BG.foot(), { pal: BOOT, acc: 0xffd890, glow: 0.8, order: 26, over: over(C), fn: (f) => {
    f.mesh.position.copy(p).addScaledVector(d, (st.x - 0.35) * s); orient(S, f.mesh, a, s * st.g, { flip: F.sd < 0, yaw: -0.35 });
  } });
  foot.held = true; hold(C, foot);
  flare(S, C.mid(), 1.6 * ka, { pal, life: 0.3, sx: 1.5 });
  gather(S, C.mid(), sg ? 40 : 14, 2.5 * ka, { pal, life: hang });
  if (sg) { lines(S, C.mid(), 6, { pal, life: hang, hold: true, a: 0.5 }); ring(S, C.mid(), 4, { pal, face: 'cam' }); }
  await C.tw(hang, (k) => { st.g = pop(k); pose(C, apex.clone().add(V(0, 0.15 * k, 0)), lerp(-0.3, -0.6, k)); }, ease.out);
  st.g = 1;

  // dive
  rush(C, pal, fall + 0.2, { ang: F.ang(a), a: 0.45 });
  const from = p.clone().addScaledVector(d, -6 * s);
  S.tube('fire', { a: from, b: p, pal, life: fall + 0.3, r0: 0.15 * s, r1: 0.4 * s, cap: 0.25, mask: [0, 0.8, 0, 0], ext: [-0.1, -0.4, 0, 0], flow: [2, 0.3, 0.2, 2.5], order: 20,
    fn: (f) => { const h = foot.mesh.position; f.path(h.clone().addScaledVector(d, -4.5 * s), h.clone().addScaledVector(d, -1.3 * s)); f.ero = 0.3 + seg(f.t, fall, fall + 0.3); } });
  trails(C, midOf(A, top), midOf(A, stop), pal, fall, { n: 7, e: acc2, w: 0.1 });
  snd('whoosh');
  await C.tw(fall, (k) => { st.x = lerp(x0, 0, k); pose(C, top.clone().lerp(stop, k), -0.6); }, acc2);

  land(C);
  foot.held = false; const fn = foot.fn;
  foot.release(0.4, (f, k) => { st.x = 0.15 * ease.out(k); fn(f); f.flash = 0.5 * (1 - seg(f.t, 0, 0.12)); f.fade(k, 0.45); });
  hitFx(C, p, 1.3 * K, pal, { post: 1.7, n: 14 });
  thrust(S, p, 3 * K, F.ang(a), { pal, n: 9, spread: 0.55, life: 0.4 });
  ring(S, p, 2.6 * K, { pal, face: dive, life: 0.35, w: 0.25, depthTest: false, order: 25 });
  const g = p.clone().setY(0);
  crater(S, g, 2.8 * K, { pal, heat: 1.2 });
  heave(S, g, C.rd + 0.8, { n: sg ? 12 : 8, s: 0.55 * Math.min(K, 1.5) });
  debris(S, g.clone().setY(0.3), 14, { r: 0.8, sp: 5, up: 8, s: 0.17 * Math.sqrt(K) });
  shockSkirt(S, g, 4 * K, 1 * K, pal, 0.5);
  spikes(S, g, sg ? 12 : 6, 2 * K, { pal, r: C.rd + 0.4, w: 0.28 * K });
  dustWave(S, g, C.rd + 0.5, { n: 10, s: 0.5 * Math.min(K, 1.6), sp: 7, a: 0.5 });
  S.shake(1.1);
  surgeHit(C, pal, p, { crater: false, beam: true, dust: false });
  if (sg) for (let i = 1; i < 3; i++) S.after(i * 0.12, () => { shockSkirt(S, g, 6 + i * 2, 1.5, pal, 0.6); lance(S, g, g.clone().setY(10), 2.5, 1, pal); S.shake(0.8); });
  S.setDim(0, 3);
  const land2 = stop.clone().addScaledVector(C.dir, miss ? 0.8 : -0.8).setY(0);
  if (miss) {
    // crash landing
    await C.tw(0.15, (k) => pose(C, stop.clone().lerp(land2, k), lerp(-0.6, 1.2, k)), acc2);
    dust(S, land2, 10, { sp: 4 }); C.play('hit', 0.5, A, { power: 0.6 });
    await C.tw(0.3, (k, t) => { pose(C, land2, 1.2 * (1 - seg(t, 0.5, 1))); squash(A, 0.25 * spring(t * 0.3, 25, 8)); }, ease.lin);
  } else {
    await C.tw(sg ? 0.55 : 0.36, (k, t) => {
      const q = stop.clone().lerp(land2, ease.io(seg(t, 0.3, 1))); q.y += Math.sin(seg(t, 0.3, 1) * PI) * 0.5; pose(C, q, -0.6 * (1 - seg(t, 0.3, 1)));
      if (C.landed) squash(D, 0.35 * (1 - ease.in(t)));
    }, ease.lin);
    D.c.obj.scale.setScalar(D.s);
  }
  await home(C, 0.36, 0.6);
}

// ---------- Cross Chop: both hands carve down into one great X ----------
function chopHand(C, F, sd, s, pal) {
  const S = C.S, st = { u: 0, g: 0 };
  // each hand travels from high on its own side to low on the other
  const a = sd > 0 ? -0.785 : PI + 0.785, d = F.dir(a);
  const f = prop(S, BG.hand(), { pal, acc: 0xfff4e0, glow: 1, order: 27, over: over(C) });
  f.held = true; hold(C, f);
  const right = (sd > 0) === (F.sd > 0);
  f.fn = () => {
    f.mesh.position.copy(F.o).addScaledVector(d, lerp(-1.3, 0.8, st.u) * s - 0.4 * s).addScaledVector(F.v.f, sd * 0.15);
    orient(S, f.mesh, -0.785 + (1 - st.u) * 0.35, s * st.g, { flip: !right, yaw: -0.25 });
  };
  f.fn();
  return { f, st, a, d };
}
export async function crosschop(C) {
  const S = C.S, A = C.A, D = C.D, sg = C.sg, pal = sg ? CHOP_G : CHOP, s = clamp(sizeOf(D) * 0.62, 1.0, 2.0) * (sg ? 1.4 : 1.1);
  charge(C, pal, 0.3);
  const to = spot(C, 1.3 * s, 1.1).setY(lift(C, 0.6));
  await dash(C, to, { w: 0.2, d: 0.22, hop: 0.7, pal });
  const p = C.target().setY(Math.max(D.cy, 1.5 * s));
  camD(C, { at: p, r: 2.3 * s, with: to, yaw: 1.15 });
  const F = plane(C, p);
  if (sg) for (let i = 0; i < 2; i++) {
    cut(S, p, 3 * s, 0.25 * s, i ? 2.36 : 0.785, { pal: CHOP, life: 0.35 }); burst(S, p, 1.5, { pal: CHOP, life: 0.2 }); snd('hit'); knock(C);
    await C.wait(0.12);
  }
  const H = [1, -1].map((sd) => chopHand(C, F, sd, s, pal));
  const wind = sg ? 0.32 : 0.24;
  // faint guide lines mark the cross
  for (const h of H) cut(S, p, 2.4 * s, 0.1 * s, F.ang(h.a), { pal, hang: wind + 0.08, life: 0.05, glow: 0.6 });
  gather(S, p, 18, 2.6 * s, { pal, life: wind });
  const body = C.tw(wind + 0.09, (k, t) => { const q = to.clone().addScaledVector(C.dir, 0.5 * ease.in(t)); q.y += Math.sin(t * PI) * 0.7; pose(C, q, lerp(-0.3, 0.45, ease.in(t))); }, ease.lin);
  await C.tw(wind, (k) => H.forEach((h) => { h.st.g = pop(seg(k, 0, 0.7)); h.st.u = -0.15 * k; }), ease.lin);
  snd('whoosh');
  await C.tw(0.09, (k) => H.forEach((h) => { h.st.u = lerp(-0.15, 1, k); }), acc2);
  await body;
  land(C);
  H.forEach((h) => { h.f.held = false; const fn = h.f.fn; h.f.release(0.4, (f, k) => { h.st.u = 1 + 0.2 * ease.out(k); fn(f); f.flash = 0.5 * (1 - seg(f.t, 0, 0.1)); f.fade(k, 0.4); }); });
  cross(S, p, 2.7 * s, { pal, life: 0.65, w: 0.17, order: 26 });
  for (const h of H) { cut(S, p, 3.8 * s, 0.07 * s, F.ang(h.a), { pal: PAL.gold, life: 0.5 }); sparks(S, p, 14, 18, { pal, dir: h.d, spread: 0.25 }); }
  hitFx(C, p, 1.2 * s, pal, { post: 1.7, n: 12, order: 24 });
  for (const a of [0.785, 2.356]) { const d = V(Math.cos(a), 0, Math.sin(a)).multiplyScalar(2.6 * s); fissure(S, C.dh.clone().sub(d), C.dh.clone().add(d), 0.6 * s, { pal, heat: 1.3 }); }
  debris(S, C.dh.clone().setY(0.3), 10, { s: 0.14 * s, sp: 4, up: 7 });
  dust(S, C.dh, 8, { sp: 5, s: 0.5 * Math.min(s, 1.6) });
  S.shake(1);
  surgeHit(C, pal, p, { beam: true });
  if (sg) {
    cross(S, p, 5 * s, { pal: CHOP, life: 0.7, w: 0.08, delay: 0.1 });
    cross(S, p, 3.5 * s, { pal, life: 0.6, w: 0.08, delay: 0.18, roll: 0.785 });
    for (let i = 0; i < 4; i++) { const a = 0.785 + i * PI / 2; for (let j = 1; j < 4; j++) S.after(j * 0.06, () => spikes(S, C.dh.clone().add(V(Math.cos(a) * j * 1.8, 0, Math.sin(a) * j * 1.8)), 2, 3, { pal, w: 0.35, up: 2.5 })); }
  }
  S.setDim(0, 3);
  await C.tw(sg ? 0.6 : 0.36, (k) => pose(C, to.clone().addScaledVector(C.dir, 0.5 * (1 - k)), 0.45 * (1 - k)));
  await home(C, 0.34, 0.5);
}

// ---------- Iron Head: a steel helm locks on and rings the target like a bell ----------
export async function ironhead(C) {
  const S = C.S, A = C.A, D = C.D, sg = C.sg, skin = sg ? IRON_G : IRON, pal = sg ? PAL.gold : IRON_FX, ka = C.ka, K = C.kd * (sg ? 1.55 : 1.1);
  const hs = clamp(bodyR(A) * 0.75, 0.6, 1.4) * (sg ? 1.35 : 1), nose = Math.min(reachOf(A, C.dir), 2.4);
  const helmAt = (out = V()) => out.copy(C.mid()).addScaledVector(C.dir, nose * 0.8 + hs * 0.35).add(V(0, bodyH(A) * 0.08, 0));
  camA(C, { yaw: PI - 1.2, pad: 0.6, lead: 2.2 * hs, pts: hullOf(A, 0.3, 0, C.at(-0.7)) });
  charge(C, pal, 0.25); expr(C, A, 'determined');
  const w = sg ? 0.5 : 0.4;
  const st = { g: 0 };
  const helm = mk(C, GEO.helm(), { pal: skin, acc: sg ? 0xd8e0f0 : 0xd8a848, skin: 'chrome', glow: 0.8, charge: 0.1, ink: 0.025, order: 18, over: 0.6, fn: (f) => {
    helmAt(f.mesh.position); aimX(f.mesh, C.dir); size(f.mesh, hs * st.g);
  } });
  C.play('charge', w); snd('coin');
  gather(S, () => helmAt(), 20, 2 * hs, { pal, over: 0.15, life: 0.2 });
  S.after(w * 0.75, () => { flare(S, helmAt().add(V(0.5 * hs, 0.7 * hs, 0)), 1.1 * hs, { pal, life: 0.25, sx: 1.5 }); glintLine(S, helmAt(), 2.5 * hs, { pal, life: 0.25 }); });
  await C.tw(w, (k, t) => {
    st.g = pop(seg(t, 0, 0.4)); helm.reveal = seg(t, 0, 0.45); helm.sheen = lerp(-0.2, 1.3, seg(t, 0.4, 1));
    pose(C, C.at(-0.7 * k), 0.3 * k); flash(A, 0xc0d0e8, 0.25 * k);
  }, ease.out);
  helm.reveal = 1; helm.sheen = -9;

  const to = C.at(Math.max(1.5, C.dist - nose * 0.8 - hs * 1.5 - Math.min(reachOf(D, C.back3), 2.4) * 0.6), -0.2, lift(C, 0.8)), from = C.at(-0.7), fly = 0.22;
  cam2(C, { yaw: 1.2, back: 0.8, push: 0.08, k: 5, fill: 1.02, top: sg ? 2 : 0.3 });
  snd('whoosh'); C.play('attack', 0.5); A.c.move = 1;
  dust(S, from, 8, { dir: C.back3, sp: 5 });
  trails(C, midOf(A, from), midOf(A, to), pal, fly, { n: 6, e: accel });
  const g = ghosts(C);
  for (let i = 0; i < (g.heavy ? 1 : 3); i++) S.after(i * 0.06, () => g.spawn(S, pal, 0.25, (f, k) => { f.op = 0.6 * (1 - k); }));
  S.emit(fly, 60, () => sparks(S, C.o.position.clone().setY(0.15), 1.5, 8, { pal: PAL.hit, dir: C.back3, g: 12 }));
  await C.tw(fly, (k) => pose(C, from.clone().lerp(to, k), 0.3), accel);
  A.c.move = 0; flash(A);

  camD(C, { r: 2.3 * K, with: to, yaw: 1.25 });
  const p = helmAt().addScaledVector(C.dir, hs * 1.3), F = plane(C, p);
  land(C); snd('coin'); snd('bighit');
  helm.held = false; const fn = helm.fn;
  helm.release(0.4, (f, k) => { fn(f); f.flash = 0.7 * (1 - seg(f.t, 0, 0.12)); f.fade(k, 0.5); });
  hitFx(C, p, 1.0 * K, pal, { post: 1.5, n: 8, inner: 0.3 });
  for (let i = 0; i < (sg ? 4 : 3); i++) S.after(i * 0.08, () => clang(S, p, (1.5 + i * 0.6) * K, { pal, life: 0.4, n: 8 }));
  glintLine(S, p, 4 * K, { pal, life: 0.3 });
  // grinding sparks
  sparks(S, p, 40, 16, { pal: PAL.hit, g: 16, l: 1.6, s: 0.045 });
  sparks(S, p, 20, 18, { pal: PAL.gold, dir: C.dir, spread: 0.6, g: 14, l: 1.4 });
  chips(S, p, 14, 10, 0.13 * C.kd, [skin[1], skin[2]], { I: 0.8 });
  thrust(S, p, 2.6 * K, F.ang(0), { pal, n: 7, spread: 0.5 });
  dust(S, C.dh, 8, { dir: C.dir, sp: 5, s: 0.5 * Math.min(K, 1.6) });
  S.shake(0.9);
  surgeHit(C, pal, p, { beam: true });
  if (sg) { crackGlass(S, p, 5, { pal, life: 0.7 }); lance(S, p, p.clone().addScaledVector(C.dir, 13), 0.9, 2.8, pal); shards(S, p, 30, 14, pal, { s: 0.3 }); }
  if (C.landed) dizzy(S, D, 1.1, [0xd0e0ff, 0xffe080, 0xa0c0ff], sg ? 5 : 3);
  S.setDim(0, 3);
  const rb = to.clone().addScaledVector(C.dir, -1).setY(0);
  await C.tw(0.28, (k, t) => { const q = to.clone().lerp(rb, k); q.y += Math.sin(t * PI) * 0.3; pose(C, q, 0.3 * (1 - k)); }, ease.out);
  await C.wait(sg ? 0.4 : 0.12);
  await home(C, 0.34, 0.4);
}
