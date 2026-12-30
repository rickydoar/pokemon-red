// Rare Pokémon in the Pokédex and on the map.
import { G } from '../state.js';
import { DEX, typeColor } from '../data.js';
import { ZONE } from '../map.js';
import { esc, icon, topUI } from '../ui.js';
import { isRare, RARE_IDS } from './data.js';
import { ODDS, oddsOf, speciesIn, sourcesIn, laterSources, levelsOf } from './encounters.js';
import { rareTag } from './battle.js';
import './rare.css';

const MAX_PLACES = 10;
const odds = (p) => `1 in ${Math.round(1 / p).toLocaleString('en-US')}`;
const seenSource = (s) => !s.trail || s.trail.kind !== 'hidden' || !!G.S?.flags['xd_' + s.trail.id];

/** Place names for a species' habitat list in the Pokédex. */
export function rareHabitats(id, list = []) {
  if (!isRare(id)) return list;
  if (id === 'mew') return ['Anywhere in the wild'];
  const names = new Set(list);
  for (const zn of Object.values(ZONE)) {
    const main = speciesIn(zn).includes(id);
    for (const s of sourcesIn(zn)) if (seenSource(s) && speciesIn(s).includes(id)) names.add(main || !s.trail?.name ? zn.name : `${s.trail.name} (${zn.name})`);
  }
  for (const s of laterSources()) if (s.name && speciesIn(s).includes(id)) names.add(s.name);
  const out = [...names];
  return out.length > MAX_PLACES ? [...out.slice(0, MAX_PLACES), `and ${out.length - MAX_PLACES} more`] : out;
}

const unknown = (id) => `A ${id === 'mew' ? 'mythical' : 'very rare'} Pokémon. Few trainers have ever seen one.`;
function note(id) {
  const pre = Object.values(DEX).find((d) => d.evo?.[1] === id);
  const how = pre ? `Evolves from ${DEX[pre.id].name} at Lv ${pre.evo[0]}. ` : '';
  return `<p class="rarenote">${icon('star')}<span>${how}${id === 'mew' ? `Appears in about ${odds(ODDS.mew)} wild encounters.` : `Rare Pokémon appear in about ${odds(ODDS.rare)} wild encounters where they live.`}</span></p>`;
}

/** Adds the rare marks to whatever entry the Pokédex is showing. */
function dressDex(body, habitats) {
  for (const id of RARE_IDS) body.querySelector(`.drow[data-i="${id}"]`)?.classList.add('rarerow');
  const h = body.querySelector('.ddetail'), page = h?.firstElementChild;
  if (!page || page.dataset.rare) return;
  page.dataset.rare = '1';
  const no = parseInt(h.querySelector('.bignum')?.textContent, 10), id = RARE_IDS.find((r) => DEX[r]?.no === no);
  if (!id) return;
  const right = h.querySelector('.dright');
  if (!G.S.dex[id]) { const p = right?.querySelector('.entry'); if (p) p.textContent = unknown(id); return; }
  h.querySelector('.dname .ptags')?.insertAdjacentHTML('beforeend', rareTag(id));
  const hab = right && [...right.querySelectorAll('.hab')].pop(); if (!hab) return;
  hab.insertAdjacentHTML('beforebegin', note(id));
  const list = rareHabitats(id, habitats[id]);
  if (list.length) hab.innerHTML = list.map((n) => `<span>${icon('pin')}${esc(n)}</span>`).join('');
}

/** Wraps the Pokédex screen so rare entries are decorated each time it redraws. */
export const withRareDex = (open, habitats) => async (...args) => {
  const done = open(...args), body = topUI()?.api?.body;
  if (!body?.querySelector('.ddetail')) return done;
  dressDex(body, habitats);
  const watch = new MutationObserver(() => dressDex(body, habitats));
  watch.observe(body, { childList: true, subtree: true });
  try { return await done; } finally { watch.disconnect(); }
};

/** Extra section for a zone on the map. */
export function rareZoneInfo(zn) {
  const src = sourcesIn(zn).filter(seenSource); if (!src.length) return '';
  const D = G.S.dex, ids = [...new Set(src.flatMap(speciesIn))];
  if (D.mew) ids.push('mew');
  if (!ids.length) return '';
  const lv = src.filter((s) => speciesIn(s).length).flatMap(levelsOf), reserve = src.some((s) => oddsOf(s) === ODDS.safari);
  const chips = ids.map((id) => (D[id] ? `<span class="rarechip" style="--c:${typeColor(DEX[id].types[0])}">${icon('star')}${esc(DEX[id].name)}${D[id] === 2 ? '<i class="own"></i>' : ''}</span>` : `<span class="rarechip dim">${icon('star')}???</span>`)).join('');
  return `<h4>Rare sightings${lv.length ? ` <small>Lv ${Math.min(...lv)}–${Math.max(...lv)}${reserve ? ` · ${odds(ODDS.safari)}` : ''}</small>` : ''}</h4><div class="hab">${chips}</div>`;
}
