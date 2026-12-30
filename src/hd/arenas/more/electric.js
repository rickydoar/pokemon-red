import * as THREE from 'three';
import { rng, lerp } from '../../../core.js';
import { createIndoorLight } from '../../light.js';
import { makeShafts } from '../rock/fx.js';
import { Kit, M, set, metal, gloss, glow, chase, hazard, archMat, kitMesh, bakeSpill, Spinners, Decals, fitText, excitement, seg, count, PI, TAU, HERO, P, face, L, mount, W, view, ringWall, ngon, FONT, Q } from './volt/kit.js';
import { Sprites, Arcs, Banners, crowd } from './volt/fx.js';
import { C, tesla, thunderBadge, insulator, hoop, ammo, drumBarrel, sandbags, transformer, ladder, capacitor, truss, railing, cable, pipe, floodBank, beacon, rotor, consoleDesk } from './volt/power.js';
import { powerFloor, StormGlass } from './volt/powerfloor.js';

// Vermilion Gym: a fortified power station under a thunderstorm. See ../index.js for the contract.
export const meta = { gym: 1, dust: 0x9aa0b0 };

const R_EDGE = 22.2, R_BAY = 27.5, R_WALL = 39, Y_WALL = 21, Y_ROOF = 32;
// Bays clockwise from the great generator: [kind, degrees].
const PLAN = [['hero', 72], ['stand', 32], ['works', 30], ['stand', 32], ['tanks', 30], ['gate', 40], ['tanks', 30], ['works', 30], ['stand', 32], ['stand', 32]];

function decals() {
  const D = new Decals(2048, 1024);
  const stripes = (g, x, y, w, h) => { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = '#f2b81e'; g.fillRect(x, y, w, h); g.fillStyle = '#1c1e28'; for (let i = -h; i < w + h; i += h) { g.beginPath(); g.moveTo(x + i, y + h); g.lineTo(x + i + h / 2, y + h); g.lineTo(x + i + h, y); g.lineTo(x + i + h / 2, y); g.fill(); } g.restore(); };
  const bolt = (g, x, y, s, c) => { g.fillStyle = c; g.beginPath(); [[0.18, 1], [-0.5, -0.08], [-0.06, -0.08], [-0.24, -1], [0.5, 0.22], [0.06, 0.22], [0.42, 1]].forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](x + a * s, y - b * s)); g.fill(); };
  const sign = D.add('sign', 1400, 200, (g, w, h) => {
    g.fillStyle = '#1e2438'; g.fillRect(0, 0, w, h); stripes(g, 0, 0, w, 22); stripes(g, 0, h - 22, w, 22);
    g.shadowColor = '#ffb020'; g.shadowBlur = 18; g.fillStyle = '#ffd84a'; fitText(g, 'VERMILION GYM', w / 2, h / 2 + 6, 1040, 128);
    bolt(g, 90, h / 2, 62, '#ffd84a'); bolt(g, w - 90, h / 2, 62, '#ffd84a');
  });
  const danger = D.add('danger', 512, 256, (g, w, h) => {
    g.fillStyle = '#f2b81e'; g.fillRect(0, 0, w, h); g.strokeStyle = '#1c1e28'; g.lineWidth = 12; g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = '#1c1e28'; g.beginPath(); g.moveTo(120, 40); g.lineTo(210, 210); g.lineTo(30, 210); g.fill(); bolt(g, 120, 150, 50, '#f2b81e');
    g.fillStyle = '#1c1e28'; fitText(g, 'DANGER', 350, 95, 250, 84); fitText(g, 'HIGH VOLTAGE', 350, 175, 250, 50);
  });
  const screen = D.add('screen', 512, 200, (g, w, h) => {
    g.fillStyle = '#0c1a2c'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#1e4a6a'; g.lineWidth = 2; for (let x = 0; x < w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y < h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.strokeStyle = '#60e0ff'; g.lineWidth = 5; g.beginPath(); for (let x = 10; x < 300; x += 6) g.lineTo(x, 100 + Math.sin(x * 0.06) * 50 * Math.sin(x * 0.013)); g.stroke();
    for (let i = 0; i < 6; i++) { g.fillStyle = i > 3 ? '#ffb030' : '#60f0a0'; const bh = 40 + ((i * 53) % 110); g.fillRect(330 + i * 28, 180 - bh, 20, bh); }
  });
  const board = D.add('board', 768, 320, (g, w, h) => {
    g.fillStyle = '#101626'; g.fillRect(0, 0, w, h); g.strokeStyle = '#f2b81e'; g.lineWidth = 10; g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = '#ffd84a'; fitText(g, 'THUNDER SQUADRON', w / 2, 70, 680, 70);
    g.fillStyle = '#7ad8ff'; fitText(g, 'OUTPUT  1,000,000 V', w / 2, 160, 640, 56, FONT.sans, '800');
    for (let i = 0; i < 20; i++) { g.fillStyle = i < 13 ? '#60f0a0' : i < 17 ? '#ffc030' : '#ff5030'; g.fillRect(60 + i * 33, 220, 25, 60); }
  });
  const nums = ['01', '02', '03', '04'].map((n) => D.add('n' + n, 256, 160, (g, w, h) => {
    g.fillStyle = '#4f5a36'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8e0c0'; fitText(g, n, w / 2, h / 2 + 6, 220, 130);
    g.fillStyle = '#4f5a36'; g.fillRect(0, h / 2 - 3, w, 7);
  }));
  const star = D.add('star', 256, 256, (g, w, h) => {
    g.fillStyle = '#5f6a3c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#ece4c8'; g.lineWidth = 14; g.beginPath(); g.arc(128, 128, 104, 0, TAU); g.stroke();
    bolt(g, 128, 128, 78, '#ece4c8');
  });
  return { D, sign, danger, screen, board, nums, star };
}

export function build(A) {
  const S = A.scene, R = rng(1987), rnd = (a, b) => a + (b - a) * R();
  const sunDir = new THREE.Vector3(0.5, 0.8, 0.38).normalize();
  A.light = createIndoorLight(S, {
    sunDir, sunColor: 0xffe6c8, sunPower: 2.6, ambSky: [0.27, 0.31, 0.52], ambGround: [0.24, 0.21, 0.27],
    zenith: 0x1c2458, horizon: 0x5a6ab8, fog: 0x232a58, fogDensity: 0.009, background: 0x141a38,
    far: 60, wind: 0.3, grade: 0.8, bloom: 1.6, vignette: 0.14, charFill: [0.26, 0.25, 0.28],
  });
  const ex = excitement(A);
  const K = new Kit(5), KH = new Kit(6), KR = new Kit(7), KN = new Kit(8);
  const fx = new Sprites(3), arcs = new Arcs(4), ban = new Banners(), spin = new Spinners(), G = new StormGlass();
  const dec = decals(), D = dec.D;
  const spill = [], seats = [], shafts = [], lamps = [];
  const light = (p, r, c, k) => spill.push([p[0], p[1], p[2], r, c, k]);

  const total = PLAN.reduce((s, p) => s + p[1], 0);
  let acc = HERO - (PLAN[0][1] / total) * PI;
  const bays = PLAN.map(([kind, deg], i) => { const w = (deg / total) * TAU, b = { kind, i, a0: acc, w, a: acc + w / 2 }; acc += w; return b; });

  // Crackle around a coil's topload.
  const crackle = (T, n = 5, reach = 1, k = 1) => {
    for (let i = 0; i < count(n, 3); i++) {
      const a = (i / n) * TAU + rnd(0, 0.6), up = rnd(-0.5, 0.9), l = T.s * rnd(2.2, 3.6) * reach;
      const p0 = [T.top[0] + Math.cos(a) * T.R * 0.95, T.top[1], T.top[2] + Math.sin(a) * T.R * 0.95];
      arcs.add(p0, [p0[0] + Math.cos(a) * l, p0[1] + up * l, p0[2] + Math.sin(a) * l], i % 2 ? C.arc : C.arc2, { w: 0.3 * T.s + 0.15, jag: l * 0.18, duty: 0.7, k, free: true });
    }
    fx.halo(T.top, T.s * 5, C.arc, 0.4 * k, 0.5, 0.5);
    light(T.top, 8 * T.s + 4, C.arc, 0.6 * k);
  };
  const link = (a, b, w = 0.4, o = {}) => { const g = R() * 50; for (let i = 0; i < (o.n || 2); i++) arcs.add(a, b, i ? C.arc2 : C.arc, { w: w * (i ? 0.6 : 1), duty: o.duty ?? 0.75, bow: o.bow ?? 0.8, group: g, jag: o.jag }); };
  const sparks = (p, n = 10, s = 1) => { for (let i = 0; i < count(n, 4); i++) fx.spark(p, 0.05 * s, i % 3 ? 0xffc060 : 0x80d0ff, 3, [rnd(-2.5, 2.5) * s, rnd(0.5, 4) * s, rnd(-2.5, 2.5) * s], 0.9); };
  const steam = (p, n = 6, s = 1) => { for (let i = 0; i < count(n, 3); i++) fx.puff(p, 1.6 * s, 0xb8c4e8, 0.22, [rnd(-1, 1) * s, 6 * s, rnd(-1, 1) * s], 0.16); };

  // ---------- the Thunder Spire ----------
  {
    const RH = 33, at = (x, y, z) => L(HERO, RH, x, y, z);
    mount(KH, HERO, RH);
    const H = KH;
    // stepped dais
    for (let i = 0; i < 3; i++) {
      const w = 34 - i * 3, z = 8.5 - i * 1.2, h = 0.4 * (i + 1);
      set(H, i % 2 ? C.steelD : 0x56607a, M.panel, 0, 0.8); H.box(0, h / 2, z - 12, w, h, 24, { b: 0.06, skip: 'y' });
      if (i === 2) { hazard(H, C.yellow, 0.6); H.box(0, h - 0.2, z + 0.02, w, 0.32, 0.06, { b: 0 }); }
      else { chase(H, C.arc, 0.7, i * 0.25); H.box(0, h - 0.08, z + 0.02, w * 0.6, 0.09, 0.06, { b: 0 }); }
    }
    const Y0 = 1.2;
    // reactor bunker
    set(H, C.olive, M.panel, 0, 1.1);
    H.extrude([[-9.5, Y0], [9.5, Y0], [9.5, 4.5], [6.5, 8.6], [-6.5, 8.6], [-9.5, 4.5]], -8, 1, { b: 0.3, smooth: 1.1 });
    set(H, C.steelD, M.panel, 0, 1); H.box(0, 8.8, -3.5, 13.6, 0.7, 9.6, { b: 0.15 });
    hazard(H, C.yellow, 0.8); H.box(0, 8.8, 1.33, 13, 0.45, 0.08, { b: 0 });
    for (const sd of [-1, 1]) {
      set(H, C.steelD, M.panel, 0, 0.8); H.extrude([[5.2, Y0], [11, Y0], [11, 3.6], [9.8, 4.8], [5.2, 4.8]].map(([x, y]) => [x * sd, y]), -6, 2.4, { b: 0.2, smooth: 1.1 });
      hazard(H, C.yellow, 0.7); H.box(sd * 8.1, 1.75, 2.43, 5.6, 0.7, 0.08, { b: 0 });
      // turbine intakes
      H.push(sd * 7.9, 3.3, 2.4, 0, PI / 2);
      set(H, C.steel); H.lathe(0, 0, 0, [[1.35, 0], [1.35, 0.4], [1.15, 0.55], [1.05, 0.1, 0.5]], 20);
      glow(H, 0xff7a20, 0.5); H.lathe(0, 0.12, 0, [[1.05, 0], [0, 0, 2.2]], 16); H.pop();
      spin.add(at(sd * 7.9, 3.3, 2.75), face(HERO), 0, 3 * sd, (k) => rotor(k, 1.05, 8, C.steelL, 0.3));
      light(at(sd * 7.9, 3, 5), 8, 0xff8a30, 0.9);
      set(H, C.iron, M.vent); H.box(sd * 6.2, 6.0, 1.03, 2.2, 1.3, 0.1, { b: 0 });
      // exhaust stacks
      gloss(H, C.steelD); H.cyl(sd * 7.6, 6, -6.5, 0.8, 0.7, 7, 12);
      hazard(H, C.yellow, 0.5); H.cyl(sd * 7.6, 11.8, -6.5, 0.75, 0.74, 0.6, 12, { top: false });
      steam(at(sd * 7.6, 13, -6.5), 6, 1.3);
    }
    // badge in an octagonal armored frame
    const BY = 5.9;
    set(H, C.steelD, M.panel, 0, 0.7); H.extrude(ngon(4.6, 8, PI / 8).map(([x, y]) => [x, y + BY]), 0.5, 2.6, { b: 0.3, smooth: 1.1, back: false });
    set(H, C.navy, M.gloss); H.extrude(ngon(3.9, 8, PI / 8).map(([x, y]) => [x, y + BY]), 2.5, 2.7, { b: 0.05, smooth: 1.1, back: false });
    for (let i = 0; i < 8; i++) {
      const a = PI / 8 + (i / 8) * TAU, b = a + PI / 4, q = (t, r) => [Math.cos(t) * r, BY + Math.sin(t) * r, 2.75];
      chase(H, C.arc, 1, i / 8); H.beam(q(a + 0.04, 3.75), q(b - 0.04, 3.75), 0.12, 0.2, { up: [0, 0, 1], b: 0 });
      metal(H, C.brass); H.ball(Math.cos(a) * 4.2, BY + Math.sin(a) * 4.2, 2.62, 0.16, 0.16, 0.1, 6, 4);
    }
    spin.add(at(0, BY, 2.8), face(HERO), 0, 0.25, (k) => { for (let i = 0; i < 16; i++) { k.push(0, 0, 0, 0, 0, (i / 16) * TAU); glow(k, i % 2 ? 0x3a70e0 : 0x50a0ff, 0.45); k.extrude([[1.5, -0.12], [3.4, -0.3], [3.4, 0.3], [1.5, 0.12]], 0, 0.03, { b: 0, back: false }); k.pop(); } });
    H.push(0, BY, 3.15); thunderBadge(H, 3.2); H.pop();
    fx.halo(at(0, BY, 4), 6, 0x4a80ff, 0.25, 0.1, 0.2);
    light(at(0, BY, 7), 14, 0x5a90ff, 0.8);
    lamps.push({ p: at(0, BY, 3), r: 4, c: 0x5a90ff, k: 0.7 });

    // name board set into the front of the dais
    set(H, C.iron); H.box(0, 1.05, 6.3, 11.4, 1.9, 0.6, { b: 0.08 });
    D.put(H, dec.sign, 0, 1.05, 6.62, 11, 1.57, 1.6);

    // the spire itself
    H.push(0, 9.1, -3.5);
    const n = seg(32, 20), CH = 4.6, TY = 1.4 + CH + 1.5;
    gloss(H, C.oliveD); H.lathe(0, 0, 0, [[4.6, 0, 0.8], [4.3, 1.0], [3.6, 1.4], [0, 1.4]], n);
    chase(H, C.arc, 1); H.lathe(0, 0.4, 0, [[4.5, 0], [4.42, 0.3]], n);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; set(H, C.iron); H.beam([Math.cos(a) * 1.8, 1.4, Math.sin(a) * 1.8], [Math.cos(a) * 5.2, 2.8, Math.sin(a) * 5.2], 0.3, 0.4, { b: 0 }); }
    metal(H, C.copper); for (let i = 0; i < 5; i++) hoop(H, 0, 1.85 + i * 0.28, 0, 2.7 + i * 0.55, 0.15, n, 5);
    set(H, C.copper, M.coil, 0, 0.55); H.lathe(0, 1.4, 0, [[1.9, 0, 0.7], [1.8, 2], [1.6, CH, 1.1]], n);
    metal(H, C.brass); for (const y of [1.4, 1.2 + CH]) H.cyl(0, y, 0, 2.1 - y * 0.04, 2.1 - y * 0.04, 0.4, n);
    // current climbing the winding
    for (let k = 0; k < 3; k++) {
      const pts = []; for (let i = 0; i <= 36; i++) { const t = i / 36, a = t * TAU * 1.25 + (k / 3) * TAU, r = lerp(1.96, 1.7, t); pts.push([Math.cos(a) * r, 1.9 + t * (CH - 0.8), Math.sin(a) * r]); }
      chase(H, C.arc, 0.9, k / 3); H.tube(pts, 0.08, 4);
    }
    metal(H, C.chrome); H.cyl(0, 1.5 + CH, 0, 1.5, 1.0, 1.2, 16);
    hoop(H, 0, TY, 0, 3.9, 1.4, seg(40, 24), seg(12, 8));
    H.lathe(0, TY - 0.8, 0, [[3, 0], [2.6, 1.3], [1, 2.0], [0, 2.1]], 20);
    hoop(H, 0, TY + 1.9, 0, 2.0, 0.7, n, 8);
    H.rod([0, TY + 1, 0], [0, TY + 4.2, 0], 0.25, 0.1, 8);
    glow(H, C.arc, 1.2); H.ball(0, TY + 4.3, 0, 0.5, 0.5, 0.5, 10, 8);
    const master = { top: W(H, 0, TY, 0), tip: W(H, 0, TY + 4.3, 0), R: 5.3, s: 2.4 };
    H.pop();
    crackle(master, 8, 1.0, 1.0);
    light(at(0, 14, 4), 20, 0x4aa0ff, 1.0);
    lamps.push({ p: master.top, r: 5, c: C.arc, k: 0.8 });

    // flanking coils and pylons
    for (const sd of [-1, 1]) {
      const cx = sd * 15;
      set(H, C.concrete, M.matte, 'plaster'); H.box(cx, 1.1, 1, 6.6, 2.2, 6.6, { b: 0.2, ao: 0.3 });
      hazard(H, C.yellow, 0.8); H.box(cx, 1.85, 1, 6.66, 0.5, 6.66, { b: 0 });
      D.put(H, dec.danger, cx, 1.0, 4.33, 2.0, 1.0);
      H.push(cx, 2.2, 1); const T = tesla(H, 8.6, { ph: sd * 0.3, twin: true }); H.pop();
      crackle(T, 6);
      const mEdge = at(sd * 5, 9.1 + TY, -3);
      link(T.top, mEdge, 0.9, { n: 2, duty: 1, bow: 1.2 });
      link(T.top, at(sd * 5.6, 11.2, 0.2), 0.55, { duty: 0.6 });
      lamps.push({ p: T.top, r: 3, c: C.arc, k: 0.9 });
      // banner pylons
      const px = sd * 10.8;
      set(H, C.steelD, M.panel, 0, 1); H.box(px, 8, -6, 2.8, 16, 3, { b: 0.2 });
      set(H, C.olive); H.box(px, 16.2, -6, 3.4, 0.7, 3.6, { b: 0.1 });
      const bp = beacon(H, px, 16.5, -6, 2.4, sd * 0.25, C.warn); fx.halo(bp, 3, C.warn, 0.35, 0.2);
      metal(H, C.brass); H.rod([px - 1.8, 15.2, -4.2], [px + 1.8, 15.2, -4.2], 0.12, 0.12, 6);
      ban.hang(at(px, 15.1, -4.2), face(HERO), 3.2, 8.5, 0xb8402c);
      pipe(H, [[sd * 10.5, 3, -3], [sd * 12.5, 4.2, -3.5], [sd * 14, 3.6, -2.5], [sd * 14.5, 2.0, -1.6]], 0.5, C.copper);
      pipe(H, [[sd * 9, 6, -5], [sd * 13, 7, -8], [sd * 18, 6, -8], [sd * 20, 0, -7]], 0.6, C.steel);
      // field kit
      H.push(sd * 8.5, 0, 10.2, -sd * 0.2); sandbags(H, 5, 3); H.pop();
      ammo(H, sd * 12.6, 0, 9.2, 2.2, 1.2, 1.2, 0.3 * sd); ammo(H, sd * 12.7, 1.2, 9.2, 1.7, 0.9, 1, 0.1); ammo(H, sd * 15, 0, 8.4, 2, 1.1, 1.1, 0.8 * sd);
      drumBarrel(H, sd * 17, 0, 7.2, C.red, 1.5); drumBarrel(H, sd * 18.2, 0, 6.2, C.olive, 1.5); drumBarrel(H, sd * 17.4, 0, 5.6, C.olive, 1.5);
      sparks(at(sd * 5.6, 11.2, 0.2), 16, 1.4);
      // insulator stacks on the bunker roof
      insulator(H, sd * 5.6, 9.15, 0.2, 0.4, 1.6, 5);
      metal(H, C.chrome); H.ball(sd * 5.6, 11.2, 0.2, 0.4, 0.4, 0.4, 10, 8);
    }
    // crane gantry spanning the alcove
    set(H, C.yellow, M.gloss);
    for (const sd of [-1, 1]) truss(H, [sd * 20, 0, -9], [sd * 20, 25, -9], 2, 2, 10, 0.18);
    truss(H, [-21, 25, -9], [21, 25, -9], 2, 2, 18, 0.18);
    H.pop();

    // alcove behind the spire: a tall storm window
    const AZ = -16, AW = 24, AH = 34;
    mount(KR, HERO, RH);
    set(KR, 0x3e4862, M.ribs); KR.box(0, 3, AZ - 0.5, AW * 2, 6, 1, { b: 0 });
    for (const sd of [-1, 1]) { set(KR, 0x3e4862, M.ribs); KR.box(sd * AW, AH / 2, AZ / 2 + 1, 1, AH, -AZ + 2, { b: 0 }); }
    set(KR, 0x2e3650, M.ribs); KR.box(0, AH, AZ / 2 + 5, AW * 2, 1, -AZ + 10, { b: 0 });
    set(KR, C.steelD); for (let i = -3; i <= 3; i++) KR.box(i * 7, AH / 2 + 3, AZ + 0.4, 0.9, AH - 6, 0.9, { b: 0 });
    for (const y of [6, 16, 26]) KR.box(0, y, AZ + 0.4, AW * 2, 0.8, 0.9, { b: 0 });
    for (let i = -2; i <= 2; i++) KR.beam([i * 9, AH - 1, AZ], [i * 9, AH - 1, 6], 0.8, 1.2, { b: 0 });
    for (const sd of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const z = -13 + i * 6; set(KR, C.steelD, M.panel, 0, 1.2); KR.box(sd * (AW - 1), AH / 2, z, 1.6, AH, 1.8, { b: 0 });
        chase(KR, C.arc, 0.7, i * 0.3); KR.box(sd * (AW - 1.85), 14, z, 0.1, 16, 0.3, { b: 0 });
      }
      for (const [y, c] of [[7, C.copper], [8.2, C.olive], [20, C.steel]]) { gloss(KR, c); KR.rod([sd * (AW - 2.2), y, AZ], [sd * (AW - 2.2), y, 1], 0.45, 0.45, 8); }
      set(KR, C.iron); KR.box(sd * (AW - 2.5), 12, AZ / 2 + 1, 3, 0.3, -AZ, { b: 0 });
      railing(KR, [[sd * (AW - 4), 12.1, AZ + 1], [sd * (AW - 4), 12.1, 1]], 1.1, C.yellow, 2.5);
    }
    KR.pop();
    G.grid(1, 1, (u, v) => at(lerp(-AW, AW, u), lerp(6, AH, v), AZ), AW * 2, AH - 6, [3.5, 3.33], 1.5);
  }

  // ---------- bays ----------
  const coils = [];
  for (const b of bays) {
    const { a, a0, w } = b, n = seg(10, 6);
    if (b.kind === 'hero') continue;
    const span = w * R_BAY;
    if (b.kind === 'stand') {
      const Y = 2.6, rows = 5, rd = 1.5, rh = 0.9, top = Y + rows * rh, back = R_BAY + 0.5 + rows * rd;
      set(K, C.olive, M.panel, 0, 0.9); ringWall(K, [[R_BAY, 0, 0.65], [R_BAY, Y]], a0 + 0.01, w - 0.02, n);
      hazard(K, C.yellow, 0.8); ringWall(K, [[R_BAY - 0.04, Y - 0.75], [R_BAY - 0.04, Y - 0.2]], a0 + 0.01, w - 0.02, n);
      set(K, C.steelD); ringWall(K, [[R_BAY - 0.2, Y - 0.15], [R_BAY - 0.2, Y + 0.1], [R_BAY + 0.5, Y + 0.1], [R_BAY + 0.5, Y]], a0 + 0.01, w - 0.02, n);
      const prof = [[R_BAY + 0.5, Y, 0.7]];
      for (let i = 0; i < rows; i++) { const r = R_BAY + 0.5 + (i + 1) * rd, y = Y + i * rh; prof.push([r, y, 0.65], [r, y + rh, 1]); }
      prof.push([R_WALL, top, 0.7]);
      set(K, 0x5a6680); ringWall(K, prof, a0 + 0.01, w - 0.02, n);
      for (let i = 0; i < rows; i++) {
        const r = R_BAY + 0.5 + (i + 0.5) * rd, y = Y + i * rh, len = w * r - 3, cnt = Math.floor(len / (1.15 / Math.min(1, 0.45 + Q * 0.55)));
        for (let k = 0; k < cnt; k++) { if (R() < 0.12) continue; const t = a + (((k + 0.5) / cnt - 0.5) * len) / r; seats.push([...P(t, r + rnd(-0.1, 0.1), y), face(t), b.i]); }
      }
      for (const e of [a0 + 0.01, a0 + w - 0.01]) {
        K.push(0, 0, 0, -e); set(K, C.steelD, M.panel, 0, 1);
        K.extrude([[R_BAY - 0.2, 0], [R_WALL, 0], [R_WALL, top + 1], [back, top + 1], [R_BAY - 0.2, Y + 0.9]], -0.3, 0.3, { b: 0.06 }); K.pop();
      }
      const rail = []; for (let i = 0; i <= 8; i++) rail.push(P(a0 + 0.02 + ((w - 0.04) * i) / 8, R_BAY + 0.1, Y + 0.1));
      railing(K, rail, 1.0);
      mount(K, a, R_BAY - 0.05);
      for (const s of [-0.28, 0.28]) { set(K, C.iron); K.box(s * span, 1.0, 0.05, 2.6, 1.4, 0.12, { b: 0.03 }); D.put(K, s < 0 ? dec.nums[b.i % 4] : dec.danger, s * span, 1.0, 0.12, 2.4, 1.25, 1); }
      K.push(0, 1.0, 0.15); thunderBadge(K, 0.85, 0.8); K.pop();
      K.pop();
      light(P(a, R_BAY + 2, 6), 14, 0xffb060, 0.55);
      // scoreboard or banner row above the stand
      mount(K, a, R_WALL - 1.2);
      if (b.i === 3 || b.i === 9) {
        set(K, C.iron); K.box(0, 12.5, 0, 10, 4.6, 0.6, { b: 0.1 }); D.put(K, dec.board, 0, 12.5, 0.32, 9.4, 3.92, 1.5);
        for (const s of [-3.5, 3.5]) K.box(s, 9, -0.2, 0.4, 4, 0.4, { b: 0 });
        light(W(K, 0, 10, 4), 12, 0x60a0ff, 0.5);
      } else for (const s of [-5, 0, 5]) {
        ban.hang(W(K, s, 17, 0.6), face(a), 3, 8, s ? 0x5a6636 : 0xb8402c);
        metal(K, C.brass); K.rod([s - 1.7, 17.05, 0.6], [s + 1.7, 17.05, 0.6], 0.09, 0.09, 6);
      }
      K.pop();
    } else if (b.kind === 'works') {
      mount(K, a, R_BAY + 4);
      set(K, C.concrete, M.matte, 'plaster'); K.box(0, 0.4, -2, span + 1, 0.8, 9, { b: 0.1 });
      hazard(K, C.yellow, 0.7); K.box(0, 0.45, 2.52, span + 1, 0.5, 0.06, { b: 0 });
      const tips = [];
      for (const s of [-1, 1]) { K.push(s * 3.6, 0.8, -1.5); tips.push(transformer(K, 1.35)); K.pop(); }
      K.push(0, 0.8, 1.2); const J = ladder(K, 1.3); K.pop();
      arcs.add(J.a, J.b, C.arc2, { w: 0.3, jag: 0.12, duty: 1, rise: J.rise, bow: 0.25, n: 10 });
      fx.halo([J.a[0], J.a[1] + 1.5, J.a[2]], 3, C.arc2, 0.3, 0.5);
      // bus gantry
      set(K, C.steelL);
      for (const s of [-1, 1]) truss(K, [s * 7, 0.8, -4.5], [s * 7, 12, -4.5], 1.1, 1.1, 8, 0.1);
      truss(K, [-7.5, 12, -4.5], [7.5, 12, -4.5], 1.1, 1.1, 10, 0.1);
      const bus = [];
      for (let i = 0; i < 6; i++) {
        const x = (i < 3 ? -3.6 : 3.6) + ((i % 3) - 1) * 1.6;
        K.push(x, 11.4, -4.5, 0, PI); insulator(K, 0, 0, 0, 0.22, 1.6, 5, 0x8ab0c8); K.pop();
        const p = W(K, x, 9.7, -4.5); bus.push(p); cable(K, tips[i < 3 ? 0 : 1][i % 3], p, 0.6, 0.05, C.copper);
      }
      link(bus[2], bus[3], 0.45, { duty: 0.7, bow: 0.3 }); link(bus[0], bus[1], 0.3, { duty: 0.6, bow: 0.2 });
      light(W(K, 0, 5, 2), 13, 0x7090ff, 0.8); light(W(K, 0, 14, -4), 12, 0xff8a30, 0.8);
      // exhaust fans in the wall
      for (const s of [-3.8, 3.8]) {
        const fz = -(R_WALL - R_BAY - 4) + 0.6;
        K.push(s, 15.5, fz, 0, PI / 2); set(K, C.steelD); K.lathe(0, -0.6, 0, [[3.3, 0], [3.3, 1.2], [2.9, 1.3], [2.8, 0.2, 0.5]], 24);
        glow(K, 0xff8a30, 0.35); K.lathe(0, 0.25, 0, [[2.8, 0], [0, 0, 2]], 20); K.pop();
        spin.add(W(K, s, 15.5, fz + 0.3), face(a), 0, 2.2 * Math.sign(s), (k) => rotor(k, 2.75, 7, C.steel, 0.25));
      }
      K.pop();
    } else if (b.kind === 'tanks') {
      mount(K, a, R_BAY + 4);
      set(K, C.concrete, M.matte, 'plaster'); K.box(0, 0.4, -2, span + 1, 0.8, 9, { b: 0.1 });
      hazard(K, C.yellow, 0.7); K.box(0, 0.45, 2.52, span + 1, 0.5, 0.06, { b: 0 });
      const tops = [];
      [[-4.3, -1.5, 7], [0, -3, 9.5], [4.3, -1.5, 7]].forEach(([x, z, h], i) => { K.push(x, 0.8, z); tops.push(capacitor(K, 1.8, h, i * 0.3 + b.i * 0.1, i === 1 ? C.arc : 0x50e0d0)); K.pop(); });
      link(tops[0], tops[1], 0.45, { duty: 0.8 }); link(tops[1], tops[2], 0.45, { duty: 0.8 });
      for (const t of tops) fx.halo(t, 2.4, C.arc, 0.3, 0.5);
      light(W(K, 0, 5, 3), 13, 0x40c0ff, 0.9);
      pipe(K, [[-7, 3, -5.5], [-3, 3.4, -5.8], [3, 3.4, -5.8], [7, 3, -5.5]], 0.5, C.olive);
      pipe(K, [[-6.5, 0.8, 0.5], [-6.8, 6, -1], [-6.8, 13, -5], [-6.8, 20, -6.5]], 0.4, C.copper);
      steam(W(K, 6.5, 1, 1), 6, 1.2);
      set(K, C.steelD); K.cyl(6.5, 0.8, 1, 0.5, 0.4, 0.8, 10);
      K.push(-3, 0.8, 1.6); consoleDesk(K, D, dec.screen, 2.6); K.pop();
      K.pop();
    } else if (b.kind === 'gate') {
      mount(K, a, R_BAY + 5);
      set(K, C.concrete, M.matte, 'plaster'); K.extrude([[-9, 0], [9, 0], [9, 10], [6, 13], [-6, 13], [-9, 10]], -8, 0, { b: 0.3, smooth: 1.1 });
      set(K, C.olive, M.camo); for (const s of [-1, 1]) K.extrude([[0.05, 0], [4.5, 0], [4.5, 6.5], [3, 8], [0.05, 8]].map(([x, y]) => [x * s, y]), 0, 0.4, { b: 0.1, back: false });
      hazard(K, C.yellow, 1); for (const s of [-1, 1]) { K.beam([s * 5, 0, 0.3], [s * 5, 6.7, 0.3], 0.8, 0.9, { up: [0, 0, 1], b: 0.05 }); K.beam([s * 5.1, 6.6, 0.3], [s * 3.2, 8.5, 0.3], 0.8, 0.9, { up: [0, 0, 1], b: 0.05 }); }
      K.box(0, 8.5, 0.3, 6.8, 0.9, 0.8, { b: 0.05 });
      for (const s of [-1, 1]) { D.put(K, dec.star, s * 2.25, 4, 0.42, 2.6, 2.6); const bp = beacon(K, s * 6.8, 9.2, 0.4, 2, s * 0.25, C.amber); fx.halo(bp, 3, C.amber, 0.35); light(W(K, s * 6.8, 7, 3), 12, C.amber, 0.8); }
      set(K, C.iron); K.box(0, 10.8, 0.2, 11, 1.9, 0.5, { b: 0.08 }); D.put(K, dec.sign, 0, 10.8, 0.47, 10.6, 1.52, 1.5);
      chase(K, C.amber, 0.8); K.box(0, 4, 0.42, 0.1, 8, 0.05, { b: 0 });
      for (const s of [-1, 1]) { K.push(s * 7, 0, 3.5, s * -0.3); sandbags(K, 4, 3); K.pop(); ammo(K, s * 8.5, 0, 1.5, 2, 1.1, 1.1, 0.2); drumBarrel(K, s * 6, 0, 1.2, C.olive); }
      K.pop();
    }
  }

  // ---------- pillars, floodlights and the ring of coils ----------
  bays.forEach((b, i) => {
    const a = b.a0, prev = bays[(i + bays.length - 1) % bays.length];
    // wall pier
    mount(K, a, R_WALL - 0.8);
    set(K, C.steelD, M.panel, 0, 1.2); K.box(0, Y_WALL / 2, 0, 2.4, Y_WALL, 2.4, { b: 0.15, ao: 0.3 });
    set(K, C.steel); K.box(0, Y_WALL / 2, 1.25, 1.0, Y_WALL, 0.3, { b: 0.05 });
    chase(K, C.arc, 0.7, i * 0.1); K.box(0, 12, 1.42, 0.25, 14, 0.06, { b: 0 });
    K.pop();
    if (b.kind === 'hero' || prev.kind === 'hero') return;
    // floodlight mast with a coil in front
    mount(K, a, R_BAY + 1.5);
    set(K, C.steelL); truss(K, [0, 0, -1], [0, 15, -1], 1.2, 1.2, 10, 0.1);
    K.push(0, 15.6, -0.6, 0, 0.45); const fp = floodBank(K, 3, 2, 1.25); K.pop();
    fx.halo(fp, 5, C.lamp, 0.35, 0.05, 0.4);
    shafts.push({ a: fp, b: P(a, 13, -1), w0: 1.6, w1: 6, i: 0.8 });
    if (lamps.length < 8) lamps.push({ p: fp, r: 2.2, c: C.lamp, k: 0.7 });
    K.pop();
    mount(KN, a, 24.6);
    const T = tesla(KN, 6.2, { ph: i * 0.13 }); KN.pop();
    crackle(T, 4, 0.8, 0.9); coils.push({ T, a });
    if (i % 2) sparks(T.tip, 8, 0.8);
  });
  for (let i = 0; i < coils.length - 1; i++) if (coils[i + 1].a - coils[i].a < 0.75 && i % 2 === 0) link(coils[i].T.top, coils[i + 1].T.top, 0.5, { duty: 0.6, bow: 1.2 });

  // low perimeter barrier, open in front of the generator
  for (const b of bays) {
    if (b.kind === 'hero') continue;
    const n = 8, a0 = b.a0 + 0.09, arc = b.w - 0.18;
    set(KN, C.concrete, M.matte, 'plaster'); ringWall(KN, [[R_EDGE, 0, 0.7], [R_EDGE + 0.15, 0.35], [R_EDGE + 0.3, 1.0], [R_EDGE + 0.7, 1.0], [R_EDGE + 0.85, 0.35], [R_EDGE + 1, 0, 0.7]], a0, arc, n);
    hazard(KN, C.yellow, 0.5); ringWall(KN, [[R_EDGE + 0.17, 0.5], [R_EDGE + 0.26, 0.9]], a0, arc, n);
    chase(KN, C.arc, 0.6, b.i * 0.17); ringWall(KN, [[R_EDGE + 0.4, 1.02], [R_EDGE + 0.6, 1.02]], a0, arc, n);
    for (const e of [a0, a0 + arc]) { mount(KN, e, R_EDGE + 0.5); set(KN, C.steelD); KN.box(0, 0.7, 0, 0.8, 1.4, 1.3, { b: 0.08 }); beacon(KN, 0, 1.4, 0, 1.2, e, C.amber); KN.pop(); }
  }

  // ---------- shell ----------
  const NS = 60, hb = bays[0], S0 = hb.a0 + hb.w, SA = TAU - hb.w;
  set(KR, 0x46506a, M.ribs); ringWall(KR, [[R_WALL, 0, 0.6], [R_WALL, 11]], S0, SA, NS);
  set(KR, C.steelD, M.panel, 0, 1.4); ringWall(KR, [[R_WALL, 10.5], [R_WALL - 0.8, 10.8], [R_WALL - 0.8, 11.6], [R_WALL, 11.8]], S0, SA, NS);
  ringWall(KR, [[R_WALL, 19.5], [R_WALL - 1, 19.8], [R_WALL - 1, Y_WALL + 0.5]], S0, SA, NS);
  for (const b of bays) {
    if (b.kind === 'hero') continue;
    const solid = b.kind === 'works' || b.kind === 'gate';
    if (solid) { set(KR, 0x46506a, M.ribs); ringWall(KR, [[R_WALL, 11], [R_WALL, Y_WALL]], b.a0, b.w, 8); }
    else G.grid(10, 2, (u, v) => P(b.a0 + u * b.w, R_WALL + 0.2, lerp(11.5, 20, v)), b.w * R_WALL, 8.5, [2.2, 2.8], 1.2);
    // service pipes and caged lamps along the lower wall
    if (b.kind !== 'stand') {
      for (const [y, c, r] of [[9.3, C.copper, 0.3], [8.5, C.olive, 0.4]]) { const pts = []; for (let i = 0; i <= 8; i++) pts.push(P(b.a0 + (b.w * i) / 8, R_WALL - 0.8, y)); gloss(KR, c); KR.tube(pts, r, 6); }
    }
  }
  // roof
  const roof = (t) => [lerp(R_WALL - 1, 12, t), lerp(Y_WALL + 0.5, Y_ROOF, Math.sin(t * PI * 0.5))];
  set(KR, 0x3a4460, M.ribs); ringWall(KR, [0, 0.25, 0.5, 0.75, 1].map(roof), S0, SA, NS);
  ringWall(KR, [0.5, 0.75, 1].map(roof), hb.a0, hb.w, 12);
  for (const e of [hb.a0, S0]) { // gable walls closing the raised bay
    const pts = [0, 0.25, 0.5].map((t) => roof(t)); KR.push(0, 0, 0, -e);
    set(KR, 0x3e4862, M.ribs); KR.extrude([[pts[0][0] + 8, pts[0][1]], ...pts, [pts[2][0], 34.5], [pts[0][0] + 8, 34.5]], -0.4, 0.4, { b: 0 }); KR.pop();
  }
  { const [r, y] = roof(0.5); set(KR, 0x3e4862, M.ribs); KR.lathe(0, 0, 0, [[r, y], [r, 34.5]], 12, { a0: hb.a0, arc: hb.w });
    set(KR, C.yellow, M.gloss); KR.lathe(0, 0, 0, [[r + 0.3, y - 0.6], [r + 0.3, y + 0.6]], 12, { a0: hb.a0, arc: hb.w }); }
  G.grid(32, 1, (u, v) => P(u * TAU, 12 * v, Y_ROOF + 0.5), 24, 4, [2, 2], 1.2);
  for (let i = 0; i < 20; i++) {
    const a = HERO + ((i + 0.5) / 20) * TAU;
    if (Math.abs(Math.atan2(Math.sin(a - HERO), Math.cos(a - HERO))) < hb.w / 2) continue;
    set(KR, i % 2 ? C.steel : 0xb08a30);
    const lo = (t) => { const [r, y] = roof(t); return P(a, r, y - 0.3); }, hi = (t) => { const [r, y] = roof(t); return P(a, r - 0.5, y - 2.2 + t); };
    for (let k = 0; k < 6; k++) {
      const t0 = k / 6, t1 = (k + 1) / 6;
      KR.beam(lo(t0), lo(t1), 0.4, 0.4, { b: 0 }); KR.beam(hi(t0), hi(t1), 0.35, 0.35, { b: 0 }); KR.beam(lo(t0), hi(t1), 0.18, 0.18, { b: 0 }); KR.beam(hi(t0), lo(t0), 0.18, 0.18, { b: 0 });
    }
    // hanging work lamps
    const [lx, ly, lz] = hi(0.3);
    set(KR, C.iron); KR.rod([lx, ly, lz], [lx, ly - 2, lz], 0.05, 0.05, 4);
    gloss(KR, C.olive); KR.lathe(lx, ly - 2.6, lz, [[1.0, 0], [0.5, 0.5], [0.2, 0.7]], 10);
    glow(KR, C.amber, 1.4); KR.ball(lx, ly - 2.6, lz, 0.5, 0.25, 0.5, 8, 4);
    fx.halo([lx, ly - 2.9, lz], 3, C.amber, 0.35, 0.05);
  }
  for (const t of [0.45, 1]) { const [r, y] = roof(t); set(KR, C.steelD); KR.lathe(0, y - 1.4, 0, [[r, 0.5], [r - 0.6, 0.5], [r - 0.6, -0.5], [r, -0.5], [r, 0.5]], 48); }
  { const [r, y] = roof(0.45); chase(KR, C.arc, 0.8); KR.lathe(0, y - 1.4, 0, [[r - 0.63, 0.15], [r - 0.63, -0.15]], 48); }
  // lighting ring over the court
  set(KR, C.iron); KR.lathe(0, 19, 0, [[13.4, 0.4], [12.8, 0.4], [12.8, -0.4], [13.4, -0.4], [13.4, 0.4]], 48);
  hazard(KR, C.yellow, 0.8); KR.lathe(0, 18.75, 0, [[12.78, 0.5], [12.78, 0]], 48);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    if (i % 2 === 0) { set(KR, C.iron); KR.rod(P(a, 13, 19.3), P(a, 12, Y_ROOF - 1.5), 0.06, 0.06, 4); }
    mount(KR, a, 13, 18.2); KR.push(0, 0, 0, 0, 0.9); const fp = floodBank(KR, 2, 1, 1.1); KR.pop(); KR.pop();
    fx.halo(fp, 2.6, C.lamp, 0.3, 0.05);
  }

  // ambient motes
  for (let i = 0; i < count(160, 50); i++) fx.mote(P(rnd(0, TAU), rnd(10, 30), rnd(0, 8)), rnd(0.04, 0.08), i % 4 ? 0x80c8ff : 0xffc070, 1.6, [rnd(-1, 1), 5, rnd(-1, 1)], 0.07);

  // ---------- assemble ----------
  const sp = bakeSpill(spill, 52);
  const mo = { excite: ex, spill: sp, env: [[0.05, 0.06, 0.14], [0.62, 0.72, 1.0]], amb: 1.15, rim: 0.18, fall: [18, 34, 0.6] };
  const mat = archMat('power', mo);
  S.add(powerFloor(56, ex, sp, lamps));
  S.add(kitMesh(KN, mat, { cast: true, name: 'power-ring' }), kitMesh(K, mat, { name: 'power-bays', receive: false }), kitMesh(KH, mat, { name: 'power-core', receive: false }), kitMesh(KR, mat, { name: 'power-shell', receive: false }));
  S.add(spin.build(archMat('power', { ...mo, spin: true })), G.build(ex), D.build(0.85), ban.build('bolt', 0xf4bc22, 0xffe27a, 0.2));
  S.add(crowd(seats, ex, { teams: [[0x6f7a44, 0x8a8a58, 0xb8a878], [0xf0b830, 0x3a4460, 0xf0e8d8], [0x4a6ab0, 0xe8e8e8, 0x2c3c6a], [0xe8782a, 0xf0c040, 0x5a6070]], acc: [0xffd23a, 0x58c8ff, 0xffe27a, 0x8aa0ff], modes: [0.4, 0.05, 0.3, 0.25] }));
  S.add(arcs.build(ex), fx.build(ex), makeShafts(shafts, [1, 0.92, 0.8], 0.16));

  A.focus = new THREE.Vector3(...P(HERO, 31, 7));
  A.camLimit = 20.5;
  A.floorAt = () => 0;
  A.vfxLook = { calm: 0.12, dimK: 0.75 };
  A.intro = {
    pos: [view(8, 9, -9), view(0, 8, 6), view(-8, 5, 13), [8.5, 2.8, 11]],
    look: [view(32, 10, 0), view(28, 8, 0), [-3, 2, -8], [-0.5, 1.3, -1.5]],
  };
  return true;
}
