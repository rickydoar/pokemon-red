import * as THREE from 'three';

// Fills nearly transparent pixels with a neutral color, and returns the coverage of each tile.
function fill(px, N) {
  const T = N / 4, cov = new Float64Array(16);
  for (let i = 0; i < 16; i++) {
    const x0 = (i % 4) * T, y0 = ((i / 4) | 0) * T;
    let n = 0;
    for (let y = 0; y < T; y++) for (let k = ((y0 + y) * N + x0) * 4, e = k + T * 4; k < e; k += 4) {
      const a = px[k + 3];
      if (a < 40) { px[k] = 120; px[k + 1] = 128; px[k + 2] = 0; } else if (a >= 128) n++;
    }
    cov[i] = n / (T * T);
  }
  return cov;
}

// 2x2 downsample with alpha-weighted color.
function down(prev, w, h, raw) {
  const R = w * 4;
  for (let y = 0; y < h; y++) {
    const y2 = Math.min(w - 1, y * 2), y3 = Math.min(w - 1, y2 + 1), r0 = y2 * R, r1 = y3 * R;
    let o = y * h * 4;
    for (let x = 0; x < h; x++, o += 4) {
      const x2 = Math.min(w - 1, x * 2) * 4, x3 = Math.min(w - 1, x * 2 + 1) * 4;
      const p = r0 + x2, p1 = r0 + x3, q = r1 + x2, q1 = r1 + x3;
      const a0 = prev[p + 3] + 1, a1 = prev[p1 + 3] + 1, a2 = prev[q + 3] + 1, a3 = prev[q1 + 3] + 1, a = a0 + a1 + a2 + a3;
      raw[o] = ((prev[p] * a0 + prev[p1] * a1 + prev[q] * a2 + prev[q1] * a3) / a) | 0;
      raw[o + 1] = ((prev[p + 1] * a0 + prev[p1 + 1] * a1 + prev[q + 1] * a2 + prev[q1 + 1] * a3) / a) | 0;
      raw[o + 2] = ((prev[p + 2] * a0 + prev[p1 + 2] * a1 + prev[q + 2] * a2 + prev[q1 + 2] * a3) / a) | 0;
      raw[o + 3] = (a - 4) >> 2;
    }
  }
}

function histogram(raw, h, x0, y0, tw, hist) {
  hist.fill(0);
  for (let y = 0; y < tw; y++) for (let j = ((y0 + y) * h + x0) * 4 + 3, e = j + tw * 4; j < e; j += 4) hist[raw[j]]++;
}

function rescale(raw, out, h, x0, y0, tw, lut) {
  for (let y = 0; y < tw; y++) for (let j = ((y0 + y) * h + x0) * 4 + 3, e = j + tw * 4; j < e; j += 4) out[j] = lut[raw[j]];
}

/** Turns a 4x4 tile canvas into a texture with a coverage-preserving mip chain. */
export function atlasTexture(cv, c, N) {
  const src = c.getImageData(0, 0, N, N).data, base = new Uint8Array(src.buffer, src.byteOffset, src.length);
  const cov = fill(base, N);
  const mips = [{ data: base, width: N, height: N }], hist = new Uint32Array(256), lut = new Uint8Array(256);
  let prev = base, w = N;
  while (w > 1) {
    const h = w >> 1, raw = new Uint8Array(h * h * 4);
    down(prev, w, h, raw);
    prev = raw; w = h;
    let out = raw;
    const tw = h / 4;
    if (tw >= 6 && Number.isInteger(tw)) {
      out = raw.slice();
      for (let i = 0; i < 16; i++) {
        const x0 = (i % 4) * tw, y0 = ((i / 4) | 0) * tw;
        histogram(raw, h, x0, y0, tw, hist);
        let acc = 0, th = 255; const want = cov[i] * tw * tw;
        for (; th > 1; th--) { acc += hist[th]; if (acc >= want) break; }
        const sc = Math.max(0.7, Math.min(3, 128 / Math.max(th, 1)));
        for (let k = 0; k < 256; k++) lut[k] = Math.min(255, k * sc);
        rescale(raw, out, h, x0, y0, tw, lut);
      }
    }
    mips.push({ data: out, width: h, height: h });
  }
  const tex = new THREE.DataTexture(base, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.mipmaps = mips; tex.generateMipmaps = false; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4; tex.needsUpdate = true; tex.userData.canvas = cv;
  return tex;
}
