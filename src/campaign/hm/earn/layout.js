import { AREA_INFO, LINKS, LINK } from '../../world.js';

// The eastern stretch of Route 2, reached by a side stair at the west end of Diglett's Cave, and the
// gatehouse beyond its cuttable tree where Oak's aide waits. Safe in Node.

const PI = Math.PI;
export const MEADOW = 'k_route2e', GATEHOUSE = 'r2_gatehouse';
export const TREE = 'verm_r2tree';

export const SPOTS = {
  stair: [-57, 15], // foot of the side stair in Diglett's Cave
  tree: [0, -8],
  sign: [6, 24],
  kid: [-4, 20],
  t1: [5, 6],
  grass: [-9, 13],
  aide: [0, -2.4],
  clerk: [-4.6, 1.6],
  pet: [3, -2.6],
};

function add(DEFS, id, from, name, kind, def) {
  AREA_INFO[id] = { id, chapter: 'vermilion', name, kind, x: 80, z: -40, parent: from };
  const l = { id, a: from, b: id, ...(kind === 'room' ? { door: true } : {}) };
  LINKS.push(l); LINK[id] = l;
  DEFS[id] = { name, ...def };
}

export function installMeadow(DEFS) {
  const cave = DEFS.diglett; if (!cave) return;
  // leaves the main tunnel east of the survey camp and bends west, south of it
  cave.ground = [...cave.ground, { path: [[-31, -3], [-31, 8], [-38, 15], [-54, 15]], w: 3.4 }, { disc: [-54, 15, 5] }];
  cave.exits = { ...cave.exits, [MEADOW]: { at: SPOTS.stair, yaw: PI / 2, label: 'Climb to Route 2 East', dest: 'Route 2 East' } };

  const road = [[28, 32], [14, 29], [2, 22], [0, 10], [0, -8], [0, -20], [0, -33]];
  add(DEFS, MEADOW, 'diglett', 'Route 2 East', 'land', {
    sub: 'The quiet side of the forest', biome: 'meadow', music: 'route', habitat: 'meadow', theme: 'meadow', style: 'viridian', center: 'verm_center',
    look: { woods: 1.2 },
    terrain: { hills: 12, roll: 0.4 },
    ground: [
      { path: [[28, 32], [14, 29], [4, 22]], w: 5 },
      { oval: [0, 14, 17, 13] },
      { path: [[0, 3], [0, -19]], w: 1.8, sharp: true },
      { oval: [0, -26, 14, 9] },
      { rect: [0, -36, 9, 7] },
    ],
    roads: [{ path: road, w: 1.8 }],
    exits: { [MEADOW]: { at: [28, 32], yaw: -PI / 2, back: 4, look: 'cave', label: "Enter Diglett's Cave" } },
    spawn: [24, 32, -PI / 2],
    buildings: [{ id: GATEHOUSE, to: GATEHOUSE, kind: 'house', x: 0, z: -38, ry: 0, w: 12, d: 8, roof: 0x3f7a5a, name: 'Route 2 Gatehouse' }],
    enc: [['oddish', 13, 16, 16], ['bellsprout', 13, 16, 16], ['meowth', 14, 17, 12], ['paras', 13, 16, 12], ['nidoran', 13, 16, 12], ['jigglypuff', 13, 16, 8], ['vulpix', 14, 17, 8], ['growlithe', 14, 17, 8], ['drowzee', 14, 17, 10], ['pikachu', 13, 16, 6]],
    grass: [[...SPOTS.grass, 5], [10, 15, 4.5], [-8, -25, 3.5]],
    trails: [{ id: 'verm_r2glade', kind: 'spur', w: 2.6, pts: [[-12, 12], [-22, 8], [-30, 2, 6]], name: 'Clover Glade', sub: 'A sunny pocket in the woods', grass: [[-29, 3, 3.5]] }],
    finds: [{ id: 'verm_f_r2glade', at: [-33, -1], item: 'greatball', n: 5, hide: 'flowers' }],
    blocks: [{ id: TREE, kind: 'cut', at: SPOTS.tree, r: 2.2, box: [3.2, 0.8], scale: 1.2, text: 'A small tree fills the only gap in the thicket. A Pokémon that knows Cut could clear it.' }],
    keep: [[...SPOTS.sign, 2], [...SPOTS.kid, 2], [...SPOTS.t1, 2], [0, -8, 3]],
  });

  add(DEFS, GATEHOUSE, MEADOW, 'Route 2 Gatehouse', 'room', {
    sub: "Professor Oak's field office", size: [14, 11], music: 'town', style: 'room', center: 'verm_center',
    shell: { accent: 0x3f7a5a, accent2: 0xd8b048, view: 'meadow', outside: 'garden', title: 'ROUTE 2', clear: [[0, -2.4, 2.5], [-4.6, 1.6, 1.6], [3, -2.6, 1.5], [0, 1, 2.5]] },
  });
}
