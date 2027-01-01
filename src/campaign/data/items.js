// Items and badges added for the later campaign. No imports.
const key = (name, desc, icon = '🔑') => ({ name, key: 1, icon, desc });
const tm = (id, name) => [`tm_${id}`, { name: 'TM: ' + name, key: 1, tm: id, icon: '💿', desc: `Teaches ${name}. Reusable.` }];
const hm = (id, name, desc) => [`hm_${id}`, { name: 'HM: ' + name, key: 1, hm: id, icon: '📀', desc }];
const stone = (name, desc) => ({ name, price: 2100, stone: 1, icon: '💎', desc, need: 3 });

export const NEW_ITEMS = {
  ultraball: { name: 'Ultra Ball', price: 1200, ball: 2.2, icon: '🟡', desc: 'A high-performance ball.', need: 4 },
  masterball: { name: 'Master Ball', ball: 255, icon: '🟣', desc: 'Catches any wild Pokémon without fail.' },
  hyperpotion: { name: 'Hyper Potion', price: 1200, heal: 120, icon: '🧪', desc: 'Restores 120 HP.', need: 3 },
  maxpotion: { name: 'Max Potion', price: 2500, heal: 999, icon: '🧪', desc: 'Fully restores HP.', need: 6 },
  maxrevive: { name: 'Max Revive', price: 4000, revive: 1, icon: '💛', desc: 'Revives a fainted Pokémon with full HP.', need: 6 },
  firestone: stone('Fire Stone', 'Evolves Growlithe, Vulpix and Eevee.'),
  thunderstone: stone('Thunder Stone', 'Evolves Pikachu and Eevee.'),
  leafstone: stone('Leaf Stone', 'Evolves Gloom, Weepinbell and Exeggcute.'),
  moonstone: stone('Moon Stone', 'Evolves Clefairy, Jigglypuff and Nidorina.'),
  ...Object.fromEntries([
    hm('cut', 'Cut', 'Teaches Cut. A Pokémon that knows it can cut down small trees. Reusable.'),
    hm('fly', 'Fly', 'Teaches Fly. A Pokémon that knows it can carry you across chasms. Reusable.'),
    hm('surf', 'Surf', 'Teaches Surf. A Pokémon that knows it can carry you across water. Reusable.'),
    hm('strength', 'Strength', 'Teaches Strength. A Pokémon that knows it can push heavy boulders. Reusable.'),
    hm('flash', 'Flash', 'Teaches Flash. A Pokémon that knows it can light dark caves and reveal hidden paths. Reusable.'),
    tm('thunderbolt', 'Thunderbolt'), tm('gigadrain', 'Giga Drain'), tm('sludgebomb', 'Sludge Bomb'), tm('psychic', 'Psychic'),
    tm('fireblast', 'Fire Blast'), tm('earthquake', 'Earthquake'), tm('icebeam', 'Ice Beam'), tm('shadowball', 'Shadow Ball'),
    tm('brickbreak', 'Brick Break'), tm('swordsdance', 'Swords Dance'),
  ]),
  tea: key('Tea', 'A flask of fresh tea. The guards around Saffron City are said to love it.'),
  liftkey: key('Lift Key', 'Operates the elevator in the Rocket Hideout.'),
  silphscope: key('Silph Scope', 'A lens that reveals the true form of ghosts.'),
  pokeflute: key('Poké Flute', 'Its bright tune wakes even the deepest sleeper.'),
  cardkey: key('Card Key', 'Opens the locked doors inside Silph Co.'),
  goldteeth: key('Gold Teeth', "The Safari warden's lost dentures."),
  secretkey: key('Secret Key', 'Opens the Cinnabar Gym.'),
  amber: key('Old Amber', 'Amber holding ancient genes. A lab can revive what is inside.'),
};

export const NEW_BADGES = [
  ['thunder', 'Thunder Badge', '#f5a623'], ['rainbow', 'Rainbow Badge', '#6fcf6a'], ['soul', 'Soul Badge', '#e86aa8'],
  ['marsh', 'Marsh Badge', '#e8c040'], ['volcano', 'Volcano Badge', '#e8503a'], ['earth', 'Earth Badge', '#4aa860'],
];
