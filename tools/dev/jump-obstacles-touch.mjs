// Crosses jump obstacles on a phone with the stick and the touch jump button.
// usage: node tools/dev/touch.mjs '?debug' /tmp/jtt tools/dev/jump-obstacles-touch.mjs [--w 844 --h 390]
export default async (t) => {
  await t.eval(async () => {
    Object.assign(DBG.G, { noEnc: true, autoDialog: true });
    DBG.stage('lavender', { area: 'k_route9', party: [['pikachu', 30]] });
    await DBG.adv(1);
    const { NPCS } = await import('/src/story.js');
    for (const n of NPCS) if (n.trainer) DBG.G.S.flags['t_' + n.id] = 1;
  });
  const calm = () => t.eval(async () => { for (let i = 0; i < 300 && DBG.G.busy; i++) { DBG.topUI()?.advance?.(); await DBG.adv(0.1); } });
  await calm();
  const stand = async (area, id, sg, back) => {
    await t.eval(async ([area, id, sg, back]) => {
      const G = DBG.G; await DBG.load(area);
      if (G.area.id !== area) { const D = G.campaign.AREAS[area]; DBG.place(area, D.start.x, D.start.z, 0); await DBG.adv(0.5); }
      for (let i = 0; i < 300 && G.busy; i++) { DBG.topUI()?.advance?.(); await DBG.adv(0.1); }
      const S = (window.S = G.area.jumps.find((q) => q.id === id)), p = S.at(0, sg * (S.hd + back)), yaw = S.yaw + (sg > 0 ? Math.PI : 0);
      G.player.vx = G.player.vz = 0; G.player.yaw = yaw; G.cam.pitch = 0.28; DBG.tp(p.x, p.z, yaw + Math.PI);
      await DBG.adv(0.8); document.getElementById('banner')?.replaceChildren();
    }, [area, id, sg, back]);
  };
  const st = () => t.eval(() => { const G = DBG.G, P = G.player; return { side: S.v(P.x, P.z) < 0 ? -1 : 1, state: G.jumps.state, prompt: G.jumps.prompt, crossed: G.jumps.stats.crossed }; });

  const s = await t.at('.tstick', { strict: false }), R = s.w / 2, j = await t.at('[data-t=jump]');
  const push = async (k = 1) => { await t.down(1, s.x, s.y); await t.move(1, s.x, s.y - R * k); };
  const jump = async () => { await t.down(2, j.x, j.y); await t.step(0.1); await t.up(2); };

  await stand('k_route9', 'r9_chasm', -1, 5);
  await push(); await t.step(1.8);
  let a = await st();
  t.check(a.side === -1 && !a.state, 'walking with the stick stops at the chasm', a);
  t.check(/Tap the Jump button/.test(a.prompt) && !/Space/.test(a.prompt), 'prompt is worded for touch', a.prompt);
  const box = await t.eval(() => { const r = document.querySelector('.jprompt').getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: innerWidth, h: innerHeight }; });
  t.check(box.l >= 0 && box.r <= box.w && box.t >= 0 && box.b <= box.h, 'prompt fits the screen', box);
  t.check(await t.eval(() => document.querySelector('.hud').classList.contains('jready')), 'jump button is highlighted');
  await t.sleep(300); await t.shot('prompt');
  await jump(); await t.step(0.25);
  a = await st(); t.check(a.state === 'leap', 'jump button starts the leap', a);
  await t.shot('leap');
  await t.step(1); await t.up(1); await t.step(0.4);
  a = await st(); t.check(a.side === 1 && a.crossed === 1, 'crossed the chasm', a);

  // back again from a standstill
  await stand('k_route9', 'r9_chasm', 1, 1.2);
  await t.tap('[data-t=jump]'); await t.step(1.6);
  a = await st(); t.check(a.side === -1, 'a tap from standing crosses back', a);

  // stepping stones with a gentle push
  await stand('k_route5', 'r6_stones', -1, 2);
  await push(0.5); await t.step(0.3); await jump();
  await t.until(() => DBG.G.jumps.state === 'perch', 3);
  await jump(); await t.step(0.15); await t.shot('stones');
  t.check(await t.until(() => !DBG.G.jumps.state && S.v(DBG.G.player.x, DBG.G.player.z) > 0, 8), 'crossed the stepping stones');
  await t.up(1); await t.step(0.3);
};
