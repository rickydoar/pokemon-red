import { G } from '../state.js';
import { sfx } from '../audio.js';
import { root, topUI, icon, esc } from '../ui.js';
import { wireViewer, wireMap, VIEWER_TIP } from './menus-gestures.js';
import { wireNameForm } from './menus-form.js';

// Touch behaviour for menus, the map and the 3D viewer.

const TOUCH_CONTROLS = [
  ['Move', 'Virtual stick on the left. Push gently to walk'],
  ['Sprint', 'Tap Sprint to toggle'],
  ['Jump', 'Tap Jump'],
  ['Interact', 'Tap the action button or the prompt'],
  ['Orbit camera', 'Drag on the right side'],
  ['Zoom', 'Pinch'],
  ['Menus', 'Top-right buttons open Menu, Pokémon, Bag and Map'],
  ['Mute', 'Tap the sound button at the top right'],
  ['Map', 'Tap the minimap or the Map button'],
  ['Pokédex · Unstick', 'Find both in the Menu'],
  ['Dialogue', 'Tap anywhere to continue'],
  ['Battle', 'Tap a move'],
  ['Surge', 'Tap the Surge bar to arm it'],
  ['Skip', 'Tap to skip battle messages and cutscenes'],
];

const KNOWN = { mainmenu: '.mcmds', partym: '.pcols', bagm: '.icols', dexm: '.dcols', cardm: '.tcard2', helpm: '.ctls', mapm: '.mcols', pcm: '.pccols', endm: '.body' };
const KEY_HINT = /\s*[([](?:[Pp]ress\s+)?(?:Esc|Escape|Tab|Enter|Space|Shift|Backspace|[A-Z])[)\]]/g;

const SHORT = matchMedia('(orientation: landscape) and (min-width: 560px) and (max-height: 560px)');
let lastPointer = 'touch';

function stripHints(el) {
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    if (n.parentElement?.closest('kbd, h1, .mttl h2')) continue;
    KEY_HINT.lastIndex = 0;
    if (KEY_HINT.test(n.data)) n.data = n.data.replace(KEY_HINT, '');
  }
  for (const e of el.querySelectorAll('[title], [aria-label]')) {
    for (const a of ['title', 'aria-label']) {
      const v = e.getAttribute(a); if (!v) continue;
      const s = v.replace(KEY_HINT, ''); if (s !== v) e.setAttribute(a, s);
    }
  }
}

const watch = (el, fn) => { fn(); new MutationObserver(fn).observe(el, { childList: true, subtree: true }); };
const focused = (h) => h.btns()[h.i];

/** First tap on an unfocused entry only selects it; a tap on the selected entry falls through to act. */
function selectFirst(ov, h, { inert } = {}) {
  ov.addEventListener('click', (e) => {
    const b = e.target.closest?.('button[data-i]');
    if (!b || !e.isTrusted || topUI() !== h) return;
    const k = h.btns().indexOf(b); if (k < 0) return;
    if (k !== h.i || !b.classList.contains('focus')) {
      e.stopPropagation(); e.preventDefault();
      h.i = k; sfx('blip'); h.refresh(false);
      // The detail pane may grow and cover the entry just chosen.
      requestAnimationFrame(() => b.scrollIntoView({ block: 'nearest', inline: 'nearest' }));
    } else if (inert?.(b)) {
      e.stopPropagation(); e.preventDefault();
    }
  }, true);
}

function dressTip(scope) {
  for (const tip of scope.querySelectorAll('.stage .tip:not(.m-tip)')) {
    tip.classList.add('m-tip');
    tip.innerHTML = `${icon('rotate')}<span>${VIEWER_TIP.map((w) => `<i>${w}</i>`).join(' · ')}</span>`;
  }
}

function mainMenu(ov, h) {
  const list = ov.querySelector('.mcmds'); if (!list || list.querySelector('[data-i="unstick"]')) return;
  const b = document.createElement('button');
  b.dataset.i = 'unstick'; b.className = 'mcmd minor';
  b.style.setProperty('--c', '#7a88a8');
  b.innerHTML = `<span>${icon('target')}</span>Unstick`;
  const quit = list.querySelector('[data-i="title"]');
  list.insertBefore(b, quit);
  [...list.children].forEach((c, n) => c.style.setProperty('--n', n));
  const minor = list.querySelectorAll('.mcmd.minor');
  if (minor.length % 2) minor[minor.length - 1].classList.add('m-wide');
  h.i = Math.max(0, h.btns().findIndex((x) => x.classList.contains('focus')));
  ov.addEventListener('click', (e) => {
    if (!e.target.closest?.('[data-i="unstick"]')) return;
    e.stopPropagation();
    if (topUI() !== h) return;
    sfx('select'); h.api.close(null);
    // Let the menu script finish so the game is no longer busy.
    setTimeout(() => G.unstick?.(), 0);
  }, true);
}

function isPicker(ov, h) {
  const foot = ov.querySelector('footer')?.textContent || '';
  if (/Make lead/.test(foot)) return false;
  if (/Use/.test(foot)) return true;
  return /Choose/.test(ov.querySelector('.mkick')?.textContent || '') || /^Use /.test(h.title || '');
}

function party(ov, h, modal) {
  const body = h.api.body;
  watch(body, () => dressTip(body));
  if (isPicker(ov, h)) { modal.classList.add('m-pick'); return; }
  selectFirst(ov, h, { inert: (b) => b.dataset.i === '0' });
  const bar = document.createElement('div'), head = modal.querySelector('header');
  bar.className = 'm-pact';
  let shown = null;
  // Short screens keep the action in the header to leave the height to the details.
  const place = () => {
    if (!ov.isConnected) return SHORT.removeEventListener('change', place);
    const cols = body.querySelector('.pcols'); if (!cols) return;
    if (SHORT.matches && head) { if (bar.parentNode !== head) head.insertBefore(bar, head.querySelector('.close')); }
    else if (bar.parentNode !== cols) cols.append(bar);
  };
  SHORT.addEventListener('change', place);
  watch(body, () => {
    const d = body.querySelector('.pdetail'), b = focused(h);
    if (!d || !b) return;
    place();
    const key = b.dataset.i; if (key === shown) return;
    shown = key; d.scrollTop = 0;
    bar.innerHTML = key === '0'
      ? `<span class="act quiet m-leading">${icon('star')}Leading the party</span>`
      : `<button class="act" data-lead="${key}">${icon('up')}Make lead</button>`;
  });
  bar.addEventListener('click', (e) => {
    const a = e.target.closest('[data-lead]');
    if (a && topUI() === h) body.querySelector(`.pcard[data-i="${a.dataset.lead}"]`)?.click();
  });
}

function bag(ov, h, modal) {
  selectFirst(ov, h);
  h.api.after = null; // already wired; modal() calls it again without arguments on refresh
  const body = h.api.body, head = modal.querySelector('header'), close = head?.querySelector('.close');
  let left = 0;
  body.addEventListener('scroll', (e) => { if (e.target.classList?.contains('tabs')) left = e.target.scrollLeft; }, true);
  watch(body, () => {
    const tabs = body.querySelector('.tabs');
    if (tabs && !tabs.dataset.m) {
      tabs.dataset.m = '1';
      // The purse moves up beside the title to leave the row to the pockets.
      const purse = tabs.querySelector('.purse');
      if (purse && head) { head.querySelector('.purse')?.remove(); head.insertBefore(purse, close); }
      tabs.scrollLeft = left;
      const on = tabs.querySelector('.on');
      if (on) {
        const r = on.getBoundingClientRect(), t = tabs.getBoundingClientRect();
        if (r.right > t.right) tabs.scrollLeft += r.right - t.right + 8;
        else if (r.left < t.left) tabs.scrollLeft -= t.left - r.left + 8;
      }
    }
    // Only the description scrolls, so the action button stays in reach.
    const d = body.querySelector('.idetail'), foot = d?.querySelector(':scope > .ifoot');
    if (foot && !d.querySelector(':scope > .m-iscroll')) {
      const inner = document.createElement('div'); inner.className = 'm-iscroll';
      inner.append(...[...d.childNodes].filter((n) => n !== foot)); d.prepend(inner);
    }
  });
}

function dex(ov, h) {
  selectFirst(ov, h);
  watch(h.api.body, () => dressTip(h.api.body));
}

function help(ov) {
  const box = ov.querySelector('.ctls'); if (!box) return;
  const half = Math.ceil(TOUCH_CONTROLS.length / 2);
  const dl = (l) => `<dl class="ctl">${l.map(([a, b]) => `<div class="m-ctl"><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>`;
  box.classList.add('m-ctls');
  box.innerHTML = dl(TOUCH_CONTROLS.slice(0, half)) + dl(TOUCH_CONTROLS.slice(half));
}

function wire(ov) {
  const modal = ov.querySelector(':scope > .modal'); if (!modal || ov.dataset.m) return;
  ov.dataset.m = '1';
  if (modal.classList.contains('names')) return wireNameForm(ov, modal);
  const h = topUI();
  if (!h || h.el !== ov || !h.api) return;
  const kind = Object.keys(KNOWN).find((k) => modal.classList.contains(k) && modal.querySelector(KNOWN[k]));
  modal.classList.add(kind ? 'm-known' : 'm-generic');

  // Emulated mouse moves after a touch would move the selection before the tap is handled.
  ov.addEventListener('mousemove', (e) => { if (lastPointer !== 'mouse') e.stopPropagation(); }, true);

  const foot = modal.querySelector(':scope > footer');
  if (foot && (kind || (foot.children.length && [...foot.children].every((c) => c.querySelector('kbd:not(.tk)'))))) foot.classList.add('m-keys');

  if (kind === 'mainmenu') mainMenu(ov, h);
  else if (kind === 'partym') { wireViewer(ov, h); party(ov, h, modal); }
  else if (kind === 'bagm') bag(ov, h, modal);
  else if (kind === 'dexm') { wireViewer(ov, h); dex(ov, h); }
  else if (kind === 'helpm') help(ov);
  else if (kind === 'mapm') wireMap(ov, h);
  else if (kind === 'pcm') {
    const note = document.createElement('p'); note.className = 'm-note';
    note.textContent = 'Tap a Pokémon to move it between your party and the box.';
    modal.querySelector('header')?.after(note);
  }
  // Focusing the lone button at the bottom scrolls long pages past their start.
  if (kind === 'helpm' || kind === 'cardm' || kind === 'endm') h.api.body.scrollTop = 0;
  watch(modal, () => stripHints(modal));
}

export function initMenus(ctx) {
  const track = (e) => { lastPointer = e.pointerType || 'touch'; };
  addEventListener('pointerdown', track, true);
  addEventListener('pointermove', track, true);
  const scan = (n) => { if (n.nodeType === 1 && n.classList.contains('overlay')) wire(n); };
  [...root.children].forEach(scan);
  new MutationObserver((recs) => { for (const r of recs) r.addedNodes.forEach(scan); }).observe(root, { childList: true });
}
