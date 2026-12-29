// Rebuilds public/hd/charmander/charmander.bin.  Run: node tools/bake/charmander.mjs
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.resolve(here, '../../public/hd/charmander');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'charmander-'));
const bin = path.join(tmp, 'bake'), dense = path.join(tmp, 'dense'), simple = path.join(tmp, 'simple');
const run = (c, a) => execFileSync(c, a, { stdio: 'inherit' });

run('g++', ['-O3', '-march=native', '-fopenmp', '-std=c++17', path.join(here, 'charmander.cpp'), '-o', bin]);
run(bin, ['mesh', dense]);

const buf = fs.readFileSync(dense);
const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
const [nv, ni] = new Uint32Array(ab, 0, 2);
const pos = new Float32Array(ab, 8, nv * 3), idx = new Uint32Array(ab, 8 + nv * 12, ni);
await MeshoptSimplifier.ready;
const [sidx] = MeshoptSimplifier.simplify(idx, pos, 3, 30000 * 3, 0.01, ['Regularize']);
const remap = new Int32Array(nv).fill(-1), np = new Float32Array(nv * 3); let count = 0;
for (let i = 0; i < sidx.length; i++) {
  const v = sidx[i];
  if (remap[v] < 0) { remap[v] = count; np.set(pos.subarray(v * 3, v * 3 + 3), count * 3); count++; }
  sidx[i] = remap[v];
}
fs.writeFileSync(simple, Buffer.concat([Buffer.from(new Uint32Array([count, sidx.length]).buffer), Buffer.from(np.buffer, 0, count * 12), Buffer.from(sidx.buffer, sidx.byteOffset, sidx.byteLength)]));

fs.mkdirSync(out, { recursive: true });
run(bin, ['bake', simple, path.join(out, 'charmander.bin')]);
fs.rmSync(tmp, { recursive: true });
