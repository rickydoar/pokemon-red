import * as THREE from 'three';
import { rng, clamp, lerp, smooth } from '../../../../../core.js';
import { QUALITY } from '../../../../../hd/shared.js';
import { Kit, FX, mix, mul, rgb, curve, sag, archPts, roundRect, chamferRect, circlePts } from '../../../../../hd/town/kit.js';
import { mesh, clothMat, makeSmoke } from '../../../../../hd/town/mat.js';
import { PAL, FLOWERS, label } from '../../../../../hd/town/parts.js';
import { CFX, civicMat, RigidKit, waveMesh, Atlas } from '../../../../../hd/world/civic/mat.js';
import * as c from '../../../../../hd/world/civic/common.js';
import { Foliage } from '../../../../../hd/world/regions/cape/foliage.js';
import { Foam } from '../../../../../hd/world/regions/cape/fx.js';

// Shared building kit for Cycling Road: merged static chunks, moving parts, cloth and signage.

export { FX, CFX, PAL, FLOWERS, mix, mul, rgb, curve, sag, archPts, roundRect, chamferRect, circlePts, c, clamp, lerp, smooth };
export const HP = Math.PI / 2, TAU = Math.PI * 2;
export const Q = clamp(QUALITY.k, 0.4, 1.4);
export const LOW = Q < 0.6;
export const seg = (n, min = 4) => Math.max(min, Math.round(n * clamp(0.5 + 0.5 * Q, 0.65, 1.15)));
export const count = (n, floor = 0.45) => Math.max(1, Math.round(n * Math.max(floor, Q)));

// Coastal racing colours.
export const COL = {
  red: 0xe8483a, orange: 0xf5892e, yellow: 0xf8c63a, teal: 0x1f9aa0, blue: 0x2f78c8, navy: 0x27406e,
  white: 0xfbf6ec, cream: 0xf4e6c8, steel: 0xc4ccd6, iron: 0x3a4252, rubber: 0x2c2e38, chrome: 0xd8dee8,
  wood: 0xb07c4e, woodDark: 0x7e5234, stone: 0xc8bca8, purple: 0x8a4ac8, lime: 0x9ad83a, pink: 0xe85a9a,
};
export const BUNTING = [COL.red, COL.yellow, COL.teal, COL.white, COL.blue, COL.orange];

export const paint = (K, col) => K.mat(col, 'plain', CFX.enamel);
export const gloss = (K, col) => K.mat(col, 'plain', FX.gloss);
export const wood = (K, col = COL.wood) => K.mat(K.vary(col, 0.06), 'wood');
export const lampOn = (K, col = 0xffc878) => K.mat(col, 'plain', CFX.lamp);

/** Disc whose axis is X, centred at (x, y, z). */
export function xdisc(K, x, y, z, r, w, n = 12, b = 0) { K.push(x, y, z, 0, 0, -HP); K.cyl(0, -w / 2, 0, r, r, w, n, { b, bottom: true }); K.pop(); }
/** Ring in the YZ plane. */
export function xring(K, x, y, z, R, r, n = 16, rs = 5, arc = TAU, a0 = 0) { K.push(x, y, z, -HP, 0, a0); K.torus(0, 0, 0, R, r, n, rs, arc); K.pop(); }

/** Chevron outline pointing along +X in the XY plane. */
export const chevron = (w, h, t) => [[-w / 2, h / 2], [-w / 2 + t, h / 2], [w / 2, 0], [-w / 2 + t, -h / 2], [-w / 2, -h / 2], [w / 2 - t, 0]];

/** A frame mapping local (a, b) to world [x, z]. */
export const frame = (x, z, ry) => { const co = Math.cos(ry), si = Math.sin(ry); return (a, b = 0) => [x + a * co + b * si, z - a * si + b * co]; };

export function makeBuilder(ctx) {
  const { A, F, D } = ctx;
  const root = new THREE.Group(); root.name = 'cycling-scenery';
  const solid = new THREE.Group(); solid.name = 'cycling-props'; root.add(solid);
  const atlas = new Atlas(2048, 2048), T = new Kit(3), cloth = new Kit(4), wave = new Kit(5), rigid = new RigidKit();
  const anims = [], smoke = [], far = [];
  let mow = () => {}, seed = 1700;
  ctx.site.chunk(0, 0, 0, 0, (C) => { mow = C.mow; });

  const text = (K, str, x, y, z, w, h, o = {}, px = 96) => { px = Math.min(px, Math.round(640 / (w / h))); T.M.copy(K.M); T.NM.copy(K.NM); label(T, atlas.get(str, w / h, o, px), x, y, z, w, h); };

  // Same surface the town and civic props expect.
  const ctxAt = (K, x, y, z, ry) => {
    const w = frame(x, z, ry);
    const C = {
      K, W: cloth, F2: wave, F, smoke, area: A,
      text: (str, a, b, d, ww, hh, o, px) => text(K, str, a, b, d, ww, hh, o, px),
      label: (str, a, b, d, ww, hh, o, px) => text(K, str, a, b, d, ww, hh, { style: 'serif', ...o }, px),
      spin: (a, b, d, axis, speed, fn, swing = 0, r = 0) => rigid.part(K, a, b, d, axis, speed, fn, swing, r),
      puff: (a, b, d) => smoke.push(K.world(a, b, d)),
      add: (o) => root.add(o), anim: (f) => anims.push(f),
      circ: (a, b, r, t = 0) => { const [X, Z] = w(a, b); A.circ(X, Z, r, t); },
      rect: (a, b, hw, hd, r = 0, t = 0) => { const [X, Z] = w(a, b); A.rect(X, Z, hw, hd, ry + r, t); },
      block: (a, b, r) => { const [X, Z] = w(a, b); ctx.take(X, Z, r); },
      mow: (a, b, hw, hd, r = 0, keep = 0) => { const [X, Z] = w(a, b); mow(X, Z, hw, hd, ry + r, keep); },
      gy: (a, b) => { const [X, Z] = w(a, b); return F.height(X, Z) - y; },
      w,
      /** Build in a child frame standing on the ground. */
      put(a, b, r, fn, y0) {
        const [X, Z] = w(a, b), Y = y0 ?? F.height(X, Z);
        K.push(a, Y - y, b, r); cloth.push(a, Y - y, b, r);
        const out = fn(ctxAt(K, X, Y, Z, ry + r));
        K.pop(); cloth.pop();
        return out;
      },
    };
    return C;
  };

  const B = {
    ctx, A, F, D, root, solid, R: rng(1717), wy: ctx.WATER_Y,
    leaves: new Foliage(), foam: new Foam(ctx.WATER_Y),
    h: (x, z) => F.height(x, z),
    edge: (x, z) => D.walk.d(x, z, 80),
    rnd: (a, b) => a + (b - a) * B.R(),
    pick: (l) => l[Math.floor(B.R() * l.length)],
    take: ctx.take, free: ctx.free, add: ctx.add, mow: (...a) => mow(...a),
    anim: (f) => anims.push(f),
    /** One merged static mesh. fn(C) runs in world space. */
    chunk(fn, { cast = true, reflect = true, dist = 0 } = {}) {
      const K = new Kit(seed++);
      fn(ctxAt(K, 0, 0, 0, 0), K);
      if (K.n) {
        const m = mesh(K, civicMat(), { cast }); m.matrixAutoUpdate = false;
        if (!reflect) m.userData.noReflect = true;
        solid.add(m);
        if (dist) far.push({ m, s: m.geometry.boundingSphere, d: dist * (0.6 + 0.4 * Q) });
      }
      K.release();
    },
    /** Lowest ground under a disc, so props on slopes never float. */
    low(x, z, r) { let y = F.height(x, z); for (let i = 0; i < 6; i++) y = Math.min(y, F.height(x + Math.cos(i) * r, z + Math.sin(i) * r)); return y; },
    finish() {
      if (T.n) { const m = mesh(T, atlas.material(), { cast: false }); m.matrixAutoUpdate = false; m.userData.noReflect = true; root.add(m); }
      if (cloth.n) { const m = mesh(cloth, clothMat()); m.matrixAutoUpdate = false; m.userData.noReflect = true; root.add(m); }
      for (const m of [rigid.build(), waveMesh(wave)]) if (m) { m.matrixAutoUpdate = false; m.userData.noReflect = true; root.add(m); }
      for (const k of [T, cloth, wave, rigid]) k.release();
      const lv = B.leaves.build(); if (lv) root.add(lv);
      if (B.foam.p.length) root.add(B.foam.build());
      if (smoke.length) root.add(makeSmoke(smoke, count(8)));
      const update = (dt, t, cam) => {
        for (const f of anims) f(dt || 0, t || 0, cam);
        if (cam) for (const q of far) q.m.visible = q.s.center.distanceTo(cam.position) - q.s.radius < q.d;
      };
      update(0, 0);
      ctx.part({ object: root, update });
    },
  };
  return B;
}

/** Two-sided sign board centred on the origin plane. */
export function board(C, str, x, y, z, w, h, o = {}) {
  const d = o.d ?? 0.1;
  c.sign(C, str, x, y, z - d / 2, w, h, { ...o, d });
  if (o.both !== false) { C.K.push(x, y, z - d / 2, Math.PI); C.text(o.back || str, 0, 0, 0.012, w, h, o.backO || o, o.px); C.K.pop(); }
}

/** Sign on two posts. */
export function postSign(C, str, w, h, y, o = {}) {
  const { K } = C;
  for (const s of [-1, 1]) { K.mat(o.post ?? COL.iron, o.postTex || 'plain', o.postTex ? 0 : FX.gloss); K.cyl(s * w * 0.36, -0.4, -0.1, 0.06, 0.06, y + h * 0.3 + 0.4, 6); }
  board(C, str, 0, y, 0, w, h, o);
}

/** Windsock streaming downwind from a mast top. */
export function windsock(C, x, y, z, len = 2.2, c1 = COL.orange, c2 = COL.white) {
  const p = C.K.world(x, y, z), W = C.F2;
  W.M.identity(); W.NM.identity(); W.push(p.x, p.y, p.z, -0.64);
  W.mat(c1, 'cloth'); W.phase = W.R();
  const n = 5, m = 8, R0 = len * 0.15;
  for (let i = 0; i < n; i++) {
    W.col(i % 2 ? c2 : c1);
    const base = W.n;
    for (let k = 0; k <= 1; k++) for (let j = 0; j <= m; j++) {
      const u = (i + k) / n, a = (j / m) * TAU, r = R0 * (1 - u * 0.55);
      W.sway = u * len * 0.09; W.fx = u * len;
      W.v(0.15 + u * len, Math.cos(a) * r - u * u * 0.25, Math.sin(a) * r, 0, Math.cos(a) * 0.5, 0.9, u, j / m, 0.85 + 0.15 * Math.cos(a));
    }
    for (let j = 0; j < m; j++) W.quad(base + j, base + j + 1, base + m + 2 + j, base + m + 1 + j);
  }
  W.sway = 0; W.fx = 0; W.pop();
}
