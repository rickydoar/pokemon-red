// Plays every HM challenge in the browser: node tools/dev/shot.mjs '?debug' /tmp/hm tools/dev/hm-challenges-test.mjs --w 480 --h 270
// ONLY=strength,fly,surf,flash,guide,cut,saves,shortcuts,hints narrows it.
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
      await T.stage('koga', P.area, P.entry, { flags: { hmc_pushed: 1 } });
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
      delete G.S.bag.hm_fly; G.S.party = G.S.party.filter((m) => m.id !== 'charizard');
      DBG.talk(`hmc_${g.id}_b`); await T.settle();
      T.ok(G.S.bag.hm_fly && Math.hypot(G.player.x - g.a[0], G.player.z - g.a[1]) < 2, `${g.id}: lost HM is replaced and a lent flier carries back`);
    }
  });

  await run('surf', async () => {
    const G = DBG.G;
    const { current } = await import('/src/campaign/hm/surf.js');
    for (const S of T.sites) for (const f of S.flows) {
      const a = f.way[0], b = f.way[f.way.length - 1];
      await T.stage('koga', f.area, a);
      T.ok(await T.walk(b), `${f.id}: autopilot crosses`, T.pos());
      T.ok(await T.walk(a), `${f.id}: autopilot crosses back`, T.pos());
      // a rider steering straight along the safe way at walking pace gets through
      const F = G.area.hm.flows.find((q) => q.f === f);
      delete G.S.flags[f.flag];
      await T.go(f.area, a); G.autoDialog = false; F.from = -1;
      const v = { x: 0, z: 0 }; let x = a[0], z = a[1], i = 1, t = 0, caught = false;
      const sp = G.area.indoor ? 6.5 : 7.5;
      while (i < f.way.length && t < 90) {
        const [tx, tz] = f.way[i], d = Math.hypot(tx - x, tz - z);
        if (d < 1.5) { i++; continue; }
        if (current(f, x, z, v, 1)) { caught = true; break; }
        const nx = x + ((tx - x) / d) * sp * 0.05 + v.x * 0.05, nz = z + ((tz - z) / d) * sp * 0.05 + v.z * 0.05;
        const q = G.area.resolve({ x: nx, z: nz }, 0.5);
        if (G.area.onWater(q.x, q.z) || G.area.land(q.x, q.z)) { x = q.x; z = q.z; }
        t += 0.05;
      }
      T.ok(!caught && i >= f.way.length, `${f.id}: safe way is passable at walking pace`, [+t.toFixed(1), +x.toFixed(1), +z.toFixed(1)]);
      if (f.indoor) {
        delete G.S.bag.hm_surf; delete G.S.flags.hm_surf;
        await T.go(f.area, a); await T.hold(0, Math.sign(b[1] - a[1]), 1.5, () => G.busy); await T.settle(); F.cool = 0;
        T.ok(!!G.S.bag.hm_surf, `${f.id}: lost HM is replaced at the shore`);
      }
      if (f.whirls[0]) {
        const w = f.whirls[0]; DBG.tp(w.at[0] + 0.3, w.at[1]); await DBG.adv(0.3); await T.settle(); await DBG.adv(1); await T.settle();
        T.ok(Math.hypot(G.player.x - w.at[0], G.player.z - w.at[1]) > w.r, `${f.id}: whirlpool spits the rider out`, T.pos());
      }
      if (f.ring) {
        const R = f.ring, ang = Math.atan2(a[1] - R.c[1], a[0] - R.c[0]) + Math.PI, r = (R.r0 + R.r1) / 2;
        DBG.tp(R.c[0] + Math.cos(ang) * r, R.c[1] + Math.sin(ang) * r); F.from = 0; await DBG.adv(1);
        T.ok(Math.hypot(G.player.x - R.c[0], G.player.z - R.c[1]) > r + 2, `${f.id}: ring current pushes outward`);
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
        live.lit.clear(); delete G.S.bag.hm_flash;
        await T.go(S.area, L.ends[0]);
        T.ok(await T.walk(L.ends[1]), `${L.id}: autopilot gets Flash, lights up and passes`, T.pos());
      }
    }
  });

  await run('guide', async () => {
    const G = DBG.G, D = G.campaign.AREAS.rocktunnel;
    const { TUNNEL } = await import('/src/campaign/chapters/lavender/layout/tunnel.js');
    const [x, z] = TUNNEL.spots.hiker;
    await T.stage('lavender', 'rocktunnel', [D.start.x, D.start.z], { flags: { lav_asked: 1 } });
    delete G.S.bag.hm_flash; delete G.S.flags.lav_asked; G.campaign.hm.live.lit.clear();
    G.autoDialog = false; DBG.tp(x, z + 3);
    for (let k = 0; k < 600 && !G.campaign.hm.live.lit.has('rocktunnel'); k++) { const t = DBG.topUI(); if (t) { t.advance?.(); DBG.press('Enter'); } await DBG.adv(0.05); }
    await T.settle(); G.autoDialog = true;
    T.ok(!!G.S.bag.hm_flash && !G.S.flags.lav_lantern && G.campaign.hm.live.lit.has('rocktunnel'), 'rocktunnel: the hiker hands over Flash and it lights the cave');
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
    for (const [st, area, re, item] of [['lavender', 'rocktunnel', /Flash/], ['surf', 'k_safari', /Riven Gorge/, 'goldteeth'], ['secretkey', 'k_sea', /Riptide/], ['lorelei', 'victoryroad_2f', /boulder trial/], ['lorelei', 'victoryroad_3f', /boulder trial/], ['after', 'ceruleancave_2f', /Sunken Lake/]]) {
      const D = G.campaign.AREAS[area];
      await T.stage(st, area, [D.start.x, D.start.z], { flags: { lav_asked: 1 } });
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
