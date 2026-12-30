import * as THREE from 'three';
import { rng, smooth, lerp } from '../../../../core.js';
import { ISLAND, PLANT, plantGround, plantFinds } from '../layout/plant.js';
import { zapdosHere } from '../layout/flags.js';
import { Kit, Q } from './plant/kit.js';
import { plantUniforms, plantMat, fenceMat, signMat } from './plant/mat.js';
import { buildHall } from './plant/hall.js';
import { buildMachines } from './plant/machines.js';
import { buildFloor, buildDais, buildPerimeter, buildClutter, buildOutside, buildFrame } from './plant/yard.js';
import { buildLanding, buildNotice, makeSigns } from './plant/landing.js';
import { makeFx } from './plant/fx.js';

// Scenery of the abandoned Power Plant on its island in k_route9.

const [ix, iz, ihw, ihd] = ISLAND.rect;

/** The concrete deck laid over the terrain. Level when the ground allows it, draped otherwise. */
function makeSite(T) {
  const [x0, z0, x1, z1] = PLANT.yard;
  const nk = plantGround.find((s) => s.rect && !s.cut && s.rect[1] > z1)?.rect || [107, 17, 3, 2];
  const nook = [nk[0] - nk[2], nk[1] - nk[3], nk[0] + nk[2], nk[1] + nk[3]];
  const [lx, lz] = PLANT.landing, ramp = { x0: lx + 1.5, z0: lz - 5, z1: lz + 5 };
  let lo = Infinity, hi = -Infinity;
  for (let x = x0; x <= x1; x += 1) for (let z = z0; z <= z1; z += 1) { const h = T(x, z); lo = Math.min(lo, h); hi = Math.max(hi, h); }
  for (let x = nook[0]; x <= nook[2]; x++) for (let z = nook[1]; z <= nook[3]; z++) hi = Math.max(hi, T(x, z));
  const level = hi - lo < 2.5, Y = hi + 0.08;
  const deck = level ? () => Y : (x, z) => T(x, z) + 0.12;
  const inDeck = (x, z) => (x >= x0 - 0.7 && x <= x1 + 0.7 && z >= z0 - 1.6 && z <= z1 + 0.7) || (x >= nook[0] - 0.7 && x <= nook[2] + 0.7 && z >= z1 && z <= nook[3] + 0.7);
  const inRamp = (x, z) => x >= ramp.x0 && x < x0 - 0.7 && z >= ramp.z0 && z <= ramp.z1;
  const y = (x, z) => {
    if (x < x0 - 0.7 && z >= ramp.z0 - 0.01 && z <= ramp.z1 + 0.01) {
      const g = T(x, z) + 0.06, k = Math.max(0, Math.min(1, (x - ramp.x0) / (x0 - 0.7 - ramp.x0)));
      return Math.max(g, lerp(g, deck(x0, z), k));
    }
    return deck(x, z);
  };
  return { x0, z0, x1, z1, nook, ramp, level, Y, y, covers: (x, z) => inDeck(x, z) || inRamp(x, z) };
}

let built = null;

export default {
  reserve(ctx) {
    for (let x = ix - ihw; x <= ix + ihw; x += 8) for (let z = iz - ihd; z <= iz + ihd; z += 8) ctx.take(x, z, 7);
  },

  build(ctx) {
    const t0 = performance.now();
    const { A, D, F } = ctx, T = F.height, site = makeSite(T);
    const [dx, dz, dr] = PLANT.dais, daisH = 0.3;
    const floor = (x, z) => (site.covers(x, z) ? site.y(x, z) : T(x, z));
    const daisY = floor(dx, dz);

    // Walk on the deck and step up onto the dais.
    const base = A.ground;
    A.ground = (x, z) => {
      if (x < site.ramp.x0 || !site.covers(x, z)) return base(x, z);
      const d = Math.hypot(x - dx, z - dz);
      return d < dr + 0.4 ? Math.max(site.y(x, z), daisY + daisH * smooth(dr + 0.4, dr - 0.6, d)) : site.y(x, z);
    };

    // Keep the terrain's grass from poking through the deck.
    if (F.B) {
      for (let j = 0; j < F.nz; j++) {
        const z = F.z0 + j * F.step; if (z < iz - ihd - 2 || z > iz + ihd + 2) continue;
        for (let i = 0; i < F.nx; i++) {
          const x = F.x0 + i * F.step; if (x < ix - ihw - 2 || x > ix + ihw + 2) continue;
          const h = PLANT.hall, under = site.covers(x, z) || site.covers(x + 1, z) || site.covers(x - 1, z) || site.covers(x, z + 1) || site.covers(x, z - 1)
            || (Math.abs(x - h.x) < h.w / 2 + 1.5 && Math.abs(z - h.z) < h.d / 2 + 1.5) || (x > site.ramp.x0 - 4 && x < site.ramp.x0 + 1 && Math.abs(z - PLANT.landing[1]) < 4);
          if (under) F.B[(j * F.nx + i) * 4] = 0;
        }
      }
      if (F.uniforms?.uFieldB) F.uniforms.uFieldB.value.needsUpdate = true;
    }

    const keep = [...Object.values(PLANT.spots), ...plantFinds.map((f) => f.at), PLANT.gate, PLANT.landing];
    const signs = makeSigns(), S = new Kit(5), M = new Kit(6), Fk = new Kit(7);
    const kits = { hall: new Kit(11), yard: new Kit(12), mach: new Kit(13), out: new Kit(14) };
    // The hall stands a step above the deck; higher ground behind its front wall stays hidden inside.
    let hallTop = -Infinity;
    for (let x = -1; x <= 1; x += 0.25) for (let z = -1; z <= 1; z += 0.5) hallTop = Math.max(hallTop, T(PLANT.hall.x + (x * PLANT.hall.w) / 2, PLANT.hall.z + (z * PLANT.hall.d) / 2) - (z < 0.5 ? 2.5 : 0));

    const P = {
      A, D, site, terrain: T, floor, waterY: ctx.WATER_Y ?? -0.9, K: kits.hall, F: Fk, M,
      hall: PLANT.hall, hallY: Math.max(hallTop + 0.1, floor(PLANT.hall.x, site.z0) + 0.3),
      yard: PLANT.yard, cx: dx, dais: PLANT.dais, daisH, zapdos: PLANT.spots.zapdos,
      anchors: {}, arcs: [], glows: [], lamps: [], sparks: [], steam: [],
      clear: (x, z, r) => keep.every(([a, b]) => Math.hypot(a - x, b - z) > r + 1.2),
      open: (x, z, r) => D.walk.d(x, z, 6) < -r && Math.hypot(x - dx, z - dz) > dr + r,
      sign(key, x, y, z, w, h) {
        const [u0, v0, u1, v1] = signs.uv[key];
        S.M.copy(P.K.M); S.NM.copy(P.K.NM); S.mat(0xffffff);
        const v = (a, b, u, w_) => S.rawUV(S.v(x + a * w / 2, y + b * h / 2, z, 0, 0, 1), u, w_);
        S.quad(v(-1, -1, u0, v0), v(1, -1, u1, v0), v(1, 1, u1, v1), v(-1, 1, u0, v1));
      },
    };

    buildHall(P, PLANT.hall);
    // apron between deck and hall
    { const h = PLANT.hall, zf = h.z + h.d / 2, y = floor(h.x, site.z0); P.K.mat(0x8c8884, 'plain', 7); P.K.box(h.x, (y + P.hallY) / 2 - 0.5, zf + 0.3, h.w, P.hallY - y + 1, 1.4, { b: 0.05 }); }
    P.K = kits.mach; P.machines = buildMachines(P, PLANT.machines);
    P.K = kits.yard; buildDais(P); buildPerimeter(P, PLANT.gate); buildClutter(P);
    buildFloor(P);
    P.K = kits.out; const free = buildOutside(P, PLANT.gate); buildFrame(P); buildLanding(P, PLANT.landing); buildNotice(P, PLANT.spots.notice);

    // nature on the shore; tall trees only where they frame the hall
    const R = rng(404);
    for (const [k, x, z, s] of [['pine', 86, -50, 1.0], ['tree', 129.5, -46, 0.9], ['pine', 131.5, -36, 1.0], ['birch', 82, -26, 0.7], ['pine', 131.5, -5, 0.8], ['tree', 128, -53, 0.8]]) if (free(x, z, 1.5)) ctx.add(k, x, z, s);
    for (let i = 0; i < 160 * Math.max(0.5, Q); i++) {
      const x = ix + (R() * 2 - 1) * (ihw + 2), z = iz + (R() * 2 - 1) * (ihd + 2), w = D.waterSet.d(x, z, 10);
      if (Math.abs(z - PLANT.landing[1]) < 9 && x < 92) continue;
      if (w > -1.5 && w < 1.5) ctx.add(R() < 0.6 ? 'reeds' : 'rock', x, z, 0.8 + R() * 0.8);
      else if (w >= 1.5 && free(x, z, 1)) ctx.add(['fern', 'flowers', 'bush', 'rock'][i % 4], x, z, 0.7 + R() * 0.6, { tint: 1 + (i % 2) * 2 });
    }

    // camera blockers for the big masses
    const h = PLANT.hall;
    A.rect(h.x, h.z, h.w / 2, h.d / 2, 0, 16 + P.hallY - T(h.x, h.z));
    for (const m of P.machines) A.rect(m.x, m.z, m.hw - 0.5, m.hd - 0.5, 0, m.h + m.y - T(m.x, m.z) - 1);

    const coil = P.coilTop || [dx, daisY, dz];
    const U2 = plantUniforms([dx, daisY, dz, dr], [coil[0], coil[1] - 1, coil[2], 13]);
    U2.uYard.value.set(...PLANT.yard);
    P.machines.slice(0, 6).forEach((m, i) => U2.uOcc.value[i].set(m.x, m.z, m.hw, m.hd));
    const mat = plantMat(U2), root = new THREE.Group(); root.name = 'power-plant';
    let tris = 0;
    const add = (K, m, cast = true, refl = true) => {
      if (!K.n) return;
      tris += K.ni / 3;
      const me = new THREE.Mesh(K.geometry(), m); me.castShadow = cast; me.receiveShadow = true; me.matrixAutoUpdate = false;
      if (!refl) me.userData.noReflect = true;
      root.add(me); K.release();
    };
    add(kits.hall, mat); add(kits.mach, mat); add(kits.out, mat); add(kits.yard, mat, true, false); add(Fk, mat, false, false);
    add(M, fenceMat(), false, false); add(S, signMat(signs.tex), false, false);
    A.scene.add(root);
    const fx = makeFx(P, U2, zapdosHere);
    ctx.part({ object: fx.object, update: fx.update });
    built = { A, root, fx };
    A.plant = { tris, ms: Math.round(performance.now() - t0), charge: () => U2.uCharge.value, burst: () => U2.uBurst.value };
  },

  // Hooked last so handlers from the rest of the route keep working.
  after({ A }) {
    if (!built || built.A !== A) return;
    const { root, fx } = built; built = null;
    A.world?.cull?.add(root, { lod: true, near: 70, far: 320 });
    const ev = A.onEvent, ar = A.arrive;
    A.onEvent = (name, arg) => { fx.event(name, arg); return ev?.(name, arg); };
    A.arrive = (...a) => { fx.sync(); return ar?.(...a); };
  },
};
