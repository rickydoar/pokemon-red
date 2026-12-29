import * as THREE from 'three';
import { rng, clamp, lerp, smooth } from '../../../core.js';
import { QUALITY } from '../../shared.js';
import * as EXTRA from '../../nature/extra.js';
import { makeSmoke } from '../../town/mat.js';
import { SPOTS, makeTrail, makeLightMap, patchy } from './forest/layout.js';
import { makeMaterials } from './forest/mats.js';
import { makeChunks, templates, clump, curtain, bough, arch, pod, finishChunks } from './forest/grove.js';
import { floorTemplates } from './forest/floor.js';
import { makeFx } from './forest/fx.js';
import { makeWorks, buildGate, buildCamp, trailLantern } from './forest/props.js';
import { V, TAU, lin } from './forest/geo.js';

// Dressing for the forest region (Viridian Forest). See ../index.js for the context passed in.

export function build(ctx) {
  const { F, G, area } = ctx;
  const zone = G.ZONE.forest, trail = makeTrail(zone.pts);
  // Separate streams: placement of solid things never depends on quality.
  const R = rng(2024), D = rng(777), Q = clamp(QUALITY.k, 0.4, 1.4);
  const spots = Object.values(SPOTS);
  const spotD = (x, z) => { let d = 1e9; for (const [a, b] of spots) d = Math.min(d, Math.hypot(a - x, b - z)); return d; };
  const clear = (x, z, r) => G.clear(x, z, r) && spotD(x, z) > r + 2.5;
  const kinds = EXTRA.EXTRA_KINDS || {};
  const has = (k) => !!kinds[k];
  /** Scale that brings a shared kind to roughly `h` meters tall. */
  const fit = (k, h, fb) => { const K = kinds[k]; return K && K.h > 0 ? clamp(h / K.h, 0.5, 2.2) : fb; };

  const glows = [], smoke = [], fires = [], flies = [], pools = [], glades = [];
  const root = new THREE.Group(); root.name = 'forest-grove';

  // ---------- landmarks ----------
  const gate = G.GATES.find((g) => /forest/i.test(g.text)) || G.GATES[1];
  const camp = { x: -17.5, z: -115.5, ry: 0.25 };
  const fall = G.FALLS.forest, pond = G.LAKES.reduce((b, l) => (Math.hypot(l[0] + 2, l[1] + 128) < Math.hypot(b[0] + 2, b[1] + 128) ? l : b));
  // keep the view from the western bend to the waterfall open
  const vista = (x, z, m = 0) => G.segDist(x, z, [-30, -106], [fall.x + fall.dx * 6, fall.z + fall.dz * 6]) < 7 + m;

  // ---------- sunlight ----------
  const pool = (x, z, r, k = 1) => pools.push({ x, z, y: Math.max(F.height(x, z), G.WATER_Y), r, k });
  const plan = [[16, 1, 2.4], [27, -2, 3.2], [38, 3, 1.8], [52, -1, 2.2], [60, 2, 3.0], [78, 0, 2.4], [92, 1, 3.0], [104, -2, 2.0], [118, 1, 2.6], [128, 4, 1.8], [140, -1, 3.0], [153, 2, 2.2], [166, -1, 2.4]];
  for (const [s, o, r] of plan) { const p = trail.at(s, o); pool(p.x, p.z, r); }
  pool(camp.x + 0.5, camp.z + 0.5, 3.6, 0.8);
  pool(pond[0], pond[1], 5, 0.8);
  for (const [s, o] of [[22, 9], [45, -10], [70, -9], [100, 9], [135, -9], [158, -9]]) { const p = trail.at(s, o); pool(p.x, p.z, 1.6, 0.8); }
  glades.push({ x: fall.x + fall.dx * 10, z: fall.z + fall.dz * 10, r: 14 });
  const light = makeLightMap(G, trail, pools, glades);
  const M = makeMaterials(light.uniforms);
  const chunks = makeChunks(40);
  const works = makeWorks(ctx, M, glows, smoke, clear);

  buildGate(works, ctx, gate);
  ctx.take(gate.x, gate.z, 8);
  // keep the northern exit gate's ground free for whoever dresses it
  for (const g of G.GATES) if (g !== gate && Math.hypot(g.x, g.z + 100) < 90) ctx.take(g.x, g.z, 8);
  buildCamp(works, camp.x, camp.z, camp.ry, fires);
  ctx.site.chunk(camp.x, F.height(camp.x, camp.z), camp.z, camp.ry, (C) => C.mow(0, 0, 3.6, 3.0, 0, 0.1));

  // ---------- root arches ----------
  const arches = [];
  for (const s0 of [11, 47, 74, 112, 162]) {
    let done = false;
    for (let i = 0; i < 24 && !done; i++) {
      const s = s0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2), half = 5.6;
      const f = trail.at(s), a = trail.at(s, -half), b = trail.at(s, half);
      if (![a, b].every((p) => clear(p.x, p.z, 1.3) && ctx.free(p.x, p.z, 2))) continue;
      const feet = arch(chunks.get(f.x, f.z), R, f, F, half, 7.2, glows);
      for (const p of feet) { area.circ(p.x, p.z, 1.2, 6); ctx.take(p.x, p.z, 2.6); }
      arches.push({ ...f, s }); done = true;
    }
  }

  // ---------- trail lanterns ----------
  for (const [s, sd] of [[20, -1], [42, 1], [66, 1], [84, 1], [106, 1], [124, -1], [150, -1], [170, 1]]) {
    for (let i = 0; i < 10; i++) {
      const p = trail.at(s + i, sd * 3.4);
      if (!clear(p.x, p.z, 0.3) || !ctx.free(p.x, p.z, 1.5)) continue;
      // arm (+X) points at the trail
      trailLantern(works, p.x, p.z, Math.atan2(p.dx * sd, p.dz * sd)); break;
    }
  }

  // ---------- giants ----------
  const T = templates(), giants = [];
  const giant = (x, z, s, reach) => {
    const t = T[giants.length % T.length], y = F.height(x, z) - 0.2, ry = R() * TAU, C = chunks.get(x, z);
    C.S.stamp(t.near.S, x, y, z, ry, s); C.L.stamp(t.near.L, x, y, z, ry, s);
    C.s.stamp(t.far.S, x, y, z, ry, s); C.l.stamp(t.far.L, x, y, z, ry, s);
    const r = t.near.r * s;
    ctx.take(x, z, r + 3.5);
    if (G.edgeDist(x, z) < 4) area.circ(x, z, r * 1.25, 6);
    giants.push({ x, z, r, y });
    if (reach) {
      const n = trail.near(x, z), to = trail.at(n.s + (R() - 0.5) * 6, -Math.sign(n.off) * 1.5);
      bough(C, R, V(x, y + 8 * s, z), V(to.x, F.height(to.x, to.z) + 10.5, to.z), 0.6 * s, 1 + (giants.length % 3));
    }
  };
  const okGiant = (x, z, s) => ctx.owns(x, z) && clear(x, z, 3.2 * s) && G.waterDist(x, z) > 4 && F.mask('rock', x, z) < 0.3 && ctx.free(x, z, 4.5) && !vista(x, z, 1) && G.pathDist(x, z) > 5;
  let side = 1;
  for (let s = 10; s < trail.len - 8; s += 6.5) {
    side = -side;
    for (let i = 0; i < 14; i++) {
      const sc = 0.9 + R() * 0.3, p = trail.at(s + (R() - 0.5) * 4, side * (9.5 + i * 0.5 + R() * 1.5));
      if (okGiant(p.x, p.z, sc)) { giant(p.x, p.z, sc, true); break; }
    }
  }
  for (let i = 0; i < 500; i++) {
    const x = -75 + R() * 150, z = -165 + R() * 115, e = G.edgeDist(x, z), sc = 0.9 + R() * 0.45;
    if (e < 2 || e > 24 || light.enc(x, z) < 0.5) continue;
    if (okGiant(x, z, sc) && ctx.free(x, z, 7)) giant(x, z, sc, false);
  }

  // ---------- canopy roof over the trail ----------
  const step = 5.2 / Math.sqrt(clamp(Q, 0.6, 1.2));
  for (let s = 8; s < trail.len - 10; s += step) for (let o = -15; o <= 15; o += step) {
    const p = trail.at(s + (D() - 0.5) * 3, o + (D() - 0.5) * 3, 6), n = trail.near(p.x, p.z);
    if (Math.abs(n.s - s) > 8 || vista(p.x, p.z, -2)) continue;
    const C = chunks.get(p.x, p.z), v = patchy(p.x, p.z, 0.06);
    const y = F.height(p.x, p.z) * 0.5 + 12.2 - smooth(4, 16, n.d) * 1.8 + (v - 0.5) * 5;
    const pal = v < 0.45 ? 2 : v < 0.55 ? 1 : 3, r = step * 0.72, c = V(p.x, y, p.z);
    C.L.pal = C.l.pal = pal;
    clump(C.L, D, c, r, 1.9, { size: 2.6, density: 0.8, sw: 0.16, up: 0.25 });
    clump(C.l, D, c, r * 1.05, 2.0, { size: 3, density: 0.8, sw: 0.16, far: true, up: 0.25 });
    if (D() < 0.16 && n.d > 4) curtain(C.L, D, p.x, y - 1.2, p.z, 2.6, 2.5 + D() * 1.5, D() * 3);
    else if (D() < 0.05) pod(C.S, V(p.x, y - 1.3, p.z), 2 + D() * 2, glows, D() < 0.5 ? 0x7af0d0 : 0xffd870);
  }

  // ---------- surrounding forest from the shared kinds ----------
  const outer = (x, z) => {
    const e = G.edgeDist(x, z);
    if (e < 3 || e > 75 || !ctx.owns(x, z)) return;
    const h = F.height(x, z);
    if (h < 0 || F.mask('rock', x, z) > 0.3 || G.waterDist(x, z) < 4 || F.mask('extra', x, z) > 0 || vista(x, z)) return;
    const r = D(), aut = F.mask('autumn', x, z) > 0.5, deep = F.mask('forest', x, z);
    if (deep < 0.4 && patchy(x, z, 0.05) < 0.4) return;
    let kind, s;
    if (aut) { kind = r < 0.5 ? 'autumn' : r < 0.7 ? 'maple' : 'pine'; s = 1 + D() * 0.6; }
    else if (deep > 0.5 && e < 40 && r < 0.3) { kind = 'ancient'; s = fit(kind, 18 + D() * 6, 1.7 + D() * 0.5); }
    else if (deep > 0.5 && r < 0.75) { kind = 'canopy'; s = fit(kind, 13 + D() * 5, 1.4 + D() * 0.5); }
    else { kind = r < 0.9 ? 'pine' : 'tree'; s = 1.1 + D() * 0.7; }
    const K = kinds[kind], sp = K && K.r > 0 ? clamp(K.r * s * 0.6, 2.4, 8) : 2.2 * s;
    if (!ctx.free(x, z, sp)) return;
    ctx.add(kind, x, z, s, { space: sp });
  };
  const [bx0, bz0, bx1, bz1] = ctx.box;
  for (let i = 0, n = Math.round(5200 * clamp(0.5 + 0.5 * Q, 0.7, 1.15)); i < n; i++) outer(bx0 + D() * (bx1 - bx0), bz0 + D() * (bz1 - bz0));

  // ---------- forest floor ----------
  const FT = floorTemplates();
  const stampS = (t, x, z, s = 1, ry = R() * TAU, sink = 0.05) => chunks.get(x, z).P.stamp(t, x, F.height(x, z) - sink, z, ry, s);
  const shroom = (kind, x, z, s = 1) => {
    stampS(FT[kind], x, z, s);
    if (FT.colors[kind]) glows.push({ x, y: F.height(x, z) + 0.4 * s, z, r: 1.3 * s, c: FT.colors[kind], k: 0.35 });
  };
  const okFloor = (x, z, r) => clear(x, z, r) && ctx.free(x, z, r) && F.mask('rock', x, z) < 0.3;

  // giant toadstools as landmarks
  const bigs = [['bigRed', 24, 7], ['bigGlow', 44, -7], ['bigViolet', 80, 7], ['bigRed', 100, -8], ['bigGlow', 120, -7], ['bigViolet', 148, 7], ['bigGlow', 168, -7]];
  for (const [k, s0, o] of bigs) for (let i = 0; i < 16; i++) {
    const p = trail.at(s0 + (i >> 1) * (i & 1 ? 1 : -1), o);
    if (!okFloor(p.x, p.z, 1.3)) continue;
    const sc = 1.2 + R() * 0.5; stampS(FT[k], p.x, p.z, sc);
    area.circ(p.x, p.z, 0.5 * sc); ctx.take(p.x, p.z, 1.8);
    const col = k === 'bigGlow' ? FT.colors.glow : k === 'bigViolet' ? FT.colors.violet : null;
    if (col) { glows.push({ x: p.x, y: F.height(p.x, p.z) + 1.6 * sc, z: p.z, r: 3 * sc, c: col, k: 0.35 }); flies.push({ x: p.x, y: F.height(p.x, p.z), z: p.z, r: 3, n: 8, hue: 1 }); }
    break;
  }

  // fallen logs lying roughly along the trail
  let logs = 0;
  for (let i = 0; i < 400 && logs < 14; i++) {
    const s = 8 + R() * (trail.len - 20), sd = R() < 0.5 ? -1 : 1, p = trail.at(s + 0, sd * (6 + R() * 10)), sc = 0.8 + R() * 0.5;
    const ry = Math.atan2(-p.dz, p.dx) + (R() - 0.5) * 1.2, ax = Math.cos(ry), az = -Math.sin(ry);
    const pts = [-2.6, -1.3, 0, 1.3, 2.6].map((d) => [p.x + ax * d * sc, p.z + az * d * sc]);
    if (!pts.every(([x, z]) => okFloor(x, z, 0.8)) || Math.abs(F.height(...pts[0]) - F.height(...pts[4])) > 1.2) continue;
    const inside = G.edgeDist(p.x, p.z) < 3;
    if (has('log') && logs % 2) {
      const K = kinds.log, k = K.r > 0 ? clamp((2.6 * sc) / K.r, 0.6, 1.8) : 1;
      ctx.add('log', p.x, p.z, k, { r: ry, solid: inside ? clamp(K.r * k * 0.5, 0.5, 1.2) : 0 });
    } else {
      stampS(FT.log[logs % 2], p.x, p.z, sc, ry, 0.15);
      if (inside) area.rect(p.x, p.z, 3 * sc, 0.55 * sc, ry);
    }
    for (const [x, z] of pts) ctx.take(x, z, 1.1);
    logs++;
  }
  let stumps = 0;
  for (let i = 0; i < 300 && stumps < 12; i++) {
    const p = trail.at(6 + R() * (trail.len - 12), (R() < 0.5 ? -1 : 1) * (5 + R() * 9)), sc = 0.8 + R() * 0.5;
    if (!okFloor(p.x, p.z, 1.2)) continue;
    const solid = G.edgeDist(p.x, p.z) < 1 ? 0.75 * sc : 0;
    if (has('stump') && stumps % 2) ctx.add('stump', p.x, p.z, fit('stump', 1.1 * sc, sc), { solid });
    else { stampS(FT.stump, p.x, p.z, sc, R() * TAU, 0.1); if (solid) area.circ(p.x, p.z, solid); }
    ctx.take(p.x, p.z, 1.5); stumps++;
  }

  // mushrooms around trunks and along the way
  const smallOk = (x, z, m = 0.6) => G.pathDist(x, z) > m && G.tallAt(x, z) < 0.02 && G.waterDist(x, z) > 0.5 && spotD(x, z) > 2.2 && Math.hypot(x - camp.x, z - camp.z) > 5.8 && Math.hypot(x - gate.x, z - gate.z) > 7;
  const kindsM = ['red', 'amber', 'glow', 'violet', 'glow'];
  for (const g of giants) for (let i = 0; i < 3; i++) {
    const a = D() * TAU, d = g.r + 1.6 + D() * 1.5, x = g.x + Math.cos(a) * d, z = g.z + Math.sin(a) * d;
    if (smallOk(x, z, 1)) shroom(kindsM[(D() * 5) | 0], x, z, 0.9 + D() * 0.6);
  }
  for (let i = 0, n = 0; i < 600 && n < 60 * Q; i++) {
    const p = trail.at(D() * trail.len, (D() < 0.5 ? -1 : 1) * (3 + D() * 8));
    if (!smallOk(p.x, p.z, 0.8) || !ctx.free(p.x, p.z, 0.4)) continue;
    if (has('mushroom') && n % 2) ctx.add('mushroom', p.x, p.z, fit('mushroom', 0.6, 1) * (0.8 + D() * 0.5), { space: 0.5 });
    else { shroom(kindsM[(D() * 5) | 0], p.x, p.z, 0.8 + D() * 0.6); ctx.take(p.x, p.z, 0.5); }
    n++;
  }

  // flowers in the sun pools
  for (const p of pools) for (let i = 0; i < 6; i++) {
    const a = D() * TAU, d = D() * p.r * 1.1, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
    if (smallOk(x, z, 0.5) && ctx.free(x, z, 0.3)) ctx.add('flowers', x, z, 0.9 + D() * 0.4, { tint: [0, 1, 3, 4, 6][(Math.abs(Math.round(p.x)) + (i % 2)) % 5] });
  }

  // undergrowth
  const near = (n, o0, o1, fn) => { for (let i = 0; i < Math.round(n * Q); i++) { const p = trail.at(D() * trail.len, (D() < 0.5 ? -1 : 1) * lerp(o0, o1, D())); fn(p.x, p.z); } };
  near(900, 3, 16, (x, z) => {
    if (!smallOk(x, z, 1.0) || !ctx.free(x, z, 0.5) || patchy(x, z, 0.12) < 0.4) return;
    const r = D();
    if (r < 0.62) ctx.add('fern', x, z, 0.9 + D() * 0.9, { space: 0.6 });
    else if (r < 0.85) { chunks.get(x, z).F.stamp(FT.broad[(D() * 2) | 0], x, F.height(x, z) - 0.05, z, D() * TAU, 0.8 + D() * 0.7); ctx.take(x, z, 0.7); }
    else if (r < 0.93 && G.pathDist(x, z) > 3) ctx.add('rock', x, z, 0.5 + D() * 0.7, { space: 0.7 });
    else ctx.add('flowers', x, z, 0.8 + D() * 0.4, { tint: D() < 0.5 ? 3 : 0, space: 0.5 });
  });
  // a wall of bushes and fern beds closing the edges
  for (let i = 0; i < 5000 * clamp(Q, 0.6, 1.2); i++) {
    const x = -70 + D() * 140, z = -168 + D() * 120, e = G.edgeDist(x, z);
    if (e < -1.5 || e > 22 || !ctx.owns(x, z) || !smallOk(x, z, 2) || F.mask('rock', x, z) > 0.3 || vista(x, z, -3)) continue;
    const r = D();
    if (r < 0.4 && e > 0 && ctx.free(x, z, 1.3)) ctx.add(F.mask('autumn', x, z) > 0.5 ? 'autumnbush' : 'bush', x, z, 1.1 + D() * 1.1, { space: 1.3 });
    else if (r < 0.47 && e > 2 && ctx.free(x, z, 2.5)) ctx.add('boulder', x, z, 0.6 + D() * 0.7, { space: 2.2 });
    else if (ctx.free(x, z, 1.4) && patchy(x, z) > 0.38) { chunks.get(x, z).F.stamp(FT.bed[i & 1], x, F.height(x, z), z, D() * TAU, 1 + D() * 0.7); ctx.take(x, z, 1.4); }
  }
  // waterside
  for (const [cx, cz, rx, rz] of [pond, G.LAKES.find((l) => Math.hypot(l[0] - fall.x, l[1] - fall.z) < 14) || pond]) {
    for (let i = 0; i < 70; i++) {
      const a = D() * TAU, k = 0.5 + D() * 0.9, x = cx + Math.cos(a) * rx * k, z = cz + Math.sin(a) * rz * k, w = G.waterDist(x, z);
      if (w > -0.8 && w < 1.2 && ctx.free(x, z, 0.6)) ctx.add(D() < 0.7 ? 'reeds' : 'rock', x, z, 0.7 + D() * 0.6, { space: 0.6 });
      else if (w < -1.5 && w > -4 && D() < 0.5) ctx.add('lily', x, z, 0.9 + D() * 0.6, { y: G.WATER_Y });
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + D(), x = cx + Math.cos(a) * (rx + 5), z = cz + Math.sin(a) * (rz + 5);
      if (G.edgeDist(x, z) > 2 && ctx.free(x, z, 3) && !vista(x, z) && F.mask('rock', x, z) < 0.3 && G.waterDist(x, z) > 2) ctx.add('willow', x, z, fit('willow', 11, 1.3), { space: 3 });
    }
  }
  // boulders framing the falls
  for (let i = 0; i < 16; i++) {
    const sd = i % 2 ? 1 : -1, c = sd * (fall.width * 0.8 + 2 + D() * 10), a = 1 + D() * 6, x = fall.x + fall.dx * a - fall.dz * c, z = fall.z + fall.dz * a + fall.dx * c;
    ctx.add('boulder', x, z, 1 + D() * 1.2, { y: Math.min(F.height(x, z), 1.5) - 0.4 });
  }

  // ---------- life ----------
  for (let s = 14; s < trail.len - 12; s += 11) { const p = trail.at(s, (D() < 0.5 ? -1 : 1) * (4 + D() * 6)); flies.push({ x: p.x, y: F.height(p.x, p.z), z: p.z, r: 4, n: 9 }); }
  flies.push({ x: pond[0], y: G.WATER_Y, z: pond[1], r: 8, n: 30 }, { x: camp.x, y: F.height(camp.x, camp.z), z: camp.z, r: 6, n: 10 });

  // ---------- assemble ----------
  const cull = finishChunks(chunks, M, root), cullW = works.finish();
  const fx = makeFx({ F, mapU: light.uniforms, pools, glows, flies, fires });
  const roof = new THREE.Mesh(fx.roofG, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  roof.castShadow = true; roof.customDepthMaterial = M.shade; roof.material.shadowSide = THREE.DoubleSide; roof.frustumCulled = false; roof.matrixAutoUpdate = false; roof.userData.noReflect = true; roof.name = 'forest-shade';
  root.add(works.root, fx.object, roof);
  if (smoke.length) { const sm = makeSmoke(smoke, 7); sm.userData.noReflect = true; root.add(sm); }
  root.userData.forest = { arches, giants: giants.length, camp, pools };
  cull(new THREE.Vector3(0, 3, -100));
  ctx.part({
    object: root,
    update(dt, t, cam) {
      if (!cam) return;
      const p = cam.position, d = Math.hypot(p.x, p.z + 105);
      root.visible = d < 420;
      if (!root.visible) return;
      cull(p); cullW(p);
      fx.update(p, 1 - smooth(110, 140, d));
      roof.visible = d < 200;
    },
  });
}
