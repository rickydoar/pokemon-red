import './menus.css';
import { G } from '../../state.js';
import { DEX, ITEMS, typeColor } from '../../data.js';
import { hit, held } from '../../core.js';
import { sfx } from '../../audio.js';
import { esc, icon, topUI } from '../../ui.js';
import { itemArt } from '../../hd/play/art.js';

// Pokédex helpers for a full-sized roster: branching evolutions, quick travel through a long list,
// and a 3D preview that waits for the selection to settle.

const tint = (id) => typeColor(DEX[id].types[0]);

// ---------- evolution families ----------
/** Every evolution out of a species as [how, id]. */
export function evosOf(id) {
  const d = DEX[id]; if (!d) return [];
  const out = [];
  for (const e of [d.evo, ...(d.branches || [])]) if (e && DEX[e[1]] && !out.some((o) => o[1] === e[1])) out.push(e);
  return out;
}
let PRE = null, preCount = 0;
function preOf(id) {
  const n = Object.keys(DEX).length;
  if (!PRE || n !== preCount) { PRE = {}; preCount = n; for (const k in DEX) for (const [, to] of evosOf(k)) PRE[to] = k; }
  return PRE[id];
}
const rootOf = (id) => { let r = id; for (let i = 0; i < 6 && preOf(r); i++) r = preOf(r); return r; };
const forks = (id, depth = 0) => { const e = evosOf(id); return e.length > 1 || (depth < 5 && e.some(([, to]) => forks(to, depth + 1))); };
const how = (h) => (typeof h === 'number' ? 'Lv ' + h : ITEMS[h]?.name || '');

/** Evolution chart. `plain` is the linear chart from menus.js, kept for families that don't fork. */
export function evoChart(id, plain) {
  const root = rootOf(id);
  if (!forks(root)) return plain;
  const D = G.S.dex;
  const chip = (e) => `<button class="ev ${e === id ? 'cur' : ''}" data-evo="${e}" style="--c:${D[e] ? tint(e) : '#56607a'}">${D[e] ? icon(DEX[e].types[0]) : ''}${D[e] ? esc(DEX[e].name) : '???'}</button>`;
  const edge = (h) => `<span class="how">${ITEMS[h] ? `<i>${itemArt(h)}</i>` : ''}${esc(how(h))}</span>`;
  const tree = (e, depth) => {
    const next = depth < 5 ? evosOf(e) : [];
    if (!next.length) return chip(e);
    return `${chip(e)}<div class="efork ${next.length > 1 ? 'many' : ''}">${next.map(([h, to]) => `<div class="ebranch">${edge(h)}${tree(to, depth + 1)}</div>`).join('')}</div>`;
  };
  return `<h4>Evolution</h4><div class="devol etree">${tree(root, 0)}</div>`;
}

// ---------- browsing ----------
// Scrolls only the list, leaving any outer scroller where it is.
const center = (r) => { if (r) r.parentElement.scrollTop = r.offsetTop - (r.parentElement.clientHeight - r.offsetHeight) / 2; };
const lastSeen = new WeakMap();
const UP = ['ArrowUp', 'KeyW'], DOWN = ['ArrowDown', 'KeyS'], LEFT = ['ArrowLeft', 'KeyA'], RIGHT = ['ArrowRight', 'KeyD'];

/**
 * Wires one opening of the Pokédex. Returns { start, show(host, id, o), opts } where opts extends the modal options.
 * `list` is the sorted species list, `viewer` the shared 3D viewer accessor.
 */
export function dexBrowser(list, viewer) {
  const D = G.S.dex, kept = lastSeen.get(G.S);
  const start = (kept && DEX[kept] ? kept : list.find((d) => D[d.id] === 2)?.id) || list[0]?.id;
  let focusRow = () => {};
  let rows = null, cur = null, want = null, wait = 0, lastAt = -1, now = 0, holdT = 0, holdDir = 0, fast = false, api = null;

  const flush = () => {
    if (!want) return; const w = want; want = null;
    try { viewer().show(w.host, w.id, w.o); } catch (e) { console.warn('dex preview', w.id, e); }
  };
  const show = (host, id, o) => {
    cur = id; lastSeen.set(G.S, id);
    want = { host, id, o };
    // A lone move shows at once. Rapid moves wait, so sweeping the list doesn't build every model on the way.
    const gap = lastAt < 0 ? 1 : now - lastAt; lastAt = now;
    if (fast || gap < 0.12) { wait = fast ? 0.14 : 0.08; host.classList.add('loading'); } else flush();
  };

  const cols = () => (rows.length > 1 && Math.abs(rows[1].offsetTop - rows[0].offsetTop) < 4 ? Math.max(1, rows.filter((r, i) => i < 8 && Math.abs(r.offsetTop - rows[0].offsetTop) < 4).length) : 1);
  const page = () => { const box = rows[0].parentElement, h = rows[0].offsetHeight + 4; return Math.max(1, Math.floor(box.clientHeight / h) - 1) * cols(); };
  const go = (h, i, quiet) => {
    i = Math.max(0, Math.min(rows.length - 1, i)); if (i === h.i) return false;
    rows[h.i]?.classList.remove('focus'); h.i = i; rows[i].classList.add('focus');
    rows[i].scrollIntoView({ block: 'nearest' });
    if (!quiet) sfx('blip');
    focusRow(rows[i].dataset.i, api); return true;
  };
  const jump = (h, dir) => {
    for (let i = h.i + dir; i >= 0 && i < rows.length; i += dir) if (D[rows[i].dataset.i]) return go(h, i);
    return false;
  };

  const opts = {
    foot: [['← →', 'Page'], ['Q R', 'Prev / next seen'], ['E', 'Cry'], ['Esc', 'Back']],
    keys: (h) => {
      if (!rows) return false;
      const one = cols() === 1;
      if (hit('PageDown') || (one && hit(...RIGHT))) { go(h, h.i + page()); return true; }
      if (hit('PageUp') || (one && hit(...LEFT))) { go(h, h.i - page()); return true; }
      if (hit('Home')) { go(h, 0); return true; }
      if (hit('End')) { go(h, rows.length - 1); return true; }
      if (hit('KeyR')) { jump(h, 1); return true; }
      if (hit('KeyQ')) { jump(h, -1); return true; }
      return false;
    },
    tick: (dt) => {
      now += dt;
      const h = topUI();
      if (rows && h?.api === api) {
        // Holding a direction keeps moving, faster the longer it is held.
        const dir = held(...DOWN) ? 1 : held(...UP) ? -1 : 0;
        if (dir !== holdDir) { holdDir = dir; holdT = 0; fast = false; }
        else if (dir) {
          const before = holdT; holdT += dt;
          if (holdT > 0.35) {
            const rate = holdT > 1.6 ? 40 : holdT > 0.9 ? 24 : 14;
            const n = Math.floor((holdT - 0.35) * rate) - Math.floor(Math.max(0, before - 0.35) * rate);
            if (n > 0) { fast = true; go(h, h.i + dir * n * cols(), true); }
          }
        }
      }
      if (want && (wait -= dt) <= 0) flush();
    },
    after: (a) => {
      if (!a) return;
      api = a; rows = [...a.body.querySelectorAll('.drow')];
      center(rows.find((r) => r.dataset.i === cur));
      a.body.addEventListener('click', (e) => {
        const b = e.target.closest('[data-evo]'), h = topUI(); if (!b || h?.api !== a) return;
        const i = rows.findIndex((r) => r.dataset.i === b.dataset.evo); if (i < 0) return;
        if (go(h, i)) center(rows[i]);
      });
    },
  };
  return {
    start, show, opts,
    /** Wraps the modal's onFocus so the browser can drive it directly. */
    focus(fn) { focusRow = fn; return (id, a) => { if (id === cur && a.body.querySelector('.ddetail > *')) return; fn(id, a); }; },
  };
}
