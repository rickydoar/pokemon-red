import { BADGES, ITEMS, DEX, typeColor } from '../../data.js';
import { el, esc, icon, uiAnim, layer } from '../../ui.js';
import { badgeArt, itemArt, ITEM_TINT } from './art.js';
import { thumb } from './viewer.js';
import { BADGE_NOTES } from '../../campaign/ui/leaders.js';

// Reward cards shown above the dialogue line that announces them.

const BADGE_NOTE = { boulder: 'Proof of victory over Brock of Pewter City', cascade: 'Proof of victory over Misty of Cerulean City' };
Object.assign(BADGE_NOTE, BADGE_NOTES);
let cur = null;

export function describe(kind, id, n = 1) {
  if (kind === 'badge') { const b = BADGES.find((q) => q[0] === id) || [id, 'Badge', '#f6cf72']; return { big: true, kick: 'Badge earned', name: b[1], note: BADGE_NOTE[id] || '', col: id === 'boulder' ? '#c8d0e8' : b[2], art: badgeArt(id) }; }
  if (kind === 'mon') { const d = DEX[id]; return { big: true, kick: 'New partner', name: d.name, note: d.types.map((t) => t[0].toUpperCase() + t.slice(1)).join(' / ') + ' type', col: typeColor(d.types[0]), art: `<div class="rw-type">${icon(d.types[0])}${thumb(id)}</div>` }; }
  if (id === 'dex') return { big: true, kick: 'Key item', name: 'Pokédex', note: 'Records every Pokémon you meet. Press X to open.', col: ITEM_TINT.dex, art: itemArt('dex') };
  const it = ITEMS[id];
  return { big: !!(it.key || it.stone || it.ball >= 255), kick: it.tm ? 'Technique disc' : it.hm ? 'Hidden machine' : it.key ? 'Key item' : 'Received', name: it.name + (n > 1 ? ` ×${n}` : ''), note: it.desc, col: ITEM_TINT[id] || '#f6cf72', art: itemArt(id) };
}

export function showReward(r) {
  hideReward(true);
  layer('banner').innerHTML = '';
  const sparks = r.big ? Array.from({ length: 14 }, (_, i) => `<i style="--a:${i * 25.7 + (i % 3) * 7}deg;--d:${7 + (i % 4) * 1.6}em;--t:${(i % 5) * 0.07}s"></i>`).join('') : '';
  const d = el(r.big
    ? `<div class="rw-stage"><div class="rw-rays"></div><div class="rw-halo"></div><div class="rw-ring"></div><div class="rw-sparks">${sparks}</div><div class="rw-art">${r.art}</div></div><div class="rw-text"><small>${esc(r.kick)}</small><h2>${esc(r.name)}</h2><p>${esc(r.note)}</p></div>`
    : `<div class="rw-art">${r.art}</div><div class="rw-text"><small>${esc(r.kick)}</small><h2>${esc(r.name)}</h2></div>`, 'reward ' + (r.big ? 'big' : 'small'));
  d.style.setProperty('--c', r.col);
  cur = d;
  return d;
}
export function hideReward(now) {
  const d = cur; if (!d) return; cur = null;
  if (now) return d.remove();
  d.classList.add('out'); uiAnim(0.35, null, () => d.remove());
}
