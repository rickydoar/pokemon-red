import { G } from '../../../../../state.js';
import { shapeSet, bakeGrid } from '../../../../geo.js';
import { zapdosHere, player } from '../../layout/flags.js';
import { C, PI, HP, cnt, conc, plain } from '../../scene/plant/kit.js';
import { plantUniforms } from '../../scene/plant/mat.js';
import { buildDais } from '../../scene/plant/yard.js';
import { makeSigns, plate } from '../../scene/plant/landing.js';
import { makeFx } from '../../scene/plant/fx.js';
import { ROOMS, HALLS, WALLS, VAULT_WAY, MACHINES, DAIS, DAIS_H, INSIDE } from './layout.js';
import { makeContext } from './scene/core.js';
import { indoorUniforms, indoorMat, indoorSignMat, bake } from './scene/mat.js';
import { makeGrid, buildShell } from './scene/shell.js';
import * as T from './scene/props.js';

// Scenery inside the Power Plant, built with the kit of the yard outside.

const sign = (label, bg = '#2e4a50', fg = '#f0e4c8') => [384, 96, plate(label, bg, fg)];
const SIGNS = {
  g3: [256, 116, plate('GEN 3', '#2e4a50', '#f0e4c8')],
  exit: [320, 96, plate('EXIT', '#2a7a4a', '#f4fff0')],
  lift: sign('SERVICE LIFT', '#d8a830', '#26242c'),
  vault: sign('RESERVE VAULT', '#8a2e28', '#f4e8d0'),
  turbine: sign('TURBINE HALL'), yard: sign('SWITCHYARD', '#d8a830', '#26242c'), cables: sign('CABLE WAYS'),
  coil: sign('COIL ROOM', '#2e3a58'), control: sign('CONTROL', '#3a5a40'), pump: sign('PUMP GALLERY', '#7a3a30'),
  core: sign('CORE ACCESS', '#8a2e28', '#ffd860'), crew: sign('CREW ROOM', '#2e3a58'), store: sign('STORES', '#3a5a40'),
};

// The live cable in the floor that leads from the door to Zapdos.
const ROUTE = [[-36, 36], [-25, 36], [-25, 33.5], [6, 33.5], [6, 32.5], [11, 32.5], [11, 31], [30, 31], [35.5, 31], [35.5, 18.5], [43.5, 18.5], [43.5, 4.5], [28.5, 4.5], [28.5, -3.5], [20.5, -3.5], [20.5, 10.5], [6, 10.5], [6, 12], [-2.5, 12], [-2.5, 9], [-8.5, 9], [-8.5, 7], [-27.5, 7], [-27.5, -5.5], [-16.5, -5.5], [-16.5, -14.5], [-13, -14.5], [-13, -19.5], [14.5, -19.5], [14.5, -35], [22, -35], [22, -39.5]];

const box = ([a, b, c, d], o) => ({ rect: [(a + c) / 2, (b + d) / 2, (c - a) / 2, (d - b) / 2], ...o });

function furnish(P) {
  const S = INSIDE.spots;
  T.exitDoor(P, INSIDE.door[0], ROOMS.lobby[3]);
  T.board(P, ROOMS.lobby[0], S.board[1], HP);
  T.liftDoor(P, S.liftHome[0], ROOMS.lobby[1], 0, false);
  T.liftDoor(P, ROOMS.lift[2], S.lift[1], -HP, true);
  T.lockers(P, -30.5, ROOMS.lobby[3], PI, 4);
  T.lockers(P, -3, ROOMS.lockers[1], 0, 9);
  T.benches(P, -3, -43.5);

  const M = T.buildMachines(P, MACHINES);
  T.trench(P, ROUTE);
  T.trench(P, [[1, 2], [1, -4]], 1, C.arc);
  T.trench(P, [[-2, 5], [-5.5, 5], [-5.5, 10]], 0.6, C.arc);
  T.trench(P, [[4, 4], [7.5, 4], [7.5, 2]], 0.6, C.arc);

  buildDais(P);
  T.collector(P, DAIS[0], ROOMS.storm[1]);
  for (const s of [-1, 1]) T.trench(P, [[DAIS[0] + s * 10.5, -47], [DAIS[0] + s * 10.5, -45], [DAIS[0] + s * 6, -45]]);
  T.trench(P, [[DAIS[0], -51], [DAIS[0], -54]], 1.2);
  T.trench(P, [[30, -37], [30, -40], [26, -40]], 0.6);

  // overhead lines
  const of = (k) => M.filter((m) => m.kind === k);
  const [t1, t2, t3] = of('turbine'), [g1, g2] = of('gen'), [sp1, sp2, sp3, sp4] = of('spire');
  T.span(P, t1.tops[1], t2.tops[1]); T.span(P, t3.tops[1], g1.tops[0]); T.span(P, t1.tops[0], g2.tops[0]);
  T.span(P, of('transformer')[0].tops[1], of('bank')[0].tops[1]);
  for (const sp of [sp1, sp2]) P.arcs.push({ a: P.coilTop, b: sp.tops[0], rate: 0.35, w: 0.08, col: C.arc });
  P.arcs.push({ a: sp3.tops[0], b: P.masts[0].top, rate: 0.4, w: 0.08, col: C.volt }, { a: sp4.tops[0], b: P.masts[4].top, rate: 0.4, w: 0.08, col: C.volt });

  // cable ways
  T.loose(P, [[27.5, 20.3], [36, 20.2], [45.2, 20.2], [45.3, 10], [45.2, 2.8], [32, 2.8]]);
  T.loose(P, [[18.8, 20], [18.7, 14], [18.8, 6], [18.8, -5], [26, -5.2]]);
  T.loose(P, [[-41, -19], [-39.5, -17.5], [-38, -16]]);
  T.loose(P, [[-41, -11], [-40, -14], [-38.5, -15.5]], 2);
  for (const [x, z] of [[30, 18.5], [43.5, 12], [32, 4.5], [20.5, 0], [20.5, 16], [-20, 7], [-22, -5.5], [5, -19.5]]) {
    T.hangers(P, x + 1, z + 0.8);
    P.light(x, z, 0x90c0ff, 0.5, 7, true);
  }
  T.nest(P, S.raichu[0], S.raichu[1]);

  T.monitors(P, -33, ROOMS.control[3], PI, 10);
  T.vaultFrame(P, 38, 2, 4);

  // room signs
  T.wallSign(P, 'turbine', -19.5, ROOMS.turbine[1], 0, 3.6, 3.6);
  T.wallSign(P, 'yard', 23, ROOMS.yard[1], 0);
  T.wallSign(P, 'cables', 35.5, 16, 0);
  T.wallSign(P, 'coil', 18, 10.5, HP);
  T.wallSign(P, 'control', ROOMS.control[0], 7, HP);
  T.wallSign(P, 'pump', -12, ROOMS.pump[3], PI);
  T.wallSign(P, 'core', 8, -22, 0);
  T.wallSign(P, 'crew', -3, ROOMS.lockers[1], 0, 3.6);
  T.wallSign(P, 'store', -37, ROOMS.store[1], 0);

  for (const [x, z, k] of [[-40.8, 40.8, 0], [-20.8, 25.2, 1], [12.8, 40.8, 2], [21.2, 40.8, 3], [38.8, 27.2, 0], [38.8, 40.8, 1], [-8.8, 14.8, 2], [-40.8, 4, 1], [-7.2, -13.2, 3], [-22.8, -19.5, 0], [-31.2, -18.8, 2], [48.8, 35.8, 1], [-40.8, 24.8, 0], [34.8, -52.8, 3], [28.2, 19.8, 1]]) T.clutter(P, x, z, k);

  T.filler(P, P.grid, [[DAIS[0], ROOMS.storm[1], 12]]);

  // fill light in every room
  for (const [k, [a, b, c, d]] of Object.entries(ROOMS)) {
    const t = P.grid.themes[k], nx = Math.max(1, Math.round((c - a) / 12)), nz = Math.max(1, Math.round((d - b) / 12));
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) P.light(a + ((i + 0.5) * (c - a)) / nx, b + ((j + 0.5) * (d - b)) / nz, t.lamp, k === 'vault' ? 0.35 : 0.55, 11, k === 'storm');
    if (k !== 'vault' && k !== 'lobby' && k !== 'lockers') P.sparks.push({ p: [(a + c) / 2, 0.3, (b + d) / 2], n: 10, r: Math.min(c - a, d - b) / 2, rise: 3.5 });
  }

  // flat debris
  const K = P.F, rooms = Object.values(ROOMS);
  for (let i = 0; i < cnt(160); i++) {
    const r = HALLS[i % HALLS.length], R = i % 2 ? r : rooms[i % rooms.length];
    const x = K.rnd(R[0] + 0.5, R[2] - 0.5), z = K.rnd(R[1] + 0.5, R[3] - 0.5);
    if (R === ROOMS.lockers || R === ROOMS.lobby || (x > ROOMS.vault[0] && z < VAULT_WAY[3] && z > ROOMS.vault[1] - 1) || P.D.walk.d(x, z, 4) > -0.6 || Math.hypot(x - DAIS[0], z - DAIS[1]) < 8) continue;
    if (i % 5 === 0) { plain(K, 0xd8d0b8); K.rbox(x, 0.05, z, 0.3, 0.01, 0.4, 0, K.R() * 3, 0, { b: 0 }); continue; }
    for (let j = 0; j < 3; j++) { const s = K.rnd(0.08, 0.2); conc(K, K.vary(j % 2 ? C.brick : C.concrete, 0.1)); K.rbox(x + K.rnd(-0.5, 0.5), 0.04, z + K.rnd(-0.5, 0.5), s * 1.5, 0.08, s, 0, K.R() * 3, 0, { b: 0 }); }
  }
}

// Wall stretches kept free of dressing for the fittings above.
const KEEP = [[-36, 42, 3], [-30.5, 42, 1.5], [-31.5, 30, 2.5], [46, -42, 2.5], [-42, 33.5, 2], [22, -54, 8], [-33, 13, 5], [38, 2, 3], [-19.5, 24, 2], [23, 26, 1.5], [35.5, 16, 1.5], [18, 10.5, 1.5], [-42, 7, 1.5], [-12, -12, 1.5], [8, -22, 1.5], [-3, -48, 3.5], [-37, 19, 1.5]];

export default {
  powerplant: {
    shell: false, doors: false,
    build(ctx) {
      const { A, D } = ctx, grid = makeGrid(), signs = makeSigns(SIGNS, 2048);
      const P = makeContext(A, D, signs, { grid, dais: DAIS, daisH: DAIS_H, zapdos: INSIDE.spots.zapdos, yard: ROOMS.storm, cx: 0, arcRange: 45 });
      buildShell(P, grid, KEEP);
      furnish(P);

      const { box: B } = grid, bb = [B.x0, B.z0, B.x0 + B.w, B.z0 + B.d];
      const openSet = shapeSet([...Object.values(ROOMS), ...HALLS].map((r) => box(r)).concat(WALLS.map((r) => box(r, { cut: true }))), 12);
      const mach = shapeSet(MACHINES.map(([x, z, hw, hd]) => ({ rect: [x, z, hw, hd] })), 6);
      const open = bakeGrid(bb, 0.5, (x, z) => openSet.d(x, z, 10)), md = bakeGrid(bb, 0.5, (x, z) => mach.d(x, z, 4));
      const U = { ...plantUniforms([DAIS[0], 0, DAIS[1], DAIS[2]], [P.coilTop[0], P.coilTop[1] - 1, P.coilTop[2], 14]), ...indoorUniforms(B) };
      bake(U, B, { edge: (x, z) => Math.max(open(x, z), -md(x, z)), band: (x, z) => 1 - md(x, z) / 1.2, open }, P.lights);
      const fx = makeFx(P, U, zapdosHere);
      P.finish(indoorMat(U), indoorSignMat(signs.tex, U));
      ctx.part({ object: fx.object, update: fx.update });

      const focus = U.uInFocus.value, view = U.uInView.value;
      const aim = (cam) => {
        const p = player(); if (!p) { focus.w = 0; return; }
        if (!cam || G.freeCam) { focus.set(p.x, 0, p.z, 0); return; }
        const dx = p.x - cam.position.x, dz = p.z - cam.position.z, h = Math.hypot(dx, dz);
        if (h > 0.3) view.set(dx / h, dz / h, h, cam.position.y / h); else view.w = 4;
        focus.set(p.x, 0, p.z, 1);
      };
      A.arrive = () => {
        fx.sync();
        const p = player(), c = G.cam; if (!p || !c) return;
        const h = Math.cos(c.pitch) * c.dist;
        view.set(-Math.sin(c.yaw), -Math.cos(c.yaw), h, (1.45 + Math.sin(c.pitch) * c.dist) / Math.max(h, 0.3));
        focus.set(p.x, 0, p.z, G.freeCam ? 0 : 1);
      };
      A.onEvent = (name, arg) => fx.event(name, arg);
      A.plantFx = U;
      A.updaters.push((dt, t, cam) => aim(cam));
    },
  },
};
