import * as THREE from 'three';
import { G } from '../../../../../state.js';
import { clamp, fbm } from '../../../../../core.js';
import { QUALITY } from '../../../../../hd/shared.js';
import { mix } from '../../../../../hd/town/kit.js';
import { CaveScene } from '../../../../../hd/cave/scene.js';
import { crystal, stalagmite, boulder, shard } from '../../../../../hd/cave/forms.js';
import * as fx from '../../../../../hd/cave/fx.js';
import { lampPost, tent, supplies } from '../../../../../hd/cave/props.js';
import { stoneRing, giantCap } from '../../../../../hd/cave/relics.js';
import { has } from '../../shared.js';
import { buildShell, buildColumns, pillar, WATER_Y, HUE, PRISM, prism } from '../../scene/cerulean/terrain.js';
import { caveUniforms, adapt, makeWater, makeVein, makeWisps } from '../../scene/cerulean/fx.js';
import * as P from '../../scene/cerulean/props.js';
import { CC1, CC2, CCB1, UPPER } from './layout.js';
import { GATE } from './index.js';
import { makeTerrain } from './scene/terrain.js';
import { stairway, floorInlay, floorTablet, warpGate, well, gauge, tackle } from './scene/props.js';

// Scenery of the added floors of Cerulean Cave, built with the kit of the lowest floor.

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
const hex = (c) => (typeof c === 'number' ? c : new THREE.Color().setRGB(c[0], c[1], c[2]).getHex());
const ENV = {
  '1F': { sunDir: [0.45, 0.8, 0.4], sunColor: 0xc8e4ff, sunPower: 1.6, ambSky: [0.22, 0.3, 0.46], ambGround: [0.1, 0.14, 0.24], zenith: 0x10284a, horizon: 0x2c5a88, background: 0x06101e, fog: 0x0c1a30, fogDensity: 0.012, charFill: [0.5, 0.55, 0.65], bloom: 1.15, vignette: 0.14, grade: 0.8, far: 50 },
  '2F': { sunDir: [0.45, 0.8, 0.4], sunColor: 0xc0ccff, sunPower: 1.5, ambSky: [0.22, 0.25, 0.46], ambGround: [0.12, 0.11, 0.26], zenith: 0x141e4c, horizon: 0x34448c, background: 0x080c22, fog: 0x0e1436, fogDensity: 0.012, charFill: [0.5, 0.5, 0.65], bloom: 1.15, vignette: 0.16, grade: 0.8, far: 50 },
};
const SOLID = { gate: 1.1, journal: 0.7, well: 1.7, gauge: 0.5 };
const SHAFT = [0.15, 1, -0.2];
const awake = () => has(GATE);

/** Props of the Mt. Moon kit stand off the floor here and bring no colliders of their own. */
const loose = (C, fn) => { const A = C.A; C.A = { circ() {}, rect() {}, caveD: () => 9 }; fn(); C.A = A; };

function build(ctx) {
  const { A, D } = ctx, F = UPPER[D.id], S = F.spots;
  for (const [x, z, r] of D.keep || []) ctx.take(x, z, r);
  for (const [x, z, r] of D.roam || []) ctx.take(x, z, r);
  for (const [k, r] of Object.entries(SOLID)) if (S[k]) A.circ(S[k][0], S[k][1], r);
  if (G.noRender) return;

  A.cam = { pitch: 0.88, dist: 16, maxDist: 24, minPitch: 0.4 };
  const T = makeTerrain(D, F), { edge, poolD, height, box } = T, L = T.lake;
  A.scene.remove(A.light.sun);
  const C = new CaveScene(A, { seed: L ? 152 : 151, box: { ...box, y0: -3, h: 16 }, waterY: WATER_Y, env: ENV[F.floor], key: 0.55, rock: L ? 0x64689a : 0x5e7098, lightStep: QUALITY.low ? 2 : 1.5 });
  C.ground = height;
  const R = C.R, r = (a, b) => C.r(a, b);
  const veins = [], clear = [];
  const claim = (x, z, q) => ctx.take(x, z, q), free = (x, z, q) => ctx.free(x, z, q);
  const keep = (x, z, q) => { claim(x, z, q); clear.push([x, z, q]); };
  const [h0, h1, h2] = L ? [HUE.cyan, HUE.azure, HUE.violet] : [HUE.teal, HUE.cyan, HUE.azure];
  const hue = (x, z) => { const k = clamp(T.along(z) + (fbm(x * 0.07, z * 0.07, 2) - 0.5) * 1.2, 0, 1); return hex(k < 0.5 ? mix(h0, h1, k * 2) : mix(h1, h2, k * 2 - 1)); };
  const gems = (x, y, z, s, col, dir = [0, 1, 0], o = {}) => { col = hex(col); veins.push([x, z, 2.5 + s * 1.5]); return C.gemsAt(x, y, z, s, col, dir, { alt: o.alt ?? hex(mix(col, HUE.ice, 0.5)), ...o }); };
  const hero = (x, z, s, col, dir, o = {}) => {
    keep(x, z, s * 0.5);
    const y = poolD(x, z) < 1 ? P.islet(C, x, z, s * 0.45) : height(x, z);
    return gems(x, y, z, s, col, dir, { n: 10, power: 1.8 + s * 0.25, reach: 7 + s * 1.8, glow: 0.14, ...o });
  };
  const out = (x, z, a, d) => { let t = 0; while (t < 40 && edge(x + Math.cos(a) * t, z + Math.sin(a) * t) < d) t += 0.25; return [x + Math.cos(a) * t, z + Math.sin(a) * t]; };
  const nook = (id) => { const t = D.trails.find((q) => q.id === 'lg_fl_' + id), p = t.raw[t.raw.length - 1], q = t.raw[t.raw.length - 2]; return { x: p[0], z: p[1], r: p[2], inA: Math.atan2(q[1] - p[1], q[0] - p[0]) }; };
  /** A spot just off the rim of a chamber, measured from its way in. */
  const rim = (c, o, d = 1.2) => { const a = c.inA + o, [x, z] = out(c.x, c.z, a, d); return { x, z, a, ry: Math.atan2(c.x - x, c.z - z), ok: Math.hypot(x - c.x, z - c.z) < c.r + d + 1.5 }; };

  // ------------------------------------------------------------ ways in and out
  const mark = L ? HUE.azure : HUE.teal;
  for (const e of T.exits) {
    const [ex, ez] = e.at;
    if (e.kind === 'out') {
      const door = fx.opening(C.U, new THREE.CircleGeometry(4, 32), 1, 0xffe2b0);
      door.position.set(ex, 2.2, ez + 13); door.rotation.y = Math.PI; door.scale.set(1.2, 1, 1); C.extra.push(door);
      C.lightAt(ex, 3, ez + 10, 0xffd8a0, 3, 16); C.lightAt(ex, 2.5, ez + 3, 0xffd8a0, 0.8, 9);
      C.halo(ex, 2.5, ez + 11, 7, 0xffd8a0, 0.4);
      C.beamL.push({ a: [ex, 4, ez + 13], b: [ex, 0.3, ez - 3], r0: 2.5, r1: 4, col: 0xffd8a0, k: 0.08, fade: 0.8 });
      for (const s of [-1, 1]) { const [lx, lz] = out(ex + s, ez + 1, s > 0 ? 0.75 : Math.PI - 0.75, 0.6); loose(C, () => lampPost(C, lx, lz, s > 0 ? Math.PI : 0, height(lx, lz) - 0.1)); claim(lx, lz, 1.5); }
    } else {
      stairway(C, e.at, e.dir, e.kind === 'up', e.dir < 0 ? (L ? HUE.violet : HUE.azure) : HUE.teal);
      for (let d = 1; d < 14; d += 2) keep(ex, ez + e.dir * d, 4.5);
    }
    floorInlay(C, ex, ez - e.dir * 5.5, F.floor, mark);
    for (const s of [1, -1]) {
      const [tx, tz] = out(ex, ez - e.dir * 4, s > 0 ? 0.5 * e.dir : Math.PI - 0.5 * e.dir, 1.3);
      if (Math.hypot(tx - ex, tz - ez) > 11 || poolD(tx, tz) < 1 || T.campD(tx, tz) < 1 || !free(tx, tz, 0.5)) continue;
      floorTablet(C, tx, tz, -s * 0.7, F.floor, mark); keep(tx, tz, 2); break;
    }
  }

  // ------------------------------------------------------------ people and things
  let gate = null;
  if (S.aide) { P.surveyPost(C, T.camp[0], T.camp[1], S.aide[2]); claim(T.camp[0], T.camp[1], 3.5); }
  if (S.gate) gate = warpGate(C, S.gate);
  if (S.journal) P.notes(C, ...S.journal);
  if (S.well) well(C, S.well);
  if (S.gauge) gauge(C, S.gauge);
  if (S.angler) tackle(C, S.angler[0] + 1.3, S.angler[1] + 0.6, S.angler[2]);

  // ------------------------------------------------------------ side chambers
  if (!L) {
    const g = D.trails.find((t) => t.id === 'lg_fl_ccglow').raw[3], c = { x: g[0], z: g[1], r: g[2], inA: Math.PI };
    [[-0.8, 4.2, 1.8, 0x40e0c0], [-0.1, 5.2, 2.2, 0x50c8ff], [0.7, 3.6, 1.6, 0x70f0a0], [-0.45, 2.2, 1, 0x50c8ff], [0.3, 2, 0.9, 0x40e0c0], [3.0, 3, 1.3, 0x70f0a0], [3.5, 2, 0.9, 0x40e0c0], [2.6, 2, 0.9, 0x50c8ff]].forEach(([o, h, q, col]) => {
      const e = rim(c, o, q * 0.6 + 0.4); if (!e.ok || poolD(e.x, e.z) < -0.5) return;
      loose(C, () => giantCap(C, e.x, e.z, h, q, col, [-Math.cos(e.a) * 0.12, -Math.sin(e.a) * 0.12])); keep(e.x, e.z, q);
    });
    for (let i = 0; i < 10; i++) { const e = rim(c, (i / 10) * TAU, 0.2); if (e.ok) C.caps(e.x, e.z, i % 2 ? 0x40e0c0 : 0x60d0ff, 5, r(0.3, 0.45)); }
    for (let i = 0; i < fx.count(70); i++) C.mote(c.x + r(-6, 6), r(0.5, 6), c.z + r(-8, 8), 0x80ffd8, { rise: 1, drift: 1.2, s: r(0.06, 0.11) });

    const cp = nook('cccamp');
    const t1 = rim(cp, Math.PI - 0.5, 1.6); loose(C, () => tent(C, t1.x, t1.z, t1.ry, 0x5a78b8)); keep(t1.x, t1.z, 2.8);
    const t2 = rim(cp, Math.PI + 0.9, 1.3); loose(C, () => supplies(C, t2.x, t2.z, t2.ry)); keep(t2.x, t2.z, 2.2);
    C.lightAt(cp.x, 3, cp.z, 0xffb070, 0.7, 9);
  } else {
    const w = nook('ccwell');
    for (let i = -3; i <= 3; i++) { const e = rim(w, Math.PI + i * 0.55, 1.6); if (e.ok) hero(e.x, e.z, (4.5 - Math.abs(i) * 0.8) * (e.z > w.z ? 0.5 : 1), i % 2 ? HUE.teal : HUE.cyan, [-Math.cos(e.a) * 0.4, 1, -Math.sin(e.a) * 0.4], { power: 1.1 }); }
    const sh = nook('ccshelf');
    for (let i = -2; i <= 2; i++) { const e = rim(sh, Math.PI + i * 0.7, 1.5); if (!e.ok) continue; P.obelisk(C, e.x, 0, e.z, e.ry, 1.2 + ((i + 3) % 3) * 0.8, HUE.azure, 0.8); keep(e.x, e.z, 1.8); }
    stoneRing(C, sh.x, sh.z, 3.4, 14, 0x98a8d0);
    lake(C, T, { hero, keep });
  }
  if (T.grotto) {
    const [gx, gz, gr] = T.grotto;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU, d = gr + 2.8 + (i % 2), x = gx + Math.cos(a) * d, z = gz + Math.sin(a) * d;
      if (edge(x, z) < 2) continue;
      hero(x, z, i % 2 ? 2.2 : 3.6, PRISM[i % 5], [-Math.cos(a) * 0.4, 1, -Math.sin(a) * 0.4], { alt: PRISM[(i + 1) % 5], power: 1.1 });
    }
    C.moonShaft(gx, 0, gz, 2.2, SHAFT, 16, 0xe0e8ff, { sky: false, power: 0.8, k: 0.1 });
    for (let i = 0; i < fx.count(10); i++) { const a = r(0, TAU), d = r(gr + 1, gr + 4); shard(C.gems, R, V(gx + Math.cos(a) * d, r(2.5, 5), gz + Math.sin(a) * d), r(0.5, 1), hex(prism(a))); }
    stoneRing(C, gx, gz, 2.6, 12, 0xb8b0d8);
  }

  // ------------------------------------------------------------ pools
  T.pools.forEach((p, i) => {
    const col = hex(p.col);
    C.lightAt(p.x, 1.2, p.z, col, 1.3, p.r * 1.9 + 3);
    C.halo(p.x, 0.5, p.z, p.r * 0.9, col, 0.1);
    for (let k = 0; k < 3; k++) C.mist(p.x + r(-0.5, 0.5) * p.r, 0.4, p.z + r(-0.5, 0.5) * p.r, p.r * 0.8, col, 0.08);
    for (let k = 0; k < fx.count(14); k++) C.mote(p.x + r(-0.7, 0.7) * p.r, r(0.2, 3), p.z + r(-0.7, 0.7) * p.r, col, { rise: 1.5, drift: 0.6, s: r(0.05, 0.09) });
    const [gx, gz] = T.E.grad(p.x, p.z), room = edge(p.x, p.z);
    hero(p.x + gx * 1.5, p.z + gz * 1.5, clamp(room * 0.8, 3.5, 7), col, [-gx * 0.35, 1, -gz * 0.35], { n: 12 });
    const sx = p.x - gz * 3.5 + gx, sz = p.z + gx * 3.5 + gz;
    if (edge(sx, sz) > 2.5) hero(sx, sz, r(2.5, 3.5), hue(p.x + 20, p.z), [-gx * 0.4, 1, -gz * 0.4]);
    if (i % 2 === 0) C.shards(p.x, 5, p.z, 3, 5, 0.9, col);
    if (i < 2) C.moonShaft(p.x, WATER_Y, p.z, 2.2, SHAFT, 16, 0xa8c8ff, { sky: false, power: 1.3, k: 0.13 });
  });

  // ------------------------------------------------------------ dressing along the tunnels
  const [bx0, bz0, bx1, bz1] = D.box;
  const inGrotto = (x, z) => T.grotto && Math.hypot(x - T.grotto[0], z - T.grotto[1]) < 11;
  const edgePts = [];
  for (let i = 0; i < 7000; i++) { const x = r(bx0 - 4, bx1 + 4), z = r(bz0 - 2, bz1 + 2), e = edge(x, z); if (e > 0.6 && e < 1.6 && !inGrotto(x, z) && T.exitD(x, z) > 2 && T.campD(x, z) > 1) edgePts.push([x, z]); }
  const k = clamp(QUALITY.k, 0.55, 1.2);
  let nG = 0, nS = 0, nC = 0;
  for (const [x, z] of edgePts) {
    if (poolD(x, z) < 0.6 || !free(x, z, 0.8)) continue;
    const [gx, gz] = T.E.grad(x, z), y = Math.min(height(x, z), 0.4), roll = R();
    if (roll < 0.4 && nG < 45 * k && free(x, z, 2.4)) {
      const s = r(1.5, 3.0);
      gems(x + gx * 0.5, y, z + gz * 0.5, s, hue(x, z), [-gx * 0.4, 1, -gz * 0.4], { n: 7, power: 1.2 + s * 0.3, reach: 5.5 + s * 2.2 });
      clear.push([x + gx * 0.5, z + gz * 0.5, 0.6 + s * 0.35]); claim(x, z, 2.4); nG++;
    } else if (roll < 0.55 && nS < 20 * k) {
      const h = r(1.3, 2.6), q = h * r(0.2, 0.26);
      stalagmite(C.forms, x, 0, z, h, q, C.rock);
      for (let j = 0; j < 2; j++) { const a = r(0, TAU), px = x + Math.cos(a) * q * 1.8, pz = z + Math.sin(a) * q * 1.8; if (edge(px, pz) > 0) stalagmite(C.small, px, 0, pz, h * r(0.3, 0.55), q * 0.5, C.rock); }
      keep(x, z, 1.0); nS++;
    } else if (roll < 0.75 && nC < 20 * k) {
      C.caps(x - gx * 0.9, z - gz * 0.9, hex(mix(hue(x, z), HUE.teal, L ? 0.3 : 0.7)), 5, r(0.25, 0.4)); claim(x, z, 1.5); nC++;
    }
  }
  for (const [x, z, q] of veins) clear.push([x, z, (q - 2.5) * 0.3]);
  const topAt = buildColumns(C, T, (x, z) => clear.some(([a, b, q]) => Math.abs(a - x) < q && Math.abs(b - z) < q && Math.hypot(a - x, b - z) < q), veins);
  for (let i = 0, n = 0; i < 3000 && n < 30 * k; i++) {
    const x = r(bx0 - 12, bx1 + 12), z = r(bz0 - 8, bz1 + 10), e = edge(x, z);
    if (e < 3 || e > 12 || poolD(x, z) < 2.5 || !free(x, z, 3) || T.exitD(x, z) < 5 || T.campD(x, z) < 3) continue;
    const [gx, gz] = T.E.grad(x, z), outer = e > 6;
    gems(x, topAt(x, z) - 0.5, z, outer ? r(3.5, 6.5) : r(2.2, 3.4), hue(x, z), [-gx * 0.3, 1, -gz * 0.3], { n: 8, base: false, power: outer ? 2.2 : 1.4 });
    claim(x, z, 4); n++;
  }
  for (let i = 0, n = 0, max = fx.count(180); i < 6000 && n < max; i++) {
    const x = r(bx0 - 2, bx1 + 2), z = r(bz0, bz1), e = edge(x, z), pd = poolD(x, z);
    if (pd < 0.4 || !((e > -0.6 && e < 0.1) || (pd < 1.2 && e > 0)) || fbm(x * 0.2, z * 0.2, 2) < 0.47) continue;
    C.grass(x, z, hex(mix(hue(x, z), 0xffffff, 0.15)), r(0.4, 0.75)); n++;
  }
  for (let i = 0, n = 0, max = fx.count(200); i < 6000 && n < max; i++) {
    const x = r(bx0, bx1), z = r(bz0, bz1), e = edge(x, z);
    if (e > 0.2 || e < -1.2 || T.fordD(x, z) < 1.5) continue;
    const s = r(0.08, 0.28); boulder(C.small, R, x, 0.02, z, s * 1.3, s * 0.7, s, 0x8a88b0, { planes: 4 }); n++;
  }
  for (const [x, z] of F.way) C.lightAt(x, 6, z, hex(mix(hue(x, z), 0xd8d8f0, 0.8)), 0.6, 13);
  for (const t of D.trails) { const [x, z] = t.raw[t.raw.length >> 1]; C.lightAt(x, 6, z, 0xc8d0f0, 0.5, 11); }
  for (let i = 0, n = 0, max = fx.count(900); i < 8000 && n < max; i++) {
    const x = r(bx0 - 6, bx1 + 6), z = r(bz0 - 6, bz1 + 4); if (edge(x, z) > 5) continue;
    C.mote(x, r(0.5, 5), z, R() < 0.6 ? hue(x, z) : 0xb8c8ff, { rise: 1.8, drift: 1.4, k: 2.6, s: r(0.06, 0.12) }); n++;
  }

  // ------------------------------------------------------------ assemble
  buildShell(C, T, veins);
  C.finish({ chunkSize: 60, shadowTop: 4 });
  // the heart of the water's pulse lies off in the deep end of the lake
  const U = caveUniforms(L ? [L.x - 24, L.z] : [0, -400], [0, -400, 0]);
  const g = gate?.(A.scene, U, awake);
  adapt(A.scene, U);
  g?.add();
  A.scene.add(makeWater(T, WATER_Y, C.U, U));
  const legs = L ? [T.way.filter((p) => p[1] > L.hd + 1.5), T.way.filter((p) => p[1] < -L.hd - 1.5)] : [T.way];
  for (const leg of legs) { const vein = makeVein(leg, U); A.scene.add(vein.mesh, makeWisps(vein.curve, vein.len, U)); }

  C.U.uCvFollowC.value.setRGB(0.2, 0.2, 0.26);
  C.U.uCvCutR.value = 0.8;
  const cut = C.U.uCvCut.value, fol = C.U.uCvFollow.value;
  A.updaters.push((dt, t, cam) => {
    if (G.area !== A || !G.cam) { cut.w = -1; U.uSinkK.value = 0; return; }
    const pl = G.player, look = G.cam.look;
    fol.set(pl.x, 4, pl.z, 11);
    if (G.freeCam || !cam) { cut.w = -1; U.uSinkK.value = 0; } else {
      cut.set(look.x, look.y - 0.5, look.z, 1);
      const dx = cam.position.x - look.x, dz = cam.position.z - look.z, l = Math.hypot(dx, dz) || 1;
      U.uSink.value.set(look.x, look.z, dx / l, dz / l); U.uSinkK.value = 1;
    }
    g?.update(t);
  });
}

/** The deep water on either side of the ford. The ford itself stays empty. */
function lake(C, T, { hero, keep }) {
  const L = T.lake, r = (a, b) => C.r(a, b);
  for (const s of [-1, 1]) {
    const X = (d) => L.x + s * (L.hw + d);
    // obelisks mark the four corners of the crossing
    for (const q of [-1, 1]) { const x = X(1.6), z = q * (L.hd + 1.2); P.obelisk(C, x, 0, z, 0, 2.6, HUE.cyan, 0.9); keep(x, z, 2); }
    hero(X(8), -3 * s, 7, s < 0 ? HUE.cyan : HUE.azure, [-s * 0.3, 1, 0.1], { n: 12 });
    hero(X(5), 4 * s, 3.2, HUE.teal, [-s * 0.4, 1, 0]);
    hero(X(13), 5 * s, 5, HUE.indigo, [-s * 0.3, 1, 0]);
    for (let i = 0; i < 6; i++) { const x = X(3.5 + i * 2.4), z = (i % 2 ? 1 : -1) * r(5, 8); crystal(C.gems, C.R, V(x, -0.8, z), V(-s * 0.3, 1, r(-0.3, 0.3)), r(1.5, 3), r(0.25, 0.4), i % 2 ? HUE.ice : HUE.azure); }
    C.lightAt(X(6), 1.5, 0, HUE.cyan, 1.6, 16); C.lightAt(X(14), 1.5, 0, HUE.azure, 1.4, 14);
    for (let i = 0; i < 4; i++) C.mist(X(4 + i * 4), 0.3, r(-5, 5), 6, HUE.cyan, 0.08);
    for (let i = 0; i < fx.count(50); i++) C.mote(X(r(1, 18)), r(0, 4), r(-9, 9), HUE.ice, { rise: 1.5, drift: 0.8, s: r(0.05, 0.1) });
    C.moonShaft(X(9), WATER_Y, 2 * s, 3, SHAFT, 18, 0xa8d0ff, { sky: false, power: 1.4, k: 0.13 });
    C.shards(X(10), 6, 0, 4, 6, 1, HUE.ice);
    // a fall from the far wall
    let d = 14; while (d < 30 && T.poolD(X(d), 0) < 0.5) d += 0.5;
    const fxp = X(d + 0.5);
    for (let i = -3; i <= 3; i++) pillar(C.decor, C.R, fxp + s * (1.5 + Math.abs(i) * 0.2), -1.5, i * 1.7, 1.6, 10 - Math.abs(i) * 0.6, C.rock, { vein: 0.7, caus: 0.6 });
    C.falls(fxp, 7.5, 0, 3.5, -s, 0, 0x60c8ff, 1.8);
  }
  C.lightAt(L.x, 5, L.z, 0x90c0ff, 0.6, 16);
  for (let i = 0; i < 3; i++) C.mist(-6 + i * 6, 0.2, (i % 2) * 4 - 2, 5, HUE.cyan, 0.05);
}

/** Additions to B1F: the warp crystal and a stair where daylight used to show. */
export const lower = {
  collide(A) { A.circ(CCB1.gate[0], CCB1.gate[1], SOLID.gate); },
  build(C, [ex, ez]) {
    stairway(C, [ex, ez], 1, true, HUE.azure);
    floorInlay(C, ex + 1.5, ez - 6.5, 'B1F', HUE.azure, 1.2);
    const make = warpGate(C, CCB1.gate);
    let g = null;
    return {
      core(scene, U) { g = make(scene, U, awake); },
      add() { g.add(); C.ups.push((dt, t) => g.update(t)); },
    };
  },
};

export default {
  [CC1.id]: { shell: false, doors: false, build },
  [CC2.id]: { shell: false, doors: false, build },
};
