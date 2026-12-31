// Badge guards by touch: walk up with the stick, tap through the refusal, talk to the guard, then pass with the badge.
// node tools/dev/touch.mjs '?debug' /tmp/bgt tools/dev/badge-guards-touch.mjs [--w 844 --h 390]
export default async (t) => {
  const { eval: ev, check } = t;
  const stage = async (step, id, v) => {
    await ev(async ([step, id, v]) => {
      const { POSTS } = await import('/src/campaign/guards/posts.js');
      const g = (window.BG = POSTS.find((q) => q.id === id)), q = g.at(0, v);
      Object.assign(DBG.G, { noEnc: true, autoDialog: true });
      window.OLD = DBG.G.S; DBG.stage(step, { area: g.area, x: q.x, z: q.z, party: [['pikachu', 30]], flags: { verm_arrived: 1 } });
      window.BGQ = q;
    }, [step, id, v]);
    check(await t.until(() => DBG.G.S !== window.OLD && DBG.G.mode === 'play' && DBG.G.area?.id === window.BG.area && Math.hypot(DBG.G.player.x - window.BGQ.x, DBG.G.player.z - window.BGQ.z) < 3, 30), `${id}: staged at ${step}`);
    await t.step(1); await t.until(() => !DBG.G.busy, 10);
    await ev(async (v) => {
      const G = DBG.G, g = window.BG, q = g.at(0, v);
      G.autoDialog = false; G.log = []; G.npcs.forEach((n) => (n.sight = 0));
      await DBG.adv(1); G.player.yaw = g.yaw + Math.PI; DBG.tp(q.x, q.z, g.yaw); await DBG.adv(0.8);
    }, v);
  };
  const push = async (until) => {
    const s = await t.at('.tstick', { strict: false });
    await t.down(1, s.x, s.y); await t.move(1, s.x, s.y - s.w / 2);
    const hit = await t.until(until, 6);
    await t.up(1); return hit;
  };
  const through = async () => {
    for (let i = 0; i < 60; i++) {
      if (!(await ev(() => DBG.G.busy))) return true;
      if (await ev(() => !!DBG.topUI()?.advance)) await t.tap('.dialog');
      await t.step(0.4);
    }
    return false;
  };
  const said = () => ev(() => (DBG.G.log || []).join(' '));

  await t.step(0.3);
  await stage('erika', 'route16', 8);
  check(await push(() => DBG.G.busy), 'walking up with the stick is stopped');
  await t.until(() => !!DBG.topUI()?.advance, 4); await t.step(3);
  await t.shot('refusal');
  check(await through(), 'taps clear the refusal');
  check(/Rainbow Badge/.test(await said()) && /Celadon Gym/.test(await said()), 'refusal names badge and gym');
  check(await ev(() => DBG.G.area.id === 'k_celadon' && window.BG.local(DBG.G.player.x, DBG.G.player.z)[1] > window.BG.stop[1]), 'sent back from the exit');

  await ev(async () => { const g = window.BG, q = g.at(0, 3.6); DBG.G.log = []; DBG.G.player.yaw = g.yaw + Math.PI; DBG.tp(q.x, q.z, g.yaw); await DBG.adv(0.8); });
  const label = await ev(() => document.querySelector('.t-act b')?.textContent.trim() || '');
  check(label && (await ev(() => DBG.G.target?.d === window.BG.def)), 'prompt offers the guard', label);
  await t.shot('prompt');
  await t.tap('[data-t=act]'); await t.step(0.5);
  check(await through() && /Rainbow Badge/.test(await said()), 'tapping the prompt talks to the guard');

  await stage('scope', 'route16', 13);
  check(await push(() => /Rainbow Badge/.test(document.getElementById('toasts')?.textContent || '')), 'guard greets a badge holder');
  await t.step(0.8); await t.shot('greet');
  await ev(async () => { const g = window.BG, q = g.at(0, 6); DBG.G.player.yaw = g.yaw + Math.PI; DBG.tp(q.x, q.z, g.yaw); await DBG.adv(0.5); });
  check(await push(() => DBG.G.busy || DBG.G.area.id !== 'k_celadon'), 'stick carries on to the exit');
  check(await t.until(() => DBG.G.area.id === 'k_cycling', 20), 'arrives on Cycling Road');
};
