import { clamp, lerp, smooth } from '../../core.js';
import { CLIPS } from '../humans/clips.js';

// Body language for searching a hiding spot. The animator only plays clips it knew at startup,
// so the search pose rides on the 'give' clip and applies to the player's rig alone.

const IN = [-1, 0, 0], UP = [-0.3, 1, 0.2], DOWN = [0, -1, 0], FWD = [0, 0, 1], POLE = [0.7, -1, -0.3];
const HOST = 'give';
export const pose = { arm: null, on: false, act: 'reach', hand: 0.7, work: 0, lift: 0, take: 0, t: 0 };

function search(P, w) {
  const { act, t, work, lift, take } = pose;
  const low = clamp((1.05 - pose.hand) / 0.65, 0, 1) * (1 - take * 0.85), b = w * (1 - take), c = w * take;
  // crouch and lean in
  const crouch = smooth(0.2, 0.9, low);
  P.hy -= (0.04 + 0.32 * crouch) * w; P.hz -= 0.05 * low * w;
  P.hipPitch += (0.1 + 0.25 * low) * b; P.chPitch += (0.12 + 0.3 * low) * b;
  P.hdPitch += (act === 'shake' ? -0.25 : 0.05) * b - 0.2 * c;
  P.L.foot3.z += 0.18 * crouch * w; P.R.foot3.z -= 0.24 * crouch * w; P.R.pitch += 0.9 * crouch * w;
  // in chest space the lean already tips the arms down
  const y = lerp(-0.12, -0.34, low), z = lerp(0.36, 0.28, low);
  const s1 = Math.sin(t * 13), s2 = Math.sin(t * 11 + 2), s3 = Math.sin(t * 16);
  for (const S of P.sides) {
    const o = S.s;
    let x = -0.02, yy = y, zz = z, palm = IN, g = 0.5;
    if (act === 'rummage') { x = 0.02 + 0.07 * s1 * o * work; yy += 0.05 * s2 * o * work; zz += 0.04 * s2 * work; palm = DOWN; g = 0.3; }
    else if (act === 'reach') { if (o < 0) { x = -0.08 + 0.04 * s2 * work; zz = z + 0.02 + 0.05 * s1 * work; yy -= 0.03; g = 0.4; } else { x = 0.02; yy -= 0.06; zz = 0.26; palm = DOWN; } }
    else if (act === 'shake') { x = 0.0; yy = -0.04; zz = 0.34 + 0.07 * s3 * work; g = 0.9; }
    else if (act === 'push') { x = 0.0; zz = 0.3 + 0.1 * (0.5 + 0.5 * Math.sin(t * 8)) * work + 0.05 * lift; palm = FWD; g = 0.1; }
    else if (act === 'lift') { x = 0.06; yy += 0.02 * s3 * work + 0.2 * lift; zz = z - 0.02; palm = UP; g = 0.8; }
    else if (act === 'dig') { x = -0.04; yy += 0.08 * Math.max(0, s1 * o) * work; zz = 0.3 + 0.1 * s1 * o * work; palm = DOWN; g = 0.6; }
    P.ik(S, lerp(x, -0.07, take), lerp(yy, -0.08, take), lerp(zz, 0.3, take), POLE, take > 0.5 ? UP : palm, lerp(g, 0.3, take), w);
  }
  if (act === 'shake' || act === 'push') { const k = act === 'shake' ? s3 : Math.sin(t * 8); P.chPitch += 0.07 * k * work * b; P.hz += 0.03 * k * work * b; }
  else { P.chYaw += 0.1 * s2 * work * b; P.hdRoll += 0.08 * s2 * b; }
  P.chPitch -= 0.12 * lift * b;
  P.brow += 0.15 * b; P.wide = 0.6 * c * (1 - smooth(0.6, 1, take)); P.happy = c; P.mouth = Math.max(P.mouth, 0.5 * c);
  P.focus = w;
}

const host = CLIPS[HOST], orig = host.fn;
host.fn = (P, k, t, w) => (pose.arm && P.L.arm === pose.arm ? search(P, w) : orig(P, k, t, w));

export function startPose(h, act, hand) {
  if (!h?.bones?.armL || !h.play) return false;
  Object.assign(pose, { arm: h.bones.armL, on: true, act, hand, work: 0, lift: 0, take: 0, t: 0 });
  h.play(HOST, { loop: true });
  return true;
}
export function stopPose(h) {
  if (!pose.on) return;
  pose.on = false;
  if (h?.playing === HOST) h.stop();
}
