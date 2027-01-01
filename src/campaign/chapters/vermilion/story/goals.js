import { G, flag } from '../../../../state.js';
import { AT as SHIP } from '../layout/ssanne.js';
import { AT as CITY } from '../layout/vermilion.js';
import { AT as GYM, BARRIER } from '../layout/gym.js';
import { barrierOpen, nextCan, firstFound } from './gym.js';

/** Where the road south leaves Route 6. */
export const ARRIVE = [10, 108];

const goal = (t, area, [x, z], side = '') => ({ t, area, x, z, side });

function side() {
  if (flag('verm_found') && !flag('verm_quest')) return 'Optional: return to Barnaby on the quay';
  if (flag('verm_asked') && !flag('verm_found')) return 'Optional: find Biscuit off Route 11';
  if (flag('cut') && !G.S.bag.hm_flash) return "Optional: earn Flash from Oak's aide, through Diglett's Cave";
  return '';
}

export default {
  cut: () => {
    const here = G.area?.id;
    if (!flag('verm_boarded') && !flag('verm_arrived') && !flag('v_verm_center') && (here === 'k_route5' || here === 'world' || !here || !G.campaign?.AREAS[here]))
      return { ...goal('Travel south to Vermilion City', 'k_route5', ARRIVE), r: 5 };
    if (here !== 'ssanne' && !flag('verm_boarded')) return goal('Board the S.S. Anne in the harbor', 'ssanne', SHIP.rival, side());
    if (!flag('verm_rival')) return goal('Find the captain at the bow of the S.S. Anne', 'ssanne', SHIP.rival, side());
    return goal('Check on the seasick captain', 'ssanne', SHIP.captain, side());
  },
  surge: () => {
    if (!flag('b_verm_tree') && G.area?.id !== 'verm_gym') return goal('Cut down the tree guarding Vermilion Gym', 'k_vermilion', CITY.tree, side());
    if (G.area?.id !== 'verm_gym') return goal('Challenge Lt. Surge at Vermilion Gym', 'verm_gym', GYM.surge, side());
    // the arrow would give the puzzle away, so only the autopilot is told which can
    if (!barrierOpen()) return goal(firstFound() ? 'Find the second switch in a neighboring can' : 'Find the switches hidden in the trash cans', 'verm_gym', G.autoDialog || G.auto ? nextCan() : [0, BARRIER.z]);
    return goal('Defeat Lt. Surge', 'verm_gym', GYM.surge);
  },
};
