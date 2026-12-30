import * as THREE from 'three';
import { rng, clamp, lerp } from '../../../core.js';
import { createSky } from '../../sky.js';
import { QUALITY } from '../../shared.js';
import { Kit, S, K_, gold, gem, seg, Q, TAU, makeField, leagueMat, kitMesh } from './league/mat.js';
import { at, place, revolve, W, yawOf, column, brazier, pedestal, star, crest, ballCrest, sunburst, archBand, archWall, stairs, balustrade, spire } from './league/parts.js';
import { Cloth } from './league/cloth.js';
import { Fires, makeHalos, makeSparks, fireworks, searchlights, confetti, twinkles, quiet } from './league/fx.js';
import { championFloor } from './league/floor.js';
import { makeCrowd } from './league/crowd.js';
import { sunsetSky, ranges } from './league/sky.js';
import { trophy, greatWing, mast } from './league/trophy.js';
import { Statues } from './league/statues.js';
import { mood, plaque } from './league/common.js';

// The Champion's stadium crowns Indigo Plateau at sunset. The bowl opens behind the foe onto a
// blazing sun framed by twin pylons and gilded wings. See ../index.js for the contract.

export const meta = { gym: 1, dust: 0xd8c0a8 };

const AXIS = 0.42, HERO = Math.PI + AXIS;
const WALL = 30, ROW_D = 1.6, ROW_H = 0.8, Y0 = 2.6, GAP = 0.5;
const STONE = 0xe8d8c8, STONE2 = 0xc8b4b0, NAVY = 0x2e3278, RED = 0xc8283c, BLUE = 0x2f58c0;
const TEAMC = [RED, BLUE, 0xe09a20, 0x6a44c8];

export function build(A) {
  const Sc = A.scene, R = rng(2026), rnd = (a, b) => a + R() * (b - a);
  const sunVis = new THREE.Vector3(...at(HERO, 1, 0.165)).normalize();
  // key light rakes in from the side so both fighters read clearly
  const key = new THREE.Vector3(0.75, 0.55, 0.25).normalize();
  const sky = (A.light = createSky(Sc, { far: 70, env: {
    sunDir: key, sunColor: 0xffc890, sunPower: 3.1, ambSky: [0.38, 0.38, 0.58], ambGround: [0.4, 0.3, 0.28],
    zenith: 0x3a3a9a, horizon: 0xffa060, fog: 0xc07a88, fogDensity: 0.0012, cloudShadow: 0, wind: 1.1,
    charFill: [0.24, 0.2, 0.22], bloom: 1.25, vignette: 0.12, shafts: 0,
  } }));
  sky.sky.removeFromParent();

  const near = new Kit(5), hero = new Kit(6);
  const sectors = Array.from({ length: 6 }, (_, i) => new Kit(20 + i));
  const kitAt = (a) => sectors[Math.floor(((((a % TAU) + TAU) % TAU) / TAU) * 6) % 6];
  hero.sway = 0.85;
  const cloth = new Cloth(), statues = new Statues();
  const fires = new Fires({ reach: 5, power: 0.6, per: 6 });
  const halos = fires.halos, seats = [], beams = [], flashes = [];
  const halo = (p, r, c, push = 1) => halos.push({ x: p[0], y: p[1], z: p[2], r, c, push });
  const banner = (k, x, y, z, w, h, col, style = 0, o = {}) => cloth.banner(W(k, x, y, z), yawOf(k), w, h, col, style, { K: k, ...o });
  const flag = (k, x, y, z, len, h, col, style = 0, turn = 0) => cloth.flag(W(k, x, y, z), yawOf(k) + turn, len, h, col, style);
  const statue = (k, id, x, y, z, h, o = {}) => { const [wx, wy, wz] = W(k, x, y, z); statues.add(id, { x: wx, y: wy, z: wz, ry: yawOf(k) + (o.turn || 0), h, kind: K_.gilt, col: 0xf2bc50, col2: 0x8a4a20, ...o }); };

  // ---------------- the bowl ----------------
  const NB = 14, span = (TAU - GAP * 2) / NB;
  const spacing = 1.15 / Math.sqrt(clamp(Q, 0.5, 1.2));
  // stands climb away from the opening so the sky stays in view
  const rowsAt = (i) => { const e = Math.min(i, NB - 1 - i); return [5, 7, 8, 9, 10, 10, 10][e]; };
  const tops = [];
  for (let b = 0; b < NB; b++) {
    const a0 = HERO + GAP + b * span, a1 = a0 + span, am = (a0 + a1) / 2, K = kitAt(am), n = seg(10, 6);
    const rows = rowsAt(b), team = b % 4, col = TEAMC[team];
    const r0 = WALL + 0.8, back = r0 + rows * ROW_D, top = Y0 + rows * ROW_H;
    tops.push({ a: am, back, top, rows });
    S(K, NAVY, K_.block); revolve(K, [[WALL, -0.5, 0.6], [WALL, Y0, 1]], a0, a1, n);
    S(K, STONE2); revolve(K, [[WALL - 0.3, -0.2, 0.7], [WALL - 0.3, 0.4], [WALL - 0.2, 0.5], [WALL, 0.5]], a0, a1, n);
    S(K, STONE); revolve(K, [[WALL, Y0 - 0.4, 0.8], [WALL - 0.3, Y0 - 0.25], [WALL - 0.3, Y0 + 0.5], [WALL - 0.2, Y0 + 0.6], [WALL + 0.5, Y0 + 0.6], [WALL + 0.6, Y0 + 0.5], [WALL + 0.6, Y0]], a0, a1, n);
    gold(K); revolve(K, [[WALL - 0.33, Y0 - 0.05], [WALL - 0.33, Y0 + 0.15]], a0, a1, n);
    S(K, 0xffa040, K_.run); K.k = 0.7; revolve(K, [[WALL - 0.05, 0.62], [WALL - 0.05, 0.78]], a0, a1, n);
    const prof = [[WALL + 0.6, Y0, 0.7]];
    for (let i = 0; i < rows; i++) { const r = r0 + (i + 1) * ROW_D, y = Y0 + i * ROW_H; prof.push([r, y, 0.6], [r, y + ROW_H, 0.95]); }
    S(K, 0x6a6488, K_.plain); revolve(K, prof, a0, a1, n);
    for (let i = 0; i < rows; i++) {
      const r = r0 + (i + 0.55) * ROW_D, y = Y0 + i * ROW_H, cnt = Math.floor((span * r - 2.2) / spacing);
      for (let k = 0; k < cnt; k++) {
        if (R() < 0.06) continue;
        const a = am + ((k + 0.5) / cnt - 0.5) * (span - 2.4 / r) + rnd(-0.004, 0.004), [x, , z] = at(a, r + rnd(-0.1, 0.1));
        seats.push({ x, y, z, ry: a + Math.PI, lo: i > 2 || QUALITY.low, team });
        if (R() < 0.12 * Q) flashes.push([x, y + 1.6, z]);
      }
    }
    // parapet and arcade
    S(K, STONE2, K_.block); revolve(K, [[back, top, 0.7], [back, top + 1.4]], a0, a1, n);
    S(K, col, K_.plain); revolve(K, [[back - 0.05, top + 0.5], [back - 0.05, top + 1.0]], a0, a1, n);
    S(K, STONE); revolve(K, [[back, top + 1.3], [back - 0.3, top + 1.4], [back - 0.3, top + 1.8], [back + 4, top + 1.8], [back + 4, -5]], a0, a1, n);
    // end cheeks
    for (const [e, nb] of [[a0, b ? rowsAt(b - 1) : 0], [a1, b < NB - 1 ? rowsAt(b + 1) : 0]]) {
      if (nb >= rows) continue;
      K.push(0, 0, 0, e - Math.PI / 2);
      S(K, STONE2, K_.block); K.extrude([[WALL, -1], [back + 4, -1], [back + 4, top + 1.8], [back, top + 1.8], [back, top + 0.6], [WALL, Y0 + 0.6]], -0.4, 0.4, { b: 0.08 });
      gold(K); K.rod([WALL, Y0 + 0.7, 0], [back, top + 0.7, 0], 0.15, 0.15, 5);
      K.pop();
    }
    // divider
    if (b) { place(K, a0, WALL); S(K, STONE); K.beam([0, Y0 + 0.15, -0.6], [0, top + 0.15, -(back - WALL)], 1.2, 0.5, { b: 0.06 }); K.box(0, Y0 / 2 + 0.4, 0.2, 1.6, Y0 + 0.8, 1.2, { b: 0.1, ao: 0.3, skip: 'y' }); gold(K); K.ball(0, Y0 + 1.1, 0.2, 0.45, 0.45, 0.45, 8, 6); K.pop(); }
    for (const o of [-0.3, 0, 0.3]) {
      const a = am + o * span;
      if (o === 0) { place(K, a, WALL); K.push(0, 1.55, 0.1); ballCrest(K, 0.6, { top: col }); K.pop(); K.pop(); }
      else cloth.banner(at(a, WALL - 0.12, Y0 - 0.45), a + Math.PI, 2.6, 1.9, col, 3, { amp: 0.3, trim: 1 });
    }
    // crown of the stands: colonnade, masts and flags
    place(K, am, back + 2, top + 1.8);
    const bw = span * back;
    if (rows >= 8) {
      for (let i = -1; i <= 1; i++) {
        K.push(i * bw / 3, 0, 0);
        S(K, STONE); archWall(K, bw / 3 + 0.3, 6.5, bw / 3 - 2.2, 5.6, -0.6, 0.6, 0.08, 10);
        K.pop();
      }
      S(K, STONE2); K.box(0, 6.8, 0, bw + 1, 0.7, 1.8, { b: 0.1 });
      gold(K); K.box(0, 6.3, 0.65, bw + 0.6, 0.2, 0.15, { b: 0 });
      banner(K, 0, 6.2, 0.9, 3.2, 6.5, col, b % 2 ? 2 : 0, { amp: 0.6 });
      for (const s of [-1, 1]) { S(K, STONE); K.cyl(s * bw / 3, 7.1, 0, 0.15, 0.1, 6, 6); spire(K, s * bw / 3, 13.1, 0, 0.25, 1); flag(K, s * bw / 3, 12.9, 0, 4.2, 2.6, col, b % 3, -0.3); }
    } else {
      for (const s of [-1, 0, 1]) {
        const h = 5.5 + (s ? 0 : 1.5);
        S(K, STONE); K.cyl(s * bw * 0.32, 0, 0, 0.18, 0.12, h, 6); spire(K, s * bw * 0.32, h, 0, 0.28, 1.2);
        flag(K, s * bw * 0.32, h - 0.2, 0, 4.2, 2.4, s ? col : TEAMC[(team + 2) % 4], s ? 1 : 2, -0.25);
      }
    }
    K.pop();
    if (b % 3 === 1 && rows >= 6) {
      place(K, a1, back + 3, top + 1.8);
      const c = mast(K, 13);
      halo(c, 7, [0.5, 0.4, 0.3], 2);
      const dir = new THREE.Vector3(-c[0] * 0.012, 1, -c[2] * 0.012).normalize().toArray();
      beams.push({ p: at(a1, back + 3, top + 4), dir, len: 160, w: 9, c: b % 2 ? [0.16, 0.14, 0.3] : [0.3, 0.2, 0.1], sweep: 0.4 });
      K.pop();
    }
    if (b % 2 === 0 && rows >= 6) {
      const [x, , z] = at(am, WALL - 2.6);
      fires.add(brazier(near, x, 0, z, 1.5, 1.2, { base: NAVY, col: STONE }));
    }
  }
  // bunting strung between the masts
  for (let b = 2; b < NB - 3; b++) {
    const p = tops[b], q = tops[b + 1]; if (p.rows < 8 || q.rows < 8) continue;
    cloth.bunting(at(p.a, p.back + 1, p.top + 12), at(q.a, q.back + 1, q.top + 12), 2.5, 12, 1.1, [RED, 0xf0b030, BLUE, 0xf4ead8]);
  }

  // ---------------- the Gate of the Sun ----------------
  const K = hero;
  place(K, HERO, WALL);
  // terrace running out to the edge of the plateau
  S(K, STONE2, K_.block); K.box(0, -6.02, -24, 80, 12, 50, { b: 0, skip: 'y' });
  K.push(0, 0, -3);
  const GY = stairs(K, 18, 5, 0.3, 0.9, 34, { col: STONE, carpet: RED, cw: 6 });
  K.pop();
  for (const s of [-1, 1]) {
    S(K, STONE2, K_.block); K.box(s * 22, GY / 2, -22, 28, GY, 30, { b: 0.1, skip: 'y' });
    gold(K); K.box(s * 22, GY - 0.3, -6.98, 28, 0.14, 0.1, { b: 0 });
    balustrade(K, [s * 3, GY, -36], [s * 36, GY, -36], 1.3, STONE);
    S(K, NAVY); K.box(s * 10.4, 0.9, -5, 2.6, 1.8, 5.6, { b: 0.12, ao: 0.3, skip: 'y' });
    S(K, STONE); K.box(s * 10.4, 1.95, -5, 3, 0.35, 6, { b: 0.08 });
    gold(K); star(K, s * 10.4, 0.95, -2.2, 0.7, 5, 0.45); K.ball(s * 10.4, 2.6, -3, 0.6, 0.6, 0.6, 10, 8);
    fires.add(brazier(K, s * 14.5, GY, -8.5, 1.7, 1.0, { tall: 1.3, base: NAVY, col: STONE }), 1.2);
  }
  // close the corners between terrace and stands with a curved screen of columns
  for (const s of [-1, 1]) {
    const a0 = s < 0 ? HERO + 0.3 : HERO - GAP - 0.02, a1 = s < 0 ? HERO + GAP + 0.02 : HERO - 0.3;
    S(K, STONE2, K_.block); revolve(K, [[WALL + 8, 0, 0.7], [WALL + 8, 4]], a0, a1, 6);
    S(K, STONE); revolve(K, [[WALL + 8, 4], [WALL + 7.7, 4.1], [WALL + 7.7, 4.6], [WALL + 10, 4.6]], a0, a1, 6);
    S(K, NAVY, K_.frieze, 1.4); revolve(K, [[WALL + 7.95, 1.4], [WALL + 7.95, 2.8]], a0, a1, 6);
  }
  K.push(0, GY, -14);
  // trophy on its dais
  S(K, STONE); K.lathe(0, 0, -2, [[4.6, 0, 0.7], [4.6, 0.4], [4.0, 0.45], [4.0, 0.85], [3.4, 0.9], [3.4, 1.3], [0, 1.3]], 32, { crease: 0.8 });
  S(K, 0xffa040, K_.run); K.lathe(0, 0, -2, [[4.03, 0.58], [4.03, 0.72]], 32);
  K.push(0, 1.3, -2); trophy(K, 6.6); K.pop();
  halo(W(K, 0, 7.5, -2), 6, [0.3, 0.18, 0.06], 2.5);

  // twin pylons
  const PX = 15.5, PH = 15;
  for (const s of [-1, 1]) {
    K.push(s * PX, 0, -3);
    S(K, NAVY); K.box(0, 1.5, 0, 8, 3, 8, { b: 0.2, ao: 0.3, skip: 'y' });
    S(K, STONE); K.box(0, 3.3, 0, 8.6, 0.6, 8.6, { b: 0.15 });
    S(K, STONE, K_.block); K.lathe(0, 3.6, 0, [[4.6, 0, 0.8], [3.6, PH - 3.6]], 4, { a0: Math.PI / 4, crease: 0.9 });
    S(K, NAVY); K.extrude([[-1.9, 5], [1.9, 5], [1.5, PH - 1.5], [-1.5, PH - 1.5]], 2.4, 3.3, { b: 0.05, back: false });
    gold(K); for (const e of [-1, 1]) K.beam([e * 3.25, 3.6, 3.25], [e * 2.55, PH, 2.55], 0.35, 0.35, { b: 0 });
    S(K, STONE); K.box(0, PH + 0.4, 0, 7, 0.9, 7, { b: 0.15 });
    S(K, NAVY); K.box(0, PH + 1.6, 0, 5.6, 1.6, 5.6, { b: 0.1 });
    gold(K); K.box(0, PH + 2.55, 0, 6.2, 0.35, 6.2, { b: 0.08 });
    fires.add(brazier(K, 0, PH + 2.7, 0, 3.0, 0.4, { tall: 1.5 }), 1);
    banner(K, 0, PH - 2, 3.7, 3.4, 9.5, s < 0 ? RED : BLUE, 0, { amp: 0.5 });
    K.push(s * 2.4, 4.5, -1, -s * 0.3); greatWing(K, s, 19); K.pop();
    K.pop();
    beams.push({ p: W(K, s * PX, PH + 3, -5), dir: [s * 0.3, 1, 0], len: 200, w: 10, c: [0.3, 0.2, 0.1], sweep: 0.3 });
  }
  // the great ring that frames the sun
  const RY = 8.6, RR = 10.5, RZ = -10;
  gold(K); archBand(K, 0, RY, RZ, RR - 0.4, 0.8, 1.0, seg(56, 32), -0.75, Math.PI + 0.75);
  S(K, STONE); archBand(K, 0, RY, RZ - 0.5, RR + 0.4, 1.4, 1.4, seg(48, 28), -0.75, Math.PI + 0.75);
  gold(K); archBand(K, 0, RY, RZ - 0.5, RR + 1.8, 0.35, 1.7, seg(48, 28), -0.75, Math.PI + 0.75);
  archBand(K, 0, RY, RZ, RR - 1.6, 0.25, 0.3, seg(48, 28), -0.6, Math.PI + 0.6);
  S(K, 0xffb050, K_.run); archBand(K, 0, RY, RZ + 0.25, RR + 0.95, 0.3, 0.1, seg(48, 28), -0.7, Math.PI + 0.7);
  for (let i = 0; i <= 20; i++) {
    const a = lerp(-0.4, Math.PI + 0.4, i / 20), L = i === 10 ? 6 : i % 2 ? 2.2 : 4;
    K.push(Math.cos(a) * (RR + 2), RY + Math.sin(a) * (RR + 2), RZ - 0.5, 0, 0, a - Math.PI / 2);
    gold(K); K.lathe(0, 0, 0, [[i === 10 ? 1.3 : 0.7, 0], [0, L]], 4, { a0: 0.78 });
    K.pop();
    if (i % 2 === 0) { gem(K, i % 4 ? 0x4a80ff : 0xff4050); K.ball(Math.cos(a) * (RR + 1.1), RY + Math.sin(a) * (RR + 1.1), RZ + 0.4, 0.5, 0.5, 0.3, 8, 6); }
    if (i % 2 === 0) { gold(K); K.rod([Math.cos(a) * (RR - 1.5), RY + Math.sin(a) * (RR - 1.5), RZ], [Math.cos(a) * (RR - 0.3), RY + Math.sin(a) * (RR - 0.3), RZ], 0.12, 0.12, 4); }
  }
  for (const s of [-1, 1]) { S(K, NAVY); K.box(s * 9, 1.5, RZ - 0.5, 5, 3, 4, { b: 0.15 }); gold(K); K.box(s * 9, 3.1, RZ - 0.5, 5.4, 0.3, 4.4, { b: 0.05 }); }
  // golden guardians
  for (const s of [-1, 1]) {
    const x = s * 8.2;
    const top = pedestal(K, x, 0, 2, 2.2, 1.8, { base: NAVY, col: STONE });
    statue(K, s < 0 ? 'blastoise' : 'charizard', x, top, 2, s < 0 ? 5.2 : 6.2, { maxW: 8.5, turn: -s * 0.55, tris: 10000, lift: 1 });
  }
  K.pop(); K.pop();

  // ---------------- champions' gallery opposite the gate ----------------
  {
    const t = tops[NB / 2], a = HERO + Math.PI, B = kitAt(a);
    place(B, a, t.back + 1, t.top + 1.8);
    S(B, STONE, K_.block); B.box(0, 5, -2, 24, 10, 6, { b: 0.2 });
    S(B, NAVY); B.box(0, 5.5, 1.05, 21, 4.4, 0.2, { b: 0.05 });
    const sg = plaque('CHAMPIONSHIP', 19, { punch: true, bg: '#8a1c2c', gain: 1.2 }); sg.position.set(...W(B, 0, 5.5, 1.2)); sg.rotation.y = yawOf(B); Sc.add(sg);
    S(B, STONE2); B.box(0, 10.4, -2, 25.5, 0.9, 7, { b: 0.15 });
    gold(B); B.box(0, 9.8, 1.1, 24.2, 0.25, 0.2, { b: 0 });
    for (const s of [-1, 1]) { column(B, s * 12.5, 0, 1.5, 0.9, 10, { plain: true, base: NAVY, col: STONE }); spire(B, s * 11, 10.8, -1, 0.9, 6); banner(B, s * 15.5, 9.5, 1.5, 3.4, 8, s < 0 ? RED : BLUE, 2); }
    B.push(0, 15.5, -2); sunburst(B, 3, 7.5, 20, 0.3); crest(B, 10, { gem: 0xe02838 }); B.pop();
    B.pop();
  }
  // ground beyond the bowl
  S(near, 0x5a4a60, K_.plain); near.lathe(0, -0.4, 0, [[140, 0], [WALL + 20, 0]], 32);

  // ---------------- assemble ----------------
  const pools = [{ x: 0, z: 0, r: 24, core: 0.7 }];
  const F = makeField({ fires: fires.lights, pools, half: 64, shade: [0.75, 0, 12, 1.05], yRange: 40, fireH: 5, wobble: 6,
    haze: [60, 0.004, 60, 0.3], hazeCol: [0.6, 0.32, 0.4], fireCol: [0.8, 0.4, 0.12] });
  const mo = { block: [3, 1.5], rim: [0.9, 0.5, 0.25], rimDir: sunVis.toArray(), goldK: 1.05 };
  const mat = leagueMat(F, { ...mo, ring: 30 }), heroMat = leagueMat(F, mo);
  Sc.add(sunsetSky(sunVis, F.uExcite), ranges(sunVis, HERO));
  const floor = championFloor(F, AXIS, WALL); Sc.add(floor.mesh);
  kitMesh(Sc, near, mat, { name: 'bowl-near', cast: true });
  for (const k of sectors) kitMesh(Sc, k, mat, { name: 'bowl' });
  kitMesh(Sc, hero, heroMat, { name: 'sun-gate' });
  Sc.add(statues.build(F, mo), cloth.build(F, { lift: 0.7, glowK: 0.15 }), makeCrowd(seats, F, 1.05));
  fires.build(Sc, F);
  Sc.add(quiet(makeHalos(halos, F), 'halos'), searchlights(beams, F), twinkles(flashes, F, { size: 0.7, rate: 0.3, duty: 0.03 }));
  const shells = [[-0.75, 200, 42, 18], [0.75, 200, 44, 18], [-1.2, 150, 50, 18], [1.3, 160, 48, 18], [-0.3, 260, 58, 24], [0.32, 270, 62, 24], [-0.55, 230, 48, 20], [0.56, 230, 50, 20], [2.2, 150, 55, 20], [-2.3, 150, 55, 20], [3.1, 160, 60, 20]]
    .map(([da, r, y, s]) => [...at(HERO + da, r, y), s]);
  Sc.add(fireworks(shells, F, [[1, 0.7, 0.2], [1, 0.25, 0.3], [0.4, 0.6, 1], [0.8, 0.4, 1], [0.3, 1, 0.7]]));
  Sc.add(confetti(500, [[1, 0.7, 0.2], [0.9, 0.15, 0.2], [0.2, 0.4, 1], [1, 0.95, 0.85]], { r0: 14, r1: 40, top: 28 }, F));
  const motes = Array.from({ length: 50 }, () => { const [x, y, z] = at(R() * TAU, rnd(10, 30), rnd(0, 6)); return { x, y, z, s: 1 }; });
  Sc.add(quiet(makeSparks(motes, { per: 3, rise: 7, col: [2, 1.3, 0.5], size: 0.06, speed: 0.08, spread: 4, drift: 4 }), 'motes'));

  const [gx, , gz] = at(HERO, WALL + 16);
  A.focus = new THREE.Vector3(gx, 8, gz);
  A.camLimit = 23;
  A.floorAt = () => 0;
  A.dust = meta.dust;
  A.vfxLook = { veil: 0.15 };
  A.intro = {
    pos: [at(HERO + 2.75, 18, 12), at(HERO + 3.1, 18, 9.5), at(HERO + 3.6, 16, 5.5), [8.5, 2.8, 11]],
    look: [at(HERO, 50, 12), at(HERO, 40, 9), [-3, 2.5, -8], [-0.5, 1.3, -1.5]],
  };
  mood(A, F, floor, (dt, t, cam) => sky.update(dt, t, cam));
  return true;
}
