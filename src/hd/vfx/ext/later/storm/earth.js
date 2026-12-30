import { ring, groundRing, star, flare, glowAt, sparks, gather } from '../../../kit.js';
import { solid, setGlow, SOIL } from '../../earth/core.js';
import { crater, fissure, seal } from '../../earth/cards.js';
import { debris, cloud, puff, levitate, erupt, heave, stomp, angDiff, pick } from '../../earth/common.js';
import { V, TAU, cnt, seg, rdir, ease, clamp, lerp, rand, SH, snd, SPAL, hull, body, dolly, shotA, around, zk, flashA, charge, strike, camAngle, _p } from './common.js';
import { SK, scard, plume } from './mats.js';

const motesUp = (S, c, r, n, pal, sp = 8) => { for (let i = 0, N = cnt(n); i < N; i++) S.P.add(SH.spark, around(c, rand(TAU), r * Math.sqrt(rand()), 0.2), _p.set(rand(-1, 1), sp * rand(0.5, 1.2), rand(-1, 1)), { c: pal[2], c2: pal[1], s: rand(0.04, 0.07), life: rand(0.4, 0.8), str: 0.05, I: 2.5 }); };

function vent(S, p, r, h, dur, pal, o = {}) {
  scard(S, SK.vent, p, r * 2.6, { pal, face: 'ground', life: dur + 1.2, k: 0, glow: 1.2, order: 3, fn: (f, k) => { f.A.y = ease.out(seg(f.t, 0, 0.2)); f.glow = 1.2 * (1 - seg(f.t, dur * 0.7, dur + 0.6)); f.op = 1 - seg(k, 0.7, 1); } });
  plume(S, p, r, h, dur, { pal, spread: 0.9, alpha: 0.85, glow: 1.1 });
  plume(S, p, r * 0.55, h * 1.15, dur * 0.85, { pal: [pal[1], pal[2], pal[3], 0xffffff], spread: 0.4, order: 12, glow: 1.2 });
  plume(S, p, r * 1.5, h * 0.45, dur * 0.8, { pal, spread: 1.4, alpha: 0.6, ero: 0.15, order: 13 });
  debris(S, V(p.x, 0.4, p.z), o.rocks ?? 6, 4, { s: 0.22 * r, up: 12 + h, cols: SOIL, r: r * 0.8, kind: 'rock', life: 1.3, glow: 1 });
  debris(S, V(p.x, 0.4, p.z), 10, 6, { s: 0.12 * r, up: 10, cols: SOIL, r, glow: 0.8 });
  S.emit(dur * 0.7, 50, () => motesUp(S, p, r * 1.3, 1.5, pal, 14));
  glowAt(S, p, r * 5, { pal, ground: true, life: dur + 0.3, glow: 0.9 });
}

// ---------- Earth Power: the ground splits and erupts beneath the target ----------
async function earthpower(C) {
  const S = C.S, A = C.A, D = C.D, G = C.G, pal = G ? SPAL.magma : SPAL.terra, z = zk(C), K = G ? 1.45 : 1;
  setGlow('rock0', pal[1]); setGlow('slab', pal[1], 0xc4a27c);
  charge(C, pal, 0.45);
  const R = clamp(C.d.r + 0.3, 1.1, 2.2) * (G ? 1.4 : 1), H = Math.max(6, C.d.h + 3.5) * (G ? 1.35 : 1);
  shotA(C, { pad: 1.3, lift: 0.8 });
  C.play('charge', 0.35); snd('rock');
  seal(S, C.home, (C.a.r + 1.6) * K, 1.2, { pal, glow: 1.1 });
  levitate(S, C.home, C.a.r + 0.3, 0.5, { n: 14, glow: 1, s: 1.3 });
  gather(S, () => C.mid(), 16, 2.5, { pal, over: 0.15 });
  S.task(0.35, (k) => flashA(C, pal[1], 0.2 * k), () => flashA(C));
  await stomp(C, 0.8, 0.24, 0.1);
  snd('rock'); S.shake(0.6); C.lunge(0.6);
  puff(S, C.home, 8, { sp: 5 }); groundRing(S, C.home, 5 * K, { pal, life: 0.5 });

  const run = 0.4, build = 0.3, dur = G ? 0.85 : 0.75;
  dolly(C, [...body(A, 0.5), ...hull(C.dh, R * 2.2, 0, H * 0.85)], { yaw: 1.0, pitch: 0.25, fov: 48, fill: 0.95 }, { yaw: 1.15, pitch: 0.1, fov: 48, fill: 0.98, pts: [...body(A, 0.3), ...hull(C.dh, R * 2.4, 0, H * 0.9)] }, run + build + dur + 0.3);
  // power races underground toward the target
  fissure(S, C.at(0.5), C.at(C.dist + 1), 1.3 * K, { pal, glow: 1.6, grow: run * 1.1, hold: run + build + dur, life: 3.5 });
  const steps = G ? 6 : 4;
  for (let i = 0; i < steps; i++) S.after(((i + 0.5) / steps) * run, () => {
    const q = C.at(lerp(1.5, C.dist - R, (i + 0.5) / steps), (i % 2 ? 0.6 : -0.6) * K);
    plume(S, q, 0.4 * K, (1.8 + i * 0.4) * K, 0.45, { pal, spread: 0.6 });
    debris(S, q.clone().setY(0.3), 3, 3, { s: 0.1, up: 7, cols: SOIL, glow: 0.8 }); motesUp(S, q, 0.5, 6, pal);
  });
  await C.tw(run, (k, t) => { S.shake(0.2); C.lunge(0.6 * (1 - t)); }, ease.lin);

  // pressure builds under the target
  scard(S, SK.vent, C.dh, R * 3, { pal, face: 'ground', life: build + 0.1, k: 0, glow: 1.4, order: 3, fn: (f, k) => { f.A.y = 0.3 + 0.7 * k; f.glow = 1 + k; } });
  levitate(S, C.dh, R, build + 0.05, { n: 12, glow: 1, s: 1.4, h: 1.2 });
  S.emit(build, 60, () => motesUp(S, C.dh, R * 1.8, 1.5, pal, 6));
  snd('rock');
  await C.tw(build, (k) => { S.shake(0.2 + 0.3 * k); S.light(C.target(), pal[1], 120 * k); }, ease.lin);

  const p = C.target();
  const landed = strike(C, p, pal, 1.7); snd('bighit'); snd('rock');
  S.post({ flash: G ? 0.3 : 0.15, col: pal[2], at: p }); S.shake(1.2);
  vent(S, C.dh, R, H, dur + 0.25, pal, { rocks: G ? 10 : 7 });
  star(S, p, 1.8 * K * z, { pal, life: 0.22, glow: 0.7 });
  ring(S, p, 3.2 * K, { pal, face: 'cam', life: 0.4 });
  groundRing(S, C.dh, R * 5, { pal, life: 0.6, w: 0.15 });
  sparks(S, p, 30, 16, { pal, up: 8, l: 1.4 });
  crater(S, C.dh, R * 3.4, { pal, glow: 1.5, hold: dur, life: 3.5 });
  puff(S, C.dh, 10, { r: R, sp: 7, s: 0.8 * K });
  // the crust heaves open around the vent
  const ca = camAngle(S, C.dh), n = 8;
  for (let i = 0; i < n; i++) {
    const a = ca + ((i + 0.5) / n) * TAU, near = 1 - seg(angDiff(a, ca), 0.5, 1.5), s = ((TAU * R * 1.3) / n / 2) * rand(0.9, 1.1);
    erupt(S, 'shelf', around(C.dh, a, R * 1.35, lerp(0.6, 0.05, near) * K), { s: V(s, s * 1.2, s), h: 2.6, hold: dur, sink: 0.4, quat: heave(V(-Math.cos(a), 0, -Math.sin(a)), lerp(0.75, 0.3, near), rand(-0.2, 0.2)), col: pick(SOIL), glow: 1.1, quake: 1.5 });
  }
  // boulders ride the updraft
  for (let i = 0, N = cnt(G ? 10 : 6); i < N; i++) {
    const a = rand(TAU), s = rand(0.18, 0.34) * K, h = rand(0.4, 0.9) * H, ax = rdir();
    solid(S, 'rock', { s, col: pick(SOIL), glow: 1.2, life: dur + 0.2, fn: (it, k) => { const an = a + it.t * 5, rr = R * (1 + k * 0.8); it.pos.set(C.dh.x + Math.cos(an) * rr, h * ease.out(k), C.dh.z + Math.sin(an) * rr); it.quat.setFromAxisAngle(ax, it.t * 8); it.scale.setScalar(s * (1 - seg(k, 0.75, 1)) + 0.001); } });
  }
  const side = G ? 5 : 2;
  for (let i = 0; i < side; i++) S.after(0.15 + i * 0.1, () => { const q = around(C.dh, ca + Math.PI + (i - (side - 1) / 2) * (G ? 0.9 : 2.2), R * 2.3); vent(S, q, R * 0.5, H * 0.6, 0.6, pal, { rocks: 2 }); });
  if (G) S.after(dur * 0.6, () => flare(S, p.clone().setY(3), 4, { pal, life: 0.4, sx: 1.6 }));
  await C.tw(dur, (k, t) => {
    S.shake(0.4 * K * (1 - t * 0.5)); S.light(p, pal[1], 160);
    if (landed) { D.c.obj.position.y = (G ? 3.4 : 2.2) * Math.sin(Math.PI * Math.min(1, t)) ** 0.7; D.c.wobble = 1; }
  }, ease.lin);
  D.c.obj.position.y = 0;
  if (landed) puff(S, C.dh, 6, { sp: 4 });
  cloud(S, C.dh.clone().setY(1), 4, { s: 0.9 * K, r: R, up: 1.5, life: 1, a: 0.35 });
  S.setDim(0, 3); C.camOn = false;
  await C.wait(0.25);
}

export const EARTH = { earthpower };
