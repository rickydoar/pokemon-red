import { fbm, noise, clamp } from '../../../core.js';
import { makeField } from '../../../hd/field.js';
import { AREA_INFO } from '../../world.js';
import { shapeSet } from '../../geo.js';
import { grid, like, raster, chamfer, signed, blur, nz, sm, mix, sat, walkLine } from './grid.js';

// Shapes and paints the ground of one outdoor area.

export const WATER_Y = -0.9;
const NEAR = 28; // exact distances within this range, chamfer distances beyond
const CAVE = /cave|tunnel|victory|diglett|seafoam/;

/** What kind of gateway suits a portal. */
export function gateKind(p, wet) {
  if (typeof p.look === 'string') return p.look;
  if (wet) return 'buoy';
  const to = AREA_INFO[p.to];
  if (to?.kind === 'dungeon' && CAVE.test(p.to)) return 'cave';
  return 'gate';
}

// Exact near the outline, approximate farther out.
function distance(G, set, near = NEAR) {
  raster(G, set, near);
  const { A, nx, nz: nzc, step } = G, n = A.length, seed = new Uint8Array(n);
  let any = false, far = false;
  for (let k = 0; k < n; k++) { if (A[k] < near) { seed[k] = 1; any = true; } else far = true; }
  if (!any) { A.fill(1e4); return G; }
  if (far) { const C = chamfer(seed, nx, nzc, step); for (let k = 0; k < n; k++) if (!seed[k]) A[k] = near + C[k]; }
  return G;
}

const SIDES = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0], north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] };

export function buildGround(D, T, seed, scene = {}) {
  const L = D.terrain || {}, R = T.relief || {};
  const M = L.margin ?? 70, b = D.box;
  const x0 = Math.floor(b[0] - M), z0 = Math.floor(b[1] - M), w = Math.ceil(b[2] + M) - x0, d = Math.ceil(b[3] + M) - z0;
  const step = L.step || Math.max(1, Math.round(Math.sqrt((w * d) / 160000) * 4) / 4);
  const box = [x0, z0, x0 + w, z0 + d];
  const ox = seed % 97, nxo = ox * 13.7, nzo = ox * 7.3;
  const N = (c, x, z, s) => nz(c, x + nxo, z + nzo, s);

  // ---------- distances on a 2 m grid ----------
  const gs = Math.max(2, step * 2), G0 = grid(x0, z0, Math.ceil(w / gs) + 1, Math.ceil(d / gs) + 1, gs), gn = G0.A.length;
  const each = (f) => { for (let j = 0; j < G0.nz; j++) for (let i = 0; i < G0.nx; i++) f(j * G0.nx + i, x0 + i * gs, z0 + j * gs); };
  const E = distance(like(G0), D.walk);
  const hasTrails = D.trails.length > 0 && !D.main.empty;
  const EM = hasTrails ? distance(like(G0), D.main) : E;
  // Shapes cut out of walkable ground usually hold props, pens or basins: the land stays low there.
  const holes = D.walk.shapes.filter((s) => s.cut && Math.max(s.box[2] - s.box[0], s.box[3] - s.box[1]) < 60);
  const whole = holes.length ? distance(like(G0), shapeSet(D.walk.shapes.filter((s) => !s.cut).map((s) => s.src))) : null;
  const inHole = (x, z, m = 0) => holes.some((s) => x > s.box[0] - m && x < s.box[2] + m && z > s.box[1] - m && z < s.box[3] + m && s.d(x, z) < m);

  // ---------- water ----------
  const forced = L.sea;
  let hasWater = !D.waterSet.empty || !D.surfSet.empty || !!forced;
  const W = like(G0, 1e4), SEA = like(G0, 0);
  let anySea = false, allSea = false;
  if (hasWater) {
    if (!D.waterSet.empty) distance(W, D.waterSet, 40);
    if (!D.surfSet.empty) {
      // Surf areas overlap the shore, so drawn water decides the coastline. Surf only carves
      // where an area draws no water, or where a surf shape lies wholly apart from it.
      const apart = D.waterSet.empty ? D.surfSet.shapes : D.surfSet.shapes.filter((q) => {
        if (q.cut) return false;
        for (let j = 0; j <= 8; j++) for (let i = 0; i <= 8; i++) { const x = mix(q.box[0], q.box[2], i / 8), z = mix(q.box[1], q.box[3], j / 8); if (q.d(x, z) < 0 && D.waterSet.d(x, z, 1) < 0) return false; }
        return true;
      });
      if (apart.length) {
        const S = distance(like(G0), D.waterSet.empty ? D.surfSet : shapeSet(apart.map((q) => q.src)), 40);
        for (let k = 0; k < gn; k++) W.A[k] = Math.min(W.A[k], S.A[k]);
      }
    }
    // open sea on chosen sides
    const sides = forced === true || forced === 'all' ? ['n', 's', 'e', 'w'] : typeof forced === 'string' ? [...(SIDES[forced] ? [forced] : forced)] : Array.isArray(forced) ? forced : [];
    allSea = sides.length >= 4;
    const open = (dirs, gap) => each((k, x, z) => {
      let v = 1e4;
      if (allSea) v = gap - E.A[k];
      else for (const s of dirs) { const [sx, sz] = SIDES[s] || [0, 0]; const o = sx > 0 ? x - b[2] : sx < 0 ? b[0] - x : sz > 0 ? z - b[3] : b[1] - z; v = Math.min(v, gap - o); }
      v += (N(0, x, z, 60) - 0.5) * 10;
      W.A[k] = Math.min(W.A[k], Math.max(v, 2 - E.A[k]));
    });
    // rebuilds distances after water was added by hand
    const resettle = () => {
      const m = new Uint8Array(gn); for (let k = 0; k < gn; k++) m[k] = W.A[k] < 0 ? 1 : 0;
      const S = blur(signed(m, G0.nx, G0.nz, gs), G0.nx, G0.nz, 1);
      for (let k = 0; k < gn; k++) { const v = W.A[k]; W.A[k] = Math.abs(v - S[k]) < 4 ? v : Math.abs(v) < 3 && Math.abs(S[k]) < 6 ? v : S[k]; }
    };
    if (sides.length) { open(sides, allSea ? 8 : 6); resettle(); }

    // classify bodies of water
    const classify = () => {
      const comp = new Int32Array(gn).fill(-1), stack = new Int32Array(gn), bodies = [];
      for (let k0 = 0; k0 < gn; k0++) {
        if (W.A[k0] >= 0 || comp[k0] >= 0) continue;
        const B = { id: bodies.length, cells: [], rim: 0, deep: 0, side: [0, 0, 0, 0] }; bodies.push(B);
        let sp = 0; stack[sp++] = k0; comp[k0] = B.id;
        while (sp) {
          const k = stack[--sp], i = k % G0.nx, j = (k / G0.nx) | 0, x = x0 + i * gs, z = z0 + j * gs;
          B.cells.push(k); B.deep = Math.max(B.deep, -W.A[k]);
          if (i === 0 || j === 0 || i === G0.nx - 1 || j === G0.nz - 1) B.rim += gs;
          if (Math.abs(x - b[0] - 3) <= gs / 2) B.side[0] += gs; if (Math.abs(x - b[2] + 3) <= gs / 2) B.side[1] += gs;
          if (Math.abs(z - b[1] - 3) <= gs / 2) B.side[2] += gs; if (Math.abs(z - b[3] + 3) <= gs / 2) B.side[3] += gs;
          for (const m of [i > 0 ? k - 1 : -1, i < G0.nx - 1 ? k + 1 : -1, k - G0.nx, k + G0.nx]) if (m >= 0 && m < gn && W.A[m] < 0 && comp[m] < 0) { comp[m] = B.id; stack[sp++] = m; }
        }
        B.area = B.cells.length * gs * gs;
      }
      return bodies;
    };
    let bodies = classify();
    const opt = D.waterLook?.sea, calm = opt === false || D.waterLook?.fresh || forced === false;
    const coastal = !!T.sea || D.surfBiome === 'sea' || !!D.horizon?.openSouth;
    // A broad sea that stops at the edge of the playable box carries on to the horizon.
    if (coastal && !calm && !sides.length && !L.shape) {
      let grown = false;
      for (const B of bodies) {
        if (B.rim > 60 || B.area < 2500 || B.deep < 14) continue;
        const ext = [b[3] - b[1], b[3] - b[1], b[2] - b[0], b[2] - b[0]];
        const dirs = ['w', 'e', 'n', 's'].filter((_, i) => B.side[i] > Math.max(40, ext[i] * 0.45));
        if (!dirs.length) continue;
        grown = true;
        if (dirs.length >= 3) { allSea = true; open(dirs, 10); break; }
        // carry each wet stretch of that side outward
        for (const s of dirs) {
          const [sx, sz] = SIDES[s];
          each((k, x, z) => {
            const o = sx > 0 ? x - b[2] : sx < 0 ? b[0] - x : sz > 0 ? z - b[3] : b[1] - z;
            if (o < -6) return;
            const px = sx ? (sx > 0 ? b[2] - 4 : b[0] + 4) : x, pz = sz ? (sz > 0 ? b[3] - 4 : b[1] + 4) : z;
            const v = Math.max(W(px, pz), -40) - Math.max(0, o) * 0.5;
            W.A[k] = Math.min(W.A[k], Math.max(v, 2 - E.A[k]));
          });
        }
      }
      if (grown) { resettle(); bodies = classify(); }
    }
    const mask = new Uint8Array(gn);
    for (const B of bodies) {
      let sea = !calm && (opt === true || sides.length > 0 || (coastal ? (B.rim > 0 && B.area > 2500 && B.deep > 12) || (B.area > 9000 && B.deep > 25) : B.rim > 160 && B.deep > 30 && D.surfBiome !== 'river'));
      if (typeof opt === 'function') sea = B.cells.some((k, q) => q % 5 === 0 && opt(x0 + (k % G0.nx) * gs, z0 + ((k / G0.nx) | 0) * gs) > 0.5);
      if (sea) { anySea = true; for (const k of B.cells) mask[k] = 1; }
    }
    if (anySea) {
      const fresh = new Uint8Array(gn); for (let k = 0; k < gn; k++) fresh[k] = W.A[k] < 0 && !mask[k] ? 1 : 0;
      const ds = chamfer(mask, G0.nx, G0.nz, gs), df = chamfer(fresh, G0.nx, G0.nz, gs), raw = new Float32Array(gn);
      for (let k = 0; k < gn; k++) raw[k] = typeof opt === 'function' ? sat(+opt(x0 + (k % G0.nx) * gs, z0 + ((k / G0.nx) | 0) * gs) || 0) : ds[k] <= df[k] ? 1 : 0;
      SEA.A.set(blur(raw, G0.nx, G0.nz, 3));
    }
    if (!bodies.length && D.waterSet.empty && D.surfSet.empty) hasWater = false;
  }

  // ---------- portals ----------
  const gates = [];
  for (const p of Object.values(D.portals)) {
    if (p.door || p.bare) continue;
    const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw), x = p.x - fx * 1.5, z = p.z - fz * 1.5;
    const onDeck = !D.deckSet.empty && D.deckSet.d(p.x, p.z) < 1;
    const wet = hasWater && !onDeck && W(p.x, p.z) < 0;
    let kind = scene.gate ? 'custom' : gateKind(p, wet);
    // a way out over the water from a beach or a pier
    if (kind === 'gate' && !p.look && (onDeck || (hasWater && W(x - fx * 8, z - fz * 8) < 0))) kind = 'landing';
    // how far behind the gate the walkable ground ends
    let back = 0; while (back < 30 && D.walk.d(x - fx * back, z - fz * back, 4) < 0) back += 1;
    let half = 0;
    if (onDeck) { while (half < 5 && D.deckSet.d(p.x + fz * half, p.z - fx * half) < 0 && D.deckSet.d(p.x - fz * half, p.z + fx * half) < 0) half += 0.25; half += 0.2; }
    // stand back far enough that the camera behind an arriving player clears the gateway
    let push = 0;
    if (kind !== 'custom' && kind !== 'buoy' && kind !== 'cave' && !onDeck) {
      const room = Math.hypot(p.spawn.x - x, p.spawn.z - z);
      push = clamp(8.5 - room, 0, Math.max(0, Math.min(4, back - 0.5)));
    }
    gates.push({ p, x: x - fx * push, z: z - fz * push, fx, fz, kind, back: back - push, half, onDeck, wet, leads: kind === 'gate' && !onDeck && back < 30 && (!AREA_INFO[p.to] || AREA_INFO[p.to].kind === 'land') });
  }
  const corridors = L.valleys === false ? [] : gates.filter((g) => g.leads && g.back < 16);
  const caves = L.valleys === false ? [] : gates.filter((g) => g.kind === 'cave' && g.back < 9);
  for (const g of corridors) { g.bend = (N(1, g.x, g.z, 30) - 0.5) * 2 + 0.3; g.paved = D.zoneList.some((q) => q.pave && q.set && q.set.d(g.p.x, g.p.z, 8) < 6); }
  // sideways offset of the road that leaves through a gate, `a` meters behind it
  const sway = (g, a) => g.bend * 14 * sm(8, 70, a);
  const roadOut = (g, x, z) => {
    const ox2 = x - g.x, oz2 = z - g.z, a = -(ox2 * g.fx + oz2 * g.fz);
    if (a < -8 || a > 140) return 1e3;
    const c = ox2 * g.fz - oz2 * g.fx;
    return Math.abs(c - sway(g, Math.max(0, a))) + Math.max(0, a - 110) + Math.max(0, -a - 4);
  };

  // ---------- heights ----------
  const flats = [...(L.flats || []), ...D.buildings.map((q) => [q.x, q.z, Math.hypot(q.w, q.d) / 2 + 2])];
  const base = L.base || (() => 0);
  const own = (L.flats || []).length;
  const FL = flats.map(([x, z, r, y]) => [x, z, r, y ?? base(x, z)]);
  const hills = (L.hills ?? T.hills) * (L.hills === undefined ? R.lift || 1 : 1), roll = L.roll ?? 0.8;
  const cliffK = L.cliffs ?? R.cliff ?? 0.3, terrK = R.terrace || 0, ridgeK = R.ridge || 0, mesa = R.mesa || 0;
  const scale = clamp(hills / 14, 0, 2.5), reachOut = clamp(M, 30, 70);
  const depthMax = L.depth ?? 4, bank = R.bank || 1, beach = L.beach ?? R.beach ?? 2.5;

  const decks = D.deckSet.shapes.filter((s) => !s.cut);
  const deckY = (s) => s.src.y ?? 0.2;

  // Relief above the floor at distance e outside walkable ground.
  function relief(x, z, e, em) {
    if (e <= 0) return 0;
    // side trails cut into the hills instead of flattening them
    let q = e;
    if (em > e) { const v = e < 1.5 ? e : 1.5 + (e - 1.5) * 1.7; q = Math.min(em, mix(v, Math.max(v, em), sm(14, 40, e))); }
    const n = N(0, x, z, 70), m = N(1, x, z, 26);
    const warp = (N(1, x + 300, z, 40) - 0.5) * 16 * sm(2, 18, q);
    const o = Math.max(0, q + warp);
    const amp = hills * (0.3 + 1.45 * n);
    // a soft shoulder, then the hills
    let h = sm(0.5, 12, q) * 1.3 * Math.min(1, 0.4 + scale) * (0.6 + 0.8 * m) * (hills > 0 ? 1 : 0.5);
    const t = sat((o - 3) / (reachOut * 0.85));
    let hill = amp * (t * t * (3 - 2 * t) * 0.75 + t * 0.25);
    if (ridgeK > 0) hill += (N(2, x, z, 55) - 0.45) * hills * 0.9 * ridgeK * sm(6, 40, o);
    hill += (m - 0.5) * 3 * Math.min(1.5, scale) * sm(4, 20, o);
    if (mesa) {
      // flat-topped buttes standing out of open plain
      const c = N(0, x - 500, z + 200, 90) + (N(1, x, z, 14) - 0.5) * 0.12;
      const top = sm(0.56, 0.6, c) * sm(10, 18, o), skirt = sm(0.46, 0.6, c) * sm(6, 20, o);
      hill = hill * 0.4 + (top * 1.1 + skirt * 0.35) * hills;
    }
    // rock faces along parts of the rim
    if (cliffK > 0 && scale > 0) {
      const c = sm(0.62 - cliffK * 0.4, 0.72 - cliffK * 0.4, N(1, x + 900, z - 400, 60));
      if (c > 0) {
        const f0 = 3 + 6 * N(0, x + 77, z, 22), fh = (3.5 + 5 * n) * clamp(scale, 0.5, 1.8);
        const jag = (N(3, x, z, 9) - 0.5) * 1.6;
        const face = sm(f0, f0 + 2.2 + fh * 0.12, q + jag) * fh;
        hill = mix(hill, face + hill * 0.75, c);
      }
    }
    if (terrK > 0 && hill > 0) {
      const st = 5 + 2 * scale, u = hill / st + (m - 0.5) * 0.6, fl = Math.floor(u), fr = u - fl;
      const terr = (fl + sm(0.62, 0.92, fr) - (m - 0.5) * 0.6) * st;
      hill = mix(hill, Math.max(0, terr), terrK * sm(1, 5, hill));
    }
    return h + Math.max(0, hill);
  }

  const floor = (x, z) => {
    let h = base(x, z) + (fbm(x * 0.02 + ox, z * 0.02, 3) - 0.5) * 2 * roll;
    for (let i = 0; i < FL.length; i++) {
      const f = FL[i], dx = x - f[0], dz = z - f[1], r = f[2];
      if (dx > r + 10 || dx < -r - 10 || dz > r + 10 || dz < -r - 10) continue;
      const q = Math.sqrt(dx * dx + dz * dz); if (q < r + 10) h = mix(f[3], h, sm(r, r + 10, q));
    }
    return h;
  };

  // Shoreline wobble, kept small where players walk.
  const wobble = (x, z, e) => (N(1, x, z + 500, 16) - 0.5) * mix(0.8, 4, sm(2, 14, e));

  function height(x, z, e, em, wd0) {
    let h = floor(x, z), up = relief(x, z, e, em);
    if (up > 0) {
      if (whole) { const w0 = whole(x, z); if (w0 < 4) up *= sm(-2, 4, w0); }
      // ground around buildings outside walkable ground stays low
      for (let i = own; i < FL.length; i++) { const f = FL[i], dx = x - f[0], dz = z - f[1], r = f[2]; if (dx < r + 12 && dx > -r - 12 && dz < r + 12 && dz > -r - 12) up *= sm(r, r + 12, Math.sqrt(dx * dx + dz * dz)); }
    }
    for (const g of corridors) {
      const c = roadOut(g, x, z);
      if (c < 40) up *= sm(3, 26, c + (N(1, x, z, 20) - 0.5) * 6);
    }
    for (const g of caves) {
      const ox2 = x - g.x, oz2 = z - g.z, a = -(ox2 * g.fx + oz2 * g.fz) - g.back, c = Math.abs(ox2 * g.fz - oz2 * g.fx);
      if (a > -2 && a < 50 && c < 26) up = Math.max(up, sm(0.5, 5, a - Math.max(0, c - 7) * 0.5) * sm(24, 10, c) * sm(50, 25, a) * (9 + Math.max(0, a) * 0.3) * sm(0, 3, e));
    }
    if (!hasWater || wd0 > 60) return h + up;
    const sea = anySea ? SEA(x, z) : 0, wd = wd0 + wobble(x, z, e) * sm(12, 4, Math.abs(wd0));
    // hills fall back from the water; along the sea some stretches end in cliffs
    let sc = 0;
    if (sea > 0.01) sc = sea * sm(0.68 - cliffK * 0.2, 0.78 - cliffK * 0.2, N(0, x - 200, z + 900, 50)) * sm(6, 16, e);
    const fall = mix(mix(16, 26, sea) / bank, 5, sc);
    up *= sm(mix(1.5, 8, sea * (1 - sc)), fall + Math.max(0, up) * 0.4 * (1 - sc), wd);
    if (sc > 0) up = Math.max(up, sc * sm(0.5, 4, wd) * (5 + 5 * N(1, x, z, 30)) * sm(4, 14, e));
    h += up;
    const lip = WATER_Y + 0.1;
    if (wd >= 0) {
      const top = Math.max(h, WATER_Y + 0.6);
      // wide beaches on the sea, short banks inland
      const span = Math.min(40, mix(mix(7, 16, sea), 2.5, sc) + Math.min(10, Math.max(0, top - 1) * 1.2));
      const t = sat(wd / span), prof = mix(t * (2 - t) * 0.6 + sm(0, 1, t) * 0.4, sm(0, 1, t), sc);
      return mix(lip, top, prof);
    }
    const dd = -wd, deep = L.depth ?? mix(depthMax, 8, sea);
    const shelf = mix(0.42, 0.2, sea * (1 - sc));
    let dep = deep * (1 - Math.exp((-dd * shelf) / Math.max(1.5, deep) * 1.6));
    dep += (N(0, x, z + 300, 18) - 0.5) * 0.8 * sm(2, 10, dd);
    return lip - 0.1 * sm(0, 0.6, dd) - Math.max(dep, 0);
  }

  const nx = Math.round(w / step) + 1, nzc = Math.round(d / step) + 1, n = nx * nzc;
  const H = new Float32Array(n), A = new Uint8Array(n * 4), B = new Uint8Array(n * 4), C = new Uint8Array(n * 4);
  const fine = (G) => { const F = grid(x0, z0, nx, nzc, step); for (let j = 0; j < nzc; j++) for (let i = 0; i < nx; i++) F.A[j * nx + i] = G(x0 + i * step, z0 + j * step); return F; };
  const EF = fine(E), WF = hasWater ? fine(W) : null;

  // exact road distance near roads
  const roads = grid(x0, z0, nx, nzc, step, 10);
  if (!D.roadSet.empty) raster(roads, D.roadSet, 6);
  const RD = roads.A;

  // Far from anything the player reaches, sample every other cell.
  const coarse = !L.shape && step <= 1.25;
  const at = (i, j) => {
    const k = j * nx + i, x = x0 + i * step, z = z0 + j * step, e = EF.A[k];
    const h = height(x, z, e, hasTrails ? EM(x, z) : e, WF ? WF.A[k] : 1e4);
    return L.shape ? L.shape(x, z, h, Math.min(80, e)) : h;
  };
  if (coarse) {
    const far = (k) => EF.A[k] > 36 && (!WF || Math.abs(WF.A[k]) > 30);
    for (let j = 0; j < nzc; j += 2) for (let i = 0; i < nx; i += 2) H[j * nx + i] = at(i, j);
    for (let j = 0; j < nzc; j++) for (let i = 0; i < nx; i++) {
      const oi = i & 1, oj = j & 1; if (!oi && !oj) continue;
      const k = j * nx + i;
      if (far(k) && i < nx - 1 && j < nzc - 1) {
        const o = oi + oj * nx;
        H[k] = oi && oj ? (H[k - nx - 1] + H[k - nx + 1] + H[k + nx - 1] + H[k + nx + 1]) / 4 : (H[k - o] + H[k + o]) / 2;
      } else H[k] = at(i, j);
    }
  } else for (let j = 0; j < nzc; j++) for (let i = 0; i < nx; i++) H[j * nx + i] = at(i, j);

  const cells = (bx, m, f) => {
    const i0 = Math.max(0, Math.floor((bx[0] - m - x0) / step)), i1 = Math.min(nx - 1, Math.ceil((bx[2] + m - x0) / step));
    const j0 = Math.max(0, Math.floor((bx[1] - m - z0) / step)), j1 = Math.min(nzc - 1, Math.ceil((bx[3] + m - z0) / step));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) f(j * nx + i, x0 + i * step, z0 + j * step);
  };

  // Ground meets the ends of decks and stays out from under them.
  if (!L.shape && L.landings !== false) for (const s of decks) {
    if (s.src.bare) continue;
    const y = deckY(s);
    cells(s.box, 7, (k, x, z) => {
      const dd = s.d(x, z); if (dd > 7) return;
      const h = H[k], wd = WF ? WF.A[k] : 1e4;
      if (h > y - 0.08 && h < y + 1.5) H[k] = mix(y - 0.08, h, sm(0.3, 4, dd));
      else if (h < y - 0.12 && h > y - 2.5 && wd > 0.5 && EF.A[k] < 2) H[k] = mix(y - 0.12, h, Math.max(sm(0, 6, dd), sm(3, 0.5, wd)));
    });
  }
  // soften stair steps left by the grid on steep ground
  if (!L.shape) {
    const S = blur(H, nx, nzc, 1);
    for (let k = 0; k < n; k++) if (EF.A[k] > 3) H[k] = mix(H[k], S[k], 0.5 * sm(3, 8, EF.A[k]));
  }

  // ---------- paint ----------
  const K = T.biome, rocky = K.rocky || 0;
  const paved = D.zoneList.filter((z) => z.pave && z.set);
  const PV = paved.length ? new Float32Array(n) : null;
  for (const q of paved) { const ins = q.paveInset || 0; cells(q.set.box, 3 + Math.max(0, -ins), (k, x, z) => { const v = sm(1, -1, q.set.d(x, z, 3 + Math.max(0, -ins)) + ins); if (v > PV[k]) PV[k] = v * q.pave; }); }
  const TALL = new Float32Array(n);
  for (const g of D.patches) cells([g.x - g.r, g.z - g.r, g.x + g.r, g.z + g.r], 4, (k, x, z) => {
    const q = Math.hypot(x - g.x, z - g.z) - g.r + (noise(x * 0.25, z * 0.25) - 0.5) * 2.5 + (N(0, x, z, 9) - 0.5) * 1.2;
    if (q < 1) TALL[k] = Math.max(TALL[k], sm(1, -1.2, q));
  });
  const BD = new Float32Array(n).fill(9);
  for (const q of D.buildings) { const r = Math.hypot(q.w, q.d) / 2; cells([q.x - r, q.z - r, q.x + r, q.z + r], 4, (k, x, z) => { const dx = x - q.x, dz = z - q.z; BD[k] = Math.min(BD[k], Math.max(Math.abs(dx * q.fz - dz * q.fx) - q.w / 2, Math.abs(dx * q.fx + dz * q.fz) - q.d / 2)); }); }
  const DK = decks.length ? new Float32Array(n).fill(9) : null;
  for (const s of decks) if (!s.src.bare) cells(s.box, 2, (k, x, z) => { DK[k] = Math.min(DK[k], s.d(x, z)); });
  for (const g of corridors) {
    if (g.paved) continue;
    const ex = g.x - g.fx * 130, ez = g.z - g.fz * 130;
    cells([Math.min(g.x, ex), Math.min(g.z, ez), Math.max(g.x, ex), Math.max(g.z, ez)], 24, (k, x, z) => { const c = roadOut(g, x, z) - 1.9; if (c < RD[k]) RD[k] = c; });
  }
  for (const g of caves) cells([g.x, g.z, g.x, g.z], 20, (k, x, z) => { const c = roadOut({ ...g, bend: 0 }, x, z) - 1.8; if (c < RD[k] && EF.A[k] < 1) RD[k] = c; });

  // broad variation of the biome weights
  const BARE = T.ground ? new Float32Array(n) : null;
  const o = {}, b8 = (v) => (v <= 0 ? 0 : v >= 1 ? 255 : (v * 255 + 0.5) | 0);
  const vary = !D.look?.biome;
  for (let j = 0; j < nzc; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, x = x0 + i * step, z = z0 + j * step, h = H[k], e = EF.A[k];
    const l = i > 0 ? 1 : 0, r = i < nx - 1 ? 1 : 0, u = j > 0 ? 1 : 0, dn = j < nzc - 1 ? 1 : 0;
    const sl = Math.hypot((H[k + r] - H[k - l]) / ((l + r) * step), (H[k + dn * nx] - H[k - u * nx]) / ((u + dn) * step));
    const wd0 = WF ? WF.A[k] : 1e4, wd = wd0 < 30 ? wd0 + wobble(x, z, e) * sm(12, 4, Math.abs(wd0)) : wd0;
    const sea = anySea ? SEA(x, z) : 0, rd = RD[k];
    const nn = noise(x * 0.25, z * 0.25) - 0.5, big = N(0, x + 400, z, 45), mid = N(1, x - 300, z, 16);
    o.h = h; o.extra = 0;
    o.forest = K.forest || 0; o.autumn = K.autumn || 0; o.rocky = rocky; o.pave = K.pave || 0;
    if (vary) {
      if (o.forest) o.forest = sat(o.forest + (big - 0.5) * 0.5 + sm(0, 20, e) * 0.15);
      if (o.autumn) o.autumn = sat(o.autumn + (big - 0.5) * 0.35);
      if (o.rocky) o.rocky = sat(o.rocky + (big - 0.5) * 0.4 + sm(5, 30, e) * 0.2 - sm(6, 0, rd) * 0.15);
    }
    let rock = sm(0.72, 1.25, sl + (mid - 0.5) * 0.15);
    if (rocky > 0) rock = Math.max(rock, Math.min(1, rocky * 1.3) * sm(0.66, 0.74, fbm(x * 0.06, z * 0.06, 3) + 0.06) * sm(2, 7, rd) * mix(0.75, 1, sm(0, 8, e)));
    o.rock = rock;
    if (WF) {
      const bw = mix(Math.min(beach, 3), Math.max(beach, 6), sea) * (0.55 + 0.9 * mid);
      o.sand = sm(bw + 1.2, bw - 0.8, wd + nn * 1.5) * sm(3.5, 2, h - WATER_Y);
      if (sea < 0.5 && !T.sea) o.sand *= sm(0.35, 0.5, big + 0.1);
    } else o.sand = 0;
    o.path = rd < 4 ? sm(0.9, -0.8, rd + nn * 0.9 + (mid - 0.5) * 0.6) : 0;
    if (WF && wd < 0.5) o.path *= sm(-0.5, 0.5, wd);
    if (PV && PV[k] > o.pave) o.pave = PV[k];
    o.tall = TALL[k];
    if (o.tall > 0) { o.path *= 1 - o.tall; o.rock *= 1 - o.tall; if (o.sand > 0 && h > WATER_Y + 0.3) o.sand *= 1 - o.tall; }
    o.grass = (1 - sm(0.15, 0.6, Math.max(o.path, o.sand, o.rock, o.pave))) * (h > WATER_Y + 0.25 ? 1 : 0) * sm(64, 44, e) * sm(-0.2, 0.8, BD[k]);
    if (DK && DK[k] < 1) o.grass *= sm(0, 1, DK[k]);
    o.ao = (1 - sm(0, 14, e) * 0.18) * (0.6 + 0.4 * sm(-0.5, 3, BD[k]));
    if (BARE) BARE[k] = sat(sm(4, 30, e) * 0.8 + (T.volcanic ? sm(0.5, 0.75, big) * 0.35 : 0) - sm(8, 2, wd) * (T.volcanic ? 0 : 1));
    if (L.paint) { o.bare = BARE ? BARE[k] : 0; L.paint(x, z, o, Math.min(80, e), Math.min(40, wd0)); if (BARE) BARE[k] = sat(o.bare); }
    H[k] = o.h;
    const q = k * 4;
    C[q] = b8(o.forest); C[q + 1] = b8(o.autumn); C[q + 2] = b8(o.rocky); C[q + 3] = b8(o.pave);
    A[q] = b8(o.path); A[q + 1] = b8(o.sand); A[q + 2] = b8(o.rock); A[q + 3] = b8(o.ao);
    B[q] = b8(o.grass); B[q + 1] = b8(o.tall); B[q + 2] = b8(o.extra); B[q + 3] = 255;
  }
  const F = makeField({ x0, z0, w, d, step, waterY: WATER_Y, data: { H, A, B, C } });

  // Where water really lies once custom shaping has run.
  let shore = WF;
  if (L.shape && hasWater) {
    const m = new Uint8Array(n); for (let k = 0; k < n; k++) m[k] = H[k] < WATER_Y ? 1 : 0;
    shore = grid(x0, z0, nx, nzc, step); shore.A.set(signed(m, nx, nzc, step));
  }
  const slope = (x, z) => Math.hypot(F.height(x + 1, z) - F.height(x - 1, z), F.height(x, z + 1) - F.height(x, z - 1)) / 2;

  // rivers drawn as paths flow
  const flows = [];
  for (const s of D.waterSet.shapes) {
    if (s.cut || !s.pts || s.src.flow === false || s.pts.length < 2) continue;
    const line = walkLine(s.pts, 6, s.src.w ?? 4); if (line.length < 4) continue;
    const hw = line.reduce((a, p) => a + p.w, 0) / line.length;
    if (hw > 16 || line[0].len < hw * 6) continue;
    const mid = line[line.length >> 1]; if (anySea && SEA(mid.x, mid.z) > 0.5) continue;
    const pts = line.filter((p) => F.contains(p.x, p.z)).map((p) => [p.x, p.z]);
    if (s.src.flow < 0) pts.reverse();
    if (pts.length > 3) flows.push({ pts, width: hw, strength: 0.7 });
  }

  return {
    F, box, x0, z0, w, d, step, M, hasWater, anySea, gates, corridors, flows, BARE, hills, N, holes, inHole,
    edge: (x, z) => Math.min(80, E(x, z)),
    water: hasWater ? (x, z) => Math.min(40, W(x, z)) : () => 40,
    out: E, main: EM, shore: shore || (() => 1e4), sea: anySea ? SEA : () => 0,
    road: (x, z) => roads(x, z), slope,
  };
}
