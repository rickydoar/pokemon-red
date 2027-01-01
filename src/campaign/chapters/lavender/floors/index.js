import * as tower from './tower/index.js';
import * as rocktunnel from './rocktunnel/index.js';
import * as powerplant from './powerplant/index.js';

// Floors added to this chapter's dungeons. See ../../../dungeons/README.md.
const ALL = [tower, rocktunnel, powerplant];
export const floorAreas = Object.assign({}, ...ALL.map((m) => m.areas));
export const floorStory = (api) => { for (const m of ALL) m.story(api); };
