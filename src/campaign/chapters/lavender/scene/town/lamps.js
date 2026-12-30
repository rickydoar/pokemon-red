import { lampLit, player } from '../../layout/flags.js';
import { Kit, M, C, BLOOMS, WHITE, TAU, PI, mul, lit, prism, faces, flame, ring, bouquet, stepStone, TOWN, damp } from './kit.js';
import { solid } from './mat.js';
import { lampFx } from './fx.js';
import { LAMP_YAW } from './plan.js';

// The three memorial lanterns of the keeper's request. Their light follows lampLit(i) every frame.

const A6 = 0, FIRE = 1.95;

function body(K) {
  const st = 0xcfc6d8;
  // broad round dais, flush enough to walk over
  K.mat(C.stone2, 'stone'); K.lathe(0, -0.4, 0, [[1.7, 0, 0.7], [1.7, 0.46], [1.6, 0.5], [0, 0.5]], 20);
  K.mat(C.pale, 'stone'); K.lathe(0, 0.1, 0, [[1.25, 0], [1.2, 0.05], [0, 0.05]], 20);
  K.mat(C.stone, 'stone'); prism(K, 0, 0.1, 0, [[0.72, 0, 0.75], [0.7, 0.25], [0.5, 0.4], [0.3, 0.5]], 6, A6);
  K.mat(st, 'stone'); K.lathe(0, 0.55, 0, [[0.26, 0, 0.85], [0.2, 0.4], [0.27, 0.45], [0.27, 0.55], [0.2, 0.6], [0.2, 0.95]], 10);
  prism(K, 0, 1.45, 0, [[0.22, 0, 0.8], [0.55, 0.18], [0.6, 0.3], [0, 0.3]], 6, A6);
  // open firebox
  for (let i = 0; i < 6; i++) { const a = A6 + (i / 6) * TAU; K.rbox(Math.cos(a) * 0.42, FIRE + 0.2, Math.sin(a) * 0.42, 0.11, 0.82, 0.11, 0, -a, 0, { b: 0.02 }); }
  faces(K, 0.42, 6, (hw, j) => { if (j === 4) { K.mat(mul(st, 0.85), 'stone'); K.box(0, FIRE + 0.2, 0, hw * 2, 0.8, 0.06, { b: 0 }); } }, A6);
  K.mat(0x2a2430, 'stone'); K.lathe(0, 1.75, 0, [[0.3, 0], [0.3, 0.06], [0, 0.08]], 8);
  // soot-dark core, hidden by the light once lit
  K.mat([0.012, 0.01, 0.02], 'plain', M.dark); prism(K, 0, 1.78, 0, [[0.33, 0], [0.33, 0.72]], 6, A6);
  // two-storey roof
  K.mat(st, 'stone'); prism(K, 0, FIRE + 0.58, 0, [[0.3, 0.05, 0.6], [0.95, 0, 0.8], [1.0, 0.1], [0.55, 0.26], [0.3, 0.45]], 6, A6);
  for (let i = 0; i < 6; i++) { const a = A6 + (i / 6) * TAU; K.ball(Math.cos(a) * 0.98, FIRE + 0.72, Math.sin(a) * 0.98, 0.09, 0.11, 0.09, 6, 4); }
  prism(K, 0, FIRE + 1.0, 0, [[0.26, 0, 0.8], [0.26, 0.2], [0.6, 0.22, 0.8], [0.62, 0.3], [0.3, 0.45], [0.12, 0.62]], 6, A6);
  K.mat(C.gold, 'plain', M.gloss); K.lathe(0, FIRE + 1.58, 0, [[0.14, 0], [0.2, 0.15], [0.1, 0.32], [0.12, 0.4], [0, 0.7]], 8);
  // a pale remembrance ribbon tied round the shaft
  K.mat(0xf0e8ff, 'cloth'); K.cyl(0, 1.2, 0, 0.24, 0.24, 0.18, 10);
  K.mat(0xc8a8ff, 'cloth');
  for (const s of [-1, 1]) {
    K.swayFn = (x, y) => Math.max(0, 1.3 - y) * 0.3;
    K.grid(1, 4, (u, v) => [s * (0.06 + v * 0.16) + (u - 0.5) * 0.12, 1.3 - v * 0.7, 0.25 + v * 0.12], { two: true });
    K.swayFn = null;
  }
  bouquet(K, -0.95, 0.15, 0.55, 1.4, WHITE); bouquet(K, 0.95, 0.15, 0.55, 1.4, BLOOMS);
  for (const s of [-1, 1]) { K.mat(0xf0e6d0); K.cyl(s * 0.55, 0.15, 0.95, 0.06, 0.06, 0.25, 6, { b: 0 }); K.cyl(s * 0.72, 0.15, 0.88, 0.05, 0.05, 0.16, 6, { b: 0 }); }
}

function fire() {
  const K = new Kit(3);
  flame(K, 0, 1.9, 0, 0.2, 0.62, [1.8, 1.0, 0.5]);
  K.mat(lit(0xffb060, 1.5), 'plain', M.emit); prism(K, 0, 1.78, 0, [[0.36, 0, 1.3], [0.36, 0.74, 0.6]], 6, A6);
  K.mat(lit(0xffc080, 2.2), 'plain', M.emit); prism(K, 0, FIRE + 1.02, 0, [[0.275, 0], [0.275, 0.16]], 6, A6);
  ring(K, 0, 0.17, 0, 1.05, 0.035, 32, 3);
  K.mat(lit(0xffa040, 2.6), 'plain', M.emit);
  for (const s of [-1, 1]) for (const [x, y, z] of [[0.55, 0.4, 0.95], [0.72, 0.31, 0.88]]) K.lathe(s * x, y, z, [[0.02, 0], [0.045, 0.06], [0, 0.17]], 5, { crease: 0 });
  const m = solid(K, undefined, { cast: false, name: 'lav-lamp-fire' }); K.release();
  return m;
}

export function buildLamps(B) {
  const proto = fire();
  const lamps = TOWN.lanterns.map(([x, z], i) => {
    const y = B.h(x, z), ry = LAMP_YAW[i];
    B.put(x, z, ry, body, { r: 0.45, space: 3.2 });
    B.mow(x, z, 2.4);
    // stepping stones leading up
    for (let k = 0; k < 4; k++) { const d = 2.3 + k * 0.95, o = (k % 2 ? 0.2 : -0.2), px = x + Math.sin(ry) * d + Math.cos(ry) * o, pz = z + Math.cos(ry) * d - Math.sin(ry) * o; stepStone(B.K, px, B.h(px, pz), pz, 0.42); }
    // a crescent of white lilies behind
    for (let k = -4; k <= 4; k++) { const a = ry + PI + k * 0.3, d = 2.5 + (k % 2 ? 0.5 : 0), px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d; if (B.wet(px, pz) > 0.5) (k % 2 ? B.flora.lilies(px, B.h(px, pz), pz, 1.1) : B.flora.lavender(px, B.h(px, pz), pz, 1.2)); }
    const m = proto.clone(); m.position.set(x, y, z); m.rotation.y = ry; m.visible = false; B.add(m);
    return { x, y, z, m, on: 0, burst: 99 };
  });
  const [hx, hz] = TOWN.memorial, hy = B.h(hx, hz);
  const F = lampFx(lamps.map((l) => [l.x, l.y + FIRE + 0.2, l.z, l.y + 0.08]), [hx, hy + 4, hz, hy + 0.1]);
  B.add(F.object);
  const { uLit, uBurst, uAt } = F.u;
  let done = 99;
  const sync = (snap, dt) => {
    let all = 1;
    lamps.forEach((l, i) => {
      const want = lampLit(i) ? 1 : 0;
      l.on = snap ? want : damp(l.on, want, want ? 3 : 8, dt);
      if (Math.abs(l.on - want) < 0.01) l.on = want;
      l.m.visible = want === 1;
      l.burst = snap ? 99 : Math.min(99, l.burst + dt);
      uLit.value.setComponent(i, l.on); uBurst.value.setComponent(i, l.burst);
      all *= l.on;
    });
    done = snap ? 99 : Math.min(99, done + dt);
    uLit.value.w = all; uBurst.value.w = done;
    if (B.S.tower) B.S.tower.u.y = 1 + all * 0.15 + (done < 8 ? Math.sin(Math.min(1, done / 8) * PI) * 0.8 : 0);
  };
  sync(true, 0);
  B.onUpdate((dt) => sync(false, dt));
  B.A.arrive = () => sync(true, 0);
  B.A.onEvent = (name, arg) => {
    if (name === 'lamp') {
      let i = Number(arg);
      if (!lamps[i]) { const p = player(); i = p ? lamps.reduce((b, l, k) => (Math.hypot(l.x - p.x, l.z - p.z) < Math.hypot(lamps[b].x - p.x, lamps[b].z - p.z) ? k : b), 0) : 0; }
      lamps[i].burst = 0;
    } else if (name === 'lamps_done') {
      const p = player() || { x: hx, z: hz };
      uAt.value.set(p.x, B.h(p.x, p.z), p.z); done = 0;
    }
  };
}
