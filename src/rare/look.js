// Colors and words for each rare Pokémon's appearance. Imports nothing.

// Dragon head in profile: swept horns, brow, snout and an open jaw.
export const RARE_ICONS = {
  dragon: 'M2 1.5 9.5 6.5 8 2.5l5.5 4.5 4 1.2 4.5 3.3v2.7l-7.5.8 5.5 3-1 1.8-6.5-1.3-3 4H3.5l3-5.5-4.5 1 3.5-4.5-4-1 4.5-2.5zM12 10l1.2 2.2 3.3-.7z',
};
// Classic effect colors for src/movefx.js.
export const RARE_FX = { dragon: { c: 0x7a5cff, c2: 0x60d8ff, style: 'psy', snd: 'dragon' } };

export const RARE_LOOK = {
  mew: { pal: [0xc0308a, 0xff7ac8, 0xffc4ec, 0xffffff], css: '#ff7ac8', kicker: 'Mythical encounter', title: 'A legend few believe in', enter: 'bubble',
    msg: (n) => `It can't be… the mythical ${n} has appeared!` },
  dratini: { pal: [0x2a48c0, 0x6a9cff, 0xb8dcff, 0xffffff], css: '#7aa8ff', title: 'Whispered of by anglers', enter: 'rise',
    msg: (n) => `Incredible! A rare ${n} slipped out of hiding!` },
  dragonair: { pal: [0x2a38c0, 0x5a8cff, 0x90e8ff, 0xffffff], css: '#6a9cff', title: 'Keeper of wind and water', enter: 'rise',
    msg: (n) => `The air shimmers… a rare ${n} glides into view!` },
  dragonite: { pal: [0xc05a10, 0xffa040, 0xffe0a0, 0xffffff], css: '#ffa040', title: 'Guardian of the open sky', enter: 'drop',
    msg: (n) => `The clouds part! A rare ${n} has descended!` },
  chansey: { pal: [0xc04878, 0xff98b8, 0xffd8e4, 0xffffff], css: '#ff98b8', title: 'A sign of good fortune', enter: 'bloom',
    msg: (n) => `What luck! A rare ${n} wandered into your path!` },
  scyther: { pal: [0x3a7a18, 0x8cd040, 0xd8f8a0, 0xffffff], css: '#8cd040', title: 'Blade of the deep woods', enter: 'dash',
    msg: (n) => `A flash of green! A rare ${n} bars your way!` },
  tauros: { pal: [0x9a4a18, 0xe8903c, 0xffd090, 0xfff8e8], css: '#e8903c', title: 'Thunder of the plains', enter: 'charge',
    msg: (n) => `The ground trembles! A rare ${n} charges in!` },
};
export const lookOf = (id) => RARE_LOOK[id];
export const rarityOf = (id) => (id === 'mew' ? 'Mythical' : 'Rare');
export const rareLine = (id, name, shiny) => RARE_LOOK[id].msg(shiny ? 'shining ' + name : name);

/** Minimap mark for a roaming rare, held at the rim when out of range. */
export function rareDot(g, x, y, c, u) {
  const dx = x - c, dy = y - c, d = Math.hypot(dx, dy), max = c - 8 * u;
  if (d > max) { x = c + (dx / d) * max; y = c + (dy / d) * max; }
  const r = (6 + Math.sin(performance.now() / 200) * 1.2) * u;
  g.beginPath();
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, q = i % 2 ? r * 0.4 : r; g.lineTo(x + Math.sin(a) * q, y - Math.cos(a) * q); }
  g.closePath(); g.lineJoin = 'round'; g.lineWidth = 2.4 * u; g.strokeStyle = '#2a1450'; g.stroke(); g.fillStyle = '#ffd84a'; g.fill();
}
