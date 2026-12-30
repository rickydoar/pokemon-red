import city from './scene/city.js';
import silph from './scene/silph.js';
import gym from './scene/gym.js';
import dojo from './scene/dojo.js';
import { buildings } from './scene/landmarks.js';

export default { ...city, ...silph, ...gym, ...dojo, k_saffron: { ...city.k_saffron, buildings } };
