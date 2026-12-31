import * as THREE from 'three';
import { G } from '../../../state.js';
import { lerp, clock } from '../../../core.js';
import { CLIPS } from '../../../hd/humans/clips.js';

// Body language for riding and for field moves. The animator only plays clips it knew at startup,
// so these poses ride on existing clips and apply to the player's rig alone.

const HOST = 'ready', SHOVE = 'flinch';
const IN = [-1, 0, 0], DOWN = [0, -1, 0], FWD = [0, 0, 1], POLE = [0.8, -0.8, -0.3];

/** sit: 0..1 seated. go: 0..1 speed. lean: -1..1 turning. air: 0..1 mid-hop. */
export const rider = { arm: null, on: false, sit: 0, go: 0, lean: 0, air: 0, dip: 0, t: 0, shove: false };

/** Height of the seat below the rig's hips. */
export const DROP = 0.62;

function legs(P, w) { P.hx *= 1 - w; P.hy *= 1 - w; P.hz *= 1 - w; P.hipYaw *= 1 - w; P.hipRoll *= 1 - w; }

// The animator's knees only bend forward, so straddling legs are solved here after it runs.
const _d = new THREE.Vector3(), _f = new THREE.Vector3(), _x = new THREE.Vector3(), _m = new THREE.Matrix4(), _e = new THREE.Euler();
const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion(), qi = new THREE.Quaternion(), qt = new THREE.Quaternion();
const dir = new THREE.Vector3(), pole = new THREE.Vector3();
function limbQ(out, d, bend) {
  _d.copy(d).negate(); _f.copy(bend).addScaledVector(_d, -bend.dot(_d)).normalize(); _x.crossVectors(_d, _f);
  return out.setFromRotationMatrix(_m.makeBasis(_x, _d, _f));
}
function straddle(h) {
  const w = rider.sit; if (w < 0.01) return;
  const B = h.bones, { go, air, t } = rider; qi.copy(B.hips.quaternion).invert();
  for (const [s, k] of [[1, 'L'], [-1, 'R']]) {
    const th = B['thigh' + k], sh = B['shin' + k], ft = B['foot' + k], sw = Math.sin(t * 2.2) * 0.03 * s;
    pole.set(s * 0.5, 1, 0.3).normalize();
    limbQ(q1, dir.set(s * 0.66, -0.12 + air * 0.15, 0.75).normalize(), pole);
    limbQ(q2, dir.set(s * 0.5, -0.8, 0.35 - go * 0.25 + sw).normalize(), pole);
    q3.setFromEuler(_e.set(0.3, s * 0.5, 0, 'YXZ'));
    th.quaternion.slerp(qt.copy(qi).multiply(q1), w);
    sh.quaternion.slerp(qt.copy(q1).invert().multiply(q2), w);
    ft.quaternion.slerp(qt.copy(q2).invert().multiply(q3), w);
    B['toe' + k].rotation.x *= 1 - w;
  }
  if (B.hemF) B.hemF.rotation.x = lerp(B.hemF.rotation.x, -1.1, w);
}
const wrapped = new WeakSet();
function wrap(h) {
  if (wrapped.has(h)) return; wrapped.add(h);
  const up = h.update;
  h.update = (dt) => { up(dt); if (rider.on && rider.arm === h.bones.armL) straddle(h); };
}

function seated(P, w) {
  const { go, lean, air, dip, t } = rider;
  legs(P, w);
  const br = Math.sin(t * 2.4);
  P.hipPitch += (0.02 + go * 0.1 + dip * 0.15) * w;
  P.chPitch += (0.06 + go * 0.2 + dip * 0.2 + br * 0.015) * w;
  P.hdPitch -= (0.06 + go * 0.22) * w;
  P.chRoll += -lean * 0.18 * w; P.hdRoll += lean * 0.08 * w; P.hdYaw += lean * 0.35 * w; P.chYaw += lean * 0.12 * w;
  for (const S of P.sides) {
    // hands rest on the shell in front, gripping tighter at speed
    P.ik(S, lerp(0.04, -0.02, go) + air * 0.12, lerp(-0.36, -0.3, go) + air * 0.2 + br * 0.006, lerp(0.16, 0.26, go), POLE, go > 0.5 ? IN : DOWN, lerp(0.4, 0.9, go), w);
  }
  P.smile += 0.004 * w; P.brow += 0.1 * go * w;
  P.focus = Math.max(P.focus, go * w);
}

function hop(P, w) {
  for (const S of P.sides) {
    S.foot3.y = lerp(S.foot3.y, S.s > 0 ? 0.22 : 0.12, w); S.foot3.z = lerp(S.foot3.z, S.s * 0.12, w); S.pitch = lerp(S.pitch, 0.5, w);
    P.ik(S, 0.24, -0.12, 0.12, POLE, DOWN, 0.3, w);
  }
  P.chPitch += 0.15 * w; P.hdPitch -= 0.1 * w;
}

function shove(P, k, t, w) {
  const p = Math.max(0, Math.sin(k * Math.PI * 4 - 1.2));
  P.hy -= 0.08 * w; P.hipPitch += 0.15 * w; P.chPitch += (0.25 + p * 0.08) * w; P.hdPitch -= 0.3 * w;
  P.L.foot3.z += 0.2 * w; P.R.foot3.z -= 0.28 * w; P.R.pitch += 0.6 * w;
  for (const S of P.sides) P.ik(S, 0.02, -0.06, 0.3 + p * 0.08, POLE, FWD, 0.1, w);
  P.brow += 0.3 * w; P.mouth = Math.max(P.mouth, 0.4 * p * w); P.focus = w;
}

let hooked = false;
function hook() {
  if (hooked) return; hooked = true;
  for (const [name, clip] of Object.entries(CLIPS)) {
    const orig = clip.fn;
    clip.fn = (P, k, t, w) => {
      if (!rider.arm || P.L.arm !== rider.arm) return orig(P, k, t, w);
      if (name === SHOVE && rider.shove) return shove(P, k, t, w);
      if (!rider.on) return orig(P, k, t, w);
      if (name === HOST) { if (rider.air > 0) hop(P, w * rider.air * (1 - rider.sit)); seated(P, w * rider.sit); return; }
      // other gestures keep the seat
      seated(P, rider.sit); orig(P, k, t, w); legs(P, rider.sit);
    };
  }
}

const rig = () => { const h = G.player?.h; return h?.bones?.armL && h.play ? h : null; };

/** Keeps the riding pose on the player. */
export function holdPose(h, dt) {
  if (!h?.bones?.armL || !h.play) return;
  hook(); wrap(h); rider.arm = h.bones.armL; rider.on = true; rider.t += dt; h.speed = 0;
  if (!h.playing) h.play(HOST, { loop: true });
}
export function dropPose(h) {
  if (!rider.on) return;
  rider.on = false; rider.sit = rider.air = rider.go = rider.lean = rider.dip = 0;
  if (h?.playing === HOST) h.stop();
}

/** A gesture from the player as a field move is used. */
export function gesture(kind, dur = 0.9) {
  const h = rig(); if (!h || clock.skip || G.noRender || rider.on) return;
  hook(); rider.arm = h.bones.armL;
  rider.shove = kind === 'push';
  h.play(kind === 'push' ? SHOVE : kind, { dur });
}
