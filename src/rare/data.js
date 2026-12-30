// Dragon type, moves and species of the super rare Pokémon. data.js calls these right after
// its own tables. Types and moves are shared with other additions, so existing entries win.

export const RARE_IDS = ['chansey', 'scyther', 'tauros', 'dratini', 'dragonair', 'dragonite', 'mew'];
export const isRare = (id) => RARE_IDS.includes(id);

// What other types do to Dragon.
const AGAINST_DRAGON = { fire: 0.5, water: 0.5, electric: 0.5, grass: 0.5, fairy: 2, ice: 2 };

export function addRareTypes(TYPES) {
  TYPES.dragon ||= ['#7a5cff', {}];
  Object.assign(TYPES.dragon[1], { dragon: 2, steel: 0.5, fairy: 0 });
  const merge = () => { for (const [t, v] of Object.entries(AGAINST_DRAGON)) if (TYPES[t]) TYPES[t][1].dragon = v; };
  merge();
  // Ice belongs to another module and may be registered after this one.
  if (!TYPES.ice) queueMicrotask(merge);
}

export const RARE_MOVES = [
  ['twister', 'Twister', 'dragon', 's', 45, 100, 20, 'wind', { flinch: 0.2, ch: 1 }],
  ['dragonbreath', 'Dragon Breath', 'dragon', 's', 60, 100, 20, 'beam', { st: 'par', ch: 0.3 }],
  ['dragonclaw', 'Dragon Claw', 'dragon', 'p', 80, 100, 15, 'slash'],
  ['dragonpulse', 'Dragon Pulse', 'dragon', 's', 85, 100, 10, 'beam'],
  ['psychic', 'Psychic', 'psychic', 's', 90, 100, 10, 'wind', { stat: ['spd', -1], ch: 0.1 }],
  ['slash', 'Slash', 'normal', 'p', 70, 100, 20, 'slash', { crit: 1 }],
  ['xscissor', 'X-Scissor', 'bug', 'p', 80, 100, 15, 'slash'],
  ['swordsdance', 'Swords Dance', 'normal', 'x', 0, 100, 20, 'buff', { stat: ['atk', 2], self: 1 }],
  ['takedown', 'Take Down', 'normal', 'p', 90, 90, 20, 'rush', { recoil: 0.25 }],
  // No recharge turn in this battle system, so the power is trimmed.
  ['hyperbeam', 'Hyper Beam', 'normal', 's', 130, 90, 5, 'beam'],
];

export function addRareMoves(MOVES, mv) {
  for (const m of RARE_MOVES) if (!MOVES[m[0]]) mv(...m);
}

// Newly made Pokémon keep their four latest moves, so each window of four holds a same-type attack.
const DRAGON = '1:tackle 1:leer 5:twister 10:watergun 14:thunderwave 18:dragonbreath 24:waterpulse 30:headbutt 36:bodyslam 42:dragonpulse 48:agility 54:hydropump';

export function addRareSpecies(sp) {
  sp('chansey', 113, 'Chansey', 'normal', [250, 5, 5, 35, 105, 50], 30, 200,
    '1:pound 1:growl 1:fairywind 6:sing 10:swift 15:waterpulse 20:recover 26:bodyslam 32:thunderbolt 40:psychic 48:moonblast 55:hyperbeam', null,
    'Keeps a warm egg tucked in its pouch and gladly shares one with anyone who looks worn out.');
  sp('scyther', 123, 'Scyther', 'bug/flying', [70, 110, 80, 55, 80, 105], 30, 150,
    '1:quickattack 1:leer 1:gust 6:bugbite 12:focusenergy 17:wingattack 23:slash 29:agility 34:xscissor 40:brickbreak 47:swordsdance 54:takedown', null,
    'A green blur between the trees. Travelers hear the hum of its wings long after it has passed.');
  sp('tauros', 128, 'Tauros', 'normal', [75, 100, 95, 40, 70, 110], 30, 170,
    '1:tackle 1:tailwhip 6:quickattack 11:headbutt 16:focusenergy 22:bulldoze 28:bodyslam 35:rockslide 42:takedown 48:earthquake 55:hyperbeam', null,
    'Lashes itself with all three tails before a charge. Once it starts running, nothing turns it aside.');
  sp('dratini', 147, 'Dratini', 'dragon', [41, 64, 45, 50, 50, 50], 30, 90, DRAGON, [30, 'dragonair'],
    'Sheds its skin almost daily as it grows. Anglers treasure the silvery husks that wash ashore.');
  sp('dragonair', 148, 'Dragonair', 'dragon', [61, 84, 65, 70, 70, 70], 25, 160, DRAGON, [55, 'dragonite'],
    'The orbs on its neck and tail glow softly before the weather turns. Sailors watch them closely.');
  sp('dragonite', 149, 'Dragonite', 'dragon/flying', [91, 134, 95, 100, 100, 80], 20, 270,
    '1:tackle 1:leer 5:twister 10:watergun 14:thunderwave 18:dragonbreath 24:waterpulse 30:wingattack 36:dragonclaw 42:dragonpulse 48:takedown 55:hyperbeam', null,
    'Circles the globe in less than a day, yet always stops to guide a lost boat back to shore.');
  sp('mew', 151, 'Mew', 'psychic', [100, 100, 100, 100, 100, 100], 20, 270,
    '1:pound 1:confusion 6:swift 10:waterpulse 15:psybeam 20:recover 25:thunderbolt 30:flamethrower 36:psychic 42:dragonpulse 48:nastyplot 55:hyperbeam', null,
    'Most scholars doubt it exists. A few swear a pink glimmer once followed them home, giggling.');
}

// Each ball a rare Pokémon breaks out of makes the next one likelier.
export const CATCH_STEP = 0.04, CATCH_STEP_MAX = 0.32;
const tries = new WeakMap();
export const rareCatch = (m, ch) => { const n = tries.get(m); return n ? Math.max(ch, Math.min(0.97, ch + Math.min(CATCH_STEP_MAX, n * CATCH_STEP))) : ch; };
export const rareEscaped = (m) => { if (isRare(m.id)) tries.set(m, (tries.get(m) || 0) + 1); };
