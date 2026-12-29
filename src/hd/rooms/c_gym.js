import * as THREE from 'three';
import { createIndoorLight } from '../light.js';
import { createNature } from '../nature.js';
import { rng, smooth } from '../../core.js';
import { Kit, C, S, FX, set, gold, glow, gloss, aquaMat, kitMesh, seg } from '../arenas/water/mat.js';
import { createPool, bakeField } from '../arenas/water/pool.js';
import { WaterFX, glassBuf, glassMesh } from '../arenas/water/fx.js';
import { sdBox, smin, contours, rim, deckMesh } from '../arenas/water/deck.js';
import { column, shell, emblem, palm, planter, lotus, lilyPad, ring, lampPost, Cloth, signMesh, archFrame, archPts, curve, starPts } from '../arenas/water/props.js';

// Cerulean Gym: a sunlit bathhouse hall with a winding marble causeway over a turquoise pool.
const Y = 0.32, WY = 0;
const HX = 11.5, Z0 = -15.5, Z1 = 15, WH = 8.5; // hall half width, north and south walls, wall height

// Same route as the original layout: [x, z, w, d].
const PLATS = [[0, 11.5, 8.4, 9], [-3, 5.2, 3.2, 5], [-1, 2, 8.4, 3.4], [2, -1.4, 3.2, 5], [0, -4.5, 8.4, 3.4], [0, -6.4, 3.6, 3]];
function deck(x, z) {
  let d = Math.hypot(x, z + 9.8) - 4.3;
  for (const [px, pz, w, h] of PLATS) d = smin(d, sdBox(x, z, px, pz, w / 2, h / 2, 0.7), 0.8);
  return d;
}

export function build(A) {
  const Sc = A.scene, R = rng(31), rnd = (a, b) => a + (b - a) * R();
  const sunDir = new THREE.Vector3(-0.5, 0.78, 0.38).normalize();
  A.light = createIndoorLight(Sc, {
    sunDir, sunColor: 0xfff0d8, sunPower: 2.3, ambSky: [0.50, 0.57, 0.72], ambGround: [0.32, 0.48, 0.58],
    zenith: 0x2a7ae0, horizon: 0xc4e8fa, fog: 0xc0e4f6, fogDensity: 0.004, background: 0x9cc8e4, far: 50, wind: 0.4, grade: 0.85, bloom: 1.1,
  });
  const K = new Kit(21), fx = new WaterFX(4), cloth = new Cloth(), G = glassBuf();
  const plants = [], add = (kind, x, y, z, s, variant = 0, tint) => plants.push({ kind, x, y, z, s, r: R() * 6.28, variant, tint });
  const solids = []; // [x,z,r] standing in the pool

  // ---------- causeway ----------
  const loops = contours((x, z) => Math.max(deck(x, z), z - 16), -7, -15, 7, 17, 0.15);
  for (const l of loops) {
    set(K, C.blue, S.tile); rim(K, deck, l, [[0.12, -0.6, 0.7], [0.12, 0.16]]);
    glow(K, 0x40c8f0); rim(K, deck, l, [[0.13, 0.06], [0.13, 0.11]]);
    set(K, C.pearl); rim(K, deck, l, [[0.12, 0.16, 0.8], [0.2, 0.2, 0.9], [0.2, Y - 0.05], [0.15, Y], [-0.05, Y]]);
  }

  // ---------- hall walls ----------
  // A wall run in local space: x along the wall, +z into the room.
  const wall = (cx, cz, ry, len, bays, skipMid) => {
    const c = Math.cos(ry), s = Math.sin(ry), W = (x, y, z) => [cx + c * x + s * z, y, cz - s * x + c * z];
    K.push(cx, 0, cz, ry);
    const bw = len / bays;
    set(K, C.blue, S.wave); K.box(0, 0.5, 0.1, len, 2.2, 0.3, { b: 0 });
    set(K, C.pearl); K.box(0, 1.7, 0.2, len, 0.25, 0.5, { b: 0.06 });
    gold(K); K.box(0, 1.5, 0.27, len, 0.08, 0.06, { b: 0 });
    set(K, 0xd8e8ee, S.stone); K.box(0, (WH + 1.8) / 2, -0.3, len, WH - 1.8, 0.4, { b: 0 });
    set(K, C.pearl); K.box(0, WH, 0.2, len + 1, 0.7, 1.2, { b: 0.1 });
    set(K, C.blue); K.box(0, WH, 0.81, len + 1, 0.25, 0.04, { b: 0 });
    for (let i = 0; i <= bays; i++) {
      const x = -len / 2 + i * bw;
      if (skipMid && Math.abs(x) < 9) continue;
      set(K, C.ivory); K.box(x, 0.6, 0.5, 1.1, 2.4, 1.1, { b: 0.06, ao: 0.3 });
      column(K, x, 1.8, 0.5, 0.36, WH - 2.1);
      if (i > 0 && i < bays && !(skipMid && Math.abs(x) < 6)) cloth.banner(...W(x, WH - 1.2, 1.0), ry, 1.1, 3.2, i % 2 ? C.blue : C.coral);
    }
    for (let i = 0; i < bays; i++) {
      const x = -len / 2 + (i + 0.5) * bw;
      if (skipMid && Math.abs(x) < 9) continue;
      const w = bw - 2.0, h = 5.2, y0 = 2.3;
      K.push(x, y0, 0);
      const pts = archPts(w, h, w / 2, 14);
      // glazing fan
      const ctr = G.v({ position: W(x, y0 + h * 0.4, -0.05), aUv: [x, h * 0.4], aG: [1.1, 0.9, 1, 0.035] });
      const ids = pts.map(([px, py]) => G.v({ position: W(x + px, y0 + py, -0.05), aUv: [x + px, py], aG: [1.1, 0.9, 1, 0.035] }));
      ids.forEach((id, k) => G.i.push(ctr, id, ids[(k + 1) % ids.length]));
      set(K, C.pearl); archFrame(K, w, h, 0.16, 0.02); K.box(0, -0.05, 0.15, w + 0.7, 0.22, 0.6, { b: 0.05 });
      gold(K); K.push(0, h + 0.15, 0.15); K.extrude(starPts(0.32), -0.05, 0.1, { b: 0.03 }); K.pop();
      K.pop();
      // wall spout
      if (i % 2 === 0) {
        K.push(x, 0.95, 0.28); gold(K); K.torus(0, 0, 0, 0.24, 0.07, 14, 5); set(K, 0x163a70); K.ball(0, 0, 0, 0.2, 0.2, 0.06, 8, 4); K.pop();
        fx.jet(W(x, 0.95, 0.3), W(x, WY, 1.7), 0.35, 0.08, { drops: 8, churn: 1.1 });
      } else { K.push(x, 0.95, 0.36); ring(K, 0.36, 0.11); K.pop(); }
    }
    K.pop();
  };
  wall(0, Z0, 0, HX * 2, 5, true);
  wall(-HX, (Z0 + Z1) / 2, Math.PI / 2, Z1 - Z0, 6);
  wall(HX, (Z0 + Z1) / 2, -Math.PI / 2, Z1 - Z0, 6);
  // low south parapet keeps the camera's view open
  set(K, C.ivory, S.stone); K.box(0, 0.2, Z1 + 0.5, HX * 2 + 1, 1.6, 1, { b: 0.08 });
  set(K, C.pearl); K.box(0, 1.05, Z1 + 0.5, HX * 2 + 1.2, 0.2, 1.2, { b: 0.05 });
  // entrance mat
  set(K, C.coral); K.box(0, Y + 0.01, 12.6, 2.8, 0.03, 1.3, { b: 0.01 });
  set(K, 0xfff0dc); K.box(0, Y + 0.02, 12.6, 2.4, 0.03, 0.9, { b: 0.01 });
  set(K, C.coral); K.box(0, Y + 0.03, 12.6, 2.1, 0.03, 0.6, { b: 0.01 });

  // ---------- Misty's backdrop: twin cascades and a great shell ----------
  const bz = Z0;
  set(K, 0x2a64b0, S.scale); K.push(0, 0, bz); K.extrude(archPts(9.5, 9.5, 4.75, 20), -0.2, 0.3, { b: 0.1, back: false });
  set(K, C.pearl); archFrame(K, 9.5, 9.5, 0.3, 0.35); gold(K); archFrame(K, 8.8, 9.15, 0.08, 0.35); K.pop();
  K.push(0, 0.9, bz + 1.4, 0, -0.1); shell(K, 4.4, { ribs: 11, span: 2.9, depth: 0.7, c1: 0xffe6d6, c2: 0xf08a8c }); K.pop();
  set(K, C.ivory, S.stone); K.box(0, 0.4, bz + 1.0, 5.4, 1.8, 1.6, { b: 0.08, ao: 0.3 });
  gold(K); K.box(0, 0.72, bz + 1.82, 4.9, 1.1, 0.06, { b: 0.02 });
  K.push(0, 6.7, bz + 0.9); emblem(K, 2.1); K.pop();
  gold(K); K.torus(0, 6.6, bz + 0.8, 1.55, 0.09, 36, 6);
  fx.halo(0, 6.5, bz + 1.6, 3, 2, 0.6);
  const sm = signMesh(4.6, 0.86); sm.position.set(0, 0.72, bz + 1.87); Sc.add(sm);
  for (const sd of [-1, 1]) {
    const x = sd * 7.4;
    set(K, C.ivory, S.stone); K.box(x, 2.6, bz + 0.5, 3.4, 6.4, 1.2, { b: 0.08, ao: 0.3 });
    set(K, C.navy, S.tile); K.box(x, 2.6, bz + 1.12, 2.6, 6, 0.06, { b: 0 });
    set(K, C.pearl); K.box(x, 5.8, bz + 0.8, 3.8, 0.5, 1.8, { b: 0.1 });
    gold(K); K.box(x, 5.5, bz + 1.3, 3.0, 0.14, 0.5, { b: 0.04 });
    fx.fall(x, 5.75, bz + 1.5, 0, 1, 2.6, WY, { reach: 1.1, scale: 0.55, mist: 8, drops: 24, churn: 4 });
    K.push(x, 6.0, bz + 0.8); gloss(K, 0xf2b84a); K.push(0, 0.9, 0); K.extrude(starPts(1.0, 0.48), -0.15, 0.15, { b: 0.08 }); glow(K, 0xff4060); K.ball(0, 0, 0.2, 0.3, 0.3, 0.18, 10, 6); K.pop(); K.pop();
  }

  // ---------- fountains and islets in the open water ----------
  const fountain = (x, z, k = 1) => {
    solids.push([x, z, 1.3 * k]);
    K.push(x, 0, z, 0, 0, 0, k);
    set(K, C.ivory); K.lathe(0, -0.5, 0, [[1.3, 0, 0.7], [1.3, 0.85], [1.38, 0.92], [1.33, 1.02], [1.15, 1.02], [1.1, 0.85, 0.7]], seg(24, 16));
    set(K, C.blue, S.mosaic); K.lathe(0, -0.1, 0, [[1.315, 0], [1.315, 0.4]], seg(24, 16));
    gloss(K, 0x58c8e8); K.lathe(0, 0.42, 0, [[1.12, 0], [0, 0]], 16); K.lathe(0, 1.62, 0, [[0.8, 0], [0, 0]], 14);
    set(K, C.pearl); K.lathe(0, 0.4, 0, [[0.4, 0, 0.8], [0.22, 0.3], [0.2, 0.8], [0.5, 1.0, 0.85], [0.85, 1.2], [0.88, 1.28], [0.78, 1.28]], 18);
    gold(K); K.lathe(0, 1.52, 0, [[0.8, 0], [0.9, 0.08], [0.9, 0.13]], 18);
    K.lathe(0, 1.6, 0, [[0.15, 0], [0.08, 0.3], [0.14, 0.4]], 8);
    K.pop();
    fx.curtain(x, 1.68 * k, z, 0.88 * k, 0.42 * k, { reach: 0.15 * k, churn: 0, scale: 0.35, seg: 24 });
    fx.plume(x, 1.95 * k, z, 1.3 * k, 0.08 * k, { ph: x, amt: 0.5, churn: 0, drops: 16, mist: 0 });
  };
  const islet = (x, z, r, tree) => {
    solids.push([x, z, r]);
    set(K, C.ivory); K.lathe(x, -0.5, z, [[r, 0, 0.7], [r, 0.95], [r + 0.08, 1.0], [r + 0.04, 1.12], [r - 0.2, 1.12], [r - 0.25, 1.0, 0.7]], seg(24, 16));
    gold(K); K.lathe(x, 0.25, z, [[r + 0.02, 0], [r + 0.02, 0.1]], seg(24, 16));
    set(K, 0x5aa048); K.lathe(x, 0.5, z, [[r - 0.2, 0], [r * 0.5, 0.2], [0, 0.25]], 14);
    if (tree === 'palm') palm(K, x, 0.7, z, 4.2, 0.15); else add('blossom', x, 0.7, z, 0.62, 0);
    for (let j = 0; j < 4; j++) { const t = j * 1.57 + x; add(j % 2 ? 'bush' : 'flowers', x + Math.cos(t) * r * 0.55, 0.6, z + Math.sin(t) * r * 0.55, j % 2 ? 0.6 : 1.1, 0, j % 2 ? undefined : 2); }
    if (tree !== 'palm') for (let j = 0; j < fx.n(12); j++) fx.petal(x + rnd(-2, 2), rnd(3.5, 4.5), z + rnd(-2, 2), 0.06, 4);
  };
  islet(-8.6, -8.6, 1.6, 'tree'); islet(8.6, -8.6, 1.6, 'tree');
  fountain(7.6, -2.5, 1.15); fountain(-8, -3.2, 1.0);
  islet(8, 5.5, 1.5, 'palm'); islet(-8.2, 6.8, 1.4, 'palm');
  // arcing jets in the pockets beside the causeway
  for (let j = 0; j < 3; j++) fx.jet([0.2 + j * 1.6, WY, 5.9], [1.4 + j * 1.6, WY, 4.9], 1.4, 0.09, { ph: j * 0.7, amt: 0.8, drops: 6, churn: 0.7 });
  for (let j = 0; j < 3; j++) fx.plume(-3.6 + j * 1.3, WY, -1.3, 1.3 + (j === 1 ? 0.6 : 0), 0.13, { ph: j * 0.8, amt: 1, drops: 10, mist: 1, churn: 0.8 });
  for (const sd of [-1, 1]) for (let j = 0; j < 3; j++) { const a = (sd > 0 ? 0.15 : Math.PI - 0.15) + sd * j * 0.28; fx.plume(Math.cos(a) * 5.4, WY, -9.8 + Math.sin(a) * 5.4, 1.5 - j * 0.25, 0.12, { ph: j, amt: 0.9, drops: 8, mist: 0, churn: 0.7 }); }

  // lamps and planters on little piers hugging the causeway, outside the walkable area
  const pier = (x, z, kind) => {
    solids.push([x, z, 0.5]);
    set(K, C.ivory); K.cyl(x, -0.5, z, 0.5, 0.5, 0.5 + Y + 0.1, 16, { b: 0.05, k0: 0.7 });
    if (kind) planter(K, x, Y + 0.1, z, 0.42);
    else { const p = lampPost(K, x, Y + 0.1, z, 1.5, 1); fx.halo(...p, 0.9, 1, 0.6); }
  };
  pier(-5.0, 7.6, 1); pier(5.0, 7.6, 1); pier(-5.3, 4.6, 0); pier(3.9, 2.2, 0); pier(4.3, -1.3, 0); pier(-4.9, -4.5, 0); pier(4.9, -4.5, 0);
  pier(-4.6, -12.6, 1); pier(4.6, -12.6, 1);

  // lilies
  let placed = 0;
  for (let i = 0; i < 400 && placed < 34; i++) {
    const x = rnd(-10.5, 10.5), z = rnd(-13, 13), d = deck(x, z);
    if (d < 0.9 || d > 4 || fx.churnAt(x, z) > 0.02 || solids.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + 0.6)) continue;
    if (Math.sin(x * 0.9 + z * 0.7) < 0.2) continue;
    lilyPad(K, x, WY + 0.03, z, rnd(0.25, 0.45)); if (placed % 3 === 0) lotus(K, x, WY + 0.06, z, 0.32); placed++;
  }
  // floating swim rings
  for (const [x, z, c] of [[5.6, 9.5, C.coral], [-6.8, 10.5, C.yellow], [6.2, 1.6, C.pink]]) { K.push(x, 0.06, z, 0, Math.PI / 2 + 0.08); ring(K, 0.5, 0.17, c); K.pop(); solids.push([x, z, 0.6]); }

  // bunting high over the north end only, clear of the camera
  cloth.bunting(K, [-9.2, 6.1, Z0 + 1.2], [-4.9, 6.4, Z0 + 0.6], 0.5, 9, 0.35);
  cloth.bunting(K, [4.9, 6.4, Z0 + 0.6], [9.2, 6.1, Z0 + 1.2], 0.5, 9, 0.35);

  for (let i = 0; i < 5; i++) { const x = -3 + (i % 2) * 5, z = -11 + i * 5; fx.shaft([x + sunDir.x * 16, sunDir.y * 16, z + sunDir.z * 16], [x, 0, z], 1.2, 2.2, 1); }
  for (let i = 0; i < fx.n(70); i++) { const x = rnd(-11, 11), z = rnd(-14, 13); if (deck(x, z) > 0.5) fx.star(x, 0.12, z, rnd(0.15, 0.3)); }
  for (let i = 0; i < fx.n(60); i++) fx.mote(rnd(-10, 10), rnd(0.3, 3), rnd(-13, 12), rnd(0.04, 0.08), 3);
  for (let i = 0; i < fx.n(20); i++) { const x = (i % 2 ? 1 : -1) * rnd(6, 10); fx.mote(x, 0, rnd(-12, 10), rnd(0.08, 0.16), 5, 5); }

  // ---------- pool ----------
  const field = bakeField(-12, -16, 24, 32, 256, (x, z, o) => {
    let d = Math.min(deck(x, z) - 0.12, HX - 0.25 - Math.abs(x), z - Z0 - 0.25, Z1 - z);
    for (const [a, b, r] of solids) d = Math.min(d, Math.hypot(x - a, z - b) - r);
    o[0] = d; o[1] = 0.45 + 1.5 * smooth(0, 3.5, d); o[2] = fx.churnAt(x, z);
    o[3] = 0.35 * (1 - smooth(0, 0.9, Math.abs(deck(x, z) - 0.6)));
  });
  const pool = createPool({
    key: 'gym', y: WY, field, scale: 0.7, reflMax: 0.55, reflMin: 0.05, sparkle: 0.06, absorb: 1.0, caustic: 0.9, wave: 0.12, ripScale: 0.6,
    geo: new THREE.PlaneGeometry(HX * 2, Z1 - Z0).rotateX(-Math.PI / 2).translate(0, 0, (Z0 + Z1) / 2),
    bed: `vec3 bedCol(vec2 p, float d, float px){
      vec3 c=vec3(.62,.86,.92);
      float lane=abs(fract(p.x/4.+.5)-.5)*4.;
      c=mix(c,vec3(.08,.28,.62),(1.-smoothstep(.18,.18+px+.02,lane))*step(abs(p.y),12.)*.75);
      float wv=abs(fract(p.y/6.+sin(p.x*.8)*.08)-.5)*6.;
      c=mix(c,vec3(.25,.6,.85),(1.-smoothstep(.5,.55+px,wv))*.5);
      return c*(1.-.22*tileLine(p,.4,px))*(.95+.1*hdHash(mod(floor(p/.4),97.))); }`,
  });
  Sc.add(pool.object);
  // skylight lattice drifting softly over the deck
  const light = `{ vec2 lp=vHdW.xz; float g=min(abs(fract(lp.x/5.+lp.y*.08)-.5)*5., abs(fract(lp.y/5.)-.5)*5.); outgoingLight-=reflectedLight.directDiffuse*(1.-smoothstep(.1,.6,g))*.35; }`;
  for (const l of loops) Sc.add(deckMesh(l, Y, field, [[0, -9.8, 2.8], [0, 9.6, 1.5]], light));

  Sc.add(kitMesh(K, aquaMat('gym', { caus: [WY, 4.5, 1.2, 4] }), { name: 'aqua-gym' }));
  Sc.add(glassMesh(G, { gain: 1.1, outside: 1 }));
  Sc.add(cloth.build(0.15));
  const nature = createNature(plants); Sc.add(nature.object);
  Sc.add(fx.build({ shaft: 0.1, mist: 0.3 }));

  // ---------- gameplay ----------
  A.ground = () => Y;
  A.inside = (x, z) => z < 12.75 && deck(x, z) < -0.35;
  A.cam = { pitch: 0.56, dist: 11.5, minPitch: 0.42, maxYaw: 0.45, maxDist: 15 };
  // src/nav.js sizes its grid from A.hd (half depth), which buildRoom() overwrites with `true`.
  // Keep the numeric half depth, which is still truthy, so pathfinding covers the whole causeway.
  const half = typeof A.hd === 'number' ? A.hd : 13;
  Object.defineProperty(A, 'hd', { configurable: true, enumerable: true, get: () => half, set: () => {} });
  A.water = pool;
  let idle = 2;
  A.updaters.push((dt, t, cam) => {
    pool.update(dt, t); nature.update(dt, t, cam);
    if ((idle -= dt > 0 ? dt : 0) < 0) { idle = rnd(1.5, 3.5); const x = rnd(-10, 10), z = rnd(-12, 12); if (deck(x, z) > 1) pool.ripple(x, z, 0.5); }
  });
  return true;
}
