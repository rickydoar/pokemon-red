// Plays real battles against all four legendaries with each outcome (caught, beaten, fled, lost),
// and checks declining, prompt saving, scenery, old saves, the Cerulean Cave gate and the post-game objective.
//   node tools/dev/shot.mjs '?debug' /tmp/leg tools/dev/legendaries-test.mjs --w 480 --h 270
// ONLY=zapdos limits the run to one legendary.
export default async ({ eval: ev, step }) => {
  await step(0.2);
  await ev(async () => {
    const G = DBG.G, T = (window.T = { out: [] });
    // Cerulean Cave skips its scenery under noRender; frames are only drawn on request anyway.
    Object.assign(G, { autoDialog: true, autoBattle: true, autoChoice: 0, noEnc: true }); DBG.clock.skip = true;
    const { debugStage } = await import('/src/campaign/debug.js');
    const { loadGame } = await import('/src/state.js');
    const { GOALS } = await import('/src/campaign/chapters/index.js');
    const { NPCS } = await import('/src/story.js');
    const { WORLD_PORTALS, portalOpen } = await import('/src/campaign/route.js');
    const { legendFate } = await import('/src/campaign/legends/state.js');
    const { AREAS } = G.campaign;
    const flags = { b_cin_ice_1: 1, b_cin_ice_w: 1, b_cin_ice_e: 1, cin_dammed: 1, lg_vr1: 1, lg_vr2: 1 };
    const strong = [['blastoise', 100, ['hydropump']]];

    T.ok = (c, m) => T.out.push(`${c ? 'ok  ' : 'FAIL'} ${m}`);
    T.saved = () => JSON.parse(localStorage.getItem('pokemon-red-3d-save-v1') || '{}');
    T.npc = (id) => G.npcs.find((n) => n.id === id);
    T.settle = async (pick) => {
      for (let k = 0; k < 8000 && G.busy; k++) {
        const t = DBG.topUI();
        if (t?.opts && pick !== undefined) { T.asked = t.text; t.el.querySelector(`[data-i="${pick}"]`).click(); }
        else if (t) { t.advance?.(); if (!t.advance) DBG.press('Enter'); }
        await DBG.adv(0.05); if (k % 50 === 0) await new Promise((q) => setTimeout(q, 5));
      }
    };
    T.fresh = (o = {}) => { const keep = G.S, S = debugStage(o.step || 'after', { party: strong, ...o, flags: { ...flags, ...o.flags } }); G.S = keep; S.bag = { masterball: 1 }; return S; };
    T.use = (S) => { G.S = S; DBG.heal(); };
    T.enter = async (area, x, z) => { await DBG.load(area); DBG.warp(area, x, z, Math.PI); await DBG.adv(0.1); await T.settle(); await DBG.adv(0.3); await T.settle(); };
    T.talk = async (id, pick) => {
      G.log = []; T.asked = null; G.autoDialog = pick === undefined;
      DBG.talk(id); await DBG.adv(0.05); await T.settle(pick); G.autoDialog = true; await DBG.adv(0.2);
      return G.log.join(' ');
    };
    T.reload = async () => { await DBG.start(loadGame()); await DBG.adv(0.3); await T.settle(); };
    T.goal = () => GOALS.after();
    T.def = (id) => NPCS.find((n) => n.id === id);
    Object.assign(T, { AREAS, WORLD_PORTALS, portalOpen, legendFate, NPCS });

    // How cleared each lair's scenery is: 0 while its legendary waits, 1 once it has gone.
    T.cleared = {
      zapdos: (A) => 1 - A.plantFx.uCharge.value,
      articuno: (A) => (1 - A.foam.C.U.uDais.value.w) / 0.9,
      moltres: (A) => A.emberFx.cooled(),
      mewtwo: (A) => (A.sanctumFx.orbit.visible ? A.sanctumFx.st.calm * 0.5 : A.sanctumFx.st.calm),
    };
    T.lair = async (id) => { await DBG.adv(6, 0.1); return T.cleared[id](G.area); };

    /** Fights for real and steers the battle to `fate`. */
    T.fight = async (L, fate) => {
      const fight = G.fight, after = G.afterBattle, dex = G.logDex, seen = (T.seen = {});
      if (dex) G.logDex = (m) => { seen.dex = T.saved(); return dex(m); };
      G.fight = async (o) => {
        seen.foe = o.foes[0]; seen.before = T.saved().flags?.[L.key];
        const done = fight(o);
        if (fate === 'fled') { G.battle.runs = 5; G.battle.chooseAction = async () => ({ run: 1 }); }
        const r = await done;
        seen.r = r; seen.after = T.saved(); seen.area = G.area.id;
        return r;
      };
      G.afterBattle = () => { after(); seen.early = T.saved(); };
      if (fate === 'lost') { G.S.party = [DBG.makeMon('magikarp', 2, { shiny: false })]; G.S.party[0].hp = 1; G.battleScript = [{ e: 'tackle', eDmg: 999, hold: 0 }]; }
      if (fate === 'beaten') G.battleScript = [{ p: 'hydropump', pDmg: 9999, hold: 0 }];
      if (fate === 'caught') G.battleScript = [{ item: 'masterball', hold: 0 }];
      const said = await T.talk(L.key);
      G.fight = fight; G.battleScript = null;
      G.afterBattle = after; if (dex) G.logDex = dex;
      return said;
    };
    await DBG.stage('after', { area: 'cin_center', party: strong }); await DBG.adv(0.5); await T.settle();
  });

  let bad = 0;
  const part = async (fn, arg) => {
    const out = await ev(async ([src, arg]) => { window.T.out = []; try { await (0, eval)(`(${src})`)(window.T, DBG.G, arg); } catch (e) { window.T.out.push('FAIL ' + (e.stack || e)); } return window.T.out; }, [fn.toString(), arg]);
    console.log(out.join('\n')); bad += out.filter((l) => l.startsWith('FAIL')).length;
  };

  const ALL = [
    { id: 'zapdos', key: 'lav_zapdos', area: 'powerplant', lv: 50, away: 'rt_center', npc: 'lav_engineer', caught: 'travelling with you' },
    { id: 'articuno', key: 'cin_articuno', area: 'seafoam', lv: 50, away: 'seafoam_b3' },
    { id: 'moltres', key: 'lg_moltres', area: 'victoryroad_2f', lv: 50, away: 'victoryroad_3f', npc: 'lg_fl_watcher', caught: 'You caught it' },
    { id: 'mewtwo', key: 'lg_mewtwo', area: 'ceruleancave', lv: 70, away: 'ceruleancave_1f', npc: 'lg_researcher', caught: 'actually caught' },
  ];

  await part(async (T) => {
    const door = T.WORLD_PORTALS.unknown;
    T.use(T.fresh({ step: 'champion' })); T.ok(!T.portalOpen(door), 'Cerulean Cave is shut before the Champion falls');
    T.use(T.fresh()); T.ok(T.portalOpen(door), 'Cerulean Cave opens for the Champion');
    T.ok(T.goal().area === 'ceruleancave', 'post-game objective leads to Cerulean Cave');
    const m = T.def('lg_mewtwo');
    T.ok(!T.NPCS.some((n) => n !== m && n.area === m.area && Math.hypot(n.x - m.x, n.z - m.z) < 15), 'Mewtwo waits alone in its sanctum');
  });

  for (const L of ALL) {
    if (process.env.ONLY && process.env.ONLY !== L.id) continue;
    await part(async (T, G, L) => {
      const d = T.def(L.key);
      T.ok(d?.area === L.area && T.NPCS.filter((n) => n.mon === L.id).length === 1, `${L.id} lives in ${L.area}`);
      T.at = () => T.enter(L.area, d.x + Math.sin(d.yaw) * 3.5, d.z + Math.cos(d.yaw) * 3.5);
      T.leave = () => { const D = T.AREAS[L.away]; return T.enter(L.away, D.start.x, D.start.z); };
      T.use(T.fresh()); await T.at();
      T.ok(!!T.npc(L.key) && (await T.lair(L.id)) < 0.05, `${L.id} waits and its lair is lit`);
      const fight = G.fight; let fought = false; G.fight = async () => { fought = true; return true; };
      await T.talk(L.key, 1); G.fight = fight;
      T.ok(/only chance/.test(T.asked || '') && /gone for good/.test(T.asked || ''), `${L.id}: prompt warns this is the only chance`);
      T.ok(!fought && !!T.npc(L.key) && !G.S.flags[L.key], `${L.id}: declining keeps it there`);
      T.lines = {};
    }, L);

    for (const fate of ['caught', 'beaten', 'fled', 'lost']) await part(async (T, G, [L, fate]) => {
      const tag = `${L.id} ${fate}`;
      localStorage.removeItem('pokemon-red-3d-save-v1');
      T.use(T.fresh()); await T.at();
      const said = await T.fight(L, fate), s = T.seen;
      T.ok(s.foe?.id === L.id && s.foe.lv === L.lv, `${tag}: fought at level ${s.foe?.lv}`);
      T.ok(s.r === { caught: 'caught', beaten: true, fled: 'run', lost: false }[fate], `${tag}: battle ended as ${s.r}`);
      T.ok(!!s.before, `${tag}: saved as the battle started`);
      if (fate === 'caught') T.ok(s.early?.party?.some((m) => m.id === L.id), `${tag}: catch saved before leaving the arena`);
      if (fate === 'caught' && G.logDex) T.ok(s.dex?.flags[L.key] === 'caught' && s.dex.party.some((m) => m.id === L.id), `${tag}: catch saved before the Pokédex entry`);
      if (fate === 'lost') T.ok(s.area !== L.area && s.after?.area === s.area && !!s.after.flags[L.key], `${tag}: saved on waking in ${s.area}`);
      T.ok(G.S.flags[L.key] === fate && T.saved().flags[L.key] === fate, `${tag}: outcome recorded and saved`);
      T.ok(!T.npc(L.key), `${tag}: gone`);
      T.lines[fate] = G.log.slice(-1)[0] || '';
      T.ok(!!T.lines[fate] && !/will be back|come back|will return|another challenge|waiting here/i.test(said), `${tag}: "${T.lines[fate]}"`);
      if (L.id === 'mewtwo') T.ok(T.goal().free && T.goal().area !== L.area, `${tag}: objective moves on`);
      if (fate !== 'lost') T.ok((await T.lair(L.id)) > 0.95, `${tag}: lair cleared`);
      await T.leave(); await T.at();
      T.ok(!T.npc(L.key) && (await T.lair(L.id)) > 0.95, `${tag}: still gone and cleared on the next visit`);
      if (fate === 'lost' || fate === 'fled') {
        await T.reload(); await T.at();
        T.ok(!T.npc(L.key) && T.legendFate(L.id) === fate && (await T.lair(L.id)) > 0.95, `${tag}: still gone after reloading the save`);
      }
      if (L.npc) {
        G.log = []; await T.def(L.npc).talk();
        T.ok(new RegExp(L.caught).test(G.log.join(' ')) === (fate === 'caught'), `${tag}: ${L.npc} speaks to the outcome`);
      }
    }, [L, fate]);

    await part(async (T, G, L) => {
      T.ok(new Set(Object.values(T.lines)).size === 4, `${L.id}: four different farewells`);
      T.use(T.fresh({ flags: { [L.key]: 1 } })); await T.at();
      T.ok(!T.npc(L.key) && T.legendFate(L.id) === 'caught' && (await T.lair(L.id)) > 0.95, `${L.id}: caught in an old save stays gone`);
      // old saves kept no trace of a defeat or escape beyond having met it
      T.use(T.fresh({ flags: { [L.key + '_met']: 1 } })); await T.at();
      T.ok(!!T.npc(L.key), `${L.id}: met but uncaught in an old save is still there`);
      const old = L.id === 'articuno' ? [['secretkey', 'cin_articuno_fled'], ['after', 'cin_articuno_fled'], ['after', 'cin_articuno_away']] : [[null]];
      for (const [st, k] of old) {
        if (k) { T.use(T.fresh({ step: st, flags: { [L.key]: 1, [k]: 1 } })); await T.at(); }
        T.ok(!!T.npc(L.key) && (await T.lair(L.id)) < 0.05, `${L.id}: old save ${k ? `${k} at ${st}` : ''} offers one encounter`);
        await T.fight(L, 'fled');
        G.S.flags.champion = 1; await T.leave(); await T.at();
        T.ok(!T.npc(L.key) && G.S.flags[L.key] === 'fled' && (!k || !G.S.flags[k]), `${L.id}: that encounter is final`);
      }
    }, L);
  }

  await part(async (T, G) => T.ok(!G.errors?.length, 'no errors ' + JSON.stringify(G.errors || []).slice(0, 400)));
  console.log(bad ? `FAIL ${bad}` : 'PASS');
  if (bad) process.exitCode = 1;
};
