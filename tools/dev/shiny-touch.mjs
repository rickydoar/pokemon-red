// Shiny encounter, catch and party on a phone with real touch input.
// node tools/dev/touch.mjs '?debug' /tmp/shiny-touch tools/dev/shiny-touch.mjs --w 390 --h 844
import { enter } from './game.mjs';

export default async (t) => {
  const ev = t.eval, need = async (fn, what, max = 40) => { const ok = await t.until(fn, max); t.check(ok, what); if (!ok) throw new Error('gave up waiting: ' + what); };
  const inside = (s) => ev((s) => { const r = document.querySelector(s)?.getBoundingClientRect(); return !!r && r.width > 0 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; }, s);
  const calm = () => ev(() => { Object.assign(DBG.POST, { impact: 0, flash: 0, aberration: 0, radialBlur: 0 }); });

  await enter(t, { x: 2, z: 124, yaw: 0, party: [['charmeleon', 20], ['pikachu', 12]] });
  await ev(async () => { DBG.G.S.party[0] = DBG.makeMon('charmeleon', 20, { shiny: true }); await DBG.adv(4.5); const w = await DBG.shiny.roam('pikachu', 10, 16); w.x += 2.5; w.hx = w.x; w.t = 9; await DBG.adv(0.1); DBG.clock.t = Math.ceil(DBG.clock.t / 1.6) * 1.6 + 0.3; await DBG.adv(0.1); });
  await t.shot('world');
  await ev(() => { for (const w of DBG.G.wilds) w.c.dispose(); DBG.G.wilds = []; DBG.G.forceCatch = true; DBG.shiny.fight('pikachu', 10, { biome: 'meadow' }); });
  await need(() => document.querySelector('.shtitle'), 'shiny title appears');
  await t.step(0.7); await calm();
  t.check(await inside('.shtitle h1'), 'title fits the screen');
  await t.shot('battle');
  await need(() => DBG.topUI()?.bmenu, 'battle menu opens');
  await t.step(0.7); await t.sleep(520); await calm();
  t.check(await inside('.bcard.foe .ico.shiny') && await inside('.bcard.me .ico.shiny'), 'both battle cards show the shiny mark');
  await t.shot('cards');
  await t.tap('.bmenu [data-i="bag"]'); await t.step(0.6); await t.sleep(300);
  await t.tap('.bmenu [data-i="pokeball"]');
  await need(() => document.querySelector('.shcaught'), 'catch card names the shiny');
  await t.step(0.8); await calm(); await t.shot('caught');
  await need(() => !DBG.G.busy, 'battle ends');
  await t.step(0.5);
  const btn = '[data-m="team"]';
  if (await ev((s) => [...document.querySelectorAll(s)].some((e) => e.getClientRects().length), btn)) await t.tap(btn);
  else await ev(async () => { const M = await import('/src/menus.js'); DBG.run(M.MENUS.team); });
  await need(() => document.querySelector('.partym'), 'party opens');
  await t.step(0.8); await t.tap('.pcard[data-i="2"]'); await t.step(0.4);
  await need(() => document.querySelector('.shbadge') && !document.querySelector('.thumb:not(.ok)'), 'party shows the shiny badge and portraits');
  await t.step(1.2);
  t.check(await inside('.shbadge'), 'badge fits the screen');
  const bad = await t.audit('.overlay', 36); t.check(!bad.length, 'touch targets', bad.length ? bad : '');
  await t.shot('party', { draw: false });
  await t.tap('[data-lead]'); await t.step(0.4);
  if (await ev(() => !!DBG.topUI()?.opts)) { await t.tap('.choice button[data-i="0"]'); await t.step(0.4); }
  await t.tap('.modal .close'); await t.step(0.8);
  t.check(await ev(() => DBG.fol?.m.id === 'pikachu' && DBG.fol.m.shiny && !!DBG.fol.c.obj.getObjectByName('shiny-sparkles')), 'caught shiny follows');
};
