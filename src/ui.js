import './hd/ui.css';
import { TYPE_ICONS, itemIcons, fill as fillIcons } from './campaign/ui/icons.js';
import { input, hit, held, clock, wait, clamp } from './core.js';
import { sfx, audio } from './audio.js';
import { shinyMark } from './shiny/ui.js';
import { G } from './state.js';
import { typeColor, STATUS, nameOf, DEX } from './data.js';
import { RARE_ICONS } from './rare/look.js';

// ---------- fonts ----------
const FONTS = [['HD Sans', 'figtree-latin-wght-normal', '300 900', 'normal'], ['HD Punch', 'barlow-condensed-latin-800-italic', '800', 'italic'], ['HD Serif', 'cormorant-garamond-latin-wght-normal', '300 700', 'normal'], ['HD Serif', 'cormorant-garamond-latin-wght-italic', '300 700', 'italic'], ['HD Logo', 'lilita-one-latin-400-normal', '400', 'normal']];
if (document.fonts && window.FontFace) for (const [fam, file, weight, style] of FONTS) {
  const f = new FontFace(fam, `url(${import.meta.env.BASE_URL}hd/fonts/${file}.woff2) format('woff2')`, { weight, style, display: 'swap' });
  document.fonts.add(f); f.load().catch(() => {});
}

// ---------- clean capture ----------
// `nohud` on <body> hides the interface. Mode switches replace body.className wholesale, so carry it across.
if (new URLSearchParams(location.search).has('nohud')) document.body.classList.add('nohud');
new MutationObserver((recs) => {
  const cl = document.body.classList;
  if (cl.contains('nohud')) return;
  const old = (recs[0].oldValue || '').split(/\s+/).filter(Boolean);
  if (!old.includes('nohud')) return;
  const rest = old.filter((c) => c !== 'nohud').join(' ');
  if (rest !== document.body.className.trim()) cl.add('nohud');
}).observe(document.body, { attributes: true, attributeFilter: ['class'], attributeOldValue: true });

// ---------- icons ----------
// 24x24 glyphs. Entries are filled paths unless they start with 's:' (stroked).
const ICONS = {
  fight: 'M14.5 17.5 3 6V3h3l11.5 11.5zM13 19l6-6 1.4 1.4-2.3 2.3 3 3-2.1 2.1-3-3-2.3 2.3zM16 8 21 3v3l-3.5 3.5zM5 14l5 5-1.4 1.4-2.3-2.3-1.3 1.3-1.4-1.4L3.9 18l-2.3-2.3zM9.5 12.5 8 11l3-3 1.5 1.5z',
  bag: 'M9 5V4a3 3 0 0 1 6 0v1a5 5 0 0 1 4 5v9a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-9a5 5 0 0 1 4-5zm2 0h2V4a1 1 0 0 0-2 0zM8 13v5h8v-5zm2 1.5h4V16h-4z',
  ball: 'M2.05 11a10 10 0 0 1 19.9 0h-5.6a4.5 4.5 0 0 0-8.7 0zm0 2h5.6a4.5 4.5 0 0 0 8.7 0h5.6a10 10 0 0 1-19.9 0zM12 9.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z',
  run: 'M13 3h7a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1h-7v-2.5h5.5v-13H13zM10 6.5 15.5 12 10 17.5v-4H3v-3h7z',
  bolt: 'M13.5 2 4 13.5h6.5L9.5 22 20 9.5h-7z',
  menu: 'M4 5h16v2.6H4zm0 5.7h16v2.6H4zm0 5.7h11V19H4z',
  map: 'M9 3 3 5.2V21l6-2.2 6 2.2 6-2.2V3l-6 2.2zm1 3.2 4 1.5v10.1l-4-1.5z',
  sound: 'M3 9h4l5-4.5v15L7 15H3zm12.2-1.6a6.2 6.2 0 0 1 0 9.2l-1.3-1.5a4.2 4.2 0 0 0 0-6.2zm2.6-3a10.2 10.2 0 0 1 0 15.2l-1.3-1.5a8.2 8.2 0 0 0 0-12.2z',
  mute: 'M3 9h4l5-4.5v15L7 15H3zm12.4-.4L18 11.2l2.6-2.6L22 10l-2.6 2.6L22 15.2l-1.4 1.4-2.6-2.6-2.6 2.6-1.4-1.4 2.6-2.6L14 10z',
  nav: 'M22 12 3 4l4.5 8L3 20z',
  close: 's:M6 6l12 12M18 6 6 18',
  down: 's:M6 9l6 6 6-6',
  back: 's:M15 5l-7 7 7 7',
  up: 'M12 5l8 10H4z',
  dn: 'M12 19 4 9h16z',
  star: 'M12 1.5c.9 6 4.5 9.6 10.5 10.5-6 .9-9.6 4.5-10.5 10.5C11.1 16.5 7.5 12.9 1.5 12 7.5 11.1 11.1 7.5 12 1.5z',
  dex: 'M6 2h12a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm2 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm-1 6v7h10v-7z',
  medal: 'M7 2h4l1.5 4.2L14 2h4l-3 7.3A6.5 6.5 0 1 1 9.4 9.7zM12 11.5l1.2 2.4 2.6.4-1.9 1.8.5 2.6-2.4-1.3-2.4 1.3.5-2.6-1.9-1.8 2.6-.4z',
  save: 'M4 3h13l4 4v13a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zm3 2v5h9V5zm5 8a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  help: 'M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm0 4.5c-2.2 0-3.7 1.3-3.8 3.3h2.2c.1-.9.7-1.4 1.6-1.4s1.5.5 1.5 1.3c0 1.4-2.6 1.6-2.6 4v.6h2.2v-.5c0-1.6 2.7-1.9 2.7-4.2 0-1.9-1.6-3.1-3.8-3.1zm0 9a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6z',
  pin: 'M12 2a7.5 7.5 0 0 1 7.5 7.5C19.5 15 12 22 12 22S4.5 15 4.5 9.5A7.5 7.5 0 0 1 12 2zm0 4.7a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6z',
  diamond: 'M12 2l10 10-10 10L2 12z',
  plus: 's:M12 5v14M5 12h14',
  minus: 's:M5 12h14',
  target: 's:M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM12 2v4M12 18v4M2 12h4M18 12h4',
  heal: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
  key: 'M8 6a6 6 0 0 1 5.7 4.2H22v3.6h-2V17h-3.4v-3.2h-2.9A6 6 0 1 1 8 6zm-1 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  grid: 'M3 3h8v8H3zm10 0h8v8h-8zM3 13h8v8H3zm10 0h8v8h-8z',
  coin: 'M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm0 4a6 6 0 1 0 0 12 6 6 0 0 0 0-12z',
  gear: 'M10.3 2h3.4l.5 2.6 1.6.7 2.2-1.5 2.4 2.4-1.5 2.2.7 1.6 2.4.5v3.4l-2.6.5-.7 1.6 1.5 2.2-2.4 2.4-2.2-1.5-1.6.7-.5 2.4h-3.4l-.5-2.6-1.6-.7L6 20.4 3.6 18l1.5-2.2-.7-1.6L2 13.7v-3.4l2.6-.5.7-1.6L3.8 6 6.2 3.6l2.2 1.5 1.6-.7zM12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z',
  rotate: 's:M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3M18 3v4h-4M6 21v-4h4',
  // types
  normal: 'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zm0 5a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  fire: 'M13 1.5c.8 4.5 6.5 7 6.5 13a7.5 7.5 0 0 1-15 0c0-3 1.6-5 3-6.5.2 2 1 3 2 3.5C9 7.5 10.5 4 13 1.5zM12 13c-1.5 2-3 3-3 5a3 3 0 0 0 6 0c0-2-1.5-3-3-5z',
  water: 'M12 2c3.5 5 7.5 9 7.5 13.2a7.5 7.5 0 0 1-15 0C4.5 11 8.5 7 12 2zM8 15a4 4 0 0 0 4 4v-1.8A2.2 2.2 0 0 1 9.8 15z',
  electric: 'M13.5 2 4 13.5h6.5L9.5 22 20 9.5h-7z',
  grass: 'M21 3c1 11-4 17-11 17-1.3 0-2.4-.3-3.3-.8L4.4 21.5 3 20.1l2.4-2.4C4.5 16.6 4 15.3 4 13.8 4 7 10 3.5 21 3zm-5 5c-4 2-7 5-9 8.5 3-3 6-5.5 9-8.5z',
  fighting: 'M7 4h2.5v6H11V3h2.5v7H15V4h2.5v6.5H19V7h2v7.5c0 4-3 7-7 7h-2.5c-2.5 0-4.5-1.2-6-3.2L3 14.5c-.8-1.2.8-2.6 2-1.7L7 14.5z',
  poison: 'M12 2.5c5 0 8.5 3.3 8.5 7.8 0 2.6-1.3 4.4-3 5.4V20a1.5 1.5 0 0 1-1.5 1.5H8A1.5 1.5 0 0 1 6.5 20v-4.3c-1.7-1-3-2.8-3-5.4 0-4.5 3.5-7.8 8.5-7.8zM8.7 8.5a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4zm6.6 0a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4z',
  ground: 'M2 20l6-11 3.5 5.5L15 8l7 12z',
  flying: 'M22 3c0 9-5 15-13 15.5L5 21l-1.4-1.4L7 16.5C5 15 4.5 13 5 11c4-1 6-2.5 8-5 3-.5 6-1.5 9-3z',
  psychic: 'M12 5c5 0 9 4 10.5 7-1.5 3-5.5 7-10.5 7S3 15 1.5 12C3 9 7 5 12 5zm0 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm0 2.2a1.8 1.8 0 1 1 0 3.6 1.8 1.8 0 0 1 0-3.6z',
  bug: 'M11.2 8.5V21C7.5 20.6 5 17.8 5 14.5s2.5-5.7 6.2-6zm1.6 0c3.7.3 6.2 2.7 6.2 6s-2.5 6.1-6.2 6.5zM8.5 7.3a3.6 3.6 0 0 1 7 0z',
  rock: 'M8 3h8l6 7-3 10H6l-4-9zm1 2.5L5.5 11l5 2 2-5z',
  dark: 'M14.5 2.3A10 10 0 1 0 21.7 15 8.5 8.5 0 0 1 14.5 2.3z',
  steel: 'M12 2l8.7 5v10L12 22l-8.7-5V7zm0 6a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  fairy: 'M12 1.5l2.6 7.9 7.9 2.6-7.9 2.6L12 22.5l-2.6-7.9L1.5 12l7.9-2.6z',
  ...RARE_ICONS,
};
fillIcons(ICONS, TYPE_ICONS);
export function icon(name, cls = '') {
  const d = ICONS[name] || ICONS.normal, s = d.startsWith('s:');
  return `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${s ? d.slice(2) : d}" ${s ? 'fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"' : 'fill="currentColor" fill-rule="evenodd"'}/></svg>`;
}
const ballArt = (top, extra = '') => `<circle cx="12" cy="12" r="10" fill="#f4f1ea"/><path d="M2 12a10 10 0 0 1 20 0z" fill="${top}"/>${extra}<path d="M2 12h20" stroke="#1b2233" stroke-width="2.4"/><circle cx="12" cy="12" r="10" fill="none" stroke="#1b2233" stroke-width="1.6"/><circle cx="12" cy="12" r="3.4" fill="#fff" stroke="#1b2233" stroke-width="2.2"/>`;
const spray = (c) => `<path d="M8 2h8l1 3h-4v2h-2V5H8z" fill="#e8edf5"/><path d="M9 7h6l3 5v8a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-8z" fill="${c}"/><path d="M11 12h2v2h2v2h-2v2h-2v-2H9v-2h2z" fill="#fff"/>`;
const gem = (c, l) => `<path d="M12 2l8 7-3 12H7L4 9z" fill="${c}"/><path d="M12 2l3 8-3 11-3-11z" fill="${l}"/>`;
const disc = (c) => `<circle cx="12" cy="12" r="10" fill="${c}"/><path d="M12 12 5 5a10 10 0 0 1 5-2.8zM12 12l7 7a10 10 0 0 1-5 2.8z" fill="#fff" opacity=".45"/><circle cx="12" cy="12" r="3" fill="#1b2233"/>`;
const ITEM_ART = {
  pokeball: ballArt('#ef4b3f'), greatball: ballArt('#3b7bea', '<path d="M5 7l4 1-1.5-3.5zM19 7l-4 1 1.5-3.5z" fill="#ef4b3f"/>'),
  potion: spray('#a66be0'), superpotion: spray('#f08a3c'), antidote: spray('#a8c83a'), fullheal: spray('#e8b830'), ether: spray('#4cc3d9'), repel: spray('#5aa86a'),
  revive: gem('#f2b632', '#ffe48a'), waterstone: gem('#3d9bff', '#a8dcff'),
  rarecandy: '<path d="M2 8l5 2v4l-5 2zM22 8l-5 2v4l5 2z" fill="#8fb8ff"/><circle cx="12" cy="12" r="6" fill="#4a7cf0"/><path d="M9 10a3.5 3.5 0 0 1 3-1.5" stroke="#fff" stroke-width="1.8" fill="none" stroke-linecap="round"/>',
  parcel: '<path d="M12 2l9 4.5v11L12 22l-9-4.5v-11z" fill="#c99a5e"/><path d="M12 2l9 4.5-9 4.5-9-4.5z" fill="#e6c08a"/><path d="M12 11v11" stroke="#9a6c38" stroke-width="1.5"/>',
  tm_bomb: disc('#c4a15a'), tm_pulse: disc('#4aa8ff'),
  helix: '<circle cx="12" cy="12" r="9.5" fill="#d8c49a"/><path d="M12 12a1.5 1.5 0 1 1 3 0 3 3 0 1 1-6 0 4.8 4.8 0 1 1 9.6 0" fill="none" stroke="#8a6c44" stroke-width="1.8" stroke-linecap="round"/>',
  dome: '<path d="M2.5 17a9.5 10 0 0 1 19 0z" fill="#b08a5c"/><path d="M12 7v10M7 9l1.5 8M17 9l-1.5 8" stroke="#7a5a38" stroke-width="1.5"/>',
  nugget: '<path d="M7 5l7-1 6 5-1 8-8 3-7-5 1-6z" fill="#f0b92e"/><path d="M8 7l5-1 2 4-6 2z" fill="#fff0a8"/>',
  ticket: '<path d="M2 6h20v4a2 2 0 0 0 0 4v4H2v-4a2 2 0 0 0 0-4z" fill="#f2d58a"/><path d="M15 7v10" stroke="#a8803a" stroke-width="1.5" stroke-dasharray="2 2"/>',
};
fillIcons(ITEM_ART, itemIcons({ ballArt, spray, disc }));
export const itemIcon = (id) => (ITEM_ART[id] ? `<svg class="ico art" viewBox="0 0 24 24" aria-hidden="true">${ITEM_ART[id]}</svg>` : icon('diamond'));
export const ballIcon = () => itemIcon('pokeball');

export const root = document.getElementById('ui');
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function el(html, cls = '', parent = root, tag = 'div') { const d = document.createElement(tag); d.className = cls; d.innerHTML = html; parent.append(d); if (cls === 'hud') dressHud(d); else if (cls === 'titlescreen') { const t = d.querySelector('.logo h1'); if (t) t.dataset.t = t.textContent; } return d; }

// Swap the text glyphs authored in main.js and menus.js for drawn icons.
const HUD_ICONS = { menu: 'menu', team: 'ball', bag: 'bag', map: 'map', mute: 'sound' };
function dressHud(h) {
  const ar = h.querySelector('.arrow'); if (ar) ar.innerHTML = icon('nav');
  for (const b of h.querySelectorAll('.btns button[data-m]')) {
    const k = b.dataset.m; if (!HUD_ICONS[k]) continue;
    b.setAttribute('aria-label', b.title);
    if (k !== 'mute') { b.innerHTML = icon(HUD_ICONS[k]); continue; }
    const paint = (off) => { b.innerHTML = icon(off ? 'mute' : 'sound'); b.classList.toggle('muted', off); };
    paint(!!audio.muted);
    new MutationObserver(() => { if (!b.querySelector('svg')) paint(!!audio.muted || b.textContent === '×'); }).observe(b, { childList: true, characterData: true, subtree: true });
  }
  const hint = h.querySelector('.hint');
  if (hint && !hint.children.length) hint.innerHTML = hint.textContent.split(' · ').map((s) => { const [k, ...w] = s.split(' '); return `<span><kbd>${esc(k)}</kbd>${esc(w.join(' '))}</span>`; }).join('');
}
export const types = (ts) => ts.map((t) => `<span class="type t-${t}" style="--c:${typeColor(t)}">${icon(t)}${t}</span>`).join('');
export const statusTag = (s) => (s ? `<span class="st" style="--c:${STATUS[s][1]}">${STATUS[s][0]}</span>` : '');
export const hpClass = (f) => (f > 0.5 ? 'g' : f > 0.2 ? 'y' : 'r');
export const hpBar = (m) => { const f = m.hp / m.stats.hp; return `<div class="bar"><i class="${hpClass(f)}" style="width:${f * 100}%"></i></div>`; };
export const monName = (m) => esc(nameOf(m)) + (m.shiny ? ' ' + shinyMark() : '');
const OK = ['Enter', 'Space', 'KeyE', 'NumpadEnter'], BACK = ['Escape', 'Backspace', 'KeyX'];

const stack = [];
export const uiOpen = () => stack.length > 0;
export const topUI = () => stack[stack.length - 1];
export function pushUI(h) { stack.push(h); input.pressed.clear(); return h; }
export function popUI(h) { const i = stack.indexOf(h); if (i >= 0) stack.splice(i, 1); h.el?.remove(); }
export function closeAllUI() { while (stack.length) stack.pop().el?.remove(); }
const tickers = [];
export const onUITick = (fn) => tickers.push(fn);
export function tickUI(dt) {
  topUI()?.tick?.(dt);
  for (const f of tickers) f(dt);
  for (let i = live.length - 1; i >= 0; i--) { const a = live[i]; a.t += dt; if (a.fn?.(a.t, dt) === false || a.t >= a.dur) { live.splice(i, 1); a.end?.(); } }
  syncAnimations(dt);
}
// Interface motion tied to the game clock, so manually stepped capture stays in sync.
const live = [];
export function uiAnim(dur, fn, end) { const a = { t: 0, dur, fn, end }; if (clock.skip) { fn?.(dur, dur); end?.(); } else { live.push(a); fn?.(0, 0); } return a; }
export const uiAfter = (s, fn) => uiAnim(s, null, fn);
let synced = null;
function syncAnimations(dt) {
  if (!document.getAnimations) return;
  if (!G.manual) { if (synced) { for (const a of synced) if (a.playState === 'paused') a.play(); synced = null; } return; }
  synced ||= new Set();
  const now = document.getAnimations();
  for (const a of now) {
    if (a.playState === 'finished' || a.playState === 'idle') continue;
    if (!synced.has(a)) { synced.add(a); a.pause(); a.currentTime = 0; continue; }
    const end = a.effect?.getComputedTiming().endTime ?? 0, t = (a.currentTime || 0) + dt * 1000;
    if (t >= end) { synced.delete(a); a.finish(); } else a.currentTime = t;
  }
  if (synced.size > 200) synced = new Set([...synced].filter((a) => a.playState === 'paused'));
  else if (synced.size > now.length) for (const a of synced) if (a.effect?.target?.isConnected === false) synced.delete(a);
}

// Low-level: attach keyboard + mouse navigation to buttons inside a container.
export function nav(container, onPick, { onBack, onFocus, start = 0, keys, horizontal } = {}) {
  const h = { i: start, onBack };
  const btns = () => [...container.querySelectorAll('button[data-i]')];
  const show = (scroll = true) => { const b = btns(); if (!b.length) return; h.i = Math.max(0, Math.min(b.length - 1, h.i)); b.forEach((x, k) => x.classList.toggle('focus', k === h.i)); if (scroll) b[h.i].scrollIntoView({ block: 'nearest' }); onFocus?.(b[h.i]); };
  h.refresh = show; h.btns = btns;
  const pickB = (b) => { if (!b) return; if (b.classList.contains('off')) sfx('back'); else sfx('select'); onPick(b.dataset.i, b); };
  container.addEventListener('click', (e) => { const b = e.target.closest('button[data-i]'); if (!b || (h.on && topUI() !== h)) return; h.i = btns().indexOf(b); pickB(b); });
  container.addEventListener('mousemove', (e) => { if (!e.movementX && !e.movementY) return; const b = e.target.closest('button[data-i]'); if (!b) return; const k = btns().indexOf(b); if (k !== h.i) { h.i = k; show(false); } });
  const move = (dx, dy) => {
    const b = btns(); if (!b.length) return;
    const r0 = b[h.i].getBoundingClientRect(), cx = r0.left + r0.width / 2, cy = r0.top + r0.height / 2;
    let best = -1, bs = 1e9;
    b.forEach((x, k) => { if (k === h.i) return; const r = x.getBoundingClientRect(), ox = r.left + r.width / 2 - cx, oy = r.top + r.height / 2 - cy, f = ox * dx + oy * dy, s = Math.abs(ox * dy + oy * dx); if (f < 4) return; if (dx && s > r0.height && !horizontal) return; const sc = f + s * 2.5; if (sc < bs) { bs = sc; best = k; } });
    if (best < 0) { if (dy) best = (h.i + dy + b.length) % b.length; else if (horizontal) best = (h.i + dx + b.length) % b.length; }
    if (best >= 0) { h.i = best; sfx('blip'); show(); }
  };
  h.tick = () => {
    if (keys?.(h)) return;
    if (hit('ArrowUp', 'KeyW')) move(0, -1); else if (hit('ArrowDown', 'KeyS')) move(0, 1);
    else if (hit('ArrowLeft', 'KeyA')) move(-1, 0); else if (hit('ArrowRight', 'KeyD')) move(1, 0);
    else if (hit(...OK)) pickB(btns()[h.i]);
    else if (onBack && hit(...BACK)) { sfx('back'); onBack(); }
  };
  h.on = true; show();
  return h;
}

// ---------- dialogue ----------
let dlg, dlgName, dlgText;
function ensureDlg() { if (dlg) return; dlg = el(`<div class="who"></div><div class="txt"></div><div class="more">${icon('down')}</div>`, 'dialog panel hidden'); dlgName = dlg.querySelector('.who'); dlgText = dlg.querySelector('.txt'); dlg.onclick = () => topUI()?.advance?.(); }
export function fmt(s) { if (G.retext) s = G.retext(s); return G.S ? s.replaceAll('{name}', G.S.name).replaceAll('{rival}', G.S.rival) : s; }
function setDlg(who, text) { ensureDlg(); dlg.classList.remove('hidden'); dlgName.textContent = fmt(who || ''); dlgName.style.display = who ? '' : 'none'; dlgText.textContent = text; }
export function hideDlg() { dlg?.classList.add('hidden'); }

export async function say(who, ...lines) {
  for (let line of lines.flat()) {
    if (!line) continue;
    // "{who}|text" inline speaker switch
    let w = who; const k = line.indexOf('|'); if (k >= 0) { w = line.slice(0, k); line = line.slice(k + 1); }
    line = fmt(line); (G.log ||= []).push(line);
    if (G.autoDialog) { await null; continue; }
    G.onLine?.(fmt(w || ''), line);
    await new Promise((res) => {
      setDlg(w, ''); let n = 0, shown = -1, done = false; dlg.classList.remove('done');
      // The unrevealed tail keeps its space so words never jump between lines.
      const head = document.createTextNode(''), tail = el('', 'rest', dlgText, 'span'); dlgText.prepend(head);
      const h = {
        text: line,
        tick(dt) { if (!done) { n += dt * (held(...OK) ? 140 : 70); const i = Math.floor(n); if (i !== shown) { shown = i; head.data = line.slice(0, i); tail.textContent = line.slice(i); } if (n >= line.length) { done = true; dlgText.textContent = line; dlg.classList.add('done'); } } if (hit(...OK, 'Escape', 'KeyX')) h.advance(); },
        advance() { if (!done) { done = true; dlgText.textContent = line; dlg.classList.add('done'); } else { sfx('blip'); popUI(h); hideDlg(); res(); } },
      };
      pushUI(h);
    });
  }
}
// opts: [{label, value, html, off}] or strings
export function choose(who, text, opts, { back } = {}) {
  opts = opts.map((o) => (typeof o === 'string' ? { label: o, value: o } : o));
  if (G.autoDialog) return Promise.resolve(opts[G.autoChoice ?? 0].value);
  if (text) { G.onLine?.(fmt(who || ''), fmt(text)); setDlg(who, fmt(text)); dlg.classList.add('done'); }
  return new Promise((res) => {
    const box = el(opts.map((o, i) => `<button data-i="${i}" class="${o.off ? 'off' : ''}">${o.html || esc(o.label)}</button>`).join(''), 'choice panel');
    const fin = (v) => { popUI(h); hideDlg(); res(v); };
    const h = nav(box, (i) => { if (!opts[i].off) fin(opts[i].value); }, { onBack: back !== undefined ? () => fin(back) : null, start: 0 });
    h.el = box; h.text = text; h.opts = opts; pushUI(h);
  });
}
export const ask = (who, text) => choose(who, text, [{ label: 'Yes', value: true }, { label: 'No', value: false }], { back: false });

export function toast(text, cls = '') { const L = layer('toasts'); while (L.children.length > 2) L.firstChild.remove(); const t = el(esc(text), 'toast panel ' + cls, L); uiAfter(2.6, () => t.classList.add('out')); uiAfter(3.2, () => t.remove()); }
const layers = {};
export function layer(id) { return (layers[id] ||= Object.assign(el('', id), { id })); }
const CREST = '<svg class="crest" viewBox="0 0 320 24" aria-hidden="true"><path d="M0 12h128M192 12h128" stroke="currentColor" stroke-width="1"/><path d="M160 2l10 10-10 10-10-10z" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M160 7l5 5-5 5-5-5zM140 9l3 3-3 3-3-3zM180 9l3 3-3 3-3-3z" fill="currentColor"/></svg>';
export function banner(title, sub = '') { const L = layer('banner'); L.innerHTML = `<div><span class="kick">Kanto</span><h1>${esc(title)}</h1>${CREST}<p>${esc(sub)}</p></div>`; const d = L.firstChild; uiAfter(4.6, () => d.remove()); }
export async function fade(to, color = '#000', ms = 280) { const own = G.onFade?.(to); if (own) return own; const L = layer('fade'); L.style.background = color; L.style.transitionDuration = (clock.skip ? 0 : ms) + 'ms'; L.style.opacity = to; await wait(ms / 1000); }

// Generic modal. build(body, close, refresh) renders content with data-i buttons; onPick(i, close, refresh)
export function modal(title, cls, build, onPick, { closable = true, onFocus, keys, empty, ico, kicker, foot, after, tick } = {}) {
  return new Promise((res) => {
    const ov = el(`<div class="modal panel ${cls}"><header>${ico ? `<span class="mico">${icon(ico)}</span>` : ''}<div class="mttl">${kicker ? `<span class="mkick">${kicker}</span>` : ''}<h2>${title}</h2></div>${closable ? `<button class="close" aria-label="Close">${icon('close')}</button>` : ''}</header><div class="body"></div>${foot ? `<footer>${foot.map(([k, l]) => `<span><kbd>${k}</kbd>${l}</span>`).join('')}</footer>` : ''}</div>`, 'overlay' + (ico || cls.includes('screen') ? ' scr' : ''));
    const body = ov.querySelector('.body');
    let closed = false;
    const close = (v) => { if (closed) return; closed = true; popUI(h); res(v ?? null); };
    const refresh = () => { const st = [...body.querySelectorAll('.scroll')].map((s) => s.scrollTop); body.innerHTML = build(); [...body.querySelectorAll('.scroll')].forEach((s, i) => (s.scrollTop = st[i] || 0)); h?.refresh(); api.after?.(); };
    const api = { body, close, refresh, ov, after };
    body.innerHTML = build(api);
    var h = nav(body, (i, b) => { if (!closed) onPick(i, api, b); }, { start: Math.max(0, [...body.querySelectorAll('button[data-i]')].findIndex((b) => b.classList.contains('start'))), onBack: closable ? () => close(null) : null, onFocus: onFocus && ((b) => onFocus(b.dataset.i, api)), keys: keys && ((n) => keys(n, api)) });
    h.el = ov; h.api = api; h.title = title;
    if (tick) { const t0 = h.tick; h.tick = (dt) => { t0(dt); if (!closed) tick(dt, api); }; }
    after?.(api);
    ov.querySelector('.close')?.addEventListener('click', () => { if (topUI() === h) { sfx('back'); close(); } });
    pushUI(h);
  });
}

// ---------- 3D-anchored text ----------
export function floatText(pos, text, cls, cam) {
  if (clock.skip || (G.noRender && !G.keepFloats)) return;
  const v = pos.clone().project(cam); if (v.z > 1) return;
  cls ||= '';
  const num = /^[-+]\d+$/.test(text), cap = num ? { super: 'Super effective', crit: 'Critical', weak: 'Resisted' }[cls] : '';
  const arrow = cls === 'up' || cls === 'dn' ? icon(cls) : '';
  const d = el(`${arrow}<span class="fv" data-t="${esc(text)}">${esc(text)}</span>${cap ? `<span class="fc">${cap}</span>` : ''}`, 'float ' + cls + (num ? ' num' : ' word'), layer('floats'));
  const side = Math.random() < 0.5 ? -1 : 1, L = d.parentNode;
  const x = clamp((v.x * 0.5 + 0.5) * 100 + side * (1 + Math.random() * 3), 10, 90); let y = clamp((-v.y * 0.5 + 0.5) * 100, 32, 76);
  for (const o of L.children) if (o !== d && Math.abs(o._x - x) < 14 && Math.abs(o._y - y) < 11) y = o._y + 12 > 84 ? o._y - 12 : o._y + 12;
  d._x = x; d._y = y; d.style.left = x + '%'; d.style.top = y + '%';
  const big = cls === 'super' || cls === 'crit', dur = big ? 1.5 : 1.3;
  uiAnim(dur, (t) => {
    const k = t / dur;
    // slam in oversized, rebound, hang, then drift away
    const s = t < 0.07 ? 2.1 - 1.25 * (t / 0.07) : t < 0.16 ? 0.85 + 0.23 * ((t - 0.07) / 0.09) : t < 0.26 ? 1.08 - 0.08 * ((t - 0.16) / 0.1) : 1 - Math.max(0, k - 0.8) * 0.6;
    const jit = big && t < 0.3 ? Math.sin(t * 90) * (1 - t / 0.3) * 0.12 : 0;
    const rise = 0.5 * (1 - (1 - Math.min(1, t / 0.4)) ** 3) + Math.max(0, k - 0.7) * 3;
    d.style.transform = `translate(-50%,-50%) translate(${jit + side * k * 0.3}em,${-rise}em) scale(${num ? s : Math.min(1.1, 0.6 + t * 4)}) rotate(${num ? -4 : 0}deg)`;
    d.style.opacity = Math.min(1, t / 0.04 + 0.3, (1 - k) / 0.22);
  }, () => d.remove());
}
export function flashScreen(c = '#fff', a = 0.6) { if (clock.skip || G.ownsFlash?.()) return; const L = layer('flash'); L.style.background = c; L.animate([{ opacity: a }, { opacity: 0 }], { duration: 400, easing: 'ease-out' }); }
export const dexNo = (id) => '#' + String(DEX[id].no).padStart(3, '0');
