// Photographs the president's handover on 11F: once where Giovanni's trigger fires, once talking to him up close.
//   node tools/dev/shot.mjs '?debug' /tmp/sh tools/dev/dungeons-silph-handover.mjs --w 1280 --h 720
export default async ({ eval: ev, step, shot }) => {
  await step(0.2);
  const line = () => ev(() => { const u = DBG.topUI(); return u?.text ? (document.querySelector('.dialog')?.innerText || '') + ' ' + u.text : ''; });
  const pause = (ms) => new Promise((r) => setTimeout(r, ms));
  const until = async (re, max = 600) => {
    for (let i = 0; i < max; i++) {
      const t = await line();
      if (re.test(t)) return t;
      await ev(async () => { const u = DBG.topUI(); if (u?.advance && !DBG.G.battle) { u.advance(); if (DBG.topUI() === u) u.advance(); } await DBG.adv(0.1); });
    }
    throw new Error('never saw ' + re + ' (last: ' + (await line()) + ')');
  };
  const snap = async (name) => {
    await ev(async () => { await DBG.adv(2.5); await DBG.settled?.(); await DBG.adv(0.2); });
    await pause(1500);
    console.log(name, JSON.stringify(await ev(() => [DBG.G.player.x, DBG.G.player.z])), await ev(() => DBG.topUI()?.text));
    await shot(name);
  };
  const stage = (z, flags) => ev(async ([z, flags]) => {
    const G = DBG.G; Object.assign(G, { noEnc: true, autoDialog: false, autoBattle: true });
    DBG.stage('silph', { area: 'silph3', x: 0, z, party: [['mewtwo', 100]], flags: { saff_rival: 1, b_saff_door1: 1, b_saff_door4: 1, b_saff_door5: 1, ...flags } });
    for (let i = 0; i < 300 && (G.mode !== 'play' || !G.area); i++) { await DBG.adv(0.1); await new Promise((q) => setTimeout(q, 20)); }
    DBG.give('cardkey'); await DBG.adv(1);
  }, [z, flags]);

  // Walk in from the landing until Giovanni's trigger fires.
  await stage(-18.5, {});
  await ev(async () => { const G = DBG.G; G.steer = { x: 0, z: -1 }; for (let i = 0; i < 100 && !G.busy; i++) await DBG.adv(0.05); G.steer = null; });
  await until(/Giovanni/);
  await snap('giovanni');
  await ev(() => { DBG.clock.skip = true; });
  await until(/President/);
  await ev(() => { DBG.clock.skip = false; });
  await snap('handover-far');
  await until(/Master Ball/, 100).then(() => snap('handover-ball')).catch((e) => console.log(e.message));
  await until(/I would rather/, 100);
  await snap('handover-after');
  console.log('masterball', await ev(() => DBG.G.S.bag.masterball));
  await ev(async () => { const G = DBG.G; G.autoDialog = true; G.autoChoice = 1; for (let k = 0; k < 2000 && G.busy; k++) { const t = DBG.topUI(); if (t) { t.advance?.(); DBG.press('Enter'); } await DBG.adv(0.05); } });

  await stage(-29.3, { saff_giovanni: 1 });
  await ev(() => { DBG.G.player.yaw = Math.PI; DBG.talk('saff_president'); });
  await until(/President/);
  await snap('handover-near');
};
