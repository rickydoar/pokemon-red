import * as THREE from 'three';
import { G } from '../../../state.js';
import { DEX } from '../../../data.js';
import { anim, ease, clamp, lerp, smooth, damp, angDiff, rand } from '../../../core.js';
import { sfx, cry } from '../../../audio.js';
import { POST, QUALITY } from '../../../hd/shared.js';
import { CLIPS } from '../../../hd/humans/clips.js';
import { clearance } from '../../../hd/play/camera.js';
import { count } from '../../build/traversal/kit.js';
import { fxOf, quiet, puffs } from '../../build/traversal/fx.js';
import { rider, holdPose, dropPose, DROP, gesture } from '../../build/traversal/rider.js';
import { createFlyer, loadFlyer } from './flyer.js';
import { createWind } from './wind.js';
import { dropUpdater, headless } from './common.js';

export { buildGap } from './gap.js';

// Flying across a gap on the back of a Pokémon, or hanging from its talons.

// ---------- hanging pose ----------
const HOST = 'stretch';
const hang = { arm: null, on: false, w: 0, go: 0 };
let hooked = false;
function hookHang() {
  if (hooked || !CLIPS[HOST]) return; hooked = true;
  const orig = CLIPS[HOST].fn;
  CLIPS[HOST].fn = (P, k, t, w) => {
    if (!hang.on || !hang.arm || P.L.arm !== hang.arm) return orig(P, k, t, w);
    const g = w * hang.w, sw = Math.sin(t * 5);
    for (const S of P.sides) {
      P.ik(S, 0.06, 0.5, 0.06, [1, 0, -0.2], [0, 0, 1], 1, g, 0.2);
      const kick = sw * S.s;
      S.foot3.y = lerp(S.foot3.y, 0.12 + 0.08 * kick + (S.s > 0 ? 0.08 : 0), g);
      S.foot3.z = lerp(S.foot3.z, -0.12 * hang.go + 0.12 * kick, g);
      S.pitch = lerp(S.pitch, 0.6, g);
    }
    P.hx *= 1 - g; P.hy *= 1 - g; P.hz *= 1 - g;
    P.hdPitch -= 0.12 * g; P.chPitch -= 0.05 * g;
    P.smile += 0.006 * g; P.mouth = Math.max(P.mouth, 0.35 * g * hang.go);
  };
}

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const bez = (out, a, b, c, t) => { const u = 1 - t; return out.set(u * u * a.x + 2 * u * t * b.x + t * t * c.x, u * u * a.y + 2 * u * t * b.y + t * t * c.y, u * u * a.z + 2 * u * t * b.z + t * t * c.z); };
const groundAt = (A, x, z) => { const y = A.ground ? A.ground(x, z) : 0; return Number.isFinite(y) ? y : 0; };

function placeFollower(A, f, P) {
  if (!f?.c?.obj) return;
  const r = 1.2 + (f.r || 0.5);
  let x = P.x, z = P.z;
  for (const a of [1.6, -1.6, 2.4, -2.4, 0.8, -0.8, Math.PI]) {
    const px = P.x + Math.sin(P.yaw + a) * r, pz = P.z + Math.cos(P.yaw + a) * r;
    if ((A.land ? A.land(px, pz) : A.inside?.(px, pz) ?? true) && !A.blocked?.(px, pz, 0.4)) { x = px; z = pz; break; }
  }
  Object.assign(f, { x, z, yaw: P.yaw, vx: 0, vz: 0, sp: 0, goal: null, act: null });
  f.c.obj.position.set(x, groundAt(A, x, z), z); f.c.obj.rotation.y = P.yaw;
}

function settle(A, P, C, play, to, yaw) {
  P.x = to.x; P.z = to.z; P.vx = 0; P.vz = 0; P.yaw = yaw;
  if (P.h?.obj) { P.h.obj.position.set(to.x, groundAt(A, to.x, to.z), to.z); P.h.obj.rotation.set(0, yaw, 0, 'XYZ'); }
  if (C) {
    let cy = yaw + Math.PI; cy = Math.atan2(Math.sin(cy), Math.cos(cy));
    if (A.indoor && !A.cave) { const m = A.cam?.maxYaw ?? 0.6; cy = clamp(cy, -m, m); }
    C.yaw = cy;
  }
  play?.ctx?.chase?.reset?.();
  if (play?.rig && G.area === A && !G.freeCam) play.rig.update(A, 1 / 60, true);
}

/**
 * o = { A, P, C, play, from, to, species, shiny, height, follower }
 */
export async function flyAcross(o) {
  const A = o.A || G.area, P = o.P || G.player, C = o.C || G.cam, play = o.play;
  const from = o.from || { x: P.x, z: P.z }, to = o.to;
  const species = o.species || 'pidgeot';
  const fol = () => (typeof o.follower === 'function' ? o.follower() : o.follower) || null;
  const dx = to.x - from.x, dz = to.z - from.z, dist = Math.hypot(dx, dz);
  const yaw = dist > 0.01 ? Math.atan2(dx, dz) : P.yaw;

  if (!quiet() && !headless()) await loadFlyer(species);
  if (quiet() || headless() || !P.h?.obj || dist < 0.5) {
    settle(A, P, C, play, to, yaw);
    const f = fol(); if (f) placeFollower(A, f, P);
    return;
  }

  const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = fz, rz = -fx; // forward and the flyer's left
  const y0 = groundAt(A, from.x, from.z), y1 = groundAt(A, to.x, to.z);
  const sx = P.x, sz = P.z, sy = groundAt(A, sx, sz);
  const near0 = Math.hypot(sx - from.x, sz - from.z) < 8;
  const start = near0 ? V(sx, sy, sz) : V(from.x, y0, from.z);

  let F;
  try { F = createFlyer(species, !!o.shiny); } catch (e) { console.warn('hm fly', species, e); settle(A, P, C, play, to, yaw); placeFollower(A, fol(), P); return; }
  const wind = createWind(A, F.trail, F.cols);
  const h = P.h, body = h.obj, tall = h.height || 1.5;
  const grip = F.hang ? tall * 1.12 : DROP; // anchor height above the rig's origin
  const lift0 = F.hang ? 0.5 : 0.9; // clearance of the rider's feet while boarding

  // ---- path ----
  const lead = Math.min(F.hang ? 0.3 : 1.6, dist * 0.15);
  const a = V(from.x + fx * lead, y0 + grip + lift0, from.z + fz * lead), b = V(to.x - fx * lead, y1 + grip + lift0 + 0.2, to.z - fz * lead);
  const len = Math.max(0.5, dist - lead * 2);
  let H = Math.max(0.5, o.height ?? 7);
  // clear any ridge in between
  for (let i = 1; i < 12; i++) {
    const k = i / 12, g = groundAt(A, lerp(a.x, b.x, k), lerp(a.z, b.z, k)) + grip + 1.5 - lerp(a.y, b.y, k);
    if (g > 0) H = Math.max(H, Math.min(g / Math.max(0.3, Math.sin(Math.PI * k)), H + 8));
  }
  const cam = G.camera || play?.rig?.cam;
  const indoor = !!A.indoor;

  // choose the side with more room for the camera
  const camDist = clamp(5.2 + F.span * 1.0, 7, 9.5);
  const room = (s) => {
    let r = 0;
    for (const k of [0.2, 0.5, 0.8]) {
      const p = V().lerpVectors(a, b, k); p.y += H * Math.sin(Math.PI * k) * 0.8 + 1;
      const ang = yaw + Math.PI + s * 0.8;
      try { r += clearance(A, p, Math.sin(ang) * 0.97, 0.24, Math.cos(ang) * 0.97, camDist, 0); } catch { r += camDist; }
    }
    return r - (C ? Math.abs(angDiff(C.yaw, yaw + Math.PI + s)) * 0.5 : 0);
  };
  const side = room(1) >= room(-1) ? 1 : -1;
  // bow away from the camera
  const bow = -side * clamp(len * 0.1, 0, 5) * (indoor ? 0.3 : 1);

  const path = (k, out) => {
    const s = Math.sin(Math.PI * k), arc = Math.pow(Math.max(0, s), 0.85);
    out.lerpVectors(a, b, k);
    out.y += H * arc;
    const l = bow * s * s + bow * 0.25 * Math.sin(2 * Math.PI * k);
    out.x += rx * l; out.z += rz * l;
    return out;
  };

  // ---- timeline ----
  const T_IN = 0.75, T_ON = 1.15, T_FLY = clamp(2.3 + dist / 60, 2.5, 3.1), T_OFF = T_ON + T_FLY, T_LAND = T_OFF + 0.42, T_END = T_LAND + 0.3;
  const inA = V(a.x - fx * 16 - rx * side * 9, a.y + 11, a.z - fz * 16 - rz * side * 9), inB = V(a.x - fx * 6 - rx * side * 3, a.y - 0.5, a.z - fz * 6 - rz * side * 3);
  const outB = V(b.x + fx * 4 - rx * side * 3, b.y + 4, b.z + fz * 4 - rz * side * 3), outC = V(b.x + fx * 22 - rx * side * 16, b.y + 18, b.z + fz * 22 - rz * side * 16);

  const pos = V().copy(inA), prev = V().copy(inA), vel = V(), tmp = V(), tmp2 = V(), dir = V(), seat = V(), feet = V().copy(start);
  let t = 0, head = Math.atan2(inB.x - inA.x, inB.z - inA.z), pitch = 0, roll = 0, emit = 0, shedT = 0, phase = 0, done = false;

  const dust = (x, y, z, k = 1) => { const f = fxOf(A); if (f) { puffs(f, x, y, z, 0xf0e8d8, 10, 1.3 * k, 0.7 * k, 0.5); f.ring(x, y + 0.1, z, 0xe8f4ff, 3 * k, 0.6); } };
  const hideFol = () => { const f = fol(); if (f?.c?.obj) { f.c.obj.visible = false; f.x = P.x; f.z = P.z; f.vx = f.vz = 0; f.goal = f.act = null; } };
  const showFol = () => {
    const f = fol(); if (!f?.c?.obj) return;
    placeFollower(A, f, P); f.c.obj.visible = true; f.hop = 1; f.hopH = 0.4;
    fxOf(A)?.sparkle(f.x, groundAt(A, f.x, f.z) + 0.6, f.z, 0xffffff, 8, 2);
  };

  const pose = (w, air, go, dt) => {
    if (F.hang) {
      if (!h.bones?.armL || !h.play) return;
      hookHang(); hang.arm = h.bones.armL; hang.on = true; hang.w = w; hang.go = go; h.speed = 0;
      if (h.playing !== HOST) h.play(HOST, { loop: true });
    } else {
      rider.sit = w; rider.air = air; rider.go = go; rider.lean = clamp(-roll * 2, -1, 1);
      if (!rider.on && h.play) h.play('ready', { loop: true });
      holdPose(h, dt);
    }
  };
  const unpose = () => {
    if (F.hang) { if (hang.on) { hang.on = false; hang.w = hang.go = 0; if (h.playing === HOST) h.stop(); } }
    else dropPose(h);
  };

  /** Where the rig's origin goes for the current anchor. */
  const seatAt = (out) => {
    F.bank.updateMatrixWorld(true);
    return F.bank.localToWorld(out.set(0, -grip, 0));
  };

  const steer = (dt, wantHead, wantPitch, wantRoll, k = 6) => {
    head += angDiff(head, wantHead) * (1 - Math.exp(-k * dt));
    pitch = damp(pitch, wantPitch, k, dt); roll = damp(roll, wantRoll, k * 0.8, dt);
    F.root.position.copy(pos); F.root.rotation.y = head;
    F.bank.rotation.set(pitch, 0, roll);
  };

  const emitWind = (dt, strength) => {
    const sp = vel.length();
    const on = strength > 0.2 && sp > 3;
    for (let i = 0; i < 2; i++) wind.trail(i, F.tip(i ? 1 : -1, tmp), on);
    if (!on) return;
    dir.copy(vel).normalize();
    const q = clamp(QUALITY.k, 0.4, 1.4);
    emit -= dt * strength * q;
    while (emit <= 0) {
      emit += 0.06;
      const an = rand(Math.PI * 2), r = rand(F.span * 0.8, F.span + 3);
      tmp.copy(pos).addScaledVector(dir, rand(1, 7));
      tmp.x += rx * Math.cos(an) * r; tmp.z += rz * Math.cos(an) * r; tmp.y += Math.sin(an) * r * 0.7;
      wind.streak(tmp, dir, clamp(sp * 0.16, 1.2, 3.2), rand(0.3, 0.5), sp * 0.5);
    }
    if ((shedT -= dt * q) <= 0) {
      shedT = F.trail === 'feather' ? 0.12 : 0.05;
      wind.shed(F.tip(rand() < 0.5 ? 1 : -1, tmp).lerp(pos, rand(0.2, 0.9)), tmp2.copy(vel).multiplyScalar(0.25), 1.2);
    }
  };

  const flyOut = (dt, k) => {
    // leaves after the rider drops off
    const e = k * (0.5 + 0.5 * k);
    bez(pos, b, outB, outC, Math.min(1, e));
    F.st.go = smooth(0, 0.4, k); F.st.beat = 1;
    vel.subVectors(pos, prev).divideScalar(Math.max(dt, 1e-3));
    const hs = Math.hypot(vel.x, vel.z);
    steer(dt, hs > 1 ? Math.atan2(vel.x, vel.z) : yaw, -clamp(Math.atan2(vel.y, hs + 1), -0.5, 0.6) * 0.7, side * 0.4 * smooth(0.2, 0.8, k), 5);
    F.root.scale.setScalar(Math.max(0.01, 1 - smooth(0.75, 1, k)));
  };
  const OUT = 1.5;

  const frame = (dt) => {
    prev.copy(pos);
    const st = F.st;
    st.cry = Math.max(smooth(0.05, 0.15, t) * (1 - smooth(0.45, 0.6, t)), smooth(T_ON, T_ON + 0.1, t) * (1 - smooth(T_ON + 0.4, T_ON + 0.55, t)));
    if (t < T_ON) {
      const k = clamp(t / (T_IN + 0.15), 0, 1), e = 1 - (1 - k) ** 2.4;
      bez(pos, inA, inB, a, e);
      pos.y += Math.sin(t * 6) * 0.06 * k;
      vel.subVectors(pos, prev).divideScalar(Math.max(dt, 1e-3));
      st.go = 1 - smooth(0.45, 0.95, k); st.beat = lerp(0.4, 1, smooth(0.3, 0.8, k));
      const hs = Math.hypot(vel.x, vel.z), vh = hs > 2 ? Math.atan2(vel.x, vel.z) : yaw;
      steer(dt, vh + angDiff(vh, yaw) * smooth(0.5, 1, k), k < 0.6 ? 0.35 * (1 - k) : -0.25 * Math.sin(Math.PI * (k - 0.6) / 0.4), -side * 0.5 * (1 - k));
      F.root.scale.setScalar(lerp(0.5, 1, smooth(0, 0.3, k)));
      F.update(dt);
      emitWind(dt, 1 - k);
      seatAt(seat);
      if (t < T_IN) { feet.copy(start); P.yaw = yaw; }
      else {
        if (phase < 1) { phase = 1; sfx('jump'); dust(a.x, y0, a.z); wind.shed(pos, null, 2.5, count(8, 4)); }
        const j = clamp((t - T_IN) / (T_ON - T_IN), 0, 1);
        feet.lerpVectors(start, seat, j); feet.y += Math.sin(j * Math.PI) * (F.hang ? 0.25 : 1.0);
        pose(F.hang ? smooth(0, 0.5, j) : smooth(0.35, 0.95, j), 1, 0, dt);
        body.position.copy(feet); body.rotation.set(0, yaw, 0, 'YXZ');
      }
    } else if (t < T_OFF) {
      if (phase < 2) { phase = 2; sfx('whoosh'); dust(a.x, y0, a.z, 1.4); wind.shed(pos, null, 3, count(10, 4)); POST.radialBlur = Math.max(POST.radialBlur, 0.15); }
      const k = (t - T_ON) / T_FLY, e = lerp(k, k * k * (3 - 2 * k), 0.75);
      path(e, pos);
      vel.subVectors(pos, prev).divideScalar(Math.max(dt, 1e-3));
      path(Math.min(1, e + 0.02), tmp); path(Math.max(0, e - 0.02), tmp2); tmp.sub(tmp2);
      const hs = Math.hypot(tmp.x, tmp.z) || 1e-3, vh = Math.atan2(tmp.x, tmp.z);
      const go = smooth(0, 0.15, k) * (1 - smooth(0.82, 1, k));
      st.go = go; st.beat = k < 0.35 ? 1 : k < 0.75 ? 0.35 : 1;
      // bank into the curve
      const turn = (bow / Math.max(len, 8)) * 4.5 * Math.sin(Math.PI * e);
      const bankA = clamp(turn, -0.55, 0.55) * go;
      steer(dt, vh, clamp(-Math.atan2(tmp.y, hs), -0.7, 0.7) * 0.55 * go - 0.2 * smooth(0.85, 1, k), bankA, 7);
      F.update(dt);
      emitWind(dt, go);
      if (k > 0.55 && phase < 3) { phase = 3; sfx('whoosh'); }
      seatAt(feet);
      P.yaw = head;
      pose(1, 0, go, dt);
      body.position.copy(feet);
      if (F.hang) body.rotation.set(0.22 * go + pitch * 0.3, head, roll * 0.8, 'YXZ');
      else body.rotation.set(pitch * 0.8 + 0.12 * go, head, roll, 'YXZ');
      if (F.hang) {
        // swing about the hands
        tmp.set(0, -grip, 0).applyEuler(body.rotation); body.position.copy(pos).add(tmp);
      }
    } else {
      if (phase < 4) { phase = 4; sfx('jump'); seat.copy(feet); wind.shed(pos, null, 2.5, count(6, 3)); }
      flyOut(dt, (t - T_OFF) / OUT);
      F.update(dt);
      emitWind(dt, 0.6);
      const j = clamp((t - T_OFF) / (T_LAND - T_OFF), 0, 1);
      tmp.set(to.x, y1, to.z);
      feet.lerpVectors(seat, tmp, j); feet.y = lerp(seat.y, y1, j * j * 0.6 + j * 0.4) + Math.sin(j * Math.PI) * (F.hang ? 0.15 : 0.8);
      P.yaw = yaw;
      if (j < 1) {
        pose(1 - smooth(0, 0.5, j), 1, 0, dt);
        body.position.copy(feet); body.rotation.set(0, yaw, 0, 'YXZ');
      } else if (phase < 5) {
        phase = 5; unpose();
        body.position.set(to.x, y1, to.z); body.rotation.set(0, yaw, 0, 'XYZ');
        P.x = to.x; P.z = to.z;
        const J = play?.jump;
        if (J?.pose && J.onLand) { J.phase = 'land'; J.t = 0; J.pose.run = 0.5; J.onLand(0.5); } else sfx('land');
        showFol();
      }
    }
    if (phase < 5) { P.x = feet.x; P.z = feet.z; hideFol(); }
    wind.update(dt, cam);
  };

  // ---- camera ----
  const prevCam = G.freeCam, fov0 = cam ? cam.fov : 55;
  const camFrom = cam ? cam.position.clone() : V(), lookFrom = V();
  if (cam) { cam.getWorldDirection(tmp); lookFrom.copy(cam.position).addScaledVector(tmp, cam.position.distanceTo(tmp2.set(start.x, start.y + 1.4, start.z))); }
  const look = V(), eye = V(), endEye = V(), endLook = V();
  let endFov = fov0, cur = camDist, camOn = false;
  // caves drop their cutaway under G.freeCam, so there the shot is laid over the follow camera instead
  const late = !!A.cave;
  const focus = V().copy(start);
  const shoot = (c, dt) => {
    const k = clamp((t - T_ON) / T_FLY, 0, 1);
    // from a rear three-quarter out to the side and back again
    const swing = indoor ? 0.45 : lerp(0.45, 0.9, Math.sin(Math.PI * smooth(0, 1, k)));
    const ang = yaw + Math.PI + side * swing;
    const el = indoor ? Math.max(0.5, C?.pitch ?? 0.6) : lerp(0.24, F.hang ? 0.2 : 0.34, Math.sin(Math.PI * k)) + 0.08 * smooth(0.7, 1, k);
    tmp2.set(feet.x, feet.y + (F.hang ? tall * 1.1 : 1.0), feet.z);
    if (t < T_IN) tmp2.y += 0.8 * smooth(0, T_IN, t);
    if (dt > 0) { focus.x = damp(focus.x, tmp2.x, 14, dt); focus.y = damp(focus.y, tmp2.y, 10, dt); focus.z = damp(focus.z, tmp2.z, 14, dt); }
    look.copy(focus); look.x += fx * 1.2 * Math.sin(Math.PI * k); look.z += fz * 1.2 * Math.sin(Math.PI * k);
    const want = (indoor ? Math.max(camDist, (C?.dist || 10) * 0.9) : camDist) * (c.aspect < 1 ? 1.25 : 1) * lerp(0.85, 1.05, Math.sin(Math.PI * k));
    const ce = Math.cos(el), ux = Math.sin(ang) * ce, uy = Math.sin(el), uz = Math.cos(ang) * ce;
    let free = want;
    if (!indoor) try { free = clearance(A, look, ux, uy, uz, want, 4); } catch { free = want; }
    cur = damp(cur, free, free < cur ? 8 : 2, dt || 0);
    eye.set(look.x + ux * cur, look.y + uy * cur, look.z + uz * cur);
    if (!indoor) eye.y = Math.max(eye.y, groundAt(A, eye.x, eye.z) + 0.8);
    const aspect = c.aspect < 1 ? 1.25 : 1;
    let fov = (indoor ? 50 : 52 + 8 * Math.sin(Math.PI * k)) * aspect;
    const i = smooth(0, 0.9, t), out = smooth(T_OFF - 0.35, T_END, t);
    c.position.lerpVectors(camFrom, eye, i); tmp.lerpVectors(lookFrom, look, i);
    fov = lerp(fov0, fov, i);
    if (out > 0) {
      // orbit home around the landing spot
      const a0 = Math.atan2(c.position.x - endLook.x, c.position.z - endLook.z), a1 = Math.atan2(endEye.x - endLook.x, endEye.z - endLook.z);
      const r0 = Math.hypot(c.position.x - endLook.x, c.position.z - endLook.z), r1 = Math.hypot(endEye.x - endLook.x, endEye.z - endLook.z);
      const aa = a0 + angDiff(a0, a1) * out, rr = lerp(r0, r1, out);
      c.position.set(endLook.x + Math.sin(aa) * rr, lerp(c.position.y, endEye.y, out), endLook.z + Math.cos(aa) * rr);
      tmp.lerp(endLook, out); fov = lerp(fov, endFov, out);
    }
    c.lookAt(tmp);
    if (!indoor) c.rotateZ(roll * 0.12 * (1 - out));
    c.fov = fov; c.updateProjectionMatrix();
    if (late) { play.rig.look.copy(tmp); return; }
    play?.fx?.update?.(dt || 0); play?.emotes?.update?.(dt || 0);
  };

  const tick = (dt) => { if (done) return; frame(dt); if (late && camOn) shoot(cam, dt); };
  let handed = false;
  try {
    A.scene.add(F.root);
    focus.set(start.x, start.y + 1.2, start.z);
    const f0 = fol(); if (f0?.c?.obj?.visible) fxOf(A)?.sparkle(f0.x, groundAt(A, f0.x, f0.z) + 0.6, f0.z, 0xffffff, 8, 2);
    hideFol();
    P.yaw = yaw;
    gesture('command', 0.7);
    sfx('whoosh');
    const no = DEX[species]?.no; if (no) cry(no);

    if (cam && C && play?.rig) {
      // learn where the follow camera will rest after landing
      const keep = { x: P.x, z: P.z, yaw: C.yaw, fov: cam.fov }, kp = cam.position.clone(), kq = cam.quaternion.clone();
      P.x = to.x; P.z = to.z;
      let cy = Math.atan2(Math.sin(yaw + Math.PI), Math.cos(yaw + Math.PI));
      if (A.indoor && !A.cave) { const m = A.cam?.maxYaw ?? 0.6; cy = clamp(cy, -m, m); }
      C.yaw = cy; play.rig.update(A, 1 / 60, true);
      endEye.copy(cam.position); endLook.copy(play.rig.look); endFov = cam.fov;
      P.x = keep.x; P.z = keep.z; C.yaw = keep.yaw; play.rig.update(A, 1 / 60, true);
      cam.position.copy(kp); cam.quaternion.copy(kq); cam.fov = keep.fov; cam.updateProjectionMatrix();
      camOn = true;
      if (!late) G.freeCam = shoot;
    }
    frame(0);
    A.updaters.push(tick);
    await anim(T_END, (k) => { t = k * T_END; if (G.area !== A) t = T_END; }, ease.lin);
  } finally {
    done = true; dropUpdater(A, tick);
    unpose();
    if (G.freeCam === shoot) { G.freeCam = prevCam; if (cam) { cam.fov = fov0; cam.updateProjectionMatrix(); } }
    settle(A, P, C, play, to, yaw);
    if (phase < 5) showFol();
    if (G.area === A && !quiet() && phase >= 4) {
      // the bird carries on out of sight
      handed = true;
      let k = (t - T_OFF) / OUT, life = 0;
      const rest = (dt) => {
        k += dt / OUT; life += dt; prev.copy(pos);
        if (F.root.parent) {
          flyOut(dt, Math.min(1, k)); F.update(dt); emitWind(dt, k < 0.8 ? 0.5 : 0);
          if (k >= 1) { F.dispose(); wind.clearTrails(); }
        }
        wind.update(dt, cam);
        if ((k >= 1 && !wind.alive) || life > 4 || G.area !== A) { dropUpdater(A, rest); if (F.root.parent) F.dispose(); wind.dispose(); }
      };
      A.updaters.push(rest);
    }
    if (!handed) { F.dispose(); wind.dispose(); }
  }
}
