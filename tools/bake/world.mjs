// Bakes the overworld terrain field: node tools/bake/world.mjs
import fs from 'node:fs';
import zlib from 'node:zlib';
import { computeWorldField } from '../../src/hd/world/geo.js';

const F = computeWorldField(), n = F.nx * F.nz, D = new Int16Array(n);
for (let k = 0; k < n; k++) { const v = Math.round(F.H[k] * 100); D[k] = k % F.nx ? v - Math.round(F.H[k - 1] * 100) : v; }
const buf = zlib.gzipSync(Buffer.concat([Buffer.from(D.buffer), F.A, F.B, F.C]), { level: 9 });
fs.mkdirSync('public/hd/world', { recursive: true });
fs.writeFileSync('public/hd/world/field.bin', buf);
console.log(`field.bin: ${(buf.length / 1024).toFixed(0)} KiB`);
