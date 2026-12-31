import * as THREE from 'three';
import { G } from '../../state.js';
import { rng, clamp } from '../../core.js';
import { QUALITY } from '../../hd/shared.js';
import { barrel, crate } from '../../hd/town/props.js';
import { lantern } from '../../hd/town/parts.js';
import { trawler, floatLamp } from '../../hd/world/regions/cape/boats.js';
import { gulls } from '../../hd/world/regions/cape/fx.js';
import { tent, campTable, starScope, armillary, menhir, chest, chestLid, star } from '../../hd/world/trails/cape/props.js';
import { netRack, gullPost } from '../../hd/world/trails/cerulean/props.js';
import { stoneLantern } from '../../hd/world/regions/pewter/stone.js';
import * as Sea from '../chapters/cinnabar/scene/sea-kit.js';
import * as SP from '../chapters/cinnabar/scene/sea-props.js';
import { palm, leafy, duneGrass, shrub, cycad } from '../chapters/cinnabar/scene/sea-flora.js';
import { Rocks, STONE } from '../chapters/cinnabar/scene/sea-rock.js';
import { SeaKit, clothMat, leafMat } from '../chapters/cinnabar/scene/sea-mat.js';
import { nearestOpen } from '../../nav.js';
import { lettering, boulder, count, seg } from '../build/traversal/kit.js';
import { fxOf, splash } from '../build/traversal/fx.js';
import { decals, swellOf, FOAM, GLOW, GATE } from './view/surf.js';
import { viewer, headless, seedOf } from './view/common.js';
import { has } from './common.js';
import { play, tickWaters } from './waters-story.js';

// Colliders, scenery and floating game pieces for the water laid out in waters.js.

const { C, SFX, TAU, HP, paint, gloss, wood, bamboo } = Sea;
const watersOf = (S) => S.flows.find((f) => f.waters)?.waters;
const busySpots = (W) => [...Object.values(W.at), ...W.finds.map((f) => f.at)];
const roomy = (W, x, z, m = 1.5) => busySpots(W).every(([a, b]) => Math.hypot(a - x, b - z) > m + 0.5) && W.solids.every(([a, b, r]) => Math.hypot(a - x, b - z) > r + m);

/** Runs while an outdoor area is built, so trees join the area's own plants. */
export function dressWaters(ctx, S) {
  const W = watersOf(S); if (!W || !ctx.add || W.look === 'sea') return;
  const R = rng(seedOf(W.area)), wy = ctx.WATER_Y, D = ctx.D;
  for (const p of W.props) if (p.plant) ctx.add(p.plant, p.x, p.z, p.s || 1, { r: R() * TAU });
  const lake = W.look === 'lake' || W.look === 'safari';
  for (const I of W.isles) {
    const ring = (a, o) => [I.x + Math.cos(a) * (I.rx + o), I.z + Math.sin(a) * (I.rz + o)];
    for (let i = 0; i < count(I.rx * 2.2, 6); i++) {
      const a = R() * TAU, k = R();
      if (lake) {
        const [x, z] = ring(a, -0.4 + R() * 1.2);
        if (k < 0.45) ctx.add(W.look === 'safari' && k < 0.15 ? 'safariPapyrus' : 'reeds', x, z, 0.8 + R() * 0.5, { y: Math.max(ctx.height(x, z), wy - 0.2) });
        else if (k < 0.65) { const [lx, lz] = ring(a, 1.5 + R() * 3.5); if (D.waterSet.d(lx, lz) < -1) ctx.add('lily', lx, lz, 1 + R() * 0.7, { y: wy + 0.02 }); }
        else if (k > 0.9) ctx.add('rock', x, z, 0.6 + R() * 0.5);
        const [fx, fz] = ring(a, -2 - R() * 1.5);
        if (I.green > 0.4 && roomy(W, fx, fz, 0.8)) ctx.add('flowers', fx, fz, 0.9, { tint: i % 4 });
      } else {
        const [x, z] = ring(a, -1.2 - R() * 2);
        if (!roomy(W, x, z, 0.6)) continue;
        if (k < 0.4) ctx.add('shells', x, z, 1.3);
        else if (I.green > 0 && k < 0.8) ctx.add('dunegrass', x, z, 1.1);
        else if (k > 0.93) ctx.add('driftwood', x, z, 0.8);
      }
    }
  }
  // reeds and lilies along carved inlets
  for (const [cx, cz, r] of W.clear) for (let i = 0; i < count(r * 2, 4); i++) {
    const a = R() * TAU, d = r * (0.5 + R() * 0.6), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, w = D.waterSet.d(x, z, 10);
    if (W.isles.some((I) => Math.hypot(x - I.x, z - I.z) < I.rx + 2)) continue;
    if (Math.abs(w) < 1) ctx.add(i % 6 ? 'reeds' : 'rock', x, z, 0.9 + R() * 0.6, { y: Math.max(ctx.height(x, z), wy - 0.2) });
    else if (w < -1.5 && w > -4 && i % 5 === 0) ctx.add('lily', x, z, 1 + R() * 0.6, { y: wy + 0.02 });
    else if (w > 4 && w < 9 && i % 9 === 0 && D.walk.d(x, z, 10) > 3 && W.look === 'safari') ctx.add(i % 2 ? 'palm' : 'willow', x, z, 1 + R() * 0.3);
  }
}

// ---------------------------------------------------------------- props, authored at the origin facing +Z

function hut(K, B, p) {
  const col = p.col || C.coral, r = 2.0, f = 0.45;
  K.mat(0xc89868, 'planks'); K.cyl(0, -0.6, 0, r + 0.5, r + 0.5, f + 0.6, 8, { a0: TAU / 16 });
  wood(K, C.woodDark); K.box(0, 0.05, r + 0.7, 1.4, 0.4, 0.6, { b: 0.03 });
  K.mat(0xf4e6c8, 'boards'); K.cyl(0, f, 0, r - 0.2, r - 0.2, 2.3, 8, { a0: TAU / 16, top: false });
  paint(K, col); K.cyl(0, f, 0, r - 0.16, r - 0.16, 0.7, 8, { a0: TAU / 16, top: false });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + TAU / 16; bamboo(K, [Math.cos(a) * (r - 0.15), f, Math.sin(a) * (r - 0.15)], [Math.cos(a) * (r - 0.15), f + 2.4, Math.sin(a) * (r - 0.15)], 0.1); }
  const zf = (r - 0.2) * Math.cos(TAU / 16);
  wood(K, C.woodDark); K.box(0, f + 0.95, zf, 1.0, 1.9, 0.12, { b: 0.02 });
  K.mat(0x2a3a4a); K.box(0, f + 0.9, zf + 0.05, 0.8, 1.75, 0.06, { b: 0 });
  for (const s of [-1, 1]) {
    K.push(0, 0, 0, s * HP);
    wood(K, C.woodDark); K.box(0, f + 1.4, zf, 1.0, 0.8, 0.1, { b: 0.02 });
    K.mat(0xffc070, 'plain', SFX.lamp); K.box(0, f + 1.4, zf + 0.04, 0.8, 0.6, 0.06, { b: 0 });
    K.pop();
  }
  Sea.thatchCone(K, 0, f + 2.25, 0, r + 1.1, 2.6, { seg: 20, tiers: 4 });
  if (p.text) {
    for (const s of [-1, 1]) bamboo(K, [s * 1.1, f + 1.9, zf + 0.5], [s * 1.1, f + 2.6, zf + 0.5], 0.05);
    Sea.board(B, K, p.text, 0, f + 2.25, zf + 0.55, 2.3, 0.5, { frame: C.white, style: { bg: '#' + col.toString(16).padStart(6, '0'), fg: '#ffffff' } });
  }
  Sea.flagPole(K, B.W, 0, f + 4.9, 0, 1.6, 1.5, 0.8, [col, C.white, col]);
  for (const s of [-1, 1]) lantern(K, s * 0.85, f + 1.6, zf + 0.25, 1.1);
}

function clam(K) {
  boulder(K, 0, 0.05, 0, 1.2, 0.45, 1.0, 0xc8b8a0, { round: true });
  K.push(0, 0.45, 0.3, 0, -HP + 0.15); Sea.scallop(K, 1.3, 0xffc8c0, SFX.pearl); K.pop();
  K.push(0, 0.5, -0.1, 0, -0.35); Sea.scallop(K, 1.4, 0xffb0b8, SFX.pearl); K.pop();
  K.mat(0xfff4f0, 'plain', SFX.pearl); K.ball(0, 0.85, 0.25, 0.32, 0.32, 0.32, 14, 10, { ao: 0.1 });
}

function cargo(K, B, p) {
  const s = clamp((p.r || 0.9) / 0.9, 0.6, 1.1);
  K.push(0, 0, 0, 0, 0, 0, s);
  crate(K, 0.9, 0xb89468); K.push(0.95, 0, 0.2, 0.5); crate(K, 0.65, 0xa88458); K.pop();
  K.push(0.05, 0.9, 0, 0.6); crate(K, 0.55, 0xc8a478); K.pop();
  K.push(-0.85, 0, 0.3); barrel(K, 0.85); K.pop();
  K.pop();
}

function cairn(K) {
  [[0.7, 0.3], [0.55, 0.26], [0.42, 0.22], [0.3, 0.18], [0.18, 0.13]].reduce((y, [r, h], i) => { boulder(K, (i % 2) * 0.06, y + h * 0.8, 0, r, h, r * 0.9, i % 2 ? 0xa8a498 : 0x98948a, { round: true, moss: 0.3 }); return y + h * 1.5; }, -0.1);
}

/** A small lakeside shrine with a hanging bell. */
function shrine(K) {
  K.mat(0xb8b0a4, 'masonry'); K.box(0, -0.2, 0, 2.4, 1.2, 2.0, { b: 0.06 });
  K.mat(0xd0c8b8, 'stone'); K.box(0, 0.45, 0, 2.5, 0.14, 2.1, { b: 0.03 }); K.box(0, 0.1, 1.2, 1.3, 0.4, 0.5, { b: 0.03 });
  for (const x of [-0.85, 0.85]) for (const z of [-0.65, 0.65]) { paint(K, 0xc8402e); K.cyl(x, 0.5, z, 0.11, 0.1, 2.0, 8); }
  K.mat(0x8a5a3a, 'planks'); K.box(0, 1.4, -0.6, 1.7, 1.8, 0.12, { b: 0.02 });
  paint(K, 0xa83428); K.box(0, 2.5, 0, 2.2, 0.22, 1.8, { b: 0.03 });
  K.mat(0x3c4a78, 'shingle');
  K.push(0, 2.6, 0, HP / 2, 0, 0, [1.15, 1, 1]); K.lathe(0, 0, 0, [[0, 0, 0.6], [1.9, 0.05], [1.5, 0.2], [0.8, 0.7], [0.1, 1.25], [0, 1.3]], 4, { crease: 0.9 }); K.pop();
  gloss(K, C.brass); K.lathe(0, 3.8, 0, [[0.15, 0], [0.08, 0.3], [0.14, 0.4], [0, 0.8]], 8);
  K.lathe(0, 1.75, 0.3, [[0.28, 0], [0.22, 0.15], [0.18, 0.4], [0, 0.5]], 10);
  K.mat(0xe8e0d0, 'rope'); K.rod([0, 1.8, 0.3], [0, 0.9, 0.3], 0.04, 0.04, 5);
  K.mat(0xffc060, 'plain', SFX.lamp); K.ball(0, 1.3, -0.45, 0.25, 0.3, 0.1, 10, 6, { ao: 0 });
}

function post(K, B, p) {
  wood(K, C.woodDark); K.cyl(0, -0.4, 0, 0.12, 0.1, 3.6, 7);
  Sea.flag(K, B.W, 0, 3.1, 0, 1.4, 0.8, [p.col || C.sun, C.white], { pennant: true });
  K.push(0, 1.4, 0.14); Sea.lifeRing(K, 0, 0, 0, 0.34, C.orange); K.pop();
}

function signpost(K, B, p) {
  Sea.piling(K, 0, 0, -5, 4.4, 0.18, 0); Sea.ropeWrap(K, 0, 1.2, 0, 0.18);
  paint(K, C.aqua); K.lathe(0, 4.4, 0, [[0.3, 0], [0.3, 0.08], [0, 0.45]], 8);
  K.push(0, 3.6, 0, Math.atan2(p.to[0] - p.x, p.to[1] - p.z) - HP);
  wood(K, C.woodLight); K.extrude([[-0.2, -0.4], [3.2, -0.4], [3.7, 0], [3.2, 0.4], [-0.2, 0.4]], 0.18, 0.3, { b: 0.03 });
  const st = { bg: '#e8c088', fg: '#4a2a14', shadow: null };
  B.text(K, p.text, 1.6, 0, 0.31, 3.1, 0.7, st);
  K.push(1.6, 0, 0.17, Math.PI); B.text(K, p.text, 0, 0, 0, 3.1, 0.7, st); K.pop();
  K.pop();
}

const PROPS = {
  hut, clam, cargo, cairn, shrine, post, sign: signpost,
  tent: (K, B, p) => tent(K, p.col || 0x3a5aa8, 0xf0c860),
  scope: (K) => starScope(K),
  orrery: (K) => armillary(K),
  stone: (K) => menhir(K, 2.2 + K.R() * 0.8),
  table: (K) => campTable(K, 0x8aa8e0),
  rack: (K) => netRack(K, 2.4),
  pots: (K) => { SP.lobsterPot(K); K.push(0.1, 0.5, 0, 0.6); SP.lobsterPot(K); K.pop(); K.push(0.9, 0, 0.3); SP.ropeCoil(K); K.pop(); },
  boat: (K, B, p) => { K.push(0, 0.25, 0, 0, -0.05, 0.12); SP.rowboat(K, p.col); K.pop(); },
  parasol: (K, B, p) => SP.beachSet(K, p.col),
  boards: (K) => SP.boardRack(K, 4),
  pole: (K, B, p) => { Sea.flagPole(K, B.W, 0, 0, 0, 6, 2.4, 1.3, [p.col, C.coral, p.col], { r: 0.09 }); },
  castle: (K) => SP.sandcastle(K),
  drift: (K) => SP.driftwood(K, 3, 0.25),
  lantern: (K) => stoneLantern(K, 1.6),
  trawler: (K, B, p) => trawler(K, p.col),
  crystals: (K, B, p) => {
    const cave = B.look === 'cave';
    Sea.cluster(K, 0, 0, 0, p.s || 1, cave ? [0x70c8ff, 0xa080ff, 0x60e0e0] : [C.ice, 0xc8ecff, 0x70b8f0], cave ? SFX.gem : SFX.ice, 6);
  },
};
const AFLOAT = { sign: 1, trawler: 1 };

// ---------------------------------------------------------------- game pieces

const PIECES = {
  crate(K) {
    K.push(0, -0.35, 0, 0, 0.12, 0.1); crate(K, 1.1, 0xc89860);
    paint(K, C.coral); K.box(0, 0.75, 0, 1.14, 0.16, 1.14, { b: 0 });
    wood(K); K.cyl(0.3, 1.1, 0.3, 0.04, 0.03, 1.3, 5);
    paint(K, C.sun); K.extrude([[0.3, 2.4], [1.0, 2.2], [0.3, 2.0]], 0.28, 0.32, { b: 0 });
    K.pop();
    Sea.swimRing(K, 0, 0.05, 0, 0.95, 0.2, C.orange);
  },
  ball(K) { SP.beachBall(K, 0, 0.4, 0, 0.65); },
  pot(K) {
    K.push(0, -0.15, 0, 0, 0, 0.1, 1.4); SP.lobsterPot(K); K.pop();
    gloss(K, C.orange); K.ball(0.9, 0.15, 0.3, 0.35, 0.35, 0.35, 10, 7);
    gloss(K, C.white); K.lathe(0.9, 0.1, 0.3, [[0.36, 0], [0.36, 0.12]], 10);
    wood(K); K.cyl(0.9, 0.4, 0.3, 0.03, 0.03, 1.2, 4);
    paint(K, C.red); K.extrude([[0.9, 1.6], [1.5, 1.42], [0.9, 1.25]], 0.28, 0.32, { b: 0 });
  },
  lamp(K) {
    K.push(0, 0, 0, 0, 0, 0, 2.2); floatLamp(K); K.pop();
    K.mat(0xffb050, 'plain', SFX.gem); K.lathe(0, 0.2, 0, [[0.4, 0], [0.52, 0.5], [0.4, 0.95]], 8);
  },
  float(K) {
    paint(K, 0xf0a030); K.lathe(0, -0.3, 0, [[0.3, 0], [0.6, 0.3], [0.5, 0.6], [0, 0.65]], 10);
    K.mat(0xd0d8e0); K.cyl(0, 0.3, 0, 0.05, 0.04, 1.1, 5);
    K.mat(0x70ffd0, 'plain', SFX.gem); K.ball(0, 1.5, 0, 0.25, 0.25, 0.25, 10, 7, { ao: 0 });
  },
};

function hoop(K, R, col, lit) {
  const n = 12, fx = lit ? SFX.gem : SFX.enamel;
  for (let i = 0; i < n; i++) {
    K.mat(i % 2 ? C.white : col, 'plain', i % 2 && lit ? SFX.lamp : fx);
    K.push(0, R * 0.55, 0, 0, 0, (i / n) * TAU); K.torus(0, 0, 0, R, lit ? 0.3 : 0.22, 5, 7, TAU / n); K.pop();
  }
  for (const s of [-1, 1]) { paint(K, col); K.ball(s * R * 0.84, 0.05, 0, 0.7, 0.45, 0.9, 10, 6); }
  if (lit) { K.mat(0xffd040, 'plain', SFX.gem); star(K, 0, R * 1.55 + 0.9, -0.08, 0.8, 0.16); }
}

function piece(fn) {
  const K = new SeaKit(11); fn(K);
  const m = K.build(undefined, { cast: false }); K.release();
  return m;
}

// ---------------------------------------------------------------- static scenery

function scenery(A, W, root, wy) {
  const seed = seedOf(W.area), R = rng(seed), T = lettering();
  const H = (x, z) => (A.field ? A.field.height(x, z) : A.ground(x, z));
  const B = { W: new SeaKit(seed + 1), look: W.look, text: (K, ...a) => T.add(K, ...a) };
  const sea = W.look === 'sea', groups = new Map(), cast = !A.indoor && !QUALITY.low;
  const groupAt = (x, z) => {
    const key = sea ? `${Math.floor((x + 60) / 110)},${Math.floor((z + 40) / 110)}` : 'all';
    let g = groups.get(key);
    if (!g) groups.set(key, (g = { K: new SeaKit(seed + groups.size * 7 + 3), L: new SeaKit(seed + 5), rocks: new Rocks(wy, seed + 9) }));
    return g;
  };
  const D = decals(A, wy), foam = (x, z, r, out = 1.4) => D.disc(x, z, r + out, [FOAM, r, R(), r / (r + out)]);

  for (const p of W.props) {
    const g = groupAt(p.x, p.z);
    if (p.kind === 'tree') {
      if (p.plant) continue;
      const I = W.isles.find((q) => Math.hypot(q.x - p.x, q.z - p.z) < q.rx + 2) || { x: p.x - 1, z: p.z };
      palm(g.K, g.L, p.x, H(p.x, p.z) - 0.1, p.z, { h: p.h || 7, dir: Math.atan2(p.z - I.z, p.x - I.x), lean: 2.2, lite: QUALITY.k < 0.6 });
      continue;
    }
    if (p.kind === 'stack') {
      g.rocks.pal = p.cold ? STONE.cold : STONE.warm;
      const top = g.rocks.stack(p.x, p.z, 5, p.h, p.cold ? { snow: 0.6, turf: 0 } : { turf: 0.55 });
      g.rocks.pal = STONE.warm;
      if (!p.cold) palm(g.K, g.L, top[0], top[1] - 0.5, top[2], { h: 5, lean: 1.8, lite: true });
      foam(p.x, p.z, 5.5, 3);
      continue;
    }
    const fn = PROPS[p.kind]; if (!fn || p.when) continue;
    const y = AFLOAT[p.kind] ? wy : H(p.x, p.z);
    g.K.push(p.x, y, p.z, p.ry); fn(g.K, B, p); g.K.pop();
    if (AFLOAT[p.kind]) foam(p.x, p.z, p.kind === 'sign' ? 0.3 : 2.2);
  }

  if (sea) for (const I of W.isles) {
    const g = groupAt(I.x, I.z), ring = (a, k) => [I.x + Math.cos(a) * I.rx * k, I.z + Math.sin(a) * I.rz * k];
    if (I.cold) {
      // a cap of snow over the sand
      g.K.mat(0xf2f8ff, 'plaster');
      g.K.grid(seg(36, 20), 8, (u, v) => {
        const a = u * TAU, e = 0.86 + 0.07 * Math.sin(a * 3 + 1) + 0.04 * Math.sin(a * 7), k = v * e;
        const [x, z] = ring(a, k);
        // clear the coarser terrain mesh
        const y = Math.max(H(x, z), H(x + 1.5, z), H(x - 1.5, z), H(x, z + 1.5), H(x, z - 1.5));
        return [x, v > 0.99 ? H(x, z) - 0.25 : y + 0.06 + 0.06 * (1 - v), z];
      }, { n: () => [0, 1, 0] });
    }
    for (let i = 0, n = 0; i < 80 && n < count(I.rx * 1.6, 5); i++) {
      const [x, z] = ring(R() * TAU, 0.35 + R() * 0.5), y = H(x, z), k = R();
      if (!roomy(W, x, z, 1.2)) continue;
      n++;
      if (I.cold) { if (k < 0.4) Sea.cluster(g.K, x, y, z, 0.4 + R() * 0.3, [C.ice], SFX.ice, 3); else g.rocks.stone(x, y, z, 0.4 + R() * 0.4, { col: STONE.cold[0], snow: 0.7 }); }
      else if (A.field.mask('grass', x, z) > 0.5) { if (k < 0.3) shrub(g.K, g.L, x, y, z, 0.6, Sea.HIBISCUS); else leafy(g.L, x, y, z, 0.8 + R() * 0.4); }
      else if (I.green > 0 && k < 0.5) { if (k < 0.15) cycad(g.L, x, y, z, 0.8); else duneGrass(g.L, x, y, z, 0.9 + R() * 0.4); }
      else Sea.starfish(g.K, x, y + 0.03, z, 0.25, [0xff7a50, 0xffa040, 0xf06a90][i % 3]);
    }
    // a few shore stones on the side away from visitors
    const host = busySpots(W).find(([x, z]) => Math.hypot(x - I.x, z - I.z) < I.rx) || [I.x, I.z - 1];
    const back = Math.atan2(I.z - host[1], I.x - host[0]);
    for (let i = 0; i < 5; i++) {
      const [x, z] = ring(back + (i - 2) * 0.28, 1.0 + R() * 0.08);
      g.rocks.stone(x, wy, z, 0.7 + R() * 0.9, I.cold ? { col: STONE.cold[1], snow: 0.6 } : { turf: 0.2 });
    }
    if (I.green > 0) for (const s of [-1, 1]) {
      const [x, z] = ring(back + Math.PI + s * 0.55, 1.05);
      g.K.push(x, wy, z); gullPost(g.K, 1.6, s > 0); g.K.pop();
    }
  }

  for (const [x, z, r] of W.rocks || []) {
    const { K } = groupAt(x, z);
    K.mat(0x7a7aa8, 'stone'); K.lathe(x, 0, z, [[r + 1.2, -3, 0.5], [r + 0.5, -0.6, 0.7], [r + 0.15, -0.05, 0.95], [r - 0.2, 0.02], [0, 0.02]], seg(20, 12));
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * TAU, q = 0.45 + R() * 0.4;
      if (Math.abs(Math.sin(a)) < 0.5 && Math.cos(a) * x < 0) continue; // leave the side facing the crossing open
      boulder(K, x + Math.cos(a) * (r + 0.3), -0.25, z + Math.sin(a) * (r + 0.3), q * 1.3, q, q * 1.2, 0x6a6a98);
    }
  }

  const culled = [];
  const put = (m, far) => {
    if (!m) return;
    m.matrixAutoUpdate = false; m.name = 'hm-waters'; root.add(m);
    if (far && sea) culled.push({ m, s: m.geometry.boundingSphere, far });
  };
  for (const g of groups.values()) {
    put(g.K.build(undefined, { cast }), 300); put(g.L.build(leafMat(), { cast }), 240); put(g.rocks.build(), 400);
    g.K.release(); g.L.release();
  }
  put(B.W.build(clothMat(), { cast: false })); B.W.release();
  put(T.mesh());
  put(D.mesh('hm-waters-foam'));
  if (sea) root.add(gulls(W.isles.filter((I) => !I.cold).map((I) => [I.x, 12, I.z, 10, 4])));
  return culled;
}

// ---------------------------------------------------------------- runtime

export function createWaters(A, W, K) {
  const pl = K.P, wy = W.y ?? A.field?.waterY ?? -0.9;
  for (const [x, z, r, tall] of W.solids) A.addCol({ x, z, r, tall });
  const S = { W };
  S.busy = () => play.race?.area === W.area;
  S.move = (mx, mz, dt) => tickWaters(K.api, W, dt);

  let fx = null;
  const C = G.campaign;
  if (C && !C.waters) {
    // a race ends when the rider leaves its area
    const enter = C.enter; C.waters = true;
    C.enter = (B) => { if (play.race && (play.race.area !== B.id || play.race.save !== G.S)) play.race = null; return enter(B); };
  }
  S.enter = () => {
    play.fx = fx;
    // a save made where something now stands steps aside
    if (A.blocked(pl.x, pl.z, 0.3) && W.solids.some(([x, z, r]) => Math.hypot(pl.x - x, pl.z - z) < r + 0.5)) {
      const q = nearestOpen(A, pl.x, pl.z); if (q) G.campaign.place(q.x, q.z);
    }
  };
  if (headless()) return S;

  const root = new THREE.Group(); root.name = 'hm-waters'; A.scene.add(root);
  const culled = scenery(A, W, root, wy);
  const sea = swellOf(A), swell = (x, z) => (sea ? sea.height(x, z) : 0);
  const mark = (x, z, r, kind, tint = 0) => { const D = decals(A, wy); D.disc(x, z, r, [kind, r, (x * 0.137) % 1 + 1, tint]); const m = D.mesh('hm-waters-mark'); root.add(m); return m; };

  const picks = [], hoops = [], shown = [];
  for (const g of Object.values(W.games)) {
    if (g.kind === 'gather') { const proto = piece(PIECES[g.look]); g.pts.forEach(([x, z], i) => {
      const m = i ? proto.clone() : proto; m.position.set(x, wy, z); m.rotation.y = i * 1.7; root.add(m);
      picks.push({ g, key: g.keys[i], x, z, m, d: mark(x, z, Math.min(g.r, 3), GLOW, g.look === 'float' ? 1 : 0), ph: i * 2.1 });
    }); }
    if (g.kind === 'race') {
      const R = g.r * 0.8;
      const lit = piece((k) => hoop(k, R, 0xffb020, true)); root.add(lit);
      const next = piece((k) => hoop(k, R, 0x30b8e8, false)); root.add(next);
      const after = next.clone(); root.add(after);
      const yaw = g.pts.map((p, i) => { const a = g.pts[i - 1] || W.at[g.host], b = g.pts[i + 1] || p; return Math.atan2(b[0] - a[0], b[1] - a[1]); });
      hoops.push({ g, yaw, list: [lit, next, after], marks: g.pts.map(([x, z]) => mark(x, z, g.r, GATE)) });
    }
  }
  for (const p of W.props) if (p.when) {
    const g = W.games[p.when], m = piece((k) => {
      k.mat(0xd8c098, 'soil'); k.lathe(0, -0.2, 0, [[1.4, 0], [1.0, 0.3], [0, 0.35]], 12);
      k.push(0, -0.25, 0, 0, 0, 0.06, 0.8); chest(k); k.push(0, 0.98, -0.4); chestLid(k); k.pop(); k.pop();
    });
    m.position.set(p.x, A.ground(p.x, p.z), p.z); m.rotation.y = p.ry; root.add(m);
    shown.push({ m, on: () => has(g.flag + '_read') && !has(g.flag) });
  }

  fx = (kind, x, z) => {
    const f = fxOf(A); if (!f) return;
    const y = wy + swell(x, z);
    splash(f, x, y, z, 0.8, 0.8);
    f.sparkle(x, y + (kind === 'hoop' ? 2.5 : 1), z, 0xffe080, kind === 'hoop' ? 24 : 14, kind === 'hoop' ? 5 : 3);
    f.ring(x, y + 0.1, z, 0xffd060, kind === 'hoop' ? 6 : 3.5, 0.7);
  };

  A.updaters.push((dt, t, cam) => {
    if (cam) for (const c of culled) c.m.visible = c.s.center.distanceTo(cam.position) - c.s.radius < c.far;
    const V = viewer(A, cam);
    for (const q of picks) {
      const on = !!G.S && !has(q.key) && !has(q.g.flag) && (!V || Math.hypot(V.x - q.x, V.z - q.z) < 130);
      q.m.visible = q.d.visible = on;
      if (!on) continue;
      q.m.position.y = wy + swell(q.x, q.z) + Math.sin(t * 1.8 + q.ph) * 0.08;
      q.m.rotation.z = Math.sin(t * 1.3 + q.ph) * 0.08; q.m.rotation.y += dt * 0.3;
    }
    for (const h of hoops) {
      const R = play.race?.g === h.g && !play.race.end ? play.race : null;
      h.marks.forEach((m, i) => { m.visible = !!R && i === R.i; });
      h.list.forEach((m, k) => {
        const i = R ? R.i + k : -1, p = h.g.pts[i];
        m.visible = !!p; if (!p) return;
        m.position.set(p[0], wy + swell(p[0], p[1]) * 0.7, p[1]); m.rotation.y = h.yaw[i];
        m.scale.setScalar(k ? 0.9 : 1 + Math.sin(t * 5) * 0.03);
      });
    }
    for (const s of shown) s.m.visible = !!G.S && s.on();
  });
  return S;
}
