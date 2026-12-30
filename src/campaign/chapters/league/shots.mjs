// Temporary capture helper for the League chapter.
// SHOTS='[["name","area",x,z,camYaw,pitch,dist]]' STAGE=after FLAGS='{"lg_arrow1":1}' \
//   node tools/dev/shot.mjs '?debug' /tmp/out src/campaign/chapters/league/shots.mjs --w 960 --h 540
// camYaw 0 looks north. Prints draw calls and triangles of each view.
export default async ({ eval: ev, step, shot }) => {
  const shots = JSON.parse(process.env.SHOTS), stage = process.env.STAGE || 'after', flags = JSON.parse(process.env.FLAGS || '{}');
  await step(0.2);
  await ev(async ([stage, flags, s]) => {
    Object.assign(DBG.G, { noEnc: true, autoDialog: true });
    let ok = false; DBG.stage(stage, { area: s[1], x: s[2], z: s[3], flags }).then(() => (ok = true));
    for (let i = 0; i < 600 && !ok; i++) { await DBG.adv(0.1); await new Promise((r) => setTimeout(r, 20)); }
  }, [stage, flags, shots[0]]);
  for (const [name, area, x, z, yaw = 0, pitch, dist] of shots) {
    await ev(async ([area, x, z, yaw, pitch, dist]) => {
      const G = DBG.G;
      DBG.place(area, x, z, yaw + Math.PI);
      G.npcs.forEach((n) => (n.sight = 0));
      G.cam.yaw = yaw; if (pitch != null) G.cam.pitch = pitch; if (dist != null) G.cam.dist = dist;
      DBG.tp(x, z, yaw);
      document.body.classList.add('nohud'); await DBG.adv(1.2);
      document.getElementById('banner')?.replaceChildren();
    }, [area, x, z, yaw, pitch, dist]);
    await shot(name);
    console.log(name, await ev(() => { const i = DBG.G.renderer.info; i.autoReset = false; i.reset(); DBG.draw(); const r = `calls ${i.render.calls} tris ${i.render.triangles}`; i.autoReset = true; return r; }));
  }
};
