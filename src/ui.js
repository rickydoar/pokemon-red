import { input, hit, held, clock, wait } from './core.js';
import { sfx } from './audio.js';
import { G } from './state.js';
import { typeColor, STATUS, nameOf, DEX } from './data.js';

export const root = document.getElementById('ui');
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function el(html, cls = '', parent = root, tag = 'div') { const d = document.createElement(tag); d.className = cls; d.innerHTML = html; parent.append(d); return d; }
export const types = (ts) => ts.map((t) => `<span class="type" style="--c:${typeColor(t)}">${t}</span>`).join('');
export const statusTag = (s) => (s ? `<span class="st" style="--c:${STATUS[s][1]}">${STATUS[s][0]}</span>` : '');
export const hpClass = (f) => (f > 0.5 ? 'g' : f > 0.2 ? 'y' : 'r');
export const hpBar = (m) => { const f = m.hp / m.stats.hp; return `<div class="bar"><i class="${hpClass(f)}" style="width:${f * 100}%"></i></div>`; };
export const monName = (m) => esc(nameOf(m)) + (m.shiny ? ' ✦' : '');
const OK = ['Enter', 'Space', 'KeyE', 'NumpadEnter'], BACK = ['Escape', 'Backspace', 'KeyX'];

const stack = [];
export const uiOpen = () => stack.length > 0;
export const topUI = () => stack[stack.length - 1];
export function pushUI(h) { stack.push(h); input.pressed.clear(); return h; }
export function popUI(h) { const i = stack.indexOf(h); if (i >= 0) stack.splice(i, 1); h.el?.remove(); }
export function closeAllUI() { while (stack.length) stack.pop().el?.remove(); }
export function tickUI(dt) { topUI()?.tick?.(dt); }

// Low-level: attach keyboard + mouse navigation to buttons inside a container.
export function nav(container, onPick, { onBack, onFocus, start = 0, keys, horizontal } = {}) {
  const h = { i: start, onBack };
  const btns = () => [...container.querySelectorAll('button[data-i]')];
  const show = (scroll = true) => { const b = btns(); if (!b.length) return; h.i = Math.max(0, Math.min(b.length - 1, h.i)); b.forEach((x, k) => x.classList.toggle('focus', k === h.i)); if (scroll) b[h.i].scrollIntoView({ block: 'nearest' }); onFocus?.(b[h.i]); };
  h.refresh = show; h.btns = btns;
  const pickB = (b) => { if (!b) return; if (b.classList.contains('off')) sfx('back'); else sfx('select'); onPick(b.dataset.i, b); };
  container.addEventListener('click', (e) => { const b = e.target.closest('button[data-i]'); if (!b || (h.on && topUI() !== h)) return; h.i = btns().indexOf(b); pickB(b); });
  container.addEventListener('mousemove', (e) => { if (!e.movementX && !e.movementY) return; const b = e.target.closest('button[data-i]'); if (!b) return; const k = btns().indexOf(b); if (k !== h.i) { h.i = k; show(false); } });
  const move = (dx, dy) => {
    const b = btns(); if (!b.length) return;
    const r0 = b[h.i].getBoundingClientRect(), cx = r0.left + r0.width / 2, cy = r0.top + r0.height / 2;
    let best = -1, bs = 1e9;
    b.forEach((x, k) => { if (k === h.i) return; const r = x.getBoundingClientRect(), ox = r.left + r.width / 2 - cx, oy = r.top + r.height / 2 - cy, f = ox * dx + oy * dy, s = Math.abs(ox * dy + oy * dx); if (f < 4) return; if (dx && s > r0.height && !horizontal) return; const sc = f + s * 2.5; if (sc < bs) { bs = sc; best = k; } });
    if (best < 0) { if (dy) best = (h.i + dy + b.length) % b.length; else if (horizontal) best = (h.i + dx + b.length) % b.length; }
    if (best >= 0) { h.i = best; sfx('blip'); show(); }
  };
  h.tick = () => {
    if (keys?.(h)) return;
    if (hit('ArrowUp', 'KeyW')) move(0, -1); else if (hit('ArrowDown', 'KeyS')) move(0, 1);
    else if (hit('ArrowLeft', 'KeyA')) move(-1, 0); else if (hit('ArrowRight', 'KeyD')) move(1, 0);
    else if (hit(...OK)) pickB(btns()[h.i]);
    else if (onBack && hit(...BACK)) { sfx('back'); onBack(); }
  };
  h.on = true; show();
  return h;
}

// ---------- dialogue ----------
let dlg, dlgName, dlgText;
function ensureDlg() { if (dlg) return; dlg = el('<div class="who"></div><div class="txt"></div><div class="more">▼</div>', 'dialog panel hidden'); dlgName = dlg.querySelector('.who'); dlgText = dlg.querySelector('.txt'); dlg.onclick = () => topUI()?.advance?.(); }
export function fmt(s) { return G.S ? s.replaceAll('{name}', G.S.name).replaceAll('{rival}', G.S.rival) : s; }
function setDlg(who, text) { ensureDlg(); dlg.classList.remove('hidden'); dlgName.textContent = fmt(who || ''); dlgName.style.display = who ? '' : 'none'; dlgText.textContent = text; }
export function hideDlg() { dlg?.classList.add('hidden'); }

export async function say(who, ...lines) {
  for (let line of lines.flat()) {
    if (!line) continue;
    // "{who}|text" inline speaker switch
    let w = who; const k = line.indexOf('|'); if (k >= 0) { w = line.slice(0, k); line = line.slice(k + 1); }
    line = fmt(line); (G.log ||= []).push(line);
    if (G.autoDialog) { await null; continue; }
    await new Promise((res) => {
      setDlg(w, ''); let n = 0, done = false; dlg.classList.remove('done');
      const h = {
        text: line,
        tick(dt) { if (!done) { n += dt * (held(...OK) ? 140 : 70); dlgText.textContent = line.slice(0, Math.floor(n)); if (n >= line.length) { done = true; dlg.classList.add('done'); } } if (hit(...OK, 'Escape', 'KeyX')) h.advance(); },
        advance() { if (!done) { done = true; dlgText.textContent = line; dlg.classList.add('done'); } else { sfx('blip'); popUI(h); hideDlg(); res(); } },
      };
      pushUI(h);
    });
  }
}
// opts: [{label, value, html, off}] or strings
export function choose(who, text, opts, { back } = {}) {
  opts = opts.map((o) => (typeof o === 'string' ? { label: o, value: o } : o));
  if (G.autoDialog) return Promise.resolve(opts[G.autoChoice ?? 0].value);
  if (text) { setDlg(who, fmt(text)); dlg.classList.add('done'); }
  return new Promise((res) => {
    const box = el(opts.map((o, i) => `<button data-i="${i}" class="${o.off ? 'off' : ''}">${o.html || esc(o.label)}</button>`).join(''), 'choice panel');
    const fin = (v) => { popUI(h); hideDlg(); res(v); };
    const h = nav(box, (i) => { if (!opts[i].off) fin(opts[i].value); }, { onBack: back !== undefined ? () => fin(back) : null, start: 0 });
    h.el = box; h.text = text; h.opts = opts; pushUI(h);
  });
}
export const ask = (who, text) => choose(who, text, [{ label: 'Yes', value: true }, { label: 'No', value: false }], { back: false });

export function toast(text, cls = '') { const L = layer('toasts'); while (L.children.length > 2) L.firstChild.remove(); const t = el(esc(text), 'toast panel ' + cls, L); setTimeout(() => t.classList.add('out'), 2600); setTimeout(() => t.remove(), 3200); }
const layers = {};
export function layer(id) { return (layers[id] ||= Object.assign(el('', id), { id })); }
export function banner(title, sub = '') { const L = layer('banner'); L.innerHTML = `<div><h1>${esc(title)}</h1><p>${esc(sub)}</p></div>`; }
export async function fade(to, color = '#000', ms = 280) { const L = layer('fade'); L.style.background = color; L.style.transitionDuration = (clock.skip ? 0 : ms) + 'ms'; L.style.opacity = to; await wait(ms / 1000); }

// Generic modal. build(body, close, refresh) renders content with data-i buttons; onPick(i, close, refresh)
export function modal(title, cls, build, onPick, { closable = true, onFocus, keys, empty } = {}) {
  return new Promise((res) => {
    const ov = el(`<div class="modal panel ${cls}"><header><h2>${title}</h2>${closable ? '<button class="close" aria-label="Close">✕</button>' : ''}</header><div class="body"></div></div>`, 'overlay');
    const body = ov.querySelector('.body');
    let closed = false;
    const close = (v) => { if (closed) return; closed = true; popUI(h); res(v ?? null); };
    const refresh = () => { const st = [...body.querySelectorAll('.scroll')].map((s) => s.scrollTop); body.innerHTML = build(); [...body.querySelectorAll('.scroll')].forEach((s, i) => (s.scrollTop = st[i] || 0)); h?.refresh(); api.after?.(); };
    const api = { body, close, refresh, ov };
    body.innerHTML = build(api);
    var h = nav(body, (i, b) => { if (!closed) onPick(i, api, b); }, { start: Math.max(0, [...body.querySelectorAll('button[data-i]')].findIndex((b) => b.classList.contains('start'))), onBack: closable ? () => close(null) : null, onFocus: onFocus && ((b) => onFocus(b.dataset.i, api)), keys: keys && ((n) => keys(n, api)) });
    h.el = ov; h.api = api; h.title = title;
    ov.querySelector('.close')?.addEventListener('click', () => { if (topUI() === h) { sfx('back'); close(); } });
    pushUI(h);
  });
}

// ---------- 3D-anchored text ----------
export function floatText(pos, text, cls, cam) {
  if (clock.skip || (G.noRender && !G.keepFloats)) return;
  const v = pos.clone().project(cam); if (v.z > 1) return;
  const d = el(esc(text), 'float ' + (cls || ''), layer('floats'));
  d.style.left = Math.min(92, Math.max(8, (v.x * 0.5 + 0.5) * 100 + (Math.random() * 6 - 3))) + '%'; d.style.top = Math.min(80, Math.max(12, (-v.y * 0.5 + 0.5) * 100)) + '%';
  setTimeout(() => d.remove(), 1300);
}
export function flashScreen(c = '#fff', a = 0.6) { if (clock.skip) return; const L = layer('flash'); L.style.background = c; L.animate([{ opacity: a }, { opacity: 0 }], { duration: 400, easing: 'ease-out' }); }
export const dexNo = (id) => '#' + String(DEX[id].no).padStart(3, '0');
