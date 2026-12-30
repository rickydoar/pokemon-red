import * as THREE from 'three';
import { Kit, FX, mix, mul, rgb, curve, sag, chamferRect, circlePts } from '../../../../../hd/town/kit.js';
import { townMat, mesh } from '../../../../../hd/town/mat.js';
import { label, flower, leaf, tuft, bush } from '../../../../../hd/town/parts.js';
import { CFX, civicMat, RigidKit, waveMesh, Atlas } from '../../../../../hd/world/civic/mat.js';
import { clothGrid, sync } from '../../../../../hd/world/civic/common.js';
import { Leaves } from '../../../../../hd/world/regions/cerulean/leaves.js';
import { QUALITY } from '../../../../../hd/shared.js';
import { rng } from '../../../../../core.js';
import { walkDist, pondDist, outside } from './ground.js';

// Shared palette, batching and architectural parts for Fuchsia City.

export { FX, CFX, mix, mul, curve, sag, circlePts, flower, leaf, tuft };
export const HP = Math.PI / 2, TAU = Math.PI * 2;
export const Q = Math.max(0.4, Math.min(1.3, QUALITY.k));
export const qn = (n, min = 1) => Math.max(min, Math.round(n * Q));
export const seg = (n, min = 4) => Math.max(min, Math.round(n * Math.min(1.15, 0.5 + 0.5 * Q)));
export const NB = { b: 0 }; // unbevelled box

export const P = {
  rose: 0xc8507a, roseLight: 0xe07a9c, plum: 0x8e3a66, wine: 0x6e2c52,
  blush: 0xf6c4cc, blush2: 0xf2b0bc, cream: 0xfbeedd, white: 0xfff6ee,
  wood: 0x8a5a3c, woodDark: 0x5e3c30, woodLight: 0xb98458, deck: 0xc49264,
  lacquer: 0xc8446a, gold: 0xe8b04a, ink: 0x3a2e3a,
  stone: 0xc4b8aa, stoneDark: 0xa2968c, stoneLight: 0xdcd0c0,
  lamp: 0xffb868, lampPink: 0xff7a9a, lampRed: 0xff6a48,
  bamboo: 0x8aa84a, bambooDry: 0xc8b070, straw: 0xd8b46a, strawDark: 0xb08a48,
  khaki: 0xc8b080, olive: 0x6a7a3e, log: 0xa8744a,
  leaf: 0x4f9440, leafDark: 0x357a44, leafLight: 0x7cb448,
  water: 0x3aa8c0,
};
export const BLOOMS = [0xff6a9a, 0xff9ac0, 0xfff0f4, 0xe84a8a];
export const BLOOMS2 = [0xc08aff, 0xff9ad0, 0xfff4f0];
export const BLOOMS3 = [0xffc84a, 0xfff4dc, 0xff8a6a];
export const STONES = [0xc4b6a6, 0xb4aa9e, 0xcebfae, 0xaaa29a];

export const lacquer = (K, c = P.lacquer) => K.mat(c, 'plain', CFX.enamel);
export const gold = (K, c = P.gold) => K.mat(c, 'plain', FX.gloss);
export const lamp = (K, c = P.lamp) => K.mat(c, 'plain', CFX.lamp);

// ---------------------------------------------------------------- batching
/** Collects props into a few merged chunks and owns the shared cloth, moving parts, signs and foliage. */
export function makeWorks(ctx) {
  const { A, D, F, site } = ctx;
  const cells = new Map(), CELL = 44;
  const cloth = new Kit(9), rigid = new RigidKit(), T = new Kit(5), atlas = new Atlas(2048, 1024);
  const leaves = new Leaves(), anims = [], extra = new THREE.Group();
  extra.name = 'fuchsia-extra';
  const R = rng(4242);
  const h = (x, z) => F.height(x, z);

  const cell = (x, z, flat) => { const k = (flat ? 'f' : '') + Math.floor((x + 22) / CELL) + ',' + Math.floor((z + 10) / CELL); let l = cells.get(k); if (!l) cells.set(k, (l = [])); return l; };

  const dress = (C) => {
    const K = C.K;
    C.F2 = cloth;
    C.spin = (x, y, z, axis, speed, fn, swing = 0, ry = 0) => rigid.part(K, x, y, z, axis, speed, fn, swing, ry);
    C.text = (text, x, y, z, w, hh, o, px) => { T.M.copy(K.M); T.NM.copy(K.NM); label(T, atlas.get(text, w / hh, o, px), x, y, z, w, hh); };
    C.puff = (x, y, z) => C.smoke.push(K.world(x, y, z));
    C.clump = (x, y, z, rx, ry, rz, o) => { const p = K.world(x, y, z); leaves.clump(p.x, p.y, p.z, rx, ry, rz, o); };
    C.hang = (x, y, z, yaw, w, hh, o) => { const p = K.world(x, y, z), e = K.M.elements; leaves.hang(p.x, p.y, p.z, yaw + Math.atan2(e[8], e[10]), w, hh, o); };
    C.X = X;
    return C;
  };

  // keep-clear discs that do not depend on quality
  const keep = [];
  for (const p of Object.values(D.at)) keep.push([p[0], p[1], 2.6]);
  for (const f of D.finds) keep.push([f.at[0], f.at[1], 3]);
  for (const b of D.buildings) keep.push([b.door.x, b.door.z, 3]);
  for (const p of Object.values(D.portals)) keep.push([p.x, p.z, 4], [p.spawn.x, p.spawn.z, 3]);
  const taken = [];
  const bDist = (x, z) => {
    let d = 1e9;
    for (const b of D.buildings) {
      const dx = x - b.x, dz = z - b.z, c = Math.cos(b.ry), s = Math.sin(b.ry);
      const qx = Math.abs(dx * c - dz * s) - b.w / 2, qz = Math.abs(dx * s + dz * c) - b.d / 2;
      d = Math.min(d, Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0));
    }
    for (const p of D.plan.PENS) {
      const qx = Math.abs(x - p.x) - p.hw, qz = Math.abs(z - p.z) - p.hd;
      d = Math.min(d, Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0));
    }
    return d;
  };

  const X = {
    ctx, A, D, F, R, h, leaves, cloth, extra, anims, bDist,
    rnd: (a, b) => a + (b - a) * R(),
    pick: (l) => l[Math.floor(R() * l.length)],
    /** Queue a prop standing on the ground at (x, z). fn(K, C). */
    put(x, z, ry, fn, o = {}) {
      const y = o.y ?? h(x, z);
      cell(x, z).push((C) => C.put(x, z, ry, (Q2) => { dress(Q2); fn(Q2.K, Q2); }, y));
      if (o.r) A.circ(x, z, o.r, o.tall || 0);
      if (o.box) A.rect(x, z, o.box[0], o.box[1], ry, o.tall || 0);
      const sp = o.space ?? o.r ?? (o.box ? Math.max(...o.box) : 0);
      if (sp) taken.push([x, z, sp]);
      if (o.mow) cell(x, z).push((C) => C.mow(x, z, o.mow[0], o.mow[1], ry, o.mow[2] || 0));
    },
    /** Queue geometry in world coordinates, filed under (x, z). `flat` detail casts no shadow. */
    raw(x, z, fn, flat = false) { cell(x, z, flat).push((C) => fn(C.K, C)); },
    take(x, z, r) { taken.push([x, z, r]); },
    /** Is (x, z) clear of paths, buildings, people and other props by r? */
    clear(x, z, r, o = {}) {
      if (walkDist(x, z) < r + (o.walk ?? 0.4)) return false;
      if (bDist(x, z) < r + (o.gap ?? 0.8)) return false;
      if (pondDist(x, z) < r + 1.5) return false;
      if (z < 44 && outside(x, z) > -(r + (o.wall ?? 0.6))) return false;
      for (const [a, b, q] of keep) if (Math.hypot(a - x, b - z) < q + r) return false;
      for (const [a, b, q] of taken) if (Math.hypot(a - x, b - z) < q + r) return false;
      return true;
    },
    tree(kind, x, z, s = 1, o = {}) {
      ctx.add(kind, x, z, s, o);
      if (!o.free) { A.circ(x, z, Math.max(0.3, 0.45 * s), 6); taken.push([x, z, o.space ?? 2.2 * s]); }
    },
    obj(m) { if (m) extra.add(m); return m; },
    finish() {
      const kids = site.object.children;
      for (const [k, l] of cells) {
        const n0 = kids.length, flat = k[0] === 'f';
        site.chunk(0, 0, 0, 0, (C) => { dress(C); for (const f of l) f(C); }, flat ? 110 : 300);
        const m = kids[n0]; if (!m) continue;
        if (flat) m.castShadow = false;
        // only what stands near the shore is worth mirroring in the sea
        if (flat || m.geometry.boundingBox.max.z < 30) m.userData.noReflect = true;
      }
      for (const m of kids) if (m.isMesh && m.material === townMat()) m.material = civicMat();
      if (T.n) { const m = mesh(T, atlas.material(), { cast: false }); m.matrixAutoUpdate = false; extra.add(m); }
      T.release();
      for (const m of [rigid.build(), waveMesh(cloth)]) if (m) { m.matrixAutoUpdate = false; extra.add(m); }
      rigid.release(); cloth.release();
      X.obj(leaves.build());
      ctx.part({ object: extra, update(dt, t, cam) { for (const f of anims) f(dt, t || 0, cam); } });
    },
  };
  return X;
}

// ---------------------------------------------------------------- roofs
const up = (p, n) => (n[1] < 0 ? [-n[0], -n[1], -n[2]] : n);
const down = () => [0, -1, 0];

/**
 * Swept hip roof with upturned corners. (hw, hd) are half extents at the eave, ridge along X.
 * o.top = [tx, tz] leaves an opening for an upper storey. o.gable > 0 adds a hip-and-gable crown.
 */
export function roof(K, x, y, z, hw, hd, h, o = {}) {
  const col = o.col ?? P.rose, rib = o.rib ?? mul(col, 1.18), edge = o.edge ?? P.woodDark, trim = o.trim ?? mul(col, 0.72);
  const lift = o.lift ?? Math.min(1.2, h * 0.4), th = o.th ?? 0.16;
  const rx = o.top ? o.top[0] : o.ridge ?? Math.max(0, hw - hd * 0.85), rz = o.top ? o.top[1] : 0;
  const nu = o.nu ?? (seg(Math.max(6, Math.min(14, Math.round(hw * 2.2))), 4) & ~1), nv = o.nv ?? 5;
  const bend = o.bend ?? 0.7;
  const prof = (t) => h * ((1 - bend) * t + bend * t * t);
  const Pt = (f, s, t) => {
    const ex = hw + (rx - hw) * t, ez = hd + (rz - hd) * t;
    const c = Math.pow(Math.abs(s), 3) * (1 - t) * (1 - t), fl = 1 + (o.flare ?? 0.05) * c;
    const yy = y + prof(t) + lift * c + lift * 0.18 * (1 - t) ** 4;
    if (f === 0) return [x + s * ex * fl, yy, z + ez * fl];
    if (f === 1) return [x + ex * fl, yy, z - s * ez * fl];
    if (f === 2) return [x - s * ex * fl, yy, z - ez * fl];
    return [x - ex * fl, yy, z + s * ez * fl];
  };
  const fx = o.fx ?? CFX.enamel;
  for (let f = 0; f < 4; f++) {
    const span = f % 2 ? hd : hw, run = f % 2 ? hw - rx : hd - rz, len = Math.hypot(run, h);
    const n = f % 2 ? Math.max(4, Math.round((nu * hd) / hw)) : nu;
    K.mat(col, o.tex || 'shingle', fx);
    K.grid(n, nv, (u, v) => [...Pt(f, u * 2 - 1, v), 0.82 + 0.26 * v], { su: span * 2, sv: len, n: up });
    if (!o.simple && Q > 0.5) {
      const ribs = Math.max(2, Math.round((span * 2) / ((o.gap ?? 0.55) / Math.min(1, Q))));
      K.mat(rib, 'clay', fx);
      const rr = o.rr ?? 0.07;
      for (let i = 1; i < ribs; i++) {
        const s = (i / ribs) * 2 - 1;
        // a three-sided roll following the slope
        const base = K.n, m = 4;
        for (let k = 0; k <= m; k++) {
          const t = (k / m) * 0.97, p = Pt(f, s, t), w = rr * (1 - t * 0.35), ax = f % 2 ? 0 : 1, az = f % 2 ? 1 : 0;
          const ox = f === 1 ? 0.4 : f === 3 ? -0.4 : 0, oz = f === 0 ? 0.4 : f === 2 ? -0.4 : 0;
          K.v(p[0] - ax * w, p[1] - 0.01, p[2] - az * w, -ax + ox, 0.5, -az + oz, 0, t * len, 0.7);
          K.v(p[0], p[1] + w, p[2], ox, 1, oz, 0.1, t * len, 1.1);
          K.v(p[0] + ax * w, p[1] - 0.01, p[2] + az * w, ax + ox, 0.5, az + oz, 0.2, t * len, 0.7);
          if (k) { const a = base + (k - 1) * 3; K.quad(a, a + 1, a + 4, a + 3); K.quad(a + 1, a + 2, a + 5, a + 4); }
        }
      }
    }
    K.mat(o.under ?? P.woodDark, 'planks');
    K.grid(Math.max(4, n >> 1), 2, (u, v) => { const p = Pt(f, u * 2 - 1, v * (o.top ? 1 : 0.7)); return [p[0], p[1] - th, p[2], 0.75]; }, { n: down, su: span * 2, sv: len });
    K.mat(edge, o.edgeTex || 'wood', o.edgeFx || 0);
    const e = []; for (let i = 0; i <= n; i++) { const p = Pt(f, (i / n) * 2 - 1, 0); e.push([p[0], p[1] - th * 0.5, p[2]]); }
    K.sweep(e, [[-th * 0.4, -th * 0.6], [th * 0.4, -th * 0.6], [th * 0.4, th * 0.6], [-th * 0.4, th * 0.6]], { cap: false });
    // hip ridge
    const pts = []; for (let i = 0; i <= 5; i++) { const p = Pt(f, 1, i / 5); pts.push([p[0], p[1] + 0.05, p[2]]); }
    K.mat(trim, 'clay', fx); K.tube(pts, (t) => th * (0.85 - t * 0.35), 5);
    if (o.horns !== false) {
      const p = Pt(f, 1, 0), ox = p[0] - x, oz = p[2] - z, ol = Math.hypot(ox, oz) || 1, e2 = th * (o.horn ?? 2.6);
      K.mat(o.hornCol ?? trim, 'plain', o.hornCol ? FX.gloss : fx);
      K.tube(curve([[p[0] - (ox / ol) * e2 * 0.4, p[1] + 0.03, p[2] - (oz / ol) * e2 * 0.4], [p[0] + (ox / ol) * e2 * 0.45, p[1] + e2 * 0.25, p[2] + (oz / ol) * e2 * 0.45], [p[0] + (ox / ol) * e2 * 0.75, p[1] + e2 * 0.85, p[2] + (oz / ol) * e2 * 0.75]], 4), (t) => th * (0.85 - t * 0.7), 5);
    }
  }
  if (!o.top) {
    K.mat(o.under ?? P.woodDark, 'planks');
    const cy = y + prof(0.7) - th, cw = hw + (rx - hw) * 0.7, cd = hd * 0.3;
    K.face([[x - cw, cy, z - cd], [x + cw, cy, z - cd], [x + cw, cy, z + cd], [x - cw, cy, z + cd]], [0, -1, 0], 0.7);
    if (rx > 0.05) {
      const rw = o.rw ?? th * 2;
      K.mat(trim, 'clay', fx); K.box(x, y + h + rw * 0.3, z, rx * 2 + rw, rw, rw, { b: rw * 0.25 });
      K.mat(o.hornCol ?? mul(trim, 1.2), 'clay', o.hornCol ? FX.gloss : fx); K.box(x, y + h + rw * 0.85, z, rx * 2 + rw * 0.6, rw * 0.3, rw * 0.6, { b: 0 });
      for (const s of [-1, 1]) {
        K.mat(o.hornCol ?? trim, 'plain', o.hornCol ? FX.gloss : fx);
        const e = rw * 2.6;
        K.tube(curve([[x + s * (rx - rw * 0.3), y + h + rw * 0.3, z], [x + s * (rx + e * 0.5), y + h + e * 0.5, z], [x + s * (rx + e * 0.4), y + h + e * 1.1, z]], 5), (t) => rw * (0.6 - t * 0.42), 6, { cap: true });
      }
    }
  } else if (o.deck) { K.mat(o.deck, 'plain'); K.box(x, y + h, z, rx * 2 + 0.1, 0.12, rz * 2 + 0.1, NB); }
  return { top: y + h, rx, rz, at: Pt, yAt: (d) => y + prof(Math.max(0, Math.min(1, (hd - d) / (hd - rz)))) };
}

/** Swept gable roof, ridge along X from -hl to hl. Returns the underside height at distance d from the ridge. */
export function gable(K, hl, hd, y, h, o = {}) {
  const col = o.col ?? P.rose, th = o.th ?? 0.18, bend = o.bend ?? 0.6, fx = o.fx ?? CFX.enamel, kick = o.kick ?? h * 0.12;
  const Y = (d) => { const t = 1 - Math.min(1, Math.abs(d) / hd); return y + h * ((1 - bend) * t + bend * t * t) + kick * (1 - t) ** 5; };
  const len = Math.hypot(hd, h), nv = o.nv ?? 6;
  for (const s of [1, -1]) {
    K.mat(col, o.tex || 'shingle', fx);
    K.grid(2, nv, (u, v) => [-hl + 2 * hl * u, Y(hd * (1 - v)) + th, s * hd * (1 - v), 0.82 + 0.26 * v], { su: hl * 2, sv: len, n: up });
    if (!o.simple && Q > 0.5) {
      const ribs = Math.max(2, Math.round((hl * 2) / ((o.gap ?? 0.5) / Math.min(1, Q)))), rr = o.rr ?? 0.07;
      K.mat(o.rib ?? mul(col, 1.18), 'clay', fx);
      for (let i = 0; i < ribs; i++) {
        const px = -hl + ((i + 0.5) / ribs) * hl * 2, base = K.n;
        for (let k = 0; k <= 4; k++) {
          const d = hd * (1 - k / 4), py = Y(d) + th;
          K.v(px - rr, py - 0.01, s * d, -1, 0.5, s * 0.4, 0, k, 0.7); K.v(px, py + rr, s * d, 0, 1, s * 0.4, 0.1, k, 1.1); K.v(px + rr, py - 0.01, s * d, 1, 0.5, s * 0.4, 0.2, k, 0.7);
          if (k) { const a = base + (k - 1) * 3; K.quad(a, a + 1, a + 4, a + 3); K.quad(a + 1, a + 2, a + 5, a + 4); }
        }
      }
    }
    K.mat(o.under ?? P.woodDark, 'planks');
    K.grid(1, nv, (u, v) => [-hl + 2 * hl * u, Y(hd * (1 - v)), s * hd * (1 - v), 0.75], { su: hl * 2, sv: len, n: down });
    K.mat(o.edge ?? P.woodDark, 'wood'); K.box(0, Y(hd) + th / 2, s * hd, hl * 2, th + 0.08, 0.1, NB);
    for (const e of [-1, 1]) {
      if ((e < 0 && o.open0) || (e > 0 && o.open1)) continue;
      K.mat(o.barge ?? o.edge ?? P.woodDark, 'wood');
      const path = []; for (let i = 0; i <= nv; i++) { const d = (hd + 0.06) * (1 - i / nv); path.push([e * hl, Y(d) + th * 0.4, s * d]); }
      K.sweep(path, chamferRect(0.14, th + 0.22, 0.04));
    }
  }
  const rw = o.rw ?? 0.3;
  K.mat(o.trim ?? mul(col, 0.72), 'clay', fx); K.box(0, y + h + th + rw * 0.2, 0, hl * 2 + 0.2, rw, rw, { b: 0.06 });
  return { Y, top: y + h + th };
}

/** Triangular infill under a gable, in the XY plane at z = 0. */
export function gableWall(K, G, hd, y) {
  const c = K.v(0, y, 0, 0, 0, 1, 0, y, 0.95), ids = [K.v(-hd, y - 0.05, 0, 0, 0, 1, -hd, y, 0.9)];
  for (let i = 0; i <= 10; i++) { const u = -hd + (2 * hd * i) / 10, v = G.Y(u) + 0.06; ids.push(K.v(u, v, 0, 0, 0, 1, u, v, 0.8)); }
  ids.push(K.v(hd, y - 0.05, 0, 0, 0, 1, hd, y, 0.9));
  for (let i = 0; i < ids.length - 1; i++) K.otri(c, ids[i], ids[i + 1]);
}

/** Layered thatch over a hip. */
export function thatch(K, x, y, z, hw, hd, h, o = {}) {
  const col = o.col ?? P.straw, rx = o.ridge ?? Math.max(0, hw - hd), layers = o.layers ?? 4, th = o.th ?? 0.35;
  const Pt = (f, s, t, e = 0) => {
    const ex = hw + (rx - hw) * t + e, ez = hd * (1 - t) + e, yy = y + h * (t * 1.15 - 0.15 * t * t);
    if (f === 0) return [x + s * ex, yy, z + ez];
    if (f === 1) return [x + ex, yy, z - s * ez];
    if (f === 2) return [x - s * ex, yy, z - ez];
    return [x - ex, yy, z + s * ez];
  };
  for (let f = 0; f < 4; f++) {
    const span = f % 2 ? hd : hw, n = Math.max(4, Math.round(span * 3 * Math.min(1, Q))), len = Math.hypot(hd, h);
    for (let l = 0; l < layers; l++) {
      const t0 = l / layers, t1 = Math.min(1, (l + 1.25) / layers);
      K.mat(mix(col, P.strawDark, (l % 2) * 0.25 + K.rnd(0, 0.15)), 'thatch');
      K.grid(n, 2, (u, v) => {
        const t = t0 + (t1 - t0) * v, j = v === 0 ? 0.06 * Math.sin(u * 40 + l * 3 + f) : 0;
        const p = Pt(f, u * 2 - 1, t, 0.16 * (1 - v)); return [p[0], p[1] + 0.12 * (1 - v) + j, p[2], 1.12 - v * 0.4];
      }, { su: span * 2, sv: len / layers, n: up });
      K.grid(n, 1, (u, v) => { const j = 0.06 * Math.sin(u * 40 + l * 3 + f), p = Pt(f, u * 2 - 1, t0, 0.16 - v * 0.1); return [p[0], p[1] + 0.12 + j - v * (l ? 0.16 : th), p[2], 0.95 - v * 0.35]; }, { su: span * 2, sv: 0.3, n: (p, nn) => { const ox = p[0] - x, oz = p[2] - z; return nn[0] * ox + nn[2] * oz < 0 ? [-nn[0], -nn[1], -nn[2]] : nn; } });
    }
    K.mat(P.strawDark, 'thatch');
    K.grid(1, 1, (u, v) => { const p = Pt(f, u * 2 - 1, v); return [p[0], p[1] - th * 0.6 * (1 - v), p[2], 0.6]; }, { n: down, su: span * 2, sv: len });
    K.mat(mul(col, 0.85), 'thatch'); K.tube([0, 0.5, 1].map((t) => { const p = Pt(f, 1, t, 0.1); return [p[0], p[1] + 0.1, p[2]]; }), 0.16, 5);
  }
  K.mat(mul(P.strawDark, 0.9), 'thatch');
  if (rx > 0.05) K.tube([[x - rx - 0.3, y + h + 0.05, z], [x + rx + 0.3, y + h + 0.05, z]], 0.28, 7, { cap: true });
  return y + h;
}

/** Conical thatch. */
export function thatchCone(K, x, y, z, r, h, col = P.straw, n = 12) {
  for (let l = 0; l < 4; l++) {
    const t0 = l / 4, t1 = Math.min(1, (l + 1.3) / 4), R0 = r * (1 - t0) + 0.1;
    K.mat(mix(col, P.strawDark, (l % 2) * 0.2), 'thatch');
    K.lathe(x, y, z, [[R0 - 0.1, h * t0 - 0.12, 0.7], [R0, h * t0, 1.05], [r * (1 - t1), h * t1 + 0.02, 0.85]], n);
  }
  K.mat(P.strawDark, 'thatch'); K.lathe(x, y, z, [[0, h * 0.5, 0.5], [r, -0.15, 0.7]], n);
  K.mat(P.woodDark, 'wood'); K.lathe(x, y + h * 0.85, z, [[r * 0.2, 0], [0.06, h * 0.2], [0.03, h * 0.35], [0, h * 0.36]], 6);
}

export function finial(K, x, y, z, s = 1) {
  gold(K); K.lathe(x, y, z, [[0.8, 0], [0.8, 0.25], [0.55, 0.4], [1.0, 1.1], [0.75, 1.75], [0.3, 2.2], [0, 3.0]].map(([r, h]) => [r * s, h * s]), 8, { crease: 0.3 });
}
export function spire(K, x, y, z, h) {
  gold(K); const s = h / 4;
  K.lathe(x, y, z, [[0.5, -0.2], [0.45, 0.3], [0.2, 0.6], [0.1, 3.4], [0, 4]].map(([r, t]) => [r * s, t * s]), 8);
  for (let i = 0; i < 5; i++) { const r = (0.45 - i * 0.06) * s; K.lathe(x, y + (1.0 + i * 0.42) * s, z, [[0.1 * s, -0.1 * s], [r, 0], [0.1 * s, 0.1 * s]], 8); }
  K.ball(x, y + 3.3 * s, z, 0.24 * s, 0.3 * s, 0.24 * s, 8, 6, { ao: 0 });
}

// ---------------------------------------------------------------- lanterns
/** Ribbed paper lantern centred at (x, y, z). */
export function chochin(K, x, y, z, s = 1, col = P.lamp, o = {}) {
  const r = 0.26 * s, h = 0.34 * s * (o.tall || 1), n = o.n ?? 8;
  K.mat(col, 'plain', o.fx ?? CFX.lamp);
  if (o.lite) K.lathe(x, y, z, [[r * 0.55, -h, 0.75], [r, 0, 1.15], [r * 0.55, h, 0.75]], 6);
  else K.lathe(x, y, z, [[r * 0.55, -h, 0.7], [r * 0.88, -h * 0.6, 0.95], [r, -h * 0.15, 1.15], [r * 0.97, h * 0.25, 1.1], [r * 0.85, h * 0.65, 0.95], [r * 0.55, h, 0.7]], n, { crease: 0 });
  K.mat(P.ink);
  K.cyl(x, y + h - 0.02 * s, z, r * 0.6, r * 0.55, 0.08 * s, 6, { b: 0 });
  K.cyl(x, y - h - 0.06 * s, z, r * 0.55, r * 0.6, 0.08 * s, 6, { b: 0, bottom: true, top: false });
  if (o.band) { K.mat(o.band); K.lathe(x, y - h * 0.12, z, [[r * 1.02, 0], [r * 1.02, h * 0.24]], n); }
  if (o.tassel) { K.mat(o.tassel, 'cloth'); K.cyl(x, y - h - 0.4 * s, z, 0.05 * s, 0.015 * s, 0.34 * s, 4, { top: false }); }
  if (o.cord) { K.mat(P.ink); K.rod([x, y + h, z], [x, y + h + o.cord, z], 0.015, 0.015, 3, { top: false }); }
}

/** String of paper lanterns between two points. */
export function lanternLine(K, A, B, drop = 0.7, n = 7, cols = [P.lampPink, P.lamp], s = 0.75) {
  K.mat(P.ink); K.tube(sag(A, B, drop, 10), 0.018, 3);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    chochin(K, A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t - drop * 4 * t * (1 - t) - 0.36 * s, A[2] + (B[2] - A[2]) * t, s, cols[i % cols.length], { lite: true });
  }
}

/** Stone garden lantern. */
export function toro(K, s = 1, glow = P.lamp) {
  K.push(0, 0, 0, 0, 0, 0, s);
  const a0 = 0.52;
  K.mat(P.stoneDark, 'stone'); K.lathe(0, -0.2, 0, [[0.46, 0, 0.7], [0.46, 0.38], [0.3, 0.52], [0.18, 0.56]], 6, { a0 });
  K.mat(P.stone, 'stone'); K.lathe(0, 0.34, 0, [[0.17, 0, 0.8], [0.14, 0.35], [0.19, 0.4], [0.14, 0.46], [0.16, 0.8]], 8);
  K.mat(P.stoneLight, 'stone'); K.lathe(0, 1.12, 0, [[0.16, 0, 0.7], [0.42, 0.16], [0.42, 0.26, 1.05], [0, 0.26]], 6, { a0 });
  lamp(K, glow); K.lathe(0, 1.38, 0, [[0.22, 0, 0.85], [0.22, 0.2, 1.15], [0.22, 0.4, 0.85]], 6, { a0 });
  K.mat(P.stoneDark, 'stone');
  for (let i = 0; i < 6; i++) { const a = a0 + (i / 6) * TAU; K.box(Math.cos(a) * 0.26, 1.58, Math.sin(a) * 0.26, 0.08, 0.42, 0.08, NB); }
  K.mat(P.stone, 'stone'); K.lathe(0, 1.76, 0, [[0, 0.04, 0.6], [0.6, 0.02, 0.8], [0.64, 0.1, 1.05], [0.36, 0.2], [0.14, 0.42], [0, 0.44]], 6, { a0 });
  K.lathe(0, 2.18, 0, [[0.1, 0], [0.14, 0.1], [0.08, 0.22], [0, 0.3]], 6);
  K.pop();
}

/** Timber post with a hanging paper lantern toward +X. */
export function postLamp(K, h = 3.0, col = P.lampPink, twin = false) {
  K.mat(P.stoneDark, 'stone'); K.box(0, 0.1, 0, 0.42, 0.6, 0.42, { b: 0.05, ao: 0.3 });
  K.mat(P.woodDark, 'wood'); K.box(0, h / 2, 0, 0.16, h, 0.16, { b: 0.03, ao: 0.2 });
  const w = twin ? 1.7 : 1.0, cx = twin ? 0 : 0.35;
  K.box(cx, h - 0.2, 0, w, 0.12, 0.12, { b: 0.02 });
  for (const s of twin ? [-1, 1] : [1]) {
    K.mat(P.woodDark, 'wood'); K.beam([0, h - 0.7, 0], [s * 0.45, h - 0.24, 0], 0.08, 0.08, NB);
    chochin(K, s * 0.68, h - 0.72, 0, 0.95, col, { cord: 0.2, tassel: P.wine });
  }
  K.mat(P.plum, 'clay', CFX.enamel); K.lathe(0, h, 0, [[0.24, 0], [0.24, 0.05], [0, 0.25]], 4, { a0: 0.785 });
}

// ---------------------------------------------------------------- cloth and emblems
export const starPts = (r, n = 4, inner = 0.32, a0 = HP) => Array.from({ length: n * 2 }, (_, i) => { const a = a0 + (i / (n * 2)) * TAU, q = i % 2 ? r * inner : r; return [Math.cos(a) * q, Math.sin(a) * q]; });
export const blossomPts = (r, n = 5) => Array.from({ length: n * 6 }, (_, i) => { const a = HP + (i / (n * 6)) * TAU, q = r * (0.55 + 0.45 * Math.pow(Math.abs(Math.cos(((a - HP) * n) / 2)), 0.7)); return [Math.cos(a) * q, Math.sin(a) * q]; });
export const heartPts = (r) => Array.from({ length: 24 }, (_, i) => { const t = (i / 24) * TAU; return [(r * 16 * Math.sin(t) ** 3) / 16, (r * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))) / 16]; });

/** Flat fan-filled emblem on cloth. */
function mark(W, pts, at, amp, along) {
  for (const e of [0.02, -0.02]) {
    const c = at(0, 0); W.sway = amp(0, 0); W.fx = along(0, 0);
    const ci = W.v(c[0], c[1], c[2] + e, 0, 0, 1);
    const ids = pts.map(([a, b]) => { const q = at(a, b); W.sway = amp(a, b); W.fx = along(a, b); return W.v(q[0], q[1], q[2] + e, 0, 0, 1); });
    for (let i = 0; i < ids.length; i++) W.otri(ci, ids[i], ids[(i + 1) % ids.length]);
  }
  W.sway = 0;
}

/** Tall nobori banner on a pole; cloth hangs toward +X. */
export function nobori(C, h = 4.2, col = P.rose, o = {}) {
  const { K } = C, w = o.w ?? 0.75, len = o.len ?? h * 0.58, x0 = 0.1, y0 = h - 0.15;
  if (o.base !== false) { K.mat(P.stoneDark, 'stone'); K.box(0, 0.1, 0, 0.36, 0.5, 0.36, { b: 0.05 }); }
  K.mat(o.pole ?? P.woodDark, 'wood'); K.cyl(0, 0, 0, 0.05, 0.04, h + 0.1, 6);
  K.rod([0, y0, 0], [x0 + w + 0.08, y0, 0], 0.03, 0.03, 4);
  gold(K); K.ball(0, h + 0.15, 0, 0.08, 0.1, 0.08, 6, 4);
  sync(K, C.F2, (W) => {
    W.mat(col, 'cloth'); W.phase = W.R();
    const A = (u, v) => (0.02 + 0.16 * u) * (0.3 + v * 0.9) * (o.amp ?? 1), L = (u, v) => u * w * 1.5 + v * len;
    const at = (u, v, e = 0) => [x0 + u * w, y0 - v * len, e];
    clothGrid(W, 4, 10, (u, v) => at(u, v), A, L);
    W.col(o.trim ?? P.white);
    for (const [a, b] of [[0.04, 0.09], [0.9, 0.95]]) for (const e of [0.015, -0.015]) clothGrid(W, 4, 1, (u, v) => at(u, a + (b - a) * v, e), (u, v) => A(u, a + (b - a) * v), (u, v) => L(u, a + (b - a) * v));
    W.col(o.markCol ?? o.trim ?? P.white);
    const cv = o.markAt ?? 0.3, U = (a) => 0.5 + a / w, V = (b) => cv - b / len;
    mark(W, o.mark || blossomPts(w * 0.36), (a, b) => at(U(a), V(b)), (a, b) => A(U(a), V(b)), (a, b) => L(U(a), V(b)));
  });
}

/** Split shop curtain hanging from (x, y, z). */
export function noren(C, x, y, z, w, h, col, n = 3, o = {}) {
  const { K } = C;
  K.mat(o.rod ?? P.bambooDry, 'wood'); K.rod([x - w / 2 - 0.1, y, z], [x + w / 2 + 0.1, y, z], 0.03, 0.03, 5, { bottom: true });
  sync(K, C.F2, (W) => {
    W.mat(col, 'cloth'); W.phase = W.R();
    const pw = w / n, A = (u, v) => v * v * 0.08, L = (u, v) => v * h + u;
    for (let i = 0; i < n; i++) {
      const a = x - w / 2 + i * pw + 0.02, b = pw - 0.04;
      W.col(col); clothGrid(W, 3, 4, (u, v) => [a + u * b, y - v * h, z, 1 - v * 0.1], A, L);
      if (o.trim) { W.col(o.trim); for (const e of [0.012, -0.012]) clothGrid(W, 3, 1, (u, v) => [a + u * b, y - (0.82 + v * 0.08) * h, z + e], (u, v) => A(u, 0.82 + v * 0.08), (u, v) => L(u, 0.82 + v * 0.08)); }
      if (o.mark && (n % 2 === 0 || i === (n - 1) / 2 || o.all)) {
        W.col(o.markCol ?? P.white);
        mark(W, o.mark, (p, q) => [a + b / 2 + p, y - h * 0.45 + q, z], (p, q) => A(0.5, 0.45 - q / h), (p, q) => L(0.5, 0.45 - q / h));
      }
    }
  });
}

/** Carp streamer flying downwind from a point in K's frame. */
export function koinobori(C, x, y, z, len, r, col) {
  const p = C.K.world(x, y, z), W = C.F2;
  W.M.identity(); W.NM.identity(); W.push(p.x, p.y, p.z, -0.64);
  W.mat(col, 'cloth'); W.phase = W.R();
  const n = 8, m = 12, base = W.n;
  for (let i = 0; i <= m; i++) for (let j = 0; j <= n; j++) {
    const t = i / m, a = (j / n) * TAU, rr = r * (1 - t * 0.55) * (1 + 0.15 * Math.sin(t * 3));
    const tail = t > 0.8 ? (Math.abs(Math.sin(a)) * 0.25 * (t - 0.8)) / 0.2 : 0;
    W.sway = t * len * 0.12; W.fx = t * len * 1.2;
    W.c = rgb(i === 0 ? 0xffffff : i === 2 ? 0xffffff : i === 3 ? 0x2a2a3a : i > 4 && (i + j) % 2 ? mix(col, 0xffffff, 0.35) : col);
    W.v((t + tail) * len, Math.sin(a) * rr - t * t * len * 0.18, Math.cos(a) * rr, 0, Math.sin(a) * 0.5, Math.cos(a) + 0.3, t, j / n, 1);
  }
  for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const a = base + i * (n + 1) + j; W.quad(a, a + 1, a + n + 2, a + n + 1); }
  W.sway = 0; W.pop();
}

// ---------------------------------------------------------------- joinery
/** Paper screen with a lattice, on the XY plane. */
export function shoji(K, x, y, w, h, o = {}) {
  const z = o.z ?? 0.03, fr = o.frame ?? P.woodDark, lit = o.lit ?? true;
  if (lit) K.mat(o.paper ?? 0xe8b878, 'plain', CFX.lamp); else K.mat(o.paper ?? 0xf4ead8, 'cloth');
  const ids = [[-1, -1, 0.85], [1, -1, 0.85], [1, 1, 0.8], [-1, 1, 0.8]].map(([a, b, k]) => K.v(x + (a * w) / 2, y + (b * h) / 2, z, 0, 0, 1, a * w, b * h, k));
  const c = K.v(x, y - h * 0.05, z, 0, 0, 1, 0, 0, 1.15);
  for (let i = 0; i < 4; i++) K.otri(c, ids[i], ids[(i + 1) % 4]);
  K.mat(fr, 'wood');
  const t = o.t ?? 0.1;
  for (const s of [-1, 1]) { K.box(x + s * (w / 2 + t / 2 - 0.02), y, z + 0.04, t, h + t * 2 - 0.04, 0.12, { b: 0, skip: 'z' }); K.box(x, y + s * (h / 2 + t / 2 - 0.02), z + 0.05, w + t * 2, t, 0.14, { b: 0, skip: 'z' }); }
  const nx = o.nx ?? Math.max(2, Math.round(w / 0.32)), ny = o.ny ?? Math.max(2, Math.round(h / 0.4)), bar = o.bar ?? 0.035;
  K.col(o.bars ?? mul(fr, 1.25));
  for (let i = 1; i < nx; i++) K.box(x - w / 2 + (w * i) / nx, y, z + 0.025, o.mid && i === nx / 2 ? bar * 2.2 : bar, h, 0.04, { b: 0, skip: 'z' });
  for (let j = 1; j < ny; j++) K.box(x, y - h / 2 + (h * j) / ny, z + 0.03, w, bar, 0.04, { b: 0, skip: 'z' });
  if (o.kick) { K.mat(o.kick, 'boards'); K.box(x, y - h / 2 + 0.25, z + 0.05, w, 0.5, 0.06, { b: 0, skip: 'z' }); }
}

/** Round moon window with bars. */
export function moonWindow(K, x, y, r, o = {}) {
  const z = o.z ?? 0.03;
  K.mat(o.paper ?? 0xe8b878, 'plain', o.lit === false ? 0 : CFX.lamp);
  const c = K.v(x, y, z, 0, 0, 1, 0, 0, 1.15), ids = circlePts(r, 20).map(([a, b]) => K.v(x + a, y + b, z, 0, 0, 1, a, b, 0.8));
  for (let i = 0; i < 20; i++) K.otri(c, ids[i], ids[(i + 1) % 20]);
  K.mat(o.frame ?? P.woodDark, 'wood'); K.torus(x, y, z + 0.04, r + 0.04, o.t ?? 0.08, 20, 5);
  K.col(o.bars ?? mul(o.frame ?? P.woodDark, 1.2));
  for (const q of o.bars === null ? [] : [-0.5, -0.17, 0.17, 0.5]) { const l = 2 * Math.sqrt(1 - q * q) * r; K.box(x + q * r, y, z + 0.03, 0.04, l, 0.04, { b: 0, skip: 'z' }); }
  if (o.bars !== null) K.box(x, y - r * 0.3, z + 0.035, r * 1.9, 0.04, 0.04, { b: 0, skip: 'z' });
}

/** Vertical slats over a dark or lit backing. */
export function slats(K, x, y, w, h, col = P.wood, back = 0x3a2a2c, gap = 0.16, lit = false) {
  K.mat(back, 'plain', lit ? CFX.lamp : 0); K.face([[x - w / 2, y - h / 2, 0.02], [x + w / 2, y - h / 2, 0.02], [x + w / 2, y + h / 2, 0.02], [x - w / 2, y + h / 2, 0.02]], [0, 0, 1]);
  K.mat(col, 'wood'); const n = Math.max(2, Math.round(w / (gap * (Q < 0.6 ? 1.5 : 1))));
  for (let i = 0; i <= n; i++) K.box(x - w / 2 + (w * i) / n, y, 0.07, 0.06, h, 0.08, { b: 0, skip: 'zyY' });
  for (const s of [-1, 1]) K.box(x, y + (s * h) / 2, 0.08, w + 0.16, 0.1, 0.14, { b: 0, skip: 'z' });
}

/** Log between two points with pale cut ends. */
export function logBeam(K, a, b, r, col = P.log, n = 8) {
  K.mat(K.vary(col, 0.08), 'wood'); K.rod(a, b, r, r * 0.97, n, { top: false });
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d), u = d.map((v) => (v / l) * 0.01);
  K.mat(0xe0b482, 'wood');
  K.rod([b[0] - u[0], b[1] - u[1], b[2] - u[2]], [b[0] + u[0], b[1] + u[1], b[2] + u[2]], r * 0.9, r * 0.9, n, { b: 0 });
  K.rod([a[0] + u[0], a[1] + u[1], a[2] + u[2]], [a[0] - u[0], a[1] - u[1], a[2] - u[2]], r * 0.92, r * 0.92, n, { b: 0 });
}
/** Rope lashing around a vertical post. */
export function lash(K, x, y, z, r, n = 3, col = 0xd8bc84) {
  K.mat(col, 'rope'); for (let i = 0; i < n; i++) K.lathe(x, y + i * 0.08, z, [[r, 0], [r + 0.04, 0.04], [r, 0.08]], 8);
}

// ---------------------------------------------------------------- plants
/** Clump of bamboo. */
export function bamboo(K, n = 7, h = 5, spread = 0.8) {
  const cnt = qn(n, 3); K.phase = K.R();
  for (let i = 0; i < cnt; i++) {
    const a = i * 2.4, d = spread * Math.sqrt((i + 0.3) / cnt), x = Math.cos(a) * d, z = Math.sin(a) * d, H = h * K.rnd(0.7, 1.1), r = K.rnd(0.05, 0.08);
    const lx = Math.cos(a) * H * 0.08, lz = Math.sin(a) * H * 0.08, at = (t) => [x + lx * t * t, H * t - 0.2, z + lz * t * t];
    K.swayFn = (px, py) => Math.max(0, py / H) ** 2 * 0.25;
    K.mat(K.vary(mix(P.bamboo, 0x5a8a3a, K.R() * 0.6), 0.08), 'plain', FX.gloss);
    K.tube([0, 0.35, 0.7, 1].map(at), (t) => r * (1 - t * 0.5), 5, { k: (t) => 0.65 + t * 0.45 });
    if (Q > 0.5) { K.col(0xc8d890); for (let t = 0.12; t < 0.8; t += 0.16) { const p = at(t), rr = r * (1 - t * 0.5) * 1.2; K.cyl(p[0], p[1], p[2], rr, rr, 0.04, 5, { top: false }); } }
    K.swayFn = null;
    for (let k = 0; k < 5; k++) { const t = 0.55 + k * 0.11, p = at(t); leaf(K, p[0], p[1], p[2], a + k * 2.3, 0.9, 0.26, 0.3, 0.8, k % 2 ? 0x6aa840 : 0x8cc050, 0.25 * t * t); }
  }
}

/** Coconut palm. lean direction a. */
export function palm(K, h = 6, a = K.R() * TAU, lean = 0.22) {
  const cx = Math.cos(a), cz = Math.sin(a), L = lean * h;
  const at = (t) => [cx * L * (t * 1.6 - 0.6 * t * t), h * t - 0.3, cz * L * (t * 1.6 - 0.6 * t * t)];
  const n = seg(12, 7);
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n, r0 = h * (0.042 - 0.018 * t0) * (i === 0 ? 1.35 : 1), r1 = h * (0.042 - 0.018 * t1);
    K.mat(i % 2 ? 0xb09070 : 0xa08060, 'wood');
    K.tube([at(t0), at(t1 + 0.005)], (t) => (r0 + (r1 - r0) * t) * (1.12 - t * 0.2), 7, { k: (t) => (0.7 + 0.3 * t0) * (0.8 + t * 0.3) });
  }
  const [tx, ty, tz] = at(1);
  K.mat(0x7a6a40, 'thatch'); K.ball(tx, ty - 0.1, tz, h * 0.05, h * 0.06, h * 0.05, 7, 5);
  K.mat(0x6a4a2a, 'plain'); for (let i = 0; i < 4; i++) K.ball(tx + Math.cos(i * 1.7) * 0.25, ty - 0.4, tz + Math.sin(i * 1.7) * 0.25, 0.16, 0.18, 0.16, 6, 4);
  K.phase = K.R();
  const nf = qn(10, 7), nl = qn(12, 7);
  for (let i = 0; i < nf; i++) {
    const tier = i % 3, yaw = (i / nf) * TAU + K.rnd(-0.2, 0.2), fx = Math.cos(yaw), fz = Math.sin(yaw);
    const len = Math.min(3.6, h * 0.48) * K.rnd(0.85, 1.1), rise = [1.0, 0.6, 0.3][tier], droop = [1.0, 0.95, 0.9][tier];
    const pt = (t) => [tx + fx * len * t * 0.92, ty + len * (rise * t - droop * t * t), tz + fz * len * t * 0.92];
    const base = mix(0x3f8a40, 0x8cc048, [0.6, 0.3, 0.05][tier] + K.rnd(0, 0.15));
    K.mat(base, 'plain', FX.leaf);
    for (let j = 0; j < nl; j++) {
      const t = 0.08 + (j / nl) * 0.9, p = pt(t), q = pt(t + 0.9 / nl), w = len * 0.2 * Math.sin(Math.PI * (0.12 + t * 0.85));
      K.col(mix(base, 0xa8cc50, t * 0.4));
      for (const sd of [-1, 1]) for (const fl of [1, -1]) {
        const V = (b, f, o, dn, k) => { K.sway = 0.18 * t * t + 0.02; return K.v(b[0] + fx * f - fz * o * sd, b[1] - dn, b[2] + fz * f + fx * o * sd, fx * 0.3 - fz * sd * 0.4, fl, fz * 0.3 + fx * sd * 0.4, 0, 0, k * (fl > 0 ? 1 : 0.75)); };
        const A = V(p, 0, 0, 0, 0.7), B = V(q, 0.01, 0, 0, 0.8), M = V(q, len * 0.05, w * 0.6, w * 0.15, 1), E = V(q, len * 0.12, w, w * 0.55, 1.1);
        K.quad(A, B, E, M);
      }
    }
  }
  K.sway = 0;
}

/** Flat-topped acacia for the savanna pen. */
export function acacia(C, h = 5) {
  const { K } = C;
  K.mat(0x7a5a44, 'wood');
  K.tube(curve([[0, -0.3, 0], [0.1, h * 0.3, 0], [-0.1, h * 0.5, 0.1]], 5), (t) => 0.28 - t * 0.12, 7);
  const pads = [[0, h, 0, 1.9], [1.9, h * 0.9, 0.6, 1.5], [-1.7, h * 0.92, -0.5, 1.5], [0.3, h * 0.87, -1.7, 1.3], [-0.4, h * 0.88, 1.6, 1.3]];
  for (const [x, y, z] of pads) K.tube(curve([[-0.1, h * 0.45, 0.1], [x * 0.5, h * 0.68, z * 0.5], [x, y - 0.1, z]], 4), (t) => 0.15 - t * 0.1, 5);
  for (const [x, y, z, r] of pads) {
    K.mat(K.vary(0x5e7e34, 0.08), 'leaf', FX.leaf); K.ball(x, y, z, r * 0.85, 0.32, r * 0.85, 8, 4, { ao: 0.5, wob: 0.12 });
    C.clump(x, y + 0.05, z, r * 1.25, 0.6, r * 1.25, { col: 0x86a040, n: 14, size: 1.7 });
  }
}

/** Cloud-pruned garden pine. */
export function niwaki(K, s = 1) {
  K.push(0, 0, 0, K.R() * TAU, 0, 0, s);
  K.mat(0x6e5040, 'wood');
  K.tube(curve([[0, -0.2, 0], [0.3, 0.8, 0], [-0.2, 1.7, 0.1], [0.2, 2.6, 0]], 8), (t) => 0.22 - t * 0.14, 7);
  const pads = [[0.2, 2.8, 0, 0.8], [1.1, 2.0, 0.3, 0.75], [-1.0, 1.7, -0.2, 0.8], [0.1, 1.3, 1.0, 0.6], [-0.3, 2.3, -0.8, 0.6]];
  for (const [x, y, z] of pads.slice(1)) K.tube([[0, y - 0.6, 0], [x * 0.6, y - 0.35, z * 0.6], [x, y - 0.1, z]], (t) => 0.09 - t * 0.05, 5);
  for (const [x, y, z, r] of pads) { K.mat(K.vary(0x3f7a48, 0.08), 'leaf', FX.leaf); tuft(K, x, y, z, r, r * 0.45, r, qn(22, 8)); }
  K.pop();
}

/** Tuft of dune or savanna grass. */
export function grassTuft(K, x, y, z, s = 1, col = 0xa8b060, n = 7) {
  K.mat(K.vary(col, 0.1), 'plain', FX.leaf); K.phase = K.R();
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + K.R(), c = Math.cos(a), d = Math.sin(a), h = s * K.rnd(0.5, 0.9), o = s * K.rnd(0.15, 0.4), w = 0.05 * s;
    for (const f of [1, -1]) {
      K.sway = 0; const A = K.v(x - d * w + c * 0.05, y - 0.05, z + c * w + d * 0.05, c * 0.3, f, d * 0.3, 0, 0, 0.6), B = K.v(x + d * w + c * 0.05, y - 0.05, z - c * w + d * 0.05, c * 0.3, f, d * 0.3, 0, 0, 0.6);
      K.sway = 0.08 * s; const T = K.v(x + c * o, y + h, z + d * o, c * 0.3, f, d * 0.3, 0, 1, 1.2);
      K.otri(A, B, T);
    }
  }
  K.sway = 0;
}

/** Broad-leaved tropical plant. */
export function broadleaf(K, x, y, z, s = 1, col = 0x3f8a48) {
  const n = qn(8, 5);
  for (let i = 0; i < n; i++) leaf(K, x, y, z, i * 2.4, s * K.rnd(0.9, 1.3), s * 0.5, 1.0, 0.8, mix(col, P.leafLight, K.R() * 0.4), 0.06);
}

export function lilyPad(K, x, y, z, r) {
  K.mat(K.vary(0x4f9e50, 0.12), 'plain', FX.leaf);
  const a0 = K.R() * TAU, c = K.v(x, y + 0.02, z, 0, 1, 0, 0, 0, 1.1), ids = [];
  for (let i = 0; i <= 10; i++) { const a = a0 + 0.3 + (i / 10) * (TAU - 0.6); ids.push(K.v(x + Math.cos(a) * r, y + 0.03, z + Math.sin(a) * r, 0, 1, 0, 0, 0, 0.85)); }
  for (let i = 0; i < 10; i++) K.otri(c, ids[i], ids[i + 1]);
}
export function lotus(K, x, y, z, r, tip = 0xff6aa0) {
  for (let l = 0; l < 2; l++) {
    const n = 7 - l * 2;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + l * 0.4, c = Math.cos(a), s = Math.sin(a), L = r * (1 - l * 0.3), rise = l ? 1.1 : 0.45;
      K.mat(0xffffff, 'plain', FX.leaf);
      K.grid(2, 2, (u, v) => { const w = (u - 0.5) * r * 0.6 * Math.sin(Math.PI * Math.min(0.97, v * 0.9 + 0.08)), f = L * v * (l ? 0.6 : 1); return [x + c * f - s * w, y + L * rise * v * v + Math.abs(w) * 0.3, z + s * f + c * w]; }, { two: true, col: (u, v) => mix(0xfff6f0, tip, v) });
    }
  }
  K.mat(0xffc040, 'plain', CFX.lamp); K.ball(x, y + r * 0.2, z, r * 0.22, r * 0.18, r * 0.22, 6, 4);
}

/** Clipped flowering shrub. */
export function azalea(C, x, y, z, r, bloom = 0xff5a9a) {
  bush(C.K, x, y + r * 0.5, z, r, { n: 3, col: P.leafDark, flowers: [bloom, bloom, mix(bloom, 0xffffff, 0.35)], nf: qn(13, 7), fs: 0.11 + r * 0.08 });
}
