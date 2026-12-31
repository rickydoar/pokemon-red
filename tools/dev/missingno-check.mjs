// usage: node tools/dev/missingno-check.mjs
// Checks the MissingNo. encounter and the infinite item in Node, through the real story scripts.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadStory } from './campaign-story.mjs';
import { wildTables } from './campaign-dex.mjs';
import { DEX, ITEMS, MOVES, makeMon, useItem } from '../../src/data.js';
import { canLearn } from '../../src/compat.js';
import { ZONE } from '../../src/map.js';
import { TRAILS, FOLK } from '../../src/explore/trails.js';
import { AREAS } from '../../src/campaign/registry.js';
import { G, newState, give, count, saveGame, loadGame } from '../../src/state.js';
import { MISSINGNO, dexTotal } from '../../src/missingno/data.js';
import * as onMap from '../../src/missingno/map.js';
import { FLAGS, LEVEL, MOVES as SET, AREA, OLDMAN, SPOT, LAUNCH, eligible, choices, infinite, isInfinite, remaining, exhausted, pending, wins, makeInfinite, lurking, owed, keepInfinite } from '../../src/missingno/rules.js';

const store = {};
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } };

const story = await loadStory();
const { trigger } = await import('../../src/story.js');
const { campaignObjective } = await import('../../src/campaign/story.js');
const { stage, missingnoTrigger, rearm, claimReward } = await import('../../src/missingno/story.js');
const { clock } = await import('../../src/core.js');
clock.skip = true;

// species
assert.ok(DEX[MISSINGNO] && LEVEL >= 45 && LEVEL <= 50);
for (const m of SET) assert.ok(MOVES[m] && canLearn(MISSINGNO, m), m);
const tables = [...wildTables().map(([, t]) => t), ...Object.values(ZONE).map((z) => z.enc), ...TRAILS.map((t) => t.enc), ...Object.values(AREAS).flatMap((D) => [D.enc, D.surfEnc, ...D.zoneList.map((z) => z.enc)])];
assert.ok(!tables.some((t) => t?.some((e) => e[0] === MISSINGNO)), 'in an encounter table');
assert.ok(!FOLK.some((f) => f.wild?.[0] === MISSINGNO));
assert.equal(dexTotal(DEX, {}), Object.keys(DEX).length - 1);
assert.equal(dexTotal(DEX, { [MISSINGNO]: 1 }), Object.keys(DEX).length);

// placement
const D = AREAS[AREA];
for (let a = 0; a < 6.28; a += 0.5) for (const r of [0, 6]) {
  const x = SPOT.x + Math.cos(a) * r, z = SPOT.z + Math.sin(a) * r;
  assert.ok(D.surfSet.d(x, z) < -0.5 && D.waterSet.d(x, z) < 0, `spot off the water at ${x},${z}`);
}
for (const p of Object.values(D.portals)) assert.ok(Math.hypot(p.x - SPOT.x, p.z - SPOT.z) > 12, 'too close to ' + p.link);
assert.ok(D.walk.d(LAUNCH.x, LAUNCH.z) < 0);

// eligibility
for (const [k, it] of Object.entries(ITEMS)) {
  if (it.key || it.tm || it.hm || it.sellOnly) assert.ok(!eligible(k), k);
  else assert.ok(eligible(k), `${k} should be eligible`);
}
for (const k of ['parcel', 'ticket', 'hm_surf', 'tm_psychic', 'helix', 'nugget', 'nope', 'toString']) assert.ok(!eligible(k), k);

// story
const man = story.NPCS.find((n) => n.id === OLDMAN.id), mon = story.NPCS.find((n) => n.id === SPOT.id), cache = story.NPCS.find((n) => n.id === SPOT.cache);
// The maps mark only people, pickups and trainers.
for (const n of [mon, cache]) assert.ok(['mon', 'none'].includes(n.prop) && !n.look && !n.trainer && !n.trigger, n.id + ' would show on the map');
assert.deepEqual(Object.keys(onMap), ['missingnoOnMap']);
assert.ok(!D.places.some((p) => Math.hypot(p.at[0] - SPOT.x, p.at[1] - SPOT.z) < 12));

let answer = true, result = true, fights = 0, pickWith = (ids) => ids[0];
globalThis.__story.choose = (opts, o) => (o.ask ? answer : opts[0].value);
const noop = () => {};
Object.assign(G, { player: { x: 0, z: 0 }, cam: { yaw: 0 }, npcs: [], refreshHud: noop, refreshNpcs: noop, save: saveGame, celebrate: null, autoDialog: false,
  fight: async (o) => { fights++; assert.equal(o.foes[0].id, MISSINGNO); assert.equal(o.foes[0].lv, LEVEL); return result; } });
stage.pick = async (ids) => pickWith(ids);
const fresh = (bag = { potion: 3 }) => { G.S = newState(); G.S.bag = { ...bag }; Object.assign(G.S.flags, { mom: 1, oakmet: 1, rival1: 1, parcel: 1 }); G.S.starter = 'squirtle'; G.area = { id: 'world' }; return G.S; };

fresh();
await man.talk();
assert.ok(!G.S.flags[FLAGS.met], 'no lesson before the Pokédex');
assert.equal(trigger('world', OLDMAN), null);
G.S.flags.dex = 1;
assert.equal(trigger('world', OLDMAN), null, 'the old man must not trigger by himself');
assert.ok(!mon.when());
assert.equal(onMap.missingnoOnMap(AREA).length, 0);
G.area = { id: AREA, camp: D };
assert.equal(missingnoTrigger(AREA, SPOT), null);
answer = false; await man.talk(); answer = true; // declining the demo still counts
assert.ok(lurking() && mon.when());
assert.equal(onMap.missingnoOnMap(AREA)[0][0][0], MISSINGNO);
assert.ok(JSON.parse(store['pokemon-red-3d-save-v1']).flags[FLAGS.met]);
G.S.flags.ending = 1;
assert.match(campaignObjective().side || '', /east pier/);

await trigger(AREA, LAUNCH)();
assert.ok(G.S.flags[FLAGS.spotted]);
G.npcs = [mon]; rearm();
for (const r of ['run', false]) {
  result = r; rearm();
  const h = missingnoTrigger(AREA, SPOT); assert.ok(h);
  await h();
  assert.ok(lurking() && mon.when() && !owed(), `${r} should leave it in place`);
  assert.equal(missingnoTrigger(AREA, SPOT), null, 'no immediate retrigger');
}
assert.equal(fights, 2);

// win, dismiss, reload, then choose
result = true; pickWith = () => null;
await mon.talk();
assert.ok(owed() && !mon.when() && cache.when());
G.S = loadGame();
assert.ok(owed(), 'pending reward survives a reload');
assert.match(campaignObjective().side, /infinite/);
assert.equal(choices().length, 5);
assert.ok(choices().includes('potion') && choices().every(eligible));
assert.ok(!makeInfinite('hm_surf'));
pickWith = () => 'rarecandy';
await cache.talk();
assert.deepEqual(infinite(), ['rarecandy']);
assert.equal(count('rarecandy'), 1);
assert.ok(!mon.when() && !cache.when() && !owed());
assert.equal(await claimReward(), null);
assert.ok(!makeInfinite('potion'), 'only one choice');

// catch path and repeated use
fresh({ potion: 2, pokeball: 5, ticket: 1, hm_surf: 1, tm_psychic: 1, nugget: 1 });
G.S.flags[FLAGS.met] = 1; G.area = { id: AREA, camp: D };
assert.ok(!choices().some((k) => ['ticket', 'hm_surf', 'tm_psychic', 'nugget'].includes(k)));
result = 'caught'; pickWith = () => 'potion';
await mon.talk();
assert.deepEqual(infinite(), ['potion']);
G.S = loadGame();
const m = makeMon('pikachu', 30);
for (let i = 0; i < 10; i++) { m.hp = 1; give('potion', -1); assert.ok(useItem(m, 'potion')); assert.equal(count('potion'), 2); }
give('pokeball', -1); assert.equal(count('pokeball'), 4);
delete G.S.bag.potion; keepInfinite(); assert.equal(count('potion'), 1);

// Antidote
fresh({ antidote: 2 }); G.S.flags[FLAGS.beaten] = 1;
assert.ok(eligible('antidote') && choices().includes('antidote') && makeInfinite('antidote'));
for (let i = 0; i < 3; i++) { m.status = 'psn'; give('antidote', -1); assert.ok(useItem(m, 'antidote')); assert.ok(!m.status && count('antidote') === 2); }
m.status = 'par'; assert.equal(useItem(m, 'antidote'), null);

// autopilot takes the first choice
fresh(); G.S.flags[FLAGS.beaten] = 1; G.autoDialog = true;
assert.equal(await claimReward(), 'potion');
G.autoDialog = false;

// respawning, again and again, until nothing is left
fresh({ potion: 2 }); G.S.flags.dex = 1; G.S.flags[FLAGS.met] = 1;
const total = remaining().length;
assert.ok(total > 10);
pickWith = (ids) => { assert.ok(ids.length && ids.every((k) => !isInfinite(k))); return ids[0]; };
for (let i = 1; i <= total; i++) {
  result = i % 2 ? true : 'caught';
  assert.ok(mon.when()); await mon.talk();
  assert.ok(!mon.when() && wins() === i && infinite().length === i);
  G.S = loadGame();
  for (const k of infinite()) { const n = count(k); give(k, -1); assert.equal(count(k), n, k); }
  answer = false; await man.talk(); answer = true;
  assert.ok(mon.when() && lurking(), 'respawns after win ' + i);
  assert.equal(onMap.missingnoOnMap(AREA).length, 1);
}
assert.ok(exhausted() && !choices().length);
pickWith = () => { throw new Error('picker opened with nothing left'); };
await mon.talk();
assert.ok(!mon.when() && !owed() && !cache.when() && wins() === total + 1);
assert.equal(await claimReward(), null);
await man.talk(); assert.ok(mon.when(), 'still respawns with nothing left');

// an unclaimed reward survives a respawn and stacks
fresh(); G.S.flags.dex = 1; G.S.flags[FLAGS.met] = 1;
result = true; pickWith = () => null;
await mon.talk(); await man.talk();
assert.ok(mon.when() && pending() === 1 && !cache.when());
await mon.talk();
assert.ok(pending() === 2 && cache.when());
G.S = loadGame(); assert.equal(pending(), 2);
pickWith = (ids) => ids[0];
await man.talk();
assert.ok(mon.when() && !owed() && infinite().length === 2);

// saves from when MissingNo. was a one-time encounter
fresh({ masterball: 1, potion: 3 });
Object.assign(G.S.flags, { dex: 1, mno_met: 1, mno_spotted: 1, mno_faced: 1, mno_beaten: 1, mno_item: 'masterball' });
saveGame(); G.S = loadGame();
assert.ok(!mon.when() && !owed() && wins() === 1 && isInfinite('masterball'));
give('masterball', -1); assert.equal(count('masterball'), 1);
await man.talk(); assert.ok(mon.when());
await mon.talk();
assert.deepEqual(infinite(), ['masterball', 'potion']);
assert.ok(G.S.flags.mno_item === 'masterball' && wins() === 2);
fresh(); Object.assign(G.S.flags, { dex: 1, mno_met: 1, mno_beaten: 1 });
pickWith = () => null; await man.talk();
assert.ok(mon.when() && pending() === 1, 'an old unclaimed reward carries over');

// older saves
for (const f of (process.env.SAVES || '').split(',').filter(Boolean)) {
  store['pokemon-red-3d-save-v1'] = fs.readFileSync(f, 'utf8');
  G.S = loadGame(); assert.ok(G.S, f);
  assert.ok(!lurking() && !owed() && !infinite().length);
  const k = Object.keys(G.S.bag).find(eligible);
  if (k) { const n = count(k); give(k, -1); assert.equal(count(k), n - 1); }
  G.area = { id: 'world' }; G.npcs = [];
  if (G.S.flags.dex) { await man.talk(); assert.ok(lurking(), f); }
}
console.log('ok: missingno');
