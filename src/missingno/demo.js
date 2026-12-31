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
const STAGE = [[1.0, -13.2], [1.2, -15.0], [0.8, -11.2], [0.2, -14.0]];

/** Picks where the Weedle appears and where to watch from, so that nobody hides anybody. */
function staging(A, n, P, tall) {
  const axis = Math.atan2(P.x - n.x, P.z - n.z), dist = tall ? 7.5 : 5.8, ideal = tall ? 0.7 : 1.4;
  const free = (x, z) => A.inside(x, z) && !A.blocked(x, z, 0.6) && !A.blocked((x + n.x) / 2, (z + n.z) / 2, 0.3);
  const cands = STAGE.map(([x, z]) => ({ x, z, bonus: 1.5 }));
  for (const off of [1.5, -1.5, 2, -2, 2.5, -2.5]) cands.push({ x: n.x + Math.sin(axis + off) * 3, z: n.z + Math.cos(axis + off) * 3, bonus: 0 });
  let best = null;
  for (const c of cands) {
    if (!free(c.x, c.z) || Math.hypot(c.x - P.x, c.z - P.z) < 1.6) continue;
    const a = Math.atan2(c.x - n.x, c.z - n.z), mx = (n.x + c.x) / 2, mz = (n.z + c.z) / 2;
    for (const o of [0, 0.35, -0.35, 0.7]) for (const sg of [1, -1]) {
      const yaw = a + sg * (ideal + o), ux = Math.sin(yaw), uz = Math.cos(yaw), cx = mx + ux * dist, cz = mz + uz * dist;
      let score = c.bonus - Math.abs(o) + Math.cos(yaw) * 0.8; // prefer looking north, away from the gate pillars
      for (const f of [0.4, 0.7, 1]) if (A.blocked(mx + ux * dist * f, mz + uz * dist * f, 0.6)) score -= 4;
      for (const q of [n, c]) {
        const vx = q.x - cx, vz = q.z - cz, l = Math.hypot(vx, vz), px = P.x - cx, pz = P.z - cz, along = (px * vx + pz * vz) / l;
        if (along < l + 0.3) score -= Math.max(0, 1.5 - Math.abs(px * vz - pz * vx) / l) * 5;
      }
      if (!best || score > best.score) best = { score, x: c.x, z: c.z, a, yaw, dist };
    }
  }
  return best || { x: n.x + Math.sin(axis + 1.5) * 2.5, z: n.z + Math.cos(axis + 1.5) * 2.5, a: axis + 1.5, yaw: axis, dist };
}

export async function playDemo(play, n, follower) {
  const A = G.area, P = G.player, rig = play.rig, fx = play.fx;
  await hold(loadCreatures([PREY]));
  const tall = rig.cam.aspect < 1, s = staging(A, n, P, tall), gy = A.ground(s.x, s.z), ny = A.ground(n.x, n.z);
  const c = makeCreature(PREY), ball = makeBall('pokeball', 0.14), { top, btn } = ball.userData;
  const base = c.scale * 1.4;
  let last = 0;
  const run = (dur, fn, e) => { last = 0; return anim(dur, (k, t) => { const now = (t ?? k) * dur; c.update(Math.max(0, now - last)); last = now; fn?.(k); }, e); };

  // Keep the conversation state, which hides the HUD, but let the old man face his target.
  const reach = n.r, fol = follower?.c.obj, folShown = fol?.visible;
  n.r = 9; if (fol) fol.visible = false;
  n.yaw = s.a; P.yaw = Math.atan2(s.x - P.x, s.z - P.z);
  const mid = new THREE.Vector3(lerp(n.x, s.x, 0.5), lerp(ny, gy, 0.5) + 0.8, lerp(n.z, s.z, 0.5));
  rig.setShot({ mid, yaw: s.yaw, pitch: tall ? 0.3 : 0.2, dist: s.dist, fov: 44, dof: 0.15, drift: 0.04 });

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
