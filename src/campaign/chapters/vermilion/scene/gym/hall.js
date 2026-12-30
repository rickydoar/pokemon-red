import { Atlas, PI, TAU, Q, seg, mul } from '../../../../../hd/rooms/civic/kit.js';
import { Screens } from '../../../../../hd/rooms/cozy/fx.js';
import { gem, polyPts } from '../../../../../hd/world/civic/common.js';
import { BARRIER } from '../../layout/gym.js';
import { GKit, M, C } from './mat.js';
import * as Pr from './props.js';
import * as Pt from './paint.js';
import { Arcs, Glows, Banners } from './fx.js';
import { CH } from './puzzle.js';

// Architecture and dressing of the power station. The shell stands outside the walkable floor,
// so the heavy machinery fills the margin and only a few low pieces need colliders.

const HP = PI / 2;
export const WX = 14, NZ = -21.5, SZ = 20, H = 13;
const EZ = NZ + 0.9, ES = 0.86;
export const EMBLEM = [0, 4.55, EZ + 1.2];
const OLIVE_B = 0x5e7038, NAVY_B = 0x2c3c66, RED_B = 0xa83a2c;

export function buildHall() {
  const K = new GKit(31), S = new GKit(32), T = new GKit(33), A = new Atlas(2048, 1024);
  const arcs = new Arcs(), glows = new Glows(), banners = new Banners(), screens = new Screens();
  const lights = [], cols = [], spinners = [], coils = [];
  T.s(0xffffff, 0);

  const at = (x, y, z, ry, fn, s = 1) => { K.push(x, y, z, ry, 0, 0, s); T.push(x, y, z, ry, 0, 0, s); fn(); K.pop(); T.pop(); };
  const W = (x, y, z) => K.world(x, y, z).toArray();
  const decal = (key, pw, ph, fn, x, y, z, w, h, mode = 0, k = 1) => { T.fx = mode; T.c = [k, k, k]; T.quadUV(A.add(pw, ph, fn, key), x, y, z, w, h); };
  const screen = (x, y, z, w, h, mode, col) => screens.add(K.M, x, y, z, w, h, mode, col);
  const glow = (x, y, z, r, col, k, kind = 0, ch = 0, push) => glows.add(...W(x, y, z), r, col, k, kind, ch, push);
  const light = (x, z, r, col, k) => { const p = W(x, 0, z); lights.push([p[0], p[2], r, col, k]); };
  const banner = (x, y, z, ry, w, h, col, style = 0, amp = 1) => {
    banners.add(x, y, z, ry, w, h, col, style, amp);
    K.push(x, y, z, ry); K.s(C.brass, M.metal); K.rod([-w * 0.6, 0.03, 0], [w * 0.6, 0.03, 0], 0.05, 0.05, 6);
    for (const s of [-1, 1]) K.ball(s * w * 0.62, 0.03, 0, 0.1, 0.1, 0.1, 8, 6);
    K.pop();
  };
  const coil = (x, y, z, h, s, o = {}) => {
    let top; at(x, y, z, 0, () => { top = Pr.tesla(K, h, s, o); });
    const p = [x, y + top, z], col = o.glow || C.spark;
    glows.add(...p, 2.4 * s, col, 0.55, 1, 0, 0.8);
    glows.add(x, y + 0.04, z, 3.2 * s, col, 0.22, 2);
    glows.motes(x, p[1] - 0.5, z, 1.6 * s, 2.5, 8, col, 2.5);
    lights.push([x, z, 7 * s, col, 0.55]);
    arcs.burst(p, 1.7 * s, Pr.n(6, 3), col, { w: 0.1 * Math.max(0.8, s), ...(o.fan || {}) });
    coils.push(p); return p;
  };
  const link = (a, b, col = C.spark, o = {}) => { arcs.add(a, b, col, { w: 0.16, duty: 0.55, amp: 0.45, ...o }); arcs.add(a, b, col, { w: 0.09, duty: 0.4, amp: 0.7, rate: 17, ...o }); };

  // ---------------------------------------------------------------- shell
  const depth = SZ - NZ, mz = (SZ + NZ) / 2;
  for (const s of [-1, 1]) {
    S.s(0x4c566a, M.plate); S.box(s * (WX + 0.5), 8, mz, 1, 16, depth + 4, { b: 0, ao: 0.4 });
    S.push(s * WX, 0, mz, -s * HP);
    S.s(C.oliveD, M.rib); S.box(0, 1.6, 0.08, depth, 3.2, 0.16, { b: 0, ao: 0.35 });
    S.s(C.yellow, M.paint); S.box(0, 3.3, 0.15, depth, 0.22, 0.3, { b: 0.03 });
    S.s(C.iron, M.metal); S.box(0, 8.2, 0.3, depth, 0.5, 0.6, { b: 0.05 });
    // bus pipes
    S.s(C.copper, M.metal); S.rod([-depth / 2, 7.3, 0.5], [depth / 2, 7.3, 0.5], 0.16, 0.16, 8);
    S.s(0x8a4a3a, M.paint); S.rod([-depth / 2, 6.85, 0.4], [depth / 2, 6.85, 0.4], 0.11, 0.11, 8);
    S.s(C.steel, M.metal); S.rod([-depth / 2, 7.75, 0.35], [depth / 2, 7.75, 0.35], 0.09, 0.09, 6);
    S.pop();
  }
  S.s(0x465064, M.plate); S.box(0, 10, NZ - 0.5, WX * 2 + 2, 20, 1, { b: 0, ao: 0.4 });
  S.s(C.oliveD, M.rib); S.box(0, 1.6, NZ + 0.08, WX * 2, 3.2, 0.16, { b: 0, ao: 0.35 });
  S.s(C.yellow, M.paint); S.box(0, 3.3, NZ + 0.15, WX * 2, 0.22, 0.3, { b: 0.03 });
  S.s(C.iron, M.metal); S.box(0, 11.5, NZ + 0.3, WX * 2, 0.6, 0.6, { b: 0.05 });
  // apron beyond the entrance
  S.s(0x3a3e48, M.matte, 'stone'); S.box(0, -0.26, SZ + 9, 60, 0.5, 20, { b: 0 });
  S.s(0x4e5a44, M.matte); S.box(0, 0.0, 24, 3.2, 0.02, 12, { b: 0 });
  S.s(C.yellow, M.matte); for (const s of [-1, 1]) S.box(s * 1.6, 0.005, 24, 0.16, 0.02, 12, { b: 0 });
  for (const s of [-1, 1]) { at(s * 5, 0, 20.2, 0, () => Pr.sandbags(K, 4, 2, 0)); Pr.drum(K, s * 8.2, 0, 20.3, s < 0 ? C.red : C.olive); Pr.ammo(K, s * 9.8, 0, 20.4, 0.2); }

  // raised service decks along both walls
  for (const s of [-1, 1]) {
    S.s(0x505a6c, M.tread); S.box(s * 12.6, 0.2, 6.5, 2.8, 0.4, 23.4, { b: 0.04 });
    S.s(C.yellow, M.hazard); S.box(s * 11.19, 0.2, 6.5, 0.03, 0.3, 23.4, { b: 0 });
    S.s(0x505a6c, M.tread); S.box(s * 11.6, 0.3, -13.3, 4.8, 0.6, 16.4, { b: 0.04 });
    S.s(C.yellow, M.hazard); S.box(s * 9.19, 0.3, -12.6, 0.03, 0.4, 11.4, { b: 0 });
  }

  // ---------------------------------------------------------------- side bays
  const posts = [-21, -15, -9, -3, 3, 9, 15, 21];
  for (const s of [-1, 1]) {
    posts.forEach((z, i) => {
      Pr.girder(S, s * (WX - 0.4), z, H + 3, 0.9, 0x5a6680, -s * HP);
      // knee brace and roof truss stub
      S.s(0x5a6680, M.paint); S.beam([s * (WX - 0.6), 9.5, z], [s * (WX - 3), 12, z], 0.3, 0.3, { b: 0.03 });
      if (z < 0 || i % 2 === 0) Pr.truss(S, [s * WX, 12, z], [s * (WX - 5), 12, z], 0.9, 0x4a5468);
      if (i === posts.length - 1) return;
      const zc = z + 3;
      at(s * WX, 0, zc, -s * HP, () => {
        // clerestory
        K.s(C.iron, M.metal); K.box(0, 10, 0.1, 4.2, 2.4, 0.2, { b: 0.04 });
        K.g(0x8ab8f0, 0.75); K.box(0, 10, 0.21, 3.8, 2.0, 0.02, { b: 0 });
        K.s(C.iron, M.metal); for (let j = -1; j <= 1; j++) K.box(j * 0.95, 10, 0.24, 0.08, 2.0, 0.05, { b: 0 }); K.box(0, 10, 0.24, 3.8, 0.08, 0.05, { b: 0 });
        Pr.bulkhead(K, 2.2, 4.2, 0, 0xffb860); glow(2.2, 4.2, 0.4, 1.3, 0xffa850, 0.45);
        light(2.2, 2.5, 6, 0xffa860, 0.28);
        // cable swags between posts
        if (Q > 0.5 || i % 2) { Pr.hang(K, [-2.6, 6.4, 0.7], [2.6, 6.4, 0.7], 0.8); Pr.hang(K, [-2.6, 6.2, 0.85], [2.6, 6.3, 0.85], 1.2, 0x8a3a2a, 0.035); }
      });
      // banner on an outrigger, turned toward the entrance
      if (z > -16 && z < 16) {
        const bx = s * (WX - 2.1), by = 8.6;
        K.s(C.iron, M.metal); K.rod([s * (WX - 0.5), by + 0.3, z], [bx - s * 0.6, by + 0.3, z + 0.5], 0.06, 0.06, 6);
        banner(bx, by + 0.2, z + 0.3, -s * 0.75, 1.7, 3.8, [OLIVE_B, NAVY_B, RED_B][(i + (s > 0 ? 1 : 0)) % 3], i % 3 === 1 ? 1 : i % 3 === 2 ? 2 : 0, 0.8);
      }
    });
  }

  // ---------------------------------------------------------------- machinery in the margins (south hall)
  const Y = 0.4;
  const side = (s, z, fn, x = 12.6, y = Y) => at(s * x, y, z, -s * HP, fn);
  const desk = (modes, col = C.green) => {
    Pr.consoleDesk(K, 2.8);
    modes.forEach((m, i) => screen((i - (modes.length - 1) / 2) * 0.88, 1.68, -0.165, 0.8, 0.78, m, i % 2 ? C.volt : col));
    glow(0, 1.7, 0.3, 1.6, col, 0.18); light(0, 1.2, 4, col, 0.3);
  };
  const gen = (col, glowC) => {
    const top = Pr.generator(K, 3.4, 1.0, col, glowC);
    glow(0, 1.5, 1.3, 1.8, glowC, 0.2); light(0, 1.6, 5, glowC, 0.3);
    for (const i of [-1, 1]) Pr.cable(K, [[i * 0.54, top, 0], [i * 0.6, top + 0.8, -0.5], [i * 0.8, top + 1.6, -1.3], [i * 0.8, 6.5, -1.25]], C.rubber, 0.06);
    spinners.push({ p: W(2.25, 1.45, 0), ry: Math.atan2(K.M.elements[8], K.M.elements[10]) + HP, r: 0.75 });
    K.s(C.iron, M.metal); K.rod([1.9, 1.45, 0], [2.15, 1.45, 0], 0.85, 0.85, 18);
  };
  const wallSign = (s, z, y, key, fn, w = 1.8, h = 1.2, pw = 256, ph = 170) => at(s * (WX - 0.02), 0, z, -s * HP, () => {
    K.s(C.iron, M.metal); K.box(0, y, 0.2, w + 0.14, h + 0.14, 0.08, { b: 0.02 }); decal(key, pw, ph, fn, 0, y, 0.25, w, h);
  });

  // west wall, north to south
  side(-1, 0, () => gen(C.olive, C.spark));
  side(-1, 5.2, () => desk([1, 3, 4]));
  side(-1, 8.6, () => Pr.switchgear(K, 3, 2.6), 13.3);
  side(-1, 12.6, () => { Pr.ammoStack(K, 1); Pr.drum(K, -1.4, 0, 0.2, C.red); Pr.drum(K, -1.5, 0, -0.6); }, 12.7);
  side(-1, 16, () => { Pr.reel(K, 0.8); Pr.cable(K, [[0, 0.1, 0.5], [0.8, 0.05, 0.9], [1.6, 0.05, 0.4], [2.5, 0.05, 0.6]], C.rubber, 0.06); });
  wallSign(-1, 5.2, 5.0, 'map', Pt.poster(2), 3.0, 2.0, 384, 256);
  wallSign(-1, 12.6, 4.9, 'p0', Pt.poster(0), 1.7, 2.3, 192, 256);
  wallSign(-1, -0.6, 5.6, 'dz', Pt.danger());
  // east wall
  side(1, -0.2, () => { const t = Pr.transformer(K, 1.8, 1.8, 1.2); for (const i of [-1, 0, 1]) Pr.cable(K, [[i * 0.54, t, 0], [i * 0.6, t + 1, -0.6], [i * 0.7, 6.6, -1.2]], C.rubber, 0.05); });
  side(1, 5.4, () => gen(0x4a6a8a, C.volt));
  side(1, 10.4, () => desk([3, 2, 1], C.spark));
  side(1, 14.6, () => { Pr.sandbags(K, 3.2, 4, 0.3, 1); Pr.ammo(K, -0.6, 0, -0.9, 0.1); Pr.ammo(K, 0.8, 0, -0.9, -0.1, 1, C.oliveD); Pr.ammo(K, 0, 0.62, -0.9, 0.2); }, 12.2);
  wallSign(1, 10.4, 5.0, 'p1', Pt.poster(1), 1.7, 2.3, 192, 256);
  wallSign(1, 5.4, 5.7, 'dz', Pt.danger());
  wallSign(1, 13.6, 4.9, 'p0', Pt.poster(0), 1.7, 2.3, 192, 256);
  // capacitor pairs
  for (const [s, z] of [[-1, -3.6], [1, 2.6], [-1, 2.9]]) {
    at(s * 12.9, Y, z, 0, () => Pr.cell(K, 3.2, 0.5, C.spark));
    glows.add(s * 12.9, 2.2, z, 1.8, C.spark, 0.35); lights.push([s * 12, z, 5, C.spark, 0.4]);
  }
  // floor cables skirting the deck edge
  for (const s of [-1, 1]) for (let i = 0; i < Pr.n(3, 2); i++) {
    const x = s * (11.45 + i * 0.13);
    Pr.cable(K, [[x, Y + 0.05, -5], [x + s * 0.1, Y + 0.05, 0], [x - 0.05, Y + 0.05, 5], [x + s * 0.12, Y + 0.05, 10], [x, Y + 0.05, 17.5]], [C.rubber, 0x9a3a2a, 0xc89a2a][i], 0.055);
  }

  // ---------------------------------------------------------------- divider and barrier
  const bz = BARRIER.z, lampAt = [];
  for (const s of [-1, 1]) {
    const x0 = 4.4, x1 = WX, cx = s * (x0 + x1) / 2, len = x1 - x0;
    // armoured blast wall, kept low so the arena stays in view
    K.s(0x5c667a, M.plate); K.box(cx, 0.65, bz, len, 1.3, 1.7, { b: 0.06, ao: 0.35 });
    K.s(C.iron, M.tread); K.box(cx, 1.36, bz, len + 0.1, 0.14, 1.9, { b: 0.04 });
    K.s(C.yellow, M.hazard); K.box(cx, 1.08, bz + 0.86, len, 0.26, 0.03, { b: 0 });
    for (let x = x0 + 1.2; x < 11; x += 2.2) {
      K.s(C.steelD, M.paint); K.box(s * x, 0.5, bz + 0.9, 0.3, 1.0, 0.16, { b: 0.03 });
      K.push(s * (x + 1.1), 0, bz + 0.86); Pr.vent(K, 0, 0.5, 0, 1.2, 0.5, 4); K.pop();
    }
    // live conduit along the top, feeding the pylon
    K.flow(0xffffff, 1, s < 0 ? CH.line1 : CH.line2);
    K.tube([[s * 13.5, 1.47, bz + 0.55], [s * 4.3, 1.47, bz + 0.55]], 0.07, 6);
    K.flow(C.volt, 0.9, CH.power); K.tube([[s * 13.5, 1.47, bz + 0.3], [s * 4.3, 1.47, bz + 0.3]], 0.05, 6);
    // insulator fence on the wall
    const fence = [];
    for (let x = 5.4; x < 10.5; x += 1.6) { Pr.insulator(K, s * x, 1.43, bz - 0.3, 0.7, 0.14, 0xc8ccd8); K.s(C.copper, M.metal); K.ball(s * x, 2.2, bz - 0.3, 0.12, 0.12, 0.12, 8, 6); fence.push([s * x, 2.2, bz - 0.3]); }
    for (let i = 0; i < fence.length - 1; i++) { K.s(C.copper, M.metal); K.rod(fence[i], fence[i + 1], 0.025, 0.025, 4); if (i % 2 === 0) arcs.add(fence[i], fence[i + 1], C.volt, { w: 0.08, amp: 0.18, duty: 0.3, ch: CH.power }); }

    // pylon carrying one lock lamp
    const px = s * 3.7;
    at(px, 0, bz, 0, () => {
      const ch = s < 0 ? CH.lamp1 : CH.lamp2;
      K.s(C.iron, M.metal); K.block(0, 0, 0, 1.4, 0.45, 1.8, 0.2);
      K.s(C.yellow, M.hazard); K.box(0, 0.22, 0.905, 1.0, 0.26, 0.02, { b: 0 });
      K.s(C.olive, M.paint); K.block(0, 0.45, 0, 1.1, 2.75, 1.3, 0.18, { ks: 0.95 });
      K.s(C.oliveD, M.paint); for (const y of [0.7, 2.9]) K.block(0, y, 0, 1.22, 0.18, 1.42, 0.2);
      K.s(C.iron, M.metal); K.block(0, 3.2, 0, 1.3, 0.2, 1.5, 0.2);
      K.s(C.ink, M.matte); K.box(-s * 0.55, 1.85, 0, 0.1, 2.6, 0.6, { b: 0.02 });
      for (let i = 0; i < 5; i++) {
        const y = 0.75 + i * 0.56;
        K.s(C.copper, M.metal); K.rod([-s * 0.55, y, 0], [-s * 0.72, y, 0], 0.1, 0.07, 8);
        K.g(C.volt, 1.6, M.chan, CH.power); K.ball(-s * 0.74, y, 0, 0.09, 0.09, 0.09, 8, 6, { ao: 0 });
      }
      // numbered lock plate
      K.s(C.ink, M.paint); K.panel(0, 1.9, 0.65, 0.8, 1.5, 0.08, 0.1);
      decal('n' + (s < 0 ? 1 : 2), 96, 96, Pt.label(s < 0 ? '1' : '2', '#1e222c', '#f0b020'), 0, 2.25, 0.74, 0.6, 0.6, 1, 1.1);
      K.g(0xffffff, 1, M.chan, ch); for (let i = 0; i < 3; i++) K.box(0, 1.75 - i * 0.2, 0.74, 0.5, 0.1, 0.03, { b: 0 });
      // the lock lamp
      K.s(C.steel, M.metal); K.lathe(0, 3.4, 0, [[0.5, 0], [0.5, 0.1], [0.4, 0.18], [0, 0.18]], 16);
      K.g(0xffffff, 1, M.chan, ch); K.lathe(0, 3.56, 0, [[0.36, 0], [0.37, 0.3], [0.3, 0.52], [0.16, 0.64], [0, 0.67]], 18, { crease: 0 });
      K.s(C.iron, M.metal); K.ring(0, 3.6, 0, 0.4, 0.04, 18, 5);
      for (let i = 0; i < 4; i++) { const a = i * HP + 0.78, c = Math.cos(a), d = Math.sin(a); K.tube([[c * 0.42, 3.58, d * 0.42], [c * 0.43, 3.9, d * 0.43], [c * 0.33, 4.14, d * 0.33], [0, 4.3, 0]], 0.025, 4); }
      lampAt.push([px, 3.9, bz]);
      glows.add(px, 3.9, bz, 1.8, 0xffffff, 0.3, 0, ch, 0.6);
    });
    // outer coil on the divider feeding the barrier
    const top = coil(s * 11.8, 1.43, bz, 3.6, 0.95, { glow: C.volt, fan: { a0: s < 0 ? -1.2 : PI - 1.2, arc: 2.4 } });
    link(top, fence[fence.length - 1], C.volt, { ch: CH.power, duty: 0.6 });
    // sandbag revetment in front of the outer wall
    at(s * 8.6, 0, -4.45, 0, () => Pr.sandbags(K, 3.4, 3, -0.15));
    cols.push(['r', s * 8.6, -4.6, 1.8, 0.45]);
  }
  // barrier arcs and threshold
  for (let i = 0; i < 5; i++) {
    const y = 0.75 + i * 0.56;
    arcs.add([-2.95, y, bz], [2.95, y, bz], i % 2 ? 0xffe080 : C.volt, { w: 0.17, amp: 0.28, duty: 1, ch: CH.power, rate: 13 + i * 2 });
    if (Q > 0.5) arcs.add([-2.95, y, bz], [2.95, y + (i % 2 ? -0.56 : 0.56) * (i < 4 ? 1 : -1), bz], 0x80d0ff, { w: 0.1, amp: 0.4, duty: 0.5, ch: CH.power, rate: 19 });
  }
  glows.add(0, 0.05, bz + 0.4, 4.5, C.volt, 0.4, 2, CH.power);
  glows.add(0, 1.8, bz, 3.6, C.volt, 0.25, 1, CH.power, 0.5);
  glows.motes(0, 0.2, bz, 5, 3, 16, C.volt, 2.5, 0.05, CH.power);
  S.s(C.ink, M.metal); S.box(0, 0.02, bz, 6.2, 0.04, 0.7, { b: 0.01 });
  for (let i = -2; i <= 2; i++) { S.g(0xffffff, 0.5, M.chan, CH.pass); S.push(i * 1.1, 0.045, bz, 0, -HP); S.extrude([[-0.35, -0.15], [0, 0.1], [0.35, -0.15], [0.35, 0], [0, 0.25], [-0.35, 0]], 0, 0.01, { b: 0, back: false }); S.pop(); }

  // ---------------------------------------------------------------- north arena
  // command dais backdrop
  at(0, 0, EZ, 0, () => {
    const oct = (r, y) => polyPts(r, 8, PI / 8).map(([a, b]) => [a, b + y]);
    const ey = EMBLEM[1];
    K.s(0x3a4458, M.plate); K.extrude([[-6.0, 0], [6.0, 0], [6.0, 6.5], [3.4, 9.4], [-3.4, 9.4], [-6.0, 6.5]], -1, 0.6, { b: 0.15, back: false });
    K.s(C.oliveD, M.paint); K.extrude([[-5.3, 0], [5.3, 0], [5.3, 6.2], [3.0, 8.8], [-3.0, 8.8], [-5.3, 6.2]], 0.6, 0.8, { b: 0.08, back: false });
    for (const s of [-1, 1]) {
      K.s(C.yellow, M.hazard); K.box(s * 5.65, 3.2, 0.62, 0.36, 6.2, 0.06, { b: 0 });
      K.flow(C.volt, 1.1); K.tube([[s * 4.85, 0.5, 0.85], [s * 4.85, 6.0, 0.85], [s * 2.8, 8.35, 0.85], [0, 8.35, 0.85]], 0.07, 6);
    }
    // turbine housing behind the emblem
    K.push(0, ey, 0, 0, 0, 0, ES); K.push(0, -ey, 0);
    K.s(C.iron, M.metal); K.extrude(oct(3.55, ey), 0.7, 1.1, { b: 0.12, back: false });
    K.s(0x1a2030, M.matte); K.disc(0, ey, 1.1, 3.05, 0.03, 40, { b: 0 });
    K.s(C.brass, M.metal); K.torus(0, ey, 1.2, 3.08, 0.15, seg(48, 28), 8);
    K.g(C.spark, 1.3, M.core); K.torus(0, ey, 1.16, 2.82, 0.06, seg(48, 28), 5);
    for (let i = 0; i < 16; i++) {
      K.push(0, ey, 1.1, 0, 0, (i / 16) * TAU);
      K.s(i % 2 ? C.steel : C.brass, M.metal); K.extrude([[3.2, -0.2], [i % 2 ? 3.75 : 4.3, 0], [3.2, 0.2]], -0.3, 0.05, { b: 0.05, back: false });
      K.g(i % 2 ? C.volt : 0xfff0b0, 1.6, M.blink, i / 16); K.ball(3.08, 0, 0.25, 0.09, 0.09, 0.06, 6, 4, { ao: 0 });
      K.pop();
    }
    // the great bolt
    K.push(0, ey + 0.15, 1.55);
    K.s(0x6a3410, M.metal); Pr.bolt(K, 0.1, -0.1, -0.1, 3.0, 0.3, { sx: 1.4, back: true, b: 0.1 });
    K.s(0xe07a18, M.metal); Pr.bolt(K, 0, 0, 0.1, 2.85, 0.3, { sx: 1.4, b: 0.1 });
    K.g(0xffb810, 1.25, M.core); Pr.bolt(K, 0.06, 0.04, 0.38, 2.4, 0.12, { sx: 1.3, b: 0.05 });
    K.g(0xfff0a0, 1.5, M.glow); Pr.bolt(K, 0.14, 0.15, 0.5, 1.3, 0.04, { sx: 0.9, b: 0.01 });
    K.pop();
    K.pop(); K.pop();
    // plinth with the gym's name
    K.s(C.iron, M.metal); K.box(0, 0.75, 1.5, 8.4, 1.5, 1.8, { b: 0.1, ao: 0.3 });
    K.s(C.steelD, M.tread); K.box(0, 1.58, 1.5, 8.8, 0.18, 2.0, { b: 0.05 });
    K.s(C.ink, M.matte); K.box(0, 0.8, 2.42, 6.9, 1.2, 0.08, { b: 0.03 });
    decal('sign', 1024, 170, Pt.gymSign, 0, 0.8, 2.47, 6.7, 1.11, 1, 1.25);
    for (const s of [-1, 1]) { K.push(s * 3.85, 0.8, 2.45); Pr.badge(K, 0.42, 0.1); K.pop(); }
  });
  spinners.push({ p: [0, EMBLEM[1], EZ + 1.3 * ES], ry: 0, r: 2.7 * ES, big: true });
  glows.add(0, EMBLEM[1], EZ + 2.4, 5.5, 0xffa020, 0.32, 0, 0, 1.0);
  glows.motes(0, 2.0, EZ + 2.4, 6, 5, 24, C.volt, 2.5, 0.06);
  lights.push([0, NZ + 4, 9, 0xffb840, 0.6], [0, Pt.ARENA.z, 8, 0xfff0d0, 0.35]);

  for (const s of [-1, 1]) {
    // flanking great coils
    const top = coil(s * 7.7, 0, NZ + 2.1, 5.4, 1.25, { glow: C.spark, body: 0x4a5a78 });
    link(top, [s * 2.5, EMBLEM[1] + 1.0, EZ + 1.2], C.spark, { w: 0.22, amp: 0.6, duty: 0.6 });
    arcs.add([s * 1.0, EMBLEM[1] + 2.0, EZ + 1.8], [s * 2.0, EMBLEM[1] + 1.5, EZ + 1.2], 0xffe080, { w: 0.12, amp: 0.3, duty: 0.4 });
    arcs.add([s * 2.2, EMBLEM[1] - 0.9, EZ + 1.2], [s * 0.8, EMBLEM[1] - 0.3 + (s < 0 ? -1.0 : 0.7), EZ + 1.8], 0xffe080, { w: 0.12, amp: 0.3, duty: 0.4 });
    // tall regimental colours
    banner(s * 11.2, 9.6, NZ + 0.6, 0, 2.4, 5.4, s < 0 ? RED_B : NAVY_B, 0, 0.5);
    K.s(C.iron, M.metal); for (const d of [-1, 1]) K.rod([s * 11.2 + d, 9.65, NZ + 0.6], [s * 11.2 + d, 9.65, NZ], 0.05, 0.05, 5);
    // side coils around the arena
    const c2 = coil(s * 10.6, 0.6, -12.6, 3.8, 1.0, { glow: C.volt });
    at(s * 12.6, 0.6, -16.2, -s * HP, () => { const t = Pr.transformer(K, 2.0, 2.0, 1.4, C.olive); Pr.cable(K, [[0, t, 0], [0.3, t + 1.2, -0.8], [0.4, 6.4, -1.5]], C.rubber, 0.07); });
    at(s * 12.6, 0.6, -9.4, -s * HP, () => Pr.switchgear(K, 3, 2.8, 0x6a7890));
    for (const z of [-15.2, -10.0]) { at(s * 10.0, 0.6, z, 0, () => Pr.cell(K, 2.2, 0.38, C.volt)); glows.add(s * 10, 1.9, z, 1.2, C.volt, 0.3); link(c2, [s * 10, 3.15, z], C.volt, { w: 0.1, amp: 0.3, duty: 0.35 }); }
    Pr.railing(K, [s * 9.4, 0.6, -8.0], [s * 9.4, 0.6, -11.2]); Pr.railing(K, [s * 9.4, 0.6, -14.0], [s * 9.4, 0.6, -17.4]);
    // generators in the back corners
    at(s * 11.6, 0.6, NZ + 1.5, 0, () => { Pr.generator(K, 2.6, 0.9, 0x4a6a8a, C.spark); });
    // corner sandbag nests inside the arena
    at(s * 7.6, 0, -17.3, -s * 0.6, () => { Pr.sandbags(K, 2.2, 3, 0.3); Pr.tin(K, 0.2, 0.69, -0.28, 0.3); });
    cols.push(['c', s * 8.0, -17.5, 1.1]);
    // floodlights
    at(s * 9.9, 0.6, -8.0, -s * 2.2, () => Pr.floodlight(K, 3.0));
    glows.add(s * 9.7, 3.6, -8.2, 1.4, 0xfff0c8, 0.5);
  }
  // heavy feeders from the coils to the dais
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) Pr.cable(K, [[s * 6.6, 0.3, NZ + 2.2 + i * 0.3], [s * 5.6, 0.08, NZ + 2.8 + i * 0.25], [s * 4.8, 0.08, NZ + 2.6 + i * 0.3], [s * 4.2, 0.4, NZ + 2.2 + i * 0.4]], i ? 0x9a3a2a : C.rubber, 0.08);

  // ---------------------------------------------------------------- entrance
  for (const s of [-1, 1]) {
    const x = s * 6.4, z = 16.7;
    at(x, 0, z, -s * 0.25, () => {
      Pr.statue(K);
      decal('plaque', 256, 150, Pt.plaque(['VERMILION GYM', 'LEADER: LT. SURGE']), 0, 0.75, 0.637, 0.78, 0.46);
    }, 0.85);
    cols.push(['r', x, z, 0.65, 0.65]);
    glows.add(x, 2.7, z + 0.1, 0.9, C.volt, 0.4);
    // supply dump in the front corners
    at(s * 9.6, 0, 16.9, s * 0.2, () => { Pr.ammo(K, 0, 0, 0.2, 0.1); Pr.ammo(K, 0.1, 0.62, 0.2, -0.2, 0.85, C.oliveD); Pr.drum(K, s * 0.2, 0, -0.75, s < 0 ? C.olive : 0x4a6a8a); });
    cols.push(['r', s * 9.9, 16.8, 1.1, 1.2]);
    // low blast curb across the front
    K.s(0x5c667a, M.plate); K.box(s * 8.2, 0.3, 18.5, 11.6, 0.6, 0.7, { b: 0.06 });
    K.s(C.yellow, M.hazard); K.box(s * 8.2, 0.62, 18.5, 11.6, 0.05, 0.5, { b: 0 });
    K.s(C.iron, M.metal); K.box(s * 2.4, 0.5, 18.5, 0.7, 1.0, 0.9, { b: 0.06 });
    K.g(C.volt, 1.6); K.ball(s * 2.4, 1.1, 18.5, 0.18, 0.14, 0.18, 10, 6);
    glows.add(s * 2.4, 1.15, 18.5, 0.8, C.volt, 0.4);
    for (const z of [-4.6, 17.6]) { K.push(0, Y, 0); Pr.cone(K, s * 11.5, z); K.pop(); }
  }
  // a few stores tucked against the deck edge, clear of every lane
  at(-10.3, 0, 11.0, HP, () => { Pr.sandbags(K, 2.6, 2, 0); });
  cols.push(['r', -10.6, 11.0, 0.55, 1.4]);
  at(10.35, 0, 13.6, -HP, () => { Pr.ammo(K, -0.7, 0, 0, 0.05); Pr.ammo(K, 0.75, 0, 0, -0.08, 1, C.oliveD); Pr.tin(K, -0.7, 0.62, 0, 0.4); Pr.tin(K, 0.7, 0.62, 0.05, -0.3); });
  cols.push(['r', 10.6, 13.6, 0.6, 1.5]);

  // stores along the deck edge beside the can field
  at(10.45, 0, 3.0, -HP, () => { Pr.drum(K, -0.45, 0, 0, C.red, 0.9); Pr.drum(K, 0.3, 0, -0.1, C.olive, 0.9); Pr.tin(K, 1.1, 0, 0, 0.3); });
  cols.push(['r', 10.7, 3.2, 0.6, 1.3]);
  at(-10.45, 0, 6.6, HP, () => { Pr.ammo(K, 0, 0, 0, 0); Pr.ammo(K, 0.1, 0.62, 0, 0.15, 0.8, 0x8a7a50); Pr.tin(K, -1.1, 0, 0.1, -0.4); });
  cols.push(['r', -10.7, 7.0, 0.6, 1.4]);
  at(-10.4, 0, -2.6, HP, () => { Pr.drum(K, -0.4, 0, 0, 0x4a6a8a, 0.9); Pr.drum(K, 0.35, 0, -0.05, C.olive, 0.9); });
  cols.push(['r', -10.7, -2.6, 0.65, 0.9]);
  // warning boards on the divider
  for (const s of [-1, 1]) at(s * 5.6, 0, -4.75, 0, () => {
    K.s(C.iron, M.metal); for (const e of [-1, 1]) K.box(e * 0.6, 0.8, 0, 0.08, 1.6, 0.08, { b: 0 });
    K.box(0, 1.75, 0, 1.6, 1.08, 0.08, { b: 0.02 }); decal('dz', 256, 170, Pt.danger(), 0, 1.75, 0.05, 1.5, 1.0);
  });
  for (const s of [-1, 1]) cols.push(['r', s * 5.6, -4.85, 0.8, 0.2]);

  // camo netting hung on the walls over the supply corners
  for (const s of [-1, 1]) at(s * (WX - 0.3), 0, s < 0 ? 17 : 17.2, -s * HP, () => Pr.camoNet(K, 3.6, 2.2, 4.4));

  // overhead work lights pooled on the deck
  for (const z of [13, 6, 0]) lights.push([0, z, 10, 0xc8d8ff, 0.22]);
  lights.push([0, 4, 7, 0xffe0b0, 0.15]);

  return { K, S, T, A, arcs, glows, banners, screens, lights, cols, spinners, coils, lampAt };
}

/** Rotor for the generator fans and the great turbine. */
export function rotor(r, big) {
  const K = new GKit(8), cnt = big ? 12 : 6;
  for (let i = 0; i < cnt; i++) {
    K.push(0, 0, 0, 0, 0, (i / cnt) * TAU);
    if (big) { K.s(i % 2 ? 0x3a4a6a : 0x2c3850, M.metal); K.extrude([[r * 0.3, -0.1], [r * 0.98, -0.15], [r * 0.95, 0.55], [r * 0.3, 0.2]], -0.05, 0.05, { b: 0.02 }); if (i % 3 === 0) { K.g(C.spark, 1.4); K.box(r * 0.7, 0.12, 0.06, r * 0.45, 0.06, 0.02, { b: 0 }); } }
    else { K.s(C.steel, M.metal); K.rbox(r * 0.5, 0, 0, r * 0.85, r * 0.32, 0.04, 0.5, 0, 0, { b: 0 }); }
    K.pop();
  }
  if (big) { K.push(0, 0, 0.05); gem(K, Pr.starPts(r * 0.8, 8, 0.74, HP), 0.12, 0x8a4a24, M.metal); K.pop(); }
  else { K.s(C.yellow, M.paint); K.ball(0, 0, 0.03, r * 0.22, r * 0.22, 0.1, 10, 6); }
  return K.geometry();
}
