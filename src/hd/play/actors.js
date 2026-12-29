import * as THREE from 'three';
import { clamp, lerp, damp, angDiff, rand, pick, smooth } from '../../core.js';
import { G, flag } from '../../state.js';

// Ambient behaviour for townsfolk and the follower.

const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler(), _d = new THREE.Vector3();
const DOWN = new THREE.Vector3(0, -1, 0);
const turn = (a, b, k, dt) => a + angDiff(a, b) * (1 - Math.exp(-k * dt));
const toward = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);

// ---------- additive gestures layered over the human animator ----------
// Each pose: [upper arm dir, forearm dir] in chest space with +x outward.
const POSES = {
  offer: [[0.25, -0.85, 0.45], [0.35, 0.05, 1]],
  explain: [[0.3, -0.8, 0.4], [-0.1, 0.45, 1]],
  shrug: [[0.5, -0.8, 0.15], [0.9, 0.25, 0.5]],
  chin: [[0.05, -0.75, 0.65], [-0.55, 0.85, 0.15]],
  fist: [[0.5, -0.75, 0.5], [0.25, 0.6, 0.8]],
  chest: [[0.2, -0.9, 0.4], [-0.9, 0.35, 0.4]],
  pat: [[0.1, -0.6, 0.8], [-0.05, -0.25, 1]],
  hip: [[0.75, -0.65, -0.1], [-0.7, -0.7, 0.1]],
};
const _qu = new THREE.Quaternion();
const aimBone = (out, x, y, z) => out.setFromUnitVectors(DOWN, _d.set(x, y, z).normalize());
function poseArm(h, side, pose, w, lift = 0) {
  const b = h.bones, k = side > 0 ? 'L' : 'R', arm = b?.['arm' + k], fore = b?.['fore' + k], clav = b?.['clav' + k];
  if (!arm || !fore || !clav || w <= 0.001) return;
  const [u, f] = POSES[pose];
  const qu = aimBone(_qu, u[0] * side, u[1], u[2]), qf = aimBone(_q, f[0] * side, f[1] + lift, f[2]);
  _q2.copy(clav.quaternion).invert().multiply(qu); arm.quaternion.slerp(_q2, w);
  _q2.copy(qu).invert().multiply(qf); fore.quaternion.slerp(_q2, w);
  const fing = b['fing' + k], idx = b['idx' + k];
  const curl = pose === 'fist' ? 1.5 : pose === 'chin' ? 1.1 : 0.25;
  if (fing) fing.rotation.z = lerp(fing.rotation.z, -side * curl, w);
  if (idx) idx.rotation.z = lerp(idx.rotation.z, -side * curl, w);
}
const addRot = (bone, x, y, z) => { if (bone) bone.quaternion.multiply(_q.setFromEuler(_e.set(x, y, z, 'YXZ'))); };

/** Per-human gesture state. Call after h.update(dt). */
export function gesture(h, name, dur = 1.6, side = -1) {
  if (!h?.bones) return;
  const g = (h.gest ||= { w: 0 });
  if (g.w > 0.15 && g.name !== name) { g.next = [name, dur, side]; g.t = g.dur; return; }
  Object.assign(g, { name, dur, side, t: 0, next: null });
}
export function applyGesture(h, dt) {
  if (!h.bones) return;
  const b = h.bones, g = h.gest;
  // talking: mouth flaps and the head bobs gently
  const talk = (h.talkT = Math.max(0, (h.talkT || 0) - dt));
  h.talkW = damp(h.talkW || 0, talk > 0 ? 1 : 0, 10, dt);
  if (h.talkW > 0.01) {
    h.talkC = (h.talkC || 0) + dt;
    const u = h.mesh?.material?.userData?.u?.uFace?.value, c = h.talkC;
    if (u) u.y = Math.max(u.y, h.talkW * clamp(0.35 + 0.4 * Math.sin(c * 17) + 0.3 * Math.sin(c * 7.3), 0, 1));
    addRot(b.head, Math.sin(c * 5) * 0.04 * h.talkW, 0, Math.sin(c * 2.1) * 0.05 * h.talkW);
    addRot(b.chest, 0, Math.sin(c * 1.7) * 0.06 * h.talkW, 0);
  }
  if (!g || !g.name) return;
  g.t += dt;
  g.w = damp(g.w, g.t < g.dur ? 1 : 0, 9, dt);
  if (g.t >= g.dur && g.w < 0.02) { g.w = 0; g.name = null; if (g.next) gesture(h, ...g.next); return; }
  const w = g.w, t = g.t;
  switch (g.name) {
    case 'nod': addRot(b.head, Math.max(0, Math.sin(t * 9)) * 0.28 * w, 0, 0); addRot(b.chest, 0.06 * w, 0, 0); break;
    case 'shake': addRot(b.head, 0.05 * w, Math.sin(t * 11) * 0.35 * w, 0); break;
    case 'bow': addRot(b.spine, 0.22 * w, 0, 0); addRot(b.chest, 0.25 * w, 0, 0); addRot(b.head, 0.15 * w, 0, 0); break;
    case 'shrug': poseArm(h, 1, 'shrug', w); poseArm(h, -1, 'shrug', w); addRot(b.head, 0, 0, 0.15 * w); break;
    case 'chin': poseArm(h, g.side, 'chin', w); addRot(b.head, 0.08 * w, 0, 0.1 * w * g.side); break;
    case 'pat': poseArm(h, g.side, 'pat', w, Math.sin(t * 10) * 0.15); addRot(b.spine, 0.15 * w, 0, 0); break;
    case 'hip': poseArm(h, 1, 'hip', w); poseArm(h, -1, 'hip', w); break;
    default: if (POSES[g.name]) { poseArm(h, g.side, g.name, w, Math.sin(t * 6) * 0.15); addRot(b.chest, 0.03 * w, -g.side * 0.1 * w, 0); }
  }
}

// ---------- townsfolk ----------
const GREET = { kid: 'wave', lass: 'wave', mom: 'wave', swimmer: 'wave', bill: 'wave', misty: 'wave', nurse: 'bow', clerk: 'bow', oldman: 'nod', oak: 'nod', hiker: 'nod', nerd: 'nod', bug: 'wave', brock: 'nod', blue: 'chin', rocket: 'hip' };
const TALK = { blue: ['shrug', 'fist', 'chin'], rocket: ['fist', 'shrug', 'hip'], brock: ['nod', 'chest', 'fist'], oldman: ['explain', 'nod', 'chin'], oak: ['explain', 'chin', 'offer'], nerd: ['chin', 'explain', 'offer'], hiker: ['fist', 'chest', 'explain'], nurse: ['chest', 'offer'], mom: ['offer', 'chest'] };
export const headY = (h) => 1.4 * (h.look?.scale || 1);
const hostile = (n) => (n.trainer || n.trigger) && !flag('t_' + n.id);

export function doGesture(h, name, dur) {
  if (name === 'wave' || name === 'cheer' || name === 'point') { if (h.play?.(name, dur ? { dur } : {})) return; }
  gesture(h, name, dur || (name === 'nod' || name === 'shake' ? 0.8 : name === 'bow' ? 1.0 : 1.6), rand() < 0.7 ? -1 : 1);
}

export function initNpc(n) {
  n.ai = { rest: n.yaw, cool: rand(0, 1), near: false, idle: rand(4, 12), look: new THREE.Vector3(), hop: 0, lines: 0 };
}

export function updateNpc(n, dt, d, ctx) {
  const ai = n.ai || (initNpc(n), n.ai), P = G.player, A = G.area, h = n.h;
  const engaged = ctx.partner === n, foe = hostile(n);
  const range = A.indoor && !A.cave ? 5.5 : 8;
  const aware = engaged || (!foe && d < range && !G.trailer);
  if (aware) { ai.look.set(P.x, P.h.obj.position.y + 1.35, P.z); h.lookAt = ai.look; } else h.lookAt = null;
  ai.cool -= dt;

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
        const g = GREET[n.look] || 'nod'; doGesture(h, g);
        if (rand() < 0.45) ctx.emotes.show(n.obj, g === 'wave' ? 'note' : 'talk', headY(h) + 0.45, 1.5, 0.8);
      }
    } else if (d > range * 1.6) ai.near = false;
  }
  if (!aware && !walking && !G.busy && d < 30 && (ai.idle -= dt) < 0) {
    ai.idle = rand(8, 16);
    if (h.look?.stance !== 'cross' && h.look?.stance !== 'old') doGesture(h, foe ? pick(['fist', 'hip']) : pick(['chin', 'hip', 'shrug', 'nod']), 2.2);
  }
  if (engaged && !walking && n.r < 3.5) n.yaw = toward(n, P);
  n.obj.rotation.y = turn(n.obj.rotation.y, n.yaw, engaged ? 9 : 5, dt);
  let hop = 0;
  if (ai.hop > 0) { ai.hop = Math.max(0, ai.hop - dt / 0.35); hop = Math.sin(ai.hop * Math.PI) * 0.22; }
  n.obj.position.set(n.x, A.ground(n.x, n.z) + hop, n.z);
  // distant townsfolk animate at a reduced rate
  ai.acc = (ai.acc || 0) + dt;
  if (d < 40 || ai.acc > 0.1 || dt === 0) { const s = ai.acc; ai.acc = 0; h.update(s); applyGesture(h, s); }
}

export function speak(n, text) {
  if (!n?.h) return;
  const ai = n.ai || (initNpc(n), n.ai);
  n.h.talkT = clamp(text.length / 45, 0.6, 2.6);
  const set = TALK[n.look] || ['offer', 'explain', 'nod', 'chest'];
  let g = pick(set);
  if (hostile(n) && ai.lines === 0) g = 'point';
  else if (/\?$/.test(text) && rand() < 0.5) g = 'shrug';
  else if (/!$/.test(text) && !hostile(n) && rand() < 0.3 && n.look !== 'oldman') g = 'fist';
  if (n.h.look?.stance === 'cross' && g !== 'point') g = 'nod';
  ai.lines++;
  doGesture(n.h, g, g === 'point' ? 1.2 : undefined);
}

// ---------- follower ----------
export function initFollower(f) {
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
  const off = 1.1 + f.r, ahead = 0.5 + Math.min(1.2, psp * 0.25), cx = Math.cos(C.yaw), cz = -Math.sin(C.yaw);
  const dist = Math.hypot(f.x - P.x, f.z - P.z);
  const tired = f.m.hp < f.m.stats.hp * 0.4;
  let want = null, keep = 0.25, pace = 14, face = null, look = null;

  // preferred slot beside the player, sticky to the current side
  let slot = null;
  for (const sd of [f.side, -f.side]) {
    const x = P.x + cx * off * sd - Math.sin(C.yaw) * ahead, z = P.z + cz * off * sd - Math.cos(C.yaw) * ahead;
    if (free(A, x, z)) { slot = { x, z }; f.side = sd; break; }
  }
  const lateral = Math.abs((f.x - P.x) * cx + (f.z - P.z) * cz), between = (f.x - P.x) * Math.sin(C.yaw) + (f.z - P.z) * Math.cos(C.yaw) > 0.3 && lateral < off * 0.8;
  f.busyT -= dt;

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
      const cx2 = Math.sin(sh.yaw), cz2 = Math.cos(sh.yaw); // toward the camera
      let bx = P.x - ctx.partner.x, bz = P.z - ctx.partner.z; const bl = Math.hypot(bx, bz) || 1; bx /= bl; bz /= bl;
      const r = 0.9 + f.r;
      for (const [u, v] of [[0.5, -1], [1, -0.4], [1.1, 0.3], [0.2, -1.3]]) {
        const l = Math.hypot(u, v), x = P.x + ((bx * u + cx2 * v) / l) * r, z = P.z + ((bz * u + cz2 * v) / l) * r;
        if (free(A, x, z)) { f.dodge = { x, z }; break; }
      }
    }
    if (f.dodge) { want = f.dodge; pace = 4; if (Math.hypot(f.dodge.x - f.x, f.dodge.z - f.z) < 0.3) f.dodge = null; }
    face = toward(f, ctx.partner); look = ctx.partner;
  } else if (ctx.cheer && ctx.rig.shot) {
    // line up on the side away from the prize card
    const y = ctx.rig.shot.yaw, r = 0.9 + f.r, x = P.x - Math.cos(y) * r - Math.sin(y) * 0.2, z = P.z + Math.sin(y) * r - Math.cos(y) * 0.2;
    f.goal = f.act = f.dodge = f.dodgeFor = null;
    if (free(A, x, z)) { want = { x, z }; pace = 5; }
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
