// Photographs dungeon floors and prints build time, draw calls and triangles.
// AREA=silph_2f,silph_3f (arrival view plus the middle) or AT='area:x,z,yaw[,pitch,dist];...'
// STEP=silph FLAGS=a,b ITEMS=cardkey HUD=1
//   node tools/dev/shot.mjs '?debug' /tmp/ds tools/dev/dungeons-shots.mjs --w 960 --h 540
export default async ({ eval: ev, step, shot, page }) => {
  await step(0.2);
  const list = await ev(async ([areas, at, st, flags, items]) => {
    const G = DBG.G, A = G.campaign.AREAS;
    let list = at ? at.split(';').map((s, i) => { const [a, r] = s.split(':'); return [a, 'v' + i, ...r.split(',').map(Number)]; }) : [];
    for (const a of areas) {
      const D = A[a], b = D.box;
      list.push([a, 'in', D.start.x, D.start.z, D.yaw]);
      let best = null, bd = 1e9; const cx = (b[0] + b[2]) / 2, cz = (b[1] + b[3]) / 2;
      for (let x = b[0]; x <= b[2]; x += 1) for (let z = b[1]; z <= b[3]; z += 1) if (D.main.d(x, z) < -2.5 && Math.hypot(x - cx, z - cz) < bd) { bd = Math.hypot(x - cx, z - cz); best = [x, z]; }
      if (best) list.push([a, 'mid', ...best, Math.PI]);
    }
    Object.assign(G, { noEnc: true, autoDialog: true, autoBattle: true });
    DBG.stage(st, { area: list[0][0], x: list[0][2], z: list[0][3], flags: Object.fromEntries(flags.map((f) => [f, 1])) });
    for (let i = 0; i < 300 && (G.mode !== 'play' || !G.area); i++) { await DBG.adv(0.1); await new Promise((q) => setTimeout(q, 20)); }
    for (const i of items) DBG.give(i);
    await DBG.adv(1);
    return list;
  }, [(process.env.AREA || '').split(',').filter(Boolean), process.env.AT || '', process.env.STEP || 'after', (process.env.FLAGS || '').split(',').filter(Boolean), (process.env.ITEMS || '').split(',').filter(Boolean)]);
  if (!process.env.HUD) await page.addStyleTag({ content: '#ui{display:none!important}' });
  for (const v of list) {
    const r = await ev(async ([a, , x, z, yaw = 0, pitch, dist]) => {
      await DBG.load(a);
      const G = DBG.G, t0 = performance.now(), fresh = !G.areas[a];
      DBG.place(a, x, z, yaw);
      const ms = Math.round(performance.now() - t0);
      G.npcs.forEach((n) => (n.sight = 0));
      if (pitch) G.cam.pitch = pitch; if (dist) G.cam.dist = dist;
      await DBG.adv(1.2);
      DBG.draw(); await DBG.settled?.(); await DBG.adv(0.2); DBG.draw();
      const info = G.renderer.info, keep = info.autoReset; info.autoReset = false; info.reset(); DBG.draw();
      const out = { calls: info.render.calls, tris: info.render.triangles }; info.autoReset = keep;
      return { ...(fresh ? { ms } : {}), ...out, err: G.errors };
    }, v);
    console.log(v[0], v[1], JSON.stringify(r));
    await shot(`${v[0]}-${v[1]}`);
  }
};
