// usage: node tools/dev/rare-check.mjs
// Checks the odds, habitats, levels and data of the super rare Pokémon.
import { DEX, MOVES, TYPES, effectiveness, movesAt, makeMon, catchChance, evoFor } from '../../src/data.js';
import { ZONE } from '../../src/map.js';
import { rng } from '../../src/core.js';
import { RARE_IDS, RARE_MOVES, isRare, addRareTypes, addRareMoves, rareEscaped } from '../../src/rare/data.js';
import { ODDS, rareRoll, poolOf, habitatOf, speciesIn, sourcesIn, levelsOf, forceRare, keepRare, keyOf, clearKept, makeRare, roamTravel, resetTravel, settleRoamer, oddsOf, setLaterAreas, ROAM_ROLL_DISTANCE } from '../../src/rare/encounters.js';
import { RARE_LOOK, RARE_ICONS, RARE_FX } from '../../src/rare/look.js';

const errs = [];
const check = (ok, msg) => { if (!ok) errs.push(msg); };
const common = { id: 'pidgey', lv: 5 };
const zone = (o) => ({ id: 'zz', enc: [['pidgey', 20, 24, 1]], ...o });

// Odds, measured over many seeded rolls.
function measure(z, n = 400000) {
  const r = rng(7); let rare = 0, mew = 0;
  for (let i = 0; i < n; i++) { const m = rareRoll(z, common, r); if (m.id === 'mew') mew++; else if (m !== common) rare++; }
  return { rare: rare / n, mew: mew / n };
}
const near = (v, want, tol = 0.2) => Math.abs(v - want) <= want * tol;
const a = measure(ZONE.route1), b = measure(zone({ habitat: 'safari' }), 200000), c = measure(ZONE.cave, 200000);
check(near(a.rare, 1 / 512), `rare odds ${a.rare}`); check(near(a.mew, 1 / 2048, 0.3), `mew odds ${a.mew}`);
check(near(b.rare, 1 / 128), `safari odds ${b.rare}`); check(c.rare === 0 && c.mew > 0, 'cave should hold only Mew');

// Habitats.
const has = (z, id) => speciesIn(z).includes(id);
check(has(ZONE.forest, 'scyther') && has(ZONE.route22, 'tauros') && has(ZONE.route25, 'dratini') && has(ZONE.route1, 'chansey'), 'known zones');
check(has(zone({ habitat: 'forest', biome: 'meadow' }), 'scyther'), 'habitat wins over biome');
check(has(zone({ biome: 'forest' }), 'scyther') && has(zone({ biome: 'river' }), 'dratini') && has(zone({ biome: 'meadow' }), 'tauros'), 'biome fallback');
check(habitatOf(zone({ id: 'safari' })) === 'safari' && habitatOf(zone({ id: 'safari_east', biome: 'meadow' })) === 'safari', 'safari by id');
setLaterAreas(() => ({ k_safari: { id: 'k_safari', zoneList: [{ id: 'east' }] } }));
check(oddsOf(zone({ id: 'east', habitat: 'water' })) === ODDS.safari, 'safari waters'); setLaterAreas(() => []);
for (const h of ['indoor', 'cave', 'volcano', 'mountain']) check(!speciesIn(zone({ habitat: h })).length, `${h} should hold only Mew`);
check(rareRoll(zone({ habitat: 'indoor' }), common, () => 0).id === 'mew', 'Mew indoors');
check(rareRoll({ id: 'empty', enc: [] }, common, () => 0) === common, 'empty zone');
check(Object.keys(poolOf(zone({ id: 'constructor', habitat: 'toString' }))).length > 0, 'odd names');
const all = new Set(Object.values(ZONE).flatMap((z) => sourcesIn(z).flatMap(speciesIn)));
for (const id of ['chansey', 'scyther', 'tauros', 'dratini']) check(all.has(id), `${id} has no habitat`);

// Levels and evolved forms.
for (const z of Object.values(ZONE)) for (const s of sourcesIn(z)) {
  const top = Math.max(...s.enc.map((e) => e[2])), [lo, hi] = levelsOf(s);
  check(lo > top && hi <= top + 3, `${z.id} levels`);
}
check(has(zone({ habitat: 'water', enc: [['magikarp', 50, 56, 1]] }), 'dragonite'), 'high-level water');
check(makeRare('mew', zone({ enc: [['x', 99, 100, 1]] })).lv === 100, 'level cap');

// Forced and kept rolls.
forceRare('tauros', { lv: 12 }); const f = rareRoll(ZONE.cave, common); check(f.id === 'tauros' && f.lv === 12, 'forced roll');
check(rareRoll(ZONE.cave, common, () => 0.9) === common, 'forced roll is one-shot');
keepRare(keyOf(ZONE.route1), f); check(rareRoll(ZONE.route1, common, () => 0.9) === f, 'kept roll'); clearKept();

// Roamers get one roll per stretch of travel.
const roam = (z = ZONE.route1) => settleRoamer(rareRoll(z, common, () => 0));
resetTravel(); roamTravel('a', 0, 0);
check(roam() === common, 'no free roamer roll');
roamTravel('a', 0, ROAM_ROLL_DISTANCE + 1); check(roam().id === 'mew' && roam() === common, 'one roamer roll per stretch');
roamTravel('b', 0, 0); roamTravel('b', 900, 0); check(roam() === common, 'warps earn no roamer roll');
forceRare('tauros'); check(roam().id === 'tauros', 'forced roamer');
keepRare(keyOf(ZONE.route1), f); check(roam() === f, 'kept roamer'); resetTravel();

// Data.
for (const id of RARE_IDS) {
  const d = DEX[id]; check(d && RARE_LOOK[id] && d.dex.length > 20, `${id} data`);
  check(Math.max(...d.learn.map((l) => l[0])) >= 50, `${id} learnset reach`);
  for (let lv = 2; lv <= 100; lv++) {
    const ms = movesAt(id, lv);
    check(ms.some((m) => MOVES[m].pow && d.types.includes(MOVES[m].type)) || (id === 'dratini' || id === 'dragonair' || id === 'dragonite') && lv < 5, `${id} has no same-type attack at ${lv}`);
    const w = makeRare(id, ZONE.route1, { lv, exact: true });
    check(w.moves.every((m) => !MOVES[m.id].recoil) && w.moves.some((m) => MOVES[m.id].pow), `${id} wild moves at ${lv}`);
  }
  const m = makeMon(id, 20), ref = makeMon('onix', 20);
  const full = catchChance(m, 'pokeball'); m.hp = 1; ref.hp = 1;
  check(catchChance(m, 'pokeball') < catchChance(ref, 'pokeball') && full >= 0.08, `${id} catch rate`);
  const before = catchChance(m, 'pokeball'); rareEscaped(m); check(catchChance(m, 'pokeball') > before, 'catch pity');
}
check(evoFor({ id: 'dratini', lv: 30 }) === 'dragonair' && !evoFor({ id: 'dratini', lv: 29 }) && evoFor({ id: 'dragonair', lv: 55 }) === 'dragonite', 'evolution');
check(isRare('mew') && !isRare('pidgey'), 'isRare');

// Dragon type, in either registration order.
check(effectiveness('dragon', ['dragon']) === 2 && effectiveness('dragon', ['fairy']) === 0 && effectiveness('fairy', ['dragon']) === 2 && effectiveness('fire', ['dragon']) === 0.5, 'dragon chart');
check(RARE_ICONS.dragon && RARE_FX.dragon, 'dragon icon and colors');
const T1 = { ice: ['#fff', {}] }; addRareTypes(T1); check(T1.ice[1].dragon === 2, 'ice first');
const T2 = {}; addRareTypes(T2); T2.ice = ['#fff', {}]; await null; check(T2.ice[1].dragon === 2, 'ice second');
const M = { psychic: { id: 'psychic', mine: 1 } }; addRareMoves(M, (id) => (M[id] = { id })); check(M.psychic.mine && Object.keys(M).length === RARE_MOVES.length, 'existing moves win');
check(TYPES.dragon[0] === '#7a5cff', 'dragon color');

if (errs.length) { console.error([...new Set(errs)].slice(0, 40).join('\n')); process.exit(1); }
console.log(`ok: rare 1 in ${Math.round(1 / a.rare)}, mew 1 in ${Math.round(1 / a.mew)}, safari 1 in ${Math.round(1 / b.rare)} (set ${[ODDS.rare, ODDS.mew, ODDS.safari].map((p) => Math.round(1 / p)).join(', ')})`);
