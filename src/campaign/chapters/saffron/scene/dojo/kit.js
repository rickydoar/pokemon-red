import * as THREE from 'three';
import { Kit, mul } from '../../../../../hd/town/kit.js';
import { makeEnv } from '../../../../../hd/light.js';
import { QUALITY } from '../../../../../hd/shared.js';
import { MAX_WIN, MAX_LAMP } from '../../../../../hd/rooms/cozy/mat.js';
import { shafts, Sprites, Blobs } from '../../../../../hd/rooms/cozy/fx.js';
import { dojoUniforms, surfaceMat, artMat, floorMat, FX } from './mat.js';
import { Atlas, crestTexture } from './art.js';

export { FX };
export const HP = Math.PI / 2, TAU = Math.PI * 2;
const Q = QUALITY.k;
export const seg = (n, min = 5) => Math.max(min, Math.round(n * Math.min(1.2, Math.max(0.6, Q))));
export const count = (n) => Math.max(1, Math.round(n * Math.min(1.2, Q)));

/** Hall dimensions. Walls stand just outside the 18 x 28 walkable floor. */
export const HALL = { X: 9.5, N: -14.6, S: 14.2, H: 6.4, bays: [-14.6, -10.4, -6.3, -2.2, 1.9, 6, 10.1, 14.2] };
const FIELD = [5.2, -7.8, 7.8]; // tatami half width, z0, z1
const BEAM = new THREE.Vector3(-0.8, 0.55, -0.22).normalize();

export const C = {
  beam: 0x6a4030, beamD: 0x4e2e24, wood: 0x9a6640, woodL: 0xc8945c, woodP: 0xdcb888, wain: 0x7e5236,
  plaster: 0xd8c4a0, red: 0xa83a2c, redD: 0x7a2a24, lacquer: 0x2e2224, indigo: 0x34406a, gold: 0xd8a448,
  iron: 0x45424a, straw: 0xd0b070, rope: 0xc8a870, linen: 0xeee2c8, leather: 0x8a4a30, stone: 0x9a9288, paper: 0xffc888,
};

/**
 * Build context. K: props that cast shadows, S: shell, O: overhead timbers, E: garden,
 * T: painted surfaces. Props are authored facing +Z.
 */
export function createDojo(ctx) {
  const { A } = ctx;
  const U2 = dojoUniforms();
  const K = new Kit(41), S = new Kit(42), O = new Kit(43), E = new Kit(44), T = new Kit(45);
  const kits = [K, S, O, E, T];
  const atlas = new Atlas(), spans = [], sprites = new Sprites(9), blobs = new Blobs();
  const group = new THREE.Group(); group.name = 'dojo-hall';
  const anims = [], wins = [];
  let nLamp = 0;

  const bg = 0x1c120e;
  Object.assign(A.light.env, makeEnv({
    sunDir: [-0.6, 0.8, 0.4], sunColor: 0xffdcb0, sunPower: 1.9, ambSky: [0.5, 0.45, 0.52], ambGround: [0.42, 0.33, 0.3],
    charFill: [0.16, 0.13, 0.11], fog: bg, fogDensity: 0, cloudShadow: 0, wind: 0.3, shafts: 0, bloom: 1.25, ao: 1.1, grade: 0.85, vignette: 0.16, tint: [1, 1, 1],
  }));
  A.scene.background = new THREE.Color(bg);
  if (A.scene.fog) A.scene.fog = null;
  A.light.sun.shadow.normalBias = 0.025; A.light.sun.shadow.radius = 3;

  U2.uHall.value.set(HALL.X, HALL.N, HALL.S, HALL.H);
  U2.uBeamDir.value.copy(BEAM);
  const set = (u, r, g, b) => U2[u].value.setRGB(r, g, b);
  set('uBeamCol', 1.8, 1.18, 0.6); set('uSky', 0.4, 0.36, 0.46); set('uGnd', 0.34, 0.25, 0.24);
  set('uKey', 0.24, 0.19, 0.15); set('uSpill', 0.34, 0.25, 0.18); set('uShadeT', 0.86, 0.84, 1.1);

  const D = {
    A, ctx, K, S, O, E, T, U2, sprites, blobs, group, wins,
    anim: (f) => anims.push(f),
    at(x, y, z, ry, fn, rx = 0, rz = 0, s = 1) { for (const k of kits) k.push(x, y, z, ry, rx, rz, s); fn(); for (const k of kits) k.pop(); },
    /** Furniture on the floor with a collider and a contact shadow. */
    put(x, z, ry, w, d, fn, o = {}) {
      D.at(x, 0, z, ry, fn);
      if (o.solid !== false) A.rect(x, z, w / 2, d / 2, ry);
      if (o.blob !== 0) blobs.add(x, z, w / 2, d / 2, ry, o.blob ?? 0.4, 0.012);
      ctx.take(x, z, Math.max(w, d) / 2);
    },
    round(x, z, r, fn, o = {}) {
      D.at(x, 0, z, o.ry || 0, fn);
      if (o.solid !== false) A.circ(x, z, r);
      if (o.blob !== 0) blobs.add(x, z, r * 0.75, r * 0.75, 0, o.blob ?? 0.38, 0.012);
      ctx.take(x, z, r);
    },
    world: (x, y, z) => K.world(x, y, z).toArray(),
    lamp(x, y, z, col, r = 4, k = 0.6) {
      if (nLamp >= MAX_LAMP) return null;
      const i = nLamp++, p = K.world(x, y, z), c = new THREE.Color(col).multiplyScalar(k);
      U2.uLampP.value[i].set(p.x, p.y, p.z, r); U2.uLampC.value[i].set(c.r, c.g, c.b);
      return U2.uLampC.value[i];
    },
    glow(x, y, z, col = 0xffa850, size = 1, k = 0.35, flick = 0.06, grp = 0) { sprites.add(3, D.world(x, y, z), col, size, { k, a: flick, grp }); },
    many(kind, n, x, y, z, col, size, o) { sprites.many(kind, n, D.world(x, y, z), col, size, o); },
    /** Painted quad in local XY facing +Z. */
    art(key, paint, x, y, z, w, h, o = {}) {
      const b = T.n; spans.push([b, atlas.tile(key, w / h, paint, o.px ?? 256)]);
      T.mat(o.tint ?? 0xffffff, 'plain', o.fx ?? 0);
      if (o.round) {
        const n = seg(40, 20), c = T.rawUV(T.v(x, y, z, 0, 0, 1), 0.5, 0.5), ids = [];
        for (let i = 0; i <= n; i++) { const a = (i / n) * TAU, q = Math.cos(a), s = Math.sin(a); ids.push(T.rawUV(T.v(x + (q * w) / 2, y + (s * h) / 2, z, 0, 0, 1), 0.5 + q / 2, 0.5 + s / 2)); }
        for (let i = 0; i < n; i++) T.otri(c, ids[i], ids[i + 1]);
        return;
      }
      T.quad(T.rawUV(T.v(x - w / 2, y - h / 2, z, 0, 0, 1), 0, 0), T.rawUV(T.v(x + w / 2, y - h / 2, z, 0, 0, 1), 1, 0), T.rawUV(T.v(x + w / 2, y + h / 2, z, 0, 0, 1), 1, 1), T.rawUV(T.v(x - w / 2, y + h / 2, z, 0, 0, 1), 0, 1));
    },
    flat(key, paint, x, y, z, w, d, o) { D.at(x, y, z, 0, () => D.art(key, paint, 0, 0, 0, w, d, o), -HP); },
    /** Painted cloth. f(u, v) -> [x, y, z, k] with v = 1 at the top. */
    cloth(key, paint, aspect, nu, nv, f, o = {}) {
      spans.push([T.n, atlas.tile(key, aspect, paint, o.px ?? 384)]);
      T.mat(o.tint ?? 0xffffff, 'plain', o.fx ?? 4); T.uo = T.vo = 0; T.us = 1; T.phase = o.phase ?? T.R();
      T.swayFn = o.sway || null;
      T.grid(nu, nv, f, { su: 1, sv: 1 });
      T.swayFn = null; T.phase = 0;
    },
    /** Build geometry that swings from a pivot at local height `top`. */
    swing(top, fn, kit = K) {
      const prev = kit.swayFn, ph = kit.phase, y0 = kit.world(0, top, 0).y, b = kit.n;
      kit.swayFn = null; kit.sway = 0; fn();
      const p = K.R();
      for (let i = b; i < kit.n; i++) { kit.S[i * 4 + 1] = -Math.max(0.001, y0 - kit.P[i * 3 + 1]); kit.S[i * 4 + 3] = p; }
      kit.swayFn = prev; kit.phase = ph;
    },
    /** Opening that lets sunlight in. (x, y, z) is its center; (tx, tz) its tangent with the inward normal (-tz, tx). */
    win(x, y, z, tx, tz, w, h, o = {}) {
      const dir = o.aim ? new THREE.Vector3(x - o.aim[0], y, z - o.aim[1]).normalize() : BEAM.clone();
      wins.push({ x, y, z, tx, tz, w, h, hw: w / 2, hh: h / 2, dir, beam: o.beam ?? 1, panes: o.panes ?? [3, 3], dapple: o.dapple ?? 0.2, spill: o.spill ?? 0.8, round: !!o.round });
    },
  };

  D.finish = () => {
    const lit = wins.slice(0, MAX_WIN);
    lit.forEach((w, i) => {
      const d = w.dir;
      U2.uWinA.value[i].set(w.x, w.y, w.z, w.hw);
      U2.uWinB.value[i].set(w.tx, w.tz, w.hh, w.round ? -1 : 0);
      U2.uWinC.value[i].set(w.panes[0], w.panes[1], w.beam, w.dapple);
      U2.uWinD.value[i].set(d.x, d.y, d.z, w.spill);
      if (!w.beam) return;
      const n = Math.round(w.w * w.h * 16 * Q);
      for (let j = 0; j < n; j++) {
        const u = (K.R() - 0.5) * w.w * 0.9, v = (K.R() - 0.5) * w.h * 0.9, t = 0.5 + K.R() * ((w.y + v) / d.y);
        const p = [w.x + w.tx * u - d.x * t, w.y + v - d.y * t, w.z + w.tz * u - d.z * t];
        if (p[1] > 0.3) sprites.add(0, p, 0xffd890, 0.016 + K.R() * 0.022, { k: 2.2 });
      }
    });
    const mk = (kit, m, cast, name) => { if (!kit.n) return null; const me = new THREE.Mesh(kit.geometry(), m); me.castShadow = cast; me.receiveShadow = true; me.matrixAutoUpdate = false; me.name = name; group.add(me); kit.release(); return me; };
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(HALL.X * 2, HALL.S - HALL.N).rotateX(-HP).translate(0, 0, (HALL.S + HALL.N) / 2), floorMat(U2, crestTexture(), FIELD, [0, 0.4, 2.9]));
    floor.receiveShadow = true; floor.name = 'dojo-floor'; group.add(floor);
    mk(K, surfaceMat(U2), true, 'dojo-props');
    mk(S, surfaceMat(U2), false, 'dojo-shell');
    mk(O, surfaceMat(U2, 'over'), false, 'dojo-rafters');
    const out = mk(E, surfaceMat(U2, 'out'), false, 'dojo-garden'); if (out) out.receiveShadow = false;
    const map = atlas.texture();
    spans.forEach(([b, [u0, v0, u1, v1]], k) => {
      const e = k + 1 < spans.length ? spans[k + 1][0] : T.n;
      for (let i = b; i < e; i++) T.rawUV(i, u0 + T.T[i * 2] * (u1 - u0), v0 + T.T[i * 2 + 1] * (v1 - v0));
    });
    mk(T, artMat(U2, map), false, 'dojo-art');
    for (const m of [shafts(U2, lit, 1.5), sprites.build(U2), blobs.build()]) if (m) { m.name = 'dojo-fx'; group.add(m); }
    return {
      object: group,
      update(dt, t, cam) { for (const f of anims) f(dt || 0, t || 0, cam); },
    };
  };
  return D;
}

// ---------- shared shapes ----------
export const timber = (K, c = C.beam) => K.mat(K.vary(c, 0.06), 'wood');
export const gold = (K) => K.mat(C.gold, 'plain', FX.gold);
export const iron = (K) => K.mat(C.iron, 'plain', FX.metal);
export const lacquer = (K, c = C.lacquer) => K.mat(c, 'plain', FX.lacquer);
export const cloth = (K, c) => K.mat(c, 'cloth', FX.cloth);

/** Box standing on y. */
export const stand = (K, x, y, z, w, h, d, o) => K.box(x, y + h / 2, z, w, h, d, o);

/** Shoji paper in local XY facing +Z. k scales brightness, shade is how much foliage shows through. */
export function paper(K, x, y, z, w, h, k = 1, shade = 1) {
  K.mat(mul(C.paper, k), 'plain', FX.shoji); K.phase = shade;
  K.face([[x - w / 2, y - h / 2, z], [x + w / 2, y - h / 2, z], [x + w / 2, y + h / 2, z], [x - w / 2, y + h / 2, z]], [0, 0, 1]);
  K.phase = 0;
}
