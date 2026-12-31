// Exercises the added floors of the Rocket Hideout and the Pokémon Mansion: spinner rides, statue
// puzzles from either switch state, item pickups, shortcuts, trainers and old saves.
//   node tools/dev/shot.mjs '?debug' /tmp/dh tools/dev/dungeons-hideout-test.mjs --w 480 --h 270
export default async ({ eval: ev, step }) => {
  await step(0.2);
  const out = await ev(async () => {
    const G = DBG.G, res = [];
    const ok = (c, what) => res.push(`${c ? 'ok  ' : 'FAIL'} ${what}`);
    Object.assign(G, { autoDialog: true, autoBattle: true, autoChoice: 0, noRender: true, noEnc: true }); DBG.clock.skip = true;
    const { GOALS } = await import('/src/campaign/chapters/index.js');
    const { LEVELS } = await import('/src/campaign/chapters/celadon/floors/hideout/layout.js');
    const { FLOORS, doorOpen, roomAt } = await import('/src/campaign/chapters/cinnabar/layout/mansion.js');
    const { FLOORS: DUNGEON } = await import('/src/campaign/dungeons/floors.js');
    const A = G.campaign.AREAS, party = [['charizard', 90], ['blastoise', 90], ['venusaur', 90]];
    const F = (k) => !!G.S.flags[k];
    const settle = async () => {
      for (let k = 0; k < 6000 && G.busy; k++) { const t = DBG.topUI(); if (t) { t.advance?.(); DBG.press('Enter'); } await DBG.adv(0.05); if (k % 50 === 0) await new Promise((q) => setTimeout(q, 5)); }
    };
    const stage = async (st, area, flags = {}) => {
      DBG.stage(st, { area, party, flags });
      for (let i = 0; i < 300 && (G.mode !== 'play' || !G.area); i++) { await DBG.adv(0.1); await new Promise((q) => setTimeout(q, 20)); }
      await DBG.adv(0.5); await settle();
    };
    const go = async (a, x, z) => { await DBG.load(a); DBG.warp(a, x, z, 0); await settle(); await DBG.adv(0.4); await settle(); };
    const talk = async (id) => {
      if (!G.npcs.find((n) => n.id === id)) return ok(false, `${id} present`);
      DBG.talk(id); await settle(); await DBG.adv(0.2); await settle();
    };
    const follow = async (done, max = 40) => {
      let stuck = 0;
      for (let i = 0; i < max && !done() && stuck < 4; i++) { DBG.heal(); const r = await DBG.auto(5); stuck = r === 'stuck' ? stuck + 1 : 0; await settle(); }
      return done();
    };
    const cross = async (id, gk, fwd) => {
      const f = DUNGEON[id], a = A[id].portals[fwd ? f.back : f.next], b = A[id].portals[fwd ? f.next : f.back], keep = GOALS[gk];
      await DBG.load(b.to);
      GOALS[gk] = () => ({ t: 'test', area: b.to, x: A[b.to].start.x, z: A[b.to].start.z });
      await go(id, a.spawn.x, a.spawn.z);
      const r = await follow(() => G.area.id !== id);
      GOALS[gk] = keep;
      return r && G.area.id === b.to;
    };
    const { NPCS } = await import('/src/story.js');
    // No free heals: every person and spot on the floor leaves a hurt lead hurt.
    const noHeals = async () => {
      const m = G.S.party[0]; m.hp = 1;
      for (const n of [...G.npcs]) if (n.talk && n.prop !== 'find' && !n.d?.trainer && !/lift|chute|_st\d/.test(n.id)) await talk(n.id);
      return m.hp === 1 && !NPCS.some((n) => n.area === G.area.id && n.heal);
    };
    const pickup = async (id, item, n) => { const had = G.S.bag[item] || 0; await talk('x_' + id); return (G.S.bag[item] || 0) === had + n; };

    // ---------- Rocket Hideout
    await stage('scope', 'hideout_b2', { cel_poster: 1, t_cel_guard: 1, t_cel_h4: 1, cel_liftkey: 1 });
    DBG.give('liftkey');
    for (const [id, L] of Object.entries(LEVELS)) {
      const names = Object.keys(L.maze.islands);
      ok(names.every((a) => names.every((b) => a === b || L.maze.next(a, b))), `${id}: every pad reaches every other`);
      await go(id, A[id].start.x, A[id].start.z);
      const g = GOALS.scope();
      ok(g.area === id && L.maze.slides.some((s) => s.at[0] === g.x && s.at[1] === g.z), `${id}: goal points at an arrow tile`);
      for (const s of L.maze.slides) {
        DBG.tp(s.at[0], s.at[1]); await DBG.adv(0.3); await settle(); await DBG.adv(0.3); await settle();
        const e = s.path[s.path.length - 1];
        if (L.maze.where(G.player.x, G.player.z) !== s.to || Math.hypot(G.player.x - e[0], G.player.z - e[1]) > 0.5) ok(false, `${id}: ride ${s.from} -> ${s.to}`);
      }
      ok(true, `${id}: ${L.maze.slides.length} rides checked`);
      // the prize pad and back, by the waypoint
      const [px, pz] = A[id].finds[0].at, keep = GOALS.scope;
      GOALS.scope = () => L.maze.steer({ t: 'test', area: id, x: px, z: pz, r: 1.5 }, 'start', L.regionOf);
      await go(id, A[id].start.x, A[id].start.z);
      ok(await follow(() => L.maze.where(G.player.x, G.player.z) === 'prize'), `${id}: reach the prize pad`);
      GOALS.scope = keep;
      ok(await follow(() => G.area.id !== id), `${id}: leave from the prize pad`);
    }
    await go('hideout_b2', 10, 19);
    await talk('cel_fl_g1'); ok(F('t_cel_fl_g1'), 'B2F grunt beaten');
    const coins = G.S.flags.cel_coins || 0;
    await talk('cel_fl_coins'); ok(G.S.flags.cel_coins === coins + 40, 'coins picked up');
    await talk('cel_fl_porter'); ok(F('cel_fl_porter'), 'porter gift');
    await go('hideout_b3', -16, 19);
    ok(await pickup('cel_fl_f_supply', 'superpotion', 3), 'B3F potion pickup');
    ok(await noHeals(), 'no free heals on B3F');
    await talk('cel_fl_g2'); ok(F('t_cel_fl_g2'), 'B3F grunt beaten');
    await DBG.load('hideout1'); await talk('cel_fl_lift'); ok(G.area.id === 'hideout1', 'express lift to B1F');
    // an old save on B4F can climb out
    await stage('scope', 'hideout2', { cel_poster: 1, t_cel_guard: 1, t_cel_h4: 1, cel_liftkey: 1 });
    DBG.give('liftkey');
    ok(await cross('hideout_b3', 'scope', false) && await cross('hideout_b2', 'scope', false), 'climb from B3F to B1F');
    await stage('after', 'hideout_b2');
    ok(await cross('hideout_b2', 'after', true), 'B2F walkable with the power off');

    // ---------- Pokémon Mansion
    await stage('secretkey', 'mansion_2f');
    const flips = (Fl, from, to, on) => {
      const dist = new Map([[from + on, 0]]), q = [[from, on, 0]];
      while (q.length) {
        q.sort((a, b) => a[2] - b[2]);
        const [r, s, c] = q.shift(); if (r === to) return c;
        const push = (r2, s2, c2) => { const k = r2 + s2; if ((dist.get(k) ?? 99) > c2) { dist.set(k, c2); q.push([r2, s2, c2]); } };
        for (const d of Fl.doors) if (doorOpen(d.kind, s)) { if (d.from === r) push(d.to, s, c); else if (d.to === r) push(d.from, s, c); }
        if (Fl.statues[r]) push(r, !s, c + 1);
      }
      return Infinity;
    };
    for (const id of ['mansion_2f', 'mansion_3f']) {
      const Fl = FLOORS[id], rooms = Object.keys(Fl.rooms);
      ok(rooms.every((a) => rooms.every((b) => [false, true].every((s) => flips(Fl, a, b, s) < Infinity))), `${id}: no state traps the player`);
      for (const on of [false, true]) {
        ok(flips(Fl, Fl.entry, Fl.exit, on) <= 2 && flips(Fl, Fl.exit, Fl.entry, on) <= 2, `${id}: at most two flips (switch ${on ? 'on' : 'off'})`);
        for (const fwd of [true, false]) {
          G.S.flags.cin_switch = on ? 1 : 0;
          ok(await cross(id, 'secretkey', fwd), `${id}: cross ${fwd ? 'forward' : 'back'} with switch ${on ? 'on' : 'off'}`);
        }
      }
      // every statue can be walked to from the middle of its room
      await go(id, A[id].start.x, A[id].start.z);
      for (const [room, [x, z]] of Object.entries(Fl.statues)) {
        const [x0, z0, x1, z1] = Fl.rooms[room], was = F('cin_switch'), keep = GOALS.secretkey;
        await go(id, (x0 + x1) / 2 + 1.8, (z0 + z1) / 2 + 1.8);
        GOALS.secretkey = () => ({ t: 'test', area: id, x, z });
        ok(await follow(() => F('cin_switch') !== was, 10), `${id}: statue in ${room} usable`);
        GOALS.secretkey = keep;
      }
      ok(roomAt(id, A[id].start.x, A[id].start.z) === Fl.entry, `${id}: arrives in the entry room`);
    }
    await go('mansion_2f', -14, -1);
    ok(await pickup('cin_fl_m_f_bath', 'hyperpotion', 2), '2F potion pickup');
    ok(await noHeals(), 'no free heals on 2F');
    await talk('cin_fl_m_t1'); ok(F('t_cin_fl_m_t1'), '2F burglar beaten');
    await talk('cin_fl_m_note1');
    await go('mansion_3f', 11, -4);
    await talk('cin_fl_m_t2'); ok(F('t_cin_fl_m_t2'), '3F scientist beaten');
    // an old save in B1F with the switch on can leave
    await stage('secretkey', 'mansion2', { cin_switch: 1, cin_manor_in: 1 });
    await go('mansion2', 20, -15);
    await talk('cin_fl_m_chute'); ok(G.area.id === 'mansion2', 'service lift shut before the key');
    const keep = GOALS.secretkey;
    GOALS.secretkey = () => ({ t: 'test', area: 'k_cinnabar', x: A.k_cinnabar.start.x, z: A.k_cinnabar.start.z });
    ok(await follow(() => G.area.id === 'mansion1', 120), 'old save in B1F walks back up to 1F');
    GOALS.secretkey = keep;
    await go('mansion1', 0, 20);
    ok(await follow(() => F('secretkey'), 150), 'play from the foyer to the Secret Key');
    await DBG.load('mansion1'); await talk('cin_fl_m_chute'); ok(G.area.id === 'mansion1', 'service lift to 1F');
    if (G.errors?.length) res.push('FAIL ' + JSON.stringify(G.errors).slice(0, 800));
    return res.join('\n');
  });
  console.log(out);
  if (out.includes('FAIL')) { console.log('FAIL'); process.exitCode = 1; } else console.log('PASS');
};
