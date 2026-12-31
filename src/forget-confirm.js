import { clamp } from './core.js';
import { G } from './state.js';
import { MOVES, nameOf } from './data.js';
import { root, choose, topUI } from './ui.js';

// Asks which move to forget, then confirms the pick with the cursor on "No".
// Mashing confirm or clicking the same spot only cycles between the two questions.

const automated = () => !!(G.autoDialog || G.autoBattle || G.auto);
const dialog = () => root.querySelector(':scope > .dialog');

/** Opens a choice with the cursor on `start`. Later steps skip the entrance so fast cycling stays readable. */
function step(text, opts, o, start, again) {
  const answer = choose('', text, opts, o), h = topUI();
  if (!h?.opts || h.text !== text) return { answer };
  h.i = start; h.refresh();
  if (again) for (const n of [h.el, dialog()]) if (n) n.style.animation = 'none';
  return { answer, h };
}

/** Runs the move choice until a pick is confirmed. Resolves to the slot, or -1. */
export async function chooseForget(m, id, text, opts) {
  try {
    for (let start = 0, again = false; ; again = true) {
      const list = step(text, opts, { back: -1 }, start, again);
      let spot = null;
      list.h?.el.addEventListener('click', (e) => { if (e.detail || e.pointerType) spot = { x: e.clientX, y: e.clientY }; }, true);
      const idx = await list.answer;
      if (idx < 0 || automated()) return idx;
      if (await confirmForget(`Are you sure? ${nameOf(m)} will forget ${MOVES[m.moves[idx].id].name} to learn ${MOVES[id].name}.`, spot)) return idx;
      start = idx;
    }
  } finally { dialog()?.style.removeProperty('animation'); }
}

async function confirmForget(text, spot) {
  const { answer, h } = step(text, [{ label: 'Yes', value: true }, { label: 'No', value: false }], { back: false }, 1, true);
  if (!h) return answer;
  const box = h.el, [yes, no] = h.btns();
  // Only the arrow keys move the cursor, so a nudged mouse can't select "Yes".
  box.addEventListener('mousemove', (e) => e.stopPropagation(), true);
  if (!spot) return answer;
  // Backstop in case the layout shifts under the pointer.
  box.addEventListener('click', (e) => {
    if ((e.detail || e.pointerType) && yes.contains(e.target) && Math.hypot(e.clientX - spot.x, e.clientY - spot.y) < 12) { e.stopPropagation(); h.onBack(); }
  }, true);
  const fit = () => { if (box.isConnected) seat(box, yes, no, spot); };
  fit();
  // Touch layouts settle the box just after it is added.
  queueMicrotask(fit); document.fonts?.ready.then(fit);
  addEventListener('resize', fit);
  const tick = h.tick; let n = 0;
  h.tick = (dt) => { if (n++ < 2) fit(); tick(dt); };
  try { return await answer; } finally { removeEventListener('resize', fit); }
}

/** Moves the choice so that "No" lies under the spot that was clicked. */
function seat(box, yes, no, spot) {
  const s = box.style, edge = 8, pad = 24;
  const lay = (flip) => {
    s.display = 'flex'; s.flexDirection = flip ? 'column-reverse' : 'column'; s.translate = '';
    const a = yes.getBoundingClientRect(), b = no.getBoundingClientRect();
    const left = Math.min(a.left, b.left), right = Math.max(a.right, b.right), top = Math.min(a.top, b.top), bottom = Math.max(a.bottom, b.bottom);
    // The smallest shift that brings the spot well inside "No".
    const dx = clamp(clamp(0, spot.x + pad - b.right, spot.x - pad - b.left), Math.min(0, edge - left), Math.max(0, innerWidth - edge - right));
    const inset = b.height * 0.3;
    const dy = clamp(clamp(0, spot.y + inset - b.bottom, spot.y - inset - b.top), edge - top, innerHeight - edge - bottom);
    const y = spot.y - dy, x = spot.x - dx;
    return { flip, dx, dy, hit: x >= b.left && x <= b.right && y >= b.top && y <= b.bottom, over: Math.max(0, bottom + dy - bottom) };
  };
  const std = lay(false), flip = lay(true);
  // Keep "Yes" on top unless that would push the choice down over the dialogue.
  const c = !flip.hit || (std.hit && std.over <= Math.max(flip.over, 12)) ? std : flip;
  s.flexDirection = c.flip ? 'column-reverse' : 'column';
  s.translate = `${c.dx}px ${c.dy}px`;
}
