import { clock, tickTweens } from '../core.js';
import { G } from '../state.js';
import { audio } from '../audio.js';
import { el, layer, onUITick, topUI } from '../ui.js';

// A skip button for the trailer. Skipping covers the screen and runs the rest of the script instantly.
export function initTrailer() {
  const bar = el('<button class="tskip">Skip<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5l9 7-9 7zM12 5l9 7-9 7zM20 5h2.5v14H20z" fill="currentColor"/></svg></button>', 'ttrailer hidden');
  const btn = bar.firstChild;
  let on = false, saved = null;
  btn.onclick = () => {
    if (!G.trailer || saved) return;
    saved = { skip: clock.skip, auto: G.autoBattle, silent: audio.silent };
    clock.skip = true; G.autoBattle = true; audio.silent = true;
    bar.classList.add('leaving'); layer('banner').innerHTML = '';
  };
  onUITick(() => {
    const now = !!G.trailer && document.body.className !== 'title' && (on || document.body.classList.contains('trailer'));
    if (now !== on) { on = now; bar.classList.toggle('hidden', !on); }
    if (!saved) return;
    if (!G.trailer) {
      clock.skip = saved.skip; G.autoBattle = saved.auto; audio.silent = saved.silent; saved = null;
      bar.classList.remove('leaving'); layer('banner').innerHTML = '';
      return;
    }
    // finish whatever was already in flight when the button was pressed
    tickTweens(100);
    const B = G.battle;
    if (B) { B.clicked = true; if (B.director?.drive) B.director.drive(100); }
    const h = topUI(); if (h?.battleMsg) h.tick(100);
  });
}
