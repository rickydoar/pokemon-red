import * as THREE from 'three';
import { G } from '../../../../state.js';
import { clamp, lerp, smooth, damp, fbm, anim, ease, clock, rand } from '../../../../core.js';
import { QUALITY, POST } from '../../../../hd/shared.js';
import { makeEnv, mixEnv } from '../../../../hd/light.js';
import { mix } from '../../../../hd/town/kit.js';
import { CaveScene } from '../../../../hd/cave/scene.js';
import { Mesh3 } from '../../../../hd/cave/geo.js';
import { crystalMat } from '../../../../hd/cave/mats.js';
import { crystal, cluster, stalagmite, boulder, shard } from '../../../../hd/cave/forms.js';
import * as fx from '../../../../hd/cave/fx.js';
import { lampPost } from '../../../../hd/cave/props.js';
import { stoneRing } from '../../../../hd/cave/relics.js';
import { CERULEAN } from '../layout/cerulean.js';
import { has } from '../shared.js';
import { makeTerrain, buildShell, buildColumns, pillar, WATER_Y, HUE, PRISM, prism } from './cerulean/terrain.js';
import { caveUniforms, adapt, makeWater, makeVein, makeWisps, makeSigil, makeHaloRing, makeAura } from './cerulean/fx.js';
import * as P from './cerulean/props.js';

// Cerulean Cave: a labyrinth of blue-violet crystal leading down to Mewtwo's sanctum.

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
const SP = CERULEAN.spots, [SX, SZ, SR] = CERULEAN.sanctum;
const quiet = () => clock.skip || G.noRender;
const ENV = {
  sunDir: [0.45, 0.8, 0.4], sunColor: 0xc0c8ff, sunPower: 1.5, ambSky: [0.22, 0.23, 0.44], ambGround: [0.12, 0.1, 0.24],
  zenith: 0x141a48, horizon: 0x343c88, background: 0x080a20, fog: 0x0e1034, fogDensity: 0.012,
  charFill: [0.5, 0.5, 0.65], bloom: 1.15, vignette: 0.16, grade: 0.8, far: 50,
};

function build(ctx) {
  const { A, D } = ctx;
  for (const [x, z, r] of D.keep || []) ctx.take(x, z, r);
  for (const [x, z, r] of D.roam || []) ctx.take(x, z, r);
  A.circ(SP.notes[0], SP.notes[1], 0.7);
  A.circ(SP.relic[0], SP.relic[1], 1.2);
  if (G.noRender) return;

  A.cam = { pitch: 0.88, dist: 16, maxDist: 24, minPitch: 0.4 };
  const T = makeTerrain(D), { edge, poolD, height, box } = T;
  A.scene.remove(A.light.sun);
  const C = new CaveScene(A, { seed: 150, box: { ...box, y0: -3, h: 16 }, waterY: WATER_Y, env: ENV, key: 0.55, rock: 0x64689a, lightStep: QUALITY.low ? 2 : 1.5 });
  C.ground = height;
  const R = C.R, r = (a, b) => C.r(a, b);
  const veins = [];
  const claim = (x, z, q) => ctx.take(x, z, q), free = (x, z, q) => ctx.free(x, z, q);
  const hue = (x, z) => {
    const k = clamp(T.depthK(z) + (fbm(x * 0.05, z * 0.05, 2) - 0.5) * 1.2, 0, 1);
    return k < 0.5 ? mix(HUE.cyan, HUE.indigo, k * 2) : mix(HUE.indigo, HUE.violet, k * 2 - 1);
  };
  const hex = (c) => (typeof c === 'number' ? c : new THREE.Color().setRGB(c[0], c[1], c[2]).getHex());
  const gems = (x, y, z, s, col, dir = [0, 1, 0], o = {}) => {
    col = hex(col); veins.push([x, z, 2.5 + s * 1.5]);
    return C.gemsAt(x, y, z, s, col, dir, { alt: o.alt ?? hex(mix(col, HUE.ice, 0.5)), ...o });
  };
  const hero = (x, z, s, col, dir, o = {}) => {
    claim(x, z, s * 0.5);
    const y = poolD(x, z) < 1 ? P.islet(C, x, z, s * 0.45) : height(x, z);
    return gems(x, y, z, s, col, dir, { n: 10, power: 1.8 + s * 0.25, reach: 7 + s * 1.8, glow: 0.14, ...o });
  };
  /** Walk out from (x,z) along angle a until `d` metres past the edge of the floor. */
  const out = (x, z, a, d) => { let t = 0; while (t < 40 && edge(x + Math.cos(a) * t, z + Math.sin(a) * t) < d) t += 0.25; return [x + Math.cos(a) * t, z + Math.sin(a) * t]; };

  // ------------------------------------------------------------ entrance
  const [ex, ez] = CERULEAN.entry;
  {
    const door = fx.opening(C.U, new THREE.CircleGeometry(4, 32), 1, 0xffe2b0);
    door.position.set(ex, 2.2, ez + 15); door.rotation.y = Math.PI; door.scale.set(1.2, 1, 1); C.extra.push(door);
    C.lightAt(ex, 3, ez + 11, 0xffd8a0, 3, 16); C.lightAt(ex, 2.5, ez + 4, 0xffd8a0, 0.8, 9);
    C.halo(ex, 2.5, ez + 13, 7, 0xffd8a0, 0.4);
    C.beamL.push({ a: [ex, 4, ez + 15], b: [ex, 0.3, ez - 2], r0: 2.5, r1: 4, col: 0xffd8a0, k: 0.08, fade: 0.8 });
    for (const s of [-1, 1]) {
      const [lx, lz] = out(ex + s * 1, ez + 1, s > 0 ? 0.75 : Math.PI - 0.75, 0.6);
      // off the floor, so the post needs no collider of its own
      C.A = { circ() {} }; lampPost(C, lx, lz, s > 0 ? Math.PI : 0, height(lx, lz) - 0.1); C.A = A; claim(lx, lz, 1.5);
    }
    // the researcher's camp behind them
    const [px, pz] = T.camp;
    P.surveyPost(C, px, pz, SP.researcher[2]); claim(px, pz, 3.5);
  }

  // ------------------------------------------------------------ story props
  P.notes(C, ...SP.notes);
  P.relic(C, ...SP.relic);
  // a ring of crystals watches over each dead end that holds something
  for (const [x, z] of [SP.notes, SP.relic]) for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU, [cx, cz] = out(x, z, a, 1.2);
    if (Math.hypot(cx - x, cz - z) > 9 || !free(cx, cz, 1) || poolD(cx, cz) < 0.5) continue;
    if (i % 3 === 0) { gems(cx, height(cx, cz), cz, r(1.6, 2.4), hue(cx, cz), [-Math.cos(a) * 0.4, 1, -Math.sin(a) * 0.4], { n: 6 }); claim(cx, cz, 1.5); }
  }

  // ------------------------------------------------------------ sanctum
  const sanctum = buildSanctum(C, T, { hero, claim });

  // ------------------------------------------------------------ prism grotto
  if (T.grotto) {
    const [gx, gz, gr] = T.grotto;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU, d = gr + 3.2 + (i % 2) * 1.2, x = gx + Math.cos(a) * d, z = gz + Math.sin(a) * d;
      if (edge(x, z) < 2.2) continue;
      hero(x, z, i % 2 ? 2.6 : 4.2, PRISM[i % 5], [-Math.cos(a) * 0.35, 1, -Math.sin(a) * 0.35], { alt: PRISM[(i + 1) % 5], power: 1.2 });
    }
    C.moonShaft(gx, 0, gz, 2.6, [0.15, 1, -0.2], 16, 0xe0e8ff, { sky: false, power: 0.8, k: 0.1 });
    for (let i = 0; i < fx.count(14); i++) { const a = r(0, TAU), d = r(gr + 1, gr + 5); shard(C.gems, R, V(gx + Math.cos(a) * d, r(2.5, 6), gz + Math.sin(a) * d), r(0.5, 1.1), hex(prism(a))); }
    for (let i = 0; i < fx.count(80); i++) { const a = r(0, TAU), d = r(0, gr + 4); C.mote(gx + Math.cos(a) * d, r(0.5, 5), gz + Math.sin(a) * d, hex(prism(a)), { rise: 1.5, drift: 0.8, s: r(0.05, 0.09) }); }
    stoneRing(C, gx, gz, 3.2, 14, 0xb8b0d8);
  }

  // ------------------------------------------------------------ pools
  T.pools.forEach((p, i) => {
    const col = hex(p.col);
    C.lightAt(p.x, 1.2, p.z, col, 1.3, p.r * 1.9 + 3);
    C.halo(p.x, 0.5, p.z, p.r * 0.9, col, 0.1);
    for (let k = 0; k < 3; k++) C.mist(p.x + r(-0.5, 0.5) * p.r, 0.4, p.z + r(-0.5, 0.5) * p.r, p.r * 0.8, col, 0.08);
    for (let k = 0; k < fx.count(16); k++) C.mote(p.x + r(-0.7, 0.7) * p.r, r(0.2, 3), p.z + r(-0.7, 0.7) * p.r, col, { rise: 1.5, drift: 0.6, s: r(0.05, 0.09) });
    const [gx, gz] = T.E.grad(p.x, p.z);
    if (p.inner) hero(p.x, p.z, clamp(edge(p.x, p.z), 3, 5) * 0.85, col, [r(-0.2, 0.2), 1, r(-0.2, 0.2)]);
    else {
      hero(p.x + gx * 2.5, p.z + gz * 2.5, r(5.5, 7.5), col, [-gx * 0.35, 1, -gz * 0.35], { n: 12 });
      hero(p.x - gz * 4 + gx, p.z + gx * 4 + gz, r(2.5, 3.5), hue(p.x + 20, p.z), [-gx * 0.4, 1, -gz * 0.4]);
      if (i % 2 === 0) C.shards(p.x, 5, p.z, 3, 5, 0.9, col);
    }
  });
  // a few shafts of light over the outer lakes
  const dir = [0.15, 1, -0.2];
  T.pools.filter((p) => !p.inner).slice(0, 3).forEach((p) => C.moonShaft(p.x, WATER_Y, p.z, 2.4, dir, 16, 0xa8b8ff, { sky: false, power: 1.4, k: 0.14 }));

  // ------------------------------------------------------------ dressing along the tunnels
  const [bx0, bz0, bx1, bz1] = D.box;
  const inSanctum = (x, z) => T.sanctD(x, z) < T.LAKE + 6 || (T.grotto && Math.hypot(x - T.grotto[0], z - T.grotto[1]) < 13);
  const rim = [];
  for (let i = 0; i < 12000; i++) { const x = r(bx0 - 4, bx1 + 4), z = r(bz0, bz1 + 2), e = edge(x, z); if (e > 0.6 && e < 1.6 && !inSanctum(x, z) && T.exitD(x, z) > 2 && T.campD(x, z) > 1) rim.push([x, z]); }
  const k = clamp(QUALITY.k, 0.55, 1.2);
  const clear = [];
  const keep = (x, z, q) => { claim(x, z, q); clear.push([x, z, q]); };
  let nG = 0, nS = 0, nC = 0;
  for (const [x, z] of rim) {
    if (poolD(x, z) < 0.6 || !free(x, z, 0.8)) continue;
    const [gx, gz] = T.E.grad(x, z), y = Math.min(height(x, z), 0.4), roll = R();
    if (roll < 0.4 && nG < 80 * k && free(x, z, 2.6)) {
      const s = r(1.5, 3.0);
      gems(x + gx * 0.5, y, z + gz * 0.5, s, hue(x, z), [-gx * 0.4, 1, -gz * 0.4], { n: 7, power: 1.2 + s * 0.3, reach: 5.5 + s * 2.2 });
      keep(x + gx * 0.5, z + gz * 0.5, 0.6 + s * 0.35); claim(x, z, 2.6); nG++;
    } else if (roll < 0.55 && nS < 36 * k) {
      const h = r(1.3, 2.6), q = h * r(0.2, 0.26);
      stalagmite(C.forms, x, 0, z, h, q, C.rock);
      for (let j = 0; j < 2; j++) { const a = r(0, TAU), px = x + Math.cos(a) * q * 1.8, pz = z + Math.sin(a) * q * 1.8; if (edge(px, pz) > 0) stalagmite(C.small, px, 0, pz, h * r(0.3, 0.55), q * 0.5, C.rock); }
      keep(x, z, 1.0); nS++;
    } else if (roll < 0.75 && nC < 30 * k) {
      C.caps(x - gx * 0.9, z - gz * 0.9, hex(mix(hue(x, z), HUE.teal, T.depthK(z) < 0.5 ? 0.7 : 0.2)), 5, r(0.25, 0.4)); claim(x, z, 1.5); nC++;
    }
  }
  for (const [x, z, q] of veins) clear.push([x, z, (q - 2.5) * 0.3]);
  const topAt = buildColumns(C, T, (x, z) => clear.some(([a, b, q]) => Math.abs(a - x) < q && Math.abs(b - z) < q && Math.hypot(a - x, b - z) < q), veins);
  // larger crystals crowning the rock
  for (let i = 0, n = 0; i < 4000 && n < 50 * k; i++) {
    const x = r(bx0 - 12, bx1 + 12), z = r(bz0 - 6, bz1 + 10), e = edge(x, z);
    if (e < 3 || e > 12 || poolD(x, z) < 2.5 || !free(x, z, 3) || T.exitD(x, z) < 4 || T.campD(x, z) < 3) continue;
    const [gx, gz] = T.E.grad(x, z), outer = e > 6;
    gems(x, topAt(x, z) - 0.5, z, outer ? r(3.5, 6.5) : r(2.2, 3.4), hue(x, z), [-gx * 0.3, 1, -gz * 0.3], { n: 8, base: false, power: outer ? 2.2 : 1.4 });
    claim(x, z, 4); n++;
  }
  // glow grass, pebbles and shore stones
  for (let i = 0, n = 0, max = fx.count(300); i < 8000 && n < max; i++) {
    const x = r(bx0 - 2, bx1 + 2), z = r(bz0, bz1), e = edge(x, z), pd = poolD(x, z);
    if (pd < 0.4 || !((e > -0.6 && e < 0.1) || (pd < 1.2 && e > 0)) || fbm(x * 0.2, z * 0.2, 2) < 0.47 || T.sanctD(x, z) < 16) continue;
    C.grass(x, z, hex(mix(hue(x, z), 0xffffff, 0.15)), r(0.4, 0.75)); n++;
  }
  for (let i = 0, n = 0, max = fx.count(360); i < 8000 && n < max; i++) {
    const x = r(bx0, bx1), z = r(bz0, bz1), e = edge(x, z);
    if (e > 0.2 || e < -1.2 || T.sanctD(x, z) < 15) continue;
    const s = r(0.08, 0.28); boulder(C.small, R, x, 0.02, z, s * 1.3, s * 0.7, s, 0x8a88b0, { planes: 4 }); n++;
  }
  for (let i = 0, n = 0, max = fx.count(200); i < 14000 && n < max; i++) {
    const x = r(bx0 - 10, bx1 + 10), z = r(bz0 - 10, bz1 + 5), pd = poolD(x, z);
    if (pd < -0.2 || pd > 0.8 || T.sanctD(x, z) < 2) continue;
    const s = r(0.25, 0.6); boulder(C.small, R, x, height(x, z) + 0.05, z, s * 1.3, s * 0.6, s, 0x7a7aa8, { sides: 8, rings: 5 }); n++;
  }

  // soft fill over every junction keeps the maze readable
  const seen = new Set();
  for (const c of CERULEAN.cells) for (const [x, z] of c) {
    const key = x + ',' + z; if (seen.has(key)) continue; seen.add(key);
    C.lightAt(x, 6, z, hex(mix(hue(x, z), 0xd8d8f0, 0.8)), 0.6, 12);
  }
  // drifting motes everywhere
  for (let i = 0, n = 0, max = fx.count(1800); i < 12000 && n < max; i++) {
    const x = r(bx0 - 6, bx1 + 6), z = r(bz0 - 6, bz1 + 4); if (edge(x, z) > 5) continue;
    C.mote(x, r(0.5, 5), z, R() < 0.6 ? hex(hue(x, z)) : 0xb8c8ff, { rise: 1.8, drift: 1.4, k: 2.6, s: r(0.06, 0.12) }); n++;
  }

  // ------------------------------------------------------------ assemble
  buildShell(C, T, veins);
  C.finish({ chunkSize: 60, shadowTop: 4 });
  const [mx, mz] = SP.mewtwo;
  const U = caveUniforms([mx, mz], [SX, SZ, SR]);
  const gemMat = crystalMat({ ...C.U });
  const orbit = sanctum.orbit(gemMat); A.scene.add(orbit.obj);
  adapt(A.scene, U);
  A.scene.add(makeWater(T, WATER_Y, C.U, U));
  const vein = makeVein(T.way, U); A.scene.add(vein.mesh, makeWisps(vein.curve, vein.len, U));
  A.scene.add(makeSigil(mx, mz, sanctum.sigil, U, [SX, SZ, SR]));
  const aura = makeAura(2.2, 12, 0x9060ff, U); aura.position.set(mx + Math.cos(sanctum.back) * 6, 0, mz + Math.sin(sanctum.back) * 6); // behind Mewtwo, so its silhouette stays clear A.scene.add(aura);
  // a great halo stands upright behind Mewtwo, with smaller rings turning above
  const rings = [[4.6, 0.55, 0xc090ff, 32, 4.0, 0.6, 8.5], [3.4, 0.42, 0x80a0ff, 12, 4.0, 0.6, 8.2], [5.8, 0.38, 0xd090ff, 0, 4.0, 0.6, 8.8], [5, 0.4, 0x9a70ff, 20, 5, 1.3, 0]].map(([rr, w, col, n, y, tilt, d]) => {
    const m = makeHaloRing(rr, w, col, n, U), g = new THREE.Group(); g.add(m);
    const b = sanctum.back; g.position.set(mx + Math.cos(b) * d, y, mz + Math.sin(b) * d);
    g.rotation.order = 'YXZ'; g.rotation.y = Math.atan2(-Math.cos(b), -Math.sin(b)); g.rotation.x = -tilt;
    A.scene.add(g); return { g, m, y, up: d > 0 };
  });

  // ------------------------------------------------------------ state and events
  const base = { ...ENV, cloudShadow: 0, wind: 0.15, shafts: 0 };
  const envA = makeEnv(base), envB = makeEnv({ ...base, sunColor: 0xe0a0ff, ambSky: [0.3, 0.18, 0.5], fog: 0x1c0c3a, vignette: 0.26 }), envC = makeEnv({ ...base, sunColor: 0xc8e0ff, ambSky: [0.24, 0.3, 0.5], fog: 0x0c1838, vignette: 0.1 });
  const st = { awake: 0, calm: 0, pulse: 0, wave: 0, spin: 0, id: 0, hold: 0, forced: false };
  const mood = U.uMood.value;
  const apply = () => {
    mood.set(st.awake, st.calm, st.pulse, st.wave);
    mixEnv(A.light.env, envA, envB, st.awake); if (st.calm > 0) mixEnv(A.light.env, A.light.env, envC, st.calm);
    A.scene.background.copy(A.light.env.fog).multiplyScalar(0.6);
  };
  const snap = () => { st.id++; st.awake = st.pulse = st.wave = st.hold = 0; st.forced = st.rest = false; st.calm = has('lg_mewtwo') ? 1 : 0; apply(); };
  const burst = (col, n, sp) => { if (!quiet()) A.fx?.burst(V(mx, 1.5, mz), col, n, sp, { s: 1.1, l: 1.8 }); };

  async function awaken() {
    const id = ++st.id; st.forced = st.rest = false;
    if (quiet()) { st.awake = 1; st.calm = 0; apply(); return; }
    POST.flashColor.setRGB(0.7, 0.4, 1); POST.flash = Math.max(POST.flash, 0.25); POST.shockwave(0.8); POST.aberration = Math.max(POST.aberration, 0.6);
    burst(0xc070ff, 80, 12);
    for (let i = 0; i < 3; i++) A.fx?.ring(V(mx, 0.2 + i * 0.8, mz), i % 2 ? 0x8080ff : 0xd070ff, 10 + i * 4, 0.8 + i * 0.3);
    const a0 = st.awake, c0 = st.calm;
    await anim(1.6, (k) => {
      if (id !== st.id) return;
      st.awake = lerp(a0, 1, ease.out(k)); st.calm = lerp(c0, 0, k); st.wave = k * 60; st.pulse = 1 - k * 0.7;
      if (Math.random() < 0.4) A.fx?.burst(V(mx + rand(-6, 6), 0.3, mz + rand(-6, 6)), 0xa080ff, 4, 3, { s: 0.6, l: 1.5 });
    }, ease.lin);
    if (id === st.id) { st.awake = 1; st.pulse = 0; }
  }
  async function calm() {
    const id = ++st.id; st.forced = true; st.rest = false; st.hold = 0;
    if (quiet()) { st.awake = 0; st.calm = 1; apply(); return; }
    burst(0x90c0ff, 60, 6); A.fx?.ring(V(mx, 0.2, mz), 0x90c0ff, 16, 1.6);
    const a0 = st.awake, c0 = st.calm;
    await anim(2.2, (k) => {
      if (id !== st.id) return;
      st.awake = lerp(a0, 0, k); st.calm = lerp(c0, 1, k); st.wave = k * 50; st.pulse = 0.5 * (1 - k);
      if (Math.random() < 0.5) A.fx?.glow.spawn(V(mx + rand(-8, 8), 0.2, mz + rand(-8, 8)), V(0, rand(1, 2.5), 0), { c: 0xa0d0ff, size: rand(0.2, 0.4), life: 2, I: 4 });
    });
    if (id === st.id) { st.awake = 0; st.calm = 1; st.pulse = 0; }
  }
  A.onEvent = (name) => (name === 'awaken' ? awaken() : name === 'calm' ? calm() : undefined);

  C.U.uCvFollowC.value.setRGB(0.2, 0.2, 0.26);
  C.U.uCvCutR.value = 0.8;
  const cut = C.U.uCvCut.value, fol = C.U.uCvFollow.value;
  let framed = 0;
  A.updaters.push((dt, t, cam) => {
    if (G.area !== A || !G.cam) { cut.w = -1; U.uSinkK.value = 0; return; }
    const pl = G.player, L = G.cam.look;
    fol.set(pl.x, 4, pl.z, 11);
    if (G.freeCam || !cam) { cut.w = -1; U.uSinkK.value = 0; }
    else {
      cut.set(L.x, L.y - 0.5, L.z, 1);
      let dx = cam.position.x - L.x, dz = cam.position.z - L.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      U.uSink.value.set(L.x, L.z, dx, dz); U.uSinkK.value = 1;
    }
    // settle into the calm the save records, in case no event came
    const done = has('lg_mewtwo');
    if (done && st.calm === 0 && !st.forced) { st.hold += dt; if (st.hold > 3 && !G.busy) calm(); }
    if (!done && st.calm === 1 && !st.forced) st.calm = 0;
    // walking away from an unsettled encounter lets the sanctum rest again
    if (!done && !G.busy && Math.hypot(pl.x - SX, pl.z - SZ) > SR + 10 && (st.awake === 1 || (st.forced && st.calm === 1))) { st.forced = false; st.rest = true; }
    if (st.rest) { st.awake = Math.max(0, st.awake - dt); st.calm = Math.max(0, st.calm - dt); if (!st.awake && !st.calm) st.rest = false; }
    // widen the view on entering the sanctum
    const want = 1 - smooth(SR - 2, SR + 8, Math.hypot(pl.x - SX, pl.z - SZ));
    const next = damp(framed, want, 1.5, dt), dk = next - framed; framed = next;
    if (Math.abs(dk) > 1e-5 && !G.freeCam) { G.cam.dist = clamp(G.cam.dist + dk * 4, 3.5, 24); G.cam.pitch = clamp(G.cam.pitch - dk * 0.4, 0.3, 1.2); }

    const near = Math.hypot(pl.x - SX, pl.z - SZ) < 60;
    orbit.obj.visible = aura.visible = near; for (const q of rings) q.g.visible = near;
    if (near) {
      st.spin += dt * (0.15 + st.awake * 1.1 - st.calm * 0.08);
      orbit.update(t, st);
      rings.forEach((q, i) => {
        if (!q.up) q.g.rotation.y = st.spin * 0.7; q.m.rotation.z = st.spin * (1 + i * 0.3) * (i % 2 ? -1 : 1);
        q.g.position.y = q.y + Math.sin(t * 0.8 + (q.up ? 0 : i)) * 0.25 + st.awake * (q.up ? 0.3 : 0.8) - st.calm * (q.up ? 0.6 : 1.5);
        q.g.scale.setScalar(1 + st.awake * 0.15 + Math.sin(t * 2 + i) * 0.02 * (1 + st.awake * 2));
      });
    }
    apply();
  });
  A.arrive = () => { framed = 0; snap(); };
  snap();
}

function buildSanctum(C, T, { hero, claim }) {
  const R = C.R, r = (a, b) => C.r(a, b), [mx, mz] = SP.mewtwo;
  // where the approach meets the platform
  const end = T.way[T.way.length - 1], gap = Math.atan2(end[1] - SZ, end[0] - SX), back = gap + Math.PI;
  const at = (a, d) => [SX + Math.cos(a) * d, SZ + Math.sin(a) * d];

  P.kerb(C, SX, SZ, SR + 0.35, gap, HUE.violet);
  // causeway slabs and paired obelisks at the threshold
  const slabs = [];
  for (let d = SR + 0.9; d < SR + 14; d += 1.6) { const [x, z] = at(gap, d); if (T.edge(x, z) > -1.5) break; slabs.push([x, z, -gap + Math.PI / 2]); }
  P.slabs(C, slabs, 4.4, HUE.violet);
  // low posts lining the causeway
  for (let d = SR + 6; d < SR + 13; d += 4.5) for (const s of [-1, 1]) {
    const [x, z] = at(gap, d), px = x - Math.sin(gap) * s * 4, pz = z + Math.cos(gap) * s * 4;
    if (T.edge(px, pz) > 0.6) { P.obelisk(C, px, -0.3, pz, -gap, 1.6, HUE.indigo, 0.7); claim(px, pz, 1.5); }
  }
  for (const s of [-1, 1]) {
    const [x, z] = at(gap + s * 0.45, SR + 1.8);
    P.obelisk(C, x, 0, z, -gap, 3.2, HUE.violet, 1);
    claim(x, z, 2);
  }
  // ring of obelisks standing in the lake, growing toward the back
  for (let i = 1; i < 10; i++) {
    const a = gap + (i / 10) * TAU, kb = 0.5 - 0.5 * Math.cos(a - gap);
    if (kb > 0.97) continue;
    const [x, z] = at(a, SR + 2.2);
    P.obelisk(C, x, -0.2, z, -a, 1.6 + kb * 4, i % 2 ? HUE.indigo : HUE.violet, 0.9 + kb * 0.3);
  }
  // the crown: colossal crystals fanning out behind Mewtwo
  const [cx, cz] = at(back, SR + 7), ix = -Math.cos(back), iz = -Math.sin(back);
  P.islet(C, cx, cz, 5.5);
  for (let i = -4; i <= 4; i++) {
    const f = i / 4, a = back + f * 0.6, [x, z] = at(a, SR + 7 + Math.abs(f) * 1.0);
    const len = 13 - Math.abs(f) * 6 + r(-0.8, 0.8), tx = -iz, tz = ix;
    crystal(C.gems, R, V(x, -1, z), V(tx * f * 1.1 - ix * 0.3, 1, tz * f * 1.1 - iz * 0.3), len, len * 0.13, i % 2 ? HUE.indigo : Math.abs(i) === 0 ? HUE.orchid : HUE.violet, 0.2 + (i + 4) * 0.07);
  }
  cluster(C.gems, R, V(cx + ix * 3, 0, cz + iz * 3), V(ix * 0.6, 1, iz * 0.6), 3.5, HUE.violet, 12, HUE.orchid);
  C.lightAt(cx + ix * 5, 6, cz + iz * 5, HUE.violet, 3, 26);
  C.halo(cx, 7, cz, 13, HUE.violet, 0.22); C.halo(cx, 4, cz, 6, HUE.orchid, 0.2);
  for (let i = 0; i < 40; i++) { const a = back + r(-1.3, 1.3), [x, z] = at(a, SR + r(11, 16)); pillar(C.decor, R, x, -1.5, z, r(1.2, 2.2), r(5, 13), C.rock, { vein: 0.8 }); }
  // lesser spires around the far shore
  for (let i = 0; i < 12; i++) {
    const a = gap + ((i + 0.5) / 12) * TAU, kb = 0.5 - 0.5 * Math.cos(a - gap);
    if (kb < 0.12 || kb > 0.9) continue;
    const [x, z] = at(a, SR + 6 + (i % 2) * 1.5);
    if (T.edge(x, z) < 3) continue;
    hero(x, z, 3 + kb * 5, i % 2 ? HUE.azure : HUE.violet, [-Math.cos(a) * 0.3, 1, -Math.sin(a) * 0.3], { alt: HUE.orchid, power: 1.6 });
  }
  // low crystals edging the platform behind Mewtwo
  for (let i = 0; i < 16; i++) {
    const a = back + (i / 15 - 0.5) * 2.6, [x, z] = at(a, SR + 1.0);
    crystal(C.gems, R, V(x, -0.2, z), V(Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5), r(0.8, 1.8), r(0.15, 0.25), i % 2 ? HUE.orchid : HUE.indigo);
  }
  C.moonShaft(mx, 0, mz, 3.2, [0.15, 1, -0.2], 20, 0xc8b0ff, { sky: false, power: 1.1, k: 0.12 });
  C.lightAt(SX, 8, SZ + 3, 0xb8b0ff, 0.9, 24);
  C.lightAt(mx, 2, mz, HUE.orchid, 1.0, 9);
  for (let i = 0; i < 8; i++) { const [x, z] = at((i / 8) * TAU, SR + 5); C.lightAt(x, 1, z, i % 2 ? HUE.indigo : HUE.violet, 1.0, 10); C.mist(x, 0.5, z, 7, HUE.violet, 0.08); }
  for (let i = 0; i < fx.count(220); i++) { const [x, z] = at(r(0, TAU), Math.sqrt(R()) * (SR + 8)); C.mote(x, r(0.4, 8), z, R() < 0.5 ? HUE.orchid : HUE.ice, { rise: 2, drift: 1, s: r(0.05, 0.11), k: 2.4 }); }
  for (let i = 0; i < fx.count(22); i++) { const a = back + r(-1.8, 1.8), [x, z] = at(a, SR + r(3, 10)); shard(C.gems, R, V(x, r(3, 9), z), r(0.7, 1.8), R() < 0.5 ? HUE.violet : HUE.ice); }

  const sigil = Math.min(SR - 1.5, SR - Math.hypot(mx - SX, mz - SZ) - 0.8);
  return {
    sigil, back,
    /** Shards circling above Mewtwo. */
    orbit(mat) {
      const obj = new THREE.Group(); obj.position.set(mx, 0, mz);
      const layers = [[8, 7.5, 3.8, 1.8, HUE.violet], [6, 4.5, 7, 1.2, HUE.ice]].map(([n, rad, y, len, col]) => {
        const M = new Mesh3(1024);
        for (let i = 0; i < n; i++) { const a = (i / n) * TAU; crystal(M, R, V(Math.cos(a) * rad, y + (i % 2) * 0.8, Math.sin(a) * rad), V(Math.cos(a) * 0.3, 1, Math.sin(a) * 0.3), len * (i % 2 ? 0.7 : 1), len * 0.2, col, 0.1 + i * 0.1, { both: true }); }
        const m = new THREE.Mesh(M.geometry(), mat); obj.add(m); return m;
      });
      return {
        obj,
        update(t, st) {
          layers.forEach((m, i) => {
            m.rotation.y = st.spin * (i ? -1.4 : 1);
            m.position.y = Math.sin(t * 0.9 + i) * 0.3 + st.awake * 1.0 - st.calm * (i ? 2 : 1.2);
            const s = 1 + st.awake * 0.2 + st.pulse * 0.3; m.scale.set(s, 1, s);
          });
        },
      };
    },
  };
}

export default { ceruleancave: { shell: false, doors: false, build } };
