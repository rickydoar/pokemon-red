import { input, clamp, lerp, smooth } from '../core.js';
import { G } from '../state.js';
import { el, icon, onUITick, uiOpen } from '../ui.js';
import { sfx } from '../audio.js';
import { analogSteer } from './steer.js';

// On-screen exploration controls: a floating analog stick, drag to orbit, pinch to zoom and action buttons.

const svg = (d, stroke) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" ${stroke ? 'fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"' : 'fill="currentColor" fill-rule="evenodd"'}/></svg>`;
const GLYPH = {
  jump: svg('M12 3 4.5 11h4.5v6h6v-6h4.5zM7 19h10v2.4H7z'),
  sprint: svg('M5 5l7 7-7 7M12 5l7 7-7 7', true),
  talk: svg('M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-8l-5 4v-4H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zm4 5.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm4 0a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm4 0a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z'),
  hand: svg('M9 11V4.5a1.5 1.5 0 0 1 3 0V10h.5V8.5a1.5 1.5 0 0 1 3 0V10.5H16a1.5 1.5 0 0 1 3 0v.5a1.5 1.5 0 0 1 2 1.4V16a6 6 0 0 1-6 6h-2.5a6 6 0 0 1-4.8-2.4l-3.4-4.5a1.6 1.6 0 0 1 2.4-2.1L9 15z'),
  heart: svg('M12 21s-8.5-5.3-9.8-10.6C1.3 6.6 3.8 4 6.8 4c2.1 0 3.9 1.2 5.2 3 1.3-1.8 3.1-3 5.2-3 3 0 5.5 2.6 4.6 6.4C20.5 15.7 12 21 12 21z'),
  read: svg('M4 4h16v12h-7v5h-2v-5H4zm3 3.5v2h10v-2zm0 4v2h7v-2z'),
  enter: icon('run'), fight: icon('fight'), choose: icon('ball'), use: icon('grid'),
};

/** Short verb and glyph for an interaction label from main.js. */
export function actionFor(label) {
  const w = label.split(' ')[0];
  switch (w) {
    case 'Talk': return ['Talk', 'talk'];
    case 'Battle': return ['Battle', 'fight'];
    case 'Enter': return ['Enter', 'enter'];
    case 'Knock': return ['Knock', 'hand'];
    case 'Go': case 'Leave': return ['Exit', 'enter'];
    case 'Travel': case 'Surf': return [w, 'enter'];
    case 'Pet': return ['Pet', 'heart'];
    case 'Pick': return ['Pick up', 'hand'];
    case 'Read': return ['Read', 'read'];
    case 'Choose': return ['Choose', 'choose'];
    case 'Use': return ['Use', 'use'];
    default: return [w.length <= 8 ? w : 'Act', 'hand'];
  }
}

const DEAD = 0.14;

/** Fire on press (or release) for any finger, including while another finger is down. Swallows the follow-up click. */
export function onTap(node, fn, { now = false, guard } = {}) {
  let id = null;
  node.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button) return;
    e.stopPropagation(); id = e.pointerId; node.classList.add('down');
    try { node.setPointerCapture(id); } catch { /* pointer already gone */ }
    if (now) fn(e);
  });
  const end = (e, fire) => {
    if (e.pointerId !== id) return;
    id = null; node.classList.remove('down');
    if (fire && !now) { const r = node.getBoundingClientRect(), m = 16; if (e.clientX > r.left - m && e.clientX < r.right + m && e.clientY > r.top - m && e.clientY < r.bottom + m) fn(e); }
    guard?.();
  };
  node.addEventListener('pointerup', (e) => end(e, true));
  node.addEventListener('pointercancel', (e) => end(e, false));
  node.addEventListener('lostpointercapture', (e) => end(e, false));
}

export function initControls({ hud, chase, C, interact, labelOf, swallow }) {
  analogSteer(chase);
  const pad = el(`<div class="tstick"><i class="tknob"></i></div>
    <div class="tacts">
      <button class="tb t-act" data-t="act"><span class="tg"></span><b></b></button>
      <button class="tb t-run" data-t="run" aria-label="Sprint" aria-pressed="false">${GLYPH.sprint}<b>Sprint</b></button>
      <button class="tb t-jump" data-t="jump" aria-label="Jump">${GLYPH.jump}<b>Jump</b></button>
    </div>`, 'tpad', hud);
  hud.prepend(pad);
  const $ = (s) => pad.querySelector(s), stick = $('.tstick'), knob = $('.tknob'), act = $('.t-act'), run = $('.t-run'), jump = $('.t-jump');

  const free = () => G.mode === 'play' && !!G.area && !G.busy && !G.battle && !G.trailer && !uiOpen();
  let sprint = false, wantUnstick = false, live = false, shown = '';
  G.unstick = () => { wantUnstick = true; };

  // ----- stick -----
  const S = { id: null, cx: 0, cy: 0, x: 0, y: 0, r: 56, t: 0, moved: 0, x0: 0, y0: 0 };
  const ax = { x: 0, y: 1, mag: 0 };
  const place = () => { stick.style.transform = `translate(${S.cx}px, ${S.cy}px)`; };
  function grab(e) {
    const home = homeOf();
    S.r = home.r; S.id = e.pointerId; S.t = performance.now(); S.moved = 0; S.x0 = e.clientX; S.y0 = e.clientY;
    // touching the resting stick keeps it in place; anywhere else it comes to the thumb
    const near = Math.hypot(e.clientX - home.x, e.clientY - home.y) < S.r * 0.6;
    S.cx = near ? home.x : clamp(e.clientX, S.r + 6, innerWidth - S.r - 6);
    S.cy = near ? home.y : clamp(e.clientY, S.r + 6, innerHeight - S.r - 6);
    stick.classList.add('held'); place(); drag(e.clientX, e.clientY);
  }
  function homeOf() {
    stick.classList.remove('held'); stick.style.transform = '';
    const r = stick.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2 || 56 };
  }
  function drag(x, y) {
    S.x = x; S.y = y;
    let dx = x - S.cx, dy = y - S.cy, l = Math.hypot(dx, dy);
    // the base trails a thumb that strays well past the rim
    const max = S.r * 1.5;
    if (l > max) { S.cx += (dx / l) * (l - max); S.cy += (dy / l) * (l - max); dx = x - S.cx; dy = y - S.cy; l = max; place(); }
    const k = l > S.r ? S.r / l : 1;
    knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    const m = Math.min(1, l / (S.r * 0.85));
    if (m < DEAD) { input.stick = null; ax.mag = 0; return; }
    ax.x = dx / l; ax.y = -dy / l;
    ax.mag = lerp(0.35, 1, smooth(DEAD, 0.8, m));
    input.stick = ax;
  }
  function drop() {
    S.id = null; input.stick = null; ax.mag = 0;
    stick.classList.remove('held'); stick.style.transform = ''; knob.style.transform = '';
  }

  // ----- camera gestures -----
  const look = new Map(); // pointerId -> { x, y }
  let span = 0;
  const spread = () => { const [p, q] = look.values(); return Math.hypot(p.x - q.x, p.y - q.y); };
  const inStickZone = (x, y) => (innerWidth < innerHeight ? x < innerWidth * 0.5 && y > innerHeight * 0.55 : x < innerWidth * 0.42 && y > innerHeight * 0.3);

  pad.addEventListener('pointerdown', (e) => {
    if (!free() || (e.pointerType === 'mouse' && e.button)) return;
    try { pad.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    const now = performance.now();
    // a second finger landing right beside a fresh, still stick starts a pinch
    if (S.id !== null && !look.size && now - S.t < 220 && S.moved < 14 && Math.hypot(e.clientX - S.x, e.clientY - S.y) < Math.min(innerWidth, innerHeight) * 0.6) {
      look.set(S.id, { x: S.x, y: S.y }); drop();
    } else if (S.id === null && !look.size && inStickZone(e.clientX, e.clientY)) return grab(e);
    else if (S.id === null && look.size === 1 && inStickZone(e.clientX, e.clientY)) {
      const p = [...look.values()][0];
      if (now - p.t > 220 || Math.hypot(e.clientX - p.x, e.clientY - p.y) > Math.min(innerWidth, innerHeight) * 0.6) return grab(e);
    }
    if (look.size < 2) { look.set(e.pointerId, { x: e.clientX, y: e.clientY, t: now }); if (look.size === 2) span = spread(); }
  });
  pad.addEventListener('pointermove', (e) => {
    if (e.pointerId === S.id) { S.moved = Math.max(S.moved, Math.hypot(e.clientX - S.x0, e.clientY - S.y0)); drag(e.clientX, e.clientY); return; }
    const p = look.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (!free()) return;
    if (look.size === 2) {
      const d = spread();
      if (span > 10 && d > 10) input.wheel += (C.dist * (span / d) - C.dist) * 100; // main.js adds wheel * 0.01 to C.dist
      span = d;
    } else {
      // about half a turn across the short side of a phone
      const k = clamp(560 / Math.min(innerWidth, innerHeight), 0.9, 1.5);
      input.dragX += dx * k; input.dragY += dy * k;
    }
  });
  const lift = (e) => { if (e.pointerId === S.id) drop(); look.delete(e.pointerId); span = 0; };
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, lift, true);
  pad.addEventListener('lostpointercapture', (e) => { if (e.target === pad) lift(e); });
  pad.addEventListener('wheel', (e) => { input.wheel += e.deltaY; }, { passive: true });
  // keep the browser from turning control touches into mouse events or clicks
  pad.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });

  const reset = () => { drop(); look.clear(); span = 0; if (sprint) input.keys.delete('ShiftLeft'); for (const b of hud.querySelectorAll('.down')) b.classList.remove('down'); };
  addEventListener('blur', reset);
  document.addEventListener('visibilitychange', () => { if (document.hidden) reset(); });

  // ----- buttons -----
  const tap = (n, fn, now = true) => {
    onTap(n, (e) => { if (free()) fn(e); }, { now, guard: swallow });
    if (!pad.contains(n)) n.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  };
  tap(jump, () => input.pressed.add('Space'));
  tap(run, () => { sprint = !sprint; if (!sprint) input.keys.delete('ShiftLeft'); run.classList.toggle('on', sprint); run.setAttribute('aria-pressed', sprint); sfx('blip'); });
  const use = () => { if (G.target) interact(G.target); };
  tap(act, use);
  const prompt = hud.querySelector('.prompt');
  prompt.onclick = null; tap(prompt, use, false);

  // ----- HUD shortcuts, usable with a second finger -----
  const KEYS = { menu: 'Escape', team: 'KeyP', bag: 'KeyB', map: 'KeyM' };
  const NAMES = { menu: 'Menu', team: 'Pokémon', bag: 'Bag', map: 'Map', mute: 'Mute' };
  const btns = hud.querySelector('.btns'), orig = btns.onclick; btns.onclick = null;
  for (const b of btns.querySelectorAll('button')) {
    const k = b.dataset.m;
    b.title = NAMES[k] || b.title.replace(/\s*\(.*\)$/, ''); b.setAttribute('aria-label', b.title);
    tap(b, () => { if (k === 'mute') G.mute(); else if (KEYS[k]) input.pressed.add(KEYS[k]); else orig({ target: b }); }, false);
  }
  const mini = hud.querySelector('.mini'); mini.setAttribute('role', 'button'); mini.setAttribute('aria-label', 'Open map');
  tap(mini, () => input.pressed.add('KeyM'), false);
  tap(hud.querySelector('.hparty'), () => input.pressed.add('KeyP'), false);

  const hint = hud.querySelector('.hint');
  hint.innerHTML = '<span><kbd class="tk">Left thumb</kbd>Move</span><span><kbd class="tk">Drag</kbd>Look around</span><span><kbd class="tk">Pinch</kbd>Zoom</span>';

  onUITick(() => {
    const f = free();
    if (f !== live) {
      live = f; pad.classList.toggle('live', f); hud.classList.toggle('tidle', !f);
      if (!f) reset();
    }
    if (!f) return;
    if (wantUnstick) { wantUnstick = false; input.pressed.add('KeyU'); }
    // interact() clears held keys, so sprint is reasserted every frame
    if (sprint && ax.mag > 0.6) input.keys.add('ShiftLeft'); else if (sprint) input.keys.delete('ShiftLeft');
    const label = G.target ? labelOf(G.target) : '';
    if (label !== shown) {
      shown = label; act.classList.toggle('on', !!label);
      if (label) { const [verb, g] = actionFor(label); act.querySelector('.tg').innerHTML = GLYPH[g]; act.querySelector('b').textContent = verb; act.setAttribute('aria-label', label); act.dataset.k = g; }
    }
  });
  return { reset, pad };
}
