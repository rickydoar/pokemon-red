import * as THREE from 'three';
import { createIndoorLight } from '../../light.js';
import { QUALITY } from '../../shared.js';
import { Kit, mul, mix, archPts, chamferRect, circlePts, curve } from '../../town/kit.js';
import { wall, hole, stoneWall, PAL, gableRoof, gableFill, tiles } from '../../town/parts.js';
import { townMat } from '../../town/mat.js';
import { panorama } from './pano.js';
import { roomUniforms, surfaceMat, artMat, viewMat, glassMat, F, MAX_WIN, MAX_LAMP } from './mat.js';
import { shafts, Sprites, Screens, Blobs } from './fx.js';
import { Atlas, ART } from './art.js';

export const HP = Math.PI / 2;

/**
 * One cutaway interior. K: static surfaces, C: cloth, O: exterior. Furniture is authored facing +Z.
 */
export function createRoom(A, o) {
  const hw = A.hw, hd = A.hd, H = o.H ?? 4.4, seed = o.seed ?? 7;

  const U2 = roomUniforms();
  const K = new Kit(seed), S = new Kit(seed + 5), C = new Kit(seed + 1), O = new Kit(seed + 2), T = new Kit(3), V = new Kit(4), G = new Kit(6);
  const atlas = new Atlas(2048), sprites = new Sprites(seed), screens = new Screens(), blobs = new Blobs();
  const group = new THREE.Group(); group.name = 'cozy-' + A.id; A.scene.add(group);
  const anims = [], wins = [];
  let nLamp = 0;

  // The scene sun lights characters and the garden; interior surfaces use their own terms below.
  const light = createIndoorLight(A.scene, {
    sunDir: [-0.45, 0.9, 0.5], sunColor: 0xffe8cc, sunPower: 1.7, ambSky: [0.44, 0.48, 0.62], ambGround: [0.38, 0.34, 0.34],
    far: 45, background: o.bg ?? 0x6f9a58, bloom: 1.15, ao: 1.1, grade: 0.8, vignette: 0.12, wind: 0.7, ...o.light,
  });
  light.sun.shadow.normalBias = 0.025; light.sun.shadow.radius = 3;
  A.light = light;
  U2.uRoom.value.set(hw, hd, H, 0);
  U2.uBeamDir.value.set(...(o.beamDir ?? [-0.35, 0.62, -0.75])).normalize();
  const L = { beam: [1.5, 1.0, 0.52], sky: [0.46, 0.42, 0.56], gnd: [0.36, 0.27, 0.28], key: [0.2, 0.16, 0.13], spill: [0.36, 0.3, 0.25], shade: [0.88, 0.84, 1.08], ...o.lit };
  for (const [k, u] of [['beam', 'uBeamCol'], ['sky', 'uSky'], ['gnd', 'uGnd'], ['key', 'uKey'], ['spill', 'uSpill'], ['shade', 'uShadeT']]) U2[u].value.setRGB(...L[k]);

  const mat = surfaceMat(U2);
  const kits = [K, S, C, T, V, G];

  const R = {
    A, K, S, C, O, T, G, hw, hd, H, U2, atlas, sprites, group, light, wins, mat, blobs,
    anim: (f) => anims.push(f),
    add: (obj) => (group.add(obj), obj),
    /** Work in a local frame shared by every interior kit. */
    at(x, y, z, ry, fn, rx = 0, rz = 0, s = 1) { for (const k of kits) k.push(x, y, z, ry, rx, rz, s); fn(); for (const k of kits) k.pop(); },
    /** Place furniture on the floor with a collider and contact shadow. */
    put(x, z, ry, w, d, fn, opt = {}) {
      R.at(x, 0, z, ry, fn);
      if (opt.solid !== false) A.rect(x, z, w / 2, d / 2, ry);
      if (opt.blob !== 0) blobs.add(x, z, w / 2, d / 2, ry, opt.blob ?? 0.4);
    },
    round(x, z, r, fn, opt = {}) { R.at(x, 0, z, opt.ry || 0, fn); if (opt.solid !== false) A.circ(x, z, r); blobs.add(x, z, r * 0.8, r * 0.8, 0, opt.blob ?? 0.35); },
    /** Frame on a wall: 'b' back, 'l' left, 'r' right. Local x runs left-to-right as seen from inside. */
    onWall(side, fn) {
      if (side === 'b') R.at(0, 0, -hd, 0, fn); else if (side === 'l') R.at(-hw, 0, 0, HP, fn); else R.at(hw, 0, 0, -HP, fn);
    },
    world: (x, y, z) => K.world(x, y, z).toArray(),
    lamp(x, y, z, col, r = 3, k = 0.5) {
      if (nLamp >= MAX_LAMP) return null;
      const i = nLamp++, p = K.world(x, y, z), c = new THREE.Color(col).multiplyScalar(k);
      U2.uLampP.value[i].set(p.x, p.y, p.z, r); U2.uLampC.value[i].set(c.r, c.g, c.b);
      return U2.uLampC.value[i];
    },
    sprite(kind, x, y, z, col, size, opt) { sprites.add(kind, R.world(x, y, z), col, size, opt); },
    many(kind, n, x, y, z, col, size, opt) { sprites.many(kind, n, R.world(x, y, z), col, size, opt); },
    glow(x, y, z, col = 0xffb060, size = 0.8, k = 0.35, flick = 0.05) { R.sprite(3, x, y, z, col, size, { k, a: flick }); },
    screen(x, y, z, w, h, mode, col) { screens.add(K.M, x, y, z, w, h, mode, col); },
    /** Painted quad in the local XY plane facing +Z. */
    art(key, paint, x, y, z, w, h, opt = {}) {
      const [u0, v0, u1, v1] = atlas.tile(key, w / h, paint, opt.px ?? 256);
      T.mat(opt.tint ?? 0xffffff, 'plain', opt.glow ? 3 : 0);
      if (opt.round) {
        const c = T.rawUV(T.v(x, y, z, 0, 0, 1), (u0 + u1) / 2, (v0 + v1) / 2), n = 40, ids = [];
        for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, s = Math.sin(a), q = Math.cos(a); ids.push(T.rawUV(T.v(x + q * w / 2, y + s * h / 2, z, 0, 0, 1), (u0 + u1) / 2 + q * (u1 - u0) / 2, (v0 + v1) / 2 + s * (v1 - v0) / 2)); }
        for (let i = 0; i < n; i++) T.otri(c, ids[i], ids[i + 1]);
        return;
      }
      const a = T.rawUV(T.v(x - w / 2, y - h / 2, z, 0, 0, 1), u0, v0), b = T.rawUV(T.v(x + w / 2, y - h / 2, z, 0, 0, 1), u1, v0), c = T.rawUV(T.v(x + w / 2, y + h / 2, z, 0, 0, 1), u1, v1), d = T.rawUV(T.v(x - w / 2, y + h / 2, z, 0, 0, 1), u0, v1);
      T.quad(a, b, c, d);
    },
    /** Painted quad lying flat, top of the image toward -Z. */
    flat(key, paint, x, y, z, w, d, opt) { R.at(x, y, z, 0, () => R.art(key, paint, 0, 0, 0, w, d, opt), -HP); },
    /** Painted parametric surface. f(u,v) -> [x,y,z,k]. */
    cloth(key, paint, aspect, nu, nv, f, opt = {}) {
      const [u0, v0, u1, v1] = atlas.tile(key, aspect, paint, opt.px ?? 384);
      T.mat(opt.tint ?? 0xffffff, 'plain', 4);
      T.uo = T.vo = 0; T.us = 1;
      const b = T.n; T.swayFn = opt.sway || null;
      T.grid(nu, nv, f, { two: true, su: 1, sv: 1 });
      T.swayFn = null;
      for (let i = b; i < T.n; i++) T.rawUV(i, u0 + T.T[i * 2] * (u1 - u0), v0 + T.T[i * 2 + 1] * (v1 - v0));
    },
    rug(key, cols, x, z, w, d) {
      K.mat(cols[0], 'cloth'); K.box(x, 0.012, z, w + 0.02, 0.024, d + 0.02, { b: 0.008, skip: 'y' });
      R.flat(key, ART.rug(...cols), x, 0.027, z, w, d, { px: 640 });
      K.mat(0xf4e8cc, 'cloth');
      const along = w >= d;
      const n = Math.floor((along ? d : w) / 0.12);
      for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
        const t = ((i + 0.5) / n - 0.5) * ((along ? d : w) - 0.1);
        if (along) K.box(x + s * (w / 2 + 0.07), 0.008, z + t, 0.14, 0.012, 0.05, { b: 0 }); else K.box(x + t, 0.008, z + s * (d / 2 + 0.07), 0.05, 0.012, 0.14, { b: 0 });
      }
    },
    roundRug(key, cols, x, z, r) {
      K.mat(cols[0], 'cloth'); K.cyl(x, 0, z, r, r, 0.024, 40, { b: 0.01 });
      R.flat(key, ART.roundRug(cols), x, 0.027, z, r * 2, r * 2, { round: true, px: 448 });
    },
    /** Separately animated piece built around its own pivot. */
    mover(x, y, z, build, fn, opt = {}) {
      const k = new Kit(seed + anims.length + 20); build(k);
      const m = new THREE.Mesh(k.geometry(), opt.mat || mat); m.castShadow = opt.cast ?? false; m.receiveShadow = true;
      const piv = new THREE.Group(); piv.matrixAutoUpdate = true;
      K.M.decompose(piv.position, piv.quaternion, piv.scale);
      piv.add(m); m.position.set(x, y, z); group.add(piv);
      if (fn) anims.push((dt, t) => fn(m, t, dt));
      m.userData.home = m.position.clone();
      return m;
    },
    /** Declare a window before shell(). x is along the wall; y is the sill height. */
    win(side, x, y, w, h, opt = {}) {
      const ry = side === 'b' ? 0 : side === 'l' ? HP : -HP;
      const ox = side === 'b' ? 0 : side === 'l' ? -hw : hw, oz = side === 'b' ? -hd : 0;
      const tx = Math.cos(ry), tz = -Math.sin(ry);
      const W = { side, lx: x, y0: y, w, h, x: ox + tx * x, y: y + h / 2, z: oz + tz * x, tx, tz, hw: w / 2, hh: h / 2, beam: opt.beam ?? 1, arch: opt.arch ?? 0, round: !!opt.round, panes: opt.panes ?? [2, 2], ...opt };
      wins.push(W); return W;
    },
  };

  R.shell = (s) => shell(R, s);
  R.finish = () => {
    const D = U2.uBeamDir.value;
    const lit = [...wins].sort((a, b) => (b.beam > 0) - (a.beam > 0)).slice(0, MAX_WIN);
    lit.forEach((w, i) => {
      const D = (w.dir = w.aim ? new THREE.Vector3(w.x - w.aim[0], w.y, w.z - w.aim[1]).normalize() : U2.uBeamDir.value.clone());
      U2.uWinA.value[i].set(w.x, w.y, w.z, w.hw);
      U2.uWinB.value[i].set(w.tx, w.tz, w.hh, w.round ? -1 : w.arch);
      U2.uWinC.value[i].set(w.panes[0], w.panes[1], w.beam, w.dapple ?? 0.25);
      U2.uWinD.value[i].set(D.x, D.y, D.z, w.spill ?? (w.beam || 0.5));
      if (!w.beam) return;
      const n = Math.round(w.w * w.h * 8 * QUALITY.k);
      for (let j = 0; j < n; j++) {
        const u = (K.R() - 0.5) * w.w * 0.9, v = (K.R() - 0.5) * w.h * 0.9, t = (0.4 + K.R() * 0.8 * ((w.y + v) / D.y));
        const p = [w.x + w.tx * u - D.x * t, w.y + v - D.y * t, w.z + w.tz * u - D.z * t];
        if (p[1] > 0.4) sprites.add(0, p, 0xffe0a0, 0.016 + K.R() * 0.022, { k: 2.4 });
      }
    });
    // Hidden light that only supplies shadows for the window beams.
    const bl = new THREE.DirectionalLight(0xffffff, 0.0005); bl.castShadow = true;
    bl.target.position.set(0, 0, 0); bl.position.copy(D).multiplyScalar(25);
    const ext = Math.hypot(hw, hd) + 1;
    Object.assign(bl.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext, near: 5, far: 50 });
    bl.shadow.camera.updateProjectionMatrix();
    const sm = QUALITY.low ? 1024 : 2048; bl.shadow.mapSize.set(sm, sm); bl.shadow.bias = -0.0008; bl.shadow.normalBias = 0.03; bl.shadow.radius = 2.5;
    group.add(bl, bl.target);

    const mk = (kit, m, cast = true) => { if (!kit.n) return; const me = new THREE.Mesh(kit.geometry(), m); me.castShadow = cast; me.receiveShadow = true; me.matrixAutoUpdate = false; group.add(me); return me; };
    mk(K, mat); mk(S, mat, false); // walls never shadow the window beams mk(C, surfaceMat(U2, { cloth: true }), false);
    mk(O, townMat(), o.outCast ?? false);
    if (T.n) mk(T, artMat(U2, atlas.texture()), false);
    const gm = mk(G, glassMat(U2), false); if (gm) gm.renderOrder = 4;
    mk(V, viewMat(U2, panorama(o.view), { sea: o.view === 'sea', gain: o.viewGain }), false);
    for (const m of [shafts(U2, lit, o.shaft ?? 1), sprites.build(U2), screens.build(U2), blobs.build()]) if (m) group.add(m);
    const up = (dt, t, cam) => { t = t || 0; dt = dt || 0; U2.uPhase.value += dt * (1 + U2.uEvent.value * 4); for (const f of anims) f(dt, t, cam); };
    up(0, 0); A.updaters.push(up);
    A.cam = { pitch: 0.6, dist: 10.5, minPitch: 0.42, maxYaw: 0.5, maxDist: 15, ...o.cam };
    return true;
  };
  R._V = V;
  return R;
}

export const GROUND = -0.6;

function shell(R, s) {
  const { S: K, O, hw, hd, H } = R, th = 0.4, beam = s.beam ?? s.trim;
  // floor
  if (s.tiles) { K.mat(s.floor, 'stone', F.tile); K.face([[-hw, 0, hd], [hw, 0, hd], [hw, 0, -hd], [-hw, 0, -hd]], [0, 1, 0]); }
  else {
    K.mat(mul(s.floor, 0.45), 'wood'); K.face([[-hw, -0.02, hd], [hw, -0.02, hd], [hw, -0.02, -hd], [-hw, -0.02, -hd]], [0, 1, 0]);
    const pw = (s.plank ?? 0.36) * (QUALITY.low ? 1.5 : 1), alongZ = s.alongZ;
    const span = alongZ ? hw : hd, len = alongZ ? hd : hw, n = Math.round((span * 2) / pw), w = (span * 2) / n;
    K.push(0, 0, 0, alongZ ? HP : 0);
    for (let i = 0; i < n; i++) {
      let a = -len; const z = -span + (i + 0.5) * w; let first = true;
      while (a < len - 0.01) {
        let l = first ? K.rnd(0.8, 3) : K.rnd(1.8, 3.6); first = false; if (len - (a + l) < 0.8) l = len - a;
        K.mat(K.vary(s.floor, 0.1, 0.05), 'wood', F.floor);
        K.box(a + l / 2, -0.02, z, l - 0.01, 0.04, w - 0.01, { b: 0.014, skip: 'y' });
        a += l;
      }
    }
    K.pop();
  }
  const sides = [['b', hw], ['l', hd], ['r', hd]];
  for (const [side, half] of sides) R.onWall(side, () => {
    const ws = R.wins.filter((w) => w.side === side);
    const holes = ws.map((w) => hole(w.lx, w.y, w.w, w.h));
    K.mat(s.wall, s.wallTex || 'plaster', s.wallFx || 0);
    wall(K, -half, half, 0, H, holes, [0.92, 1, 0.95]);
    const wh = s.wainH ?? 1.1;
    if (s.wain) {
      const cuts = ws.filter((w) => w.y0 < wh + 0.1).map((w) => [w.lx - w.hw - 0.1, w.lx + w.hw + 0.1, w.y0 - 0.1]).sort((a, b) => a[0] - b[0]);
      let x = -half; const segs = [];
      for (const [a, b, top] of cuts) { segs.push([x, a, wh]); if (top > 0.3) segs.push([a, b, top]); x = b; }
      segs.push([x, half, wh]);
      for (const [a, b, top] of segs) {
        if (b - a < 0.05) continue;
        const cx = (a + b) / 2, L = b - a;
        K.mat(s.wain, 'wood'); K.box(cx, top / 2, 0.03, L, top, 0.06, { b: 0, skip: 'zy', grain: 1, ao: 0.2 });
        const n = Math.max(1, Math.round(L / (s.panel ?? 0.9))), pw = L / n;
        if (s.panel && s.panel < 0.5) {
          for (let i = 0; i < n; i++) { K.col(K.vary(s.wain, 0.06)); K.box(a + (i + 0.5) * pw, top / 2, 0.065, pw - 0.012, top, 0.02, { b: 0.008, skip: 'zy', grain: 1, ao: 0.2 }); }
        } else for (let i = 0; i < n; i++) if (top > 0.6) {
          const px = a + (i + 0.5) * pw;
          K.col(mul(s.wain, 0.82)); K.box(px, top / 2 + 0.06, 0.062, pw - 0.16, top - 0.42, 0.01, { b: 0, skip: 'z', grain: 1 });
          K.col(mul(s.wain, 1.1)); K.box(px, top / 2 + 0.06, 0.075, pw - 0.26, top - 0.52, 0.03, { b: 0.014, skip: 'z', grain: 1 });
        }
        K.mat(s.trim, 'wood'); K.box(cx, top, 0.07, L, 0.08, 0.15, { b: 0.025, skip: 'z' });
        K.col(mul(s.trim, 0.9)); K.box(cx, top - 0.07, 0.07, L, 0.06, 0.08, { b: 0.015, skip: 'z' });
        K.col(mul(s.trim, 0.85)); K.box(cx, 0.1, 0.08, L, 0.2, 0.06, { b: 0.015, skip: 'zy' });
      }
    }
    // crown beam, dentils and cap
    K.mat(beam, 'wood');
    K.box(0, H - 0.15, 0.1, half * 2, 0.3, 0.2, { skip: 'z' });
    K.col(mul(beam, 0.88)); K.box(0, H - 0.34, 0.06, half * 2, 0.08, 0.12, { b: 0.02, skip: 'z' });
    if (s.dentil) for (let x = -half + 0.5; x < half - 0.3; x += 0.6) K.box(x, H - 0.44, 0.07, 0.14, 0.14, 0.14, { b: 0.02, skip: 'z' });
    const capL = side === 'b' ? half * 2 + th * 2 + 0.1 : half * 2 + 0.1;
    K.mat(s.cap ?? mul(beam, 1.1), 'wood'); K.box(side === 'l' ? -0.05 : side === 'r' ? 0.05 : 0, H + 0.06, -th / 2 + 0.1, capL, 0.14, th + 0.3, { b: 0.04 });
    for (const w of ws) windowFrame(R, w, s);
    for (const px of s.posts?.[side] || []) {
      K.mat(beam, 'wood'); K.box(px, H / 2, 0.1, 0.26, H, 0.2, { skip: 'zy' });
      if (s.brace !== false) for (const d of [-1, 1]) brace(K, px, H - 0.3, d, 0.7);
    }
    K.mat(beam, 'wood');
    if (side !== 'r') brace(K, -half + 0.2, H - 0.3, 1, 0.9);
    if (side !== 'l') brace(K, half - 0.2, H - 0.3, -1, 0.9);
  });
  // exterior skin, drawn with the outdoor material
  const outer = s.outer ?? 0xf8e7c8;
  O.mat(outer, s.outerTex || 'plaster');
  O.box(0, H / 2 - 0.3, -hd - th + 0.04, hw * 2 + th * 2, H + 0.6, 0.08, { b: 0 });
  for (const sx of [-1, 1]) {
    O.mat(outer, s.outerTex || 'plaster'); O.box(sx * (hw + th - 0.04), H / 2 - 0.3, 0, 0.08, H + 0.6, hd * 2, { b: 0 });
    O.mat(beam, 'wood'); O.box(sx * (hw + th), H / 2, -hd - th, 0.3, H, 0.3);
    for (let z = -hd + 3; z < hd - 1; z += 3) O.box(sx * (hw + th), H / 2, z, 0.14, H, 0.22);
    O.box(sx * (hw + th), 0.1, 0, 0.16, 0.2, hd * 2);
  }
  // corner posts and cut ends
  for (const sx of [-1, 1]) {
    K.mat(beam, 'wood');
    K.box(sx * (hw - 0.13), H / 2, -hd + 0.13, 0.28, H, 0.28, { skip: 'y' });
    K.box(sx * (hw + th / 2 - 0.08), H / 2, hd, th + 0.2, H + 0.02, 0.34, { skip: 'y' });
    K.col(mul(beam, 1.12)); K.box(sx * (hw + th / 2 - 0.08), 0.3, hd, th + 0.28, 0.6, 0.42, { skip: 'y' });
  }
  if (s.roof) roof(R, s, th, beam);
  // front cutaway stubs
  const gap = 1.7;
  for (const sx of [-1, 1]) {
    const L = hw + th - gap, cx = sx * (gap + L / 2);
    K.mat(s.wain ?? s.wall, 'wood'); K.box(cx, 0.2, hd + 0.15, L, 0.4, 0.3, { skip: 'y' });
    K.mat(s.cap ?? mul(beam, 1.1), 'wood'); K.box(cx, 0.44, hd + 0.15, L + 0.06, 0.1, 0.42, { b: 0.03 });
    K.mat(beam, 'wood'); K.box(sx * (gap + 0.05), 0.4, hd + 0.15, 0.32, 0.8, 0.44);
    K.col(mul(beam, 1.15)); K.box(sx * (gap + 0.05), 0.83, hd + 0.15, 0.4, 0.08, 0.52, { b: 0.03 });
    K.ball(sx * (gap + 0.05), 0.98, hd + 0.15, 0.13, 0.13, 0.13, 12, 8);
  }
  // foundation
  const base = s.base ?? PAL.stoneWarm, fy = GROUND - 0.3;
  O.mat(mul(base, 0.55), 'stone');
  O.box(0, fy / 2 - 0.02, -0.05, hw * 2 + 1.0, -fy, hd * 2 + 0.9, { b: 0 });
  O.push(0, 0, hd + 0.4); stoneWall(O, -hw - 0.5, hw + 0.5, fy, -0.06, { row: 0.28, col: base, cols: s.baseCols, d: 0.08 }); O.pop();
  for (const sx of [-1, 1]) { O.push(sx * (hw + 0.5), 0, -0.05, sx * HP); stoneWall(O, -hd - 0.45, hd + 0.45, fy, -0.06, { row: 0.3, col: base, cols: s.baseCols, d: 0.08 }); O.pop(); }
  O.mat(mix(base, 0xffffff, 0.15), 'stone');
  O.box(0, -0.06, hd + 0.42, hw * 2 + 1.2, 0.1, 0.24, { b: 0.03 });
  for (const sx of [-1, 1]) O.box(sx * (hw + 0.5), -0.06, -0.05, 0.22, 0.1, hd * 2 + 1.1, { b: 0.03 });
  // threshold and steps
  K.mat(s.trim, 'wood'); K.box(0, -0.03, hd + 0.25, gap * 2 - 0.2, 0.08, 0.6, { b: 0.02 });
  O.mat(mix(base, 0xffffff, 0.12), 'stone');
  O.box(0, GROUND + 0.2, hd + 0.8, 3.2, 0.6, 0.7, { b: 0.05 }); O.col(base); O.box(0, GROUND + 0.05, hd + 1.35, 3.6, 0.4, 0.7, { b: 0.05 });
  const mc = s.mat ?? ['#b8483a', '#f4dca8'];
  K.mat(mc[0], 'cloth'); K.box(0, 0.015, hd - 0.75, 2.4, 0.03, 1.1, { b: 0.01 });
  R.flat('mat', ART.mat(...mc), 0, 0.033, hd - 0.75, 2.4, 1.1, { px: 320 });
}

function brace(K, x, y, d, r) {
  K.sweep(curve([[x, y - r, 0.1], [x + d * r * 0.2, y - r * 0.4, 0.1], [x + d * r * 0.55, y - r * 0.12, 0.1], [x + d * r, y, 0.1]], 6), chamferRect(0.14, 0.14, 0.03), { up: [0, 0, 1] });
}

// A gable over the back wall with a short run of roof behind it, and eaves along the sides.
function roof(R, s, th, beam) {
  const { S: K, O, hw, hd, H } = R, r = s.roof, rise = r.rise ?? 2.6, dep = r.depth ?? 2.2, half = hw + th;
  O.push(0, 0, -hd - 0.2 - dep / 2, HP); // local x -> -z
  const G = gableRoof(O, { hl: dep / 2, hd: half, y: H, rise, over: 0.8, gover: 0.35, thick: 0.22, flare: r.flare ?? 0.3, sagY: 0, col: r.col, alt: r.alt, trim: beam, under: mul(beam, 1.2), barge: r.barge ?? beam, arch: r.arch ?? 0.05, round: r.round ?? 0.3, tw: 0.6, step: 0.45, rr: 0.2, lite: true });
  O.pop();
  // eaves continuing along the side walls
  const Y = (x) => G.Y(0, Math.abs(x));
  for (const sx of [-1, 1]) {
    const S = (u, t) => { const x = half + 0.8 - t * 1.15; return [sx * x, Y(x) + 0.2, u]; };
    const z0 = -hd + 0.1, z1 = hd + 0.35;
    O.mat(mul(r.col, 0.45)); O.grid(1, 1, (u, v) => S(z0 + (z1 - z0) * u, v), { flip: sx > 0 });
    O.mat(beam, 'wood'); O.grid(1, 1, (u, v) => { const p = S(z0 + (z1 - z0) * u, v); return [p[0], p[1] - 0.15, p[2]]; }, { flip: sx < 0 });
    tiles(O, S, 1.3, () => [z0, z1], { col: r.col, alt: r.alt, arch: r.arch ?? 0.05, round: r.round ?? 0.3, tw: 0.6, step: 0.45, lite: true });
    O.mat(r.barge ?? beam, 'wood');
    O.box(sx * (half + 0.82), Y(half + 0.8) + 0.1, (z0 + z1) / 2, 0.12, 0.3, z1 - z0);
    O.beam([sx * (half + 0.85), Y(half + 0.8) + 0.12, z1], [sx * (half - 0.35), Y(half - 0.35) + 0.12, z1], 0.16, 0.36);
    O.mat(beam, 'wood'); O.box(sx * (half - 0.36), Y(half - 0.35) + 0.1, (z0 + z1) / 2, 0.2, 0.4, z1 - z0);
  }
  // interior gable face and truss
  R.onWall('b', () => {
    K.mat(r.wall ?? s.wall, r.wallTex || s.wallTex || 'plaster', r.wallFx ?? s.wallFx ?? 0);
    K.push(0, 0, -0.02); gableFill(K, G, hw + 0.2, H, 0); K.pop();
    K.mat(beam, 'wood');
    for (const d of [-1, 1]) {
      const path = []; for (let i = 0; i <= 8; i++) { const x = d * (hw + 0.1) * (1 - i / 8); path.push([x, Y(x) - 0.08, 0.1]); }
      K.sweep(path, chamferRect(0.26, 0.24, 0.04), { up: [0, 0, 1] });
    }
    const cy = H + rise * 0.42; let cx = 0; while (cx < hw && Y(cx) > cy) cx += 0.05;
    K.box(0, cy, 0.08, cx * 2, 0.22, 0.16, { skip: 'z' });
    for (const d of [-1, 1]) {
      const px = d * (r.px ?? hw * 0.3);
      K.box(px, (H + Y(px)) / 2, 0.07, 0.22, Y(px) - H, 0.14, { skip: 'z' });
      if (r.struts !== false) K.beam([px + d * 0.1, H + 0.1, 0.06], [px + d * 1.3, Y(px + d * 1.3) - 0.1, 0.06], 0.16, 0.12, { up: [0, 0, 1] });
      const qx = d * hw * 0.68; if (Y(qx) - H > 0.4) K.box(qx, (H + Y(qx)) / 2, 0.07, 0.2, Y(qx) - H, 0.14, { skip: 'z' });
    }
    if (r.king !== false) K.box(0, (cy + H + rise) / 2, 0.07, 0.2, H + rise - cy, 0.14, { skip: 'z' });
    R.gable = { Y, cy, top: H + rise };
    r.decor?.(R.gable);
  });
}

function windowFrame(R, w, s) {
  const { S: K } = R, V = R._V, x = w.lx, y0 = w.y0, W = w.w, Hh = w.h, rec = 0.3;
  const trim = w.trim ?? s.winTrim ?? 0xfff4de, x0 = x - W / 2, x1 = x + W / 2, y1 = y0 + Hh;
  const rise = w.arch * W / 2;
  let pts;
  if (w.round) pts = circlePts(W / 2, 32).map(([a, b]) => [x + a, w.y + b]);
  else if (rise) pts = archPts(W, Hh, rise, 16).map(([a, b]) => [x + a, y0 + b]);
  else pts = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  // view pane
  const c = V.rawUV(V.v(x, w.y, -rec, 0, 0, 1), 0.5, 0.5);
  const ids = pts.map(([a, b]) => V.rawUV(V.v(a, b, -rec, 0, 0, 1), (a - x0) / W, (b - y0) / Hh));
  const seed = w.view ?? ((w.x * 0.13 + w.z * 0.29 + 10) % 1);
  for (const i of [c, ...ids]) { V.S[i * 4] = W; V.S[i * 4 + 1] = Hh; V.S[i * 4 + 2] = seed; }
  for (let i = 0; i < ids.length; i++) V.otri(c, ids[i], ids[(i + 1) % ids.length]);
  K.mat(mix(trim, 0xffd8a0, 0.35), 'wood');
  for (let i = 0; i < pts.length; i++) {
    const [a, b] = pts[i], [d, e] = pts[(i + 1) % pts.length];
    const mx = (a + d) / 2 - x, my = (b + e) / 2 - w.y;
    K.face([[a, b, 0], [d, e, 0], [d, e, -rec], [a, b, -rec]], [-mx, -my, 0.3], [1.05, 1.05, 1.25, 1.25]);
  }
  if (rise || w.round) {
    K.mat(s.wall, s.wallTex || 'plaster', s.wallFx || 0);
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length], my = (p[1] + q[1]) / 2, mx = (p[0] + q[0]) / 2;
      if (!w.round && my < y1 - rise) continue;
      K.face([[mx < x ? x0 : x1, my < w.y && w.round ? y0 : y1, 0], [...p, 0], [...q, 0]], [0, 0, 1]);
    }
  }
  const bz = -rec + 0.05;
  if (w.round) {
    K.mat(w.trim ?? PAL.brass, 'plain', F.metal);
    K.push(x, w.y, 0, 0, HP); K.lathe(0, -rec, 0, [[W / 2 + 0.2, rec], [W / 2 + 0.2, rec + 0.05], [W / 2 + 0.12, rec + 0.12], [W / 2 + 0.02, rec + 0.1], [W / 2 - 0.02, rec + 0.03], [W / 2 - 0.02, 0.05]], 32); K.pop();
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; K.ball(x + Math.cos(a) * (W / 2 + 0.12), w.y + Math.sin(a) * (W / 2 + 0.12), 0.13, 0.035, 0.035, 0.03, 6, 4); }
  } else {
    K.mat(trim, 'wood');
    const inner = rise ? [[x1 - 0.04, y0, bz], ...archPts(W - 0.08, Hh - 0.04, rise - 0.04, 16).slice(2).map(([a, b]) => [x + a, y0 + b, bz]), [x0 + 0.04, y0, bz]] : null;
    if (rise) {
      K.sweep(inner, chamferRect(0.09, 0.08, 0.02), { up: [0, 0, 1] });
      K.box(x, y0 + 0.04, bz, W, 0.08, 0.08, { b: 0.02 });
      K.mat(w.frame ?? trim, w.stone ? 'stone' : 'wood');
      const path = [[x1 + 0.09, y0, 0.05], ...archPts(W + 0.18, Hh + 0.09, rise + 0.09, 16).slice(2).map(([a, b]) => [x + a, y0 + b, 0.05]), [x0 - 0.09, y0, 0.05]];
      K.sweep(path, chamferRect(0.2, 0.14, 0.04), { up: [0, 0, 1] });
      K.mat(w.key ?? PAL.brass, 'stone'); K.extrude([[x - 0.1, y1 - 0.06], [x + 0.1, y1 - 0.06], [x + 0.15, y1 + 0.28], [x - 0.15, y1 + 0.28]], 0, 0.18, { back: false });
    } else {
      for (const d of [-1, 1]) { K.box(x + d * (W / 2 - 0.04), w.y, bz, 0.08, Hh, 0.08, { b: 0.015 }); K.box(x, w.y + d * (Hh / 2 - 0.04), bz, W, 0.08, 0.08, { b: 0.015 }); }
      K.mat(w.frame ?? trim, 'wood');
      for (const d of [-1, 1]) K.box(x + d * (W / 2 + 0.08), w.y, 0.04, 0.16, Hh, 0.1, { skip: 'z' });
      K.box(x, y1 + 0.1, 0.06, W + 0.46, 0.2, 0.14, { skip: 'z' });
      K.box(x, y1 + 0.23, 0.09, W + 0.6, 0.07, 0.2, { b: 0.02, skip: 'z' });
    }
    K.mat(w.sill ?? w.frame ?? trim, 'wood');
    K.box(x, y0 - 0.05, -0.03, W + 0.5, 0.1, 0.56, { b: 0.03 });
    K.box(x, y0 - 0.17, 0.04, W + 0.2, 0.14, 0.08, { skip: 'z' });
  }
  // muntins
  K.mat(w.round ? (w.trim ?? PAL.brass) : trim, 'wood', w.round ? F.metal : 0);
  const [nx, ny] = w.panes;
  const topAt = (dx) => (w.round ? Math.sqrt(Math.max(0, (W * W) / 4 - dx * dx)) : rise ? Hh / 2 - rise + rise * Math.sqrt(Math.max(0, 1 - (dx / (W / 2)) ** 2)) : Hh / 2);
  for (let i = 1; i < nx; i++) { const dx = -W / 2 + (i * W) / nx, t = topAt(dx), b = w.round ? -t : -Hh / 2; K.box(x + dx, w.y + (t + b) / 2, bz, 0.055, t - b, 0.06, { b: 0.012 }); }
  for (let j = 1; j < ny; j++) {
    const dy = -Hh / 2 + (j * Hh) / ny; let half = W / 2;
    if (w.round) half = Math.sqrt((W * W) / 4 - dy * dy); else if (rise && dy > Hh / 2 - rise) half = (W / 2) * Math.sqrt(Math.max(0, 1 - ((dy - Hh / 2 + rise) / rise) ** 2));
    K.box(x, w.y + dy, bz + 0.005, half * 2, 0.055, 0.06, { b: 0.012 });
  }
  if (w.curtain) curtains(R, w, w.curtain);
}

function curtains(R, w, o) {
  const { S: K, C } = R, top = Math.min(R.H - 0.5, w.y0 + w.h + 0.32), bot = o.bot ?? w.y0 - 0.4, len = top - bot, span = w.w / 2 + 0.38;
  K.mat(o.rod ?? 0x8a5636, 'wood'); K.rod([w.lx - span - 0.1, top, 0.24], [w.lx + span + 0.1, top, 0.24], 0.03, 0.03, 8);
  K.mat(PAL.brass, 'plain', F.metal); for (const s of [-1, 1]) { K.ball(w.lx + s * (span + 0.15), top, 0.24, 0.065, 0.065, 0.065, 10, 6); K.rod([w.lx + s * (span - 0.05), top, 0], [w.lx + s * (span - 0.05), top, 0.24], 0.02, 0.02, 5); }
  const cw = o.w ?? 0.65;
  for (const s of [-1, 1]) {
    C.mat(o.col, o.tex || 'cloth', F.cloth); C.phase = C.R();
    const tie = o.tie ?? 0.6;
    C.swayFn = (x, y) => { const v = (top - y) / len; return (tie ? Math.max(0, (v - tie) / (1 - tie)) * 0.1 + Math.sin(Math.min(1, v / tie) * Math.PI) * 0.03 : Math.pow(Math.max(0, v), 1.5) * 0.16); };
    const folds = 4;
    C.grid(20, 16, (u, v) => {
      const pinch = tie ? (v < tie ? 1 - 0.58 * Math.pow(v / tie, 1.6) : 0.42 + 0.4 * Math.pow((v - tie) / (1 - tie), 0.8)) : 1 + v * 0.1;
      const edge = w.lx + s * span, xx = edge - s * u * cw * pinch;
      const f = Math.sin(u * Math.PI * 2 * folds);
      return [xx, top - v * len + (v > 0.95 ? f * 0.015 : 0), 0.24 + f * 0.055 * (0.7 + v * 0.5) + 0.02, 0.86 + f * 0.16];
    }, { su: cw * 1.4, sv: len });
    C.swayFn = null;
    if (tie) { K.mat(o.band ?? 0xf0c060, 'cloth'); K.box(w.lx + s * (span - cw * 0.2), top - tie * len, 0.26, cw * 0.52, 0.07, 0.18, { b: 0.03 }); K.ball(w.lx + s * (span - cw * 0.42), top - tie * len - 0.1, 0.33, 0.04, 0.08, 0.04, 8, 5); }
    K.mat(PAL.brass, 'plain', F.metal); for (let i = 0; i <= 4; i++) { K.push(w.lx + s * (span - (i / 4) * cw), top, 0.24, HP); K.torus(0, 0, 0, 0.045, 0.012, 8, 4); K.pop(); }
  }
  if (o.valance) {
    C.mat(o.valance, o.tex || 'cloth', F.cloth);
    const n = Math.max(2, Math.round(span * 2 / 0.9));
    C.grid(n * 10, 4, (u, v) => { const sc = Math.sin(((u * n) % 1) * Math.PI); return [w.lx + (u - 0.5) * (span * 2 + 0.12), top + 0.08 - v * (0.18 + 0.2 * sc), 0.36 + sc * 0.04 * v, 1.02 - v * 0.15 + Math.sin(v * 9) * 0.04]; }, { su: span * 2, sv: 0.35 });
  }
}
