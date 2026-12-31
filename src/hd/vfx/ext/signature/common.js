import { QUALITY } from '../../../shared.js';
import { KNOBS } from '../../../gfx/knobs.js';
import { V, UP, TAU, cnt, seg, rdir, ease, clamp, lerp, rand, SH, PAL } from '../../stage.js';
import { sparks, gather, dust, groundRing } from '../../kit.js';
import { tint, untint, camRight, camUp, camBack, scr } from '../mind/core.js';
import { measure, unexpr, unhide, onEnd, scaleOf, sizeOf, radOf, spanOf, bodyH, topOf, baseOf, reachOf, headOf, mouthOf, flash, expr } from '../mind/common.js';
import { wave, glintLine } from '../mind/cards.js';
import { cine, punch, hitStop } from './cam.js';
import { screen, sky, shock, nova, shockWall, maelstrom, grandSeal, rupture, corona, tower, COL } from './mats.js';
import { play as sound, defineSound } from './sound.js';

// Shared staging for the signature moves: the rare, low-PP attacks.
export { V, UP, TAU, cnt, seg, rdir, ease, clamp, lerp, rand, SH, PAL };
export { tint, camRight, camUp, camBack, scr, scaleOf, sizeOf, radOf, spanOf, bodyH, topOf, baseOf, reachOf, headOf, mouthOf, flash, expr, onEnd };
export { cine, punch, hitStop, screen, sky, shock, nova, shockWall, maelstrom, grandSeal, rupture, corona, tower, COL, sound, defineSound };

/** Detail multiplier from the graphics settings: 0.4 on Low, 1 on High. */
export const detail = () => clamp(QUALITY.k * Math.min(1, KNOBS.dist), 0.35, 1.3);
/** Count of separate meshes, thinned on lower settings. */
export const lod = (n, min = 1) => Math.max(min, Math.round(n * Math.min(1.15, 0.25 + 0.75 * detail())));
/** True when optional extra layers should be drawn. */
export const rich = () => detail() >= 0.65;

export const env = (k, i = 0.15, o = 0.3) => Math.min(seg(k, 0, i), 1 - seg(k, 1 - o, 1));
export const pop = (k) => (k <= 0 ? 0 : Math.max(0, ease.back(Math.min(1, k))));
export const outExpo = (t) => (t >= 1 ? 1 : 1 - 2 ** (-10 * t));

/** Wrap a move so everything it borrowed is handed back. */
export const signature = (fn) => async (C) => {
  try {
    measure(C);
    C.G = C.surge;
    C.M = C.surge ? 1.3 : 1; // overall scale of the spectacle
    C.ka = clamp(scaleOf(C.A), 0.85, 1.4); C.kd = clamp(scaleOf(C.D), 0.9, 1.5);
    C.side = C.dir.z <= 0 ? 1 : -1; // +1 when the attack runs left to right on screen
    C.roof = C.S.indoor ? 11 : 18; // tallest sensible effect
    C.dFlash = true;
    await fn(C);
  } finally {
    C.rig?.stop(); untint(C); unexpr(C); unhide(C);
    for (const f of C._end || []) { try { f(); } catch (e) { console.error(e); } }
    C.o.visible = true; C.D.c.obj.visible = true;
  }
};
/** Parts removed when the move ends. Returns a function that removes them sooner. */
export function hold(C, ...parts) { const kill = () => parts.flat().forEach((f) => f && (f.kill ? f.kill() : (f.dead = true))); onEnd(C, kill); return kill; }
/** S.task / S.after / S.emit that stop with the move. */
export function during(C, dur, fn) { let on = true; onEnd(C, () => (on = false)); return C.S.task(dur, (k, dt, t) => { if (on) fn(k, dt, t); }); }
export function later(C, s, fn) { let on = true; onEnd(C, () => (on = false)); return C.S.after(s, () => { if (on) fn(); }); }

/** Where a beam leaves the attacker. */
export const muzzle = (C, ahead = 0.5) => () => mouthOf(C).addScaledVector(C.dir, ahead);
/** Where an attack lands. A miss carries on past the target. */
export const aimAt = (C, k = 0.3) => (C.missed ? C.target().addScaledVector(C.dir, 9).add(V(-1.2, 0.4, 0)) : C.front(k));
/** Put the attacker `f` meters along the attack from home, `x` toward the camera, `y` up. */
export const placeA = (C, f, x = 0, y = 0) => C.o.position.copy(C.at(f, x, y));
/** Stopping point for a melee attacker, cheated to the far side so the hit stays visible. */
export function meleeAt(C, gap = 0.3, off = 0.8) {
  const stop = Math.min(C.dist - 1, reachOf(C.A, C.dir) + reachOf(C.D, C.dir.clone().negate()) + gap);
  return C.at(C.dist - stop, -Math.min(C.A.r, 1.5) * off);
}

/** Open the scene: darken the world and close the vignette. */
export function darken(C, dim = 0.8, vig = 0.55) { C.S.setDim(C.G ? Math.min(1, dim + 0.15) : dim, 6); C.S.setVig(vig); }

/**
 * Standard windup motion: the attacker draws back, trembles and glows while power gathers.
 * o: { back, lift, shake, glow, fn(k, t), gather }
 */
export function windup(C, dur, pal, o = {}) {
  const S = C.S, back = o.back ?? 0.6, lift = o.lift ?? 0;
  C.play(o.clip || 'charge', dur); expr(C, C.A, 'determined');
  if (o.gather !== 0) gather(S, () => C.mid(), (o.gather ?? 50) * C.M, 3 + radOf(C.A) * 1.5, { pal, over: dur * 0.75, s: 0.06, life: 0.3 });
  return C.tw(dur, (k, t) => {
    const e = ease.out(t);
    placeA(C, -back * e, Math.sin(t * dur * 70) * 0.035 * t, lift * e);
    C.lunge(-e); flash(C.A, pal[1], (o.glow ?? 0.3) * t);
    S.shake((o.shake ?? 0.25) * t); S.light(C.mid(), pal[1], 150 * t);
    o.fn?.(e, t);
  }, ease.lin);
}
/** The held breath before release: a glint and contracting rings. */
export async function brace(C, p, pal, dur = 0.18, r = 3) {
  sound('sig-glint');
  glintLine(C.S, p, r * 2.4, { pal, life: dur + 0.15, h: 0.12 });
  wave(C.S, p, r * 0.25, { pal, r0: 4, ease: ease.in, life: dur, w: 0.05, depthTest: false, order: 26 });
  punch(C, -5);
  await C.wait(dur);
}
/** Release kick at the muzzle or launch point. */
export function release(C, p, pal, k = 1) {
  const S = C.S;
  flash(C.A); S.post({ flash: 0.15 * k, col: pal[2], blur: 0.8 * k, ab: 0.6 * k, shock: 0.7 * k, at: p });
  S.shake(0.9 * k); punch(C, 7 * k); S.grassWave(p, 14, 1);
  nova(S, p, 1.8 * k * C.M, { pal, life: 0.25 });
}

/**
 * Land the hit with the full weight of a signature move. Returns whether it connected;
 * a miss or an immunity gets only a token puff.
 */
export function smash(C, p, pal, o = {}) {
  const S = C.S, k = (o.k ?? 1) * C.M;
  C.hit();
  if (!C.connected) { S.post({ ab: 0.2, at: p }); S.shake(0.3); return false; }
  hitStop(o.stop ?? (C.G ? 0.24 : 0.16));
  S.post({ impact: o.impact ?? 0.5, flash: o.flash ?? 0.25, col: pal[2], blur: 0.9, ab: 1, shock: 1, wet: o.wet || 0, at: p });
  S.shake(1.6 * Math.min(1.2, k)); punch(C, o.punch ?? 9); S.light(p, pal[1], 200); S.grassWave(p, 20, 1.2);
  C.B.cheer?.(1.2);
  if (o.sound !== null) sound(o.sound || 'sig-boom');
  if (o.lines !== false) screen(S, 'focus', 0.5, { pal, at: p, op: 0.75 });
  if (o.burst !== false) nova(S, p, 3 * k * C.kd, { pal, life: 0.32 });
  if (o.ground !== false) {
    shock(S, p, 9 * k, { pal, face: 'ground', life: 0.7 });
    if (rich() || C.G) shock(S, p, 13 * k, { pal, face: 'ground', life: 0.8, delay: 0.1, w: 0.12 });
  }
  sparks(S, p, 50 * k, 26, { pal, s: 0.07, l: 1.5 });
  if (C.G) { // Surge adds a golden aftershock
    const gold = o.pal2 || PAL.gold;
    later(C, 0.12, () => { shock(S, p, 7 * C.kd, { pal: gold, life: 0.55 }); shockWall(S, C.dh, 11, 2.6, { pal: gold, life: 0.8 }); groundRing(S, C.dh, 15, { pal: gold, life: 0.8, w: 0.12 }); });
    sparks(S, p, 40, 30, { pal: gold, s: 0.08, l: 1.8 });
  }
  return true;
}
/** A secondary blow inside a sustained attack. */
export function jolt(C, p, pal, k = 1) {
  if (!C.connected) return;
  C.S.shake(1.1 * k); C.S.post({ ab: 0.6 * k, blur: 0.4 * k, shock: 0.6 * k, at: p }); punch(C, 4 * k);
  C.D.c.wobble = 1; C.S.light(p, pal[1], 160);
}

/** Keep pressure on: the attacker strains against recoil while the target is driven back. */
export function sustain(C, dur, pal, o = {}) {
  const S = C.S, from = C.o.position.clone(), push = o.push ?? 1, y = from.y, t0 = C.S.time;
  return C.tw(dur, (k, t) => {
    S.shake(o.shake ?? 0.5);
    C.o.position.copy(from).addScaledVector(C.dir, -(o.slide ?? 0.5) * ease.out(t)); C.o.position.x += Math.sin(t * dur * 80) * 0.03; C.o.position.y = y;
    if (C.connected) {
      C.D.c.wobble = 1;
      // the battle's own knockback owns the first half second
      if (S.time - t0 > 0.5 || o.now) C.D.c.obj.position.copy(C.dh).addScaledVector(C.dir, push * ease.out(seg(t, o.now ? 0 : 0.5 / dur, 1))).setX(C.dh.x + Math.sin(t * dur * 60) * 0.06);
    }
    S.light(C.target(), pal[1], 160);
    o.fn?.(t);
  }, ease.lin);
}

/** Close the scene: bring both fighters home, restore the light. o.toss throws the target up. */
export function finish(C, dur = 0.6, o = {}) {
  const S = C.S, a0 = C.o.position.clone(), d0 = C.D.c.obj.position.clone(), hit = C.connected && !C.missed;
  S.setDim(0, 4); S.setVig(S.vig0); flash(C.A); expr(C, C.A, null);
  if (o.toss && hit) later(C, dur * 0.95, () => { dust(S, C.dh, 10, { r: radOf(C.D), sp: 5 }); S.shake(0.5); });
  return C.tw(dur, (k, t) => {
    const e = ease.io(t);
    C.o.position.lerpVectors(a0, C.home, e); C.o.position.y += Math.sin(Math.PI * t) * (o.hop || 0); C.lunge(1 - t);
    if (hit) { C.D.c.obj.position.lerpVectors(d0, C.dh, e); C.D.c.obj.position.y = Math.max(0, d0.y * (1 - e) + (o.toss ? Math.sin(Math.PI * t) * o.toss : 0)); }
    if (o.tint) tint(C, o.tint, (o.tintK ?? 0.5) * (1 - t));
    o.fn?.(t);
  }, ease.lin);
}
