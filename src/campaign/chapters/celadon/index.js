import { floorAreas, floorStory } from './floors/index.js';
import city from './layout/city.js';
import mansion from './layout/mansion.js';
import store from './layout/store.js';
import gym from './layout/gym.js';
import gamecorner from './layout/gamecorner.js';
import hideout1 from './layout/hideout1.js';
import hideout2 from './layout/hideout2.js';
import { GOALS } from './goals.js';
import cityStory from './story/city.js';
import mansionStory from './story/mansion.js';
import storeStory from './story/store.js';
import gymStory from './story/gym.js';
import cornerStory from './story/gamecorner.js';
import hideoutStory from './story/hideout.js';

// Celadon City: tea at the mansion, Erika's garden gym and Team Rocket beneath the Game Corner.

const STORIES = [cityStory, mansionStory, storeStory, gymStory, cornerStory, hideoutStory, floorStory];

export default {
  areas: {
    ...floorAreas,
    k_celadon: city, cel_mansion: mansion, cel_mart: store, cel_gym: gym, gamecorner, hideout1, hideout2,
    '@cel_center': { guest: ['Florist', 'lass3', ['Erika grows every flower in this Center herself. She is gentle with petals and merciless in battle.', 'Fire, Flying and Psychic moves all wilt her team. Bring a Full Heal for the spores!']] },
  },
  goals: GOALS,
  story(api) { for (const s of STORIES) s(api); },
};
