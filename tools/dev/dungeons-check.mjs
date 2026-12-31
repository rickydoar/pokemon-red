// Checks the dungeon floors in Node: node tools/dev/dungeons-check.mjs [dungeon]
// Floor counts, labels, links, map grouping, walkable size, reserved sites and added trainers.
import fs from 'fs';
import { fileURLToPath } from 'url';
import { loadStory } from './campaign-story.mjs';
const story = await loadStory();
const { AREAS } = await import('../../src/campaign/registry.js');
const { DUNGEONS, FLOORS } = await import('../../src/campaign/dungeons/floors.js');
const { rootOf } = await import('../../src/campaign/atlas/geo2d.js');
const { placeOf } = await import('../../src/campaign/atlas/places.js');

const WANT = { silph: 11, tower: 7, hideout: 4, mansion: 4, rocktunnel: 2, seafoam: 5, victoryroad: 3, ceruleancave: 3, powerplant: 1 };
const SITES = ['victoryroad_2f', 'victoryroad_3f', 'seafoam_b2', 'seafoam_b3', 'rocktunnel_b1', 'ceruleancave_2f', 'powerplant'];
const ROOT = fileURLToPath(new URL('../../src/campaign/chapters/', import.meta.url));
const only = process.argv[2], errs = [], warn = [];
const check = (ok, m) => { if (!ok) errs.push(m); };
const size = (D) => { const b = D.box; let n = 0; for (let x = b[0]; x < b[2]; x += 0.5) for (let z = b[1]; z < b[3]; z += 0.5) if (D.walk.d(x, z, 2) < 0 && D.waterSet.d(x, z, 2) > 0) n += 0.25; return Math.round(n); };

let added = 0, must = 0;
for (const [key, G] of Object.entries(DUNGEONS)) {
  if (only && key !== only) continue;
  check(G.ids.length === WANT[key], `${key}: ${G.ids.length} floors`);
  const place = placeOf(G.root);
  check(place.areas.filter((D) => FLOORS[D.id]).map((D) => D.id).join() === G.ids.join(), `${key}: map lists ${place.areas.map((D) => D.id)}`);
  for (const f of G.floors) {
    const D = AREAS[f.id];
    if (!D) { errs.push(`${f.id} missing`); continue; }
    check(rootOf(f.id) === G.root, `${f.id}: map root ${rootOf(f.id)}`);
    check(D.sub.startsWith(f.floor + ' · '), `${f.id}: subtitle "${D.sub}"`);
    for (const z of D.zoneList) check(z.sub.startsWith(f.floor + ' · ') && z.hud.startsWith(f.floor), `${f.id}/${z.id}: zone subtitle "${z.sub}"`);
    for (const [link, to] of [[f.back, f.prevId], [f.next, f.nextId]]) {
      if (!link) continue;
      const p = D.portals[link];
      check(p?.to === to, `${f.id}: link ${link} should lead to ${to}`);
      if (p && FLOORS[to]) check(p.dest.includes(FLOORS[to].floor) && p.label.includes(FLOORS[to].floor), `${f.id}: stairs ${link} unlabelled`);
    }
    const here = story.NPCS.filter((n) => n.area === f.id), tr = here.filter((n) => n.trainer);
    if (f.isNew) { added += tr.length; must += tr.filter((n) => n.guard).length; }
    const m2 = size(D);
    if (f.isNew && key !== 'powerplant' && (m2 < 450 || m2 > 1600)) warn.push(`${f.id}: ${m2} m² walkable`);
    for (const n of here) if (D.walk.d(n.x, n.z, 10) > 2) errs.push(`${f.id}: ${n.id} is outside`);
    const sites = D.sites || [];
    if (SITES.includes(f.id) && !sites.length) errs.push(`${f.id}: no reserved site`);
    for (const s of sites) {
      check(s.at && s.size && s.purpose && s.kind, `${f.id}: site needs kind, at, size, purpose`);
      if (s.at) check(D.walk.d(...s.at, 10) < 0, `${f.id}: site ${s.kind} centre is outside`);
      for (const n of here) if (s.at && s.size && Math.abs(n.x - s.at[0]) < s.size[0] / 2 - 1 && Math.abs(n.z - s.at[1]) < s.size[1] / 2 - 1 && !s.allow?.includes(n.id)) warn.push(`${f.id}: ${n.id} stands inside site ${s.kind}`);
    }
    console.log(`${f.id.padEnd(16)} ${D.sub.padEnd(28)} ${String(m2).padStart(5)} m²  ${tr.length} trainers  ${D.finds.length} finds  ${here.length} people${f.isNew ? '' : '  (kept)'}`);
  }
}
const where = (mon) => story.NPCS.filter((n) => n.mon === mon).map((n) => n.area).join();
if (!only) for (const [mon, a] of [['zapdos', 'powerplant'], ['moltres', 'victoryroad_2f'], ['articuno', 'seafoam'], ['mewtwo', 'ceruleancave']]) if (where(mon) !== a) errs.push(`${mon} is in ${where(mon)}`);
// Free heals on added floors: only the employee on Silph Co. 9F.
for (const f of fs.readdirSync(ROOT, { recursive: true })) {
  if (!/(^|\/)floors\/.*\.js$/.test(f) || /scene/.test(f)) continue;
  const src = fs.readFileSync(ROOT + f, 'utf8');
  if (/heal:\s*(1|true)/.test(src)) errs.push(`${f}: trainer heals after battle`);
  if (/\.heal\(\)|healMon/.test(src) && !f.startsWith('saffron/floors/silph/')) errs.push(`${f}: free heal`);
}
console.log(`trainers on added floors: ${added} (${must} unavoidable)`);
for (const w of warn) console.log('warn: ' + w);
if (errs.length) { console.error(errs.join('\n')); process.exit(1); }
console.log('ok');
