// The MissingNo. encounter and reward picker on a phone.
// node tools/dev/touch.mjs '?debug&low' /tmp/mno-touch tools/dev/missingno-touch.mjs [--w 844 --h 390]
export default async (t) => {
  const has = (s) => t.eval((s) => !!document.querySelector(s), s);
  const tap = async (s, w = 0.5) => { await t.tap(s); await t.step(w); await t.sleep(150); };
  const need = async (fn, what, max = 30) => { const ok = await t.until(fn, max); t.check(ok, what); if (!ok) throw new Error('gave up waiting: ' + what); };
  /** Taps through dialogue until `fn` holds or the script ends. */
  const through = async (fn = () => !DBG.G.busy) => {
    for (let i = 0; i < 150; i++) {
      if (await t.eval(fn)) return true;
      if (await t.eval(() => !!DBG.topUI()?.advance)) { await t.step(0.2); await t.tapXY(t.w / 2, t.h * 0.3); await t.step(0.15); await t.tapXY(t.w / 2, t.h * 0.3); }
      await t.step(0.25);
    }
    return t.eval(fn);
  };
  const stage = (o) => t.eval(async (o) => {
    DBG.G.noEnc = true; let done = false;
    DBG.stage('blaine', { party: [['raichu', 70, ['thunderbolt']]], ...o }).then(() => (done = true));
    for (let i = 0; i < 600 && !done; i++) { await DBG.adv(0.1); await new Promise((r) => setTimeout(r, 10)); }
    await DBG.adv(0.8);
  }, o);
  const near = (id, d) => t.eval(async ([id, d]) => {
    const n = DBG.G.npcs.find((q) => q.id === id), x = n.x - d, z = n.z + 0.5, a = Math.atan2(n.x - x, n.z - z);
    DBG.tp(x, z, a + Math.PI); DBG.G.player.yaw = a; await DBG.adv(0.5); return DBG.G.target?.id;
  }, [id, d]);
  const audit = async (what, root) => { const bad = await t.audit(root); t.check(!bad.length, what + ' targets fit', bad.length ? bad : ''); };


  // a second reward, on a save from before respawning
  await stage({ area: 'world', x: 3, z: -10, flags: { mno_met: 1, mno_beaten: 1, mno_item: 'hyperpotion' } });
  await near('mno_oldman', 2); await tap('[data-t=act]'); await through();
  t.check(await t.eval(() => !DBG.G.S.flags.mno_beaten), 'old man brings it back by touch');
  await t.eval(async () => { const R = await import('/src/missingno/rules.js'); R.recordWin(); });
  await tap('[data-m=bag]', 0.8);
  t.check(await has('.mno-pick') && !(await has('.mno-pick [data-i="hyperpotion"]')), 'second picker leaves out the first pick');
  await audit('second picker', '.mno-pick'); await t.shot('picker-again', { draw: false });
  await tap('.mno-pick [data-act]'); await tap('[data-i="yes"]');
  t.check(await through(() => !!document.querySelector('.bagm:not(.mno-pick)')), 'second choice is taken');
  await t.step(0.5);
  t.check(await t.eval(() => document.querySelectorAll('.itile .mno-inf').length === 2), 'both items are marked infinite');
  await tap('.overlay .close');

  await stage({ area: 'world', x: 3, z: -10 });
  t.check(await near('mno_oldman', 2) === 'mno_oldman', 'old man in reach');
  await tap('[data-t=act]');
  t.check(await through(() => !!DBG.topUI()?.opts), 'old man offers a demonstration');
  await t.sleep(500); await tap('#ui > .choice button');
  await through(() => !DBG.topUI()); await t.step(1.6); await t.shot('demo');
  await through();
  t.check(await t.eval(() => !!DBG.G.S.flags.mno_met), 'flag set by touch');

  await stage({ area: 'k_cinnabar', x: 71, z: 17.6, flags: { mno_met: 1, mno_spotted: 1 }, party: [['raichu', 70, ['thunderbolt']], ['psyduck', 30, ['surf']]] });
  await t.eval(async () => { DBG.tp(71, 17.6, 2.1 + Math.PI); DBG.G.player.yaw = 2.1; await DBG.adv(0.8); });
  await t.shot('shore');
  await tap('[data-t=act]', 1.5);
  t.check(await t.eval(() => DBG.G.campaign.surfing), 'surfing by touch');
  await near('mno_wild', 5); await t.step(1.5); await t.shot('encounter');
  t.check(await through(() => !!DBG.topUI()?.opts), 'encounter prompt');
  await t.eval(() => { DBG.G.battleScript = [{ p: 'thunderbolt', pDmg: 999, first: 'p' }]; DBG.clock.skip = true; });
  await t.sleep(500); await tap('#ui > .choice button');
  t.check(await through(() => !!document.querySelector('.mno-pick')), 'picker opens after the win');
  await t.eval(() => { DBG.G.battleScript = null; DBG.clock.skip = false; });
  await t.step(0.8); await audit('picker', '.mno-pick'); await t.shot('picker', { draw: false });

  await tap('.mno-later'); await through();
  t.check(!(await has('.mno-pick')) && await t.eval(() => !DBG.G.S.flags.mno_item), '"Decide later" dismisses');
  await tap('[data-m=bag]', 0.8);
  t.check(await has('.mno-pick'), 'bag button reopens the picker');
  await tap('.mno-pick [data-i="hyperpotion"]');
  t.check(await has('.mno-pick [data-act="hyperpotion"]') && !(await has('.mno-sure')), 'first tap selects');
  await tap('.mno-pick [data-act]');
  t.check(await has('.mno-sure'), 'confirmation shows');
  await audit('confirmation', '.mno-pick'); await t.shot('confirm', { draw: false });
  await tap('[data-i="no"]');
  t.check(await has('.mno-pick [data-act="hyperpotion"]'), '"Keep looking" returns to the list');
  await tap('.mno-pick [data-act]'); await tap('[data-i="yes"]');
  t.check(await through(() => !!document.querySelector('.bagm:not(.mno-pick)')), 'bag follows the choice');
  await t.step(0.6); await tap('.itile[data-i="hyperpotion"]');
  t.check(await has('.itile[data-i="hyperpotion"] .mno-inf') && await has('.idetail .mno-tag'), 'bag marks it infinite');
  await t.shot('bag', { draw: false });
  await t.eval(() => { DBG.G.S.party[0].hp = 10; });
  await tap('.bagm [data-act="hyperpotion"]'); await tap('.pcard[data-i="0"]');
  await through(() => !!document.querySelector('.bagm'));
  t.check(await t.eval(() => DBG.G.S.party[0].hp > 10 && DBG.G.S.bag.hyperpotion === 10), 'using it keeps the count');
  await t.step(0.5);
  for (let i = 0; i < 3 && await has('.overlay .close'); i++) await tap('.overlay .close');
  await need(() => !DBG.G.busy, 'bag closes');

  await t.eval(() => { DBG.G.S.party[0].hp = 20; DBG.fight({ foes: [DBG.makeMon('magikarp', 5, { moves: ['growl'] })], biome: 'sea' }); });
  await need(() => { const u = DBG.topUI(); if (u && !u.bmenu) DBG.press('Enter'); return !!u?.bmenu; }, 'battle menu'); await t.step(0.6); await t.sleep(500);
  await tap('.bmenu [data-i=bag]', 0.8);
  t.check(await has('.bmenu .it[data-i="hyperpotion"] .mno-inf'), 'battle bag marks it infinite');
  await t.shot('battle-bag');
};
