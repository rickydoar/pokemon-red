// usage: node tools/dev/balance-sim.mjs [exp|money|boss|e4|<boss id>] [--n 200] [--lv 0] [--size 6] [--guide]
// Measures progression through the later campaign without a browser:
//   exp    levels light, normal and thorough players reach before each boss
//   money  prize money earned per chapter
//   boss   win rates against each boss for the three starters, at the normal player's level
//   e4     the Elite Four and Champion in one run
// --lv shifts the test team's level, --size sets its size, --guide tests one level under each boss's ace.
import { loadStory } from './campaign-story.mjs';
import { fight } from './battle-sim.mjs';
import { rand, randi, pick } from '../../src/core.js';
import { DEX, MOVES, ITEMS, makeMon, mkMove, movesAt, expGain, expFor, addExp, useItem, healMon } from '../../src/data.js';
import { canLearn } from '../../src/compat.js';
import { pickMoves } from '../../src/campaign/data/moveset.js';
import { AREAS, ZONES } from '../../src/campaign/registry.js';
import { STEPS } from '../../src/campaign/world.js';
import { floorsOf } from '../../src/campaign/dungeons/floors.js';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : +args.splice(i, 2)[1]; };
const SIZE = opt('--size', 0), N = opt('--n', 200), SHIFT = opt('--lv', 0), GUIDE = args.includes('--guide'), what = args.find((a) => !a.startsWith('--')) || 'all';
const STARTERS = ['bulbasaur', 'charmander', 'squirtle'];
const story = await loadStory();

// The route in story order. Each leg: areas whose trainers are met, wild fights [zone or area:surf, count], then a boss.
// `side` areas are optional detours; `quiz` trainers only fight after a wrong answer.
const ROUTE = [
  { areas: ['k_route5', 'ssanne'], wild: [['route5', 3], ['route6', 3]], boss: 'verm_rival' },
  { areas: ['verm_gym'], side: ['k_vermilion', 'diglett'], wild: [['route11', 3], ['diglett', 3]], boss: 'surge' },
  { areas: ['k_route9', ...floorsOf('rocktunnel'), 'tower_1f'], wild: [['lav_route9', 4], ['route10', 2], ['rocktunnel', 3], ['rocktunnel_b1', 1.5]], boss: 'lav_rival' },
  { areas: [...floorsOf('tower').slice(1, 6), 'k_celadon', 'cel_gym'], wild: [['tower_3f', 1], ['tower_4f', 1], ['lav_tower2', 1.5], ['tower_6f', 1], ['route7', 2], ['cel_route7', 3]], boss: 'erika' },
  { areas: ['gamecorner', ...floorsOf('hideout')], boss: 'cel_giovanni' },
  { areas: ['tower3'], wild: [['tower_4f', 1], ['lav_tower2', 1], ['tower_6f', 1]], foes: [['marowak', 30], ['snorlax', 30]] },
  { areas: ['k_route12', 'fuch_gym'], side: ['k_cycling'], wild: [['fuch_r12', 2], ['fuch_r13', 3], ['fuch_r15', 3], ['fuch_saf_c', 3], ['fuch_saf_e', 3], ['fuch_saf_n', 3], ['fuch_saf_w', 3]], boss: 'koga' },
  { areas: ['k_saffron', ...floorsOf('silph').slice(0, 7)], side: ['dojo', 'powerplant'], wild: [['saffron', 2]], boss: 'saff_rival' },
  { areas: floorsOf('silph').slice(7), boss: 'saff_giovanni' },
  { areas: ['saff_gym'], boss: 'sabrina' },
  { areas: ['k_sea', ...floorsOf('mansion')], quiz: ['cin_gym'], side: floorsOf('seafoam'), wild: [['k_sea:surf', 4], ['cinnabar', 3], ['mansion1', 2], ['mansion_2f', 1.5], ['mansion_3f', 1.5], ['mansion2', 2]], boss: 'blaine' },
  { areas: ['vir_gym'], wild: [['cinnabar', 2]], boss: 'giovanni' },
  { boss: 'lg_rival23' },
  { areas: ['k_route23', ...floorsOf('victoryroad')], wild: [['lg_r23gate', 2], ['lg_r23climb', 3], ['lg_vr_low', 2], ['lg_vr_deep', 2], ['victoryroad_2f', 1.5], ['victoryroad_3f', 1.5]], boss: 'lorelei' },
  { boss: 'bruno' }, { boss: 'agatha' }, { boss: 'lance' }, { boss: 'lg_champ' },
];
const E4 = ['lorelei', 'bruno', 'agatha', 'lance', 'lg_champ'];
// Share of optional and detour trainers fought, a multiplier on wild fights, and the lead's level after the first chapter.
const STYLES = { light: { main: 0.5, side: 0, wild: 0.5, start: 22 }, normal: { main: 0.8, side: 0.35, wild: 1, start: 23 }, thorough: { main: 1, side: 1, wild: 1.6, start: 24 } };

const trainers = story.NPCS.filter((n) => n.trainer && AREAS[n.area]);
const bosses = {};
for (const s of STARTERS) {
  const r = await story.explore(s);
  bosses[s] = Object.fromEntries(r.fights.filter((f) => f.tr?.boss && !f.post).map((f) => [f.id, f]));
}
for (const l of ROUTE) if (l.boss && !bosses.charmander[l.boss]) throw new Error('boss not found: ' + l.boss);
const covered = new Set([...floorsOf('ceruleancave'), ...ROUTE.flatMap((l) => [...(l.areas || []), ...(l.side || []), ...(l.quiz || [])])]);
for (const a of new Set(trainers.map((n) => n.area))) if (!covered.has(a)) console.warn(`trainers in ${a} are not on the route`);

const table = (k) => {
  const t = k.endsWith(':surf') ? AREAS[k.split(':')[0]].surfEnc : ZONES[k]?.enc || AREAS[k]?.zoneList.find((z) => z.enc)?.enc || AREAS[k]?.patches.find((p) => p.table)?.table.enc;
  if (!t) throw new Error('no encounters for ' + k);
  return t;
};
const roll = (t) => { let r = rand(0, t.reduce((s, e) => s + e[3], 0)); for (const e of t) if ((r -= e[3]) <= 0) return [e[0], randi(e[1], e[2])]; return [t[0][0], t[0][1]]; };
const count = (n) => Math.floor(n) + (rand() < n % 1 ? 1 : 0);

// ---------- teams ----------
// Plausible catches along the way: [base species, joins at level, stone evolution and the level it is used at].
const MATES = [['pidgey', 0], ['spearow', 0], ['rattata', 0], ['geodude', 0], ['abra', 0], ['mankey', 0], ['nidoran', 0], ['butterfree', 0], ['sandshrew', 0], ['psyduck', 0], ['magikarp', 0], ['oddish', 0], ['pikachu', 0],
  ['growlithe', 22], ['magnemite', 22], ['drowzee', 22], ['slowpoke', 22], ['machop', 25], ['ponyta', 25], ['gastly', 26], ['cubone', 26], ['exeggcute', 27], ['snorlax', 31], ['rhyhorn', 33], ['lapras', 38]];
// Players tend to cover what their starter can't handle.
const COVER = { bulbasaur: ['growlithe', 'ponyta', 'psyduck', 'magikarp', 'spearow'], charmander: ['psyduck', 'magikarp', 'slowpoke', 'oddish', 'geodude'], squirtle: ['oddish', 'exeggcute', 'pikachu', 'magnemite', 'growlithe'] };
const STONE_AT = { pikachu: 26, growlithe: 32, gloom: 32, exeggcute: 34, nidorina: 30 };
function form(id, lv) {
  for (;;) {
    const e = DEX[id].evo; if (!e) return id;
    if (typeof e[0] === 'number' ? lv >= e[0] : lv >= (STONE_AT[id] ?? 999)) id = e[1]; else return id;
  }
}
const line = (id, lv) => { const out = [id]; while (out[out.length - 1] !== form(id, lv)) out.push(DEX[out[out.length - 1]].evo[1]); return out; };
const tmsAt = (lv) => ['rocktomb', 'waterpulse', ...STEPS.filter((s) => s.lv < lv).flatMap((s) => (s.items || []).map((i) => ITEMS[i].tm).filter(Boolean)), ...(lv >= 52 ? ['icebeam'] : [])];
function movesFor(base, lv, tms = true) {
  const L = line(base, lv), id = L[L.length - 1], list = [];
  for (const f of L) for (const [l, m] of DEX[f].learn) if (l <= lv && canLearn(id, m) && !list.includes(m)) list.push(m);
  if (tms) for (const m of tmsAt(lv)) if (canLearn(id, m) && !list.includes(m) && rand() < 0.6) list.push(m);
  return list.length > 4 ? pickMoves(DEX[id], list, MOVES) : movesAt(id, lv);
}
const member = (base, lv, iv) => makeMon(form(base, lv), lv, { iv, shiny: false, moves: movesFor(base, lv) });
function team(starter, lv, size = SIZE || (lv < 26 ? 5 : 6)) {
  const pool = MATES.filter(([, at]) => at <= lv).map(([id]) => id), mates = [pick(COVER[starter].filter((id) => pool.includes(id)))];
  while (mates.length < size - 1) { const id = pick(pool); if (!mates.includes(id)) mates.push(id); }
  return [member(starter, lv + 1, 31), ...mates.map((id) => member(id, lv - randi(0, 2)))];
}

// ---------- exp ----------
function journey(style) {
  const st = STYLES[style], party = [0, 1, 2, 3, 4].map((i) => makeMon('raticate', st.start - (i ? 1 + (i % 2) : 0), { iv: 15, shiny: false }));
  const out = []; let money = 0, kos = 0;
  const ko = ([id, lv], tr) => {
    const a = rand() < 0.4 ? 0 : randi(1, party.length - 1);
    party.forEach((m, i) => addExp(m, expGain({ id, lv }, m, tr, i === a))); kos++;
  };
  const beat = (n) => { n.team.forEach((f) => ko(f, true)); money += n.prize || Math.max(...n.team.map((t) => t[1])) * 60; };
  for (const l of ROUTE) {
    for (const [k, n] of l.wild || []) for (let i = count(n * st.wild); i > 0; i--) ko(roll(table(k)), false);
    for (const f of l.foes || []) ko(f, false);
    for (const n of trainers) {
      if (l.areas?.includes(n.area) && (n.guard || rand() < st.main)) beat(n);
      else if (l.side?.includes(n.area) && rand() < st.side) beat(n);
      else if (l.quiz?.includes(n.area) && rand() < 0.3) beat(n);
    }
    if (l.boss === 'lav_rival') party.push(makeMon('raticate', party[1].lv - 3, { iv: 15, shiny: false }));
    if (!l.boss) continue;
    const b = bosses.charmander[l.boss];
    out.push({ boss: l.boss, lead: party[0].lv, avg: party.reduce((s, m) => s + m.lv, 0) / party.length, ace: Math.max(...b.team.map((t) => t[1])), money, kos });
    b.team.forEach((f) => ko(f, true)); money += b.tr.prize;
  }
  return out;
}
function curve(style, runs = 40) {
  const all = Array.from({ length: runs }, () => journey(style));
  return all[0].map((r, i) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, typeof v === 'number' ? all.reduce((s, a) => s + a[i][k], 0) / runs : v])));
}

const pad = (s, n) => String(s).padEnd(n), f1 = (v) => v.toFixed(1), pct = (v) => String(Math.round(v * 100)).padStart(3) + '%';
const label = (id) => { const b = bosses.charmander[id]; return b.tr.look === 'blue' ? `Rival (${b.area})` : b.tr.leader || b.spec?.s.tr?.elite ? b.name : `${b.name} (${b.area})`; };

if (what === 'all' || what === 'exp') {
  const C = Object.fromEntries(Object.keys(STYLES).map((s) => [s, curve(s)]));
  console.log('Team level before each boss (average of the party)\n' + pad('boss', 32) + ' ace  light normal thorough  lead  KOs');
  C.normal.forEach((r, i) => console.log(pad(label(r.boss), 32), pad(r.ace, 4), pad(f1(C.light[i].avg), 5), pad(f1(r.avg), 6), pad(f1(C.thorough[i].avg), 8), pad(f1(r.lead), 5), Math.round(r.kos)));
  console.log('Wild fights per level at equal level:', [25, 35, 45, 55, 65].map((lv) => `${lv}: ${f1((expFor(lv + 1) - expFor(lv)) / expGain({ id: 'graveler', lv }, { lv }, false, true))}`).join('  '));
}

// ---------- money ----------
if (what === 'all' || what === 'money') {
  console.log('\nPrize money per chapter (all trainers and bosses)');
  const ch = {};
  for (const n of trainers) { const c = (ch[AREAS[n.area].chapter] ||= { n: 0, t: 0, b: 0, f: 0 }); c.n++; c.t += n.prize || Math.max(...n.team.map((t) => t[1])) * 60; }
  for (const b of Object.values(bosses.charmander)) ch[AREAS[b.area].chapter].b += b.tr.prize;
  for (const D of Object.values(AREAS)) for (const f of D.finds) if (ch[D.chapter] && ITEMS[f.item].sellOnly) ch[D.chapter].f += ITEMS[f.item].price * (f.n || 1);
  let sum = 0;
  for (const [c, v] of Object.entries(ch)) { sum += v.t + v.b + v.f; console.log(pad(c, 10), `${v.n} trainers ${pad(v.t, 6)} bosses ${pad(v.b, 6)} nuggets ${pad(v.f, 5)} total ${sum}`); }
}

// ---------- bosses ----------
const bagFor = (lv) => (lv < 25 ? { superpotion: 3 } : lv < 45 ? { hyperpotion: 3 } : { hyperpotion: 3, revive: 1 });
function rate(starter, id, lv, items, size) {
  const b = bosses[starter][id]; let w = 0, k = 0;
  for (let i = 0; i < N; i++) { const r = fight({ party: team(starter, lv, size), bag: items ? bagFor(lv) : {}, surge: rand(20, 80), lead: rand() < 0.3 }, b.team, b.tr); w += r.win; k += r.kos; }
  return { w: w / N, k: k / N };
}
function gauntlet(starter, lv, bag) {
  let w = 0; const fell = {};
  for (let i = 0; i < N; i++) {
    const party = team(starter, lv), base = new Map(party.map((m) => [m, m.id]));
    const S = { party, bag: { ...bag }, surge: 50, lead: false, exp: (m) => { m.moves = movesFor(base.get(m), m.lv).map(mkMove); } };
    let ok = true;
    for (const id of E4) {
      const b = bosses[starter][id];
      if (!party.some((m) => m.hp > 0) || !fight(S, b.team, b.tr).win) { ok = false; fell[id] = (fell[id] || 0) + 1; break; }
      if (b.spec?.s.heal) party.forEach(healMon);
      else for (const m of party) {
        // patch up between rooms
        const has = (k) => Object.keys(S.bag).find((q) => S.bag[q] > 0 && ITEMS[q][k]), rev = has('revive');
        if (m.hp <= 0 && rev) { S.bag[rev]--; useItem(m, rev); }
        const pot = has('heal'); if (m.hp > 0 && m.hp < m.stats.hp * 0.6 && pot) { S.bag[pot]--; useItem(m, pot); }
      }
    }
    w += ok;
  }
  return { w: w / N, fell };
}
if (!['all', 'exp', 'money', 'boss', 'e4'].includes(what) && !bosses.charmander[what]) throw new Error(`unknown mode ${what}; bosses: ${Object.keys(bosses.charmander).join(' ')}`);
if (what === 'all' || what === 'boss' || bosses.charmander[what] || what === 'e4') {
  const C = Object.fromEntries(curve('normal').map((r) => [r.boss, r]));
  if (what !== 'e4') {
    console.log(`\nWin rate at the expected level, ${N} fights each. Per starter: no items / with a few potions / 4 members 3 levels lower (KOs taken)`);
    console.log(pad('boss', 32) + 'lv  ' + STARTERS.map((s) => pad(s, 26)).join(''));
  }
  const legs = [...ROUTE.filter((l) => l.boss), { boss: 'saff_master' }];
  if (what !== 'e4') for (const l of legs) {
    if (bosses.charmander[what] && what !== l.boss) continue;
    const lv = (GUIDE ? Math.max(...bosses.charmander[l.boss].team.map((t) => t[1])) - 1 : Math.round((C[l.boss] || C.saff_rival).avg)) + SHIFT;
    console.log(pad(label(l.boss), 32) + pad(lv, 4) + STARTERS.map((s) => { const a = rate(s, l.boss, lv, false), b = rate(s, l.boss, lv, true), c = rate(s, l.boss, lv - 3, false, 4); return pad(`${pct(a.w)} /${pct(b.w)} /${pct(c.w)} (${f1(a.k)})`, 26); }).join(''));
  }
  if (what === 'all' || what === 'boss' || what === 'e4') {
    const lv = (GUIDE ? 51 : Math.round(C.lorelei.avg)) + SHIFT;
    console.log(`\nElite Four and Champion in one run from level ${lv} (wins, then % lost at each member)`);
    for (const [name, bag] of [['no items', {}], ['5 hyper potions, 2 revives', { hyperpotion: 5, revive: 2 }], ['10 hyper potions, 5 revives', { hyperpotion: 10, revive: 5 }]])
      console.log(pad(name, 32) + STARTERS.map((s) => { const r = gauntlet(s, lv, bag); return pad(`${s} ${pct(r.w)} ${Object.entries(r.fell).map(([k, v]) => k + ':' + Math.max(1, Math.round((v / N) * 100))).join(' ')}`, 56); }).join(''));
  }
}
