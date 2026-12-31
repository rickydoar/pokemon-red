import * as THREE from 'three';
import { clamp, lerp, smooth, damp, fbm, rng } from '../../../../../core.js';
import { G } from '../../../../../state.js';
import { QUALITY, POST } from '../../../../../hd/shared.js';
import { rgb, mix } from '../../../../../hd/town/kit.js';
import { surfaceNets, heightGrid, f3, Mesh3 } from '../../../../../hd/cave/geo.js';
import { paint } from '../../../../../hd/cave/scene.js';
import { cluster } from '../../../../../hd/cave/forms.js';
import { FLOORS } from '../../../../dungeons/floors.js';
import { has } from '../../util.js';
import { FoamScene } from '../../scene/foam-scene.js';
import { ICE, GEM, V, icicle, spike, drift, lump, seracs, slab } from '../../scene/foam-forms.js';
import { waterMat } from '../../scene/foam-torrent.js';
import { count, seaView } from '../../scene/foam-fx.js';
import { stairsUp, stairsDown, floorMarker, seaMouth } from '../../scene/foam-stairs.js';
import { SPOTS, HOIST } from './layout.js';
import { carve, gate, WATER_Y } from './scene/shape.js';
import { waterSheet } from './scene/props.js';
import { PLANS } from './scene/plans.js';

// Scenery of the added floors of the Seafoam Islands, built with the same kit as B4F (../../scene/seafoam.js).

function palette(plan) {
  const Z = plan.zones.map(([x, z, r, wall, gem, bounce]) => ({ x, z, r, wall: rgb(wall), gem, bounce }));
  const at = (x, z) => { let best = Z[0], bd = 1e9; for (const q of Z) { const d = Math.hypot(x - q.x, z - q.z) / q.r; if (d < bd) { bd = d; best = q; } } return best; };
  const tint = (x, z) => {
    let r = 0, g = 0, b = 0, w = 0;
    for (const q of Z) { const d = ((x - q.x) ** 2 + (z - q.z) ** 2) / (q.r * q.r), c = 1 / (d * d + 0.05); r += q.wall[0] * c; g += q.wall[1] * c; b += q.wall[2] * c; w += c; }
    return [r / w, g / w, b / w];
  };
  return { Z, at, tint };
}

function shell(C, plan, pal) {
  const S = C.S, { x0, z0, w, d } = S.box, q = clamp(Math.sqrt(QUALITY.k), 0.75, 1.1);
  const v0 = surfaceNets(C.shell, { x0, y0: -5, z0, w, h: S.top + 12, d, s: 0.85 / q }, S.sdf, (x, z) => S.W.at(x, z) < 7, [1, 1, 1]);
  const deep = rgb(plan.deep || 0x1c3a90), rock = rgb(plan.stoneCol || 0x6a7090);
  paint(C.shell, v0, (x, y, z, nx, ny, nz, o) => {
    const a1 = -S.sdf(x + nx * 1.2, y + ny * 1.2, z + nz * 1.2) / 1.2, a2 = -S.sdf(x + nx * 3, y + ny * 3, z + nz * 3) / 3;
    const open = clamp(a1 * 0.5 + a2 * 0.6, 0, 1), ao = lerp(0.5, 1.1, open) * lerp(0.75, 1, smooth(-0.5, 2.5, y));
    let c = mix(pal.tint(x, z), deep, smooth(6, 20, y) * 0.6);
    const g = S.grottoK(x, z);
    const st = plan.stone ? plan.stone * smooth(0.45, 0.6, f3(x * 0.06 + 40, y * 0.15, z * 0.06)) * (1 - smooth(5, 11, y)) : 0;
    if (st) c = mix(c, rock, st);
    o[0] = c[0] * ao; o[1] = c[1] * ao; o[2] = c[2] * ao;
    const seep = smooth(0.5, 0.72, f3(x * 0.07 + 20, y * 0.12, z * 0.07));
    o[3] = 0.8 * (1 - g); o[4] = 0; o[5] = seep * 0.7 + (1 - open) * 0.3 + g * 0.4 + smooth(0.2, -0.6, ny) * 0.12;
    o[6] = st > 0.05 ? -st : 0.6 * smooth(0.5, 0.72, f3(x * 0.1, y * 0.05 + 9, z * 0.1));
  });
  const v1 = heightGrid(C.floor, { x0, z0, w, d, s: QUALITY.low ? 0.9 : 0.6 }, S.floorRaw, (x, z) => S.W.at(x, z) < 4, [1, 1, 1]);
  const snow = rgb(plan.floorCol || 0xa8c0e8);
  paint(C.floor, v1, (x, y, z, nx, ny, nz, o) => {
    const e = S.W.at(x, z), ao = lerp(1, 0.65, smooth(-3.5, 1, e)) * lerp(1, 0.5, smooth(-0.6, -2.5, y));
    const c = mix(snow, pal.tint(x, z), 0.12 + fbm(x * 0.1, z * 0.1, 2) * 0.15);
    o[0] = c[0] * ao; o[1] = c[1] * ao; o[2] = c[2] * ao;
    const pd = S.pitD(x, z);
    o[3] = S.snow(x, z); o[4] = pd < 0.3 ? 0 : Math.max(smooth(0.55, 0.8, ny), y < -0.1 ? 0.6 : 0);
    o[5] = (1 - smooth(-2, 0.5, Math.min(S.poolD(x, z), S.runD(x, z)))) * 0.35 + S.grottoK(x, z) * 0.5 + (1 - smooth(0, 2, pd)) * 0.4; o[6] = 0.3;
  });
}

function scatter(C, plan, pal, D) {
  const { S, R } = C, r = (a, b) => C.r(a, b), B = S.box;
  const rx = () => r(B.x0 + 6, B.x0 + B.w - 6), rz = () => r(B.z0 + 6, B.z0 + B.d - 6);
  const kq = clamp(QUALITY.k, 0.5, 1.3);
  const ok = (x, z, m = 1) => S.grottoK(x, z) < 0.3 && S.gateD(x, z) > 1.5 && S.wetD(x, z) > m && S.pitD(x, z) > m && S.siteD(x, z) > 1.5 && !(S.sideD(x, z) < 3 && S.mainD(x, z) > 1);
  let nG = 0, nS = 0, nD = 0, nL = 0;
  for (let i = 0; i < 5000; i++) {
    const x = rx(), z = rz(), w = S.W.at(x, z);
    if (w < -3.5 || w > -0.5 || S.walkD(x, z) < 0.8 || !ok(x, z, 1.5) || !C.free(x, z, 1.2)) continue;
    const [gx, gz] = S.W.grad(x, z), y = S.floor(x, z), roll = R(), Z = pal.at(x, z);
    if (roll < 0.22 && nG < 18 && C.free(x, z, 3)) {
      C.gemsAt(x, y + 0.1, z, r(1.1, 2.4), R() < 0.75 ? Z.gem : GEM.ice, [-gx * 0.6, 1, -gz * 0.6], { n: 7 }); C.claim(x, z, 3.5); nG++;
    } else if (roll < 0.55 && nS < 28 * kq) {
      const h = r(1.3, 4.2), rad = h * r(0.16, 0.24);
      spike(C.ice, x, y, z, h, rad);
      for (let k = 0; k < 3; k++) { const a = r(0, 6.28), q = rad * r(1.5, 2.6), px = x + Math.cos(a) * q, pz = z + Math.sin(a) * q; if (S.walkD(px, pz) > 0.2) spike(C.ice, px, S.floor(px, pz), pz, h * r(0.25, 0.55), rad * 0.5); }
      C.claim(x, z, 1.6); nS++;
    } else if (roll < 0.85 && nD < 36 * kq && S.poolD(x, z) > 0.5) {
      const s = r(1.5, 3.2); drift(C.ice, x + gx * 0.5, y - 0.1, z + gz * 0.5, s, s * r(0.25, 0.4), s * 0.6, Math.atan2(gx, gz)); C.claim(x, z, s * 0.7); nD++;
    } else if (nL < 30 * kq) {
      const s = r(0.5, 1.2); lump(C.ice, R, x + gx * 0.4, y + s * 0.2, z + gz * 0.4, s * 1.2, s * 0.8, s, plan.stone ? plan.stoneCol : ICE.blue, { stone: !!plan.stone }); C.claim(x, z, s); nL++;
    }
  }
  for (let i = 0, n = 0; i < 5000 && n < 26 * kq; i++) {
    const x = rx(), z = rz(), w = S.W.at(x, z);
    if (w < -0.6 || w > 0.8 || S.walkD(x, z) < 2 || !ok(x, z) || !C.free(x, z, 1.5)) continue;
    const [gx, gz] = S.W.grad(x, z), h = Math.min(S.H.at(x, z) * 0.8, r(3, 9));
    seracs(C.ice, R, x + gx * 0.8, Math.max(S.floor(x, z), -1), z + gz * 0.8, h, r(1.2, 2.2), gx, gz, { col: mix(pal.at(x, z).wall, ICE.deep, 0.5), glow: r(0.05, 0.3) });
    C.claim(x, z, 2.8); n++;
  }
  for (let i = 0, n = 0; i < 6000 && n < 70 * kq; i++) {
    const x = rx(), z = rz(), cd = S.walkD(x, z);
    if (cd < 0.7 || cd > 3 || S.W.at(x, z) > -1 || !ok(x, z) || !C.free(x, z, 0.6) || S.poolD(x, z) < 0.3) continue;
    const y = S.floor(x, z), roll = R();
    if (roll < 0.45) { const s = r(1.4, 2.4); if (cd < 1.3) continue; drift(C.ice, x, y - 0.05, z, s, s * 0.25, s * 0.7, r(0, 3)); }
    else if (roll < 0.7) { const s = r(0.3, 0.7); slab(C.ice, R, x, y - 0.2, z, s, s * 1.6, s * 0.6, { taper: 0.5, tilt: 1, glow: 0.3 }); }
    else if (roll < 0.85) cluster(C.gems, R, V(x, y, z), V(r(-0.3, 0.3), 1, r(-0.3, 0.3)), r(0.4, 0.9), pal.at(x, z).gem, 5);
    else spike(C.ice, x, y, z, r(0.5, 1.2), r(0.15, 0.25));
    C.claim(x, z, 1); n++;
  }
  for (let i = 0, n = 0; i < 150 && n < 16; i++) {
    const h = pal.Z[(R() * pal.Z.length) | 0], a = r(0, 6.28), y = r(4.5, 8), dx = Math.cos(a), dz = Math.sin(a);
    const [x, z] = S.cast(h.x, y, h.z, dx, dz, 30);
    if (S.grottoK(x, z) > 0.3 || S.gateD(x, z) < 2 || Math.hypot(x - h.x, z - h.z) > 28 || S.sdf(x - dx, y, z - dz) > 0) continue;
    C.gemsAt(x + dx * 0.2, y, z + dz * 0.2, r(1.4, 2.6), pal.at(x, z).gem, [-dx, -0.1, -dz], { n: 6, base: false, power: 1.1 }); n++;
  }
  const sky = (x, z) => C.skyAt.some(([a, b, q]) => Math.hypot(a - x, b - z) < q);
  for (let i = 0, n = 0, max = count(plan.icicles || 220); i < 6000 && n < max; i++) {
    const cx = rx(), cz = rz();
    if (S.W.at(cx, cz) > -1.5 || sky(cx, cz)) continue;
    const m = 4 + ((R() * 5) | 0);
    for (let k = 0; k < m; k++) {
      const x = cx + r(-1.8, 1.8) * (k ? 1 : 0), z = cz + r(-1.8, 1.8) * (k ? 1 : 0), c = S.ceil(x, z);
      if (c < 6.5) continue;
      const l = Math.min(c - 5.5, (k ? r(0.6, 2.2) : r(2.2, 4.5)) * (c > 13 ? 1.4 : 0.8) * (plan.icicles > 300 ? 1.3 : 1));
      icicle(C.ice, x, c, z, l, 0.08 + l * r(0.07, 0.11)); n++;
    }
  }
  for (let i = 0, n = 0, max = count(160); i < 4000 && n < max; i++) {
    const x = rx(), z = rz(), cd = S.walkD(x, z);
    if (cd > 1 || cd < -3 || S.siteD(x, z) < 0.5 || S.pitD(x, z) < 0.8 || S.gateD(x, z) < 0) continue;
    const s = r(0.05, 0.18); lump(C.small, R, x, S.floor(x, z) + 0.02, z, s * 1.3, s * 0.7, s, ICE.pale, { planes: 4, snow: 0.5, glow: 0.2 }); n++;
  }
  for (let i = 0, n = 0, max = count(380); i < 5000 && n < max; i++) {
    const x = rx(), z = rz(); if (S.W.at(x, z) > -1) continue;
    C.mote(x, r(0.6, 7), z, R() < 0.5 ? pal.at(x, z).gem : 0xc0e0ff, { rise: 1.5, drift: 1, k: 1.6 }); n++;
  }
  for (const q of pal.Z) C.lightAt(q.x, 6, q.z, q.bounce, 0.45, q.r * 1.4, { through: true });
  // fill along the tunnels between the halls
  const lit = pal.Z.map((q) => [q.x, q.z]);
  for (const s of D.walk.shapes) for (const [x, z] of s.pts || []) {
    if (lit.some(([a, b]) => Math.hypot(a - x, b - z) < 11)) continue;
    lit.push([x, z]); C.lightAt(x, 4.5, z, pal.at(x, z).bounce, 0.5, 12, { through: true });
  }
}

/** A spot beside a portal, just off the floor, for the floor marker. */
function markerSpot(S, g) {
  for (const back of [1, 2.5, 4, 6]) for (const s of [1, -1]) {
    let l = 2; while (l < 10 && S.walkD(...g.at(-back, s * l)) < 1.2) l += 0.25;
    const [x, z] = g.at(-back, s * l);
    if (l < 10 && S.W.at(x, z) < -0.5 && S.wetD(x, z) > 0.5) return [x, z, g.yaw - s * 0.45];
  }
  return [...g.at(-1, 4.5), g.yaw];
}

function build(ctx) {
  const { A, D } = ctx, f = FLOORS[D.id], plan = PLANS[D.id], pal = palette(plan);
  const gates = [gate(D.portals[f.back], FLOORS[f.prevId] ? 'up' : 'sea'), gate(D.portals[f.next], 'down')];
  const S = carve(D, plan, gates), C = new FoamScene(A, S, S.box, WATER_Y);
  C.R = rng(144 + plan.seed); C.skyAt = [];
  C.U.uDais.value.set(0, 0, 0, 1); C.U.uGrotto.value.set(9999, 9999, 0, 0);
  for (const [x, z, r] of D.spots) C.claim(x, z, r);
  for (const [x, z] of Object.values(SPOTS[D.id])) C.claim(x, z, 2.5);

  const W = { D, extra: [], later: [], after: [] };
  W.extra.push(floorMarker(C, f.floor, f.title, [plan.mark, markerSpot(S, gates[1])]));
  for (const g of gates) {
    if (g.kind === 'sea') { W.extra.push(seaMouth(C, ...g.at(13), seaView(C.U, 22, 16))); for (let o = 0; o < 14; o += 3) C.claim(...g.at(o), 5); }
    else if (g.kind === 'up') stairsUp(C, g);
    else stairsDown(C, g);
  }
  plan.dress(C, W);
  scatter(C, plan, pal, D);
  shell(C, plan, pal);

  // ice crust over the hoist brake until it is freed
  const crust = new Mesh3(256);
  if (plan.crust) for (let i = 0; i < 7; i++) spike(crust, plan.crust[0] + C.r(-0.6, 0.6), 0, plan.crust[1] + C.r(-0.6, 0.6), C.r(1, 2), 0.35, { glow: 0.5 });
  C.finish(W.extra);
  const U = C.U;
  Object.assign(U, { uFlow: { value: new THREE.Vector4(plan.flow?.[0] || 0, 0, plan.flow?.[1] || 0, 0) }, uPit: { value: new THREE.Vector4() } });
  if (!S.water.empty) {
    const mat = waterMat(U, plan.flow?.[2] ?? -9999);
    C.root.add(waterSheet(S, mat), ...W.later.map((fn) => fn(mat)));
  }
  for (const fn of W.after) C.root.add(fn(C));
  const seal = crust.n ? new THREE.Mesh(crust.geometry(), C.iceMat) : null;
  if (seal) C.root.add(seal);
  A.scene.add(new THREE.HemisphereLight(0xc8dcff, 0x5870a0, 1.6));

  const st = { age: -1, flare: 0 };
  const burst = (x, z, radius, rise, flare) => {
    U.uBurst.value.set(x, 0, z, 0); U.uBurstK.value.set(radius, 0.8, rise, 0); U.uFlare.value.set(x, 1, z, flare);
    st.age = 0; st.flare = flare; C.burst.visible = true;
  };
  const sync = () => {
    const on = has(HOIST) ? 1 : 0;
    U.uGate.value.set(on, 1 - on, 1, 1);
    if (seal) seal.visible = !on;
  };
  sync();
  ctx.foam = { burst, sync };

  const solidAt = (x, z) => { let d = 99; for (const [a, b, r] of C.blockers) d = Math.min(d, Math.hypot(x - a, z - b) - r); return d; };
  A.caveD = (x, z) => Math.max(Math.min(S.walkD(x, z), S.W.at(x, z) + 1.5), -solidAt(x, z));
  C.reflectAlso = () => G.player?.h?.obj;
  U.uCvFollowC.value.setRGB(0.16, 0.2, 0.28);
  let pull = 1, tilt = 0, fresh = true;
  const dir = new THREE.Vector3(), cut = U.uCvCut.value, fol = U.uCvFollow.value, sn = U.uSnow.value;
  sn.x = plan.snow ?? 0.4;
  A.arrive = () => { sync(); fresh = true; st.age = -1; U.uBurst.value.w = -1; U.uFlare.value.w = 0; C.burst.visible = false; };

  A.updaters.push((dt, t, cam) => {
    sync();
    U.uFlow.value.y += dt * (0.3 + U.uFlow.value.x * 6.5);
    if (st.age >= 0) {
      st.age += dt; U.uBurst.value.w = st.age; U.uFlare.value.w = st.flare * Math.max(0, 1 - st.age / 2.2) ** 2;
      if (st.age > 3.5) { st.age = -1; U.uBurst.value.w = -1; U.uFlare.value.w = 0; C.burst.visible = false; }
    }
    sn.z += dt * 0.9; sn.w += dt * 0.35;
    const P0 = G.area === A && G.player ? G.player : null;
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
    let hall = 0;
    for (const [x, z, r] of plan.big || []) hall = Math.max(hall, 1 - smooth(r * 0.6, r * 1.3, Math.hypot(P0.x - x, P0.z - z)));
    const lift = POST.focus > 0 || G.busy ? 0 : hall * 0.06 * (1 - smooth(0.3, 0.6, rig.pitch));
    tilt = fresh || dt <= 0 ? lift : damp(tilt, lift, 2, dt); fresh = false;
    if (tilt > 0.001) { cam.rotateX(tilt); cam.updateMatrixWorld(); }
  });
}

const scene = (id) => ({
  shell: false, doors: false, table: SPOTS[id], build,
  events: {
    hoist(_, ctx) { const at = PLANS[id].crust; if (at) ctx.foam?.burst(at[0], at[1], 4, 3, 1); ctx.foam?.sync(); },
  },
});

export default Object.fromEntries(Object.keys(PLANS).map((id) => [id, scene(id)]));
