// Plays the optional content and edge cases of the Cinnabar chapter.
//   node tools/dev/shot.mjs '?debug' /tmp/side src/campaign/chapters/cinnabar/dev/side-test.mjs --w 480 --h 270
export default async ({ eval: ev, step }) => {
  await step(0.2);
  const out = await ev(async () => {
    const G = DBG.G, res = [];
    const ok = (c, what) => res.push(`${c ? 'ok  ' : 'FAIL'} ${what}`);
    Object.assign(G, { autoDialog: true, autoBattle: true, autoChoice: 0, noRender: true, noEnc: true }); DBG.clock.skip = true;
    DBG.stage('secretkey', { area: 'k_sea', party: [['blastoise', 80], ['venusaur', 80], ['raichu', 80]] });
    while (!G.area) { await DBG.adv(0.1); await new Promise((q) => setTimeout(q, 20)); }
    await DBG.adv(1);
    const settle = async (pick) => {
      for (let k = 0; k < 6000 && G.busy; k++) {
        const t = DBG.topUI();
        if (t?.opts && pick !== undefined) { t.el.querySelector(`[data-i="${pick}"]`).click(); G.autoDialog = true; }
        else if (t) { t.advance?.(); if (!t.advance) DBG.press('Enter'); }
        await DBG.adv(0.05); if (k % 50 === 0) await new Promise((q) => setTimeout(q, 5));
      }
    };
    const npc = (id) => G.npcs.find((n) => n.id === id);
    const go = async (a, x, z) => { DBG.warp(a, x, z, 0); await settle(); await DBG.adv(0.5); await settle(); for (let i = 0; i < 40; i++) { await new Promise((q) => setTimeout(q, 25)); await DBG.adv(0.05); } };
    const talk = async (id, pick) => {
      const n = npc(id); if (!n) { if (!F(id) && !F(id.replace('blk_', 'b_'))) ok(false, `${id} present`); return; }
      if (pick !== undefined) G.autoDialog = false;
      DBG.talk(id); await settle(pick); G.autoDialog = true; await DBG.adv(0.2); await settle();
    };
    const walk = async (x, z, r = 2.5) => {
      DBG.goal = { x, z, r };
      for (let i = 0; i < 12 && Math.hypot(G.player.x - x, G.player.z - z) > r; i++) { await DBG.auto(10); await settle(); }
      DBG.goal = null; return Math.hypot(G.player.x - x, G.player.z - z) <= r + 0.5;
    };
    const F = (k) => !!G.S.flags[k];
    const { NPCS } = await import('/src/story.js');
    const mine = NPCS.filter((n) => G.campaign.AREAS[n.area]?.chapter === 'cinnabar');
    res.push(`trainers ${mine.filter((n) => n.trainer).length}, finds ${mine.filter((n) => n.id.startsWith('x_cin')).length}`);

    // sea
    const sw = npc('cin_s1'); ok(sw && sw.x === sw.d.x && sw.z === sw.d.z, 'swimmer keeps its spot while ashore');
    ok(await walk(104, -40), 'walk off the pier into the sea'); ok(G.campaign.surfing, 'surfing');
    ok(F('t_cin_s1') || (await walk(101, -30, 1.5), await DBG.adv(1), await settle(), F('t_cin_s1')), 'swimmer spots the player');
    ok(await walk(-85, -33), 'reach the hidden cove'); await DBG.adv(0.5); ok(F('xd_cin_cove'), 'cove discovered');
    ok(await walk(-18, 22), 'reach Seafoam shore');

    // seafoam
    await go('seafoam', 0, 46);
    ok(await walk(0, -10), 'push the first boulder'); ok(F('b_cin_ice_1'), 'boulder 1 moved');
    await talk('blk_cin_torrent'); ok(!F('cin_dammed'), 'torrent blocks');
    ok(await walk(-31, -8), 'reach west boulder'); await talk('blk_cin_ice_w'); ok(!F('cin_dammed'), 'one boulder is not enough');
    ok(await walk(31, -10), 'reach east boulder'); await talk('blk_cin_ice_e'); ok(F('cin_dammed'), 'torrent dammed');
    ok(await walk(33, -40), 'reach grotto'); await DBG.adv(0.5); ok(F('xd_cin_grotto'), 'grotto discovered');
    ok(await walk(0, -57), 'reach Articuno'); await talk('cin_articuno'); ok(F('cin_articuno') && !npc('cin_articuno'), 'Articuno resolved');

    // town and side quest
    await go('k_cinnabar', 18, 30);
    DBG.run(() => G.campaign.go(G.campaign.AREAS.k_cinnabar.portals.cin_gym)); await settle(); ok(G.area.id === 'k_cinnabar', 'gym locked without key');
    DBG.give('helix');
    await talk('cin_nils'); ok(F('cin_nils'), 'quest started');
    for (let i = 0; i < 3; i++) { const n = npc('cin_stake' + i); ok(await walk(n.x, n.z), 'walk to stake ' + i); await talk(n.id); }
    await talk('cin_nils'); ok(G.S.bag.dome === 1, 'Nils gives the other fossil');
    { const n = npc('cin_amber'); ok(await walk(n.x, n.z, 3), 'walk to amber'); await talk('cin_amber'); ok(G.S.bag.amber === 1, 'got amber'); }

    // lab
    await go('cin_lab', 0, 4);
    for (let i = 0; i < 3; i++) await talk('cin_sorel');
    ok(['omanyte', 'kabuto', 'aerodactyl'].every((id) => G.S.dex[id] === 2), 'all three fossils revived');
    await talk('cin_sorel'); await talk('cin_trader'); ok(G.S.dex.eevee === 2, 'got Eevee');

    // mansion diaries and vault
    await go('mansion1', 0, 18);
    for (let i = 0; i < 3; i++) await talk('cin_diary' + i);
    await go('mansion1', -22, 0); ok(await walk(-35, 0), 'enter vault'); await DBG.adv(0.5); ok(F('xd_cin_vault'), 'vault discovered');
    await go('mansion2', 0, 18);
    for (let i = 3; i < 6; i++) await talk('cin_diary' + i);
    ok(G.S.bag.maxrevive === 2, 'diary reward');

    // gym wrong answer
    G.S.flags.secretkey = 1; DBG.give('secretkey'); DBG.heal();
    await go('cin_gym', -1, 20);
    await talk('cin_machine1', 2); ok(!F('cin_quiz1'), 'stepping away changes nothing');
    await talk('cin_machine1', 1); ok(F('t_cin_g1') && F('cin_quiz1'), 'wrong answer starts a battle and opens the door');
    await talk('cin_g2'); ok(F('cin_quiz2'), 'beating a trainer directly opens the door');
    // Articuno never returns, even for a Champion
    G.S.flags.champion = 1; DBG.heal();
    await go('seafoam', 0, -57); ok(!npc('cin_articuno'), 'Articuno stays gone for a Champion');
    // an old save whose defeated Articuno was due back gets one last encounter
    Object.assign(G.S.flags, { cin_articuno: 1, cin_articuno_fled: 1 });
    await go('seafoam', 0, -57); ok(npc('cin_articuno'), 'old save: a defeated Articuno waits once more');
    await talk('cin_articuno'); ok(!npc('cin_articuno') && F('cin_articuno') && !F('cin_articuno_fled') && !F('cin_articuno_away'), 'Articuno leaves for good');
    await go('k_cinnabar', 18, 30); await go('seafoam', 0, -57); ok(!npc('cin_articuno'), 'Articuno stays gone on the next visit');
    if (G.errors) res.push('FAIL ' + G.errors.join('\n'));
    return res.join('\n');
  });
  console.log(out);
  if (out.includes('FAIL')) process.exitCode = 1;
};
