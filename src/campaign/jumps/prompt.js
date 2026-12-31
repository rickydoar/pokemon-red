import './jumps.css';
import { el, esc } from '../../ui.js';
import { input } from '../../core.js';
import { MOBILE } from '../../mobile/device.js';

// The prompt shown at the edge of a crossing, worded for the controls in use.

const GLYPH = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 3 4.5 11h4.5v6h6v-6h4.5zM7 19h10v2.4H7z"/></svg>';

export function createPrompt() {
  let node = null, hud = null, text = '', on = false;
  const make = () => {
    hud = document.querySelector('#ui > .hud'); if (!hud) return null;
    node = el('', 'jprompt', hud);
    node.setAttribute('role', 'status');
    if (!MOBILE) node.onclick = () => input.pressed.add('Space');
    return node;
  };
  return {
    get text() { return on ? node.textContent.trim() : ''; },
    show(label) {
      if (!node && !make()) return;
      if (label !== text) {
        text = label;
        node.innerHTML = MOBILE
          ? `<i class="jkey">${GLYPH}</i><span><b>${esc(label)}</b><small>Tap the Jump button</small></span>`
          : `<i class="jkey">Space</i><span><b>${esc(label)}</b><small>Press Space to jump</small></span>`;
      }
      if (!on) { on = true; node.classList.add('on'); hud.classList.add('jready'); }
    },
    hide() { if (on) { on = false; node.classList.remove('on'); hud.classList.remove('jready'); } },
  };
}
