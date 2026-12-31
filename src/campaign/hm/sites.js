import { curve, along } from '../geo.js';
import { SEA } from '../chapters/cinnabar/layout/sea.js';
import { climb } from '../chapters/league/layout/route23.js';
import { rise } from '../chapters/league/layout/indigo.js';
import { puzzle, gap, flow, darken, lock, thicket, oneWay, addArea, siteOf } from './layout.js';
import { rapids, moat } from './courses.js';

// Where the HM challenges stand in the existing world. Safe in Node.

const PI = Math.PI;

/** A point on a polyline and the heading there. */
const on = (pts, t, off = 0) => { const p = along(curve(pts, 4), t, off); return { at: [+p.x.toFixed(2), +p.z.toFixed(2)], yaw: p.fwd }; };

export function outdoor(DEFS) {
  route12(DEFS.k_route12);
  safari(DEFS.k_safari);
  sea(DEFS.k_sea);
  route23(DEFS);
  indigo(DEFS.k_indigo);
  tunnel(DEFS.rocktunnel);
}

function route12(D) {
  if (!D) return;
  // A farmer's boulder yard in the pasture north of Route 14.
  puzzle(D, 'k_route12', {
    id: 'pasture', board: 'first', at: [-24, 36], face: 'n', style: 'wood', carve: true, y: 0.1, fade: 12,
    approach: [[-27, 60], [-25, 52]], title: 'Boulder Yard', sub: 'Somebody left the heavy lifting to you',
    reward: ['rarecandy', 1], hide: 'crate',
    guide: { name: 'Farmer Brisk', look: 'hiker', lines: ['These stones rolled off the old wall and now the gate to my shed is stuck fast.', 'Walk into a boulder and your Pokémon will shove it one square. Get it onto the glowing plate and the gate lifts.'] },
  });
}

function safari(D) {
  if (!D?.plan?.LINKS) return;
  const A = 'k_safari', L = D.plan.LINKS;
  // The old rope bridge between the eastern and northern ranges is gone.
  const a = on(L.en, 0.3).at, b = on(L.en, 0.56).at;
  gap(D, A, {
    id: 'rift', a, b, edge: 2.2, style: 'red', bridge: true, width: 2.6, height: 8, main: true, cut: 16,
    carve: { floor: -0.4, len: [24, 22], lift: 6, ramp: 22, wall: 3.2 },
    clear: [[70, -22, 6], [62, -26, 7], [93, -38, 4]],
    title: 'Riven Gorge', sub: 'The rope bridge gave way long ago',
    text: 'A deep rift splits the red rock. Only the frayed ends of an old rope bridge remain.',
    guide: { at: on(L.en, 0.24, 3.6).at, name: 'Ranger Kito', look: 'birdkeeper', lines: ['The storm took our rope bridge last week. Nothing on foot gets across Riven Gorge now.', 'You carry HM Fly, though! Stand at the perch and call. A strong flier will carry you over to the northern range.'] },
  });
  // The western track is barred from the far side, so the first way in leads over the gorge.
  const g = on(L.wc, 0.4);
  oneWay(D, A, {
    id: 'marshgate', at: g.at, yaw: g.yaw, hw: 8, far: (x, z) => (x - g.at[0]) * Math.sin(g.yaw) + (z - g.at[1]) * Math.cos(g.yaw) < 0,
    text: 'The track to the marsh is barred from the other side. A ranger\'s notice reads: "Flood damage. Use the eastern track over Riven Gorge."',
    open: 'You lift the heavy bar. The shortcut back to the gate swings open.',
  });

  // Mirror Isle sits inside a ring of churning water.
  const [ix, iz] = D.plan.ISLE;
  flow(D, A, {
    id: 'mirror', ...moat([ix, iz], 10, 19, 1.9, { speed: 10, turn: 0.9 }),
    title: 'Mirror Eddy', sub: 'The lake turns around its island', titleAt: [ix - 4, iz + 20],
    text: 'The eddy shoves you back. Follow the buoys through the calm channel.',
  });

  // Brambles hide a glade off the western range.
  thicket(D, A, {
    id: 'bramble', approach: [[-84, 22], [-88, 32], [-90, 40]], at: [-87.6, 31], yaw: Math.atan2(-4, 10), grove: [-91, 43, 6],
    title: 'Bramble Glade', sub: 'Sunlight nobody has stood in for years', reward: ['nugget', 1], hide: 'flowers',
  });
}

function sea(D) {
  if (!D) return;
  // Cross currents in the strait west of the Seafoam Islands.
  // the swimmer who waited mid-strait now waits at its western end
  if (SEA.swim5) SEA.swim5.splice(0, 3, -121, 31, Math.PI);
  const c = rapids([-72, 28], [-114, 26], 14, { stages: 2, speed: 5.5, swing: 0.42, whirl: 0.3, rock: 1.8 });
  flow(D, 'k_sea', {
    id: 'riptide', ...c, main: true, box: [-116, 6, -70, 48],
    title: 'Riptide Strait', sub: 'Cross currents guard the way to Cinnabar',
    text: 'Cross currents! Steer upstream through the gaps between the rocks and keep clear of the whirlpools.',
  });
}

function route23(DEFS) {
  const D = DEFS.k_route23; if (!D) return;
  const A = 'k_route23';
  // A masons' trial east of the second climb.
  puzzle(D, A, {
    id: 'masons', board: 'causeway', at: [44, -36], face: 'e', style: 'stone', carve: true, y: climb(-36), fade: 14,
    approach: [[8, -38], [22, -37]], title: "Masons' Trial", sub: 'Where the builders of Victory Road practised',
    reward: ['maxrevive', 2], hide: 'rock',
    guide: { name: 'Mason Odra', look: 'mason', lines: ['Before Victory Road, the old masons tested their apprentices here.', 'Drop one boulder into the pit to make a crossing, then bring the other over to the plate.'] },
  });

  // A lightless grotto west of the last climb.
  const id = 'hmc_grotto', mouth = [-30, -92];
  D.ground = [...D.ground, { path: [[-6, -88], [-18, -91], mouth], w: 3 }, { disc: [mouth[0] + 2, mouth[1], 5] }];
  D.exits = { ...D.exits, [id]: { at: mouth, yaw: PI / 2, back: 4, r: 2, label: 'Enter Gloam Grotto', bare: true } };
  const S = siteOf(A);
  S.mouths.push({ at: mouth, yaw: PI / 2 });
  S.keep.push([-22, -91.5, 5], [-30, -92, 7], [-36, -92, 8]);
  S.flat.push({ x: -29, z: -92, r: 7, y: climb(-90), fade: 6 });

  const G = addArea(DEFS, id, A, 'Gloam Grotto', {
    sub: 'A dark that swallows lantern light', cave: true, style: 'cave', biome: 'cave', habitat: 'cave', music: 'cave', center: 'v_center', spotLook: 'cave',
    shell: { flavor: 'dark', shafts: false, lamps: false, trail: false },
    ground: [
      { path: [[0, 30], [0, 20]], w: 3, sharp: true }, { disc: [0, 18, 7] },
      { rect: [0, 2, 11, 11, 0, 3] },
      { path: [[0, -8], [0, -16]], w: 2.6, sharp: true }, { disc: [0, -22, 8] },
      { path: [[0, -28], [0, -36]], w: 2.4, sharp: true }, { disc: [0, -42, 7] },
    ],
    exits: { [id]: { at: [0, 31], yaw: PI, back: 4, r: 2, label: 'Leave for Route 23' } },
    enc: [['golbat', 44, 47, 4], ['graveler', 44, 47, 3], ['haunter', 44, 47, 3], ['onix', 45, 47, 2]],
    wild: (x, z) => z < 12 && z > -28, wildRate: 0.25,
  });
  darken(G, id, { text: 'The dark in here is absolute. Somewhere ahead, pebbles skitter into a very deep drop.' });
  lock(G, id, {
    id: 'gloamway', kind: 'path', pit: [{ rect: [0, 1, 13, 8] }], w: 1.5,
    path: [[0, 11], [0, 6], [-6, 6], [-6, 1], [5, 1], [5, -4], [0, -4], [0, -9]],
    ends: [[0, 11.5], [0, -10]],
    text: 'The floor ends at your toes. You hear water far below, but you cannot see a way across.',
  });
  lock(G, id, {
    id: 'gloamseal', kind: 'switch', at: [[-5.5, -21], [5, -25]], ends: [[0, -28], [0, -36]],
    gate: { at: [0, -32], hw: 3.4, yaw: PI },
    text: 'A slab of black stone seals the passage. Faint grooves run out from it across the floor.',
    reward: ['rarecandy', 3], rewardAt: [0, -44], hide: 'crystal',
  });
  siteOf(id).cache = { at: [4, 19], look: 'researcher', name: 'Spelunker Vey' };
}

function indigo(D) {
  if (!D) return;
  // A lone pinnacle off the eastern rim.
  const isle = [86, 22, 7];
  const g = gap(D, 'k_indigo', {
    id: 'spire', a: [50, 24], b: [81.5, 22.3], edge: 3, style: 'stone', height: 10, isle, spire: rise(22) + 2,
    title: "Champion's Perch", sub: 'A pillar of rock above the clouds',
    text: 'Beyond the balustrade, a lone spire rises out of the clouds. Only wings could reach it.',
    reward: ['rarecandy', 3], rewardAt: [88.5, 21.5],
  });
  g.y = rise(22) + 2;
}

function tunnel(D) {
  if (!D) return;
  const A = 'rocktunnel';
  darken(D, A, { group: 'rocktunnel', guides: true, greet: 'lav_asked', text: 'It is pitch black in here. You can barely see your own hands.' });
  // An old miners' seal between the deep hall and the northern hall.
  const line = [[-14, -6], [-28, -16], [-22, -32], [-2, -36]];
  const g = on(line, 0.43);
  lock(D, A, {
    id: 'tunnelseal', kind: 'switch', main: true, at: [[-9, -1.5], [-18, -5]],
    ends: [on(line, 0.33).at, on(line, 0.55).at],
    gate: { at: g.at, hw: 6, yaw: g.yaw, style: 'stone' },
    past: ['lavender', 'ghost', 'tea'],
    text: 'An old miners\' gate bars the tunnel. Two chains run from it back toward the deep hall to the south.',
  });
}
