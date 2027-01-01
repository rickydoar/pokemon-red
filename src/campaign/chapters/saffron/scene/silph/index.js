import * as THREE from 'three';
import { G } from '../../../../../state.js';
import { clamp, smooth, ease, angDiff } from '../../../../../core.js';
import { makeEnv, mixEnv } from '../../../../../hd/light.js';
import { setLight, glassMat, addMat, shadeMat, mesh, eventTimer } from '../../../../../hd/rooms/civic/kit.js';
import { floraMat, floraDepth } from '../../../../../hd/rooms/civic/flora.js';
import { particles, wave, setA } from '../../../../../hd/rooms/civic/fx.js';
import { F as FLAG, has, freed } from '../../layout/plan.js';
import { Builder, C } from './kit.js';
import { uniforms, surfaceMat, decalMat, floorMat, windowMat, fxMat, waterMat, cityMat, LIGHTS } from './mats.js';
import { getAtlas, skyline } from './art.js';
import { analyse } from './layout.js';
import { planWalls, buildShell, buildFloor, buildCity } from './shell.js';
import { planCuts, buildWays, buildPads, shutter, shutterFrames } from './features.js';
import { furnish } from './place.js';
import { ROOMS, dressPanels } from './rooms.js';
import { dressOccupation } from './rocket.js';
import { DUNGEONS, FLOORS as TABLE } from '../../../../dungeons/floors.js';

// Generates the interior of one Silph Co. floor from its plan.

const TOWER = DUNGEONS.silph.floors;
const NOS = TOWER.map((f) => f.floor);
// Looks of the three original floors. Added floors pass their own `theme`.
const STYLES = {
  silph1: { sky: 0, seed: 101, key: 0xfff2e0, tall: 4.6, drop: 1.2, core: 0x8e9bb0, coreTop: 0x56647e, trim: C.blue, dado: 0xb8c8dc, sun: 0xfff0d0, coreGlow: 0x60b0ff, coreKinds: ['garden', 'garden', 'vent', 'pillar', 'sky', 'duct'], leaf: ['green', 'cool'], air: 0xb8d4ec, haze: 0.18, lit: 0.05, calm: 0x70c8ff },
  silph2: { sky: 1, seed: 118, key: 0xf4f8ff, tall: 4.6, drop: 26, core: 0x8494aa, coreTop: 0x46546e, trim: 0x2f7a9a, dado: 0xb4ccd8, sun: 0xf0f6ff, coreGlow: 0x50e0d0, coreKinds: ['vent', 'duct', 'duct', 'grid', 'sky', 'pillar'], leaf: ['cool', 'green'], air: 0xb4cce8, haze: 0.35, lit: 0.08, calm: 0x60e0e8 },
  silph3: { sky: 2, seed: 135, key: 0xffe6c8, tall: 5.0, drop: 60, core: 0x9a94a0, coreTop: 0x3e4660, trim: C.navy, dado: 0xc8c0b4, sun: 0xffd8a0, coreGlow: 0xffc860, coreKinds: ['garden', 'pool', 'garden', 'pillar', 'sky'], leaf: ['ginkgo', 'green', 'warm'], air: 0xe8c8c0, haze: 0.45, lit: 0.25, calm: 0xffc870 },
};

const envFor = (F) => ({
  calm: makeEnv({ sunDir: [0.42, 1.0, 0.55], sunColor: F.key || 0xfff2e0, sunPower: 1.75, ambSky: [0.56, 0.58, 0.68], ambGround: [0.44, 0.42, 0.44], charFill: [0.1, 0.1, 0.1], cloudShadow: 0, wind: 0.1, shafts: 0, grade: 0.5, fogDensity: 0, vignette: 0.04 }),
  held: makeEnv({ sunDir: [0.42, 1.0, 0.55], sunColor: F.heldKey || 0xe4e6ff, sunPower: F.heldPower || 1.3, ambSky: [0.48, 0.5, 0.64], ambGround: [0.42, 0.38, 0.44], charFill: [0.2, 0.18, 0.2], cloudShadow: 0, wind: 0.1, shafts: 0, grade: 0.5, fogDensity: 0, vignette: 0.14, bloom: 1.2 }),
});

/**
 * theme: overrides for the floor's look. rooms: extra recipes by kind. dress(B, L, F): fixtures placed before furniture.
 * F.level is the index in the tower, F.no this floor's label ('7F'), F.nos and F.order cover every floor.
 */
export function buildFloorScene(ctx, { AT, theme, rooms, dress }) {
  const { A, D } = ctx, t0 = performance.now();
  const fl0 = TABLE[D.id] || TOWER[0], level = fl0.index;
  const base = STYLES[fl0.id] || STYLES[level < 4 ? 'silph1' : level < 8 ? 'silph2' : 'silph3'];
  const F = { ...base, ...(fl0.isNew ? { sky: level < 3 ? 0 : level < 8 ? 1 : 2, drop: 6 + level * 5.4, seed: 200 + level * 23 } : {}), ...theme, level, no: fl0.floor, title: fl0.title, nos: NOS, order: DUNGEONS.silph.ids };
  const L = analyse(D, AT, F.seed);
  const B = new Builder(F.seed, getAtlas());

  planWalls(L, F.tall, F.looks);
  planCuts(L, F, F.order);
  shutterFrames(B, L, D);
  buildWays(B, L, F);
  buildPads(B, L);
  for (const r of L.rooms) r.f = furnish(B, r);
  if (D.liftAt) L.at(D.liftAt[0], D.liftAt[1])?.disc?.(D.liftAt[0], D.liftAt[1], 1.5, 'arrive');
  dress?.(B, L, F);
  for (const r of L.rooms) (rooms?.[r.kind] || ROOMS[r.kind] || ROOMS.office)(r.f, F);
  buildShell(B, L, F);
  for (const r of L.rooms) dressPanels(B, r);
  dressOccupation(B, L, F);

  for (const c of B.cols) c[0] === 'r' ? A.rect(c[1], c[2], c[3], c[4], c[5]) : A.circ(c[1], c[2], c[3]);

  // ---- materials and meshes
  const u = uniforms([F.calm]);
  const tex = B.A.texture(); tex.needsUpdate = true; // floors built later add signs to the shared atlas
  const mat = surfaceMat(u), dec = decalMat(u, tex), fx = fxMat();
  const add = (parent, K, m, name, cast = false, recv = true, order_ = 0) => {
    const geo = K.isBufferGeometry ? K : K.n ? K.geometry() : null;
    if (!K.isBufferGeometry) K.release();
    if (!geo) return null;
    const o = mesh(geo, m, cast, recv); o.name = 'silph-' + name; o.renderOrder = order_;
    o.matrixAutoUpdate = false; parent.add(o); return o;
  };
  const root = new THREE.Group(); root.name = 'silph'; A.scene.add(root);
  const layer = (l, name, fxm = fx) => {
    const g = new THREE.Group(); g.name = 'silph-' + name; root.add(g);
    add(g, l.K, mat, name, true, true); add(g, l.T, dec, name + '-decal');
    add(g, l.L, addMat(), name + '-light', false, false, 3); add(g, l.G, glassMat(), name + '-glass', false, false, 4);
    const x = add(g, l.X, fxm, name + '-fx', false, false, 5); if (x) x.geometry.boundingSphere.radius += 4;
    return g;
  };
  const flora = B.base.K.flora.build();
  const fl = buildFloor(L, F);
  add(root, fl.geo, floorMat(u, fl.tex, fl.mask), 'floor');
  add(root, B.S, mat, 'shell');
  add(root, B.W, windowMat(u, skyline(F.sky), 34), 'windows', false, false);
  add(root, B.D, shadeMat(), 'shade', false, false, 1);
  add(root, B.Wa, waterMat(), 'water', false, false, 2);
  if (flora) add(root, flora, floraMat(u, LIGHTS), 'flora', true, true).customDepthMaterial = floraDepth();
  add(root, buildCity(L, F), cityMat(u, { air: F.air, ground: -F.drop, haze: F.haze, lit: F.lit }), 'city', false, false);
  layer(B.base, 'props');
  const rocket = layer(B.rocket, 'rocket'), calm = layer(B.calm, 'calm');
  let cell = null, cellFx = null;
  if (B.cell) {
    cellFx = fxMat(); cell = layer(B.cell, 'cell', cellFx);
    for (const o of cell.children) o.matrixAutoUpdate = true;
  }

  // ---- shutters
  const doors = shutter(mat);
  for (const b of D.blocks || []) if (b.card || b.kind === 'gate') b.model = doors.model;

  // ---- celebration when the president is rescued
  const ev = eventTimer(3.2);
  let party = null;
  if (B.cellAt) {
    const [x, z] = B.cellAt;
    party = {
      a: particles({ n: 70, box: [5, 6, 4], size: 0.22, col: 0xffd070, k: 2.4, speed: 0.4, shape: 1, swirl: 3, drift: 0.2, seed: 21 }),
      b: particles({ n: 50, box: [7, 6, 6], size: 0.18, col: 0x80c8ff, k: 2.2, speed: 0.35, shape: 1, swirl: -2, drift: 0.3, seed: 22 }),
      w: wave(0xffd890),
    };
    party.a.position.set(x, 0, z + 3); party.b.position.set(x, 0, z + 6); party.w.position.set(x, 0.06, z);
    for (const o of Object.values(party)) { setA(o, 0); root.add(o); }
  }

  // ---- state
  const E = envFor(F), env = A.light.env;
  const cCalm = new THREE.Color(F.calm), cHeld = new THREE.Color(0xff3a28), bgC = new THREE.Color(F.air), bgH = new THREE.Color(F.air).multiplyScalar(0.6);
  A.scene.background = new THREE.Color(F.air);
  if (A.light.sun) A.light.sun.shadow.camera.far = 45;
  let alert = freed() ? 0 : 1, hold = has(FLAG.giovanni) || freed() ? 0 : 1;

  const cam = (A.cam = { pitch: 0.95, dist: 15, maxDist: 20, maxYaw: 0.5, minPitch: 0.6, ...A.cam });
  const near = [];
  const apply = (t) => {
    u.uAlert.value = alert;
    rocket.visible = alert > 0.5; calm.visible = !rocket.visible;
    mixEnv(env, E.calm, E.held, alert);
    const beat = 0.5 + 0.5 * Math.sin(t * 4.2);
    if (alert > 0) env.ambGround.r += 0.05 * beat * alert;
    u.uPal.value[0].lerpColors(cCalm, cHeld, alert).multiplyScalar(1 - alert * 0.45 * (1 - beat));
    A.scene.background.lerpColors(bgC, bgH, alert);
    if (cell) {
      cell.visible = hold > 0.01; cellFx.uniforms.uA.value = hold;
      const s = Math.max(0.001, ease.io(clamp(hold * 1.2, 0, 1)));
      for (const o of cell.children) o.scale.y = s;
    }
    // hand the six shader lights to the sources nearest the view
    const P = G.cam?.look || G.player || { x: 0, z: 0 };
    near.length = 0;
    for (const l of B.lights) {
      const k = l.alert ? alert * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 4.2 + l.ph)) ** 2) : l.cell ? hold : l.pulse ? 0.85 + 0.15 * Math.sin(t * 3 + l.x) : 1;
      if (k < 0.02) continue;
      l.d = Math.hypot(l.x - P.x, l.z - P.z) - l.r * 0.5; l.kk = k;
      if (l.d < 26) near.push(l);
    }
    near.sort((a, b) => a.d - b.d);
    for (let i = 0; i < 6; i++) {
      const l = near[i];
      if (!l) { u.uLC.value[i].set(0, 0, 0, 0); continue; }
      const fade = 1 - smooth(16, 24, l.d);
      setLight(u, i, l.x, l.y, l.z, l.r, l.calm && alert < 0.5 ? l.calm : l.col, l.k * l.kk * fade);
    }
  };
  const limitCam = (snap) => {
    const c = G.cam; if (!c || G.area !== A || G.freeCam) return;
    const y = angDiff(0, c.yaw);
    c.yaw = snap ? 0 : clamp(y, -cam.maxYaw, cam.maxYaw);
    c.pitch = Math.max(c.pitch, cam.minPitch);
  };
  const sync = (dt, t, snap) => {
    const wa = freed() ? 0 : 1, wh = has(FLAG.giovanni) || freed() ? 0 : 1;
    const step = (v, w, rate) => (snap ? w : v + clamp(w - v, -dt * rate, dt * rate));
    alert = step(alert, wa, 0.7); hold = step(hold, wh, 1.1);
    apply(t || 0);
  };
  A.arrive = () => { doors.reset(); ev.on = false; if (party) for (const o of Object.values(party)) setA(o, 0); sync(0, 0, true); limitCam(true); };
  A.onEvent = (name, arg) => {
    if (name === 'door') doors.unlock(arg);
    else if (name === 'freed') ev.fire();
  };
  const update = (dt, t) => {
    sync(dt, t, false); doors.sync(dt); limitCam(false);
    if (party && (ev.on || party.w.visible)) {
      ev.step(dt);
      const k = ev.on ? smooth(0, 0.1, ev.k) * (1 - smooth(0.6, 1, ev.k)) : 0;
      setA(party.a, k); setA(party.b, k);
      const w = ev.on ? clamp(ev.k * 2.2, 0, 1) : 1;
      party.w.scale.setScalar(1 + ease.out(w) * 16); setA(party.w, (1 - w) * 1.5);
    }
  };
  sync(0, 0, true);
  A.updaters.push(update);
  A.silph = { ms: Math.round(performance.now() - t0), rooms: L.rooms };
}
