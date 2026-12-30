import * as THREE from 'three';
import { rng, lerp } from '../../../core.js';
import { createIndoorLight } from '../../light.js';
import { createNature } from '../../nature.js';
import { WaterFX } from '../water/fx.js';
import { godRays } from '../wild/fx.js';
import { Kit, M, set, metal, gloss, glow, archMat, kitMesh, Spinners, Decals, fitText, excitement, seg, PI, TAU, HERO, P, face, L, mount, W, view, ringWall, archPts, mix, mul, Q } from './volt/kit.js';
import { Sprites, Banners, butterflies, crowd } from './volt/fx.js';
import { Garden, T, GREEN } from './volt/flora.js';
import { C, RAINBOW, BEDS, ball, cone, spiral, pompoms, hedgeRun, hedgeArch, swan, flowerBall, urn, planterBox, ironColumn, bracket, petal, basket, garland, palm, lamp } from './volt/topiary.js';
import { gardenFloor, Glazing } from './volt/gardenfloor.js';

// Celadon Gym: a sunlit glass conservatory full of flowers and topiary. See ../index.js for the contract.
export const meta = { gym: 1, dust: 0xc8c0a0 };

const R_EDGE = 21.6, R_BAY = 25, R_WALL = 38, Y_EAVE = 13, DOME = 17;
const PLAN = [['hero', 72], ['gallery', 32], ['arbor', 30], ['fountain', 30], ['gallery', 32], ['door', 40], ['gallery', 32], ['fountain', 30], ['arbor', 30], ['gallery', 32]];
const arcPts = (a0, arc, r, y, n = 8) => Array.from({ length: n + 1 }, (_, i) => P(a0 + (arc * i) / n, r, y));
const hex = (c) => '#' + c.toString(16).padStart(6, '0');

export function build(A) {
  const S = A.scene, R = rng(2468), rnd = (a, b) => a + (b - a) * R(), pick = (a) => a[Math.floor(R() * a.length)];
  const cnt = (n) => Math.max(1, Math.round(n * Q));
  const sunDir = new THREE.Vector3(...view(0.3, 0.9, 0.8)).normalize();
  A.light = createIndoorLight(S, {
    sunDir, sunColor: 0xffe8c4, sunPower: 2.9, ambSky: [0.36, 0.42, 0.6], ambGround: [0.32, 0.32, 0.26],
    zenith: 0x3a80d8, horizon: 0xd8ecf0, fog: 0xcfe0d8, fogDensity: 0.003, background: 0xcfe0d8,
    far: 70, wind: 0.5, grade: 1, bloom: 1.15, charFill: [0.1, 0.1, 0.1],
  });
  const ex = excitement(A);
  const K = new Kit(21), KH = new Kit(22), KR = new Kit(23), KN = new Kit(24);
  const F = new Garden(5), FN = new Garden(6), G = new Glazing(), fx = new Sprites(8), wfx = new WaterFX(4), ban = new Banners(), spin = new Spinners();
  const D = new Decals(1024, 256);
  const sign = D.add('sign', 1000, 180, (g, w, h) => {
    g.fillStyle = '#2f6a56'; g.fillRect(0, 0, w, h); g.strokeStyle = '#eab44e'; g.lineWidth = 8; g.beginPath(); g.roundRect(10, 10, w - 20, h - 20, 30); g.stroke();
    for (const x of [82, w - 82]) {
      RAINBOW.forEach((c, i) => { g.fillStyle = hex(c); g.beginPath(); g.ellipse(x + Math.cos(i * 0.785) * 26, h / 2 + Math.sin(i * 0.785) * 26, 22, 12, i * 0.785, 0, 7); g.fill(); });
      g.fillStyle = '#fff4d8'; g.beginPath(); g.arc(x, h / 2, 14, 0, 7); g.fill();
    }
    g.fillStyle = '#1c4034'; fitText(g, 'CELADON GYM', w / 2 + 3, h / 2 + 10, 700, 104); g.fillStyle = '#fff6e0'; fitText(g, 'CELADON GYM', w / 2, h / 2 + 6, 700, 104);
  });
  const seats = [], trees = [], flies = [];
  const dens = Math.sqrt(Math.max(0.5, Math.min(1.3, Q)));

  const total = PLAN.reduce((s, p) => s + p[1], 0);
  let acc = HERO - (PLAN[0][1] / total) * PI;
  const bays = PLAN.map(([kind, deg], i) => { const w = (deg / total) * TAU, b = { kind, i, a0: acc, w, a: acc + w / 2 }; acc += w; return b; });

  /**
   * Mass planting over an annular patch around (cx,cz). `out` = 1 when the bed faces away from that center.
   */
  const bed = (Fl, a0, arc, r0, r1, y, cols, { tile = T.mixed, size = 1.0, gap = 0.8, stand = null, h = 1.1, rise = 0, cx = 0, cz = 0, out = -1 } = {}) => {
    Fl.K = null;
    const g = gap / dens, rows = Math.max(1, Math.round(Math.abs(r1 - r0) / g)), k = 1 / Math.sqrt(dens);
    for (let j = 0; j < rows; j++) {
      const t = (j + 0.5) / rows, r = lerp(r0, r1, t), n = Math.max(1, Math.round((arc * r) / g));
      for (let i = 0; i < n; i++) {
        const a = a0 + ((i + 0.2 + R() * 0.6) / n) * arc, rr = r + rnd(-0.15, 0.15), ca = Math.cos(a), sa = Math.sin(a);
        const p = Fl.w(cx + ca * rr, y + rise * t, cz + sa * rr), N = Fl.wn(ca * 0.8 * out, 1, sa * 0.8 * out), c = pick(cols);
        if (stand) { Fl.use(c, true); Fl.stand(p, N, h * rnd(0.8, 1.25) * k, stand, { aspect: 0.9 }); }
        else {
          if ((i + j) % 2 === 0) { Fl.use(GREEN.leaf); Fl.card(p.clone().setY(p.y + 0.2), N, size * 1.35 * k, T.dense, { sw: 0.03 }); }
          p.y += 0.4 + R() * 0.2; Fl.bloom(p, N, size * rnd(0.8, 1.2) * k, c, tile);
        }
      }
    }
  };
  const tree = (kind, p, s, variant = 0) => trees.push({ kind, x: p[0], y: p[1], z: p[2], s, r: R() * TAU, variant });
  const curb = (Kt, a0, arc, r, h, d, n = 8) => {
    set(Kt, C.stone, M.matte, 'masonry'); ringWall(Kt, [[r, 0, 0.75], [r, h - 0.12]], a0, arc, n);
    set(Kt, 0xf0e6d0); ringWall(Kt, [[r, h - 0.16, 0.8], [r - 0.1, h - 0.1], [r - 0.1, h + 0.04], [r + 0.35, h + 0.04], [r + 0.4, h - 0.1, 0.7]], a0, arc, n);
    set(Kt, 0x3f6a34, M.hedge); ringWall(Kt, [[r + 0.38, h - 0.06], [r + d, h - 0.06]], a0, arc, n);
  };
  const petalsFrom = (p, n, spread = 4, fall = 7) => { for (let i = 0; i < cnt(n); i++) fx.petal([p[0] + rnd(-spread, spread), p[1] + rnd(-1, 1.5), p[2] + rnd(-spread, spread)], rnd(0.07, 0.12), pick([0xffa8c8, 0xffd0e0, 0xfff0f4, 0xff90b0]), [rnd(1, 4), -fall, rnd(-1, 3)]); };

  // ---------- the Great Bloom ----------
  const RH = 30;
  {
    const at = (x, y, z) => L(HERO, RH, x, y, z), H = KH;
    // convex terraces climbing to the bloom
    const CZ = -7, [cx, , cz] = at(0, 0, CZ), front = HERO + PI;
    const tiers = [[15.5, 0.5], [13.2, 1.1], [10.9, 1.7], [8.6, 2.3]];
    const top = tiers[3][1];
    tiers.forEach(([r, y], i) => {
      const y0 = i ? tiers[i - 1][1] : 0, o = { a0: front - 1.7, arc: 3.4 }, n = seg(36, 24);
      set(H, C.stone, M.matte, 'masonry'); H.lathe(cx, 0, cz, [[r, y0 - 0.1, 0.7], [r, y - 0.15]], n, o);
      set(H, 0xf0e6d0); H.lathe(cx, 0, cz, [[r, y - 0.2, 0.8], [r + 0.15, y - 0.12], [r + 0.15, y + 0.05], [r - 0.4, y + 0.05], [r - 0.45, y - 0.1, 0.7]], n, o);
      set(H, 0x35602e, M.hedge); H.lathe(cx, y - 0.05, cz, [[r - 0.4, 0], [0, 0]], n, o);
      if (i === 3) return;
      const inner = tiers[i + 1][0], ns = 4, span = 1.45;
      for (const sd of [-1, 1]) for (let k = 0; k < ns; k++) {
        const st = 3.4 / r, w = (span - st) / ns, a0 = sd > 0 ? front + st + k * w : front - st - (k + 1) * w;
        const c = [0xff4a6a, 0xff8ac0, 0xffa030, 0xffd040, 0xc070f0, 0xff5a50, 0xff70b0, 0xffc040, 0xff6080, 0xa080ff, 0xff9040, 0xff4a6a][k + i * 4];
        const cols = [c, mix(c, 0xffffff, 0.3), c];
        if (i === 0 && k % 2 === 1) bed(F, a0, w, r - 0.6, inner + 0.2, y - 0.05, cols, { stand: T.tulip, h: 1.5, gap: 0.6, rise: 0.3, cx, cz, out: 1 });
        else bed(F, a0, w, r - 0.6, inner + 0.2, y, cols, { tile: [T.rose, T.mixed, T.daisy, T.hydra][(i + k) % 4], size: 1.2, gap: 0.62, rise: 0.7, cx, cz, out: 1 });
      }
    });
    mount(H, HERO, RH);
    // grand stair
    const NS = 10, z0 = 9.0, z1 = 1.4;
    for (let i = 0; i < NS; i++) {
      const y = ((i + 1) / NS) * top, z = lerp(z0, z1, i / NS), d = z + 3;
      set(H, i % 2 ? C.stone : 0xeadcc0, M.matte, 'plaster'); H.box(0, y / 2, z - d / 2, 5, y, d, { b: 0.03, skip: 'y' });
      set(H, 0xb83a5a, M.matte, 'cloth'); H.box(0, y / 2 + 0.02, z - d / 2 + 0.02, 2.6, y, d, { b: 0 });
    }
    for (const sd of [-1, 1]) {
      H.push(sd * 2.9, 0, 0, -PI / 2); set(H, C.stone, M.matte, 'plaster');
      H.extrude([[z0 + 0.3, 0], [z0 + 0.3, 0.9], [z1, top + 0.5], [-2, top + 0.5], [-2, 0]], -0.4, 0.4, { b: 0.06 }); H.pop();
      const uy = urn(H, sd * 2.9, 0.9, z0 - 0.2, 0.6); ball(H, F, sd * 2.9, uy + 0.5, z0 - 0.2, 0.65, { flowers: BEDS[0], nf: 8 });
    }

    // the bloom on braided stems
    const BY = 8.9, BZ = -2.4, BR = 5.0, TILT = -0.06;
    set(H, C.stone, M.matte, 'plaster'); H.lathe(0, top, BZ - 1.2, [[3.0, 0, 0.8], [3.0, 0.5], [2.6, 0.7], [2.4, 1.3], [2.7, 1.5], [2.7, 1.7], [2.3, 1.7], [2.2, 1.5, 0.6], [0, 1.5]], 28);
    metal(H, C.gold); H.lathe(0, top + 0.9, BZ - 1.2, [[2.55, 0], [2.62, 0.1], [2.52, 0.2]], 28);
    for (let s = 0; s < 3; s++) {
      const pts = []; for (let i = 0; i <= 16; i++) { const t = i / 16, a = t * 5 + s * 2.09, q = lerp(1.3, 0.35, t); pts.push([Math.cos(a) * q, lerp(top + 1.4, BY, t), lerp(BZ - 1.2, BZ - 0.9, t) + Math.sin(a) * q - Math.sin(t * PI) * 0.8]); }
      set(H, s ? 0x4a9044 : 0x3a7c4a, M.gloss); H.tube(pts, (t) => lerp(0.55, 0.35, t), 8, { k: (t) => 0.7 + t * 0.35 });
    }
    for (const sd of [-1, 1]) for (const [y, len, ang, yaw] of [[top + 1.8, 7, 1.2, 0.25], [top + 3.0, 6, 0.95, -0.1], [top + 1.6, 5, 1.35, 0.8]]) {
      H.push(sd * 0.5, y, BZ - 1.2, -sd * yaw, 0, -sd * ang);
      petal(H, len, len * 0.42, 0x2a6a44, 0x7ab848, { cup: 0.12, curl: 0.3, fx: M.leaf, round: 0.4 }); H.pop();
    }
    H.push(0, BY, BZ - 0.7, 0, TILT);
    for (let i = 0; i < 8; i++) { H.push(0, 0, -0.4, 0, 0, (i / 8) * TAU + 0.2); H.push(0, 0.5, 0, 0, -0.2); petal(H, BR * 1.15, 2.0, 0x2a6a44, 0x6aa848, { cup: 0.1, curl: 0.15, fx: M.leaf, round: 0.3 }); H.pop(); H.pop(); }
    set(H, 0x3a7c4a); H.ball(0, 0, -0.5, 1.8, 1.8, 1.0, 14, 10);
    H.pop();
    spin.add(at(0, BY, BZ), face(HERO), TILT, 0.05, (k) => {
      for (let i = 0; i < 8; i++) {
        const c = RAINBOW[i];
        k.push(0, 0, -0.45, 0, 0, -((i + 0.5) / 8) * TAU); k.push(0, 0.9, 0, 0, -0.1);
        petal(k, BR - 0.3, 2.8, mul(c, 0.5), mul(c, 0.85), { cup: 0.14, curl: 0.12, nu: 4, nv: 8, round: 0.55 });
        k.pop(); k.pop();
        k.push(0, 0, 0, 0, 0, -(i / 8) * TAU); k.push(0, 0.9, 0, 0, 0.14);
        petal(k, BR - 1.0, 3.0, mul(c, 0.75), mix(c, 0xffffff, 0.12), { cup: 0.2, curl: 0.14, nu: 6, nv: 10, round: 0.6 });
        k.pop(); k.pop();
      }
      for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU, r = i % 2 ? 2.0 : 2.3; set(k, 0xe8a030); k.rod([Math.cos(a) * 1.4, Math.sin(a) * 1.4, 0.4], [Math.cos(a) * r, Math.sin(a) * r, 0.9], 0.05, 0.05, 3); glow(k, 0xffb020, 0.9); k.ball(Math.cos(a) * r, Math.sin(a) * r, 0.9, 0.17, 0.17, 0.17, 6, 4); }
    });
    H.push(0, BY, BZ, 0, TILT);
    metal(H, C.gold); H.torus(0, 0, 0.45, 1.6, 0.22, 32, 8);
    glow(H, 0xffd890, 0.62); H.ball(0, 0, 0.4, 1.5, 1.5, 0.75, 20, 12);
    glow(H, 0xfff4dc, 0.7); H.ball(0, 0, 0.75, 0.95, 0.95, 0.5, 16, 10);
    H.pop();
    fx.halo(at(0, BY, BZ + 1.5), 8, 0xffd8a0, 0.22, 0.1, 0.2);
    for (let i = 0; i < cnt(36); i++) { const a = R() * TAU, r = rnd(3, 6.5); fx.star(at(Math.cos(a) * r, BY + Math.sin(a) * r, BZ + 1.5), rnd(0.4, 0.8), 0xfff0c0, 1.6); }
    for (let i = 0; i < cnt(70); i++) fx.petal(at(rnd(-8, 8), rnd(8, 14), BZ + rnd(1, 5)), rnd(0.09, 0.15), pick(RAINBOW), [rnd(-3, 3), -rnd(6, 8), rnd(-3, 3)], 0.07);

    // name board crowning the stair
    set(H, C.ironD, M.gloss); H.box(0, top + 0.95, 0.6, 7.6, 1.55, 0.3, { b: 0.08 });
    metal(H, C.gold); H.box(0, top + 0.95, 0.5, 7.9, 1.8, 0.2, { b: 0.06 });
    D.put(H, sign, 0, top + 0.95, 0.77, 7.3, 1.31, 1.1);

    // backdrop: a great arched trellis of climbing roses
    const GZ = -5.2, AW = 18, AH = 17.4, RISE = 9, RING = 6.5;
    const outer = archPts(AW, AH, RISE, 24), inner = archPts(AW - 3, AH - 1.5, RISE - 1.5, 24);
    const path = (pts, z) => [pts[1], ...pts.slice(2), pts[0]].map(([x, y]) => [x, y, z]);
    // deep green living wall so the bloom stands out
    set(H, 0x24503e, M.hedge); H.extrude(inner, GZ - 0.6, GZ - 0.3, { b: 0, back: false });
    F.K = H;
    for (let i = 0; i < cnt(110); i++) {
      const x = rnd(-7.2, 7.2), y = rnd(3, AH - 2); if (y > AH - RISE && Math.hypot(x, y - (AH - RISE)) > 7.2) continue;
      F.use(i % 3 ? GREEN.deep : GREEN.teal); F.card(F.w(x, y, GZ - 0.1), F.wn(x * 0.05, 0.3, 1), rnd(2.4, 3.4), T.dense, { sw: 0.03, ao: 0.6, bias: -0.15 });
    }
    F.K = null;
    metal(H, C.gold); H.torus(0, BY, GZ + 0.5, RING, 0.16, 64, 6);
    for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; H.push(Math.cos(a) * RING, BY + Math.sin(a) * RING, GZ + 0.5, 0, 0, a - PI / 2); H.extrude([[-0.18, 0], [0.18, 0], [0, i % 2 ? 0.6 : 1.1]], -0.05, 0.05, { b: 0 }); H.pop(); }
    gloss(H, C.iron); H.tube(path(outer, GZ), 0.55, 8); H.tube(path(inner, GZ), 0.4, 8);
    gloss(H, C.ironG);
    const po = path(outer, GZ), pi = path(inner, GZ);
    for (let i = 1; i < po.length - 2; i++) { H.rod(po[i], pi[i + 1], 0.1, 0.1, 4); H.rod(pi[i], po[i + 1], 0.1, 0.1, 4); }
    for (const sd of [-1, 1]) for (let y = 1; y < AH - RISE; y += 1.5) { H.rod([sd * AW / 2, y, GZ], [sd * (AW / 2 - 1.5), y + 1.5, GZ], 0.1, 0.1, 4); H.rod([sd * (AW / 2 - 1.5), y, GZ], [sd * AW / 2, y + 1.5, GZ], 0.1, 0.1, 4); }
    metal(H, C.gold); H.lathe(0, AH + 0.3, GZ, [[0.6, 0], [0.9, 0.6], [0.3, 1.2], [0, 2.6]], 10);
    // roses and wisteria over the trellis
    F.K = H;
    const nr = cnt(90);
    for (let i = 0; i < nr; i++) {
      const t = R(), a = t * PI, side = R() < 0.3;
      let x, y;
      if (side) { x = (R() < 0.5 ? -1 : 1) * (AW / 2 - 0.75); y = rnd(3, AH - RISE); } else { x = Math.cos(a) * (AW / 2 - 0.75); y = AH - RISE + Math.sin(a) * (RISE - 0.75); }
      const p = F.w(x + rnd(-0.6, 0.6), y + rnd(-0.6, 0.6), GZ + 0.6), N = F.wn(0, 0.5, 1);
      F.use(GREEN.deep); F.card(p, N, rnd(1.8, 2.6), T.dense, { sw: 0.04 });
      if (i % 2 === 0) F.bloom(F.w(x, y, GZ + 1.1), N, rnd(1.1, 1.5), pick([0xff7aa0, 0xfff0f0, 0xff5a7a]), T.rose);
      if (!side && i % 4 === 1 && Math.abs(x) > 5) { F.use(pick([0xb48cf0, 0xd0a8ff]), true); F.hang(p, N, rnd(2.5, 4), T.wisteria, { sw: 0.12, aspect: 0.8 }); }
    }
    F.K = null;

    // flanking topiary and blossom trees
    for (const sd of [-1, 1]) {
      let y = urn(H, sd * 6.4, top, -1.6, 0.95); spiral(H, F, sd * 6.4, y, -1.6, 1.3, 5.5, 4);
      y = planterBox(H, sd * 16.5, 0, 1.0, 2.4, 1.5); pompoms(H, F, sd * 16.5, y, 1.0, 1.7, 3);
      y = urn(H, sd * 11.8, 0, 4.6, 0.8); pompoms(H, F, sd * 11.8, y, 4.6, 1.0, 3, { flowers: BEDS[sd > 0 ? 0 : 2], nf: 7 });
      tree('blossom', at(sd * 13.2, 0.9, -3.5), 1.55, sd > 0 ? 0 : 1);
      petalsFrom(at(sd * 12.5, 9, -2), 40, 5, 8);
      flies.push([...at(sd * 9, 4, 6), 4], [...at(sd * 5, 5.5, 3), 3], [...at(sd * 13, 3, 5), 3]);
    }
    F.K = H;
    for (const sd of [-1, 1]) {
      F.fern(sd * 4.6, top, -0.6, 2.0); F.broadleaf(sd * 4.2, top, BZ - 2.2, 2.8);
      F.shrub(sd * 8, top, -4.2, 1.5, { flowers: BEDS[sd > 0 ? 5 : 2], nf: 9, tile: T.hydra, fs: 1.0 });
      F.shrub(sd * 17.5, 0, -1, 2.0, { flowers: BEDS[1], nf: 10, tile: T.daisy, fs: 1.1 });
      F.shrub(sd * 14, 0, 4.5, 1.3, { flowers: BEDS[3], nf: 8, tile: T.mixed, fs: 0.9 });
    }
    F.K = null;
    H.pop();
  }

  // ---------- bays ----------
  for (const b of bays) {
    const { a, a0, w } = b, n = seg(10, 6), cols = BEDS[b.i % BEDS.length], cols2 = BEDS[(b.i + 2) % BEDS.length];
    if (b.kind === 'hero') continue;
    const m0 = a0 + 0.03, mw = w - 0.06;
    if (b.kind === 'gallery') {
      // tiered garden seating behind a flower border
      const Y = 1.6, rows = 4, rd = 1.6, rh = 0.85, r0 = R_BAY + 1.5;
      curb(K, m0, mw, R_BAY - 0.5, 0.5, 2.2, n);
      bed(F, m0, mw, R_BAY, r0 - 0.2, 0.45, cols, { stand: b.i % 2 ? T.tulip : T.spike, h: 1.5, gap: 0.6 });
      set(K, C.brick, M.matte, 'masonry'); ringWall(K, [[r0, 0, 0.7], [r0, Y]], m0, mw, n);
      set(K, 0xf0e6d0); ringWall(K, [[r0, Y - 0.2], [r0 - 0.15, Y - 0.1], [r0 - 0.15, Y + 0.1], [r0 + 0.4, Y + 0.1]], m0, mw, n);
      const prof = [[r0 + 0.4, Y, 0.75]];
      for (let i = 0; i < rows; i++) { const r = r0 + 0.4 + (i + 1) * rd, y = Y + i * rh; prof.push([r, y, 0.7], [r, y + rh, 1]); }
      const top = Y + rows * rh, back = r0 + 0.4 + rows * rd;
      prof.push([R_WALL, top, 0.7]);
      set(K, 0xb08a68, M.matte, 'planks'); ringWall(K, prof, m0, mw, n);
      for (let i = 0; i < rows; i++) {
        const r = r0 + 0.4 + (i + 0.5) * rd, y = Y + i * rh, len = mw * r - 2, c = Math.floor(len / (1.2 / Math.min(1, 0.45 + Q * 0.55)));
        for (let k = 0; k < c; k++) { if (R() < 0.08) continue; const t = a + (((k + 0.5) / c - 0.5) * len) / r; seats.push([...P(t, r, y), face(t), b.i]); }
      }
      for (const e of [m0, m0 + mw]) { K.push(0, 0, 0, -e); set(K, C.stone, M.matte, 'masonry'); K.extrude([[r0 - 0.1, 0], [R_WALL, 0], [R_WALL, top + 0.6], [back, top + 0.6], [r0 - 0.1, Y + 0.6]], -0.3, 0.3, { b: 0.05 }); K.pop();
        for (let k = 0; k < 8; k++) { const t = k / 7, p = F.w(...P(e, lerp(r0 + 0.3, back, t), lerp(Y + 0.7, top + 0.7, t))), N = F.wn(-p.x, 20, -p.z); F.use(GREEN.leaf); F.card(p, N, 1.5, T.dense, { sw: 0.03 }); F.bloom(p, N, 1.1, cols2[k % 3], T.rose); }
      }
      hedgeRun(K, F, arcPts(m0, mw, back + 1.4, top), 1.4, 2.2, C.hedge, 0.5);
      bed(F, m0, mw, back + 0.6, back + 1.0, top + 1.0, cols2, { tile: T.rose, size: 1.2, gap: 1.0 });
      // pergola over the back row
      for (let i = 0; i <= 3; i++) { const [x, , z] = P(m0 + (mw * i) / 3, back + 0.3); ironColumn(K, x, top, z, 0.16, 5.5, C.iron); }
      gloss(K, C.iron); K.tube(arcPts(m0, mw, back + 0.3, top + 5.5), 0.18, 6);
      for (let i = 0; i < 3; i++) garland(K, F, P(m0 + (mw * i) / 3, back + 0.1, top + 5.5), P(m0 + (mw * (i + 1)) / 3, back + 0.1, top + 5.5), 0.8, { c: [0xb48cf0, 0xd0a8ff, 0xf0a0d8], size: 1.2, hangLen: 2.2 });
    } else if (b.kind === 'arbor') {
      // rose arbors over a topiary parterre
      curb(K, m0, mw, R_BAY, 0.45, 13, n);
      for (let i = 0; i < 3; i++) {
        mount(K, a, R_BAY + 3 + i * 3.4, 0.4); hedgeArch(K, F, 5.5, 6.5, 0.75, { flowers: cols, nf: 40 }); K.pop();
      }
      mount(K, a, R_BAY + 6, 0.4);
      set(K, 0xe0d0b0, M.matte, 'soil'); K.box(0, 0.02, 0, 3.6, 0.06, 10, { b: 0 });
      for (const sd of [-1, 1]) {
        const y = planterBox(K, sd * 5, 0, 2.5, 1.8, 1.2);
        if (b.i % 2) spiral(K, F, sd * 5, y, 2.5, 1.2, 5, 3); else pompoms(K, F, sd * 5, y, 2.5, 1.0, 3);
        cone(K, F, sd * 5.4, 0, -1.8, 1.2, 5, C.hedge);
        F.K = K; F.shrub(sd * 4.6, 0, 0, 1.2, { flowers: cols2, nf: 8, tile: T.daisy, fs: 0.9 }); F.K = null;
      }
      K.pop();
      mount(K, a, R_WALL - 2.2, 0.4);
      set(K, C.stone, M.matte, 'plaster'); K.box(0, 0.6, 0, 3, 1.2, 3, { b: 0.08 });
      K.push(0, 1.2, 0, 0.9); swan(K, F, 1.3); K.pop();
      G.grid(8, 2, (u, v) => { const e = u * 2 - 1; return W(K, e * 3, 2 + v * (9.5 - (1 - Math.sqrt(1 - e * e)) * 3), -1.6); }, (u, v) => [u, v * 1.6], [b.i, 1, 3, 1.05]);
      K.pop();
      tree(b.i % 2 ? 'blossom' : 'tree', L(a, R_WALL - 4, 6.5, 0.4, 0), 1.3, 0);
      tree('tree', L(a, R_WALL - 4, -6.5, 0.4, 0), 1.2, 1);
      flies.push([...P(a, R_BAY + 2, 3), 3.5], [...P(a + 0.1, R_BAY + 4, 4), 3]);
    } else if (b.kind === 'fountain') {
      const [x, , z] = P(a, R_BAY + 6.3);
      curb(K, m0, mw, R_BAY, 0.4, 13, n);
      bed(F, m0, mw, R_BAY + 0.5, R_BAY + 1.8, 0.35, cols, { tile: T.mixed, size: 1.0 });
      const ns = seg(32, 20);
      set(K, C.stone, M.matte, 'plaster'); K.lathe(x, 0.3, z, [[4.4, 0, 0.75], [4.4, 0.8], [4.6, 0.9], [4.6, 1.1], [4.1, 1.1], [4.0, 0.7, 0.6]], ns);
      gloss(K, C.water); K.lathe(x, 1.2, z, [[4.05, 0], [0, 0]], ns);
      set(K, 0xf0e6d0);
      K.lathe(x, 1.1, z, [[1.0, 0, 0.8], [0.6, 0.6], [0.5, 1.8], [1.2, 2.3, 0.85], [2.4, 2.9], [2.5, 3.15], [2.25, 3.15]], ns);
      K.lathe(x, 4.1, z, [[0.4, 0, 0.8], [0.3, 1.3], [1.3, 1.9], [1.4, 2.1], [1.2, 2.1]], 20);
      gloss(K, C.water); K.lathe(x, 4.15, z, [[2.3, 0], [0, 0]], 20); K.lathe(x, 6.1, z, [[1.25, 0], [0, 0]], 14);
      metal(K, C.gold); K.lathe(x, 3.85, z, [[2.3, 0], [2.55, 0.15], [2.52, 0.28]], ns);
      wfx.curtain(x, 4.25, z, 2.5, 1.2, { reach: 0.35, churn: 0, scale: 0.6 });
      wfx.curtain(x, 6.2, z, 1.4, 4.15, { reach: 0.35, churn: 0, scale: 0.5, seg: 18 });
      wfx.plume(x, 6.1, z, 2.6, 0.18, { ph: b.i, amt: 0.6, churn: 0, drops: 16, mist: 0 });
      for (let j = 0; j < 6; j++) { const t = (j / 6) * TAU; wfx.jet([x + Math.cos(t) * 3.8, 1.2, z + Math.sin(t) * 3.8], [x + Math.cos(t) * 1.6, 4.2, z + Math.sin(t) * 1.6], 1.6, 0.1, { ph: j, amt: 0.5, drops: 3, churn: 0 }); }
      for (const sd of [-1, 1]) {
        const p = L(a, R_BAY + 7, sd * 6, 0.4, 0); palm(K, F, p[0], p[1], p[2], 9 + rnd(0, 2), [-p[0] * 0.04, -p[2] * 0.04]);
        const q = L(a, R_BAY + 3.5, sd * 5.6, 0.4, 0); F.broadleaf(q[0], q[1], q[2], 2.2);
        const s2 = L(a, R_BAY + 10.5, sd * 4, 0.4, 0); F.shrub(s2[0], s2[1], s2[2], 1.8, { flowers: cols2, nf: 10, tile: T.hydra, fs: 1.1 });
      }
      flies.push([x, 4, z, 4]);
    } else if (b.kind === 'door') {
      mount(K, a, R_WALL - 1);
      set(K, C.stone, M.matte, 'masonry'); K.extrude(archPts(12, 13, 6, 16), -1, 0, { b: 0.15, back: false });
      gloss(K, C.ironG); K.extrude(archPts(7, 9, 3.5, 14), 0, 0.2, { b: 0.08, back: false });
      for (const sd of [-1, 1]) {
        G.grid(4, 2, (u, v) => W(K, sd * (0.3 + u * 2.8), 1 + v * (5.2 + Math.sqrt(Math.max(0, 1 - ((0.3 + u * 2.8) / 3.5) ** 2)) * 2.6), 0.25), (u, v) => [u, v * 2.6], [sd * 2 + 3, 1, 3, 1]);
        metal(K, C.gold); K.ball(sd * 0.35, 3.5, 0.4, 0.15, 0.15, 0.15, 8, 6);
      }
      K.push(0, 0, 1.2); hedgeArch(K, F, 9.5, 11.5, 1.0, { flowers: BEDS[0], nf: 50 }); K.pop();
      set(K, C.ironD, M.gloss); K.box(0, 14.2, 1.6, 10.4, 2.1, 0.3, { b: 0.08 }); D.put(K, sign, 0, 14.2, 1.77, 10, 1.8, 1.1);
      metal(K, C.gold); K.box(0, 14.2, 1.5, 10.8, 2.45, 0.2, { b: 0.06 });
      for (const sd of [-1, 1]) { gloss(K, C.iron); K.rod([sd * 3, 11.5, 1.4], [sd * 3, 13.2, 1.4], 0.12, 0.12, 5); }
      K.pop();
      set(K, 0xe0d0b0, M.matte, 'soil'); ringWall(K, [[R_EDGE, 0.02], [R_WALL, 0.02]], a - 0.1, 0.2, 4);
      for (const sd of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          mount(K, a, R_BAY + 1 + i * 3.3); const y = planterBox(K, sd * 4.6, 0, 0, 1.6, 1.1);
          if (i === 0) { set(K, C.bark); K.cyl(sd * 4.6, y, 0, 0.15, 0.12, 1.2, 6); flowerBall(K, F, sd * 4.6, y + 2.3, 0, 1.5); }
          else cone(K, F, sd * 4.6, y, 0, 0.9, 3.6);
          K.pop();
        }
        const s0 = sd > 0 ? a + 0.22 : m0; if (mw / 2 > 0.24) bed(F, s0, mw / 2 - 0.22, R_BAY, R_WALL - 3, 0, cols, { stand: T.spike, h: 1.6, gap: 0.9 });
      }
    }
    flies.push([...P(a, R_BAY, 2.5), 3]);
  }

  // ---------- border ----------
  for (const b of bays) {
    if (b.kind === 'hero' || b.kind === 'door') continue;
    const m0 = b.a0 + 0.05, mw = b.w - 0.1, cols = BEDS[(b.i + 3) % BEDS.length];
    hedgeRun(KN, FN, arcPts(m0, mw, R_EDGE + 0.4, 0), 0.8, 0.75, C.hedge, 0.8);
    bed(FN, m0, mw, R_EDGE + 1.1, R_EDGE + 2.8, 0, cols, b.i % 2 ? { stand: T.tulip, h: 1.6, gap: 0.62, rise: 0.3 } : { tile: b.i % 4 ? T.daisy : T.mixed, size: 1.15, gap: 0.62, rise: 0.6 });
  }
  bays.forEach((b, i) => {
    const a = b.a0;
    // topiary sentinels between bays
    mount(KN, a, R_EDGE + 1.3);
    const y = planterBox(KN, 0, 0, 0, 1.7, 1.1);
    const kind = i % 3;
    if (kind === 0) spiral(KN, FN, 0, y, 0, 1.1, 4.6, 3.5);
    else if (kind === 1) pompoms(KN, FN, 0, y, 0, 0.95, 3, { flowers: BEDS[i % 6], nf: 6 });
    else { set(KN, C.bark); KN.cyl(0, y, 0, 0.12, 0.1, 1.6, 6); ball(KN, FN, 0, y + 2.5, 0, 1.15, { flowers: BEDS[(i + 1) % 6], nf: 14 }); }
    KN.pop();
    if (i % 2 === 0 && b.kind !== 'hero') { const p = P(a + 0.0, R_BAY + 0.2); const l = lamp(KN, p[0], 0, p[2], 4.2); fx.halo(l, 1.8, C.lamp, 0.25); }
  });

  // ---------- glasshouse ----------
  const open = 0.4, W0 = HERO, WA = TAU;
  set(KR, C.brick, M.matte, 'masonry'); ringWall(KR, [[R_WALL, 0, 0.7], [R_WALL, 2.2]], W0, WA, 60);
  set(KR, 0xf0e6d0); ringWall(KR, [[R_WALL, 2.1], [R_WALL - 0.3, 2.2], [R_WALL - 0.3, 2.5], [R_WALL + 0.2, 2.5]], W0, WA, 60);
  const NB = 24, bw = WA / NB;
  G.grid(66, 2, (u, v) => P(W0 + u * WA, R_WALL + 0.1, lerp(2.5, Y_EAVE - 1.6, v)), (u, v) => [u * WA * R_WALL, v * (Y_EAVE - 4.1)], [1 / 1.6, 1 / 2.4, 0, 1]);
  G.grid(66, 1, (u, v) => P(W0 + u * WA, R_WALL + 0.1, lerp(Y_EAVE - 1.6, Y_EAVE, v)), (u, v) => [u * WA * R_WALL, v * 1.6], [1 / 1.6, 1 / 1.6, 1, 1]);
  for (let i = 0; i < NB; i++) {
    const a = W0 + (i + 0.5) * bw, [x, , z] = P(a, R_WALL - 0.4);
    ironColumn(KR, x, 0, z, 0.28, Y_EAVE, C.iron);
    if (Math.abs(Math.atan2(Math.sin(a + bw / 2 - HERO), Math.cos(a + bw / 2 - HERO))) > open) {
      const am = a + bw / 2, half = (bw * R_WALL) / 2;
      mount(KR, am, R_WALL - 0.4);
      const pts = []; for (let k = 0; k <= 12; k++) { const t = (k / 12) * PI; pts.push([Math.cos(t) * half, Y_EAVE - 4 + Math.sin(t) * 3.2, 0]); }
      gloss(KR, C.iron); KR.tube(pts, 0.16, 5);
      gloss(KR, C.ironG); KR.torus(0, Y_EAVE - 2.2, 0, 1.0, 0.08, 14, 4);
      for (const sd of [-1, 1]) { KR.push(sd * half, Y_EAVE - 3, 0, sd > 0 ? PI : 0); bracket(KR, 1.8); KR.pop(); }
      KR.pop();
      if (i % 2 === 0) { const p = P(am, R_WALL - 4, 9.5); basket(KR, F, p[0], p[1], p[2], 1.0, 9.5, BEDS[i % BEDS.length]); }
      else ban.hang(P(a, R_WALL - 1.0, Y_EAVE - 0.6), face(a), 2.2, 6.5, i % 4 === 1 ? 0x3f8a6a : 0xc85a7a);
    }
  }
  gloss(KR, C.iron); ringWall(KR, [[R_WALL + 0.2, Y_EAVE - 0.3], [R_WALL - 0.9, Y_EAVE - 0.2, 0.85], [R_WALL - 1, Y_EAVE + 0.6], [R_WALL + 0.2, Y_EAVE + 0.8]], 0, TAU, 72);
  metal(KR, C.gold); ringWall(KR, [[R_WALL - 1.03, Y_EAVE + 0.1], [R_WALL - 1.03, Y_EAVE + 0.3]], 0, TAU, 72);
  // ogee dome
  const dome = (t, v, inset = 0) => { const th = v * PI * 0.5 * 0.9; return P(t, (R_WALL - 0.6) * Math.cos(th) ** 0.8 - inset, Y_EAVE + 0.7 + DOME * Math.sin(th) + v ** 3 * 3); };
  const inGable = (t) => Math.abs(Math.atan2(Math.sin(t - HERO), Math.cos(t - HERO))) < open;
  G.grid(72, 10, (u, v) => dome(u * TAU, v), (u, v) => [u * 96, v * 12], [1, 1, 0, 1.0]);
  for (let i = 0; i < 24; i++) {
    const t = HERO + ((i + 0.5) / 24) * TAU, pts = []; for (let j = 0; j <= 12; j++) pts.push(dome(t, j / 12, 0.3));
    gloss(KR, i % 2 ? C.iron : C.ironG); KR.tube(pts, (q) => (i % 2 ? 0.2 : 0.36) * (1 - q * 0.4), 6);
  }
  for (const v of [0.3, 0.62, 1]) { const [x, y] = dome(0, v, 0.3); (v === 1 ? metal(KR, C.gold) : gloss(KR, C.iron)); KR.lathe(0, y, 0, [[x, 0.3], [x - 0.35, 0.25], [x - 0.35, -0.25], [x, -0.3], [x, 0.3]], 64); }
  const [ox, oy] = dome(0, 1);
  G.rose((x, y) => [x, oy + 0.3, y], ox, 1.2);
  // hanging crown of wisteria
  const CR = 11, CY = 19;
  metal(KR, C.gold); KR.lathe(0, CY, 0, [[CR + 0.15, 0.15], [CR - 0.15, 0.15], [CR - 0.15, -0.15], [CR + 0.15, -0.15], [CR + 0.15, 0.15]], 48);
  for (let i = 0; i < 8; i++) {
    const t = (i / 8) * TAU; gloss(KR, C.ironD); KR.rod(P(t, CR, CY), P(t, ox, oy), 0.05, 0.05, 4);
    garland(KR, F, P(t, CR, CY), P(t + TAU / 8, CR, CY), 1.6, { c: [0xb48cf0, 0xf0a0d8, 0xd0a8ff], size: 1.3, every: 1.3, hangLen: 2.4 });
  }
  // stained roundels in the window heads
  for (let i = 0; i < NB; i += 2) {
    const am = W0 + (i + 1) * bw; if (inGable(am)) continue;
    G.rose((x, y) => L(am, R_WALL - 0.5, x, Y_EAVE - 2.2 + y, 0), 0.95, 1.1);
  }

  // ---------- light and life ----------
  const rays = [];
  for (const [f, s, w, k] of [[20, 10, 3.5, 1], [22, -11, 3.5, 1], [26, 3, 4, 0.8], [10, -20, 3, 0.9], [8, 21, 3, 0.9], [-8, -20, 3, 0.8], [-18, 12, 3, 0.8], [-20, -8, 3, 0.8], [14, -14, 1.6, 1], [16, 15, 1.6, 1]]) {
    const [x, , z] = view(f, 0, s); rays.push({ x, y: 0, z, w, k, len: 30 });
  }
  for (let i = 0; i < cnt(140); i++) fx.mote(P(rnd(0, TAU), rnd(8, 28), rnd(0, 6)), rnd(0.04, 0.08), 0xffe8a0, 1.3, [rnd(-1, 1), 5, rnd(-1, 1)], 0.06);
  for (let i = 0; i < cnt(90); i++) fx.petal(P(rnd(0, TAU), rnd(12, 28), rnd(9, 14)), rnd(0.08, 0.13), pick([0xffa8c8, 0xffd0e0, 0xffffff, 0xffe080]), [rnd(2, 5), -10, rnd(-2, 2)], 0.06);
  for (let i = 0; i < 8; i++) flies.push([...P(rnd(0, TAU), rnd(17, 23), rnd(2, 4)), 2.5]);

  // ---------- assemble ----------
  const mo = { excite: ex, env: [[0.25, 0.22, 0.15], [1.0, 1.0, 0.95]], amb: 1.1, rim: 0.1, shade: 0xf0ecff };
  const mat = archMat('garden', mo);
  S.add(gardenFloor(R_WALL + 1, ex));
  S.add(kitMesh(KN, mat, { cast: true, name: 'garden-border' }), kitMesh(K, mat, { name: 'garden-bays', receive: false }), kitMesh(KH, mat, { name: 'garden-bloom', receive: false }), kitMesh(KR, mat, { name: 'glasshouse', receive: false }));
  S.add(spin.build(archMat('garden', { ...mo, spin: true })), G.build(ex, { gain: 0.95 }), D.build(0.9), ban.build('flower', 0xeab44e, 0xfff4e0, 0.2));
  const fl = F.build(ex, { name: 'garden-flora' }); FN.mats = F.mats;
  S.add(fl, FN.build(ex, { name: 'border-flora' }));
  S.add(crowd(seats, ex, { teams: [[0xf08aa8, 0xfff0e0, 0xe86a8a], [0x8ac06a, 0xfff4d0, 0xf0c050], [0xb090e0, 0xf4ecff, 0x80b0e8], [0xf0a060, 0xfff0e0, 0x70b8a0]], acc: [0xff7aa0, 0xffd040, 0xffffff, 0xc090ff], modes: [0.55, 0.15, 0, 0.3] }));
  const nature = createNature(trees, { arena: true }); nature.object.traverse((o) => { o.castShadow = false; }); S.add(nature.object);
  S.add(wfx.build({ mist: 0.25 }), fx.build(ex), godRays(rays, sunDir, [0.2, 0.17, 0.1]), butterflies(flies, [0xffa030, 0x60b0ff, 0xffe040, 0xff80c0, 0xffffff], 0.4));

  A.focus = new THREE.Vector3(...P(HERO, 32, 8));
  A.camLimit = 20;
  A.floorAt = () => 0;
  A.vfxLook = { body: 0.6, veil: 0.25 };
  A.intro = {
    pos: [view(6, 8, -10), view(-1, 7.5, 5), view(-8, 5, 13), [8.5, 2.8, 11]],
    look: [view(32, 8.5, 0), view(28, 7, 0), [-3, 2, -8], [-0.5, 1.3, -1.5]],
  };
  A.updaters.push((dt, t, cam) => nature.update(dt, t, cam));
  return true;
}
