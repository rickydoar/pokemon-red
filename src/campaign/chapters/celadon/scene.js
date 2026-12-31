import floorScenes from './floors/scene.js';
import { wrap } from './scene/common.js';
import city from './scene/city.js';
import buildings from './scene/buildings.js';
import mansion from './scene/mansion.js';
import store from './scene/store.js';
import gym from './scene/gym.js';
import gamecorner from './scene/gamecorner.js';
import hideout1 from './scene/hideout1.js';
import hideout2 from './scene/hideout2.js';

export default {
  k_celadon: wrap({ ...city, buildings }),
  cel_mansion: wrap(mansion), cel_mart: wrap(store), cel_gym: wrap(gym), gamecorner: wrap(gamecorner),
  hideout1: wrap(hideout1), hideout2: wrap(hideout2),
  ...Object.fromEntries(Object.entries(floorScenes).map(([id, s]) => [id, wrap(s)])),
};
