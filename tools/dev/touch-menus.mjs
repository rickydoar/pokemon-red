// Exercises every menu with real touch input.
// node tools/dev/touch.mjs '?debug' /tmp/out tools/dev/touch-menus.mjs --w 390 --h 844
// ONLY=party,map limits the sections; SHOTS=0 skips screenshots.
import { enter } from './game.mjs';

const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
const want = (k) => !only || only.includes(k);
const shots = process.env.SHOTS !== '0';

export default async function (t) {
  const { eval: ev, check } = t;
  const has = (sel) => ev((s) => !!document.querySelector(s), sel);
  const text = (sel) => ev((s) => document.querySelector(s)?.textContent.trim() ?? null, sel);
  const settle = async (s = 0.6) => { await t.sleep(30); await t.step(s); };
  const tap = async (sel, s = 0.3) => { await t.tap(sel); await settle(s); };
  const shot = async (name) => { if (shots) { await t.step(0.8); await t.shot(name, { draw: false }); } };
  const box = (sel) => ev((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, cx: r.left + r.width / 2, cy: r.top + r.height / 2 }; }, sel);
  const top = () => ev(() => DBG.topUI()?.title ?? (DBG.topUI()?.opts ? 'choice' : DBG.topUI()?.advance ? 'say' : null));

  t.check(await ev(() => document.documentElement.classList.contains('mobile')), 'mobile mode is on');

  /** Layout checks shared by every screen. */
  async function layout(name) {
    await t.step(0.8);
    const bad = await t.audit('.overlay', 36);
    check(!bad.length, `${name}: touch targets`, bad.length ? bad : '');
    const r = await ev(() => {
      const ov = [...document.querySelectorAll('.overlay')].pop(), m = ov.querySelector('.modal'), cs = getComputedStyle(ov);
      const L = parseFloat(cs.paddingLeft) - 1, T = parseFloat(cs.paddingTop) - 1, R = innerWidth - parseFloat(cs.paddingRight) + 1, B = innerHeight - parseFloat(cs.paddingBottom) + 1;
      const out = [], b = m.getBoundingClientRect();
      if (b.left < L || b.top < T || b.right > R || b.bottom > B) out.push(`modal outside safe area ${[b.left, b.top, b.right, b.bottom].map(Math.round)}`);
      const c = m.querySelector('header .close');
      if (c) { const q = c.getBoundingClientRect(), hit = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); if (!c.contains(hit)) out.push('close covered'); if (q.width < 43 || q.height < 43) out.push('close small'); }
      for (const k of m.querySelectorAll('kbd')) if (k.getClientRects().length) out.push('kbd visible');
      for (const e of m.querySelectorAll('*')) {
        if (e.closest('svg') || !e.getClientRects().length) continue;
        const s = getComputedStyle(e), q = e.getBoundingClientRect(), id = e.tagName.toLowerCase() + '.' + [...e.classList].join('.');
        if (/(auto|scroll|hidden)/.test(s.overflowY) && e.scrollHeight > e.clientHeight + 2 && e.clientHeight > 0) {
          if (s.overflowY === 'hidden' && !e.matches('.ddetail, .mapbox, .tcard2, .bar, .xp, .sbar, .iname small, .ph b, .pmv b, .own, .modal, .idetail')) out.push(`${id} clips ${e.scrollHeight - e.clientHeight}px`);
          if (s.overflowY !== 'hidden' && s.touchAction === 'none') out.push(`${id} cannot scroll by touch`);
        }
        if (/(auto|scroll)/.test(s.overflowX) === false && s.overflowX === 'hidden' && e.scrollWidth > e.clientWidth + 12 && e.matches('.body, .pdetail, .dright, .m-iscroll, .mside, .plist, .ilist, .dlist')) out.push(`${id} overflows sideways ${e.scrollWidth - e.clientWidth}px`);
        if (e.matches('h2, h3, .act, .purse, .mcmd, .pcard, .itile') && (q.left < L - 2 || q.right > R + 2)) out.push(`${id} sticks out`);
      }
      return out;
    });
    check(!r.length, `${name}: layout fits`, r.length ? r : '');
  }

  /** Drag a finger over a scroller and confirm it moves. Skips scrollers whose content fits. */
  async function swipe(sel, name, axis = 'y') {
    const info = await ev(([s, axis]) => {
      const e = document.querySelector(s); if (!e) return null;
      const max = axis === 'y' ? e.scrollHeight - e.clientHeight : e.scrollWidth - e.clientWidth;
      if (axis === 'y') e.scrollTop = 0; else e.scrollLeft = 0;
      const r = e.getBoundingClientRect();
      // Find a start point that is not on the 3D canvas.
      let x = r.left + r.width / 2, y = r.top + r.height * 0.75;
      if (axis === 'y') for (const f of [0.5, 0.8, 0.9, 0.2]) { const px = r.left + r.width * f; if (!document.elementFromPoint(px, y)?.matches('canvas')) { x = px; break; } }
      else { x = r.left + r.width * 0.8; y = r.top + r.height / 2; }
      return { max, x, y, d: Math.min(160, (axis === 'y' ? r.height : r.width) * 0.6) };
    }, [sel, axis]);
    if (!info) return check(false, `${name}: scroller ${sel} exists`);
    if (info.max < 12) return;
    const d = Math.max(info.d, 40);
    if (axis === 'y') await t.drag(info.x, info.y, info.x, info.y - d, 10); else await t.drag(info.x, info.y, info.x - d, info.y, 10);
    await t.sleep(250);
    const moved = await ev(([s, axis]) => { const e = document.querySelector(s), v = axis === 'y' ? e.scrollTop : e.scrollLeft; return v; }, [sel, axis]);
    check(moved > 5, `${name}: finger scrolls ${sel}`, Math.round(moved));
    await t.sleep(300);
    await ev(([s, axis]) => { const e = document.querySelector(s); if (axis === 'y') e.scrollTop = 0; else e.scrollLeft = 0; }, [sel, axis]);
  }

  const open = async (k, s = 0.8) => {
    await ev(async (k) => {
      const M = await import('/src/menus.js');
      DBG.run(k === 'menu' ? M.openMenu : k === 'pc' ? DBG.G.openPC : k === 'shop' ? DBG.G.openShop : k === 'end' ? DBG.G.ending : M.MENUS[k]);
    }, k);
    await t.until(() => !!document.querySelector('.overlay .modal'), 5);
    await settle(s);
  };
  const close = async () => { await tap('.overlay .close'); check(!(await has('.overlay')), 'close button dismisses'); await t.until(() => !DBG.G.busy, 3); };
  const viewerReady = () => t.until(() => { const c = document.querySelector('.stage canvas'); return c && !c.parentElement.classList.contains('loading'); }, 20);

  // ---------- title: help and name form ----------
  await t.step(1.2);
  if (shots) await ev(() => DBG.draw());
  const titlePick = async (i) => { await ev((i) => document.querySelector(`.tmenu [data-i="${i}"]`).click(), i); await settle(); };

  if (want('help')) {
    await titlePick('help');
    const txt = await text('.helpm .ctls');
    check(/stick/i.test(txt) && /Pinch/.test(txt) && /Unstick/.test(txt) && /Surge/.test(txt) && !/WASD|Esc|wheel|Shift/.test(txt), 'help lists touch controls');
    check((await ev(() => document.querySelector('.helpm .body').scrollTop)) === 0, 'help opens at the top');
    await layout('help'); await shot('help'); await swipe('.helpm .body', 'help');
    await tap('.helpm .act'); check(!(await has('.helpm')), 'help closes');
  }

  if (want('names')) {
    await titlePick('new');
    check(await has('form.names'), 'name form opens');
    const f = await ev(() => [...document.querySelectorAll('.names input')].map((i) => ({ fs: parseFloat(getComputedStyle(i).fontSize), hint: i.getAttribute('enterkeyhint'), focus: document.activeElement === i })));
    check(f.every((i) => i.fs >= 16), 'inputs are at least 16px', f.map((i) => i.fs));
    check(f.every((i) => i.hint), 'inputs have enterkeyhint', f.map((i) => i.hint));
    check(f.every((i) => !i.focus), 'keyboard stays closed on open');
    await layout('names'); await shot('names');
    await tap('.names input[name=a]', 0.1);
    check(await ev(() => document.activeElement?.name === 'a'), 'tap focuses the input');
    // Simulate the on-screen keyboard shrinking the visual viewport.
    const kb = Math.round(t.h * (t.h > t.w ? 0.45 : 0.55));
    await ev((kb) => {
      const v = visualViewport;
      Object.defineProperty(v, 'height', { configurable: true, get: () => innerHeight - kb });
      v.dispatchEvent(new Event('resize'));
    }, kb);
    await settle(0.4);
    const vis = await ev((kb) => [...document.querySelectorAll('.names input, .names button')].map((e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight - kb + 1; }), kb);
    check(vis.every(Boolean), 'form stays above the keyboard', vis);
    await shot('names-keyboard');
    await t.page.keyboard.press('Control+A'); await t.page.keyboard.type('Ash');
    await t.page.keyboard.press('Enter');
    check(await ev(() => document.activeElement?.name === 'b'), 'Enter moves to the next field');
    await ev(() => { delete visualViewport.height; visualViewport.dispatchEvent(new Event('resize')); });
    await settle(0.2);
    check(!(await has('.overlay.m-kb')), 'form returns when the keyboard closes');
    await tap('.names .bk'); check(!(await has('.names')), 'Back leaves the form');
  }

  // ---------- in game ----------
  await enter(t, {
    area: 'world', x: 0, z: 150,
    party: [['squirtle', 20], ['pikachu', 18], ['butterfree', 16], ['geodude', 15], ['charmander', 17], ['staryu', 14]],
    flags: { v_v_center: 1, v_p_center: 1, v_m_center: 1, v_c_center: 1 },
  });
  await ev(async () => {
    const { ITEMS, DEX } = await import('/src/data.js'), S = DBG.G.S;
    S.money = 9000; S.party[1].hp = 10; S.party[2].status = 'psn'; S.party[0].met = 'Pallet Town';
    for (const k of Object.keys(ITEMS)) if (!S.bag[k]) DBG.give(k, ITEMS[k].key ? 1 : 3);
    Object.keys(DEX).forEach((id, i) => { if (!S.dex[id] && i % 3 === 0) S.dex[id] = 1; });
    for (const id of ['pidgey', 'rattata', 'zubat']) S.box.push(DBG.makeMon(id, 8, { shiny: false }));
    DBG.G.refreshHud();
  });
  await t.step(1);
  if (shots) await ev(() => DBG.draw());

  if (want('safe')) {
    // Emulate a notch and home indicator.
    const ins = t.h > t.w ? { '--sat': '47px', '--sab': '34px' } : { '--sal': '47px', '--sar': '47px', '--sab': '21px' };
    await ev((ins) => { for (const k in ins) document.documentElement.style.setProperty(k, ins[k]); }, ins);
    for (const k of ['menu', 'team', 'bag', 'dex', 'map']) {
      await open(k); await layout(`${k} with safe areas`);
      if (k === 'bag') await shot('safe-bag');
      await close();
    }
    await ev((ins) => { for (const k in ins) document.documentElement.style.removeProperty(k); }, ins);
  }

  if (want('menu')) {
    await open('menu');
    check(await has('.mainmenu .mcmd.minor[data-i="unstick"]'), 'menu has Unstick');
    await layout('menu'); await shot('menu'); await swipe('.mainmenu .body', 'menu');
    await tap('.mainmenu [data-i="mute"]', 0.8);
    check(/Unmute/.test(await text('.mainmenu [data-i="mute"]')) && (await has('.mainmenu [data-i="unstick"]')), 'mute toggles and menu reopens');
    await tap('.mainmenu [data-i="mute"]', 0.8);
    await tap('.mainmenu [data-i="card"]', 0.8);
    check(await has('.cardm'), 'menu opens trainer card');
    await tap('.cardm .close', 0.8);
    check(await has('.mainmenu'), 'closing returns to the menu');
    await ev(() => { window.__u = DBG.G.unstick; window.__n = 0; DBG.G.unstick = () => { window.__n++; window.__open = !!document.querySelector('.overlay'); }; });
    await tap('.mainmenu [data-i="unstick"]');
    check(await ev(() => window.__n === 1 && !window.__open && !DBG.G.busy), 'Unstick closes the menu and calls G.unstick');
    await ev(() => { DBG.G.unstick = window.__u; });
  }

  async function viewerTest(name) {
    await viewerReady(); await t.step(0.6);
    await ev(async () => { const V = (await import('/src/hd/play/viewer.js')).viewer(); window.__V = V; window.__pokes = 0; V.__poke ||= V.poke; V.poke = () => { window.__pokes++; V.__poke(); }; });
    const tip = await ev(() => { const e = document.querySelector('.stage .tip'); return e && e.getClientRects().length ? e.textContent : ''; });
    check(/Tap/.test(tip) && !/Click/.test(tip), `${name}: viewer tip uses touch wording`, tip);
    const b = await box('.stage canvas');
    const st = () => ev(() => ({ rot: __V.st.rot, zoom: __V.st.zoom, pokes: __pokes }));
    const s0 = await st(), dx = Math.min(80, b.w * 0.35);
    await t.drag(b.cx - dx / 2, b.cy, b.cx + dx / 2, b.cy);
    const s1 = await st();
    check(s1.rot - s0.rot > 0.3 && s1.pokes === 0, `${name}: drag turns the model`, +(s1.rot - s0.rot).toFixed(2));
    const d = Math.min(b.w * 0.8, 200);
    await t.pinch(b.cx, b.cy, d * 0.5, d);
    const s2 = await st();
    check(s2.zoom < s1.zoom - 0.1 && s2.pokes === 0, `${name}: pinch zooms the model`, +s2.zoom.toFixed(2));
    await t.pinch(b.cx, b.cy, d, d * 0.6);
    await t.tapXY(b.cx, b.cy);
    check((await st()).pokes === 1, `${name}: tap greets`);
  }

  if (want('party')) {
    await open('team');
    await viewerReady();
    await layout('party'); await shot('party');
    const lead = () => ev(() => DBG.G.S.party[0].id);
    await tap('.pcard[data-i="0"]');
    check((await top()) === 'Pokémon' && !(await ev(() => [...document.querySelectorAll('.toast')].some((e) => /already in the lead/.test(e.textContent)))), 'tapping the lead only shows details');
    await tap('.pcard[data-i="1"]');
    check((await top()) === 'Pokémon' && (await text('.pdetail h3')) === 'Pikachu', 'first tap selects a party member');
    check(await ev(() => { const r = document.querySelector('[data-lead]')?.getBoundingClientRect(); return !!r && r.top >= 0 && r.bottom <= innerHeight; }), 'Make lead is visible');
    await shot('party-selected');
    await swipe('.pdetail', 'party'); await swipe('.partym .plist', 'party');
    await viewerTest('party');
    await tap('.pcard[data-i="1"]');
    check((await top()) === 'choice', 'second tap offers to make lead');
    await tap('.choice button[data-i="1"]');
    check((await lead()) === 'squirtle', 'cancel keeps the lead');
    await tap('[data-lead]');
    if ((await top()) === 'choice') await tap('.choice button[data-i="0"]');
    check((await lead()) === 'pikachu', 'Make lead button changes the lead');
    await close();
  }

  if (want('bag')) {
    await open('bag');
    await layout('bag'); await shot('bag');
    await swipe('.ilist', 'bag'); await swipe('.tabs', 'bag', 'x');
    await tap('.itile[data-i="tm_pulse"]', 0.6);
    check((await top()) === 'Bag' && /Water Pulse/.test(await text('.idetail h3')), 'first tap selects an item');
    await layout('bag TM'); await shot('bag-tm');
    await tap('.ptab[data-tab="1"]', 0.6);
    check(await ev(() => document.querySelector('.ptab.on').dataset.tab === '1' && document.querySelectorAll('.purse').length === 1), 'pocket tab switches');
    await tap('.itile[data-i="superpotion"]');
    await tap('.itile[data-i="potion"]');
    check((await top()) === 'Bag', 'selecting another item does not use it');
    await tap('[data-act="potion"]', 0.8);
    check((await top()) === 'Use Potion', 'action button uses the item');
    check(!(await has('[data-lead]')), 'picker has no Make lead');
    await viewerReady();
    await layout('picker'); await shot('picker');
    const hp = await ev(() => DBG.G.S.party.find((m) => m.id === 'pikachu').hp);
    const i = await ev(() => DBG.G.S.party.findIndex((m) => m.id === 'pikachu'));
    await tap(`.pcard[data-i="${i}"]`);
    check((await ev(() => DBG.G.S.party.find((m) => m.id === 'pikachu').hp)) > hp, 'picker acts on one tap');
    for (let n = 0; n < 6 && !(await has('.bagm')); n++) { await ev(() => DBG.topUI()?.advance?.()); await settle(0.3); }
    await settle(0.6);
    await tap('.itile[data-i="superpotion"]'); await tap('.itile[data-i="superpotion"]', 0.6);
    check((await top()) === 'Use Super Potion', 'second tap uses the item');
    await tap('.partym .close', 0.8);
    await close();
  }

  if (want('shop')) {
    await open('shop');
    await layout('shop'); await shot('shop'); await swipe('.ilist', 'shop');
    const n0 = await ev(() => DBG.G.S.bag.potion || 0);
    await tap('.itile[data-i="potion"]');
    check((await top()) === 'Poké Mart', 'first tap selects in the shop');
    await tap('[data-act="potion"]');
    check((await top()) === 'choice', 'Buy opens the quantity choice');
    await tap('.choice button[data-i="0"]', 0.6);
    check((await ev(() => DBG.G.S.bag.potion)) === n0 + 1, 'purchase completes');
    await tap('.itile[data-i="potion"]');
    check((await top()) === 'choice', 'second tap buys in the shop');
    await tap('.choice button:last-child');
    const bg = await ev(() => { const b = document.querySelector('[data-act]'); return b.matches(':hover') ? getComputedStyle(b).backgroundImage : 'none-hovered'; });
    check(/gradient|none-hovered/.test(bg), 'hover does not stick on the action button');
    await tap('.ptab[data-tab="sell"]', 0.6);
    check(/Sell/.test(await text('[data-act]')), 'sell tab switches');
    await close();
  }

  if (want('dex')) {
    await open('dex');
    await viewerReady();
    await layout('dex'); await shot('dex');
    await tap('.drow[data-i="pikachu"]', 0.6);
    check((await text('.dname h3')) === 'Pikachu', 'tapping a row shows its entry');
    await viewerTest('dex');
    await swipe('.dright', 'dex');
    await tap('.drow[data-i="ivysaur"]', 0.6);
    check((await text('.dname h3')) === '???', 'unknown entry shows');
    await swipe('.dlist', 'dex');
    await close();
  }

  if (want('card')) {
    await open('card'); await layout('card'); await shot('card'); await swipe('.cardm .body', 'card');
    await tap('.cardm .act'); check(!(await has('.cardm')), 'card closes');
  }

  if (want('pc')) {
    await open('pc'); await layout('pc'); await shot('pc');
    await tap('.pcard[data-i="p5"]', 0.6);
    check(await ev(() => DBG.G.S.party.length === 5 && DBG.G.S.box.length === 4), 'one tap stores a Pokémon');
    await tap('.pcard[data-i="b3"]', 0.6);
    check(await ev(() => DBG.G.S.party.length === 6), 'one tap withdraws a Pokémon');
    await close();
  }

  if (want('end')) {
    await open('end'); await layout('ending'); await shot('ending'); await swipe('.endm .body', 'ending');
    await tap('.endm .act'); check(!(await has('.endm')), 'ending closes');
  }

  if (want('generic')) {
    for (const cls of ['wide settings', 'screen settings']) {
      await ev(async (cls) => {
        const { modal } = await import('/src/ui.js');
        DBG.run(() => modal('Settings', cls, () => Array.from({ length: 24 }, (_, i) => `<button data-i="${i}">Option ${i} (Esc)</button>`).join(''), () => {}, { foot: [['Esc', 'Back']] }));
      }, cls);
      await settle(0.8);
      await layout(`generic ${cls}`);
      check(!/Esc/.test(await text('.settings .body')), 'key hints are stripped');
      await swipe('.settings .body', `generic ${cls}`);
      await close();
    }
  }

  if (want('map')) {
    await open('map');
    await layout('map'); await shot('map'); await swipe('.mside', 'map');
    const view = () => ev(() => { const v = document.querySelector('.bigmap').view; return { z: v.zoom, tz: v.tz, x: v.cx, y: v.cz, sel: (v.sel || v.hover)?.id || null }; });
    const at = (x, z) => ev(([x, z]) => { const c = document.querySelector('.bigmap'), v = c.view, r = c.getBoundingClientRect(), k = v.scale * r.width / c.width; return { x: r.left + r.width / 2 + (x - v.cx) * k, y: r.top + r.height / 2 + (z - v.cz) * k }; }, [x, z]);
    const worldAt = (x, y) => ev(([x, y]) => document.querySelector('.bigmap').view.toWorld({ clientX: x, clientY: y }), [x, y]);
    const b = await box('.bigmap');

    const r3 = await at(100, -192);
    await t.tapXY(r3.x, r3.y); await settle(0.5);
    check((await text('.minfo h3')) === 'Route 3' && (await view()).sel === 'route3', 'tapped zone stays inspected after lifting', await text('.minfo h3'));
    await shot('map-inspect');

    await tap('[data-z="in"]', 1);
    const v1 = await view(); check(v1.z > 1.4, 'zoom in button works', +v1.z.toFixed(2));
    await t.drag(b.cx, b.cy, b.cx - 50, b.cy - 40); await settle(0.2);
    const v2 = await view();
    check(v2.x > v1.x + 10 && v2.y > v1.y + 10, 'one finger pans the map');
    check((await text('.minfo h3')) === 'Route 3', 'panning keeps the inspected zone');
    const px = b.cx + 20, py = b.cy + 10, w0 = await worldAt(px, py);
    await t.pinch(px, py, 80, 140); await settle(0.2);
    const v3 = await view(), w1 = await worldAt(px, py);
    check(v3.z > v2.z * 1.5, 'pinch zooms the map', +v3.z.toFixed(2));
    check(Math.hypot(w1[0] - w0[0], w1[1] - w0[1]) < 4, 'pinch zooms around the midpoint', +Math.hypot(w1[0] - w0[0], w1[1] - w0[1]).toFixed(1));
    await tap('[data-z="out"]', 1);
    check((await view()).z < v3.z - 0.3, 'zoom out button works');
    await tap('[data-z="me"]', 1.2);
    const v4 = await view();
    check(v4.y > v3.y && (await text('.minfo h3')) === 'Pallet Town', 'find me recenters');

    const pin = await ev(() => { const p = document.querySelector('.bigmap').view.travel[0]; return [p.x, p.z, p.to]; });
    let p = await at(pin[0], pin[1]);
    await t.tapXY(p.x, p.y); await settle(0.5);
    check(await has('.m-go'), 'tapping a pin offers fast travel');
    await layout('map pin'); await shot('map-pin');
    p = await at(pin[0], pin[1]);
    await t.tapXY(p.x, p.y);
    check(await t.until((id) => DBG.G.area?.id === id && !DBG.G.busy, 15, pin[2]), 'tapping the pin again travels');

    await open('map');
    await tap('.mtravel [data-i="p_center"]');
    check(await t.until(() => DBG.G.area?.id === 'p_center' && !DBG.G.busy, 15), 'list entry travels');
  }
}
