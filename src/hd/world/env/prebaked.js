import { setGroundSource } from '../../terrain/ground.js';
import { setWaterSource } from '../../water/bake.js';
import { setMassifSource, massifKey } from '../../terrain/massif.js';
import { setCliffSource } from '../../terrain/massif-tex.js';
import { BOUNDS } from '../geo.js';
import * as SL from '../../layout.js';
import { unpack, fieldHash } from './pack.js';
import { unpackSlice, checkSlice } from './slice-bake.js';

// Derived ground and water data for the overworld, baked by tools/bake/env.mjs.
// Anything missing or stale is computed at runtime instead.

async function load(name, read) {
  try {
    const r = await fetch(import.meta.env.BASE_URL + 'hd/env/' + name);
    if (!r.ok) return null;
    return read(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  } catch { return null; }
}

const interleave = (cs, scale) => {
  const n = cs[0].length, o = new Float32Array(n * 4);
  for (let c = 0; c < 4; c++) { const a = cs[c], s = scale[c]; for (let k = 0; k < n; k++) o[k * 4 + c] = a[k] * s; }
  return o;
};

const rgba = (p, name) => {
  const n = p[name + 0].length, o = new Uint8Array(n * 4);
  for (let c = 0; c < 4; c++) { const a = p[name + c]; for (let k = 0; k < n; k++) o[k * 4 + c] = a[k]; }
  return o;
};

export function installPrebaked(data) {
  if (!data) return;
  const { meta, planes: p } = data, seen = new WeakMap();
  const match = (F) => {
    if (F.x0 !== BOUNDS.x0 || F.z0 !== BOUNDS.z0 || F.w !== BOUNDS.w || F.d !== BOUNDS.d || F.step !== 1) return false;
    if (!seen.has(F)) seen.set(F, fieldHash(F) === meta.hash);
    return seen.get(F);
  };
  setGroundSource((F) => {
    if (!match(F)) return null;
    const n = F.H.length, M = new Uint8Array(F.A), top = new Float32Array(n), foot = new Float32Array(n);
    for (let k = 0; k < n; k++) { M[k * 4] = p.m0[k]; M[k * 4 + 1] = p.m1[k]; M[k * 4 + 2] = p.m2[k]; top[k] = F.H[k] + p.top[k]; foot[k] = F.H[k] - p.foot[k]; }
    return { wear: p.wear, allow: p.allow, M, top, foot };
  });
  setWaterSource((F, o) => {
    if (!o.open || o.flow || !match(F) || JSON.stringify(o.flows) !== meta.flows) return null;
    return {
      A: interleave([p.sd, p.sea, p.wide, p.flow], [1, 1 / 255, 1, 1 / 255]), nx: F.nx, nz: F.nz,
      B: interleave([p.fs, p.fc, p.fx, p.fz], [1, 1, 1, 1]), mx: meta.mx, mz: meta.mz,
      hasSea: meta.hasSea, seaward: meta.seaward, seaStart: meta.seaStart,
    };
  });
  if (p.lift) {
    setMassifSource((F, spec) => (massifKey(spec) === meta.massif && match(F) ? { lift: p.lift, data: rgba(p, 'ms') } : null));
    setCliffSource(() => rgba(p, 'cl'));
  }
}

if (typeof document !== 'undefined') {
  const [world, slice] = await Promise.all([load('world.bin', unpack), load('slice.bin', unpackSlice)]);
  installPrebaked(world);
  if (slice) SL.setSliceSource((legacy) => checkSlice(slice, SL, legacy));
}
