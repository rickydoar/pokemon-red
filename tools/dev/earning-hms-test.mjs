// Each HM comes from one giver only, after that giver's task.
// [ONLY=flash,fly,strength,none,saves,pilot] node tools/dev/shot.mjs '?debug' /tmp/ehm tools/dev/earning-hms-test.mjs --w 480 --h 270
const only = (process.env.ONLY || '').split(',').filter(Boolean);

export default async ({ eval: ev, step }) => {
  await step(0.2);
  await ev(async () => {
    const G = DBG.G;
    Object.assign(G, { autoDialog: true, autoBattle: true, autoChoice: 0, noRender: true, noEnc: true }); DBG.clock.skip = true;
    const { objective } = await import('/src/story.js');
    const { DEX } = await import('/src/data.js');
    const T = (window.T = { out: [], objective });
    T.F = await import('/src/campaign/hm/earn/flash.js');
    T.Y = await import('/src/campaign/hm/earn/fly.js');
    T.L = await import('/src/campaign/hm/earn/layout.js');
    T.ok = (c, m, info = '') => T.out.push(`${c ? 'ok  ' : 'FAIL'} ${m}${info !== '' && !c ? ' ' + JSON.stringify(info) : ''}`);
    T.settle = async () => { for (let k = 0; k < 4000 && G.busy; k++) { const t = DBG.topUI(); if (t) { t.advance?.(); DBG.press('Enter'); } await DBG.adv(0.05); if (k % 50 === 0) await new Promise((q) => setTimeout(q, 5)); } };
    T.stage = async (st, area, at, o = {}) => {
      G.autoDialog = true; G.steer = null;
      await DBG.load(area);
      let up = false;
      DBG.stage(st, { area, ...(at ? { x: at[0], z: at[1] } : {}), party: [['charizard', 80], ['blastoise', 80], ['venusaur', 80]], ...o, flags: { fuch_safari: 1, ...o.flags } }).then(() => { up = true; });
      for (let k = 0; k < 1500 && !up; k++) { await DBG.adv(0.05); await new Promise((r) => setTimeout(r, 10)); }
      await DBG.adv(0.5); await T.settle();
      for (const n of G.npcs) if (n.trainer) n.sight = 0;
    };
    T.go = async (area, at) => { await DBG.load(area); const D = G.campaign.AREAS[area]; DBG.place(area, at?.[0] ?? D.start.x, at?.[1] ?? D.start.z, 0); await DBG.adv(0.3); await T.settle(); for (const n of G.npcs) if (n.trainer) n.sight = 0; };
    T.run = async (fn) => { G.log = []; DBG.run(fn); await DBG.adv(0.1); await T.settle(); await DBG.adv(0.2); return G.log.join(' '); };
    T.talk = async (id) => {
      for (let i = 0; i < 100 && !G.npcs.some((n) => n.id === id); i++) { await DBG.adv(0.05); await new Promise((r) => setTimeout(r, 20)); }
      if (!G.npcs.some((n) => n.id === id)) { T.ok(false, `${id} is present`); return ''; }
      G.log = []; DBG.talk(id); await DBG.adv(0.1); await T.settle(); await DBG.adv(0.2); return G.log.join(' ');
    };
    T.here = (id) => G.npcs.some((n) => n.id === id);
    T.dex = (n) => { G.S.dex = {}; Object.keys(DEX).slice(0, 30).forEach((id, i) => { G.S.dex[id] = i < n ? 2 : 1; }); };
    T.hms = () => Object.keys(G.S.bag).filter((k) => k.startsWith('hm_') && G.S.bag[k]).sort().join();
    T.pilot = async (done, max = 80) => { const seen = new Set(); for (let i = 0; i < max && !done(); i++) { DBG.heal(); await DBG.auto(10); await T.settle(); seen.add(G.area.id); } return [...seen].join(','); };
  });

  let fails = 0;
  const run = async (name, fn) => {
    if (only.length && !only.includes(name)) return;
    const out = await ev(async (src) => {
      T.out = [];
      try { await (0, eval)(`(${src})`)(); } catch (e) { T.ok(false, 'threw ' + (e.stack || e)); }
      if (DBG.G.errors?.length) T.ok(false, 'errors', DBG.G.errors.splice(0));
      return T.out;
    }, fn.toString());
    console.log(`-- ${name}\n${out.join('\n')}`);
    fails += out.filter((l) => l.startsWith('FAIL')).length;
  };

  await run('flash', async () => {
    const G = DBG.G, { MEADOW, GATEHOUSE, TREE } = T.L, A = G.campaign.AREAS;
    await T.stage('lavender', 'k_vermilion');
    let o = T.objective();
    T.ok(o.area === GATEHOUSE && /Flash/.test(o.t) && /Diglett/.test(o.side), 'after Surge the objective sends the player for Flash', o);
    await T.go('diglett', [-36, -4]);
    T.ok(!T.here('verm_aide'), 'the aide no longer waits in the cave');
    T.ok(/Route 2 East/.test(await T.talk('verm_campnote')) && !G.S.bag.hm_flash, 'a note at the camp points the way');
    await T.run(() => G.campaign.go(A.diglett.portals[MEADOW])); await DBG.adv(0.5); await T.settle();
    T.ok(G.area.id === MEADOW, 'the side stair leads to Route 2 East', G.area.id);
    T.ok(/Cut the small tree/.test(T.objective().side), 'the objective mentions the tree', T.objective());
    // the tree is the only way through
    const D = A[MEADOW], b = D.blocks.find((q) => q.id === TREE);
    let gap = false; for (let x = D.box[0]; x <= D.box[2]; x += 0.25) if (G.area.inside(x, b.z) && !G.area.blocked(x, b.z, 0.3)) gap = true;
    T.ok(!gap, 'the tree seals the way to the gatehouse');
    delete G.S.bag.hm_cut;
    T.ok(/S\.S\. Anne/.test(await T.talk('blk_' + TREE)) && !G.S.flags['b_' + TREE], 'without Cut the tree names the captain');
    DBG.give('hm_cut'); await T.talk('blk_' + TREE);
    T.ok(!!G.S.flags['b_' + TREE], 'Cut clears the tree');
    await T.run(() => G.campaign.go(D.portals[GATEHOUSE])); await DBG.adv(0.5); await T.settle();
    T.ok(G.area.id === GATEHOUSE, 'the gatehouse can be entered', G.area.id);
    T.dex(9);
    let s = await T.talk('verm_aide');
    T.ok(!G.S.bag.hm_flash && /Only 9 species/.test(s), 'nine registered species are refused, however many were seen', s);
    o = T.objective();
    T.ok(/9\/10/.test(o.t), 'the objective counts the species', o);
    T.dex(10);
    s = await T.talk('verm_aide');
    T.ok(G.S.bag.hm_flash === 1 && G.S.flags.verm_flash, 'ten registered species earn Flash', s);
    await T.talk('verm_aide');
    T.ok(G.S.bag.hm_flash === 1, 'Flash is given once');
    T.ok(T.objective().area === 'k_route9', 'the objective returns to Rock Tunnel', T.objective());
    T.ok(D.enc.length >= 10, 'the meadow holds enough species');
  });

  await run('fly', async () => {
    const G = DBG.G, { FLOCK, QUEST } = T.Y, A = G.campaign.AREAS;
    await T.stage('snorlax', 'k_cycling', [60, -143], { flags: { b_fuch_cut16: 1 } });
    await T.talk('fuch_skye');
    T.ok(!G.S.bag.hm_fly && !G.S.flags[QUEST], 'Skye gives nothing to a visitor who just walks in');
    for (const [area, id] of [['k_route12', 'fuch_lax_e'], ['k_cycling', 'fuch_lax_w']]) {
      const [x, z] = A[area].at.snorlax;
      await T.stage('snorlax', area, area === 'k_route12' ? [x, z - 5] : [x + 5, z]);
      const s = await T.talk(id);
      T.ok(G.S.flags['b_' + id] && !G.S.bag.hm_fly && !G.S.flags.snorlax, `${id}: waking Snorlax gives no HM`, s);
      T.ok(/Route 16/.test(s), `${id}: a note says where Skye lives`, s);
      T.ok(!!G.S.flags[QUEST] === (area === 'k_route12'), `${id}: only the eastern note starts the search`);
      T.ok(!G.npcs.some((n) => n.id.startsWith(id + '_')), `${id}: nobody lands beside the player`);
      const o = T.objective();
      T.ok(o.area === 'k_cycling' && (area === 'k_route12' ? /0\/3/ : /Skye/).test(o.t), `${id}: the objective points onward`, o);
    }
    await T.go('k_cycling', [60, -143]);
    await T.talk('fuch_skye');
    T.ok(G.S.flags[QUEST] && !G.S.bag.hm_fly, 'Skye asks for her fledglings');
    T.ok(/0\/3/.test(T.objective().t) && /Seabreeze/.test(T.objective().side), 'the objective names the first hiding place', T.objective());
    // a wrong answer by hand
    const api = G.campaign.api, choose = api.choose, picks = ['salt', 'leave'];
    api.choose = async () => picks.shift(); G.autoDialog = false;
    let s = await T.talk(FLOCK[0].id);
    api.choose = choose; G.autoDialog = true;
    T.ok(!G.S.flags[FLOCK[0].id] && /cracker/.test(s), 'the wrong treat does not win Pip over', s);
    for (const f of FLOCK) {
      await T.talk('fuch_skye');
      T.ok(!G.S.bag.hm_fly, `no Fly before ${f.name} is home`);
      DBG.tp(f.at[0] + 2, f.at[1] + 1);
      await T.talk(f.id);
      T.ok(!!G.S.flags[f.id], `${f.name} is rescued`);
    }
    T.ok(/Return to Skye/.test(T.objective().t), 'the objective leads home', T.objective());
    DBG.tp(60, -144);
    s = await T.talk('fuch_skye');
    T.ok(G.S.bag.hm_fly === 1 && G.S.flags.snorlax, 'Skye rewards the rescue with Fly', s);
  });

  await run('strength', async () => {
    const G = DBG.G;
    await T.stage('strength', 'warden_house', [0, 1]);
    delete G.S.bag.goldteeth;
    await T.talk('fuch_warden');
    T.ok(!G.S.bag.hm_strength && !G.S.flags.strength, 'the warden wants the actual Gold Teeth');
    T.ok(T.objective().area === 'k_safari', 'and the objective leads to them', T.objective());
    await T.go('k_safari', [104, -14]);
    T.ok(!T.here('fuch_teeth'), 'the teeth cannot be taken past the Rhyhorn');
    const fight = G.fight; G.fight = async () => 'run';
    await T.talk('fuch_teethbull'); G.fight = fight;
    T.ok(!G.S.flags.fuch_teethbull && T.here('fuch_teethbull'), 'running away leaves the Rhyhorn on guard');
    await T.talk('fuch_teethbull');
    T.ok(G.S.flags.fuch_teethbull && T.here('fuch_teeth'), 'beating the Rhyhorn uncovers the teeth');
    await T.talk('fuch_teeth');
    await T.go('warden_house', [0, 1]); await T.talk('fuch_warden');
    T.ok(G.S.bag.hm_strength === 1 && G.S.flags.strength, 'the warden trades Strength for the teeth');
  });

  await run('none', async () => {
    const G = DBG.G, A = G.campaign.AREAS, { TUNNEL } = await import('/src/campaign/chapters/lavender/layout/tunnel.js');
    const [x, z] = TUNNEL.spots.hiker;
    await T.stage('lavender', 'rocktunnel', [x, z + 4], { flags: { lav_mouth: 1 } });
    await T.talk('lav_hiker');
    await T.run(() => G.area.hm.dark.flash(false));
    await T.run(() => G.area.hm.dark.locks[0].solveAll());
    T.ok(G.S.flags.lav_asked && !G.S.bag.hm_flash && !G.S.flags.hmc_tunnelseal, 'Rock Tunnel gives no Flash');
    await T.go('rocktunnel_b1'); await T.talk('lav_fl_r_hiker');
    T.ok(!G.S.bag.hm_flash, 'nor does its lower floor');
    // every obstacle, late in the story, with every HM gone
    await T.stage('after', 'fuch_center', null, { flags: { lg_rival23: 1 } });
    for (const k of Object.keys(G.S.bag)) if (k.startsWith('hm_')) delete G.S.bag[k];
    G.autoBattle = false;
    for (const S of Object.values(G.campaign.hm.SITES)) {
      if (!S.gaps.length && !S.dark && !S.cuts.length && !S.flows.some((f) => f.main)) continue;
      await T.go(S.area);
      const H = G.area.hm;
      for (const g of H.gaps) { await T.run(() => g.fly('a')); await T.run(() => g.fly('b')); }
      for (const g of S.gaps) if (g.guide) await T.talk(`hmc_${g.id}_guide`);
      if (S.dark) { await T.run(() => H.dark.flash(false)); if (S.cache) await T.talk(`hmc_${S.area}_cache`); }
      for (const c of S.cuts) await T.run(() => G.campaign.useBlock(A[S.area].blocks.find((b) => b.id === 'hmc_' + c.id)));
      if (S.flows.some((f) => f.main)) await T.run(() => G.campaign.hm.refuseSurf());
      T.ok(!T.hms(), `${S.area}: obstacles hand out no HM`, T.hms());
    }
    G.autoBattle = true;
  });

  await run('saves', async () => {
    const G = DBG.G, { GATEHOUSE } = T.L;
    // HMs held from before stay
    await T.stage('after', 'fuch_center', null, { flags: { hmc_flashgiven: 1 } });
    const held = T.hms();
    await T.go('k_cycling'); await T.talk('fuch_skye');
    await T.go(GATEHOUSE); await T.talk('verm_aide');
    T.ok(T.hms() === held && held.split(',').length === 5, 'HMs already held are kept', T.hms());
    // an old save past Rock Tunnel that never took Flash
    delete G.S.bag.hm_flash; T.dex(12);
    await T.talk('verm_aide');
    T.ok(!!G.S.bag.hm_flash, 'a late save can still earn Flash');
    // an old save that woke Snorlax and never met Skye
    await T.stage('snorlax', 'k_route12', [67, -70], { flags: { b_fuch_lax_e: 1 } });
    T.ok(T.objective().area === 'k_cycling' && !G.S.bag.hm_fly, 'an old save beside the woken Snorlax is sent to Skye', T.objective());
    // the other givers stay
    await T.stage('after', 'ssanne');
    delete G.S.bag.hm_cut; await T.talk('verm_captain');
    T.ok(!!G.S.bag.hm_cut, 'the captain still gives Cut late in the game');
    await T.go('k_safari'); delete G.S.bag.hm_surf; await T.talk('fuch_keeper');
    T.ok(!!G.S.bag.hm_surf, 'the hermit still gives Surf');
    await T.go('warden_house'); delete G.S.bag.hm_strength; await T.talk('fuch_warden');
    T.ok(!!G.S.bag.hm_strength, 'the warden still gives Strength');
  });

  await run('pilot', async () => {
    const G = DBG.G;
    await T.stage('lavender', 'rocktunnel', null, { flags: { lav_mouth: 1 }, party: [['arcanine', 80]] });
    G.S.box = []; T.dex(8);
    let seen = await T.pilot(() => G.S.bag.hm_flash);
    T.ok(G.S.bag.hm_flash && T.F.registered() >= 10, 'autopilot leaves Rock Tunnel, fills the Pokédex and earns Flash', [seen, G.objective?.t]);
    await T.stage('surf', 'k_fuchsia', null, { flags: { b_fuch_lax_e: 1, fuch_teeth: 1, hmc_gymrock_met: 1 } });
    delete G.S.bag.hm_fly; DBG.give('goldteeth');
    seen = await T.pilot(() => G.S.bag.hm_fly, 100);
    T.ok(!!G.S.bag.hm_fly, 'autopilot earns a missing Fly', [seen, G.objective?.t, G.player.x, G.player.z]);
  });

  if (fails) throw new Error(fails + ' checks failed');
};
