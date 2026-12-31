// Checks the Pokédex entry shown for first-time species: catches, gifts, evolutions, repeats and the autopilot.
// node tools/dev/touch.mjs '?debug&low' /tmp/dexlog tools/dev/dexlog-test.mjs --desktop --w 1280 --h 720
// Drop --desktop for touch input. QUICK=1 only checks the layout.
import { enter } from './game.mjs';

export default async (t) => {
  const ev = t.eval, touch = await ev(() => document.documentElement.classList.contains('mobile'));
  const need = async (fn, what, max = 40) => { const ok = await t.until(fn, max); t.check(ok, what); if (!ok) throw new Error('gave up waiting: ' + what); };
  const open = () => ev(() => DBG.topUI()?.dexlog || null);
  const key = async (k) => { await t.page.keyboard.press(k); await t.step(0.1); };
  const dismiss = async (how) => {
    if (touch) { if (how === 'other') await t.tapXY(t.w / 2, t.h * 0.4); else await t.tap('.dexlog .act'); await t.step(0.1); }
    else if (how === 'click') { await t.page.mouse.click(t.w / 2, t.h / 2); await t.step(0.1); }
    else await key(how === 'other' ? 'Escape' : 'KeyE');
  };
  const calm = () => ev(() => { Object.assign(DBG.POST, { impact: 0, flash: 0, aberration: 0, radialBlur: 0 }); });
  const fits = async (what) => {
    const bad = await ev(() => {
      const dev = document.querySelector('.dl-dev').getBoundingClientRect(), scr = document.querySelector('.dl-screen').getBoundingClientRect();
      const out = [];
      if (dev.left < 0 || dev.top < 0 || dev.right > innerWidth + 0.5 || dev.bottom > innerHeight + 0.5) out.push('device off screen');
      for (const e of document.querySelectorAll('.dl-top > *, .dl-info > *')) {
        const r = e.getBoundingClientRect(), box = e.closest('.dl-info') ? scr : dev;
        if (r.width && (r.left < box.left - 1 || r.right > box.right + 1 || r.top < box.top - 1 || r.bottom > box.bottom + 1)) out.push(e.className || e.tagName);
      }
      if (document.querySelector('.dl-view').clientHeight < 100) out.push('model too small');
      return out;
    });
    t.check(!bad.length, `${what} fits the screen`, bad.length ? bad : '');
    const small = await t.audit('.dexlog', touch ? 43 : 20); t.check(!small.length, `${what} button is usable`, small.length ? small : '');
  };
  // Plays on until the entry opens or the script ends.
  const until = () => ev(async () => {
    for (let i = 0; i < 1500 && DBG.G.busy; i++) {
      const h = DBG.topUI();
      if (h?.dexlog) return h.dexlog;
      if (h?.advance) { h.advance(); h.advance(); } else if (h?.opts) h.el.querySelector('button[data-i]').click();
      else if (h?.battleMsg && DBG.G.battle) DBG.G.battle.clicked = true;
      await DBG.adv(0.05); if (i % 20 === 0) await new Promise((r) => setTimeout(r, 5));
    }
    return DBG.G.busy ? 'stuck' : null;
  });
  const catchOne = async (id) => {
    await ev((id) => { DBG.G.forceCatch = true; DBG.fight({ team: [[id, 5, ['harden']]], biome: 'meadow' }); }, id);
    await need(() => DBG.topUI()?.bmenu, `battle with ${id} starts`);
    await t.step(0.7); await t.sleep(520);
    for (const i of ['bag', 'pokeball']) {
      if (touch) await t.tap(`.bmenu [data-i="${i}"]`); else await t.page.click(`.bmenu [data-i="${i}"]`);
      await t.step(0.6); await t.sleep(250);
    }
    return until();
  };

  await enter(t, { x: 2, z: 124, yaw: 0, party: [['wartortle', 30]] });
  await ev(() => { DBG.G.S.money = 5000; });

  if (process.env.QUICK) {
    for (const [id, shiny] of [['charmeleon', false], ['tauros', true]]) {
      await ev(([id, shiny]) => { DBG.G.S.dex[id] = 2; DBG.run(() => DBG.G.logDex(DBG.makeMon(id, 20, { shiny, met: 'Mt. Moon Foothills' }))); }, [id, shiny]);
      await t.step(2.6); await t.sleep(800); await t.step(0.6);
      await fits(id); await t.shot(id, { draw: false });
      await dismiss(); t.check(!(await open()), `${id} dismissed`); await t.step(0.4);
    }
    return;
  }

  t.check((await catchOne('butterfree')) === 'butterfree', 'first catch opens the entry');
  await dismiss(); t.check((await open()) === 'butterfree', 'a hurried press right after it opens is ignored');
  await t.step(0.5); await calm(); await t.shot('scanning');
  await t.step(2.2);
  const seen = await ev(async () => {
    const { DEX } = await import('/src/data.js'), { viewer } = await import('/src/hd/play/viewer.js'), d = DEX.butterfree, q = (s) => document.querySelector('.dexlog ' + s);
    const V = viewer();
    return { model: V.st.id === 'butterfree' && !!V.c && q('.stage').contains(V.cv), no: q('.dl-no').textContent === '#' + String(d.no).padStart(3, '0'), name: q('h2').textContent.trim() === d.name,
      types: q('.dl-types').children.length === d.types.length, text: q('.dl-text span').textContent === d.dex, count: q('.dl-count b').textContent === '2' };
  });
  t.check(Object.values(seen).every(Boolean), 'entry shows model, number, name, types, description and count', seen);
  await fits('catch'); await calm(); await t.shot('caught');
  await t.step(8); t.check((await open()) === 'butterfree', 'entry waits for the player');
  await dismiss(); t.check(!(await open()), 'entry dismissed');
  t.check((await until()) === null, 'battle ends');
  t.check(!(await ev(() => document.querySelector('.dexlog'))), 'entry is removed');

  t.check((await catchOne('butterfree')) === null, 'repeat catch shows nothing');

  await ev(() => { DBG.G.autoBattle = true; DBG.fight({ team: [['caterpie', 3, ['harden']]], biome: 'meadow' }); });
  t.check((await until()) === null, 'autopilot catch does not stall');
  t.check(await ev(() => DBG.G.S.dex.caterpie === 2 && DBG.G.log.includes("Caterpie's data was added to the Pokédex.")), 'autopilot keeps the plain message');
  await ev(() => { DBG.G.autoBattle = false; DBG.G.forceCatch = false; });

  const evolve = (id, to) => ev(async ([id, to]) => { const { evolve } = await import('/src/battle.js'); const m = DBG.makeMon(id, 20, { shiny: false, met: 'Route 1' }); DBG.G.S.party[1] = m; DBG.run(() => evolve(m, to)); }, [id, to]);
  await evolve('pidgey', 'pidgeotto');
  t.check((await until()) === 'pidgeotto', 'evolution opens the entry');
  await t.step(2.6); await calm(); await t.shot('evolved');
  await dismiss('other'); t.check(!(await open()), 'entry dismissed another way');
  t.check((await until()) === null, 'evolution ends');
  await evolve('pidgey', 'pidgeotto');
  t.check((await until()) === null, 'repeat evolution shows nothing');

  const give = (id) => ev(async (id) => { const { api } = await import('/src/campaign/story.js'); DBG.run(() => api.giveMon(id, 25, { shiny: false })); }, id);
  await give('eevee');
  t.check((await until()) === 'eevee', 'gift opens the entry');
  await t.step(2.6); await calm(); await t.shot('gift');
  await dismiss('click'); t.check(!(await open()), 'gift entry dismissed');
  await until();
  await give('eevee');
  t.check((await until()) === null, 'repeat gift shows nothing');
  await ev(() => { DBG.G.autoDialog = true; }); await give('lapras');
  t.check((await until()) === null, 'autopilot gift does not stall');
  await ev(() => { DBG.G.autoDialog = false; delete DBG.G.S.flags.dex; }); await give('vulpix');
  t.check((await until()) === null, 'nothing shows before the Pokédex is owned');
  await ev(() => { DBG.G.S.flags.dex = 1; });

  await ev(() => DBG.talk('karpguy'));
  t.check((await until()) === 'magikarp', 'bought Magikarp opens the entry');
  await t.step(0.5); await dismiss(); await until();
  await ev(async () => { DBG.give('helix'); DBG.warp('museum'); });
  await until();
  await ev(() => DBG.talk('museumguy'));
  t.check((await until()) === 'omanyte', 'revived fossil opens the entry');
  await t.step(0.5); await dismiss();
  t.check((await until()) === null, 'game carries on');
};
