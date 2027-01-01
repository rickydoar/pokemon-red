import * as THREE from 'three';
import { G } from '../../state.js';
import { sfx } from '../../audio.js';
import { held } from '../route.js';
import { quiet } from '../build/traversal/fx.js';
import { VICTORY } from '../chapters/league/layout/victory.js';
import { canPush, lifter } from './lifter.js';

// The one-press Strength boulders that came before the boards. A Pokémon pushes these too.

const _v = new THREE.Vector3();
const unit = (x, z) => { const l = Math.hypot(x, z) || 1; return [x / l, z / l]; };
const COMPASS = { north: [0, -1], east: [1, 0], south: [0, 1], west: [-1, 0] };
const TRIALS = new Map(VICTORY.puzzles.flatMap((p) => p.boulders).map((b) => [b.id, b]));

/** A scene object resting at (x, z), for boulders a chapter draws itself. */
function findAt(A, x, z) {
  let hit = null;
  A.scene.traverse((o) => { if (!hit && o.isGroup && o.children.length && Math.abs(o.position.x - x) < 0.01 && Math.abs(o.position.z - z) < 0.01) hit = o; });
  return hit;
}
const trackOf = (o) => () => (o ? (o.getWorldPosition(_v), [_v.x, _v.z]) : null);

/** Pushes block `b` with the helper, playing the block's own animation. */
function pushBlock(K, b) {
  const A = G.area, v = A.blockViews?.get(b);
  const run = () => v?.clear();
  if (!v || quiet()) return K.pusher.once({ run });
  const [dx, dz] = b.push || unit(b.x - K.P.x, b.z - K.P.z);
  const dir = unit(dx, dz), len = Math.hypot(dx, dz);
  // the shared model rolls a child group; a chapter may hide the model and move its own
  const own = v.obj.parent ? (v.s && v.obj.children[1]) || v.obj : findAt(A, b.x, b.z);
  const r = b.girth || (v.obj.parent ? (v.s ? v.s * 1.3 : (b.scale || 1) * 1.35) : 1.75);
  return K.pusher.once({ at: [b.x, b.z], dir, r, track: trackOf(own), run, reach: Math.max(len, 4), stand: b.stand, shot: b.shot });
}

/** Stands in for the campaign's useBlock on Strength boulders. Returns false to leave it alone. */
export async function useBoulder(K, b) {
  if (b.kind !== 'strength') return false;
  const { api } = K, A = G.area, v = A.blockViews?.get(b);
  if (b.use) {
    // a chapter's own script, which checks canPush itself: lend it a view that brings the helper
    if (!v) { const was = !!G.S.flags[b.key]; await K.useBlock(b); if (!was && G.S.flags[b.key]) K.use('strength'); return true; }
    if (v.hmPush) return false;
    const clear = v.clear;
    v.hmPush = true;
    v.clear = () => { v.clear = clear; return pushBlock(K, b); };
    try { return await K.useBlock(b), true; } finally { v.clear = clear; v.hmPush = false; }
  }
  K.P.yaw = Math.atan2(b.x - K.P.x, b.z - K.P.z);
  if (!(await canPush(api, { look: held('hm_strength') ? '' : b.text }))) return true;
  if (!held(b.needs)) { await api.say('', b.text || 'The way is blocked.'); return true; }
  if (!G.autoDialog && !(await api.ask('', 'Use Strength to move the boulder?'))) return true;
  sfx('push');
  await pushBlock(K, b);
  api.mark(b.key);
  await b.then?.(api, b);
  return true;
}

/** Victory Road's trial boulders move on scene events. */
export function pushTrial(K, name, arg) {
  const A = G.area, b = TRIALS.get(arg?.id);
  if (!lifter()) return undefined;
  if (!b || !A?.onEvent) return A?.onEvent?.(name, arg);
  const run = () => A.onEvent(name, arg);
  if (quiet()) return K.pusher.once({ run });
  const dir = name === 'nudge' ? COMPASS[arg.dir] || [0, -1] : unit(b.to[0] - b.at[0], b.to[1] - b.at[1]);
  return K.pusher.once({ at: b.at, dir, r: 1.2, track: trackOf(findAt(A, ...b.at)), run });
}

export const hasBoulders = (D) => !!D && (D.id === 'victoryroad' || D.blocks.some((b) => b.kind === 'strength'));
