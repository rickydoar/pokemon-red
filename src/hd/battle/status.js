import { V, TAU, cnt, seg, rdir, anim, wait, ease, clamp, lerp, rand, SH, PAL, CARD, TPAL, XPAL, play, mid, size, rad, head, onBody, pace, typePal, sigil, helices, aura, bolt, sweep, shield, pulse, camRight, camUp, orbit } from './fx.js';
import { stageOf } from '../vfx/stage.js';
import { POST } from '../shared.js';
import { snd, ring, groundRing, star, flare, glowAt, groundPatch, sparks, glints, dust, embers, flames, leaves, streak, burn, faceCam } from '../vfx/kit.js';
import { GL, glyph, rays, shaft } from './glyphs.js';
import { extents } from './framing.js';

// Status conditions, stat changes, healing, growth and other in-fight beats.

// Frame the subject unless the camera is already on it.
function focus(B, s, o) {
  const D = B.director; if (!D?.hd || !D.beat) return;
  const other = B.other?.(s) || { home: V(0, 0, -s.home.z), h: s.h };
  const near = B.kind !== 'idle' && D.subject && D.subject.distanceTo(mid(s)) < 1.5 + s.r;
  D.beat(s, other, { cut: !near, ...o });
  const c = B.camera; if (!near) { c.position.copy(B.camPos); c.lookAt(B.camLook); c.updateMatrixWorld(); }
}
// Chevrons flanking the body, clear of the face.
function arrows(S, s, up, pal, n) {
  const K = size(s), Rt = camRight(S).setY(0).normalize(), w = Math.max(extents(s).w, 0.6) + 0.45 * K;
  for (let i = 0; i < n; i++) {
    const sd = i % 2 ? 1 : -1, d = i * 0.09, q = s.home.clone().addScaledVector(Rt, sd * (w + ((i >> 1) % 2) * 0.45 * K));
    S.card(CARD.chevron, { pal, life: 0.7 + d, glow: 0.8, order: 26, depthTest: false, fn: (f) => {
      const k = seg(f.t, d, d + 0.7), u = ease.out(k); f.mesh.visible = k > 0;
      f.mesh.position.copy(q).setY(lerp(0.4, s.h + 0.2, up ? u : 1 - u)); faceCam(S, f.mesh, up ? 0 : Math.PI); f.mesh.scale.setScalar(0.36 * K); f.op = Math.min(1, Math.sin(Math.PI * k) * 1.6);
    } });
  }
}
const react = (s, power = 0.4) => { s.c.wobble = Math.max(s.c.wobble || 0, 0.6); play(s, 'hit', { power }); };

function zee(S, s, i) {
  const K = size(s), R = camRight(S), p = head(s, 0.05).addScaledVector(R, 0.3 * K);
  glyph(S, GL.zee, p, { c: 0x9ab4ff, s: 0.3 * K, s1: (0.5 + i * 0.07) * K, v: R.clone().multiplyScalar(0.7 * K).setY(0.75 * K), life: 1.3, delay: i * 0.28, rot: -0.25 + i * 0.12, sway: 0.5, I: 0.5 });
}
function dizzy(S, s, dur) {
  const K = size(s), c = head(s, 0.25), r = clamp(extents(s).w, 0.5, 1.1) * 0.9 + 0.15;
  for (let i = 0; i < 4; i++) glyph(S, GL.star, c, { c: i % 2 ? 0xffd84a : 0xfff0a0, s: 0.3 * K, life: dur, I: 0.7, fn: (it, k) => {
    const a = it.t * 6 + (i / 4) * TAU; it.p.set(c.x + Math.cos(a) * r, c.y + Math.sin(a * 2) * 0.08, c.z + Math.sin(a) * r);
    it.rot = it.t * 3; it.a = Math.min(1, it.t * 6, (1 - k) * 5); it.size = it.s * (0.85 + 0.25 * Math.sin(a));
  } });
}
function toxic(S, s, n, over) {
  const K = size(s);
  for (let i = 0, N = cnt(n); i < N; i++) S.P.add(SH.bubble, onBody(s), V(rand(-0.2, 0.2), rand(0.8, 1.8), rand(-0.2, 0.2)), { c: i % 3 ? 0xb050f0 : 0xe090ff, s: rand(0.08, 0.2) * K, s1: 0.24 * K, life: rand(0.5, 0.9), delay: rand(0, over), I: 0.8, wob: 2, fade: 0.1 });
}
function zap(S, s, n = 3) {
  const Rt = camRight(S), c = mid(s), K = size(s);
  for (let i = 0; i < n; i++) { const an = rand(0, TAU), d = Rt.clone().multiplyScalar(Math.cos(an)).setY(Math.sin(an)), a = c.clone().addScaledVector(d, 0.3 * K), b = c.clone().addScaledVector(d, 1.3 * K); b.y = Math.max(0.1, b.y); bolt(S, a, b, { n: 4, r: 0.1 * K, life: 0.22, jit: 0.22 }); }
}

// kind: par psn brn slp conf flinch wake calm. mode: 'on' (inflicted) or 'tick' (acting up).
export async function status(B, s, kind, mode = 'on') {
  const S = stageOf(B), K = size(s), c = mid(s), R = rad(s), tick = mode === 'tick', T = pace(B);
  if (kind !== 'calm' && kind !== 'wake') focus(B, s, { fill: 0.44, sy: 0.54, life: 1.2 });
  let hold = 0.45;
  switch (kind) {
    case 'par': {
      const pal = TPAL.electric; snd('electric');
      pulse(S, s, 0xffd020, 0.45, 0.7, 4); react(s, 0.3);
      for (let i = 0; i < 6; i++) S.after(i * 0.1, () => { zap(S, s, 3); sparks(S, onBody(s), 5, 6, { pal, g: 0 }); });
      for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; glyph(S, GL.bolt, c.clone().addScaledVector(camRight(S), (i - 1) * (R + 0.2)).setY(c.y + (i === 1 ? s.h * 0.6 : 0.2)), { c: 0xffd820, s: 0.5 * K, life: 0.5, delay: i * 0.12, rot: Math.sin(a) * 0.5, I: 1.2 }); }
      groundRing(S, s.home, (R + 1.2) * 1.2, { pal, life: 0.4 }); S.light(c, 0xffd040, 90);
      break;
    }
    case 'psn': {
      const pal = TPAL.poison; snd('debuff');
      pulse(S, s, 0xa040e0, 0.5, 0.8, 2); if (tick) react(s, 0.35);
      toxic(S, s, 26, 0.5);
      groundPatch(S, s.home, R + 1.1, [0x3a1060, 0x8a30c0], { life: 1.4, a: 0.55 });
      for (let i = 0; i < 3; i++) glyph(S, GL.drop, c.clone().addScaledVector(camRight(S), (i - 1) * (R + 0.3)).setY(s.h * (i === 1 ? 1.15 : 0.7)), { c: 0xc070ff, s: 0.24 * K, v: V(0, -0.6, 0), life: 0.7, delay: i * 0.1 });
      sweep(S, s.home, R + 0.3, s.h, 0.2, pal, 0.6);
      for (let i = 0; i < 8; i++) S.P.add(SH.drop, onBody(s), V(0, -1, 0), { c: 0xa040e0, s: 0.06 * K, life: 0.6, g: 10, delay: rand(0, 0.4), floor: 1, I: 0.6 });
      break;
    }
    case 'brn': {
      snd('fire'); pulse(S, s, 0xff5010, 0.5, 0.7, 2); if (tick) react(s, 0.35);
      burn(S, s.home, R + 0.3, 0.9, 4);
      S.emit(0.5, 26, () => flames(S, onBody(s, 1.1), 1.4, 1.5, { s: 0.26 * K, r: 0.1 }));
      embers(S, c, 24, 3, { r: R * 0.7, over: 0.4 }); 
      glowAt(S, s.home, R + 2, { pal: PAL.fire, ground: true, glow: 0.6, life: 0.9 }); S.light(c, 0xff6020, 100);
      break;
    }
    case 'slp': {
      const pal = XPAL.sleep; snd('back');
      for (let i = 0; i < 3; i++) zee(S, s, i);

      if (!tick) { sweep(S, s.home, R + 0.3, s.h + 0.3, 0.2, pal, 0.8); sweep(S, s.home, R + 0.2, s.h + 0.3, 0.2, pal, 1, { delay: 0.2 }); glints(S, c, 10, R + 0.4, { pal, rise: -0.6, over: 0.5 }); }
      pulse(S, s, 0x6070c0, 0.4, 0.8, 1);
      anim(0.9, (k) => { s.c.lunge = Math.sin(k * Math.PI) * 0.5; });
      hold = 0.6; break;
    }
    case 'conf': {
      const pal = TPAL.psychic; snd('psychic');
      dizzy(S, s, 1.3);
      glyph(S, GL.swirl, head(s, 0.75 * K), { c: 0xff80c8, s: 0.42 * K, life: 0.9, spin: -8, I: 0.7 });
      helices(S, s.home, R + 0.3, s.h + 0.3, 0.8, pal, 2, 0.1 * K, { turns: 1.6, spin: -9 });
      if (tick) { S.after(0.25, () => { star(S, c, 1.1 * K, { pal: PAL.hit, life: 0.25, glow: 0.7 }); sparks(S, c, 14, 10); react(s, 0.6); S.shake(0.3); }); }
      else { const r0 = s.c.obj.rotation.y; anim(0.8, (k) => { s.c.obj.rotation.y = r0 + Math.sin(k * TAU * 1.5) * 0.35 * (1 - k); }, ease.lin).then(() => (s.c.obj.rotation.y = r0)); }
      break;
    }
    case 'flinch': {
      react(s, 0.5); pulse(S, s, 0xffffff, 0.5, 0.3, 1);
      const Rt = camRight(S), h = head(s, 0);
      for (const d of [-1, 1]) for (let i = 0; i < 3; i++) { const dir = Rt.clone().multiplyScalar(d).setY(0.1 + i * 0.55).normalize(); S.P.add(SH.spark, h.clone().addScaledVector(dir, 0.45 * K).setY(h.y - 0.2 * K + dir.y * 0.3 * K), dir.multiplyScalar(1.6 * K), { c: 0xfff0a0, c2: 0xffa040, s: 0.08 * K, s1: 0.05, life: 0.5, str: 0.2, drag: 3, I: 1.5 }); }
      glyph(S, GL.drop, h.clone().addScaledVector(Rt, 0.55 * K).setY(h.y - 0.3 * K), { c: 0x80c8ff, s: 0.32 * K, v: V(0, -0.3, 0), life: 0.7, I: 0.3 });
      hold = 0.25; break;
    }
    case 'wake': case 'calm': {
      const pal = kind === 'wake' ? XPAL.sleep : TPAL.psychic;
      ring(S, head(s, 0), 1.4 * K, { pal, face: 'cam', life: 0.4 }); glints(S, head(s, 0), 8, 0.8 * K, { pal });
      if (!play(s, 'hop', { dur: 0.5 })) anim(0.35, (k) => (s.c.obj.position.y = Math.sin(k * Math.PI) * 0.3));
      hold = 0.15; break;
    }
  }
  await wait(hold * T);
}

// Quiet ongoing tells while a fighter carries a condition.
export function ambient(B, S, dt) {
  // Depth of field would smear these, so they wait for a sharp frame.
  if (!(dt > 0) || POST.aperture > 0.05) return;
  for (const s of B.sides || []) {
    const m = s.b?.m; if (!m || !s.c.obj.visible || m.hp <= 0 || s.c.obj.position.distanceToSquared(s.home) > 0.5) continue;
    const st = m.status, conf = s.b.conf > 0;
    if (!st && !conf) continue;
    if ((s._amb = (s._amb ?? 1) - dt) > 0) continue;
    const K = size(s);
    if (conf && (!st || rand() < 0.4)) { dizzy(S, s, 1.2); s._amb = 2.6; continue; }
    if (st === 'slp') { zee(S, s, 0); s._amb = 1.3; }
    else if (st === 'par') { zap(S, s, 1); s._amb = rand(1.2, 2.4); }
    else if (st === 'psn') { toxic(S, s, 4, 0.4); s._amb = 1.1; }
    else if (st === 'brn') { flames(S, onBody(s), 3, 0.8, { s: 0.2 * K, r: 0.1 }); embers(S, mid(s), 4, 1, { r: 0.5 }); s._amb = 0.9; }
    else s._amb = 2;
  }
}

const STATC = { atk: [0xc02a10, 0xff5a2a, 0xffb080, 0xfff0e8], def: [0xc07010, 0xffb030, 0xffe090, 0xfffbe8], spa: [0xb02070, 0xff5aa8, 0xffb0d8, 0xfff0f8], spd: [0x1a8a60, 0x40d890, 0xa0ffc8, 0xf0fff8], spe: [0x1080b0, 0x40c8f0, 0xa8ecff, 0xf0fcff], acc: [0x7040c0, 0xa880ff, 0xd8c0ff, 0xffffff] };
export async function stat(B, s, key, v, light = false) {
  const S = stageOf(B), K = size(s), c = mid(s), R = rad(s), up = v > 0, big = Math.abs(v) > 1;
  const pal = up ? STATC[key] || XPAL.up : XPAL.down, e = extents(s), lo = Math.max(0.15, e.lo * 0.7), hi = s.h + 0.4;
  snd(up ? 'buff' : 'debuff');
  if (light) {
    // The move's own effect staged the change; add only the arrows, in its shot.
    if (B.director?.cur) B.director.apGoal = 0; else if (B.kind === 'custom') { POST.aperture = 0; POST.focus = 0; }
    arrows(S, s, up, pal, big ? 6 : 4);
    await wait(0.2 * pace(B)); return;
  }
  focus(B, s, { fill: 0.42, sy: 0.53, life: 1.2 });
  aura(S, s.home, R + 0.35, s.h + 1.2, pal, 1.0, { down: !up, a: 0.4 });
  const n = big ? 3 : 2;
  for (let i = 0; i < n; i++) sweep(S, s.home, R + 0.35, up ? lo : hi, up ? hi : lo, pal, 0.65 + i * 0.2, { delay: i * 0.2, grow: up ? 1.15 : 0.8 });
  arrows(S, s, up, pal, big ? 6 : 4);
  for (let i = 0, N = cnt(big ? 40 : 24); i < N; i++) { const a = rand(0, TAU), q = V(s.home.x + Math.cos(a) * (R + 0.2), up ? lo : hi, s.home.z + Math.sin(a) * (R + 0.2)); S.P.add(SH.spark, q, V(0, (up ? 1 : -1) * rand(4, 7), 0), { c: pal[2], c2: pal[1], s: 0.04, life: 0.4, str: 0.08, I: 1.8, delay: rand(0, 0.5) }); }
  if (up) {
    if (key === 'def' || key === 'spd') shield(S, s.home, Math.max(R + 0.6, s.h * 0.95), pal, 1.0);
    if (key === 'spe') helices(S, s.home, R + 0.6, s.h + 0.5, 0.8, pal, 2, 0.07, { spin: 14 });
    if (key === 'atk' || key === 'spa') { groundRing(S, s.home, R + 1.8, { pal, life: 0.5 }); flare(S, c, 1.2 * K, { pal, life: 0.3, glow: 0.8 }); }
    if (!play(s, 'taunt', { dur: 0.8 })) play(s, 'charge', { dur: 0.6 });
    if (big) S.post({ ab: 0.25, shock: 0.3, at: c });
  } else {
    react(s, 0.25); dust(S, s.home, 5, { r: R * 0.8, c: 0x8090d0, a: 0.4, s: 0.4 });
  }
  pulse(S, s, pal[1], 0.35, 0.7, big ? 3 : 2); S.light(c, pal[1], 70);
  await wait(0.4 * pace(B));
}

// kind: heal cure pp revive drain
export async function heal(B, s, kind = 'heal', from = null) {
  const S = stageOf(B), K = size(s), c = mid(s), R = rad(s);
  const pal = { cure: XPAL.cure, pp: XPAL.pp, revive: PAL.gold }[kind] || XPAL.heal;
  if (kind === 'drain' && from) {
    const a = mid(from);
    for (let i = 0; i < 10; i++) {
      const off = rdir(2.2).setY(rand(0.5, 2.5)), ctl = a.clone().lerp(c, 0.5).add(off), d = i * 0.04;
      streak(S, a, c, { c1: ctl, pal, r: 0.08, life: 0.6 + d, delay: d, len: 0.4, ease: ease.io });
      glyph(S, GL.orb, a, { c: pal[2], s: 0.35, life: 0.6, delay: d, I: 1, fn: (it, k) => { const t = ease.io(k), u = 1 - t; it.p.set(0, 0, 0).addScaledVector(a, u * u).addScaledVector(ctl, 2 * u * t).addScaledVector(c, t * t); it.size = 0.35 * Math.sin(Math.PI * Math.min(1, k * 1.1 + 0.1)); } });
    }
    await wait(0.5);
  } else if (kind !== 'drain') focus(B, s, { fill: 0.42, sy: 0.53, life: 1.6 });
  if (kind === 'drain' || kind === 'move') snd('heal');
  const small = kind === 'drain' ? 0.6 : 1;
  sigil(S, s.home, (R + 1.0) * (small < 1 ? 0.8 : 1), pal, 1.3, 1.5, { glow: 0.8 });
  aura(S, s.home, R + 0.3, s.h + 1.5, pal, 1.2, { a: 0.35 });
  glowAt(S, s.home, R + 2.5, { pal, ground: true, glow: 0.6, life: 1.2 });
  sweep(S, s.home, R + 0.35, 0.15, s.h + 0.3, pal, 0.8);
  if (small === 1) { sweep(S, s.home, R + 0.25, 0.15, s.h + 0.3, pal, 1.0, { delay: 0.2 }); helices(S, s.home, R + 0.4, s.h + 0.8, 1.1, pal, 2, 0.1 * K, { spin: 5 }); }
  const Rt = camRight(S);
  for (let i = 0; i < (small < 1 ? 4 : 8); i++) {
    const side = i % 2 ? 1 : -1, q = s.home.clone().addScaledVector(Rt, side * rand(0.3, 1) * (R + 0.5)).setY(rand(0.3, s.h));
    glyph(S, kind === 'cure' || kind === 'revive' ? GL.star : kind === 'pp' ? GL.orb : GL.plus, q, { c: pal[1], s: rand(0.2, 0.32) * K, v: V(0, rand(0.8, 1.5), 0), life: 0.9, delay: i * 0.08, I: 0.8 });
  }
  glints(S, c, 18 * small, R + 0.8, { pal, over: 0.8, rise: 1.2 });
  for (let i = 0; i < cnt(16 * small); i++) S.P.add(SH.glow, V(0, rand(0.1, 1), 0), V(0, rand(1.5, 3), 0), { orb: orbit(s, R + 0.5, rand(0, TAU), 3, R * 0.6), c: pal[2], s: 0.18, s1: 0.05, life: 0.9, I: 1.5, delay: rand(0, 0.4) });
  if (kind === 'cure') { ring(S, c, 2.2 * K, { pal, face: 'cam', life: 0.5 }); dust(S, s.home, 6, { c: 0xe8f8ff, r: R, a: 0.5 }); }
  pulse(S, s, pal[1], 0.45, 0.9, 1); S.light(c, pal[1], 80);
  if (small === 1 && !play(s, 'happy', { dur: 1 })) anim(0.4, (k) => (s.c.obj.position.y = Math.sin(k * Math.PI) * 0.35));
  await wait(small < 1 ? 0.25 : 0.45 * pace(B));
}

export async function levelUp(B, s) {
  const S = stageOf(B), K = size(s), c = mid(s), R = rad(s), pal = PAL.gold;
  focus(B, s, { fill: 0.42, sx: 0.42, sy: 0.53, ang: 0.55, life: 2.5, swing: 0.12 });
  shaft(S, s.home, 5 * K, R + 1.2, pal[1], 1.6, 0.7);
  rays(S, c, 3.2 * K, pal[1], 1.8, 0.45);
  aura(S, s.home, R + 0.5, s.h + 3, pal, 1.3, { a: 0.4 });
  sigil(S, s.home, R + 1.4, pal, 2, 2);
  groundRing(S, s.home, R + 2.5, { pal, life: 0.7 });
  helices(S, s.home, R + 0.6, s.h + 1.5, 1.2, pal, 2, 0.1 * K);
  arrows(S, s, true, pal, 4);
  flare(S, c, 2.2 * K, { pal, life: 0.4, sx: 1.6 });
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, d = camRight(S).multiplyScalar(Math.cos(a)).addScaledVector(camUp(S), Math.sin(a)); glyph(S, GL.star, c, { c: i % 2 ? 0xffd040 : 0xfff2a0, s: 0.3 * K, v: d.multiplyScalar(6 * K), drag: 3.5, life: 1, spin: 4, delay: 0.05 }); }
  glints(S, c, 26, R + 1.4, { pal, over: 1.4, rise: 1.2, s: 0.26 });
  S.post({ flash: 0.12, col: 0xfff0c0 }); S.light(c, 0xffc040, 120);
  pulse(S, s, 0xffd060, 0.45, 0.8, 1);
  if (!play(s, 'happy', { dur: 1.3 })) anim(0.8, (k) => (s.c.obj.position.y = Math.abs(Math.sin(k * TAU)) * 0.45), ease.lin);
  await wait(0.35);
}

// The defender slips aside and the attack sails past.
export async function miss(B, D, A, mv) {
  const S = stageOf(B), o = D.c.obj, K = size(D), R = rad(D), pal = typePal(mv?.type);
  const dir = A?.home ? D.home.clone().sub(A.home).setY(0).normalize() : V(0, 0, D.mine ? 1 : -1);
  const side = V(-dir.z, 0, dir.x); if (side.x < 0) side.negate();
  const step = clamp(R + 1.0, 1.6, 2.6), c = mid(D), r0 = o.rotation.y;
  const wind = [0x7088b0, 0xb8cce8, 0xe8f0ff, 0xffffff];
  for (let i = 0; i < 6; i++) {
    const q = c.clone().addScaledVector(side, rand(-0.6, 0.6)).setY(rand(0.3, Math.max(1, D.h)));
    streak(S, q.clone().addScaledVector(dir, -4), q.clone().addScaledVector(dir, 5), { pal: i % 2 ? wind : pal, r: 0.07 * K, life: 0.4, delay: i * 0.03, len: 0.5 });
  }
  for (let i = 0; i < 4; i++) { const q = s0(D, rand(0.3, D.h)); streak(S, q, q.clone().addScaledVector(side, step), { pal: wind, r: 0.12 * K, life: 0.35, len: 0.9, glow: 0.5 }); }
  dust(S, D.home, 6, { r: 0.4, sp: 3, dir: side.clone().negate(), s: 0.45 * K });
  try {
    await anim(0.62, (k) => {
      const out = ease.out(seg(k, 0, 0.28)), back = ease.io(seg(k, 0.55, 1)), u = out * (1 - back);
      o.position.copy(D.home).addScaledVector(side, step * u); o.position.y = Math.sin(Math.PI * seg(k, 0, 0.3)) * 0.35 + Math.sin(Math.PI * seg(k, 0.55, 1)) * 0.2;
      o.rotation.y = r0 - u * 0.4 * (D.mine ? -1 : 1);
    }, ease.lin);
  } finally { o.position.copy(D.home); o.rotation.y = r0; }
  dust(S, D.home, 4, { r: R * 0.6, s: 0.35, sp: 2 });
}
const s0 = (s, y) => V(s.home.x, y, s.home.z);

export async function immune(B, D) {
  const S = stageOf(B), K = size(D), pal = [0x50586a, 0x98a0b4, 0xd0d6e4, 0xffffff], c = mid(D);
  ring(S, c, 1.8 * K, { pal, face: 'cam', life: 0.45, glow: 0.3 });
  for (let i = 0; i < 6; i++) S.P.add(SH.puff, c, rdir(2.5), { c: 0xc8ccd8, s: 0.2 * K, s1: 0.45 * K, grow: 1, life: 0.6, drag: 3, a: 0.6 });
}

export async function shiny(B, s) {
  const S = stageOf(B), K = size(s), c = mid(s), R = Math.max(rad(s), s.h * 0.5) + 0.5, Rt = camRight(S), U = camUp(S);
  const cols = [0xfff0a0, 0xffc8f0, 0xb8f0ff, 0xd8ffc0, 0xffe070];
  snd('item'); focus(B, s, { fill: 0.42, ang: s.mine ? 0.5 : 0.42, life: 1.5, push: -0.06 });
  // The classic ring of stars bursting outward, then a second inner ring.
  for (let w = 0; w < 2; w++) for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + w * 0.39, d = Rt.clone().multiplyScalar(Math.cos(a)).addScaledVector(U, Math.sin(a));
    glyph(S, GL.star, c, { c: cols[(i + w) % 5], life: 0.9, delay: w * 0.3, I: 1.1, fn: (it, k) => { it.p.copy(c).addScaledVector(d, R * (0.55 + (w ? 0.35 : 0.6) * ease.out(k))); it.size = (w ? 0.14 : 0.22) * K * Math.sin(Math.PI * k) ** 0.6; it.rot = k * 3; } });
  }
  rays(S, c, 2.6 * K, 0xffe8a0, 1.4, 0.4);
  flare(S, c, 1.3 * K, { pal: PAL.gold, life: 0.35, sx: 1.5, glow: 0.8 });
  ring(S, c, 2.0 * K, { pal: PAL.gold, face: 'cam', life: 0.6, w: 0.12 });
  S.after(0.3, () => ring(S, c, 1.7 * K, { pal: TPAL.fairy, face: 'cam', life: 0.6, w: 0.15 }));
  for (let i = 0; i < cnt(36); i++) S.P.add(SH.glint, c.clone().add(rdir(R * rand(0.6, 1.2))), V(0, 0.3, 0), { c: cols[i % 5], s: rand(0.12, 0.26) * K, life: rand(0.4, 0.8), delay: rand(0, 1.1), I: 2 });
  pulse(S, s, 0xfff0c0, 0.4, 0.6, 1);
  await wait(0.9);
}

export async function escape(B, s) {
  const S = stageOf(B), o = s.c.obj, K = size(s);
  dust(S, s.home, 12, { r: 0.6, sp: 4, s: 0.6 * K });
  for (let i = 0; i < 5; i++) { const q = s.home.clone().add(V(rand(-0.8, 0.8), rand(0.4, s.h), 0)); streak(S, q, q.clone().add(V(0, 0, 8)), { pal: XPAL.mist, r: 0.08, life: 0.6, delay: i * 0.04, len: 0.4, glow: 0.4 }); }
  S.emit(0.5, 20, () => dust(S, o.position, 1.5, { r: 0.3, sp: 1, s: 0.4 * K, life: 0.6 }));
}

export async function arrive(B, s) {
  const S = stageOf(B), K = size(s), R = rad(s), o = s.c.obj;
  if (!s.c.float) S.emit(0.6, 16, () => dust(S, o.position, 1.5, { r: R * 0.5, sp: 1.5, s: 0.4 * K, life: 0.6 }));
  if (!B.arena?.gym && B.arena?.biome !== 'cave' && !B.arena?.enclosed) leaves(S, o.position.clone().setY(0.5), 10, 3, { r: 0.8 });
}

export async function land(B, s) {
  const S = stageOf(B), K = size(s), R = rad(s);
  if (!s.c.float) dust(S, s.home, 10, { r: R * 0.8, sp: 3.5 * Math.sqrt(K), s: 0.55 * K });
  if (s.h > 3.2 && !s.c.float) { groundRing(S, s.home, R + 4, { pal: PAL.sand, life: 0.6, glow: 0.3 }); S.grassWave(s.home, 8); S.post({ ab: 0.2 }); }
}

export async function arm(B, s) {
  const S = stageOf(B), K = size(s);
  groundRing(S, s.home, 5 * K, { pal: PAL.gold, life: 0.6 });
  helices(S, s.home, rad(s) + 0.4, s.h + 1, 0.7, PAL.gold, 3, 0.12 * K);
  sparks(S, mid(s), 16, 8, { pal: PAL.gold, g: -2 });
}
export function armed(S, s, dt) {
  s._armAcc = (s._armAcc || 0) + dt * 40;
  while (s._armAcc >= 1) { s._armAcc--; S.P.add(SH.spark, V(0, 0.1, 0), V(0, rand(3, 6), 0), { orb: orbit(s, rad(s) + 0.3, rand(0, TAU), 3), c: 0xffd060, c2: 0xff5020, s: 0.045, life: 0.55, str: 0.05, I: 2.2 }); }
}
