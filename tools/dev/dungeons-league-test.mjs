// Exercises the added floors of Victory Road and Cerulean Cave: shortcuts, item pickups, Moltres,
// reserved sites, old saves, and the walk from outside Cerulean Cave to Mewtwo.
//   node tools/dev/shot.mjs '?debug' /tmp/dl tools/dev/dungeons-league-test.mjs --w 480 --h 270
export default async ({ eval: ev, step }) => {
  await step(0.2);
  const out = await ev(async () => {
    const G = DBG.G, res = [];
    Object.assign(G, { autoDialog: true, autoBattle: true, autoChoice: 0, noRender: true, noEnc: true }); DBG.clock.skip = true;
    const { AREAS } = G.campaign, { WORLD_PORTALS } = await import('/src/campaign/route.js');
    const { GOALS } = await import('/src/campaign/chapters/index.js');
    const check = (ok, m) => res.push(`${ok ? 'ok  ' : 'FAIL'} ${m}`);
    const settle = async () => {
      for (let k = 0; k < 6000 && G.busy; k++) { const t = DBG.topUI(); if (t) { t.advance?.(); DBG.press('Enter'); } await DBG.adv(0.05); if (k % 50 === 0) await new Promise((q) => setTimeout(q, 5)); }
    };
    const party = [['charizard', 95], ['blastoise', 95], ['venusaur', 95]];
    const go = async (a, x, z) => { await DBG.load(a); const D = AREAS[a]; DBG.warp(a, x ?? D.start.x, z ?? D.start.z, 0); await DBG.adv(0.2); await settle(); await DBG.adv(0.3); await settle(); };
    const talk = async (id) => {
      for (let i = 0; i < 100 && !G.npcs.some((n) => n.id === id); i++) { await DBG.adv(0.1); await new Promise((q) => setTimeout(q, 30)); }
      if (!G.npcs.some((n) => n.id === id)) { check(false, `${id} is present in ${G.area.id}`); return; }
      DBG.talk(id); await DBG.adv(0.2); await settle(); await DBG.adv(0.3); await settle();
    };
    const walk = async (done, max = 400) => {
      const seen = [G.area.id]; let t = 0, stuck = 0;
      while (!done() && t < max && stuck < 5) {
        DBG.heal(); const r = await DBG.auto(5); t += r === 'moved' ? 5 : 1; stuck = r === 'stuck' ? stuck + 1 : 0;
        await settle(); if (seen[seen.length - 1] !== G.area.id) seen.push(G.area.id);
      }
      return seen.join(' > ') + (done() ? '' : ` (stopped at ${G.player.x.toFixed(1)},${G.player.z.toFixed(1)})`);
    };
    const supplies = async (spot, find, n) => {
      const m = G.S.party[0], had = G.S.bag.maxrevive || 0; m.hp = 1;
      await talk(spot); check(m.hp === 1, `${spot} is only scenery`);
      await talk('x_' + find); check((G.S.bag.maxrevive || 0) === had + n, `${find} gives Max Revives`);
      DBG.heal();
    };
    const sites = async (a) => {
      for (const s of AREAS[a].sites) {
        const inside = (x, z, m = 0) => Math.abs(x - s.at[0]) < s.size[0] / 2 + m && Math.abs(z - s.at[1]) < s.size[1] / 2 + m;
        const cols = G.area.cols.filter((c) => inside(c.x, c.z, c.r || Math.max(c.hw, c.hd)));
        const ppl = G.npcs.filter((n) => inside(n.x, n.z));
        let bare = 0, all = 0;
        for (let x = -s.size[0] / 2 + 0.75; x < s.size[0] / 2 - 0.5; x += 0.5) for (let z = -s.size[1] / 2 + 0.75; z < s.size[1] / 2 - 0.5; z += 0.5) { all++; if (G.area.inside(s.at[0] + x, s.at[1] + z)) bare++; }
        check(!cols.length && !ppl.length && bare === all, `${s.id} is clear (${cols.length} colliders, ${ppl.length} people, ${bare}/${all} walkable)`);
        check(DBG.findPath(G.area, { x: s.entry[0], z: s.entry[1] }, { x: s.exit[0], z: s.exit[1] }).length > 0, `${s.id} can be crossed`);
      }
    };

    // ---------- Victory Road ----------
    const solved = { lg_rival23: 1, lg_check1: 1, lg_check2: 1, lg_check3: 1, lg_check4: 1, lg_vr1: 1, lg_vr2: 1, lg_vrb1: 1, lg_vrb2: 1, lg_vrb3: 1 };
    // an old save standing in the former roost
    await DBG.stage('lorelei', { area: 'victoryroad', x: -47, z: -31, party, flags: solved }); await DBG.adv(1); await settle();
    check(G.area.id === 'victoryroad' && G.area.inside(G.player.x, G.player.z) && !G.area.blocked(G.player.x, G.player.z, 0.3), 'old save in the 1F roost stands on open floor');
    check(!G.npcs.some((n) => ['lg_moltres', 'lg_v5', 'lg_v6'].includes(n.id)), 'Moltres, Cass and Idris have left 1F');
    await talk('lg_fl_oldnest');
    await talk('lg_fl_hoist_up'); check(G.area.id === 'victoryroad', 'hoist on 1F is shut before 3F is reached');
    let w = await walk(() => G.area.id === 'victoryroad_2f'); check(G.area.id === 'victoryroad_2f', 'walk out of the old roost: ' + w);
    await sites('victoryroad_2f');
    check(AREAS.victoryroad_2f.places.filter((p) => p.id === 'lg_fl_ember').every((p) => p.map === false), 'Ember Roost has no map label');
    const events = [], on = G.area.onEvent; G.area.onEvent = (n, a) => { events.push(n); return on(n, a); };
    const fight = G.fight; let fought = null; G.fight = async (o) => { fought = o; return 'run'; };
    await talk('lg_moltres'); G.fight = fight;
    check(events.includes('moltres') && fought?.foes?.[0]?.id === 'moltres' && G.S.flags.lg_moltres_met, 'Moltres stirs and fights on 2F');
    check(G.S.flags.lg_moltres === 'fled' && !G.npcs.some((n) => n.id === 'lg_moltres'), 'Moltres leaves after the player flees');
    w = await walk(() => G.area.id === 'victoryroad_3f'); check(G.area.id === 'victoryroad_3f' && G.S.flags.lg_fl_hoist, 'climb to 3F opens the hoist: ' + w);
    await sites('victoryroad_3f');
    await supplies('lg_fl_spring', 'lg_fl_f_spring', 1);
    const { NPCS } = await import('/src/story.js');
    for (const id of ['lg_v5', 'lg_v6']) { const l = NPCS.filter((q) => q.id === id); check(l.length === 1 && l[0].area === 'victoryroad_3f' && !l[0].heal, `${id} stands on 3F and gives no heal`); }
    check(!NPCS.some((q) => q.id.startsWith('lg_fl_') && q.heal), 'no added trainer heals');
    await talk('lg_fl_hoist_down'); check(G.area.id === 'victoryroad', 'hoist down to 1F');
    await talk('lg_fl_hoist_up'); check(G.area.id === 'victoryroad_3f', 'hoist back up to 3F');
    w = await walk(() => G.area.id === 'k_indigo'); check(G.area.id === 'k_indigo' && G.S.flags.t_lg_v6, 'past Idris to Indigo Plateau: ' + w);

    // an old save that had already reached the plateau
    await DBG.stage('bruno', { area: 'victoryroad', party, flags: { ...solved, lg_summit: 1, lg_moltres: 1 } }); await DBG.adv(1); await settle();
    check(!!G.S.flags.lg_fl_hoist, 'old save past Victory Road has the hoist');
    await go('victoryroad_2f'); await DBG.adv(1);
    check(!G.npcs.some((n) => n.id === 'lg_moltres'), 'a Moltres caught earlier stays caught');

    // ---------- Cerulean Cave ----------
    const door = WORLD_PORTALS.unknown;
    await DBG.stage('after', { area: 'world', x: door.spawn.x, z: door.spawn.z + 6, party }); await DBG.adv(1); await settle();
    w = await walk(() => G.area.id === 'ceruleancave_1f', 60); check(G.area.id === 'ceruleancave_1f', 'enter Cerulean Cave from outside: ' + w);
    await talk('lg_fl_ccgate_down'); check(G.area.id === 'ceruleancave_1f', 'warp crystal on 1F sleeps before B1F is reached');
    w = await walk(() => G.area.id === 'ceruleancave_2f'); check(G.area.id === 'ceruleancave_2f', 'climb to 2F: ' + w);
    await sites('ceruleancave_2f');
    await supplies('lg_fl_ccwell', 'lg_fl_f_ccwell', 2);
    w = await walk(() => G.area.id === 'ceruleancave'); check(G.area.id === 'ceruleancave' && G.S.flags.lg_fl_ccgate, 'cross the lake and descend to B1F: ' + w);
    await talk('lg_fl_ccgate_up'); check(G.area.id === 'ceruleancave_1f', 'warp crystal up to 1F');
    await talk('lg_fl_ccgate_down'); check(G.area.id === 'ceruleancave', 'warp crystal back down to B1F');
    fought = null; const f2 = G.fight; G.fight = async (o) => { if (o.foes?.[0]?.id === 'mewtwo') { fought = o; return 'run'; } return f2(o); };
    w = await walk(() => !!fought, 600); G.fight = f2;
    check(!!fought && G.S.flags.lg_mewtwo_met, 'walk on to Mewtwo: ' + w);
    check(G.S.flags.lg_mewtwo === 'fled' && GOALS.after().free, 'the objective moves on once Mewtwo is gone');

    // an old save inside B1F can leave on foot
    await DBG.stage('after', { area: 'ceruleancave', x: 0, z: 36, party }); await DBG.adv(1); await settle();
    check(!!G.S.flags.lg_fl_ccgate, 'old save in B1F wakes the warp crystal');
    const keep = GOALS.after; GOALS.after = () => ({ t: 'test', area: 'world', x: door.spawn.x, z: door.spawn.z + 8 });
    w = await walk(() => G.area.id === 'world'); GOALS.after = keep;
    check(G.area.id === 'world', 'walk back out of Cerulean Cave: ' + w);

    if (G.errors?.length) check(false, 'errors ' + JSON.stringify(G.errors).slice(0, 500));
    return res;
  });
  console.log(out.join('\n'));
  const bad = out.filter((l) => l.startsWith('FAIL')).length;
  console.log(bad ? `FAIL ${bad}` : 'PASS');
  if (bad) process.exitCode = 1;
};
