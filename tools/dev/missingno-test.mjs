// Plays the MissingNo. encounter in the browser with keyboard input.
// node tools/dev/shot.mjs '?debug&low' /tmp/mno tools/dev/missingno-test.mjs --w 960 --h 540   (SHOTS=1 saves pictures)
export default async ({ eval: ev, step, shot }) => {
  let failed = 0;
  const check = (ok, what, info = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${ok || info === '' ? '' : ' ' + JSON.stringify(info)}`); if (!ok) failed++; };
  const snap = async (n) => { if (process.env.SHOTS) { await ev(() => DBG.adv(0.6)); await shot(n); } };
  await step(0.2);
  await ev(async () => {
    const G = DBG.G, R = await import('/src/missingno/rules.js'), { loadGame } = await import('/src/state.js');
    const nap = (ms = 10) => new Promise((r) => setTimeout(r, ms));
    G.noEnc = true;
    const T = (window.T = {
      R,
      npc: (id) => G.npcs.find((n) => n.id === id),
      async arrive(p) { let done = false; p.then(() => (done = true)); for (let i = 0; i < 600 && !done; i++) { await DBG.adv(0.1); await nap(10); } await DBG.adv(0.5); },
      stage: (o) => T.arrive(DBG.stage('blaine', { party: [['raichu', 70, ['thunderbolt']], ['blastoise', 60]], ...o })),
      reload: () => T.arrive(DBG.start(loadGame())),
      /** Advances dialogue until `f` holds or the script ends. */
      async until(f = () => false, max = 1500) {
        for (let i = 0; i < max; i++) {
          if (f()) return true;
          const t = DBG.topUI();
          if (t?.advance) { t.advance(); t.advance(); } else if (i > 2 && !G.busy) return f();
          await DBG.adv(0.05); if (i % 20 === 0) await nap(5);
        }
        return false;
      },
      async key(k, s = 0.15) { DBG.press(k); await DBG.adv(s); },
      asked: () => !!DBG.topUI()?.opts,
      menu: () => !!DBG.topUI()?.bmenu,
      picker: () => !!document.querySelector('.mno-pick'),
      bag: () => !!document.querySelector('.bagm:not(.mno-pick)'),
      async focus(id) {
        for (let i = 0; i < 40; i++) { const h = DBG.topUI(); if (h.btns()[h.i].dataset.i === id) return true; await T.key('ArrowDown', 0.05); if (i % 2) await T.key('ArrowRight', 0.05); }
        const h = DBG.topUI(); h.i = h.btns().findIndex((b) => b.dataset.i === id); h.refresh(); return false;
      },
      async near(id, d = 2) { const n = T.npc(id), x = n.x - d, z = n.z + 0.5, a = Math.atan2(n.x - x, n.z - z); DBG.tp(x, z, a + Math.PI); G.player.yaw = a; await DBG.adv(0.4); return G.target?.id; },
      async fight() { await T.until(T.asked); await T.key('Enter'); return T.until(T.menu); },
      /** Whether the minimap and the atlas's area view look the same with and without entity `id`. */
      async unmarked(id) {
        const { drawMinimap } = await import('/src/hd/play/map.js'), { AtlasView } = await import('/src/campaign/atlas/view.js');
        const n = T.npc(id); if (!n) return false;
        const cv = Object.assign(document.createElement('canvas'), { width: 320, height: 320 });
        const big = Object.assign(document.createElement('canvas'), { width: 640, height: 480 });
        big.style.cssText = 'position:fixed;left:0;top:0;width:640px;height:480px'; document.body.append(big);
        const view = new AtlasView(big); view.setMode('local');
        const paint = () => { drawMinimap(cv); view.draw(0); return cv.toDataURL() + big.toDataURL(); };
        const all = G.npcs, wilds = G.wilds; G.wilds = [];
        try {
          paint(); const shown = paint();
          G.npcs = all.filter((q) => q !== n); const gone = paint();
          // the same comparison must notice an ordinary marker
          G.npcs = [...G.npcs, { id: 'probe', prop: 'item', x: n.x, z: n.z }]; const probe = paint();
          return shown === gone && probe !== gone;
        } finally { G.npcs = all; G.wilds = wilds; big.remove(); }
      },
      async flee() { for (let i = 0; i < 6 && G.battle; i++) { await T.until(T.menu); if (G.battle) await T.key('Digit4'); await T.until(() => T.menu() || !G.battle); } await T.until(); },
    });
  });

  // before meeting the old man
  await ev(() => T.stage({ area: 'k_cinnabar', x: 76, z: 22 }));
  check(await ev(() => !T.npc('mno_wild') && !DBG.G.area.scene.getObjectByName('missingno-rift')?.visible), 'nothing off Cinnabar before meeting the old man');
  await ev(async () => { await T.key('KeyX', 0.5); });
  check(await ev(() => !!document.querySelector('.drow') && !document.querySelector('.drow[data-i="missingno"]')), 'Pokédex hides MissingNo. until met');
  await ev(async () => { await T.key('Escape'); await T.until(); });

  // old man
  await ev(() => T.stage({ area: 'world', x: 3, z: -10 }));
  check(await ev(() => T.near('mno_oldman')) === 'mno_oldman', 'old man can be approached');
  await ev(async () => { await T.key('KeyE'); await T.until(T.asked); await T.key('Enter'); await T.until(() => !DBG.topUI()); await DBG.adv(1.2); });
  check(await ev(() => !!DBG.G.area.scene.getObjectByName('weedle')), 'demonstration shows a Weedle');
  await snap('demo');
  await ev(() => T.until());
  const after = await ev(() => ({ met: !!DBG.G.S.flags.mno_met, weedle: DBG.G.area.scene.children.some((o) => o.name === 'weedle' && !DBG.G.wilds.some((w) => w.c.obj === o)), follower: !!DBG.fol?.c.obj.visible, busy: DBG.G.busy }));
  check(after.met && !after.weedle && after.follower, 'talking sets the flag and cleans up', after);

  // surf out
  await ev(async () => { DBG.warp('k_cinnabar', T.R.LAUNCH.x, T.R.LAUNCH.z, 2.0); await T.until(); await DBG.adv(1); await T.until(); });
  check(await ev(() => !!T.npc('mno_wild')?.c && DBG.G.area.scene.getObjectByName('missingno-rift').visible), 'MissingNo. and the disturbance appear');
  check(await ev(() => /east pier/.test(DBG.G.objective.side || '')), 'objective hints at it');
  check(await ev(() => T.unmarked('mno_wild')), 'maps do not mark MissingNo.');
  await snap('shore');
  await ev(async () => { await T.key('KeyM', 0.8); });
  check(await ev(() => /On the water\s*Lv 32–48/i.test(document.querySelector('.minfo')?.textContent || '')), 'map lists the encounter');
  await snap('map');
  await ev(async () => { for (let i = 0; i < 4 && DBG.topUI(); i++) await T.key('Escape', 0.3); await T.until(); });
  await ev(async () => {
    const { SPOT } = T.R, P = DBG.G.player;
    for (let i = 0; i < 400 && !DBG.topUI()?.advance; i++) {
      const t = DBG.topUI(); if (t?.opts) { await T.key('Enter'); continue; }
      const d = Math.hypot(SPOT.x - P.x, SPOT.z - P.z); DBG.G.steer = { x: (SPOT.x - P.x) / d, z: (SPOT.z - P.z) / d };
      await DBG.adv(0.05);
    }
    DBG.G.steer = null;
  });
  check(await ev(() => DBG.G.campaign.surfing && DBG.G.busy), 'surfing out starts the encounter');
  await snap('encounter');

  // flee, lose, win
  check(await ev(() => T.fight()), 'battle starts');
  check(await ev(() => DBG.G.battle.foes[0].id === 'missingno' && DBG.G.battle.foes[0].lv === 48), 'foe is Lv 48 MissingNo.');
  await snap('battle');
  await ev(() => { DBG.clock.skip = true; return T.flee(); });
  check(await ev(() => !!T.npc('mno_wild') && !DBG.G.S.flags.mno_beaten && !DBG.G.busy), 'fleeing leaves it in place');
  await ev(async () => {
    const S = DBG.G.S; S.party[1].hp = 0; S.party[0].hp = 1;
    DBG.G.battleScript = [{ e: 'triattack', eDmg: 999, first: 'e' }, { e: 'triattack', eDmg: 999, first: 'e' }];
    DBG.talk('mno_wild'); await T.until(T.asked); await T.key('Enter'); await T.until(T.menu); DBG.G.battleScript = null; await T.until();
  });
  check(await ev(() => DBG.G.S.stats.losses === 1 && !DBG.G.S.flags.mno_beaten), 'losing is possible');
  await ev(async () => { DBG.warp('k_cinnabar', 76, 22, 0); await T.until(); await DBG.adv(1); });
  check(await ev(() => !!T.npc('mno_wild')), 'it is still there after a loss');
  await ev(async () => {
    await T.near('mno_wild', 7.5); DBG.G.battleScript = [{ p: 'thunderbolt', pDmg: 999, first: 'p' }];
    DBG.talk('mno_wild'); await T.until(T.asked); await T.key('Enter'); await T.until(T.picker); DBG.G.battleScript = null; DBG.clock.skip = false;
  });
  check(await ev(() => T.picker() && !!DBG.G.S.flags.mno_beaten), 'winning opens the picker');
  const offered = await ev(() => [...document.querySelectorAll('.mno-pick .itile')].map((b) => b.dataset.i));
  check(offered.includes('masterball') && offered.includes('rarecandy') && !offered.some((k) => /^(tm|hm)_|ticket|tea/.test(k)), 'picker offers consumables only', offered);
  await snap('picker');

  // dismiss, reload, reopen from the bag
  await ev(async () => { await T.key('Escape'); await T.until(); });
  check(await ev(() => !T.picker() && !DBG.G.S.flags.mno_item && !!T.npc('mno_cache')), 'dismissing keeps the reward');
  check(await ev(() => T.unmarked('mno_cache')), 'maps do not mark the unclaimed reward');
  await ev(async () => { await T.reload(); await DBG.adv(1.5); await T.until(T.picker); });
  check(await ev(() => T.picker()), 'reward returns after reloading');
  await ev(async () => { await T.key('Escape'); await T.until(); await T.key('KeyB'); await T.until(T.picker); });
  check(await ev(() => T.picker()), 'opening the bag offers it again');
  await ev(async () => { await T.focus('potion'); await T.key('Enter'); });
  check(await ev(() => !!document.querySelector('.mno-sure')), 'asks for confirmation');
  await snap('confirm');
  await ev(async () => { await T.key('Escape'); });
  check(await ev(() => { const h = DBG.topUI(); return T.picker() && h.btns()[h.i].dataset.i === 'potion'; }), 'backing out returns to the list');
  await ev(async () => { await T.key('Enter'); await T.key('Enter'); await T.until(T.bag); await DBG.adv(0.3); await T.focus('potion'); await DBG.adv(0.1); });
  check(await ev(() => DBG.G.S.flags.mno_item === 'potion'), 'choice is saved');
  check(await ev(() => !!document.querySelector('.itile[data-i="potion"] .mno-inf') && !!document.querySelector('.idetail .mno-tag')), 'bag marks the item infinite');
  await snap('bag');

  // use from the bag
  const used = await ev(async () => {
    const m = DBG.G.S.party[0], n0 = DBG.G.S.bag.potion; let healed = 0;
    for (let i = 0; i < 3; i++) {
      m.hp = 10; await T.focus('potion'); await T.key('Enter', 0.3); await T.key('Enter'); await T.until(T.bag);
      if (m.hp > 10) healed++;
    }
    return { healed, same: DBG.G.S.bag.potion === n0 };
  });
  check(used.healed === 3 && used.same, 'repeated use from the bag keeps the count', used);
  await ev(async () => { await T.key('Escape'); await T.until(); });

  // use in battle
  const fought = await ev(async () => {
    const G = DBG.G, m = G.S.party[0], n0 = G.S.bag.potion; let healed = 0, marked = true;
    DBG.clock.skip = true; DBG.fight({ foes: [DBG.makeMon('magikarp', 5, { moves: ['growl'] })], biome: 'sea' });
    for (let i = 0; i < 3; i++) {
      await T.until(T.menu); m.hp = 50; await T.key('Digit2');
      marked &&= !!document.querySelector('.bmenu .it[data-i="potion"] .mno-inf');
      await T.focus('potion'); await T.key('Enter'); await T.key('Digit1');
      await T.until(T.menu); if (m.hp > 50) healed++;
    }
    await T.flee(); DBG.clock.skip = false;
    return { healed, marked, same: G.S.bag.potion === n0 };
  });
  check(fought.healed === 3 && fought.marked && fought.same, 'repeated use in battle keeps the count', fought);

  // shop
  const trade = await ev(async () => {
    const S = DBG.G.S, money = S.money, n0 = S.bag.potion;
    DBG.run(() => DBG.G.openShop()); await DBG.adv(0.3);
    try { await T.key('KeyR'); } catch { /* the shop's refresh throws after switching tabs */ } await DBG.adv(0.2); await T.focus('potion'); await T.key('Enter', 0.3);
    const refused = !T.asked() && S.money === money && S.bag.potion === n0;
    await T.focus('ultraball'); await T.key('Enter', 0.3); const sells = T.asked(); await T.key('Escape', 0.3);
    return { refused, other: sells };
  });
  check(trade.refused && trade.other, 'shop refuses the infinite item and still offers to buy others', trade);
  await ev(async () => { await T.key('Escape'); await T.until(); });

  // persistence
  await ev(async () => { DBG.G.save(); await T.reload(); await DBG.adv(2); });
  check(await ev(() => DBG.G.S.flags.mno_item === 'potion' && !T.npc('mno_wild') && !T.npc('mno_cache') && !DBG.G.busy && !DBG.G.area.scene.getObjectByName('missingno-rift').visible), 'saved, and MissingNo. stays away');
  await ev(async () => { await T.key('KeyX', 0.5); await T.key('Home', 0.3); });
  check(await ev(() => !!document.querySelector('.mno-dextag') && /Cinnabar/.test(document.querySelector('.ddetail .hab:last-child')?.textContent || '')), 'Pokédex shows the entry and habitat');
  await ev(async () => { await T.key('Escape'); await T.until(); });

  // catching
  await ev(async () => {
    await T.stage({ area: 'k_cinnabar', x: 84, z: 9, flags: { mno_met: 1, mno_spotted: 1 } });
    DBG.give('antidote', 2);
    DBG.clock.skip = true;
    DBG.talk('mno_wild'); await T.fight();
    // the registration screen only shows in an unhurried, unscripted battle
    DBG.clock.skip = false;
    await T.key('Digit2'); await T.focus('masterball'); await T.key('Enter');
    await T.until(() => DBG.topUI()?.dexlog);
    await new Promise((r) => setTimeout(r, 800)); await DBG.adv(3);
  });
  const entry = await ev(async () => {
    const { DEX } = await import('/src/data.js'), { viewer } = await import('/src/hd/play/viewer.js'), q = (s) => document.querySelector('.dexlog ' + s)?.textContent || '';
    return { open: DBG.topUI()?.dexlog === 'missingno', no: q('.dl-no'), ghost: q('.dl-ghost'), name: q('h2'), tag: !!q('.mno-dextag'), text: q('.dl-text') === DEX.missingno.dex,
      total: q('.dl-count').includes(`/ ${Object.keys(DEX).length} caught`), model: viewer().c?.obj.name, picker: T.picker() };
  });
  check(entry.open && entry.no === '#000' && entry.ghost === '000' && entry.name === 'MissingNo.' && entry.tag && entry.text && entry.total && entry.model === 'missingno' && !entry.picker, 'registration screen shows #000 and waits', entry);
  await snap('dexlog');
  await ev(async () => { await T.key('Enter', 0.4); await T.until(T.picker); });
  check(await ev(() => T.picker() && DBG.G.S.dex.missingno === 2 && !document.querySelector('.dexlog') && !DBG.G.battle && !!DBG.topUI()?.api), 'catching it hands off to the picker');
  check(await ev(() => !!document.querySelector('.mno-pick [data-i="antidote"] .iart > *')), 'picker offers Antidote');
  await ev(async () => { await T.focus('rarecandy'); await T.key('Enter'); await T.key('Enter'); await T.until(); DBG.G.S.party.unshift(DBG.G.S.party.pop()); await T.key('KeyX', 0.5); await T.key('Home', 0.3); await new Promise((r) => setTimeout(r, 800)); await DBG.adv(1); });
  check(await ev(() => /Base stats/.test(document.querySelector('.ddetail')?.textContent || '')), 'full Pokédex entry after catching');
  await snap('dex');
  await ev(async () => { await T.key('Escape'); await T.until(); await T.key('KeyP', 0.5); await new Promise((r) => setTimeout(r, 800)); await DBG.adv(0.5); });
  check(await ev(() => !!document.querySelector('.pcard img.thumb.ok[data-thumb="missingno"]')), 'party thumbnail renders');
  await snap('party');
  await ev(async () => { await T.key('Escape'); await T.until(); });

  // infinite Rare Candy through the forget-move confirmation
  const candy = await ev(async () => {
    const S = DBG.G.S, m = S.party[0], n0 = S.bag.rarecandy, knows = (id) => m.moves.some((x) => x.id === id), old = m.moves[0].id;
    const feed = async () => { await T.focus('rarecandy'); await T.key('Enter', 0.3); await T.key('Enter'); await T.until(() => T.bag() || T.asked()); };
    await T.key('KeyB'); await T.until(T.bag);
    await feed(); await feed(); // 49, then 50 with Hurricane
    const asked = m.lv === 50 && /Hurricane/.test(DBG.topUI()?.text || '');
    await T.key('Enter'); const sure = /Are you sure/.test(DBG.topUI()?.text || '');
    await T.key('Enter'); // defaults to No
    const kept = /Forget which/.test(DBG.topUI()?.text || '') && knows(old) && S.bag.rarecandy === n0;
    await T.key('Enter'); await T.key('ArrowUp'); await T.key('Enter'); await T.until(T.bag);
    const learned = m.moves[0].id === 'hurricane' && !knows(old);
    m.lv = 55; m.exp = 55 ** 3; await feed();
    await T.key('Escape'); await T.until(T.bag);
    const declined = m.lv === 56 && !knows('hydropump');
    await T.key('Escape'); await T.until();
    return { asked, sure, kept, learned, declined, same: S.bag.rarecandy === n0 && n0 > 0 };
  });
  check(Object.values(candy).every(Boolean), 'infinite Rare Candy works with the forget-move confirmation', candy);

  // infinite Antidote
  const cure = await ev(async () => {
    const G = DBG.G, S = G.S, m = S.party[0]; let cured = 0;
    S.flags.mno_more = ['antidote'];
    await T.key('KeyB'); await T.until(T.bag);
    let marked = !!document.querySelector('.itile[data-i="antidote"] .mno-inf');
    for (let i = 0; i < 2; i++) { m.status = 'psn'; await T.focus('antidote'); await T.key('Enter', 0.3); await T.key('Enter'); await T.until(T.bag); if (!m.status) cured++; }
    await T.key('Escape'); await T.until();
    DBG.clock.skip = true; DBG.fight({ foes: [DBG.makeMon('magikarp', 5, { moves: ['growl'] })], biome: 'sea' });
    await T.until(T.menu); m.status = 'psn'; await T.key('Digit2');
    marked &&= !!document.querySelector('.bmenu .it[data-i="antidote"] .mno-inf');
    await T.focus('antidote'); await T.key('Enter'); await T.key('Digit1'); await T.until(T.menu);
    if (!m.status) cured++;
    await T.flee(); DBG.clock.skip = false;
    return { marked, cured, same: S.bag.antidote === 2 };
  });
  check(cure.marked && cure.cured === 3 && cure.same, 'infinite Antidote works from the bag and in battle', cure);

  // respawning through the old man, with repeat catches
  await ev(() => {
    T.again = async () => {
      DBG.warp('world', 3, -11, 0); await T.until(); await T.until();
      DBG.talk('mno_oldman'); await T.until(T.picker);
      if (!T.picker()) await T.until();
    };
    T.back = async () => { DBG.warp('k_cinnabar', 84, 10, 2); await T.until(); await DBG.adv(1); await T.until(); };
    T.recatch = async () => {
      let logged = false; DBG.give('masterball');
      DBG.clock.skip = true; DBG.talk('mno_wild'); await T.fight(); DBG.clock.skip = false;
      await T.key('Digit2'); await T.focus('masterball'); await T.key('Enter');
      await T.until(() => { if (DBG.topUI()?.dexlog) logged = true; return T.picker() || (!DBG.G.battle && !DBG.G.busy); });
      return logged;
    };
  });
  await ev(async () => { DBG.G.S.flags.mno_more = []; await T.again(); await T.back(); });
  check(await ev(() => !!T.npc('mno_wild')?.c?.hd && DBG.G.area.scene.getObjectByName('missingno-rift').visible), 'talking to the old man again brings MissingNo. back');
  await snap('respawn');
  check(await ev(() => T.recatch()) === false, 'a repeat catch skips the registration screen');
  const second = await ev(() => ({ picker: T.picker(), copies: DBG.G.S.party.filter((m) => m.id === 'missingno').length, ids: [...document.querySelectorAll('.mno-pick .itile')].map((b) => b.dataset.i) }));
  check(second.picker && second.copies === 2 && !second.ids.includes('rarecandy'), 'a repeat catch grants another reward', second);
  await snap('picker-again');
  await ev(async () => { await T.focus('antidote'); await T.key('Enter'); await T.key('Enter'); await T.until(); await T.key('KeyB'); await T.until(T.bag); await DBG.adv(0.2); });
  check(await ev(() => ['rarecandy', 'antidote'].every((k) => document.querySelector(`.itile[data-i="${k}"] .mno-inf`))), 'bag marks both infinite items');
  await snap('bag-two');
  await ev(async () => { await T.key('Escape'); await T.until(); });

  // full party sends the next copy to the PC; leave that reward unclaimed
  await ev(async () => {
    const S = DBG.G.S; while (S.party.length < 6) S.party.push(DBG.makeMon('pidgey', 60));
    await T.again(); await T.back();
    DBG.clock.skip = true; DBG.give('masterball'); DBG.G.battleScript = [{ item: 'masterball' }];
    DBG.talk('mno_wild'); await T.until(T.asked); await T.key('Enter'); await T.until(T.picker); DBG.G.battleScript = null; DBG.clock.skip = false;
    await T.key('Escape'); await T.until();
  });
  check(await ev(() => DBG.G.S.box.some((m) => m.id === 'missingno') && T.R.pending() === 1), 'a copy caught with a full party goes to the PC');
  await ev(() => T.again());
  check(await ev(() => T.picker() && T.R.lurking()), 'the old man respawns it and offers the unclaimed reward');
  await ev(async () => { await T.key('Enter'); await T.key('Enter'); await T.until(); });
  check(await ev(() => T.R.infinite().length === 3 && !T.R.owed()), 'third item is infinite');

  // nothing left to choose
  const done = await ev(async () => {
    const S = DBG.G.S; S.flags.mno_more = [...S.flags.mno_more, ...T.R.remaining()]; T.R.keepInfinite();
    await T.back(); DBG.clock.skip = true; DBG.G.battleScript = [{ item: 'masterball' }]; DBG.G.log = [];
    DBG.talk('mno_wild'); await T.until(T.asked); await T.key('Enter'); await T.until(T.picker); DBG.G.battleScript = null; DBG.clock.skip = false;
    const told = DBG.G.log.some((l) => /nothing left to multiply/.test(l)), picker = T.picker();
    await T.key('KeyB'); await T.until(T.bag); const bag = T.bag(); await T.key('Escape'); await T.until();
    return { told, picker, bag };
  });
  check(done.told && !done.picker && done.bag, 'with nothing left, the win ends without a picker', done);

  // the registration total leaves MissingNo. out until it is met
  check(await ev(async () => {
    const { DEX } = await import('/src/data.js'); delete DBG.G.S.dex.missingno;
    DBG.run(() => DBG.G.logDex(DBG.makeMon('abra', 10)));
    await DBG.adv(0.2); const ok = document.querySelector('.dexlog .dl-count')?.textContent.includes(`/ ${Object.keys(DEX).length - 1} caught`);
    await T.until(); return ok;
  }), 'registration total skips an unmet MissingNo.');
  const errs = await ev(() => DBG.G.errors || []);
  check(!errs.length, 'no game errors', errs);
  if (failed) throw new Error(`${failed} checks failed`);
  console.log('PASS');
};
