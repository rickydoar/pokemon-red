import * as THREE from 'three';
import { createIndoorLight } from '../light.js';
import { createNature } from '../nature.js';
import { QUALITY, shader } from '../shared.js';
import { rng, smooth, damp } from '../../core.js';
import { Kit, C, S, set, gold, glow, gloss, gem, pearl, lamp, aquaMat, kitMesh, seg } from './water/mat.js';
import { createPool, bakeField } from './water/pool.js';
import { WaterFX, glassBuf, glassMesh, rose, PREMUL } from './water/fx.js';
import { createCrowd } from './water/crowd.js';
import { arenaFloor } from './water/floor.js';
import { column, shell, emblem, starGem, drum, palm, lotus, lilyPad, Cloth, signMesh, archFrame, archPts } from './water/props.js';

// Cerulean Gym stadium: a sunlit glass-domed rotunda around a lagoon.
const TAU = Math.PI * 2;
const WY = -0.1;           // water level, kept high so low cameras still see it
const FLOOR = 15.3;        // walkable disc
const A0 = Math.atan2(-60, -24); // bearing of the grand cascade
const R_STAND = 29, ROWS = 6, ROW_D = 1.45, ROW_H = 0.85, Y_STAND = 2.8;
const R_BACK = R_STAND + 0.5 + ROWS * ROW_D, Y_BACK = Y_STAND + ROWS * ROW_H;
const R_WALL = R_BACK + 1.2, Y_WALL = 17, DOME_H = 14;
const DEEP = 0x1c4a96, POOLC = 0x3fb8e4;

// Sectors around the bowl, in degrees starting at the grand cascade.
const PLAN = [['grand', 44], ['s', 26], ['s', 26], ['fall', 24], ['s', 26], ['s', 26], ['fall', 26], ['s', 26], ['s', 26], ['fall', 24], ['s', 26], ['s', 30], ['s', 30]];

const P = (a, r, y = 0) => [Math.cos(a) * r, y, Math.sin(a) * r];
const face = (a) => Math.atan2(-Math.cos(a), -Math.sin(a)); // local +Z toward the center
const L = (a, r, x, y, z) => { const c = Math.cos(a), s = Math.sin(a); return [c * (r - z) - s * x, y, s * (r - z) + c * x]; };

export function build(A) {
  const Sc = A.scene, R = rng(2027), rnd = (a, b) => a + (b - a) * R();
  const sunDir = new THREE.Vector3(0.62, 0.68, 0.4).normalize();
  A.light = createIndoorLight(Sc, {
    sunDir, sunColor: 0xffecd0, sunPower: 2.6, ambSky: [0.40, 0.48, 0.70], ambGround: [0.24, 0.40, 0.54],
    zenith: 0x2a7ae0, horizon: 0xbfe4f8, fog: 0x9ccdf0, fogDensity: 0.0028, background: 0x9ccdf0,
    far: 80, wind: 0.5, grade: 1, bloom: 1.2, charFill: [0.08, 0.09, 0.11],
  });

  const K = new Kit(11), K2 = new Kit(12), fx = new WaterFX(9), cloth = new Cloth(), G = glassBuf();
  const plants = [], add = (kind, [x, y, z], s, variant = 0, tint) => plants.push({ kind, x, y, z, s, r: R() * TAU, variant, tint });
  const seats = [], isles = [];
  const total = PLAN.reduce((s, p) => s + p[1], 0);
  let acc = A0 - (PLAN[0][1] / total) * Math.PI;
  const sectors = PLAN.map(([kind, deg], i) => { const w = (deg / total) * TAU, s = { kind, i, a0: acc, w, a: acc + w / 2 }; acc += w; return s; });

  // ---------- floor rim ----------
  set(K, C.ivory);
  set(K, 0x3a90c8); K.lathe(0, 0, 0, [[FLOOR + 0.5, -1, 0.7], [FLOOR + 0.5, -0.2], [FLOOR + 0.3, -0.05], [FLOOR - 0.02, -0.01]], 128);

  sectors.forEach((s, i) => {
    if (s.kind === 's') stand(s, sectors[(i + sectors.length - 1) % sectors.length], sectors[(i + 1) % sectors.length]);
    else if (s.kind === 'grand') grand(s);
    else smallFall(s);
  });

  function stand(s, prev, next) {
    const { a, a0, w } = s, n = 10, o = { a0, arc: w };
    set(K, DEEP, S.tile); K.lathe(0, 0, 0, [[R_STAND, Y_STAND - 0.2], [R_STAND, 1.2, 0.9], [R_STAND, -1, 0.7]], n, o);
    set(K, C.blue, S.wave); K.lathe(0, 0, 0, [[R_STAND - 0.04, Y_STAND - 0.25], [R_STAND - 0.04, 1.3]], n, o);
    gold(K); K.lathe(0, 0, 0, [[R_STAND - 0.08, 1.36], [R_STAND - 0.08, 1.24]], n, o);
    set(K, C.ivory); K.lathe(0, 0, 0, [[R_STAND + 0.5, Y_STAND + 0.55], [R_STAND - 0.2, Y_STAND + 0.55], [R_STAND - 0.28, Y_STAND + 0.4], [R_STAND - 0.12, Y_STAND + 0.28], [R_STAND - 0.12, Y_STAND - 0.25, 0.8], [R_STAND, Y_STAND - 0.25, 0.7]], n, o);
    gold(K); K.lathe(0, 0, 0, [[R_STAND - 0.15, Y_STAND + 0.14], [R_STAND - 0.15, Y_STAND]], n, o);
    lamp(K, 0x30b8f0); K.lathe(0, 0, 0, [[R_STAND - 0.06, 0.42], [R_STAND - 0.06, 0.26]], n, o);
    // arched niches in the front wall
    for (const f of [-0.3, 0, 0.3]) {
      const t = a + f * w, [x, , z] = P(t, R_STAND - 0.05);
      K.push(x, 1.9, z, face(t));
      if (f === 0) { starGem(K, 0.62); K.pop(); continue; }
      gold(K); K.torus(0, 0, 0.05, 0.34, 0.1, 12, 5); set(K, 0x10285a); K.ball(0, 0, 0, 0.3, 0.3, 0.1, 8, 4); K.pop();
      fx.jet(P(t, R_STAND - 0.15, 1.9), P(t, R_STAND - 2.6, WY), 0.6, 0.17, { drops: 6, churn: 1.7 });
    }
    for (let j = 0; j < ROWS; j++) {
      const r = R_STAND + 0.5 + j * ROW_D, y = Y_STAND + j * ROW_H;
      set(K, j % 2 ? 0x4a6aa0 : 0x3e5e96);
      K.lathe(0, 0, 0, [[r + ROW_D, y, 0.7], [r, y, 1], [r, y - ROW_H, 0.65]].slice(0, j ? 3 : 2), n, o);
      const len = w * r - 2.6, cnt = Math.floor(len / (1.05 / Math.min(1, 0.45 + QUALITY.k * 0.55)));
      for (let k = 0; k < cnt; k++) {
        if (R() < 0.08) continue;
        const t = a0 + (1.3 + ((k + 0.5 + rnd(-0.15, 0.15)) / cnt) * len) / r;
        seats.push([...P(t, r + 0.6, y), face(t), s.i]);
      }
    }
    set(K, C.ivory); K.lathe(0, 0, 0, [[R_WALL, Y_BACK], [R_BACK, Y_BACK], [R_BACK, Y_BACK - ROW_H, 0.7]], n, o);
    // cheek walls closing the stands beside cascades
    for (const [nb, e] of [[prev, a0], [next, a0 + w]]) {
      K.push(0, 0, 0, -e);
      if (nb.kind !== 's') {
        set(K, C.ivory, S.stone);
        K.extrude([[R_STAND - 0.2, -1], [R_WALL, -1], [R_WALL, Y_BACK + 0.5], [R_BACK, Y_BACK + 0.5], [R_STAND - 0.2, Y_STAND + 0.8]], -0.35, 0.35, { b: 0.08 });
        gold(K); K.rod([R_STAND - 0.2, Y_STAND + 0.9, 0], [R_BACK, Y_BACK + 0.6, 0], 0.14, 0.14, 6);
      } else if (nb === prev) {
        set(K, 0x8a9cc0); K.extrude([[R_STAND + 0.5, Y_STAND], [R_BACK, Y_STAND], [R_BACK, Y_BACK - 0.6], [R_STAND + 0.5, Y_STAND + 0.1]], -0.6, 0.6, { b: 0 });
      }
      K.pop();
    }
    cloth.bunting(K, P(a0, R_BACK - 0.4, Y_WALL - 1.2), P(a0 + w, R_BACK - 0.4, Y_WALL - 1.2), 1.6, 14, 0.75);
    // dancing jets
    for (let j = -1; j <= 1; j++) { const [x, , z] = P(a + j * 0.11 * w, 27.2); fx.plume(x, WY, z, 3.8 - Math.abs(j) * 0.9, 0.28, { ph: s.i * 1.3 + j * 0.45, amt: 1, drops: 14, mist: j ? 0 : 2, churn: 1.3 }); }
  }

  // Solid backing that closes a cascade sector.
  function backing(s, h) {
    set(K, DEEP, S.stone); K.lathe(0, 0, 0, [[R_WALL - 0.3, h], [R_WALL - 0.3, -1, 0.7]], 10, { a0: s.a0, arc: s.w });
    set(K, C.ivory); K.lathe(0, 0, 0, [[R_WALL, h + 0.5], [R_WALL - 0.8, h + 0.5], [R_WALL - 0.8, h], [R_WALL - 0.3, h - 0.1]], 10, { a0: s.a0, arc: s.w });
  }

  // One curved tier of a cascade: a drum whose front spills water.
  function tier(cx, cz, r, y0, y1, dir, arc, o) {
    set(K, C.ivory, S.stone); drum(K, cx, y0 - 1, cz, r, y1 - y0 + 1, { seg: 40, inner: r - 0.5 });
    set(K, DEEP, S.tile); K.lathe(cx, y0 - 0.5, cz, [[r + 0.04, 0, 0.7], [r + 0.04, y1 - y0 + 0.2]], 20, { a0: dir - arc / 2 - 0.05, arc: arc + 0.1 });
    set(K, C.pearl); K.lathe(cx, y1 - 0.35, cz, [[r, 0, 0.8], [r + 0.25, 0.1], [r + 0.25, 0.35], [r + 0.1, 0.45], [r - 0.5, 0.45], [r - 0.55, 0.2, 0.7]], 40);
    gold(K); K.lathe(cx, y1 - 0.55, cz, [[r + 0.08, 0], [r + 0.08, 0.16]], 40);
    gloss(K, POOLC); K.lathe(cx, y1 + 0.02, cz, [[r - 0.5, 0], [0, 0]], 24);
    fx.arcFall(cx, y1 + 0.12, cz, r + 0.2, dir, arc, y0, o);
  }

  function tower(x, z, y, h, r, dir, banner) {
    set(K, C.ivory, S.stone); drum(K, x, -1, z, r * 1.25, y + 1, { seg: 20 });
    set(K, C.blue, S.tile); K.lathe(x, 0, z, [[r * 1.28, 0], [r * 1.28, 1.2]], 20);
    gold(K); K.lathe(x, y - 0.4, z, [[r * 1.3, 0], [r * 1.3, 0.18]], 20);
    column(K, x, y, z, r * 0.8, h);
    gold(K); K.lathe(x, y + h, z, [[r, 0], [r * 0.5, r * 0.4], [r * 1.05, r * 1.0], [r * 0.85, r * 1.05]], 14);
    const oy = y + h + r * 1.6;
    glow(K, 0x60d0ff); K.ball(x, oy, z, r * 0.75, r * 0.75, r * 0.75, 14, 10);
    fx.halo(x, oy, z, r * 3.2, 2, 0.8);
    if (banner) cloth.banner(x - Math.cos(dir) * (r + 0.25), y + h - r * 1.2, z - Math.sin(dir) * (r + 0.25), face(dir), r * 1.7, h * 0.62, banner);
  }

  function grand(s) {
    const a = s.a, dir = a + Math.PI, ry = face(a);
    backing(s, 6);
    const [cx, , cz] = P(a, 39);
    // temple front with a stained-glass rose
    const at = (x, y, z) => L(a, 38.5, x, y, z);
    K.push(...at(0, 0, 0), ry);
    set(K, C.ivory, S.stone); K.extrude(archPts(17, 17.5, 8.5, 24), -1.5, 0, { b: 0.15, back: false });
    set(K, DEEP, S.scale); K.push(0, 0, 0); K.extrude(archPts(14.5, 16.3, 7.25, 24), 0, 0.15, { b: 0.05, back: false }); K.pop();
    gold(K); archFrame(K, 14.5, 16.3, 0.22, 0.25); archFrame(K, 17, 17.5, 0.3, 0.1);
    K.torus(0, 10.3, 0.4, 5.3, 0.3, 48, 6);
    K.pop();
    rose(G, (x, y) => at(x, 10.3 + y, 0.3), 5.2, 1.4);

    tier(cx, cz, 11.5, WY, 2.0, dir, 1.75, { reach: 1.0, scale: 1.1, mist: 14, drops: 40, churn: 4.5 });
    tier(cx, cz, 8.6, 2.0, 4.6, dir, 1.7, { reach: 1.1, scale: 1.1, mist: 6, drops: 30, churn: 0 });
    tier(cx, cz, 6.0, 4.6, 7.2, dir, 1.6, { reach: 1.0, scale: 1.1, mist: 5, drops: 24, churn: 0 });
    // crest
    const [ex, , ez] = P(a, 35.0);
    K.push(ex, 7.0, ez, ry, -0.12); shell(K, 6.0, { ribs: 11, span: 3.4, depth: 1.0, c1: 0xffe2d0, c2: 0xee7f86 }); K.pop();
    set(K, C.pearl); K.lathe(...P(a, 34.4, 7.1), [[1.6, 0, 0.8], [1.3, 0.4], [0.9, 0.55], [1.4, 1.0], [1.3, 1.1], [0, 1.05]], 20);
    K.push(...P(a, 33.9, 10.2), ry); emblem(K, 3.3); K.pop();
    K.push(...P(a, 34.3, 10.0), ry); gold(K); K.torus(0, 0, 0, 2.45, 0.15, 40, 6);
    for (let i = 0; i < 12; i++) { const t = (i / 12) * TAU; pearl(K); K.ball(Math.cos(t) * 2.45, Math.sin(t) * 2.45, 0.1, 0.24, 0.24, 0.24, 8, 6); }
    K.pop();
    fx.halo(...P(a, 33, 10), 4.5, 2, 0.45);
    for (const sd of [-1, 1]) {
      const [tx, , tz] = L(a, 33.5, sd * 10.6, 0, 0);
      tower(tx, tz, 3.2, 5.8, 1.15, a, C.blue);
      // garden terraces
      const [gx, , gz] = L(a, 37.5, sd * 12.5, 0, 0);
      set(K, C.ivory, S.stone); drum(K, gx, -1, gz, 3.4, 6.5, { seg: 20 });
      set(K, 0x4f9a48); K.lathe(gx, 5.5, gz, [[3.2, 0], [0, 0.4]], 14);
      palm(K, gx, 5.6, gz, 6.5, 0.15);
      for (let j = 0; j < 4; j++) add('bush', [gx + Math.cos(j * 1.6) * 2, 5.6, gz + Math.sin(j * 1.6) * 2], 1.4, 0);
      // leaping arcs framing the plunge pool
      for (let j = 0; j < 2; j++) {
        const t = dir + sd * (0.95 - j * 0.02), b = [cx + Math.cos(t) * (13.5 + j * 1.3), WY, cz + Math.sin(t) * (13.5 + j * 1.3)];
        const t2 = dir + sd * (0.55 - j * 0.13), e = [cx + Math.cos(t2) * (14.5 + j * 0.4), WY, cz + Math.sin(t2) * (14.5 + j * 0.4)];
        fx.jet(b, e, 3.6 - j * 1.1, 0.2, { ph: j * 0.7, amt: 0.6, drops: 8 });
      }
    }
    isles.push([cx, cz, 11.5]);
    rainbow(P(a, 27, 0.5), ry, 9);
  }

  function smallFall(s) {
    const a = s.a, dir = a + Math.PI, ry = face(a);
    backing(s, 6);
    const [cx, , cz] = P(a, 36.5);
    const at = (x, y, z) => L(a, 38.6, x, y, z);
    K.push(...at(0, 0, 0), ry);
    set(K, C.ivory, S.stone); K.extrude(archPts(11, 16, 5.5, 20), -1.2, 0, { b: 0.12, back: false });
    set(K, DEEP, S.scale); K.extrude(archPts(9.2, 15, 4.6, 20), 0, 0.15, { b: 0.05, back: false });
    gold(K); archFrame(K, 9.2, 15, 0.18, 0.25); K.torus(0, 10.6, 0.4, 3.6, 0.22, 40, 6);
    K.pop();
    rose(G, (x, y) => at(x, 10.6 + y, 0.3), 3.5, 1.2);
    tier(cx, cz, 7.6, WY, 2.4, dir, 1.5, { reach: 0.9, scale: 0.9, mist: 8, drops: 24, churn: 4 });
    tier(cx, cz, 5.0, 2.4, 6.6, dir, 1.5, { reach: 1.1, scale: 0.9, mist: 8, drops: 20, churn: 0 });
    K.push(...P(a, 35.5, 6.4), ry, -0.12); shell(K, 4.2, { ribs: 9, span: 3.2, depth: 0.7, c1: 0xfff0dc, c2: 0xf0a070 }); K.pop();
    K.push(...P(a, 34.2, 9.0), ry); starGem(K, 1.9); K.pop();
    for (const sd of [-1, 1]) {
      const [tx, , tz] = L(a, 32.5, sd * 6.6, 0, 0);
      tower(tx, tz, 3, 5, 0.9, a, s.i % 2 ? C.coral : C.teal);
    }
    isles.push([cx, cz, 7.6]);
  }

  function rainbow(p, ry, r) {
    const g = new THREE.RingGeometry(r * 0.8, r, 48, 1, 0.12, Math.PI - 0.24);
    const m = new THREE.Mesh(g, shader({
      ...PREMUL, side: THREE.DoubleSide, uniforms: { uR: { value: r } },
      vertexShader: 'varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform float uR; varying vec2 vP; void main(){ float t=(length(vP)/uR-.8)/.2; float an=atan(vP.y,vP.x);
        vec3 c=clamp(abs(fract(t*.8+vec3(1.,.667,.333)+.75)*6.-3.)-1.,0.,1.);
        float k=sin(clamp(t,0.,1.)*3.1416)*smoothstep(.15,.9,an)*smoothstep(3.,2.2,an);
        gl_FragColor=vec4(c*k*.16*(1.-uDim),0.); }`,
    }));
    m.position.set(...p); m.rotation.y = ry; m.renderOrder = 5; m.userData.noReflect = true; Sc.add(m);
  }

  // ---------- fountains and islets in the lagoon ----------
  const floats = [];
  sectors.forEach((s, i) => {
    const prev = sectors[(i + sectors.length - 1) % sectors.length];
    if (s.kind !== 's' || prev.kind !== 's') return;
    const a = s.a0, [x, , z] = P(a, 25.2);
    floats.push([x, z, 2.4]);
    if (floats.length % 2) {
      isles.push([x, z, 2.5]);
      set(K, C.ivory); K.lathe(x, -1, z, [[2.6, 0, 0.7], [2.5, 1.3], [2.6, 1.4], [2.55, 1.6], [2.2, 1.6], [2.15, 1.45, 0.7]], seg(28, 16));
      set(K, C.blue, S.tile); K.lathe(x, -0.2, z, [[2.6, 0], [2.56, 0.45]], seg(28, 16));
      set(K, 0x5aa048); K.lathe(x, 0.45, z, [[2.2, 0], [1.4, 0.3], [0, 0.4]], 16);
      add('blossom', [x, 0.7, z], 0.85, 1);
      for (let j = 0; j < 4; j++) { const t = j * 1.57 + i; add('bush', [x + Math.cos(t) * 1.45, 0.6, z + Math.sin(t) * 1.45], 0.8, 0); add('flowers', [x + Math.cos(t + 0.8) * 1.65, 0.65, z + Math.sin(t + 0.8) * 1.65], 1.3, 0, 2); }
      for (let j = 0; j < fx.n(14); j++) fx.petal(x + rnd(-3, 3), rnd(5, 7), z + rnd(-3, 3), 0.09, 6);
      return;
    }
    isles.push([x, z, 1.9]);
    set(K, C.ivory);
    K.lathe(x, -1, z, [[1.9, 0, 0.7], [1.9, 1.35], [2.0, 1.45], [1.95, 1.6], [1.7, 1.6], [1.65, 1.4, 0.7]], seg(24, 14));
    set(K, C.blue, S.tile); K.lathe(x, -0.2, z, [[1.92, 0], [1.92, 0.5]], seg(24, 14));
    gloss(K, POOLC); K.lathe(x, 0.5, z, [[1.68, 0], [0, 0]], 16);
    set(K, C.pearl);
    K.lathe(x, 0.4, z, [[0.6, 0, 0.8], [0.35, 0.5], [0.3, 1.3], [0.7, 1.6, 0.85], [1.35, 2.0], [1.4, 2.15], [1.25, 2.15]], seg(20, 12));
    K.lathe(x, 2.4, z, [[0.25, 0, 0.8], [0.2, 0.9], [0.75, 1.3], [0.8, 1.42], [0.7, 1.42]], 14);
    gloss(K, POOLC); K.lathe(x, 2.5, z, [[1.3, 0], [0, 0]], 14); K.lathe(x, 3.78, z, [[0.72, 0], [0, 0]], 10);
    gold(K); K.lathe(x, 2.3, z, [[1.3, 0], [1.43, 0.12], [1.42, 0.2]], seg(20, 12));
    fx.curtain(x, 2.55, z, 1.4, 0.5, { reach: 0.22, churn: 0, scale: 0.5 });
    fx.curtain(x, 3.82, z, 0.8, 2.5, { reach: 0.3, churn: 0, scale: 0.4, seg: 18 });
    fx.plume(x, 3.8, z, 2.6, 0.15, { ph: i * 0.9, amt: 0.8, churn: 0, drops: 16, mist: 0 });
    for (let j = 0; j < 4; j++) { const t = a + j * 1.5708 + 0.78; fx.jet([x + Math.cos(t) * 3.6, WY, z + Math.sin(t) * 3.6], [x + Math.cos(t) * 1.1, 0.5, z + Math.sin(t) * 1.1], 2.2, 0.12, { ph: i * 0.9 + j, amt: 0.7, drops: 3, churn: 0.8 }); }
  });
  for (const [x, z, r] of floats) for (let j = 0; j < 6; j++) {
    const t = rnd(0, TAU), d = r + rnd(0.9, 2.4), px = x + Math.cos(t) * d, pz = z + Math.sin(t) * d;
    if (Math.hypot(px, pz) > 28.3) continue;
    lilyPad(K2, px, WY + 0.03, pz, rnd(0.35, 0.6));
    if (j % 2 === 0) lotus(K2, px, WY + 0.06, pz, 0.42);
  }
  // ---------- colonnade, clerestory and dome ----------
  let signs = 0;
  for (const s of sectors) {
    const e = s.a0, [x, , z] = P(e, R_BACK + 0.3);
    set(K, C.ivory, S.stone); K.rbox(x, Y_BACK / 2, z, 2.2, Y_BACK + 1, 2.2, 0, face(e), 0, { b: 0.1 });
    column(K, x, Y_BACK, z, 0.75, Y_WALL - Y_BACK);
    const wdt = s.w * R_WALL, y0 = Y_BACK - 0.5;
    G.grid(8, 3, (u, v) => ({ position: P(s.a0 + u * s.w, R_WALL, y0 + v * (Y_WALL - y0)), aUv: [u * wdt, v * (Y_WALL - y0)], aG: [1 / 2.6, 1 / 2.4, 1, 0.025] }));
    if (s.kind !== 's') continue;
    cloth.banner(...P(e, R_BACK - 0.8, Y_WALL - 1.4), face(e), 2.2, 6.4, s.i % 2 ? C.coral : C.blue);
    const pts = []; for (let j = 0; j <= 14; j++) { const u = j / 14; pts.push(P(s.a + (u - 0.5) * s.w * 0.94, R_WALL - 0.5, Y_BACK + 4.5 + Math.sin(u * Math.PI) * 4)); }
    set(K, C.pearl); K.tube(pts, 0.35, 6);
    if ([2, 5, 8, 11].includes(s.i) && signs++ < 4) {
      const sm = signMesh(10.5, 1.97); const [sx, sy, sz] = P(s.a, R_WALL - 1.8, 11.6); sm.position.set(sx, sy, sz); sm.rotation.y = face(s.a); Sc.add(sm);
      K.push(sx, sy, sz, face(s.a)); gold(K); K.box(0, 0, -0.15, 11, 2.4, 0.25, { b: 0.08 });
      for (const q of [-4, 4]) K.rod([q, 1.1, -0.15], [q, 5.6, -0.15], 0.06, 0.06, 4);
      K.pop();
    }
  }
  const NS = seg(96, 64);
  set(K, C.ivory); K.lathe(0, 0, 0, [[R_WALL + 0.5, Y_WALL + 1.5], [R_WALL - 1.6, Y_WALL + 1.5], [R_WALL - 1.8, Y_WALL + 1.2], [R_WALL - 1.7, Y_WALL + 0.2], [R_WALL - 1.3, Y_WALL - 0.2, 0.85], [R_WALL + 0.5, Y_WALL - 0.2, 0.8]], NS);
  set(K, DEEP, S.wave); K.lathe(0, 0, 0, [[R_WALL - 1.82, Y_WALL + 1.15], [R_WALL - 1.76, Y_WALL + 0.25]], NS);
  const dome = (t, v, inset = 0) => { const th = v * Math.PI * 0.5 * 0.86; return P(t, (R_WALL - 1) * Math.cos(th) - inset, Y_WALL + 1.4 + DOME_H * Math.sin(th)); };
  G.grid(NS, 10, (u, v) => ({ position: dome(u * TAU, v), aUv: [u * 72, v * 8], aG: [1, 1, 1, 0.03] }));
  for (let i = 0; i < 24; i++) {
    const t = A0 + (i / 24) * TAU, pts = []; for (let j = 0; j <= 10; j++) pts.push(dome(t, j / 10, 0.3));
    set(K2, C.pearl); K2.tube(pts, (q) => (i % 2 ? 0.26 : 0.5) * (1 - q * 0.4), 6);
  }
  for (const v of [0.3, 0.62, 1]) { const [x, y] = dome(0, v, 0.3); (v === 1 ? gold(K2) : set(K2, C.pearl)); K2.lathe(0, y, 0, [[x, 0.4], [x - 0.4, 0.3], [x - 0.4, -0.3], [x, -0.4], [x, 0.4]], 64); }
  const [ox, oy] = dome(0, 1);
  rose(G, (x, y) => [x, oy + 0.3, y], ox, 1.5);
  // chandelier of hanging droplets
  gold(K2); K2.lathe(0, 23, 0, [[9, 0.25], [8.7, 0.25], [8.7, -0.25], [9, -0.25], [9, 0.25]], 64);
  K2.lathe(0, 21.5, 0, [[5, 0.2], [4.8, 0.2], [4.8, -0.2], [5, -0.2], [5, 0.2]], 48);
  for (let i = 0; i < 16; i++) {
    const t = (i / 16) * TAU, [x, , z] = P(t, 8.85), dy = 21.6 - (i % 2) * 1.2;
    gold(K2); if (i % 4 === 0) { K2.rod([x, 23, z], P(t, ox, oy), 0.06, 0.06, 4); K2.rod([x, 23, z], P(t, 4.9, 21.5), 0.05, 0.05, 4); }
    K2.rod([x, 23, z], [x, dy, z], 0.04, 0.04, 3);
    glow(K2, i % 2 ? 0x70d8ff : C.warm); K2.ball(x, dy - 0.3, z, 0.38, 0.5, 0.38, 10, 8);
    fx.halo(x, dy - 0.3, z, 2.2, i % 2 ? 2 : 1, 0.7);
  }
  gem(K2, 0x30a0ff); K2.ball(0, 20.6, 0, 1.3, 1.7, 1.3, 16, 12); fx.halo(0, 20.6, 0, 6, 2, 0.6);

  // ---------- light shafts and sparkles ----------
  const beam = (x, z, w, k) => fx.shaft([x + sunDir.x * 36, -1 + sunDir.y * 36, z + sunDir.z * 36], [x, -1, z], w * 0.7, w, k);
  for (const [x, z, w, k] of [[-17, -13, 4.5, 1], [0, -24, 3.5, 0.8], [-22, 1, 4, 0.9], [6, -21, 3.5, 0.8], [-15, 15, 4, 0.8], [18, 10, 3.5, 0.7], [20, -8, 3.5, 0.7], [2, 22, 3.5, 0.7], [-24, -10, 2.5, 1], [-20, -6, 2, 1]]) beam(x, z, w, k);
  for (let i = 0; i < fx.n(180); i++) fx.star(...P(rnd(0, TAU), rnd(11, 28), 0.15), rnd(0.25, 0.55));
  for (let i = 0; i < fx.n(50); i++) fx.star(...P(rnd(0, TAU), rnd(24, 34), rnd(3, 14)), rnd(0.4, 0.8), i % 3 ? 0 : 1);
  for (let i = 0; i < fx.n(120); i++) fx.mote(...P(rnd(0, TAU), rnd(8, 28), rnd(0, 6)), rnd(0.06, 0.12), 6);
  for (let i = 0; i < fx.n(36); i++) fx.mote(...P(rnd(0, TAU), rnd(17, 27), 0), rnd(0.12, 0.28), 9, 5);

  // ---------- water ----------
  const field = bakeField(-32, -32, 64, 64, 160, (x, z, o) => {
    const r = Math.hypot(x, z); let d = Math.min(r - FLOOR - 0.5, R_STAND - r);
    for (const [ix, iz, ir] of isles) d = Math.min(d, Math.hypot(x - ix, z - iz) - ir);
    o[0] = d; const d0 = 2.1 - 1.2 * smooth(18, 23, r); o[1] = d0 + (3.9 - d0) * smooth(0, 5, d); o[2] = r > 16 ? fx.churnAt(x, z) : 0;
    o[3] = 0.4 * (1 - smooth(0, 1.5, Math.abs(r - 27.5))) * (0.5 + 0.5 * Math.cos(Math.atan2(z, x) * 24));
  });
  let excite = 0;
  const pool = createPool({
    key: 'arena', y: WY, field, edgeMask: 'smoothstep(17.,18.5,length(p))', scale: 1.3, reflMax: 0.55, reflMin: 0.07, sparkle: 0.1, absorb: 0.62, caustic: 1, wave: 0.15, ripScale: 1.6,
    geo: new THREE.RingGeometry(FLOOR, 40, 96, 1).rotateX(-Math.PI / 2),
    bed: `vec3 bedCol(vec2 p, float d, float px){ float r=length(p), a=atan(p.y,p.x);
      float s=abs(fract(a/6.2832*48.)-.5); vec3 c=mix(vec3(.55,.82,.9),vec3(.15,.45,.8),step(.34,s)*.7);
      c=mix(c,vec3(.1,.3,.65),step(abs(r-21.5-(sin(a*16.))*.8),.5)*.8);
      return c*(1.-.2*tileLine(p,.6,px)); }`,
    // Impacts land on the court; carry them out to the nearest open water.
    remap: (x, z) => {
      const pu = floor.u.uPulse.value;
      if (pu.z > 0.3) pu.set(x, z, 0, 1);
      const r = Math.hypot(x, z); if (r > FLOOR + 2) return [x, z];
      const t = Math.abs(x) < 0.5 ? (z > 0 ? A0 + 2.2 : A0 + 0.15) : Math.atan2(z, x);
      return [Math.cos(t) * 19.5, Math.sin(t) * 19.5];
    },
    onRipple: (x, z, s) => { excite = Math.min(1, excite + 0.4 * s); },
  });
  const pu = pool.uniforms;
  const floor = arenaFloor(FLOOR, 9.2, [[-7.5, -9.4, 2.2], [-4.5, 11.9, 2.2]], pu.uRefl.value ? { uRefl: pu.uRefl, uReflMat: pu.uReflMat, uReflOn: pu.uReflOn } : null, fx.excite);
  Sc.add(floor.mesh, pool.object);

  // ---------- assemble ----------
  const mat = aquaMat('arena', { caus: [WY, 10, 1.6, 7], excite: fx.excite, amb: 1.05 });
  Sc.add(kitMesh(K, mat, { name: 'aqua-stadium' }), kitMesh(K2, mat, { cast: false, receive: false, name: 'aqua-dome' }));
  Sc.add(glassMesh(G, { gain: 1.0, outside: 1 }));
  Sc.add(cloth.build(0.35));
  Sc.add(createCrowd(seats, fx.excite, 1.3));
  const nature = createNature(plants, { arena: true }); Sc.add(nature.object);
  Sc.add(fx.build({ shaft: 0.55, mist: 0.28, gain: 1.0 }));

  A.water = pool; A.waterCarry = false; // the pool remaps court impacts itself
  A.cheer = (v = 1) => { excite = Math.max(excite, Math.min(1, v)); };
  A.waterDist = (x, z) => FLOOR + 0.5 - Math.hypot(x, z);
  A.floorAt = () => WY;
  A.camLimit = 21.5;
  A.dust = 0xcdeeff;
  A.focus = new THREE.Vector3(...P(A0, 31, 7));
  A.intro = {
    pos: [P(A0 + 1.5, 12, 9.5), P(A0 + 2.1, 16, 8), P(A0 + 2.5, 16.5, 4.6), [8.5, 2.8, 11]],
    look: [P(A0, 28, 3), P(A0 + 0.1, 22, 2.5), [-3, 1.8, -7], [-0.5, 1.3, -1.5]],
  };
  A.updaters.push((dt, t, cam) => {
    dt = dt > 0 ? dt : 0;
    pool.update(dt, t); nature.update(dt, t, cam);
    excite = damp(excite, 0, 0.45, dt); fx.excite.value = excite;
    floor.u.uPulse.value.z = Math.min(9, floor.u.uPulse.value.z + dt);
  });
  return true;
}
