import * as THREE from 'three';
import { snd, groundRing, star, flare, glowAt, cracks, groundPatch, sparks, dust, gather } from '../../../kit.js';
import { scr, tint } from '../../mind/core.js';
import { G, spr } from '../../mind/sprites.js';
import { E as ME, place, wave, seal, burst, glintLine, crackGlass, veil, glow, rays } from '../../mind/cards.js';
import { R, ribbon, bez, bez3, line, helix, basis } from '../../mind/ribbons.js';
import { lightColumn } from '../../mind/solids.js';
import { blaze, behind, sizeOf, radOf, bodyH, baseOf, flash, expr, frame, surgeOn, motes, shards, puffs, feed, scatter, twinkles } from '../../mind/common.js';
import { zaps, levitate, debris } from '../../earth/common.js';
import { DP } from './core.js';
import { O, D as SIG, sigil, orb, bloom, hexRing, gloom, dazzle } from './cards.js';
import { BM, stream, gloomHoop, crystal, plate, blast } from './forms.js';
import { V, TAU, cnt, seg, rdir, ease, clamp, lerp, rand, pop, duel, aheadOf, accel, kOf, hold, muzzle, land, surgeBlast, sustain, settle, toss, rush, spokes, wake, strand, pulses, quake } from './common.js';

const _v = V(), _q = new THREE.Quaternion(), Z = V(0, 0, 1);

// ---------- Aura Sphere: fighting spirit compressed into an unerring blue sphere ----------
function auraBall(C, at, r) {
  const life = 6;
  const S = C.S, st = { g: 0.01, at };
  const parts = [
    orb(S, O.aura, at, () => r * st.g, { pal: DP.aura, life }),
    glow(S, at, () => r * st.g * 3.2 + 0.01, life, { pal: DP.aura, glow: 0.6, out: 1 }),
    ...[0, 1].map((i) => ribbon(S, (u, out, rb) => {
      const an = u * 4.5 + rb.t * 16 * (i ? -1 : 1), rr = r * st.g * 1.35;
      out.set(Math.cos(an) * rr, Math.sin(an) * rr * 0.35, Math.sin(an) * rr).applyAxisAngle(Z, i ? 0.9 : -0.6);
      return out.applyAxisAngle(_v.set(0, 1, 0), rb.t * 3).add(at);
    }, { st: R.line, pal: DP.aura, c2: 0xffffff, w: r * 0.12, life, n: 32, I: 1, fn: (rb) => { rb.w = r * 0.14 * st.g; } })),
  ];
  st.kill = hold(C, ...parts.map((p) => (p.kill ? p : { kill: () => { p.dead = true; } })));
  return st;
}

export async function aurasphere(C) {
  const S = C.S, A = C.A, D = C.D, Sg = C.surge, K = Sg ? 1.5 : 1, ka = kOf(A, 0.9, 1.3), kd = kOf(D), pal = DP.aura;
  surgeOn(C, pal, 0.45);
  const r = 0.6 * ka * (Sg ? 1.3 : 1), ch = Sg ? 0.7 : 0.55;
  // held out at the fighter's side, between cupped hands
  const src = C.at(aheadOf(C) * 0.85 + r + 0.2, 0.35 * ka, Math.max(r + 0.3, baseOf(A) + bodyH(A) * 0.5));
  frame(C, A, { ang: 0.95, pad: 0.6, top: 0.8, lead: 0.5, pts: [src.clone().addScaledVector(C.dir, r * 2.2)] });
  C.play('charge', ch); expr(C, A, 'determined'); snd('surge');
  const ball = auraBall(C, src.clone(), r);
  blaze(S, A, radOf(A) + 0.4, bodyH(A) * 1.7, ch + 0.5, { pal, dark: 0.1, speed: 1.8 });
  feed(S, src, Sg ? 8 : 5, 2 * ka * K, ch, { pal, w: 0.08 * ka * K });
  gather(S, src, 36 * K, 2.6 * ka * K, { pal, over: ch * 0.6 });
  for (let i = 0; i < 2; i++) wave(S, src, r, { pal, r0: 3, ease: ease.in, life: 0.25, delay: i * 0.13, w: 0.04 });
  levitate(S, C.home, radOf(A), ch + 0.3, { n: 10 * K });
  dust(S, C.home, 6, { r: radOf(A), sp: 3, s: 0.45 });
  await C.tw(ch, (k, t) => { ball.g = ease.out(t); C.o.position.copy(C.home).addScaledVector(C.dir, -0.35 * k); C.o.rotation.y = C.rot0.y + 0.35 * k; C.lunge(-0.6 * k); flash(A, pal[1], 0.2 * k); S.shake(0.07 * k); S.light(src, pal[1], 100 * k); }, ease.out);
  flash(A); C.play('shoot', 0.7); C.lunge(1.3); snd('whoosh'); snd('water');

  duel(C, 2.2 * K, { ang: 0.35, top: Sg ? 3 : 1.5, extra: Sg ? 1 : 0.4, drift: 0.6 });
  const b = C.front(0.3), fly = 0.36;
  const path = bez(src.clone(), src.clone().lerp(b, 0.5).add(V(0.8, 0.5, 0)), b);
  const shoot = (bl, pth, rr) => {
    wake(S, pth, fly, { ease: accel, len: 0.7, st: R.beam, pal, w: rr * 1.05, I: 0.6 });
    for (let i = 0; i < 3; i++) wake(S, helix(pth, pth(0, V()), b, rr * 0.6, rr * 1.5, 2, (i / 3) * TAU, 14), fly, { ease: accel, len: 0.8, st: R.line, pal, c2: 0xffffff, w: rr * 0.16 });
    for (let i = 1; i < 4; i++) S.after((i / 4) * fly, () => wave(S, bl.at.clone(), rr * 2.4, { pal, face: C.dir, life: 0.3, w: 0.04 }));
  };
  shoot(ball, path, r);
  const extra = [];
  if (Sg) for (const sd of [-1, 1]) {
    const s0 = src.clone().add(V(sd * 1.5, 1.5, 0)), p2 = bez3(s0, C.at(C.dist * 0.3, sd * 5, 5), C.at(C.dist * 0.7, sd * 4, 3), b.clone());
    const bl = auraBall(C, s0.clone(), r * 0.55); bl.g = 1; shoot(bl, p2, r * 0.55); extra.push([bl, p2]);
  }
  S.emit(fly, 70, () => motes(S, ball.at, 1.2, 2, pal, { r, s: 0.2 * K, life: 0.45 }));
  wave(S, src, 2 * ka, { pal, face: C.dir, life: 0.35 });
  S.post({ blur: 0.4, at: b });
  const y0 = C.o.rotation.y;
  await C.tw(fly, (k, t) => { path(k, ball.at); for (const [bl, p2] of extra) p2(k, bl.at); const e = ease.out(seg(t, 0, 0.5)); C.o.rotation.y = lerp(y0, C.rot0.y - 0.2, e); C.o.position.copy(C.home).addScaledVector(C.dir, lerp(-0.35, 0.4, e)); }, accel);
  ball.kill(); extra.forEach(([bl]) => bl.kill());

  const p = C.target(), KR = kd * K, hit = land(C, p, pal, 1.6);
  S.post({ flash: Sg ? 0.3 : 0.18, col: 0x90d0ff, blur: 0.5, ab: 0.6, shock: 0.9, at: p }); S.shake(0.9);
  burst(S, p, 2 * KR, { pal, life: 0.3 });
  blast(S, C.dh, 2.8 * KR, { pal, dome: true, life: 0.75 });
  pulses(S, p, 2, 0.1, 3 * KR, [pal]);
  spokes(S, p, 12, 1 * KR, 3.8 * KR, pal, { w: 0.1 });
  quake(S, C.dh, 5 * K, pal);
  sparks(S, p, 36 * K, 18 * K, { pal, g: 3, l: 1.3 });
  motes(S, p, 18 * K, 10 * KR, pal, { s: 0.22, life: 0.8 });
  debris(S, C.dh.clone().setY(0.3), 8 * K, 6, { s: 0.13 });
  dust(S, C.dh, 10, { r: 1.5 * KR, sp: 6, s: 0.6 * KR });
  cracks(S, C.dh, 3 * K, { pal, glow: 2 });
  glowAt(S, C.dh, 6 * K, { pal, ground: true, life: 0.9, glow: 0.7 });
  surgeBlast(C, pal);
  S.after(0.25, () => S.setDim(0, 3));
  const from = C.o.position.clone(), y1 = C.o.rotation.y;
  await C.tw(Sg ? 0.7 : 0.5, (k, t) => { C.o.position.lerpVectors(from, C.home, ease.io(t)); C.o.rotation.y = lerp(y1, C.rot0.y, ease.io(t)); C.lunge(1 - t); toss(C, hit, Sg ? 1.5 : 0.5, t * 1.3); }, ease.lin);
}

// ---------- Dark Pulse: a torrent of interlocked rings of malice ----------
export async function darkpulse(C) {
  const S = C.S, A = C.A, D = C.D, Sg = C.surge, K = Sg ? 1.45 : 1, ka = kOf(A, 0.9, 1.3), kd = kOf(D), pal = DP.dark, hot = DP.hex;
  surgeOn(C, hot, 0.55); S.setVig(0.5);
  frame(C, A, { ang: 0.9, pad: Sg ? 0.9 : 0.65, lead: 0.6 * ka, top: 0.4 });
  const ch = Sg ? 0.6 : 0.45; C.play('charge', ch); expr(C, A, 'determined'); snd('psychic');
  const r = 0.7 * ka * (Sg ? 1.25 : 1), src = muzzle(C, 0.5 * ka + r * 0.6); let g = 0.01;
  const drop = hold(C, orb(S, O.void, src, () => g, { pal, glow: 1.1 }));
  blaze(S, A, radOf(A) + 0.4, bodyH(A) * 1.6, ch + 1.1, { follow: true, pal: [0x0c0614, 0x4a1458, 0xd0307c, 0], speed: 1.4 });
  groundPatch(S, C.home, radOf(A) + 1.8 * K, [0x12081c, 0x2a1038, 0, 0], { a: 0.7, life: 2.2 });
  feed(S, src(), Sg ? 8 : 5, 2.2 * ka * K, ch, { pal, st: R.smoke, w: 0.22 * ka * K });
  for (let i = 0; i < 2; i++) gloom(S, src, r, { pal, r0: 3.5, ease: ease.in, life: 0.3, delay: i * 0.14, brk: 0 });
  puffs(S, C.home.clone().setY(0.3), 8, { r: radOf(A), s: 0.7 * ka, c: 0x24102e, over: 0.4, a: 0.55 });
  await C.windup(ch, 0.4, (k) => { g = r * 0.8 * k; flash(A, hot[1], 0.15 * k); tint(C, 0xd0b0d8, k * 0.6); });
  flash(A); C.play('shoot', 1); C.lunge(1.2); snd('psychic'); snd('whoosh');
  const F = duel(C, 1.8 * K, { ang: 0.4, top: Sg ? 2.5 : 1, extra: Sg ? 1.3 : 0.6, recoil: 0.7 });

  const dur = Sg ? 0.95 : 0.75, travel = 0.22, b = C.front(0.1), a0 = src().clone(), { X, Y, T } = basis(a0, b);
  stream(S, BM.gloom, src, b, r * 0.4, dur, { pal, travel, r0: 0.6, flare: 0.8, lump: 0.8 });
  // chain of rings, each link turned against the last
  const chain = (from, to, rr, n, d0 = 0) => {
    const B = basis(from, to), face = _q.setFromUnitVectors(Z, B.T).clone();
    for (let i = 0; i < n; i++) {
      const tilt = new THREE.Quaternion().setFromAxisAngle(i % 2 ? B.X : B.Y, 1.05).multiply(face);
      gloomHoop(S, { pal, life: dur, delay: d0, fn: (f) => {
        const t = f.t - d0, u = (t * 2.2 + i / n) % 1, head = seg(t, 0, travel), tailU = seg(t, dur - 0.2, dur);
        f.mesh.visible = u <= head && u >= tailU;
        f.mesh.position.lerpVectors(from, to, u); f.mesh.quaternion.copy(tilt); f.mesh.rotateZ(t * 6);
        f.mesh.scale.setScalar(rr * (0.55 + 0.75 * u) * Math.min(1, u * 6) + 0.01); f.ero = seg(u, 0.85, 1) * 0.8;
      } });
    }
  };
  chain(a0, b, r, Sg ? 8 : 7);
  for (let i = 0; i < 2; i++) strand(S, helix(line(a0, b), a0, b, r * 0.6, r * 1.7, 1.5, i * Math.PI, -10), dur, { travel, st: i ? R.smoke : R.line, pal: i ? pal : hot, w: (i ? 0.25 : 0.07) * K });
  if (Sg) chain(a0.clone().add(V(-1, 3, 0)), b, r * 0.55, 5, 0.1);
  S.emit(dur, 30 * K, () => { const q = a0.clone().lerp(b, rand(0.1, 0.95)).addScaledVector(Y, rand(-1, 1) * r); spr(S, G.puff, q, { v: rdir(1.5).addScaledVector(T, 3), c: 0x24102e, s: 0.3 * K, s1: 0.7 * K, life: 0.5, shrink: false, fade: 0.6, a: 0.5, I: 0.1 }); });
  rush(S, src, b, r, dur, hot, 30);
  S.post({ ab: 0.5, blur: 0.3, at: a0 });
  await C.wait(travel);
  const p = C.target(), KR = kd * K; land(C, p, hot, 1.4); S.shake(0.6);
  veil(S, scr(S, p, 0, 0.3, -radOf(D) - 1), 4 * KR, dur + 0.3, { pal, alpha: 0.7, glow: 0.6, inn: 0.1, pull: behind(F, D) });
  bloom(S, O.void, p, 1.5 * KR, { pal, life: 0.45 });
  const n = Math.floor((dur - travel) / 0.13);
  for (let i = 0; i < n; i++) S.after(i * 0.13, () => {
    gloom(S, p, (1.6 + (i % 3) * 0.4) * KR, { pal, life: 0.45, w: 0.06 });
    shards(S, b, 4, 9 * KR, hot, { cols: [0x2a1038, hot[1]], s: 0.18 * KR, life: 0.5 });
    if (i % 2 === 0) zaps(S, p, 2, 2 * KR, { pal: [0x801050, 0xff4090], w: 0.05 });
  });
  groundPatch(S, C.dh, 3 * KR, [0x12081c, 0x2a1038, 0, 0], { a: 0.75, life: 2.4 });
  blaze(S, D, radOf(D) + 0.6 * K, bodyH(D) * 1.8 * K, dur + 0.3, { pal: [0x0c0614, 0x4a1458, 0xd0307c, 0], speed: 1.8 });
  if (Sg) { surgeBlast(C, hot, pal, { column: false, st: R.smoke }); for (let i = 0; i < 3; i++) gloom(S, C.dh, 5 + i * 2, { pal, face: 'ground', order: 4, life: 0.7, delay: i * 0.12 }); }
  await sustain(C, dur - travel, { col: hot[1], shake: 0.2, fn: () => { g = r * 0.85; } });
  puffs(S, p.clone().setY(0.4), 10 * K, { r: radOf(D), s: 0.8 * KR, h: bodyH(D) * 0.6, sp: 2.5, c: 0x24102e, a: 0.55 });
  S.setDim(0, 4);
  await settle(C, 0.3, (k) => { g = r * 0.85 * (1 - k); tint(C, 0xd0b0d8, 0.6 * (1 - k)); });
  drop();
}

// ---------- Flash Cannon: light gathered by orbiting steel mirrors and fired as one lance ----------
export async function flashcannon(C) {
  const S = C.S, A = C.A, D = C.D, Sg = C.surge, K = Sg ? 1.5 : 1, ka = kOf(A, 0.9, 1.3), kd = kOf(D), pal = DP.steel;
  surgeOn(C, pal, 0.5);
  const r = 0.48 * ka * K, ch = Sg ? 0.7 : 0.55, dur = Sg ? 0.9 : 0.7, travel = 0.1;
  const src = muzzle(C, 0.6 * ka + r);
  frame(C, A, { ang: 1.0, pad: 0.6, lead: 1 * ka, top: 0.5, wide: 0.5 });
  C.play('charge', ch); expr(C, A, 'determined'); snd('electric');
  const st = { g: 0.01, open: 0, hot: 0, spin: 0 };
  const core = orb(S, O.chrome, src, () => r * 1.1 * st.g, { pal, throb: 0.01, tick: (f) => { f.A.y = st.hot; } });
  const parts = [core, glow(S, src, () => r * 3 * st.g * (0.5 + st.hot) + 0.01, 6, { pal, glow: 0.5, out: 1 })];
  const { X, Y, T } = basis(V(), C.dir);
  const np = Sg ? 8 : 6;
  for (let i = 0; i < np; i++) parts.push(plate(S, { pal, life: 6, fn: (f) => {
    const an = (i / np) * TAU + st.spin, out = _v.copy(X).multiplyScalar(Math.cos(an)).addScaledVector(Y, Math.sin(an));
    f.mesh.position.copy(src()).addScaledVector(out, r * (2.2 + 2.5 * (1 - st.open))).addScaledVector(T, -r * 0.3);
    f.mesh.scale.setScalar(Math.max(0.001, r * 0.95 * st.open));
    // long axis radial, face tilted toward the beam
    const m = _m.lookAt(V0, _w.copy(T).addScaledVector(out, -0.9), out); f.mesh.quaternion.setFromRotationMatrix(m);
    f.A.y = st.hot * 0.2;
  } }));
  for (let i = 0; i < 2; i++) parts.push(sigil(S, SIG.hex, { pal, life: 6, z: 0.035, w: 0.18, order: 16, fn: (f) => {
    const e = pop(seg(st.open, i * 0.3, 0.7 + i * 0.3));
    place(S, f.mesh, src().addScaledVector(T, r * (1.8 + i * 2)), T, st.spin * (i % 2 ? -1 : 1));
    f.mesh.scale.setScalar(Math.max(0.001, r * (3 - i * 0.8) * e));
  } }));
  const drop = hold(C, ...parts);
  gather(S, src, 40 * K, 3 * ka * K, { pal: [0, 0xc0d8ff, 0xffffff], over: ch * 0.6, s: 0.05 });
  feed(S, src(), 6, 2.4 * ka * K, ch, { pal, w: 0.07 * ka });
  await C.tw(ch, (k, t) => { st.open = ease.out(seg(t, 0, 0.6)); st.g = ease.out(seg(t, 0.1, 0.8)); st.hot = seg(t, 0.4, 1); st.spin += 0.02 + t * 0.12; C.o.position.copy(C.home).addScaledVector(C.dir, -0.4 * k); C.lunge(-k); flash(A, 0xd0e4ff, 0.25 * k); }, ease.lin);
  glintLine(S, src(), 3 * ka * K, { pal, life: 0.25, h: 0.1 });
  flash(A); C.play('shoot', 1); C.lunge(1.2); snd('electric'); snd('bighit');
  duel(C, 1.8 * K, { ang: 0.45, top: Sg ? 2.5 : 1, extra: Sg ? 1.4 : 0.7, recoil: 0.9 });
  const b = C.front(0.1), a0 = src().clone();
  stream(S, BM.steel, src, b, r, dur, { pal, travel, r0: 0.7, flare: 0.25, pulse: 0.04, kick: 0.9 });
  stream(S, BM.sheath, src, b, r * 1.6, dur, { pal, travel, r0: 0.7, flare: 0.3, speed: 1.5, op: 0.5, glow: 0.5 });
  for (let i = 0; i < 2; i++) { const an = i * Math.PI + 1.57, B = basis(a0, b), o = B.X.clone().multiplyScalar(Math.cos(an) * r * 1.5).addScaledVector(B.Y, Math.sin(an) * r * 1.5); strand(S, line(a0.clone().add(o), b.clone().addScaledVector(o, 1.3)), dur, { travel, pal, c2: 0xffffff, w: 0.05 * K, n: 8 }); }
  const T2 = b.clone().sub(a0).normalize();
  for (let i = 0; i < 3; i++) hexRing(S, a0.clone().lerp(b, 0.35 + i * 0.2), r * (2.2 + i * 0.4), { pal, face: T2, life: 0.4, delay: i * 0.06, spin: 1, w: 0.05 });
  for (let i = 0; i < 2; i++) hexRing(S, a0.clone().lerp(b, 0.45 + i * 0.25), r * 2.6, { pal, face: T2, life: 0.4, delay: 0.32 + i * 0.1, spin: -1 });
  if (Sg) for (let i = 0; i < 3; i++) { // satellite lances
    const an = (i / 2) * Math.PI, s0 = a0.clone().addScaledVector(X, Math.cos(an) * 3).add(V(0, 0.8 + Math.sin(an) * 2.4, 0)); s0.y = Math.max(0.8, s0.y);
    hexRing(S, s0, 1.2, { pal, face: T2, life: dur, r0: 0.8, fill: 0.3 });
    stream(S, BM.steel, s0, b, r * 0.35, dur - 0.2, { pal, travel, delay: 0.1 + i * 0.04, r0: 0.8 });
  }
  rush(S, src, b, r, dur, pal, 50);
  S.post({ flash: Sg ? 0.25 : 0.15, col: 0xe0f0ff, blur: 0.4, at: a0 });
  glintLine(S, a0, 4 * K, { pal, life: 0.35, h: 0.1 });
  glowAt(S, C.at(C.dist / 2), 7 * K, { pal, ground: true, life: dur + 0.3, glow: 0.5 });
  await C.wait(travel);
  const p = C.target(), KR = kd * K; land(C, p, pal, 1.5); S.shake(0.7);
  star(S, b, 1.8 * KR, { pal, life: 0.25, n: 12 });
  glintLine(S, p, 5 * KR, { pal, life: 0.4, h: 0.1 });
  glow(S, p, 2.4 * KR, dur, { pal, glow: 0.5, out: 0.6 });
  const n = Math.floor((dur - travel) / 0.18);
  for (let i = 0; i < n; i++) S.after(i * 0.18, () => {
    hexRing(S, p, (1.8 + (i % 3) * 0.6) * KR, { pal, life: 0.4, roll: i * 0.5, spin: 0.6, w: 0.05 });
    sparks(S, b, 12, 16, { pal: [0, 0xffd890, 0xffffff], dir: C.dir.clone().negate(), spread: 1.2, g: 10, l: 1.3 });
    shards(S, p, 4, 10 * KR, pal, { s: 0.18 * KR });
  });
  groundRing(S, C.dh, 4.5 * K, { pal, life: 0.5 });
  surgeBlast(C, pal);
  await sustain(C, dur - travel, { col: 0xc0dcff, back: 0.8, shake: 0.18, fn: () => { st.spin += 0.15; } });
  crackGlass(S, scr(S, p, 0, 0, radOf(D)), 2 * KR, { pal: [0, pal[1], pal[2], 0xffffff], life: 0.4, clear: 0.35 });
  shards(S, p, 16 * K, 9, pal, { s: 0.18 * KR, r: 0.8 });
  flare(S, p, 2 * KR, { pal, life: 0.3, sx: 1.6 });
  S.setDim(0, 4);
  await settle(C, 0.3, (k) => { st.g = 1 - k; st.open = 1 - k; st.hot = 1 - k; });
  drop();
}
const _m = new THREE.Matrix4(), _w = V(), V0 = V();

// ---------- Dazzling Gleam: the user erupts in a blinding prismatic starburst ----------
const PRISM = [0xff60b8, 0xffc040, 0x60e0ff, 0xa070ff, 0x70f0a0];
const PPALS = PRISM.map((c) => [c, c, 0xfff0fa, 0xffffff]);
export async function dazzlinggleam(C) {
  const S = C.S, A = C.A, D = C.D, Sg = C.surge, K = Sg ? 1.4 : 1, ka = kOf(A), kd = kOf(D), pal = DP.gleam;
  surgeOn(C, pal, 0.6);
  const ch = Sg ? 0.65 : 0.5, lift = 0.5 * K, sz = sizeOf(A);
  const F = frame(C, A, { ang: 0.6, pad: 0.8, top: lift + 0.4, ground: true, push: 0.12 });
  C.play('charge', ch); expr(C, A, 'happy'); snd('heal');
  const c0 = C.mid().add(V(0, lift, 0));
  feed(S, c0, Sg ? 10 : 7, sz * 1.6, ch, { pals: PPALS, w: 0.1 * ka });
  for (let i = 0; i < 5; i++) gather(S, c0, 6, sz * 1.5, { pal: PPALS[i], over: ch * 0.6 });
  seal(S, C.home, radOf(A) + 1.2 * K, ch + 1, { kind: ME.lotus, pal, glow: 1 });
  // gemstones circling in
    for (let i = 0, n = Sg ? 8 : 5; i < n; i++) crystal(S, { pal: [PRISM[i % 5], PRISM[i % 5], 0xffe0f4, 0xffffff], life: ch + 0.05, glow: 1, fn: (f, k) => {
    const an = (i / n) * TAU + f.t * 7, d = lerp(sz * 1.3, sz * 0.3, ease.in(k));
    f.mesh.position.copy(scr(S, C.mid(), Math.cos(an) * d, Math.sin(an) * d * 0.8, 0.3)); f.mesh.rotation.set(0.3, f.t * 8 + i, an - Math.PI / 2);
    f.mesh.scale.setScalar(0.6 * ka * pop(k * 3) + 0.001);
  } });
  const back0 = scr(S, c0, 0, 0, -radOf(A) - 0.6);
  let g = 0;
  hold(C, sigil(S, SIG.dazzle, { pal, life: ch + 0.02, order: 7, pull: behind(F, A), fn: (f) => { place(S, f.mesh, back0, 'cam', f.t); f.mesh.scale.setScalar(sz * (0.4 + g * 0.9) + 0.01); f.op = g; } }));
  await C.tw(ch, (k, t) => { g = k; C.o.position.y = lift * k; flash(A, 0xffd0f0, 0.3 * t * t); C.lunge(-0.5 * k); }, ease.out);

  // release
  expr(C, A, 'determined'); C.play('shoot', 0.9); snd('psychic'); snd('badge');
  const c = C.mid(), big = clamp(sz * 2.4, 4, 6.5) * K;
  const F2 = duel(C, 1.8 * K, { ang: 0.2, top: Sg ? 3.5 : 2.2, topA: lift + 1.5, extra: 0.6, drift: 0, pts: [C.home.clone().addScaledVector(C.dir, -big * 0.55).setY(c.y), c.clone().setY(c.y + big * 0.7)] });
  const pull = behind(F2, A, D) + 1, shine = Sg ? 0.9 : 0.7;
  S.post({ flash: Sg ? 0.4 : 0.28, col: 0xffd8f4, ab: 0.6, blur: 0.4, shock: 0.7, at: c });
  const back = scr(S, c, 0, 0, -radOf(A) - 1);
  sigil(S, SIG.dazzle, { pal, life: shine + 0.3, order: 6, pull, glow: 1.1, z: 3, fn: (f, k) => { place(S, f.mesh, back, 'cam', f.t * 0.6); f.mesh.scale.setScalar(big * (0.3 + 0.7 * ease.out(seg(k, 0, 0.25))) * (1 + Math.sin(f.t * 20) * 0.04)); f.A.y = ease.in(seg(k, 0.6, 1)); f.op = 1 - seg(k, 0.8, 1); } });
  rays(S, back, big * 1.3, shine + 0.3, { pal, glow: 1, pull, order: 5 });
  dazzle(S, scr(S, c, 0, 0, radOf(A)), sz * 1.3, { pal, life: 0.4 });
  glintLine(S, c, big * 1.6, { pal, life: 0.5, h: 0.08 });
  for (let i = 0; i < 3; i++) wave(S, c, C.dist * (0.6 + i * 0.2), { pal, hue: 0.01 + i * 0.3, life: 0.6, delay: i * 0.1, w: 0.018, r0: 0.1, brk: 0.4, op: 0.75 });
  quake(S, C.home, 9 * K, pal, 3);
  // lances of coloured light sweep over the target
  const p = C.target(), nl = Sg ? 12 : 8;
  for (let i = 0; i < nl; i++) {
    const m = i / (nl - 1) - 0.5, e = p.clone().addScaledVector(C.dir, 3).add(V(rand(-1, 1), m * 5 * K, 0)); e.y = Math.max(0.2, e.y);
    ribbon(S, line(c, e), { st: i % 2 ? R.line : R.beam, pal: PPALS[i % 5], w: (i % 2 ? 0.12 : 0.3) * K, life: 0.45, delay: (i % 4) * 0.05 + (i > 7 ? 0.2 : 0), win: 0.8, n: 8, I: 0.9 });
  }
  for (let i = 0, N = cnt(30 * K); i < N; i++) {
    const e = p.clone().add(rdir(2.5 * K)).addScaledVector(C.dir, 1.5), s0 = rand(0.2, 0.4) * K;
    spr(S, i % 3 ? G.glint : G.star, c, { c: PRISM[i % 5], life: 0.4, delay: rand(0, 0.3), I: 1.2, fn: (s, k) => { s.p.lerpVectors(c, e, k); s.size = s0 * Math.sin(Math.PI * k); s.rot = k * 5; } });
  }
  glowAt(S, C.at(C.dist / 2), 10 * K, { pal, ground: true, life: shine + 0.4, glow: 0.7 });
  await C.tw(0.2, (k) => { flash(A, 0xffe0f4, 0.4); S.light(c, pal[1], 200); }, ease.lin);

  const KR = kd * K, hit = land(C, p, pal, 1.4);
  dazzle(S, p, 2.8 * KR, { pal, life: 0.6 });
  for (let i = 0; i < (Sg ? 6 : 3); i++) S.after(0.12 + i * 0.1, () => { const q = p.clone().add(rdir(1.3 * KR)); q.y = Math.max(0.6, q.y); dazzle(S, q, 1.3 * KR, { pal: PPALS[i % 5], life: 0.4 }); flare(S, q, 1.2 * KR, { pal: PPALS[(i + 2) % 5], life: 0.3 }); });
  pulses(S, p, 3, 0.1, 2.6 * KR, [pal], { hue: 0.3 });
  scatter(S, G.star, p, 12 * K, 10 * KR, { cols: PRISM, s: 0.26 * KR, life: 0.9, spin: 6, I: 1 });
  scatter(S, G.heart, p, 5 * K, 7 * KR, { cols: [0xff70b8, 0xffa0d8], s: 0.26 * KR, life: 0.9 });
  shards(S, p, 16 * K, 11 * KR, pal, { cols: PRISM, s: 0.2 * KR, g: 3 });
  twinkles(S, p, 24 * K, 2.6 * KR, PRISM, { over: 0.8, s: 0.4 });
  if (Sg) { lightColumn(S, C.dh, 1.6, 14, 1.2, { pal }); surgeBlast(C, pal, PPALS[2], { column: false, st: R.prism }); }
  S.after(0.3, () => S.setDim(0, 3));
  await C.tw(shine, (k, t) => {
    flash(A, PRISM[Math.floor(t * 10) % 5], 0.35 * (1 - t)); C.o.position.y = lift * (1 - ease.io(seg(t, 0.4, 1)));
    if (hit) { D.c.wobble = 0.7; toss(C, hit, Sg ? 1.4 : 0.35, t * 1.4); }
  }, ease.lin);
}
