import * as THREE from 'three';
import { G } from '../state.js';
import { anim, wait, ease, lerp } from '../core.js';
import { sfx, cry } from '../audio.js';
import { DEX } from '../data.js';
import { hold } from '../lazy.js';
import { makeCreature, makeBall, loadCreatures } from '../models.js';

// The old man's catching demonstration, staged in the overworld beside him.

const PREY = 'weedle';

// Spots on the open road beside the old man, where tall grass won't hide the catch.
const STAGE = [[1.2, -15.6], [1.0, -13.4], [1.4, -16.8], [0.6, -14.6]];

/** An open spot a few steps from the old man and clear of the player. */
function spotFor(A, n, P) {
  const axis = Math.atan2(P.x - n.x, P.z - n.z), at = (x, z) => ({ x, z, a: Math.atan2(x - n.x, z - n.z) });
  const free = (x, z) => A.inside(x, z) && !A.blocked(x, z, 0.6) && !A.blocked((x + n.x) / 2, (z + n.z) / 2, 0.3);
  const cands = STAGE.map(([x, z]) => at(x, z));
  for (const off of [1.5, -1.5, 2, -2, 2.5, -2.5, 1.1, -1.1]) cands.push(at(n.x + Math.sin(axis + off) * 3, n.z + Math.cos(axis + off) * 3));
  return cands.find((c) => free(c.x, c.z) && Math.hypot(c.x - P.x, c.z - P.z) > 1.8) || cands.find((c) => free(c.x, c.z)) || cands[cands.length - 1];
}

export async function playDemo(play, n, follower) {
  const A = G.area, P = G.player, rig = play.rig, fx = play.fx;
  await hold(loadCreatures([PREY]));
  const s = spotFor(A, n, P), gy = A.ground(s.x, s.z), ny = A.ground(n.x, n.z);
  const c = makeCreature(PREY), ball = makeBall('pokeball', 0.14), { top, btn } = ball.userData;
  const base = c.scale * 1.4;
  let last = 0;
  const run = (dur, fn, e) => { last = 0; return anim(dur, (k, t) => { const now = (t ?? k) * dur; c.update(Math.max(0, now - last)); last = now; fn?.(k); }, e); };

  // Keep the conversation state, which hides the HUD, but let the old man face his target.
  const reach = n.r, fol = follower?.c.obj, folShown = fol?.visible;
  n.r = 9; if (fol) fol.visible = false;
  n.yaw = s.a; P.yaw = Math.atan2(s.x - P.x, s.z - P.z);
  const mid = new THREE.Vector3(lerp(n.x, s.x, 0.5), lerp(ny, gy, 0.5) + 0.8, lerp(n.z, s.z, 0.5));
  const tall = rig.cam.aspect < 1, dist = tall ? 7.5 : 5.6, ideal = tall ? 0.7 : 1.4;
  let yaw = s.a + ideal, best = -1e9;
  for (const o of [0, 0.35, -0.35, 0.7]) for (const off of [ideal + o, -ideal - o]) {
    const a = s.a + off, ux = Math.sin(a), uz = Math.cos(a);
    let score = -Math.abs(o) + Math.cos(a) * 0.8; // prefer looking north, with the gate behind
    for (const f of [0.4, 0.7, 1]) if (A.blocked(mid.x + ux * dist * f, mid.z + uz * dist * f, 0.6)) score -= 4;
    // the player should stand beside or behind the action, never in front of it
    const px = P.x - mid.x, pz = P.z - mid.z, depth = px * ux + pz * uz, side = Math.abs(px * uz - pz * ux);
    if (depth > -0.5) score -= Math.max(0, 2.6 - side) * 2;
    if (score > best) { best = score; yaw = a; }
  }
  rig.setShot({ mid, yaw, pitch: tall ? 0.3 : 0.2, dist, fov: 44, dof: 0.15, drift: 0.04 });

  try {
    c.obj.position.set(s.x, gy, s.z); c.obj.rotation.y = s.a + Math.PI; c.obj.scale.setScalar(0.01); A.scene.add(c.obj);
    sfx('rustle'); fx.leaves(s.x, gy, s.z, 0, 0, [0x6fae4a, 0x8cc85a, 0x4f8a3a], 14, 1.2);
    await run(0.35, (k) => c.obj.scale.setScalar(Math.max(0.01, base * k)), ease.back);
    cry(DEX[PREY].no); c.play?.('intro', { dur: 0.8 });
    await run(0.7);

    n.h?.play?.('throw');
    await run(0.35);
    const from = new THREE.Vector3(n.x + Math.sin(s.a) * 0.4, ny + 1.6, n.z + Math.cos(s.a) * 0.4);
    const hitAt = new THREE.Vector3(s.x, gy + 1.0, s.z);
    ball.position.copy(from); A.scene.add(ball); sfx('whoosh');
    await run(0.55, (k) => { ball.position.lerpVectors(from, hitAt, k); ball.position.y += Math.sin(k * Math.PI) * 1.1; ball.rotation.x = k * 12; }, ease.lin);
    ball.rotation.set(0, s.a + Math.PI, 0);

    sfx('pop'); fx.flash(s.x, gy + 0.8, s.z, 0xff6050, 1.6, 0.4); c.flash(0xff5040, 1.5);
    await run(0.4, (k) => { top.rotation.x = -0.9 * Math.sin(k * Math.PI); c.obj.scale.setScalar(Math.max(0.01, base * (1 - k))); c.obj.position.y = gy + k * 0.9; }, ease.in);
    c.obj.visible = false; top.rotation.x = 0;
    await run(0.45, (k) => { ball.position.y = lerp(hitAt.y, gy + 0.13, k) + Math.abs(Math.sin(k * Math.PI * 2)) * 0.25 * (1 - k); }, ease.out);
    sfx('land');
    for (let i = 0; i < 3; i++) {
      await run(0.2); sfx('shake');
      await run(0.4, (k) => { ball.rotation.z = Math.sin(k * Math.PI * 2) * 0.5 * (1 - k * 0.5); }, ease.lin);
    }
    ball.rotation.z = 0; sfx('catch'); btn.emissiveIntensity = 3;
    fx.sparkle(s.x, gy + 0.3, s.z, 0xffe080, 16, 3); fx.ring(s.x, gy, s.z, 0xffe080, 1.4);
    n.h?.play?.('cheer');
    await run(0.9);
    const b0 = ball.position.clone();
    await run(0.35, (k) => { ball.position.lerpVectors(b0, from, k); ball.position.y += Math.sin(k * Math.PI) * 0.6; ball.scale.setScalar(1 - k * 0.7); });
  } finally {
    c.dispose(); ball.removeFromParent(); btn?.dispose();
    n.r = reach; if (fol) fol.visible = folShown;
    if (play.ctx.partner && G.area === A) rig.converse(A, play.ctx.partner, true); else rig.release();
  }
  await wait(0.1);
}
