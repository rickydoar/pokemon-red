import * as THREE from 'three';
import { mul, mix } from '../../../../../hd/town/kit.js';
import { wall, stoneWall, bush, chimney, gableRoof, PAL } from '../../../../../hd/town/parts.js';
import { railFence, woodpile, barrel, crate, hayBale } from '../../../../../hd/town/props.js';
import { makeSmoke } from '../../../../../hd/town/mat.js';
import { F, surfaceMat } from '../../../../../hd/rooms/cozy/mat.js';
import { GROUND, HP } from '../../../../../hd/rooms/cozy/room.js';
import { createNature } from '../../../../../hd/nature.js';
import { createTerrain } from '../../../../../hd/terrain.js';
import { createGrass } from '../../../../../hd/grass.js';
import { makeField } from '../../../../../hd/field.js';
import { QUALITY } from '../../../../../hd/shared.js';
import { smooth, fbm, rng } from '../../../../../core.js';

// The lodge shell: the cozy cutaway room, opened on the east into a passage and a storeroom.

export const LOOK = { floor: 0xb07a4c, wall: 0xcfa27a, wain: 0x5f7a58, trim: 0x6a4430, beam: 0x6e4630, outer: 0x9a6a44, roof: 0x8a6a3a, roof2: 0xa07c44 };
const BASE = [0xa89c8c, 0xb8aa98, 0x98908a];

/** Drops every triangle whose centroid passes `cut`. */
function trim(K, cut) {
  const P = K.P, I = K.I; let n = 0;
  for (let i = 0; i < K.ni; i += 3) {
    const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3;
    if (cut((P[a] + P[b] + P[c]) / 3, (P[a + 1] + P[b + 1] + P[c + 1]) / 3, (P[a + 2] + P[b + 2] + P[c + 2]) / 3)) continue;
    I[n++] = I[i]; I[n++] = I[i + 1]; I[n++] = I[i + 2];
  }
  K.ni = n;
}

function planks(K, x0, x1, z0, z1, col) {
  K.mat(mul(col, 0.45), 'wood'); K.face([[x0, -0.02, z1], [x1, -0.02, z1], [x1, -0.02, z0], [x0, -0.02, z0]], [0, 1, 0]);
  const n = Math.max(1, Math.round((z1 - z0) / (QUALITY.low ? 0.6 : 0.4))), w = (z1 - z0) / n;
  for (let i = 0; i < n; i++) {
    let a = x0; const z = z0 + (i + 0.5) * w;
    while (a < x1 - 0.01) {
      let l = K.rnd(1.2, 3.2); if (x1 - a - l < 0.8) l = x1 - a;
      K.mat(K.vary(col, 0.1, 0.05), 'wood', F.floor); K.box(a + l / 2, -0.02, z, l - 0.01, 0.04, w - 0.01, { b: 0.014, skip: 'y' });
      a += l;
    }
  }
}

/** Stacked half logs over a wall in XY, facing +Z. */
function logs(K, x0, x1, y0, y1, col, holes = []) {
  const n = Math.max(1, Math.round((y1 - y0) / 0.36)), h = (y1 - y0) / n;
  for (let i = 0; i < n; i++) {
    const y = y0 + (i + 0.5) * h;
    let spans = [[x0, x1]];
    for (const o of holes) if (y + h / 2 > o.y0 && y - h / 2 < o.y1) spans = spans.flatMap(([a, b]) => [[a, Math.min(b, o.x0)], [Math.max(a, o.x1), b]]);
    for (const [a, b] of spans) {
      if (b - a < 0.05) continue;
      K.mat(K.vary(col, 0.08, 0.04), 'wood');
      K.grid(1, 5, (u, v) => { const t = (v - 0.5) * Math.PI; return [a + (b - a) * u, y + Math.sin(t) * h * 0.5, 0.01 + Math.cos(t) * 0.07, 0.72 + 0.35 * v]; }, { su: b - a, sv: h });
    }
  }
}

/** A thick wall segment in the current frame, interior face at z=0 facing +Z. */
function segment(R, x0, x1, h, o = {}) {
  const { S: K, O } = R, th = 0.4, L = x1 - x0, cx = (x0 + x1) / 2, col = o.col ?? LOOK.wall;
  K.mat(mul(col, 0.6), 'wood'); wall(K, x0, x1, 0, h, [], [0.9, 1, 0.95]);
  logs(K, x0, x1, 0, h - 0.1, col);
  K.mat(LOOK.beam, 'wood'); K.box(cx, h, -th / 2 + 0.08, L + 0.04, 0.22, th + 0.24, { b: 0.04 });
  K.mat(LOOK.trim, 'wood'); K.box(cx, 0.1, 0.1, L, 0.2, 0.08, { b: 0.015, skip: 'zy' });
  O.pushM(K.M);
  O.mat(LOOK.outer, 'boards'); O.box(cx, h / 2 - 0.3, -th + 0.15, L, h + 0.6, 0.3, { b: 0 });
  O.pop();
}
function stub(R, x0, x1) {
  const { S: K } = R, L = x1 - x0, cx = (x0 + x1) / 2;
  K.mat(LOOK.trim, 'wood'); K.box(cx, 0.2, -0.15, L, 0.4, 0.3, { skip: 'y' });
  K.mat(mul(LOOK.beam, 1.1), 'wood'); K.box(cx, 0.44, -0.15, L + 0.06, 0.1, 0.42, { b: 0.03 });
}
function post(K, x, z, h, w = 0.34) {
  K.mat(LOOK.beam, 'wood'); K.box(x, h / 2, z, w, h, w, { skip: 'y', ao: 0.2 });
  K.col(mul(LOOK.beam, 1.12)); K.box(x, 0.25, z, w + 0.08, 0.5, w + 0.08, { skip: 'y' });
  if (h < 1.5) { K.box(x, h + 0.04, z, w + 0.1, 0.08, w + 0.1, { b: 0.03 }); K.ball(x, h + 0.2, z, 0.13, 0.13, 0.13, 10, 6); }
}
function foundation(O, x0, x1, z0, z1) {
  const fy = GROUND - 0.3, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  O.mat(mul(PAL.stoneWarm, 0.55), 'stone'); O.box(cx, fy / 2 - 0.03, cz, x1 - x0, -fy, z1 - z0, { b: 0 });
  O.push(cx, 0, z1); stoneWall(O, -(x1 - x0) / 2, (x1 - x0) / 2, fy, -0.06, { row: 0.28, cols: BASE, d: 0.08 }); O.pop();
  O.push(x1, 0, cz, HP); stoneWall(O, -(z1 - z0) / 2, (z1 - z0) / 2, fy, -0.06, { row: 0.3, cols: BASE, d: 0.08 }); O.pop();
  O.mat(mix(PAL.stoneWarm, 0xffffff, 0.15), 'stone'); O.box(cx, -0.07, z1, x1 - x0 + 0.1, 0.1, 0.22, { b: 0.03 }); O.box(x1, -0.07, cz, 0.22, 0.1, z1 - z0 + 0.1, { b: 0.03 });
}

export const STORE_H = 3.6;

export function buildShell(R, plan, decor) {
  const { S: K, O, hw, hd, H } = R;
  R.shell({
    floor: LOOK.floor, plank: 0.42, wall: mul(LOOK.wall, 0.6), wallTex: 'wood', wain: LOOK.wain, wainH: 1.1, panel: 0.3, trim: LOOK.trim, beam: LOOK.beam,
    outer: LOOK.outer, outerTex: 'boards', baseCols: BASE, winTrim: 0xe8d0a0, mat: ['#5f6f3a', '#f0dcb0'],
    posts: { b: [-2.9, 2.6], l: [-2.6, 2.4] },
    roof: { col: LOOK.roof, alt: LOOK.roof2, wall: 0xb08058, wallTex: 'planks', rise: 3.4, arch: 0.08, round: 0.2, px: 2.6, decor },
  });
  // clear the east wall of the stock shell
  trim(K, (x, y, z) => x > hw - 0.35 && y > 0.01 && z > -hd + 0.3 && !(x < hw - 0.05 && z > hd - 0.1 && y < 0.52));
  trim(O, (x, y, z) => x > hw - 0.1 && y > 0.02 && z > -hd + 0.25);

  // log facing above the wainscot
  for (const [side, half] of [['b', hw], ['l', hd]]) R.onWall(side, () => {
    const holes = R.wins.filter((w) => w.side === side).map((w) => ({ x0: w.lx - w.hw - 0.12, x1: w.lx + w.hw + 0.12, y0: w.y0 - 0.15, y1: w.y0 + w.h + 0.2 }));
    logs(K, -half, half, 1.14, H - 0.38, LOOK.wall, holes);
    for (const w of R.wins.filter((q) => q.side === side)) { const o = holes.find((q) => Math.abs(q.x0 - (w.lx - w.hw - 0.12)) < 0.01); K.mat(LOOK.wall, 'planks'); K.push(0, 0, 0.005); wall(K, o.x0, o.x1, Math.max(1.1, o.y0 - 0.2), Math.min(H - 0.3, o.y1 + 0.2), [{ x0: w.lx - w.hw, x1: w.lx + w.hw, y0: w.y0, y1: w.y0 + w.h }], [1, 1, 1]); K.pop(); }
  });

  const [sx, sz, sw, sd] = plan.store, dz = plan.door[3];
  const X0 = sx - sw, X1 = sx + sw, Z0 = sz - sd, Z1 = sz + sd;
  // east wall of the lodge: tall north of the doorway, cut low south of it
  R.at(hw, 0, 0, -HP, () => { segment(R, -hd, -dz, H); stub(R, dz, hd + 0.3); });
  post(K, hw + 0.15, -dz - 0.12, H + 0.1, 0.42); post(K, hw + 0.15, dz + 0.15, 1.0, 0.4); post(K, hw + 0.15, hd + 0.15, 0.8);
  // broken lintel stub over the doorway, kept short so the passage stays in view
  K.mat(LOOK.beam, 'wood'); K.box(hw + 0.15, 3.3, -dz + 0.35, 0.3, 0.3, 0.9, { b: 0.04 });
  K.beam([hw + 0.15, 2.6, -dz], [hw + 0.15, 3.2, -dz + 0.6], 0.16, 0.16);

  // passage and storeroom
  planks(K, hw, X0, -dz, dz, mul(LOOK.floor, 0.9));
  planks(K, X0, X1, Z0, Z1, mul(LOOK.floor, 0.85));
  foundation(O, hw + 0.3, X1 + 0.5, Z0 - 0.5, Z1 + 0.45);
  // planter filling the notch beside the passage
  O.mat(0x6a4a34, 'soil'); O.box((hw + X0) / 2 + 0.1, -0.01, (dz + Z1) / 2 + 0.3, X0 - hw - 0.6, 0.04, Z1 - dz - 0.2, { b: 0 });
  for (let i = 0; i < 2; i++) bush(O, (hw + X0) / 2 + 0.1, 0.3, dz + 0.95 + i * 0.75, 0.42, { n: 3, flowers: [0xffc93a, 0xff8a3a, 0xfff4e0], nf: 7 });
  // sill closing the gap under the front stubs
  for (const s of [-1, 1]) { O.mat(LOOK.trim, 'wood'); O.box(s * (hw + 2.1) / 2, -0.04, hd + 0.3, hw - 1.3, 0.1, 0.4, { b: 0 }); }
  const sc = mul(LOOK.wall, 0.85);
  R.at(0, 0, -dz, 0, () => segment(R, hw + 0.3, X0 - 0.3, STORE_H, { col: sc }));
  R.at(0, 0, dz, Math.PI, () => stub(R, -X0, -hw - 0.3));
  R.at(0, 0, Z0, 0, () => segment(R, X0 - 0.4, X1 + 0.4, STORE_H, { col: sc }));
  R.at(X0, 0, 0, HP, () => { segment(R, dz, -Z0, STORE_H, { col: sc }); stub(R, -Z1 - 0.3, -dz); });
  R.at(X1, 0, 0, -HP, () => segment(R, Z0, Z1, STORE_H, { col: sc }));
  R.at(0, 0, Z1, Math.PI, () => stub(R, -X1 - 0.4, -X0));
  post(K, X0 - 0.15, -dz - 0.12, STORE_H + 0.1); post(K, X0 - 0.15, dz + 0.15, 1.0); post(K, X0 - 0.15, Z1 + 0.15, 0.7);
  post(K, X0 + 0.1, Z0 + 0.1, STORE_H, 0.28); post(K, X1 - 0.1, Z0 + 0.1, STORE_H, 0.28); post(K, X1 + 0.15, Z1 + 0.1, STORE_H + 0.1, 0.44);
  // a short run of roof behind the storeroom
  O.push(sx, 0, Z0 - 1.7);
  gableRoof(O, { hl: sw + 0.3, hd: 1.3, y: STORE_H, rise: 1.1, over: 0.3, gover: 0.4, thick: 0.18, flare: 0.3, sagY: 0, col: LOOK.roof, alt: LOOK.roof2, trim: LOOK.beam, under: LOOK.beam, barge: LOOK.beam, arch: 0.08, round: 0.2, tw: 0.6, step: 0.45, rr: 0.16, lite: true });
  O.mat(LOOK.outer, 'boards'); O.box(0, STORE_H / 2 - 0.3, 0, sw * 2 + 0.6, STORE_H + 0.6, 2.6, { b: 0 });
  for (const s of [-1, 1]) { O.push(s * (sw + 0.3), 0, 0, s * HP); O.face([[-1.3, STORE_H, 0], [1.3, STORE_H, 0], [0, STORE_H + 1.1, 0]], [0, 0, 1]); O.pop(); }
  O.pop();
}

/** Finishes the room and gives the storeroom its own corner shading. */
export function finish(R, plan) {
  const [sx, sz, sw, sd] = plan.store;
  if (R.C.n) { const m = new THREE.Mesh(R.C.geometry(), surfaceMat(R.U2, { cloth: true })); m.receiveShadow = true; R.add(m); }
  R.finish();
  // The stock shading darkens everything east of the main room; remap that region onto the storeroom.
  const f = (v) => v.toFixed(2);
  const remap = `vec3 rp = vHdW; if (rp.x > ${f(R.hw + 0.6)}) rp = vec3((rp.x - ${f(sx)}) * ${f(R.hw / sw)}, rp.y, rp.z - ${f(sz - sd + R.hd)});`;
  const patch = (m, key) => {
    const prev = m.onBeforeCompile;
    m.onBeforeCompile = (s, r) => { prev(s, r); s.fragmentShader = s.fragmentShader.replace('vec3 Vw = normalize(cameraPosition - vHdW);', `${remap}\nvec3 Vw = normalize(cameraPosition - vHdW);`).replace(/czLight\(([^,]+), vHdW,/g, 'czLight($1, rp,'); };
    m.customProgramCacheKey = () => key;
    return m;
  };
  patch(R.mat, 'fuch-lodge-surf');
  for (const m of R.group.children) if (m.material?.map && m.material.userData.u?.uRoom) patch(m.material, 'fuch-lodge-art');
  // widen the window shadow so it reaches the storeroom
  const bl = R.group.children.find((o) => o.isDirectionalLight);
  if (bl) { bl.target.position.x = 4; bl.position.x += 4; Object.assign(bl.shadow.camera, { left: -15, right: 15, top: 13, bottom: -13 }); bl.shadow.camera.updateProjectionMatrix(); }
}

/** Grassy, wooded grounds around the lodge. */
export function grounds(R, plan, chimneyX) {
  const { hw, hd, O, H } = R, rnd = rng(17), [sx, , sw, sd] = plan.store;
  const box = (x, z, cx, cz, a, b) => Math.hypot(Math.max(Math.abs(x - cx) - a, 0), Math.max(Math.abs(z - cz) - b, 0));
  const dist = (x, z) => Math.min(box(x, z, 0, 0, hw + 0.5, hd + 0.5), Math.min(box(x, z, sx, -1.2, sw + 0.5, sd + 1.7), box(x, z, hw + 1, 0, 1.2, sd + 0.45)));
  const F2 = makeField({ x0: -50, z0: -55, w: 110, d: 110, step: 1, waterY: -20, biome: { autumn: 0.25 }, sample: (x, z, s) => {
    const d = dist(x, z);
    s.h = GROUND + smooth(8, 40, d) * (1.5 + fbm(x * 0.05 + 3, z * 0.05) * 6) * (z > 0 ? 0.3 : 1);
    const px = Math.sin((z - hd) * 0.12) * 2.5 * smooth(hd + 3, hd + 14, z);
    const p = z > 0 ? 1 - smooth(1.0, 1.9, Math.abs(x - px)) : 0;
    s.path = Math.max(p, (1 - smooth(0.6, 1.6, d)) * 0.7);
    s.grass = 1 - smooth(0.3, 0.7, s.path);
    s.tall = s.grass * smooth(0.5, 0.65, fbm(x * 0.13 + 9, z * 0.13)) * smooth(3, 6, d) * 0.8;
    s.ao = 0.55 + 0.45 * smooth(0, 3, d);
    if (d <= 0) { s.grass = 0; s.tall = 0; s.h = GROUND - 0.2; }
  } });
  R.add(createTerrain(F2));
  const g = createGrass(F2, {}); R.add(g.object); R.anim((dt, t, cam) => g.update(dt, t, cam));
  const items = [], C = { K: O, W: O, F: F2, gy: (x, z) => F2.height(x, z), circ() {}, rect() {}, block() {}, mow() {} };
  const at = (x, z, ry, fn) => { O.push(x, F2.height(x, z), z, ry); fn(O); O.pop(); };
  const nat = (kind, x, z, s = 1, e = {}) => items.push({ kind, x, y: F2.height(x, z), z, s, r: rnd() * 6.28, ...e });
  const q = Math.max(0.5, QUALITY.k);

  const top = chimney(O, chimneyX, -hd - 1.6, GROUND, H + 3.6, 1.5, 1.3, { cols: BASE, col: 0xa89c8c, row: 0.4 });
  R.add(makeSmoke([top], Math.round(8 * q)));

    for (const s of [-1, 1]) {
    for (let x = 3.6; x < hw + 0.4; x += 1.4) bush(O, s * x, GROUND + 0.35, hd + 1.1, O.rnd(0.5, 0.65), { flowers: [0xffc93a, 0xff8a3a, 0xfff4e0], nf: 7, n: 3, sx: 1.2 });
    railFence(C, [[s * 2.4, hd + 6], [s * (s > 0 ? 22 : 15), hd + 6], [s * (s > 0 ? 22 : 15), -hd - 5]]);
  }
  for (let z = -hd; z < hd; z += 1.8) bush(O, -hw - 1.2, GROUND + 0.4, z, O.rnd(0.55, 0.75), { n: 3 });
  for (let x = sx - sw; x < sx + sw; x += 1.6) bush(O, x + 0.5, GROUND + 0.3, sd + 1.2, 0.5, { n: 3, sx: 1.2 });
  at(hw + 1.3, 5.3, 0, (K) => barrel(K, 0.8));
  at(-hw - 1.3, 1.5, -HP, (K) => woodpile(K, 2.4));
  at(sx + sw + 1.6, 0.5, 0.3, (K) => hayBale(K)); at(sx + sw + 1.8, -1.2, 1.2, (K) => hayBale(K));
  at(sx + sw + 1.3, 2.4, 0.2, (K) => crate(K, 0.8)); at(sx + sw + 2.2, 2.8, 0, (K) => barrel(K));
  for (let i = 0; i < 70 * q; i++) {
    const x = -16 + rnd() * 40, z = -12 + rnd() * 26, d = dist(x, z);
    if (d < 1.8 || (z > hd && Math.abs(x) < 2.2)) continue;
    nat(i % 4 === 0 ? 'fern' : i % 7 === 0 ? 'rock' : 'flowers', x, z, 1 + rnd() * 0.5, { tint: i % 5 });
  }
  const trees = ['tree', 'ginkgo', 'tree', 'birch', 'pine'];
  for (let i = 0; i < 12; i++) nat(trees[i % 5], -18 + i * 4 + rnd() * 2, -hd - 9 - rnd() * 6, 1 + rnd() * 0.4);
  for (let i = 0; i < 6; i++) { nat(trees[(i + 1) % 5], -hw - 11 - rnd() * 6, -12 + i * 6, 1 + rnd() * 0.3); nat(trees[(i + 2) % 5], 27 + rnd() * 6, -12 + i * 6, 1 + rnd() * 0.3); }
  for (let i = 0; i < 14; i++) nat(rnd() < 0.4 ? 'pine' : 'tree', -40 + rnd() * 90, -hd - 20 - rnd() * 22, 1.3);
  nat('boulder', 21, 8, 1); nat('boulder', -13, -3, 0.9);
  const n = createNature(items, { F: F2 });
  n.object.traverse((m) => { if (m.isMesh) m.castShadow = false; });
  R.add(n.object); R.anim((dt, t, cam) => n.update(dt, t, cam));
}
