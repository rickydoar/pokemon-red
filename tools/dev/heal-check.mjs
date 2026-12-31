// usage: node tools/dev/heal-check.mjs
// Wins every battle in the story scripts without a browser and fails if one hands out a free heal afterwards.
// Also checks that Pokémon Centers and the heals kept on purpose still work.
import { G, newState, addMon, makeMon } from '../../src/state.js';
import { CENTERS } from '../../src/campaign/world.js';
import { loadStory } from './campaign-story.mjs';

// Battles that still heal the team: Oak after the first rival battle, the Elite Four, the ending and League rematches.
const KEPT = new Set(['lab/Blue', 'e4_lorelei/Elite Four Lorelei', 'e4_bruno/Elite Four Bruno', 'e4_agatha/Elite Four Agatha', 'e4_lance/Elite Four Lance', 'e4_champion/Blue']);

const story = await loadStory();
const errs = [], fought = new Set(), healed = new Set();

// Every fight leaves the lead at 1 HP. Any rise before the script ends is a free heal.
let last = null;
function watch(m) {
  let hp = m.hp;
  Object.defineProperty(m, 'hp', { configurable: true, enumerable: true, get: () => hp, set(v) {
    if (last && v > hp) healed.add(last);
    hp = v;
  } });
  return () => { hp = 1; };
}
function wrap(fight) {
  return async (o) => {
    const m = G.S.party[0], hurt = watch(m), area = G.area.id;
    const r = await fight(o);
    hurt();
    last = `${area}/${o.trainer?.name || 'wild'}`;
    fought.add(last);
    return r;
  };
}

// The loader installs its own G.fight each time it plays through the campaign.
let fight;
Object.defineProperty(G, 'fight', { configurable: true, get: () => fight, set: (f) => { fight = wrap(f); } });
for (const n of story.NPCS) {
  const talk = n.talk;
  if (talk) n.talk = async (...a) => { last = null; try { return await talk(...a); } finally { last = null; } };
}
const r = await story.explore('squirtle');
last = null;
errs.push(...r.errors);

// The first chapter and the side trails, from a fresh save.
G.S = newState(); G.S.starter = 'squirtle'; G.S.money = 5000;
addMon(makeMon('squirtle', 20, { shiny: false }));
const visit = async (n) => {
  await G.warp(n.area, n.x, n.z);
  try { await n.talk(); } catch (e) { errs.push(`${n.area}/${n.id}: ${e.message}`); }
};
const early = story.NPCS.filter((n) => n.talk && (n.area === 'world' || n.area === 'cave' || n.area === 'lab' || /^[pc]_gym$/.test(n.area)));
for (const f of ['mom', 'oakmet', 'parcel', 'dex']) G.S.flags[f] = 1;
for (let i = 0; i < 3; i++) for (const n of early) if (!n.when || n.when()) await visit(n);

for (const n of story.NPCS) if (n.trainer && !fought.has(`${n.area}/${n.name}`) && n.id !== 'nbr') errs.push(`${n.area}/${n.id}: battle never ran`);
for (const k of ['p_gym/Leader Brock', 'c_gym/Leader Misty', 'world/Blue', 'world/Rocket Recruiter']) if (!fought.has(k)) errs.push(`${k}: battle never ran`);
for (const k of healed) if (!KEPT.has(k)) errs.push(`${k}: heals the team after the battle`);
for (const k of ['lab/Blue', 'e4_agatha/Elite Four Agatha', 'e4_lance/Elite Four Lance', 'e4_champion/Blue']) if (!healed.has(k)) errs.push(`${k}: expected a heal after the battle`);

// Heals the player asks for.
const rest = async (area, id) => {
  const n = story.NPCS.find((q) => q.area === area && q.id === id), m = G.S.party[0];
  m.hp = 1; last = null;
  await visit(n);
  if (m.hp !== m.stats.hp) errs.push(`${area}/${id}: did not heal the team`);
};
await rest('home', 'mom');
for (const id of ['v_center', 'p_center', 'm_center', 'c_center', ...Object.values(CENTERS)]) await rest(id, 'nurse');

if (errs.length) { console.error([...new Set(errs)].join('\n')); process.exit(1); }
console.log(`ok: ${fought.size} battles checked, ${healed.size} kept heals, Pokémon Centers and Mom still heal`);
