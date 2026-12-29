import * as THREE from 'three';
import { toon, QUALITY } from '../../../shared.js';
import { rng, lerp, smooth, clamp } from '../../../../core.js';

// Chunky, beveled, stratified rock for outcrops, the cave mouth and Mt. Moon.

const lin = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const glc = (hex) => `vec3(${lin(hex).map((v) => v.toFixed(3)).join(',')})`;

let mat;
export function rockMat() {
  return (mat ||= toon({
    vertexColors: true, key: 'pewter-rock', ramp: 0.0, soft: 0.16, rim: 0.1, shade: 0xd8e0f6, amb: 1.25,
    vhead: 'attribute vec4 aR; varying vec4 vR; varying vec3 vRN;',
    vert: 'vR = aR; vRN = normalize(mat3(modelMatrix) * objectNormal);',
    fhead: 'varying vec4 vR; varying vec3 vRN;',
    frag: /* glsl */`
      vec3 N = normalize(vRN);
      vec3 P = vHdW;
      vec3 bw = abs(N) + 1e-3; bw *= bw; bw *= bw; bw /= (bw.x + bw.y + bw.z);
      float sc = mix(1., .32, vR.w);
      vec4 t1 = texture2D(uNoise, P.zy * .16 * sc) * bw.x + texture2D(uNoise, P.xz * .16 * sc) * bw.y + texture2D(uNoise, P.xy * .16 * sc) * bw.z;
      vec4 t0 = texture2D(uNoise, P.xz * .012 + P.y * .006);
      float hz = P.x * .8 + P.z * .6;
      vec4 t2 = texture2D(uNoise, vec2(hz * .35, P.y * .07) * sc);
      // strata
      float sy = P.y * mix(.9, .22, vR.w) + t0.r * 1.6 + P.x * .03 + P.z * .02;
      float f = fract(sy), layer = floor(sy);
      float lh = hdHash(vec2(layer, 7.1));
      float side = 1. - smoothstep(.55, .85, N.y);
      vec3 rc = diffuseColor.rgb * (.86 + .28 * t1.r) * (.92 + .16 * t0.g);
      rc *= mix(1., .9 + .16 * lh, side * .8);
      rc = mix(rc, rc * vec3(1.1, 1., .9), smoothstep(.6, 1., lh) * side * .6);
      float brk = smoothstep(.35, .65, texture2D(uNoise, vec2(hz * .05, layer * .137)).g);
      rc *= 1. - (1. - smoothstep(0., .1, f)) * .22 * side * brk;
      rc *= 1. + smoothstep(.82, .97, f) * .1 * side * brk;
      // vertical weathering streaks
      rc *= mix(1., mix(.86, 1.06, smoothstep(.38, .55, t2.g)), side * .8);
      rc *= mix(vec3(.9, .92, 1.06), vec3(1.06, 1.03, .97), smoothstep(-.3, .8, N.y));
      rc *= 1. + vR.z * .14;
      // turf on ledges
      float tv = (N.y - .62) * 3. + (vR.y - .5) * 2.2 + (t1.g - .5) * 1.4;
      float turf = smoothstep(0., .12, tv) * step(.02, vR.y);
      vec3 g1 = mix(${glc(0x4f8a38)}, ${glc(0x93b444)}, smoothstep(.3, .75, t1.r * .7 + t0.g * .5));
      vec3 g2 = mix(${glc(0xb88a2e)}, ${glc(0xe0b440)}, smoothstep(.3, .75, t1.r));
      vec3 gc = mix(g1, g2, smoothstep(.45, .62, t0.r) * .75);
      diffuseColor.rgb = mix(rc, gc, turf) * mix(.45, 1., vR.x);
    `,
    outc: /* glsl */`
      // soft sky fill so the shaded west face keeps its form
      float fillL = max(dot(N, normalize(vec3(-.55, .65, .5))), 0.);
      outgoingLight += diffuseColor.rgb * uAmbSky * fillL * mix(.18, .42, vR.w) * (1. - hdLit);
      outgoingLight *= mix(.6, 1., vR.x);
    `,
  }));
}

export class RockGeo {
  constructor(seed = 1, o = {}) {
    this.P = []; this.N = []; this.C = []; this.A = []; this.I = [];
    this.R = rng(seed); this.big = o.big || 0; this.ground = o.ground || null;
    this.xf = null; // optional { x, y, z, ry }
  }
  rnd(a, b) { return a + (b - a) * this.R(); }
  v(x, y, z, nx, ny, nz, c, ao = 1, turf = 0, edge = 0) {
    if (this.xf) { const { x: ox, y: oy, z: oz, c: cs, s: sn } = this.xf; [x, y, z] = [ox + x * cs + z * sn, oy + y, oz - x * sn + z * cs]; [nx, nz] = [nx * cs + nz * sn, -nx * sn + nz * cs]; }
    const l = Math.hypot(nx, ny, nz) || 1;
    this.P.push(x, y, z); this.N.push(nx / l, ny / l, nz / l); this.C.push(c[0], c[1], c[2]); this.A.push(ao, turf, edge, this.big);
    return this.P.length / 3 - 1;
  }
  frame(x, y, z, ry) { this.xf = { x, y, z, c: Math.cos(ry), s: Math.sin(ry) }; }
  tri(a, b, c) {
    const P = this.P, N = this.N, A = a * 3, B = b * 3, C = c * 3;
    const ux = P[B] - P[A], uy = P[B + 1] - P[A + 1], uz = P[B + 2] - P[A + 2], vx = P[C] - P[A], vy = P[C + 1] - P[A + 1], vz = P[C + 2] - P[A + 2];
    const d = (uy * vz - uz * vy) * (N[A] + N[B] + N[C]) + (uz * vx - ux * vz) * (N[A + 1] + N[B + 1] + N[C + 1]) + (ux * vy - uy * vx) * (N[A + 2] + N[B + 2] + N[C + 2]);
    if (d < 0) this.I.push(a, c, b); else this.I.push(a, b, c);
  }
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }

  /**
   * A beveled, tapering rock column. (x,y,z) is the base center.
   * o: { sx, sz, ry, taper (top/bottom), tiers, lean:[x,z], tilt, col, turf, sides, cap, rough, sink, aoH, ledge }
   * Returns the center of the top.
   */
  crag(x, y, z, r, h, o = {}) {
    const R = this.R, sides = o.sides || (QUALITY.low ? 6 : 7), sx = o.sx || 1, sz = o.sz || 1, ry = o.ry ?? R() * 6.283;
    const cs = Math.cos(ry), sn = Math.sin(ry), taper = o.taper ?? 0.7, tiers = o.tiers ?? Math.max(1, Math.round(h / (r * 1.6)));
    const lean = o.lean || [this.rnd(-0.12, 0.12) * h, this.rnd(-0.12, 0.12) * h], tilt = o.tilt ?? 0.18, ta = R() * 6.283;
    const col = lin(o.col ?? 0xa8a098), turf = o.turf ?? 0.5, rough = o.rough ?? 0.22, sink = o.sink ?? Math.min(r, 3) * 0.6;
    const ledge = o.ledge ?? 0.1, bev = Math.min(0.28, (o.bevel ?? 0.16));
    const vary = this.rnd(0.93, 1.07); for (let i = 0; i < 3; i++) col[i] *= vary;
    // footprint
    const fp = [];
    for (let i = 0; i < sides; i++) { const a = ((i + this.rnd(-0.22, 0.22)) / sides) * 6.2832, k = 1 + this.rnd(-rough, rough); fp.push([Math.cos(a) * k, Math.sin(a) * k]); }
    // beveled outline: two points per corner
    const ring = [];
    for (let i = 0; i < sides; i++) {
      const p = fp[i], a = fp[(i + sides - 1) % sides], b = fp[(i + 1) % sides];
      ring.push([lerp(p[0], a[0], bev), lerp(p[1], a[1], bev), i], [lerp(p[0], b[0], bev), lerp(p[1], b[1], bev), i]);
    }
    const M = ring.length;
    // profile: [t, scale, ao, edge]
    const prof = [];
    const aoH = o.aoH ?? Math.min(h * 0.5, r * 1.2 + 0.3);
    const cuts = [0]; for (let i = 1; i < tiers; i++) cuts.push((i + this.rnd(-0.25, 0.25)) / tiers); cuts.push(1);
    const bt = Math.min(0.12, (r * 0.1) / h);
    for (let i = 0; i < tiers; i++) {
      const t0 = cuts[i], t1 = cuts[i + 1], s0 = lerp(1, taper, t0) * (i ? 1 - ledge * 0.3 : 1), s1 = lerp(1, taper, t1) * (1 + ledge * 0.5 * (i < tiers - 1 ? 1 : 0));
      const inset = Math.min(0.2, 0.1);
      if (i === 0) prof.push([-sink / h, s0 * 1.04, 0.2, 0, 0]);
      else prof.push([t0, s0 - ledge * 0.4, 0.55, 0, i]);
      prof.push([t0 + (t1 - t0) * 0.45, lerp(s0, s1, 0.45) * 1.03, 1, 0, i]);
      prof.push([t1 - bt, s1, 1, 0.6, i]);
      prof.push([t1, s1 - inset * (i === tiers - 1 ? 1.4 : 0.8), 1, 1, i]);
    }
    const tierJ = cuts.map(() => fp.map(() => this.rnd(-0.07, 0.07)));
    const tierO = cuts.map((_, i) => (i ? [this.rnd(-0.08, 0.08), this.rnd(-0.08, 0.08)] : [0, 0]));
    const tx = Math.cos(ta) * tilt, tz = Math.sin(ta) * tilt;
    const pts = prof.map(([t, s, , , ti]) => ring.map(([u, w, ci]) => {
      const k = s * r * (1 + tierJ[ti][ci]);
      const lx = u * k * sx + tierO[ti][0] * r, lz = w * k * sz + tierO[ti][1] * r;
      const wx = lx * cs + lz * sn, wz = -lx * sn + lz * cs, tt = Math.max(0, t);
      return [x + wx + lean[0] * tt, y + t * h + (wx * tx + wz * tz) * tt, z + wz + lean[1] * tt];
    }));
    // face normals per cell
    const L = prof.length, fn = [];
    for (let j = 0; j < L - 1; j++) {
      fn.push([]);
      for (let i = 0; i < M; i++) {
        const a = pts[j][i], b = pts[j][(i + 1) % M], c = pts[j + 1][(i + 1) % M], d = pts[j + 1][i];
        const e1 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], e2 = [d[0] - b[0], d[1] - b[1], d[2] - b[2]];
        let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
        const tt = Math.max(0, prof[j][0]), ox = a[0] - (x + lean[0] * tt), oz = a[2] - (z + lean[1] * tt);
        if (n[0] * ox + n[2] * oz < 0) n = n.map((v) => -v);
        const l = Math.hypot(...n) || 1; fn[j].push(n.map((v) => v / l));
      }
    }
    const soft = o.soft ?? 0.3;
    const ground = this.ground;
    const aoAt = (p, k) => {
      let g = y; if (ground && !this.xf) g = ground(p[0], p[2]);
      return clamp(k * lerp(0.35, 1, smooth(-0.2, aoH, p[1] - g)), 0, 1) * (o.ao ?? 1);
    };
    const turfAt = (t, n) => (t > 0.98 ? turf : n[1] > 0.5 ? turf * 0.8 : turf * 0.5);
    const row = [];
    for (let j = 0; j < L - 1; j++) {
      const shade = 0.97 + ((j * 0.37) % 0.06);
      for (let i = 1; i < M; i += 2) {
        const i1 = (i + 1) % M, n = fn[j][i], fk = shade * (0.94 + ((i * 0.618 + prof[j][4] * 0.3) % 0.12));
        const c = [col[0] * fk, col[1] * fk, col[2] * fk];
        const mk = (jj, ii, sg) => {
          const p = pts[jj][ii], pr = prof[jj];
          // blend a little toward neighbours vertically and radially for a softer read
          const nb = fn[jj === j ? Math.max(0, j - 1) : Math.min(L - 2, j + 1)][i];
          const side = fn[j][(i + sg + M) % M];
          const kv = n[0] * nb[0] + n[1] * nb[1] + n[2] * nb[2] > 0.8 ? 0.5 : 0.12;
          const nx = n[0] + nb[0] * kv + side[0] * soft, ny = n[1] + nb[1] * kv + side[1] * soft, nz = n[2] + nb[2] * kv + side[2] * soft;
          return this.v(p[0], p[1], p[2], nx, ny, nz, c, aoAt(p, pr[2]), turfAt(pr[0], n), pr[3]);
        };
        const A = mk(j, i, -1), B = mk(j, i1, 1), C = mk(j + 1, i1, 1), D = mk(j + 1, i, -1);
        this.quad(A, B, C, D);
        row[i] = [A, B, C, D];
      }
      for (let i = 1; i < M; i += 2) {
        const q = row[i], q2 = row[(i + 2) % M];
        this.quad(q[1], q2[0], q2[3], q[2]);
      }
    }
    // cap
    const top = pts[L - 1], cx = top.reduce((s, p) => s + p[0], 0) / M, cy = top.reduce((s, p) => s + p[1], 0) / M, cz = top.reduce((s, p) => s + p[2], 0) / M;
    const dome = (o.cap ?? 0.12) * r * taper;
    const ids = top.map((p) => this.v(p[0], p[1], p[2], (p[0] - cx) / r * 0.5 - tx, 1, (p[2] - cz) / r * 0.5 - tz, col, o.ao ?? 1, turf, 0.5));
    const mid = this.v(cx, cy + dome, cz, -tx, 1, -tz, col, o.ao ?? 1, turf, 0);
    for (let i = 0; i < M; i++) this.tri(mid, ids[i], ids[(i + 1) % M]);
    return [cx, cy + dome * 0.6, cz];
  }

  /** A rounded-chunky boulder centered near (x,y,z), optionally rotated. */
  chunk(x, y, z, rx, ry, rz, o = {}) {
    const R = this.R, seg = o.seg || (QUALITY.low ? 7 : 9), rows = o.rows || (QUALITY.low ? 4 : 6);
    const col = lin(o.col ?? 0xa8a098), kv = this.rnd(0.92, 1.08); for (let i = 0; i < 3; i++) col[i] *= kv;
    const e = new THREE.Euler(o.ax || 0, o.ay ?? R() * 6.28, o.az || 0, 'YXZ'), m = new THREE.Matrix4().makeRotationFromEuler(e).elements;
    // random cutting planes give broad faces
    const planes = [];
    const np = o.planes || 9;
    for (let i = 0; i < np; i++) { const yy = 1 - (2 * (i + 0.5)) / np, a = i * 2.4 + R(), s = Math.sqrt(1 - yy * yy); planes.push([Math.cos(a) * s, yy, Math.sin(a) * s, this.rnd(0.72, 0.92)]); }
    const turf = o.turf ?? 0.3, base = this.P.length / 3, ao = o.ao ?? 1;
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= seg; i++) {
      const th = (j / rows) * Math.PI, ph = ((i % seg) / seg) * 6.2832 + (j % 2) * 0.3;
      const d = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)];
      let k = 1.15, n = [...d];
      for (const p of planes) { const dd = d[0] * p[0] + d[1] * p[1] + d[2] * p[2]; if (dd > 0.1 && p[3] / dd < k) { k = p[3] / dd; n = [lerp(d[0], p[0], 0.6), lerp(d[1], p[1], 0.6), lerp(d[2], p[2], 0.6)]; } }
      const lx = d[0] * k * rx, ly = d[1] * k * ry, lz = d[2] * k * rz;
      const X = m[0] * lx + m[4] * ly + m[8] * lz, Y = m[1] * lx + m[5] * ly + m[9] * lz, Z = m[2] * lx + m[6] * ly + m[10] * lz;
      const nx = n[0] / rx, ny = n[1] / ry, nz = n[2] / rz;
      const NX = m[0] * nx + m[4] * ny + m[8] * nz, NY = m[1] * nx + m[5] * ny + m[9] * nz, NZ = m[2] * nx + m[6] * ny + m[10] * nz;
      const a = ao * lerp(0.5, 1, smooth(-ry, ry * 0.4, Y));
      this.v(x + X, y + Y, z + Z, NX, NY, NZ, col, a, turf, 0);
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) {
      const a = base + j * (seg + 1) + i, b = a + seg + 1;
      if (j > 0) this.tri(a, a + 1, b + 1);
      if (j < rows - 1) this.tri(a, b + 1, b);
    }
  }

  /** Smooth grid surface. f(i,j) -> [x,y,z,ao,turf]. `out(p)` gives a hint for the outward side. */
  surface(nu, nv, f, col, out) {
    const c0 = lin(col), pts = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pts.push(f(i / nu, j / nv, i, j));
    const at = (i, j) => pts[clamp(j, 0, nv) * (nu + 1) + clamp(i, 0, nu)], base = this.P.length / 3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const p = at(i, j), a = at(i + 1, j), b = at(i - 1, j), c = at(i, j + 1), d = at(i, j - 1);
      const u = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], v = [c[0] - d[0], c[1] - d[1], c[2] - d[2]];
      let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const h = out(p, i / nu, j / nv);
      if (n[0] * h[0] + n[1] * h[1] + n[2] * h[2] < 0) n = n.map((q) => -q);
      if (Math.hypot(...n) < 1e-9) n = h;
      this.v(p[0], p[1], p[2], n[0], n[1], n[2], p[5] || c0, p[3] ?? 1, p[4] ?? 0, 0);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i; this.quad(a, a + 1, a + nu + 2, a + nu + 1); }
  }

  mesh({ cast = true, receive = true, name = 'pewter-rock' } = {}) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3));
    g.setAttribute('aR', new THREE.Float32BufferAttribute(this.A, 4));
    g.setIndex(this.I); g.computeBoundingSphere(); g.computeBoundingBox();
    const m = new THREE.Mesh(g, rockMat()); m.castShadow = cast; m.receiveShadow = receive; m.name = name; m.matrixAutoUpdate = false;
    return m;
  }
}
