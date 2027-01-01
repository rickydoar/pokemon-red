// Every floor of the long dungeons, in walking order from the entrance. Pure data with no imports,
// so world.js, the map and the chapters can all read it. See README.md.

// [area id, floor, title, link id that leads here from the floor before (or from outside)]
const TABLE = {
  rocktunnel: {
    chapter: 'lavender', name: 'Rock Tunnel', root: 'rocktunnel', at: [530, -170], from: 'k_route9',
    floors: [['rocktunnel', '1F', 'Upper Passage', 'tunnel_n'], ['rocktunnel_b1', 'B1F', 'Lower Passage', 'tunnel_down1']],
    out: ['tunnel_s', 'k_lavender'],
  },
  powerplant: {
    chapter: 'lavender', name: 'Power Plant', root: 'powerplant', at: [560, -230], from: 'k_route9',
    floors: [['powerplant', '1F', 'Generator Halls', 'powerplant']],
  },
  tower: {
    chapter: 'lavender', name: 'Pokémon Tower', root: 'tower1', from: 'k_lavender', door: true,
    floors: [
      ['tower_1f', '1F', 'Entrance Hall', 'tower1'], ['tower1', '2F', "Mourners' Hall", 'tower_up0'],
      ['tower_3f', '3F', 'Hall of Candles', 'tower_up1'], ['tower_4f', '4F', 'Whispering Rows', 'tower_up3'],
      ['tower2', '5F', 'Warded Circle', 'tower_up4'], ['tower_6f', '6F', 'Restless Gallery', 'tower_up5'],
      ['tower3', '7F', 'Summit Shrine', 'tower_up2'],
    ],
  },
  hideout: {
    chapter: 'celadon', name: 'Rocket Hideout', root: 'hideout1', from: 'gamecorner',
    floors: [
      ['hideout1', 'B1F', 'Spinner Hall', 'hideout_in'], ['hideout_b2', 'B2F', 'Storage Depot', 'hideout_down'],
      ['hideout_b3', 'B3F', 'Operations Floor', 'hideout_down2'], ['hideout2', 'B4F', "Boss's Floor", 'hideout_down3'],
    ],
  },
  silph: {
    chapter: 'saffron', name: 'Silph Co.', root: 'silph1', from: 'k_saffron', door: true,
    floors: [
      ['silph1', '1F', 'Lobby', 'silph1'], ['silph_2f', '2F', 'Sales Office', 'silph_up3'],
      ['silph_3f', '3F', 'Design Studio', 'silph_up4'], ['silph_4f', '4F', 'Training Center', 'silph_up5'],
      ['silph_5f', '5F', 'Prototype Lab', 'silph_up6'], ['silph_6f', '6F', 'Data Center', 'silph_up7'],
      ['silph2', '7F', 'Research Wing', 'silph_up1'], ['silph_8f', '8F', 'Management Suites', 'silph_up2'],
      ['silph_9f', '9F', 'Staff Lounge', 'silph_up8'], ['silph_10f', '10F', 'Security Floor', 'silph_up9'],
      ['silph3', '11F', "President's Office", 'silph_up10'],
    ],
  },
  mansion: {
    chapter: 'cinnabar', name: 'Pokémon Mansion', root: 'mansion1', from: 'k_cinnabar', door: true,
    floors: [
      ['mansion1', '1F', 'Main Hall', 'mansion1'], ['mansion_2f', '2F', 'Guest Wing', 'mansion_up'],
      ['mansion_3f', '3F', 'Attic Study', 'mansion_up2'], ['mansion2', 'B1F', 'Secret Laboratory', 'mansion_down'],
    ],
  },
  seafoam: {
    chapter: 'cinnabar', name: 'Seafoam Islands', root: 'seafoam', at: [180, 330], from: 'k_sea',
    floors: [
      ['seafoam_1f', '1F', 'Tidal Grotto', 'seafoam'], ['seafoam_b1', 'B1F', 'Icicle Gallery', 'seafoam_down1'],
      ['seafoam_b2', 'B2F', 'Boulder Shelf', 'seafoam_down2'], ['seafoam_b3', 'B3F', 'Frozen Channels', 'seafoam_down3'],
      ['seafoam', 'B4F', 'Ancient Ice', 'seafoam_down4'],
    ],
  },
  victoryroad: {
    chapter: 'league', name: 'Victory Road', root: 'victoryroad', at: [-180, -130], from: 'k_route23',
    floors: [['victoryroad', '1F', 'Lower Trial', 'victory_s'], ['victoryroad_2f', '2F', 'Middle Trial', 'victory_up1'], ['victoryroad_3f', '3F', 'Upper Trial', 'victory_up2']],
    out: ['victory_n', 'k_indigo'],
  },
  ceruleancave: {
    chapter: 'league', name: 'Cerulean Cave', root: 'ceruleancave', at: [250, -250], from: 'world',
    floors: [['ceruleancave_1f', '1F', 'Crystal Mouth', 'unknown'], ['ceruleancave_2f', '2F', 'Sunken Lake', 'ccave_up1'], ['ceruleancave', 'B1F', 'The Depths', 'ccave_down1']],
  },
};

// Floors that existed before the dungeons grew.
const OLD = new Set(['rocktunnel', 'tower1', 'tower2', 'tower3', 'hideout1', 'hideout2', 'silph1', 'silph2', 'silph3', 'mansion1', 'mansion2', 'seafoam', 'victoryroad', 'ceruleancave']);

/** 'B2F' -> -2, '3F' -> 3. */
export const floorLevel = (f) => (f[0] === 'B' ? -parseInt(f.slice(1), 10) : parseInt(f, 10));

/** dungeon key -> { key, chapter, name, root, at, from, out, floors: [Floor], ids } */
export const DUNGEONS = {};
/** area id -> { id, dungeon, floor, title, sub, level, index, isNew, back, next, prevId, nextId } */
export const FLOORS = {};
/** Links to add to world.js: [id, a, b, door?]. */
export const FLOOR_LINKS = [];

for (const [key, T] of Object.entries(TABLE)) {
  const D = (DUNGEONS[key] = { key, ...T, ids: T.floors.map((f) => f[0]) });
  D.floors = T.floors.map(([id, floor, title, back], index) => {
    const nx = T.floors[index + 1];
    return (FLOORS[id] = {
      id, dungeon: key, floor, title, sub: `${floor} · ${title}`, level: floorLevel(floor), index, isNew: !OLD.has(id),
      back, next: nx ? nx[3] : T.out?.[0] || null,
      prevId: index ? T.floors[index - 1][0] : T.from, nextId: nx ? nx[0] : T.out?.[1] || null,
    });
  });
  for (const f of D.floors) FLOOR_LINKS.push([f.back, f.prevId, f.id, !f.index && !!T.door]);
  if (T.out) FLOOR_LINKS.push([T.out[0], D.ids[D.ids.length - 1], T.out[1], false]);
}

/** Area ids of a dungeon in walking order. */
export const floorsOf = (key) => DUNGEONS[key].ids;
/** True when both areas are floors of one dungeon. */
export const sameDungeon = (a, b) => !!FLOORS[a] && FLOORS[a].dungeon === FLOORS[b]?.dungeon;
