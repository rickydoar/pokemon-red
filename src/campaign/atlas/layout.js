// Hand-laid geography of the region map. Coordinates share the first chapter's frame (Pallet at 0,150).
// Areas missing from this table fall back to their coordinates in ../world.js.

/** Painted extent and the part framed at rest. */
export const EXTENT = { x0: -600, z0: -520, w: 1720, h: 1160 };
export const FRAME = { x0: -300, z0: -375, w: 1120, h: 880 };

// kind: town | route | dungeon. r: radius. art: landmark drawing. lab: preferred label side.
// seen: story flag that proves the player has been here. badge: the gym badge won here.
export const SITES = {
  k_route5: { at: [316, -96], kind: 'route', seen: 'cut', sub: 'Meadows on the road south from Cerulean', lab: 'w' },
  k_saffron: { at: [430, -10], kind: 'town', r: 40, art: 'saffron', badge: 'marsh', seen: 'silph', sub: 'The shining golden heart of Kanto', lab: 's' },
  silph1: { at: [478, -62], kind: 'dungeon', art: 'silph', seen: 'silph', sub: 'Headquarters of the makers of the Poké Ball', lab: 'e' },
  k_celadon: { at: [222, 0], kind: 'town', r: 36, art: 'celadon', badge: 'rainbow', seen: 'tea', sub: 'A garden city of rainbow dreams', lab: 's' },
  hideout1: { at: [176, -50], kind: 'dungeon', art: 'hideout', seen: 'scope', sub: "Team Rocket's lair beneath the Game Corner", lab: 'n' },
  k_vermilion: { at: [440, 128], kind: 'town', r: 34, art: 'vermilion', badge: 'thunder', seen: 'cut', sub: 'The port of glowing sunsets', lab: 'w' },
  ssanne: { at: [470, 196], kind: 'dungeon', art: 'ship', seen: 'cut', sub: 'A luxury liner moored in the harbor', lab: 'e' },
  k_route2e: { at: [84, -34], kind: 'route', sub: 'A hidden meadow and gatehouse beside Route 2', lab: 'e' },
  diglett: { at: [570, 118], kind: 'dungeon', art: 'mound', sub: 'A long tunnel dug clean across the region', lab: 'n' },
  k_route9: { at: [530, -240], kind: 'route', seen: 'lavender', sub: 'A rugged climb through the eastern crags', lab: 'n' },
  powerplant: { at: [650, -282], kind: 'dungeon', art: 'plant', sub: 'An abandoned power station that still hums', lab: 'n' },
  rocktunnel: { at: [690, -160], kind: 'dungeon', r: 30, art: 'crag', seen: 'lavender', sub: 'Pitch-dark passages under the mountain', lab: 'e' },
  k_lavender: { at: [690, -6], kind: 'town', r: 32, art: 'lavender', seen: 'lavender', sub: 'A hushed town where Pokémon rest', lab: 's' },
  tower1: { at: [744, -50], kind: 'dungeon', art: 'tower', seen: 'ghost', sub: 'Floors of graves, and the spirits that linger', lab: 'n' },
  k_route12: { at: [700, 180], kind: 'route', sub: 'Boardwalks along the quiet eastern shore', lab: 'w' },
  k_cycling: { at: [206, 170], kind: 'route', sub: 'A long downhill run above the western sea', lab: 'e' },
  k_safari: { at: [440, 282], kind: 'route', r: 44, art: 'safari', seen: 'surf', sub: 'Open grassland full of rare Pokémon', lab: 'e' },
  k_fuchsia: { at: [450, 362], kind: 'town', r: 32, art: 'fuchsia', badge: 'soul', seen: 'surf', sub: 'Home of the Safari Zone and its hidden ninjas', lab: 's' },
  k_sea: { at: [280, 410], kind: 'route', seen: 'secretkey', sub: 'Open water and swift currents', lab: 'n' },
  seafoam: { at: [170, 404], kind: 'dungeon', r: 22, art: 'ice', sub: 'Twin islands of frozen caverns', lab: 'n' },
  k_cinnabar: { at: [0, 370], kind: 'town', r: 30, art: 'cinnabar', badge: 'volcano', seen: 'secretkey', sub: 'A volcanic island devoted to research', lab: 's' },
  mansion1: { at: [-58, 360], kind: 'dungeon', art: 'mansion', seen: 'secretkey', sub: 'A burned-out laboratory full of old secrets', lab: 'w' },
  k_route23: { at: [-205, -50], kind: 'route', seen: 'lorelei', sub: 'The final road, guarded badge by badge', lab: 'w' },
  victoryroad: { at: [-210, -165], kind: 'dungeon', r: 30, art: 'crag', seen: 'lorelei', sub: 'The last trial before the League', lab: 'e' },
  k_indigo: { at: [-210, -280], kind: 'town', r: 34, art: 'indigo', seen: 'lorelei', sub: 'Seat of the Pokémon League', lab: 'n' },
  ceruleancave: { at: [250, -256], kind: 'dungeon', art: 'cave', sub: 'Something immensely powerful waits inside', lab: 'w' },
};

// First chapter sites: label side, badge and the flag that proves a visit before the chapter ends.
export const OLD_SITES = {
  pallet: { lab: 'e', seen: 'oakmet' }, route1: { lab: 'e', seen: 'rival1' }, viridian: { lab: 'e', badge: 'earth', seen: 'parcel' }, route22: { lab: 's', seen: 'rival22' },
  route2: { lab: 'e', seen: 'brock' }, forest: { lab: 'w', seen: 'brock', at: [-4, -104] }, pewter: { lab: 'n', badge: 'boulder', seen: 'brock' }, route3: { lab: 'n', seen: 'fossil' },
  moonfoot: { lab: 's', seen: 'fossil' }, cave: { lab: 'n', seen: 'fossil' }, route4: { lab: 's', seen: 'rival3' }, cerulean: { lab: 's', badge: 'cascade', seen: 'rival3' },
  route24: { lab: 'e', seen: 't_nbr' }, route25: { lab: 'n', seen: 'ending' },
};

// Roads between sites, keyed by link id. `via` bends the road; `from`/`to` override its ends.
// style: road | bike | pier | sea | under | none
export const ROADS = {
  south: { from: [294, -180], via: [[298, -140], [304, -116]] },
  route6: { via: [[340, -70], [362, -48], [366, -10], [372, 50], [400, 96]] },
  route7: { via: [[290, -76], [262, -52], [240, -28]] },
  saffron_n: { from: [362, -48], via: [[400, -44]] },
  saffron_w: { via: [[290, 6], [360, -4]] },
  saffron_e: { via: [[510, -2], [580, -16], [630, 0]] },
  east: { from: [322, -222], via: [[356, -232], [392, -226], [436, -222], [486, -246]] },
  powerplant: { via: [[590, -268]], style: 'sea', gate: 'hm_surf' },
  tunnel_n: { via: [[580, -236], [624, -220], [656, -200]], to: [668, -184] },
  tunnel_s: { from: [694, -130], via: [[708, -100], [690, -60]] },
  dig_e: { via: [[500, 124]] },
  k_route2e: { from: [560, 80], via: [[520, 20], [400, -90], [280, -110], [160, -96], [90, -60]], style: 'none' },
  dig_w: { from: [14, -40], via: [[90, -60], [160, -96], [280, -110], [400, -90], [520, 20], [560, 80]], style: 'under' },
  harbor: { via: [[452, 160]], to: [462, 184], style: 'pier' },
  route12: { via: [[698, 60], [708, 120]], style: 'pier' },
  route15: { via: [[694, 250], [664, 316], [600, 356], [520, 366]] },
  route16: { via: [[190, 50], [196, 110]], style: 'bike' },
  route18: { via: [[212, 240], [240, 310], [300, 350], [380, 360]], style: 'bike' },
  safari: { via: [[446, 324]] },
  sea_e: { via: [[390, 404], [330, 414]], style: 'sea' },
  sea_w: { via: [[230, 436], [160, 440], [90, 420], [50, 392]], style: 'sea' },
  sea_n: { via: [[20, 250], [70, 300], [78, 350]], to: [50, 380], style: 'sea' },
  seafoam: { via: [[230, 404]], style: 'sea' },
  league: { from: [-112, 10], via: [[-160, 10], [-196, -12]] },
  victory_s: { via: [[-220, -94], [-204, -120]], to: [-208, -138] },
  victory_n: { from: [-212, -194], via: [[-218, -228]] },
  unknown: { via: [[256, -238]], style: 'none' },
};

// Mainland outline, clockwise from the northwest.
export const COAST = [
  [-760, -660], [420, -660], [430, -420], [440, -330], [420, -300], [470, -290], [560, -306], [660, -318], [750, -280], [800, -200],
  [796, -110], [800, -40], [770, 30], [730, 80], [716, 140], [722, 210], [706, 290], [670, 356], [600, 396], [520, 408], [456, 416],
  [400, 408], [330, 392], [260, 378], [206, 340], [176, 270], [166, 200], [140, 190], [104, 204], [60, 214], [0, 180],
  [-60, 214], [-110, 190], [-170, 156], [-240, 116], [-300, 70], [-370, 50], [-470, 70], [-760, 40],
];
// Bays carved out of the mainland.
export const BAYS = [
  // the gulf south of Vermilion, opening west under the Cycling Road
  [[120, 250], [200, 240], [260, 200], [300, 160], [350, 150], [400, 166], [470, 164], [540, 156], [610, 150], [650, 180], [646, 250], [600, 300], [540, 300], [500, 262], [470, 238], [410, 236], [360, 262], [330, 310], [280, 316], [230, 290], [130, 290]],
  // the inlet north of Route 9
  [[360, -300], [420, -330], [530, -340], [620, -310], [570, -282], [490, -274], [420, -262], [370, -254]],
  // a cove on the east shore
  [[724, 100], [800, 90], [800, 260], [726, 250], [708, 180]],
];
// [x, z, rx, rz]
export const ISLES = [
  [4, 370, 78, 58], [-54, 358, 32, 28],
  [158, 408, 22, 15], [190, 418, 16, 12],
  [320, 470, 9, 6], [90, 290, 8, 6], [-130, 290, 16, 10], [-160, 460, 10, 7], [600, 480, 16, 9], [860, 130, 14, 20], [880, -80, 10, 8],
  [330, 210, 11, 7], [580, 220, 14, 9], [-320, 210, 20, 13], [740, 440, 10, 7], [-220, 380, 8, 6],
];
// Mountain ranges: [height, half width, pts]
export const RANGES = [
  [70, 70, [[-440, -440], [-330, -330], [-300, -220], [-280, -120], [-270, -40]]],
  [60, 46, [[-210, -165], [-175, -150]]],
  [55, 60, [[-300, -390], [-150, -380], [-60, -350]]],
  [62, 56, [[660, -200], [712, -160], [736, -110]]],
  [42, 40, [[570, -200], [620, -170]]],
  [36, 34, [[470, -200], [520, -198]]],
  [40, 44, [[520, -110], [580, -120], [610, -90]]],
  [24, 30, [[500, -150], [480, -120]]],
  [36, 30, [[22, 344]]],
  [26, 16, [[160, 406]]],
  [40, 60, [[-440, -160], [-420, -40]]],
];
// Biome patches: [kind, x, z, r]
export const BIOMES = [
  ['dusk', 712, -10, 90], ['forest', 560, 60, 70], ['forest', 300, -30, 40], ['forest', 140, -110, 60], ['forest', 590, 330, 55],
  ['forest', 290, 350, 40], ['savanna', 440, 282, 75], ['savanna', 560, 370, 50],
  ['rocky', 570, -210, 110], ['rocky', 700, -160, 90], ['rocky', 560, -110, 60], ['rocky', -215, -170, 120], ['rocky', -215, -290, 90], ['rocky', 0, 370, 60],
  ['autumn', -150, -250, 70], ['forest', 270, 90, 50], ['forest', 780, -270, 60], ['autumn', 420, -130, 50],
];
export const LAKES = [[184, 16, 13, 10], [424, 280, 14, 10], [420, -130, 22, 13], [-240, -60, 12, 16], [300, 90, 14, 10]];
