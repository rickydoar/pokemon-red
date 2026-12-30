import * as THREE from 'three';
import { G, flag, setFlag } from '../../state.js';
import { wait } from '../../core.js';
import { sfx } from '../../audio.js';
import { banner } from '../../ui.js';
import { ZONE } from '../../map.js';
import { TRAIL_GRASS, PLACES, trailAt, trailGrass } from '../../explore/trails.js';
import { spotOf } from '../../explore/spots.js';

// Runtime side of exploration: hiding spots, discovery of named places, trail encounters.

const encOf = (g) => { const zn = ZONE[g.t.zone], enc = g.t.enc || zn.enc || ZONE[zn.entry]?.enc; return enc ? { id: zn.id, enc } : null; };
/** Encounter tables of trail grass, as [{ id, enc, grass }]. */
export const TRAIL_ENC = TRAIL_GRASS.map((g) => ({ ...encOf(g), grass: [[g.x, g.z, g.r]] })).filter((q) => q.enc);
export function trailEnc(x, z) { const g = trailGrass(x, z, 1.4); return g ? encOf(g) : null; }

export function createExplore({ play, P }) {
  let inside = null;
  const live = (d) => G.npcs.find((n) => n.d === d);
  const api = {
    /** Builds the entity for a hiding spot. */
    make(n, A) {
      const s = spotOf(n.find.hide);
      n.obj = new THREE.Mesh(new THREE.IcosahedronGeometry(0.7, 1), new THREE.MeshStandardMaterial({ color: 0x4f8a3a }));
      n.obj.position.set(n.x, A.ground(n.x, n.z) + 0.5, n.z);
      n.solid = s.solid; n.off = flag(n.id);
    },
    update(n, dt, d) {},
    drop(n) { n.obj?.removeFromParent(); },
    async search(d) { const n = live(d); if (!n) return; sfx('rustle'); play.fx.leaves(n.x, G.area.ground(n.x, n.z), n.z, 0, 0, [0x8ccc48, 0xb4dc5a], 12, 1.2); await wait(0.3); },
    async reveal(d) { const n = live(d); if (!n) return; n.off = true; play.fx.sparkle(n.x, G.area.ground(n.x, n.z) + 1, n.z, 0xffd060, 12, 3); await wait(0.3); },
    tick(dt) {
      const A = G.area; if (G.showcase || G.busy || (A.id !== 'world' && !A.cave)) return;
      let here = null;
      if (A.id === 'world') { const h = trailAt(P.x, P.z); if (h.t?.name && h.d < 0) here = h.t; }
      else here = PLACES.find((p) => p.area === A.id && p.at && Math.hypot(p.at[0] - P.x, p.at[1] - P.z) < p.r) || null;
      if (here === inside) return;
      inside = here; const hud = document.querySelector('.zone');
      if (!here) { hud.textContent = G.zone?.name || ''; return; }
      const k = 'xd_' + here.id, first = !flag(k); setFlag(k);
      if (first && here.kind === 'hidden') sfx('level');
      banner(here.name, here.sub || '');
      hud.textContent = here.name;
    },
  };
  return api;
}
