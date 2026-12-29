// Bakes derived ground and water data for the overworld: node tools/bake/env.mjs
// Rerun after tools/bake/world.mjs or after changing region dressing. The regions edit the field,
// so they are run in headless Chrome first (PLAYWRIGHT=/path/to/playwright-core).
// Small differences at runtime are patched locally; a wholly stale bake is ignored.
import fs from 'node:fs';
import zlib from 'node:zlib';
import { runPage } from './env-browser.mjs';
import { makeField } from '../../src/hd/field.js';
import * as G from '../../src/hd/world/geo.js';
import { deriveGround } from '../../src/hd/terrain/ground.js';
import { deriveWater } from '../../src/hd/water/bake.js';
import { worldWaterOpts } from '../../src/hd/world/env/water.js';
import { pack, heightHash, tileHashes } from '../../src/hd/world/env/pack.js';
import { deriveMassif, massifKey } from '../../src/hd/terrain/massif.js';
import { deriveCliff, CLIFF_N } from '../../src/hd/terrain/massif-tex.js';
import { MOON_MASSIF } from '../../src/hd/world/env/moon.js';

const raw = Buffer.from(await runPage('env-capture'), 'base64');
const buf = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length);
const nx = G.BOUNDS.w + 1, n = nx * (G.BOUNDS.d + 1), H = new Float32Array(buf, 0, n);
const part = (i) => new Uint8Array(buf, n * 4 * (i + 1), n * 4);
const F = makeField({ ...G.BOUNDS, step: 1, waterY: G.WATER_Y, data: { H, A: part(0), B: part(1), C: part(2) } });

const ch = (a, c, s = 4, f = (v) => v) => { const o = new Float32Array(a.length / s); for (let k = 0; k < o.length; k++) o[k] = f(a[k * s + c], k); return o; };
const g = deriveGround(F);
const o = worldWaterOpts({}, F, G);
const w = deriveWater(F, { flows: o.flows, open: true, sea: o.sea });
const m = deriveMassif(F, MOON_MASSIF), cliff = deriveCliff();
const P = (name, data, bits = 8, scale = 1, width = nx) => ({ name, data, bits, scale, w: width });
const planes = [
  P('wear', g.wear), P('allow', g.allow), P('m0', ch(g.M, 0)), P('m1', ch(g.M, 1)), P('m2', ch(g.M, 2)),
  P('top', g.top.map((v, k) => v - H[k]), 16, 10), P('foot', g.foot.map((v, k) => H[k] - v), 16, 10),
  P('sd', ch(w.A, 0), 16, 20), P('sea', ch(w.A, 1, 4, (v) => v * 255)), P('wide', ch(w.A, 2), 16, 10), P('flow', ch(w.A, 3, 4, (v) => v * 255)),
  P('fs', ch(w.B, 0), 16, 20, w.mx), P('fc', ch(w.B, 1), 16, 20, w.mx), P('fx', ch(w.B, 2), 16, 200, w.mx), P('fz', ch(w.B, 3), 16, 200, w.mx),
  P('lift', m.lift, 16, 100, m.nx),
  ...[0, 1, 2, 3].map((c) => P('ms' + c, ch(m.data, c), 8, 1, m.nx)),
  ...[0, 1, 2, 3].map((c) => P('cl' + c, ch(cliff, c), 8, 1, CLIFF_N)),
];
const out = zlib.gzipSync(pack({ hash: heightHash(F), tiles: Array.from(tileHashes(F)), flows: JSON.stringify(o.flows), mx: w.mx, mz: w.mz, hasSea: w.hasSea, seaward: w.seaward, seaStart: w.seaStart, massif: massifKey(MOON_MASSIF) }, planes), { level: 9 });
fs.mkdirSync('public/hd/env', { recursive: true });
fs.writeFileSync('public/hd/env/world.bin', out);
console.log(`env/world.bin: ${(out.length / 1024).toFixed(0)} KiB`);
