import { FX, sag } from '../../../../../hd/town/kit.js';
import { PAL, lantern } from '../../../../../hd/town/parts.js';
import { crate, barrel } from '../../../../../hd/town/props.js';
import { CAMP as GEAR } from '../../../../../hd/world/regions/pewter/camp.js';
import { jetty, rowboat, fishRack } from '../../../../../hd/world/trails/pewter/props.js';
import { bucket, fishingRod, driftwood } from '../../../../../hd/world/trails/pallet/props.js';
import { noise } from '../../../../../core.js';
import { ROUTE } from '../../layout/route.js';
import { BRIDGE, JETTY, WATER_Y, waterDist, mine } from './plan.js';
import { contours, resample } from './cliffs.js';
import * as T from './props.js';
import { Q } from './rock.js';

// The reservoir shore and the stump of the old bridge to the Power Plant.

const HP = Math.PI / 2;
const OLD = 0x8a6e58, OLD2 = 0x6a5446, RUST = 0x8a5a44;

/** First x east of x0 where the water begins. */
function bank(x0, z) { let x = x0; while (x < x0 + 60 && waterDist(x, z) > 0) x += 0.25; return x; }

function buildBridge(W) {
  const { x: x0, z, hw, len } = BRIDGE, deck = 1.3, end = x0 + len;
  W.site.chunk(0, 0, 0, 0, (C) => {
    const { K } = C;
    const plank = (c = OLD) => K.mat(K.vary(c, 0.12), 'wood');
    // masonry abutment and ramp
    K.mat(0xa89a88, 'masonry'); K.box(x0 + 2, deck - 2.2, z, 6, 4.2, hw * 2 + 1, { b: 0.06, ao: 0.3 });
    K.mat(0xc4b49c, 'stone'); K.box(x0 + 2, deck - 0.08, z, 6.2, 0.2, hw * 2 + 1.2, { b: 0.04 });
    for (let i = 0; i < 4; i++) { K.mat(K.vary(0xb4a48e, 0.06), 'stone'); K.box(x0 - 1.4 - i * 0.7, deck - 0.4 - i * 0.32 - 0.6, z, 0.75, 1.4, hw * 2, { b: 0.04 }); }
    for (const s of [-1, 1]) {
      T.pier(K, x0 - 0.6, deck - 1.5, z + s * (hw + 0.3), 0.9, 3.4);
      K.mat(PAL.iron, 'plain', FX.gloss); K.cyl(x0 - 0.6, deck + 2.05, z + s * (hw + 0.3), 0.08, 0.06, 1.0, 6);
      if (s > 0) { lantern(K, x0 - 0.6, deck + 3.3, z + s * (hw + 0.3), 1.5); W.glow(K, x0 - 0.6, deck + 3.3, z + s * (hw + 0.3), 1.2, [0.3, 0.1, 0.03]); }
      else K.rod([x0 - 0.6, deck + 3.0, z + s * (hw + 0.3)], [x0 - 0.2, deck + 3.5, z + s * (hw + 0.5)], 0.06, 0.05, 6);
    }
    // stone pier in the water
    const px = x0 + 9;
    K.mat(0x9a8e80, 'masonry'); K.box(px, deck - 3.4, z, 1.8, 6, hw * 2 + 0.6, { b: 0.08, ao: 0.4 });
    for (const s of [-1, 1]) K.cyl(px, deck - 6.4, z + s * (hw + 0.3), 0.9, 0.85, 6, 10);
    K.mat(0xbcae98, 'stone'); K.box(px, deck - 0.45, z, 2.2, 0.3, hw * 2 + 1.6, { b: 0.05 });

    // stringers, splintered at different lengths
    const s0 = x0 + 5;
    [[-1.6, 0.5], [-0.5, -1.2], [0.6, 1.6], [1.6, -0.4]].forEach(([o, e]) => {
      plank(OLD2); K.beam([s0, deck - 0.25, z + o], [px + 1, deck - 0.25, z + o], 0.3, 0.36);
      K.beam([px + 1, deck - 0.25, z + o], [end + e, deck - 0.7 - (e > 0 ? 0.6 : 0), z + o * 1.05], 0.28, 0.32);
      K.rod([end + e - 0.1, deck - 0.7 - (e > 0 ? 0.6 : 0), z + o], [end + e + 0.7, deck - 0.9 - (e > 0 ? 0.6 : 0), z + o + 0.1], 0.1, 0.01, 4);
    });
    // decking, gappier toward the break
    for (let x = s0 + 0.2; x < end; x += 0.42) {
      const t = (x - s0) / (end - s0), sagY = x > px + 1 ? ((x - px - 1) / (end - px - 1)) * 0.6 : 0;
      if (t > 0.45 && K.R() < (t - 0.4) * 0.9) continue;
      const w = hw * 2 * (t > 0.5 ? K.rnd(0.5, 1) : 1);
      plank(); K.rbox(x, deck - sagY, z + K.rnd(-0.3, 0.3) * t, 0.38, 0.1, w, K.rnd(-0.1, 0.1) * t, K.rnd(-0.08, 0.08) * t, -sagY * 0.25, { b: 0.015 });
    }
    // truss sides, one snapped
    for (const s of [-1, 1]) {
      const zz = z + s * (hw + 0.1), stop = s < 0 ? end - 1 : px + 0.5, n = Math.round((stop - s0) / 2.5);
      K.mat(RUST, 'plain', FX.gloss);
      K.beam([s0 + 1.2, deck + 2.2, zz], [stop, deck + 2.2 - (s < 0 ? 0.5 : 0), zz], 0.3, 0.32);
      for (let i = 0; i <= n; i++) {
        const x = s0 + 1.2 + ((stop - s0 - 1.2) * i) / n, dy = s < 0 ? (0.5 * i) / n : 0;
        K.beam([x, deck, zz], [x, deck + 2.2 - dy, zz], 0.24, 0.24);
        K.beam([i ? x - (stop - s0 - 1.2) / n : s0, deck, zz], [x, deck + 2.2 - dy, zz], 0.18, 0.2);
      }
      K.beam([stop, deck + 2.2 - (s < 0 ? 0.5 : 0), zz], [stop + 1.8, deck + (s < 0 ? -0.8 : 1.2), zz + s * 0.4], 0.16, 0.18);
    }
    K.mat(RUST, 'plain', FX.gloss); for (const x of [s0 + 1.2, s0 + 3.5]) K.beam([x, deck + 2.2, z - hw - 0.2], [x, deck + 2.2, z + hw + 0.2], 0.26, 0.3);
    for (const s of [-1, 1]) { plank(OLD2); K.beam([s0, deck - 0.1, z + s * (hw + 0.1)], [px + 1, deck - 0.1, z + s * (hw + 0.1)], 0.3, 0.45); }
    // planks and a fallen span in the shallows
    for (let i = 0; i < 6; i++) { plank(); K.rbox(end + K.rnd(-1, 4), WATER_Y + 0.05, z + K.rnd(-3, 1.5), 0.35, 0.08, K.rnd(1.2, 2.6), K.rnd(-0.1, 0.1), K.rnd(0, 3), 0, { b: 0 }); }
    plank(OLD2); K.beam([end + 0.5, deck - 0.6, z - 1], [end + 3.5, WATER_Y - 0.6, z - 2.2], 0.3, 0.3);
    // a lone broken pier further out, marking where the bridge went
    const qx = end + 5.5;
    K.mat(0x948a80, 'masonry'); K.box(qx, WATER_Y - 2, z - 0.6, 1.6, 5.4, 2.6, { b: 0.08, ao: 0.4 });
    K.rbox(qx + 0.1, WATER_Y + 0.9, z - 1.1, 1.4, 0.8, 1.3, 0.1, 0.2, 0.12, { b: 0.06 });
    K.rbox(qx - 0.1, WATER_Y - 0.6, z + 1.4, 1.5, 2.4, 1.2, 0.2, 0, 0.1, { b: 0.06 });
    plank(OLD2); K.beam([qx - 1.5, WATER_Y + 0.9, z - 0.2], [qx + 1.6, WATER_Y + 0.3, z + 0.2], 0.28, 0.3);
    K.mat(PAL.rope, 'rope'); K.tube(sag([end, deck - 0.5, z - hw], [qx, WATER_Y + 0.8, z - 1], 2.2, 10), 0.03, 4);

    // barricade and warnings
    C.put(x0 + 0.6, z, -HP, (c) => { T.barricade(c.K, hw * 2 - 0.4); T.hazard(c.K, 0, 1.75, 0.15, 1.1); c.K.mat(T.DARK, 'wood'); c.K.box(0, 1.0, 0.05, 0.1, 1.2, 0.08); }, deck + 0.02);
    C.put(x0 - 5.2, z + 3.0, -1.1, (c) => T.board(c, 'BRIDGE OUT', { w: 2.0, h: 0.6, y: 1.5, style: T.WARN, roof: false }));
    C.put(x0 - 4.2, z - 3.0, -1.9, (c) => { T.board(c, 'DANGER', { w: 1.6, h: 0.55, y: 1.3, style: { ...T.WARN, bg: '#c83a2a', fg: '#fff4e0', edge: '#fff4e0', shadow: 'rgba(60,0,0,0.5)' }, roof: false }); T.hazard(c.K, 0, 2.15, 0.05, 0.8); });
    C.put(x0 - 1.5, z - 4.4, 0.3, (c) => { for (let i = 0; i < 5; i++) { c.K.mat(c.K.vary(OLD, 0.1), 'wood'); c.K.rbox(0, 0.06 + i * 0.1, (i % 2) * 0.2, 2.4, 0.09, 0.4, 0, i * 0.15, 0, { b: 0 }); } });
    // the stub is solid; the lane at z = 4 stays wide open
    W.A.rect((x0 - 4 + end) / 2, z, (len + 4) / 2, hw + 0.6, 0, 0);
    W.A.circ(qx, z - 0.4, 1.4);
  }, 260);
  for (let x = x0 - 5; x < end + 8; x += 3) W.ctx.take(x, z, 4);
}

function buildJetty(W) {
  const z = JETTY.z, x = bank(40, z) - 1.5, y = Math.max(W.F.height(x, z), WATER_Y + 0.5);
  W.site.chunk(0, 0, 0, 0, (C) => {
    C.put(x, z, HP, (c) => jetty(W, c, 10, 1.2), y);
    C.put(x + 6, z + 2.6, HP + 0.25, (c) => rowboat(c.K, 0xc8583a), WATER_Y + 0.05);
    C.K.mat(PAL.rope, 'rope'); C.K.tube(sag([x + 7.5, y + 0.5, z + 1.25], [x + 7.6, WATER_Y + 0.6, z + 2.2], 0.3, 5), 0.02, 3);
    W.put(C, x - 3, z + 4, HP + 0.3, (k, c) => fishRack(k, c, GEAR.fish), { space: 1.8 });
    W.put(C, x - 2.5, z - 3, 0.4, (k) => { crate(k, 0.7); k.push(0.9, 0, 0.2); barrel(k, 0.9); k.pop(); }, { space: 1.2 });
    W.put(C, x - 1, z + 8, 0.5, (k) => { k.push(0, 0.45, 0, 0, 0, Math.PI - 0.15); rowboat(k, 0x4a7ab0); k.pop(); }, { space: 2.2 });
    W.put(C, x - 1.2, z - 1.8, -HP, (k) => T.ringPost(k), { space: 0.6 });
  }, 220);
  for (let i = -4; i < 12; i += 3) W.ctx.take(x + i, z, 3);
}

export function buildShore(W) {
  const { F, V, D } = W;
  buildBridge(W);
  buildJetty(W);
  const [ax, az] = ROUTE.spots.angler, lane = ROUTE.shore[1];
  const inSurf = (x, z, m = 0) => D.surfSet.d(x, z, 20) < m;

  W.site.chunk(0, 0, 0, 0, (C) => {
    const { K } = C;
    // the angler's corner
    const bx = bank(40, az + 1.5);
    W.put(C, ax - 0.6, az + 2.2, 1.2, (k) => T.tackle(k), { space: 1 });
    W.put(C, ax + 1.6, az + 1.8, 0, (k) => bucket(k), { space: 0.5 });
    const ry = F.height(bx - 1.5, az + 2.6);
    K.mat(T.DARK, 'wood'); K.rod([bx - 1.5, ry - 0.2, az + 2.6], [bx - 1.5, ry + 0.7, az + 2.6], 0.04, 0.03, 5);
    fishingRod(K, [bx - 2.2, ry + 0.1, az + 2.6], [bx + 1.2, ry + 2.4, az + 3.2], WATER_Y);
    W.put(C, bx - 1.8, lane + 11.5, -HP, (k) => T.ringPost(k), { space: 0.8 });
    // rope rail along the bank south of the landing
    T.ropeRail(C, [[41, lane + 9.8], [47.5, lane + 9.8]]);
    for (let x = 41; x <= 48; x += 2) W.ctx.take(x, lane + 9.8, 1);
    // old power line along the shore, snapped toward the plant
    const line = [[45, 56, 0.05], [47, 44, -0.04], [45.5, 28, 0.06], [47.5, 19, 0.12]].map(([x, z, l]) => { W.ctx.take(x, z, 1); return T.pole(K, x, F.height(x, z), z, 7.5, l, 0.3); });
    for (let i = 0; i < line.length - 1; i++) for (const k of [0, 3]) T.wire(K, line[i][k], line[i + 1][k], 1.0);
    for (const k of [0, 3]) { const p = line[3][k]; T.wire(K, p, [p[0] + 5, WATER_Y - 0.2, p[2] + 1 + k * 0.3], 2.5); }
    // driftwood on the beaches
    for (let i = 0; i < 14; i++) {
      const z = -60 + i * 8.5 + V() * 4; if (Math.abs(z - lane) < 8 || Math.abs(z - BRIDGE.z) < 5 || Math.abs(z - JETTY.z) < 4) continue;
      const x = bank(30, z) - 1.5 - V() * 1.5;
      if (W.walk(x, z) > 0.5 && W.slope(x, z) < 0.4) C.put(x, z, V() * 3, (c) => driftwood(c.K, 2 + V() * 1.8, 0.18 + V() * 0.1));
    }
    // buoys marking the edge of the safe water, clear of the crossing
    for (const [x, z] of [[58, 25], [66, 26.5], [60, -17], [68, -18]]) C.put(x, z, 0, (c) => T.buoy(c.K), WATER_Y);
  }, 220);

  // reeds, stones and lilies along the waterline
  for (const { line, closed } of contours(waterDist, [30, -140, 200, 145], 2, 0)) {
    for (const [x, z] of resample(line, closed, 1.6)) {
      if (!mine(x, z, 8) || x > 75) continue;
      const gx = waterDist(x + 1, z) - waterDist(x - 1, z), gz = waterDist(x, z + 1) - waterDist(x, z - 1), l = Math.hypot(gx, gz) || 1, nx = gx / l, nz = gz / l;
      const clump = noise(x * 0.08 + 4, z * 0.08), r = V(), off = (V() - 0.4) * 3, px = x + nx * off, pz = z + nz * off;
      if (Math.abs(z - lane) < 7.5 || !W.ctx.free(px, pz, 0.6)) continue;
      if (V() > 0.35 + Q * 0.65) continue;
      const open = W.walk(px, pz) < 0.5;
      if (clump > 0.5 && r < 0.7) W.add('reeds', px, pz, 0.9 + V() * 0.7, { space: 0.5 });
      else if (r < 0.35 && !open) W.add('rock', px, pz, 0.6 + V() * 0.9, { space: 0.7 });
      else if (r < 0.5) W.add('pebbles', x + nx * 2, z + nz * 2, 1.2 + V() * 0.6, { space: 0.8, tint: 0xd8c8b0 });
      if (clump > 0.6 && V() < 0.3 && !inSurf(x - nx * 3, z - nz * 3, 2)) W.add('lily', x - nx * (2 + V() * 2), z - nz * (2 + V() * 2), 1 + V() * 0.5, { y: WATER_Y });
      // boulders and stacks off the bluffs
      if (!inSurf(x, z, 5) && V() < 0.07 && W.ctx.free(x, z, 3)) {
        const G = W.rocks(x, z), s = 1 + V() * 1.6, bx = x - nx * (1 + V() * 4), bz = z - nz * (1 + V() * 4);
        if (V() < 0.3 && z < -25) G.stack(bx - nx * 4, WATER_Y - 1, bz - nz * 4, 2.5 + s, 6 + V() * 8, { beds: 3, sink: 5, g: WATER_Y, turf: 0.5 });
        else G.rock(bx, WATER_Y - 0.4, bz, s, { turf: 0.3 });
        W.ctx.take(x, z, 3);
      }
    }
  }
  // a few willows softening the bank
  for (const [x, z] of [[47, 47], [46, 29.5], [47, -24], [50, 58]]) if (W.walk(x, z) > 1.5 && waterDist(x, z) > 2 && W.ctx.free(x, z, 2)) W.add('willow', x, z, 1.0, { space: 3 });
}
