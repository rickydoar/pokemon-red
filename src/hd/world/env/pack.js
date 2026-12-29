// Compact storage for derived overworld data. Shared by tools/bake/env.mjs and the runtime.
// Layout (gzipped): [u32 header length][json header][planes...]. Each plane is stored as
// differences from the texel to its left.

export function fieldHash(F) {
  let h = 0x811c9dc5;
  const mix = (v) => { h = Math.imul(h ^ v, 0x01000193); };
  const { H, A, B } = F;
  for (let k = 0; k < H.length; k++) { mix(Math.round(H[k] * 100)); mix(A[k * 4] | (A[k * 4 + 1] << 8) | (A[k * 4 + 2] << 16)); mix(B[k * 4]); }
  return h >>> 0;
}

export function pack(meta, planes) {
  const head = { meta, planes: planes.map((p) => ({ name: p.name, w: p.w, n: p.data.length, bits: p.bits || 8, scale: p.scale || 1 })) };
  let json = new TextEncoder().encode(JSON.stringify(head));
  const hl = (json.length + 3) & ~3;
  let size = 4 + hl; for (const p of head.planes) size += (p.n * (p.bits / 8) + 3) & ~3;
  const buf = new ArrayBuffer(size); new DataView(buf).setUint32(0, hl, true);
  const bytes = new Uint8Array(buf); bytes.fill(32, 4, 4 + hl); bytes.set(json, 4);
  let o = 4 + hl;
  for (const [i, p] of head.planes.entries()) {
    const src = planes[i].data, out = p.bits === 16 ? new Int16Array(buf, o, p.n) : new Uint8Array(buf, o, p.n);
    let prev = 0;
    for (let k = 0; k < p.n; k++) { const v = Math.round(src[k] * p.scale); out[k] = k % p.w ? v - prev : v; prev = v; }
    o += (p.n * (p.bits / 8) + 3) & ~3;
  }
  return bytes;
}

export function unpack(buf) {
  const hl = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl)));
  const planes = {}; let o = 4 + hl;
  for (const p of head.planes) {
    const src = p.bits === 16 ? new Int16Array(buf, o, p.n) : new Uint8Array(buf, o, p.n);
    for (let r = 0; r < p.n; r += p.w) for (let k = r + 1; k < r + p.w; k++) src[k] += src[k - 1];
    if (p.bits === 16) { const f = new Float32Array(p.n), inv = 1 / p.scale; for (let k = 0; k < p.n; k++) f[k] = src[k] * inv; planes[p.name] = f; }
    else planes[p.name] = src;
    o += (p.n * (p.bits / 8) + 3) & ~3;
  }
  return { meta: head.meta, planes };
}
