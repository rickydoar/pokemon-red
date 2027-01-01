// Walks every added dungeon floor in both directions with the autopilot, following the objective waypoint.
// D=silph,tower (default all) [ALL=1 also walks the older floors] [STEP=...]
//   node tools/dev/shot.mjs '?debug' /tmp/dw tools/dev/dungeons-walk.mjs --w 480 --h 270
const STEP = { rocktunnel: 'ghost', powerplant: 'silph', tower: 'flute', hideout: 'scope', silph: 'silph', mansion: 'secretkey', seafoam: 'secretkey', victoryroad: 'lorelei', ceruleancave: 'after' };
const ITEMS = { hideout: ['liftkey'], silph: ['cardkey'] };

export default async ({ eval: ev, step }) => {
  await step(0.2);
  const keys = await ev(async () => {
    Object.assign(DBG.G, { autoDialog: true, autoBattle: true, autoChoice: 0, noRender: true, noEnc: true }); DBG.clock.skip = true;
    return Object.keys((await import('/src/campaign/dungeons/floors.js')).DUNGEONS);
  });
  let bad = 0;
  for (const key of (process.env.D || keys.join(',')).split(',')) {
    const out = await ev(async ([key, st, items, all]) => {
      const G = DBG.G, res = [];
      const { DUNGEONS, FLOORS } = await import('/src/campaign/dungeons/floors.js');
      const { GOALS } = await import('/src/campaign/chapters/index.js');
      const A = G.campaign.AREAS, D = DUNGEONS[key];
      const settle = async () => {
        for (let k = 0; k < 4000 && G.busy; k++) { const t = DBG.topUI(); if (t) { t.advance?.(); DBG.press('Enter'); } await DBG.adv(0.05); if (k % 50 === 0) await new Promise((q) => setTimeout(q, 5)); }
      };
      { let up = false; DBG.stage(st, { area: D.ids[0], party: [['charizard', 90], ['blastoise', 90], ['venusaur', 90]] }).then(() => (up = true)); for (let i = 0; i < 2000 && !up; i++) { await DBG.adv(0.1); await new Promise((q) => setTimeout(q, 10)); } }
      for (const i of items) DBG.give(i);
      await DBG.adv(0.5); await settle();
      const gk = st === 'after' ? 'after' : st, keep = GOALS[gk];
      const cross = async (f, from, to) => {
        const a = A[f.id].portals[from], b = A[f.id].portals[to], T = A[b.to];
        GOALS[gk] = () => ({ t: 'test', area: b.to, x: T ? T.start.x : 253, z: T ? T.start.z : -225 });
        await DBG.load(f.id); await DBG.load(b.to);
        DBG.warp(f.id, a.spawn.x, a.spawn.z, a.yaw); await settle(); await DBG.adv(0.3); await settle();
        let t = 0, stuck = 0;
        while (G.area.id === f.id && t < 150 && stuck < 4) {
          DBG.heal();
          const r = await DBG.auto(5); t += r === 'moved' ? 5 : 1; stuck = r === 'stuck' ? stuck + 1 : 0;
          await settle();
        }
        const ok = G.area.id === b.to;
        res.push(`${ok ? 'ok  ' : 'FAIL'} ${f.id} -> ${b.to}${ok ? '' : ` (in ${G.area.id} at ${G.player.x.toFixed(1)},${G.player.z.toFixed(1)})`}`);
      };
      for (const f of D.floors) {
        if ((!f.isNew && !all) || !f.next) continue;
        await cross(f, f.back, f.next);
        await cross(f, f.next, f.back);
      }
      GOALS[gk] = keep;
      if (G.errors?.length) res.push('FAIL errors ' + JSON.stringify(G.errors).slice(0, 500));
      return res;
    }, [key, process.env.STEP || STEP[key], ITEMS[key] || [], !!process.env.ALL]);
    console.log(out.join('\n') || `${key}: nothing to cross`);
    bad += out.filter((l) => l.startsWith('FAIL')).length;
  }
  console.log(bad ? `FAIL ${bad}` : 'PASS');
  if (bad) process.exitCode = 1;
};
