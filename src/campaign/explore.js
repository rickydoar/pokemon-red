import { AREAS } from './registry.js';

// Finds, folk and places of the campaign areas, in the shape src/explore/trails.js expects.
const list = Object.values(AREAS);
export const CAMPAIGN_EXPLORE = { finds: list.flatMap((d) => d.finds), folk: list.flatMap((d) => d.folk), places: list.flatMap((d) => d.places) };
