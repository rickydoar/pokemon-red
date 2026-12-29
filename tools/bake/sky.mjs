// Bakes the cumulus impostor atlas into public/hd/sky/.
// Quality 1 makes Chrome write lossless WebP, which the packed channels need.
// Usage (dev server running): PLAYWRIGHT=/path/to/playwright-core node tools/bake/sky.mjs [outDir] [count]
import fs from 'fs'; import path from 'path'; import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright-core');
const out = process.argv[2] || 'public/hd/sky', count = +(process.argv[3] || 8);
const base = process.env.BASE || 'http://127.0.0.1:5173';
fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/local/bin/google-chrome', args: ['--use-angle=gl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const p = await b.newPage(); p.setDefaultTimeout(0);
p.on('console', (m) => console.log(m.text())); p.on('pageerror', (e) => { console.error(e); process.exit(1); });
await p.goto(base + '/tools/bake/sky.html'); await p.waitForFunction(() => window.ready);
for (let i = 0; i < count; i++) { const t = Date.now(); const n = await p.evaluate((i) => window.bakeOne(i), i); console.log('cloud', i, n, 'lobes', Date.now() - t, 'ms'); }
for (const [i, name] of [[0, 'clouds_a'], [1, 'clouds_b']]) {
  const url = await p.evaluate((i) => window.encode(i, 'image/webp', 1), i);
  fs.writeFileSync(path.join(out, name + '.webp'), Buffer.from(url.split(',')[1], 'base64'));
}
await b.close();
