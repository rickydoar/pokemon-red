// Bakes the Pallet slice field losslessly: node tools/bake/env-slice.mjs
// Rerun after changing src/hd/layout.js or the world field. A stale bake is ignored at runtime.
import fs from 'node:fs';
import zlib from 'node:zlib';
import { makeField } from '../../src/hd/field.js';
import * as G from '../../src/hd/world/geo.js';
import * as SL from '../../src/hd/layout.js';
import { packSlice, legacyHash } from '../../src/hd/world/env/slice-bake.js';

const raw = zlib.gunzipSync(fs.readFileSync('public/hd/world/field.bin'));
const buf = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length);
const nx = G.BOUNDS.w + 1, n = nx * (G.BOUNDS.d + 1), D = new Int16Array(buf, 0, n), H = new Float32Array(n);
for (let k = 0; k < n; k++) { if (k % nx) D[k] += D[k - 1]; H[k] = D[k] / 100; }
const W = makeField({ ...G.BOUNDS, step: 1, waterY: G.WATER_Y, data: { H, A: new Uint8Array(n * 4), B: new Uint8Array(n * 4), C: null } });
const outer = (x, z) => W.height(x, z);
const out = zlib.gzipSync(packSlice(SL.getSliceField(outer), legacyHash(SL, outer)), { level: 9 });
fs.mkdirSync('public/hd/env', { recursive: true });
fs.writeFileSync('public/hd/env/slice.bin', out);
console.log(`env/slice.bin: ${(out.length / 1024).toFixed(0)} KiB`);
