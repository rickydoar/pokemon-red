import * as THREE from 'three';
import { shader } from '../../../../../../hd/shared.js';
import { FX, archPts, mul } from '../../../../../../hd/town/kit.js';
import * as CP from '../../../../../../hd/cave/props.js';
import { K2 } from '../../../scene/victory/mats.js';
import { PAL, stone, metal, glow, chan, crest, star, pillar, bowl, surf, boulder, archRing, stele } from '../../../scene/victory/kit.js';
import { lettering } from './glyphs.js';

// Set pieces of the upper floors of Victory Road.

const PI = Math.PI, TAU = PI * 2, OCT = { a0: PI / 8, crease: 0.95 };

export const archGeo = (w, h) => {
  const g = new THREE.ShapeGeometry(new THREE.Shape(archPts(w, h, w / 2, 16).map(([a, b]) => new THREE.Vector2(a, b))));
  const uv = g.attributes.uv, pos = g.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / w + 0.5, pos.getY(i) / h);
  return g;
};

/** The dim, firelit passage seen through an archway to another floor. */
export function passage(e, d, y, w, h, col = 0xff8a40) {
  const m = new THREE.Mesh(archGeo(w, h), shader({
    uniforms: { uC: { value: new THREE.Color(col) } }, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vQ; varying vec3 vW; void main(){ vQ = uv; vW = (modelMatrix*vec4(position,1.)).xyz; gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.); }',
    fragmentShader: /* glsl */`
      uniform vec3 uC; varying vec2 vQ; varying vec3 vW;
      void main(){
        vec2 q = vec2(vQ.x*2.-1., vQ.y);
        float n = texture2D(uNoise, vec2(q.x*.4, q.y*.3-uTime*.03)).r;
        // receding arches
        float k = 0.;
        for (int i = 0; i < 4; i++) { float s = 1.-float(i)*.2; vec2 p = vec2(q.x/s, (q.y-.12*float(i))/s); float r = length(vec2(p.x, max(p.y-.55,0.)*1.8)); k += (1.-smoothstep(.0,.05,abs(r-.92)))*(1.-float(i)*.2); }
        float core = 1.-smoothstep(0., .9, length(vec2(q.x, (q.y-.42)*1.5)));
        float steps = smoothstep(.4,.6,fract(q.y*14.))*(1.-smoothstep(.1,.4,q.y))*.12;
        vec3 c = vec3(.03,.02,.03) + uC*(core*core*.9*(.8+.4*n) + k*.22 + steps);
        gl_FragColor = vec4(hdDim(hdFog(c, vW)), 1.);
      }`,
  }));
  m.position.set(e.at[0] + e.dir[0] * d, y, e.at[1] + e.dir[1] * d); m.rotation.y = Math.atan2(-e.dir[0], -e.dir[1]);
  return m;
}

/** A standing slab that carries the floor number, with the same number inlaid in the floor before it. */
export function floorMark(W, x, z, ry, text) {
  const K = W.K;
  W.piece(x, z, () => {
    K.push(x, 0, z, ry);
    surf(K, PAL.slate); K.box(0, 0.15, 0, 2.3, 0.5, 1.0, { b: 0.06, ao: 0.3 });
    surf(K, PAL.stone); K.extrude(archPts(1.9, 3.0, 0.7), -0.25, 0.25, { b: 0.06 });
    surf(K, 0x2e2c48); K.push(0, 0.55, 0); K.extrude(archPts(1.5, 2.2, 0.55), 0.2, 0.28, { b: 0.02 }); K.pop();
    glow(K, 0xffc860, 0.8); K.push(0, 1.45, 0.3); lettering(K, text, 0.85); K.pop();
    metal(K); K.push(0, 2.35, 0.28); star(K, 0.22, 0.07, 0, 0.06); K.pop();
    K.box(0, 0.82, 0.3, 1.1, 0.05, 0.04, { b: 0 });
    K.pop();
    W.halo(x + Math.sin(ry) * 0.6, 1.5, z + Math.cos(ry) * 0.6, 1.8, 0xffc060, 0.14);
  });
  W.solid(x, z, 1.0);
  W.light(x + Math.sin(ry) * 1.5, 2, z + Math.cos(ry) * 1.5, 0xffc880, 0.8, 6);
}

/** Floor number inlaid flat, readable from the south. */
export function floorInlay(W, x, z, text, h = 1.5) {
  const K = W.K;
  surf(K, 0x3a3858); K.lathe(x, 0, z, [[h * 1.05, 0.03], [0, 0.03]], 8, OCT);
  metal(K); K.lathe(x, 0, z, [[h * 1.05, 0.035], [h * 0.97, 0.04]], 8, OCT);
  surf(K, 0xe8b860, K2.soft); K.push(x, 0.04, z, 0, -PI / 2); lettering(K, text, h * 0.8, { d: 0.02 }); K.pop();
}

/** Local frame of an exit: +Z leads out of the floor. */
export function frame(e) {
  const ry = Math.atan2(e.dir[0], e.dir[1]), c = Math.cos(ry), s = Math.sin(ry);
  return { ry, w: (x, z) => [e.at[0] + x * c + z * s, e.at[1] - x * s + z * c] };
}

function posts(W, e, w, ry) {
  for (const s of [-1, 1]) {
    const [x, z] = w(s * (e.w + 0.5), 1.2);
    W.piece(x, z, () => { pillar(W.K, x, z, 0.55, 3.0, { ry }); bowl(W.K, x, 3.0, z, 0.85); W.fire(x, 3.3, z, 0.7); });
    W.solid(x, z, 0.7);
  }
}

/** Stairwell leading down. */
export function stairDown(W, e, col) {
  const K = W.K, { ry, w } = frame(e), hw = e.w, d0 = 3.6, n = 10, rise = 0.26, run = 0.6;
  posts(W, e, w, ry);
  K.push(e.at[0], 0, e.at[1], ry);
  stone(K, PAL.stoneD); K.box(0, -0.3, d0 - 0.4, hw * 2 + 0.6, 0.66, 1.0, { b: 0.04 });
  metal(K, PAL.bronze); K.box(0, 0.04, d0 - 0.4, hw * 2, 0.02, 0.12, { b: 0 });
  for (let i = 0; i < n; i++) {
    const y = -(i + 1) * rise;
    surf(K, mul(PAL.stoneL, 1 - i * 0.05)); K.box(0, y - 1, d0 + 0.1 + i * run + run / 2, hw * 2 + 0.4, 2, run + 0.02, { b: 0.03, skip: 'y' });
    surf(K, col, K2.soft); for (const s of [-1, 1]) K.box(s * (hw - 0.3), y + 0.01, d0 + 0.1 + i * run + run / 2, 0.12, 0.02, run - 0.1, { b: 0 });
  }
  const end = d0 + 0.1 + n * run;
  surf(K, 0x3a3440); K.box(0, -n * rise - 0.5, end + 2, hw * 2 + 2, 1, 5, { b: 0 });
  for (const s of [-1, 1]) { surf(K, PAL.stoneD, K2.brick); K.box(s * (hw + 0.5), -2.2, d0 + 4, 0.8, 5.6, 9, { b: 0.04, ao: 0.5 }); }
  K.pop();
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const [x, z] = w(s * (hw + 0.6), d0 + 0.5 + i * 3);
    W.piece(x, z, () => { K.push(x, 0, z, ry); surf(K, PAL.stone, K2.brick); K.box(0, 1.2, 0, 1.2, 3.2, 3.1, { b: 0.05, ao: 0.4 }); surf(K, PAL.stoneL); K.box(0, 2.9, 0, 1.5, 0.3, 3.2, { b: 0.05 }); K.pop(); }, 0);
  }
  const [ex, ez] = w(0, end + 2.5);
  W.piece(ex, ez, () => { K.push(ex, 0, ez, ry); surf(K, PAL.slateD, K2.brick); K.box(0, 0, 0, 12, 10, 1.5, { b: 0 }); K.pop(); }, 0);
  const [lx, lz] = w(0, end);
  const [mx, mz] = w(0, d0 + 3);
  W.light(mx, 0.5, mz, col, 1.8, 9, { through: true });
  W.light(lx, -1, lz, col, 2.2, 9, { through: true });
  W.halo(lx, -1.5, lz, 3.5, col, 0.25, { a: [0, 0, 2] });
}

/** Stair climbing to the next floor. */
export function stairUp(W, e, col) {
  const K = W.K, { ry, w } = frame(e), hw = e.w, d0 = 3.6, n = 10, rise = 0.32, run = 0.6, top = n * rise, end = d0 + n * run;
  posts(W, e, w, ry);
  W.piece(...w(0, 6), () => {
    K.push(e.at[0], 0, e.at[1], ry);
    for (let i = 0; i < n; i++) {
      const y = (i + 1) * rise;
      stone(K, i % 2 ? PAL.stoneL : PAL.stone); K.box(0, y / 2 - 0.2, d0 + i * run + run / 2, hw * 2 + 0.4, y + 0.4, run + 0.02, { b: 0.04, skip: 'yZ' });
    }
    stone(K, PAL.stone); K.box(0, top / 2 - 0.2, end + 1.5, hw * 2 + 0.4, top + 0.4, 3, { b: 0.04 });
    for (const s of [-1, 1]) pillar(K, s * (hw + 0.3), end + 1, 0.55, 4.2, { y: top });
    archRing(K, 0, top + 3.8, end + 1, hw, 0.8, 1.1, { n: 11, col: PAL.stone, key: PAL.gold });
    K.push(0, 0, end + 0.3, PI); crest(K, 0, top + 3.8 + hw + 0.8, 0.1, 0.8, { glow: 0.7 }); K.pop();
    surf(K, PAL.slateD, K2.brick); K.box(0, top + 2, end + 3.2, 16, 16, 1, { b: 0 });
    K.pop();
  }, 0);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const [x, z] = w(s * (hw + 0.8), d0 + i * 3), h = 2.6 + i * 1.2;
    W.piece(x, z, () => {
      K.push(x, 0, z, ry); surf(K, PAL.stone, K2.brick); K.box(0, h / 2 - 0.2, 0, 1.3, h + 0.4, 3.1, { b: 0.05, ao: 0.4 }); surf(K, PAL.stoneL); K.box(0, h + 0.15, 0, 1.6, 0.3, 3.2, { b: 0.05 }); K.pop();
      if (i === 1) { bowl(K, x, h + 0.3, z, 0.9); W.fire(x, h + 0.6, z, 0.75); }
    }, 0);
  }
  W.extra.push(passage(e, end + 1.4, top - 0.1, hw * 2 + 0.4, 3.8 + hw + 0.4, col));
  const [lx, lz] = w(0, end - 1);
  W.light(lx, top + 2.5, lz, col, 2, 13, { through: true });
  W.halo(lx, top + 3, lz, 5, col, 0.16, { a: [0, 0, 2] });
}

/** The builders' hoist: a timber gantry over a railed platform. Its lamp burns on channel `ch` once unlocked. */
export function hoist(W, [x, z, ry], ch) {
  const { K, T } = W;
  W.piece(x, z, () => {
    K.push(x, 0, z, ry); T.push(x, 0, z, ry);
    surf(K, PAL.slate); K.lathe(0, -0.1, 0, [[1.9, 0, 0.7], [1.9, 0.25], [1.8, 0.3], [0, 0.3]], 8, OCT);
    surf(K, 0x14121a, K2.plain); K.lathe(0, 0.205, 0, [[1.45, 0], [0, 0]], 8, OCT);
    T.mat(CP.WOOD, 'planks'); T.box(0, 0.3, 0, 2.0, 0.14, 2.0, { b: 0.03 });
    T.mat(CP.IRON, 'plain', FX.gloss); for (const s of [-1, 1]) T.box(s * 0.95, 0.38, 0, 0.1, 0.04, 2.0, { b: 0 });
    for (const s of [-1, 1]) for (const q of [-1, 1]) { T.mat(T.vary(CP.WOOD_D, 0.1), 'wood'); T.box(s * 1.25, 2.3, q * 1.25, 0.24, 4.6, 0.24, { b: 0.03, ao: 0.3 }); }
    T.mat(CP.WOOD, 'wood');
    for (const s of [-1, 1]) {
      T.box(s * 1.25, 4.5, 0, 0.26, 0.28, 3.0); T.box(0, 4.5, s * 1.25, 3.0, 0.28, 0.26);
      T.box(s * 1.25, 1.2, 0, 0.12, 0.14, 2.5); T.beam([s * 1.25, 3.3, -1.2], [s * 1.25, 4.4, 1.2], 0.12, 0.12);
      T.beam([s * 0.9, 0.35, -0.9], [0, 2.6, 0], 0.04, 0.04); T.beam([s * 0.9, 0.35, 0.9], [0, 2.6, 0], 0.04, 0.04);
    }
    T.box(0, 1.2, -1.25, 2.5, 0.14, 0.12); T.box(0, 4.75, 0, 0.3, 0.3, 3.0);
    T.mat(0xd8b888, 'rope'); T.rod([0, 2.6, 0], [0, 4.2, 0], 0.04, 0.04, 5); T.rod([0.3, 4.2, 0], [1.6, 1.2, -0.6], 0.035, 0.035, 5);
    T.mat(CP.IRON, 'plain', FX.gloss); T.torus(0, 4.2, 0, 0.3, 0.07, 14, 5);
    // winch
    T.mat(CP.WOOD_D, 'wood'); T.rod([1.7, 1.1, -1.1], [1.7, 1.1, -0.1], 0.25, 0.25, 10, { bottom: true });
    for (const q of [-1.15, -0.05]) T.box(1.7, 0.55, q, 0.16, 1.1, 0.16);
    CP.lamp(W.C, -1.25, 3.2, 1.5, 1.0, { power: 1.4, reach: 7 });
    // signal crest over the entrance
    surf(K, 0x2e2c48); K.box(0, 4.0, 1.4, 1.0, 0.8, 0.1, { b: 0.03 });
    chan(K, ch, 0.1, 0x70e0a0); K.push(0, 4.0, 1.46); star(K, 0.34, 0.12, 0, 0.08); K.pop();
    K.lathe(0, 0.21, 0, [[1.7, 0], [1.6, 0.01]], 8, OCT);
    K.pop(); T.pop();
    W.halo(x + Math.sin(ry) * 1.5, 4.0, z + Math.cos(ry) * 1.5, 1.4, 0x70e0a0, 0.3, { ch });
  });
  W.area.circ(x, z, 1.3); W.take(x, z, 2.4);
}

/** Old carved fountain of snowmelt on 3F. */
export function spring(W, [x, z, ry]) {
  const K = W.K, col = 0x90c0e0;
  W.plazas.push({ x, z, rx: 3.6, style: 0, wear: 0.2 });
  W.piece(x, z, () => {
    K.push(x, 0, z, ry);
    surf(K, PAL.stoneL); K.lathe(0, -0.1, 0, [[1.7, 0, 0.7], [1.7, 0.6], [1.8, 0.7], [1.8, 0.85], [1.5, 0.85], [1.45, 0.5], [0, 0.5]], 16);
    surf(K, 0x3a90c8, K2.soft); K.lathe(0, 0.66, 0, [[1.5, 0], [0, 0]], 16);
    metal(K); K.lathe(0, 0.3, 0, [[1.72, 0], [1.72, 0.1]], 16);
    surf(K, PAL.stone); K.lathe(0, 0.5, 0, [[0.4, 0], [0.25, 0.3], [0.22, 1.0], [0.8, 1.3], [0.85, 1.45], [0.7, 1.45], [0, 1.35]], 12);
    surf(K, 0x60c0f0, K2.soft); K.lathe(0, 1.93, 0, [[0.72, 0], [0, 0]], 12);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, c = Math.cos(a), s = Math.sin(a); K.tube([[c * 0.8, 1.9, s * 0.8], [c * 1.05, 1.6, s * 1.05], [c * 1.15, 0.66, s * 1.15]], 0.035, 4); }
    metal(K, PAL.bronze); K.lathe(0, 1.9, 0, [[0.2, 0], [0.12, 0.3], [0.22, 0.5], [0, 0.8]], 8, OCT);
    for (let i = 0; i < 7; i++) { const a = i * 2.4, d = 0.7 + (i % 3) * 0.25; K.cyl(Math.cos(a) * d, 0.665, Math.sin(a) * d, 0.07, 0.07, 0.01, 8); }
    K.pop();
  }, 2);
  W.area.circ(x, z, 1.7); W.take(x, z, 3);
  W.light(x, 2.5, z, 0xa8e0ff, 0.9, 9);
  W.mist(x, 0.8, z, 3, col, 0.06);
}

/** Domed brick kiln with a glowing mouth. */
export function kiln(W, x, z, ry) {
  const K = W.K;
  W.piece(x, z, () => {
    K.push(x, 0, z, ry);
    surf(K, 0xa86850, K2.brick); K.lathe(0, -0.2, 0, [[2.2, 0, 0.7], [2.2, 1.4], [1.9, 2.4], [1.2, 3.2], [0.7, 3.5], [0.6, 5.5], [0.75, 5.6], [0.75, 5.9], [0.5, 5.9], [0.45, 5.2, 0.3]], 16);
    metal(K, PAL.iron); for (const y of [0.5, 1.2]) K.lathe(0, y, 0, [[2.24, 0], [2.24, 0.12]], 16);
    K.lathe(0, 4.4, 0, [[0.7, 0], [0.7, 0.14]], 12);
    surf(K, 0x1a1014, K2.plain); K.extrude(archPts(1.5, 1.6), 1.8, 2.25, { b: 0 });
    archRing(K, 0, 0.85, 2.25, 0.75, 0.3, 0.4, { n: 7, col: PAL.stoneD, key: PAL.stone });
    for (const s of [-1, 1]) { surf(K, PAL.stoneD); K.box(s * 0.9, 0.42, 2.25, 0.3, 0.85, 0.4, { b: 0.03 }); }
    surf(K, PAL.ember, K2.lava); K.extrude(archPts(1.2, 1.2), 2.2, 2.27, { b: 0 });
    const f = K.world(0, 0.2, 2.4);
    K.pop();
    W.fire(f.x, f.y, f.z, 0.5, { power: 2.6, reach: 10 });
    W.spark(x, 5.7, z, { n: 14, spread: 0.4, rise: 4, speed: 0.3, size: 0.07 });
  });
  W.solid(x, z, 2.2);
  W.mist(x, 6.5, z, 2.5, 0x806860, 0.12);
}

/** Stack of fired bricks. */
export function bricks(K, x, z, ry) {
  K.push(x, 0, z, ry);
  for (let l = 0; l < 4; l++) for (let i = 0; i < 4 - (l >> 1); i++) for (let j = 0; j < 2; j++) {
    surf(K, K.vary(0xb06a50, 0.12), K2.plain); K.box((i - 1.5 + (l >> 1) * 0.5) * 0.32, 0.1 + l * 0.2, (j - 0.5) * 0.56, 0.29, 0.19, 0.52, { b: 0.02 });
  }
  K.pop();
}

export function marker(W, [x, z, ry]) {
  const K = W.K;
  W.piece(x, z, () => { K.push(x, 0, z, ry); stele(K, 1.2, 2.1, 0.45, { col: 0x8a7a74, lit: 0.6 }); K.pop(); for (let i = 0; i < 5; i++) boulder(K, x + Math.cos(i * 1.3) * 0.7, 0, z + Math.sin(i * 1.3) * 0.7, 0.25, 0.3, 0x6a5c5c); });
  W.area.circ(x, z, 0.6); W.take(x, z, 1.5);
  W.light(x + Math.sin(ry), 1.8, z + Math.cos(ry), 0xffb070, 0.8, 5);
}
