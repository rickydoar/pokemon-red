import * as THREE from 'three';
import { rng } from '../../../../../core.js';
import { QUALITY } from '../../../../../hd/shared.js';
import { Kit, FX, mix, mul, rgb, chamferRect, roundRect, archPts, circlePts, sag, curve } from '../../../../../hd/town/kit.js';
import { mesh, clothMat, makeSmoke } from '../../../../../hd/town/mat.js';
import { label } from '../../../../../hd/town/parts.js';
import { CFX, civicMat, RigidKit, waveMesh, Atlas } from '../../../../../hd/world/civic/mat.js';
import { Foliage } from '../../../../../hd/world/regions/viridian/foliage.js';
import { AT } from '../../layout/route5.js';
import { cut, cityD, beyondD } from '../../look/route5-plan.js';

export { Kit, FX, CFX, mix, mul, rgb, chamferRect, roundRect, archPts, circlePts, sag, curve };
export const HP = Math.PI / 2, TAU = Math.PI * 2;
export const Q = QUALITY.k;
/** Decoration count scaled by quality. */
export const qn = (n, floor = 0.45) => Math.max(1, Math.round(n * Math.min(1.3, Math.max(floor, Q))));
export const face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
/** Rotation that lays local +X along (dx, dz). */
export const along = (dx, dz) => Math.atan2(-dz, dx);

export const GOLD = { roof: 0xe9a92c, roof2: 0xf6c548, deep: 0xc27a1c, trim: 0xf0b840, stone: 0xe6d3ae, stone2: 0xd8c29a, stone3: 0xeedfc0, dark: 0xb39a78, cream: 0xf8ecd2, wine: 0xa8323c, navy: 0x2f4a7a, teal: 0x3f8f8a, iron: 0x3a3a48 };

/** Everything the builders of this area share. */
export function makeWorld(ctx) {
  const { A, D, F } = ctx;
  const R = rng(5150), root = new THREE.Group(); root.name = 'route5-scenery';
  const W = new Kit(21), F2 = new Kit(22), T = new Kit(23), rigid = new RigidKit(), atlas = new Atlas(2048, 1024);
  const smoke = [], anims = [], culls = [], skipped = [];
  const fol = new Foliage(F.height);
  const H = F.height;

  // spots that must stay open
  const keep = Object.entries(AT).map(([k, [x, z, yaw]]) => ({ k, x, z, yaw, r: 2.3, lane: /^t\d/.test(k) ? 11 : 0 }));
  for (const f of [...D.finds, ...D.folk, ...D.blocks]) keep.push({ k: f.id, x: f.at[0], z: f.at[1], r: 2.6, lane: 0 });
  for (const p of Object.values(D.portals)) keep.push({ k: p.link, x: p.x, z: p.z, r: 3.4, lane: 0 }, { k: p.link, x: p.spawn.x, z: p.spawn.z, r: 3, lane: 0 });
  for (const b of D.buildings) keep.push({ k: b.id, x: b.door.x, z: b.door.z, r: 2.4, lane: 0 });

  /** True when nothing that needs room stands within r of (x, z). */
  const clear = (x, z, r = 0, extra = 0) => {
    for (const q of keep) {
      const dx = x - q.x, dz = z - q.z;
      if (dx * dx + dz * dz < (q.r + r + extra) ** 2) return false;
      if (q.lane) {
        const fx = Math.sin(q.yaw), fz = Math.cos(q.yaw), f = dx * fx + dz * fz;
        if (f > 0 && f < q.lane + r && Math.abs(dx * fz - dz * fx) < 2.6 + r) return false;
      }
    }
    return true;
  };
  const grass = (x, z, m = 0) => D.patches.some((g) => Math.hypot(x - g.x, z - g.z) < g.r + m);
  const edge = (x, z) => D.walk.d(x, z, 30);
  const road = (x, z) => Math.min(D.roadSet.d(x, z, 10), beyondD(x, z));

  const mow = (x, z, hw, hd, ry = 0, k0 = 0) => {
    const c = Math.cos(ry), s = Math.sin(ry), e = Math.hypot(hw, hd) + 0.5;
    const i0 = Math.max(0, Math.floor((x - e - F.x0) / F.step)), i1 = Math.min(F.nx - 1, Math.ceil((x + e - F.x0) / F.step));
    const j0 = Math.max(0, Math.floor((z - e - F.z0) / F.step)), j1 = Math.min(F.nz - 1, Math.ceil((z + e - F.z0) / F.step));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const dx = F.x0 + i * F.step - x, dz = F.z0 + j * F.step - z, lx = Math.abs(dx * c - dz * s) - hw, lz = Math.abs(dx * s + dz * c) - hd;
      const d = Math.hypot(Math.max(lx, 0), Math.max(lz, 0)), k = (j * F.nx + i) * 4;
      F.B[k] = Math.min(F.B[k], Math.round(255 * Math.min(1, k0 + d * 2)));
    }
  };

  // A context shaped like the town site's, so props from the town, civic and trail kits all work.
  const frameC = (K, x, y, z, ry) => {
    const c = Math.cos(ry), s = Math.sin(ry), wx = (a, b) => x + a * c + b * s, wz = (a, b) => z - a * s + b * c;
    const text = (t, lx, ly, lz, w, h, o, px) => { T.M.copy(K.M); T.NM.copy(K.NM); label(T, atlas.get(t, w / h, o, px), lx, ly, lz, w, h); };
    return {
      K, W, F2, T, F, area: A, smoke, wx, wz,
      circ: (a, b, r, tall = 0) => A.circ(wx(a, b), wz(a, b), r, tall),
      rect: (a, b, hw, hd, r = 0, tall = 0) => A.rect(wx(a, b), wz(a, b), hw, hd, ry + r, tall),
      block: (a, b, r) => ctx.take(wx(a, b), wz(a, b), r),
      mow: (a, b, hw, hd, r = 0, k = 0) => mow(wx(a, b), wz(a, b), hw, hd, ry + r, k),
      gy: (a, b) => H(wx(a, b), wz(a, b)) - y,
      label: (t, lx, ly, lz, w, h, o = {}, px) => text(t, lx, ly, lz, w, h, { bg: '#7a4a2c', fg: '#fff1cf', ...o }, px),
      text,
      spin: (px, py, pz, axis, speed, fn, swing = 0, r = 0) => rigid.part(K, px, py, pz, axis, speed, fn, swing, r),
      add: (o) => root.add(o), anim: (f) => anims.push(f),
      put: (a, b, r, f, y0) => {
        const X = wx(a, b), Z = wz(a, b), Y = y0 ?? H(X, Z);
        K.push(a, Y - y, b, r); W.push(a, Y - y, b, r);
        f(frameC(K, X, Y, Z, ry + r));
        K.pop(); W.pop();
      },
    };
  };

  let seed = 300;
  /** One merged mesh. fn(C) builds in world space unless a frame is given. */
  const chunk = (fn, o = {}) => {
    const K = new Kit(seed++), x = o.x || 0, y = o.y || 0, z = o.z || 0, ry = o.ry || 0;
    K.push(x, y, z, ry); W.push(x, y, z, ry);
    if (o.shade) K.shade = o.shade;
    const C = frameC(K, x, y, z, ry);
    fn(C, K);
    W.pop();
    let m = null;
    if (K.n) {
      m = o.mesh ? o.mesh(K) : mesh(K, o.mat || civicMat(), { cast: o.cast ?? true });
      m.matrixAutoUpdate = false; m.name = o.name || 'route5';
      if (o.noReflect) m.userData.noReflect = true;
      root.add(m); culls.push([m, o.cull || { lod: true, far: 200 }]);
    }
    K.release();
    return m;
  };

  const W5 = {
    ctx, A, D, F, R, H, root, fol, culls, clear, grass, edge, road, mow, chunk, frameC, keep, skipped, anims,
    rnd: (a = 0, b = 1) => a + (b - a) * R(),
    pick: (l) => l[Math.floor(R() * l.length)],
    free: ctx.free, take: ctx.take,
    add: (kind, x, z, s, o) => ctx.add(kind, x, z, s, o),
    /** Open ground for a solid prop: off the road, clear of people and grass. */
    ok: (x, z, r, m = 1.2) => road(x, z) > r + m && clear(x, z, r) && !grass(x, z, r + 0.8) && ctx.water(x, z) > r + 0.5,
    /** Place a prop in chunk C. r: collider radius. o.force skips the clearance test. */
    prop(C, x, z, ry, r, fn, o = {}) {
      const ext = o.ext ?? Math.max(r, 0.4);
      if (!o.force && !W5.ok(x, z, ext, o.m ?? 1)) { skipped.push([x, z]); return false; }
      C.put(x, z, ry, (c) => {
        fn(c.K, c);
        if (r) c.circ(0, 0, r, o.tall || 0);
        if (o.box) c.rect(0, 0, o.box[0], o.box[1], 0, o.tall || 0);
        if (ext > 0.5 && o.mow !== false) c.mow(0, 0, o.box ? o.box[0] : ext * 0.7, o.box ? o.box[1] : ext * 0.7, 0, 0.25);
      }, o.y);
      ctx.take(x, z, ext + 0.4);
      return true;
    },
    /** Collider and reservation along a polyline. */
    wallLine(pts, hw = 0.3, tall = 0, solid = true) {
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[i + 1], l = Math.hypot(bx - ax, bz - az);
        if (l < 0.01) continue;
        if (solid) A.rect((ax + bx) / 2, (az + bz) / 2, l / 2, hw, along(bx - ax, bz - az), tall);
        for (let d = 0; d <= l; d += 1.5) ctx.take(ax + ((bx - ax) * d) / l, az + ((bz - az) * d) / l, hw + 0.8);
      }
    },
    hedge(pts, o = {}) {
      fol.hedge(pts, o);
      W5.wallLine(pts, o.w ?? 0.45, 0, o.solid !== false);
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
        mow((ax + bx) / 2, (az + bz) / 2, Math.hypot(bx - ax, bz - az) / 2, (o.w ?? 0.45) * 0.8, along(bx - ax, bz - az), 0.2);
      }
    },
    part(p) { if (p?.isObject3D) root.add(p); else if (p) { root.add(p.object); if (p.update) anims.push(p.update); } },
    inCut: (x, z, m = 0) => { const c = cut(x, z); return c.d < m && (c.w ? c.ws < 30 : c.s < 152); },
    cityD,
    finish() {
      if (F.uniforms?.uFieldB) F.uniforms.uFieldB.value.needsUpdate = true;
      if (T.n) { const m = mesh(T, atlas.material(), { cast: false }); m.matrixAutoUpdate = false; root.add(m); culls.push([m, { far: 260 }]); }
      if (W.n) { const m = mesh(W, clothMat()); m.matrixAutoUpdate = false; root.add(m); culls.push([m, { far: 200 }]); }
      for (const m of [rigid.build(), waveMesh(F2)]) if (m) { m.matrixAutoUpdate = false; root.add(m); culls.push([m, { far: 320 }]); }
      if (smoke.length) root.add(makeSmoke(smoke, Math.round(9 * Math.max(0.6, Q))));
      for (const k of [T, W, F2, rigid]) k.release();
      W5.part(fol.build());
      root.userData.skipped = skipped;
      ctx.part({ object: root, update(dt, t, cam) { for (const f of anims) f(dt, t || 0, cam); } });
    },
  };
  return W5;
}

// ---------------- geometry helpers ----------------

/** Flat quad facing +Z in the XY plane. */
export const panel = (K, x0, y0, x1, y1, z = 0, k = 1) => K.face([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], [0, 0, 1], k);

/** Cheap window on the XY plane with 0..1 uvs. */
export function pane(K, x, y, w, h, z = 0.03, lit = false, tint = 0xffffff) {
  K.mat(tint, 'plain', lit ? FX.lit : FX.glass);
  const a = K.rawUV(K.v(x - w / 2, y, z, 0, 0, 1), 0, 0), b = K.rawUV(K.v(x + w / 2, y, z, 0, 0, 1), 1, 0), c = K.rawUV(K.v(x + w / 2, y + h, z, 0, 0, 1), 1, 1), d = K.rawUV(K.v(x - w / 2, y + h, z, 0, 0, 1), 0, 1);
  K.quad(a, b, c, d);
}
/** Cheap arched pane. */
export function archPane(K, x, y, w, h, z = 0.03, fx = FX.glass, tint = 0xffffff, n = 6) {
  K.mat(tint, 'plain', fx);
  const pts = archPts(w, h, w / 2, n);
  const ids = pts.map(([a, b]) => K.rawUV(K.v(x + a, y + b, z, 0, 0, 1), a / w + 0.5, b / h));
  for (let i = 1; i < ids.length - 1; i++) K.otri(ids[0], ids[i], ids[i + 1]);
}
/** Flat arch shape. */
export function archFlat(K, x, y, w, h, z = 0, rise = w / 2, n = 8, k = 1) {
  K.face(archPts(w, h, rise, n).map(([a, b]) => [x + a, y + b, z]), [0, 0, 1], k);
}

/** Box without bevel. */
export const blk = (K, x, y, z, w, h, d, o) => K.box(x, y, z, w, h, d, { b: 0, ...o });

/** Spandrel wall filling the space above an arch opening, from z0 to z1. */
export function archWall(K, hw, top, r, sy, rise, z0, z1, o = {}) {
  const n = o.n ?? 14, y0 = o.y0 ?? 0, pts = [[-hw, y0], [-r, y0]];
  for (let i = 0; i <= n; i++) { const a = Math.PI - (i / n) * Math.PI; pts.push([Math.cos(a) * r, sy + Math.sin(a) * rise]); }
  pts.push([r, y0], [hw, y0], [hw, top], [-hw, top]);
  K.extrude(pts, z0, z1, { b: o.b ?? 0, smooth: 0.6, ks: o.ks ?? 0.85 });
}

/** Ring band around an elliptical arch in the XY plane. */
export function archBand(K, r, sy, rise, t, z0, z1, n = 14, o = {}) {
  const P = (i, e) => { const a = (i / n) * Math.PI; return [Math.cos(a) * (r + e), sy + Math.sin(a) * (rise + e)]; };
  const pts = [];
  for (let i = 0; i <= n; i++) pts.push(P(i, t));
  for (let i = n; i >= 0; i--) pts.push(P(i, 0));
  K.extrude(pts, z0, z1, { b: o.b ?? 0.03, smooth: 0.8, back: o.back });
}

/** Gilded finial. */
export function finial(K, x, y, z, s = 1, col = GOLD.trim) {
  K.mat(col, 'plain', FX.gloss);
  K.lathe(x, y, z, [[0.3 * s, 0], [0.14 * s, 0.3 * s], [0.1 * s, 0.6 * s], [0.26 * s, 0.8 * s], [0.26 * s, 0.95 * s], [0.08 * s, 1.15 * s], [0.05 * s, 1.9 * s], [0, 2.2 * s]], 8);
}

/** Smooth gilded spire roof. */
export function spire(K, x, y, z, r, h, o = {}) {
  const n = o.seg ?? 12, fl = o.flare ?? 0.5, rows = o.rows ?? 7, col = o.col ?? GOLD.roof;
  const R = (t) => r * Math.pow(1 - t, 1 + fl) + 0.001;
  const prof = [];
  for (let i = 0; i <= rows; i++) { const t = i / rows; prof.push([i === rows ? 0 : R(t), h * t, 0.82 + 0.3 * t]); }
  K.mat(col, o.tex || 'plain', o.fx ?? CFX.enamel);
  if (o.flat) {
    for (let i = 0; i < n; i++) {
      const a0 = (o.a0 || 0) + (i / n) * TAU, a1 = a0 + TAU / n, am = (a0 + a1) / 2;
      K.col(i % 2 ? mul(col, 0.94) : col);
      K.grid(1, rows, (u, v) => { const a = u ? a1 : a0, rr = Math.max(0.01, R(v)); return [x + Math.cos(a) * rr, y + h * v, z + Math.sin(a) * rr, 0.82 + 0.3 * v]; }, { n: (p, q) => [Math.cos(am), (r / h) * 1.1, Math.sin(am)], su: r, sv: h });
    }
  } else K.lathe(x, y, z, prof, n, { crease: 0, a0: o.a0 || 0 });
  K.mat(o.under ?? 0x7a5a40, 'plain'); K.lathe(x, y, z, [[0, 0.1, 0.6], [r, -0.05, 0.8], [r, 0.02]], n, { a0: o.a0 || 0 });
  if (o.ribs) {
    K.mat(o.rib ?? GOLD.deep, 'plain', CFX.enamel);
    for (let i = 0; i < o.ribs; i++) { const a = (o.a0 || 0) + (i / o.ribs) * TAU; K.tube([0, 0.2, 0.4, 0.6, 0.85].map((t) => [x + Math.cos(a) * (R(t) + 0.03), y + h * t, z + Math.sin(a) * (R(t) + 0.03)]), (t) => (o.rw ?? 0.12) * (1 - t * 0.6), 4); }
  }
  if (o.fin !== false) finial(K, x, y + h * 0.9, z, o.fin ?? Math.max(0.6, r * 0.35));
  return R;
}

/** Smooth gilded hip roof over half extents hw, hd. */
export function goldHip(K, hw, hd, y, rise, o = {}) {
  const run = o.run ?? Math.min(hw, hd), fl = o.flare ?? 0.35, col = o.col ?? GOLD.roof, rows = 5;
  const Y = (t) => y + rise * lerpN(t, t * t, fl);
  for (let i = 0; i < 4; i++) {
    const a = i % 2 ? hd : hw, b = i % 2 ? hw : hd;
    K.push(0, 0, 0, i * HP);
    K.mat(col, o.tex || 'plain', o.fx ?? CFX.enamel);
    K.grid(1, rows, (u, v) => [(u * 2 - 1) * Math.max(0.005, a - run * v), Y(v), b - run * v, 0.84 + 0.26 * v], { su: a * 2, sv: rise * 1.4 });
    if (o.seams !== false) {
      K.mat(o.rib ?? GOLD.deep, 'plain', CFX.enamel);
      const gap = o.gap ?? 1.6, n = Math.floor((a * 2) / gap);
      for (let k = 1; k < n; k++) {
        const u = -a + (k * a * 2) / n, tm = Math.min(1, (a - Math.abs(u)) / run) * 0.95; if (tm < 0.2) continue;
        const w = o.sw ?? 0.07;
        K.grid(1, 3, (q, v) => [u + (q - 0.5) * w * 2, Y(v * tm) + 0.05, b - run * v * tm + 0.05]);
      }
    }
    K.mat(o.rib ?? GOLD.deep, 'plain', CFX.enamel);
    K.tube([0, 0.25, 0.5, 0.75, 1].map((t) => [a - run * t, Y(t) + 0.06, b - run * t]), o.rw ?? 0.16, 4);
    K.pop();
  }
  K.mat(o.trim ?? GOLD.cream, 'stone'); blk(K, 0, y - 0.12, 0, hw * 2, 0.3, hd * 2);
  const tw = hw - run, td = hd - run, ty = Y(1);
  if (tw > 0.1 && td > 0.1) { K.mat(o.deck ?? mul(col, 0.75)); blk(K, 0, ty, 0, tw * 2 + 0.1, 0.2, td * 2 + 0.1); }
  else if (tw > 0.1 || td > 0.1) { K.mat(o.rib ?? GOLD.deep, 'plain', CFX.enamel); K.tube([[-tw, ty + 0.08, -td], [tw, ty + 0.08, td]], o.rw ?? 0.16, 5); }
  return ty;
}
const lerpN = (a, b, t) => a + (b - a) * t;

/** Sun emblem of Saffron on the XY plane. */
export function sunMark(K, x, y, z, r, col = GOLD.trim, d = 0.1) {
  K.mat(col, 'plain', FX.gloss);
  K.push(x, y, z, 0, HP); K.cyl(0, 0, 0, r * 0.55, r * 0.5, d * 1.6, 16, { b: 0 }); K.pop();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU, l = i % 2 ? 0.85 : 1.05, c = Math.cos(a), s = Math.sin(a), w = 0.16;
    K.extrude([[x + c * r * 0.6 - s * r * w, y + s * r * 0.6 + c * r * w], [x + c * r * l, y + s * r * l], [x + c * r * 0.6 + s * r * w, y + s * r * 0.6 - c * r * w]], z, z + d, { b: 0, back: false });
  }
}
export const SUN_PTS = Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * TAU, q = i % 2 ? 0.5 : 1.1; return [Math.cos(a) * q, Math.sin(a) * q]; });
