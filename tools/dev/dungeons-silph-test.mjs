// Exercises the added floors of Silph Co.: guidance both ways, the 9F healer, the staff lift, old saves and the Lapras gift.
//   node tools/dev/shot.mjs '?debug' /tmp/st tools/dev/dungeons-silph-test.mjs --w 480 --h 270
// RUN=1 also plays campaign-test from `silph` and checks that the Master Ball arrives.
import campaign from './campaign-test.mjs';

export default async (ctx) => {
  const { eval: ev, step } = ctx;
  await step(0.2);
  if (process.env.RUN) {
    process.env.FROM ||= 'silph'; process.env.TO ||= 'silph';
    await campaign(ctx);
    const r = await ev(() => { const S = DBG.G.S; return { masterball: S.bag.masterball || 0, cardkey: S.bag.cardkey || 0, rival: !!S.flags.saff_rival, giovanni: !!S.flags.saff_giovanni, silph: !!S.flags.silph, area: DBG.G.area.id }; });
    console.log(JSON.stringify(r));
    if (r.masterball !== 1 || !r.giovanni || !r.rival) { console.log('FAIL no Master Ball'); process.exitCode = 1; } else console.log('PASS Master Ball received');
    return;
  }
  const out = await ev(async () => {
    const G = DBG.G, A = G.campaign.AREAS, res = [];
    const { DUNGEONS } = await import('/src/campaign/dungeons/floors.js');
    const { goal } = await import('/src/campaign/chapters/saffron/story/util.js');
    const { GOALS } = await import('/src/campaign/chapters/index.js');
    Object.assign(G, { autoDialog: true, autoBattle: true, autoChoice: 0, noRender: true, noEnc: true }); DBG.clock.skip = true;
    const ok = (c, m) => res.push(`${c ? 'ok  ' : 'FAIL'} ${m}`);
    const settle = async () => { for (let k = 0; k < 4000 && G.busy; k++) { const t = DBG.topUI(); if (t) { t.advance?.(); DBG.press('Enter'); } await DBG.adv(0.05); if (k % 50 === 0) await new Promise((q) => setTimeout(q, 5)); } };
    const stage = async (st, o) => { DBG.stage(st, { party: [['charizard', 90]], ...o }); for (let i = 0; i < 300 && (G.mode !== 'play' || !G.area); i++) { await DBG.adv(0.1); await new Promise((q) => setTimeout(q, 20)); } await DBG.adv(0.5); await settle(); };
    const go = async (a, x, z) => { await DBG.load(a); DBG.warp(a, x ?? A[a].start.x, z ?? A[a].start.z, 0); await DBG.adv(0.2); await settle(); await DBG.adv(0.3); await settle(); };
    const talk = async (id) => { DBG.talk(id); await DBG.adv(0.1); await settle(); await DBG.adv(0.3); await settle(); };
    const floors = DUNGEONS.silph.floors, added = floors.filter((f) => f.isNew);

    await stage('silph', { area: 'silph1' });
    DBG.give('cardkey'); G.S.flags.b_saff_door1 = 1; G.S.flags.t_saff_fl_10f_grunt = 1;

    // guidance through pads and doors, both ways
    for (const f of added) {
      const D = A[f.id], P = D.plan, a = D.portals[f.back].spawn, b = D.portals[f.next].spawn;
      const up = P.step(a, b), dn = P.step(b, a);
      ok(!!up === !!dn, `${f.id}: ${up ? (up.pad ? 'pad' : 'door') + ' on the main path' : 'clear walk'}`);
      if (!up) continue;
      await go(f.id, a.x, a.z);
      let g = goal('t', 'silph3', [0, 20]), w = DBG.waypoint({ area: 'silph3', x: 0, z: 20 }, G.area, G.player);
      ok(g.area === f.id && g.x === up.at[0] && g.z === up.at[1] && w.x === up.at[0] && w.z === up.at[1], `${f.id}: guided upward`);
      await go(f.id, b.x, b.z);
      g = goal('t', 'silph1', [0, 20]); w = DBG.waypoint({ area: 'silph1', x: 0, z: 20 }, G.area, G.player);
      ok(g.area === f.id && g.x === dn.at[0] && g.z === dn.at[1] && w.x === dn.at[0] && w.z === dn.at[1], `${f.id}: guided downward`);
      if (dn.door) {
        // walk down through the still-shut door
        const keep = GOALS.silph; GOALS.silph = () => goal('t', f.prevId, [A[f.prevId].start.x, A[f.prevId].start.z]);
        await DBG.load(f.prevId);
        for (let i = 0; i < 20 && G.area.id === f.id; i++) { await DBG.auto(5); await settle(); }
        GOALS.silph = keep;
        ok(G.area.id === f.prevId && G.S.flags['b_' + dn.door.id], `${f.id}: autopilot opens the door going down`);
      }
    }

    // every side room can be reached and left
    for (const f of added) {
      const D = A[f.id], P = D.plan, keep = GOALS.silph;
      for (const fd of D.finds) {
        await go(f.id);
        const room = P.roomAt(...fd.at).id;
        GOALS.silph = () => goal('t', f.id, fd.at, { r: 2.5 });
        for (let i = 0; i < 12 && Math.hypot(G.player.x - fd.at[0], G.player.z - fd.at[1]) > 3; i++) { await DBG.auto(5); await settle(); }
        ok(P.roomAt(G.player.x, G.player.z).id === room, `${f.id}: reached ${fd.id}`);
      }
      GOALS.silph = keep;
    }

    // the only free heal in the tower is on 9F
    await go('silph_9f');
    G.S.party[0].hp = 1; await talk('saff_fl_9f_heal');
    ok(G.npcs.some((n) => n.id === 'saff_fl_9f_heal' && n.look) && G.S.party[0].hp === G.S.party[0].stats.hp, 'silph_9f: an employee heals');
    await go('silph_4f');
    ok(!G.npcs.some((n) => n.id === 'saff_fl_4f_heal'), 'silph_4f: no healer');
    const pots = G.S.bag.hyperpotion || 0; await talk('x_saff_fl_4f_supply');
    ok(G.S.bag.hyperpotion === pots + 3, 'silph_4f: Hyper Potions to pick up');
    await go('silph3');
    G.S.party[0].hp = 1; await talk('saff_sec');
    ok(G.S.party[0].hp === 1, 'silph3: the secretary no longer heals');
    DBG.heal();

    await go('silph_3f');
    ok(G.npcs.some((n) => n.id === 'saff_fl_3f_grunt'), 'grunt present under occupation');
    ok(G.zone.music === 'hideout', 'occupation music');
    await talk('saff_fl_lift_3'); ok(G.area.id === 'silph_3f', 'lift shut before liberation');

    // an old save on 11F
    await stage('silph', { area: 'silph3', flags: { saff_rival: 1, b_saff_door1: 1, b_saff_door4: 1 } });
    DBG.give('cardkey'); await go('silph3');
    ok(G.S.flags.b_saff_fl_10f_door1 && G.S.flags.b_saff_fl_5f_door1, 'old save on 11F: doors below are open');
    await go('silph2', 6, -22); await talk('saff_carer');
    ok([...G.S.party, ...G.S.box].some((m) => m.id === 'lapras'), 'Lapras received on 7F');

    // after liberation
    await stage('sabrina', { area: 'silph1' });
    await go('silph_3f');
    ok(!G.npcs.some((n) => n.id === 'saff_fl_3f_grunt'), 'grunt gone after liberation');
    ok(G.zone.music === 'city', 'freed music');
    for (const f of floors) {
      const [x, z] = A[f.id].liftAt; await go(f.id, x, z);
      ok(G.area.inside(x, z) && !G.area.blocked(x, z, 0.4), `${f.id}: lift arrival is clear`);
      // first choice: 1F, or on 1F the 2F-5F bank and then 2F
      G.autoChoice = 0; await talk(`saff_fl_lift_${f.level}`);
      ok(G.area.id === (f.level === 1 ? 'silph_2f' : 'silph1'), `${f.id}: lift to ${G.area.id}`);
    }
    await go('silph1'); G.autoChoice = 2; await talk('saff_fl_lift_1'); ok(G.area.id === 'silph3', 'lift from 1F to 11F');
    G.autoChoice = 0; await talk('saff_lift'); ok(G.area.id === 'k_saffron', 'express lift still runs');
    if (G.errors?.length) ok(false, 'errors ' + JSON.stringify(G.errors).slice(0, 600));
    return res;
  });
  console.log(out.join('\n'));
  const bad = out.filter((l) => l.startsWith('FAIL')).length;
  console.log(bad ? `FAIL ${bad}` : 'PASS');
  if (bad) process.exitCode = 1;
};
