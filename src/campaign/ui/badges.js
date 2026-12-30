import './menus.css';
import { G } from '../../state.js';
import { BADGES } from '../../data.js';
import { esc } from '../../ui.js';
import { badgeArt } from '../../hd/play/art.js';
import { GYMS } from './leaders.js';

// The eight-slot badge case and the extras on the trainer card.

const owned = () => BADGES.filter(([k]) => G.S.badges.includes(k)).length;
export const badgeCount = () => `${owned()} / ${BADGES.length}`;

/** `only` shows just the badges earned, as on the old chapter summary. */
export function badgeCase(only) {
  const list = BADGES.filter((b) => !only || G.S.badges.includes(b[0]));
  return `<div class="bcase bcase8 ${only ? 'only' : ''}">${list.map(([k, n, c]) => {
    const has = G.S.badges.includes(k), [who, town] = GYMS[k] || ['', ''];
    const tip = has ? `${n}${who ? ` · ${who}, ${town}` : ''}` : town ? `${town} Gym` : '';
    return `<div class="${has ? 'has' : ''}" style="--c:${c}" title="${esc(tip)}"><i class="bsock">${badgeArt(k)}</i><span>${has ? esc(n.replace(/ Badge$/, '')) : '???'}</span>${town ? `<small>${esc(has ? who : town.replace(/ (City|Island)$/, ''))}</small>` : ''}</div>`;
  }).join('')}</div>`;
}

/** Title over the trainer's name. */
export const cardRank = () => (G.S.hallOfFame?.length ? 'Pokémon League Champion' : 'Pokémon Trainer');
export const cardClass = () => (G.S.hallOfFame?.length ? ' tcard8 champ' : ' tcard8');
