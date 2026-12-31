// Builds campaign areas and checks that portals, people and finds can be reached.
// CH=vermilion (or AREA=id,id) node tools/dev/shot.mjs '?debug' /tmp/cr tools/dev/campaign-reach.mjs --w 480 --h 270
export default async ({ eval: ev, step }) => {
  await step(0.2);
  const out = await ev(async ([ch, only]) => {
    const G = DBG.G; Object.assign(G, { noRender: true, noEnc: true, autoDialog: true });
    DBG.stage('after'); await DBG.adv(0.5);
    const { NPCS } = await import('/src/story.js'), { nearestOpen } = await import('/src/nav.js');
    const res = [];
    for (const D of Object.values(G.campaign.AREAS)) {
      if (D.standard || (ch && D.chapter !== ch) || (only && !only.split(',').includes(D.id))) continue;
      for (const b of D.blocks) G.S.flags[b.key] = 1;
      await DBG.load?.(D.id);
      const t0 = performance.now(); DBG.place(D.id, D.start.x, D.start.z, 0); const A = G.area, ms = Math.round(performance.now() - t0);
      const bad = [];
      const chk = (what, x, z, tol = 2.5) => {
        const q = nearestOpen(A, x, z);
        if (!q || Math.hypot(q.x - x, q.z - z) > tol) { bad.push(`${what} (${x.toFixed(1)},${z.toFixed(1)}) off the floor`); return; }
        if (!D.pockets && Math.hypot(q.x - D.start.x, q.z - D.start.z) > 3 && !DBG.findPath(A, D.start, q).length) bad.push(`${what} (${x.toFixed(1)},${z.toFixed(1)}) unreachable`);
      };
      for (const p of Object.values(D.portals)) chk('portal ' + p.link, p.spawn.x, p.spawn.z);
      for (const n of NPCS) if (n.area === D.id && n.prop !== 'sign') chk(n.id, n.x, n.z, Math.max(2, (n.r || 2) - 0.3));
      for (const t of D.trails) { const e = t.pts[t.pts.length - 1]; chk('trail ' + t.id, e[0], e[1]); }
      for (const n of NPCS) if (n.area === D.id && n.team) for (const [id, , mv] of n.team) { const C = await import('/src/compat.js'); for (const m of mv || []) if (!C.canLearn(id, m)) bad.push(`${n.id}: ${id} can't learn ${m}`); }
      res.push(`${D.id}: ${ms} ms, ${A.cols.length} colliders${bad.length ? '\n  ' + bad.join('\n  ') : ' ok'}`);
    }
    return res.join('\n');
  }, [process.env.CH || '', process.env.AREA || '']);
  console.log(out);
};
