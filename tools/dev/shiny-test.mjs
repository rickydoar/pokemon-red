// usage: node tools/dev/shot.mjs '?debug' /tmp/shiny-test tools/dev/shiny-test.mjs --w 640 --h 360
// Follows a shiny Pokémon through catching, the party, the PC, following, evolution and saving.
// SHOTS=1 also saves screenshots. SAVES=a.json,b.json loads extra saves.
import fs from 'fs';
import { enter } from './game.mjs';

export default async (api) => {
  const ev = api.eval, fails = [];
  const check = (ok, what, info = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${ok || info === '' ? '' : ' ' + JSON.stringify(info)}`); if (!ok) fails.push(what); };
  const shot = async (n) => { if (process.env.SHOTS) await api.shot(n); };

  await enter(api, { x: 13, z: 111, party: [['squirtle', 30]] });
  await ev(async () => {
    const M = await import('/src/models.js'), D = await import('/src/data.js'), St = await import('/src/state.js'), Vw = await import('/src/hd/play/viewer.js'), O = await import('/src/shiny/odds.js');
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    // Fingerprint of every color a creature's materials carry.
    const sig = (c) => {
      const out = [];
      const add = (v) => { if (v?.isColor) out.push(v.getHexString()); else if (Array.isArray(v)) v.forEach(add); };
      c.obj.traverse((o) => { const m = o.material; if (!m || !o.isSkinnedMesh || m.side === 1) return; add(m.color); for (const u of Object.values(m.userData.u || m.uniforms || {})) add(u.value); });
      return out;
    };
    const look = async (c, id) => {
      await M.loadCreatures([id]);
      const a = M.makeCreature(id, true), b = M.makeCreature(id, false), s = sig(c), A = sig(a), B = sig(b);
      // Some colors animate, so judge by the majority of those that differ between the two forms.
      let sa = 0, sb = 0, n = 0; A.forEach((v, i) => { if (v === B[i]) return; n++; if (s[i] === v) sa++; if (s[i] === B[i]) sb++; });
      const r = n && sa > n / 2 ? 'shiny' : n && sb > n / 2 ? 'normal' : 'other';
      a.dispose(); b.dispose(); return r;
    };
    const until = async (fn, max = 60) => { for (let t = 0; t < max; t += 0.1) { if (fn()) return true; await DBG.adv(0.1, 0.1); await sleep(4); } return !!fn(); };
    const settle = async () => { for (let i = 0; i < 600 && DBG.G.busy; i++) { const t = DBG.topUI(); if (t?.advance) { t.advance(); t.advance(); } else if (t?.opts) t.el.querySelector('button[data-i]').click(); else if (t?.api) t.api.close(); await DBG.adv(0.1, 0.1); await sleep(3); } };
    const click = (sel) => { const b = document.querySelector(sel); if (!b) throw new Error(`missing ${sel} (busy ${DBG.G.busy}, ui ${DBG.topUI()?.title || DBG.topUI()?.text || 'none'})`); b.click(); };
    const close = async () => { while (DBG.topUI()) { DBG.press('Escape'); await DBG.adv(0.2); } await DBG.adv(0.2); };
    const glints = (c) => !!c?.obj.getObjectByName('shiny-sparkles');
    window.T = { M, D, St, Vw, O, sig, look, until, settle, click, close, glints, sleep };
  });

  // odds
  const odds = await ev(() => {
    const { O, D } = T; let n = 0; const N = 1024 * 400;
    for (let i = 0; i < N; i++) if (O.rollShiny()) n++;
    let kept = 0; for (let i = 0; i < 20; i++) if (O.settleRoamer({ shiny: true }).shiny) kept++;
    const area = {}; for (let x = 0; x <= O.ROAM_ROLL_DISTANCE * 10; x += 2) O.roamTravel(area, x, 0);
    let after = 0; for (let i = 0; i < 20; i++) if (O.settleRoamer({ shiny: true }).shiny) after++;
    let fixed = 0; const S = {}; for (let i = 0; i < 1024 * 100; i++) if (O.fixedShiny(S, 'k' + i)) fixed++;
    return { rate: O.SHINY_RATE, n, kept, after, fixed, stable: O.fixedShiny(S, 'a') === O.fixedShiny({ ...S }, 'a'), off: D.makeMon('pidgey', 5, { shiny: false }).shiny };
  });
  check(odds.rate === 1 / 1024, 'rate is 1 in 1024');
  check(odds.n > 300 && odds.n < 500, `rolls land near 1 in 1024 (${odds.n} of 400 expected)`, odds);
  check(odds.kept === 0 && odds.after === 2, 'roamers get shiny rolls only through travel', odds);
  check(odds.fixed > 50 && odds.fixed < 160 && odds.stable, `fixed encounters roll near 1 in 1024 (${odds.fixed} of 100 expected)`, odds);
  check(odds.off === false, 'explicit shiny:false is kept');

  // Roamers spawned by the game itself, and a one-off encounter waiting in the world.
  const world = await ev(async () => {
    const G = DBG.G, clear = () => { for (const w of G.wilds) w.c.dispose(); G.wilds = []; };
    clear(); for (let i = 0; i < 5; i++) T.O.settleRoamer({});
    const real = Math.random; let w;
    // Every roll comes up shiny, but no travel has been banked.
    Math.random = () => { const v = real(); return new Error().stack.includes('rollShiny') ? 0 : v; };
    await T.until(() => (w = G.wilds[0]), 30); Math.random = real;
    const plain = w && !w.m.shiny && (await T.look(w.c, w.m.id)) === 'normal' && !!w.c.obj.parent;
    clear(); DBG.shiny.force(true); w = null;
    await T.until(() => (w = G.wilds[0]), 30);
    const lit = w && w.m.shiny && (await T.look(w.c, w.m.id)) === 'shiny' && T.glints(w.c);
    clear();
    DBG.place('world', 13, 111, 0); let n;
    await T.until(() => (n = G.npcs.find((q) => q.prop === 'mon' && q.shiny && q.c)), 30); await DBG.adv(0.1);
    const fixed = n && (await T.look(n.c, n.mon)) === 'shiny' && T.glints(n.c) && n.obj === n.c.obj && !!n.obj.parent;
    DBG.shiny.force(false); DBG.place('world', 13, 111, 0); await DBG.adv(0.5);
    return { plain: !!plain, lit: !!lit, fixed: !!fixed };
  });
  check(world.plain && world.lit, 'spawned roamers follow the travel budget and glint when shiny', world);
  check(world.fixed, 'a fixed encounter shows its shiny look in the world', world);

  // A real grass encounter with forced shinies.
  const enc = await ev(async () => {
    const G = DBG.G, P = G.player; DBG.shiny.force(true); G.noEnc = false; let a = 0;
    for (let i = 0; i < 3000 && !G.busy; i++) { a += 0.25; const tx = 13 + Math.cos(a) * 2.5, tz = 111 + Math.sin(a) * 2.5, d = Math.hypot(tx - P.x, tz - P.z) || 1; G.steer = { x: (tx - P.x) / d, z: (tz - P.z) / d }; await DBG.adv(0.1, 0.1); }
    G.steer = null; G.noEnc = true;
    await T.until(() => G.battle?.E);
    const B = G.battle; T.caught = B.foes[0];
    const title = await T.until(() => document.querySelector('.shtitle'), 10);
    await DBG.adv(0.6);
    return { shiny: B.foes[0].shiny, look: await T.look(B.E.c, B.foes[0].id), title };
  });
  check(enc.shiny && enc.look === 'shiny', 'forced wild encounter is shiny', enc);
  check(enc.title, 'shiny title shows in battle');
  await shot('battle');

  const caught = await ev(async () => {
    const G = DBG.G, B = G.battle; DBG.shiny.force(false);
    await T.until(() => DBG.topUI()?.bmenu);
    const msg = G.log.some((l) => /^A wild shiny .* appeared!$/.test(l)), card = !!document.querySelector('.bcard.foe .ico.shiny');
    G.forceCatch = true; T.click('.bmenu [data-i="bag"]'); await DBG.adv(0.2); T.click('.bmenu [data-i="pokeball"]');
    await T.settle(); G.forceCatch = false;
    return { msg, card, inParty: G.S.party.includes(T.caught) && T.caught.shiny, id: T.caught.id };
  });
  check(caught.msg && caught.card, 'battle message and card name the shiny', caught);
  check(caught.inParty, 'caught Pokémon stays shiny', caught);

  // Party screen, then make it the lead.
  const party = await ev(async () => {
    DBG.press('KeyP'); await DBG.adv(0.3); DBG.press('ArrowDown'); await DBG.adv(0.3);
    await T.until(() => T.Vw.viewer().c && document.querySelector(`img[data-thumb="${T.caught.id}-s"].ok`), 20); await DBG.adv(1);
    return { thumb: !!document.querySelector(`.pcard img[data-thumb="${T.caught.id}-s"].ok`), badge: !!document.querySelector('.stage .shbadge'), look: await T.look(T.Vw.viewer().c, T.caught.id) };
  });
  check(party.thumb && party.badge && party.look === 'shiny', 'party screen shows the shiny look', party);
  await shot('party');
  const fol = await ev(async () => {
    T.click('.pcard[data-i="1"]'); await DBG.adv(0.3); T.click('.choice button[data-i="0"]'); await DBG.adv(0.3); await T.close(); await DBG.adv(0.5);
    return { lead: DBG.fol?.m === T.caught, look: await T.look(DBG.fol.c, T.caught.id), glints: T.glints(DBG.fol.c) };
  });
  check(fol.lead && fol.look === 'shiny' && fol.glints, 'follower keeps the shiny look and sparkle', fol);
  await shot('follower');

  // PC
  const pc = await ev(async () => {
    DBG.run(() => DBG.G.openPC()); await DBG.adv(0.3); T.click('.pcard[data-i="p0"]'); await DBG.adv(0.3);
    const boxed = DBG.G.S.box[0] === T.caught && T.caught.shiny, shown = !!document.querySelector(`.pcard[data-i="b0"] img[data-thumb="${T.caught.id}-s"]`);
    return { boxed, shown };
  });
  check(pc.boxed && pc.shown, 'PC box keeps the shiny look', pc);
  await shot('pc');

  // Save and load with the shiny in the box, then in the party.
  const saved = await ev(async () => {
    await T.close(); DBG.G.save();
    const a = T.St.loadGame().box[0];
    DBG.run(() => DBG.G.openPC()); await DBG.adv(0.3); T.click('.pcard[data-i="b0"]'); await DBG.adv(0.3); await T.close();
    const S = DBG.G.S; S.party.unshift(S.party.pop()); DBG.G.save();
    const L = T.St.loadGame(); DBG.start(L); await DBG.adv(1.5); await T.until(() => DBG.fol && !DBG.G.busy);
    T.caught = DBG.G.S.party[0];
    return { box: a?.shiny, party: T.caught.shiny, look: await T.look(DBG.fol.c, T.caught.id) };
  });
  check(saved.box && saved.party && saved.look === 'shiny', 'save and load keep the shiny look', saved);

  // Evolution by level (Rare Candy) and by stone, through the bag.
  const evolve = (id, lv, item, to, full) => ev(async ([id, lv, item, to, full]) => {
    const G = DBG.G, m = DBG.makeMon(id, lv, { shiny: true }); G.S.party = [m, G.S.party[0]]; DBG.give(item, 1); await DBG.adv(0.3); await T.settle();
    await T.until(() => { if (!DBG.topUI()) DBG.press('KeyB'); return document.querySelector(`[data-i="${item}"]`); }, 5); await DBG.adv(0.3); T.click(`[data-i="${item}"]`); await DBG.adv(0.3); T.click('.pcard[data-i="0"]');
    let seen = null;
    if (full) {
      // Watch the reveal and read the evolved model's colors.
      await T.until(() => { DBG.topUI()?.advance?.(); DBG.topUI()?.advance?.(); return m.id === to; }, 40);
      await DBG.adv(3);
      const ref = T.M.makeCreature(to, true), want = T.sig(ref).join(); ref.dispose();
      seen = false; G.view.scene.traverse((o) => { if (!seen && o.isGroup && T.sig({ obj: o }).join() === want) seen = true; });
    } else DBG.clock.skip = true;
    return seen;
  }, [id, lv, item, to, full]);
  const finish = (to) => ev(async (to) => {
    await T.settle(); DBG.clock.skip = false; await T.until(() => DBG.fol?.key.includes(to), 20);
    const m = DBG.G.S.party[0]; return { id: m.id, shiny: m.shiny, look: await T.look(DBG.fol.c, to) };
  }, to);
  const seen = await evolve('caterpie', 6, 'rarecandy', 'metapod', true);
  check(seen, 'evolution scene reveals the shiny form');
  await shot('evolution');
  let r = await finish('metapod');
  check(r.id === 'metapod' && r.shiny && r.look === 'shiny', 'level evolution keeps the shiny look', r);
  await evolve('staryu', 15, 'waterstone', 'starmie', false);
  r = await finish('starmie');
  check(r.id === 'starmie' && r.shiny && r.look === 'shiny', 'stone evolution keeps the shiny look', r);

  // Level evolution after a won battle.
  r = await ev(async () => {
    const G = DBG.G, m = DBG.makeMon('charmander', 15, { shiny: true }); m.exp = T.D.expFor(16) - 1; G.S.party = [m];
    DBG.clock.skip = true; G.autoBattle = G.autoDialog = true;
    DBG.fight({ foes: [DBG.makeMon('magikarp', 5, { shiny: false })] }); await T.settle();
    DBG.clock.skip = false; G.autoBattle = G.autoDialog = false; await T.until(() => DBG.fol?.key.includes('charmeleon'), 20);
    return { id: m.id, shiny: m.shiny, look: await T.look(DBG.fol.c, 'charmeleon') };
  });
  check(r.id === 'charmeleon' && r.shiny && r.look === 'shiny', 'evolution after battle keeps the shiny look', r);

  // Every species' model differs when shiny, and distant (LOD) drawing keeps it.
  const lod = await ev(async () => {
    const G = DBG.G, ids = Object.keys(T.D.DEX), same = [];
    await T.M.loadCreatures(ids);
    for (const id of ids) { const c = T.M.makeCreature(id, true); if (c.hd && (await T.look(c, id)) !== 'shiny') same.push(id); c.dispose(); }
    const w = await DBG.shiny.roam('pikachu', 8, 40); let body; w.c.obj.traverse((o) => { if (!body && o.isSkinnedMesh && o.material.side !== 1) body = o; });
    const full = body.geometry.index.count, mat = body.material; let drawn = full;
    const hook = body.onBeforeRender; body.onBeforeRender = function (...a) { hook.apply(this, a); if (a[3].drawRange.count >= 0) drawn = Math.min(drawn, a[3].drawRange.count); };
    DBG.draw(); await T.sleep(50); await DBG.settled(); DBG.draw(); DBG.draw();
    return { same, full, drawn, kept: body.material === mat, look: await T.look(w.c, 'pikachu'), glints: T.glints(w.c) };
  });
  check(!lod.same.length, 'every HD species builds a different shiny model', lod.same);
  check(lod.drawn < lod.full && lod.kept && lod.look === 'shiny' && lod.glints, `distant LOD keeps the shiny look (${lod.drawn / 3} of ${lod.full / 3} triangles)`, lod);
  await shot('roamer');

  // Old saves without the field.
  const extra = (process.env.SAVES || '').split(',').filter(Boolean).map((f) => fs.readFileSync(f, 'utf8'));
  const old = await ev(async (extra) => {
    const KEY = 'pokemon-red-3d-save-v1', out = [], kept = [];
    DBG.G.save(); const mine = JSON.parse(localStorage.getItem(KEY)); mine.box = [mine.party[0]].map((m) => ({ ...m, uid: m.uid + 1 }));
    for (const raw of [JSON.stringify(mine), ...extra]) {
      const s = JSON.parse(raw); for (const m of [...s.party, ...s.box]) delete m.shiny; delete s.shinySeed;
      localStorage.setItem(KEY, JSON.stringify(s)); const L = T.St.loadGame();
      DBG.start(L); await DBG.adv(1.5); await T.until(() => DBG.fol, 20);
      DBG.press('KeyP'); await DBG.adv(0.5); const marks = document.querySelectorAll('.ico.shiny, .shbadge').length; await T.close();
      out.push([...L.party, ...L.box].every((m) => m.shiny === false) && !marks && (await T.look(DBG.fol.c, DBG.fol.m.id)) === 'normal' && !T.glints(DBG.fol.c));
      // The same save with shinies caught before this feature was reworked.
      for (const m of [...s.party, ...s.box]) m.shiny = true;
      localStorage.setItem(KEY, JSON.stringify(s)); const K = T.St.loadGame();
      DBG.start(K); await DBG.adv(1.5); await T.until(() => DBG.fol, 20);
      kept.push([...K.party, ...K.box].every((m) => m.shiny === true) && (await T.look(DBG.fol.c, DBG.fol.m.id)) === 'shiny');
    }
    return { out, kept };
  }, extra);
  check(old.out.every(Boolean), `saves without the shiny field load as normal (${old.out.length})`, old);
  check(old.kept.every(Boolean), `shinies in existing saves stay shiny (${old.kept.length})`, old);

  const errs = await ev(() => DBG.G.errors || []);
  check(!errs.length, 'no game errors', errs);
  if (fails.length) throw new Error(fails.length + ' shiny checks failed');
  console.log('All shiny checks passed.');
};
