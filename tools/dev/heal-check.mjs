// usage: node tools/dev/heal-check.mjs
// Plays through the story scripts without a browser and fails if anything heals the team outside the places
// where the original Pokémon Red did. Also checks level-ups, the Day Care and the Celadon fountain.
import { G, newState, addMon, makeMon, give } from '../../src/state.js';
import { addExp, expFor } from '../../src/data.js';
import { CENTERS } from '../../src/campaign/world.js';
import { debugStage } from '../../src/campaign/debug.js';
import { live } from '../../src/campaign/chapters/vermilion/story/util.js';
import { loadStory } from './campaign-story.mjs';

const story = await loadStory();
const errs = [], fought = new Set(), healed = new Set();
const check = (ok, what) => { if (!ok) errs.push(what); };

// The lead stays at 1 HP. Any rise is recorded against whoever is talking, or the area for a trigger.
let who = null;
const hurt = (m) => Object.defineProperty(m, 'hp', { configurable: true, enumerable: true, get: () => 1, set(v) { if (v > 1) healed.add(who || G.area?.id); } });

// The loader makes its own save and G.fight each time it plays through the campaign, then enters an area.
let area, fight, sweeping = true;
Object.defineProperty(G, 'area', { configurable: true, get: () => area, set: (a) => { area = a; if (sweeping && a && G.S?.party[0]) hurt(G.S.party[0]); } });
Object.defineProperty(G, 'fight', { configurable: true, get: () => fight, set: (f) => { fight = async (o) => { fought.add(`${G.area.id}/${o.trainer?.name || 'wild'}`); return f(o); }; } });
for (const n of story.NPCS) {
  const talk = n.talk;
  if (talk) n.talk = async (...a) => { const prev = who; who = `${n.area}/${n.id}`; try { return await talk(...a); } finally { who = prev; } };
}
for (const choice of [0, 1]) errs.push(...(await story.explore('squirtle', { choice })).errors);

// The first chapter and the side trails, from a fresh save.
G.S = newState(); G.S.starter = 'squirtle'; G.S.money = 5000;
addMon(makeMon('squirtle', 20, { shiny: false })); hurt(G.S.party[0]);
const find = (area, id) => story.NPCS.find((q) => q.area === area && q.id === id);
const visit = async (n) => {
  await G.warp(n.area, n.x, n.z);
  try { await n.talk(); } catch (e) { errs.push(`${n.area}/${n.id}: ${e.message}`); }
};
const early = story.NPCS.filter((n) => n.talk && (n.area === 'world' || n.area === 'cave' || n.area === 'lab' || /^[pc]_gym$/.test(n.area)));
for (const f of ['mom', 'oakmet', 'parcel']) G.S.flags[f] = 1;
give('parcel');
for (let i = 0; i < 3; i++) for (const n of early) if (!n.when || n.when()) await visit(n);
check(G.S.flags.dex, 'Oak never handed over the Pokédex');

for (const n of story.NPCS) if (n.trainer && n.id !== 'nbr') check(fought.has(`${n.area}/${n.name}`), `${n.area}/${n.id}: battle never ran`);
for (const k of ['p_gym/Leader Brock', 'c_gym/Leader Misty', 'world/Blue', 'world/Rocket Recruiter', 'e4_agatha/Elite Four Agatha', 'e4_champion/Blue']) check(fought.has(k), `${k}: battle never ran`);

// Heals the original game had, besides Pokémon Centers.
const KEPT = ['home/mom', 'lab/rival1', 'tower2', 'silph_9f/saff_fl_9f_heal'];
const centers = ['v_center', 'p_center', 'm_center', 'c_center', ...Object.values(CENTERS)].map((id) => `${id}/nurse`);
const allowed = new Set([...KEPT, ...centers]);
for (const k of healed) check(allowed.has(k), `${k}: heals the team`);
for (const k of ['lab/rival1', 'tower2']) check(healed.has(k), `${k}: expected a heal`);

sweeping = false;
const stage = (step, party = [['pidgey', 20], ['rattata', 20]]) => { debugStage(step, { party }); G.S.money = 50000; for (const m of G.S.party) m.hp = 1; return G.S.party; };
const full = (m) => m.hp === m.stats.hp;

// Every kept heal works on demand, and the Silph Co. helper stops once the building is free.
for (const k of ['home/mom', 'silph_9f/saff_fl_9f_heal', ...centers]) {
  const [m] = stage('silph');
  await visit(find(...k.split('/')));
  check(full(m), `${k}: did not heal the team`);
}
{ const [m] = stage('sabrina'); await visit(find('silph_9f', 'saff_fl_9f_heal')); check(m.hp === 1, 'silph_9f/saff_fl_9f_heal: still heals after Silph Co. is freed'); }

// Places that used to heal.
const GONE = ['world/x_pallet_host', 'world/x_pallet_shrine', 'world/x_viridian_veteran', 'cave/x_cv_hollis', 'world/x_r25_camper', 'k_route5/verm_picnic', 'ssanne/verm_bed',
  'k_route9/lav_cook', 'cel_mansion/cel_granny', 'k_route12/fuch_camper', 'k_cycling/fuch_mech', 'k_safari/fuch_rest1', 'k_safari/fuch_rest2', 'k_safari/fuch_rest3',
  'k_sea/cin_raftmedic', 'seafoam/cin_glaciologist', 'silph3/saff_sec', 'k_cinnabar/cin_bather', 'k_route23/lg_camper', 'k_route23/lg_medic', 'ceruleancave/lg_researcher'];
for (const k of GONE) {
  const n = find(...k.split('/'));
  if (!n) { errs.push(`${k}: not found`); continue; }
  for (const step of ['cut', 'after']) {
    const [m] = stage(step);
    await visit(n); await visit(n);
    check(m.hp === 1, `${k}: heals the team`);
  }
}

// A level-up adds only the max HP gained.
{
  const m = makeMon('pidgey', 20, { shiny: false }), old = m.stats.hp;
  m.hp = 5; addExp(m, expFor(21) - m.exp);
  check(m.lv === 21 && m.hp === 5 + m.stats.hp - old, `level-up: HP went from 5 to ${m.hp}`);
}

// A paid Day Care session restores the HP of the Pokémon trained there and nobody else's.
{
  const [m, other] = stage('cut');
  live.grow = async (q) => { addExp(q, expFor(q.lv + 1) - q.exp); };
  globalThis.__story.choose = (opts) => opts[0].value;
  await visit(find('k_route5', 'verm_keeper'));
  live.grow = null;
  check(m.lv === 21 && full(m), 'Day Care: the trained Pokémon did not get its HP back');
  check(other.hp === 1, 'Day Care: healed the rest of the team');
}

// The fountain's paid wish still gives something.
{
  const [m] = stage('erika'), money = G.S.money;
  await visit(find('k_celadon', 'cel_fountain'));
  check(m.hp === 1, 'fountain: heals the team');
  check(G.S.money < money && G.S.flags.cel_coins > 0, 'fountain: the wish gave no prize coins');
}

if (errs.length) { console.error([...new Set(errs)].join('\n')); process.exit(1); }
console.log(`ok: ${fought.size} battles and ${GONE.length} former rest spots checked; only the original game's heals remain`);
