// Exercises the campaign map with mouse and keyboard, or with touch.
// node tools/dev/shot.mjs '?debug' /tmp/map tools/dev/campaign-map.mjs --w 1280 --h 720
// node tools/dev/touch.mjs '?debug' /tmp/map tools/dev/campaign-map.mjs [--w 844 --h 390]
// SHOTS=0 skips screenshots.

export default async function (t) {
  const touch = !!t.tap, ev = t.eval, fails = [];
  const check = (ok, what, info = '') => { if (touch) return t.check(ok, what, info); console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${info !== '' ? ' ' + JSON.stringify(info) : ''}`); if (!ok) fails.push(what); return ok; };
  const shot = async (n) => { if (process.env.SHOTS !== '0') await (touch ? t.shot(n, { draw: false }) : t.page.screenshot({ path: `${t.out}/${n}.png` })); };
  const step = (s = 0.5) => ev((s) => DBG.adv(s), s);
  const key = async (k, s = 0.4) => { await ev((k) => DBG.press(k), k); await step(s); };
  const click = async (sel) => {
    if (touch) await t.tap(sel);
    else { const p = await ev((sel) => { const e = document.querySelector(sel); e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, sel); await t.page.mouse.click(...p); }
    await step(0.5);
  };
  const view = () => ev(() => { const v = document.querySelector('.bigmap')?.view; return v && { mode: v.mode, z: v.tz, x: v.tcx, y: v.tcz, sel: v.sel ? v.sel.id || v.sel.name : null, title: document.querySelector('.minfo h3')?.textContent, info: document.querySelector('.minfo').innerText }; });
  const at = (id) => ev((id) => { const c = document.querySelector('.bigmap'), v = c.view, r = c.getBoundingClientRect(), k = (v.scale * r.width) / c.width; const p = v.list.find((q) => q.id === id); return { x: r.left + r.width / 2 + (p.x - v.cx) * k, y: r.top + r.height / 2 + (p.z - v.cz) * k }; }, id);
  const pick = async (id) => { const p = await at(id); if (touch) await t.tapXY(p.x, p.y); else await t.page.mouse.click(p.x, p.y); await step(0.6); };
  const open = async () => { await ev(async () => { DBG.G.autoDialog = true; for (let i = 0; i < 200 && DBG.G.busy; i++) { DBG.press('Enter'); await DBG.adv(0.1); } DBG.G.autoDialog = false; }); await key('KeyM', 0.8); };
  const stage = (s, area, centers) => ev(async ([s, area, centers]) => {
    const G = DBG.G; G.noEnc = true; G.autoDialog = true;
    DBG.stage(s, { hms: true, area, flags: Object.fromEntries(centers.map((c) => ['v_' + c, 1])) });
    for (let i = 0; i < 100 && G.area?.id !== area; i++) { await DBG.adv(0.1); await new Promise((r) => setTimeout(r, 20)); }
    await DBG.adv(1);
    for (let i = 0; i < 300 && G.busy; i++) { DBG.press('Enter'); await DBG.adv(0.1); }
    G.autoDialog = false; G.npcs.forEach((n) => (n.sight = 0));
  }, [s, area, centers]);
  const arrive = async () => { await ev(async () => { DBG.G.autoDialog = true; for (let i = 0; i < 200 && (DBG.G.busy || DBG.uiOpen()); i++) { if (DBG.topUI() && !document.querySelector('.bigmap')) DBG.press('Enter'); await DBG.adv(0.1); await new Promise((r) => setTimeout(r, 5)); } DBG.G.autoDialog = false; }); return ev(() => DBG.G.area.id); };

  await step(0.2);
  // before Fly
  await stage('erika', 'k_vermilion', ['verm_center', 'rt_center', 'lav_center', 'cel_center']);
  check(await ev(() => !!DBG.G.S.flags.kv_k_vermilion), 'visit recorded');
  await open();
  let v = await view();
  check(v?.mode === 'region' && v.sel === 'k_vermilion', 'map opens on the current place', v?.sel);
  check(/fast travel/i.test(await ev(() => document.querySelector('.ka-th').textContent)), 'fast travel before HM Fly');
  check(await ev(() => document.querySelectorAll('.mtravel [data-i]').length) === 8, 'every unlocked Center is listed');
  if (touch) { const bad = await t.audit('.kmap'); check(!bad.length, 'buttons fit', bad); }
  await shot('region');

  const before = await view();
  check(await ev(() => !!DBG.G.wp && !!document.querySelector('.mobj b').textContent), 'objective text shown beside the map');
  check(!/objective/i.test(await ev(() => document.querySelector('.legend').textContent)), 'no objective in the legend');
  await click('.mobj'); await key('KeyO'); v = await view();
  check(v.sel === before.sel && v.z === before.z && v.x === before.x && v.y === before.y, 'objective does not lead anywhere on the map', v.sel);

  await pick('k_fuchsia'); v = await view();
  check(v.sel === 'k_fuchsia' && /unexplored/i.test(v.info), 'inspect an unexplored town', v.sel);
  await pick('pewter'); v = await view();
  check(v.sel === 'pewter' && /visited/i.test(v.info), 'inspect a first-chapter town', v.sel);
  await shot('inspect');

  const box = await ev(() => { const r = document.querySelector('.bigmap').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  if (touch) await t.pinch(box.x, box.y, 60, 160); else { await t.page.mouse.move(box.x, box.y); await t.page.mouse.wheel(0, -500); }
  await step(0.8); v = await view();
  check(v.z > 1.5, 'zoom in', v.z);
  if (touch) await t.drag(box.x, box.y, box.x - 60, box.y - 40); else { await t.page.mouse.down(); await t.page.mouse.move(box.x - 80, box.y - 50, { steps: 5 }); await t.page.mouse.up(); }
  await step(0.4); const v2 = await view();
  check(v2.x > v.x + 5 && v2.y > v.y + 5, 'pan');
  await click('[data-z="me"]'); v = await view();
  check(v.sel === 'k_vermilion', 'find me');

  await click('[data-mode="local"]'); v = await view();
  check(v.mode === 'local', 'local view');
  await shot('local');
  await click('[data-mode="region"]');
  check((await view()).mode === 'region', 'back to region');

  if (!touch) {
    await t.page.mouse.move(5, 5); await step(0.2);
    await key('ArrowUp'); v = await view();
    check(v.sel && v.sel !== 'k_vermilion', 'arrows move between places', v.sel);
    await key('KeyV'); check((await view()).mode === 'local', 'V opens local view');
    await key('Backspace'); check((await view())?.mode === 'region', 'back leaves local view');
    await key('Tab'); await key('ArrowDown'); v = await view();
    check(await ev(() => !!document.querySelector('.mtravel .focus')), 'Tab enters the travel list', v.sel);
    await key('Escape'); check(!!(await view()), 'Esc leaves the travel list');
    await key('Escape'); check(!(await view()), 'Esc closes the map');
    await open();
  }
  await click('.mtravel [data-i="lav_center"]');
  check(await arrive() === 'lav_center', 'fast travel arrives in the Center');

  // with Fly
  await stage('surf', 'k_celadon', ['verm_center', 'rt_center', 'lav_center', 'cel_center']);
  await open();
  check(/fly/i.test(await ev(() => document.querySelector('.ka-th').textContent)), 'Fly once a party member knows it');
  await pick('k_vermilion'); await shot('fly');
  await click('.ka-go[data-to="verm_center"]'); await shot('flying');
  const dest = await arrive();
  check(dest === 'k_vermilion' || dest === 'verm_center', 'Fly arrives', dest);
  check(await ev(() => DBG.G.S.respawn === 'verm_center'), 'respawn follows');

  // first chapter ground, cave and a room
  for (const [a, x, z] of [['world', 0, 20], ['cave'], ['v_center']]) {
    await ev(async ([a, x, z]) => { DBG.G.autoDialog = true; DBG.warp(a, x, z); for (let i = 0; i < 200 && (DBG.G.busy || DBG.G.area.id !== a); i++) { await DBG.adv(0.1); await new Promise((r) => setTimeout(r, 5)); } }, [a, x, z]);
    await open(); await click('[data-mode="local"]');
    check((await view())?.mode === 'local', 'local view in ' + a);
    await key('Escape');
  }
  const err = await ev(() => DBG.G.errors || []);
  check(!err.length, 'no errors', err);
  if (fails.length) throw new Error(fails.length + ' checks failed');
}
