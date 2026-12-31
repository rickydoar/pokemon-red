// Checks that battle damage doesn't depend on which side attacks. Two identical Pokémon trade the same
// move through the normal battle menu, with the random roll held fixed, and must deal the same damage.
// node tools/dev/shot.mjs '?debug' /tmp/out tools/dev/damage-test.mjs --w 480 --h 270
// LIVE=1 plays the full animations and prints what the battle shows.
import { enter } from './game.mjs';

const LIVE = !!process.env.LIVE;
const CASES = [
  { name: 'Wild battle', id: 'snorlax', lv: 50, move: 'headbutt' },
  { name: 'Trainer battle before any badge', id: 'squirtle', lv: 12, move: 'tackle', badges: [], trainer: { name: 'Lass Maren', look: 'lass' } },
  { name: 'Trainer battle after two badges', id: 'snorlax', lv: 50, move: 'headbutt', trainer: { name: 'Lass Maren', look: 'lass' } },
  { name: 'Boss battle', id: 'blastoise', lv: 60, move: 'headbutt', trainer: { name: 'Leader Misty', look: 'misty', boss: true, smart: 0.55 } },
  { name: 'Boss battle, both sides use Surge', id: 'blastoise', lv: 60, move: 'headbutt', surge: true, trainer: { name: 'Leader Misty', look: 'misty', boss: true, smart: 0.55 } },
];

export default async (api) => {
  const { eval: ev, page } = api, fails = [];
  const check = (ok, what, info) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${ok ? '' : ' ' + JSON.stringify(info)}`); if (!ok) fails.push(what); };
  await enter(api, { x: -6, z: 106, party: [['squirtle', 20]] });
  await ev((live) => {
    const G = DBG.G, real = Math.random;
    G.autoDialog = true;
    if (!live) { DBG.clock.skip = true; G.noRender = true; }
    const T = (window.T = { real, hits: [] });
    T.until = async (f) => { for (let i = 0; i < 3000 && !f(); i++) { await DBG.adv(0.05); if (i % 20 === 0) await new Promise((r) => setTimeout(r, 5)); } if (!f()) throw new Error('timed out: ' + (G.log || []).slice(-3).join(' / ')); };
    T.menu = () => T.until(() => DBG.topUI()?.bmenu && DBG.topUI().page === 'root');
    T.watch = (B) => {
      const use = B.useMove.bind(B), hurt = B.hurt.bind(B);
      let cur = null;
      B.hurt = (s, d, cls) => { const dealt = hurt(s, d, cls); if (cur) cur.dmg = dealt; return dealt; };
      B.useMove = async (A, D, a) => {
        const from = G.log?.length || 0; cur = { side: A.mine ? 'player' : 'opponent', dmg: 0, surge: !!a.surge };
        Math.random = () => 0.5;
        try { await use(A, D, a); } finally { Math.random = real; }
        cur.line = G.log.slice(from).find((l) => l.includes(' used '));
        T.hits.push(cur); cur = null;
      };
    };
  }, LIVE);

  const turn = async (surge) => {
    await ev(() => { T.hits = []; });
    const press = async (sel) => { if (LIVE) await page.click(sel); else await ev((s) => document.querySelector(s).click(), sel); await api.step(0.1); };
    await press(surge ? '.bmenu [data-i=surge]' : '.bmenu [data-i=fight]');
    await press('.bmenu .mv[data-i="0"]');
    return ev(async () => { await T.menu(); return T.hits; });
  };
  const open = (c) => ev(async (c) => {
    const G = DBG.G, make = () => DBG.makeMon(c.id, c.lv, { iv: 20, shiny: false, moves: [c.move] });
    G.S.badges = c.badges || ['boulder', 'cascade']; G.S.party = [make()]; G.S.surge = c.surge ? 100 : 0;
    DBG.fight({ foes: [make()], trainer: c.trainer, biome: 'meadow', noWhiteout: true });
    await T.until(() => G.battle); T.watch(G.battle); await T.menu();
    if (c.surge) G.battle.foeSurge = 100;
    return G.S.party[0].stats.hp;
  }, c);
  const close = () => ev(async () => {
    const G = DBG.G; G.S.party[0].hp = G.S.party[0].stats.hp;
    G.battle.E.b.m.hp = 1; G.S.surge = 100; G.battle.foeSurge = 0;
    document.querySelector('.bmenu [data-i=surge]').click(); document.querySelector('.bmenu .mv[data-i="0"]').click();
    const skip = DBG.clock.skip; DBG.clock.skip = true;
    await T.until(() => !G.busy); DBG.clock.skip = skip;
  });

  for (const c of CASES) {
    const hp = await open(c), hits = await turn(c.surge);
    const p = hits.find((h) => h.side === 'player'), e = hits.find((h) => h.side === 'opponent');
    if (LIVE) console.log(`\n${c.name}: two ${c.id} at Lv ${c.lv}, ${hp} HP each`);
    for (const h of hits) console.log(`  ${h.side.padEnd(8)} ${h.line} -${h.dmg} HP`);
    check(p && e && p.dmg > 0 && p.dmg === e.dmg && p.surge === !!c.surge && e.surge === !!c.surge, `${c.name}: same damage on both sides`, hits);
    await close();
  }

  if (!LIVE) {
    // Both gauges fill alike and the opponent can Surge more than once.
    await open(CASES[2]);
    await ev(() => { DBG.G.battle.foeSurge = 0; });
    let same = true, surges = 0;
    for (let i = 0; i < 8; i++) {
      const full = await ev(() => { const B = DBG.G.battle; for (const s of [B.P, B.E]) s.b.m.hp = s.b.m.stats.hp; return DBG.G.S.surge >= 100; });
      const hits = await turn(full); surges += hits.filter((h) => h.side === 'opponent' && h.surge).length;
      same &&= hits[0].surge === hits[1].surge && (await ev(() => DBG.G.S.surge === DBG.G.battle.foeSurge));
    }
    check(same && surges >= 2, 'an opposing trainer builds and spends Surge like the player', { same, surges });
    await close();

    // Trainer teams roll their individual values like any other Pokémon.
    const ivs = await ev(async () => {
      const G = DBG.G; G.autoBattle = true; G.S.party = [DBG.makeMon('mewtwo', 100, { shiny: false })];
      DBG.fight({ team: Array.from({ length: 6 }, () => ['pidgey', 5]), trainer: { name: 'Lass Maren', look: 'lass' }, biome: 'meadow' });
      await T.until(() => G.battle); const ivs = G.battle.foes.flatMap((m) => m.iv);
      await T.until(() => !G.busy); G.autoBattle = false; return ivs;
    });
    check(new Set(ivs).size > 5, 'trainer teams roll individual values normally', ivs);
  }
  const err = await ev(() => DBG.G.errors);
  check(!err, 'no game errors', err);
  if (fails.length) throw new Error(`${fails.length} damage checks failed`);
  console.log('All damage checks passed.');
};
