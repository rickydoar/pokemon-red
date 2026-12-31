// Checks the confirmation shown before a move is forgotten, on every path that replaces a move.
// usage: node tools/dev/touch.mjs '?debug&low' /tmp/out tools/dev/forget-test.mjs [--desktop --w 960 --h 540]
import { enter } from './game.mjs';

const FOUR = ['watergun', 'tackle', 'tailwhip', 'withdraw'];

export default async (t) => {
  const ev = t.eval, touch = await ev(() => document.documentElement.classList.contains('mobile'));
  const press = async (x, y) => (touch ? t.tapXY(x, y) : t.page.mouse.click(x, y));
  const tap = async (sel) => { const p = await t.at(sel); await press(p.x, p.y); await t.step(0.1); return p; };
  const key = async (k, s = 0.1) => { await t.page.keyboard.press(k); await t.step(s); };
  const ui = () => ev(() => { const h = DBG.topUI(); return !h ? '' : h.opts ? (h.text.startsWith('Are you sure?') ? 'confirm' : 'choice') : h.advance ? 'say' : h.battleMsg ? 'msg' : h.bmenu ? 'menu' : h.title || 'other'; });
  const moves = () => ev(() => DBG.G.S.party[0].moves.map((m) => m.id).join(' '));
  const focus = () => ev(() => document.querySelector('#ui > .choice .focus')?.textContent);
  const until = async (want, max = 60) => {
    for (let s = 0; s < max; s += 0.2) {
      const u = await ui(); if (u === want) return true;
      await ev(() => { const h = DBG.topUI(); if (h?.advance) { h.advance(); h.advance(); } else if (h?.battleMsg) DBG.G.battle.clicked = true; });
      await t.step(0.2);
    }
    throw new Error(`never reached ${want || 'the end'} (at ${await ui()})`);
  };
  const team = (id, lv, list) => ev(([id, lv, list]) => { DBG.G.S.party.length = 0; DBG.addMon(DBG.makeMon(id, lv, { shiny: false, moves: list })); }, [id, lv, list]);
  const use = async (item) => {
    await ev((item) => { DBG.G.S.bag = {}; DBG.give(item, 1); DBG.press('KeyB'); }, item);
    await until('Bag'); await ev((item) => document.querySelector(`[data-i="${item}"]`).click(), item);
    await t.step(0.2); await ev(() => document.querySelector('.pcard[data-i="0"]').click());
    await until('choice'); await t.step(0.4);
  };
  const leave = async () => { for (let i = 0; i < 200 && (await ev(() => DBG.G.busy)); i++) { await ev(() => { const h = DBG.topUI(); if (h?.advance) { h.advance(); h.advance(); } else if (h?.api) h.api.close(); else if (h?.opts) h.onBack(); else if (h?.battleMsg) DBG.G.battle.clicked = true; }); await t.step(0.2); } };
  const row = (i) => `#ui > .choice button[data-i="${i}"]`, YES = row(0);

  await enter(t, { x: 0, z: 100, party: [['wartortle', 20, FOUR]] });
  await leave();
  const before = FOUR.join(' ');

  // TM, by keyboard
  await use('tm_pulse');
  await ev(() => { DBG.topUI().i = 1; DBG.topUI().refresh(); }); await key('Enter');
  t.check((await ui()) === 'confirm', 'TM: picking a move asks for confirmation');
  const text = await ev(() => document.querySelector('#ui > .dialog:not(.hidden) .txt').textContent);
  t.check(text.startsWith('Are you sure?') && text.includes('Tackle') && text.includes('Water Pulse'), 'the dialogue names both moves', text);
  t.check((await focus()) === 'No', 'cursor starts on No');
  await t.step(0.3); await t.shot('confirm');
  const seen = [];
  for (let i = 0; i < 9; i++) { await key(['Enter', 'Space', 'e'][i % 3]); seen.push(await ui()); }
  t.check(seen.every((u, i) => u === (i % 2 ? 'confirm' : 'choice')) && (await moves()) === before, 'mashing confirm cycles between the two questions', seen.join(' '));
  t.check((await ev(() => DBG.topUI().i)) === 1, 'the move choice keeps its cursor');

  await t.page.keyboard.down('Enter'); await t.step(0.1);
  for (let i = 0; i < 6; i++) { await t.page.keyboard.down('Enter'); await t.step(0.1); }
  await t.page.keyboard.up('Enter'); await t.step(0.1);
  t.check((await ui()) === 'confirm' && (await moves()) === before, 'holding confirm changes nothing');
  await key('Escape');
  t.check((await ui()) === 'choice', 'back returns to the move choice');

  // Every part of every row: the next press in the same spot lands on "No".
  await t.step(0.4);
  for (let i = 0; i < 4; i++) for (const f of [0.1, 0.5, 0.9]) {
    const r = await t.at(row(i)), x = r.x + (f - 0.5) * r.w;
    await press(x, r.y); await t.step(0.25);
    const under = await ev(([x, y]) => document.elementFromPoint(x, y)?.closest('button')?.textContent, [x, r.y]);
    const bad = await t.audit('#ui > .choice', 30);
    t.check(under === 'No' && !bad.length, `No sits under row ${i} at ${f}`, under === 'No' && !bad.length ? '' : [under, bad]);
    if (i === 3 && f === 0.5) await t.shot('confirm-clicked', { draw: false });
    for (let k = 0; k < 5; k++) { await press(x, r.y); await t.step(0.1); }
    t.check((await ui()) === 'choice' && (await moves()) === before, `repeated presses on row ${i} at ${f} keep the moves`);
  }
  await tap(row(1)); await t.step(0.2); await tap(YES);
  t.check((await moves()) === 'watergun waterpulse tailwhip withdraw', 'TM: Yes replaces the move');
  await leave();

  // Rare Candy, by keyboard
  await team('wartortle', 21, FOUR); await use('rarecandy');
  await key('Enter'); t.check((await ui()) === 'confirm', 'Rare Candy asks');
  await key('ArrowUp'); t.check((await focus()) === 'Yes', 'arrow moves to Yes');
  await key('Enter'); t.check((await moves()).startsWith('hydropump'), 'Rare Candy: Yes replaces the move');
  await leave();

  // Evolution
  const FIRE = ['scratch', 'growl', 'ember', 'bite'];
  await team('charmeleon', 36, FIRE);
  await ev(async () => { const b = await import('/src/battle.js'); DBG.run(async () => { DBG.clock.skip = true; const p = b.evolve(DBG.G.S.party[0], 'charizard'); DBG.clock.skip = false; await p; }); });
  await until('choice'); await key('Enter');
  t.check((await ui()) === 'confirm', 'evolution asks');
  await key('Escape'); await key('Escape'); await leave();
  t.check((await moves()) === FIRE.join(' '), 'giving up keeps the moves');

  // Autopilot
  const auto = await ev(async (FOUR) => {
    const b = await import('/src/battle.js'), out = [];
    for (const f of ['autoBattle', 'autoDialog']) {
      const m = DBG.makeMon('wartortle', 20, { moves: FOUR }); DBG.G[f] = true;
      out.push(await b.learnMove(m, 'hydropump', async () => {})); DBG.G[f] = false;
    }
    return out;
  }, FOUR);
  t.check(auto.every(Boolean), 'autopilot replaces moves without asking', auto);

  // Level-up in battle
  await team('wartortle', 21, FOUR);
  await ev(() => { const m = DBG.G.S.party[0]; m.exp = 22 ** 3 - 1; const f = DBG.makeMon('magikarp', 5, { shiny: false, moves: ['harden'] }); f.hp = 1; DBG.fight({ foes: [f], biome: 'meadow' }); });
  for (let i = 0; i < 5; i++) {
    await until('menu'); await ev(() => document.querySelector('.bmenu [data-i="fight"]').click()); await t.step(0.3);
    await ev(() => document.querySelector('.bmenu [data-i="0"]').click()); await t.step(0.3);
    for (let s = 0; s < 200; s++) { const u = await ui(); if (u === 'choice' || u === 'menu') break; await ev(() => { if (DBG.topUI()?.battleMsg) DBG.G.battle.clicked = true; }); await t.step(0.2); }
    if ((await ui()) === 'choice') break;
  }
  await t.step(0.7); await t.sleep(600);
  const p = await tap(row(2));
  t.check((await ui()) === 'confirm' && (await focus()) === 'No', 'battle level-up asks');
  await t.step(0.7); await ev(() => { Object.assign(DBG.POST, { impact: 0, flash: 0, aberration: 0, radialBlur: 0 }); if (DBG.POST.shock) DBG.POST.shock.strength = 0; }); await t.shot('confirm-battle');
  await press(p.x, p.y); await t.step(0.1); t.check((await ui()) === 'choice' && (await moves()) === before, 'battle: pressing the same spot returns');
  await t.step(0.7); await t.sleep(600); await tap(row(2)); await t.step(0.7); await t.sleep(600); await tap(YES);
  t.check((await moves()).split(' ')[2] === 'hydropump', 'battle: Yes replaces the move');
  await leave();
};
