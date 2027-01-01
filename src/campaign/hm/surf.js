import { G } from '../../state.js';
import { buildCurrents } from './view/surf.js';
import { has, dist, owns } from './common.js';
import { obtain } from './story.js';
import { nearest, current, assist } from './courses.js';
import { createWaters } from './waters-view.js';

// Runtime of the water in one area: a crossing worth remembering, gentle currents, and the
// islets and activities of waters.js.

export { nearest, current };
export { dressWaters } from './waters-view.js';

/** Moves a rider along with any current they steer with. */
const one = [null];
function drift(A, pl, lanes, v, mx, mz, dt) {
  if (!lanes.length || !(mx || mz)) return;
  for (const l of lanes) {
    one[0] = l; current(one, pl.x, pl.z, v);
    if (!v.x && !v.z) continue;
    assist(v, mx, mz, l.both);
    if (!v.x && !v.z) continue;
    const dx = v.x * dt, dz = v.z * dt;
    // stop short of the shore, so a current never carries anyone aground
    if (A.onWater(pl.x + dx, pl.z + dz) && A.onWater(pl.x + v.x * 1.5, pl.z + v.z * 1.5)) A.move(pl, dx, dz, 0.5);
    return;
  }
}

export function createFlow(A, f, K) {
  const pl = K.P, v = { x: 0, z: 0 };
  const W = f.waters ? createWaters(A, f.waters, K) : null;
  const lanes = [...f.lanes, ...(f.waters?.streams || [])], live = lanes.filter((l) => l.speed > 0);
  const y = f.y ?? A.field?.waterY ?? -0.9;
  const V = G.noRender || !lanes.length ? null : buildCurrents(A, { id: f.id, lanes, y, indoor: !!A.indoor });
  const S = { f, V, W, from: -1, told: false, cool: 0 };
  const ends = [f.way[0], f.way[f.way.length - 1]];
  S.enter = () => { S.from = -1; S.told = false; W?.enter(); };
  // wild Pokémon keep off a required crossing in a cave
  S.inside = (x, z) => (!!f.indoor && f.inside(x, z)) || !!W?.busy();

  const clear = () => { if (!has(f.flag)) K.api.mark(f.flag); };
  const progress = () => { const n = nearest(f.way, pl.x, pl.z); return n.len ? n.s / n.len : 0; };

  S.move = (mx, mz, dt) => {
    S.cool -= dt;
    const riding = G.campaign.surfing;
    W?.move(mx, mz, dt);
    if (riding) drift(A, pl, live, v, mx, mz, dt);
    if (f.carrier) return false;

    if (f.eddy) {
      if (!has(f.flag) && Math.hypot(pl.x - f.eddy.c[0], pl.z - f.eddy.c[1]) < f.eddy.r0 - 1) clear();
      return false;
    }
    const inn = f.inside(pl.x, pl.z);
    if (S.from >= 0 && (!inn || !riding)) {
      const k = progress();
      if (S.from === 0 ? k > 0.7 : k < 0.3) clear();
      S.from = -1;
    }
    if (!inn) return false;
    if (!riding) {
      // a lost HM is replaced at the shore of a required crossing
      if (f.main && (mx || mz) && S.cool <= 0 && !owns('surf') && A.onWater(pl.x + mx * 1.5, pl.z + mz * 1.5)) { S.cool = 3; K.script(() => obtain(K.api, 'surf', { need: true, look: 'Deep water stretches ahead.' })); return true; }
      return false;
    }
    if (S.from < 0) {
      S.from = dist(pl, ends[0]) < dist(pl, ends[1]) ? 0 : 1;
      if (!S.told && f.text && !G.autoDialog && !has(f.flag)) { S.told = true; K.api.toast(f.text); }
    }
    if (S.from === 0 && progress() > 0.8) clear();
    return false;
  };
  return S;
}
