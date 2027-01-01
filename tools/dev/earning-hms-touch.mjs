// Earns Flash and starts Skye's rescue by touch: node tools/dev/touch.mjs '?debug' /tmp/ehmt tools/dev/earning-hms-touch.mjs
export default async function (t) {
  const { eval: ev, check } = t;
  const clear = async (pick = 0, shot) => {
    for (let i = 0; i < 80; i++) {
      const k = await ev(() => { const h = DBG.topUI(); return !DBG.G.busy ? 'free' : !h ? 'wait' : h.opts ? 'choice' : 'say'; });
      if (k === 'free') return;
      if (k === 'choice') {
        await t.step(0.5);
        if (shot) { check((await t.audit('.choice')).length === 0, `${shot} choices fit`); await t.shot(shot); }
        await t.tap(`.choice button[data-i="${pick}"]`);
      } else if (k === 'say') await ev(() => { DBG.topUI().advance(); DBG.topUI()?.advance?.(); });
      await t.step(0.3);
    }
  };
  const go = async (area, x, z, yaw) => {
    await ev(async ([area, x, z, yaw]) => {
      const G = DBG.G; G.autoDialog = true; await DBG.load(area);
      DBG.place(area, x, z, yaw); await DBG.adv(0.5);
      for (let i = 0; i < 200 && G.busy; i++) await DBG.adv(0.1);
      G.npcs.forEach((n) => (n.sight = 0)); G.autoDialog = false; await DBG.adv(1.5);
    }, [area, x, z, yaw]);
    await t.step(0.4);
  };
  await ev(() => { Object.assign(DBG.G, { noEnc: true, autoDialog: true }); DBG.stage('snorlax', { hms: true, area: 'r2_gatehouse', flags: { b_fuch_lax_w: 1, b_fuch_cut16: 1 } }); });
  check(await t.until(() => DBG.G.area?.id === 'r2_gatehouse', 30), 'enter the gatehouse');
  await t.step(1); await clear();
  await ev(() => { const S = DBG.G.S; delete S.bag.hm_flash; Object.keys(DBG.G.campaign.api.DEX).slice(0, 10).forEach((id) => { S.dex[id] = 2; }); });
  await go('r2_gatehouse', 0, -0.4, Math.PI);
  await t.tap('.t-act'); await t.step(0.3); await clear();
  check(await ev(() => !!DBG.G.S.bag.hm_flash), 'tap earns Flash');

  await go('k_cycling', 60, -145, Math.PI);
  await t.tap('.t-act'); await t.step(0.3); await clear(0);
  check(await ev(() => !!DBG.G.S.flags.fuch_flock), 'tap accepts Skye\'s request');
  await go('k_cycling', 8, 10, Math.PI / 2);
  await t.tap('.t-act'); await t.step(0.3); await clear(1, 'touch-pip');
  check(await ev(() => !!DBG.G.S.flags.fuch_flock_pip), 'tap rescues Pip');
};
