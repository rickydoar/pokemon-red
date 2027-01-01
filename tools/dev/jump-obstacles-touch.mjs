// Climbs blocks and hops a fence on a phone with the stick and the ordinary touch jump button.
// usage: node tools/dev/touch.mjs '?debug' /tmp/jtt tools/dev/jump-obstacles-touch.mjs [--w 844 --h 390]
export default async (t) => {
  await t.eval(async () => {
    Object.assign(DBG.G, { noEnc: true, autoDialog: true });
    DBG.stage('lavender', { area: 'k_vermilion', party: [['pikachu', 30]] });
    await DBG.adv(1);
    const { NPCS } = await import('/src/story.js');
    for (const n of NPCS) if (n.trainer) DBG.G.S.flags['t_' + n.id] = 1;
  });
  const stand = (area, id, back) => t.eval(async ([area, id, back]) => {
    const G = DBG.G; await DBG.load(area);
    if (G.area.id !== area) { const D = G.campaign.AREAS[area]; DBG.place(area, D.start.x, D.start.z, 0); await DBG.adv(0.5); }
    for (let i = 0; i < 300 && G.busy; i++) { DBG.topUI()?.advance?.(); await DBG.adv(0.1); }
    const S = (window.S = G.area.jumps.find((q) => q.id === id)), b = S.blocks[0], p = S.at(b.u, b.v - b.hd - back);
    G.player.vx = G.player.vz = 0; G.player.yaw = S.yaw; G.cam.pitch = 0.3; DBG.tp(p.x, p.z, S.yaw + Math.PI);
    await DBG.adv(0.8); document.getElementById('banner')?.replaceChildren();
  }, [area, id, back]);
  const st = () => t.eval(() => { const G = DBG.G, P = G.player; return { v: +S.v(P.x, P.z).toFixed(2), on: G.jumps.on?.i ?? -1, air: DBG.play.jump.airborne }; });

  await stand('k_vermilion', 'v_crates', 2);
  const s = await t.at('.tstick', { strict: false }), R = s.w / 2, j = await t.at('[data-t=jump]');
  const push = async (k = 1) => { await t.down(1, s.x, s.y); await t.move(1, s.x, s.y - R * k); };
  const jump = async () => { await t.down(2, j.x, j.y); await t.step(0.1); await t.up(2); };
  const landed = () => t.until(() => !DBG.play.jump.airborne && DBG.play.jump.phase !== 'wind', 3);

  await push(); await t.step(1.2);
  let a = await st();
  t.check(a.on === -1 && a.v < -4.2, 'walking with the stick stops at the crates', a);
  t.check(await t.eval(() => !document.querySelector('.jprompt') && !/jump/i.test(document.querySelector('.hud .prompt.on')?.textContent || '') && !DBG.G.target), 'no jump prompt');
  await t.sleep(300); await t.shot('crates');
  for (let i = 0; i < 3; i++) {
    await jump();
    if (!i) { await t.step(0.15); a = await st(); t.check(a.air, 'jump button jumps', a); await t.shot('jump'); }
    if (i < 2) { await landed(); await t.step(0.6); } else { await t.step(0.15); await t.up(1); await landed(); }
    a = await st(); t.check(a.on === i, `climbed onto crate ${i + 1}`, a);
  }
  await t.step(0.5);
  a = await st(); t.check(a.on === 2, 'stands on top', a);
  await t.shot('top');
  await push(); await t.until(() => S.v(DBG.G.player.x, DBG.G.player.z) > S.box[3] + 0.5, 3); await t.up(1); await landed();
  a = await st(); t.check(a.on === -1 && a.v > 5.4, 'walked off the far side', a);

  // a fence, with a gentler push
  await stand('k_route5', 'r5_fence', 2.5);
  await push(0.7); await t.until(() => S.v(DBG.G.player.x, DBG.G.player.z) > -1.2, 3);
  await jump(); await t.step(0.15); await t.shot('fence');
  t.check(await t.until(() => S.v(DBG.G.player.x, DBG.G.player.z) > 1, 3), 'hopped over the fence');
  await t.up(1); await t.step(0.3);
};
