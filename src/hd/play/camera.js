import * as THREE from 'three';
import { clamp, lerp, damp, angDiff, smooth } from '../../core.js';
import { BUILDINGS, CAVES, inBuilding } from '../../map.js';
import { POST } from '../shared.js';

// Exploration camera. G.cam keeps the authoritative yaw/pitch/dist that input and saves use;
// this rig follows them on critically damped springs and layers framing on top.

// Critically damped spring (Game Programming Gems 4). `s` holds { v }.
function spring(cur, target, s, time, dt) {
  if (dt <= 0) return cur;
  const w = 2 / Math.max(1e-4, time), x = w * dt, e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const ch = cur - target, tmp = (s.v + w * ch) * dt;
  s.v = (s.v - w * tmp) * e;
  return target + (ch + tmp) * e;
}
const S = () => ({ v: 0 });

// Enclosed caves with a low follow camera are framed like the outdoors.
const cavern = (A) => A.cave && A.caveD && A.cam && A.cam.pitch < 0.5;

/** Distance the camera can travel from `o` along `d` before terrain or a building blocks it. */
export function clearance(A, o, dx, dy, dz, want, min = 2.2) {
  if (cavern(A)) {
    for (let d = 1; d <= want + 0.4; d += 0.35) if (A.caveD(o.x + dx * d, o.z + dz * d) > -0.5 || o.y + dy * d > 4) return Math.max(min, Math.min(want, d - 0.5));
    return want;
  }
  if (A.indoor) return want;
  for (let d = 1; d <= want + 0.4; d += 0.35) {
    const x = o.x + dx * d, z = o.z + dz * d, h = o.y + dy * d;
    if (h < A.ground(x, z) + 0.5) return Math.max(min, Math.min(want, d - 0.7));
    if (A.camp) { if (A.camBlock(x, h, z)) return Math.max(min, Math.min(want, d - 0.7)); continue; }
    if (A.blocked(x, z, 0.35, true)) {
      for (const b of BUILDINGS) if (inBuilding(b, x, z, 1.2)) return Math.max(min, Math.min(want, d - 0.7));
      for (const k in CAVES) if (Math.hypot(CAVES[k].x - x, CAVES[k].z - z) < 16) return Math.max(min, Math.min(want, d - 0.7));
      for (const c of A.near(x, z)) if (c.cam && h < A.ground(x, z) + c.tall + 1 && A.hitTest(c, x, z, 0.35)) return Math.max(min, Math.min(want, d - 0.7));
    }
  }
  return want;
}

export class CameraRig {
  constructor(camera, C, P) {
    this.cam = camera; this.C = C; this.P = P;
    this.sx = S(); this.sy = S(); this.sz = S(); this.syaw = S(); this.spitch = S(); this.sdist = S(); this.sfov = S(); this.sblend = S();
    this.yaw = 0; this.pitch = 0; this.lead = new THREE.Vector3(); this.sprint = 0;
    this.base = new THREE.Vector3(); this.look = new THREE.Vector3();
    this.shot = null; this.blend = 0; this.shotPos = new THREE.Vector3(); this.shotLook = new THREE.Vector3(); this.shotFov = 45; this.shotDof = 0;
    this.push = 0; this.pushT = 0; this.roll = 0; this.idle = 0; this.lift = 0; this.ownDof = false; this.hold = 0;
  }

  /** Frame a conversation between the player and `n`. */
  converse(A, n, again) {
    const P = this.P, C = this.C;
    if (this.shot?.n === n && !again) return;
    const dx = n.x - P.x, dz = n.z - P.z, sep = Math.hypot(dx, dz);
    if (sep > 9 || sep < 0.3) return this.release();
    const room = A.indoor && !A.cave, gy = A.ground(P.x, P.z), ny = A.ground(n.x, n.z);
    const low = n.low || 0, axis = Math.atan2(dx, dz); // from player to npc
    // the look point sits below the pair so they stand clear of the dialogue box
    const mid = new THREE.Vector3(lerp(P.x, n.x, 0.55), lerp(gy, ny, 0.55) + 0.55 - low * 0.25, lerp(P.z, n.z, 0.55));
    if (A.indoor && !cavern(A)) {
      // stay inside the range the room was built for
      const my = room ? (A.cam?.maxYaw ?? 0.6) : 9;
      const side = Math.sign(angDiff(axis + Math.PI, C.yaw)) || 1;
      let yaw = C.yaw + clamp(angDiff(C.yaw, axis + Math.PI + side * 1.0), -0.6, 0.6);
      if (room) yaw = clamp(yaw, -my, my);
      const pitch = Math.max(A.cam?.minPitch ?? (room ? 0.5 : 0.3), C.pitch - (room ? 0.12 : 0.25));
      const dist = A.cave ? clamp(sep + 5.5, 7, Math.max(7, C.dist * 0.8)) : Math.max(sep + 4.5, Math.min(C.dist * 0.8, 8.5));
      mid.y = lerp(gy, ny, 0.55) + 0.6; mid.x += Math.sin(yaw) * dist * 0.16; mid.z += Math.cos(yaw) * dist * 0.16;
      return this.setShot({ n, mid, yaw, pitch, dist, fov: 44, dof: 0.25, drift: 0.04 });
    }
    // three-quarter two-shot, on whichever side is open and nearest the current view
    const raised = n.prop === 'fossil'; // sits up on a dais
    if (raised) mid.y = lerp(gy, ny, 0.55) + 0.85;
    const dist = clamp(3.9 + sep * 0.8, 4.8, 8) + (raised ? 1 : 0), eye = mid.clone().setY(mid.y + 0.8);
    let best = null;
    const ideal = raised ? 0.75 : low ? 1.4 : 1.2;
    for (const pitch of raised ? [0.3, 0.42] : [0.14, 0.32]) for (const off of [ideal, -ideal, ideal + 0.3, -ideal - 0.3, ideal - 0.2, 0.2 - ideal, 1.8, -1.8, 0.8, -0.8]) {
      const a = axis + Math.PI + off, cp = Math.cos(pitch), ux = Math.sin(a) * cp, uz = Math.cos(a) * cp;
      const free = clearance(A, eye, ux, Math.sin(pitch), uz, dist, 0);
      let score = free * 2 - Math.abs(angDiff(this.yaw, a)) * 0.5 - Math.abs(Math.abs(off) - ideal) * 3 - pitch * 4;
      if (!A.cave) for (const f of [0.5, 0.8, 1]) if (A.blocked(mid.x + ux * dist * f, mid.z + uz * dist * f, 0.5)) score -= 1.5;
      if (!best || score > best.score) best = { score, yaw: a, pitch, dist: Math.max(3, free) };
    }
    this.setShot({ n, mid, yaw: best.yaw, pitch: best.pitch, dist: best.dist, fov: 42, dof: 0.4, drift: 0.05 });
  }
  /** Swing around to face the player for a reward. On wide screens the prize takes the right side. */
  hero(A) {
    const P = this.P, C = this.C, room = A.indoor && !A.cave, y = A.ground(P.x, P.z), wide = this.cam.aspect > 1.2;
    const shift = (mid, yaw, dist, k) => { if (wide) { mid.x += Math.cos(yaw) * dist * k; mid.z -= Math.sin(yaw) * dist * k; } return mid; };
    if (A.indoor && !cavern(A)) {
      const dist = A.cave ? Math.min(C.dist * 0.7, 9) : Math.min(C.dist * 0.72, 8), back = wide ? -0.1 : 0.12;
      const mid = shift(new THREE.Vector3(P.x - Math.sin(C.yaw) * dist * back, y + 1, P.z - Math.cos(C.yaw) * dist * back), C.yaw, dist, 0.24);
      return this.setShot({ mid, yaw: C.yaw, pitch: Math.max(A.cam?.minPitch ?? (room ? 0.5 : 0.35), C.pitch - 0.1), dist, fov: 46, dof: 0.3, drift: 0.03 });
    }
    const mid = new THREE.Vector3(P.x, y + (wide ? 0.6 : 1.75), P.z), eye = new THREE.Vector3(P.x, y + 1.3, P.z), dist = wide ? 5.4 : 7.2, pitch = 0.08;
    let yaw = P.yaw, best = -1;
    for (const off of [0.4, -0.4, 1, -1, 1.8, -1.8, 2.6, -2.6]) { const a = P.yaw + off, f = clearance(A, eye, Math.sin(a), pitch, Math.cos(a), dist, 0); if (f > best + 0.5) { best = f; yaw = a; } if (f >= dist) break; }
    const d = Math.max(3.5, best);
    this.setShot({ mid: shift(mid, yaw, d, 0.22), yaw, pitch, dist: d, fov: 44, dof: 0.4, drift: 0.06 });
  }
  setShot(s) {
    s.t = 0;
    if (this.blend > 0.05 && this.cur) { s.from = { ...this.cur, mid: this.cur.mid.clone() }; }
    this.shot = s; this.hold = 0;
  }
  release(delay = 0) { if (!this.shot) return; if (delay > 0) { this.hold = this.hold || delay; return; } this.shot = null; this.hold = 0; }

  reset() {
    this.shot = null; this.cur = null; this.blend = 0; this.push = this.pushT = 0; this.roll = 0; this.hold = 0;
    for (const s of [this.sx, this.sy, this.sz, this.syaw, this.spitch, this.sdist, this.sfov, this.sblend]) s.v = 0;
    this.lead.set(0, 0, 0); this.sprint = 0; this.dropDof();
  }
  dropDof() { if (this.ownDof) { POST.focus = 0; POST.aperture = 0; this.ownDof = false; } }

  update(A, dt, snap) {
    const { cam, C, P } = this, room = A.indoor && !A.cave;
    if (snap) this.reset();
    const sp = Math.hypot(P.vx, P.vz), y = A.ground(P.x, P.z) + 1.45 + this.lift * 0.3;
    // look a little way into the direction of travel
    const lk = A.indoor ? 0.06 : 0.07;
    this.lead.x = damp(this.lead.x, P.vx * lk, 2.5, dt); this.lead.z = damp(this.lead.z, P.vz * lk, 2.5, dt);
    const tx = (room && !A.wide ? P.x * 0.7 : P.x) + this.lead.x, tz = (room ? P.z - 1.2 : P.z) + this.lead.z;
    this.sprint = snap ? 0 : damp(this.sprint, A.indoor ? 0 : clamp((sp - 6.5) / 4.5, 0, 1), 2.5, dt);
    if (snap) { C.look.set(tx, y, tz); this.yaw = C.yaw; this.pitch = C.pitch; }
    else {
      C.look.x = spring(C.look.x, tx, this.sx, 0.13, dt); C.look.z = spring(C.look.z, tz, this.sz, 0.13, dt);
      C.look.y = spring(C.look.y, y, this.sy, 0.28, dt);
      this.yaw = spring(this.yaw, this.yaw + angDiff(this.yaw, C.yaw), this.syaw, 0.07, dt);
      this.pitch = spring(this.pitch, C.pitch, this.spitch, 0.09, dt);
    }
    const cp = Math.cos(this.pitch), dx = Math.sin(this.yaw) * cp, dy = Math.sin(this.pitch), dz = Math.cos(this.yaw) * cp;
    const full = C.dist + this.sprint * 0.9;
    // the cavern keeps its own follow camera inside the rock
    let want = cavern(A) ? full : clearance(A, C.look, dx, dy, dz, full);
    // anticipate obstacles slightly to either side so the pull-in starts early
    if (!A.indoor && want >= full) for (const o of [-0.12, 0.12]) { const a = this.yaw + o; const c = clearance(A, C.look, Math.sin(a) * cp, dy, Math.cos(a) * cp, full); if (c < full) want = Math.min(want, lerp(c, full, 0.5)); }
    if (snap) C.cur = want;
    else C.cur = spring(C.cur, want, this.sdist, want < C.cur ? 0.12 : 0.6, dt);
    this.base.set(C.look.x + dx * C.cur, C.look.y + dy * C.cur, C.look.z + dz * C.cur);
    if (!A.indoor) this.base.y = Math.max(this.base.y, A.ground(this.base.x, this.base.z) + 0.4);
    this.look.copy(C.look);
    const aspect = cam.aspect < 1 ? 1.25 : 1;
    let fov = (A.indoor ? 50 : 55 + this.sprint * 5) * aspect;

    // framing layer
    if (this.hold > 0 && (this.hold -= dt) <= 0) this.release();
    this.blend = snap ? 0 : clamp(spring(this.blend, this.shot ? 1 : 0, this.sblend, this.shot ? 0.6 : 0.55, dt), 0, 1);
    if (this.shot) {
      const s = this.shot; s.t += dt;
      const c = (this.cur ||= { mid: new THREE.Vector3() }), k = s.from ? smooth(0, 1.1, s.t) : 1, f = s.from || s;
      c.mid.lerpVectors(f.mid, s.mid, k); c.yaw = f.yaw + angDiff(f.yaw, s.yaw + Math.sin(s.t * 0.25) * s.drift) * k;
      c.pitch = lerp(f.pitch, s.pitch, k); c.dist = lerp(f.dist, s.dist * (1 - 0.06 * smooth(0, 8, s.t)), k); c.fov = lerp(f.fov, s.fov, k); c.dof = lerp(f.dof, s.dof, k);
    }
    if (this.blend > 0.002 && this.cur) {
      const c = this.cur, b = this.blend;
      // orbit between the two poses instead of cutting through the subject
      const oy = this.yaw + angDiff(this.yaw, c.yaw) * b, op = lerp(this.pitch, c.pitch, b), od = lerp(C.cur, c.dist, b), q = Math.cos(op);
      this.look.lerpVectors(C.look, c.mid, b);
      this.base.set(this.look.x + Math.sin(oy) * q * od, this.look.y + Math.sin(op) * od, this.look.z + Math.cos(oy) * q * od);
      if (!A.indoor) this.base.y = Math.max(this.base.y, A.ground(this.base.x, this.base.z) + 0.4);
      fov = lerp(fov, c.fov * aspect, b);
      POST.focus = od; POST.aperture = c.dof * b; this.ownDof = true;
    } else { this.dropDof(); if (!this.shot) this.cur = null; }

    // transition push-in
    this.push = damp(this.push, this.pushT, this.pushT > this.push ? 7 : 3.5, dt);
    if (this.push > 0.001) { this.base.lerp(this.look, this.push * 0.35); fov -= this.push * 10; }
    cam.position.copy(this.base); cam.lookAt(this.look);
    if (this.roll) cam.rotateZ(this.roll * this.push);
    cam.fov = snap ? fov : spring(cam.fov, fov, this.sfov, 0.2, dt);
    cam.updateProjectionMatrix();
  }

  /** Run an area update. The cavern only applies its cutaway when G.cam describes the live pose. */
  present(A, fn) {
    const C = this.C;
    if (!cavern(A)) return fn();
    const { cur, pitch } = C, keep = (this.keep ||= new THREE.Vector3()).copy(C.look), d = (this.dir ||= new THREE.Vector3()).subVectors(this.cam.position, this.look);
    C.cur = d.length(); C.pitch = Math.asin(clamp(d.y / Math.max(C.cur, 1e-4), -1, 1)); C.look.copy(this.look);
    try { fn(); } finally { C.cur = cur; C.pitch = pitch; C.look.copy(keep); }
  }
}
