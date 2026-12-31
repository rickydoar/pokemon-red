import route12 from './layout/route12.js';
import cycling from './layout/cycling.js';
import city from './layout/city.js';
import safari from './layout/safari.js';
import warden from './layout/warden.js';
import gym from './layout/gym.js';
import * as sLax from './story/snorlax.js';
import * as sRoute12 from './story/route12.js';
import * as sCycling from './story/cycling.js';
import * as sCity from './story/city.js';
import * as sSafari from './story/safari.js';
import * as sWarden from './story/warden.js';
import * as sGym from './story/gym.js';

// Fuchsia chapter: the two Snorlax roads, Fuchsia City, the Safari Zone and Koga's gym.

const parts = [sLax, sRoute12, sCycling, sCity, sSafari, sWarden, sGym];

export default {
  areas: {
    k_route12: route12, k_cycling: cycling, k_fuchsia: city, k_safari: safari, warden_house: warden, fuch_gym: gym,
    '@fuch_center': { guest: ['Weary Explorer', 'tamer', ['I spent all morning in the Safari Zone and came home with one Exeggcute.', 'Well, six Exeggcute. They insist on being counted separately.']] },
  },
  goals: Object.assign({}, ...parts.map((p) => p.goals || {})),
  story(api) { for (const p of parts) p.story(api); },
};
