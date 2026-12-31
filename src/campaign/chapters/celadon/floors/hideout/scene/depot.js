import { LEVELS, FL } from '../layout.js';
import { has } from '../../../layout/common.js';
import { showWhen } from '../../../scene/common.js';
import { M, PI, HP, C, FXM, FLOOR, hazardFlat, particles } from '../../../scene/rocket-kit.js';
import { createBase, furnish, deckLift, sign, stencil, monitorBank, clutter, cables, floorVent, wallLamp } from '../../../scene/rocket-base.js';
import { spinnerHall, paintHall } from '../../../scene/rocket-spinners.js';
import { stairsDown, floorPlate, board, stand, posts, rack, cages, conveyor, cargo, emblem } from './props.js';

// B2F: the Storage Depot, where Team Rocket sorts everything it has taken.

const { rooms: R, maze, at: AT } = LEVELS.hideout_b2;

function build(ctx) {
  const { D } = ctx, hall = paintHall(maze, { field: '#4c4a5c', pad: '#d0ccc4', edge: '#f0a020' });
  const up = D.portals.hideout_down, down = D.portals.hideout_down2;
  const room = createBase(ctx, {
    seed: 31, rooms: R, spinCol: 0xff9020, tall: 4,
    pal: { wall: 0x847e84, panel: 0xa09a9c, dark: 0x443e48, trim: 0xe07a28, floor: '#74727a', lamp: 0xffd8a8 },
    light: { sunColor: 0xfff0e0, ambSky: [0.56, 0.54, 0.66], ambGround: [0.4, 0.35, 0.38] },
    floors: {
      dock: ['#7c7a84', FLOOR.plate], neck: ['#6a6874', FLOOR.grate], north: ['#74727e', FLOOR.plate],
      eastA: ['#66646e', FLOOR.grate], sorting: ['#7e7468', FLOOR.plate], westA: ['#66646e', FLOOR.grate], cage: ['#6e6a6a', FLOOR.plate],
    },
    paint(g) {
      const lane = (x0, z0, x1, z1, c = '#d8a030') => { g.fillStyle = c; g.fillRect(x0, z0, x1 - x0, z1 - z0); };
      lane(-7.4, 10, -4.6, 22, '#7a4a3a'); lane(-7.55, 10, -7.4, 22); lane(-4.6, 10, -4.45, 22);
      lane(4.6, -21, 7.4, -10, '#7a4a3a'); lane(4.45, -21, 4.6, -10); lane(7.4, -21, 7.55, -10);
      lane(0, 17.5, 8, 17.65); lane(0, 20.85, 8, 21); lane(-7, -17.5, 0, -17.35); lane(-7, -14.15, 0, -14);
      // painted bays in the sorting room
      g.strokeStyle = '#d8a030'; g.lineWidth = 0.16;
      for (let i = 0; i < 3; i++) g.strokeRect(9.5 + i * 2.8, 16.5, 2.4, 2.6);
      g.strokeRect(-18, -20.5, 10, 6.5);
      hall.color(g);
    },
    mask: (g) => hall.mask(g),
    height(side, rm) {
      if (side !== 'n') return;
      if (rm === 'north') return 4.4;
      if (rm === 'hall') return 3.0;
      if (rm === 'dock' || rm === 'sorting') return 3.2;
      if (rm === 'eastA' || rm === 'westA') return 2.6;
      if (rm === 'cage') return 4;
    },
    gaps: [[up.x - 2.5, 23.5, up.x + 2.5, 24.5], [down.x - 2.6, -21.5, down.x + 2.6, -20.5]],
    reserved: [[-10.3, 14, 2], [-1.8, 14, 2], [-10, -10, 3.5], [-3.5, -10, 3], [12, 14, 3.5], [16.5, 14, 1.5], [4, 17, 2], [-3.5, -18, 2], [-12, -23, 3.5], [-17, -23, 1.5], [1.7, -21, 1.5], [10.3, -21, 1.5]],
    keepOut: [[up.x, 26, 4], [down.x, -24, 5], [17, -6, 4], [17, 0, 4], [17, 6, 4], [-17, -4, 3], [-17, 2, 3], [-17, 8, 3], [-17, 18, 3], [16, -16, 3]],
    lights: [[-6, 4, 19, 11, 0xffd0a0, 0.4], [0, 5, 0, 18, 0xffa060, 0.3], [6, 4, -16, 10, 0xff7050, 0.4], [14, 4, 19, 11, 0xffc080, 0.45], [-13, 4, -18, 10, 0x80c0ff, 0.4], [17, 3, 0, 10, 0xffa040, 0.35]],
  });
  const { B, K } = room;

  // ---- dock
  deckLift(room, up.x, R.dock[3], 'B1');
  stencil(B, 'B2F', -6, 17.6, 3.6, 1.4, '#e8e4dc');
  posts(B, -6, 13.6, 2.5);
  board(B, AT.manifest[0], 14);
  floorPlate(B, -1.75, 14, 'B2F', 'STORAGE DEPOT');

  // ---- sorting bay
  B.at(4, 0, 17, 0, () => sign(B, 'SORTING', 0, 1.9, 3.2, 0.7, { warn: true, fg: '#f2b632' }));
  ['A', 'B', 'C'].forEach((l, i) => stencil(B, l, 10.7 + i * 2.8, 17.8, 1.6, 1.2, '#e8e4dc'));
  B.at(16.5, 0, 14, 0, () => { monitorBank(B, 0, 1.9, 1, 3); wallLamp(B, 0, 2.9, 0xffd8a8); });
  const coins = room.piece((b, k) => {
    k.m(C.steelDark, M.metal); k.box(0, 0.06, 0, 1.0, 0.12, 0.7, { b: 0.02 });
    k.m(0xffc23a, M.metal); k.ball(0, 0.12, 0, 0.42, 0.18, 0.3, 12, 6);
    for (let i = 0; i < 8; i++) k.cyl(Math.cos(i * 2.4) * 0.7, 0, Math.sin(i * 2.4) * 0.55, 0.09, 0.09, 0.03, 8, { b: 0 });
    for (let i = 0; i < 3; i++) b.glint((i - 1) * 0.3, 0.5, 0, 0xffe080, 0.4, 2, i / 3, 0.6);
  }, { cast: false });
  coins.position.set(AT.coins[0], 0, AT.coins[1]);
  showWhen(ctx, coins, () => !has(FL.coins));

  // ---- freight floor
  emblem(B, -10, -10);
  B.at(-3.5, 0, -10, 0, () => {
    sign(B, 'FREIGHT FLOOR', 0, 2.45, 4.6, 0.8, { warn: true, fg: '#f2b632' });
    monitorBank(B, -1.3, 1.2, 1, 1); monitorBank(B, 1.3, 1.2, 1, 3);
  });
  for (const s of [-1, 1]) for (let z = -7; z < 10; z += 5) B.E.set(0xff9020, 1.6, FXM.chase, z / 12, 0.5).box(s * 13.3, 1.95, z, 0.2, 0.08, 1.6, { b: 0 });
  spinnerHall(room, maze, { colors: [0xffb020, 0x30d0ff, 0xc080ff, 0x50f080, 0xffd040], field: 0xff7a20 });

  // cargo moving past the hall
  conveyor(room, 17, 0, 16, HP);
  cargo(K, -18, -5, 4, 1); cargo(K, -18.5, 1, 3, 2); cargo(K, -17.5, 7, 2, 3); cargo(K, -17.5, 17, 4, 4); cargo(K, 15, -17, 3, 0);

  // ---- stair hall
  stairsDown(room, down.x, R.north[1], 'B3F', 0xff6030);
  hazardFlat(K, 8, 0.012, -10.4, 6, 0.4);
  stencil(B, 'TO B3F', 6, -13.5, 3.2, 0.9, '#f2b632');
  B.at(1.7, 0, -21, 0, () => monitorBank(B, 0, 2.2, 1, 2));
  B.at(10.3, 0, -21, 0, () => sign(B, 'STAIRS', 0, 3.3, 2.4, 0.65));
  stand(B, ...AT.memo);

  // ---- lost and found
  B.at(-3.5, 0, -18, 0, () => sign(B, 'LOST & FOUND', 0, 1.9, 3.6, 0.7));
  B.at(-12, 0, -23, 0, () => sign(B, 'CONFISCATED', 0, 3.1, 4, 0.75, { bg: '#7a1c24' }));
  B.at(-17, 0, -23, 0, () => wallLamp(B, 0, 2.8, 0x80c0ff));
  stencil(B, 'NO REFUNDS', -12, -17.5, 4.4, 0.9, '#e8e4dc');

  furnish(room, { rack, cages });
  for (const c of [
    ['bench', -11.55, 18.5, HP], ['crate', -0.8, 23.2, 0], ['drums', -0.55, 15.8, -HP],
    ['shelf', 12, 24.5, PI], ['crate', 9, 24.2, 0], ['drums', 15.5, 24.4, 0], ['shelf', 8.5, 15.9, HP],
    ['drums', 0.55, -11.5, HP], ['console', 0.55, -19.6, HP],
    ['shelf', -7.5, -21, -HP], ['crate', -12, -13.8, 0], ['gold', -14.5, -13.7, 0],
  ]) clutter(room, ...c);
  cables(K, [[18, 19], [16.5, 20], [16, 22], [17, 24.5]]);
  for (const [x, z] of [[-9.5, 17], [2.5, -12], [4, 19.2], [-10, -15.5]]) floorVent(B, x, z);
  floorVent(B, -3.5, -15.8, 3, 0.8, 0xff7020);

  room.add(particles({ n: 36, box: [12, 4, 10], size: 0.06, col: 0xffb070, k: 1.2, speed: 0.05, drift: 0.6, alpha: 0.5, seed: 5 }), 0, 0.2, 0);
  room.finish();
}

export default { shell: false, doors: false, build };
