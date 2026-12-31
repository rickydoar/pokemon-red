import { clamp, clock } from '../../core.js';
import { G } from '../../state.js';
import { MAP, mapBase, drawArrow, drawMark } from '../../hd/play/map.js';
import { drawSecretPaths, drawSecretMarks, drawSecretMark } from '../../hd/explore/maplayer.js';
import { ZONES as OLD_ZONES, BUILDINGS, CAVES, zoneAt as oldZoneAt } from '../../map.js';
import { AREAS } from '../registry.js';
import { WORLD_PORTALS } from '../route.js';
import { EXTENT, FRAME } from './layout.js';
import { regionBase } from './paint.js';
import { places, placeOf, mapPos, visited, zoneVisited, wayBetween, secretWay } from './places.js';
import { areaMap, concealed, exitsOf, isShut, blockShown, padShown, drawExit, drawBlock, drawPad, drawService, drawFound } from './area.js';
import { canvas, trace, lineDist, dot, viewCone, dotted, ball, bird, smoothLine } from './kit.js';

// The interactive canvas of the map screen. It keeps the interface of MapView in src/hd/play/map.js
// (scale, toWorld, zoneAt, zoomBy, center, clampView, travel, labels, onHover, onPick) so the touch
// gestures in src/mobile/menus-gestures.js drive it.

const SERIF = '"HD Serif", Georgia, serif', SANS = '"HD Sans", system-ui, sans-serif';
const has = (k) => !!G.S?.flags?.[k];
const cap = (t) => t[0].toUpperCase() + t.slice(1);

/** A soft veil over the parts of the region the player has not seen. */
let fogCache = null;
function fogFor(known) {
  const key = known.map((p) => p.id).join();
  if (fogCache?.key === key) return fogCache.cv;
  const k = 0.25, cv = canvas(EXTENT.w * k, EXTENT.h * k), g = cv.getContext('2d');
  g.fillStyle = 'rgba(34,44,74,.55)'; g.fillRect(0, 0, cv.width, cv.height);
  g.setTransform(k, 0, 0, k, -EXTENT.x0 * k, -EXTENT.z0 * k); g.globalCompositeOperation = 'destination-out'; g.lineCap = g.lineJoin = 'round';
  const clear = (pts, r) => {
    for (let i = 0; i < 6; i++) {
      const rr = r * (1.5 - i * 0.16); g.fillStyle = g.strokeStyle = 'rgba(0,0,0,.3)';
      if (pts.length === 1) { g.beginPath(); g.arc(pts[0][0], pts[0][1], rr, 0, 7); g.fill(); } else { g.lineWidth = rr * 2; trace(g, pts); g.stroke(); }
    }
  };
  for (const p of known) {
    clear([[p.x, p.z]], p.old ? 110 : 80);
    if (p.line?.length > 1) clear(p.line, 90);
    for (const r of p.roads) clear(r, 60);
  }
  // the country around the first chapter is familiar ground
  if (known.some((p) => p.id === 'route25')) clear([[-40, -330], [150, -330], [300, -330]], 110);
  fogCache = { key, cv };
  return cv;
}

/** A coarse mask of the ground that belongs to each zone of an area. */
const masks = new WeakMap();
function zonesOf(D, M) {
  let Z = masks.get(M); if (Z) return Z;
  const [x0, z0, x1, z1] = M.box, st = Math.max(1, Math.max(x1 - x0, z1 - z0) / 90), nx = Math.ceil((x1 - x0) / st) + 1, nz = Math.ceil((z1 - z0) / st) + 1;
  const I = new Int16Array(nx * nz).fill(-1), acc = D.zoneList.map(() => [0, 0, 0]);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + i * st, z = z0 + j * st;
    if (D.open.d(x, z, 3) > 1 && D.surfSet.d(x, z, 3) > 1 && D.deckSet.d(x, z, 3) > 1) continue;
    if (!D.land && concealed(M.A, x, z)) continue;
    const n = D.zoneList.indexOf(D.zoneAt(x, z)); I[j * nx + i] = n; acc[n][0] += x; acc[n][1] += z; acc[n][2]++;
  }
  Z = { x0, z0, st, nx, nz, I, acc, cv: {} }; masks.set(M, Z); return Z;
}
function anchorOf(D, z, M) {
  const Z = zonesOf(D, M), n = D.zoneList.indexOf(z), [sx, sz, c] = Z.acc[n];
  if (!c) { const b = z.set.box; return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; }
  const cx = sx / c, cz = sz / c; let best = [cx, cz], bd = 1e9;
  for (let k = 0; k < Z.I.length; k++) if (Z.I[k] === n) { const x = Z.x0 + (k % Z.nx) * Z.st, y = Z.z0 + Math.floor(k / Z.nx) * Z.st, d = Math.hypot(x - cx, y - cz); if (d < bd) { bd = d; best = [x, y]; } }
  return best;
}
function zoneMask(D, z, M) {
  const Z = zonesOf(D, M), n = D.zoneList.indexOf(z);
  if (!Z.cv[n]) {
    const cv = canvas(Z.nx, Z.nz), g = cv.getContext('2d'), img = g.createImageData(Z.nx, Z.nz);
    for (let k = 0; k < Z.I.length; k++) { img.data[k * 4] = 255; img.data[k * 4 + 1] = 236; img.data[k * 4 + 2] = 170; img.data[k * 4 + 3] = Z.I[k] === n ? 80 : 0; }
    g.putImageData(img, 0, 0);
    Z.cv[n] = { cv, x0: Z.x0 - Z.st / 2, z0: Z.z0 - Z.st / 2, w: Z.nx * Z.st, h: Z.nz * Z.st };
  }
  return Z.cv[n];
}

export class AtlasView {
  constructor(cv, { travel = [], fly = false, onHover, onPick } = {}) {
    Object.assign(this, { cv, g: cv.getContext('2d'), travel, fly, onHover, onPick, focus: null, hover: null, sel: null, labels: {}, boxes: [], maxZoom: 5, mode: 'region', flight: null });
    this.zoom = this.tz = 1; this.cx = this.tcx = 0; this.cz = this.tcz = 0;
    cv.view = this;
    this.base = regionBase();
    this.list = places().filter((p) => !secretWay(p));
    this.known = new Set(this.list.filter(visited));
    this.fog = fogFor([...this.known]);
    const A = G.area, P = G.player, o = G.objective;
    this.here = placeOf(A.id, P.x, P.z); this.me = mapPos(A.id, P.x, P.z);
    this.goal = o?.area && !o.free ? mapPos(o.area, o.x, o.z) : null;
    this.goalPlace = this.goal ? placeOf(o.area, o.x, o.z) : null;
    const way = this.goal && wayBetween(this.here, this.goalPlace);
    this.way = way ? smoothLine([[this.me.x, this.me.z], ...way.slice(1, -1), [this.goal.x, this.goal.z]], 10) : null;
    for (const p of this.list) this.labels[p.id] = [p.x, p.z];
    this.setMode('region');

    let drag = null, moved = 0;
    cv.addEventListener('pointerdown', (e) => { if (e.button) return; drag = [e.clientX, e.clientY]; moved = 0; try { cv.setPointerCapture(e.pointerId); } catch { /* synthetic event */ } });
    cv.addEventListener('pointermove', (e) => {
      if (drag) {
        const r = cv.getBoundingClientRect(), s = cv.width / r.width / this.scale, dx = e.clientX - drag[0], dy = e.clientY - drag[1];
        moved += Math.abs(dx) + Math.abs(dy); drag = [e.clientX, e.clientY];
        if (moved < 5) return;
        this.tcx -= dx * s; this.tcz -= dy * s; this.clampView(); this.cx = this.tcx; this.cz = this.tcz; cv.style.cursor = 'grabbing'; return;
      }
      const hit = this.pick(...this.toWorld(e));
      cv.style.cursor = hit ? 'pointer' : '';
      if (hit !== this.hover) { this.hover = hit; this.onHover?.(hit); }
    });
    cv.addEventListener('pointerup', (e) => { if (!drag) return; drag = null; cv.style.cursor = ''; if (moved < 6) { const [x, z] = this.toWorld(e); this.onPick?.(this.pick(x, z), x, z); } });
    cv.addEventListener('pointercancel', () => { drag = null; });
    cv.addEventListener('pointerleave', () => { if (this.hover) { this.hover = null; this.onHover?.(null); } });
    cv.addEventListener('wheel', (e) => { e.preventDefault(); const [x, z] = this.toWorld(e); this.zoomBy(Math.exp(-e.deltaY * 0.0015), x, z); }, { passive: false });
  }

  // ---------- modes ----------
  setMode(mode, A = G.area) {
    this.mode = mode; this.hover = null; this.boxes = [];
    if (mode === 'region') { this.frame = FRAME; this.limit = EXTENT; this.local = null; }
    else {
      this.local = this.describe(A);
      const [x0, z0, x1, z1] = this.local.box, pad = Math.max(x1 - x0, z1 - z0) * 0.1 + 2;
      this.frame = { x0: x0 - pad, z0: z0 - pad, w: x1 - x0 + pad * 2, h: z1 - z0 + pad * 2 };
      this.limit = this.local.world ? MAP : { x0: this.frame.x0 - pad, z0: this.frame.z0 - pad, w: this.frame.w + pad * 2, h: this.frame.h + pad * 2 };
    }
    this.home(); this.snap();
  }
  home() { this.tz = 1; this.tcx = this.frame.x0 + this.frame.w / 2; this.tcz = this.frame.z0 + this.frame.h / 2; this.clampView(); }
  snap() { this.zoom = this.tz; this.cx = this.tcx; this.cz = this.tcz; }

  /** What the local view shows of area A. */
  describe(A) {
    const live = A === G.area, P = G.player, items = [];
    const item = (o) => { o.local = true; items.push(o); return o; };
    if (A.id === 'world') {
      const O = live ? P : G.area.out || this.me, R = 110, box = [O.x - R * 1.3, O.z - R, O.x + R * 1.3, O.z + R];
      const near = (x, z) => x > box[0] - 40 && x < box[2] + 40 && z > box[1] - 40 && z < box[3] + 40;
      for (const zn of OLD_ZONES) { const p = placeOf('world', ...zn.pts[0]); if (near(p.x, p.z)) item({ type: 'zone', name: zn.name, sub: zn.sub, x: p.x, z: p.z, place: p, zone: p.zones[0], big: !!zn.town }); }
      for (const b of BUILDINGS) if (b.to && near(b.x, b.z)) { const p = placeOf(b.to); item({ type: 'door', kind: b.kind, name: b.kind === 'center' ? 'Pokémon Center' : p.rooms.find((r) => r.id === b.to)?.name || 'Building', x: b.x, z: b.z, place: p, to: b.to }); }
      for (const c of Object.values(CAVES)) if (near(c.x, c.z)) item({ type: 'exit', name: 'Mt. Moon', x: c.x, z: c.z, yaw: c.ry, place: placeOf('cave') });
      for (const q of Object.values(WORLD_PORTALS)) if (near(q.x, q.z)) item({ type: 'exit', name: AREAS[q.to]?.name || '', x: q.x, z: q.z, yaw: q.yaw, place: placeOf(q.to), shut: isShut(q) });
      return { A, live, world: true, box, items, place: this.here };
    }
    const M = areaMap(A), D = A.camp, place = placeOf(A.id);
    if (D) {
      if (D.zoneList.length > 1) for (const z of D.zoneList) {
        if (!z.set) continue;
        const [x, zz] = anchorOf(D, z, M), zone = place.zones.find((q) => q.id === z.id);
        item({ type: 'zone', name: D.floor ? z.sub : zone?.name || z.name, sub: D.floor ? '' : zone ? zone.sub : z.sub, x, z: zz, place, zone, big: !!z.town, set: !!zone });
      }
      for (const s of D.places) {
        if (!s.name || s.map === false || (s.line && D.trails.some((t) => t.id === s.id && t.map === false))) continue;
        const secret = s.kind === 'hidden';
        if (secret ? !has('xd_' + s.id) : concealed(A, s.at[0], s.at[1])) continue;
        item({ type: secret ? 'secret' : 'spot', name: s.name, sub: s.sub, x: s.at[0], z: s.at[1], place });
      }
      for (const q of D.pads || []) if (padShown(A, q)) item({ type: 'pad', name: 'Warp pad', sub: 'Carries you to another part of this floor.', x: q.at[0], z: q.at[1], place, dest: q.to });
      for (const b of D.blocks) if (blockShown(A, b)) item({ type: 'block', b, name: cap(b.name || { cut: 'Small tree', strength: 'Boulder' }[b.kind] || String(b.label || '').replace(/^(Inspect|Examine|Check|Look at)\s+/i, '') || 'Barrier'), sub: { cut: 'Cut clears the way.', strength: 'Strength moves it aside.' }[b.kind] || 'Something blocks the way.', x: b.x, z: b.z, place });
    }
    for (const e of exitsOf(A)) {
      const to = e.to === 'world' ? (e.p ? placeOf('world', WORLD_PORTALS[e.p.link]?.x, WORLD_PORTALS[e.p.link]?.z) : A.out ? placeOf('world', A.out.x, A.out.z) : null) : placeOf(e.to);
      const shut = e.p ? isShut(e.p) : false;
      if (e.door) item({ type: 'door', kind: e.kind, name: e.door.name || e.dest?.name || 'Building', x: e.door.x, z: e.door.z, place: to, to: e.to, shut, inner: to === place });
      else item({ type: 'exit', name: e.name || (D?.floor && e.dest?.floor ? e.dest.floor.sub : null) || (e.dest ? (to === place && e.dest.name === place.name ? place.zones.find((z) => z.area === e.to)?.name || e.dest.name : e.dest.name) : to?.name || 'Exit'), x: e.x, z: e.z, yaw: e.yaw, place: to, shut });
    }
    return { A, live, M, box: M.box, items, place };
  }

  // ---------- camera ----------
  get fit() { return Math.min(this.cv.width / this.frame.w, this.cv.height / this.frame.h); }
  get scale() { return this.fit * this.zoom; }
  toWorld(e) { const r = this.cv.getBoundingClientRect(), px = ((e.clientX - r.left) / r.width) * this.cv.width, py = ((e.clientY - r.top) / r.height) * this.cv.height; return [this.cx + (px - this.cv.width / 2) / this.scale, this.cz + (py - this.cv.height / 2) / this.scale]; }
  zoomBy(f, x = this.tcx, z = this.tcz) {
    const nz = clamp(this.tz * f, 1, this.maxZoom), k = 1 - this.tz / nz;
    this.tcx += (x - this.tcx) * k; this.tcz += (z - this.tcz) * k; this.tz = nz; this.clampView();
  }
  center(x, z, zoom = Math.max(this.tz, 2.2)) { this.tz = clamp(zoom, 1, this.maxZoom); this.tcx = x; this.tcz = z; this.clampView(); }
  /** Pans just enough to keep a point in view. */
  reveal(x, z) {
    const s = this.fit * this.tz, hw = (this.cv.width / 2 / s) * 0.7, hh = (this.cv.height / 2 / s) * 0.7;
    this.tcx = clamp(this.tcx, x - hw, x + hw); this.tcz = clamp(this.tcz, z - hh, z + hh); this.clampView();
  }
  clampView() {
    const s = this.fit * this.tz, hw = this.cv.width / 2 / s, hh = this.cv.height / 2 / s, L = this.limit, F = this.frame;
    const cl = (v, lo, hi, mid) => (lo > hi ? mid : clamp(v, lo, hi));
    // the window may wander a little past the frame, never past the painting
    const mx = F.x0 + F.w / 2, mz = F.z0 + F.h / 2, m = 0.12;
    this.tcx = cl(this.tcx, Math.max(L.x0 + hw, Math.min(mx, F.x0 - F.w * m + hw)), Math.min(L.x0 + L.w - hw, Math.max(mx, F.x0 + F.w * (1 + m) - hw)), mx);
    this.tcz = cl(this.tcz, Math.max(L.z0 + hh, Math.min(mz, F.z0 - F.h * m + hh)), Math.min(L.z0 + L.h - hh, Math.max(mz, F.z0 + F.h * (1 + m) - hh)), mz);
  }

  // ---------- picking ----------
  get unit() { return (this.u || 1) / this.scale; } // world units per interface pixel
  labelAt(x, z) {
    const s = this.scale, px = this.cv.width / 2 + (x - this.cx) * s, py = this.cv.height / 2 + (z - this.cz) * s;
    for (const b of this.boxes) if (Math.abs(px - b.x) < b.w / 2 && Math.abs(py - b.y) < b.h / 2 + 2) return b.o;
    return null;
  }
  pick(x, z) { return this.zoneAt(x, z, true) || this.labelAt(x, z) || this.zoneAt(x, z); }
  /** Called by the touch gestures with a client position. */
  tap(e) {
    const [x, z] = this.toWorld(e), k = 16 * (this.cv.width / Math.max(1, this.cv.clientWidth)) / this.scale;
    let hit = this.pick(x, z);
    for (let i = 0; !hit && i < 8; i++) hit = this.zoneAt(x + Math.cos(i * 0.785) * k, z + Math.sin(i * 0.785) * k);
    this.onPick?.(hit, x, z, true);
  }
  zoneAt(x, z, exact) {
    const u = this.unit;
    let best = null, bd = 1e9;
    if (this.local) {
      for (const o of this.local.items) {
        if (o.type === 'zone') continue;
        const d = Math.hypot(o.x - x, o.z - z) / u; if (d < 16 && d < bd) { bd = d; best = o; }
      }
      if (best || exact) return best;
      if (this.local.world) { const zn = oldZoneAt(x, z); return this.local.items.find((o) => o.place.id === zn.id && o.type === 'zone') || null; }
      const D = this.local.A.camp;
      if (D && D.zoneList.length > 1 && (D.walk.d(x, z, 6) < 4 || D.surfSet.d(x, z, 6) < 4)) { const zn = D.zoneAt(x, z); return this.local.items.find((o) => o.zone?.id === zn.id) || null; }
      return null;
    }
    for (const t of this.travel) { const d = Math.hypot(t.x - x, t.z - z) / u; if (d < 14 && d < bd) { bd = d; best = t.place; } }
    if (best) return best;
    for (const p of this.list) {
      const r = Math.max(p.kind === 'route' ? 14 : p.r * 0.9, (p.kind === 'dungeon' ? 15 : 13) * u), d = Math.hypot(p.x - x, p.z - z) / r - (p.kind === 'dungeon' ? 0.25 : 0);
      if (d < 1 && d < bd) { bd = d; best = p; }
    }
    if (best || exact) return best;
    bd = Math.max(16, 12 * u);
    for (const p of this.list) {
      if (p.line?.length > 1) { const d = lineDist(p.line, x, z) - p.old.w * 0.5; if (d < bd) { bd = d; best = p; } }
      for (const r of p.roads) { const d = lineDist(r, x, z); if (d < bd) { bd = d; best = p; } }
    }
    return best;
  }
  /** The next selectable thing in a direction, for the keyboard. */
  step(from, dx, dy) {
    let all = this.local ? this.local.items : this.list;
    if (this.local && all.length > 14) { const main = all.filter((q) => q.type !== 'pad' && q.type !== 'block'); if (main.length > 1) all = main; }
    const o = from || { x: this.tcx, z: this.tcz };
    let best = null, bs = 1e9;
    for (const p of all) {
      if (p === from) continue;
      const ox = p.x - o.x, oz = p.z - o.z, f = ox * dx + oz * dy, s = Math.abs(ox * dy + oz * dx);
      if (f <= 0.5 || s > f * 2.2) continue;
      const sc = f + s * 2.4; if (sc < bs) { bs = sc; best = p; }
    }
    return best;
  }

  // ---------- drawing ----------
  draw(dt) {
    const cv = this.cv, g = this.g, dpr = Math.min(2, devicePixelRatio || 1);
    const W = Math.max(64, Math.round(cv.clientWidth * dpr)), H = Math.max(64, Math.round(cv.clientHeight * dpr));
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; this.clampView(); this.snap(); }
    this.dt = dt;
    const e = 1 - Math.exp(-10 * dt); this.zoom += (this.tz - this.zoom) * e; this.cx += (this.tcx - this.cx) * e; this.cz += (this.tcz - this.cz) * e;
    const s = this.scale, u = (this.u = Math.max(Math.min(W, H) / 640 + 0.12 * dpr, (this.minU || 0) * dpr)), t = clock.t;
    const tx = (x) => W / 2 + (x - this.cx) * s, ty = (z) => H / 2 + (z - this.cz) * s;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'medium';
    this.boxes = [];
    const V = { g, W, H, s, u, t, tx, ty };
    if (this.local) this.drawLocal(V); else this.drawRegion(V);
    if (Math.min(W, H) > 300 * dpr) this.compass(g, W - 34 * u, H - 34 * u, 19 * u);
  }
  vignette({ g, W, H }, a = 0.45) {
    const vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.4, W / 2, H / 2, Math.max(W, H) * 0.78);
    vg.addColorStop(0, 'rgba(10,16,36,0)'); vg.addColorStop(1, `rgba(10,16,36,${a})`); g.fillStyle = vg; g.fillRect(0, 0, W, H);
  }

  drawRegion(V) {
    const { g, W, H, s, u, t, tx, ty } = V;
    g.fillStyle = '#2a6cb6'; g.fillRect(0, 0, W, H);
    g.drawImage(this.base, tx(EXTENT.x0), ty(EXTENT.z0), EXTENT.w * s, EXTENT.h * s);
    g.drawImage(this.fog, tx(EXTENT.x0), ty(EXTENT.z0), EXTENT.w * s, EXTENT.h * s);

    for (const p of [this.hover !== this.sel ? this.hover : null, this.sel]) if (p && !p.local) this.highlight(V, p, p === this.sel);
    drawSecretPaths(g, 'world', tx, ty, s, u);
    if (this.way) dotted(g, this.way, tx, ty, 2.8 * u, t);
    else if (G.area.id === 'world' && G.wp) dotted(g, G.path, tx, ty, 3 * u, t);
    this.vignette(V);
    if (this.zoom > 1.6) drawSecretMarks(g, 'world', tx, ty, 5.5 * u, u, (this.zoom - 2.4) * 3);

    // flight path preview
    const target = this.travel.find((b) => b.to === this.focus);
    if (target && !this.flight && Math.hypot(target.x - this.me.x, target.z - this.me.z) > 20) this.arc(V, this.me, target, 1);

    // markers
    const pins = new Set(this.travel.map((b) => b.place));
    for (const p of this.list) {
      const x = tx(p.x), y = ty(p.z); if (x < -40 || y < -40 || x > W + 40 || y > H + 40) continue;
      const known = this.known.has(p), on = p === this.sel || p === this.hover;
      if (pins.has(p) && p.kind === 'town') continue;
      if (p.kind === 'town') this.townPin(g, x, y, (on ? 8 : 6.5) * u, known, u);
      else if (p.kind === 'dungeon') this.cavePin(g, x, y + (p.art === 'tower' || p.art === 'silph' ? 12 * s : 4 * s), (on ? 8.5 : 7) * u, known, u);
      else if (!known || on || this.zoom > 1.8) { g.fillStyle = known ? '#fffaf0' : 'rgba(30,40,66,.8)'; g.strokeStyle = known ? '#16203a' : 'rgba(230,236,255,.85)'; g.lineWidth = 1.6 * u; g.beginPath(); g.arc(x, y, (on ? 5 : 3.6) * u, 0, 7); g.fill(); g.stroke(); }
    }
    for (const b of this.travel) {
      const x = tx(b.x), y = ty(b.z), on = this.focus === b.to, r = (on ? 10.5 : 7.5) * u;
      if (on) { const q = (t * 1.2) % 1; g.strokeStyle = `rgba(255,255,255,${1 - q})`; g.lineWidth = 2.5 * u; g.beginPath(); g.arc(x, y, r + q * 16 * u, 0, 7); g.stroke(); }
      if (this.fly) this.wings(g, x, y, r, u);
      ball(g, x, y, r, u);
    }

    // labels, most important first
    const rank = (p) => (p === this.sel ? 0 : p === this.hover ? 1 : p === this.goalPlace || p === this.here ? 2 : p.kind === 'town' ? 3 : p.kind === 'dungeon' && !p.host ? 4 : p.kind === 'route' ? 5 : 6);
    const order = [...this.list].sort((a, b) => rank(a) - rank(b));
    const taken = this.list.filter((p) => p.kind !== 'route').map((p) => ({ x: tx(p.x), y: ty(p.z), w: 14 * u, h: 14 * u, o: p }));
    const tight = (FRAME.w * s) / u < 640; // phones at rest
    for (const p of order) {
      const r = rank(p), known = this.known.has(p);
      if (r === 6 && this.zoom < 1.7) continue;
      if (tight && r > 3) continue;
      const gap = p.kind === 'town' ? Math.max(14 * u, p.r * 0.75 * s) : p.kind === 'dungeon' ? Math.max(11 * u, (p.art === 'tower' || p.art === 'silph' ? 14 : 12) * s) : 7 * u;
      const style = p.kind === 'town' ? 'town' : p.kind === 'dungeon' ? 'cave' : 'route';
      this.label(V, p, tight && r > 1 ? p.name.replace(/ (City|Town|Island|Plateau)$/, '') : p.name, tx(p.x), ty(p.z), { style, gap, side: p.lab, on: p === this.sel, hot: p === this.hover, dim: !known, force: r < 2, taken, up: p.art === 'tower' || p.art === 'silph' ? 50 * s : p.art === 'indigo' || p.art === 'cinnabar' ? 46 * s : 0 });
    }

    if (this.goal) {
      // nudge the marker aside when it would hide under the player
      const near = Math.hypot(this.goal.x - this.me.x, this.goal.z - this.me.z) * s < 14 * u && !this.flight;
      drawMark(g, tx(this.goal.x) + (near ? 13 * u : 0), ty(this.goal.z) - (near ? 13 * u : 0), 8.5 * u, t);
    }
    if (this.flight) {
      const F = this.flight; F.t = Math.min(1, F.t + this.dt / F.dur);
      const q = F.t < 0.5 ? 2 * F.t * F.t : 1 - (-2 * F.t + 2) ** 2 / 2;
      const [x, y, dx] = this.arc(V, this.me, F.to, q);
      const lift = Math.sin(q * Math.PI);
      g.fillStyle = 'rgba(10,20,40,.3)'; g.beginPath(); g.ellipse(tx(this.me.x + (F.to.x - this.me.x) * q), ty(this.me.z + (F.to.z - this.me.z) * q), 10 * u, 4 * u, 0, 0, 7); g.fill();
      bird(g, x, y, (14 + lift * 10) * u, Math.sin(t * 16), dx < 0 ? -1 : 1);
      if (F.t >= 1 && F.done) { const d = F.done; F.done = null; d(); }
    } else {
      const x = tx(this.me.x), y = ty(this.me.z), free = G.area.id === 'world';
      if (free) viewCone(g, x, y, G.cam.yaw, 46 * u);
      const q = (t * 0.7) % 1; g.strokeStyle = `rgba(255,120,100,${0.9 - q * 0.9})`; g.lineWidth = 2.5 * u; g.beginPath(); g.arc(x, y, (10 + q * 14) * u, 0, 7); g.stroke();
      drawArrow(g, x, y, free || G.area.camp?.land ? G.player.yaw : Math.PI, 11 * u);
    }
  }

  highlight({ g, s, u, t, tx, ty }, p, on) {
    g.save(); g.lineCap = g.lineJoin = 'round';
    const lines = p.line?.length > 1 ? [p.line] : p.roads;
    if (p.kind === 'route' && lines.length) {
      g.beginPath(); for (const l of lines) l.forEach((q, i) => (i ? g.lineTo(tx(q[0]), ty(q[1])) : g.moveTo(tx(q[0]), ty(q[1]))));
      g.strokeStyle = `rgba(255,236,170,${on ? 0.4 : 0.25})`; g.lineWidth = Math.max(22 * s, 12 * u); g.stroke();
      g.strokeStyle = `rgba(255,250,225,${on ? 0.95 : 0.6})`; g.lineWidth = Math.max(3 * s, 2 * u); g.stroke();
    } else {
      const r = Math.max(p.r * 1.15 * s, 16 * u);
      g.beginPath(); g.ellipse(tx(p.x), ty(p.z), r, p.id === 'cave' ? r * 1.5 : r, 0, 0, 7);
      g.fillStyle = `rgba(255,240,190,${on ? 0.2 : 0.12})`; g.fill();
      g.setLineDash([6 * u, 5 * u]); g.lineDashOffset = -t * 8 * u; g.strokeStyle = `rgba(255,240,190,${on ? 0.95 : 0.7})`; g.lineWidth = 2.2 * u; g.stroke();
    }
    g.restore();
  }
  townPin(g, x, y, r, known, u) {
    g.fillStyle = known ? '#fffaf0' : 'rgba(30,40,66,.85)'; g.strokeStyle = known ? '#16203a' : 'rgba(230,236,255,.9)'; g.lineWidth = 2 * u;
    g.beginPath(); g.roundRect(x - r, y - r, r * 2, r * 2, r * 0.4); g.fill(); g.stroke();
    g.fillStyle = known ? '#e8a020' : 'rgba(230,236,255,.7)'; g.beginPath(); g.arc(x, y, r * 0.45, 0, 7); g.fill();
  }
  cavePin(g, x, y, r, known, u) {
    g.fillStyle = known ? '#8a6ad8' : 'rgba(30,40,66,.85)'; g.strokeStyle = known ? '#fffaf0' : 'rgba(210,200,255,.9)'; g.lineWidth = 1.8 * u;
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke();
    g.fillStyle = known ? '#1c1830' : 'rgba(210,200,255,.8)';
    g.beginPath(); g.moveTo(x - r * 0.5, y + r * 0.45); g.lineTo(x - r * 0.5, y); g.arc(x, y, r * 0.5, Math.PI, 0); g.lineTo(x + r * 0.5, y + r * 0.45); g.closePath(); g.fill();
  }
  wings(g, x, y, r, u) {
    g.fillStyle = '#fffaf0'; g.strokeStyle = '#16203a'; g.lineWidth = 1.4 * u; g.lineJoin = 'round';
    for (const d of [-1, 1]) {
      const P = (a, b) => [x + d * r * a, y + r * b];
      g.beginPath(); g.moveTo(...P(0.6, -0.3)); g.quadraticCurveTo(...P(1.3, -1.2), ...P(2.4, -1.25));
      g.quadraticCurveTo(...P(2.3, -0.6), ...P(1.7, -0.45)); g.lineTo(...P(2.05, -0.35)); g.quadraticCurveTo(...P(1.9, 0.15), ...P(1.4, 0.1));
      g.lineTo(...P(1.65, 0.25)); g.quadraticCurveTo(...P(1.3, 0.65), ...P(0.6, 0.5)); g.closePath(); g.stroke(); g.fill();
    }
  }
  /** Draws the travel arc up to fraction `upto` and returns the point there. */
  arc({ g, u, t, tx, ty }, a, b, upto) {
    const x0 = tx(a.x), y0 = ty(a.z), x1 = tx(b.x), y1 = ty(b.z), d = Math.hypot(x1 - x0, y1 - y0);
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2 - d * (this.fly ? 0.35 : 0.15);
    const at = (q) => [(1 - q) ** 2 * x0 + 2 * q * (1 - q) * mx + q * q * x1, (1 - q) ** 2 * y0 + 2 * q * (1 - q) * my + q * q * y1];
    g.save(); g.lineCap = 'round'; g.beginPath();
    for (let i = 0; i <= 32; i++) { const [x, y] = at((i / 32) * upto); if (i) g.lineTo(x, y); else g.moveTo(x, y); }
    g.strokeStyle = 'rgba(16,30,60,.45)'; g.lineWidth = 5 * u; g.stroke();
    g.setLineDash([7 * u, 7 * u]); g.lineDashOffset = -t * 30 * u; g.strokeStyle = this.fly ? '#bfeaff' : '#fffaf0'; g.lineWidth = 2.6 * u; g.stroke();
    g.restore();
    const [x, y] = at(upto); return [x, y, x1 - x0];
  }

  /** Places a label beside (x, y), trying other sides when the preferred one is taken. */
  label({ g, W, H, u }, o, text, x, y, { style = 'route', gap = 8, side = 's', on, hot, dim, force, taken = [], up = 0, small } = {}) {
    if (!text || x < -80 || y < -40 || x > W + 80 || y > H + 40) return;
    const pill = style === 'town' || style === 'cave' || style === 'exit';
    const fs = (style === 'town' ? 16 : style === 'cave' ? 14 : style === 'exit' ? 11.5 : small ? 13 : 14.5) * u;
    g.font = style === 'exit' ? `700 ${Math.round(fs)}px ${SANS}` : `${style === 'town' ? '' : 'italic '}700 ${Math.round(fs)}px ${SERIF}`;
    const w = g.measureText(text).width + (pill ? (style === 'town' ? 20 : 14) * u : 6 * u), h = fs * (pill ? 1.3 : 1.05);
    const pos = { s: [x, y + gap + h / 2], n: [x, y - Math.max(gap, up) - h / 2], e: [x + gap + w / 2, y], w: [x - gap - w / 2, y], c: [x, y] };
    const hit = (cx, cy) => { for (const b of this.boxes) if (Math.abs(b.x - cx) < (b.w + w) / 2 + 2 && Math.abs(b.y - cy) < (b.h + h) / 2 + 1) return true; for (const b of taken) if (b.o !== o && Math.abs(b.x - cx) < (b.w + w) / 2 && Math.abs(b.y - cy) < (b.h + h) / 2) return true; return false; };
    const keep = force || (pill && x > 0 && x < W && y > 0 && y < H);
    const fit = (q) => (keep ? [clamp(q[0], w / 2 + 4, Math.max(w / 2 + 4, W - w / 2 - 4)), clamp(q[1], h / 2 + 4, H - h / 2 - 4)] : q);
    let at = null;
    for (const k of [side, 's', 'n', 'e', 'w']) { const q = fit(pos[k] || pos.s); if (!hit(q[0], q[1])) { at = q; break; } }
    if (!at) { if (!force) return; at = fit(pos[side] || pos.s); }
    const [cx, cy] = at;
    this.boxes.push({ x: cx, y: cy, w, h, o });
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    if (pill) {
      g.fillStyle = on ? 'rgba(251,246,234,.97)' : dim ? 'rgba(30,38,62,.72)' : style === 'cave' ? 'rgba(44,30,84,.82)' : 'rgba(14,22,44,.8)';
      g.beginPath(); g.roundRect(cx - w / 2, cy - h / 2, w, h, h / 2); g.fill();
      g.strokeStyle = hot || on ? '#fff' : dim ? 'rgba(200,210,235,.45)' : style === 'cave' ? 'rgba(190,160,255,.8)' : style === 'exit' ? 'rgba(143,224,255,.7)' : 'rgba(246,207,114,.85)';
      g.lineWidth = (hot ? 1.8 : 1.2) * u; if (dim && !on) g.setLineDash([3 * u, 2.5 * u]); g.stroke(); g.setLineDash([]);
      g.fillStyle = on ? '#16203a' : dim ? '#c4cce0' : '#fff6e0'; g.fillText(text, cx, cy + u * 0.8);
    } else {
      g.strokeStyle = style === 'secret' ? '#0f3a44' : 'rgba(12,20,40,.85)'; g.lineWidth = 3.8 * u; g.strokeText(text, cx, cy);
      g.fillStyle = on || hot ? '#ffd970' : style === 'secret' ? '#c8fff0' : dim ? '#c4cce0' : '#fffaf0'; g.fillText(text, cx, cy);
    }
  }

  drawLocal(V) {
    const { g, W, H, s, u, t, tx, ty } = V, L = this.local, A = L.A, P = G.player;
    if (L.world) { g.fillStyle = '#2c5a48'; g.fillRect(0, 0, W, H); g.drawImage(mapBase(), tx(MAP.x0), ty(MAP.z0), MAP.w * s, MAP.h * s); drawSecretPaths(g, 'world', tx, ty, s, u); }
    else { const M = L.M, B = M.back; g.fillStyle = M.bg; g.fillRect(0, 0, W, H); if (B) g.drawImage(B.cv, tx(B.x0), ty(B.z0), B.w * s, B.h * s); g.drawImage(M.cv, tx(M.x0), ty(M.z0), M.w * s, M.h * s); drawFound(g, A, tx, ty, s, u); }
    const sel = this.sel?.local ? this.sel : null, hot = this.hover?.local ? this.hover : null;
    for (const o of [hot, sel]) {
      if (!o) continue;
      g.save(); g.lineCap = g.lineJoin = 'round';
      if (o.set) {
        const Z = zoneMask(A.camp, o.zone.z, L.M);
        g.globalAlpha = o === sel ? 1 : 0.7; g.drawImage(Z.cv, tx(Z.x0), ty(Z.z0), Z.w * s, Z.h * s);
      } else {
        if (o.dest) dotted(g, [[o.x, o.z], [o.dest[0], o.dest[1]]], tx, ty, 2.5 * u, t, '#e0ccff', 'rgba(40,20,80,.6)');
        g.strokeStyle = '#fff4c8'; g.lineWidth = 2.2 * u; g.setLineDash([5 * u, 4 * u]); g.lineDashOffset = -t * 8 * u;
        g.beginPath(); g.arc(tx(o.x), ty(o.z), 15 * u, 0, 7); g.stroke();
      }
      g.restore();
    }
    if (L.live && G.wp) dotted(g, G.path, tx, ty, 3.2 * u, t);
    this.vignette(V, 0.6);
    if (!A.camp) drawSecretMarks(g, A.id, tx, ty, 6.5 * u, u, 1);

    if (L.live) {
      for (const w of G.wilds || []) if (!concealed(A, w.x, w.z)) dot(g, tx(w.x), ty(w.z), 3 * u, '#ff9a5a');
      for (const n of G.npcs || []) {
        if (concealed(A, n.x, n.z)) continue;
        const x = tx(n.x), y = ty(n.z);
        if (n.prop === 'item') { g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillStyle = '#7fe8ff'; g.strokeStyle = '#16203a'; g.lineWidth = 1.6 * u; g.strokeRect(-3 * u, -3 * u, 6 * u, 6 * u); g.fillRect(-3 * u, -3 * u, 6 * u, 6 * u); g.restore(); }
        else if ((n.trainer || n.trigger) && !has('t_' + n.id)) dot(g, x, y, 3.8 * u, '#ff4a4a');
        else if (n.h) dot(g, x, y, 2.8 * u, '#fbf6ea');
      }
    }
    const taken = [];
    if (L.live) { taken.push({ x: tx(P.x), y: ty(P.z), w: 20 * u, h: 20 * u }); if (G.wp) taken.push({ x: tx(G.wp.x), y: ty(G.wp.z), w: 16 * u, h: 16 * u }); }
    for (const o of L.items) {
      const x = tx(o.x), y = ty(o.z);
      if (o.type === 'exit') drawExit(g, x, y, o.yaw, 8 * u, o.shut);
      else if (o.type === 'door') { if (['center', 'mart', 'gym'].includes(o.kind)) drawService(g, o.kind, x, y, 7.5 * u); else if (!o.inner || o.place?.kind === 'dungeon') this.cavePin(g, x, y, 7.5 * u, true, u); else dot(g, x, y, 4 * u, '#ffe08a'); }
      else if (o.type === 'secret') drawSecretMark(g, x, y, 6.5 * u);
      else if (o.type === 'pad') drawPad(g, x, y, 5 * u);
      else if (o.type === 'block') drawBlock(g, o.b, x, y, 5 * u);
      else if (o.type === 'spot') dot(g, x, y, 3 * u, '#ffe08a');
      else continue;
      taken.push({ x, y, w: 12 * u, h: 12 * u, o });
    }
    const rank = (o) => (o === sel ? 0 : o === hot ? 1 : { zone: 2, exit: 3, door: o.inner && o.kind !== 'gym' ? 6 : 4, secret: 5, spot: 7 }[o.type] ?? 9);
    for (const o of [...L.items].sort((a, b) => rank(a) - rank(b))) {
      const r = rank(o);
      if (r === 9 || (r === 7 && this.zoom < 1.6) || (r === 6 && this.zoom < 1.4 && L.items.length > 8)) continue;
      const side = o.type === 'zone' ? 'c' : o.type === 'exit' ? (Math.abs(Math.sin(o.yaw)) > 0.7 ? (Math.sin(o.yaw) > 0 ? 'e' : 'w') : Math.cos(o.yaw) > 0 ? 's' : 'n') : 's';
      const style = o.type === 'zone' ? (o.big ? 'town' : 'route') : o.type === 'exit' ? 'exit' : o.type === 'secret' ? 'secret' : 'route';
      const dim = o.type === 'zone' && o.zone && !o.zone.old && !zoneVisited(o.place, o.zone);
      this.label(V, o, o.name, tx(o.x), ty(o.z), { style, gap: 11 * u, side, on: o === sel, hot: o === hot, dim, force: r < 2, taken, small: o.type !== 'zone' });
    }
    if (!L.live) { const q = L.items.find((o) => o.to === G.area.id); if (q) drawArrow(g, tx(q.x), ty(q.z) - 14 * u, 0, 10 * u); }
    if (L.live) {
      if (G.wp) drawMark(g, tx(G.wp.x), ty(G.wp.z), 9 * u, t);
      viewCone(g, tx(P.x), ty(P.z), G.cam.yaw, 54 * u);
      drawArrow(g, tx(P.x), ty(P.z), P.yaw, 11 * u);
    }
  }

  compass(g, x, y, r) {
    g.save(); g.translate(x, y);
    g.fillStyle = 'rgba(14,22,44,.6)'; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.strokeStyle = 'rgba(246,207,114,.8)'; g.lineWidth = r * 0.06; g.stroke();
    for (let i = 0; i < 4; i++) { g.rotate(i ? Math.PI / 2 : 0); g.fillStyle = i ? '#fbf6ea' : '#ef4b3f'; g.beginPath(); g.moveTo(0, -r * 0.85); g.lineTo(r * 0.2, 0); g.lineTo(-r * 0.2, 0); g.fill(); }
    g.restore();
  }
}
