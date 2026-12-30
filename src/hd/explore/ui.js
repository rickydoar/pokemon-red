import './explore.css';
import { layer, el, esc, uiAfter } from '../../ui.js';
import { clock } from '../../core.js';
import { G } from '../../state.js';
import { tally } from './progress.js';

// The banner for a newly found secret and the tallies on the map screen.

const STAR = '<svg class="xs-star" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 1.5l2.6 7.9 7.9 2.6-7.9 2.6-2.6 7.9-2.6-7.9L1.5 12l7.9-2.6z"/></svg>';
const LEAF = '<svg class="xs-leaf" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20.5 3.5C10 3 4 8 4.5 15.2c.1 1.2.4 2.2.8 3.1L3 20.6 4.4 22l2.3-2.3c.9.4 1.9.7 3.1.8C17 21 21 14 20.5 3.5zM8 17.4c1.6-3.6 4.2-6.6 7.6-8.9-2.6 2.8-4.6 5.9-6.2 9.6z" fill-rule="evenodd"/></svg>';
const EMBLEM = `<svg class="xs-emblem" viewBox="0 0 120 120" aria-hidden="true">
<g class="xs-ring" fill="none" stroke="currentColor"><circle cx="60" cy="60" r="44" stroke-width="1.5" stroke-dasharray="3 7"/><circle cx="60" cy="60" r="36" stroke-width="2"/></g>
<g class="xs-rays" fill="currentColor"><path d="M60 4l3 12h-6zM60 116l-3-12h6zM4 60l12-3v6zM116 60l-12 3v-6z"/></g>
<path class="xs-core" fill="currentColor" d="M60 30l7 23 23 7-23 7-7 23-7-23-23-7 23-7z"/>
<path fill="#f4fffb" d="M60 47l3.4 9.6L73 60l-9.6 3.4L60 73l-3.4-9.6L47 60l9.6-3.4z"/></svg>`;

const pips = (n, of) => (of > 16 ? `<span class="xs-bar"><i style="width:${(n / of) * 100}%"></i></span>` : `<span class="xs-pips">${Array.from({ length: of }, (_, i) => `<i class="${i < n - 1 ? 'on' : i === n - 1 ? 'on new' : ''}"></i>`).join('')}</span>`);

export function clearSecret() { document.getElementById('xsecret')?.replaceChildren(); document.getElementById('xnote')?.replaceChildren(); }

export function showSecret(p) {
  document.getElementById('banner')?.replaceChildren();
  if (clock.skip || G.noRender) return;
  const [n, of] = tally().secrets, all = n >= of;
  const L = layer('xsecret'); L.replaceChildren();
  const sparks = Array.from({ length: 10 }, (_, i) => `<i style="--a:${i * 36 + (i % 2) * 11}deg;--d:${4 + (i % 3) * 1.6}em;--t:${(i % 4) * 0.07}s"></i>`).join('');
  const d = el(`<div class="xs-head"><div class="xs-sparks">${sparks}</div>${EMBLEM}</div>
    <span class="xs-kick">Secret discovered</span>
    <h1>${esc(p.name || 'Hidden Path')}</h1>
    ${p.sub ? `<p>${esc(p.sub)}</p>` : ''}
    <div class="xs-count">${pips(n, of)}<b>${n} / ${of}</b><span>${all ? 'All secrets found' : 'secrets found'}</span></div>
    ${p.area === 'world' && p.map !== false ? '<small>Marked on your map</small>' : ''}`, 'xs' + (all ? ' all' : ''), L);
  uiAfter(5.2, () => d.remove());
}

/** Small note after collecting a hidden item. */
export function noteFind() {
  if (clock.skip || G.noRender || G.autoDialog) return;
  const [n, of] = tally().finds; if (!of) return;
  const L = layer('xnote'); L.replaceChildren();
  const d = el(`${LEAF}<span>${n >= of ? 'All hidden items found' : 'Hidden items'}</span><b>${n} / ${of}</b>`, 'xn', L);
  uiAfter(3.4, () => d.remove());
}

const cell = (ico, label, [n, of], cls) => (of ? `<div class="xt ${cls}${n >= of ? ' done' : ''}">${ico}<span>${label}</span><b>${n}<small> / ${of}</small></b><i><em style="width:${(n / of) * 100}%"></em></i></div>` : '');

/** Overall tally for the map screen. */
export function mapTally() {
  const t = tally();
  return t.secrets[1] || t.finds[1] ? `<div class="xtally">${cell(STAR, 'Secrets', t.secrets, 'sec')}${cell(LEAF, 'Hidden items', t.finds, 'fnd')}</div>` : '';
}
export const mapLegend = () => (tally().secrets[0] ? `<span class="xs-lg">${STAR}Secret</span>` : '');

/** What has been found around one zone. */
export function zoneTally(zn) {
  if (!zn) return '';
  const t = tally(zn.id), [s, so] = t.secrets, [f, fo] = t.finds;
  if (!so && !fo) return '';
  const names = t.list.map((p) => `<span>${STAR}${esc(p.name || 'Hidden Path')}</span>`).join('') + '<span class="dim">???</span>'.repeat(Math.min(so - s, 6));
  return `<h4>Exploration${fo ? ` <small>${f} / ${fo} hidden items</small>` : ''}</h4>${so ? `<div class="hab xzone">${names}</div>` : ''}`;
}
