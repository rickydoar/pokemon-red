import * as THREE from 'three';
import { Kit, mul, mix, sag } from '../../../../hd/town/kit.js';
import { QUALITY } from '../../../../hd/shared.js';
import { Blobs } from '../../../../hd/rooms/cozy/fx.js';
import { makeShafts } from '../../../../hd/arenas/rock/fx.js';
import { F, flag } from '../common.js';
import { X, dojoUniforms, bakeLamps, bakeRoute, dojoMat, kitMesh, Paint } from './gym/mat.js';
import { ART } from './gym/art.js';
import { Sprites, mistSheets } from './gym/fx.js';
import * as p from './gym/props.js';

// Koga's dojo: one open tatami hall hiding the invisible maze, ringed by shoji, lanterns and arms.

const { C, HP, wood, gold, lacq, stone } = p;
const WX = 11.3, NZ = -17.4, SZ = 17.2, H = 7.5;
const TATAMI = 0xb4a060;

export default {
  shell: false, doors: false,
  build(ctx) {
    const { A, D: def } = ctx, plan = def.plan;
    const K = new Kit(41), W = new Kit(42), P = new Paint(K), fx = new Sprites(7), blobs = new Blobs(), lamps = [];
    const lin = (c, k) => { const q = new THREE.Color(c); return [q.r * k, q.g * k, q.b * k]; };
    const D = {
      K, W, P, fx, A, plan,
      lamp(x, y, z, c, r, k) { const w = K.world(x, y, z); lamps.push({ x: w.x, y: w.y, z: w.z, r, c: lin(c, k) }); },
      halo(x, y, z, r, c, k) { const w = K.world(x, y, z); fx.halo(w.x, w.y, w.z, r, lin(c, k)); },
      at(x, y, z, ry, fn) { K.push(x, y, z, ry); fn(); K.pop(); },
      /** Prop on the floor with a round collider. */
      round(x, z, r, ry, fn, y = 0) { D.at(x, y, z, ry, fn); if (r) { A.circ(x, z, r); blobs.add(x, z, r * 0.8, r * 0.8, 0, 0.4, 0.02); } },
      box(x, z, w, d, ry, fn, y = 0) { D.at(x, y, z, ry, fn); A.rect(x, z, w / 2, d / 2, ry); blobs.add(x, z, w / 2, d / 2, ry, 0.4, 0.02); },
    };

    floor(D); outside(D); walls(D); strips(D); dais(D); shrine(D); gardens(D); entry(D);

    // incense burner
    const [ix, iz] = plan.incense;
    let mouth = 1.2;
    D.at(ix, 0, iz, 0, () => { mouth = p.censer(D); });
    blobs.add(ix, iz, 0.45, 0.45, 0, 0.45, 0.02);
    fx.smoke(ix, mouth + 0.15, iz, 7, 1.6, 0.16, [0.55, 0.5, 0.65], 0, 0.3);
    fx.smoke(ix, mouth - 0.1, iz, 44, 4.2, 0.75, [0.62, 0.22, 1.2], 0.3, 1.2);
    fx.smoke(ix, mouth - 0.4, iz, 24, 0.8, 1.0, [0.5, 0.2, 1.0], 0.6, 5);
    fx.halo(ix, 1.1, iz, 1.5, [0.4, 0.15, 0.7], 1);
    fx.embers(ix, 1.0, iz, 18, 3, 0.5, [1.6, 0.6, 2.4], 1);

    // ambient
    const nP = Math.round(46 * Math.max(0.5, QUALITY.k));
    for (let i = 0; i < nP; i++) {
      const side = i % 3 !== 0, x = side ? (i % 2 ? 1 : -1) * (6.5 + K.R() * 3.5) : (K.R() - 0.5) * 14;
      fx.puff(x, 0.35, -15 + K.R() * 30, 1.4 + K.R() * 1.2, side ? 0.2 : 0.1, [0.55, 0.25, 1.0]);
    }
    fx.motes(60, [-10, -15, 10, 15], [1.0, 0.55, 1.6]);
    fx.petals(40, [-11, -16, 8, -7], 5, [[0.9, 0.35, 0.6], [1.0, 0.55, 0.75]]);

    const U2 = dojoUniforms(plan.incense);
    bakeLamps(U2, lamps);
    const r = plan.route;
    bakeRoute(U2, [[r[0][0], r[0][1] + 3], ...r, [r[r.length - 1][0], r[r.length - 1][1] - 3]]);
    const mat = dojoMat(U2);
    const root = new THREE.Group(); root.name = 'fuch-dojo';
    root.add(kitMesh(W, mat, false), kitMesh(K, mat, true), P.build(U2), blobs.build(), mistSheets(U2, -11, -16, 11, 17), ...fx.build(U2));
    const sun = A.light.env.sunDir;
    const shaft = (x, z, w, i) => ({ a: [x + sun.x * 14, sun.y * 14, z + sun.z * 14], b: [x, -0.2, z], w0: w * 0.7, w1: w, i });
    root.add(makeShafts([shaft(0, -11.8, 3, 1), shaft(-3.5, -1.5, 2.6, 0.8), shaft(3.5, 6, 2.6, 0.8)], [0.7, 0.65, 1.0], 0.25));

    // the burner smokes harder once lit
    let burst = -1, lit = flag(F.reveal) || flag('koga') ? 1 : 0;
    ctx.on('reveal', () => { burst = 0; });
    ctx.part({ object: root, update(dt) {
      dt = dt || 0;
      const want = flag(F.reveal) || flag('koga') || burst >= 0 ? 1 : 0;
      lit += (want - lit) * Math.min(1, dt * (want ? 1.8 : 4));
      if (burst >= 0) { burst += dt; if (burst > 4) burst = -1; }
      U2.uReveal.value.z = lit;
      U2.uReveal.value.w = burst >= 0 ? 0.02 + burst * 7 : 0;
    } });
  },
};

// ---------- floor ----------
function planks(W, x0, x1, z0, z1, alongZ, col) {
  const pw = QUALITY.low ? 0.8 : 0.5;
  W.mat(mul(col, 0.4), 'wood'); W.face([[x0, -0.02, z1], [x1, -0.02, z1], [x1, -0.02, z0], [x0, -0.02, z0]], [0, 1, 0]);
  const a0 = alongZ ? z0 : x0, a1 = alongZ ? z1 : x1, b0 = alongZ ? x0 : z0, b1 = alongZ ? x1 : z1;
  const n = Math.max(1, Math.round((b1 - b0) / pw)), w = (b1 - b0) / n;
  for (let i = 0; i < n; i++) {
    let a = a0; const b = b0 + (i + 0.5) * w;
    while (a < a1 - 0.01) {
      let l = W.rnd(2, 5); if (a1 - a - l < 1.2) l = a1 - a;
      W.mat(W.vary(col, 0.12), 'wood', X.floor);
      if (alongZ) W.box(b, -0.02, a + l / 2, w - 0.015, 0.04, l - 0.015, { b: 0.012, skip: 'y' });
      else W.box(a + l / 2, -0.02, b, l - 0.015, 0.04, w - 0.015, { b: 0.012, skip: 'y' });
      a += l;
    }
  }
}
function tatami(W, x, z, alongZ, col, y = 0) {
  W.mat(W.vary(col, 0.05, 0.03), 'plain', X.tatami); W.phase = W.R();
  const hx = alongZ ? 0.5 : 1, hz = alongZ ? 1 : 0.5;
  const ids = [[0, 0], [2, 0], [2, 1], [0, 1]].map(([u, v]) => {
    const px = alongZ ? x - hx + v : x - hx + u, pz = alongZ ? z - hz + u : z - hz + v;
    return W.rawUV(W.v(px, y, pz, 0, 1, 0), u, v);
  });
  W.quad(...ids);
}
/** Basket-weave field of 2 x 2 m blocks. */
function field(W, x0, z0, nx, nz, col, y = 0) {
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const cx = x0 + i * 2 + 1, cz = z0 + j * 2 + 1, az = (i + j) % 2 === 0;
    for (const s of [-0.5, 0.5]) tatami(W, az ? cx + s : cx, az ? cz : cz + s, az, col, y);
  }
}

function floor({ W, K, P, plan }) {
  const FL = 0x7a5040;
  // mats run past both ends of the maze so nothing marks where it starts
  field(W, -10, -8, 10, 10, TATAMI);
  planks(W, -WX, WX, NZ - 0.3, -8, false, FL);
  planks(W, -WX, WX, 12, SZ + 0.4, false, FL);
  for (const s of [-1, 1]) {
    planks(W, s < 0 ? -WX : 10, s < 0 ? -10 : WX, -8, 12, true, FL);
    wood(W, C.woodD); W.box(s * 10.08, 0.0, 2, 0.16, 0.03, 20.3, { b: 0.01, skip: 'y' });
  }
  wood(W, C.woodD); for (const z of [-8.08, 12.08]) W.box(0, 0, z, 20.3, 0.03, 0.16, { b: 0.01, skip: 'y' });
  // a few fallen petals, a touch more of them along the way through
  const petal = (x, z) => {
    W.mat(mix(0xc88a98, TATAMI, 0.45), 'plain');
    const a = W.R() * 6.28, c = Math.cos(a) * 0.07, s = Math.sin(a) * 0.07;
    W.face([[x - c, 0.006, z - s], [x - s * 0.6, 0.006, z + c * 0.6], [x + c, 0.006, z + s], [x + s * 0.6, 0.006, z - c * 0.6]], [0, 1, 0]);
  };
  for (const [x, z] of plan.route) for (let i = 0; i < 3; i++) petal(x + W.rnd(-0.9, 0.9), z + W.rnd(-0.9, 0.9));
  for (let i = 0; i < 14; i++) petal(W.rnd(-9.5, 9.5), W.rnd(-7.5, 11.5));

  // entry runner and doormat
  K.mat(0x4a2468, 'cloth'); K.box(0, 0.01, 13.7, 2.6, 0.02, 3.0, { b: 0.005, skip: 'y' });
  P.flat('runner', ART.runner, 0, 0.024, 13.7, 2.6, 3.0, { px: 256 });
  K.mat(0x3a2458, 'cloth'); K.box(0, 0.012, 16.2, 2.8, 0.024, 1.3, { b: 0.005, skip: 'y' });
  P.flat('mat', ART.mat, 0, 0.028, 16.2, 2.8, 1.3, { px: 256 });
}

// ---------- walls ----------
function wallRun(D, len, bays, skip) {
  const { W } = D, bw = len / bays;
  W.mat(0x2e2438, 'plaster'); W.box(0, H / 2 - 0.3, -0.3, len + 1, H + 0.6, 0.4, { b: 0 });
  W.mat(0x6a5c78, 'plaster'); W.face([[-len / 2, 0, -0.08], [len / 2, 0, -0.08], [len / 2, H, -0.08], [-len / 2, H, -0.08]], [0, 0, 1], [0.7, 0.7, 0.9, 0.9]);
  wood(W, C.woodD);
  W.box(0, 0.12, 0.05, len, 0.24, 0.3, { skip: 'zy' });
  W.box(0, 3.95, 0.12, len, 0.3, 0.3); W.box(0, 5.6, 0.12, len, 0.3, 0.3); W.box(0, H - 0.2, 0.2, len, 0.5, 0.6);
  gold(W, C.bronze); W.box(0, 3.95, 0.28, len, 0.05, 0.02, { b: 0 });
  for (let i = 0; i < bays; i++) {
    const x0 = -len / 2 + i * bw, cx = x0 + bw / 2;
    if (skip?.(cx)) continue;
    // transom lattice above the shoji
    W.mat(mul(C.moon, 0.8), 'plain', X.paper); W.phase = 0.6; W.k = 0.5;
    W.face([[x0 + 0.3, 4.25, -0.05], [x0 + bw - 0.3, 4.25, -0.05], [x0 + bw - 0.3, 5.3, -0.05], [x0 + 0.3, 5.3, -0.05]], [0, 0, 1]);
    W.phase = 0; wood(W, C.woodD);
    for (let x = x0 + 0.3; x <= x0 + bw - 0.29; x += (bw - 0.6) / 12) W.box(x, 4.775, -0.02, 0.05, 1.1, 0.05, { b: 0, skip: 'z' });
    W.box(cx, 4.775, -0.02, bw - 0.6, 0.05, 0.05, { b: 0, skip: 'z' });
    for (const y of [4.22, 5.33]) W.box(cx, y, 0, bw - 0.5, 0.1, 0.1, { b: 0, skip: 'z' });
    // upper coffers
    wood(W, C.wood); W.box(cx, 6.4, -0.02, bw - 0.8, 0.9, 0.06, { skip: 'z' });
    gold(W, C.bronze); W.push(cx, 6.4, 0.02); W.extrude(p.starPts(0.3, 4, 0.35), 0, 0.04, { b: 0.01, back: false }); W.pop();
  }
  return bw;
}
function bay(D, cx, bw, kind) {
  const { W, K } = D, x0 = cx - bw / 2 + 0.25, x1 = cx + bw / 2 - 0.25, n = 3, w = (x1 - x0) / n;
  if (kind === 'shoji' || kind === 'moon') {
    for (let i = 0; i < n; i++) p.shoji(W, x0 + i * w, x0 + (i + 1) * w, 0.24, 3.8, i % 2 ? 0.04 : -0.03, kind === 'moon' ? { col: C.moon, k: 0.8 } : { col: 0xffb070, k: 0.7, shade: 0.7 });
    D.lamp(cx, 1.5, 1.2, kind === 'moon' ? 0x8a80ff : 0xffa060, 4.5, kind === 'moon' ? 0.3 : 0.6);
    return;
  }
  // boarded wall
  const m = Math.round((x1 - x0) / 0.4);
  for (let i = 0; i < m; i++) { wood(W, W.vary(C.wood, 0.12)); W.box(x0 + ((i + 0.5) * (x1 - x0)) / m, 2.0, -0.04, (x1 - x0) / m - 0.01, 3.6, 0.06, { b: 0.01, skip: 'z', grain: 1, ao: 0.3 }); }
  if (kind === 'arms') { p.weaponBoard(K, cx, 2.75, 2.2, 1.4); }
  else if (kind === 'scrolls') { p.kakejiku(D, 0, cx - 1.05, 3.55, 0.8, 1.9); p.kakejiku(D, 1, cx, 3.6, 0.95, 2.1); p.kakejiku(D, 2, cx + 1.05, 3.55, 0.8, 1.9); }
  else if (kind === 'enso') { p.kakejiku(D, 3, cx, 3.6, 1.2, 2.3); for (const s of [-1, 1]) p.shuriken(K, cx + s * 1.25, 2.6, 0.05, 0.35, 0.3); }
  else if (kind === 'window') {
    wood(W, C.woodD); p.disc(W, cx, 2.3, -0.02, 1.35, 0.08, 32);
    D.P.disc('night', ART.night, cx, 2.3, 0.07, 1.2, { glow: true, px: 384, k: 0.9 });
    wood(K, C.woodD); K.torus(cx, 2.3, 0.08, 1.25, 0.09, 32, 6);
    for (let i = -3; i <= 3; i++) { const o = i * 0.32, l = Math.sqrt(1.44 - o * o); K.box(cx + o, 2.3, 0.1, 0.035, l * 2, 0.03, { b: 0 }); }
    K.box(cx, 1.75, 0.1, 2.1, 0.04, 0.03, { b: 0 }); K.box(cx, 1.95, 0.1, 2.25, 0.04, 0.03, { b: 0 });
    D.lamp(cx, 1.5, 1.2, 0x9a70ff, 4.5, 0.5);
  }
}

function walls(D) {
  const { K, W } = D;
  // side walls: bays of 4 m from z = -18 to 18
  const kinds = {
    '-1': ['moon', 'scrolls', 'shoji', 'arms', 'window', 'shoji', 'enso', 'arms', 'shoji'],
    1: ['shoji', 'arms', 'enso', 'shoji', 'window', 'arms', 'shoji', 'scrolls', 'moon'],
  };
  for (const s of [-1, 1]) {
    const ry = -s * HP;
    W.push(s * WX, 0, 0, ry); K.push(s * WX, 0, 0, ry);
    wallRun(D, 36, 9);
    for (let i = 0; i < 9; i++) {
      const z = -16 + i * 4, lx = s < 0 ? -z : z;
      bay(D, lx, 4, kinds[s][i]);
    }
    for (let i = 0; i <= 9; i++) {
      const lx = -18 + i * 4;
      wood(W, C.woodD); W.box(lx, H / 2, 0.1, 0.5, H, 0.4, { ao: 0.3, skip: 'z' });
      gold(W, C.bronze); for (const y of [0.5, 3.95, 5.6]) W.box(lx, y, 0.31, 0.3, 0.2, 0.03, { b: 0.01 });
    }
    wood(W, C.wood); W.box(0, H + 0.15, -0.1, 36.6, 0.3, 1.1);
    for (let x = -17.5; x < 18; x += 1) W.box(x, H - 0.6, 0.35, 0.16, 0.3, 0.5, { b: 0 });
    W.pop(); K.pop();
    // banners and lanterns on brackets, turned toward the camera
    for (let i = 0; i < 8; i++) {
      const z = -14 + i * 4, x = s * (WX - 0.3);
      if (i % 2 === 0) {
        const bx = s * (WX - 1.25), by = 5.3, ry2 = -s * 0.85;
        wood(K, C.woodD); K.rod([x, by + 0.25, z], [bx, by + 0.25, z], 0.05, 0.05, 6); K.rod([bx, by + 0.25, z], [bx, by + 0.03, z], 0.02, 0.02, 4);
        D.at(bx, 0, z, ry2, () => p.banner(D, i / 2 + (s > 0 ? 1 : 0), 0, by, 0, 1.15, 3.0, 0.08));
      } else {
        wood(K, C.woodD); K.beam([x, 4.6, z], [s * (WX - 1.1), 4.6, z], 0.1); K.beam([x, 4.1, z], [s * (WX - 0.8), 4.6, z], 0.07);
        K.mat(C.ink); K.rod([s * (WX - 1.0), 4.6, z], [s * (WX - 1.0), 4.2, z], 0.015, 0.015, 4);
        p.chochin(D, s * (WX - 1.0), 3.7, z, 1.35, i === 3 || i === 7 ? 0xff6a90 : C.warm, { r: 7.5, light: 1.6, band: C.crimson });
      }
    }
  }
  // north wall
  W.push(0, 0, NZ); K.push(0, 0, NZ);
  wallRun(D, WX * 2, 6, (cx) => Math.abs(cx) < 5);
  for (const s of [-1, 1]) { bay(D, s * 7.55, 3.77, 'moon'); bay(D, s * 10.3, 1.9, 'moon'); }
  for (const x of [-11.1, -9.4, -5.65, 5.65, 9.4, 11.1]) { wood(W, C.woodD); W.box(x, H / 2, 0.1, 0.45, H, 0.4, { ao: 0.3, skip: 'z' }); }
  p.eave(W, -WX, -5.4, H - 0.3, 0, 1.3, 1.0, { lift: 0 }); p.eave(W, 5.4, WX, H - 0.3, 0, 1.3, 1.0, { lift: 0 });
  W.pop(); K.pop();

  // low south sill keeps the view open
  for (const s of [-1, 1]) {
    const x0 = 1.8, x1 = WX + 0.3, cx = s * (x0 + x1) / 2, l = x1 - x0;
    wood(W, C.wood); W.box(cx, 0.0, SZ + 0.2, l, 1.0, 0.4, { ao: 0.3 });
    wood(W, C.woodD); W.box(cx, 0.55, SZ + 0.2, l + 0.05, 0.12, 0.55);
    for (let x = x0 + 2; x < x1 - 0.5; x += 2.4) { wood(W, C.woodD); W.box(s * x, 0.4, SZ + 0.2, 0.3, 0.8, 0.5); gold(W, C.bronze); W.box(s * x, 0.82, SZ + 0.2, 0.34, 0.06, 0.54, { b: 0.01 }); }
    lacq(K, C.crimson); K.cyl(s * 1.9, -0.5, SZ + 0.2, 0.2, 0.18, 1.6, 12);
    gold(K); K.lathe(s * 1.9, 1.1, SZ + 0.2, [[0.2, 0], [0.2, 0.08], [0.12, 0.14], [0.16, 0.26], [0.08, 0.4], [0, 0.5]], 10);
  }
  wood(W, C.woodD); W.box(0, -0.25, SZ + 0.3, 3.8, 0.5, 0.6);
  stone(W, C.stoneD); W.box(0, -0.4, SZ + 1.0, 4.2, 0.3, 0.8, { b: 0.05 });
}

// ---------- the strips beside the maze ----------
function strips(D) {
  const { K } = D, Y = 0.3;
  const sets = {
    '-1': ['rack', 'jars', 'poison', 'swords'],
    1: ['armor', 'rack', 'bonsai', 'rack2'],
  };
  for (const s of [-1, 1]) {
    const cx = s * 10.72, ry = -s * HP;
    // raised ledge
    wood(K, C.woodD); K.box(cx, Y / 2, 2, 1.15, Y, 16.3, { b: 0.03, ao: 0.3 });
    K.mat(0x7a5044, 'planks', X.floor); K.box(cx, Y + 0.01, 2, 1.2, 0.04, 16.4, { b: 0.015, grain: 2 });
    gold(K, C.bronze); K.box(s * 10.13, Y - 0.06, 2, 0.03, 0.05, 16.3, { b: 0 });
    for (let i = 0; i <= 4; i++) {
      const z = -6 + i * 4, zz = Math.max(-5.85, Math.min(9.85, z));
      if (i % 2 === 0) p.andon(D, s * 10.6, Y, zz, 1.15, C.warm, 1.2);
      else D.at(s * 10.65, Y, zz, 0, () => p.bambooPot(K, 0.95));
    }
    sets[s].forEach((kind, i) => {
      D.at(s * 10.75, Y + 0.03, -4 + i * 4, ry, () => {
        if (kind === 'rack') p.weaponRack(K, 2.4, i);
        else if (kind === 'rack2') p.weaponRack(K, 2.4, 2);
        else if (kind === 'poison') p.poisonShelf(D, 2.2);
        else if (kind === 'jars') { p.jar(K, -0.9, 0, 0, 1.3, 0x5a3a7a); p.jar(K, -0.1, 0, -0.1, 1.0, 0x7a4a3a); p.jar(K, 0.55, 0, 0.1, 0.8, 0x3a5a5a); p.jar(K, 1.15, 0, -0.05, 1.15, 0x6a2a48); }
        else if (kind === 'swords') { p.chest(K, 2.2, 0.7, 0.55); K.push(-0.5, 0.7, 0); p.swordStand(K, 3); K.pop(); p.bonsai(K, 0.65, 0.7, 0, 0.26, p.PLUM); }
        else if (kind === 'armor') { K.push(-0.65, 0, 0); p.armor(K, C.plum); K.pop(); K.push(0.65, 0, 0); p.armor(K, C.crimson); K.pop(); }
        else { p.chest(K, 2.2, 0.6, 0.55); p.bonsai(K, -0.55, 0.6, 0, 0.3, p.PINE); p.jar(K, 0.5, 0.6, 0, 0.7, 0x3a4a78); p.jar(K, 0.85, 0.6, 0.05, 0.5, 0x8a5a3a, false); }
      });
    });
  }
}

// ---------- Koga's dais: flat underfoot, drawn to look raised ----------
function dais(D) {
  const { W, K, P, plan } = D, [x, z, hw, hd] = plan.dais;
  // shadow cast around the platform
  W.mat(0x2a1c24, 'wood'); W.face([[x - hw - 0.8, 0.004, z + hd + 1.0], [x + hw + 0.8, 0.004, z + hd + 1.0], [x + hw + 0.7, 0.004, z - hd], [x - hw - 0.7, 0.004, z - hd]], [0, 1, 0], 0.8);
  // tiers painted as nested frames, each a hair higher
  const tier = (e, y, col, fx = X.floor) => { W.mat(col, 'wood', fx); W.box(x, y / 2, z, (hw + e) * 2, y, (hd + e) * 2, { b: 0.008, skip: 'y' }); };
  tier(0.3, 0.012, 0x4a3034); tier(0.12, 0.024, 0x6a4440); tier(-0.06, 0.036, 0x3a2430);
  // faux riser on the south face and faux steps
  W.mat(0x3a2630, 'wood'); W.face([[x - hw - 0.3, 0.014, z + hd + 0.3], [x + hw + 0.3, 0.014, z + hd + 0.3], [x + hw + 0.3, 0.014, z + hd + 0.7], [x - hw - 0.3, 0.014, z + hd + 0.7]], [0, 1, 0], [1.4, 1.4, 0.5, 0.5]);
  for (const s of [-1, 1]) W.face([[x + s * (hw + 0.3), 0.014, z - hd - 0.3], [x + s * (hw + 0.3), 0.014, z + hd + 0.3], [x + s * (hw + 0.55), 0.014, z + hd + 0.7], [x + s * (hw + 0.55), 0.014, z - hd]], [0, 1, 0], [1.2, 1.2, 0.5, 0.5]);
  gold(W, C.bronze); for (let i = -8; i <= 8; i++) if (Math.abs(i) > 3) W.box(x + i * 0.6, 0.018, z + hd + 0.5, 0.08, 0.006, 0.3, { b: 0, skip: 'y' });
  for (let i = 0; i < 3; i++) {
    const zz = z + hd + 0.3 + i * 0.32, w = 1.8 + i * 0.25;
    W.mat(mix(0x9a6a50, 0x6a4440, i / 3), 'wood', X.floor); W.face([[x - w, 0.018, zz + 0.24], [x + w, 0.018, zz + 0.24], [x + w, 0.018, zz], [x - w, 0.018, zz]], [0, 1, 0], [1.15, 1.15, 0.8, 0.8]);
    W.mat(0x241820, 'wood'); W.face([[x - w, 0.018, zz + 0.32], [x + w, 0.018, zz + 0.32], [x + w, 0.018, zz + 0.24], [x - w, 0.018, zz + 0.24]], [0, 1, 0]);
    gold(W, C.bronze); W.box(x, 0.02, zz + 0.24, w * 2, 0.008, 0.03, { b: 0, skip: 'y' });
  }
  // inlaid border
  const frame = (e, w, y, set) => { set(); for (const s of [-1, 1]) { W.box(x, y, z + s * (hd + e), (hw + e) * 2 + w, 0.008, w, { b: 0, skip: 'y' }); W.box(x + s * (hw + e), y, z, w, 0.008, (hd + e) * 2 + w, { b: 0, skip: 'y' }); } };
  frame(0.22, 0.06, 0.014, () => gold(W, C.bronze));
  frame(-0.12, 0.1, 0.04, () => gold(W));
  frame(-0.3, 0.05, 0.04, () => { W.mat(0x9a50e0, 'plain', X.rune); W.phase = 0; });
  // fine mats with a brocade edge
  const y = 0.04, mx = hw - 0.5, mz = hd - 0.5;
  W.mat(0x5a2a78, 'cloth'); W.box(x, y - 0.004, z, mx * 2 + 0.2, 0.01, mz * 2 + 0.2, { b: 0, skip: 'y' });
  for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) tatami(W, x + (i - 1.5) * 2, z + (j - 2) * 1.0, false, 0xc8b888, y + 0.004);
  for (const s of [-1, 1]) { gold(W); for (let j = 0; j < 9; j++) W.rbox(x + s * 4.28, y + 0.004, z + (j - 4) * 0.55, 0.16, 0.008, 0.16, 0, 0.785, 0, { b: 0 }); }
  gold(W); W.lathe(x, y + 0.008, z, [[2.35, 0], [0, 0]], 48);
  P.disc('crest', ART.crest, x, y + 0.014, z, 2.25, { flat: true, px: 640 });
  // corner posts just off the platform
  for (const s of [-1, 1]) {
    const px = x + s * (hw + 0.55), pz = z + hd + 0.2;
    D.round(px, pz, 0.3, 0, () => {
      lacq(K, C.crimson); K.box(0, 0.35, 0, 0.26, 0.7, 0.26, { b: 0.03 });
      gold(K); K.lathe(0, 0.7, 0, [[0.15, 0], [0.15, 0.06], [0.09, 0.1], [0.14, 0.2], [0.07, 0.32], [0, 0.42]], 10);
    });
  }
  D.lamp(x, 2.5, z + 1, 0xd8b8ff, 7, 0.35);
}

// ---------- shrine behind Koga ----------
function shrine(D) {
  const { K, W, P, A } = D, z0 = -15.5;
  A.rect(0, -16.6, 6.2, 1.15);
  // stepped altar
  stone(W, C.stoneD); W.box(0, 0.25, -16.6, 12, 0.5, 2.2, { b: 0.05, ao: 0.3 });
  wood(W, C.wood); W.box(0, 0.75, -16.9, 10.4, 0.5, 1.6, { b: 0.04 });
  gold(W); W.box(0, 0.98, -16.09, 10.4, 0.05, 0.03, { b: 0 }); W.box(0, 0.48, z0 + 0.01, 12, 0.05, 0.03, { b: 0 });
  // backdrop
  W.mat(0x2a1c3c, 'planks'); W.box(0, 5.8, NZ + 0.05, 10.6, 11.6, 0.2, { b: 0 });
  W.mat(0x241c30, 'plaster'); W.box(0, 6, NZ - 1.6, 40, 14, 0.4, { b: 0 }); W.box(0, 3.5, NZ - 0.9, WX * 2 + 1, 8, 1.2, { b: 0 });
  const my = 4.75, mr = 2.55;
  lacq(W, C.ink); p.disc(W, 0, my, NZ + 0.1, mr + 0.5, 0.2, 48);
  P.disc('moon', ART.moon, 0, my, NZ + 0.32, mr, { glow: true, px: 768, k: 0.85 });
  gold(K); K.torus(0, my, NZ + 0.38, mr + 0.08, 0.14, 56, 8); K.torus(0, my, NZ + 0.34, mr + 0.45, 0.07, 56, 6);
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; K.push(Math.cos(a) * (mr + 0.5), my + Math.sin(a) * (mr + 0.5), NZ + 0.3, 0, 0, a); K.extrude([[0, -0.12], [i % 2 ? 0.4 : 0.75, 0], [0, 0.12]], 0, 0.08, { b: 0.02, back: false }); K.pop(); }
  // great shuriken and the Soul Badge
  K.push(0, my, NZ + 0.5, 0, 0, 0.785); K.mat(0x6a6090, 'plain', X.metal); K.extrude(p.starPts(2.3, 4, 0.3), 0, 0.12, { b: 0.05 }); K.pop();
  K.push(0, my, NZ + 0.6); K.mat(0x8a80b0, 'plain', X.metal); K.extrude(p.starPts(1.8, 4, 0.3), 0, 0.12, { b: 0.05 }); K.pop();
  K.push(0, my, NZ + 0.72, 0, 0, 0, 0.88);
  gold(K); K.extrude(p.heartPts(1.35, 48), 0, 0.2, { b: 0.07 });
  K.mat(0xe85aa0, 'plain', X.gloss); K.extrude(p.heartPts(1.12, 48), 0.15, 0.36, { b: 0.1 });
  K.mat(0xff90c8, 'plain', X.rune); K.phase = 0.2; K.extrude(p.heartPts(0.62, 32), 0.3, 0.42, { b: 0.05 });
  K.pop();
  D.halo(0, my, NZ + 1.4, 4.5, 0xe070c0, 0.22);
  D.lamp(0, 3, NZ + 2.5, 0xe080d0, 8, 0.45);
  // torii framing the moon
  D.at(0, 0.5, -16.0, 0, () => p.torii(K, 4.5, 8.4));
  // sacred rope with paper streamers
  K.mat(0xd8c090, 'rope'); K.tube(sag([-4.3, 7.7, -15.75], [4.3, 7.7, -15.75], 0.5, 16), (t) => 0.08 + 0.1 * Math.sin(t * Math.PI), 8);
  for (let i = -3; i <= 3; i++) {
    if (Math.abs(i) < 2) continue;
    const t = (i * 1.1 + 4.3) / 8.6, x = i * 1.1, y = 7.6 - 2 * t * (1 - t);
    K.mat(0xf4f0ff, 'plain', X.cloth); K.phase = K.R(); K.swayFn = (a, b) => (y - b) * 0.1;
    for (let k = 0; k < 4; k++) K.rbox(x + (k % 2 ? 0.07 : -0.07), y - 0.15 - k * 0.2, -15.7, 0.16, 0.22, 0.01, 0, 0, k % 2 ? 0.4 : -0.4, { b: 0 });
    K.swayFn = null;
  }
  // roof over the shrine
  p.eave(W, -6.4, 6.4, 10.0, NZ - 1.5, 3.6, 2.0, { lift: 0.8 });
  // sign on the altar
  lacq(K, C.ink); K.box(0, 1.55, -16.35, 5.2, 1.1, 0.5, { b: 0.05 });
  gold(K); K.box(0, 2.13, -16.35, 5.4, 0.08, 0.6, { b: 0.02 });
  P.quad('sign', ART.sign, 0, 1.55, -16.09, 4.9, 0.95, { glow: true, px: 768, k: 0.85 });
  for (const s of [-1, 1]) {
    D.at(s * 3.5, 1.0, -16.5, 0, () => p.swordStand(K, 3));
    p.jar(K, s * 5.3, 0.5, -15.9, 1.2, 0x4a2a6a);
    D.at(s * 5.6, 0, -16.6, 0, () => p.pillar(K, 0, 0, 10.4, 0.3, C.woodD));
    p.banner(D, 0, s * 6.9, 7.0, -16.4, 1.5, 4.4, 0.1);
    wood(K, C.woodD); K.rod([s * 5.6, 7.3, -16.4], [s * 7.8, 7.3, -16.4], 0.07, 0.07, 6);
    for (const d of [-0.6, 0.6]) K.rod([s * 6.9 + d, 7.3, -16.4], [s * 6.9 + d, 7.0, -16.4], 0.02, 0.02, 4);
    K.mat(C.ink); K.rod([s * 3.75, 7.7, -15.6], [s * 3.75, 3.4, -15.6], 0.012, 0.012, 3);
    p.chochin(D, s * 3.75, 2.95, -15.6, 1.15, 0xff8a70, { light: 1.0, r: 5 });
    // braziers flanking the dais
    D.round(s * 6.3, -12.2, 0.65, 0, () => p.brazier(D, 1.1));
    D.round(s * 6.0, -14.6, 0.5, -s * 0.3, () => p.armor(K, s < 0 ? C.plum : C.crimson));
  }
}

// ---------- indoor gardens in the north corners ----------
function gardens(D) {
  const { K, W, A } = D;
  for (const s of [-1, 1]) {
    const x0 = s * 7.4, x1 = s * WX, za = NZ, zb = -8.4, cx = (x0 + x1) / 2, w = Math.abs(x1 - x0);
    A.rect(cx, (za + zb) / 2, w / 2, (zb - za) / 2);
    W.mat(0x8a8494, 'plain', X.gravel);
    const q = [[x0, za], [x1, za], [x1, zb], [x0, zb]].map(([x, z]) => W.rawUV(W.v(x, 0.08, z, 0, 1, 0), z, Math.abs(x)));
    W.quad(...q);
    wood(K, C.woodD); K.box(x0, 0.12, (za + zb) / 2, 0.25, 0.24, zb - za); K.box(cx, 0.12, zb, w + 0.25, 0.24, 0.25);
    // low bamboo fence
    K.mat(0x8a9a58, 'plain', X.gloss);
    for (let z = zb - 0.2; z > -15; z -= 0.9) K.cyl(x0, 0.2, z, 0.04, 0.04, 0.5, 6);
    for (const y of [0.45, 0.62]) { K.rod([x0, y, zb - 0.2], [x0, y, -14.6], 0.03, 0.03, 5, { bottom: true }); K.rod([x0 + s * 0.2, y, zb], [x1, y, zb], 0.03, 0.03, 5, { bottom: true }); }
    for (let x = 0.2; x < w; x += 0.9) K.cyl(x0 + s * x, 0.2, zb, 0.04, 0.04, 0.5, 6);
    // pond
    const px = s * 9.5, pz = -11.6;
    K.mat(0x1a3a58, 'plain', X.water); K.push(px, 0.12, pz, 0, 0, 0, [1, 1, 1.4]); K.lathe(0, 0, 0, [[1.25, 0], [0, 0]], 20); K.pop();
    for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283; p.rock(K, px + Math.cos(a) * 1.3, 0.02, pz + Math.sin(a) * 1.8, K.rnd(0.2, 0.32), 0.6); }
    for (let i = 0; i < 4; i++) { K.mat(0x4a8a50, 'plain', X.leaf); K.cyl(px + Math.cos(i * 2) * 0.6, 0.1, pz + Math.sin(i * 2.3) * 0.9, 0.2, 0.2, 0.02, 10, { b: 0 }); }
    K.mat(0xff90c8, 'plain', X.glow); K.ball(px + 0.6, 0.18, pz, 0.08, 0.07, 0.08, 6, 4);
    // trees, lantern, bamboo
    D.at(s * 9.9, 0.05, -14.8, s > 0 ? 0.3 : -0.3, () => p.niwaki(K, 1.35, p.PLUM, -s));
    D.at(s * 8.2, 0.05, -9.3, 0, () => p.toro(D, 0.85, C.warm, 1.1));
    p.rock(K, s * 8.3, 0.05, -13.6, 0.55, 1.1); p.rock(K, s * 9.5, 0.05, -9.1, 0.3); p.rock(K, s * 8.4, 0.05, -15.8, 0.5, 1.3);
    p.pad(K, s * 10.5, 0.35, -9.3, 0.55, p.PINE); p.pad(K, s * 10.7, 0.4, -13.2, 0.55, p.MAPLE);
    const nb = QUALITY.low ? 5 : 9;
    for (let i = 0; i < nb; i++) p.bamboo(K, s * (8.2 + (i / nb) * 2.8 + K.rnd(-0.2, 0.2)), 0, -16.7 + K.rnd(-0.4, 0.4), K.rnd(4.5, 6.5), 0.07);
    D.lamp(s * 9.3, 3, -13.5, 0xc8a0ff, 5, 0.5);
  }
}

// ---------- entry hall ----------
function entry(D) {
  const { K, W } = D;
  for (const s of [-1, 1]) {
    D.round(s * 3.0, 15.6, 0.85, -s * 0.35, () => p.statue(D, 1.0));
    D.round(s * 10.4, 11.2, 0.4, 0, () => p.bambooPot(K, 1.2));
    D.round(s * 5.0, 16.4, 0.3, 0, () => p.andon(D, 0, 0, 0, 1.2, C.warm, 1.3));
    p.garland(D, [s * 11, 5.0, 10.5], [s * 11, 5.0, 16.5], 0.5, 6);
  }
  // west: training corner
  D.box(-10.6, 13.6, 2.4, 0.6, HP, () => p.weaponRack(K, 2.4, 1));
  D.round(-8.3, 13.0, 0.45, 0.5, () => p.dummy(K));
  D.round(-7.0, 14.4, 0.45, 0.2, () => p.dummy(K));
  D.round(-9.6, 15.9, 0.5, 0.6, () => p.target(D));
  // east: tea corner behind the guide
  D.box(8.6, 11.3, 3.6, 0.5, -0.25, () => p.byobu(D, 6, 0.65, 1.9));
  W.mat(0x5a2a78, 'cloth'); W.box(8.4, 0.008, 13.9, 3.4, 0.016, 2.6, { b: 0, skip: 'y' });
  for (let i = 0; i < 2; i++) for (const o of [-0.5, 0.5]) { W.push(8.4 + o * 1.6, 0, 13.9, 0, 0, 0, [0.8, 1, 1.2]); tatami(W, 0, i - 0.5, false, TATAMI, 0.02); W.pop(); }
  D.box(8.4, 13.9, 1.5, 0.9, 0, () => { p.lowTable(K, 1.5, 0.9); p.teaSet(K, 0.41); });
  for (const [x, z] of [[8.0, 13.0], [8.9, 14.85], [7.2, 13.9]]) p.zabuton(K, x, z, C.plum, (x % 1) * 0.3);
  D.round(10.3, 15.9, 0.7, -0.6, () => p.taiko(D));
  D.round(7.6, 16.4, 0.4, 0, () => { p.jar(K, 0, 0, 0, 1.2, 0x5a3a7a); p.jar(K, 0.75, 0, 0.1, 0.85, 0x3a5a5a); });
  // training mat and a chest of gear
  W.mat(0x5a2a78, 'cloth'); W.box(-7.7, 0.008, 13.9, 3.4, 0.016, 3.3, { b: 0, skip: 'y' });
  for (let i = 0; i < 3; i++) { W.push(-7.7, 0, 13.9 + (i - 1) * 1.02, 0, 0, 0, [1.6, 1, 1.02]); tatami(W, 0, 0, false, 0xa89868, 0.02); W.pop(); }
  D.box(-6.9, 16.5, 1.6, 0.55, 0, () => { p.chest(K, 1.6, 0.6, 0.55); K.push(-0.2, 0.6, 0); p.swordStand(K, 2); K.pop(); });
  D.lamp(0, 2.5, 15, 0xffb080, 6, 0.5);
}

// ---------- moonlit grounds around the hall ----------
function outside(D) {
  const { W, K } = D, y = -0.55;
  W.mat(0x2a3040, 'soil'); W.face([[-60, y, 60], [60, y, 60], [60, y, -60], [-60, y, -60]], [0, 1, 0]);
  W.mat(0x5a5668, 'plain', X.gravel);
  W.quad(...[[-16, 26], [16, 26], [16, -20], [-16, -20]].map(([x, z]) => W.rawUV(W.v(x, y + 0.02, z, 0, 1, 0), x, z)));
  stone(W, 0x4a4658); W.box(0, -0.3, 0, WX * 2 + 1.4, 0.5, 36.4, { b: 0.05 });
  for (let i = 0; i < 6; i++) { stone(W, W.vary(0x6e6880, 0.1)); W.box((i % 2) * 0.3 - 0.15, y + 0.05, SZ + 2.1 + i * 1.1, 2.6, 0.1, 0.9, { b: 0.04 }); }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) p.pad(K, s * (3.6 + i * 1.6), y + 0.25, SZ + 1.4 + (i % 2) * 0.3, 0.6 + (i % 3) * 0.1, i === 2 ? p.MAPLE : p.PINE);
    for (let z = -12; z < 18; z += 4.5) { p.pad(K, s * 13.2, y + 0.35, z + K.rnd(-0.5, 0.5), 0.8, p.PINE); p.rock(K, s * 14.3, y, z + 1.5, 0.6, 0.9, 0x5a5670); }
    for (let i = 0; i < (QUALITY.low ? 4 : 8); i++) p.bamboo(K, s * K.rnd(14.5, 17), y, -14 + i * 4, K.rnd(5, 8), 0.09, 0x3e6a50);
    D.at(s * 2.6, y, SZ + 3.4, 0, () => p.toro(D, 0.8, C.warm, 0.8));
  }
}
