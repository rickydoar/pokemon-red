import * as THREE from 'three';
import { rng, clamp, lerp, smooth } from '../../../core.js';
import { toon } from '../../shared.js';
import { Leaves, SolidGeo, tube, canopy, surface, V, TAU, dirA, lin, mixc, T, MAPLE, GINKGO, instances } from './kit.js';
import { fin } from './trees.js';

export const AUTUMN_PALS = [
  [0x561c40, 0x92243a, 0xcc342c, 0xf8643e, 0xe8642c], // 1 maple red
  [0x6e2a3a, 0xb04428, 0xe8782a, 0xffb444, 0xf0a82c], // 2 orange
  [0x8a5a2c, 0xc48a20, 0xeeb424, 0xffdc58, 0xe8901e], // 3 gold
  [0x60203e, 0xa02c34, 0xdc4a2a, 0xff8044, 0xc02a3c], // 4 vermilion
  [0x7a3a30, 0xb86024, 0xe8962a, 0xffc850, 0xd85a28], // 5 amber
];

/** The hero: an old windswept maple with a twisting trunk and wide, layered pads reaching along `dir`. */
export function elderMaple(W, L, R, x, y, z, dir, s = 1, ground = () => y) {
  const o = V(x, y, z), side = V(-dir.z, 0, dir.x), col = lin(0x74585a);
  const P = (f, sd, h) => o.clone().addScaledVector(dir, f * s).addScaledVector(side, sd * s).add(V(0, h * s, 0));
  const sway = (p) => 0.2 * Math.pow(clamp((p.y - y) / (12 * s), 0, 1.2), 2) + 0.015 * Math.hypot(p.x - x, p.z - z);
  const attr = (t, p, n, m = 1) => [sway(p), lerp(1, 0.6, smooth(4, 9, (p.y - y) / s)) * clamp(0.95 + (m - 1), 0.8, 1.05), 0.35 * smooth(3, 0, (p.y - y) / s), 0];
  const opt = (seg, sides) => ({ seg, sides, col, attr, seed: R(), uvScale: 0.7, shape: (t, a) => 1 + 0.12 * Math.sin(a * 4 + t * 5) });
  const fork = P(1.2, 0, 4.2);
  tube(W, [P(0, 0, -2), P(0, 0, 0.5), P(0.2, 0.5, 2), P(0.9, -0.2, 3.3), fork, P(1.5, 0, 5.2)], (t) => s * (0.95 + 0.8 * smooth(0.45, 0.15, t)) * lerp(1, 0.6, smooth(0.6, 1, t)), { ...opt(18, 18), twist: 2 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + R() * 0.5;
    fin(W, o, a, 0.9 * s, (2 + R() * 1.5) * s, 1.8 * s, 0.35 * s, col, attr, { wig: (R() - 0.5) * 0.6, ground, seg: 8, sides: 8 });
    const d = dirA(a), g = (k, h) => { const p = o.clone().addScaledVector(d, k * s); p.y = ground(p.x, p.z) + h; return p; };
    tube(W, [g(2.4, 0.3), g(3.6, 0.05), g(5, -0.6)], (t) => s * lerp(0.35, 0.1, t), opt(6, 6));
  }
  const lobes = [];
  const pad = (c, r, i) => {
    lobes.push({ c: c.clone().add(V(0, 0.5 * s, 0)), r: V(r * s, r * s * 0.42, r * s), pal: i % 3 === 2 ? 4 : 1 });
    const d = dirA(R() * TAU).multiplyScalar(r * s * 0.75);
    lobes.push({ c: c.clone().add(d).add(V(0, 0.1, 0)), r: V(r * s * 0.65, r * s * 0.32, r * s * 0.65), pal: i % 2 ? 4 : 1 });
  };
  // [forward, sideways, height, pad radius]
  const ends = [[9, 0.5, 6.2, 3.0], [6.5, 4.5, 7.4, 2.8], [6, -4.5, 7.0, 2.8], [2.5, 6.5, 6.4, 2.6], [1.5, -6.5, 6.8, 2.6], [-3.5, 2.5, 7.2, 2.6], [-3, -3.5, 8, 2.5], [4.5, 0.5, 10, 3.0], [1.5, 3, 10.6, 2.7], [0.5, -2.5, 11, 2.7], [2.5, 0, 12.4, 2.8]];
  ends.forEach(([f, sd, h, r], i) => {
    const st = fork.clone().add(V(0, (i > 6 ? 0.6 : -0.4) * s, 0)), end = P(f, sd, h);
    const m1 = st.clone().lerp(end, 0.35).add(V(0, 0.9 * s, 0)).addScaledVector(side, (R() - 0.5) * s), m2 = st.clone().lerp(end, 0.7).add(V(0, -0.6 * s, 0));
    tube(W, [st, m1, m2, end], (t) => s * lerp(i > 6 ? 0.5 : 0.58, 0.12, t), opt(12, 9));
    pad(end, r, i);
    if (i < 7) pad(m2.clone().add(V(0, 0.8 * s, 0)), r * 0.7, i + 1);
  });
  canopy(L, lobes, R, { size: 1.9 * s, density: 1.25, sway, global: 0.35, minY: -0.6, kind: MAPLE, aoMin: 0.4 });
}

/** Broadleaf tree used where the shared autumn kinds are missing. */
function broadleaf(W, L, R, { H = 8, r = 0.42, spread = 2.6, pal = 2, pal2 = pal, lean = V(), lod = 0, flat = 0.75, fork = 0.32, kind = MAPLE, size = 1.4 }) {
  const col = lin(0x86695a), fy = H * fork;
  const sway = (p) => 0.16 * Math.pow(clamp(p.y / H, 0, 1.2), 2) + 0.02 * Math.hypot(p.x, p.z);
  const attr = (t, p) => [sway(p), lerp(1, 0.55, smooth(fy, H * 0.7, p.y)), 0.3 * smooth(1.8, 0, p.y), 0];
  const seg = [7, 4, 2][lod], sides = [9, 6, 4][lod], f0 = lean.clone().setY(fy), wig = dirA(R() * TAU).multiplyScalar(0.3);
  tube(W, [V(0, -1, 0), V(0, 0.3, 0), f0.clone().multiplyScalar(0.5).add(wig), f0, f0.clone().add(V(0, 1, 0))], (t) => r * (1 + 0.7 * smooth(0.4, 0.15, t)) * lerp(1, 0.5, smooth(0.6, 1, t)), { seg: seg + 2, sides, col, attr });
  const lobes = [], a0 = R() * TAU, lr = spread * 0.68;
  const lobe = (c, k, i) => lobes.push({ c, r: V(lr * k, lr * k * flat, lr * k), pal: i % 3 === 1 ? pal2 : pal });
  for (let i = 0; i < 5; i++) {
    const a = a0 + (i / 5) * TAU + (R() - 0.5) * 0.6, end = f0.clone().addScaledVector(dirA(a), spread * (0.8 + R() * 0.4)).add(V(0, (H - fy) * (0.3 + R() * 0.3), 0));
    const mid = f0.clone().lerp(end, 0.5).add(V(0, -0.3, 0));
    if (lod < 2) tube(W, [f0.clone().add(V(0, -0.4, 0)), mid, end], (t) => r * lerp(0.52, 0.15, t), { seg, sides: Math.max(4, sides - 3), col, attr });
    lobe(end.clone().add(V(0, 0.3, 0)), 1, i);
    if (lod < 2) lobe(end.clone().addScaledVector(dirA(a + 0.8), lr * 0.75).add(V(0, (R() - 0.4) * 1.2, 0)), 0.72, i + 1);
  }
  const top = f0.clone().add(V(0, (H - fy) * 0.75, 0));
  tube(W, [f0, f0.clone().lerp(top, 0.5).add(wig), top], (t) => r * lerp(0.5, 0.15, t), { seg: 3, sides: Math.max(4, sides - 3), col, attr });
  lobe(top, 1.15, 0);
  canopy(L, lobes, R, { size: size * (lod === 1 ? 1.45 : 1), density: 1.15, sway, far: lod === 2, kind });
}
function shrub(L, R, pal, lod) {
  const lobes = [{ c: V(0, 0.6, 0), r: V(0.8, 0.62, 0.8) }];
  for (let i = 0; i < 3; i++) { const d = dirA(i * 2.1 + R()).multiplyScalar(0.55); lobes.push({ c: V(d.x, 0.4, d.z), r: V(0.5, 0.42, 0.5) }); }
  L.pal = pal; canopy(L, lobes, R, { size: lod ? 0.95 : 0.65, density: 1, sway: () => 0.05, global: 0.55, minY: -0.5, sprigs: !lod, kind: MAPLE });
}

/** Local stand-ins for autumn kinds until the shared set has them. */
export function autumnStandIns(leaf, bark) {
  const SPEC = {
    autumn: [{ pal: 2, pal2: 5 }, { pal: 5, pal2: 2, spread: 3 }],
    maple: [{ pal: 1, pal2: 4, H: 6.5, spread: 3, flat: 0.45, fork: 0.25, size: 1.1 }, { pal: 4, pal2: 1, H: 6.5, spread: 3, flat: 0.45, fork: 0.25, size: 1.1 }],
    ginkgo: [{ pal: 3, H: 9, spread: 1.9, flat: 0.9, kind: GINKGO }, { pal: 3, pal2: 5, H: 9, spread: 2.1, flat: 0.9, kind: GINKGO }],
  };
  const groups = new Map();
  const stand = (kind, x, y, z, s, r, R) => {
    if (!SPEC[kind] && kind !== 'autumnbush') return false;
    const d = Math.hypot(x, z), v = (R() * 2) | 0, lod = kind === 'autumnbush' ? (d < 40 ? 0 : 1) : d < 50 ? 0 : d < 85 ? 1 : 2;
    const key = `${kind}:${lod}:${v}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ x, y: y - 0.1, z, s, r, sy: 0.94 + R() * 0.12 });
    return true;
  };
  const build = () => {
    const out = [];
    for (const [key, list] of groups) {
      const [kind, l, v] = key.split(':'), lod = +l, R = rng(300 + +v * 7 + kind.length), W = new SolidGeo(), L = new Leaves();
      if (kind === 'autumnbush') shrub(L, R, +v ? 2 : 1, lod);
      else broadleaf(W, L, R, { ...SPEC[kind][v], lod, lean: dirA(+v * 3).multiplyScalar(0.4 + +v * 0.4) });
      if (W.count) out.push(instances(W.build(), bark, list, { cast: lod < 2, name: kind }));
      out.push(instances(L.build(), leaf, list, { cast: lod < 2, name: kind }));
    }
    return out;
  };
  return { stand, build };
}

/** Clump of pampas grass with feathery plumes. */
export function pampas(L, R, x, y, z, s = 1) {
  L.pal = 0; const o = V(x, y - 0.1, z), g0 = lin(0x6e5a2c), g1 = lin(0xc8a454), ph = R();
  for (let i = 0; i < 14; i++) {
    const a = R() * TAU, d = dirA(a), sd = dirA(a + 1.57), h = (0.7 + R() * 0.5) * s, lean = 0.5 + R() * 0.5, n = d.clone().setY(1.5).normalize();
    let prev = -1;
    for (let k = 0; k <= 3; k++) {
      const t = k / 3, p = o.clone().addScaledVector(d, 0.1 + lean * h * t * t).add(V(0, h * t * (1.2 - 0.5 * t), 0)), w = 0.045 * s * (1 - t * 0.9);
      L.col = mixc(g0, g1, t);
      const i0 = L.sv(p.clone().addScaledVector(sd, -w), n, 0.15 * t * t, ph, 0.6 + 0.4 * t, 0.1); L.sv(p.clone().addScaledVector(sd, w), n, 0.15 * t * t, ph, 0.6 + 0.4 * t, 0.1);
      if (prev >= 0) L.quad(prev, prev + 1, i0 + 1, i0); prev = i0;
    }
  }
  for (let i = 0; i < 7; i++) {
    const a = R() * TAU, d = dirA(a), sd = dirA(a + 1.57), h = (1.1 + R() * 0.5) * s, n = d.clone().setY(1.5).normalize();
    const at = (t) => o.clone().addScaledVector(d, 0.1 + 0.45 * h * t * t).add(V(0, h * t, 0));
    L.col = g1; const w = sd.clone().multiplyScalar(0.014);
    L.quad(L.sv(at(0).sub(w), n, 0, ph, 0.7, 0.1), L.sv(at(0).add(w), n, 0, ph, 0.7, 0.1), L.sv(at(1).add(w), n, 0.22, ph, 1, 0.1), L.sv(at(1).sub(w), n, 0.22, ph, 1, 0.1));
    L.col = lin(0xe8d0a4);
    const top = at(0.95), len = 0.75 * s;
    for (const ax of [d, sd]) L.strip([0, 0.5, 1].map((t) => ({ c: top.clone().addScaledVector(d, t * t * 0.3 * s - 0.02).add(V(0, t * len, 0)), s: ax.clone().multiplyScalar(0.26 * s), n, t, sw: 0.22 + t * 0.1, ao: 0.8 + 0.2 * t, bias: -0.1 + 0.3 * t })), T.plume, ph);
  }
}

// ---------- built props ----------
export function propMaterial() {
  return toon({
    vertexColors: true, key: 'wild-prop', ramp: 0.03, soft: 0.18, rim: 0.12, shade: 0xdcd4f0, amb: 1.15, side: THREE.DoubleSide,
    vhead: 'attribute vec4 aW; varying vec4 vW;', vert: 'vW=aW;', fhead: 'varying vec4 vW;',
    frag: 'float pn = texture2D(uNoise, vHdW.xz*.7+vHdW.y*.5).r; diffuseColor.rgb *= (.9+.2*pn)*mix(.6,1.,vW.y);',
    outc: 'outgoingLight += diffuseColor.rgb*vW.w*(.92+.08*sin(uTime*7.+vHdW.x));',
  });
}

// Local frame for props: x right, z forward.
function frame(G, x, y, z, rot, s = 1) {
  const c = Math.cos(rot), n = Math.sin(rot);
  const P = (a, b, d) => V(x + (a * c + d * n) * s, y + b * s, z + (-a * n + d * c) * s);
  const N = (a, b, d) => V(a * c + d * n, b, -a * n + d * c).normalize();
  const quad = (p, nn, col, w) => { const i = G.count; for (const q of p) G.v(P(...q), N(...nn), 0, 0, col, w); G.i.push(i, i + 1, i + 2, i, i + 2, i + 3); };
  const box = (cx, cy, cz, w, h, d, hex, { top = 1, glow = 0, ao = 1 } = {}) => {
    const col = lin(hex), A = [0, ao, 0, glow], X = w / 2, Y = h / 2, Z = d / 2, tx = X * top, tz = Z * top;
    const b = [[-X, -Z], [X, -Z], [X, Z], [-X, Z]].map((q) => [cx + q[0], cy - Y, cz + q[1]]), t = [[-tx, -tz], [tx, -tz], [tx, tz], [-tx, tz]].map((q) => [cx + q[0], cy + Y, cz + q[1]]);
    const sl = ((1 - top) * X) / h;
    quad([t[0], t[3], t[2], t[1]], [0, 1, 0], col, A); quad([b[0], b[1], b[2], b[3]], [0, -1, 0], col, A);
    [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach(([nx, nz], i) => { const j = (i + 1) % 4; quad([b[i], b[j], t[j], t[i]], [nx, sl, nz], col, A); });
  };
  const cyl = (cx, cy, cz, r0, r1, h, hex, sides = 10) => {
    const col = lin(hex);
    surface(G, sides, 1, (u, v) => { const a = u * TAU, r = lerp(r0, r1, v); return P(cx + Math.cos(a) * r, cy + v * h, cz + Math.sin(a) * r); }, () => [col, [0, 1, 0, 0]], { wrap: true, inside: P(cx, cy + h / 2, cz) });
  };
  return { P, box, cyl };
}

export function stoneLantern(G, x, y, z, rot, s = 1) {
  const F = frame(G, x, y, z, rot, s), st = 0xaaa294, st2 = 0x8e8890;
  F.box(0, 0.0, 0, 1.0, 0.6, 1.0, st2, { top: 0.8, ao: 0.7 });
  F.cyl(0, 0.3, 0, 0.2, 0.17, 0.9, st, 8);
  F.box(0, 1.28, 0, 0.5, 0.2, 0.5, st2, { top: 1.6 });
  F.box(0, 1.62, 0, 0.46, 0.46, 0.46, 0xffb050, { glow: 2.4 });
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) F.box(a * 0.25, 1.62, b * 0.25, 0.1, 0.5, 0.1, st);
  F.box(0, 1.9, 0, 1.15, 0.1, 1.15, st2);
  F.box(0, 2.12, 0, 1.1, 0.36, 1.1, st, { top: 0.25 });
  F.cyl(0, 2.28, 0, 0.13, 0.03, 0.25, st2, 8);
  return F.P(0, 1.62, 0);
}

/** Rustic post-and-rail fence along a polyline of [x,z]. */
export function fence(G, pts, ground, col = lin(0x9a6c48)) {
  const w = [0, 1, 0, 0];
  const tops = pts.map(([x, z]) => V(x, ground(x, z), z));
  for (const p of tops) tube(G, [p.clone().add(V(0, -0.5, 0)), p.clone().add(V(0, 0.5, 0)), p.clone().add(V(0, 1.15, 0))], () => 0.09, { seg: 1, sides: 6, col, attr: () => w });
  for (let i = 0; i < tops.length - 1; i++) for (const h of [0.5, 0.95]) {
    const a = tops[i].clone().add(V(0, h, 0)), b = tops[i + 1].clone().add(V(0, h, 0));
    tube(G, [a, a.clone().lerp(b, 0.5).add(V(0, -0.04, 0)), b], () => 0.055, { seg: 2, sides: 5, col, attr: () => w });
  }
}
