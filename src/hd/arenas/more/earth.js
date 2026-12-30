import * as THREE from 'three';
import { rng, clamp, lerp, smooth, angDiff, fbm } from '../../../core.js';
import { createIndoorLight } from '../../light.js';
import { Kit, K8, Q, seg, count, TAU, HERO, at, at3, place, local, revolve, surf, glow, metal, addMesh, prism, boulder, column, crystals, facets, archRing, archWall, archPts, earthBadge, plaque, excitement } from './magma/kit.js';
import { makeField, sceneryMat } from './magma/mat.js';
import { makeHalos, makeShafts, makeMist, makeEmbers, makeSmoke, makeDome } from './magma/fx.js';
import { Cloth } from './magma/cloth.js';
import { makeCrowd } from './magma/crowd.js';
import { EC, earthFloor, arcade, lantern, sentinel, drifters, sandFalls } from './magma/colosseum.js';

// Viridian Gym: a colosseum sunk deep into banded earth, lit through an oculus far overhead.
export const meta = { gym: 1, dust: 0xb08860 };

const WALL = 26, Y0 = 3.4, ROWS = 5, RD = 1.6, RH = 0.9;
const BACK = WALL + 0.8 + ROWS * RD, TOP = Y0 + ROWS * RH; // 34.8, 7.9
const ARC = BACK + 1.2, T1 = 7, T2 = 6.5, CROWN = TOP + T1 + T2;
const GATE = 0.5, SMALL = 0.1;

export function build(A) {
  const S = A.scene, R = rng(5150), rnd = (a, b) => a + R() * (b - a);
  const sunDir = new THREE.Vector3(0.42, 0.86, 0.3).normalize();
  A.light = createIndoorLight(S, {
    sunDir, sunColor: 0xfff0dc, sunPower: 2.9, ambSky: [0.32, 0.36, 0.52], ambGround: [0.30, 0.25, 0.24],
    zenith: 0x3a5a8a, horizon: 0xd8b890, fog: 0x2c2830, fogDensity: 0.006, background: 0x141014,
    far: 70, wind: 0.5, charFill: [0.24, 0.22, 0.22], bloom: 1.15, vignette: 0.14, grade: 0.8,
  });
  S.add(makeDome({ low: [0.9, 0.7, 0.5], mid: [0.5, 0.62, 0.75], high: [0.25, 0.45, 0.8], cloud: [0.7, 0.7, 0.8], cloudLit: [1.2, 1.1, 1.0], cover: 0.45 }));

  const near = new Kit(21), hero = new Kit(22), vault = new Kit(23);
  const sectors = Array.from({ length: 6 }, (_, i) => new Kit(40 + i));
  const kitAt = (a) => sectors[Math.floor(((((a % TAU) + TAU) % TAU) / TAU) * 6) % 6];
  const cloth = new Cloth(), lights = [], halos = [], seats = [], sands = [], dusts = [];
  const lamp = (K, x, y, z, s = 1, h = 2.4, jade = false) => {
    const w = lantern(K, x, y, z, s, h, jade ? 0x60e0a0 : EC.lamp);
    lights.push({ x: w.x, y: w.y, z: w.z, r: 6 * s, i: 0.7 });
    halos.push({ x: w.x, y: w.y, z: w.z, r: 2.4 * s, c: jade ? [0.06, 0.3, 0.15] : [0.35, 0.2, 0.07], push: 0.8 * s });
  };
  const CLOTHS = [EC.ink, EC.wine, EC.ink, EC.moss];

  // ---- bowl
  const gates = [{ a: HERO, w: GATE, big: 1 }, { a: HERO + Math.PI, w: SMALL }, { a: HERO + 1.6, w: SMALL }, { a: HERO - 1.6, w: SMALL }]
    .map((g) => ({ ...g, a: ((g.a % TAU) + TAU) % TAU })).sort((p, q) => p.a - q.a);
  const spacing = 1.15 / Math.sqrt(clamp(Q, 0.5, 1.2));
  let bay = 0;
  gates.forEach((g, gi) => {
    const nx = gates[(gi + 1) % gates.length], s0 = g.a + g.w, s1 = (nx.a <= g.a ? nx.a + TAU : nx.a) - nx.w;
    const bays = Math.max(1, Math.round((s1 - s0) / 0.4)), bw = (s1 - s0) / bays;
    for (let b = 0; b < bays; b++, bay++) {
      const a0 = s0 + b * bw, a1 = a0 + bw, am = (a0 + a1) / 2, K = kitAt(am), n = seg(8, 5), cl = CLOTHS[bay % 4];
      // podium
      surf(K, EC.basalt, K8.brick); revolve(K, [[WALL, -0.5, 0.6], [WALL, Y0, 1]], a0, a1, n);
      surf(K, EC.umber); revolve(K, [[WALL - 0.3, -0.2, 0.7], [WALL - 0.3, 0.5], [WALL, 0.65]], a0, a1, n);
      surf(K, EC.clayLight); revolve(K, [[WALL, Y0 - 0.5, 0.8], [WALL - 0.35, Y0 - 0.3], [WALL - 0.35, Y0 + 0.6], [WALL - 0.2, Y0 + 0.75], [WALL + 0.5, Y0 + 0.75], [WALL + 0.6, Y0]], a0, a1, n);
      metal(K, EC.gold); revolve(K, [[WALL - 0.38, Y0 - 0.05], [WALL - 0.38, Y0 + 0.15]], a0, a1, n); revolve(K, [[WALL - 0.38, Y0 + 0.4], [WALL - 0.38, Y0 + 0.48]], a0, a1, n);
      revolve(K, [[WALL - 0.04, 0.9], [WALL - 0.04, 1.0]], a0, a1, n);
      // seating
      const prof = [[WALL + 0.6, Y0, 0.7]];
      for (let i = 0; i < ROWS; i++) { const r = WALL + 0.8 + (i + 1) * RD, y = Y0 + i * RH; prof.push([r, y, 0.6], [r, y + RH - 0.1, 0.95], [r + 0.1, y + RH, 1.05]); }
      prof.push([ARC + 4, TOP]);
      surf(K, 0x5a4640); revolve(K, prof, a0, a1, n);
      for (let i = 0; i < ROWS; i++) {
        const r = WALL + 0.8 + (i + 0.55) * RD, cnt = Math.floor((bw * r - 2.4) / spacing);
        for (let k = 0; k < cnt; k++) { if (R() < 0.12) continue; const a = am + ((k + 0.5) / cnt - 0.5) * (bw - 2.6 / r); seats.push([...at3(a, r, Y0 + i * RH), a + Math.PI, bay]); }
      }
      // two tiers of arcades
      const sub = 3, sw = bw / sub;
      for (const [y, h, rr, col] of [[TOP, T1, ARC, EC.clay], [TOP + T1, T2, ARC + 1.5, EC.clayLight]]) {
        const w = 2 * rr * Math.sin(sw / 2) + 0.05;
        for (let k = 0; k < sub; k++) {
          const a = a0 + (k + 0.5) * sw; place(K, a, rr, y);
          const ow = w * 0.62;
          arcade(K, w, h - 0.8, ow, h - 0.8 - ow / 2 - 1.1, 1.6, { col, trim: y > TOP ? EC.ochre : EC.clayLight, n: seg(8, 6), key: y > TOP ? null : EC.gold });
          // engaged half column on the pier
          surf(K, EC.ochre); K.lathe(-w / 2, 0, 0, [[0.42, 0, 0.7], [0.36, h - 1.2]], 5, { a0: 0, arc: Math.PI });
          metal(K, EC.gold); K.box(-w / 2, h - 1.1, 0.1, 1.1, 0.5, 0.9, { b: 0 });
          if (y === TOP) {
            // lamplight pooling on the back wall of each arch
            glow(K, 0xd88a40, 1); const hh = h - 1.9, kk = k === 1 ? 0.2 : 0.11;
            K.grid(4, 5, (u, v) => { const yy = v * hh, hw = yy > hh - ow / 2 ? Math.sqrt(Math.max(0, (ow / 2) ** 2 - (yy - hh + ow / 2) ** 2)) : ow / 2, xx = (u - 0.5) * 2 * hw; return [xx, yy, -3.6, 0.03 + kk * Math.exp(-Math.hypot(xx, (yy - 2.6) * 0.8) / 1.6) * 2]; }, { n: () => [0, 0, 1] });
            if (k === 1) { glow(K, EC.lamp, 0.9); K.ball(0, 2.8, -3.3, 0.22, 0.32, 0.22, 6, 4); }
          }
          K.pop();
        }
        surf(K, 0x241c22, K8.plain); revolve(K, [[rr + 3.8, y, 0.6], [rr + 3.8, y + h, 1]], a0, a1, n);
        surf(K, EC.umber); revolve(K, [[rr + 3.8, y + h - 0.8], [rr, y + h - 0.8]], a0, a1, n);
        surf(K, EC.clayLight); revolve(K, [[rr, y + h - 0.9, 0.8], [rr - 0.5, y + h - 0.6], [rr - 0.5, y + h], [rr + 4, y + h]], a0, a1, n);
        metal(K, EC.gold); revolve(K, [[rr - 0.53, y + h - 0.42], [rr - 0.53, y + h - 0.2]], a0, a1, n);
      }
      // attic
      surf(K, EC.clayDark, K8.brick); revolve(K, [[ARC + 2, CROWN, 0.8], [ARC + 2, CROWN + 3]], a0, a1, n);
      surf(K, EC.basalt); revolve(K, [[ARC + 2, CROWN + 3], [ARC + 1.5, CROWN + 3.2], [ARC + 1.5, CROWN + 3.8], [ARC + 8, CROWN + 3.8]], a0, a1, n);
      metal(K, EC.gold); revolve(K, [[ARC + 1.95, CROWN + 1.4], [ARC + 1.95, CROWN + 1.6]], a0, a1, n);

      // divider pier with a long banner
      place(K, a0, WALL);
      surf(K, EC.clay); K.beam([0, Y0 + 0.2, -0.6], [0, TOP + 0.2, -(BACK - WALL)], 1.4, 0.7, { b: 0.08 });
      surf(K, EC.clayDark); K.box(0, Y0 / 2 + 0.4, 0.25, 2, Y0 + 0.8, 1.3, { b: 0.12, ao: 0.3, skip: 'y' });
      surf(K, EC.clayLight); K.box(0, Y0 + 1.0, 0.25, 2.4, 0.45, 1.7, { b: 0.1 });
      metal(K, EC.gold); K.extrude([[0, 1.2], [0.55, 2.1], [0, 3.0], [-0.55, 2.1]], 0.9, 1.02, { b: 0.04, back: false });
      lamp(K, 0, Y0 + 1.2, 0.25, 1.1, 0.9);
      const pz = -(ARC - WALL) + 0.6;
      surf(K, EC.basalt, K8.brick); K.box(0, TOP + (T1 + T2) / 2, pz - 1, 3, T1 + T2 + 1, 3, { b: 0.15 });
      surf(K, EC.clayLight); K.box(0, CROWN + 0.8, pz - 1, 3.6, 0.8, 3.6, { b: 0.12 });
      metal(K, EC.gold); prism(K, 0, CROWN + 1.2, pz - 1, 1.3, 4, { n: 4, rot: Math.PI / 4, top: 0.05, b: 0, cap: false });
      cloth.hang(K, 0, CROWN - 0.6, pz + 0.9, 3.4, 11.5, cl, 1, 0.6);
      K.pop();
      for (const o of [-0.25, 0.25]) { place(K, am + o * bw, WALL - 0.45); cloth.hang(K, 0, Y0 - 0.35, 0, 2.6, 2.5, cl, 2, 0.25); K.pop(); }
      // canopy sail reaching in from the crown
      if (bay % 2 === 0) {
        const i0 = a0 + 0.02, i1 = a1 - 0.02;
        cloth.sail(at3(i0, ARC + 1, CROWN + 6), at3(i1, ARC + 1, CROWN + 6), at3(lerp(i0, i1, 0.8), 27, CROWN + 10), at3(lerp(i0, i1, 0.2), 27, CROWN + 10), bay % 4 ? EC.wine : EC.ink, 1.2, 0.35);
        for (const t of [i0, i1]) { const [x, z] = at(t, ARC + 1.2); metal(K, EC.bronze); K.rod([x, CROWN + 3, z], [x, CROWN + 6.5, z], 0.18, 0.12, 5); }
      }
    }
  });
  // ring that anchors the sails
  metal(vault, EC.bronze); vault.lathe(0, CROWN + 10, 0, [[27.2, 0.2], [26.8, 0.2], [26.8, -0.2], [27.2, -0.2], [27.2, 0.2]], 64);

  for (const g of gates) if (!g.big) {
    const K = kitAt(g.a), w = 2 * WALL * Math.sin(g.w) + 1.6, H = TOP + 2.5;
    place(K, g.a, WALL + 0.2);
    surf(K, EC.clayDark, K8.brick); archWall(K, w, H, 3.8, 6, -(ARC - WALL) - 5, 0, 0.1);
    surf(K, 0x120c0c, K8.plain); K.extrude(archPts(4, 6.1), -5, -4.8, { b: 0, back: false });
    glow(K, 0xc87830, 1); K.grid(1, 4, (u, v) => [(u - 0.5) * 3.8, v * 5, -4.7, lerp(0.3, 0.02, v)], { n: () => [0, 0, 1] });
    metal(K, EC.bronze); for (let i = -3; i <= 3; i++) K.box(i * 0.52, 3, -1.2, 0.12, 6, 0.12, { b: 0 });
    for (const y of [1.5, 3, 4.5]) K.box(0, y, -1.2, 3.8, 0.12, 0.14, { b: 0 });
    archRing(K, 0, 4.1, 0.1, 1.9, 0.7, 0.7, { n: 9, col: EC.clayLight, key: EC.gold });
    for (const s of [-1, 1]) { surf(K, EC.clayLight); K.box(s * 2.25, 2.05, 0.1, 0.7, 4.1, 0.7, { b: 0.08, ao: 0.3 }); }
    surf(K, EC.basalt); K.box(0, H, -1, w + 0.8, 0.8, 3, { b: 0.12 });
    metal(K, EC.gold); K.box(0, H - 0.6, 0.05, w, 0.2, 0.2, { b: 0 });
    earthBadge(K, 0, 8.4, 0.15, 1.2);
    // close the arcades behind
    surf(K, EC.clayDark, K8.brick); K.box(0, (TOP + CROWN + 4) / 2, -(ARC - WALL) - 2.5, w + 4, CROWN + 4 - TOP, 4, { b: 0.1 });
    cloth.hang(K, 0, CROWN - 0.5, -(ARC - WALL) - 0.2, 4.2, 10, EC.wine, 1, 0.4);
    K.pop();
  }

  // ---- the tribunal
  place(hero, HERO, WALL);
  const K = hero, W = (x, y, z) => local(HERO, WALL, x, y, z), HW = WALL * Math.tan(GATE);
  // cheek walls closing the stands
  for (const s of [-1, 1]) {
    K.push(s * (HW + 0.6), 0, 0, -s * GATE);
    surf(K, EC.clayDark, K8.brick); K.push(0, 0, 0, Math.PI / 2);
    K.extrude([[0, -0.5], [16, -0.5], [16, CROWN + 4], [9.5, CROWN + 4], [9.5, TOP + 1.5], [0, Y0 + 1.5]], -0.8, 0.8, { b: 0.1 });
    for (let i = 0; i < 3; i++) {
      const z = -3 - i * 3.2, h = Y0 + 3 + i * 2.6;
      surf(K, EC.basalt); K.box(-s * 0.9, h / 2, z, 0.8, h, 1.2, { b: 0.1 });
      metal(K, EC.gold); K.box(-s * 0.9, h, z, 1.0, 0.25, 1.4, { b: 0.04 });
    }
    K.pop(); K.pop();
  }
  surf(K, EC.umber, K8.brick); K.box(0, -0.3, -16, 60, 0.5, 32, { b: 0 });
  // grand stair
  const STEPS = 5, SH = 0.3, GY = STEPS * SH;
  for (let i = 0; i < STEPS; i++) {
    const h = SH * (i + 1), f = -1.5 - i * 0.8, d = f + 26, w = 13 - i * 0.2;
    surf(K, i % 2 ? EC.clay : EC.clayLight); K.box(0, h / 2, f - d / 2, w, h, d, { b: 0.05, skip: 'y' });
    surf(K, EC.black, K8.plain); K.box(0, h / 2 + 0.02, f - d / 2 + 0.03, 4.6, h, d, { b: 0 });
    metal(K, EC.gold); for (const s of [-1, 1]) K.box(s * 2.1, h / 2 + 0.03, f - d / 2 + 0.04, 0.16, h, d, { b: 0 });
  }
  for (const s of [-1, 1]) {
    sentinel(K, s * 10.2, 0, -4.6, 0.92, -s * 0.4);
    lamp(K, s * 6.6, 0, -0.6, 1.0, 1.2);
  }
  K.push(0, GY, -11);
  // stepped ziggurat rising behind the pylon
  let ty = -GY;
  [[44, 8, 0], [36, 6.5, -3], [28, 6.5, -6], [20, 7, -9]].forEach(([w, h, z], i) => {
    surf(K, i % 2 ? EC.clay : EC.clayDark, K8.brick);
    K.extrude([[-w / 2, ty], [w / 2, ty], [w / 2 - 1.5, ty + h], [-w / 2 + 1.5, ty + h]], z - 14, z - 3, { b: 0.2 });
    surf(K, EC.clayLight); K.box(0, ty + h, z - 8, w - 2.2, 0.6, 11, { b: 0.12 });
    if (i < 3) for (const s of [-1, 1]) for (let x = 12.5; x < w / 2 - 3; x += 3.4) { surf(K, EC.black, K8.plain); K.box(s * x, ty + h / 2, z - 2.98, 1.3, h * 0.5, 0.1, { b: 0 }); glow(K, EC.lamp, 0.35); K.box(s * x, ty + h * 0.42, z - 2.9, 0.7, h * 0.3, 0.1, { b: 0 }); }
    metal(K, EC.gold); K.box(0, ty + h - 0.6, z - 2.95, w - 3, 0.22, 0.15, { b: 0 });
    for (let x = -w / 2 + 3; x <= w / 2 - 3; x += 2.2) { surf(K, EC.basalt); K.extrude([[x - 0.6, ty + h + 0.3], [x + 0.6, ty + h + 0.3], [x + 0.4, ty + h + 1.3], [x - 0.4, ty + h + 1.3]], z - 3.4, z - 2.7, { b: 0.05 }); }
    ty += h;
  });
  // twin battered towers
  const PH = 16, IX = 4.8;
  for (const s of [-1, 1]) {
    surf(K, EC.clay, K8.brick); K.extrude([[s * IX, 0], [s * 10.4, 0], [s * 8.8, PH], [s * (IX + 0.3), PH]], -7, 0.5, { b: 0.2 });
    surf(K, EC.basalt); K.box(s * 7.6, 0.6, -3, 6.2, 1.2, 7.6, { b: 0.12 });
    surf(K, EC.basalt); K.extrude([[s * 4.9, PH], [s * 9, PH], [s * 9.8, PH + 1.5], [s * 4.4, PH + 1.5]], -7.5, 1.3, { b: 0.15 });
    metal(K, EC.gold); K.box(s * 7.1, PH + 1.6, -3.1, 5.6, 0.25, 9, { b: 0.05 }); K.box(s * 7, PH - 0.4, 0.55, 4, 0.25, 0.15, { b: 0 });
    K.beam([s * (IX + 0.15), 1.2, 0.55], [s * (IX + 0.42), PH - 0.5, 0.55], 0.2, 0.25, { b: 0 });
    surf(K, EC.basalt); prism(K, s * 7.1, PH + 1.7, -3, 2.3, 3, { n: 4, rot: Math.PI / 4, top: 0.7, b: 0.1 });
    metal(K, EC.gold); prism(K, s * 7.1, PH + 4.7, -3, 1.6, 5.5, { n: 4, rot: Math.PI / 4, top: 0.04, b: 0, cap: false });
    cloth.hang(K, s * 7.3, PH - 1.3, 1.0, 3.0, 12, EC.ink, 1, 0.35);
    // outer buttress carrying a jade lamp
    surf(K, EC.clayDark, K8.brick); K.extrude([[s * 10, -GY], [s * 14, -GY], [s * 13.2, 8], [s * 9.5, 8]], -6, -1, { b: 0.15 });
    surf(K, EC.clayLight); K.box(s * 11.4, 8.2, -3.5, 4.2, 0.5, 5.4, { b: 0.1 });
    lamp(K, s * 11.6, 8.45, -3, 1.8, 1.0, true);
  }
  // deep portal
  surf(K, EC.black, K8.plain); K.box(0, PH / 2, -5, 11, PH + 2, 1, { b: 0 });
  for (const s of [-1, 1]) {
    surf(K, 0x3c3034, K8.cut); K.box(s * 1.7, 2.0, -3.8, 3.3, 4, 0.5, { b: 0.08 });
    metal(K, EC.bronze);
    for (const y of [0.6, 2.0, 3.4]) K.box(s * 1.7, y, -3.5, 3.1, 0.16, 0.12, { b: 0 });
    for (let i = 0; i < 3; i++) for (const y of [1.3, 2.7]) K.ball(s * (0.8 + i * 0.9), y, -3.52, 0.13, 0.13, 0.1, 6, 4);
    metal(K, EC.gold); K.box(s * 0.1, 2.0, -3.5, 0.12, 4, 0.12, { b: 0 });
    surf(K, EC.clayLight); K.box(s * 3.9, 2.1, -3.4, 1, 4.2, 1.4, { b: 0.1 });
  }
  surf(K, EC.basalt); K.box(0, 4.95, -2.8, 10.4, 1.8, 2.6, { b: 0.12 });
  metal(K, EC.gold); K.box(0, 4.1, -1.48, 10, 0.14, 0.1, { b: 0 }); K.box(0, 5.8, -1.48, 10, 0.14, 0.1, { b: 0 });
  const signAt = K.world(0, 4.95, -1.46);
  // pointed niche holding the great badge
  const BY = 9.3;
  const lancet = (w, y0, h) => { const o = [[-w, y0], [w, y0]]; for (let i = 0; i <= 8; i++) { const t = i / 8; o.push([w * Math.max(0, Math.cos((t * Math.PI) / 2)) ** 0.8, y0 + h * 0.45 + h * 0.55 * t]); } for (let i = 7; i >= 0; i--) { const t = i / 8; o.push([-w * Math.max(0, Math.cos((t * Math.PI) / 2)) ** 0.8, y0 + h * 0.45 + h * 0.55 * t]); } return o; };
  surf(K, EC.clayLight); K.extrude(lancet(4.7, 5.8, 10.4), -4.6, -3.9, { b: 0.15, back: false });
  metal(K, EC.gold); K.extrude(lancet(4.05, 5.9, 9.6), -4, -3.75, { b: 0.05, back: false });
  surf(K, 0x16241f, K8.plain); K.extrude(lancet(3.8, 6.0, 9.2), -3.8, -3.68, { b: 0, back: false });
  // strata chevrons engraved behind the crest
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { metal(K, i % 2 ? EC.bronze : 0x6a5a40); const y = 6.6 + i * 1.15, w = i > 3 ? 3.4 - (i - 3) * 1.0 : 3.5; K.beam([s * 0.4, y, -3.62], [s * w, y + w * 0.45, -3.62], 0.08, 0.16, { b: 0 }); }
  earthBadge(K, 0, BY, -3.2, 2.85, { lit: 0.7 });
  const hub = K.world(0, BY, -1.2);
  // crown of blades
  surf(K, EC.basalt); K.box(0, PH + 0.8, -3.5, 11, 1.6, 5, { b: 0.15 });
  metal(K, EC.gold); K.box(0, PH + 0.8, -0.95, 10, 0.3, 0.15, { b: 0 });
  for (let i = -2; i <= 2; i++) {
    const h = 11 - Math.abs(i) * 3, x = i * 2, y = PH + 1.6;
    surf(K, i % 2 ? EC.clay : EC.basalt); K.extrude([[x - 0.95, y], [x + 0.95, y], [x + 0.7, y + h], [x, y + h + 1.8], [x - 0.7, y + h]], -4.4, -2.8, { b: 0.12 });
    metal(K, EC.gold); K.box(x, y + h / 2, -2.75, 0.25, h * 0.85, 0.1, { b: 0 });
  }
  K.pop();
  // raw earth breaking through beside the tribunal
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) column(K, s * (17 + i * 2.2), -1, -9 - i * 2.4, 3.6, 14 + i * 5 + rnd(0, 5), 0x8a7a70, { kind: K8.earth, rz: -s * 0.1 });
    crystals(K, s * 13.6, 0, -8.5, 3.2, EC.jade, 6);
  }
  K.pop();
  const sign = plaque('VIRIDIAN GYM', 9.2, { bg: '#17141a' }); sign.position.copy(signAt); sign.rotation.y = HERO + Math.PI; S.add(sign);
  halos.push({ x: hub.x, y: hub.y, z: hub.z, r: 8, c: [0.05, 0.2, 0.1], push: 3 });
  lights.push({ x: hub.x, y: hub.y, z: hub.z, r: 12, i: 0.6 });

  // ---- the vault of living earth
  const OC = 15, VY = 52;
  const vprof = (t) => { const r = lerp(ARC + 7, OC, t ** 1.3), y = lerp(CROWN + 2, VY, Math.sin(t * Math.PI * 0.5) ** 0.8); return [r, y]; };
  {
    const nu = seg(72, 40), nv = seg(14, 8), G = [];
    for (let j = 0; j <= nv + 3; j++) {
      const row = [];
      for (let i = 0; i <= nu; i++) {
        const a = (i / nu) * TAU, t = Math.min(1, j / nv); let [r, y] = vprof(t);
        if (j > nv) { y += (j - nv) * 8; r += (j - nv) * 1.5; }
        const n = fbm(Math.cos(a) * 3 + t * 3 + 5, Math.sin(a) * 3 + j * 0.3, 3) - 0.5;
        const behind = 1 - smooth(0.45, 0.85, Math.abs(angDiff(HERO, a)));
        r += n * 8 * (1 - t * 0.6) + behind * 14 * (1 - t);
        row.push([...at3(a, r, y + n * 4), lerp(0.7, 1.1, t)]);
      }
      G.push(row);
    }
    surf(vault, 0x8a7a70, K8.earth, 1); facets(vault, G, (p) => [p[0] * 2, p[1] + 20, p[2] * 2], 0.7);
    // earth wall filling in behind the tribunal
    const G2 = [];
    for (let j = 0; j <= 8; j++) { const row = []; for (let i = 0; i <= 16; i++) { const a = HERO - 0.9 + (i / 16) * 1.8, y = -2 + j * 4.5, n = fbm(i * 0.4, j * 0.5, 2) - 0.5; row.push([...at3(a, 56 + n * 6 - Math.abs(i - 8) * 0.6, y), 0.7 + j * 0.04]); } G2.push(row); }
    facets(vault, G2, (p) => [p[0] * 2, p[1], p[2] * 2], 0.7);
  }
  // hanging spurs and gilded ribs
  for (let i = 0; i < count(36, 14); i++) {
    const a = R() * TAU, t = rnd(0.15, 0.8), [r, y] = vprof(t), [x, z] = at(a, r + 1), l = rnd(3, 8);
    surf(vault, vault.vary(0x7a5a48, 0.15), K8.earth, 0.8); vault.push(x, y + 2, z, 0, Math.PI); prism(vault, 0, 0, 0, l * 0.3, l + 2, { n: 6, top: 0.08, b: 0, cap: false, rot: i }); vault.pop();
  }
  for (let i = 0; i < 12; i++) {
    const a = HERO + (i + 0.5) * (TAU / 12), pts = [];
    for (let k = 0; k <= 8; k++) { const [r, y] = vprof(k / 8); pts.push(at3(a, r - 1.5, y - 1.5)); }
    surf(vault, EC.basalt); vault.tube(pts, (t) => lerp(1.1, 0.6, t), 6);
  }
  metal(vault, EC.gold); vault.lathe(0, VY - 2, 0, [[OC + 1, 0.8], [OC - 1.8, 0.8], [OC - 2.2, 0], [OC - 1.8, -0.8], [OC + 1, -0.8]], 48);
  // sand trickling from the vault lip
  for (const da of [0.85, 1.3, -0.9, -1.3, 2.3, -2.4]) {
    const a = HERO + da, [x, z] = at(a, ARC - 0.8);
    sands.push({ x, y: CROWN + 3, z, len: 16, w: rnd(1.6, 2.4), ry: a + Math.PI });
    dusts.push({ x, y: CROWN - 12, z, s: 1.6, rise: 3, n: 4, a: 0.5, drift: 1 });
  }
  for (const s of [-1, 1]) { const [x, y, z] = W(s * 15.5, 24, -12.5); sands.push({ x, y, z, len: 22, w: 2.6, ry: HERO + Math.PI }); }

  // rubble banked against the podium
  for (let i = 0; i < count(30, 12); i++) {
    const a = R() * TAU; if (gates.some((g) => Math.abs(angDiff(g.a, a)) < g.w + 0.05)) continue;
    const [x, z] = at(a, rnd(25.3, 25.8)), r = rnd(0.35, 0.8); boulder(near, x, 0, z, r, r * 1.1, i % 2 ? EC.clayDark : EC.clay);
  }

  // ---- light
  const shafts = [], beams = [];
  const beam = (x, z, w, i, lit = true) => { const L = 60, a = [x + sunDir.x * L, sunDir.y * L, z + sunDir.z * L], b = [x, -1, z]; shafts.push({ a, b, w0: w * 0.6, w1: w, i }); if (lit) beams.push({ a, b, w: w * 1.2 }); };
  for (const [da, r, w] of [[-0.8, 23, 3], [0.8, 23, 3], [-1.1, 22, 3], [1.15, 22, 3], [-2.1, 22, 3.5], [2.2, 22, 3.5]]) { const [x, z] = at(HERO + da, r); beam(x, z, w * 1.3, 0.7); }
  const F = makeField({ fires: lights, pools: [{ x: 0, z: 0, r: 19, core: 0.6 }, { x: hub.x * 0.8, z: hub.z * 0.8, r: 12, core: 0.5 }], beams, half: 64, shade: [0.35, 4, 26, 0.7], yRange: 30, fireH: 5, wobble: 8,
    haze: [40, 0.008, 50, 0.4], hazeCol: [0.13, 0.12, 0.16], beamCol: [0.5, 0.42, 0.32], fireCol: [0.8, 0.5, 0.25] });
  const strata = [[0.40, 0.22, 0.13], [0.22, 0.13, 0.11], [0.52, 0.38, 0.24]];
  const mat = sceneryMat(F, { brick: [2.4, 1.2], scale: 0.6, ring: 30, rockScale: 24, strata, band: 2.2 });
  const heroMat = sceneryMat(F, { brick: [2.6, 1.3], scale: 0.6, rockScale: 24, strata, band: 2.2, lift: 0.8 });
  S.add(earthFloor(F, 30, WALL));
  addMesh(S, near, mat, true); for (const k of sectors) addMesh(S, k, mat, false, false);
  addMesh(S, hero, heroMat, false, false); addMesh(S, vault, mat, false, false);
  S.add(cloth.build(F, { crest: [0.05, 0.3, 0.14], lift: 0.2 }));
  S.add(makeCrowd(seats, F, { teams: [[0x2a2830, 0x3a3640, 0x6a2030], [0x5a4a3a, 0x8a6a40, 0x2a2830], [0x2e4a3a, 0x3a3640, 0xa08a60], [0x6a2030, 0x2a2830, 0x4a4048]], sticks: [0xffc050, 0x60e090], caps: 0.6, stick: 0.12, gain: 1.3, calm: 0.4 }));
  const drift = drifters([
    { c: W(0, 27, -14.5), r: 10, n: 14, s: 0.9, tilt: Math.PI / 2 - 0.12, ry: HERO + Math.PI, speed: 0.1 },
    { c: [0, 30, 0], r: 22, n: 18, s: 1.1, tilt: Math.PI / 2, speed: 0.03 },
  ], heroMat);
  S.add(drift.object, sandFalls(sands), makeHalos(halos, F), makeShafts(shafts, [1, 0.86, 0.66], 0.22));
  S.add(makeEmbers(320, { r0: 4, r1: 30, y0: 0, rise: 12, size: 0.045, speed: 0.04, swirl: 0.03, hot: [1.5, 1.1, 0.6], cool: [0.8, 0.55, 0.3], excite: F.uExcite, stretch: 1 }));
  S.add(makeSmoke(dusts, { dark: [0.4, 0.28, 0.2], lit: [0.5, 0.36, 0.24], alpha: 0.4, speed: 0.15 }));
  S.add(makeMist(Array.from({ length: 12 }, (_, i) => { const [x, z] = at((i / 12) * TAU, 34); return { x, y: 26, z, w: 16, h: 6, a: 0.25 }; }), [0.5, 0.38, 0.3]));

  A.focus = new THREE.Vector3(hub.x, 9, hub.z);
  A.camLimit = 21;
  A.floorAt = () => 0;
  A.vfxLook = { dimK: 0.8 };
  A.intro = {
    pos: [at3(HERO - 0.5, 10, 11), at3(HERO - 1.3, 15, 10), at3(HERO - 2.2, 15, 6), [8.5, 2.8, 11]],
    look: [[hub.x, 13, hub.z], [hub.x * 0.85, 8, hub.z * 0.85], [-4, 2.5, -8], [-0.5, 1.3, -1.5]],
  };
  excitement(A, F.uExcite, (dt, t, cam, ex) => drift.update(dt, ex));
  return true;
}
