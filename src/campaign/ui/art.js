import { ITEMS } from '../../data.js';
import { TINTS } from './icons.js';

// Illustrated badges and items for the later campaign, in the 96x96 style of src/hd/play/art.js.

const O = 'stroke="#1a2240" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
const o2 = 'stroke="#1a2240" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"';
const grad = (id, a, b, c) => `<linearGradient id="${id}" x1="0.2" y1="0" x2="0.8" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${c || b}"/></linearGradient>`;
const rad = (id, a, b, c) => `<radialGradient id="${id}" cx=".38" cy=".34" r=".75"><stop offset="0" stop-color="${a}"/><stop offset=".5" stop-color="${b}"/><stop offset="1" stop-color="${c || b}"/></radialGradient>`;
const shine = (d, o = 0.6) => `<path d="${d}" fill="#fff" opacity="${o}"/>`;
const f1 = (v) => +v.toFixed(1);
const poly = (p) => p.map((q) => q.map(f1).join(',')).join(' ');
const at = (r, a, cx = 48, cy = 48) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
const ring = (n, r, off = -Math.PI / 2) => Array.from({ length: n }, (_, i) => at(r, off + (i / n) * Math.PI * 2));
const starPts = (n, R, r, off = -Math.PI / 2) => Array.from({ length: n * 2 }, (_, i) => at(i % 2 ? r : R, off + (i / n) * Math.PI));
const sparkle = (x, y, r, c = '#fff') => `<path d="M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}z" fill="${c}"/>`;

export const RAINBOW = ['#ff5a5a', '#ff9a3a', '#ffd84a', '#7ad860', '#3cc8b0', '#4a9aff', '#8a6aff', '#e86ad0'];

// ---------- badges ----------
const BADGE = {
  thunder(u) {
    const S = starPts(8, 44, 27), tones = ['#ffd27a', '#f09a2a', '#e8841e', '#c8641a', '#d8701c', '#e8841e', '#f4a030', '#ffc060'];
    let s = `<defs>${grad(u, '#fff6b0', '#ffc83a', '#e88a1a')}</defs><polygon points="${poly(S)}" fill="#f5a623" ${O}/>`;
    for (let i = 0; i < 8; i++) {
      const tip = S[i * 2], a = S[(i * 2 + 15) % 16], b = S[i * 2 + 1];
      s += `<polygon points="${poly([[48, 48], a, tip])}" fill="#ffe9a0"/><polygon points="${poly([[48, 48], tip, b])}" fill="${tones[i]}"/>`;
    }
    return s + `<polygon points="${poly(S)}" fill="none" ${O}/><polygon points="${poly(ring(8, 21, Math.PI / 8))}" fill="#e8741c" stroke="#a84a14" stroke-width="2.5" stroke-linejoin="round"/>` +
      `<polygon points="${poly(ring(8, 14, Math.PI / 8))}" fill="url(#${u})" stroke="#fff0b0" stroke-width="1.5"/>` + shine('M39 42l6-6h6l-12 12z', 0.8);
  },
  rainbow(u) {
    let s = `<defs>${rad(u, '#ffffff', '#fff4d0', '#e8c880')}</defs>`;
    const petal = 'M48 48C33 38 34 15 48 5c14 10 15 33 0 43z';
    RAINBOW.forEach((c, i) => { s += `<g transform="rotate(${i * 45} 48 48)"><path d="${petal}" fill="${c}" ${O}/><path d="M48 40V14" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".55"/></g>`; });
    return s + `<circle cx="48" cy="48" r="14" fill="url(#${u})" ${O}/><circle cx="48" cy="48" r="7" fill="#f6c84a" stroke="#d09a30" stroke-width="1.5"/>` + shine('M40 44a9 9 0 0 1 8-6c-3 2-5 4-6 8z', 0.9);
  },
  soul(u) {
    const d = 'M48 88C30 72 6 56 6 34 6 19 17 9 30 9c8 0 14 4 18 11 4-7 10-11 18-11 13 0 24 10 24 25 0 22-24 38-42 54z';
    const i = 'M48 74C36 63 20 52 20 37c0-9 6-15 13-15 7 0 11 5 15 11 4-6 8-11 15-11 7 0 13 6 13 15 0 15-16 26-28 37z';
    return `<defs>${grad(u, '#ffc0e0', '#ec6aac', '#a82a78')}${grad(u + 'i', '#ffe4f2', '#ff9ccc', '#e05a9e')}</defs><path d="${d}" fill="url(#${u})" ${O}/>` +
      `<path d="M48 22v11M10 38h10M86 38H76M48 84V74" stroke="#ffd8ec" stroke-width="1.5" opacity=".6"/>` +
      `<path d="${i}" fill="url(#${u}i)" stroke="#ffeaf4" stroke-width="2" stroke-linejoin="round"/>` + shine('M13 32c0-9 6-16 14-17-6 5-9 11-10 20z', 0.85) + sparkle(58, 40, 7);
  },
  marsh(u) {
    return `<defs>${grad(u, '#fff8c0', '#eec040', '#b07c14')}${grad(u + 'i', '#c88e1c', '#f2c848', '#fff4b0')}${rad(u + 'c', '#ffffff', '#ffe680', '#d8a020')}</defs>` +
      `<circle cx="48" cy="48" r="41" fill="url(#${u})" ${O}/><circle cx="48" cy="48" r="29" fill="url(#${u}i)" stroke="#9a6a10" stroke-width="3"/>` +
      `<circle cx="48" cy="48" r="35" fill="none" stroke="#fff6c8" stroke-width="1.5" stroke-dasharray="3 6.16" opacity=".8"/>` +
      `<circle cx="48" cy="48" r="16" fill="url(#${u}c)" stroke="#9a6a10" stroke-width="3"/>` + shine('M18 36A33 33 0 0 1 40 15c-8 7-14 14-18 25z', 0.75) + shine('M39 45a10 10 0 0 1 9-8c-4 3-6 6-7 11z', 0.9);
  },
  volcano(u) {
    const d = 'M50 4c4 14 14 20 18 32 4-4 6-9 6-15 9 10 14 22 14 35 0 21-18 35-40 35S8 77 8 57c0-12 6-21 14-29 0 7 2 12 6 15 2-17 12-28 22-39z';
    const i = 'M49 34c3 10 12 15 14 24 2-2 4-5 4-8 4 5 6 10 6 15 0 12-11 19-25 19S23 77 23 66c0-8 4-13 9-18 0 4 2 7 4 9 1-10 7-16 13-23z';
    return `<defs>${grad(u, '#ff9a6a', '#e8402e', '#a01828')}${grad(u + 'i', '#fff0a0', '#ffa83a', '#f0602a')}</defs><path d="${d}" fill="url(#${u})" ${O}/>` +
      `<path d="${i}" fill="url(#${u}i)" stroke="#ffd0a0" stroke-width="2" stroke-linejoin="round"/>` +
      `<path d="M48 58c5 7 10 11 10 16a10 8 0 0 1-20 0c0-5 5-9 10-16z" fill="#fff6c8"/>` + shine('M15 56c0-8 3-14 7-18 0 8-2 15-2 24-3-1-5-3-5-6z', 0.6);
  },
  earth(u) {
    const d = 'M84 8C90 50 70 82 34 80c-6 0-11-2-15-5-5-6-7-13-7-21C12 26 42 14 84 8z';
    return `<defs>${grad(u, '#b8f0a0', '#48b060', '#1c6a40')}</defs><path d="M8 88 30 66" stroke="#1a2240" stroke-width="10" stroke-linecap="round"/><path d="M8 88 30 66" stroke="#3a8a48" stroke-width="5" stroke-linecap="round"/>` +
      `<path d="${d}" fill="url(#${u})" ${O}/><path d="M84 8C90 50 70 82 34 80c-6 0-11-2-15-5z" fill="#0e4a30" opacity=".3"/>` +
      `<path d="M20 74C38 54 56 36 76 18M38 55l-2-22M38 55l22 4M52 41l1-17M52 41l18 3" fill="none" stroke="#e0ffc8" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>` + shine('M19 50c2-14 12-22 26-28-10 8-17 17-22 32z', 0.55);
  },
};
export const badgeBody = (id, u) => (BADGE[id] ? BADGE[id](u) : null);

// ---------- items ----------
const stone = (u, a, b, c, mark) => `<defs>${grad(u, a, b, c)}</defs><path d="M48 6l30 16 8 34-22 30H32L10 56l8-34z" fill="url(#${u})" ${O}/>` +
  `<path d="M48 18l21 11 6 25-16 21H37L21 54l6-25z" fill="#fff" opacity=".18" stroke="#fff" stroke-opacity=".5" stroke-width="1.5"/>` +
  `<path d="M48 6v12M78 22l-9 7M86 56l-11-2M64 86l-5-11M32 86l5-11M10 56l11-2M18 22l9 7" stroke="#fff" stroke-width="1.5" opacity=".45"/>` + mark + shine('M22 26l20-11-16 14z', 0.7);

const keyArt = (u, a, b, c, bow) => `<defs>${grad(u, a, b, c)}</defs><g transform="rotate(-40 48 48)"><path d="M38 43h52v10h-5v13h-9V53h-6v9h-9V53H38z" fill="url(#${u})" ${O}/><path d="M44 46.5h42" stroke="#fff" stroke-width="2" opacity=".6" stroke-linecap="round"/>${bow}</g>`;

const HM_MARK = {
  cut: '<path d="M34 62C40 44 50 36 64 32c-6 8-8 12-10 18l-6-2-2 8z" fill="#fff"/><path d="M33 63l9-9" stroke="#fff" stroke-width="5" stroke-linecap="round"/>',
  fly: '<path d="M66 32c0 16-10 26-24 27l-7 5 4-8c-3-3-4-7-3-10 8-2 12-5 16-10 5-1 10-2 14-4z" fill="#fff"/>',
  surf: '<path d="M30 60c8-2 10-26 26-26 7 0 11 5 10 11-4-4-10-2-10 4 0 6 5 10 11 11z" fill="#fff"/><path d="M32 66c5-3 9 3 16 0s11 3 16 0" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>',
  strength: '<path d="M38 38h5v8h2v-10h5v10h2v-8h5v9h2v-5h4v12c0 7-5 11-12 11h-3c-5 0-8-2-11-6l-5-7c-1-2 2-5 4-3l2 2z" fill="#fff"/>',
  flash: `<circle cx="48" cy="48" r="8" fill="#fff"/><path d="${ring(8, 1).map(([x, y]) => `M${f1(48 + (x - 48) * 12)} ${f1(48 + (y - 48) * 12)}L${f1(48 + (x - 48) * 18)} ${f1(48 + (y - 48) * 18)}`).join('')}" stroke="#fff" stroke-width="4" stroke-linecap="round"/>`,
};
const hmDisc = (u, c, mark) => `<defs>${grad(u, '#fff4b8', '#f0c048', '#b8801c')}${rad(u + 'c', '#ffffff', c, c)}</defs><circle cx="48" cy="48" r="41" fill="url(#${u})" ${O}/>` +
  `<circle cx="48" cy="48" r="36" fill="none" stroke="#a8701a" stroke-width="3" stroke-dasharray="4 5.42"/><circle cx="48" cy="48" r="30" fill="${c}" ${O}/><circle cx="48" cy="48" r="28.5" fill="url(#${u}c)" opacity=".35"/>` +
  `<path d="M48 48 27 27a30 30 0 0 1 14-8zM48 48l21 21a30 30 0 0 1-14 8z" fill="#fff" opacity=".25"/><g stroke="rgba(26,34,64,.45)" stroke-width="2.5" stroke-linejoin="round" paint-order="stroke">${mark || '<circle cx="48" cy="48" r="8" fill="#fff"/>'}</g>`;

/** Item illustrations. `kit` holds the shared shapes from src/hd/play/art.js. */
export function itemBodies({ ball, spray }) {
  const out = {
    ultraball: (u) => ball(u, '#6a7088', '#363b4e', '#1c2030', `<defs><clipPath id="${u}k"><path d="M10 48a38 38 0 0 1 76 0z"/></clipPath></defs><g clip-path="url(#${u}k)"><path d="M25 0h12v48H25zM59 0h12v48H59zM37 20h22v9H37z" fill="#f6c02e" stroke="#1a2240" stroke-width="2"/></g>`),
    masterball: (u) => ball(u, '#c890ff', '#8a48cc', '#52249a', `<defs>${rad(u + 'p', '#ffc0dc', '#ff6aa8', '#c83a80')}</defs><ellipse cx="24" cy="32" rx="9" ry="10" transform="rotate(-30 24 32)" fill="url(#${u}p)" ${o2}/><ellipse cx="72" cy="32" rx="9" ry="10" transform="rotate(30 72 32)" fill="url(#${u}p)" ${o2}/><path d="M41 29V17l7 8 7-8v12" fill="none" stroke="#fff" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>`),
    hyperpotion: (u) => spray(u, '#ffc0dc', '#f06aa8', '#b0306e'),
    maxpotion: (u) => spray(u, '#b0fff0', '#3cc8b4', '#1a7a80', '<path d="M44 55h8v6h6v7h-6v6h-8v-6h-6v-7h6z" fill="#1a7a80"/><path d="M30 60v10M66 60v10" stroke="#e8b030" stroke-width="4" stroke-linecap="round"/>'),
    maxrevive: (u) => `<defs>${grad(u, '#fff6c0', '#ffc030', '#d07010')}${grad(u + 'i', '#ffffff', '#ffe880', '#f0b030')}</defs><path d="M48 4l12 28 30 16-30 16-12 28-12-28L6 48l30-16z" fill="url(#${u})" ${O}/><path d="M48 16l14 32-14 32-14-32z" fill="url(#${u}i)" stroke="#fff6c8" stroke-width="2" stroke-linejoin="round"/><path d="M48 16v64M34 48h28" stroke="#fff" stroke-width="1.5" opacity=".6"/>${sparkle(76, 20, 9, '#fff2b0')}${sparkle(20, 78, 6, '#fff2b0')}`,
    firestone: (u) => stone(u, '#ffc080', '#f46a2a', '#b02a1c', `<path d="M50 26c2 9 14 14 14 26a16 15 0 0 1-32 0c0-6 3-10 6-13 0 4 2 6 4 7-1-8 3-15 8-20z" fill="#ffd84a" stroke="#c8501a" stroke-width="2" stroke-linejoin="round"/><path d="M48 48c3 5 7 7 7 11a7 6 0 0 1-14 0c0-4 4-6 7-11z" fill="#fff8c8"/>`),
    thunderstone: (u) => stone(u, '#c8f0a0', '#62b04a', '#2c6a3a', '<path d="M54 24 34 52h12l-4 22 22-32H51z" fill="#ffe040" stroke="#a87a10" stroke-width="2.5" stroke-linejoin="round"/>'),
    leafstone: (u) => stone(u, '#a8e8b0', '#3c9a5c', '#1c5a40', '<path d="M66 30c3 22-8 34-24 34l-8 6 4-9c-4-15 8-27 28-31z" fill="#c8f59a" stroke="#2c7a40" stroke-width="2.5" stroke-linejoin="round"/><path d="M38 63c6-10 12-17 20-24M46 53v-9M46 53h9" fill="none" stroke="#4aa850" stroke-width="2.5" stroke-linecap="round"/>'),
    moonstone: (u) => stone(u, '#a8b0e0', '#565c8a', '#262a48', `<path d="M54 28a20 20 0 1 0 14 30 17 17 0 0 1-14-30z" fill="#fff4c8" stroke="#c8b880" stroke-width="2" stroke-linejoin="round"/>${sparkle(60, 42, 6, '#fff4c8')}`),
    tea: (u) => `<defs>${grad(u, '#f0c890', '#c88a48', '#8a5428')}</defs><path d="M40 6c-4 5 4 7 0 12M56 6c-4 5 4 7 0 12" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" opacity=".8"/><rect x="34" y="20" width="28" height="12" rx="3" fill="#7a4a28" ${O}/><path d="M32 32h32l8 10v40a8 8 0 0 1-8 8H32a8 8 0 0 1-8-8V42z" fill="url(#${u})" ${O}/><rect x="24" y="48" width="48" height="28" fill="#fbf0d0" ${O}/><path d="M60 53c1 11-6 17-15 17l-6 3 3-6c-2-8 6-13 18-14z" fill="#5aa048" stroke="#2c6a30" stroke-width="2" stroke-linejoin="round"/><path d="M42 67l12-10" stroke="#c8f0a0" stroke-width="2" stroke-linecap="round"/>` + shine('M29 43l5-7h4l-5 8z', 0.7),
    liftkey: (u) => keyArt(u, '#ff9a90', '#e04848', '#981c2c', `<rect x="6" y="28" width="36" height="40" rx="8" fill="url(#${u})" ${O}/><rect x="13" y="35" width="22" height="26" rx="3" fill="#fff" ${o2}/><path d="M24 35v26" stroke="#981c2c" stroke-width="2.5"/>`),
    secretkey: (u) => keyArt(u, '#fff4b0', '#f0b92e', '#b07810', `<path d="M24 26c6 0 8 6 8 8 2-4 10-2 10 6 4 2 4 14 0 16 0 8-8 10-10 6 0 2-2 8-8 8s-8-6-8-8c-2 4-10 2-10-6-4-2-4-14 0-16 0-8 8-10 10-6 0-2 2-8 8-8z" fill="url(#${u})" ${O}/><circle cx="24" cy="48" r="9" fill="#e8402a" ${o2}/><circle cx="21" cy="45" r="3" fill="#ffd0b0"/>`),
    silphscope: (u) => `<defs>${grad(u, '#a8b0cc', '#5e6686', '#343a56')}${rad(u + 'l', '#f4e8ff', '#b088f0', '#5a3aa8')}</defs><path d="M4 40h88v16H4z" fill="#343a56" ${O}/><path d="M10 40c0-12 14-16 38-16s38 4 38 16v16c0 12-8 16-20 16-12 0-12-12-18-12S42 72 30 72c-12 0-20-4-20-16z" fill="url(#${u})" ${O}/><ellipse cx="30" cy="48" rx="13" ry="13" fill="url(#${u}l)" ${O}/><ellipse cx="66" cy="48" rx="13" ry="13" fill="url(#${u}l)" ${O}/><circle cx="30" cy="48" r="6" fill="none" stroke="#f0e0ff" stroke-width="1.5" opacity=".7"/><circle cx="66" cy="48" r="6" fill="none" stroke="#f0e0ff" stroke-width="1.5" opacity=".7"/><circle cx="25" cy="43" r="3.5" fill="#fff"/><circle cx="61" cy="43" r="3.5" fill="#fff"/><circle cx="48" cy="33" r="4" fill="#ff5a5a" ${o2}/>`,
    pokeflute: (u) => `<defs>${grad(u, '#fff0c0', '#e8b868', '#a8743a')}</defs><path d="M22 74c-6 6-4 12-10 16" fill="none" stroke="#c8403a" stroke-width="4" stroke-linecap="round"/><circle cx="12" cy="89" r="4" fill="#f0c048" ${o2}/><g transform="rotate(-45 48 48)"><rect x="-4" y="40" width="104" height="16" rx="5" fill="url(#${u})" ${O}/><path d="M12 40v16M86 40v16" stroke="#c8403a" stroke-width="7"/><path d="M20 44h60" stroke="#fff" stroke-width="2" opacity=".6" stroke-linecap="round"/>${[34, 46, 58, 70].map((x) => `<circle cx="${x}" cy="49" r="3.4" fill="#4a2c18"/>`).join('')}<ellipse cx="23" cy="49" rx="3" ry="2.4" fill="#4a2c18"/></g><path d="M72 66V50l12-3v15" fill="none" stroke="#6ab8ff" stroke-width="3.5" stroke-linejoin="round"/><ellipse cx="68" cy="67" rx="5" ry="4" fill="#6ab8ff"/><ellipse cx="80" cy="63" rx="5" ry="4" fill="#6ab8ff"/>`,
    cardkey: (u) => `<defs>${grad(u, '#ffffff', '#e4ecfa', '#b0c0dc')}${grad(u + 's', '#7ac0ff', '#2f6fd0', '#1c4498')}</defs><g transform="rotate(-10 48 48)"><rect x="8" y="20" width="80" height="56" rx="8" fill="url(#${u})" ${O}/><path d="M8 30h80v14H8z" fill="url(#${u}s)" ${O}/><rect x="18" y="52" width="18" height="14" rx="3" fill="#f0c048" ${o2}/><path d="M27 52v14M18 59h18" stroke="#a8701a" stroke-width="1.5"/><path d="M46 56h32M46 64h22" stroke="#7a88a8" stroke-width="4" stroke-linecap="round"/><circle cx="76" cy="37" r="3.5" fill="#7ae8a0"/></g>`,
    goldteeth: (u) => `<defs>${grad(u, '#ffa8b8', '#e86a84', '#b03a5c')}${grad(u + 'g', '#fff6c0', '#f6c030', '#c08010')}</defs><path d="M8 34c10-16 70-16 80 0v14c0 22-16 32-40 32S8 70 8 48z" fill="url(#${u})" ${O}/><path d="M16 40c12 6 52 6 64 0v10c0 14-12 22-32 22S16 64 16 50z" fill="url(#${u}g)" ${O}/><path d="M27 43v23M37 44.5V71M48 45v27M59 44.5V71M69 43v23" stroke="#b07810" stroke-width="2.5"/><path d="M22 50v6M41 51v10" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/>${sparkle(80, 20, 10, '#fff2b0')}`,
    amber: (u) => `<defs>${rad(u, '#fff0a0', '#f4a020', '#b85a10')}</defs><path d="M40 8c22-4 42 12 46 34s-12 42-38 46S8 74 10 50 20 12 40 8z" fill="url(#${u})" ${O}/><path d="M42 18c16-2 30 10 33 26s-10 30-28 33-28-10-27-27 8-30 22-32z" fill="#ffd060" opacity=".35"/><g fill="#6a2c0c" opacity=".85"><ellipse cx="48" cy="50" rx="5" ry="15"/><circle cx="48" cy="33" r="5"/><path d="M51 44c10-12 24-14 23-6-1 7-12 12-22 13zM45 44C35 32 21 30 22 38c1 7 12 12 22 13zM52 54c8 0 14 6 11 9-3 3-9-1-12-5zM44 54c-8 0-14 6-11 9 3 3 9-1 12-5z"/></g><path d="M46 29l-5-7M50 29l5-7" stroke="#6a2c0c" stroke-width="2" stroke-linecap="round"/><circle cx="30" cy="68" r="3" fill="#fff0b0" opacity=".7"/><circle cx="68" cy="66" r="2" fill="#fff0b0" opacity=".7"/>` + shine('M18 44c2-12 8-20 18-25-6 8-10 16-12 28z', 0.75),
  };
  for (const [id, it] of Object.entries(ITEMS)) if (it.hm) out[id] = (u) => hmDisc(u, TINTS[id], HM_MARK[it.hm]);
  return out;
}
