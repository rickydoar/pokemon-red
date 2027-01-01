// Checks the rule that an HM needs a party member who knows it: node tools/dev/learned-hm-check.mjs
// Every HM move exists and can be taught, only knowers in the party count, a compatible wild Pokémon
// lives before each required obstacle, and stranded players have a way home.
import { AREAS } from '../../src/campaign/registry.js';
import { STEPS, CHAPTERS } from '../../src/campaign/world.js';
import { SITES } from '../../src/campaign/hm/layout.js';
import { HMS } from '../../src/campaign/hm/common.js';
import { HM_MOVES } from '../../src/campaign/data/hm-compat.js';
import { userOf, canUseHM, canTake, teachHM, teachAll, knows, refusalFor, lacking, habitatOf } from '../../src/campaign/hm/known.js';
import { groundFor } from '../../src/campaign/hm/pilot.js';
import { wayHome, farSide } from '../../src/campaign/hm/rescue.js';
import { bar } from '../../src/campaign/hm/regions.js';
import { G, newState } from '../../src/state.js';
import { DEX, MOVES, ITEMS, makeMon, setSpecies } from '../../src/data.js';
import { learnersOf, teachState } from '../../src/compat.js';

const errs = [];
const check = (ok, m) => { if (!ok) errs.push(m); };
const mon = (id, moves, hp = 10) => Object.assign(makeMon(id, 30, { moves, shiny: false }), { hp });
const save = (party, box = [], bag = {}) => (G.S = Object.assign(newState(), { party, box, bag }));

// the moves and items
check(HM_MOVES.length === 5 && HM_MOVES.every((hm) => HMS[hm]), 'five HMs');
for (const hm of HM_MOVES) {
  const it = ITEMS['hm_' + hm], who = learnersOf(hm).filter((id) => DEX[id]);
  check(MOVES[hm] && it?.hm === hm && it.key && !it.price, `${hm}: a move and a reusable key item`);
  check(/Teach/.test(it.desc) && /Reusable/.test(it.desc), `${hm}: the description says to teach it`);
  check(who.length >= 10, `${hm}: only ${who.length} learners`);
  check(!canTake('magikarp', hm) && !canTake('caterpie', hm), `${hm}: taught to the wrong species`);

  const id = who.find((q) => q !== 'missingno');
  const able = mon(id, ['tackle']), knower = mon(id, ['tackle', hm]), bag = { ['hm_' + hm]: 1 };
  check(teachState(able, hm) === 'able', `${hm}: ${id} can be taught`);
  check(!canUseHM(hm, save([able], [], bag)), `${hm}: holding the HM with a possible learner is not enough`);
  check(/None of your Pokémon know/.test(refusalFor(hm)) && /Teach/.test(lacking(hm)), `${hm}: refusal and hint say to teach it`);
  check(!canUseHM(hm, save([mon('caterpie', ['tackle'])], [knower], bag)), `${hm}: PC storage does not count`);
  check(/PC/.test(refusalFor(hm)), `${hm}: the refusal names the stored Pokémon`);
  check(!userOf(hm, save([mon('caterpie', ['tackle'])], [], bag)), `${hm}: nobody is lent`);
  check(canUseHM(hm, save([able, knower], [], bag)) && userOf(hm) === knower, `${hm}: the knower performs it`);
  const tired = mon(id, [hm], 0);
  check(userOf(hm, save([tired, knower])) === knower && userOf(hm, save([tired])) === tired, `${hm}: conscious before fainted`);
  console.log(`${hm.padEnd(9)} ${who.length} learners`);
}
check(canTake('charmander', 'cut') && canTake('bulbasaur', 'cut') && canTake('squirtle', 'surf') && canTake('charizard', 'fly') && !canTake('charmeleon', 'fly'), 'starters learn their HMs');
const grown = mon('pidgey', ['fly']); setSpecies(grown, 'pidgeotto');
check(knows(grown, 'fly'), 'an HM move survives evolution');

// the autopilot fits all five on the default test team and keeps them
{
  const S = save(['charizard', 'blastoise', 'venusaur'].map((id) => makeMon(id, 50, { shiny: false })), [], Object.fromEntries(HM_MOVES.map((hm) => ['hm_' + hm, 1])));
  teachAll(S);
  check(HM_MOVES.every((hm) => canUseHM(hm, S)) && S.party.every((m) => m.moves.length <= 4), 'the autopilot teaches every HM');
  check(!teachHM('fly', save([mon('pidgey', ['gust'])])), 'nothing is taught without the HM');
}

// before each required obstacle: the HM comes earlier in the story and a common learner lives nearby
const order = (f) => STEPS.findIndex((s) => s.flag === f);
const tables = (D, keep = () => true) => [...D.patches.filter((g) => g.table && keep(g.x, g.z)).map((g) => g.table.enc), ...(D.wild ? D.zoneList.map((z) => z.enc || []) : [])];
const share = (enc, hm) => enc.reduce((s, e) => s + (canTake(e[0], hm) ? e[3] : 0), 0) / enc.reduce((s, e) => s + e[3], 0);
const S = SITES.k_safari, far = farSide(AREAS.k_safari, S.gaps[0], bar(S.gates[0].at, S.gates[0].yaw, S.gates[0].hw));
check(far(...AREAS.k_safari.at.keeper) && !far(...AREAS.k_safari.at.teeth), 'the Secret House lies across Riven Gorge');
for (const [hm, before, areas, keep] of [
  ['cut', 'surge', ['k_vermilion', 'k_route5']],
  ['flash', 'lavender', ['k_route9']],
  ['fly', 'surf', ['k_safari'], (x, z) => !far(x, z)],
  ['fly', 'surf', ['k_route12', 'k_cycling']],
  ['surf', 'secretkey', ['k_safari', 'k_route12', 'k_route5']],
  ['strength', 'koga', ['k_safari']],
  ['strength', 'lorelei', ['victoryroad']],
  ['surf', 'after', ['ceruleancave_2f'], (x, z) => z > 0],
]) {
  if (HMS[hm].step && before !== 'after') check(order(HMS[hm].step) <= order(before) && (hm === 'fly' || order(HMS[hm].step) < order(before)), `${hm} comes before ${before}`);
  for (const a of areas) {
    const best = Math.max(0, ...tables(AREAS[a], keep).map((t) => share(t, hm)));
    check(best >= 0.1, `${hm}: no common learner in ${a} before ${before} (${best.toFixed(2)})`);
    check(CHAPTERS.indexOf(AREAS[a].chapter) <= CHAPTERS.indexOf(STEPS[order(before)]?.chapter || 'league'), `${a} opens after ${before}`);
    console.log(`${hm.padEnd(9)} before ${before.padEnd(9)} ${a.padEnd(16)} ${Math.round(best * 100)}% of encounters`);
  }
}
for (const hm of HM_MOVES) for (const a of ['k_fuchsia', 'victoryroad', 'ceruleancave_2f']) {
  const g = groundFor(AREAS, a, hm);
  check(g && canTake(g.id, hm), `autopilot finds a ${hm} learner from ${a}`);
}
// the species each hint names can learn the move
for (const hm of HM_MOVES) for (const a of Object.keys(AREAS)) {
  const t = habitatOf(hm, a).long, named = Object.values(DEX).filter((d) => new RegExp(`\\b${d.name}\\b`).test(t));
  check(named.length && named.every((d) => canTake(d.id, hm)), `${hm} hint in ${a}: ${t}`);
}

// a way home for players stranded without Surf
for (const D of Object.values(AREAS)) if (!D.surfSet.empty) check(!wayHome(D, D.start.x, D.start.z), `${D.id}: the entrance counts as home`);
for (const [a, x, z] of [['k_sea', -6, 92], ['k_sea', -18, 21], ['k_route9', 108, -35], ['k_fuchsia', 32, 104], ['k_route12', 112, 14], ['k_celadon', -69, 11], ['k_safari', 4, -8], ['k_route23', 30, 84], ['ceruleancave_2f', 0, -15]]) {
  const h = wayHome(AREAS[a], x, z);
  check(h && !wayHome(AREAS[a], h.x, h.z), `${a}: no way home from ${x},${z}`);
}

if (errs.length) { console.error([...new Set(errs)].join('\n')); process.exit(1); }
console.log('ok');
