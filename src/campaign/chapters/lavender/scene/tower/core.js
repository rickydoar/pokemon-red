import * as THREE from 'three';
import { G } from '../../../../../state.js';
import { rng, clamp, damp, smooth } from '../../../../../core.js';
import { QUALITY } from '../../../../../hd/shared.js';
import { Kit } from '../../../../../hd/town/kit.js';
import { LightBake } from '../../../../../hd/cave/light.js';
import { chunk } from '../../../../../hd/cave/geo.js';
import { BayKit, propMat, floorMat } from './mat.js';
import { abyss, Sprites, Shafts, glowSprites, smokeSprites, count, K_HALO, K_FLAME, K_MOTE, K_WISP, K_STAR } from './fx.js';

// Collects the geometry, light and effects of one tower floor and runs them.

export const Q = QUALITY.k;
export const LOW = !!QUALITY.low || Q < 0.6;
export const seg = (n, min = 5) => Math.max(min, Math.round(n * clamp(Q, 0.6, 1.2)));

const rectOf = (s) => { const [x, z, hw, hd] = s.rect; return [x - hw, z - hd, x + hw, z + hd]; };

/** Rectilinear union of rectangles: inside cells and the merged outline. */
export function plan(rects, holes = []) {
  const all = [...rects, ...holes], uniq = (v) => [...new Set(v.map((a) => +a.toFixed(3)))].sort((a, b) => a - b);
  const xs = uniq(all.flatMap((r) => [r[0], r[2]])), zs = uniq(all.flatMap((r) => [r[1], r[3]]));
  const inR = (r, x, z) => x > r[0] && x < r[2] && z > r[1] && z < r[3];
  const inside = (x, z) => rects.some((r) => inR(r, x, z));
  const nx = xs.length - 1, nz = zs.length - 1, cell = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) cell.push(inside((xs[i] + xs[i + 1]) / 2, (zs[j] + zs[j + 1]) / 2));
  const at = (i, j) => i >= 0 && j >= 0 && i < nx && j < nz && cell[j * nx + i];
  const floor = [];
  for (let j = 0; j < nz; j++) {
    let s = -1;
    for (let i = 0; i <= nx; i++) {
      const on = i < nx && at(i, j) && !holes.some((h) => inR(h, (xs[i] + xs[i + 1]) / 2, (zs[j] + zs[j + 1]) / 2));
      if (on && s < 0) s = i;
      if (!on && s >= 0) { floor.push([xs[s], zs[j], xs[i], zs[j + 1]]); s = -1; }
    }
  }
  // edges: { x, z, dx, dz, len, nx, nz } with n pointing inward
  const edges = [];
  const scan = (n1, n2, get, emit) => {
    for (let j = 0; j <= n2; j++) for (const sg of [1, -1]) {
      let s = -1;
      for (let i = 0; i <= n1; i++) {
        const on = i < n1 && (sg > 0 ? get(i, j) && !get(i, j - 1) : get(i, j - 1) && !get(i, j));
        if (on && s < 0) s = i;
        if (!on && s >= 0) { emit(s, i, j, sg); s = -1; }
      }
    }
  };
  scan(nx, nz, at, (a, b, j, sg) => edges.push({ x: xs[a], z: zs[j], dx: 1, dz: 0, len: xs[b] - xs[a], nx: 0, nz: sg }));
  scan(nz, nx, (i, j) => at(j, i), (a, b, i, sg) => edges.push({ x: xs[i], z: zs[a], dx: 0, dz: 1, len: zs[b] - zs[a], nx: sg, nz: 0 }));
  return { floor, edges, inside, rects };
}

export class Tower {
  constructor(ctx, T, o) {
    const { A, D } = ctx;
    Object.assign(this, { A, D, o, S: A.scene, R: rng(o.seed || 7) });
    this.rooms = D.ground.filter((s) => s.rect && !s.cut).map(rectOf);
    this.graves = D.ground.filter((s) => s.rect && s.cut).map(rectOf);
    this.recess = []; this.holes = [];
    this.K = new Kit(o.seed + 1); // solid props that cast shadows
    this.F = new Kit(o.seed + 2); // small and flat dressing, no shadows
    this.W = new BayKit(o.seed + 3); // walls and whatever hangs on them
    this.glow = new Sprites(); this.smoke = new Sprites(); this.shafts = new Shafts();
    this.bays = [{ x: 0, z: 0, nx: 0, nz: 0, k: 0, fixed: true }];
    this.ups = []; this.events = {}; this.arrivals = []; this.movers = []; this.beamL = [];
    this.cur = this.K; this.bay = 0;
    const [x0, z0, x1, z1] = D.box, m = 8;
    this.box = [x0 - m, z0 - m, x1 + m, z1 + m];
    this.bake = new LightBake({ x0: this.box[0], y0: -3, z0: this.box[1], w: this.box[2] - this.box[0], h: 11, d: this.box[3] - this.box[1], s: LOW ? 1.25 : 1 });
    this.moon = []; this.paths = []; this.inlays = []; this.grime = [];
    this.keep = [...Object.values(T.spots).map((p) => [p[0], p[1], 1.6]), ...D.spots];
    this.U = {
      uCvFollow: { value: new THREE.Vector4(0, 3, 0, 9) }, uCvFollowC: { value: new THREE.Color().setRGB(...(o.follow || [0.16, 0.14, 0.22])) },
      uCvKey: { value: o.key ?? 0.7 }, uTwCut: { value: new THREE.Vector4() }, uTwDyn: { value: new THREE.Vector4(0, 0, 0, 1) },
      uTwDynC: { value: new THREE.Color(0, 0, 0) }, uTwMood: { value: new THREE.Vector4(1, 1, 1, 0) },
      uTwMap: { value: new THREE.Vector4(this.box[0], this.box[1], 1 / (this.box[2] - this.box[0]), 1 / (this.box[3] - this.box[1])) },
    };
    this.snap = true;
  }
  r(a = 0, b = 1) { return a + (b - a) * this.R(); }
  pick(a) { return a[Math.floor(this.R() * a.length)]; }
  chance(p) { return this.R() < p; }

  /** True when (x,z) is clear of every anchor by r. */
  clear(x, z, r = 0) { return !this.keep.some(([a, b, q]) => Math.hypot(a - x, b - z) < q + r); }

  // ---------- light and effects, in the current kit's frame ----------
  w(x, y, z) { return this.cur.world(x, y, z); }
  lightAt(x, y, z, col, power, r) { return this.bake.add(x, y, z, col, power, r); }
  light(x, y, z, col, power, r) { const p = this.w(x, y, z); return this.bake.add(p.x, Math.max(p.y, 0.6), p.z, col, power, r); }
  halo(x, y, z, r, col, k = 0.3, flicker = 0) { const p = this.w(x, y, z); this.glow.add(K_HALO, p.x, p.y, p.z, r, col, k, [flicker, 0, 0, 0], this.bay); }
  /** The context the cave's Team Rocket props expect. */
  caveCtx() {
    return { K: this.K, A: this.A, beamL: this.beamL, refl: [], lightAt: (...a) => this.lightAt(...a),
      halo: (x, y, z, r, col, k, o = {}) => this.glow.add(K_HALO, x, y, z, r, col, k, [o.flicker || 0, o.blink !== undefined ? o.blink + 0.01 : 0, 0, 0]) };
  }
  flame(x, y, z, s = 0.06, col = this.o.flame || 0xffa040, k = 2.6) { const p = this.w(x, y, z); this.glow.add(K_FLAME, p.x, p.y, p.z, s, col, k, [1.9, 0, 0, 0], this.bay); }
  mote(x, y, z, col, o = {}) {
    const p = this.w(x, y, z);
    this.glow.add(o.star ? K_STAR : K_MOTE, p.x, p.y, p.z, o.s ?? this.r(0.04, 0.08), col, o.k ?? 2.4, [o.rise ?? 2.5, o.drift ?? 0.6, o.sp ?? this.r(0.6, 1.5), 0], this.bay);
  }
  motes(x, y, z, rx, ry, rz, n, col, o) { for (let i = 0, m = count(n); i < m; i++) this.mote(x + this.r(-rx, rx), y + this.r(-ry, ry), z + this.r(-rz, rz), col, o); }
  wisp(x, y, z, col = this.o.wisp || 0x9a80ff, o = {}) {
    const s = this.R() * 0.99, e = [o.rx ?? 2.5, o.rz ?? 1.5, o.sp ?? this.r(0.25, 0.45), 0], n = LOW ? 7 : 13;
    for (let i = 0; i < n; i++) this.glow.add(K_WISP, x, y, z, (o.s ?? 0.34) * (i ? 0.85 : 1.3), col, o.k ?? 1.4, [e[0], e[1], e[2], i], 0, s);
  }
  mist(x, y, z, r, col = this.o.mist || 0x8a78c8, a = 0.3, o = {}) {
    const d = o.d ?? 2.5, an = o.a ?? 0.4;
    this.smoke.add(0, x, y, z, r, col, o.k ?? 0.75, [Math.cos(an) * d, Math.sin(an) * d, a, o.tilt ?? 0.35]);
  }
  incense(x, y, z, o = {}) {
    const p = this.w(x, y, z), n = count(o.n ?? 7);
    for (let i = 0; i < n; i++) this.smoke.add(1, p.x, p.y, p.z, o.s ?? 0.16, o.col ?? 0xd8d0f0, 0.55, [o.rise ?? 1.8, i / n, o.a ?? 0.32, o.sway ?? 0.35]);
  }

  // ---------- frames ----------
  /** Builds with kit `K` in a local frame; effects follow the same frame. */
  at(x, y, z, ry, fn, K = this.cur, s = 1) {
    const prev = this.cur; this.cur = K; K.push(x, y, z, ry, 0, 0, s); fn(K); K.pop(); this.cur = prev;
  }
  use(K, fn) { const prev = this.cur; this.cur = K; fn(K); this.cur = prev; }

  /** A separately animated prop. */
  mover(x, y, z, build, update) {
    const K = new Kit(this.movers.length + 90); this.use(K, () => build(K));
    const m = new THREE.Mesh(K.geometry()); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
    this.S.add(m); this.movers.push(m); if (update) this.ups.push((dt, t) => update(m, dt, t));
    return m;
  }
  add(o) { this.S.add(o); return o; }

  /** Plays a one-shot effect object (with userData.t) over `dur` seconds. */
  play(o, dur, delay = 0) {
    let f = (this.flashes ||= []).find((q) => q.o === o);
    if (!f) this.flashes.push((f = { o }));
    Object.assign(f, { t: -delay, dur }); o.visible = false; o.userData.t.value = 0;
  }

  // ---------- maps ----------
  canvas(px) {
    const [x0, z0, x1, z1] = this.box, c = document.createElement('canvas');
    c.width = Math.ceil((x1 - x0) * px); c.height = Math.ceil((z1 - z0) * px);
    const g = c.getContext('2d', { willReadFrequently: true }); g.setTransform(px, 0, 0, px, -x0 * px, -z0 * px);
    return { c, g };
  }
  bakeMoon() {
    const px = LOW ? 6 : 10, { c, g } = this.canvas(px);
    g.fillStyle = '#000'; g.fillRect(...this.boxXYWH());
    g.globalCompositeOperation = 'lighter';
    for (const m of this.moon) {
      const col = new THREE.Color(m.col).multiplyScalar(m.k);
      const css = (k) => `rgb(${[col.r, col.g, col.b].map((v) => Math.round(Math.sqrt(clamp((v * k) / 3.2, 0, 1)) * 255)).join(',')})`;
      m.draw(g, css);
    }
    const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
    return t;
  }
  boxXYWH() { const [x0, z0, x1, z1] = this.box; return [x0, z0, x1 - x0, z1 - z0]; }

  bakeCtl() {
    const px = 4, [x0, z0, x1, z1] = this.box, w = Math.ceil((x1 - x0) * px), h = Math.ceil((z1 - z0) * px);
    const layer = (fn) => { const { c, g } = this.canvas(px); g.fillStyle = '#000'; g.fillRect(...this.boxXYWH()); fn(g); return g.getImageData(0, 0, c.width, c.height).data; };
    const pathL = layer((g) => {
      g.lineCap = g.lineJoin = 'round';
      for (const { pts, w: pw } of this.paths) for (let i = 4; i >= 0; i--) {
        g.strokeStyle = `rgba(255,255,255,${0.3})`; g.lineWidth = pw * (0.7 + i * 0.22);
        g.beginPath(); pts.forEach(([x, z], k) => (k ? g.lineTo(x, z) : g.moveTo(x, z))); g.stroke();
      }
    });
    const inL = layer((g) => { g.fillStyle = '#fff'; g.strokeStyle = '#fff'; for (const f of this.inlays) f(g); });
    const data = new Uint8Array(w * h * 4), walk = this.D.walk, rooms = this.plan.rects;
    const roomD = (x, z) => { let b = 1e9; for (const r of rooms) { const dx = Math.max(r[0] - x, x - r[2]), dz = Math.max(r[1] - z, z - r[3]); b = Math.min(b, Math.max(dx, dz)); } return b; };
    // distance inside the union, approximated on a coarse grid
    const cs = 2, cw = Math.ceil(w / cs) + 1, ch = Math.ceil(h / cs) + 1, E = new Float32Array(cw * ch), Gd = new Float32Array(cw * ch);
    const edgeD = (x, z) => {
      let b = 6;
      for (const e of this.plan.edges) {
        const t = clamp((x - e.x) * e.dx + (z - e.z) * e.dz, 0, e.len);
        b = Math.min(b, Math.hypot(x - e.x - e.dx * t, z - e.z - e.dz * t));
      }
      return roomD(x, z) > 0 ? 0 : b;
    };
    for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) { const x = x0 + (i * cs) / px, z = z0 + (j * cs) / px; E[j * cw + i] = edgeD(x, z); Gd[j * cw + i] = -walk.d(x, z, 6); }
    const smp = (A, i, j) => { const a = i >> 1, b = j >> 1, u = (i & 1) * 0.5, v = (j & 1) * 0.5, k = b * cw + a; return (A[k] * (1 - u) + A[k + 1] * u) * (1 - v) + (A[k + cw] * (1 - u) + A[k + cw + 1] * u) * v; };
    const gm = this.o.grime ?? 0.3;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const k = (j * w + i) * 4, e = smp(E, i, j), d = smp(Gd, i, j), x = x0 + i / px, z = z0 + j / px;
      let gr = gm * (0.35 + 0.9 * (1 - smooth(0, 3, Math.min(e, d + 0.4))));
      for (const [gx, gz, gr0, gk] of this.grime) { const q = Math.hypot(x - gx, z - gz) / gr0; if (q < 1) gr += gk * (1 - q * q); }
      data[k] = 255 * smooth(-0.3, 1.8, Math.min(e, d + 0.5));
      data[k + 1] = pathL[k]; data[k + 2] = 255 * clamp(gr, 0, 1); data[k + 3] = inL[k];
    }
    const t = new THREE.DataTexture(data, w, h); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
    return t;
  }

  // ---------- assembly ----------
  finish() {
    const { U, S, A } = this;
    Object.assign(U, this.bake.bake());
    const nb = this.bays.length, bd = new Uint8Array(nb * 4), bt = new THREE.DataTexture(bd, nb, 1); bt.needsUpdate = true;
    U.uBays = { value: bt }; U.uMoon = { value: this.bakeMoon() }; U.uCtl = { value: this.bakeCtl() };

    // floor
    const P = [], I = [];
    for (const [x0, z0, x1, z1] of this.plan.floor) { const b = P.length / 3; P.push(x0, 0, z0, x0, 0, z1, x1, 0, z1, x1, 0, z0); I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    fg.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); fg.setIndex(I);
    const fm = new THREE.Mesh(fg, floorMat(U, this.o.floor)); fm.receiveShadow = true; S.add(fm);

    const prop = propMat(U), wall = propMat(U, true);
    const put = (g, m, cast) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; o.matrixAutoUpdate = false; S.add(o); return o; };
    if (this.K.n) for (const g of chunk(this.K.geometry(), 26)) put(g, prop, true);
    if (this.F.n) for (const g of chunk(this.F.geometry(), 26)) put(g, prop, false);
    if (this.W.n) put(this.W.geometry(), wall, false);
    for (const m of this.movers) m.material = prop;
    this.K.release(); this.F.release(); this.K = this.F = this.W = this.cur = null;

    for (const b of this.beamL) this.shaftFromBeam(b);
    S.add(abyss(this.box, this.o.abyss || 0x2a2050));
    if (this.shafts.n) S.add(this.shafts.mesh(U));
    if (this.smoke.n) S.add(smokeSprites(U, this.smoke));
    if (this.glow.n) S.add(glowSprites(U, this.glow));
    // keeps standard-material pickups readable; toon surfaces ignore it
    S.add(new THREE.HemisphereLight(0xc8c0ff, 0x504868, 1.4));

    A.arrive = () => { this.snap = true; for (const f of this.flashes || []) { f.o.visible = false; f.t = f.dur; } for (const f of this.arrivals) f(); };
    A.onEvent = (name, arg) => this.events[name]?.(arg);
    const dir = new THREE.Vector3();
    A.updaters.push((dt, t, cam) => {
      const P0 = G.player; if (!P0) return;
      U.uCvFollow.value.set(P0.x, 3.2, P0.z, 9);
      if (cam) {
        const free = !!G.freeCam, L = G.cam?.look;
        U.uTwCut.value.set(L ? L.x : P0.x, 1.1, L ? L.z : P0.z, free ? 0 : 1);
        cam.getWorldDirection(dir);
        this.cutWalls(cam.position, dir, P0, dt);
        let ch = false;
        for (let i = 1; i < nb; i++) { const v = Math.round(this.bays[i].k * 255); if (bd[i * 4] !== v) { bd[i * 4] = v; ch = true; } }
        if (ch) bt.needsUpdate = true;
      }
      for (const f of this.flashes || []) {
        if (f.t >= f.dur) continue;
        f.t += dt; f.o.visible = f.t >= 0 && f.t < f.dur; f.o.userData.t.value = clamp(f.t / f.dur, 0, 1);
      }
      for (const u of this.ups) u(dt, t, cam, P0);
      this.snap = false;
    });
  }

  shaftFromBeam(b) {
    const d = [b.b[0] - b.a[0], b.b[1] - b.a[1], b.b[2] - b.a[2]], l = Math.hypot(d[0], d[2]) || 1, sx = (-d[2] / l) * 0.5, sz = (d[0] / l) * 0.5;
    this.shafts.add([b.a[0] - sx, b.a[1] - 0.4, b.a[2] - sz], [b.a[0] + sx, b.a[1] - 0.4, b.a[2] + sz], [0, 0.8, 0], d, b.col, b.k * 0.8);
  }

  /** Lowers every wall bay that stands between the camera and the floor around the player. */
  cutWalls(c, dir, P, dt) {
    let fx = c.x - P.x, fz = c.z - P.z; const fl = Math.hypot(fx, fz);
    if (fl < 0.5 || G.freeCam) { fx = -dir.x; fz = -dir.z; const l = Math.hypot(fx, fz) || 1; fx /= l; fz /= l; } else { fx /= fl; fz /= fl; }
    // focus: the player, or where a free camera looks
    let ox = P.x, oz = P.z;
    if (G.freeCam && dir.y < -0.05) { const t = Math.min(30, c.y / -dir.y); ox = c.x + dir.x * t; oz = c.z + dir.z * t; }
    const reach = Math.hypot(c.x - ox, c.z - oz), slope = Math.max(0.25, (c.y - 1) / Math.max(reach, 1));
    for (let i = 1; i < this.bays.length; i++) {
      const b = this.bays[i]; if (b.fixed) continue;
      const rx = b.x - ox, rz = b.z - oz, along = rx * fx + rz * fz, side = Math.abs(rx * fz - rz * fx);
      let back = b.nx * fx + b.nz * fz; // < 0: the camera looks at the outside of this wall
      let outside = (c.x - b.x) * b.nx + (c.z - b.z) * b.nz < 0.3;
      if (b.twoSided) { back = -Math.abs(back); outside = along > 0; }
      // how far behind this wall its shadow on the view reaches
      const hide = (b.h || 6) / slope;
      let cut = 0;
      if (back < -0.25 && outside) cut = along > -hide - 2 ? 1 : 0;
      else if (b.short && along > -1.5 && side < 9) cut = 1;
      else if (along > -0.5 && along < reach + 3 && side < 2.5 + b.hw + Math.max(0, along) * 0.35 && (outside || back < 0.35)) cut = 1;
      else if (Math.hypot(c.x - b.x, c.z - b.z) < 3 + b.hw && c.y < (b.h || 6) + 1.5) cut = 1;
      if (!cut && this.focus && Math.hypot(this.focus[0] - ox, this.focus[1] - oz) < 16) {
        // keep a second subject in view too
        const sx = c.x - this.focus[0], sz = c.z - this.focus[1], sl = Math.hypot(sx, sz) || 1, qx = b.x - this.focus[0], qz = b.z - this.focus[1];
        // nearest point of the bay to the sight line
        let hit = false;
        for (let i = -4; i <= 4 && !hit; i++) { const ex = qx + b.nz * b.hw * i * 0.22, ez = qz - b.nx * b.hw * i * 0.22, ea = (ex * sx + ez * sz) / sl; hit = ea > 0.3 && ea < sl && Math.abs(ex * sz - ez * sx) / sl < 1.5; }
        if (hit && (outside || Math.abs(b.nx * sx + b.nz * sz) / sl > 0.3)) cut = 1;
      }
      b.k = this.snap ? cut : damp(b.k, cut, cut ? 9 : 5, dt);
      if (Math.abs(b.k - cut) < 0.01) b.k = cut;
    }
  }
}
