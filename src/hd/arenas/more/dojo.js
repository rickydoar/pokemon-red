import * as THREE from 'three';
import { rng, lerp, smooth, fbm } from '../../../core.js';
import { createIndoorLight } from '../../light.js';
import { shader } from '../../shared.js';
import { createNature } from '../../nature.js';
import { Kit, M, TAU, BEAR, YAW, Q, count, seg, V, gl, f, at, at3, toFrame, ring, faceIn, place, w3, mat, wood, stone, makeLight, surfMat, kitMesh, floorMat, makeMirror, attachMirror, skyDome, drive, sag, annulus, circlePts } from './mind/kit.js';
import { FX, petals } from './mind/fx.js';
import { Panels } from './mind/paint.js';
import { dojoArt, dojoFloor } from './mind/dojo-art.js';
import { Garden } from './mind/garden.js';
import * as D from './mind/dojo-parts.js';

// Moonlit dojo: a polished training deck over a misty pond, ringed by lantern-lit galleries.
// A colossal moon gate frames the full moon behind the foe. See ../index.js for the contract.
export const meta = { gym: 1, dust: 0xb8a8c8 };

const { C, lacquer, gold } = D;
const HALF = 16.5, WY = -0.45, GAL = 27, GATE = 44;
const VENOM = [0.36, 0.13, 0.62], VENOM2 = [0.5, 0.2, 0.8];

export function build(A) {
  const S = A.scene, R = rng(1996), rnd = (a, b) => a + R() * (b - a);
  const sunDir = V(0.55, 0.75, 0.42).normalize();
  A.light = createIndoorLight(S, {
    sunDir, sunColor: 0xc8d4ff, sunPower: 2.0, ambSky: [0.36, 0.38, 0.66], ambGround: [0.30, 0.22, 0.36],
    zenith: 0x0c1038, horizon: 0x4a4a90, fog: 0x2c2c64, fogDensity: 0.0045, background: 0x1a1c48,
    charFill: [0.36, 0.35, 0.44], far: 60, wind: 0.6, bloom: 1.25, vignette: 0.12, grade: 0.8,
  });

  const art = dojoArt(), Pn = new Panels(), fx = new FX(7), Lm = new D.Lamps(fx), G = new Garden(12);
  const K = new Kit(21), H = new Kit(22), F = new Kit(23), N = new Kit(24);
  const plants = [], plant = (kind, [x, y, z], s, variant = 0, tint) => plants.push({ kind, x, y, z, s, r: R() * TAU, variant, tint });

  // ---------- deck ----------
  const oct = (r, y) => Array.from({ length: 8 }, (_, i) => { const a = (i + 0.5) * (TAU / 8), rr = r / Math.cos(TAU / 16); return at3(Math.cos(a) * rr, y, Math.sin(a) * rr); });
  {
    const top = oct(HALF, 0), out = oct(HALF + 0.35, -0.12), low = oct(HALF + 0.35, -1.2);
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8, a = top[i], b = top[j], c = out[i], d = out[j];
      const n = [(a[0] + b[0]) / 2 / HALF, 0, (a[2] + b[2]) / 2 / HALF];
      wood(K, C.dark); K.face([a, b, d, c], [n[0] * 0.4, 1, n[2] * 0.4]); K.face([c, d, low[j], low[i]], n, [1, 1, 0.6, 0.6]);
      lacquer(K, C.redDark); K.beam([c[0], -0.25, c[2]], [d[0], -0.25, d[2]], 0.16, 0.16, { b: 0 });
      for (let k = 0; k <= 6; k++) {
        const t = k / 6, x = lerp(c[0], d[0], t), z = lerp(c[2], d[2], t);
        wood(K, C.dark); K.cyl(x, -1.2, z, 0.28, 0.26, 1.35, 8);
        gold(K); K.lathe(x, 0.15, z, [[0.27, 0], [0.2, 0.1], [0.24, 0.2], [0, 0.42]], 8);
      }
    }
  }

  // ---------- the moon gate ----------
  const GY = 1.2, GR = 6.0, GC = 5.9, GS = 0.82; // terrace height, opening radius and centre
  H.push(...at3(GATE, 0), YAW);
  const z0 = GATE - HALF, front = 9.5;
  {
    // causeway across the pond, then broad steps
    const len = z0 - front - 3;
    mat(H, C.deck, 'planks'); H.box(0, -0.5, z0 - len / 2, 6.4, 0.96, len + 0.4, { b: 0.04 });
    for (const s of [-1, 1]) {
      lacquer(H, C.redDark); H.box(s * 3.25, -0.15, z0 - len / 2, 0.25, 0.3, len, { b: 0.03 });
      for (let z = z0 - 1; z > front + 3; z -= 2.5) { wood(H, C.dark); H.cyl(s * 3.3, -1.2, z, 0.2, 0.2, 1.5, 8); gold(H); H.ball(s * 3.3, 0.38, z, 0.2, 0.2, 0.2, 8, 5); }
    }
    for (let i = 0; i < 5; i++) { const h = ((i + 1) / 5) * GY; stone(H, i % 2 ? C.stone : 0xaaa6b4); H.box(0, h / 2 - 0.6, front + 2.7 - i * 0.6, 12 + i * 0.4, h + 1.2, 0.64, { b: 0.04 }); }
  }
  stone(H, C.stoneDark, 'masonry'); H.us *= 0.5; H.box(0, GY / 2 - 1, (front - 8) / 2, 50, GY + 2, front + 8, { b: 0.1, ao: 0.3 });
  stone(H, C.stone); H.box(0, GY - 0.1, (front - 8) / 2, 50.6, 0.3, front + 8.6, { b: 0.06 });
  mat(H, 0x6a2c50, 'cloth', M.cloth); H.box(0, GY + 0.07, front / 2, 5.5, 0.04, front, { b: 0 });
  gold(H); for (const s of [-1, 1]) H.box(s * 2.6, GY + 0.1, front / 2, 0.12, 0.03, front, { b: 0 });
  for (const s of [-1, 1]) D.railing(H, s > 0 ? 7.5 : -24.5, s > 0 ? 24.5 : -7.5, GY, front - 0.4, 1.0);

  H.push(0, GY, 0, 0, 0, 0, GS);
  const WW = 8.6, WH = 12.6;
  // the great ring
  H.push(0, GC, 0);
  lacquer(H, C.red); annulus(H, GR - 0.1, GR + 0.85, 1.8, seg(72, 40));
  gold(H); H.push(0, 0, 0.92); annulus(H, GR + 0.22, GR + 0.48, 0.12, seg(72, 40)); H.pop();
  lacquer(H, C.ink); annulus(H, GR + 0.85, GR + 1.2, 1.3, seg(72, 40));
  for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; gold(H); H.ball(Math.cos(a) * (GR + 1.02), Math.sin(a) * (GR + 1.02), 0.68, 0.17, 0.17, 0.1, 6, 4); }
  // lattice crescents left by the parted round shutters
  wood(H, C.dark);
  for (const s of [-1, 1]) {
    const xi = GR - 1.9;
    for (let i = 0; i < 4; i++) { const x = xi + i * 0.5, hh = Math.sqrt(GR * GR - x * x); H.box(s * x, 0, 0, i ? 0.09 : 0.24, hh * 2, 0.16, { b: 0 }); }
    for (let j = -7; j <= 7; j++) { const y = j * 0.62, xo = Math.sqrt(Math.max(0, GR * GR - y * y)); if (xo > xi) H.box(s * (xo + xi) / 2, y, 0, xo - xi, 0.08, 0.12, { b: 0 }); }
  }
  H.pop();
  // open fretwork fills the spandrels so the night shows through
  wood(H, C.dark);
  const clear = (v) => (Math.abs(v) < GR + 1 ? Math.sqrt((GR + 1) ** 2 - v * v) : 0);
  for (let x = -WW + 0.7; x < WW; x += 0.7) { const c = clear(x); if (GC + c < WH) H.box(x, (GC + c + WH) / 2, 0, 0.12, WH - GC - c, 0.14, { b: 0 }); if (GC - c > 0.1) H.box(x, (GC - c) / 2, 0, 0.12, GC - c, 0.14, { b: 0 }); }
  for (let y = 0.7; y < WH; y += 0.7) { const c = clear(y - GC); for (const s of [-1, 1]) H.box(s * (c + WW) / 2, y, 0, WW - c, 0.12, 0.14, { b: 0 }); }
  for (const s of [-1, 1]) {
    D.column(H, s * WW, 0, 0.6, 0.8, WH + 0.4);
    D.column(H, s * WW, 0, -2.2, 0.65, WH + 0.4, C.redDark);
    lacquer(H, C.redDark); H.box(s * WW, WH - 1.5, -0.8, 0.6, 0.6, 4.5);
    H.push(s * 6.6, 10.9, 0.5); D.crest(H, Pn, art.crest, 1.15); H.pop();
    D.bracket(H, s * WW, WH - 0.6, 1.2, 2.0);
    // stone plinths cradling the ring
    stone(H, C.stone); H.box(s * 5.6, 0.6, 0, 4.4, 1.2, 2.6, { b: 0.1, ao: 0.3 });
    lacquer(H, C.redDark); H.box(s * 5.6, 1.3, 0, 4.0, 0.25, 2.3, { b: 0.05 });
  }
  lacquer(H, C.red); H.box(0, WH - 0.1, 0.6, WW * 2 + 7, 0.9, 0.8, { b: 0.08 });
  gold(H); for (const s of [-1, 1]) H.box(s * (WW + 3.2), WH - 0.1, 0.6, 0.6, 1.0, 0.9, { b: 0.05 });
  wood(H, C.dark); H.box(0, WH + 0.9, -0.8, WW * 2 + 4, 1.0, 5, { b: 0.1 });
  // sacred rope across the opening
  {
    const rope = sag([-5.2, GC + 3.4, 1.3], [5.2, GC + 3.4, 1.3], 1.1, 16);
    mat(H, C.straw, 'rope'); H.tube(rope, (t) => 0.1 + 0.26 * Math.sin(t * Math.PI), 8);
    for (let i = 2; i < 15; i += 3) {
      const [x, y, z] = rope[i];
      if (i % 2) { mat(H, C.straw, 'thatch'); H.cyl(x, y - 1.1, z, 0.25, 0.1, 0.9, 8, { b: 0, bottom: true }); }
      else { mat(H, 0xf4f0ff, 'plain', M.lit); H.swayFn = (px, py) => (y - py) * 0.08; for (let k = 0; k < 4; k++) H.rbox(x + (k % 2 ? 0.12 : -0.12), y - 0.45 - k * 0.34, z, 0.34, 0.4, 0.03, 0, 0, k % 2 ? 0.5 : -0.5, { b: 0 }); H.swayFn = null; }
    }
  }
  // one immense sweeping roof with a cusped gable over the ring
  const cs = D.roof(H, 0, WH + 1.2, -0.8, WW + 7, 5.6, 4.6, { lift: 2.2, th: 0.5, trim: true, ts: 2.4, ridge: 7 });
  for (const c of cs) if (c[2] > 0) D.chochin(H, Lm, c[0], c[1], c[2], 2.6, { col: 0xff7040, cord: 0.6, tall: 1.4 });
  {
    const gz = 4.6, gy = WH + 1.0, gw = 6.5, gh = 3.6;
    const prof = (u) => gy + gh * (0.5 + 0.5 * Math.cos(Math.min(1, Math.abs(u)) * Math.PI)) ** 0.8 + 0.5 * Math.abs(u) ** 4;
    const outline = []; for (let i = 0; i <= 24; i++) { const u = (i / 24) * 2 - 1; outline.push([u * gw, prof(u)]); }
    lacquer(H, C.redDark); H.extrude([[-gw * 0.8, gy - 0.4], [gw * 0.8, gy - 0.4], ...outline.slice().reverse().map(([x, y]) => [x * 0.85, y - 0.2])], gz - 4, gz - 0.3, { b: 0.05, back: false });
    mat(H, C.roof, 'plain', M.tile);
    H.grid(24, 2, (u, v) => { const s = u * 2 - 1; return [s * gw, prof(s) + 0.3, gz + 0.6 - v * 7]; }, { su: 6, sv: 3, n: (p, n) => (n[1] < 0 ? n.map((q) => -q) : n) });
    gold(H); H.sweep(outline.map(([x, y]) => [x, y + 0.15, gz + 0.6]), [[-0.3, -0.3], [0.3, -0.3], [0.3, 0.3], [-0.3, 0.3]]);
    lacquer(H, C.red); H.sweep(outline.map(([x, y]) => [x * 0.97, y - 0.35, gz + 0.3]), [[-0.25, -0.25], [0.25, -0.25], [0.25, 0.25], [-0.25, 0.25]]);
    H.push(0, gy + 1.2, gz - 0.1); D.crest(H, Pn, art.crest, 1.2); H.pop();
  }

  // side wings
  for (const s of [-1, 1]) {
    H.push(s * (WW + 6.6), 0, -1.5);
    mat(H, C.plaster, 'plaster'); H.box(0, 3.6, -1.5, 11, 7.2, 4, { b: 0.05 });
    mat(H, C.timber, 'planks'); H.box(0, 0.5, 0.55, 11.1, 1.0, 0.2);
    for (let i = 0; i < 5; i++) D.shoji(H, Pn, [art.shoji, art.figures[s > 0 ? 1 : 3], art.bamboo, art.figures[s > 0 ? 2 : 0], art.shoji][i], -4.2 + i * 2.1, 1.0, 0.6, 2.1, 4.2, { flip: s < 0 });
    D.shoji(H, Pn, art.ranma, 0, 5.5, 0.6, 10.5, 1.3, { kick: 0 });
    wood(H, C.dark); H.box(0, 5.35, 0.65, 11.2, 0.35, 0.4);
    D.column(H, s * 5.5, 0, 1.0, 0.5, 7.6); D.column(H, -s * 5.5, 0, 1.0, 0.45, 7.6);
    D.roof(H, 0, 7.3, -0.8, 7.6, 4.4, 2.8, { lift: 1.2, th: 0.35, trim: true });
    D.chochin(H, Lm, s * 3.2, 7.1, 2.8, 2.8, { col: 0xff6a40, cord: 0.2, tall: 1.5, light: 1.2 });
    Lm.add(H, 0, 3, 3, { halo: 0, r: 10, i: 0.9 });
    H.push(-s * 1.5, 0, 4.6); D.taiko(H, Pn, art.drum, 1.4); H.pop();
    H.pop();
    H.push(s * 8.6, 0, front - 2.4); D.censer(H, Lm, 1.3); H.pop();
    H.push(s * 12.5, 0, front + 0.6); D.nobori(H, Pn, art.banners[1], 8, 1.6); H.pop();
  }
  H.pop();
  // watchtowers close off both ends of the terrace
  for (const s of [-1, 1]) {
    H.push(s * 21.3, GY - 1.3, -2.5, -s * 0.2); D.pagoda(H, Lm, { tiers: 3, w: 2.6, h: 3.2, simple: false, lit: 1.1 }); H.pop();
    Lm.add(H, s * 21, 5, 4, { halo: 0, r: 10, i: 0.8 });
    H.push(s * 19, GY, front - 2); D.nobori(H, Pn, art.banners[0], 8, 1.6); H.pop();
    H.push(s * 22.8, GY, front - 3); D.brazier(H, Lm, 1.3, 0xb060ff); H.pop();
  }
  const gateC = w3(H, 0, GY + GC * GS, 0);
  for (const [x, w] of [[-2.5, 3], [1.5, 4], [3.5, 2]]) fx.beam(w3(H, x, GY + GC * GS + 1.5, -6), w3(H, x * 1.6, -1, 26), w, w * 1.6, [0.45, 0.55, 1.0], 0.13);
  Lm.list.push({ x: gateC[0], y: 4, z: gateC[2], r: 16, c: 0x8090ff, i: 0.5 });
  // vapour curling out through the gate
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) fx.wisp([w3(H, s * 3, 1.5 + i, -10), w3(H, s * 4.5, 2 + i, 0), w3(H, s * (8 + i * 3), 1.8, 8), w3(H, s * (12 + i * 4), 1.2 + i, 16), w3(H, s * 18, 0.8, 20)], 1.3, VENOM2, 0.5);
  H.pop();

  // ---------- galleries ----------
  // Bays around the ring; the stretch behind the gate stays open to the moon.
  const OPEN = 0.66, BAYS = 11, span = (TAU - OPEN * 2) / BAYS, bw = 2 * GAL * Math.tan(span / 2);
  const kinds = ['train', 'garden', 'hall', 'shrine', 'entry', 'hall', 'garden', 'train', 'shrine', 'garden', 'hall'];
  kinds.forEach((kind, bi) => {
    const a = OPEN + (bi + 0.5) * span, w = bw + 0.6;
    place(K, a, GAL);
    if (kind === 'garden') {
      // low plastered wall with a tiled cap, trees rising behind
      stone(K, C.stoneDark, 'masonry'); K.us *= 0.6; K.box(0, -0.2, -3, w + 1, 2, 3, { b: 0.1 });
      mat(K, C.plaster, 'plaster'); K.box(0, 2.4, -3.5, w + 1, 3.4, 0.8, { b: 0.05, ao: 0.3 });
      mat(K, C.timber, 'planks'); K.box(0, 1.4, -3.05, w + 1, 1.2, 0.15, { b: 0 });
      D.roof(K, 0, 4.1, -3.5, w / 2 + 0.8, 1.5, 1.0, { lift: 0.3, simple: true, ridge: w / 2 });
      wood(K, C.dark);
      for (let i = -2; i <= 2; i++) K.box(i * w / 4.4, 2.4, -3.05, 0.35, 3.4, 0.3, { b: 0.03 });
      K.box(0, 3.95, -3.05, w + 1, 0.3, 0.3, { b: 0 });
      for (const o of [-1.5, -0.5, 0.5, 1.5]) {
        K.push(o * w / 4.4, 3.0, -3.05); wood(K, C.dark); annulus(K, 0.62, 0.8, 0.25, 20); mat(K, C.lamp, 'plain', M.paper, 0.8); K.extrude(circlePts(0.65, 20), -0.1, 0.02, { b: 0, back: false });
        wood(K, C.dark); for (const x of [-0.3, 0, 0.3]) K.box(x, 0, 0.06, 0.07, 1.3 - Math.abs(x), 0.06, { b: 0 }); K.pop();
      }
      Lm.add(K, 0, 3, -1, { halo: 0, r: 8, i: 0.6 });
      const p = w3(K, -3, 0, -8), q = w3(K, 4, 0, -7), inward = Math.atan2(-p[2], -p[0]);
      if (bi % 2) G.maple(p[0], 0, p[2], 1.5, inward); else G.pine(p[0], 0, p[2], 1.7, inward);
      G.bamboo(q[0], 0, q[2], 9, 13, 2.4);
      for (let i = 0; i < 4; i++) { const b = w3(K, -w / 2 + 2 + i * (w - 4) / 3, 0.6, -2); G.shrub(b[0], b[1], b[2], rnd(0.9, 1.3), i % 2 ? 1 : 4); }
      K.pop(); return;
    }
    const y0 = 0.9, hh = 5.2, dep = 5;
    stone(K, C.stoneDark, 'masonry'); K.us *= 0.6; K.box(0, -0.4, -dep / 2, w + 0.8, 2.2, dep + 0.6, { b: 0.08, ao: 0.3 });
    mat(K, C.deck, 'planks'); K.box(0, y0 - 0.1, -dep / 2 + 0.6, w + 0.6, 0.3, dep + 1.8, { b: 0.04 });
    mat(K, C.plaster, 'plaster'); K.box(0, y0 + hh / 2, -dep, w + 1.5, hh + 0.4, 0.5, { b: 0 });
    for (const s of [-1, 1]) {
      mat(K, C.timber, 'planks'); K.box(s * w / 2, y0 + hh / 2, -dep / 2 - 1, 0.5, hh, dep - 1.5, { b: 0 });
      K.push(s * (w / 2 + 0.3), 0, -dep / 2 - 1, s * Math.PI / 2); D.shoji(K, Pn, art.shoji, 0, y0 + 1.2, 0, 2.2, 2.6, { kick: 0, gain: 0.7 }); K.pop();
    }
    const nb = 3, pw = w / nb;
    for (let i = 0; i <= nb; i++) { D.column(K, -w / 2 + i * pw, y0, 0.6, 0.32, hh); D.bracket(K, -w / 2 + i * pw, y0 + hh - 0.5, 0.7, 1); }
    wood(K, C.dark); K.box(0, y0 + hh - 0.1, 0.6, w + 1, 0.6, 0.5, { b: 0.05 }); K.box(0, y0 + hh - 1.3, 0.6, w, 0.25, 0.3, { b: 0.03 });
    K.box(0, y0 + hh + 0.2, -dep / 2, w + 1, 0.3, dep + 2, { b: 0 });
    const open = kind !== 'hall';
    for (let i = 0; i < nb; i++) {
      const cx = -w / 2 + (i + 0.5) * pw;
      D.shoji(K, Pn, art.ranma, cx, y0 + hh - 1.15, 0.6, pw - 0.6, 0.75, { kick: 0, gain: 0.8 });
      if (!open || i !== 1) {
        const zz = open ? -1.6 : -1.2;
        for (let k = 0; k < 2; k++) {
          const pick = (bi * 7 + i * 3 + k) % 9, rect = pick < 4 ? art.figures[pick] : pick === 4 ? art.bamboo : pick === 5 ? art.violet : pick === 6 ? art.cool : art.shoji;
          D.shoji(K, Pn, rect, cx + (k - 0.5) * pw / 2, y0, zz + k * 0.1, pw / 2, hh - 0.6, { flip: k === 1, gain: pick === 6 ? 0.6 : 0.95 });
        }
      }
      if (i !== 1 || open) D.chochin(K, Lm, cx, y0 + hh - 1.4, 1.5, 1.5, { col: kind === 'shrine' ? 0xc080ff : i === 1 ? 0xff7040 : C.lamp, cord: 0.2, tall: 1.2 });
    }
    wood(K, C.dark); K.box(0, y0 + hh - 0.4, -1.2, w, 0.5, 0.4, { b: 0 });
    Lm.add(K, 0, 3, 2.5, { halo: 0, r: 11, i: 1.0, c: kind === 'shrine' ? C.venom : C.lamp });
    const tall = kind === 'entry' || kind === 'shrine';
    const rc = D.roof(K, 0, y0 + hh + 0.2, -dep / 2 + 0.3, w / 2 + 1.8, dep / 2 + 3.2, tall ? 2.4 : 3.4, { lift: 1.0, th: 0.32, top: tall ? 3 : 0, ridge: tall ? 2 : undefined, simple: Math.abs(Math.sin(a / 2)) > 0.8 && Q < 1 });
    if (tall) {
      for (const c of rc) if (c[2] > 0) D.chochin(K, Lm, c[0], c[1], c[2], 1.6, { col: 0xff7040, cord: 0.4 });
      lacquer(K, C.redDark); K.box(0, y0 + hh + 3.4, -dep / 2 + 0.3, 9, 3, 3.4, { b: 0.05 });
      for (let i = -2; i <= 2; i++) D.shoji(K, Pn, kind === 'shrine' ? art.violet : art.shoji, i * 1.75, y0 + hh + 2.6, -dep / 2 + 2.05, 1.6, 1.9, { kick: 0 });
      D.roof(K, 0, y0 + hh + 4.8, -dep / 2 + 0.3, 7, 4.2, 3.6, { lift: 1.2, th: 0.32, trim: true });
    }
    const back = -dep + 0.3;
    if (open) {
      if (kind === 'train') {
        // a row of hanging scrolls
        mat(K, 0x8a7a70, 'plaster'); K.box(0, y0 + 2.4, back - 0.02, pw + 0.4, 4.4, 0.05, { b: 0 });
        for (let i = -1; i <= 1; i++) {
          const x = i * pw * 0.3;
          Pn.quad(K, art.scrolls[(bi + i + 4) % 4], x, y0 + 2.5, back + 0.06, 1.3, 3.0, { lit: 0.5 });
          wood(K, C.dark); for (const y of [1.0, 4.0]) K.rod([x - 0.75, y0 + y, back + 0.08], [x + 0.75, y0 + y, back + 0.08], 0.06, 0.06, 6);
        }
      } else {
        Pn.quad(K, art.screen[bi % 2], 0, y0 + 2.3, back, pw + 0.4, 3.4, { lit: 0.55, flip: bi % 3 === 0 });
        wood(K, C.dark); K.box(0, y0 + 4.1, back, pw + 0.8, 0.2, 0.2); K.box(0, y0 + 0.5, back, pw + 0.8, 0.2, 0.2);
      }
      Lm.add(K, 0, 3, back + 2, { halo: 0, r: 6, i: 1.2 });
      for (const s of [-1, 1]) { K.push(s * (pw / 2 - 0.5), y0, back + 1.2); D.andon(K, Lm, 1.3, C.lamp, 0.5); K.pop(); }
    }
    if (kind === 'train') {
      K.push(-1.2, y0, -2.6, 0.3); D.dummy(K, 1.15); K.pop();
      K.push(1.3, y0, -3.2, -0.3); D.dummy(K, 1.15); K.pop();
      K.push(-pw, y0, 0.2); D.rack(K, 3); K.pop();
      K.push(pw, y0, 0.0, -0.2); D.target(K); K.pop();
    } else if (kind === 'shrine') {
      lacquer(K, C.redDark); K.box(0, y0 + 0.5, back + 0.9, 3.6, 1.0, 1.2, { b: 0.05 });
      gold(K); K.box(0, y0 + 1.03, back + 0.9, 3.8, 0.1, 1.4, { b: 0.02 });
      K.push(0, y0 + 2.5, back + 0.6); D.crest(K, Pn, art.crest, 1.1); K.pop();
      for (const s of [-1, 1]) { D.jar(K, s * 1.2, y0 + 1.08, back + 0.9, 0.8, 0x7a40b0); K.push(s * pw, y0, 0.1); D.taiko(K, Pn, art.drum, 0.9); K.pop(); }
      Pn.quad(K, art.noren, 0, y0 + hh - 2.1, 0.8, pw - 0.6, 1.4, { sway: 0.15, lit: 0.3 });
    } else if (kind === 'entry') {
      Pn.quad(K, art.noren, 0, y0 + hh - 2.2, 0.8, pw - 0.6, 1.6, { sway: 0.18, lit: 0.3 });
      for (let i = 0; i < 3; i++) { wood(K, C.light); K.box(0, y0 - 0.35 - i * 0.3, 1.9 + i * 0.5, pw, 0.3, 0.6, { b: 0.03 }); }
      for (const s of [-1, 1]) { K.push(s * pw, y0, 0.1); D.rack(K, 2.6); K.pop(); }
    } else {
      D.railing(K, -w / 2 + 0.4, w / 2 - 0.4, y0, 1.2, 0.9);
      D.barrel(K, -pw, y0, 0.0); D.barrel(K, -pw + 1.1, y0, 0.2, 0.8); D.jar(K, pw, y0, 0.1, 1.1); D.jar(K, pw - 1.1, y0, 0.3, 0.8, 0x3a6a70);
    }
    // banner hung from the eave between bays
    if (bi % 2 === 0) Pn.quad(K, art.banners[bi % 3], -w / 2, y0 + hh - 2.6, 1.3, 1.5, 4.6, { sway: 0.12, lit: 0.2 });
    K.pop();
  });

  // ---------- islets in the pond ----------
  const isles = [];
  const isle = (a, r, rad) => {
    const [x, , z] = ring(a, r); isles.push([x, z, rad]);
    stone(N, C.stoneDark); N.lathe(x, WY - 0.5, z, [[rad * 1.1, 0, 0.6], [rad, 0.6], [rad * 0.85, 0.85]], 12);
    mat(N, 0x3e6a5a, 'soil'); N.lathe(x, WY + 0.3, z, [[rad * 0.9, 0], [rad * 0.5, 0.25], [0, 0.32]], 12);
    for (let i = 0; i < 5; i++) { const t = (i / 5) * TAU + a; plant('rock', [x + Math.cos(t) * rad * 0.95, WY - 0.1, z + Math.sin(t) * rad * 0.95], rnd(0.7, 1.2), i % 2, 0xa0a0d0); }
    return [x, WY + 0.5, z];
  };
  const onIsle = (p, a, fn) => { N.push(p[0], p[1], p[2], faceIn(a)); fn(); N.pop(); };
  [[0.95, 'tree'], [1.45, 'censer'], [1.95, 'train'], [2.5, 'toro'], [3.14, 'none'], [3.75, 'toro'], [4.3, 'censer'], [4.8, 'train'], [5.33, 'tree']].forEach(([a, k], i) => {
    if (k === 'none') return;
    const p = isle(a, k === 'tree' ? 24.6 : 24, k === 'tree' ? 2.2 : 1.9);
    if (k === 'tree') { G.maple(p[0], p[1], p[2], 0.9, Math.atan2(-p[2], -p[0]) + (i ? -1.9 : 1.9), { lean: 0.6 }); onIsle(p, a, () => { N.push(1.2, 0, 0.8); D.toro(N, Lm, 0.8); N.pop(); }); }
    if (k === 'censer') onIsle(p, a, () => D.censer(N, Lm, 0.95));
    if (k === 'toro') onIsle(p, a, () => { D.toro(N, Lm, 1.4); N.push(-1.3, 0, -0.3); D.nobori(N, Pn, art.banners[i % 3], 7.5, 1.5); N.pop(); });
    if (k === 'train') onIsle(p, a, () => {
      N.push(-0.6, 0, 0, 0.3); D.dummy(N, 1.2); N.pop(); N.push(0.8, 0, -0.3); D.makiwara(N, 1.2); N.pop(); N.push(0.6, 0, 1.0); D.andon(N, Lm, 1.1); N.pop();
    });
    G.fern(p[0] + 0.9, p[1], p[2] + 0.5, 1.1);
  });
  // floating lanterns drifting on the pond, low enough to pass under every camera
  for (let i = 0, n = count(26, 12); i < n; i++) {
    const a = rnd(0.3, TAU - 0.3), r = rnd(19.3, 25.5), [x, , z] = ring(a, r);
    if (isles.some(([ix, iz, ir]) => Math.hypot(ix - x, iz - z) < ir + 0.8)) continue;
    const col = i % 4 === 0 ? 0xc080ff : C.lamp;
    N.push(x, WY, z, R() * 3); N.sway = 0.04; N.phase = R();
    wood(N, C.dark); N.box(0, 0.05, 0, 0.7, 0.12, 0.7, { b: 0 });
    mat(N, col, 'plain', M.paper); N.box(0, 0.33, 0, 0.42, 0.44, 0.42, { b: 0 });
    wood(N, C.dark); N.box(0, 0.57, 0, 0.5, 0.05, 0.5, { b: 0 });
    N.sway = 0; N.phase = 0;
    Lm.add(N, 0, 0.4, 0, { c: col, halo: 1.1, k: 0.3, r: 3, i: 0.5 });
    N.pop();
  }

  // lantern strings strung across the mouths of the garden bays
  kinds.forEach((kind, bi) => {
    if (kind !== 'garden') return;
    place(K, OPEN + (bi + 0.5) * span, GAL);
    D.lanternString(K, Lm, [-bw / 2, 6.2, 1.5], [bw / 2, 6.2, 1.5], 1.6, 7, 1.2, [C.lamp, 0xff7040, 0xc890ff]);
    K.pop();
  });

  // ---------- beyond the walls ----------
  const toward = (x, z, al, sd) => { const [tx, tz] = at(al, sd); return Math.atan2(tz - z, tx - x); };
  for (const s of [-1, 1]) {
    const [x, z] = at(GATE + 14, s * 27), inward = toward(x, z, GATE + 12, 0);
    if (s < 0) G.pine(x, 0, z, 2.4, inward, { lean: 1.1, pads: 7 }); else G.maple(x, 0, z, 2.2, inward, { lean: 0.9, pads: 7 });
    const [bx, bz] = at(GATE + 14, s * 17); G.bamboo(bx, 0, bz, 10, 16, 3);
    for (let i = 0; i < 4; i++) { const [wx, wz] = at(GATE - 11 + i * 4, s * 26.5); G.shrub(wx, 0, wz, 1.8, i % 2 ? 4 : 1); }
    // close the gap between the terrace and the first gallery with a covered walk and groves
    const [ax, az] = at(GATE - 6, s * 25), [cx, , cz] = ring(s * (OPEN + 0.02), GAL + 3);
    const L2 = Math.hypot(cx - ax, cz - az);
    K.push((ax + cx) / 2, 0, (az + cz) / 2, Math.atan2(-(cz - az), cx - ax));
    stone(K, C.stoneDark, 'masonry'); K.us *= 0.6; K.box(0, -0.3, 0, L2 + 2, 2.4, 3, { b: 0.1 });
    mat(K, C.plaster, 'plaster'); K.box(0, 2.8, 0, L2 + 2, 4, 1, { b: 0.05, ao: 0.3 });
    mat(K, C.timber, 'planks'); K.box(0, 1.6, 0, L2 + 2, 1.4, 1.2, { b: 0 });
    const nw = Math.max(2, Math.round(L2 / 3.5));
    for (const fz of [1, -1]) {
      K.push(0, 0, 0, fz > 0 ? 0 : Math.PI);
      for (let i = 0; i < nw; i++) { const x = ((i + 0.5) / nw - 0.5) * L2; D.shoji(K, Pn, i % 2 ? art.bamboo : art.shoji, x, 2.5, 0.55, L2 / nw - 1.2, 1.8, { kick: 0, gain: 0.8 }); wood(K, C.dark); K.box(x + L2 / nw / 2, 2.8, 0.55, 0.35, 4, 0.3, { b: 0 }); }
      K.pop();
    }
    D.roof(K, 0, 4.8, 0, L2 / 2 + 1.5, 2, 1.3, { lift: 0.4, simple: true, ridge: L2 / 2 });
    Lm.add(K, 0, 3, 0, { halo: 0, r: 10, i: 0.7 });
    K.pop();
    for (let i = 0; i < 3; i++) { const [gx, gz] = at(GATE - 8 + i * 9, s * (32 + i * 3)); G.bamboo(gx, 0, gz, 8, 14 + i * 2, 3); }
    const [mx, mz] = at(GATE + 22, s * 40); G.pine(mx, 0, mz, 2.6, toward(mx, mz, GATE + 10, 0), { far: true });
  }
  H.push(...at3(GATE, GY), YAW, 0, 0, GS);
  const [fx0, fz0] = at(-1);
  for (const s of [-1, 1]) G.wisteria(w3(H, s * 10.5, 7.4, 2.2), w3(H, s * 16, 7.5, 2.2), count(10, 5), 2.2, [fx0, 0, fz0]);
  H.pop();

  F.push(...at3(150, 4, 75), YAW + 0.3); D.pagoda(F, Lm, { tiers: 5, w: 7, h: 6, lit: 0.9 }); F.pop();
  F.push(...at3(120, 0, -80), YAW - 0.4); D.pagoda(F, Lm, { tiers: 3, w: 6, h: 5.5, lit: 0.8 }); F.pop();
  F.push(...at3(-90, 2, 60), YAW + 2.4); D.pagoda(F, Lm, { tiers: 4, w: 6, h: 5.5, lit: 0.8 }); F.pop();
  // a lone torii standing in the lake beyond the gate
  F.push(...at3(95, WY - 1, -9), YAW); D.torii(F, 5, 8, 1.6); F.pop();
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { F.push(...at3(54 + i * 8, WY, s * (8 + i * 1.5))); D.toro(F, Lm, 1.6, C.lamp, 0); F.pop(); }

  // wooded hills
  const hill = (x, z) => {
    const [al, sd] = toFrame(x, z), r = Math.hypot(x, z);
    const valley = al > 20 ? smooth(16, 55, Math.abs(sd) - (al - 30) * 0.25) : 1;
    const bank = al > 20 ? smooth(26, 34, Math.abs(sd)) * (1 - smooth(50, 70, al)) : 0;
    const base = smooth(33, 40, r) * 1.2 + smooth(45, 160, r) * (14 + 30 * fbm(x * 0.012 + 3, z * 0.012, 3));
    return lerp(-1.5, Math.max(base, 0.3), al > 20 ? Math.max(valley, bank, smooth(200, 320, al) * 0.5) : 1) - (r < 33 ? 2 : 0);
  };
  mat(F, 0x2c3a58, 'soil'); F.us *= 0.1;
  F.grid(seg(96, 48), 14, (u, v) => { const a = u * TAU, r = 31 + (v * v) * 330, x = Math.cos(a) * r, z = Math.sin(a) * r; return [x, hill(x, z), z, 0.8 + v * 0.3]; }, { su: 200, sv: 200, n: (p, n) => (n[1] < 0 ? n.map((q) => -q) : n) });
  for (let i = 0, n = count(70, 30); i < n; i++) {
    const a = rnd(0, TAU), r = rnd(42, 120), [x, , z] = ring(a, r), [al, sd] = toFrame(x, z);
    if (al > 20 && Math.abs(sd) < 34 + (al - 30) * 0.3) continue;
    plant('pine', [x, hill(x, z) - 0.5, z], rnd(1.4, 2.4), i % 2, 0x7088c0);
  }

  // ---------- sky ----------
  // The moon hangs low behind the gate, seen through the great circle from the idle camera.
  const eye = V(5.5, 2.0, 9.5), aim = V(...gateC).add(V(0, 0.8, 0)), moonDir = aim.clone().sub(eye).normalize(), moon0 = moonDir.clone(), moonT = V();
  // Near the usual viewpoints the moon follows the lens a little so it stays framed by the gate.
  const trackMoon = (cam) => {
    if (!cam) return;
    moonT.subVectors(aim, cam.position).normalize();
    const k = smooth(0.3, 0.12, moonT.angleTo(moon0));
    moonDir.lerpVectors(moon0, moonT, k).normalize();
  };
  S.add(skyDome(/* glsl */`
    float h = max(d.y, 0.);
    c = mix(${gl(0x5a4c9c)}, ${gl(0x1c2464)}, smoothstep(0., .28, h));
    c = mix(c, ${gl(0x080c2c)}, smoothstep(.2, .8, h));
    float m = max(dot(d, uMoon), 0.);
    c += vec3(.25,.3,.7)*pow(m, 12.)*.6 + vec3(.3,.35,.8)*pow(m, 60.)*.5;
    c += vec3(.9,.9,1.2)*(stars(d, 90., .12)*1.6 + stars(d, 180., .1))*smoothstep(.05,.3,h)*(1.-pow(m,8.));
    // milky band
    float mq = dot(d, normalize(vec3(.6,.5,.6)))*4., mb = exp(-mq*mq);
    vec2 su = d.xz/(h+.25);
    float neb = texture2D(uNoise, su*.35).r;
    c += vec3(.12,.08,.25)*mb*smoothstep(.35,.8,neb)*smoothstep(.1,.4,h);
    // moon
    vec3 mx = normalize(cross(vec3(0.,1.,0.), uMoon)), my = cross(uMoon, mx);
    vec2 mp = vec2(dot(d,mx), dot(d,my))/.085;
    float mr = length(mp);
    if (m > 0.) {
      float mare = smoothstep(.45,.7,texture2D(uNoise, mp*.3+.3).r)*.22 + smoothstep(.55,.9,texture2D(uNoise, mp*.7).b)*.1;
      vec3 mc = mix(vec3(2.1,1.9,1.55), vec3(1.5,1.35,1.5), smoothstep(-.4,1.1,dot(mp,vec2(.6,-.7))))*(1.-mare);
      c = mix(c, mc, 1.-smoothstep(.97,1.,mr));
      c += vec3(.5,.55,1.)*exp(-max(mr-1.,0.)*2.2)*.35*step(1.,mr);
    }
    // long stylized cloud bands
    float az = atan(d.z, d.x);
    vec2 cu = vec2(az*.6 + uTime*.004, h*5.);
    float cl = texture2D(uNoise, cu*vec2(.8,.5)).g*.7 + texture2D(uNoise, cu*vec2(2.,1.3)).r*.3;
    float band1 = smoothstep(.03,.1,h)*(1.-smoothstep(.16,.34,h));
    float cov = smoothstep(.56,.62,cl)*band1*(1.-.85*smoothstep(.97,.995,m)*step(-.5,mp.y));
    float rimc = smoothstep(.56,.6,cl)-smoothstep(.6,.68,cl);
    vec3 cc = mix(${gl(0x2a2c68)}, ${gl(0x6a64b0)}, smoothstep(.55,.8,cl)) + vec3(.6,.6,1.)*(rimc*.5+.25)*pow(m,6.);
    c = mix(c, cc, cov*.85);
    c = mix(c, uFogCol, 1.-smoothstep(-.02,.06,d.y));
  `, { uMoon: { value: moonDir } }, 'uniform vec3 uMoon;'));
  S.add(ridges(moonDir));

  // ---------- mist and life ----------
  for (let i = 0, n = count(40, 18); i < n; i++) {
    const a = (i / n) * TAU + rnd(-0.08, 0.08), r = rnd(20.5, 26.5), big = 0.5 + 0.5 * Math.sin(a * 5 + 1);
    fx.mist(ring(a, r, 0.2 + big * 0.8), rnd(4, 7.5), 0.8 + big * 1.5, i % 3 ? VENOM : VENOM2, 0.22 + big * 0.35, 2.5);
  }
  for (let i = 0, n = count(12, 6); i < n; i++) {
    const a = 0.5 + (i / n) * (TAU - 1), r = rnd(20, 24), pts = [];
    for (let k = 0; k <= 6; k++) pts.push(ring(a + k * 0.07, r + Math.sin(k * 1.3 + i) * 1.5, 0.4 + k * 0.25 + Math.sin(k * 2 + i) * 0.3));
    fx.wisp(pts, rnd(0.7, 1.2), VENOM2, 0.55, rnd(0.7, 1.3));
  }
  for (const [x, z] of isles.filter((_, i) => i === 1 || i === 5)) for (let j = 0; j < 2; j++) {
    const pts = []; for (let k = 0; k <= 10; k++) { const t = k / 10, a = t * 7 + j * 3.1; pts.push([x + Math.cos(a) * (0.6 + t * 1.6), 2.2 + t * 8, z + Math.sin(a) * (0.6 + t * 1.6)]); }
    fx.wisp(pts, 0.8, [0.55, 0.26, 0.9], 0.45, 1.6);
  }
  for (let i = 0; i < 14; i++) fx.mist(at3(rnd(40, 110), rnd(0.5, 3), rnd(-30, 30)), rnd(10, 18), rnd(2.5, 4.5), [0.3, 0.16, 0.6], 0.5, 4);
  for (let i = 0; i < 16; i++) fx.mist(ring((i / 16) * TAU, rnd(60, 90), rnd(6, 12)), 26, 7, [0.16, 0.14, 0.4], 0.5, 5);
  for (let i = 0; i < 8; i++) fx.motes(ring((i / 8) * TAU + 0.4, 22, 0), 14, { spread: 6, rise: 7, r: 0.07, c: 0xc890ff, k: 2.5, speed: 0.08, swirl: 1 });
  for (let i = 0; i < 6; i++) fx.flies(ring(0.9 + i * 0.9, 24, 2.5), 6, 5, 0xd8ff90, 2.2, 0.1);
  for (let i = 0; i < 5; i++) fx.bubbles(ring(1.2 + i * 1.0, 21.5, WY), 6, { spread: 2.5, rise: 2.5, r: 0.14, c: 0xc070ff, speed: 0.18 });

  // ---------- assemble ----------
  const L = makeLight({ lamps: Lm.list, half: 60, key: [0.62, 16, 30], reach: 6, bounce: [0.10, 0.03, 0.2, 4], bounceY: WY, haze: [50, 0.006, 0.6], hazeCol: [0.06, 0.06, 0.2], env: [0.25, 0.28, 0.6], envLo: [0.05, 0.05, 0.14] });
  const refl = makeMirror(0);
  const fg = new THREE.CircleGeometry(HALF / Math.cos(TAU / 16), 8, TAU / 16).rotateX(-Math.PI / 2);
  // CircleGeometry starts on +X; turn it so its flats match the frame
  fg.rotateY(BEAR);
  const floor = new THREE.Mesh(fg, dojoFloor(L, refl, HALF)); floor.receiveShadow = true; floor.name = 'dojo-floor';
  S.add(floor); attachMirror(refl, floor);
  const pond = new THREE.Mesh(new THREE.CircleGeometry(400, 48).rotateX(-Math.PI / 2).translate(0, WY, 0), pondMat(L, refl, moonDir));
  pond.userData.noReflect = true; pond.name = 'dojo-pond'; S.add(pond);

  const sm = surfMat(L, 'dojo');
  S.add(kitMesh(K, sm, { name: 'dojo-galleries', receive: false }), kitMesh(N, sm, { name: 'dojo-isles', receive: false }));
  S.add(kitMesh(H, surfMat(L, 'dojo', { lift: 0.85 }), { name: 'dojo-gate', receive: false }));
  S.add(kitMesh(F, sm, { name: 'dojo-far', receive: false, reflect: false }));
  S.add(Pn.build(L, art.A, 'dojo'), ...G.build(), fx.build(L), petals(110, [0xe05a78, 0xf0a0c0, 0xb080f0], { span: 56, top: 14 }));
  const nature = createNature(plants, { arena: true }); nature.object.traverse((o) => { o.castShadow = false; if (/pine/.test(o.name)) o.userData.noReflect = true; }); S.add(nature.object);

  A.focus = V(...gateC);
  A.camLimit = 20;
  A.floorAt = () => 0;
  A.dust = meta.dust;
  A.vfxLook = { calm: 0.15, dimK: 0.7 };
  A.intro = { pos: [at3(6, 3.2, -3), at3(0, 6, 6), at3(-8, 5.5, 13), [8.5, 2.8, 11]], look: [gateC, at3(26, 6, 0), [-3, 2, -8], [-0.5, 1.3, -1.5]] };
  drive(A, L, { refl, tick: (dt, t, cam) => { trackMoon(cam); nature.update(dt, t, cam); } });
  return true;
}

function pondMat(L, refl, moonDir) {
  return floorMat(L, 'dojo-pond', {
    refl, uniforms: { uMoon: { value: moonDir } }, fhead: 'uniform vec3 uMoon;',
    outc: /* glsl */`
      vec2 p = vHdW.xz, q = frame(p);
      vec3 toC = cameraPosition-vHdW; float dist = length(toC); vec3 V = toC/max(dist,1e-4);
      vec4 a = texture2D(uNoise, p*.08+vec2(.01,.006)*uTime), b = texture2D(uNoise, p*.21-vec2(.012,-.009)*uTime);
      vec2 sl = (a.rg-.5)+(b.gr-.5)*.6;
      float pu = pulseAt(p);
      vec3 N = normalize(vec3(sl.x*.12, 1., sl.y*.12));
      float fres = .08+.92*pow(1.-max(dot(N,V),0.), 5.);
      vec3 R = reflect(-V, N);
      float md = max(dot(R,uMoon),0.);
      vec3 fb = mix(uEnvLo, uEnv, .5) + vec3(1.2,1.2,1.5)*smoothstep(.985,.995,md);
      vec3 rc = mirror(sl*vec2(.02,.05), 1., fb);
      vec3 deep = vec3(.012,.012,.05) + lamps(vHdW)*.12;
      vec3 col = mix(deep, rc*vec3(.8,.8,1.), clamp(fres,.1,.85));
      // violet vapour lying on the water
      vec2 aq = abs(q); float od = max(max(aq.x,aq.y),(aq.x+aq.y)*.70711) - ${f(HALF)};
      float v1 = texture2D(uNoise, p*.035+uWind.xy*uTime*.006).r, v2 = texture2D(uNoise, p*.09-uWind.yx*uTime*.01).g;
      float vap = smoothstep(.42,.85,v1*.65+v2*.45)*(.3+.7*smoothstep(0.,7.,od));
      col += vec3(.2,.05,.42)*vap*(1.-smoothstep(40.,120.,dist)*.6);
      col += vec3(.3,.1,.6)*(1.-smoothstep(0.,1.2,od))*.35 + vec3(.4,.2,.8)*pu*.4;
      col += vec3(.8,.8,1.2)*smoothstep(.9,.97,b.b*a.r*1.6)*.15;
      outgoingLight = hazeAt(col + wExtra*.1, vHdW);`,
  });
}

/** Layered ink-wash mountain ranges. */
function ridges(moonDir) {
  const pos = [], uv = [], idx = [], n = 160;
  [[700, 150, 0.75], [520, 110, 0.5], [380, 70, 0.25]].forEach(([r, h, k], li) => {
    const o = pos.length / 3;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r;
      const toward = Math.max(0, (x * moonDir.x + z * moonDir.z) / r);
      const dip = 1 - 0.75 * smooth(0.86, 0.99, toward); // keep the moon clear
      const nz = fbm(Math.cos(a) * 3 + li * 9, Math.sin(a) * 3, 4), pk = Math.pow(Math.abs(Math.sin(a * (5 + li * 2) + li)), 3);
      const y = h * (0.35 + nz * 0.9 + pk * 0.5) * dip;
      pos.push(x, -20, z, x, y, z); uv.push(i / n, 0, k, i / n, 1, k);
      if (i) { const b = o + (i - 1) * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
    }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aR', new THREE.Float32BufferAttribute(uv, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, shader({
    side: THREE.DoubleSide, uniforms: { uMoon: { value: moonDir } },
    vertexShader: 'attribute vec3 aR; varying vec3 vR; varying vec3 vW; void main(){ vR=aR; vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform vec3 uMoon; varying vec3 vR; varying vec3 vW; void main(){
      float n = texture2D(uNoise, vec2(vR.x*12., vR.y*.6+vR.z)).r;
      vec3 c = mix(${gl(0x141838)}, ${gl(0x4a4890)}, vR.z);
      c = mix(c*1.5+uFogCol*.4, c, smoothstep(.1,.8,vR.y+(n-.5)*.5));
      float m = pow(max(dot(normalize(vW), uMoon),0.), 8.);
      c += vec3(.3,.32,.7)*smoothstep(.6,1.,vR.y)*(.06+m*.6);
      gl_FragColor = vec4(hdDim(c),1.); }`,
  }));
  m.frustumCulled = false; m.name = 'ridges';
  return m;
}
