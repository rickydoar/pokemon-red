// Photographs each badge guard on duty, and with OPEN=1 standing aside.
// ONLY=route12,sea_e TALK=1 node tools/dev/shot.mjs '?debug' /tmp/bgs tools/dev/badge-guards-shots.mjs
const CASES = { route3: 'brock', nugget: 'misty', south: 'misty', east: 'surge', route7: 'surge', dig_w: 'surge', dig_in: 'surge', route12: 'erika', route16: 'erika', saffron_n: 'koga', saffron_w: 'koga', saffron_e: 'koga', sea_e: 'sabrina', sea_n: 'sabrina', league: 'giovanni' };
const OPEN = { route3: 'cut', nugget: 'cut', south: 'cut', east: 'lavender', route7: 'lavender', dig_w: 'lavender', dig_in: 'lavender', route12: 'scope', route16: 'scope', saffron_n: 'silph', saffron_w: 'silph', saffron_e: 'silph', sea_e: 'secretkey', sea_n: 'secretkey', league: 'lorelei' };

export default async ({ eval: ev, step, shot }) => {
  await step(0.2);
  const open = !!process.env.OPEN, only = process.env.ONLY?.split(',');
  for (const id of only || Object.keys(CASES)) {
    await ev(async ([id, st, open]) => {
      const G = DBG.G; G.noEnc = true; G.autoDialog = true;
      const { POSTS } = await import('/src/campaign/guards/posts.js'), { debugStage } = await import('/src/campaign/debug.js');
      const g = POSTS.find((q) => q.id === id), early = st === 'brock' || st === 'misty';
      const S = debugStage(early ? 'cut' : st, { area: 'world', x: 0, z: 150, party: [['pikachu', 30]], flags: { verm_arrived: 1 } });
      if (early) {
        const keep = ['mom', 'oakmet', 'rival1', 'parcel', 'dex', 'rival22', 'v_v_center', 'v_p_center', ...(st === 'misty' ? ['brock', 'fossil', 't_c2', 't_c3', 't_c4', 'rival3', 'v_m_center', 'v_c_center'] : [])];
        S.flags = Object.fromEntries(keep.map((k) => [k, 1])); S.badges = st === 'brock' ? [] : ['boulder']; S.respawn = 'p_center'; delete S.bag.ticket;
      }
      if (open) S.flags[g.key] = 1;
      while (DBG.topUI()) DBG.popUI(DBG.topUI());
      await DBG.load(g.area);
      const q = g.at(1.2, 8); S.area = g.area; S.pos = q; S.yaw = g.yaw;
      let ready = false; DBG.start(S).then(() => (ready = true));
      while (!ready) { await DBG.adv(0.05); await new Promise((r) => setTimeout(r, 10)); }
      for (let i = 0; i < 400 && G.busy; i++) await DBG.adv(0.05);
      G.npcs.forEach((n) => (n.sight = 0)); G.autoDialog = false;
      const A = G.area;
      for (const [u, v] of [[2.2, 7.5], [-2.2, 7.5], [0, 7], [0, 6], [-3, 6], [3, 6]]) { const p = g.at(u, v); if (A.inside(p.x, p.z) && !A.blocked(p.x, p.z, 0.5)) { G.player.yaw = g.yaw + Math.PI; DBG.tp(p.x, p.z, g.yaw + 0.25); break; } }
      await DBG.adv(1.5); await new Promise((r) => setTimeout(r, 1500)); await DBG.adv(0.5);
      document.getElementById('banner')?.replaceChildren();
      window.BG = g;
    }, [id, open ? OPEN[id] : CASES[id], open]);
    await shot(`${id}-${open ? 'open' : 'shut'}`);
    if (process.env.TALK) {
      await ev(async () => { DBG.talk(window.BG.def.id); await DBG.adv(0.2); DBG.topUI()?.advance?.(); await DBG.adv(0.3); if (!DBG.topUI()) await DBG.adv(0.5); await DBG.adv(4); });
      await shot(`${id}-talk`);
      await ev(async () => { DBG.G.autoDialog = true; for (let i = 0; i < 400 && DBG.G.busy; i++) { DBG.topUI()?.advance?.(); DBG.press('Enter'); await DBG.adv(0.05); } });
    }
  }
};
