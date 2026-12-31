// Plays through the side content in the running game: walks every trail, collects every find,
// talks to everyone and checks that each secret can be discovered.
// node tools/dev/shot.mjs '?debug' /tmp/out tools/dev/explore-test.mjs --w 480 --h 270
import { enter } from './game.mjs';

export default async (api) => {
  await enter(api, { x: 0, z: 150, party: [['blastoise', 60]] });
  await api.eval(async () => {
    const G = DBG.G, P = G.player;
    const T = await import('/src/explore/trails.js'), PR = await import('/src/hd/explore/progress.js'), CV = await import('/src/hd/cave/path.js');
    Object.assign(G, { autoDialog: true, autoBattle: true, autoChoice: 0, noRender: true }); DBG.clock.skip = true;
    G.fight = async () => true; // battles have their own coverage
    const fails = [], quietNpcs = () => G.npcs.forEach((n) => (n.sight = 0));
    const settle = async (what) => {
      for (let i = 0; i < 600 && G.busy; i++) { const t = DBG.topUI(); if (t) { t.advance?.(); DBG.press('Enter'); } await DBG.adv(0.05); }
      if (G.busy) { fails.push(`${what}: script never finished`); while (DBG.topUI()) DBG.popUI(DBG.topUI()); G.busy = false; }
      if (G.errors?.length) { fails.push(`${what}: ${G.errors.join(' ')}`); G.errors = null; }
      quietNpcs();
    };
    const open = (x, z) => G.area.inside(x, z) && !G.area.blocked(x, z, 0.45) && !G.npcs.some((n) => n.solid && Math.hypot(n.x - x, n.z - z) < n.solid + 0.4);
    const go = async (area, x, z) => {
      if (G.area.id !== area) { DBG.place(area, x, z, 0); await DBG.adv(0.2); await new Promise((r) => setTimeout(r, 1500)); await DBG.adv(0.2); }
      DBG.tp(x, z); quietNpcs(); await DBG.adv(0.1); await settle(`at ${x},${z}`);
    };
    const walk = async (id, pts) => {
      await go(G.area.id, pts[0][0], pts[0][1]);
      for (const [x, z] of pts.slice(1)) {
        let t = 0, last = 1e9, stall = 0;
        while (Math.hypot(x - P.x, z - P.z) > 1.2 && t < 8) {
          const d = Math.hypot(x - P.x, z - P.z);
          if (G.npcs.some((n) => n.solid && Math.hypot(n.x - x, n.z - z) < 2.2) && d < 3) break;
          G.steer = { x: (x - P.x) / d, z: (z - P.z) / d }; await DBG.adv(0.05); t += 0.05;
          if (G.busy) { G.steer = null; await settle(id); }
          stall = d > last - 0.02 ? stall + 1 : 0; last = d; if (stall > 20) break;
        }
        G.steer = null;
        if (Math.hypot(x - P.x, z - P.z) > 3.2) { fails.push(`${id}: stuck walking to ${x.toFixed(1)},${z.toFixed(1)} from ${P.x.toFixed(1)},${P.z.toFixed(1)}`); DBG.tp(x, z); }
      }
    };
    // Stand somewhere the interaction prompt picks this NPC.
    const reach = async (n) => {
      for (const r of [1.3, 1.7, 2.1, (n.r || 2.5) - 0.2]) for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2, x = n.x + Math.sin(a) * r, z = n.z + Math.cos(a) * r;
        if (!open(x, z)) continue;
        Object.assign(P, { x, z, yaw: a + Math.PI, vx: 0, vz: 0 }); await DBG.adv(0.05);
        if (G.target === n) return true;
      }
      return false;
    };
    window.XT = { T, PR, CV, fails, go, walk, reach, settle, quietNpcs };
  });

  await api.eval(async () => {
    const { T, CV, go, walk, PR, fails } = XT;
    await go('world', 0, 150);
    for (const t of T.TRAILS) { const S = T.alongTrail(t, 3).map((p) => [p.x, p.z]); S.push(t.pts[t.pts.length - 1]); await walk(t.id, S); }
    await go('cave', 0, 40);
    for (const t of CV.CAVE_TUNNELS) await walk(t.id, CV.alongTunnel(t, 3).map((p) => [p.x, p.z]));
    const first = (o) => o.area === 'world' || o.area === 'cave';
    for (const p of PR.SPOT_PLACES) if (first(p) && !PR.seen(p)) fails.push(`${p.id}: never discovered`);
  });

  const res = await api.eval(async () => {
    const { T, PR, go, reach, settle, fails } = XT, G = DBG.G;
    const find = (id) => G.npcs.find((n) => n.id === 'x_' + id);
    for (const area of ['world', 'cave']) {
      const things = [...T.FINDS, ...T.FOLK].filter((o) => o.area === area);
      await go(area, ...things[0].at);
      const talked = new Set();
      for (let round = 0; round < 6; round++) for (const o of things) {
        if (o.item && DBG.flag('x_' + o.id)) continue;
        if (round && !o.script && !o.then && talked.has(o.id)) continue;
        const n = find(o.id); if (!n) continue;
        if (!talked.has(o.id)) {
          DBG.tp(n.x, n.z); await DBG.adv(0.05);
          if (!(await reach(n))) fails.push(`${o.id}: cannot be targeted`);
          talked.add(o.id);
        } else { DBG.tp(n.x, n.z + 1); }
        G.autoChoice = round % 2; DBG.talk(n.id); await settle(o.id);
        if (G.area.id !== area) await go(area, ...o.at);
      }
      for (const o of things) if (!talked.has(o.id) && !o.until) fails.push(`${o.id}: never appeared`);
    }
    const first = (o) => o.area === 'world' || o.area === 'cave';
    return { fails, tally: ((c) => ({ secrets: c(PR.SECRETS.filter(first), PR.seen), finds: c(PR.HIDDEN_FINDS.filter(first), PR.taken) }))((l, f) => [l.filter(f).length, l.length]), quests: Object.keys(G.S.flags).filter((k) => k.startsWith('xq_')) };
  });
  const { secrets, finds } = res.tally;
  console.log(`secrets ${secrets.join('/')}, hidden finds ${finds.join('/')}, ${res.quests.length} quest flags`);
  if (process.env.VERBOSE) console.log(res.quests.join(' '));
  for (const f of res.fails) console.log('FAIL:', f);
  if (res.fails.length || finds[0] < finds[1]) throw new Error('exploration test failed');
  console.log('all passed');
};
