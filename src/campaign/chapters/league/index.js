import { floorAreas, floorStory } from './floors/index.js';
import { G } from '../../../state.js';
import gym, { GYM } from './layout/gym.js';
import route23, { ROUTE23 } from './layout/route23.js';
import victory, { VICTORY } from './layout/victory.js';
import indigo from './layout/indigo.js';
import elite, { ELITE, ORDER } from './layout/elite.js';
import cerulean, { CERULEAN } from './layout/cerulean.js';
import { has, goal } from './shared.js';
import * as gymStory from './story/gym.js';
import * as routeStory from './story/route23.js';
import * as victoryStory from './story/victory.js';
import * as indigoStory from './story/indigo.js';
import * as eliteStory from './story/elite.js';
import * as ceruleanStory from './story/cerulean.js';
import { questSide } from './story/quest.js';
import { legendGone } from '../../legends/state.js';

// The last chapter: the eighth badge, the road to the League, the Elite Four and the post-game.

const here = () => G.area?.id;

function gymGoal() {
  const a = GYM.arrows.find((q) => q.opens && !q.bonus && !has(q.opens));
  if (a && !has('giovanni')) return goal(here() === 'vir_gym' ? 'Find the arrow tile that opens the gate' : 'Challenge the Viridian Gym', 'vir_gym', a.at, { r: 0.6 });
  return goal('Defeat Giovanni', 'vir_gym', GYM.spots.giovanni);
}

function leagueGoal() {
  const id = here();
  if (!has('lg_rival23') && !has('lg_check1')) return goal('Pass through the League gate', 'k_route23', ROUTE23.spots.rival, { side: 'The gate lies west of Viridian City' });
  const c = ROUTE23.checks.find((q) => !has(q.flag));
  if (c) return goal(`Clear the badge checkpoints (${c.i}/4)`, 'k_route23', c.at);
  if (id !== 'k_indigo' && id !== 'ind_center' && !id?.startsWith('e4_')) {
    for (const p of VICTORY.puzzles) {
      if (has(p.flag)) continue;
      const b = p.boulders.find((q) => !has(q.id));
      if (b) return goal(id === 'victoryroad' ? 'Push the boulder onto the switch' : 'Cross Victory Road', 'victoryroad', b.at);
    }
  }
  if (id === 'victoryroad' || id === 'victoryroad_2f') return goal(`Climb to ${id === 'victoryroad' ? '2F' : '3F'} of Victory Road`, 'e4_lorelei', ELITE.lorelei.boss, { side: '' });
  if (id === 'victoryroad_3f') return goal('Cross 3F to Indigo Plateau', 'e4_lorelei', ELITE.lorelei.boss, { side: '' });
  return goal(id?.startsWith('e4_') ? 'Defeat Lorelei' : 'Challenge the Elite Four', 'e4_lorelei', ELITE.lorelei.boss, { side: id === 'k_indigo' ? 'Rest at the Center and stock up first' : '' });
}

const withSide = (f) => () => { const g = f(); return g.side ? g : { ...g, side: questSide() }; };
const goals = { giovanni: gymGoal, lorelei: withSide(leagueGoal) };
for (const k of ORDER.slice(1)) goals[k] = () => goal(k === 'champion' ? 'Face the Champion' : `Defeat ${k[0].toUpperCase() + k.slice(1)}`, ELITE[k].area, ELITE[k].boss);
goals.after = () => (legendGone('mewtwo')
  ? { t: 'Champion of Kanto! Fill the Pokédex', free: true, area: 'world', x: 0, z: 150, side: questSide() || 'The Elite Four welcome rematches' }
  : goal('Investigate Cerulean Cave', 'ceruleancave', CERULEAN.spots.mewtwo, { side: questSide() || 'Northwest of Cerulean City' }));

export default {
  areas: {
    ...floorAreas,
    vir_gym: gym, k_route23: route23, victoryroad: victory, k_indigo: indigo, ...elite, ceruleancave: cerulean,
    '@ind_center': { guest: ['Challenger', 'cooltrainer', 'I made it as far as Agatha. My Rhydon is still hiding behind the sofa.'] },
  },
  goals,
  story(api) {
    for (const m of [gymStory, routeStory, victoryStory, indigoStory, eliteStory, ceruleanStory]) m.install(api);
    floorStory(api);
  },
};
