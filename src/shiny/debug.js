import { G, addMon } from '../state.js';
import { DEX, makeMon } from '../data.js';
import { makeCreature, loadCreatures } from '../models.js';
import { SHINY_RATE, forceShiny, shinyForced } from './odds.js';
import { dressShiny } from './world.js';

/**
 * Debug hooks, installed only under ?debug. `?debug&shiny` forces every wild roll to be shiny.
 *   DBG.shiny.force(on)            toggle forced shiny rolls
 *   DBG.shiny.fight(id, lv, o)     start a wild battle against a shiny
 *   DBG.shiny.roam(id, lv, dist)   place a shiny roamer ahead of the player
 *   DBG.shiny.give(id, lv)         add a shiny to the party
 */
export function shinyDebug({ params, rollWild, wildFight, zones }) {
  if (!params.has('debug')) return null;
  if (params.has('shiny')) forceShiny(true);
  const roll = (id, lv) => {
    let m;
    if (id) { if (!DEX[id]) throw new Error('unknown species ' + id); m = makeMon(id, lv || 10); }
    else m = rollWild(G.area?.cave ? zones.cave : G.zone?.enc ? G.zone : Object.values(zones).find((z) => z.enc));
    m.shiny = true; return m;
  };
  return {
    rate: SHINY_RATE,
    get forced() { return shinyForced(); },
    force: (on = true) => forceShiny(on),
    fight(id, lv, o = {}) { const m = roll(id, lv); wildFight(m, o.biome); return m; },
    async roam(id, lv, dist = 12) {
      const m = roll(id, lv); await loadCreatures([m.id]);
      const A = G.area, P = G.player, yaw = G.cam.yaw, x = P.x - Math.sin(yaw) * dist, z = P.z - Math.cos(yaw) * dist;
      const c = makeCreature(m.id, true); c.obj.scale.multiplyScalar(1.25); dressShiny(c, m, 'roam'); A.scene.add(c.obj);
      const w = { m, c, x, z, hx: x, hz: z, yaw, t: 0, settled: true }; c.obj.position.set(x, A.ground(x, z), z); c.obj.rotation.y = yaw;
      G.wilds.push(w); return w;
    },
    give(id = 'pikachu', lv = 10) { const m = roll(id, lv); addMon(m); G.refreshHud?.(); return m; },
  };
}
