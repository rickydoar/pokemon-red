// Which moves each species can learn. This is the one source of truth for TMs, level-ups,
// evolution and newly created Pokémon. `node tools/dev/compat-check.mjs` checks it against data.js.
//
// Lists follow the original games: FireRed/LeafGreen first, then later mainline games for moves
// and pairings that came after it (Rock Tomb on the Charmander line, for example). Generic moves
// of a Pokémon's own type are allowed; moves tied to a body part or a signature stay restricted.
// This module imports nothing, so data.js can use it.
import { addRareCompat, addLaterCompat } from './rare/compat.js';

import { addMissingnoCompat } from './missingno/data.js';
import { addCompat, addHMs } from './campaign/data/index.js';

// Moves nobody can learn. Struggle is the fallback when every move is out of PP.
export const UNLEARNABLE = ['struggle'];
// Species limited to a single move at every level, whatever moveset a caller asks for.
// Evolving out of one replaces that move with a full moveset, so the evolution doesn't inherit it.
export const ONLY_MOVE = { magikarp: 'splash' };

// species: [pre-evolution whose moves it keeps, moves it adds]
const TABLE = {
  // Seed Flare stands in for Solar Beam.
  bulbasaur: [null, 'tackle headbutt bodyslam growl vinewhip absorb megadrain razorleaf seedflare sleeppowder sludge mudslap'],
  ivysaur: ['bulbasaur', ''],
  venusaur: ['ivysaur', 'bulldoze earthquake'],
  // Metal Claw and Bite come from FireRed/LeafGreen, Rock Tomb from Diamond/Pearl onward.
  charmander: [null, 'scratch swift headbutt bodyslam growl ember firefang flamethrower rocktomb rockslide mudslap brickbreak bite metalclaw'],
  charmeleon: ['charmander', ''],
  charizard: ['charmeleon', 'gust wingattack bulldoze earthquake'],
  squirtle: [null, 'tackle headbutt bodyslam tailwhip withdraw watergun bubble waterpulse aquajet surf hydropump rocktomb mudslap brickbreak bite'],
  wartortle: ['squirtle', ''],
  blastoise: ['wartortle', 'rockslide bulldoze earthquake'],
  // Larvae and cocoons learn no TMs, as in the original games.
  caterpie: [null, 'tackle bugbite stringshot'],
  metapod: ['caterpie', 'harden'],
  butterfree: ['metapod', 'swift supersonic megadrain sleeppowder stunspore gust wingattack confusion psybeam'],
  weedle: [null, 'bugbite stringshot poisonsting'],
  kakuna: ['weedle', 'harden'],
  beedrill: ['kakuna', 'swift wingattack sludge brickbreak focusenergy agility'],
  pidgey: [null, 'tackle quickattack swift sandattack gust peck wingattack mudslap agility'],
  pidgeotto: ['pidgey', ''],
  rattata: [null, 'tackle quickattack swift headbutt bodyslam hyperfang growl tailwhip screech superfang thunderwave thunderbolt mudslap focusenergy bite'],
  raticate: ['rattata', ''],
  spearow: [null, 'tackle quickattack swift growl leer gust peck wingattack mudslap focusenergy agility'],
  ekans: [null, 'tackle headbutt bodyslam leer screech poisonsting acid sludge rocktomb rockslide mudslap bulldoze earthquake bite'],
  pikachu: [null, 'quickattack swift headbutt bodyslam growl tailwhip thundershock thunderwave spark thunderbolt mudslap brickbreak agility nastyplot'],
  sandshrew: [null, 'scratch swift headbutt bodyslam sandattack harden poisonsting rockthrow rocktomb rockslide mudslap bulldoze earthquake brickbreak agility metalclaw'],
  nidoran: [null, 'scratch headbutt bodyslam growl tailwhip waterpulse thunderbolt poisonsting sludge mudslap doublekick focusenergy bite'],
  clefairy: [null, 'pound swift headbutt bodyslam growl sing flamethrower waterpulse thunderwave thunderbolt mudslap brickbreak fairywind moonblast'],
  jigglypuff: [null, 'tackle pound swift headbutt bodyslam growl sing flamethrower waterpulse thunderwave thunderbolt mudslap brickbreak fairywind moonblast'],
  zubat: [null, 'quickattack swift supersonic absorb megadrain gust wingattack leechlife sludge agility nastyplot bite'],
  oddish: [null, 'tackle absorb megadrain razorleaf seedflare sleeppowder stunspore acid sludge moonblast'],
  paras: [null, 'scratch bodyslam screech absorb megadrain seedflare stunspore bugbite leechlife brickbreak agility'],
  mankey: [null, 'scratch swift headbutt bodyslam leer screech rockthrow rocktomb rockslide mudslap bulldoze earthquake karatechop doublekick brickbreak focusenergy'],
  psyduck: [null, 'scratch swift headbutt bodyslam tailwhip screech watergun bubble waterpulse aquajet surf hydropump mudslap brickbreak nastyplot confusion psybeam'],
  // Abra borrows the moves of Kadabra.
  abra: [null, 'swift recover thunderwave confusion psybeam'],
  geodude: [null, 'tackle headbutt bodyslam harden rockthrow rocktomb rockslide mudslap bulldoze earthquake brickbreak'],
  onix: [null, 'tackle headbutt bodyslam harden screech rockthrow rocktomb rockslide mudslap bulldoze earthquake'],
  staryu: [null, 'tackle swift harden recover watergun bubble waterpulse aquajet surf hydropump thunderwave thunderbolt confusion psybeam'],
  starmie: ['staryu', 'agility'],
  // Magikarp only ever knows Splash. Gyarados starts over with a moveset of its own.
  magikarp: [null, 'splash'],
  gyarados: [null, 'tackle headbutt aquajet bite bodyslam leer flamethrower watergun bubble waterpulse surf hydropump thunderwave thunderbolt bulldoze earthquake'],
  omanyte: [null, 'tackle headbutt bodyslam leer sandattack withdraw watergun bubble waterpulse aquajet surf hydropump rockthrow rocktomb rockslide bite'],
  kabuto: [null, 'scratch bodyslam leer sandattack harden screech watergun bubble waterpulse aquajet surf hydropump absorb megadrain leechlife rockthrow rocktomb rockslide mudslap'],
};
addRareCompat(TABLE);

const POOL = {};
for (const [id, [from, list]] of Object.entries(TABLE)) {
  if (from && !POOL[from]) throw new Error(`compat: ${from} must come before ${id}`);
  POOL[id] = new Set([...(POOL[from] || []), ...list.split(' ').filter(Boolean)]);
}

addCompat(POOL, TABLE);
addMissingnoCompat(POOL);

addHMs(POOL, TABLE);

export const COMPAT_SPECIES = Object.keys(POOL);
export const canLearn = (species, move) => !!POOL[species]?.has(move);
export const learnableMoves = (species) => [...(POOL[species] || [])];
export const learnersOf = (move) => COMPAT_SPECIES.filter((id) => POOL[id].has(move));
addLaterCompat(POOL);
for (const [id, mv] of Object.entries(ONLY_MOVE)) POOL[id] = new Set([mv]);

// 'learned' wins over 'unable', so a move kept from an older save still reads as known.
export function teachState(m, move) {
  if (m.moves.some((x) => x.id === move)) return 'learned';
  return canLearn(m.id, move) ? 'able' : 'unable';
}

// Why `m` can't be taught `move`, or '' when it can.
export function refusal(m, move, who, what) {
  const s = teachState(m, move);
  if (s === 'learned') return `${who} already knows ${what}.`;
  if (s === 'unable') return `${who} can't learn ${what}. The two aren't compatible.`;
  return '';
}
