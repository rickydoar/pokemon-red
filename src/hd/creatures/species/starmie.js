import * as THREE from 'three';
import { smooth, lerp } from '../../../core.js';
import { starCreature, starShape, lathe, strap, cutGem } from '../families/staryu.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const front = starShape({ R: 0.52, r: 0.255, h: 0.14, hb: 0.035, rim: 0.012, tip: 0.024, bow: 0.0, bulge: 0.15, z: 0.035, dish: 0.035 });
const rear = starShape({ R: 0.52, r: 0.255, h: 0.035, hb: 0.14, rim: 0.012, tip: 0.024, bow: 0.0, bulge: 0.15, z: -0.035, rot: Math.PI / 2 + Math.PI / 5, dish: -0.035 });
const DR = 0.205, DZ = 0.095, DH = 0.085;
const dome = (r) => DZ + DH * Math.sqrt(Math.max(0, 1 - (r / DR) ** 2)) ** 0.8;
const GR = 0.14, GH = 0.07, GZ = 0.165, SY = 1.1;

export default starCreature({
  id: 'starmie', size: 1.42, hover: 0.24, cy: 0.52, radius: 0.42, rest: 0.16,
  front, rear, coreR: 0.28, spillZ: 0.05, gem: { r: GR, h: GH, z: GZ, sy: SY, cut: true },
  flex: [0.3, 0.4, 0.045],
  motion: { move: 16, flex: 0.8, lean: 0.3, frontFlex: [-0.04, 0.6], rearFlex: [-0.5, 0.04], idleWave: 0.05, sparks: 0.18 },
  pal: { body: 0xa294e0, body2: 0x8a78cc, body3: 0x7060b4, rear: 0x9486d6, gold: 0xffdc3c, gold2: 0xf0a818, gold3: 0xa85a0c, gem: 0x6a0420, gem2: 0xe81c40, gem3: 0xff8c9c, fx: 0xff3060, trail: 0xc8b8ff, line: 0x241848, ao: [0.55, 0.48, 0.72], shade: 0xf0ecff },
  shinyPal: { body: 0x50c8d8, body2: 0x38a8c4, body3: 0x2888a8, rear: 0x44b8cc, gold: 0xffd860, gold2: 0xe8a830, gold3: 0x9a6010, goldLine: 0x5a3410, gem: 0x5a0a70, gem2: 0xd040f0, gem3: 0xf4b0ff, fx: 0xd060ff, trail: 0xa8f0ff, line: 0x10384a },
  build(M, api) {
    api.star(0, { na: 14, nw: 6, shade: (p, side, a, v) => {
      const r = Math.hypot(p.x, p.y);
      let s = 1 - 0.3 * smooth(0.8, 1, v) * (1 - smooth(0.3, 0.55, a));
      if (side > 0) s *= lerp(0.45, 1, smooth(DR * 0.95, DR * 1.4, r));
      if (side < 0) s *= 0.6;
      return s;
    } });
    api.star(1, { na: 14, nw: 6, shade: (p, side, a, v) => {
      let s = 1 - 0.3 * smooth(0.8, 1, v) * (1 - smooth(0.3, 0.55, a));
      if (side >= 0) s *= lerp(0.4, 0.95, smooth(0.35, 0.8, a));
      return s;
    } });
    // axle joining the two stars
    lathe(M, [[0.001, 0.06, 0.5], [0.1, 0.05, 0.5], [0.12, 0, 0.4], [0.1, -0.05, 0.5], [0.001, -0.06, 0.5]], { n: 20, part: api.REAR });
    const prof = [];
    for (let i = 0; i <= 10; i++) { const r = lerp(GR * 0.8, DR, i / 10); prof.push([r, dome(r), 1 - 0.3 * smooth(0.8, 1, i / 10)]); }
    prof.push([DR * 1.01, DZ - 0.01, 0.6], [DR * 0.95, DZ - 0.07, 0.4]);
    lathe(M, prof, { sy: 1.04 });
    // octagonal bezel
    lathe(M, [[GR * 0.98, GZ, 0.6], [GR * 1.03, GZ + 0.014, 1], [GR * 1.1, GZ + 0.012, 1], [GR * 1.16, GZ - 0.02, 0.7]], { n: 32, sides: 8, rot: Math.PI / 8, sy: SY });
    cutGem(M, GR, GH, GZ, SY);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4, c = Math.cos(a), s = Math.sin(a);
      const P = (r, z) => V3(c * r, s * r * 1.06, z);
      const pts = [P(GR * 1.02, GZ - 0.004), P(0.175, dome(0.175) + 0.02), P(0.215, DZ + 0.058), P(0.243, DZ + 0.035), P(0.258, DZ + 0.0), P(0.25, DZ - 0.035), P(0.215, DZ - 0.06)];
      strap(M, pts, { w: (u) => lerp(0.024, 0.03, smooth(0, 0.5, u)), t: 0.015, n: 20, up: (u) => V3(c * smooth(0.3, 0.75, u) * 1.5, s * smooth(0.3, 0.75, u) * 1.5, 1 - smooth(0.6, 1, u)), ao: (u) => 1 - 0.4 * smooth(0.75, 1, u) });
    }
  },
});
