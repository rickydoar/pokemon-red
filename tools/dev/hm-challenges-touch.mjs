// Plays the HM challenges by touch: node tools/dev/touch.mjs '?debug' /tmp/hmt tools/dev/hm-challenges-touch.mjs [--w 844 --h 390]
export default async function (t) {
  const { eval: ev, check } = t;
  const clear = async () => {
    for (let i = 0; i < 60; i++) {
      const k = await ev(() => { const h = DBG.topUI(); return !DBG.G.busy ? 'free' : !h ? 'wait' : h.opts ? 'choice' : 'say'; });
      if (k === 'free') return;
      if (k === 'choice') await t.tap('.choice button');
      else if (k === 'say') await ev(() => { DBG.topUI().advance(); DBG.topUI()?.advance?.(); });
      await t.step(0.3);
    }
  };
  const go = async (area, pick) => {
    await ev(async ([area, pick]) => {
      const G = DBG.G, S = G.campaign.hm.SITES[area]; G.autoDialog = true;
      await DBG.load(area);
      const [x, z, yaw] = (0, eval)(pick)(S);
      DBG.place(area, x, z, yaw); await DBG.adv(0.5);
      for (let i = 0; i < 200 && G.busy; i++) await DBG.adv(0.1);
      G.npcs.forEach((n) => (n.sight = 0)); G.autoDialog = false;
      await DBG.adv(1.5);
    }, [area, pick.toString()]);
  };
  await ev(() => { Object.assign(DBG.G, { noEnc: true, autoDialog: true }); DBG.stage('koga', { area: 'k_route12', x: -24, z: 50, flags: { hmc_pushed: 1, fuch_safari: 1, hmc_rift_met: 1 } }); DBG.give('hm_flash'); });
  check(await t.until(() => DBG.G.area?.id === 'k_route12', 30), 'enter route 12');
  await t.step(1); await clear();

  // Strength
  await go('k_route12', (S) => { const P = S.puzzles[0], [x, z] = P.pos(P.B.rocks[0]); return [x + P.cell, z, -Math.PI / 2]; });
  check((await t.audit('.hmhud')).length === 0, 'puzzle panel fits');
  await t.shot('touch-puzzle');
  const pushes = () => ev(() => DBG.G.area.hm.boards[0].hist.length);
  const pushed = async () => { for (let i = 0; i < 50 && (!(await pushes()) || (await ev(() => DBG.G.area.hm.boards[0].busy || DBG.G.busy))); i++) await t.step(0.1); await t.step(0.3); };
  await t.tap('.t-act'); await t.step(0.3); await clear();
  check(await ev(() => DBG.G.area.hm.boards[0].armed), 'tap arms Strength');
  check(await ev(() => !!DBG.G.campaign.hm.K.pusher.cur), 'a Pokémon comes out to push');
  await t.step(1);
  // push with the stick: screen left is west here
  const s = await t.at('.tstick', { strict: false });
  await t.down(1, s.x, s.y); await t.move(1, s.x - 20, s.y); await t.move(1, s.x - 50, s.y);
  for (let i = 0; i < 50 && !(await pushes()); i++) await t.step(0.1);
  await t.up(1); await pushed();
  check((await pushes()) === 1, 'stick pushes a boulder');
  await t.shot('touch-pushed');
  await t.tap('[data-hm=undo]'); await t.step(0.3);
  check((await pushes()) === 0, 'undo button');
  await ev(() => { DBG.G.player.yaw = -Math.PI / 2; }); await t.step(0.4);
  await t.tap('.t-act'); await t.step(0.2); await pushed();
  check((await pushes()) === 1, 'action button pushes a boulder');
  await t.tap('[data-hm=reset]'); await t.step(0.3); await clear();
  check((await pushes()) === 0, 'reset button');

  // Flash
  await go('hmc_grotto', () => [0, 20, Math.PI]);
  check((await t.audit('.hmhud')).length === 0, 'flash panel fits');
  await t.shot('touch-dark');
  await t.tap('[data-hm=flash]'); await t.step(0.3); await clear(); await t.step(2);
  check(await ev(() => DBG.G.campaign.hm.live.lit.has('hmc_grotto')), 'tap uses Flash');

  // Fly
  await go('k_safari', (S) => { const g = S.gaps[0]; return [g.a[0], g.a[1], g.yaw]; });
  await t.shot('touch-gap');
  await t.tap('.t-act'); await t.step(0.3); await t.tap('.choice button'); await t.step(2.4);
  await t.shot('touch-flight');
  await t.step(4); await clear();
  check(await ev(() => { const g = DBG.G.campaign.hm.SITES.k_safari.gaps[0], p = DBG.G.player; return Math.hypot(p.x - g.b[0], p.z - g.b[1]) < 2; }), 'tap flies across');

  // a board inside a dungeon
  await go('victoryroad_3f', (S) => { const P = S.puzzles[0], [x, z] = P.pos(P.B.rocks[2]); return [x, z + P.cell, Math.PI]; });
  check((await t.audit('.hmhud')).length === 0, 'dungeon puzzle panel fits');
  await t.tap('.t-act'); await t.step(0.3); await clear(); await t.step(1);
  await t.tap('.t-act'); await t.step(0.2); await pushed();
  check((await pushes()) === 1, 'action button pushes a boulder in Victory Road');
  await t.shot('touch-victory');

  // the boulder before the Fuchsia Gym
  await go('k_fuchsia', () => [-30, 27.8, Math.PI]);
  await t.shot('touch-gymrock');
  await t.tap('.t-act'); await t.step(0.3); await t.tap('.choice button');
  check(await t.until(() => !!DBG.G.S.flags.hmc_gymrock, 20), 'tap pushes the gym boulder aside');
  await clear();
}
