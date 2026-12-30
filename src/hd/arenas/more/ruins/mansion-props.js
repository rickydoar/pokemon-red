import { lerp, clamp, smooth } from '../../../../core.js';
import { boulder } from '../../rock/geo.js';
import { surf, tri, seg, count, mix, archPts, circlePts, sag, curve, TAU, Q } from './kit.js';
import { M, C } from './mansion-mat.js';

// Architecture and laboratory props. Each is built in the kit's current frame, facing +Z.

export const stone = (K, c = C.stone, wear = 0.5) => surf(K, c, M.stone, wear);
export const plaster = (K, c = C.plaster, wear = 0.5) => surf(K, c, M.plaster, wear);
export const brick = (K, c = C.brick, wear = 0.5) => surf(K, c, M.brick, wear);
export const wood = (K, c = C.wood, wear = 0.3) => surf(K, c, M.wood, wear);
export const metal = (K, c = C.iron, rust = 0.4) => surf(K, c, M.metal, rust);
export const glow = (K, c, g = 1) => surf(K, c, M.glow, g);
export const lamp = (K, c, g = 1.2) => surf(K, c, M.lamp, g);
export const cloth = (K, c = C.red) => surf(K, c, M.cloth, 0);

const BOOKS = [0x7a2e30, 0x2e4a6a, 0x3e5e3a, 0x8a6a30, 0x5a3a5a, 0x6a4a34, 0xa89a80];

/** Fluted column on a plinth. `broken` leaves a jagged stump. */
export function column(K, x, y, z, r, h, { broken = false, col = C.stone } = {}) {
  K.push(x, y, z);
  const n = seg(16, 10);
  stone(K, C.stoneDark); K.box(0, r * 0.4, 0, r * 2.8, r * 0.8, r * 2.8, { b: r * 0.1, ao: 0.3, skip: 'y' });
  stone(K, col); K.lathe(0, r * 0.8, 0, [[r * 1.3, 0, 0.8], [r * 1.3, r * 0.2], [r * 1.12, r * 0.35], [r * 1.18, r * 0.5], [r, r * 0.7]], n);
  const y0 = r * 1.5, y1 = broken ? h : h - r * 1.3;
  // flutes
  const fl = Q < 0.6 ? 8 : 12, jagH = Array.from({ length: fl * 2 }, (_, i) => (broken ? (Math.sin(i * 0.5 + x) * 0.5 + K.R() * 0.6) * r * 1.4 : 0));
  const P = (i, t) => { const q = i % (fl * 2), a = (q / (fl * 2)) * TAU, rr = r * (q % 2 ? 0.9 : 1) * (1 - 0.12 * t); return [Math.cos(a) * rr, lerp(y0, y1, t) + jagH[q] * t, Math.sin(a) * rr, a]; };
  const rows = broken ? 2 : 4;
  for (let i = 0; i < fl * 2; i++) for (let j = 0; j < rows; j++) {
    const a = P(i, j / rows), b = P(i + 1, j / rows), c = P(i + 1, (j + 1) / rows), d = P(i, (j + 1) / rows);
    const k = (q, t) => (q % 2 ? 0.78 : 1.05) * lerp(0.8, 1, smooth(0, 0.3, t));
    const ids = [[a, i, j / rows], [b, i + 1, j / rows], [c, i + 1, (j + 1) / rows], [d, i, (j + 1) / rows]].map(([p, q, t]) => K.v(p[0], p[1], p[2], Math.cos(p[3] + (q % 2 ? 0 : 0.2)), 0, Math.sin(p[3] + (q % 2 ? 0 : 0.2)), 0, 0, k(q, t)));
    K.quad(...ids);
  }
  if (broken) {
    stone(K, C.stoneDark, 0.8);
    for (let i = 0; i < fl * 2; i++) tri(K, P(i, 1), P(i + 1, 1), [r * 0.1, y1 - r * 0.2, 0], [0, 0, 0], 0.9);
  } else {
    K.lathe(0, y1, 0, [[r * 0.88, 0, 0.8], [r * 1.0, r * 0.1], [r * 0.95, r * 0.25], [r * 1.35, r * 0.9]], n);
    metal(K, C.brass, 0.5); K.lathe(0, y1 - r * 0.1, 0, [[r * 0.9, 0], [r * 1.02, r * 0.05], [r * 1.02, r * 0.18], [r * 0.9, r * 0.22]], n);
    stone(K, col); K.box(0, h - r * 0.2, 0, r * 3, r * 0.4, r * 3, { b: r * 0.08 });
  }
  K.pop();
}

/** Fallen column drums. */
export function fallenColumn(K, x, z, r, n, ry) {
  K.push(x, 0, z, ry);
  for (let i = 0; i < n; i++) {
    const len = r * K.rnd(2, 3.2);
    stone(K, K.vary(C.stone, 0.08), 0.8);
    K.push(i * r * 3.3, r * 0.85, K.rnd(-0.4, 0.4) * r, K.rnd(-0.3, 0.3), 0, Math.PI / 2);
    K.lathe(0, -len / 2, 0, [[0, 0, 0.8], [r * 0.92, 0, 0.85], [r, r * 0.1], [r, len - r * 0.1], [r * 0.92, len], [0, len, 0.85]], seg(12, 8), { crease: 0.7 });
    K.pop();
  }
  K.pop();
}

/** Heap of masonry. */
export function rubble(K, x, y, z, r, h = r * 0.45, n = 10) {
  // mound
  stone(K, 0x7a6e66, 0.9);
  const ph = K.R() * 9;
  K.grid(seg(14, 8), 4, (u, v) => { const a = u * TAU, w = 1 + 0.2 * Math.sin(a * 3 + ph), s = 1 - v; return [x + Math.cos(a) * r * s * w, y + h * 0.8 * Math.sin(v * 1.57) - 0.1, z + Math.sin(a) * r * s * w, lerp(0.6, 1, v)]; }, { flip: false, n: (p, nn) => (nn[1] < 0 ? nn.map((q) => -q) : nn) });
  for (let i = 0, m = count(n, 4); i < m; i++) {
    const a = K.R() * TAU, d = Math.sqrt(K.R()) * r, s = r * K.rnd(0.12, 0.3), yy = y + h * 0.7 * (1 - d / r);
    const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, roll = K.R();
    if (roll < 0.4) { (K.R() < 0.5 ? brick : stone)(K, K.vary(K.R() < 0.5 ? C.brick : C.stone, 0.1), 0.8); K.rbox(px, yy + s * 0.2, pz, s * 1.8, s * 0.8, s, K.rnd(-0.5, 0.5), K.R() * 3, K.rnd(-0.5, 0.5), { b: s * 0.1 }); }
    else boulder(K, px, yy - s * 0.2, pz, s, s * 1.1, roll < 0.7 ? C.stone : C.plaster2, { kind: M.stone, detail: 0.8, tilt: 0.5 });
  }
}

/** Splintered timber between two points. */
export function timber(K, a, b, w = 0.5, { col = C.woodDark, wear = 0.6, splinter = true } = {}) {
  wood(K, K.vary(col, 0.1), wear); K.beam(a, b, w, w * 1.2, { b: w * 0.08 });
  if (!splinter) return;
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d);
  for (let i = 0; i < 3; i++) {
    const o = [K.rnd(-0.3, 0.3) * w, K.rnd(-0.3, 0.3) * w, K.rnd(-0.3, 0.3) * w], e = (w * K.rnd(0.8, 2.2)) / l;
    K.rod([b[0] + o[0], b[1] + o[1], b[2] + o[2]], [b[0] + o[0] + d[0] * e, b[1] + o[1] + d[1] * e, b[2] + o[2] + d[2] * e], w * 0.25, 0.01, 4);
  }
}

/** Balustrade from (x0,z0) to (x1,z1) at height y. `gaps` is the chance a baluster is missing. */
export function balustrade(K, x0, z0, x1, z1, y, { h = 1.3, gaps = 0.1, y1 = y, col = C.stone } = {}) {
  const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(2, Math.round(len / (Q < 0.6 ? 1.1 : 0.75)));
  stone(K, col); K.beam([x0, y + h, z0], [x1, y1 + h, z1], 0.4, 0.22, { b: 0.05 });
  K.beam([x0, y + 0.1, z0], [x1, y1 + 0.1, z1], 0.36, 0.2, { b: 0.03 });
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = lerp(x0, x1, t), z = lerp(z0, z1, t), yy = lerp(y, y1, t);
    if (i === 0 || i === n || i % 8 === 0) { stone(K, col); K.box(x, yy + h / 2, z, 0.5, h + 0.2, 0.5, { b: 0.05 }); K.ball(x, yy + h + 0.35, z, 0.25, 0.25, 0.25, 8, 5); continue; }
    if (K.R() < gaps) continue;
    stone(K, col);
    K.lathe(x, yy + 0.2, z, [[0.13, 0, 0.7], [0.17, h * 0.25], [0.08, h * 0.55], [0.12, h - 0.3]], 6);
  }
}

/** Straight flight of stairs climbing toward -Z from the origin. */
export function stairs(K, w, n, rise, run, { runner = true, damage = 0.15 } = {}) {
  for (let i = 0; i < n; i++) {
    const y = (i + 1) * rise, z = -i * run;
    stone(K, K.vary(C.stone, 0.05), 0.6);
    const cut = K.R() < damage ? w * K.rnd(0.15, 0.35) : 0, side = K.R() < 0.5 ? -1 : 1;
    K.box((side * cut) / 2, y - rise / 2 - (i ? 0.2 : 0), z - run / 2, w - cut, rise + (i ? 0.4 : 0), run + 0.05, { b: 0.04, ao: 0.25 });
    if (runner && K.R() > damage * 0.5) { cloth(K, C.red); K.box(0, y + 0.02, z - run / 2, w * 0.45, 0.04, run, { b: 0 }); K.box(0, y - rise / 2, z + 0.04, w * 0.45, rise, 0.03, { b: 0 }); }
  }
  // solid cheek under the flight
  stone(K, C.stoneDark, 0.6);
  K.push(0, 0, 0, Math.PI / 2);
  K.extrude([[run, 0], [n * run, 0], [n * run, n * rise - 0.3]], -w / 2 + 0.1, w / 2 - 0.1, { b: 0 });
  for (const s of [-1, 1]) { stone(K, C.stone, 0.6); K.beam([run, 0.1, s * w / 2], [n * run, n * rise - rise * 0.5, s * w / 2], 0.3, 0.6, { b: 0.05 }); }
  K.pop();
}

/** Wall panel in XY (z in [-t,0]) with an arched window; surviving glass goes to G. */
export function windowWall(K, G, w, h, { ow = w * 0.45, sill = 2, oh = h * 0.6, t = 1, col = C.plaster, broken = 0.5, top = null, wear = 0.5, frame = true } = {}) {
  const r = ow / 2, spring = sill + oh - r;
  plaster(K, col, wear);
  // below sill, sides, and spandrel
  K.box(0, sill / 2, -t / 2, w, sill, t, { b: 0, ao: 0.3 });
  const sw = (w - ow) / 2;
  const H = (x) => (top ? top(x) : h);
  for (const s of [-1, 1]) {
    const xa = s * r, xb = s * (w / 2);
    if (top) { const pts = [[xa, sill], [xb, sill]]; for (let i = 0; i <= 4; i++) { const x = lerp(xb, xa, i / 4); pts.push([x, Math.max(sill + 0.5, H(x) + K.rnd(-0.5, 0.5))]); } K.extrude(pts, -t, 0, { b: 0 }); }
    else K.box((s * (w + ow)) / 4, (sill + h) / 2, -t / 2, sw, h - sill, t, { b: 0 });
  }
  if (!top || Math.min(H(-r), H(r), H(0)) > sill + oh + 0.5) {
    const pts = [];
    for (let i = 0; i <= 10; i++) { const a = Math.PI - (i / 10) * Math.PI; pts.push([Math.cos(a) * r, spring + Math.sin(a) * r]); }
    if (top) for (let i = 0; i <= 4; i++) { const x = lerp(r, -r, i / 4); pts.push([x, Math.max(sill + oh + 0.3, H(x) + K.rnd(-0.4, 0.4))]); }
    else pts.push([r, h], [-r, h]);
    K.extrude(pts, -t, 0, { b: 0 });
  }
  if (!frame) return;
  // surround
  stone(K, C.stone, 0.5);
  K.box(0, sill, 0.1, ow + 0.9, 0.35, 0.7, { b: 0.06 });
  for (const s of [-1, 1]) { const t = top ? clamp(H(s * r), sill + 0.3, spring) : spring; K.box(s * (r + 0.2), (sill + t) / 2, 0.08, 0.4, t - sill, 0.3, { b: 0.05 }); }
  const full = !top || Math.min(H(-r), H(r), H(0)) > sill + oh + 0.5;
  if (full) {
    const arc = []; for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI; arc.push([Math.cos(a) * (r + 0.2), spring + Math.sin(a) * (r + 0.2), 0.1]); }
    K.sweep(arc, [[-0.2, -0.15], [0.2, -0.15], [0.2, 0.15], [-0.2, 0.15]], { up: [0, 0, 1] });
    K.extrude([[-0.3, spring + r - 0.1], [0.3, spring + r - 0.1], [0.42, spring + r + 0.7], [-0.42, spring + r + 0.7]], 0, 0.4, { b: 0.05 });
  }
  // mullions and surviving panes
  const cols = Math.max(2, Math.round(ow / 1.3)), rows = Math.max(2, Math.round((spring - sill) / 1.5)), pw = ow / cols, ph = (spring - sill) / rows, gz = -t * 0.5;
  wood(K, C.woodDark, 0.5);
  const lim = full ? spring : Math.max(sill, Math.min(spring, H(-r), H(r)) - 0.5);
  if (lim > sill + 0.3) {
    for (let i = 1; i < cols; i++) if (K.R() > broken * 0.4) K.box(-r + i * pw, (sill + lim) / 2, gz, 0.1, lim - sill, 0.12, { b: 0 });
    for (let j = 1; j <= rows; j++) if (sill + j * ph <= lim + 0.01 && K.R() > broken * 0.4) K.box(0, sill + j * ph, gz, ow, 0.1, 0.12, { b: 0 });
  }
  if (full) for (let i = 1; i < 4; i++) { const a = (i / 4) * Math.PI; K.beam([0, spring, gz], [Math.cos(a) * r, spring + Math.sin(a) * r, gz], 0.1, 0.1, { b: 0 }); }
  if (!G) return;
  sync(G, K);
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) if (sill + (j + 1) * ph <= lim + 0.01) pane(G, -r + i * pw, sill + j * ph, gz, pw, ph, broken);
  if (full) for (let i = 0; i < 8; i++) {
    if (K.R() < broken) continue;
    const a = (i / 8) * Math.PI, b = ((i + 1) / 8) * Math.PI;
    surf(G, i % 2 ? 0xffc070 : 0xc080ff, 0, 0.5);
    gtri(G, [0, spring, gz], [Math.cos(a) * r, spring + Math.sin(a) * r, gz], [Math.cos(b) * r, spring + Math.sin(b) * r, gz], [0, 0, 1], [0.3, 0.3, 0.3]);
  }
}

/** Copy K's frame to the glass kit. */
export function sync(G, K) { G.M.copy(K.M); G.NM.copy(K.NM); }

export function gtri(G, a, b, c, n, e = [0, 0, 0]) {
  const ids = [a, b, c].map((p, i) => { G.sway = e[i]; return G.v(p[0], p[1], p[2], n[0], n[1], n[2], p[0] + p[2] * 0.7, p[1]); });
  G.sway = 0; G.tri(...ids);
}

function pane(G, x, y, z, w, h, broken) {
  surf(G, 0xa0c0c8, 0, 0.15);
  const n = [0, 0, 1], A = [x, y, z], B = [x + w, y, z], Cc = [x + w, y + h, z], D = [x, y + h, z];
  if (G.R() > broken) { gtri(G, A, B, Cc, n); gtri(G, A, Cc, D, n); return; }
  if (G.R() < 0.5) return;
  const cs = [A, B, Cc, D], i = Math.floor(G.R() * 4), p = cs[i], q = cs[(i + 1) % 4], o = cs[(i + 3) % 4];
  const L = (u, v, t) => [lerp(u[0], v[0], t), lerp(u[1], v[1], t), z];
  gtri(G, p, L(p, q, G.rnd(0.4, 0.9)), L(p, o, G.rnd(0.3, 0.8)), n, [0, 1, 1]);
}

/** Tattered curtain hanging from (x,y,z). */
export function curtain(K, x, y, z, w, len, col = C.red, { tie = 0 } = {}) {
  cloth(K, col);
  const nu = 10, nv = 8, rag = Array.from({ length: nu + 1 }, () => K.rnd(0.6, 1)), ph = K.R() * 6;
  for (const sg of [1, -1]) {
    const base = K.n;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, L = len * rag[i];
      const pinch = tie ? 1 - 0.6 * Math.exp(-(((v - 0.6) / 0.15) ** 2)) : 1;
      const fold = Math.sin(u * 15 + ph);
      K.sway = v * v * 0.8;
      K.v(x + (u - 0.5) * w * pinch + tie * (1 - pinch) * w * 0.5, y - v * L, z + fold * 0.15 + v * 0.2, Math.cos(u * 15 + ph) * 0.6, 0, sg, u * w, v * L, (0.75 + 0.25 * fold) * lerp(1, 0.7, v));
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      if (j > nv * 0.6 && ((i * 7 + j * 3 + Math.floor(ph * 10)) % 11 === 0)) continue;
      const a = base + j * (nu + 1) + i; K.quad(a, a + 1, a + nu + 2, a + nu + 1);
    }
  }
  K.sway = 0;
}

export function book(K, x, y, z, ry = 0, flat = true) {
  surf(K, K.vary(K.pick(BOOKS), 0.15), M.cloth, 0);
  if (flat) { K.rbox(x, y + 0.06, z, 0.5, 0.12, 0.36, 0, ry, 0, { b: 0 }); surf(K, C.paper, M.paper); K.rbox(x, y + 0.06, z, 0.52, 0.08, 0.32, 0, ry, 0, { b: 0 }); }
  else K.rbox(x, y, z, 0.14, 0.6, 0.4, 0, ry, 0, { b: 0 });
}

export function bookshelf(K, w = 4, h = 6, { fill = 0.7 } = {}) {
  const d = 0.9;
  wood(K, C.woodDark, 0.4);
  K.box(0, h / 2, 0.05, w, h, 0.1, { b: 0 }); K.k = 0.6; K.box(0, h / 2, 0.11, w - 0.2, h - 0.2, 0.02, { b: 0 }); K.k = 1;
  for (const s of [-1, 1]) K.box(s * (w / 2 - 0.1), h / 2, d / 2, 0.2, h, d, { b: 0.03 });
  wood(K, C.wood, 0.4); K.box(0, h + 0.15, d / 2 + 0.05, w + 0.4, 0.35, d + 0.2, { b: 0.06 }); K.box(0, 0.25, d / 2, w + 0.1, 0.5, d + 0.05, { b: 0.04 });
  const rows = Math.floor((h - 0.6) / 1.05);
  for (let j = 0; j < rows; j++) {
    const y = 0.5 + j * 1.05;
    wood(K, C.wood, 0.4); K.box(0, y, d / 2, w - 0.3, 0.08, d - 0.1, { b: 0 });
    let x = -w / 2 + 0.3;
    while (x < w / 2 - 0.5) {
      const bw = K.rnd(0.12, 0.3) * (Q < 0.6 ? 2 : 1.3), bh = K.rnd(0.55, 0.85);
      if (K.R() < fill) {
        surf(K, K.vary(K.pick(BOOKS), 0.2), M.cloth, 0);
        const lean = K.R() < 0.08 ? 0.3 : 0;
        K.rbox(x + bw / 2, y + 0.04 + bh / 2, d * 0.55, bw * 0.92, bh, 0.55, 0, 0, lean, { b: 0, skip: 'zy' });
      } else x += 0.3;
      x += bw;
    }
  }
}

/** Gilded frame with a murky portrait. */
export function portrait(K, x, y, z, w, h, tilt = 0) {
  K.push(x, y, z, 0, 0, tilt);
  metal(K, C.brass, 0.5);
  for (const s of [-1, 1]) { K.box(0, s * h / 2, 0.1, w + 0.4, 0.3, 0.25, { b: 0.06 }); K.box(s * w / 2, 0, 0.1, 0.3, h + 0.4, 0.25, { b: 0.06 }); }
  surf(K, K.pick([0x3a4a40, 0x4a3a34, 0x34384a]), M.cloth); K.box(0, 0, 0.05, w, h, 0.05, { b: 0 });
  surf(K, 0x6a5a50, M.cloth); K.push(0, -h * 0.28, 0.08); K.extrude(archPts(w * 0.6, h * 0.36, h * 0.15, 6).map(([a, b]) => [a, b - h * 0.18]), 0, 0.02, { b: 0, back: false }); K.pop();
  surf(K, 0xa08a70, M.cloth); K.push(0, h * 0.1, 0.08, 0, 0, 0, [0.8, 1, 1]); K.extrude(circlePts(w * 0.17, 10), 0, 0.02, { b: 0, back: false }); K.pop();
  K.pop();
}

/** The mansion's guardian statue: a horned, winged beast on a pedestal with a switch. */
export function statue(K, s = 1, { headless = false, lit = true } = {}) {
  K.push(0, 0, 0, 0, 0, 0, s);
  stone(K, C.stoneDark, 0.6); K.box(0, 0.2, 0, 2.2, 0.4, 2.2, { b: 0.06, ao: 0.3 }); K.box(0, 1.1, 0, 1.7, 1.5, 1.7, { b: 0.06, ao: 0.2 });
  stone(K, C.stone, 0.6); K.box(0, 2.0, 0, 2.1, 0.3, 2.1, { b: 0.06 });
  metal(K, C.brass, 0.4); K.box(0, 1.15, 0.86, 0.6, 0.6, 0.06, { b: 0.02 });
  (lit ? glow : lamp)(K, 0xff5040, 1.2); K.ball(0, 1.15, 0.92, 0.13, 0.13, 0.08, 8, 5);
  stone(K, 0xa8a098, 0.7);
  const y = 2.15;
  K.ball(0, y + 0.9, -0.1, 0.62, 0.85, 0.6, 12, 8);           // haunch and body
  K.ball(0, y + 1.6, 0.15, 0.5, 0.6, 0.48, 12, 8);            // chest
  for (const q of [-1, 1]) {
    K.ball(q * 0.5, y + 0.5, 0, 0.32, 0.5, 0.5, 10, 6);
    K.rod([q * 0.32, y + 1.5, 0.35], [q * 0.36, y + 0.1, 0.6], 0.17, 0.14, 8);
    K.ball(q * 0.36, y + 0.1, 0.7, 0.2, 0.13, 0.26, 8, 5);
    // wing
    if (!(headless && q > 0)) {
      K.push(q * 0.15, y + 1.5, -0.3, q * 0.45);
      K.extrude([[0, 0], [0.5, 1.3], [1.5, 1.9], [1.7, 0.6], [1.3, 0.8], [1.15, 0.1], [0.8, 0.4], [0.5, -0.3]].map(([a, b]) => [a * q, b]), -0.06, 0.06, { b: 0.03, smooth: 1.1 });
      K.tube([[0, 0, 0], [0.5 * q, 1.3, 0], [1.5 * q, 1.9, 0]], (t) => 0.12 - t * 0.07, 6);
      K.pop();
    }
  }
  K.tube(curve([[0, y + 0.4, -0.5], [0.5, y + 0.15, -0.9], [0.95, y + 0.12, -0.2], [0.8, y + 0.15, 0.6]], 8), (t) => 0.2 * (1 - t) + 0.04, 6);
  if (!headless) {
    K.rod([0, y + 1.9, 0.2], [0, y + 2.4, 0.35], 0.3, 0.26, 8);
    K.ball(0, y + 2.6, 0.4, 0.38, 0.36, 0.42, 12, 8);
    K.ball(0, y + 2.48, 0.8, 0.22, 0.17, 0.3, 10, 6);
    for (const q of [-1, 1]) {
      K.tube(curve([[q * 0.22, y + 2.8, 0.3], [q * 0.45, y + 3.2, 0.1], [q * 0.4, y + 3.55, -0.25]], 6), (t) => 0.12 * (1 - t) + 0.01, 6);
      glow(K, 0xff6040, 1.3); K.ball(q * 0.17, y + 2.66, 0.76, 0.06, 0.05, 0.05, 6, 4); stone(K, 0xa8a098, 0.7);
    }
  } else {
    K.ball(1.6, 0.35, 1.0, 0.38, 0.36, 0.42, 10, 6);
  }
  K.pop();
}

export function chandelier(K, r = 2) {
  metal(K, C.brass, 0.5);
  const n = seg(20, 12);
  K.push(0, 0, 0, 0, Math.PI / 2); K.torus(0, 0, 0, r, r * 0.05, n, 6); K.torus(0, 0, -r * 0.5, r * 0.55, r * 0.04, n, 5); K.pop();
  K.lathe(0, -r * 0.5, 0, [[0, 0], [r * 0.12, r * 0.2], [r * 0.06, r * 0.5], [r * 0.15, r * 0.8], [r * 0.05, r * 1.2], [r * 0.04, r * 1.6]], 8);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU, c = Math.cos(a), s = Math.sin(a);
    metal(K, C.brass, 0.5);
    K.tube(curve([[0, -r * 0.2, 0], [c * r * 0.5, -r * 0.35, s * r * 0.5], [c * r, 0, s * r]], 6), r * 0.025, 4);
    K.rod([c * r, 0, s * r], [c * r * 0.55, r * 0.5, s * r * 0.55], r * 0.02, r * 0.02, 4);
    K.cyl(c * r, 0, s * r, r * 0.06, r * 0.1, r * 0.08, 6);
    if (K.R() < 0.75) { stone(K, 0xe8dcc0, 0); K.cyl(c * r, r * 0.08, s * r, r * 0.035, r * 0.035, r * 0.22, 6, { b: 0 }); }
    glow(K, 0xc8d8ff, 0.35); K.ball(c * r, -r * 0.18, s * r, r * 0.04, r * 0.09, r * 0.04, 4, 3);
  }
}

// ---------------------------------------------------------------- laboratory

/**
 * Containment tank. state: 'full' intact and bubbling, 'cracked' half drained, 'burst' shattered open.
 * Returns anchors in the current frame.
 */
export function tank(K, G, r, h, { state = 'full', col = C.fluid, level = null, face = Math.PI / 2, gain = 0.85, shards = 3 } = {}) {
  const n = seg(r > 2 ? 32 : 18, 12), b = Math.min(r * 0.55 + 0.3, 1.5), capH = Math.min(r * 0.5 + 0.25, 1.5);
  const lv = level ?? (state === 'full' ? 0.92 : state === 'cracked' ? 0.45 : 0.12);
  // plinth
  metal(K, C.iron, 0.5);
  K.lathe(0, 0, 0, [[r * 1.3, 0, 0.6], [r * 1.3, b * 0.3], [r * 1.18, b * 0.4], [r * 1.15, b * 0.85], [r * 1.05, b], [r * 0.9, b, 0.6]], n);
  metal(K, C.brass, 0.4); K.lathe(0, 0, 0, [[r * 1.16, b * 0.5], [r * 1.2, b * 0.53], [r * 1.2, b * 0.68], [r * 1.16, b * 0.71]], n);
  metal(K, C.steel, 0.5); K.lathe(0, b, 0, [[r * 1.08, -0.05], [r * 1.08, r * 0.12], [r * 0.98, r * 0.16]], n);
  const bolts = r > 2 ? 16 : 8;
  for (let i = 0; i < bolts; i++) {
    const a = (i / bolts) * TAU;
    if (i % 2 === 0) { (state === 'burst' ? lamp : glow)(K, i % 4 ? col : C.amber, 1.1); K.push(Math.cos(a) * r * 1.19, b * 0.6, Math.sin(a) * r * 1.19, -a); K.box(0, 0, 0, 0.08, b * 0.1, r * 0.22, { b: 0 }); K.pop(); }
  }
  // cap
  const top = b + h, tilt = state === 'burst' ? 0.06 : 0;
  K.push(0, top, 0, 0, tilt, tilt * 0.7);
  metal(K, C.steel, 0.5); K.lathe(0, 0, 0, [[r * 0.98, -r * 0.14], [r * 1.08, -r * 0.1], [r * 1.08, 0.05]], n);
  metal(K, C.iron, 0.5); K.lathe(0, 0, 0, [[r * 0.9, 0, 0.5], [r * 1.12, 0.02], [r * 1.15, capH * 0.4], [r * 0.95, capH * 0.75], [r * 0.5, capH], [r * 0.3, capH * 1.05], [r * 0.25, capH * 1.6], [0, capH * 1.6]], n);
  metal(K, C.brass, 0.4); K.lathe(0, 0, 0, [[r * 1.14, capH * 0.12], [r * 1.19, capH * 0.16], [r * 1.19, capH * 0.32], [r * 1.15, capH * 0.36]], n);
  (state === 'burst' ? lamp : glow)(K, col, 0.8 * gain); K.lathe(0, 0, 0, [[0, -0.02], [r * 0.7, -0.02]], n);
  K.pop();
  // struts
  const ns = r > 2 ? 6 : 4;
  for (let i = 0; i < ns; i++) {
    const a = face + ((i + 0.5) / ns) * TAU, c = Math.cos(a) * r * 1.06, s = Math.sin(a) * r * 1.06;
    metal(K, C.iron, 0.5);
    if (state === 'burst' && (i === 0 || i === ns - 1)) {
      if (r > 2) continue;
      K.tube(curve([[c, b, s], [c, b + h * 0.2, s], [c * 1.35, b + h * 0.35, s * 1.35]], 5), r * 0.05, 6, { cap: true });
      K.tube(curve([[c, top, s], [c, top - h * 0.15, s], [c * 1.3, top - h * 0.28, s * 1.3]], 5), r * 0.05, 6, { cap: true });
    } else K.rod([c, b, s], [c, top, s], r * 0.05 + 0.02, r * 0.05 + 0.02, 6);
  }
  // fluid
  const fy = b + h * lv;
  if (lv > 0) {
    surf(K, col, M.fluid, gain);
    K.lathe(0, b, 0, [[r * 0.93, 0, 0.7], [r * 0.93, h * lv, 1.1]], n);
    surf(K, mix(col, 0xffffff, 0.3), M.fluid, gain * 1.2);
    K.lathe(0, fy, 0, [[r * 0.93, 0], [0, 0]], n);
  }
  // inner apparatus
  if (state !== 'full') {
    metal(K, C.steel, 0.3);
    for (let i = 0; i < 3; i++) {
      const a = face + Math.PI + (i - 1) * 0.9, c = Math.cos(a) * r * 0.4, s = Math.sin(a) * r * 0.4, L = h * K.rnd(0.3, 0.55);
      metal(K, 0x2a2a34, 0.2);
      K.tube(curve([[c, top, s], [c * 1.2, top - L * 0.4, s], [c * 0.6, top - L * 0.8, s * 1.3], [c * 0.9, top - L, s * 1.1]], 8), r * 0.035 + 0.02, 5);
      lamp(K, col, 1.6); K.ball(c * 0.9, top - L, s * 1.1, r * 0.06 + 0.03, r * 0.06 + 0.03, r * 0.06 + 0.03, 6, 4);
    }
  } else {
    metal(K, C.steel, 0.3); K.rod([0, fy, 0], [0, top, 0], r * 0.06, r * 0.06, 6);
  }
  // glass
  sync(G, K);
  surf(G, col, 0, state === 'full' ? 0.5 : 0.35);
  const gn = r > 2 ? 28 : 16;
  const P = (a, y) => [Math.cos(a) * r, y, Math.sin(a) * r], N = (a) => [Math.cos(a), 0, Math.sin(a)];
  const quadG = (a0, a1, y00, y01, y10, y11, e0 = 0, e1 = 0) => {
    const v = (a, y, e) => { G.sway = e; return G.v(Math.cos(a) * r, y, Math.sin(a) * r, Math.cos(a), 0, Math.sin(a), a * r, y); };
    G.quad(v(a0, y00, e0), v(a1, y10, e0), v(a1, y11, e1), v(a0, y01, e1)); G.sway = 0;
  };
  if (state === 'full') { for (let i = 0; i < gn; i++) quadG((i / gn) * TAU, ((i + 1) / gn) * TAU, b, top, b, top); }
  else {
    const hole = state === 'burst' ? 1.9 : 0.7;
    const open = (a) => { const d = Math.abs(Math.atan2(Math.sin(a - face), Math.cos(a - face))); return smooth(hole, hole * 0.4, d); };
    const lo = [], hi = [];
    for (let i = 0; i < gn; i++) {
      const a = (i / gn) * TAU, o = open(a), j = (i % 2 ? 0.6 : 1.3) * G.rnd(0.6, 1.3);
      const l0 = state === 'burst' ? lerp(h * G.rnd(0.75, 1), h * (lv + 0.02) + h * 0.14 * j, o) : lerp(h, h * (0.5 - 0.12 * j), o);
      const h0 = state === 'burst' ? lerp(h * G.rnd(0.0, 0.12), h * 0.2 * j, Math.max(o, 0.3)) : h * 0.3 * j * o * 0.6 + (o > 0 ? h * 0.25 : 0);
      lo.push(Math.min(l0, h)); hi.push(h0);
    }
    for (let i = 0; i < gn; i++) {
      const k = (i + 1) % gn, a0 = (i / gn) * TAU, a1 = ((i + 1) / gn) * TAU, am = (a0 + a1) / 2;
      const l0 = lo[i], l1 = lo[k], u0 = Math.max(h - hi[i], l0), u1 = Math.max(h - hi[k], l1);
      const whole = l0 >= u0 - 0.01 && l1 >= u1 - 0.01;
      if (whole) { quadG(a0, a1, b, top, b, top); continue; }
      const m0 = Math.min(l0, l1) * 0.8;
      quadG(a0, a1, b, b + m0, b, b + m0);
      gtri(G, P(a0, b + m0), P(a1, b + m0), P(am + (a1 - a0) * G.rnd(-0.3, 0.3), b + Math.max(l0, l1) + h * G.rnd(0.03, 0.14)), N(am), [0.2, 0.2, 1]);
      const t0 = Math.min(h, Math.max(u0, u1) + h * 0.06);
      if (t0 < h) quadG(a0, a1, b + t0, top, b + t0, top);
      gtri(G, P(a0, b + t0), P(a1, b + t0), P(am, b + Math.min(u0, u1) - h * G.rnd(0.02, 0.12)), N(am), [0.2, 0.2, 1]);
    }
    // shards on the floor
    surf(G, col, 0, 0.1);
    for (let i = 0, m = shards ? count(r > 2 ? 30 : 10, 5) : 0; i < m; i++) {
      const a = face + G.rnd(-1.2, 1.2), d = r * G.rnd(1.4, shards), s = Math.min(0.35, r * G.rnd(0.05, 0.14)), x = Math.cos(a) * d, z = Math.sin(a) * d, q = G.R() * 6;
      gtri(G, [x + Math.cos(q) * s, 0.04, z + Math.sin(q) * s], [x + Math.cos(q + 2.3) * s, 0.04, z + Math.sin(q + 2.3) * s], [x + Math.cos(q + 4) * s * 1.4, 0.06, z + Math.sin(q + 4) * s * 1.4], [0, 1, 0], [0.8, 0.3, 0.8]);
    }
  }
  return { top: top + capH * 1.6, base: b, fluid: fy, cap: top };
}

/** Control console with a flickering screen. */
export function terminal(K, col = C.fluid2, s = 1) {
  K.push(0, 0, 0, 0, 0, 0, s);
  metal(K, C.enamel, 0.5); K.box(0, 0.55, 0, 2.2, 1.1, 1.1, { b: 0.06, ao: 0.3 });
  metal(K, C.iron, 0.4); for (const s of [-1, 1]) K.box(s * 0.52, 0.58, 0.56, 0.85, 0.7, 0.04, { b: 0 });
  metal(K, C.iron, 0.4); K.box(0, 0.08, 0, 2.3, 0.16, 1.2, { b: 0.03 });
  K.push(0, 1.15, 0.15, 0, 0.35); metal(K, C.iron, 0.4); K.box(0, 0, 0, 2.1, 0.12, 0.8, { b: 0.03 });
  for (let i = 0; i < 10; i++) { (i % 3 ? glow : lamp)(K, [0xff5040, C.amber, C.fluid2, 0x60a0ff][i % 4], 0.9); K.box(-0.8 + (i % 5) * 0.22, 0.07, -0.15 + Math.floor(i / 5) * 0.25, 0.12, 0.05, 0.12, { b: 0 }); }
  metal(K, C.steel, 0.2); K.rod([0.6, 0, 0], [0.7, 0.35, 0.1], 0.03, 0.03, 5); glow(K, 0xff5040, 0.8); K.ball(0.7, 0.37, 0.1, 0.08, 0.08, 0.08, 6, 4);
  K.pop();
  metal(K, C.enamel, 0.6); K.box(0, 1.75, -0.3, 1.9, 1.2, 0.6, { b: 0.08 });
  metal(K, 0x22242c, 0.2); K.box(0, 1.78, 0.0, 1.6, 0.95, 0.04, { b: 0 });
  surf(K, col, M.screen, 1.1);
  const ids = [[-0.72, 1.36, 0, 0], [0.72, 1.36, 1, 0], [0.72, 2.2, 1, 1], [-0.72, 2.2, 0, 1]].map(([x, y, u, v]) => K.v(x, y, 0.03, 0, 0, 1, u, v));
  K.quad(...ids);
  K.pop();
}

/** Mainframe cabinet with tape reels. */
export function mainframe(K, w = 2.4, h = 4) {
  metal(K, 0x6a7480, 0.6); K.box(0, h / 2, 0, w, h, 1.2, { b: 0.06, ao: 0.3 });
  metal(K, 0x2a2c36, 0.2); K.box(0, h * 0.55, 0.6, w * 0.85, h * 0.75, 0.04, { b: 0 });
  for (const s of [-1, 1]) {
    K.push(s * w * 0.2, h * 0.75, 0.62, 0, Math.PI / 2);
    metal(K, C.steel, 0.3); K.cyl(0, 0, 0, w * 0.17, w * 0.17, 0.08, 14);
    metal(K, 0x3a2a24, 0.2); K.cyl(0, 0.08, 0, w * 0.1, w * 0.1, 0.02, 10, { b: 0 });
    K.pop();
  }
  for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) {
    if (K.R() < 0.35) continue;
    (K.R() < 0.5 ? lamp : glow)(K, K.pick([0xff5040, C.amber, C.fluid2, C.fluid]), 0.9);
    K.box(-w * 0.32 + i * w * 0.128, h * (0.52 - j * 0.07), 0.63, 0.1, 0.08, 0.04, { b: 0 });
  }
}

/** Pipe run with flanges. */
export function pipe(K, pts, r = 0.25, col = C.copper) {
  metal(K, col, 0.5);
  const c = curve(pts, pts.length * 5);
  K.tube(c, r, seg(8, 6), { cap: true });
  metal(K, C.iron, 0.5);
  for (let i = 2; i < c.length - 1; i += 5) {
    const a = c[i], b = c[i + 1], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1;
    K.rod(a, [a[0] + (d[0] / l) * r * 0.6, a[1] + (d[1] / l) * r * 0.6, a[2] + (d[2] / l) * r * 0.6], r * 1.35, r * 1.35, 8, { bottom: true });
  }
}

export function cable(K, a, b, drop = 1.5, r = 0.06) { metal(K, 0x26262e, 0.1); K.tube(sag(a, b, drop, 10), r, 4); }

/** Lab bench strewn with glassware. */
export function bench(K, w = 4) {
  wood(K, C.wood, 0.4); K.box(0, 1.2, 0, w, 0.14, 1.6, { b: 0.03 });
  stone(K, 0x4a4a54, 0.3); K.box(0, 1.29, 0, w + 0.05, 0.05, 1.65, { b: 0 });
  wood(K, C.woodDark, 0.4);
  for (const s of [-1, 1]) for (const q of [-1, 1]) K.box(s * (w / 2 - 0.15), 0.6, q * 0.65, 0.14, 1.2, 0.14, { b: 0 });
  K.box(-w / 4, 0.75, 0, w * 0.4, 0.8, 1.4, { b: 0.03 });
  for (let i = 0; i < 6; i++) {
    const x = K.rnd(-w / 2 + 0.3, w / 2 - 0.3), z = K.rnd(-0.5, 0.5), s = K.rnd(0.12, 0.22);
    surf(K, K.pick([C.fluid, C.fluid2, C.fluid3, C.amber]), M.fluid, 0.9);
    if (i % 2) K.lathe(x, 1.31, z, [[s, 0], [s, s * 0.4], [s * 0.3, s * 1.6], [s * 0.3, s * 2.4], [0, s * 2.4]], 8);
    else K.lathe(x, 1.31, z, [[s * 0.7, 0], [s * 0.7, s * 2], [0, s * 2]], 8);
  }
  book(K, w * 0.3, 1.31, 0.3, 0.4);
}

export function crate(K, x, y, z, s, ry = 0) {
  K.push(x, y, z, ry);
  wood(K, K.vary(C.woodLight, 0.1), 0.4); K.box(0, s / 2, 0, s, s, s, { b: 0.03, ao: 0.3 });
  wood(K, C.wood, 0.4);
  for (const q of [-1, 1]) { K.box(0, s / 2 + q * s * 0.42, 0, s * 1.04, s * 0.14, s * 1.04, { b: 0 }); }
  K.rbox(0, s / 2, s * 0.51, s * 1.2, s * 0.12, 0.04, 0, 0, 0.78, { b: 0 });
  K.pop();
}

/** Loose pages on the floor. */
export function pages(K, x, z, r, n, y = 0.02) {
  for (let i = 0; i < n; i++) {
    const a = K.R() * TAU, d = Math.sqrt(K.R()) * r, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, q = K.R() * TAU, c = Math.cos(q), s = Math.sin(q);
    surf(K, K.vary(C.paper, 0.1), M.paper);
    const w = 0.22, h = 0.3, yy = y + i * 0.002;
    const ids = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v], k) => K.v(px + u * w * c - v * h * s, yy + (k === 2 ? 0.04 : 0), pz + u * w * s + v * h * c, 0, 1, 0, u * 0.5 + 0.5, v * 0.5 + 0.5));
    K.quad(...ids);
  }
}

export function chair(K, col = C.red) {
  wood(K, C.woodDark); for (const s of [-1, 1]) for (const q of [-1, 1]) K.box(s * 0.6, 0.2, q * 0.55, 0.15, 0.4, 0.15, { b: 0.02 });
  cloth(K, col); K.box(0, 0.65, 0, 1.5, 0.5, 1.4, { b: 0.12 }); K.box(0, 1.5, -0.6, 1.5, 1.6, 0.35, { b: 0.12 });
  for (const s of [-1, 1]) K.box(s * 0.75, 1.0, 0, 0.3, 0.6, 1.4, { b: 0.1 });
}
