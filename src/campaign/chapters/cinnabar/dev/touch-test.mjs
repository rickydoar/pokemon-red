// Plays the first quiz of the Cinnabar Gym by touch.
//   node tools/dev/touch.mjs '?debug' /tmp/touch src/campaign/chapters/cinnabar/dev/touch-test.mjs
export default async (t) => {
  await t.step(0.5);
  await t.eval(() => { DBG.G.noEnc = true; DBG.stage('blaine', { area: 'cin_gym', x: -0.8, z: 24 }); });
  t.check(await t.until(() => DBG.G.area?.id === 'cin_gym' && DBG.G.mode === 'play'), 'entered the gym');
  await t.step(2);
  await t.shot('gym');
  const s = await t.at('.tstick', { strict: false }), R = s.w / 2;
  await t.down(1, s.x, s.y); await t.move(1, s.x, s.y - R);
  for (let i = 0; i < 30 && (await t.eval(() => DBG.G.player.z)) > 20; i++) await t.step(0.1);
  await t.up(1); await t.step(0.6);
  t.check(await t.eval(() => DBG.G.target?.id) === 'cin_machine1', 'walked up to the quiz machine');
  await t.tap('[data-t=act]'); await t.step(0.6); await t.sleep(350);
  await t.shot('quiz');
  const bad = await t.audit('#ui'); t.check(!bad.length, 'quiz buttons fit', bad.length ? bad : '');
  await t.tap('.choice button[data-i="0"]'); await t.step(1.5);
  t.check(await t.eval(() => !!DBG.G.S.flags.cin_quiz1), 'right answer opens the door');
  await t.shot('right');
  for (let i = 0; i < 4 && (await t.eval(() => DBG.G.busy)); i++) { await t.tap('.dialog'); await t.step(0.6); }
  t.check(!(await t.eval(() => DBG.G.busy)), 'dialogue closed');
  await t.eval(() => { DBG.tp(-5, 19, 0); });
  await t.down(1, s.x, s.y); await t.move(1, s.x, s.y - R); await t.step(1.6); await t.up(1); await t.step(0.8);
  t.check((await t.eval(() => DBG.G.player.z)) < 15, 'walked through the open door');
  await t.shot('next');
};
