import * as THREE from 'three';
import { G } from '../state.js';
import { clock, lerp } from '../core.js';
import { addSfx } from '../audio.js';
import { say, toast, uiOpen } from '../ui.js';
import { stage, claimReward, rearm } from './story.js';
import { AREA, FLAGS, lurking, owed, nearSpot, keepInfinite } from './rules.js';
import { pickItem, screenGlitch, watchMenus } from './ui.js';
import { playDemo } from './demo.js';

// Connects the MissingNo. story to the running game.

addSfx('mno_glitch', ({ tone, hiss, now }) => {
  for (let i = 0; i < 9; i++) tone(120 + ((i * 733) % 1400), 0.04, { type: 'square', vol: 0.05, at: now + i * 0.035, lp: 4000 });
  hiss(0.3, { f: 3000, to: 400, q: 3, vol: 0.18 });
});
addSfx('mno_cry', ({ tone, hiss, now }) => {
  [880, 220, 1320, 330, 990, 165, 660].forEach((f, i) => tone(f, 0.09, { type: i % 2 ? 'sawtooth' : 'square', to: f * (i % 2 ? 0.5 : 1.5), vol: 0.08, at: now + i * 0.08, lp: 3000 }));
  hiss(0.6, { f: 1200, to: 5000, q: 4, vol: 0.15 });
});
addSfx('mno_overflow', ({ tone, hz, now }) => {
  for (let i = 0; i < 16; i++) tone(hz(60 + i * 2), 0.08, { type: 'square', vol: 0.06, at: now + i * 0.045, lp: 5000 });
  [84, 88, 91].forEach((n) => tone(hz(n), 0.7, { type: 'triangle', vol: 0.1, at: now + 0.75 }));
});

let run = null, offered = null; // the save that was already offered its pending reward on arrival

export function initMissingno({ play, script }) {
  watchMenus();
  stage.pick = (ids) => { offered = G.S; return pickItem(ids); };
  stage.glitch = screenGlitch;
  let fol = null; const follow = play.follow;
  play.follow = (f, dt) => { fol = f; return follow(f, dt); };
  stage.demo = (n) => playDemo(play, n, fol?.c.obj.parent ? fol : null);
  run = script;
  stage.frame = (n) => {
    if (!n) { play.disengage(); return; }
    if (clock.skip || G.noRender || !n.obj) return;
    const P = G.player, A = G.area, y = A.field?.waterY ?? -0.9, axis = Math.atan2(n.x - P.x, n.z - P.z), sep = Math.hypot(n.x - P.x, n.z - P.z);
    P.yaw = axis;
    play.ctx.partner = n; n.low = 1; // hides the HUD as in a conversation
    document.getElementById('banner')?.replaceChildren();
    const mid = new THREE.Vector3(lerp(P.x, n.x, 0.6), y + 1.5, lerp(P.z, n.z, 0.6));
    const tall = play.rig.cam.aspect < 1;
    if (tall) mid.set(lerp(P.x, n.x, 0.75), y + 1.0, lerp(P.z, n.z, 0.75));
    play.rig.setShot({ n, mid, yaw: axis + Math.PI + (tall ? 0.4 : 0.85), pitch: 0.14, dist: (tall ? 11 : 8) + sep * 0.6, fov: 46, dof: 0.15, drift: 0.05 });
  };
}

/** Runs whenever the player arrives in an area. */
export function enterMissingno(A) {
  rearm();
  if (!G.S || G.showcase) return;
  keepInfinite();
  const S = G.S;
  if (owed() && offered !== S) {
    offered = S;
    // wait for the arrival to finish, then offer the reward that was left unclaimed
    const t0 = clock.t;
    const tick = () => {
      const stop = () => { const i = A.updaters.indexOf(tick); if (i >= 0) A.updaters.splice(i, 1); };
      if (G.S !== S || G.area !== A || !owed()) { if (G.area !== A && G.S === S) offered = null; return stop(); }
      if (clock.t - t0 < 1 || G.busy || uiOpen() || G.mode !== 'play') return;
      stop();
      run?.(async () => { await say('', 'The stray blocks in your bag are still buzzing.'); await claimReward(); });
    };
    A.updaters.push(tick);
  } else if (A.id === AREA && lurking() && S.flags[FLAGS.spotted]) toast('The water off the east pier is still flickering…');
}

/** No ordinary encounters around the disturbance. */
export const quietWater = (A, P) => A.id === AREA && (lurking() || owed()) && nearSpot(P.x, P.z, 32);
