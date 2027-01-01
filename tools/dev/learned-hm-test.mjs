// Plays every overworld HM use by hand: refused while no party member knows the move, performed by the
// one that does. Also teaches HMs from the bag, frees stranded saves and runs the autopilot's errands.
// [ONLY=bag,cut,surf,strength,flash,fly,saves,pilot] node tools/dev/shot.mjs '?debug' /tmp/lhm tools/dev/learned-hm-test.mjs --w 480 --h 270
const only = (process.env.ONLY || '').split(',').filter(Boolean);

export default async ({ eval: ev, step }) => {
  await step(0.2);
  await ev(async () => {
    const G = DBG.G;
    Object.assign(G, { autoDialog: true, autoBattle: true, autoChoice: 0, noRender: true, noEnc: true }); DBG.clock.skip = true;
    const K = await import('/src/campaign/hm/known.js'), { input } = await import('/src/core.js'), { NPCS } = await import('/src/story.js');
    const T = (window.T = { out: [], K, input, NPCS, A: G.campaign.AREAS, S: G.campaign.hm.SITES });
    T.ok = (c, m, info = '') => T.out.push(`${c ? 'ok  ' : 'FAIL'} ${m}${info !== '' ? ' ' + JSON.stringify(info) : ''}`);
    // Everyone here could learn an HM; nobody knows one. Caterpie leads.
    T.team = [['caterpie', 40, ['tackle']], ['charizard', 40, ['ember']], ['blastoise', 40, ['watergun']], ['venusaur', 40, ['vinewhip']]];
    T.who = { cut: 'Charizard', fly: 'Charizard', surf: 'Blastoise', strength: 'Charizard', flash: 'Venusaur' };
    T.slot = { cut: 1, fly: 1, surf: 2, strength: 1, flash: 3 };
    T.lines = []; T.toasts = [];
    G.onLine = (w, l) => T.lines.push(l);
    new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.classList?.contains('toast')) T.toasts.push(n.textContent); }).observe(document.body, { childList: true, subtree: true });
    T.said = () => [...T.lines, ...T.toasts].join(' | ');
    /** Plays a script through. `yes` answers its questions. */
    T.settle = async (yes = true) => {
      T.asked = []; T.menu = false;
      for (let k = 0; k < 3000 && (G.busy || k < 2); k++) {
        const t = DBG.topUI();
        if (t?.advance) { t.advance(); t.advance(); }
        else if (t?.opts) { T.asked.push(t.text); t.el.querySelector(`[data-i="${yes ? 0 : 1}"]`).click(); }
        else if (t) { T.menu = true; DBG.press('Enter'); }
        await DBG.adv(0.05);
        if (k % 20 === 0) await new Promise((r) => setTimeout(r, 2));
      }
      await DBG.adv(0.1);
      return T.said();
    };
    T.calm = () => { for (const n of G.npcs) if (n.trainer) n.sight = 0; };
    T.stage = async (st, area, at, o = {}) => {
      G.autoDialog = true; G.steer = null; await DBG.load(area);
      const D = T.A[area]; at ||= [D.start.x, D.start.z];
      let up = false;
      DBG.stage(st, { area, x: at[0], z: at[1], party: T.team, ...o, flags: { lg_rival23: 1, fuch_safari: 1, lav_asked: 1, hmc_rift_met: 1, hmc_pushed: 1, verm_arrived: 1, ...o.flags } }).then(() => { up = true; });
      for (let k = 0; k < 1500 && !up; k++) { await DBG.adv(0.05); await new Promise((r) => setTimeout(r, 10)); }
      for (const hm of ['cut', 'fly', 'surf', 'strength', 'flash']) G.S.bag['hm_' + hm] = 1;
      await DBG.adv(0.5); await T.settle(); T.calm();
      G.campaign.hm.live.lit.clear();
      // the autopilot may have taught something while the save loaded
      for (const m of G.S.party) m.moves = m.moves.filter((q) => !(q.id in T.slot));
      G.autoDialog = false; T.reset();
    };
    T.reset = () => { T.lines = []; T.toasts = []; G.log = []; };
    T.go = async (area, at, yaw = 0) => { await DBG.load(area); DBG.place(area, at[0], at[1], yaw); await DBG.adv(0.2); await T.settle(); T.calm(); T.reset(); };
    T.learn = (hm) => { G.S.party[T.slot[hm]].moves.push({ id: hm, pp: 10 }); };
    T.run = async (fn, yes = true) => { T.reset(); DBG.run(fn); return T.settle(yes); };
    T.talk = (id, yes = true) => { T.reset(); DBG.talk(id); return T.settle(yes); };
    T.near = (id) => { const n = NPCS.find((q) => q.id === id); return [n.x, n.z + 3]; };
    T.refused = (name, s, what) => T.ok(s.includes(`None of your Pokémon know ${name}.`) && !T.menu && !/used /.test(s), `${what}: refused in the text box`, s);
    T.did = (hm, s, what) => T.ok(s.includes(`${T.who[hm]} used `), `${what}: ${T.who[hm]} performs it`, s);
    /** A dry spot beside open water near `from`, and the heading toward it. */
    T.shore = (from) => {
      const A = G.area;
      const [x0, z0, x1, z1] = A.camp.box; let best = null, bd = 1e9;
      for (let x = x0; x <= x1; x += 1) for (let z = z0; z <= z1; z += 1) {
        const d0 = Math.hypot(x - from[0], z - from[1]);
        if (d0 >= bd || !A.land(x, z) || A.blocked(x, z, 0.6)) continue;
        for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) if ([1.2, 2, 3, 4].every((d) => A.onWater(x + dx * d, z + dz * d) && !A.blocked(x + dx * d, z + dz * d, 0.6))) { bd = d0; best = { x, z, dx, dz, yaw: Math.atan2(dx, dz) }; break; }
      }
      return best;
    };
    T.face = async (s) => { DBG.tp(s.x, s.z, s.yaw + Math.PI); G.player.yaw = s.yaw; await DBG.adv(0.4); };
    T.surf = async (s, yes = true) => { await T.face(s); const t = G.target; if (!t?.surf) return 'no prompt: ' + t?.label; return T.run(t.camp, yes); };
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

  await run('bag', async () => {
    const G = DBG.G, { MENUS } = await import('/src/menus.js');
    await T.stage('koga', 'fuch_center', null, { party: [...T.team, ['meowth', 40, ['scratch']]] });
    G.autoBattle = false;
    const pick = async (id) => { const h = DBG.topUI(); h.i = h.btns().findIndex((b) => b.dataset.i === id); h.refresh(); await DBG.adv(0.1); };
    DBG.run(() => MENUS.bag()); await DBG.adv(0.3);
    for (const hm of ['cut', 'fly', 'surf', 'strength', 'flash']) {
      await pick('hm_' + hm);
      T.ok(/Teach/.test(document.querySelector('.idetail [data-act]')?.textContent) && document.querySelector('.cwho'), `${hm}: the bag offers to teach it`);
      G.S.party[4] = DBG.makeMon({ cut: 'meowth', fly: 'pidgey', surf: 'psyduck', strength: 'geodude', flash: 'pikachu' }[hm], 30, { moves: ['tackle'], shiny: false });
      for (const i of [T.slot[hm], 4]) {
        await pick('hm_' + hm); DBG.press('Enter'); await DBG.adv(0.3);
        await pick(String(i)); DBG.press('Enter'); await DBG.adv(0.3);
        for (let k = 0; k < 40 && DBG.topUI()?.advance; k++) { DBG.topUI().advance(); await DBG.adv(0.05); }
        await DBG.adv(0.2);
        T.ok(T.K.knows(G.S.party[i], hm) && G.S.bag['hm_' + hm] === 1, `${hm}: taught to ${G.S.party[i].id} and the HM stays in the bag`);
      }
    }
    DBG.press('Escape'); await DBG.adv(0.3); G.autoBattle = true;
  });

  await run('cut', async () => {
    const G = DBG.G;
    for (const [st, area, id] of [['surge', 'k_vermilion', 'verm_tree'], ['lavender', 'k_route9', 'lav_r9_cut'], ['erika', 'cel_gym', 'cel_cut'], ['snorlax', 'k_cycling', 'fuch_cut16'], ['koga', 'k_safari', 'hmc_bramble']]) {
      const b = T.A[area].blocks.find((q) => q.id === id);
      await T.stage(st, area, [b.x, b.z + 3]);
      G.S.box = [DBG.makeMon('sandshrew', 20, { moves: ['cut'] })];
      const s = await T.talk('blk_' + id);
      T.refused('Cut', s, id);
      T.ok(!G.S.flags[b.key] && !T.asked.length, `${id}: stays standing`);
      T.learn('cut');
      T.did('cut', await T.talk('blk_' + id), id);
      T.ok(!!G.S.flags[b.key], `${id}: cleared`);
    }
  });

  await run('surf', async () => {
    const G = DBG.G;
    for (const area of ['k_fuchsia', 'k_route9', 'k_celadon', 'k_cinnabar', 'k_sea', 'ceruleancave_2f']) {
      await T.stage('after', area);
      const s = T.shore([G.player.x, G.player.z]);
      T.refused('Surf', await T.surf(s), area);
      T.ok(!G.campaign.surfing, `${area}: stays ashore`);
      if (area === 'k_fuchsia') {
        // leaning into the water by hand
        await T.go(area, [s.x, s.z], s.yaw); await T.face(s);
        T.input.keys.add('KeyW'); for (let k = 0; k < 60 && !G.busy; k++) await DBG.adv(0.05); T.input.keys.delete('KeyW');
        T.refused('Surf', await T.settle(), 'walking into the water');
        T.ok(!G.campaign.surfing, 'walking into the water: stays ashore');
      }
      T.learn('surf');
      T.did('surf', await T.surf(s), area);
      T.ok(G.campaign.surfing, `${area}: rides`);
    }
    for (const [area, link] of [['k_fuchsia', 'sea_e'], ['world', 'sea_n']]) {
      const { portalsOf } = await import('/src/campaign/route.js'), p = portalsOf(area)[link];
      await T.stage('secretkey', area, [p.spawn.x, p.spawn.z], { flags: { bg_seen_cinnabar: 1 } });
      await T.run(() => G.campaign.go(p));
      if (G.area.id === area && !T.lines.some((l) => /None of/.test(l))) await T.run(() => G.campaign.go(p));
      T.refused('Surf', T.said(), link);
      T.ok(G.area.id === area, `${link}: the crossing stays shut`);
      T.learn('surf'); await DBG.load(p.to);
      await T.run(() => G.campaign.go(p));
      T.ok(G.area.id === p.to, `${link}: crossed once Surf is known`, G.area.id);
    }
  });

  await run('strength', async () => {
    const G = DBG.G;
    for (const [st, area, id, key] of [['koga', 'k_fuchsia', 'blk_hmc_gymrock', 'hmc_gymrock'], ['koga', 'warden_house', 'blk_fuch_warden_rock', 'b_fuch_warden_rock'], ['secretkey', 'seafoam', 'blk_cin_ice_1', 'b_cin_ice_1'], ['lorelei', 'victoryroad', 'lg_vrb1', 'lg_vrb1'], ['lorelei', 'victoryroad', 'blk_lg_vrb4', 'b_lg_vrb4']]) {
      await T.stage(st, area, T.near(id));
      T.refused('Strength', await T.talk(id), id);
      T.ok(!G.S.flags[key], `${id}: stays put`);
      T.learn('strength');
      T.did('strength', await T.talk(id), id);
      T.ok(!!G.S.flags[key], `${id}: moved`);
    }
    for (const area of ['k_route12', 'victoryroad_2f']) {
      const P = T.S[area].puzzles[0], sok = await import('/src/campaign/hm/sokoban.js');
      await T.stage('lorelei', area, P.start);
      const b = G.area.hm.boards[0], m = sok.solve(P.B)[0], [dx, dz] = sok.DIRS[m.d];
      const face = async () => { await T.face({ x: P.pos(m.stand)[0], z: P.pos(m.stand)[1], yaw: Math.atan2(dx, dz) }); return G.target; };
      T.refused('Strength', await T.run((await face()).camp), P.id);
      T.ok(!b.armed, `${P.id}: the board stays idle`);
      T.learn('strength');
      await T.run((await face()).camp);
      T.ok(b.armed, `${P.id}: Strength is ready`);
    }
  });

  await run('flash', async () => {
    const G = DBG.G, live = G.campaign.hm.live;
    for (const area of ['rocktunnel', 'rocktunnel_b1', 'hmc_grotto', 'powerplant']) {
      const S = T.S[area], L = S.locks[0];
      await T.stage(area.startsWith('rock') ? 'lavender' : 'after', area, L.ends[0]);
      T.refused('Flash', await T.run(() => G.area.hm.dark.flash(false)), area);
      T.ok(!live.lit.has(S.dark.group), `${area}: stays dark`);
      if (area === 'rocktunnel') {
        const s = await T.talk('blk_hmc_' + L.id);
        T.refused('Flash', s, L.id);
        T.ok(!L.done(), `${L.id}: stays shut`);
        T.ok(/Teach it to Venusaur/.test(await T.talk('lav_hiker')), 'the hiker says to teach Flash');
      }
      T.learn('flash');
      T.did('flash', await T.run(() => G.area.hm.dark.flash(false)), area);
      T.ok(live.lit.has(S.dark.group), `${area}: lit`);
    }
  });

  await run('fly', async () => {
    const G = DBG.G, far = (at) => Math.hypot(G.player.x - at[0], G.player.z - at[1]);
    for (const area of ['k_safari', 'k_indigo']) {
      const g = T.S[area].gaps[0];
      await T.stage('lorelei', area, g.a);
      G.S.box = [DBG.makeMon('pidgeot', 40, { moves: ['fly'] })];
      T.refused('Fly', await T.talk(`hmc_${g.id}_a`), g.id);
      T.ok(far(g.a) < 1 && !G.S.flags[g.flag], `${g.id}: stays on the near side`);
      if (g.guide) T.ok(/Teach it to Charizard/.test(await T.talk(`hmc_${g.id}_guide`)), 'the ranger says to teach Fly');
      T.learn('fly');
      T.did('fly', await T.talk(`hmc_${g.id}_a`), g.id);
      T.ok(far(g.b) < 1, `${g.id}: crossed`);
    }
    // fast travel works either way and is only called Fly with a knower
    const { MENUS } = await import('/src/menus.js');
    await T.stage('koga', 'k_fuchsia');
    DBG.run(() => MENUS.map()); await DBG.adv(0.5);
    T.ok(/Fast travel/.test(document.querySelector('.ka-th').textContent) && document.querySelector('.mtravel button'), 'fast travel stays open without Fly');
    DBG.press('Escape'); await DBG.adv(0.3);
    T.learn('fly'); DBG.run(() => MENUS.map()); await DBG.adv(0.5);
    T.ok(/Fly/.test(document.querySelector('.ka-th').textContent), 'the map calls it Fly with a knower');
    DBG.press('Escape'); await DBG.adv(0.3);
  });

  await run('saves', async () => {
    const G = DBG.G, { wayHome } = await import('/src/campaign/hm/rescue.js');
    // loaded from storage while out on the water
    await T.stage('secretkey', 'k_sea', [-90, 27]);
    G.save(); const { loadGame } = await import('/src/state.js');
    G.autoDialog = true; let up = false; DBG.start(loadGame()).then(() => { up = true; });
    for (let k = 0; k < 600 && !up; k++) { await DBG.adv(0.05); await new Promise((r) => setTimeout(r, 10)); }
    await DBG.adv(0.5); await T.settle(); G.autoDialog = false;
    T.ok(G.campaign.surfing && Math.hypot(G.player.x + 90, G.player.z - 27) < 2, 'a save on the water keeps riding');
    G.steer = { x: 1, z: 0 }; await DBG.adv(1); G.steer = null;
    T.ok(G.player.x > -86, 'and can ride on');
    // islands
    for (const [area, at] of [['k_sea', [-6, 92]], ['k_route9', [108, -35]], ['k_safari', [4, -8]], ['ceruleancave_2f', [0, -14]]]) {
      await T.stage('after', area, at);
      const s = T.shore(at);
      T.refused('Surf', await T.surf(s, false), `${area} island`);
      T.ok(T.asked.length === 1 && wayHome(T.A[area], G.player.x, G.player.z), `${area}: a lift home is offered`);
      await T.surf(s, true);
      T.ok(!wayHome(T.A[area], G.player.x, G.player.z) && G.area.land(G.player.x, G.player.z), `${area}: the lift reaches the main shore`, [G.player.x, G.player.z]);
    }
    // Cinnabar
    const p = T.A.k_cinnabar.portals.sea_w;
    await T.stage('blaine', 'k_cinnabar', [p.spawn.x, p.spawn.z]);
    T.refused('Surf', await T.run(() => G.campaign.go(p)), 'Cinnabar');
    T.ok(G.area.id === 'world', 'a ferry brings the player back to the mainland', G.area.id);
    // the spire
    const g = T.S.k_indigo.gaps[0];
    await T.stage('lorelei', 'k_indigo', g.b);
    T.refused('Fly', await T.talk('hmc_spire_b'), 'spire');
    T.ok(Math.hypot(G.player.x - g.a[0], G.player.z - g.a[1]) < 1, 'a rope leads down from the spire');
    // past Riven Gorge
    const r = T.S.k_safari.gaps[0];
    await T.stage('surf', 'k_safari', r.b);
    T.ok(/west track/.test(await T.talk('hmc_rift_b')), 'past Riven Gorge the west gate is named');
  });

  await run('pilot', async () => {
    const G = DBG.G;
    const drive = async (done, max = 40) => { G.autoDialog = true; for (let i = 0; i < max && !done(); i++) { DBG.heal(); await DBG.auto(10); await T.settle(); } };
    const lone = [['arcanine', 80]];
    for (const [hm, st, area, flags, done] of [
      ['cut', 'surge', 'k_vermilion', {}, () => G.S.flags.b_verm_tree],
      ['flash', 'lavender', 'rocktunnel', { lav_mouth: 1 }, () => G.S.flags.hmc_tunnelseal],
      ['fly', 'surf', 'k_safari', { fuch_teeth: 1, hmc_gymrock_met: 1 }, () => G.S.flags.hmc_rift],
      ['surf', 'secretkey', 'k_fuchsia', { b_fuch_lax_e: 1, hmc_rift: 1, hmc_marshgate: 1 }, () => G.area.id === 'k_sea'],
    ]) {
      await T.stage(st, area, null, { party: lone, flags });
      G.S.box = []; if (hm === 'fly') DBG.give('goldteeth');
      await drive(done);
      T.ok(T.K.userOf(hm) && done(), `${hm}: the autopilot catches a learner, teaches it and goes on`, [T.K.userOf(hm)?.id, G.area.id, G.objective?.t]);
    }
  });

  if (fails) throw new Error(fails + ' checks failed');
};
