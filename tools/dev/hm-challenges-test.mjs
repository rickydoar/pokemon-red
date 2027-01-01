// Plays every HM challenge in the browser: node tools/dev/shot.mjs '?debug' /tmp/hm tools/dev/hm-challenges-test.mjs --w 480 --h 270
// ONLY=gate,strength,fly,surf,flash,guide,cut,saves,shortcuts,hints narrows it.
const only = (process.env.ONLY || '').split(',').filter(Boolean);

export default async ({ eval: ev, step }) => {
  await step(0.2);
  await ev(async () => {
    const G = DBG.G;
    Object.assign(G, { autoDialog: true, autoBattle: true, autoChoice: 0, noRender: true, noEnc: true }); DBG.clock.skip = true;
    const { GOALS } = await import('/src/campaign/chapters/index.js'), goals = { ...GOALS };
    const { input } = await import('/src/core.js');
    const sok = await import('/src/campaign/hm/sokoban.js');
    const T = (window.T = { out: [], sok, input });
    T.ok = (c, m, info = '') => T.out.push(`${c ? 'ok  ' : 'FAIL'} ${m}${info !== '' ? ' ' + JSON.stringify(info) : ''}`);
    T.settle = async () => { for (let k = 0; k < 3000 && G.busy; k++) { const t = DBG.topUI(); if (t) { t.advance?.(); DBG.press('Enter'); } await DBG.adv(0.05); } };
    T.stage = async (st, area, at, o = {}) => {
      if (st === 'koga') st = /victoryroad/.test(area) ? 'lorelei' : /ceruleancave/.test(area) ? 'after' : /rocktunnel/.test(area) ? 'lavender' : /seafoam/.test(area) ? 'secretkey' : st;
      T.st = st; G.autoDialog = true; G.steer = null;
      await DBG.load(area);
      let up = false;
      DBG.stage(st, { area, x: at[0], z: at[1], party: [['charizard', 80], ['blastoise', 80], ['venusaur', 80]], ...o, flags: { lg_rival23: 1, fuch_safari: 1, ...o.flags } }).then(() => { up = true; });
      for (let k = 0; k < 1500 && !up; k++) { await DBG.adv(0.05); await new Promise((r) => setTimeout(r, 10)); }
      await DBG.adv(0.5); await T.settle();
      for (const n of G.npcs) if (n.trainer) n.sight = 0;
    };
    T.go = async (area, at) => { await DBG.load(area); DBG.place(area, at[0], at[1], 0); await DBG.adv(0.2); await T.settle(); for (const n of G.npcs) if (n.trainer) n.sight = 0; };
    T.goal = (at) => { GOALS[T.st] = () => ({ t: 'test', area: G.area.id, x: at[0], z: at[1], r: 2 }); };
    T.walk = async (at, max = 120) => {
      T.goal(at); let t = 0, stuck = 0;
      while (t < max && stuck < 4 && Math.hypot(G.player.x - at[0], G.player.z - at[1]) > 2.5) {
        const r = await DBG.auto(4); t += r === 'moved' ? 4 : 1; stuck = r === 'stuck' ? stuck + 1 : 0; await T.settle();
      }
      return Math.hypot(G.player.x - at[0], G.player.z - at[1]) <= 3;
    };
    T.pos = () => [+G.player.x.toFixed(1), +G.player.z.toFixed(1)];
    // hold a movement key that walks along world direction (dx, dz)
    T.hold = async (dx, dz, sec, until) => {
      const yaw = G.cam.yaw, fx = -Math.sin(yaw), fz = -Math.cos(yaw);
      const f = dx * fx + dz * fz, r = dx * -fz + dz * fx;
      const key = Math.abs(f) > Math.abs(r) ? (f > 0 ? 'KeyW' : 'KeyS') : r > 0 ? 'KeyD' : 'KeyA';
      for (let t = 0; t < sec; t += 0.05) { input.keys.add(key); await DBG.adv(0.05); if (until?.()) break; }
      input.keys.delete(key); await DBG.adv(0.1);
    };
    T.goals = goals; T.sites = Object.values(G.campaign.hm.SITES);
  });

  let fails = 0;
  const run = async (name, fn) => {
    if (only.length && !only.includes(name)) return;
    const out = await ev(async (src) => {
      T.out = [];
      try { await (0, eval)(`(${src})`)(); } catch (e) { T.ok(false, 'threw ' + (e.stack || e)); }
      if (DBG.G.errors?.length) { T.ok(false, 'errors', DBG.G.errors.splice(0)); }
      return T.out;
    }, fn.toString());
    console.log(`-- ${name}\n${out.join('\n')}`);
    fails += out.filter((l) => l.startsWith('FAIL')).length;
  };

  await run('strength', async () => {
    const G = DBG.G, { DIRS, solve } = T.sok;
    for (const S of T.sites) for (const P of S.puzzles) {
      await T.stage('koga', P.area, P.entry, { hms: true, flags: { hmc_pushed: 1 } });
      let b = G.area.hm.boards.find((q) => q.P === P);
      // by hand, with the keyboard
      G.autoDialog = false; b.armed = true;
      const plan = solve(P.B);
      const doPush = async (m) => {
        const [x, z] = P.pos(m.stand), [dx, dz] = DIRS[m.d];
        DBG.tp(x, z, Math.atan2(-P.fwd[0], -P.fwd[1])); G.player.yaw = Math.atan2(dx, dz);
        const n = b.hist.length;
        await T.hold(dx, dz, 1.5, () => b.hist.length !== n || P.done());
        await T.settle();
      };
      await doPush(plan[0]);
      T.ok(b.hist.length === 1, `${P.id}: keyboard push moves a boulder`);
      b.undo(); T.ok(b.hist.length === 0 && b.s.rocks.join() === P.B.rocks.join(), `${P.id}: undo`);
      await doPush(plan[0]);
      G.autoDialog = true; DBG.run(() => b.askReset()); await T.settle();
      T.ok(b.hist.length === 0 && b.s.rocks.join() === P.B.rocks.join(), `${P.id}: reset prompt`);
      G.autoDialog = false; await doPush(plan[0]);
      await T.go(P.area, P.entry); G.autoDialog = true; b = G.area.hm.boards.find((q) => q.P === P);
      T.ok(b.hist.length === 0 && b.s.rocks.join() === P.B.rocks.join(), `${P.id}: reset on re-entry`);
      G.autoDialog = false; b.armed = true;
      for (const m of plan) { G.autoDialog = false; await doPush(m); }
      T.ok(P.done(), `${P.id}: solved by hand in ${plan.length} pushes`);
      // and by the autopilot
      delete G.S.flags[P.flag]; G.autoDialog = true;
      await T.go(P.area, P.entry);
      T.ok(await T.walk(P.out), `${P.id}: autopilot solves and passes`, T.pos());
      T.ok(await T.walk(P.entry), `${P.id}: way back through the solved board`, T.pos());
    }
  });

  await run('gate', async () => {
    const G = DBG.G, A = G.campaign.AREAS, { GOALS } = await import('/src/campaign/chapters/index.js');
    const { GATE, gateOpen } = await import('/src/campaign/hm/gate.js');
    const { lifter } = await import('/src/campaign/hm/lifter.js');
    const { travelSpots } = await import('/src/campaign/atlas/places.js');
    const { waypoint } = await import('/src/story.js');
    Object.assign(GOALS, T.goals);
    const id = 'blk_hmc_' + GATE.id, front = [GATE.at[0], GATE.at[1] + 3], door = A.k_fuchsia.portals.fuch_gym;
    const said = () => (G.log || []).join(' ');
    const talk = async (n) => { G.log = []; DBG.talk(n); await DBG.adv(0.1); await T.settle(); await DBG.adv(0.2); return said(); };
    const tryDoor = async () => { G.log = []; DBG.run(() => G.campaign.go(door)); await DBG.adv(0.1); await T.settle(); await DBG.adv(0.3); return G.area.id; };
    const pilot = async (done, max = 60) => { const seen = new Set(); for (let i = 0; i < max && !done(); i++) { DBG.heal(); await DBG.auto(10); await T.settle(); seen.add(G.area.id); } return [...seen].join(','); };
    const weak = [['pikachu', 60], ['gengar', 60]];

    // before the HM the objective leads to the gym first
    const { objective } = await import('/src/story.js');
    const fresh = { flags: { fuch_safari: 0, b_fuch_lax_e: 1 } };
    await T.stage('surf', 'k_fuchsia', [A.k_fuchsia.start.x, A.k_fuchsia.start.z], fresh);
    await DBG.adv(1);
    let o = objective();
    T.ok(o.area === 'k_fuchsia' && /Fuchsia Gym/.test(o.t) && /southwest/.test(o.side) && !/Strength|Safari/.test(o.t + o.side), 'on arrival the objective points to the gym', o);
    T.ok(/Fuchsia Gym/.test(document.querySelector('.ot').textContent), 'the HUD shows it', document.querySelector('.ot').textContent);
    G.log = [];
    const trail = await pilot(() => G.area.id === 'k_safari', 30);
    T.ok(G.S.flags[GATE.met] && /requires Strength/.test(said()) && G.area.id === 'k_safari' && !G.S.flags.surf, 'autopilot meets the boulder, then goes to the Safari Zone', trail);
    T.ok(/Gold Teeth/.test(objective().t), 'then the objective turns to the Gold Teeth', objective());
    await T.stage('surf', 'k_fuchsia', [A.k_fuchsia.start.x, A.k_fuchsia.start.z]);
    T.ok(objective().area === 'k_safari', 'a player who went to the Safari Zone first keeps its objective', objective());
    await T.stage('strength', 'k_fuchsia', [A.k_fuchsia.start.x, A.k_fuchsia.start.z], fresh);
    T.ok(objective().area === 'warden_house', 'and is sent on to the warden', objective());

    await T.stage('surf', 'k_fuchsia', [GATE.at[0], GATE.at[1] + 10], fresh);
    T.ok(!gateOpen() && G.npcs.some((n) => n.id === id) && !G.S.flags[GATE.met], 'a boulder blocks the Fuchsia Gym');
    G.autoDialog = false; G.log = []; DBG.tp(GATE.at[0], GATE.at[1] + 10, 0);
    await T.hold(0, -1, 2.5, () => G.busy); await T.settle();
    T.ok(/requires Strength to move/.test(said()) && /warden/.test(said()), 'walking up to it says Strength is needed', said());
    await T.hold(0, -1, 2); G.autoDialog = true;
    T.ok(G.area.id === 'k_fuchsia' && G.player.z > GATE.at[1] + 1.5, 'it cannot be walked through', T.pos());
    T.ok(/Strength/.test(T.goals.surf().side || ''), 'the objective explains the boulder', T.goals.surf().side);
    T.ok(/warden/.test(await talk('fuch_ninja')), 'the apprentice names the warden');
    T.ok((await tryDoor()) === 'k_fuchsia', 'the door refuses from any side');
    T.ok(!G.S.bag.hm_strength && !gateOpen(), 'no HM is handed out at the boulder');
    T.ok(!travelSpots().some((c) => c.id === 'fuch_gym'), 'fast travel does not reach the gym');

    // no obstacle anywhere hands Strength out
    const P = G.campaign.hm.SITES.victoryroad_2f.puzzles[0];
    await T.stage('lorelei', 'victoryroad', [0, 56]);
    delete G.S.bag.hm_strength;
    for (const n of ['lg_sapper', 'lg_vrb1', 'blk_lg_vrb4']) { const s = await talk(n); T.ok(!G.S.bag.hm_strength && !G.S.flags.lg_vrb1 && /warden/.test(s), `${n}: sends the player to the warden`, s); }
    T.ok(/warden/.test(T.goals.lorelei().side || ''), 'victoryroad: the objective names the warden', T.goals.lorelei().side);
    await T.go(P.area, P.entry);
    DBG.run(() => G.area.hm.boards[0].auto()); await T.settle();
    T.ok(!G.S.bag.hm_strength && !P.done(), 'victoryroad_2f: no HM is handed out');

    // the HM without a capable Pokémon
    await T.stage('koga', 'k_fuchsia', front, { party: weak });
    G.S.box = [];
    let s = await talk(id);
    T.ok(!gateOpen() && /Rhyhorn/.test(s) && /Safari Zone/.test(s), 'without a capable Pokémon the boulder stays', s);
    T.ok(/Rhyhorn/.test(T.goals.koga().side || ''), 'the objective says where to catch one', T.goals.koga().side);
    G.S.box = [DBG.makeMon('geodude', 20)];
    s = await talk(id);
    T.ok(!gateOpen() && /Geodude/.test(s) && /PC/.test(s), 'a stored helper must be taken out first', s);
    G.S.box = [];
    await T.go('warden_house', [6.5, 0]); await talk('blk_fuch_warden_rock');
    T.ok(!G.S.flags.b_fuch_warden_rock, 'the warden\'s boulder stays too');
    const Q = G.campaign.hm.SITES.k_route12.puzzles[0];
    await T.go(Q.area, Q.entry);
    DBG.run(() => G.area.hm.boards[0].auto()); await T.settle();
    T.ok(!Q.done(), 'a puzzle stays unsolved');
    await T.stage('lorelei', 'victoryroad', [0, 56], { party: weak });
    s = await talk('lg_vrb1'); await talk('blk_lg_vrb4');
    T.ok(!G.S.flags.lg_vrb1 && !G.S.flags.b_lg_vrb4 && /Machoke/.test(s), 'Victory Road boulders stay and name a local helper', s);

    // the autopilot fetches what it lacks
    await T.stage('strength', 'k_fuchsia', front, { party: weak });
    G.S.box = [];
    const w = waypoint(T.goals.koga(), G.area, G.player);
    T.ok(w?.portal?.link === 'warden_house', 'autopilot heads for the warden first', w?.portal?.link);
    await T.stage('koga', 'k_fuchsia', front, { party: weak });
    G.S.box = []; delete G.S.bag.hm_strength;
    const seen = await pilot(() => G.area.id === 'fuch_gym');
    T.ok(G.S.bag.hm_strength && lifter() && gateOpen() && G.area.id === 'fuch_gym', 'autopilot gets the HM, catches a helper and enters', [seen, lifter()?.id]);
    await T.stage('lorelei', 'victoryroad', [0, 56], { party: [['gengar', 90]], flags: { lg_check1: 1, lg_check2: 1, lg_check3: 1, lg_check4: 1 } });
    G.S.box = [];
    await pilot(() => G.S.flags.lg_vr1, 20);
    T.ok(lifter() && G.S.flags.lg_vr1, 'autopilot catches a helper in Victory Road', [lifter()?.id, G.objective?.t, T.pos()]);

    // old saves
    await T.stage('silph', 'k_fuchsia', front);
    T.ok(gateOpen() && !G.npcs.some((n) => n.id === id), 'an old save that beat Koga finds the way open');
    await T.stage('surf', 'fuch_gym', [0, 12]);
    T.ok(gateOpen(), 'an old save inside the gym opens the way');
    DBG.run(() => G.campaign.go(A.fuch_gym.portals.fuch_gym)); await DBG.adv(0.2); await T.settle(); await DBG.adv(0.3);
    T.ok(G.area.id === 'k_fuchsia' && !G.area.blocked(G.player.x, G.player.z, 0.3), 'and can leave', T.pos());
    T.ok((await tryDoor()) === 'fuch_gym', 'and come back');
    await T.stage('surf', 'k_fuchsia', GATE.at, { flags: { [GATE.met]: 1 } });
    T.ok(!G.area.blocked(G.player.x, G.player.z, 0.3) && !gateOpen(), 'a save where the boulder stands is moved clear', T.pos());
    // the next staged save would otherwise meet the boulder before it leaves this area
    DBG.tp(A.k_fuchsia.start.x, A.k_fuchsia.start.z);
  });

  await run('fly', async () => {
    const G = DBG.G;
    for (const S of T.sites) for (const g of S.gaps) {
      await T.stage('koga', g.area, g.a);
      T.ok(!G.area.inside(g.cx, g.cz), `${g.id}: gap cannot be walked`);
      T.ok(await T.walk(g.b), `${g.id}: autopilot flies over`, T.pos());
      T.ok(await T.walk(g.a), `${g.id}: autopilot flies back`, T.pos());
      DBG.tp(...g.a); await DBG.adv(0.2);
      DBG.talk(`hmc_${g.id}_a`); await T.settle();
      T.ok(Math.hypot(G.player.x - g.b[0], G.player.z - g.b[1]) < 2, `${g.id}: prompt flies over`);
      // without the HM and with no flier in the team
      delete G.S.bag.hm_fly; G.S.party = G.S.party.filter((m) => m.id !== 'charizard'); G.log = [];
      DBG.talk(`hmc_${g.id}_b`); await T.settle();
      const back = Math.hypot(G.player.x - g.a[0], G.player.z - g.a[1]) < 2;
      T.ok(!G.S.bag.hm_fly && /Skye/.test(G.log.join(' ')), `${g.id}: no HM is handed out and Skye is named`, G.log);
      if (g.isle) T.ok(back, `${g.id}: a rope leads back down`);
      else { const D = G.campaign.AREAS[g.area]; delete G.S.bag.hm_surf; if (!back) await T.walk([D.start.x, D.start.z]); T.ok(!back && G.S.flags[S.gates[0].flag] && Math.hypot(G.player.x - D.start.x, G.player.z - D.start.z) < 10, `${g.id}: the west gate leads back on foot`, T.pos()); }
    }
  });

  await run('surf', async () => {
    const G = DBG.G;
    const { current } = await import('/src/campaign/hm/surf.js');
    for (const S of T.sites) for (const f of S.flows) {
      if (f.carrier) continue;
      const a = f.way[0], b = f.way[f.way.length - 1];
      await T.stage('koga', f.area, a);
      T.ok(await T.walk(b), `${f.id}: autopilot crosses`, T.pos());
      T.ok(await T.walk(a), `${f.id}: autopilot crosses back`, T.pos());
      delete G.S.flags[f.flag];
      const A = G.area, mid = f.way[f.way.length >> 1];
      T.ok(!A.cols.some((c) => !c.off && !c.passable && f.inside(c.x, c.z) && A.onWater(c.x, c.z) && Math.hypot(c.x - mid[0], c.z - mid[1]) < 8), `${f.id}: nothing blocks the water`);
      // a resting rider stays put, and every direction is equally free
      await T.go(f.area, mid); G.autoDialog = false;
      await DBG.adv(1);
      T.ok(G.campaign.surfing && Math.hypot(G.player.x - mid[0], G.player.z - mid[1]) < 0.05, `${f.id}: resting rider is not carried off`, T.pos());
      const v = current(f.lanes, mid[0], mid[1], { x: 0, z: 0 }), moved = [];
      await T.hold(0, 1, 0.8); // get under way first
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        DBG.tp(mid[0], mid[1], 0); G.player.vx = dx * 6; G.player.vz = dz * 6;
        await T.hold(dx, dz, 0.4);
        const along = (G.player.x - mid[0]) * dx + (G.player.z - mid[1]) * dz, side = Math.abs((G.player.x - mid[0]) * dz - (G.player.z - mid[1]) * dx);
        moved.push([+along.toFixed(2), +side.toFixed(2)]);
      }
      const lo = Math.min(...moved.map((m) => m[0])), hi = Math.max(...moved.map((m) => m[0]));
      T.ok(lo > 1.5 && hi - lo < 1.2 && moved.every((m) => m[1] < 0.1), `${f.id}: free to ride in every direction`, moved);
      T.ok(Math.hypot(v.x, v.z) <= 2, `${f.id}: current is gentle`);
      G.autoDialog = true;
      if (f.eddy) {
        // the island can be reached from the far side too
        const R = f.eddy, ang = Math.atan2(a[1] - R.c[1], a[0] - R.c[0]) + 2.4;
        await T.go(f.area, [R.c[0] + Math.cos(ang) * (R.r1 + 3), R.c[1] + Math.sin(ang) * (R.r1 + 3)]);
        T.ok(await T.walk([R.c[0], R.c[1] + 2]), `${f.id}: island reached from another side`, T.pos());
      } else if (f.indoor) {
        for (const x of [-8, 8]) {
          await T.go(f.area, [x, 5]); G.autoDialog = false;
          await T.hold(0, -1, 1.6); G.autoDialog = true;
          T.ok(G.player.z < -2 && Math.abs(G.player.x - x) < 0.2, `${f.id}: open water at x=${x}`, T.pos());
        }
      } else {
        for (const off of [-10, 10]) {
          await T.go(f.area, [a[0] - 6, a[1] + off]);
          T.ok(await T.walk([b[0] + 6, b[1] + off]), `${f.id}: crosses ${Math.abs(off)} m off the middle`, T.pos());
        }
      }
      await T.go(f.area, a); await T.walk(b);
      T.ok(!!G.S.flags[f.flag], `${f.id}: crossing is remembered`);
      if (f.indoor) {
        const F = G.area.hm.flows.find((q) => q.f === f);
        delete G.S.bag.hm_surf; delete G.S.flags.hm_surf;
        await T.go(f.area, a); G.log = []; await T.hold(0, Math.sign(b[1] - a[1]), 1.5, () => G.busy); await T.settle(); F.cool = 0;
        T.ok(!G.S.bag.hm_surf && /Secret House/.test(G.log.join(' ')), `${f.id}: the shore names the Secret House and hands out nothing`, G.log);
        DBG.give('hm_surf');
      }
      G.autoDialog = true;
    }
  });

  await run('flash', async () => {
    const G = DBG.G, live = G.campaign.hm.live;
    for (const S of T.sites) {
      if (!S.dark) continue;
      const D = G.campaign.AREAS[S.area];
      await T.stage('koga', S.area, [D.start.x, D.start.z], { flags: { lav_asked: 1 } });
      DBG.give('hm_flash');
      await T.go(S.area, [D.start.x, D.start.z]);
      T.ok(!live.lit.has(S.dark.group), `${S.area}: dark on arrival even with Flash in the bag`);
      for (const L of S.locks) {
        DBG.tp(...L.ends[0]); live.lit.clear(); G.refreshNpcs();
        if (L.kind === 'path') T.ok(!G.area.inside(...L.path[2]), `${L.id}: hidden way is shut in the dark`);
        else T.ok(!G.npcs.some((n) => n.id === `hmc_${L.id}_0`), `${L.id}: switches hidden in the dark`);
        DBG.run(() => G.area.hm.dark.flash(false)); await T.settle(); await DBG.adv(0.1);
        T.ok(live.lit.has(S.dark.group), `${L.id}: Flash lights the cave`);
        if (L.kind === 'path') {
          T.ok(G.area.inside(...L.path[2]), `${L.id}: hidden way opens in the light`);
          for (const p of [...L.path, L.ends[1]]) { DBG.tp(...p); await DBG.adv(0.1); }
          T.ok(L.done(), `${L.id}: crossing completes it`);
        } else {
          for (let i = 0; i < L.at.length; i++) { DBG.tp(L.at[i][0] + 1, L.at[i][1]); await DBG.adv(0.1); DBG.talk(`hmc_${L.id}_${i}`); await T.settle(); }
          T.ok(L.done(), `${L.id}: switches open the door`);
        }
        for (const k of Object.keys(G.S.flags)) if (k.startsWith(L.flag)) delete G.S.flags[k];
        live.lit.clear(); delete G.S.bag.hm_flash; G.log = [];
        await T.go(S.area, L.ends[0]);
        DBG.run(() => G.area.hm.dark.flash(false)); await T.settle();
        T.ok(!G.S.bag.hm_flash && !live.lit.has(S.dark.group) && /aide/.test(G.log.join(' ')), `${L.id}: no Flash is handed out in the dark`, G.log);
        DBG.give('hm_flash');
        await T.go(S.area, L.ends[0]);
        T.ok(await T.walk(L.ends[1]), `${L.id}: autopilot teaches Flash, lights up and passes`, T.pos());
      }
    }
  });

  await run('guide', async () => {
    const G = DBG.G, D = G.campaign.AREAS.rocktunnel;
    const { TUNNEL } = await import('/src/campaign/chapters/lavender/layout/tunnel.js');
    const [x, z] = TUNNEL.spots.hiker;
    await T.stage('lavender', 'rocktunnel', [D.start.x, D.start.z], { flags: { lav_asked: 1 } });
    delete G.S.bag.hm_flash; delete G.S.flags.lav_asked; G.campaign.hm.live.lit.clear();
    G.autoDialog = false; G.log = []; DBG.tp(x, z + 3); await DBG.adv(0.3);
    await T.settle();
    T.ok(!G.S.bag.hm_flash && !G.S.flags.lav_lantern && /aide/.test(G.log.join(' ')) && !G.campaign.hm.live.lit.has('rocktunnel'), 'rocktunnel: the hiker sends the player to Oak\'s aide for Flash', G.log);
    DBG.give('hm_flash');
    (await import('/src/campaign/hm/known.js')).teachHM('flash');
    DBG.talk('lav_hiker'); await DBG.adv(0.1); await T.settle(); G.autoDialog = true;
    T.ok(G.campaign.hm.live.lit.has('rocktunnel'), 'rocktunnel: once taught, Flash lights the cave');
  });

  await run('cut', async () => {
    const G = DBG.G;
    for (const S of T.sites) for (const c of S.cuts) {
      await T.stage('koga', c.area, c.approach[0]);
      T.ok(await T.walk(c.grove), `${c.id}: autopilot cuts through`, T.pos());
      T.ok(!!G.S.flags['b_hmc_' + c.id], `${c.id}: thicket cleared`);
    }
  });

  await run('saves', async () => {
    const G = DBG.G;
    for (const S of T.sites) {
      for (const P of S.puzzles) if (P.gate) {
        await T.stage('koga', P.area, P.out);
        T.ok(P.done() && (await T.walk(P.entry)), `${P.id}: save beyond the board can leave`);
        const r = P.pos(P.B.rocks[0]);
        await T.stage('koga', P.area, r); await DBG.adv(0.3);
        T.ok(!G.area.blocked(G.player.x, G.player.z, 0.3), `${P.id}: save inside a boulder is freed`);
      }
      for (const g of S.gaps) if (g.cut) {
        await T.stage('koga', g.area, [g.cx, g.cz]); await DBG.adv(0.3);
        T.ok(G.area.inside(G.player.x, G.player.z), `${g.id}: save inside the gap lands safely`, T.pos());
      }
      for (const L of S.locks) {
        await T.stage('koga', S.area, L.ends[1]);
        T.ok(L.done() && (await T.walk(L.ends[0])), `${L.id}: save beyond the lock can leave`);
      }
      for (const o of S.gates) {
        const fx = Math.sin(o.yaw) * 5, fz = Math.cos(o.yaw) * 5;
        await T.stage('koga', o.area, [o.at[0] - fx, o.at[1] - fz]);
        DBG.talk('blk_hmc_' + o.id); await T.settle();
        T.ok(!!G.S.flags[o.flag], `${o.id}: opens from the far side`);
      }
    }
  });
  await run('shortcuts', async () => {
    const G = DBG.G, A = G.campaign.AREAS;
    const ride = async (id) => { DBG.talk(id); await DBG.adv(0.1); await T.settle(); await DBG.adv(0.5); await T.settle(); return G.area.id; };
    const start = (a) => [A[a].start.x, A[a].start.z];
    const open = (a) => G.campaign.hm.SITES[a].puzzles[0].done();
    for (const a of ['seafoam_1f', 'seafoam_b3', 'victoryroad', 'victoryroad_3f', 'ceruleancave_1f', 'ceruleancave']) await DBG.load(a);
    for (const [st, from, id, to, old] of [
      ['secretkey', 'seafoam_1f', 'cin_fl_s_hoist_top', 'seafoam_b3', { cin_articuno: 1 }],
      ['lorelei', 'victoryroad', 'lg_fl_hoist_up', 'victoryroad_3f', { lg_summit: 1, lg_vr2: 1 }],
      ['after', 'ceruleancave_1f', 'lg_fl_ccgate_down', 'ceruleancave', { lg_imre: 1 }],
    ]) {
      await T.stage(st, from, start(from), { flags: { lg_vr2: 1 } });
      T.ok((await ride(id)) === from, `${id}: shut for a new player`);
      await T.stage(st, from, start(from), { flags: old });
      T.ok((await ride(id)) === to, `${id}: open for an old save`);
    }
    await T.stage('lorelei', 'victoryroad_2f', start('victoryroad_2f'));
    T.ok(!open('victoryroad_2f'), 'victoryroad_2f: board waits for a new player');
    await T.stage('lorelei', 'victoryroad_3f', start('victoryroad_3f'));
    T.ok(!open('victoryroad_3f'), 'victoryroad_3f: board waits for a new player');
    await T.stage('bruno', 'victoryroad_2f', start('victoryroad_2f'));
    T.ok(open('victoryroad_2f'), 'victoryroad_2f: open for a save past Victory Road');
    await T.stage('bruno', 'victoryroad_3f', start('victoryroad_3f'));
    T.ok(open('victoryroad_3f'), 'victoryroad_3f: open for a save past Victory Road');
    // Seafoam before Strength is earned
    const P = G.campaign.hm.SITES.seafoam_b2.puzzles[0];
    await T.stage('strength', P.area, P.entry);
    G.autoDialog = false;
    const b = G.area.hm.boards[0], m = T.sok.solve(P.B)[0], [dx, dz] = T.sok.DIRS[m.d];
    DBG.tp(...P.pos(m.stand)); G.player.yaw = Math.atan2(dx, dz); await DBG.adv(0.2);
    await T.hold(dx, dz, 1.5, () => G.busy); await T.settle(); G.autoDialog = true;
    T.ok(!G.S.bag.hm_strength && !b.armed && !P.done(), 'seafoam_b2: waits until Strength is earned');
  });

  await run('hints', async () => {
    const G = DBG.G, GOALS = T.goals;
    const { MORE } = await import('/src/campaign/hm/hints.js'), { NPCS } = await import('/src/story.js');
    const lost = Object.keys(MORE).filter((id) => !NPCS.some((n) => n.id === id && n.talk));
    T.ok(!lost.length, 'every hint has a speaker', lost.length ? lost : '');
    for (const [st, area, re, item] of [['lavender', 'rocktunnel', /Flash/], ['surf', 'k_safari', /Riven Gorge/, 'goldteeth'], ['secretkey', 'k_sea', /Cinnabar/], ['lorelei', 'victoryroad_2f', /boulder trial/], ['lorelei', 'victoryroad_3f', /boulder trial/], ['after', 'ceruleancave_2f', /Sunken Lake/]]) {
      const D = G.campaign.AREAS[area];
      await T.stage(st, area, [D.start.x, D.start.z], { hms: true, flags: { lav_asked: 1 } });
      if (item) DBG.give(item);
      G.campaign.hm.live.lit.clear();
      const o = GOALS[st]();
      T.ok(re.test(o.side || ''), `${area}: objective points the way`, o.side);
    }
    // the ranger at the gorge speaks up once
    const g = G.campaign.hm.SITES.k_safari.gaps[0];
    await T.stage('surf', 'k_safari', [g.guide.at[0], g.guide.at[1] + 12]);
    G.autoDialog = false; DBG.tp(g.guide.at[0] + 1, g.guide.at[1] + 3); await DBG.adv(0.3); await T.settle(); G.autoDialog = true;
    T.ok(!!G.S.flags.hmc_rift_met, 'rift: the ranger explains the crossing');
  });

  if (fails) throw new Error(fails + ' checks failed');
};
