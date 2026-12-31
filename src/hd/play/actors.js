import * as THREE from 'three';
import { clamp, damp, angDiff, rand, pick, smooth } from '../../core.js';
import { G, flag } from '../../state.js';
import { initWatch, updateWatch } from '../../sight.js';
import { posedShape } from '../creatures/shape.js';

// Ambient behaviour for townsfolk and the follower.

const turn = (a, b, k, dt) => a + angDiff(a, b) * (1 - Math.exp(-k * dt));
const toward = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);

// ---------- petting pose layered over the human animator ----------
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _qu = new THREE.Quaternion(), _e = new THREE.Euler(), _d = new THREE.Vector3();
const DOWN = new THREE.Vector3(0, -1, 0);
const aimBone = (out, x, y, z) => out.setFromUnitVectors(DOWN, _d.set(x, y, z).normalize());
export function pat(h, dur = 1.5) { if (h?.bones?.armR) { h.stop?.(); h.patT = dur; h.patD = dur; } }
/** Call after h.update(dt). */
export function applyPat(h, dt) {
  if (!(h.patT > 0)) return;
  h.patT = Math.max(0, h.patT - dt);
  const t = h.patD - h.patT, w = smooth(0, 0.25, t) * smooth(0, 0.3, h.patT), b = h.bones;
  const qu = aimBone(_qu, -0.1, -0.6, 0.8), qf = aimBone(_q, 0.05, -0.25 + Math.sin(t * 10) * 0.15, 1);
  _q2.copy(b.clavR.quaternion).invert().multiply(qu); b.armR.quaternion.slerp(_q2, w);
  _q2.copy(qu).invert().multiply(qf); b.foreR.quaternion.slerp(_q2, w);
  b.spine.quaternion.multiply(_q.setFromEuler(_e.set(0.18 * w, 0, 0)));
  b.fingR.rotation.z = b.idxR.rotation.z = b.fingR.rotation.z * (1 - w) + 0.2 * w;
}

// ---------- townsfolk ----------
const GREET = { nurse: 'bow', clerk: 'bow', oldman: 'nod', oak: 'nod', vale: 'nod', aide: 'nod', angler: 'nod', hiker: 'nod', mason: 'nod', nerd: 'nod', brock: 'nod', merchant: 'nod', blue: 'think', rocket: 'taunt', recruiter: 'nod', officer: 'salute', guard: 'salute', warden: 'salute', coach: 'fistpump' };
const TALK = {
  blue: ['shrug', 'taunt', 'think'], rocket: ['angry', 'taunt', 'laugh'], recruiter: ['shrug', 'laugh', 'taunt'], brock: ['nod', 'fistpump'], misty: ['fistpump', 'laugh'],
  oldman: ['nod', 'think', 'laugh'], angler: ['nod', 'think'], oak: ['think', 'nod'], vale: ['think', 'nod', 'clap'], aide: ['think', 'shrug'], nerd: ['think', 'nod'],
  hiker: ['laugh', 'fistpump'], mason: ['laugh', 'nod'], nurse: ['nod', 'clap'], mom: ['nod', 'laugh'], bill: ['shrug', 'laugh', 'think'], officer: ['nod', 'think'], guard: ['shake', 'nod'], coach: ['fistpump', 'nod'],
};
const kind = (n) => String(n.look || '').replace(/\d+$/, '');
export const headY = (h) => (h.height || 1.62) * 0.86;
const hostile = (n) => (n.trainer || n.trigger) && !flag('t_' + n.id);

export function doGesture(h, name, dur) { return h?.play?.(name, dur ? { dur } : {}) || 0; }

export function initNpc(n) {
  if (!n.watch) initWatch(n);
  n.ai = { rest: n.yaw, cool: rand(0, 1), near: false, idle: rand(4, 12), look: new THREE.Vector3(), hop: 0, lines: 0, talkT: 0, lost: false };
}

export function updateNpc(n, dt, d, ctx) {
  const ai = n.ai || (initNpc(n), n.ai), P = G.player, A = G.area, h = n.h;
  const engaged = ctx.partner === n, foe = hostile(n);
  const range = A.indoor && !A.cave ? 5.5 : 8;
  const aware = engaged || (!foe && d < range && !G.trailer);
  // src/hd/humans/react.js handles gaze within 5 m, talking within 6 m and post-battle reactions.
  // Only fill in what it leaves out.
  const reacts = h.auto && !G.showcase && !G.trailer;
  const ownGaze = aware && !(reacts && d < 5);
  const watching = updateWatch(n, dt, d, engaged, ai.look);
  if (ownGaze) { ai.look.set(P.x, P.h.obj.position.y + 1.35, P.z); h.lookAt = ai.look; } else if (!watching && h.lookAt === ai.look) h.lookAt = null;
  ai.cool -= dt;
  ai.talkT -= dt;
  const ownTalk = ai.talkT > 0 && G.busy && !(reacts && d < 6);
  if (ownTalk !== !!ai.talking) { ai.talking = ownTalk; h.talking = ownTalk; }

  const walking = h.speed > 0.1;
  if (!G.busy && !foe) {
    const to = toward(n, P);
    if (d < Math.max(3.6, n.r + 0.6) && !walking) {
      // turn the body only as far as needed; counter staff stay put
      const lim = n.r >= 3.5 ? 0.5 : 3.2;
      n.yaw = ai.rest + clamp(angDiff(ai.rest, to), -lim, lim);
      if (Math.abs(angDiff(ai.rest, to)) < 0.5) n.yaw = ai.rest;
    } else if (d > range && !n.wander && !walking) n.yaw = ai.rest;
    if (d < range * 0.85 && !ai.near) {
      ai.near = true;
      if (ai.cool <= 0 && !walking) {
        ai.cool = 25;
        const g = GREET[kind(n)] || 'wave'; doGesture(h, g);
        if (rand() < 0.45) ctx.emotes.show(n.obj, g === 'wave' ? 'note' : 'talk', headY(h) + 0.45, 1.5, 0.8);
      }
    } else if (d > range * 1.6) ai.near = false;
  }
  if (!aware && !walking && !G.busy && d < 30 && (ai.idle -= dt) < 0) {
    ai.idle = rand(8, 16);
    if (!h.playing) doGesture(h, watching ? pick(['ready', 'fistpump']) : foe ? pick(['look', 'ready', 'fistpump']) : pick(['think', 'stretch', 'look', 'shrug']));
  }
  if (engaged && !walking && n.r < 3.5) n.yaw = toward(n, P);
  n.obj.rotation.y = turn(n.obj.rotation.y, n.yaw, engaged ? 9 : 5, dt);
  let hop = 0;
  if (ai.hop > 0) { ai.hop = Math.max(0, ai.hop - dt / 0.35); hop = Math.sin(ai.hop * Math.PI) * 0.22; }
  n.obj.position.set(n.x, A.ground(n.x, n.z) + hop, n.z);
  h.update(dt);
}

export function speak(n, text) {
  if (!n?.h) return;
  const ai = n.ai || (initNpc(n), n.ai);
  ai.talkT = clamp(text.length / 45, 0.8, 2.8);
  const set = TALK[kind(n)] || ['nod', 'laugh', 'fistpump', 'shrug'];
  let g = rand() < 0.6 ? pick(set) : null;
  if (ai.lost) { const k = kind(n); g = k === 'brock' ? 'nod' : k === 'misty' ? 'clap' : n.h.auto && !G.showcase ? null : 'sad'; ai.lost = false; }
  else if (hostile(n) && ai.lines === 0) g = rand() < 0.6 ? 'point' : 'ready';
  else if (/\b(ha|haha)\b/i.test(text)) g = 'laugh';
  else if (/\?$/.test(text) && rand() < 0.5) g = rand() < 0.5 ? 'shrug' : 'think';
  else if (/…$/.test(text) && rand() < 0.5) g = 'shrug';
  ai.lines++;
  if (g && n.h.playing !== 'sad') doGesture(n.h, g, g === 'point' ? 1.2 : undefined);
}

// ---------- follower ----------
export function initFollower(f) {
  // Wide wings and long tails are held to a footprint that fits beside the player.
  const sh = posedShape(f.c, f.m?.id);
  if (sh) {
    const b = sh.box, span = Math.max(b.max.x - b.min.x, b.max.z - b.min.z) * f.c.obj.scale.x;
    if (span > 2.6) { f.c.obj.scale.multiplyScalar(2.6 / span); f.r *= 2.6 / span; }
    const reach = Math.max(-b.min.x, b.max.x, b.max.z) * f.c.obj.scale.x * 0.8;
    if (reach > f.r) f.r = Math.min(1.3, reach);
  }
  Object.assign(f, { vx: 0, vz: 0, sp: 0, idle: 0, next: rand(2.5, 4), act: null, actT: 0, goal: null, face: null, hop: 0, hopH: 0.3, spin: 0, side: -1, look: new THREE.Vector3(), stepD: 0, bank: 0, busyT: 0, base: f.c.obj.scale.x, tall: (f.c.height * f.c.obj.scale.x) / (f.c.scale || 1) });
}
const free = (A, x, z, r = 0.3) => A.inside(x, z) && !A.blocked(x, z, r);
function act(f, name) { const d = f.c.play?.(name); if (d) { f.busyT = +d || 1; return true; } return false; }
export function cheer(f, big = true) {
  if (!f) return;
  f.goal = null; f.act = null; f.next = 3;
  if (!act(f, big ? 'happy' : 'taunt') && !act(f, 'happy')) { f.hop = 1; f.hopH = big ? 0.45 : 0.25; f.spin = big ? 1 : 0; f.busyT = 0.6; }
}
function hop(f, h = 0.28) { if (!f.c.float) { f.hop = 1; f.hopH = h; } }

export function updateFollower(f, dt, ctx) {
  const A = G.area, P = G.player, C = G.cam, c = f.c, room = A.indoor && !A.cave;
  const psp = Math.hypot(P.vx, P.vz), moving = psp > 0.5;
  // while the camera swings round, line up with where it is going
  const cy = moving && ctx.chase ? ctx.chase.aim : C.yaw, fx = Math.sin(cy), fz = Math.cos(cy);
  const off = 1.1 + f.r, ahead = 0.5 + Math.min(1.2, psp * 0.25), cx = fz, cz = -fx;
  const dist = Math.hypot(f.x - P.x, f.z - P.z);
  const tired = f.m.hp < f.m.stats.hp * 0.4;
  let want = null, keep = 0.25, pace = 14, face = null, look = null;

  // preferred slot beside the player, sticky to the current side
  let slot = null;
  // after a sharp turn take the nearer side instead of crossing the player's path
  const across = (f.x - P.x) * cx + (f.z - P.z) * cz;
  if (moving && across * f.side < -0.6) f.side = -f.side;
  for (const sd of [f.side, -f.side]) {
    const x = P.x + cx * off * sd - fx * ahead, z = P.z + cz * off * sd - fz * ahead;
    if (free(A, x, z)) { slot = { x, z }; f.side = sd; break; }
  }
  const lateral = Math.abs((f.x - P.x) * Math.cos(C.yaw) - (f.z - P.z) * Math.sin(C.yaw)), between = (f.x - P.x) * Math.sin(C.yaw) + (f.z - P.z) * Math.cos(C.yaw) > 0.3 && lateral < off * 0.8;
  f.busyT -= dt;
  if (f.echo > 0 && (f.echo -= dt) <= 0 && !tired && f.hop <= 0) hop(f, 0.35);

  if (moving) {
    if (f.idle > 4 && !tired) hop(f, 0.3);
    if (f.busyT > 0) { c.stop?.(); f.busyT = 0; }
    f.idle = 0; f.act = null; f.goal = null; f.dodge = f.dodgeFor = null; f.next = rand(2.5, 4.5);
    want = slot || P; keep = slot ? 0.15 : 1.5 + f.r;
  } else if (ctx.partner === f) {
    face = toward(f, P); look = P;
    const gap = 0.7 + f.r;
    if (Math.abs(dist - gap) > 0.12) { const a = toward(P, f); want = { x: P.x + Math.sin(a) * gap, z: P.z + Math.cos(a) * gap }; keep = 0.05; pace = 2; }
  } else if (ctx.partner && !ctx.cheer) {
    f.goal = null; f.act = null;
    // stand beside the player, on the far side from the camera so nobody is hidden
    const sh = ctx.rig?.shot;
    if (sh && f.dodgeFor !== sh) {
      f.dodgeFor = sh; f.dodge = null;
      const cx2 = Math.sin(sh.yaw), cz2 = Math.cos(sh.yaw), rx = cz2, rz = -cx2; // toward the camera, and screen right
      // prefer the screen side away from the partner
      const lat = (P.x - ctx.partner.x) * rx + (P.z - ctx.partner.z) * rz, s = Math.abs(lat) > 0.4 ? Math.sign(lat) : Math.sign((f.x - P.x) * rx + (f.z - P.z) * rz) || 1;
      const r = 0.9 + f.r;
      for (const [u, v] of [[1, -0.35], [1, 0.1], [0.9, -0.8], [-1, -0.5], [-1, 0.1]]) {
        const l = Math.hypot(u, v), x = P.x + ((rx * u * s + cx2 * v) / l) * r, z = P.z + ((rz * u * s + cz2 * v) / l) * r;
        if (free(A, x, z) && Math.hypot(x - ctx.partner.x, z - ctx.partner.z) > 1) { f.dodge = { x, z }; break; }
      }
    }
    if (f.dodge) { want = f.dodge; pace = 4; if (Math.hypot(f.dodge.x - f.x, f.dodge.z - f.z) < 0.3) f.dodge = null; }
    face = toward(f, ctx.partner); look = ctx.partner;
  } else if (ctx.cheer && ctx.rig.shot) {
    // line up on the side away from the prize card
    const y = ctx.rig.shot.yaw, r = 0.9 + f.r, x = P.x - Math.cos(y) * r - Math.sin(y) * 0.2, z = P.z + Math.sin(y) * r - Math.cos(y) * 0.2;
    f.goal = f.act = f.dodge = f.dodgeFor = null;
    if (free(A, x, z, 0.6)) { want = { x, z }; pace = 5; }
    face = y + 0.3;
  } else {
    f.dodge = f.dodgeFor = null;
    if (dist > off + 3 || (between && !f.act)) { want = slot || P; keep = slot ? 0.3 : 1.5 + f.r; f.goal = null; f.act = null; }
    else {
      f.idle += dt;
      if (!G.busy && (f.next -= dt) <= 0) startIdle(f, ctx, tired, room);
      if (f.act) {
        f.actT += dt;
        if (f.goal) {
          want = f.goal; pace = f.act === 'circle' ? 3.2 : 1.8; keep = 0.2;
          if (Math.hypot(f.goal.x - f.x, f.goal.z - f.z) < 0.35 || f.actT > 4) arrive(f, ctx);
        } else { face = f.face; look = f.watch; }
      } else if (f.idle > 0.8) { face = P.yaw + angDiff(P.yaw, toward(f, P)) * 0.6; look = P; }
    }
  }

  // steering with acceleration
  let tvx = 0, tvz = 0;
  if (want) {
    const dx = want.x - f.x, dz = want.z - f.z, d = Math.hypot(dx, dz);
    if (d > keep) {
      const sp = Math.min(pace, (d - keep) * 4 + (moving ? psp * 0.85 : 0.4));
      tvx = (dx / d) * sp; tvz = (dz / d) * sp;
    } else if (moving && want === slot) { tvx = P.vx; tvz = P.vz; }
  }
  // personal space
  const minD = 0.55 + f.r * 0.8;
  if (dist < minD && dist > 1e-3 && ctx.partner !== f) { tvx += ((f.x - P.x) / dist) * 2; tvz += ((f.z - P.z) / dist) * 2; }
  const k = tvx || tvz ? 7 : 9;
  f.vx = damp(f.vx, tvx, k, dt); f.vz = damp(f.vz, tvz, k, dt);
  const ox = f.x, oz = f.z;
  if (dt > 0) A.move(f, f.vx * dt, f.vz * dt, 0.3);
  const sp = dt > 0 ? Math.hypot(f.x - ox, f.z - oz) / dt : f.sp;
  f.sp = damp(f.sp, sp, 12, dt);

  const prev = f.yaw;
  if (f.sp > 0.6 && (tvx || tvz) && ctx.partner !== f) f.yaw = turn(f.yaw, Math.atan2(f.vx, f.vz), 10, dt);
  else if (face != null) f.yaw = turn(f.yaw, face, 5, dt);
  else if (!moving) f.yaw = turn(f.yaw, P.yaw, 2, dt);
  if (dt > 0) f.bank = damp(f.bank, clamp(-angDiff(prev, f.yaw) / dt, -6, 6) * 0.03 * clamp(f.sp / 6, 0, 1), 8, dt);

  if ('lookAt' in c) {
    if (look && f.sp < 1) { f.look.set(look.x, A.ground(look.x, look.z) + 1.3, look.z); c.lookAt = f.look; } else c.lookAt = null;
  }
  c.move = damp(c.move, clamp(f.sp / 2.5, 0, 1), 10, dt);
  c.update(dt);

  // whole-body secondary motion, mostly for creatures without authored clips
  let y = 0, sq = 0, spin = 0;
  if (f.hop > 0) {
    f.hop = Math.max(0, f.hop - dt / 0.5); const t = 1 - f.hop;
    if (t < 0.2) sq = Math.sin((t / 0.2) * Math.PI) * 0.12;
    else { const u = (t - 0.2) / 0.8; y = Math.sin(u * Math.PI) * f.hopH; sq = -0.08 * Math.sin(u * Math.PI); if (f.spin) spin = smooth(0, 1, u) * Math.PI * 2; }
    if (f.hop === 0) { f.spin = 0; ctx.land?.(f); }
  }
  const gy = A.ground(f.x, f.z);
  c.obj.position.set(f.x, gy + y, f.z);
  c.obj.rotation.set(c.hd ? 0 : clamp(f.sp / 11, 0, 1) * 0.12, f.yaw + spin, f.bank, 'YXZ');
  c.obj.scale.set(f.base * (1 + sq * 0.6), f.base * (1 - sq), f.base * (1 + sq * 0.6));
  if (f.sp > 3 && (f.stepD += f.sp * dt) > 1.8) { f.stepD = 0; ctx.step?.(f, f.sp); }
}

function startIdle(f, ctx, tired, room) {
  const A = G.area, P = G.player;
  f.next = rand(4, 7.5); f.actT = 0; f.goal = null; f.watch = null; f.face = f.yaw;
  const top = f.tall + 0.25;
  if (tired) { f.act = 'rest'; ctx.emotes.show(f.c.obj, rand() < 0.5 ? 'zzz' : 'sweat', top, 2.2, 0.8); return; }
  // curiosity: a nearby pickup
  const item = G.npcs.find((n) => n.prop === 'item' && Math.hypot(n.x - P.x, n.z - P.z) < 14);
  if (item && f.seen !== item) { f.seen = item; f.act = 'spot'; f.face = toward(f, item); f.watch = item; hop(f); ctx.emotes.show(f.c.obj, 'what', top, 1.8, 0.85); return; }
  const r = rand();
  const spot = (rad, ang) => { const x = P.x + Math.sin(ang) * rad, z = P.z + Math.cos(ang) * rad; return free(A, x, z, 0.4) ? { x, z } : null; };
  const a0 = toward(P, f);
  if (f.idle > 25 && r < 0.4) { f.act = 'doze'; ctx.emotes.show(f.c.obj, 'zzz', top, 3, 0.8); f.next = 6; return; }
  if (r < 0.28) { f.act = 'admire'; f.face = toward(f, P); f.watch = P; if (rand() < 0.5) cheer(f, false); else hop(f); f.act = 'admire'; f.next = rand(4, 7); if (rand() < 0.5) ctx.fx.notes(f.x, f.c.obj.position.y + f.tall, f.z, 3); else ctx.emotes.show(f.c.obj, 'heart', top, 1.8, 0.8); return; }
  if (r < 0.62) { const g = spot(rand(1.8, room ? 2.4 : 3.4) + f.r, a0 + rand(-1.3, 1.3)); if (g) { f.act = 'sniff'; f.goal = g; return; } }
  if (r < 0.8 && !room) { f.laps = 3; f.dir = rand() < 0.5 ? 1 : -1; const g = spot(1.3 + f.r, a0 + f.dir * 1.6); if (g) { f.act = 'circle'; f.goal = g; ctx.emotes.show(f.c.obj, 'note', top, 1.4, 0.8); return; } }
  f.act = 'gaze'; f.face = f.yaw + rand(-1.6, 1.6);
  if (f.c.fidget) f.c.fidget(pick(['look', 'scratch', 'hop', 'stretch'])); else hop(f, 0.2);
}
function arrive(f, ctx) {
  const A = G.area, P = G.player;
  f.goal = null; f.actT = 0; f.face = f.yaw;
  if (f.act === 'circle' && --f.laps > 0) {
    const a = toward(P, f) + f.dir * 1.6, x = P.x + Math.sin(a) * (1.3 + f.r), z = P.z + Math.cos(a) * (1.3 + f.r);
    if (free(A, x, z, 0.4)) { f.goal = { x, z }; return; }
  }
  if (f.act === 'circle') { f.face = toward(f, P); cheer(f); f.act = 'admire'; return; }
  hop(f, 0.18);
  if (rand() < 0.4) ctx.emotes.show(f.c.obj, pick(['what', 'note', 'talk']), f.tall + 0.25, 1.5, 0.75);
}
