import * as THREE from 'three';
import { rng, smooth } from '../../../../../core.js';
import { Kit, mix } from '../../../../../hd/town/kit.js';
import { QUALITY } from '../../../../../hd/shared.js';
import { Mesh3, chunk } from '../../../../../hd/cave/geo.js';
import { boulder, stalagmite, glowcap, glowgrass } from '../../../../../hd/cave/forms.js';
import { rockMat, propMat, propDepth, TFX } from './mats.js';
import * as fx from './fx.js';

// Collects the geometry, lights and effects of Rock Tunnel and assembles them.

export const count = (n) => Math.max(1, Math.round(n * QUALITY.k));
export const WARM = 0xffa050;

function dataTex(data, w, h) {
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true;
  return t;
}
const q8 = (v) => (v <= 0 ? 0 : v >= 1 ? 255 : (v * 255 + 0.5) | 0);

export class TunnelScene {
  constructor(A, P, look, seed = 31) {
    Object.assign(this, { A, P, look, S: A.scene, R: rng(seed), rock: look.rock.a, ground: P.floor });
    this.shell = new Mesh3(65536); this.forms = new Mesh3(16384); this.decor = new Mesh3(16384); this.small = new Mesh3(8192);
    this.K = new Kit(seed + 1); this.anchors = []; this.mark = [0, 0, 0, 0];
    this.lights = []; this.haloL = []; this.moteL = []; this.mistL = []; this.beamL = []; this.dripL = []; this.glintL = []; this.extra = []; this.ups = [];
    this.taken = [];
    this.masks = { damp: [], moss: [], grass: [] };
  }
  r(a = 0, b = 1) { return a + (b - a) * this.R(); }

  // ---- occupancy ----
  claim(x, z, r) { this.taken.push([x, z, r]); }
  free(x, z, r) { return !this.taken.some(([a, b, q]) => Math.abs(a - x) < q + r && Math.hypot(a - x, b - z) < q + r); }

  // ---- cutaway anchors for kit geometry ----
  flush() { const [n0, x, z, m] = this.mark; if (this.K.n > n0) this.anchors.push([n0, this.K.n, x, z, m]); this.mark = [this.K.n, 0, 0, 0]; }
  /** Kit geometry built inside fn() reacts to the cutaway as one piece. mode 1 lowers with the rock, 2 ducks in the line of sight, 3 (overhead) fades. */
  group(x, z, mode, fn) {
    this.flush(); const prev = this.cur; this.mark = [this.K.n, x, z, mode]; this.cur = [x, z, mode];
    const out = fn(this.K); this.flush();
    this.cur = prev; if (prev) this.mark = [this.K.n, ...prev];
    return out;
  }

  // ---- light and effects ----
  lightAt(x, y, z, col, power, r, o = {}) { const L = { x, y, z, col, power, r, ...o }; this.lights.push(L); return L; }
  halo(x, y, z, r, col, k = 0.3, o = {}) { this.haloL.push({ x, y, z, r, col, k, cut: this.cur || null, ...o }); }
  mote(x, y, z, col, o = {}) { this.moteL.push({ x, y, z, col, s: o.s ?? this.r(0.035, 0.07), ...o }); }
  mist(x, y, z, r, col, k = 0.08) { this.mistL.push({ x, y, z, r, col, k }); }
  glint(x, y, z, col, s = 0.12, k = 1) { this.glintL.push({ x, y, z, col, s, k }); }
  drip(x, z, top, y = this.ground(x, z), o = {}) { this.dripL.push({ x, y, z, top, ...o }); }
  mask(kind, x, z, r, k = 1) { this.masks[kind].push([x, z, r, k]); }

  // ---- nature ----
  stone(x, z, s, col = this.rock, o = {}) {
    const M = s < 0.35 ? this.small : this.decor, y = (o.y ?? this.ground(x, z)) + s * (o.lift ?? 0.25);
    boulder(M, this.R, x, y, z, s * (o.sx ?? 1.25), s * (o.sy ?? 0.8), s, col, o);
  }
  rubble(x, z, rad, n, s = 0.3, col = this.rock) {
    for (let i = 0; i < n; i++) {
      const a = this.r(0, 6.283), d = Math.sqrt(this.R()) * rad, k = s * this.r(0.4, 1.3) * (1.2 - (d / rad) * 0.6);
      this.stone(x + Math.cos(a) * d, z + Math.sin(a) * d, k, col, { planes: 6, sides: k < 0.35 ? 6 : 8, rings: k < 0.35 ? 4 : 5 });
    }
  }
  spire(x, z, h, rad = h * 0.24, col = this.rock, kids = 2) {
    const y = this.ground(x, z), top = 0xc8b8a4;
    stalagmite(h > 1.6 ? this.forms : this.decor, x, y, z, h, rad, col, { top: mixc(col, top) });
    for (let k = 0; k < kids; k++) {
      const a = this.r(0, 6.28), d = rad * this.r(1.5, 2.4), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      stalagmite(this.small, px, this.ground(px, pz), pz, h * this.r(0.25, 0.5), rad * 0.5, col, { top: mixc(col, top) });
    }
  }
  caps(x, z, col, n = 5, s = 0.3, power = 0.7) {
    const y = this.ground(x, z);
    for (let i = 0; i < n; i++) { const a = this.r(0, 6.28), d = this.r(0.3, 1) * s * 2.6 * (i ? 1 : 0), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; glowcap(this.K, px, this.ground(px, pz), pz, s * (i ? this.r(0.4, 0.9) : 1.25), col, TFX.soft); }
    if (power) this.lightAt(x, y + 0.6, z, col, power, 2.5 + s * 4);
    this.halo(x, y + s * 1.5, z, s * 4, col, 0.14);
  }
  grass(x, z, col, s = 0.5) { glowgrass(this.K, x, this.ground(x, z) - 0.02, z, s, col, TFX.soft); }

  // ---- baking ----
  bake() {
    const { box, wall } = this.P, nx = box.w, nz = box.d, N = nx * nz;
    const C = new Float32Array(N * 3), Dd = new Float32Array(N * 4), col = new THREE.Color();
    for (const L of this.lights) {
      col.set(L.col); const r = L.r, cr = col.r * L.power, cg = col.g * L.power, cb = col.b * L.power, lum = cr * 0.3 + cg * 0.5 + cb * 0.2;
      const i0 = Math.max(0, Math.floor(L.x - r - box.x0)), i1 = Math.min(nx - 1, Math.ceil(L.x + r - box.x0));
      const j0 = Math.max(0, Math.floor(L.z - r - box.z0)), j1 = Math.min(nz - 1, Math.ceil(L.z + r - box.z0));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = box.x0 + i + 0.5, z = box.z0 + j + 0.5, dx = L.x - x, dz = L.z - z, d = Math.hypot(dx, dz);
        if (d >= r) continue;
        let vis = 1;
        if (!L.through && d > 3) {
          const n = Math.ceil(d / 1.5); let deep = 0;
          for (let k = 1; k < n; k++) { const t = k / n; if (d * (1 - t) < 2.5) break; deep = Math.max(deep, wall(L.x - dx * t, L.z - dz * t)); }
          vis = 1 - smooth(1.5, 4, deep); if (vis <= 0) continue;
        }
        const t = 1 - (d * d) / (r * r), f = t * t * (0.35 + 0.65 * t * t) * vis, o = j * nx + i;
        C[o * 3] += cr * f; C[o * 3 + 1] += cg * f; C[o * 3 + 2] += cb * f;
        const dy = Math.max(0.8, L.y), l = Math.hypot(dx, dy, dz), w = lum * f;
        Dd[o * 4] += (dx / l) * w; Dd[o * 4 + 1] += (dy / l) * w; Dd[o * 4 + 2] += (dz / l) * w; Dd[o * 4 + 3] += w;
      }
    }
    const a = new Uint8Array(N * 4), b = new Uint8Array(N * 4), m = new Uint8Array(N * 4);
    const mask = new Float32Array(N * 3);
    ['damp', 'moss', 'grass'].forEach((k, c) => {
      for (const [mx, mz, r, v] of this.masks[k]) {
        for (let j = Math.max(0, Math.floor(mz - r - box.z0)); j <= Math.min(nz - 1, mz + r - box.z0); j++) for (let i = Math.max(0, Math.floor(mx - r - box.x0)); i <= Math.min(nx - 1, mx + r - box.x0); i++) {
          const d = Math.hypot(box.x0 + i + 0.5 - mx, box.z0 + j + 0.5 - mz), o = (j * nx + i) * 3 + c;
          mask[o] = Math.max(mask[o], v * (1 - smooth(r * 0.4, r, d)));
        }
      }
    });
    for (let o = 0; o < N; o++) {
      for (let c = 0; c < 3; c++) a[o * 4 + c] = q8(Math.sqrt(C[o * 3 + c] / 4));
      const w = Dd[o * 4 + 3] || 1;
      for (let c = 0; c < 3; c++) b[o * 4 + c] = q8((Dd[o * 4 + c] / w) * 0.5 + 0.5);
      a[o * 4 + 3] = b[o * 4 + 3] = 255;
      const x = box.x0 + (o % nx) + 0.5, z = box.z0 + Math.floor(o / nx) + 0.5;
      m[o * 4] = q8((this.P.walk(x, z) + 8) / 32);
      for (let c = 0; c < 3; c++) m[o * 4 + 1 + c] = q8(mask[o * 3 + c]);
    }
    return { uRtL: { value: dataTex(a, nx, nz) }, uRtLD: { value: dataTex(b, nx, nz) }, uRtMap: { value: dataTex(m, nx, nz) }, uRtBox: { value: new THREE.Vector4(box.x0, box.z0, 1 / nx, 1 / nz) } };
  }

  finish(U) {
    Object.assign(U, this.bake());
    this.flush();
    const rock = rockMat(U, this.look), prop = (this.propMat = propMat(U)), depth = propDepth();
    const parts = [];
    const add = (g, mat, cast, recv = true, far = 55) => {
      for (const part of chunk(g, 36)) {
        const m = new THREE.Mesh(part, mat); m.castShadow = cast; m.receiveShadow = recv; if (cast) m.customDepthMaterial = depth;
        m.matrixAutoUpdate = false; this.S.add(m); parts.push([m, (far + part.boundingSphere.radius) ** 2]);
      }
    };
    // forms borrowed from Mt. Moon carry smoothness in x and veins in z
    for (const M of [this.forms, this.decor, this.small]) for (let i = 0; i < M.n; i++) {
      const o = i * 4; if (M.D[o] >= 0) { M.D[o] = -Math.max(0.05, M.D[o]); M.D[o + 2] = 0; }
    }
    add(this.shell.geometry(), rock, false);
    if (this.forms.n) add(this.forms.geometry(), rock, !QUALITY.low);
    if (this.decor.n) add(this.decor.geometry(), rock, false);
    if (this.small.n) add(this.small.geometry(), rock, false, true, 32);
    if (this.K.n) {
      const g = this.K.geometry(), A4 = new Float32Array(this.K.n * 4);
      for (const [n0, n1, x, z, m] of this.anchors) if (m) for (let i = n0; i < n1; i++) { A4[i * 4] = x; A4[i * 4 + 1] = z; A4[i * 4 + 2] = m; }
      g.setAttribute('aA', new THREE.BufferAttribute(A4, 4));
      add(g, prop, true);
    }
    for (const e of this.extra) this.S.add(typeof e === 'function' ? e(U) : e);
    fx.assemble(this, U);
    this.ups.push((dt, t, cam) => { if (cam) for (const [m, far] of parts) m.visible = m.geometry.boundingSphere.center.distanceToSquared(cam.position) < far; });
    this.shell = this.forms = this.decor = this.small = this.K = null;
  }
}

const mixc = (a, b) => mix(a, b, 0.25);
