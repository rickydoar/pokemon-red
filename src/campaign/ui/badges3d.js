import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toon } from '../../hd/shared.js';
import { RAINBOW } from './art.js';

// 3D badges for the award moment. About 2 units across, facing +Z, matching the originals in ceremony.js.

const TAU = Math.PI * 2;
const V2 = (x, y) => new THREE.Vector2(x, y);
const ngon = (n, r, off = Math.PI / 2) => Array.from({ length: n }, (_, i) => V2(Math.cos(off + (i / n) * TAU) * r, Math.sin(off + (i / n) * TAU) * r));
const starPts = (n, R, r, off = Math.PI / 2) => Array.from({ length: n * 2 }, (_, i) => { const a = off + (i / n) * Math.PI, q = i % 2 ? r : R; return V2(Math.cos(a) * q, Math.sin(a) * q); });

function ccw(pts) {
  let a = 0; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; a += p.x * q.y - q.x * p.y; });
  return a < 0 ? [...pts].reverse() : pts;
}
const curve = (fn, n = 72) => { const s = new THREE.Shape(); fn(s); const p = s.getSpacedPoints(n); p.pop(); return ccw(p); };
const scaled = (pts, k, c = [0, 0]) => pts.map((p) => V2(c[0] + (p.x - c[0]) * k, c[1] + (p.y - c[1]) * k));

/** Faceted gem over an outline that is visible from `c`. rings: [scale, z, twist]. */
function gem(pts, rings, base, { c = [0, 0] } = {}) {
  pts = ccw(pts);
  const pos = [], col = [], n = pts.length, smooth = n > 20, col0 = new THREE.Color(base);
  const P = (r, i) => { const [s, z, tw = 0] = rings[r], q = pts[i % n], x = (q.x - c[0]) * s, y = (q.y - c[1]) * s; return [c[0] + x * Math.cos(tw) - y * Math.sin(tw), c[1] + x * Math.sin(tw) + y * Math.cos(tw), z]; };
  const tri = (a, b, d, k) => { pos.push(...a, ...b, ...d); const cc = col0.clone().multiplyScalar(k); for (let j = 0; j < 3; j++) col.push(cc.r, cc.g, cc.b); };
  for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < n; i++) {
    const a = P(r, i), b = P(r, i + 1), d = P(r + 1, i + 1), e = P(r + 1, i), k = smooth ? 0.88 + 0.22 * Math.sin(i * 0.5 + r * 1.7) : (i + r) % 2 ? 0.78 : 1.15;
    tri(a, b, d, k); tri(a, d, e, smooth ? k : k * 0.92);
  }
  const last = rings.length - 1, top = [c[0], c[1], rings[last][1]];
  for (let i = 0; i < n; i++) tri(P(last, i), P(last, i + 1), top, 1.2);
  return geo(pos, col);
}
function geo(pos, col) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals(); return g;
}
function paint(g, color, k = 1) {
  const n = g.index ? g.toNonIndexed() : g.clone();
  for (const a of Object.keys(n.attributes)) if (a !== 'position' && a !== 'normal') n.deleteAttribute(a);
  const c = new THREE.Color(color).multiplyScalar(k), arr = new Float32Array(n.attributes.position.count * 3);
  for (let i = 0; i < arr.length; i += 3) arr.set([c.r, c.g, c.b], i);
  n.setAttribute('color', new THREE.BufferAttribute(arr, 3)); return n;
}
const rim = (pts, c = [0, 0], k = 1.12) => new THREE.ExtrudeGeometry(new THREE.Shape(scaled(pts, k, c)), { depth: 0.16, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 3, curveSegments: 4 }).translate(0, 0, -0.16);
const bar = (a, b, w, z, color) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); return paint(new THREE.CylinderGeometry(w, w, L, 6).rotateZ(Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.PI / 2).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z), color); };

const heart = () => curve((s) => {
  s.moveTo(0, -1.05);
  s.bezierCurveTo(0.5, -0.65, 1.1, -0.2, 1.1, 0.38); s.bezierCurveTo(1.1, 0.78, 0.8, 1.02, 0.47, 1.02); s.bezierCurveTo(0.25, 1.02, 0.1, 0.9, 0, 0.72);
  s.bezierCurveTo(-0.1, 0.9, -0.25, 1.02, -0.47, 1.02); s.bezierCurveTo(-0.8, 1.02, -1.1, 0.78, -1.1, 0.38); s.bezierCurveTo(-1.1, -0.2, -0.5, -0.65, 0, -1.05);
}, 80);
// Outlines below follow the 96px drawings, mapped to badge units.
const M = (x, y) => [(x - 48) / 40, (48 - y) / 40];
const fromSvg = (start, segs, n = 96) => curve((s) => { s.moveTo(...M(...start)); for (const q of segs) s.bezierCurveTo(...M(q[0], q[1]), ...M(q[2], q[3]), ...M(q[4], q[5])); }, n);
const flame = () => fromSvg([50, 4], [[54, 18, 64, 24, 68, 36], [72, 32, 74, 27, 74, 21], [83, 31, 88, 43, 88, 56], [88, 77, 70, 91, 48, 91], [26, 91, 8, 77, 8, 57], [8, 45, 14, 36, 22, 28], [22, 35, 24, 40, 28, 43], [30, 26, 40, 15, 50, 4]]);
const innerFlame = () => fromSvg([49, 34], [[52, 44, 61, 49, 63, 58], [65, 56, 67, 53, 67, 50], [71, 55, 73, 60, 73, 65], [73, 77, 62, 84, 48, 84], [34, 84, 23, 77, 23, 66], [23, 58, 27, 53, 32, 48], [32, 52, 34, 55, 36, 57], [37, 47, 43, 41, 49, 34]], 64);
const leaf = () => fromSvg([84, 8], [[90, 50, 70, 82, 34, 80], [28, 80, 23, 78, 19, 75], [14, 69, 12, 62, 12, 54], [12, 26, 42, 14, 84, 8]], 72);

const BUILD = {
  thunder() {
    const S = starPts(8, 1.08, 0.68);
    return { glow: 0xc06010, rim: rim(S, [0, 0], 1.08), body: [
      gem(S, [[1, 0.02], [0.6, 0.2]], 0xf59a20),
      gem(ngon(8, 0.56, Math.PI / 8), [[1, 0.12], [0.95, 0.26], [0.7, 0.32]], 0xe8701a),
      gem(ngon(8, 0.38, Math.PI / 8), [[1, 0.3], [0.7, 0.42, 0.39]], 0xffd040),
    ] };
  },
  rainbow() {
    const petal = curve((s) => { s.moveTo(0, 0.1); s.bezierCurveTo(-0.36, 0.3, -0.34, 0.82, 0, 1.08); s.bezierCurveTo(0.34, 0.82, 0.36, 0.3, 0, 0.1); }, 28);
    const body = RAINBOW.map((c, i) => gem(petal, [[1, 0.02], [0.75, 0.16], [0.4, 0.24]], c, { c: [0, 0.6] }).rotateZ((-i / 8) * TAU));
    body.push(gem(ngon(24, 0.36), [[1, 0.15], [0.95, 0.28], [0.6, 0.38]], 0xfff0c8));
    body.push(gem(ngon(12, 0.18), [[1, 0.36], [0.6, 0.45]], 0xf6c040));
    const back = Array.from({ length: 96 }, (_, i) => { const a = (i / 96) * TAU, r = 0.86 + 0.3 * Math.abs(Math.cos(a * 4)) ** 1.5; return V2(Math.cos(a) * r, Math.sin(a) * r); });
    return { glow: 0x806060, rim: rim(back, [0, 0], 1), body };
  },
  soul() {
    const h = heart(), c = [0, 0.15];
    return { glow: 0xc03080, rim: rim(h, c), body: [gem(h, [[1, 0.02], [0.86, 0.16], [0.68, 0.22]], 0xe85aa0, { c }), gem(scaled(h, 0.66, c), [[1, 0.2], [0.8, 0.32], [0.45, 0.4]], 0xff9ccc, { c })], hi: [-0.68, 0.62, 0.24, -0.7] };
  },
  marsh() {
    const C = ngon(48, 1.02);
    return { glow: 0x805010, rim: rim(C, [0, 0], 1.08), body: [
      gem(C, [[1, 0.02], [0.94, 0.22], [0.78, 0.26], [0.72, 0.12]], 0xf0b830),
      gem(ngon(48, 0.74), [[1, 0.1], [0.6, 0.16]], 0x8a5a14),
      gem(ngon(32, 0.42), [[1, 0.14], [0.92, 0.28], [0.6, 0.4], [0.25, 0.45]], 0xffdc60),
      paint(new THREE.TorusGeometry(0.56, 0.035, 8, 48).translate(0, 0, 0.15), 0xffe890),
    ], hi: [-0.16, 0.16, 0.44, -0.7, 0.7] };
  },
  volcano() {
    const f = flame(), c = M(48, 62), i = innerFlame(), ci = M(48, 68);
    return { glow: 0xd03010, rim: rim(f, c, 1.1), body: [
      gem(f, [[1, 0.02], [0.85, 0.16], [0.6, 0.24]], 0xe8402e, { c }),
      gem(i, [[1, 0.2], [0.75, 0.32], [0.4, 0.38]], 0xffa030, { c: ci }),
      gem(scaled(i, 0.45, M(48, 76)), [[1, 0.36], [0.6, 0.43]], 0xfff0a0, { c: M(48, 72) }),
    ] };
  },
  earth() {
    const l = leaf(), c = M(46, 48), z = 0.31;
    const veins = [[[27, 67], [70, 24], 0.035], [[38, 55], [36, 36], 0.025], [[38, 55], [58, 59], 0.025], [[52, 41], [53, 27], 0.025], [[52, 41], [68, 44], 0.025]];
    return { glow: 0x208040, rim: rim(l, c), body: [
      gem(l, [[1, 0.02], [0.9, 0.2], [0.8, 0.3]], 0x40a858, { c }),
      ...veins.map(([a, b, w]) => bar(M(...a), M(...b), w, z, 0xd8ffc0)),
      bar(M(22, 72), M(9, 87), 0.09, 0, 0x3a8a48),
    ] };
  },
};

/** Returns a Group with userData.dispose, or null for a badge drawn elsewhere. */
export function makeCampaignBadge(id) {
  if (!BUILD[id]) return null;
  const d = BUILD[id](), g = new THREE.Group();
  const stone = toon({ vertexColors: true, rim: 0.8, spec: 1.2, gloss: 50, soft: 0.06, character: true, emissive: d.glow, emissiveIntensity: 0.45, side: THREE.DoubleSide });
  const gold = toon({ color: 0xf0c050, rim: 0.8, spec: 1.2, gloss: 40, character: true, emissive: 0x805010, emissiveIntensity: 0.6 });
  const parts = [new THREE.Mesh(mergeGeometries(d.body.map((b) => { b.clearGroups(); return b; })), stone), new THREE.Mesh(d.rim, gold)];
  if (d.hi) {
    const [x, y, z, r, k = 1] = d.hi, hi = new THREE.Mesh(new THREE.SphereGeometry(0.1 * k, 16, 10).scale(0.7, 1.8, 0.3), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 1.7, 1.7) }));
    hi.position.set(x, y, z); hi.rotation.z = r; parts.push(hi);
  }
  g.add(...parts);
  g.userData.dispose = () => { g.removeFromParent(); for (const p of parts) { p.geometry.dispose(); p.material.dispose(); } };
  return g;
}
