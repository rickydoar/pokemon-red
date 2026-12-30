import * as THREE from 'three';
import { smooth, clamp, rng } from '../../../../core.js';
import { QUALITY } from '../../../../hd/shared.js';
import { Kit, mul, mix, roundRect } from '../../../../hd/town/kit.js';
import { canvasTexture } from '../../../../hd/town/tex.js';
import { FLOWERS, bush, pot } from '../../../../hd/town/parts.js';
import { bench, lampPost } from '../../../../hd/town/props.js';
import { createNature } from '../../../../hd/nature.js';
import { createRoom, HP, GROUND } from '../../../../hd/rooms/cozy/room.js';
import { F, surfaceMat, artMat } from '../../../../hd/rooms/cozy/mat.js';
import { ART } from '../../../../hd/rooms/cozy/art.js';
import * as f from '../../../../hd/rooms/cozy/furn.js';
import * as art from './fanclub/art.js';
import * as P from './fanclub/props.js';
import { sunburst, gleam, confetti } from './fanclub/fx.js';
import { AT, TABLE, PORTRAIT } from '../layout/fanclub.js';

// The Pokémon Fan Club: a plush, over-decorated clubhouse. The table's collider comes from common.js.

const PI = Math.PI, TAU = PI * 2;
const WOOD = 0x8a4a30, WALL = 0xf8dcc4, TEAL = 0x4f8f8a, ROSE = 0xe88a98, MUSTARD = 0xe8b048;
const { GOLD, WINE, CREAM, RIBBONS } = P;
const PIC = { x: PORTRAIT[0], y: 3.5, w: 4.0, h: 3.0 };
const cnt = (n) => Math.max(1, Math.round(n * Math.min(1.2, QUALITY.k)));

export default {
  shell: false,
  doors: false,
  build({ A, D }) {
    // createRoom lights the scene itself
    if (A.light?.sun) A.scene.remove(A.light.sun);
    const R = createRoom(A, {
      seed: 52, H: 5.4, beamDir: [-0.3, 0.62, -0.72], view: 'sea', viewGain: 1.15, bg: 0x6f9a58, light: D.env, cam: D.cam,
      lit: { beam: [1.2, 0.82, 0.48], sky: [0.5, 0.46, 0.58], gnd: [0.4, 0.3, 0.3], key: [0.26, 0.21, 0.17], spill: [0.36, 0.3, 0.26] },
    });
    const atlas = packer(R.atlas);

    const cur = { col: 0xd8607a, band: GOLD, valance: 0xc84a64, w: 0.6 };
    for (const s of [-1, 1]) R.win('b', s * 4.68, 1.5, 1.8, 2.6, { arch: 0.6, panes: [2, 3], aim: [s * 3.6, -2.6], dapple: 0.1, beam: 0.85, curtain: { ...cur, bot: 1.2 }, view: 0.3 + s * 0.12 });
    R.win('l', -1.6, 1.6, 2.4, 2.4, { panes: [3, 3], arch: 0.3, aim: [-4.6, 2.6], beam: 0.7, dapple: 0.1, curtain: { ...cur, bot: 1.4 }, view: 0.62 });
    R.win('r', 0.4, 1.7, 2.2, 2.3, { panes: [3, 3], arch: 0.3, beam: 0, spill: 0.7, curtain: { ...cur, bot: 1.5 }, view: 0.9 });
    R.shell({
      floor: 0xb87a4c, alongZ: true, plank: 0.4, wall: WALL, wallFx: F.paper, wain: TEAL, wainH: 1.15, panel: 1.0, trim: CREAM, beam: WOOD, cap: 0xa0603e,
      outer: 0xf8e8d0, mat: ['#c83a48', '#f8dc98'], dentil: false, brace: false, posts: { b: [-3.2, 3.2, -6.15, 6.15] },
      roof: { col: 0xe8604a, alt: 0xf08a50, rise: 3.2, arch: 0.06, round: 0.4, px: 3.2, struts: false, king: false, barge: CREAM },
    });

    const fx = { t: 99 };
    shrine(R, fx);
    teaTable(R);
    backWall(R);
    westWall(R);
    eastWall(R);
    lounge(R);
    outside(R);

    // createRoom leaves its cloth kit unmounted
    if (R.C.n) { const m = new THREE.Mesh(R.C.geometry(), surfaceMat(R.U2, { cloth: true })); m.receiveShadow = true; m.matrixAutoUpdate = false; R.add(m); }
    R.finish();
    atlas.repaintLater(R);

    A.onEvent = (name) => { if (name === 'ramble') fx.t = 0; };
    A.arrive = () => { fx.t = 99; };
  },
};

/** Tighter shelf packing for the shared atlas, keeping each tile so text can be repainted once fonts load. */
function packer(A) {
  const shelves = [], done = {}, S = A.S, pad = 6; let next = 0;
  const paint = (t) => { const g = A.g; g.save(); g.beginPath(); g.rect(t.x - 5, t.y - 5, t.w + 10, t.h + 10); g.clip(); g.translate(t.x, t.y); t.fn(g, t.w, t.h, rng(t.seed)); g.restore(); };
  A.tile = (key, aspect, fn, px = 256) => {
    if (done[key]) return done[key].r;
    px = Math.min(px, 512);
    const h = Math.max(8, Math.round(aspect > 1 ? px / aspect : px)), w = Math.max(8, Math.round(aspect > 1 ? px : px * aspect));
    let sh = shelves.filter((s) => s.h >= h && s.h < h * 1.6 && s.x + w + pad * 2 <= S).sort((a, b) => a.h - b.h)[0];
    if (!sh) { sh = { y: next, h, x: 0 }; shelves.push(sh); next += h + pad * 2; if (next > S) console.warn('fan club atlas full', key); }
    let seed = 7; for (const ch of key) seed = (seed * 31 + ch.charCodeAt(0)) % 9973;
    const x = sh.x + pad, y = sh.y + pad; sh.x += w + pad * 2;
    const t = (done[key] = { x, y, w, h, fn, seed, r: [(x + 1.5) / S, 1 - (y + h - 1.5) / S, (x + w - 1.5) / S, 1 - (y + 1.5) / S] });
    paint(t); return t.r;
  };
  return {
    repaintLater(R) {
      const mesh = R.group.children.find((o) => o.material?.map?.image === A.c);
      const faces = document.fonts ? [...document.fonts].filter((ff) => /Civic/.test(ff.family) && ff.status !== 'loaded') : [];
      if (!mesh || !faces.length) return;
      Promise.all(faces.map((ff) => ff.loaded.catch(() => null))).then(() => { Object.values(done).forEach(paint); mesh.material.map.needsUpdate = true; });
    },
  };
}

const gilt = (K, c = GOLD) => K.mat(c, 'plain', F.metal);

// ---------------------------------------------------------------- portrait and armchair
function shrine(R, fx) {
  const { K, hd } = R, { x, y, w, h } = PIC;
  const top = 6.3, aw = 3.1;
  R.onWall('b', () => {
    // velvet alcove rising into the gable
    const arch = (hw, h) => [[x - hw, 0], [x + hw, 0], [x + hw, h - 0.6], [x + hw - 0.8, h], [x - hw + 0.8, h], [x - hw, h - 0.6]];
    K.mat(0x7a2a3e, 'cloth', F.velvet); K.extrude(arch(aw, top), 0.1, 0.16, { b: 0, back: false });
    const rim = arch(aw, top).slice(1).concat([[x - aw, 0]]);
    gilt(K); for (let i = 0; i < rim.length - 1; i++) K.beam([...rim[i], 0.2], [...rim[i + 1], 0.2], 0.14, 0.14, { up: [0, 0, 1], ext: 0.1 });
    for (let i = -4; i <= 4; i++) for (let j = 0; j < 2; j++) { K.mat(0x9a3a50, 'cloth'); K.rbox(x + i * 0.62, 0.5 + j * 0.7 + (i % 2 ? 0.3 : 0), 0.165, 0.16, 0.16, 0.01, 0, 0, PI / 4, { b: 0 }); }
    R.at(0, 0, 0.16, 0, () => {
      P.grandFrame(K, x, y, w, h);
    });
    P.drapes(R, x, y + h / 2 + 0.75, w + 1.1, y + h / 2 + 0.75);
    // marquee bulbs chasing around the alcove
    let n = 0;
    for (let i = 0; i < rim.length - 1; i++) {
      const [ax, ay] = rim[i], [bx, by] = rim[i + 1], m = Math.round(Math.hypot(bx - ax, by - ay) / 0.5);
      for (let j = 0; j < m; j++) { const t = (j + 0.5) / m; K.mat(0xffc860, 'plain', F.pulse); K.phase = (n++ % 4) / 4; K.ball(ax + (bx - ax) * t, ay + (by - ay) * t, 0.3, 0.055, 0.055, 0.05, 6, 4); }
    }
    gilt(K); P.shape(K, P.heartPts(0.55), 0, top + 0.75, 0.2, 0.12);
    K.mat(0xd83a50, 'plain', F.gloss); P.shape(K, P.heartPts(0.42), 0, top + 0.77, 0.3, 0.08);
    // name plate hung on the lower rail
    gilt(K); K.box(x, y - h / 2 - 0.3, 0.52, 1.5, 0.4, 0.06, { b: 0.02 });
    R.art('plaque', art.plaque('Rapidash', 'PRIDE OF THE CHAIRMAN'), x, y - h / 2 - 0.3, 0.555, 1.44, 0.36, { px: 320 });
  });
  // the portrait gets a canvas of its own
  const cv = document.createElement('canvas'); cv.width = QUALITY.low ? 640 : 1024; cv.height = cv.width * 0.75;
  art.portrait(cv.getContext('2d'), cv.width, cv.height);
  const T = new Kit(1); T.mat([1.3, 1.25, 1.2]);
  const q4 = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => T.rawUV(T.v(x + (a * w) / 2, y + (b * h) / 2, -hd + 0.26, 0, 0, 1), a * 0.5 + 0.5, b * 0.5 + 0.5));
  T.quad(...q4);
  const pic = R.add(new THREE.Mesh(T.geometry(), artMat(R.U2, canvasTexture(cv)))); pic.receiveShadow = true;
  const lamp = R.lamp(x, y + 0.6, -hd + 2.2, 0xffd8a0, 5, 0.55);
  R.glow(x, y, -hd + 0.8, 0xffb060, 3.2, 0.12);
  R.sprite(3, x, y, -hd + 1.0, 0xffa040, 4, { k: 0.3, a: 0.1, grp: 2 });
  R.many(4, 40, x, y - 1.6, -hd + 0.9, [0xffd060, 0xff9040, 0xfff0c0], 0.07, { a: 3.6, b: 2.2, k: 3, grp: 2 });
  R.many(7, 30, x + 0.4, y - 1, -hd + 0.6, 0xffa040, 0.035, { a: 2.6, b: 3, k: 3, grp: 2 });

  // the chairman's corner
  const [cx, cz] = AT.chair, tz = -hd + 1.15;
  K.mat(WINE, 'cloth'); K.cyl(cx, 0, cz - 0.5, 2.0, 2.0, 0.024, 48, { b: 0.01 });
  R.flat('dais', ART.emblemRug('#8a2440', '#e8b860', '#d8603a'), cx, 0.027, cz - 0.5, 4, 4, { round: true, px: 384 });
  R.put(cx, tz, 0, 1.5, 1.1, () => P.armchair(K));
  R.A.rect(cx, -hd + 0.4, 0.8, 0.4);
  R.round(cx + 1.75, tz - 0.1, 0.4, () => { f.roundTable(K, 0.42, 0.72, WOOD); P.teacup(K, -0.1, 0.72, 0.1, WINE, 0.5); f.bookStack(K, 0.12, 0.72, -0.12, 2, f.BOOKS, 0.7); });
  R.round(cx - 1.75, tz - 0.1, 0.3, () => f.floorLamp(R, 0xffc070));

  // flourish
  const burst = R.add(sunburst(5.4)); burst.position.set(x, y, -hd + 0.95);
  const shine = R.add(gleam(w, h)); shine.position.set(x, y, -hd + 0.28);
  const conf = R.add(confetti()); conf.position.set(cx, 1.9, cz);
  const base = lamp.clone();
  R.anim((dt) => {
    fx.t += dt;
    const k = smooth(0, 0.35, fx.t) * (1 - smooth(3.2, 4.6, fx.t));
    R.U2.uEvent.value = k;
    burst.visible = shine.visible = k > 0.001; conf.visible = fx.t < 4.6;
    burst.material.uniforms.uA.value = k * 0.9; burst.scale.setScalar(0.7 + 0.3 * smooth(0, 0.6, fx.t));
    shine.material.uniforms.uA.value = k; shine.material.uniforms.uT.value = (fx.t % 1.6) / 1.1;
    conf.material.uniforms.uT.value = fx.t;
    lamp.set(base.x * (1 + k * 1.2), base.y * (1 + k * 0.8), base.z * (1 + k * 0.3));
  });
}

// ---------------------------------------------------------------- the long table
function teaTable(R) {
  const { K } = R, { x, z, hw, hd } = TABLE, w = hw * 2, d = hd * 2, top = 0.9;
  K.mat(0xb8344a, 'cloth'); K.box(x, 0.012, z, 6.4, 0.024, 7.0, { b: 0.008, skip: 'y' });
  R.flat('clubrug', art.clubRug, x, 0.027, z, 6.4, 7.0, { px: 512 });
  K.mat(0xf4e8cc, 'cloth');
  for (const s of [-1, 1]) for (let i = 0; i < 40; i++) K.box(x - 3.1 + i * 0.159, 0.008, z + s * 3.57, 0.06, 0.012, 0.14, { b: 0 });

  R.put(x, z, 0, w, d, () => {
    f.table(K, w - 0.1, d - 0.1, top, WOOD, { r: 0.3, leg: 0.08 });
    // tablecloth with a scalloped drop
    const edge = roundRect(w - 0.04, d - 0.04, 0.32, 6);
    K.mat(0xeedcc8, 'cloth', F.cloth); K.push(0, top + 0.012, 0, 0, -HP); K.extrude(edge, -0.02, 0, { b: 0, back: false }); K.pop();
    const ring = []; for (let i = 0; i < edge.length; i++) { const a = edge[i], b = edge[(i + 1) % edge.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.12)); for (let j = 0; j < n; j++) ring.push([a[0] + ((b[0] - a[0]) * j) / n, a[1] + ((b[1] - a[1]) * j) / n]); }
    ring.push(edge[0]);
    let acc = 0; const L = ring.map((p, i) => (acc += i ? Math.hypot(p[0] - ring[i - 1][0], p[1] - ring[i - 1][1]) : 0));
    const skirt = (y0, len, out, col, sc) => {
      K.mat(col, 'cloth', F.cloth);
      K.grid(ring.length - 1, 2, (u, v) => { const i = Math.round(u * (ring.length - 1)), [px, pz] = ring[i], l = L[i], fold = Math.sin(l * 22), o = 1 + (out + fold * 0.012 * v) / 1.2; return [px * o, y0 - v * (len + Math.abs(Math.sin(l * sc)) * 0.06), pz * (1 + (o - 1) * 0.55), 0.9 + fold * 0.1 - v * 0.08]; }, { two: true, su: acc, sv: len });
    };
    skirt(top + 0.012, 0.36, 0.01, 0xf4e6d4, 9); skirt(top + 0.016, 0.14, 0.025, ROSE, 9);
    R.cloth('runner', art.runner, 0.16, 2, 24, (u, v) => { const s = (v - 0.5) * (d + 1.0), e = Math.max(0, Math.abs(s) - d / 2); return [(u - 0.5) * 0.8, top + 0.022 - e, -Math.sign(s) * (Math.min(Math.abs(s), d / 2) + (e > 0 ? 0.05 : 0))]; }, { px: 512 });

    const y = top + 0.025, big = (px, pz, s, fn) => { K.push(px, y, pz, 0, 0, 0, s); fn(); K.pop(); };
    big(0, 0.05, 1.45, () => P.cake(K, 0, 0, 0));
    big(0, -1.3, 1.35, () => P.cakeStand(K, 0, 0, 0));
    P.fancyPot(K, -0.05, y, 1.15, 0xe8607a, 1.9, 0.4);
    R.many(1, 8, 0.38, y + 0.45, 0.97, 0xffffff, 0.13, { a: 0.7 });
    f.bouquet(K, 0, y, 1.85, 1.1, 0x5a90d0, FLOWERS[0]);
    big(-0.78, 0.75, 1.3, () => P.cookies(K, 0, 0, 0));
    big(0.78, -0.85, 1.3, () => P.donuts(K, 0, 0, 0));
    big(-0.75, -1.75, 1.25, () => f.fruitBowl(K, 0, 0, 0));
    big(0.75, -1.75, 1.0, () => P.fancyPot(K, 0, 0, 0, 0x5a90d0, 1.3, 2.6));
    big(0.78, 1.6, 1.35, () => { f.plate(K, 0, 0, 0, 0.2); for (let i = 0; i < 3; i++) P.cupcake(K, Math.cos(i * 2.1) * 0.09, 0.015, Math.sin(i * 2.1) * 0.09, [0xf8a0b8, 0xa8e0b8, 0xc8b0f0][i]); });
    // place settings; the first two face the fans
    [[-1, -0.5], [1, 0.5], [-1, 1.6], [1, -0.15], [-1, -1.15]].forEach(([s, pz], i) => big(s * 0.85, pz, 1.3, () => {
      f.plate(K, 0, 0, 0, 0.17);
      K.push(0, 0.012, 0, i * 1.3);
      const wedge = [[-0.09, -0.06], [0.1, 0], [-0.09, 0.06]];
      K.push(0, 0, 0, 0, -HP);
      [[0, 0.035, 0xf0c878], [0.035, 0.05, 0xf06a80], [0.05, 0.085, 0xf0c878], [0.085, 0.1, 0xfff6ee]].forEach(([a, b, c]) => { K.mat(c); K.extrude(wedge, a, b, { b: 0, back: false }); });
      K.pop(); K.mat(0xe0283a, 'plain', F.gloss); K.ball(-0.03, 0.12, 0, 0.025, 0.03, 0.025, 7, 5); K.pop();
      P.teacup(K, -s * 0.2, 0, 0.2, RIBBONS[i], s > 0 ? 2 : 0.5);
    }));
  }, { solid: false, blob: 0.45 });
  // a pair of empty chairs at the free corners
  R.put(x - hw - 0.35, z - 1.75, HP + 0.15, 0.55, 0.55, () => f.chair(K, WOOD, ROSE));
  R.put(x + hw + 0.35, z + 1.75, -HP - 0.15, 0.55, 0.55, () => f.chair(K, WOOD, 0x6ab0a8));
  R.put(x, z - hd - 0.0 - 0.38, 0, 0.55, 0.55, () => { f.chair(K, WOOD, MUSTARD); P.plush(K, 0, 0, 0.6, 0.02, 1.0); });
}

// ---------------------------------------------------------------- back wall
function backWall(R) {
  const { K, hd, H } = R;
  for (const s of [-1, 1]) {
    R.put(s * 4.68, -hd + 0.42, 0, 2.2, 0.75, () => {
      f.cabinet(K, 2.2, 0.5, 0.7, CREAM, { n: 3, top: 0xc08858 });
      f.cushion(K, 0, 0.59, 0, 2.18, 0.18, 0.7, s < 0 ? MUSTARD : ROSE, 0.1);
      f.pillow(K, -0.8, 0.9, -0.15, 0.48, 0.46, 0.22, s < 0 ? TEAL : CREAM, 0.3, -0.25, 0.1, s < 0 ? null : ROSE);
      P.plush(K, s < 0 ? 1 : 7, 0.6, 0.68, 0, 1.4, -0.3);
      P.plush(K, s < 0 ? 0 : 4, -0.2, 0.68, 0.05, 1.25, 0.2);
    });
    R.put(s * 7.5, -hd + 0.42, 0, 2.2, 0.7, () => P.vitrine(R, 2.2, 2.9, 0.62, s < 0 ? 0 : 3));
    R.lamp(s * 7.45, 2.4, -hd + 1.4, 0xffc880, 3.6, 0.5);
    R.round(s * 3.25, -hd + 1.0, 0.2, () => P.balloons(K, cnt(5) + 1, 2.3, s < 0 ? [0xff5a6a, 0xffc83a, 0xff8ab0] : [0x5ab0ff, 0xffc83a, 0x6ad08a]), { solid: false });
  }
  R.onWall('b', () => {
    for (const s of [-1, 1]) {
      // ribbon rail over each cabinet
      K.mat(WOOD, 'wood'); K.box(s * 7.5, 4.3, 0.04, 2.3, 1.1, 0.08, { b: 0.03 });
      K.mat(0x2f6a5a, 'cloth', F.velvet); K.box(s * 7.5, 4.3, 0.085, 2.14, 0.94, 0.02, { b: 0 });
      for (let i = 0; i < 5; i++) P.rosette(K, s * 7.5 + (i - 2) * 0.41, 4.52 - (i % 2) * 0.12, 0.1, 0.17, RIBBONS[(i + (s > 0 ? 2 : 0)) % 6]);
      P.bunting(R, [s * 3.3, H - 0.4, 0.3], [s * 6.05, H - 0.4, 0.3], 0.25, 8);
    }
  });
}

// ---------------------------------------------------------------- west wall
function westWall(R) {
  const { K, hw, H } = R, bz = AT.board[1], lx = -bz;
  R.onWall('l', () => {
    // notice board, angled a little toward the room's entrance
    const w = 2.7, h = 1.8, y = 2.05;
    R.at(lx, 0, 0.3, 0.22, () => {
      K.mat(WOOD, 'wood'); K.box(0, y, 0.1, w + 0.24, h + 0.24, 0.3, { b: 0.04 });
      gilt(K); K.box(0, y, 0.25, w + 0.08, h + 0.08, 0.03, { b: 0.01 });
      R.art('board', art.board, 0, y, 0.27, w, h, { px: 512 });
      gilt(K); K.box(0, y + h / 2 + 0.42, 0.15, 2.1, 0.5, 0.1, { b: 0.03 });
      R.art('news', art.sign('CLUB NEWS', '#3a7a8a', '#2a5a6a', '#fff0c8'), 0, y + h / 2 + 0.42, 0.205, 2.0, 0.42, { px: 320 });
      K.mat(WOOD, 'wood'); K.box(0, y - h / 2 - 0.16, 0.3, w, 0.06, 0.3, { b: 0.02 });
      for (let i = 0; i < 4; i++) { K.mat([0xfff8e8, 0xffe08a, 0xffc0c8, 0xbfe4f8][i]); K.rbox(-0.9 + i * 0.6, y - h / 2 - 0.1, 0.32, 0.3, 0.06, 0.2, 0, i * 0.2, 0, { b: 0 }); }
      // picture light
      gilt(K); K.rod([-0.6, y + h / 2 + 0.85, 0.5], [0.6, y + h / 2 + 0.85, 0.5], 0.06, 0.06, 8, { bottom: true }); K.rod([0, y + h / 2 + 0.85, 0.5], [0, y + h / 2 + 0.7, 0], 0.02, 0.02, 5);
      R.glow(0, y + h / 2 + 0.8, 0.55, 0xffc070, 0.9, 0.3);
      R.lamp(0, y + 1.2, 1.2, 0xffd8a0, 3.4, 0.6);
    });
    // posters between board and window
    f.picture(R, 'p2', 0.75, 2.7, 1.0, 1.38, 0x3a6ad0, { paint: art.poster(2), t: 0.06, matte: false, px: 224 });
    f.picture(R, 'p0', -4.3, 2.75, 1.1, 1.5, WINE, { paint: art.poster(0), t: 0.06, matte: false, px: 224 });
    f.picture(R, 'p3', -5.75, 2.55, 1.0, 1.38, 0x9a5ac8, { paint: art.poster(3), t: 0.06, matte: false, px: 224 });
    f.picture(R, 'ph1', -5.0, 4.1, 0.7, 0.82, CREAM, { paint: art.photo(4), t: 0.05, matte: false, px: 160 });
    f.picture(R, 'cert', 0.75, 4.2, 0.9, 0.66, GOLD, { paint: art.certificate, t: 0.06, matte: false, px: 192, fx: F.metal });
    f.stringLights(R, [-6.6, H - 0.5, 0.25], [-3.4, H - 0.5, 0.25], 0.35, cnt(12), [0xffc070, 0xff9ab0, 0xffe0a0]);
    pennant(R, 'pen0', 5.75, 4.95, '#c83a48', '#f0c060', 6);
  });
  // fanzine shelves in the corner
  R.put(-hw + 0.36, -5.75, HP, 1.9, 0.55, () => {
    f.bookshelf(K, 1.9, 2.5, 0.5, WOOD, { base: 0.6, rows: 3, bays: 1, fill: (K, x0, x1, y, rh, r) => {
      if (r === 1) { for (let i = 0; i < 5; i++) { K.mat(WOOD, 'wood'); K.cyl(x0 + 0.2 + i * 0.32, y, 0.05, 0.09, 0.07, 0.05, 10); f.pokeball(K, x0 + 0.2 + i * 0.32, y + 0.04, 0.05, 0.11, [0xe2453a, 0x3a78d8, 0xf0b030, 0x8a4ac0, 0x48a868][i]); } return true; }
      if (r === 2) { f.bookRow(K, x0, x1 - 0.6, y, 0.03, rh - 0.12); P.plush(K, 2, x1 - 0.28, y, 0.05, 0.85); return true; }
    } });
  });
  // sofa under the window
  R.put(-hw + 0.68, 1.6, HP, 3.0, 1.1, () => {
    f.sofa(K, 3.0, 0xd8705a, [MUSTARD, CREAM, TEAL], { d: 1.1 });
    P.plush(K, 2, 0.1, 0.62, 0.1, 1.5, 0.1); P.plush(K, 0, 0.75, 0.62, 0.2, 1.1, -0.2);
  });
  R.round(-hw + 0.55, -0.55, 0.4, () => { f.roundTable(K, 0.42, 0.68, WOOD); f.tableLamp(R, -0.05, 0.68, -0.05, 0xffc878, ROSE); });
  // plush mountain in the front corner
  R.round(-hw + 1.05, 5.6, 0.95, () => {
    P.plush(K, 5, 0, 0, 0, 2.9, 0.9);
  });
  R.round(-hw + 0.6, 3.95, 0.45, () => { f.wicker(K, 0, 0, 0, 0.45, 0.5); P.plush(K, 3, -0.12, 0.3, 0, 1.0, 1.2); P.plush(K, 2, 0.15, 0.32, 0.15, 0.9, 0.6); });
}

function pennant(R, key, x, y, a, b, k) {
  const { K } = R, w = 0.95, h = 1.9;
  gilt(K); K.rod([x - 0.6, y, 0.12], [x + 0.6, y, 0.12], 0.03, 0.03, 6); for (const s of [-1, 1]) K.ball(x + s * 0.62, y, 0.12, 0.06, 0.06, 0.06, 8, 6);
  R.cloth(key, art.pennant(a, b, k), 0.5, 6, 10, (u, v) => [x + (u - 0.5) * w, y - (1 - v) * h + (1 - v) ** 6 * (1 - Math.abs(u - 0.5) * 2) * 0.3, 0.12 + Math.sin(u * 9) * 0.02], { px: 256, sway: (px, py) => ((y - py) / h) * 0.03 });
}

// ---------------------------------------------------------------- east wall
function eastWall(R) {
  const { K, hw, H } = R;
  // grand prize on a pedestal
  R.round(hw - 1.0, -4.6, 0.6, () => {
    K.mat(0xf4ece0, 'stone', F.gloss);
    K.lathe(0, 0, 0, [[0.55, 0, 0.8], [0.55, 0.15], [0.42, 0.22], [0.38, 1.0], [0.5, 1.08], [0.5, 1.18], [0, 1.18]], 20);
    gilt(K); K.lathe(0, 0.9, 0, [[0.395, 0], [0.395, 0.06]], 20);
    P.trophy(K, 0, 1.18, 0, 2.6, 0);
    R.many(4, 10, 0, 1.4, 0, 0xffe080, 0.05, { a: 1.4, b: 0.6, k: 2.5 });
  });
  P.stanchions(K, [[hw - 2.0, -5.6], [hw - 2.0, -3.6]]);
  R.A.rect(hw - 1.0, -4.6, 1.05, 1.1);
  R.lamp(hw - 2.2, 3, -4.6, 0xffd080, 4, 0.5);
  // sideboard of smaller prizes
  R.put(hw - 0.4, -2.0, -HP, 2.0, 0.65, () => {
    f.cabinet(K, 2.0, 0.95, 0.6, WOOD, { n: 3 });
    P.trophy(K, -0.65, 0.95, 0, 1.2, 1); P.trophy(K, -0.2, 0.95, -0.05, 1.5, 3); P.trophy(K, 0.25, 0.95, 0, 1.1, 2, P.SILVER);
    f.bouquet(K, 0.7, 0.95, 0, 1.0, 0x5a90d0, FLOWERS[1]);
  });
  // tea trolley sideboard under the window
  R.put(hw - 0.42, 0.4, -HP, 2.4, 0.7, () => {
    f.cabinet(K, 2.4, 0.95, 0.65, TEAL, { n: 3, top: 0xe0b080 });
    // gramophone
    K.mat(WOOD, 'wood'); K.box(-0.6, 1.07, 0, 0.5, 0.24, 0.45, { b: 0.03 });
    K.mat(0x2a2430, 'plain', F.gloss); K.cyl(-0.6, 1.19, 0, 0.2, 0.2, 0.02, 16, { b: 0 });
    gilt(K); K.tube([[-0.45, 1.2, -0.18], [-0.45, 1.5, -0.2], [-0.5, 1.6, -0.12]], 0.03, 6);
    K.push(-0.5, 1.58, -0.12, -0.3, 0.9); K.lathe(0, 0, 0, [[0.03, 0], [0.06, 0.2], [0.14, 0.35], [0.3, 0.45], [0.28, 0.45], [0.12, 0.35, 0.6], [0.03, 0.15, 0.4]], 16); K.pop();
    for (let i = 0; i < 4; i++) f.plate(K, 0.2, 0.95 + i * 0.025, 0.05, 0.16);
    f.jar(K, 0.6, 0.95, -0.1, 1.3, 0xf8c0c8); f.jar(K, 0.9, 0.95, 0.05, 1.0, 0xa8d8c8); P.teacup(K, 0.55, 0.95, 0.18, MUSTARD);
  });
  R.onWall('r', () => {
    f.picture(R, 'honour', -2.0, 2.75, 1.8, 1.35, WOOD, { paint: art.honour, t: 0.08, matte: false, px: 320 });
    for (let i = 0; i < 4; i++) P.medal(K, -2.6 + i * 0.4, 3.85, 0.02, 0.11, RIBBONS[i], [GOLD, P.SILVER, P.BRONZE, GOLD][i]);
    pennant(R, 'pen1', -5.6, 4.9, '#2c4a8a', '#f0c060', 0);
    pennant(R, 'pen2', -4.1, 4.9, '#3a8a6a', '#f8e0a0', 2);
    // gallery of fan posters behind the third fan
    f.picture(R, 'p1', 3.0, 2.8, 1.1, 1.5, 0xe86a90, { paint: art.poster(1), t: 0.06, matte: false, px: 224 });
    f.picture(R, 'p5', 4.4, 3.0, 1.1, 1.5, 0xb87a48, { paint: art.poster(5), t: 0.06, matte: false, px: 224 });
    f.picture(R, 'p7', 5.8, 2.7, 1.0, 1.38, 0x3a6a78, { paint: art.poster(7), t: 0.06, matte: false, px: 224 });
    f.picture(R, 'ph2', 3.1, 4.3, 0.7, 0.82, CREAM, { paint: art.photo(0), t: 0.05, matte: false, px: 160 });
    f.picture(R, 'ph3', 5.7, 4.2, 0.7, 0.82, CREAM, { paint: art.photo(5), t: 0.05, matte: false, px: 160 });
    f.picture(R, 'p4', 4.4, 4.4, 0.6, 0.82, 0x48a868, { paint: art.poster(4), t: 0.04, matte: false, px: 160 });
    P.bunting(R, [2.2, H - 0.45, 0.3], [6.7, H - 0.45, 0.3], 0.4, 12);
  });
  // low toy chest, kept tight to the wall
  R.put(hw - 0.35, 5.2, -HP, 1.3, 0.55, () => { f.chest(K, 1.3, 0.6, 0.55, 0xc8604a); P.plush(K, 6, -0.25, 0.6, 0, 1.1, -0.5); P.plush(K, 1, 0.35, 0.6, 0, 0.9, -0.3); });
}

// ---------------------------------------------------------------- front of the room
function lounge(R) {
  const { K, hd } = R;
  const disc = (key, paint, col, x, z, r) => { K.mat(col, 'cloth'); K.cyl(x, 0, z, r, r, 0.024, 40, { b: 0.01 }); R.flat(key, paint, x, 0.027, z, r * 2, r * 2, { round: true, px: 320 }); };
  // tea nook beside the sofa
  disc('ballrug', art.ballRug, 0xd89a48, -5.9, 1.7, 1.75);
  R.round(-6.3, 1.6, 0.55, () => P.sideTea(K));
  R.put(-6.5, -0.45, -0.35, 1.15, 1.05, () => f.sofa(K, 1.2, 0x5a9a8a, [MUSTARD, CREAM]));
  // reading corner
  const nx = -5.0, nz = 5.0;
  R.roundRug('read', ['#e8c088', '#d8705a', '#f0dcb8', '#6aa8a0'], nx, nz, 1.35);
  R.round(nx - 0.6, nz + 0.5, 0.4, () => P.pouf(K, 0x5aa8c8));
  R.round(nx + 0.6, nz + 0.6, 0.4, () => { P.pouf(K, ROSE); P.plush(K, 4, 0, 0.42, 0, 1.2, -0.3); });
  [[-0.3, -0.5, 0.4], [0.3, -0.3, -0.5], [0.0, -0.05, 1.2]].forEach(([a, b, r], i) => R.at(nx + a, 0.035 + i * 0.006, nz + b, r, () => R.flat('mag' + i, art.magazine(i * 2 + 1), 0, 0, 0, 0.42, 0.56, { px: 128 })));
  // play corner for the members' Pokémon
  const [mx, mz] = AT.mon2;
  disc('pawrug', art.pawRug, 0x5a9a98, mx + 0.9, mz - 0.3, 1.7);
  R.round(6.4, -3.3, 0.6, () => {
    K.mat(0xe8a848, 'cloth', F.velvet);
    K.grid(28, 10, (u, v) => { const a = u * TAU, b = v * TAU, rr = 0.17 * (1 + 0.25 * Math.max(0, -Math.sin(a))); return [Math.cos(a) * (0.5 + Math.cos(b) * 0.17), 0.17 + Math.sin(b) * rr, Math.sin(a) * (0.5 + Math.cos(b) * 0.17), 0.8 + 0.25 * Math.sin(b)]; });
    f.cushion(K, 0, 0.1, 0, 0.95, 0.18, 0.95, CREAM, 1.2);
    f.pokeball(K, 0.15, 0.18, 0.1, 0.12, 0x3a78d8, 0.6);
  }, { solid: false });
  for (const [dx, c] of [[0, 0xe2503e], [0.45, 0x3a78d8]]) { K.mat(c, 'plain', F.gloss); K.lathe(4.9 + dx, 0, -4.9 + dx * 0.3, [[0.19, 0], [0.15, 0.12], [0.12, 0.12], [0, 0.09]], 14); K.mat(0xa8683a); K.ball(4.9 + dx, 0.1, -4.9 + dx * 0.3, 0.11, 0.045, 0.11, 8, 4); }
  f.pokeball(K, 5.6, 0.03, -1.2, 0.16, 0xf0b030, 0.8);
  // a runner along the east sideboard and a second play mat near the door
  R.rug('eastrun', ['#4a6aa8', '#f0e0c0', '#e8a848', '#34508a'], 7.3, 0.4, 1.2, 3.0);
  R.roundRug('east', ['#b8c8e0', '#5a88c0', '#ecdcc0', '#e8a848'], 5.6, 5.3, 1.15);
  R.round(6.3, 6.2, 0.38, () => P.pouf(K, MUSTARD));
  R.round(7.1, 6.3, 0.38, () => { P.pouf(K, 0xe07a6a); P.plush(K, 3, 0, 0.42, 0, 1.1, -0.4); });
  // greenery by the door
  R.round(-2.6, hd - 0.6, 0.4, () => f.plant(K, FLOWERS[0], 1.0, CREAM, 2));
  R.round(2.6, hd - 0.6, 0.4, () => f.plant(K, FLOWERS[1], 1.0, CREAM, 2));
  R.round(3.9, hd - 0.7, 0.42, () => f.plant(K, 'monstera', 1.0, 0x5a90c8, 2));
  R.round(-6.6, -5.6, 0.42, () => f.plant(K, 'ficus', 1.15, CREAM, 2));
  R.round(8.4, 2.3, 0.2, () => P.balloons(K, cnt(4) + 1, 2.4), { solid: false });
}

// ---------------------------------------------------------------- a light garden around the cutaway
function outside(R) {
  const { O, hw, hd } = R, y = GROUND, S = 45, items = [];
  const pathX = (z) => Math.sin((z - hd) * 0.15) * 1.5 * smooth(hd + 3, hd + 12, z);
  O.mat(0x5f9a3a, 'leaf'); O.us = 0.15;
  O.grid(36, 36, (u, v) => [(u - 0.5) * 2 * S, y, (v - 0.5) * 2 * S], { flip: true, su: S * 2, sv: S * 2, col: (u, v) => { const x = (u - 0.5) * 2 * S, z = (v - 0.5) * 2 * S, d = Math.hypot(Math.max(Math.abs(x) - hw, 0), Math.max(Math.abs(z) - hd, 0)); return mul(mix(0x5a9440, 0x86b44a, 0.5 + 0.5 * Math.sin(x * 0.3 + Math.sin(z * 0.25) * 2)), 0.65 + 0.35 * clamp(d / 3, 0, 1)); } });
  for (let j = 0; j < 16; j++) for (let i = -1; i <= 1; i++) { const z = hd + 2.2 + j * 0.95; O.mat(O.vary(0xd8c8b0, 0.08), 'stone'); O.rbox(pathX(z) + i * 0.95 + (j % 2) * 0.2, y + 0.03, z, 0.88, 0.08, 0.86, 0, O.rnd(-0.05, 0.05), 0, { b: 0.03, skip: 'y' }); }
  for (const s of [-1, 1]) {
    for (let x = 3.3; x < hw + 0.5; x += 1.4) bush(O, s * x, y + 0.35, hd + 1.05, O.rnd(0.5, 0.62), { flowers: FLOWERS[Math.round(x) % 4], nf: 8, n: 3, sx: 1.2 });
    for (let z = -hd; z < hd; z += 2) bush(O, s * (hw + 1.2), y + 0.4, z, O.rnd(0.55, 0.7), { flowers: O.R() < 0.6 ? O.pick(FLOWERS) : null, nf: 7, n: 3 });
    pot(O, s * 2.3, y, hd + 1.3, 1.3, FLOWERS[s > 0 ? 1 : 0]);
    O.push(s * 2.6, y, hd + 5, s > 0 ? PI : 0); lampPost(O, FLOWERS[0]); O.pop();
    for (let i = 0; i < cnt(12); i++) items.push({ kind: 'flowers', x: s * (2.4 + O.R() * 10), y, z: hd + 2.3 + O.R() * 4, s: 1.2, r: O.R() * 6, tint: i % 5 });
    for (let i = 0; i < 5; i++) items.push({ kind: i % 2 ? 'blossom' : 'tree', x: s * (hw + 6 + (i % 2) * 4 + O.R() * 2), y, z: -hd - 4 + i * 5, s: 0.9 + O.R() * 0.3, r: O.R() * 6, variant: i % 2 });
  }
  O.push(-hw - 3.4, y, 1, -HP); bench(O); O.pop();
  for (let i = 0; i < 8; i++) items.push({ kind: i % 3 ? 'tree' : 'blossom', x: -16 + i * 4.6, y, z: -hd - 7 - (i % 2) * 4, s: 1.1, r: i, variant: i % 2 });
  const n = createNature(items);
  n.object.traverse((m) => { if (m.isMesh) m.castShadow = false; });
  R.add(n.object); R.anim((dt, t, cam) => n.update(dt, t, cam));
}
