import { LEVELS } from '../layout.js';
import { PI, HP, FXM, FLOOR, floorCode, hazardFlat, particles } from '../../../scene/rocket-kit.js';
import * as art from '../../../scene/rocket-art.js';
import { createBase, furnish, generator, wallLift, stairsUp, sign, banner, stencil, monitorBank, clutter, cables, floorVent, papers } from '../../../scene/rocket-base.js';
import { spinnerHall, paintHall } from '../../../scene/rocket-spinners.js';
import { floorPlate, board, stand, posts, warTable, radioDesk, expressBay, bigScreen } from './props.js';

// B3F: the Operations Floor, with the supply room, the express lift and a listening post.

const { rooms: R, maze, at: AT } = LEVELS.hideout_b3;

function build(ctx) {
  const { D } = ctx, hall = paintHall(maze, { field: '#3c4c5c', pad: '#c4d0d4', edge: '#40c8a0' });
  const up = D.portals.hideout_down2, down = D.portals.hideout_down3;
  const room = createBase(ctx, {
    seed: 47, rooms: R, spinCol: 0x30e0a0, tall: 4,
    pal: { wall: 0x6e8088, panel: 0x8c9ea8, dark: 0x34424e, floor: '#66747e', lamp: 0xc8fff0 },
    light: { sunColor: 0xdcf4ff, ambSky: [0.48, 0.56, 0.7], ambGround: [0.34, 0.36, 0.42] },
    floors: {
      landing: ['#6e7a86', FLOOR.plate], neck: ['#606c78', FLOOR.grate], north: ['#6a7080', FLOOR.plate],
      westA: ['#6a7680', FLOOR.plate], supply: ['#747a80', FLOOR.plate], eastA: ['#606c78', FLOOR.grate], express: ['#667080', FLOOR.plate],
      northA: ['#606c78', FLOOR.grate], radio: ['#4e5668', FLOOR.carpet],
    },
    paint(g) {
      const lane = (x0, z0, x1, z1, c = '#d8a030') => { g.fillStyle = c; g.fillRect(x0, z0, x1 - x0, z1 - z0); };
      lane(-1.4, 10, 1.4, 23, '#7a3440'); lane(-1.55, 10, -1.4, 23); lane(1.4, 10, 1.55, 23);
      lane(-7.6, -21, -4.4, -10, '#8a1a2a'); lane(-7.6, -21, -7.45, -10, '#d8a848'); lane(-4.55, -21, -4.4, -10, '#d8a848');
      // guide line to the express lift
      lane(1.6, 19.1, 13.15, 19.4, '#40c0e0'); lane(12.85, 17.6, 13.15, 19.4, '#40c0e0');
      lane(-10, 17.5, -6, 17.65); lane(-10, 20.85, -6, 21);
      g.strokeStyle = '#d8a030'; g.lineWidth = 0.16; g.strokeRect(-19.5, 16.5, 8, 7);
      g.strokeStyle = '#40c8a0'; g.lineWidth = 0.12; g.strokeRect(7, -22, 10, 8);
      hall.color(g);
    },
    mask(g) { g.fillStyle = floorCode(FLOOR.carpet); g.fillRect(-7.6, -21, 3.2, 11); hall.mask(g); },
    height(side, rm) {
      if (side !== 'n') return;
      if (rm === 'north') return 4.4;
      if (rm === 'hall') return 3.4;
      if (rm === 'landing') return 3.2;
      if (rm === 'supply' || rm === 'express') return 3.4;
      if (rm === 'westA' || rm === 'eastA' || rm === 'northA') return 2.6;
    },
    gaps: [[-2.2, 23.5, 2.2, 24.5], [down.x - 3.4, -21.5, down.x + 3.4, -20.5], [10.6, 14.5, 15.4, 15.5]],
    reserved: [[-4.2, 14, 2], [4.2, 14, 2], [3.6, -10, 3.5], [9.8, -10, 3.5], [-16, 14, 2.5], [-20, 14, 2], [-12, 14, 2], [-8, 17, 2], [7.5, 17, 2], [3, -18, 2], [10, -23, 3], [15, -23, 2.5], [-1.3, -21, 1.5], [-10.8, -21, 1.5]],
    keepOut: [[0, 26, 4], [down.x, -23, 5], [13, 13, 3.5], [17, -2, 5], [17, 4, 5], [-17, 0, 4]],
    lights: [[0, 4, 19, 11, 0xd8f0ff, 0.35], [0, 5, 0, 18, 0x60e0c0, 0.28], [-6, 4, -17, 10, 0xff5040, 0.45], [-16, 4, 19, 11, 0xffd8b0, 0.4], [13, 4, 19, 8, 0x50d0ff, 0.45], [12, 4, -18, 10, 0x60c0ff, 0.45]],
  });
  const { B, K } = room;

  // ---- landing
  stairsUp(room, up.x, R.landing[3]);
  stencil(B, 'B3F', 0, 16.8, 3.6, 1.4, '#e8e4dc');
  posts(B, 0, 13.6, 2.5, 0x40f0a0);
  board(B, -4.2, 14);
  floorPlate(B, 4.25, 14, 'B3F', 'OPERATIONS');

  // ---- supply room
  B.at(-8, 0, 17, 0, () => sign(B, 'SUPPLIES', 0, 1.9, 3.4, 0.7));
  board(B, -16, 14);
  B.at(-20.2, 0, 14, 0, () => sign(B, 'QUARTERMASTER', 0, 2.9, 3.2, 0.6));
  B.at(-12, 0, 14, 0, () => B.dec(B.art('prop0', 160, 224, art.propaganda(0)), 0, 2.6, 0.1, 0.8, 1.1));
  stencil(B, 'STORES', -16, 22.6, 3.4, 0.8, '#e8e4dc');

  // ---- express lift
  B.at(7.5, 0, 17, 0, () => sign(B, 'LIFT UP', 0, 1.9, 2.4, 0.65, { mark: false, bg: '#0c3a40', fg: '#a0f0ff', bar: '#50e0ff' }));
  expressBay(room, 13, 15);
  stencil(B, 'UP ONLY', 13, 21.3, 3.4, 0.8, '#80e0ff');

  // ---- hall
  bigScreen(B, 3.6, -10, 'ops', art.opsMap(true), 0x40c0ff, 5);
  bigScreen(B, 9.8, -10, 'cctv', art.cctv, 0x40e0a0, 5);
  for (const s of [-1, 1]) for (let z = -7; z < 10; z += 5) B.E.set(0x30e0a0, 1.6, FXM.chase, z / 12, 0.5).box(s * 13.3, 1.95, z, 0.2, 0.08, 1.6, { b: 0 });
  spinnerHall(room, maze, { colors: [0xffb020, 0xc080ff, 0xffb020, 0x50f080, 0x40c8ff], field: 0xff3a50 });
  generator(B, [14.5, -6, 20, 8], 0x30e0a0);

  // ---- lift to the Boss
  wallLift(room, down.x, R.north[1], 'B4')(1);
  hazardFlat(K, -8.25, 0.012, -10.4, 5.5, 0.4);
  stencil(B, 'BOSS ONLY', -6, -13.5, 4, 0.8, '#f2b632');
  B.at(-1.3, 0, -21, 0, () => banner(B, 0, 4.0, 1.3, 2.8));
  B.at(-10.8, 0, -21, 0, () => banner(B, 0, 4.2, 1.2, 1.7));
  stand(B, ...AT.memo);

  // ---- listening post
  B.at(3, 0, -18, 0, () => sign(B, 'RADIO ROOM', 0, 1.9, 3.6, 0.7));
  B.at(10, 0, -23, 0, () => { monitorBank(B, -1.5, 2.3, 3, 1); monitorBank(B, 1.5, 2.3, 3, 3); });
  B.at(15, 0, -23, 0, () => sign(B, 'ON AIR', 0, 3.1, 2.6, 0.7, { mark: false, bg: '#a01c24' }));
  for (const [x, z] of [[9, -16.5], [14.5, -20.5], [8, -21.5]]) papers(B, x, 0.01, z, 3);

  furnish(room, { wartable: warTable, radio: radioDesk });
  for (const c of [
    ['bench', -5.55, 15.6, HP], ['console', 5.45, 22.8, -HP],
    ['shelf', -12.2, 14.5, 0], ['cooler', -10.5, 23.5, -HP], ['bench', -15, 24.5, PI], ['shelf', -10.5, 15.6, -HP],
    ['crate', 16.2, 22.2, 0], ['drums', 16.45, 19.5, -HP],
    ['server', -11.4, -17, HP], ['server', -11.4, -15.6, HP], ['console', -11.45, -12.5, HP],
    ['server', 6.6, -21.5, HP], ['server', 17.4, -18.5, -HP], ['console', 10.5, -13.55, PI],
  ]) clutter(room, ...c);
  cables(K, [[10, -18], [10.5, -16], [13, -15], [17.5, -17.5]]);
  cables(K, [[15, -21.8], [14.8, -20.5], [12, -19.5]]);
  for (const [x, z] of [[-3.8, 21.8], [-2.5, -16], [-10, -12.5], [3, -15.8]]) floorVent(B, x, z);

  room.add(particles({ n: 36, box: [12, 4, 10], size: 0.06, col: 0x80ffd0, k: 1.2, speed: 0.05, drift: 0.6, alpha: 0.5, seed: 8 }), 0, 0.2, 0);
  room.finish();
}

export default { shell: false, doors: false, build };
