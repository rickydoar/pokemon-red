// Rare Pokémon in the Pokédex and on the map.
import { G } from '../state.js';
import { DEX, typeColor } from '../data.js';
import { ZONE } from '../map.js';
import { esc, icon } from '../ui.js';
import { isRare } from './data.js';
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

export const rareRow = (id) => (isRare(id) ? ' rarerow' : '');
export const rareDexTag = rareTag;
export const rareUnknown = (id) => (isRare(id) ? `A ${id === 'mew' ? 'mythical' : 'very rare'} Pokémon. Few trainers have ever seen one.` : '');
export function rareNote(id) {
  if (!isRare(id)) return '';
  const pre = Object.values(DEX).find((d) => d.evo?.[1] === id);
  const how = pre ? `Evolves from ${DEX[pre.id].name} at Lv ${pre.evo[0]}. ` : '';
  return `<p class="rarenote">${icon('star')}<span>${how}${id === 'mew' ? `Appears in about ${odds(ODDS.mew)} wild encounters.` : `Rare Pokémon appear in about ${odds(ODDS.rare)} wild encounters where they live.`}</span></p>`;
}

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
