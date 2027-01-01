// usage: node tools/dev/compat-check.mjs
// Checks src/compat.js against the species, moves, learnsets and authored movesets in the game.
import fs from 'fs';
import { DEX, MOVES, ITEMS, movesAt, learnable, makeMon, fixMoves, setSpecies, battler, aiChoose } from '../../src/data.js';
import { COMPAT_SPECIES, UNLEARNABLE, ONLY_MOVE, canLearn, learnableMoves, learnersOf, teachState } from '../../src/compat.js';
import { checkCampaign } from './campaign-dex.mjs';

const errs = [];
const check = (ok, msg) => { if (!ok) errs.push(msg); };

for (const id of Object.keys(DEX)) check(COMPAT_SPECIES.includes(id), `species ${id} has no entry`);
for (const id of COMPAT_SPECIES) {
  check(DEX[id], `unknown species ${id}`);
  for (const mv of learnableMoves(id)) check(MOVES[mv] && !UNLEARNABLE.includes(mv), `${id}: bad move ${mv}`);
}
for (const mv of Object.keys(MOVES)) check(UNLEARNABLE.includes(mv) || learnersOf(mv).length, `no species can learn ${mv}`);
for (const [k, it] of Object.entries(ITEMS)) if (it.tm || it.hm) check(learnersOf(it.tm || it.hm).length, `${k}: nobody can learn ${it.tm || it.hm}`);

for (const d of Object.values(DEX)) {
  for (const [lv, mv] of d.learn) check(canLearn(d.id, mv), `${d.id}: level ${lv} move ${mv} is incompatible`);
  const only = ONLY_MOVE[d.id];
  if (only) {
    check(learnableMoves(d.id).join() === only && d.learn.every(([, mv]) => mv === only), `${d.id} should know only ${only}`);
    for (let lv = 1; lv <= 100; lv++) {
      check(movesAt(d.id, lv).join() === only, `${d.id}: wrong moves at level ${lv}`);
      if (d.evo && lv >= d.evo[0]) {
        const m = makeMon(d.id, lv); setSpecies(m, d.evo[1]);
        check(m.moves.length === 4 && m.moves.every((x) => MOVES[x.id].pow >= 80), `${d.evo[1]}: weak moves after evolving at ${lv}`);
      }
    }
    continue;
  }
  if (d.evo) for (const mv of learnableMoves(d.id)) check(canLearn(d.evo[1], mv), `${d.evo[1]} loses ${mv} from ${d.id}`);
  for (let lv = 1; lv <= 100; lv++) check(movesAt(d.id, lv).some((mv) => MOVES[mv]?.pow), `${d.id}: no attack at level ${lv}`);
}

// Authored movesets: ['species', level, ['move', ...]] and the showcase party.
const src = (f) => fs.readFileSync(new URL(`../../src/${f}`, import.meta.url), 'utf8');
const ids = (s) => [...s.matchAll(/'([a-z]+)'/g)].map((x) => x[1]);
const authored = [];
for (const f of ['story.js', 'hd/showcase.js']) for (const [, id, , list] of src(f).matchAll(/\['([a-z]+)',\s*(\d+),\s*\[([^\]]*)\]\]/g)) authored.push([id, ids(list)]);
const show = src('hd/showcase.js').match(/const MOVES = \[([^\]]*)\]/);
if (show) authored.push(['squirtle', ids(show[1])]);
check(authored.length >= 8, `found only ${authored.length} authored movesets`);
for (const [id, list] of authored) for (const mv of list) check(canLearn(id, mv), `authored ${id} can't learn ${mv}`);

// Boss, rival and trainer teams of the later campaign, and whether every species can be obtained.
const campaign = await checkCampaign(check);

// Expectations and enforcement.
check(!canLearn('charmeleon', 'waterpulse'), 'charmeleon should not learn waterpulse');
check(canLearn('charizard', 'rocktomb') && canLearn('nidoran', 'waterpulse') && canLearn('charmander', 'metalclaw'), 'expected coverage is missing');
for (const d of Object.values(DEX)) if (d.types.includes('fire')) for (const mv of learnableMoves(d.id)) check(MOVES[mv].type !== 'water', `${d.id} can learn ${mv}`);
DEX.charmeleon.learn.push([20, 'waterpulse']);
const c = makeMon('charmeleon', 19);
check(!learnable(c, 20).includes('waterpulse') && !movesAt('charmeleon', 20).includes('waterpulse'), 'level-up moves ignore compatibility');
DEX.charmeleon.learn.pop();
check(teachState(c, 'waterpulse') === 'unable' && teachState(c, 'rocktomb') === 'able', 'wrong teach state');
c.moves[0] = { id: 'waterpulse', pp: 20 };
check(teachState(c, 'waterpulse') === 'learned', 'a known move should read as learned');

// Magikarp: Splash only, however it was made or saved.
const known = (m) => m.moves.map((x) => x.id).join();
const karp = makeMon('magikarp', 30, { moves: ['tackle', 'bite'] });
check(known(karp) === 'splash', 'an authored moveset reached Magikarp');
karp.moves = [{ id: 'tackle', pp: 3 }, { id: 'aquajet', pp: 20 }];
check(known(fixMoves(karp)) === 'splash' && karp.moves[0].pp === MOVES.splash.pp, 'a saved Magikarp kept its old moves');
karp.moves[0].pp = 7; check(fixMoves(karp).moves[0].pp === 7, 'fixing moves refilled Splash');
check(aiChoose(battler(karp), battler(c), 1).id === 'splash', 'AI Magikarp should use Splash');
for (const it of Object.values(ITEMS)) if (it.tm) check(teachState(karp, it.tm) === 'unable', `Magikarp can learn ${it.tm}`);

if (errs.length) { console.error(errs.join('\n')); process.exit(1); }
console.log(`ok: ${COMPAT_SPECIES.length} species, ${Object.keys(MOVES).length} moves, ${authored.length} authored movesets; ${campaign}`);
