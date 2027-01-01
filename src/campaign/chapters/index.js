import hm from '../hm/index.js';
import vermilion from './vermilion/index.js';
import lavender from './lavender/index.js';
import celadon from './celadon/index.js';
import { installJumps } from '../jumps/layout.js';
import fuchsia from './fuchsia/index.js';
import { addMissingnoLayout } from '../../missingno/layout.js';
import saffron from './saffron/index.js';
import cinnabar from './cinnabar/index.js';
import league from './league/index.js';

// Each chapter exports { areas: { id: def }, goals: { flag: objective | () => objective }, story(api) }.
const ALL = [vermilion, lavender, celadon, fuchsia, saffron, cinnabar, league];
export const DEFS = Object.assign({}, ...ALL.map((c) => c.areas)); hm.install(DEFS, ALL);
export const GOALS = Object.assign({}, ...ALL.map((c) => c.goals));
addMissingnoLayout(DEFS, GOALS);
export const STORY = ALL.map((c) => c.story).filter(Boolean);
installJumps(DEFS);
