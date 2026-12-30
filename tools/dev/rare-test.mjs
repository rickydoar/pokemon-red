// Plays through rare encounters in the running game: a held roaming roll, catching, evolution,
// every new move, the Pokédex and the map.
// node tools/dev/shot.mjs '?debug' /tmp/out tools/dev/rare-test.mjs --w 480 --h 270
import { enter } from './game.mjs';

export default async (api) => {
  await enter(api, { x: -6, z: 106, party: [['dratini', 20], ['dragonair', 40]] });
  const out = await api.eval(async () => {
    const G = DBG.G, P = G.player, fails = [], ok = (c, m) => { if (!c) fails.push(m); };
    const { creatureReady } = await import('/src/models.js'), { expFor, addExp } = await import('/src/data.js');
    const { RARE_MOVES } = await import('/src/rare/data.js'), { MENUS } = await import('/src/menus.js');
    const nap = (ms) => new Promise((r) => setTimeout(r, ms));
    const until = async (f, n = 400) => { for (let i = 0; i < n && !f(); i++) { await DBG.adv(0.05); await nap(5); } return f(); };
    const finish = async (what) => {
      for (let i = 0; i < 3000 && G.busy; i++) { const t = DBG.topUI(); if (t) { t.advance?.(); DBG.press('Enter'); } await DBG.adv(0.05); }
      ok(!G.busy, what + ' never finished'); if (G.errors?.length) { fails.push(what + ': ' + G.errors.join(' ')); G.errors = null; }
    };
    Object.assign(G, { autoDialog: true, autoChoice: 0 });

    // A roaming roll whose model is not loaded yet still appears.
    const cold = DBG.rare.ids.find((id) => !creatureReady(id));
    ok(cold, 'expected an unloaded model');
    for (const w of G.wilds) w.c.dispose(); G.wilds = [];
    DBG.rare.next(cold || 'tauros');
    ok(await until(() => G.wilds.some((w) => w.rare), 600), 'held roaming roll was lost');
    const w = G.wilds.find((q) => q.rare);
    if (w) {
      ok(w.c.hd, 'roaming rare has no sculpted model'); ok(G.area.scene.getObjectByName('rare-beacon'), 'no beacon');
      // Leaving without meeting it keeps the roll.
      DBG.place('world', P.x, P.z, 0); ok(!G.area.scene.getObjectByName('rare-beacon'), 'beacon left behind');
      ok(DBG.rare.roll() === w.m, 'unmet rare was not kept');
    }

    // Walking into a roaming rare starts the full entrance, then a catch.
    G.npcs.forEach((n) => (n.sight = 0)); await DBG.adv(4);
    for (const q of G.wilds) q.c.dispose(); G.wilds = [];
    const r = await DBG.rare.roam('mew', { x: P.x + 0.5, z: P.z, lv: 20, shiny: false });
    G.forceCatch = true; G.battleScript = [{ item: 'pokeball', hold: 0.2 }]; G.noEnc = false;
    ok(await until(() => G.battle), 'touching a roaming rare starts no battle');
    ok(await until(() => document.querySelector('.rarecer'), 400), 'no entrance card'); G.noEnc = true;
    ok(await until(() => document.querySelector('.bcard.foe .raretag'), 300), 'no rare tag');
    ok(G.log.some((l) => l.includes('mythical Mew')), 'no rare message');
    DBG.clock.skip = true; await finish('catch'); DBG.clock.skip = false; G.forceCatch = false; G.battleScript = null;
    ok(G.S.dex.mew === 2 && G.S.party.includes(r.m) && r.m.met, 'Mew was not caught');

    // Every new move in a real battle, quickly.
    DBG.clock.skip = true; G.noRender = true;
    const [lead, second] = G.S.party; addExp(lead, expFor(29) - lead.exp); addExp(second, expFor(54) - second.exp); lead.exp = expFor(30) - 1; second.exp = expFor(55) - 1;
    G.battleScript = [...RARE_MOVES.map(([id]) => ({ p: 'tackle', e: id, first: 'e', pDmg: 0, eDmg: 0.01, hold: 0 })), { p: 'tackle', pDmg: 1, hold: 0 }];
    DBG.rare('dragonite', { lv: 55 }); await finish('moves');
    for (const [, name] of RARE_MOVES) ok(G.log.some((l) => l.includes(`used ${name}!`)), name + ' was not used');
    ok(lead.id === 'dragonair' && G.S.party[1].id === 'dragonite', 'evolution failed: ' + G.S.party.map((m) => m.id));
    G.battleScript = null;

    // Pokédex and map.
    G.S.dex.chansey = 1;
    DBG.run(() => MENUS.dex()); await DBG.adv(0.2);
    const h = DBG.topUI(), rows = h.btns();
    for (const id of DBG.rare.ids) {
      h.i = rows.findIndex((b) => b.dataset.i === id); ok(h.i >= 0, id + ' missing from the Pokédex'); h.refresh(); await DBG.adv(0.05);
      const txt = document.querySelector('.ddetail').textContent;
      if (G.S.dex[id]) ok(document.querySelector('.ddetail .raretag'), id + ' has no rare tag'); if (G.S.dex[id]) ok(txt.includes('wild encounters') || txt.includes('Evolves from'), id + ' has no rarity note');
      if (id === 'chansey' || id === 'mew') ok(!txt.includes('Not found in the wild'), id + ' has no habitat');
    }
    h.api.close(); await DBG.adv(0.1);
    DBG.run(() => MENUS.map()); await DBG.adv(0.2);
    ok(document.querySelector('.minfo')?.textContent.includes('Rare sightings'), 'map lists no rare sightings');
    DBG.topUI().api.close(); await DBG.adv(0.1);
    ok(G.save(), 'save failed');
    if (G.errors?.length) fails.push(G.errors.join(' '));
    return fails;
  });
  console.log(out.length ? 'FAIL\n' + out.join('\n') : 'ok: rare encounters play through');
  if (out.length) throw new Error('rare-test failed');
};
