import { rng, clamp } from '../../../core.js';
import { QUALITY } from '../../../hd/shared.js';
import { NATURE_KINDS } from '../../../hd/nature/index.js';
import { occupancy } from '../util.js';
import { walkLine, sm } from './grid.js';
import { spotsIn } from './people.js';

// Dresses an outdoor area with vegetation and stone. By default nothing placed here has a collider:
// inside walkable ground only low plants appear.

const TAU = Math.PI * 2;
const STONE = /^(rock|boulder|spire|cliff|pebbles)$/;
const SOFT = /flowers|tuft|grass|pebbles|fern|mushroom|glowshroom|shells|flagstones/;
const size = (k) => NATURE_KINDS[k] || { height: 1, radius: 1, variants: 1 };

export function scatter(ctx, S, k = 1) {
  const { F, T, D, box } = ctx, Dr = T.dress || {};
  if (!(k > 0)) return;
  const R = rng(S.seed + 1234 + (S.passes = (S.passes || 0) + 1) * 77), own = occupancy();
  const q = clamp(QUALITY.k, 0.5, 1.2), N = S.N;
  const pick = (l) => l[Math.floor(R() * l.length)];
  const kindOf = (kind) => (T.stone && STONE.test(kind) ? T.stone + kind : kind);
  const trees = T.trees, bushes = Dr.bushes || [T.bush || 'bush'], under = Dr.under || ['fern'], verge = Dr.verge || ['tuft', 'flowers'];
  const flowers = Dr.flowers || [0, 1, 2, 3], bloom = Dr.bloom ?? 1, props = Dr.props || [];
  const [x0, z0, x1, z1] = box, area = (x1 - x0) * (z1 - z0);
  const E = S.out, Wd = S.shore, wet = S.hasWater;

  // people and things the player must see
  const keep = occupancy();
  for (const [x, z] of spotsIn(D.id)) keep.add(x, z, 2.2);
  if (Array.isArray(D.keep)) for (const q of D.keep) if (Array.isArray(q)) keep.add(q[0], q[1], q[2] ?? 2.2);
  for (const c of ctx.A?.cols || []) keep.add(c.x, c.z, (c.r || Math.min(Math.max(c.hw, c.hd), 8)) + 0.5);
  for (const b of D.blocks) keep.add(b.x, b.z, (b.box ? Math.max(...b.box) : b.r) + 1.5);
  for (const n of D.signs || []) keep.add(n.x, n.z, 2);
  for (const p of D.pads || []) { keep.add(p.at[0], p.at[1], 2); keep.add(p.to[0], p.to[1], 2); }
  for (const p of D.slides || []) keep.add(p.at[0], p.at[1], 2);
  for (const p of D.places) if (!p.line) keep.add(p.at[0], p.at[1], Math.min(4, p.r || 3));
  for (const g of S.corridors) for (let a = 4; a < 60; a += 6) { const c = g.bend * 14 * sm(8, 70, a); keep.add(g.x - g.fx * a + g.fz * c, g.z - g.fz * a - g.fx * c, 4.5); }
  for (const g of S.gates) for (let a = 0; a < 14; a += 4) keep.add(g.x + g.fx * a, g.z + g.fz * a, 3.5);

  const free = (x, z, r) => ctx.free(x, z, r) && own.free(x, z, r) && keep.free(x, z, r * 0.6) && !(S.holes.length && S.inHole(x, z, 1)) && !(bare.length && bare.some((q) => q.set.d(x, z, 4) < 2));
  const bare = D.zoneList.filter((q) => q.set && (q.scatter === false || (q.scatter === undefined && q.habitat === 'indoor')));
  const inBox = (x, z) => x > x0 + 1 && x < x1 - 1 && z > z0 + 1 && z < z1 - 1;
  const dry = (x, z, m = 0.5) => !wet || (Wd(x, z) > m && F.height(x, z) > ctx.WATER_Y + 0.3);
  const offDeck = (x, z, m = 1) => D.deckSet.empty || D.deckSet.d(x, z, m + 1) > m;
  const hue = (x, z) => flowers[Math.floor(N(1, x + 50, z, 30) * 9.7 + R() * 0.6) % flowers.length];

  const add = (kind, x, z, s = 1, o = {}) => {
    const v = Dr.variants?.[kind], it = { kind: kindOf(kind), x, y: o.y ?? F.height(x, z), z, s, r: o.r ?? R() * TAU };
    if (o.variant !== undefined) it.variant = o.variant; else if (v) it.variant = pick(v);
    if (kind === 'flowers') it.tint = o.tint ?? hue(x, z);
    if (kind === 'mushroom') it.glow = false;
    if (o.space) own.add(x, z, o.space);
    S.items.push(it); return it;
  };
  // low plant, safe on walkable ground
  const low = (kind, x, z, s, o) => {
    if (!SOFT.test(kind)) kind = verge.find((v) => SOFT.test(v)) || 'tuft';
    if (kind === 'flowers' && bloom <= 0) kind = 'tuft';
    if (/pebbles|mushroom|glowshroom/.test(kind)) s *= 0.7;
    return add(kind, x, z, s, o);
  };
  const lawn = (x, z) => F.mask('grass', x, z) > 0.6 && F.mask('tall', x, z) < 0.05 && F.mask('pave', x, z) < 0.05 && S.road(x, z) > 0.3;
  const each = (n, f) => { for (let i = 0; i < n; i++) f(x0 + R() * (x1 - x0), z0 + R() * (z1 - z0)); };
  // jittered grid, so counts follow the ground that qualifies
  const cells = (gap, f) => { for (let z = z0; z < z1; z += gap) for (let x = x0; x < x1; x += gap) f(x + R() * gap, z + R() * gap); };
  const grad = (f, x, z) => { const gx = f(x + 1, z) - f(x - 1, z), gz = f(x, z + 1) - f(x, z - 1), l = Math.hypot(gx, gz) || 1; return [gx / l, gz / l]; };
  // moves a point to distance `want` of field f
  const snap = (f, x, z, want) => { for (let i = 0; i < 3; i++) { const [gx, gz] = grad(f, x, z), d = f(x, z) - want; x -= gx * d; z -= gz * d; } return [x, z]; };
  const facing = (gx, gz) => Math.atan2(gx, gz); // local +Z along (gx, gz)

  const glade = Dr.glade ?? 0.36;
  const woods = (x, z) => N(0, x - 700, z + 100, 42);
  const species = (list, x, z) => {
    // groves of one kind with strays of the others
    if (list.length < 2) return list[0];
    const g = N(1, x + 800, z - 300, 34), i = Math.floor(clamp((g - 0.25) * 2, 0, 0.999) * list.length);
    return R() < 0.6 ? list[i] : pick(list);
  };
  const treeAt = (x, z) => (Dr.shore && wet && Wd(x, z) < (S.sea(x, z) > 0.5 ? 40 : 10) && R() < 0.8 ? pick(Dr.shore) : species(trees, x, z));
  const spacing = (kind, s) => clamp(size(kind).radius * 0.55, 1.6, 5) * s;
  const plantTree = (kind, x, z, s, slack = 1) => {
    const sp = spacing(kind, s) * slack;
    if (!free(x, z, sp)) return null;
    const o = { space: sp };
    if (kind === 'palm' && wet && Wd(x, z) < 30) { const [gx, gz] = grad(Wd, x, z); o.r = Math.atan2(gz, -gx) + (R() - 0.5) * 1.6; }
    return add(kind, x, z, s, o);
  };
  const treeOk = (x, z, kind) => {
    const big = size(kind).radius;
    const palm = kind === 'palm';
    if (E(x, z) < (palm ? 1.2 : Math.max(2.2, big * 0.6))) return false;
    if (!dry(x, z, palm ? 2.5 : 3.5) || !offDeck(x, z, 2)) return false;
    if (F.mask('rock', x, z) > 0.45 || S.slope(x, z) > 0.85) return false;
    if (!palm && F.mask('sand', x, z) > 0.5) return false;
    return F.mask('pave', x, z) < 0.3 && S.road(x, z) > 1.5;
  };

  // ---------- lone trees in wide open ground ----------
  // Opt-in through dress.lone. The only solid things placed here; they ignore quality.
  if (Dr.lone && T.woods > 0 && S.passes === 1 && ctx.A) {
    const L = rng(S.seed + 999), kind = Dr.lone, gap = 26, placed = [];
    const roomy = (x, z) => {
      if (E(x, z) > -4 || S.road(x, z) < 5 || !dry(x, z, 3) || !offDeck(x, z, 5) || F.mask('pave', x, z) > 0.02 || S.slope(x, z) > 0.5) return false;
      if (D.patches.some((g) => Math.hypot(g.x - x, g.z - z) < g.r + 4)) return false;
      if (!D.trailSet.empty && D.trailSet.d(x, z, 8) < 6) return false;
      if (D.buildings.some((b) => Math.hypot(b.x - x, b.z - z) < Math.hypot(b.w, b.d) / 2 + 8)) return false;
      if (S.gates.some((g) => Math.hypot(g.x - x, g.z - z) < 16) || D.blocks.some((b) => Math.hypot(b.x - x, b.z - z) < 12)) return false;
      if (D.zoneList.length && D.zoneAt(x, z).town) return false;
      if (Array.isArray(D.roam) && D.roam.some(([a, b, c = 3]) => Math.hypot(a - x, b - z) < c + 3)) return false;
      // open ground all around, so the trunk never narrows a passage
      for (let i = 0; i < 8; i++) { const a = i * 0.785; if (!ctx.A.land(x + Math.cos(a) * 6, z + Math.sin(a) * 6) && !(kind === 'palm' && Wd(x + Math.cos(a) * 6, z + Math.sin(a) * 6) < 0 && E(x, z) < -5)) return false; }
      return ctx.free(x, z, 5) && keep.free(x, z, 4) && !ctx.A.blocked(x, z, 5);
    };
    for (let z = z0; z < z1; z += gap) for (let x = x0; x < x1; x += gap) {
      const px = x + L() * gap, pz = z + L() * gap, roll = L(), s = 0.9 + L() * 0.35, rot = L() * TAU, twin = L();
      if (roll > 0.55 * Math.min(1, k) || placed.length > 14 || !roomy(px, pz)) continue;
      if (kind === 'palm' && Wd(px, pz) > 30) continue;
      placed.push([px, pz]);
      const one = (tx, tz, sc) => { S.items.push({ kind, x: tx, y: F.height(tx, tz), z: tz, s: sc, r: rot + tx, variant: Math.floor(roll * 97) % 2 }); ctx.A.circ(tx, tz, 0.45, 6); own.add(tx, tz, 2); };
      one(px, pz, s);
      if (kind === 'palm' && twin < 0.5) { const tx = px + Math.cos(rot) * 2.2, tz = pz + Math.sin(rot) * 2.2; if (roomy(tx, tz)) one(tx, tz, s * 0.8); }
    }
  }

  // ---------- trail mouths ----------
  const screen = Dr.screen || (Dr.kopje ? ['scrub', 'drygrass'] : T.volcanic ? ['emberbush', 'ashgrass'] : bushes[0] === 'rock' ? ['bush', 'fern'] : [bushes.find((b) => b !== 'rock') || 'bush', under.find((u) => /fern|grass|monstera/.test(u)) || 'fern']);
  for (const t of D.trails) {
    if (t.dress === false) continue;
    const line = walkLine(t.pts, 1, t.w); if (line.length < 4) continue;
    const hid = t.kind === 'hidden';
    const mouths = [];
    for (const dir of [1, -1]) {
      const L = dir > 0 ? line : [...line].reverse();
      if (S.main(L[0].x, L[0].z) > 2) continue;
      const i = L.findIndex((p) => S.main(p.x, p.z) > 0.5);
      if (i > 0) mouths.push({ L, i });
    }
    for (const { L, i } of mouths) {
      const p = L[i], a = L[Math.min(L.length - 1, i + 3)], l = Math.hypot(a.x - p.x, a.z - p.z) || 1, dx = (a.x - p.x) / l, dz = (a.z - p.z) / l;
      const at = (f, o) => [p.x + dx * f - dz * o, p.z + dz * f + dx * o];
      const put = (kind, f, o, s, opt) => { const [x, z] = at(f, o); if (dry(x, z, 0.3) && offDeck(x, z) && ctx.free(x, z, 0.5) && keep.free(x, z, 0.5)) return add(kind, x, z, s, opt); };
      if (hid) {
        // a curtain of growth across the opening, with one small hint
        for (const sd of [-1, 1]) {
          for (let j = 0; j < 4; j++) put(screen[0], 0.5 + j * 1.3 + R() * 0.5, sd * (p.w + 0.5 - (j === 1 ? 0.9 : 0) + R() * 0.4), 1.1 + R() * 0.5, { space: 0.8 });
          for (let j = 0; j < 5; j++) put(screen[1], -0.5 + R() * 4, sd * (p.w * (0.25 + R() * 0.8)), 1.1 + R() * 0.6);
          const kind = treeAt(...at(3, sd * (p.w + 3)));
          const [tx, tz] = at(2.5 + R() * 2, sd * (p.w + 2.2));
          if (E(tx, tz) > 1.5 && dry(tx, tz, 2) && free(tx, tz, 1.2)) add(size(kind).radius > 6 ? trees.find((c) => size(c).radius < 6) || kind : kind, tx, tz, 0.9 + R() * 0.3, { space: 2 });
        }
        for (let j = 0; j < 4; j++) put(screen[1], 1 + R() * 2.5, (R() - 0.5) * p.w, 0.9 + R() * 0.4);
        const hint = T.name === 'dusk' || T.name === 'forest' ? 'glowshroom' : bloom > 0.2 ? 'flowers' : 'flagstones';
        put(hint, -0.8, p.w * 0.55, 1.2, { tint: flowers[0] });
        put(hint, 3.5, -p.w * 0.4, 1.1, { tint: flowers[0] });
      } else {
        // frame the way in
        for (const sd of [-1, 1]) {
          put(sd > 0 ? 'rock' : pick(bushes), 1.2, sd * (p.w + 0.9), 1.1 + R() * 0.3, { space: 1 });
          put(pick(under), 0.2, sd * (p.w + 0.2), 1 + R() * 0.3);
          if (bloom > 0.3) put('flowers', -0.6, sd * (p.w - 0.3), 1);
        }
      }
    }
    // along the trail
    for (let i = 0; i < line.length; i += hid ? 2 : 3) {
      const p = line[i];
      if (S.main(p.x, p.z) < 1) continue;
      for (const sd of [-1, 1]) {
        const at = (o) => [p.x + p.nx * sd * (p.w + o) + (R() - 0.5), p.z + p.nz * sd * (p.w + o) + (R() - 0.5)];
        let [x, z] = at(hid ? 0.7 : 1.1);
        if (R() < (hid ? 0.75 : 0.5) * Math.min(1, k) && E(x, z) > 0.2 && dry(x, z, 1) && free(x, z, 0.7) && S.slope(x, z) < 1) {
          if (R() < 0.6) add(pick(bushes), x, z, 0.8 + R() * 0.5, { space: 0.9 }); else add(pick(under), x, z, 0.8 + R() * 0.5, { space: 0.6 });
        }
        [x, z] = at(2.8 + R() * 3);
        if (R() < (hid ? 0.55 : 0.35) * Math.min(1.2, (T.woods + 0.3) * k)) { const kind = treeAt(x, z); if (treeOk(x, z, kind) || (E(x, z) > 2.2 && size(kind).radius < 6 && dry(x, z, 3) && S.slope(x, z) < 0.9)) plantTree(kind, x, z, 0.85 + R() * 0.4, 0.85); }
      }
      if (hid && i % 6 === 0 && R() < 0.5) { const o = (R() - 0.5) * p.w * 1.2, x = p.x + p.nx * o, z = p.z + p.nz * o; if (lawn(x, z) && free(x, z, 0.4)) low(pick(verge), x, z, 0.8 + R() * 0.3); }
    }
    // something to find at the end
    const end = D.places.find((pl) => pl.id === t.id);
    if (end && t.kind !== 'loop') {
      const [ex, ez] = end.at, r = end.r;
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * TAU + R() * 0.3, [x, z] = snap(E, ex + Math.cos(a) * r, ez + Math.sin(a) * r, 0.9);
        if (Math.hypot(x - ex, z - ez) > r + 6 || !dry(x, z, 1) || !free(x, z, 0.8)) continue;
        add(i % 3 ? pick(bushes) : props[0] && size(props[0]).height < 3 ? pick(props) : 'rock', x, z, 0.9 + R() * 0.4, { space: 1 });
        const [fx, fz] = snap(E, x, z, -0.6);
        if (hid && lawn(fx, fz) && free(fx, fz, 0.4)) low(bloom > 0.2 ? 'flowers' : pick(verge), fx, fz, 1 + R() * 0.3);
      }
    }
  }

  // ---------- landmarks ----------
  const rocks = T.rocks ?? 0.5, crags = rocks > 0 ? (Dr.crags ?? (rocks > 1 ? 1 : 0.35)) * k : 0;
  // small round cut-outs in the wild read as outcrops
  if (!Dr.hedge && rocks > 0) for (const h of S.holes) {
    const c = h.src.disc; if (!c || c[2] > 6 || !ctx.free(c[0], c[1], c[2] * 0.5) || !dry(c[0], c[1], 1)) continue;
    add('boulder', c[0], c[1], clamp(c[2] / 1.9, 0.6, 2.4), { space: c[2] });
    for (let i = 0; i < 4; i++) { const a = i * 1.57 + R(); add(i % 2 ? 'rock' : pick(bushes), c[0] + Math.cos(a) * c[2] * 0.8, c[1] + Math.sin(a) * c[2] * 0.8, 0.8 + R() * 0.4); }
  }
  if (Dr.hero && T.woods > 0) {
    let n = Math.round(clamp(area / 30000, 1, 4) * Math.min(1, k));
    each(400, (x, z) => { if (n <= 0) return; const e = E(x, z); if (e < 7 || e > 18 || !treeOk(x, z, Dr.hero) || S.slope(x, z) > 0.5 || !free(x, z, 7)) return; add(Dr.hero, x, z, size(Dr.hero).height > 14 ? 0.9 : 1.5 + R() * 0.3, { space: 6 }); n--; });
  }
  if (Dr.kopje) each(Math.round((area / 5000) * k), (x, z) => { const e = E(x, z); if (e > 9 && e < 60 && dry(x, z, 6) && free(x, z, 6)) { add('kopje', x, z, 0.9 + R() * 0.8, { space: 6 }); for (let i = 0; i < 4; i++) { const a = R() * TAU; add('scrub', x + Math.cos(a) * 5, z + Math.sin(a) * 5, 1 + R() * 0.5); } } });
  // crags set into steep ground
  each(Math.round((area / 700) * crags), (x, z) => {
    const e = E(x, z); if (e < 6 || e > 55 || !dry(x, z, 1)) return;
    const sl = S.slope(x, z); if (sl < 0.7 || !free(x, z, 4)) return;
    const [gx, gz] = grad(F.height, x, z), s = 0.8 + R() * 0.6;
    if (R() < 0.7) add('cliff', x, z, s, { r: facing(gx, gz), y: F.height(x - gx * 2, z - gz * 2) - 0.5, space: 4.5 * s });
    else if (e > 12) add('spire', x, z, s, { space: 3 });
  });
  each(Math.round((area / 900) * rocks * k), (x, z) => {
    const e = E(x, z); if (e < 4 || e > 45 || !dry(x, z, -1) || !free(x, z, 3) || !offDeck(x, z, 3)) return;
    const s = 0.7 + R() * 1.1; add(T.volcanic && R() < 0.4 ? 'basalt' : 'boulder', x, z, s, { space: 2.5 * s, variant: Math.floor(R() * 3) });
    for (let i = 0; i < 3; i++) { const a = R() * TAU, d = 2.2 * s + R(); add(i ? 'rock' : pick(under), x + Math.cos(a) * d, z + Math.sin(a) * d, 0.6 + R() * 0.6); }
  });

  // ---------- woods ----------
  const dens = (T.woods || 0) * k;
  if (dens > 0) {
    const reach = Math.min(80, S.M + 10);
    // the front row that frames walkable ground
    cells(4.5 / Math.sqrt(Math.min(1.3, dens + 0.25)), (x, z) => {
      const e = E(x, z); if (e < 1 || e > 12) return;
      if (woods(x, z) < glade - 0.12) return;
      const kind = treeAt(x, z), [tx, tz] = snap(E, x, z, Math.max(2.6, size(kind).radius * 0.7) + R() * 5);
      if (inBox(tx, tz) && treeOk(tx, tz, kind)) plantTree(kind, tx, tz, 0.85 + R() * 0.45);
    });
    if (Dr.grove) {
      each(Math.round((area / 500) * dens), (x, z) => {
        const e = E(x, z); if (e < 4 || e > reach) return;
        const kind = pick(trees), n = kind === 'baobab' ? 1 : 1 + Math.floor(R() * 4);
        for (let i = 0; i < n; i++) { const a = R() * TAU, d = i ? 5 + R() * 6 : 0, tx = x + Math.cos(a) * d, tz = z + Math.sin(a) * d; if (inBox(tx, tz) && treeOk(tx, tz, kind)) plantTree(kind, tx, tz, 0.8 + R() * 0.5); }
      });
    } else cells(3.6 / Math.sqrt(clamp(dens, 0.3, 1.6)), (x, z) => {
      if (!inBox(x, z)) return;
      const e = E(x, z); if (e < 5 || e > reach) return;
      const w = woods(x, z) + sm(10, 50, e) * 0.08;
      if (w < glade && R() > 0.06) return;
      if (e > 40 && R() < sm(40, 80, e) * 0.5) return;
      const kind = treeAt(x, z);
      if (treeOk(x, z, kind)) plantTree(kind, x, z, 0.85 + R() * 0.55 + sm(10, 50, e) * 0.2);
    });
    // palms along beaches
    if (Dr.shore?.includes('palm') && S.anySea) cells(7, (x, z) => {
      const wd = Wd(x, z); if (wd < 3 || wd > 16 || S.sea(x, z) < 0.5 || R() > 0.6 * Math.min(1, k + 0.2)) return;
      if (treeOk(x, z, 'palm')) plantTree('palm', x, z, 0.85 + R() * 0.45);
    });
  }

  // ---------- the rim of walkable ground ----------
  cells(2.6 / Math.sqrt(q * Math.min(1.5, k)), (x, z) => {
    const e = E(x, z); if (e < -1 || e > 5) return;
    const clump = N(1, x, z + 900, 12);
    if (Dr.hedge) {
      if (clump > 0.42) { const [hx, hz] = snap(E, x, z, 1.2); if (dry(hx, hz, 1.5) && offDeck(hx, hz) && free(hx, hz, 1.1) && S.slope(hx, hz) < 0.5) { const [gx, gz] = grad(E, hx, hz); add('hedge', hx, hz, 1, { r: facing(gx, gz), space: 1.2 }); } return; }
    }
    if (R() > 0.25 + clump * 0.9) return;
    const [bx, bz] = snap(E, x, z, 0.8 + R() * 3.5);
    if (!dry(bx, bz, 1.2) || !offDeck(bx, bz) || S.slope(bx, bz) > 1.1 || S.road(bx, bz) < 0.8) return;
    const r = R();
    if (r < 0.5) { if (free(bx, bz, 0.9)) add(species(bushes, bx, bz), bx, bz, 0.75 + R() * 0.7, { space: 1 }); }
    else if (r < 0.58) { if (free(bx, bz, 0.8)) add('rock', bx, bz, 0.6 + R() * 0.8, { space: 0.8 }); }
    else if (r < 0.62 && props.length) { const kind = pick(props); if (free(bx, bz, 1.8)) add(kind, bx, bz, 0.8 + R() * 0.4, { space: 2 }); }
    else if (free(bx, bz, 0.4)) for (let i = 0; i < 3; i++) { const ux = bx + (R() - 0.5) * 2.5, uz = bz + (R() - 0.5) * 2.5; if (E(ux, uz) > -0.8) (E(ux, uz) < 0.3 ? low : add)(pick(under), ux, uz, 0.8 + R() * 0.6); }
  });
  // undergrowth beneath the trees
  each(Math.round((area / 60) * k * q), (x, z) => {
    const e = E(x, z); if (e < 5 || e > 28 || !dry(x, z, 1.5) || F.mask('rock', x, z) > 0.5 || !free(x, z, 0.6)) return;
    const r = R();
    if (r < 0.04 && props.length) add(pick(props), x, z, 0.9 + R() * 0.4, { space: 2 });
    else add(r < 0.4 ? pick(bushes) : pick(under), x, z, 0.9 + R() * 0.7, { space: 0.7 });
  });

  // ---------- verges along roads ----------
  for (const s of D.roadSet.shapes) {
    if (s.cut || !s.pts || s.src.dress === false) continue;
    const line = walkLine(s.pts, 2.2 / Math.sqrt(q), s.src.w ?? 2);
    for (const p of line) for (const sd of [-1, 1]) {
      const run = N(0, p.x + sd * 40, p.z, 14);
      if (R() > sm(0.38, 0.7, run) * 0.8 * Math.min(1, k)) continue;
      const o = p.w + 0.35 + R() * R() * 1.6, x = p.x + p.nx * sd * o, z = p.z + p.nz * sd * o;
      if (S.road(x, z) < 0.15 || !dry(x, z, 1) || !offDeck(x, z) || F.mask('tall', x, z) > 0.05 || F.mask('pave', x, z) > 0.1 || !free(x, z, 0.3)) continue;
      const kind = species(verge, x, z);
      low(kind, x, z, (kind === 'fern' ? 0.6 : 0.75) + R() * 0.45);
      if (R() < 0.4) low(kind, x + p.dx * 0.7 + p.nx * sd * 0.3, z + p.dz * 0.7 + p.nz * sd * 0.3, 0.6 + R() * 0.4);
    }
  }
  // drifts of flowers and tufts in the open
  each(Math.round((area / 9) * k * q), (x, z) => {
    if (E(x, z) > -1.2) return;
    const f = N(1, x - 100, z + 400, 16);
    if (f > 0.84 - bloom * 0.14 && bloom > 0 && R() < 0.6) { if (lawn(x, z) && free(x, z, 0.5) && offDeck(x, z)) add('flowers', x, z, 0.8 + R() * 0.5, { space: 0.5 }); }
    else if (R() < 0.12 * (Dr.tufts || 1) && lawn(x, z) && free(x, z, 0.5)) low(verge.find((v) => /tuft|grass/.test(v)) || 'tuft', x, z, 0.7 + R() * 0.5);
  });
  // soften the rims of tall grass
  for (const g of D.patches) for (let i = 0; i < g.r * 1.5 * q; i++) {
    const a = R() * TAU, d = g.r + 0.8 + R() * 1.2, x = g.x + Math.cos(a) * d, z = g.z + Math.sin(a) * d;
    if (lawn(x, z) && free(x, z, 0.3)) low(verge.find((v) => /tuft|grass/.test(v)) || 'tuft', x, z, 1 + R() * 0.5);
  }

  // ---------- shores ----------
  if (wet) {
    const reeds = Dr.reeds ?? 1, lily = Dr.lily || 0, sand = Dr.sand || ['dunegrass', 'pebbles'];
    cells(2.4 / Math.sqrt(q * Math.min(1.5, k)), (x, z) => {
      const wd = Wd(x, z); if (wd < -8 || wd > 10 || !inBox(x, z) || E(x, z) > 45) return;
      const sea = S.sea(x, z) > 0.5, patchy = N(0, x + 200, z - 600, 14), inside = E(x, z) < 0.5;
      if (!offDeck(x, z, 1.5) || S.road(x, z) < 0.5) return;
      if (sea) {
        if (wd > 1 && wd < 9 && F.mask('sand', x, z) > 0.4 && free(x, z, 0.5)) {
          const kind = pick(sand);
          if (kind === 'shells' || kind === 'pebbles') { if (wd < 5 && R() < 0.3) add(kind, x, z, 1 + R() * 0.5); }
          else if (wd > 4 && patchy > 0.5 && R() < 0.6) add(kind, x, z, 0.8 + R() * 0.7);
        } else if (wd > -3 && wd < 2 && !inside && patchy > 0.62 && free(x, z, 1.5)) add(R() < 0.3 ? 'boulder' : 'rock', x, z, 0.7 + R() * 0.8, { space: 1.5 });
        else if (!inside && wd > 2 && wd < 8 && R() < 0.04 && free(x, z, 2)) add('driftwood', x, z, 1, { space: 2 });
        return;
      }
      if (wd < -1.8) {
        if (lily && wd > -7 && patchy > 0.55 && R() < 0.35 * lily && D.surfSet.d(x, z, 3) > 2 && free(x, z, 1)) add('lily', x, z, 1 + R() * 0.6, { y: ctx.WATER_Y, space: 1 });
        return;
      }
      if (wd < 1.5) {
        if (patchy > 0.62 - reeds * 0.15 && R() < 0.7) { const [rx, rz] = snap(Wd, x, z, -0.6 + R() * 1.2); if (free(rx, rz, 0.5) && offDeck(rx, rz, 1.5) && D.surfSet.d(rx, rz, 2) > 0) add('reeds', rx, rz, 0.7 + R() * 0.6, { space: 0.5 }); }
        else if (patchy < 0.4 && R() < 0.5 && free(x, z, 0.6)) { if (inside || wd > 0.5) add(R() < 0.6 ? 'pebbles' : 'rock', x, z, inside ? 0.5 + R() * 0.3 : 0.6 + R() * 0.8, { space: 0.6 }); else add('rock', x, z, 0.8 + R(), { space: 0.8 }); }
        return;
      }
      if (wd < 5 && R() < 0.3 && free(x, z, 0.5) && F.mask('tall', x, z) < 0.1) (inside ? low : add)(R() < 0.3 * bloom ? 'flowers' : pick(under), x, z, 0.8 + R() * 0.5);
    });
    // stacks standing in the sea
    if (Dr.stacks && S.anySea && rocks > 0) each(Math.round((area / 2500) * Dr.stacks * k), (x, z) => {
      const wd = Wd(x, z); if (wd > -10 || wd < -45 || S.sea(x, z) < 0.5 || D.surfSet.d(x, z, 12) < 10 || !offDeck(x, z, 6) || !free(x, z, 8)) return;
      const s = 1 + R() * 1.2; add(T.volcanic && R() < 0.5 ? 'basalt' : 'spire', x, z, s, { y: Math.max(F.height(x, z), ctx.WATER_Y - 2.5), space: 8, variant: Math.floor(R() * 2) });
      for (let i = 0; i < 3; i++) { const a = R() * TAU; add('boulder', x + Math.cos(a) * 4 * s, z + Math.sin(a) * 4 * s, 1 + R(), { y: ctx.WATER_Y - 0.8 }); }
    });
  }
}
