import { ITEMS, MOVES, typeColor } from '../../data.js';

// 24x24 glyphs for the later campaign, read by src/ui.js.

/** Type glyphs in the same format as the ICONS table in src/ui.js. */
export const TYPE_ICONS = {
  ice: 'M10.7 9.8L10.7 6.8L7.7 4.4L8.6 3.0L10.7 4.4L10.7 2.4L12.0 1.0L13.3 2.4L13.3 4.4L15.4 3.0L16.3 4.4L13.3 6.8L13.3 9.7L15.9 8.3L16.4 4.5L18.1 4.6L17.9 7.1L19.7 6.1L21.5 6.5L21.0 8.3L19.2 9.3L21.5 10.4L20.7 11.9L17.2 10.5L14.6 12.0L17.2 13.5L20.7 12.1L21.5 13.6L19.2 14.7L21.0 15.7L21.5 17.5L19.7 17.9L17.9 16.9L18.1 19.4L16.4 19.5L15.9 15.7L13.3 14.3L13.3 17.2L16.3 19.6L15.4 21.0L13.3 19.6L13.3 21.6L12.0 23.0L10.7 21.6L10.7 19.6L8.6 21.0L7.7 19.6L10.7 17.2L10.7 14.3L8.1 15.7L7.6 19.5L5.9 19.4L6.1 16.9L4.3 17.9L2.5 17.5L3.0 15.7L4.8 14.7L2.5 13.6L3.3 12.1L6.8 13.5L9.4 12.0L6.8 10.5L3.3 11.9L2.5 10.4L4.8 9.3L3.0 8.3L2.5 6.5L4.3 6.1L6.1 7.1L5.9 4.6L7.6 4.5L8.1 8.3z',
  ghost: 'M12 2c4.7 0 8 3.6 8 8.4V21c0 .9-1 1.3-1.6.7l-1.9-1.9-1.8 1.9a1 1 0 0 1-1.4 0L12 20.4l-1.3 1.3a1 1 0 0 1-1.4 0l-1.8-1.9-1.9 1.9c-.6.6-1.6.2-1.6-.7V10.4C4 5.6 7.3 2 12 2zM9 8.2c-1 0-1.7 1.1-1.7 2.4S8 13 9 13s1.7-1.1 1.7-2.4S10 8.2 9 8.2zm6 0c-1 0-1.7 1.1-1.7 2.4S14 13 15 13s1.7-1.1 1.7-2.4S16 8.2 15 8.2z',
  // Dragon head in profile: swept horns, open jaw, spiked neck.
  dragon: 'M1.5 2.5c4 .5 7.5 1.6 10 3.5l-.8-4.5c2.2 1.2 3.8 3 4.6 5 1 .8 1.5 1.8 2.4 2.3l4 1.2c.8.3 1.3 1 1.3 1.8v1.7c0 .6-.5 1-1.1 1l-1.2-.1-.8 1.6-.9-1.7-5-.8 5 2.8c.7.4.6 1.5-.2 1.7l-5.3 1c.2 1.3.8 2.5 1.8 3.5H4c.3-1.4.8-2.6 1.6-3.6l-3.4-.4 3.4-2.8-3.8-1.6 4.6-1.7L2.5 9.5h5.3C6.5 6.5 4.3 4.2 1.5 2.5zM12 9.3c.5 1.8 2.4 2.5 4 1.6z',
};

/** Color of each hidden machine's disc. */
export const HM_TINT = { cut: '#6cc85a', fly: '#8fa8ff', surf: '#3d9bff', strength: '#e0703a', flash: '#f0b020' };

export const TINTS = {
  ultraball: '#f2c230', masterball: '#9a58e0', hyperpotion: '#f06aa8', maxpotion: '#3cc8b4', maxrevive: '#ffc83a',
  firestone: '#ff7a2f', thunderstone: '#c8d83a', leafstone: '#4cbf5a', moonstone: '#8a90c8',
  tea: '#c88a48', liftkey: '#e04848', silphscope: '#a080e0', pokeflute: '#f0c060', cardkey: '#4a9ae8', goldteeth: '#f0b92e', secretkey: '#ff7a4a', amber: '#f0a020',
};
for (const [id, it] of Object.entries(ITEMS)) {
  if (it.hm) TINTS[id] = HM_TINT[it.hm] || '#e8c060';
  else if (it.tm && MOVES[it.tm]) TINTS[id] = typeColor(MOVES[it.tm].type);
}

const stone = (c, mark) => `<path d="M12 2l7.5 4.5 1.5 8.5-6 7H9l-6-7 1.5-8.5z" fill="${c}"/>${mark}`;
const keyArt = (c, d, bow) => `<g transform="rotate(-40 12 12)"><path d="M10 10.8h12v2.4h-1.5V17h-2.4v-3.8h-1.4v2.6h-2.2v-2.6H10z" fill="${c}"/>${bow}<path d="M11 13.2h11" stroke="${d}" stroke-width=".8"/></g>`;
const hmDisc = (c) => `<circle cx="12" cy="12" r="10" fill="#f0c048"/><circle cx="12" cy="12" r="7.6" fill="${c}"/><path d="M12 12 6.6 6.6A7.6 7.6 0 0 1 10.5 4.6zM12 12l5.4 5.4a7.6 7.6 0 0 1-3.9 2z" fill="#fff" opacity=".5"/><circle cx="12" cy="12" r="2.8" fill="#1b2233"/>`;

/** Small item art. `kit` holds the shared shapes from src/ui.js. */
export function itemIcons({ ballArt, spray, disc }) {
  const out = {
    ultraball: ballArt('#3a3f52', '<path d="M6 4.2c1.2-.9 2.4-1.5 3.6-1.8V12H6zM18 4.2c-1.2-.9-2.4-1.5-3.6-1.8V12H18zM9 5.2h6v2.2H9z" fill="#f6c02e"/>'),
    masterball: ballArt('#8a48cc', '<circle cx="6" cy="8.2" r="2.3" fill="#ff6aa8"/><circle cx="18" cy="8.2" r="2.3" fill="#ff6aa8"/><path d="M10.2 8V4.6L12 6.6l1.8-2V8" fill="none" stroke="#fff" stroke-width="1.2" stroke-linejoin="round" stroke-linecap="round"/>'),
    hyperpotion: spray('#f06aa8'),
    maxpotion: spray('#3cc8b4'),
    maxrevive: '<path d="M12 1l3.2 6.6L22 12l-6.8 4.4L12 23l-3.2-6.6L2 12l6.8-4.4z" fill="#f2a020"/><path d="M12 4l4 8-4 8-4-8z" fill="#ffe680"/>',
    firestone: stone('#f0602a', '<path d="M12.5 6.5c.5 2.4 3.5 3.6 3.5 6.8a4 4 0 0 1-8 0c0-1.5.8-2.5 1.5-3.2.1 1 .5 1.5 1 1.8-.3-2 .6-4 2-5.4z" fill="#ffd860"/>'),
    thunderstone: stone('#6aa84a', '<path d="M13.5 5.5 8 13h3.6l-.8 5.5L16 11h-3.8z" fill="#ffe040"/>'),
    leafstone: stone('#3f9a58', '<path d="M17 7c.5 6-2.5 9.5-6.5 9.5L8 18l1.4-2.6C8 11 11.5 7.8 17 7z" fill="#c8f59a"/>'),
    moonstone: stone('#4e5478', '<path d="M13.5 6.5a5.5 5.5 0 1 0 4 8.2 4.8 4.8 0 0 1-4-8.2z" fill="#f4ecc8"/>'),
    tea: '<rect x="8.5" y="2" width="7" height="4" rx="1" fill="#8a5a30"/><path d="M8 6h8l2 3v11a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V9z" fill="#d8a060"/><rect x="6" y="11" width="12" height="7" fill="#fbf0d0"/><path d="M15 12.5c0 3-2 4.5-4.5 4.2l-1 .8.5-1.3c-.3-2.4 2-3.6 5-3.7z" fill="#5a9a48"/>',
    liftkey: keyArt('#e04848', '#8a1c28', '<rect x="2" y="7" width="9" height="10" rx="2" fill="#e04848"/><circle cx="6.5" cy="12" r="2.2" fill="#fff"/>'),
    secretkey: keyArt('#f0b92e', '#b07810', '<circle cx="6.5" cy="12" r="5" fill="#f0b92e"/><circle cx="6.5" cy="12" r="2.2" fill="#e8402a"/>'),
    silphscope: '<path d="M2 10c0-3 4-4 10-4s10 1 10 4v4c0 3-2 4-5 4-3 0-3.5-3-5-3s-2 3-5 3c-3 0-5-1-5-4z" fill="#5a6280"/><ellipse cx="7.5" cy="12" rx="3.4" ry="3.2" fill="#c8a0ff"/><ellipse cx="16.5" cy="12" rx="3.4" ry="3.2" fill="#c8a0ff"/><circle cx="6.6" cy="11" r="1" fill="#fff"/><circle cx="15.6" cy="11" r="1" fill="#fff"/>',
    pokeflute: '<g transform="rotate(-45 12 12)"><rect x="0" y="9.8" width="24" height="4.4" rx="1.5" fill="#f0c878"/><path d="M4 9.8v4.4M20.5 9.8v4.4" stroke="#c8403a" stroke-width="1.8"/><circle cx="9" cy="12" r="1" fill="#5a3a20"/><circle cx="12.5" cy="12" r="1" fill="#5a3a20"/><circle cx="16" cy="12" r="1" fill="#5a3a20"/></g>',
    cardkey: '<rect x="2" y="5" width="20" height="14" rx="2.5" fill="#eef4ff"/><path d="M2 8h20v3.5H2z" fill="#2f6fd0"/><rect x="5" y="13.5" width="5" height="3.5" rx=".8" fill="#f0b92e"/><path d="M13 15.2h6" stroke="#7a88a8" stroke-width="1.6"/>',
    goldteeth: '<path d="M2.5 8c3-3.5 16-3.5 19 0v4c0 5-4 7-9.5 7s-9.5-2-9.5-7z" fill="#e86a80"/><path d="M4.5 9.5c3 1.5 12 1.5 15 0v3c0 3-3 4.5-7.5 4.5S4.5 15.5 4.5 12.5z" fill="#ffcc3a"/><path d="M8.2 10.5v5.8M12 10.8V17M15.8 10.5v5.8" stroke="#b87810" stroke-width="1.1"/>',
    amber: '<path d="M10 2.5c5-1 10 3 11 8.5s-3 10-9 10.5S2.5 18 3 12.5 5.5 3.5 10 2.5z" fill="#f0a020"/><path d="M12 8.5c1.3 0 1.6 2 1.3 3.5 2.5-2.5 5-2.5 4.7-1-.2 1.2-2.6 2-4.8 2.2-.2 2-.6 3.3-1.2 3.3s-1-1.3-1.2-3.3C8.6 13 6.2 12.2 6 11c-.3-1.5 2.2-1.5 4.7 1-.3-1.5 0-3.5 1.3-3.5z" fill="#7a3a10"/><path d="M6.5 8.5c.8-1.8 2-2.8 3.5-3.2" stroke="#fff2c0" stroke-width="1.6" fill="none" stroke-linecap="round"/>',
  };
  for (const [id, it] of Object.entries(ITEMS)) {
    if (it.hm) out[id] = hmDisc(TINTS[id]);
    else if (it.tm && TINTS[id]) out[id] = disc(TINTS[id]);
  }
  return out;
}

/** Adds entries that are not defined yet, so another module's version of a shared type survives. */
export function fill(table, more) { for (const k in more) table[k] ||= more[k]; }
