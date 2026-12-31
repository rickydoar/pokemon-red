// Plays battles by touch: menus, skipping, ceremonies and evolution.
// usage: node tools/dev/touch.mjs '?debug&low' /tmp/out tools/dev/touch-battle.mjs [--w 844 --h 390]
// ONLY=trainer,wild,gym limits the run to some parts. SAFE=1 fakes notch insets.
import { enter } from './game.mjs';

const only = (process.env.ONLY || 'trainer,wild,gym').split(',');
const MOVES4 = ['flamethrower', 'thundershock', 'waterpulse', 'harden'];

export default async (t) => {
  const { w, h } = t, tall = w / h <= 1.2;
  const sel = (i) => `.bmenu [data-i="${i}"]`;
  const page = () => t.eval(() => (DBG.topUI()?.bmenu ? DBG.G.battle.menu.dataset.page : ''));
  const has = (s) => t.eval((s) => !!document.querySelector(s), s);
  const logged = (s) => t.eval((s) => (DBG.G.log || []).some((l) => l.includes(s)), s);
  const need = async (fn, what, max = 40, arg) => { const ok = await t.until(fn, max, arg); t.check(ok, what); if (!ok) throw new Error('gave up waiting: ' + what); };
  const onPage = (p) => need((p) => DBG.topUI()?.bmenu && DBG.G.battle.menu.dataset.page === p, `menu shows ${p}`, 40, p);
  const seen = (s, what = s, max = 40) => need((s) => !!document.querySelector(s), `shows ${what}`, max, s);
  // Menus ignore taps for a moment after opening.
  const settle = async () => { await t.step(0.7); await t.sleep(520); };
  const tap = async (i, next) => { await t.sleep(220); await t.tap(sel(i)); if (next) { await onPage(next); await t.step(0.6); } };
  const skip = async () => { await t.tapXY(w * 0.5, h * (tall ? 0.4 : 0.45)); await t.step(0.1); };
  // Post effects only fade while frames are drawn, and the harness rarely draws.
  const shot = async (name, o = {}) => {
    if (o.draw !== false) await t.eval(() => { Object.assign(DBG.POST, { impact: 0, flash: 0, aberration: 0, radialBlur: 0 }); if (DBG.POST.shock) DBG.POST.shock.strength = 0; });
    return t.shot(name, o);
  };
  const audit = async (what, root = '.bhud') => { const bad = await t.audit(root, 43); t.check(!bad.length, `${what}: touch targets fit`, bad.length ? bad : ''); };

  // Advance, tapping through messages, until `fn` holds.
  const through = async (fn, what, max = 60, arg) => {
    for (let s = 0; s < max; s += 0.3) {
      if (await t.eval(fn, arg)) return t.check(true, what);
      if (await t.eval(() => !!DBG.topUI()?.battleMsg)) { await t.step(0.2); await skip(); }
      await t.step(0.3); await t.sleep(5);
    }
    t.check(false, what); throw new Error('gave up waiting: ' + what);
  };
  const toMenu = async (p = 'root') => { await through((p) => DBG.topUI()?.bmenu && DBG.G.battle.menu.dataset.page === p, `reaches ${p} menu`, 60, p); await settle(); };
  const toEnd = () => through(() => !DBG.G.battle && !DBG.G.busy, 'battle ends');

  // Elements that leave the safe area or overlap each other.
  const layout = (what, parts, apart = []) => t.eval(([parts, apart]) => {
    const cs = getComputedStyle(document.documentElement), inset = (k) => parseFloat(cs.getPropertyValue(k)) || 0;
    const box = (s) => { const e = document.querySelector(s); return e && e.getClientRects().length ? e.getBoundingClientRect() : null; };
    const bad = [];
    for (const s of parts) {
      const b = box(s); if (!b) { bad.push(s + ' missing'); continue; }
      if (b.left < inset('--sal') - 1 || b.top < inset('--sat') - 1 || b.right > innerWidth - inset('--sar') + 1 || b.bottom > innerHeight - inset('--sab') + 1) bad.push(`${s} outside [${[b.left, b.top, b.right, b.bottom].map(Math.round)}]`);
    }
    for (const [a, c] of apart) {
      const A = box(a), C = box(c); if (!A || !C) continue;
      if (Math.min(A.right, C.right) - Math.max(A.left, C.left) > 2 && Math.min(A.bottom, C.bottom) - Math.max(A.top, C.top) > 2) bad.push(`${a} overlaps ${c}`);
    }
    return bad;
  }, [parts, apart]).then((bad) => t.check(!bad.length, `${what}: layout`, bad.length ? bad : ''));
  const HUD = ['.bcard.me', '.bcard.foe', '.bmute', '.bmenu'];
  const APART = [['.bcard.me', '.bcard.foe'], ['.bmute', '.bcard.me'], ['.bmute', '.bcard.foe'], ['.bmute', '.bmenu'], ['.bcard.me', '.bmenu']];

  // Both fighters' bodies project onto open screen.
  const framed = async (what, sides = ['P', 'E']) => {
    await t.step(1.5);
    const r = await t.eval(async (sides) => {
      const B = DBG.G.battle, c = B.camera; c.updateMatrixWorld();
      let hull = null; try { hull = (await import('/src/hd/battle/framing.js')).hull; } catch (e) { /* built game */ }
      const m = B.menu.getBoundingClientRect();
      return sides.map((k) => B[k]).map((s) => {
        const pts = hull ? hull(s) : [s.home.clone().setY(s.cy)];
        let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
        for (const p of pts) { p.project(c); const x = (p.x / 2 + 0.5) * innerWidth, y = (0.5 - p.y / 2) * innerHeight; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
        const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
        const covered = (Math.max(0, Math.min(x1, m.right) - Math.max(x0, m.left)) * Math.max(0, Math.min(y1, m.bottom) - Math.max(y0, m.top))) / Math.max(1, (x1 - x0) * (y1 - y0));
        return { id: s.id, ok: cx > 0 && cx < innerWidth && cy > 0 && cy < innerHeight && x0 > -innerWidth * 0.08 && x1 < innerWidth * 1.08 && covered < 0.15, box: [x0, y0, x1, y1].map(Math.round), covered: +covered.toFixed(2) };
      });
    }, sides);
    for (const f of r) t.check(f.ok, `${what}: ${f.id} in view`, f.ok ? '' : f);
  };
  // Titles stay on one line inside the screen.
  const titles = async (what) => {
    const bad = await t.eval(() => [...document.querySelectorAll('.vsn, .bcer:not(.out) h1, .bcer:not(.out).clash b, .bcer:not(.out) small, .bcer:not(.out) p, .evo-card.on h1, .evo-card.on p, .lvl')].filter((e) => e.textContent).flatMap((e) => {
      const r = document.createRange(); r.selectNodeContents(e); const b = e.matches('.lvl') ? e.getBoundingClientRect() : r.getBoundingClientRect();
      return b.left < -1 || b.right > innerWidth + 1 || b.top < -1 || b.bottom > innerHeight + 1 ? [`${e.textContent.slice(0, 30)} [${[b.left, b.top, b.right, b.bottom].map(Math.round)}]`] : [];
    }));
    t.check(!bad.length, `${what}: text fits`, bad.length ? bad : '');
  };
  // A tap cuts a ceremony shot short.
  const skipShot = async (what) => {
    await t.eval(() => { window.__shot = DBG.G.battle.director.cur; });
    await skip(); await t.step(0.1);
    t.check(await t.eval(() => { const D = DBG.G.battle?.director; return !D || D.cur !== window.__shot || !D.drive; }), `tap skips ${what}`);
  };
  const skipMsg = async (what) => {
    await need(() => DBG.topUI()?.battleMsg, `${what} message`);
    await t.step(0.2); await t.eval(() => { window.__ui = DBG.topUI(); });
    await skip();
    t.check(await t.eval(() => DBG.topUI() !== window.__ui), `tap skips ${what}`);
  };
  // Make the next moves land for a fixed share of HP.
  const rig = (who, dmg) => t.eval(([who, dmg]) => {
    const B = DBG.G.battle;
    if (!B.__use) { B.__use = B.useMove.bind(B); B.__rig = {}; B.useMove = (A, D, a) => { const k = A.mine ? 'p' : 'e', v = B.__rig[k]; if (v === undefined) return B.__use(A, D, a); delete B.__rig[k]; return B.__use(A, D, { ...a, mv: { id: A.mine ? a.mv.id : 'tackle', pp: 9 }, script: { dmg: v, crit: false, miss: false } }); }; }
    B.__rig[who] = dmg;
  }, [who, dmg]);
  const fight = (o) => t.eval((o) => { DBG.G.log = []; DBG.fight(o); }, o);
  const team = (list) => t.eval((list) => { DBG.G.S.party.length = 0; for (const [id, lv, moves] of list) DBG.addMon(DBG.makeMon(id, lv, { shiny: false, moves })); }, list);

  const party = [['charmeleon', 30, MOVES4], ['butterfree', 30, MOVES4], ['pikachu', 30, MOVES4], ['wartortle', 30, MOVES4], ['jigglypuff', 30, MOVES4], ['pidgeotto', 30, MOVES4]];
  await enter(t, { x: 0, z: 100, party });
  t.check(await has('html.mobile'), 'touch mode is on');
  if (process.env.SAFE) await t.eval((tall) => { const s = document.documentElement.style; for (const [k, v] of Object.entries(tall ? { t: 47, b: 34 } : { l: 47, r: 47, b: 21 })) s.setProperty('--sa' + k, v + 'px'); }, tall);

  if (only.includes('trainer')) {
    await t.eval(() => {
      for (const k of ['greatball', 'potion', 'superpotion', 'revive', 'fullheal', 'ether']) DBG.give(k, 3);
      const S = DBG.G.S; S.surge = 30; S.party[0].hp -= 25; S.party[2].status = 'par';
    });
    await fight({ team: [['geodude', 28, ['harden']], ['onix', 28, ['harden']]], biome: 'meadow', trainer: { name: 'Rocket Recruiter', look: 'recruiter' } });
    await seen('.versus', 'versus banner'); await t.step(0.8);
    await titles('versus'); await shot('01-versus');
    await skipShot('intro');
    await skipMsg('trainer greeting');

    await onPage('root'); await settle();
    await audit('commands'); await layout('commands', HUD, APART); await framed('commands'); await shot('02-commands');
    t.check(await t.eval(() => getComputedStyle(document.querySelector('.cmd.c-bag')).transform === 'none'), 'no cursor offset on commands');

    // mute
    const was = await t.eval(() => !!DBG.audio.muted);
    await t.tap('.bmute'); t.check((await t.eval(() => !!DBG.audio.muted)) !== was && (await t.eval(() => document.querySelector('.bmute').classList.contains('muted') === !!DBG.audio.muted)), 'mute button toggles sound');
    await t.tap('.bmute'); t.check((await t.eval(() => !!DBG.audio.muted)) === was, 'mute button toggles back');

    // run is refused in a trainer battle
    await tap('run'); await t.step(0.4);
    t.check(await logged("There's no running"), 'run explains refusal');
    await layout('refusal', ['.bmsg'], [['.bmsg', '.bmenu'], ['.bmsg', '.bcard.me'], ['.bmsg', '.bmute']]); await shot('03-refusal', { draw: false });

    // uncharged surge
    await tap('surge'); await t.step(0.4);
    t.check(await has('.btip'), 'uncharged Surge explains itself');
    await layout('surge tip', ['.btip'], [['.btip', '.bmenu'], ['.btip', '.bmute']]); await shot('04-surge-tip', { draw: false });
    await tap('surge'); t.check(!(await has('.btip')), 'second tap hides the tip');

    // moves
    await tap('fight', 'fight');
    await audit('moves'); await layout('moves', HUD, [...APART, ['.bcard.foe', '.bmenu']]);
    const cut = await t.eval(() => [...document.querySelectorAll('.mv')].flatMap((m) => {
      const r = m.getBoundingClientRect();
      return [...m.querySelectorAll('b, span, .pp, em')].filter((e) => { const b = e.getBoundingClientRect(); return !b.width || e.scrollWidth > e.clientWidth + 1 || b.right > r.right + 1 || b.left < r.left - 1 || parseFloat(getComputedStyle(e).fontSize) < 10; }).map((e) => e.textContent);
    }));
    t.check(!cut.length, 'move details readable', cut.length ? cut : '');
    await framed('moves'); await shot('05-moves');
    await tap('surge'); t.check(await has('.btip'), 'Surge tip on the move page'); await t.step(0.3); await layout('surge tip on moves', ['.btip']);
    await tap('back', 'root');

    // bag and targets
    await tap('bag', 'bag');
    await audit('bag'); await layout('bag', HUD, APART);
    if (!tall) await framed('bag');
    await shot('06-bag', { draw: !tall });
    const L = await t.eval(() => { const l = document.querySelector('.bmenu .list'); l.scrollTop = 0; const b = l.getBoundingClientRect(); return { x: b.left + b.width / 2, y0: b.bottom - 20, y1: b.top + 20, over: l.scrollHeight - l.clientHeight }; });
    if (L.over > 10) {
      await t.sleep(200); await t.drag(L.x, L.y0, L.x, L.y1, 10); await t.sleep(400);
      t.check(await t.eval(() => document.querySelector('.bmenu .list')?.scrollTop > 5), 'bag scrolls by finger');
      t.check((await page()) === 'bag', 'scrolling picks nothing');
    }
    await tap('pokeball'); t.check((await page()) === 'bag', 'disabled ball does nothing');
    await tap('potion', 'target');
    await audit('targets'); await layout('targets', HUD, APART); await shot('07-targets', { draw: false });
    await tap('back', 'bag'); await tap('potion', 'target');
    const hp0 = await t.eval(() => DBG.G.S.party[0].hp);
    await tap('0');
    await through(() => DBG.topUI()?.battleMsg, 'potion message');
    t.check((await t.eval(() => DBG.G.S.party[0].hp)) > hp0, 'potion heals the chosen target');
    await t.step(0.3); await layout('message', ['.bmsg']); await shot('08-message');

    // A tap meant for a message must not press the menu that replaces it.
    await through(() => DBG.topUI()?.bmenu || (DBG.topUI()?.battleMsg && /Defense/.test(DBG.G.battle.msgEl.textContent)), 'turn winds down');
    if (await t.eval(() => !!DBG.topUI()?.battleMsg)) { await t.step(0.2); await skip(); }
    await onPage('root');
    const p = await t.at(sel('bag'));
    await t.tapXY(p.x, p.y);
    t.check((await page()) === 'root', 'tap right after the menu opens is ignored');
    await settle();

    // switching
    await tap('team', 'team');
    await audit('team'); await layout('team', HUD, APART); await t.step(1); await shot('09-team');
    await tap('0'); t.check((await page()) === 'team', 'cannot switch to the active Pokémon');
    await tap('5');
    await toMenu();
    t.check((await t.eval(() => DBG.G.battle.P.id)) === 'pidgeotto', 'switches to the last team member');

    // A finger that went down before the menu opened does not activate it.
    const q = await t.at(sel('fight'));
    await tap('fight', 'fight'); await tap('3');
    await t.step(0.3);
    await t.down(3, q.x, q.y);
    await onPage('root'); await t.sleep(600);
    await t.up(3); await t.sleep(100);
    t.check((await page()) === 'root', 'held finger does not press a new menu');
    await settle();

    // surge
    await t.eval(() => { DBG.G.S.surge = 100; });
    await tap('bag', 'bag'); await tap('back', 'root');
    t.check(await has('.surge.ready'), 'Surge shows ready');
    await tap('surge', 'fight');
    t.check(await t.eval(() => DBG.G.battle.armed && !!document.querySelector('.surge.armed')), 'Surge arms');
    t.check(await t.eval(() => { const s = document.querySelector('.surge.armed span'); return s.scrollWidth <= s.clientWidth + 1; }), 'armed label fits');
    await shot('10-armed');
    await tap('surge', 'fight'); t.check(await t.eval(() => !DBG.G.battle.armed), 'Surge disarms');
    await tap('surge', 'fight');
    await t.eval(() => { DBG.G.keepFloats = true; });
    await rig('p', 2); await tap('2');
    await seen('.surgecut', 'Surge cut-in'); await t.step(0.5);
    await titles('surge cut-in'); await shot('11-surge');
    await seen('#floats .float.num', 'damage number'); await t.step(0.3);
    await layout('damage number', ['#floats .float.num']); await shot('11b-damage');
    await t.eval(() => { DBG.G.keepFloats = false; });
    await toMenu();
    t.check(await logged('used Surge Water Pulse'), 'Surge attack fires');

    // forced switch
    await rig('e', 2); await tap('fight', 'fight'); await tap('3');
    await toMenu('pick');
    await audit('forced switch'); await layout('forced switch', ['.bmenu', '.bmute', '.bcard.foe'], [['.bmute', '.bmenu']]); await framed('forced switch', ['E']); await shot('12-forced');
    await tap('3');
    await toMenu();
    t.check((await t.eval(() => DBG.G.battle.P.id)) === 'wartortle', 'forced switch sends out the pick');
    await rig('p', 2); await tap('fight', 'fight'); await tap('2');
    await toEnd();
  }

  if (only.includes('wild')) {
    await team([['charizard', 40, MOVES4]]);
    await fight({ team: [['caterpie', 5, ['harden']]], biome: 'meadow' });
    await toMenu();
    await tap('run'); await toEnd();
    t.check(await logged('Got away safely'), 'runs from a wild battle');

    await fight({ team: [['butterfree', 5, ['harden']]], biome: 'meadow' });
    await toMenu();
    await t.eval(() => { DBG.G.forceCatch = true; });
    await tap('bag', 'bag'); await tap('pokeball');
    await seen('.bcer.gotcha', 'gotcha card'); await t.step(0.9);
    await titles('gotcha'); await layout('gotcha', ['.gotcha h1', '.bmute'], [['.bmute', '.gotcha h1'], ['.bmute', '.gotcha small']]); await shot('13-gotcha');
    await skipMsg('catch');
    await toEnd();
    await t.eval(() => { DBG.G.forceCatch = false; });
  }

  if (only.includes('gym')) {
    await team([['charmander', 15, ['flamethrower', 'thundershock', 'waterpulse', 'harden']], ['bulbasaur', 60]]);
    await t.eval(() => { const S = DBG.G.S; S.name = 'Maximilianus'; S.badges = []; S.party[0].exp = 16 ** 3 - 1; });
    await fight({ team: [['geodude', 12, ['harden']], ['butterfree', 12, ['harden']]], biome: 'rock', trainer: { name: 'Leader Brock', look: 'brock', boss: true } });
    await seen('.bcer.leader', 'leader intro'); await t.step(1.4);
    await titles('leader'); await shot('14-leader'); await skipShot('leader intro');
    await seen('.bcer.clash', 'versus clash'); await t.step(0.8);
    await titles('clash'); await layout('clash', ['.clash-a b', '.clash-b b'], [['.bmute', '.clash-b b'], ['.clash-a b', '.clash-b b']]); await shot('15-clash'); await skipShot('clash');

    await toMenu(); await framed('gym'); await shot('16-gym');
    await rig('p', 2); await tap('fight', 'fight'); await tap('2');
    await through(() => !!document.querySelector('.bcer.lvl'), 'shows level up'); await t.step(1.3);
    await titles('level up'); await layout('level up', ['.lvl'], [['.lvl', '.bmsg'], ['.lvl', '.bcard.me'], ['.lvl', '.bmute']]); await shot('17-level');
    await through(() => !!document.querySelector('#ui > .choice'), 'asks which move to forget'); await settle();
    await audit('move learning', '#ui > .choice'); await layout('move learning', ['#ui > .choice'], [['#ui > .choice', '#ui > .dialog']]); await shot('18-learn');
    await t.tap('#ui > .choice button[data-i="3"]');
    await need(() => DBG.topUI()?.text?.startsWith('Are you sure?'), 'asks to confirm the replacement', 5); await settle();
    await audit('confirm replacement', '#ui > .choice'); await layout('confirm replacement', ['#ui > .choice']); await shot('18-confirm');
    await t.tap('#ui > .choice button[data-i="0"]');
    t.check(await t.eval(() => DBG.G.S.party[0].moves[3].id !== 'harden'), 'learns the new move');

    await through(() => !!document.querySelector('.bcer.last'), 'shows last Pokémon'); await t.step(0.7);
    await titles('last stand'); await shot('19-last'); await skipShot('last stand');
    await toMenu();
    await rig('p', 2); await tap('fight', 'fight'); await tap('2');
    await through(() => !!document.querySelector('.bcer.award'), 'shows badge award'); await t.step(2.4);
    await titles('award'); await shot('20-award'); await skipShot('badge award');

    await through(() => !!document.querySelector('.evo-msg')?.textContent, 'evolution starts'); await t.step(0.6);
    await layout('evolution message', ['.evo-msg']); await shot('21-evolving');
    await skip(); t.check(await t.eval(() => !document.querySelector('.evo-msg').textContent), 'tap skips evolution message');
    await seen('.evo-card.on', 'evolution card', 20); await t.step(1.8);
    await titles('evolution'); await layout('evolution', ['.evo-card h1', '.evo-msg'], [['.evo-card', '.evo-msg']]); await shot('22-evolved');
    await skip();
    t.check(await t.until(() => !document.querySelector('.evo'), 1.4), 'tap skips the end of evolution');
    for (let i = 0; i < 100 && (await t.eval(() => DBG.G.busy)); i++) {
      if (await has('#ui > .choice')) { await settle(); await t.tap('#ui > .choice button:last-child'); }
      else await t.eval(() => DBG.topUI()?.advance?.());
      await t.step(0.2);
    }
    t.check((await t.eval(() => DBG.G.S.party[0].id)) === 'charmeleon', 'evolution completes');

    // The trailer has no mute button.
    await fight({ team: [['caterpie', 5, ['harden']]], biome: 'meadow' });
    await t.eval(() => { DBG.G.trailer = true; });
    await seen('.bhud', 'trailer battle');
    t.check(!(await has('.bmute')), 'no mute button in the trailer');
    await t.eval(() => { DBG.G.trailer = false; });
  }
};
