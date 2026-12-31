import * as THREE from 'three';
import { ITEMS } from '../../data.js';
import { NEW_ITEMS } from '../data/items.js';
import { Parts, lathe, tube, propMesh, seg, TAU } from '../../hd/play/kit.js';
import { makeHDBall } from '../../hd/play/ball.js';
import { TINTS } from './icons.js';

// Small 3D models of the later campaign's items. About 0.4 m tall, centered on the origin, facing +Z.

const H = Math.PI / 2;
const cyl = (a, b, h, n = 16) => new THREE.CylinderGeometry(a, b, h, seg(n, 8));
const ball = (r = 1, n = 16) => new THREE.SphereGeometry(r, seg(n, 8), seg(n * 0.75, 6));
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const torus = (r, t, arc = TAU) => new THREE.TorusGeometry(r, t, 8, seg(24, 12), arc);
const flat = (g) => { const n = g.index ? g.toNonIndexed() : g; n.computeVertexNormals(); return n; };

/** Extruded outline in XY, centered on z = 0. */
function slab(pts, depth, bevel = 0.008, curve = 8) {
  const s = pts instanceof THREE.Shape ? pts : new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: curve }).translate(0, 0, -depth / 2);
}
function rounded(w, h, r) {
  const s = new THREE.Shape(), x = w / 2, y = h / 2;
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y);
  s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x - r, -y);
  return s;
}
/** Adds the same mark on the front and the back. */
const both = (B, g, c, z, o = {}) => { const [x, y] = o.p || [0, 0]; B.add(g, c, { ...o, p: [x, y, z] }); B.add(g, c, { ...o, p: [-x, y, -z], r: [0, Math.PI, o.r?.[2] || 0] }); };

// Faceted evolution stone with a glowing emblem.
function stone(B, col, mark, mc) {
  // A cut gem with flat tables front and back to carry the emblem.
  const g = flat(lathe([[0, -0.07], [0.12, -0.07], [0.18, -0.015], [0.18, 0.015], [0.12, 0.07], [0, 0.07]], 7).rotateX(H));
  B.add(g, col, { s: [0.95, 1.15, 1], glow: 0.25, grad: [new THREE.Color(col).lerp(new THREE.Color(0xffffff), 0.35), -0.18, 0.2] });
  both(B, slab(mark, 0.012, 0.005), mc, 0.074, { glow: 0.7, s: 0.9 });
}
const FLAME = [[0.01, 0.1], [0.05, 0.03], [0.07, -0.03], [0.04, -0.08], [0, -0.09], [-0.04, -0.08], [-0.07, -0.03], [-0.05, 0.03], [-0.025, 0.01]];
const BOLT = [[0.03, 0.11], [-0.06, -0.01], [-0.005, -0.01], [-0.03, -0.11], [0.06, 0.02], [0.01, 0.02]];
const LEAF = [[0.08, 0.08], [0.07, 0], [0.02, -0.05], [-0.04, -0.06], [-0.08, -0.09], [-0.06, -0.04], [-0.05, 0.02], [0, 0.06]];
const moon = () => { const p = []; for (let i = 0; i <= 14; i++) { const a = 1.2 + (i / 14) * 4.2; p.push([Math.cos(a) * 0.09, Math.sin(a) * 0.09]); } for (let i = 14; i >= 0; i--) { const a = 1.5 + (i / 14) * 3.6; p.push([0.035 + Math.cos(a) * 0.07, 0.02 + Math.sin(a) * 0.07]); } return p; };

function shaft(B, col) {
  B.add(cyl(0.022, 0.022, 0.26, 10), col, { p: [0, -0.06, 0], glow: 0.15 });
  B.add(box(0.07, 0.035, 0.03), col, { p: [0.04, -0.165, 0], glow: 0.15 });
  B.add(box(0.05, 0.03, 0.03), col, { p: [0.03, -0.1, 0], glow: 0.15 });
  B.add(cyl(0.035, 0.035, 0.025, 10), col, { p: [0, 0.05, 0], glow: 0.15 });
}

function spray(B, col, band) {
  B.add(lathe([[0, -0.2], [0.09, -0.2], [0.11, -0.17], [0.11, 0.02], [0.08, 0.09], [0.05, 0.11], [0, 0.11]], seg(20, 12)), col, { glow: 0.15 });
  B.add(cyl(0.114, 0.114, 0.09, 20), 0xfff6e8, { p: [0, -0.07, 0] });
  if (band) for (const y of [-0.125, -0.015]) B.add(cyl(0.116, 0.116, 0.018, 20), band, { p: [0, y, 0], glow: 0.3 });
  for (const s of [1, -1]) { B.add(box(0.022, 0.066, 0.02), col, { p: [0, -0.07, s * 0.11] }); B.add(box(0.066, 0.022, 0.02), col, { p: [0, -0.07, s * 0.11] }); }
  B.add(cyl(0.055, 0.06, 0.06), 0xf4f0ea, { p: [0, 0.13, 0] });
  B.add(box(0.09, 0.08, 0.17), 0xf4f0ea, { p: [0, 0.2, 0.03] });
  B.add(cyl(0.025, 0.03, 0.06, 10), col, { p: [0, 0.2, 0.13], r: [H, 0, 0] });
  B.add(box(0.03, 0.08, 0.03), 0xd8d0c8, { p: [0, 0.13, 0.09], r: [0.3, 0, 0] });
}

const BUILD = {
  hyperpotion: (B, col) => spray(B, col),
  maxpotion: (B, col) => spray(B, col, 0xf0c048),
  maxrevive(B, col) {
    B.add(new THREE.OctahedronGeometry(0.15), col, { s: [0.75, 1.45, 0.6], glow: 0.5 });
    B.add(new THREE.OctahedronGeometry(0.15), 0xffe070, { s: [1.3, 0.5, 0.45], glow: 0.5 });
    B.add(torus(0.15, 0.008), 0xfff0b0, { r: [1.2, 0.3, 0], glow: 0.8 });
  },
  firestone: (B, col) => stone(B, col, FLAME, 0xffd84a),
  thunderstone: (B) => stone(B, 0x58a848, BOLT, 0xffe040),
  leafstone: (B) => stone(B, 0x3a8a58, LEAF, 0xc0f590),
  moonstone: (B) => stone(B, 0x4c5280, moon(), 0xfff2c0),
  disc(B, col) {
    B.add(cyl(0.18, 0.18, 0.03, 24), col, { r: [H, 0, 0], glow: 0.2 });
    B.add(cyl(0.06, 0.06, 0.04, 16), 0xf4f4f4, { r: [H, 0, 0] });
  },
  hm(B, col) {
    B.add(cyl(0.2, 0.2, 0.035, 28), 0xf0c048, { r: [H, 0, 0], glow: 0.3 });
    B.add(cyl(0.15, 0.15, 0.045, 28), col, { r: [H, 0, 0], glow: 0.3 });
    B.add(cyl(0.045, 0.045, 0.055, 12), 0xfffaf0, { r: [H, 0, 0], glow: 0.4 });
    B.add(torus(0.2, 0.014), 0xffe08a, { glow: 0.4 });
  },
  tea(B, col) {
    B.add(lathe([[0, -0.2], [0.09, -0.2], [0.11, -0.17], [0.11, 0.06], [0.07, 0.12], [0, 0.12]], seg(20, 12)), col, { glow: 0.1 });
    B.add(cyl(0.114, 0.114, 0.13, 20), 0xfbf0d0, { p: [0, -0.05, 0] });
    both(B, slab(LEAF, 0.01, 0.003), 0x5aa048, 0.113, { p: [0, -0.05], s: 0.5 });
    B.add(cyl(0.075, 0.075, 0.07), 0x7a4a28, { p: [0, 0.15, 0] });
    B.add(torus(0.075, 0.012), 0xc8403a, { p: [0, 0.115, 0], r: [H, 0, 0] });
  },
  liftkey(B, col) {
    shaft(B, 0xd8dce8);
    B.add(slab(rounded(0.17, 0.17, 0.04), 0.04, 0.012), col, { p: [0, 0.14, 0], glow: 0.2 });
    for (const s of [1, -1]) both(B, slab([[-0.04, 0], [0.04, 0], [0, s * 0.05]], 0.01, 0.002), 0xffffff, 0.034, { p: [0, 0.14 + s * 0.012], glow: 0.5 });
  },
  secretkey(B) {
    const g = 0xf0b92e;
    shaft(B, g);
    B.add(torus(0.07, 0.022), g, { p: [0, 0.14, 0], glow: 0.3 });
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + Math.PI / 4; B.add(ball(0.028, 10), g, { p: [Math.cos(a) * 0.095, 0.14 + Math.sin(a) * 0.095, 0], glow: 0.3 }); }
    B.add(new THREE.OctahedronGeometry(0.05), 0xff4a2a, { p: [0, 0.14, 0], s: [1, 1, 0.7], glow: 0.8 });
  },
  silphscope(B, col) {
    B.add(slab(rounded(0.36, 0.15, 0.06), 0.07, 0.015), 0x5e6686);
    for (const s of [-1, 1]) {
      B.add(cyl(0.075, 0.08, 0.06, 20), 0x343a56, { p: [s * 0.09, 0, 0.06], r: [H, 0, 0] });
      B.add(ball(0.062), col, { p: [s * 0.09, 0, 0.09], s: [1, 1, 0.4], glow: 0.8 });
      B.add(torus(0.068, 0.01), 0xc8d0e8, { p: [s * 0.09, 0, 0.092] });
    }
    B.add(ball(0.018, 8), 0xff5a5a, { p: [0, 0.065, 0.05], glow: 0.9 });
    B.add(new THREE.CylinderGeometry(0.18, 0.18, 0.06, 20, 1, true, H, Math.PI), 0x343a56, { p: [0, 0, -0.02], s: [1, 1, 0.8] });
    B.add(new THREE.CylinderGeometry(0.17, 0.17, 0.06, 20, 1, true, H, Math.PI).scale(-1, 1, 1), 0x343a56, { p: [0, 0, -0.02], s: [1, 1, 0.8] });
  },
  pokeflute(B) {
    const T = (y) => [Math.sin(0.8) * y, Math.cos(0.8) * y, 0], r = [0, 0, -0.8];
    B.add(cyl(0.032, 0.036, 0.5), 0xe8b868, { r, glow: 0.15 });
    for (const y of [-0.2, 0.2]) B.add(cyl(0.04, 0.04, 0.035), 0xc8403a, { p: T(y), r });
    for (const y of [-0.1, -0.03, 0.04, 0.11]) { const [x, yy] = T(y); for (const s of [1, -1]) B.add(ball(0.014, 8), 0x4a2c18, { p: [x, yy, s * 0.03], s: [1, 1, 0.5] }); }
    const [x, y] = T(-0.2);
    B.add(tube([[x, y, 0], [x - 0.02, y - 0.06, 0.02], [x, y - 0.12, 0.01]], () => 0.008, 8, 5), 0xc8403a);
    B.add(new THREE.ConeGeometry(0.025, 0.06, 8), 0xf0c048, { p: [x, y - 0.14, 0.01], glow: 0.3 });
  },
  cardkey(B, col) {
    B.add(slab(rounded(0.36, 0.24, 0.035), 0.02, 0.006), 0xeef4ff, { glow: 0.1 });
    B.add(box(0.372, 0.06, 0.036), col, { p: [0, 0.05, 0], glow: 0.3 });
    both(B, box(0.07, 0.055, 0.01), 0xf0c048, 0.018, { p: [-0.09, -0.05], glow: 0.4 });
    both(B, box(0.13, 0.016, 0.01), 0x7a88a8, 0.018, { p: [0.06, -0.035] });
    both(B, box(0.09, 0.016, 0.01), 0x7a88a8, 0.018, { p: [0.04, -0.07] });
  },
  goldteeth(B, col) {
    const arc = (y, k = 1) => Array.from({ length: 13 }, (_, i) => { const a = (i / 12 - 0.5) * 3.4; return [Math.sin(a) * 0.15 * k, y, Math.cos(a) * 0.15 * k - 0.06]; });
    for (const s of [1, -1]) {
      B.add(tube(arc(s * 0.075), () => 0.035, 32, 10), 0xe86a84, { glow: 0.1 });
      for (let i = 0; i < 12; i++) {
        const a = (i / 11 - 0.5) * 3.2, w = Math.abs(a) < 0.8 ? 0.04 : 0.036;
        B.add(box(w, 0.055, 0.04), col, { p: [Math.sin(a) * 0.15, s * 0.032, Math.cos(a) * 0.15 - 0.06], r: [0, a, 0], glow: 0.45 });
      }
    }
  },
  amber(B) {
    const g = new THREE.SphereGeometry(1, seg(28, 16), seg(20, 12)), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = 1 + 0.08 * Math.sin(x * 3 + y * 2) + 0.06 * Math.cos(y * 4 + z * 3) - 0.12 * y; P.setXYZ(i, x * 0.17 * k, y * 0.2, z * 0.1 * k); }
    g.computeVertexNormals();
    const core = new THREE.Color(0xffd860);
    B.add(g, 0xc8641a, { glow: 0.45, paint: (x, y, z, c) => c.lerp(core, Math.max(0, Math.min(1, Math.abs(z) / 0.1 - 0.3 + 0.2 * y * 5))) });
    // The trapped insect shows through on both faces.
    for (const s of [1, -1]) {
      const z = s * 0.098;
      B.add(ball(1, 10), 0x6a2c0c, { p: [0, -0.01, z], s: [0.018, 0.06, 0.012] });
      B.add(ball(0.018, 8), 0x6a2c0c, { p: [0, 0.06, z * 0.97], s: [1, 1, 0.6] });
      for (const w of [-1, 1]) {
        B.add(ball(1, 10), 0x8a4010, { p: [w * 0.055, 0.02, z * 0.95], r: [0, w * s * 0.3, w * 0.45], s: [0.05, 0.02, 0.01] });
        B.add(ball(1, 8), 0x8a4010, { p: [w * 0.035, -0.035, z * 0.97], r: [0, w * s * 0.2, -w * 0.6], s: [0.03, 0.013, 0.01] });
      }
    }
    B.add(ball(1, 8), 0xfff4c8, { p: [-0.08, 0.1, 0.075], r: [0, -0.4, -0.6], s: [0.012, 0.035, 0.01], glow: 0.8 });
  },
};
for (const [id, it] of Object.entries(NEW_ITEMS)) { if (it.hm) BUILD[id] = BUILD.hm; else if (it.tm) BUILD[id] ||= BUILD.disc; }

export const ITEM_MODELS = BUILD;
export const BALLS = ['ultraball', 'masterball'];
export const RARE_ITEMS = ['maxrevive', 'maxpotion', 'firestone', 'thunderstone', 'leafstone', 'moonstone'];

const geos = {};
/** A mesh of the item's own model, or null when it has none. */
export function itemMesh(id, o) {
  if (!BUILD[id]) return null;
  geos[id] ||= (() => { const B = new Parts(); BUILD[id](B, new THREE.Color(TINTS[id] || '#ffd060').getHex()); return B.build(); })();
  return propMesh(geos[id], o);
}

/** Overworld pickups that show what they hold: key items and the Master Ball. Returns { obj, col } or null. */
export function pickupModel(id) {
  const it = ITEMS[id];
  if (id === 'masterball') return { obj: makeHDBall(id, 0.24), col: 0xc080ff };
  if (!it?.key || !NEW_ITEMS[id] || !BUILD[id]) return null;
  const obj = new THREE.Group(), m = itemMesh(id, { shadow: false });
  m.scale.setScalar(1.35); obj.add(m);
  return { obj, col: new THREE.Color(TINTS[id] || '#ffc040').lerp(new THREE.Color(0xffe0a0), 0.25).getHex() };
}
