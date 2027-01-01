import * as THREE from 'three';
import { clamp, lerp, smooth, damp, fbm, anim, ease, angDiff } from '../../../../core.js';
import { G } from '../../../../state.js';
import { QUALITY, POST } from '../../../../hd/shared.js';
import { rgb, mix } from '../../../../hd/town/kit.js';
import { surfaceNets, heightGrid, f3 } from '../../../../hd/cave/geo.js';
import { paint } from '../../../../hd/cave/scene.js';
import { CameraRig } from '../../../../hd/play/camera.js';
import { cluster } from '../../../../hd/cave/forms.js';
import { FOAM } from '../layout/seafoam.js';
import { has } from '../util.js';
import { legendGone } from '../../../legends/state.js';
import { BOX, WATER_Y, PITS, PIT_R, makeShape, channelD, runnelD } from './foam-shape.js';
import { FoamScene } from './foam-scene.js';
import { landmarks } from './foam-landmarks.js';
import { ICE, GEM, V, icicle, spike, drift, lump, seracs, slab } from './foam-forms.js';
import { makeTorrent } from './foam-torrent.js';
import { iceMat } from './foam-mat.js';
import { count, feather } from './foam-fx.js';
import { frostBoulder, pushPose } from './foam-boulder.js';

// Seafoam Islands: an enclosed glacial cavern seen from a low follow camera. See ../scene.js.

const PIT_KEYS = ['b_cin_ice_w', 'b_cin_ice_e'];
const pitOf = (b) => PIT_KEYS.indexOf(b.key);

// The usual side-on conversation shot crops a bird this size, so Articuno gets a wide one over the player's shoulder.
const converse = CameraRig.prototype.converse;
CameraRig.prototype.converse = function (A, n, again) {
  if (n.id !== 'cin_articuno') return converse.call(this, A, n, again);
  if (this.shot?.n === n && !again) return;
  const P = this.P, back = Math.atan2(P.x - n.x, P.z - n.z), side = Math.sign(angDiff(back, this.yaw)) || 1;
  // keep the throne behind the bird whichever way the player came from
  const yaw = clamp(angDiff(0, back) * 0.6 + side * 0.4, -0.8, 0.8);
  const mid = new THREE.Vector3(lerp(n.x, P.x, 0.3), 1.1, lerp(n.z, P.z, 0.3));
  this.setShot({ n, mid, yaw, pitch: 0.1, dist: this.cam.aspect < 1 ? 14 : 12.5, fov: 50, dof: 0.12, drift: 0.04 });
};

// Per-region colour: [x, z, reach, wall, crystal, bounce]
const ZONES = [
  [0, 46, 12, 0x4a8ad8, GEM.ice, 0x90b8ff],
  [0, 22, 20, 0x3a7ae0, GEM.ice, 0x4a90ff],
  [31, 26, 10, 0x3a9ad0, GEM.aqua, 0x40c8d8],
  [0, -16, 22, 0x3470d8, GEM.azure, 0x4090ff],
  [-33, -9, 11, 0x4068d8, GEM.azure, 0x5070ff],
  [33, -11, 11, 0x3888d8, GEM.aqua, 0x40b0f0],
  [-8, -42, 10, 0x4a68d8, GEM.azure, 0x6070ff],
  [0, -60, 20, 0x4a70e8, GEM.silver, 0x7088ff],
  [36, -40, 8, 0x6a70e0, GEM.violet, 0x9080ff],
].map((q) => ({ x: q[0], z: q[1], r: q[2], wall: rgb(q[3]), gem: q[4], bounce: q[5] }));
const zoneAt = (x, z) => { let best = ZONES[0], bd = 1e9; for (const q of ZONES) { const d = Math.hypot(x - q.x, z - q.z) / q.r; if (d < bd) { bd = d; best = q; } } return best; };
function wallTint(x, z) {
  let r = 0, g = 0, b = 0, w = 0;
  for (const q of ZONES) { const d = ((x - q.x) ** 2 + (z - q.z) ** 2) / (q.r * q.r), c = 1 / (d * d + 0.05); r += q.wall[0] * c; g += q.wall[1] * c; b += q.wall[2] * c; w += c; }
  return [r / w, g / w, b / w];
}

function shell(C) {
  const S = C.S, { x0, z0, w, d } = BOX, q = clamp(Math.sqrt(QUALITY.k), 0.75, 1.1);
  const v0 = surfaceNets(C.shell, { x0, y0: -3, z0, w, h: 31, d, s: 0.85 / q }, S.sdf, (x, z) => S.W.at(x, z) < 7, [1, 1, 1]);
  const deep = rgb(0x1c3a90);
  paint(C.shell, v0, (x, y, z, nx, ny, nz, o) => {
    const a1 = -S.sdf(x + nx * 1.2, y + ny * 1.2, z + nz * 1.2) / 1.2, a2 = -S.sdf(x + nx * 3, y + ny * 3, z + nz * 3) / 3;
    const open = clamp(a1 * 0.5 + a2 * 0.6, 0, 1), ao = lerp(0.5, 1.1, open) * lerp(0.75, 1, smooth(-0.5, 2.5, y));
    const c = mix(wallTint(x, z), deep, smooth(6, 22, y) * 0.6), g = S.grottoK(x, z);
    o[0] = c[0] * ao; o[1] = c[1] * ao; o[2] = c[2] * ao;
    // light seeps through the thinner ice in broad patches and in the hollows
    const seep = smooth(0.5, 0.72, f3(x * 0.07 + 20, y * 0.12, z * 0.07));
    o[3] = 0.8 * (1 - g); o[4] = 0; o[5] = seep * 0.7 + (1 - open) * 0.3 + g * 0.4 + smooth(0.2, -0.6, ny) * 0.12; o[6] = 0.6 * smooth(0.5, 0.72, f3(x * 0.1, y * 0.05 + 9, z * 0.1));
  });
  const fs = QUALITY.low ? 0.9 : 0.6;
  const v1 = heightGrid(C.floor, { x0, z0, w, d, s: fs }, S.floorRaw, (x, z) => S.W.at(x, z) < 4, [1, 1, 1]);
  const snow = rgb(0xa8c0e8);
  paint(C.floor, v1, (x, y, z, nx, ny, nz, o) => {
    const e = S.W.at(x, z), ao = lerp(1, 0.65, smooth(-3.5, 1, e)) * lerp(1, 0.5, smooth(-0.6, -2.5, y));
    const c = mix(snow, wallTint(x, z), 0.12 + fbm(x * 0.1, z * 0.1, 2) * 0.15);
    o[0] = c[0] * ao; o[1] = c[1] * ao; o[2] = c[2] * ao;
    const g = S.grottoK(x, z), pd = S.poolD(x, z);
    o[3] = S.snow(x, z); o[4] = Math.max(smooth(0.55, 0.8, ny), y < -0.1 && S.pitD(x, z) > 0.5 ? 0.6 : 0) * (S.pitD(x, z) < 0.3 ? 0 : 1);
    o[5] = (1 - smooth(-2, 0.5, pd)) * 0.35 + g * 0.5 + (1 - smooth(0, 2, S.pitD(x, z))) * 0.4; o[6] = 0.3;
  });
}

function scatter(C) {
  const { S, R } = C, r = (a, b) => C.r(a, b);
  const dry = (x, z, m = 1) => channelD(x, z) > m && S.pitD(x, z) > m && runnelD(x, z, 0) > 1.5 && runnelD(x, z, 1) > 1.5;
  const ok = (x, z) => z < 54 && S.grottoK(x, z) < 0.3 && !(x > 12 && z < -28 && z > -45 && S.sideD(x, z) < 3);
  const edge = [];
  for (let i = 0; i < 6000; i++) { const x = r(-46, 46), z = r(-84, 54), w = S.W.at(x, z); if (w > -3.5 && w < -0.5 && ok(x, z)) edge.push([x, z]); }
  let nG = 0, nS = 0, nD = 0;
  const kq = clamp(QUALITY.k, 0.5, 1.3);
  for (const [x, z] of edge) {
    if (!dry(x, z, 1.5) || !C.free(x, z, 1.2) || S.walkD(x, z) < 0.8) continue;
    const [gx, gz] = S.W.grad(x, z), y = S.floor(x, z), roll = R(), Z = zoneAt(x, z), wet = S.poolD(x, z) < 0.5;
    if (roll < 0.22 && nG < 30 && C.free(x, z, 3)) {
      C.gemsAt(x, y + 0.1, z, r(1.1, 2.4), R() < 0.75 ? Z.gem : GEM.ice, [-gx * 0.6, 1, -gz * 0.6], { n: 7 }); C.claim(x, z, 3.5); nG++;
    } else if (roll < 0.55 && nS < 45 * kq) {
      const h = r(1.3, 4.2), rad = h * r(0.16, 0.24);
      spike(C.ice, x, y, z, h, rad);
      for (let k = 0; k < 3; k++) { const a = r(0, 6.28), q = rad * r(1.5, 2.6), px = x + Math.cos(a) * q, pz = z + Math.sin(a) * q; if (S.walkD(px, pz) > 0.2) spike(C.ice, px, S.floor(px, pz), pz, h * r(0.25, 0.55), rad * 0.5); }
      C.claim(x, z, 1.6); nS++;
    } else if (roll < 0.85 && nD < 60 * kq && !wet) {
      const s = r(1.5, 3.2); drift(C.ice, x + gx * 0.5, y - 0.1, z + gz * 0.5, s, s * r(0.25, 0.4), s * 0.6, Math.atan2(gx, gz)); C.claim(x, z, s * 0.7); nD++;
    } else {
      const s = r(0.5, 1.2); lump(C.ice, R, x + gx * 0.4, y + s * 0.2, z + gz * 0.4, s * 1.2, s * 0.8, s, ICE.blue); C.claim(x, z, s);
    }
  }
  // seracs break up the walls
  for (let i = 0, n = 0; i < 6000 && n < 40 * kq; i++) {
    const x = r(-46, 46), z = r(-84, 52), w = S.W.at(x, z);
    if (w < -0.6 || w > 0.8 || S.walkD(x, z) < 2 || !ok(x, z) || !C.free(x, z, 1.5) || channelD(x, z) < 1) continue;
    const [gx, gz] = S.W.grad(x, z), h = Math.min(S.H.at(x, z) * 0.8, r(3, 9));
    seracs(C.ice, R, x + gx * 0.8, Math.max(S.floor(x, z), -1), z + gz * 0.8, h, r(1.2, 2.2), gx, gz, { col: mix(zoneAt(x, z).wall, ICE.deep, 0.5), glow: r(0.05, 0.3) });
    C.claim(x, z, 2.8); n++;
  }
  // low drifts and shards along the edge of the path
  for (let i = 0, n = 0; i < 8000 && n < 110 * kq; i++) {
    const x = r(-44, 44), z = r(-74, 54), cd = S.walkD(x, z);
    if (cd < 0.7 || cd > 3 || S.W.at(x, z) > -1 || !ok(x, z) || !dry(x, z, 1) || !C.free(x, z, 0.6) || S.poolD(x, z) < 0.3) continue;
    const y = S.floor(x, z), roll = R();
    if (roll < 0.45) { const s = r(1.4, 2.4); if (cd < 1.3) continue; drift(C.ice, x, y - 0.05, z, s, s * 0.25, s * 0.7, r(0, 3)); }
    else if (roll < 0.7) { const s = r(0.3, 0.7); slab(C.ice, R, x, y - 0.2, z, s, s * 1.6, s * 0.6, { taper: 0.5, tilt: 1, glow: 0.3 }); }
    else if (roll < 0.85) cluster(C.gems, R, V(x, y, z), V(r(-0.3, 0.3), 1, r(-0.3, 0.3)), r(0.4, 0.9), zoneAt(x, z).gem, 5);
    else spike(C.ice, x, y, z, r(0.5, 1.2), r(0.15, 0.25));
    C.claim(x, z, 1); n++;
  }
  // crystals high on the walls
  const hubs = [[0, 40], [-12, 22], [12, 22], [30, 26], [0, -14], [-20, -20], [18, -20], [-33, -9], [33, -11], [-5, -40], [0, -58]];
  for (let i = 0, n = 0; i < 200 && n < 26; i++) {
    const [px, pz] = hubs[(R() * hubs.length) | 0], a = r(0, 6.28), y = r(4.5, 9), dx = Math.cos(a), dz = Math.sin(a);
    const [x, z] = S.cast(px, y, pz, dx, dz, 30);
    if (!ok(x, z) || Math.hypot(x - px, z - pz) > 28 || S.sdf(x - dx, y, z - dz) > 0) continue;
    C.gemsAt(x + dx * 0.2, y, z + dz * 0.2, r(1.4, 2.8), zoneAt(x, z).gem, [-dx, -0.1, -dz], { n: 6, base: false, power: 1.1 }); n++;
  }
  // icicles in clumps under the vault, and curtains along the shoulders
  const sky = (x, z) => C.skyAt.some(([a, b, q]) => Math.hypot(a - x, b - z) < q);
  for (let i = 0, n = 0, max = count(260); i < 5000 && n < max; i++) {
    const cx = r(-44, 44), cz = r(-82, 56), w = S.W.at(cx, cz);
    if (w > -1.5 || sky(cx, cz) || Math.hypot(cx - FOAM.pillar[0], cz - FOAM.pillar[1]) < 7) continue;
    const m = 4 + ((R() * 5) | 0);
    for (let k = 0; k < m; k++) {
      const x = cx + r(-1.8, 1.8) * (k ? 1 : 0), z = cz + r(-1.8, 1.8) * (k ? 1 : 0), c = S.ceil(x, z);
      if (c < 6.5) continue;
      const l = Math.min(c - 5.5, (k ? r(0.6, 2.2) : r(2.2, 4.5)) * (c > 13 ? 1.4 : 0.8));
      icicle(C.ice, x, c, z, l, 0.08 + l * r(0.07, 0.11)); n++;
    }
  }
  // chips of ice on the floor
  for (let i = 0, n = 0, max = count(260); i < 5000 && n < max; i++) {
    const x = r(-40, 40), z = r(-70, 52), cd = S.walkD(x, z);
    if (cd > 1 || cd < -3 || !dry(x, z, 0.8) || Math.hypot(x - FOAM.dais[0], z - FOAM.dais[1]) < 7) continue;
    const s = r(0.05, 0.18); lump(C.small, R, x, S.floor(x, z) + 0.02, z, s * 1.3, s * 0.7, s, ICE.pale, { planes: 4, snow: 0.5, glow: 0.2 }); n++;
  }
  // ambient glitter
  for (let i = 0, n = 0, max = count(600); i < 6000 && n < max; i++) {
    const x = r(-44, 44), z = r(-80, 56); if (S.W.at(x, z) > -1) continue;
    C.mote(x, r(0.6, 7), z, R() < 0.5 ? zoneAt(x, z).gem : 0xc0e0ff, { rise: 1.5, drift: 1, k: 1.6 }); n++;
  }
  for (const q of ZONES) C.lightAt(q.x, 6, q.z, q.bounce, 0.4, q.r * 1.3, { through: true });
  for (const [x, z] of [[-22, -4], [22, -13], [20, 27], [0, -32], [-20, -21], [20, -21], [0, 34]]) C.lightAt(x, 5, z, zoneAt(x, z).bounce, 0.45, 12, { through: true });
}

function build(ctx) {
  const { A, D } = ctx;
  const S = makeShape(D), C = new FoamScene(A, S, BOX, WATER_Y);
  for (const [x, z, r] of D.spots) C.claim(x, z, r);
  for (const k of ['guide', 'sign', 'trainer1', 'trainer2', 'grottoMon']) C.claim(FOAM[k][0], FOAM[k][1], 3);
  for (const [x, z] of PITS) A.circ(x, z, PIT_R - 0.1);
  const extra = landmarks(C);
  scatter(C);
  shell(C);
  C.finish(extra);
  const torrent = makeTorrent(C.U, S, { gem: C.gemMat, ice: (vert) => iceMat(C.U, { key: '-rise', vhead: 'attribute vec4 aF; uniform float uRise;', vert }) });
  C.root.add(torrent.group);
  // a feather left on the dais once Articuno has gone
  const quill = feather(C.U); quill.position.set(FOAM.dais[0], 1.6, FOAM.dais[1]); C.root.add(quill);
  A.scene.add(new THREE.HemisphereLight(0xc8dcff, 0x5870a0, 1.6));

  // boulders lodged in the pits
  const lodged = PITS.map((_, i) => {
    const b = D.blocks.find((q) => q.key === PIT_KEYS[i]); if (!b) return null;
    const o = frostBoulder(C, 11 + i); pushPose(o, b, 1, b.scale || 1, true); o.visible = false; C.root.add(o); return o;
  });

  // ---------- state ----------
  const U = C.U, st = { roost: 1, flare: 0, gust: 0, age: -1 };
  const pits = () => PIT_KEYS.map(has);
  const flown = () => legendGone('articuno');
  const dammed = () => has('cin_dammed') || has('b_cin_torrent');
  const apply = () => {
    const f = U.uFlow.value;
    U.uGate.value.set(smooth(0.1, 0.8, f.x) * (1 - f.z), 1 - torrent.st.pits[0], 1 - torrent.st.pits[1], 0.15 + 0.85 * st.roost + st.gust);
    U.uDais.value.w = 0.1 + 0.9 * st.roost + st.gust * 1.5;
    U.uAurora.value = 0.3 + 0.7 * st.roost + st.gust;
  };
  const sync = () => {
    const p = pits(); torrent.snap(dammed(), p);
    lodged.forEach((o, i) => { if (o) o.visible = p[i]; });
    st.roost = flown() ? 0 : 1; st.flare = st.gust = 0; st.age = -1;
    quill.visible = flown();
    U.uBurst.value.w = -1; U.uFlare.value.w = 0; C.burst.visible = false;
    apply();
  };
  const burst = (x, y, z, radius, swirl, rise, flare = 1) => {
    U.uBurst.value.set(x, y, z, 0); U.uBurstK.value.set(radius, swirl, rise, 0); U.uFlare.value.set(x, y + 1, z, flare);
    st.age = 0; st.flare = flare; C.burst.visible = true;
  };
  sync();
  let fresh = true;
  // Pushed boulders drop into their pits instead of shrinking away.
  const hook = () => {
    for (const [b, v] of A.blockViews || []) {
      if (pitOf(b) < 0 || v.foam || !b.push) continue;
      v.foam = true;
      v.clear = async () => { await anim(1.3, (k) => pushPose(v.obj, b, k, b.scale || 1, true), ease.lin); v.obj.visible = false; lodged[pitOf(b)].visible = true; };
    }
  };
  A.arrive = () => { hook(); sync(); fresh = true; };
  ctx.foam = {
    C,
    dam(n) {
      const p = pits(), i = p[0] !== p[1] ? (p[0] ? 0 : 1) : G.player && G.player.x > 0 ? 1 : 0;
      burst(PITS[i][0], 0, PITS[i][1], n >= 2 ? 9 : 6, 0.6, 4, n >= 2 ? 1.6 : 1.1);
      torrent.st.surge = 1;
      POST.shockwave(n >= 2 ? 0.6 : 0.35);
    },
    articuno() {
      const [x, z] = FOAM.dais;
      burst(x, 0, z, 16, 1.6, 9, 2);
      st.gust = 1;
      POST.flashColor.setRGB(0.7, 0.88, 1); POST.flash = 0.45; POST.shockwave(0.8);
    },
  };

  // ---------- camera ----------
  if (!(A.cam.pitch < 0.5)) A.cam = { pitch: 0.24, dist: 9, minPitch: 0.1, maxDist: 12 };
  const solidAt = (x, z) => { let d = 99; for (const [a, b, r] of C.blockers) d = Math.min(d, Math.hypot(x - a, z - b) - r); return d; };
  // conversation shots may use the open air beyond the path
  A.caveD = (x, z) => Math.max(Math.min(S.walkD(x, z), S.W.at(x, z) + 1.5), -solidAt(x, z));
  C.reflectAlso = () => G.player?.h?.obj;
  U.uCvFollowC.value.setRGB(0.16, 0.2, 0.28);
  let pull = 1, tilt = 0;
  const dir = new THREE.Vector3(), cut = U.uCvCut.value, fol = U.uCvFollow.value;

  A.updaters.push((dt, t, cam) => {
    const p = pits();
    hook();
    torrent.update(dt, dammed(), p);
    lodged.forEach((o, i) => { if (o) o.visible = p[i]; });
    const gone = flown();
    st.roost = damp(st.roost, gone ? 0 : 1, 1.5, dt);
    quill.visible = gone;
    if (gone) quill.position.y = 1.6 + Math.sin(t * 1.5) * 0.12;
    st.gust = Math.max(0, st.gust - dt * 0.3);
    if (st.age >= 0) {
      st.age += dt; U.uBurst.value.w = st.age; U.uFlare.value.w = st.flare * Math.max(0, 1 - st.age / 2.2) ** 2;
      if (st.age > 3.5) { st.age = -1; U.uBurst.value.w = -1; U.uFlare.value.w = 0; C.burst.visible = false; }
    }
    apply();

    const P0 = G.area === A && G.player ? G.player : null, sn = U.uSnow.value;
    if (P0) {
      const roost = 1 - smooth(14, 30, Math.hypot(P0.x - FOAM.dais[0], P0.z - FOAM.dais[1]));
      const want = lerp(0.45, 0.55 + 0.4 * st.roost, roost) * (1 - S.grottoK(P0.x, P0.z) * 0.7);
      sn.x = dt > 0 && dt < 0.5 ? damp(sn.x, Math.min(1, want + st.gust), 2, dt) : want;
    }
    sn.y = st.gust; sn.z += dt * (0.9 + st.gust * 2); sn.w += dt * (0.35 + st.gust * 9);

    if (!P0 || !G.cam) { cut.w = -1; return; }
    fol.set(P0.x, 3.5, P0.z + 0.5, 10);
    if (G.freeCam) { cut.w = -1; return; }
    const L = G.cam.look;
    cut.set(L.x, L.y, L.z, 1);
    if (!cam) return;
    dir.subVectors(cam.position, L); const len = dir.length(); if (len < 0.1) return; dir.divideScalar(len);
    const rig = G.cam;
    if (rig.cur !== undefined && (Math.abs(len - rig.cur) > 0.05 || Math.abs(dir.y - Math.sin(rig.pitch)) > 0.02)) { cut.w = -1; return; }
    let free = len;
    const gap = S.sideD(L.x, L.z) < S.mainD(L.x, L.z) ? 0.6 : 0.9;
    for (let d = 1.2; d <= len + 0.01; d += 0.35) {
      const x = L.x + dir.x * d, y = L.y + dir.y * d, z = L.z + dir.z * d;
      if (S.sdf(x, y, z) > -gap || solidAt(x, z) < 0.5 || y < S.floor(x, z) + 0.4) { free = Math.max(2.2, d - 0.35); break; }
    }
    const want = Math.min(1, free / len);
    pull = want < pull || dt <= 0 ? want : damp(pull, want, 2.5, dt);
    if (pull < 0.999) { cam.position.copy(L).addScaledVector(dir, len * pull); cam.updateMatrixWorld(); }
    // in the great halls the view lifts a little to take in the vault
    const hall = Math.max(1 - smooth(12, 22, Math.hypot(P0.x - FOAM.dais[0], P0.z - FOAM.dais[1])), 0.6 * (1 - smooth(14, 24, Math.hypot(P0.x - FOAM.pillar[0], P0.z - FOAM.pillar[1]))));
    const lift = POST.focus > 0 || G.busy ? 0 : hall * 0.09 * (1 - smooth(0.3, 0.6, rig.pitch));
    tilt = fresh || dt <= 0 ? lift : damp(tilt, lift, 2, dt); fresh = false;
    if (tilt > 0.001) { cam.rotateX(tilt); cam.updateMatrixWorld(); }
  });
}

export default {
  shell: false,
  doors: false,
  build,
  model(A, b) {
    if (b.kind !== 'strength' || !A.foam) return null;
    return frostBoulder(A.foam.C, 11 + Math.max(0, pitOf(b)));
  },
  after(ctx) { ctx.A.foam = ctx.foam; },
  events: {
    dam(n, ctx) { ctx.foam?.dam(n); },
    articuno(_, ctx) { ctx.foam?.articuno(); },
  },
};
