// A rare encounter on a phone: the beacon, the entrance, a Dragon move, the Pokédex and the map.
// usage: node tools/dev/touch.mjs '?debug&low' /tmp/out tools/dev/touch-rare.mjs [--w 844 --h 390]
import { enter } from './game.mjs';

export default async (t) => {
  const shot = async (n) => { await t.eval(() => { Object.assign(DBG.POST, { impact: 0, flash: 0, aberration: 0, radialBlur: 0 }); if (DBG.POST.shock) DBG.POST.shock.strength = 0; }); return t.shot(n); };
  const need = async (fn, what, max = 30) => { const ok = await t.until(fn, max); t.check(ok, what); if (!ok) throw new Error('gave up waiting: ' + what); };
  const fits = async (what, sels) => {
    const bad = await t.eval((sels) => sels.flatMap((s) => { const e = document.querySelector(s); if (!e) return [s + ' missing']; const r = document.createRange(); r.selectNodeContents(e); const b = r.getBoundingClientRect(); return b.left < -1 || b.right > innerWidth + 1 || b.top < -1 || b.bottom > innerHeight + 1 ? [`${s} [${[b.left, b.top, b.right, b.bottom].map(Math.round)}]`] : []; }), sels);
    t.check(!bad.length, what + ' fits', bad.length ? bad : '');
  };
  const open = async (m) => { await t.eval(async (m) => { const { MENUS } = await import('/src/menus.js'); DBG.run(() => MENUS[m]()); }, m); await t.step(0.8); };
  const close = async () => { await t.eval(() => DBG.topUI().api.close()); await t.step(0.3); };

  await enter(t, { x: 0, z: 116, party: [['dragonair', 45, ['dragonpulse', 'dragonbreath', 'twister', 'hyperbeam']]] });
  await t.eval(() => { Object.assign(DBG.G.S.dex, { dratini: 2, chansey: 2, mew: 1 }); document.getElementById('banner')?.replaceChildren(); });
  await t.eval(async () => { await DBG.rare.roam('chansey', { dist: 8, side: 0.25, shiny: false }); });
  await t.step(0.8); await fits('toast', ['.raretoast']); await shot('roam');

  await open('dex');
  await t.eval(() => { const h = DBG.topUI(); h.i = h.btns().findIndex((b) => b.dataset.i === 'dratini'); h.refresh(); });
  await t.sleep(1500); await t.step(1); await shot('dex');
  await t.eval(() => document.querySelector('.rarenote')?.scrollIntoView({ block: 'center' })); await t.step(0.3); await shot('dex-habitat');
  await close();
  await open('map');
  t.check(await t.eval(() => !!document.querySelector('.minfo .rarechip')), 'map shows rare sightings');
  await t.eval(() => document.querySelector('.minfo .rarechip')?.scrollIntoView({ block: 'nearest' })); await t.step(0.3); await shot('map');
  await close();

  await t.eval(() => { DBG.rare('dragonite', { lv: 55, shiny: false, moves: ['dragonclaw'] }); });
  await need(() => !!document.querySelector('.rarecer'), 'entrance card');
  await t.step(1.1); await fits('entrance card', ['.rarecer small', '.rarecer h1', '.rarecer p']); await shot('entrance');
  await need(() => !!DBG.topUI()?.battleMsg, 'announcement'); await t.step(0.6); await fits('announcement', ['.bmsg', '.bcard.foe .raretag']); await shot('message');
  await need(() => !!DBG.topUI()?.bmenu, 'battle menu'); await t.step(1.2); await t.sleep(500);
  await fits('battle cards', ['.bcard.foe', '.bcard.me']); await shot('battle');
  await t.tap('.bmenu [data-i="fight"]'); await t.step(0.8); await t.sleep(300); await shot('moves');
  await t.eval(() => { const B = DBG.G.battle, use = B.useMove.bind(B); B.useMove = (A, D, a) => use(A, D, { ...a, script: { dmg: 0.2, crit: false, miss: false } }); });
  await t.tap('.bmenu [data-i="0"]'); await t.step(1.0); await shot('move');
  await need(() => !!DBG.topUI()?.bmenu, 'turn ends');
};
