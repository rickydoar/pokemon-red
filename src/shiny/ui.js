import './shiny.css';

// Interface marks for shiny Pokémon. Cards and portraits pick up their styling from these marks
// and from the shiny thumbnail key, so the menus need no changes of their own.

const GLINT = 'M12 0C13 8 16 11 24 12C16 13 13 16 12 24C11 16 8 13 0 12C8 11 11 8 12 0Z';
const glint = (cls = '') => `<svg class="shglint ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${GLINT}"/></svg>`;

/** The mark after a shiny Pokémon's name. */
export const shinyMark = () => `<svg class="ico shiny" viewBox="0 0 24 24" role="img" aria-label="Shiny"><title>Shiny</title><path fill="currentColor" d="M10 3C10.9 9.6 13.4 12.1 20 13C13.4 13.9 10.9 16.4 10 23C9.1 16.4 6.6 13.9 0 13C6.6 12.1 9.1 9.6 10 3ZM19.5 0C19.9 2.9 21.1 4.1 24 4.5C21.1 4.9 19.9 6.1 19.5 9C19.1 6.1 17.9 4.9 15 4.5C17.9 4.1 19.1 2.9 19.5 0Z"/></svg>`;

/** Adds or removes the badge and twinkles on a menu stage. */
export function dressStage(host, on) {
  host.classList.toggle('is-shiny', !!on);
  const old = host.querySelector(':scope > .shstage');
  if (!on) { old?.remove(); return; }
  if (old) return;
  host.insertAdjacentHTML('beforeend', `<div class="shstage"><span class="shbadge">${glint()}Shiny</span>${[0, 1, 2, 3, 4].map((i) => `<i style="--i:${i}">${glint()}</i>`).join('')}</div>`);
}

/** Title shown when a wild shiny appears. */
export const shinyTitle = (name) => `<small>Ultra rare encounter</small><h1>Shiny!</h1><p>${glint()}${name}${glint()}</p>`;
