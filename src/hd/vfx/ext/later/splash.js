// Move effect: splash. The user flops about in a puddle of its own making and achieves nothing.
import { GEO } from '../../geo.js';
import { V, TAU, cnt, seg, ease, clamp, lerp, rand, SH, PAL } from '../../stage.js';
import { snd, ring, groundRing, puddle, drops, mist, crown, tendrils } from '../../kit.js';

const W = PAL.water, DUR = 2;
// Moments in the clip where the body hits the ground, and how hard.
const LANDS = [[0.36, 1], [0.52, 0.7], [0.68, 0.55]];

function plop(S, g, R, k) {
  const at = V(g.x, 0.25, g.z), dirs = [];
  for (let i = 0, n = Math.round(3 + 2 * k); i < n; i++) { const a = (i / n) * TAU + rand(-0.3, 0.3); dirs.push(V(Math.cos(a), rand(0.9, 1.5), Math.sin(a)).normalize()); }
  crown(S, V(g.x, 0.02, g.z), R * (1.0 + 0.5 * k), R * 0.55 * k, { life: 0.45, foam: 0.5 });
  tendrils(S, at, dirs.length, R * 1.3 * k, { dirs, r: 0.07 * R, life: 0.4 });
  drops(S, at, 40 * k, 4.5 * Math.sqrt(R), { up: 5 * (0.6 + 0.4 * k), s: 0.07 * R, jit: 0.3 * R });
  groundRing(S, g, R * (2.2 + k), { pal: W, life: 0.7, glow: 0.5 });
  S.after(0.12, () => groundRing(S, g, R * (1.6 + 0.8 * k), { pal: W, life: 0.6, glow: 0.4, op: 0.5 }));
  mist(S, at, 2, { s: 0.45 * R, r: 0.6 * R, a: 0.3 });
  S.ripple(g, 0.6 * k);
  snd(k === 1 ? 'water' : 'pop');
}

// A single bubble drifts up and pops.
function lone(S, a, r) {
  const b = a.clone().add(V(0.15, 0.9, 0));
  S.shape('bubble', GEO.sphere(), { pal: [0x2a70e0, 0x3aa0ff, 0xa8ecff, 0xffffff], life: 0.5, glow: 0.4, order: 15, fn: (f, k) => {
    f.mesh.position.lerpVectors(a, b, ease.out(k)); f.mesh.position.x += Math.sin(k * 9) * 0.05;
    f.mesh.scale.setScalar(Math.max(0.01, r * ease.back(seg(k, 0, 0.35)) * (1 + Math.sin(k * 18) * 0.05)));
    if (k >= 1) {
      ring(S, b, r * 2.2, { pal: W, face: 'cam', life: 0.22, w: 0.18, r0: 0.45, glow: 0.7 });
      drops(S, b, 8, 2.5, { up: 1.5, s: 0.04, life: 0.6 });
      snd('pop');
    }
  } });
}

async function splash(C) {
  const S = C.S, A = C.A, g = C.home.clone().setY(0), R = clamp(A.h * 0.6, 0.8, 1.8);
  C.camA({ d: 1.3, h: 0.7, ly: 0.2, push: 0.4 });
  puddle(S, g, R * 1.7, 3.2, { grow: 0.4 });
  groundRing(S, g, R * 2, { pal: W, life: 0.6, glow: 0.4 });
  const acted = C.play('splash', DUR);
  if (!acted) C.play('happy', DUR);
  let next = 0, leapt = false;
  await C.tw(DUR, (_, t) => {
    if (!leapt && t >= 0.1) {
      leapt = true; snd('whoosh');
      drops(S, V(g.x, 0.3, g.z), 18, 2.5, { up: 5, s: 0.06 * R, jit: 0.3 });
      S.emit(0.45, 40, () => drops(S, C.mouth(), 1, 1.5, { up: 1, s: 0.05 * R, life: 0.8 }));
    }
    if (next < LANDS.length && t >= LANDS[next][0]) { plop(S, g, R, LANDS[next][1]); if (++next === LANDS.length) C.hit(); }
    if (!acted) {
      // Models without the clip hop and tip over instead.
      const i = LANDS.findIndex(([l]) => t < l), t0 = i > 0 ? LANDS[i - 1][0] : 0.1, u = i < 0 ? 0 : seg(t, t0, LANDS[i][0]), arc = Math.sin(Math.PI * u);
      C.o.position.y = g.y + arc * (i === 0 ? 1.2 : 0.5) * R;
      C.o.rotation.z = C.rot0.z + arc * (i % 2 ? -0.9 : 0.9);
    }
  }, ease.lin);
  for (let i = 0, n = cnt(6); i < n; i++) S.P.add(SH.bubble, V(g.x + rand(-R, R), rand(0.2, 0.6), g.z + rand(-R, R)), V(0, rand(0.6, 1.2), 0), { c: 0x70c8ff, s: rand(0.05, 0.09), s1: 0.1, life: rand(0.6, 1), wob: 3, I: 0.4 });
  lone(S, C.mouth().addScaledVector(C.dir, 0.2), lerp(0.14, 0.22, seg(R, 0.8, 1.8)));
  await C.wait(0.6);
}

export const MOVES = { splash };
