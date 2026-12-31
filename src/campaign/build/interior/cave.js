import * as THREE from 'three';
import { clamp, lerp, smooth, damp, rng } from '../../../core.js';
import { G } from '../../../state.js';
import { QUALITY } from '../../../hd/shared.js';
import { Kit, mix, mul } from '../../../hd/town/kit.js';
import { Mesh3, chunk, n3, f3 } from '../../../hd/cave/geo.js';
import { WOOD, WOOD_D } from '../../../hd/cave/props.js';
import { LightBake } from '../../../hd/cave/light.js';
import { CaveScene } from '../../../hd/cave/scene.js';
import * as fx from '../../../hd/cave/fx.js';
import { portalLocked, portalHidden, keepClear } from './common.js';
import { CAVE_STYLES, lookOf, hexOf, tintTo } from './cave-style.js';
import { CaveField, meshGrid, meshRock, Grid } from './cave-field.js';
import { caveRockMat, cavePropMat, caveGemMat, lowerHalos, lowCap } from './cave-mat.js';
import { snowfall, groundMist, caveWater, portalGlow, floorGlow, softenBeams } from './cave-fx.js';
import { planDoors, buildDoor, buildLock, doorBatch } from './cave-doors.js';
import { dress, claims } from './cave-decor.js';

// Sculpted caves for the campaign interiors. Any floor plan in D.walk becomes a cavern of rock or ice,
// lit and dressed with the Mt. Moon toolkit. Optional `shell` fields are listed in cave-style.js;
// what `ctx.shell` offers chapter scenes is the `api` object in buildCave().

export { CAVE_STYLES };

const modeOf = (A, D, L) => {
  const pitch = A?.cam?.pitch ?? D.cam?.pitch;
  const roof = L.opt('roof');
  if (roof === true || (roof !== false && pitch !== undefined && pitch < 0.5)) return 'low';
  return D.kind === 'dungeon' || A?.dungeon ? 'high' : 'room';
};

/** createIndoorLight options for a cave. */
export function caveEnv(D, S) {
  const L = lookOf(D, S), env = { ...L.env };
  if (modeOf(null, D, L) === 'low') env.fogDensity = Math.max(env.fogDensity, 0.014);
  return env;
}

const seedOf = (s = '') => { let h = 11; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 100003; return h; };

/** Collects geometry and light with the Mt. Moon CaveScene helpers, without its sun or colliders. */
function collector(seed, box, rock, key) {
  const C = Object.create(CaveScene.prototype), none = () => {};
  Object.assign(C, {
    A: { circ: none, rect: none, addCol: none, caveD: () => 99 }, R: rng(seed), rock, waterY: -0.2,
    shell: new Mesh3(32768), forms: new Mesh3(16384), decor: new Mesh3(16384), small: new Mesh3(4096), gems: new Mesh3(8192), roofM: new Mesh3(1024),
    glow: new Mesh3(256), spill: new Mesh3(256), K: new Kit(seed + 1), G: new Kit(seed + 2),
    movers: [], extra: [], ups: [], bake: new LightBake(box), haloL: [], moteL: [], mistL: [], beamL: [], refl: [], threadL: [], groundMist: [], fallL: [], water: null,
    ground: () => 0,
    U: {
      uCvCut: { value: new THREE.Vector4(0, 0, 0, -1) }, uCvCutR: { value: 1 }, uCvFollow: { value: new THREE.Vector4(0, 3.5, 0, 10) },
      uCvFollowC: { value: new THREE.Color(0, 0, 0) }, uCvKey: { value: key }, uCvWater: { value: -99 }, uCvRing: { value: new THREE.Vector4() }, uCvGem: { value: 1 },
      uLowP: { value: new THREE.Vector4() }, uLowC: { value: new THREE.Vector4(0, 1, 8, 10) }, uLowK: { value: new THREE.Vector4(1.1, 0.3, 6, 1) },
    },
  });
  C.lightAt = (x, y, z, col, power, r, o) => C.bake.add(x, y, z, hexOf(col), power, r, o);
  return C;
}

const lightArgs = (l, F) => {
  if (Array.isArray(l)) {
    // [x, y, z, col, power, r] or [x, z, col, power, r]
    if (l.length <= 5 && (l[2] > 255 || typeof l[2] === 'string')) return [l[0], F.base.at(l[0], l[1]) + 2, l[1], l[2], l[3], l[4]];
    return l;
  }
  const x = l.x ?? l.at?.[0], z = l.z ?? l.at?.[l.at.length > 2 ? 2 : 1];
  const y = l.y ?? (l.at?.length > 2 ? l.at[1] : F.base.at(x, z) + (l.h ?? 2));
  return [x, y, z, l.col ?? l.color, l.power ?? l.intensity, l.r ?? l.reach ?? l.radius];
};

const shapesOf = (a) => (a.length === 1 && Array.isArray(a[0]) && typeof a[0][0] !== 'number' ? a[0] : a);
const linesOf = (v) => (!Array.isArray(v) || !v.length ? [] : typeof v[0]?.[0] === 'number' ? [v] : v.filter((l) => Array.isArray(l) && l.length > 1));

/**
 * Builds the cave around D.walk. With `defer`, call finish(siteObject) once the chapter has placed its props.
 */
export function buildCave(ctx, { doors = true, defer = false } = {}) {
  const { A, D } = ctx, S = ctx.S || CAVE_STYLES.cave;
  const L = lookOf(D, S), mode = modeOf(A, D, L), seed = (L.opt('seed') ?? seedOf(D.id || A.id)) + 17;
  const t0 = performance.now();
  const F = new CaveField(A, D, L, { mode, seed, q: QUALITY.k });
  const plan = doors ? planDoors(F, D, L) : [];
  F.sculpt();
  if (mode === 'low') roofField(F, L);

  const keep = claims(), manual = [], lights = [], shafts = [], queued = [], sinkers = [], ways = linesOf(L.opt('trail'));
  const reshape = (shapes, water) => { if (done || !shapes.length) return api; F.openUp(shapesOf(shapes), water); F.sculpt(); if (mode === 'low') roofField(F, L); return api; };
  let clearList = []; try { clearList = keepClear(D) || []; } catch { clearList = D.spots || []; }
  for (const [x, z, r] of clearList) keep.add(x, z, r ?? 2);
  for (const c of [...(L.opt('clear') || []), ...(Array.isArray(D.keep) ? D.keep : [])]) {
    if (Array.isArray(c)) keep.add(c[0], c[1], c[2] ?? 2); else if (c) keep.add(c.x, c.z, c.r ?? 2);
  }
  for (const b of D.blocks || []) {
    if (b.box) keep.add(b.x, b.z, Math.max(b.box[0], b.box[1]) + 0.5);
    if (Array.isArray(b.push)) keep.add(b.x + b.push[0], b.z + b.push[1], (b.r || 1.6) + 0.5);
  }
  for (const d of plan) {
    keep.add(d.p.x, d.p.z, 3.2);
    for (let t = 0; t <= d.depth + 1; t += 1.5) keep.add(d.f.wx(0, -t), d.f.wz(0, -t), d.hw + 1.6);
  }
  for (const l of L.lights) lights.push(lightArgs(l, F));

  const root = new THREE.Group(); root.name = 'cave-shell';
  let done = false, C = null;
  const later = (fn) => { if (!done) queued.push(fn); return api; };

  const api = {
    kind: L.kind, flavor: L.flavor, mode, look: L, object: root, mat: null, mats: null, doors: plan, water: null,
    /** Height of the floor or rock surface. */
    height: (x, z) => F.height(x, z),
    /** Distance outside the open cavern (negative inside), water included. */
    edge: (x, z) => F.open.at(x, z),
    /** Distance to the foot of the rock walls (negative on the open side). */
    wall: (x, z) => F.wall.at(x, z),
    /** Distance to water (negative inside). */
    wet: (x, z) => (F.hasWater ? F.wet.at(x, z) : 99),
    waterY: (x, z) => (F.hasWater ? F.level.at(x, z) : null),
    /** Ceiling height in a roofed cavern, Infinity otherwise. */
    ceil: (x, z) => (F.ceil ? F.ceil(x, z) : Infinity),
    /** Bakes a colored light into the rock. Before finish. */
    light(x, y, z, col = 0xffc890, power = 1.5, r = 8) { if (!done) lights.push([x, y, z, col, power, r]); return api; },
    /** Keeps decoration out of a disc. Before finish. */
    clear(x, z, r = 2) { keep.add(x, z, r); manual.push([x, z, r]); return api; },
    /** Opens rock beyond the floor for scenery of your own: [x, z, r] or any shape from geo.js. Before finish. */
    open(...shapes) { return reshape(shapes, false); },
    /** Decorative water outside the walkable floor, in the same shapes. Before finish. */
    pool(...shapes) { return reshape(shapes, true); },
    /** Lays the worn trail along [[x, z], ...] in place of the automatic one. Before finish. */
    trail(pts) { if (!done) ways.push(...linesOf(pts)); return api; },
    /** Lets a tall object of your own sink with the rock when it stands between camera and player. */
    sink(obj) { if (obj?.isObject3D) sinkers.push({ obj, s: obj.scale.y }); return api; },
    /** Tints the rock around a spot; `glow` adds colored light. */
    tint(x, z, r = 10, col = 0xff8040, k = 0.7, glow) { if (!done) L.tints.push({ x, z, r, col, k, glow }); return api; },
    shaft(x, z, r = 2.2, col, o) { if (!done) shafts.push([x, z, r, col ?? L.shaft, o || {}]); return api; },
    /** A glowing crystal cluster of your own. */
    crystal(x, z, size = 2, col, dir = [0, 1, 0]) { keep.add(x, z, size * 0.6); return later((C) => C.gemsAt(x, F.height(x, z) + 0.05, z, size, col ?? L.gems[0] ?? 0x60c0ff, dir)); },
    halo(x, y, z, r = 2, col = 0xffc890, k = 0.25) { return later((C) => C.halo(x, y, z, r, col, k)); },
    /** Carved, glowing rings in the floor. */
    ring(x, z, r = 6, inner = r * 0.7) { return later((C) => C.U.uCvRing.value.set(x, z, r, inner)); },
    /** Hands over the collector (forms, decor, gems, K, G, lightAt, halo, mote, mist) for custom dressing. */
    use(fn) { return later(fn); },
    finish,
  };

  function finish(site) {
    if (done) return api;
    done = true;
    const t1 = performance.now();
    const [x0, z0, x1, z1] = F.box, w = x1 - x0, d = z1 - z0;
    const yb = F.lo - 3, hb = F.hi - F.lo + (mode === 'low' ? 26 : Math.max(14, F.H0 + 10));
    const ls = Math.max(1, Math.cbrt((w * d * hb) / 260000));
    // without caveEnv the default indoor light is brighter
    const env = A.light?.env, lit = env ? (env.ambSky.r + env.ambSky.g + env.ambSky.b) / 3 + env.sunPower * 0.25 : 0.85;
    const key = L.opt('key') ?? L.key * clamp(0.85 / Math.max(lit, 0.3), 0.6, 1.4);
    C = collector(seed, { x0, y0: yb, z0, w, h: hb, d, s: ls }, L.rock, key);
    C.ground = (x, z) => F.height(x, z);
    C.U.uCvGem.value = L.gemGlow;
    // distant rock melts into whatever lies behind it
    const bg = A.scene.background?.isColor ? A.scene.background.clone() : new THREE.Color(L.bg);
    if (env && env.fogDensity > 0 && D.env?.fog !== undefined && D.env.background === undefined && A.scene.background?.isColor && D.shell?.bg === undefined) { bg.copy(env.fog); A.scene.background.copy(bg); }
    C.U.uBg = { value: bg };
    C.U.uFade = { value: mode === 'low' ? new THREE.Vector4(50, 60, 0, 0) : new THREE.Vector4(5, 16, 0.92, 0) };

    // chapter props
    const props = claims();
    for (const c of A.cols || []) if (c && Number.isFinite(c.x)) props.add(c.x, c.z, c.r || Math.hypot(c.hw || 0, c.hd || 0));
    scanProps([site, ...A.scene.children.filter((o) => o !== site && o !== root && !o.isLight)], props, F);
    const free = (x, z, r) => keep.free(x, z, r) && props.free(x, z, r) && (!ctx.free || ctx.free(x, z, r));

    const ends = Object.values(D.portals || {}).filter((p) => !p.hidden).map((p) => [p.x, p.z]);
    // with a single way in, the trail leads to the heart of the cave
    if (ends.length === 1) {
      const goal = (D.places || []).filter((p) => p.kind !== 'hidden' && !p.line).sort((a, b) => Math.hypot(b.at[0] - ends[0][0], b.at[1] - ends[0][1]) - Math.hypot(a.at[0] - ends[0][0], a.at[1] - ends[0][1]))[0];
      if (goal) ends.push(goal.at); else { const f = F.deepest(ends[0]); if (f) ends.push(f); }
    }
    if (L.trail > 0 && !L.ice) F.trails(ends, ways);

    for (const [x, y, z, col, power, r] of lights) if (Number.isFinite(x + y + z)) C.lightAt(x, y, z, col ?? 0xffc890, power ?? 1.5, r ?? 8);

    const B = doorBatch(C, true), own = [];
    plan.forEach((dr, i) => {
      if (dr.hideable) { const b = doorBatch(C, false); buildDoor(b, F, L, dr, seed + i * 31); own.push([dr, 'show', b]); }
      else buildDoor(B, F, L, dr, seed + i * 31);
    });
    for (const sh of D.deckSet?.shapes || []) if (!sh.cut && !sh.src.bare) deck(C.K, F, sh.src);
    for (const fn of queued) fn(C, api);

    const E = { free, bare: (x, z, r) => props.free(x, z, r * 0.6) && !manual.some(([a, b, q]) => Math.hypot(a - x, b - z) < q), own: claims(), q: QUALITY.k, shafts, noShaft: (x, z) => !props.free(x, z, 1) || plan.some((p) => Math.hypot(p.p.x - x, p.p.z - z) < 5) };
    dress(C, F, L, E);

    // ---------- shell ----------
    paintShell(C, F, L, E.veins);
    if (mode === 'low') buildRoof(C, F, L);

    // ---------- light ----------
    const open = F.open;
    C.bake.occlude = (ax, az, bx, bz) => {
      const len = Math.hypot(bx - ax, bz - az), n = Math.ceil(len / 1.5); let deep = 0;
      for (let i = 1; i < n; i++) { const t = i / n; if (len * (1 - t) < 2.5 || len * t < 2) continue; const e = open.near(ax + (bx - ax) * t, az + (bz - az) * t); if (e > deep) deep = e; }
      return 1 - smooth(3, 6, deep) * 0.85;
    };
    Object.assign(C.U, C.bake.bake());
    const ft = F.texture();
    C.U.uCfT = { value: ft.tex }; C.U.uCfX = { value: ft.xf };
    if (mode === 'low' || L.opt('cutaway') === false) C.U.uLowK.value.w = 0;
    if (mode === 'room') C.U.uLowK.value.set(0.7, 0.3, 6, C.U.uLowK.value.w);

    const mats = { rock: caveRockMat(C.U, L), prop: cavePropMat(C.U), gem: caveGemMat(C.U), glow: portalGlow(C.U), spill: floorGlow(C.U) };
    api.mat = mats.rock; api.mats = mats; api.uniforms = C.U;

    // ---------- assemble ----------
    const span = Math.max(w, d), cs = span > 100 ? Math.max(56, span / 2.5) : 0;
    let tris = 0;
    const add = (M, mat, name, { cast = false, recv = true, split = true, parent = root } = {}) => {
      if (!M.n || !M.ni) return;
      tris += M.ni / 3;
      const g = M.geometry();
      for (const part of split && cs ? chunk(g, cs) : [g]) {
        const m = new THREE.Mesh(part, mat); m.name = name; m.castShadow = cast && !QUALITY.low; m.receiveShadow = recv;
        m.matrixAutoUpdate = false; parent.add(m);
      }
    };
    add(C.shell, mats.rock, 'cave-rock');
    add(C.roofM, mats.rock, 'cave-roof', { recv: false });
    add(C.forms, mats.rock, 'cave-forms', { cast: true });
    merge(C.decor, C.small); add(C.decor, mats.rock, 'cave-decor', { split: span > 160 });
    mergeKit(C.K, C.G); add(C.K, mats.prop, 'cave-props', { split: false });
    add(C.gems, mats.gem, 'cave-gems', { recv: false, split: false });
    add(C.glow, mats.glow, 'cave-doors', { recv: false, split: false });
    add(C.spill, mats.spill, 'cave-spill', { recv: false, split: false });

    const group = (b) => {
      const g = new THREE.Group(); g.name = 'cave-door'; root.add(g);
      const o = { split: false, parent: g };
      add(b.rock, mats.rock, 'cave-door', o); add(b.kit, mats.prop, 'cave-door', o); add(b.gems, mats.gem, 'cave-door', o);
      add(b.glow, mats.glow, 'cave-door', o); add(b.spill, mats.spill, 'cave-door', o);
      return g;
    };
    for (const [dr, k, b] of own) dr[k] = group(b);

    if (F.hasWater) {
      const W = caveWater(C.U, F, L, C.refl);
      if (W) { root.add(W.mesh); api.water = W; A.water ||= W; tris += W.mesh.geometry.index.count / 3; }
    }
    for (const e of C.extra) { e.name = 'cave-fx'; root.add(e); }
    const falls = C.fallL;
    const fxs = (list, make) => { if (list.length) { const m = make(list); m.name ||= 'cave-fx'; root.add(m); } };
    fxs(C.beamL, (l) => (mode === 'low' ? fx.beams(C.U, l) : softenBeams(fx.beams(C.U, l))));
    fxs(C.haloL, (l) => lowerHalos(fx.halos(C.U, l)));
    fxs(C.moteL, (l) => fx.motes(C.U, l, C.R));
    fxs(C.mistL, (l) => fx.mist(C.U, l, C.R));
    fxs(C.groundMist, (l) => groundMist(C.U, l, C.R));
    fxs(C.threadL, (l) => fx.threads(C.U, l, C.R));
    if (L.snow > 0) root.add(snowfall(C.U, C.R, L.snow));
    // keeps standard-material props such as pickups from going black; toon() ignores it
    root.add(new THREE.HemisphereLight(L.ice ? 0xd8ecff : 0xd8d4f0, 0x605868, 1.2));
    A.scene.add(root);

    // ---------- per frame ----------
    const U = C.U, fol = U.uCvFollow.value, P = U.uLowP.value, Cv = U.uLowC.value, cut = U.uCvCut.value;
    U.uCvFollowC.value.setRGB(...L.follow);
    const st = D.start || { x: 0, z: 0 };
    fol.set(st.x, F.base.at(st.x, st.z) + 3.5, st.z, L.followR);
    let poll = 0, pull = 1;
    const dir = new THREE.Vector3(), look = new THREE.Vector3();
    const sync = () => {
      plan.forEach((dr, i) => {
        const hid = dr.hideable && portalHidden(dr.p);
        if (dr.show) dr.show.visible = !hid;
        const locked = !hid && portalLocked(dr.p);
        if (locked && !dr.lock) { const b = doorBatch(C, false); buildLock(b, L, dr, seed + i * 31); dr.lock = group(b); }
        if (dr.lock) dr.lock.visible = locked;
      });
    };
    sync();
    A.updaters.push((dt, t, cam) => {
      if ((poll -= dt) <= 0) { poll = 0.3; sync(); }
      const pl = G.player;
      if (G.area !== A || !pl) { P.w = 0; cut.w = -1; return; }
      const gy = A.ground ? A.ground(pl.x, pl.z) : 0;
      fol.set(pl.x, gy + 3.5, pl.z, L.followR);
      api.water?.update(pl.x, pl.z);
      cam ||= G.camera;
      if (G.freeCam || !cam || !G.cam) { P.w = 0; cut.w = -1; settle(); return; }
      if (G.cam.look) look.copy(G.cam.look); else look.set(pl.x, gy + 1.4, pl.z);
      if (mode === 'low') {
        cut.set(look.x, look.y, look.z, 1);
        dir.subVectors(cam.position, look); const len = dir.length(); if (len < 0.1) return; dir.divideScalar(len);
        let okd = len;
        for (let s = 1.2; s <= len + 0.01; s += 0.4) {
          const x = look.x + dir.x * s, y = look.y + dir.y * s, z = look.z + dir.z * s;
          if (F.wall.at(x, z) > -0.5 || y > F.ceil(x, z) - 0.6) { okd = Math.max(2.2, s - 0.5); break; }
        }
        const want = Math.min(1, okd / len);
        pull = want < pull || dt <= 0 ? want : damp(pull, want, 2.5, dt);
        if (pull < 0.999) { cam.position.copy(look).addScaledVector(dir, len * pull); cam.updateMatrixWorld(); }
        return;
      }
      // scripted shots may look somewhere else entirely
      cam.getWorldDirection(dir);
      if (dir.y < -0.25 && cam.position.y > gy + 1) look.copy(cam.position).addScaledVector(dir, (gy + 1 - cam.position.y) / dir.y);
      const away = Math.hypot(look.x - pl.x, look.z - pl.z) > 10;
      const tx = away ? look.x : pl.x, tz = away ? look.z : pl.z, ty = away ? F.base.at(tx, tz) : gy;
      const dx = cam.position.x - tx, dz = cam.position.z - tz, hd = Math.hypot(dx, dz);
      if (hd < 0.05) { P.w = 0; settle(); return; }
      P.set(tx, ty, tz, 1); Cv.set(dx / hd, dz / hd, hd, cam.position.y - ty);
      settle();
    });
    // how much of its height rock at (x, z) keeps right now
    const left = (x, z) => {
      if (P.w <= 0 || U.uLowK.value.w < 0.5) return 1;
      const cap = Math.max(lowCap(x, z, P, Cv, U.uLowK.value) + P.y - F.base.at(x, z), 0.3);
      return Math.min(1, cap / (Math.max(F.top.at(x, z), 3) + 1));
    };
    function settle() {
      for (const [m, x, z] of falls) m.visible = left(x, z) > 0.8;
      for (const s of sinkers) s.obj.scale.y = s.s * Math.max(0.15, left(s.obj.position.x, s.obj.position.z));
    }

    api.stats = { tris: Math.round(tris), meshes: root.children.length, ms: Math.round(t1 - t0 + performance.now() - t1), lights: C.bake.lights.length };
    C.shell = C.forms = C.decor = C.small = C.gems = C.roofM = C.K = C.G = C.glow = C.spill = null;
    return api;
  }

  if (!defer) finish(ctx.site?.object);
  return api;
}

function merge(a, b) {
  if (!b.n) return;
  const o = a.n;
  for (let i = 0; i < b.n; i++) { const i3 = i * 3, i4 = i * 4; a.v(b.P[i3], b.P[i3 + 1], b.P[i3 + 2], b.N[i3], b.N[i3 + 1], b.N[i3 + 2], ONE, 1, b.D[i4], b.D[i4 + 1], b.D[i4 + 2], b.D[i4 + 3]); a.C[a.n * 3 - 3] = b.C[i3]; a.C[a.n * 3 - 2] = b.C[i3 + 1]; a.C[a.n * 3 - 1] = b.C[i3 + 2]; }
  for (let i = 0; i < b.ni; i += 3) a.tri(b.I[i] + o, b.I[i + 1] + o, b.I[i + 2] + o);
}
const ONE = [1, 1, 1];
function mergeKit(a, b) {
  if (!b.n) return;
  while (a.n + b.n > a.cap) a.grow();
  for (const [k, s] of [['P', 3], ['N', 3], ['C', 3], ['T', 2], ['S', 4]]) a[k].set(b[k].subarray(0, b.n * s), a.n * s);
  for (let i = 0; i < b.ni; i += 3) a.tri(b.I[i] + a.n, b.I[i + 1] + a.n, b.I[i + 2] + a.n);
  a.n += b.n;
}

/** Marks the ground under chapter geometry so decoration stays clear of it. */
function scanProps(objs, props, F) {
  const seen = new Map(), v = new THREE.Vector3(), m = new THREE.Matrix4();
  let budget = 120000;
  const mark = (x, y, z) => {
    const i = Math.floor(x), j = Math.floor(z), k = i * 65536 + j, c = seen.get(k);
    if (c) { if (y < c[2]) c[2] = y; return; }
    seen.set(k, [i + 0.5, j + 0.5, y]);
  };
  for (const obj of objs) {
    if (!obj?.traverse) continue;
    obj.updateMatrixWorld?.(true);
    obj.traverse((o) => {
      const g = o.geometry, pos = g?.attributes?.position;
      if (!o.isMesh || !pos || budget <= 0 || o.material?.blending === THREE.AdditiveBlending) return;
      if (!g.boundingSphere) g.computeBoundingSphere();
      if (g.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis() > 150) return;
      if (o.isInstancedMesh) {
        for (let i = 0; i < Math.min(o.count, 3000); i++) { o.getMatrixAt(i, m); v.setFromMatrixPosition(m).applyMatrix4(o.matrixWorld); mark(v.x, v.y, v.z); }
        return;
      }
      const step = Math.max(1, Math.floor(pos.count / 6000));
      for (let i = 0; i < pos.count; i += step) { v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld); mark(v.x, v.y, v.z); budget--; }
      // large flat pieces have vertices only at their corners
      const idx = g.index, n = idx ? idx.count : pos.count;
      if (n < 30000) {
        const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), at = (t, out) => out.fromBufferAttribute(pos, idx ? idx.getX(t) : t).applyMatrix4(o.matrixWorld);
        for (let t = 0; t + 2 < n && budget > 0; t += 3) {
          at(t, A); at(t + 1, B); at(t + 2, C);
          const l = Math.max(A.distanceTo(B), B.distanceTo(C), C.distanceTo(A)); if (l < 2) continue;
          const q = Math.min(24, Math.ceil(l));
          for (let i = 0; i <= q; i++) for (let j = 0; j <= q - i; j++) { const a = i / q, b = j / q, c = 1 - a - b; mark(A.x * a + B.x * b + C.x * c, A.y * a + B.y * b + C.y * c, A.z * a + B.z * b + C.z * c); budget--; }
        }
      }
    });
  }
  for (const [x, z, y] of seen.values()) if (y - F.height(x, z) < 6) props.add(x, z, 0.9);
}

function paintShell(C, F, L, veins) {
  const g = F.G, { W, H, s } = g, B = F.B, low = F.mode === 'low', H0 = F.H0;
  const vg = new Grid(g.x0, g.z0, Math.ceil(W * s / 1.5) + 2, Math.ceil(H * s / 1.5) + 2, 1.5);
  for (const [x, z, r] of veins) vg.each(x - r, z - r, x + r, z + r, (k, px, pz) => { const v = 1 - Math.hypot(px - x, pz - z) / r; if (v > vg.a[k]) vg.a[k] = v; });
  const wetAt = (x, z) => (F.hasWater ? F.wet.at(x, z) : 99);
  const tinted = (c, x, z, m = 1) => {
    for (const t of L.tints) { const d = Math.hypot(x - t.x, z - t.z); if (d < t.r * 1.3) c = tintTo(c, t.col, t.k * m * (1 - smooth(t.r * 0.6, t.r * 1.3, d))); }
    return c;
  };
  const rockCol = (x, y, z, h) => {
    let c = mix(L.rock, L.rock2, clamp(f3((x + F.ox) * 0.05, y * 0.08, (z + F.oz) * 0.05 + 9) * 2.4 - 0.7, 0, 1));
    if (!L.ice) c = mix(c, L.rockTop, smooth(H0 * 0.5, H0 * 1.6, h) * 0.8);
    return L.tints.length ? tinted(c, x, z) : c;
  };
  const scan = (i0, j0, fn) => { for (let j = 0; j <= B; j += 2) for (let i = 0; i <= B; i += 2) fn((j0 + j) * W + i0 + i); };

  // ---------- ground ----------
  meshGrid(g, F.gnd.a, B, C.shell, (i0, j0) => {
    let lo = 1e9, hi = -1e9, wmin = 1e9, wmax = -1e9, carved = 0;
    scan(i0, j0, (k) => { const y = F.gnd.a[k], w = F.wall.a[k]; lo = Math.min(lo, y); hi = Math.max(hi, y); wmin = Math.min(wmin, w); wmax = Math.max(wmax, w); carved = Math.max(carved, F.carved.a[k]); });
    if (wmin > 4) return 0;
    if (carved > 0 && hi - lo > 0.3) return 1;
    if (hi - lo < 0.02) return wmax > -3 ? 2 : 4;
    return hi - lo > 1.5 ? (wmax > -1 ? 1 : 2) : 2;
  }, (x, y, z, nx, ny, nz, o) => {
    const w = F.wall.at(x, z), h = y - F.base.at(x, z), wd = wetAt(x, z), X = x + F.ox, Z = z + F.oz;
    const n1 = f3(X * 0.06, 1.7, Z * 0.06);
    const fl = smooth(0.6, 0.85, ny);
    let k = lerp(1, 0.6, smooth(-3.2, 0.8, w));
    if (h < -0.4 && wd > 1) k *= lerp(1, 0.25, smooth(-0.4, -2.5, h));
    let fc = mix(L.soil, L.soil2, clamp(n1 * 2.2 - 0.6, 0, 1)); if (L.tints.length) fc = tinted(fc, x, z, 0.6);
    const rc = fl < 1 ? rockCol(x, y, z, h) : fc;
    for (let i = 0; i < 3; i++) o[i] = lerp(rc[i], fc[i], fl) * k;
    const wide = clamp(F.wide.at(x, z), 2, 10);
    let path = 0;
    if (L.ice) {
      // reach of the snow in from the edge; the shader draws its outline
      path = clamp(wide * 0.16, 0.45, 1.5) * (0.5 + 1.1 * smooth(0.35, 0.65, f3(X * 0.11, 4.4, Z * 0.11))) * +(L.opt('drifts') ?? 1);
      if (wd < 2.5) path *= smooth(0.5, 2.5, wd);
      path = clamp(path / 3, 0, 1);
    } else if (F.trail) {
      const tw = clamp(wide * 0.28, 0.6, 1.3);
      path = (1 - smooth(tw * 0.4, tw + 1.5, F.trail.at(x, z))) * Math.min(1, L.trail * 1.15) * (wd < 1.5 ? smooth(0.5, 1.5, wd) : 1);
    }
    o[3] = fl > 0.5 ? path : 0.3; o[4] = fl; o[5] = 0;
    o[6] = F.hasWater && wd < 3 ? 1 - smooth(0.02, 0.3, y - F.level.at(x, z)) : 0;
  });

  // ---------- sculpted rock ----------
  // voxel size follows the amount of wall, to hold the triangle budget
  let band = 0; for (let k = 0; k < W * H; k += 4) if (F.wall.a[k] > -1 && F.wall.a[k] < 8) band++;
  band *= 4 * s * s;
  const vs = clamp(Math.max(F.mode === 'room' ? 0.42 : 0.55, Math.sqrt((band * (low ? 2.4 : 1.8)) / 36000)) / Math.sqrt(clamp(QUALITY.k, 0.5, 1.3)), 0.4, 1.5);
  const reach = low ? 6 : 8;
  const sdfAt = (x, y, z) => F.sdfAt(x, y, z);
  meshRock(F, C.shell, vs, reach, (x, y, z, nx, ny, nz, o) => {
    const h = y - F.base.at(x, z), wd = wetAt(x, z);
    const a1 = -sdfAt(x + nx * 0.9, y + ny * 0.9, z + nz * 0.9) / 0.9, a2 = -sdfAt(x + nx * 2.2, y + ny * 2.2, z + nz * 2.2) / 2.2;
    let k = lerp(0.5, 1.1, clamp(a1 * 0.5 + a2 * 0.6, 0, 1)) * lerp(0.7, 1.02, smooth(-0.3, 2.4, h));
    if (!low) k *= lerp(1, L.ice ? 0.95 : 0.82, smooth(0.6, 0.95, ny) * smooth(1.5, 3, h));
    const c = rockCol(x, y, z, h);
    o[0] = c[0] * k; o[1] = c[1] * k; o[2] = c[2] * k;
    o[3] = 0; o[4] = 0;
    o[5] = L.ice ? 0 : vg.at(x, z) * (1 - smooth(5, 10, h));
    o[6] = F.hasWater && !L.ice ? (1 - smooth(0, 5, wd)) * (1 - smooth(0.5, 4.5, y - F.level.at(x, z))) : 0;
  });

  // ---------- far crown ----------
  if (!low) {
    const Y = new Float32Array(W * H);
    for (let k = 0; k < W * H; k++) Y[k] = F.base.a[k] + F.crown.a[k] - 0.35 - (1 - smooth(5, reach - 1, F.wall.a[k])) * 3;
    meshGrid(g, Y, B, C.shell, (i0, j0) => { let m = -1e9; scan(i0, j0, (k) => { m = Math.max(m, F.wall.a[k]); }); return m > reach - 3 ? 4 : 0; }, (x, y, z, nx, ny, nz, o) => {
      const c = rockCol(x, y, z, y - F.base.at(x, z)), k = L.ice ? 0.95 : 0.85;
      o[0] = c[0] * k; o[1] = c[1] * k; o[2] = c[2] * k; o[3] = o[4] = o[5] = o[6] = 0;
    }, 60);
  }
}

function roofField(F, L) {
  const g = F.G, st = Math.max(1, Math.round(1.5 / g.s)), W = Math.floor((g.W - 1) / st) + 1, H = Math.floor((g.H - 1) / st) + 1;
  const R = new Grid(g.x0, g.z0, W, H, g.s * st), B = R.like();
  const fixed = L.opt('height');
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const k = j * st * g.W + i * st, q = j * W + i, x = g.x0 + i * R.s, z = g.z0 + j * R.s;
    const wd = clamp(F.wide.a[k], 2, 16), e = F.wall.a[k];
    const top = fixed ? Math.max(6, fixed * 1.8) : 6.5 + wd * 0.75;
    R.a[q] = Math.min(top, 7 + Math.max(0, -e) * 1.1) + (f3(x * 0.08 + F.ox, 3, z * 0.08) - 0.5) * 4;
    B.a[q] = F.base.a[k];
  }
  R.blur(2, 2); B.blur(2, 1);
  for (let q = 0; q < W * H; q++) R.a[q] = Math.max(6.5, R.a[q]) + B.a[q];
  F.roof = R;
  F.ceil = (x, z) => R.at(x, z) + (n3(x * 0.3, 5, z * 0.3) - 0.5) * 1.2;
}

function buildRoof(C, F, L) {
  const R = F.roof, M = C.roofM, s = Math.max(0.9, R.s * 0.75), [x0, z0, x1, z1] = F.box;
  const nx = Math.ceil((x1 - x0) / s), nz = Math.ceil((z1 - z0) / s), map = new Int32Array((nx + 1) * (nz + 1)).fill(-1), v0 = M.n, i0 = M.ni;
  const c = L.ice ? mul(L.rock, 0.8) : mul(L.rockTop, 0.85);
  const vid = (i, j) => {
    const k = j * (nx + 1) + i; if (map[k] >= 0) return map[k];
    const x = x0 + i * s, z = z0 + j * s, e = F.wall.at(x, z);
    // tuck the rim down into the walls
    const y = F.ceil(x, z) - smooth(-2.5, 3, e) * 5;
    return (map[k] = M.v(x, y, z, 0, -1, 0, c, 0.8 + n3(x * 0.2, 1, z * 0.2) * 0.3, 0.2, 0, L.ice ? -1 : 0, 0));
  };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    if (F.open.at(x0 + (i + 0.5) * s, z0 + (j + 0.5) * s) > 6.5) continue;
    const a = vid(i, j), b = vid(i + 1, j), d = vid(i + 1, j + 1), e = vid(i, j + 1);
    M.tri(a, b, d); M.tri(a, d, e);
  }
  M.smooth(v0, i0);
}

/** Plank walkway over water. */
function deck(K, F, s) {
  const at = s.rect || s.disc || s.oval || s.path?.[0]; if (!at) return;
  const y = s.y ?? F.base.at(at[0], at[1]), col = s.col || WOOD;
  const run = (x, z, ry, hw, len) => K.at(x, y, z, ry, () => {
    for (let q = -len / 2; q < len / 2; q += 0.5) { K.mat(K.vary(col, 0.1), 'wood'); K.box(K.rnd(-0.05, 0.05), -0.06, q + 0.25, hw * 2, 0.12, 0.46, { b: 0.02 }); }
    K.mat(WOOD_D, 'wood');
    for (const i of [-1, 1]) { K.box(i * (hw - 0.2), -0.22, 0, 0.2, 0.2, len); for (let q = -len / 2 + 0.2; q <= len / 2; q += Math.max(2, len / Math.ceil(len / 4))) K.cyl(i * hw, -2.5, q, 0.14, 0.13, 3.1, 7); }
  });
  if (s.rect) run(s.rect[0], s.rect[1], s.rect[4] || 0, s.rect[2], s.rect[3] * 2);
  else if (s.path) for (let i = 0; i < s.path.length - 1; i++) { const [ax, az, aw = s.w ?? 4] = s.path[i], [bx, bz] = s.path[i + 1]; run((ax + bx) / 2, (az + bz) / 2, Math.atan2(bx - ax, bz - az), aw, Math.hypot(bx - ax, bz - az) + 0.3); }
  else { const rx = at[2], rz = s.oval ? at[3] : at[2]; K.push(at[0], y, at[1], 0, 0, 0, [rx, 1, rz]); K.mat(col, 'planks'); K.cyl(0, -0.3, 0, 1, 1, 0.3, 20); K.pop(); }
}
