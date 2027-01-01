// Declines, then accepts Zapdos' challenge and flees, all by touch.
//   node tools/dev/touch.mjs '?debug' /tmp/lt tools/dev/legendaries-touch.mjs [--w 844 --h 390]
export default async (t) => {
  await t.step(0.5);
  await t.eval(() => { DBG.G.noEnc = true; DBG.stage('silph', { area: 'powerplant', x: 22, z: -42.5, party: [['jolteon', 70]] }); });
  t.check(await t.until(() => DBG.G.area?.id === 'powerplant' && DBG.G.npcs.some((n) => n.id === 'lav_zapdos')), 'Zapdos waits in the Power Plant');
  await t.step(1.5);
  await t.eval(() => { DBG.tp(22, -42.5, 0); DBG.G.player.yaw = Math.PI; });
  await t.step(0.8);
  const here = () => t.eval(() => DBG.G.npcs.some((n) => n.id === 'lav_zapdos'));
  const next = async () => { await t.until(() => !!DBG.topUI(), 10); await t.step(0.3); await t.tap('.dialog'); await t.step(0.1); await t.tap('.dialog'); await t.step(0.3); };
  const ask = async () => {
    t.check(await t.eval(() => DBG.G.target?.id) === 'lav_zapdos', 'Zapdos in reach');
    await t.tap('[data-t=act]'); await next();
    t.check(await t.until(() => !!document.querySelector('.choice button'), 5), 'prompt opens');
    await t.sleep(400);
  };
  await ask();
  await t.shot('prompt');
  const bad = await t.audit('.choice'); t.check(!bad.length, 'prompt buttons fit', bad.length ? bad : '');
  await t.tap('.choice button[data-i="1"]');
  t.check(await t.until(() => !DBG.G.busy, 5) && await here(), 'declining keeps Zapdos');
  await t.step(0.5);
  await ask();
  await t.tap('.choice button[data-i="0"]');
  t.check(await t.until(() => !!document.querySelector('.cmds [data-i="run"]'), 40), 'battle starts');
  await t.eval(() => { DBG.G.battle.runs = 5; });
  await t.sleep(400); await t.tap('.cmds [data-i="run"]');
  t.check(await t.until(() => !DBG.G.battle && !!DBG.topUI(), 20), 'fled the battle');
  await t.step(2.5); await t.shot('farewell');
  await t.tap('.dialog');
  t.check(await t.until(() => !DBG.G.busy, 5) && !(await here()) && await t.eval(() => DBG.G.S.flags.lav_zapdos) === 'fled', 'Zapdos is gone');
};
