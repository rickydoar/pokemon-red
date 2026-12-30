import * as THREE from 'three';
import { clamp, lerp, smooth, noise, fbm } from '../../../../../core.js';
import { mix } from '../../../../../hd/town/kit.js';
import { Field2, smin } from '../../../../../hd/cave/geo.js';
import { BOX, STAIR, CRATERS, DIPS, alcoveD, craterH, floorY, zones, lineD } from './plan.js';

// The sculpted earth around the tunnels: a height field whose walls rise steeply from the floor
// and roll over into rounded shoulders. Walls between the camera and the floor stay low.

const STEP = 0.5;
const WALL_REF = [0.36, 0.22, 0.13];

export class Shell {
  constructor(D, exits) {
    const { x0, z0, w, d } = BOX;
    this.D = D; this.exits = exits;
    this.walk = new Field2(x0, z0, w, d, STEP, (x, z) => D.walk.d(x, z, 30));
    this.open = new Field2(x0, z0, w, d, STEP, (x, z) => {
      const e = this.walk.at(x, z);
      if (e > 24) return e;
      let v = e - 0.15 - (noise(x * 0.18, z * 0.18) * 0.7);
      const a = alcoveD(x, z);
      if (a < 20) v = smin(v, a, 2);
      for (const E of exits) {
        const [u, t] = E.local(x, z), len = STAIR.foot + STAIR.len + 3.2;
        if (Math.abs(u) > 20 || t < -20 || t > len + 20) continue;
        const qu = Math.abs(u) - (STAIR.hw + 0.9), qt = Math.max(-2 - t, t - len);
        v = smin(v, Math.hypot(Math.max(qu, 0), Math.max(qt, 0)) + Math.min(Math.max(qu, qt), 0), 1.2);
      }
      return v;
    });
    this.cap = this.limit();
    this.H = new Field2(x0, z0, w, d, STEP, (x, z) => this.shape(x, z));

    const main = D.walk.shapes[0].pts, trails = D.trails.filter((t) => t.path).map((t) => t.pts);
    this.trail = new Field2(x0, z0, w, d, 1, (x, z) => {
      if (this.walk.at(x, z) > 3) return -3;
      let v = 1.0 - lineD(x, z, main);
      for (const t of trails) v = Math.max(v, 0.6 - lineD(x, z, t));
      return Math.max(v, -3);
    });
  }

  /** Highest the earth may stand without hiding floor that lies north of it. */
  limit() {
    const { x0, z0, w, d } = BOX, s = 1, O = this.open;
    const F = new Field2(x0, z0, w, d, s);
    const dist = new Float32Array(F.W * F.H).fill(99);
    for (let j = 0; j < F.H; j++) for (let i = 0; i < F.W; i++) {
      const k = j * F.W + i;
      if (O.at(x0 + i * s, z0 + j * s) < 0) { dist[k] = 0; continue; }
      if (!j) continue;
      let m = dist[k - F.W] + s;
      // spread sideways so the limit also covers a turned camera
      for (let q = 1; q <= 2; q++) {
        if (i - q >= 0) m = Math.min(m, dist[k - F.W - q] + s + q * 1.6);
        if (i + q < F.W) m = Math.min(m, dist[k - F.W + q] + s + q * 1.6);
      }
      dist[k] = Math.min(m, 99);
    }
    for (let k = 0; k < dist.length; k++) F.a[k] = Math.min(12, 0.6 + Math.max(0, dist[k] - 0.5) * 0.62);
    return F.blur(1, 2);
  }

  /** Floor level under the stairs. */
  ramp(x, z) {
    let h = 0;
    for (const E of this.exits) {
      const [u, t] = E.local(x, z);
      if (t < STAIR.foot || Math.abs(u) > 9) continue;
      const r = clamp((t - STAIR.foot - 0.3) / STAIR.len, 0, 1) * STAIR.top - 0.25;
      h = Math.max(h, r * (1 - smooth(STAIR.hw + 1, 9, Math.abs(u))));
    }
    return h;
  }

  shape(x, z) {
    const e = this.open.at(x, z), base = this.ramp(x, z);
    let h = floorY(x, z);
    if (z > 14 && z < 40 && x > -22 && x < 14) for (const c of CRATERS) h += craterH(x, z, c);
    if (e <= 0) return h + base;
    const n = fbm(x * 0.07 + 11, z * 0.07, 3), lump = noise(x * 0.33, z * 0.33 + 5);
    const Z = zones(x, z, this.z ||= {});
    let top = 4.3 + (n - 0.5) * 3 + Z.hall * 1.2 + Z.hollow * 1.0 + Z.den * 0.6 + smooth(3, 14, e) * 1.5;
    const cap = this.cap.at(x, z);
    top = Math.min(top, cap);
    // rounded profile: a short talus, a steep face and a rolled shoulder
    const run = 1.2 + top * 0.36 + (lump - 0.5) * 0.8;
    const t = clamp(e / run, 0, 1);
    const prof = t < 0.12 ? (t / 0.12) * 0.06 : 0.06 + 0.94 * (1 - Math.pow(1 - (t - 0.12) / 0.88, 2.1));
    let y = top * (prof * 0.75 + smooth(0, 1, t) * 0.25);
    // soft ledges follow the strata
    const lay = y / 0.9 + n * 2, f = lay - Math.floor(lay);
    y += (smooth(0.1, 0.5, f) - f) * 0.28 * smooth(0.3, 1, y) * (1 - smooth(0.8, 1, t));
    y += (fbm(x * 0.4, z * 0.4 + 3, 2) - 0.5) * 0.7 * smooth(0, 1.5, e);
    y += (noise(x * 0.9, z * 0.9) - 0.5) * 0.18 * smooth(0, 1, e);
    return Math.max(0, h) * (1 - t) + Math.min(0, h) * (1 - smooth(0, 1.5, e)) + y + base;
  }

  h(x, z) { return this.H.at(x, z); }
  edge(x, z) { return this.open.at(x, z); }
  /** Direction into the earth. */
  out(x, z) { return this.open.grad(x, z, 0.8); }
  /** Walks from (x, z) along (dx, dz) until the earth stands `y` above the floor. */
  face(x, z, dx, dz, y, max = 14) {
    for (let t = 0; t < max; t += 0.15) { const px = x + dx * t, pz = z + dz * t; if (this.h(px, pz) >= y) return [px, pz, t]; }
    return null;
  }
  /** Point on the edge of the open floor reached from (x, z) along (dx, dz). */
  rim(x, z, dx, dz, off = 0, max = 20) {
    for (let t = 0; t < max; t += 0.2) { const px = x + dx * t, pz = z + dz * t; if (this.edge(px, pz) >= off) return [px, pz, t]; }
    return null;
  }
  /** Height the wall reaches behind (x, z). */
  tall(x, z, dx, dz) { return Math.max(this.h(x + dx * 2.5, z + dz * 2.5), this.h(x + dx * 4, z + dz * 4)); }

  floorCol(x, z, Z) {
    let c = mix(0xae8662, 0xc09a72, smooth(0.3, 0.7, fbm(x * 0.09, z * 0.09, 2)));
    c = mix(c, 0x806650, Z.roots * 0.85);
    c = mix(c, 0xa87658, Z.den * 0.8);
    c = mix(c, 0x6e5a68, Z.hollow * 0.9);
    c = mix(c, 0xb89c7c, Z.camp * 0.5);
    return c;
  }

  build(M, s = 0.4, reach = 22) {
    const { x0, z0, w, d } = BOX, B = 8, COARSE = 4;
    const bx = Math.ceil(w / s / B), bz = Math.ceil(d / s / B), W = bx * B + 1;
    const map = new Map(), level = new Uint8Array(bx * bz);
    const v0 = M.n, i0 = M.ni, white = [1, 1, 1];
    const vid = (i, j) => {
      const k = j * W + i; let id = map.get(k);
      if (id === undefined) { const x = x0 + i * s, z = z0 + j * s; id = M.v(x, this.shape(x, z), z, 0, 1, 0, white); map.set(k, id); }
      return id;
    };
    const Y = (id) => M.P[id * 3 + 1];
    const cell = (i, j, q) => {
      const a = vid(i, j), b = vid(i + q, j), c = vid(i + q, j + q), e = vid(i, j + q);
      // split along the flatter diagonal to keep steep walls clean
      if (Math.abs(Y(a) - Y(c)) < Math.abs(Y(b) - Y(e))) { M.tri(a, c, b); M.tri(a, e, c); }
      else { M.tri(a, e, b); M.tri(b, e, c); }
    };
    for (let j = 0; j < bz; j++) for (let i = 0; i < bx; i++) {
      const cx = x0 + (i + 0.5) * B * s, cz = z0 + (j + 0.5) * B * s, half = B * s * 0.75;
      if (this.walk.at(cx, cz) > reach + half) continue;
      const e = this.edge(cx, cz);
      let fine = e > -half - 0.5 && e < half + 6;
      if (!fine) for (const c of [...CRATERS, ...DIPS]) if (Math.hypot(cx - c[0], cz - c[1]) < c[2] * 1.7 + half) fine = true;
      if (!fine) for (const E of this.exits) if (Math.hypot(cx - E.x, cz - E.z) < 16) fine = true;
      level[j * bx + i] = fine ? 1 : 2;
    }
    const lv = (i, j) => (i < 0 || j < 0 || i >= bx || j >= bz ? 0 : level[j * bx + i]);
    for (let j = 0; j < bz; j++) for (let i = 0; i < bx; i++) {
      const L = lv(i, j); if (!L) continue;
      const q = L === 1 ? 1 : COARSE;
      for (let b = 0; b < B; b += q) for (let a = 0; a < B; a += q) cell(i * B + a, j * B + b, q);
    }
    // pull fine vertices on a coarse neighbour's edge onto that edge
    const stitch = (i, j, di, dj) => {
      for (let k = 0; k < B; k += COARSE) {
        const a = Y(vid(i + di * k, j + dj * k)), b = Y(vid(i + di * (k + COARSE), j + dj * (k + COARSE)));
        for (let m = 1; m < COARSE; m++) M.P[vid(i + di * (k + m), j + dj * (k + m)) * 3 + 1] = lerp(a, b, m / COARSE);
      }
    };
    for (let j = 0; j < bz; j++) for (let i = 0; i < bx; i++) {
      if (lv(i, j) !== 1) continue;
      if (lv(i - 1, j) === 2) stitch(i * B, j * B, 0, 1);
      if (lv(i + 1, j) === 2) stitch(i * B + B, j * B, 0, 1);
      if (lv(i, j - 1) === 2) stitch(i * B, j * B, 1, 0);
      if (lv(i, j + 1) === 2) stitch(i * B, j * B + B, 1, 0);
    }
    M.smooth(v0, i0);
    const Z = {};
    for (let i = v0; i < M.n; i++) {
      const a = i * 3, x = M.P[a], y = M.P[a + 1], z = M.P[a + 2], ny = M.N[a + 1];
      const e = this.edge(x, z), base = this.ramp(x, z), rel = y - base;
      zones(x, z, Z);
      let fl = 1 - smooth(-0.1, 0.7, e), loose = 0;
      if (Z.den > 0.01) for (const c of CRATERS) {
        const q = Math.hypot(x - c[0], z - c[1]) / c[2];
        if (q < 1.5) loose = Math.max(loose, 1 - smooth(1.1, 1.5, q));
      }
      for (const c of DIPS) { const q = Math.hypot(x - c[0], z - c[1]) / c[2]; if (q < 1.3) loose = Math.max(loose, (1 - smooth(0.9, 1.3, q)) * 0.6); }
      fl *= 1 - loose;
      const fc = this.floorCol(x, z, Z);
      const fao = lerp(1, 0.68, smooth(-3, 0.6, e));
      // walls darken at the foot and fade into the dark away from the tunnels
      const far = smooth(5, reach - 6, this.walk.at(x, z));
      const wao = lerp(0.7, 1.05, smooth(0, 2.2, rel)) * lerp(0.85, 1, smooth(0.3, 0.8, ny)) * (1 - far * 0.97);
      let lc = mix(0x94664c, 0xa87a5c, noise(x * 0.5, z * 0.5)), lao = 1;
      if (loose > 0) {
        for (const c of CRATERS) { const q = Math.hypot(x - c[0], z - c[1]) / c[2]; if (q < 1.2) lao = Math.min(lao, lerp(0.22, 1.05, smooth(0.15, 1.05, q))); }
        for (const c of DIPS) { const q = Math.hypot(x - c[0], z - c[1]) / c[2]; if (q < 1.2) lao = Math.min(lao, lerp(0.6, 1.08, smooth(0.1, 1.05, q))); }
      }
      const wl = Math.max(0, 1 - fl - loose);
      // The shader divides wall colour by WALL_REF, so floor and wall can share vertices at the seam.
      for (let k = 0; k < 3; k++) M.C[a + k] = fc[k] * fao * fl + wao * wl * WALL_REF[k] + lc[k] * lao * loose;
      M.D[i * 4] = smooth(-1.2, 0.8, this.trail.at(x, z)) * (1 - Z.den * 0.7);
      M.D[i * 4 + 1] = fl; M.D[i * 4 + 2] = loose; M.D[i * 4 + 3] = 0;
    }
  }

  /** Region masks read by the earth shader. */
  zoneTex() {
    const { x0, z0, w, d } = BOX, nx = 168, nz = 124, data = new Uint8Array(nx * nz * 4), Z = {};
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = x0 + ((i + 0.5) / nx) * w, z = z0 + ((j + 0.5) / nz) * d, k = (j * nx + i) * 4;
      zones(x, z, Z);
      data[k] = Z.roots * 255; data[k + 1] = Z.den * 255; data[k + 2] = Z.hollow * 255;
      data[k + 3] = Z.day * smooth(-4, 1, this.edge(x, z) + 1.5) * 255;
    }
    const tex = new THREE.DataTexture(data, nx, nz, THREE.RGBAFormat);
    tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
    return { tex, box: new THREE.Vector4(x0, z0, 1 / w, 1 / d) };
  }
}
