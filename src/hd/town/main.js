import * as THREE from 'three';
import { Kit } from './kit.js';
import { mesh, clothMat, signMat, makeSmoke } from './mat.js';
import { SignAtlas } from './tex.js';
import { label } from './parts.js';
import { buildBuilding } from './buildings.js';
import { buildDock, buildBridge, buildGate, buildWindmill } from './landmarks.js';
import { buildYards, buildRoute } from './yards.js';
import { makeSign, makeSigns } from './sign.js';
import { QUALITY } from '../shared.js';
import { KNOBS } from '../gfx/knobs.js';

export function buildTown({ area, F, buildings = [], layout }) {
  const S = createSite({ area, F, layout });
  for (const b of buildings) {
    const y = F.height(b.x, b.z);
    S.chunk(b.x, y, b.z, b.ry, (C) => { buildBuilding(C, b); C.block(0, 0, Math.hypot(b.w, b.d) / 2 + 1); });
  }
  const chunk = S.chunk;
  buildYards(chunk);
  buildDock(chunk, layout, F);
  buildBridge(chunk, layout, F);
  buildGate(chunk, layout, F);
  buildWindmill(chunk, layout, F);
  buildRoute(chunk);
  // keep the view of the windmill from the route open
  for (const [dx, dz] of [[-8, 12], [-14, 20], [-4, 18]]) S.blocked.push({ x: layout.WINDMILL.x + dx, z: layout.WINDMILL.z + dz, r: 6 });
  return S.finish();
}

/**
 * Reusable construction site for merged static geometry built with the town Kit.
 * site.chunk(x, y, z, ry, (C) => {...}, far) records one culled mesh. C carries K (Kit), W (cloth Kit),
 * circ/rect colliders, block, mow, gy, label, add, anim and put. site.finish() returns { object, update, blocked }.
 */
export function createSite({ area, F, layout, name = 'town', seed: seed0 = 10 }) {
  const object = new THREE.Group(); object.name = name;
  const blocked = [], anims = [], smoke = [], chunks = [];
  const T = new Kit(1), W = new Kit(2), atlas = new SignAtlas();
  const skipped = [];
  let seed = seed0; const labels = {};
  // Thin the short grass under solid props; grass is generated after the town.
  const mow = (x, z, hw, hd, ry = 0, keep = 0) => {
    if (!F.B) return;
    const c = Math.cos(ry), s = Math.sin(ry), e = Math.hypot(hw, hd) + 0.5;
    const i0 = Math.max(0, Math.floor((x - e - F.x0) / F.step)), i1 = Math.min(F.nx - 1, Math.ceil((x + e - F.x0) / F.step));
    const j0 = Math.max(0, Math.floor((z - e - F.z0) / F.step)), j1 = Math.min(F.nz - 1, Math.ceil((z + e - F.z0) / F.step));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const dx = F.x0 + i * F.step - x, dz = F.z0 + j * F.step - z, lx = Math.abs(dx * c - dz * s) - hw, lz = Math.abs(dx * s + dz * c) - hd;
      const d = Math.hypot(Math.max(lx, 0), Math.max(lz, 0)), k = (j * F.nx + i) * 4;
      F.B[k] = Math.min(F.B[k], Math.round(255 * Math.min(1, keep + d * 2)));
    }
  };

  // A chunk is one merged static mesh with its own culling bounds.
  const chunk = (x, y, z, ry, fn, far = 400) => {
    const K = new Kit(seed++), c = Math.cos(ry), s = Math.sin(ry);
    const wx = (a, b) => x + a * c + b * s, wz = (a, b) => z - a * s + b * c;
    K.push(x, y, z, ry); W.push(x, y, z, ry);
    const C = {
      K, W, T, F, L: layout, smoke, area, atlas, warn: (a, b) => skipped.push([a, b]),
      add: (o) => object.add(o), anim: (f) => anims.push(f),
      circ: (a, b, r, tall = 0) => area.circ(wx(a, b), wz(a, b), r, tall),
      rect: (a, b, hw, hd, r = 0, tall = 0) => area.rect(wx(a, b), wz(a, b), hw, hd, ry + r, tall),
      block: (a, b, r) => blocked.push({ x: wx(a, b), z: wz(a, b), r }),
      mow: (a, b, hw, hd, r = 0, keep = 0) => mow(wx(a, b), wz(a, b), hw, hd, ry + r, keep),
      gy: (a, b) => F.height(wx(a, b), wz(a, b)) - y,
      label: (text, lx, ly, lz, w, h, o, px) => {
        T.M.copy(K.M); T.NM.copy(K.NM); const key = text + (w / h).toFixed(2) + (o?.bg || '');
        label(T, (labels[key] ||= atlas.add(text, w / h, o, px)), lx, ly, lz, w, h);
      },
      // place a prop at (a,b) on the ground; colliders inside fn use the prop's frame
      put: (a, b, r, f, y0) => {
        const X = wx(a, b), Z = wz(a, b), Y = y0 ?? F.height(X, Z), R = ry + r, c2 = Math.cos(R), s2 = Math.sin(R);
        const px = (u, v) => X + u * c2 + v * s2, pz = (u, v) => Z - u * s2 + v * c2;
        K.push(a, Y - y, b, r); W.push(a, Y - y, b, r);
        f({ ...C, circ: (u, v, q, t = 0) => area.circ(px(u, v), pz(u, v), q, t), rect: (u, v, hw, hd, q = 0, t = 0) => area.rect(px(u, v), pz(u, v), hw, hd, R + q, t), block: (u, v, q) => blocked.push({ x: px(u, v), z: pz(u, v), r: q }), mow: (u, v, hw, hd, q = 0, keep = 0) => mow(px(u, v), pz(u, v), hw, hd, R + q, keep), gy: (u, v) => F.height(px(u, v), pz(u, v)) - Y });
        K.pop(); W.pop();
      },
    };
    fn(C);
    W.pop();
    if (K.n) { const m = mesh(K); m.matrixAutoUpdate = false; object.add(m); chunks.push({ m, far: far * (0.6 + 0.4 * QUALITY.k) }); }
    K.release();
  };

  const finish = () => {
  if (F.uniforms?.uFieldB) F.uniforms.uFieldB.value.needsUpdate = true;
  if (T.n) object.add(mesh(T, signMat(atlas.texture()), { cast: false }));
  if (W.n) object.add(mesh(W, clothMat()));
  T.release(); W.release();
  if (smoke.length) object.add(makeSmoke(smoke, Math.round(10 * Math.max(0.6, QUALITY.k))));

  const update = (dt, t, cam) => {
    t = t || 0;
    for (const f of anims) f(dt, t);
    // the world culler shortens draw distances; this only lets them grow
    if (cam) { const k = KNOBS.dist > 1 ? KNOBS.dist : 1; for (const ch of chunks) { const s = ch.m.geometry.boundingSphere; ch.m.visible = s.center.distanceTo(cam.position) - s.radius < ch.far * k; } }
  };
  update(0, 0);
  object.userData.skipped = skipped;
  return { object, update, blocked };
  };
  return { chunk, finish, blocked, object };
}
const batches = new WeakMap();
export function buildSign(area, x, z, ry, text) {
  const cull = area.world?.cull;
  if (cull) {
    // signs placed together are merged and handed to the culler before the next frame
    let list = batches.get(area);
    if (!list) {
      batches.set(area, (list = []));
      queueMicrotask(() => {
        batches.delete(area);
        const g = makeSigns(list); area.scene.add(g);
        cull.add(g, { lod: true, near: 40, far: 300, group: (geo) => g.children.find((m) => m.geometry === geo)?.userData.cell, each: 2.8 });
      });
    }
    list.push({ x, y: area.ground(x, z), z, ry: ry || 0, text: String(text ?? ''), seed: Math.abs(Math.round(x * 7 + z * 13)) });
    area.rect(x, z, 1.0, 0.2, ry || 0);
    return true;
  }
  const s = makeSign(String(text ?? ''), Math.abs(Math.round(x * 7 + z * 13)));
  s.position.set(x, area.ground(x, z), z); s.rotation.y = ry || 0;
  area.scene.add(s); area.rect(x, z, 1.0, 0.2, ry || 0);
  return true;
}
