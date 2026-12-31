import { G } from '../../state.js';
import { DEX, nameOf } from '../../data.js';
import { cry } from '../../audio.js';
import { buildGap, flyAcross } from './view/fly.js';
import { chasmView, spireView } from './props.js';
import { ensure } from './story.js';
import { dist, has } from './common.js';

// Runtime of one gap crossed with Fly.

// Fliers big enough to carry a trainer, best first.
const CARRIERS = ['pidgeot', 'charizard', 'aerodactyl', 'dragonite', 'fearow', 'articuno', 'zapdos', 'moltres', 'pidgeotto', 'golbat'];
export const LENT = 'pidgeot';

export function carrier() {
  const team = G.S.party.filter((m) => m.hp > 0);
  for (const id of CARRIERS) { const m = team.find((q) => q.id === id); if (m) return m; }
  return null;
}

export function createGap(A, g, K) {
  const pl = K.P, S = { g, cool: 0 };
  if (!G.noRender) {
    if (g.carve) chasmView(A, g);
    if (g.spire !== undefined) spireView(A, g);
    S.V = buildGap(A, g);
  }
  /** The corridor over the gap that routes may use. */
  S.over = (x, z) => { const [u, v] = g.local(x, z); return Math.abs(u) < g.len / 2 && Math.abs(v) < 1.6; };

  S.fly = async (side) => {
    const from = g[side], to = g[side === 'a' ? 'b' : 'a'];
    if (!(await ensure(K.api, 'fly', { need: !!g.main || side === 'b', look: g.text }))) { S.cool = 4; return; }
    const m = carrier(), id = m ? m.id : LENT, name = m ? nameOf(m) : DEX[id].name;
    if (!K.api.auto && !G.steer) {
      const q = m ? `${has(g.flag) ? '' : (g.text || 'A wide gap yawns ahead.') + ' '}Have ${name} fly you across?` : `${has(g.flag) ? '' : (g.text || 'A wide gap yawns ahead.') + ' '}Call one of Skye's Pidgeot to fly you across?`;
      if (!(await K.api.ask('', q))) { S.cool = 4; return; }
    }
    cry(DEX[id].no);
    if (!G.autoDialog) K.api.toast(`${name} used Fly!`);
    K.flying = true;
    try {
      await flyAcross({ A, P: pl, C: K.C, play: K.play, from: { x: pl.x, z: pl.z }, to: { x: to[0], z: to[1] }, species: id, shiny: !!m?.shiny, height: g.height, follower: () => K.fol });
    } finally { K.flying = false; if (K.fol) K.fol.c.obj.visible = true; }
    G.campaign.place(to[0], to[1], Math.atan2(to[0] - from[0], to[1] - from[1]));
    S.cool = 2;
    if (!has(g.flag)) K.api.mark(g.flag);
  };

  S.enter = () => {
    S.cool = 1;
    // a save left inside the gap lands on the nearer rim
    const [u, v] = g.local(pl.x, pl.z);
    if (Math.abs(u) < g.half + 0.5 && Math.abs(v) < (g.cut || 6) && !A.land(pl.x, pl.z)) { const e = u < 0 ? g.a : g.b; pl.x = e[0]; pl.z = e[1]; }
  };

  S.move = (mx, mz, dt) => {
    S.cool -= dt;
    if (!mx && !mz) return false;
    for (const side of ['a', 'b']) {
      const at = g[side], s = side === 'a' ? 1 : -1, d = dist(pl, at);
      if (G.steer || G.autoDialog) {
        if (d < 3 && (mx * g.ux + mz * g.uz) * s > 0.2) { K.script(() => S.fly(side)); return true; }
        continue;
      }
      // leaning out over the edge offers the flight
      const [u, v] = g.local(pl.x, pl.z);
      if (S.cool <= 0 && d < 7 && Math.abs(v) < 6 && -u * s < g.half + 1.2 && -u * s > 0 && (mx * g.ux + mz * g.uz) * s > 0.6 && !A.land(pl.x + mx, pl.z + mz)) {
        S.cool = 3; K.script(() => S.fly(side)); return true;
      }
    }
    return false;
  };
  return S;
}
