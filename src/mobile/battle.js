// Touch behaviour for battles, ceremonies and evolution.
import { G } from '../state.js';
import { audio } from '../audio.js';
import { root, el, icon, topUI, onUITick, uiAfter } from '../ui.js';
import { watchCamera, watchEvolution, showFoe } from './battle-camera.js';

const html = document.documentElement;
const now = () => performance.now();

// How long a freshly opened menu ignores taps, in ms.
const GRACE = { open: 280, afterSkip: 480, page: 160, mash: 220, cap: 1400, recent: 900 };

const SURGE_TIP = 'Charge builds as you fight. A Surge attack strikes first, never misses and deals 1.75× damage.';

const evoOpen = () => !!root.querySelector(':scope > .evo');
const inBattle = () => !!G.battle?.hud?.isConnected;
/** The menu a tap could activate right now, if it belongs to a battle. */
function menuUI() {
  const u = topUI(); if (!u) return null;
  if (u.bmenu) return u;
  return u.el?.classList?.contains('choice') && (G.battle || afterEvo) ? u : null;
}
let afterEvo = false;

// ---------- tap guard ----------
const guard = { ui: null, at: 0, until: 0, skipAt: -1e9, down: null };

function noticeMenu() {
  const u = menuUI();
  if (u === guard.ui) return u;
  const prev = guard.ui, t = now();
  guard.ui = u;
  if (u) {
    const sub = prev?.bmenu && u.bmenu;
    guard.at = t;
    guard.until = t + (sub ? GRACE.page : t - guard.skipAt < GRACE.recent ? GRACE.afterSkip : GRACE.open);
  }
  return u;
}

function onDown(e) {
  const target = e.target instanceof Element ? e.target : null;
  const u = noticeMenu(), t = now();
  guard.down = { ui: u, t, blocked: false };
  if (target?.closest('.bmute')) return;
  if (u) {
    if (t < guard.until) {
      guard.down.blocked = true;
      // Someone hammering through messages keeps the guard up until they pause.
      if (t - guard.skipAt < GRACE.recent) { guard.skipAt = t; guard.until = Math.min(guard.at + GRACE.cap, Math.max(guard.until, t + GRACE.mash)); }
    }
    return;
  }
  // The battle and evolution code already treat this press as a skip; remember it for the next menu.
  if ((inBattle() || evoOpen() || afterEvo) && !target?.closest('button')) guard.skipAt = t;
}

function onClick(e) {
  const b = e.target instanceof Element ? e.target.closest('button') : null;
  if (!b) return;
  const box = b.closest('.bmenu, .choice'); if (!box) return;
  const u = noticeMenu(); if (!u) return;
  // Clicks without a pointer (keyboard, assistive tech) pass straight through.
  if (e.detail === 0 && !e.pointerType) return;
  const d = guard.down;
  // The finger came down before this menu existed, or too soon after it opened.
  if (d && (d.ui !== u || d.blocked)) { e.stopImmediatePropagation(); e.preventDefault(); d.blocked = true; return; }
  if (b.classList.contains('surge') && b.classList.contains('off')) showTip(box);
}

// ---------- Surge explanation ----------
let tip = null;
function hideTip() { tip?.remove(); tip = null; }
function showTip(menu) {
  if (tip?.isConnected) return hideTip();
  const v = Math.floor(G.S?.surge || 0);
  const t = (tip = el(`${icon('bolt')}<span><b>Surge ${v}%.</b> ${SURGE_TIP}</span>`, 'btip', menu));
  t.setAttribute('role', 'status');
  uiAfter(3.6, () => t.classList.add('out'));
  uiAfter(3.9, () => { t.remove(); if (tip === t) tip = null; });
}

// ---------- mute ----------
function paintMute(b) {
  const off = !!audio.muted;
  if (b._off === off) return;
  b._off = off; b.innerHTML = icon(off ? 'mute' : 'sound'); b.classList.toggle('muted', off);
  b.setAttribute('aria-label', off ? 'Unmute' : 'Mute'); b.setAttribute('aria-pressed', String(off));
}
function addMute(hud) {
  if (G.trailer || !G.mute) return;
  const b = el('', 'bmute', hud, 'button'); b.type = 'button'; paintMute(b);
  b.addEventListener('click', (e) => { e.stopPropagation(); G.mute(); paintMute(b); b.blur(); });
}

// ---------- fitting long titles ----------
const TITLES = '.vsn, .bcer h1, .clash b, .evo-card h1';
const px = (v) => parseFloat(v) || 0;
const inner = (e) => { const s = getComputedStyle(e); return e.clientWidth - px(s.paddingLeft) - px(s.paddingRight); };

function roomFor(t) {
  const box = t.closest('.versus, .bcer, .evo-card'), vw = innerWidth;
  if (box.matches('.clash')) {
    // The slanted bands may give up most of their long tail before the name shrinks.
    const s = getComputedStyle(t.parentElement), outer = px(t.parentElement.classList.contains('clash-a') ? s.paddingLeft : s.paddingRight);
    return Math.min(vw - outer - 24, vw * (vw / innerHeight > 1.2 ? 0.5 : 0.8));
  }
  if (box.matches('.leader, .last')) return inner(box) - px(getComputedStyle(t.parentElement).paddingLeft) - (vw / innerHeight > 1.2 ? vw * 0.04 : 0);
  return inner(box);
}
function fitTitle(t) {
  if (!t.isConnected) { refits.unobserve(t); return; }
  if (!t.getClientRects().length) return;
  t.style.removeProperty('--fit');
  // Measure at rest: the entrance animation widens the letter spacing.
  const anims = t.getAnimations?.() || [];
  const saved = anims.map((a) => a.currentTime);
  anims.forEach((a) => (a.currentTime = a.effect.getComputedTiming().endTime));
  const w = t.offsetWidth, room = roomFor(t);
  anims.forEach((a, i) => (a.currentTime = saved[i]));
  if (w > room && room > 0) t.style.setProperty('--fit', ((room / w) * 0.98).toFixed(3));
  t._w = t.offsetWidth;
}
// Display fonts often arrive after the first measurement.
const refits = new ResizeObserver((list) => { for (const { target } of list) if (!target.isConnected || Math.abs(target.offsetWidth - (target._w ?? 0)) > 1) fitTitle(target); });
const fitAll = (scope = root) => scope.querySelectorAll(TITLES).forEach((t) => { fitTitle(t); refits.observe(t); });

// ---------- damage numbers ----------
function placeFloat(d) {
  const half = Math.min(45, ((d.offsetWidth * 0.58 + 12) / innerWidth) * 100);
  const x = Math.max(half, Math.min(100 - half, d._x ?? 50));
  d._x = x; d.style.left = x + '%';
}

// ---------- measuring the HUD ----------
let hud = null, sizes = null;
function measure() {
  if (!hud?.isConnected) return;
  const B = G.battle; if (!B || B.hud !== hud) return;
  const H = innerHeight, W = innerWidth, m = B.menu, foe = B.cards.E, me = B.cards.P;
  const foeB = foe.offsetTop + (foe.firstChild ? foe.offsetHeight : 0);
  const cards = Math.max(foeB, me.offsetTop + (me.firstChild ? me.offsetHeight : 0));
  hud.style.setProperty('--foe-b', foeB + 'px');
  hud.style.setProperty('--cards-b', cards + 'px');
  root.style.setProperty('--bcards', Math.max(cards, 60) + 'px');
  const open = !!m.firstChild;
  hud.style.setProperty('--menu-h', (open ? H - m.offsetTop : 0) + 'px');
  hud.style.setProperty('--menu-w', (open ? W - m.offsetLeft : 0) + 'px');
  const list = open && /bag|team|target|pick/.test(m.dataset.page);
  hud.classList.toggle('tall', !!list && m.offsetTop < foeB + 4);
  B.touchHud = { W, H, open, page: open ? m.dataset.page : '', top: open ? m.offsetTop : H, left: open ? m.offsetLeft : W, cards };
}

function attach(h) {
  hud = h; addMute(h);
  const B = G.battle;
  sizes?.disconnect();
  sizes = new ResizeObserver(measure);
  for (const c of [B.menu, B.cards.E, B.cards.P]) sizes.observe(c);
  new MutationObserver((recs) => {
    noticeMenu();
    for (const r of recs) for (const n of r.addedNodes) {
      if (n.nodeType !== 1) continue;
      if (n.matches('.versus, .bcer')) fitAll(n);
      if (r.target === B.menu && n.matches('.list')) {
        // Bring the first usable entry into view.
        const first = n.querySelector('button:not(.off)');
        if (first && first.offsetTop + first.offsetHeight > n.clientHeight) n.scrollTop = first.offsetTop - n.offsetTop - 8;
      }
    }
    for (const r of recs) for (const n of r.removedNodes) if (n.nodeType === 1 && n.matches('.versus, .bcer')) n.querySelectorAll(TITLES).forEach((t) => refits.unobserve(t));
    if (recs.some((r) => r.target === B.menu && [...r.addedNodes, ...r.removedNodes].some((n) => !n.classList?.contains('btip')))) {
      measure();
      if (B.touchHud?.page === 'pick') showFoe(B);
    }
  }).observe(h, { childList: true, subtree: true });
  watchCamera(B);
  measure(); fitAll(h);
}

function attachEvo(e) {
  afterEvo = true; watchEvolution(G, e);
  new MutationObserver(() => fitAll(e)).observe(e, { childList: true, subtree: true });
}

// Seat the move-learning list just above the dialogue, however tall that is.
function placeChoice(c) {
  const d = root.querySelector(':scope > .dialog:not(.hidden)');
  if (!d || !c.isConnected) return;
  // Measure at rest, past the dialogue's entrance animation.
  const anims = d.getAnimations?.() || [], saved = anims.map((a) => a.currentTime);
  anims.forEach((a) => { const end = a.effect.getComputedTiming().endTime; if (Number.isFinite(end)) a.currentTime = end; });
  const top = d.getBoundingClientRect().top;
  anims.forEach((a, i) => (a.currentTime = saved[i]));
  c.style.setProperty('--bchoice', Math.max(0, innerHeight - top + 6) + 'px');
}

export function initBattle(ctx) {
  addEventListener('pointerdown', onDown, true);
  addEventListener('click', onClick, true);
  // iOS only applies :active when a touch listener exists.
  root.addEventListener('touchstart', () => {}, { passive: true });
  // The cursor highlight follows hover on desktop; keep it off unless a real keyboard is in use.
  addEventListener('mousemove', (e) => { if (!html.classList.contains('bkeys') && e.target instanceof Element && e.target.closest('.bmenu')) e.stopPropagation(); }, true);
  addEventListener('keydown', (e) => { if (menuUI() && /^(Arrow|Key[WASD]|Enter|Tab)/.test(e.code)) html.classList.add('bkeys'); }, true);
  addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') html.classList.remove('bkeys'); }, true);

  new MutationObserver((recs) => {
    for (const r of recs) {
      for (const n of r.addedNodes) {
        if (n.nodeType !== 1) continue;
        if (n.classList.contains('bhud')) { afterEvo = false; attach(n); }
        else if (n.classList.contains('evo')) attachEvo(n);
        else if (n.classList.contains('choice')) { noticeMenu(); if (G.battle) { placeChoice(n); document.fonts?.ready.then(() => placeChoice(n)); } }
      }
      for (const n of r.removedNodes) if (n === hud) { sizes?.disconnect(); hud = null; tip = null; }
    }
  }).observe(root, { childList: true });
  const floats = document.getElementById('floats');
  if (floats) new MutationObserver((recs) => { for (const r of recs) for (const n of r.addedNodes) if (n.nodeType === 1) placeFloat(n); }).observe(floats, { childList: true });

  onUITick(() => {
    if (afterEvo && !G.busy && !evoOpen()) afterEvo = false;
    if (guard.ui || G.battle || afterEvo) noticeMenu();
    const b = hud?.querySelector(':scope > .bmute'); if (b) paintMute(b);
  });
  document.fonts?.addEventListener?.('loadingdone', () => fitAll());
  addEventListener('resize', () => requestAnimationFrame(() => {
    measure(); fitAll();
    const c = G.battle && root.querySelector(':scope > .choice'); if (c) placeChoice(c);
  }));
}
