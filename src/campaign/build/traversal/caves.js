import * as THREE from 'three';
import { noise, lerp, smooth, damp } from '../../../core.js';
import { G } from '../../../state.js';
import { lantern } from '../../../hd/town/parts.js';
import { barrel, crate } from '../../../hd/town/props.js';
import { FX, CFX, TAU, HP, mul, mix, boulder, limb, crystals, seg, count, geo, skinMesh } from './kit.js';
import { plaque, fingerpost, tunnel, seal, archAt, flagstones } from './sitekit.js';

// Entrances to Diglett's Cave and Cerulean Cave.

const SOIL = 0xb08458, SOIL2 = 0x8e6444;

/** A little burrower that ducks out of sight when approached. */
function burrower() {
  return skinMesh(geo('burrower', (K) => {
    K.mat(0xa8744e, 'plain'); K.lathe(0, -0.4, 0, [[0.3, 0], [0.3, 0.75], [0.27, 0.92], [0.18, 1.04], [0, 1.08]], 16, { crease: 0 });
    K.mat(0x1c1a24, 'plain', FX.gloss); for (const s of [-1, 1]) K.ball(s * 0.1, 0.42, 0.285, 0.025, 0.07, 0.02, 8, 6, { ao: 0 });
    K.mat(0xf08a9a, 'plain', FX.gloss); K.ball(0, 0.27, 0.31, 0.11, 0.075, 0.07, 12, 8, { ao: 0.1 });
  }));
}
function mound(K, x, y, z, r) {
  K.mat(SOIL2, 'soil'); K.lathe(x, y - 0.1, z, [[r, 0, 0.8], [r * 0.75, r * 0.3], [r * 0.5, r * 0.38, 1.05], [r * 0.38, r * 0.2, 0.5], [0, r * 0.15, 0.3]], 12);
  for (let i = 0; i < 7; i++) { const a = i * 0.9 + K.R(), d = r * K.rnd(0.5, 0.8), s = r * K.rnd(0.12, 0.2); K.mat(K.vary(SOIL, 0.12), 'soil'); K.ball(x + Math.cos(a) * d, y + r * 0.25, z + Math.sin(a) * d, s, s * 0.8, s, 6, 4, { wob: 0.2 }); }
}

// ---------------- Diglett's Cave ----------------
export function diglettCave(S) {
  const K = S.K, hw = 1.7, spring = 1.5, z0 = -1.8;
  S.solidCam = true;
  // an earthen hill heaped over the burrow
  // The hill is a height field over an oval, cut away in front of the mouth.
  const RX = 6.6, RZ = 5.4, H = 5.2, cz = z0 - 3.0;
  const hgt = (x, z) => {
    const r = Math.hypot(x / RX, (z - cz) / RZ), n = (noise(x * 0.35 + 7, z * 0.35) - 0.5) * 1.1;
    let h = H * Math.pow(Math.max(0, 1 - r * r), 0.75) + n * smooth(1, 0.6, r) - 0.5 * smooth(0.8, 1.05, r);
    // a steep brow over the entrance, sloping shoulders to either side
    const side = smooth(2.2, 5, Math.abs(x)), cut = z0 - 0.2 - side * 1.5;
    h *= smooth(cut + 1.0 + side * 3, cut - 0.8, z);
    h -= 0.5 * smooth(cut, cut + 1.5 + side * 3, z);
    return h;
  };
  const hill = (u, v) => { const a = u * TAU, r = 1.05 * (1 - v) + 0.001, x = Math.cos(a) * r * RX, z = cz + Math.sin(a) * r * RZ; return [x, hgt(x, z) + Math.max(0, S.gy(x, z)), z]; };
  const inMouth = (x, y, z) => z > z0 - 2.4 && Math.abs(x) < hw + 0.3 && y < spring + Math.sqrt(Math.max(0, (hw + 0.3) ** 2 - x * x)) * 0.9;
  const NU = seg(64, 40), NV = seg(18, 12), grid = [];
  for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) grid.push(hill(i / NU, j / NV));
  const G3 = (i, j) => grid[Math.min(NV, Math.max(0, j)) * (NU + 1) + ((i + NU) % NU)];
  K.mat(SOIL, 'soil'); K.us *= 0.7;
  const ids = [];
  for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
    const p = G3(i, j), a = G3(i + 1, j), b = G3(i - 1, j), c = G3(i, j + 1), d = G3(i, j - 1);
    const ux = a[0] - b[0], uy = a[1] - b[1], uz = a[2] - b[2], vx = c[0] - d[0], vy = c[1] - d[1], vz = c[2] - d[2];
    let nx = uz * vy - uy * vz, ny = ux * vz - uz * vx, nz = uy * vx - ux * vy; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
    const bare = p[2] < z0 - 2.5 ? 0 : 1 - smooth(2.6, 4.2, Math.hypot(p[0], Math.max(0, p[1] - 1.5) * 1.1));
    const turf = smooth(0.35, 0.6, ny + (noise(p[0] * 0.9, p[2] * 0.9 + p[1]) - 0.5) * 0.5 - bare * 0.8);
    const soil = mix(SOIL2, 0xc49a6c, noise(p[0] * 0.7, p[1] * 1.6));
    K.c = mix(soil, mix(0x4a8a3a, 0x7cb048, noise(p[0] * 0.4 + 3, p[2] * 0.4)), turf);
    ids.push(K.v(p[0], p[1], p[2], nx, ny, nz, p[0] + p[1] * 0.5, p[2] + p[1] * 0.7, 0.9 + 0.2 * smooth(0, 4, p[1])));
  }
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) {
    const q = j * (NU + 1) + i, m = [0, 1, 2].map((k) => (grid[q][k] + grid[q + NU + 2][k]) / 2);
    if (inMouth(...m)) continue;
    K.quad(ids[q], ids[q + 1], ids[q + NU + 2], ids[q + NU + 1]);
  }
  // earth packed around the tunnel
  K.mat(SOIL2, 'soil');
  K.grid(16, 3, (u, v) => { const [x, y] = archAt(hw, spring, u, 1.06 + v * 0.7); return [x, y + v * 0.4, z0 + 0.1 - v * 1.3, 0.7 + v * 0.3]; }, { two: true, su: 8, sv: 2 });

  const T = tunnel({ hw, spring, front: 0.3, back: -2.0, wall: [0.36, 0.24, 0.15], glow: [0.35, 0.2, 0.06], glint: [0.5, 0.35, 0.15] });
  T.position.z = z0; S.add(T);

  // clods and stones ringing the mouth
  for (let i = 0; i <= 12; i++) {
    const [x, y] = archAt(hw + 0.45, spring, i / 12), r = K.rnd(0.55, 0.75);
    if (i % 3 === 1) boulder(K, x, Math.max(0.2, y), z0 - 0.1, r * 0.9, r * 0.8, r * 0.8, 0xa89880, { moss: 0.3 });
    else { K.mat(K.vary(SOIL, 0.1), 'soil'); K.ball(x, Math.max(0.1, y), z0 - 0.2, r * 1.15, r, r, 9, 6, { wob: 0.18, ao: 0.4 }); }
  }
  for (const s of [-1, 1]) {
    boulder(K, s * 3.5, 1.0, z0 - 0.7, 1.4, 1.6, 1.3, 0xa89880, { moss: 0.7 });
    boulder(K, s * 4.9, 0.5, z0 - 1.4, 1.2, 1.1, 1.2, 0x9c8e7a, { moss: 0.7 });
    boulder(K, s * 2.6, 3.0, z0 - 1.0, 1.1, 0.9, 1.0, 0xa09078, { moss: 0.8 });
    boulder(K, s * 5.8, 0.3, z0 - 3.2, 1.0, 0.9, 1.1, 0x9c8e7a, { moss: 0.8 });
    boulder(K, s * 2.9, 0.2, z0 + 0.7, 0.5, 0.4, 0.45, 0xa89880, { moss: 0.4 });
  }
  { const [x, y, z] = hill(0.42, 0.5); boulder(K, x, y, z, 1.1, 0.8, 1.0, 0xa89880, { moss: 0.8 }); }
  // timber frame
  const WOOD = 0x8a5a38;
  K.mat(WOOD, 'wood');
  for (const s of [-1, 1]) { K.beam([s * (hw - 0.05), -0.2, z0 + 0.35], [s * (hw - 0.2), 2.75, z0 + 0.35], 0.28, 0.28); K.beam([s * (hw - 0.15), 2.1, z0 + 0.35], [s * (hw - 0.75), 2.75, z0 + 0.35], 0.16, 0.16); }
  K.box(0, 2.85, z0 + 0.35, hw * 2 + 1.0, 0.32, 0.34, { b: 0.04 });
  K.mat(mul(WOOD, 0.45), 'wood'); for (const s of [-1, 1]) K.beam([s * (hw - 0.2), -0.2, z0 - 1.3], [s * (hw - 0.35), 2.6, z0 - 1.3], 0.24, 0.24, { b: 0 }); K.box(0, 2.65, z0 - 1.3, hw * 2, 0.26, 0.26, { b: 0 });
  plaque(S, "DIGLETT'S CAVE", 0, 3.45, z0 + 0.5, 3.0, 0.62, { bg: '#6a4228', fg: '#ffe8c0', edge: '#e8b060' });
  K.mat(0x3d4350, 'plain', FX.gloss); K.rod([hw - 0.15, 2.4, z0 + 0.45], [hw - 0.15, 2.4, z0 + 0.95], 0.025, 0.025, 4);
  lantern(K, hw - 0.15, 2.1, z0 + 0.95, 1.2);
  // roots over the lip
  K.mat(0x6a4a34, 'wood');
  for (const x of [-2.5, 2.5, 1.9]) { const y = hgt(x, z0 - 1.4); limb(K, [[x, y - 0.1, z0 - 1.6], [x * 1.04, y - 0.5, z0 - 0.6], [x * 1.1, y - 1.5, z0 - 0.1]], 0.1, 0.02, { n: 5, seg: 5 }); }
  const on = (u, v, r) => { const [x, y, z] = hill(u, v); return [x, y + r * 0.3, z, r, r * 0.7, r]; };
  boulder(K, 0.3, spring + hw + 0.9, z0 - 1.1, 1.8, 0.8, 1.1, 0xa89880, { moss: 0.9, ry: 0 });
  S.F.canopy([on(0.55, 0.45, 1.3), on(0.95, 0.5, 1.3), on(0.75, 0.8, 1.5), on(0.12, 0.55, 1.0), on(0.36, 0.6, 1.1), on(0.25, 0.75, 1.1), [4.6, 1.2, z0 - 0.2, 0.9, 0.7, 0.8], [-5.4, 1.0, z0 - 0.6, 0.8, 0.6, 0.8]], { pal: 7, size: 0.8, flowers: [0xfff4e0, 0xffd84a], nf: 3 });
  for (const x of [-2.9, -1.9, 2.2, 3.2]) S.F.vine(x, hgt(x, z0 - 1.2) + 0.2, z0 - 0.2 + (Math.abs(x) > 2.5 ? 0.9 : 0.3), 0, 1, 1.0, 1.3);
  for (let i = 0; i < count(30, 10); i++) { const [x, y, z] = hill(K.rnd(0, 1), K.rnd(0.45, 0.9)); S.F.grass(x, y, z, 0.9, 0.6); }

  // diggers' clutter
  S.at(3.3, z0 + 1.3, 0.4, (k) => { crate(k, 0.8); k.push(0.9, 0, -0.3); barrel(k, 0.85); k.pop(); k.mat(0xb08050, 'wood'); k.rod([-0.6, 0, 0.3], [-0.5, 1.2, 0.1], 0.03, 0.03, 5); k.mat(0x8a909c, 'plain', FX.gloss); k.box(-0.61, 0.15, 0.32, 0.26, 0.3, 0.03, { b: 0.01 }); });
  S.circ(3.6, z0 + 1.2, 0.9);

  S.rect(0, z0 - 3.6, 5.2, 3.4, 0, 6);
  for (const s of [-1, 1]) S.circ(s * 3.6, z0 - 0.6, 1.3);

  // burrows with curious tenants
  const dens = [[-3.4, 0.6], [-4.4, -0.6], [4.6, 1.6]];
  dens.forEach(([x, z], i) => {
    const y = S.gy(x, z); mound(K, x, y, z, 0.75);
    const m = S.add(burrower()); m.position.set(x, y - 0.1, z);
    const wx = S.wx(x, z), wz = S.wz(x, z); let up = 1;
    S.tick((dt, t) => {
      const P = G.player, d = P ? Math.hypot(P.x - wx, P.z - wz) : 99;
      const want = d < 5 || Math.sin(t * 0.5 + i * 2.3) < -0.6 ? 0 : 1;
      up = damp(up, want, want ? 4 : 14, dt);
      m.position.y = y - 0.75 + up * 0.7 + Math.sin(t * 3 + i) * 0.03 * up; m.visible = up > 0.05;
      if (P) m.rotation.y = Math.atan2(P.x - wx, P.z - wz) - S.ry;
    });
  });

  // cave-in
  S.when(false, S.piece((k) => {
    for (let i = 0; i < 16; i++) {
      const row = i < 6 ? 0 : i < 11 ? 1 : i < 14 ? 2 : 3, x = k.rnd(-1.5, 1.5) * (1 - row * 0.22), r = k.rnd(0.45, 0.7);
      if (i % 2) boulder(k, x, 0.3 + row * 0.7, z0 - 0.3 + k.rnd(-0.2, 0.3), r, r * 0.85, r * 0.8, 0x9c8e7a);
      else { k.mat(k.vary(SOIL, 0.12), 'soil'); k.ball(x, 0.3 + row * 0.7, z0 - 0.3, r * 1.2, r, r, 8, 6, { wob: 0.2, ao: 0.4 }); }
    }
    k.mat(0xa87848, 'wood'); k.rbox(0, 1.4, z0 + 0.55, 3.6, 0.24, 0.06, 0, 0, 0.35); k.rbox(0, 1.4, z0 + 0.6, 3.6, 0.24, 0.06, 0, 0, -0.35);
  }));
  fingerpost(S, 12.6, -52.6, 1, 0, 'DIGLETT CAVE');
}

// ---------------- Cerulean Cave ----------------
export function ceruleanCave(S) {
  const K = S.K, hw = 2.4, spring = 2.4, z0 = -2.2, ROCK = 0x8e92a8, GLOW = 0x8a50e0, GLOW2 = 0x4060d8;
  S.solidCam = true;
  const o = { moss: 0.35, mossCol: 0x5a8a6a };
  for (const s of [-1, 1]) {
    boulder(K, s * 4.4, 2.2, z0 - 1.4, 2.0, 3.2, 2.0, ROCK, { ...o, ry: 0.4 });
    boulder(K, s * 4.6, 5.6, z0 - 2.0, 1.8, 2.0, 1.8, mul(ROCK, 1.05), o);
    boulder(K, s * 6.6, 2.0, z0 - 3.0, 2.1, 3.0, 2.2, mul(ROCK, 0.95), o);
    boulder(K, s * 6.5, 5.4, z0 - 3.8, 1.9, 2.4, 2.0, ROCK, o);
    boulder(K, s * 8.0, 1.0, z0 - 5.5, 1.8, 2.0, 2.2, ROCK, o);
    boulder(K, s * 5.6, 0.6, z0 + 0.6, 1.1, 1.0, 1.0, ROCK, o);
    boulder(K, s * 4.0, 8.0, z0 - 4.5, 2.6, 2.6, 2.6, ROCK, o);
    boulder(K, s * 5, 3, z0 - 7, 3.2, 4.5, 3.2, mul(ROCK, 0.9), o);
  }
  boulder(K, 0, spring + hw + 1.6, z0 - 1.8, 4.4, 1.7, 2.0, ROCK, { ...o, ry: 0, shape: 2 });
  boulder(K, 0.4, 8.6, z0 - 4.2, 3.6, 2.8, 3.0, mul(ROCK, 1.05), o);
  boulder(K, -0.8, 11.2, z0 - 5.5, 2.4, 2.6, 2.2, ROCK, { ...o, rz: 0.3 });
  boulder(K, 2.6, 7.2, z0 - 2.4, 1.8, 1.5, 1.4, mul(ROCK, 1.08), { ...o, rz: -0.3 });
  boulder(K, -2.8, 7.4, z0 - 2.6, 1.7, 1.6, 1.4, ROCK, { ...o, rz: 0.35 });
  boulder(K, 0, 4, z0 - 7.5, 5, 6, 4, mul(ROCK, 0.9), o);
  // jagged spires
  for (const [x, z, h, l] of [[-6.2, -3.5, 4, 0.25], [6.5, -4, 4.5, -0.2], [2.5, -5, 3.5, -0.15], [-3, -6, 3, 0.2]]) {
    K.push(x, 6.5 + (Math.abs(x) < 4 ? 3 : 0), z0 + z, 0, 0, l); K.mat(mul(ROCK, 0.95), 'stone');
    K.lathe(0, 0, 0, [[1.3, 0, 0.8], [0.9, h * 0.5], [0.4, h * 0.85], [0, h, 1.1]], 6, { crease: 0.99 }); K.pop();
  }
  const T = tunnel({ hw, spring, front: 0.4, back: -2.2, wall: [0.26, 0.25, 0.34], glow: [0.4, 0.12, 0.7], glint: [0.8, 0.4, 1.5] });
  T.position.z = z0; S.add(T);

  // ancient carved arch
  const stones = [0xb4b4c4, 0xa4a6b8, 0xc0c0cc], n = 11;
  const ap = (a, r) => [Math.cos(a) * r, spring + Math.sin(a) * r * 0.9];
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI + 0.01, a1 = ((i + 1) / n) * Math.PI - 0.01, key = i === 5, ro = hw + 0.9 + (key ? 0.5 : K.rnd(-0.05, 0.1));
    K.mat(key ? 0xd0d0dc : K.vary(K.pick(stones), 0.05), 'stone');
    K.extrude([ap(a0, hw), ap(a0, ro), ap((a0 + a1) / 2, ro), ap(a1, ro), ap(a1, hw), ap((a0 + a1) / 2, hw)], z0 - 2.4, z0 + 0.6 + (key ? 0.2 : K.rnd(0, 0.08)), { b: 0.07 });
    if (i % 2 && !key) { const [x, y] = ap((a0 + a1) / 2, hw + 0.45); K.mat(GLOW, 'plain', CFX.pulse); K.phase = i / n; K.rbox(x, y, z0 + 0.7, 0.14, 0.3, 0.04, 0, 0, (a0 + a1) / 2 - HP, { b: 0 }); }
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) { const w = i % 2 ? 0.9 : 1.15; K.mat(K.vary(K.pick(stones), 0.05), 'stone'); K.box(s * (hw + w / 2), 0.05 + i * 0.66, z0 - 0.9, w, 0.64, 3.0, { b: 0.07, ao: i ? 0 : 0.25 }); }
    K.mat(GLOW, 'plain', CFX.pulse); K.box(s * (hw + 0.5), 1.4, z0 + 0.62, 0.1, 1.4, 0.03, { b: 0 });
  }
  // an unblinking eye on the keystone
  const ey = spring + (hw + 0.7) * 0.9;
  K.push(0, ey, z0 + 0.82);
  K.mat(0x3a3450, 'plain'); K.extrude(Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * TAU; return [Math.cos(a) * 0.5, Math.sin(a) * 0.26 * Math.abs(Math.sin(a)) + Math.sin(a) * 0.04]; }), 0, 0.06, { b: 0.01 });
  K.mat(0xb070ff, 'plain', CFX.pulse); K.ball(0, 0, 0.08, 0.17, 0.17, 0.06, 12, 8);
  K.pop();

  crystals(K, -1.9, 0, z0 - 0.6, 0.8, GLOW, GLOW2); crystals(K, 1.95, 0, z0 - 1.0, 0.7, GLOW2, GLOW);
  crystals(K, -4.3, 0, z0 + 1.0, 1.2, GLOW, GLOW2); crystals(K, 4.4, 0.2, z0 + 1.1, 1.0, GLOW2, GLOW);
  crystals(K, -4.8, 7.2, z0 - 1.6, 1.6, GLOW, GLOW2); crystals(K, 4.9, 7.2, z0 - 1.8, 1.3, GLOW2, GLOW); crystals(K, 1.2, 10.8, z0 - 3.0, 2.0, GLOW, GLOW2);
  crystals(K, 7.4, 0, z0 - 0.6, 1.1, GLOW, GLOW2);
  for (const s of [-1, 1]) S.circ(s * 4.35, z0 + 1.05, 0.6);
  S.F.vine(-3.6, 7.0, z0 - 0.1, 0, 1, 1.6, 2.2); S.F.vine(3.8, 6.8, z0 - 0.1, 0, 1, 1.4, 1.8); S.F.vine(-1.2, 7.6, z0 + 0.3, 0, 1, 1.8, 1.3);

  S.rect(0, z0 - 5, 8, 4.6, 0, 12);
  for (const s of [-1, 1]) S.rect(s * (hw + 2.6), z0 - 0.4, 2.6, 1.0, 0, 8);
  flagstones(S, z0 + 0.6, 3.5, 1.5, 0xa8a8b8);

  // warning while sealed
  const shut = new THREE.Group();
  const sl = seal(hw * 2, spring + hw * 0.9, 0xa060ff); sl.position.z = z0 + 0.1; shut.add(sl);
  shut.add(S.piece((k) => {
    for (const s of [-1, 1]) { k.mat(0x5a5a68, 'plain', FX.gloss); k.cyl(s * 2.0, -0.2, z0 + 1.6, 0.08, 0.07, 1.3, 8); k.mat(0xe8b030, 'plain'); k.ball(s * 2.0, 1.15, z0 + 1.6, 0.11, 0.11, 0.11, 8, 6); }
    for (let i = 0; i < 10; i++) {
      const f = (t) => [lerp(-2, 2, t), 1.0 - Math.sin(t * Math.PI) * 0.3, z0 + 1.6];
      k.mat(i % 2 ? 0x2a2a30 : 0xf0c030, 'plain'); k.beam(f(i / 10), f((i + 1) / 10), 0.03, 0.14, { ext: 0.02, b: 0 });
    }
    // warning triangle hung from the tape
    k.push(0, 0.72, z0 + 1.66);
    const tri = (r) => [[-r, -r * 0.6], [r, -r * 0.6], [0, r * 1.1]];
    k.mat(0x2a2a30, 'plain'); k.extrude(tri(0.5), -0.03, 0.03, { b: 0.01 });
    k.mat(0xf0c030, 'plain'); k.extrude(tri(0.4), 0.03, 0.05, { b: 0 });
    k.mat(0x2a2a30, 'plain'); k.box(0, 0.06, 0.06, 0.07, 0.24, 0.02, { b: 0 }); k.box(0, -0.14, 0.06, 0.07, 0.07, 0.02, { b: 0 });
    k.pop();
  }));
  S.when(false, shut);
  S.motes = { x: S.wx(0, z0 + 0.5), y: S.y, z: S.wz(0, z0 + 0.5), col: 0xb080ff };
}
