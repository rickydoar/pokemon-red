// Photographs the Cinnabar chapter and prints build time, draw calls and triangles per view.
//   VIEWS=k_sea,cin_gym node tools/dev/shot.mjs '?debug' /tmp/cin src/campaign/chapters/cinnabar/dev/shots.mjs --w 960 --h 540
//   AT='k_sea:100,-40,3.14;cin_lab:0,4,3.14' ...   custom views (area:x,z,facing[,pitch,dist])
//   FLAGS=cin_switch,cin_dammed  HUD=1  keeps the interface
const VIEWS = {
  k_sea: [['arrive', 104, -78, 0], ['swim', 104, -40, 0.1], ['twins', 10, 44, -2.4], ['cave', -14, 30, -2.8], ['west', -70, 28, -1.57], ['cove', -80, -30, -2.3]],
  seafoam: [['entry', 0, 44, 3.14], ['ring', -12, 28, 3.14], ['torrent', 0, -8, 3.14], ['roost', 0, -50, 3.14]],
  k_cinnabar: [['pier', 74, 22, -1.57], ['plaza', 14, 24, -2.6], ['gym', -24, 16, -2.9], ['mansion', -28, 32, -1.57], ['lab', 32, 14, 2.9], ['north', 36, -66, 3.14], ['grove', -68, -10, -2.6]],
  mansion1: [['foyer', 0, 19, 3.14], ['dining', 16, 3, 3.14], ['stairs', -16, -14, 3.14]],
  mansion2: [['lab', 0, 6, 3.14], ['sanctum', 18, -13, 3.14]],
  cin_lab: [['lab', 0, 4, 3.14]],
  cin_gym: [['entry', 0, 24, 3.14], ['mid', 0, 0, 3.14], ['blaine', 0, -24, 3.14]],
};

export default async ({ eval: ev, step, shot, page }) => {
  await step(0.2);
  const flags = Object.fromEntries((process.env.FLAGS || '').split(',').filter(Boolean).map((f) => [f, 1]));
  let list = [];
  if (process.env.AT) list = process.env.AT.split(';').map((s, i) => { const [a, r] = s.split(':'); return [a, 'v' + i, ...r.split(',').map(Number)]; });
  else for (const a of (process.env.VIEWS || Object.keys(VIEWS).join(',')).split(',')) for (const v of VIEWS[a]) list.push([a, ...v]);
  await ev(async ([a, , x, z, , flags]) => {
    Object.assign(DBG.G, { noEnc: true, autoDialog: true });
    DBG.stage('secretkey', { area: a, x, z, flags, party: [['blastoise', 44], ['charizard', 44]] });
    for (let i = 0; i < 200 && (DBG.G.mode !== 'play' || !DBG.G.area); i++) { await DBG.adv(0.1); await new Promise((q) => setTimeout(q, 20)); }
    await DBG.adv(1);
  }, [...list[0].slice(0, 5), flags]);
  if (!process.env.HUD) await page.addStyleTag({ content: '#ui{display:none!important}' });
  for (const [a, name, x, z, yaw, pitch, dist] of list) {
    const r = await ev(async ([a, x, z, yaw, pitch, dist, hide]) => {
      await DBG.load?.(a);
      const G = DBG.G, t0 = performance.now(), fresh = !G.areas[a];
      DBG.place(a, x, z, yaw);
      const ms = Math.round(performance.now() - t0);
      G.npcs.forEach((n) => (n.sight = 0));
      if (pitch) G.cam.pitch = pitch; if (dist) G.cam.dist = dist;
      await DBG.adv(1.2);
      DBG.draw(); await DBG.settled?.(); await DBG.adv(0.2); if (hide) DBG.play.beacon.obj.removeFromParent(); DBG.draw();
      const info = G.renderer.info, keep = info.autoReset; info.autoReset = false; info.reset(); DBG.draw();
      const out = { calls: info.render.calls, tris: info.render.triangles }; info.autoReset = keep;
      return { ...(fresh ? { ms } : {}), ...out, err: G.errors };
    }, [a, x, z, yaw, pitch, dist, !process.env.HUD]);
    console.log(a, name, JSON.stringify(r));
    await shot(`${a}-${name}`);
  }
};
