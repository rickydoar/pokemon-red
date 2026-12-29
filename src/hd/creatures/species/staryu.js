import * as THREE from 'three';
import { smooth, lerp } from '../../../core.js';
import { starCreature, starShape, lathe, strap, cabochon, armBand } from '../families/staryu.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const front = starShape({ R: 0.52, r: 0.26, h: 0.15, hb: 0.14, rim: 0.013, tip: 0.03, bow: 0.04, bulge: 0.22 });
const DR = 0.22, DZ = 0.05, DH = 0.115;
const dome = (r) => DZ + DH * Math.sqrt(Math.max(0, 1 - (r / DR) ** 2)) ** 0.8;
const GR = 0.088, GZ = dome(GR) - 0.004;

export default starCreature({
  id: 'staryu', size: 1.08, hover: 0.24, cy: 0.44, radius: 0.42, rest: 0.1,
  front, coreR: 0.25, spillZ: 0.0, gem: { r: GR, h: 0.062, z: GZ },
  flex: [0.29, 0.39, 0.05],
  motion: { stiff: { 2: 0.3 }, move: 13, flex: 1 },
  pal: { body: 0xd6a04a, body2: 0xc08434, body3: 0xa86c28, gold: 0xffdc3c, gold2: 0xf0a818, gold3: 0xa85a0c, gem: 0x5c0216, gem2: 0xe0102e, gem3: 0xff7a70, fx: 0xff2a48, trail: 0xffd890, line: 0x4a2408, ao: [0.7, 0.5, 0.42] },
  shinyPal: { body: 0xeef0dc, body2: 0xd6dcc8, body3: 0xb4bcae, gold: 0xffe680, gold2: 0xe8c050, gold3: 0xb08a30, gem: 0x1a2a90, gem2: 0x4a7cff, gem3: 0xb8d4ff, fx: 0x4a80ff, trail: 0xc8dcff, line: 0x5a5c58, shade: 0xe8ecff },
  build(M, api) {
    api.star(0, { shade: (p, side, a, v) => {
      const r = Math.hypot(p.x, p.y);
      let s = 1 - 0.25 * smooth(0.8, 1, v) * (1 - smooth(0.35, 0.6, a));
      if (side > 0) s *= lerp(0.45, 1, smooth(DR * 0.95, DR * 1.35, r));
      return s;
    } });
    // domed setting
    const prof = [];
    for (let i = 0; i <= 12; i++) { const r = lerp(GR * 0.8, DR, i / 12); prof.push([r, dome(r), i < 2 ? 0.6 : 1 - 0.3 * smooth(0.8, 1, i / 12)]); }
    prof.push([DR * 1.01, DZ - 0.01, 0.6], [DR * 0.95, DZ - 0.06, 0.4]);
    lathe(M, prof);
    // bezel
    lathe(M, [[GR * 0.97, GZ + 0.004, 0.6], [GR * 1.04, GZ + 0.016, 1], [GR * 1.16, GZ + 0.014, 1], [GR * 1.26, GZ - 0.004, 0.7]], { n: 40 });
    cabochon(M, GR, 0.062, GZ);
    // six ribs hooking over the rim
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3, c = Math.cos(a), s = Math.sin(a);
      const P = (r, z) => V3(c * r, s * r, z);
      const pts = [P(GR * 1.12, dome(GR * 1.12) + 0.002), P(0.14, dome(0.14) + 0.016), P(0.185, dome(0.185) + 0.026), P(0.226, dome(0.21) + 0.045), P(0.246, 0.085), P(0.244, 0.05), P(0.215, 0.02)];
      strap(M, pts, { w: (u) => lerp(0.026, 0.033, smooth(0, 0.5, u)), t: 0.014, n: 22, up: (u, p) => V3(c * smooth(0.3, 0.8, u) * 1.5, s * smooth(0.3, 0.8, u) * 1.5, 1 - smooth(0.6, 1, u)), ao: (u) => 1 - 0.4 * smooth(0.75, 1, u) });
    }
    // band that leaves the setting, wraps the lower arm and returns
    const S = front, k = 2, Z = V3(0, 0, 1);
    const on = (a, w, l) => S.at(k, a, w, S.surfW(a, w, 1) + l);
    armBand(M, S, k, {
      a0: 0.285, a1: 0.325, w: 0.025, t: 0.011, flare: 1.15, weight: (p) => api.weight(0, k, p),
      lead0: [[S.at(k, 0.13, -0.1, 0.06), Z], [on(0.19, -0.125, 0.03), Z], [on(0.245, -0.115, 0.022), Z]],
      lead1: [[on(0.27, 0.075, 0.022), Z], [on(0.215, 0.085, 0.03), Z], [S.at(k, 0.15, 0.08, 0.07), Z]],
    });
  },
});
