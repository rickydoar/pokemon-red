import { stageOf, V, TAU, cnt, seg, rdir, anim, wait, ease, clamp, lerp, rand, SH, PAL } from './stage.js';
import { snd, ring, groundRing, star, flare, cracks, sparks, glints, dust, slash, streak, pillar } from './kit.js';
import { play, mid, size, rad, typePal, speciesPal, sigil, helices, beam, unpulse } from '../battle/fx.js';
import { takeBall } from '../battle/ball.js';
import { extents } from '../battle/framing.js';

export { typePal };
export { surgeCharge } from '../battle/surge.js';

export async function sendOut(B, s) {
  const S = stageOf(B), o = s.c.obj, K = size(s), pal = PAL.ball, tp = speciesPal(s);
  const p = s.home.clone().setY(1), c = mid(s);
  const b = takeBall('pokeball', 0.2), T = B.pace?.fx || 1; b.obj.position.copy(p); b.obj.rotation.set(0, s.mine ? Math.PI * 0.8 : 0.6, 0); b.core(0xcfe8ff, 3.5); S.root.add(b.obj);
  try {
    flare(S, p, 2.0 * K, { pal, life: 0.3, sx: 1.5 });
    star(S, p, 1.3 * K, { pal, life: 0.25, glow: 0.8 });
    await anim(0.1, (k) => b.open(k), ease.out);
    S.light(c, 0xcfe8ff, 200); S.post({ flash: 0.18, col: 0xd8ecff, ab: 0.3, shock: 0.5, at: p });
    ring(S, p, 2.2 * K, { pal, face: 'cam', life: 0.4, w: 0.25 });
    groundRing(S, s.home, 4.5 * K, { pal, life: 0.6 });
    sigil(S, s.home, 1.7 * K, tp, 1.1);
    pillar(S, s.home, (rad(s) + 0.4), 7 * K, { pal, life: 0.7 });
    helices(S, s.home, Math.min(s.r, 2) + 0.5, s.h + 0.8, 0.7, tp, 2, 0.14 * K);
    sparks(S, p, 28, 12 * K, { pal, g: 2 });
    for (let i = 0; i < 8; i++) { const d = rdir(3 * K); d.y = Math.abs(d.y) * 0.8; streak(S, p, p.clone().add(d), { c1: p.clone().addScaledVector(d, 0.5).add(V(-d.z, 0.5, d.x).multiplyScalar(0.4)), pal: i % 2 ? pal : tp, r: 0.12 * K, life: 0.5, len: 0.6 }); }
    glints(S, c, 16, 1.6 * K, { pal: tp, over: 0.7, s: 0.2, rise: 1 });
    S.grassWave(s.home, 6, 0.7);
    o.visible = true; o.scale.setScalar(0.01);
    await anim(0.5 * Math.max(0.8, T), (k, t) => {
      o.scale.setScalar(Math.max(0.01, s.s * ease.back(seg(t, 0, 0.8))));
      o.position.y = Math.max(0, (1 - s.cy) * (1 - t)) * 0.5 + Math.sin(Math.PI * t) * 0.5;
      s.c.flash(0xe8f4ff, 3 * (1 - ease.out(seg(t, 0.3, 1))));
      b.obj.scale.setScalar(Math.max(0.001, 0.2 * (1 - seg(t, 0.1, 0.5)))); b.obj.position.y = 1 + t;
    }, ease.lin);
  } finally { b.release(); o.visible = true; o.scale.setScalar(s.s); o.position.copy(s.home); s.c.flash(); }
  dust(S, s.home, 8, { r: Math.min(s.r, 2) * 0.8, sp: 3.5 });
  play(s, 'intro', { dur: 1.0 });
}

export function impact(B, A, D, info = {}) {
  const S = stageOf(B), own = S.cur; if (own) own.landed = true;
  const { heavy, surge, eff = 1, crit, ko } = info;
  const p = D.c.obj.position.clone().setY(D.c.obj.position.y + D.cy), K = size(D) * 0.9;
  const dir = D.home.clone().sub(A.home).setY(0).normalize();
  if (!own) {
    // classic move: add a light accent only
    const pal = crit ? PAL.red : eff > 1 ? PAL.hit : PAL.quick;
    if (eff >= 1 || heavy) { sparks(S, p, heavy ? 24 : 10, 14, { pal, dir, spread: 0.8 }); }
    if (heavy) { ring(S, p, 3 * K, { pal, face: 'cam', life: 0.35 }); S.post({ ab: 0.4, shock: 0.5, at: p, impact: surge ? 0.4 : 0 }); S.grassWave(p, 8); }
    if (surge) { groundRing(S, p, 9, { pal: PAL.gold, life: 0.7 }); cracks(S, p, 3.5, { pal: PAL.gold }); }
  } else if (heavy && !surge) {
    ring(S, p, 3.4 * K, { pal: eff > 1 ? PAL.hit : PAL.quick, face: 'cam', life: 0.4, w: 0.2 });
    S.post({ ab: 0.5, blur: 0.4, at: p });
  }
  if (crit) { slash(S, p, 2.6 * K, { pal: PAL.red, roll: 0.7, span: 1.8, w: 0.18, life: 0.35 }); slash(S, p, 2.6 * K, { pal: PAL.red, roll: 2.4, span: 1.8, w: 0.18, life: 0.35, flip: true }); }
  if (ko) {
    S.post({ impact: 0.5, blur: 0.6, ab: 0.7, shock: 0.9, at: p });
    flare(S, p, 3 * K, { pal: PAL.gold, life: 0.45, sx: 2 });
    for (let i = 0; i < 2; i++) S.after(0.08 + i * 0.1, () => ring(S, p, (4 + i * 2) * K, { pal: PAL.gold, face: 'cam', life: 0.5, w: 0.2 }));
    sparks(S, p, 30, 20, { pal: PAL.gold, l: 1.4 });
  }
}

export async function faint(B, s) {
  const S = stageOf(B), o = s.c.obj, K = size(s), c = mid(s), owned = s.mine || !!B.trainer;
  const rot = o.rotation.clone(), T = B.pace?.fx || 1; unpulse(s);
  try {
    const d = play(s, 'faint', { dur: 1.0 * T });
    // dizzy stars
    for (let i = 0; i < 3; i++) S.P.add(SH.glint, V(s.home.x, s.h + 0.2, s.home.z), null, { orb: { x: s.home.x, z: s.home.z, r: 0.6 * K, r1: 0.6 * K, a: (i / 3) * TAU, w: 7 }, c: 0xffe070, s: 0.3, life: 0.8, I: 1.5, spin: 5 });
    if (d > 0) { await wait(clamp(d, 0.4, 1.0 * T)); dust(S, s.home, 8, { r: Math.min(s.r, 2) * 0.7 }); }
    else {
      await anim(0.3 * T, (k) => { s.c.lunge = -k; });
      await anim(0.4 * T, (k) => { o.rotation.z = rot.z + k * 1.25; o.position.y = k * Math.min(s.r, 1.5) * 0.3; }, ease.in);
      dust(S, s.home, 12, { r: Math.min(s.r, 2), sp: 4, s: 0.6 * K }); S.shake(0.25);
      await wait(0.2 * T);
    }
    const y0 = o.position.y;
    if (owned) {
      const pal = PAL.red, coach = B.humans?.[s.mine ? 0 : 1]; snd('pop');
      const to = coach ? c.clone().addScaledVector(coach.obj.position.clone().setY(1.4).sub(c).normalize(), 10) : c.clone().add(V(0, 1.5, s.mine ? 6 : -6));
      beam(S, to, c, 0.05, 0.45 * K, pal, 0.6, { rev: true, a: 0.55 });
      streak(S, c, to, { pal, r: 0.4 * K, life: 0.6, len: 1, delay: 0.15 });
      await anim(0.45, (k) => { s.c.flash(0xff3020, 0.5 + k * 2.5); o.scale.setScalar(Math.max(0.01, s.s * (1 - k))); o.position.y = y0 + k * s.cy; }, ease.in);
      flare(S, c, 1.8 * K, { pal, life: 0.3 }); sparks(S, c, 20, 8, { pal, g: 0 });
    } else {
      const pal = [0x8090c0, 0xc0d0ff, 0xe8f0ff, 0xffffff];
      for (let i = 0; i < cnt(36); i++) S.P.add(i % 3 ? SH.spark : SH.glint, s.home.clone().add(V(rand(-1, 1) * K, rand(0.1, 1), rand(-1, 1) * K)), V(0, rand(1.5, 4), 0), { c: pal[1], c2: pal[2], s: i % 3 ? 0.05 : 0.25, life: rand(0.6, 1.2), delay: rand(0, 0.4), str: 0.05, I: 1.5, wob: 3 });
      groundRing(S, s.home, 3 * K, { pal, life: 0.6 });
      await anim(0.5 * T, (k) => { s.c.flash(0xc8d8ff, k * 2); o.scale.setScalar(Math.max(0.01, s.s * (1 - ease.in(k)))); o.position.y = y0 * (1 - k); }, ease.lin);
      dust(S, s.home, 8, { c: 0xf0f4ff, s: 0.6 * K });
    }
  } finally { o.visible = false; o.rotation.copy(rot); o.scale.setScalar(s.s); o.position.copy(s.home); s.c.lunge = 0; s.c.flash(); }
}

export async function victory(B, s) {
  const S = stageOf(B), o = s.c.obj, K = size(s), pal = PAL.gold, tp = speciesPal(s), c = mid(s);
  const e = extents(s), d = 2.8 + Math.max(s.h, 1.5) * 2.1 + Math.min(s.r, 2) * 0.5 + Math.max(0, e.w - 1.2) * 1.3, fwd = s.mine ? -1 : 1;
  const quick = B.pace?.tier === 'brisk', grand = B.pace?.tier === 'boss';
  const camAt = (a, k) => V(s.home.x + Math.sin(a) * d * k, s.cy * 0.9 + 0.3, s.home.z + fwd * Math.cos(a) * d * k);
  S.camSet(camAt(0.9, 1.15), c, 42);
  // Bring the trainer in beside the winner so they cheer together.
  const coach = (B.arena?.hd || B.director?.hd) && s.mine && B.humans?.[0];
  if (coach) {
    const a = 0.6, side = Math.max(Math.min(e.w, 2.6), 0.8) + 1.9, back = 2.6;
    const x = s.home.x + Math.cos(a) * side - Math.sin(a) * back, z = s.home.z + Math.sin(a) * side + Math.cos(a) * back;
    const eye = camAt(0.4, 1);
    coach.obj.position.set(x, 0, z); coach.obj.rotation.y = Math.atan2(eye.x - x, eye.z - z);
  }
  const acted = play(s, 'happy', { dur: 1.4 });
  sigil(S, s.home, 2.4 * K, pal, 2.2, 1.5);
  groundRing(S, s.home, 5 * K, { pal, life: 0.8 });
  helices(S, s.home, Math.min(s.r, 2) + 0.5, s.h + 1.5, 1.2, pal, 2, 0.14 * K);
  const conf = [0xff5a6a, 0xffc83a, 0x4ac0ff, 0x7ad860, 0xc080ff];
  for (const sd of [-1, 1]) for (let i = 0; i < cnt(quick ? 14 : grand ? 45 : 30); i++) S.P.add(SH.shard, V(s.home.x + sd * 2.5 * K, 0.3, s.home.z), V(-sd * rand(1, 4), rand(7, 11), rand(-2, 2)), { c: conf[i % 5], s: rand(0.08, 0.13), s1: 0.1, life: rand(1.8, 2.8), g: 5, drag: 1.8, wob: 4, spin: rand(-10, 10), I: 0.2 });
  for (let i = 0; i < (quick ? 1 : grand ? 5 : 3); i++) S.after(0.2 + i * (quick ? 0 : grand ? 0.28 : 0.35), () => { const q = c.clone().add(V((quick ? 0 : [0, -1, 1, -1.8, 1.8][i]) * 2.2 * K, s.h * 0.6 + 1 + (i % 2) * 0.6, -fwd * 1.5)); const pp = i === 0 ? pal : tp; sparks(S, q, 28, 9, { pal: pp, g: 3, l: 1.6, drag: 3 }); flare(S, q, 1.3, { pal: pp }); glints(S, q, 8, 1.2, { pal: pp }); });
  glints(S, c, 20, 2.2 * K, { pal, over: 1.4, rise: 0.8 });
  try {
    await anim(quick ? 0.9 : 1.5, (k, t) => { S.camLock(camAt(lerp(0.9, 0.35, k), lerp(1.15, 1, k)), c, 42); if (!acted) o.position.y = Math.abs(Math.sin(t * Math.PI * 3)) * 0.5 * (1 - t * 0.5); }, ease.io);
  } finally { o.position.copy(s.home); }
  B.drift = V(0.6, 0.1, 0); B.camK = 2;
}
