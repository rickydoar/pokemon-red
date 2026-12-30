// Validates src/explore/areas without a browser: node tools/dev/check-trails.mjs
import * as T from '../../src/explore/trails.js';
const { TRAILS, alongTrail } = T;
// Later areas are covered by campaign-check.mjs.
const FINDS = T.FINDS.filter((f) => f.set !== 'campaign'), FOLK = T.FOLK.filter((f) => f.set !== 'campaign');
import { SPOTS } from '../../src/explore/spots.js';
import { DEX, ITEMS } from '../../src/data.js';
import { ZONE } from '../../src/map.js';
import * as G from '../../src/hd/world/geo.js';
import * as SL from '../../src/hd/layout.js';
import { caveD } from '../../src/hd/cave/path.js';

let looks = null; try { looks = new Set((await import('../../src/hd/humans/cast.js')).castNames()); } catch { console.log('(looks not checked)'); }
const bad = [], seen = new Set();
const south = (x, z) => z > 60 && Math.abs(x) < 100;
const W = (x, z) => (south(x, z) ? SL.walkable(x, z) : G.walkable(x, z)), H = (x, z) => (south(x, z) ? SL.sliceHeight(x, z) : G.height(x, z));
const uniq = (k) => { if (seen.has(k)) bad.push('duplicate id ' + k); seen.add(k); };
const mon = (o, id) => DEX[id] || bad.push(`${o.id}: unknown species ${id}`);
const item = (o, id) => (ITEMS[id] && !ITEMS[id].key) || bad.push(`${o.id}: unusable item ${id}`);
const spot = (o) => { const [x, z] = o.at; if (o.area === 'cave' ? caveD(x, z) > -0.6 : !W(x, z)) bad.push(`${o.id}: (${x},${z}) is off walkable ground`); };
for (const t of TRAILS) {
  uniq('t:' + t.id); if (!ZONE[t.zone]) bad.push(`${t.id}: unknown zone ${t.zone}`);
  for (const e of t.enc || []) mon(t, e[0]);
  if (t.grass && !t.enc && !ZONE[t.zone]?.enc && !ZONE[ZONE[t.zone]?.entry]?.enc) bad.push(`${t.id}: grass without encounters`);
  for (const p of alongTrail(t, 2)) { const at = `${t.id} at ${p.x.toFixed(0)},${p.z.toFixed(0)}`; if (!W(p.x, p.z)) { bad.push(at + ' is not walkable'); break; } if (H(p.x, p.z) > 4) { bad.push(at + ' climbs a cliff'); break; } if (G.buildingDist(p.x, p.z) < 0.5) { bad.push(at + ' crosses a building'); break; } }
}
for (const f of FINDS) { uniq('f:' + f.id); item(f, f.item); spot(f); if (f.hide && !SPOTS[f.hide]) bad.push(`${f.id}: unknown hide ${f.hide}`); }
for (const f of FOLK) {
  uniq('k:' + f.id); spot(f);
  if (f.look && looks && !looks.has(f.look)) bad.push(`${f.id}: unknown look ${f.look}`);
  if (!f.look && !f.mon && !f.wild && !f.sign && !f.spot) bad.push(`${f.id}: needs look, mon or spot`);
  if (!f.name && !f.wild && !f.sign) bad.push(`${f.id}: needs a name`);
  for (const [id] of f.team || []) mon(f, id);
  if (f.mon) mon(f, f.mon); if (f.wild) mon(f, f.wild[0]); if (f.giftMon) mon(f, f.giftMon[0]); if (f.gift) item(f, f.gift[0]);
}
if (looks && process.argv.includes('--looks')) console.log([...looks].join(' '));
console.log(`${TRAILS.length} trails, ${FINDS.length} finds (${FINDS.filter((f) => f.hide).length} hidden), ${FOLK.length} folk`);
for (const b of bad) console.log('FAIL:', b);
process.exit(bad.length ? 1 : 0);
