import * as THREE from 'three';
import { rng, lerp, clamp, smooth, fbm, noise } from '../../../core.js';
import { createIndoorLight } from '../../light.js';
import { Kit, hallKit, surf, addMesh, lightField, excitement, facets, discs, count, seg, mix, W, WV, toLocal, TAU, V, YAW } from './ruins/kit.js';
import { Ambience, snowfall } from './ruins/fx.js';
import { I, iceMat, iceFloor } from './ruins/ice-mat.js';
import { ICE, shard, cluster, icicle, pillar, spire, drift, block, rock, crag, backing, arch, snowflake, frozenFall } from './ruins/ice-forms.js';
import { polarSky } from './ruins/ice-sky.js';

// Frozen cavern: a cathedral of ice pillars around a frozen lake, opening onto a polar sky.
// Shared by Lorelei's chamber and the Seafoam Islands. See ../index.js for the contract.
export const meta = { cave: 1, dust: 0xdceeff };

const HERO = -36;      // z of the dais in hall space
const GATE = -54;      // z of the breach
const STAR = [0, 8.2, HERO - 9]; // the hovering snowflake
const OCULUS = [6, -6];

// Distance-like radius of the cavern wall at hall angle a (0 = +X, -PI/2 = toward the breach).
function wallR(a) {
  const toGate = Math.max(0, -Math.sin(a));
  return 46 + 14 * toGate ** 6 + (noise(Math.cos(a) * 1.7 + 4, Math.sin(a) * 1.7 + 4) - 0.5) * 10;
}
const roofY = (x, z) => 34 - smooth(10, 60, Math.hypot(x, z)) * 10 + (fbm(x * 0.05, z * 0.05, 2) - 0.5) * 8;

export function build(A) {
  const S = A.scene, R = rng(1507), rnd = (a, b) => a + R() * (b - a);
  const sunDir = WV(0.55, 0.85, 0.45).normalize();
  A.light = createIndoorLight(S, {
    sunDir, sunColor: 0xf0f6ff, sunPower: 2.4, ambSky: [0.32, 0.42, 0.62], ambGround: [0.2, 0.28, 0.46],
    zenith: 0x2a58b0, horizon: 0x9cd0f0, fog: 0x2c5aa4, fogDensity: 0.0055, background: 0x1a3470,
    charFill: [0.36, 0.33, 0.32], far: 70, bloom: 1.25, vignette: 0.12, grade: 0.8, wind: 0.6,
  });

  const K = hallKit(11), Far = hallKit(12), Near = hallKit(13);
  const fx = new Ambience(5);
  const lights = [], taken = [];
  const light = (x, y, z, r, hex, k = 1) => { const c = new THREE.Color(hex), [a, , b] = W(x, y, z); lights.push({ x: a, y, z: b, r, c: [c.r * k, c.g * k, c.b * k] }); };
  const halo = (x, y, z, s, hex, k) => fx.halo(W(x, y, z), s, hex, k);
  const take = (x, z, r) => taken.push([x, z, r]);
  const free = (x, z, r) => !taken.some(([a, b, q]) => Math.hypot(a - x, b - z) < q + r);
  const gems = (x, y, z, s, col = ICE.gem, o = {}) => {
    const l = Math.hypot(x, z) || 1;
    cluster(o.kit || K, [x, y, z], s, col, { n: o.n ?? 7, kind: I.gem, gain: o.gain ?? 0.75, up: o.up || [(-x / l) * 0.3, 1, (-z / l) * 0.3], spread: 0.75, thick: 0.17 });
    light(x, y + s * 0.4, z, s * 2.6 + 6, col, (o.power ?? 0.7));
    halo(x, y + s * 0.45, z, s * 1.3, col, 0.22);
    for (let i = 0; i < 3; i++) fx.glint(W(x + rnd(-0.4, 0.4) * s, y + rnd(0.3, 1) * s, z + rnd(-0.4, 0.4) * s), 0.25 + s * 0.06);
    if (o.motes !== false) fx.motes(W(x, y + 0.5, z), s * 0.6, 10, col, { rise: s * 1.3, size: 0.07 });
    take(x, z, s * 0.5);
  };

  // ---------------------------------------------------------------- cavern shell
  {
    const nu = seg(120, 72), nv = seg(22, 14), G = [];
    surf(Far, 0x24488e, I.deep, 0);
    // The shell is built in sectors so the breach toward -Z stays open.
    const inGate = (x, y, z) => z < -30 && Math.hypot(x / 19, (y - 2) / 22) < 1;
    const pt = (u, v) => {
      const a = u * TAU, wr = wallR(a);
      // wall rises, then curls over into the roof
      const t = v, up = clamp(t / 0.55, 0, 1), over = clamp((t - 0.55) / 0.45, 0, 1);
      const r = lerp(wr + Math.sin(up * 3.14) * 4, 4, Math.pow(over, 0.9));
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      let y = lerp(-2, 22, up); y = lerp(y, roofY(x, z) + 2, Math.sin(over * 1.5708));
      const bump = (fbm(Math.cos(a) * 4 + y * 0.08, Math.sin(a) * 4 + y * 0.05, 3) - 0.5) * 9 * (1 - over * 0.5);
      const rr = r + bump;
      return [Math.cos(a) * rr, y + (over > 0 ? bump * 0.5 : 0), Math.sin(a) * rr, lerp(0.7, 1.1, clamp(0.5 - bump * 0.1, 0, 1)) * lerp(1, 0.75, over), 0];
    };
    for (let j = 0; j <= nv; j++) { const row = []; for (let i = 0; i <= nu; i++) row.push(pt((i % nu) / nu, j / nv)); G.push(row); }
    const keep = (p) => !inGate(p[0], p[1], p[2]) && !(p[1] > 25 && Math.hypot(p[0] - OCULUS[0], p[2] - OCULUS[1]) < 8);
    facets(Far, G, () => [0, 8, 0], { fold: 0.7, tint: 0.06, inward: true, skip: (i, j) => {
      const u = G[j][i], v = G[j + 1][i + 1];
      return !keep([(u[0] + v[0]) / 2, (u[1] + v[1]) / 2, (u[2] + v[2]) / 2]);
    } });
  }

  // ---------------------------------------------------------------- the throne of ice
  // stepped hexagonal dais
  for (let i = 0; i < 3; i++) {
    const r = 10 - i * 2.2, y = i * 0.6;
    K.push(0, y, HERO - 4, 0, 0, 0, [1.2, 1, 0.75]);
    surf(K, i % 2 ? 0x2f6ab0 : 0x3a7cbc, I.ice, -0.5);
    K.lathe(0, 0, 0, [[r, -0.3, 0.55], [r, 0.48, 0.85], [r - 0.2, 0.6, 1.1], [0, 0.6, 0.85]], 6, { crease: 0.9 });
    surf(K, ICE.gem, I.gem, 0.6);
    K.lathe(0, 0, 0, [[r + 0.03, 0.2], [r + 0.03, 0.28]], 6, { crease: 0.9 });
    K.pop();
  }
  // snow banked against the dais
  for (const [x, z, s] of [[-11, HERO + 1, 4], [11.5, HERO, 4.5], [-6, HERO + 3.5, 2.5], [7, HERO + 3.2, 2]]) drift(Near, x, 0, z, s, s * 0.22, s * 0.6);
  take(0, HERO - 3, 13);
  for (const s of [-1, 1]) {
    // frozen falls pouring down both shoulders of the breach
    K.push(s * 20, 0, GATE + 14, -s * 0.55);
    frozenFall(K, 10, 18, { col: 0x4aa8e8, gain: 0.7, bulge: 2.4 });
    backing(K, 16, 26, -1);
    for (const q of [-1, 1]) crag(K, q * 8.5, -1, -1.5, 2.6, 14 + q * 3, ICE.rock2, { n: 2 });
    K.pop();
    light(s * 17, 6, GATE + 20, 16, 0x40b8ff, 0.6);
    fx.mist(W(s * 17, 2, GATE + 20), 10, 3, 0.25);
    take(s * 18, GATE + 18, 9);
    pillar(K, s * 12.5, 0, HERO - 11, 36, 2.4, { col: 0x3a7cc8, col2: ICE.cyan, flare: 1.7 });
    gems(s * 10, 0.8, HERO - 3, 6.5, ICE.gem, { up: [s * 0.35, 1, 0.1], n: 8, power: 0.7 });
    gems(s * 15, 0, HERO + 3, 4, ICE.gem2, { up: [s * 0.4, 1, 0.2], n: 6 });
    // crown of leaning blades behind the dais
    for (let i = 0; i < 4; i++) {
      const x = s * (6 + i * 2.2), len = [6, 9, 12, 8][i];
      shard(K, [x, 1, HERO - 8 - i * 0.8], [s * (0.2 + i * 0.12), 1, -0.1], len, len * 0.12, i % 2 ? ICE.cyan : ICE.blue, { tip: 0.4, gain: 0.2, flat: 0.7 });
    }
    // dark crags closing the wall around the breach
    crag(Far, s * 28, -2, GATE + 2, 8, 34, ICE.rock, { n: 4 });
    crag(Far, s * 30, -2, GATE - 4, 5, 28, 0x2a4a90, { kind: I.ice, gain: 0.4, n: 3 });
  }
  // tunnel lining the breach so no cut edge of the shell shows
  {
    surf(Far, 0x2a5098, I.deep, 0);
    const G = [], nu = seg(40, 24), nv = 8;
    for (let j = 0; j <= nv; j++) {
      const t = j / nv, row = [];
      for (let i = 0; i <= nu; i++) {
        const a = lerp(-0.15, Math.PI + 0.15, i / nu), k = 1 + 0.1 * (noise(i * 0.4, j * 0.5) - 0.5) + (j === 0 ? 0.6 : 0) + t * t * 0.7;
        row.push([Math.cos(a) * 16 * k, Math.sin(a) * 20 * k, lerp(GATE + 3, GATE - 14, t), lerp(0.7, 1.3, t), 0]);
      }
      G.push(row);
    }
    facets(Far, G, (p) => [0, 4, p[2]], { fold: 0.7, tint: 0.06, inward: true });
    for (let i = 0; i < count(16, 8); i++) { const a = rnd(0.8, 2.3), l = rnd(2, 4); icicle(Far, Math.cos(a) * 16, Math.sin(a) * 20 + 0.5, rnd(GATE - 5, GATE - 1), l, l * 0.15, ICE.cyan); }
  }
  // the great arch spanning the breach
  const gate = arch(K, [[-16, -2, GATE + 3], [-14.5, 10, GATE + 2], [-8, 18.5, GATE + 1], [0, 21, GATE + 1], [8, 18.5, GATE + 1], [14.5, 10, GATE + 2], [16, -2, GATE + 3]], (t) => 3.2 + 5 * Math.abs(t - 0.5), 0x3468b8, { steps: 40, n: 16 });
  for (let i = 0; i < count(34, 16); i++) {
    const t = rnd(0.25, 0.75), p = gate.getPointAt(t), l = rnd(1.2, 4) * (0.6 + Math.abs(t - 0.5) * 3);
    icicle(K, p.x, p.y - 2.4, p.z + rnd(-1.5, 2), l, l * 0.14, ICE.pale);
  }
  // crossed horns framing the snowflake
  for (const s of [-1, 1]) {
    arch(K, [[s * 8.5, 1, STAR[2] - 1], [s * 9.2, 6.5, STAR[2] - 1], [s * 6.5, 12.8, STAR[2] - 1.5], [s * 1.5, 16.6, STAR[2] - 2], [-s * 2, 20, STAR[2] - 2]], (t) => lerp(1.7, 0.2, t ** 1.3), 0x7cc4ec, { steps: 24, n: 12, snow: 0.25 });
  }
  // low altar
  surf(K, 0x2a5aa8, I.ice, 0.1);
  K.fx = -0.5;
  K.lathe(0, 1.8, STAR[2] + 1, [[3.2, 0, 0.7], [3, 0.5], [2.2, 0.8], [2, 1.3], [2.4, 1.5, 1.2], [0, 1.5]], 6, { crease: 0.9 });
  cluster(K, [0, 3.2, STAR[2] + 1], 1.3, ICE.gem, { kind: I.gem, gain: 0.9, n: 7, spread: 1.1 });
  light(0, 6, HERO - 2, 20, 0x50b8ff, 0.55);
  halo(STAR[0], STAR[1], STAR[2] - 2, 9, 0x40b0ff, 0.22);
  fx.motes(W(0, 2, STAR[2] + 2), 7, 50, 0x90e0ff, { rise: 13, size: 0.08, speed: 0.07 });
  // distant bergs seen through the breach
  for (let i = 0; i < 12; i++) {
    const x = (i - 5.5) * 11 + rnd(-2, 2), z = GATE - 35 - rnd(0, 30);
    if (Math.abs(x) < 24) continue;
    spire(Far, x, -3, z, rnd(10, 24), rnd(4, 7), 0x5a90d0, { snow: 0.65 });
  }

  // ---------------------------------------------------------------- colonnade
  const COLS = [[-27, -27, 2.3], [27, -27, 2.3], [-27, -12, 2.5], [28, -12, 2.5], [-27, 8, 2.4], [28, 8, 2.4], [-24, 26, 2.5], [24, 26, 2.5], [-9, 34, 2.6], [9, 34, 2.6]];
  COLS.forEach(([x, z, r], i) => {
    const h = roofY(x, z) + 4;
    pillar(K, x, -0.5, z, h, r, { col: i % 2 ? 0x4a9cd0 : 0x3e88c4, col2: ICE.cyan });
    // crystalline buttresses at the foot
    for (let k = 0; k < 3; k++) { const a = Math.atan2(-z, -x) + (k - 1) * 0.9 + rnd(-0.2, 0.2), len = rnd(4, 8); shard(K, [x + Math.cos(a) * r * 1.3, -0.5, z + Math.sin(a) * r * 1.3], [Math.cos(a) * 0.35, 1, Math.sin(a) * 0.35], len, len * 0.16, k % 2 ? ICE.cyan : ICE.blue, { tip: 0.35, gain: 0.2 }); }
    take(x, z, r * 2.4);
    drift(Near, x, 0, z, r * 3, 1.3, r * 2.6, R() * 3);
    const l = Math.hypot(x, z), ix = x - (x / l) * r * 2.1, iz = z - (z / l) * r * 2.1;
    if (i % 3 !== 2) gems(ix + rnd(-1, 1), 0.3, iz + rnd(-1, 1), rnd(2.6, 3.8), [ICE.gem, ICE.gem2, ICE.mint][i % 3], { n: 6, power: 0.6 });
    // ribs vaulting inward
    const rib = arch(Far, [[x, 18, z], [x * 0.8, 26, z * 0.85], [x * 0.45, 31, z * 0.6], [x * 0.15 + OCULUS[0] * 0.5, 34, z * 0.3]], (t) => lerp(1.8, 1.0, t), ICE.blue, { steps: 14, n: 10 });
    for (let k = 0; k < count(8, 4); k++) { const p = rib.getPointAt(rnd(0.1, 0.8)), len = rnd(1.5, 4.5); icicle(Far, p.x, p.y - 0.8, p.z, len, len * 0.14); }
  });
  // outer rank
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU + 0.2, d = wallR(a) - 9, x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (z < -30 && Math.abs(x) < 26) continue;
    pillar(Far, x, -1, z, roofY(x, z) + 4, rnd(2, 3.2), { col: ICE.deep, lo: true });
  }

  // ---------------------------------------------------------------- side cascades and ledges
  const cascade = (a, w, h, col) => {
    const d = wallR(a) - 6, x = Math.cos(a) * d, z = Math.sin(a) * d;
    K.push(x, 0, z, Math.atan2(-x, -z));
    frozenFall(K, w, h, { col, gain: 0.7, bulge: 2.2 });
    backing(K, w + 6, h + 10, -1);
    for (const s of [-1, 1]) crag(K, s * (w * 0.5 + 3.5), -1, -1, 2.8, h * rnd(0.6, 0.9), ICE.rock2, { n: 2 });
    K.pop();
    light(x * 0.85, 5, z * 0.85, 16, col, 0.7);
    fx.mist(W(x * 0.85, 2, z * 0.85), 9, 3, 0.28);
    take(x, z, w);
  };
  cascade(Math.PI + 0.05, 12, 18, 0x58b8f0);
  cascade(Math.PI - 0.55, 9, 14, 0x60d0e8);
  cascade(0.05, 11, 16, 0x58b8f0);
  cascade(1.57, 12, 18, 0x6898f0);

  // wall buttresses of dark rock and glacier ice
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * TAU + rnd(-0.05, 0.05), d = wallR(a) - rnd(1, 5), x = Math.cos(a) * d, z = Math.sin(a) * d;
    if ((z < -30 && Math.abs(x) < 24) || !free(x, z, 3)) continue;
    const rocky = noise(i * 0.4, 3) > 0.5;
    crag(Far, x, -1, z, rnd(4, 7), rnd(10, 24), rocky ? ICE.rock : 0x2c5aa4, { kind: rocky ? I.rock : I.ice, gain: rocky ? 0.55 : 0.45, n: 2 });
    if (i % 5 === 0) gems(x * 0.9, rnd(8, 14), z * 0.9, rnd(3, 5), i % 2 ? ICE.gem2 : ICE.gem, { up: [-x / d, 0.1, -z / d], n: 5, motes: false, power: 0.5 });
  }

  // ---------------------------------------------------------------- midground
  // hero clusters flanking the view
  for (const [x, z, s, c] of [[-21, -21, 5, ICE.gem], [21, -20, 4.5, ICE.mint], [-23, -1, 4, ICE.gem2], [24, 0, 3.6, ICE.gem], [-16, 25, 4.5, ICE.gem], [15, 27, 4, ICE.gem2], [0, 31, 6, ICE.gem]]) {
    rock(K, x, -0.5, z, s * 0.45, s * 0.3);
    gems(x, s * 0.12, z, s, c, { n: 8 });
    drift(Near, x, 0, z, s * 0.9, 0.6, s * 0.8);
  }
  for (let i = 0, n = 0; i < 400 && n < count(46, 26); i++) {
    const a = R() * TAU, d = rnd(25, 40), x = Math.cos(a) * d, z = Math.sin(a) * d;
    if ((z < -20 && Math.abs(x) < 14) || !free(x, z, 1.5) || d > wallR(a) - 6) continue;
    n++; take(x, z, 2);
    const roll = R(), grow = smooth(24, 38, d);
    if (roll < 0.45) {
      const h = rnd(2, 4) + grow * rnd(3, 8);
      spire(K, x, 0, z, h, h * 0.22, mix(ICE.deep, ICE.blue, R()));
      for (let k = 0; k < 3; k++) { const b = R() * TAU; spire(K, x + Math.cos(b) * h * 0.3, 0, z + Math.sin(b) * h * 0.3, h * rnd(0.3, 0.55), h * 0.12, ICE.blue); }
    } else if (roll < 0.75) {
      const s = rnd(1.2, 2.2) + grow * 1.5;
      rock(K, x, -0.2, z, s * 1.3, s * 1.4, ICE.rock2);
      rock(K, x + s * 1.2, -0.2, z + s * 0.5, s * 0.7, s * 0.8);
    } else cluster(K, [x, 0, z], rnd(2, 3.5) + grow * 2, ICE.cyan, { n: 5, gain: 0.3 });
    if (n % 2) drift(Near, x, 0, z, rnd(2.5, 4), rnd(0.4, 0.8), rnd(2, 3), R() * 3);
  }
  // pressure ridges of broken floes ringing the lake
  for (let i = 0; i < count(70, 35); i++) {
    const a = R() * TAU, d = rnd(23.5, 30), x = Math.cos(a) * d, z = Math.sin(a) * d;
    if ((z < -15 && Math.abs(x) < 9) || fbm(x * 0.1, z * 0.1, 2) < 0.45) continue;
    const s = rnd(0.5, 1.4);
    block(Near, x, -0.1, z, s * 1.4, s * 0.5, s, mix(ICE.cyan, ICE.pale, R()), { sides: 5, tilt: 0.7, gain: 0.5, taper: 0.9 });
  }
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * TAU, d = rnd(30, 38), x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (z < -25 && Math.abs(x) < 16) continue;
    if (i % 2) drift(Near, x, 0, z, rnd(5, 8), rnd(0.8, 1.8), rnd(4, 6), -a + 1.57);
  }

  // ---------------------------------------------------------------- ceiling
  for (let i = 0; i < count(150, 60); i++) {
    const a = R() * TAU, d = rnd(8, 44), x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (Math.hypot(x - OCULUS[0], z - OCULUS[1]) < 10) continue;
    const y = roofY(x, z) + 3, len = Math.min(rnd(2, 9), y - 17);
    icicle(Far, x, y, z, len, len * 0.15, i % 3 ? ICE.cyan : ICE.pale);
  }
  // lip of the oculus
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU, x = OCULUS[0] + Math.cos(a) * 9.5, z = OCULUS[1] + Math.sin(a) * 9.5, y = roofY(x, z);
    rock(Far, x, y, z, 4, 6, ICE.blue, { kind: I.ice, gain: 0.3, center: true });
    icicle(Far, x - Math.cos(a) * 2, y - 1.5, z - Math.sin(a) * 2, rnd(2, 6), 0.6);
  }

  // ---------------------------------------------------------------- light
  const beams = [[-13, -24, 3.5, 1], [12, -27, 3, 0.9], [-20, -6, 3, 0.8], [18, -8, 2.6, 0.7], [-12, 18, 3, 0.7], [14, 16, 3, 0.7]];
  const pools = [[0, 0, 20, 1]];
  for (const [x, z, w, k] of beams) {
    const b = WV(x, -1, z), a = b.clone().addScaledVector(sunDir, 42);
    fx.shaft(a.toArray(), b.toArray(), w * 0.7, w, k);
    const a2 = a.clone().add(V(w * 1.3, 0, 0)), b2 = b.clone().add(V(w * 1.5, 0, 0.5));
    fx.shaft(a2.toArray(), b2.toArray(), w * 0.25, w * 0.35, k * 0.8);
    pools.push([x, z, w * 1.8, 1]);
    fx.motes(W(x, 0.5, z), w, 12, 0xc0e8ff, { rise: 8, size: 0.05, k: 1.2, speed: 0.06 });
  }
  // cold light slanting in through the breach
  for (const [x, w] of [[-7, 3], [8, 3]]) fx.shaft(W(x, 18, GATE - 8), W(x * 1.6 + 2, -1, HERO + 12), w * 0.8, w * 1.3, 0.5);
  light(0, 4, 0, 26, 0x80b0ff, 0.18);

  for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU + R() * 0.3, d = rnd(26, 40); fx.mist(W(Math.cos(a) * d, 1.2, Math.sin(a) * d), rnd(9, 14), rnd(2, 3.2), 0.22); }
  for (let i = 0; i < count(60, 20); i++) { const a = R() * TAU, d = rnd(8, 30); fx.glint(W(Math.cos(a) * d, rnd(0.1, 0.4), Math.sin(a) * d), rnd(0.12, 0.25), 0xc8ecff, 1.2); }

  const F = lightField({
    half: 80, n: 160, lights,
    sun: (x, z) => { const [a, b] = toLocal(x, z); return discs(pools, a, b, 0.6); },
    ao: (x, z) => { const [a, b] = toLocal(x, z), d = Math.hypot(a, b); return lerp(1, 0.55, smooth(20, 44, d)) * (1 - 0.3 * discs(taken, a, b, 0.3)); },
    cover: (x, z) => { const [a, b] = toLocal(x, z), d = Math.hypot(a, b); const path = (1 - smooth(6, 13, Math.abs(a))) * smooth(-10, -20, b) * smooth(GATE - 4, GATE + 6, b); return clamp(smooth(19, 36, d) * 0.8 - path * 0.6 + discs(taken, a, b, 0.2) * 0.3 * smooth(18, 24, d) + smooth(50, 60, d), 0, 1); },
    lift: [4, 26, 0.32, 0.55], reach: 10, haze: [35, 0.01, 0.35, 30], hazeCol: [0.1, 0.22, 0.52],
  });
  const mat = iceMat(F);
  const floor = iceFloor(F, 130);
  const ahead = W(0, 0, -1);
  S.add(floor.mesh, polarSky([ahead[0], ahead[2]], F));
  addMesh(S, K, mat, { name: 'ice-hall', cast: false });
  addMesh(S, Far, mat, { name: 'ice-shell', cast: false, receive: false });
  addMesh(S, Near, mat, { name: 'ice-drifts', cast: false });

  // ---------------------------------------------------------------- the hovering snowflake and its orbit
  const hub = new THREE.Group(); hub.position.copy(WV(...STAR)); hub.rotation.y = YAW; S.add(hub);
  const FK = new Kit(3); snowflake(FK, 5.0, { gain: 1.5, col: 0x80e0ff });
  const flake = new THREE.Mesh(FK.geometry(), mat); flake.name = 'snowflake'; hub.add(flake);
  const OK = new Kit(4); shard(OK, [0, -0.8, 0], [0, 1, 0], 1.6, 0.3, ICE.gem, { kind: I.gem, gain: 0.9, both: true, tip: 0.4 });
  const nOrb = count(14, 8), orbit = new THREE.InstancedMesh(OK.geometry(), mat, nOrb); orbit.frustumCulled = false; orbit.name = 'orbit-shards'; hub.add(orbit);
  const orb = Array.from({ length: nOrb }, (_, i) => ({ a: (i / nOrb) * TAU, r: rnd(5.9, 7.2), y: rnd(-1, 1), s: rnd(0.5, 1.1), sp: rnd(0.5, 1.5) }));
  const M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = V(), sc = V();

  fx.build(S, F, { shaft: [0.08, 0.14, 0.21], mist: [0.45, 0.62, 0.95] });
  S.add(snowfall(3000, { box: 44, top: 20, size: 0.045, speed: 1.4, wind: [0.45, 0.25], clear: 0.55 }));
  S.add(snowfall(900, { box: 26, top: 30, size: 0.08, speed: 1.8, wind: [0.3, 0.6], center: W(0, 0, HERO - 4), clear: 1 }));

  A.enclosed = true;
  A.vfxLook = { body: 0.6, veil: 0.25, dimK: 0.8 };
  A.dust = meta.dust;
  A.focus = WV(0, 7, STAR[2]);
  A.camLimit = 21;
  A.floorAt = () => 0;
  A.intro = { pos: [W(8, 4.5, -15), W(14, 6.5, -6), W(15, 5, 6), [8.5, 2.8, 11]], look: [W(0, 9, STAR[2]), W(0, 6.5, HERO + 2), [-3, 2, -8], [-0.5, 1.3, -1.5]] };
  const tick = excitement(A, F);
  let spin = 0;
  const update = (dt, t) => {
    dt = dt > 0 ? dt : 0; tick(dt); floor.refl.attach(floor.mesh);
    spin += dt * (0.08 + F.uExcite.value * 0.5);
    flake.rotation.z = spin; flake.rotation.y = Math.sin(t * 0.3) * 0.25; flake.position.y = Math.sin(t * 0.7) * 0.4;
    orb.forEach((o, i) => {
      const a = o.a + spin * 1.6;
      p.set(Math.cos(a) * o.r, Math.sin(a) * o.r * 0.95 + flake.position.y, Math.sin(a * 2 + o.y) * 1.5 + o.y);
      q.setFromEuler(e.set(t * o.sp * 0.5, t * o.sp, a));
      orbit.setMatrixAt(i, M4.compose(p, q, sc.setScalar(o.s)));
    });
    orbit.instanceMatrix.needsUpdate = true;
  };
  update(0, 0);
  A.updaters.push(update);
  return true;
}
