import { smooth, lerp, noise, fbm } from '../../core.js';
import { shapeSet, bakeGrid, face, curve } from '../geo.js';
import { seaCoast } from '../chapters/cinnabar/layout/sea.js';
import { SCENERY } from '../chapters/league/layout/route23.js';
import { CC2 } from '../chapters/league/floors/ceruleancave/layout.js';
import { flow, siteOf } from './layout.js';
import { stream } from './courses.js';

// Open water, side channels, islets and the things to do on them. Safe in Node.
// waters-story.js gives these places their people and games; waters-view.js draws them.

/** Everything added to the water, by area id. */
export const WATERS = {};
export const wflag = (id) => 'hmc_w_' + id;

const WY = -0.9, PI = Math.PI;
const add = (D, k, ...v) => { D[k] = [...(D[k] || []), ...v]; };
const toward = (x, z, tx, tz) => [x, z, face(x, z, tx, tz)];
const ovalD = (x, z, [cx, cz, rx, rz]) => {
  const k = Math.hypot((x - cx) / rx, (z - cz) / rz);
  return k < 1e-6 ? -Math.min(rx, rz) : ((k - 1) * Math.hypot(x - cx, z - cz)) / k;
};
const grow = ([x, z, rx, rz], m) => ({ oval: [x, z, rx + m, rz + m] });
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };

/** Collider radius of each kind of prop. */
const SOLID = {
  hut: 2.4, tent: 1.6, scope: 0.7, orrery: 0.8, stone: 0.7, clam: 1.1, table: 0.9, cargo: 0.9, rack: 1.1,
  boat: 1.1, parasol: 0.3, boards: 0.9, pole: 0.25, cairn: 0.7, shrine: 1.3, lantern: 0.45, crystals: 1.1,
  post: 0.3, castle: 0.7, pots: 0.7, sign: 0.25, tree: 0.4, trawler: 1.8,
};

function waters(D, area, o = {}) {
  const S = siteOf(area);
  const W = (WATERS[area] = { area, isles: [], routes: [], streams: [], props: [], solids: [], at: {}, games: {}, finds: [], open: [], carve: [], clear: [], ...o });
  let f = S.flows[0];
  if (!f) f = flow(D, area, { id: 'w_' + area, carrier: true, way: [[0, 0], [0, 1]], box: [0, 0, 0, 0] });
  f.waters = W;
  return {
    W, D, S,
    /** An islet. `o` [x, z, rx, rz] is its shoreline. */
    isle(id, oval, name, sub, more = {}) {
      const I = { id, o: oval, x: oval[0], z: oval[1], rx: oval[2], rz: oval[3], top: 0.5, green: 0.5, shelf: o.shelf, ...more };
      W.isles.push(I);
      add(D, 'ground', grow(oval, -0.8));
      add(D, 'places', { id: wflag(id), at: [I.x, I.z], r: Math.max(I.rx, I.rz) - 1, name, sub, ...(more.hidden ? { kind: 'hidden' } : {}) });
      S.keep.push([I.x, I.z, Math.max(I.rx, I.rz) + 1]);
      I.at = (dx, dz) => [I.x + dx, I.z + dz];
      return I;
    },
    route(id, pts, w = 11, more = {}) { W.routes.push({ id, pts, w, ...more }); W.open.push({ path: pts, w, ...(more.hidden ? { quiet: true } : {}) }); },
    spot(id, x, z, tx = x, tz = z + 1) { S.keep.push([x, z, 2.5]); return (W.at[id] = toward(x, z, tx, tz)); },
    prop(kind, x, z, ry = 0, more = {}) {
      const r = more.r ?? SOLID[kind] ?? 0;
      W.props.push({ kind, x, z, ry, ...more, r });
      if (r) W.solids.push([x, z, r, 0]);
      return W.props[W.props.length - 1];
    },
    find(id, at, item, n = 1, hide, more = {}) {
      const F = { id: 'hmc_f_w_' + id, at, item, n, ...(hide ? { hide } : {}), ...more };
      W.finds.push(F); add(D, 'finds', F);
    },
    game(id, g) { return (W.games[id] = { id, flag: wflag(id), ...g, keys: (g.pts || []).map((_, i) => `${wflag(id)}_${i}`) }); },
  };
}

// ---------------------------------------------------------------- terrain

/** Height of an islet's ground at coast distance c (negative inland). */
function isleY(I, c, x, z) {
  if (c >= 0) return WY + 0.1 - (0.25 * smooth(0, 2, c) + c * (I.shelf ?? 0.22) + c * c * 0.008);
  return lerp(WY + 0.1, I.top, smooth(0, Math.min(5, I.rz * 0.7), -c)) + (noise(x * 0.2, z * 0.2) - 0.5) * 0.25 * smooth(2, 5, -c);
}

function paintIsle(I, c, x, z, o) {
  const n = noise(x * 0.3, z * 0.3) - 0.5;
  o.path = 0; o.rock = 0; o.ao = 1; o.pave = 0; o.rocky = 0;
  const rim = Math.min(I.rx, I.rz) * (1 - I.green);
  o.sand = I.green > 0 ? smooth(-rim - 0.8, -rim + 0.8, c + n * 2.5) : 1;
  o.grass = (1 - smooth(0.15, 0.6, o.sand)) * (o.h > WY + 0.25 ? 1 : 0);
  if (o.tall > 0) { o.sand *= 1 - o.tall; o.grass = Math.max(o.grass, o.tall); }
  if (o.bare !== undefined) o.bare = 0;
}

/** Shapes islets and carved inlets into an area's terrain. */
function shapeLand(D, W, { carve = true, bank = 14 } = {}) {
  const t = (D.terrain = { ...(D.terrain || {}) }), shape = t.shape, paint = t.paint;
  const C = carve && W.carve.length ? shapeSet(W.carve, 30) : null;
  const near = (I, x, z, m) => Math.abs(x - I.x) < I.rx + m && Math.abs(z - I.z) < I.rz + m;
  t.shape = (x, z, h, e) => {
    let y = shape ? shape(x, z, h, e) : h;
    if (C) {
      const d = C.d(x, z, 30);
      if (d < bank + 4) {
        const bed = d < 0 ? WY - Math.min(3, 0.15 - d * 0.35) : lerp(WY + 0.1, Math.max(y, WY + 0.5), smooth(0, bank, d));
        y = Math.min(y, bed);
      }
    }
    for (const I of W.isles) if (near(I, x, z, 22)) {
      const c = ovalD(x, z, I.o) + (noise(x * 0.25, z * 0.25) - 0.5) * 0.8;
      y = Math.max(y, isleY(I, c, x, z));
    }
    return y;
  };
  t.paint = (x, z, o, e, wd) => {
    paint?.(x, z, o, e, wd);
    if (C) {
      const d = C.d(x, z, 30);
      if (d < 6) {
        const k = smooth(4, 1.5, d + (noise(x * 0.3, z * 0.3) - 0.5) * 2);
        o.sand = Math.max(o.sand, k); o.rock *= 1 - k; o.path *= 1 - k; o.tall *= 1 - k;
        o.grass = (1 - smooth(0.15, 0.6, Math.max(o.sand, o.rock, o.path))) * (o.h > WY + 0.25 ? 1 : 0);
      }
    }
    for (const I of W.isles) if (near(I, x, z, 3)) { const c = ovalD(x, z, I.o); if (c < 2) paintIsle(I, c, x, z, o); }
  };
}

/** Adds carved inlets, islets and new surfable water to an ordinary area. */
function settle(D, W, o) {
  const cuts = W.isles.map((I) => ({ oval: I.o, cut: true }));
  const old = D.water || [], i = old.findIndex((s) => s.cut);
  // inlets join the water before anything is cut out of it
  D.water = i < 0 ? [...old, ...W.carve, ...cuts] : [...old.slice(0, i), ...W.carve, ...old.slice(i), ...cuts];
  add(D, 'surf', ...W.open);
  for (const s of W.carve) {
    const [cx, cz, rx, rz] = s.oval || [0, 0, 0, 0];
    if (s.oval) W.clear.push([cx, cz, Math.max(rx, rz) + 2]);
    if (s.path) for (const [x, z] of curve(s.path, s.w)) W.clear.push([x, z, s.w + 2]);
  }
  siteOf(W.area).keep.push(...W.clear);
  shapeLand(D, W, o);
}

// ---------------------------------------------------------------- the sea route

function sea(D) {
  if (!D) return;
  const { W, isle, route, spot, prop, find, game } = waters(D, 'k_sea', { look: 'sea' });

  // Wider water along the main lane and through the strait, and the gaps between old channels filled in.
  W.open.push(
    { path: [[104, -40, 22], [104, 20, 23], [90, 42, 24], [50, 40, 23], [10, 40, 22], [-30, 40, 22], [-62, 32, 20]], w: 22 },
    { path: [[-70, 30, 20], [-100, 30, 24], [-118, 27, 18], [-136, 24, 12]], w: 20 },
    { path: [[50, 40], [48, 0], [30, -32], [-10, -36], [-44, -16], [-56, 14]], w: 15 },
    { oval: [74, -14, 22, 20] }, { oval: [72, 16, 18, 16] }, { oval: [52, -22, 20, 18] },
    { path: [[-56, 34], [-52, 56], [-58, 76]], w: 13 }, { oval: [-58, 80, 21, 18] },
  );

  // ---- east: around the beacon rock to Sunwake Key ----
  const sun = isle('sunwake', [166, 24, 12, 10], 'Sunwake Key', 'Home of the fastest swimmers on Route 19', { green: 0.45 });
  route('east', [[116, -8], [136, -11], [152, -4], [160, 12]], 11);
  route('eastback', [[114, 30], [134, 27], [154, 26]], 12);
  W.open.push({ oval: [164, 22, 32, 30] }, { oval: [152, 0, 26, 24] });
  spot('coach', ...sun.at(-5, -1), ...sun.at(-14, -2));
  prop('hut', ...sun.at(3.5, 1), -PI / 2 - 0.2, { col: 0xff6a55, text: 'SURF CLUB' });
  prop('boards', ...sun.at(0.5, -5), -2.4);
  prop('pole', ...sun.at(-3, 5), 0, { col: 0xffc93c });
  prop('parasol', ...sun.at(5.5, -4), 0, { col: 0x2cc0c0 });
  prop('boat', ...sun.at(-4.5, -6), 1.1, { col: 0xff9440 });
  for (const [dx, dz, h] of [[8, 3.5, 8], [3.5, 6.5, 7], [8.5, -1.5, 6.5], [0, 7, 6]]) prop('tree', ...sun.at(dx, dz), 0, { h });
  find('sunwake', sun.at(6.5, 5.5), 'ultraball', 3, 'crate', { text: 'A crate of spare race prizes sits behind the hut…' });
  game('race', {
    kind: 'race', host: 'coach', time: 40, r: 4.5,
    pts: [[146, 18], [128, 22], [124, 6], [128, -10], [146, -15], [166, -12], [178, 2], [188, 20], [180, 40], [160, 44], [146, 34]],
  });

  // ---- south: under the stone arch to Pearlhook Cay and on to Gull's Rest ----
  const pearl = isle('pearlhook', [-6, 92, 12, 9], 'Pearlhook Cay', 'Where the southern tide drops its cargo', { green: 0.4 });
  route('south', [[62, 52], [58, 76], [48, 96], [40, 108], [24, 104], [12, 96]], 10);
  route('southmid', [[0, 52], [0, 68], [-3, 82]], 10);
  route('southlink', [[-18, 92], [-30, 88], [-44, 84]], 11);
  W.open.push({ oval: [-4, 91, 30, 20] }, { oval: [46, 95, 24, 18] }, { oval: [-24, 90, 20, 16] });
  // the legs of the old stone arch
  W.solids.push([40, 92, 4.2, 14], [56, 100, 3.8, 14]);
  W.streams.push(stream([[61, 58], [57, 78], [48, 96], [41, 107]], 4.5, 1.8, { both: true }));
  spot('skipper', ...pearl.at(-1, -3.5), ...pearl.at(-1, -14));
  prop('hut', ...pearl.at(4, 2), PI + 0.5, { col: 0x2cc0c0, text: 'SALVAGE' });
  prop('cargo', ...pearl.at(-4.5, 1), 0.4);
  prop('clam', ...pearl.at(-7, -2), -2.4, { r: 1 });
  prop('rack', ...pearl.at(-0.5, 5), 0.1);
  prop('trawler', ...pearl.at(17, -6), 0.6, { col: 0x3a8ac0 });
  W.solids.push([...pearl.at(18.1, -4.4), 1.2, 0], [...pearl.at(15.9, -7.6), 1.3, 0]);
  for (const [dx, dz, h] of [[8.5, -1.5, 8], [-8.5, 2.5, 7], [6.5, 5, 6.5]]) prop('tree', ...pearl.at(dx, dz), 0, { h });
  find('pearlhook', pearl.at(-4, 5), 'waterstone', 1, 'shell', { text: 'You lift the lid of a giant scallop shell…' });
  const bar = isle('archbar', [76, 102, 7, 5.5], 'Archfoot Bar', 'A spit of sand beside the stone arch', { green: 0, top: -0.1 });
  W.open.push({ path: [[60, 84], [74, 98]], w: 11 }, grow(bar.o, 9));
  find('arch', bar.at(1, 1.5), 'nugget', 1, 'mound', { text: 'You dig where the shadow of the arch falls in the evening…' });
  prop('drift', ...bar.at(-3, 1.5), 0.6);
  spot('barMon', ...bar.at(2.5, -1.5), ...bar.at(-4, -8));
  game('cargo', {
    kind: 'gather', host: 'skipper', look: 'crate', r: 3.2,
    pts: [[-28, 96], [60, 84], [22, 102], [-80, 64]],
  });

  // ---- southwest: from the strait to Starfall Key ----
  const star = isle('starfall', [-112, 88, 12, 10], 'Starfall Key', 'An observatory far from city lights', { green: 0.5, top: 0.8 });
  route('southwest', [[-86, 44], [-86, 64], [-100, 80]], 12);
  route('starlink', [[-100, 92], [-84, 96], [-68, 88]], 11);
  W.open.push(grow(star.o, 12));
  spot('gazer', ...star.at(3.5, -2.5), ...star.at(12, -8));
  prop('orrery', ...star.at(-1, 0), 0.6);
  spot('orrery', ...star.at(-1, 0));
  prop('scope', ...star.at(-3.5, -4.5), -2.4);
  prop('tent', ...star.at(-3.5, 4.5), 2.6, { col: 0x3a5aa8 });
  for (const a of [2.2, 2.9, 3.6, 4.3]) prop('stone', ...star.at(Math.cos(a) * 9.5, Math.sin(a) * 7.6), face(Math.cos(a), Math.sin(a), 0, 0));
  prop('table', ...star.at(5, 3), 2.2);
  find('starfall', star.at(1.5, 6.5), 'maxrevive', 1, 'flowers');
  // the chart on Starfall Key points at a cache on the old sandbar north of Seafoam
  spot('cache', -7.5, -44.5);
  prop('chest', -7.5, -44.5, 0.2, { r: 0, when: 'chart' });
  game('chart', { kind: 'chart', host: 'gazer' });

  // ---- north: behind the sandbar to a hidden shoal ----
  const rime = isle('rime', [-24, -80, 10, 8], 'Rimeglass Shoal', 'Frost on the sand, far behind Seafoam', { hidden: true, green: 0, top: 0.3, cold: true });
  route('north', [[-30, -30], [-30, -48], [-26, -66]], 9, { hidden: true });
  route('northback', [[-12, -74], [6, -66], [8, -46]], 9, { hidden: true });
  W.open.push({ ...grow(rime.o, 11), quiet: true });
  spot('rimeMon', ...rime.at(0, 0.5), ...rime.at(0, 10));
  for (const [dx, dz, k] of [[-4.5, -3.5, 1.6], [4.5, -4, 2], [7, 0.5, 1.1], [-7, 1, 1.2]]) prop('crystals', ...rime.at(dx, dz), dx, { s: k, r: 0.55 * k });
  find('rime', rime.at(0, -4.5), 'rarecandy', 2, 'crystal');

  // ---- swimmers out on the side channels ----
  spot('swimmer1', 67, 72, 58, 72);
  spot('swimmer2', -94, 62, -86, 62);
  D.swimmers = [...(D.swimmers || []), W.at.swimmer1, W.at.swimmer2];

  // ---- signposts where channels leave the main lane ----
  prop('sign', 126, -22, 0, { text: 'SUNWAKE KEY', to: [166, 24] });
  prop('sign', 44, 62, 0, { text: 'PEARLHOOK CAY', to: [-6, 90] });
  prop('sign', -100, 44, 0, { text: 'STARFALL KEY', to: [-112, 88] });
  // a few lone stacks framing the new water, beyond its edge
  for (const [x, z, h] of [[206, 6, 12], [204, 48, 9], [98, 118, 10], [-142, 78, 11], [-50, -84, 8], [16, -86, 7]]) prop('stack', x, z, 0, { h, r: 0, cold: z < -60 });

  // ---- apply ----
  // The scenery reads reefs from the raw water list by position and takes the last two surf shapes
  // for the hidden cove. New islets join the water set but stay out of that reading.
  const reefs = D.water.slice(13), old = D.surf.slice(0, -2), cove = D.surf.slice(-2);
  const cuts = W.isles.map((I) => ({ oval: I.o, cut: true, isle: true }));
  D.water = [...D.water, ...cuts];
  Object.defineProperty(D.water, 'filter', { value(fn, self) { return Array.prototype.filter.call(this, (q, i, l) => !q.isle && fn.call(self, q, i, l)); } });
  // New water keeps off the hidden cove and the feet of the old rocks. The old lanes are laid back over the cuts.
  const keepOut = [{ oval: [-85, -32, 30, 32] }, { oval: [-84, -8, 12, 14] }, { disc: [-20, 2, 19] }, { disc: [18, -6, 17] },
    ...reefs.map((r) => (r.disc ? { disc: [r.disc[0], r.disc[1], r.disc[2] + 1.5] } : { path: r.path, w: r.w + 1 }))].map((k) => ({ ...k, cut: true }));
  D.surf = [...W.open, ...keepOut, ...old, ...cove];
  D.zones = D.zones.map((z) => (z.id === 'route19' ? { ...z, ground: [{ rect: [130, -30, 70, 90] }] } : z.id === 'route20' ? { ...z, ground: [{ rect: [-50, 20, 110, 120] }] } : z));

  const t = (D.terrain = { ...D.terrain }), shape = t.shape, paint = t.paint;
  const shown = shapeSet([...W.open.filter((k) => !k.quiet), ...keepOut.slice(0, 2), ...old], 40);
  let grid = null;
  const lane = (x, z) => (grid ||= bakeGrid([-180, -120, 220, 160], 3, (a, b) => shown.d(a, b, 40)))(x, z);
  t.shape = (x, z, h, e) => {
    let y = shape(x, z, h, e);
    const c0 = seaCoast(x, z);
    if (c0 < 0) return y;
    // deepen the shoals that used to edge the old lanes, and raise new ones outside the new water
    const l = lane(x, z);
    if (l < 40) {
      const n = fbm(x * 0.05 + 11, z * 0.05, 2) - 0.5;
      let d = Math.min(0.25 * smooth(0, 2, c0) + c0 * 0.2 + c0 * c0 * 0.006, 4.6 + n * 2.4);
      const ll = l + n * 6, shoal = smooth(-5, 3, ll) * smooth(30, 12, ll);
      d = lerp(d, Math.min(d, 2.2 + n * 1.2 + 0.5 * smooth(4, 14, ll)), shoal * 0.7);
      d = Math.min(d, 2.3 + Math.max(0, Math.hypot(x - 66, z - 50) - 5) * 0.3);
      y = lerp(WY + 0.15 - d, y, smooth(10, 38, l));
    }
    for (const I of W.isles) if (Math.abs(x - I.x) < I.rx + 30 && Math.abs(z - I.z) < I.rz + 30) y = Math.max(y, isleY(I, ovalD(x, z, I.o), x, z));
    return y;
  };
  t.paint = (x, z, o, e, wd) => {
    paint(x, z, o, e, wd);
    for (const I of W.isles) if (Math.abs(x - I.x) < I.rx + 3 && Math.abs(z - I.z) < I.rz + 3) {
      const c = ovalD(x, z, I.o); if (c < 2) paintIsle(I, c, x, z, o);
    }
  };
}

// ---------------------------------------------------------------- Fuchsia beach

function fuchsia(D) {
  if (!D) return;
  const { W, isle, spot, prop, find, game } = waters(D, 'k_fuchsia', { look: 'beach' });
  const I = isle('pinkbar', [32, 104, 8, 5.5], 'Pinkshell Bar', 'A sandbar the tide forgets to cover', { green: 0, top: -0.15, shelf: 0.4 });
  W.open.push({ rect: [0, 94, 52, 24, 0, 8] });
  prop('parasol', ...I.at(2.5, 1), 0, { col: 0xf05a8a });
  prop('castle', ...I.at(-3, 1.2), 0.5);
  find('pinkbar', I.at(-0.5, 2.5), 'hyperpotion', 2, 'mound', { biome: 'coast', text: 'Someone buried this and drew an X in the sand. Then the tide smudged the X…' });
  spot('barMon', ...I.at(0, -1.5), ...I.at(0, -10));
  spot('ballkid', -24, 69, -24, 80);
  game('balls', { kind: 'gather', host: 'ballkid', look: 'ball', r: 3, pts: [[-38, 104], [-14, 110], [12, 104]] });
  settle(D, W);
}

// ---------------------------------------------------------------- Route 12

function route12(D) {
  if (!D) return;
  const { W, isle, route, spot, prop, find, game } = waters(D, 'k_route12', { look: 'bay' });
  // north along the open side of the bay to Angler's End, still far south of Snorlax
  route('bay', [[112, -4], [118, -18], [122, -32], [122, -46]], 8);
  W.open.push({ oval: [116, -18, 12, 14] }, { oval: [125, 37, 16, 12] });
  const I = isle('nettle', [126, 37, 7.5, 6], 'Nettle Key', 'A net mender\'s patch of sand', { green: 0.4, top: 0.15, shelf: 0.4 });
  W.open.push(grow(I.o, 8));
  spot('mender', ...I.at(-1.5, -2), ...I.at(-4, -10));
  prop('rack', ...I.at(2.5, 1.5), -0.5);
  prop('pots', ...I.at(-3.5, 2), 0.3);
  prop('tree', ...I.at(4, -1.5), 0, { plant: 'palm', s: 0.9 });
  find('nettle', I.at(-0.5, 3.5), 'revive', 2, 'barrel', { biome: 'coast' });
  game('pots', { kind: 'gather', host: 'mender', look: 'pot', r: 3, pts: [[94, 12], [126, 4], [120, -22]] });
  settle(D, W);
}

// ---------------------------------------------------------------- Safari Zone

function safari(D) {
  if (!D) return;
  const { W, isle, spot, prop, find, game } = waters(D, 'k_safari', { look: 'safari', shelf: 0.45 });
  // a landing on the north shore, so riders coming from the Secret House can reach the lake
  add(D, 'ground', { path: [[2, -44], [0, -36], [0, -28]], w: 6 });
  // a reed-lined inlet to the northwest
  W.carve.push({ path: [[-27, -28], [-32, -40]], w: 6.5, flow: false });
  W.open.push({ path: [[-27, -28], [-32, -40]], w: 7 });
  const I = isle('lotus', [-32, -43, 5.2, 4.4], 'Lotus Nook', 'A quiet inlet off the great lake', { hidden: true, green: 0.75, top: -0.2 });
  W.open.push(grow(I.o, 7.5));
  W.carve.push(grow(I.o, 7));
  prop('tree', ...I.at(-1.8, -1.5), 0, { plant: 'palm', s: 0.85 });
  find('lotus', I.at(1, -0.5), 'leafstone', 1, 'flowers');
  spot('lotusMon', ...I.at(1.5, 1.5), ...I.at(6, 6));

  const [ix, iz] = D.plan.ISLE;
  spot('ranger', 3.5, -35, 1, -28);
  prop('post', -3.5, -35.5, 0, { col: 0xe0a030 });
  const ring = (a, r) => [+(ix + Math.cos(a) * r).toFixed(1), +(iz + Math.sin(a) * r * 0.85).toFixed(1)];
  game('lap', { kind: 'race', host: 'ranger', time: 25, r: 4, pts: [0, 1, 2, 3, 4, 5, 6].map((i) => ring(-1.75 - i * 0.95, i % 2 ? 17 : 14)) });
  settle(D, W, { bank: 10 });
}

// ---------------------------------------------------------------- Route 23

function route23(D) {
  if (!D) return;
  const { W, isle, route, spot, prop, find, game } = waters(D, 'k_route23', { look: 'lake', shelf: 0.45 });
  // more room around the old islet, and an inlet running southeast to a hidden pool
  const inlet = [[46, 86], [55, 96], [58, 106]];
  W.carve.push({ oval: [40, 84, 18, 14] }, { path: inlet, w: 7 }, { oval: [60, 109, 17, 13] });
  route('inlet', inlet, 7);
  W.open.push({ oval: [40, 84, 19, 15] }, { oval: [60, 109, 18, 14] });
  const I = isle('stillpool', [61, 110, 7, 6], 'Stillpool', 'Where challengers once stopped to think', { hidden: true, green: 0.8, top: 0.1 });
  spot('sage', ...I.at(-1.5, -1), ...I.at(-8, -8));
  prop('shrine', ...I.at(2, 1.5), -2.4);
  prop('lantern', ...I.at(-1, 3), 0);
  prop('tree', ...I.at(3.5, -2), 0, { plant: 'blossom', s: 0.8 });
  find('stillpool', I.at(0.5, -3), 'maxpotion', 2, 'rock');
  // a ledge under the falls
  const F = isle('sprayledge', [-22, 83, 4.5, 3.8], 'Spray Ledge', 'Mist from the falls never settles', { green: 0.5, top: -0.2 });
  prop('cairn', ...F.at(-1.5, -0.5), 0);
  find('sprayledge', F.at(1, 0.8), 'ether', 2);
  game('lanterns', { kind: 'gather', host: 'sage', look: 'lamp', r: 3, pts: [[-12, 88], [-34, 84], [16, 78], [48, 90]] });

  // the chapter's terrain and scenery both follow this shoreline
  const C = shapeSet(W.carve, 40), shore = SCENERY.shore;
  SCENERY.shore = (x, z) => { const d = shore(x, z); return x < -20 ? d : smin(d, C.d(x, z, 40), 4); };
  settle(D, W, { carve: false });
  // gentler banks around the new water
  const t = D.terrain, shape = t.shape;
  t.shape = (x, z, h, e) => {
    const y = shape(x, z, h, e);
    if (x < 20 || z < 60 || z > 150) return y;
    const d = C.d(x, z, 40);
    if (d <= 0 || d > 26 || shore(x, z) < d - 1) return y;
    return Math.min(y, lerp(WY + 0.1 + d * 0.22, y, smooth(8, 26, d)));
  };
}

// ---------------------------------------------------------------- Cerulean Cave 2F

function cave(D) {
  const f = siteOf('ceruleancave_2f').flows[0];
  if (!D || !f) return;
  const { W, spot, prop, find, game } = waters(D, 'ceruleancave_2f', { look: 'cave', y: f.y });
  const hw = 24, hd = CC2.lake.hd;
  CC2.lake.hw = hw;
  // the pool beside the southwest shore moves aside
  CC2.pools = CC2.pools.map((p) => (p[0] === -24 && p[1] === 15 ? [-34, 16, p[2], p[3]] : p));
  // two rocky islets stand in the widened ends, with water all around them
  const east = [18, 0, 3.2], west = [-18, 0, 3.2];
  add(D, 'ground', { rect: [0, 0, hw, hd + 0.5] });
  D.water = [{ rect: [0, 0, hw + 2, hd] }];
  D.surf = [{ rect: [0, 0, hw, hd + 3] }];
  D.decks = [east, west].map((disc) => ({ disc, y: 0, bare: true }));
  W.rocks = [east, west];
  f.box = [-hw - 1, -8.5, hw + 1, 8.5];
  D.mapPaint = (g) => { g.fillStyle = 'rgba(70,150,230,0.55)'; g.fillRect(-hw, -hd, hw * 2, hd * 2); };
  add(D, 'places', { id: wflag('glint'), at: [east[0], east[1]], r: 3.5, name: 'Glimmer Rock', sub: 'Only a swimmer sets foot here', kind: 'hidden' });
  find('glint', [18.3, 0.3], 'maxrevive', 2, 'crystal');
  prop('crystals', 19.6, -1.6, 0, { s: 1.3, r: 0.7 });
  spot('surveyor', -17.6, 0.4, -12, 1);
  prop('cargo', -19.3, -1.3, 0.5, { r: 0.6 });
  game('floats', { kind: 'gather', host: 'surveyor', look: 'float', r: 2.6, pts: [[-11, -4], [-10, 4], [10, -4], [11, 4]] });
}

export function installWaters(DEFS) {
  sea(DEFS.k_sea);
  fuchsia(DEFS.k_fuchsia);
  route12(DEFS.k_route12);
  safari(DEFS.k_safari);
  route23(DEFS.k_route23);
  cave(DEFS.ceruleancave_2f);
}
