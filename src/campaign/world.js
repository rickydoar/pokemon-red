// The shape of the later campaign: which areas exist, how they connect and the order of the story.
// Pure data, usable in Node. Each chapter fills in its own areas under ./chapters/<chapter>/.

export const CHAPTERS = ['vermilion', 'lavender', 'celadon', 'fuchsia', 'saffron', 'cinnabar', 'league'];

// area id: [chapter, name, kind, map x, map z]
// kind: 'land' (outdoors), 'dungeon' (large interior or cave), 'room', 'center', 'mart'.
// Map coordinates extend the first chapter's overworld (Cerulean is at 292,-210; Pallet at 0,150).
const A = {
  // vermilion
  k_route5: ['vermilion', 'Route 5', 'land', 330, -130],
  k_vermilion: ['vermilion', 'Vermilion City', 'land', 330, 70],
  verm_center: ['vermilion', 'Pokémon Center', 'center'], verm_mart: ['vermilion', 'Poké Mart', 'mart'],
  verm_gym: ['vermilion', 'Vermilion Gym', 'room'], fanclub: ['vermilion', 'Pokémon Fan Club', 'room'],
  ssanne: ['vermilion', 'S.S. Anne', 'dungeon'], diglett: ['vermilion', "Diglett's Cave", 'dungeon'],
  // lavender
  k_route9: ['lavender', 'Route 9', 'land', 450, -230],
  rt_center: ['lavender', 'Pokémon Center', 'center'],
  rocktunnel: ['lavender', 'Rock Tunnel', 'dungeon', 530, -170],
  k_lavender: ['lavender', 'Lavender Town', 'land', 530, -60],
  lav_center: ['lavender', 'Pokémon Center', 'center'], lav_mart: ['lavender', 'Poké Mart', 'mart'],
  fuji_house: ['lavender', "Mr. Fuji's House", 'room'],
  tower1: ['lavender', 'Pokémon Tower', 'dungeon'], tower2: ['lavender', 'Pokémon Tower', 'dungeon'], tower3: ['lavender', 'Pokémon Tower', 'dungeon'],
  // celadon
  k_celadon: ['celadon', 'Celadon City', 'land', 160, -60],
  cel_center: ['celadon', 'Pokémon Center', 'center'], cel_mart: ['celadon', 'Celadon Department Store', 'mart'],
  cel_gym: ['celadon', 'Celadon Gym', 'room'], cel_mansion: ['celadon', 'Celadon Mansion', 'room'],
  gamecorner: ['celadon', 'Rocket Game Corner', 'room'],
  hideout1: ['celadon', 'Rocket Hideout', 'dungeon'], hideout2: ['celadon', 'Rocket Hideout', 'dungeon'],
  // fuchsia
  k_route12: ['fuchsia', 'Route 12', 'land', 530, 90],
  k_cycling: ['fuchsia', 'Cycling Road', 'land', 140, 80],
  k_fuchsia: ['fuchsia', 'Fuchsia City', 'land', 330, 220],
  fuch_center: ['fuchsia', 'Pokémon Center', 'center'], fuch_mart: ['fuchsia', 'Poké Mart', 'mart'],
  fuch_gym: ['fuchsia', 'Fuchsia Gym', 'room'], warden_house: ['fuchsia', "Warden's House", 'room'],
  k_safari: ['fuchsia', 'Safari Zone', 'land', 330, 150],
  // saffron
  k_saffron: ['saffron', 'Saffron City', 'land', 330, -60],
  saff_center: ['saffron', 'Pokémon Center', 'center'], saff_mart: ['saffron', 'Poké Mart', 'mart'],
  saff_gym: ['saffron', 'Saffron Gym', 'room'], dojo: ['saffron', 'Fighting Dojo', 'room'],
  silph1: ['saffron', 'Silph Co.', 'dungeon'], silph2: ['saffron', 'Silph Co.', 'dungeon'], silph3: ['saffron', 'Silph Co.', 'dungeon'],
  // cinnabar
  k_sea: ['cinnabar', 'Sea Route', 'land', 180, 300],
  seafoam: ['cinnabar', 'Seafoam Islands', 'dungeon', 180, 330],
  k_cinnabar: ['cinnabar', 'Cinnabar Island', 'land', 0, 300],
  cin_center: ['cinnabar', 'Pokémon Center', 'center'], cin_mart: ['cinnabar', 'Poké Mart', 'mart'],
  cin_gym: ['cinnabar', 'Cinnabar Gym', 'room'], cin_lab: ['cinnabar', 'Cinnabar Lab', 'room'],
  mansion1: ['cinnabar', 'Pokémon Mansion', 'dungeon'], mansion2: ['cinnabar', 'Pokémon Mansion', 'dungeon'],
  // league
  vir_gym: ['league', 'Viridian Gym', 'room', 14, -8],
  k_route23: ['league', 'Route 23', 'land', -170, -40],
  victoryroad: ['league', 'Victory Road', 'dungeon', -180, -130],
  k_indigo: ['league', 'Indigo Plateau', 'land', -180, -220],
  ind_center: ['league', 'Pokémon Center', 'center'],
  e4_lorelei: ['league', "Lorelei's Room", 'room'], e4_bruno: ['league', "Bruno's Room", 'room'], e4_agatha: ['league', "Agatha's Room", 'room'],
  e4_lance: ['league', "Lance's Room", 'room'], e4_champion: ['league', "Champion's Room", 'room'],
  ceruleancave: ['league', 'Cerulean Cave', 'dungeon', 250, -250],
};

export const AREA_INFO = Object.fromEntries(Object.entries(A).map(([id, [chapter, name, kind, x, z]]) => [id, { id, chapter, name, kind, x, z }]));

// Links between areas. Each side declares a portal named by the link id.
// [id, a, b, gate?] where gate is a story flag or item id that must be held to pass from a to b.
export const LINKS = [
  ['south', 'world', 'k_route5', 'ending'],
  ['east', 'world', 'k_route9', 'surge'],
  ['tunnel_n', 'k_route9', 'rocktunnel'],
  ['tunnel_s', 'rocktunnel', 'k_lavender'],
  ['route7', 'k_route5', 'k_celadon', 'surge'],
  ['route6', 'k_route5', 'k_vermilion'],
  ['dig_e', 'k_vermilion', 'diglett'],
  ['dig_w', 'world', 'diglett', 'surge'],
  ['harbor', 'k_vermilion', 'ssanne'],
  ['route12', 'k_lavender', 'k_route12'],
  ['route15', 'k_route12', 'k_fuchsia'],
  ['route16', 'k_celadon', 'k_cycling'],
  ['route18', 'k_cycling', 'k_fuchsia'],
  ['safari', 'k_fuchsia', 'k_safari'],
  ['saffron_n', 'k_route5', 'k_saffron', 'tea'],
  ['saffron_w', 'k_celadon', 'k_saffron', 'tea'],
  ['saffron_e', 'k_lavender', 'k_saffron', 'tea'],
  ['sea_e', 'k_fuchsia', 'k_sea', 'hm_surf'],
  ['sea_w', 'k_sea', 'k_cinnabar', 'hm_surf'],
  ['sea_n', 'world', 'k_cinnabar', 'hm_surf'],
  ['seafoam', 'k_sea', 'seafoam'],
  ['league', 'world', 'k_route23', 'giovanni'],
  ['victory_s', 'k_route23', 'victoryroad'],
  ['victory_n', 'victoryroad', 'k_indigo'],
  ['lobby', 'k_indigo', 'ind_center'],
  ['e4_1', 'k_indigo', 'e4_lorelei'],
  ['e4_2', 'e4_lorelei', 'e4_bruno', 'lorelei'],
  ['e4_3', 'e4_bruno', 'e4_agatha', 'bruno'],
  ['e4_4', 'e4_agatha', 'e4_lance', 'agatha'],
  ['e4_5', 'e4_lance', 'e4_champion', 'lance'],
  ['unknown', 'world', 'ceruleancave', 'champion'],
  ['tower_up1', 'tower1', 'tower2'], ['tower_up2', 'tower2', 'tower3'],
  ['hideout_in', 'gamecorner', 'hideout1'], ['hideout_down', 'hideout1', 'hideout2'],
  ['silph_up1', 'silph1', 'silph2'], ['silph_up2', 'silph2', 'silph3'],
  ['mansion_up', 'mansion1', 'mansion2'],
].map(([id, a, b, gate]) => ({ id, a, b, gate }));

// Buildings entered from a parent area. The link id is the interior's id.
const DOORS = {
  k_vermilion: ['verm_center', 'verm_mart', 'verm_gym', 'fanclub'], k_route9: ['rt_center'],
  k_lavender: ['lav_center', 'lav_mart', 'fuji_house', 'tower1'], k_celadon: ['cel_center', 'cel_mart', 'cel_gym', 'cel_mansion', 'gamecorner'],
  k_fuchsia: ['fuch_center', 'fuch_mart', 'fuch_gym', 'warden_house'], k_saffron: ['saff_center', 'saff_mart', 'saff_gym', 'dojo', 'silph1'],
  k_cinnabar: ['cin_center', 'cin_mart', 'cin_gym', 'cin_lab', 'mansion1'], world: ['vir_gym'],
};
for (const [a, list] of Object.entries(DOORS)) for (const b of list) LINKS.push({ id: b, a, b, door: true });
export const LINK = Object.fromEntries(LINKS.map((l) => [l.id, l]));
// Links whose far side is cut off by an obstacle until a flag is set. Routing avoids them until then.
// Each road has its own Snorlax, so the guide prefers the one already cleared.
LINK.route15.via = 'snorlax'; LINK.route15.clear = 'b_fuch_lax_e'; LINK.route15.alt = 'b_fuch_lax_w';
LINK.route18.via = 'snorlax'; LINK.route18.clear = 'b_fuch_lax_w'; LINK.route18.alt = 'b_fuch_lax_e';
for (const l of LINKS) {
  const c = AREA_INFO[l.b], p = AREA_INFO[l.a];
  if (c && !c.parent && l.a !== 'world') c.parent = l.a;
  if (c && c.x === undefined && p) { c.x = p.x; c.z = p.z; }
}

// Towns and the Pokémon Center each one unlocks.
export const CENTERS = { vermilion: 'verm_center', route10: 'rt_center', lavender: 'lav_center', celadon: 'cel_center', fuchsia: 'fuch_center', saffron: 'saff_center', cinnabar: 'cin_center', indigo: 'ind_center' };

// The main story in order. `flag` is set when the step is done; `items` are what the step hands over.
// Chapters provide the objective for each of their steps. Levels are a guide for the ace of that step.
export const STEPS = [
  { flag: 'cut', chapter: 'vermilion', lv: 22, items: ['hm_cut'], t: 'Board the S.S. Anne' },
  { flag: 'surge', chapter: 'vermilion', lv: 24, badge: 'thunder', items: ['tm_thunderbolt'], t: 'Defeat Lt. Surge' },
  { flag: 'lavender', chapter: 'lavender', lv: 25, t: 'Cross Rock Tunnel to Lavender Town' },
  { flag: 'ghost', chapter: 'lavender', lv: 26, t: 'Investigate Pokémon Tower' },
  { flag: 'tea', chapter: 'celadon', lv: 27, items: ['tea'], t: 'Find something to drink in Celadon' },
  { flag: 'erika', chapter: 'celadon', lv: 29, badge: 'rainbow', items: ['tm_gigadrain'], t: 'Defeat Erika' },
  { flag: 'scope', chapter: 'celadon', lv: 30, items: ['liftkey', 'silphscope'], t: 'Stop Team Rocket in Celadon' },
  { flag: 'flute', chapter: 'lavender', lv: 31, items: ['pokeflute'], t: 'Rescue Mr. Fuji' },
  { flag: 'snorlax', chapter: 'fuchsia', lv: 32, items: ['hm_fly'], t: 'Wake the sleeping Snorlax' },
  { flag: 'surf', chapter: 'fuchsia', lv: 34, items: ['goldteeth', 'hm_surf'], t: 'Explore the Safari Zone' },
  { flag: 'strength', chapter: 'fuchsia', lv: 34, items: ['hm_strength'], t: "Return the Warden's Gold Teeth" },
  { flag: 'koga', chapter: 'fuchsia', lv: 37, badge: 'soul', items: ['tm_sludgebomb'], t: 'Defeat Koga' },
  { flag: 'silph', chapter: 'saffron', lv: 39, items: ['cardkey', 'masterball'], t: 'Liberate Silph Co.' },
  { flag: 'sabrina', chapter: 'saffron', lv: 41, badge: 'marsh', items: ['tm_psychic'], t: 'Defeat Sabrina' },
  { flag: 'secretkey', chapter: 'cinnabar', lv: 42, items: ['secretkey'], t: 'Search the Pokémon Mansion' },
  { flag: 'blaine', chapter: 'cinnabar', lv: 45, badge: 'volcano', items: ['tm_fireblast'], t: 'Defeat Blaine' },
  { flag: 'giovanni', chapter: 'league', lv: 48, badge: 'earth', items: ['tm_earthquake'], t: 'Challenge the Viridian Gym' },
  { flag: 'lorelei', chapter: 'league', lv: 52, t: 'Challenge the Elite Four' },
  { flag: 'bruno', chapter: 'league', lv: 54, t: 'Defeat Bruno' },
  { flag: 'agatha', chapter: 'league', lv: 56, t: 'Defeat Agatha' },
  { flag: 'lance', chapter: 'league', lv: 58, t: 'Defeat Lance' },
  { flag: 'champion', chapter: 'league', lv: 60, t: 'Defeat the Champion' },
];

/** True once every badge before the Earth Badge is won. They can be earned out of order. */
export const sevenBadges = (flags) => !!flags && STEPS.every((s) => !s.badge || s.flag === 'giovanni' || flags[s.flag]);
