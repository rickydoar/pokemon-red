// Illustrated badges and items for menus and reward cards. 96x96 viewBox.
import { ITEMS, MOVES, typeColor } from '../../data.js';
import { badgeBody, itemBodies } from '../../campaign/ui/art.js';
import { TINTS, fill } from '../../campaign/ui/icons.js';

let uid = 0;
const O = 'stroke="#1a2240" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
const grad = (id, a, b, c) => `<linearGradient id="${id}" x1="0.2" y1="0" x2="0.8" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${c || b}"/></linearGradient>`;
const svg = (body, cls = '') => `<svg class="art96 ${cls}" viewBox="0 0 96 96" aria-hidden="true">${body}</svg>`;
const shine = (d, o = 0.6) => `<path d="${d}" fill="#fff" opacity="${o}"/>`;

const oct = (r, cx = 48, cy = 48) => Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
const poly = (p) => p.map((q) => q.map((v) => v.toFixed(1)).join(',')).join(' ');

export function badgeArt(id) {
  const u = 'b' + ++uid;
  if (id === 'boulder') {
    const A = oct(42), B = oct(25), tones = ['#8d93a6', '#6f7590', '#7d839a', '#a3a9bb', '#d5d9e4', '#f2f4fa', '#c3c8d6', '#a9afc0'];
    return svg(`<defs>${grad(u, '#eef0f6', '#aab0c2', '#7c8298')}</defs><polygon points="${poly(A)}" fill="#888" ${O}/>` +
      A.map((p, i) => `<polygon points="${poly([p, A[(i + 1) % 8], B[(i + 1) % 8], B[i]])}" fill="${tones[i]}"/>`).join('') +
      `<polygon points="${poly(B)}" fill="url(#${u})" stroke="#5c6278" stroke-width="2"/><polygon points="${poly(A)}" fill="none" ${O}/>` + shine('M34 36l10-8h10L36 50z', 0.7));
  }
  if (id === 'cascade') {
    const d = 'M48 5C60 26 82 42 82 60a34 32 0 0 1-68 0C14 42 36 26 48 5z';
    return svg(`<defs>${grad(u, '#bfeaff', '#3d9bff', '#1d4fc0')}</defs><path d="${d}" fill="url(#${u})" ${O}/>` +
      `<path d="M48 24c8 14 22 25 22 37a22 20 0 0 1-44 0c0-12 14-23 22-37z" fill="#7cc8ff" opacity=".55" stroke="#e6f6ff" stroke-width="2"/>` +
      `<path d="M48 24v57M26 61h44" stroke="#e6f6ff" stroke-width="1.5" opacity=".6"/>` + shine('M30 50c-6 8-6 18 0 24 0-10 4-18 10-28z', 0.85));
  }
  const more = badgeBody(id, u); if (more) return svg(more);
  return svg(`<circle cx="48" cy="48" r="36" fill="#f6cf72" ${O}/>`);
}

function ball(u, a, b, c, extra = '') {
  return `<defs>${grad(u, a, b, c)}${grad(u + 'w', '#ffffff', '#eef0f4', '#b9c2d6')}</defs><circle cx="48" cy="48" r="38" fill="url(#${u}w)"/><path d="M10 48a38 38 0 0 1 76 0z" fill="url(#${u})"/>${extra}` +
    `<path d="M10 48h76" stroke="#1a2240" stroke-width="8"/><circle cx="48" cy="48" r="38" fill="none" ${O}/><circle cx="48" cy="48" r="13" fill="#fff" stroke="#1a2240" stroke-width="7"/><circle cx="48" cy="48" r="6" fill="none" stroke="#b9c2d6" stroke-width="2.5"/>` +
    `<ellipse cx="32" cy="27" rx="9" ry="5" transform="rotate(-35 32 27)" fill="#fff" opacity=".75"/>`;
}
const spray = (u, a, b, c, mark) => `<defs>${grad(u, a, b, c)}</defs><path d="M34 8h26l10 8-2 6H52v8H42v-8h-8z" fill="#e8edf5" ${O}/><path d="M38 30h20l14 16v36a6 6 0 0 1-6 6H30a6 6 0 0 1-6-6V46z" fill="url(#${u})" ${O}/>` +
  `<rect x="24" y="52" width="48" height="26" fill="#fbf6ea" opacity=".92"/>${mark || `<path d="M44 56h8v6h6v7h-6v6h-8v-6h-6v-7h6z" fill="${c}"/>`}` + shine('M30 46l9-11h4l-8 12z', 0.7);
const gem = (u, a, b, c) => `<defs>${grad(u, a, b, c)}</defs><path d="M48 6l34 28-14 52H28L14 34z" fill="url(#${u})" ${O}/><path d="M48 6l12 30-12 50-12-50z" fill="#fff" opacity=".28"/><path d="M14 34l22 2M82 34l-22 2" stroke="#fff" stroke-width="2" opacity=".6"/>` + shine('M44 16l-8 18h-12z', 0.6);
const disc = (u, c) => `<defs>${grad(u, '#ffffff', c, c)}</defs><circle cx="48" cy="48" r="38" fill="${c}"/><circle cx="48" cy="48" r="38" fill="url(#${u})" opacity=".45"/><path d="M48 48 20 22a38 38 0 0 1 20-11zM48 48l28 26a38 38 0 0 1-20 11z" fill="#fff" opacity=".5"/><circle cx="48" cy="48" r="38" fill="none" ${O}/><circle cx="48" cy="48" r="14" fill="#e8edf5" ${O}/><circle cx="48" cy="48" r="6" fill="#1a2240"/>`;

const ART = {
  pokeball: (u) => ball(u, '#ff8a70', '#ef4b3f', '#b8242c'),
  greatball: (u) => ball(u, '#8cc0ff', '#3b7bea', '#2348a8', `<path d="M20 30l16 6-8-18zM76 30l-16 6 8-18z" fill="#ef4b3f" stroke="#1a2240" stroke-width="2.5" stroke-linejoin="round"/>`),
  potion: (u) => spray(u, '#d6a8ff', '#a66be0', '#6c3aa8'),
  superpotion: (u) => spray(u, '#ffc890', '#f08a3c', '#b8501c'),
  antidote: (u) => spray(u, '#e4f49a', '#a8c83a', '#6c8a18', '<path d="M48 55c4 5 8 9 8 13a8 8 0 0 1-16 0c0-4 4-8 8-13z" fill="#8a48c0"/><path d="M39 75l18-18" stroke="#6c8a18" stroke-width="4" stroke-linecap="round"/>'),
  fullheal: (u) => spray(u, '#fff0a0', '#e8b830', '#b07c10'),
  ether: (u) => spray(u, '#b0f0ff', '#4cc3d9', '#1f86a8', '<circle cx="42" cy="68" r="6" fill="#1f86a8"/><circle cx="55" cy="61" r="4" fill="#1f86a8"/>'),
  repel: (u) => spray(u, '#b0e8a8', '#5aa86a', '#2f7044', '<path d="M40 59l16 12M56 59 40 71" stroke="#2f7044" stroke-width="5" stroke-linecap="round"/>'),
  revive: (u) => `<defs>${grad(u, '#fff6c0', '#f2b632', '#c8781a')}</defs><path d="M48 6l26 42-26 42-26-42z" fill="url(#${u})" ${O}/><path d="M48 6v84M22 48h52" stroke="#fff" stroke-width="2" opacity=".5"/>` + shine('M45 16v28H30z'),
  waterstone: (u) => gem(u, '#b8e6ff', '#3d9bff', '#1d4fc0'),
  rarecandy: (u) => `<defs>${grad(u, '#a8ccff', '#4a7cf0', '#2a48b0')}</defs><path d="M6 30l22 10v16L6 66l6-18zM90 30 68 40v16l22 10-6-18z" fill="#9cc0ff" ${O}/><circle cx="48" cy="48" r="24" fill="url(#${u})" ${O}/><path d="M34 42a15 15 0 0 1 12-10" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round"/>`,
  parcel: (u) => `<defs>${grad(u, '#f0cc94', '#d0a068', '#a87848')}</defs><path d="M48 10l38 18v40L48 88 10 68V28z" fill="url(#${u})" ${O}/><path d="M48 10l38 18-38 20-38-20z" fill="#f6dcae" ${O}/><path d="M48 48v40" ${O}/><path d="M29 19l38 19v14l-9 5V43L20 24z" fill="#ef4b3f" stroke="#1a2240" stroke-width="2" stroke-linejoin="round"/><path d="M18 50l18 9v12l-18-9z" fill="#fbf6ea" stroke="#1a2240" stroke-width="2"/>`,
  helix: (u) => `<defs>${grad(u, '#fff2d4', '#dcc090', '#a88458')}</defs><path d="M84 50A36 36 0 1 1 60 16l22 14z" fill="url(#${u})" ${O}/><path d="M48 50a5 5 0 1 1 10 0 11 11 0 1 1-22 0 18 18 0 1 1 36 0 26 26 0 0 1-8 19" fill="none" stroke="#8a6440" stroke-width="4.5" stroke-linecap="round"/><path d="M30 22l5 8M18 40l9 3M18 60l9-3M32 78l5-8M52 84l-1-9M48 16v8" stroke="#b08a5c" stroke-width="3" stroke-linecap="round"/>`,
  dome: (u) => `<defs>${grad(u, '#f0c088', '#b87c48', '#7a4a28')}</defs><path d="M8 70C8 36 26 18 48 18s40 18 40 52l-14-6-10 10H32l-10-10z" fill="url(#${u})" ${O}/><path d="M48 20v52M30 28c-4 12-4 28 2 44M66 28c4 12 4 28-2 44" fill="none" stroke="#7a4a28" stroke-width="3.5" stroke-linecap="round"/><ellipse cx="37" cy="44" rx="5" ry="3.5" fill="#3a2010"/><ellipse cx="59" cy="44" rx="5" ry="3.5" fill="#3a2010"/>` + shine('M18 50c2-12 8-18 14-22-4 8-6 14-7 24z', 0.45),
  nugget: (u) => `<defs>${grad(u, '#fff4b0', '#f0b92e', '#b87810')}</defs><path d="M26 18l30-6 26 22-4 34-32 14-30-20 4-26z" fill="url(#${u})" ${O}/><path d="M32 28l22-5 8 16-26 8z" fill="#fff6c8"/><path d="M62 39l16 29M36 47l10 35" stroke="#b87810" stroke-width="3"/>`,
  ticket: (u) => `<defs>${grad(u, '#fff4cc', '#f2d58a', '#d8a850')}</defs><g transform="rotate(-12 48 48)"><path d="M6 26h84v14a8 8 0 0 0 0 16v14H6V56a8 8 0 0 0 0-16z" fill="url(#${u})" ${O}/><path d="M66 30v36" stroke="#a8803a" stroke-width="3" stroke-dasharray="5 5"/><path d="M38 36v24M30 42h16M26 52a12 10 0 0 0 24 0" fill="none" stroke="#2a5aa8" stroke-width="4" stroke-linecap="round"/><circle cx="38" cy="35" r="3" fill="#2a5aa8"/><path d="M73 42h8M73 50h8" stroke="#a8803a" stroke-width="3" stroke-linecap="round"/></g>`,
  dex: (u) => `<defs>${grad(u, '#ff7a68', '#e03a34', '#a01c28')}</defs><path d="M22 8h40l14 14v60a6 6 0 0 1-6 6H22a6 6 0 0 1-6-6V14a6 6 0 0 1 6-6z" fill="url(#${u})" ${O}/><circle cx="32" cy="24" r="9" fill="#5ac8ff" stroke="#fff" stroke-width="3.5"/><circle cx="29" cy="21" r="3" fill="#fff"/><circle cx="50" cy="18" r="3.5" fill="#ffd040"/><circle cx="60" cy="18" r="3.5" fill="#70e080"/><rect x="26" y="42" width="40" height="26" rx="3" fill="#cfe8d8" ${O}/><path d="M32 50h20M32 58h28" stroke="#6a9a80" stroke-width="3.5" stroke-linecap="round"/><path d="M30 78h12M36 72v12" stroke="#1a2240" stroke-width="4" stroke-linecap="round"/>`,
};
fill(ART, itemBodies({ ball, spray }));

export function itemArt(id) {
  const u = 'i' + ++uid, it = ITEMS[id];
  if (it?.tm) return svg(disc(u, typeColor(MOVES[it.tm].type)));
  return svg((ART[id] || ((v) => gem(v, '#fff', '#f6cf72', '#c89030')))(u));
}
export const ITEM_TINT = { pokeball: '#ef4b3f', greatball: '#3b7bea', potion: '#a66be0', superpotion: '#f08a3c', antidote: '#a8c83a', fullheal: '#e8b830', ether: '#4cc3d9', repel: '#5aa86a', revive: '#f2b632', waterstone: '#3d9bff', rarecandy: '#4a7cf0', parcel: '#d0a068', helix: '#dcc090', dome: '#c88a50', nugget: '#f0b92e', ticket: '#f2d58a', dex: '#e8483a', tm_bomb: '#c4a15a', tm_pulse: '#4aa8ff' };
fill(ITEM_TINT, TINTS);
