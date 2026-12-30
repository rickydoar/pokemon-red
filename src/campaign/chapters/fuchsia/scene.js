import { wrap } from './scene/shared.js';
import route12 from './scene/route12.js';
import cycling from './scene/cycling.js';
import city from './scene/city.js';
import safari from './scene/safari.js';
import warden from './scene/warden.js';
import gym from './scene/gym.js';

const ALL = { k_route12: route12, k_cycling: cycling, k_fuchsia: city, k_safari: safari, warden_house: warden, fuch_gym: gym };
export default Object.fromEntries(Object.entries(ALL).map(([id, s]) => [id, wrap(id, s)]));
