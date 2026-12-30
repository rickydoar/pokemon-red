// Checks trainer line of sight in the running game.
// node tools/dev/shot.mjs '?debug' /tmp/sight tools/dev/sight-check.mjs --w 480 --h 270
import { enter } from './game.mjs';

export default async (api) => {
  const off = { rival22: 0, rival3: 0, fossil: 0, t_nbr: 0, t_c2: 0, t_c3: 0, t_c4: 0, t_nb0: 0, t_nb1: 0, t_nb2: 0, t_nb3: 0, t_nb4: 0 };
  await enter(api, { area: 'world', x: 0, z: 10, flags: off });
  const res = await api.eval(async () => {
    const G = DBG.G, P = G.player, out = [];
    Object.assign(G, { autoDialog: true, autoChoice: 0, noRender: true }); DBG.clock.skip = true;
    const S = await import('/src/sight.js'), { NPCS, trigger } = await import('/src/story.js'), W = await import('/src/world.js');
    const { CAVE_PATH } = await import('/src/hd/cave/path.js');
    const ok = (c, m) => out.push((c ? 'ok   ' : 'FAIL ') + m);
    let fought = null;
    G.fight = async ({ trainer }) => { fought = trainer.name; return false; };
    const settle = async () => { for (let i = 0; i < 400 && G.busy; i++) { DBG.topUI()?.advance?.(); await DBG.adv(0.05); } };
    const put = (x, z) => { P.x = x; P.z = z; P.vx = P.vz = 0; };
    const at = (n, yaw, f, o = 0) => ({ x: n.x + Math.sin(yaw) * f + Math.cos(yaw) * o, z: n.z + Math.cos(yaw) * f - Math.sin(yaw) * o });
    const free = (q) => G.area.inside(q.x, q.z) && !G.area.blocked(q.x, q.z, 0.45);
    const hold = (n, i = 0) => { const w = n.watch; Object.assign(n, n.home); w.i = i; w.k = 1; w.t = 1e9; n.yaw = n.obj.rotation.y = w.turns[i]; };
    const only = (n) => { for (const m of G.npcs) m.sight = m === n ? m.d.sight : 0; };
    // Stand at q for a moment; true when a fight starts.
    const probe = async (q) => { fought = null; put(q.x, q.z); await DBG.adv(0.1); await settle(); return !!fought; };
    const walk = async (pts) => {
      fought = null; put(pts[0].x, pts[0].z);
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1], k = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.3);
        for (let j = 0; j <= k; j++) { put(a.x + (b.x - a.x) * j / k, a.z + (b.z - a.z) * j / k); await DBG.adv(0.05); if (G.busy || fought) { await settle(); return fought; } }
      }
      return null;
    };
    const go = async (id, x, z) => { DBG.place(id, x, z, 0); for (const m of G.npcs) m.sight = 0; await DBG.adv(1); };
    const get = (id) => G.npcs.find((n) => n.id === id);

    let turning = 0, optional = 0;
    const campaign = new Set(['f1', 'f2', 'f3', 'g1', 'r31', 'r32', 'r33', 'c1', 'g2', 'r251']);
    const flags = { ...G.S.flags };
    for (const k of ['fossil', 't_nbr', 't_c2', 't_c3', 't_c4', 't_nb0', 't_nb1', 't_nb2', 't_nb3', 't_nb4']) G.S.flags[k] = 1;
    for (const [area, x, z] of [['world', 0, 10], ['cave', 0, 40], ['p_gym', 0, 11], ['c_gym', 0, 11]]) {
      await go(area, x, z);
      for (const n of G.npcs.filter((m) => campaign.has(m.id))) {
        optional++; only(n); hold(n);
        const y = n.yaw, R = S.sightRange(n), bad = [];
        const quiet = [[-1.5, 0], [-3, 0], [-2, 1.5], [-2, -1.5], [0, 1.2], [0, -1.2], [0, 3], [0, -3], [0.4, 2], [0.4, -2], [R + 1, 0]];
        for (const [f, o] of quiet) { const q = at(n, y, f, o); if (free(q) && !trigger(area, q) && await probe(q)) bad.push(`spotted at ${f},${o}`); }
        if (Math.abs(n.yaw - y) > 1e-6 || Math.abs(Math.sin(n.obj.rotation.y - y)) > 0.01) bad.push('turned toward player');
        if (await probe(at(n, y, R - 1)) === false) bad.push('not spotted in front');
        // talking from behind
        hold(n);
        const back = [[-1.5, 0], [0, 1.5], [0, -1.5]].map(([f, o]) => at(n, y, f, o)).find(free);
        put(back.x, back.z); P.yaw = Math.atan2(n.x - P.x, n.z - P.z); await DBG.adv(0.1); fought = null;
        if (G.target !== n) bad.push('no prompt'); DBG.press('KeyE'); await DBG.adv(0.1); await settle();
        if (fought !== n.name) bad.push('talk did not start a fight');
        n.sight = 0; await DBG.adv(1.5); n.sight = n.d.sight;
        if (Math.abs(Math.atan2(Math.sin(n.yaw - y), Math.cos(n.yaw - y))) > 0.01) bad.push('did not resume watch');
        // disabled
        n.sight = 0; if (await probe(at(n, y, 3))) bad.push('sight 0 still spots'); n.sight = n.d.sight;
        // the path players take
        const pts = area === 'world' ? W.zoneAt(n.x, n.z).pts.map(([a, b]) => ({ x: a, z: b }))
          : DBG.findPath(G.area, area === 'cave' ? { x: 0, z: 40 } : G.area.spawn, area === 'cave' ? { x: -4.9, z: -38 } : { x: 0, z: -9.5 });
        const near = []; scan: for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], k = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z)); for (let j = 0; j < k; j++) { const q = { x: a.x + (b.x - a.x) * j / k, z: a.z + (b.z - a.z) * j / k }; if (Math.hypot(q.x - n.x, q.z - n.z) < 10) near.push(q); else if (near.length) break scan; } }
        hold(n); if (await walk(near) !== n.name) bad.push('path misses the lane');
        if (area === 'world') {
          // the shortcut the objective arrow follows
          const B = W.BUILDING, [from, to] = n.id[0] === 'f' ? [B.lab.door, B.p_gym.door] : n.id === 'r251' ? [{ x: 293, z: -302 }, B.cottage.door] : [B.p_gym.door, W.CAVES.west.door];
          let route = DBG.findPath(G.area, from, to); const seg = [];
          // replan from nearby, as the arrow does while the player walks
          const lead = route.find((q) => Math.hypot(q.x - n.x, q.z - n.z) < 22); if (lead) route = DBG.findPath(G.area, lead, to);
          for (let i = 0; i < route.length - 1; i++) { const a = route[i], b = route[i + 1], k = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z)); for (let j = 0; j < k; j++) { const q = { x: a.x + (b.x - a.x) * j / k, z: a.z + (b.z - a.z) * j / k }; if (Math.hypot(q.x - n.x, q.z - n.z) < 10) seg.push(q); } }
          let hit = false;
          for (let i = 0; i < n.watch.turns.length && !hit; i++) { hold(n, i); hit = seg.length > 1 && await walk(seg) === n.name; }
          if (!hit) bad.push('objective route misses every lane');
        }
        if (n.watch.turns.length > 1) {
          turning++; hold(n); n.watch.t = 0.5; put(x, z); if (area === 'world') { const q = at(n, y, 12); put(q.x, q.z); }
          n.sight = 1e-3; await DBG.adv(2);
          const want = n.watch.turns[1];
          if (Math.abs(Math.sin(n.obj.rotation.y - want)) > 0.02 || Math.cos(n.obj.rotation.y - want) < 0) bad.push('model did not turn');
          if (n.h.speed) bad.push('still stepping');
        }
        ok(!bad.length, `${n.id} range ${R} headings ${n.watch.turns.length} ${bad.join('; ')}`);
      }
    }
    ok(optional === campaign.size && turning >= optional / 2, `${turning} of ${optional} optional trainers turn`);

    // obstacles
    await go('p_gym', 0, 11);
    { const n = get('g1'); only(n); hold(n);
      const q = at(n, n.yaw, 4); G.area.rect((n.x + q.x) / 2, (n.z + q.z) / 2, 0.05, 1.5);
      ok(!(await probe(q)), 'a thin wall hides the player'); }

    // unknown trainers
    await go('world', 0, 10);
    { const base = NPCS.find((d) => d.id === 'r32');
      const mk = (id, o) => { const d = { ...base, id, x: 60, z: -198.5, yaw: 1.3, ...o }; NPCS.push(d); return d; };
      mk('zz1', {}); mk('zz2', { x: 70, z: -199, turn: [0.5, 2] }); mk('zz3', { x: 90, z: -194, turn: true, sight: 11 }); mk('zz4', { x: 100, z: -192, sight: 4, turn: false });
      G.refreshNpcs();
      const a = get('zz1'), b = get('zz2'), c = get('zz3'), e = get('zz4');
      ok(a.yaw === 1.3 && S.sightRange(a) <= 7, 'unknown trainer keeps its heading');
      const some = Array.from({ length: 20 }, (_, i) => S.initWatch({ ...base, id: 'new' + i, x: 60, z: -198.5, yaw: 1.3 }, G.area).turns.length > 1).filter(Boolean).length;
      ok(some >= 4 && some <= 16, `${some} of 20 unknown trainers turn by default`);
      ok(e.watch.turns.length === 1, 'turn: false holds still');
      ok(b.yaw === 0.5 && b.watch.turns.length === 2, 'turn: [yaw, ...] is honoured');
      ok(c.watch.turns.length > 1 && S.sightRange(c) <= 7, 'turn: true picks headings');
      ok(S.sightRange(e) === 4, 'shorter sight is honoured');
      only(a); hold(a); ok(!(await probe(at(a, 1.3, -2))) && await probe(at(a, 1.3, 4)), 'unknown trainer spots only ahead');
      // facing straight into a building
      const bd = W.BUILDING.p_center; mk('zz5', { x: bd.x + bd.fx * (bd.d / 2 + 1), z: bd.z + bd.fz * (bd.d / 2 + 1), yaw: bd.ry + Math.PI }); G.refreshNpcs();
      const f = get('zz5'); ok(S.reach(G.area, f, f.yaw, 5) >= 3, 'unknown trainer facing a wall looks elsewhere'); }

    // story fights
    G.S.flags = flags; await go('world', 0, 10);
    const dens = (path) => { const o = []; for (let i = 0; i < path.length - 1; i++) { const a = path[i], b = path[i + 1], k = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.3)); for (let j = 0; j < k; j++) o.push({ x: a.x + (b.x - a.x) * j / k, z: a.z + (b.z - a.z) * j / k }); } return o; };
    // nothing reaches past the short range, and only the small fallback works off the lane
    const bounded = (n) => {
      const R = S.sightRange(n), bad = [];
      if (R > 7 || n.watch.guard > 4) bad.push(`range ${R} guard ${n.watch.guard}`);
      for (let i = 0; i < 24; i++) for (const f of [n.watch.guard + 0.5, 5, R + 0.5, R + 3, 12]) {
        const q = at(n, n.yaw + i * Math.PI / 12, f);
        if (S.inLane(n, q, R) || n.watch.past?.(q)) continue;
        if (S.sees(n, q)) { bad.push(`spotted at ${f} m, angle ${i * 15}`); return bad; }
      }
      return bad;
    };
    { const n = get('rival22'); only(n); hold(n); const bad = bounded(n), y = n.yaw;
      if (n.watch.guard) bad.push('has a fallback');
      for (const [f, o] of [[-2, 0], [-4, 0], [0, 2], [0, -2], [0, 4], [0, -4]]) { const q = at(n, y, f, o); if (free(q) && await probe(q)) bad.push(`spotted at ${f},${o}`); }
      const road = dens(W.ZONE.route22.pts.map(([x, z]) => ({ x, z }))).filter((q) => Math.hypot(q.x - n.x, q.z - n.z) < 10);
      if (!(await walk(road))) bad.push('road misses the lane');
      ok(!bad.length, `rival22 watches across the road ${bad.join('; ')}`); }

    // the lane catches a player arriving the usual way, before any backstop
    const story = (id, from, to, via = '') => {
      const n = get(id); only(n); hold(n); const bad = bounded(n); let seen = null;
      for (const q of dens(DBG.findPath(G.area, from, to))) { if (trigger(G.area.id, q)) break; if (S.spotter(G.area, q) === n) { seen = q; break; } }
      if (!seen) bad.push('not spotted on approach');
      else if (!S.inLane(n, seen, S.sightRange(n))) bad.push('spotted outside the lane');
      ok(!bad.length, `${id} spots the player on approach${via} ${bad.join('; ')}`);
    };
    const r3 = { x: 292, z: -234 };
    story('rival3', W.CAVES.east.door, r3);
    story('rival3', W.BUILDING.c_center.door, r3, ' from the Pokémon Center');
    { const n = get('rival3'); only(n); hold(n);
      // no way onto the bridge without meeting this rival
      const st = 0.5, seen = new Set(), todo = [[584, -430]]; let out = false;
      while (todo.length && !out) {
        const [i, j] = todo.pop(), q = { x: i * st, z: j * st };
        if (q.z < -248) out = true;
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const c = [i + a, j + b], k = c + '', m = { x: c[0] * st, z: c[1] * st };
          if (seen.has(k) || m.x < 250 || m.x > 335 || m.z > -170) continue; seen.add(k);
          if (free(m) && !S.sees(n, m)) todo.push(c);
        }
      }
      ok(!out && await probe({ x: 292, z: -240 }), 'rival3 stops a player who slips past');
      n.sight = 0; ok(!(await probe({ x: 292, z: -240 })), 'sight 0 disables rival3'); }
    G.S.flags.rival3 = 1; G.refreshNpcs();
    for (let i = 0; i < 5; i++) { story('nb' + i, { x: 292, z: -240 }, { x: 292, z: -300 }); G.S.flags['t_nb' + i] = 1; }
    story('nbr', { x: 292, z: -280 }, W.BUILDING.cottage.door);
    story('nbr', { x: 292, z: -280 }, { x: 293, z: -302 }, ' along the objective');
    await go('cave', 0, 40);
    for (const id of ['c2', 'c3', 'c4']) { story(id, { x: CAVE_PATH[0][0], z: 40 }, { x: -4.9, z: -38 }); G.S.flags['t_' + id] = 1; }
    { const { showcaseNpcs } = await import('/src/hd/showcase.js'); DBG.place('world', 0, 10, 0);
      const n = { ...showcaseNpcs[0], d: showcaseNpcs[0] }; S.initWatch(n);
      const bad = bounded(n); if (!S.sees(n, at(n, n.yaw, 6))) bad.push('not spotted in front');
      ok(!bad.length, `showcase rival uses the short range ${bad.join('; ')}`); }
    delete G.S.flags.t_c2; await go('cave', 0, 40); fought = null; put(6, -9); await DBG.adv(0.1); await settle();
    ok(fought === 'Rocket Grunt', 'backstop trigger still engages');
    ok(!G.errors, 'no errors ' + (G.errors || ''));
    return out;
  });
  console.log(res.join('\n'));
  if (res.some((l) => l.startsWith('FAIL'))) throw new Error('sight check failed');
};
