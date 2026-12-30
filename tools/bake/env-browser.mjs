// Runs a page under tools/bake in headless Chrome and returns window.captured.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'vite';

export async function runPage(name, query = 'q=high') {
  const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || (fs.existsSync('/tmp/dev/node_modules/playwright-core') ? '/tmp/dev/node_modules/playwright-core' : 'playwright-core'));
  const server = await createServer({ root: process.cwd(), base: './', logLevel: 'error', server: { host: '127.0.0.1', port: 5199, hmr: false }, optimizeDeps: { entries: [`tools/bake/${name}.js`] } });
  await server.listen();
  const exe = process.env.CHROME || ['/usr/local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => fs.existsSync(p));
  const browser = await chromium.launch({ executablePath: exe, args: ['--use-angle=gl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage();
    page.on('pageerror', (e) => console.error(e));
    await page.goto(server.resolvedUrls.local[0] + `tools/bake/env.html?${query}`);
    await page.waitForFunction(() => window.captured || window.failed, null, { timeout: 300000 });
    const failed = await page.evaluate(() => window.failed);
    if (failed) throw new Error(failed);
    return await page.evaluate(() => window.captured);
  } finally { await browser.close(); await server.close(); }
}
