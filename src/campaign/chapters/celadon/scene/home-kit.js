import * as THREE from 'three';
import { envOf } from '../../../../hd/light.js';
import { QUALITY } from '../../../../hd/shared.js';
import { createRoom, HP, GROUND } from '../../../../hd/rooms/cozy/room.js';
import { F, surfaceMat, artMat } from '../../../../hd/rooms/cozy/mat.js';
import { Sprites } from '../../../../hd/rooms/cozy/fx.js';
import { Atlas } from '../../../../hd/rooms/cozy/art.js';
import { Kit, mul, mix, archPts, chamferRect } from '../../../../hd/town/kit.js';
import { wall, hole, PAL } from '../../../../hd/town/parts.js';
import { smooth, damp } from '../../../../core.js';
import { G } from '../../../../state.js';

// Shared plumbing for the Celadon Mansion and Department Store interiors.

export { HP, GROUND };
const Q = Math.max(0.5, Math.min(1.2, QUALITY.k));
export const count = (n, min = 1) => Math.max(min, Math.round(n * Q));

/** Drops the default interior light so a room kit can install its own. */
export function dropLight(A) {
  const old = A.light?.sun;
  if (old) { old.removeFromParent(); old.dispose?.(); }
  A.scene.fog = null;
}
export function adoptLight(A) {
  const sun = A.scene.children.find((o) => o.isLight && o.isSunLight) || A.scene.children.find((o) => o.isLight);
  A.light = { sun, env: envOf(A.scene) };
}

/** Local frame of a layout solid facing `ry`: width runs across the front. */
export function facing(s, ry = 0) {
  const side = Math.abs(Math.sin(ry)) > 0.7;
  return { w: (side ? s.hd : s.hw) * 2, d: (side ? s.hw : s.hd) * 2, ry };
}

/** A cozy-kit room over an irregular plan. `box` is [x0, z0, x1, z1]. */
export function cozyRoom(A, box, o) {
  dropLight(A);
  const hw = A.hw, hd = A.hd;
  A.hw = Math.max(-box[0], box[2]); A.hd = Math.max(-box[1], box[3]);
  const R = createRoom(A, o);
  if (hw === undefined) { delete A.hw; delete A.hd; } else { A.hw = hw; A.hd = hd; }
  R.U2.uRoom.value.set(200, 200, o.H ?? 4.4, 0);
  R.box = box; R.cuts = [];
  // the exterior kit follows the same frames as the interior ones
  const at = R.at;
  R.at = (x, y, z, ry, fn, rx, rz, s) => { R.O.push(x, y, z, ry, rx, rz, s); at(x, y, z, ry, fn, rx, rz, s); R.O.pop(); };
  // R.art and R.cloth close over the original atlas, so grow that one in place
  const big = new Atlas(QUALITY.low ? 2048 : 3072), A0 = R.atlas;
  Object.assign(A0, { c: big.c, S: big.S, g: big.g });
  const tile = A0.tile.bind(A0), k = QUALITY.low ? 0.7 : 1;
  A0.tile = (key, aspect, paint, px = 256) => tile(key, aspect, paint, Math.round(Math.min(px, 512) * k));
  const tex = R.atlas.texture.bind(R.atlas);
  R.atlas.texture = () => (R.tex ||= tex());
  return R;
}

/** Builds fn() without casting shadows, for small or leafy dressing. */
export function unshaded(R, fn) { const K = R.K; R.K = R.S; fn(R.S); R.K = K; }

/** Furniture standing in a layout solid, which already has its collider. */
export function dress(R, s, ry, fn, blob = 0.4) {
  const { w, d } = facing(s, ry);
  R.at(s.x, 0, s.z, ry, () => fn(w, d));
  if (blob) R.blobs.add(s.x, s.z, s.r ? s.r * 0.8 : s.hw, s.r ? s.r * 0.8 : s.hd, 0, blob);
}

/** A window anywhere on the plan. (x, z) is on the wall face, ry turns its inside toward the room. */
function addWin(R, x, z, ry, y, w, h, opt = {}) {
  const W = { side: 'x', lx: 0, y0: y, w, h, x, y: y + h / 2, z, ry, tx: Math.cos(ry), tz: -Math.sin(ry), hw: w / 2, hh: h / 2, beam: 1, arch: 0, round: false, panes: [2, 2], ...opt };
  R.wins.push(W); return W;
}

/**
 * Everything built inside fn() becomes a separate piece that sinks out of the way
 * while test(x, z) holds for the player's position.
 */
export function cutaway(R, base, test, fn) {
  const kits = [R.K, R.S, R.T], marks = kits.map((k) => [k.n, k.ni]), s0 = R.sprites.list.length;
  fn();
  const parts = kits.map((k, i) => {
    const [n0, i0] = marks[i]; if (k.ni === i0) return null;
    const g = slice(k, n0, i0, base); k.n = n0; k.ni = i0; return g;
  });
  const sp = new Sprites(3); sp.list = R.sprites.list.splice(s0);
  R.cuts.push({ base, test, parts, sp });
}
function slice(k, n0, i0, base) {
  const c = new Kit(1), n = k.n - n0;
  while (c.cap < n) c.grow();
  for (const [b, s] of [['P', 3], ['N', 3], ['C', 3], ['T', 2], ['S', 4]]) c[b].set(k[b].subarray(n0 * s, k.n * s));
  for (let i = 0; i < n; i++) c.P[i * 3 + 1] -= base;
  c.I = new Uint32Array(k.ni - i0); for (let i = 0; i < c.I.length; i++) c.I[i] = k.I[i0 + i] - n0;
  c.n = n; c.ni = c.I.length;
  return c.geometry();
}

/** Builds the meshes of a cozy room. */
export function finishRoom(R, cam) {
  const A = R.A, [x0, z0, x1, z1] = R.box;
  // the cozy kit leaves its cloth layer unbuilt
  if (R.C.n) { const m = new THREE.Mesh(R.C.geometry(), surfaceMat(R.U2, { cloth: true })); m.receiveShadow = true; R.add(m); }
  R.finish();
  A.cam = { ...cam };
  const bl = R.group.children.find((o) => o.isDirectionalLight);
  if (bl) {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, ext = Math.hypot(x1 - x0, z1 - z0) / 2 + 1;
    bl.target.position.set(cx, 0, cz); bl.position.copy(R.U2.uBeamDir.value).multiplyScalar(30).add(bl.target.position);
    Object.assign(bl.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext, near: 2, far: 70 }); bl.shadow.camera.updateProjectionMatrix();
  }
  if (!R.cuts.length) return;
  const art = R.T.n ? R.group.children.find((o) => o.material?.map === R.tex)?.material : artMat(R.U2, R.atlas.texture());
  for (const c of R.cuts) {
    const g = new THREE.Group(); g.position.y = c.base; R.add(g);
    c.parts.forEach((geo, i) => { if (!geo) return; const m = new THREE.Mesh(geo, i === 2 ? art : R.mat); m.receiveShadow = true; g.add(m); });
    const sp = c.sp.build(R.U2); if (sp) R.add(sp);
    let k = 1, lx = 1e9, lz = 1e9;
    R.anim((dt) => {
      const P = G.player; if (!P) return;
      const want = c.test(P.x, P.z) ? 0 : 1;
      k = Math.hypot(P.x - lx, P.z - lz) > 3 ? want : damp(k, want, 6, dt); lx = P.x; lz = P.z;
      g.scale.y = Math.max(0.001, smooth(0, 1, k)); g.visible = k > 0.02;
      if (sp) sp.visible = k > 0.9;
    });
  }
}

/** A one-shot burst of sprites with its own fade, for story events. */
export function flourish(R, dur, fill) {
  const sp = new Sprites(11), u = { ...R.U2, uEvent: { value: 0 }, uPhase: { value: 0 } };
  fill({
    many: (kind, n, p, col, size, o) => sp.many(kind, n, p, col, size, { ...o, grp: 2 }),
    add: (kind, p, col, size, o) => sp.add(kind, p, col, size, { ...o, grp: 2 }),
  });
  const m = sp.build(u); m.visible = false; R.add(m);
  const ev = { t: -1, k: 0, fire() { ev.t = 0; }, reset() { ev.t = -1; ev.k = 0; } };
  R.anim((dt) => {
    if (ev.t >= 0) { ev.t += dt; if (ev.t > dur) ev.t = -1; }
    ev.k = ev.t < 0 ? 0 : smooth(0, 0.35, ev.t) * (1 - smooth(dur * 0.55, dur, ev.t));
    u.uEvent.value = ev.k; u.uPhase.value += dt * 2; m.visible = ev.k > 0.01;
  });
  return ev;
}

// ---------------------------------------------------------------- architecture

/** Runs fn in the frame of a wall from a to b. Local +X runs toward b and local +Z faces into the room. */
export function along(R, ax, az, bx, bz, fn) {
  const len = Math.hypot(bx - ax, bz - az), ry = Math.atan2(-(bz - az), bx - ax);
  R.at((ax + bx) / 2, 0, (az + bz) / 2, ry, () => fn(len));
}

/** Plank floor over a rectangle. */
export function planks(K, [x0, z0, x1, z1], col, alongZ = false, pw = 0.4) {
  K.mat(mul(col, 0.45), 'wood'); K.face([[x0, -0.02, z1], [x1, -0.02, z1], [x1, -0.02, z0], [x0, -0.02, z0]], [0, 1, 0]);
  const w = x1 - x0, d = z1 - z0, span = alongZ ? w : d, len = alongZ ? d : w;
  const n = Math.max(1, Math.round(span / (pw * (QUALITY.low ? 1.5 : 1)))), s = span / n;
  K.push((x0 + x1) / 2, 0, (z0 + z1) / 2, alongZ ? HP : 0);
  for (let i = 0; i < n; i++) {
    let a = -len / 2, first = true; const z = -span / 2 + (i + 0.5) * s;
    while (a < len / 2 - 0.01) {
      let l = first ? K.rnd(0.8, 3) : K.rnd(2, 4); first = false; if (len / 2 - (a + l) < 0.8) l = len / 2 - a;
      K.mat(K.vary(col, 0.1, 0.05), 'wood', F.floor);
      K.box(a + l / 2, -0.02, z, l - 0.012, 0.04, s - 0.012, { b: 0.014, skip: 'y' });
      a += l;
    }
  }
  K.pop();
}

/** Basket-weave parquet. */
export function parquet(K, [x0, z0, x1, z1], col, alt, cell = 1.2) {
  K.mat(mul(col, 0.45), 'wood'); K.face([[x0, -0.02, z1], [x1, -0.02, z1], [x1, -0.02, z0], [x0, -0.02, z0]], [0, 1, 0]);
  const nx = Math.round((x1 - x0) / cell), nz = Math.round((z1 - z0) / cell), cw = (x1 - x0) / nx, cd = (z1 - z0) / nz, m = QUALITY.low ? 2 : 3;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const flip = (i + j) % 2, x = x0 + (i + 0.5) * cw, z = z0 + (j + 0.5) * cd;
    for (let k = 0; k < m; k++) {
      const o = (k + 0.5) / m - 0.5;
      K.mat(K.vary(flip ? alt : col, 0.07, 0.04), 'wood', F.floor);
      if (flip) K.box(x + o * cw, -0.02, z, cw / m - 0.012, 0.04, cd - 0.012, { b: 0.012, skip: 'y', grain: 2 });
      else K.box(x, -0.02, z + o * cd, cw - 0.012, 0.04, cd / m - 0.012, { b: 0.012, skip: 'y', grain: 0 });
    }
  }
}

/** Checker of stone tiles. */
export function tileFloor(K, [x0, z0, x1, z1], a, b, cell = 0.8) {
  K.mat(mul(a, 0.6), 'stone'); K.face([[x0, -0.02, z1], [x1, -0.02, z1], [x1, -0.02, z0], [x0, -0.02, z0]], [0, 1, 0]);
  const nx = Math.round((x1 - x0) / cell), nz = Math.round((z1 - z0) / cell), cw = (x1 - x0) / nx, cd = (z1 - z0) / nz;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    K.mat(K.vary((i + j) % 2 ? a : b, 0.04, 0.02), 'plaster', F.floor);
    K.box(x0 + (i + 0.5) * cw, -0.02, z0 + (j + 0.5) * cd, cw - 0.015, 0.04, cd - 0.015, { b: 0.015, skip: 'y' });
  }
}

/** Raised-panel wainscot on the current wall frame. */
export function wainscot(K, a, b, top, s) {
  const L = b - a, cx = (a + b) / 2; if (L < 0.05) return;
  K.mat(s.wain, 'wood'); K.box(cx, top / 2, 0.03, L, top, 0.06, { b: 0, skip: 'zy', grain: 1, ao: 0.2 });
  const n = Math.max(1, Math.round(L / 1.0)), pw = L / n;
  if (top > 0.6 && pw > 0.4) for (let i = 0; i < n; i++) {
    const px = a + (i + 0.5) * pw;
    K.col(mul(s.wain, 0.8)); K.box(px, top / 2 + 0.06, 0.062, pw - 0.16, top - 0.42, 0.01, { b: 0, skip: 'z', grain: 1 });
    K.col(mul(s.wain, 1.12)); K.box(px, top / 2 + 0.06, 0.075, pw - 0.26, top - 0.52, 0.03, { b: 0.014, skip: 'z', grain: 1 });
  }
  K.mat(s.trim, 'wood'); K.box(cx, top, 0.07, L, 0.08, 0.15, { b: 0.025, skip: 'z' });
  K.col(mul(s.trim, 0.9)); K.box(cx, top - 0.07, 0.07, L, 0.06, 0.08, { b: 0.015, skip: 'z' });
  K.col(mul(s.trim, 0.85)); K.box(cx, 0.1, 0.08, L, 0.2, 0.06, { b: 0.015, skip: 'zy' });
  if (s.gilt) { K.mat(s.gilt, 'plain', F.metal); K.box(cx, top + 0.045, 0.06, L, 0.02, 0.1, { b: 0 }); }
}

/**
 * A full-height wall in the current frame, spanning -len/2..len/2. wins: [{ lx, y0, w, h, ...opts }].
 */
export function tallWall(R, len, H, s, wins = [], o = {}) {
  const K = R.S, half = len / 2, th = 0.4, y0 = o.y0 ?? 0;
  const e = K.M.elements, ry = Math.atan2(e[8], e[10]);
  const W = wins.map((w) => { const [x, , z] = R.world(w.lx, 0, 0); return addWin(R, x, z, ry, w.y0, w.w, w.h, { ...w, lx: w.lx }); });
  K.mat(s.wall, 'plaster', s.wallFx ?? F.paper);
  wall(K, -half, half, y0, H, W.map((w) => hole(w.lx, w.y, w.w, w.h)), [0.9, 1, 0.93]);
  const wh = s.wainH ?? 1.15;
  if (s.wain && !y0) {
    const cuts = W.filter((w) => w.y0 < wh + 0.15).map((w) => [w.lx - w.hw - 0.1, w.lx + w.hw + 0.1, w.y0 - 0.12]).sort((p, q) => p[0] - q[0]);
    let x = -half;
    for (const [a, b, top] of cuts) { wainscot(K, x, a, wh, s); if (top > 0.25) wainscot(K, a, b, top, s); x = b; }
    wainscot(K, x, half, wh, s);
  }
  const crown = s.crown ?? s.trim;
  K.mat(crown, 'wood'); K.box(0, H - 0.14, 0.1, len, 0.28, 0.2, { skip: 'z' });
  K.col(mul(crown, 0.88)); K.box(0, H - 0.32, 0.06, len, 0.08, 0.12, { b: 0.02, skip: 'z' });
  if (s.gilt) { K.mat(s.gilt, 'plain', F.metal); K.box(0, H - 0.4, 0.03, len, 0.04, 0.06, { b: 0 }); }
  if (s.dentil && !QUALITY.low) { K.mat(mul(crown, 1.05), 'wood'); for (let x = -half + 0.3; x < half - 0.2; x += 0.45) K.box(x, H - 0.5, 0.06, 0.14, 0.12, 0.12, { b: 0, skip: 'z' }); }
  K.mat(s.cap ?? mul(s.trim, 1.1), 'wood'); K.box(0, H + 0.06, -th / 2 + 0.1, len + (o.ext ?? 0.1), 0.14, th + 0.3, { b: 0.04 });
  // body behind the face, so the wall reads solid from outside
  const O = o.inner ? K : R.O;
  O.mat(o.inner ? s.wall : s.outer ?? 0xf0e0c4, 'plaster');
  O.box(0, (H + (y0 || -0.5)) / 2, -th + 0.04, len, H - (y0 || -0.5), 0.08, { b: 0 });
  for (const d of [-1, 1]) K.mat(s.cap ?? s.trim, 'wood').face([[d * half, y0, 0], [d * half, y0, -th], [d * half, H, -th], [d * half, H, 0]], [d, 0, 0]);
  for (const w of W) windowFrame(R, w, s, H);
}

/** A low partition or cut wall in the current frame. Its face is at z=0 and its body extends to -th. */
export function lowWall(R, len, h, th, s) {
  const K = R.S;
  K.mat(mul(s.wain, 0.9), 'wood'); K.box(0, h / 2, -th / 2, len, h, th, { b: 0.01, skip: 'y', ao: 0.25 });
  wainscot(K, -len / 2, len / 2, h, s);
  K.mat(s.cap ?? mul(s.trim, 1.1), 'wood'); K.box(0, h + 0.05, -th / 2 + 0.04, len + 0.04, 0.1, th + 0.16, { b: 0.03 });
}

/** Square newel post with a brass finial. */
export function newel(K, x, z, h, col, w = 0.36) {
  K.mat(col, 'wood'); K.box(x, h / 2, z, w, h, w, { skip: 'y', ao: 0.2 });
  K.col(mul(col, 1.15)); K.box(x, 0.15, z, w + 0.08, 0.3, w + 0.08, { skip: 'y' }); K.box(x, h + 0.04, z, w + 0.1, 0.1, w + 0.1, { b: 0.03 });
  K.mat(PAL.brass, 'plain', F.metal); K.lathe(x, h + 0.09, z, [[0.1, 0], [0.06, 0.06], [0.13, 0.16], [0.11, 0.25], [0, 0.3]], 12);
}

function windowFrame(R, w, s, H) {
  const { S: K } = R, V = R._V, x = w.lx, y0 = w.y0, W = w.w, Hh = w.h, rec = 0.28;
  const trim = s.winTrim ?? 0xfff4de, x0 = x - W / 2, x1 = x + W / 2, y1 = y0 + Hh, rise = w.arch * W / 2;
  const pts = rise ? archPts(W, Hh, rise, 18).map(([a, b]) => [x + a, y0 + b]) : [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  // view pane; tall windows sample less of the panorama so it stays inside the picture
  const c = V.rawUV(V.v(x, w.y, -rec, 0, 0, 1), 0.5, 0.5), ids = pts.map(([a, b]) => V.rawUV(V.v(a, b, -rec, 0, 0, 1), (a - x0) / W, (b - y0) / Hh));
  const seed = w.view ?? ((w.x * 0.13 + w.z * 0.29 + 20) % 1), vs = Math.min(1, 2.5 / Hh);
  for (const i of [c, ...ids]) { V.S[i * 4] = W * vs; V.S[i * 4 + 1] = Hh * vs; V.S[i * 4 + 2] = seed; }
  for (let i = 0; i < ids.length; i++) V.otri(c, ids[i], ids[(i + 1) % ids.length]);
  K.mat(mix(trim, 0xffd8a0, 0.35), 'wood');
  for (let i = 0; i < pts.length; i++) {
    const [a, b] = pts[i], [d, e] = pts[(i + 1) % pts.length];
    K.face([[a, b, 0], [d, e, 0], [d, e, -rec], [a, b, -rec]], [x - (a + d) / 2, w.y - (b + e) / 2, 0.3], [1.05, 1.05, 1.25, 1.25]);
  }
  if (rise) {
    K.mat(s.wall, 'plaster', s.wallFx ?? F.paper);
    for (let i = 2; i < pts.length - 1; i++) {
      const p = pts[i], q = pts[i + 1], mx = (p[0] + q[0]) / 2;
      K.face([[mx < x ? x0 : x1, y1, 0], [...p, 0], [...q, 0]], [0, 0, 1], 0.95);
    }
  }
  const bz = -rec + 0.05;
  K.mat(trim, 'wood');
  if (rise) {
    K.sweep([[x1 - 0.04, y0, bz], ...archPts(W - 0.08, Hh - 0.04, rise - 0.04, 18).slice(2).map(([a, b]) => [x + a, y0 + b, bz]), [x0 + 0.04, y0, bz]], chamferRect(0.09, 0.08, 0.02), { up: [0, 0, 1] });
    K.box(x, y0 + 0.04, bz, W, 0.08, 0.08, { b: 0.02 });
    K.mat(trim, 'wood');
    K.sweep([[x1 + 0.09, y0, 0.05], ...archPts(W + 0.18, Hh + 0.09, rise + 0.09, 18).slice(2).map(([a, b]) => [x + a, y0 + b, 0.05]), [x0 - 0.09, y0, 0.05]], chamferRect(0.2, 0.14, 0.04), { up: [0, 0, 1] });
    K.mat(PAL.brass, 'plain', F.metal); K.extrude([[x - 0.1, y1 - 0.06], [x + 0.1, y1 - 0.06], [x + 0.15, y1 + 0.26], [x - 0.15, y1 + 0.26]], 0, 0.18, { back: false });
  } else {
    for (const d of [-1, 1]) { K.box(x + d * (W / 2 - 0.04), w.y, bz, 0.08, Hh, 0.08, { b: 0.015 }); K.box(x, w.y + d * (Hh / 2 - 0.04), bz, W, 0.08, 0.08, { b: 0.015 }); }
    K.mat(trim, 'wood');
    for (const d of [-1, 1]) K.box(x + d * (W / 2 + 0.08), w.y, 0.04, 0.16, Hh, 0.1, { skip: 'z' });
    K.box(x, y1 + 0.1, 0.06, W + 0.46, 0.2, 0.14, { skip: 'z' });
    K.box(x, y1 + 0.23, 0.09, W + 0.6, 0.07, 0.2, { b: 0.02, skip: 'z' });
  }
  K.mat(trim, 'wood');
  K.box(x, y0 - 0.05, -0.03, W + 0.5, 0.1, 0.56, { b: 0.03 });
  K.box(x, y0 - 0.17, 0.04, W + 0.2, 0.14, 0.08, { skip: 'z' });
  K.mat(trim, 'wood');
  const [nx, ny] = w.panes, spring = Hh / 2 - rise;
  const topAt = (dx) => (rise ? spring + rise * Math.sqrt(Math.max(0, 1 - (dx / (W / 2)) ** 2)) : Hh / 2);
  for (let i = 1; i < nx; i++) { const dx = -W / 2 + (i * W) / nx, t = topAt(dx); K.box(x + dx, w.y + (t - Hh / 2) / 2, bz, 0.06, t + Hh / 2, 0.06, { b: 0.012 }); }
  for (let j = 1; j < ny; j++) {
    const dy = -Hh / 2 + (j * Hh) / ny; let hw = W / 2;
    if (rise && dy > spring) hw *= Math.sqrt(Math.max(0, 1 - ((dy - spring) / rise) ** 2));
    K.box(x, w.y + dy, bz + 0.005, hw * 2, 0.06, 0.06, { b: 0.012 });
  }
  if (w.fan && rise) for (let i = 1; i < 6; i++) { const a = (i / 6) * Math.PI; K.beam([x, w.y + spring, bz], [x + Math.cos(a) * W / 2, w.y + spring + Math.sin(a) * rise, bz], 0.04, 0.04, { b: 0, up: [0, 0, 1] }); }
  if (w.curtain) curtains(R, w, w.curtain, H);
}

function curtains(R, w, o, H) {
  const { S: K, C } = R, top = Math.min(H - 0.55, w.y0 + w.h + 0.3), bot = o.bot ?? 0.1, len = top - bot, span = w.w / 2 + 0.4, cw = o.w ?? 0.7;
  K.mat(PAL.brass, 'plain', F.metal); K.rod([w.lx - span - 0.1, top, 0.26], [w.lx + span + 0.1, top, 0.26], 0.03, 0.03, 8);
  for (const s of [-1, 1]) { K.ball(w.lx + s * (span + 0.15), top, 0.26, 0.07, 0.07, 0.07, 10, 6); K.rod([w.lx + s * (span - 0.05), top, 0], [w.lx + s * (span - 0.05), top, 0.26], 0.02, 0.02, 5); }
  for (const s of [-1, 1]) {
    C.mat(o.col, 'cloth', F.cloth); C.phase = C.R();
    const tie = 0.62;
    C.swayFn = (x, y) => { const v = (top - y) / len; return Math.max(0, (v - tie) / (1 - tie)) * 0.08 + Math.sin(Math.min(1, v / tie) * Math.PI) * 0.025; };
    C.grid(count(20, 12), 14, (u, v) => {
      const pinch = v < tie ? 1 - 0.58 * Math.pow(v / tie, 1.6) : 0.42 + 0.4 * Math.pow((v - tie) / (1 - tie), 0.8);
      const f = Math.sin(u * Math.PI * 8);
      return [w.lx + s * span - s * u * cw * pinch, top - v * len, 0.26 + f * 0.055 * (0.7 + v * 0.5) + 0.02, 0.86 + f * 0.16];
    }, { su: cw * 1.4, sv: len });
    C.swayFn = null;
    K.mat(o.band ?? 0xf0c060, 'cloth'); K.box(w.lx + s * (span - cw * 0.2), top - tie * len, 0.28, cw * 0.52, 0.07, 0.18, { b: 0.03 });
    K.ball(w.lx + s * (span - cw * 0.42), top - tie * len - 0.1, 0.35, 0.04, 0.08, 0.04, 8, 5);
  }
  if (o.valance) {
    C.mat(o.valance, 'cloth', F.cloth);
    const n = Math.max(2, Math.round((span * 2) / 1.0));
    C.grid(n * 10, 4, (u, v) => { const sc = Math.sin(((u * n) % 1) * Math.PI); return [w.lx + (u - 0.5) * (span * 2 + 0.12), top + 0.1 - v * (0.2 + 0.24 * sc), 0.38 + sc * 0.04 * v, 1.02 - v * 0.15 + Math.sin(v * 9) * 0.04]; }, { su: span * 2, sv: 0.4 });
    K.mat(o.band ?? 0xf0c060, 'cloth');
    for (let i = 0; i <= n; i++) K.ball(w.lx + (i / n - 0.5) * (span * 2 + 0.1), top - 0.16, 0.4, 0.04, 0.09, 0.04, 6, 4);
  }
}
