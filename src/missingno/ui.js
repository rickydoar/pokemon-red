import './ui.css';
import { G, count } from '../state.js';
import { DEX, ITEMS } from '../data.js';
import { clock, rand, hit } from '../core.js';
import { root, el, esc, modal, toast, topUI, uiAnim } from '../ui.js';
import { sfx } from '../audio.js';
import { POST } from '../hd/shared.js';
import { itemArt, ITEM_TINT } from '../hd/play/art.js';
import { MISSINGNO } from './data.js';
import { infinite, isInfinite, owed, keepInfinite, wins } from './rules.js';
import { claimReward } from './story.js';

// The reward picker, the infinity marks in the bag, shop and battle menus, the Pokédex entry and screen glitches.

const INF = '<svg class="mno-inf" viewBox="0 0 32 16" role="img" aria-label="Infinite"><path d="M16 8c-2.6-3.4-4.6-5-7.4-5a5 5 0 0 0 0 10c2.8 0 4.8-1.6 7.4-5s4.6-5 7.4-5a5 5 0 0 1 0 10c-2.8 0-4.8-1.6-7.4-5z" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/></svg>';
const GLITCH = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M10 2h5v5h-5zM16 2h5v5h-5zM11 8h5v5h-5zM17 8h5v5h-5zM3 14h5v4H3zM9 14h6v4H9zM16 14h5v4h-5zM4 19h5v3H4zM10 19h5v3h-5zM16 19h5v3h-5z"/></svg>';
const tint = (k) => ITEM_TINT[k] || '#f6cf72';
const kindOf = (it) => (it.ball ? 'Ball' : it.heal || it.revive || it.cure || it.pp ? 'Medicine' : 'Item');

// ---------- picker ----------
export function pickItem(ids) {
  const have = (k) => (count(k) ? '×' + count(k) : 'New');
  const tile = (k, n) => `<button data-i="${k}" class="itile ${k === last ? 'start' : ''}" style="--c:${tint(k)};--n:${Math.min(n, 12)}"><span class="iart">${itemArt(k)}</span><span class="iname"><b>${esc(ITEMS[k].name)}</b><small>${esc(ITEMS[k].desc)}</small></span><span class="iq">${have(k)}<small>→ ${INF}</small></span></button>`;
  let last = null, sure = null;
  const had = infinite().length;
  const list = () => `<div class="mno-bar">${GLITCH}<p>${had ? `<b>One more item. Forever.</b> Your ${had === 1 ? 'earlier pick stays' : had + ' earlier picks stay'} infinite.` : '<b>One item. Forever.</b> Whatever you pick never runs out. This can\'t be changed later.'}</p><button class="mno-later" data-later>Decide later</button></div>
    <div class="icols"><div class="ilist scroll">${ids.map(tile).join('')}</div><div class="idetail"></div></div>`;
  const confirm = (k) => `<div class="mno-sure"><div class="ishow" style="--c:${tint(k)}">${itemArt(k)}</div><span class="no">Final choice</span>
    <h3>Make ${esc(ITEMS[k].name)} infinite?</h3><p>${count(k) ? '×' + count(k) : 'None'} → <b>${INF}</b></p><p>One choice per win, and it can't be changed.</p>
    <div class="mno-yn"><button data-i="yes" class="act">Yes, make it infinite</button><button data-i="no" class="act quiet">Keep looking</button></div></div>`;
  const show = (a, k) => {
    sure = k;
    a.refresh(); const h = topUI(); h.i = k ? 0 : Math.max(0, ids.indexOf(last)); h.refresh();
  };
  const answer = (k, a) => (k === 'yes' ? a.close(sure) : show(a, null));
  return modal(had ? 'Choose another infinite item' : 'Choose an infinite item', 'screen bagm mno-pick', () => (sure ? confirm(sure) : list()), (k, a) => {
    if (sure) return answer(k, a);
    if (!ITEMS[k]) return;
    last = k; show(a, k);
  }, {
    ico: 'star', kicker: 'ERR 0x00 · Inventory overflow', foot: [['E', 'Choose'], ['Esc', 'Back']],
    keys: (h, a) => { if (sure && hit('Escape', 'Backspace', 'KeyX')) { sfx('back'); show(a, null); return true; } },
    onFocus: (k, a) => {
      const it = ITEMS[k], d = a.body.querySelector('.idetail'); if (sure || !it || !d) return;
      d.innerHTML = `<div class="ishow" style="--c:${tint(k)}">${itemArt(k)}</div><span class="no">${kindOf(it)}</span><h3>${esc(it.name)}</h3><p>${esc(it.desc)}</p>
        <div class="ifacts"><span>Now<b>${count(k) ? '×' + count(k) : 'None'}</b></span><span class="mno-after">After<b>${INF}</b></span></div>
        <div class="ifoot"><button class="act" data-act="${k}">Make infinite</button></div>`;
    },
    after: (a) => {
      if (!a || a.wired) return; a.wired = true;
      // On touch the bag layout selects before acting; the confirmation buttons act on the first tap.
      a.ov.addEventListener('click', (e) => {
        const b = sure && e.target.closest?.('.mno-yn [data-i]');
        if (!b || topUI()?.api !== a) return;
        e.stopPropagation(); sfx(b.dataset.i === 'yes' ? 'select' : 'back'); answer(b.dataset.i, a);
      }, true);
      a.body.addEventListener('click', (e) => {
        if (topUI()?.api !== a) return;
        if (e.target.closest('[data-later]')) { sfx('back'); a.close(null); return; }
        const b = e.target.closest('[data-act]');
        if (b) a.body.querySelector(`[data-i="${b.dataset.act}"]`)?.click();
      });
    },
  });
}

// ---------- marks on existing menus ----------
function mark(scope) {
  if (!scope) return;
  for (const k of infinite()) markOne(scope, k);
}

function markOne(scope, k) {
  for (const b of scope.querySelectorAll(`.bagm:not(.mno-pick) .itile[data-i="${k}"]:not(.mno-on)`)) {
    b.classList.add('mno-on');
    const q = b.querySelector('.iq'), small = q?.querySelector('small');
    if (small) { small.innerHTML = 'have ' + INF; b.classList.add('mno-shop'); }
    else if (q) q.innerHTML = `${INF}<small>Infinite</small>`;
  }
  for (const act of scope.querySelectorAll(`.bagm:not(.mno-pick) .idetail [data-act="${k}"]:not(.mno-on)`)) {
    act.classList.add('mno-on');
    const d = act.closest('.idetail'), h = d.querySelector('.have');
    if (h) h.innerHTML = `<span class="mno-tag">${INF} Infinite supply</span>`;
    const facts = d.querySelector('.ifacts');
    if (facts) { for (const f of facts.children) if (f.textContent.startsWith('Value')) f.remove(); facts.insertAdjacentHTML('beforeend', '<span class="mno-after">Trade<b>Can\'t be sold</b></span>'); }
    if (d.closest('.shop')) { act.textContent = 'Not for trade'; act.classList.add('quiet'); }
  }
  for (const b of scope.querySelectorAll(`.bmenu .it[data-i="${k}"]:not(.mno-on)`)) {
    b.classList.add('mno-on');
    const q = b.lastElementChild; if (q) { q.classList.add('mno-q'); q.innerHTML = INF; }
  }
}

const dexTag = `<span class="type mno-dextag">${GLITCH}Glitch</span>`;

function markDex(scope) {
  // the entry shown when a species is first registered
  if (scope.classList.contains('dexlog') && scope.querySelector('.dl-no')?.textContent === '#000') scope.querySelector('.dl-types')?.insertAdjacentHTML('beforeend', dexTag);
  const row = scope.querySelector(`.drow[data-i="${MISSINGNO}"]`); if (!row) return;
  row.classList.add('mno-row');
  const h = scope.querySelector('.ddetail'), page = h?.firstElementChild;
  if (!page || page.dataset.mno) return;
  page.dataset.mno = '1';
  if (h.querySelector('.bignum')?.textContent !== '000') return;
  h.querySelector('.dname .ptags')?.insertAdjacentHTML('beforeend', dexTag);
  const entry = h.querySelector('.dright .entry.dim');
  if (entry && wins()) entry.textContent = 'It came apart before you could catch it. Perhaps the old man in Viridian City knows how to bring it back.';
}

let watching = false;
export function watchMenus() {
  if (watching || !root) return; watching = true;
  new MutationObserver((recs) => {
    if (!G.S || !wins() && !G.S.dex?.[MISSINGNO]) return;
    const seen = new Set();
    for (const r of recs) {
      if (!r.addedNodes.length || r.target.nodeType !== 1) continue;
      const t = r.target === root ? r.addedNodes[0] : r.target.closest('.overlay, .bmenu');
      if (t?.nodeType === 1) seen.add(t);
    }
    for (const t of seen) { mark(t.closest('.bagm') || t); if (t.classList.contains('dexlog') || t.querySelector('.ddetail')) markDex(t); }
  }).observe(root, { childList: true, subtree: true });
}

/** Refuses trades of infinite items, so it can't be turned into endless money. */
export function refuseTrade(id, mode) {
  if (!isInfinite(id)) return false;
  sfx('back');
  toast(mode === 'sell' ? `The clerk won't buy an infinite ${ITEMS[id].name}.` : `You already have infinite ${ITEMS[id].name}.`);
  return true;
}

/** Opening the bag offers an unclaimed reward first. */
export const withReward = (open) => async (...a) => {
  keepInfinite();
  if (owed() && !G.showcase) await claimReward();
  return open(...a);
};

/** MissingNo. stays out of the Pokédex, and out of its total, until it has been met. */
export const withGlitchDex = (open, list, habitats) => {
  habitats[MISSINGNO] = ['East coast of Cinnabar Island'];
  return (...a) => {
    const i = list.findIndex((d) => d.id === MISSINGNO), show = !!G.S?.dex[MISSINGNO];
    if (show && i < 0) list.unshift(DEX[MISSINGNO]);
    else if (!show && i >= 0) list.splice(i, 1);
    return open(...a);
  };
};

// ---------- screen glitch ----------
const calm = matchMedia('(prefers-reduced-motion: reduce)');
export function screenGlitch(k = 1) {
  if (clock.skip || G.noRender || !root) return;
  POST.aberration = Math.max(POST.aberration, Math.min(1, 0.7 * k));
  if (calm.matches) return;
  const box = el('', 'mno-fx'), n = Math.round(7 * k), bars = [];
  for (let i = 0; i < n; i++) bars.push(el('', 'mno-slice c' + (i % 4), box, 'i'));
  const dur = 0.35 + 0.3 * k; let step = -1;
  uiAnim(dur, (t) => {
    const s = Math.floor(t * 18); if (s === step) return; step = s;
    box.style.opacity = 1 - (t / dur) ** 2;
    for (const b of bars) b.style.cssText = `top:${rand(0, 96)}%;left:${rand(-10, 70)}%;width:${rand(15, 70)}%;height:${rand(0.4, 5) * k}%;opacity:${Math.random() < 0.7 ? 1 : 0}`;
  }, () => box.remove());
}
