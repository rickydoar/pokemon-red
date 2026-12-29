// Walks every path from src/nav.js to the doors, NPCs, pickups and triggers of each area, plus
// random routes and saved positions inside colliders: node tools/bake/env-reach.mjs [low|medium|high]
import { runPage } from './env-browser.mjs';

const o = await runPage('env-reach', `reach&q=${process.argv[2] || 'high'}`);
console.log(`${o.count} targets, ${o.routes} random routes, ${o.rescued} rescues; first path ${Math.round(o.grid)} ms, repeat ${Math.round(o.search)} ms`);
for (const n of o.notes) console.log('note:', n);
for (const f of o.fails) console.log('FAIL:', f);
console.log(o.fails.length ? `${o.fails.length} failures` : 'all reachable');
process.exit(o.fails.length ? 1 : 0);
