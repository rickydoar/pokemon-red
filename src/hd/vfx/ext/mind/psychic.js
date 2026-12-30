import { V, TAU, cnt, seg, rdir, ease, clamp, lerp, rand, SH } from '../../stage.js';
import { snd, groundRing, star, flare, glowAt, cracks, sparks, dust, gather } from '../../kit.js';
import { MP, scr, tint } from './core.js';
import { G } from './sprites.js';
import { K as CARD, E, card, emblem, place, wave, arcs, ripples, seal, glintLine, glow, rays } from './cards.js';
import { R, PROF, ribbon, bez3, line, helix, basis } from './ribbons.js';
import { hoop, shell, orb, beam, lightColumn } from './solids.js';
import { ghostSource } from './ghost.js';
import { blaze, strike, behind, topOf, mouthOf, sizeOf, scaleOf, radOf, spanOf, bodyH, baseOf, flash, expr, onEnd, frame, two, surgeOn, impact, buff, motes, shards, orbiters, spiral, feed, dizzy, twinkles } from './common.js';

const brow = (C) => mouthOf(C).add(V(0, bodyH(C.A) * 0.18, 0));
const SPEC = [0xff4cb0, 0xa060ff, 0x4c90ff, 0x50e8f0, 0xffc040];
const _v = V();

// ---------- Confusion: a telekinetic grip lifts, wrings and slams the target ----------
export async function confusion(C) {
  const S = C.S, A = C.A, D = C.D, Sg = C.surge, pal = MP.psy, pal2 = MP.psy2;
  const ka = scaleOf(A), kd = scaleOf(D), K = Sg ? 1.6 : 1;
  surgeOn(C, pal, 0.35);
  frame(C, A, { ang: 0.7, pad: Sg ? 0.9 : 0.65, roll: 0.04, ground: true });
  const ch = Sg ? 0.6 : 0.42; C.play('charge', ch); expr(C, A, 'determined'); snd('psychic');
  const lift = (Sg ? 0.8 : 0.3) * Math.min(ka, 1.3);
  flare(S, brow(C), 0.7 * ka, { pal, life: 0.3, glow: 1 });
  ripples(S, () => brow(C), 1.2 * ka * K, ch + 0.1, { pal, n: 3.5, speed: 3, depthTest: false, order: 26, op: 0.7 });
  blaze(S, A, radOf(A) + 0.2, bodyH(A) * 1.6, ch + 0.15, { follow: true, pal, dark: 0, speed: 1.4 });
  feed(S, C.mid(), Sg ? 8 : 4, 2 * ka * K, ch, { pals: [pal, pal2], w: 0.1 * ka });
  seal(S, C.home, radOf(A) + 0.9 * K, ch + 0.5, { pal, spin: 3 });
  await C.tw(ch, (k) => { C.o.position.y = lift * k; flash(A, pal[1], 0.22 * k); tint(C, 0xe8c8ff, k * (Sg ? 0.8 : 0.5)); C.lunge(-0.5 * k); }, ease.out);

  const hold = Sg ? 0.85 : 0.62, up = (Sg ? 2.4 : 0.9) * clamp(kd, 0.9, 1.25);
  const R0 = Math.max(radOf(D) * 1.2, bodyH(D) * 0.66) + 0.15;
  const F = frame(C, D, { ground: true, ang: 0.85, pad: 0.75, top: up + (Sg ? 1.6 : 0.5), wide: Sg ? 1.5 : 0.3, roll: -0.05 });
  flash(A); C.o.position.y = 0; C.lunge(0); expr(C, A, null);
  const o = D.c.obj, ctr = () => C.mid(D);
  C.dFlash = true; expr(C, D, 'dizzy');
  const st = { r: 0.3, sq: 0 };
  const parts = [];
  parts.push(shell(S, { pal, life: hold + 0.2, x: 0.05, glow: 1, fn: (f) => {
    f.mesh.position.copy(ctr()); const w = Math.sin(f.t * 20) * 0.06, s = R0 * st.r;
    f.mesh.scale.set(s * (1 + w - st.sq * 0.3), s * (1 - w + st.sq * 0.25), s * (1 + w - st.sq * 0.3));
  } }));
  for (let i = 0; i < (Sg ? 3 : 2); i++) parts.push(hoop(S, { pal: i % 2 ? pal2 : pal, life: hold + 0.2, th: 0.03, glow: 1.1, fn: (f) => {
    f.mesh.position.copy(ctr()); f.mesh.scale.setScalar(R0 * st.r * (1.18 + i * 0.16) * (1 - st.sq * 0.2)); f.mesh.rotation.set(1.25 + i * 0.5 + Math.sin(f.t * 3 + i) * 0.3, f.t * (i % 2 ? -5 : 5) + i * 2, 0.4 * (i ? -1 : 1));
  } }));
  parts.push(ripples(S, () => scr(S, ctr(), 0, 0, -R0), R0 * 2.3 * (Sg ? 1.4 : 1), hold + 0.2, { pal: pal2, n: 4, speed: -3, order: 6, op: 0.7, pull: behind(F, D) }));
  seal(S, C.dh, R0 * 1.5 * K, hold + 0.7, { pal: pal2, spin: -4, n: 5 });
  if (Sg) seal(S, C.dh.clone().setY(topOf(D) + up + 1.2), R0 * 2.4, hold + 0.8, { pal, spin: 5, n: 8, face: V(0, 1, 0), order: 10, glow: 1.2 });
  // telekinetic tethers from the seal on the floor
  for (let i = 0; i < (Sg ? 6 : 3); i++) {
    const a0 = (i / (Sg ? 6 : 3)) * TAU;
    ribbon(S, (u, out, r) => { const c = ctr(), an = a0 + u * 3 + r.t * 6, rr = lerp(R0 * 1.4, R0 * 0.9, u); return out.set(c.x + Math.cos(an) * rr, lerp(0.1, c.y, u), c.z + Math.sin(an) * rr); },
      { st: R.line, pal: i % 2 ? pal2 : pal, w: 0.09 * kd, life: hold, prof: PROF.leaf, fn: (r, k) => { r.b = ease.out(seg(k, 0, 0.4)); r.a = seg(k, 0.7, 1); } });
  }
  for (let i = 0; i < 3; i++) arcs(S, ctr, R0 * 0.9, { pal: i % 2 ? pal2 : pal, life: 0.45, delay: i * 0.15, r0: 2.2, ease: ease.in, spin: 6, w: 0.05 });
  orbiters(S, G.mote, ctr, 16 * K, R0 * 1.8, { cols: [pal[1], pal2[2]], y: -R0 * 0.6, jit: R0 * 1.2, rise: 0.5, r1: 0.4, w: 8, life: hold * 0.8, s: 0.18 * kd });
  const r0 = C.drot0;
  await C.tw(hold, (k, t) => {
    st.r = 0.3 + 0.7 * ease.back(seg(t, 0, 0.35)); st.sq = ease.in(seg(t, 0.65, 1));
    o.position.y = up * ease.out(seg(t, 0, 0.6)) + Math.sin(t * 30) * 0.05 * t;
    o.rotation.z = r0.z + Math.sin(t * 14) * 0.2 * t; if (Sg) o.rotation.y = r0.y + ease.io(t) * TAU * 2;
    const q = 1 + Math.sin(t * 26) * 0.05 - st.sq * 0.12; o.scale.set(D.s * q, D.s * (2 - q), D.s * q);
    flash(D, pal[1], 0.25 + Math.sin(t * 30) * 0.12); S.light(ctr(), pal[1], 80);
  }, ease.lin);
  const y0 = o.position.y, z0 = o.rotation.z;
  await C.tw(0.1, (k) => { o.position.y = y0 * (1 - k); o.rotation.z = lerp(z0, r0.z, k); st.r = 1 - k * 0.5; }, ease.in);
  o.scale.setScalar(D.s); o.rotation.copy(r0); parts.forEach((f) => f.kill());
  const p = C.target(), hit = strike(C); impact(C, p, pal, 1.1);
  star(S, p, 1.2 * kd * K, { pal, life: 0.22, glow: 0.7 });
  ripples(S, p, R0 * 2.6 * K, 0.6, { pal, n: 4, speed: 4 });
  wave(S, p, R0 * 2.2 * K, { pal, life: 0.45, w: 0.05 });
  arcs(S, p, R0 * 2 * K, { pal: pal2, life: 0.5, spin: 5 });
  for (let i = 0; i < 2; i++) wave(S, C.dh, R0 * (2.6 + i) * K, { pal: i ? pal2 : pal, face: 'ground', life: 0.6, delay: i * 0.1, order: 4 });
  shards(S, p, 14 * K, 9 * kd * K, pal, { cols: [pal[1], pal2[2]], s: 0.18 * kd });
  dust(S, C.dh, 8 * K, { r: radOf(D) * 0.8, sp: 4 * K, s: 0.5 * kd });
  if (Sg) { cracks(S, C.dh, 4.5, { pal, glow: 2.5 }); spiral(S, C.dh, R0 * 1.3, 9, 0.9, { n: 4, pals: [pal, pal2], w: 0.4, r1: R0 * 2, spin: 10, twist: 1 }); lightColumn(S, C.dh, R0 * 1.2, 12, 0.9, { pal }); S.setDim(0, 2.5); }
  if (hit) dizzy(S, D, 1.1, [0xff80e0, 0xc0a0ff, 0xffe060]);
  await C.tw(Sg ? 0.7 : 0.42, (k, t) => { tint(C, 0xe8c8ff, (1 - t) * 0.5); if (Sg && hit) o.position.y = Math.sin(Math.PI * t) * 1.1; }, ease.lin);
}

// ---------- Psybeam: a prismatic beam threaded through travelling rings ----------
function psyStream(C, src, b, r, dur, travel, o = {}) {
  const S = C.S, total = dur + 0.3, a0 = src().clone(), L = a0.distanceTo(b);
  const { X, Y, T } = basis(a0, b);
  const env = (t) => [ease.in(seg(t, dur - 0.05, total)), ease.out(seg(t, 0, travel * 1.2))];
  const thick = (t) => (1 + 0.6 * Math.exp(-t * 9) + Math.sin(t * 45) * 0.06) * (1 - 0.7 * seg(t, dur - 0.1, total));
  const path = (u, out) => out.lerpVectors(src(), b, u);
  beam(S, { life: total, r, glow: 0.9, flare: 0.5, fn: (f) => { const [t0, t1] = env(f.t); f.span(src(), b); f.A.x = t0; f.A.y = Math.max(t1, t0 + 0.01); f.A.z = r * thick(f.t); f.ero = seg(f.t, dur, total) * 0.7; } });
  const drive = (w) => (f, k, t) => { [f.a, f.b] = env(t); f.w = w * thick(t); f.ero = seg(t, dur, total) * 0.6; };
  const ns = o.strands ?? 2;
  for (let i = 0; i < ns; i++) ribbon(S, helix(path, a0, b, r * 0.9, r * 2, 1.8, (i / ns) * TAU, -14), { st: R.line, c1: SPEC[(i * 2 + 1) % 5], c2: 0xffffff, life: total, prof: PROF.leaf, n: 64, fn: drive(r * 0.28), I: 1 });
  const n = o.rings ?? 6;
  for (let i = 0; i < n; i++) hoop(S, { life: total, th: 0.05, hue: 0.01 + i / n, glow: 1.1, fn: (f) => {
    const u = (f.t * 1.7 + i / n) % 1, [t0, t1] = env(f.t);
    f.mesh.visible = u > t0 && u < t1 && t1 - t0 > 0.05;
    path(u, f.mesh.position); f.mesh.lookAt(_v.copy(f.mesh.position).add(T));
    f.mesh.scale.setScalar(r * ((o.spread ?? 1) * (1.35 + 0.9 * u)) * thick(f.t) * Math.min(1, u * 8) + 0.01);
    f.B.x = 0.01 + ((i / n + f.t * 0.8) % 1); f.op = (1 - seg(u, 0.85, 1)) * (1 - seg(f.t, dur, total - 0.1));
  } });
  S.emit(dur, 50 * (o.k || 1), () => {
    const u = rand(0.1, 0.95), q = path(u, V()), an = rand(0, TAU);
    q.addScaledVector(X, Math.cos(an) * r * 1.6).addScaledVector(Y, Math.sin(an) * r * 1.6);
    S.P.add(SH.spark, q, T.clone().multiplyScalar(14).add(rdir(2)), { c: SPEC[Math.floor(rand(0, 5))], s: 0.05, life: Math.min(0.35, ((1 - u) * L) / 14 + 0.05), str: 0.05, I: 2 });
  });
}

export async function psybeam(C) {
  const S = C.S, A = C.A, D = C.D, Sg = C.surge, pal = MP.psy, ka = scaleOf(A), kd = scaleOf(D);
  surgeOn(C, pal, 0.45);
  frame(C, A, { ang: 1.0, pad: Sg ? 1.1 : 0.7, lead: 0.8 * ka, top: Sg ? 1.8 : 0.2 });
  const ch = Sg ? 0.65 : 0.45; C.play('charge', ch); snd('psychic');
  const r = (Sg ? 0.8 : 0.5) * clamp(ka, 0.85, 1.3), lift = Sg ? 1.2 : 0;
  const src = () => mouthOf(C).addScaledVector(C.dir, 0.4 * ka + r * 0.8);
  let g = 0.01;
  const ball = orb(S, { pal, life: 4, glow: 1.1, fn: (f, k, dt) => { f.mesh.position.copy(src()); f.mesh.scale.setScalar(Math.max(0.01, g)); f.mesh.rotation.y += dt * 10; } });
  const halo = glow(S, src, () => g * 3 + 0.01, 4, { pal, glow: 0.6, out: 1 });
  const gates = [];
  for (let i = 0; i < (Sg ? 3 : 2); i++) {
    const f = emblem(S, E.gate, { life: 4, z: i * 0.35, glow: 1, order: 16 }); f.g = 0;
    f.fn = (f) => { place(S, f.mesh, src().addScaledVector(C.dir, (0.2 + i * 0.5) * ka * (Sg ? 1.6 : 1)), C.dir); f.mesh.scale.setScalar(Math.max(0.01, r * ((Sg ? 2.3 : 2.6) - i * 0.5) * f.g)); };
    f.fn(f); gates.push(f);
  }
  onEnd(C, () => [ball, halo, ...gates].forEach((f) => f.kill()));
  gather(S, src, 30 * C.K, 2.2 * ka * C.K, { pal, over: ch * 0.6 });
  feed(S, src().add(V(0, lift, 0)), Sg ? 8 : 5, 1.8 * ka * (Sg ? 1.4 : 1), ch, { st: R.prism, w: 0.12 * ka * C.K });
  if (Sg) { spiral(S, C.home, radOf(A) + 0.8, A.h + 3, 1, { n: 4, st: R.prism, w: 0.3 }); seal(S, C.home, radOf(A) + 2.5, 2.2, { pal, n: 8 }); }
  await C.tw(ch, (k, t) => { g = r * (Sg ? 0.95 : 1.1) * k; gates.forEach((f, i) => (f.g = Math.max(0, ease.back(seg(t, i * 0.15, 0.7 + i * 0.1))))); C.o.position.copy(C.home).addScaledVector(C.dir, -0.4 * k).setY(lift * k); C.lunge(-k); flash(A, pal[1], 0.2 * k); }, ease.out);

  flash(A); C.play('shoot', 1.1); C.lunge(1.1); snd('psychic');
  two(C, { ang: 0.45, top: Sg ? 2.5 : 0.8, topA: lift + 0.5, extra: Sg ? 1.5 : 0.6, recoil: 0.8 });
  const dur = Sg ? 1.15 : 0.85, travel = 0.16, b = C.front(0.1);
  psyStream(C, src, b, r, dur, travel, { spread: Sg ? 0.85 : 1, rings: Sg ? 6 : 5, strands: Sg ? 3 : 2, k: C.K });
  S.post({ blur: 0.4, flash: Sg ? 0.2 : 0.08, col: 0xffb0f0, at: src() });
  flare(S, src(), 1.5 * ka * C.K, { pal, life: 0.3 });
  if (Sg) for (let i = 0; i < 4; i++) { // satellite lances
    const an = (i / 4) * TAU + 0.78, a = src().add(V(Math.cos(an) * 3, Math.sin(an) * 2 + 1.5, 0)); a.y = Math.max(0.8, a.y);
    const c1 = a.clone().lerp(b, 0.3).add(V(Math.cos(an) * 4, 2, 0)), c2 = a.clone().lerp(b, 0.7).add(V(-Math.cos(an) * 2, 1, 0));
    ribbon(S, bez3(a, c1, c2, b), { st: R.prism, c1: (i * 0x400000), w: 0.35, life: 1.0, win: 0.8, delay: 0.1 + i * 0.08, ease: ease.io, n: 56 });
    orb(S, { pal: MP.psy2, life: 1.0, fn: (f, k) => { f.mesh.position.copy(a); f.mesh.scale.setScalar(0.45 * Math.sin(Math.PI * k) + 0.01); } });
  }
  glowAt(S, C.at(C.dist / 2), 6 * C.K, { pal, ground: true, life: dur + 0.3, glow: 0.5 });
  await C.wait(travel);
  C.hit(); impact(C, b, pal, 1.4); S.shake(0.6);
  const p = C.target(), KR = (Sg ? 1.7 : 1) * clamp(kd, 0.85, 1.5);
  star(S, b, 1.5 * KR, { pal, life: 0.25 });
  glow(S, p, 2.6 * KR, dur, { pal, glow: 0.7, out: 0.6 });
  const n = Math.floor((dur - travel) / 0.14);
  for (let i = 0; i < n; i++) S.after(i * 0.14, () => {
    wave(S, p, (1.8 + (i % 3) * 0.5) * KR, { pal, hue: 0.01 + (i * 0.23) % 1, life: 0.45, w: 0.05 });
    motes(S, b, 6, 9 * KR, [0, SPEC[i % 5], SPEC[(i + 2) % 5]], { s: 0.2 * KR, life: 0.5 });
    if (i % 2 === 0) groundRing(S, C.dh, 3.5 * KR, { pal: [0, SPEC[i % 5], SPEC[(i + 1) % 5], 0xffffff], life: 0.5 });
  });
  if (Sg) {
    lightColumn(S, C.dh, 2, 14, 1.5, { pal });
    spiral(S, C.dh, radOf(D) + 1, 10, 1.4, { n: 5, st: R.prism, w: 0.45, r1: radOf(D) + 2.5, spin: 9 });
    cracks(S, C.dh, 4, { pal, glow: 2 });
  }
  await C.tw(dur - travel, (k, t) => { S.shake(0.15 * C.K); D.c.wobble = 0.8; g = r * ((Sg ? 1 : 1.1) + Math.sin(t * 50) * 0.08); C.o.position.copy(C.home).addScaledVector(C.dir, -0.7).setY(lift); S.light(b, SPEC[Math.floor(t * 10) % 5], 120); }, ease.lin);
  twinkles(S, p, 14 * C.K, 1.8 * KR, SPEC, { over: 0.6, s: 0.3 });
  S.setDim(0, 4);
  const g0 = g, from = C.o.position.clone();
  await C.tw(Sg ? 0.5 : 0.3, (k) => { g = g0 * (1 - k); gates.forEach((f) => (f.g = 1 - k)); C.o.position.lerpVectors(from, C.home, k); C.lunge(1 - k); });
}

// ---------- Agility: rapid side-steps that leave afterimages ----------
export async function agility(C) {
  const S = C.S, A = C.A, Sg = C.surge, pal = MP.agile, pal2 = MP.agile2, ka = scaleOf(A);
  surgeOn(C, pal, 0.2);
  const span = spanOf(A), reach = Math.min(4.2, (radOf(A) + (span - radOf(A)) * 0.5 + 1.1 * ka) * (Sg ? 1.2 : 1));
  // Dash across the line of battle so the fighter never runs into its opponent.
  const across = V(-C.dir.z, 0, C.dir.x);
  const F = frame(C, A, { ang: 0.4, swing: 0.75, pad: 0.4, top: Sg ? 1.2 : 0.2, push: 0.04, pts: [-1, 1].flatMap((s) => [baseOf(A) + 0.1, topOf(A) + (Sg ? 1 : 0)].map((y) => C.home.clone().addScaledVector(across, s * (reach * (Sg ? 1.1 : 1.05) + span * 0.95)).setY(y))) });
  const side = across.multiplyScalar(across.dot(F.r) < 0 ? -1 : 1), deep = F.back.clone().setY(0).normalize().negate(), right = F.r.clone().setY(0).normalize();
  const spot = (x, y = 0) => C.home.clone().addScaledVector(side, x * reach).setY(y);
  const src = ghostSource(A.c); onEnd(C, () => src.release());
  C.play('charge', 0.25);
  arcs(S, C.mid(), sizeOf(A) * 0.7, { pal: pal2, r0: 1.8, ease: ease.in, life: 0.24, spin: 10, w: 0.035 });
  await C.tw(0.22, (k) => { C.lunge(-k); flash(A, pal[1], 0.2 * k); if (!A.c.hd) C.o.scale.set(A.s * (1 + 0.1 * k), A.s * (1 - 0.12 * k), A.s * (1 + 0.1 * k)); }, ease.out);
  C.o.scale.setScalar(A.s); C.lunge(0);
  const mid0 = C.home.clone().setY(A.cy);
  card(S, CARD.speed, { pal: pal2, life: 1.0, order: 5, glow: 0.4, pull: behind(F, A) + 0.5, fn: (f, k) => { place(S, f.mesh, scr(S, mid0, 0, 0, -radOf(A) - 1.5)); f.mesh.scale.setScalar(sizeOf(A) * 3); f.op = Math.sin(Math.PI * k) * 0.6; } });

  const seq = Sg ? [-1, 1, -0.6, 0.6, -1.1, 1.1, 0] : [-1, 1, -0.7, 0.7, 0];
  const step = Sg ? 0.11 : 0.13;
  for (let i = 0; i < seq.length; i++) {
    const from = C.o.position.clone(), to = spot(seq[i], Sg && i < seq.length - 1 ? (i % 3) * 0.5 : 0), pp = i % 2 ? pal2 : pal;
    if (i % 2 === 0) snd('whoosh');
    src.spawn(S, pp, step * (src.heavy ? 1.9 : 2.6), (f, k) => { f.op = 0.9 * (1 - k * k); f.obj.position.copy(from).lerp(to, k * 0.12); });
    const a = from.clone().setY(from.y + A.cy), b = to.clone().setY(to.y + A.cy);
    ribbon(S, line(a, b), { st: R.air, pal: pp, w: bodyH(A) * 0.4, life: 0.3, win: 1, op: 0.8, n: 8 });
    for (let j = 0; j < 5; j++) { const o = V(0, rand(-0.45, 0.5) * bodyH(A), 0); ribbon(S, line(a.clone().add(o), b.clone().add(o)), { st: R.line, pal: pp, c2: 0xffffff, w: 0.05 * ka, life: 0.32, delay: j * 0.015, win: 0.8, n: 6 }); }
    if (from.y < 0.1 && baseOf(A) < 0.3) dust(S, from, 3, { s: 0.35 * ka, r: 0.3, sp: 2 });
    const lean = Math.sign(to.clone().sub(from).dot(side)) * 0.18;
    await C.moveTo(to, step, { e: ease.out, fn: (k, t) => { C.o.rotation.z = C.rot0.z + lean * Math.sin(Math.PI * t); } });
  }
  const ne = Sg && src.roomy ? 4 : 2;
  for (let i = 0; i < ne; i++) {
    const s = i % 2 ? 1 : -1, an = (i / ne) * TAU;
    src.spawn(S, i % 2 ? pal2 : pal, 0.7, (f, k) => {
      const e = Math.sin(Math.PI * Math.min(1, k * 1.1));
      if (Sg) { const a2 = an + k * 3; f.obj.position.copy(C.home).addScaledVector(right, Math.cos(a2) * e * reach).addScaledVector(deep, (0.3 + 0.7 * Math.abs(Math.sin(a2))) * Math.min(reach, 2.5) * 0.6 * e); }
      else f.obj.position.copy(spot(s * 0.65 * e));
      f.op = 0.75 * (1 - seg(k, 0.5, 1));
    });
  }
  buff(C, pal);
  const p = C.mid();
  spiral(S, C.home.clone().setY(baseOf(A)), radOf(A) + 0.5 * C.K, bodyH(A) + 1.2 * C.K, 0.8, { n: Sg ? 4 : 3, pals: [pal, pal2], w: 0.12 * ka * (Sg ? 1.2 : 1), spin: 14, turns: Sg ? 1 : 1.2, st: R.line, op: Sg ? 0.8 : 1 });
  for (let i = 0, N = cnt(24 * C.K); i < N; i++) { const an = rand(0, TAU), r = radOf(A) + rand(0.1, 0.8); S.P.add(SH.spark, V(C.home.x + Math.cos(an) * r, baseOf(A) + rand(0, 0.5), C.home.z + Math.sin(an) * r), V(0, rand(8, 14), 0), { c: i % 2 ? pal[1] : pal2[1], s: 0.045, life: 0.35, str: 0.06, I: 2, delay: rand(0, 0.4) }); }
  glintLine(S, p, 2.2 * ka, { pal: pal2, life: 0.3 });
  arcs(S, p, sizeOf(A) * 1.2 * C.K, { pal: pal2, life: 0.5, spin: 8 });
  if (Sg) { S.post({ shock: 0.7, ab: 0.5, flash: 0.15, col: pal[2], at: p }); wave(S, p, 3.5 * ka, { pal, life: 0.45 }); rays(S, scr(S, p, 0, 0, -radOf(A)), 4.5 * ka, 0.7, { pal, glow: 0.7, pull: behind(F, A) }); sparks(S, p, 30, 16, { pal: pal2 }); }
  await C.tw(0.65, (k, t) => flash(A, pal[1], 0.3 * (1 - t)), ease.lin);
}
