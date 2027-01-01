import { addRareTypes, addRareMoves, addRareSpecies, rareCatch } from './rare/data.js';
import { clamp, rand, randi, pick } from './core.js';
import { rollShiny } from './shiny/odds.js';
import { addMissingno } from './missingno/data.js';
import { canLearn, ONLY_MOVE } from './compat.js';
import { addTypes, addMoves, addSpecies, addItems, addBadges } from './campaign/data/index.js';
import { PICK_ABOVE, pickMoves } from './campaign/data/moveset.js';

export const TYPES = {
  normal: ['#b8b09a', { rock: 0.5, steel: 0.5 }],
  fire: ['#ff7a2f', { fire: 0.5, water: 0.5, grass: 2, bug: 2, rock: 0.5, steel: 2 }],
  water: ['#3d9bff', { fire: 2, water: 0.5, grass: 0.5, ground: 2, rock: 2 }],
  electric: ['#ffd23a', { water: 2, electric: 0.5, grass: 0.5, ground: 0, flying: 2 }],
  grass: ['#5fcf5a', { fire: 0.5, water: 2, grass: 0.5, poison: 0.5, ground: 2, flying: 0.5, bug: 0.5, rock: 2, steel: 0.5 }],
  fighting: ['#d9493c', { normal: 2, poison: 0.5, flying: 0.5, psychic: 0.5, bug: 0.5, rock: 2, dark: 2, steel: 2, fairy: 0.5 }],
  poison: ['#b55ad8', { grass: 2, poison: 0.5, ground: 0.5, rock: 0.5, steel: 0, fairy: 2 }],
  ground: ['#d6a85a', { fire: 2, electric: 2, grass: 0.5, poison: 2, flying: 0, bug: 0.5, rock: 2, steel: 2 }],
  flying: ['#9fb6ff', { electric: 0.5, grass: 2, fighting: 2, bug: 2, rock: 0.5, steel: 0.5 }],
  psychic: ['#ff5c9a', { fighting: 2, poison: 2, psychic: 0.5, dark: 0, steel: 0.5 }],
  bug: ['#a8c42c', { fire: 0.5, grass: 2, fighting: 0.5, poison: 0.5, flying: 0.5, psychic: 2, dark: 2, steel: 0.5, fairy: 0.5 }],
  rock: ['#bfa15a', { fire: 2, fighting: 0.5, ground: 0.5, flying: 2, bug: 2, steel: 0.5 }],
  dark: ['#8a7488', { fighting: 0.5, psychic: 2, dark: 0.5, fairy: 0.5 }],
  steel: ['#a7b8cc', { fire: 0.5, water: 0.5, electric: 0.5, rock: 2, steel: 0.5, fairy: 2 }],
  fairy: ['#ff9ee0', { fire: 0.5, fighting: 2, poison: 0.5, dark: 2, steel: 0.5 }],
};
addTypes(TYPES);
export const typeColor = (t) => TYPES[t][0];
export const effectiveness = (atk, defs) => defs.reduce((m, d) => m * (TYPES[atk][1][d] ?? 1), 1);

// fx: rush, bolt, beam, quake, wind, slash, buff, heal, multi
export const MOVES = {};
const mv = (id, name, type, cat, pow, acc, pp, fx, x = {}) => { MOVES[id] = { id, name, type, cat, pow, acc, pp, fx, ...x }; };
mv('struggle', 'Struggle', 'normal', 'p', 50, 100, 1, 'rush', { recoil: 0.25 });
mv('tackle', 'Tackle', 'normal', 'p', 40, 100, 35, 'rush');
mv('scratch', 'Scratch', 'normal', 'p', 40, 100, 35, 'slash');
mv('pound', 'Pound', 'normal', 'p', 40, 100, 35, 'rush');
mv('quickattack', 'Quick Attack', 'normal', 'p', 40, 100, 30, 'rush', { pri: 1 });
mv('swift', 'Swift', 'normal', 's', 60, 100, 20, 'bolt', { always: 1 });
mv('headbutt', 'Headbutt', 'normal', 'p', 70, 100, 15, 'rush', { flinch: 0.3 });
mv('bodyslam', 'Body Slam', 'normal', 'p', 85, 100, 15, 'rush', { st: 'par', ch: 0.3 });
mv('hyperfang', 'Hyper Fang', 'normal', 'p', 80, 90, 15, 'bite', { flinch: 0.1 });
mv('growl', 'Growl', 'normal', 'x', 0, 100, 40, 'debuff', { stat: ['atk', -1] });
mv('tailwhip', 'Tail Whip', 'normal', 'x', 0, 100, 30, 'debuff', { stat: ['def', -1] });
mv('leer', 'Leer', 'dark', 'x', 0, 100, 30, 'debuff', { stat: ['def', -1] });
mv('sandattack', 'Sand Attack', 'ground', 'x', 0, 100, 15, 'debuff', { stat: ['acc', -1] });
mv('harden', 'Harden', 'normal', 'x', 0, 100, 30, 'buff', { stat: ['def', 1], self: 1 });
mv('withdraw', 'Withdraw', 'water', 'x', 0, 100, 40, 'buff', { stat: ['def', 1], self: 1 });
mv('screech', 'Screech', 'normal', 'x', 0, 90, 40, 'debuff', { stat: ['def', -2] });
mv('splash', 'Splash', 'normal', 'x', 0, 100, 40, 'splash', { nothing: 1, self: 1 });
mv('recover', 'Recover', 'normal', 'x', 0, 100, 10, 'heal', { heal: 0.5, self: 1 });
mv('superfang', 'Super Fang', 'normal', 'p', 1, 90, 10, 'bite', { half: 1 });
mv('sing', 'Sing', 'normal', 'x', 0, 70, 15, 'debuff', { st: 'slp' });
mv('supersonic', 'Supersonic', 'normal', 'x', 0, 70, 20, 'debuff', { conf: 1 });
mv('ember', 'Ember', 'fire', 's', 40, 100, 25, 'bolt', { st: 'brn', ch: 0.1 });
mv('firefang', 'Fire Fang', 'fire', 'p', 65, 95, 15, 'bite', { st: 'brn', ch: 0.1 });
mv('flamethrower', 'Flamethrower', 'fire', 's', 90, 100, 15, 'beam', { st: 'brn', ch: 0.1 });
mv('watergun', 'Water Gun', 'water', 's', 40, 100, 25, 'beam');
mv('bubble', 'Bubble', 'water', 's', 40, 100, 30, 'bolt', { stat: ['spe', -1], ch: 0.1 });
mv('waterpulse', 'Water Pulse', 'water', 's', 60, 100, 20, 'beam', { conf: 1, ch: 0.2 });
mv('aquajet', 'Aqua Jet', 'water', 'p', 40, 100, 20, 'rush', { pri: 1 });
mv('surf', 'Surf', 'water', 's', 90, 100, 15, 'wave');
mv('hydropump', 'Hydro Pump', 'water', 's', 110, 85, 5, 'beam');
mv('vinewhip', 'Vine Whip', 'grass', 'p', 45, 100, 25, 'slash');
mv('absorb', 'Absorb', 'grass', 's', 35, 100, 25, 'drain', { drain: 0.5 });
mv('megadrain', 'Mega Drain', 'grass', 's', 45, 100, 15, 'drain', { drain: 0.5 });
mv('razorleaf', 'Razor Leaf', 'grass', 'p', 55, 95, 25, 'bolt', { crit: 1 });
mv('seedflare', 'Seed Flare', 'grass', 's', 90, 100, 10, 'beam');
mv('sleeppowder', 'Sleep Powder', 'grass', 'x', 0, 80, 15, 'debuff', { st: 'slp' });
mv('stunspore', 'Stun Spore', 'grass', 'x', 0, 80, 30, 'debuff', { st: 'par' });
mv('thundershock', 'Thunder Shock', 'electric', 's', 40, 100, 30, 'zap', { st: 'par', ch: 0.1 });
mv('thunderwave', 'Thunder Wave', 'electric', 'x', 0, 90, 20, 'debuff', { st: 'par' });
mv('spark', 'Spark', 'electric', 'p', 65, 100, 20, 'rush', { st: 'par', ch: 0.3 });
mv('thunderbolt', 'Thunderbolt', 'electric', 's', 90, 100, 15, 'zap', { st: 'par', ch: 0.1 });
mv('gust', 'Gust', 'flying', 's', 40, 100, 35, 'wind');
mv('peck', 'Peck', 'flying', 'p', 40, 100, 35, 'rush');
mv('wingattack', 'Wing Attack', 'flying', 'p', 60, 100, 35, 'slash');
mv('bugbite', 'Bug Bite', 'bug', 'p', 60, 100, 20, 'bite');
mv('stringshot', 'String Shot', 'bug', 'x', 0, 95, 40, 'debuff', { stat: ['spe', -2] });
mv('leechlife', 'Leech Life', 'bug', 'p', 60, 100, 15, 'drain', { drain: 0.5 });
mv('poisonsting', 'Poison Sting', 'poison', 'p', 35, 100, 35, 'bolt', { st: 'psn', ch: 0.3 });
mv('acid', 'Acid', 'poison', 's', 40, 100, 30, 'bolt', { st: 'psn', ch: 0.1 });
mv('sludge', 'Sludge', 'poison', 's', 65, 100, 20, 'bolt', { st: 'psn', ch: 0.3 });
mv('rockthrow', 'Rock Throw', 'rock', 'p', 50, 95, 15, 'rain');
mv('rocktomb', 'Rock Tomb', 'rock', 'p', 60, 95, 15, 'rain', { stat: ['spe', -1], ch: 1 });
mv('rockslide', 'Rock Slide', 'rock', 'p', 75, 90, 10, 'rain', { flinch: 0.3 });
mv('mudslap', 'Mud-Slap', 'ground', 's', 35, 100, 10, 'bolt', { stat: ['acc', -1], ch: 0.2 });
mv('bulldoze', 'Bulldoze', 'ground', 'p', 60, 100, 20, 'quake', { stat: ['spe', -1], ch: 1 });
mv('earthquake', 'Earthquake', 'ground', 'p', 100, 100, 10, 'quake');
mv('karatechop', 'Karate Chop', 'fighting', 'p', 50, 100, 25, 'slash', { crit: 1 });
mv('doublekick', 'Double Kick', 'fighting', 'p', 55, 100, 30, 'rush');
mv('brickbreak', 'Brick Break', 'fighting', 'p', 75, 100, 15, 'rush');
mv('focusenergy', 'Focus Energy', 'normal', 'x', 0, 100, 30, 'buff', { stat: ['atk', 1], self: 1 });
mv('agility', 'Agility', 'psychic', 'x', 0, 100, 30, 'buff', { stat: ['spe', 2], self: 1 });
mv('nastyplot', 'Nasty Plot', 'dark', 'x', 0, 100, 20, 'buff', { stat: ['spa', 2], self: 1 });
mv('confusion', 'Confusion', 'psychic', 's', 50, 100, 25, 'wind', { conf: 1, ch: 0.1 });
mv('psybeam', 'Psybeam', 'psychic', 's', 65, 100, 20, 'beam', { conf: 1, ch: 0.1 });
mv('bite', 'Bite', 'dark', 'p', 60, 100, 25, 'bite', { flinch: 0.3 });
mv('metalclaw', 'Metal Claw', 'steel', 'p', 60, 95, 35, 'slash');
mv('fairywind', 'Fairy Wind', 'fairy', 's', 45, 100, 30, 'wind');
mv('moonblast', 'Moonblast', 'fairy', 's', 95, 100, 15, 'bolt');
addRareTypes(TYPES); addRareMoves(MOVES, mv);

addMoves(MOVES);

// species: id, dex, name, types, [hp atk def spa spd spe], catch, exp, learnset "lvl:move", evo [lvl,'id'] or ['stone','id'], dex text
export const DEX = {};
const sp = (id, no, name, types, base, cr, exp, learn, evo, dex) => {
  DEX[id] = { id, no, name, types: types.split('/'), base, cr, exp, evo, dex, learn: learn.split(' ').map((s) => { const [l, m] = s.split(':'); if (!MOVES[m]) throw new Error('move ' + m); return [+l, m]; }) };
};
const BULB = '1:tackle 1:growl 5:vinewhip 10:razorleaf 12:sleeppowder 14:megadrain 16:bodyslam 20:seedflare';
sp('bulbasaur', 1, 'Bulbasaur', 'grass/poison', [45, 49, 49, 65, 65, 45], 45, 64, BULB, [16, 'ivysaur'], 'A seed planted on its back at birth grows as it naps in warm sunlight.');
sp('ivysaur', 2, 'Ivysaur', 'grass/poison', [60, 62, 63, 80, 80, 60], 45, 142, BULB, [32, 'venusaur'], 'The swelling bud fills the air with a sweet, calming scent.');
sp('venusaur', 3, 'Venusaur', 'grass/poison', [80, 82, 83, 100, 100, 80], 45, 236, BULB, null, 'Its enormous bloom drinks in sunlight and releases it as a blinding beam.');
const CHAR = '1:scratch 1:growl 5:metalclaw 7:ember 10:bite 13:firefang 16:headbutt 20:flamethrower';
sp('charmander', 4, 'Charmander', 'fire', [39, 52, 43, 60, 50, 65], 45, 62, CHAR, [16, 'charmeleon'], 'The flame on its tail flickers with its mood and blazes when it is excited.');
sp('charmeleon', 5, 'Charmeleon', 'fire', [58, 64, 58, 80, 65, 80], 45, 142, CHAR, [36, 'charizard'], 'Hot-headed and proud. Its tail fire whips around when it seeks a rival.');
sp('charizard', 6, 'Charizard', 'fire/flying', [78, 84, 78, 109, 85, 100], 45, 240, CHAR + ' 24:wingattack', null, 'Soars above the peaks of Kanto. Its breath is said to melt boulders.');
const SQ = '1:tackle 1:tailwhip 5:watergun 8:withdraw 10:bite 12:aquajet 14:waterpulse 18:bodyslam 22:hydropump';
sp('squirtle', 7, 'Squirtle', 'water', [44, 48, 65, 50, 64, 43], 45, 63, SQ, [16, 'wartortle'], 'A playful turtle that hides in its shell and shoots jets of foamy water.');
sp('wartortle', 8, 'Wartortle', 'water', [59, 63, 80, 65, 80, 58], 45, 142, SQ, [36, 'blastoise'], 'Its fluffy tail acts as a rudder when it swims through rapids.');
sp('blastoise', 9, 'Blastoise', 'water', [79, 83, 100, 85, 105, 78], 45, 239, SQ, null, 'Twin cannons on its shell fire water with pinpoint accuracy.');
const CAT = '1:tackle 1:stringshot 3:bugbite';
sp('caterpie', 10, 'Caterpie', 'bug', [45, 35, 35, 20, 20, 45], 255, 50, CAT, [7, 'metapod'], 'Hungry from dawn to dusk. It can chew through a leaf bigger than itself.');
sp('metapod', 11, 'Metapod', 'bug', [50, 40, 55, 25, 25, 30], 120, 72, CAT + ' 7:harden', [10, 'butterfree'], 'Inside its hard green shell, wings are quietly taking shape.');
sp('butterfree', 12, 'Butterfree', 'bug/flying', [60, 45, 50, 90, 80, 70], 45, 178, '1:tackle 10:confusion 10:gust 12:stunspore 13:sleeppowder 16:psybeam', null, 'Water-repellent scales let it gather pollen even in the rain.');
const WEE = '1:poisonsting 1:stringshot 3:bugbite';
sp('weedle', 13, 'Weedle', 'bug/poison', [40, 40, 30, 20, 20, 50], 255, 50, WEE, [7, 'kakuna'], 'The sharp horn on its head hides a potent barb.');
sp('kakuna', 14, 'Kakuna', 'bug/poison', [45, 40, 50, 25, 25, 35], 120, 72, WEE + ' 7:harden', [10, 'beedrill'], 'Hangs motionless from branches while it prepares to change.');
sp('beedrill', 15, 'Beedrill', 'bug/poison', [65, 90, 40, 45, 80, 75], 45, 178, '1:poisonsting 10:bugbite 11:focusenergy 14:wingattack 17:brickbreak', null, 'Patrols the forest edge at high speed, stingers raised.');
const PID = '1:tackle 1:sandattack 5:gust 9:quickattack 13:wingattack 18:agility';
sp('pidgey', 16, 'Pidgey', 'normal/flying', [40, 45, 40, 35, 35, 56], 255, 55, PID, [18, 'pidgeotto'], 'A gentle bird often seen kicking up sand along country paths.');
sp('pidgeotto', 17, 'Pidgeotto', 'normal/flying', [63, 60, 55, 50, 50, 71], 120, 122, PID, null, 'Circles its wide territory and defends the nest at its center.');
const RAT = '1:tackle 1:tailwhip 4:quickattack 7:focusenergy 10:bite 13:hyperfang 16:superfang';
sp('rattata', 19, 'Rattata', 'normal', [30, 56, 35, 25, 35, 72], 255, 55, RAT, [20, 'raticate'], 'Gnaws constantly to keep its ever-growing fangs trimmed.');
sp('raticate', 20, 'Raticate', 'normal', [55, 81, 60, 50, 70, 97], 127, 145, RAT, null, 'Uses its whiskers for balance and can swim across rivers.');
sp('spearow', 21, 'Spearow', 'normal/flying', [40, 60, 30, 31, 31, 70], 255, 56, '1:peck 1:growl 5:quickattack 9:focusenergy 12:wingattack', null, 'Loud and short-tempered. It hops through tall grass hunting bugs.');
sp('ekans', 23, 'Ekans', 'poison', [35, 60, 44, 40, 54, 55], 255, 60, '1:tackle 1:leer 4:poisonsting 9:bite 13:acid 17:screech 20:sludge', null, 'Slithers silently through the weeds, tasting the air.');
sp('pikachu', 25, 'Pikachu', 'electric', [38, 55, 40, 55, 50, 90], 190, 112, '1:thundershock 1:growl 5:quickattack 8:swift 10:thunderwave 13:spark 18:thunderbolt', null, 'Stores electricity in its cheeks. The rarest sight in Viridian Forest.');
sp('sandshrew', 27, 'Sandshrew', 'ground', [50, 75, 85, 20, 30, 40], 255, 60, '1:scratch 1:harden 5:sandattack 6:mudslap 10:bulldoze 14:swift', null, 'Curls into a ball and rolls through dry, rocky country.');
sp('nidoran', 29, 'Nidoran♀', 'poison', [55, 50, 52, 40, 40, 41], 235, 60, '1:growl 1:scratch 6:doublekick 9:poisonsting 13:bite 18:bodyslam', null, 'Small and cautious, with poisonous barbs it prefers not to use.');
sp('clefairy', 35, 'Clefairy', 'fairy', [70, 50, 48, 60, 65, 35], 150, 113, '1:pound 1:fairywind 7:sing 10:swift 12:bodyslam 20:moonblast', null, 'Elusive and adored. They gather in Mt. Moon to dance under moonlight.');
sp('jigglypuff', 39, 'Jigglypuff', 'normal/fairy', [115, 50, 25, 50, 25, 25], 170, 95, '1:pound 1:sing 5:fairywind 10:headbutt 14:bodyslam', null, 'Its lullaby puts anyone in earshot to sleep, friend or foe.');
sp('zubat', 41, 'Zubat', 'poison/flying', [40, 45, 35, 30, 40, 55], 255, 55, '1:absorb 5:supersonic 8:wingattack 11:bite 15:swift 18:leechlife', null, 'Navigates pitch-black caves with pulses of sound.');
sp('oddish', 43, 'Oddish', 'grass/poison', [45, 50, 55, 75, 65, 30], 255, 64, '1:absorb 1:tackle 7:acid 10:stunspore 12:sleeppowder 14:megadrain', null, 'Buries itself by day, leaving only its leaves above the soil.');
sp('paras', 46, 'Paras', 'bug/grass', [35, 70, 55, 45, 55, 25], 190, 60, '1:scratch 6:absorb 6:stunspore 10:bugbite 14:megadrain', null, 'Mushrooms sprout from its back and draw nourishment as it burrows.');
sp('mankey', 56, 'Mankey', 'fighting', [40, 80, 35, 35, 45, 70], 190, 61, '1:scratch 1:leer 4:karatechop 7:focusenergy 12:rockthrow 16:brickbreak', null, 'Lives in treetop colonies and boils over at the slightest provocation.');
sp('psyduck', 54, 'Psyduck', 'water', [50, 52, 48, 65, 50, 55], 190, 64, '1:scratch 1:watergun 9:confusion 13:waterpulse 17:psybeam', null, 'Always clutching its head. No one knows where its odd power comes from.');
sp('abra', 63, 'Abra', 'psychic', [30, 20, 20, 100, 55, 90], 200, 62, '1:confusion 10:swift 14:psybeam 16:recover', null, 'Sleeps eighteen hours a day and can teleport without waking.');
sp('geodude', 74, 'Geodude', 'rock/ground', [40, 80, 100, 30, 30, 20], 255, 65, '1:tackle 1:harden 6:rockthrow 10:bulldoze 14:mudslap 18:rockslide', null, 'Hikers often mistake it for a stone and trip right over it.');
sp('onix', 95, 'Onix', 'rock/ground', [35, 45, 160, 30, 45, 70], 60, 110, '1:tackle 1:harden 4:rockthrow 10:rocktomb 13:screech 16:bulldoze 20:rockslide', null, 'A serpent of boulders that tunnels through mountains.');
sp('staryu', 120, 'Staryu', 'water', [30, 45, 55, 70, 55, 85], 225, 100, '1:tackle 1:harden 4:watergun 10:swift 13:psybeam 16:waterpulse 18:recover', ['waterstone', 'starmie'], 'The core at its center glows in rhythm with the night sky.');
sp('starmie', 121, 'Starmie', 'water/psychic', [60, 75, 85, 100, 85, 115], 60, 170, '1:tackle 1:watergun 10:swift 14:waterpulse 17:psybeam 21:surf', null, 'Its seven-colored gem flickers with patterns some call a message from space.');
sp('magikarp', 129, 'Magikarp', 'water', [25, 30, 55, 15, 20, 80], 255, 45, '1:splash', [20, 'gyarados'], 'Famous for flopping. Patient trainers swear it is worth the wait.');
sp('gyarados', 130, 'Gyarados', 'water/flying', [95, 125, 79, 60, 100, 81], 45, 189, '1:waterfall 1:crunch 1:earthquake 1:hurricane', null, 'Once it appears, storms follow it across the sea.');
sp('omanyte', 138, 'Omanyte', 'rock/water', [35, 45, 100, 85, 55, 35], 45, 71, '1:tackle 1:withdraw 5:watergun 10:rockthrow 13:bite 15:waterpulse', null, 'Revived from an ancient spiral fossil. It drifts with ten waving arms.');
sp('kabuto', 140, 'Kabuto', 'rock/water', [35, 80, 90, 50, 45, 55], 45, 71, '1:scratch 1:harden 5:absorb 8:aquajet 10:rockthrow 14:rocktomb', null, 'An ancient shell-dweller revived from a dome-shaped fossil.');
addRareSpecies(sp);

addSpecies(DEX, MOVES);
addMissingno(DEX);

export const ITEMS = {
  pokeball: { name: 'Poké Ball', price: 200, ball: 1, icon: '🔴', desc: 'Catches wild Pokémon.' },
  greatball: { name: 'Great Ball', price: 600, ball: 1.6, icon: '🔵', desc: 'A better ball with a higher catch rate.', need: 1 },
  potion: { name: 'Potion', price: 300, heal: 20, icon: '🧪', desc: 'Restores 20 HP.' },
  superpotion: { name: 'Super Potion', price: 700, heal: 60, icon: '⚗️', desc: 'Restores 60 HP.', need: 1 },
  revive: { name: 'Revive', price: 1500, revive: 0.5, icon: '💛', desc: 'Revives a fainted Pokémon at half HP.', need: 1 },
  antidote: { name: 'Antidote', price: 100, cure: 'psn', icon: '🧪', desc: 'Cures a poisoned Pokémon.' },
  fullheal: { name: 'Full Heal', price: 250, cure: 1, icon: '✨', desc: 'Cures any status condition.' },
  ether: { name: 'Ether', price: 800, pp: 10, icon: '🫧', desc: 'Restores 10 PP to every move.' },
  rarecandy: { name: 'Rare Candy', price: 2000, candy: 1, icon: '🍬', desc: 'Raises level by 1. Available after the first badge.', need: 1 },
  waterstone: { name: 'Water Stone', price: 2100, stone: 1, icon: '💧', desc: 'Evolves Staryu.', need: 1 },
  repel: { name: 'Repel', price: 350, repel: 1, icon: '🧴', desc: 'Keeps wild Pokémon away for 90 seconds.' },
  parcel: { name: "Oak's Parcel", key: 1, icon: '📦', desc: 'A parcel for Professor Oak.' },
  tm_bomb: { name: 'TM: Rock Tomb', key: 1, tm: 'rocktomb', icon: '💿', desc: 'Teaches Rock Tomb. Reusable.' },
  tm_pulse: { name: 'TM: Water Pulse', key: 1, tm: 'waterpulse', icon: '💿', desc: 'Teaches Water Pulse. Reusable.' },
  helix: { name: 'Helix Fossil', key: 1, icon: '🐚', desc: 'A spiral fossil. The Pewter Museum can revive it.' },
  dome: { name: 'Dome Fossil', key: 1, icon: '🪨', desc: 'A dome-shaped fossil. The Pewter Museum can revive it.' },
  nugget: { name: 'Nugget', price: 1500, sellOnly: 1, icon: '🪙', desc: 'Pure gold. Sells for ₽1500 at any Mart.' },
  ticket: { name: 'S.S. Ticket', key: 1, icon: '🎫', desc: 'Passage aboard a cruise ship in Vermilion City.' },
};

addItems(ITEMS);

export const MAX_LEVEL = 100;
export const expFor = (l) => (l <= 1 ? 0 : l * l * l);
// Generous curve: low-level members catch up fast, members far ahead gain less.
// A trainer's foe always gives 1.5x what the same wild foe gives.
export const TRAINER_EXP = 1.5;
export function expGain(foe, me, trainer, active) {
  let g = wildExp(foe.id, foe.lv, me.lv, active);
  // The late cut phases in faster than foe level adds EXP, so hold the amount at or above what a level 20 foe gives.
  if (foe.lv > 20) g = Math.max(g, wildExp(foe.id, 20, me.lv, active) * (1 + 0.01 * (foe.lv - 20)));
  if (trainer) g *= TRAINER_EXP;
  return Math.max(1, Math.round(g));
}
function wildExp(id, lv, mine, active) {
  let g = (DEX[id].exp * lv) / 3.2 * 1.3 * (mine < 13 ? 1.5 : 1);
  g *= clamp(1 + (lv + 2 - mine) * 0.18, 0.3, 2.2);
  if (!active) g *= mine < lv ? 0.9 : 0.6;
  // Later campaign (foes above level 20): less EXP for members at or above the foe's level, so a full route
  // doesn't outrun the next boss. The cut eases toward the League, and members well behind keep the full amount.
  if (lv > 20) {
    const ahead = mine - lv, cut = 0.3 - 0.3 * clamp((lv - 35) / 20, 0, 1);
    g *= 1 - cut * clamp((ahead + 5) / 5, 0, 1) * clamp((lv - 20) / 4, 0, 1);
    g *= 1 + clamp((-5 - ahead) * 0.05, 0, 0.5);
  }
  return g;
}
export const STATUS = { par: ['PAR', '#e0b020', 'is paralyzed'], psn: ['PSN', '#a050c0', 'was poisoned'], brn: ['BRN', '#e06030', 'was burned'], slp: ['SLP', '#7a86a0', 'fell asleep'] };
export const STATNAMES = { hp: 'HP', atk: 'Attack', def: 'Defense', spa: 'Sp. Atk', spd: 'Sp. Def', spe: 'Speed', acc: 'Accuracy' };
// Raises a mon level by level. Returns list of {lv, learn:[ids], gain:{}}
export function addExp(m, amt) {
  const ups = []; m.exp += amt;
  while (m.lv < MAX_LEVEL && m.exp >= expFor(m.lv + 1)) {
    const old = m.stats; m.lv++; m.stats = calcStats(m);
    if (m.hp > 0) m.hp = Math.min(m.stats.hp, m.hp + m.stats.hp - old.hp);
    ups.push({ lv: m.lv, learn: learnable(m, m.lv), gain: Object.fromEntries(Object.keys(old).map((k) => [k, m.stats[k] - old[k]])) });
  }
  return ups;
}
export const learnable = (m, lv) => DEX[m.id].learn.filter(([l, id]) => l === lv && canLearn(m.id, id) && !m.moves.some((x) => x.id === id)).map(([, id]) => id);
export const nameOf = (m) => m.nick || DEX[m.id].name;
export function calcStats(m) {
  const b = DEX[m.id].base, L = m.lv;
  const v = b.map((s, i) => Math.floor(((2 * s + m.iv[i]) * L) / 100) + (i ? 5 : L + 10));
  return { hp: v[0], atk: v[1], def: v[2], spa: v[3], spd: v[4], spe: v[5] };
}
export function movesAt(id, lv) {
  if (ONLY_MOVE[id]) return [ONLY_MOVE[id]];
  const list = [];
  for (const [l, mid] of DEX[id].learn) if (l <= lv && canLearn(id, mid) && !list.includes(mid)) list.push(mid);
  if (lv > PICK_ABOVE && list.length > 4) return pickMoves(DEX[id], list, MOVES);
  // keep recent moves, but ensure at least one damaging move
  let out = list.slice(-4);
  if (!out.some((x) => MOVES[x].pow)) out[0] = list.filter((x) => MOVES[x].pow).pop();
  return out;
}
export const mkMove = (id) => ({ id, pp: MOVES[id].pp });
// Puts a species with a single allowed move back to that move, keeping its PP if it already knew it.
export function fixMoves(m) {
  const only = ONLY_MOVE[m.id];
  if (only && !(m.moves?.length === 1 && m.moves[0].id === only)) m.moves = [m.moves?.find((x) => x.id === only) || mkMove(only)];
  return m;
}
let uid = Date.now();
export const BADGES = [['boulder', 'Boulder Badge', '#a8a29a'], ['cascade', 'Cascade Badge', '#4aa8ff']];
addBadges(BADGES);
export function makeMon(id, lv, o = {}) {
  const m = { uid: ++uid, id, lv, exp: expFor(lv), iv: Array.from({ length: 6 }, () => o.iv ?? randi(6, 31)), moves: ((ONLY_MOVE[id] ? null : o.moves) || movesAt(id, lv)).map(mkMove), status: null, slp: 0, shiny: o.shiny ?? rollShiny(), met: o.met || '' };
  m.stats = calcStats(m); m.hp = m.stats.hp;
  return m;
}
export function healMon(m) { m.stats = calcStats(m); m.hp = m.stats.hp; m.status = null; m.slp = 0; m.moves.forEach((x) => (x.pp = MOVES[x.id].pp)); }
export function setSpecies(m, id) { const old = m.stats.hp, fresh = ONLY_MOVE[m.id] || ONLY_MOVE[id]; m.id = id; if (fresh) m.moves = movesAt(id, m.lv).map(mkMove); m.stats = calcStats(m); if (m.hp > 0) m.hp = clamp(m.hp + m.stats.hp - old, 1, m.stats.hp); }
export function evoFor(m) { const e = DEX[m.id].evo; return e && typeof e[0] === 'number' && m.lv >= e[0] ? e[1] : null; }

// `cure` is the one status an item cures, or 1 for any.
export const cures = (it, m) => !!it.cure && !!m.status && (it.cure === 1 || it.cure === m.status);
export function useItem(m, item) {
  const it = ITEMS[item];
  if (it.revive) { if (m.hp > 0) return null; m.hp = Math.floor(m.stats.hp * it.revive); m.status = null; return `${nameOf(m)} was revived!`; }
  if (m.hp <= 0 && !it.stone && !it.candy && !it.tm) return null;
  if (it.heal) { if (m.hp >= m.stats.hp) return null; const h = Math.min(it.heal, m.stats.hp - m.hp); m.hp += h; return `${nameOf(m)} recovered ${h} HP.`; }
  if (it.cure) { if (!cures(it, m)) return null; m.status = null; return `${nameOf(m)} was cured${it.cure === 'psn' ? ' of its poisoning' : ''}.`; }
  if (it.pp) { if (m.moves.every((x) => x.pp === MOVES[x.id].pp)) return null; m.moves.forEach((x) => (x.pp = Math.min(MOVES[x.id].pp, x.pp + it.pp))); return `${nameOf(m)}'s PP was restored.`; }
  return null;
}

// ---------- battle math ----------
// These rules never look at which side a Pokémon fights on.
export const stageMul = (s) => (s >= 0 ? (2 + s) / 2 : 2 / (2 - s));
export function battler(m) { fixMoves(m); return { m, st: { atk: 0, def: 0, spa: 0, spd: 0, spe: 0, acc: 0 }, conf: 0, flinch: false }; }
export const speedOf = (b) => b.m.stats.spe * stageMul(b.st.spe) * (b.m.status === 'par' ? 0.5 : 1);
export function calcDamage(a, d, mv, surge = false, fixed = false) {
  const A = a.m, D = d.m, eff = mv.id === 'struggle' ? 1 : effectiveness(mv.type, DEX[D.id].types);
  if (!eff) return { dmg: 0, eff, crit: false };
  if (mv.half) return { dmg: Math.max(1, Math.floor((D.hp / 2) * (surge ? 1.5 : 1))), eff, crit: false };
  const crit = !fixed && Math.random() < (mv.crit ? 1 / 6 : 1 / 16);
  const phys = mv.cat === 'p', ka = phys ? 'atk' : 'spa', kd = phys ? 'def' : 'spd';
  const atk = A.stats[ka] * stageMul(crit ? Math.max(0, a.st[ka]) : a.st[ka]);
  const def = D.stats[kd] * stageMul(crit ? Math.min(0, d.st[kd]) : d.st[kd]);
  let dmg = ((2 * A.lv) / 5 + 2) * mv.pow * (atk / def) / 50 + 2;
  if (DEX[A.id].types.includes(mv.type)) dmg *= 1.5;
  dmg *= (eff > 2 ? 3 : eff) * (crit ? 1.5 : 1) * (fixed ? 0.92 : rand(0.85, 1)) * (surge ? 1.75 : 1);
  if (A.status === 'brn' && phys) dmg *= 0.5;
  return { dmg: Math.max(1, Math.floor(dmg)), eff, crit };
}
export const PARALYSIS_CHANCE = 0.25;
export const hitChance = (a, mv) => (mv.acc / 100) * (mv.always || mv.self ? 1 : clamp(stageMul(a.st.acc) * 0.5 + 0.5, 0.6, 1.3));

// A Surge attack goes first and hits equally hard on either side.
export const priorityOf = ({ mv, surge }) => (MOVES[mv.id].pri || 0) + (surge ? 3 : 0);
export function aiChoose(a, d, smart) {
  const avail = a.m.moves.filter((x) => x.pp > 0);
  if (!avail.length) return { id: 'struggle', pp: 1 };
  const scored = avail.map((x) => {
    const mv = MOVES[x.id]; let s;
    if (mv.pow) s = calcDamage(a, d, mv, false, true).dmg * (mv.acc / 100) + 0.01;
    else if (mv.nothing) s = 0;
    else if (mv.heal) s = a.m.hp < a.m.stats.hp * 0.4 ? d.m.stats.hp : 0;
    else if (mv.st || mv.conf) s = ((mv.st && d.m.status) || (mv.conf && d.conf) || effectiveness(mv.type, DEX[d.m.id].types) === 0) ? 0 : d.m.stats.hp * 0.3;
    else { const [k] = mv.stat; const cur = mv.self ? a.st[k] : d.st[k]; s = Math.abs(cur) >= 2 ? 0 : d.m.stats.hp * 0.18; }
    return { x, s };
  }).sort((p, q) => q.s - p.s);
  if (Math.random() < smart) return scored[0].x;
  const ok = scored.filter((q) => q.s > 0);
  return (ok.length ? pick(ok).x : scored[0].x);
}
export function catchChance(m, item) {
  if (ITEMS[item].ball >= 255) return 1;
  const bonus = m.status === 'slp' ? 2 : m.status ? 1.5 : 1;
  const a = (((3 * m.stats.hp - 2 * m.hp) * DEX[m.id].cr * ITEMS[item].ball * bonus) / (3 * m.stats.hp));
  return rareCatch(m, clamp((a / 255) * 1.35 + 0.06, 0.05, 0.97));
}
