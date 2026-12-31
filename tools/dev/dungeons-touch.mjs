// Climbs a staircase and rides the Silph Co. lift by touch.
//   node tools/dev/touch.mjs '?debug' /tmp/dt tools/dev/dungeons-touch.mjs [--w 844 --h 390]
export default async (t) => {
  await t.step(0.5);
  await t.eval(() => { DBG.G.noEnc = true; DBG.stage('sabrina', { area: 'silph_4f', x: 7, z: -6.5 }); });
  t.check(await t.until(() => DBG.G.area?.id === 'silph_4f' && DBG.G.mode === 'play'), 'entered 4F');
  await t.step(2);
  t.check((await t.eval(() => document.querySelector('.zone').textContent)).startsWith('4F'), 'HUD shows the floor');
  await t.shot('4f');
  const s = await t.at('.tstick', { strict: false }), R = s.w / 2;
  await t.down(1, s.x, s.y); await t.move(1, s.x, s.y - R);
  const up = await t.until(() => DBG.G.area.id === 'silph_5f', 10);
  await t.up(1);
  t.check(up, 'walked up the stairs to 5F');
  await t.until(() => !DBG.G.busy); await t.step(1);
  await t.eval(() => { const n = DBG.G.npcs.find((q) => q.id === 'saff_fl_lift_5'); DBG.tp(n.x, n.z + 1.5, 0); DBG.G.player.yaw = Math.PI; });
  await t.step(0.8);
  t.check(await t.eval(() => DBG.G.target?.id) === 'saff_fl_lift_5', 'lift in reach');
  await t.tap('[data-t=act]');
  t.check(await t.until(() => !!document.querySelector('.choice button'), 5), 'lift menu opens');
  await t.sleep(400); await t.shot('lift');
  const bad = await t.audit('.choice'); t.check(!bad.length, 'lift buttons fit', bad.length ? bad : '');
  await t.tap('.choice button[data-i="0"]');
  t.check(await t.until(() => DBG.G.area.id === 'silph1' && !DBG.G.busy, 15), 'rode the lift to 1F');
};
