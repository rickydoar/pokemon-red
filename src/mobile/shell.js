import { initAudio } from '../audio.js';
import { root, topUI, onUITick } from '../ui.js';
import { G } from '../state.js';

// Page-level touch behaviour: no browser gestures, audio unlock, tap-anywhere dialogue and touch wording.

const editable = (t) => t instanceof Element && !!t.closest('input, textarea, [contenteditable]');

function scrollable(t) {
  for (let n = t instanceof Element ? t : t?.parentElement; n && n !== document.body; n = n.parentElement) {
    const cs = getComputedStyle(n);
    if ((/(auto|scroll)/.test(cs.overflowY) && n.scrollHeight > n.clientHeight + 1) || (/(auto|scroll)/.test(cs.overflowX) && n.scrollWidth > n.clientWidth + 1)) return true;
  }
  return false;
}

function lockPage() {
  const stop = (e) => { if (e.cancelable) e.preventDefault(); };
  for (const t of ['gesturestart', 'gesturechange', 'gestureend', 'dblclick', 'dragstart']) document.addEventListener(t, stop, { passive: false });
  document.addEventListener('touchmove', (e) => { if (e.touches.length > 1 || !(editable(e.target) || scrollable(e.target))) stop(e); }, { passive: false });
  document.addEventListener('contextmenu', (e) => { if (!editable(e.target)) stop(e); });
  document.addEventListener('selectstart', (e) => { if (!editable(e.target)) stop(e); });
  // iOS can leave the page shifted after the keyboard closes
  document.addEventListener('focusout', () => setTimeout(() => { if (!editable(document.activeElement)) scrollTo(0, 0); }, 50));
}

function unlockAudio() {
  // Touch only grants user activation on release, so listen there. Staying subscribed also recovers
  // audio that iOS suspends after a call or an app switch.
  const go = () => { try { initAudio(); } catch { /* audio unavailable */ } };
  for (const t of ['touchend', 'pointerup', 'click', 'keydown']) addEventListener(t, go, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && navigator.userActivation?.hasBeenActive) go(); });
}

const WORDING = [
  [/Press M to check the map!/, 'Tap the map button to check the map!'],
  [/Press X to open\./, 'Open it from the menu.'],
];
export const reword = (s) => { if (typeof s !== 'string' || !s.includes('Press ')) return s; for (const [a, b] of WORDING) s = s.replace(a, b); return s; };

export function initShell() {
  lockPage(); unlockAudio();
  G.retext = reword;

  // A click synthesized after a touch we already handled must not reach whatever opened underneath.
  let eaten = 0, advanced = -1e9, down = null, seen = null, seenAt = 0;
  const swallow = () => { eaten = performance.now() + 450; };
  const note = () => { const h = topUI(); if (h !== seen) { seen = h; seenAt = performance.now(); } return h; };

  addEventListener('pointerdown', (e) => {
    eaten = 0; const h = note();
    down = h?.advance ? { id: e.pointerId, h, x: e.clientX, y: e.clientY } : null;
  }, true);
  addEventListener('pointerup', (e) => {
    if (!down || e.pointerId !== down.id) return;
    const d = down; down = null;
    if (topUI() !== d.h || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 24) return;
    if (e.target.closest?.('button, input')) return;
    swallow(); advanced = performance.now(); d.h.advance();
  }, true);
  addEventListener('pointercancel', () => { down = null; }, true);
  addEventListener('click', (e) => {
    if (!e.isTrusted) return;
    const h = note();
    // a hurried second tap on dialogue should not answer the question that follows
    const now = performance.now(), early = h?.opts && e.target.closest?.('.choice') && now - seenAt < 300 && seenAt - advanced < 500;
    if (now < eaten || early) { eaten = 0; e.stopPropagation(); e.preventDefault(); }
  }, true);

  // Keep choices sitting just above the dialogue box, however tall it is.
  const fit = () => {
    const d = root.querySelector(':scope > .dialog');
    const top = d && !d.classList.contains('hidden') ? innerHeight - d.offsetTop : 0;
    root.style.setProperty('--dlg', top + 'px');
  };
  const ro = new ResizeObserver(fit); let dlg = null;
  addEventListener('resize', fit);
  new MutationObserver((recs) => {
    note();
    for (const r of recs) for (const n of r.addedNodes) {
      if (n.nodeType !== 1) continue;
      if (n.classList.contains('dialog')) { dlg = n; ro.observe(n); }
      else if (n.classList.contains('choice')) {
        fit();
        const h = topUI();
        // every way back that a key offers needs a button
        if (h?.el === n && h.onBack && !n.querySelector('button:last-child')?.textContent.match(/^\s*(no\b|cancel|back|don.t|leave|later|never)/i)) {
          const b = document.createElement('button'); b.className = 'tback'; b.textContent = 'Back'; b.onclick = () => h.onBack(); n.append(b);
        }
      } else if (n.classList.contains('reward')) { const p = n.querySelector('p'); if (p) p.textContent = reword(p.textContent); }
    }
  }).observe(root, { childList: true });
  onUITick(() => { note(); if (dlg && topUI()?.opts && !topUI().fitted) { topUI().fitted = true; fit(); } });
  return { swallow };
}
