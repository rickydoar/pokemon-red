import * as victoryroad from './victoryroad/index.js';
import * as ceruleancave from './ceruleancave/index.js';

// Floors added to this chapter's dungeons. See ../../../dungeons/README.md.
const ALL = [victoryroad, ceruleancave];
export const floorAreas = Object.assign({}, ...ALL.map((m) => m.areas));
export const floorStory = (api) => { for (const m of ALL) m.story(api); };
