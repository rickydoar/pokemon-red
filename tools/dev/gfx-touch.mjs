// Drives the graphics menu by touch on emulated phones, then reloads and checks that play resumes.
// node tools/dev/gfx-touch.mjs /tmp/gfx-touch [--url http://127.0.0.1:5173] [--sizes 390x844,844x390]
import { createRequire } from 'module';
import fs from 'fs'; import path from 'path';
import { enter } from './game.mjs';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || '/tmp/dev/node_modules/playwright-core');
const a = process.argv.slice(2); const opt = (k, d) => { const i = a.indexOf(k); return i < 0 ? d : a.splice(i, 2)[1]; };
const url = opt('--url', 'http://127.0.0.1:5173'), sizes = opt('--sizes', '390x844,844x390').split(',');
const out = a[0] || '/tmp/gfx-touch'; fs.mkdirSync(out, { recursive: true });
const KEY = 'pokemon-red-3d-graphics-v1', ORDER = ['minimum', 'low', 'modest', 'medium', 'balanced', 'fine', 'high', 'ultra'];
let fails = 0;
const ok = (c, m, info = '') => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}${c || !info ? '' : ' ' + JSON.stringify(info)}`); if (!c) fails++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const b = await chromium.launch({ executablePath: process.env.CHROME || ['/usr/local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => fs.existsSync(p)), args: ['--use-angle=gl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--mute-audio'] });
for (const size of sizes) {
  const [w, h] = size.split('x').map(Number);
  console.log(`-- ${size}`);
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage(); page.setDefaultTimeout(180000);
  page.on('pageerror', (e) => ok(false, 'page error ' + e.message));
  await page.addInitScript(() => { const r = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => { if (window.DBG) { DBG.G.manual = true; return setTimeout(() => f(performance.now()), 50); } return r(f); }; });
  const cdp = await ctx.newCDPSession(page);
  const ev = (f, arg) => page.evaluate(f, arg);
  const step = (s = 0.2) => ev((s) => DBG.adv(s, 1 / 30), s);
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y]) => ({ x, y, id: 1 })) });
  const shot = async (n) => { await ev(() => DBG.draw()); await page.screenshot({ path: path.join(out, `${size}-${n}.png`) }); };
  const S = () => ev(() => ({ ...DBG.gfx.settings, pending: DBG.gfx.pending, dev: DBG.gfx.devicePreset, pr: DBG.gfx.stats.pr }));
  const tap = async (sel, s = 0.2) => {
    const p = await ev((sel) => {
      const e = document.querySelector(sel); if (!e) return { err: 'missing' };
      e.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
      const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, hit = document.elementFromPoint(x, y);
      return e.contains(hit) ? { x, y } : { err: `covered by ${hit?.className}` };
    }, sel);
    if (p.err) throw new Error(`${sel}: ${p.err}`);
    await touch('touchStart', [[p.x, p.y]]); await sleep(30); await touch('touchEnd', []); await sleep(60); await step(s);
  };
  const fits = (name) => ev(() => {
    const bad = [];
    for (const e of document.querySelectorAll('.gfxm .close, .gfx-arr, .gfxm .act, .gfx-row')) {
      const r = e.getBoundingClientRect();
      if (r.height < 43 || r.width < 43) bad.push(`${e.className} ${Math.round(r.width)}x${Math.round(r.height)}`);
      if (r.left < 0 || r.right > innerWidth) bad.push(`${e.className} off the side`);
      if (!e.closest('.gfx-list') && (r.top < 0 || r.bottom > innerHeight)) bad.push(`${e.className} off screen`);
    }
    if (document.querySelector('.gfx-list').clientHeight < 100) bad.push('list too short');
    return bad;
  }).then((bad) => ok(!bad.length, `${name}: targets fit`, bad.slice(0, 5)));

  try {
    await page.goto(url + '/?debug'); await page.waitForFunction(() => window.DBG); await step(1.2);
    const s0 = await S();
    console.log(`     device default ${s0.dev}, cap ${s0.cap}, pixel ratio ${s0.pr}`);
    ok(s0.preset === s0.dev, 'starts on the device default');
    await shot('title');
    await tap('.tmenu [data-i=gfx]', 0.6);
    ok(await ev(() => !!document.querySelector('.gfxm.gfx-touch')), 'opens from the title screen');
    await tap('.gfxm .close', 0.4);
    ok(await ev(() => !document.querySelector('.gfxm')), 'closes');

    await enter({ eval: ev }, { area: 'v_center', x: 0, z: 1.5 });
    await tap('.btns [data-m=menu]', 0.8);
    await shot('main-menu');
    await tap('.mainmenu [data-i=gfx]', 0.8);
    await fits('menu');
    const i = ORDER.indexOf(s0.preset), d = i > 1 ? -1 : 1, d2 = i > 1 ? -1 : 1;
    const arrow = (k, d) => `[data-i=${k}] [data-d="${d}"]`;
    await tap(arrow('preset', d)); await tap(arrow('preset', d2));
    let s = await S();
    ok(s.preset === ORDER[i + d + d2] && s.pending, 'arrows step the preset and ask for a reload', s.preset);
    await fits('reload pending');
    await shot('menu');

    const before = s.scale;
    await tap('[data-i=scale] .gfx-l'); await tap('[data-i=scale] .gfx-v');
    ok((await S()).scale === before && await ev(() => document.querySelector('.gfxm .focus')?.dataset.i === 'scale'), 'tapping a label only selects the row');
    await tap(arrow('scale', -1));
    s = await S();
    ok(s.scale < before && s.pr < s0.pr, 'render scale applies live');

    const r = await ev(() => { const l = document.querySelector('.gfx-list'); l.scrollTop = 0; const r = l.getBoundingClientRect(); return { x: r.left + r.width * 0.3, y: r.top + r.height * 0.8, d: Math.min(150, r.height * 0.6) }; });
    await touch('touchStart', [[r.x, r.y]]);
    for (let k = 1; k <= 10; k++) { await touch('touchMove', [[r.x, r.y - (r.d * k) / 10]]); await sleep(16); }
    await touch('touchEnd', []); await sleep(400);
    ok(await ev(() => document.querySelector('.gfx-list').scrollTop > 5), 'a swipe scrolls the list');
    ok(JSON.stringify(await S()) === JSON.stringify(s), 'the swipe changes no setting');

    await tap('[data-i=fps] .gfx-l');
    ok(await ev(() => !!document.querySelector('.gfx-fps')), 'tapping a toggle flips it');
    await tap(arrow('cap', s0.cap ? 1 : -1));
    const cap = (await S()).cap;
    ok(cap !== s0.cap, 'frame cap changes');
    await tap('[data-i=reset]');
    s = await S();
    ok(s.preset === s0.dev && s.cap === s0.cap && await ev((k) => !localStorage.getItem(k), KEY), 'reset returns to the device default');

    await tap(arrow('cap', s0.cap ? 1 : -1));
    await tap(arrow('preset', d)); await tap(arrow('preset', d2));
    const want = (await S()).preset;
    await Promise.all([page.waitForNavigation(), tap('[data-i=reload]').catch(() => {})]);
    await page.waitForFunction(() => window.DBG);
    for (let k = 0; k < 100 && !(await ev(() => DBG.G.mode === 'play' && !!DBG.G.area)); k++) { await step(0.1); await sleep(20); }
    await step(1);
    s = await S();
    ok(s.preset === want && s.cap === cap && !s.pending, 'saved choices win over the device default after reload', s);
    ok(await ev(() => DBG.G.mode === 'play'), 'play resumes');
    await tap('.btns [data-m=menu]', 0.8); await tap('.mainmenu [data-i=gfx]', 0.8);
    await tap('[data-i=fps] .gfx-l'); await tap('.gfxm .close', 0.5); await tap('.mainmenu .close', 0.8);
    await shot('fps');
  } catch (e) { ok(false, e.message); await page.screenshot({ path: path.join(out, `${size}-error.png`) }).catch(() => {}); }
  await ctx.close();
}
await b.close(); process.exit(fails ? 1 : 0);
