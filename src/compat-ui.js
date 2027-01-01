import './compat.css';
import { G } from './state.js';
import { DEX, ITEMS, MOVES, nameOf, typeColor } from './data.js';
import { canLearn, teachState, refusal } from './compat.js';
import { esc, icon, monName, say } from './ui.js';
import { thumb } from './hd/play/viewer.js';

// Menu pieces that show move compatibility.
const glyph = (d) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const LOOK = {
  able: ['Able', glyph('M5 12.5l4.5 4.5L19 7.5')],
  unable: ['Not able', glyph('M7 7l10 10M17 7 7 17')],
  learned: ['Learned', icon('star')],
};
const tag = (s) => `<em class="ctag ${s}">${LOOK[s][1]}${LOOK[s][0]}</em>`;
const why = (m, move) => refusal(m, move, nameOf(m), MOVES[move].name);

export const canTeach = (m, move) => teachState(m, move) === 'able';
export const teachTag = (m, move) => tag(teachState(m, move));
export const refuseTeach = (m, move) => say('', why(m, move));

// Bag detail pane: every party member and whether it can learn the move.
export function teachList(move) {
  const party = G.S?.party || [];
  if (!party.length) return '<div class="cwho"><h4>Who can learn it</h4><p class="cnone">You have no Pokémon yet.</p></div>';
  const rows = party.map((m) => [m, teachState(m, move)]), n = rows.filter(([, s]) => s === 'able').length;
  return `<div class="cwho"><h4>Who can learn it <small>${n ? `${n} of ${party.length} able` : 'Nobody in your party'}</small></h4><div class="cgrid">${rows.map(([m, s]) =>
    `<div class="crow ${s}"><span class="por" style="--c:${typeColor(DEX[m.id].types[0])}">${icon(DEX[m.id].types[0])}${thumb(m.id, m.shiny)}</span><b>${monName(m)}</b>${tag(s)}</div>`).join('')}</div></div>`;
}

const tmMoves = (id) => [...new Set(Object.values(ITEMS).map((it) => it.tm || it.hm).filter((mv) => MOVES[mv] && canLearn(id, mv)))];
const chip = (mv, known) => `<span class="cchip ${known ? 'known' : ''}" style="--c:${typeColor(MOVES[mv].type)}">${icon(MOVES[mv].type)}${MOVES[mv].name}${known ? '<small>Learned</small>' : ''}</span>`;
const chips = (id, m) => tmMoves(id).map((mv) => chip(mv, m && teachState(m, mv) === 'learned')).join('') || '<span class="cchip none">None</span>';

// Party detail: the TMs this Pokémon can learn, or in the picker whether it can learn the chosen one.
export function partyCompat(m, move) {
  if (move) {
    const s = teachState(m, move);
    return `<div class="cnote ${s}">${tag(s)}<span>${esc(why(m, move) || `${nameOf(m)} can learn ${MOVES[move].name}.`)}</span></div>`;
  }
  return `<div class="ctms"><h4>Compatible TMs &amp; HMs</h4><div class="cchips">${chips(m.id, m)}</div></div>`;
}

export const dexCompat = (id) => `<h4>Compatible TMs &amp; HMs</h4><div class="cchips">${chips(id)}</div>`;
