import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';

// Builds coarser index lists over a skinned mesh's own vertices, so skin weights, morph
// targets and every custom attribute stay valid. Runs in a worker (lodworker.js).

// Error budgets as a fraction of the model's size.
const VIEW_STEPS = [0.0015, 0.003, 0.006, 0.012];
const SHADE_STEPS = [0.0015, 0.004, 0.008, 0.016, 0.032];

export const supported = () => !!MeshoptSimplifier.supported;

const MAX_ATTR = 32;
const len = (P, a, b) => { const x = P[a * 3] - P[b * 3], y = P[a * 3 + 1] - P[b * 3 + 1], z = P[a * 3 + 2] - P[b * 3 + 2]; return Math.sqrt(x * x + y * y + z * z); };

function denorm(a) {
  if (!a.normalized) return 1;
  const A = a.array;
  return A instanceof Uint8Array ? 1 / 255 : A instanceof Int8Array ? 1 / 127 : A instanceof Uint16Array ? 1 / 65535 : A instanceof Int16Array ? 1 / 32767 : 1;
}

/** Skin weights folded into three numbers: each bone gets its own direction. */
function skinField(SI, SW, k, n) {
  const out = new Float32Array(n * 3), dir = new Map();
  for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) {
    const w = SW[i * 4 + j] * k; if (!w) continue;
    const b = SI[i * 4 + j]; let d = dir.get(b);
    if (!d) {
      const h = (s) => { const x = Math.sin(b * 127.1 + s * 311.7) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; };
      d = [h(1), h(2), h(3)]; dir.set(b, d);
    }
    out[i * 3] += d[0] * w; out[i * 3 + 1] += d[1] * w; out[i * 3 + 2] += d[2] * w;
  }
  return out;
}

/**
 * Sorts the custom attributes into boundaries and continuous fields without knowing what
 * they mean. A channel that holds one value per triangle (or nearly) and takes few values
 * is a part id or a hard mask: vertices along its edges are locked. Every other channel is
 * weighed by how far the surface travels per unit, so its error counts like a shift of
 * whatever it paints.
 */
function analyse(P, I, n, attrs, scale, o) {
  const lock = new Uint8Array(n), fields = [];
  const tris = I.length / 3;
  for (const a of attrs) {
    const A = a.array, s = a.itemSize;
    for (let c = 0; c < s; c++) {
      const hint = o.channels?.[a.name + '.' + c];
      if (hint === 0) continue;
      let lo = Infinity, hi = -Infinity;
      for (let i = c; i < n * s; i += s) { const v = A[i]; if (v < lo) lo = v; if (v > hi) hi = v; }
      if (!(hi > lo) || !Number.isFinite(hi - lo)) continue;
      let mixed = 0, dist = 0, delta = 0;
      for (let t = 0; t < I.length; t += 3) {
        const i0 = I[t], i1 = I[t + 1], i2 = I[t + 2], v0 = A[i0 * s + c], v1 = A[i1 * s + c], v2 = A[i2 * s + c];
        if (v0 === v1 && v0 === v2) continue;
        if (mixed++ & 3) continue;
        if (v0 !== v1) { dist += len(P, i0, i1); delta += Math.abs(v1 - v0); }
        if (v1 !== v2) { dist += len(P, i1, i2); delta += Math.abs(v2 - v1); }
        if (v2 !== v0) { dist += len(P, i2, i0); delta += Math.abs(v0 - v2); }
      }
      const share = mixed / tris;
      let hard = hint === 'edge' || (hint === undefined && mixed === 0);
      if (hint === undefined && mixed && share < 0.05) {
        const seen = new Set(); let last = NaN;
        for (let i = c; i < n * s && seen.size <= 24; i += s) if (A[i] !== last) seen.add((last = A[i]));
        hard = seen.size <= 24;
      }
      if (hard) {
        if (mixed) for (let t = 0; t < I.length; t += 3) {
          const i0 = I[t], i1 = I[t + 1], i2 = I[t + 2], v0 = A[i0 * s + c];
          if (A[i1 * s + c] !== v0 || A[i2 * s + c] !== v0) lock[i0] = lock[i1] = lock[i2] = 1;
        }
        // A heavy weight keeps parts that touch at a seam from collapsing into each other.
        fields.push({ A, s, c, lo, w: 4 / (hi - lo), hard: true, rank: 1e9 });
        continue;
      }
      if (!delta) continue;
      // Colour steps and other sharp changes would otherwise weigh almost nothing.
      const perUnit = Math.max(dist / delta, (0.04 * scale) / (hi - lo));
      const w = Math.min(perUnit * (hint ?? 1), (4 * scale) / (hi - lo)) / scale;
      fields.push({ A, s, c, lo, w, rank: share });
    }
  }
  return { lock, fields };
}

function pack(n, fixed, fields) {
  const room = MAX_ATTR - fixed.length;
  const use = fields.length > room ? [...fields].sort((a, b) => b.rank - a.rank).slice(0, room) : fields;
  const all = [...fixed, ...use], s = all.length, data = new Float32Array(n * s);
  all.forEach((f, j) => { for (let i = 0; i < n; i++) data[i * s + j] = f.A[i * f.s + f.c] - f.lo; });
  return { data, s, w: all.map((f) => f.w) };
}
const vec3 = (A, w) => [0, 1, 2].map((c) => ({ A, s: 3, c, lo: 0, w }));

/**
 * input: { pos, nor, skinIndex, skinWeight: {array, normalized}, index, attrs: [{name, array, itemSize, normalized}],
 *          morph: Float32Array|null, size, split, bare: Uint8Array|null, channels }
 * split: index count covered by an outline hull that draws only the leading part.
 * bare: per-vertex flag for parts the outline hull never shows.
 */
export async function buildLevels(input) {
  await MeshoptSimplifier.ready;
  const { pos: P, nor: N, morph, size } = input, n = P.length / 3;
  const I = Uint32Array.from(input.index);
  const scale = MeshoptSimplifier.getScale(P, 3) || 1;
  const skin = skinField(input.skinIndex, input.skinWeight.array, denorm(input.skinWeight), n);
  const rel = size / scale;
  const shape = morph ? vec3(morph, 1 / scale) : [];
  const { lock, fields } = analyse(P, I, n, input.attrs, scale, input);
  const view = pack(n, [...vec3(N, 0.25 * rel), ...vec3(skin, 0.06 * rel), ...shape], fields.map((f) => (f.hard ? f : { ...f, w: f.w * 0.8 })));
  const shade = pack(n, [...vec3(skin, 0.08 * rel), ...shape], []);
  const T = input.index.constructor;
  const split = input.split > 0 && input.split < I.length ? input.split : 0;

  const run = (src, F, L, err, floor) => {
    const target = Math.min(src.length, Math.floor(floor) * 3);
    const [out, e] = MeshoptSimplifier.simplifyWithAttributes(src, P, 3, F.data, F.s, F.w, L, target, err, ['ErrorAbsolute', 'RegularizeLight']);
    return { out, e };
  };
  // Each level starts from the one before it, which is cheaper than starting over. Part of
  // the earlier error is carried along because the simplifier no longer sees it.
  const levels = (F, L, steps, floor, cut) => {
    const res = []; let prev = I.length, carried = 0;
    let src = cut ? [I.subarray(0, cut), I.subarray(cut)] : [I];
    const share = src.map((x) => x.length / I.length);
    for (const st of steps) {
      const err = st * size;
      const parts = src.map((x, i) => run(x, F, L, err, floor * share[i]));
      src = parts.map((x) => x.out);
      const total = src.reduce((m, x) => m + x.length, 0);
      const e = Math.max(err * 0.5, ...parts.map((x) => x.e)) + carried;
      carried = e * 0.3;
      if (!total || total > prev * 0.8) continue;
      prev = total;
      const out = new T(total); let o = 0;
      for (const x of src) { out.set(x, o); o += x.length; }
      res.push({ index: out, head: src[0].length, err: e });
    }
    return res;
  };

  const out = { view: levels(view, lock, VIEW_STEPS, 500, split), shade: levels(shade, null, SHADE_STEPS, 250, 0) };
  if (input.bare) {
    // Leading triangles are the ones the hull shows; the rest follow.
    const regroup = (src) => {
      const r = new T(src.length); let a = 0, b = src.length;
      for (let t = 0; t < src.length; t += 3) {
        if (input.bare[src[t]] && input.bare[src[t + 1]] && input.bare[src[t + 2]]) { b -= 3; r[b] = src[t]; r[b + 1] = src[t + 1]; r[b + 2] = src[t + 2]; }
        else { r[a++] = src[t]; r[a++] = src[t + 1]; r[a++] = src[t + 2]; }
      }
      return [r, a];
    };
    for (const l of out.view) [l.index, l.head] = regroup(l.index);
  }
  return out;
}
