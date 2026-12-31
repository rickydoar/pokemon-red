// Exercises the added floors of Pokémon Tower: the keepers' stair, the absence of new heals, the trainers and old saves.
//   node tools/dev/shot.mjs '?debug' /tmp/tt tools/dev/dungeons-tower-test.mjs --w 480 --h 270
export default async ({ eval: ev, step }) => {
  await step(0.2);
  const out = await ev(async () => {
    const G = DBG.G, res = [];
    Object.assign(G, { autoDialog: true, autoBattle: true, autoChoice: 0, noRender: true, noEnc: true }); DBG.clock.skip = true;
    const { F1, F3, F4, F6 } = await import('/src/campaign/chapters/lavender/floors/tower/plan.js');
    const { FLOORS } = await import('/src/campaign/dungeons/floors.js');
    const ok = (c, m) => res.push(`${c ? 'ok  ' : 'FAIL'} ${m}`);
    const settle = async () => {
      await DBG.adv(0.1);
      for (let k = 0; k < 4000 && G.busy; k++) { const t = DBG.topUI(); if (t) { t.advance?.(); DBG.press('Enter'); } await DBG.adv(0.05); if (k % 50 === 0) await new Promise((q) => setTimeout(q, 5)); }
      await DBG.adv(0.8);
    };
    const party = [['charizard', 90], ['blastoise', 90]];
    const stage = async (st, area, o = {}) => { await DBG.load(area); let up = false; DBG.stage(st, { area, party, ...o }).then(() => (up = true)); for (let i = 0; i < 3000 && !up; i++) { await DBG.adv(0.05); await new Promise((q) => setTimeout(q, 10)); } await settle(); };
    const go = async (area, x, z) => { await DBG.load(area); const D = G.campaign.AREAS[area]; DBG.warp(area, x ?? D.start.x, z ?? D.start.z, 0); await settle(); };
    const talk = async (id) => { const n = G.npcs.find((q) => q.id === id); if (!n) { ok(false, `${id} missing in ${G.area.id}`); return; } DBG.tp(n.x, n.z + 2.4); await DBG.adv(0.1); DBG.talk(id); await settle(); };
    const len = (a, b) => { const p = [a, ...DBG.findPath(G.area, a, b), b]; let l = 0; for (let i = 1; i < p.length; i++) l += Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z); return Math.round(l); };

    // before the ghost
    await stage('ghost', 'tower_1f', { flags: { lav_rival: 1 } });
    ok(G.wp?.portal?.to === 'tower1', 'before the ghost the waypoint points up the stairs');
    const desk = G.npcs.find((n) => n.id === 'lav_fl_t_desk');
    ok(desk && Math.hypot(desk.x - F1.spots.reception[0], desk.z - F1.spots.reception[1]) < 0.5, 'receptionist stands behind the counter');
    DBG.tp(desk.x, F1.desk[3] + 0.6); await DBG.adv(0.2);
    ok(Math.hypot(G.player.x - desk.x, G.player.z - desk.z) < desk.r, 'receptionist can be reached across the counter');
    ok(G.campaign.encAt(G.area) === null && G.campaign.roam(G.area) === null, 'no wild encounters on 1F');
    await talk('lav_fl_t_gate1'); ok(G.area.id === 'tower_1f', 'keepers\' stair is shut before the ghost');

    for (const [id, T] of [['tower_1f', F1], ['tower_3f', F3], ['tower_4f', F4], ['tower_6f', F6]]) {
      await go(id);
      const D = G.campaign.AREAS[id], f = FLOORS[id];
      res.push(`     ${id}: ${len(D.portals[f.back].spawn, D.portals[f.next])} m between stairs`);
      G.S.party[0].hp = 1;
      for (const n of G.npcs.filter((q) => q.id.startsWith('lav_fl_t') && !q.trainer)) { DBG.talk(n.id); await settle(); }
      ok(G.S.party[0].hp === 1, `nothing on ${id} heals the team`);
      DBG.heal();
      if (T === F3) {
        const f = G.npcs.find((q) => q.id.includes('lav_fl_t3_find2')), had = G.S.bag.superpotion || 0;
        if (f) await talk(f.id);
        ok(!!G.S.flags.x_lav_fl_t3_find2 && G.S.bag.superpotion === had + 2, 'Super Potions can be picked up on 3F');
      }
      for (const n of G.npcs.filter((q) => q.trainer)) { DBG.talk(n.id); await settle(); ok(!!G.S.flags['t_' + n.id], `${n.name} fought`); }
    }
    await talk('lav_fl_t_gate6'); ok(G.area.id === 'tower_6f', 'upper gate is shut before the ghost');

    // meeting the ghost opens the stair
    await go('tower3', 0, 12);
    for (let i = 0; i < 10 && !G.S.flags.ghost; i++) { await DBG.auto(5); await settle(); }
    ok(!!G.S.flags.ghost, 'ghost met on 7F');
    await go('tower_6f', F6.up[0], F6.up[1] + 3.5);
    ok(G.wp && !G.wp.portal && G.wp.x === F6.spots.gate[0], 'after the ghost the waypoint points at the keepers\' stair');
    for (let i = 0; i < 6 && G.area.id === 'tower_6f'; i++) { await DBG.auto(8); await settle(); }
    ok(G.area.id === 'tower_1f', 'autopilot takes the stair down to 1F');

    // second climb
    await stage('flute', 'tower_1f');
    ok(G.wp && !G.wp.portal && G.wp.x === F1.spots.gate[0], 'on the second climb the waypoint points at the keepers\' stair');
    await talk('lav_fl_t_gate1');
    ok(G.area.id === 'tower_6f' && Math.hypot(G.player.x - F6.arrive[0], G.player.z - F6.arrive[1]) < 1, 'stair arrives on 6F');
    ok(G.wp?.portal?.to === 'tower3', 'from 6F the waypoint leads on to 7F');
    await go('tower3');
    const b = G.campaign.AREAS.tower3.blocks.find((q) => q.id === 'lav_ghost');
    ok(b && !G.S.flags[b.key] && !G.S.flags.lav_marowak && G.player.z > b.z, 'the ghost still bars 7F after the shortcut');

    // both climbs from the front door, by the objective waypoints alone
    for (const st of ['ghost', 'flute']) {
      await stage(st, 'tower_1f'); const seen = [];
      for (let i = 0; i < 80 && !G.S.flags[st]; i++) { if (seen.at(-1) !== G.area.id) seen.push(G.area.id); DBG.heal(); await DBG.auto(10); await settle(); }
      ok(!!G.S.flags[st] && (st === 'ghost') === seen.includes('tower2'), `${st} from 1F: ${seen.join(' > ')}`);
    }

    // an old save past the ghost without its flag
    await stage('flute', 'tower3');
    delete G.S.flags.ghost; G.S.flags.lav_revealed = 1;
    await go('tower_6f'); ok(!!G.S.flags.ghost, 'old save regains the ghost flag');
    await talk('lav_fl_t_gate6'); ok(G.area.id === 'tower_1f', 'old save can take the stair down');
    if (G.errors?.length) ok(false, JSON.stringify(G.errors).slice(0, 600));
    return res;
  });
  console.log(out.join('\n'));
  const bad = out.some((l) => l.startsWith('FAIL'));
  console.log(bad ? 'FAIL' : 'PASS');
  if (bad) process.exitCode = 1;
};
