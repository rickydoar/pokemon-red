// Bakes the Golem group into the kit's .bin layout: node tools/bake/golem.mjs [graveler] [golem] [--draft]
// Golbat, the group's third species, is baked by `node tools/bake/birds.mjs golbat`.
import graveler from '../../src/hd/creatures/species/graveler.js';
import golem from '../../src/hd/creatures/species/golem.js';
import { bakeGraveler } from './golem-graveler.mjs';
import { bakeGolem } from './golem-golem.mjs';

const args = process.argv.slice(2), draft = args.includes('--draft');
const jobs = { graveler: () => bakeGraveler(graveler, draft), golem: () => bakeGolem(golem, draft) };
const ids = args.filter((a) => !a.startsWith('--'));
for (const id of ids.length ? ids : Object.keys(jobs)) {
  if (!jobs[id]) throw new Error('unknown species ' + id);
  await jobs[id]();
}
