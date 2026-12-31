import './forget-confirm.css';
import { hit, held } from './core.js';
import { sfx } from './audio.js';
import { G } from './state.js';
import { MOVES, nameOf, typeColor } from './data.js';
import { el, esc, types, choose, pushUI, popUI, topUI } from './ui.js';

// Asks which move to forget and confirms the pick, so mashing through text can't replace a move.

const OK = ['Enter', 'Space', 'KeyE', 'NumpadEnter'], BACK = ['Escape', 'Backspace', 'KeyX'];
const LOCK = 0.5; // seconds a new prompt ignores input
const BURST = 0.4; // seconds of calm needed after an ignored press
const CLEAR = 110; // px kept between "Yes" and the spot that was clicked

const automated = () => !!(G.autoDialog || G.autoBattle || G.auto);

/** Runs the move choice until a pick is confirmed. Resolves to the slot, or -1. */
export async function chooseForget(m, id, text, opts) {
  for (let start = 0; ;) {
    const pending = choose('', text, opts, { back: -1 });
    const list = topUI();
    let spot = null;
    if (list?.opts && list.text === text) {
      list.i = start; list.refresh();
      list.el.addEventListener('click', (e) => { if (e.detail || e.pointerType) spot = { x: e.clientX, y: e.clientY }; }, true);
    }
    const idx = await pending;
    if (idx < 0 || automated()) return idx;
    if (await confirmForget(nameOf(m), m.moves[idx].id, id, spot)) return idx;
    start = idx;
  }
}

const chip = (label, id, cls) => {
  const mv = MOVES[id];
  return `<div class="fc-move ${cls}" style="--c:${typeColor(mv.type)}"><span class="fc-tag">${label}</span><b>${esc(mv.name)}</b><span class="fc-meta">${types([mv.type])}<small>${mv.pow ? (mv.half ? '½ HP' : 'Pow ' + mv.pow) : 'Status'}</small></span></div>`;
};

// Seat "Yes" away from where the player clicked, preferring the centered layout.
function place(ov, yes, spot) {
  if (!spot) return;
  let best = null, far = -1;
  const set = ([v, side]) => { ov.dataset.v = v; ov.dataset.yes = side; };
  for (const c of [['mid', 'left'], ['mid', 'right'], ['top', 'left'], ['top', 'right'], ['bottom', 'left'], ['bottom', 'right']]) {
    set(c);
    const r = yes.getBoundingClientRect();
    const d = Math.hypot(Math.max(r.left - spot.x, 0, spot.x - r.right), Math.max(r.top - spot.y, 0, spot.y - r.bottom));
    if (d > far) { far = d; best = c; }
    if (d >= CLEAR) break;
  }
  set(best);
}

function confirmForget(who, oldId, newId, spot) {
  const old = MOVES[oldId].name, nm = MOVES[newId].name;
  const text = `Are you sure? ${who} will forget ${old} to learn ${nm}.`;
  return new Promise((res) => {
    const ov = el(`<div class="fc-card panel" role="alertdialog" aria-modal="true" aria-labelledby="fc-title" aria-describedby="fc-text">
      <h2 id="fc-title">Are you sure?</h2>
      <p id="fc-text">${esc(who)} will forget <b>${esc(old)}</b> to learn <b>${esc(nm)}</b>.</p>
      <div class="fc-swap" aria-hidden="true">${chip('Forget', oldId, 'fc-old')}<span class="fc-arrow">→</span>${chip('Learn', newId, 'fc-new')}</div>
      <div class="fc-btns"><button type="button" tabindex="-1" data-i="yes" class="fc-yes">Yes</button><button type="button" tabindex="-1" data-i="no" class="fc-no">No</button></div>
      <div class="fc-keys"><span><kbd>←</kbd><kbd>→</kbd>Choose</span><span><kbd>Enter</kbd>Confirm</span></div>
    </div>`, 'fconfirm');
    ov.dataset.v = 'mid'; ov.dataset.yes = 'left';
    const yes = ov.querySelector('.fc-yes'), no = ov.querySelector('.fc-no');
    place(ov, yes, spot);

    let sel = no, t = 0, wall = performance.now(), quiet = LOCK, burst = false, armed = null, done = false;
    // Wall time in play, so slow frames don't stretch the wait; stepped time under manual capture.
    const now = (dt = 0) => { const w = performance.now(); t += G.manual ? dt : (w - wall) / 1000; wall = w; return t; };
    const show = (b) => { sel = b; for (const x of [yes, no]) x.classList.toggle('focus', x === b); };
    show(no);

    // Input counts only after a pause; each press during the wait extends it.
    const ready = () => {
      const n = now();
      if (n >= quiet) { burst = false; return true; }
      burst = true; quiet = Math.max(quiet, n + BURST);
      sel.animate?.([{ scale: 0.95 }, { scale: 1 }], { duration: 140, easing: 'ease-out' });
      return false;
    };
    const finish = (v) => {
      if (done) return;
      done = true; removeEventListener('resize', refit);
      sfx(v ? 'select' : 'back'); popUI(h); res(v);
    };
    const refit = () => place(ov, yes, spot);
    addEventListener('resize', refit);

    ov.addEventListener('mousedown', (e) => e.preventDefault());
    ov.addEventListener('pointerdown', (e) => { armed = ready() ? e.target.closest('button') : null; });
    ov.addEventListener('pointercancel', () => { armed = null; });
    ov.addEventListener('click', (e) => {
      const b = e.target.closest('button'), was = armed; armed = null;
      if (!b || topUI() !== h) return;
      if (was === b || (!e.isTrusted && ready())) finish(b === yes);
    });

    const h = {
      el: ov, text, confirmForget: true,
      tick(dt) {
        const n = now(dt);
        if (hit(...BACK)) return finish(false);
        if (hit(...OK)) { if (ready()) finish(sel === yes); return; }
        const dx = hit('ArrowLeft', 'KeyA') ? -1 : hit('ArrowRight', 'KeyD') ? 1 : 0;
        const dy = hit('ArrowUp', 'KeyW', 'ArrowDown', 'KeyS');
        // The cursor stays put while confirm is held or mashed.
        if ((!dx && !dy) || held(...OK) || (burst && n < quiet)) return;
        const left = ov.dataset.yes === 'left' ? yes : no, right = left === yes ? no : yes;
        const next = dx ? (dx < 0 ? left : right) : sel === yes ? no : yes;
        if (next !== sel) { sfx('blip'); show(next); }
      },
    };
    pushUI(h);
  });
}
