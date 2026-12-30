import { DEX } from '../../../../../data.js';
import { rock, pokeBall, crag } from '../../../../../hd/world/civic/common.js';
import { hayBale, barrel, crate, wateringCan } from '../../../../../hd/town/props.js';
import { log, stump, mushrooms, birdBath } from '../../../../../hd/world/regions/viridian/props.js';
import { fruitBasket } from '../../../../../hd/world/trails/cerulean/props.js';
import { F, flag } from '../../common.js';
import { kitMesh } from '../shared.js';
import { pondDist, POND_Y } from './ground.js';
import { archBridge } from './props.js';
import { P, STONES, FX, CFX, HP, Q, qn, NB, sag, lacquer, lamp, roof, gable, chochin, toro, logBeam, lash, acacia, grassTuft, lilyPad, lotus, azalea, palm } from './kit.js';

// The four animal pens, each with its own fence, habitat and plaque.

const at = (K, x, y, z, ry, fn, s = 1) => { K.push(x, y, z, ry, 0, 0, s); fn(); K.pop(); };

/** Points around a rounded rectangle. */
function loop(hw, hd, r = 1, step = 2) {
  const pts = [], cs = [[hw - r, hd - r, 0], [-hw + r, hd - r, HP], [-hw + r, -hd + r, Math.PI], [hw - r, -hd + r, 3 * HP]];
  for (let i = 0; i < 4; i++) {
    const [cx, cz, a] = cs[i], [nx, nz, b] = cs[(i + 1) % 4];
    const A = [cx + Math.cos(a + HP / 2) * r, cz + Math.sin(a + HP / 2) * r], B = [nx + Math.cos(b + HP / 2) * r, nz + Math.sin(b + HP / 2) * r];
    const n = Math.max(1, Math.round(Math.hypot(B[0] - A[0], B[1] - A[1]) / step));
    for (let k = 0; k < n; k++) pts.push([A[0] + ((B[0] - A[0]) * k) / n, A[1] + ((B[1] - A[1]) * k) / n]);
  }
  return pts;
}

const FENCES = {
  // heavy ranch rails
  meadow(K, A, B, low) {
    const h = low ? 0.65 : 1.05;
    K.mat(K.vary(0x8a5e3c, 0.1), 'wood'); K.cyl(A[0], -0.2, A[1], 0.13, 0.11, h + 0.35, 7, { k0: 0.7 });
    lash(K, A[0], h - 0.2, A[1], 0.12, 1);
    for (const y of low ? [0.3, 0.6] : [0.35, 0.65, 0.95]) { K.mat(K.vary(0xb08050, 0.1), 'wood'); K.rod([A[0], y, A[1]], [B[0], y + 0.02, B[1]], 0.06, 0.06, 5, { top: false }); }
  },
  // bamboo rails tied with black cord
  pond(K, A, B, low, i) {
    const h = low ? 0.55 : 0.95;
    K.mat(0x6a4a34, 'wood'); K.cyl(A[0], -0.2, A[1], 0.08, 0.075, h + 0.3, 6);
    K.mat(P.bambooDry, 'plain', CFX.enamel);
    for (const y of [0.22, h - 0.1]) K.rod([A[0], y, A[1]], [B[0], y, B[1]], 0.04, 0.04, 5, { top: false });
    const n = low ? 1 : 4;
    for (let k = 1; k <= n; k++) {
      const t = k / (n + 1), x = A[0] + (B[0] - A[0]) * t, z = A[1] + (B[1] - A[1]) * t;
      K.col(K.vary(0xb8a860, 0.1)); K.cyl(x, 0, z, 0.03, 0.03, k % 2 ? h + 0.08 : h - 0.05, 5, { b: 0 });
      if (Q > 0.5 && (k + i) % 2) { K.mat(P.ink); K.box(x, h - 0.1, z, 0.09, 0.08, 0.09, NB); K.mat(P.bambooDry, 'plain', CFX.enamel); }
    }
  },
  // insulated posts with hazard rails
  yard(K, A, B, low) {
    const h = low ? 0.5 : 1.0;
    K.mat(0x5a6070, 'plain', FX.gloss); K.cyl(A[0], -0.2, A[1], 0.08, 0.07, h + 0.25, 6);
    K.mat(0xf0f0e8, 'plain', FX.gloss); for (let k = 0; k < 2; k++) K.cyl(A[0], h + 0.05 + k * 0.08, A[1], 0.11, 0.08, 0.06, 6, { b: 0 });
    lamp(K, 0xffc030); K.ball(A[0], h + 0.27, A[1], 0.06, 0.06, 0.06, 6, 4);
    for (const y of low ? [h - 0.12] : [0.35, h - 0.12]) for (let k = 0; k < 4; k++) {
      const p = (t) => [A[0] + (B[0] - A[0]) * t, y, A[1] + (B[1] - A[1]) * t];
      K.mat(k % 2 ? 0x34343c : 0xf2c030, 'plain', CFX.enamel); K.beam(p(k / 4), p((k + 1) / 4), 0.06, 0.1, NB);
    }
  },
  // low woven wattle
  grove(K, A, B, low) {
    const h = low ? 0.4 : 0.85, n = 5;
    K.mat(0x7a5a40, 'wood');
    for (let k = 0; k < n; k++) { const t = k / n; K.cyl(A[0] + (B[0] - A[0]) * t, -0.1, A[1] + (B[1] - A[1]) * t, k ? 0.035 : 0.07, k ? 0.03 : 0.06, h + 0.2, 5, { b: 0 }); }
    const dx = B[0] - A[0], dz = B[1] - A[1], l = Math.hypot(dx, dz), nx = -dz / l, nz = dx / l;
    const rows = low ? 2 : Q < 0.6 ? 3 : 4;
    for (let r = 0; r < rows; r++) {
      const y = 0.12 + (r / (rows - 1)) * (h - 0.17); K.mat(K.vary(0xa88458, 0.1), 'wood');
      K.tube(Array.from({ length: n + 1 }, (_, k) => { const t = k / n, o = ((k + r) % 2 ? 1 : -1) * 0.04; return [A[0] + dx * t + nx * o, y, A[1] + dz * t + nz * o]; }), 0.035, 4);
    }
  },
};

const THEME = {
  meadow: { bg: '#7a4a26', fg: '#fff0c8', edge: '#e8b860', roof: 0xb8743a, line: 'PARENT POKÉMON' },
  pond: { bg: '#2f6a80', fg: '#fff0f4', edge: '#ffb0c8', roof: 0x3a8aa0, line: 'DOPEY POKÉMON' },
  yard: { bg: '#3a3c48', fg: '#ffd84a', edge: '#f2c030', roof: 0xc8402e, line: 'BALL POKÉMON' },
  grove: { bg: '#b04a78', fg: '#fff4f6', edge: '#ffe0a0', roof: 0xc8507a, line: 'EGG POKÉMON' },
};

function plaque(C, mon, kind) {
  const { K } = C, T = THEME[kind], name = (DEX[mon]?.name || mon).toUpperCase();
  K.mat(P.stoneDark, 'stone'); K.box(0, 0.05, 0, 1.3, 0.3, 0.6, { b: 0.05 });
  K.mat(P.woodDark, 'wood'); for (const s of [-1, 1]) K.box(s * 0.55, 0.8, -0.05, 0.12, 1.6, 0.12, { b: 0.02 });
  K.push(0, 1.05, 0.05, 0, -0.45);
  K.mat(P.wood, 'wood'); K.box(0, 0, 0, 1.3, 0.85, 0.08, { b: 0.02 });
  C.text(name, 0, 0, 0.045, 1.16, 0.72, { id: 'plq' + mon, bg: T.bg, art(g, w, h, font) {
    g.strokeStyle = T.edge; g.lineWidth = 6; g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = T.fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    let fs = h * 0.3; g.font = font('round', fs); const tw = g.measureText(name).width; if (tw > w * 0.84) { fs *= (w * 0.84) / tw; g.font = font('round', fs); }
    g.fillText(name, w / 2, h * 0.3);
    g.fillStyle = T.edge; g.font = font('sans', h * 0.11); g.fillText(T.line, w / 2, h * 0.52);
    g.fillStyle = 'rgba(255,255,255,0.55)'; for (let i = 0; i < 3; i++) g.fillRect(w * 0.14, h * (0.66 + i * 0.09), w * (i === 2 ? 0.45 : 0.72), h * 0.035);
  } }, 192);
  K.pop();
  roof(K, 0, 1.62, -0.05, 0.9, 0.45, 0.35, { col: T.roof, simple: true, th: 0.08, lift: 0.1, horns: false, nu: 4, ridge: 0.5, rw: 0.1 });
}

// ---------------------------------------------------------------- habitats
function meadow(X, p, K, C) {
  const { hw, hd } = p;
  // open shelter at the back
  at(K, -4.2, 0, -3.6, 0.15, () => {
    for (const a of [-1, 1]) for (const b of [-1, 1]) { K.mat(K.vary(P.log, 0.1), 'wood'); K.cyl(a * 2.2, -0.2, b * 1.3, 0.15, 0.13, 2.9, 7); }
    for (const b of [-1, 1]) logBeam(K, [-2.6, 2.6, b * 1.3], [2.6, 2.6, b * 1.3], 0.13);
    K.mat(0x9a7048, 'boards'); K.box(0, 1.2, -1.3, 4.4, 2.4, 0.1, { b: 0, ao: 0.3 });
    K.push(0, 0, 0); gable(K, 2.9, 2.0, 2.5, 1.5, { col: P.straw, tex: 'thatch', fx: 0, simple: true, th: 0.35, bend: 0.1, kick: 0, trim: P.strawDark, under: P.strawDark, rw: 0.35 }); K.pop();
    K.mat(0xd8b860, 'thatch'); K.ball(0, 0.05, -0.2, 1.8, 0.25, 1.0, 10, 4, { wob: 0.15 });
    at(K, 1.2, 0, -0.5, 0.4, () => hayBale(K), 0.8);
  });
  at(K, 4.8, 0, -3.0, 0.5, () => acacia(C, 5.8));
  at(K, 0.4, 0, -4.2, 0, () => acacia(C, 4.4));
  // basking rocks
  rock(K, 5.8, 0.4, 0.6, 1.5, 0.9, 1.2, 0xc0a080); rock(K, 6.6, 0.2, 2.2, 0.8, 0.5, 0.7, 0xb89878); rock(K, -6.6, 0.5, 1.2, 1.0, 1.1, 1.3, 0xc0a080);
  crag(K, 6.8, -0.2, -4.6, 0.9, 2.4, 0xc09a78, 0.1);
  // trough and feed
  at(K, -4.5, 0, 1.8, 0.5, () => {
    K.mat(0x8a5e3c, 'planks'); K.box(0, 0.4, 0, 2.2, 0.5, 0.8, { b: 0.03 });
    K.mat(P.water, 'plain', CFX.water); K.face([[-1, 0.66, -0.3], [1, 0.66, -0.3], [1, 0.66, 0.3], [-1, 0.66, 0.3]], [0, 1, 0]);
    K.mat(P.woodDark, 'wood'); for (const s of [-0.8, 0.8]) K.box(s, 0.15, 0, 0.15, 0.4, 0.9, NB);
  });
  at(K, -2.2, 0, -0.6, 1, () => hayBale(K)); at(K, -3.3, 0, -1.2, 2, () => hayBale(K), 0.9);
  at(K, 4.2, 0, 3.4, 0.3, () => log(K, 2.6, 0.3));
  at(K, -1.8, 0, 3.6, 0, () => fruitBasket(K), 1.3);
  // a big play ball
  K.mat(0xe86a4a, 'plain', FX.gloss); K.ball(-2.6, 0.4, 2.2, 0.4, 0.4, 0.4, 12, 8);
  K.mat(0xfff0d0, 'plain', FX.gloss); K.lathe(-2.6, 0.33, 2.2, [[0.405, 0], [0.41, 0.07], [0.405, 0.14]], 12);
  for (let i = 0; i < qn(36, 14); i++) {
    const x = K.rnd(-hw + 0.6, hw - 0.6), z = K.rnd(-hd + 0.6, hd - 0.6);
    if (Math.hypot(x - 1, z - 4.7) < 3.8 || (x < -1.5 && z < -1.8)) continue;
    grassTuft(K, x, 0, z, K.rnd(0.8, 1.4), K.pick([0xc0b060, 0xa8a850, 0xd0b868]));
  }
}

function pond(X, p, K, C) {
  const WY = POND_Y, d = (x, z) => pondDist(p.x + x, p.z + z), bx = -3.4;
  // stones along the bank
  for (let i = 0; i < 260; i++) {
    const x = K.rnd(-7.6, 7.6), z = K.rnd(-5.7, 4.5), q = d(x, z);
    if (q < -0.1 || q > 0.35 || Math.abs(x - bx) < 1.0) continue;
    const s = K.rnd(0.3, 0.6); rock(K, x, 0.12, z, s, s * 0.55, s * 0.8, K.pick(STONES), { n: 7 });
  }
  // rock cascade at the back
  const cx = 5.0, cz = -4.7;
  for (const [x, y, z, a, b, c] of [[0, 0.7, 0, 1.5, 1.2, 0.8], [-1.4, 0.4, 0.3, 0.9, 0.8, 0.8], [1.4, 0.5, 0.3, 0.9, 0.9, 0.8], [0.2, 1.8, -0.2, 1.1, 0.45, 0.7], [-0.9, 1.3, 0.1, 0.6, 0.5, 0.5]]) rock(K, cx + x, y, cz + z, a, b, c, 0x8e8a80, { sq: 0.45, ry: 0.2 * x });
  K.mat(0x6a9a48, 'leaf', FX.leaf); K.ball(cx + 0.3, 2.2, cz - 0.2, 0.8, 0.15, 0.5, 8, 3, { wob: 0.2 }); K.ball(cx - 1.4, 1.15, cz + 0.3, 0.6, 0.12, 0.5, 8, 3, { wob: 0.2 });
  K.mat(0x6ab8d0, 'plain', CFX.fall);
  K.grid(3, 6, (u, v) => [cx + (u - 0.5) * (0.8 + v * 0.4), 1.6 - v * 1.5, cz + 0.6 + Math.sqrt(v) * 0.8], { two: true, su: 1, sv: -2 });
  K.mat(0xc8e8f0, 'plain', CFX.lamp); for (let i = 0; i < 6; i++) K.ball(cx + K.rnd(-0.6, 0.6), WY + 0.02, cz + 1.5 + K.rnd(-0.1, 0.3), 0.3, 0.04, 0.22, 6, 3);
  // lilies and lotus
  for (let i = 0, n = 0; i < 200 && n < qn(16, 8); i++) {
    const x = K.rnd(-7, 7), z = K.rnd(-5, 4); if (d(x, z) > -0.7 || Math.hypot(x - cx, z - cz - 1.5) < 1.3 || Math.abs(x - bx) < 1.2) continue;
    lilyPad(K, x, WY, z, K.rnd(0.3, 0.5)); if (n % 3 === 0) lotus(K, x, WY + 0.05, z, 0.3); n++;
  }
  at(K, bx, 0.15, -0.5, 0, () => archBridge(K, 4.5, 0.7, 0.9));
  at(K, 6.7, 0, 3.6, 0.4, () => toro(K, 0.9));
  rock(K, -6.8, 0.2, 3.8, 0.8, 0.5, 0.7, 0xa8a098);
  for (let i = 0, n = 0; i < 400 && n < qn(12, 6); i++) {
    const x = K.rnd(-7.5, 7.5), z = K.rnd(-5.6, 3), q = d(x, z);
    if (q > -0.4 && q < 0 && Math.abs(x - bx) > 1.3 && Math.hypot(x - 1.5, z - 4.7) > 3.5) { X.ctx.add('reeds', p.x + x, p.z + z, K.rnd(0.8, 1.1)); n++; }
  }
  X.ctx.add('willow', p.x - 7, p.z - 5, 0.7);
  X.ctx.add('bush', p.x + 7.2, p.z + 1.6, 0.8); X.ctx.add('fern', p.x - 7.2, p.z + 2.6, 1.2);
  for (const [x, z] of [[-1.8, 5], [5, 5], [-5.5, 5]]) X.ctx.add('flowers', p.x + x, p.z + z, 1, { tint: 7 });
  // a sandy haul-out for the resident
  K.push(1.5, 0, 4.2, 0, 0, 0, [1.3, 1, 0.8]); K.mat(0xd8c4a0, 'soil'); K.lathe(0, -0.02, 0, [[2.0, 0], [1.5, 0.08], [0, 0.1]], 16); K.pop();
}

function yard(X, p, K, C) {
  // transformer hut
  at(K, -3.2, 0, -3.0, 0.2, () => {
    K.mat(0x8a8c94, 'stone'); K.box(0, 0.1, 0, 3.4, 0.4, 2.4, { b: 0.04 });
    K.mat(0x6a8a80, 'plain', CFX.enamel); K.box(0, 1.3, 0, 2.4, 2.0, 1.5, { b: 0.06, ao: 0.2 });
    K.mat(0x587a70, 'plain', CFX.enamel); for (let i = 0; i < 7; i++) for (const s of [-1, 1]) K.box(s * 1.3, 1.3, -0.6 + i * 0.2, 0.25, 1.5, 0.05, NB);
    K.mat(0xf2c030, 'plain', CFX.enamel); K.extrude([[0, 1.9], [0.5, 1.0], [-0.5, 1.0]], 0.75, 0.78, NB);
    K.mat(0x2a2a30); K.extrude([[0.05, 1.65], [-0.15, 1.3], [0, 1.3], [-0.06, 1.08], [0.16, 1.4], [0.02, 1.4]], 0.78, 0.8, NB);
    for (const x of [-0.7, 0, 0.7]) { K.mat(0xe8e0d0, 'plain', FX.gloss); for (let k = 0; k < 5; k++) K.cyl(x, 2.3 + k * 0.14, 0, 0.16, 0.1, 0.12, 8, { b: 0 }); }
  });
  // tesla coil with a pulsing orb
  at(K, 3.4, 0, -2.8, 0, () => {
    K.mat(0x5a6070, 'plain', FX.gloss); K.cyl(0, -0.1, 0, 1.0, 0.9, 0.6, 12); K.cyl(0, 0.5, 0, 0.3, 0.25, 2.6, 10);
    K.mat(0xd08040, 'plain', FX.gloss); for (let i = 0; i < 10; i++) K.lathe(0, 0.8 + i * 0.2, 0, [[0.3, 0], [0.4, 0.08], [0.3, 0.16]], 12);
    K.mat(0xc8ccd8, 'plain', FX.gloss); K.push(0, 3.2, 0, 0, HP); K.torus(0, 0, 0, 0.7, 0.25, 18, 8); K.pop();
    K.mat(0xffd040, 'plain', CFX.pulse); K.ball(0, 3.7, 0, 0.35, 0.35, 0.35, 12, 8);
    C.spin(0, 3.7, 0, [0.3, 1, 0.2], 3, (S) => { S.mat(0xfff080, 'plain', CFX.pulse); for (let i = 0; i < 3; i++) { const a = i * 2.1; S.tube([[0, 0, 0], [Math.cos(a) * 0.5, 0.2, Math.sin(a) * 0.5], [Math.cos(a + 0.3) * 0.8, -0.1, Math.sin(a + 0.3) * 0.8], [Math.cos(a) * 1.2, 0.15, Math.sin(a) * 1.2]], 0.025, 3); } });
  });
  // pylons and cables
  const tops = [];
  for (const [x, z] of [[0.2, -4.2], [5.2, 0.5], [-5.2, 1.0]]) {
    K.mat(0x7a5a40, 'wood'); K.cyl(x, -0.2, z, 0.14, 0.1, 4.6, 7);
    K.box(x, 4.0, z, 1.6, 0.14, 0.14, NB);
    K.mat(0xf0f0e8, 'plain', FX.gloss); for (const s of [-0.6, 0.6]) K.cyl(x + s, 4.07, z, 0.07, 0.05, 0.2, 6);
    tops.push([x, 4.25, z]);
  }
  K.mat(0x2a2a30);
  for (const [a, b] of [[0, 1], [0, 2]]) for (const s of [-0.6, 0.6]) K.tube(sag([tops[a][0] + s, 4.25, tops[a][2]], [tops[b][0] + s, 4.25, tops[b][2]], 0.6, 8), 0.02, 3);
  K.tube(sag([-3.2, 3.0, -3.0], tops[0], 0.4, 8), 0.025, 3); K.tube(sag([3.4, 0.4, -2.8], [5.2, 1.5, 0.5], 0.5, 8), 0.04, 4);
  // cable drums, batteries, decoy balls
  const drum = (x, z, r, s) => at(K, x, 0.6 * s, z, r, () => {
    K.mat(0xb08050, 'wood'); for (const e of [-1, 1]) K.rod([e * 0.35, 0, 0], [e * 0.42, 0, 0], 0.6, 0.6, 14, { bottom: true });
    K.mat(0x2e3038, 'rope'); K.rod([-0.35, 0, 0], [0.35, 0, 0], 0.42, 0.42, 12, { top: false });
  }, s);
  drum(4.4, 2.6, 0.6, 1.1); drum(-3.8, 2.6, 2, 0.9);
  for (let i = 0; i < 4; i++) at(K, -0.8 + i * 0.75, 0, -2.6 + (i % 2) * 0.2, i * 0.1, () => {
    K.mat(0x3a4050, 'plain', CFX.enamel); K.box(0, 0.45, 0, 0.6, 0.9, 0.5, { b: 0.04 });
    K.mat(0x60e080, 'plain', CFX.pulse); K.phase = i * 0.25; for (let k = 0; k <= i % 3 + 1; k++) K.box(0, 0.25 + k * 0.16, 0.26, 0.36, 0.1, 0.02, NB);
    K.mat(0xe8402f); K.cyl(-0.15, 0.9, 0, 0.06, 0.06, 0.1, 6); K.mat(0x202020); K.cyl(0.15, 0.9, 0, 0.06, 0.06, 0.1, 6);
  });
  // charging pad under the resident
  K.mat(0x6a6e7a, 'stone'); K.cyl(1, -0.1, 3.6, 1.5, 1.45, 0.16, 20);
  K.mat(0xf2c030, 'plain', CFX.enamel); K.lathe(1, 0.065, 3.6, [[1.35, 0], [1.15, 0]], 20);
  for (const [x, z] of [[-2.2, 0.6], [-1.6, 0.1], [3.6, 0.6], [-4.6, -0.6]]) pokeBall(K, x, 0.3, z, 0.3);
  at(K, 1.6, 0, -0.8, 0.4, () => { crate(K, 0.8); K.push(0.9, 0, 0.2, 0.5); crate(K, 0.6); K.pop(); });
  at(K, -5, 0, -1.6, 0, () => barrel(K, 1, 0x5a7a9a));
  // scorch marks
  K.mat(0x4a4040, 'soil'); for (const [x, z, r] of [[-1.5, 2.5, 0.8], [3.2, 3.8, 0.6], [2.6, -0.4, 0.7]]) K.lathe(x, 0.02, z, [[r, 0], [0, 0.01]], 9);
}

function grove(X, p, K, C) {
  const chansey = p.mon === 'chansey';
  X.ctx.add('blossom', p.x - 3.2, p.z - 2.8, 0.75);
  X.ctx.add(chansey ? 'blossom' : 'tree', p.x + 3.3, p.z - 3.0, 0.65);
  if (!chansey) at(K, 0.2, 0, -3.6, 1.2, () => palm(K, 4.6, 4.5, 0.15));
  else at(K, 0.3, 0, -3.3, 0, () => {
    // little shrine
    K.mat(P.stone, 'stone'); K.box(0, 0.2, 0, 1.8, 0.6, 1.4, { b: 0.05 });
    K.mat(P.cream, 'plaster'); K.box(0, 1.2, 0, 1.2, 1.4, 0.9, NB);
    lacquer(K); for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(a * 0.6, 1.2, b * 0.45, 0.14, 1.4, 0.14, NB);
    lamp(K, 0xffa0c0); K.box(0, 1.2, 0.46, 0.7, 0.9, 0.02, NB);
    roof(K, 0, 1.95, 0, 1.2, 1.0, 0.8, { simple: true, th: 0.1, lift: 0.3, hornCol: P.gold });
  });
  // nest of eggs
  at(K, -2.8, 0, 0.8, 0, () => {
    K.mat(0xb08a50, 'thatch'); K.lathe(0, 0, 0, [[0.7, 0, 0.7], [1.05, 0.25], [1.0, 0.45, 1.1], [0.75, 0.42], [0.6, 0.2, 0.6], [0, 0.18, 0.5]], 14);
    for (let i = 0; i < 4; i++) { const a = i * 1.7, d = i ? 0.35 : 0; K.push(Math.cos(a) * d, 0.5, Math.sin(a) * d, a, 0.25); K.mat(chansey ? 0xfff4f0 : 0xf8c8c8, 'plain', CFX.enamel); K.lathe(0, -0.25, 0, [[0, 0], [0.18, 0.08], [0.22, 0.22], [0.16, 0.42], [0, 0.52]], 10, { crease: 0 }); K.pop(); }
  });
  at(K, 3.4, 0, 0.6, 0, () => birdBath(K));
  at(K, 3.6, 0, 2.9, 0, () => stump(K, 0.4));
  mushrooms(K, 3.0, 0, 3.4, 1.3, 0xff7aa0); mushrooms(K, -4, 0, 3.2, 1.1, 0xe8a0ff); mushrooms(K, 1.8, 0, -1.8, 1.2);
  at(K, -1.2, 0, -1.4, 0.3, () => log(K, 2.2, 0.25));
  azalea(C, -4, 0, -0.8, 0.7, 0xff80b0); azalea(C, 4.1, 0, -1.2, 0.65, 0xfff0f4); azalea(C, 2.0, 0, -3.6, 0.6, 0xff5a9a);
  for (let i = 0; i < qn(16, 8); i++) {
    const x = K.rnd(-4.4, 4.4), z = K.rnd(-4, 4); if (Math.hypot(x - 0.5, z - 3.2) < 2.2) continue;
    X.ctx.add(i % 4 ? 'flowers' : 'fern', p.x + x, p.z + z, K.rnd(0.8, 1.2), i % 4 ? { tint: [2, 7, 0][i % 3] } : {});
  }
  // stepping stones
  for (let i = 0; i < 4; i++) { K.mat(K.vary(P.stoneLight, 0.06), 'stone'); K.cyl(0.4 - i * 0.3 + (i % 2) * 0.4, -0.05, 1.6 - i * 0.9, 0.4, 0.36, 0.1, 8); }
}

const HABITAT = { meadow, pond, yard, grove };

export function buildPens(X) {
  const { D } = X;
  for (const p of D.plan.PENS) {
    const [mx, mz] = D.at[p.id], [qx, qz] = D.at['plaque_' + p.id];
    X.put(p.x, p.z, 0, (K, C) => {
      const pts = loop(p.hw - 0.15, p.hd - 0.15, 0.9, 2.0), fence = FENCES[p.kind] || FENCES.meadow;
      pts.forEach((A, i) => {
        const B = pts[(i + 1) % pts.length], low = A[1] > p.hd - 1 && B[1] > p.hd - 1 && Math.abs((A[0] + B[0]) / 2 - (mx - p.x)) < 3.6;
        fence(K, A, B, low, i);
      });
      // lantern posts at the front corners
      for (const s of [-1, 1]) {
        const x = s * (p.hw - 0.4), z = p.hd - 0.4;
        K.mat(P.woodDark, 'wood'); K.box(x, 1.1, z, 0.18, 2.6, 0.18, { b: 0.03 });
        K.box(x - s * 0.3, 2.3, z, 0.8, 0.1, 0.1, NB);
        chochin(K, x - s * 0.6, 1.85, z, 0.85, p.kind === 'yard' ? 0xffd040 : P.lamp, { cord: 0.15 });
      }
      (HABITAT[p.kind] || meadow)(X, p, K, C);
    }, { y: 0 });
    X.put(qx, qz - 0.25, 0, (K, C) => plaque(C, p.mon, THEME[p.kind] ? p.kind : 'meadow'), { box: [0.6, 0.25] });
    // keep the viewing side open
    for (let x = -p.hw; x <= p.hw; x += 3) X.take(p.x + x, p.z + p.hd + 3, 2.6);
  }
  // the keeper's things, and a notice while Slowpoke is away
  const [kx, kz] = D.at.keeper;
  X.put(kx + 1.6, kz - 1.6, 0.4, (K) => { at(K, 0, 0, 0, 0, () => fruitBasket(K)); at(K, 0.8, 0, 0.2, 1, () => wateringCan(K, 0xe86a90), 1.3); });
  const sp = D.plan.PENS.find((p) => p.id === 'slowpoke');
  if (sp) {
    const m = kitMesh((K) => {
      K.mat(P.woodDark, 'wood'); K.box(0, 0.6, 0, 0.1, 1.4, 0.1);
      K.mat(0xfff4e0, 'wood'); K.rbox(0, 1.25, 0.07, 0.9, 0.6, 0.05, 0, 0, 0.08);
      K.mat(0xff8ab0); K.ball(0, 1.22, 0.1, 0.22, 0.14, 0.02, 10, 6); K.ball(0.2, 1.32, 0.1, 0.12, 0.12, 0.02, 8, 6);
      K.mat(0xd83a3a); K.rbox(0, 1.25, 0.13, 0.9, 0.06, 0.01, 0, 0, 0.55, NB);
    });
    m.position.set(D.at.slowpoke[0], 0, sp.z + sp.hd - 0.6); X.obj(m);
    X.anims.push(() => { m.visible = !flag(F.questDone); });
  }
}
