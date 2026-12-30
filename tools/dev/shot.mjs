// usage: node tools/dev/shot.mjs <'vfx&a=x' | '?debug'> <outdir> [script.mjs] [--w 960 --h 540]
// A script exports default async ({ eval, step, shot, page }) => {}
import { createRequire } from 'module';
import fs from 'fs'; import path from 'path'; import { pathToFileURL } from 'url';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || '/tmp/dev/node_modules/playwright-core');
const a = process.argv.slice(2); const opt = (k, d) => { const i = a.indexOf(k); return i < 0 ? d : a.splice(i, 2)[1]; };
const w = +opt('--w', 960), h = +opt('--h', 540);
let [url, out, script] = a; fs.mkdirSync(out, { recursive: true });
if (!url.startsWith('http')) url = url.startsWith('/') || url.startsWith('?') ? 'http://127.0.0.1:5173' + (url[0] === '?' ? '/' : '') + url : `http://127.0.0.1:5173/tools/dev/index.html?s=${url}`;
// limit concurrent browsers
let slot;
for (;;) { for (let i = 0; i < 3 && !slot; i++) { const d = `/tmp/dev/slot${i}`; try { fs.mkdirSync(d); fs.writeFileSync(d + '/pid', String(process.pid)); slot = d; } catch { try { process.kill(+fs.readFileSync(d + '/pid', 'utf8'), 0); } catch (e) { if (e.code === 'ESRCH') fs.rmSync(d, { recursive: true, force: true }); } } } if (slot) break; await new Promise((r) => setTimeout(r, 1000)); }
const free = () => fs.rmSync(slot, { recursive: true, force: true });
process.on('exit', free); for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(1));
setTimeout(() => { console.error('TIMEOUT'); process.exit(2); }, 600000).unref();
const b = await chromium.launch({ executablePath: process.env.CHROME || ['/usr/local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => fs.existsSync(p)), args: ['--use-angle=gl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const page = await b.newPage({ viewport: { width: w, height: h } });
page.setDefaultTimeout(180000);
const errs = new Set();
page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && /THREE|WebGL|shader/i.test(m.text()))) { const t = m.text().slice(0, 1500); if (!errs.has(t) && errs.size < 8) { errs.add(t); console.log('CONSOLE:', t); } } });
page.on('pageerror', (e) => console.log('PAGEERROR:', e.stack || e.message));
await page.addInitScript(() => { if (!location.search.includes('live')) { const r = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => (window.DBG && window.DBG.G.manual ? setTimeout(() => f(performance.now()), 50) : r(f)); } });
let code = 0;
try {
  await page.goto(url);
  await page.waitForFunction(() => window.DBG || window.lab?.ready || window.lab?.error);
  const err = await page.evaluate(() => window.lab?.error); if (err) throw new Error(err);
  const api = {
    page, out,
    eval: (f, arg) => page.evaluate(f, arg),
    step: (s) => page.evaluate((s) => (window.lab ? lab.step(s) : DBG.adv(s, 1 / 30)), s),
    shot: async (name) => { await page.evaluate(() => (window.lab ? lab.draw() : DBG.draw())); const f = path.join(out, name + '.png'); await page.screenshot({ path: f }); console.log(f); return f; },
  };
  if (script) await (await import(pathToFileURL(path.resolve(script)).href)).default(api); else await api.shot('shot');
} catch (e) { console.error(e); code = 1; }
await b.close(); process.exit(code);
