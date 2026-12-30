import * as THREE from 'three';
import { rng, fbm, smooth } from '../../core.js';
import { createIndoorLight } from '../../hd/light.js';
import { toon } from '../../hd/shared.js';
import { createSite } from '../../hd/town.js';
import { Kit, FX } from '../../hd/town/kit.js';
import { mesh } from '../../hd/town/mat.js';
import { occupancy, seedOf } from './util.js';
import { CAVE_STYLES, caveEnv, buildCave } from './interior/cave.js';

// Interiors and dungeons of the campaign. Rooms keep the fixed high camera; dungeons are seen from above
// with walls cut low on the camera side, so any floor plan stays readable.

export const STYLES = {
  room: { floor: 0xb08a64, wall: 0xe8dcc4, trim: 0x7a5a40, bg: 0x1a1620, tex: 'planks', wallTex: 'plaster' },
  gym: { floor: 0xa8a8b0, wall: 0xd8d8e0, trim: 0x505868, bg: 0x14161e, tex: 'stone', wallTex: 'masonry' },
  ship: { floor: 0xb88a58, wall: 0xf2eee4, trim: 0x2a4a80, bg: 0x101828, tex: 'planks', wallTex: 'plaster' },
  hideout: { floor: 0x6a6e7a, wall: 0x8a8e9a, trim: 0xb83030, bg: 0x0e0e14, tex: 'stone', wallTex: 'masonry' },
  tower: { floor: 0x7a7090, wall: 0x9a90b0, trim: 0x4a4060, bg: 0x0c0a16, tex: 'stone', wallTex: 'masonry' },
  office: { floor: 0xc8ccd4, wall: 0xe4e8ee, trim: 0x4a6a9a, bg: 0x12161e, tex: 'stone', wallTex: 'plaster' },
  mansion: { floor: 0x7a5a44, wall: 0x9a8a78, trim: 0x4a3428, bg: 0x120e0c, tex: 'planks', wallTex: 'plaster' },
  ...CAVE_STYLES,
};

export function buildInteriorShell(A, D, scene) {
  const name = STYLES[D.style] ? D.style : D.cave ? (D.id === 'seafoam' || D.biome === 'ice' ? 'ice' : 'cave') : /gym|dojo|e4_/.test(D.id) ? 'gym' : 'room';
  const S = { ...STYLES[name], ...D.shell, kind: STYLES[name].kind || name };
  const rocky = scene.shell !== false && (S.kind === 'cave' || S.kind === 'ice');
  const big = D.kind === 'dungeon';
  A.indoor = true;
  if (big) { A.cave = true; A.dungeon = true; A.cam = { pitch: 0.95, dist: 14, maxDist: 20, ...D.cam }; }
  else if (D.cam) A.cam = D.cam;
  if (D.size) { A.hw = D.size[0] / 2; A.hd = D.size[1] / 2; }
  A.wide = D.wide ?? (!D.size || D.size[0] > 20);
  A.caveD = big ? (x, z) => D.walk.d(x, z, 20) : undefined;
  A.ground = D.floorY || (() => 0);
  A.light = createIndoorLight(A.scene, { background: S.bg, far: big ? 70 : 60, ...(rocky ? caveEnv(D, S) : {}), ...D.env });

  const seed = seedOf(D.id), R = rng(seed), occ = occupancy(), parts = [];
  for (const [x, z, r] of D.spots) occ.add(x, z, r);
  const F = { height: A.ground };
  const site = createSite({ area: A, F, layout: {}, name: D.id, seed: seed % 1000 });
  const ctx = {
    A, D, S, R, site, free: occ.free, take: occ.add, edge: (x, z) => D.walk.d(x, z, 20),
    put(x, z, ry, fn, o = {}) { site.chunk(x, o.y ?? A.ground(x, z), z, ry, (C) => { fn(C.K, C); if (o.r) C.circ(0, 0, o.r); if (o.box) C.rect(0, 0, o.box[0], o.box[1]); }, o.far || 200); occ.add(x, z, o.space ?? (o.r || 1)); },
    part(p) { A.scene.add(p.object); parts.push(p); },
  };
  const cave = rocky ? buildCave(ctx, { doors: scene.doors !== false, defer: true }) : null;
  if (cave) ctx.shell = cave;
  else if (scene.shell !== false) (D.cave ? caveShell : roomShell)(ctx);
  if (cave) { if (scene.doors !== false) for (const p of Object.values(D.portals)) if (!p.bare) occ.add(p.x, p.z, 2); }
  else if (scene.doors !== false) for (const p of Object.values(D.portals)) if (!p.bare) ctx.put(p.x, p.z, p.yaw, (K) => doorway(K, p, S), { space: 2 });
  scene.build?.(ctx);
  const built = site.finish(); A.scene.add(built.object); parts.push(built);
  cave?.finish?.(built.object);
  A.updaters.push((dt, t, cam) => { for (const p of parts) p.update?.(dt, t, cam); });
  scene.after?.(ctx);
}

function doorway(K, p, S) {
  K.mat(S.trim, 'cloth'); K.box(0, 0.03, 0, 2.4, 0.06, 1.4);
  K.mat(0xffe0a0, 'plain', FX.glow); K.box(0, 0.07, 0, 1.6, 0.02, 0.12);
  if (p.stairs) for (let i = 0; i < 5; i++) { K.mat(S.wall, S.wallTex); K.box(0, 0.15 + i * 0.15, -0.6 - i * 0.4, 2.4, 0.3 + i * 0.3, 0.4); }
}

/** Floors and walls for rectangular plans. */
export function roomShell({ A, D, S }) {
  const K = new Kit(3), H = S.height ?? 4.5, low = S.low ?? 0.5, th = 0.4;
  const rects = D.walk.shapes.filter((s) => s.src.rect && !s.cut);
  if (rects.length !== D.walk.shapes.filter((s) => !s.cut).length) return caveShell({ A, D, S });
  for (const s of rects) {
    const [x, z, hw, hd] = s.src.rect;
    K.mat(S.floor, S.tex); K.box(x, -0.2, z, hw * 2 + th, 0.4, hd * 2 + th, { b: 0 });
    // walls along each side, skipping where another room joins
    const sides = [[x - hw, z - hd, 1, 0, hw * 2, 0, -1], [x - hw, z + hd, 1, 0, hw * 2, 0, 1], [x - hw, z - hd, 0, 1, hd * 2, -1, 0], [x + hw, z - hd, 0, 1, hd * 2, 1, 0]];
    for (const [sx, sz, dx, dz, len, nx, nz] of sides) {
      const n = Math.ceil(len / 0.5), st = len / n; let run = -1;
      for (let i = 0; i <= n; i++) {
        const m = (i + 0.5) * st, solid = i < n && D.walk.d(sx + dx * m + nx * 0.3, sz + dz * m + nz * 0.3, 2) > 0;
        if (solid && run < 0) run = i;
        if (!solid && run >= 0) {
          const a = run * st, l = (i - run) * st, c = a + l / 2, h = nz > 0 ? low : H;
          const cx = sx + dx * c + nx * th / 2, cz = sz + dz * c + nz * th / 2;
          K.mat(S.wall, S.wallTex); K.box(cx, h / 2, cz, dx ? l : th, h, dz ? l : th, { ao: 0.3 });
          K.mat(S.trim, 'wood'); K.box(cx, h + 0.05, cz, (dx ? l : th) + 0.08, 0.12, (dz ? l : th) + 0.08);
          run = -1;
        }
      }
    }
  }
  A.scene.add(mesh(K));
}

/** A height-field cavern around any plan. */
export function caveShell(ctx) {
  const { A, D, S } = ctx;
  if (buildCave(ctx, { doors: false, defer: false })) return;
  const [x0, z0, x1, z1] = D.box, m = 10, w = x1 - x0 + m * 2, d = z1 - z0 + m * 2, st = Math.max(0.5, Math.sqrt((w * d) / 60000));
  const g = new THREE.PlaneGeometry(w, d, Math.ceil(w / st), Math.ceil(d / st)).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
  const p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color(), f = new THREE.Color(S.floor), wl = new THREE.Color(S.wall);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), e = D.walk.d(x, z, 12), n = fbm(x * 0.15, z * 0.15, 3);
    // keep walls south of the floor low so the camera sees over them
    const south = D.walk.d(x, z - 4, 12) < 0 ? 0.35 : 1;
    const h = e < 0 ? 0 : smooth(0, 3, e) * (3.2 + n * 3) * south;
    p.setY(i, h + A.ground(x, z));
    c.copy(f).lerp(wl, smooth(-0.5, 1, e)).multiplyScalar(0.75 + n * 0.5); col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
  const me = new THREE.Mesh(g, toon({ vertexColors: true })); me.receiveShadow = true; A.scene.add(me);
}
