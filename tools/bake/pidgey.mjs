// Bakes the Pidgey mesh: node tools/bake/pidgey.mjs [out.bin]
import { execFileSync } from 'node:child_process';
import { mkdirSync, renameSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const out = process.argv[2] || join(here, '../../public/hd/pidgey/pidgey.bin');
const exe = join(tmpdir(), 'pidgey-bake');
mkdirSync(dirname(out), { recursive: true });
execFileSync('g++', ['-O3', '-march=native', '-fopenmp', '-std=c++17', join(here, 'pidgey.cpp'), '-o', exe], { stdio: 'inherit' });
execFileSync(exe, [out + '.tmp'], { stdio: 'inherit' });
renameSync(out + '.tmp', out);
console.log(`${out}: ${(statSync(out).size / 1024).toFixed(0)} KiB`);
