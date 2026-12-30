import * as THREE from 'three';
import { G } from '../../../state.js';
import { damp, rand, clamp, ease } from '../../../core.js';
import { DOCK, WATER_Y } from '../../../hd/layout.js';
import * as WG from '../../../hd/world/geo.js';
import { buildCivic } from '../../../hd/world/civic.js';
import * as cv from '../../../hd/world/civic/common.js';
import { lantern } from '../../../hd/town/parts.js';
import { BADGES } from '../../../data.js';
import { glow } from '../../../hd/play/kit.js';
import { GYM } from '../../anchors.js';
import { portalOpen } from '../../route.js';
import { FX, CFX, TAU, geo, solid, Q } from './kit.js';
import { makeSite, plaque, rope, veil, flagstones } from './sitekit.js';
import { southGate, eastGate } from './roads.js';
import { diglettCave, ceruleanCave } from './caves.js';
import { viridianGym, gymLeaf, gymLock, DOOR } from './gym.js';
import { buildCreature, seaOf, WATERLINE } from './mount.js';
import { fxOf } from './fx.js';

// Structures at the seven places where the later campaign leaves the first chapter's overworld.

// ---------------- Pallet pier ----------------
function buoy(col) {
  return solid(geo('buoy' + col, (K) => {
    K.mat(col, 'plain', FX.gloss); K.lathe(0, -0.4, 0, [[0.35, 0], [0.6, 0.4], [0.55, 0.8]], 14);
    K.col(0xfff6ea); K.lathe(0, 0.4, 0, [[0.55, 0], [0.42, 0.35]], 14);
    K.col(col); K.lathe(0, 0.75, 0, [[0.42, 0], [0.3, 0.2], [0, 0.22]], 14);
    K.mat(0x3d4350, 'plain', FX.gloss); for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; K.rod([Math.cos(a) * 0.3, 0.9, Math.sin(a) * 0.3], [Math.cos(a) * 0.08, 2.0, Math.sin(a) * 0.08], 0.03, 0.03, 4); }
    K.mat(col, 'plain', FX.gloss); K.lathe(0, 2.3, 0, [[0.18, 0], [0, 0.4]], 8);
    K.mat(0xffd080, 'plain', CFX.pulse); K.phase = col % 7 / 7; K.ball(0, 2.12, 0, 0.16, 0.18, 0.16, 10, 7);
  }));
}

function pier(S) {
  // frame at the end of the pier, +Z back toward town
  const K = S.K, hw = DOCK.hw, wy = WATER_Y - DOCK.y, WOOD = 0x8a6040;
  // a boarding stage below the ladder
  for (let i = 0; i < 6; i++) { K.mat(K.vary(0xbf8c5c, 0.08), 'wood'); K.box(0, wy + 0.45, -0.35 - i * 0.36, 3.6, 0.1, 0.33, { b: 0.02 }); }
  K.mat(0x2f6aa8, 'plain', CFX.enamel); for (const s of [-1, 1]) K.rod([s * 1.3, wy + 0.15, -0.2], [s * 1.3, wy + 0.15, -2.3], 0.28, 0.28, 10, { bottom: true });
  for (let i = 0; i < 2; i++) { K.mat(K.vary(0xb88858, 0.06), 'wood'); K.box(0, -0.2 - i * 0.22, -0.25 - i * 0.3, 1.2, 0.08, 0.32, { b: 0.02 }); }
  // arch over the end of the pier
  for (const s of [-1, 1]) {
    const x = s * (hw + 0.45);
    K.mat(WOOD, 'wood'); K.cyl(x, wy - 3, 0.2, 0.2, 0.17, 3 - wy + 3.9, 10, { k0: 0.5 });
    K.mat(0xdcc08a, 'rope'); for (let i = 0; i < 4; i++) K.cyl(x, 1.2 + i * 0.07, 0.2, 0.22, 0.22, 0.06, 10, { b: 0 });
    K.mat(WOOD, 'wood'); K.beam([x, 2.9, 0.2], [x - s * 0.8, 3.7, 0.2], 0.14, 0.14);
    K.mat(0xe8b44c, 'plain', FX.gloss); K.ball(x, 4.05, 0.2, 0.16, 0.16, 0.16, 8, 6);
    // life ring
    K.push(x, 1.9, 0.45);
    for (let i = 0; i < 8; i++) { K.mat(i % 2 ? 0xfff6ea : 0xe8452e, 'plain', FX.gloss); K.push(0, 0, 0, 0, 0, (i * Math.PI) / 4); K.torus(0, 0, 0, 0.3, 0.09, 4, 8, Math.PI / 4); K.pop(); }
    K.pop();
    cv.flagPole(S, x, 4.1, 0.2, 1.6, 1.5, 0.6, s < 0 ? 0xe8603a : 0x3a8ad8, { pennant: true, r: 0.04, pole: WOOD });
  }
  K.mat(WOOD, 'wood'); K.box(0, 3.75, 0.2, hw * 2 + 1.8, 0.26, 0.26, { b: 0.04 });
  plaque(S, 'CINNABAR ISLAND', 0, 3.2, 0.36, 3.0, 0.62, { bg: '#b8452e', fg: '#fff2d8', edge: '#ffc860', both: true });
  // painted wave on the deck
  K.mat(0x3a8ad8, 'plain');
  for (let i = 0; i < 3; i++) for (let j = 0; j < 8; j++) { const x0 = -1.2 + j * 0.3, f = (x) => 2.6 + i * 0.35 + Math.sin(x * 4 + i) * 0.08; K.face([[x0, 0.012, f(x0)], [x0 + 0.3, 0.012, f(x0 + 0.3)], [x0 + 0.3, 0.012, f(x0 + 0.3) + 0.12], [x0, 0.012, f(x0) + 0.12]], [0, 1, 0]); }
  rope(K, [-1.6, wy + 0.9, -2.2], [1.6, wy + 0.9, -2.2], 0.15);
  K.mat(WOOD, 'wood'); for (const s of [-1, 1]) K.cyl(s * 1.6, wy + 0.4, -2.2, 0.08, 0.08, 0.6, 6);

  // channel buoys leading out to sea
  const sea = seaOf(S.A.slice?.water), marks = [];
  [[-5, -12], [5, -12], [-7, -28], [7, -28], [-9, -48], [9, -48]].forEach(([x, z], i) => {
    const b = S.add(buoy(i % 2 ? 0x3aa860 : 0xe8503a)); b.position.set(x, wy, z); marks.push([b, S.wx(x, z), S.wz(x, z), i]);
  });
  // the mount waits offshore once Surf is known
  const C = buildCreature(); C.root.position.set(3.6, wy - WATERLINE, -5); C.root.rotation.y = -0.6; S.when(true, C.root);
  const ring = glow('ring', 0xa8e8ff, 2.6, { flat: true, power: 0.8, a: 0.5 }); ring.position.set(3.6, wy + 0.1, -5); S.when(true, ring);
  let t0 = 0;
  S.tick((dt, t) => {
    for (const [b, x, z, i] of marks) { b.position.y = wy + (sea ? sea.height(x, z) : 0) + Math.sin(t * 1.4 + i) * 0.06; b.rotation.set(Math.sin(t + i) * 0.08, 0, Math.sin(t * 1.2 + i * 2) * 0.1); }
    if (C.root.visible) {
      C.root.position.y = wy - WATERLINE + Math.sin(t * 2) * 0.06; C.animate(dt, 0, 0);
      ring.scale.setScalar(2.2 + ((t * 0.5) % 1) * 1.2); ring.a = 0.5 * (1 - ((t * 0.5) % 1));
      if ((t0 -= dt) < 0) { t0 = 2; S.A.slice?.water?.ripple?.(S.wx(3.6, -5), S.wz(3.6, -5), 0.6); }
    }
  });
  S.launch = { x: S.wx(0, -5), z: S.wz(0, -5), yaw: S.ry + Math.PI, wait: C.root };
}

// ---------------- League gate ----------------
function leagueGate(S) {
  // frame of the existing gate: doors at z = -1.9, stairs end at z = 4.5
  const K = S.K, base = 1.0, GOLD = 0xeab648, NAVY = 0x2c346e;
  // badge stele on the side away from the guard
  const sx = 4.3, sz = 6.6;
  S.at(sx, sz, -0.35, (k) => {
    k.mat(0x8e8690, 'stone'); k.box(0, 0.1, 0, 2.3, 0.6, 0.9, { b: 0.06, ao: 0.3 });
    k.mat(0xd6cbb8, 'stone'); k.box(0, 1.3, 0, 1.9, 1.9, 0.5, { b: 0.06, ao: 0.15 });
    k.mat(NAVY, 'plain', CFX.enamel); k.box(0, 1.25, 0.26, 1.6, 1.0, 0.04, { b: 0.01 });
    k.mat(GOLD, 'plain', FX.gloss); k.box(0, 2.3, 0, 2.1, 0.14, 0.66, { b: 0.03 });
    k.mat(0x3c4a9a, 'plain', CFX.enamel); k.extrude([[-1.05, 2.37], [1.05, 2.37], [0, 2.95]], -0.3, 0.3, { b: 0.04 });
    plaque(S, 'BADGES', 0, 2.0, 0.27, 1.3, 0.3, { bg: '#2c346e', fg: '#ffd878', frame: GOLD, tex: 'plain', fx: FX.gloss, f: 0.04, d: 0.04, px: 64 });
    for (let i = 0; i < 8; i++) { k.mat(0x141830, 'plain'); cv.disc(k, -0.57 + (i % 4) * 0.38, i < 4 ? 1.47 : 1.03, 0.27, 0.15, 0.03, 8, 0); }
  });
  S.rect(sx, sz, 1.15, 0.45, -0.35);
  const gems = BADGES.slice(0, 8).map(([id, , col], i) => {
    const m = solid(geo('gem' + id, (k) => cv.gem(k, cv.polyPts(0.13, i % 2 ? 6 : 8), 0.06, new THREE.Color(col).getHex(), CFX.lamp)), { cast: false });
    const g = new THREE.Group(); g.position.set(sx, S.gy(sx, sz), sz); g.rotation.y = -0.35; m.position.set(-0.57 + (i % 4) * 0.38, i < 4 ? 1.47 : 1.03, 0.33); g.add(m); S.add(g);
    return [id, g];
  });

  // once earned, the great doors stand open on a hall of light
  const open = new THREE.Group();
  const v = veil(7.8, 10.9, 0xffc070, { power: 1.0 }); v.position.set(0, base, -0.85); open.add(v);
  open.add(S.piece((k) => {
    for (const s of [-1, 1]) {
      k.push(s * 3.9, base, -0.8, s * 1.1);
      k.mat(0x5a3a4a, 'boards'); k.box(-s * 0.9, 4.2, 0, 1.8, 8.4, 0.3, { b: 0.04 });
      k.mat(GOLD, 'plain', FX.gloss); for (const y of [1.5, 4, 6.5]) k.box(-s * 0.9, y, 0, 1.7, 0.14, 0.36, { b: 0.02 });
      k.pop();
    }
    k.mat(0xb8323a, 'cloth'); k.box(0, base + 0.05, 0.4, 3.2, 0.03, 2.6, { b: 0 });
  }));
  const halo = glow('halo', 0xffc860, 6, { power: 0.7, a: 0.3 }); halo.position.set(0, base + 4.5, 0.5); open.add(halo);
  S.when(true, open);
  S.motes = { x: S.wx(0, 0), y: S.y + base, z: S.wz(0, 0), col: 0xffd070, open: true };
  let t = 0;
  S.tick((dt) => { if ((t -= dt) > 0) return; t = 0.5; for (const [id, g] of gems) g.visible = !!G.S?.badges?.includes(id); });
}

// ---------------- Viridian Gym ----------------
function gym(S) {
  // frame of the building; the door is on +Z
  const A = S.A, F = A.world.F, b = { id: 'vir_gym', kind: 'gym', ...GYM, build: viridianGym };
  b.fx = Math.sin(b.ry); b.fz = Math.cos(b.ry); b.door = { x: b.x + b.fx * (b.d / 2 + 1.2), z: b.z + b.fz * (b.d / 2 + 1.2) };
  const c0 = A.cols.length, civ = buildCivic({ area: A, F, buildings: [b], G: WG });
  for (let i = c0; i < A.cols.length; i++) { const c = A.cols[i]; c.cam = c.tall > 0; S.cols.push(c); }
  S.root.add(civ.object); S.civic = civ;
  const hd = b.d / 2;
  // paved forecourt
  flagstones(S, hd + 1.6, hd + 9, 1.3, 0xcfc4ae);
  const leaf = geo('gymleaf', gymLeaf), leaves = [];
  for (const s of [-1, 1]) {
    const h = new THREE.Group(), m = solid(leaf); h.position.set(s * DOOR.w / 2, DOOR.y, hd + DOOR.z);
    if (s > 0) m.scale.x = -1;
    h.add(m); S.add(h); leaves.push([h, s]);
  }
  const lock = solid(geo('gymlock', gymLock)); lock.position.set(0, DOOR.y, hd + DOOR.z); S.when(false, lock);
  const v = veil(DOOR.w, DOOR.h, 0xffb060, { arch: false, power: 0.9 }); v.position.set(0, DOOR.y, hd - 0.85); S.when(true, v);
  const lamps = S.piece((k) => { for (const s of [-1, 1]) { k.push(s * 1.72, 0, hd + 0.2); lantern(k, 0, 3.3, 0.25, 1.3, 0x8a6a30); k.pop(); } }, { cast: false });
  S.when(true, lamps);
  let k = 0;
  S.tick((dt) => {
    const P = G.player, near = S.open && P ? 1 - clamp((Math.hypot(P.x - S.p.x, P.z - S.p.z) - 2.5) / 3, 0, 1) : 0;
    k = damp(k, S.open ? 0.25 + near * 0.75 : 0, 4, dt);
    for (const [h, s] of leaves) h.rotation.y = -s * ease.io(k) * 1.5;
  });
}

const BUILD = {
  south: { fn: southGate },
  east: { fn: eastGate },
  dig_w: { fn: diglettCave },
  unknown: { fn: ceruleanCave, far: 320 },
  sea_n: { fn: pier, at: () => [DOCK.x, DOCK.y, DOCK.z1, Math.PI] },
  league: { fn: leagueGate, at: (A) => [WG.LEAGUE_GATE.x, A.world.F.height(WG.LEAGUE_GATE.x, WG.LEAGUE_GATE.z), WG.LEAGUE_GATE.z, WG.LEAGUE_GATE.ry], far: 320 },
  vir_gym: { fn: gym, at: (A, p) => [GYM.x, Math.min(A.world.F.height(GYM.x, GYM.z), A.world.F.height(p.x, p.z)), GYM.z, GYM.ry], far: 320 },
};
export const hasSite = (link) => !!BUILD[link];

/** Lets walkers step onto the short aprons in front of the structures. */
function openApron(A, p) {
  if (!p.apron) return;
  const [hw, v0, v1] = p.apron, c = Math.cos(p.yaw), s = Math.sin(p.yaw), R = Math.hypot(hw, Math.max(Math.abs(v0), Math.abs(v1)));
  (A.aprons ||= []).push({ x: p.x, z: p.z, c, s, hw, v0, v1, R });
  if (A.aprons.length > 1) return;
  const inside = A.inside, L = A.aprons;
  A.inside = (x, z) => {
    if (inside(x, z)) return true;
    if (G.showcase) return false;
    for (let i = 0; i < L.length; i++) {
      const q = L[i], dx = x - q.x, dz = z - q.z;
      if (dx > q.R || dx < -q.R || dz > q.R || dz < -q.R) continue;
      const u = dx * q.c - dz * q.s, v = dx * q.s + dz * q.c;
      if (Math.abs(u) < q.hw && v > q.v0 && v < q.v1) return true;
    }
    return false;
  };
}

export function buildSite(A, p) {
  const B = BUILD[p.link];
  const [x, y, z, ry] = B.at ? B.at(A, p) : [p.x, A.ground(p.x, p.z), p.z, p.yaw];
  const S = makeSite(A, p, x, y, z, ry, p.link.length * 31);
  B.fn(S); S.finish();
  openApron(A, p);
  A.scene.add(S.root);
  if (S.civic) A.world?.cull?.add(S.civic.object, { lod: true, near: 50 });
  const far = (B.far || 220) * (0.7 + 0.3 * Q);
  let check = 0, moteT = 0, shown = null;
  const sync = () => {
    const open = !!G.S && portalOpen(p);
    if (open !== S.open) { S.open = open; S.setOpen(open); }
  };
  sync();
  A.updaters.push((dt, t, cam) => {
    const on = S.root.visible;
    if (on !== shown) { shown = on; for (const c of S.cols) c.off = !on; }
    if (!on || !cam) return;
    const d = Math.hypot(cam.position.x - x, cam.position.z - z);
    S.frame.visible = d < far;
    S.civic?.update(dt, t, cam);
    if (d > 120) return;
    if ((check -= dt) <= 0) { check = 0.5; sync(); }
    for (const f of S.ticks) f(dt, t);
    const M = S.motes;
    if (M && d < 45 && (!M.open || S.open) && (moteT -= dt) <= 0) {
      moteT = 0.25;
      fxOf(A)?.spawn('mote', M.x + rand(-2, 2), M.y + rand(0.3, 3.5), M.z + rand(-2, 2), { vx: rand(-0.3, 0.3), vy: rand(0.2, 0.7), vz: rand(-0.3, 0.3), flut: 0.6, c: M.col, I: 1.8, s: rand(0.08, 0.16), s1: 0.03, life: rand(1.5, 2.5), fin: 0.3 });
    }
  });
  S.sync = sync;
  (A.sites ||= {})[p.link] = S;
  return S.root;
}
