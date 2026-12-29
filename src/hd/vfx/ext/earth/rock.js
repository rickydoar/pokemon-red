import * as THREE from 'three';
import { V, UP, TAU, cnt, seg, rdir, ease, clamp, lerp, rand, SH, PAL } from '../../stage.js';
import { snd, ring, groundRing, star, flare, glowAt, sparks, gather, chevrons, streak, pillar } from '../../kit.js';
import { vortex } from '../../water.js';
import { solid, setGlow, EP, STONE, SOIL } from './core.js';
import { crater, shadow } from './cards.js';
import { bolt } from './bolt.js';
import { sizeOf, radOf, side, around, camAngle, angDiff, lean, bez, frame, twoShot, surgeOn, surgeHit, hitPost, stomp, puff, cloud, debris, grit, shatter, slam, erupt, spireRing, trail, pick } from './common.js';

const accel = (t) => t * 0.55 + t * t * 0.45;

// A boulder that tears out of the ground, hovers, then flies along an arc and bursts.
function hurled(C, o) {
  const S = C.S, { from, hover, to, r, lift = 0.35, wait = 0.1, fly = 0.35, arc = 1.5, glow = 0 } = o;
  const t1 = lift + wait, ax = rdir(1).normalize(), q = new THREE.Quaternion(), ctl = hover.clone().lerp(to, 0.5).add(V(0, arc * 2, 0)).add(o.bend || V());
  let launched = false, acc = 0;
  const e = o.ease || accel;
  return solid(S, o.kind || 'rock', { pos: from, s: r, glow, delay: o.delay || 0, life: t1 + fly, col: o.col, fn: (it, k, dt) => {
    const t = it.t;
    if (t < t1) {
      const u = ease.back(seg(t, 0, lift)); it.pos.lerpVectors(from, hover, u);
      it.pos.y += Math.sin(t * 9 + it.seed * 6) * 0.06 * r * 2; it.scale.setScalar(r * (0.6 + 0.4 * seg(t, 0, lift * 0.6)));
      it.pos.addScaledVector(C.dir, -0.35 * r * 2 * Math.sin(Math.PI * seg(t, t1 - 0.15, t1)));
    } else {
      if (!launched) { launched = true; it.scale.setScalar(r); trail(S, hover, ctl, to, r * 0.75, fly, { ease: e, pal: glow ? EP.geo : undefined, glow: glow ? 0.9 : 0.05 }); o.launch?.(); }
      bez(hover, ctl, to, e(seg(t, t1, t1 + fly)), it.pos);
      acc += dt * 30; while (acc > 1) { acc--; S.P.add(SH.puff, it.pos, rdir(0.5), { c: 0xeedcc0, s: r * 0.4, s1: r * 0.7, grow: 1, life: 0.35, a: 0.35 }); if (glow) sparks(S, it.pos, 1.5, 3, { pal: EP.geo, g: 0 }); }
    }
    it.quat.premultiply(q.setFromAxisAngle(ax, dt * (t < t1 ? 2 : 11)));
  }, end: () => o.land(to) });
}

// ---------- Rock Throw ----------
async function rockthrow(C) {
  const S = C.S, A = C.A, G = C.surge, pal = G ? EP.geo : EP.rock, za = sizeOf(A), zd = sizeOf(C.D);
  setGlow('rock0', pal[1]); surgeOn(C, pal);
  const sd = side(C), ra = radOf(A);
  if (G) {
    // one colossal, seam-lit boulder torn from the earth and dropped like a meteor
    const R = 1.7 + za * 0.3, top = A.h + R + 1.6, hover = C.at(0.6, 0, top), to = C.target().setY(Math.max(C.D.cy, R * 0.8));
    frame(C, C.at(0.5, 0, top * 0.55), top + R * 2.5, { ang: 0.9, from: 1, h: -0.2, fov: 50 });
    C.play('charge', 0.7); snd('rock');
    const src = C.at(ra + 1.2, -1.5, -R);
    slam(S, src, 1.3, { pal, glow: 1.2 });
    gather(S, hover, 40, 4.5, { pal, over: 0.4, s: 0.07 });
    const lift = 0.6, wait = 0.15, fly = 0.5;
    const big = hurled(C, { from: src, hover, to, r: R, lift, wait, fly, arc: 2.5, glow: 1, kind: 'rock2', ease: (t) => t * 0.3 + t * t * 0.7, land: (p) => {
      C.hit(); snd('bighit'); shatter(S, p, R, { pal, glow: 0.8 }); surgeHit(C, pal, p);
      slam(S, C.dh, 2.4, { pal, glow: 1.6 }); crater(S, C.dh, 6.5, { pal, glow: 1.6, hold: 0.6, life: 4 });
      spireRing(S, C.dh, radOf(C.D) + 1.6, 8, { s: 0.9, glow: 1, hold: 0.6 });
      ring(S, p, 6, { pal, face: 'cam', life: 0.5, w: 0.2 }); pillar(S, C.dh, 1.8, 11, { pal, life: 0.8 });
    } });
    for (let i = 0; i < 7; i++) {
      const a0 = (i / 7) * TAU, rr = R * rand(1.6, 2), s = rand(0.3, 0.55);
      solid(S, 'rock', { s, glow: 0.7, life: lift + wait + fly, fn: (it) => { const a = a0 + it.t * 5, g = ease.out(seg(it.t, 0, lift)); it.pos.copy(big.pos).add(V(Math.cos(a) * rr * g, Math.sin(a * 0.7 + i) * R * 0.7, Math.sin(a) * rr * g)); it.quat.setFromAxisAngle(UP, it.t * 4 + i); } });
    }
    await C.tw(lift + wait, (k, t) => { C.lunge(-k); S.shake(0.15); }, ease.out);
    C.play('attack', 0.6); C.lunge(1.2); snd('whoosh');
    twoShot(C, { top: top + 2, bias: 0.6, h: 0.1 });
    shadow(S, fly, (k) => [C.dh, R * (0.6 + k), k]);
    await C.wait(fly + 0.02);
    await C.tw(0.75, (k, t) => { C.D.c.obj.position.y = Math.sin(Math.PI * t) * 1.6; C.lunge(1 - t); }, ease.lin);
    return;
  }
  frame(C, C.at(0.6, 0, A.cy + 0.5 * za), 2.6 + A.h * 1.3 + ra, { ang: 0.85, from: 1, fov: 42 });
  C.play('attack', 0.5, A, { windup: true });
  await stomp(C, 0.5 * za, 0.16, 0.08);
  snd('rock'); S.shake(0.35); slam(S, C.home, 0.8 * za, { pal, glow: 0.3 });
  const n = 3, r0 = 0.5 * Math.sqrt(za * zd) * 1.05, lift = 0.3, fly = 0.34, gap = 0.13, hold = 0.12;
  for (let i = 0; i < n; i++) {
    const o = [0, -1, 1][i], r = r0 * (i ? 0.85 : 1.1);
    const base = C.at(0.3 + (i === 1 ? 1.2 : i === 2 ? -0.6 : 0.2) * za, 0).addScaledVector(sd, o * (ra + 0.6));
    const hover = base.clone().setY(i ? A.h * 0.8 + 0.2 : A.h + 0.9 * za);
    const to = C.front(0.4).add(i ? rdir(0.45 * zd) : V());
    puff(S, base, 4, { r: 0.4, s: 0.45 }); debris(S, base.clone().setY(0.2), 4, 3, { s: 0.1, cols: SOIL });
    hurled(C, { from: base.clone().setY(-r), hover, to, r, lift, wait: hold + i * gap, fly, arc: 0.7 + i * 0.25, kind: 'rock' + i,
      launch: () => { snd('whoosh'); C.lunge(1.2); },
      land: (p) => {
        shatter(S, p, r, { dir: C.dir.clone().multiplyScalar(0.5) });
        if (i === 0) { C.hit(); hitPost(C, p); ring(S, p, 2.2 * zd, { pal, face: 'cam', life: 0.3, w: 0.22 }); puff(S, C.dh, 7, { r: radOf(C.D) * 0.7, sp: 4 }); }
        else { C.D.c.wobble = 1; S.shake(0.35); snd('hit'); }
      } });
  }
  await C.tw(lift + hold, (k, t) => C.lunge(lerp(1, -0.8, k)), ease.out);
  C.play('attack', 0.6);
  twoShot(C, { top: A.h + 2.2, bias: 0.52 });
  C.recoil(-0.4, 0.4);
  await C.wait(fly + gap * (n - 1) + 0.02);
  crater(S, C.dh, 1.8 * zd, { glow: 0.2, life: 2.5 });
  await C.wait(0.35); await C.back(0.2);
}

// ---------- Rock Tomb ----------
async function rocktomb(C) {
  const S = C.S, D = C.D, G = C.surge, pal = G ? EP.geo : EP.rock, zd = sizeOf(D);
  setGlow('tomb', 0xffa028); setGlow('rock0', pal[1]);
  surgeOn(C, pal); if (!G) S.setDim(0.2);
  C.camA({ d: G ? 1.4 : 1 });
  C.play('charge', 0.4); snd('rock');
  const ch = G ? 0.5 : 0.36;
  S.emit(ch, 20, () => { const q = around(C.home, rand(0, TAU), radOf(C.A) + rand(0.2, 1), 0.1); solid(S, 'chip', { pos: q, vel: V(0, rand(2, 4), 0), g: 3, s: rand(0.08, 0.16), life: 0.6, glow: G ? 1 : 0 }); });
  crater(S, C.home, 2.2 * sizeOf(C.A), { pal, glow: 1, life: 2 });
  await C.tw(ch, (k, t) => { C.lunge(-k); C.o.position.y = k * 0.5; S.shake(0.12); }, ease.out);
  await C.tw(0.08, (k) => { C.o.position.y = 0.5 * (1 - k); C.lunge(1); }, ease.in);
  slam(S, C.home, 1, { pal, crater: false });

  // Frame the cage from a raised three-quarter angle.
  const R = radOf(D) + (G ? 1.7 : 1.25), H = clamp(D.h * 1.2 + 0.8, 2.8, 5) * (G ? 1.45 : 1);
  const sc = H / 3.3, wid = clamp(R * 0.5, 0.8, 1.7) * (G ? 1.1 : 1);
  frame(C, C.dh.clone().setY(H * 0.45), Math.max(H * 1.9, R * 3.3) + 1, { ang: 0.95, h: 0.75, fov: 44, orbit: 0.3, push: 0.12, k: 1.8 });
  const ca = camAngle(S, C.dh);
  crater(S, C.dh, R * 1.7, { pal, glow: G ? 1.4 : 0.8, grow: 0.5, hold: 1, life: 3.6 });
  groundRing(S, C.dh, R * 1.6, { pal, life: 0.5 });

  const n = G ? 8 : 6, fall = 0.24, gap = G ? 0.06 : 0.085, squeezeAt = fall + n * gap + 0.08, hold = G ? 0.6 : 0.5, sink = 0.4;
  const total = squeezeAt + hold + sink;
  // back stones land first so the target is seen being walled in
  const order = Array.from({ length: n }, (_, i) => ca + ((i + 0.5) / n) * TAU).sort((a, b) => angDiff(b, ca) - angDiff(a, ca));
  const tops = [];
  order.forEach((a, i) => {
    const near = 1 - seg(angDiff(a, ca), 0.7, 1.4), out = V(Math.cos(a), 0, Math.sin(a)), inward = out.clone().negate();
    const hs = sc * lerp(1.08, 0.3, near) * rand(0.92, 1.08), ws = wid * lerp(1, 0.8, near), d = i * gap;
    const base = around(C.dh, a, R), yaw = Math.atan2(out.x, out.z); // broad face toward the center
    const drop = 9 + H;
    shadow(S, d + fall, () => [base, ws * 1.3, 0.9]);
    S.after(d, () => trail(S, base.clone().setY(drop), null, base.clone().setY(0.5), ws * 0.6, fall, { ease: ease.in, pal: G ? pal : undefined, glow: G ? 0.8 : 0.05 }));
    const top = base.clone(); tops.push(top);
    solid(S, 'tomb', { pos: base, s: V(ws, hs, ws), delay: d, life: total - d, ao: 1, col: [0xa89480, 0x988a84, 0xb49a7c][i % 3], fn: (it) => {
      const T = it.t + d, f = ease.in(seg(it.t, 0, fall)), sq = ease.back(seg(T, squeezeAt, squeezeAt + 0.18)), dn = ease.in(seg(T, squeezeAt + hold, total));
      const settle = it.t > fall ? Math.exp(-(it.t - fall) * 14) * Math.sin((it.t - fall) * 60) : 0;
      it.pos.copy(base).addScaledVector(inward, sq * 0.35 * wid); it.pos.y = drop * (1 - f) - 0.15 - dn * 3.6 * hs + settle * 0.08;
      it.quat.copy(lean(inward, 0.12 + sq * 0.2 + settle * 0.04, yaw));
      it.glow = (G ? 1.2 : 0.9) * seg(T, squeezeAt - 0.05, squeezeAt + 0.15) * (1 - dn);
      top.copy(it.pos); top.y += 2.2 * hs; top.addScaledVector(inward, 0.6 * hs);
    } });
    S.after(d + fall, () => {
      puff(S, base, 6, { r: ws * 0.6, sp: 4, s: 0.55 * wid }); debris(S, base.clone().setY(0.3), 5, 4, { s: 0.13 * wid, cols: SOIL, r: ws * 0.5 });
      groundRing(S, base, 1.8 * wid, { pal, life: 0.35, glow: 0.4 }); S.shake(0.45); if (i % 2 === 0) snd('hit'); D.c.wobble = 0.6;
    });
  });
  if (G) spireRing(S, C.dh, R + 2.2, 10, { s: 0.8, glow: 1, delay: 0.2, hold: squeezeAt + hold - 0.4, tilt: 0.5 });
  await C.wait(squeezeAt);
  C.o.position.copy(C.home); C.lunge(0);
  const p = C.target(); const landed = C.hit();
  snd('bighit'); hitPost(C, p, 1.3); S.shake(0.8); surgeHit(C, pal, p);
  star(S, p, 1.4 * zd, { pal, life: 0.22, glow: 0.7 });
  sparks(S, p, 24, 12, { pal });
  slam(S, C.dh, 1.3 * zd * (G ? 1.5 : 1), { pal, crater: false });
  grit(S, p, 20, 8);
  // binding bands of earthen light
  for (let i = 0; i < (G ? 3 : 1); i++) S.band('energy', { face: false, a: C.dh.clone().setY(0.2), b: C.dh.clone().setY(H * 0.9), pal, life: hold + 0.2, r: 0.16 * wid, taper: 0.3, cap: 0.3, round: 0, hel: [R * 1.05, R * 0.8, 1.5, i * 2.1], glow: 1, mask: [1, 0.4, 0.3, 0.6], fn: (f, k) => { f.win(seg(k, 0.6, 1), ease.out(seg(k, 0, 0.35))); f.u.uHel.value.w = i * 2.1 + f.t * 4; f.ero = seg(k, 0.6, 1); } });
  if (G) {
    for (let i = 0; i < n; i++) bolt(S, tops[i], p, { pal, w: 0.06, life: hold, every: 0.08, jag: 0.3 });
    pillar(S, C.dh, R * 0.8, 12, { pal, life: 0.9, glow: 1.2 });
    vortex(S, C.dh, R + 0.5, H * 1.4, 0.9, { energy: true, pal, n: 3, w: 0.3, glow: 1 });
  }
  if (landed) chevrons(S, D, false, PAL.down, 5);
  await C.tw(hold, (k, t) => { D.c.wobble = 0.5; S.shake(0.1); }, ease.lin);
  S.setDim(0, 4);
  for (let i = 0; i < n; i += 2) puff(S, around(C.dh, order[i], R), 3, { s: 0.6 * wid, r: 0.5 });
  await C.wait(0.25);
}

// ---------- Rock Slide ----------
async function rockslide(C) {
  const S = C.S, D = C.D, G = C.surge, pal = G ? EP.geo : EP.rock, zd = sizeOf(D), K = G ? 1.6 : 1;
  setGlow('rock0', pal[1]); surgeOn(C, pal); S.setDim(G ? 0.65 : 0.3);
  C.camA({ d: 1.25, ly: 0.4 });
  C.play('charge', 0.45); snd('rock');
  await C.tw(0.4, (k, t) => { C.lunge(-k); S.shake(0.1 + k * 0.25); C.o.position.x = C.home.x + Math.sin(t * 60) * 0.04; }, ease.out);
  C.o.position.copy(C.home);
  slam(S, C.home, 1.1, { pal });
  C.play('shoot', 0.8); C.lunge(1.2);

  const spread = (radOf(D) + 1.3) * (G ? 1.5 : 1), sd = side(C);
  frame(C, C.at(C.dist - 1.2, 0, 2.2 * K + D.h * 0.4), (7.5 + D.h * 1.1) * (G ? 1.35 : 1), { ang: 1.25, h: 0.3, fov: 48, orbit: -0.2, push: 0.08, k: 1.5 });
  // dust billowing in from above
  const sky = C.at(C.dist - 6, 0, 10 * K);
  cloud(S, sky, 6, { r: 3 * K, s: 1.6 * K, sp: 2, life: 1.4, a: 0.4 });
  for (let i = 0, N = cnt(30 * K); i < N; i++) S.P.add(SH.shard, C.dh.clone().add(V(rand(-3, 3) * K, rand(6, 10), rand(-3, 3) * K)), V(0, -8, 0), { c: pick(STONE), s: 0.08, s1: 0.08, life: 1, g: 15, spin: 10, I: 0, floor: 1, delay: rand(0, 0.6) });

  const n = Math.round(clamp(13 * (0.6 + 0.4 * cnt(10) / 10), 9, 16) * (G ? 1.5 : 1)), span = G ? 0.9 : 0.75, fall = 0.42;
  let first = true;
  for (let i = 0; i < n; i++) {
    const last = i === n - 1, d = last ? span + 0.12 : Math.pow(i / n, 0.8) * span;
    const r = (last ? (G ? 2.1 : 1.05) : i < 3 ? 0.7 : rand(0.4, 0.8)) * Math.sqrt(zd) * (last ? 1 : K * 0.9 + 0.1);
    const direct = last || i % 3 === 0;
    const to = direct ? C.target().add(last ? V() : rdir(0.5 * zd)) : C.dh.clone().addScaledVector(sd, rand(-1, 1) * spread).addScaledVector(C.dir, rand(-1.5, 1.8)).setY(r * 0.5);
    if (!direct && to.x > C.dh.x + 0.5 && Math.abs(to.z - C.dh.z) < 1) to.x = C.dh.x - (to.x - C.dh.x); // keep the near side clearer
    const from = to.clone().addScaledVector(C.dir, -5.5 * K).addScaledVector(sd, rand(-1, 1)).setY(to.y + 10 * K);
    const dir = to.clone().sub(from).normalize(), ax = rdir(1).normalize(), q = new THREE.Quaternion(), glow = G ? 0.8 : 0;
    shadow(S, d + fall, (k) => [to, r * 1.4, seg(k * (d + fall), d, d + fall)]);
    S.after(d, () => trail(S, from, null, to, r * 0.7, fall, { ease: accel, pal: G ? pal : undefined, glow: G ? 0.7 : 0.05 }));
    solid(S, 'rock', { pos: from, s: r, delay: d, life: fall, glow, fn: (it, k, dt) => { it.pos.lerpVectors(from, to, accel(k)); it.quat.premultiply(q.setFromAxisAngle(ax, dt * 9)); }, end: () => {
      if (direct) {
        shatter(S, to, r, { pal, glow: glow * 0.6, dir: C.dir.clone().multiplyScalar(0.6) });
        if (first) { first = false; C.hit(); hitPost(C, to, 1.3); ring(S, to, 2.6 * zd, { pal, face: 'cam', life: 0.35 }); crater(S, C.dh, spread * 1.3, { pal, glow: G ? 1.3 : 0.4, hold: 0.8 }); }
        else { D.c.wobble = 1; S.shake(0.5); }
        if (last) {
          snd('bighit'); S.shake(1.1); hitPost(C, to, 1.8); slam(S, C.dh, 1.6 * K * Math.sqrt(zd), { pal, glow: G ? 1.5 : 0.6 });
          ring(S, to, 3.5 * K, { pal, face: 'cam', life: 0.4, w: 0.2 });
          if (G) { surgeHit(C, pal, to); spireRing(S, C.dh, spread + 0.5, 9, { s: 1, glow: 1, hold: 0.5 }); }
        }
      } else {
        // glance off and tumble on past the target
        const v = dir.clone().setY(0).normalize().multiplyScalar(rand(4, 7)).setY(rand(4, 7));
        solid(S, 'rock', { pos: to, vel: v, s: r, life: rand(0.7, 1), g: 24, bounce: 0.4, glow: glow * 0.5, spin: 10 });
        puff(S, to.clone().setY(0), 4, { r: r, sp: 3.5, s: 0.4 + r * 0.6 }); debris(S, to, 3, 4, { s: 0.1 });
        S.shake(0.35); if (i % 4 === 1) snd('hit');
      }
    } });
  }
  S.emit(span + fall, 10, () => cloud(S, C.dh.clone().add(V(rand(-2, 1) * K, 0.5, rand(-2.5, 2.5) * K)), 1.5, { s: 0.8 * K, sp: 2, life: 0.9, a: 0.4, v: C.dir.clone().multiplyScalar(2) }));
  await C.tw(span + 0.12 + fall + 0.03, () => S.shake(0.2), ease.lin);
  S.setDim(0, 3);
  await C.wait(G ? 0.65 : 0.45);
  C.lunge(0);
}

export const ROCK = { rockthrow, rocktomb, rockslide };
