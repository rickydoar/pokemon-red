import * as THREE from 'three';
import { rng, clamp, lerp, smooth } from '../../../core.js';
import { QUALITY } from '../../shared.js';
import { NATURE_KINDS } from '../../nature.js';
import { MOODS } from '../mood.js';
import { SPOTS, makeTrail, makeLightMap, patchy, groundDapple, paintGround } from './forest/layout.js';
import { makeMaterials, PAL } from './forest/mats.js';
import { makeChunks, makeInstances } from './forest/batch.js';
import { defineGrove, GIANTS, bough, arch, pod, liana, elder, hollowLog, groundRoots, hang } from './forest/grove.js';
import { defineFloor, CAPS } from './forest/floor.js';
import { makeFx } from './forest/fx.js';
import { makeWorks, gateSeat, buildGate, buildCamp, trailLantern, lookout, shrine } from './forest/props.js';
import { V, TAU, lin } from './forest/geo.js';
import { makeMaze } from '../trails/forest.js';

// Dressing for the forest region (Viridian Forest). See ../index.js for the context passed in.

export function build(ctx) {
  const { F, G, area } = ctx;
  const zone = G.ZONE.forest, trail = makeTrail(zone.pts);
  // Separate streams: placement of solid things never depends on quality.
  const R = rng(2024), D = rng(777), Q = clamp(QUALITY.k, 0.4, 1.4), QD = clamp(0.4 + 0.6 * Q, 0.6, 1.25);
  // geometry draws a quality-dependent number of values, so each piece gets its own stream
  const fork = () => rng(Math.floor(R() * 1e9));
  const pick = (a, r = D) => a[Math.floor(r() * a.length)];
  const spots = Object.values(SPOTS);
  const spotD = (x, z) => { let d = 1e9; for (const [a, b] of spots) d = Math.min(d, Math.hypot(a - x, b - z)); return d; };
  const clear = (x, z, r) => G.clear(x, z, r) && spotD(x, z) > r + 2.5 && !area.blocked(x, z, r);
  const dist = (x, z, o) => Math.hypot(x - o.x, z - o.z);

  const sun = V(...MOODS.forest.sunDir).normalize();

  const glows = [], smoke = [], fires = [], flies = [], pools = [], glades = [];
  const root = new THREE.Group(); root.name = 'forest-grove';

  // ---------- landmarks ----------
  const gate = G.GATES.find((g) => /forest/i.test(g.text)) || G.GATES[1], seat = gateSeat(G, gate);
  const camp = { x: -18, z: -115.8, ry: 0.15 };
  const fall = G.FALLS.forest;
  const nearest = (x, z) => G.LAKES.reduce((b, l) => (Math.hypot(l[0] - x, l[1] - z) < Math.hypot(b[0] - x, b[1] - z) ? l : b));
  const pondL = nearest(-2, -128), pond = { x: pondL[0], z: pondL[1] }, fallL = nearest(fall.x + fall.dx * 10, fall.z + fall.dz * 10);
  const big = { x: 41.5, z: -111 }; big.face = Math.atan2(-111 - big.z, 18 - big.x);
  const heart = { x: big.x + Math.cos(big.face) * 7, z: big.z + Math.sin(big.face) * 7 };
  const look = { x: -38.5, z: -108.5 };
  const vistas = [[[-29, -107], [fall.x + fall.dx * 6, fall.z + fall.dz * 6], 7], [[4, -106], [pond.x, pond.z], 3.5], [[16, -110], [big.x, big.z], 6]];
  const vista = (x, z, m = 0) => vistas.some(([a, b, w]) => G.segDist(x, z, a, b) < w + m);

  // ---------- sunlight ----------
  const pool = (x, z, r, k = 1, o = {}) => { const p = { x, z, y: Math.max(F.height(x, z), G.WATER_Y), r, k, ...o }; pools.push(p); return p; };
  const trailPool = (s, o, r, k = 1, reach = 4) => {
    let best = trail.at(s, o), bv = -1;
    for (let ds = -reach; ds <= reach; ds += 1) for (let d = -2; d <= 2; d += 1) {
      const p = trail.at(s + ds, o + d), v = groundDapple(p.x, F.height(p.x, p.z), p.z, sun) - Math.abs(ds) * 0.01 - Math.abs(d) * 0.01;
      if (v > bv) { bv = v; best = p; }
    }
    return pool(best.x, best.z, r, k);
  };
  for (const [s, o, r] of [[17, 1, 2.6], [30, -2, 3.6], [40, 3, 2.0], [53, -1, 2.4], [61, 2, 3.2], [72, 0, 2.2], [93, 1, 3.4], [103, -2, 2.2], [119, 1, 2.8], [129, 3, 2.2], [140, -1, 3.4], [152, 2, 2.4], [166, -1, 2.6]]) trailPool(s, o, r);
  for (const [s, o] of [[22, 8], [36, -9], [46, 9], [57, -9], [86, 8], [98, 8], [110, 8], [136, -8], [146, 9], [157, -8]]) trailPool(s, o, 1.8, 0.85, 3);
  pool(camp.x + 1, camp.z + 1, 4.2, 0.7);
  pool(pond.x, pond.z, 5.5, 0.9, { top: 18 });
  glades.push({ x: fall.x + fall.dx * 10, z: fall.z + fall.dz * 10, r: 14 });
  const maze = makeMaze(ctx);
  maze.light(pool, glades, sun);
  const light = makeLightMap(G, trail, pools, glades, maze.enc);
  const M = makeMaterials(light.uniforms);
  const chunks = makeChunks(36), I = makeInstances(M, root);
  defineGrove(I); defineFloor(I);
  const works = makeWorks(ctx, M, { glows, smoke, clear, chunks });

  const ao = (x, z, r, k = 0.45) => paintGround(F, x, z, r * 1.8, (i, px, pz, d) => { F.A[i + 3] = Math.min(F.A[i + 3], Math.round(255 * lerp(k, 1, smooth(r * 0.6, r * 1.8, d)))); });
  const dirt = (x, z, r) => paintGround(F, x, z, r + 2, (i, px, pz, d) => { const v = smooth(r + 0.8, r - 0.8, d + (patchy(px, pz, 0.4) - 0.5) * 3); F.A[i] = Math.max(F.A[i], Math.round(255 * v)); F.B[i] = Math.min(F.B[i], Math.round(255 * (1 - v))); });
  const groundN = (x, z, k = 0.6) => V((F.height(x - 1, z) - F.height(x + 1, z)) * k, 2, (F.height(x, z - 1) - F.height(x, z + 1)) * k).normalize();
  const place = (name, x, z, s = 1, o = {}) => I.add(name, x, F.height(x, z) - (o.sink ?? 0.05), z, o.ry ?? D() * TAU, s, o);

  // ---------- built places ----------
  buildGate(works, seat, gate.text);
  ctx.take(seat.x, seat.z, 7);
  for (const g of G.GATES) if (g !== gate && Math.hypot(g.x, g.z + 100) < 90) { ctx.take(g.x, g.z, 9); ctx.take(g.x, g.z - 6, 9); }
  buildCamp(works, camp.x, camp.z, camp.ry, fires);
  dirt(camp.x + 0.8, camp.z + 0.6, 3.4); dirt(camp.x - 2.6, camp.z - 1.2, 2.4); dirt(camp.x + 3.6, camp.z - 1.4, 2);
  { const n = trail.at(trail.near(camp.x, camp.z).s - 1); for (let t = 0.3; t < 1; t += 0.15) dirt(lerp(camp.x, n.x, t), lerp(camp.z, n.z, t), 0.8); }
  const lookRy = Math.atan2(-(fall.x - look.x), -(fall.z - look.z));
  if (clear(look.x, look.z, 2)) { lookout(works, look.x, look.z, lookRy, 'HIDDEN FALLS'); dirt(look.x, look.z, 2.6); }

  const rootOk = (x, z) => G.pathDist(x, z) > 1.2 && G.tallAt(x, z) < 0.05 && spotD(x, z) > 3 && dist(x, z, camp) > 6 && G.waterDist(x, z) > 0.5;

  // ---------- the Elder ----------
  const E = elder(chunks.get(big.x, big.z), fork(), big.x, big.z, F, big.face, glows, rootOk, maze.keep);
  ctx.take(big.x, big.z, 13); ctx.take(heart.x, heart.z, 3.5);
  area.circ(big.x, big.z, E.r * 1.6, 6);
  ao(big.x, big.z, 6);
  flies.push({ x: heart.x, y: F.height(heart.x, heart.z), z: heart.z, r: 5, n: 26, hue: 1 });
  for (const [s, o] of [[122, -2], [134, 0]]) { const t = trail.at(s, o); bough(chunks.get(big.x, big.z), fork(), V(big.x, F.height(big.x, big.z) + 8, big.z), V(t.x, F.height(t.x, t.z) + 10.5, t.z), 1.1, PAL.deep, { col: 0x9a8068, floor: 6.5, bloom: 0xa8d8ff }); }

  // ---------- root arches ----------
  const arches = [];
  const archPlan = [[12, 0xc8a8ff, 0xffd070], [46, 0xffb0d0, 0x60e0d0], [104, 0xa8c8ff, 0x60e0d0], [158, 0xffd890, 0xffc060]];
  for (const [s0, bloom, podc] of archPlan) {
    search: for (let i = 0; i < 24; i++) for (const half of [6.0, 5.4, 6.8]) {
      const s = s0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2), f = trail.at(s), a = trail.at(s, -half), b = trail.at(s, half);
      if (![a, b].every((p) => clear(p.x, p.z, 1.4) && ctx.free(p.x, p.z, 2) && maze.off(p.x, p.z, 1.6))) continue;
      const feet = arch(chunks.get(f.x, f.z), fork(), f, F, half, 7.6, glows, { bloom, pod: podc, ok: rootOk, keep: maze.keep });
      for (const p of feet) { area.circ(p.x, p.z, 1.4, 6); ctx.take(p.x, p.z, 3); ao(p.x, p.z, 2.5); }
      arches.push({ ...f, s }); break search;
    }
  }

  // ---------- set pieces beside the trail ----------
  const find = (s0, o, r, span = 12) => {
    for (let i = 0; i < span * 4; i++) {
      const p = trail.at(s0 + (i % 2 ? 1 : -1) * ((i >> 2) + 1) * (i > 1 ? 1 : 0), o + Math.sign(o) * ((i >> 1) % 2) * 1.5);
      if (clear(p.x, p.z, r) && maze.off(p.x, p.z, r) && ctx.free(p.x, p.z, r + 0.5) && F.mask('rock', p.x, p.z) < 0.3 && !vista(p.x, p.z, -2)) return p;
    }
    return null;
  };
  // hollow giants lying along the trail
  for (const [s0, o] of [[24, 10.5], [88, 10.5], [148, -10.5]]) {
    for (let i = 0; i < 30; i++) {
      const p = trail.at(s0 + (i % 2 ? 1 : -1) * (i >> 1), o), len = 9, r = 1.35, a = Math.atan2(p.dz, p.dx) + (R() - 0.5) * 0.7;
      const pts = [-4, -2, 0, 2, 4].map((d) => [p.x + Math.cos(a) * d, p.z + Math.sin(a) * d]);
      if (!pts.every(([x, z]) => clear(x, z, 1.6) && maze.off(x, z, 1.8) && ctx.free(x, z, 1.6) && !vista(x, z, -2))) continue;
      hollowLog(chunks.get(p.x, p.z), fork(), p.x, p.z, a, len, r, F, glows);
      if (G.edgeDist(p.x, p.z) < 5) area.rect(p.x, p.z, len / 2, r, -a);
      for (const [x, z] of pts) { ctx.take(x, z, 2.2); ao(x, z, 2); }
      break;
    }
  }
  { const p = find(134, -8, 2); if (p) { const c = trail.at(trail.near(p.x, p.z).s); shrine(works, p.x, p.z, Math.atan2(c.x - p.x, c.z - p.z)); flies.push({ x: p.x, y: F.height(p.x, p.z), z: p.z, r: 3, n: 10, hue: 1 }); } }

  // trail lanterns
  for (const [s, sd] of [[20, -1], [40, 1], [74, 1], [98, 1], [134, 1], [150, 1], [168, -1]]) {
    for (let i = 0; i < 10; i++) {
      const p = trail.at(s + i, sd * 3.8);
      if (!clear(p.x, p.z, 0.3) || !maze.off(p.x, p.z, 0.5) || !ctx.free(p.x, p.z, 1.5)) continue;
      trailLantern(works, p.x, p.z, Math.atan2(p.dx * sd, p.dz * sd)); break;
    }
  }

  const mow = (x, z, r) => paintGround(F, x, z, r + 1, (i, px, pz, d) => { F.B[i] = Math.min(F.B[i], Math.round(255 * smooth(r - 1, r + 0.5, d))); });
  maze.build({ I, chunks, glows, flies, fires, works, ao, dirt, mow, place, groundN, rootOk, vista, big });

  // ---------- giants ----------
  const giants = [], hooks = [];
  const giant = (x, z, s, reach) => {
    const g = GIANTS[giants.length % GIANTS.length], y = F.height(x, z) - 0.3, C = chunks.get(x, z), r = g.r * s;
    I.add(g.name, x, y, z, R() * TAU, s);
    groundRoots(C.S, fork(), x, z, r * 1.5, F, { n: 6, len: 3.6 * s, th: 0.42 * s, col: g.col, ok: rootOk, keep: maze.keep });
    ctx.take(x, z, r + 3); ao(x, z, r * 2.2);
    if (G.edgeDist(x, z) < 4) area.circ(x, z, r * 1.45, 6);
    giants.push({ x, z, r, y });
    if (reach) {
      const n = trail.near(x, z), to = trail.at(n.s + (R() - 0.5) * 8, -Math.sign(n.off) * (R() * 3));
      const i = giants.length, bloom = i % 5 === 2 ? 0xc8a8ff : i % 7 === 4 ? 0xffc0dc : null;
      const hs = bough(C, fork(), V(x, y + 6.2 + R(), z), V(to.x, F.height(to.x, to.z) + 9.3 + R(), to.z), 0.62 * s, [PAL.deep, PAL.mid, PAL.warm][i % 3], { col: g.col, floor: 5.6, bloom });
      hs.forEach((h, k) => { if (k < 2 || k === 3) hooks.push(h); });
    }
  };
  const okGiant = (x, z, s) => ctx.owns(x, z) && clear(x, z, 2.6 * s) && maze.off(x, z, 3.4 * s) && !maze.view(x, z, 1) && G.waterDist(x, z) > 4.5 && F.mask('rock', x, z) < 0.3 && ctx.free(x, z, 3.2) && !vista(x, z, 0.5) && G.pathDist(x, z) > 5;
  // a pair framing the gate
  const gl = (lx, lz, y = 0) => { const c = Math.cos(seat.ry), sn = Math.sin(seat.ry); return V(seat.x + lx * c + lz * sn, F.height(seat.x, seat.z) + y, seat.z - lx * sn + lz * c); };
  for (const sd of [-1, 1]) for (let i = 0; i < 16; i++) {
    const p = gl(sd * (10.5 + (i % 4) * 1.2), -3 - (i >> 2) * 2.5);
    if (!clear(p.x, p.z, 3) || !maze.off(p.x, p.z, 3) || !ctx.free(p.x, p.z, 3)) continue;
    giant(p.x, p.z, 1.2, false);
    bough(chunks.get(p.x, p.z), fork(), V(p.x, F.height(p.x, p.z) + 7, p.z), gl(-sd * 1.5, -2.5 + sd, 12.5), 0.7, sd < 0 ? PAL.mid : PAL.warm, { floor: 10.5, bloom: 0xd0b0ff });
    break;
  }
  let side = 1;
  for (let s = 16; s < trail.len - 10; s += 5.5) {
    side = -side;
    for (let i = 0; i < 24; i++) {
      const sc = 0.95 + R() * 0.35, p = trail.at(s + (R() - 0.5) * 6, (i < 16 ? side : -side) * (9 + (i % 16) * 0.6 + R() * 1.5));
      if (okGiant(p.x, p.z, sc)) { giant(p.x, p.z, sc, true); break; }
    }
  }
  // the side trails' trees fill in behind the giants that frame the road
  maze.plant();
  for (let i = 0; i < 600 && giants.length < 34; i++) {
    const x = -65 + R() * 130, z = -160 + R() * 105, e = G.roadDist(x, z), sc = 1 + R() * 0.4;
    if (e > 6 && e < 22 && light.enc(x, z) > 0.6 && okGiant(x, z, sc) && ctx.free(x, z, 7)) giant(x, z, sc, false);
  }
  // lianas slung between neighbouring giants
  for (let i = 0; i < giants.length; i++) for (let j = i + 1; j < giants.length; j++) {
    const a = giants[i], b = giants[j], d = dist(a.x, a.z, b);
    if (d > 22 || d < 8 || R() < 0.6 || maze.inGlade((a.x + b.x) / 2, (a.z + b.z) / 2, 3)) continue;
    const h = 8.5 + R() * 1.5, drop = Math.min(2.6, d * 0.14);
    liana(chunks.get(a.x, a.z), fork(), V(a.x, a.y + h, a.z), V(b.x, b.y + h + (R() - 0.5) * 2, b.z), drop);
  }
  // things hanging from the boughs
  let cocoons = 0;
  hooks.concat(E.hooks).forEach((h, i) => {
    const n = trail.near(h.x, h.z), room = h.y - F.height(h.x, h.z) - (n.d < 5 || !maze.off(h.x, h.z, 1) ? 4.6 : 3.2);
    if (room < 2.2) return;
    if (room > 3.4 && i % 3 === 1 && cocoons < 14) { const k = Math.min(1.15, room / 4.3); I.add(cocoons++ % 2 ? 'cocoon-y' : 'cocoon-g', h.x, h.y, h.z, D() * TAU, 0.9 + D() * 0.2, { sy: k }); }
    else if (i % 4 === 0) pod(chunks.get(h.x, h.z).S, h, Math.min(room - 0.5, 1.5 + D() * 2), glows, n.s > 120 ? 0xffc860 : 0x60e0d0);
  });

  // ---------- canopy roof ----------
  const step = 6.0 / Math.sqrt(clamp(Q, 0.6, 1.2));
  const sunOff = (h) => [(sun.x / sun.y) * h, (sun.z / sun.y) * h];
  for (let gx = -62; gx <= 62; gx += step) for (let gz = -165; gz <= -52; gz += step) {
    const x = gx + (D() - 0.5) * step * 0.7, z = gz + (D() - 0.5) * step * 0.7, n = trail.near(x, z);
    if (n.d > 24 || light.enc(x, z) < 0.35 || dist(x, z, big) < 9) continue;
    if (G.segDist(x, z, vistas[0][0], vistas[0][1]) < 5 || maze.view(x, z, 0)) continue;
    const v = patchy(x, z, 0.06), gy = Math.max(0, F.height(x, z));
    // vaulted: highest over the trail, dipping toward the walls
    const y = gy * 0.6 + 12.3 - smooth(3, 14, Math.min(n.d, maze.near(x, z) + 3)) * 2.2 + (v - 0.5) * 5 + (D() - 0.5) * 1.5;
    const [ox, oz] = sunOff(y);
    if (pools.some((p) => p.r > 3.3 && Math.hypot(x - ox - p.x, z - oz - p.z) < p.r * 0.8)) continue;
    I.add('mass' + (v < 0.46 ? 0 : v < 0.56 ? 1 : 2), x, y, z, D() * TAU, (step / 6.0) * (0.95 + D() * 0.25));
  }
  maze.roof({ I, light, pools, sun, trail, big }, step);
  // lower foliage closing in from the sides
  for (let s = 8; s < trail.len - 8; s += 4.5) for (const sd of [-1, 1]) {
    if (D() < 0.25) continue;
    const p = trail.at(s + D() * 3, sd * (10 + D() * 7));
    if (vista(p.x, p.z, 1) || dist(p.x, p.z, camp) < 7 || dist(p.x, p.z, big) < 8 || trail.near(p.x, p.z).d < 9 || maze.near(p.x, p.z) < 4 || maze.view(p.x, p.z, 1)) continue;
    I.add('mass' + ((D() * 3) | 0), p.x, F.height(p.x, p.z) + 7.2 + D() * 2.5, p.z, D() * TAU, 0.6 + D() * 0.3);
  }

  // ---------- forest floor ----------
  const glowOf = (k) => lin(CAPS[k].rim);
  const shroom = (kind, x, z, s = 1) => {
    if (CAPS[kind].glow) ctx.add('glowshroom', x, z, s, { variant: kind === 'glow' ? 0 : 1 });
    else ctx.add('mushroom', x, z, s * 1.2, { variant: kind === 'red' ? 0 : 1 });
  };
  const okFloor = (x, z, r) => clear(x, z, r) && maze.off(x, z, r) && ctx.free(x, z, r) && F.mask('rock', x, z) < 0.3;

  // landmark fungi
  for (const [k, s0, o] of [['red', 26, -7], ['glow', 52, 8], ['violet', 70, 8], ['glow', 108, -8], ['red', 98, 9], ['violet', 144, 9], ['glow', 163, 8]]) {
    const p = find(s0, o, 1.4, 8); if (!p) continue;
    const sc = 0.9 + R() * 0.4; place('big-' + k, p.x, p.z, sc, { ry: R() * TAU });
    area.circ(p.x, p.z, 0.6 * sc); ctx.take(p.x, p.z, 2); ao(p.x, p.z, 1.5);
    if (k !== 'red') { glows.push({ x: p.x, y: F.height(p.x, p.z) + 2 * sc, z: p.z, r: 3 * sc, c: glowOf(k), k: 0.22 }); flies.push({ x: p.x, y: F.height(p.x, p.z), z: p.z, r: 3, n: 8, hue: 1 }); }
  }
  // fairy ring
  { const p = find(100, 7, 1.8, 14) || find(64, 7, 1.8, 14) || find(160, 7, 1.8, 14); if (p) { for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; shroom(i % 3 ? 'red' : 'amber', p.x + Math.cos(a) * 1.7, p.z + Math.sin(a) * 1.7, 0.7 + D() * 0.3); } place('carpet-w', p.x, p.z, 1.1); ctx.take(p.x, p.z, 2.4); flies.push({ x: p.x, y: F.height(p.x, p.z), z: p.z, r: 2.5, n: 12 }); } }

  let logs = 0;
  for (let i = 0; i < 800 && logs < 16; i++) {
    const p = trail.at(14 + ((logs + R()) / 16) * (trail.len - 30), (R() < 0.5 ? -1 : 1) * (6.5 + R() * 11)), sc = 0.9 + R() * 0.5;
    const ry = Math.atan2(-p.dz, p.dx) + (R() - 0.5) * 1.4, ax = Math.cos(ry), az = -Math.sin(ry);
    const pts = [-2.2, -1.1, 0, 1.1, 2.2].map((d) => [p.x + ax * d * sc, p.z + az * d * sc]);
    if (!ctx.owns(p.x, p.z) || !pts.every(([x, z]) => okFloor(x, z, 0.8)) || Math.abs(F.height(...pts[0]) - F.height(...pts[4])) > 1.2) continue;
    ctx.add('log', p.x, p.z, sc * 1.2, { r: ry });
    if (G.edgeDist(p.x, p.z) < 3) area.rect(p.x, p.z, 2.3 * sc, 0.5 * sc, ry);
    for (const [x, z] of pts) ctx.take(x, z, 1.0);
    logs++;
  }
  let stumps = 0;
  for (let i = 0; i < 400 && stumps < 12; i++) {
    const p = trail.at(14 + ((stumps + R()) / 12) * (trail.len - 30), (R() < 0.5 ? -1 : 1) * (6 + R() * 9)), sc = 0.9 + R() * 0.5;
    if (!okFloor(p.x, p.z, 1) || !ctx.owns(p.x, p.z)) continue;
    ctx.add('stump', p.x, p.z, sc * 1.15, { r: R() * TAU });
    if (G.edgeDist(p.x, p.z) < 1) area.circ(p.x, p.z, 0.55 * sc);
    ctx.take(p.x, p.z, 1.3); stumps++;
  }
  // tree ferns in the understory
  for (let i = 0, n = 0; i < 600 && n < 26; i++) {
    const p = trail.at(10 + R() * (trail.len - 25), (R() < 0.5 ? -1 : 1) * (8 + R() * 10)), sc = 0.8 + R() * 0.5;
    if (!okFloor(p.x, p.z, 1.6) || vista(p.x, p.z, 0)) continue;
    place('treefern', p.x, p.z, sc, { ry: R() * TAU });
    if (G.edgeDist(p.x, p.z) < 1) area.circ(p.x, p.z, 0.3);
    ctx.take(p.x, p.z, 1.8); n++;
  }

  // ---------- surrounding forest from the shared kinds ----------
  ctx.decorate();
  const sideShroom = (kind, x, z, s = 1) => {
    if (CAPS[kind].glow) ctx.add('glowshroom', x, z, s, { variant: kind === 'glow' ? 0 : 1, trail: true });
    else ctx.add('mushroom', x, z, s * 1.2, { variant: kind === 'red' ? 0 : 1, trail: true });
  };
  maze.dress({ place, groundN, shroom: sideShroom, flies, pools, vista, QD, big, camp });
  const tree = (kind, x, z, s) => {
    const r = clamp(NATURE_KINDS[kind].radius * s * 0.55, 2.2, 7);
    if (!ctx.free(x, z, r)) return false;
    ctx.add(kind, x, z, s, { space: r }); return true;
  };
  const wooded = (x, z) => ctx.owns(x, z) && F.height(x, z) > -0.1 && F.mask('rock', x, z) < 0.3 && G.waterDist(x, z) > 4 && F.mask('extra', x, z) <= 0 && !vista(x, z, 1) && !maze.view(x, z, 1) && maze.near(x, z) > 4;
  // inner wall
  for (let i = 0; i < 2600 * QD; i++) {
    const x = -80 + D() * 160, z = -170 + D() * 125, e = G.edgeDist(x, z);
    if (e < 2.5 || e > 30 || !wooded(x, z)) continue;
    const r = D(), aut = F.mask('autumn', x, z);
    if (aut > 0.45) tree(r < 0.6 ? 'autumn' : 'maple', x, z, 1.1 + D() * 0.5);
    else if (r < 0.22 && e > 6 && maze.near(x, z) > 8) tree('ancient', x, z, 0.9 + D() * 0.35);
    else if (r < 0.85) tree('canopy', x, z, 0.9 + D() * 0.45);
    else if (r < 0.93) tree('birch', x, z, 1 + D() * 0.3);
    else tree('pine', x, z, 1.3 + D() * 0.5);
  }
  const [bx0, bz0, bx1, bz1] = ctx.box;
  for (let i = 0; i < 4500 * QD; i++) {
    const x = bx0 + D() * (bx1 - bx0), z = bz0 + D() * (bz1 - bz0), e = G.edgeDist(x, z);
    if (e < 25 || e > 80 || !wooded(x, z)) continue;
    const r = D(), aut = F.mask('autumn', x, z) > 0.5, deep = F.mask('forest', x, z);
    if (deep < 0.4 && patchy(x, z, 0.05) < 0.4) continue;
    if (aut) tree(r < 0.55 ? 'autumn' : r < 0.75 ? 'ginkgo' : 'pine', x, z, 1.1 + D() * 0.6);
    else if (deep > 0.5 && r < 0.7) tree('canopy', x, z, 1 + D() * 0.5);
    else tree(r < 0.88 ? 'pine' : 'tree', x, z, 1.2 + D() * 0.8);
  }

  const smallOk = (x, z, m = 0.6) => G.pathDist(x, z) > m && F.mask('path', x, z) < 0.1 && G.tallAt(x, z) < 0.02 && G.waterDist(x, z) > 0.5 && spotD(x, z) > 2.2 && dist(x, z, camp) > 6.5 && dist(x, z, seat) > 6 && maze.near(x, z) > 0.5;
  const fungi = (x, z) => { const v = patchy(x, z, 0.05), deep = light.enc(x, z) > 0.6; return deep && v > 0.55 && trail.near(x, z).s > 30 ? (v > 0.62 ? 'violet' : 'glow') : D() < 0.5 ? 'red' : 'amber'; };
  for (const g of giants) for (let i = 0; i < 3; i++) {
    const a = D() * TAU, d = g.r * 1.8 + 0.8 + D() * 1.5, x = g.x + Math.cos(a) * d, z = g.z + Math.sin(a) * d;
    if (smallOk(x, z, 1)) { if (i === 2) ctx.add('fern', x, z, 1.4 + D() * 0.6); else shroom(fungi(x, z), x, z, 0.9 + D() * 0.7); }
  }
  for (let i = 0, n = 0; i < 800 && n < 55 * QD; i++) {
    const p = trail.at(8 + D() * (trail.len - 14), (D() < 0.5 ? -1 : 1) * (3.2 + D() * 9));
    if (!smallOk(p.x, p.z, 1) || !ctx.free(p.x, p.z, 0.5)) continue;
    shroom(fungi(p.x, p.z), p.x, p.z, 0.8 + D() * 0.7); ctx.take(p.x, p.z, 0.6); n++;
  }

  // flowers gather in the sun pools
  for (const p of pools) for (let i = 0; i < (p.side ? 0 : 7); i++) {
    const a = D() * TAU, d = D() * p.r * 1.3, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
    if (!smallOk(x, z, 0.6) || !ctx.free(x, z, 0.4)) continue;
    if (i % 3 === 0) place(pick(['bells-b', 'bells-w', 'bells-p']), x, z, 1 + D() * 0.4);
    else if (i % 3 === 1) place(D() < 0.5 ? 'carpet-w' : 'carpet-y', x, z, 1 + D() * 0.4, { n: groundN(x, z, 1), sink: 0 });
    else ctx.add('flowers', x, z, 0.9 + D() * 0.4, { tint: [0, 1, 3, 4, 6][(Math.abs(Math.round(p.x)) + (i % 2)) % 5] });
    ctx.take(x, z, 0.5);
  }

  const along = (n, o0, o1, fn) => { for (let i = 0; i < Math.round(n * QD); i++) { const p = trail.at(D() * trail.len, (D() < 0.5 ? -1 : 1) * lerp(o0, o1, D())); fn(p.x, p.z); } };
  along(1400, 3, 16, (x, z) => {
    if (!smallOk(x, z, 1.0) || !ctx.free(x, z, 0.5)) return;
    const v = patchy(x, z, 0.12), r = D(), pd = G.pathDist(x, z);
    if (v < 0.42) { if (r < 0.2) { place('carpet', x, z, 1 + D() * 0.5, { n: groundN(x, z, 1), sink: 0 }); ctx.take(x, z, 0.8); } return; }
    if (r < 0.5) ctx.add('fern', x, z, 0.9 + D() * 0.9, { space: 0.6 });
    else if (r < 0.72) { place(D() < 0.5 ? 'broad0' : 'broad1', x, z, (pd < 3 ? 0.7 : 0.9) + D() * 0.6); ctx.take(x, z, 0.8); }
    else if (r < 0.8) { place(light.enc(x, z) > 0.8 && v > 0.6 ? 'bells-g' : pick(['bells-b', 'bells-w', 'bells-p']), x, z, 0.9 + D() * 0.5); ctx.take(x, z, 0.6); }
    else if (r < 0.9 && pd > 3) { if (r < 0.86) ctx.add('pebbles', x, z, 1 + D(), { space: 0.8 }); else ctx.add('rock', x, z, 0.5 + D() * 0.7, { space: 0.7 }); }
    else { ctx.add('fern', x, z, 1.3 + D() * 0.6, { space: 0.9 }); }
  });
  // a wall of bushes and fern beds closing the edges
  for (let i = 0; i < 6000 * QD; i++) {
    const x = -72 + D() * 144, z = -168 + D() * 122, e = G.edgeDist(x, z);
    if (e < -1.5 || e > 24 || !ctx.owns(x, z) || !smallOk(x, z, 2) || F.mask('rock', x, z) > 0.3) continue;
    const r = D(), open = vista(x, z, -2) || maze.view(x, z, 0);
    if (!open && r < 0.35 && e > 0 && ctx.free(x, z, 1.3)) ctx.add(F.mask('autumn', x, z) > 0.5 ? 'autumnbush' : 'bush', x, z, 1.1 + D() * 1.2, { space: 1.3 });
    else if (!open && r < 0.41 && e > 2 && ctx.free(x, z, 2.5)) ctx.add('boulder', x, z, 0.6 + D() * 0.8, { space: 2.2 });
    else if (ctx.free(x, z, 1.5) && patchy(x, z) > 0.36) { place(i & 1 ? 'bed0' : 'bed1', x, z, 1 + D() * 0.7, { n: groundN(x, z, 0.8), sink: 0 }); ctx.take(x, z, 1.5); }
  }
  // waterside
  for (const [cx, cz, rx, rz] of [pondL, fallL]) {
    for (let i = 0; i < 90; i++) {
      const a = D() * TAU, k = 0.4 + D(), x = cx + Math.cos(a) * rx * k, z = cz + Math.sin(a) * rz * k, w = G.waterDist(x, z);
      if (w > -0.8 && w < 1.2 && ctx.free(x, z, 0.6)) ctx.add(D() < 0.7 ? 'reeds' : 'rock', x, z, 0.7 + D() * 0.6, { space: 0.6 });
      else if (w < -1.5 && w > -4.5 && D() < 0.6) ctx.add('lily', x, z, 0.9 + D() * 0.7, { y: G.WATER_Y });
      else if (w > 1.2 && w < 3 && D() < 0.3 && ctx.free(x, z, 0.6)) { shroom('glow', x, z, 1 + D() * 0.5); ctx.take(x, z, 0.6); }
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + D(), x = cx + Math.cos(a) * (rx + 5), z = cz + Math.sin(a) * (rz + 5);
      if (G.edgeDist(x, z) > 2 && ctx.free(x, z, 3) && !vista(x, z, 1) && !maze.view(x, z, 1) && F.mask('rock', x, z) < 0.3 && G.waterDist(x, z) > 2) ctx.add('willow', x, z, 1.2 + D() * 0.3, { space: 3 });
    }
  }
  for (let i = 0; i < 16; i++) {
    const sd = i % 2 ? 1 : -1, c = sd * (fall.width * 0.8 + 2 + D() * 10), a = 1 + D() * 6, x = fall.x + fall.dx * a - fall.dz * c, z = fall.z + fall.dz * a + fall.dx * c;
    const sc = 1 + D() * 1.2, h = F.height(x, z);
    if (h < 2.5 && maze.off(x, z, 2.5 * sc + 1)) ctx.add('boulder', x, z, sc, { y: Math.min(h, 1.5) - 0.4 });
  }
  // moss hanging over the falls' shoulders
  for (let i = 0; i < 10; i++) {
    const c = (i % 2 ? 1 : -1) * (fall.width * 0.9 + 1 + D() * 8), x = fall.x - fall.dx * 1 - fall.dz * c, z = fall.z - fall.dz * 1 + fall.dx * c;
    hang(chunks.get(x, z).L, D, V(x + fall.dx * 2.2, F.height(x - fall.dx * 2, z - fall.dz * 2), z + fall.dz * 2.2), 2.5, 3 + D() * 3, 'vine');
  }
  if (F.uniforms?.uFieldA) F.uniforms.uFieldA.value.needsUpdate = true;
  for (const k of ['uFieldB', 'uFieldC']) if (F.uniforms?.[k]) F.uniforms[k].value.needsUpdate = true;

  // ---------- life ----------
  for (let s = 14; s < trail.len - 12; s += 10) { const p = trail.at(s, (D() < 0.5 ? -1 : 1) * (4 + D() * 6)); flies.push({ x: p.x, y: F.height(p.x, p.z), z: p.z, r: 4, n: 9 }); }
  flies.push({ x: pond.x, y: G.WATER_Y, z: pond.z, r: 8, n: 34 }, { x: camp.x, y: F.height(camp.x, camp.z), z: camp.z, r: 6, n: 10 });

  // ---------- assemble ----------
  I.finish();
  const cull = chunks.finish(M, root), cullW = works.finish();
  const fx = makeFx({ F, U2: M.U2, pools, glows, flies, fires, smoke });
  const roof = new THREE.Mesh(fx.roofG, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  roof.castShadow = true; roof.customDepthMaterial = M.shade; roof.material.shadowSide = THREE.DoubleSide; roof.frustumCulled = false; roof.matrixAutoUpdate = false; roof.userData.noReflect = true; roof.name = 'forest-shade';
  root.add(works.root, fx.object, roof);
  root.userData.forest = { arches, giants: giants.length, camp, pools, elder: big, look, maze: maze.stats };
  const update = (dt, t, cam) => {
    if (!cam) return;
    const p = cam.position, d = maze.reach(p.x, p.z);
    root.visible = d < 420;
    if (!root.visible) return;
    M.uCam.value.copy(p);
    cull(p); cullW(p); I.update(cam);
    fx.update(1 - smooth(110, 140, d));
    roof.visible = d < 200;
  };
  cull(V(0, 3, -100));
  // cull against the camera that is actually drawn
  const scene = area.scene, prev = scene.onBeforeRender;
  scene.onBeforeRender = function (r, sc, camera, ...rest) {
    prev.call(this, r, sc, camera, ...rest);
    if (camera && camera.isPerspectiveCamera && !camera.userData.waterReflection && !sc.overrideMaterial && root.parent) update(0, 0, camera);
  };
  ctx.part({ object: root, update });
}
