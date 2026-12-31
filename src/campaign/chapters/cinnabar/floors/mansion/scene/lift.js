import * as THREE from 'three';
import { UPPER_AT } from '../layout.js';
import { released } from '../../../layout/mansion.js';
import { MKit, F, HP } from '../../../scene/manor-kit.js';
import { L } from '../../../scene/manor-lab.js';

// Service lift in the containment chamber. Its lamps wake once the Secret Key is found.

const CHEVRON = [[-0.7, -0.2], [0, 0.15], [0.7, -0.2], [0.7, 0.02], [0, 0.37], [-0.7, 0.02]];

export function serviceLift(R) {
  const [x, z] = UPPER_AT.chute, K = R.K, r = 1.3, glow = 0x60f0b0;
  K.push(x, 0, z);
  K.s(L.dark, 'plain', F.metal); K.box(0, 0.03, 0, r * 2 + 0.3, 0.06, r * 2 + 0.3, { b: 0.02 });
  K.s(L.mid, 'plain', F.metal); K.flat(-r + 0.1, -r + 0.1, r - 0.1, r - 0.1, 0.065);
  K.s(L.warn, 'plain', F.hazard); for (const s of [-1, 1]) { K.flat(s * r - 0.1, -r, s * r + 0.1, r, 0.07); K.flat(-r, s * r - 0.1, r, s * r + 0.1, 0.07); }
  K.s(L.steel, 'plain', F.metal);
  for (let i = 0; i < 3; i++) { K.push(0, 0.07, 0.6 - i * 0.55, 0, -HP); K.extrude(CHEVRON, 0, 0.005, { b: 0, back: false }); K.pop(); }
  // low guide posts, kept short so the camera sees past them
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    K.s(L.dark, 'plain', F.metal); K.box(a * (r + 0.15), 0.5, b * (r + 0.1), 0.24, 1.0, 0.24, { b: 0.03 });
    K.s(L.warn, 'plain', F.hazard); K.box(a * (r + 0.15), 0.7, b * (r + 0.1), 0.26, 0.2, 0.26, { b: 0 });
  }
  K.s(L.steel, 'plain', F.metal); for (const a of [-1, 1]) K.rod([a * (r + 0.15), 0.9, -0.2], [a * (r + 0.15), 0.9, r + 0.1], 0.04, 0.04, 6);
  K.s(0xc89a48, 'plain', F.metal); K.box(r + 0.15, 1.15, -r - 0.1, 0.3, 0.3, 0.3, { b: 0.04 });
  K.pop();

  R.later((_, mat) => {
    const G = new MKit(5);
    G.push(x, 0, z);
    G.lit(glow, 1.1);
    for (let i = 0; i < 3; i++) { G.push(0, 0.08, 0.6 - i * 0.55, 0, -HP); G.extrude(CHEVRON, 0, 0.005, { b: 0, back: false }); G.pop(); }
    for (const s of [-1, 1]) { G.flat(s * (r - 0.2) - 0.04, -r + 0.2, s * (r - 0.2) + 0.04, r - 0.2, 0.08); G.flat(-r + 0.2, s * (r - 0.2) - 0.04, r - 0.2, s * (r - 0.2) + 0.04, 0.08); }
    for (const a of [-1, 1]) for (const b of [-1, 1]) if (a < 0 || b > 0) G.ball(a * (r + 0.15), 1.1, b * (r + 0.1), 0.13);
    G.pop();
    const m = new THREE.Mesh(G.geometry(), mat);
    R.group.add(m);
    R.anim(() => { m.visible = released(); });
  });
}
