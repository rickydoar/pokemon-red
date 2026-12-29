import * as THREE from 'three';
import { rng, clamp, lerp } from '../../../core.js';
import { createIndoorLight } from '../../light.js';
import { toon } from '../../shared.js';
import { Kit, C, KIND, Q, surf, addMesh, boulder, column, cluster, crag, cliff, crystals, emblem, pillar, brazier, archRing, archWall, archPts, oct } from './geo.js';
import { makeField, stoneMat } from './stone.js';
import { makeFlames, makeHalos, makeSparks, makeShafts } from './fx.js';
import { Banners } from './cloth.js';
import { hallFloor } from './floor.js';

// Pewter Gym: a monumental stone hall. The walkable floor keeps the classic 18 x 26 footprint;
// the architecture extends beyond it. Trainer at (2.5, 1.8), Brock at (0, -9.5).

const WX = 11.5, NZ = -16, SZ = 24, H = 14;
const DAIS = { x: 0, z: -10.2, r: 3.4, h: 0.45, run: 1.3 };
const ROCKS = [0x9a9494, 0xa89c90, 0x8a8a98, 0xa09890];

function signTexture(text) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 160;
  const g = c.getContext('2d');
  g.fillStyle = '#2e2c3a'; g.fillRect(0, 0, 1024, 160);
  g.strokeStyle = '#d8a448'; g.lineWidth = 8; g.strokeRect(10, 10, 1004, 140);
  g.font = '900 92px "Rockwell", "Roboto Slab", "Georgia", "Noto Serif", "DejaVu Serif", serif';
  if ('letterSpacing' in g) g.letterSpacing = '14px';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#120e14'; g.fillText(text, 518, 90, 900);
  const gr = g.createLinearGradient(0, 40, 0, 125); gr.addColorStop(0, '#fff0b8'); gr.addColorStop(1, '#e0a040');
  g.fillStyle = gr; g.fillText(text, 514, 85, 900);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export function buildHall(A) {
  const S = A.scene, R = rng(74), rnd = (a, b) => a + R() * (b - a);
  const sunDir = new THREE.Vector3(0.45, 0.8, 0.4).normalize();
  A.light = createIndoorLight(S, {
    far: 50, background: 0x15131c, sunDir, sunColor: 0xffe2bc, sunPower: 2.5, ambSky: [0.40, 0.42, 0.60], ambGround: [0.36, 0.29, 0.28],
    fog: 0x2a2638, fogDensity: 0.008, wind: 0.35, charFill: [0.14, 0.13, 0.15], bloom: 1.2, vignette: 0.12, grade: 0.8,
  });
  const K = new Kit(31), W = new Kit(32), B = new Banners();
  const flames = [], fires = [], halos = [];
  const fire = (x, y, z, s = 0.8, h = 1.3, solid = true) => {
    const f = brazier(K, x, y, z, s, h); flames.push(f);
    fires.push({ x, y: f.y, z, r: 6 * s, i: 0.7 });
    halos.push({ x, y: f.y + 0.9 * s, z, r: 2.6 * s, c: [0.4, 0.16, 0.04], push: 1 * s });
    if (solid) A.circ(x, z, 0.6 * s + 0.1);
  };

  // ---- shell
  const depth = SZ - NZ, mz = (SZ + NZ) / 2;
  for (const s of [-1, 1]) {
    surf(W, C.stoneCool, KIND.brick); W.box(s * (WX + 0.5), H / 2, mz, 1, H, depth + 2, { b: 0, ao: 0.4 });
    surf(W, C.slate); W.box(s * (WX - 0.15), 0.6, mz, 0.4, 1.2, depth, { b: 0.06 });
    surf(W, C.stoneLight); W.box(s * (WX - 0.3), 9.6, mz, 0.8, 0.6, depth, { b: 0.08 });
    surf(W, C.slate); W.box(s * (WX - 0.4), H - 0.4, mz, 1.2, 0.8, depth, { b: 0.08 });
  }
  surf(W, C.stoneCool, KIND.brick); W.box(0, H / 2, NZ - 0.5, WX * 2 + 2, H, 1, { b: 0, ao: 0.4 });
  surf(W, C.stoneLight); W.box(0, 9.6, NZ + 0.3, WX * 2, 0.6, 0.8, { b: 0.08 });
  // upper wall so the view never runs off the top
  surf(W, C.slateDark, KIND.brick); W.box(0, H + 8, NZ - 0.6, WX * 2 + 30, 16, 1, { b: 0 });
  for (const s of [-1, 1]) { surf(W, C.slateDark, KIND.brick); W.box(s * (WX + 0.6), H + 8, mz, 1, 16, depth + 2, { b: 0 }); }
  // south threshold, kept low for the camera
  for (const s of [-1, 1]) {
    surf(W, C.slate, KIND.brick); W.box(s * 7, 0.2, 13.6, 9.6, 0.4, 0.7, { b: 0.06 });
    surf(W, C.stone); W.box(s * 7, 0.45, 13.6, 9.7, 0.12, 0.85, { b: 0.04 });
    surf(W, C.stone); W.box(s * 2.4, 0.45, 13.6, 0.8, 0.9, 1.0, { b: 0.08 });
    surf(W, C.gold, KIND.metal); W.ball(s * 2.4, 1.05, 13.6, 0.2, 0.2, 0.2, 8, 6);
  }
  surf(W, 0x1c1a26); for (const s of [-1, 1]) W.box(s * 22, -0.3, 0, 20, 0.5, 60, { b: 0 });
  surf(W, C.red, KIND.plain); W.box(0, 0.02, 12.3, 3, 0.04, 1.3, { b: 0.01 });
  surf(W, C.gold, KIND.metal); W.box(0, 0.03, 11.7, 3, 0.04, 0.08, { b: 0 });

  // ---- colonnade and side bays
  const bays = [-12, -6, 0, 6, 12, 18];
  for (const s of [-1, 1]) {
    bays.forEach((z, i) => {
      const x = s * 9.4;
      pillar(K, x, 0, z, 0.9, 10.2);
      
      if (i < 5) {
        // engaged arch between this pillar and the next
        const zc = z + 3;
        W.push(s * (WX - 0.05), 0, zc, -s * Math.PI / 2);
        surf(W, C.stone, KIND.brick); archWall(W, 6, 9.3, 3.6, 7.2, -0.1, 0.5, 0.06);
        surf(W, 0x4a4658); W.extrude(archPts(3.7, 7.3), -0.05, 0.02, { b: 0, back: false });
        archRing(W, 0, 5.4, 0.55, 1.8, 0.5, 0.4, { n: 9 });
        for (const e of [-1, 1]) { surf(W, C.stoneLight); W.box(e * 2.05, 2.7, 0.55, 0.5, 5.4, 0.4, { b: 0.05, ao: 0.3 }); }
        // clerestory window
        W.push(0, 10.2, 0);
        surf(W, 0xffd8a0, KIND.glow); W.k = 0.7; W.extrude(archPts(1.4, 2.1), 0, 0.05, { b: 0, back: false });
        surf(W, C.slate); W.box(0, 1.05, 0.08, 0.1, 2.1, 0.1, { b: 0 }); W.box(0, 1.0, 0.08, 1.4, 0.1, 0.1, { b: 0 });
        W.pop();
        // carved relief in the niche
        emblem(W, 0, 4.2, 0.08, 0.9, { face: 0x8a8898, rim: C.bronze });
        W.pop();
        // banner on a bracket, angled toward the entrance
        if (i < 4) {
          const bx = s * 8.1, bz = z + 1.2;
          surf(K, C.iron, KIND.metal); K.rod([x, 7.4, z], [bx, 7.4, bz], 0.06, 0.06, 6); K.rod([bx, 7.4, bz], [bx, 7.0, bz], 0.04, 0.04, 4);
          B.hang(K, bx, 7.0, bz, -s * 0.75, 1.4, 3.3, i % 2 ? C.teal : C.red, 0, 0.5);
        }
      }
    });
  }

  // ---- leader's dais
  const { x: dx, z: dz, r: dr, h: dh, run } = DAIS;
  const octR = (x, z) => { const ax = Math.abs(x - dx), az = Math.abs(z - dz); return Math.max(ax, az, (ax + az) * 0.7071); };
  A.ground = (x, z) => dh * clamp((dr + run - octR(x, z)) / run, 0, 1);
  const steps = 3, k8 = 1 / Math.cos(Math.PI / 8);
  for (let i = 0; i < steps; i++) {
    const r = (dr + run * (1 - (i + 0.5) / steps)) * k8, y = (dh / steps) * (i + 1);
    surf(W, i === steps - 1 ? C.stoneLight : i % 2 ? C.stone : C.stoneWarm);
    W.lathe(dx, 0, dz, [[r, 0, 0.75], [r, y - 0.03], [r - 0.04, y], [0, y]], 8, { a0: Math.PI / 8, crease: 0.9 });
  }
  const inlay = (r, y, col, kind = KIND.cut) => { surf(W, col, kind); W.lathe(dx, y, dz, [[r * k8, 0], [0, 0]], 8, { a0: Math.PI / 8 }); };
  inlay(dr - 0.25, dh + 0.005, C.gold, KIND.metal); inlay(dr - 0.4, dh + 0.01, C.slate);
  inlay(1.7, dh + 0.015, C.gold, KIND.metal); inlay(1.58, dh + 0.02, 0x8a8896); inlay(0.9, dh + 0.025, 0xb8b4c0);

  // ---- apse behind the leader
  W.push(0, 0, NZ);
  surf(W, C.stoneWarm, KIND.brick); archWall(W, 12, 12.5, 7, 10.5, 0, 1.6, 0.1);
  surf(W, 0x3a3850); W.extrude(archPts(7.2, 10.6), 0, 0.1, { b: 0, back: false });
  archRing(W, 0, 7, 1.7, 3.5, 0.9, 0.7, { n: 13, col: C.stoneLight, key: C.gold });
  for (const s of [-1, 1]) {
    surf(W, C.stoneLight); W.box(s * 3.95, 3.5, 1.7, 0.9, 7, 0.7, { b: 0.08, ao: 0.3 });
    pillar(K, s * 5.6, 0, NZ + 2.4, 0.8, 11);
    B.hang(K, s * 5.6, 9.4, NZ + 3.4, 0, 1.7, 5.2, C.red, 0, 0.3);
  }
  surf(W, C.stoneLight); W.box(0, 11.6, 1.6, 13.6, 0.8, 3.6, { b: 0.1 });
  // radiating sunburst and the great badge
  const EY = 5.9;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    surf(W, i % 2 ? C.bronze : C.gold, KIND.metal); W.push(0, EY, 0.15, 0, 0, a);
    W.extrude([[1.5, -0.28], [i % 2 ? 2.6 : 3.2, 0], [1.5, 0.28]], 0, 0.15, { b: 0.04, back: false }); W.pop();
  }
  surf(W, 0xffa040, KIND.glow); W.k = 0.8; W.extrude(oct(2.15, EY), 0.3, 0.35, { b: 0, back: false });
  emblem(W, 0, EY, 0.45, 1.75, { face: 0xc0bcc8 });
  // altar plinth
  surf(W, C.slate); W.box(0, 0.6, 1.2, 5.8, 1.2, 1.8, { b: 0.1 });
  surf(W, C.stoneLight); W.box(0, 1.3, 1.2, 6.1, 0.25, 2.0, { b: 0.06 });
  surf(W, C.stone); W.box(0, 2.0, 1.1, 5.2, 1.2, 1.3, { b: 0.1 });
  surf(W, C.stoneLight); W.box(0, 2.7, 1.1, 5.5, 0.25, 1.6, { b: 0.06 });
  for (const s of [-1, 1]) crystals(W, s * 2.2, 2.8, 1.0, 0.6, 0xffa040, 4);
  W.pop();
  A.rect(0, -13.6, 7, 1.2);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.7, 0.73), toon({ map: signTexture('PEWTER GYM'), key: 'rk-sign', outc: 'outgoingLight = max(outgoingLight, diffuseColor.rgb*.85);' }));
  sign.position.set(0, 2.05, NZ + 1.95); S.add(sign);
  surf(W, C.slateDark); W.box(0, 2.05, NZ + 1.8, 4.9, 0.95, 0.25, { b: 0.05 });
  halos.push({ x: 0, y: EY, z: NZ + 1, r: 4.5, c: [0.3, 0.16, 0.05], push: 1.5 });

  // raw rock bursting through the corners of the apse
  for (const s of [-1, 1]) {
    crag(W, s * 9.4, -0.5, NZ + 1.2, 2.8, 13, ROCKS[0], { n: 4 });
    crag(W, s * 7.8, -0.5, NZ + 2.8, 1.5, 5.5, ROCKS[2], { n: 3 });
    crystals(W, s * 7.4, 0.2, NZ + 4, 1.3, 0xffa040, 6);
    A.circ(s * 7.6, -12, 1.6);
    fire(s * 4.9, 0, -11.6, 1.15, 1.1);
  }
  cliff(W, (u) => ({ x: lerp(-24, 24, u), z: NZ - 1.5, nx: 0, nz: 1, h: 14 + 6 * Math.sin(u * 9) }), { len: 48, y0: 8, col: ROCKS[2], col2: ROCKS[0], depth: 1.6, seed: 5, cap: 4 });

  // ---- boulder beds along the aisle
  const bed = (x, z, r, h) => {
    surf(W, 0x6a5c58); W.lathe(x, 0, z, [[r * 1.7, 0], [r * 1.6, 0.06], [0, 0.08]], 12);
    const col = ROCKS[Math.floor(R() * 4)];
    cluster(K, x, 0, z, r, h, col, 3);
    if (h > 1.7) column(K, x + Math.sign(x) * r * 0.7, -0.3, z - r * 0.8, r * 0.55, h * 1.7, ROCKS[2], { detail: 0.6, rz: -Math.sign(x) * 0.08 });
    A.circ(x, z, r * 1.25);
    for (let i = 0; i < 6 * Q; i++) { const a = R() * 6.28, d = r * rnd(1.2, 1.6); boulder(W, x + Math.cos(a) * d, 0, z + Math.sin(a) * d, rnd(0.1, 0.22), rnd(0.12, 0.25), ROCKS[i % 4]); }
  };
  bed(-6.6, 8.8, 0.9, 1.2); bed(6.8, 9.2, 0.8, 1.0);
  bed(-6.6, 3.4, 1.2, 2.0); bed(6.9, 3.8, 1.1, 1.8);
  bed(-6.7, -2.8, 1.3, 2.6); bed(6.8, -2.4, 1.3, 2.3);
  bed(-7.0, -8.6, 1.0, 2.2); bed(7.0, -8.4, 1.0, 2.4);
  // standing stones flanking the approach to the dais
  for (const s of [-1, 1]) {
    column(K, s * 4.8, -0.3, -4.4, 0.55, 3.2, ROCKS[1], { detail: 0.6, flat: 0.7, ry: 0.3 * s });
    A.circ(s * 4.8, -4.4, 0.6);
    crystals(K, s * 8.2, 0, 0.4, 0.9, 0xffa040, 5); A.circ(s * 8.2, 0.4, 0.6);
    crystals(K, s * 8.3, 0, 6.6, 0.7, 0x58c0d8, 5); A.circ(s * 8.3, 6.6, 0.5);
  }
  for (const z of [10.8, 6.0, -1.0]) for (const s of [-1, 1]) fire(s * 3.8, 0, z, 0.7, 1.3);
  A.inside = (x, z) => Math.abs(x) < 8.5 && z < 12.5 && z > -12.4;

  // ---- light
  const beams = [], shafts = [];
  const beam = (x, z, w, i) => { const L = 16, a = [x + sunDir.x * L, sunDir.y * L, z + sunDir.z * L], b = [x, -0.3, z]; beams.push({ a, b, w }); shafts.push({ a, b, w0: w * 0.6, w1: w, i }); };
  beam(0, -9.5, 2.6, 1); beam(-1.5, 0, 2, 0.8); beam(0.5, 7, 2, 0.8);
  const pools = [{ x: 0, z: -9.5, r: 5, core: 0.5 }, { x: 0, z: 1, r: 6, core: 0.4, i: 0.8 }, { x: 0, z: 8.5, r: 5, core: 0.4, i: 0.8 }];
  const F = makeField({ fires, pools, beams, half: 20, shade: [0.45, 6, 14, 0.7], yRange: 10, fireH: 3.2, wobble: 2,
    haze: [14, 0.02, 14, 0.3], hazeCol: [0.12, 0.11, 0.2], beamCol: [0.25, 0.19, 0.12] });
  const mat = stoneMat(F, { brick: [1.6, 0.8], scale: 1, rockScale: 12 });
  const floor = hallFloor(F, WX * 2, depth); floor.position.z = mz; S.add(floor);
  addMesh(S, W, mat, false, true); addMesh(S, K, mat, true, true);
  S.add(B.build(F), makeFlames(flames, F), makeHalos(halos, F), makeSparks(flames, { per: 8, rise: 4, size: 0.05 }), makeShafts(shafts, [1, 0.75, 0.45], 0.36));
  const motes = Array.from({ length: 30 }, () => ({ x: rnd(-8, 8), y: rnd(0, 5), z: rnd(-13, 12), s: 1 }));
  S.add(makeSparks(motes, { per: 3, rise: 4, col: [1.4, 1.0, 0.6], size: 0.035, speed: 0.07, spread: 3, drift: 1 }));

  A.cam = { pitch: 0.34, dist: 11.5, minPitch: 0.22, maxYaw: 0.3, maxDist: 14 };
  return true;
}
