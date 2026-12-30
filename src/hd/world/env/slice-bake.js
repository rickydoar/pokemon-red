// Lossless offline copy of the Pallet slice field. Baked by tools/bake/env-slice.mjs.
// Layout (gzipped): [u32 header length][json header][4 byte planes of delta-coded float32 heights][A][B].

const PROBES = 320;

/** Fingerprint of the layout landmarks, its paths and the outer heights that the slice blends into. */
export function legacyHash(L, legacy) {
  const { x0, z0, w, d } = L.BOUNDS, nx = w * 2 + 1, nz = d * 2 + 1;
  let h = 0x811c9dc5;
  const marks = JSON.stringify([L.ROUTE, L.GRASS, L.TOWN, L.POND, L.DOCK, L.GATE, L.BRIDGE, L.FALLS, L.POOL, L.LAKE, L.RIVER, L.GREAT_TREE, L.WINDMILL, L.TRAIL_KEY]);
  for (let i = 0; i < marks.length; i++) h = Math.imul(h ^ marks.charCodeAt(i), 0x01000193);
  for (let z = 46; z < 180; z += 3) for (let x = -30; x <= 30; x += 3) h = Math.imul(h ^ Math.round(L.pathDist(x, z) * 100), 0x01000193);
  if (!legacy) return h >>> 0;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + i * 0.5, z = z0 + j * 0.5;
    if (z >= 60 && Math.abs(x) <= 90) { i = (90 - x0) * 2; continue; }
    if (L.blend(x, z) >= 1) continue;
    h = Math.imul(h ^ Math.round(legacy(x, z) * 1000), 0x01000193);
  }
  return h >>> 0;
}

export function packSlice(F, hash) {
  const n = F.H.length, json = new TextEncoder().encode(JSON.stringify({ v: 1, nx: F.nx, nz: F.nz, x0: F.x0, z0: F.z0, waterY: F.waterY, hash }));
  const out = new Uint8Array(4 + json.length + n * 12);
  new DataView(out.buffer).setUint32(0, json.length, true); out.set(json, 4);
  const U = new Uint32Array(F.H.buffer, F.H.byteOffset, n), o = 4 + json.length;
  for (let k = 0; k < n; k++) {
    const v = (k % F.nx ? U[k] - U[k - 1] : U[k]) >>> 0;
    for (let c = 0; c < 4; c++) out[o + c * n + k] = (v >>> (c * 8)) & 255;
  }
  out.set(F.A, o + n * 4); out.set(F.B, o + n * 8);
  return out;
}

export function unpackSlice(buf) {
  const hl = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl)));
  const n = head.nx * head.nz, o = 4 + hl, b = new Uint8Array(buf);
  if (head.v !== 1 || b.length !== o + n * 12) return null;
  const H = new Float32Array(n), U = new Uint32Array(H.buffer);
  for (let k = 0; k < n; k++) {
    const v = (b[o + k] | (b[o + n + k] << 8) | (b[o + 2 * n + k] << 16) | (b[o + 3 * n + k] << 24)) >>> 0;
    U[k] = k % head.nx ? (U[k - 1] + v) >>> 0 : v;
  }
  return { head, H, A: new Uint8Array(buf, o + n * 4, n * 4), B: new Uint8Array(buf, o + n * 8, n * 4) };
}

const b8 = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));

/** Returns makeField data when the bake still matches the live geography, else null. */
export function checkSlice(S, L, legacy) {
  if (!S) return null;
  const { head, H, A, B } = S, { x0, z0, w, d } = L.BOUNDS;
  if (head.x0 !== x0 || head.z0 !== z0 || head.nx !== w * 2 + 1 || head.nz !== d * 2 + 1 || head.waterY !== L.WATER_Y) return null;
  if (head.hash !== legacyHash(L, legacy)) return null;
  // Recompute a spread of samples, favouring the walkable middle where edits are likeliest.
  const o = {}, near = (a, b) => Math.abs(a - b) <= 1;
  let s = 12345; const rnd = () => ((s = (Math.imul(s, 1103515245) + 12345) >>> 0) / 4294967296);
  // plus the landmarks themselves
  const marks = [L.POND, L.BRIDGE, L.FALLS, L.POOL, L.LAKE, L.GREAT_TREE, L.WINDMILL, L.GATE].map((m) => [m.x, m.z]);
  marks.push([L.DOCK.x, L.DOCK.z0 + 2], ...L.RIVER, ...L.GRASS.map(([x, z, r]) => [x + r * 0.8, z]));
  for (let p = 0; p < PROBES + marks.length; p++) {
    const mid = p & 1, m = marks[p - PROBES];
    const i = m ? Math.round((m[0] - x0) * 2) : Math.floor((mid ? 0.3 + rnd() * 0.4 : rnd()) * head.nx);
    const j = m ? Math.round((m[1] - z0) * 2) : Math.floor((mid ? rnd() * 0.75 : rnd()) * head.nz), k = j * head.nx + i;
    o.h = 0; o.path = 0; o.sand = 0; o.rock = 0; o.grass = 1; o.tall = 0; o.ao = 1; o.extra = 0;
    L.sampleSlice(x0 + i * 0.5, z0 + j * 0.5, o, legacy);
    // tiny tolerances absorb last-bit differences between JS engines
    if (!(Math.abs(o.h - H[k]) < 1e-3)) return null;
    const q = k * 4;
    if (!near(b8(o.path), A[q]) || !near(b8(o.sand), A[q + 1]) || !near(b8(o.rock), A[q + 2]) || !near(b8(o.ao), A[q + 3]) || !near(b8(o.grass), B[q]) || !near(b8(o.tall), B[q + 1]) || !near(b8(o.extra), B[q + 2])) return null;
  }
  return { H, A, B, C: null };
}
