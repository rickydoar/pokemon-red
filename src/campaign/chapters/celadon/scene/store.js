import { Build, F, PI, TAU, Q, seg, part, mesh, mount, setupRoom, floorTex, addFloor, archPts, roundRect, curve } from '../../../../hd/rooms/civic/kit.js';
import { ballGeo, ball, planter, windowFrame, shell, surroundings } from '../../../../hd/rooms/civic/props.js';
import { gem } from '../../../../hd/rooms/civic/exhibits.js';
import * as P from '../../../../hd/rooms/civic/paint.js';
import { particles, beam, setA } from '../../../../hd/rooms/civic/fx.js';
import { AT } from '../layout/store.js';
import { dropLight, adoptLight, facing } from './home-kit.js';
import * as S from './home-shop.js';

// Celadon Department Store: a marble sales hall under a skylight, four departments around an atrium centrepiece.

const H = 6.4, STEP = 6.4;
const { JADE, JADE_D, MINT, GOLD, MARBLE, INK, RAINBOW, STONES, DEPT } = S;
const BLOOMS = [0xff7a8a, 0xfff4e0, 0xffc93a, 0xc8a0ff];

export default { shell: false, doors: false, build };

/** Fixtures face into the hall. */
const inward = (s) => (s.hw >= s.hd ? 0 : s.x < 0 ? PI / 2 : -PI / 2);

function build({ A, D }) {
  const hw = A.hw, hd = A.hd;
  dropLight(A);
  const R = setupRoom(A, { sunDir: [0.35, 1.15, 0.6], sunColor: 0xfff4e4, sunPower: 1.9, ambSky: [0.54, 0.55, 0.66], ambGround: [0.44, 0.41, 0.42], charFill: [0.08, 0.08, 0.08], far: 45, vignette: 0.06 }, {
    haze: 0xa8c8c8, hazeRange: [3, 22], hazeK: 0.85, pulse: 0xffe0a0,
    lights: [[0, 4.5, 0.5, 9, 0xffe8c8, 0.3], [9.5, 2.2, 0.5, 6, 0xa890ff, 0.45], [-9, 3, 1, 6, 0xd0e4ff, 0.25], [-5, 2.5, -7.5, 5.5, 0xffa0c8, 0.25], [5, 2, -7.8, 5.5, 0xffd0a0, 0.3], [10.3, 4, -8, 5, 0xffd8a0, 0.3]],
  });
  adoptLight(A);
  addFloor(A, R, floorTex(hw, hd, (g) => floor(g, hw, hd, D), Q < 0.6 ? 32 : 48), { style: 2, tile: 1.5, sheen: 0.2, grout: 0.1, vary: 0.04 });
  const B = layout(D, hw, hd);
  mount(A, B.finish(), R);
  A.cam = { ...D.cam, pitch: 0.64, dist: 14, minPitch: 0.5 };
  animate(A, R, D);
}

function floor(g, hw, hd, D) {
  const disc = (x, z, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, z, r, 0, 7); g.fill(); };
  const ring = (x, z, r, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(x, z, r, 0, 7); g.stroke(); };
  g.fillStyle = '#e6dccb'; g.fillRect(-hw, -hd, hw * 2, hd * 2);
  // each department's own carpet of colour
  const zone = (x0, z0, x1, z1, c, e) => { g.fillStyle = e; g.fillRect(x0 - 0.08, z0 - 0.08, x1 - x0 + 0.16, z1 - z0 + 0.16); g.fillStyle = c; g.fillRect(x0, z0, x1 - x0, z1 - z0); };
  for (const s of D.solids) {
    if (s.kind !== 'counter') continue;
    const d = DEPT[s.dept] || DEPT.mart, pale = d.floor, edge = '#c9a45a';
    if (s.hw >= s.hd) zone(s.x - s.hw - 0.4, -hd, s.x + s.hw + 0.4, s.z + 1.5, pale, edge);
    else if (s.x < 0) zone(-hw, s.z - s.hd - 1.2, s.x + 1.5, s.z + s.hd + 1.2, pale, edge);
    else zone(s.x - 1.5, s.z - s.hd - 1.2, hw, s.z + s.hd + 1.2, pale, edge);
  }
  // promenade from the door to the back
  g.fillStyle = '#c9a45a'; g.fillRect(-1.75, -hd, 3.5, hd * 2);
  g.fillStyle = '#bcd8cc'; g.fillRect(-1.62, -hd, 3.24, hd * 2);
  g.fillStyle = '#e9e2d2'; g.fillRect(-1.2, -hd, 2.4, hd * 2);
  g.fillStyle = '#7fb0a0';
  for (let z = -hd + 0.75; z < hd; z += 1.5) { g.beginPath(); g.moveTo(0, z - 0.45); g.lineTo(0.45, z); g.lineTo(0, z + 0.45); g.lineTo(-0.45, z); g.fill(); }
  // cross aisle
  g.fillStyle = 'rgba(127,176,160,.35)'; g.fillRect(-5.2, -0.9, 10.4, 1.8);
  // atrium medallion
  disc(0, 0, 4.3, '#c9a45a'); disc(0, 0, 4.15, '#3f8a78'); disc(0, 0, 3.85, '#efe6d6');
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU, b = a + TAU / 24, m = (a + b) / 2;
    g.fillStyle = i % 2 ? '#9cc8b8' : '#d8c4a0'; g.beginPath(); g.moveTo(Math.cos(a) * 2.3, Math.sin(a) * 2.3); g.lineTo(Math.cos(m) * 3.7, Math.sin(m) * 3.7); g.lineTo(Math.cos(b) * 2.3, Math.sin(b) * 2.3); g.fill();
  }
  ring(0, 0, 3.75, '#c9a45a', 0.06); disc(0, 0, 2.35, '#c9a45a'); disc(0, 0, 2.25, '#3f8a78');
  g.strokeStyle = '#7fb0a0'; g.lineWidth = 0.3; g.strokeRect(-hw + 0.5, -hd + 0.5, hw * 2 - 1, hd * 2 - 1);
}

function layout(D, hw, hd) {
  const B = new Build(57, hw, hd, [2048, 2048]), K = B.K, A = B.A;
  shell(B, H, { wall: 0xf0e6d4, cap: JADE_D, curb: JADE, curbTop: MARBLE, outer: 0xe8dcc8, thick: 0.5, front: 0.4, step: [STEP, 1.3] });
  surroundings(B, { grass: 0x5f9a48, grass2: 0x8cbc58, path: 0xe4d8c4, trees: ['tree', 'blossom', 'tree'], blooms: [0, 2, 3] });
  const view = A.add(240, 400, P.landscape('green', 7));
  const wide = A.add(480, 160, P.landscape('green', 11));
  const posters = Object.fromEntries(Object.keys(DEPT).map((k) => [k, A.add(220, 290, S.poster(k))]));

  // ---- walls
  B.at(0, 0, -hd, 0, () => S.wallRun(K, hw * 2, H));
  const mid = (-hd + STEP) / 2, len = STEP + hd;
  for (const s of [-1, 1]) {
    B.at(s * hw, 0, mid, -s * PI / 2, () => S.wallRun(K, len, H));
    B.at(s * hw, 0, (STEP + hd) / 2, -s * PI / 2, () => S.wallRun(K, hd - STEP, 1.3, false));
    K.m(MARBLE, F.marble); K.block(s * (hw + 0.25), 0, STEP, 0.9, H + 0.2, 0.9, 0.06);
    K.m(GOLD, F.metal); K.block(s * (hw + 0.25), H - 0.9, STEP, 0.96, 0.1, 0.96, 0.06);
    K.m(JADE, F.gloss); K.block(s * (hw + 0.25), H + 0.2, STEP, 1.0, 0.15, 1.0, 0.06);
    K.m(GOLD, F.metal); K.ball(s * (hw + 0.25), H + 0.6, STEP, 0.28, 0.28, 0.28, 14, 10);
    const px = s * (hw + 0.25), pz = hd - 0.4;
    K.m(MARBLE, F.marble); K.block(px, 0, pz, 0.8, 1.5, 0.8, 0.05); K.lathe(px, 1.5, pz, [[0.2, 0], [0.1, 0.12], [0.12, 0.2], [0.34, 0.45], [0.36, 0.6], [0.3, 0.6], [0, 0.55, 0.5]], 16);
    K.flora.shrub(px, 2.3, pz, 0.4, { flowers: BLOOMS, nf: 5 });
  }
  skylight(B, hw, hd);

  // ---- back wall
  B.at(0, 0, -hd, 0, () => {
    // central apse with a rainbow fanlight
    const ap = (w, h) => archPts(w, h, w / 2, 20);
    K.m(MARBLE, F.marble); K.extrude(ap(2.9, 5.3), 0, 0.16, { back: false, b: 0.05 });
    K.m(GOLD, F.metal); K.extrude(ap(2.5, 5.1), 0.1, 0.2, { back: false, b: 0.03 });
    K.m(JADE_D, 0, 'plaster'); K.extrude(ap(2.3, 5.0), 0.1, 0.23, { back: false, b: 0.02 });
    K.m(GOLD, F.metal);
    for (let i = 0; i <= 10; i++) { const a = (i / 10) * PI; K.beam([Math.cos(a) * 0.45, 3.85, 0.25], [Math.cos(a) * 1.05, 3.85 + Math.sin(a) * 1.05, 0.25], 0.02, 0.03, { b: 0, up: [0, 0, 1] }); }
    K.e(0xffe0a0, 1.5); K.disc(0, 3.85, 0.23, 0.36, 0.05, 24);
    B.halo(0, 3.85, 0.3, 1.3, 1.3, 0xffd890, 0.4);
    // title over the entablature, crowned by a stained-glass fanlight
    K.m(GOLD, F.metal); K.panel(0, H - 0.45, 0.3, 10.4, 1.15, 0.25, 0.08, { back: true });
    B.decal(A.add(1400, 136, S.title), 0, H - 0.45, 0.555, 10.2, 0.99, 1, 1.0);
    const half = (r) => Array.from({ length: 25 }, (_, i) => [Math.cos((i / 24) * PI) * r, H + 0.1 + Math.sin((i / 24) * PI) * r]);
    K.m(MARBLE, F.marble); K.extrude(half(3.3), -0.5, 0.3, { b: 0.06 });
    K.m(GOLD, F.metal); K.extrude(half(3.0), 0.25, 0.34, { back: false, b: 0.02 });
    B.decalPoly(A.add(640, 320, S.fanlight), half(2.85), 0.345, 1, 1.05);
    K.m(GOLD, F.metal); for (let i = 1; i < 8; i++) { const a = (i / 8) * PI; K.beam([0, H + 0.1, 0.37], [Math.cos(a) * 2.85, H + 0.1 + Math.sin(a) * 2.85, 0.37], 0.04, 0.04, { b: 0, up: [0, 0, 1] }); }
    K.ball(0, H + 3.55, -0.1, 0.25, 0.25, 0.25, 12, 8);

    for (const x of [-9.5, 8.15]) S.pilaster(K, x, H, 0.55);
    // department signs
    for (const [key, x, y] of [['tms', -5.25, 4.45], ['drinks', 5, 4.45]]) {
      K.m(GOLD, F.metal); K.panel(x, y, 0, 4.9, 0.98, 0.12, 0.12);
      B.decal(S.deptSign(B, DEPT[key]), x, y, 0.125, 4.7, 0.81, 1, 1.0);
    }
    // striped awning over the vending machines
    for (let i = 0; i < 12; i++) {
      const x0 = 2.4 + (i * 5.2) / 12, x1 = x0 + 5.2 / 12;
      K.m(i % 2 ? 0xfff8ec : DEPT.drinks.main, F.cloth);
      K.grid(1, 4, (u, v) => [x0 + (x1 - x0) * u, 3.75 - v * v * 0.6 - v * 0.1, 0.05 + v * 1.3], { two: true });
      const m = (x0 + x1) / 2, r = (x1 - x0) / 2;
      K.extrude([[x0, 3.07], ...Array.from({ length: 7 }, (_, j) => { const a = PI + (j / 6) * PI; return [m + Math.cos(a) * r, 2.97 + Math.sin(a) * 0.15]; }), [x1, 3.07]], 1.33, 1.37, { b: 0 });
    }
    // north-west corner
    windowFrame(B, -10.75, 1.9, 1.3, 3.0, view, { frame: MARBLE, bars: 3 });
  });
  B.card([[-11.3, 0.03, -hd + 2], [-10.1, 0.03, -hd + 2], [-9.3, 0.03, -hd + 4.5], [-10.5, 0.03, -hd + 4.5]], 0xfff0d0, 2, 0.14);

  // ---- side walls. On the west wall local +x runs north; on the east wall it runs south.
  B.at(-hw, 0, mid, PI / 2, () => {
    const L = (z) => mid - z;
    K.m(GOLD, F.metal); K.panel(L(0.5), 4.55, 0, 4.9, 0.98, 0.12, 0.12); B.decal(S.deptSign(B, DEPT.mart), L(0.5), 4.55, 0.125, 4.7, 0.81, 1);
    for (const z of [-3.7, 4.7]) clerestory(B, L(z), 4.5, wide);
    S.pilaster(K, L(-5.5), H, 0.55);
    windowFrame(B, L(-7.7), 1.9, 1.8, 3.1, view, { frame: MARBLE, bars: 3 });
  });
  B.at(hw, 0, mid, -PI / 2, () => {
    const L = (z) => z - mid;
    K.m(GOLD, F.metal); K.panel(L(0.5), 4.72, 0, 4.9, 0.98, 0.12, 0.12); B.decal(S.deptSign(B, DEPT.stones), L(0.5), 4.72, 0.125, 4.7, 0.81, 1);
    for (const z of [-3.6, 4.6]) { K.m(DEPT.stones.dark, 0, 'plaster'); K.panel(L(z), 4.65, 0, 2.6, 1.0, 0.06, 0.2); STONES.forEach((c, i) => S.jewel(K, L(z) + (i - 2) * 0.48, 4.42, 0.15, 0.17, c, 1.4)); B.halo(L(z), 4.6, 0.08, 1.4, 0.6, 0xa890ff, 0.4); }
    S.pilaster(K, L(-5.6), H, 0.55);
  });

  // ---- layout solids
  for (const s of D.solids) {
    const ry = inward(s), { w, d } = facing(s, ry);
    if (s.r) B.blob(s.x, s.z, s.r * 0.6, s.r * 0.6, s.r * 0.7, 0.4); else B.blob(s.x, s.z, s.hw, s.hd, 0.5, 0.4);
    B.at(s.x, 0, s.z, s.r ? 0 : ry, () => {
      if (s.kind === 'counter') (S.COUNTER[s.dept] || S.COUNTER.mart)(B, w, d);
      else if (s.kind === 'shelves') (S.SHELVES[s.dept] || S.SHELVES.mart)(B, w, d);
      else if (s.kind === 'vending') S.vending(B, w, d);
      else if (s.kind === 'display') centrepiece(B, s.r);
      else if (s.kind === 'stairs') S.staircase(B, w, d, 2.5);
      else if (s.kind === 'plant') {
        const back = s.z < 0;
        planter(K, 0, 0, back ? 1.25 : 1.35, back ? MARBLE : JADE, back ? 0 : 4);
        K.m(GOLD, F.metal); K.ring(0, back ? 0.8 : 0.86, 0, back ? 0.49 : 0.53, 0.03, 24, 4);
      }
    });
  }

  // ---- entrance
  const [dx, dz] = AT.directory;
  B.at(dx, 0, dz, 0.25, () => S.directoryBoard(B));
  B.rect(dx, dz, 0.75, 0.35, 0.25); B.blob(dx, dz, 0.7, 0.35, 0.4, 0.4);
  const door = Object.values(D.portals)[0];
  K.m(JADE_D, F.cloth, 'cloth'); K.block(door.x, 0, hd - 0.85, 3.3, 0.03, 1.3, 0.1, { b: 0.01 });
  B.T.fx = 0; B.T.c = [1, 1, 1]; B.T.flatUV(A.add(400, 150, S.mat), door.x, 0.034, hd - 0.85, 3.1, 1.16);

  // ---- lounges in the front corners
  for (const s of [-1, 1]) {
    const x = s * 7.2, z = 8.9;
    B.at(x, 0, z, 0, () => {
      S.bench(K, 2.4, s < 0 ? JADE : 0x6a58a8);
      S.shopBag(K, -0.6, 0.6, 0, s < 0 ? 0xe8708a : JADE, 0.2); S.shopBag(K, -0.2, 0.6, 0.05, 0xf0b040, -0.3, 0.85);
      S.giftBox(K, 0.6, 0.6, 0, 0.36, 0x6aa8e8, 0xffffff, 0.4);
    });
    B.rect(x, z, 1.2, 0.38); B.blob(x, z, 1.1, 0.35, 0.4, 0.4);
    // poster easel
    const key = s < 0 ? 'mart' : 'stones', ex = s * 4.6, ez = 9.2;
    B.at(ex, 0, ez, -s * 0.2, () => easel(B, posters[key]));
    B.circ(ex, ez, 0.4);
  }
  B.at(-10.6, 0, -8.6, 0.6, () => easel(B, posters.tms)); B.circ(-10.6, -8.6, 0.4);
  B.at(8.15, 0, -hd + 0.3, 0, () => { K.m(GOLD, F.metal); K.panel(0, 2.6, -0.1, 0.95, 1.22, 0.06, 0.04); B.decal(posters.drinks, 0, 2.6, -0.035, 0.85, 1.12); });

  // low seasonal displays in the front corners
  for (const s of [-1, 1]) {
    const x = s * 8.6, z = 6.6;
    B.at(x, 0, z, 0, () => island(B, s));
    B.circ(x, z, 0.95); B.blob(x, z, 0.6, 0.6, 0.7, 0.4);
  }

  // chandeliers hung from brackets over the stair landing and the north-west corner
  for (const [s, z, out] of [[1, -8.3, 1.7], [-1, -8.0, 1.8]]) {
    const x = s * (hw - out), y = 5.6;
    K.m(GOLD, F.metal); K.tube(curve([[s * hw, 5.9, z], [s * (hw - out / 2), 6.6, z], [x, 6.3, z]], 8), 0.04, 6);
    S.chandelier(B, x, y + 0.3, z, 0.62, 0.45);
    B.pool(x, 0.03, z + 0.5, 2.0, 2.0, 0xffd8a0, 0.12);
  }
  return B;
}

function clerestory(B, x, y, view) {
  const K = B.K;
  K.m(MARBLE, F.marble); K.panel(x, y, 0, 2.7, 1.15, 0.1, 0.3, { seg: 5 });
  B.decalPoly(view, roundRect(2.45, 0.92, 0.22, 4).map(([a, b]) => [x + a, y + b]), 0.105, 2, 1.15);
  K.m(MARBLE, F.gloss); for (const o of [-0.42, 0.42]) K.box(x + o, y, 0.13, 0.06, 0.95, 0.05, { b: 0 });
}

/** Glazed roof lanterns behind the walls and the daylight they throw across the atrium. */
function skylight(B, hw, hd) {
  const K = B.S, z0 = -hd - 0.5, dep = 3;
  K.m(0xe4d8c4, 0, 'plaster'); K.box(0, H / 2 - 0.3, z0 - dep / 2, hw * 2 + 1, H + 0.6, dep, { b: 0, skip: 'yZ' });
  for (const cx of [-8, 8]) {
    const w = 6.4;
    K.e(0xbfe4f8, 1.0, F.soft);
    K.grid(1, 8, (u, v) => { const a = v * PI; return [cx + (u - 0.5) * w, H + Math.sin(a) * 1.1, z0 - dep / 2 + Math.cos(a) * 1.3]; }, { two: true });
    K.m(JADE_D, F.gloss);
    for (let i = 0; i <= 6; i++) K.tube(Array.from({ length: 9 }, (_, j) => [cx - w / 2 + (i * w) / 6, H + Math.sin((j / 8) * PI) * 1.13, z0 - dep / 2 + Math.cos((j / 8) * PI) * 1.33]), 0.05, 5);
    K.rod([cx - w / 2, H + 1.13, z0 - dep / 2], [cx + w / 2, H + 1.13, z0 - dep / 2], 0.06, 0.06, 5);
  }
  // daylight from the unseen skylight over the atrium
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    const x = -1.2 + i * 2.3, z = 0.6 + j * 2.3, r = 1.05;
    B.card([[x - r, 0.03, z - r], [x + r, 0.03, z - r], [x + r - 0.5, 0.03, z + r], [x - r - 0.5, 0.03, z + r]], 0xfff0d8, 2, 0.07);
  }
  for (const [x, z] of [[-2.5, -1], [0.5, 1.5], [2.5, -1.5], [-0.5, -2.5]]) B.card([[x + 1.5, 9, z - 3], [x + 3.3, 9, z - 3], [x + 0.6, 0, z + 1], [x - 1.6, 0, z + 1]], 0xfff0d8, 1, 0.06);
}

/** Tiered marble centrepiece showing off every department. */
function centrepiece(B, r) {
  const K = B.K, n = seg(48, 28), Fl = K.flora;
  K.m(INK, F.gloss); K.cyl(0, 0, 0, r, r, 0.12, n);
  K.m(MARBLE, F.marble); K.cyl(0, 0.1, 0, r - 0.05, r - 0.08, 0.5, n, { k0: 0.8, b: 0.04 });
  K.m(JADE, F.marble); K.lathe(0, 0, 0, [[r - 0.05, 0.24], [r - 0.06, 0.44]], n);
  K.m(GOLD, F.metal); K.ring(0, 0.6, 0, r - 0.08, 0.04, n, 5);
  // flower ring
  K.m(0x5a8a48, 0, 'leaf'); K.cyl(0, 0.6, 0, r - 0.14, r - 0.14, 0.03, n, { b: 0 });
  const nf = 14;
  for (let i = 0; i < nf; i++) { const a = (i / nf) * TAU; Fl.clump(Math.cos(a) * (r - 0.36), 0.74, Math.sin(a) * (r - 0.36), 0.3, 0.2, 0.3, { size: 0.24, flowers: [BLOOMS[i % 4], 0xffffff], nf: 4, fs: 0.26, minY: -0.2, dens: 0.7 }); }
  // second tier: one quadrant per department
  K.m(MARBLE, F.marble); K.cyl(0, 0.6, 0, 1.2, 1.15, 0.55, n, { k0: 0.85, b: 0.03 });
  K.m(GOLD, F.metal); K.ring(0, 1.15, 0, 1.15, 0.035, n, 5);
  K.m(MINT, F.gloss); K.cyl(0, 1.15, 0, 1.1, 1.1, 0.02, n, { b: 0 });
  const y = 1.17;
  for (let q = 0; q < 4; q++) for (let i = 0; i < 4; i++) {
    const a = (q / 4) * TAU + (i - 1.5) * 0.3 + PI / 4, x = Math.cos(a) * 0.92, z = Math.sin(a) * 0.92, ry = PI / 2 - a;
    if (q === 0) { K.m(GOLD, F.metal); K.cyl(x, y, z, 0.08, 0.1, 0.05, 8); ball(K, x, y + 0.17, z, 0.13, [0xe8483c, 0x3a78e0, 0x3a3a48, 0x8a50c8][i], ry); }
    else if (q === 1) { K.m(DEPT.stones.main, F.cloth); K.cyl(x, y, z, 0.12, 0.1, 0.1, 10); S.jewel(K, x, y + 0.09, z, 0.12, STONES[i], 1.4); }
    else if (q === 2) { K.m(GOLD, F.metal); K.cyl(x, y, z, 0.06, 0.06, 0.08, 8); S.disc(K, x, y + 0.24, z, RAINBOW[i + 1], 1.0, -0.2, ry); }
    else S.good(K, i % 2 ? 'can' : 'bottle', [0x70c8f0, 0xf870a0, 0xf8d040, 0x80d890][i], x, y, z, ry, 1.3);
  }
  // column and bowl
  K.push(0, y, 0, 0, 0, 0, [1, 0.78, 1]); K.push(0, -y, 0);
  K.m(MARBLE, F.marble); K.lathe(0, y, 0, [[0.62, 0, 0.85], [0.6, 0.1], [0.4, 0.2], [0.26, 0.5], [0.24, 0.9], [0.36, 1.1], [0.7, 1.3], [0.74, 1.4], [0.6, 1.42], [0, 1.36, 0.8]], seg(28, 16));
  K.m(GOLD, F.metal); K.ring(0, y + 1.4, 0, 0.74, 0.04, 32, 5); K.ring(0, y + 0.5, 0, 0.27, 0.035, 20, 5); K.ring(0, y + 0.9, 0, 0.25, 0.035, 20, 5);
  K.e(0xfff0c8, 1.4); K.cyl(0, y + 1.38, 0, 0.55, 0.55, 0.02, 24, { b: 0 });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; K.m(GOLD, F.metal); K.tube(curve([[Math.cos(a) * 0.6, y + 0.05, Math.sin(a) * 0.6], [Math.cos(a) * 0.55, y + 0.6, Math.sin(a) * 0.55], [Math.cos(a) * 0.3, y + 1.0, Math.sin(a) * 0.3]], 6), 0.02, 4); }
  K.pop(); K.pop();
  B.pool(0, 0.03, 0, 3.6, 3.6, 0xffe0b0, 0.15);
}

function easel(B, pic) {
  const K = B.K;
  K.m(GOLD, F.metal);
  for (const s of [-1, 1]) K.rod([s * 0.4, 0, 0.15], [s * 0.15, 2.2, -0.1], 0.025, 0.025, 6);
  K.rod([0, 0, -0.5], [0, 2.0, -0.1], 0.025, 0.025, 6);
  B.at(0, 1.5, 0.04, 0, () => { K.m(GOLD, F.metal); K.panel(0, 0, -0.03, 1.0, 1.28, 0.05, 0.04, { back: true }); B.decal(pic, 0, 0, 0.025, 0.9, 1.18, 1, 0.9); }, -0.12);
}
/** Round seasonal table of gifts and flowers. */
function island(B, s) {
  const K = B.K, c = s < 0 ? JADE : 0x6a58a8;
  K.m(INK, F.gloss); K.cyl(0, 0, 0, 0.9, 0.9, 0.1, 28);
  K.m(c, F.gloss); K.cyl(0, 0.08, 0, 0.92, 0.92, 0.5, 28, { k0: 0.8 });
  K.m(GOLD, F.metal); K.ring(0, 0.5, 0, 0.92, 0.03, 32, 4);
  K.m(MARBLE, F.marble); K.cyl(0, 0.58, 0, 0.98, 0.98, 0.08, 28);
  K.m(MARBLE, F.marble); K.cyl(0, 0.66, 0, 0.4, 0.4, 0.4, 20);
  K.flora.shrub(0, 1.3, 0, 0.42, { flowers: BLOOMS, nf: 8, fs: 0.28 });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU, x = Math.cos(a) * 0.7, z = Math.sin(a) * 0.7;
    if (s < 0) { const h = 0.15 + (i % 3) * 0.12; K.m(GOLD, F.metal); K.cyl(x, 0.66, z, 0.02, 0.02, h, 5); K.push(x, 0.66 + h, z, PI / 2 - a, 0.3); S.hat(K, 0, 0, 0, [0xe8c890, 0xe8708a, 0x6aa8e8, 0xf4ece0, 0x9a70d8, 0x68c0a0, 0xf0a040][i], i % 2 ? 0xffffff : 0xc83a48, 0.85); K.pop(); }
    else if (i % 2) S.cluster(K, x, 0.66, z, 0.8, STONES[i % 5]); else S.giftBox(K, x, 0.66, z, 0.28, [0x4a3a8a, 0xe8e0f4, 0xd8507a, 0x50a8e8][i >> 1], GOLD, -a);
  }
}

function animate(A, R, D) {
  const put = (o, x, y, z) => { o.position.set(x, y, z); A.scene.add(o); return o; };
  const c = D.solids.find((s) => s.kind === 'display') || { x: 0, z: 0 };
  const cy = 3.2;
  const orb = put(mesh(ballGeo(0x8a50c8, 0.14, true), R.mat, false), c.x, cy, c.z); orb.scale.setScalar(3.0);
  const ringG = part('celRing', (K) => { K.m(GOLD, F.metal); K.ring(0, 0, 0, 0.72, 0.028, 48, 6); });
  const rings = [0, 1].map(() => put(mesh(ringG, R.mat, false), c.x, cy, c.z));
  const orbit = put(mesh(part('celOrbit', (K) => {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU, x = Math.cos(a) * 1.2, z = Math.sin(a) * 1.2, y = Math.sin(i * 2.1) * 0.2 - 0.2;
      if (i % 2) { gem(K, x, y, z, 0.1, 0.26, STONES[(i >> 1) % 5], 0, 0, 1.4); gem(K, x, y, z, 0.1, 0.2, STONES[(i >> 1) % 5], PI, 0, 1.2); }
      else { K.push(x, y + 0.1, z, -a, 0, 0, 0.2); K.stamp(S.discGeo(RAINBOW[i % 6], 1, true)); K.pop(); }
    }
  }), R.mat, false), c.x, cy, c.z);
  setA(put(beam(0.5, 0.9, 2.2, 0xffe0a0), c.x, 2.25, c.z), 0.22);
  put(particles({ n: 26, box: [1.5, 2.6, 1.5], size: 0.12, col: 0xfff0b0, k: 1.8, speed: 0.25, shape: 1, swirl: 3, drift: 0.05, seed: 31 }), c.x, 2.1, c.z);
  put(particles({ n: 50, box: [11, 5.5, 9], size: 0.05, col: 0xfff4e0, k: 1.2, speed: 0.03, drift: 0.6, alpha: 0.6, seed: 32 }), 0, 0.2, 0);
  // glints over the stone counters and a turning disc above the TM counter
  const st = D.solids.find((s) => s.kind === 'counter' && s.dept === 'stones');
  if (st) put(particles({ n: 30, box: [2.4, 2.6, 5], size: 0.11, col: 0xd0c0ff, k: 2, speed: 0.2, shape: 1, drift: 0.1, seed: 33 }), st.x + 2.2, 0.8, st.z);
  const tm = D.solids.find((s) => s.kind === 'shelves' && s.dept === 'tms');
  const big = tm ? [-3.05, 3.05].map((o, i) => put(mesh(S.discGeo(RAINBOW[i ? 4 : 2], 0.4, true), R.mat, false), tm.x + o, 4.45, -A.hd + 0.55)) : [];
  const up = (dt, t) => {
    const y = cy + Math.sin(t * 1.4) * 0.08;
    orb.position.y = y; orb.rotation.y = t * 0.7;
    rings.forEach((r, i) => { r.position.y = y; r.rotation.set(0.5 + i * 1.3 + Math.sin(t * 0.8 + i) * 0.15, t * (i ? -0.6 : 0.5), 0.3); });
    orbit.rotation.y = -t * 0.35; orbit.position.y = cy + Math.sin(t * 0.9) * 0.06;
    big.forEach((b, i) => { b.rotation.y = t * 1.2 + i; });
  };
  up(0, 0); A.updaters.push(up);
}
