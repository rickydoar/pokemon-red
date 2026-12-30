import { G } from '../state.js';
import { clock } from '../core.js';
import { toast } from '../ui.js';
import { makeCreature } from '../models.js';
import { roamTravel, settleRoamer } from './odds.js';
import { adorn } from './sparkle.js';
import { shinySound } from './sound.js';
import './ui.js';

// Shiny Pokémon in the overworld: roaming odds, glints and the follower's shimmer.

/** Adds the shimmer that suits a shiny creature. `kind` is 'roam' or 'follow'. */
export function dressShiny(c, m, kind) { if (m?.shiny) adorn(c, kind); return c; }

/** Replaces a creature already standing in the world with its other form. */
function swap(e, id, shiny) {
  const old = e.c.obj, c = makeCreature(id, shiny);
  c.obj.position.copy(old.position); c.obj.quaternion.copy(old.quaternion); c.obj.scale.copy(old.scale); c.obj.visible = old.visible;
  old.parent?.add(c.obj); e.c.dispose(); old.removeFromParent();
  e.c = c; if (e.obj === old) e.obj = c.obj;
}

let quietUntil = 0;
/** Called every overworld frame, after roamers spawn and before the frame is drawn. */
export function tickShiny(P, fol) {
  const A = G.area; if (!A || G.showcase) return;
  if (!A.indoor || A.cave || G.wilds.length) roamTravel(A, P.x, P.z);
  if (fol?.m.shiny && !fol.dressed) { fol.dressed = true; dressShiny(fol.c, fol.m, 'follow'); }
  for (const n of G.npcs) {
    if (!n.shiny || n.dressed || n.prop !== 'mon' || !n.c) continue;
    n.dressed = true; swap(n, n.mon, true); dressShiny(n.c, n, 'roam');
    if (n.clip) n.c.play?.(n.clip, { loop: true });
  }
  for (const w of G.wilds) {
    if (!w.settled) {
      w.settled = true;
      const was = w.m.shiny;
      // Roamers that another system already budgets and marks keep their roll.
      if (!w.rare && settleRoamer(w.m).shiny !== was) swap(w, w.m.id, w.m.shiny);
      dressShiny(w.c, w.m, w.rare ? 'follow' : 'roam');
    }
    if (!w.m.shiny || w.rare || w.noticed || G.busy || clock.skip || Math.hypot(w.x - P.x, w.z - P.z) > 45) continue;
    w.noticed = true; if (clock.t < quietUntil) continue;
    quietUntil = clock.t + 8; shinySound('shinyNear'); toast('Something is sparkling nearby!', 'shnear');
  }
}
