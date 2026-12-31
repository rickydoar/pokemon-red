import * as silph from './silph/index.js';

// Floors added to this chapter's dungeons. See ../../../dungeons/README.md.
const ALL = [silph];
export const floorAreas = Object.assign({}, ...ALL.map((m) => m.areas));
export const floorStory = (api) => { for (const m of ALL) m.story(api); };
