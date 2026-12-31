import { G } from '../../../../state.js';
import { AREA_INFO } from '../../../world.js';
import { ROUTE } from '../layout/route.js';
import { TOWN } from '../layout/town.js';
import { F } from '../layout/flags.js';
import { has, goal } from './common.js';
import { routeStory } from './route.js';
import { tunnelStory } from './tunnel.js';
import { townStory, townSide } from './town.js';
import { towerStory, ghostGoal, fluteGoal } from './tower.js';
import { fujiStory } from './fuji.js';

// Areas from which the way to Lavender does not pass the Route 10 mouth of Rock Tunnel.
const BEYOND = new Set(['fuchsia', 'saffron', 'cinnabar']);
const beyond = (id) => id === 'rocktunnel' || (AREA_INFO[id]?.chapter === 'lavender' && id !== 'k_route9' && id !== 'rt_center' && id !== 'powerplant') || BEYOND.has(AREA_INFO[id]?.chapter);

const withSide = (fn) => () => { const g = fn(), side = townSide(); return side ? { ...g, side } : g; };

export const goals = {
  lavender: withSide(() => (!has(F.mouth) && !beyond(G.area?.id)
    ? goal('k_route9', ROUTE.spots.goal, 'Follow Route 9 to Rock Tunnel', { r: 10 })
    : goal('k_lavender', TOWN.spots.goal, G.area?.id === 'rocktunnel' ? 'Find the steps down to Rock Tunnel B1F' : G.area?.id === 'rocktunnel_b1' ? 'Cross B1F to the exit for Lavender Town' : 'Cross Rock Tunnel to Lavender Town', { r: 8 }))),
  ghost: withSide(ghostGoal),
  flute: withSide(fluteGoal),
};

export function story(api) {
  routeStory(api); tunnelStory(api); townStory(api); towerStory(api); fujiStory(api);
}
