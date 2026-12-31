// Who gets a ceremony in the later campaign. No imports beyond data, so menus and celebrations can read it too.

const gym = (name, town, title, type, badge, greet, rally, concede, fx) => ({ name, town, gym: town + ' Gym', title, type, badge, greet, rally, concede, fx });

export const LEADERS = {
  surge: gym('Lt. Surge', 'Vermilion City', 'The Storm in Uniform', 'electric', 'thunder', 'salute', 'angry', 'salute', 'thunder'),
  erika: gym('Erika', 'Celadon City', 'Keeper of the Glasshouse Garden', 'grass', 'rainbow', 'bow', 'think', 'bow', 'rainbow'),
  koga: gym('Koga', 'Fuchsia City', 'Master of the Hidden Venom', 'poison', 'soul', 'ready', 'command', 'bow', 'venom'),
  sabrina: gym('Sabrina', 'Saffron City', 'The Mind That Sees Ahead', 'psychic', 'marsh', 'think', 'command', 'nod', 'mind'),
  blaine: gym('Blaine', 'Cinnabar Island', 'The Blazing Quizmaster', 'fire', 'volcano', 'laugh', 'fistpump', 'laugh', 'blaze'),
  // Giovanni fights as the Rocket boss before he is revealed as a leader.
  giovanni: { ...gym('Giovanni', 'Viridian City', 'The Shadow Beneath the Earth', 'ground', 'earth', 'command', 'angry', 'nod', 'quake'), gated: true },
};

const elite = (n, name, title, type, greet, rally, concede, fx) => ({
  name, gym: 'Pokémon League · Indigo Plateau', title, type, badge: null, greet, rally, concede, fx,
  rank: 'elite', seat: n, role: 'Elite Four', versus: 'Elite Four', kicker: `Pokémon League · Trial ${n} of 4`, music: 'league',
  won: { kick: `Elite Four · Trial ${n} of 4`, title: 'Trial Cleared', line: n < 4 ? `${name} steps aside. The next door opens.` : 'The Elite Four have fallen. The Champion awaits.' },
});

export const ELITE = {
  lorelei: elite(1, 'Lorelei', 'The Unthawing Strategist', 'ice', 'command', 'think', 'nod', 'frost'),
  bruno: elite(2, 'Bruno', 'The Fist That Splits Mountains', 'fighting', 'fistpump', 'angry', 'bow', 'brawl'),
  agatha: elite(3, 'Agatha', 'Elder of the Restless Spirits', 'ghost', 'laugh', 'angry', 'nod', 'haunt'),
  lance: elite(4, 'Lance', 'Warden of the Dragon Skies', 'dragon', 'command', 'ready', 'give', 'drake'),
};

const CHAMPION = {
  gym: 'Indigo Plateau · The Final Room', title: 'Reigning Champion of the Pokémon League', type: 'normal', badge: null,
  greet: 'taunt', rally: 'angry', concede: 'shrug', fx: 'crown', ico: 'medal', col: '#ffc23a',
  rank: 'champion', role: 'Champion', versus: 'Title Match', kicker: 'Pokémon League Championship', music: 'champion',
};

const PREFIX = /^(gym )?leader /i;
// 'Elite Four Lorelei' -> 'lorelei', for when a stand-in look is used.
const word = (name) => Object.keys(ELITE).find((k) => new RegExp(`\\b${k}\\b`, 'i').test(name));
const lookOf = (t) => (typeof t.look === 'string' ? t.look : t.look?.id || t.look?.name || '');

/**
 * Ceremony entry for a later-campaign trainer.
 * Returns an entry, false when this trainer must not get a ceremony, or undefined to leave the choice to the caller.
 */
export function bossOf(t) {
  if (!t) return undefined;
  const name = String(t.name || ''), look = lookOf(t);
  if (t.champion) {
    const who = name.replace(/^(pok[eé]mon league |league )?champion[:\s]*/i, '').trim() || name;
    return { ...CHAMPION, name: who, won: { kick: 'Pokémon League Championship', title: 'New Champion', line: `${who} yields the crown.` }, ...(typeof t.champion === 'object' ? t.champion : {}) };
  }
  const E = ELITE[look] || (typeof t.elite === 'string' && ELITE[t.elite]) || (t.boss && ELITE[word(name)]);
  if (E) return E;
  const L = LEADERS[look] || (typeof t.leader === 'string' && LEADERS[t.leader]) || (t.badge && Object.values(LEADERS).find((l) => l.badge === t.badge));
  if (!L) return undefined;
  if (L.gated && !(PREFIX.test(name) || t.leader || t.badge)) return false;
  return L;
}

/** Every gym's leader and town by badge id. */
export const GYMS = { boulder: ['Brock', 'Pewter City'], cascade: ['Misty', 'Cerulean City'] };
for (const L of Object.values(LEADERS)) GYMS[L.badge] = [L.name, L.town];
export const BADGE_NOTES = Object.fromEntries(Object.values(LEADERS).map((L) => [L.badge, `Proof of victory over ${L.name} of ${L.town}`]));
