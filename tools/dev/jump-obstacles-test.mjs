// Checks every jump crossing: placement, blocking, crossing both ways on foot, the follower,
// the autopilot, saves, unstick, and the forgiving timing.
// [ONLY=id,area] node tools/dev/shot.mjs '?debug' /tmp/jt tools/dev/jump-obstacles-test.mjs --w 480 --h 270
export default async ({ eval: ev, step }) => {
  await step(0.2);
  await ev(async () => {
    const G = DBG.G;
    Object.assign(G, { noRender: true, noEnc: true, autoDialog: true }); DBG.clock.skip = true;
    DBG.stage('after', { area: 'k_route5', party: [['pikachu', 40]] });
    await DBG.adv(1);
    const { input } = await import('/src/core.js');
    const { JUMPS } = await import('/src/campaign/jumps/layout.js');
    const { inBand } = await import('/src/campaign/jumps/shape.js');
    const { NPCS } = await import('/src/story.js');
    const sight = await import('/src/sight.js');
    const { guidePath } = await import('/src/nav.js');
    const P = G.player, st = G.jumps.stats;
    const T = (window.JT = { JUMPS, fails: [], n: 0 });
    T.ok = (c, what) => { T.n++; if (!c) T.fails.push(what); return !!c; };
    T.calm = async () => { for (let i = 0; i < 200 && G.busy; i++) { DBG.topUI()?.advance?.(); await DBG.adv(0.1); } };
    await T.calm();
    T.enter = async (area) => {
      await DBG.load(area);
      const D = G.campaign.AREAS[area];
      for (const b of D.blocks) G.S.flags[b.key] = 1;
      for (const n of NPCS) if (n.area === area && n.trainer) G.S.flags['t_' + n.id] = 1;
      if (G.area.id !== area) { DBG.place(area, D.start.x, D.start.z, 0); await DBG.adv(0.3); await T.calm(); }
      G.area.syncBlocks();
    };
    /** Stands `back` metres before the lip on bank sg, facing across (turned by `turn`). */
    T.stand = async (S, sg, back = 3, u = 0, turn = 0) => {
      input.keys.clear(); G.steer = null;
      const p = S.at(u, sg * (S.hd + back)), yaw = S.yaw + (sg > 0 ? Math.PI : 0) + turn;
      P.vx = P.vz = 0; P.yaw = yaw; DBG.tp(p.x, p.z, yaw + Math.PI); await DBG.adv(0.5);
      P.yaw = yaw;
    };
    T.side = (S, p = P) => (S.v(p.x, p.z) < 0 ? -1 : 1);
    T.safe = (p = P) => G.area.inside(p.x, p.z) && !G.area.blocked(p.x, p.z, 0.3) && !G.area.jumps.some((S) => inBand(S, p.x, p.z));
    T.hold = (on) => (on ? input.keys.add('KeyW') : input.keys.delete('KeyW'));
    T.until = async (fn, max = 6) => { for (let t = 0; t < max; t += 0.05) { if (fn()) return true; await DBG.adv(0.05); } return fn(); };
    T.cross = async (S, to) => {
      T.hold(true); DBG.press('Space');
      const ok = await T.until(() => !G.jumps.state && T.side(S) === to);
      T.hold(false); await DBG.adv(0.4); return ok;
    };

    T.one = async (area, id) => {
      T.fails = []; T.n = 0;
      await T.enter(area);
      const A = G.area, D = A.camp, S = A.jumps.find((q) => q.id === id), ok = (c, w) => T.ok(c, `${id}: ${w}`);
      const a = S.spot(-1, 0, 2.5), b = S.spot(1, 0, 2.5);

      // placement
      ok(T.safe(a) && T.safe(b), 'both banks are open ground');
      for (const p of Object.values(D.portals)) ok(!inBand(S, p.x, p.z, 8) && !inBand(S, p.spawn.x, p.spawn.z, 8), `clear of portal ${p.link}`);
      for (const d of NPCS) {
        if (d.area !== area) continue;
        ok(!inBand(S, d.x, d.z, 2.5 + (d.wander || 0)), `clear of ${d.id}`);
        if (!d.trainer) continue;
        const n = { ...d, d }, w = sight.initWatch(n, A), R = sight.sightRange(n, A);
        for (const y of w.turns) for (let f = 0; f <= R + 1; f += 0.5) for (const o of [-1.7, 0, 1.7]) {
          if (inBand(S, n.x + Math.sin(y) * f + Math.cos(y) * o, n.z + Math.cos(y) * f - Math.sin(y) * o, 1)) { ok(false, `clear of ${d.id}'s sight line`); f = 99; break; }
        }
      }
      // routes cross it
      const path = guidePath(A, a, b);
      ok(path.length && path.some((q) => inBand(S, q.x, q.z, 1.2)), 'the objective route crosses it');
      // nobody walks around it
      const seen = new Set(), q = [[a.x, a.z]], lim = 60; let around = false;
      while (q.length && !around) {
        const [x, z] = q.pop();
        if (Math.hypot(x - b.x, z - b.z) < 1) { around = true; break; }
        for (const [dx, dz] of [[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]]) {
          const nx = x + dx, nz = z + dz, k = Math.round((nx - a.x) * 2) + ',' + Math.round((nz - a.z) * 2);
          if (seen.has(k) || Math.hypot(nx - S.x, nz - S.z) > lim) continue;
          seen.add(k);
          if (A.inside(nx, nz) && !A.blocked(nx, nz, 0.35)) q.push([nx, nz]);
        }
      }
      if (S.main || S.sealed) ok(!around, 'no way around on foot');

      for (const sg of [-1, 1]) {
        const w = sg < 0 ? 'out' : 'back';
        await T.stand(S, sg, 2.5);
        T.hold(true); await DBG.adv(1.5); T.hold(false); await DBG.adv(0.2);
        ok(T.side(S) === sg && T.safe() && !G.jumps.state, `${w}: walking does not cross`);
        const c0 = st.crossed;
        ok(await T.cross(S, -sg) && st.crossed === c0 + 1 && T.safe(), `${w}: jumping at walking pace crosses`);
        ok(await T.until(() => DBG.fol && T.side(S, DBG.fol) === -sg && !inBand(S, DBG.fol.x, DBG.fol.z), 5), `${w}: the follower comes along`);

        await T.stand(S, sg, 2.5);
        DBG.goal = { ...(sg < 0 ? b : a), r: 1.2 };
        const c1 = st.crossed; await DBG.auto(8); DBG.goal = null; await T.until(() => !G.jumps.state, 3);
        ok(T.side(S) === -sg && st.crossed === c1 + 1, `${w}: the autopilot jumps it`);

        // a save on this bank loads where it was made
        await T.stand(S, sg, 2); G.save();
        const sv = JSON.parse(localStorage.getItem('pokemon-red-3d-save-v1'));
        DBG.place(area, sv.pos.x, sv.pos.z, 0); await DBG.adv(0.3); await T.calm();
        ok(Math.hypot(P.x - sv.pos.x, P.z - sv.pos.z) < 0.1 && T.safe(), `${w}: a save on this bank loads in place`);
        DBG.press('KeyU'); await DBG.adv(0.3);
        ok(T.safe() && DBG.findPath(A, P, D.start).length > 0, `${w}: unstick leaves a way out`);
      }
      // an old save made inside the band
      DBG.place(area, S.x, S.z, 0); await DBG.adv(0.3); await T.calm();
      ok(T.safe(), 'a save inside the crossing is moved to a bank');
      // unstick and interruption in mid-air
      await T.stand(S, -1, 2); T.hold(true); DBG.press('Space'); await DBG.adv(0.3); T.hold(false);
      ok(G.jumps.state === 'leap', 'mid-leap');
      DBG.press('KeyU'); await DBG.adv(0.3);
      ok(!G.jumps.state && T.safe(), 'unstick in mid-air lands safely');
      await T.stand(S, -1, 2); T.hold(true); DBG.press('Space'); await DBG.adv(0.3); T.hold(false);
      DBG.run(() => DBG.adv(0)); await DBG.adv(0.3); await T.calm();
      ok(!G.jumps.state && T.safe(), 'an interrupted leap ends on firm ground');
      return { n: T.n, fails: T.fails, around };
    };

    T.feel = async () => {
      T.fails = []; T.n = 0;
      await T.enter('k_route9');
      const S = G.area.jumps.find((q) => q.id === 'r9_chasm'), ok = T.ok, tune = G.jumps.TUNE;
      // generous window: from the far end of the zone and at an angle
      await T.stand(S, -1, tune.reach - 0.2); ok(await T.cross(S, 1), 'early takeoff crosses');
      await T.stand(S, -1, 1.5, 0, 0.9); ok(await T.cross(S, 1), 'angled takeoff crosses');
      await T.stand(S, -1, 1.2); DBG.press('Space'); ok(await T.until(() => !G.jumps.state && T.side(S) === 1, 3), 'standing takeoff crosses');
      // input buffering
      await T.stand(S, -1, tune.reach + 1.6); let n0 = st.buffered;
      T.hold(true); await DBG.adv(0.05); DBG.press('Space');
      ok(await T.until(() => !G.jumps.state && T.side(S) === 1, 3) && st.buffered > n0, 'an early press is buffered'); T.hold(false);
      // coyote time after stepping out of the zone
      await T.stand(S, -1, tune.reach - 0.1); T.hold(true); await DBG.adv(0.05); T.hold(false);
      const out = S.at(0, -(S.hd + tune.reach + 0.6)); P.x = out.x; P.z = out.z; P.vx = P.vz = 0; await DBG.adv(0.1);
      n0 = st.saves; DBG.press('Space');
      ok(await T.until(() => !G.jumps.state && T.side(S) === 1, 3) && st.saves > n0, 'coyote time after leaving the zone');
      // a jump at the pit beside the lane: saved within coyote time, otherwise a harmless miss
      const flank = S.w + 3;
      await T.stand(S, -1, 0.8, flank); T.hold(true); DBG.press('Space'); await DBG.adv(0.1);
      ok(G.jumps.state === 'teeter', 'a stray jump teeters');
      n0 = st.saves; DBG.press('Space');
      ok(await T.until(() => !G.jumps.state && T.side(S) === 1, 3) && st.saves > n0, 'a jump during the teeter saves it'); T.hold(false);
      await T.stand(S, -1, 0.8, flank); n0 = st.misses; T.hold(true); DBG.press('Space'); await DBG.adv(0.1); T.hold(false);
      await T.until(() => !G.jumps.state, 3);
      ok(st.misses === n0 + 1 && T.side(S) === -1 && T.safe(), 'a miss resets to the near edge');
      // ordinary jumps elsewhere still work
      await T.stand(S, -1, 12); DBG.press('Space'); await DBG.adv(0.3);
      ok(DBG.play.jump.airborne && !G.jumps.state, 'ordinary jump away from crossings'); await DBG.adv(1);

      // stepping stones: one press per hop, buffered
      await T.enter('k_route5');
      const W = G.area.jumps.find((q) => q.id === 'r6_stones');
      await T.stand(W, -1, 1.2); DBG.press('Space'); await DBG.adv(0.3); n0 = st.buffered; DBG.press('Space');
      await T.until(() => st.buffered > n0 && G.jumps.state === 'perch' && W.v(P.x, P.z) > 0, 3);
      ok(st.buffered > n0 && G.jumps.state === 'perch', 'a press in mid-hop queues the next');
      await DBG.adv(0.6); ok(G.jumps.state === 'perch', 'the player can wait on a stone');
      G.save(); const sv = JSON.parse(localStorage.getItem('pokemon-red-3d-save-v1'));
      n0 = st.misses; input.keys.add('KeyD'); DBG.press('Space'); await DBG.adv(0.1); input.keys.delete('KeyD');
      await T.until(() => !G.jumps.state, 3);
      ok(st.misses === n0 + 1 && T.side(W) === -1 && T.safe(), 'hopping off the stones sideways resets to the near bank');
      DBG.place('k_route5', sv.pos.x, sv.pos.z, 0); await DBG.adv(0.3);
      ok(T.safe(), 'a save made on a stone loads on a bank');
      // the same through the title screen's loader, then a save on the far bank
      const load = async (s) => { let done = false; DBG.start(s).then(() => (done = true)); for (let i = 0; i < 600 && !done; i++) { await DBG.adv(0.05); await new Promise((r) => setTimeout(r, 5)); } await DBG.adv(0.3); await T.calm(); return done; };
      const far = JSON.parse(JSON.stringify(sv)); far.pos = W.spot(1, 0, 2);
      ok(await load(sv) && T.safe(), 'continuing a save made inside a crossing lands on a bank');
      const at = { ...far.pos };
      ok(await load(far) && Math.hypot(P.x - at.x, P.z - at.z) < 0.1 && T.safe(), 'continuing a save beyond a crossing keeps its place');
      return { n: T.n, fails: T.fails };
    };
    return 0;
  });
  const only = process.env.ONLY?.split(',');
  const list = await ev(() => Object.values(JT.JUMPS).flat().map((j) => [j.area, j.id, !!j.main]));
  let bad = 0, total = 0;
  const report = (name, r) => { total += r.n; bad += r.fails.length; console.log(`${r.fails.length ? 'FAIL' : 'ok  '} ${name} (${r.n})${r.around ? ' [has another way round]' : ''}`); for (const f of r.fails) console.log('   ' + f); };
  if (!only) report('layout', { n: 2, fails: [list.length < 8 || list.length > 12 ? `${list.length} crossings` : '', list.filter((l) => l[2]).length < 1 ? 'none on the main path' : ''].filter(Boolean) });
  for (const [area, id] of list) if (!only || only.includes(id) || only.includes(area)) report(id, await ev(([a, i]) => JT.one(a, i), [area, id]));
  if (!only || only.includes('feel')) report('feel', await ev(() => JT.feel()));
  const err = await ev(() => DBG.G.errors || []);
  for (const e of err) console.log('ERROR', e);
  console.log(bad || err.length ? `FAIL ${bad} of ${total}` : `PASS ${total} checks`);
  if (bad || err.length) throw new Error('jump obstacle checks failed');
};
