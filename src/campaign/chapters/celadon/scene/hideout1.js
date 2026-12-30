import * as THREE from 'three';
import { has } from '../layout/common.js';
import { ROOMS, MAZE, AT } from '../layout/hideout1.js';
import { notice } from '../../../../hd/rooms/civic/paint.js';
import { M, PI, HP, C, FXM, FLOOR, latch, rBadge, rFlat, hazard, hazardFlat, flatRing, ease, particles, wave, beam, setA } from './rocket-kit.js';
import * as art from './rocket-art.js';
import { createBase, furnish, generator, wallLift, stairsUp, sign, banner, stencil, monitorBank, wallLamp, papers, steelCrate, clutter, cables, floorVent } from './rocket-base.js';
import { spinnerHall, paintHall } from './rocket-spinners.js';

// Rocket Hideout, upper floor.

const unlocked = () => has('liftkey') || has('scope');

function build(ctx) {
  const { D } = ctx, hall = paintHall(MAZE, { field: '#454c66', pad: '#c8ccd8' });
  const up = D.portals.hideout_in, down = D.portals.hideout_down;
  const [hx0, hz0, hx1] = MAZE.hall, GEN = [-25, 22.5, -9, 27];
  const room = createBase(ctx, {
    seed: 12, rooms: ROOMS, spinCol: 0xff4030, tall: 4,
    floors: {
      lobby: ['#7a8094', FLOOR.plate], neck: ['#6a7084', FLOOR.grate], north: ['#747a8e', FLOOR.plate],
      westA: ['#5e6478', FLOOR.grate], westB: ['#5e6478', FLOOR.grate], westC: ['#5e6478', FLOOR.grate], store: ['#7a7468', FLOOR.plate],
      eastA: ['#6c7286', FLOOR.plate], office: ['#5a4a5c', FLOOR.carpet], eastB: ['#646a7e', FLOOR.grate], vault: ['#6a6a70', FLOOR.plate],
    },
    paint(g) {
      const lane = (x0, z0, x1, z1, c = '#d8a030') => { g.fillStyle = c; g.fillRect(x0, z0, x1 - x0, z1 - z0); };
      // guide lanes
      lane(-1.6, 16, 1.6, 32, '#8a3a44'); lane(-1.75, 16, -1.6, 32); lane(1.6, 16, 1.75, 32);
      lane(-1.6, -30, 1.6, -16, '#8a3a44'); lane(-1.75, -30, -1.6, -16); lane(1.6, -30, 1.75, -16);
      lane(8, -25.4, 22, -25.25); lane(8, -21.75, 22, -21.6);
      lane(-25, 18.6, -9, 18.75); lane(-25, 30.75, -9, 30.9);
      // office rug
      lane(23, -31, 35, -15, '#6e3a48'); g.strokeStyle = '#c8a050'; g.lineWidth = 0.15; g.strokeRect(23.4, -30.6, 11.2, 15.2);
      lane(24.5, 3.6, 33.4, 3.8); lane(24.5, 12.2, 33.4, 12.4); lane(33.2, 3.6, 33.4, 12.4);
      g.fillStyle = '#c8a050'; g.fillRect(-39.2, 19.8, 9, 0.2); g.fillRect(-39.2, 19.8, 0.2, 10.4);
      hall.color(g);
    },
    mask: (g) => hall.mask(g),
    height(side, rm) {
      if (rm === 'hall' && side === 'n') return 4.6;
      if (rm === 'westC' && side === 'n') return 2.6;
      if (rm === 'westA' && side === 'n') return 1.2;
      if (rm === 'vault' && side === 'n') return 3.2;
      if (rm === 'north' && side === 'n') return 4.6;
    },
    gaps: [[-3.4, -30.5, 3.4, -29.5], [-2.2, 31.5, 2.2, 32.5]],
    reserved: [[-6, -30, 2], [6, -30, 2], [-6.5, 20, 2], [24.3, -32, 1.5], [-13, -16, 4.5], [13, -16, 4.5], [29, -32, 3.2], [34, -32, 2], [24, 3, 1.5], [32.5, 3, 1.5], [-17, 18, 2], [-34.5, 19, 2]],
    keepOut: [[-21, 24.7, 5], [-13, 24.7, 5], [0, -32, 5], [0, 34, 4]],
    lights: [[0, 4, 25, 12, 0xffd8c0, 0.35], [0, 5, 0, 20, 0x8090ff, 0.3], [0, 4, -26, 10, 0xff6050, 0.4], [29, 4, -23, 12, 0xffd0a0, 0.45], [28, 4, 8, 10, 0x60c0ff, 0.4], [-17, 3, 25, 12, 0xff7040, 0.45]],
  });
  const { B, K, A } = room;

  // ---- lobby
  stairsUp(room, up.x, ROOMS.lobby[3]);
  stencil(B, 'B1F', -5, 25.5, 4, 1.6, '#e8e4dc');
  K.m(C.ink); K.cyl(5, 0, 26.5, 2.1, 2.1, 0.015, 40, { b: 0 });
  K.m(C.steelLight, M.metal); flatRing(K, 5, 0.02, 26.5, 1.85, 2.05, 40);
  K.m(C.red, M.gloss); rFlat(K, 5, 0.015, 26.5, 2.5);
  hazardFlat(K, 0, 0.012, 19.6, 8, 0.5);
  // memo on a low stand just south of its spot, outside the walkable floor
  const [mx, mz] = AT.notes;
  B.at(mx, 0, ROOMS.lobby[3] + 0.3, 0, () => {
    K.m(C.dark, M.metal); K.box(0, 0.7, 0, 1.8, 0.4, 0.7, { b: 0.04 });
    B.at(0, 0.95, 0, 0, () => {
      K.m(0xa87848, 0, 'wood'); K.box(0, 0, -0.04, 1.6, 1.0, 0.08, { b: 0.02 });
      B.dec(B.art('memo', 256, 160, notice(8)), 0, 0, 0.006, 1.45, 0.88, 0, 1.2);
    }, -1.0);
    B.glint(0.5, 1.4, 0, 0xfff0c0, 0.4, 2, 0.2, 0.5);
  });
  papers(B, mx + 0.6, 0.01, mz - 0.2, 3);
  B.at(-6.5, 0, 20, 0, () => {
    sign(B, 'SPINNER HALL', 0, 3.0, 3.6, 0.8, { warn: true, fg: '#f2b632' }, 0.2);
    monitorBank(B, 0, 1.75, 3, 1);
  });
  for (const s of [-1, 1]) { // gate posts at the neck
    K.m(C.dark, M.metal); K.box(s * 4.4, 1.2, 19.6, 0.8, 2.4, 0.8, { b: 0.06 });
    hazard(K, s * 4.4, 1.2, 20.005, 0.7, 0.5);
    B.E.set(0xffa020, 2.4, FXM.blink, s > 0 ? 0.5 : 0, 1).ball(s * 4.4, 2.55, 19.6, 0.2, 0.2, 0.2, 10, 6, { ao: 0 });
    B.orb(s * 4.4, 2.6, 19.6, 0xffa020, 1.2, 0.5);
  }

  // ---- west service loop
  generator(B, GEN);
  B.at(-17, 0, 18, 0, () => sign(B, 'GENERATOR', 0, 1.9, 3.4, 0.7, { warn: true, fg: '#f2b632' }));
  B.at(-34.5, 0, 19, 0, () => sign(B, 'STORAGE', 0, 2.6, 3.2, 0.75));
  stencil(B, 'KEEP CLEAR', -33.5, 25, 4, 0.9, '#f2b632');

  // ---- spinner hall backdrop
  for (const s of [-1, 1]) B.at(s * 13, 0, hz0, 0, () => {
    K.m(C.dark, M.metal); K.box(0, 2.4, 0.15, 4.4, 4.8, 0.3, { b: 0.06 });
    rBadge(K, 0, 2.5, 0.3, 1.6, { glow: 1.9, d: 0.14 });
    B.glowHalo(0, 2.5, 0.32, 3.6, 3.4, 0xff2a20, 0.45, 1.2);
    B.glowPool(0, 2.5, 4, 3, 0xff3020, 0.25, 0.06);
    for (const e of [-1, 1]) { banner(B, e * 3.3, 4.2, 1.4, 3.2, 0.35); }
  });
  for (const x of [hx0 + 0.6, hx1 - 0.6]) for (let z = hz0 + 4; z < 16; z += 6) B.E.set(0xff4030, 1.6, FXM.chase, z / 12, 0.5).box(x + Math.sign(x) * 0.9, 1.95, z, 0.2, 0.08, 1.6, { b: 0 });
  spinnerHall(room, MAZE);

  // ---- north lobby and lift
  const lift = wallLift(room, down.x, ROOMS.north[1], 'B2');
  hazardFlat(K, 1.5, 0.012, -16.4, 8, 0.4);
  for (const s of [-1, 1]) B.at(s * 6, 0, -30, 0, () => { if (s < 0) sign(B, 'LOCKERS', 0, 3.3, 2.8, 0.65); else monitorBank(B, 0, 3.4, 1, 2); });

  // ---- east office
  const [bx] = AT.board;
  B.at(bx, 0, ROOMS.office[1], 0, () => {
    K.m(C.wood, 0, 'wood'); K.box(0, 2.0, 0.15, 4.6, 2.5, 0.14, { b: 0.04 });
    B.dec(B.art('opsb', 480, 320, art.opsMap(false)), -0.75, 2.0, 0.226, 2.8, 2.2, 0, 1.15);
    B.dec(B.art('memo', 256, 160, notice(8)), 1.4, 2.45, 0.226, 1.4, 1.1, 0, 1.15);
    B.dec(B.art('silph', 256, 128, art.plate('OP. SILPH', { mark: false, bg: '#a01c24' })), 1.4, 1.4, 0.226, 1.4, 0.7, 0, 1.15);
    wallLamp(B, 0, 3.55, 0xffe0b0, 3);
  });
  B.at(24.3, 0, -32, 0, () => { B.K.m(C.ink); B.K.box(0, 2.3, 0.15, 3.0, 1.9, 0.16, { b: 0.04 }); B.dec(B.art('cctv', 384, 224, art.cctv), 0, 2.3, 0.236, 2.8, 1.7, 1, 1.3); B.glowHalo(0, 2.3, 0.1, 2.6, 2, 0x60c0a0, 0.25); });
  stencil(B, 'OFFICE', 18, -23.5, 3.4, 0.9, '#e8e4dc');

  // ---- vault
  B.at(32.5, 0, 3, 0, () => { // open vault door
    K.m(C.dark, M.metal); K.disc(0, 1.6, 0.05, 1.45, 0.2, 32);
    K.m(C.steelLight, M.metal); K.disc(0, 1.6, 0.25, 1.2, 0.2, 32);
    K.m(C.gold, M.metal); K.torus(0, 1.6, 0.55, 0.5, 0.06, 20, 6);
    for (let i = 0; i < 3; i++) K.rbox(0, 1.6, 0.55, 1.3, 0.08, 0.08, 0, 0, i * 1.047, { b: 0 });
    K.m(C.dark, M.metal); for (let i = 0; i < 10; i++) K.ball(Math.cos(i * 0.628) * 1.0, 1.6 + Math.sin(i * 0.628) * 1.0, 0.46, 0.07, 0.07, 0.04, 6, 4);
  });
  B.at(24.2, 0, 3, 0, () => sign(B, 'VAULT', 0.4, 2.85, 2.2, 0.55, { warn: true, fg: '#f2b632' }));
  stencil(B, 'EVIDENCE', 28.5, 6.5, 4, 0.9, '#f2b632');
  // stacked loot outside the vault's east wall
  for (let i = 0; i < 4; i++) { steelCrate(K, 36 + (i % 2) * 0.3, -1.2, 4.5 + i * 2.2, 1.6, 2.2 + (i % 2) * 0.5, 1.6, i % 2 ? 0x8a3a3a : 0x56627a); }
  for (let i = 0; i < 6; i++) { K.m(C.gold, M.metal); K.box(36.3 + (i % 3) * 0.01, 1.6 + Math.floor(i / 3) * 0.2, 6.4 + (i % 3) * 0.35, 0.8, 0.2, 0.3, { b: 0.04 }); }

  furnish(room);
  for (const c of [
    ['bench', 8.55, 25, -HP], ['bench', 8.55, 28.3, -HP], ['cooler', -8.55, 24.7, HP],
    ['shelf', -33.5, 19.5, 0], ['shelf', -31, 19.5, 0], ['drums', -39.45, 25, HP], ['crate', -31, 30.2, 0], ['drums', -34.5, 30.4, 0],
    ['console', -7.45, -25, HP], ['console', -7.45, -22.6, HP], ['server', -7.4, -19.5, HP], ['bench', 7.55, -19, -HP],
    ['server', 35.4, -27.5, -HP], ['server', 35.4, -26.2, -HP], ['shelf', 35.5, -18, -HP], ['study', 27.5, -27.5, 0], ['cooler', 22.5, -27.5, HP], ['bench', 24, -14.5, PI], ['console', 35.45, -15.5, -HP],
    ['gold', 33.4, 6.5, -HP], ['shelf', 27, 12.5, PI], ['crate', 25.2, 12.2, 0],
  ]) clutter(room, ...c);
  cables(K, [[-25, 21.5], [-22, 21.8], [-18, 21.6], [-14, 21.9], [-9.5, 21.7]]);
  cables(K, [[24, 5], [25.5, 5.5], [25.8, 8], [25, 11]]);
  for (const [x, z] of [[-5, 22.5], [5, 30], [-4.5, -18.5], [4.5, -22], [-12, 29.2], [28.5, -6]]) floorVent(B, x, z);
  floorVent(B, -17, 20.3, 3, 0.8, 0xff5020); floorVent(B, -20, 29.2, 3, 0.8, 0xff5020);

  // ---- lift state
  const ring = room.add(wave(0x40f080), down.x, 0.08, down.z + 1); setA(ring, 0);
  const col = room.add(beam(1.6, 1.8, 4, 0x40f080), down.x, 0, down.z + 0.5); setA(col, 0);
  const L = latch(room, unlocked, 1.6, (k) => {
    lift(ease.io(k));
    const f = k > 0 && k < 1 ? Math.sin(k * PI) : 0;
    setA(ring, f * 1.5); ring.scale.setScalar(1 + k * 5); setA(col, f);
  }, () => A.fx?.burst(new THREE.Vector3(down.x + 2.7, 1.5, -29.6), 0x40f080, 30, 4));
  room.on('lift', () => L.fire());

  room.add(particles({ n: 40, box: [16, 4, 14], size: 0.06, col: 0xff9080, k: 1.2, speed: 0.05, drift: 0.6, alpha: 0.5, seed: 4 }), 0, 0.2, 0);
  room.add(particles({ n: 16, box: [6, 2.5, 1], size: 0.08, col: 0xff8040, k: 1.6, speed: 0.3, drift: 0.3, seed: 6 }), -17, 1.5, 24.7);
  room.finish();
}

export default { shell: false, doors: false, build };
