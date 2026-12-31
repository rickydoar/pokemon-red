import * as THREE from 'three';
import { rng } from '../../../../../core.js';
import { canvasTexture } from '../../../../../hd/town/tex.js';
import { C, FX, SKit, mul, mix, Q, HI } from './kit.js';
import { mark } from './art.js';

// The architecture of one floor: floors, walls, windows, the solid core between rooms and the city outside.

export const LOW = 0.55, TH = 0.4;

// Per kind: floor [pattern, tile, sheen, base, border], wall style.
// wall: 'win' windows, 'pano' full glazing, 'solid' no windows, 'some' half glazed.
export const LOOK = {
  lobby: { fl: [2, 2, 0.16, '#e6e2da', '#3d6299'], wall: 'some', h: 3.4, face: C.pearl },
  hall: { fl: [0, 1.5, 0.12, '#d5dbe3', '#4f7fb5'], wall: 'some', h: 2.6 },
  office: { fl: [4, 1, 0.0, '#8fa3bd', '#5d7596'], wall: 'win', h: 2.6 },
  canteen: { fl: [1, 1, 0.1, '#efe6d2', '#d98a4a'], wall: 'some', h: 2.6, face: 0xf6ecd8 },
  security: { fl: [5, 1, 0.06, '#7d889c', '#4a556c'], wall: 'solid', h: 2.8, face: 0x9aa8bc },
  archive: { fl: [3, 0.4, 0.06, '#b98e66', '#7a5a44'], wall: 'solid', h: 2.8, face: 0xd8d0c0 },
  stairs: { fl: [0, 1, 0.08, '#c9d1dc', '#5a78a4'], wall: 'some', h: 2.6 },
  lab: { fl: [0, 1, 0.14, '#e4edf0', '#3fa8b0'], wall: 'some', h: 2.8, face: 0xe8f2f4 },
  servers: { fl: [5, 1, 0.08, '#5e6c86', '#34405a'], wall: 'solid', h: 2.8, face: 0x6a7a96 },
  meeting: { fl: [4, 1.5, 0.0, '#a3a9c4', '#646c94'], wall: 'win', h: 2.6 },
  vault: { fl: [7, 1.5, 0.1, '#8a8f9a', '#c8a048'], wall: 'solid', h: 2.8, face: 0x8e98a8 },
  gallery: { fl: [2, 2, 0.18, '#e8e4dc', '#2f4f86'], wall: 'win', h: 2.6 },
  care: { fl: [8, 1.5, 0.12, '#cfe8ea', '#4aa8c8'], wall: 'some', h: 2.8, face: 0xe0f2f2 },
  lift: { fl: [2, 1.5, 0.16, '#dcdfe6', '#34558c'], wall: 'some', h: 3.0 },
  exec: { fl: [3, 0.35, 0.1, '#9a6a4c', '#5a3a2c'], wall: 'win', h: 2.8, face: 0xe8e0d2 },
  lounge: { fl: [3, 0.45, 0.08, '#c49a70', '#3f5f8f'], wall: 'pano', h: 2.8, face: 0xeee6d8 },
  padroom: { fl: [5, 1, 0.14, '#4a5478', '#7a6ad8'], wall: 'solid', h: 2.8, face: 0x7a84a8 },
  board: { fl: [2, 2.5, 0.2, '#d8d4cc', '#233a66'], wall: 'pano', h: 3.4 },
  corridor: { fl: [0, 1, 0.1, '#b9c3d1', '#4f7fb5'] },
};
export const lookOf = (k) => LOOK[k] || LOOK.office;

/** Decide the height of every north wall. */
export function planWalls(L, tall, looks) {
  for (const r of L.rooms) {
    const lk = (r.look = looks?.[r.kind] ? { ...lookOf(r.kind), ...looks[r.kind] } : lookOf(r.kind));
    r.north = [];
    for (const w of r.walls) {
      if (w.side !== 'n') { w.h = LOW; continue; }
      const n = Math.max(1, Math.round(w.len)), st = w.len / n, H = r.kind === 'board' ? tall + 1.2 : tall;
      const gaps = Array.from({ length: n }, (_, i) => L.behind(w.a0 + (i + 0.5) * st, w.fixed, 0.4));
      const inner = gaps.filter((g) => g < Infinity);
      // one height for the whole run unless a long stretch of it is truly exterior
      const low = inner.length ? Math.max(LOW, Math.min(lk.h, Math.floor((Math.min(...inner) - 0.8) * 0.75 * 5) / 5)) : H;
      let i0 = 0;
      const runs = [];
      for (let i = 1; i <= n; i++) if (i === n || (gaps[i] === Infinity) !== (gaps[i0] === Infinity)) { runs.push({ i0, i1: i, ext: gaps[i0] === Infinity }); i0 = i; }
      if (runs.length > 1) for (const q of runs) if (q.ext && (q.i1 - q.i0) * st < 7) q.ext = false;
      for (const q of runs) r.north.push({ ...w, a0: w.a0 + q.i0 * st, a1: q.i1 === n ? w.a1 : w.a0 + q.i1 * st, h: q.ext ? H : low, ext: q.ext });
    }
    const merged = [];
    for (const s of r.north) { const l = merged[merged.length - 1]; if (l && l.a1 === s.a0 && l.h === s.h && l.ext === s.ext) l.a1 = s.a1; else merged.push(s); }
    r.north = merged;
    for (const s of r.north) { s.len = s.a1 - s.a0; s.mid = s.x = (s.a0 + s.a1) / 2; }
  }
  for (const r of L.rooms) r.wallAt = (x) => r.north.find((s) => x >= s.a0 && x <= s.a1);
}

const sub = (a0, a1, cuts) => {
  let out = [[a0, a1]];
  for (const [c0, c1] of cuts) out = out.flatMap(([p, q]) => (c1 <= p || c0 >= q ? [[p, q]] : [[p, Math.min(q, c0)], [Math.max(p, c1), q]].filter(([m, n]) => n - m > 0.05)));
  return out;
};

export function buildShell(B, L, F) {
  const S = B.S, K = B.K;
  const cutsOn = (w) => L.cuts.filter((c) => c.side === w.side && Math.abs(c.fixed - w.fixed) < 0.01);

  // ---- solid core between rooms
  const holes = L.cuts.filter((c) => c.hole).map((c) => c.hole);
  let mass = L.plate.mass.slice();
  for (const h of holes) mass = mass.flatMap((m) => minus(m, h));
  for (const [x0, z0, x1, z1] of mass) {
    const w = x1 - x0, d = z1 - z0, x = (x0 + x1) / 2, z = (z0 + z1) / 2;
    S.m(F.core); S.box(x, LOW / 2 - 0.3, z, w, LOW + 0.6, d, { b: 0, skip: 'yY' });
    S.m(F.coreTop, 0, 'plain'); S.us = 0.15; S.top(x, LOW, z, w, d);
  }
  dressCore(B, L, F, mass);

  // ---- slab edge and outer skin
  for (const [x0, z0, x1, z1] of L.plate.cols) {
    const w = x1 - x0, d = z1 - z0, x = (x0 + x1) / 2, z = (z0 + z1) / 2;
    const south = L.cuts.filter((c) => c.side === 's' && c.hole && c.hole[3] > z1 - 0.1).map((c) => [c.hole[0], c.hole[2]]);
    for (const [a, b] of sub(x0 - 0.5, x1 + 0.5, south)) {
      S.m(C.pearl); S.box((a + b) / 2, -0.5, z1 + 0.25, b - a, 1.0 + 0.0, 0.5, { b: 0, skip: 'y' });
      S.m(C.navy); S.top((a + b) / 2, LOW, z1 + 0.25, b - a, 0.5);
      S.m(C.white); S.box((a + b) / 2, LOW / 2, z1 + 0.25, b - a, LOW, 0.5, { b: 0, skip: 'yY' });
      S.au(); S.box((a + b) / 2, -0.25, z1 + 0.52, b - a, 0.12, 0.06, { b: 0 });
    }
    S.m(C.slate); S.box(x, -3.6, z, w, 0.4, d, { b: 0, skip: 'y' });
    for (const [sx, ex] of [[-1, x0], [1, x1]]) {
      // exposed side of this column
      const n = Math.ceil(d);
      let run = null; const runs = [];
      for (let i = 0; i <= n; i++) {
        const zz = z0 + ((i + 0.5) * d) / n, out = i < n && !L.plate.inside(ex + sx * 0.3, zz);
        if (out && run === null) run = i; if (!out && run !== null) { runs.push([z0 + (run * d) / n, z0 + (i * d) / n]); run = null; }
      }
      for (const [a, b] of runs) {
        S.m(C.white); S.box(ex + sx * 0.25, (LOW - 1) / 2, (a + b) / 2, 0.5, LOW + 1, b - a, { b: 0, skip: 'y' });
        S.m(C.navy); S.box(ex + sx * 0.25, LOW + 0.03, (a + b) / 2, 0.56, 0.08, b - a, { b: 0.02 });
        S.au(); S.box(ex + sx * 0.52, -0.25, (a + b) / 2, 0.06, 0.12, b - a, { b: 0 });
      }
    }
    S.m(C.white); S.box(x, (LOW - 1) / 2, z0 - 0.25, w + 1, LOW + 1, 0.5, { b: 0, skip: 'y' });
  }

  // ---- walls of every shape
  for (const s of L.shapes) {
    for (const w of s.walls) {
      if (w.side === 'n' && !s.hall) continue;
      for (const [a, b] of sub(w.a0, w.a1, cutsOn(w).map((c) => [c.a0, c.a1]))) lowWall(B, L, s, w, a, b, F);
    }
    for (const w of s.north || []) for (const [a, b] of sub(w.a0, w.a1, cutsOn(w).map((c) => [c.a0, c.a1]))) northWall(B, L, s, w, a, b, F);
  }

  // ---- door frames where corridors meet rooms
  for (const r of L.rooms) for (const d of r.doors) {
    if (!d.o.hall) continue;
    const tallJ = d.side === 'n' ? Math.min(2.6, ...r.north.filter((w) => Math.abs(w.a1 - d.a0) < 0.1 || Math.abs(w.a0 - d.a1) < 0.1).map((w) => w.h)) : 1.1;
    for (const e of [-1, 1]) {
      const a = e < 0 ? d.a0 - 0.22 : d.a1 + 0.22, x = d.horiz ? a : d.x + d.nx * 0.2, z = d.horiz ? d.z + d.nz * 0.2 : a;
      const h = isFinite(tallJ) ? tallJ : 1.1;
      K.gl(C.white); K.b(x, 0, z, 0.5, h, 0.5, 0.05, { ao: 0.25 });
      K.gl(C.navy); K.b(x, h, z, 0.58, 0.1, 0.58, 0.03);
      K.au(); K.q(x, h - 0.22, z, 0.53, 0.08, 0.53);
      K.acc(1.3); K.q(x, 0.3, z, 0.53, 0.06, 0.53);
    }
    // threshold
    S.mt(C.chrome); if (d.horiz) S.top(d.x, 0.008, d.z, d.len, 0.24); else S.top(d.x, 0.008, d.z, 0.24, d.len);
  }
}

function minus(m, h) {
  const [x0, z0, x1, z1] = m, a = Math.max(x0, h[0]), b = Math.max(z0, h[1]), c = Math.min(x1, h[2]), d = Math.min(z1, h[3]);
  if (a >= c || b >= d) return [m];
  return [[x0, z0, x1, b], [x0, d, x1, z1], [x0, b, a, d], [c, b, x1, d]].filter((q) => q[2] - q[0] > 0.01 && q[3] - q[1] > 0.01);
}

function frameOf(w, a, b) { const m = (a + b) / 2; return w.horiz ? [m, w.fixed] : [w.fixed, m]; }

/** Cut-down partition. Local +Z faces into the room. */
function lowWall(B, L, s, w, a, b, F) {
  const S = B.S, len = b - a, [x, z] = frameOf(w, a, b);
  const outside = !L.plate.inside(x + w.nx * 0.3, z + w.nz * 0.3);
  S.push(x, 0, z, w.ry);
  const face = s.look?.face || C.white;
  S.m(face); S.face([[-len / 2, 0, 0.01], [len / 2, 0, 0.01], [len / 2, LOW, 0.01], [-len / 2, LOW, 0.01]], [0, 0, 1], [0.72, 0.72, 1, 1]);
  S.m(C.navy); S.box(0, 0.07, 0.03, len, 0.14, 0.06, { b: 0, skip: 'yz' });
  S.gl(C.white); S.box(0, LOW + 0.03, -TH / 2 + 0.04, len + 0.02, 0.08, TH + 0.08, { b: 0.025, skip: 'y' });
  S.m(F.trim, FX.gloss); S.top(0, LOW + 0.075, -TH / 2 + 0.04, len, 0.16);
  if (s.hall) { S.acc(1.2, FX.flow); S.fr(0, 0.32, 0.02, len, 0.06); }
  else if (w.side !== 's' && len > 3) { S.au(); S.fr(0, 0.4, 0.02, len, 0.04); }
  S.pop();
  // contact shade along the foot
  const ex = w.horiz ? len / 2 : 0.05, ez = w.horiz ? 0.05 : len / 2;
  B.blob(x, z, ex, ez, 0.7, 0.22);
  // glass balustrade on the outer flanks
  if (outside && !w.horiz && !s.hall && len > 4) {
    const gx = x + w.nx * 0.25, pano = s.look.wall === 'pano', gh = pano ? 2.6 : 1.3;
    B.glass([[gx, LOW, a], [gx, LOW, b], [gx, LOW + gh, b], [gx, LOW + gh, a]], 0xbfe0ff);
    const n = Math.max(1, Math.round(len / 3.5));
    for (let i = 0; i <= n; i++) { S.mt(pano ? C.gold : C.chrome); S.b(gx, LOW, a + (len * i) / n, 0.1, gh, 0.1, 0.01); }
    S.mt(pano ? C.gold : C.chrome); S.box(gx, LOW + gh, z, 0.12, 0.08, len, { b: 0.01 });
  }
}

function northWall(B, L, r, w, a, b, F) {
  const S = B.S, K = B.K, len = b - a, h = w.h, x = (a + b) / 2, z = w.fixed, lk = r.look;
  if (h < 1.2) return lowWall(B, L, r, w, a, b, F);
  const face = lk.face || C.white, th = 0.5;
  // extend over the corners
  const ea = !L.open(a - 0.2, z + 0.2) ? 0.5 : 0, eb = !L.open(b + 0.2, z + 0.2) ? 0.5 : 0;
  const cx = x + (eb - ea) / 2, cl = len + ea + eb;
  S.m(mix(face, C.mist, 0.3)); S.box(cx, h / 2, z - th / 2 - 0.005, cl, h, th, { b: 0, skip: 'yZ' });
  S.m(face, 0, 'plaster'); S.us = 0.2;
  S.grid(Math.max(1, Math.round(cl / 3)), 3, (u, v) => [cx - cl / 2 + u * cl, v * h, z, 0.74 + 0.26 * Math.min(1, v * 2.2)], { su: cl, sv: h });
  S.m(C.navy, FX.gloss); S.box(cx, h + 0.06, z - th / 2, cl + 0.06, 0.14, th + 0.14, { b: 0.03 });
  S.au(); S.box(cx, h - 0.08, z + 0.03, cl, 0.07, 0.06, { b: 0 });
  // skirting and dado
  S.m(C.navy); S.box(x, 0.09, z + 0.03, len, 0.18, 0.06, { b: 0, skip: 'yz' });
  B.blob(x, z, len / 2, 0.05, 0.9, 0.3);

  const style = w.ext ? lk.wall : 'inner';
  const free = sub(a, b, r.taken);
  if (style === 'pano') {
    for (const [p, q] of free) glazing(B, p + 0.15, q - 0.15, 0.35, h - 0.3, z, { bay: 3.2, frame: C.gold, thin: true, F });
    S.m(C.navy, FX.marble); S.box(x, 0.17, z + 0.06, len, 0.34, 0.12, { b: 0.02 });
  } else {
    // wainscot
    S.m(lk.wall === 'solid' ? mul(face, 0.8) : F.dado, 0); S.box(x, 0.5, z + 0.02, len, 0.7, 0.04, { b: 0, skip: 'yz', ao: 0.25 });
    S.gl(C.white); S.box(x, 0.88, z + 0.05, len, 0.07, 0.1, { b: 0.02 });
    for (const [p, q] of free) {
      const l = q - p;
      if (l < 1.6) continue;
      if (style === 'win') glazing(B, p + 0.4, q - 0.4, 1.05, h - 0.55, z, { bay: 3, F });
      else if (style === 'some') {
        const n = Math.max(1, Math.floor(l / 4.5)), bw = l / n;
        for (let i = 0; i < n; i++) {
          const m = p + (i + 0.5) * bw;
          if (n > 1 && i % 2 === 1) { pilasterPanel(B, r, m, z, Math.min(bw - 1, 3), h, F); r.panels.push({ x: m, z, w: Math.min(bw - 1, 3), h }); }
          else glazing(B, m - bw / 2 + 0.45, m + bw / 2 - 0.45, 1.05, h - 0.55, z, { bay: 3.4, F });
        }
      } else {
        const n = Math.max(1, Math.round(l / 4)), bw = l / n;
        for (let i = 0; i < n; i++) {
          const m = p + (i + 0.5) * bw;
          pilasterPanel(B, r, m, z, bw - 0.7, h, F);
          r.panels.push({ x: m, z, w: bw - 0.7, h });
        }
        for (let i = 0; i <= n; i++) {
          const px = Math.min(b - 0.2, Math.max(a + 0.2, p + i * bw));
          S.gl(lk.wall === 'solid' ? mul(face, 0.7) : C.white); S.b(px, 0, z + 0.08, 0.36, h, 0.16, 0.03, { ao: 0.25 });
          if (i > 0 && i < n) { K.acc(1.3); K.q(px, 1.2, z + 0.17, 0.08, Math.min(1.2, h - 1.6), 0.03); }
        }
      }
    }
  }
  // cove light under the cap
  if (style !== 'pano') { S.m(F.trim); S.box(x, h - 0.3, z + 0.04, len, 0.22, 0.08, { b: 0.01 }); }
}

function pilasterPanel(B, r, x, z, w, h, F) {
  const S = B.S, ph = h - 1.6; if (ph < 0.5 || w < 0.8) return;
  const solid = r.look.wall === 'solid';
  S.m(solid ? mul(r.look.face || C.white, 0.86) : mix(C.white, F.dado, 0.35)); S.box(x, 1.1 + ph / 2, z + 0.015, w, ph, 0.03, { b: 0, skip: 'z' });
}

function glazing(B, a, b, y0, y1, z, { bay, frame = C.white, thin, F }) {
  const S = B.S, len = b - a; if (len < 1) return;
  const n = Math.max(1, Math.round(len / bay)), bw = len / n, t = thin ? 0.09 : 0.14;
  B.W.c = [1, 1, 1];
  B.quadTo(B.W, [[a, y0, z + 0.02], [b, y0, z + 0.02], [b, y1, z + 0.02], [a, y1, z + 0.02]], undefined, [0, 0, 1]);
  thin ? S.au(frame) : S.gl(frame);
  for (let i = 0; i <= n; i++) S.box(a + i * bw, (y0 + y1) / 2, z + 0.08, i % n ? t : t * 1.6, y1 - y0 + t, 0.18, { b: 0.02 });
  for (const y of [y0, y1]) S.box((a + b) / 2, y, z + 0.08, len + t, t, 0.18, { b: 0.02 });
  if (!thin) {
    S.m(C.slate); S.box((a + b) / 2, y1 - (y1 - y0) * 0.24, z + 0.06, len, 0.06, 0.08, { b: 0 });
    S.gl(C.white); S.box((a + b) / 2, y0 - 0.08, z + 0.14, len + 0.3, 0.1, 0.3, { b: 0.03 });
  }
  // daylight on the floor
  for (let i = 0; i < n; i++) {
    const m = a + (i + 0.5) * bw, hw = bw / 2 - 0.1, d0 = z + 0.6, d1 = z + 1.2 + (y1 - y0) * 1.1;
    B.card([[m - hw, 0.02, d0 - 0.5], [m + hw, 0.02, d0 - 0.5], [m + hw + 1.2, 0.02, d1], [m - hw + 1.2, 0.02, d1]], F.sun, 1, 0.13);
  }
}

/** Structure and services on top of the core. */
function dressCore(B, L, F, mass) {
  const S = B.S, K = B.K, R = rng(F.seed + 5), y = LOW;
  for (const [x0, z0, x1, z1] of mass) {
    const w = x1 - x0, d = z1 - z0, x = (x0 + x1) / 2, z = (z0 + z1) / 2, m = Math.min(w, d);
    if (m < 1.6) continue;
    // inset panel seams
    S.m(mul(F.coreTop, 1.25));
    const ins = 0.75;
    if (m > 2.4) for (const [px, pz, pw, pd] of [[x, z0 + ins, w - ins * 2, 0.06], [x, z1 - ins, w - ins * 2, 0.06], [x0 + ins, z, 0.06, d - ins * 2], [x1 - ins, z, 0.06, d - ins * 2]]) S.top(px, y + 0.006, pz, pw, pd);
    const nx = Math.max(1, Math.round((w - 1) / 6)), nz = Math.max(1, Math.round((d - 1) / 6)), sw = (w - 1.0) / nx, sd = (d - 1.0) / nz;
    for (let i = 0; i < nx * nz; i++) {
      const px = x0 + 0.5 + ((i % nx) + 0.5) * sw, pz = z0 + 0.5 + (((i / nx) | 0) + 0.5) * sd;
      const cw = Math.min(sw - 0.8, 4.8), cd = Math.min(sd - 0.8, 4.8);
      if (L.busy.some((q) => px + cw / 2 > q[0] && px - cw / 2 < q[2] && pz + cd / 2 > q[1] && pz - cd / 2 < q[3])) continue;
      if (cw < 0.8 || cd < 0.8) continue;
      const kind = F.coreKinds[(R() * F.coreKinds.length) | 0];
      corePiece(B, kind, px, y, pz, cw, cd, R, F);
    }
  }
}

function corePiece(B, kind, x, y, z, w, d, R, F) {
  const K = B.K, S = B.S;
  if (kind === 'garden') {
    K.gl(C.pearl); K.block(x, y, z, w, 0.22, d, 0.3, { seg: 2 });
    K.m(0x4f8a48, 0, 'leaf'); K.block(x, y + 0.2, z, w - 0.3, 0.05, d - 0.3, 0.2, { seg: 2, b: 0 });
    const n = Math.max(2, Math.round((w * d) / 1.6));
    for (let i = 0; i < n; i++) K.flora.clump(x + (R() - 0.5) * (w - 0.9), y + 0.45, z + (R() - 0.5) * (d - 0.9), 0.45, 0.32, 0.45, { pal: F.leaf[i % F.leaf.length], size: 0.5, minY: -0.3, dens: 0.7 });
  } else if (kind === 'vent') {
    const vw = Math.min(w, 2.6), vd = Math.min(d, 1.8);
    K.mt(0x8c98aa); K.b(x, y, z, vw, 0.4, vd, 0.05, { ao: 0.3 });
    K.m(C.ink); K.top(x, y + 0.405, z, vw - 0.3, vd - 0.3);
    const fans = vw > 1.8 ? 2 : 1, fr = Math.min(vd, vw / fans) * 0.36;
    for (let i = 0; i < fans; i++) {
      const fx = x + (i - (fans - 1) / 2) * vw * 0.48;
      K.mt(C.chrome); K.fdisc(fx, y + 0.41, z, fr + 0.06, 14, fr - 0.02);
      K.m(C.slate); for (let k = 0; k < 4; k++) K.rbox(fx, y + 0.42, z, fr * 1.8, 0.02, 0.14, 0, k * 0.785 + i, 0, { b: 0 });
    }
  } else if (kind === 'duct') {
    const ax = w >= d;
    for (let i = -1; i <= 1; i++) {
      K.mt([0x9aa6b8, 0x5a7aa8, 0xc8a060][i + 1]);
      const o = i * 0.42, r = i ? 0.13 : 0.2;
      if (ax) K.rod([x - w / 2, y + r, z + o], [x + w / 2, y + r, z + o], r, r, 8); else K.rod([x + o, y + r, z - d / 2], [x + o, y + r, z + d / 2], r, r, 8);
    }
    K.m(C.slate); for (const e of [-0.35, 0.35]) ax ? K.b(x + w * e, y, z, 0.15, 0.45, 1.3, 0) : K.b(x, y, z + d * e, 1.3, 0.45, 0.15, 0);
  } else if (kind === 'sky') {
    K.gl(C.mist); K.b(x, y, z, w, 0.15, d, 0.04);
    K.m(0x3a5a88, FX.gloss); K.top(x, y + 0.155, z, w - 0.3, d - 0.3);
    K.e(0x6a9ad0, 0.55, FX.soft); K.top(x, y + 0.16, z, w - 0.7, d - 0.7);
    K.m(C.mist); const ax = w >= d, n = Math.round(Math.max(w, d) / 1.1);
    for (let i = 1; i < n; i++) { const o = (i / n - 0.5) * (ax ? w : d); ax ? K.q(x + o, y + 0.15, z, 0.07, 0.05, d - 0.2) : K.q(x, y + 0.15, z + o, w - 0.2, 0.05, 0.07); }
    ax ? K.q(x, y + 0.15, z, w - 0.2, 0.05, 0.07) : K.q(x, y + 0.15, z, 0.07, 0.05, d - 0.2);
  } else if (kind === 'pillar') {
    const s = Math.min(1.3, w, d);
    K.m(C.mist); K.b(x, y, z, s + 0.5, 0.12, s + 0.5, 0.03);
    K.gl(C.white); K.b(x, y, z, s, 0.7, s, 0.06, { ao: 0.3 });
    K.gl(C.navy); K.b(x, y + 0.7, z, s + 0.06, 0.08, s + 0.06, 0.02);
    K.au(); K.q(x, y + 0.5, z, s + 0.03, 0.07, s + 0.03);
  } else if (kind === 'pool') {
    K.m(C.pearl, FX.marble); K.block(x, y, z, w, 0.16, d, 0.4, { seg: 2 });
    const a = w / 2 - 0.25, b = d / 2 - 0.25;
    K.m(0x2a6a9a); K.top(x, y + 0.165, z, a * 2, b * 2);
    B.water([[x - a, y + 0.18, z + b], [x + a, y + 0.18, z + b], [x + a, y + 0.18, z - b], [x - a, y + 0.18, z - b]], 0x3a9ad0);
  } else if (kind === 'grid') {
    S.m(mul(F.coreTop, 0.8)); S.top(x, y + 0.008, z, w, d);
    S.e(F.coreGlow, 0.7); const n = 4; for (let i = 0; i < n; i++) S.top(x, y + 0.014, z - d / 2 + ((i + 0.5) * d) / n, w * (0.4 + R() * 0.5), 0.06);
  }
}

// ---------------------------------------------------------------- floors
export function buildFloor(L, F) {
  const [x0, z0, x1, z1] = L.box, W = x1 - x0, H = z1 - z0;
  const ppm = Math.min(Q < 0.6 ? 16 : 28, 2048 / Math.max(W, H));
  const mk = (k) => { const c = document.createElement('canvas'); c.width = Math.ceil(W * k); c.height = Math.ceil(H * k); const g = c.getContext('2d'); g.setTransform(k, 0, 0, k, -x0 * k, -z0 * k); return [c, g]; };
  const [cv, g] = mk(ppm), [mv, m] = mk(8);
  g.fillStyle = '#888'; g.fillRect(x0, z0, W, H); m.fillStyle = '#000'; m.fillRect(x0, z0, W, H);
  const P = painter(g, m, ppm);

  for (const s of L.halls) {
    const [, , , base, edge] = (s.look = F.looks?.corridor || LOOK.corridor).fl;
    P.rect(s.b, base);
    const ax = s.along === 'x';
    for (const e of [0.35, (ax ? s.d : s.w) - 0.5]) ax ? P.rect([s.x0, s.z0 + e, s.x1, s.z0 + e + 0.15], edge) : P.rect([s.x0 + e, s.z0, s.x0 + e + 0.15, s.z1], edge);
    P.glowLine(ax ? [[s.x0, s.cz], [s.x1, s.cz]] : [[s.cx, s.z0], [s.cx, s.z1]], 0.1, F.line || '#7ab8f0', 0.35);
  }
  for (const r of L.rooms) {
    const [st, , , base, edge] = r.look.fl;
    g.save(); m.save();
    for (const c of [g, m]) { c.beginPath(); c.rect(r.x0, r.z0, r.w, r.d); c.clip(); }
    P.rect(r.b, base);
    if (st !== 5 && st !== 4) { P.frame(r.b, 0.55, 0.4, edge); P.frame(r.b, 1.0, 0.07, '#d8aa50'); }
    else if (st === 4) P.frame(r.b, 0.4, 0.8, edge);
    else P.frame(r.b, 0.5, 0.12, edge);
    for (const fn of r.paint) fn(P, g);
    g.restore(); m.restore();
  }
  const tex = canvasTexture(cv), mask = new THREE.CanvasTexture(mv);

  const K = new SKit(1);
  for (const s of L.shapes) {
    const [st, ts, sh] = (s.look || lookOf(s.kind)).fl;
    K.layer = st; K.sway = ts; K.fx = sh; K.c = [1, 1, 1];
    const ids = [[s.x0, s.z0], [s.x1, s.z0], [s.x1, s.z1], [s.x0, s.z1]].map(([x, z]) => K.rawUV(K.v(x, 0, z, 0, 1, 0), (x - x0) / W, 1 - (z - z0) / H));
    K.quad(...ids);
  }
  const geo = K.geometry(); K.release();
  return { geo, tex, mask };
}

function painter(g, m, ppm) {
  const both = (fn, col, mask = 1, glowK = 0) => {
    g.fillStyle = g.strokeStyle = col; fn(g);
    m.fillStyle = m.strokeStyle = `rgb(${mask * 255},${Math.round(glowK * 255)},0)`; fn(m);
  };
  const P = {
    g, ppm,
    rect: ([a, b, c, d], col) => { g.fillStyle = col; g.fillRect(a, b, c - a, d - b); },
    frame: ([a, b, c, d], i, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.strokeRect(a + i, b + i, c - a - i * 2, d - b - i * 2); },
    inlay: (x, z, w, d, col, r = 0) => both((c) => { c.beginPath(); c.roundRect(x - w / 2, z - d / 2, w, d, r); c.fill(); }, col),
    disc: (x, z, r, col, glowK = 0) => both((c) => { c.beginPath(); c.arc(x, z, r, 0, 7); c.fill(); }, col, 1, glowK),
    ring: (x, z, r, w, col, glowK = 0) => both((c) => { c.lineWidth = w; c.beginPath(); c.arc(x, z, r, 0, 7); c.stroke(); }, col, 1, glowK),
    glowLine: (pts, w, col, k = 0.6) => both((c) => { c.lineWidth = c === m ? Math.max(w, 0.2) : w; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); pts.forEach(([x, z], i) => (i ? c.lineTo(x, z) : c.moveTo(x, z))); c.stroke(); }, col, 1, k),
    rug(x, z, w, d, col, edge = '#e0b860', o = {}) {
      const r = o.r ?? 0.25;
      g.fillStyle = 'rgba(20,20,40,.18)'; g.beginPath(); g.roundRect(x - w / 2 - 0.08, z - d / 2 - 0.04, w + 0.16, d + 0.16, r + 0.08); g.fill();
      P.inlay(x, z, w, d, col, r);
      g.strokeStyle = edge; g.lineWidth = o.lw ?? 0.1; g.beginPath(); g.roundRect(x - w / 2 + 0.25, z - d / 2 + 0.25, w - 0.5, d - 0.5, Math.max(0, r - 0.15)); g.stroke();
      if (o.inner) { g.lineWidth = 0.04; g.beginPath(); g.roundRect(x - w / 2 + 0.45, z - d / 2 + 0.45, Math.max(0.1, w - 0.9), Math.max(0.1, d - 0.9), Math.max(0, r - 0.3)); g.stroke(); }
      if (o.pat) {
        g.save(); g.beginPath(); g.rect(x - w / 2 + 0.5, z - d / 2 + 0.5, w - 1, d - 1); g.clip(); g.strokeStyle = o.pat; g.lineWidth = 0.05; g.beginPath();
        for (let i = -d - w; i < w + d; i += 0.8) { g.moveTo(x - w / 2 + i, z - d / 2); g.lineTo(x - w / 2 + i + d, z + d / 2); g.moveTo(x - w / 2 + i, z + d / 2); g.lineTo(x - w / 2 + i + d, z - d / 2); }
        g.stroke(); g.restore();
      }
    },
    roundRug(x, z, r, col, edge = '#e0b860') { P.disc(x, z, r, col); g.strokeStyle = edge; g.lineWidth = 0.1; g.beginPath(); g.arc(x, z, r - 0.25, 0, 7); g.stroke(); },
    logo(x, z, r, col = '#d8a848', bg = '#2c4a80') {
      P.disc(x, z, r * 1.18, col); P.disc(x, z, r * 1.1, '#f4f1ea'); P.disc(x, z, r * 1.02, bg);
      g.save(); g.translate(x, z); g.scale(1 / 40, 1 / 40); mark(g, 0, 0, r * 40 * 0.86, col, bg); g.restore();
    },
    stripes(x, z, w, d, col = '#e8b030') {
      P.inlay(x, z, w, d, col); g.save(); g.beginPath(); g.rect(x - w / 2, z - d / 2, w, d); g.clip(); g.fillStyle = '#2a2e3a';
      for (let i = -d; i < w + d; i += 0.6) { g.beginPath(); g.moveTo(x - w / 2 + i, z + d / 2); g.lineTo(x - w / 2 + i + 0.3, z + d / 2); g.lineTo(x - w / 2 + i + 0.3 + d, z - d / 2); g.lineTo(x - w / 2 + i + d, z - d / 2); g.fill(); }
      g.restore();
    },
    label(s, x, z, size, col) { g.save(); g.translate(x, z); g.scale(size / 50, size / 50); g.font = '900 50px "Civic Sans", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(s, 0, 0); g.restore(); },
  };
  return P;
}

// ---------------------------------------------------------------- the city below
export function buildCity(L, F) {
  const K = new SKit(F.seed + 99), R = rng(F.seed + 3), [x0, z0, x1, z1] = L.box, gy = -F.drop;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, ext = 90 + F.drop * 1.6;
  K.fx = 0; K.c = [0.42, 0.46, 0.44];
  if (F.sky === 2) K.m(0x8a8a90); else K.m(0x9aa48c);
  K.fx = 0; K.top(cx, gy, cz, ext * 2 + 200, ext * 2 + 200);
  // the tower's own shaft
  for (const [a, b, c, d] of L.plate.cols) {
    K.m(0xc8d0dc); K.fx = 1; K.phase = 0.3;
    if (F.drop > 2) K.box((a + c) / 2, (gy - 1) / 2, (b + d) / 2, c - a + 0.6, -gy - 1, d - b + 0.6, { b: 0, skip: 'yY' });
    else { K.m(0x9a9488); K.fx = 2; K.box((a + c) / 2, gy + 0.1, (b + d) / 2, c - a + 1.4, 0.4, d - b + 1.4, { b: 0, skip: 'y' }); }
  }
  const cols = [0xe8d4a8, 0xd8c0a0, 0xc8d4e4, 0xe8e0d0, 0xb8c8dc, 0xd8b098];
  if (F.level === 0) {
    // street level: a paved plaza with lawns, ginkgo trees and lamps around the tower
    const set = (c, k = 2) => { K.m(c); K.fx = k; };
    const P = 16;
    set(0xcfc6b4, 3); K.top(cx, gy + 0.03, cz, x1 - x0 + P * 2, z1 - z0 + P * 2);
    set(0x8a8478); K.box(cx, gy + 0.1, cz, x1 - x0 + P * 2 + 0.6, 0.2, z1 - z0 + P * 2 + 0.6, { b: 0, skip: 'yY' });
    set(0x5a6070); K.top(cx, gy + 0.015, cz, x1 - x0 + P * 2 + 24, z1 - z0 + P * 2 + 24);
    set(0xe8e0c8);
    for (let x = x0 - P - 6; x < x1 + P + 6; x += 5) for (const z of [z0 - P - 6, z1 + P + 6]) K.top(x, gy + 0.03, z, 2.5, 0.25);
    for (let z = z0 - P - 6; z < z1 + P + 6; z += 5) for (const x of [x0 - P - 6, x1 + P + 6]) K.top(x, gy + 0.03, z, 0.25, 2.5);
    const tree = (x, z, gold, s = 1) => {
      set(0x7a5a48); K.cyl(x, gy, z, 0.25 * s, 0.18 * s, 2.6 * s, 6, { top: false });
      const c = gold ? [0xc89838, 0xdcb048, 0xe8c460] : [0x4a8048, 0x5a9450, 0x74ac5c];
      for (let k = 0; k < 9; k++) { const a = k * 2.4, d = k ? 1.0 : 0, up = k ? (k % 3) * 0.5 : 1.3, r = (k ? 0.85 : 1.1) * s; set(c[k ? k % 2 : 2]); K.ball(x + Math.cos(a) * d * s, gy + (2.7 + up) * s, z + Math.sin(a) * d * s, r, r * 0.85, r, 7, 5, { wob: 0.15 }); }
    };
    const bed = (x, z, w, d, i) => {
      if (L.cuts.some((c) => c.hole && x + w / 2 > c.hole[0] - 3 && x - w / 2 < c.hole[2] + 3 && z + d / 2 > c.hole[1] - 8 && z - d / 2 < c.hole[3] + 8)) return;
      set(0xe4dccb); K.box(x, gy + 0.2, z, w, 0.4, d, { b: 0.05, skip: 'y' });
      set(0x6aa456); K.top(x, gy + 0.42, z, w - 0.6, d - 0.6);
      tree(x, z, i % 3 !== 1, 0.75 + R() * 0.2);
      for (let k = 0; k < 4; k++) { set([0xf08aa0, 0xffffff, 0xffd040, 0xe86a5a][(i + k) % 4]); K.ball(x + (k % 2 ? 1 : -1) * (w / 2 - 0.9), gy + 0.6, z + (k < 2 ? 1 : -1) * (d / 2 - 0.9), 0.45, 0.3, 0.45, 6, 4); }
    };
    let i = 0;
    for (let z = z0 + 2; z <= z1; z += 9) { bed(x0 - 7, z, 5, 6, i++); bed(x1 + 7, z, 5, 6, i++); }
    for (let x = x0 + 2; x <= x1; x += 9) { bed(x, z0 - 8, 6, 5, i++); bed(x, z1 + 8, 6, 5, i++); }
    for (let z = z0 - 2; z <= z1 + 4; z += 9) for (const x of [x0 - 12.5, x1 + 12.5]) { set(0x3a4458); K.cyl(x, gy, z, 0.1, 0.08, 4, 5); set(0xfff0c8); K.ball(x, gy + 4.1, z, 0.35, 0.35, 0.35, 8, 6); }
    // cars on the ring road
    for (let k = 0; k < 14; k++) {
      const side = k % 4, t = R(), c = [0xd85a4a, 0xf0f0f0, 0x4a80c8, 0xf0c040, 0x60a888][k % 5];
      const horiz = side < 2, x = horiz ? x0 + (x1 - x0) * t : side === 2 ? x0 - P - 3.5 : x1 + P + 8.5, z = horiz ? (side ? z1 + P + 3.5 : z0 - P - 8.5) : z0 + (z1 - z0) * t;
      K.push(x, gy, z, horiz ? 0 : Math.PI / 2);
      set(c); K.box(0, 0.7, 0, 4, 0.8, 1.8, { b: 0.15 }); set(0x34445e); K.box(-0.2, 1.35, 0, 2.2, 0.6, 1.6, { b: 0.1 }); set(c); K.top(-0.2, 1.66, 0, 1.8, 1.4);
      K.pop();
    }
  }
  const cell = 24, n = Math.ceil(ext / cell), keep = F.level === 0 ? 40 : 16;
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
    const bx = Math.floor(cx / cell + i) * cell + 12, bz = Math.floor(cz / cell + j) * cell + 12;
    if (bx > x0 - keep && bx < x1 + keep && bz > z0 - keep && bz < z1 + keep) continue;
    if (bz > z1 + 30 + F.drop) continue;
    const park = R() < 0.12;
    if (park) {
      K.m(0x6aa85a); K.fx = 2; K.top(bx, gy + 0.1, bz, 18, 18);
      for (let k = 0; k < (HI ? 7 : 3); k++) { K.m(k % 2 ? 0xe0b040 : 0x4f9a50); K.fx = 2; K.ball(bx + (R() - 0.5) * 14, gy + 2.5, bz + (R() - 0.5) * 14, 2.4, 2.2, 2.4, 6, 4); }
      continue;
    }
    const parts = R() < 0.5 ? 1 : 2;
    for (let k = 0; k < parts; k++) {
      const w = parts === 1 ? 12 + R() * 5 : 7.5, d = 11 + R() * 6, px = bx + (parts === 1 ? 0 : (k - 0.5) * 9.5);
      let h = 8 + R() * R() * 50 + (F.level ? 6 : 0);
      // nothing pokes above the floor near the tower
      const near = Math.max(x0 - px, px - x1, z0 - bz, bz - z1, 0);
      if (F.level === 0) { if (bz > z0 - 30) continue; h = 10 + R() * 20; }
      else {
        h = Math.min(h, Math.max(4, F.drop - 6 + Math.max(0, near - 30) * 0.5));
        if (bz > z1) h = Math.min(h, Math.max(3, F.drop * 0.6));
      }
      const col = cols[(R() * cols.length) | 0];
      K.m(col); K.fx = 1; K.phase = R(); K.box(px, gy + h / 2, bz, w, h, d, { b: 0, skip: 'yY' });
      K.m(mul(col, 0.8)); K.fx = 2; K.top(px, gy + h, bz, w, d);
      K.m(mul(col, 0.62)); K.fx = 2; K.box(px + w * 0.1, gy + h + 0.8, bz, w * 0.4, 1.6, d * 0.4, { b: 0, skip: 'y' });
      if (R() < 0.25) { K.m(0x6aa860); K.fx = 2; K.top(px, gy + h + 0.05, bz, w - 2, d - 2); }
    }
  }
  const g = K.geometry(); K.release(); return g;
}
