import { floorAreas, floorStory } from './floors/index.js';
import city from './layout/city.js';
import silph from './layout/silph.js';
import gym from './layout/gym.js';
import dojo from './layout/dojo.js';
import cityStory from './story/city.js';
import silphStory, { silphGoal } from './story/silph.js';
import gymStory, { gymGoal } from './story/gym.js';
import dojoStory from './story/dojo.js';

// Saffron City: Silph Co., the Fighting Dojo and Sabrina's Gym.

export default {
  areas: {
    ...floorAreas,
    k_saffron: city, ...silph, saff_gym: gym, dojo,
    '@saff_center': { guest: ['Commuter', 'gentleman', 'I came in for a check-up and stayed for the quiet. Best seats in Saffron.'] },
  },
  goals: { silph: silphGoal, sabrina: gymGoal },
  story(api) { for (const f of [cityStory, silphStory, gymStory, dojoStory, floorStory]) f(api); },
};
