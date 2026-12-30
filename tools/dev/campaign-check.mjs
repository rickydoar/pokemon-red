// Validates campaign area data in Node: node tools/dev/campaign-check.mjs [chapter]
import { AREAS } from '../../src/campaign/registry.js';
import { AREA_INFO, LINKS, STEPS } from '../../src/campaign/world.js';
import { GOALS } from '../../src/campaign/chapters/index.js';
import { DEX, ITEMS, MOVES } from '../../src/data.js';
import { canLearn } from '../../src/compat.js';
import { SPOTS } from '../../src/explore/spots.js';

const only = process.argv[2], errs = [], ids = new Set();
const err = (m) => errs.push(m);
for (const id in AREA_INFO) if (!AREAS[id]) err(`missing area ${id}`);
for (const l of LINKS) for (const s of [l.a, l.b]) if (s !== 'world' && AREAS[s] && !AREAS[s].portals[l.id]) err(`${s}: no portal for link ${l.id}`);
for (const s of STEPS) if (!GOALS[s.flag]) err(`no goal for step ${s.flag}`);

const uniq = (k) => { if (ids.has(k)) err(`duplicate id ${k}`); ids.add(k); };
const enc = (w, t) => { for (const e of t || []) if (!DEX[e[0]]) err(`${w}: unknown species ${e[0]}`); };
const team = (w, t) => { for (const [id, , mv] of t || []) { if (!DEX[id]) err(`${w}: unknown species ${id}`); else for (const m of mv || []) if (!MOVES[m] || !canLearn(id, m)) err(`${w}: ${id} can't learn ${m}`); } };

for (const D of Object.values(AREAS)) {
  for (const f of [...D.finds, ...D.folk, ...D.places]) uniq('x' + f.id);
  for (const b of D.blocks) uniq('b' + b.id);
  if (only && D.chapter !== only) continue;
  const ok = (x, z, m = 0) => D.deckSet.d(x, z) < m || (D.walk.d(x, z, 10) < m && D.waterSet.d(x, z) > -m) || D.surfSet.d(x, z) < m;
  for (const p of Object.values(D.portals)) { if (!ok(p.x, p.z)) err(`${D.id}: portal ${p.link} is outside`); if (!ok(p.spawn.x, p.spawn.z)) err(`${D.id}: spawn of ${p.link} is outside`); }
  for (const z of D.zoneList) enc(z.id, z.enc);
  for (const t of D.trails) enc(t.id, t.enc);
  enc(D.id, D.surfEnc);
  for (const f of D.finds) { if (!ITEMS[f.item]) err(`${f.id}: unknown item ${f.item}`); if (f.hide && !SPOTS[f.hide]) err(`${f.id}: unknown hide ${f.hide}`); if (!ok(...f.at, 1)) err(`${f.id}: outside ${D.id}`); }
  for (const f of D.folk) { team(f.id, f.team); if (f.wild) enc(f.id, [f.wild]); if (f.mon && !DEX[f.mon]) err(`${f.id}: unknown species ${f.mon}`); if (f.gift && !ITEMS[f.gift[0]]) err(`${f.id}: unknown item ${f.gift[0]}`); if (!ok(...f.at, 1.5)) err(`${f.id}: outside ${D.id}`); }
  for (const p of D.pads || []) if (!ok(p.to[0], p.to[1])) err(`${D.id}: pad lands outside`);
}
if (errs.length) { console.error(errs.join('\n')); process.exit(1); }
console.log(`ok: ${Object.keys(AREAS).length} areas`);
