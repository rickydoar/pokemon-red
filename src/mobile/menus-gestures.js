import { clamp } from '../core.js';
import { ZONES, ZONE, zoneAt } from '../map.js';
import { sfx } from '../audio.js';
import { topUI, icon, esc } from '../ui.js';
import { viewer } from '../hd/play/viewer.js';
import { MOON } from '../hd/world/geo.js';

// Touch gestures for the map and the 3D viewer inside menus.

const SLOP = 10; // px a finger may wander and still count as a tap

/**
 * Track one- and two-finger gestures on `host` for events whose target matches `pick`.
 * Listens in the capture phase and keeps those events from the desktop handlers underneath.
 */
function gestures(host, pick, { start, drag, pinch, tap, end }) {
  const pts = new Map();
  let g = null;
  const mid = () => {
    const [a, b] = [...pts.values()];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) };
  };
  const own = (e) => pts.has(e.pointerId) || pick(e.target);
  const on = (type, fn) => host.addEventListener(type, (e) => { if (own(e)) { e.stopPropagation(); fn(e); } }, true);

  on('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (!pts.size) { g = { x0: e.clientX, y0: e.clientY, moved: false, target: e.target }; start?.(g); }
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { e.target.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    if (pts.size > 1) { g.moved = true; g.mid = mid(); }
  });
  on('pointermove', (e) => {
    const p = pts.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (pts.size > 1) {
      p.x = e.clientX; p.y = e.clientY;
      const m = mid(); pinch(m, g.mid, g); g.mid = m; return;
    }
    if (!g.moved) {
      if (Math.hypot(e.clientX - g.x0, e.clientY - g.y0) < SLOP) return;
      g.moved = true;
    }
    p.x = e.clientX; p.y = e.clientY;
    drag(dx, dy, e, g);
  });
  const lift = (e, cancelled) => {
    if (!pts.delete(e.pointerId)) return;
    if (pts.size > 1) g.mid = mid();
    if (pts.size) return;
    const done = g; g = null;
    end?.(done);
    if (!cancelled && !done.moved) tap(e, done);
  };
  on('pointerup', (e) => lift(e, false));
  on('pointercancel', (e) => lift(e, true));
  on('lostpointercapture', (e) => lift(e, true));
  // pointerleave does not bubble, but capture listeners on ancestors still see it.
  host.addEventListener('pointerleave', (e) => { if (pick(e.target)) e.stopPropagation(); }, true);
}

// ---------- 3D viewer ----------
export function wireViewer(ov, h) {
  const isViewer = (t) => t instanceof Element && !!t.closest('.stage')?.querySelector('.viewer3d');
  gestures(ov, isViewer, {
    start() { const st = viewer().st; st.drag = true; st.vel = 0; st.moved = 0; },
    drag(dx, dy) {
      const { st, cv } = viewer(), k = clamp(320 / Math.max(1, cv.clientWidth), 1, 1.6);
      st.moved += Math.abs(dx) + Math.abs(dy);
      st.rot += dx * 0.012 * k; st.vel = clamp(dx * 0.5, -8, 8);
      st.tilt = clamp(st.tilt + dy * 0.005, -0.05, 0.7); st.idle = 0;
    },
    pinch(m, m0) { const st = viewer().st; st.zoom = clamp(st.zoom * (m0.d / m.d), 0.6, 1.4); st.vel = 0; st.idle = 0; },
    end() { viewer().st.drag = false; },
    tap() { if (topUI() === h) viewer().poke(); },
  });
}

export const VIEWER_TIP = ['Drag to turn', 'Pinch to zoom', 'Tap to greet'];

// ---------- map ----------
export function wireMap(ov, h) {
  const cv = ov.querySelector('canvas.bigmap'), mv = cv?.view; if (!mv) return;
  const box = cv.parentElement, info = ov.querySelector('.minfo'), list = ov.querySelector('.mtravel');
  mv.minU = 0.82;

  const rect = () => cv.getBoundingClientRect();
  const perPx = () => cv.width / Math.max(1, rect().width) / mv.scale; // world units per CSS px
  const world = (x, y) => mv.toWorld({ clientX: x, clientY: y });
  const screen = (x, z) => {
    const r = rect(), k = perPx();
    return [r.left + r.width / 2 + (x - mv.cx) / k, r.top + r.height / 2 + (z - mv.cz) / k];
  };
  const hold = (g) => { if (g.held) return; g.held = true; mv.tz = mv.zoom; mv.tcx = mv.cx; mv.tcz = mv.cz; };
  const settle = () => { mv.clampView(); mv.zoom = mv.tz; mv.cx = mv.tcx; mv.cz = mv.tcz; };

  const clearFocus = () => { mv.focus = null; for (const b of list.querySelectorAll('.focus')) b.classList.remove('focus'); };
  const inspect = (zn) => { clearFocus(); mv.hover = zn; mv.onHover?.(zn); };

  const pinAt = (x, y) => {
    const here = mv.zoneAt(...world(x, y));
    let best = null, bd = 22;
    for (const b of mv.travel) {
      const [px, py] = screen(b.x, b.z), d = Math.hypot(px - x, py - y);
      // Outside the pin's own zone only a direct hit counts, so nearby routes stay tappable.
      if (d < bd && (d < 13 || !here || here === zoneAt(b.x, b.z))) { bd = d; best = b; }
    }
    return best;
  };
  // Labels sit beside their zones, so a tap on one counts as a tap on its zone.
  const labelAt = (x, y) => {
    const u = Math.max((Math.min(cv.clientWidth, cv.clientHeight) / 600) + 0.15, mv.minU);
    let best = null, bd = 1e9;
    const test = (zn, lx, lz) => {
      const [px, py] = screen(lx, lz), hw = (zn.name.length * 4 + 11) * u, hh = Math.max(14, 12 * u);
      const dx = Math.abs(px - x), dy = Math.abs(py - y);
      if (dx < hw && dy < hh && dx + dy < bd) { bd = dx + dy; best = zn; }
    };
    for (const zn of ZONES) { const q = mv.labels[zn.id] || zn.pts[zn.pts.length >> 1]; test(zn, q[0], q[1]); }
    test(ZONE.cave, MOON.x - 8, MOON.z - 78);
    return best;
  };
  const zoneNear = (x, y) => {
    const at = (px, py) => mv.zoneAt(...world(px, py));
    const zn = at(x, y) || labelAt(x, y); if (zn) return zn;
    for (let i = 0; i < 8; i++) { const q = at(x + Math.cos(i * 0.785) * 12, y + Math.sin(i * 0.785) * 12); if (q) return q; }
    return null;
  };

  const travelBtn = (id) => list.querySelector(`[data-i="${id}"]`);
  const offerTravel = (b) => {
    const btn = document.createElement('button');
    btn.className = 'act m-go'; btn.dataset.go = b.to;
    btn.innerHTML = `${icon('heal')}Travel to ${esc(zoneAt(b.x, b.z).name)}`;
    info.append(btn);
  };
  info.addEventListener('click', (e) => { const b = e.target.closest('[data-go]'); if (b && topUI() === h) travelBtn(b.dataset.go)?.click(); });

  gestures(box, (t) => t === cv, {
    drag(dx, dy, e, g) { hold(g); const k = perPx(); mv.tcx -= dx * k; mv.tcz -= dy * k; settle(); },
    pinch(m, m0, g) {
      hold(g);
      // Keep the world point that was under the old midpoint under the new one.
      const [wx, wz] = world(m0.x, m0.y), r = rect();
      mv.tz = clamp(mv.tz * (m.d / m0.d), 1, mv.maxZoom || 4); mv.zoom = mv.tz;
      const k = perPx();
      mv.tcx = wx - (m.x - (r.left + r.width / 2)) * k; mv.tcz = wz - (m.y - (r.top + r.height / 2)) * k;
      settle();
    },
    tap(e) {
      if (topUI() !== h) return;
      if (mv.tap) return mv.tap(e);
      const b = pinAt(e.clientX, e.clientY);
      if (b) {
        const btn = travelBtn(b.to); if (!btn) return;
        if (mv.focus === b.to) return btn.click();
        sfx('blip'); mv.hover = null;
        h.i = h.btns().indexOf(btn); h.refresh(false);
        offerTravel(b);
      } else {
        const zn = zoneNear(e.clientX, e.clientY);
        if (zn) sfx('blip');
        inspect(zn);
      }
      info.parentElement.scrollTop = 0;
    },
  });

  ov.querySelector('.mzoom')?.addEventListener('click', (e) => { if (e.target.closest('[data-z="me"]')) inspect(null); });
  clearFocus();
}
