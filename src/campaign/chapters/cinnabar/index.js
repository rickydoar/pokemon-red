import { floorAreas, floorStory } from './floors/index.js';
import sea from './layout/sea.js';
import seafoam from './layout/seafoam.js';
import town from './layout/town.js';
import { mansion1, mansion2 } from './layout/mansion.js';
import lab from './layout/lab.js';
import gym from './layout/gym.js';
import * as seaStory from './story/sea.js';
import * as foamStory from './story/seafoam.js';
import * as townStory from './story/town.js';
import * as manorStory from './story/mansion.js';
import * as labStory from './story/lab.js';
import * as gymStory from './story/gym.js';

// Cinnabar chapter: the sea crossing, the Seafoam Islands, Cinnabar Island, its mansion, lab and gym.

const STORIES = [seaStory, foamStory, townStory, manorStory, labStory, gymStory];

export default {
  areas: {
    ...floorAreas,
    k_sea: sea, seafoam, k_cinnabar: town, mansion1, mansion2, cin_lab: lab, cin_gym: gym,
    '@cin_center': { guest: ['Soaked Swimmer', 'swimmer2', 'I swam here from Fuchsia. My goggles are still somewhere near the Seafoam Islands. So is my dignity.'] },
    '@cin_mart': {},
  },
  goals: Object.assign({}, ...STORIES.map((s) => s.goals || {})),
  story(api) { for (const s of STORIES) s.story(api); floorStory(api); },
};
