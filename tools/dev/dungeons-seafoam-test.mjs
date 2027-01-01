// Plays the upper Seafoam floors without Strength: the way in from the sea, the slick run, the secret,
// both trainers, the camp supplies, the hoist between B3F and 1F, the reserved chambers and old saves.
//   node tools/dev/shot.mjs '?debug' /tmp/sf tools/dev/dungeons-seafoam-test.mjs --w 480 --h 270
export default async ({ eval: ev, step }) => {
  await step(0.2);
  const out = await ev(async () => {
    const G = DBG.G, res = [], A = G.campaign.AREAS;
    const { GOALS } = await import('/src/campaign/chapters/index.js');
    const { SPOTS, HOIST, CHUTE } = await import('/src/campaign/chapters/cinnabar/floors/seafoam/layout.js');
    const ok = (c, what) => res.push(`${c ? 'ok  ' : 'FAIL'} ${what}`);
    const F = (k) => !!G.S.flags[k], dist = ([x, z]) => Math.hypot(G.player.x - x, G.player.z - z);
    Object.assign(G, { autoDialog: true, autoBattle: true, autoChoice: 0, noRender: true, noEnc: true }); DBG.clock.skip = true;
    const tick = (ms = 20) => new Promise((q) => setTimeout(q, ms));
    const settle = async () => { for (let k = 0; k < 6000 && G.busy; k++) { const t = DBG.topUI(); if (t) { t.advance?.(); if (!t.advance) DBG.press('Enter'); } await DBG.adv(0.05); if (k % 50 === 0) await tick(5); } };
    const rest = async () => { await settle(); for (let i = 0; i < 10; i++) { await tick(); await DBG.adv(0.1); } await settle(); };
    const party = [['blastoise', 80], ['venusaur', 80]];
    const stage = async (o) => { const was = G.S; DBG.stage('secretkey', { party, ...o }); for (let i = 0; i < 300 && (G.S === was || G.mode !== 'play' || G.area?.id !== o.area); i++) { await DBG.adv(0.1); await tick(); } await DBG.adv(1); await rest(); };
    const go = async (a, x = A[a].start.x, z = A[a].start.z) => { DBG.warp(a, x, z, 0); await rest(); };
    const talk = async (id) => { if (!G.npcs.some((n) => n.id === id)) return ok(false, id + ' present'); DBG.talk(id); await rest(); };
    const walk = async ([x, z], r = 2.5) => { DBG.goal = { x, z, r }; for (let i = 0; i < 12 && dist([x, z]) > r; i++) { await DBG.auto(10); await settle(); } DBG.goal = null; return dist([x, z]) <= r + 0.5; };
    const keep = GOALS.secretkey;
    const travel = async (area, x, z) => {
      GOALS.secretkey = () => ({ t: 'test', area, x: x ?? A[area].start.x, z: z ?? A[area].start.z });
      const seen = [G.area.id];
      for (let i = 0; i < 80 && G.area.id !== area; i++) { await DBG.auto(10); await settle(); if (seen.at(-1) !== G.area.id) seen.push(G.area.id); }
      GOALS.secretkey = keep; return seen.join(' > ');
    };

    const cave = A.k_sea.portals.seafoam;
    await stage({ area: 'k_sea', x: cave.spawn.x, z: cave.spawn.z });
    delete G.S.bag.hm_strength; delete G.S.flags.hm_strength;
    ok(await travel('seafoam_1f') === 'k_sea > seafoam_1f', 'enter 1F from k_sea');
    ok(await travel('k_sea', cave.spawn.x, cave.spawn.z) === 'seafoam_1f > k_sea', 'leave 1F for k_sea');
    await travel('seafoam_1f');
    await talk('cin_fl_s_guide');
    ok(await walk(SPOTS.seafoam_1f.hoistAt), 'walk to the upper hoist');
    await talk('cin_fl_s_hoist_top'); ok(G.area.id === 'seafoam_1f' && !F(HOIST), 'hoist is locked before B3F is reached');

    await go('seafoam_b1');
    const run = CHUTE.path;
    ok(await walk(run[0], 1), 'walk to the slick run');
    DBG.tp(...run[1]); await rest(); ok(dist(run.at(-1)) < 1, 'slick run carries the player across');
    DBG.tp(...run.at(-2)); await rest(); ok(dist(run[0]) < 1, 'slick run carries the player back');
    ok(await walk([-33, 3]), 'reach Chime Hollow'); await DBG.adv(0.5); ok(F('xd_cin_fl_s_chimes'), 'Chime Hollow discovered');
    await talk('cin_fl_s_t1'); ok(F('t_cin_fl_s_t1'), 'beat the B1F trainer');

    await go('seafoam_b2');
    ok(await walk(SPOTS.seafoam_b2.hilde), 'walk to the camp');
    G.S.party[0].hp = 1; await talk('cin_fl_s_hilde'); ok(G.S.party[0].hp === 1, 'the camp does not heal');
    const had = G.S.bag.hyperpotion || 0; await talk('x_cin_fl_s_f9'); ok(G.S.bag.hyperpotion === had + 3, 'pick up the camp supplies');
    DBG.heal();

    for (const id of ['seafoam_b2', 'seafoam_b3']) {
      const s = A[id].sites[0]; await go(id, ...s.at);
      let bad = 0;
      for (let x = -9.5; x <= 9.5; x += 1) for (let z = -9.5; z <= 9.5; z += 1) { const px = s.at[0] + x, pz = s.at[1] + z; if (!G.area.inside(px, pz) || G.area.navBlocked(px, pz, 0.4)) bad++; }
      ok(!bad, `${id} chamber is clear${bad ? ` (${bad} blocked)` : ''}`);
      ok(DBG.findPath(G.area, { x: s.entry[0], z: s.entry[1] }, { x: s.exit[0], z: s.exit[1] }).length > 0, `${id} chamber entry leads to exit`);
    }
    await talk('cin_fl_s_t2'); ok(F('t_cin_fl_s_t2'), 'beat the B3F trainer');

    await go('seafoam_1f');
    const down = await travel('seafoam');
    ok(down === 'seafoam_1f > seafoam_b1 > seafoam_b2 > seafoam_b3 > seafoam', 'descend without Strength: ' + down);
    ok(F(HOIST), 'reaching B4F frees the hoist');

    G.S.flags[HOIST] = 0;
    await go('seafoam_b3', -27, -15);
    ok(!F(HOIST), 'hoist waits to be found');
    ok(await walk(SPOTS.seafoam_b3.hoistAt, 1.5), 'walk to the lower hoist'); await rest();
    ok(F(HOIST), 'finding the lower hoist frees it');
    await talk('cin_fl_s_hoist_low'); ok(G.area.id === 'seafoam_1f' && dist(SPOTS.seafoam_1f.hoistAt) < 1.5, 'ride up to 1F');
    await talk('cin_fl_s_hoist_top'); ok(G.area.id === 'seafoam_b3' && dist(SPOTS.seafoam_b3.hoistAt) < 1.5, 'ride back down to B3F');

    // saves from before the upper floors existed
    await stage({ area: 'seafoam', x: 0, z: -12, flags: { b_cin_ice_1: 1 } });
    ok(F(HOIST), 'old save in B4F gets the hoist');
    const up = await travel('k_sea', cave.spawn.x, cave.spawn.z);
    ok(up.endsWith('> k_sea'), 'old save walks out: ' + up);
    await stage({ area: 'k_sea', x: cave.spawn.x, z: cave.spawn.z, flags: { cin_articuno: 1 } });
    await travel('seafoam_1f'); ok(F(HOIST), 'old save that met Articuno may ride down');
    if (G.errors?.length) res.push('FAIL ' + G.errors.join('\n'));
    return res.join('\n');
  });
  console.log(out);
  if (out.includes('FAIL')) process.exitCode = 1;
};
