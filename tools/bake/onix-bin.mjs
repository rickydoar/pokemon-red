// Collects skinned vertices and writes them in the kit's .bin layout.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const u8 = (v) => Math.round(Math.max(0, Math.min(1, v)) * 255);

export class Pack {
  constructor() { this.pos = []; this.nor = []; this.X = []; this.SI = []; this.SW = []; this.C = []; this.idx = []; }
  get n() { return this.pos.length / 3; }
  /** aux: 4 values in 0..1. weights: [[bone, w], ...]. paint: up to 4 values in 0..1 (below 0.5 is inside). */
  vert(p, n, aux, weights, paint = []) {
    this.pos.push(p[0], p[1], p[2]); this.nor.push(n[0], n[1], n[2]);
    for (let k = 0; k < 4; k++) { this.X.push(u8(aux[k])); this.C.push(u8(paint[k] ?? 1)); }
    const W = weights.filter((w) => w[1] > 0.01).sort((a, b) => b[1] - a[1]).slice(0, 4), tot = W.reduce((s, w) => s + w[1], 0);
    const q = [0, 1, 2, 3].map((k) => (W[k] ? Math.round((W[k][1] / tot) * 255) : 0));
    q[0] += 255 - q.reduce((s, v) => s + v, 0);
    for (let k = 0; k < 4; k++) { this.SI.push(W[k] ? W[k][0] : 0); this.SW.push(q[k]); }
  }
  write(id, S, t0) {
    const nv = this.n;
    if (nv > 65535) throw new Error('too many vertices ' + nv);
    let ext = 0; for (const v of this.pos) { if (!Number.isFinite(v)) throw new Error('NaN position'); ext = Math.max(ext, Math.abs(v)); }
    const q = Math.ceil(ext * 10) / 10, nl = 4;
    const Q = new Int16Array(nv * 3 + (nv & 1)), N = new Int8Array(nv * 4);
    for (let i = 0; i < nv * 3; i++) { Q[i] = Math.round((this.pos[i] / q) * 32767); N[((i / 3) | 0) * 4 + (i % 3)] = Math.round(this.nor[i] * 127); }
    let meta = JSON.stringify({ nv, ni: this.idx.length, q, nl, bones: S.bones.map((b) => [b.name, b.parent, b.pos.map((v) => +v.toFixed(4))]) });
    while (Buffer.byteLength(meta) % 4) meta += ' ';
    const mb = Buffer.from(meta), head = Buffer.alloc(4); head.writeUInt32LE(mb.length);
    const B = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength);
    const file = zlib.gzipSync(Buffer.concat([head, mb, B(Q), B(N), Buffer.from(this.X), Buffer.from(this.SI), Buffer.from(this.SW), Buffer.from(this.C), B(new Uint16Array(this.idx))]), { level: 9 });
    fs.mkdirSync(path.join(root, 'public/hd/creatures'), { recursive: true });
    fs.writeFileSync(path.join(root, 'public/hd/creatures', id + '.bin'), file);
    console.log(`${id}: ${nv} verts, ${this.idx.length / 3} tris, ${S.bones.length} bones, ${(file.length / 1024).toFixed(0)} KiB, ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  }
}
