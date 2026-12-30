import { G } from '../../../state.js';
import sea from './scene/sea.js';
import seafoam from './scene/seafoam.js';
import town from './scene/town.js';
import mansion from './scene/mansion.js';
import lab from './scene/lab.js';
import gym from './scene/gym.js';
import { SEA } from './layout/sea.js';
import { FOAM } from './layout/seafoam.js';
import { TOWN } from './layout/town.js';
import { MANOR } from './layout/mansion.js';
import { LAB } from './layout/lab.js';
import { GYM } from './layout/gym.js';

// Wraps each area's scenery with the plumbing gameplay relies on:
//   D.solids    [[x, z, r] | [x, z, hw, hd, ry?]] colliders for props the story uses
//   D.swimmers  [[x, z]] spots in open water where people tread water
//   scene.model(A, b)  optional custom model for an obstacle
//   scene.events { name: (arg, ctx) => {} } answers api.event(name, arg)

// Every [x, z, yaw?] anchor in a layout table, so scattered scenery keeps clear of people and props.
function anchors(o, out = []) {
  if (Array.isArray(o)) { if (typeof o[0] === 'number') { if (o.length <= 3) out.push(o); } else o.forEach((v) => anchors(v, out)); }
  else if (o && typeof o === 'object') for (const k in o) if (!/^(lane|loop|lava|rooms|pools|rocks|volcano|plaza|dais|pillar|torrent)$/.test(k)) anchors(o[k], out);
  return out;
}

function wrap(scene = {}, table = {}) {
  return {
    ...scene,
    build(ctx) {
      const { A, D } = ctx;
      for (const [x, z, a, b, ry = 0] of D.solids || []) { if (b === undefined) A.circ(x, z, a); else A.rect(x, z, a, b, ry); ctx.take(x, z, Math.max(a, b || 0) + 0.5); }
      for (const [x, z] of anchors(table)) ctx.take(x, z, 2.5);
      scene.build?.(ctx);
    },
    after(ctx) {
      const { A, D } = ctx;
      if (scene.model) for (const b of D.blocks) b.model = scene.model;
      if (D.swimmers) swim(A, D.swimmers);
      scene.after?.(ctx);
      const own = A.onEvent;
      A.onEvent = (name, arg) => { scene.events?.[name]?.(arg, ctx); own?.(name, arg); };
    },
  };
}

// People in open water keep their spot even while the player stands ashore, and float chest deep.
function swim(A, spots) {
  const inside = A.inside;
  A.inside = (x, z) => inside(x, z) || spots.some(([sx, sz]) => Math.abs(x - sx) < 0.2 && Math.abs(z - sz) < 0.2);
  A.updaters.push((dt, t) => {
    if (G.area !== A) return;
    for (const n of G.npcs) {
      if (!n.h || !n.swim) continue;
      const wet = A.onWater(n.x, n.z);
      n.obj.position.y = A.ground(n.x, n.z) + (wet ? -0.85 + Math.sin(t * 2 + n.x) * 0.06 : 0);
    }
  });
}

export default {
  k_sea: wrap(sea, SEA), seafoam: wrap(seafoam, FOAM), k_cinnabar: wrap(town, TOWN),
  mansion1: wrap(mansion.mansion1, MANOR), mansion2: wrap(mansion.mansion2, MANOR),
  cin_lab: wrap(lab, LAB), cin_gym: wrap(gym, GYM),
};
