import { rng, lerp, smooth } from '../../../../core.js';
import { GLADES, STONES } from '../../../../explore/areas/forest.js';
import { trailDist } from '../../../../explore/trails.js';
import { FX, mix, mul, curve, sag, circlePts, archPts } from '../../../town/kit.js';
import { PAL as TP, stoneWall, lantern } from '../../../town/parts.js';
import { crate, barrel, flag, woodpile } from '../../../town/props.js';
import { Solid, ST, tube, V, TAU, lin, TILE } from '../../regions/forest/geo.js';
import { PAL } from '../../regions/forest/mats.js';
import { trunk, hang, both, bothClump, pod, groundRoots } from '../../regions/forest/grove.js';
import { BARK, CAPS, shroom, shelf, mound, frond } from '../../regions/forest/floor.js';
import { PARTS } from '../../regions/forest/props.js';
import { blossom, cocoon } from './models.js';

// The clearings at the ends of the forest's side trails. Each is built in its own frame:
// +Z points back to the entrance, -Z to the back of the clearing.

const { logPost, lashing, paperLantern, leafShape, crest, stones, tent, jar, seat, stool, WOOD, DARK, LIGHT, GREEN } = PARTS;
const HP = Math.PI / 2;
const SIGN = { bg: '#e2b478', fg: '#3e2010', edge: null, size: 0.7, shadow: 'rgba(255,235,190,0.5)' };
const GLYPH = { moon: 0xffe08a, drop: 0x70d0ff, leaf: 0x90f070, sun: 0xffa050 };
const ROCK = [0x9a9886, 0x8c8e7e, 0xa39c86, 0x808c72, 0x8a9678];

// ---------- shared pieces ----------
/** A carved sign in the XY plane, about 2r tall. */
function glyph(K, kind, x, y, z, r, col = GLYPH[kind]) {
  K.push(x, y, z);
  K.mat(col, 'plain', FX.glow);
  const d = 0.05;
  if (kind === 'moon') {
    const pts = [];
    for (let i = 0; i <= 14; i++) { const a = 0.9 + (i / 14) * (TAU - 1.8); pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
    for (let i = 1; i < 12; i++) { const a = -1.25 - (i / 12) * (TAU - 2.5); pts.push([r * 0.42 + Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.8]); }
    K.extrude(pts, 0, d, { b: 0.012 });
    K.push(r * 0.55, 0, 0, 0, 0, 0.785); K.box(0, 0, d / 2, r * 0.26, r * 0.26, d, { b: 0.01 }); K.pop();
  } else if (kind === 'drop') {
    const pts = [];
    for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU, t = Math.sin(a / 2); pts.push([Math.sin(a) * t * r * 0.95, Math.cos(a) * r * 1.05]); }
    K.extrude(pts, 0, d, { b: 0.012 });
  } else if (kind === 'leaf') {
    K.push(r * 0.25, -r * 0.95, 0, 0, 0, 0.3);
    K.extrude(leafShape(r * 2, 0.3), 0, d, { b: 0.012 });
    K.mat(mul(col, 0.35), 'plain'); K.box(0, r * 0.9, d, r * 0.09, r * 1.6, 0.02, { b: 0 });
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) K.rbox(s * r * 0.17, r * (0.6 + i * 0.38), d, r * 0.36, r * 0.06, 0.02, 0, 0, s * 0.6, { b: 0 });
    K.pop();
  } else {
    K.extrude(circlePts(r * 0.5, 14), 0, d, { b: 0.012 });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; K.rbox(Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82, d / 2, r * 0.34, r * 0.14, d, 0, 0, a, { b: 0.01 }); }
  }
  K.pop();
}

function rock(K, x, y, z, rx, ry, rz, col) { K.mat(K.vary(col ?? K.pick(ROCK), 0.08), 'stone'); K.ball(x, y, z, rx, ry, rz, 8, 5, { wob: 0.14 }); }
function moss(C, x, y, z, r, h = 0.2) { const p = C.w(x, y, z); mound(C.G.S, C.R, p.x, p.z, r, h, 0, p.y); }
function fungus(C, x, z, h, kind, lx = 0, lz = 0, lod = 0, wide = 1) {
  const p = C.w(x, 0, z); p.y = C.F.height(p.x, p.z) - 0.03;
  const d = C.dir(lx, lz); d.y = 1;
  shroom(lod < 0 ? C.G.S : C.G.P, C.R, p, d, h, kind, lod, wide, h > 2.2);
  if (lod < 0) shroom(C.G.s, rng(7), p, d, h, kind, 1, wide, h > 2.2);
  return p;
}
/** A soft halo pushed toward the entrance so it is not cut by the thing it surrounds. */
function halo(C, p, fwd, r, col, k) { const q = p.clone().addScaledVector(C.dir(0, 1), fwd); C.M.E.glows.push({ x: q.x, y: q.y, z: q.z, r, c: lin(col), k }); }
const ground = (C, x, z, up = 0) => { const p = C.w(x, 0, z); p.y = C.F.height(p.x, p.z) + up; return p; };

/** Standing waystone with one glowing sign. */
function waystone(M, C, kind) {
  const [, a, b] = STONES[kind], { K } = C, ry = Math.atan2(-a, -b);
  C.put(a, b, ry, () => {
    K.mat(0x8a8c7c, 'stone'); K.lathe(0, -0.3, 0, [[0.95, 0, 0.7], [0.9, 0.45], [0.75, 0.55], [0, 0.56]], 9);
    K.push(0, 0.15, 0, 0, -0.04, 0.03);
    K.mat(0xa4a694, 'stone'); K.extrude([[-0.62, 0], [0.62, 0], [0.58, 1.3], [0.46, 1.95], [0.18, 2.3], [-0.15, 2.36], [-0.44, 2.05], [-0.58, 1.4]], -0.24, 0.24, { b: 0.07 });
    K.mat(0x4a5048, 'stone'); K.extrude(circlePts(0.44, 18).map(([x, y]) => [x, y + 1.5]), 0.2, 0.255, { b: 0.01 });
    glyph(K, kind, 0, 1.5, 0.25, 0.32);
    K.mat(mix(GLYPH[kind], 0x303830, 0.45), 'plain', FX.glow);
    for (let i = 0; i < 3; i++) K.box(0, 0.85 - i * 0.17, 0.245, 0.62 - i * 0.12, 0.045, 0.02, { b: 0 });
    C.glow(0, 1.5, 0.5, 1.3, 0.22, GLYPH[kind]);
    moss(C, -0.1, 2.22, 0, 0.36, 0.16); moss(C, 0.3, 2.05, -0.05, 0.25, 0.12);
    for (let i = 0; i < 6; i++) C.ivy(-0.55 + (i % 2) * 0.12, 0.3 + i * 0.28, i % 3 ? -0.2 : 0.15, -1, 0, 0.55);
    K.pop();
    for (let i = 0; i < 7; i++) { const q = (i / 7) * TAU + 0.3; if (Math.cos(q) > 0.75) continue; rock(K, Math.sin(q) * 0.95, 0.05, Math.cos(q) * 0.8, 0.28, 0.2, 0.24); }
    C.fern(-0.8, 0.1, -0.4, 7, 0.9); C.fern(0.85, 0.1, -0.3, 6, 0.8);
    for (let i = 0; i < 4; i++) fungus(C, (i % 2 ? 1 : -1) * (0.9 + i * 0.08), 0.5 - i * 0.25, 0.25 + C.R() * 0.2, kind === 'leaf' ? 'amber' : kind === 'drop' ? 'glow' : 'violet');
  });
  C.circ(a, b, 0.75); C.take(a, b, 1.3);
  M.E.ao(C.wx(a, b), C.wz(a, b), 1.1);
}

function board(C, text, w = 2, h = 0.56, y = 1.4, o = SIGN) {
  const { K } = C;
  K.mat(DARK, 'wood'); for (const s of [-1, 1]) K.box(s * w * 0.4, y / 2, 0, 0.12, y + 0.5, 0.12);
  K.box(0, y, 0.07, w + 0.12, h + 0.1, 0.08);
  C.label(text, 0, y, 0.12, w, h, o, 80);
  K.mat(GREEN, 'wood'); K.rbox(0, y + h / 2 + 0.14, 0.07, w + 0.4, 0.08, 0.4, 0.2);
}

/** A hand-drawn map on parchment in the XY plane. */
function mapSheet(K, w, h, seed) {
  const R = rng(seed);
  K.mat(0xf0dcae, 'plaster'); K.box(0, 0, 0, w, h, 0.02, { b: 0 });
  K.mat(0xc8a870, 'plain'); for (const s of [-1, 1]) { K.box(0, s * h * 0.46, 0.012, w * 0.94, 0.015, 0.01, { b: 0 }); K.box(s * w * 0.47, 0, 0.012, 0.015, h * 0.92, 0.01, { b: 0 }); }
  for (let i = 0; i < 9; i++) { K.mat(i % 2 ? 0x7aa860 : 0x5a9050, 'plain'); K.ball((R() - 0.5) * w * 0.8, (R() - 0.5) * h * 0.75, 0.012, w * 0.05, w * 0.05, 0.008, 6, 3); }
  K.mat(0x5a90c0, 'plain'); K.ball(-w * 0.28, h * 0.2, 0.014, w * 0.09, h * 0.08, 0.008, 8, 3);
  let p = [-w * 0.35, -h * 0.35];
  K.mat(0x8a4a30, 'plain');
  for (let i = 0; i < 12; i++) {
    const q = [lerp(-w * 0.35, w * 0.32, (i + 1) / 12) + (R() - 0.5) * w * 0.08, lerp(-h * 0.35, h * 0.3, (i + 1) / 12) + (R() - 0.5) * h * 0.25];
    if (i % 2 === 0) K.beam([p[0], p[1], 0.02], [q[0], q[1], 0.02], 0.024, 0.012, { b: 0, up: [0, 0, 1] });
    p = q;
  }
  K.mat(0xd03a30, 'plain'); for (const s of [-1, 1]) K.rbox(p[0], p[1], 0.024, w * 0.12, 0.03, 0.012, 0, 0, s * 0.785, { b: 0 });
}
function scroll(K, a, b, r = 0.06) {
  K.mat(K.vary(0xecd8a8, 0.06), 'plaster'); K.rod(a, b, r, r, 8, { bottom: true });
  const m = (t) => a.map((v, i) => lerp(v, b[i], t));
  K.mat(0xc04a3a, 'cloth'); K.rod(m(0.46), m(0.54), r * 1.12, r * 1.12, 8);
}

// ---------- Mapmaker's Camp ----------
function camp(M, C) {
  const { K, W } = C, { dirt, fires } = M.E;
  dirt(C.wx(0, -0.5), C.wz(0, -0.5), 3.6); dirt(C.wx(-3, 1.5), C.wz(-3, 1.5), 2.2);
  // tent
  C.put(1.5, -6.3, -0.2, () => tent(C, 0x3f8a7a, 0xf4e6c4, 0xd8603a)); C.rect(1.5, -6.3, 1.8, 2.0, -0.2); C.take(1.5, -6.0, 3.2);
  // drafting table under an awning
  C.put(-2.6, -3.7, 0.55, () => {
    K.mat(LIGHT, 'planks'); K.box(0, 0.88, 0, 2.2, 0.08, 1.1, { b: 0.02 });
    K.mat(DARK, 'wood'); for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(a * 0.95, 0.4, b * 0.42, 0.09, 0.95, 0.09);
    K.box(0, 0.3, 0, 1.9, 0.07, 0.07);
    K.push(-0.15, 0.93, 0.02, 0.08, -HP); mapSheet(K, 1.3, 0.9, 3); K.pop();
    scroll(K, [-0.85, 0.98, -0.4], [-0.85, 0.98, 0.45]); scroll(K, [0.75, 0.98, -0.45], [0.95, 0.98, 0.2], 0.055); scroll(K, [0.7, 0.97, 0.35], [1.05, 0.97, 0.42], 0.045);
    K.mat(TP.brass, 'plain', FX.gloss); K.cyl(0.3, 0.94, 0.25, 0.1, 0.1, 0.04, 12); K.mat(0xfff8e8, 'plain'); K.cyl(0.3, 0.98, 0.25, 0.08, 0.08, 0.005, 12, { b: 0 }); K.mat(0xd03a30, 'plain'); K.rbox(0.3, 0.99, 0.25, 0.12, 0.01, 0.025, 0, 0.6, 0, { b: 0 });
    K.mat(0x2a3048, 'plain', FX.gloss); K.cyl(0.68, 0.92, 0.05, 0.06, 0.05, 0.1, 8); K.mat(0xfff8f0, 'cloth'); K.rbox(0.72, 1.15, 0.05, 0.06, 0.32, 0.01, 0, 0, -0.3, { b: 0 });
    jar(K, -0.98, 0.92, -0.42, 0xffd080, 1.3);
    K.mat(WOOD, 'wood'); for (const s of [-1, 1]) { K.rod([s * 1.3, -0.2, -0.75], [s * 1.3, 2.7, -0.75], 0.05, 0.04, 6); K.rod([s * 1.3, -0.2, 0.8], [s * 1.3, 2.35, 0.8], 0.05, 0.04, 6); }
    K.mat(0xd8603a, 'cloth', FX.cloth); K.cells(6, 3, (u, v) => [(u * 2 - 1) * 1.45, 2.7 - v * 0.35 - Math.sin(v * Math.PI) * 0.08, -0.9 + v * 1.85], (i) => (i % 2 ? 0xd8603a : 0xf4e6c4), { two: true });
    paperLantern(C, 0.9, 2.05, 0.5, 0.6, 0xffb050, 0.3);
  });
  C.rect(-2.6, -3.7, 1.15, 0.6, 0.55); C.take(-2.6, -3.7, 2);
  // easel with the big map
  C.put(-4.6, -0.9, 1.35, () => {
    K.mat(WOOD, 'wood');
    for (const s of [-1, 1]) K.beam([s * 0.7, -0.1, 0.2], [s * 0.45, 2.3, -0.15], 0.07, 0.07);
    K.beam([0, -0.1, -0.9], [0, 2.2, -0.15], 0.07, 0.07); K.box(0, 0.85, 0.14, 1.7, 0.07, 0.14);
    K.push(0, 1.5, 0.05, 0, -0.14);
    K.mat(DARK, 'wood'); K.box(0, 0, 0, 1.7, 1.25, 0.05);
    K.push(0, 0, 0.035); mapSheet(K, 1.56, 1.12, 11);
    C.label('?', 0.5, -0.3, 0.04, 0.3, 0.36, { bg: '#f0dcae', fg: '#b03028', edge: null, size: 0.9 }, 64);
    C.label('?', -0.1, 0.3, 0.04, 0.3, 0.36, { bg: '#f0dcae', fg: '#b03028', edge: null, size: 0.9 }, 64);
    K.pop(); K.pop();
  });
  C.rect(-4.6, -0.9, 0.8, 0.4, 1.35); C.take(-4.8, -0.9, 1.3);
  // surveyor's telescope
  C.put(3.9, -2.6, -0.9, () => {
    K.mat(DARK, 'wood'); for (let i = 0; i < 3; i++) { const a = i * 2.094; K.rod([Math.cos(a) * 0.5, -0.1, Math.sin(a) * 0.5], [0, 1.35, 0], 0.03, 0.025, 5); }
    K.push(0, 1.45, 0, 0.6, -0.25);
    K.mat(TP.brass, 'plain', FX.gloss); K.rod([0, 0, -0.5], [0, 0, 0.3], 0.06, 0.09, 10, { bottom: true }); K.rod([0, 0, 0.3], [0, 0, 0.65], 0.11, 0.12, 10, { bottom: true });
    K.mat(0x6a3a28, 'wood'); K.rod([0, 0, -0.2], [0, 0, 0.15], 0.09, 0.1, 10, { bottom: true });
    K.mat(0x90d0f0, 'plain', FX.gloss); K.rod([0, 0, 0.65], [0, 0, 0.66], 0.1, 0.1, 10);
    K.pop();
  });
  C.circ(3.9, -2.6, 0.45);
  // small fire and a seat
  C.put(-3.3, 2.2, 0, () => {
    for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; rock(K, Math.cos(a) * 0.65, 0.08, Math.sin(a) * 0.65, 0.2, 0.15, 0.18, 0xa8a098); }
    K.mat(0x3a3030, 'soil'); K.cyl(0, -0.05, 0, 0.6, 0.58, 0.12, 10);
    K.mat(0xff6020, 'plain', FX.glow); K.ball(0, 0.1, 0, 0.36, 0.1, 0.36, 8, 4);
    K.mat(0x5a3a28, 'wood'); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; K.rod([Math.cos(a) * 0.45, 0.08, Math.sin(a) * 0.45], [Math.cos(a) * 0.05, 0.55, Math.sin(a) * 0.05], 0.06, 0.04, 6); }
    C.glow(0, 0.7, 0, 3.0, 0.4, 0xff8a30, 1); C.smoke(0, 1.5, 0);
    const p = C.w(0, 0.12, 0); fires.push({ x: p.x, y: p.y, z: p.z });
  });
  C.circ(-3.3, 2.2, 0.8);
  C.put(-5.0, 2.9, 1.95, () => seat(K, 1.6)); C.rect(-5.0, 2.9, 0.8, 0.27, 1.95);
  // supplies behind the find
  C.put(5.9, 0.6, -1.4, () => {
    crate(K, 0.9); K.push(0.05, 0.9, 0, 0.5); crate(K, 0.55); K.pop();
    K.push(1.1, 0, 0.1); barrel(K, 0.9); K.pop();
    for (let i = 0; i < 5; i++) { const a = i * 1.3; scroll(K, [1.1 + Math.cos(a) * 0.1, 0.7, 0.1 + Math.sin(a) * 0.1], [1.1 + Math.cos(a) * 0.25, 1.35 + (i % 2) * 0.15, 0.1 + Math.sin(a) * 0.25], 0.055); }
    K.push(-1.0, 0, 0.2, 0.3); K.mat(0x8a5a3a, 'cloth'); K.box(0, 0.35, 0, 0.6, 0.7, 0.4, { b: 0.12 }); K.mat(0x3f8a7a, 'cloth'); K.rod([-0.38, 0.8, 0], [0.38, 0.8, 0], 0.13, 0.13, 8, { bottom: true }); K.pop();
  });
  C.rect(5.9, 0.6, 1.4, 0.5, -1.4); C.take(5.9, 0.6, 1.8);
  C.put(4.6, -5.0, -0.7, () => { woodpile(K, 1.4); K.push(1.2, 0, 0.5); stool(K); K.pop(); }); C.circ(4.6, -5.0, 0.8); C.take(4.6, -5.0, 1.4);
  // lanterns strung between poles
  const poles = [[-5.6, -2.8], [-0.8, -6.4], [5.6, -3.4], [6.2, 2.8]].map(([a, b]) => [a, C.gy(a, b) + 3.9, b]);
  for (const [a, y, b] of poles) { logPost(K, a, y - 4.4, b, 0.1, 4.55, WOOD, 8); C.circ(a, b, 0.15); W.push(a, y + 0.05, b, 0.5); flag(W, 0.8, 0.35, 0xd8603a, { pennant: true, amp: 0.25 }); W.pop(); }
  const cols = [0xffb050, 0x80e0c0, 0xff8a60, 0xffd070];
  for (const [i, j] of [[0, 1], [1, 2], [2, 3], [0, 2]]) {
    const line = sag(poles[i], poles[j], 0.6, 12); K.mat(TP.rope, 'rope'); K.tube(line, 0.018, 4);
    for (let k = 2; k <= 10; k += 2) { const p = line[k]; paperLantern(C, p[0], p[1] - 0.24, p[2], 0.65, cols[(k / 2 + i) % 4], k % 4 ? 0 : 0.25); }
  }
  // a signpost that points everywhere
  C.put(4.0, 3.6, -0.9, () => {
    logPost(K, 0, -0.3, 0, 0.11, 3.0, DARK, 8);
    [[2.4, 0.2, '???'], [1.95, Math.PI - 0.25, 'THIS WAY?'], [1.5, -0.3, 'NO, THIS WAY']].forEach(([y, r, t], i) => {
      K.push(0, y, 0, r, 0, (i - 1) * 0.06);
      K.mat(LIGHT, 'wood'); K.extrude([[0, -0.17], [1.35, -0.17], [1.6, 0], [1.35, 0.17], [0, 0.17]], -0.04, 0.04, { b: 0.015 });
      C.label(t, 0.72, 0, 0.05, 1.2, 0.28, SIGN, 64); K.push(0.72, 0, 0, Math.PI); C.label(t, 0, 0, 0.05, 1.2, 0.28, SIGN, 64); K.pop();
      K.pop();
    });
  });
  C.circ(4.0, 3.6, 0.2); C.take(4.0, 3.6, 1.2);
  C.take(0, -1, 6);
}

// ---------- Cocoon Bower ----------
function bower(M, C) {
  const { G: B } = C, R = rng(301), { flies, ao } = M.E;
  waystone(M, C, 'moon');
  const attr = (t, x, y, z, ny, m, st) => { st.k = lerp(0.75, 1, smooth(0, 0.3, t)); st.moss = 0.6; };
  const silk = (a, b, r = 0.014) => { B.S.set(0xe8ece0, ST.smooth, 0, 0.12); tube(B.S, [a, a.clone().lerp(b, 0.5).add(V(0, -0.15 * a.distanceTo(b) * 0.3, 0)), b], r, { seg: 3, sides: 3 }); };
  const hangC = (p, drop, len, i) => {
    const q = p.clone(); q.y -= drop; silk(p, q.clone().add(V(0, -0.05, 0)), 0.018);
    cocoon(B.S, q, len, i % 3 === 0 ? 0xe8c050 : i % 3 === 1 ? 0x8cc85a : 0xd8e8c0, i % 4 === 0 ? 0.25 : 0.05, 10, 10);
  };
  // ribs of living wood meeting overhead
  const crown = C.w(0.4, 8.2, -3.2), ribs = [];
  const feet = [[-6.6, 2.4], [6.6, 2.6], [-7.0, -2.2], [7.0, -2.6], [-3.8, -6.6], [4.2, -6.4]];
  feet.forEach(([a, b], i) => {
    const f = ground(C, a, b, -1), m1 = C.w(a * 1.02, 3.2, b), m2 = C.w(lerp(a, 0.4, 0.35), 6.8, lerp(b, -3.2, 0.35)), e = crown.clone().add(V((R() - 0.5) * 0.6, 0, (R() - 0.5) * 0.6));
    const cv = both(B, [f, m1, m2, e], (t) => lerp(0.75, 0.22, t) + 0.3 * smooth(0.2, 0, t), { seg: 18, sides: 10, attr, seed: R(), shape: (t, q) => 1 + 0.1 * Math.sin(q * 4 + t * 9) }, BARK[i % 4]);
    ribs.push(cv);
    C.circ(a, b, 0.8, 6); C.take(a, b, 1.8); ao(f.x, f.z, 1.5);
    groundRoots(B.S, R, f.x, f.z, 0.5, C.F, { n: 4, len: 2.2, th: 0.28, col: BARK[i % 4], keep: M.keep });
    bothClump(B, R, cv.getPointAt(0.72).add(V(0, 0.9, 0)), 2.4, 1.3, i % 2 ? PAL.mid : PAL.warm, { size: 1.6 });
    for (let k = 0; k < 3; k++) {
      const t = 0.42 + k * 0.16 + R() * 0.05, p = cv.getPointAt(t), room = p.y - C.y - 4.3;
      if (room > 1.4) hangC(p, Math.min(room - 1.2, 0.4 + R() * 1.2), 1.0 + R() * 0.4, i + k);
    }
    // cocoons resting against the trunks
    for (let k = 0; k < 2; k++) { const p = cv.getPointAt(0.2 + k * 0.1), o = C.w(0, p.y - C.y, 0).sub(p).setY(0).normalize(); cocoon(B.S, p.clone().addScaledVector(o, 0.75).add(V(0, 0.5, 0)), 1.0 + R() * 0.3, (i + k) % 2 ? 0xe8c050 : 0x8cc85a, 0.08, 10, 10); }
    hang(B.L, R, cv.getPointAt(0.6), 1.4, 1.3, i % 2 ? 'vine' : 0xd8f0a0);
  });
  bothClump(B, R, crown.clone().add(V(0, 1.2, 0)), 3.2, 1.6, PAL.warm, { size: 1.8 });
  // silk spun between the ribs
  for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) silk(ribs[i].getPointAt(0.6 + k * 0.14), ribs[i + 2].getPointAt(0.66 + k * 0.12 + R() * 0.05));
  // the great cocoon, cradled at the back
  const top = C.w(0.6, 5.6, -6.0), len = 4.2;
  both(B, [crown.clone(), C.w(0.5, 7.4, -5.0), top.clone().add(V(0, 0.9, 0))], (t) => lerp(0.4, 0.2, t), { seg: 8, sides: 8, attr }, BARK[1]);
  cocoon(B.S, top, len, 0x8cc860, 0.14, 22, 40); cocoon(B.s, top, len, 0x8cc860, 0.14, 8, 8);
  const mid = top.clone().add(V(0, -len * 0.5, 0));
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; silk(top.clone().add(V(Math.cos(a) * 0.45, -0.7, Math.sin(a) * 0.45)), ribs[i].getPointAt(0.8 + (i % 2) * 0.06), 0.025); }
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.4; silk(mid.clone().add(V(Math.cos(a) * 0.9, -0.6, Math.sin(a) * 0.9)), ground(C, 0.6 + Math.cos(a) * 2.2, -6.4 + Math.sin(a) * 1.6, -0.1), 0.022); }
  // a nest of roots beneath it
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU, P = (r, y, da) => ground(C, 0.6 + Math.cos(a + da) * r, -6.0 + Math.sin(a + da) * r, y);
    both(B, [P(2.4, -0.4, 0), P(1.6, 0.5, 0.5), P(1.1, 1.3, 1.1), P(1.0, 2.1, 1.6)], (t) => lerp(0.3, 0.06, t), { seg: 10, sides: 7, attr }, BARK[2]);
  }
  const nest = ground(C, 0.6, -6.0, 0); mound(B.S, R, nest.x, nest.z, 2.0, 0.6, 0, nest.y);
  halo(C, mid, 0.9, 3.6, 0xb8ff90, 0.16);
  C.circ(0.6, -6.0, 1.7); C.take(0.6, -6.2, 3);
  for (let i = 0; i < 9; i++) { const a = Math.PI * (0.9 + i * 0.15); fungus(C, Math.cos(a) * 5.6, Math.sin(a) * 5.6 - 0.3, 0.3 + R() * 0.4, i % 2 ? 'glow' : 'amber', -Math.cos(a) * 0.3, -Math.sin(a) * 0.3); }
  flies.push({ x: mid.x, y: C.y, z: mid.z, r: 5, n: 16 });
  C.take(0, -1, 7);
}

// ---------- Toadstool Hollow ----------
function hollow(M, C) {
  const { G: B } = C, R = rng(402), { flies, ao } = M.E;
  waystone(M, C, 'drop');
  const big = (a, b, h, kind, lean = 0.12, wide = 1.1) => {
    const l = Math.hypot(a, b) || 1, p = fungus(C, a, b, h, kind, (-a / l) * lean, (-b / l) * lean, -1, wide);
    mound(B.S, R, p.x, p.z, h * 0.32, h * 0.07, 0, p.y);
    C.circ(a, b, h * 0.17); C.take(a, b, h * 0.3); ao(p.x, p.z, h * 0.25);
    if (CAPS[kind].glow) halo(C, p.clone().add(V(0, h * 0.5, 0)), h * 0.3, h * 0.7, CAPS[kind].rim, 0.18);
    for (let i = 0; i < 4; i++) { const q = R() * TAU, d = h * 0.22 + R() * 0.6; fungus(C, a + Math.cos(q) * d, b + Math.sin(q) * d, 0.35 + R() * 0.6, kind, Math.cos(q) * 0.4, Math.sin(q) * 0.4); }
  };
  big(-0.8, -7.0, 7.2, 'red', 0.12, 1.1);
  big(-4.6, -5.0, 5.2, 'violet', 0.2);
  big(3.6, -6.0, 5.6, 'amber', 0.16);
  big(6.3, -2.2, 4.2, 'glow', 0.2);
  big(-6.2, -1.6, 3.4, 'amber', 0.2);
  big(6.2, 1.6, 2.8, 'red', 0.18);
  big(-6.0, 2.4, 2.3, 'glow', 0.2);
  big(1.6, -8.8, 6.5, 'glow', 0.05);
  big(-3.2, -8.6, 6.0, 'red', 0.08);
  // little caps ringing the floor
  for (let i = 0; i < 16; i++) {
    const q = (i / 16) * TAU, a = Math.cos(q) * 4.5, b = Math.sin(q) * 4.5;
    if (b > 2.5 && Math.abs(a) < 3) continue;
    if (!M.spotFree(C.wx(a, b), C.wz(a, b), -0.3)) continue;
    fungus(C, a, b, 0.3 + R() * 0.35, ['red', 'amber', 'glow', 'violet'][i % 4], (R() - 0.5) * 0.4, (R() - 0.5) * 0.4);
  }
  // a forager's basket
  const { K } = C;
  C.put(3.4, 2.6, -0.6, () => {
    stool(K);
    K.mat(0xc89a58, 'thatch'); K.lathe(0, 0.46, 0, [[0.2, 0, 0.7], [0.3, 0.26], [0.31, 0.3], [0.27, 0.3], [0.25, 0.22, 0.6], [0, 0.22, 0.6]], 12);
    K.torus(0, 0.74, 0, 0.29, 0.02, 10, 4, Math.PI);
    for (let i = 0; i < 6; i++) { const q = i * 1.1, d = i ? 0.15 : 0; K.mat(i % 2 ? 0xd8402e : 0xc87a38, 'plain', FX.gloss); K.ball(Math.cos(q) * d, 0.74 + (i ? 0 : 0.06), Math.sin(q) * d, 0.1, 0.07, 0.1, 8, 4); }
  });
  C.circ(3.4, 2.6, 0.35);
  flies.push({ x: C.wx(0, -2), y: C.y, z: C.wz(0, -2), r: 5, n: 16, hue: 1 });
  C.take(0, -2, 7.5);
}

// ---------- Mossgrown Ruins ----------
function pillar(C, a, b, h, broken = false) {
  const { K, R } = C, y = C.gy(a, b);
  K.push(a, y, b, R() * 0.3);
  K.mat(K.vary(0x9c9c8a, 0.06), 'stone'); K.box(0, 0, 0, 1.3, 1.0, 1.3, { b: 0.06 }); K.box(0, 0.6, 0, 1.1, 0.22, 1.1, { b: 0.05 });
  const n = Math.max(1, Math.round((h - 0.7) / 0.9)), dh = (h - 0.7) / n;
  for (let i = 0; i < n; i++) {
    const r = 0.46 - i * 0.015, last = broken && i === n - 1;
    K.mat(K.vary(K.pick(ROCK), 0.06), 'stone');
    K.push((R() - 0.5) * 0.05, 0.7 + i * dh, (R() - 0.5) * 0.05, R() * 3, last ? 0.12 : 0, last ? 0.08 : 0);
    K.cyl(0, 0, 0, r, r - 0.012, last ? dh * 0.6 : dh - 0.02, 12, { b: 0.04, k0: 0.85 });
    K.pop();
  }
  if (!broken) { K.mat(0xb0ac98, 'stone'); K.lathe(0, h, 0, [[0.42, -0.02], [0.62, 0.25], [0.62, 0.32], [0, 0.32]], 12); K.box(0, h + 0.42, 0, 1.3, 0.24, 1.3, { b: 0.05 }); }
  else { moss(C, 0, h - dh * 0.4 - 0.05, 0, 0.45, 0.2); C.fern(0.1, h - dh * 0.4 + 0.05, 0, 6, 0.8); }
  for (let i = 0; i < Math.round(h * 2); i++) { const q = a + i * 0.7, yy = 0.5 + (i / (h * 2)) * (h - 1.2); C.ivy(Math.cos(q) * 0.48, yy, Math.sin(q) * 0.48, Math.cos(q), Math.sin(q), 0.55); }
  K.pop();
  C.circ(a, b, 0.65, h > 3 ? 5 : 0); C.take(a, b, 1.1);
  C.M.E.ao(C.wx(a, b), C.wz(a, b), 1.0);
}

function ruins(M, C) {
  const { K } = C, R = rng(503), { flies } = M.E;
  // rings of worn flagstones around a roundel
  const slab = (a, b, w, d, ry) => {
    const pts = Array.from({ length: 7 }, (_, i) => { const q = (i / 7) * TAU + R() * 0.3, k = 0.88 + R() * 0.2; return [Math.cos(q) * w * k, Math.sin(q) * d * k]; });
    K.push(a, C.gy(a, b) - 0.12, b, ry, -HP + (R() - 0.5) * 0.05, (R() - 0.5) * 0.05);
    K.mat(K.vary(mul(K.pick(ROCK), 0.82), 0.1), 'stone'); K.extrude(pts, 0, 0.17, { b: 0.04 }); K.pop();
  };
  slab(0, 0.4, 0.8, 0.8, 0);
  for (let ring = 1; ring <= 5; ring++) {
    const rad = ring * 0.95 + 0.3, n = Math.round((rad * TAU) / 1.15);
    for (let i = 0; i < n; i++) {
      const q = ((i + (ring % 2) * 0.5) / n) * TAU, a = Math.cos(q) * rad, b = 0.4 + Math.sin(q) * rad;
      if (R() < 0.05 + ring * 0.09 || b < -4.4) continue;
      slab(a, b, 0.6, 0.5, -q - HP);
    }
  }
  M.E.mow(C.wx(0, 0), C.wz(0, 0), 3.8);
  waystone(M, C, 'leaf');
  // stepped dais and the temple front
  const zb = -6.4;
  const top = Math.max(0.9, C.gy(0, zb - 0.5) + 0.15);
  for (let i = 0; i < 3; i++) { const y = top - (2 - i) * 0.3; K.mat(K.vary(0x8e8c7a, 0.05), 'masonry'); K.box(0, y - 1.2, zb - i * 0.3, 9.6 - i * 0.9, 2.4, 3.6 - i * 0.6, { b: 0.06 }); }
  C.rect(0, zb, 4.8, 1.8); C.take(0, zb, 5);
  const col = (a, b, h, broken) => {
    K.push(a, top, b);
    K.mat(0xb0ac98, 'stone'); K.box(0, 0.15, 0, 1.2, 0.3, 1.2, { b: 0.05 });
    const n = Math.round(h / 1.1), dh = h / n;
    for (let i = 0; i < n; i++) { K.mat(K.vary(K.pick(ROCK), 0.06), 'stone'); K.cyl((R() - 0.5) * 0.04, 0.3 + i * dh, 0, 0.45, 0.43, broken && i === n - 1 ? dh * 0.5 : dh - 0.02, 14, { b: 0.04, k0: 0.85 }); }
    if (!broken) { K.mat(0xb4b09c, 'stone'); K.lathe(0, h + 0.3, 0, [[0.43, -0.02], [0.64, 0.28], [0.64, 0.36], [0, 0.36]], 14); K.box(0, h + 0.78, 0, 1.35, 0.26, 1.35, { b: 0.05 }); }
    else { moss(C, 0, h + 0.3 - dh * 0.5, 0, 0.48, 0.22); C.fern(0, h + 0.4 - dh * 0.5, 0, 7, 1); }
    for (let i = 0; i < 6; i++) { const q = i * 0.8 + a; C.ivy(Math.cos(q) * 0.48, 0.5 + (i / 6) * (h - 1.2), Math.sin(q) * 0.48, Math.cos(q), Math.sin(q), 0.6); }
    K.pop();
  };
  const zc = zb - 0.2, H = 3.2, ly = top + H + 0.9;
  col(-3.4, zc, H); col(-1.2, zc, H); col(1.2, zc, H); col(3.4, zc, 2.2, true);
  // lintel and half a pediment
  K.mat(0xa8a894, 'stone'); K.box(-1.0, ly + 0.35, zc, 6.4, 0.7, 1.2, { b: 0.06 });
  K.mat(0x9a9c88, 'stone'); K.box(-1.1, ly + 0.82, zc, 6.5, 0.26, 1.4, { b: 0.05 });
  K.push(0, ly + 0.95, zc); K.mat(0xa4a490, 'stone'); K.extrude([[-4.3, 0], [1.3, 0], [1.0, 0.7], [0.5, 0.9], [0.3, 1.5], [-0.4, 1.9]], -0.5, 0.5, { b: 0.06 });
  K.mat(0x5a6054, 'stone'); K.extrude(circlePts(0.55, 16).map(([x, y]) => [x - 0.9, y + 0.75]), 0.45, 0.52, { b: 0.01 });
  crest(K, -0.9, 0.35, 0.56, 0.55);
  K.pop();
  for (let i = 0; i < 6; i++) moss(C, -3.8 + i * 1.1, ly + 0.9, zc + 0.45, 0.4 + R() * 0.2, 0.18);
  for (let i = 0; i < 7; i++) C.hang(-3.8 + i * 0.95, ly + 0.2, zc + 0.7, 1.1, 0.8 + R() * 1.6, i % 3 ? 'vine' : 'moss');
  C.fern(-2.5, ly + 1.8, zc, 7, 1.2); C.fern(0.8, ly + 1.6, zc, 6, 1);
  // back wall with an arched niche
  K.push(0, top, zb - 1.3);
  K.mat(0x8c8e7c, 'masonry'); K.box(-1.2, 1.6, 0, 5.6, 3.2, 0.6, { b: 0.05 }); K.box(2.4, 0.9, 0, 1.8, 1.8, 0.6, { b: 0.05 });
  K.push(0, 0, 0.3); stoneWall(K, -4, 1.6, 0, 3.2, { row: 0.45, cols: ROCK, d: 0.08 }); stoneWall(K, 1.6, 3.3, 0, 1.8, { row: 0.45, cols: ROCK, d: 0.08 });
  K.mat(0x3a4038, 'stone'); K.extrude(archPts(1.5, 2.6), 0, 0.12, { b: 0.02 });
  K.mat(0x90f070, 'plain', FX.glow); K.lathe(0, 1.0, 0.35, [[0, -0.3, 0.6], [0.18, 0, 1], [0, 0.35, 0.7]], 6);
  C.glow(0, 1.0, 0.6, 1.8, 0.25, 0x90f070);
  K.pop(); K.pop();
  // roots prying the temple apart
  C.root([[-6.5, C.gy(-6.5, zb - 2.5) - 0.5, zb - 2.5], [-4.6, top + 0.4, zb - 1.2], [-3.9, top + 1.8, zc + 0.5], [-3.2, top + 3.2, zc + 0.65], [-2.6, ly + 0.6, zc + 0.7], [-1.8, ly + 1.3, zc]], 0.6, 0.12);
  C.root([[6.5, C.gy(6.5, zb - 2) - 0.5, zb - 2], [4.6, top + 0.3, zb - 0.6], [3.9, top + 1.3, zc + 0.4], [3.2, top + 1.8, zc + 0.5], [3.1, top + 2.2, zc]], 0.5, 0.1, BARK[2]);
  C.root([[1.5, C.gy(1.5, zb - 3.5) - 0.4, zb - 3.5], [1.6, top + 1.6, zb - 1.8], [1.9, top + 3.2, zb - 1.0], [2.1, ly + 0.5, zc + 0.2], [2.3, ly - 0.8, zc + 0.8]], 0.55, 0.1, BARK[0]);
  C.leaves(-4.6, top + 0.5, zb - 1.0, 1.4, 1.0, PAL.mid); C.leaves(4.8, top + 0.3, zb - 0.8, 1.3, 0.9, PAL.under);
  // fallen drums
  const drum = (a, b, r, l = 0.9) => { K.push(a, C.gy(a, b) + 0.36, b, r, 0, HP); K.mat(K.vary(K.pick(ROCK), 0.06), 'stone'); K.cyl(0, -l / 2, 0, 0.44, 0.43, l, 12, { b: 0.04, bottom: true }); K.pop(); C.circ(a, b, 0.55); C.take(a, b, 0.9); };
  drum(3.8, -3.5, 0.5); drum(4.9, -2.7, 1.4, 1.1); drum(5.2, -4.0, 0.2);
  // the ring of broken pillars
  pillar(C, -5.6, -2.6, 3.4); pillar(C, -6.0, 1.2, 2.2, true); pillar(C, 6.0, -0.6, 3.0, true); pillar(C, 5.6, 2.6, 1.8, true); pillar(C, -5.2, 3.8, 2.2, true);
  // low walls between them
  const wallRun = (a0, b0, a1, b1, h) => {
    const l = Math.hypot(a1 - a0, b1 - b0), r = Math.atan2(-(b1 - b0), a1 - a0), ma = (a0 + a1) / 2, mb = (b0 + b1) / 2, n = Math.round(l / 0.8);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, a = lerp(a0, a1, t), b = lerp(b0, b1, t), hh = h * (0.5 + 0.5 * Math.sin(t * 3 + a0) ** 2), y = C.gy(a, b);
      K.push(a, y, b, r);
      for (let k = 0; k * 0.4 < hh + 0.4; k++) { K.mat(K.vary(K.pick(ROCK), 0.08), 'stone'); K.box((k % 2) * 0.1, -0.2 + k * 0.4, 0, l / n - 0.03, 0.39, 0.6, { b: 0.06 }); }
      if (R() < 0.6) moss(C, 0, Math.ceil((hh + 0.4) / 0.4) * 0.4 - 0.45, 0, 0.4, 0.14);
      K.pop();
    }
    C.rect(ma, mb, l / 2, 0.3, r);
  };
  wallRun(6.0, 0.1, 5.7, 2.0, 1.0); wallRun(-5.7, -1.9, -5.95, 0.5, 1.2); wallRun(-5.8, 1.9, -5.4, 3.2, 0.8);
  // rubble behind the find
  for (let i = 0; i < 6; i++) { const a = -5.0 - R() * 0.5, b = -0.8 + i * 0.45; K.mat(K.vary(K.pick(ROCK), 0.08), 'stone'); K.rbox(a, C.gy(a, b) + 0.15, b, 0.6, 0.45, 0.5, R() * 0.4, R() * 3, R() * 0.4, { b: 0.06 }); }
  for (let i = 0; i < 10; i++) { const q = R() * TAU, d = 4.6 + R(); if (Math.sin(q) > 0.6) continue; C.fern(Math.cos(q) * d, C.gy(Math.cos(q) * d, Math.sin(q) * d), Math.sin(q) * d, 6, 0.9); }
  flies.push({ x: C.wx(0, -3), y: C.y, z: C.wz(0, -3), r: 5, n: 12 });
  C.take(0, -1.5, 7);
}

// ---------- Elder's Shadow ----------
function seal(M, C) {
  const { K, G: B } = C, R = rng(604), { glows, flies, ao, big } = M.E, [, , zb] = STONES.seal;
  const col = 0x9a8068, attr = (t, x, y, z, ny, m, st) => { st.k = lerp(0.8, 1, t); st.moss = 0.55; };
  // plinth
  K.push(0, C.gy(0, zb), zb);
  stones(K, 0, 0, 1.9, 2, 18);
  K.mat(0x8e9080, 'stone'); K.lathe(0, 0.6, 0, [[1.85, 0], [1.8, 0.18], [0, 0.2]], 20);
  // the round door
  const cy = 2.55, rr = 1.75;
  K.push(0, cy, 0);
  K.mat(0x7c8074, 'stone'); K.extrude(circlePts(rr, 28), -0.35, 0.3, { b: 0.1 });
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; K.push(Math.cos(a) * (rr + 0.05), Math.sin(a) * (rr + 0.05), 0, 0, 0, a - HP); K.mat(K.vary(K.pick(ROCK), 0.07), 'stone'); K.box(0, 0, 0, 0.66, 0.5, 0.95, { b: 0.07 }); K.pop(); }
  K.mat(0x9a9c8c, 'stone'); K.extrude(circlePts(1.45, 28), 0.25, 0.38, { b: 0.05 });
  K.mat(0x50e0d0, 'plain', FX.glow); K.torus(0, 0, 0.39, 1.36, 0.035, 40, 5); K.torus(0, 0, 0.39, 0.5, 0.03, 24, 5);
  K.box(0, 0, 0.385, 0.04, 2.7, 0.02, { b: 0 });
  ['moon', 'sun', 'drop', 'leaf'].forEach((k, i) => {
    const a = HP / 2 + i * HP, x = Math.cos(a) * 0.93, y = Math.sin(a) * 0.93;
    K.mat(0x40463e, 'stone'); K.extrude(circlePts(0.33, 16).map(([u, v]) => [u + x, v + y]), 0.34, 0.4, { b: 0.01 });
    glyph(K, k, x, y, 0.4, 0.23);
  });
  K.mat(0x70f0e0, 'plain', FX.glow); K.push(0, 0, 0.4, 0, HP); K.lathe(0, 0, 0, [[0.36, -0.05, 0.7], [0.3, 0.1], [0.15, 0.2], [0, 0.23]], 12); K.pop();
  C.glow(0, 0, 0.9, 3.0, 0.25, 0x50e0d0);
  K.pop(); K.pop();
  C.rect(0, zb, 1.9, 1.0, 0, 4); C.circ(0, zb, 1.6); C.take(0, zb, 3);
  ao(C.wx(0, zb), C.wz(0, zb), 2.4);
  // roots of the Elder gripping the door
  const W = (x, y, z) => C.w(x, y + C.gy(0, zb), zb + z);
  for (const s of [-1, 1]) {
    both(B, [W(s * 3.4, -0.6, -2.6), W(s * 2.6, 0.8, -0.8), W(s * 2.15, 2.4, 0.1), W(s * 1.5, 4.1, 0.35), W(s * 0.4, 4.75, 0.1), W(-s * 0.5, 4.6, -0.4)], (t) => lerp(0.62, 0.1, t), { seg: 20, sides: 9, attr, seed: R(), shape: (t, q) => 1 + 0.1 * Math.sin(q * 3 + t * 10) }, col);
    both(B, [W(s * 3.0, -0.5, 0.6), W(s * 2.3, 0.5, 0.7), W(s * 1.95, 1.5, 0.6), W(s * 1.75, 2.6, 0.62), W(s * 1.2, 3.7, 0.6)], (t) => lerp(0.32, 0.05, t), { seg: 12, sides: 7, attr }, col);
    both(B, [W(s * 1.2, -0.5, -3), W(s * 1.0, 1.5, -0.9), W(s * 0.6, 3.4, -0.6), W(s * 0.2, 4.6, -0.3)], (t) => lerp(0.6, 0.15, t), { seg: 10, sides: 8, attr }, col);
    C.circ(s * 2.5, zb, 0.7);
  }
  // great roots running back to the Elder
  const back = ground(C, 0, zb - 2), to = V(big.x - back.x, 0, big.z - back.z), L = to.length(); to.normalize();
  const sd = V(-to.z, 0, to.x);
  for (let i = -1; i <= 1; i++) {
    const pts = [];
    for (let k = 0; k <= 6; k++) {
      const t = k / 6, p = back.clone().addScaledVector(to, lerp(L - 4, 0, t)).addScaledVector(sd, i * lerp(2.5, 1.6, t) + Math.sin(t * 7 + i * 2) * 0.8);
      p.y = C.F.height(p.x, p.z) + lerp(2.5, 0.1, smooth(0, 0.5, t)) + Math.sin(t * 9 + i) * 0.35 - (k === 6 ? 0.8 : 0); pts.push(p);
    }
    both(B, pts, (t) => lerp(1.1, 0.4, t), { seg: 20, sides: 9, attr, seed: R() }, col);
  }
  // an arching limb overhead with hanging lights
  const l0 = ground(C, -6.2, -3.5, -1), r0 = ground(C, 6.2, -3.8, -1);
  const cv = both(B, [l0, C.w(-5.8, 4, -4.2), C.w(-2.5, 7.4, -4.8), C.w(2.5, 7.6, -4.8), C.w(5.8, 4.2, -4.4), r0], (t) => 0.45 + 0.5 * Math.abs(t * 2 - 1) ** 2, { seg: 26, sides: 10, attr, seed: R(), shape: (t, q) => 1 + 0.1 * Math.sin(q * 4 + t * 12) }, col);
  C.circ(-6.2, -3.5, 0.9, 6); C.circ(6.2, -3.8, 0.9, 6); C.take(-6.2, -3.5, 1.8); C.take(6.2, -3.8, 1.8);
  for (let i = 0; i < 7; i++) {
    const p = cv.getPointAt(0.26 + i * 0.08);
    if (i % 2 === 0) pod(B.S, p, 0.8 + R() * 0.8, glows, 0x60e0d0); else hang(B.L, R, p, 1.5, 1.2 + R() * 0.8, i === 3 ? 0xa8d8ff : 'moss');
    if (i % 2) bothClump(B, R, p.clone().add(V(0, 0.9, 0)), 1.8, 1.1, PAL.deep, { size: 1.4 });
  }
  for (let i = 0; i < 6; i++) { const t = i < 3 ? 0.08 + i * 0.04 : 0.92 - (i - 3) * 0.04, p = cv.getPointAt(t), d = C.dir(0, 1); shelf(B.S, p.addScaledVector(d, 0.33 + 0.5 * Math.abs(t * 2 - 1) ** 2), d, 0.4 - (i % 3) * 0.06, 0x3a98b8, 0.7); }
  // stepping stones and glowing fungi
  for (let i = 0; i < 5; i++) { const a = Math.sin(i * 1.7) * 0.4, b = 3.6 - i * 1.25; K.mat(K.vary(0x9a9c8c, 0.08), 'stone'); K.cyl(a, C.gy(a, b) - 0.15, b, 0.5, 0.46, 0.2, 9, { b: 0.04 }); }
  for (let i = 0; i < 22; i++) {
    const q = Math.PI + (R() - 0.5) * 3.6, d = 2.3 + R() * 2.4, a = Math.sin(q) * d * 1.3, b = zb + Math.cos(q) * d * 0.8 + 0.6;
    if (Math.abs(a) < 1.6 && b > zb) continue;
    fungus(C, a, b, 0.3 + R() * 0.6, i % 4 ? 'glow' : 'violet', (R() - 0.5) * 0.5, (R() - 0.5) * 0.5);
  }
  fungus(C, -4.4, -0.6, 2.4, 'glow', 0.2, 0.1, -1); C.circ(-4.4, -0.6, 0.4);
  fungus(C, -5.0, 0.4, 1.3, 'violet', 0.3, 0.2);
  halo(C, ground(C, -4.4, -0.6, 1.3), 0.8, 2.2, 0x50c8d8, 0.18);
  flies.push({ x: C.wx(0, -2), y: C.y, z: C.wz(0, -2), r: 5, n: 20, hue: 1 });
  C.take(0, -2, 7);
}

// ---------- Moonbloom Grove ----------
function grove(M, C) {
  const { G: B } = C, R = rng(705), { glows, flies, ao, I, place, groundN } = M.E;
  // the mother tree
  const base = ground(C, 0.5, -10.2, -0.3), S = new Solid(), s = new Solid();
  const spec = { H: 14, r0: 1.35, top: 5.5, taper: 0.8, flare: 0.9, ribs: 7, twist: 2.2, lean: 0.5, moss: 0.3, detail: 5, segs: 18 };
  S.set(0x8a6a68, ST.bark, 0.3); s.set(0x8a6a68, ST.bark, 0.3);
  const T = trunk(S, rng(77), spec); trunk(s, rng(77), { ...spec, lod: 1 });
  B.S.stamp(S, base.x, base.y, base.z); B.s.stamp(s, base.x, base.y, base.z);
  groundRoots(B.S, R, base.x, base.z, 1.8, C.F, { n: 7, len: 3.5, th: 0.45, col: 0x8a6a68, keep: M.keep });
  C.circ(0.5, -10.2, 2, 6); C.take(0.5, -10.2, 4); ao(base.x, base.z, 3);
  const attr = (t, x, y, z, ny, m, st) => { st.k = lerp(0.95, 0.75, t); st.moss = 0.3; st.sway = t * 0.05; };
  const top = T.axis(4.6).add(base);
  const limbs = [[-7, 7.6, -9], [7.5, 7.8, -9.5], [-5, 8.4, -4], [5.5, 8.2, -4.2], [0.5, 9.4, -3], [-3, 9, -15], [4, 9.4, -14.5]];
  limbs.forEach(([a, y, b], i) => {
    const e = C.w(a, y, b), m = top.clone().lerp(e, 0.45).add(V(0, 1.2, 0));
    const cv = both(B, [top.clone().add(V(0, -1, 0)), m, e], (t) => lerp(0.75, 0.14, t), { seg: 12, sides: 9, attr, seed: R() }, 0x8a6a68);
    bothClump(B, R, e.clone().add(V(0, 0.8, 0)), 3.4, 2.0, i % 3 === 2 ? PAL.pale : PAL.bloom, { size: 2.0, bias: 0.12 });
    bothClump(B, R, m.clone().lerp(e, 0.5).add(V(0, 1.3, 0)), 2.6, 1.6, i % 2 ? PAL.pale : PAL.bloom, { size: 1.9, bias: 0.08 });
    for (let k = 0; k < 4; k++) { const p = cv.getPointAt(0.5 + k * 0.15); p.x += (R() - 0.5) * 2; p.z += (R() - 0.5) * 2; hang(B.L, R, p, 1.8, 1.4 + R() * 1.2, k % 2 ? 0xffa0cc : 0xd8c0ff, 0.12); }
    if (i < 5) pod(B.S, cv.getPointAt(0.8), 1.0 + R() * 0.8, glows, 0xffa0d8);
  });
  bothClump(B, R, top.clone().add(V(0, 5.6, 0)), 4.5, 2.4, PAL.bloom, { size: 2.2, bias: 0.14 });
  // the great moonbloom behind the treasure
  const fb = ground(C, 0, -6.8, 0);
  mound(B.S, R, fb.x, fb.z, 1.7, 0.5, 0, fb.y);
  const bloomAt = (p, h, r, col, lean, big) => {
    const q = p.clone().add(V(0, h, 0)).add(C.dir(lean, 0.4)), face = C.dir(lean * 0.8, 1.5); face.y = 0.75;
    B.S.set(0x4a8a58, ST.smooth);
    tube(B.S, [p.clone().add(V(0, -0.2, 0)), p.clone().add(V(0, h * 0.55, 0)).add(C.dir(lean * 0.3, -0.5)), q.clone().addScaledVector(face.clone().normalize(), -0.1)], (t) => r * lerp(0.12, 0.07, t), { seg: 8, sides: 7 });
    blossom(B.S, q, face, r, col, 0xffe890, { n: 8, glow: 0.28, seg: big ? 7 : 5, layers: big ? 3 : 2, cup: 0.3, two: true });
    if (big) blossom(B.s, q, face, r, col, 0xffe890, { n: 8, glow: 0.28, seg: 2, layers: 1, cup: 0.3, two: true });
    halo(C, q, 0.5, r * 2.2, col, 0.14);
  };
  bloomAt(fb, 2.7, 1.6, 0xff6ab4, 0, true);
  bloomAt(ground(C, -2.1, -6.3), 1.7, 0.8, 0x90a8ff, -0.4);
  bloomAt(ground(C, 2.2, -6.5), 1.9, 0.85, 0xc090ff, 0.4);
  bloomAt(ground(C, -1.1, -5.7), 1.0, 0.5, 0xffa0d0, -0.2);
  bloomAt(ground(C, 1.2, -5.8), 1.1, 0.5, 0xa8c8ff, 0.2);
  B.L.use(PAL.under);
  for (let i = 0; i < 16; i++) frond(B.L, R, fb.x, fb.y + 0.25, fb.z, i * 2.4, 1.5 + R() * 0.6, 1.0, 1.6, 4, TILE.petal, 0.22);
  C.circ(0, -6.6, 1.4); C.circ(-2.1, -6.3, 0.6); C.circ(2.2, -6.5, 0.6); C.take(0, -6.6, 2.8);
  // ring of lesser trees in flower
  [[-8.6, -5.5, 1.15], [9.2, -4.8, 1.1], [-11, -0.5, 1.0], [9.8, 2.4, 1.2], [6.8, 7.4, 1.0], [-6, -13, 1.2], [7.5, -12, 1.1]].forEach(([a, b, k], i) => {
    const x = C.wx(a, b), z = C.wz(a, b);
    if (trailDist(x, z) < 1.2) return;
    I.add(i % 3 === 1 ? 'bloomtree-b' : 'bloomtree', x, C.F.height(x, z) - 0.2, z, i * 1.7, k);
    C.circ(a, b, 0.6 * k, 6); C.take(a, b, 2.2);
  });
  // fairy ring
  for (let i = 0; i < 14; i++) {
    const q = (i / 14) * TAU, a = Math.cos(q) * 6.2, b = Math.sin(q) * 6.2 - 0.6;
    if (b > 3.5 && Math.abs(a) < 2.6) continue;
    const x = C.wx(a, b), z = C.wz(a, b);
    if (!M.spotFree(x, z, 0) || Math.hypot(a, b + 6.5) < 3) continue;
    place(i % 2 ? 'moonbloom' : 'moonbloom-b', x, z, 1.15 + R() * 0.3, { ry: q });
    if (i % 3 === 0) glows.push({ x, y: C.F.height(x, z) + 1, z, r: 1.3, c: lin(i % 2 ? 0xff90d0 : 0x90b0ff), k: 0.18 });
  }
  for (let i = 0; i < 30; i++) {
    const q = (i / 30) * TAU, wall = i % 2 === 0, d = (wall ? 10.6 : 8.8) + R() * 1.2, a = Math.cos(q) * d, b = Math.sin(q) * d, x = C.wx(a, b), z = C.wz(a, b);
    if (trailDist(x, z) < (wall ? 1.6 : 0.6) || Math.hypot(a - 0.5, b + 10.2) < 2.6) continue;
    if (wall) place(i % 4 ? 'thicket-p' : 'thicket0', x, z, 1.3 + R() * 0.5, { ry: q, sink: 0.3 });
    else place(i % 4 === 1 ? 'moonbloom' : 'moonbloom-b', x, z, 1.3 + R() * 0.5, { ry: q * 3 });
  }
  M.after.push(() => {
    const D = M.D;
    for (let i = 0; i < 70; i++) {
      const q = D() * TAU, d = Math.sqrt(D()) * 10, x = C.wx(Math.cos(q) * d, Math.sin(q) * d), z = C.wz(Math.cos(q) * d, Math.sin(q) * d);
      if (i % 3 === 0) place('petals', x, z, 1.1 + D() * 0.6, { n: groundN(x, z, 1), sink: 0 });
      else if (d > 4.5 && M.spotFree(x, z, -0.5)) M.add('flowers', x, z, 0.9 + D() * 0.6, { tint: [2, 7, 4, 0, 7, 3][i % 6] });
    }
  });
  flies.push({ x: C.wx(0, -2), y: C.y, z: C.wz(0, -2), r: 7, n: 30 }, { x: C.wx(2, 0), y: C.y, z: C.wz(2, 0), r: 6, n: 14, hue: 1 });
  C.take(0, 0, 9.5);
}

// ---------- Falls Landing ----------
function boat(K) {
  const L = 3.4, Wd = 0.75, hull = (u, v, k = 1) => {
    const t = u * 2 - 1, w = Wd * Math.pow(Math.max(0, 1 - Math.abs(t) ** 2.2), 0.7) * k + 0.01, a = (v - 0.5) * Math.PI;
    return [Math.sin(a) * w, 0.55 - Math.cos(a) * 0.6 * (1 - 0.5 * Math.abs(t) ** 3) + 0.18 * t * t, t * L / 2];
  };
  K.mat(0x4a86b0, 'planks'); K.grid(12, 8, (u, v) => hull(u, v), { two: true });
  K.mat(0xf0e6d0, 'wood'); for (const v of [0, 1]) K.tube(Array.from({ length: 13 }, (_, i) => hull(i / 12, v)), 0.045, 5);
  K.mat(LIGHT, 'planks'); for (const z of [-0.7, 0.5]) K.box(0, 0.42, z, 1.25, 0.05, 0.3, { b: 0.01 });
  K.box(0, 0.12, 0, 0.7, 0.04, 2.0, { b: 0 });
  K.mat(0xd8b080, 'wood'); K.rod([-0.3, 0.5, -1.1], [0.25, 0.5, 1.2], 0.03, 0.03, 5); K.rbox(0.28, 0.5, 1.35, 0.16, 0.03, 0.5, 0, 0.23, 0);
}

function falls(M, C) {
  const { K } = C, { flies, dirt } = M.E, wy = M.G.WATER_Y - C.y;
  dirt(C.wx(-0.8, -1.5), C.wz(-0.8, -1.5), 2.2);
  // jetty
  const jx = -1.3, z0 = -3.0, z1 = -11.5, dy = wy + 0.6, hw = 1.1;
  const deck = (z) => lerp(C.gy(jx, z0) + 0.08, dy, smooth(z0, z0 - 2.5, z));
  for (let z = z0, i = 0; z > z1; z -= 0.36, i++) {
    K.mat(K.vary(i % 3 ? 0xa87a50 : 0x9a6c48, 0.1), 'wood');
    K.rbox(jx + K.rnd(-0.04, 0.04), deck(z), z, hw * 2 + K.rnd(-0.1, 0.1), 0.08, 0.32, 0, K.rnd(-0.03, 0.03), 0, { b: 0.015, grain: 0 });
  }
  K.mat(DARK, 'wood'); for (const s of [-1, 1]) K.beam([jx + s * 0.8, dy - 0.14, z0 - 2.4], [jx + s * 0.8, dy - 0.14, z1 + 0.2], 0.14, 0.18);
  const posts = [z0 - 0.6, z0 - 3.2, z0 - 5.6, z1 + 0.3];
  for (const s of [-1, 1]) {
    let prev = null;
    posts.forEach((z, i) => {
      const x = jx + s * (hw + 0.08), y = deck(z), tall = i === 3 ? 2.6 : 0.95;
      logPost(K, x, wy - 2, z, 0.14, y + tall - (wy - 2), DARK, 8); lashing(K, x, y + 0.7, z, 0.13, 2);
      if (prev && !(s < 0 && i === 3)) { K.mat(TP.rope, 'rope'); K.tube(sag(prev, [x, y + 0.8, z], 0.25, 6), 0.03, 4); }
      prev = [x, y + 0.8, z];
      if (i === 3) { K.mat(DARK, 'wood'); K.rod([x, y + 2.5, z], [x - s * 0.5, y + 2.6, z], 0.05, 0.04, 5); lantern(K, x - s * 0.45, y + 2.2, z, 1.4); C.glow(x - s * 0.45, y + 2.2, z, 1.3, 0.25); }
    });
  }
  C.rect(jx, (z0 + z1) / 2, hw + 0.1, (z0 - z1) / 2);
  for (let z = z0; z > z1 - 1; z -= 2) C.take(jx, z, 2.2);
  // fishing gear at the end
  K.push(jx, dy + 0.04, z1 + 1.0);
  K.push(0.5, 0, 0.3); stool(K); K.pop();
  K.mat(0x6a8aa0, 'plain', FX.gloss); K.lathe(-0.5, 0, 0.1, [[0.16, 0], [0.22, 0.36], [0.2, 0.36], [0.15, 0.05, 0.6], [0, 0.05, 0.6]], 10);
  K.mat(0x70b0d0, 'plain', FX.gloss); K.lathe(-0.5, 0.28, 0.1, [[0.2, 0], [0, 0]], 10);
  K.mat(0xff8a40, 'plain', FX.gloss); K.ball(-0.48, 0.32, 0.1, 0.12, 0.06, 0.05, 6, 4);
  for (const [x, a] of [[0.1, 0.15], [-0.2, -0.35]]) {
    K.push(x, 0, -0.5, a);
    K.mat(DARK, 'wood'); K.box(0, 0.15, 0, 0.08, 0.3, 0.08);
    const rod = curve([[0, 0.05, 0.5], [0, 0.9, -0.6], [0, 1.7, -1.8], [0, 2.0, -2.8]], 8);
    K.mat(0xd8b070, 'wood'); K.tube(rod, (t) => 0.035 - t * 0.025, 5);
    K.mat(0xf0f0f0, 'plain'); K.rod([0, 2.0, -2.8], [0, wy - dy, -3.0], 0.008, 0.008, 3);
    K.mat(0xe84a3a, 'plain', FX.gloss); K.ball(0, wy - dy + 0.02, -3.0, 0.09, 0.09, 0.09, 8, 5);
    K.pop();
  }
  K.pop();
  // rowboat moored alongside
  K.push(jx - 2.5, wy - 0.12, z1 + 2.2, 0.25, 0, 0.04); boat(K); K.pop();
  K.mat(TP.rope, 'rope'); K.tube(sag([jx - hw - 0.08, dy + 0.7, z1 + 0.3], [jx - 2.9, wy + 0.6, z1 + 0.6], 0.4, 6), 0.025, 4);
  C.take(jx - 2.5, z1 + 2.2, 2.4);
  // shore: a bench facing the falls, crates and a drying net
  C.put(-4.4, -0.6, Math.PI - 0.75, () => {
    seat(K, 2.0);
    K.mat(0xc85a4a, 'gingham'); K.box(0.4, 0.53, 0, 0.6, 0.04, 0.5, { b: 0.01 });
  });
  C.rect(-4.4, -0.6, 1.0, 0.3, Math.PI - 0.75);
  C.put(-5.6, 1.8, 1.2, () => { crate(K, 0.8); K.push(1.0, 0, 0); barrel(K, 0.85); K.pop(); K.mat(TP.rope, 'rope'); for (let i = 0; i < 3; i++) { K.push(0, 0.84 + i * 0.07, 0, 0, HP); K.torus(0, 0, 0, 0.24 - i * 0.02, 0.04, 12, 5); K.pop(); } });
  C.rect(-5.6, 1.8, 1.0, 0.5, 1.2); C.take(-5.6, 1.8, 1.5);
  C.put(5.8, 1.4, -1.3, () => {
    for (const s of [-1, 1]) logPost(K, s * 1.3, -0.3, 0, 0.09, 2.5, DARK, 8);
    K.mat(WOOD, 'wood'); K.rod([-1.5, 2.0, 0], [1.5, 2.0, 0], 0.06, 0.06, 6, { bottom: true });
    K.mat(0xd8c8a0, 'rope');
    const net = (u, v) => [(u - 0.5) * 2.4, 2.0 - v * (1.3 + 0.25 * Math.sin(u * Math.PI)), 0.05 + Math.sin(v * 3) * 0.06];
    for (let i = 0; i <= 10; i++) K.tube([0, 0.5, 1].map((v) => net(i / 10, v)), 0.012, 3);
    for (let j = 1; j <= 6; j++) K.tube([0, 0.25, 0.5, 0.75, 1].map((u) => net(u, j / 6)), 0.012, 3);
    for (let i = 0; i < 5; i++) { K.mat(i % 2 ? 0xf4f0e0 : 0xe8603a, 'plain', FX.gloss); const p = net(0.1 + i * 0.2, 1); K.ball(p[0], p[1], p[2], 0.1, 0.1, 0.1, 8, 5); }
  });
  C.rect(5.8, 1.4, 1.4, 0.15, -1.3); C.take(5.8, 1.4, 1.8);
  C.put(-3.4, -2.9, 0.35, () => board(C, 'FALLS LANDING', 1.7, 0.42, 1.1, { bg: '#2c5a78', fg: '#fff3d6', edge: '#f0c060' }));
  C.rect(-3.4, -2.9, 0.8, 0.12, 0.35);
  // stones along the shore
  for (const [a, b, k] of [[1.0, -5.4, 0.8], [5.2, -4.6, 0.9], [-5.2, -5.0, 1.0], [-6.8, -4.2, 0.8], [6.6, -2.6, 0.9]]) M.add('rock', C.wx(a, b), C.wz(a, b), k, { space: 1 });
  for (const [a, b] of [[-5, -9], [2.5, -9.5], [3.5, -11], [-6.5, -12]]) { const x = C.wx(a, b), z = C.wz(a, b); if (M.G.waterDist(x, z) < -1.2) M.add('lily', x, z, 1.3, { y: M.G.WATER_Y }); }
  flies.push({ x: C.wx(jx, -7), y: M.G.WATER_Y, z: C.wz(jx, -7), r: 6, n: 16, hue: 1 });
  C.take(0, 0, 6);
}

/** A welcome board where the maze leaves the road. */
function entrance(M) {
  const { works } = M.E, { G, ctx } = M;
  const w = M.way('f_maze');
  for (let s = 10; s < 20; s += 0.5) for (const sd of [-1, 1]) {
    const p = w.at(s, sd * 3.9);
    if (G.roadDist(p.x, p.z) < -1.5 || trailDist(p.x, p.z) < 0.9 || !ctx.free(p.x, p.z, 1.3) || M.area.blocked(p.x, p.z, 1.3) || G.pathDist(p.x, p.z) < 1.5) continue;
    const q = w.at(s - 8);
    works.at(p.x, p.z, Math.atan2(q.x - p.x, q.z - p.z), (C) => {
      board(C, 'TANGLEWOOD', 2.3, 0.56, 1.5, { bg: '#2c6448', fg: '#fff3d6', edge: '#f0c060' });
      C.fern(-1.0, 0, 0.3, 6, 0.8); C.fern(1.0, 0, 0.3, 6, 0.8);
      C.rect(0, 0, 1.0, 0.12); C.take(0, 0, 1.6);
    }, 120, true);
    return;
  }
}

/** Undergrowth around the rim of a clearing. */
function rim(M, g, k) {
  const { place, groundN, shroom } = M.E, D = M.D;
  const ok = (x, z, r) => trailDist(x, z) > r && M.spotFree(x, z, 0.3) && M.G.waterDist(x, z) > 0.8 && !M.area.blocked(x, z, 0.4) && M.F.mask('rock', x, z) < 0.4;
  for (let i = 0; i < 46; i++) {
    const q = D() * TAU, d = g.r + 0.2 + D() * 4.5, a = Math.cos(q) * d, b = Math.sin(q) * d, [x, z] = g.at(a, b);
    if (!ok(x, z, 0.3) || (k === 'falls' && M.view(x, z, -2))) continue;
    const r = D();
    if (d > g.r + (k === 'ruins' || k === 'camp' ? 4 : 2.2) && r < 0.4 && ok(x, z, 1.8)) place(k === 'grove' ? 'thicket-p' : 'thicket' + (i & 1), x, z, 0.9 + D() * 0.5, { sink: 0.25 });
    else if (r < 0.55) M.add('fern', x, z, 1.0 + D() * 0.7);
    else if (r < 0.7) place(i & 1 ? 'broad0' : 'broad1', x, z, 0.8 + D() * 0.5);
    else if (r < 0.82) place(i & 1 ? 'bed0' : 'bed1', x, z, 0.8 + D() * 0.4, { n: groundN(x, z, 0.8), sink: 0 });
    else if (k === 'grove' || k === 'camp') M.add('flowers', x, z, 1 + D() * 0.4, { tint: k === 'grove' ? 7 : 1 });
    else shroom(k === 'seal' || k === 'bower' ? 'glow' : 'amber', x, z, 1 + D() * 0.6);
  }
}

export function buildPlaces(M) {
  M.after = [];
  const list = { camp, bower, hollow, ruins, seal, grove, falls };
  for (const [k, fn] of Object.entries(list)) {
    const g = GLADES[k];
    M.E.works.at(g.x, g.z, g.ry, (C) => { C.F = M.F; C.M = M; fn(M, C); }, 140, true);
    M.after.push(() => rim(M, g, k));
  }
  entrance(M);
}
