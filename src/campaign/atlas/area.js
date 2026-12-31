import { clamp, lerp, smooth, rng } from '../../core.js';
import { G } from '../../state.js';
import { QUALITY } from '../../hd/shared.js';
import { caveMapD } from '../../hd/explore/progress.js';
import { CAVE_BOX } from '../../hd/cave/path.js';
import { shapeSet } from '../geo.js';
import { AREAS } from '../registry.js';
import { held } from '../route.js';
import { drawMissingnoMark } from '../../missingno/map.js';
import { refusal } from '../story.js';
import { THEMES, themeOf } from '../build/land/themes.js';
import { PAL, hex, rgb, mixc, shade, toRGB, ink, fnoise, grid, stampShapes, fieldOf, stampLine, canvas, seedOf, tree, building, wave, trace } from './kit.js';

// Top-down paintings of single areas, generated from their definitions. Hidden trails stay off the
// painting until the player finds them.

const has = (k) => !!G.S?.flags?.[k];
const found = (id) => has('xd_' + id);

// ---------- what may be shown ----------
const secrets = new WeakMap();
const offMap = (o) => o && (o.map === false || o.hidden === true || o.secret === true);
const area2 = (sh) => (sh.box[2] - sh.box[0]) * (sh.box[3] - sh.box[1]);

/** The ground shapes that make up a hidden room: the small room around it and the passage into it. */
function nook(D, p) {
  const [x, z] = p.at, r = p.r || 5, solid = D.walk.shapes.filter((sh) => !sh.cut);
  const room = solid.filter((sh) => sh.d(x, z) < 0 && area2(sh) < (r * 4 + 4) ** 2).sort((m, n) => area2(m) - area2(n))[0];
  if (!room || Object.values(D.portals).some((q) => room.d(q.x, q.z) < 0)) return [];
  const out = [room], b = room.box;
  for (const sh of solid) {
    if (sh === room || area2(sh) > area2(room) * 0.6) continue;
    const c = sh.box;
    if (c[0] <= b[2] + 0.5 && c[2] >= b[0] - 0.5 && c[1] <= b[3] + 0.5 && c[3] >= b[1] - 0.5) out.push(sh);
  }
  return out;
}

/** Hidden stretches of an area: [{ id, off, shapes, set }]. */
function secretsOf(D) {
  let s = secrets.get(D);
  if (s) return s;
  s = { list: [], spots: [], owner: new Map() };
  const add = (id, off, shapes) => { if (!shapes.length) return; const q = { id, off, shapes, set: shapeSet(shapes.map((sh) => sh.src), 30) }; s.list.push(q); for (const sh of shapes) s.owner.set(sh, q); };
  for (const sh of D.walk.shapes) {
    if (sh.cut) continue;
    const t = sh.src.trail;
    if (t ? t.kind === 'hidden' || offMap(t) : offMap(sh.src)) { const o = t || sh.src; add(o.id, o.map === false || !o.id, [sh]); }
  }
  for (const p of D.places) {
    if (p.kind !== 'hidden' || p.line) continue;
    const shapes = D.land ? [] : nook(D, p).filter((sh) => !s.owner.has(sh));
    if (shapes.length) add(p.id, p.map === false, shapes); else s.spots.push(p);
  }
  s.openSet = s.list.length ? shapeSet(D.walk.shapes.filter((sh) => !s.owner.has(sh)).map((sh) => sh.src), 30) : D.open;
  secrets.set(D, s);
  return s;
}
const shown = (q) => !q.off && found(q.id);

/** True when a point lies in a secret the player has not found. */
export function concealed(A, x, z) {
  const D = A?.camp; if (!D) return false;
  const s = secretsOf(D);
  if (!s.list.length && !s.spots.length) return false;
  for (const p of s.spots) if (!found(p.id) && Math.hypot(p.at[0] - x, p.at[1] - z) < (p.r || 5)) return true;
  let inside = false;
  for (const q of s.list) {
    if (q.set.d(x, z, 3) > 1.5) continue;
    if (shown(q)) return false;
    inside = true;
  }
  return inside && s.openSet.d(x, z, 4) > (D.land ? 0.5 : -0.6);
}
const secretKey = (D) => secretsOf(D).list.map((q) => (shown(q) ? 1 : 0)).join('');
/** A warp pad worth marking. */
export const padShown = (A, p) => !!p.at && p.map !== false && !concealed(A, p.at[0], p.at[1]) && !(p.to && concealed(A, p.to[0], p.to[1]));
/** An obstacle worth marking. */
export const blockShown = (A, b) => !!b.kind && (b.kind !== 'none' || !!b.name) && b.map !== false && blockShut(b) && !concealed(A, b.x, b.z);

// ---------- looks ----------
const LOOKS = {
  meadow: { trees: ['green', 'green', 'green', 'pine'], woods: 1, hills: 14 },
  forest: { trees: ['forest', 'forest', 'green', 'pine'], woods: 1.5, hills: 12, forest: 0.8 },
  autumn: { trees: ['autumn', 'autumn', 'pine'], woods: 1, hills: 16, autumn: 0.9 },
  rocky: { trees: ['pine', 'pine', 'green'], woods: 0.5, hills: 30, rocky: 0.7 },
  dusk: { trees: ['dusk', 'forest', 'dusk', 'pine'], woods: 0.9, hills: 14, dusk: 0.7 },
  coast: { trees: ['palm', 'green', 'palm', 'pine', 'green'], woods: 0.7, hills: 10 },
  savanna: { trees: ['savanna'], woods: 0.4, hills: 12, savanna: 0.85 },
  city: { trees: ['green', 'green', 'green', 'blossom', 'green'], woods: 0.6, hills: 8 },
  island: { trees: ['palm', 'palm', 'green'], woods: 0.45, hills: 6 },
  volcano: { trees: ['palm', 'palm', 'green'], woods: 0.3, hills: 16, rocky: 0.5, ash: 0.8 },
  ice: { trees: ['snow'], woods: 0.6, hills: 16, ice: 0.85 },
};
const GUESS = { k_route9: 'rocky', k_lavender: 'dusk', k_route12: 'coast', k_vermilion: 'coast', k_safari: 'savanna', k_saffron: 'city', k_celadon: 'city', k_cinnabar: 'island', k_sea: 'island', k_route23: 'rocky', k_indigo: 'rocky' };
const ALIAS = { mountain: 'rocky', rock: 'rocky', earth: 'rocky', sea: 'coast', water: 'coast', beach: 'coast', safari: 'savanna', snow: 'ice', town: 'city', garden: 'city', lavender: 'dusk', swamp: 'dusk' };
const GROUND_LOOK = { savanna: 'savanna', volcanic: 'volcano', dusk: 'dusk', tropical: 'island' };
const treeKind = (k) => (/dusk|gnarled/.test(k) ? 'dusk' : /acacia|baobab/.test(k) ? 'savanna' : /pine|fir|cedar|cypress/.test(k) ? 'pine' : /blossom|cherry|sakura/.test(k) ? 'blossom' : /autumn|maple|ginkgo/.test(k) ? 'autumn' : /palm/.test(k) ? 'palm' : /canopy|great|ancient|willow/.test(k) ? 'forest' : 'green');
function lookOf(D) {
  const pick = (k) => (LOOKS[k] ? k : ALIAS[k]);
  const T = THEMES[D.theme] ? themeOf(D) : null;
  let name = T?.name || (!D.theme && (pick(D.habitat) || pick(D.biome) || GUESS[D.id])) || pick(D.theme) || pick(D.habitat) || pick(D.biome) || 'meadow';
  const strong = [D.habitat, D.biome].map(pick).find((k) => k === 'volcano' || k === 'ice');
  if (strong) name = strong;
  const ground = T ? T.ground : D.look?.ground, preset = GROUND_LOOK[typeof ground === 'string' ? ground : ground?.preset];
  if (preset && !(preset === 'island' && name !== 'volcano')) name = preset;
  else if (T && !ground && (name === 'savanna' || name === 'dusk')) name = 'meadow';
  const L = { name, ...LOOKS[name] }, B = T ? T.biome : D.look?.biome;
  if (B) { L.forest = B.forest || 0; L.autumn = L.savanna ? 0 : B.autumn || 0; L.rocky = B.rocky || 0; }
  L.ref = B?.forest || 0;
  const list = T ? T.trees : D.look?.trees;
  if (Array.isArray(list) && list.length && name !== 'ice' && (T || !['dusk', 'savanna', 'volcano'].includes(name))) {
    const t = list.map(treeKind);
    // keep blossoms an accent
    L.trees = [...t, ...t.filter((k) => k !== 'blossom')];
  }
  const woods = T ? T.woods : D.look?.woods; if (woods !== undefined) L.woods = woods;
  const hills = D.terrain?.hills ?? T?.hills ?? D.look?.hills; if (hills !== undefined) L.hills = hills;
  if (D.scatter === false) L.woods *= 0.35; else if (typeof D.scatter === 'number') L.woods *= clamp(D.scatter, 0.3, 1.5);
  return L;
}
const DUSK = [hex(0x9c9cb8), hex(0x8e88ac), hex(0x6e6a90)], SAV = [hex(0xc8c46a), hex(0xb4b45a), hex(0xa0a052)];

const ROOMS = {
  room: { floor: 0xc8a27a, wall: 0xf0e4cc, trim: 0x7a5a40, bg: 0x1c1822, tex: 'planks' },
  gym: { floor: 0xb4b6c0, wall: 0xe4e4ec, trim: 0x505868, bg: 0x161a26, tex: 'tile' },
  ship: { floor: 0xc89a66, wall: 0xf6f2ea, trim: 0x2a4a80, bg: 0x12203a, tex: 'planks' },
  hideout: { floor: 0x7c808e, wall: 0xb0b4c0, trim: 0xc83a3a, bg: 0x121218, tex: 'tile' },
  tower: { floor: 0x8a80a4, wall: 0xb8aed0, trim: 0x4a4060, bg: 0x120e20, tex: 'tile' },
  office: { floor: 0xc4cad6, wall: 0xf0f2f8, trim: 0x4a6a9a, bg: 0x141a28, tex: 'tile' },
  mansion: { floor: 0x96745a, wall: 0xb8a894, trim: 0x4a3428, bg: 0x16100e, tex: 'planks' },
  cave: { floor: 0x8e7c78, wall: 0xd0b8a0, trim: 0x4e4458, bg: 0x12101a, tex: 'soil' },
  moon: { floor: 0x7a72a0, wall: 0x96a0dc, trim: 0x2c2842, bg: 0x101020, tex: 'soil' },
  ice: { floor: 0xa8d4e8, wall: 0xeaf8ff, trim: 0x5a88b0, bg: 0x0e1a2c, tex: 'soil' },
  center: { floor: 0xf0dcd0, wall: 0xfff4ec, trim: 0xd8402e, bg: 0x221820, tex: 'tile' },
  mart: { floor: 0xd8e4f0, wall: 0xf4f8ff, trim: 0x2a78c8, bg: 0x141c2a, tex: 'tile' },
  electric: { floor: 0xc8c0a0, wall: 0xf4ecc8, trim: 0xd8a020, bg: 0x1a1810, tex: 'tile' },
  garden: { floor: 0x9cc080, wall: 0xe0f0d0, trim: 0x4a7a40, bg: 0x121c14, tex: 'tile' },
  dojo: { floor: 0xc8b080, wall: 0xf0e4c8, trim: 0x8a4a30, bg: 0x1a1410, tex: 'planks' },
  psychic: { floor: 0xb8a0c8, wall: 0xf0d8f4, trim: 0xa04a90, bg: 0x1a1024, tex: 'tile' },
  volcano: { floor: 0xb08a78, wall: 0xf0c0a0, trim: 0xc84a2a, bg: 0x200e0c, tex: 'tile' },
  earth: { floor: 0xb0a088, wall: 0xe0d4bc, trim: 0x6a5a40, bg: 0x18140e, tex: 'tile' },
  league: { floor: 0xa8a8d0, wall: 0xe8e8ff, trim: 0x5a50b0, bg: 0x10102a, tex: 'tile' },
  poison: { floor: 0xb0a0b8, wall: 0xe4d4ec, trim: 0x8a4a90, bg: 0x18101c, tex: 'planks' },
};
const ROOM_GUESS = [[/^ssanne/, 'ship'], [/^hideout|gamecorner/, 'hideout'], [/^tower/, 'tower'], [/^silph|cin_lab/, 'office'], [/^mansion/, 'mansion'], [/^seafoam/, 'ice'],
  [/diglett|rocktunnel|victoryroad|ceruleancave/, 'cave'], [/^verm_gym/, 'electric'], [/^cel_gym/, 'garden'], [/^fuch_gym/, 'poison'], [/^saff_gym/, 'psychic'], [/^cin_gym/, 'volcano'],
  [/^vir_gym/, 'earth'], [/^dojo/, 'dojo'], [/^e4_/, 'league'], [/gym/, 'gym']];
const ROOM_ALIAS = { champion: 'league', rock: 'earth', water: 'office', grass: 'garden', fire: 'volcano', ghost: 'tower', planks: 'planks', wood: 'planks', soil: 'soil' };
function roomOf(D) {
  const pick = (k) => (ROOMS[k] ? k : ROOMS[ROOM_ALIAS[k]] ? ROOM_ALIAS[k] : null);
  const guess = ROOM_GUESS.find(([re]) => re.test(D.id))?.[1];
  const styled = D.style === 'gym' || D.style === 'room' || (D.style === 'cave' && pick(D.biome) === 'ice') ? pick(D.biome) || pick(D.style) : pick(D.style);
  const name = D.standard || styled || pick(D.biome) || guess || (D.cave ? 'cave' : 'room');
  const S = { ...ROOMS[name] }, o = D.shell && typeof D.shell === 'object' ? D.shell : {};
  for (const k of ['floor', 'wall', 'trim', 'bg']) S[k] = toRGB(o[k] ?? S[k], S[k]);
  if (o.tex) S.tex = ROOM_ALIAS[o.tex] || 'tile';
  S.cave = !!D.cave || (S.tex === 'soil' && D.kind !== 'room');
  if (!S.cave && S.tex === 'soil') S.tex = 'tile';
  // keep floors readable against the dark outside
  const lum = (c) => (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11) / 255;
  for (let i = 0; i < 6 && lum(S.floor) < 0.45; i++) S.floor = shade(S.floor, 1.15);
  if (lum(S.floor) > 0.85) S.floor = shade(S.floor, 0.85 / lum(S.floor));
  if (lum(S.wall) < lum(S.floor) + 0.15) S.wall = shade(mixc(S.wall, S.floor, 0.5), 1.55);
  if (lum(S.bg) > 0.15) S.bg = shade(S.bg, 0.15 / lum(S.bg));
  S.glow = lum(S.trim) > 0.5 ? shade(S.trim, 0.5 / lum(S.trim)) : S.trim;
  return S;
}

// ---------- shared ----------
function bounds(D) {
  let b = [...D.box];
  const add = (q) => { if (q && q[0] <= q[2]) b = [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[2]), Math.max(b[3], q[3])]; };
  if (!D.deckSet.empty) add(D.deckSet.box);
  if (!(b[0] <= b[2])) b = [-10, -10, 10, 10];
  for (const q of D.buildings) add([q.x - q.w / 2, q.z - q.d / 2, q.x + q.w / 2, q.z + q.d / 2]);
  for (const p of Object.values(D.portals)) add([p.x - 2, p.z - 2, p.x + 2, p.z + 2]);
  return b;
}

function shapesFor(D) {
  const o = secretsOf(D).owner;
  return o.size ? D.walk.shapes.filter((sh) => !o.has(sh) || shown(o.get(sh))) : D.walk.shapes;
}

function frame(cv, x0, z0, k) { const g = cv.getContext('2d'); g.setTransform(k, 0, 0, k, -x0 * k, -z0 * k); g.lineCap = g.lineJoin = 'round'; return g; }

/** Fills a compiled shape as a vector path. */
function fillShape(g, sh, grow = 0) {
  const s = sh.src;
  if (sh.pts) {
    const P = sh.pts;
    if (P.length === 1) { g.beginPath(); g.arc(P[0][0], P[0][1], Math.max(0.05, P[0][2] + grow), 0, 7); g.fill(); return; }
    g.strokeStyle = g.fillStyle;
    if (P.every((p) => Math.abs(p[2] - P[0][2]) < 0.01)) { g.lineWidth = Math.max(0.1, (P[0][2] + grow) * 2); trace(g, P); g.stroke(); return; }
    for (let i = 1; i < P.length; i++) { g.lineWidth = Math.max(0.1, P[i - 1][2] + P[i][2] + grow * 2); g.beginPath(); g.moveTo(P[i - 1][0], P[i - 1][1]); g.lineTo(P[i][0], P[i][1]); g.stroke(); }
    return;
  }
  g.beginPath();
  if (s.disc) g.arc(s.disc[0], s.disc[1], Math.max(0.05, s.disc[2] + grow), 0, 7);
  else if (s.oval) g.ellipse(s.oval[0], s.oval[1], Math.max(0.05, s.oval[2] + grow), Math.max(0.05, s.oval[3] + grow), 0, 0, 7);
  else if (s.rect) {
    const [x, z, hw, hd, ry = 0, round = 0] = s.rect;
    g.save(); g.translate(x, z); g.rotate(-ry);
    g.roundRect(-hw - grow, -hd - grow, Math.max(0.1, (hw + grow) * 2), Math.max(0.1, (hd + grow) * 2), Math.max(0, round + (round ? grow : 0)));
    g.fill(); g.restore(); return;
  }
  g.fill();
}

function drawDecks(g, D, A) {
  for (const sh of D.deckSet.shapes) {
    if (sh.cut || sh.src.map === false || (sh.src.bare && (sh.src.y ?? 0) < 0)) continue;
    const b = sh.box; if (concealed(A, (b[0] + b[2]) / 2, (b[1] + b[3]) / 2)) continue;
    const col = toRGB(sh.src.col ?? 0xc8945c), edge = rgb(shade(col, 0.6));
    g.save(); g.translate(0.6, 0.8); g.fillStyle = 'rgba(10,40,80,.3)'; fillShape(g, sh, 0.2); g.restore();
    g.fillStyle = edge; fillShape(g, sh, 0.35);
    g.fillStyle = rgb(col); fillShape(g, sh, -0.1);
    g.strokeStyle = 'rgba(80,45,20,.35)'; g.lineWidth = 0.22; g.lineCap = 'butt'; g.beginPath();
    const s = sh.src;
    if (s.rect) {
      const [x, z, hw, hd, ry = 0] = s.rect; g.save(); g.translate(x, z); g.rotate(-ry); g.beginPath();
      if (hw > hd) for (let i = -hw + 1; i < hw; i += 1.4) { g.moveTo(i, -hd); g.lineTo(i, hd); } else for (let i = -hd + 1; i < hd; i += 1.4) { g.moveTo(-hw, i); g.lineTo(hw, i); }
      g.stroke(); g.restore();
    } else if (sh.pts) {
      for (const q of sh.segs) {
        const l = Math.sqrt(q.l2), ux = q.dx / l, uz = q.dz / l;
        for (let d = 0.5; d < l; d += 1.4) { const w = q.aw + (q.dw * d) / l - 0.1, x = q.ax + ux * d, z = q.az + uz * d; g.moveTo(x - uz * w, z + ux * w); g.lineTo(x + uz * w, z - ux * w); }
      }
      g.stroke();
    }
    g.lineCap = 'round';
  }
}

// ---------- outdoors ----------
function paintLand(A, D) {
  const F = A.field && A.field.H ? A.field : null, L = lookOf(D), b = bounds(D), S = secretsOf(D);
  const span = Math.max(b[2] - b[0], b[3] - b[1]), m = clamp(span * 0.18, 24, 42);
  const x0 = b[0] - m, z0 = b[1] - m, w = b[2] - b[0] + m * 2, h = b[3] - b[1] + m * 2;
  const budget = QUALITY.low ? 36000 : 64000, st = Math.max(0.6, Math.sqrt((w * h) / budget));
  const HG = grid(x0, z0, w, h, st), mk = (f = 0) => grid(x0, z0, w, h, st, f), reach = 30;
  const E = fieldOf(HG, [...shapesFor(D), ...D.deckSet.shapes.filter((s) => !s.cut)], reach);
  const hasWater = !D.waterSet.empty || !D.surfSet.empty || !!D.terrain?.sea;
  const WD = fieldOf(HG, D.waterSet.shapes, 30);
  const SF = D.surfSet.empty ? null : fieldOf(HG, D.surfSet.shapes, 30);
  // surf shapes overlap the shore, so drawn water decides the coastline
  if (SF && D.waterSet.empty) WD.D.set(SF.D);
  const hidden = S.list.filter((q) => !shown(q));
  const HD = hidden.length ? fieldOf(HG, hidden.flatMap((q) => q.shapes), 30) : null;
  const roads = D.roadSet.shapes.filter((s) => !s.cut && s.src.map !== false && !(hidden.length && (s.pts ? s.pts.filter((p) => concealed(A, p[0], p[1])).length > s.pts.length / 2 : concealed(A, (s.box[0] + s.box[2]) / 2, (s.box[1] + s.box[3]) / 2))));
  const RD = stampShapes(mk(4), roads, 4);
  const patches = D.patches.filter((p) => !concealed(A, p.x, p.z));
  const TD = mk(4); for (const p of patches) stampLine(TD, [[p.x, p.z]], p.r, 4);
  const paved = D.zoneList.filter((z) => z.pave && z.set);
  const PD = paved.length ? mk(4) : null;
  if (PD) for (const z of paved) { const ins = z.paveInset || 0, T = fieldOf(HG, z.set.shapes, 6 + ins); for (let i = 0; i < T.D.length; i++) PD.D[i] = Math.min(PD.D[i], T.D[i] + ins); }
  // stretches of an outdoor area that are really indoors, such as an underpass
  const under = D.zoneList.filter((z) => z.set && (z.habitat === 'indoor' || z.habitat === 'cave'));

  const { nx, nz } = E, N = nx * nz, seed = seedOf(D.id), ox = (seed % 97) * 0.37;
  const WY = F ? F.waterY : -0.9;
  // sample the baked field once per cell
  const M = F ? new Float32Array(N * 7) : null; // path sand rock tall forest autumn rocky
  const PV = F ? new Float32Array(N) : null;
  let lo = 1e9, hi = -1e9;
  const floorY = F && HD ? F.height(hidden[0].shapes[0].pts?.[0][0] ?? D.start.x, hidden[0].shapes[0].pts?.[0][1] ?? D.start.z) : 0;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, x = x0 + i * st, z = z0 + j * st, e = E.D[k], wd = WD.D[k];
    const n = fnoise(x * 0.02 + ox, z * 0.02);
    const syn = () => {
      let v = (n - 0.5) * 1.5 + (e > 0 ? smooth(1, 14, e) * 1.6 + smooth(4, 30, e) * L.hills * (0.4 + n * 0.8) : 0);
      if (wd < 14) v = wd < 0 ? WY - Math.min(5, -wd * 0.4 + 0.4) : lerp(WY + 0.4, Math.max(v, WY + 0.6), smooth(0, 14, wd));
      return v;
    };
    if (!F) { HG.D[k] = syn(); continue; }
    const fx = clamp((x - F.x0) / F.step, 0, F.nx - 1.001), fz = clamp((z - F.z0) / F.step, 0, F.nz - 1.001), fi = fx | 0, fj = fz | 0, u = fx - fi, v = fz - fj;
    const q = fj * F.nx + fi, q2 = q + F.nx, wa = (1 - u) * (1 - v), wb = u * (1 - v), wc = (1 - u) * v, wd4 = u * v, FH = F.H;
    let hh = FH[q] * wa + FH[q + 1] * wb + FH[q2] * wc + FH[q2 + 1] * wd4;
    const q4 = q * 4, r4 = q2 * 4, bl = (T, c) => (T[q4 + c] * wa + T[q4 + 4 + c] * wb + T[r4 + c] * wc + T[r4 + 4 + c] * wd4) / 255;
    M[k * 7] = bl(F.A, 0); M[k * 7 + 1] = bl(F.A, 1); M[k * 7 + 2] = bl(F.A, 2); M[k * 7 + 3] = bl(F.B, 1);
    if (F.C) { M[k * 7 + 4] = F.C[q4] / 255; M[k * 7 + 5] = F.C[q4 + 1] / 255; M[k * 7 + 6] = F.C[q4 + 2] / 255; PV[k] = bl(F.C, 3); }
    if (e < 0) { if (hh < lo) lo = hh; if (hh > hi) hi = hh; }
    // fill in the valley a hidden trail carves
    if (HD && e > 0 && HD.D[k] < 24 && hh > WY) {
      const t = smooth(24, 6, HD.D[k]) * smooth(0, 4, e);
      hh = lerp(hh, Math.max(hh, floorY + syn()), t);
      M[k * 7] *= 1 - t; M[k * 7 + 3] *= 1 - t; M[k * 7 + 2] *= 1 - t;
    }
    HG.D[k] = hh;
  }
  if (!F || lo > 1e8) { lo = 0; hi = 0; }
  // colour by height above the local ground, so a long climb does not turn to bare rock
  const base = Math.max(0, lo - 1), climb = clamp((hi - lo - 6) / 20, 0, 1);
  const wet = (k) => hasWater && HG.D[k] < WY;

  const img = new ImageData(nx, nz), P = img.data, c = ink(), o = Math.max(1, Math.round(2.5 / st));
  const H = (i, j) => HG.D[(j < 0 ? 0 : j >= nz ? nz - 1 : j) * nx + (i < 0 ? 0 : i >= nx ? nx - 1 : i)];
  let open = false;
  if (SF) { let n = 0; for (let k = 0; k < N; k += 7) if (wet(k)) n++; open = n * 7 > N * 0.6; }
  const ash = hex(0x8a7068), ashSand = hex(0xb4a090), savRock = hex(0xc8a47c), savRock2 = hex(0xa88468), ice = hex(0xdcecf4), tallS = hex(0xa89a40), tallD = hex(0x5e5a90);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, x = x0 + i * st, z = z0 + j * st, hh = HG.D[k], n = fnoise(x * 0.06 + ox, z * 0.06 + 3);
    if (hasWater && hh < WY) {
      c.water((WY - hh) * 1.5 + Math.max(0, -WD.D[k] - 6) * 0.15, n);
      if (SF && open) c.mix(PAL.mid, smooth(2, -6, SF.D[k]) * 0.45 * smooth(1.5, 4, WY - hh)); // the swimmable lane reads lighter
      c.put(P, k * 4); continue;
    }
    const e = E.D[k], wild = smooth(-1, 8, e), nv = smooth(0.4, 0.6, n), rel = (hh - base) * (1 - climb * 0.6);
    let path = smooth(0.8, -0.4, RD.D[k]), tall = smooth(1, -0.8, TD.D[k] + (n - 0.5) * 5), sand = hasWater && !M ? smooth(5, 1.5, WD.D[k] + (n - 0.5) * 4) : 0, rock = 0;
    let fo = L.forest || 0, au = L.autumn || 0, ro = L.rocky || 0, pave = PD ? smooth(1, -1, PD.D[k]) : 0;
    if (M) {
      const q = k * 7;
      path = Math.max(path, M[q]); sand = hasWater ? M[q + 1] : M[q + 1] * 0.4; rock = M[q + 2]; tall = Math.max(tall * 0.9, M[q + 3]);
      fo = Math.max(fo, M[q + 4]); ro = Math.max(ro * 0.8, M[q + 6]); if (!PD) pave = PV[k];
      if (!L.savanna && !L.dusk) au = Math.max(au, M[q + 5]);
      if (L.dusk) fo *= 0.4;
    }
    c.set(PAL.grass).mix(PAL.grass2, nv * 0.8);
    if (wild > 0) c.mix(PAL.wild, wild * 0.9).mix(PAL.wild2, wild * nv * 0.8);
    c.mix(PAL.high, smooth(8, 30, rel) * 0.5);
    if (fo > 0) c.mix(PAL.forest, fo * (0.5 + wild * 0.5)).mix(PAL.forest2, fo * wild * (0.4 + nv * 0.6));
    if (au > 0) c.mix(PAL.autumn, au * 0.85).mix(PAL.autumn2, au * nv * 0.7).mix(PAL.autumnW, au * wild * 0.7);
    if (L.savanna) { const sv = L.savanna * (M ? 1 - smooth(0.1, 0.6, M[k * 7 + 4] - L.ref) : 1); c.mix(SAV[0], sv).mix(SAV[1], sv * nv * 0.7).mix(SAV[2], sv * wild * 0.7); }
    if (L.dusk) c.mix(DUSK[0], L.dusk * 0.8).mix(DUSK[1], L.dusk * nv * 0.7).mix(DUSK[2], L.dusk * wild * 0.7);
    const dx = (H(i + o, j) - H(i - o, j)) / (2 * o * st), dz = (H(i, j + o) - H(i, j - o)) / (2 * o * st), sl = Math.sqrt(dx * dx + dz * dz);
    const rk = Math.max(rock * 0.8, smooth(0.9, 2, sl) * 0.8, smooth(30, 50, rel), ro * (0.15 + wild * 0.5) * (0.6 + nv * 0.6));
    if (rk > 0) c.mix(L.savanna ? savRock : PAL.rock, rk).mix(L.savanna ? savRock2 : PAL.rock2, rk * smooth(15, 40, rel));
    if (L.ash) c.mix(ash, L.ash * (0.2 + wild * 0.7) * (0.6 + 0.4 * smooth(2, 14, rel)));
    if (L.ice) c.mix(ice, L.ice);
    if (!L.ash) c.mix(PAL.snow, smooth(64, 80, rel + (n - 0.5) * 16) * smooth(3, 1.2, sl));
    c.mix(L.ash ? ashSand : PAL.sand, smooth(0.25, 0.6, sand));
    if (pave > 0.02) c.mix(PAL.pave, pave * 0.92);
    if (path > 0.02) c.mix(PAL.pathE, smooth(0.15, 0.45, path) * 0.6).mix(PAL.path, smooth(0.45, 0.75, path));
    if (tall > 0.05) c.mix(L.savanna ? tallS : L.dusk ? tallD : au > 0.5 ? PAL.tallA : PAL.tall, smooth(0.15, 0.45, tall));
    c.lit(clamp(((dx + dz) * 0.9) / Math.sqrt(1 + sl * sl), -1, 1) * (0.3 + 0.7 * wild));
    if (rel > 5 && wild > 0.3) { const f = (rel / 6) % 1; if (f < (sl / 6) * st * 1.2) { c.r *= 0.92; c.g *= 0.92; c.b *= 0.94; } }
    // a soft rim just outside the walkable ground
    if (e > 0 && e < 3) c.mul(0.9 + 0.1 * (e / 3));
    c.put(P, k * 4);
  }
  const low = canvas(nx, nz); low.getContext('2d').putImageData(img, 0, 0);
  const K = Math.min(4, (QUALITY.low ? 800 : 1200) / Math.max(w, h));
  const cv = canvas(w * K, h * K), g0 = cv.getContext('2d');
  g0.imageSmoothingQuality = 'medium'; g0.drawImage(low, -0.5 * st * K, -0.5 * st * K, nx * st * K, nz * st * K);
  const g = frame(cv, x0, z0, K), R = rng(seed);

  // paving joints
  if (PD) {
    g.strokeStyle = 'rgba(150,125,100,.22)'; g.lineWidth = 0.25; g.beginPath();
    for (let z = Math.floor(b[1] / 4) * 4; z < b[3]; z += 4) for (let x = Math.floor(b[0] / 4) * 4; x < b[2]; x += 4) if (PD.near(x + 2, z + 2) < -2) { g.moveTo(x, z); g.lineTo(x + 4, z); g.moveTo(x, z); g.lineTo(x, z + 4); }
    g.stroke();
  }
  // crisp road centres
  g.fillStyle = 'rgba(248,234,204,.75)';
  for (const s of roads) if (s.pts && s.pts[0][2] > 1.3 && !patches.some((p) => s.d(p.x, p.z) < p.r)) fillShape(g, s, -0.6);
  g.fillStyle = 'rgba(70,64,90,.45)';
  for (const z of under) for (const sh of z.set.shapes) if (!sh.cut && sh.pts) fillShape(g, { pts: sh.pts.map((q) => [q[0], q[1], Math.min(q[2], 4)]) });
  // waves
  if (hasWater) {
    g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 0.45; g.beginPath();
    for (let i = 0, n = (w * h) / 160; i < n; i++) { const x = x0 + R() * w, z = z0 + R() * h; if (HG.near(x, z) < WY - 1.2 && HG.near(x + 4, z) < WY - 1.2) wave(g, x, z, 0.65); }
    g.stroke();
  }
  // tufts
  g.strokeStyle = L.savanna || L.autumn > 0.5 ? 'rgba(255,225,150,.8)' : L.dusk ? 'rgba(205,195,255,.7)' : 'rgba(180,236,130,.85)'; g.lineWidth = Math.max(0.4, 1.2 / K); g.beginPath();
  const tf = Math.max(0.6, 2 / K);
  for (const p of patches) for (let i = 0, n = Math.min(120, p.r * p.r * 0.45); i < n; i++) {
    const a = R() * 6.28, d = Math.sqrt(R()) * p.r * 0.9, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
    g.moveTo(x - tf, z - tf); g.lineTo(x, z + tf * 0.7); g.lineTo(x + tf, z - tf);
  }
  g.stroke();

  // walls, hedges and fountains standing on open ground
  const inB = (x, z) => D.buildings.some((q) => Math.abs(q.x - x) < Math.max(q.w, q.d) / 2 + 2.5 && Math.abs(q.z - z) < Math.max(q.w, q.d) / 2 + 2.5);
  for (const q of A.cols || []) {
    if (q.off || E.near(q.x, q.z) > 1.5 || D.blocks.some((o) => o.x === q.x && o.z === q.z)) continue;
    if (q.r) {
      if (q.r < 1.6 || inB(q.x, q.z) || concealed(A, q.x, q.z)) continue;
      g.fillStyle = 'rgba(60,60,70,.35)'; g.beginPath(); g.arc(q.x, q.z, q.r, 0, 7); g.fill();
      g.strokeStyle = 'rgba(255,250,235,.6)'; g.lineWidth = 0.4; g.stroke();
    } else if (Math.max(q.hw, q.hd) >= 2 && !inB(q.x, q.z) && !concealed(A, q.x, q.z)) {
      g.save(); g.translate(q.x, q.z); g.rotate(-(q.ry || 0));
      const hw = Math.max(q.hw, 0.35), hd = Math.max(q.hd, 0.35);
      g.fillStyle = Math.min(q.hw, q.hd) < 1.2 ? 'rgba(50,90,50,.75)' : 'rgba(110,100,110,.6)'; g.fillRect(-hw, -hd, hw * 2, hd * 2);
      g.strokeStyle = 'rgba(30,40,40,.5)'; g.lineWidth = 0.3; g.strokeRect(-hw, -hd, hw * 2, hd * 2); g.restore();
    }
  }
  safe(D.mapPaint, g, { tree, building, A, D });

  drawDecks(g, D, A);

  // woods
  const trees = [], step = 4.8, clear = Object.values(D.portals).filter((p) => !concealed(A, p.x, p.z));
  for (let z = z0; z < z0 + h; z += step) for (let x = x0; x < x0 + w; x += step) {
    const tx = x + R() * step, tz = z + R() * step, roll = R(), pick = R(), s = 2.3 + R() * 1.3;
    const k = clamp(Math.round((tz - z0) / st), 0, nz - 1) * nx + clamp(Math.round((tx - x0) / st), 0, nx - 1), e = E.D[k];
    if (e < 2.5 || wet(k) || WD.D[k] < 4 || (HG.D[k] - base) * (1 - climb * 0.6) > 45) continue;
    if (M && (M[k * 7 + 2] > 0.5 || (hasWater && M[k * 7 + 1] > 0.4) || PV[k] > 0.3 || M[k * 7] > 0.3)) continue;
    const dens = 0.7 * L.woods * smooth(0.34, 0.5, fnoise(tx * 0.035 + ox, tz * 0.035) + (L.forest || 0) * 0.15) + (e < 7 ? 0.15 * L.woods : 0);
    if (roll > dens) continue;
    if (D.buildings.some((q) => Math.abs(q.x - tx) < q.w / 2 + 4 && Math.abs(q.z - tz) < q.d / 2 + 4)) continue;
    if (clear.some((p) => Math.abs(p.x - tx) < 6 && Math.abs(p.z - tz) < 6)) continue;
    let kind = L.trees[Math.floor(pick * L.trees.length)];
    if (M && kind === 'green' && !D.look?.trees && !L.savanna) kind = M[k * 7 + 5] > 0.5 ? 'autumn' : M[k * 7 + 4] > 0.5 ? 'forest' : kind;
    trees.push([tx, tz, s, kind, (roll * 100) | 0]);
  }
  trees.sort((p, q) => p[1] - q[1]);
  for (const t of trees) tree(g, ...t);

  for (const q of D.buildings) if (q.map !== false && !concealed(A, q.door.x, q.door.z)) building(g, q, clamp(Math.min(q.w, q.d) / 7, 1, 2));

  // colour beyond the painting
  let edgeWet = 0, edgeN = 0;
  const sum = [0, 0, 0]; let dry = 0;
  const rim = (k) => { edgeN++; if (wet(k)) { edgeWet++; return; } dry++; sum[0] += P[k * 4]; sum[1] += P[k * 4 + 1]; sum[2] += P[k * 4 + 2]; };
  for (let i = 0; i < nx; i += 3) { rim(i); rim((nz - 1) * nx + i); }
  for (let j = 0; j < nz; j += 3) { rim(j * nx); rim(j * nx + nx - 1); }
  const ground = shade(dry ? sum.map((v) => v / dry) : PAL.wild2, 0.86), bg = edgeWet > edgeN / 2 ? PAL.deep : ground;

  // a coarse surround that carries the rim outward, so wide views never show an edge
  let surround = null;
  const makeBack = () => {
    const ext = Math.max(w, h) * 0.9, bs = (Math.max(w, h) + ext * 2) / 160, bx = x0 - ext, bz = z0 - ext;
    const B = grid(bx, bz, w + ext * 2, h + ext * 2, bs), bimg = new ImageData(B.nx, B.nz), inset = Math.min(w, h) * 0.05;
    for (let j = 0; j < B.nz; j++) for (let i = 0; i < B.nx; i++) {
      const x = bx + i * bs, z = bz + j * bs, n = fnoise(x * 0.03 + ox, z * 0.03);
      const cx = clamp(x + (n - 0.5) * 30, x0 + inset, x0 + w - inset), cz = clamp(z + (fnoise(x * 0.03, z * 0.03 + 9) - 0.5) * 30, z0 + inset, z0 + h - inset);
      const k = Math.round((cz - z0) / st) * nx + Math.round((cx - x0) / st), out = Math.hypot(x - clamp(x, x0, x0 + w), z - clamp(z, z0, z0 + h));
      const isWet = wet(k) || (hasWater && out > 0 && (D.waterSet.d(x, z, 2) < 0 || D.surfSet.d(x, z, 2) < 0));
      if (isWet) c.set(PAL.deep).mix(PAL.mid, (n - 0.4) * 0.5);
      else { c.set(wet(k) ? ground : shade([P[k * 4], P[k * 4 + 1], P[k * 4 + 2]], 0.9)).mix(ground, smooth(0, 60, out)); c.mul(0.9 + n * 0.2); }
      c.put(bimg.data, (j * B.nx + i) * 4);
    }
    const back = canvas(B.nx * 2, B.nz * 2), bgc = back.getContext('2d'), small = canvas(B.nx, B.nz);
    small.getContext('2d').putImageData(bimg, 0, 0); bgc.drawImage(small, 0, 0, back.width, back.height);
    frame(back, bx, bz, 2 / bs);
    const RB = rng(seed + 1), cell = (x, z) => { const i = clamp(Math.round((x - bx) / bs), 0, B.nx - 1), j = clamp(Math.round((z - bz) / bs), 0, B.nz - 1), q = (j * B.nx + i) * 4; return hasWater && bimg.data[q + 2] > bimg.data[q] + 60 && bimg.data[q + 2] > 150; };
    for (let z = bz + ext * 0.4; z < bz + h + ext * 1.6; z += 9) for (let x = bx + ext * 0.4; x < bx + w + ext * 1.6; x += 9) {
      const tx = x + RB() * 9, tz = z + RB() * 9, roll = RB(), pick = RB();
      if (roll > 0.8 * L.woods * smooth(0.36, 0.52, fnoise(tx * 0.035 + ox, tz * 0.035)) || cell(tx, tz)) continue;
      tree(bgc, tx, tz, 3 + RB() * 1.5, L.trees[Math.floor(pick * L.trees.length)], (roll * 100) | 0);
    }
    return { cv: back, x0: bx, z0: bz, w: B.nx * bs, h: B.nz * bs };
  };
  feather(cv, Math.min(cv.width, cv.height) * 0.08);
  return { cv, x0, z0, w: cv.width / K, h: cv.height / K, bg: rgb(bg), box: b, get back() { return (surround ||= makeBack()); } };
}

/** Fades the rim of a painting into the background. */
function feather(cv, f) {
  const g = cv.getContext('2d'), W = cv.width, H = cv.height;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-out';
  for (const [ax, ay, bx, by, rx, ry, rw, rh] of [[0, 0, f, 0, 0, 0, f, H], [W, 0, W - f, 0, W - f, 0, f, H], [0, 0, 0, f, 0, 0, W, f], [0, H, 0, H - f, 0, H - f, W, f]]) {
    const gr = g.createLinearGradient(ax, ay, bx, by); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(rx, ry, rw, rh);
  }
  g.restore();
}

// ---------- indoors ----------
function paintRoom(A, D, S, b, E, x0, z0, w, h, st) {
  const { nx, nz } = E, img = new ImageData(nx, nz), P = img.data, c = ink(), ox = (seedOf(D.id) % 89) * 0.41;
  const wallW = S.cave ? 0.55 : clamp(Math.max(w, h) / 120, 0.35, 0.7), halo = mixc(S.bg, S.glow, S.cave ? 0.6 : 0.22), deep = mixc(shade(S.floor, 0.62), S.trim, 0.3), lite = shade(S.floor, 1.14);
  const px = st;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, x = x0 + i * st, z = z0 + j * st;
    let d = E.D[k];
    if (S.cave) {
      const n = fnoise(x * 0.12 + ox, z * 0.12);
      d += (n - 0.5) * 1.1;
      if (d < 0) {
        const f = fnoise(x * 0.22, z * 0.22 + ox);
        c.set(deep).mix(S.floor, smooth(-0.5, -3.5, d)).mix(lite, smooth(0.5, 0.62, f) * 0.7 * smooth(-1, -4, d));
        c.mix(S.wall, smooth(-wallW - px, -wallW * 0.5, d) * 0.9);
      } else {
        const band = smooth(1.25, 1.45, Math.abs(((d + n * 3) % 3) - 1.5));
        c.set(S.bg).mix(halo, smooth(10, 0, d) * (0.6 + n * 0.8)).mul(1 - band * 0.12 * smooth(10, 2, d));
        c.mix(S.wall, smooth(px, 0, d) * 0.9);
      }
    } else if (d < 0) {
      c.set(S.floor);
      if (S.tex === 'planks') { const row = Math.floor(z / 1.2), f = ((x + row * 3.7) % 6 + 6) % 6; c.mul(0.95 + ((row * 7919) & 7) * 0.012); if (z / 1.2 - row < px / 1.2 || f < px) c.mul(0.9); }
      else { const u = Math.floor(x / 2.5), v = Math.floor(z / 2.5); if ((u + v) & 1) c.mul(0.95); if (x / 2.5 - u < px / 2.5 || z / 2.5 - v < px / 2.5) c.mul(0.93); }
      // inner shadow cast by the north and west walls
      const up = E.D[Math.max(0, j - Math.round(1.2 / st)) * nx + Math.max(0, i - Math.round(0.8 / st))];
      if (up > -0.2) c.mul(0.84);
      c.mul(0.9 + 0.1 * smooth(0, -2.5, d));
    } else if (d < wallW + px) {
      c.set(S.bg).mix(halo, 1).mix(S.wall, smooth(wallW + px, wallW, d));
    } else c.set(S.bg).mix(halo, smooth(6, 0, d) * 0.8);
    c.put(P, k * 4);
  }
  const cv = canvas(nx, nz); cv.getContext('2d').putImageData(img, 0, 0);
  const g = frame(cv, x0 - st / 2, z0 - st / 2, 1 / st);

  // faint plan grid in the dark
  if (!S.cave) {
    g.strokeStyle = 'rgba(255,255,255,.035)'; g.lineWidth = Math.max(st, 0.12); g.beginPath();
    for (let x = Math.ceil(x0 / 5) * 5; x < x0 + w; x += 5) for (let z = z0; z < z0 + h; z += 2.5) if (E.near(x, z) > 3 && E.near(x, z + 2.5) > 3) { g.moveTo(x, z); g.lineTo(x, z + 2.5); }
    for (let z = Math.ceil(z0 / 5) * 5; z < z0 + h; z += 5) for (let x = x0; x < x0 + w; x += 2.5) if (E.near(x, z) > 3 && E.near(x + 2.5, z) > 3) { g.moveTo(x, z); g.lineTo(x + 2.5, z); }
    g.stroke();
  }
  if (D.waterSet && !D.waterSet.empty) { g.fillStyle = rgb(PAL.mid, 0.85); for (const s of D.waterSet.shapes) if (!s.cut) fillShape(g, s); }
  if (D.deckSet) drawDecks(g, D, A);
  // furniture and pillars
  const blocks = D.blocks || [];
  g.fillStyle = rgb(shade(S.cave ? S.bg : S.trim, S.cave ? 1.1 : 0.8), S.cave ? 0.55 : 0.4);
  for (const q of A.cols || []) {
    if (q.off || E.near(q.x, q.z) > 0.5) continue;
    if (blocks.some((o) => o.x === q.x && o.z === q.z)) continue;
    if ((q.r || Math.min(q.hw, q.hd)) < 0.25) continue;
    if (q.r) { g.beginPath(); g.arc(q.x, q.z, q.r, 0, 7); g.fill(); }
    else { g.save(); g.translate(q.x, q.z); g.rotate(-(q.ry || 0)); g.fillRect(-q.hw, -q.hd, q.hw * 2, q.hd * 2); g.restore(); }
  }
  for (const s of D.slides || []) {
    if (!s.at || !s.path?.length || concealed(A, s.at[0], s.at[1])) continue;
    const pts = [s.at, ...s.path];
    const many = D.slides.length > 6;
    trace(g, pts); g.strokeStyle = rgb(S.trim, many ? 0.2 : 0.35); g.lineWidth = 1.1; g.stroke();
    g.fillStyle = rgb(shade(S.trim, 1.2), many ? 0.7 : 0.9);
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1], [bx, bz] = pts[i], l = Math.hypot(bx - ax, bz - az); if (l < 0.5) continue;
      for (let d = 0.6; d < l; d += many ? 3.4 : 2.4) {
        g.save(); g.translate(ax + ((bx - ax) * d) / l, az + ((bz - az) * d) / l); g.rotate(Math.atan2(bz - az, bx - ax));
        g.beginPath(); g.moveTo(0.5, 0); g.lineTo(-0.35, -0.45); g.lineTo(-0.35, 0.45); g.closePath(); g.fill(); g.restore();
      }
    }
  }
  safe(D.mapPaint, g, { tree, building, A, D });
  feather(cv, Math.min(cv.width, cv.height) * 0.05);
  return { cv, x0: x0 - st / 2, z0: z0 - st / 2, w: nx * st, h: nz * st, bg: rgb(S.bg), box: b };
}

function paintIndoor(A, D) {
  const S = roomOf(D), b = bounds(D), span = Math.max(b[2] - b[0], b[3] - b[1]), m = clamp(span * 0.15, 5, 12);
  const x0 = b[0] - m, z0 = b[1] - m, w = b[2] - b[0] + m * 2, h = b[3] - b[1] + m * 2;
  const st = Math.max(0.15, Math.sqrt((w * h) / (QUALITY.low ? 80000 : 140000)));
  const E = stampShapes(grid(x0, z0, w, h, st, 12), shapesFor(D), 12);
  return paintRoom(A, D, S, b, E, x0, z0, w, h, st);
}

// First chapter interiors and Mt. Moon, for the local view.
const legacy = new Map();
function paintLegacy(A) {
  if (A.cave && A.caveD) {
    const dist = caveMapD(A); if (legacy.has(dist)) return legacy.get(dist);
    const b = CAVE_BOX, m = 10, x0 = b[0] - m, z0 = b[1] - m, w = b[2] - b[0] + m * 2, h = b[3] - b[1] + m * 2, st = 0.5;
    const E = grid(x0, z0, w, h, st, 12); E.each([x0, z0, x0 + w, z0 + h], (k, x, z) => { E.D[k] = Math.min(12, dist(x, z)); });
    const S = roomOf({ id: 'cave', style: 'moon', cave: true });
    const r = paintRoom({ ...A, cols: [] }, { id: 'cave' }, S, b, E, x0, z0, w, h, st); legacy.set(dist, r); return r;
  }
  if (legacy.has(A)) return legacy.get(A);
  const hw = A.hw || 8, hd = A.hd || 6, kind = A.out?.kind, m = 5, st = 0.15;
  const D = { id: A.id, standard: kind === 'center' || kind === 'mart' ? kind : null, style: kind === 'gym' ? (A.biome === 'water' ? 'office' : 'earth') : kind === 'lab' || kind === 'museum' ? 'office' : 'room' };
  const E = stampShapes(grid(-hw - m, -hd - m, hw * 2 + m * 2, hd * 2 + m * 2, st, 12), shapeSet([{ rect: [0, 0, hw, hd] }]).shapes, 12);
  const r = paintRoom(A, D, roomOf(D), [-hw, -hd, hw, hd], E, -hw - m, -hd - m, hw * 2 + m * 2, hd * 2 + m * 2, st);
  legacy.set(A, r); return r;
}

const cache = new Map();
/** The painting of one area: { cv, x0, z0, w, h, bg, box, land }. */
export function areaMap(A) {
  const D = A.camp; if (!D) return paintLegacy(A);
  const key = secretKey(D), hit = cache.get(D.id);
  if (hit && hit.key === key && hit.A === A) return hit;
  const r = D.land ? paintLand(A, D) : paintIndoor(A, D); r.key = key; r.A = A;
  cache.delete(D.id); cache.set(D.id, r);
  // keep only the last few paintings in memory
  while (cache.size > 4) { const [id, old] = cache.entries().next().value; old.cv.width = old.cv.height = 1; cache.delete(id); }
  return r;
}
/** Drops the painting of an area that was let go. */
export function forgetMap(A) { const hit = cache.get(A.id); if (hit?.A === A) { hit.cv.width = hit.cv.height = 1; cache.delete(A.id); } }
/** A stand-in for an area that has not been built, painted from its definition alone. */
export function sketchOf(id) { return G.areas?.[id] || (AREAS[id] ? { id, camp: AREAS[id], cols: [] } : null); }

// ---------- live markers ----------
const blockShut = (b) => !(has(b.key) || (!!b.until && held(b.until)));

/** Whether a portal refuses passage right now. */
export const isShut = (p) => !!safe(refusal, p);

/** Exits of an area worth marking: [{ x, z, yaw, to, door, kind }]. */
export function exitsOf(A) {
  const D = A.camp;
  if (!D) {
    if (A.ends) return Object.entries(A.ends).map(([k, e]) => ({ x: e.x, z: e.z, yaw: e.z > 0 ? Math.PI : 0, to: 'world', name: k === 'west' ? 'Mt. Moon Foothills' : 'Route 4', kind: 'exit' }));
    return A.exit ? [{ x: A.exit.x, z: A.exit.z, yaw: Math.PI, to: 'world', kind: 'exit' }] : [];
  }
  const out = [];
  for (const p of Object.values(D.portals)) {
    if (p.map === false || p.door?.map === false || safe(p.hidden) || concealed(A, p.x, p.z)) continue;
    const T = AREAS[p.to];
    out.push({ x: p.x, z: p.z, yaw: p.yaw, to: p.to, p, door: p.door, kind: p.door ? p.door.kind || 'house' : 'exit', dest: T });
  }
  return out;
}
const safe = (f, ...a) => { try { return f ? f(...a) : undefined; } catch { return undefined; } };

export function drawExit(g, x, y, yaw, s, shut) {
  g.save(); g.translate(x, y);
  g.fillStyle = 'rgba(14,22,44,.88)'; g.strokeStyle = shut ? '#ff8a7a' : '#8fe0ff'; g.lineWidth = s * 0.24;
  g.beginPath(); g.arc(0, 0, s, 0, 7); g.fill(); g.stroke();
  if (shut) { g.fillStyle = '#ff8a7a'; g.fillRect(-s * 0.5, -s * 0.16, s, s * 0.32); }
  else {
    g.rotate(-yaw); // yaw faces inward, so the arrow points the other way
    g.strokeStyle = '#d8f6ff'; g.lineWidth = s * 0.28; g.lineCap = g.lineJoin = 'round';
    g.beginPath(); g.moveTo(-s * 0.45, s * 0.22); g.lineTo(0, -s * 0.3); g.lineTo(s * 0.45, s * 0.22); g.stroke();
  }
  g.restore();
}

export function drawBlock(g, b, x, y, s) {
  g.save(); g.translate(x, y); g.lineWidth = s * 0.3; g.strokeStyle = '#16203a';
  if (b.kind === 'cut') { g.fillStyle = '#8ad860'; g.beginPath(); g.arc(0, 0, s, 0, 7); g.stroke(); g.fill(); g.fillStyle = '#3f8a3a'; g.beginPath(); g.arc(s * 0.15, s * 0.15, s * 0.45, 0, 7); g.fill(); }
  else if (b.kind === 'strength') { g.fillStyle = '#b8ac9c'; g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(Math.cos(i * 1.047) * s, Math.sin(i * 1.047) * s); g.closePath(); g.stroke(); g.fill(); }
  else { g.fillStyle = '#ff6a50'; g.fillRect(-s, -s * 0.55, s * 2, s * 1.1); g.strokeRect(-s, -s * 0.55, s * 2, s * 1.1); }
  g.restore();
}

export function drawPad(g, x, y, s) {
  g.save(); g.fillStyle = 'rgba(120,80,220,.85)'; g.strokeStyle = '#e8d8ff'; g.lineWidth = s * 0.28;
  g.beginPath(); g.arc(x, y, s, 0, 7); g.fill(); g.stroke();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, s * 0.35, 0, 7); g.fill(); g.restore();
}

export function drawService(g, kind, x, y, s) {
  const col = kind === 'center' ? '#ef4b3f' : kind === 'mart' ? '#3a7ee0' : kind === 'gym' ? '#e8a020' : null; if (!col) return;
  g.save(); g.translate(x, y); g.fillStyle = col; g.strokeStyle = '#fffaf0'; g.lineWidth = s * 0.25;
  g.beginPath(); g.arc(0, 0, s, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#fff';
  if (kind === 'center') { g.fillRect(-s * 0.55, -s * 0.18, s * 1.1, s * 0.36); g.fillRect(-s * 0.18, -s * 0.55, s * 0.36, s * 1.1); }
  else if (kind === 'mart') { g.fillRect(-s * 0.45, -s * 0.2, s * 0.9, s * 0.7); g.lineWidth = s * 0.16; g.beginPath(); g.arc(0, -s * 0.2, s * 0.25, Math.PI, 0); g.stroke(); }
  else { g.beginPath(); g.moveTo(0, -s * 0.6); g.lineTo(s * 0.5, 0); g.lineTo(0, s * 0.6); g.lineTo(-s * 0.5, 0); g.closePath(); g.fill(); }
  g.restore();
}

/** The discovered hidden trails of an area, as a mint thread over the floor. */
export function drawFound(g, A, tx, ty, k, u) {
  const D = A.camp; if (!D) return;
  drawMissingnoMark(g, A, tx, ty, k, u);
  const list = D.trails.filter((t) => t.kind === 'hidden' && t.map !== false && found(t.id)); if (!list.length) return;
  g.save(); g.lineCap = g.lineJoin = 'round';
  const w = Math.max(1.1 * k, 1.8 * u);
  for (const t of list) {
    trace(g, t.pts, tx, ty);
    g.strokeStyle = 'rgba(15,58,68,.7)'; g.lineWidth = w * 1.9; g.stroke();
    g.strokeStyle = '#e9fbe9'; g.lineWidth = w; g.stroke();
    g.setLineDash([w * 1.6, w * 2.2]); g.strokeStyle = '#2fb894'; g.lineWidth = w * 0.8; g.stroke(); g.setLineDash([]);
  }
  g.restore();
}
