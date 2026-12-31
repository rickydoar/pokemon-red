// Photographs sample land areas and reports build time and frame cost.
// T=meadow,coast V=main,gate [DETAIL=1] [NOSHOT=1] node tools/dev/shot.mjs land /tmp/land tools/dev/land-shots.mjs
// AREA=k_route5,k_sea uses real campaign areas; AT='x,z,tx,tz,dist,pitch' adds a custom view.
import fs from 'fs';
import path from 'path';

export default async ({ eval: ev, page, out }) => {
  const list = (process.env.AREA || process.env.T)?.split(',') || (await ev(() => lab.samples));
  const want = process.env.V?.split(','), report = {};
  for (const t of list) {
    const info = await ev(async (t) => { await lab.preload(t); return lab.load(t); }, t);
    console.log(`${t}: built in ${info.ms} ms ${info.stages ? JSON.stringify(info.stages) : ''}`);
    report[t] = { ms: info.ms, views: {} };
    const views = info.views.filter((v) => !want || want.includes(v));
    if (process.env.AT) views.push(...process.env.AT.split(';').map((s) => s.split(',').map(Number)));
    for (const [i, v] of views.entries()) {
      const name = Array.isArray(v) ? 'at' + i : v;
      const c = await ev(async ([v, d]) => { lab.view(v); await lab.step(0.2, 0.1); lab.clock.t = 20; lab.U.uTime.value = 20; lab.A.update(0.1, 20, lab.camera); lab.draw(); return lab.cost(d); }, [v, !!process.env.DETAIL]);
      report[t].views[name] = c;
      console.log(`  ${name.padEnd(8)} ${String(c.calls).padStart(4)} calls ${String(Math.round(c.tris / 1000)).padStart(5)}k tris`);
      if (c.by) for (const [k, b] of Object.entries(c.by).sort((a, b) => b[1][1] - a[1][1]).slice(0, 12)) console.log(`      ${k.padEnd(24)} ${b[0]} ${Math.round(b[1] / 1000)}k`);
      if (!process.env.NOSHOT) await page.screenshot({ path: path.join(out, `${t}-${name}.jpg`), type: 'jpeg', quality: 88 });
    }
  }
  fs.writeFileSync(path.join(out, `cost-${list[0]}.json`), JSON.stringify(report, null, 1));
};
