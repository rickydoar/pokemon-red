import * as THREE from 'three';
import { G } from '../../../../state.js';
import { damp, lerp, smooth, clamp, angDiff } from '../../../../core.js';
import { makeEnv, mixEnv } from '../../../../hd/light.js';
import { POST } from '../../../../hd/shared.js';
import { reserve } from './common.js';
import { GYM, AT } from '../layout/gym.js';
import { has } from '../layout/plan.js';
import { GKit, Glow, makeState, gymMat, solid } from './gym/core.js';
import { buildFloors } from './gym/floor.js';
import { platform, dress } from './gym/isles.js';
import { sanctum, sanctumColliders } from './gym/sanctum.js';
import { buildVoid } from './gym/void.js';
import { buildPads, buildBurst, buildPulse, kindOf } from './gym/pads.js';

// Saffron Gym: nine islands adrift in a psychic cosmos, with Sabrina's sanctum looming to the north.

const LIGHT = { sunDir: [-0.45, 0.85, 0.5], sunColor: 0xf0e4ff, sunPower: 1.9, ambSky: [0.46, 0.42, 0.72], ambGround: [0.34, 0.22, 0.5], zenith: 0x1a1048, horizon: 0x5a3aa0, fog: 0x1a1048, fogDensity: 0, charFill: [0.36, 0.33, 0.42], bloom: 1.15, vignette: 0.14, grade: 0.8, ao: 0.8, wind: 0.3 };
const WAKE = { ...LIGHT, sunColor: 0xffc8f0, sunPower: 1.7, ambSky: [0.55, 0.34, 0.7], ambGround: [0.5, 0.18, 0.5], charFill: [0.5, 0.44, 0.52], bloom: 1.2, vignette: 0.2 };
const CALM = { ...LIGHT, sunColor: 0xfff0e0, sunPower: 2.0, ambSky: [0.46, 0.48, 0.74], ambGround: [0.3, 0.28, 0.5], bloom: 1.15, vignette: 0.08 };

const CAM = { pitch: 0.5, dist: 16, minPitch: 0.3, maxYaw: 0.45, maxDist: 26 };

function build(ctx) {
  const { A, D } = ctx;
  reserve(ctx, AT);
  const S = GYM.rooms.sanctum;
  sanctumColliders(A, S);
  A.cam = { ...CAM };
  A.scene.background = new THREE.Color(0x0a0620);
  const env = { base: makeEnv({ ...A.light.env, ...LIGHT }), wake: makeEnv({ ...A.light.env, ...WAKE }), calm: makeEnv({ ...A.light.env, ...CALM }) };
  mixEnv(A.light.env, env.base, env.base, 0);

  const u = { ...makeState(), uGate: { value: 0 } };
  const root = new THREE.Group(); root.name = 'saffron-gym';
  const B = { A, D, u, K: new GKit(11), M: new GKit(12), F: new GKit(13), G: new Glow(14) };

  root.add(buildFloors(u));
  const still = gymMat(u), moving = gymMat(u, { moving: true }), far = gymMat(u, { moving: true, cut: false });
  for (const o of GYM.list) {
    platform(B, o);
    if (o === S) root.add(sanctum(B, o)); else dress(B, o);
    // one culled mesh per island
    root.add(solid(B.K, still, true, true)); B.K = new GKit(20 + GYM.list.indexOf(o));
  }
  const dome = buildVoid(B); root.add(dome);
  root.add(buildPads(B));
  if (B.K.n) root.add(solid(B.K, still, false, true));
  root.add(solid(B.M, moving, false, false), solid(B.F, far, false, false));
  for (const m of B.G.build(u)) root.add(m);
  const burst = buildBurst(u), ripple = buildPulse(u); root.add(burst.mesh, ripple);

  // ---- state
  const st = { wake: 0, wakeT: 0, calm: 0, voice: -1, gate: 0, clock: 0, lx: NaN, lz: NaN, isle: null, yaw: 0, hold: 0, idle: 0 };
  const mood = u.uMood.value, wave = u.uPulseW.value, tmp = makeEnv();
  const shortcut = GYM.pads.find((p) => p.needs)?.needs || 'sabrina';
  const pulse = (x, z) => { wave.set(x, z, 0, 1); st.voice = 0; };

  const frame = framer();

  A.arrive = () => {
    const won = has('sabrina');
    Object.assign(st, { wake: 0, wakeT: 0, calm: won ? 1 : 0, voice: -1, gate: has(shortcut) ? 1 : 0, lx: NaN, lz: NaN, isle: null, yaw: 0, hold: 0, idle: 0 });
    wave.w = 0; burst.stop(); frame.reset();
    apply(0);
  };
  A.onEvent = (name) => {
    if (name === 'voice') { pulse(S.x, S.z); POST.aberration = Math.max(POST.aberration, 0.35); }
    else if (name === 'awaken') {
      st.wakeT = 1; st.idle = 0; st.hold = 0;
      pulse(AT.sabrina[0], AT.sabrina[1]); burst.fire(AT.sabrina[0], AT.sabrina[1], 'two', 1.2);
      POST.aberration = Math.max(POST.aberration, 0.5);
    } else if (name === 'calm') {
      st.wakeT = 0; st.hold = 0;
      burst.fire(AT.sabrina[0], AT.sabrina[1], 'shortcut', 1.8);
    }
  };

  function apply(dt) {
    const won = has('sabrina');
    if (st.wakeT) {
      // the flag lands before 'calm' is sent; hold the blaze for that cue, within reason
      if (won) { st.hold += dt; if (st.hold > 25 || (!G.busy && st.hold > 1)) st.wakeT = 0; }
      else if (!G.busy) { st.idle += dt; if (st.idle > 6) st.wakeT = 0; } else st.idle = 0;
    }
    st.wake = damp(st.wake, st.wakeT, st.wakeT ? 2.2 : 1.2, dt);
    st.calm = damp(st.calm, won && !st.wakeT ? 1 : 0, 1.2, dt);
    const open = has(shortcut) && !st.wakeT ? 1 : 0;
    if (open && st.gate === 0 && dt > 0) { const p = GYM.pads.find((q) => q.needs && q.from === st.isle); if (p) burst.fire(p.at[0], p.at[1], 'shortcut', 1); }
    st.gate = open ? Math.min(1, st.gate + dt * 0.8) : 0;
    st.clock += dt * (1 + st.wake * 3.5 - st.calm * 0.4);

    let flash = 0;
    if (st.voice >= 0) {
      st.voice += dt;
      wave.z = st.voice * 26; wave.w = smooth(0, 0.3, st.voice) * (1 - smooth(2.6, 4.2, st.voice));
      flash = Math.exp(-st.voice * 1.5);
      if (st.voice > 4.2) { st.voice = -1; wave.w = 0; }
    }
    mood.set(st.wake, st.calm, flash, st.clock); ripple.visible = wave.w > 0;
    u.uGate.value = st.gate;
    mixEnv(tmp, env.base, env.calm, st.calm); mixEnv(A.light.env, tmp, env.wake, st.wake);
  }

  function update(dt, t, cam) {
    const P = G.player, live = G.area === A && P;
    if (live) {
      const o = GYM.roomAt(P.x, P.z);
      if (st.isle && o.id !== st.isle && Math.hypot(P.x - st.lx, P.z - st.lz) > 4) {
        const pad = GYM.pads.find((p) => p.from === st.isle && p.dest === o.id && Math.hypot(p.to[0] - P.x, p.to[1] - P.z) < 1.5);
        burst.fire(P.x, P.z, pad ? kindOf(pad) : 'two', 1.25);
        // warps turn the camera a full circle, which the room limits would clamp to one side
        if (G.cam) G.cam.yaw = st.yaw;
        frame.reset();
      }
      st.isle = o.id; st.lx = P.x; st.lz = P.z;
      if (G.cam) st.yaw = clamp(angDiff(0, G.cam.yaw), -CAM.maxYaw, CAM.maxYaw);
      if (cam) frame.update(cam, dt, o, has('sabrina') ? 0 : st.wake);
      u.uEye.value.set(P.x, 1.1, P.z, G.freeCam || G.trailer ? 0 : 1);
    }
    apply(dt); burst.update(dt);
    if (cam) dome.position.copy(cam.position);
  }
  ctx.part({ object: root, update });
}

/**
 * Layers framing over the follow camera: a wider lens and an upward tilt keep the void, the
 * neighbouring islands and the sanctum in shot. Offsets are relative, so manual orbit and zoom still work.
 */
function framer() {
  const off = new THREE.Vector3(), look = new THREE.Vector3(), want = new THREE.Vector3(), wlook = new THREE.Vector3(), fwd = new THREE.Vector3();
  const wrote = new THREE.Vector3(NaN, 0, 0), base = new THREE.Vector3(), baseQ = new THREE.Quaternion();
  const q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion();
  let snap = true, follow = 1, zoom = 1, lift = 0.1, shiftX = 0, shiftZ = 0, cine = 0, tilt = 0, swing = 0.4, baseAp = 0, baseFocus = 0;
  const S = GYM.rooms.sanctum;
  return {
    reset() { snap = true; },
    update(cam, dt, o, wake) {
      const C = G.cam; if (!C || G.freeCam || G.trailer) return;
      // recover the rig's own pose if it has not run since the last call
      if (cam.position.equals(wrote)) { cam.position.copy(base); cam.quaternion.copy(baseQ); POST.aperture = baseAp; POST.focus = baseFocus; }
      base.copy(cam.position); baseQ.copy(cam.quaternion); baseAp = POST.aperture; baseFocus = POST.focus;
      off.subVectors(cam.position, C.look);
      const len = off.length(); if (len < 0.5) return;
      cam.getWorldDirection(fwd);
      // how far the rig has blended into a scripted shot; its depth of field follows that blend
      const along = -fwd.dot(off) / len, ratio = len / Math.max(C.cur, 0.5);
      const shot = along > 0.99999 && Math.abs(ratio - 1) < 0.002 ? 0 : baseAp > 0 ? clamp(baseAp / 0.25, 0, 1) : smooth(0.0002, 0.004, 1 - along);
      const push = shot < 0.01 ? clamp((1 - ratio) / 0.35, 0, 1) : 0;
      follow = snap ? 1 - shot : damp(follow, 1 - shot, 12, dt);

      const tall = cam.aspect < 1, sun = o === S, gate = o.sigil === 'gate';
      const P = G.player;
      const tz = (tall ? 1.25 : 0.92) * (sun ? (tall ? 1.25 : 1.45) : o.rad < 6 ? 0.9 : gate ? 1.05 : 1);
      const kx = sun ? 0.35 : 0.3, kz = sun ? 0.25 : 0.2;
      // near the exit the view eases back so the way out stays in frame
      const back = gate ? smooth(o.z + 2, o.z + 6.5, P.z) * (tall ? 1 : 1.8) : 0;
      const sx = (o.x - P.x) * kx, szz = (o.z - P.z) * kz - (sun ? 2.5 : 0.8) + back;
      const k = snap ? 1 : 1 - Math.exp(-3 * dt);
      zoom = lerp(zoom, tz, k); tilt = lerp(tilt, sun ? 0.12 : 0.06, k); lift = lerp(lift, tall ? 0.1 : sun ? 0.14 : 0.12, k); shiftX = lerp(shiftX, sx, k); shiftZ = lerp(shiftZ, szz, k);

      // manual zoom-in or a steep look down eases the effect off
      const user = smooth(6, 14, C.dist) * (1 - smooth(0.75, 1.1, C.pitch));
      const f = follow * user;
      // the rig eases its lens from whatever was written last, so this one is set outright
      const rigFov = lerp(50, 44, 1 - follow) * (tall ? 1.25 : 1) - push * 10;
      let fov = lerp(rigFov, (tall ? 78 : 66) - push * 10, f);
      if (f > 0.001) {
        look.copy(cam.position).addScaledVector(fwd, len); look.x += shiftX * f; look.z += shiftZ * f;
        const pitch = Math.asin(clamp(-fwd.y, -1, 1)), yaw = Math.atan2(-fwd.x, -fwd.z);
        const p2 = pitch - tilt * f, d2 = len * lerp(1, zoom, f);
        cam.position.set(look.x + Math.sin(yaw) * Math.cos(p2) * d2, look.y + Math.sin(p2) * d2, look.z + Math.cos(yaw) * Math.cos(p2) * d2);
        cam.lookAt(look); cam.rotateX(lift * f);
      }

      // while Sabrina's power is loose, the conversation is framed wide enough to show the sanctum ablaze
      const [bx, bz] = AT.sabrina, near = Math.hypot(P.x - bx, P.z - bz) < 9;
      const goal = wake > 0.05 && sun && near && G.busy ? 1 : 0;
      if (goal && cine < 0.01) {
        // swing off the line between the two so neither hides the other
        const axis = angDiff(0, Math.atan2(P.x - bx, P.z - bz)), lim = tall ? 0.4 : 0.6;
        swing = clamp(axis + (axis > 0 ? -1 : 1) * (tall ? 0.4 : 0.55), -lim, lim);
      }
      cine = snap ? goal : damp(cine, goal, 2.5, dt);
      snap = false;
      const c = smooth(0, 1, cine) * (1 - follow);
      if (c > 0.001) {
        const mx = lerp(P.x, bx, 0.5), mz = lerp(P.z, bz, 0.5);
        const d = tall ? 15 : 10.5, h = tall ? 4.4 : 3.3, cf = tall ? 66 : 56, yaw = swing;
        want.set(mx + Math.sin(yaw) * d, h, mz + Math.cos(yaw) * d);
        // aim so the pair stands just above the dialogue box
        const drop = Math.atan2(h, d) - Math.atan((tall ? 0.36 : 0.3) * Math.tan((cf * Math.PI) / 360));
        wlook.set(mx, h - Math.tan(drop) * d, mz);
        cam.position.lerp(want, c);
        q0.copy(cam.quaternion); cam.lookAt(wlook); q1.copy(cam.quaternion); cam.quaternion.slerpQuaternions(q0, q1, c);
        fov = lerp(fov, cf, c);
        if (baseFocus > 0) { POST.focus = lerp(baseFocus, d, c); POST.aperture = baseAp * (1 - c * 0.7); }
      }
      cam.fov = fov;
      cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      wrote.copy(cam.position);
    },
  };
}

export default { saff_gym: { shell: false, doors: false, build } };
