import * as THREE from 'three';
import * as c from '../../../../../hd/world/civic/common.js';
import { lantern, archWindow, bush, FLOWERS } from '../../../../../hd/town/parts.js';
import { mesh } from '../../../../../hd/town/mat.js';
import { civicMat } from '../../../../../hd/world/civic/mat.js';
import { lifeRing } from '../../../../../hd/world/trails/cerulean/props.js';
import { G } from '../../../../../state.js';
import { refusal } from '../../../../story.js';
import { CITY_Y } from '../../look/route5-plan.js';
import { Kit, FX, CFX, HP, TAU, GOLD, blk, archWall, archBand, archFlat, finial, spire, goldHip, sunMark, SUN_PTS, curve, sag } from './kit.js';
import { WALL, GATE_HALF, tower, pennant, masonry, merlons, clock } from './city.js';

// Custom gateways for every exit of the area. Each is built with +Z facing into the area.

const isOpen = (p) => { try { return !!G.S && !refusal(p); } catch { return false; } };

/** Calls fn(open) whenever the portal's state changes. */
function watch(W, p, fn) {
  let last = null, t = 0;
  const tick = (dt) => { t -= dt; if (t > 0 && last !== null) return; t = 0.5; const o = isOpen(p); if (o !== last) { last = o; fn(o); } };
  tick(0); W.anims.push(tick);
}

function loose(fn, seed = 9) { const K = new Kit(seed); fn(K); const m = mesh(K, civicMat()); K.release(); return m; }

// ---------------- Saffron ----------------
function gatehouse(W, p) {
  const z = WALL.z0 - 1.2; // front face
  W.chunk((C, K) => {
    const r = 4.6, sy = 5.2, rise = 4.2, H = 15.5, D = 8, hw = 8;
    // the passage through the gatehouse
    masonry(K, GOLD.stone);
    archWall(K, hw, H, r, sy, rise, -D, 0, { y0: -1, n: 16, ks: 0.7 });
    // recessed doors at the back of the porch
    const back = -4.2;
    K.mat(0x5a4636, 'stone'); archFlat(K, 0, -0.5, r * 2, sy + rise + 0.5, back - 2.5, rise, 14);
    K.mat(0xffd9a0, 'plain', CFX.room);
    { const pts = [[-r, 0], [r, 0], [r, sy + rise], [-r, sy + rise]]; const ids = pts.map(([a, b], i) => K.rawUV(K.v(a, b, back - 2.4, 0, 0, 1), i === 1 || i === 2 ? 1 : 0, i > 1 ? 1 : 0)); K.quad(...ids); }
    // a glimpse of the street inside
    K.mat(0xc8a878, 'stone'); K.face([[-r, 0.04, back - 2.4], [r, 0.04, back - 2.4], [r, 0.04, 0.5], [-r, 0.04, 0.5]], [0, 1, 0]);
    for (const s of [-1, 1]) { K.mat(0xe8c898); K.face([[s * 4.4, 0, back - 2.3], [s * 2.2, 0, back - 2.3], [s * 2.2, 5, back - 2.3], [s * 4.4, 7, back - 2.3]], [0, 0, 1]); K.mat(GOLD.roof); K.face([[s * 4.4, 7, back - 2.28], [s * 2, 5, back - 2.28], [s * 3.4, 8, back - 2.28]], [0, 0, 1]); }
    // raised portcullis
    K.mat(GOLD.iron, 'plain', FX.gloss);
    for (let i = -5; i <= 5; i++) { const x = i * 0.8, top = sy + rise * Math.sqrt(1 - (x / r) ** 2); blk(K, x, (top + 6.6) / 2, -1.2, 0.12, top - 6.6, 0.12); K.cyl(x, 6.3, -1.2, 0, 0.08, 0.3, 4); }
    for (const y of [7.2, 8.2]) blk(K, 0, y, -1.2, r * 1.9 * (y > 8 ? 0.8 : 0.95), 0.12, 0.14);

    // dressed front
    for (const s of [-1, 1]) {
      const a = s < 0 ? -hw : r + 1.0, b = s < 0 ? -r - 1.0 : hw;
      c.ashlarWall(K, a, b, 0, 12, { row: 0.9, col: GOLD.stone, cols: [GOLD.stone, GOLD.stone2, GOLD.stone3], d: 0.08 });
    }
    c.voussoirs(K, 0, sy, r, 1.1, GOLD.stone3, { n: 15, rise, d: 0.4, key: GOLD.trim });
    K.mat(GOLD.trim, 'plain', CFX.enamel); archBand(K, r + 1.15, sy, rise + 1.15, 0.25, 0, 0.3, 18);
    for (const s of [-1, 1]) {
      K.mat(GOLD.stone3, 'stone'); K.box(s * (r + 0.55), sy / 2, 0.2, 1.1, sy, 0.45, { b: 0.05, ao: 0.25 });
      K.box(s * (r + 0.6), sy, 0.3, 1.5, 0.5, 0.7, { b: 0.06 }); K.box(s * (r + 0.6), 0.4, 0.3, 1.5, 0.9, 0.7, { b: 0.06 });
      c.banner(C, s * 6.9, 11.2, 0.45, 1.5, 5.2, GOLD.wine, { mark: SUN_PTS, amp: 0.06, tail: 0.6 });
      // braziers
      K.mat(GOLD.stone3, 'stone'); K.box(s * 6.6, 0.6, 1.6, 1.3, 1.6, 1.3, { b: 0.06, ao: 0.3 });
      K.lathe(s * 6.6, 1.4, 1.6, [[0.5, 0], [0.3, 0.3], [0.25, 1.0], [0.45, 1.2]], 10);
      K.mat(GOLD.trim, 'plain', FX.gloss); K.lathe(s * 6.6, 2.6, 1.6, [[0.3, 0], [0.75, 0.4], [0.8, 0.55], [0.6, 0.5, 0.5], [0, 0.4, 0.4]], 12);
      c.flame(K, s * 6.6, 3.0, 1.6, 0.45, 1.3);
      C.circ(s * 6.6, 1.6, 0.8);
      K.push(s * (r - 0.02), 0, -2.2, -s * HP); K.mat(GOLD.iron); K.rod([0, 4.2, 0], [0, 4.2, 0.6], 0.05, 0.05, 5); lantern(K, 0, 3.7, 0.6, 2); K.pop();
    }
    // name and crest
    c.sign(C, 'SAFFRON CITY', 0, 12.2, 0.05, 10, 1.7, { bg: '#7a2430', fg: '#ffd870', edge: '#f0b840', style: 'serif', frame: GOLD.trim, size: 0.72, track: 0.06, px: 160, d: 0.25, f: 0.18 });
    K.mat(GOLD.stone3, 'stone'); K.box(0, 14.2, 0.3, hw * 2 + 0.6, 0.8, 1.0, { b: 0.06 });
    K.mat(GOLD.trim, 'plain', CFX.enamel); blk(K, 0, 13.6, 0.15, hw * 2, 0.25, 0.4);
    K.mat(GOLD.stone3, 'stone'); blk(K, 0, H + 0.4, -0.3, hw * 2, 0.8, 0.7);
    merlons(K, -hw, hw, H + 0.8, -0.3);
    // upper hall
    K.push(0, 0, -D / 2 - 0.5);
    masonry(K, GOLD.stone3, 0.5); blk(K, 0, H + 3, 0, 11, 6, 5.5, { skip: 'y' });
    c.quoins(K, 5.5, 2.75, H, H + 6, GOLD.cream, 1.6);
    for (const i of [0, 2]) c.facade(K, i, 5.5, 2.75, () => {
      for (const x of [-3.4, 3.4]) archWindow(K, x, H + 1.4, 1.5, 3.2, { trim: GOLD.cream, lit: true });
      K.mat(GOLD.navy, 'plain', CFX.enamel); c.disc(K, 0, H + 3, 0, 2.1, 0.2, 24, 0.05);
      sunMark(K, 0, H + 3, 0.2, 1.8, GOLD.trim, 0.15);
    });
    K.mat(GOLD.cream, 'stone'); c.cornice(K, 5.5, 2.75, H + 5.8, 0.6, 0.7);
    const top = goldHip(K, 6.3, 3.5, H + 6.6, 6.5, { flare: 0.45, gap: 1.1 });
    for (const s of [-1, 1]) finial(K, s * 2.8, top - 0.2, 0, 1.3);
    // clock turret
    K.mat(GOLD.cream, 'stone'); blk(K, 0, top + 0.5, 0, 3.6, 5, 3.6);
    c.allSides(K, 1.8, 1.8, () => clock(K, 0, top + 1.4, 1.15));
    spire(K, 0, top + 3, 0, 3.0, 9, { seg: 4, flat: true, a0: Math.PI / 4, flare: 0.4, ribs: 4, fin: 1.4 });
    pennant(C, 0, top + 13.5, 0, 1.3);
    K.pop();
    // flanking drum towers
    for (const s of [-1, 1]) {
      C.put(s * (GATE_HALF - 1.5), -1.5, 0, (F) => {
        const t = tower(F, F.K, 4.3, 19, { rich: true, tiled: true, a0: HP, roofH: 11, drumH: 3.6 });
        pennant(F, 0, t + 0.6, 0, 1.2, [GOLD.navy, GOLD.trim, GOLD.navy]);
        c.banner(F, 0, 12.5, 4.5, 2.0, 5.5, GOLD.navy, { mark: SUN_PTS, amp: 0.06, tail: 0.6 });
      }, CITY_Y);
      C.circ(s * (GATE_HALF - 1.5), -1.5, 5, 20);
      C.rect(s * 6.4, -D / 2, 1.8, D / 2, 0, 16);
    }

    // doors
    const leaves = [-1, 1].map((s) => {
      const m = loose((L) => {
        const w = r, n = 6;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * w, b = ((i + 1) / n) * w, top = (u) => sy + rise * Math.sqrt(Math.max(0, 1 - ((w - u) / r) ** 2));
          L.mat(L.vary(0x8a3a2c, 0.08), 'wood');
          L.extrude([[-s * a, 0], [-s * b, 0], [-s * b, top(b)], [-s * a, top(a)]], -0.2, 0.2, { b: 0.03, swap: true });
        }
        L.mat(GOLD.trim, 'plain', FX.gloss);
        for (const y of [1.2, 3.4, 5.6]) { L.box(-s * w / 2, y, 0.24, w - 0.1, 0.3, 0.1, { b: 0.02 }); for (let i = 0; i < 6; i++) L.ball(-s * (0.4 + i * 0.75), y, 0.32, 0.1, 0.1, 0.08, 6, 4); }
        L.box(-s * (w - 0.12), 4.6, 0.24, 0.24, 9.2, 0.1, { b: 0.02 });
        L.torus(-s * (w - 0.8), 2.4, 0.36, 0.4, 0.07, 14, 5);
        sunMark(L, -s * w * 0.5, 4.5, 0.2, 0.85, GOLD.trim, 0.08);
      });
      const g = new THREE.Group(); g.add(m);
      const v = K.world(s * r, 0, back); g.position.copy(v); g.rotation.y = Math.PI; g.userData.s = s;
      W.root.add(g); return g;
    });
    watch(W, p, (o) => { for (const g of leaves) g.rotation.y = Math.PI + (o ? -g.userData.s * 1.35 : 0); });
  }, { x: p.x, y: CITY_Y, z, ry: Math.PI, cull: { lod: true, near: 70, far: 600 }, name: 'saffron-gate' });
}

// ---------------- route gates ----------------
/** Side wings that close off the ground beside a gate. */
function wings(C, K, from, to, fn) {
  for (const s of [-1, 1]) for (let x = from; x < to; x += 3) { const y = C.gy(s * (x + 1.5), 0); fn(s, s * x, y); }
}

function ceruleanGate(W, p, x, y, z) {
  W.chunk((C, K) => {
    const white = 0xf6f2ea, blue = 0x2f6fc0, deep = 0x24508e, hw = 4.2, H = 6.4;
    for (const s of [-1, 1]) {
      const px = s * (hw + 0.8);
      K.mat(0xd8d4cc, 'stone'); K.box(px, 0.2, 0, 2.2, 2.4, 2.2, { b: 0.08, ao: 0.3 });
      K.mat(white, 'plaster'); K.box(px, 3.9, 0, 1.6, 5.2, 1.6, { b: 0.06, ao: 0.15 });
      K.mat(blue, 'plain', CFX.enamel); for (const f of [-1, 1]) { K.box(px, 3.8, f * 0.81, 0.9, 3.6, 0.06, { b: 0.02 }); K.box(px + f * 0.81, 3.8, 0, 0.06, 3.6, 0.9, { b: 0.02 }); }
      K.mat(white, 'stone'); K.box(px, 1.5, 0, 2.0, 0.3, 2.0, { b: 0.05 }); K.box(px, H, 0, 2.1, 0.45, 2.1, { b: 0.06 });
      K.mat(white, 'plaster'); K.cyl(px, H + 0.2, 0, 0.85, 0.8, 1.4, 12);
      c.dome(K, px, H + 1.7, 0, 1.05, 1.6, { col: blue, ribs: 8, rib: white, onion: 0.15, point: 0.4, seg: 16 });
      finial(K, px, H + 3.2, 0, 0.7);
      // droplet emblem
      K.push(px, 4.4, 0.86); K.mat(0x9ad8ff, 'plain', CFX.enamel);
      K.extrude(Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * TAU; const q = Math.sin(a); return [Math.cos(a) * 0.3 * (1 - Math.max(0, q) * 0.8), q * (q > 0 ? 0.55 : 0.3)]; }), 0, 0.08, { b: 0.02 }); K.pop();
      K.mat(deep, 'plain', FX.gloss); K.tube(curve([[s * hw, 4.6, 0], [s * (hw - 0.5), 4.9, 0], [s * (hw - 0.8), 4.7, 0]], 5), 0.04, 5);
      lantern(K, s * (hw - 0.8), 4.25, 0, 1.6, deep);
      C.rect(px, 0, 1.1, 1.1, 0, 8);
      c.urn(K, px + s * 0.2, 0, 1.9, 1.5, white, FLOWERS[2]); C.circ(px + s * 0.2, 1.9, 0.5);
    }
    // arch
    K.mat(white, 'stone'); archBand(K, hw, H - 0.6, 1.9, 0.7, -0.5, 0.5, 16, { b: 0.06 });
    K.mat(blue, 'plain', CFX.enamel); archBand(K, hw + 0.7, H - 0.6, 2.6, 0.25, -0.6, 0.6, 16);
    K.mat(GOLD.trim, 'plain', FX.gloss); archBand(K, hw - 0.12, H - 0.6, 1.78, 0.14, -0.3, 0.3, 16, { b: 0 });
    for (const f of [0, Math.PI]) {
      K.push(0, 0, 0, f);
      c.sign(C, f ? 'ROUTE 5' : 'CERULEAN CITY', 0, H + 0.75, 0.5, 5.2, 1.05, { bg: '#24508e', fg: '#ffffff', edge: '#f0c060', frame: white, px: 128 });
      K.pop();
    }
    c.ballBadge(K, 0, H + 2.9, -0.1, 0.7, { top: blue });
    // balustrades
    wings(C, K, hw + 1.8, hw + 10, (s, x0, gy) => {
      K.mat(0xd8d4cc, 'stone'); K.box(x0 + s * 1.5, gy - 0.3, 0, 3.05, 1.4, 0.7, { b: 0.04 });
      c.balustrade(K, [x0, gy + 0.4, 0], [x0 + s * 3, gy + 0.4, 0], 0.9, white);
      K.mat(white, 'stone'); K.box(x0 + s * 3, gy + 0.5, 0, 0.6, 2.2, 0.6, { b: 0.05 });
      K.mat(blue, 'plain', CFX.enamel); K.ball(x0 + s * 3, gy + 1.85, 0, 0.28, 0.28, 0.28, 10, 6);
      C.rect(x0 + s * 1.5, 0, 1.5, 0.4);
      bush(K, x0 + s * 1.5, gy + 0.3, 0.9, 0.7, { sx: 1.6, flowers: FLOWERS[2], nf: 10, fs: 0.12 });
    });
  }, { x, y, z, ry: p.yaw, name: 'gate-cerulean' });
}

function vermilionGate(W, p, x, y, z) {
  W.chunk((C, K) => {
    const red = 0xd8502e, cream = 0xf8ecd4, navy = 0x2c4470, wood = 0x8a5a38, hw = 4.2, H = 6.2;
    for (const s of [-1, 1]) {
      const px = s * (hw + 1.3);
      // little harbour lodges
      K.mat(0xb8ab98, 'masonry'); K.box(px, 0, 0, 3.0, 2.2, 3.4, { b: 0.06, ao: 0.3 });
      K.mat(cream, 'boards'); K.box(px, 3.0, 0, 2.6, 4.0, 3.0, { b: 0.04, ao: 0.15 });
      K.mat(red, 'wood'); for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(px + a * 1.3, 3.0, b * 1.5, 0.3, 4.1, 0.3);
      K.box(px, 5.0, 0, 3.0, 0.35, 3.4); K.box(px, 1.15, 0, 2.9, 0.25, 3.3);
      K.push(px, 0, 1.5); archWindow(K, 0, 2.0, 1.2, 2.0, { trim: navy, lit: true, flowers: FLOWERS[1] }); K.pop();
      K.push(px - s * 1.3, 0, 0, -s * HP); lifeRing(K, 0, 3.0, 0.12, 0.55); K.pop();
      K.push(px, 0, 0); goldHip(K, 1.9, 2.1, 5.2, 2.2, { col: red, rib: 0xa83a22, trim: cream, gap: 0.7, tex: 'shingle' }); finial(K, 0, 7.3, 0, 0.8); K.pop();
      // striped mooring posts carrying lanterns
      const mx = s * (hw + 0.4), mz = 2.6;
      for (let i = 0; i < 4; i++) { K.mat(i % 2 ? cream : red, 'plain', CFX.enamel); K.cyl(mx, 0.6 + i * 0.6, mz, 0.2, 0.2, 0.6, 10, { top: false }); }
      K.mat(navy, 'plain', FX.gloss); K.cyl(mx, -0.5, mz, 0.34, 0.3, 1.15, 10); K.cyl(mx, 3.0, mz, 0.28, 0.2, 0.2, 10);
      K.mat(0xdcc08a, 'rope'); K.cyl(mx, 1.0, mz, 0.23, 0.23, 0.3, 10);
      lantern(K, mx, 3.6, mz, 1.8, navy);
      C.rect(px, 0, 1.5, 1.7, 0, 7); C.circ(mx, mz, 0.35);
    }
    // truss bridge
    K.mat(navy, 'plain', CFX.enamel);
    for (const f of [-0.6, 0.6]) {
      K.box(0, H, f, hw * 2 + 3, 0.4, 0.3); K.box(0, H + 1.8, f, hw * 2 + 3, 0.35, 0.3);
      for (let i = 0; i < 10; i++) { const a = -hw - 1 + i * 1.04; K.beam([a, H + (i % 2 ? 1.8 : 0), f], [a + 1.04, H + (i % 2 ? 0 : 1.8), f], 0.14, 0.14, { b: 0 }); }
    }
    for (const s of [-1, 1]) { K.box(s * (hw + 0.3), H - 0.6, 0, 0.6, 1.4, 1.5); K.beam([s * hw, H - 1.4, 0], [s * (hw - 1.3), H, 0], 0.25, 0.25); }
    K.mat(wood, 'planks'); K.box(0, H + 2.05, 0, hw * 2 + 3.4, 0.2, 1.8);
    for (const f of [0, Math.PI]) {
      K.push(0, 0, 0, f);
      c.sign(C, f ? 'ROUTE 6' : 'VERMILION CITY', 0, H + 0.9, 0.78, 6.4, 1.25, { bg: '#d8502e', fg: '#fff6e0', edge: '#ffd060', frame: cream, px: 128, icon: true });
      K.pop();
    }
    // anchor crest
    K.push(0, H + 3.5, 0);
    K.mat(navy, 'plain', CFX.enamel); c.disc(K, 0, 0, -0.15, 1.6, 0.3, 28, 0.04);
    K.mat(GOLD.trim, 'plain', FX.gloss); K.torus(0, 0, 0, 1.6, 0.14, 28, 6);
    for (const f of [0, Math.PI]) {
      K.push(0, -0.05, 0, f, 0, 0, 0.85);
      K.box(0, 0, 0.22, 0.24, 2.0, 0.16); K.box(0, 0.55, 0.22, 1.3, 0.2, 0.16); K.torus(0, 1.15, 0.24, 0.24, 0.07, 12, 5);
      K.push(0, 0.1, 0.24, 0, 0, Math.PI); K.torus(0, 0, 0, 1.05, 0.12, 12, 6, Math.PI); K.pop();
      for (const s of [-1, 1]) K.extrude([[s * 0.75, 0.0], [s * 1.35, 0.0], [s * 1.05, 0.55]], 0.16, 0.32, { b: 0 });
      K.pop();
    }
    K.pop();
    // signal flags
    for (const s of [-1, 1]) c.bunting(C, [s * 5.6, H + 2, 0.9], [s * (hw + 11.8), C.gy(s * (hw + 10.3), 0) + 3.5, 0.5], 0.6, 9, [red, 0xf6c445, navy, cream]);
    wings(C, K, hw + 2.8, hw + 10, (s, x0, gy) => {
      K.mat(wood, 'wood');
      for (const k of [0, 1.5]) K.cyl(x0 + s * (k + 1.5), gy - 0.5, 0.5, 0.18, 0.16, k ? 4.1 * (x0 * s > hw + 7 ? 1 : 0.45) : 1.8, 8);
      K.mat(0xdcc08a, 'rope'); K.tube(sag([x0, gy + 1.1, 0.5], [x0 + s * 1.5, gy + 1.1, 0.5], 0.3, 6), 0.05, 5); K.tube(sag([x0 + s * 1.5, gy + 1.1, 0.5], [x0 + s * 3, gy + 1.1, 0.5], 0.3, 6), 0.05, 5);
      C.rect(x0 + s * 1.5, 0.5, 1.5, 0.25);
    });
  }, { x, y, z, ry: p.yaw, name: 'gate-vermilion' });
}

function celadonGate(W, p, x, y, z) {
  W.chunk((C, K) => {
    const green = 0x4f9a78, pale = 0xa8d8b8, cream = 0xf6f0dc, hw = 4.0, H = 6.0;
    for (const s of [-1, 1]) {
      const px = s * (hw + 0.7);
      K.mat(0xcfc8b4, 'stone'); K.box(px, 0.1, 0, 1.9, 2.0, 1.9, { b: 0.08, ao: 0.3 });
      c.column(K, px, 1.1, 0, 0.5, H - 1.1, cream);
      K.mat(green, 'plain', CFX.enamel); K.box(px, H + 0.2, 0, 1.8, 0.4, 1.8, { b: 0.05 });
      K.mat(cream, 'stone'); K.box(px, H + 1.0, 0, 1.3, 1.2, 1.3, { b: 0.05 });
      c.dome(K, px, H + 1.7, 0, 0.95, 1.5, { col: green, ribs: 8, rib: GOLD.trim, onion: 0.2, point: 0.4, seg: 16 });
      finial(K, px, H + 3.1, 0, 0.7);
      lantern(K, px, 4.2, 1.25, 1.5, 0x2f5a4a); K.mat(0x2f5a4a); K.rod([px, 4.7, 0.4], [px, 4.7, 1.25], 0.04, 0.04, 5);
      C.rect(px, 0, 1.0, 1.0, 0, 8);
      // flowering vine up the column
      const pts = []; for (let i = 0; i <= 16; i++) { const a = i * 0.8; pts.push(K.world(px + Math.cos(a) * 0.6, 1.2 + i * 0.28, Math.sin(a) * 0.6).toArray()); }
      W.fol.wrap(pts, 0.22, { bloom: [0xff8ab0, 0xffffff, 0xffc0d8], nb: 0.3, size: 0.4 });
    }
    K.mat(cream, 'stone'); K.box(0, H + 0.75, 0, hw * 2 + 1, 1.3, 1.0, { b: 0.06 });
    K.mat(green, 'plain', CFX.enamel); K.box(0, H + 1.55, 0, hw * 2 + 1.4, 0.3, 1.4, { b: 0.05 });
    K.mat(0x2f5a4a, 'plain', FX.gloss); archBand(K, hw, H - 1.2, 1.3, 0.14, -0.1, 0.1, 14, { b: 0 });
    for (let i = -6; i <= 6; i++) { const u = (i / 7) * hw, y0 = H - 1.2 + 1.3 * Math.sqrt(1 - (u / hw) ** 2); blk(K, u, (y0 + H + 0.1) / 2, 0, 0.07, H + 0.1 - y0, 0.07); }
    for (const f of [0, Math.PI]) { K.push(0, 0, 0, f); c.sign(C, f ? 'ROUTE 7' : 'CELADON CITY', 0, H + 0.75, 0.5, 5.6, 1.0, { bg: '#3f8a68', fg: '#fffbe8', edge: '#f0c060', frame: GOLD.trim, style: 'serif', px: 128, size: 0.75 }); K.pop(); }
    // rainbow crest
    [0xe8503e, 0xf6a040, 0xf6d845, 0x6ab86a, 0x4a90d8, 0x9a6ad0].forEach((col, i) => { K.mat(col, 'plain', CFX.enamel); archBand(K, 2.2 - i * 0.25, H + 1.7, 2.2 - i * 0.25, 0.25, -0.15, 0.15, 14, { b: 0 }); });
    for (const s of [-1, 1]) {
      const pts = [[C.wx(s * (hw + 1.8), 0), C.wz(s * (hw + 1.8), 0)], [C.wx(s * (hw + 12), 0), C.wz(s * (hw + 12), 0)]];
      W.hedge(pts, { h: 1.6, w: 0.6, bloom: [0xff8ab0, 0xffffff] });
    }
    // roadworks barrier while the way is shut
    const bar = loose((L) => {
      for (const s of [-1, 1]) for (const f of [-1, 1]) { L.mat(0x8a5a38, 'wood'); L.beam([s * 2.6, 0, f * 0.5], [s * 2.6, 1.5, 0], 0.12, 0.12); }
      for (let i = 0; i < 12; i++) { L.mat(i % 2 ? 0xffffff : 0xf07a2a); L.box(-3.3 + i * 0.6, 1.2, 0.12, 0.6, 0.4, 0.08, { b: 0 }); }
      for (const s of [-2, 0, 2]) { L.mat(0xf07a2a); L.box(s, 0.04, 1.2, 0.6, 0.08, 0.6); L.cyl(s, 0.08, 1.2, 0.24, 0.05, 0.8, 10); L.mat(0xffffff); L.cyl(s, 0.45, 1.2, 0.16, 0.12, 0.16, 10, { top: false }); }
    });
    bar.position.copy(K.world(0, 0, -1.5)); bar.rotation.y = p.yaw; W.root.add(bar);
    watch(W, p, (o) => { bar.visible = !o; });
  }, { x, y, z, ry: p.yaw, name: 'gate-celadon' });
}

export function buildGate(W, p) {
  // stand back so the camera behind an arriving player clears the arch
  const back = 3.5, x = p.x - Math.sin(p.yaw) * back, z = p.z - Math.cos(p.yaw) * back, y = W.A.ground(p.x, p.z);
  if (p.link === 'saffron_n') gatehouse(W, p);
  else if (p.link === 'south') ceruleanGate(W, p, x, y, z);
  else if (p.link === 'route6') vermilionGate(W, p, x, y, z);
  else celadonGate(W, p, x, y, z);
  for (let i = -12; i <= 12; i += 3) W.take(x + Math.cos(p.yaw) * i, z - Math.sin(p.yaw) * i, 3.5);
}
