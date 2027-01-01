import { G } from '../../../state.js';
import { F, has, goal } from './layout/common.js';
import * as mansion from './layout/mansion.js';
import * as gym from './layout/gym.js';
import * as corner from './layout/gamecorner.js';
import * as h1 from './layout/hideout1.js';
import * as h2 from './layout/hideout2.js';
import { LEVELS, steerFloor } from './floors/hideout/layout.js';

export const blooms = () => [0, 1, 2].filter((i) => has(F.bloom + i)).length;
function side() {
  if (has(F.quest) && !has(F.questDone)) return blooms() < 3 ? `Optional: gather rare blooms (${blooms()}/3)` : 'Optional: return to the perfumer';
  if (has('tea') && !has(F.eevee)) return 'Optional: something stirs in the mansion\'s back room';
  return '';
}
const withSide = (g) => ({ side: side(), ...g });

/** Guides a goal through whichever spinner maze the player stands in. */
function steer(g) {
  const id = G.area?.id;
  if (id === 'hideout1') return h1.MAZE.steer(g, g.area !== 'hideout1' && g.area?.startsWith('hideout') ? 'end' : 'start', h1.regionOf);
  if (id === 'hideout2') return h2.MAZE.steer(g, 'start', h2.regionOf);
  if (LEVELS[id]) return steerFloor(id, g);
  return g;
}

function scopeGoal() {
  if (!has(F.poster)) {
    if (!has('t_cel_guard')) return goal('gamecorner', corner.AT.grunt, 'Investigate the Game Corner');
    return goal('gamecorner', corner.AT.poster, 'Check the poster in the Game Corner');
  }
  if (!has('liftkey')) return has('t_cel_h4') ? goal('hideout1', h1.AT.key, 'Pick up the Lift Key') : goal('hideout1', h1.AT.g4, 'Find the Lift Key in the Rocket Hideout');
  if (has(F.boss)) return goal('hideout2', h2.AT.scope, 'Pick up the Silph Scope');
  if (!has(F.door)) {
    if (G.area?.id !== 'hideout2') return goal('hideout2', h2.AT.boss, LEVELS[G.area?.id] ? 'Head deeper into the hideout, down to B4F' : 'Take the lift deeper into the hideout');
    return goal('hideout2', has('t_cel_h8') ? h2.AT.g4 : h2.AT.g3, 'Defeat the guards at the boss\'s door');
  }
  return goal('hideout2', h2.AT.boss, 'Confront the Rocket Boss');
}

export const GOALS = {
  tea: () => steer(withSide(goal('cel_mansion', mansion.AT.granny, 'Ask for a drink at Celadon Mansion'))),
  erika: () => steer(withSide(has(F.cut) || !G.S ? goal('cel_gym', gym.AT.erika, 'Defeat Erika') : goal('cel_gym', gym.AT.cut, 'Find a way through the Celadon Gym maze'))),
  scope: () => steer(withSide(scopeGoal())),
};
