import { archPts } from '../../../../../hd/town/kit.js';
import { glass } from '../../../../../hd/town/parts.js';
import { flagPole, disc, sign } from '../../../../../hd/world/civic/common.js';
import { C, FX, CFX, HP, PI, LO, HI, seg, blk, soft, mul, mix } from './util.js';
import { clockFace, hangingBanner, shrub } from './props.js';

// Gatehouses on the three roads out of Saffron. Local +Z faces into the city.

const LOOKS = {
  saffron_n: { name: 'NORTH GATE', to: 'ROUTE 5', acc: 0x3a7a6a, roof: C.copper, crown: 'dome', banner: 'teal' },
  saffron_w: { name: 'WEST GATE', to: 'CELADON CITY', acc: 0x4a8a48, roof: C.gilt, crown: 'spire', banner: 'green' },
  saffron_e: { name: 'EAST GATE', to: 'LAVENDER TOWN', acc: 0x7a5aa8, roof: 0x8a78b8, crown: 'clock', banner: 'violet' },
};
const OPEN = 4.6, SPRING = 5.6, RISE = 3.0, TOP = 11.5, Z0 = -6, Z1 = 1.5, PX = 7.4, PW = 2.8;

/** Colliders, registered when the land builder places each gate. */
export function gateColliders(C0) {
  for (const s of [-1, 1]) C0.rect(s * PX, (Z0 + Z1) / 2, PW, (Z1 - Z0) / 2, 0, 16);
}

export function buildGate(X, p) {
  const look = LOOKS[p.link] || LOOKS.saffron_n;
  const gx = p.x - Math.sin(p.yaw) * 1.5, gz = p.z - Math.cos(p.yaw) * 1.5;
  const L = X.base, K = L.K, stone = 0xeed8ae, trim = 0xfaf0dc, dark = 0xb89870;
  const zc = (Z0 + Z1) / 2, dep = Z1 - Z0;

  L.at(gx, gz, p.yaw, () => {
    for (const s of [-1, 1]) {
      const x = s * PX;
      K.mat(dark, 'masonry'); soft(K, x, -0.2, zc, PW * 2 + 0.3, 1.6, dep + 0.3, 0.06, 0.25);
      K.mat(stone, 'masonry'); soft(K, x, 1.3, zc, PW * 2, 14, dep, 0.08, 0.15);
      // stepped upper stage
      K.mat(trim, 'stone'); soft(K, x, 15.2, zc, PW * 2 + 0.6, 0.7, dep + 0.6, 0.08);
      K.mat(stone, 'masonry'); soft(K, x, 15.9, zc, PW * 2 - 1.2, 3.2, dep - 2, 0.06);
      K.mat(C.gilt, 'plain', FX.gloss); K.box(x, 19.2, zc, PW * 2 - 0.9, 0.35, dep - 1.7, { b: 0.05 });
      // fluted pilasters on both faces
      for (const f of [1, -1]) {
        K.push(x, 0, f > 0 ? Z1 : Z0, f > 0 ? 0 : PI);
        K.mat(trim, 'stone');
        for (const o of [-2.2, -1.6, 1.6, 2.2]) K.box(o, 8.2, 0.12, 0.36, 13.8, 0.3, { b: 0.04, skip: 'z' });
        K.mat(look.acc, 'plain', CFX.enamel); K.box(0, 10.5, 0.04, 2.4, 7.5, 0.1, { b: 0, skip: 'z' });
        K.mat(C.gilt, 'plain', FX.gloss);
        for (let i = 0; i < 5; i++) K.rbox(0, 12.6, 0.12, 0.1, 2.6, 0.06, 0, 0, (i - 2) * 0.35, { b: 0 });
        disc(K, 0, 12.6, 0.1, 0.55, 0.12, 16);
        // guard window and door
        K.mat(trim, 'stone'); K.box(0, 3.3, 0.08, 2.6, 3.6, 0.2, { b: 0.04, skip: 'z' });
        glass(K, archPts(1.9, 3.0, 0.9, 8).map(([a, b]) => [a, b + 1.6]), 0.2, true, 0xfff0d8);
        K.mat(C.bronze, 'plain', FX.gloss); K.box(0, 3.1, 0.23, 0.08, 3.0, 0.06, { b: 0 }); K.box(0, 3.6, 0.23, 1.9, 0.08, 0.06, { b: 0 });
        K.mat(C.gilt, 'plain', FX.gloss); K.box(0, 5.4, 0.5, 3.2, 0.18, 1.1, { b: 0.03 });
        sign(L, look.name, 0, 6.2, 0.3, 3.4, 0.7, { bg: '#faf0dc', fg: '#6a4a2a', style: 'serif', track: 0.1, frame: C.gilt, f: 0.08, shadow: null, px: 64 });
        K.pop();
      }
      // crown
      if (look.crown === 'dome') {
        K.mat(look.roof, 'plain', CFX.enamel);
        K.lathe(x, 19.3, zc, [[2.2, 0], [2.2, 0.6], [2.0, 1.6], [1.5, 2.6], [0.7, 3.3], [0, 3.6]], seg(16, 10));
        K.mat(C.gilt, 'plain', FX.gloss); K.lathe(x, 22.7, zc, [[0.3, 0], [0.4, 0.4], [0.1, 0.8], [0, 3]], 8);
      } else if (look.crown === 'spire') {
        K.mat(look.roof, 'plain', FX.gloss);
        for (let i = 0; i < 3; i++) K.box(x, 19.9 + i * 1.1, zc, 4 - i * 1.1, 1.1, 5 - i * 1.4, { b: 0.06 });
        K.push(x, 22.6, zc, PI / 4); K.lathe(0, 0, 0, [[1.2, 0], [0, 6]], 4, { crease: 2 }); K.pop();
      } else {
        K.mat(look.roof, 'plain', CFX.enamel);
        K.push(x, 19.3, zc, PI / 4, 0, 0, [1, 1, 1.3]); K.lathe(0, 0, 0, [[3.1, 0], [2.2, 1.2], [1.0, 3.4], [0, 5.5]], 4, { crease: 2 }); K.pop();
        K.mat(C.gilt, 'plain', FX.gloss); K.lathe(x, 24.5, zc, [[0.2, 0], [0, 2.2]], 6);
        clockFace(K, x, 17.5, zc + (dep - 2) / 2, 1.15);
      }
      if (look.crown !== 'clock') { K.push(x, 0, zc + (dep - 2) / 2); for (const o of [-1, 0, 1]) glass(K, [[o - 0.3, 16.5], [o + 0.3, 16.5], [o + 0.3, 18.5], [o - 0.3, 18.5]], 0.03, true); K.pop(); }
      // wing walls closing off the roadside
      K.mat(stone, 'masonry'); blk(K, s * 13, -0.2, -1, 6, 5, 1.2);
      K.mat(trim, 'stone'); K.box(s * 13, 4.95, -1, 6.2, 0.35, 1.5, { b: 0.05 });
      K.mat(dark, 'masonry'); blk(K, s * 16, -0.2, -1, 1.6, 6.4, 1.8);
      K.mat(C.gilt, 'plain', FX.gloss); K.ball(s * 16, 6.7, -1, 0.6, 0.6, 0.6, 10, 8);
    }

    // the arch span
    const n = seg(16, 10), arc = [];
    for (let i = 0; i <= n; i++) { const a = PI - (i / n) * PI; arc.push([Math.cos(a) * OPEN, SPRING + Math.sin(a) * RISE]); }
    K.mat(stone, 'masonry');
    K.extrude([[-OPEN - 0.1, SPRING], ...arc, [OPEN + 0.1, SPRING], [OPEN + 0.1, TOP], [-OPEN - 0.1, TOP]], Z0 + 0.6, Z1 - 0.6, { b: 0, smooth: 0.8 });
    for (const f of [1, -1]) {
      K.push(0, 0, f > 0 ? Z1 - 0.6 : Z0 + 0.6, f > 0 ? 0 : PI);
      // voussoir ring
      for (let i = 0; i < 13; i++) {
        const a0 = (i / 13) * PI + 0.01, a1 = ((i + 1) / 13) * PI - 0.01, key = i === 6, t = key ? 1.2 : 0.8;
        const P = (a, e) => [Math.cos(a) * (OPEN + e), SPRING + Math.sin(a) * (RISE + e)];
        K.mat(key ? C.gilt : i % 2 ? trim : mix(trim, stone, 0.6), key ? 'plain' : 'stone', key ? FX.gloss : 0);
        K.extrude([P(a0, 0), P(a0, t), P(a1, t), P(a1, 0)], 0, key ? 0.35 : 0.2, { b: 0.03, back: false });
      }
      K.mat(C.gilt, 'plain', FX.gloss); K.box(0, TOP - 0.1, 0.15, OPEN * 2, 0.25, 0.3, { b: 0.03 });
      sign(L, f > 0 ? look.to : 'SAFFRON CITY', 0, TOP + 1.25, 0.0, 8.4, 1.5, { bg: '#2e3a4a', fg: '#f6cf6a', edge: '#d8a848', style: 'serif', track: 0.12, frame: C.gilt, f: 0.14, px: 128 });
      K.pop();
    }
    // attic carrying the inscription
    K.mat(trim, 'stone'); soft(K, 0, TOP, zc, OPEN * 2 + 0.2, 0.4, dep - 0.6, 0.05);
    K.mat(stone, 'masonry'); blk(K, 0, TOP + 0.3, zc, OPEN * 2, 2.2, dep - 1.2);
    K.mat(trim, 'stone'); soft(K, 0, TOP + 2.5, zc, OPEN * 2 + 0.2, 0.4, dep - 0.8, 0.05);
    // sunburst crest
    K.mat(C.gilt, 'plain', FX.gloss);
    K.push(0, TOP + 2.9, zc);
    disc(K, 0, 0, -0.15, 1.3, 0.3, 20);
    for (let i = 0; i <= 10; i++) { const a = (i / 10) * PI, len = i % 2 ? 2.6 : 3.6; K.rod([Math.cos(a) * 1.1, Math.sin(a) * 1.1, 0], [Math.cos(a) * len, Math.sin(a) * len, 0], 0.22, 0.02, 4); }
    K.pop();
    // coffered lamps inside the passage
    for (const z of [-3.8, -0.6]) { K.mat(C.bronze); K.rod([0, SPRING + RISE, z], [0, SPRING + RISE - 1, z], 0.03, 0.03, 4); K.mat(0xffd080, 'plain', CFX.lamp); K.ball(0, SPRING + RISE - 1.3, z, 0.35, 0.42, 0.35, 10, 8); }
    // raised portcullis
    if (HI) { K.mat(C.bronze, 'plain', FX.gloss); for (let i = -6; i <= 6; i++) { const x = i * 0.65, y = SPRING + RISE * Math.sqrt(1 - (x / OPEN) ** 2); K.rod([x, y + 0.1, zc], [x, y - 0.7, zc], 0.05, 0.01, 4); } }
    // open gate leaves folded against the passage walls
    for (const s of [-1, 1]) {
      K.mat(mul(look.acc, 0.7), 'planks'); K.box(s * (OPEN - 0.12), 2.6, -3, 0.16, 5.2, 3.6, { b: 0.03 });
      K.mat(C.brass, 'plain', FX.gloss); for (const y of [0.8, 2.6, 4.4]) K.box(s * (OPEN - 0.22), y, -3, 0.06, 0.18, 3.5, { b: 0 });
    }
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) shrub(K, s * (11 + i * 1.6), 0.5, 0.4, 0.8, 0x5a9440);
  });

  // state dressing
  X.held.at(gx, gz, p.yaw, () => { for (const s of [-1, 1]) hangingBanner(X.held, s * PX, 14.6, Z1 + 0.6, 2.8, 7, 'rocket'); });
  X.free.at(gx, gz, p.yaw, () => {
    for (const s of [-1, 1]) {
      hangingBanner(X.free, s * PX, 14.6, Z1 + 0.6, 2.6, 7, look.banner);
      flagPole(X.free, s * 3.8, TOP + 2.9, zc, 4, 2.4, 1.4, [look.acc, 0xfff4e0, 0xf0c050]);
    }
  });

  // the road beyond, lined with ginkgos
  const c = Math.cos(p.yaw), sn = Math.sin(p.yaw), W = (a, b) => [gx + a * c + b * sn, gz - a * sn + b * c];
  for (let d = 12; d < 60; d += LO ? 16 : 10) for (const s of [-1, 1]) { const [x, z] = W(s * 9.5, -d); X.tree(d % 20 ? 'ginkgo' : 'maple', x, z, 0.9 + ((d * 7) % 3) * 0.1); }
  for (let d = 14; d < 120; d += 20) for (const s of [-1, 1]) {
    const [x, z] = W(s * 24, -d - 8);
    X.putTower([x - 7, z - 7, x + 7, z + 7], 16 + ((d * 13 + (s > 0 ? 7 : 0)) % 22), ['slab', 'tokyo', 'moderne', 'deco'][(Math.floor(d / 20) + (s > 0 ? 1 : 0)) % 4], { lod: 1, face: Math.round(((p.yaw - s * HP) / HP + 8)) % 4 });
  }
}
