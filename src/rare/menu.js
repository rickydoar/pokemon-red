// Rare Pokémon in the Pokédex and on the map.
import { G } from '../state.js';
import { DEX, typeColor } from '../data.js';
import { ZONE } from '../map.js';
import { esc, icon } from '../ui.js';
import { isRare, RARE_IDS } from './data.js';
import { ODDS, speciesIn, sourcesIn, levelsOf } from './encounters.js';
import { rareTag } from './battle.js';
import './rare.css';

const odds = (p) => `1 in ${Math.round(1 / p).toLocaleString('en-US')}`;

const seenSource = (s) => !s.trail || s.trail.kind !== 'hidden' || !!G.S?.flags['xd_' + s.trail.id];
let table = null; const base = {};

/** Adds rare habitats to the Pokédex table of place names. */
export function addRareHabitats(H) {
  if (!table) { table = H; for (const id of RARE_IDS) base[id] = H[id] || []; }
  for (const id of RARE_IDS) {
    if (id === 'mew') { H.mew = ['Anywhere in the wild']; continue; }
    const names = new Set(base[id]);
    for (const zn of Object.values(ZONE)) for (const s of sourcesIn(zn)) {
      if (!seenSource(s) || !speciesIn(s).includes(id)) continue;
      const main = zn.enc?.length && speciesIn(zn).includes(id);
      names.add(main || !s.trail?.name ? zn.name : `${s.trail.name} (${zn.name})`);
    }
    if (names.size) H[id] = [...names]; else delete H[id];
  }
}

export const rareRow = (id) => (isRare(id) ? ' rarerow' : '');
export const rareDexTag = (id) => { if (isRare(id) && table) addRareHabitats(table); return rareTag(id); };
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
  const lv = src.filter((s) => speciesIn(s).length).flatMap(levelsOf);
  const chips = ids.map((id) => (D[id] ? `<span class="rarechip" style="--c:${typeColor(DEX[id].types[0])}">${icon('star')}${esc(DEX[id].name)}${D[id] === 2 ? '<i class="own"></i>' : ''}</span>` : `<span class="rarechip dim">${icon('star')}???</span>`)).join('');
  return `<h4>Rare sightings${lv.length ? ` <small>Lv ${Math.min(...lv)}–${Math.max(...lv)}</small>` : ''}</h4><div class="hab">${chips}</div>`;
}
