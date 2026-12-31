// usage: node tools/dev/shiny-check.mjs [id ...] [--sheets <dir>] [--scores] [--generated] [--px 256] [--url http://127.0.0.1:5173]
// Renders every species normal and shiny and lists those whose shiny look is too close to the normal one.
// Needs the dev server from `sh tools/dev/setup.sh`. Exits 1 when a species fails.
//   --sheets <dir>  also write contact sheets of the pairs
//   --scores        print each score on the sheets
//   --generated     ignore authored palettes of kit species to preview the generated fallback
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';

// Mean Oklab distance (x100) over the model's pixels, and the share of pixels that moved by more than 10.
// A bold change over a smaller share also passes, for bodies with large dark or white parts.
const MIN_MEAN = 10, MIN_CHANGED = 0.4, MIN_STRONG = 0.3;
const distinct = (r) => (r.mean >= MIN_MEAN && r.changed >= MIN_CHANGED) || r.strong >= MIN_STRONG;

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || '/tmp/dev/node_modules/playwright-core');
const a = process.argv.slice(2);
const opt = (k, d) => { const i = a.indexOf(k); return i < 0 ? d : a.splice(i, 2)[1]; };
const flag = (k) => { const i = a.indexOf(k); if (i >= 0) a.splice(i, 1); return i >= 0; };
const sheets = opt('--sheets', ''), px = +opt('--px', sheets ? 256 : 128), url = opt('--url', 'http://127.0.0.1:5173'), scores = flag('--scores'), generated = flag('--generated');

const b = await chromium.launch({ executablePath: process.env.CHROME || ['/usr/local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => fs.existsSync(p)), args: ['--use-angle=gl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const page = await b.newPage({ viewport: { width: 64, height: 64 } });
page.setDefaultTimeout(180000);
page.on('pageerror', (e) => console.log('PAGEERROR:', e.stack || e.message));
page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE:', m.text().slice(0, 600)); });
await page.goto(url + '/tools/dev/index.html?s=shiny');
await page.waitForFunction(() => window.lab?.ready || window.lab?.error);
const err = await page.evaluate(() => window.lab.error); if (err) { console.error(err); await b.close(); process.exit(1); }

const all = (await page.evaluate(() => lab.ids())).filter((d) => !a.length || a.includes(d.id));
const bad = [], cells = []; let total = 0;
for (const d of all) {
  const r = { ...d, ...(await page.evaluate(([id, px, g]) => lab.pair(id, px, g), [d.id, px, generated])) };
  if (r.skip) continue;
  total++;
  const why = r.error || (!distinct(r) ? 'too close to the normal colors' : '');
  if (why) bad.push(`${d.id}: ${why}`);
  if (!r.error) cells.push(r);
  console.log(`${why ? 'FAIL' : 'ok  '} ${d.id.padEnd(12)} ${r.error || `distance ${r.mean.toFixed(1).padStart(5)}  changed ${String(Math.round(r.changed * 100)).padStart(3)}%${r.hd ? '' : '  (classic model)'}${r.auto ? '  (generated palette)' : ''}`}`);
}
if (sheets) {
  fs.mkdirSync(sheets, { recursive: true });
  const per = 10, n = Math.ceil(cells.length / per);
  for (let i = 0; i < n; i++) {
    const part = cells.slice(i * per, i * per + per);
    const data = await page.evaluate(([c, px, t, s]) => lab.sheet(c, 2, px, t, s), [part, px, `Normal and shiny · ${i + 1} of ${n}`, scores]);
    const f = path.join(sheets, `shiny-sheet-${i + 1}.jpg`); fs.writeFileSync(f, Buffer.from(data.split(',')[1], 'base64')); console.log(f);
  }
}
await b.close();
console.log(bad.length ? `\n${bad.length} of ${total} species lack a distinct shiny palette (need distance >= ${MIN_MEAN} and >= ${MIN_CHANGED * 100}% changed, or ${MIN_STRONG * 100}% strongly changed):\n  ${bad.join('\n  ')}` : `\nAll ${total} species have a distinct shiny palette.`);
process.exit(bad.length ? 1 : 0);
