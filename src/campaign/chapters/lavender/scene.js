import floorScenes from './floors/scene.js';
import route from './scene/route.js';
import plant from './scene/plant.js';
import tunnel from './scene/tunnel.js';
import town from './scene/town.js';
import fuji from './scene/fuji.js';
import tower from './scene/tower.js';

const both = (k) => (ctx) => { route[k]?.(ctx); plant[k]?.(ctx); };

export default {
  k_route9: { ...route, reserve: both('reserve'), build: both('build'), after: both('after'), buildings: { ...route.buildings, ...plant.buildings } },
  rocktunnel: tunnel,
  k_lavender: town,
  fuji_house: fuji,
  ...tower,
  ...floorScenes,
};
