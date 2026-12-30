// Touch harness: runs a script against the game in an emulated phone, with real touch events.
// usage: node tools/dev/touch.mjs '?debug' /tmp/out script.mjs [--w 390 --h 844 --dpr 1 --desktop]
// A script exports default async (t) => {} where t has the helpers below.
import { createRequire } from 'module';
import fs from 'fs'; import path from 'path'; import { pathToFileURL } from 'url';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || '/tmp/dev/node_modules/playwright-core');
const a = process.argv.slice(2); const opt = (k, d) => { const i = a.indexOf(k); return i < 0 ? d : a.splice(i, 2)[1]; };
const w = +opt('--w', 390), h = +opt('--h', 844), dpr = +opt('--dpr', 1), limit = +opt('--timeout', 900);
const di = a.indexOf('--desktop'), desktop = di >= 0; if (desktop) a.splice(di, 1);
let [url, out, script] = a; fs.mkdirSync(out, { recursive: true });
if (!url.startsWith('http')) url = (process.env.DEV_URL || 'http://127.0.0.1:5173') + (url[0] === '?' ? '/' : '') + url;
setTimeout(() => { console.error('TIMEOUT'); process.exit(2); }, limit * 1000).unref();

const b = await chromium.launch({ executablePath: process.env.CHROME || ['/usr/local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => fs.existsSync(p)), args: ['--use-angle=gl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, isMobile: !desktop, hasTouch: !desktop });
const page = await ctx.newPage();
page.setDefaultTimeout(180000);
const errs = [];
let booted = false;
page.on('pageerror', (e) => { errs.push(e.stack || e.message); console.log('PAGEERROR:', e.stack || e.message); if (!booted) process.exit(1); });
page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE:', m.text().slice(0, 800)); });
await page.addInitScript(() => {
  // Hold the simulation from the first frame so software rendering does not stall the test.
  if (location.search.includes('live')) return;
  const r = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (f) => { if (window.DBG && !window.DBG.G.live) { window.DBG.G.manual = true; return setTimeout(() => f(performance.now()), 50); } return r(f); };
});
const cdp = await ctx.newCDPSession(page);
const fingers = new Map();
const send = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([id, p]) => ({ id, x: p.x, y: p.y, radiusX: 4, radiusY: 4, force: 1 })) });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fails = [];

const t = {
  page, cdp, out, w, h, errs, sleep,
  eval: (f, arg) => page.evaluate(f, arg),
  step: (s = 0.1) => page.evaluate((s) => DBG.adv(s, 1 / 30), s),
  async shot(name, { draw = true } = {}) {
    if (draw) await page.evaluate(() => DBG.draw());
    const f = path.join(out, name + '.png'); await page.screenshot({ path: f }); console.log(f); return f;
  },
  check(ok, what, info = '') { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${info !== '' ? ' ' + JSON.stringify(info) : ''}`); if (!ok) fails.push(what); return ok; },
  /** Center of the first visible match, after scrolling it into view. Throws if something else covers it. */
  async at(sel, { strict = true } = {}) {
    const r = await page.evaluate((sel) => {
      const e = [...document.querySelectorAll(sel)].find((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden');
      if (!e) return { err: 'missing' };
      e.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
      const b = e.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2, hit = document.elementFromPoint(x, y);
      return { x, y, w: b.width, h: b.height, covered: !hit || !(e === hit || e.contains(hit)) ? (hit ? hit.tagName + '.' + hit.className : 'offscreen') : '' };
    }, sel);
    if (r.err) throw new Error(`${sel}: ${r.err}`);
    if (r.covered && strict) throw new Error(`${sel} at ${Math.round(r.x)},${Math.round(r.y)} is covered by ${r.covered}`);
    return r;
  },
  async down(id, x, y) { fingers.set(id, { x, y }); await send('touchStart', [...fingers]); },
  async move(id, x, y) { fingers.set(id, { x, y }); await send('touchMove', [...fingers]); },
  async moveAll(list) { for (const [id, x, y] of list) fingers.set(id, { x, y }); await send('touchMove', [...fingers]); },
  async up(id) { const p = fingers.get(id); if (!p) return; fingers.delete(id); await send('touchEnd', [[id, p]]); },
  async tapXY(x, y) { await t.down(9, x, y); await sleep(30); await t.up(9); await sleep(60); },
  async tap(sel) { const p = await t.at(sel); await t.tapXY(p.x, p.y); return p; },
  async drag(x0, y0, x1, y1, n = 8, id = 8) {
    await t.down(id, x0, y0);
    for (let i = 1; i <= n; i++) { await t.move(id, x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n); await sleep(16); }
    await t.up(id); await sleep(40);
  },
  async pinch(x, y, d0, d1, n = 8) {
    await t.down(6, x - d0 / 2, y); await t.down(7, x + d0 / 2, y);
    for (let i = 1; i <= n; i++) { const d = d0 + ((d1 - d0) * i) / n; await t.moveAll([[6, x - d / 2, y], [7, x + d / 2, y]]); await sleep(16); }
    await t.up(7); await t.up(6); await sleep(40);
  },
  /** Step until `fn` is truthy in the page. */
  async until(fn, max = 30, arg) {
    for (let s = 0; s < max; s += 0.2) { if (await page.evaluate(fn, arg)) return true; await t.step(0.2); await sleep(10); }
    return !!(await page.evaluate(fn, arg));
  },
  /** Visible buttons under `root` that stick out of the viewport or are too small to tap. */
  audit(root = '#ui', min = 30) {
    return page.evaluate(([root, min]) => [...document.querySelectorAll(root + ' button')].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && +getComputedStyle(e).opacity > 0.05).flatMap((e) => {
      const b = e.getBoundingClientRect(), name = (e.dataset.i || e.dataset.m || e.getAttribute('aria-label') || e.textContent).trim().slice(0, 24);
      let scroller = false; for (let p = e.parentElement; p && p.id !== 'ui'; p = p.parentElement) { const o = getComputedStyle(p); if (/(auto|scroll)/.test(o.overflowY + o.overflowX)) { scroller = true; break; } }
      const bad = [];
      if (!scroller && (b.left < -1 || b.top < -1 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1)) bad.push('offscreen');
      if (Math.min(b.width, b.height) < min) bad.push(`small ${Math.round(b.width)}x${Math.round(b.height)}`);
      return bad.length ? [name + ': ' + bad.join(', ')] : [];
    }), [root, min]);
  },
};

let code = 0;
try {
  await page.goto(url);
  await page.waitForFunction(() => window.DBG); booted = true;
  await (await import(pathToFileURL(path.resolve(script)).href)).default(t);
  const g = await page.evaluate(() => window.DBG?.G.errors || []);
  for (const e of g) console.log('GAME ERROR:', e);
  if (fails.length || errs.length || g.length) { code = 1; console.log(`${fails.length} failed checks, ${errs.length + g.length} errors`); }
} catch (e) { console.error(e); code = 1; await page.screenshot({ path: path.join(out, 'error.png') }).catch(() => {}); }
await b.close(); process.exit(code);
