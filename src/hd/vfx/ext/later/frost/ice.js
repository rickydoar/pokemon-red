import * as THREE from 'three';
import { V, UP, TAU, cnt, seg, rdir, ease, clamp, lerp, rand, SH } from '../../../stage.js';
import { snd, faceCam, flare, glowAt, glints, gather, groundRing } from '../../../kit.js';
import { scr, tint } from '../../mind/core.js';
import { wave, glow, rays, crackGlass } from '../../mind/cards.js';
import { R, PROF, ribbon, bez, bez3, line, helix, basis } from '../../mind/ribbons.js';
import { skyDome, lightColumn } from '../../mind/solids.js';
import { bolt } from '../../earth/bolt.js';
import { strike, behind, inShot, topOf, mouthOf, sizeOf, scaleOf, radOf, reachOf, bodyH, baseOf, flash, expr, frame, surgeOn, impact, spiral, feed, twinkles } from '../../mind/common.js';
import { FP, AURORA, aurPal, IG, ice, crystals, aim } from './core.js';
import { SP, sp } from './sprites.js';
import { snowflake, rime, rimeTrail, iceBurst, prismRing, frostGate, whiteout, fist } from './cards.js';
import { VX, beam, curtain, vortex } from './flow.js';
import { ICEC, pop, facing, viewOf, hold, dFlash, flakes, chips, motes, fog, orbit, duel, spikes, crown, debris, shatter, chaseCam, meleeAt, dash, clashCam, retreat, jolt, shiver } from './common.js';

const _v = V(), _w = V(), _m = new THREE.Matrix4();
const COLD = 0xc8e4ff;
const accel = (t) => t * 0.45 + t * t * 0.55;
// Scale for effects around the target.
const kOf = (s) => clamp(scaleOf(s), 0.85, 1.5);

// ---------- Ice Shard: a fan of shards snaps into being and fires at once ----------
export async function iceshard(C) {
  const S = C.S, A = C.A, D = C.D, Sg = C.surge, pal = Sg ? FP.glacier : FP.ice, ka = kOf(A), kd = kOf(D), K = Sg ? 1.5 : 1;
  surgeOn(C, pal, 0.2);
  const ch = Sg ? 0.4 : 0.28, fly = Sg ? 0.22 : 0.2, n = Sg ? 13 : 5, gap = Sg ? 0.03 : 0.06, len = 1.7 * ka;
  const F = duel(C, { ang: 0.35, top: Sg ? 2.4 : 0.8, topA: Sg ? 2.4 : 1.2, extra: Sg ? 0.6 : 0, room: Sg ? 2.2 : 1, recoil: 0.6, drift: 0.5 });
  expr(C, A, 'determined'); C.play('charge', ch); snd('coin');
  const across = V(-C.dir.z, 0, C.dir.x), ctr = C.mid().addScaledVector(C.dir, 0.5 * ka), fan = Math.max(radOf(A), bodyH(A) * 0.55) + 0.6 * ka * K;
  const b0 = C.front(0.3);
  const list = Array.from({ length: n }, (_, i) => {
    const j = Sg ? i : [2, 0, 4, 1, 3][i], u = (j / (n - 1)) * 2 - 1, an = u * (Sg ? 1.7 : 1.25), ring = Sg && i % 2 ? 1.45 : 1;
    // fan spread mostly in the picture plane so every shard reads
    const off = F.r.clone().multiplyScalar(Math.sin(an) * fan * 0.75 * ring).addScaledVector(across, Math.sin(an) * fan * 0.5).addScaledVector(UP, Math.cos(an) * fan * 0.95 * ring);
    const a = ctr.clone().add(off); a.y = Math.max(0.5, a.y);
    const b = b0.clone().add(i ? rdir(0.45 * kd * K) : V());
    const c = a.clone().lerp(b, 0.4).addScaledVector(off, 0.5);
    return { a, b, path: bez(a, c, b), t0: ch + i * gap, born: (j / n) * ch * 0.5, L: len * (i ? rand(0.8, 1.05) : 1.2), tw: rand(0, 6), done: false };
  });
  const total = ch + (n - 1) * gap + fly;
  crystals(S, IG.shard(), n, { pal, life: total + 0.05, glow: 0.9, edge: 0.014, fn: (items, f) => {
    list.forEach((s, i) => {
      const it = items[i], u = accel(seg(f.t, s.t0, s.t0 + fly)), g = pop((f.t - s.born) / 0.14);
      s.path(u, it.pos); s.path(Math.min(1, u + 0.05), _v); s.path(Math.max(0, Math.min(1, u + 0.05) - 0.05), _w);
      if (u <= 0) it.pos.addScaledVector(C.dir, -0.35 * ka * ease.out(seg(f.t, 0, s.t0))).y += Math.sin(f.t * 12 + i) * 0.04;
      aim(_v.sub(_w), s.tw + f.t * 8, it.quat);
      it.scale.set(s.L * g, s.L * g * (1 + u * 0.3), s.L * g); it.flash = 0.8 * (1 - seg(f.t - s.born, 0, 0.15)); it.on = u < 1;
    });
  } });
  for (const s of list) {
    S.after(s.born, () => { flare(S, s.a, 0.6 * ka, { pal, life: 0.2, glow: 1 }); fog(S, s.a, 1.5, { r: 0.1, s: 0.5 * ka, a: 0.4, l: 0.6 }); });
    ribbon(S, s.path, { st: R.line, pal, c2: 0xffffff, w: 0.2 * ka * K, life: fly * 2.2, delay: s.t0, n: 20, fn: (r, k, t) => { r.b = accel(seg(t, 0, fly)); r.a = Math.max(r.b - 0.6, seg(t, fly, fly * 2.2)); } });
    ribbon(S, s.path, { st: R.air, pal: FP.frost, w: 0.4 * ka * K, life: fly * 2.6, delay: s.t0, n: 16, op: 0.45, fn: (r, k, t) => { r.b = accel(seg(t, 0, fly)); r.a = seg(t, fly * 0.5, fly * 2.6); r.ero = k * 0.6; } });
  }
  snowflake(S, scr(S, C.mid(), 0, 0.2, -radOf(A) - 0.6), fan * 1.05, ch + 0.25, { pal, order: 6, pull: behind(F, A), op: 0.55 });
  gather(S, ctr, 14, 2 * ka, { pal, life: 0.2 });
  await C.windup(ch, 0.4, (k) => flash(A, pal[1], 0.2 * k));
  flash(A); C.play('shoot', 0.5); C.lunge(1.2); snd('whoosh');
  C.recoil(0.3, 0.4);
  await C.wait(fly);
  const hit = strike(C), p = C.target(); impact(C, p, pal, 0.9);
  shatter(S, b0, 1.0 * kd * K, { pal, dir: C.dir });
  wave(S, p, 2 * kd * K, { pal, life: 0.35, w: 0.04 });
  list.slice(1).forEach((s, i) => S.after((i + 1) * gap, () => {
    iceBurst(S, s.b, 1.0 * kd * K, { pal, life: 0.22, n: 8 }); chips(S, s.b, 5, 8, { dir: C.dir, s: 0.13 * kd });
    if (i % 2) debris(S, s.b, 3, { s: 0.14 * kd, dir: C.dir, pal });
    if (hit) D.c.wobble = 0.8;
  }));
  rime(S, C.dh, radOf(D) + 0.9 * K, 2.2, { pal });
  if (Sg) { // a great lance follows the volley
    const a = C.at(0.5, 0, topOf(A) + 1.6), L = 4.2, t1 = 0.22;
    S.after(0.12, () => {
      snd('whoosh');
      ice(S, IG.shard(), { pal, life: t1, glow: 1, edge: 0.02, fn: (f, k) => { f.mesh.position.lerpVectors(a, p, ease.in(k)); aim(_v.subVectors(p, a), k * 4, f.mesh.quaternion); f.mesh.scale.set(L * 0.8, L, L * 0.8); } });
      ribbon(S, line(a, p), { st: R.beam, pal, w: 0.5, life: 0.45, n: 8, fn: (r, k, t) => { r.b = ease.in(seg(t, 0, t1)); r.a = seg(t, t1, 0.45); } });
    });
    await C.wait(0.12 + t1);
    snd('bighit'); S.post({ flash: 0.2, col: pal[2], shock: 0.8, at: p }); S.shake(1);
    shatter(S, p, 1.8 * kd, { pal, dir: C.dir });
    const cr = crown(S, C.dh, radOf(D) + 0.6, 9, 2.6 * kd, { lean: 0.8 });
    spikes(S, cr, 0.6, { pal, brk: 0.45 });
    S.after(0.45, () => debris(S, p, 16, { from: cr.map((s) => s.p.clone().addScaledVector(s.dir, s.len * 0.5)), s: 0.3, sp: 7, pal }));
    S.setDim(0, 3);
  }
  flakes(S, p, 6 * K, 4 * kd, { s: 0.2 * kd });
  await C.tw(Sg ? 0.6 : 0.55, (k, t) => { C.lunge(1 - t); if (hit) dFlash(C, pal[2], 0.3 * (1 - t)); }, ease.lin);
}

// Shared envelope for sustained beams.
function stream(dur, travel) {
  const total = dur + 0.3;
  return { total, win: (t) => [ease.in(seg(t, dur - 0.05, total)), ease.out(seg(t, 0, travel * 1.2))],
    thick: (t) => (1 + 0.6 * Math.exp(-t * 9) + Math.sin(t * 45) * 0.05) * (1 - 0.7 * seg(t, dur - 0.1, total)), out: (t) => seg(t, dur, total) };
}
function driveBeam(S, src, b, r, E, o = {}) {
  return beam(S, { life: E.total, r, ...o, fn: (f) => { const [t0, t1] = E.win(f.t); f.span(src(), b); f.A.x = t0; f.A.y = Math.max(t1, t0 + 0.01); f.A.z = r * E.thick(f.t); f.ero = E.out(f.t) * 0.7; } });
}

// ---------- Aurora Beam: northern lights gather into a flowing, many-coloured beam ----------
export async function aurorabeam(C) {
  const S = C.S, A = C.A, D = C.D, Sg = C.surge, pal = FP.aurora, ka = kOf(A), kd = kOf(D), K = Sg ? 1.5 : 1;
  surgeOn(C, pal, 0.6); S.setVig(0.4);
  const ch = Sg ? 0.7 : 0.55, dur = Sg ? 1.05 : 0.85, travel = 0.18, tail = Sg ? 0.5 : 0.32, all = ch + dur + tail, lift = Sg ? 0.8 : 0.25;
  const r = (Sg ? 0.75 : 0.48) * ka;
  const src = () => mouthOf(C).addScaledVector(C.dir, 0.35 * ka + r * 0.7);
  const F = frame(C, A, { ang: 0.95, pad: 0.8, lead: 0.6 * ka, top: 1.6 * K + lift, pitch: 0 });
  C.play('charge', ch); snd('heal');
  const dome = skyDome(S, all + 0.5, { pal: FP.dusk, alpha: 0.8, stars: 0.8, inn: 0.35, out: 0.6, r: 40, pull: behind(F, A) + 1, fade: 0.3, floor: 1 });
  // curtains hung in the sky of whichever shot is live
  const sky = { F, pull: behind(F, A) + 1.5 };
  const hang = (x, y, w, h, hue, d) => {
    const c = curtain(S, V(), 7, 1, all + 0.3, { hue, inn: 0.6 + d * 2, wave: 1, order: 5, out: 0.6 });
    const base = c.fn;
    c.fn = (f, k, dt) => { const s = inShot(sky.F, x, y, sky.F.d + 8); base(f, k, dt); f.mesh.position.copy(s.p); f.mesh.rotation.set(0, Math.atan2(sky.F.back.x, sky.F.back.z), 0); f.mesh.scale.set(s.hh * sky.F.asp * w, s.hh * h, 1.2); f.pull = sky.pull; };
    c.fn(c, 0, 0);
  };
  hang(-0.25, 0.3, 1.1, 0.85, 0, 0); hang(0.4, 0.45, 0.9, 0.65, 0.45, 0.1); if (Sg) hang(0, 0.1, 1.3, 1.0, 0.7, 0.15);

  let g = 0.01;
  const core = hold(C, ice(S, IG.gem(), { pal: FP.aurora, life: 5, glow: 1.2, fn: (f) => { f.mesh.position.copy(src()); f.mesh.scale.setScalar(Math.max(0.01, g)); f.mesh.rotation.set(0.3, f.t * 7, 0.2); f.u.uC1.value.set(AURORA[Math.floor(f.t * 10) % 5]); } }));
  hold(C, glow(S, src, () => g * 3.4 + 0.01, 5, { pal, glow: 0.8, out: 1 }));
  const pals = [0, 1, 2, 3, 4].map(aurPal);
  feed(S, src().add(V(0, lift, 0)), Sg ? 10 : 6, 2.2 * ka * K, ch, { pals, w: 0.12 * ka * K, st: R.silk });
  for (let i = 0; i < 3; i++) prismRing(S, src, r * 1.2, { r0: 3.2, life: 0.3, delay: i * 0.12, hue: i * 0.3 });
  spiral(S, C.home.clone().setY(baseOf(A)), radOf(A) + 0.5, bodyH(A) + 1, ch + 0.3, { n: 3, pals: [pals[0], pals[3], pals[1]], w: 0.14 * ka, spin: 8, twist: 1 });
  await C.tw(ch, (k) => { g = r * 1.1 * k; C.o.position.copy(C.home).addScaledVector(C.dir, -0.35 * k).setY(lift * k); C.lunge(-k); flash(A, pal[1], 0.2 * k); tint(C, 0xc8d8ff, k * 0.6); }, ease.out);

  flash(A); C.play('shoot', 1.1); C.lunge(1.1); snd('psychic');
  const F2 = duel(C, { ang: 0.3, top: Sg ? 3.2 : 2, topA: lift + 0.6, extra: Sg ? 1 : 0.3, room: 1.5 * K * kd, recoil: 0.8, pitch: 0.04 });
  sky.F = F2; sky.pull = dome.pull = behind(F2, A, D) + 2;
  const b = C.front(0.1), E = stream(dur, travel), a0 = src().clone(), { X, Y, T } = basis(a0, b);
  const path = (u, out) => out.lerpVectors(src(), b, u);
  driveBeam(S, src, b, r, E, { aurora: true, flare: 0.5 });
  // a curtain of light rising off the beam
  const L = a0.distanceTo(b), q = new THREE.Quaternion().setFromRotationMatrix(_m.makeBasis(T, Y, X.clone().negate()));
  const mid = a0.clone().lerp(b, 0.5);
  curtain(S, mid, L / 2, (Sg ? 3.6 : 2.6) * ka, E.total, { quat: q, order: 11, inn: travel * 1.5, out: 0.35, fold: 0, wave: 0.4, depth: 0.6, hue: 0.05, glow: 1.3 });
  const ns = Sg ? 5 : 4;
  for (let i = 0; i < ns; i++) {
    const ph = (i / ns) * TAU, amp = r * (1.5 + (i % 2) * 0.6);
    ribbon(S, (u, out, rb) => { path(u, out); const e = Math.sin(Math.PI * u) * 0.8 + 0.2, an = ph + u * 7 - rb.t * 13; return out.addScaledVector(X, Math.cos(an) * amp * e).addScaledVector(Y, Math.sin(an) * amp * e); },
      { st: i % 2 ? R.line : R.silk, c1: AURORA[(i + (i > 1 ? 1 : 0)) % 5], c2: 0xffffff, life: E.total, prof: PROF.leaf, n: 64, I: 1, twist: i % 2 ? 0 : 1.5,
        fn: (rb, k, t) => { [rb.a, rb.b] = E.win(t); rb.w = r * (i % 2 ? 0.22 : 0.5) * E.thick(t); rb.ero = E.out(t) * 0.6; } });
  }
  S.emit(dur, 45 * K, () => { const u = rand(0.1, 0.9); sp(S, rand() < 0.3 ? SP.flake : SP.ember, path(u, V()).add(rdir(r * 1.8)), { v: T.clone().multiplyScalar(rand(6, 12)).add(rdir(1.5)), c: AURORA[Math.floor(rand(0, 5))], s: rand(0.12, 0.24) * K, life: 0.35, spin: 5, I: 1.1 }); });
  S.post({ blur: 0.35, flash: Sg ? 0.18 : 0.08, col: 0xa0ffd8, at: src() });
  flare(S, src(), 1.5 * ka * K, { pal, life: 0.3 });
  glowAt(S, C.at(C.dist / 2), 6 * K, { pal, ground: true, life: E.total, glow: 0.5 });
  if (Sg) for (let i = 0; i < 4; i++) { // side streams
    const sd = i % 2 ? 1 : -1, a = src().add(V(0, 0.5, 0)), c1 = a.clone().lerp(b, 0.25).addScaledVector(X, sd * 4).add(V(0, 1.5 + i, 0)), c2 = a.clone().lerp(b, 0.7).addScaledVector(X, -sd * 2).add(V(0, 2.5 - i * 0.5, 0));
    ribbon(S, bez3(a, c1, c2, b), { st: R.beam, c1: AURORA[i + 1], c2: 0xffffff, w: 0.3, life: 0.9, delay: 0.05 + i * 0.08, win: 0.8, ease: ease.io, n: 56 });
  }
  await C.wait(travel);
  const hit = strike(C), p = C.target(), KR = kd * K; impact(C, p, pal, 1.3); S.shake(0.5);
  flare(S, b, 2.2 * KR, { pal, life: 0.35 });
  glow(S, p, 2.8 * KR, dur, { pal: FP.aurora3, glow: 0.7, out: 0.6 });
  vortex(S, C.dh.clone().setY(baseOf(D) * 0.5), radOf(D) + 0.4, bodyH(D) + 1.8 * K, dur + 0.3, { st: VX.aurora, top: 1.5, spin: 1.4 });
  for (let i = 0, n = Math.floor((dur - travel) / 0.13); i < n; i++) S.after(i * 0.13, () => {
    prismRing(S, p, (1.7 + (i % 3) * 0.5) * KR, { hue: i * 0.2, life: 0.5 });
    motes(S, b, 6, 9 * KR, AURORA, { s: 0.2 * KR, life: 0.5 });
    if (i % 2 === 0) prismRing(S, C.dh, 3 * KR, { face: 'ground', hue: i * 0.3, life: 0.6, order: 4 });
  });
  if (Sg) {
    lightColumn(S, C.dh, 1.8, 14, 1.4, { pal });
    spiral(S, C.dh, radOf(D) + 1, 10, 1.3, { n: 5, pals, w: 0.4, r1: radOf(D) + 2.5, spin: 9, twist: 1 });
    vortex(S, C.dh, radOf(D) + 1.6, 9, 1.3, { st: VX.aurora, top: 1.6, spin: -1 });
  }
  await C.tw(dur - travel, (k, t) => { S.shake(0.12 * K); if (hit) { D.c.wobble = 0.8; dFlash(C, AURORA[Math.floor(t * 10) % 5], 0.25); } g = r * (1.1 + Math.sin(t * 50) * 0.08); C.o.position.copy(C.home).addScaledVector(C.dir, -0.7).setY(lift); S.light(b, AURORA[Math.floor(t * 10) % 5], 120); }, ease.lin);
  twinkles(S, p, 16 * K, 1.8 * KR, AURORA, { over: 0.6, s: 0.32 });
  flakes(S, p, 6 * K, 4 * KR, { cols: AURORA, s: 0.22 * KR });
  S.setDim(0, 4);
  const g0 = g, from = C.o.position.clone();
  await C.tw(tail, (k, t) => { g = g0 * (1 - k); C.o.position.lerpVectors(from, C.home, k); C.lunge(1 - k); tint(C, 0xc8d8ff, 0.6 * (1 - t)); });
  core.kill();
}

// ---------- Ice Punch: a fist of carved ice drives through the target ----------
export async function icepunch(C) {
  const S = C.S, A = C.A, D = C.D, Sg = C.surge, pal = Sg ? FP.glacier : FP.ice, ka = kOf(A), kd = kOf(D);
  surgeOn(C, pal, 0.3);
  const size = clamp(sizeOf(D) * 0.62, 1.0, 2.1) * (Sg ? 1.35 : 1);
  chaseCam(C); expr(C, A, 'determined'); snd('coin');
  orbit(S, SP.flake, () => C.mid(), 6, radOf(A) + 0.4, { cols: ICEC, y: -0.5, rise: 1, w: 10, life: 0.45, s: 0.14 * ka, over: 0.1 });
  await C.windup(Sg ? 0.3 : 0.2, 0.6, (k) => flash(A, pal[1], 0.25 * k));
  flash(A);
  const spot = meleeAt(C, size * 2.1, 0.9).setY(clamp((D.cy - A.cy) * 0.6, 0, 1.8));
  S.emit(0.24, 50, () => chips(S, C.mid(), 1.5, 2, { s: 0.12 * ka, r: 0.5 }));
  await dash(C, spot, { pal, hop: 0.4, w: 0.12 });
  const p = C.target().setY(Math.max(D.cy, size * 0.75));
  const F = clashCam(C, p, size * (Sg ? 2.3 : 1.7), { ang: 1.3, ahead: 1.4 });
  const sd = facing(C), vw = viewOf(S);
  const fwd = vw.r.clone().multiplyScalar(sd);
  const hitP = scr(S, p, -sd * Math.min(radOf(D), 1.8) * 0.35, 0, Math.min(radOf(D), 2) * 0.5);

  // One punch. Resolves on contact.
  const punch = async (sc, dir, { cock = 0.22, drive = 0.08, stay = 0.3, back = 2.2, main = true } = {}) => {
    const ang = Math.atan2(dir.dot(vw.u), dir.dot(vw.r) * sd) * sd;
    const end = hitP.clone().addScaledVector(dir, -0.75 * sc), st = { x: -back * 0.6, g: 0 };
    const f = hold(C, fist(S, { pal, flip: sd < 0, fn: (f) => {
      f.mesh.position.copy(end).addScaledVector(dir, st.x * sc); faceCam(S, f.mesh, ang); f.mesh.scale.setScalar(Math.max(0.001, sc * 1.15 * st.g));
    } }));
    if (cock > 0.1) {
      gather(S, () => f.mesh.position, 18, 1.8 * sc, { pal, over: cock * 0.5, life: 0.2 });
      fog(S, f.mesh.position, 3, { r: 0.5 * sc, s: 0.7 * sc, a: 0.35, l: 0.6 });
      glow(S, () => f.mesh.position, sc * 2, cock + drive, { pal, glow: 0.6, out: 0.7 });
      S.after(cock * 0.6, () => flare(S, scr(S, f.mesh.position, sd * 0.75 * sc, 0.55 * sc), sc * 0.45, { pal, life: 0.2 }));
    }
    const from = C.o.position.clone();
    await C.tw(cock, (k) => { st.g = pop(k / 0.7); st.x = lerp(-back * 0.6, -back, ease.out(k)); f.flash = 0.5 * (1 - seg(k, 0, 0.5)); if (main) { C.o.position.copy(from).addScaledVector(C.dir, -0.4 * k); C.lunge(-k); } }, ease.lin);
    snd('whoosh');
    const a = f.mesh.position.clone().addScaledVector(dir, -sc);
    ribbon(S, line(a, hitP), { st: R.air, pal: FP.frost, w: 0.7 * sc, life: 0.35, win: 1, n: 8 });
    for (let i = 0; i < 4; i++) { const o = vw.u.clone().multiplyScalar((i - 1.5) * 0.3 * sc); ribbon(S, line(a.clone().add(o), hitP.clone().add(o)), { st: R.line, pal, c2: 0xffffff, w: 0.06 * sc, life: 0.3, win: 0.9, n: 6, delay: i * 0.01 }); }
    await C.tw(drive, (k) => { st.x = lerp(-back, 0, k); if (main) { C.o.position.copy(from).addScaledVector(C.dir, lerp(-0.4, 0.5, k)); C.lunge(1.4); } }, (t) => t * t);
    f.t = 0; f.life = stay;
    f.fn = (f, k) => { st.x = 0.3 * ease.out(seg(k, 0, 0.4)); f.mesh.position.copy(end).addScaledVector(dir, st.x * sc); f.flash = 0.25 * (1 - seg(f.t, 0, 0.08)); f.crack = seg(k, 0.5, 1); if (k >= 1) debris(S, f.mesh.position, main ? 10 : 4, { s: 0.28 * sc, r: 0.5 * sc, sp: 4, dir, pal }); };
    return f;
  };
  // Spikes bursting out of the far side.
  const through = (sc, dir, n, life) => {
    const { X, Y } = basis(V(), dir), list = [];
    for (let i = 0; i < n; i++) {
      const an = (i / n) * TAU + rand(0.5), o = X.clone().multiplyScalar(Math.cos(an)).addScaledVector(Y, Math.sin(an));
      const d = dir.clone().addScaledVector(o, i ? rand(0.4, 1.0) : 0).normalize();
      list.push({ p: p.clone().addScaledVector(o, i ? 0.25 * sc : 0), dir: d, len: sc * (i ? rand(1.1, 1.8) : 2.2), w: 0.9, d: i * 0.012 });
    }
    spikes(S, list, life + 0.1, { pal, brk: life, grow: 0.12, glow: 0.5, flash: 0.2 });
    S.after(life, () => { debris(S, p, n + 4, { from: list.map((s) => s.p.clone().addScaledVector(s.dir, s.len * 0.6)), s: 0.26 * sc, sp: 5, dir, pal }); chips(S, p, 14, 8, { dir, s: 0.16 * sc }); });
  };

  if (Sg) for (let i = 0; i < 4; i++) { // flurry
    const an = [0.5, -0.45, 0.25, -0.2][i], dir = fwd.clone().applyAxisAngle(vw.b, an * sd);
    await punch(size * 0.6, dir, { cock: 0.05, drive: 0.06, stay: 0.12, back: 2.6, main: false });
    if (i === 0) { strike(C); impact(C, p, pal); } else { snd('hit'); jolt(C, 1); }
    iceBurst(S, hitP, 1.4 * size, { pal, life: 0.22 }); chips(S, hitP, 10, 10, { dir });
  }
  await punch(size, Sg ? fwd.clone().applyAxisAngle(vw.b, 0.35 * sd) : fwd, { cock: Sg ? 0.26 : 0.28, back: Sg ? 1.6 : 1.3, stay: 0.34 });
  const dir = Sg ? fwd.clone().applyAxisAngle(vw.b, 0.35 * sd) : fwd;
  const hit = strike(C);
  if (Sg) { snd('bighit'); S.post({ impact: 0.4, flash: 0.15, col: pal[2], shock: 1, at: p }); S.shake(1.3); } else impact(C, p, pal, 1.4);
  S.shake(0.8);
  shatter(S, hitP.clone().addScaledVector(dir, 0.3 * size), 0.8 * size, { pal, dir });
  wave(S, hitP, 2.0 * size, { pal, face: dir, life: 0.35, w: 0.04, op: 0.8 });
  snowflake(S, scr(S, p, 0, 0, -radOf(D) - 0.5), 1.8 * size, 0.6, { pal, order: 6, pull: behind(F, D), grow: 0.3, inn: 0.15, op: 0.45 });
  through(size, dir, Sg ? 11 : 7, Sg ? 0.5 : 0.36);
  rime(S, C.dh, radOf(D) + 1.3 * C.K, 2.6, { pal });
  if (Sg) {
    const cr = crown(S, C.dh, radOf(D) + 0.8, 10, 3 * kd, { lean: 0.7 });
    spikes(S, cr, 0.7, { pal, brk: 0.55, geo: IG.cluster() });
    S.after(0.55, () => debris(S, p, 18, { from: cr.map((s) => s.p.clone().addScaledVector(s.dir, s.len * 0.5)), s: 0.35, sp: 7, pal }));
    groundRing(S, C.dh, 9, { pal, life: 0.6 });
  }
  flakes(S, p, 8 * C.K, 5 * kd, { s: 0.22 * kd });
  S.setDim(0, 3);
  await C.tw(Sg ? 0.65 : 0.42, (k, t) => { C.lunge(1.2 * (1 - t)); if (!hit) return; dFlash(C, pal[2], 0.35 * (1 - t)); if (Sg) D.c.obj.position.y = Math.sin(Math.PI * t) * 1.6; }, ease.lin);
  await retreat(C, F);
}

// ---------- Ice Beam: a crackling frozen ray that entombs the target ----------
// Encase the target in ice for `hold` seconds, then burst.
function entomb(C, hold_, K, pal, o = {}) {
  const S = C.S, D = C.D, kd = kOf(D), y0 = Math.max(0, baseOf(D) - 0.2), H = (topOf(D) - y0) * 1.08 + 0.2, W = clamp(Math.max(radOf(D), reachOf(D, C.dir) * 0.8), 0.6, 2.6) * 2.3;
  const at = C.dh.clone().setY(y0), yaw = rand(0, 3);
  ice(S, IG.tomb(), { clear: true, pal, life: hold_, glow: 0.9, edge: 0.02, order: 15, alpha: 0.2, fn: (f) => {
    const g = ease.out(seg(f.t, 0, o.grow || 0.3));
    f.mesh.position.copy(at); f.mesh.rotation.y = yaw; f.mesh.scale.set(W * (0.7 + 0.3 * g), Math.max(0.01, H * g), W * (0.7 + 0.3 * g));
    f.flash = 0.5 * (1 - seg(f.t, 0, 0.2)) + 0.5 * seg(f.t, hold_ - 0.07, hold_); f.crack = seg(f.t, hold_ - 0.3, hold_);
  } });
  const list = crown(S, C.dh, W * 0.45, Math.round((o.n || 8) * Math.min(K, 1.3)), clamp(H * 0.75, 1, 3) * (K > 1 ? 1.4 : 1), { lean: 0.75, over: 0.2, y: y0 });
  spikes(S, list, hold_ + 0.15, { pal, brk: hold_, grow: 0.2 });
  S.after(hold_, () => {
    const c = at.clone().setY(y0 + H / 2);
    snd('bighit'); S.shake(0.7 * K); S.post({ flash: 0.12 * K, col: pal[2], shock: 0.6 * K, ab: 0.4, at: c });
    const from = Array.from({ length: 16 }, () => c.clone().add(V(rand(-0.4, 0.4) * W, rand(-0.4, 0.4) * H, rand(-0.4, 0.4) * W)));
    debris(S, c, 20 * K, { from, s: 0.34 * kd * Math.sqrt(K), sp: 7 * Math.sqrt(K), up: 4, pal, life: 1.2 });
    shatter(S, c, 1.3 * kd * K, { pal });
    wave(S, c, 3 * kd * K, { pal, life: 0.45, w: 0.05 });
    flakes(S, c, 10 * K, 6 * kd, { s: 0.24 * kd });
    jolt(C, 1);
  });
}

export async function icebeam(C) {
  const S = C.S, A = C.A, D = C.D, Sg = C.surge, pal = Sg ? FP.glacier : FP.ice, ka = kOf(A), kd = kOf(D), K = Sg ? 1.5 : 1;
  surgeOn(C, pal, 0.4);
  const ch = Sg ? 0.6 : 0.45, dur = Sg ? 0.85 : 0.7, travel = 0.14, r = (Sg ? 0.7 : 0.46) * ka, lift = Sg ? 0.8 : 0;
  const src = () => mouthOf(C).addScaledVector(C.dir, 0.4 * ka + r);
  frame(C, A, { ang: 1.0, pad: Sg ? 1.1 : 0.75, lead: 0.8 * ka, top: lift + 0.3 });
  C.play('charge', ch); snd('coin'); expr(C, A, 'determined');
  let g = 0.01;
  hold(C, ice(S, IG.gem(), { pal, life: 5, glow: 1.1, fn: (f) => { f.mesh.position.copy(src()); f.mesh.scale.setScalar(Math.max(0.01, g)); f.mesh.rotation.set(f.t * 3, f.t * 8, 0); } }),
    glow(S, src, () => g * 3.2 + 0.01, 5, { pal, glow: 0.7, out: 1 }));
  const gate = hold(C, snowflake(S, () => src().addScaledVector(C.dir, 0.3 * ka), r * 2.6, ch + dur + 0.2, { pal, face: C.dir, spin: 2.5, inn: 0.25, out: 0.85, op: 0.85 }));
  frostGate(S, C.home, radOf(A) + 1.2 * K, ch + dur + 0.4, { pal });
  gather(S, src, 30 * K, 2.4 * ka * K, { pal, over: ch * 0.6 });
  for (let i = 0, N = cnt(14 * K); i < N; i++) { const d = rdir(2.2 * ka * K), c = src().add(V(0, lift, 0)); sp(S, SP.flake, c.clone().add(d), { v: d.multiplyScalar(-1 / 0.3), c: ICEC[i % 3], s: 0.2 * ka, s1: 0.05, life: 0.3, delay: rand(0, ch - 0.25), spin: 8 }); }
  fog(S, C.home.clone().setY(0.2), 6, { r: radOf(A), s: 0.9 * ka, a: 0.45 });
  await C.tw(ch, (k) => { g = r * 1.3 * k; C.o.position.copy(C.home).addScaledVector(C.dir, -0.4 * k).setY(lift * k); C.lunge(-k); flash(A, pal[1], 0.22 * k); tint(C, COLD, k * 0.6); }, ease.out);

  flash(A); C.play('shoot', 1.0); C.lunge(1.2); snd('electric'); snd('water');
  duel(C, { ang: 0.32, top: Sg ? 2.4 : 1, topA: lift + 0.5, topD: Sg ? 2 : 0.8, extra: Sg ? 1 : 0.3, room: 1.6 * K * kd, recoil: 0.8 });
  const b = C.front(0.15), E = stream(dur, travel), a0 = src().clone(), { X, Y, T } = basis(a0, b);
  driveBeam(S, src, b, r, E, { pal, flare: 0.6 });
  // the classic zigzag crackle around the core
  const zp = [pal[0], pal[1]];
  for (let i = 0; i < (Sg ? 3 : 2); i++) bolt(S, src, b, { pal: zp, w: r * (i ? 0.14 : 0.22), life: dur + 0.1, grow: travel, zig: true, n: 8 + i * 3, jag: r * (1.5 + i * 0.4), every: 0.08, glow: 0.8, branches: i ? 0 : 3 });
  // crystals flung along the beam
  const nc = cnt(10 * K), bits = Array.from({ length: nc }, () => ({ u: rand(), an: rand(0, TAU), rr: r * rand(1.5, 2.4), L: r * rand(0.8, 1.3), w: rand(1.6, 2.6) }));
  crystals(S, IG.shard(), nc, { pal, life: E.total, fn: (items, f, k, dt) => {
    const [t0, t1] = E.win(f.t), s0 = src();
    bits.forEach((c, i) => {
      const it = items[i]; c.u = (c.u + dt * c.w) % 1; c.an += dt * 8;
      it.on = c.u > t0 && c.u < t1; it.pos.lerpVectors(s0, b, c.u).addScaledVector(X, Math.cos(c.an) * c.rr).addScaledVector(Y, Math.sin(c.an) * c.rr);
      aim(T, c.an, it.quat); it.scale.setScalar(c.L * Math.sin(Math.PI * c.u) * (1 - E.out(f.t)) + 0.001);
    });
  } });
  S.emit(dur, 40 * K, () => { const q = V().lerpVectors(src(), b, rand(0.1, 0.9)).add(rdir(r * 1.5)); if (rand() < 0.4) fog(S, q, 1, { r: 0.1, s: r * 2, a: 0.35, l: 0.6, dir: T, push: 4 }); else sp(S, SP.flake, q, { v: T.clone().multiplyScalar(8).add(rdir(2)), c: ICEC[1], s: 0.2 * K, life: 0.35, spin: 6 }); });
  // frost racing along the ground beneath
  const g0 = C.at(1.2), g1 = C.dh.clone();
  rimeTrail(S, g0, g1, 0.9 * K, 2.8, { grow: travel * 2, pal });
  const row = [], nr = Sg ? 14 : 9, across = V(-C.dir.z, 0, C.dir.x);
  for (let i = 0; i < nr; i++) { const u = (i + 0.5) / nr, sd = i % 2 ? 1 : -1; row.push({ p: g0.clone().lerp(g1, u * 0.85).addScaledVector(across, sd * rand(0.3, 0.8) * K), dir: C.dir.clone().multiplyScalar(0.7).addScaledVector(across, sd * 0.5).add(UP).normalize(), len: (0.4 + u * 0.9) * K * rand(0.8, 1.2), d: u * travel * 2 }); }
  spikes(S, row, dur + 0.9, { pal });
  S.post({ blur: 0.4, flash: Sg ? 0.2 : 0.1, col: 0xc0ecff, at: src() });
  flare(S, src(), 1.6 * ka * K, { pal, life: 0.3 });
  await C.wait(travel);

  const hit = strike(C), p = C.target(); impact(C, p, pal, 1.5); S.shake(0.7);
  shatter(S, b, 1.1 * kd * K, { pal });
  rime(S, C.dh, radOf(D) + 2 * K, 3.4, { pal, grow: 0.6 });
  glow(S, p, 2.6 * kd * K, dur, { pal, glow: 0.6, out: 0.6 });
  const freeze = dur - travel + 0.3;
  if (hit) entomb(C, freeze, K, pal, { grow: dur - travel });
  for (let i = 0; i < 4; i++) S.after(i * 0.14, () => { wave(S, b, (1.6 + i * 0.3) * kd * K, { pal, face: T, life: 0.4, w: 0.04 }); chips(S, b, 6, 9, { dir: T.clone().negate(), spread: 1 }); });
  if (Sg) {
    const big = crown(S, C.dh, radOf(D) + 2.2, 8, 4.5, { lean: 0.5, over: 0.3 });
    spikes(S, big, freeze + 0.2, { pal, brk: freeze, geo: IG.cluster() });
    S.after(freeze, () => { debris(S, p, 16, { from: big.map((s) => s.p.clone().addScaledVector(s.dir, s.len * 0.5)), s: 0.45, sp: 8, pal }); lightColumn(S, C.dh, 2, 14, 1, { pal }); });
  }
  await C.tw(dur - travel, (k, t) => { S.shake(0.15 * K); if (hit) { dFlash(C, pal[1], 0.2 + 0.3 * t); shiver(C, 0.03, t); } g = r * 1.3; C.o.position.copy(C.home).addScaledVector(C.dir, -0.7).setY(lift); S.light(b, pal[1], 120); }, ease.lin);
  gate.kill();
  const from = C.o.position.clone();
  S.after(0.2, () => crackGlass(S, scr(S, p, 0, 0, radOf(D)), sizeOf(D) * 0.9 * K, { pal, life: 0.2, clear: 0.2 }));
  await C.tw(0.3, (k) => { g = r * 1.3 * (1 - k); C.o.position.lerpVectors(from, C.home, k); C.lunge(1 - k); if (hit) dFlash(C, pal[1], 0.5); });
  S.setDim(0, 3);
  await C.tw(Sg ? 0.5 : 0.32, (k, t) => { tint(C, COLD, 0.6 * (1 - t)); if (hit) { dFlash(C, pal[1], 0.4 * (1 - t)); shiver(C, 0.05 * (1 - t), t); if (Sg) D.c.obj.position.y = Math.sin(Math.PI * t) * 1.2; } }, ease.lin);
}

// ---------- Blizzard: a howling whiteout swallows the field ----------
export async function blizzard(C) {
  const S = C.S, A = C.A, D = C.D, Sg = C.surge, pal = Sg ? FP.glacier : FP.ice, ka = kOf(A), kd = kOf(D), K = Sg ? 1.4 : 1;
  surgeOn(C, pal, 0.5); S.setVig(0.5);
  const ch = Sg ? 0.55 : 0.45, blow = 0.4, rage = Sg ? 0.85 : 0.7, tail = Sg ? 0.55 : 0.4, all = ch + blow + rage + tail, lift = 0.5 * K;
  const F = frame(C, A, { ang: 0.8, pad: 0.9, top: 1 + lift, ground: true });
  C.play('charge', ch); snd('whoosh'); expr(C, A, 'determined');
  const dome = skyDome(S, all + 0.5, { pal: FP.storm, alpha: 0.75, inn: 0.4, out: 0.7, r: 40, pull: behind(F, A) + 1, fade: 0.35, floor: 1 });
  const fa = C.home.clone().setY(baseOf(A));
  frostGate(S, C.home, radOf(A) + 1.6 * K, ch + 0.8, { pal, spin: 3 });
  orbit(S, SP.flake, fa, 16 * K, radOf(A) + 1.6, { cols: ICEC, rise: bodyH(A) + 1, r1: 0.5, w: 11, life: ch + 0.1, over: 0.15, s: 0.22 * ka });
  spiral(S, fa, radOf(A) + 0.7, bodyH(A) + 1.5, ch + 0.3, { n: 4, pal, st: R.line, w: 0.1 * ka, spin: 12 });
  spiral(S, fa, radOf(A) + 0.9, bodyH(A) + 1.2, ch + 0.3, { n: 3, pal: FP.frost, st: R.air, w: 0.3 * ka, spin: 10, op: 0.5 });
  snowflake(S, scr(S, C.mid(), 0, 0.4, -radOf(A) - 0.8), sizeOf(A) * 1.3 * K, ch + 0.1, { pal, order: 6, pull: behind(F, A), spin: 3 });
  await C.tw(ch, (k) => { C.o.position.y = lift * k; C.lunge(-0.8 * k); flash(A, pal[2], 0.25 * k); tint(C, COLD, k * 0.8); S.shake(0.08 * k); }, ease.out);

  flash(A); C.play('shoot', 1.2); C.lunge(1.2); snd('whoosh'); snd('water');
  const rd = radOf(D) + 0.7, H = Math.max(4.5, bodyH(D) + 2.8) * K, fd = C.dh.clone();
  const F2 = duel(C, { ang: 0.28, top: 2.2 * K, extra: 0.6 * K, room: rd * 1.3, pitch: 0.08, fov: 46, drift: 0.4, pts: [fd.clone().setY(H * 0.9)] });
  dome.pull = behind(F2, A, D) + 3;
  const sd = facing(C), storm = blow + rage + 0.2;
  whiteout(S, storm + 0.4, { dir: sd, density: Sg ? 0.6 : 0.5, inn: 0.35, out: 0.5 });
  S.post({ blur: 0.4, flash: 0.12, col: 0xe0f4ff, at: C.mid() });
  S.grassWave(C.home, 16, 1.2);

  // gale: broad gusts and driven snow crossing the whole view
  const wind = F2.r.clone().setY(0).normalize().multiplyScalar(sd).lerp(C.dir, 0.4).normalize(), side = V(-wind.z, 0, wind.x), midF = C.at(C.dist / 2);
  const span = C.dist * 0.5 + 7;
  const gustAt = (y, z) => midF.clone().addScaledVector(wind, -span).addScaledVector(side, z).setY(y);
  for (let i = 0, n = Math.round(12 * K); i < n; i++) {
    const y = rand(0.4, H), z = rand(-4, 4), a = gustAt(y + 1, z), b = a.clone().addScaledVector(wind, span * 2).setY(Math.max(0.3, y - 0.8));
    const c1 = a.clone().lerp(b, 0.33).add(V(0, rand(-1, 1.5), 0)).addScaledVector(side, rand(-2, 2)), c2 = a.clone().lerp(b, 0.66).add(V(0, rand(-1, 1.5), 0)).addScaledVector(side, rand(-2, 2));
    const thin = i % 3 === 0;
    ribbon(S, bez3(a, c1, c2, b), { st: thin ? R.line : R.air, pal: thin ? pal : FP.frost, c2: 0xffffff, w: thin ? 0.06 : rand(0.35, 0.7) * K, life: rand(0.5, 0.7), delay: (i / n) * (storm - 0.4), win: 0.5, ease: ease.lin, n: 32, prof: PROF.leaf, op: thin ? 0.7 : 0.5 });
  }
  // the main torrent from attacker to target
  const a = mouthOf(C), b = C.target();
  for (let i = 0; i < 6; i++) {
    const e = b.clone().add(rdir(1.2 * kd)); e.y = Math.max(0.4, e.y);
    ribbon(S, helix(line(a, e), a, e, 0.3, (1.2 + (i % 3) * 0.5) * K, 0.8 + i * 0.12, i * 2.4, 12 + i), { st: i % 2 ? R.line : R.air, pal: i % 2 ? pal : FP.frost, c2: 0xffffff, op: i % 2 ? 0.9 : 0.6, w: (i % 2 ? 0.09 : 0.55) * K, life: blow + rage, n: 56, prof: PROF.leaf, fn: (r, k, t) => { r.b = ease.out(seg(t, 0, blow)); r.a = seg(k, 0.6, 1); r.ero = seg(k, 0.6, 1) * 0.7; } });
  }
  S.emit(storm, 150 * K, () => {
    const q = gustAt(rand(0.2, H + 2), rand(-5, 6)).addScaledVector(wind, rand(0, span)), v = wind.clone().multiplyScalar(rand(16, 26)); v.y = rand(-5, -1);
    const kind = rand();
    if (kind < 0.45) S.P.add(SH.spark, q, v, { c: 0xe8f6ff, c2: 0xa8d8ff, s: rand(0.03, 0.06), s1: 0.03, life: 0.6, str: 0.025, I: 0.5 });
    else if (kind < 0.8) sp(S, SP.snow, q, { v, c: 0xffffff, s: rand(0.06, 0.13), life: 0.7, wob: 20, I: 0.4 });
    else if (kind < 0.93) sp(S, SP.flake, q, { v: v.multiplyScalar(0.8), c: ICEC[Math.floor(rand(0, 3))], s: rand(0.15, 0.3), life: 0.8, spin: rand(-8, 8), wob: 15 });
    else sp(S, SP.fog, q.setY(rand(0.3, 2.5)), { v: v.multiplyScalar(0.6), c: 0xe4f0ff, s: 1.2, s1: 2.4, life: 0.9, a: 0.4, sx: 1.8, sy: 0.8 });
  });
  // hail riding the torrent
  const nh = cnt(22 * K), hail = Array.from({ length: nh }, () => ({ o: rdir(1), d: rand(0, storm - 0.4), t: rand(0.3, 0.45), s: rand(0.12, 0.3) * K, q: aim(rdir()) }));
  crystals(S, IG.chunk(), nh, { pal, life: storm + 0.1, edge: 0.008, fn: (items, f) => hail.forEach((h, i) => {
    const it = items[i], u = (f.t - h.d) / h.t; it.on = u > 0 && u < 1.3; if (!it.on) return;
    it.pos.lerpVectors(a, b, u).addScaledVector(h.o, 0.3 + u * 2.2 * K); it.pos.y = Math.max(0.15, it.pos.y + Math.sin(u * 3) * 0.5);
    it.quat.copy(h.q); it.scale.setScalar(h.s * Math.min(1, u * 5));
  }) });
  rime(S, midF, 8 * K, 3.4, { snow: 1, grow: 0.9, op: 0.55, pal: FP.frost });
  rime(S, C.dh, radOf(D) + 2.6 * K, 3.6, { grow: 0.8, pal });
  await C.tw(blow, (k, t) => { S.shake(0.15); C.o.position.copy(C.home).addScaledVector(C.dir, -0.4 * k).setY(lift); }, ease.out);

  const hit = strike(C), p = C.target(); impact(C, p, pal, 1.6); S.shake(0.9); snd('whoosh');
  const vl = rage + 0.35;
  vortex(S, fd, rd, H, vl, { pal: FP.frost, top: 2.1, spin: 2.2 });
  vortex(S, fd, rd * 0.75, H * 0.9, vl, { pal, top: 1.8, spin: 2.8, op: 0.7 });
  spiral(S, fd, rd, H, vl, { n: Sg ? 7 : 5, pals: [pal, FP.frost], st: R.line, w: 0.1 * K, r1: rd * 2.2, spin: 14, turns: 1.4 });
  spiral(S, fd, rd * 1.1, H, vl, { n: 3, pal: FP.frost, st: R.air, op: 0.6, w: 0.5 * K, r1: rd * 2.2, spin: 12, turns: 1.2 });
  orbit(S, SP.flake, fd, 26 * K, rd * 1.1, { cols: ICEC, rise: H, r1: 2, w: 10, life: vl * 0.8, over: 0.3, s: 0.26 * K });
  orbit(S, SP.hail, fd, 16 * K, rd * 1.2, { cols: ICEC, rise: H * 0.8, r1: 1.8, w: 12, life: vl * 0.8, over: 0.3, s: 0.14 * K, spin: 10 });
  iceBurst(S, p, 2.2 * kd * K, { pal, life: 0.35, n: 14 });
  wave(S, p, 3 * kd * K, { pal, life: 0.45 });
  // orbiting ice lances
  const nl = Sg ? 12 : 7;
  crystals(S, IG.shard(), nl, { pal, life: rage, fn: (items, f, k) => items.forEach((it, i) => {
    const an = (i / nl) * TAU + f.t * 9, rr = rd * (1.5 - 0.6 * ease.in(k)) + 0.3, y = 0.6 + ((i * 0.618) % 1) * (H * 0.55);
    it.pos.set(fd.x + Math.cos(an) * rr, lerp(y, D.cy, ease.in(k) * 0.7), fd.z + Math.sin(an) * rr);
    aim(_v.set(-Math.sin(an), 0.2, Math.cos(an)), an, it.quat); it.scale.setScalar(1.3 * K * pop(k * 4));
  }) });
  if (hit) entomb(C, rage, K, pal, { grow: rage * 0.8, n: 9 });
  else S.after(rage, () => shatter(S, p, 1.3 * kd, { pal }));
  if (Sg) {
    const big = crown(S, C.dh, rd + 1.8, 9, 5, { lean: 0.55, over: rage * 0.6 });
    spikes(S, big, rage + 0.3, { pal, brk: rage + 0.05, geo: IG.cluster() });
    S.after(rage + 0.05, () => { debris(S, p, 20, { from: big.map((s) => s.p.clone().addScaledVector(s.dir, s.len * 0.5)), s: 0.5, sp: 9, up: 5, pal, life: 1.3 }); S.post({ impact: 0.4, flash: 0.3, col: 0xd0f0ff, shock: 1, at: p }); groundRing(S, C.dh, 12, { pal, life: 0.7 }); });
    for (const s of [-1, 1]) vortex(S, C.at(C.dist * 0.75, s * 4), 0.8, 6, vl, { pal: FP.frost, top: 2.4, spin: 2.5 });
  }
  for (let i = 1; i < 4; i++) S.after((i * rage) / 4, () => { iceBurst(S, p.clone().add(rdir(0.7 * kd)), 1.1 * kd * K, { pal, life: 0.22, n: 9 }); chips(S, p, 8, 9, { dir: wind }); });
  await C.tw(rage, (k, t) => { S.shake(0.25 * K); if (hit) { D.c.wobble = 0.7; dFlash(C, pal[1], 0.25 + 0.25 * t); shiver(C, 0.04, t); } }, ease.lin);

  // the storm breaks
  snowflake(S, scr(S, p, 0, 0.8, -radOf(D) - 1.5), 3.2 * kd * K, 0.9, { pal, order: 6, pull: behind(F2, D), grow: 0.25, inn: 0.15, spin: 0.6, op: 0.8 });
  rays(S, p, 5 * K, 0.7, { pal, glow: 0.6 });
  fog(S, fd.clone().setY(0.4), 10, { r: rd, s: 1.6 * K, sp: 5, a: 0.5, l: 1.2 });
  for (let i = 0, N = cnt(24); i < N; i++) sp(S, i % 3 ? SP.snow : SP.flake, fd.clone().add(V(rand(-4, 4), rand(2, 5), rand(-4, 4))), { v: V(rand(-0.5, 0.5), -rand(1, 2), rand(-0.5, 0.5)), c: i % 3 ? 0xffffff : ICEC[i % 2], s: i % 3 ? 0.08 : 0.18, life: rand(1.2, 2), wob: 2, spin: 2, delay: rand(0, 0.4) });
  glints(S, p, 10, 2.5, { pal, over: 0.6 });
  S.setDim(0, 3);
  const from = C.o.position.clone();
  await C.tw(tail, (k, t) => { tint(C, COLD, 0.8 * (1 - t)); C.o.position.lerpVectors(from, C.home, ease.io(t)); C.lunge(1 - t); if (hit) { dFlash(C, pal[1], 0.4 * (1 - t)); D.c.obj.position.y = Math.sin(Math.PI * t) * (Sg ? 1.4 : 0.4); } }, ease.lin);
}
