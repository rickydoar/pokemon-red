import { noise } from '../../../../../core.js';
import { mix, sag } from '../../../../../hd/town/kit.js';
import { PAL } from '../../../../../hd/town/parts.js';
import { lifeRing, gull } from '../../../../../hd/world/trails/cerulean/props.js';
import { Q, HP, armTo } from './ctx.js';
import { WOOD, PAINT, pile, wrap, crook, ladder } from './props.js';

// The boardwalks of Silence Bridge. Every deck shape becomes a set of axis-aligned planking
// panels; railings follow the outline of their union, so junctions stay open.

const PLANKS = [0xbc9266, 0xa8805a, 0xc8a47a, 0x9c7a5a, 0xb89878, 0xa48a70, 0xc49a6c];
const GREY = 0xa39888, MOSS = 0x7c8a58;

// Openings left in the railings: [x, z, half width, kind].
const GAPS = [
  [90.5, 24, 1.3, 'ladder'], [87, 20.5, 1.1, 'ladder'], [90.6, -8.5, 1.1, 'ladder'],
  [70, -62, 1.2, 'moor'], [58, 24, 1.2, 'moor'], [116, -43, 1.2, 'moor'], [75, -74, 1.0, 'moor'],
];

const rect = (x0, z0, x1, z1, o) => ({ x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1), ...o });

function subtract(r, c) {
  if (c.x1 <= r.x0 + 1e-6 || c.x0 >= r.x1 - 1e-6 || c.z1 <= r.z0 + 1e-6 || c.z0 >= r.z1 - 1e-6) return [r];
  const out = [], a = Math.max(r.z0, c.z0), b = Math.min(r.z1, c.z1);
  if (c.z0 > r.z0) out.push({ ...r, z1: c.z0 });
  if (c.z1 < r.z1) out.push({ ...r, z0: c.z1 });
  if (c.x0 > r.x0) out.push({ ...r, x1: c.x0, z0: a, z1: b });
  if (c.x1 < r.x1) out.push({ ...r, x0: c.x1, z0: a, z1: b });
  return out;
}

/** Splits the deck shapes into non-overlapping panels. `along` is the walking axis. */
function panels(decks) {
  const docks = [], corners = [], runs = [], ends = [];
  decks.forEach((d, i) => {
    const style = d.rect ? 'dock' : d.w >= 2.6 ? 'main' : 'side';
    if (d.rect) { const [x, z, hw, hd] = d.rect; docks.push(rect(x - hw, z - hd, x + hw, z + hd, { kind: 'dock', style, along: hw > hd ? 'x' : 'z', i })); return; }
    const P = d.path, w = d.w;
    for (let k = 1; k < P.length - 1; k++) {
      const [ax, az] = P[k - 1], [bx, bz] = P[k], [cx, cz] = P[k + 1];
      if ((ax === bx) !== (bx === cx)) corners.push(rect(bx - w, bz - w, bx + w, bz + w, { kind: 'corner', style, along: 'x', i }));
    }
    for (let k = 0; k < P.length - 1; k++) {
      const [ax, az] = P[k], [bx, bz] = P[k + 1], alongX = az === bz, s = Math.sign(alongX ? bx - ax : bz - az);
      const e0 = k === 0 ? w : 0, e1 = k === P.length - 2 ? w : 0;
      runs.push(alongX ? rect(ax - s * e0, az - w, bx + s * e1, az + w, { kind: 'run', style, along: 'x', i }) : rect(ax - w, az - s * e0, ax + w, bz + s * e1, { kind: 'run', style, along: 'z', i }));
      if (e0) ends.push({ x: ax, z: az, dx: alongX ? -s : 0, dz: alongX ? 0 : -s, w });
      if (e1) ends.push({ x: bx, z: bz, dx: alongX ? s : 0, dz: alongX ? 0 : s, w });
    }
  });
  const all = [...docks, ...corners, ...runs], out = [];
  all.forEach((r, k) => {
    let parts = [r];
    for (let j = 0; j < k; j++) parts = parts.flatMap((p) => subtract(p, all[j]));
    for (const p of parts) if (p.x1 - p.x0 > 0.05 && p.z1 - p.z0 > 0.05) out.push(p);
  });
  const inside = (x, z) => all.some((r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1);
  const owner = (x, z) => all.find((r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1);
  return { list: out, all, inside, owner, ends: ends.filter((e) => !inside(e.x + e.dx * (e.w + 0.5), e.z + e.dz * (e.w + 0.5))) };
}

/** Outer edges of the union as straight runs { ax, az, bx, bz, nx, nz }. */
function outline(P) {
  const xs = [...new Set(P.all.flatMap((r) => [r.x0, r.x1]).map((v) => +v.toFixed(3)))].sort((a, b) => a - b);
  const zs = [...new Set(P.all.flatMap((r) => [r.z0, r.z1]).map((v) => +v.toFixed(3)))].sort((a, b) => a - b);
  const fill = xs.slice(0, -1).map((x, i) => zs.slice(0, -1).map((z, j) => P.inside((x + xs[i + 1]) / 2, (z + zs[j + 1]) / 2)));
  const f = (i, j) => !!fill[i]?.[j], edges = [];
  for (let j = 0; j <= zs.length - 1; j++) for (const s of [1, -1]) {
    let start = null;
    for (let i = 0; i <= xs.length - 1; i++) {
      const on = i < xs.length - 1 && (s > 0 ? f(i, j - 1) && !f(i, j) : f(i, j) && !f(i, j - 1));
      if (on && start === null) start = i;
      if (!on && start !== null) { edges.push({ ax: xs[start], az: zs[j], bx: xs[i], bz: zs[j], nx: 0, nz: s }); start = null; }
    }
  }
  for (let i = 0; i <= xs.length - 1; i++) for (const s of [1, -1]) {
    let start = null;
    for (let j = 0; j <= zs.length - 1; j++) {
      const on = j < zs.length - 1 && (s > 0 ? f(i - 1, j) && !f(i, j) : f(i, j) && !f(i - 1, j));
      if (on && start === null) start = j;
      if (!on && start !== null) { edges.push({ ax: xs[i], az: zs[start], bx: xs[i], bz: zs[j], nx: s, nz: 0 }); start = null; }
    }
  }
  return edges;
}

/** One board lying along local X, top at y, with softened long edges. */
function board(K, x0, x1, z0, z1, y, col, k0 = 1, k1 = 1) {
  K.mat(col, 'wood');
  const b = 0.025, len = x1 - x0, n = 1;
  const row = (z, yy, ny, nz, k) => {
    const ids = [];
    for (let i = 0; i <= n; i++) { const u = i / n, kk = k0 + (k1 - k0) * u; ids.push(K.v(x0 + len * u, yy, z, 0, ny, nz, x0 + len * u, z, kk * k)); }
    return ids;
  };
  const strip = (A, B) => { for (let i = 0; i < n; i++) K.quad(A[i], A[i + 1], B[i + 1], B[i]); };
  const top0 = row(z0 + b, y, 1, 0, 1), top1 = row(z1 - b, y, 1, 0, 1);
  strip(top0, top1);
  if (Q > 0.5) { strip(row(z0, y - b * 1.6, 0.5, -1, 0.72), top0); strip(top1, row(z1, y - b * 1.6, 0.5, 1, 0.72)); }
  else { strip(row(z0, y - 0.05, 0.5, -1, 0.7), top0); strip(top1, row(z1, y - 0.05, 0.5, 1, 0.7)); }
}

function nail(K, x, y, z) { const r = 0.022; K.face([[x - r, y, z], [x, y, z + r], [x + r, y, z], [x, y, z - r]], [0, 1, 0]); }

function tone(K, x, z) {
  const w = noise(x * 0.18, z * 0.18), m = noise(x * 0.4 + 9, z * 0.4);
  let c = mix(K.pick(PLANKS), GREY, Math.max(0, w - 0.4) * 1.0);
  if (m > 0.8) c = mix(c, MOSS, 0.18);
  if (K.R() < 0.04) c = mix(c, 0xd8a870, 0.5); // a fresh replacement board
  return K.vary(c, 0.08, 0.03);
}

/** Fills a local rectangle with boards running along X, staggered. */
function planking(K, x0, x1, z0, z1, y, pw, maxLen, ox, oz, swap) {
  const rows = Math.max(1, Math.round((z1 - z0) / pw)), st = (z1 - z0) / rows, gap = 0.022;
  for (let r = 0; r < rows; r++) {
    const a = z0 + r * st + gap / 2, b = a + st - gap;
    let x = x0, first = true;
    while (x < x1 - 0.01) {
      let l = maxLen * (first ? K.rnd(0.45, 1) : K.rnd(0.8, 1.2)); first = false;
      if (x1 - (x + l) < maxLen * 0.35) l = x1 - x;
      const e = x + l, wx = swap ? oz + a : ox + x, wz = swap ? ox + x : oz + a;
      const yy = y + K.rnd(-0.008, 0.004);
      board(K, x + (x > x0 ? gap / 2 : 0), e - (e < x1 ? gap / 2 : 0), a, b, yy, tone(K, wx, wz), K.rnd(0.86, 0.96), K.rnd(0.86, 0.96));
      if (Q >= 1 && l > 1) { K.mat(0x4a3c36); nail(K, x + 0.14, yy + 0.004, a + st * 0.5); nail(K, e - 0.14, yy + 0.004, a + st * 0.5); }
      x = e;
    }
  }
}

function panel(B, p) {
  const cx = (p.x0 + p.x1) / 2, cz = (p.z0 + p.z1) / 2, K = B.K(cx, cz), y = B.Y;
  const pw = Q < 0.6 ? 0.7 : 0.46;
  // underlay hides the seams between boards
  K.mat(0x4e3828, 'wood'); K.box(cx, y - 0.12, cz, p.x1 - p.x0, 0.1, p.z1 - p.z0, { b: 0 });
  if (p.kind === 'run') {
    const alongX = p.along === 'x', hw = (alongX ? p.z1 - p.z0 : p.x1 - p.x0) / 2, hl = (alongX ? p.x1 - p.x0 : p.z1 - p.z0) / 2;
    K.push(cx, 0, cz, alongX ? HP : 0);
    planking(K, -hw, hw, -hl, hl, y, pw, hw > 2.3 ? hw * 2 * 0.75 : 9, cx, cz, alongX);
    // stringers and cross beams
    K.mat(WOOD.beam, 'wood');
    for (const s of [-0.55, 0.55]) K.box(s * hw, y - 0.3, 0, 0.18, 0.26, hl * 2, { b: 0, grain: 2 });
    const n = Math.max(1, Math.round((hl * 2) / 4));
    for (let i = 0; i <= n; i++) {
      const z = -hl + 0.2 + ((hl * 2 - 0.4) * i) / n;
      K.mat(WOOD.dark, 'wood'); K.box(0, y - 0.52, z, hw * 2 + 0.2, 0.22, 0.22, { b: 0 });
      if (i % 3 === 1 && Q > 0.5) K.beam([-hw, y - 0.6, z], [hw, B.wy - 0.5, z], 0.1, 0.14, { b: 0 });
    }
    K.pop();
    return;
  }
  // docks and corners: a border of darker boards around a laid field
  const bw = p.kind === 'corner' ? 0.35 : 0.45, { x0, x1, z0, z1 } = p;
  const rim = 0x8e6a4c;
  board(K, x0, x1, z0, z0 + bw - 0.02, y + 0.004, K.vary(rim, 0.06));
  board(K, x0, x1, z1 - bw + 0.02, z1, y + 0.004, K.vary(rim, 0.06));
  K.push(0, 0, 0, HP); // local x -> -z, local z -> x
  board(K, -z1 + bw, -z0 - bw, x0, x0 + bw - 0.02, y + 0.004, K.vary(rim, 0.06));
  board(K, -z1 + bw, -z0 - bw, x1 - bw + 0.02, x1, y + 0.004, K.vary(rim, 0.06));
  K.pop();
  const ix0 = x0 + bw, ix1 = x1 - bw, iz0 = z0 + bw, iz1 = z1 - bw;
  if (p.kind === 'corner') {
    // basket weave in four quarters
    for (let q = 0; q < 4; q++) {
      const qx = q & 1 ? cx : ix0, qz = q & 2 ? cz : iz0, w = (ix1 - ix0) / 2, d = (iz1 - iz0) / 2;
      if (q === 0 || q === 3) planking(K, qx, qx + w, qz, qz + d, y, pw, 9, 0, 0, false);
      else { K.push(qx + w / 2, 0, qz + d / 2, HP); planking(K, -d / 2, d / 2, -w / 2, w / 2, y, pw, 9, qz, qx, true); K.pop(); }
    }
  } else {
    if (p.along === 'z') planking(K, ix0, ix1, iz0, iz1, y, pw, 3.2, 0, 0, false);
    else { K.push(cx, 0, cz, HP); planking(K, -(iz1 - iz0) / 2, (iz1 - iz0) / 2, -(ix1 - ix0) / 2, (ix1 - ix0) / 2, y, pw, 3.2, cz, cx, true); K.pop(); }
    K.mat(WOOD.dark, 'wood');
    const n = Math.round((z1 - z0) / 3.5);
    for (let i = 1; i < n; i++) { const z = z0 + ((z1 - z0) * i) / n; K.box(cx, y - 0.4, z, x1 - x0 - 0.2, 0.3, 0.24, { b: 0 }); }
    for (const s of [-0.4, 0.4]) K.cyl(cx + s * (x1 - x0) * 0.6, B.wy - 2, cz, 0.18, 0.18, y - B.wy + 1.8, 6, { top: false, k0: 0.5 });
  }
}

/** Inlaid compass rose on a landing. */
function compass(K, x, y, z, r) {
  K.mat(0x6e4c36, 'wood'); K.lathe(x, y + 0.012, z, [[r, 0], [r * 0.9, 0]], 32);
  K.mat(0xd8c0a0, 'wood'); K.lathe(x, y + 0.01, z, [[r * 0.9, 0], [0, 0]], 32);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2, L = i % 2 ? r * 0.55 : r * 0.86, w = r * (i % 2 ? 0.12 : 0.16);
    const tip = [x + Math.sin(a) * L, y + 0.018 + (i % 2 ? 0 : 0.004), z - Math.cos(a) * L];
    for (const s of [-1, 1]) {
      const b = a + s * HP, side = [x + Math.sin(b) * w, tip[1], z - Math.cos(b) * w];
      K.mat(i % 2 ? (s > 0 ? 0x8a6446 : 0xb08a64) : s > 0 ? (i ? PAINT.navy : PAINT.red) : (i ? 0x5a84b8 : 0xf08a70), 'wood');
      K.face([[x, tip[1], z], side, tip], [0, 1, 0]);
    }
  }
}

export function buildDecks(B) {
  const { def: D, Y, wy } = B, P = panels(D.decks), lax = D.at.snorlax;
  for (const p of P.list) panel(B, p);
  for (const p of P.list) if (p.kind === 'dock' && p.x1 - p.x0 >= 12) compass(B.K(p.x0, p.z0), (p.x0 + p.x1) / 2, Y, (p.z0 + p.z1) / 2, 2.2);

  const edges = outline(P), posts = new Map(), bays = [];
  const nearLax = (x, z) => Math.hypot(x - lax[0], z - lax[1]) < 3.6;
  const gapAt = (x, z) => GAPS.find((g) => Math.hypot(g[0] - x, g[1] - z) < g[2]);
  // a railing belongs wherever the ground just outside is not walkable land
  const open = (x, z, nx, nz) => { const ox = x + nx * 0.6, oz = z + nz * 0.6; return B.land.d(ox, oz) < 0.4 && B.wet(ox, oz) > 0.2; };

  const post = (x, z, kind, e) => {
    const k = Math.round(x * 4) + ',' + Math.round(z * 4);
    let p = posts.get(k);
    if (!p) posts.set(k, (p = { x, z, kind, nx: 0, nz: 0, style: e.style }));
    else if (kind === 'end' || (kind === 'corner' && p.kind === 'mid')) p.kind = kind;
    p.nx += e.nx; p.nz += e.nz;
    return p;
  };

  for (const e of edges) {
    const len = Math.hypot(e.bx - e.ax, e.bz - e.az), dx = (e.bx - e.ax) / len, dz = (e.bz - e.az) / len;
    const at = (t) => [e.ax + dx * t, e.az + dz * t];
    // fascia along the whole outline
    const [mx, mz] = at(len / 2), K = B.K(mx, mz);
    K.mat(K.vary(WOOD.beam, 0.06), 'wood');
    K.beam([e.ax, Y - 0.17, e.az], [e.bx, Y - 0.17, e.bz], 0.12, 0.36, { b: 0.02, ext: 0.12 });
    K.mat(WOOD.dark, 'wood'); K.beam([e.ax, Y - 0.4, e.az], [e.bx, Y - 0.4, e.bz], 0.08, 0.1, { b: 0 });

    // split into railed stretches
    const n = Math.max(1, Math.ceil(len / 0.25)), st = len / n;
    let s0 = null;
    for (let i = 0; i <= n; i++) {
      const [x, z] = at((i + 0.5) * st);
      const on = i < n && !open(x, z, e.nx, e.nz) && !gapAt(x, z);
      if (on && s0 === null) s0 = i * st;
      if (!on && s0 !== null) {
        const s1 = i * st, L = s1 - s0;
        if (L > 0.6) {
          const [cx, cz] = at((s0 + s1) / 2), own = P.owner(cx - e.nx * 0.3, cz - e.nz * 0.3);
          const E = { nx: e.nx, nz: e.nz, style: own?.style || 'main' };
          const m = Math.max(1, Math.round(L / 3)), sp = L / m;
          let prev = null;
          for (let k = 0; k <= m; k++) {
            const [px, pz] = at(s0 + k * sp);
            const kind = k === 0 ? (s0 < 0.01 ? 'corner' : 'end') : k === m ? (s1 > len - 0.01 ? 'corner' : 'end') : 'mid';
            const p = post(px, pz, kind, E);
            if (prev) bays.push({ a: prev, b: p, nx: e.nx, nz: e.nz, dx, dz, len: sp, style: E.style, k, m });
            prev = p;
          }
        }
        s0 = null;
      }
    }
  }

  // posts: corners and run ends carry lanterns, with more spaced along long stretches
  // the arches at both ends of the bridge carry their own lamps
  const lamps = [{ x: 70, z: -101.5 }, { x: 64, z: 40 }];
  const far = (p, d) => lamps.every((q) => Math.hypot(q.x - p.x, q.z - p.z) > d);
  const list = [...posts.values()];
  for (const p of list) if (p.kind === 'end' && !nearLax(p.x, p.z) && far(p, 3) && Math.hypot(p.x - 70, p.z + 101.5) > 6 && Math.hypot(p.x - 64, p.z - 40) > 6) { p.lamp = true; lamps.push(p); }
  for (const p of list) if (p.kind === 'corner' && far(p, 5)) { p.lamp = true; lamps.push(p); }
  for (const p of list) if (p.kind === 'mid' && !nearLax(p.x, p.z) && Math.hypot(p.x - lax[0], p.z - lax[1]) > 6 && far(p, 13)) { p.lamp = true; lamps.push(p); }

  let gi = 0;
  for (const p of list) {
    const K = B.K(p.x, p.z), l = Math.hypot(p.nx, p.nz) || 1, ox = p.nx / l, oz = p.nz / l;
    const x = p.x + ox * 0.1, z = p.z + oz * 0.1, y0 = Math.min(wy - 1.5, B.h(x, z) - 0.4);
    p.px = x; p.pz = z;
    if (nearLax(p.x, p.z)) { pile(K, x, z, y0, Y + 0.15, 0.16, wy); p.low = true; continue; }
    if (p.lamp) {
      const top = Y + 2.5;
      pile(K, x, z, y0, top, 0.2, wy, WOOD.dark);
      wrap(K, x, Y + 0.8, z, 0.2, 3); wrap(K, x, top - 0.5, z, 0.2, 2);
      const lp = crook(K, x, top + 0.1, z, armTo(x, z, x - ox, z - oz));
      B.glow(lp[0], lp[1], lp[2], 1.1, [0.16, 0.09, 0.03]);
    } else if (p.style === 'side') {
      pile(K, x, z, y0, Y + 1.05, 0.15, wy);
      wrap(K, x, Y + 0.8, z, 0.15, 2);
      if (gi++ % 9 === 3 && Math.hypot(x - lax[0], z - lax[1]) > 14) gull(K, x, Y + 1.05, z, gi * 1.7, 1.0);
    } else {
      pile(K, x, z, y0, Y - 0.1, 0.17, wy);
      K.mat(K.vary(WOOD.dark, 0.08), 'wood'); K.box(x, Y + 0.45, z, 0.2, 1.3, 0.2, { b: 0.03, ao: 0.2 });
      K.mat(p.style === 'dock' ? PAINT.white : WOOD.pale, 'wood'); K.box(x, Y + 1.12, z, 0.27, 0.07, 0.27, { b: 0.02 });
      if (p.style === 'dock') { K.mat(PAINT.teal, 'wood'); K.lathe(x, Y + 1.15, z, [[0.12, 0], [0.1, 0.06], [0, 0.16]], 4, { a0: Math.PI / 4 }); }
      if (gi++ % 13 === 5) gull(K, x, Y + 1.16, z, gi * 1.3, 1.0);
    }
  }

  for (const b of bays) {
    const { a, b: c } = b, mx = (a.px + c.px) / 2, mz = (a.pz + c.pz) / 2, K = B.K(mx, mz);
    if (a.low || c.low || nearLax(mx, mz)) { b.skip = true; continue; }
    const A3 = (h) => [a.px, Y + h, a.pz], C3 = (h) => [c.px, Y + h, c.pz];
    if (b.style === 'side') {
      K.mat(PAL.rope, 'rope'); K.tube(sag(A3(0.88), C3(0.88), 0.28 * (b.len / 3), 6), 0.035, 4);
      K.tube(sag(A3(0.48), C3(0.48), 0.16 * (b.len / 3), 5), 0.025, 3);
      b.rail = 0.65;
    } else {
      K.mat(K.vary(b.style === 'dock' ? 0xe8dcc4 : WOOD.rail, 0.06), 'wood'); K.beam(A3(0.98), C3(0.98), 0.16, 0.1, { b: 0.025, skip: 'xX' });
      K.mat(K.vary(WOOD.rail, 0.08), 'wood'); K.beam(A3(0.5), C3(0.5), 0.07, 0.12, { b: 0, skip: 'xX' });
      if (b.style === 'dock') {
        K.mat(K.vary(0x9a7454, 0.08), 'wood');
        K.beam(A3(0.12), C3(0.9), 0.06, 0.08, { b: 0 }); K.beam(A3(0.9), C3(0.12), 0.06, 0.08, { b: 0 });
      } else {
        K.mat(PAL.rope, 'rope'); K.tube(sag(A3(0.9), C3(0.9), 0.3, 5), 0.022, 3);
      }
      b.rail = 1.0;
      if ((b.style === 'dock' && b.k === 1) || (b.style === 'main' && b.m > 5 && b.k === 3)) {
        K.push(mx - b.nx * 0.1, Y + 0.62, mz - b.nz * 0.1, Math.atan2(-b.nx, -b.nz)); lifeRing(K, 0, 0, 0.04, 0.28); K.pop();
        b.used = true;
      }
    }
    b.x = mx; b.z = mz;
  }

  for (const [x, z, , kind] of GAPS) {
    const e = edges.find((q) => Math.abs((x - q.ax) * q.nx + (z - q.az) * q.nz) < 0.3 && x >= Math.min(q.ax, q.bx) - 0.1 && x <= Math.max(q.ax, q.bx) + 0.1 && z >= Math.min(q.az, q.bz) - 0.1 && z <= Math.max(q.az, q.bz) + 0.1);
    if (!e) continue;
    const K = B.K(x, z);
    K.push(x, Y, z, Math.atan2(e.nx, e.nz));
    if (kind === 'ladder') ladder(K, 2.2);
    else {
      // a low step for boarding
      K.mat(WOOD.rail, 'wood'); K.box(0, -0.55, 0.3, 1.8, 0.08, 0.5, { b: 0.02 });
      K.mat(WOOD.dark, 'wood'); for (const s of [-0.8, 0.8]) K.box(s, -1.2, 0.5, 0.12, 1.4, 0.12, { b: 0 });
    }
    K.pop();
  }

  // steps where a deck ends on land
  for (const e of P.ends) {
    const x = e.x + e.dx * e.w, z = e.z + e.dz * e.w, K = B.K(x, z), g = B.h(x + e.dx, z + e.dz);
    K.push(x, Y, z, Math.atan2(e.dx, e.dz));
    const drop = Math.max(0.1, Y - g);
    for (let i = 0; i < 2; i++) {
      const t = -drop * (0.4 + i * 0.4);
      K.mat(tone(K, x, z), 'wood'); K.box(0, t - 0.15, 0.25 + i * 0.42, e.w * 2 - i * 0.3, 0.3, 0.44, { b: 0.03, grain: 0 });
    }
    K.pop();
    B.mow(x + e.dx * 0.5, z + e.dz * 0.5, e.dx ? 1.5 : e.w, e.dz ? 1.5 : e.w);
  }
  for (const p of P.list) B.mow((p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2, (p.x1 - p.x0) / 2, (p.z1 - p.z0) / 2);

  return { P, bays: bays.filter((b) => !b.skip) };
}
