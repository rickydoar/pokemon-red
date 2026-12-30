// Move compatibility for the super rare Pokémon, and for the moves they bring on earlier species.
// Imports nothing, like src/compat.js.

// Every move Mew can be taught. Moves tied to a body part or a signature stay out.
const MEW = 'tackle scratch pound quickattack swift headbutt bodyslam growl tailwhip leer sandattack harden screech recover sing supersonic '
  + 'ember firefang flamethrower watergun bubble waterpulse aquajet surf hydropump absorb megadrain razorleaf seedflare sleeppowder stunspore '
  + 'thundershock thunderwave spark thunderbolt gust peck wingattack bugbite stringshot leechlife poisonsting acid sludge '
  + 'rockthrow rocktomb rockslide mudslap bulldoze earthquake karatechop doublekick brickbreak focusenergy agility nastyplot '
  + 'confusion psybeam bite metalclaw fairywind moonblast '
  + 'twister dragonbreath dragonclaw dragonpulse psychic slash xscissor swordsdance takedown hyperbeam';

// species: [pre-evolution whose moves it keeps, moves it adds]
export const RARE_COMPAT = {
  chansey: [null, 'pound swift headbutt bodyslam growl tailwhip sing recover flamethrower watergun waterpulse thundershock thunderwave thunderbolt '
    + 'rocktomb rockslide mudslap bulldoze earthquake brickbreak confusion psybeam fairywind moonblast psychic takedown hyperbeam'],
  scyther: [null, 'quickattack swift headbutt bodyslam leer screech gust wingattack bugbite brickbreak focusenergy agility metalclaw '
    + 'slash xscissor swordsdance takedown hyperbeam'],
  tauros: [null, 'tackle quickattack swift headbutt bodyslam leer tailwhip screech flamethrower waterpulse surf thunderwave thunderbolt '
    + 'rocktomb rockslide mudslap bulldoze earthquake focusenergy takedown hyperbeam'],
  dratini: [null, 'tackle swift headbutt bodyslam leer flamethrower watergun bubble waterpulse aquajet surf hydropump thunderwave thunderbolt agility '
    + 'twister dragonbreath dragonpulse takedown hyperbeam'],
  dragonair: ['dratini', ''],
  dragonite: ['dragonair', 'firefang gust wingattack rocktomb rockslide mudslap bulldoze earthquake brickbreak focusenergy metalclaw dragonclaw slash'],
  mew: [null, MEW],
};

// Earlier species that can learn the new moves.
const EXTRA = {
  bulbasaur: 'swordsdance takedown',
  venusaur: 'hyperbeam',
  charmander: 'dragonbreath dragonclaw dragonpulse slash swordsdance takedown',
  charizard: 'twister hyperbeam',
  squirtle: 'dragonpulse takedown',
  blastoise: 'hyperbeam',
  butterfree: 'psychic hyperbeam',
  beedrill: 'xscissor swordsdance takedown hyperbeam',
  pidgey: 'twister takedown',
  pidgeotto: 'hyperbeam',
  rattata: 'takedown',
  raticate: 'swordsdance hyperbeam',
  spearow: 'twister takedown',
  ekans: 'takedown',
  pikachu: 'takedown',
  sandshrew: 'slash xscissor swordsdance takedown',
  nidoran: 'takedown',
  clefairy: 'psychic takedown',
  jigglypuff: 'psychic takedown',
  zubat: 'twister takedown',
  oddish: 'swordsdance takedown',
  paras: 'slash xscissor swordsdance takedown',
  mankey: 'takedown',
  psyduck: 'psychic takedown',
  abra: 'psychic',
  geodude: 'takedown',
  onix: 'twister dragonbreath dragonpulse takedown',
  staryu: 'twister psychic takedown',
  starmie: 'hyperbeam',
  gyarados: 'twister dragonbreath dragonpulse takedown hyperbeam',
  omanyte: 'takedown',
  kabuto: 'takedown',
};

export function addRareCompat(TABLE) {
  for (const [id, list] of Object.entries(EXTRA)) if (TABLE[id]) TABLE[id] = [TABLE[id][0], (TABLE[id][1] + ' ' + list).trim()];
  Object.assign(TABLE, RARE_COMPAT);
}
