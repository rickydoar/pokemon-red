// Checks that a Pokémon does the pushing for Strength, with animations on.
// [SHOTS=1] node tools/dev/shot.mjs '?debug' /tmp/hmp tools/dev/hm-challenges-pusher.mjs
const shots = !!process.env.SHOTS;

export default async ({ eval: ev, step, shot }) => {
  await step(0.2);
  await ev(async () => {
    const G = DBG.G; Object.assign(G, { noEnc: true, autoDialog: true, autoBattle: true });
    const T = (window.T = { out: [], sok: await import('/src/campaign/hm/sokoban.js'), M: G.campaign.hm.K.pusher });
    T.ok = (c, m, info = '') => T.out.push(`${c ? 'ok  ' : 'FAIL'} ${m}${info !== '' ? ' ' + JSON.stringify(info) : ''}`);
    T.settle = async () => { for (let k = 0; k < 2000 && G.busy; k++) { const t = DBG.topUI(); if (t) { t.advance?.(); DBG.press('Enter'); } await DBG.adv(0.05); if (k % 10 === 0) await new Promise((r) => setTimeout(r, 5)); } };
    T.stage = async (st, area, at, party, yaw = Math.PI) => {
      G.autoDialog = true; await DBG.load(area);
      let up = false;
      DBG.stage(st, { area, x: at[0], z: at[1], party, flags: { hmc_pushed: 1, lg_rival23: 1, lg_check1: 1, lg_check2: 1, lg_check3: 1, lg_check4: 1 } }).then(() => { up = true; });
      for (let k = 0; k < 1500 && !up; k++) { await DBG.adv(0.05); await new Promise((r) => setTimeout(r, 10)); }
      await T.settle();
      for (const n of G.npcs) if (n.trainer) n.sight = 0;
      DBG.place(area, at[0], at[1], yaw); await DBG.adv(0.5); await T.settle();
      for (const n of G.npcs) if (n.trainer) n.sight = 0;
    };
    T.until = async (f, max = 15) => { for (let t = 0; t < max; t += 1 / 30) { if (f()) return true; await DBG.adv(1 / 60, 1 / 30); if (Math.random() < 0.1) await new Promise((r) => setTimeout(r, 0)); } return false; };
    T.board = () => G.area.hm.boards[0];
    T.face = (i = 0) => { const b = T.board(), m = (T.m = T.sok.solve(b.P.B, b.s)[i]), [x, z] = b.P.pos(m.stand), [dx, dz] = T.sok.DIRS[m.d]; DBG.tp(x, z, G.cam.yaw); G.player.yaw = Math.atan2(dx, dz); };
    T.act = async () => { await DBG.adv(0.1); const t = G.target; if (t) DBG.run(t.camp); return t?.label; };
    T.throws = 0;
  });
  const snap = async (n) => { if (shots) { await ev(() => { document.getElementById('ui').style.visibility = 'hidden'; }); await shot(n); } };
  const team = [['pikachu', 40], ['machoke', 40, ['strength', 'karatechop']]];

  // a party member from the back is thrown out
  await ev(async (team) => {
    const P = DBG.G.campaign.hm.SITES.k_route12.puzzles[0];
    await T.stage('koga', P.area, P.start, team);
    const h = DBG.G.player.h, play = h.play; h.play = (n, o) => { if (n === 'throw') T.throws++; return play(n, o); };
    T.face(); await DBG.adv(1);
    T.ok((await T.act()) === 'Use Strength', 'board offers Strength');
    await T.until(() => T.throws > 0); await DBG.adv(0.62);
  }, team);
  await snap('throw');
  await ev(async () => {
    await T.settle();
    const m = T.M.cur;
    T.ok(m && !m.fol && m.L.id === 'machoke' && T.throws === 1, 'a throw sends out the party member that knows Strength');
    T.face(); await T.act();
    await T.until(() => T.board().hist.length === 1); await DBG.adv(0.25);
    const b = T.board(), r = b.V.rocks[0].g.position, p = DBG.G.player;
    T.ok(Math.hypot(r.x - m.x, r.z - m.z) < Math.hypot(r.x - p.x, r.z - p.z), 'the Pokémon is between trainer and boulder');
  });
  await snap('push');
  await ev(async () => {
    await T.settle(); const m = T.M.cur;
    T.face(); await T.act(); await T.settle();
    T.ok(T.M.cur === m && T.throws === 1 && T.board().hist.length === 2, 'it stays out between pushes');
    const P = T.board().P; DBG.tp(P.entry[0], P.entry[1] + 8); await DBG.adv(1.2);
    T.ok(!T.M.cur && !T.board().armed, 'walking away recalls it');
    T.face(); await T.act(); await T.settle();
    for (let i = 0; i < 8 && !P.done(); i++) { T.face(); await T.act(); await T.settle(); }
    T.ok(P.done() && !T.M.cur, 'solving the board recalls it');
  });

  // the follower walks over
  await ev(async () => {
    const P = DBG.G.campaign.hm.SITES.victoryroad_2f.puzzles[0];
    await T.stage('lorelei', P.area, P.start, [['onix', 50, ['strength', 'rockslide']], ['pikachu', 50]]);
    T.throws = 0; T.face(); await DBG.adv(1); await T.act(); await T.settle();
    T.ok(T.M.cur?.fol === DBG.fol && T.throws === 0, 'the follower helps without a throw', [T.throws, T.M.cur?.L.id, DBG.fol?.m.id]);
    T.ok(T.M.cur.r <= P.cell * 0.5, 'a large model is scaled to the board', T.M.cur.r);
    T.face(); await T.act(); await T.until(() => T.board().hist.length === 1); await DBG.adv(0.25);
  });
  await snap('onix');
  await ev(async () => {
    await T.settle();
    const b = T.board(); DBG.run(() => b.auto()); await T.settle();
    T.ok(b.P.done() && !T.M.cur && Math.abs(DBG.fol.c.obj.scale.x - DBG.fol.base) < 0.3, 'the autopilot finishes with animations on and frees the follower');
  });

  // older one-press boulders
  for (const [st, area, id, off] of [['koga', 'k_fuchsia', 'blk_hmc_gymrock', [0, 3.2]], ['koga', 'warden_house', 'blk_fuch_warden_rock', [-2, 0]], ['secretkey', 'seafoam', 'blk_cin_ice_1', [0, 3]], ['lorelei', 'victoryroad', 'lg_vrb1', [0, 2.2]], ['lorelei', 'victoryroad', 'blk_lg_vrb4', [0, 3]]]) {
    await ev(async ([st, area, id, off, team]) => {
      const D = DBG.G.campaign.AREAS[area], { NPCS } = await import('/src/story.js'), n = NPCS.find((q) => q.id === id);
      await T.stage(st, area, [n.x + off[0], n.z + off[1]], team, Math.atan2(-off[0], -off[1]));
      DBG.talk(id);
      const seen = await T.until(() => T.M.cur && T.M.cur.lean > 0.5);
      T.ok(seen, `${id}: a Pokémon comes out to push`);
      if (seen) { T.x0 = [T.M.cur.x, T.M.cur.z]; await DBG.adv(0.7); const m = T.M.cur; T.moved = m ? Math.hypot(m.x - T.x0[0], m.z - T.x0[1]) : 0; T.ok(T.moved > 0.3, `${id}: it follows the boulder`, +T.moved.toFixed(2)); }
      T.key = D.blocks.find((b) => 'blk_' + b.id === id)?.key || id;
    }, [st, area, id, off, team]);
    await snap(id);
    await ev(async (id) => { await T.settle(); T.ok(DBG.G.S.flags[T.key] && !T.M.cur, `${id}: pushed and recalled`); }, id);
  }

  // nobody is lent
  await ev(async () => {
    const P = DBG.G.campaign.hm.SITES.k_route12.puzzles[0];
    await T.stage('koga', P.area, P.start, [['pidgey', 40]]);
    DBG.G.S.box = [];
    T.face(); await T.act(); await T.settle();
    T.ok(!T.M.cur && !T.board().armed, 'with nobody who knows Strength, no Pokémon comes out');
  });
  const out = await ev(() => { if (DBG.G.errors?.length) T.ok(false, 'errors', DBG.G.errors); return T.out; });
  console.log(out.join('\n'));
  if (out.some((l) => l.startsWith('FAIL'))) throw new Error('checks failed');
};
