import { rng, clamp, lerp, smooth } from '../../../core.js';
import { TRAILS, TRAIL_SPOTS, trailDist, trailGrass, alongTrail } from '../../../explore/trails.js';
import { GLADES } from '../../../explore/areas/forest.js';
import { makeTrail, patchy, groundDapple, paintGround } from '../regions/forest/layout.js';
import { PAL } from '../regions/forest/mats.js';
import { GIANTS, bough, arch, pod, liana, groundRoots, hang } from '../regions/forest/grove.js';
import { CAPS } from '../regions/forest/floor.js';
import { trailLantern } from '../regions/forest/props.js';
import { V, TAU, lin } from '../regions/forest/geo.js';
import { defineMaze } from './forest/models.js';
import { buildPlaces } from './forest/places.js';

// Hand-placed scenery for the side trails in src/explore/areas/forest.js.
// The forest region builds it itself through makeMaze(), so it shares the forest's light, geometry and effects.

/** Runs before the region's own scenery, so landmarks placed here keep their space. */
export function reserve(ctx) {}

/** Runs after the region's own scenery and before the generic edge dressing. */
export function build(ctx) {}

const MINE = TRAILS.filter((t) => t.set === 'forest');
const BOX = [-100, -180, 150, -36];

/** Coarse grid of the distance to a list of trails. */
function field(list, step = 2) {
  const [x0, z0, x1, z1] = BOX, nx = Math.ceil((x1 - x0) / step) + 1, nz = Math.ceil((z1 - z0) / step) + 1, A = new Float32Array(nx * nz).fill(99);
  for (const t of list) for (let i = 0; i < t.pts.length - 1; i++) {
    const [ax, az, aw = t.w] = t.pts[i], [bx, bz, bw = t.w] = t.pts[i + 1], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, m = 34;
    const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - m - x0) / step)), i1 = Math.min(nx - 1, Math.ceil((Math.max(ax, bx) + m - x0) / step));
    const j0 = Math.max(0, Math.floor((Math.min(az, bz) - m - z0) / step)), j1 = Math.min(nz - 1, Math.ceil((Math.max(az, bz) + m - z0) / step));
    for (let j = j0; j <= j1; j++) for (let k = i0; k <= i1; k++) {
      const x = x0 + k * step, z = z0 + j * step, u = clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1), d = Math.hypot(x - ax - dx * u, z - az - dz * u) - (aw + (bw - aw) * u);
      if (d < A[j * nx + k]) A[j * nx + k] = d;
    }
  }
  return (x, z) => {
    const fx = (x - x0) / step, fz = (z - z0) / step;
    if (fx < 0 || fz < 0 || fx >= nx - 1 || fz >= nz - 1) return 99;
    const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * nx + i;
    return (A[k] * (1 - u) + A[k + 1] * u) * (1 - v) + (A[k + nx] * (1 - u) + A[k + nx + 1] * u) * v;
  };
}

/** Hooks the forest region calls while it builds. */
export function makeMaze(ctx) {
  const { F, G, area } = ctx;
  const R = rng(6061), D = rng(919), fork = () => rng(Math.floor(R() * 1e9));
  const pick = (a, r = D) => a[Math.floor(r() * a.length)];
  const near = field(MINE), other = field(TRAILS.filter((t) => t.set !== 'forest'));
  const ways = MINE.map((t) => ({ t, id: t.id, hid: t.kind === 'hidden', ...makeTrail(t.pts), S: alongTrail(t, 1) }));
  const way = (id) => ways.find((w) => w.id === id);
  const width = (w, s) => w.S[clamp(Math.round(s), 0, w.S.length - 1)].w;
  const glades = Object.values(GLADES);
  const inGlade = (x, z, m = 0) => glades.some((g) => Math.hypot(x - g.x, z - g.z) < g.r + m);
  const spotFree = (x, z, m = 0) => { for (const [a, b, r] of TRAIL_SPOTS) if (Math.abs(a - x) < 6 && Math.abs(b - z) < 6 && Math.hypot(a - x, b - z) < r + m) return false; return true; };
  const add = (k, x, z, s, o = {}) => ctx.add(k, x, z, s, { ...o, trail: true });
  // the view from the landing out over the pool and the falls
  const fall = G.FALLS.forest, fg = GLADES.falls;
  const view = (x, z, m = 0) => G.segDist(x, z, [fg.x, fg.z], [fall.x + fall.dx * 4, fall.z + fall.dz * 4]) < 6 + m || G.segDist(x, z, [fg.x, fg.z], [-62, -106]) < 6 + m;

  // Carry the deep forest's ground and mood out to the eastern clearings.
  if (F.C) {
    paintGround(F, 105, -105, 60, (i, x, z) => {
      if (x < 70) return;
      const v = smooth(26, 8, near(x, z)) * smooth(-2, 6, other(x, z)) * (1 - F.C[i + 1] / 255);
      if (v > 0) F.C[i] = Math.max(F.C[i], Math.round(255 * v));
    });
  }

  const M = {
    /** Rough distance outside this set's trails. */
    near,
    /** True when a disc of radius r stays off every side trail. */
    off: (x, z, r) => near(x, z) > 30 || trailDist(x, z) > r,
    /** Roots stop short of the lanes and of anything placed on them. */
    keep: (x, z, th = 0.3) => near(x, z) > 20 || (trailDist(x, z) > th * 0.6 - 0.2 && spotFree(x, z, 0)),
    /** Enclosure of the deep forest around the side trails. */
    enc: (x, z) => smooth(28, 12, near(x, z)) * smooth(-4, 6, other(x, z)),
    /** Distance from the camera to the stretch of forest these trails cover. */
    reach: (x, z) => Math.hypot(x - clamp(x, 0, 90), z + 105),
    view,
    inGlade,
  };

  M.light = (pool, open, sun) => {
    const mine = [];
    const put = (x, z, r, k, o = {}) => { const p = pool(x, z, r, k, { side: true, ...o }); mine.push(p); return p; };
    for (const w of ways) {
      if (w.hid) continue;
      const gap = w.t.kind === 'loop' ? 17 : 15;
      for (let s = w.t.kind === 'loop' ? 9 : 8; s < w.len - 6; s += gap) {
        let best = null, bv = -1;
        for (let ds = -3; ds <= 3; ds += 1.5) for (const o of [-1, 0, 1]) {
          const p = w.at(s + ds, o), v = groundDapple(p.x, F.height(p.x, p.z), p.z, sun);
          if (v > bv) { bv = v; best = p; }
        }
        if (G.roadDist(best.x, best.z) < 3 || inGlade(best.x, best.z, 3) || mine.some((p) => Math.hypot(p.x - best.x, p.z - best.z) < 9)) continue;
        put(best.x, best.z, 2.0 + R() * 1.0, 0.95);
      }
    }
    const at = (g, a, b, r, k, o) => put(...g.at(a, b), r, k, o);
    at(GLADES.camp, 0, 0.5, 3.6, 0.75);
    at(GLADES.bower, -1.5, 1.5, 2.6, 0.6);
    at(GLADES.hollow, -0.5, 0, 2.6, 0.8);
    at(GLADES.ruins, -1.0, 2.0, 2.6, 0.45);
    open.push({ x: GLADES.ruins.x, z: GLADES.ruins.z, r: 4.5, k: 0.8 });
    at(GLADES.seal, 0, -1.5, 2.6, 0.85);
    at(GLADES.grove, 0, 0.5, 4.5, 0.6, { top: 16 });
    open.push({ x: GLADES.grove.x, z: GLADES.grove.z, r: 6, k: 0.7 });
    open.push({ x: fg.x, z: fg.z, r: 6, k: 0.8 });
    { const p = way('f_grove').at(17); put(p.x, p.z, 1.8, 0.8); }
  };

  /** Landmarks of the side trails. Called after the main road's landmarks. */
  M.build = (E) => {
    Object.assign(M, { E, ctx, F, G, area, D, add, spotFree, way });
    const { I, chunks, glows, works, ao, place, rootOk } = E;
    defineMaze(I);
    buildPlaces(M);
    M.plant = () => plant(E);

    M.stats = { arches: [], lanterns: 0 };
    // ---------- root arches over the lanes ----------
    const archAt = (id, s0, half, H, bloom, podc) => {
      const w = way(id);
      for (let i = 0; i < 16; i++) {
        const s = s0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2), f = w.at(s, 0, 2), a = w.at(s, -half, 2), b = w.at(s, half, 2);
        if (![a, b].every((p) => trailDist(p.x, p.z) > 1.5 && ctx.free(p.x, p.z, 1.8) && G.roadDist(p.x, p.z) > 1.5 && !trailGrass(p.x, p.z, 1.3))) continue;
        const feet = arch(chunks.get(f.x, f.z), fork(), f, F, half, H, glows, { bloom, pod: podc, ok: rootOk, keep: M.keep });
        for (const p of feet) { area.circ(p.x, p.z, 1.5, 6); ctx.take(p.x, p.z, 2.6); ao(p.x, p.z, 2.2); }
        M.stats.arches.push([id, Math.round(f.x), Math.round(f.z)]);
        return;
      }
    };
    archAt('f_maze', 20, 4.6, 7.0, 0xffd890, 0xffc060);
    archAt('f_bower', 22, 4.6, 7.0, 0xc8f0a0, 0xd8ff80);
    archAt('f_maze2', 196, 4.6, 7.0, 0xa8c8ff, 0x60e0d0);
    archAt('f_falls', 17, 4.6, 7.0, 0xa8e0ff, 0x60e0d0);

    // ---------- lanterns at the forks ----------
    const lantern = (x, z, tx, tz) => {
      for (let i = 0; i < 12; i++) {
        const a = i * 2.4, d = i * 0.25, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, e = trailDist(px, pz);
        if (e < 0.1 || e > 1.4 || !ctx.free(px, pz, 0.8) || trailGrass(px, pz, 1.2) || G.roadDist(px, pz) < 0.5) continue;
        // the arm reaches along local +X
        trailLantern(works, px, pz, Math.atan2(-(tz - pz), tx - px)); M.stats.lanterns++; return;
      }
    };
    for (const [x, z, tx, tz] of [[-2, -78, -2, -74.5], [21.5, -75.5, 18, -73], [72.5, -74.5, 69, -71.5], [74.5, -90, 71.5, -86.5], [86, -92.5, 88.5, -89], [80, -123, 76.5, -119.5], [45, -141.5, 45, -139], [28, -90, 29, -87.5], [-27, -124, -30, -124]]) lantern(x, z, tx, tz);

    // ---------- the gap in the hedge ----------
    {
      const w = way('f_grove'), s = 5.2;
      const side = (o, ds = 0) => w.at(s + ds, o);
      const a = side(-2.5, -0.6), b = side(2.6, 0.4);
      add('boulder', a.x, a.z, 0.7, { r: 1.3, space: 1.3 }); area.circ(a.x, a.z, 1.1);
      const c = side(-3.6, 1.2); add('rock', c.x, c.z, 1.3, { r: 0.4, space: 0.8 });
      place('thicket0', b.x, b.z, 0.75, { ry: 0.8 }); area.circ(b.x, b.z, 1.0); ctx.take(b.x, b.z, 1.4);
      for (const [o, ds, k] of [[-4.0, -0.8, 1.5], [3.8, -0.8, 1.6], [3.2, 2.2, 1.3], [-3.0, 2.8, 1.2], [4.8, 1.2, 1.8]]) { const p = side(o, ds); add('bush', p.x, p.z, k, { r: o, space: 0.9 }); }
      // a low limb over the gap
      const l = side(-4.2, 1.5), r = side(4.2, 1.8), m = side(0, 1.2), C = chunks.get(m.x, m.z), y = F.height(m.x, m.z);
      for (const p of [l, r]) { I.add('slim1', p.x, F.height(p.x, p.z) - 0.3, p.z, p.x, 0.8); ctx.take(p.x, p.z, 1.8); area.circ(p.x, p.z, 0.7, 6); }
      const cv = liana(C, fork(), V(l.x, y + 6.2, l.z), V(r.x, y + 6.0, r.z), 1.0);
      for (let i = 1; i < 6; i++) hang(C.L, D, cv.getPointAt(i / 6), 1.3, 0.9 + (i % 2) * 0.5, i === 3 ? 0xffa0c8 : i % 2 ? 'vine' : 'moss');
    }
  };

  /** Trees walling in the lanes. Called after the giants that frame the main road. */
  const plant = (E) => {
    const { I, chunks, glows, flies, ao, place, rootOk, vista, big } = E;
    const land = (x, z) => F.height(x, z) > -0.2 && F.mask('rock', x, z) < 0.3 && G.waterDist(x, z) > 2.5 && F.mask('extra', x, z) <= 0;
    const room = (x, z, r) => land(x, z) && ctx.free(x, z, r) && !vista(x, z, 0) && !view(x, z, 1) && G.roadDist(x, z) > r && !area.blocked(x, z, Math.min(r, 1.5));

    const trunks = [];
    const giant = (x, z, s, w, along) => {
      const g = GIANTS[trunks.length % GIANTS.length], y = F.height(x, z) - 0.3, C = chunks.get(x, z), r = g.r * s;
      I.add(g.name, x, y, z, R() * TAU, s);
      groundRoots(C.S, fork(), x, z, r * 1.5, F, { n: 5, len: 3.2 * s, th: 0.4 * s, col: g.col, ok: rootOk, keep: M.keep });
      ctx.take(x, z, r + 2.2); ao(x, z, r * 2.2);
      if (trailDist(x, z) < 5) area.circ(x, z, r * 1.45, 6);
      trunks.push({ x, z, y, r });
      if (w) {
        const to = w.at(along + (R() - 0.5) * 6, 0), i = trunks.length, gy = F.height(to.x, to.z);
        const hs = bough(C, fork(), V(x, y + 6.4 + R(), z), V(to.x, gy + 9.4 + R(), to.z), 0.55 * s, [PAL.deep, PAL.mid, PAL.warm][i % 3], { col: g.col, floor: gy + 5.4, bloom: i % 4 === 1 ? 0xc8a8ff : i % 5 === 3 ? 0xffd890 : null });
        hs.forEach((h, k) => {
          const rm = h.y - F.height(h.x, h.z) - 4.6;
          if (rm < 1.8 || k % 2) return;
          if (rm > 3.6 && (i + k) % 3 === 0) I.add(i % 2 ? 'cocoon-y' : 'cocoon-g', h.x, h.y, h.z, D() * TAU, 0.9, { sy: Math.min(1.05, rm / 4.3) });
          else if (k === 2 || (i % 2 && k === 4)) pod(C.S, h, Math.min(rm - 0.5, 1.2 + D() * 1.5), glows, z < -115 ? 0xffc860 : 0x60e0d0);
        });
      }
    };
    const slim = (x, z, s, k = (R() * 3) | 0) => {
      const y = F.height(x, z) - 0.3;
      I.add('slim' + k, x, y, z, R() * TAU, s);
      ctx.take(x, z, 1.7 * s); ao(x, z, 1.3 * s);
      if (trailDist(x, z) < 2.5) area.circ(x, z, 0.85 * s, 6);
      trunks.push({ x, z, y, r: 0.7 * s, slim: true });
    };
    const farFromElder = (x, z, d) => Math.hypot(x - big.x, z - big.z) > d;
    // a screen of trees hides the grove from the eastern path
    for (const [x, z, sc] of [[97.2, -114.2, 1.0], [100.2, -117.6, 1.1], [96.2, -120.5, 1.25], [99.6, -121.6, 1.0], [94.6, -124.5, 1.1]]) {
      if (trailDist(x, z) > 1.7 && ctx.free(x, z, 1.0)) slim(x, z, sc, 0);
    }
    for (const [x, z, sc] of [[98.6, -115.8, 1.3], [98.2, -119.6, 1.4], [96.6, -117.2, 1.2], [101.4, -120.2, 1.0], [96.5, -123, 1.4], [93.5, -122.5, 1.3]]) {
      if (trailDist(x, z) > 1.5 * sc) { place('thicket0', x, z, sc, { ry: x, sink: 0.25 }); ctx.take(x, z, 1.6); }
    }
    for (const [x, y, z, sc] of [[96.5, 5.2, -115.5, 0.75], [97.5, 6.2, -119.5, 0.8], [95, 5.5, -123, 0.8], [93.5, 6, -127, 0.8], [100.5, 6.5, -118.5, 0.6], [109.5, 6.2, -116, 0.7]]) I.add('mass0', x, F.height(x, z) + y, z, x, sc);
    // a few giants reaching over the lanes
    let n = 0;
    for (const w of ways) {
      if (w.hid) continue;
      for (let s = 12; s < w.len - 4; s += 21) {
        const sd = n++ % 2 ? 1 : -1;
        for (let i = 0; i < 14; i++) {
          const sc = 0.8 + R() * 0.2, o = (i < 9 ? sd : -sd) * (width(w, s) + 3.4 + (i % 5) * 0.7), p = w.at(s + (R() - 0.5) * 8, o);
          if (trailDist(p.x, p.z) < 3.2 * sc + 0.4 || !room(p.x, p.z, 3) || !farFromElder(p.x, p.z, 16) || G.roadDist(p.x, p.z) < 6 || inGlade(p.x, p.z, 4)) continue;
          giant(p.x, p.z, sc, w, s); break;
        }
      }
    }
    // dense ranks of slimmer trunks
    for (const w of ways) for (let s = 2; s < w.len; s += 4.2) for (const sd of [-1, 1]) {
      const sc = 0.85 + R() * 0.4, ss = s + (R() - 0.5) * 2.5, o = width(w, ss) + 1.9 + R() * 2.2, p = w.at(ss, sd * o);
      if (trailDist(p.x, p.z) < 1.6 * sc || !room(p.x, p.z, 1.5) || inGlade(p.x, p.z, 2.5) || G.roadDist(p.x, p.z) < 3) continue;
      slim(p.x, p.z, sc);
    }
    // fill the ground between the lanes
    for (let i = 0; i < 1400; i++) {
      const x = -70 + R() * 200, z = -158 + R() * 104, d = near(x, z);
      if (d < 3 || d > 16 || other(x, z) < 3) continue;
      const sc = 0.9 + R() * 0.45;
      if (trailDist(x, z) < 2.4 || !room(x, z, 2.6) || inGlade(x, z, 3) || G.roadDist(x, z) < 5 || !farFromElder(x, z, 14)) continue;
      slim(x, z, sc);
    }
    // lianas across the lanes
    let lines = 0;
    for (let i = 0; i < trunks.length && lines < 16; i++) for (let j = i + 1; j < trunks.length; j++) {
      const a = trunks[i], b = trunks[j], d = Math.hypot(a.x - b.x, a.z - b.z);
      if (d < 8 || d > 14 || R() < 0.75) continue;
      const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
      if (trailDist(mx, mz) > -1 || inGlade(mx, mz, 2) || way('f_grove').near(mx, mz).d < 8) continue;
      const y = Math.max(a.y, b.y) + 8.2;
      liana(chunks.get(a.x, a.z), fork(), V(a.x, y + R(), a.z), V(b.x, y + R(), b.z), 1.3);
      lines++; break;
    }

    // ---------- landmark fungi beside the lanes ----------
    for (const [k, id, s0, sd] of [['red', 'f_maze', 28, -1], ['glow', 'f_maze2', 40, 1], ['violet', 'f_maze2', 104, -1], ['glow', 'f_maze2', 128, -1], ['red', 'f_maze2', 170, 1], ['violet', 'f_maze2', 186, -1], ['glow', 'f_falls', 26, 1], ['red', 'f_ruins', 8, 1]]) {
      const w = way(id);
      for (let i = 0; i < 12; i++) {
        const s = s0 + (i % 2 ? 1 : -1) * (i >> 1) * 1.5, p = w.at(s, (i < 8 ? sd : -sd) * (width(w, s) + 1.0));
        if (trailDist(p.x, p.z) < 0.7 || !room(p.x, p.z, 1.2) || trailGrass(p.x, p.z, 1.3)) continue;
        const sc = 0.85 + R() * 0.35; place('big-' + k, p.x, p.z, sc, { ry: R() * TAU });
        area.circ(p.x, p.z, 0.6 * sc); ctx.take(p.x, p.z, 1.6); ao(p.x, p.z, 1.4);
        if (k !== 'red') { glows.push({ x: p.x, y: F.height(p.x, p.z) + 2 * sc, z: p.z, r: 3 * sc, c: lin(CAPS[k].rim), k: 0.22 }); flies.push({ x: p.x, y: F.height(p.x, p.z), z: p.z, r: 3, n: 6, hue: 1 }); }
        break;
      }
    }
    M.stats.trees = trunks.length; M.stats.giants = trunks.filter((t) => !t.slim).length; M.stats.lianas = lines;
    // keep the neighbouring regions' trees out of the ring around the maze
    for (let x = 60; x <= 130; x += 5) for (let z = -156; z <= -56; z += 5) if (!ctx.owns(x, z) && near(x, z) < 14 && other(x, z) > 5) ctx.take(x, z, 3.6);
  };

  /** Roof of leaves over the side trails. */
  M.roof = (E, step0) => {
    const { I, light, pools, sun, trail, big } = E, step = step0 * 1.15, g = GLADES.grove;
    for (let gx = -76; gx <= 128; gx += step) for (let gz = -158; gz <= -56; gz += step) {
      const x = gx + (D() - 0.5) * step * 0.7, z = gz + (D() - 0.5) * step * 0.7, d = near(x, z);
      if (d > 13 || light.enc(x, z) < 0.35 || Math.hypot(x - big.x, z - big.z) < 10) continue;
      if (Math.abs(gx) <= 62 + step && trail.near(x, z).d < 24) continue;
      if (Math.hypot(x - g.x, z - g.z) < 9 || view(x, z, 2)) continue;
      const v = patchy(x, z, 0.06), gy = Math.max(0, F.height(x, z));
      const y = gy * 0.6 + 12.6 - smooth(0, 12, d) * 2.0 + (v - 0.5) * 4 + (D() - 0.5) * 1.5;
      const ox = (sun.x / sun.y) * y, oz = (sun.z / sun.y) * y;
      if (pools.some((p) => p.r > 2.9 && Math.hypot(x - ox - p.x, z - oz - p.z) < p.r * 0.8)) continue;
      I.add('mass' + (v < 0.46 ? 0 : v < 0.56 ? 1 : 2), x, y, z, D() * TAU, (step / 6.0) * (0.95 + D() * 0.2));
    }
  };

  /** Decoration. Called after ctx.decorate(). */
  M.dress = (E) => {
    const { place, groundN, shroom, flies, pools, vista, QD, big, camp } = E;
    Object.assign(M.E, E);
    for (const f of M.after) f();
    const flat = (x, z) => ({ n: groundN(x, z, 1), sink: 0 });
    const ok = (x, z, r) => ctx.free(x, z, r) && G.waterDist(x, z) > 0.6 && F.mask('rock', x, z) < 0.35 && G.tallAt(x, z) < 0.02 && spotFree(x, z, 0.2) && G.pathDist(x, z) > 0.5;
    const fungi = (x, z) => { const v = patchy(x, z, 0.05); return v > 0.56 ? (v > 0.62 ? 'violet' : 'glow') : D() < 0.5 ? 'red' : 'amber'; };
    const away = (x, z) => Math.hypot(x - big.x, z - big.z) > 9 && Math.hypot(x - camp.x, z - camp.z) > 8;

    // petals lead from the eastern path through the gap
    const hw = way('f_grove');
    for (let s = 1.2; s < hw.len - 4; s += 1.1) {
      const p = hw.at(s, Math.sin(s * 0.45) * 0.6 + (D() - 0.5) * 0.5);
      place('petals', p.x, p.z, (s < 4 ? 0.8 : 1.0) + D() * 0.3, flat(p.x, p.z));
      if (s > 2.5 && D() < 0.55) { const q = hw.at(s, (D() < 0.5 ? -1 : 1) * (1.3 + D() * 0.8)); add('flowers', q.x, q.z, 0.8 + D() * 0.4, { tint: D() < 0.6 ? 2 : 7 }); }
      if (s > 8 && ((s / 1.1) | 0) % 5 === 0) { const q = hw.at(s, ((s | 0) % 2 ? 1 : -1) * 2.3); place(D() < 0.5 ? 'moonbloom' : 'moonbloom-b', q.x, q.z, 1.0); }
    }
    for (const [x, z] of [[90.4, -104.5], [90.8, -109.8], [91.2, -106.6]]) place('petals', x, z, 0.7, flat(x, z));
    { const p = hw.at(12); flies.push({ x: p.x, y: F.height(p.x, p.z), z: p.z, r: 4, n: 8 }); }

    for (const w of ways) {
      // thickets close the edges
      for (let s = 1; s < w.len; s += 2.6) for (const sd of [-1, 1]) {
        const ss = s + (D() - 0.5) * 1.6, sc = 0.8 + D() * 0.5, o = width(w, ss) + (w.hid ? 1.2 : 2.2) + D() * 1.6, p = w.at(ss, sd * o);
        if (trailDist(p.x, p.z) < (w.hid ? 1.1 : 1.9) * sc || !ctx.free(p.x, p.z, 1.0) || G.waterDist(p.x, p.z) < 1.5 || F.mask('rock', p.x, p.z) > 0.4) continue;
        if (G.roadDist(p.x, p.z) < 1 || vista(p.x, p.z, -1) || view(p.x, p.z, 0) || inGlade(p.x, p.z, 2.2) || !away(p.x, p.z) || trailGrass(p.x, p.z, 1.2)) continue;
        const r = D();
        if (r < 0.5) { place(w.hid && s > 14 && r < 0.25 ? 'thicket-p' : r < 0.28 ? 'thicket0' : 'thicket1', p.x, p.z, sc, { ry: Math.atan2(-p.dz, p.dx) + (D() - 0.5), sink: 0.2 }); ctx.take(p.x, p.z, 1.4); }
        else if (r < 0.85) add('bush', p.x, p.z, 1.2 + D() * 0.7, { space: 1.2 });
        else if (r < 0.92 && trailDist(p.x, p.z) > 1.8) add('boulder', p.x, p.z, 0.5 + D() * 0.4, { space: 1.5 });
        else if (trailDist(p.x, p.z) > 2) { place('treefern', p.x, p.z, 0.8 + D() * 0.4); ctx.take(p.x, p.z, 1.4); }
      }
      // undergrowth along the verges
      for (let i = 0, n = Math.round(w.len * 2.2 * QD); i < n; i++) {
        const s = D() * w.len, sd = D() < 0.5 ? -1 : 1, o = lerp(1.9, width(w, s) + 3, D() ** 1.2), p = w.at(s, sd * o), e = trailDist(p.x, p.z);
        if (inGlade(p.x, p.z, 0.5) || !ok(p.x, p.z, 0.45) || !away(p.x, p.z)) continue;
        const r = D(), inside = e < 0;
        if (w.hid) { if (inside) continue; }
        if (inside) {
          if (G.pathDist(p.x, p.z) < 0.7) continue;
          if (r < 0.3) place(pick(['carpet', 'carpet', 'carpet-w', 'carpet-y']), p.x, p.z, 0.9 + D() * 0.4, flat(p.x, p.z));
          else if (r < 0.5) add('fern', p.x, p.z, 0.7 + D() * 0.4);
          else if (r < 0.62) shroom(fungi(p.x, p.z), p.x, p.z, 0.8 + D() * 0.5);
          else if (r < 0.7) place(pick(['bells-b', 'bells-w', 'bells-p']), p.x, p.z, 0.9 + D() * 0.3);
          else if (r < 0.75) add('pebbles', p.x, p.z, 0.8 + D() * 0.5);
          else continue;
          ctx.take(p.x, p.z, 0.6);
        } else if (r < 0.35) { add('fern', p.x, p.z, 1.1 + D() * 0.8, { space: 0.7 }); }
        else if (r < 0.55) { place(D() < 0.5 ? 'broad0' : 'broad1', p.x, p.z, 0.9 + D() * 0.6); ctx.take(p.x, p.z, 0.8); }
        else if (r < 0.68) { place(i & 1 ? 'bed0' : 'bed1', p.x, p.z, 0.9 + D() * 0.5, { n: groundN(p.x, p.z, 0.8), sink: 0 }); ctx.take(p.x, p.z, 1.3); }
        else if (r < 0.8) { shroom(fungi(p.x, p.z), p.x, p.z, 0.9 + D() * 0.7); ctx.take(p.x, p.z, 0.5); }
        else if (r < 0.88) { place(pick(['bells-b', 'bells-w', 'bells-g']), p.x, p.z, 1 + D() * 0.4); ctx.take(p.x, p.z, 0.6); }
        else if (r < 0.94) add('rock', p.x, p.z, 0.5 + D() * 0.6, { space: 0.7 });
        else if (e > 0.8) add('stump', p.x, p.z, 0.9 + D() * 0.4, { space: 1.1 });
      }
      if (!w.hid) for (let s = 10; s < w.len - 4; s += 16) { const p = w.at(s, (D() < 0.5 ? -1 : 1) * 3); if (G.roadDist(p.x, p.z) > 0) flies.push({ x: p.x, y: F.height(p.x, p.z), z: p.z, r: 4, n: 7 }); }
    }
    // flowers in the sun pools
    for (const p of pools) if (p.side && !inGlade(p.x, p.z, 2)) for (let i = 0; i < 6; i++) {
      const a = D() * TAU, d = 1.8 + D() * p.r, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
      if (!ok(x, z, 0.4)) continue;
      if (i % 2) place(pick(['bells-b', 'bells-w', 'bells-p']), x, z, 1 + D() * 0.4);
      else add('flowers', x, z, 0.9 + D() * 0.3, { tint: [0, 1, 3, 4, 6][Math.abs(Math.round(p.x)) % 5] });
      ctx.take(x, z, 0.5);
    }
    // the deeper wood behind the first ranks
    for (let i = 0; i < 2600 * QD; i++) {
      const x = -84 + D() * 222, z = -166 + D() * 118, d = near(x, z);
      if (d < 4 || d > 26) continue;
      if (G.roadDist(x, z) < 4 || other(x, z) < 3 || !away(x, z) || vista(x, z, 1) || view(x, z, 1) || inGlade(x, z, 3)) continue;
      if (F.height(x, z) < -0.1 || F.mask('rock', x, z) > 0.3 || G.waterDist(x, z) < 3) continue;
      const r = D();
      if (d > 9 && r < 0.5) { if (ctx.free(x, z, 3.4)) add(r < 0.08 && d > 12 ? 'ancient' : r < 0.42 ? 'canopy' : 'pine', x, z, 0.95 + D() * 0.4, { space: 3.6 }); }
      else if (r < 0.75) { if (ctx.free(x, z, 1.6)) { if (r < 0.62) place('thicket' + (i & 1), x, z, 1.1 + D() * 0.6, { sink: 0.25 }); else add('bush', x, z, 1.6 + D()); ctx.take(x, z, 1.8); } }
      else if (ctx.free(x, z, 1.5)) { place(i & 1 ? 'bed0' : 'bed1', x, z, 1.1 + D() * 0.6, { n: groundN(x, z, 0.8), sink: 0 }); ctx.take(x, z, 1.6); }
    }
  };
  return M;
}
