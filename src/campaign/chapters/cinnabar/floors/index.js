import * as mansion from './mansion/index.js';
import * as seafoam from './seafoam/index.js';

// Floors added to this chapter's dungeons. See ../../../dungeons/README.md.
const ALL = [mansion, seafoam];
export const floorAreas = Object.assign({}, ...ALL.map((m) => m.areas));
export const floorStory = (api) => { for (const m of ALL) m.story(api); };
