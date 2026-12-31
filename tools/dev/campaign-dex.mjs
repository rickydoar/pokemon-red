// Checks the later campaign's battles and Pokédex coverage. Run through compat-check.mjs.
//  - every trainer, boss, rival, gift and one-off encounter uses known species and compatible moves
//  - every species can be obtained: wild, evolution, gift, fossil or one-off encounter
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { DEX, MOVES, ITEMS, movesAt } from '../../src/data.js';
import { canLearn } from '../../src/compat.js';
import { ZONE } from '../../src/map.js';
import { missingnoSources } from './missingno-dex.mjs';
import { TRAILS, FOLK } from '../../src/explore/trails.js';
import { AREAS } from '../../src/campaign/registry.js';
import { STEPS } from '../../src/campaign/world.js';
import { PICK_ABOVE, attackValue } from '../../src/campaign/data/moveset.js';
import { loadStory, canLoadStory, isRare } from './campaign-story.mjs';

const STARTERS = ['bulbasaur', 'charmander', 'squirtle'];
// Handed out by the first chapter's scripts in src/story.js.
const FIRST = ['magikarp', 'omanyte', 'kabuto'];
const ROOT = fileURLToPath(new URL('../../src/campaign/chapters/', import.meta.url));
const files = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (['scene', 'dev'].includes(e.name) ? [] : files(path.join(d, e.name))) : e.name.endsWith('.js') && e.name !== 'scene.js' ? [path.join(d, e.name)] : []));

/** Encounter tables a player can actually meet in the later campaign: [[where, table]]. */
export function wildTables() {
  const out = new Map(), put = (w, t) => { if (t?.length && !out.has(t)) out.set(t, w); };
  for (const D of Object.values(AREAS)) {
    for (const g of D.patches) if (g.table) put(g.table.id, g.table.enc);
    if (D.wild) for (const z of D.zoneList) put(z.id, z.enc);
    for (const [x, z] of D.roam || []) { const q = D.zoneAt(x, z); put(q.id, q.enc); }
    put(D.id + ' (surf)', D.surfEnc);
  }
  return [...out].map(([t, w]) => [w, t]);
}

export async function checkCampaign(report) {
  const errs = new Set(), check = (ok, msg) => { if (!ok && !errs.has(msg)) { errs.add(msg); report(false, msg); } };
  // Default movesets keep the best attack of each of a species' own types.
  for (const d of Object.values(DEX)) for (const lv of [PICK_ABOVE + 5, 35, 45, 60, 100]) {
    const known = d.learn.filter(([l, m]) => l <= lv && canLearn(d.id, m)).map(([, m]) => m), got = movesAt(d.id, lv);
    check(got.length === Math.min(4, new Set(known).size) && new Set(got).size === got.length, `${d.id}: bad moveset at ${lv}`);
    for (const t of d.types) {
      const best = known.filter((m) => MOVES[m].type === t && MOVES[m].pow).sort((a, b) => attackValue(d, MOVES[b]) - attackValue(d, MOVES[a]))[0];
      if (best) check(got.includes(best), `${d.id}: drops ${best} at ${lv}`);
    }
  }

  let sets = 0;
  const seen = new Set();
  const team = (w, id, lv, moves) => {
    if (!DEX[id]) return check(false, `${w}: unknown species ${id}`);
    check(Number.isInteger(lv) && lv >= 1 && lv <= 100, `${w}: ${id} has level ${lv}`);
    if (!moves) return;
    const k = id + moves; if (!seen.has(k)) { seen.add(k); sets++; }
    check(moves.length >= 1 && moves.length <= 4 && new Set(moves).size === moves.length, `${w}: ${id} has moves [${moves}]`);
    for (const m of moves) check(MOVES[m] && canLearn(id, m), `${w}: ${id} can't learn ${m}`);
  };

  // Movesets written in the source, including those a helper would quietly filter.
  const words = (s) => s.split(' ');
  for (const f of files(ROOT)) {
    const src = fs.readFileSync(f, 'utf8'), w = path.relative(ROOT, f);
    for (const [, id, lv, list] of src.matchAll(/\['([a-z]+)',\s*(\d+),\s*\[([^\]]*)\]\]/g)) team(w, id, +lv, [...list.matchAll(/'([a-z]+)'/g)].map((x) => x[1]));
    for (const [, id, lv, list] of src.matchAll(/\bmon\('([a-z]+)',\s*(\d+),\s*'([a-z ]+)'\)/g)) team(w, id, +lv, words(list));
    for (const [, rare, alt, lv, a, b] of src.matchAll(/\bmon\(api\.or\('([a-z]+)',\s*'([a-z]+)'\),\s*(\d+),[^?]*\?\s*'([a-z ]+)'\s*:\s*'([a-z ]+)'\)/g)) { team(w, alt, +lv, words(b)); if (DEX[rare]) team(w, rare, +lv, words(a)); }
    for (const [, id, lv, list] of src.matchAll(/\bid: '([a-z]+)',\s*lv: (\d+),[^}]*?moves: '([a-z ]+)'/g)) team(w, id, +lv, words(list));
    for (const [, id, list] of src.matchAll(/\b([a-z]+): '([a-z]+(?: [a-z]+){2,3})'/g)) if (DEX[id] && words(list).filter((m) => MOVES[m]).length >= 2) team(w, id, 50, words(list));
  }

  if (!canLoadStory()) { console.warn('campaign boss teams and Pokédex coverage skipped: needs Node 22.15 or newer'); return `${sets} campaign movesets`; }
  const story = await loadStory();
  for (const n of story.NPCS) if (n.team && AREAS[n.area]) for (const t of n.team) team(`${n.area}/${n.id}`, ...t);

  const from = {}, add = (id, how) => { (from[id] ||= new Set()).add(how); };
  for (const id of [...STARTERS, ...FIRST]) add(id, 'first chapter');
  for (const z of Object.values(ZONE)) for (const [id] of z.enc || []) add(id, z.id);
  for (const t of TRAILS) if (t.grass?.length) for (const [id] of t.enc || []) add(id, t.id);
  for (const [w, t] of wildTables()) for (const [id] of t) add(id, w);
  for (const f of FOLK) { if (f.wild) add(f.wild[0], f.id); if (f.giftMon) add(f.giftMon[0], f.id); }

  const bosses = new Set(), fought = new Set();
  for (const [i, s] of STARTERS.entries()) {
    const r = await story.explore(s, { choice: i });
    for (const e of r.errors) check(false, `story script failed: ${e}`);
    for (const f of r.fights) {
      fought.add(f.area + '/' + f.id);
      if (f.tr?.boss) bosses.add(f.id);
      check(f.team.length >= 1 && f.team.length <= 6, `${f.area}/${f.id}: team of ${f.team.length}`);
      for (const t of f.team) team(`${f.area}/${f.id} (${f.name})`, ...t);
      if (!f.tr && !f.noCatch) add(f.team[0][0], f.id);
    }
    for (const m of r.mons) { team(`${m.area}/${m.from} (gift)`, m.id, m.lv, m.moves); add(m.id, m.from); }
  }
  for (const s of STEPS) if (s.badge || s.chapter === 'league') check(bosses.has(s.flag) || (s.flag === 'champion' && bosses.has('lg_champ')), `no boss fight found for step ${s.flag}`);
  for (const n of story.NPCS) if (n.trainer && AREAS[n.area]) check(fought.has(n.area + '/' + n.id), `trainer ${n.area}/${n.id} was never fought`);

  for (const id of await missingnoSources(story, report)) add(id, 'missingno');

  // Follow evolutions.
  const todo = Object.keys(from);
  while (todo.length) {
    const d = DEX[todo.pop()]; if (!d) continue;
    for (const [how, to] of [d.evo, ...(d.branches || [])].filter(Boolean)) {
      if (typeof how !== 'number') check(ITEMS[how]?.stone && ITEMS[how].price, `${d.id}: evolution item ${how} is not sold`);
      check(DEX[to], `${d.id}: evolves into unknown ${to}`);
      if (DEX[to] && !from[to]) { add(to, 'evolves from ' + d.id); todo.push(to); }
    }
  }
  const all = Object.keys(DEX).filter((id) => !isRare(id));
  for (const id of all) check(from[id], `${id} cannot be obtained`);
  return `${sets} campaign movesets, ${bosses.size} bosses, ${all.filter((id) => from[id]).length}/${all.length} species obtainable`;
}
