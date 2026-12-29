import * as THREE from 'three';
import { TYPES, DEX } from '../../data.js';

import { stageOf, V, TAU, cnt, seg, rdir, anim, wait, ease, clamp, lerp, rand, SH, PAL, CARD, palOf } from './stage.js';
import { snd, ring, groundRing, star, flare, cracks, sparks, glints, dust, drops, gather, flames, leaves, slash, streak, pillar, crown } from './kit.js';
import { vortex } from './water.js';

const play = (s, n, o) => { try { return s.c.play?.(n, o) || 0; } catch (e) { return 0; } };
const mid = (s) => s.home.clone().setY(s.cy);
const size = (s) => clamp(Math.max(s.h, Math.min(s.r, 2.5) * 1.2) / 1.8, 0.8, 2);
export function typePal(type) {
  if (type === 'water') return PAL.surgewater; if (type === 'fire') return PAL.fire; if (type === 'normal') return PAL.gold; if (type === 'flying') return PAL.wing;
  return TYPES[type] ? palOf(TYPES[type][0]) : PAL.gold;
}
const speciesPal = (s) => typePal(DEX[s.b?.m?.id]?.types?.[0]);

function sigil(S, p, r, pal, life, spin = 2) {
  return S.card(CARD.sigil, { pal, life, glow: 1, order: 3, ext: [spin, 0, 0, 0], fn: (f, k) => { f.mesh.position.set(p.x, 0.1, p.z); f.mesh.rotation.x = -Math.PI / 2; f.mesh.scale.setScalar(r); f.k = ease.out(seg(k, 0, 0.3)); f.op = 1 - seg(k, 0.7, 1); } });
}
function helices(S, p, r, h, dur, pal, n = 3, w = 0.25) { return vortex(S, p, r, h, dur, { energy: true, pal, n, w, glow: 1, turns: 1 }); }

// A small opening ball, built once.
let ball;
function getBall() {
  if (ball) return ball;
  const g = new THREE.Group(), r = 0.2;
  const half = new THREE.SphereGeometry(r, 24, 12, 0, TAU, 0, Math.PI / 2);
  const M = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.25, side: THREE.DoubleSide });
  const top = new THREE.Group(); top.position.z = -r; const tm = new THREE.Mesh(half, M(0xe8282a)); tm.position.z = r; top.add(tm);
  const bot = new THREE.Mesh(half, M(0xf4f4f4)); bot.rotation.x = Math.PI;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.02, r * 1.02, r * 0.14, 24, 1, true), M(0x151515));
  const core = new THREE.Mesh(new THREE.SphereGeometry(r * 0.8, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 3.4, 4) }));
  g.add(top, bot, band, core); g.userData.top = top;
  return (ball = g);
}

export async function sendOut(B, s) {
  const S = stageOf(B), o = s.c.obj, K = size(s), pal = PAL.ball, tp = speciesPal(s);
  const p = s.home.clone().setY(1), c = mid(s);
  const b = getBall(); b.position.copy(p); b.scale.setScalar(1); b.rotation.set(0, s.mine ? Math.PI * 0.8 : 0.6, 0); b.userData.top.rotation.x = 0; S.root.add(b);
  try {
    flare(S, p, 2.0 * K, { pal, life: 0.3, sx: 1.5 });
    star(S, p, 1.3 * K, { pal, life: 0.25, glow: 0.8 });
    await anim(0.1, (k) => { b.userData.top.rotation.x = -1.2 * k; }, ease.out);
    S.light(c, 0xcfe8ff, 200); S.post({ flash: 0.18, col: 0xd8ecff, ab: 0.3, shock: 0.5, at: p });
    ring(S, p, 2.2 * K, { pal, face: 'cam', life: 0.4, w: 0.25 });
    groundRing(S, s.home, 4.5 * K, { pal, life: 0.6 });
    sigil(S, s.home, 1.7 * K, tp, 1.1);
    pillar(S, s.home, (s.r + 0.4), 7 * K, { pal, life: 0.7 });
    helices(S, s.home, Math.min(s.r, 2) + 0.5, s.h + 0.8, 0.7, tp, 2, 0.14 * K);
    sparks(S, p, 28, 12 * K, { pal, g: 2 });
    for (let i = 0; i < 8; i++) { const d = rdir(3 * K); d.y = Math.abs(d.y) * 0.8; streak(S, p, p.clone().add(d), { c1: p.clone().addScaledVector(d, 0.5).add(V(-d.z, 0.5, d.x).multiplyScalar(0.4)), pal: i % 2 ? pal : tp, r: 0.12 * K, life: 0.5, len: 0.6 }); }
    glints(S, c, 16, 1.6 * K, { pal: tp, over: 0.7, s: 0.2, rise: 1 });
    S.grassWave(s.home, 6, 0.7);
    o.visible = true; o.scale.setScalar(0.01);
    await anim(0.5, (k, t) => {
      o.scale.setScalar(Math.max(0.01, s.s * ease.back(seg(t, 0, 0.8))));
      o.position.y = Math.max(0, (1 - s.cy) * (1 - t)) * 0.5 + Math.sin(Math.PI * t) * 0.5;
      s.c.flash(0xe8f4ff, 3 * (1 - ease.out(seg(t, 0.3, 1))));
      b.scale.setScalar(Math.max(0.001, 1 - seg(t, 0.1, 0.5))); b.position.y = 1 + t;
    }, ease.lin);
  } finally { b.removeFromParent(); o.visible = true; o.scale.setScalar(s.s); o.position.copy(s.home); s.c.flash(); }
  dust(S, s.home, 8, { r: Math.min(s.r, 2) * 0.8, sp: 3.5 });
  play(s, 'intro', { dur: 1.0 });
}

export async function surgeCharge(B, s, mv) {
  const S = stageOf(B), K = size(s), type = mv?.type, pal = typePal(type), c = mid(s), R = Math.min(s.r, 2.2);
  const fwd = s.mine ? -1 : 1, d = 4 + s.h * 1.8 + R;
  const camAt = (a, y, dd) => V(s.home.x + Math.sin(a) * dd, y, s.home.z + fwd * Math.cos(a) * dd);
  S.camSet(camAt(1.0, 0.6, d), c, 46);
  play(s, 'charge', { dur: 1.1 });
  S.setDim(0.7, 5); S.setVig(0.5);
  try {
    sigil(S, s.home, (R + 1.8) * 1.1, pal, 1.4, 4);
    sigil(S, s.home, (R + 1.8) * 0.7, PAL.gold, 1.4, -5);
    pillar(S, s.home, R + 1.0, 14, { pal, life: 1.3, glow: 1 });
    if (type === 'water') { vortex(S, s.home, R + 0.7, s.h + 2.5, 1.3, { n: 3, w: 0.18, pal, glow: 0.8 }); crown(S, s.home, R + 1.5, 1.2, { pal }); }
    else helices(S, s.home, R + 0.7, s.h + 3, 1.3, pal, 4, 0.2 * K);
    gather(S, c, 70, 4.5 * K, { pal, over: 0.7, life: 0.3, s: 0.06 });
    S.emit(1, 60, () => { const a = rand(0, TAU), q = V(s.home.x + Math.cos(a) * (R + 0.5), 0.1, s.home.z + Math.sin(a) * (R + 0.5)); S.P.add(SH.spark, q, V(0, rand(6, 12), 0), { c: PAL.gold[2], c2: pal[1], s: 0.05, life: 0.5, str: 0.06, I: 2.5 }); });
    if (type === 'fire') S.emit(1, 30, () => flames(S, s.home.clone().add(V(rand(-R, R), 0.3, rand(-R, R))), 1.4, 3, { s: 0.5 }));
    if (type === 'water') S.emit(1, 50, () => drops(S, s.home.clone().add(V(rand(-2, 2), 0.2, rand(-2, 2))), 1.4, 0.5, { up: 4, g: -2, s: 0.05, life: 0.7 }));
    if (type === 'grass' || type === 'flying' || type === 'bug') leaves(S, c, 20, 5);
    for (let i = 0; i < 3; i++) S.after(i * 0.3, () => { groundRing(S, s.home, 6 * K, { pal, life: 0.6 }); if (type !== 'water') dust(S, s.home, 6, { r: R + 0.5, sp: 5, s: 0.5 }); });
    S.grassWave(s.home, 12, 1);
    await anim(1.0, (k, t) => {
      s.c.flash(pal[1], 0.1 + 0.25 * t + Math.sin(t * 40) * 0.06); s.c.lunge = s.c.hd ? 0 : -0.6 * k;
      S.light(s.home, pal[1], 150); S.shake(0.08 + 0.12 * t);
      S.camLock(camAt(lerp(1.0, 0.55, k), lerp(0.6, s.cy * 0.8, k), d * lerp(1.1, 0.85, k)), c, lerp(48, 40, k));
    }, ease.io);
    flare(S, c, 3.5 * K, { pal, life: 0.35, sx: 1.8 });
    ring(S, c, 5 * K, { pal, face: 'cam', life: 0.4 });
    S.post({ flash: 0.3, col: pal[2], blur: 0.5, ab: 0.5, shock: 0.8, at: c });
  } finally { s.c.flash(); s.c.lunge = 0; S.setDim(0, 2.5); S.setVig(S.vig0); }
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
  const rot = o.rotation.clone();
  try {
    const d = play(s, 'faint', { dur: 1.0 });
    // dizzy stars
    for (let i = 0; i < 3; i++) S.P.add(SH.glint, V(s.home.x, s.h + 0.2, s.home.z), null, { orb: { x: s.home.x, z: s.home.z, r: 0.6 * K, r1: 0.6 * K, a: (i / 3) * TAU, w: 7 }, c: 0xffe070, s: 0.3, life: 0.8, I: 1.5, spin: 5 });
    if (d > 0) { await wait(clamp(d, 0.4, 1.0)); dust(S, s.home, 8, { r: Math.min(s.r, 2) * 0.7 }); }
    else {
      await anim(0.3, (k) => { s.c.lunge = -k; });
      await anim(0.4, (k) => { o.rotation.z = rot.z + k * 1.25; o.position.y = k * Math.min(s.r, 1.5) * 0.3; }, ease.in);
      dust(S, s.home, 12, { r: Math.min(s.r, 2), sp: 4, s: 0.6 * K }); S.shake(0.25);
      await wait(0.2);
    }
    const y0 = o.position.y;
    if (owned) {
      const pal = PAL.red, to = c.clone().add(V(0, 1.5, s.mine ? 6 : -6)); snd('pop');
      streak(S, c, to, { pal, r: 0.5 * K, life: 0.6, len: 1, delay: 0.15 });
      await anim(0.45, (k) => { s.c.flash(0xff3020, 0.5 + k * 2.5); o.scale.setScalar(Math.max(0.01, s.s * (1 - k))); o.position.y = y0 + k * s.cy; }, ease.in);
      flare(S, c, 1.8 * K, { pal, life: 0.3 }); sparks(S, c, 20, 8, { pal, g: 0 });
    } else {
      const pal = [0x8090c0, 0xc0d0ff, 0xe8f0ff, 0xffffff];
      for (let i = 0; i < cnt(36); i++) S.P.add(i % 3 ? SH.spark : SH.glint, s.home.clone().add(V(rand(-1, 1) * K, rand(0.1, 1), rand(-1, 1) * K)), V(0, rand(1.5, 4), 0), { c: pal[1], c2: pal[2], s: i % 3 ? 0.05 : 0.25, life: rand(0.6, 1.2), delay: rand(0, 0.4), str: 0.05, I: 1.5, wob: 3 });
      groundRing(S, s.home, 3 * K, { pal, life: 0.6 });
      await anim(0.5, (k) => { s.c.flash(0xc8d8ff, k * 2); o.scale.setScalar(Math.max(0.01, s.s * (1 - ease.in(k)))); o.position.y = y0 * (1 - k); }, ease.lin);
      dust(S, s.home, 8, { c: 0xf0f4ff, s: 0.6 * K });
    }
  } finally { o.visible = false; o.rotation.copy(rot); o.scale.setScalar(s.s); o.position.copy(s.home); s.c.lunge = 0; s.c.flash(); }
}

export async function victory(B, s) {
  const S = stageOf(B), o = s.c.obj, K = size(s), pal = PAL.gold, tp = speciesPal(s), c = mid(s);
  const d = 3.6 + s.h * 1.7 + Math.min(s.r, 2) * 0.5, fwd = s.mine ? -1 : 1;
  const camAt = (a, k) => V(s.home.x + Math.sin(a) * d * k, s.cy * 0.9 + 0.3, s.home.z + fwd * Math.cos(a) * d * k);
  S.camSet(camAt(0.9, 1.15), c, 42);
  // Bring the trainer in beside the winner so they cheer together.
  const coach = B.arena?.hd && s.mine && B.humans?.[0];
  if (coach) {
    const a = 0.6, side = Math.max(s.r, 0.8) + 1.9, back = 2.6;
    const x = s.home.x + Math.cos(a) * side - Math.sin(a) * back, z = s.home.z + Math.sin(a) * side + Math.cos(a) * back;
    const eye = camAt(0.4, 1);
    coach.obj.position.set(x, 0, z); coach.obj.rotation.y = Math.atan2(eye.x - x, eye.z - z);
  }
  const acted = play(s, 'happy', { dur: 1.4 });
  sigil(S, s.home, 2.4 * K, pal, 2.2, 1.5);
  groundRing(S, s.home, 5 * K, { pal, life: 0.8 });
  helices(S, s.home, Math.min(s.r, 2) + 0.5, s.h + 1.5, 1.2, pal, 2, 0.14 * K);
  const conf = [0xff5a6a, 0xffc83a, 0x4ac0ff, 0x7ad860, 0xc080ff];
  for (const sd of [-1, 1]) for (let i = 0; i < cnt(30); i++) S.P.add(SH.shard, V(s.home.x + sd * 2.5 * K, 0.3, s.home.z), V(-sd * rand(1, 4), rand(7, 11), rand(-2, 2)), { c: conf[i % 5], s: rand(0.08, 0.13), s1: 0.1, life: rand(1.8, 2.8), g: 5, drag: 1.8, wob: 4, spin: rand(-10, 10), I: 0.2 });
  for (let i = 0; i < 3; i++) S.after(0.2 + i * 0.35, () => { const q = c.clone().add(V((i - 1) * 2.2 * K, s.h * 0.6 + 1 + (i % 2) * 0.6, -fwd * 1.5)); const pp = i === 1 ? pal : tp; sparks(S, q, 28, 9, { pal: pp, g: 3, l: 1.6, drag: 3 }); flare(S, q, 1.3, { pal: pp }); glints(S, q, 8, 1.2, { pal: pp }); });
  glints(S, c, 20, 2.2 * K, { pal, over: 1.4, rise: 0.8 });
  try {
    await anim(1.5, (k, t) => { S.camLock(camAt(lerp(0.9, 0.35, k), lerp(1.15, 1, k)), c, 42); if (!acted) o.position.y = Math.abs(Math.sin(t * Math.PI * 3)) * 0.5 * (1 - t * 0.5); }, ease.io);
  } finally { o.position.copy(s.home); }
  B.drift = V(0.6, 0.1, 0); B.camK = 2;
}
