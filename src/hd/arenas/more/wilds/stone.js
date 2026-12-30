import * as THREE from 'three';
import { clamp, lerp, smooth, noise } from '../../../../core.js';
import { toon } from '../../../shared.js';
import { SolidGeo, V, TAU, lin, mulc } from '../../wild/kit.js';
import { seg } from './common.js';

// Sculpted stone for sea stacks, arches and granite kopjes.
// aW: x edge highlight, y occlusion, z turf, w cap.

/**
 * Lofts a faceted solid through rings of points. Each ring is an array of Vector3 around
 * `centers[j]`. Faces are flat across facets and softened along the run by `soft`.
 */
function loft(G, rings, centers, { col, turf = 0.5, soft = 0.35, ground = -1e9, cap = true, capY = null, vary = 0.1, top = null, seed = 0, capDepth = 6 }) {
  const nr = rings.length, n = rings[0].length;
  const fn = [];
  const e1 = V(), e2 = V();
  for (let j = 0; j < nr - 1; j++) {
    const row = [];
    for (let i = 0; i < n; i++) {
      const a = rings[j][i], b = rings[j][(i + 1) % n], c = rings[j + 1][(i + 1) % n], d = rings[j + 1][i];
      const nn = e1.subVectors(c, a).clone().cross(e2.subVectors(d, b));
      if (nn.lengthSq() < 1e-12) nn.copy(a).sub(centers[j]);
      nn.normalize();
      const mid = a.clone().add(c).multiplyScalar(0.5).sub(centers[j].clone().lerp(centers[j + 1], 0.5));
      row.push({ n: nn, flip: nn.dot(mid) < 0 });
      if (row[i].flip) nn.negate();
    }
    fn.push(row);
  }
  const vn = rings.map((r, j) => r.map((_, i) => {
    const s = V();
    for (const jj of [j - 1, j]) if (fn[jj]) for (const ii of [(i + n - 1) % n, i]) s.add(fn[jj][ii].n);
    return s.normalize();
  }));
  const yTop = top ?? rings[nr - 1][0].y;
  const vert = (p, nn, tint, edge) => {
    const ao = lerp(0.5, 1, smooth(ground - 0.5, ground + 3, p.y)) * lerp(0.72, 1, smooth(-0.9, 0.1, nn.y));
    const cp = clamp(nn.y * 0.5 + 0.5 - clamp((yTop - p.y) / capDepth, 0, 1) * 0.6, 0, 1);
    return G.v(p, nn, 0, 0, mulc(col, tint), [edge, ao, turf, cp]);
  };
  for (let j = 0; j < nr - 1; j++) for (let i = 0; i < n; i++) {
    const i1 = (i + 1) % n, F = fn[j][i];
    const tint = 1 + (noise(i * 1.7 + seed, j * 0.45) - 0.5) * 2 * vary;
    const ids = [[j, i], [j, i1], [j + 1, i1], [j + 1, i]].map(([a, b]) => vert(rings[a][b], F.n.clone().lerp(vn[a][b], soft).normalize(), tint, 0));
    if (F.flip) G.i.push(ids[0], ids[2], ids[1], ids[0], ids[3], ids[2]); else G.i.push(ids[0], ids[1], ids[2], ids[0], ids[2], ids[3]);
  }
  if (cap) {
    const r = rings[nr - 1], c = r.reduce((a, p) => a.add(p), V()).multiplyScalar(1 / n);
    const dir = centers[nr - 1].clone().sub(centers[nr - 2]).normalize();
    if (capY !== null) c.y = capY; else c.addScaledVector(dir, 0.2);
    const ci = vert(c, dir, 1.04, 0.3), ids = r.map((p, i) => vert(p, vn[nr - 1][i].clone().lerp(dir, 0.5).normalize(), 1.04, 0.6));
    const flip = fn[nr - 2][0].flip;
    for (let i = 0; i < n; i++) { const a = ids[i], b = ids[(i + 1) % n]; if (flip) G.i.push(ci, b, a); else G.i.push(ci, a, b); }
  }
}

export class Stone {
  constructor(R, { col = 0xc4a888, turf = 0.5, ground = () => 0, water = -1e9 } = {}) {
    this.G = new SolidGeo(); this.R = R; this.col = lin(col); this.turf = turf; this.ground = ground; this.water = water;
  }
  rnd(a, b) { return a + this.R() * (b - a); }
  tone(k = 1) { return mulc(this.col, k * this.rnd(0.93, 1.07)); }

  /**
   * Stratified pillar from y0 to y0+H. `prof(t)` scales the radius along the height.
   * Returns the height of its top.
   */
  pillar(x, y0, z, r, H, { prof = (t) => 1 - 0.3 * t, sx = 1, sz = 1, rot = this.R() * TAU, lean = [0, 0], sides, beds, turf = this.turf, dome = 0.12, jag = 0.2, col, ground, ledge = 1, lod = 0, capDepth = 3 } = {}) {
    const R = this.R, n = sides || (lod ? 8 : seg(13, 10)), nb = beds || clamp(Math.round(H / (lod ? 4 : 1.8)), 3, 16);
    const c = Math.cos(rot), s = Math.sin(rot), seed = R() * 50;
    const ang = [], rad = [];
    for (let i = 0; i < n; i++) { ang.push(((i + this.rnd(-0.3, 0.3)) / n) * TAU); rad.push(1 + this.rnd(-jag, jag) * (i % 3 === 0 ? 1.4 : 0.8)); }
    const g0 = ground ?? Math.max(this.ground(x, z), this.water);
    const rings = [], centers = [];
    const ring = (t, k, jit = 0) => {
      const cx = x + lean[0] * t * t + Math.sin(t * 4 + seed) * r * 0.1, cz = z + lean[1] * t * t + Math.cos(t * 3 + seed) * r * 0.1, y = y0 + t * H;
      centers.push(V(cx, y, cz));
      rings.push(ang.map((a, i) => {
        // each facet steps in and out on its own, so ledges never ring the whole pillar
        const stepK = 1 + (noise(i * 2.3 + seed, Math.floor(t * H * 0.3 + i * 0.37) * 1.7) - 0.5) * 0.16 * ledge;
        const q = r * prof(t) * k * rad[i] * stepK * (1 + (noise(i * 0.7 + seed, t * H * 0.15) - 0.5) * jag * 1.8);
        const lx = Math.cos(a) * q * sx, lz = Math.sin(a) * q * sz;
        return V(cx + lx * c + lz * s, y + (noise(i * 1.3 + seed, t * 9) - 0.5) * jit, cz - lx * s + lz * c);
      }));
    };
    for (let b = 0; b < nb; b++) ring((b / nb) * 0.97, 1, b ? 0.5 : 0);
    ring(1, 0.82, 0.3);
    const topY = y0 + H + r * dome;
    loft(this.G, rings, centers, { col: col || this.tone(), turf, ground: g0, capY: topY, top: y0 + H, seed, soft: 0.25, capDepth });
    const last = centers[centers.length - 1];
    return V(last.x, y0 + H + r * dome * 0.5, last.z);
  }

  /** A sea stack: a notched main pillar buttressed by lesser crags and ringed with fallen blocks. */
  stack(x, z, r, H, { n = 4, turf = this.turf, lod = 0, lean = [0, 0], sx = 1, sz = 1, rot, waist = 0.16, rubble = 4 } = {}) {
    const y0 = this.water - 3, total = H + 3, w = 4 / total;
    const prof = (t) => (1 - 0.3 * t * t) * (1 - waist * Math.exp(-(((t - w) / Math.max(0.06, 2.2 / total)) ** 2))) + 0.3 * smooth(w, 0, t);
    const top = this.pillar(x, y0, z, r, total, { prof, turf, lod, lean, sx, sz, rot, dome: 0.22 });
    const a0 = this.R() * TAU;
    for (let i = 0; i < n; i++) {
      const a = a0 + ((i + this.rnd(-0.3, 0.3)) / n) * TAU, d = r * this.rnd(0.7, 0.95), h = H * (i === 0 ? this.rnd(0.6, 0.8) : this.rnd(0.18, 0.55));
      this.pillar(x + Math.cos(a) * d, y0, z + Math.sin(a) * d, r * this.rnd(0.38, 0.55), h + 3, { prof: (t) => 1.2 - 0.55 * t, turf: h > 6 ? turf * 0.8 : 0, lod: 1, dome: 0.35, sides: lod ? 6 : 9, beds: lod ? 3 : 7, lean: [-Math.cos(a) * r * 0.2, -Math.sin(a) * r * 0.2], capDepth: 2 });
    }
    for (let i = 0; i < rubble; i++) {
      const a = this.R() * TAU, d = r * this.rnd(1.35, 1.9), k = this.rnd(0.6, 1.4) * clamp(r * 0.25, 0.7, 2.2);
      this.boulder(x + Math.cos(a) * d, this.water + k * 0.1, z + Math.sin(a) * d, k * 1.2, k, k, { turf: 0, lod: 1, round: 0.35, ground: this.water - 0.5 });
    }
    return top;
  }

  /** Natural arch spanning `span` along local X of heading `rot`. Returns points along its crest. */
  arch(x, z, rot, span, H, th, { depth = 1.1, turf = this.turf, skew = 0.15 } = {}) {
    const c = Math.cos(rot), s = Math.sin(rot), seed = this.R() * 40, y0 = this.water - 3;
    const P = (a, y, d = 0) => V(x + a * c + d * s, y, z - a * s + d * c);
    const half = span / 2;
    const path = new THREE.CatmullRomCurve3([
      P(-half * 1.1, y0), P(-half * 1.04, H * 0.4), P(-half * 0.9, H * 0.8), P(-half * 0.5, H * 1.02), P(half * 0.1, H * 0.98),
      P(half * 0.6, H * (0.92 - skew * 0.3)), P(half * 0.92, H * (0.66 - skew * 0.3)), P(half * 1.02, H * 0.3), P(half * 1.08, y0),
    ], false, 'centripetal');
    const nr = seg(40, 24), n = seg(14, 10), side = V(s, 0, c);
    const rad = Array.from({ length: n }, () => this.rnd(0.85, 1.15));
    const rings = [], centers = [], crest = [];
    for (let j = 0; j <= nr; j++) {
      const t = j / nr, p = path.getPointAt(t), T = path.getTangentAt(t), out = side.clone().cross(T).normalize();
      // thick legs, a slimmer crown, and one heavier leg
      const legs = Math.abs(t - 0.52) * 2, k = th * (0.62 + 0.85 * legs ** 2.2) * (t < 0.5 ? 1 + skew * 2 * legs : 1) * (0.88 + 0.3 * noise(t * 7 + seed, 3));
      const notch = 1 - 0.14 * Math.exp(-(((p.y - this.water - 1.2) / 1.6) ** 2));
      centers.push(p);
      const ring = [];
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + 0.2, ca = Math.cos(a), sa = Math.sin(a);
        // squared-off section so the crown carries a broad top
        const qa = Math.sign(ca) * Math.abs(ca) ** 0.6, qb = Math.sign(sa) * Math.abs(sa) ** 0.6;
        const m = rad[i] * (0.85 + 0.35 * noise(i * 0.9 + seed, t * 16)) * notch;
        ring.push(p.clone().addScaledVector(out, qa * k * m).addScaledVector(side, qb * k * depth * m));
      }
      rings.push(ring);
      if (t > 0.27 && t < 0.73) crest.push(p.clone().addScaledVector(out, k * 0.85));
    }
    loft(this.G, rings, centers, { col: this.tone(), turf, ground: this.water, cap: false, top: H + th, seed, soft: 0.3, capDepth: 5 });
    return { crest, left: P(-half * 1.05, 0), right: P(half * 1.03, 0), P };
  }

  /** Weathered boulder centred at (x,y,z). `round` 0 is blocky, 1 is a smooth granite egg. */
  boulder(x, y, z, rx, ry, rz, { rot = this.R() * TAU, round = 0.6, turf = this.turf, lod = 0, ground, col, tilt = 0.12 } = {}) {
    const big = Math.max(rx, ry, rz), n = lod ? 7 : big > 2.5 ? seg(14, 10) : seg(10, 8), m = lod ? 5 : big > 2.5 ? seg(9, 6) : 6;
    const seed = this.R() * 60, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(this.rnd(-tilt, tilt), rot, this.rnd(-tilt, tilt), 'YXZ'));
    const e = lerp(0.55, 1, round), sq = (v) => Math.sign(v) * Math.abs(v) ** e;
    const rings = [], centers = [];
    for (let j = 0; j <= m; j++) {
      const el = lerp(-1.25, 1.35, j / m), ce = Math.cos(el), se = Math.sin(el), ring = [];
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU, dx = Math.cos(a) * ce, dz = Math.sin(a) * ce;
        const k = 1 + (noise(dx * 1.3 + seed, dz * 1.3 + se * 1.1) - 0.5) * 0.4 + (noise(dx * 3 + seed, dz * 3 - se * 2) - 0.5) * 0.14;
        ring.push(V(sq(dx) * rx * k, sq(se) * ry * k, sq(dz) * rz * k).applyQuaternion(q).add(V(x, y, z)));
      }
      rings.push(ring); centers.push(V(0, sq(se) * ry, 0).applyQuaternion(q).add(V(x, y, z)));
    }
    const top = V(0, ry * 1.0, 0).applyQuaternion(q).add(V(x, y, z));
    loft(this.G, rings, centers, { col: col || this.tone(), turf, ground: ground ?? this.ground(x, z), capY: top.y, top: y + ry, seed, soft: lerp(0.3, 0.85, round), vary: 0.05 });
    return y + ry * 0.92;
  }

  /** Kopje: a heap of rounded granite boulders, often with one balanced on top. */
  kopje(x, z, r, H, { n = 5, balance = true, turf = this.turf * 0.6, lod = 0 } = {}) {
    const y = this.ground(x, z);
    let top = this.boulder(x, y + H * 0.35, z, r, H * 0.7, r * 0.85, { round: 0.4, turf, lod, ground: y });
    const a0 = this.R() * TAU;
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * TAU + this.rnd(-0.3, 0.3), d = r * this.rnd(0.8, 1.15), k = r * this.rnd(0.35, 0.6), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, py = this.ground(px, pz);
      this.boulder(px, py + k * 0.35, pz, k * 1.1, k * this.rnd(0.7, 1.1), k, { round: 0.7, turf: turf * 0.7, lod, ground: py });
    }
    if (balance) {
      const k = r * 0.6, a = this.R() * TAU;
      top = this.boulder(x + Math.cos(a) * r * 0.25, top + k * 0.25, z + Math.sin(a) * r * 0.25, k * 1.1, k * 0.65, k * 0.9, { round: 0.5, turf: 0, lod, ground: top - k * 0.3, tilt: 0.25 });
    }
    return top;
  }
  build() { return this.G.build(); }
}

/** Stone shading with banded strata, a turf cap and a wet band at the waterline. */
export function stoneMaterial({ turf = [0x4f8a3a, 0x9cc24a], band = 0xb07858, strata = 1, water = -1e4, key = '' } = {}) {
  return toon({
    vertexColors: true, key: 'wilds-stone' + key, ramp: 0.02, soft: 0.18, rim: 0.12, shade: 0xd8d4f4, amb: 1.2,
    uniforms: { uT0: { value: new THREE.Color(turf[0]) }, uT1: { value: new THREE.Color(turf[1]) }, uBand: { value: new THREE.Color(band) }, uSt: { value: new THREE.Vector2(strata, water) } },
    vhead: 'attribute vec4 aW; varying vec4 vW; varying vec3 vN;', vert: 'vW=aW; vN=normal;',
    fhead: 'uniform vec3 uT0; uniform vec3 uT1; uniform vec3 uBand; uniform vec2 uSt; varying vec4 vW; varying vec3 vN;',
    frag: `
      vec3 N = normalize(vN); vec3 q = vHdW;
      vec3 bw = abs(N)+1e-3; bw *= bw; bw /= (bw.x+bw.y+bw.z);
      vec4 t1 = texture2D(uNoise, q.zy*.11)*bw.x + texture2D(uNoise, q.xz*.11)*bw.y + texture2D(uNoise, q.xy*.11)*bw.z;
      vec4 t2 = texture2D(uNoise, q.zy*.45)*bw.x + texture2D(uNoise, q.xz*.45)*bw.y + texture2D(uNoise, q.xy*.45)*bw.z;
      float side = 1.-smoothstep(.55,.85,abs(N.y));
      vec3 rc = diffuseColor.rgb*(.86+.28*t1.r)*(.95+.1*t2.a);
      float sy = q.y*.3 + t1.g*1.1 + q.x*.025 + q.z*.01;
      float lay = hdHash(vec2(floor(sy), 7.)), f = fract(sy);
      rc = mix(rc, rc*uBand*1.5, smoothstep(.5,.9,lay)*.5*uSt.x);
      rc *= 1. + (lay-.5)*.16*uSt.x;
      rc *= 1. - (1.-smoothstep(0.,.06,f))*.16*uSt.x*side*smoothstep(.35,.6,t1.r);
      rc *= 1. + smoothstep(.8,.97,f)*.08*uSt.x*side;
      // vertical weathering streaks
      float lat = q.x*.7+q.z*.7;
      float streak = texture2D(uNoise, vec2(lat*.22, q.y*.025)).g;
      rc *= mix(1., .84+.28*smoothstep(.3,.7,streak), side);
      float crk = 1.-smoothstep(.0,.025,abs(texture2D(uNoise, vec2(lat*.08, q.y*.05)).r-.5));
      rc *= 1.-crk*.12*side*uSt.x;
      rc *= mix(vec3(.92,.93,1.05), vec3(1.05,1.02,.97), smoothstep(-.3,.8,N.y));
      rc *= 1.+vW.x*.12;
      float drip = texture2D(uNoise, vec2(lat*.3, q.y*.06)).a;
      float mv = (N.y - .55)*2. + (vW.w-.6)*1.8 + (vW.z-.42)*1.4 + (t1.g-.5)*.6 + (drip-.5)*.8;
      mv -= (1.-smoothstep(2.,4.,q.y-uSt.y))*3.;
      float moss = smoothstep(.0,.06,mv)*step(.01,vW.z);
      rc *= 1.-.25*smoothstep(-.35,0.,mv)*(1.-moss)*step(.01,vW.z);
      vec3 c = mix(rc, mix(uT0, uT1, smoothstep(.3,.8,t1.r*.7+t2.r*.4)), moss);
      float wet = 1.-smoothstep(.5, 1.6, q.y-uSt.y+(t1.r-.5)*1.2);
      c = mix(c, c*vec3(.5,.52,.55), wet);
      diffuseColor.rgb = c*mix(.62,1.,vW.y);`,
  });
}
