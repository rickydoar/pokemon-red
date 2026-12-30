import * as THREE from 'three';
import { createIndoorLight } from '../../light.js';
import { F, PI, TAU, Q, YAW, count, seg, gl, W, W3, Wd, at, Stage, makeField, spireMat, floorMesh, mover, excite, gothic, gothicPath, gothicWall, curve, circlePts, mul } from './spire/kit.js';
import { halos, flames, shafts, motes, mist, fogSheets } from './spire/fx.js';
import { T, stone, ashlar, iron, brass, crescent, wispPts, graveGeo, candles, candelabrum, lantern, brazier, offering, pier, drape, railing, mournerGeo } from './spire/graves.js';
import { nightDome, Glazing, wisps, coil } from './spire/towerfx.js';

// Pokémon Tower: a candlelit memorial hall high in the haunted tower, under moonlight.
export const meta = { dust: 0x9a90b8 };

const WALL = 33, TOP = 17, APSE = 0.42, APSE_R = 40;
const BAYS = 11, BAY = (TAU - APSE * 2) / BAYS;
const TIERS = [[25.5, 0.7], [29, 1.6]];

export function build(A) {
  const Sc = A.scene, B = new Stage(1996), { K, S, R } = B, rnd = (a, b) => B.rnd(a, b);
  A.light = createIndoorLight(Sc, {
    sunDir: Wd(0.55, 0.8, 0.45), sunColor: 0xd0dcff, sunPower: 2.0,
    ambSky: [0.2, 0.2, 0.4], ambGround: [0.14, 0.11, 0.22],
    zenith: 0x1c2268, horizon: 0x6a62c8, fog: 0x1e1c48, fogDensity: 0.004, background: 0x0c0a20,
    charFill: [0.55, 0.52, 0.62], far: 60, wind: 0.3, bloom: 1.2, vignette: 0.2, grade: 0.7,
  });
  const G = new Glazing();
  const graves = [0, 1, 2, 3, 4, 5].map(graveGeo);
  const grave = (x, y, z, ry, s = 1, v) => {
    v ??= [0, 0, 1, 2, 2, 3, 4, 5, 0, 1][Math.floor(R() * 10)];
    B.push(x, y, z, ry + rnd(-0.15, 0.15), rnd(-0.05, 0.05), rnd(-0.06, 0.06), s);
    const k = rnd(0.8, 1.1); B.place(graves[v], [k, k * rnd(0.95, 1.02), k * 1.05]);
    B.pop();
  };

  // ---------------------------------------------------------------- the ring of bays
  const arc = (a0, a1) => ({ a0: -PI / 2 + a0, arc: a1 - a0 });
  const span = arc(APSE, TAU - APSE);
  // terraces
  TIERS.forEach(([r, h], i) => {
    const y0 = i ? TIERS[i - 1][1] : 0, r1 = i < TIERS.length - 1 ? TIERS[i + 1][0] : WALL + 1;
    ashlar(S, T.mid); S.lathe(0, 0, 0, [[r, h, 1], [r, y0, 0.6]], 72, span);
    stone(S, T.stone); S.lathe(0, 0, 0, [[r + 0.5, h + 0.08], [r - 0.12, h + 0.08], [r - 0.15, h - 0.08], [r, h - 0.15, 0.7]], 72, span);
    stone(S, T.dark); S.lathe(0, 0, 0, [[r1, h, 0.7], [r + 0.5, h, 1]], 72, span);
  });

  const beamBays = new Set([0, 1, 2, 10, 9]);
  for (let i = 0; i < BAYS; i++) {
    const a = APSE + (i + 0.5) * BAY, bw = 2 * WALL * Math.tan(BAY / 2) + 0.6;
    const door = i === 5;
    B.ring(a, WALL, () => {
      const ww = 5.2, wh = 11.5, rise = 4.2, y0 = 3.2;
      if (door) stairDoor(bw);
      else {
        ashlar(S, T.wall); gothicWall(S, bw, TOP + 1, ww, wh, rise, y0, -2.2, 0, { back: false });
        stone(S, T.stone); S.tube(gothicPath(ww + 0.3, wh + 0.15, rise, 0.05, 8, y0), 0.32, 6);
        stone(S, T.mid); S.tube(gothicPath(ww + 1.3, wh + 0.8, rise + 0.4, 0.05, 8, y0), 0.22, 5);
        stone(S, T.pale); S.box(0, y0, 0, ww + 2, 0.4, 1.2, { b: 0.08 });
        // tracery
        stone(S, T.dark);
        S.push(0, y0, 0);
        S.box(0, 4.3, -1, 0.28, 8.6, 0.4, { b: 0 });
        for (const s of [-1, 1]) { S.push(s * ww / 4, 0, 0); S.tube(gothicPath(ww / 2 - 0.2, 8.8, 2.2, -1, 6, 5), 0.14, 5); S.pop(); }
        S.torus(0, 9.6, -1, 0.95, 0.14, 16, 5);
        for (const y of [2.6, 5.2]) S.box(0, y, -1, ww, 0.18, 0.3, { b: 0 });
        G.add(S, gothic(ww, wh, rise), -1.1, ww, wh, i % 2, 0, 1);
        if (beamBays.has(i)) {
          // on the left the light slants across the idle view
          const dir = i < 5 ? [-0.25, -0.62, 1] : [1.0, -0.8, 1];
          B.beam(0, 0, -1, ww, wh, dir, { bars: 2, rows: 4, k: 1, len: 45 });
          const L = -1 / dir[1];
          for (const [ox, oy, w] of [[-1.3, 6.5, 1.5], [1.3, 5, 1.5], [0, 8.5, 1.2], [-0.4, 3.5, 1.0]]) {
            const t = (y0 + oy + 1) * L;
            B.shaft([ox, oy, -1], [ox + dir[0] * t, oy + dir[1] * t, -1 + t], w * 0.7, w * 1.5, T.moon, i < 5 ? 0.3 : 0.4);
          }
          for (let k = 0; k < count(14); k++) { const t = rnd(3, 14); B.mote(rnd(-2, 2) + dir[0] * t, rnd(2, 8) + dir[1] * t, t, 0.05, 0xb8c8ff, 1.6, { rise: 2, sp: 0.08, drift: 0.8 }); }
        }
        S.pop();
        B.light(0, 2, 5, 9, 0x5070ff, 0.5);
        if (i % 2 === 0) candles(B, rnd(-1, 1), y0 + 0.2, 0.1, 0.8, 4, { glow: 0.6 });
      }
      // cornice
      stone(S, T.mid); S.box(0, TOP, 0.3, bw, 1.0, 1.6, { b: 0.1 });
      stone(S, T.dark); S.box(0, TOP - 0.8, 0.2, bw, 0.5, 0.8, { b: 0.05 });
    });
    // pier between bays
    const e = APSE + i * BAY;
    B.ring(e, WALL - 0.6, () => {
      pier(S, 0, 0, 1.25, TOP);
      if (i % 2 === 1) drape(S, 0, 12.5, 1.9, 2.6, 7.5, i % 4 === 1 ? T.cloth : 0x3e3a80, i);
      else {
        // wall sconce
        iron(S); S.tube(curve([[0, 5, 1.2], [0, 5, 2.2], [0, 5.6, 2.6]], 5), 0.08, 5);
        S.lathe(0, 5.6, 2.6, [[0.1, 0], [0.45, 0.3], [0.5, 0.4], [0, 0.35]], 8);
        B.flame(0, 5.9, 2.6, 1.3, T.spirit, { wild: 1 });
        B.halo(0, 6.4, 2.6, 3.2, T.spirit, 0.4, { mode: 1 });
        B.light(0, 3.5, 4, 8, T.spirit, 0.9);
      }
    });
  }
  B.ring(TAU - APSE, WALL - 0.6, () => pier(S, 0, 0, 1.25, TOP));

  function stairDoor(bw) {
    const dw = 6, dh = 8, rise = 3.5;
    ashlar(S, T.wall); gothicWall(S, bw, TOP + 1, dw, dh, rise, 1.6, -2, 0, { back: false });
    stone(S, T.pale); S.tube(gothicPath(dw + 0.4, dh + 0.2, rise, 0.1, 8, 1.6), 0.45, 6);
    stone(S, T.mid); S.tube(gothicPath(dw + 1.6, dh + 1, rise + 0.5, 0.1, 8, 1.6), 0.3, 6);
    // stair climbing into the dark
    for (let i = 0; i < 14; i++) { stone(S, mul(T.stone, 1 - i * 0.06)); S.box(0, 1.6 + i * 0.45 - 1, -1.5 - i * 0.8, dw, 2.4, 0.85, { b: 0.04, skip: 'yz' }); }
    ashlar(S, T.dark);
    for (const s of [-1, 1]) S.box(s * (dw / 2 + 0.3), 9, -8, 0.6, 16, 13, { b: 0 });
    S.m(0x0c0a18, F.soft); S.box(0, 10, -14, dw + 1, 18, 0.5, { b: 0 }); S.box(0, 16, -8, dw + 1, 0.5, 13, { b: 0 });
    S.e(0x5040c0, 0.5, F.pulse); S.push(0, 6, 0); S.extrude(gothic(4, 7, 3), -13.7, -13.6, { b: 0, back: false }); S.pop();
    B.halo(0, 9, -11, 6, T.spirit, 0.5, { mode: 3 });
    // rose above
    S.push(0, 13.2, 0);
    stone(S, T.pale); S.torus(0, 0, 0.2, 2.4, 0.3, 28, 6);
    S.m(0x15122a); S.disc(0, 0, 0, 2.4, 0.05, 24, { b: 0 });
    G.add(S, circlePts(2.3, 28), 0.12, 4.6, 4.6, 0, 1);
    S.pop();
    for (const s of [-1, 1]) brazier(B, s * 5, 1.6, 1.6, 0.9);
  }

  // ---------------------------------------------------------------- vault
  {
    const ribs = BAYS + 1, dome = (a, t, inset = 0) => { const th = t * 1.35; return at(a, (WALL + 0.5) * Math.cos(th) - inset, TOP + 0.3 + 13 * Math.sin(th)); };
    ashlar(S, T.dark);
    S.grid(48, 8, (u, v) => [...dome(u * TAU, v), 0.9 - v * 0.4], { n: (p) => [-p[0], 10 - p[1], -p[2]], su: 200, sv: 30 });
    for (let i = 0; i < ribs; i++) {
      const a = APSE + i * BAY, pts = []; for (let j = 0; j <= 10; j++) pts.push(dome(a, j / 10, 0.4));
      stone(S, T.mid); S.tube(pts, (t) => 0.6 - t * 0.25, 6);
    }
    const [, oy] = dome(0, 1), orr = (WALL + 0.5) * Math.cos(1.35);
    stone(S, T.stone); S.lathe(0, oy, 0, [[orr + 0.6, 0.5], [orr - 0.5, 0.3], [orr - 0.5, -0.6], [orr + 0.8, -0.6]], 32);
    S.push(0, oy + 0.2, 0, 0, PI / 2); G.add(S, circlePts(orr, 32), 0, orr * 2, orr * 2, 0, 1); S.pop();
    // chandelier, kept well above the cameras
    const cy = 15.5;
    iron(S);
    for (const [r, y] of [[6, cy], [3.2, cy + 2.2]]) {
      S.lathe(0, y, 0, [[r, 0.2], [r - 0.2, 0.2], [r - 0.2, -0.2], [r, -0.2], [r, 0.2]], 40);
      const n = r > 4 ? 16 : 8;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r;
        iron(S); S.lathe(x, y - 0.2, z, [[0, -0.9], [0.12, -0.3], [0.08, 0]], 5);
        S.m(T.wax, F.wax); S.cyl(x, y + 0.2, z, 0.14, 0.13, 0.7, 6);
        B.flame(x, y + 0.9, z, 0.6);
        if (i % 4 === 0) { iron(S); S.rod([x, y, z], [x * 0.15, oy, z * 0.15], 0.05, 0.05, 4, { top: false }); }
      }
      B.halo(0, y + 1, 0, r * 1.8, T.candle, 0.12, { mode: 1, push: 0 });
    }
  }

  // ---------------------------------------------------------------- the apse and the great window
  const chord = WALL * Math.sin(APSE), cz = WALL * Math.cos(APSE);
  const GW = 15, GH = 19, GR = 8.5, GY = 1.5;
  B.push(0, 0, -APSE_R);
  {
    const aw = 2 * chord + 1;
    ashlar(S, T.wall); gothicWall(S, aw, 26, GW, GH, GR, GY, -3, 0, { back: false, n: 12 });
    for (let k = 0; k < 3; k++) { stone(S, [T.pale, T.stone, T.mid][k]); S.tube(gothicPath(GW + 0.4 + k * 1.3, GH + 0.2 + k * 0.8, GR + k * 0.5, 0.1 + k * 0.35, 12, GY), 0.42 - k * 0.05, 6); }
    stone(S, T.mid); S.tube(gothicPath(GW - 0.2, GH - 0.1, GR, -1.6, 12, GY), 0.3, 6);
    S.push(0, GY, 0);
    // tracery leaves the middle open for the moon
    stone(S, T.deep);
    for (const s of [-1, 1]) {
      S.box(s * 4.6, 6.5, -1.8, 0.4, 13, 0.5, { b: 0.05 });
      S.push(s * 6.05, 0, 0); S.tube(gothicPath(2.7, 12.5, 2.6, -1.8, 6, 6), 0.18, 5); S.box(0, 5, -1.8, 2.9, 0.25, 0.4, { b: 0 }); S.box(0, 8.5, -1.8, 2.9, 0.2, 0.3, { b: 0 }); S.pop();
      S.torus(s * 5.6, 13.6, -1.8, 0.8, 0.15, 14, 5);
    }
    S.tube(gothicPath(9.2, 15.5, 5.5, -1.8, 10, 9), 0.22, 5);
    S.torus(0, 16.6, -1.8, 1.5, 0.18, 20, 5);
    G.add(S, gothic(GW, GH, GR, 12), -2, GW, GH, 0, 2, 1);
    S.pop();
    // side walls of the apse
    const depth = APSE_R - cz;
    for (const s of [-1, 1]) {
      ashlar(S, T.wall); S.box(s * (chord + 0.8), 13, depth / 2, 1.6, 26, depth + 1, { b: 0 });
      S.push(s * chord, 0, depth / 2, -s * PI / 2);
      drape(S, 0, 14, 0.3, 4, 9, T.cloth2, s * 3);
      S.pop();
    }
    ashlar(S, T.dark); S.box(0, 25, depth / 2 + 2, aw, 1, depth + 6, { b: 0 });
    // gable over the apse mouth
    S.push(0, 0, depth);
    stone(S, T.stone); S.tube(gothicPath(2 * chord - 1, 22, 9, 0, 12, 12), 0.8, 8);
    stone(S, T.mid); S.tube(gothicPath(2 * chord - 3, 21, 8.5, -0.6, 12, 12), 0.4, 6);
    S.pop();
    // moonlight pouring through
    const dir = [0.1, -0.42, 1];
    B.beam(0, GY + 3, -2, GW, GH - 3, dir, { bars: 3, rows: 3, k: 1.0, len: 60 });
    for (const [x, y, w, k] of [[-6, 9, 2.2, 0.3], [6, 8, 2.2, 0.3], [-2.5, 13, 2.4, 0.16], [3, 12, 2.0, 0.16], [0, 15, 3, 0.12]]) {
      const t = (y + 1) / 0.42;
      B.shaft([x, y, -1.5], [x + dir[0] * t, y + dir[1] * t, -1.5 + t], w * 0.8, w * 1.5, T.moon, k);
    }
    for (let i = 0; i < count(50); i++) { const t = rnd(4, 22); B.mote(rnd(-7, 7) + dir[0] * t, Math.max(0.5, rnd(4, 14) + dir[1] * t), t, 0.06, 0xb8c8ff, 1.6, { rise: 2.5, sp: 0.07, drift: 1 }); }
  }
  B.pop();

  // ---------------------------------------------------------------- the moon gate
  const MZ = -29, DY = 1.5, DC = MZ - 1.5;
  {
    for (let i = 0; i < 5; i++) {
      const r = 9.8 - i * 0.8, h = 0.3 * (i + 1);
      stone(K, i % 2 ? T.stone : T.mid); K.lathe(0, 0, DC, [[r, h - 0.3, 0.7], [r, h - 0.05], [r - 0.06, h], [0, h]], seg(56, 32), { crease: 0.5 });
      const z = DC + r;
      K.m(T.cloth, F.cloth, 'cloth'); K.box(0, h - 0.13, z - 0.42, 3.2, 0.32, 0.95, { b: 0 });
      brass(K); for (const s of [-1, 1]) K.box(s * 1.45, h - 0.125, z - 0.41, 0.12, 0.33, 0.97, { b: 0 });
    }
    K.m(T.cloth, F.cloth, 'cloth'); K.box(0, DY + 0.02, MZ + 2.2, 3.2, 0.04, 4.6, { b: 0 });
    stone(S, T.mid); S.box(0, DY / 2, -APSE_R + 5, 2 * chord + 2, DY, 10, { b: 0, skip: 'y' });

    B.push(0, DY, MZ);
    const OW = 9, OH = 11.5, OR = 5.5;
    for (const s of [-1, 1]) {
      const x = s * (OW / 2 + 1.1);
      stone(K, T.dark); K.box(x, 0.5, 0, 3.2, 1.0, 3.2, { b: 0.12, ao: 0.3, skip: 'y' });
      stone(K, T.stone); K.box(x, 1.3, 0, 2.7, 0.6, 2.7, { b: 0.1 });
      stone(K, T.mid); K.box(x, 6.5, 0, 2.0, 10, 2.0, { b: 0.1, ao: 0.3 });
      for (const [dx, dz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { stone(K, T.pale); K.cyl(x + dx * 0.95, 1.6, dz * 0.95, 0.3, 0.28, 9.8, 8, { top: false, k0: 0.75 }); }
      // niche with a glowing sigil
      stone(K, T.deep); K.push(x, 3, 0); K.extrude(gothic(1.1, 3.6, 1.1, 5), 0.95, 1.04, { b: 0, back: false }); K.pop();
      K.e(T.spirit, 2.2, F.pulse); K.push(x, 4.6, 1.05); K.extrude(wispPts(0.3), 0, 0.05, { b: 0, back: false }); K.pop();
      for (let i = 0; i < 3; i++) K.box(x, 3.9 - i * 0.28, 1.06, 0.6 - i * 0.12, 0.08, 0.04, { b: 0 });
      brass(K); for (const y of [2.4, 7.2]) K.box(x, y, 0, 2.6, 0.18, 2.6, { b: 0.04 });
      stone(K, T.pale); K.box(x, 11.6, 0, 3.0, 0.6, 3.0, { b: 0.1 });
      stone(K, T.stone); K.lathe(x, 11.9, 0, [[1.7, 0], [1.3, 0.8], [0.9, 1.0], [0, 7, 1.15]], 4, { a0: PI / 4, crease: 0.95 });
      brass(K); K.ball(x, 18.8, 0, 0.3, 0.3, 0.3, 8, 6);
      for (const dx of [-1, 1]) { stone(K, T.pale); K.lathe(x + dx * 1.2, 11.9, 1.2, [[0.3, 0], [0.25, 1], [0, 2.2]], 4, { a0: PI / 4, crease: 0.95 }); }
      // flying buttress out to a lesser spire
      const ox = s * 10.2;
      stone(K, T.dark); K.box(ox, -0.25, -1.5, 2.4, 2.5, 2.4, { b: 0.1, skip: 'y' });
      stone(K, T.mid); K.box(ox, 4, -1.5, 1.6, 6.5, 1.6, { b: 0.1, ao: 0.3 });
      stone(K, T.pale); K.box(ox, 7.4, -1.5, 2.1, 0.45, 2.1, { b: 0.08 });
      stone(K, T.stone); K.lathe(ox, 7.6, -1.5, [[1.2, 0], [0.8, 0.6], [0, 4.6, 1.1]], 4, { a0: PI / 4, crease: 0.95 });
      stone(K, T.stone); K.tube(curve([[ox, 6.2, -1.5], [s * 8.6, 8.4, -0.8], [x, 10.2, 0]], 8), 0.4, 6);
      stone(K, T.mid); K.tube(curve([[ox, 4.2, -1.5], [s * 8.4, 6.0, -0.8], [x, 6.6, 0]], 8), 0.25, 5);
      drape(K, ox, 6.6, -0.6, 1.3, 4.2, T.cloth2, s);
    }
    // archivolts
    stone(K, T.stone);
    {
      const inner = gothic(OW, OH, OR, 12).slice(2), outer = gothic(OW + 2.6, OH + 1.6, OR + 1.2, 12).slice(2);
      K.extrude([...outer, ...inner.slice().reverse()], -0.8, 0.8, { b: 0.12 });
    }
    stone(K, T.pale); K.tube(gothicPath(OW + 0.1, OH + 0.05, OR, 0.85, 12), 0.3, 6);
    brass(K); K.tube(gothicPath(OW + 1.3, OH + 0.8, OR + 0.6, 0.85, 12, 6), 0.1, 5);
    stone(K, T.pale); K.tube(gothicPath(OW + 2.6, OH + 1.6, OR + 1.2, 0.8, 12, 6), 0.25, 6);
    // cusps inside the arch
    {
      const p = gothic(OW, OH, OR, 12).slice(2);
      for (let i = 1; i < p.length - 1; i += 2) { const [x, y] = p[i]; stone(K, T.pale); K.ball(x * 0.97, y - 0.1, 0, 0.28, 0.28, 0.4, 6, 4); }
    }
    K.e(T.spirit, 2, F.run); K.tube(gothicPath(OW - 0.5, OH - 0.3, OR - 0.2, 0.3, 12, 0.2), 0.07, 4);
    // gable and finial
    stone(K, T.mid); K.extrude([[-5.4, 10.5], ...gothic(OW + 1, OH + 0.6, OR + 0.4, 12).slice(2).reverse().filter(([, y]) => y > 10.5), [5.4, 10.5], [0, OH + 6]], -0.5, 0.5, { b: 0.05 });
    stone(K, T.pale); for (const s of [-1, 1]) K.beam([s * 5.2, 10.5, 0.5], [0, OH + 6.3, 0.5], 0.5, 0.5, { up: [0, 0, 1] });
    K.e(0xc0a8ff, 1.8, F.pulse); K.push(0, OH + 3.2, 0.52, 0, 0, PI / 2); K.extrude(crescent(0.9, 14), 0, 0.1, { b: 0, back: false }); K.pop();
    brass(K); K.lathe(0, OH + 6, 0, [[0.5, 0], [0.2, 0.6], [0.4, 1], [0, 3]], 8);

    // altar bowl beneath the bell
    K.push(0, 0, 0, 0, 0, 0, [1, 0.6, 1]);
    stone(K, T.dark); K.lathe(0, 0, 0, [[2.6, 0, 0.7], [2.6, 0.35], [2.2, 0.5], [0, 0.5]], 8, { a0: PI / 8, crease: 0.9 });
    stone(K, T.stone); K.lathe(0, 0.5, 0, [[1.3, 0, 0.75], [0.8, 0.5], [0.7, 1.0], [1.5, 1.5], [1.7, 1.7], [1.5, 1.75], [0, 1.6, 0.6]], seg(16, 10));
    brass(K); K.lathe(0, 0.5, 0, [[1.6, 1.5], [1.8, 1.6], [1.8, 1.75], [1.65, 1.8]], seg(16, 10));
    K.e(T.spirit, 2, F.pulse); K.lathe(0, 2.15, 0, [[1.4, 0], [0, 0.1]], 16);
    K.pop();
    B.flame(0, 1.3, 0, 1.8, T.spirit, { wild: 1, k: 0.8 });
    B.light(0, 2.5, 2.5, 11, T.spirit, 0.8);
    B.halo(0, 2.2, 0.5, 4, T.spirit, 0.3, { mode: 3, push: 1.5 });
    for (const s of [-1, 1]) { candles(B, s * 3.4, 0, 1.6, 1.1, 5, { glow: 1 }); offering(K, s * 2.6, 0, 2.6, 1.8); }
    B.pop();

    for (let i = 0; i < 14; i++) {
      const s = i % 2 ? 1 : -1, k = i >> 1, step = (k * 2) % 5, a = 0.3 + k * 0.17 + rnd(0, 0.06), r = 9.8 - step * 0.8 - 0.4;
      candles(B, Math.sin(a) * r * s, 0.3 * (step + 1), DC + Math.cos(a) * r, rnd(0.8, 1.1), 4, { glow: k % 2 ? 0 : 1 });
    }
    for (const s of [-1, 1]) {
      brazier(B, s * 9.4, 0, MZ + 5.6, 1.2);
      candelabrum(B, s * 12.2, 0, MZ + 8.5, 1.25);
    }
  }

  // ---------------------------------------------------------------- rows of graves
  const taken = [];
  const free = (x, z, d) => !taken.some(([a, b, r]) => Math.hypot(a - x, b - z) < r + d);
  const clearA = (a, m = 0) => Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > APSE + m;
  const doorA = APSE + 5.5 * BAY;
  const nearDoor = (a, m) => Math.abs(a - doorA) < m;
  // lanterns and statues on the inner ring
  for (let i = 0; i < 14; i++) {
    const a = APSE + 0.12 + (i / 13) * (TAU - 2 * APSE - 0.24);
    if (nearDoor(a, 0.12)) continue;
    const [x, , z] = at(a, 22.3);
    taken.push([x, z, 1.6]);
    B.ring(a, 22.3, () => {
      if (i % 4 === 1) { B.push(0, 0, 0, 0, 0, 0, 1.15); B.place(mournerGeo()); B.flame(0, 3.42, 1.2, 0.7, T.wisp, { wild: 1 }); B.halo(0, 3.7, 1.3, 2, T.wisp, 0.3, { mode: 1 }); B.light(0, 2, 2, 7, T.wisp, 1); B.pop(); }
      else if (i % 2 === 0) lantern(B, 0, 0, 0, 1.15, i % 4 ? T.wisp : T.spirit);
      else candelabrum(B, 0, 0, 0, 1.15);
    });
  }
  const rows = [[21.6, 0, 1.05], [24.0, 0, 1.2], [27.2, 0.7, 1.35], [30.8, 1.6, 1.5]];
  rows.forEach(([r, y, s], ri) => {
    const gap = (ri < 2 ? 3.0 : 3.3) * (Q < 0.6 ? 1.3 : 1), n = Math.floor(((TAU - 2 * APSE) * r) / gap);
    for (let i = 0; i < n; i++) {
      const a = APSE + 0.05 + ((i + 0.5 + (ri % 2) * 0.5) / n) * (TAU - 2 * APSE - 0.1);
      if (!clearA(a, 0.06) || nearDoor(a, 3.6 / r)) continue;
      if (ri === 3 && Math.abs(((a - APSE) / BAY + 0.5) % 1 - 0.5) < 0.12) continue;
      const [x, , z] = at(a, r + rnd(-0.3, 0.3));
      if (!free(x, z, 1.1)) continue;
      const v = ri === 0 ? [0, 2, 5, 0, 4][Math.floor(R() * 5)] : undefined;
      grave(x, y, z, -a, s * rnd(0.9, 1.15), v);
      if (ri < 2) {
        B.ring(a, r, () => {
          const roll = R();
          if (roll < 0.3) candles(B, rnd(-0.5, 0.5), 0, 1.05, 0.75, 3, { glow: R() < 0.6 ? 0.8 : 0 });
          else if (roll < 0.5) offering(K, 0.3, 0, 0.85, 1.2);
        });
      } else if (R() < 0.18) { B.ring(a, r, () => candles(B, 0, 0, 1.1, 0.9, 3, { glow: 0.8 }), y); }
    }
  });
  // railings along the first terrace, broken into runs
  for (let i = 0; i < BAYS; i++) {
    if (i === 5 || i % 2) continue;
    const a0 = APSE + (i + 0.15) * BAY, a1 = APSE + (i + 0.85) * BAY;
    K.push(0, 0.78, 0);
    for (let k = 0; k < 3; k++) { const p = at(a0 + ((a1 - a0) * k) / 3, 25.75), q = at(a0 + ((a1 - a0) * (k + 1)) / 3, 25.75); railing(K, [p[0], p[2]], [q[0], q[2]], 1.3); }
    K.pop();
  }
  // closing cheeks of the terraces beside the apse
  for (const s of [-1, 1]) B.ring(s * APSE, 0, () => {
    stone(S, T.mid); S.box(0, 0.9, -(WALL + 25.5) / 2, 1.2, 2.2, WALL - 25.5 + 1, { b: 0.1 });
    stone(S, T.pale); S.box(0, 2.1, -(WALL + 25.5) / 2, 1.5, 0.3, WALL - 25.5 + 1.2, { b: 0.06 });
  });

  // ---------------------------------------------------------------- light and assembly
  const U0 = makeField({
    lights: B.lights, beams: B.beams.slice(0, 8), half: 46, reach: 5, flicker: 0.25,
    key: [0.8, 12, 24, 0.42], up: [8, 26, 0.35], fog: [24, 0.016, 0.45, 0.2], fogCol: 0x2a2a68,
    beamCol: [0.55, 0.7, 1.3], rimCol: [0.3, 0.38, 0.8], rimDir: Wd(0, 0.3, -1).toArray(), env: [0x8090ff, 0x201840],
  });
  const mat = spireMat(U0, { ashlar: [2.4, 1.2], moss: 0.45, mossCol: 0x4a5a78, shade: 0xd0c8ff });
  B.mount(Sc, U0, mat);

  const floor = floorMesh(new THREE.CircleGeometry(46, 64).rotateX(-Math.PI / 2), U0, {
    key: 'tower',
    head: /* glsl */`
      vec3 slab(vec3 c, float ed, float aa){
        float fade = 1.-smoothstep(.05,.25,aa);
        c *= 1.+.14*(1.-smoothstep(.03,.16,ed))*fade;
        return c*(1.-.55*(1.-spAA(.035,ed,aa))*fade);
      }`,
    body: /* glsl */`
      float turn = a/6.2832+.5;
      vec4 n1 = texture2D(uNoise, p*.05), n2 = texture2D(uNoise, p*.21);
      vec3 c1 = ${gl(0x8c8aa4)}, c2 = ${gl(0x6e6c88)}, dk = ${gl(0x45425e)}, pl = ${gl(0xa8a6c0)};
      float rw = r < 12. ? 2.4 : 2.;
      float ri = floor(r/rw), cnt = max(8., floor(6.2832*(ri+.5)*rw/2.8));
      float u = turn*cnt + ri*.5, cu = fract(u), cr = fract(r/rw);
      float ed = min(min(cu,1.-cu)*6.2832*r/cnt, min(cr,1.-cr)*rw);
      float h = hdHash(vec2(mod(floor(u),cnt), ri));
      vec3 c = mix(c2, c1, h);
      c *= .85+.3*n1.r; c *= .94+.12*n2.a;
      // cracks
      vec2 cq = vec2((cu-.5)*2.8, (cr-.5)*rw); cq = mat2(cos(h*40.),sin(h*40.),-sin(h*40.),cos(h*40.))*cq;
      float ck = spBand(cq.y + .12*sin(cq.x*5.+h*9.) + .05*sin(cq.x*13.), .012, aa)*step(abs(cq.x), 1.1);
      c *= 1.-ck*.4*step(.82,h)*(1.-smoothstep(.03,.12,aa));
      c = slab(c, ed, aa);
      float glow = 0.;
      // aisle toward the memorial
      float aisle = (1.-spAA(1.6, abs(q.x), aa))*step(q.y, -12.);
      vec3 run = ${gl(T.cloth)}*(.85+.2*n2.a);
      run = mix(run, ${gl(T.brass)}, spBand(abs(q.x)-1.4,.06,aa));
      vec2 dm = vec2(q.x, mod(q.y,2.4)-1.2);
      run = mix(run, ${gl(T.brass)}*.8, spBand(abs(dm.x)+abs(dm.y)-.5,.05,aa));
      c = mix(c, run, aisle);
      // ward ring
      float ring = spBand(r-12.,.7,aa);
      c = mix(c, dk*(.9+.2*n2.r), ring);
      c = mix(c, pl, spBand(abs(r-12.)-.72,.07,aa));
      float seg = turn*48., si = floor(seg); vec2 g = vec2((fract(seg)-.5)*1.5708, r-12.);
      float gh = hdHash(vec2(si,4.));
      float glyph = gh < .33 ? spBand(length(g)-.28,.05,aa) : gh < .66 ? spBand(abs(g.x)+abs(g.y)-.36,.05,aa) : max(spBand(g.x,.05,aa)*step(abs(g.y),.35), spBand(g.y-.1,.05,aa)*step(abs(g.x),.22));
      glyph *= ring;
      float wave = .5+.5*sin(a*3.-uTime*.8);
      c = mix(c, ${gl(0x9a88d8)}, glyph);
      glow += glyph*(.25+.5*wave);
      // inner ring of petals
      float pa = (fract(turn*16.)-.5)*2.;
      float pt = clamp((r-4.)/4.5,0.,1.);
      float pw = sin(pt*3.1416)*.7;
      float pet = (1.-spAA(pw, abs(pa), aa*2.))*step(.01,pw);
      c = mix(c, mix(c, pl, .35), pet);
      c = mix(c, dk, spBand(abs(pa)-pw,.04,aa*2.)*step(.02,pw)*.6);
      c = mix(c, dk, spBand(r-8.8,.12,aa)*.8);
      // medallion: a crescent cradling a flame
      float M = 3.4;
      float med = 1.-spAA(M, r, aa);
      vec3 mc = mix(${gl(0x5c5880)}, dk, r/M)*(.9+.2*n2.r);
      vec2 m = vec2(q.x, -q.y);
      float moon = (1.-spAA(2.3, length(m), aa))*spAA(2.0, length(m-vec2(.0,.75)), aa);
      mc = mix(mc, pl*.85, moon*.8);
      vec2 fq = (m-vec2(0.,.5)); fq.x *= 1.+max(fq.y,0.)*1.3; fq.y *= fq.y > 0. ? .6 : 1.;
      float fl = 1.-spAA(.62, length(fq), aa);
      mc = mix(mc, ${gl(0xa890f0)}, fl);
      c = mix(c, mc, med);
      c = mix(c, ${gl(T.brass)}, spBand(r-M,.1,aa));
      glow += fl*med*.6 + spBand(r-M-.3,.04,aa)*.5;
      // halfway marks
      float hl = spBand(p.y,.07,aa)*step(M+.6,r)*step(r,11.)*step(.4,fract(abs(p.x)*.8));
      c = mix(c, pl, hl*.5);
      c *= mix(1., .5, smoothstep(13., 25., r));
      float spot = 1.-smoothstep(6., 15., r);
      vec3 L = amb*1.15 + sun*sh*mix(.15,.8,spot);
      col = c*(L + loc*1.2 + beam*1.1);
      float sheen = (.4+.6*h)*(1.-aisle)*smoothstep(.3,.7,n1.g);
      col += (vec3(.10,.10,.25) + loc*.5)*fres*sheen*.8;
      col += ${gl(0x9a70ff)}*glow*(.7+uExcite*2.5);
    `,
  });
  Sc.add(floor.mesh);

  // the moon hangs in the gate as seen from the idle camera
  const eye = new THREE.Vector3(4, 2, 8.5), gate = W3(0, 7.0, MZ), moon0 = gate.clone().sub(eye).normalize();
  const sky = nightDome(moon0), moonDir = sky.material.uniforms.uMoon.value, aim = new THREE.Vector3();
  Sc.add(sky);
  Sc.add(G.build(U0));

  // the great bell of remembrance swings in the gate against the moon
  const crown = mover((k) => {
    iron(k); k.rod([0, 0.5, 0], [0, -2.3, 0], 0.14, 0.14, 6);
    k.torus(0, -2.6, 0, 0.45, 0.14, 12, 6);
    k.push(0, -7.3, 0, 0, 0, 0, 1.12);
    const n = seg(32, 18);
    k.m(0x4a5a78, F.metal);
    k.lathe(0, 0, 0, [[0, 2.6, 0.3], [1.2, 1.2, 0.4], [1.75, 0.05, 0.5], [1.95, 0, 0.6]], n);
    k.lathe(0, 0, 0, [[1.95, 0], [2.05, 0.15], [1.9, 0.45], [1.55, 1.0], [1.35, 2.0], [1.3, 2.9], [1.1, 3.5], [0.6, 3.85], [0, 3.95]], n, { crease: 0.4 });
    k.m(0xc8a060, F.metal);
    for (const [r, y] of [[2.0, 0.3], [1.5, 1.25], [1.33, 2.75]]) k.lathe(0, y, 0, [[r - 0.05, -0.1], [r + 0.08, -0.04], [r + 0.06, 0.1], [r - 0.08, 0.14]], n);
    k.e(0xa080ff, 2.4, F.pulse);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; k.push(Math.cos(a) * 1.36, 2.0, Math.sin(a) * 1.36, -a + PI / 2); k.extrude([[0, -0.45], [0.2, 0], [0, 0.45], [-0.2, 0]], -0.05, 0.06, { b: 0, back: false }); k.pop(); }
    k.m(0xc8a060, F.metal); k.rod([0, 2.5, 0], [0, -0.3, 0], 0.1, 0.1, 6);
    k.e(0xb090ff, 2.6, F.pulse); k.ball(0, -0.25, 0, 0.4, 0.4, 0.4, 12, 8);
    k.pop();
  }, mat);
  const crownAt = W3(0, DY + 11.4, MZ);
  crown.position.copy(crownAt); crown.rotation.order = 'YXZ'; crown.rotation.y = YAW; Sc.add(crown);
  const swirl = coil(...W(0, DY + 1.2, MZ), 3.6, 9.5, 1.2, U0, T.spirit, 3); Sc.add(swirl);

  // wisps
  const wl = [];
  for (let i = 0; i < count(16, 8); i++) {
    const a = rnd(0, TAU), [x, y, z] = W(...at(a, rnd(17, 28), rnd(2.5, 6.5)));
    wl.push({ x, y, z, r: rnd(1.5, 3.5), s: rnd(0.22, 0.34), c: mul(i % 3 ? T.spirit : T.wisp, 1.3) });
  }
  for (let i = 0; i < 4; i++) { const [x, y, z] = W((i % 2 ? 1 : -1) * rnd(7, 11), rnd(4, 9), MZ + rnd(1, 5)); wl.push({ x, y, z, r: 2.5, s: 0.3, c: mul(T.spirit, 1.4) }); }
  Sc.add(wisps(wl, U0));

  for (let i = 0; i < count(160); i++) { const [x, , z] = at(rnd(0, TAU), rnd(8, 30)); B.mote(x, rnd(0, 5), z, rnd(0.04, 0.08), i % 2 ? 0xb090ff : 0x90b0ff, 1.5, { rise: 6, sp: 0.06, drift: 1.2 }); }
  B.halo(0, 9, -APSE_R + 3, 13, 0x6080ff, 0.18, { push: 2 });

  const ml = [];
  for (let i = 0; i < count(46, 20); i++) ml.push({ a: rnd(0, TAU), r: rnd(15, 29), y: rnd(0.8, 1.8), w: rnd(5, 9), h: rnd(1.3, 2.4), k: rnd(0.22, 0.4), sp: rnd(0.012, 0.03) });
  for (let i = 0; i < count(10, 5); i++) ml.push({ a: rnd(0, TAU), r: rnd(9, 14), y: 0.5, w: rnd(4, 6), h: 0.9, k: 0.12, sp: rnd(0.02, 0.04) });
  const mistC = [0.26, 0.28, 0.6];
  Sc.add(mist(ml, U0, mistC), fogSheets(34, Q < 0.6 ? [0.35] : [0.25, 0.7, 1.3], U0, mistC, 0.32, 'mix(.15,1.,smoothstep(8.,22.,r))'));
  Sc.add(flames(B.flames, U0), halos(B.halos, U0), shafts(B.shafts, U0), motes(B.motes, U0));

  A.enclosed = true;
  A.vfxLook = { calm: 0.2, dimK: 0.65 };
  A.dust = meta.dust;
  A.camLimit = 18.5;
  A.floorAt = () => 0;
  A.focus = W3(0, 6, MZ);
  A.intro = { pos: [W(-2, 3.5, -8), W(4, 5.5, -4), W(11, 4.5, 4), [8.5, 2.8, 11]], look: [W(0, 7.5, MZ), W(0, 6, MZ + 4), [-3, 2, -8], [-0.5, 1.3, -1.5]] };
  let swing = 0;
  excite(A, U0, (dt, t, cam, ex) => {
    // let the moon drift partway with the camera so it stays near the gate
    if (cam) { aim.subVectors(gate, cam.position).normalize(); moonDir.copy(moon0).lerp(aim, 0.6).normalize(); }
    swing += dt * 1.3;
    crown.rotation.z = Math.sin(swing) * (0.05 + ex * 0.12);
    swirl.rotation.y -= dt * (0.35 + ex * 1.5);
  });
  return true;
}
