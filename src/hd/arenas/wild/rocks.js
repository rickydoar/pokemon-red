import * as THREE from 'three';
import { lerp, smooth, clamp } from '../../../core.js';
import { toon } from '../../shared.js';
import { SolidGeo, V, lin } from '../../nature/geo.js';

// Chiseled, bevelled stone for outcrops, ledges and arches. aW: x bevel, y ao, z turf, w cap.
const TAU = Math.PI * 2;
const centroid = (f) => f.reduce((a, p) => a.add(p), V()).multiplyScalar(1 / f.length);
function fnorm(f) { const n = V(); for (let i = 0; i < f.length; i++) { const a = f[i], b = f[(i + 1) % f.length]; n.x += (a.y - b.y) * (a.z + b.z); n.y += (a.z - b.z) * (a.x + b.x); n.z += (a.x - b.x) * (a.y + b.y); } return n.normalize(); }
function cube(s) {
  const c = (x, y, z) => V(x * s, y * s, z * s);
  return [[c(1, -1, 1), c(1, -1, -1), c(1, 1, -1), c(1, 1, 1)], [c(-1, -1, -1), c(-1, -1, 1), c(-1, 1, 1), c(-1, 1, -1)], [c(-1, 1, 1), c(1, 1, 1), c(1, 1, -1), c(-1, 1, -1)],
    [c(-1, -1, -1), c(1, -1, -1), c(1, -1, 1), c(-1, -1, 1)], [c(-1, -1, 1), c(1, -1, 1), c(1, 1, 1), c(-1, 1, 1)], [c(1, -1, -1), c(-1, -1, -1), c(-1, 1, -1), c(1, 1, -1)]];
}
function clip(faces, n, d) {
  const out = [], cap = [];
  for (const f of faces) {
    const r = [];
    for (let i = 0; i < f.length; i++) {
      const a = f[i], b = f[(i + 1) % f.length], da = a.dot(n) - d, db = b.dot(n) - d;
      if (da <= 0) r.push(a);
      if ((da < 0 && db > 0) || (da > 0 && db < 0)) { const p = a.clone().lerp(b, da / (da - db)); r.push(p); cap.push(p); }
    }
    if (r.length >= 3) out.push(r);
  }
  const u = []; for (const p of cap) if (!u.some((q) => q.distanceToSquared(p) < 1e-8)) u.push(p);
  if (u.length >= 3) {
    const c = centroid(u), x = u[0].clone().sub(c).normalize(), y = n.clone().cross(x);
    const ang = (p) => { const q = p.clone().sub(c); return Math.atan2(q.dot(y), q.dot(x)); };
    u.sort((p, q) => ang(p) - ang(q)); out.push(u);
  }
  return out;
}

export class Rocks {
  constructor(R, { col = 0xb4a48c, turf = 0.45, ground = () => 0 } = {}) { this.G = new SolidGeo(); this.R = R; this.col = lin(col); this.turf = turf; this.ground = ground; }

  /** One block centred at (x,y,z) with half extents. */
  block(x, y, z, rx, ry, rz, { rot = 0, taper = 0.15, tilt = 0.15, sides = 6, cuts = 4, turf = this.turf, tone = 1, lod = 0, lean = null, base = null, bevel } = {}) {
    const R = this.R, G = this.G, m = Math.max(rx, ry, rz), sx = rx / m, sy = ry / m, sz = rz / m;
    let f = cube(2.5);
    const P = (nx, ny, nz, k = 1, boxy = 0.5) => {
      const n = V(nx, ny, nz).normalize(), e = Math.sqrt((n.x * sx) ** 2 + (n.y * sy) ** 2 + (n.z * sz) ** 2), b = Math.abs(n.x * sx) + Math.abs(n.y * sy) + Math.abs(n.z * sz);
      f = clip(f, n, lerp(e, b, boxy) * k);
    };
    P((R() - 0.5) * tilt * 2, 1, (R() - 0.5) * tilt * 2, 0.95, 0.3); P(0, -1, 0, 1, 0);
    const a0 = R() * TAU;
    for (let i = 0; i < sides; i++) { const a = a0 + (i / sides) * TAU + (R() - 0.5) * 0.5; P(Math.cos(a), taper + (R() - 0.5) * 0.3, Math.sin(a), 0.9 + R() * 0.15); }
    for (let i = 0; i < (lod ? 2 : cuts); i++) { const a = a0 + (i / cuts) * TAU + R(); P(Math.cos(a), 0.8 + R() * 0.8, Math.sin(a), 0.82 + R() * 0.12, 0.4); }
    if (!lod) for (let i = 0; i < 2; i++) { const a = R() * TAU; P(Math.cos(a), -0.7, Math.sin(a), 0.95, 0.4); }
    const q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), rot); if (lean) q.premultiply(lean);
    const M = new THREE.Matrix4().compose(V(x, y, z), q, V(m, m, m));
    const bev = (bevel ?? clamp(0.08 + 0.035 * Math.min(rx, rz), 0.06, 0.4)) / m;
    const g0 = base ?? this.ground(x, z), col = this.col.map((c) => c * tone * (0.94 + R() * 0.12));

    const verts = [], weld = (p) => { for (let i = 0; i < verts.length; i++) if (verts[i].distanceToSquared(p) < 4e-6) return i; verts.push(p); return verts.length - 1; };
    const F = [];
    for (const face of f) { const ids = face.map(weld).filter((v, i, a) => v !== a[(i + 1) % a.length]); if (ids.length < 3) continue; const pts = ids.map((i) => verts[i]); F.push({ ids, pts, n: fnorm(pts), c: centroid(pts) }); }
    const W = verts.map((v) => v.clone().applyMatrix4(M));
    let topY = -1e9; for (const w of W) topY = Math.max(topY, w.y);
    const up = verts.map(() => V()); for (const fc of F) for (const i of fc.ids) up[i].add(fc.n);
    const cap = W.map((w, i) => clamp(up[i].clone().applyQuaternion(q).normalize().y * 0.8 + 0.5 - ((topY - w.y) / Math.max(ry, 0.5)) * 0.7, 0, 1));
    const put = (p, n, e, tint, cp) => { const w = p.clone().applyMatrix4(M), wn = n.clone().applyQuaternion(q); const ao = lerp(0.45, 1, smooth(g0 - 0.3, g0 + 2.2, w.y)) * lerp(0.7, 1, smooth(-0.8, 0.1, wn.y)); return G.v(w, wn, 0, 0, [col[0] * tint, col[1] * tint, col[2] * tint], [e, ao, turf, clamp(cp * 0.5 + wn.y * 0.5, 0, 1)]); };
    const corner = new Map(), edge = new Map();
    F.forEach((fc, fi) => {
      const tint = 0.93 + ((fi * 0.618) % 1) * 0.14, k = fc.pts.length;
      let minD = 1e9; for (let i = 0; i < k; i++) { const a = fc.pts[i], e = fc.pts[(i + 1) % k].clone().sub(a).normalize(); minD = Math.min(minD, fc.c.clone().sub(a).cross(e).length()); }
      const s = lod ? 0 : Math.min(0.45, bev / Math.max(minD, 1e-3));
      fc.ins = fc.pts.map((p) => p.clone().lerp(fc.c, s));
      const cm = fc.ids.reduce((a, i) => a + cap[i], 0) / k;
      const ci = put(fc.c.clone().addScaledVector(fc.n, lod ? 0 : bev * 0.2), fc.n, 0, tint, cm);
      fc.vi = fc.ins.map((p, i) => put(p, fc.n.clone().addScaledVector(p.clone().sub(fc.c).normalize(), 0.06).normalize(), 0, tint, cap[fc.ids[i]]));
      if (!lod) fc.bi = fc.ins.map((p, i) => put(p, fc.n, 1, 1.02, cap[fc.ids[i]]));
      for (let i = 0; i < k; i++) {
        const j = (i + 1) % k; G.i.push(ci, fc.vi[i], fc.vi[j]);
        if (lod) continue;
        edge.set(fc.ids[i] * 4096 + fc.ids[j], [fc, j]);
        (corner.get(fc.ids[i]) || corner.set(fc.ids[i], []).get(fc.ids[i])).push([fc, i]);
      }
    });
    if (lod) return topY;
    for (const fc of F) for (let i = 0; i < fc.ids.length; i++) {
      const j = (i + 1) % fc.ids.length, a = fc.ids[i], b = fc.ids[j]; if (a > b) continue;
      const o = edge.get(b * 4096 + a); if (!o) continue; const [g, gj] = o;
      G.i.push(fc.bi[j], fc.bi[i], g.bi[gj], fc.bi[j], g.bi[gj], g.bi[o[0].ids.indexOf(a)]);
    }
    for (const list of corner.values()) {
      if (list.length < 3) continue;
      const n = list.reduce((a, [fc]) => a.add(fc.n), V()).normalize(), c = list.reduce((a, [fc, i]) => a.add(fc.ins[i]), V()).multiplyScalar(1 / list.length);
      const ax = list[0][0].ins[list[0][1]].clone().sub(c).normalize(), ay = n.clone().cross(ax);
      const ang = ([fc, i]) => { const d = fc.ins[i].clone().sub(c); return Math.atan2(d.dot(ay), d.dot(ax)); };
      list.sort((p, q2) => ang(p) - ang(q2));
      for (let i = 1; i < list.length - 1; i++) G.i.push(list[0][0].bi[list[0][1]], list[i][0].bi[list[i][1]], list[i + 1][0].bi[list[i + 1][1]]);
    }
    return topY;
  }

  /** Stack of beds from y0 up to y0+H. Returns the top height. */
  column(x, y0, z, rx, rz, H, { beds, taper = 0.2, lean = [0, 0], rot, top = 0.25, slope = 0.12, tilt = 0.12, ...o } = {}) {
    const R = this.R, nb = beds ?? clamp(Math.round(H / Math.max(2.2, Math.min(rx, rz) * 1.1)), 1, 6), r0 = rot ?? R() * TAU;
    const hs = Array.from({ length: nb }, (_, i) => (i ? 0.75 + R() * 0.6 : 1.3)), sum = hs.reduce((a, b) => a + b);
    let y = y0 - 1, t = y0 + H;
    for (let i = 0; i < nb; i++) {
      const u = nb > 1 ? i / (nb - 1) : 0, h = (hs[i] / sum) * (H + 1), k = (1 - taper * u) * (0.95 + R() * 0.1), last = i === nb - 1;
      t = this.block(x + lean[0] * u + (R() - 0.5) * rx * 0.14, y + h / 2, z + lean[1] * u + (R() - 0.5) * rz * 0.14, rx * k, h / 2 + (last ? 0.15 : 0.4), rz * k, { rot: r0 + (R() - 0.5) * 0.5, taper: last ? top : slope, tilt: last ? tilt : 0.12, cuts: last ? 5 : 3, base: y0, ...o });
      y += h;
    }
    return Math.min(t, y0 + H) - 0.2;
  }

  /** A main column with lower shoulders around it. */
  outcrop(x, y0, z, r, H, { n = r > 2.5 ? 4 : 2, flat = 0.85, rot = this.R() * 3, ...o } = {}) {
    const R = this.R, top = this.column(x, y0, z, r * 0.8, r * 0.8 * flat, H, { rot, ...o }), a0 = R() * TAU;
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * TAU + R() * 0.7, k = 0.4 + R() * 0.2, d = r * (0.7 + R() * 0.15);
      this.column(x + Math.cos(a) * d, y0, z + Math.sin(a) * d, r * k, r * k * 0.9, H * (0.3 + R() * 0.45), { ...o, beds: undefined, top: 0.3, tilt: 0.3 });
    }
    return top;
  }

  rubble(x, z, n, spread, s) {
    const R = this.R;
    for (let i = 0; i < n; i++) { const a = R() * TAU, d = spread * (0.6 + R() * 0.5), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, k = s * (0.5 + R() * 0.8); this.block(px, this.ground(px, pz) + k * 0.3, pz, k * 1.15, k * 0.85, k, { rot: R() * 6, taper: 0.2, tilt: 0.4, cuts: 4, turf: this.turf * 0.8 }); }
  }
  build() { return this.G.build(); }
}

export function rockMaterial({ turf = [0x7c8a38, 0xb4a448] } = {}) {
  return toon({
    vertexColors: true, key: 'wild-rock', ramp: 0.05, soft: 0.15, rim: 0.1, shade: 0xd8d8f4, amb: 1.2,
    uniforms: { uT0: { value: new THREE.Color(turf[0]) }, uT1: { value: new THREE.Color(turf[1]) } },
    vhead: 'attribute vec4 aW; varying vec4 vW; varying vec3 vN;', vert: 'vW=aW; vN=normal;',
    fhead: 'uniform vec3 uT0; uniform vec3 uT1; varying vec4 vW; varying vec3 vN;',
    frag: `
      vec3 N = normalize(vN); vec3 q = vHdW;
      vec3 bw = abs(N)+1e-3; bw *= bw; bw /= (bw.x+bw.y+bw.z);
      vec4 t1 = texture2D(uNoise, q.zy*.22)*bw.x + texture2D(uNoise, q.xz*.22)*bw.y + texture2D(uNoise, q.xy*.22)*bw.z;
      vec4 t2 = texture2D(uNoise, q.xz*.7+q.y*.31);
      vec3 rc = diffuseColor.rgb*(.88+.24*t1.r);
      rc *= mix(vec3(.92,.93,1.04), vec3(1.05,1.02,.97), smoothstep(-.3,.8,N.y));
      rc *= 1.+vW.x*.16;
      float strata = smoothstep(.4,.6,texture2D(uNoise, vec2(q.x*.04+q.z*.04, q.y*.5+t1.r*.12)).g); rc *= .94+.1*strata;
      float mv = (vW.w - .62)*2. + (vW.z-.42)*1.6 + (t1.g-.5)*1.1 + (t2.a-.5)*.35;
      float moss = smoothstep(.0,.08,mv)*step(.01,vW.z);
      diffuseColor.rgb = mix(rc, mix(uT0, uT1, smoothstep(.3,.8,t1.r*.7+t2.r*.4)), moss)*mix(.6,1.,vW.y);`,
  });
}
