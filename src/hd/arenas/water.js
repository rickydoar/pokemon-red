import * as THREE from 'three';
import { createIndoorLight } from '../light.js';
import { createNature } from '../nature.js';
import { QUALITY, shader } from '../shared.js';
import { rng, smooth, clamp, damp } from '../../core.js';
import { Kit, C, S, FX, set, gold, glow, gloss, mix, mul, aquaMat, kitMesh, seg } from './water/mat.js';
import { createPool, bakeField } from './water/pool.js';
import { WaterFX, glassBuf, glassMesh, Buf, PREMUL } from './water/fx.js';
import { createCrowd } from './water/crowd.js';
import { arenaFloor } from './water/floor.js';
import { column, shell, emblem, palm, lotus, lilyPad, Cloth, signMesh, dropPts, starPts, curve } from './water/props.js';

// Cerulean Gym stadium: a sunlit glass-domed rotunda around a lagoon.
const TAU = Math.PI * 2;
const WY = -0.12;          // water level, kept high so low cameras still see it
const FLOOR = 15.3;        // walkable disc
const A0 = Math.atan2(-60, -24); // bearing of the grand cascade
const BAYS = 12, BAY = TAU / BAYS;
const R_STAND = 29, ROWS = 6, ROW_D = 1.45, ROW_H = 0.85, Y_STAND = 2.6;
const R_BACK = R_STAND + ROWS * ROW_D, Y_BACK = Y_STAND + ROWS * ROW_H;
const R_WALL = R_BACK + 1.2, Y_WALL = 13.5, DOME_H = 15;

const P = (a, r, y = 0) => [Math.cos(a) * r, y, Math.sin(a) * r];
const face = (a) => Math.atan2(-Math.cos(a), -Math.sin(a)); // local +Z toward the center
// local frame at (a, r): x across, z toward center
const L = (a, r, x, y, z) => { const c = Math.cos(a), s = Math.sin(a); return [c * (r - z) - s * x, y, s * (r - z) + c * x]; };

export function build(A) {
  const Sc = A.scene, R = rng(2027), rnd = (a, b) => a + (b - a) * R();
  const sunDir = new THREE.Vector3(0.55, 0.72, 0.42).normalize();
  A.light = createIndoorLight(Sc, {
    sunDir, sunColor: 0xfff0d6, sunPower: 2.5, ambSky: [0.46, 0.54, 0.72], ambGround: [0.30, 0.46, 0.56],
    zenith: 0x2a7ae0, horizon: 0xc4e8fa, fog: 0xb4dcf4, fogDensity: 0.003, background: 0xb4dcf4,
    far: 80, wind: 0.5, grade: 0.9, bloom: 1.15, charFill: [0.06, 0.07, 0.09],
  });

  const K = new Kit(11), K2 = new Kit(12), fx = new WaterFX(9), cloth = new Cloth(), G = glassBuf();
  const plants = [], add = (kind, [x, y, z], s, variant = 0, tint) => plants.push({ kind, x, y, z, s, r: R() * TAU, variant, tint });
  const seats = [];

  // ---------- floor rim ----------
  set(K, C.ivory);
  K.lathe(0, 0, 0, [[FLOOR + 0.5, -1, 0.7], [FLOOR + 0.5, -0.2], [FLOOR + 0.35, -0.06], [FLOOR - 0.02, -0.005]], 128);
  glow(K, 0x40c8f0); K.lathe(0, 0, 0, [[FLOOR + 0.52, -0.2], [FLOOR + 0.47, -0.14]], 128);

  const isFall = (i) => i === 0 || i === 6 || i === 3 || i === 9;

  // ---------- stands ----------
  for (let i = 0; i < BAYS; i++) {
    const a = A0 + i * BAY;
    if (isFall(i)) { cascade(i === 0 || i === 6 ? 1 : 0.62, a, i === 0); continue; }
    const a0 = a - BAY / 2, n = 10;
    // front wall with wave frieze
    set(K, C.blue, S.wave); K.lathe(0, 0, 0, [[R_STAND, Y_STAND - 0.2], [R_STAND, -1]], n, { a0, arc: BAY });
    set(K, C.ivory); K.lathe(0, 0, 0, [[R_STAND + 0.5, Y_STAND + 0.5], [R_STAND - 0.2, Y_STAND + 0.5], [R_STAND - 0.25, Y_STAND + 0.35], [R_STAND - 0.1, Y_STAND + 0.25], [R_STAND - 0.1, Y_STAND - 0.25, 0.8], [R_STAND, Y_STAND - 0.25, 0.7]], n, { a0, arc: BAY });
    gold(K); K.lathe(0, 0, 0, [[R_STAND - 0.13, Y_STAND + 0.12], [R_STAND - 0.13, Y_STAND - 0.02]], n, { a0, arc: BAY });
    glow(K, 0x40c8f0); K.lathe(0, 0, 0, [[R_STAND - 0.05, 0.35], [R_STAND - 0.05, 0.2]], n, { a0, arc: BAY });
    for (let j = 0; j < ROWS; j++) {
      const r = R_STAND + 0.5 + j * ROW_D, y = Y_STAND + j * ROW_H;
      set(K, j % 2 ? 0x5a7cac : 0x4c6ea0);
      K.lathe(0, 0, 0, [[r + ROW_D, y, 0.75], [r, y, 1], [r, y - ROW_H, 0.7]].slice(0, j ? 3 : 2), n, { a0, arc: BAY });
      const cnt = Math.floor((BAY * r - 2.4) / (0.95 / Math.min(1, 0.45 + QUALITY.k * 0.55)));
      for (let k = 0; k < cnt; k++) {
        if (R() < 0.1) continue;
        const t = a0 + (1.2 + ((k + 0.5 + rnd(-0.15, 0.15)) / cnt) * (BAY * r - 2.4)) / r;
        seats.push([...P(t, r + 0.6, y), face(t)]);
      }
    }
    set(K, C.ivory); K.lathe(0, 0, 0, [[R_WALL, Y_BACK], [R_STAND + 0.5 + ROWS * ROW_D, Y_BACK], [R_STAND + 0.5 + ROWS * ROW_D, Y_BACK - ROW_H, 0.7]], n, { a0, arc: BAY });
    // side cheeks where stands meet a cascade
    for (const sd of [-1, 1]) if (isFall((i + sd + BAYS) % BAYS)) {
      const e = a + sd * BAY / 2;
      K.push(0, 0, 0, -e);
      set(K, C.ivory, S.stone);
      K.extrude([[R_STAND - 0.2, -1], [R_WALL, -1], [R_WALL, Y_BACK + 0.6], [R_STAND + ROWS * ROW_D, Y_BACK + 0.6], [R_STAND - 0.2, Y_STAND + 0.9]], -0.4, 0.4, { b: 0.08 });
      K.pop();
    }
    // spouts in the front wall
    for (const o of [-0.25, 0.25]) {
      const t = a + o * BAY, [x, , z] = P(t, R_STAND);
      K.push(x, 1.5, z, face(t)); gold(K); K.torus(0, 0, 0.05, 0.32, 0.1, 12, 5); set(K, 0x163a70); K.ball(0, 0, 0, 0.28, 0.28, 0.1, 8, 4); K.pop();
      fx.jet(P(t, R_STAND - 0.1, 1.5), P(t, R_STAND - 2.2, WY), 0.5, 0.17, { drops: 6, churn: 1.6 });
    }
    // bunting across the bay
    cloth.bunting(K, P(a - BAY / 2, R_BACK - 0.3, 12.3), P(a + BAY / 2, R_BACK - 0.3, 12.3), 1.6, 16, 0.75);
  }

  function cascade(k, a, hero) {
    const big = k === 1, r0 = R_STAND + 1.5, W = 11 * k, top = big ? 8.2 : 6.8, mid = big ? 2.8 : 2.4;
    const c = Math.cos(a), s = Math.sin(a), dx = -c, dz = -s;
    K.push(c * r0, 0, s * r0, face(a));
    const half = R_STAND * Math.tan(BAY / 2) + 0.3;
    // back mass
    set(K, 0x2a64b0, S.stone); K.box(0, top / 2 - 1.5, -8.6, half * 2 + 3, top - 1, 2, { b: 0.1, ao: 0.3 });
    // upper basin and lower basin
    const zb = -5.5, zl = -1.2;
    set(K, C.ivory, S.stone);
    K.box(0, (top + mid) / 2, zb - 0.6, W + 1.2, top - mid, 1.4, { b: 0.1, ao: 0.35 });
    set(K, C.navy, S.tile); K.box(0, (top + mid) / 2, zb + 0.12, W, top - mid, 0.1, { b: 0 });
    K.box(0, mid / 2 - 0.5, zl + 0.02, W + 2, mid + 1, 0.1, { b: 0 });
    set(K, C.ivory, S.stone); K.box(0, mid / 2 - 0.5, (zl + zb) / 2 - 0.5, W + 3.4, mid + 1, zl - zb + 1, { b: 0.1, ao: 0.35 });
    set(K, 0x58c8e8, 0, FX.gloss); K.box(0, mid + 0.02, (zl + zb) / 2, W + 2.4, 0.06, zl - zb, { b: 0 });
    for (const [y, z, w] of [[top, zb, W], [mid, zl, W + 2]]) {
      set(K, C.pearl); K.box(0, y + 0.05, z - 0.1, w + 0.6, 0.4, 1.0, { b: 0.12 });
      gold(K); K.box(0, y - 0.25, z + 0.2, w + 0.8, 0.16, 0.5, { b: 0.05 });
    }
    // flanking pylons
    for (const sd of [-1, 1]) {
      const px = sd * (W / 2 + 1.5 * k + 0.3);
      set(K, C.ivory, S.stone); K.box(px, top / 2, zb - 0.3, 2.2 * k + 0.4, top + 3, 2.4, { b: 0.12, ao: 0.3 });
      set(K, C.pearl); K.box(px, top + 1.6, zb - 0.3, 2.8 * k + 0.4, 0.6, 3, { b: 0.12 });
      gold(K); K.lathe(px, top + 1.9, zb - 0.3, [[0.9 * k + 0.2, 0], [0.5 * k, 0.4], [1.0 * k, 1.0], [0.8 * k, 1.05]], 12);
      glow(K, 0x70d8ff); K.ball(px, top + 1.9 + 1.5 * k + 0.2, zb - 0.3, 0.75 * k + 0.1, 0.75 * k + 0.1, 0.75 * k + 0.1, 14, 10);
      set(K, C.ivory, S.stone); K.box(sd * (W / 2 + 2.1), mid / 2 + 0.3, zl - 0.6, 1.8, mid + 2.6, 2.2, { b: 0.12, ao: 0.3 });
      set(K, C.pearl); K.box(sd * (W / 2 + 2.1), mid + 1.7, zl - 0.6, 2.2, 0.4, 2.6, { b: 0.1 });
      // terraces filling the gap to the stands
      const gx = sd * ((W / 2 + 3 + half) / 2), gw = Math.max(1, half - W / 2 - 3);
      set(K, C.ivory, S.stone); K.box(gx, 1.5, -3.5, gw + 0.4, 5, 5, { b: 0.1, ao: 0.3 });
      set(K, 0x4f9a48); K.box(gx, 4.02, -3.5, gw, 0.1, 4.6, { b: 0 });
    }
    // crest: giant scallop and Cascade emblem
    if (big) {
      K.push(0, top + 0.2, zb - 0.9, 0, -0.15); shell(K, 7.2, { ribs: 11, span: 3.3, depth: 1.0, c1: 0xffe6d6, c2: 0xf08a8c }); K.pop();
      set(K, C.pearl); K.box(0, top + 0.3, zb - 1.4, W + 2, 1.2, 1.2, { b: 0.15 });
      K.push(0, top + 3.1, zb + 0.3); emblem(K, 3.4); K.pop();
      gold(K); K.torus(0, top + 2.9, zb + 0.1, 2.5, 0.14, 40, 6);
    } else {
      K.push(0, top + 0.1, zb - 0.9, 0, -0.15); shell(K, 5, { ribs: 9, span: 3.2, depth: 0.8, c1: 0xfff0d8, c2: 0xf0a070 }); K.pop();
      set(K, C.pearl); K.box(0, top + 0.2, zb - 1.4, W + 1, 1, 1.2, { b: 0.12 });
      K.push(0, top + 2.4, zb + 0.2); gloss(K, 0xf2b84a); K.extrude(starPts(1.9, 0.48), -0.3, 0.3, { b: 0.15 });
      glow(K, 0xff4060); K.ball(0, 0, 0.35, 0.55, 0.55, 0.3, 10, 6); K.pop();
    }
    K.pop();
    const at = (x, y, z) => L(a, r0, x, y, z);
    const [ux, , uz] = at(0, 0, zb + 0.4), [lx, , lz] = at(0, 0, zl + 0.4);
    fx.fall(ux, top + 0.2, uz, dx, dz, W, mid, { reach: 1.8 * k + 0.3, scale: 1.1 * k + 0.2, mist: 12, drops: 30 });
    fx.fall(lx, mid + 0.2, lz, dx, dz, W + 2, WY, { reach: 1.3, scale: 1.1 * k + 0.2, mist: 12, drops: 36, churn: 5 });
    for (const sd of [-1, 1]) {
      const px = sd * (W / 2 + 1.5 * k + 0.3);
      fx.halo(...at(px, top + 2.1 + 1.5 * k, zb - 0.3), 3 * k + 0.5, 2, 0.8);
      cloth.banner(...at(px, top + 0.6, zb + 1.0), face(a), 1.7 * k + 0.3, 3.4 * k + 0.8, C.blue);
      const gx = sd * ((W / 2 + 3 + half) / 2);
      if (big) { palm(K, ...at(sd * (W / 2 + 2.1), mid + 1.8, zl - 0.6), 5.5, 0.18); }
      else add('blossom', at(gx, 4, -3.5), 0.95, 0);
      for (let j = 0; j < 3; j++) add('bush', at(gx + rnd(-0.8, 0.8) * (big ? 0.5 : 2), 4, -1.8 - j * 1.3), rnd(1.1, 1.5), 0);
      // arcing jets in front
      for (let j = 0; j < 2; j++) fx.jet(at(sd * (W / 2 + 2.2), WY, 1.5 + j * 1.5), at(sd * (W / 2 - 1.5 + j * 1.5), WY, 5.5 + j), (3.6 - j * 1.0) * (0.6 + k * 0.4), 0.18, { ph: j * 0.8, amt: 0.6, drops: 8 });
    }
    if (big) fx.halo(...at(0, top + 3, zb + 1.2), 4.5, 2, 0.5);
    if (hero) rainbow(at(0, 1.5, 3.5), face(a), 8.5);
  }

  function rainbow(p, ry, r) {
    const g = new THREE.RingGeometry(r * 0.78, r, 48, 1, 0.12, Math.PI - 0.24);
    const m = new THREE.Mesh(g, shader({
      ...PREMUL, side: THREE.DoubleSide, uniforms: { uR: { value: r } },
      vertexShader: 'varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform float uR; varying vec2 vP; void main(){ float t=(length(vP)/uR-.78)/.22; float an=atan(vP.y,vP.x);
        vec3 c=clamp(abs(fract(t*.8+vec3(1.,.667,.333)+.75)*6.-3.)-1.,0.,1.);
        float k=sin(clamp(t,0.,1.)*3.1416)*smoothstep(.15,.9,an)*smoothstep(3.,2.2,an);
        gl_FragColor=vec4(c*k*.13*(1.-uDim),0.); }`,
    }));
    m.position.set(...p); m.rotation.y = ry; m.renderOrder = 5; m.userData.noReflect = true; Sc.add(m);
  }

  // ---------- fountains in the lagoon ----------
  const isles = [];
  for (let i = 0; i < BAYS; i++) {
    const a = A0 + (i + 0.5) * BAY, r = 25.3, [x, , z] = P(a, r);
    if (i % 3 === 1) {
      // planted islet with a cherry tree
      isles.push([x, z, 2.6]);
      set(K, C.ivory); K.lathe(x, -1, z, [[2.7, 0, 0.7], [2.6, 1.3], [2.7, 1.4], [2.65, 1.6], [2.3, 1.6], [2.25, 1.45, 0.7]], seg(28, 16));
      gold(K); K.lathe(x, 0, z, [[2.66, 0.15], [2.66, 0.28]], seg(28, 16));
      set(K, 0x5aa048); K.lathe(x, 0.45, z, [[2.3, 0], [1.4, 0.3], [0, 0.4]], 16);
      add('blossom', [x, 0.7, z], 0.85, 1);
      for (let j = 0; j < 4; j++) { const t = j * 1.57 + i; add('bush', [x + Math.cos(t) * 1.5, 0.6, z + Math.sin(t) * 1.5], 0.8, 0); add('flowers', [x + Math.cos(t + 0.8) * 1.7, 0.65, z + Math.sin(t + 0.8) * 1.7], 1.3, 0, 2); }
      for (let j = 0; j < fx.n(14); j++) fx.petal(x + rnd(-3, 3), rnd(5, 7), z + rnd(-3, 3), 0.09, 6);
      continue;
    }
    isles.push([x, z, 1.9]);
    set(K, C.ivory);
    K.lathe(x, -1, z, [[1.9, 0, 0.7], [1.9, 1.35], [2.0, 1.45], [1.95, 1.6], [1.7, 1.6], [1.65, 1.4, 0.7]], seg(24, 14));
    set(K, C.blue, S.tile); K.lathe(x, -0.2, z, [[1.92, 0], [1.92, 0.5]], seg(24, 14));
    set(K, 0x58c8e8, 0, FX.gloss); K.lathe(x, 0.5, z, [[1.68, 0], [0, 0]], 16);
    set(K, C.pearl);
    K.lathe(x, 0.4, z, [[0.6, 0, 0.8], [0.35, 0.5], [0.3, 1.3], [0.7, 1.6, 0.85], [1.35, 2.0], [1.4, 2.15], [1.25, 2.15]], seg(20, 12));
    K.lathe(x, 2.4, z, [[0.25, 0, 0.8], [0.2, 0.9], [0.75, 1.3], [0.8, 1.42], [0.7, 1.42]], 14);
    set(K, 0x58c8e8, 0, FX.gloss); K.lathe(x, 2.5, z, [[1.3, 0], [0, 0]], 14); K.lathe(x, 3.78, z, [[0.72, 0], [0, 0]], 10);
    gold(K); K.lathe(x, 2.3, z, [[1.3, 0], [1.43, 0.12], [1.42, 0.2]], seg(20, 12));
    fx.curtain(x, 2.55, z, 1.4, 0.5, { reach: 0.22, churn: 0, scale: 0.5 });
    fx.curtain(x, 3.82, z, 0.8, 2.5, { reach: 0.3, churn: 0, scale: 0.4, seg: 18 });
    fx.plume(x, 3.8, z, 3.2, 0.16, { ph: i * 0.9, amt: 0.8, churn: 0, drops: 18, mist: 0 });
    for (let j = 0; j < 4; j++) { const t = a + j * 1.5708 + 0.78; fx.jet([x + Math.cos(t) * 3.6, WY, z + Math.sin(t) * 3.6], [x + Math.cos(t) * 1.1, 0.5, z + Math.sin(t) * 1.1], 2.2, 0.12, { ph: i * 0.9 + j, amt: 0.7, drops: 3, churn: 0.8 }); }
  }
  // dancing jets along the front of the stands
  for (let i = 0; i < BAYS; i++) {
    if (isFall(i)) continue;
    for (let j = -2; j <= 2; j++) { const t = A0 + (i + j * 0.11) * BAY, [x, , z] = P(t, 27); fx.plume(x, WY, z, 3.6 - Math.abs(j) * 0.6, 0.24, { ph: (i * 5 + j) * 0.5, amt: 1, drops: 8, mist: 1, churn: 1.3 }); }
  }
  // lilies near the islets
  for (const [x, z, r] of isles) for (let j = 0; j < 5; j++) {
    const t = rnd(0, TAU), d = r + rnd(0.8, 2.2), px = x + Math.cos(t) * d, pz = z + Math.sin(t) * d;
    if (Math.hypot(px, pz) > 28.3) continue;
    lilyPad(K2, px, WY + 0.03, pz, rnd(0.35, 0.6));
    if (j % 2 === 0) lotus(K2, px, WY + 0.06, pz, 0.4);
  }

  // ---------- colonnade, clerestory and dome ----------
  for (let i = 0; i < BAYS; i++) {
    const e = A0 + (i + 0.5) * BAY, [x, , z] = P(e, R_BACK + 0.2);
    set(K, C.ivory, S.stone); K.rbox(x, Y_BACK / 2, z, 2.2, Y_BACK + 1, 2.2, 0, face(e), 0, { b: 0.1 });
    column(K, x, Y_BACK, z, 0.75, Y_WALL - Y_BACK);
    const a = A0 + i * BAY;
    if (!isFall(i)) {
      // hanging banner between columns is skipped; hang one on each column face
      cloth.banner(...P(e, R_BACK - 0.9, Y_WALL - 1.2), face(e), 2.0, 5.2, i % 2 ? C.coral : C.blue);
    }
    // glazed bay with an arched head
    const wdt = 2 * R_WALL * Math.sin(BAY / 2);
    G.grid(8, 4, (u, v) => { const t = a + (u - 0.5) * BAY; return { position: P(t, R_WALL, Y_BACK - 0.5 + v * (Y_WALL - Y_BACK + 0.5)), aUv: [u * wdt, v * (Y_WALL - Y_BACK)], aG: [1 / 2.6, 1 / 2.2, 1, 0.025] }; });
    // arch under the cornice
    const pts = []; for (let j = 0; j <= 14; j++) { const u = j / 14; pts.push(P(a + (u - 0.5) * BAY * 0.94, R_WALL - 0.5, Y_BACK + 2.2 + Math.sin(u * Math.PI) * 3.2)); }
    set(K, C.pearl); K.tube(pts, 0.35, 6);
    if (i === 2 || i === 8 || i === 4 || i === 10) {
      const sm = signMesh(11, 2.06); const [sx, sy, sz] = P(a, R_WALL - 1.6, 10.6); sm.position.set(sx, sy, sz); sm.rotation.y = face(a); Sc.add(sm);
      K.push(sx, sy, sz, face(a)); gold(K); K.box(0, 0, -0.15, 11.5, 2.5, 0.25, { b: 0.08 }); K.pop();
    }
  }
  const NS = seg(96, 64);
  set(K, C.ivory); K.lathe(0, 0, 0, [[R_WALL + 0.5, Y_WALL + 1.4], [R_WALL - 1.6, Y_WALL + 1.4], [R_WALL - 1.8, Y_WALL + 1.1], [R_WALL - 1.6, Y_WALL + 0.2], [R_WALL - 1.3, Y_WALL - 0.2, 0.85], [R_WALL + 0.5, Y_WALL - 0.2, 0.8]], NS);
  set(K, C.blue, S.wave); K.lathe(0, 0, 0, [[R_WALL - 1.75, Y_WALL + 1.05], [R_WALL - 1.68, Y_WALL + 0.25]].map(([r, y]) => [r - 0.08, y]), NS);
  const dome = (t, v, inset = 0) => { const th = v * Math.PI * 0.5 * 0.86, r = (R_WALL - 1) * Math.cos(th) - inset; return P(t, r, Y_WALL + 1.3 + DOME_H * Math.sin(th)); };
  G.grid(NS, 10, (u, v) => ({ position: dome(u * TAU, v), aUv: [u * 72, v * 8], aG: [1, 1, 1.05, 0.03] }));
  for (let i = 0; i < 24; i++) {
    const t = A0 + (i / 2 + 0.5) * BAY, pts = []; for (let j = 0; j <= 10; j++) pts.push(dome(t, j / 10, 0.3));
    set(K2, C.pearl); K2.tube(pts, (q) => (i % 2 ? 0.28 : 0.5) * (1 - q * 0.4), 6);
  }
  for (const v of [0.3, 0.62, 1]) { const [x, y] = dome(0, v, 0.3); (v === 1 ? gold(K2) : set(K2, C.pearl)); K2.lathe(0, y, 0, [[x, 0.4], [x - 0.4, 0.3], [x - 0.4, -0.3], [x, -0.4], [x, 0.4]], 64); }
  // oculus and chandelier ring
  const [ox, oy] = dome(0, 1);
  G.grid(32, 1, (u, v) => ({ position: P(u * TAU, ox * (1 - v * 0.98), oy + 0.2 + v * 1.5), aUv: [u * 24, v * 2], aG: [1, 1, 1.6, 0.03] }));
  gold(K2); K2.lathe(0, 21, 0, [[9, 0.25], [8.7, 0.25], [8.7, -0.25], [9, -0.25], [9, 0.25]], 64);
  for (let i = 0; i < 12; i++) {
    const t = (i / 12) * TAU, [x, , z] = P(t, 8.85);
    if (i % 3 === 0) { gold(K2); K2.rod([x, 21, z], P(t, ox, oy), 0.06, 0.06, 4); }
    gold(K2); K2.rod([x, 21, z], [x, 19.6 - (i % 2), z], 0.04, 0.04, 3);
    glow(K2, i % 2 ? 0x70d8ff : C.warm); K2.ball(x, 19.3 - (i % 2), z, 0.4, 0.5, 0.4, 10, 8);
    fx.halo(x, 19.3 - (i % 2), z, 2.2, i % 2 ? 2 : 1, 0.7);
  }

  // ---------- light shafts and sparkles ----------
  const beam = (x, z, w, k) => { const b = [x, -1, z], len = 34; fx.shaft([x + sunDir.x * len, -1 + sunDir.y * len, z + sunDir.z * len], b, w * 0.6, w, k); };
  for (const [x, z, w, k] of [[-16, -14, 4, 1], [-6, -22, 3, 0.9], [-22, 2, 3.5, 0.9], [8, -20, 3, 0.8], [-14, 16, 3.5, 0.8], [18, 10, 3, 0.7], [20, -8, 3, 0.7], [2, 22, 3, 0.7], [-3, -6, 5, 0.45]]) beam(x, z, w, k);
  for (let i = 0; i < fx.n(160); i++) { const t = rnd(0, TAU), r = rnd(11, 28); fx.star(...P(t, r, 0.15), rnd(0.25, 0.5)); }
  for (let i = 0; i < fx.n(50); i++) { const t = rnd(0, TAU), r = rnd(24, 34); fx.star(...P(t, r, rnd(3, 14)), rnd(0.4, 0.8), i % 3 ? 0 : 1); }
  for (let i = 0; i < fx.n(120); i++) { const t = rnd(0, TAU), r = rnd(8, 28); fx.mote(...P(t, r, rnd(0, 6)), rnd(0.06, 0.12), 6); }
  for (let i = 0; i < fx.n(36); i++) { const t = rnd(0, TAU), r = rnd(17, 27); fx.mote(...P(t, r, 0), rnd(0.12, 0.28), 9, 5); }

  // ---------- water ----------
  const field = bakeField(-32, -32, 64, 64, 192, (x, z, o) => {
    const r = Math.hypot(x, z); let d = Math.min(r - FLOOR - 0.5, R_STAND - r);
    for (const [ix, iz, ir] of isles) d = Math.min(d, Math.hypot(x - ix, z - iz) - ir);
    o[0] = d; o[1] = 0.5 + 2.6 * smooth(0, 5, d); o[2] = fx.churnAt(x, z);
    o[3] = 0.5 * (1 - smooth(0, 1.6, Math.abs(r - FLOOR - 1.2))) * (0.5 + 0.5 * Math.cos(Math.atan2(z, x) * 24));
  });
  let excite = 0, floor;
  const pool = createPool({
    key: 'arena', y: WY, field, scale: 1.3, reflMax: 0.62, reflMin: 0.08, sparkle: 0.09, absorb: 0.6, caustic: 0.9, wave: 0.14, ripScale: 1.5,
    geo: new THREE.RingGeometry(FLOOR, 40, 96, 1).rotateX(-Math.PI / 2),
    bed: `vec3 bedCol(vec2 p, float d, float px){ float r=length(p), a=atan(p.y,p.x);
      float s=abs(fract(a/6.2832*48.)-.5); vec3 c=mix(vec3(.62,.86,.9),vec3(.2,.5,.8),step(.36,s)*.7);
      c=mix(c,vec3(.1,.3,.65),step(abs(r-21.5-(sin(a*16.))*.8),.5)*.8);
      return c*(1.-.2*tileLine(p,.6,px)); }`,
    remap: (x, z) => {
      floor.u.uPulse.value.set(x, z, 0, 1);
      const r = Math.hypot(x, z); if (r > FLOOR + 2) return [x, z];
      const a = r < 0.5 ? A0 : Math.atan2(z, x) + (z > 0 ? 0 : 0); const t = Math.abs(x) < 0.5 ? A0 + (z > 0 ? Math.PI * 0.75 : 0) : a;
      return [Math.cos(t) * 19.5, Math.sin(t) * 19.5];
    },
    onRipple: (x, z, s) => { excite = Math.min(1, excite + 0.35 * s); },
  });
  // keep the remap from double-firing the pulse at the remapped point
  floor = arenaFloor(FLOOR, 10.2, [[-7.5, -9.4, 2.3], [-4.5, 11.9, 2.3]], pool.uniforms.uRefl.value ? { uRefl: pool.uniforms.uRefl, uReflMat: pool.uniforms.uReflMat, uReflOn: pool.uniforms.uReflOn } : null);
  Sc.add(floor.mesh, pool.object);

  // ---------- assemble ----------
    const mat = aquaMat('arena', { caus: [WY, 9, 1.5, 7] });
  Sc.add(kitMesh(K, mat, { name: 'aqua-stadium' }), kitMesh(K2, mat, { cast: false, receive: false, name: 'aqua-dome' }));
  Sc.add(glassMesh(G, { gain: 1.05, outside: 1 }));
  Sc.add(cloth.build(0.35));
  const crowd = createCrowd(seats, fx.excite, 1.3); Sc.add(crowd);
  const nature = createNature(plants, { arena: true }); Sc.add(nature.object);
  Sc.add(fx.build({ shaft: 0.4, mist: 0.3, gain: 1.0 }));

  A.water = pool;
  A.waterDist = (x, z) => FLOOR + 0.5 - Math.hypot(x, z);
  A.floorAt = () => WY;
  A.camLimit = 22;
  A.dust = 0xcdeeff;
  A.focus = new THREE.Vector3(...P(A0, 33, 8));
  A.intro = {
    pos: [P(A0 + 0.9, 13, 11), P(A0 + 1.7, 18, 8), P(A0 + 2.45, 16.5, 4.6), [8.5, 2.8, 11]],
    look: [P(A0, 30, 8.5), P(A0 + 0.2, 20, 5), [-3, 1.8, -7], [-0.5, 1.3, -1.5]],
  };
  A.updaters.push((dt, t, cam) => {
    dt = dt > 0 ? dt : 0;
    pool.update(dt, t); nature.update(dt, t, cam);
    excite = damp(excite, 0, 0.5, dt); fx.excite.value = excite;
    floor.u.uPulse.value.z = Math.min(9, floor.u.uPulse.value.z + dt);
  });
  return true;
}
