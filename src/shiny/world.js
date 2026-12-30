import { G } from '../state.js';
import { clock } from '../core.js';
import { toast } from '../ui.js';
import { roamTravel, settleRoamer } from './odds.js';
import { adorn } from './sparkle.js';
import { shinySound } from './sound.js';
import './ui.js';

// Shiny Pokémon in the overworld: roaming odds, glints and the follower's shimmer.

export { settleRoamer };

/** Adds the shimmer that suits a shiny creature. `kind` is 'roam' or 'follow'. */
export function dressShiny(c, m, kind) { if (m?.shiny) adorn(c, kind); return c; }

let quietUntil = 0;
/** Called every overworld frame. */
export function tickShiny(P) {
  const A = G.area; if (!A || G.showcase) return;
  if (!A.indoor || A.cave) roamTravel(A, P.x, P.z);
  if (G.busy || clock.skip) return;
  for (const w of G.wilds) {
    if (!w.m.shiny || w.noticed || Math.hypot(w.x - P.x, w.z - P.z) > 45) continue;
    w.noticed = true; if (clock.t < quietUntil) continue;
    quietUntil = clock.t + 8; shinySound('shinyNear'); toast('Something is sparkling nearby!', 'shnear');
  }
}
