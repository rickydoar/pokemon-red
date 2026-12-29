import { V, TAU, cnt, seg, rdir, ease, clamp, lerp, rand, SH } from '../../stage.js';
import { snd, faceCam, ring, groundRing, star, flare, glowAt, cracks, sparks, glints, dust, gather, slash } from '../../kit.js';
import { MP, scr, camRight, camUp, scrAng, tint } from './core.js';
import { G, spr } from './sprites.js';
import { K, card, wave, seal, glintLine, rays, burst } from './cards.js';
import { R, PROF, ribbon, bez, bez3, line, helix, basis } from './ribbons.js';
import { hoop, shell, orb, column } from './solids.js';
import { ghost } from './ghost.js';
import { sizeOf, scaleOf, radOf, flash, expr, frame, two, surgeOn, impact, buff, scatter, motes, orbiters, spiral, feed, dizzy } from './common.js';

const brow = (C) => C.mouth().add(V(0, C.A.h * 0.2, 0));
const PRISM = [0xff4cb0, 0xa060ff, 0x40b8ff, 0x50f0a8, 0xffc840];

// ---------- Confusion ----------
export async function confusion(C) {
  const S = C.S, A = C.A, D = C.D, Sg = C.surge, pal = MP.psy, pal2 = MP.psy2;
  const ka = scaleOf(A), kd = scaleOf(D), K = Sg ? 1.6 : 1;
  surgeOn(C, pal); if (!Sg) S.setDim(0.3);
  frame(C, A, { room: Sg ? 3 : 2.2, ang: 0.7, up: 0.2 * ka, roll: 0.05 });
  const ch = Sg ? 0.6 : 0.4; C.play('charge', ch); expr(C, A, 'determined'); snd('psychic');
  const lift = (Sg ? 0.8 : 0.35) * Math.min(ka, 1.3);
  flare(S, brow(C), 1.1 * ka, { pal, life: 0.35 });
  for (let i = 0; i < 3; i++) wave(S, () => brow(C), 1.3 * ka * K, { pal: i % 2 ? pal2 : pal, life: 0.45, delay: i * 0.1, wob: 0.05, lobes: 5, w: 0.035, depthTest: false, order: 26 });
  feed(S, C.mid(), Sg ? 8 : 4, 2 * ka * K, ch, { pals: [pal, pal2], w: 0.1 * ka });
  seal(S, C.home, radOf(A) + 0.8 * K, ch + 0.5, { pal, spin: 3 });
  await C.tw(ch, (k, t) => { C.o.position.y = lift * k; flash(A, pal[1], 0.25 * k); tint(C, 0xe8c8ff, k * (Sg ? 0.8 : 0.5)); C.lunge(-0.5 * k); }, ease.out);

  // grip
  const hold = Sg ? 0.85 : 0.6, up = (Sg ? 2.6 : 0.9) * clamp(kd, 0.9, 1.3);
  frame(C, D, { room: Sg ? 3.4 : 2.5, up: up * 0.6, ang: 0.85, roll: -0.06 });
  flash(A); C.o.position.y = 0; C.lunge(0); expr(C, A, null);
  const o = D.c.obj, ctr = () => C.mid(D), R0 = Math.max(radOf(D) * 1.25, D.h * 0.68) + 0.15;
  C.dFlash = true; expr(C, D, 'dizzy');
  const st = { r: 0.3, sq: 0 };
  const sh = shell(S, { pal, life: hold + 0.1, x: 0.06, glow: 1, fn: (f) => {
    f.mesh.position.copy(ctr()); const w = Math.sin(f.t * 22) * 0.07;
    f.mesh.scale.set(R0 * st.r * (1 + w - st.sq * 0.3), R0 * st.r * (1 - w + st.sq * 0.2), R0 * st.r * (1 + w - st.sq * 0.3));
  } });
  const rings = [];
  for (let i = 0; i < (Sg ? 4 : 2); i++) rings.push(hoop(S, { pal: i % 2 ? pal2 : pal, life: hold + 0.1, th: 0.04, x: 0.04, y: 5, glow: 1.1, fn: (f) => {
    f.mesh.position.copy(ctr()); f.mesh.scale.setScalar(R0 * st.r * (1.15 + i * 0.14)); f.mesh.rotation.set(1.2 + i * 0.9 + f.t * 2, f.t * (i % 2 ? -4 : 4) + i, 0.3 * i);
  } }));
  seal(S, C.dh, R0 * 1.5 * K, hold + 0.6, { pal: pal2, spin: -4, n: 5 });
  if (Sg) seal(S, C.dh.clone().setY(up + D.h + 1.8), R0 * 2.6, hold + 0.7, { pal, spin: 5, n: 8, face: V(0, 1, 0), order: 10, glow: 1.2 });
  const sw = card(S, K.swirl, { pal, life: hold, z: 3, w: 2.5, order: 6, glow: 0.6, fn: (f, k) => { f.mesh.position.copy(scr(S, ctr(), 0, 0, -R0)); faceCam(S, f.mesh); f.mesh.scale.setScalar(R0 * 2.1 * K * ease.out(seg(k, 0, 0.3)) + 0.01); f.op = 0.55; } });
  for (let i = 0; i < (Sg ? 6 : 4); i++) wave(S, ctr, R0 * 0.7, { pal: i % 2 ? pal2 : pal, life: 0.4, delay: i * (hold / 5), r0: 2.6 * (Sg ? 1.4 : 1), ease: ease.in, wob: 0.05, lobes: 7, w: 0.03, order: 24, depthTest: false });
  orbiters(S, G.mote, ctr, 16 * K, R0 * 1.8, { cols: [pal[1], pal2[2]], y: -R0 * 0.6, jit: R0 * 1.2, rise: 0.5, r1: 0.4, w: 8, life: hold * 0.8, s: 0.18 * kd });
  const r0 = C.drot0;
  await C.tw(hold, (k, t) => {
    st.r = 0.3 + 0.7 * ease.back(seg(t, 0, 0.35)); st.sq = ease.in(seg(t, 0.7, 1));
    o.position.y = up * ease.out(seg(t, 0, 0.6)) + Math.sin(t * 30) * 0.05;
    o.rotation.z = r0.z + Math.sin(t * 14) * 0.22 * t; if (Sg) o.rotation.y = r0.y + ease.io(t) * TAU * 2;
    const q = 1 + Math.sin(t * 26) * 0.06 - st.sq * 0.12; o.scale.set(D.s * q, D.s * (2 - q), D.s * q);
    flash(D, pal[1], 0.3 + Math.sin(t * 30) * 0.15); S.light(ctr(), pal[1], 80);
  }, ease.lin);
  // slam
  const y0 = o.position.y, z0 = o.rotation.z;
  await C.tw(0.1, (k) => { o.position.y = y0 * (1 - k); o.rotation.z = lerp(z0, r0.z, k); st.r = 1 - k * 0.5; }, ease.in);
  o.scale.setScalar(D.s); o.rotation.copy(r0); [sh, sw, ...rings].forEach((f) => f.kill());
  const p = C.target(); C.hit(); impact(C, p, pal, 1.1);
  star(S, p, 1.3 * kd * K, { pal, life: 0.22, glow: 0.7 });
  for (let i = 0; i < (Sg ? 5 : 3); i++) wave(S, p, R0 * (1.8 + i * 0.5) * K, { pal: i % 2 ? pal2 : pal, life: 0.5, delay: i * 0.07, wob: 0.05, lobes: 8, w: 0.045 });
  groundRing(S, C.dh, R0 * 3 * K, { pal, life: 0.5 });
  scatter(S, G.glint, p, 12 * K, 7 * kd, { cols: [pal[2], pal2[2]], s: 0.3 * kd, life: 0.5, I: 1.2 });
  for (let i = 0, N = cnt(14 * K); i < N; i++) S.P.add(SH.shard, p, rdir(8 * K), { c: i % 2 ? pal[1] : pal2[2], s: 0.14 * kd, s1: 0.05, life: 0.6, drag: 3, g: 6, spin: 10, I: 1 });
  dust(S, C.dh, 8 * K, { r: radOf(D) * 0.8, sp: 4 * K, s: 0.5 * kd });
  if (Sg) { cracks(S, C.dh, 4.5, { pal, glow: 2.5 }); spiral(S, C.dh, R0 * 1.3, 9, 0.9, { n: 4, pals: [pal, pal2], w: 0.45, r1: R0 * 2, spin: 10 }); S.setDim(0, 2.5); }
  dizzy(S, D, 1.3, [0xff80e0, 0xc0a0ff, 0xffe060]);
  await C.tw(Sg ? 0.7 : 0.4, (k, t) => { tint(C, 0xe8c8ff, (1 - t) * 0.5); if (Sg) o.position.y = Math.sin(Math.PI * t) * 1.2; }, ease.lin);
}

// ---------- Psybeam ----------
function psyStream(C, src, b, r, dur, travel, o = {}) {
  const S = C.S, total = dur + 0.3, a0 = src().clone(), L = a0.distanceTo(b);
  const { X, Y } = basis(a0, b), T = V().subVectors(b, a0).normalize();
  const env = (t) => [ease.in(seg(t, dur - 0.05, total)), ease.out(seg(t, 0, travel * 1.2))];
  const thick = (t) => (1 + 0.6 * Math.exp(-t * 9) + Math.sin(t * 45) * 0.08) * (1 - 0.7 * seg(t, dur - 0.1, total));
  const path = (u, out) => { out.lerpVectors(src(), b, u); return out; };
  const drive = (w) => (f, k, t) => { [f.a, f.b] = env(t); f.w = w * thick(t); f.ero = seg(t, dur, total) * 0.6; };
  ribbon(S, path, { st: R.prism, w: r, c1: 0x200000, life: total, prof: PROF.soft, fn: drive(r * 1.25), I: 0.9 });
  ribbon(S, path, { st: R.beam, pal: MP.psy, c2: 0xffb0f0, life: total, prof: PROF.soft, fn: drive(r * 0.6), I: 1 });
  const ns = o.strands ?? 3;
  for (let i = 0; i < ns; i++) ribbon(S, helix(path, a0, b, r * 0.8, r * 1.9, 2.2, (i / ns) * TAU, -16), { st: R.line, c1: PRISM[(i * 2) % 5], c2: 0xffffff, life: total, prof: PROF.leaf, n: 64, fn: drive(r * 0.4), I: 1 });
  // travelling rings
  const n = o.rings ?? 7;
  for (let i = 0; i < n; i++) hoop(S, { life: total, th: 0.07, hue: 0.01 + i / n, x: 0.05, y: 6, glow: 1.1, fn: (f) => {
    const u = (f.t * 1.8 + i / n) % 1, [t0, t1] = env(f.t);
    f.mesh.visible = u > t0 && u < t1;
    path(u, f.mesh.position); f.mesh.lookAt(_v.copy(f.mesh.position).add(T)); f.mesh.rotateX(Math.sin(f.t * 8 + i) * 0.25);
    f.mesh.scale.setScalar(r * (1.3 + 1.3 * u) * thick(f.t) * Math.min(1, u * 8) + 0.01);
    f.B.x = 0.01 + ((i / n + f.t * 0.8) % 1);
  } });
  S.emit(dur, 50 * (o.k || 1), () => { const u = rand(0.1, 1), q = path(u, V()); const an = rand(0, TAU); q.addScaledVector(X, Math.cos(an) * r * 1.5).addScaledVector(Y, Math.sin(an) * r * 1.5);
    S.P.add(SH.spark, q, T.clone().multiplyScalar(14).add(rdir(2)), { c: PRISM[Math.floor(rand(0, 5))], s: 0.05, life: Math.min(0.35, ((1 - u) * L) / 14 + 0.05), str: 0.05, I: 2 }); });
}
const _v = V();

export async function psybeam(C) {
  const S = C.S, A = C.A, D = C.D, Sg = C.surge, pal = MP.psy, ka = scaleOf(A), kd = scaleOf(D);
  surgeOn(C, pal); if (!Sg) S.setDim(0.4);
  frame(C, A, { room: Sg ? 3.2 : 2.3, ang: 0.9, lead: 0.5 * ka, up: Sg ? 0.8 : 0 });
  const ch = Sg ? 0.65 : 0.45; C.play('charge', ch); snd('psychic');
  const r = (Sg ? 0.85 : 0.42) * clamp(ka, 0.85, 1.3), lift = Sg ? 1.2 : 0;
  const src = () => C.mouth().addScaledVector(C.dir, 0.35 * ka);
  let g = 0.01;
  const ball = orb(S, { pal, life: 4, glow: 1.1, fn: (f, k, dt) => { f.mesh.position.copy(src()); f.mesh.scale.setScalar(Math.max(0.01, g)); f.mesh.rotation.y += dt * 10; } });
  const gates = [];
  for (let i = 0; i < (Sg ? 3 : 2); i++) gates.push(card(S, K.gate, { life: 4, z: i * 0.35, glow: 1, order: 16, fn: (f) => {
    f.mesh.position.copy(src()).addScaledVector(C.dir, i * 0.45 * ka * (Sg ? 1.6 : 1)); f.mesh.lookAt(_v.copy(f.mesh.position).add(C.dir));
    f.mesh.scale.setScalar(Math.max(0.01, r * (2.6 - i * 0.6) * f.g)); } }));
  gates.forEach((f) => (f.g = 0));
  gather(S, src, 30 * C.K, 2.2 * ka * C.K, { pal, over: ch * 0.6 });
  feed(S, src().add(V(0, lift, 0)), Sg ? 10 : 5, 2.2 * ka * C.K, ch, { st: R.prism, w: 0.14 * ka * C.K });
  if (Sg) { spiral(S, C.home, radOf(A) + 0.8, A.h + 3, 1, { n: 4, st: R.prism, w: 0.35 }); seal(S, C.home, radOf(A) + 2.5, 2.2, { pal, n: 8 }); }
  await C.tw(ch, (k, t) => { g = r * 1.1 * k; gates.forEach((f, i) => (f.g = ease.back(seg(t, i * 0.15, 0.7 + i * 0.1)))); C.o.position.copy(C.home).addScaledVector(C.dir, -0.4 * k).setY(lift * k); C.lunge(-k); flash(A, pal[1], 0.2 * k); }, ease.out);

  flash(A); C.play('shoot', 1.1); C.lunge(1.1); snd('psychic');
  two(C, { ang: 0.55, top: Sg ? 2.5 : 0.3, pad: Sg ? 1.15 : 0.95, drift: 2 });
  const dur = Sg ? 1.15 : 0.85, travel = 0.16, b = C.front(0.2);
  psyStream(C, src, b, r, dur, travel, { rings: Sg ? 9 : 7, strands: Sg ? 4 : 3, k: C.K });
  S.post({ blur: 0.4, flash: Sg ? 0.25 : 0.1, col: 0xffb0f0, at: src() });
  flare(S, src(), 1.5 * ka * C.K, { pal, life: 0.3 });
  if (Sg) for (let i = 0; i < 4; i++) { // satellite lances
    const an = (i / 4) * TAU + 0.78, a = src().add(V(Math.cos(an) * 3, Math.sin(an) * 2 + 1.5, 0)); a.y = Math.max(0.8, a.y);
    const c1 = a.clone().lerp(b, 0.3).add(V(Math.cos(an) * 4, 2, 0)), c2 = a.clone().lerp(b, 0.7).add(V(-Math.cos(an) * 2, 1, 0));
    ribbon(S, bez3(a, c1, c2, b), { st: R.prism, w: 0.4, life: 1.0, win: 0.8, delay: 0.1 + i * 0.08, ease: ease.io, n: 56 });
    orb(S, { pal: MP.psy2, life: 1.0, fn: (f, k) => { f.mesh.position.copy(a); f.mesh.scale.setScalar(0.5 * Math.sin(Math.PI * k) + 0.01); } });
  }
  glowAt(S, C.at(C.dist / 2), 6 * C.K, { pal, ground: true, life: dur + 0.3, glow: 0.5 });
  await C.wait(travel);
  C.hit(); impact(C, b, pal, 1.4); S.shake(0.6);
  const p = C.target(), KR = (Sg ? 1.7 : 1) * clamp(kd, 0.85, 1.5);
  star(S, b, 1.5 * KR, { pal, life: 0.25 });
  const n = Math.floor((dur - travel) / 0.13);
  for (let i = 0; i < n; i++) S.after(i * 0.13, () => {
    wave(S, p, (2 + (i % 3) * 0.5) * KR, { pal, hue: 0.01 + (i * 0.23) % 1, life: 0.45, wob: 0.04, lobes: 6, w: 0.05 });
    motes(S, b, 6, 9 * KR, [0, PRISM[i % 5], PRISM[(i + 2) % 5]], { s: 0.2 * KR, life: 0.5 });
    if (i % 2 === 0) groundRing(S, C.dh, 3.5 * KR, { pal: [0, PRISM[i % 5], PRISM[(i + 1) % 5], 0xffffff], life: 0.5 });
  });
  if (Sg) {
    column(S, { pal, life: 1.5, fn: (f, k) => { f.mesh.position.copy(C.dh); const e = ease.out(seg(k, 0, 0.2)); f.mesh.scale.set(2 * e + 0.01, 14, 2 * e + 0.01); f.op = 1 - seg(k, 0.6, 1); } });
    spiral(S, C.dh, radOf(D) + 1, 10, 1.4, { n: 5, st: R.prism, w: 0.5, r1: radOf(D) + 2.5, spin: 9 });
    cracks(S, C.dh, 4, { pal, glow: 2 });
  }
  await C.tw(dur - travel, (k, t) => { S.shake(0.15 * C.K); D.c.wobble = 0.8; g = r * (1.2 + Math.sin(t * 50) * 0.1); C.o.position.copy(C.home).addScaledVector(C.dir, -0.7).setY(lift); S.light(b, PRISM[Math.floor(t * 10) % 5], 120); }, ease.lin);
  glints(S, p, 12 * C.K, 1.6 * KR, { pal: [0, 0x60d8ff, 0xff90e0], over: 0.6, s: 0.3 });
  S.setDim(0, 4);
  const g0 = g;
  await C.tw(Sg ? 0.5 : 0.3, (k) => { g = g0 * (1 - k); gates.forEach((f) => (f.g = 1 - k)); C.o.position.lerpVectors(C.home.clone().addScaledVector(C.dir, -0.7).setY(lift), C.home, k); C.lunge(1 - k); });
  ball.kill(); gates.forEach((f) => f.kill());
}

// ---------- Agility ----------
export async function agility(C) {
  const S = C.S, A = C.A, Sg = C.surge, pal = MP.swiftmind, pal2 = MP.swiftmind2, ka = scaleOf(A);
  surgeOn(C, pal);
  const reach = (radOf(A) + 1.3 * ka) * (Sg ? 1.5 : 1);
  const { pos, look } = frame(C, A, { room: Sg ? 3.6 : 2.7, ang: 0.45, push: 0.04 });
  // dash axis lies across the screen
  const ax = V().subVectors(look, pos).setY(0).normalize(); const side = V(-ax.z, 0, ax.x);
  const spot = (x, y = 0) => C.home.clone().addScaledVector(side, x * reach).setY(y);
  C.play('charge', 0.25);
  await C.tw(0.22, (k) => { C.lunge(-k); flash(A, pal[1], 0.2 * k); if (!A.c.hd) C.o.scale.set(A.s * (1 + 0.1 * k), A.s * (1 - 0.12 * k), A.s * (1 + 0.1 * k)); }, ease.out);
  C.o.scale.setScalar(A.s); C.lunge(0);
  card(S, K.speed, { pal: pal2, life: 1.0, order: 5, glow: 0.4, fn: (f, k) => { f.mesh.position.copy(scr(S, C.home.clone().setY(A.cy), 0, 0, -2)); faceCam(S, f.mesh); f.mesh.scale.setScalar(sizeOf(A) * 2.6); f.op = Math.sin(Math.PI * k) * 0.5; } });

  const seq = Sg ? [-1, 1, -0.6, 0.6, -1.2, 1.2, 0] : [-1, 1, -0.7, 0.7, 0];
  const step = Sg ? 0.11 : 0.13;
  for (let i = 0; i < seq.length; i++) {
    const from = C.o.position.clone(), to = spot(seq[i], Sg && i < seq.length - 1 ? (i % 3) * 0.6 : 0), pp = i % 2 ? pal2 : [pal[0], pal[1], 0xffc0ec, 0xffffff];
    if (i % 2 === 0) snd('whoosh');
    ghost(S, A.c, pp, 0.5, (f, k) => { f.op = 0.85 * (1 - k); f.obj.position.copy(from).lerp(to, k * 0.15); });
    const a = from.clone().setY(from.y + A.cy), b = to.clone().setY(to.y + A.cy);
    ribbon(S, line(a, b), { st: R.silk, pal: pp, w: A.h * 0.4, life: 0.3, win: 1, op: 0.7, n: 8 });
    for (let j = 0; j < 4; j++) { const o = V(0, rand(-0.5, 0.6) * A.h, 0); ribbon(S, line(a.clone().add(o), b.clone().add(o)), { st: R.line, pal: pp, c2: 0xffffff, w: 0.06 * ka, life: 0.35, delay: j * 0.02, win: 0.8, n: 6 }); }
    if (from.y < 0.1) dust(S, from, 3, { s: 0.35 * ka, r: 0.3, sp: 2 });
    const lean = Math.sign(to.clone().sub(from).dot(side)) * 0.2;
    await C.moveTo(to, step, { e: ease.out, fn: (k, t) => { C.o.rotation.z = C.rot0.z + lean * Math.sin(Math.PI * t); } });
  }
  // lingering pair of echoes flanking the body
  const ne = Sg ? 6 : 2;
  for (let i = 0; i < ne; i++) {
    const s = i % 2 ? 1 : -1, an = (i / ne) * TAU;
    ghost(S, A.c, i % 2 ? pal2 : [pal[0], pal[1], 0xffc0ec], 0.7, (f, k) => {
      const e = Math.sin(Math.PI * Math.min(1, k * 1.1));
      if (Sg) { const a2 = an + k * 3; f.obj.position.set(C.home.x + Math.cos(a2) * reach * e, 0, C.home.z + Math.sin(a2) * reach * e); }
      else f.obj.position.copy(spot(s * 0.6 * e));
      f.op = 0.7 * (1 - seg(k, 0.5, 1));
    });
  }
  buff(C, [pal[0], pal[1], 0xffc0ec, 0xffffff]);
  const p = C.mid();
  spiral(S, C.home, radOf(A) + 0.5, A.h + 1.2 * C.K, 0.8, { n: Sg ? 6 : 3, pals: [[pal[0], pal[1], 0xffc0ec], pal2], w: 0.16 * ka * C.K, spin: 14, turns: 1.2, st: R.line });
  for (let i = 0, N = cnt(24 * C.K); i < N; i++) { const an = rand(0, TAU), r = radOf(A) + rand(0.1, 0.8); S.P.add(SH.spark, V(C.home.x + Math.cos(an) * r, rand(0, 0.5), C.home.z + Math.sin(an) * r), V(0, rand(8, 14), 0), { c: i % 2 ? pal[1] : pal2[1], s: 0.045, life: 0.35, str: 0.06, I: 2, delay: rand(0, 0.4) }); }
  glintLine(S, p, 2.2 * ka, { pal: pal2, life: 0.3 });
  wave(S, p, sizeOf(A) * 1.3 * C.K, { pal: pal2, wob: 0, w: 0.03, life: 0.4 });
  if (Sg) S.post({ shock: 0.7, ab: 0.5, flash: 0.15, col: 0xffc0ec, at: p });
  C.play('happy', 0.7);
  await C.tw(0.65, (k, t) => flash(A, pal[1], 0.3 * (1 - t)), ease.lin);
}
