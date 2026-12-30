// Keeps fighters and ceremony subjects clear of the touch HUD. Only installed on touch devices.
import * as THREE from 'three';
import { clamp, lerp, ease } from '../core.js';
import { hull, extents, contain, camLimit } from '../hd/battle/framing.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0), RAD = Math.PI / 180;
const tanOf = (fov) => Math.tan(fov * 0.5 * RAD), fovOf = (t) => (2 * Math.atan(t)) / RAD;
const portrait = () => innerWidth / innerHeight <= 1.2;
const shortLandscape = () => !portrait() && innerHeight <= 560;

const _f = V(), _r = V(), _u = V(), _d = V();
function bounds(pos, look, fov, aspect, pts) {
  _f.subVectors(look, pos).normalize(); _r.crossVectors(_f, UP).normalize(); _u.crossVectors(_r, _f);
  const tv = tanOf(fov), th = tv * aspect, b = { x0: 9, x1: -9, y0: 9, y1: -9 };
  for (const p of pts) {
    _d.subVectors(p, pos); const z = Math.max(0.05, _d.dot(_f));
    const x = 0.5 + (0.5 * _d.dot(_r)) / z / th, y = 0.5 - (0.5 * _d.dot(_u)) / z / tv;
    b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y);
  }
  return b;
}

// Turn the view so whatever sits at the center moves by (dx, dy) in screen fractions.
function pan(pos, look, fov, aspect, dx, dy) {
  const d = V().subVectors(look, pos), len = d.length(), tv = tanOf(fov);
  const yaw = Math.atan2(d.x, d.z) + Math.atan(dx * 2 * tv * aspect);
  const pitch = clamp(Math.atan2(d.y, Math.hypot(d.x, d.z)) + Math.atan(dy * 2 * tv), -1.3, 1.3);
  return V(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(len).add(pos);
}

// View direction that puts world point `at` on screen position (sx, sy).
function aim(pos, at, sx, sy, fov, aspect, out) {
  const d = V().subVectors(at, pos), len = Math.max(1, d.length()), tv = tanOf(fov);
  const nx = (sx * 2 - 1) * tv * aspect, ny = (1 - sy * 2) * tv;
  let yaw = Math.atan2(d.x, d.z), pitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
  for (let i = 0; i < 5; i++) {
    _f.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    _r.crossVectors(_f, UP).normalize(); _u.crossVectors(_r, _f);
    const z = Math.max(1e-3, d.dot(_f));
    yaw += (Math.atan(nx) - Math.atan(d.dot(_r) / z)) / Math.max(0.3, Math.cos(pitch));
    pitch = clamp(pitch - (Math.atan(ny) - Math.atan(d.dot(_u) / z)), -1.3, 1.3);
  }
  return out.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(len).add(pos);
}

const shift = (a0, a1, lo, hi, anchor) => {
  const slack = hi - lo - (a1 - a0);
  if (slack <= 0) return (lo + hi - a0 - a1) / 2;
  if (anchor !== undefined) return lo + slack * anchor - a0;
  return a0 < lo ? lo - a0 : a1 > hi ? hi - a1 : 0;
};

// Reframe a pose so the points land inside `box` ({l, r, t, b} in screen fractions).
function refit(arena, pose, pts, box, aspect, { ax, ay, maxOut = 1.6, maxIn = 1, maxFov = 84, pivot } = {}) {
  const pos = pose.pos.clone(); let look = pose.look.clone(), fov = pose.fov, out = 1;
  const bw = box.r - box.l, bh = box.b - box.t;
  for (let i = 0; i < 6; i++) {
    let b = bounds(pos, look, fov, aspect, pts);
    const need = Math.max((b.x1 - b.x0) / bw, (b.y1 - b.y0) / bh);
    if ((need > 1.01 && out < maxOut) || (need < 0.99 && out > maxIn)) {
      const k = clamp(need * 1.01, maxIn / out, maxOut / out); out *= k;
      const want = fovOf(tanOf(fov) * k), next = Math.min(want, Math.max(fov, maxFov));
      const rest = tanOf(want) / tanOf(next); fov = next;
      if (rest > 1.001 && pivot) {
        // Past a comfortable lens, step back instead.
        const off = V().subVectors(pos, pivot).setY(0), back = off.multiplyScalar(rest - 1);
        const p2 = pos.clone().add(back), lim = camLimit(arena) || 22;
        if (Math.hypot(p2.x, p2.z) < lim * 0.95) { pos.add(back); look.add(back); }
      }
      b = bounds(pos, look, fov, aspect, pts);
    }
    const dx = shift(b.x0, b.x1, box.l, box.r, ax), dy = shift(b.y0, b.y1, box.t, box.b, ay);
    if (Math.abs(dx) < 0.002 && Math.abs(dy) < 0.002 && need <= 1.01) break;
    look = pan(pos, look, fov, aspect, dx, dy);
  }
  return { pos, look, fov };
}

// ---------- idle two-shot ----------
function idleBox(B, memo) {
  const H = B.touchHud, W = innerWidth, Hh = innerHeight;
  const fresh = H && H.W === W && H.H === Hh;
  if (memo.W !== W || memo.H !== Hh) Object.assign(memo, { W, H: Hh, root: null });
  if (fresh && H.page === 'root') memo.root = { top: H.top, left: H.left };
  const cards = fresh && H.cards > 40 ? H.cards : 100;
  const solo = !!(fresh && H.page === 'pick');
  if (solo) {
    // Only the foe is left standing while a replacement is chosen.
    const box = portrait() ? { l: 0.1, r: 0.9, t: (cards + 12) / Hh, b: Math.max(0.4, (H.top - 12) / Hh) } : { l: 0.06, r: Math.max(0.4, (H.left - 16) / W), t: Math.min(0.3, (cards + 10) / Hh), b: 0.9 };
    return { box, solo };
  }
  if (portrait()) {
    const phone = W <= 600, root = memo.root || { top: Hh - (phone ? 205 : 250) };
    let top = fresh && H.open ? Math.min(H.top, root.top) : root.top;
    // Long lists may overlap the player's feet a little rather than crush the pair.
    if (fresh && /bag|team|target|pick/.test(H.page)) top = Math.max(top, Math.min(root.top, Hh * 0.62));
    return { box: { l: 0.07, r: 0.93, t: (cards + 14) / Hh, b: (top - 12) / Hh }, ax: 0.5, ay: 0.62, maxOut: 1.7, maxFov: 84 };
  }
  const short = shortLandscape();
  const root = memo.root || { top: Hh - (short ? 190 : 330), left: W - (short ? Math.min(273, W * 0.42) : 310) - 16 };
  const m = fresh && H.open ? H : root;
  const sub = !!(fresh && H.open && H.page !== 'root');
  return { box: { l: sub ? 0.07 : 0.04, r: Math.max(0.45, (m.left - 16) / W), t: Math.min(0.3, (cards - 6) / Hh), b: 0.93 }, menu: { l: m.left / W, t: m.top / Hh }, sub, maxOut: sub ? 1.7 : 1.35, maxFov: 70 };
}

// Stand further back on a longer lens and closer to the line between the fighters, so the foe keeps a readable size.
function portraitPose(B, I, P, E, ph, eh, F, aspect) {
  const pe = extents(P), ee = extents(E), lim = (camLimit(B.arena) || 22) * 0.95;
  const size = (e) => Math.max(e.body + e.lo * 0.5, Math.min(e.w, 2.4) * 1.2, 1.3);
  const ps = size(pe), es = size(ee);
  // Tails often swing wider than the measured hull.
  const tail = V(P.home.x - pe.w * 0.7, pe.lo + pe.body * 0.25, P.home.z + Math.min(pe.back * 1.5 + 0.2, pe.back + 0.9));
  // Spread wings may reach toward the edges.
  const wide = clamp((pe.w - 1.2) / 1.4, 0, 1);
  const body = wide ? ph.map((q) => V(P.home.x + (q.x - P.home.x) * lerp(1, 0.8, wide), q.y, q.z)) : ph;
  const pts = [...body, tail, ...eh];
  const y = clamp(pe.hi + 0.8 + Math.max(0, ps - es) * 0.5 + wide * 1.2, 2.1, 5.5);
  const mid = V(0, (pe.mid + ee.mid) / 2, (P.home.z + E.home.z) / 2);
  const pose = (th) => {
    let d = clamp(I.d * 1.9, 6, 16);
    const at = (dd) => V(P.home.x + Math.sin(th) * dd, y, P.home.z + Math.cos(th) * dd);
    while (d > I.d && Math.hypot(at(d).x, at(d).z) > lim) d *= 0.95;
    const fit = refit(B.arena, { pos: at(d), look: mid, fov: 50 }, pts, F.box, aspect, { ax: 0.5, ay: 0.6, maxIn: 0.3, maxOut: 2.2, maxFov: 80 });
    // Don't blow a compact pair up past a comfortable size.
    let pb = bounds(fit.pos, fit.look, fit.fov, aspect, body), eb = bounds(fit.pos, fit.look, fit.fov, aspect, eh);
    const cap = Math.max((pb.y1 - pb.y0) / 0.3, (eb.y1 - eb.y0) / 0.26, (pb.x1 - pb.x0) / 0.62);
    if (cap > 1) {
      Object.assign(fit, refit(B.arena, { ...fit, fov: fovOf(tanOf(fit.fov) * cap) }, pts, F.box, aspect, { ax: 0.5, ay: 0.6 }));
      pb = bounds(fit.pos, fit.look, fit.fov, aspect, body); eb = bounds(fit.pos, fit.look, fit.fov, aspect, eh);
    }
    const ox = Math.max(0, Math.min(pb.x1, eb.x1) - Math.max(pb.x0, eb.x0)), oy = Math.max(0, Math.min(pb.y1, eb.y1) - Math.max(pb.y0, eb.y0));
    return { out: { ...I, ...fit, th, d }, hidden: (ox * oy) / Math.max(1e-4, (eb.x1 - eb.x0) * (eb.y1 - eb.y0)) };
  };
  // Swing outward only as far as it takes to uncover the foe.
  let best = null;
  for (let th = clamp(I.th * 0.75, 0.32, 0.5) + wide * 0.15; th <= 0.95; th += 0.06) {
    const c = pose(th);
    if (!best || c.hidden < best.hidden - 0.03) best = c;
    if (c.hidden < 0.08) break;
  }
  return best.out;
}

function soloPose(B, I, E, eh, box, aspect) {
  const e = extents(E), at = V(E.home.x, e.mid, E.home.z);
  const dir = V().subVectors(I.pos, at).setY(0).normalize();
  const pos = at.clone().addScaledVector(dir, Math.max(7, I.d)); pos.y = clamp(e.mid + 0.6, 1.6, 3.5);
  // Leave some air around the foe.
  const mx = (box.r - box.l) * 0.12, my = (box.b - box.t) * 0.12;
  const fit = refit(B.arena, { pos, look: at, fov: 40 }, eh, { l: box.l + mx, r: box.r - mx, t: box.t + my, b: box.b - my }, aspect, { ax: 0.5, ay: 0.5, maxIn: 0.4, maxOut: 2.2, maxFov: 80, pivot: at });
  return { ...I, ...fit, pivot: V(E.home.x, 0, E.home.z) };
}

function watchIdle(B, D) {
  const base = D.idlePose.bind(D), memo = {};
  let cache = null;
  D.idlePose = (P, E) => {
    const I = base(P, E);
    if (document.body.classList.contains('nohud')) return I;
    const F = idleBox(B, memo);
    const key = (F.solo ? 'solo' : '') + [F.box.l, F.box.r, F.box.t, F.box.b, F.menu?.t || 0].map((v) => v.toFixed(2)).join();
    if (cache && cache.I === I && cache.key === key) return cache.out;
    const ph = hull(P), eh = hull(E), all = [...ph, ...eh], aspect = D.aspect;
    let out = I;
    if (F.solo) out = soloPose(B, I, E, eh, F.box, aspect);
    else if (F.menu) {
      // Only move when a fighter actually slips behind the menu.
      const hidden = [ph, eh].some((pts) => { const b = bounds(I.pos, I.look, I.fov, aspect, pts); return b.x1 > F.menu.l + 0.01 && b.y1 > F.menu.t + 0.01; });
      if (hidden) {
        const box = { ...F.box };
        if (!F.sub) {
          // Beside the short command menu the foe may stay above it; nudge just far enough.
          const eb = bounds(I.pos, I.look, I.fov, aspect, eh), lift = eb.y1 - (F.menu.t - 0.02);
          if (lift < 0.06 && eb.y0 - lift > F.box.t - 0.04) out = { ...I, look: pan(I.pos, I.look, I.fov, aspect, 0, -lift) };
          else out = { ...I, ...refit(B.arena, I, all, box, aspect, { ...F, pivot: I.pivot }) };
        } else out = { ...I, ...refit(B.arena, I, all, box, aspect, { ...F, pivot: I.pivot }) };
      }
    } else out = portraitPose(B, I, P, E, ph, eh, F, aspect);
    cache = { I, key, out };
    return out;
  };
}

// ---------- level up ----------
function watchBeat(B, D) {
  const base = D.beat.bind(D);
  D.beat = (A, O, o = {}) => {
    // status.js frames the level-up beat off center to leave room for its card.
    if (o.sx !== 0.42 || o.sy !== 0.53 || !A?.c) return base(A, O, o);
    if (portrait()) return base(A, O, { ...o, sx: 0.5, sy: 0.4, fill: o.fill * 0.72 });
    if (shortLandscape()) return base(A, O, { ...o, sx: 0.36, sy: 0.55, fill: o.fill * 0.85 });
    return base(A, O, o);
  };
}

// ---------- ceremonies ----------
const heightOf = (h) => h.height || 1.62 * (h.look?.scale || 1);

function watchPaths(B, D) {
  const base = D.path.bind(D);
  D.path = (kind, dur, fn, o = {}) => {
    const who = D.featured;
    if (kind !== 'trainer' || !who || !portrait()) return base(kind, dur, fn, o);
    const card = [...B.hud.querySelectorAll('.bcer:not(.out)')].pop();
    const H = heightOf(who), at = V(), Hh = innerHeight;
    let frame = null;
    if (card?.matches('.leader, .last')) {
      const inner = card.firstElementChild, edge = (card.offsetTop + inner.offsetTop) / Hh;
      frame = { sx: 0.5, sy: clamp((0.08 + edge) / 2 + 0.02, 0.3, 0.45), y: 0.52, zoom: card.matches('.last') ? 0.8 : 0.72 };
    } else if (card?.matches('.clash')) {
      const a = card.querySelector('.clash-a'), b = card.querySelector('.clash-b');
      const t = (b.offsetTop + b.offsetHeight) / Hh, bt = a.offsetTop / Hh;
      frame = { sx: 0.4, sy: (t + bt) / 2, y: 0.5, zoom: 0.8 };
    } else if (!card && who === B.humans[0] && B.hud.classList.contains('faceoff')) return base(kind, dur, awardPath(B, fn), o);
    if (!frame) return base(kind, dur, fn, o);
    return base(kind, dur, (k, p, l, u) => {
      const fov = fn(k, p, l, u) * frame.zoom;
      at.copy(who.obj.position); at.y += H * frame.y;
      aim(p, at, frame.sx, frame.sy, fov, D.aspect, l);
      return fov;
    }, o);
  };
}

// The badge shot sizes itself for the raw lens and then widens it again, which leaves the group tiny on tall screens.
function awardPath(B, fn) {
  const me = B.humans[0], P = B.P, e = P?.c.obj.visible ? extents(P) : null;
  const at = V(0, 1.75, 1.5), fov = 52, tv = tanOf(fov), aspect = B.camera.aspect;
  if (e) {
    // Tuck the pair in behind the badge.
    me.obj.position.x = -0.95; me.obj.position.z = -0.3;
    P.c.obj.position.x = 0.55 + Math.min(e.w, 2.4) * 0.6;
  }
  const left = me.obj.position.x - 0.5, right = e ? P.c.obj.position.x + Math.min(e.w, 2.2) * 0.85 : 1.2;
  const top = Math.max(2.5, e ? e.hi + 0.2 : 0), cx = (left + right) / 2;
  const span = Math.max(top / 0.42, (right - left) / 0.94 / aspect), endD = span / (2 * tv) - 1.2;
  const goal = V(cx, top * 0.5, at.z), seg = (u, a, b) => clamp((u - a) / (b - a), 0, 1);
  return (k, p, l, u = k) => {
    fn(k, p, l, u);
    const pull = ease.io(seg(u, 0.3, 0.75)), a = lerp(0.35, 0, ease.out(u)), d = lerp(4.4 * 0.75, endD, pull);
    p.set(at.x + Math.sin(a) * d + cx * pull, lerp(1.5, 1.7, pull), at.z + Math.cos(a) * d);
    goal.set(cx * pull, lerp(at.y - 0.2, top * 0.5, pull), at.z);
    const f = contain(B.arena, p, goal, fov);
    aim(p, goal, 0.5, lerp(0.45, 0.42, pull), f, aspect, l);
    return f;
  };
}

/** After a faint the camera lingers on empty ground; turn it to the foe while the next pick is made. */
export function showFoe(B) {
  if (B.director?.touchWatched && B.P && B.E && B.kind !== 'idle') B.shot('idle', B.P, B.E, false);
}

export function watchCamera(B) {
  const D = B.director;
  if (!D?.hd || D.touchWatched) return;
  D.touchWatched = true;
  watchIdle(B, D); watchBeat(B, D); watchPaths(B, D);
}

// In portrait the evolution card sits above the new form; ease the subject down once it appears.
export function watchEvolution(G, ui) {
  const view = G.view; if (!view?.update) return;
  const base = view.update.bind(view), card = ui.querySelector('.evo-card');
  let k = 0;
  view.update = (dt) => {
    base(dt);
    const cam = G.camera;
    k = card?.classList.contains('on') && portrait() ? Math.min(1, k + dt / 1.2) : 0;
    if (k > 0) { cam.rotateX(Math.atan(0.07 * 2 * tanOf(cam.fov)) * ease.io(k)); cam.updateMatrixWorld(); }
  };
}
