// Checks every jump obstacle: placement, blocking on foot, getting over with the ordinary jump,
// the follower, the autopilot, rewards, saves, unstick, the feel of the jump, and overworld poison.
// [ONLY=id,area,feel,poison] node tools/dev/shot.mjs '?debug' /tmp/jt tools/dev/jump-obstacles-test.mjs --w 480 --h 270
export default async ({ eval: ev, step }) => {
  await step(0.2);
  await ev(async () => {
    const G = DBG.G;
    Object.assign(G, { noRender: true, noEnc: true, autoDialog: true }); DBG.clock.skip = true;
    DBG.stage('after', { area: 'k_route5', party: [['pikachu', 40]] });
    await DBG.adv(1);
    const { input } = await import('/src/core.js');
    const { JUMPS } = await import('/src/campaign/jumps/layout.js');
    const { inSite, dist } = await import('/src/campaign/jumps/shape.js');
    const { plan } = await import('/src/campaign/jumps/plan.js');
    const { NPCS } = await import('/src/story.js');
    const sight = await import('/src/sight.js');
    const P = G.player, J = DBG.play.jump, st = G.jumps.stats, tune = G.jumps.TUNE;
    const T = (window.JT = { JUMPS, fails: [], n: 0 });
    const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    T.ok = (c, what) => { T.n++; if (!c) T.fails.push(what); return !!c; };
    T.calm = async () => { for (let i = 0; i < 600 && G.busy; i++) { DBG.topUI()?.advance?.(); await DBG.adv(0.05); await new Promise((r) => setTimeout(r, 2)); } };
    await T.calm();
    T.enter = async (area, id) => {
      await DBG.load(area);
      const D = G.campaign.AREAS[area];
      for (const b of D.blocks) G.S.flags[b.key] = 1;
      for (const n of NPCS) if (n.area === area && n.trainer) G.S.flags['t_' + n.id] = 1;
      if (G.area.id !== area) { DBG.place(area, D.start.x, D.start.z, 0); await DBG.adv(0.3); await T.calm(); }
      G.area.syncBlocks();
      return G.area.jumps.find((q) => q.id === id);
    };
    T.face = (yaw) => { input.keys.delete('KeyW'); DBG.chase.reset(); G.cam.yaw = yaw + Math.PI; };
    T.stand = async (p, yaw = 0) => {
      input.keys.clear(); G.steer = null; DBG.cur = null;
      P.vx = P.vz = 0; P.yaw = yaw; DBG.tp(p.x, p.z, yaw + Math.PI); await DBG.adv(0.4);
    };
    T.hold = (on) => (on ? input.keys.add('KeyW') : input.keys.delete('KeyW'));
    T.until = async (fn, max = 6) => { for (let t = 0; t < max; t += 0.05) { if (fn()) return true; await DBG.adv(0.05); } return fn(); };
    T.rest = () => T.until(() => !J.airborne && J.phase !== 'wind' && !G.jumps.dunked, 3);
    /** On firm footing: inside the area, clear of scenery, not sunk into a block or the water. */
    T.safe = (p = P) => {
      const A = G.area, W = A.climb, S = W.siteAt(p.x, p.z, 1);
      if (!A.inside(p.x, p.z) || W.solid(p.x, p.z, 0.3)) return false;
      if (!S) return true;
      const b = W.blockAt(S, p.x, p.z);
      if (!b && W.wet(S, p.x, p.z)) return false;
      return !b?.wall && (p !== P || Math.abs(G.jumps.feet - W.y(S, p.x, p.z)) < 0.35 || (G.jumps.on && Math.abs(G.jumps.on.top - G.jumps.feet) < 0.05));
    };
    /** Walks toward q on the keyboard. */
    T.toward = (q) => { T.face(Math.atan2(q.x - P.x, q.z - P.z)); T.hold(true); };
    /** Plays a route by hand: holds forward and taps Space where a jump is needed. */
    T.play = async (S, to, max = 20) => {
      let t = 0;
      while (t < max && far(P, to) > 0.9) {
        const path = plan(G.area, S, P, to);
        if (!path?.length) break;
        let i = 0;
        while (i < path.length && t < max) {
          const q = path[i];
          if (q.jump) {
            T.toward(q); DBG.press('Space'); await DBG.adv(0.1); t += 0.1;
            for (let k = 0; k < 40 && (J.airborne || J.phase === 'wind'); k++) { T.hold(far(P, q) > 0.5); await DBG.adv(0.05); t += 0.05; }
            T.hold(false); await T.rest();
            break;
          }
          T.toward(q);
          for (let k = 0; k < 12 && far(P, q) > 0.45; k++) { await DBG.adv(0.05); t += 0.05; }
          if (far(P, q) > 0.45) { await T.rest(); break; }
          i++;
          if (far(P, to) <= 0.9) break;
        }
        if (i >= path.length) break;
      }
      T.hold(false); await T.rest(); await DBG.adv(0.3);
      return far(P, to) < 1.6;
    };
    T.auto = async (to, max = 15) => {
      DBG.goal = { x: to.x, z: to.z, r: 1 };
      for (let t = 0; t < max && far(P, to) > 1.2; t += 0.5) { await DBG.auto(0.5); if (G.busy) await T.calm(); }
      DBG.goal = null; DBG.cur = null; await T.rest();
      return far(P, to) < 1.6;
    };
    const level = (S, to) => Math.abs(G.jumps.feet - G.area.climb.y(S, to.x, to.z)) < 0.3;

    T.one = async (area, id) => {
      T.fails = []; T.n = 0;
      const S = await T.enter(area, id), A = G.area, D = A.camp, W = A.climb, ok = (c, w) => T.ok(c, `${id}: ${w}`);
      const { from, to } = S;

      // placement
      ok(T.safe(from) && !A.blocked(from.x, from.z, 0.4), 'the approach is open ground');
      ok(A.inside(to.x, to.z) && !W.solid(to.x, to.z, 0.4), 'the far end is inside the area');
      for (const b of S.blocks) if (!b.wall) ok(A.inside(b.x, b.z) && !W.solid(b.x, b.z, 0.3), `block ${b.i} stands on open ground`);
      for (const p of Object.values(D.portals)) ok(!inSite(S, p.x, p.z, 8) && !inSite(S, p.spawn.x, p.spawn.z, 8), `clear of portal ${p.link}`);
      for (const d of NPCS) {
        if (d.area !== area || d.id === 'x_' + S.prize?.id) continue;
        ok(!inSite(S, d.x, d.z, 2.5 + (d.wander || 0)), `clear of ${d.id}`);
        if (!d.trainer) continue;
        const n = { ...d, d }, w = sight.initWatch(n, A), R = sight.sightRange(n, A);
        for (const y of w.turns) for (let f = 0; f <= R + 1; f += 0.5) for (const o of [-1.7, 0, 1.7]) {
          if (inSite(S, n.x + Math.sin(y) * f + Math.cos(y) * o, n.z + Math.cos(y) * f - Math.sin(y) * o, 1)) { ok(false, `clear of ${d.id}'s sight line`); f = 99; break; }
        }
      }
      const route = plan(A, S, from, to);
      ok(route?.some((q) => q.jump), 'the way over takes a jump');
      if (S.main) ok(S.blocks.every((b) => b.wall || b.h <= 0.55) && route.filter((q) => q.jump).length === 1, 'one easy hop on the main path');

      // nobody walks around a sealed one
      if (S.main || S.sealed) {
        const seen = new Set(), q = [[from.x, from.z]]; let around = false;
        while (q.length && !around) {
          const [x, z] = q.pop();
          if (Math.hypot(x - to.x, z - to.z) < 1) { around = true; break; }
          for (const [dx, dz] of [[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]]) {
            const nx = x + dx, nz = z + dz, k = Math.round((nx - from.x) * 2) + ',' + Math.round((nz - from.z) * 2);
            if (seen.has(k) || Math.hypot(nx - S.x, nz - S.z) > 60) continue;
            seen.add(k);
            if (A.inside(nx, nz) && !A.blocked(nx, nz, 0.35)) q.push([nx, nz]);
          }
        }
        ok(!around, 'no way around on foot');
      }

      // walking alone gets nowhere
      const first = S.blocks[0], yaw = Math.atan2(first.x - from.x, first.z - from.z);
      await T.stand(from, S.main || first.hurdle ? S.yaw : yaw);
      const y0 = G.jumps.feet;
      T.hold(true); await DBG.adv(2); T.hold(false); await T.rest();
      ok(!G.jumps.on && Math.abs(G.jumps.feet - y0) < 0.3 && (S.v(P.x, P.z) < first.v || S.pool) && T.safe(), 'walking does not get over');

      // by hand, at walking pace
      await T.stand(from, S.yaw);
      let j0 = st.jumps;
      ok(await T.play(S, to) && st.jumps > j0 && level(S, to) && T.safe(), 'jumping by hand gets over');
      ok(await T.until(() => DBG.fol && far(DBG.fol, P) < 4.5 && Math.abs(A.ground(DBG.fol.x, DBG.fol.z) - G.jumps.feet) < 0.7 && T.safe(DBG.fol), 6), 'the follower comes along');
      ok(await T.play(S, from) && T.safe(), 'and back again');
      ok(await T.until(() => far(DBG.fol, P) < 5 && T.safe(DBG.fol), 6), 'the follower comes back too');

      // autopilot
      await T.stand(from, S.yaw); j0 = st.auto;
      ok(await T.auto(to) && st.auto > j0 && level(S, to), 'the autopilot jumps over');
      ok(await T.auto(from), 'the autopilot gets back');

      // a reward up high can only be taken from up there
      if (S.prize) {
        delete G.S.flags['x_' + S.prize.id]; G.refreshNpcs();
        const [x, z] = S.prize.at, item = G.npcs.find((n) => n.id === 'x_' + S.prize.id), b = W.blockAt(S, x, z);
        ok(item, 'the reward is there');
        if (item && b) {
          ok(Math.abs(item.obj.position.y - b.top) < 0.05, 'the reward sits on top');
          let below = null;
          for (let a = 0; a < 6.28 && !below; a += 0.2) for (let r = 1; r < 2.35; r += 0.15) { const q = { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r }; if (A.inside(q.x, q.z) && !A.blocked(q.x, q.z, 0.45)) { below = q; break; } }
          if (below) { await T.stand(below, Math.atan2(x - below.x, z - below.z)); ok(G.target !== item, 'out of reach from below'); }
          await T.stand(to, Math.atan2(x - to.x, z - to.z));
          ok(G.target === item, 'within reach on top');
        }
      }

      // saves
      for (const [w, p] of [['before', from], ['beyond', to]]) {
        await T.stand(p, S.yaw); G.save();
        const sv = JSON.parse(localStorage.getItem('pokemon-red-3d-save-v1'));
        DBG.place(area, sv.pos.x, sv.pos.z, 0); await DBG.adv(0.3); await T.calm();
        ok(far(P, sv.pos) < 0.1 && T.safe(), `a save ${w} it loads in place`);
        DBG.press('KeyU'); await DBG.adv(0.3);
        ok(T.safe() && !G.jumps.on && DBG.findPath(A, P, D.start).length > 0, `unstick ${w} it leaves a way out`);
      }
      const spots = [...S.blocks];
      if (S.pool) spots.push(S.at(S.pool.w - 0.5, S.pool.v));
      for (const b of spots) {
        DBG.place(area, b.x, b.z, 0); await DBG.adv(0.2); await T.calm();
        if (!ok(T.safe() && (await T.auto(from, 10)), `a save inside ${b.i ?? 'the water'} can get out`)) break;
      }
      // interrupted in mid-air
      await T.stand(from, S.yaw); DBG.press('Space'); await DBG.adv(0.3);
      DBG.run(() => new Promise((r) => setTimeout(r, 20))); await DBG.adv(0.2); await T.calm(); await DBG.adv(0.5);
      ok(!J.airborne && T.safe(), 'an interrupted jump ends on firm ground');
      return { n: T.n, fails: T.fails };
    };

    T.feel = async () => {
      T.fails = []; T.n = 0;
      const ok = T.ok, S = await T.enter('k_vermilion', 'v_crates'), [b0, b1, b2] = S.blocks, edge = b0.v - b0.hd;
      // no dedicated interface
      await T.stand(S.at(0, edge - 1), S.yaw);
      ok(!document.querySelector('.jprompt') && !G.area.scene.getObjectByName('jump-mark') && !G.target?.label?.match(/jump/i), 'no prompt or marker');

      // climb from a standstill against the side
      T.hold(true); await DBG.adv(0.6);
      ok(Math.abs(dist(b0, P.x, P.z) - tune.body) < 0.05, 'the side of a block stops a walker');
      DBG.press('Space'); await T.until(() => dist(b0, P.x, P.z) < -0.4, 1); T.hold(false); await T.rest();
      ok(G.jumps.on === b0 && Math.abs(P.h.obj.position.y - b0.top) < 0.05, 'a jump lands on top');
      await DBG.adv(1); ok(G.jumps.on === b0, 'the player stays standing there');

      // too tall to climb from the ground
      await T.stand(S.at(-b2.hw - 1, b2.v), S.yaw + Math.PI / 2);
      T.hold(true); DBG.press('Space'); await DBG.adv(1.2); T.hold(false); await T.rest();
      ok(!G.jumps.on, 'a tall stack cannot be climbed from its side');

      // walking off falls
      await T.stand(b0, S.yaw + Math.PI);
      T.hold(true); ok(await T.until(() => J.airborne, 2), 'walking off an edge falls'); T.hold(false); await T.rest();
      ok(!G.jumps.on && Math.abs(G.jumps.feet - S.base) < 0.1, 'and lands on the ground');

      // coyote time
      await T.stand(b0, S.yaw + Math.PI);
      let n0 = st.coyotes, j0 = st.jumps;
      T.hold(true); await T.until(() => J.airborne, 2); DBG.press('Space'); await DBG.adv(0.1); T.hold(false);
      ok(st.coyotes === n0 + 1 && st.jumps === j0 + 1 && J.vy > 0, 'coyote time after leaving an edge'); await T.rest();
      await T.stand(b2, S.yaw);
      T.hold(true); await T.until(() => J.airborne, 2); await DBG.adv(0.25); n0 = st.coyotes; DBG.press('Space'); await DBG.adv(0.05); T.hold(false);
      ok(st.coyotes === n0, 'coyote time runs out'); await T.rest(); await DBG.adv(1); await T.rest();

      // buffering
      await T.stand(S.from, S.yaw); DBG.press('Space'); await T.until(() => J.airborne && J.vy < 0 && J.y < 0.5, 2);
      j0 = st.jumps; DBG.press('Space'); await DBG.adv(0.35);
      ok(st.jumps === j0 + 1, 'an early press is buffered'); await T.rest();

      // an interruption keeps the player on top
      await T.stand(b1, S.yaw); DBG.run(() => new Promise((r) => setTimeout(r, 20))); await DBG.adv(0.2); await T.calm(); await DBG.adv(0.2);
      ok(G.jumps.on === b1, 'a dialogue leaves the player on the block');
      DBG.press('Space'); await T.until(() => J.airborne && J.vy < 0, 1);
      DBG.run(() => new Promise((r) => setTimeout(r, 20))); await DBG.adv(0.1); await T.calm(); await T.rest(); await DBG.adv(0.1);
      ok(G.jumps.on === b1, 'a jump cut short over a block lands on it');
      G.afterBattle(); await DBG.adv(0.1);
      ok(G.jumps.on === b1, 'so does the end of a battle');

      // away from blocks the jump is the stock one
      const D = G.area.camp; await T.stand(D.start, 0); DBG.press('Space'); await DBG.adv(0.3);
      ok(J.airborne && !G.jumps.site, 'ordinary jump away from blocks'); await DBG.adv(1);

      // hopping clean over a fence
      const F = await T.enter('k_route5', 'r5_fence');
      await T.stand(F.at(0, -4), F.yaw); st.log.length = 0;
      T.hold(true); await T.until(() => F.v(P.x, P.z) > -1.6, 2); DBG.press('Space'); await DBG.adv(1); T.hold(false); await T.rest();
      ok(F.v(P.x, P.z) > 0.5 && st.log.join() === 'r5_fence:g', 'a running jump clears a fence');
      await T.stand(F.at(0, -1), F.yaw);
      T.hold(true); await DBG.adv(0.4); DBG.press('Space'); await DBG.adv(1); T.hold(false); await T.rest();
      ok(F.v(P.x, P.z) > 0.5, 'a jump from against the fence clears it');

      // water
      const R = await T.enter('k_route5', 'r6_stones');
      await T.stand(R.from, R.yaw); n0 = st.dunks;
      T.hold(true); await T.until(() => st.dunks > n0, 3); T.hold(false); await T.rest();
      ok(st.dunks === n0 + 1 && T.safe() && R.v(P.x, P.z) < -R.pool.d, 'falling in the water returns to the bank');

      // through the title screen's loader
      const load = async (s) => { let done = false; DBG.start(s).then(() => (done = true)); for (let i = 0; i < 600 && !done; i++) { await DBG.adv(0.05); await new Promise((r) => setTimeout(r, 5)); } await DBG.adv(0.3); await T.calm(); return done; };
      G.save(); const sv = JSON.parse(localStorage.getItem('pokemon-red-3d-save-v1')), sv2 = JSON.parse(JSON.stringify(sv));
      sv.pos = R.at(R.pool.w - 0.5, 0); sv2.pos = { x: R.blocks[0].x, z: R.blocks[0].z };
      ok(await load(sv) && T.safe(), 'continuing an old save inside the water lands on a bank');
      ok(await load(sv2) && G.jumps.on?.i === 0, 'continuing a save made on a stone keeps its place');
      return { n: T.n, fails: T.fails };
    };

    T.poison = async () => {
      T.fails = []; T.n = 0;
      const ok = T.ok, S0 = G.S, lead = S0.party[0];
      const fresh = async (hp) => { DBG.heal(); lead.status = null; await DBG.adv(0.1); lead.status = 'psn'; lead.hp = hp ?? lead.stats.hp; };
      const lost = () => lead.stats.hp - lead.hp;
      const S = await T.enter('k_vermilion', 'v_crates'), b0 = S.blocks[0], top = S.blocks[2];
      await T.stand(S.at(0, b0.v - b0.hd - 0.4), S.yaw); await fresh();
      T.hold(true); await DBG.adv(4); T.hold(false);
      ok(lost() === 0, 'pushing against a block costs no poison damage');
      await T.stand(top, S.yaw); await fresh();
      for (let i = 0; i < 4; i++) { DBG.press('Space'); await DBG.adv(1); }
      ok(lost() === 0, 'jumping on the spot costs nothing');

      // pacing on top of a block counts
      const pace = async (max) => { const hp = lead.hp; for (let i = 0; i < max && !G.busy && lead.hp === hp; i++) { T.face(S.yaw + (i % 2 ? 0 : Math.PI / 2) + (i % 4 > 1 ? Math.PI : 0)); T.hold(true); await DBG.adv(0.25); T.hold(false); await DBG.adv(0.1); } };
      await T.stand(S.at(-0.8, top.v - 0.8), S.yaw); await fresh(); await pace(30);
      ok(lost() >= 1 && G.jumps.on === top, 'walking on top of a block counts toward poison');

      const mate = DBG.makeMon('pidgey', 30); S0.party.push(mate); G.refreshHud();
      await T.stand(S.at(-0.8, top.v - 0.8), S.yaw); await fresh(1); await pace(30); await T.calm();
      for (let i = 0; i < 100 && DBG.fol?.m !== mate; i++) { await DBG.adv(0.05); await new Promise((r) => setTimeout(r, 20)); }
      ok(!lead.hp && G.jumps.on === top && DBG.fol?.m === mate, 'a faint on top leaves the player standing');
      ok(await T.until(() => far(DBG.fol, P) < 4 && Math.abs(G.area.ground(DBG.fol.x, DBG.fol.z) - top.top) < 0.7, 8), 'the next partner climbs up');
      S0.party.pop(); DBG.heal(); G.refreshHud();

      // whiteout while crossing
      const R = await T.enter('k_route5', 'r6_stones');
      await T.stand(R.from, R.yaw); await fresh(1); S0.respawn = 'verm_center';
      DBG.goal = { ...R.to, r: 1 }; await DBG.auto(10); DBG.goal = null; DBG.cur = null; await T.calm(); await DBG.adv(0.3);
      ok(G.area.id === 'verm_center' && !G.jumps.site && lost() === 0 && !lead.status && !J.airborne && J.y === 0, `a whiteout ends at the Pokémon Center (${G.area.id})`);
      const R2 = await T.enter('k_route5', 'r6_stones');
      await T.stand(R2.from, R2.yaw);
      ok(await T.auto(R2.to), 'jumping works again after a whiteout');
      return { n: T.n, fails: T.fails };
    };
    return 0;
  });
  const only = process.env.ONLY?.split(',');
  const list = await ev(() => Object.values(JT.JUMPS).flat().map((j) => [j.area, j.id]));
  let bad = 0, total = 0;
  const report = (name, r) => { total += r.n; bad += r.fails.length; console.log(`${r.fails.length ? 'FAIL' : 'ok  '} ${name} (${r.n})`); for (const f of r.fails) console.log('   ' + f); };
  if (!only) report('layout', { n: 1, fails: list.length < 8 || list.length > 12 ? [`${list.length} obstacles`] : [] });
  for (const [area, id] of list) if (!only || only.includes(id) || only.includes(area)) report(id, await ev(([a, i]) => JT.one(a, i), [area, id]));
  for (const k of ['feel', 'poison']) if (!only || only.includes(k)) report(k, await ev((k) => JT[k](), k));
  const err = await ev(() => DBG.G.errors || []);
  for (const e of err) console.log('ERROR', e);
  console.log(bad || err.length ? `FAIL ${bad} of ${total}` : `PASS ${total} checks`);
  if (bad || err.length) throw new Error('jump obstacle checks failed');
};
