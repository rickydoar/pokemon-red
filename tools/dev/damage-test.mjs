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
  { name: 'Boss battle, both sides use Surge', id: 'blastoise', lv: 60, move: 'headbutt', surge: true, trainer: { name: 'Leader Misty', look: 'misty', boss: true, smart: 0.55, surge: true } },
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
    // A boss's gauge starts at 40 and gains 25 a turn, so it Surges on turn 4 and never again. Other trainers never do.
    const surgesOver = async (c, n) => {
      await open({ ...c, surge: false });
      const gauges = [await ev(() => DBG.G.battle.foeSurge)], at = [];
      for (let i = 1; i <= n; i++) {
        await ev(() => { const B = DBG.G.battle; for (const s of [B.P, B.E]) s.b.m.hp = s.b.m.stats.hp; });
        if ((await turn(false)).some((h) => h.side === 'opponent' && h.surge)) at.push(i);
        gauges.push(await ev(() => DBG.G.battle.foeSurge));
      }
      await close(); return { gauges, at };
    };
    const boss = await surgesOver(CASES[4], 8);
    check(boss.at.join() === '4' && boss.gauges.join() === '40,65,90,100,-1,-1,-1,-1,-1', 'a boss uses Surge once, on turn 4', boss);
    const plain = await surgesOver(CASES[2], 5);
    check(!plain.at.length, 'an ordinary trainer never uses Surge', plain);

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
