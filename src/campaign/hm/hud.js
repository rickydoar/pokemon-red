import './hud.css';
import { G } from '../../state.js';
import { hit } from '../../core.js';
import { el, esc, uiOpen, onUITick } from '../../ui.js';
import { MOBILE } from '../../mobile/device.js';
import { onTap } from '../../mobile/controls.js';

// A small panel of context actions (undo, reset, Flash) that works with keys, mouse and touch.

let box = null, shown = '', acts = [];

function make() {
  const hud = document.querySelector('#ui .hud'); if (!hud) return null;
  box = el('<div class="hmt"></div><div class="hmb"></div>', 'hmhud panel', hud);
  onUITick(() => { if (box.classList.contains('on') && (G.busy || uiOpen() || !G.area?.hm)) box.classList.remove('on'); });
  return box;
}

const fire = (id) => { const a = acts.find((q) => q.id === id); if (a && !a.off && !G.busy && !uiOpen()) a.fn(); };

/** view: { kick, title, note, warn, acts: [{ id, label, key, code, fn, off, hot }] } or null. */
export function showHud(view) {
  if (!view) { if (box) box.classList.remove('on'); acts = []; return; }
  if (!box && !make()) return;
  acts = view.acts;
  const sig = JSON.stringify([view.kick, view.title, view.note, view.warn, acts.map((a) => [a.id, a.label, !!a.off, !!a.hot])]);
  if (sig !== shown) {
    shown = sig;
    box.querySelector('.hmt').innerHTML = `<small>${esc(view.kick)}</small><b>${esc(view.title)}</b>${view.note ? `<span class="${view.warn ? 'warn' : ''}">${esc(view.note)}</span>` : ''}`;
    const row = box.querySelector('.hmb'); row.innerHTML = '';
    for (const a of acts) {
      const b = el(`<kbd>${a.key}</kbd>${esc(a.label)}`, a.hot ? 'hot' : '', row, 'button');
      b.dataset.hm = a.id; b.disabled = !!a.off;
      if (MOBILE) { onTap(b, () => fire(a.id)); b.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false }); }
      else b.onclick = () => { b.blur(); fire(a.id); };
    }
  }
  box.classList.add('on');
  for (const a of acts) if (!a.off && hit(...a.code)) { a.fn(); break; }
}
