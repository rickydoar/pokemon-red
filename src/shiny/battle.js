import { nameOf } from '../data.js';
import { el, esc, uiAfter } from '../ui.js';
import { stageOf } from '../hd/vfx/stage.js';
import { V, TAU, cnt, wait, clamp, rand, SH, PAL, mid, rad, camRight, camUp, helices, pulse, play } from '../hd/battle/fx.js';
import { groundRing, glowAt, gather } from '../hd/vfx/kit.js';
import { extents } from '../hd/battle/framing.js';
import { sparkles, shimmer, SPARK, TINTS } from './sparkle.js';
import { shinySound } from './sound.js';
import { shinyTitle } from './ui.js';

// The sparkle that greets a shiny Pokémon entering battle.

const PRISM = [0xc040a0, 0xff90d8, 0xa8e4ff, 0xffffff];

function cluster(S, at, items, life, o) {
  const m = sparkles(items, { depthTest: false, order: 30, ...o }); m.position.copy(at);
  return S.prop(m, { life, fn: (f) => m.userData.time(f.t), end: () => m.userData.dispose() });
}

function frame(B, s, life, tall) {
  const D = B.director; if (!D?.hd || !D.beat) return;
  const other = B.other?.(s) || { home: V(0, 0, -s.home.z), h: s.h };
  const near = B.kind !== 'idle' && D.subject && D.subject.distanceTo(mid(s)) < 1.5 + s.r;
  const asp = B.camera.aspect || 1.78, narrow = asp < 1;
  // Pull back on phones so the ring of stars fits around the body.
  const fill = narrow ? 0.36 * Math.max(0.68, asp / 0.75) : (tall ? 0.36 : 0.4) * (innerHeight < 500 ? 0.85 : 1);
  D.beat(s, other, { cut: !near, fill, sy: tall ? (narrow ? 0.55 : 0.62) : 0.5, ang: s.mine ? 0.5 : 0.4, life, push: -0.08, swing: 0.1 });
  const c = B.camera; if (!near) { c.position.copy(B.camPos); c.lookAt(B.camLook); c.updateMatrixWorld(); }
}

/** A few quiet glints for the rest of the fight. */
function linger(S, s, e) {
  const m = shimmer('battle', e.hi, clamp(e.w, 0.5, 2), { lo: e.lo }); m.position.copy(s.home);
  S.prop(m, { life: 1e9, fn: () => { if (!s.c.obj.parent) return m.userData.dispose(); m.visible = s.c.obj.visible && s.c.obj.position.distanceToSquared(s.home) < 0.5; }, end: () => m.userData.dispose() });
}

export async function shinyEntrance(B, s) {
  const S = stageOf(B), e = extents(s), wild = !s.mine && !B.trainer;
  const T = wild ? 1 : 0.6, t0 = wild ? 0.75 : 0.4; // the burst lands on the chime's chord
  frame(B, s, wild ? 3.4 : 1.8, wild);
  shinySound(wild ? 'shiny' : 'shinyShort');

  const c = V(s.home.x, e.mid, s.home.z + (s.mine ? -1 : 1) * clamp(e.zc, -1, 1) * 0.6);
  const Rt = camRight(S), Up = camUp(S), back = V().subVectors(c, S.cam.position).normalize();
  // Size the burst to the body, but keep it inside the frame on narrow screens.
  const dist = (B.tPos || S.cam.position).distanceTo(c), halfH = dist * Math.tan((((B.tFov || S.cam.fov) || 40) * Math.PI) / 360), halfW = halfH * (S.cam.aspect || 1.78);
  const R = Math.min(Math.max(e.body * 0.7, Math.min(e.w, 2.2) * 1.15, rad(s)) + 0.4, halfH * 0.6, halfW * 0.62), K = R / 1.6;
  const around = (a, r, z = 0) => { const p = V().addScaledVector(Rt, Math.cos(a) * r).addScaledVector(Up, Math.sin(a) * r).addScaledVector(back, z); return [p.x, p.y, p.z]; };

  if (wild) { S.setDim(0.4, 5); S.after(2.3, () => S.setDim(0, 3)); }

  // 1. Glints spiral up around the body.
  const rise = [];
  for (let i = 0, n = cnt(wild ? 26 : 14); i < n; i++) {
    const a = (i / n) * TAU * 2.5, r = R * 1.0, y = e.lo - c.y + (i / n) * e.body;
    rise.push({ from: [Math.cos(a) * r, y, Math.sin(a) * r], to: [Math.cos(a) * r * 0.9, y + 0.5 * K, Math.sin(a) * r * 0.9], size: rand(0.22, 0.36) * K, at: (i / n) * t0, life: 0.6, spin: 2, color: TINTS[i % TINTS.length] });
  }
  cluster(S, c, rise, t0 + 0.7, { swirl: 1.6, glow: 1.2 });
  gather(S, c, 30, R * 1.6, { pal: PAL.gold, life: t0 * 0.7, over: t0 * 0.3, s: 0.05 * K });
  helices(S, s.home, R * 0.9, e.hi + 0.6, t0 + 0.5, PAL.gold, 2, 0.07 * K, { spin: 9, turns: 1.5 });
  groundRing(S, s.home, R * 2, { pal: PAL.gold, life: 0.7 });
  await wait(t0);

  // 2. The burst: prismatic rays behind, rings and waves of stars in front.
  const behind = around(0, 0, Math.max(e.len * 0.5, 1) + 0.5);
  cluster(S, c, [
    { from: behind, size: R * 3.2, shape: SPARK.rays, life: 2.4 * T + 0.4, spin: 0.25, color: 0xffd060 },
    { from: behind, size: R * 2.4, shape: SPARK.rays, at: 0.1, life: 2 * T + 0.4, spin: -0.35, color: 0xffb0e8 },
    { from: behind, size: R * 2.2, shape: SPARK.glow, life: 1.8 * T + 0.3, color: 0xffe0a0 },
  ], 3, { depthTest: true, order: 8, glow: S.indoor ? 0.6 : 0.85 });

  const burst = [
    { from: [0, 0, 0], size: R * 2.0, shape: SPARK.ring, life: 0.8, color: 0xffd860 },
    { from: [0, 0, 0], size: R * 1.75, shape: SPARK.ring, at: 0.28, life: 0.8, color: 0xffa0e0 },
  ];
  if (wild) burst.push({ from: [0, 0, 0], size: R * 2.1, shape: SPARK.ring, at: 0.6, life: 0.9, color: 0x90d8ff });
  const waves = wild ? 3 : 2;
  for (let w = 0; w < waves; w++) for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + w * 0.39, star = w !== 1;
    burst.push({ from: around(a, R * 0.8), to: around(a + 0.35, R * (w === 1 ? 1.15 : 1.4)), size: (star ? 0.32 : 0.46) * K * (w === 2 ? 0.8 : 1), shape: star ? SPARK.star : SPARK.glint, at: w * 0.3 + i * 0.025, life: 1.05, spin: star ? 3 : 0.8, color: TINTS[(i + w * 2) % TINTS.length] });
  }
  // Large glints flashing around the silhouette.
  const big = wild ? [0.6, 2.6, 3.7, 5.7, 0.0] : [0.7, 3.6, 2.3];
  big.forEach((a, i) => burst.push({ from: around(a, R * 1.2), size: (i % 2 ? 0.7 : 0.9) * K, at: 0.05 + i * 0.22 * T, life: 0.85, spin: 0.5, color: i % 2 ? 0xfff0b0 : 0xffd040, seed: 0.5 }));
  for (let i = 0, n = cnt(wild ? 40 : 18); i < n; i++) {
    const a = rand(0, TAU), r = R * rand(0.85, 1.7), p = around(a, r);
    burst.push({ from: p, to: [p[0], p[1] + 0.4 * K, p[2]], size: rand(0.14, 0.3) * K, at: rand(0.1, 1.8 * T + 0.2), life: rand(0.5, 0.9), spin: 1, color: TINTS[i % TINTS.length] });
  }
  cluster(S, c, burst, 3.2, { glow: S.indoor ? 0.8 : 1.1 });
  for (let i = 0, n = cnt(wild ? 50 : 24); i < n; i++) {
    const d = V(...around(rand(0, TAU), rand(3, 8) * K, rand(-0.3, 0.3)));
    S.P.add(SH.spark, c, d, { c: TINTS[i % TINTS.length], c2: 0xffc040, s: 0.05 * K, life: rand(0.5, 0.9), drag: 3.5, g: 1.5, str: 0.05, I: 2 });
  }
  glowAt(S, s.home, R * 2.6, { pal: PAL.gold, ground: true, glow: 0.7, life: 1.8 });
  groundRing(S, s.home, R * 2.6, { pal: PRISM, life: 0.8 });
  S.post({ flash: wild ? 0.1 : 0.06, col: 0xfff0c8 }); S.light(c, 0xffd080, 110);
  pulse(S, s, 0xfff0c0, 0.22, 0.4, 1);

  if (wild && B.hud) {
    const card = el(shinyTitle(esc(nameOf(s.b.m))), 'bcer gotcha shtitle', B.hud);
    uiAfter(1.9, () => card.classList.add('out')); uiAfter(2.3, () => card.remove());
  }
  if (wild) S.after(0.3, () => play(s, 'happy', { dur: 1.2 }));
  S.after(1.6 * T, () => linger(S, s, e));
  await (wild && B.hold ? B.hold(1.9) : wait(0.9));
}
