import * as THREE from 'three';
import { shader } from '../../../../hd/shared.js';
import { CFX, COL, RAINBOW, TAU, HP, Q, seg, mix, curve, gold, glaze, stone, iron, ring, disc, lobed, crest, plaque } from './city-kit.js';
import { urnModel, crown, globe } from './city-props.js';

// The grand fountain of Rainbow Plaza and its two smaller sisters.

/** A cupped petal rising from the axis, in the frame of K (outward is +Z). */
function petal(K, r0, y0, len, wid, out, rise, curl = 0.3) {
  K.grid(4, 6, (u, v) => {
    const w = wid * Math.sin(Math.PI * Math.min(0.98, 0.12 + v * 0.88)) * (u * 2 - 1);
    const d = r0 + out * len * (v * 0.8 + curl * v * v), y = y0 + rise * len * (v - curl * 0.6 * v * v);
    return [w, y + Math.abs(w) * 0.35, d - Math.abs(w) * 0.3, 0.8 + v * 0.3];
  }, { two: true });
}

/** Scalloped bowl with a glazed underside. */
function bowl(K, y, r, depth, n = 10) {
  const S = seg(n * 6, n * 3), pr = [], amp = r * 0.06;
  for (let i = 0; i <= 6; i++) { const t = i / 6; pr.push([r * (0.2 + 0.8 * Math.sin(t * HP)), y - depth * Math.cos(t * HP), 0.6 + t * 0.4, t]); }
  stone(K, COL.cream, 'plain');
  lobed(K, [...pr, [r + 0.1, y + 0.03, 1.05], [r + 0.1, y + 0.14, 1.1], [r - 0.08, y + 0.15], [r - 0.14, y - 0.1, 0.7]], n, amp, S);
  glaze(K, COL.jade);
  lobed(K, [2, 3, 4, 5].map((i) => [pr[i][0] + 0.03, pr[i][1] - 0.025, pr[i][2] + 0.1, pr[i][3]]), n, amp, S);
  gold(K);
  lobed(K, [[r * 0.97, y - 0.16, 1, 0.95], [r + 0.07, y - 0.11], [r + 0.08, y - 0.02]], n, amp, S);
}

function stem(K, y, h, r) {
  stone(K, COL.stone, 'plain');
  K.lathe(0, y, 0, [[r * 1.5, 0, 0.75], [r * 1.45, h * 0.12], [r * 1.05, h * 0.2], [r * 0.75, h * 0.4], [r * 1.05, h * 0.55], [r * 0.7, h * 0.7, 0.9], [r * 0.68, h * 0.88, 0.8], [r * 1.1, h, 0.7]], seg(20, 12));
  gold(K); K.lathe(0, y + h * 0.52, 0, [[r, 0], [r * 1.12, h * 0.03], [r, h * 0.07]], seg(20, 12));
}

export function grandFountain(X, s) {
  const y0 = X.h(s.x, s.z), Wt = X.water, N = 8, AMP = 0.2, R = s.r - 0.45, S = seg(96, 48), wy = 0.6;
  const lobe = (a) => R + AMP * Math.cos(a * N);
  const T = [[2.7, 2.75, 0.95], [4.6, 1.75, 0.65], [6.1, 1.0, 0.42]];

  X.put(s.x, s.z, 0, (K, C) => {
    stone(K, COL.stoneDark); lobed(K, [[R + 0.3, -0.2, 0.8], [R + 0.3, 0.14], [R + 0.24, 0.2], [R - 0.1, 0.2]], N, AMP, S);
    stone(K, COL.stone, 'masonry'); lobed(K, [[R, 0.18, 0.8], [R - 0.03, 0.45, 0.95], [R, 0.72]], N, AMP, S);
    glaze(K, COL.jade); lobed(K, [[R, 0.36], [R + 0.025, 0.39], [R + 0.025, 0.58], [R, 0.61]], N, AMP, S);
    gold(K); lobed(K, [[R + 0.035, 0.59], [R + 0.035, 0.63]], N, AMP, S);
    stone(K, COL.cream); lobed(K, [[R - 0.02, 0.7, 0.8], [R + 0.13, 0.74, 0.9], [R + 0.15, 0.84], [R + 0.08, 0.9, 1.05], [R - 0.4, 0.9, 1.05], [R - 0.46, 0.84], [R - 0.46, 0.4, 0.6]], N, AMP, S);

    for (let i = 0; i < N; i++) {
      const a = ((i + 0.5) / N) * TAU, d = R - AMP - 0.1, x = Math.cos(a) * d, z = Math.sin(a) * d;
      K.push(x, 0, z, Math.atan2(x, z));
      stone(K, COL.stone); K.box(0, 0.55, 0, 0.72, 1.4, 0.72, { b: 0.06, ao: 0.2 });
      stone(K, COL.cream); K.box(0, 1.3, 0, 0.86, 0.14, 0.86, { b: 0.04 });
      glaze(K, COL.jadeDeep); disc(K, 0, 0.75, 0.35, 0.26, 0.03, 16);
      gold(K); K.torus(0, 0.75, 0.38, 0.26, 0.035, 16, 4);
      crest(K, 0, 0.75, 0.38, 0.2, mix(RAINBOW[i % 7], 0xffffff, 0.3), COL.gold, 0.03);
      if (i % 2) { const y = urnModel(K, 0, 1.45, 0, 0.85); crown(X, K, 0, y, 0, 'flowers', i % 4 === 1 ? 'rose' : 'lilac', 0.9); }
      else { iron(K); K.lathe(0, 1.37, 0, [[0.16, 0], [0.08, 0.15], [0.06, 0.5], [0.1, 0.6]], 8); globe(K, 0, 2.25, 0, 0.22); }
      K.pop();
      const b = (i / N) * TAU, e = lobe(b) - 0.55;
      gold(K); K.ball(Math.cos(b) * e, 0.8, Math.sin(b) * e, 0.14, 0.14, 0.14, 8, 5);
    }
    // wish plaque on the south lobe
    K.push(0, 0, R + AMP);
    plaque(C, 'MAKE A WISH', 0, 0.5, 0.02, 1.5, 0.32, { px: 64 });
    K.pop();

    // pedestal
    stone(K, COL.stone);
    K.lathe(0, 0.3, 0, [[1.7, 0, 0.7], [1.65, 0.6], [1.45, 0.7], [1.4, 1.05], [1.1, 1.15], [0.85, 1.35, 0.9], [0.72, 1.7, 0.85], [0.95, 2.0, 0.7]], seg(32, 16));
    glaze(K, COL.jadeDeep); K.lathe(0, 1.05, 0, [[1.46, 0], [1.44, 0.24]], seg(32, 16));
    gold(K); K.lathe(0, 1.33, 0, [[1.42, 0], [1.48, 0.05], [1.36, 0.12]], seg(32, 16));
    for (let i = 0; i < 4; i++) {
      K.push(0, 0, 0, (i / 4) * TAU + Math.PI / 4);
      stone(K, COL.cream, 'plain');
      K.tube(curve([[0, 0.6, 2.1], [0, 1.2, 2.0], [0, 1.5, 1.4], [0, 1.95, 1.15], [0, 2.3, 1.7]], 12), (t) => 0.28 - t * 0.1, 8);
      K.ball(0, 1.15, 2.15, 0.26, 0.26, 0.26, 10, 6);
      gold(K); K.ball(0, 1.15, 2.4, 0.1, 0.1, 0.08, 8, 5);
      K.pop();
    }
    // acanthus leaves under the first bowl
    for (let i = 0; i < 8; i++) { K.push(0, 0, 0, (i / 8) * TAU); glaze(K, COL.jadeDeep); petal(K, 0.8, 1.5, 1.3, 0.4, 0.8, 0.55, 0.3); K.pop(); }

    T.forEach(([y, r, d], i) => {
      bowl(K, y, r, d, 10 - i * 2);
      const nx = T[i + 1];
      if (nx) {
        stem(K, y - 0.1, nx[0] - nx[2] - y + 0.2, r * 0.2);
        for (let k = 0; k < 6; k++) { K.push(0, 0, 0, (k / 6) * TAU); glaze(K, COL.jade); petal(K, r * 0.16, nx[0] - nx[2] - 0.35, nx[1] * 0.55, nx[1] * 0.2, 0.8, 0.6, 0.3); K.pop(); }
      }
    });
    // gilded lotus crown
    const ty = T[2][0];
    stone(K, COL.cream, 'plain'); K.lathe(0, ty - 0.05, 0, [[0.4, 0], [0.36, 0.3], [0.2, 0.45], [0.16, 0.8], [0.3, 0.95], [0, 0.98]], 14);
    for (let i = 0; i < 8; i++) { K.push(0, 0, 0, (i / 8) * TAU); gold(K); petal(K, 0.2, ty + 0.9, 0.9, 0.26, 0.75, 0.6, 0.35); K.pop(); }
    for (let i = 0; i < 6; i++) { K.push(0, 0, 0, (i / 6) * TAU + 0.4); glaze(K, 0xffb0c8); petal(K, 0.15, ty + 0.95, 0.75, 0.2, 0.4, 0.9, 0.2); K.pop(); }
    K.mat(0xfff0c0, 'plain', CFX.pulse); K.ball(0, ty + 1.35, 0, 0.2, 0.24, 0.2, 12, 8);
    // wishing coins glinting in the basin
    gold(K, 0xffc840);
    for (let i = 0; i < 26; i++) { const a = HP + K.rnd(-0.5, 0.5), d = K.rnd(3.4, 4.3); K.cyl(Math.cos(a) * d, wy - 0.01, Math.sin(a) * d, 0.08, 0.08, 0.025, 6, { b: 0 }); }
  }, { y: y0 });

  const P = (a, d, y) => [s.x + Math.cos(a) * d, y0 + y, s.z + Math.sin(a) * d];
  Wt.disc(s.x, y0 + wy, s.z, R, { rad: (a) => lobe(a) - 0.42, r0: 1.5, seg: S, rings: 10, depth: 0.8, petals: 0.4, ring: [[T[0][1] + 0.45, 0.85, 0.45], [3.7, 0.45, 0.3]] });
  T.forEach(([y, r], i) => {
    const nx = T[i + 1];
    Wt.disc(s.x, y0 + y + 0.08, s.z, r - 0.08, { r0: r * 0.28, seg: 40 - i * 8, rings: 4, depth: 0.5, petals: 0, ring: [[nx ? nx[1] + 0.3 : r * 0.7, 0.8, 0.25]] });
    const n = 10 - i * 2, below = i ? T[i - 1][0] + 0.08 : wy, fall = y + 0.16 - below, reach = 0.4 - i * 0.08, fill = 0.45;
    for (let k = 0; k < n; k++) {
      const a0 = (k / n) * TAU, span = (TAU / n) * fill, rr = r * 1.06 + 0.1;
      Wt.sheet((u, v) => P(a0 + (u - 0.5) * span * (1 + v * 0.3), rr + reach * Math.sqrt(v), y + 0.16 - fall * v * (0.3 + 0.7 * v)), r * span, fall, { kind: 2, nu: 3, nv: 6 });
      if (!i) Wt.drops(...P(a0, rr + reach, wy), 4, { up: 1.5, out: 0.6, spread: 0.3 });
    }
  });
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU, d = lobe(a) - 0.58;
    Wt.jet(P(a, d, 0.85), P(a + 0.3, 3.6, wy), 1.5, 0.04, { phase: i * 0.785, pulse: 1.3, n: 12, seg: 5 });
    Wt.drops(...P(a + 0.3, 3.6, wy), 4, { up: 1.5, out: 0.6, spread: 0.12 });
    const b = a + Math.PI / N;
    Wt.jet(P(b, 1.4, 1.2), P(b, 3.9, wy), 1.1, 0.04, { phase: -i * 0.785 + 2, pulse: 1.0, n: 12, seg: 5 });
  }
  const ty = T[2][0] + 1.55;
  Wt.plume(s.x, y0 + ty, s.z, 1.8, 0.06, { pulse: 0.6 });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; Wt.jet(P(a, 0.1, ty + 1.2), P(a, T[1][1] - 0.3, T[1][0] + 0.08), 1.4, 0.025, { n: 14, seg: 4, taper: 2.2 }); }
  Wt.drops(s.x, y0 + ty + 1.5, s.z, 50, { up: 1.8, out: 1.0, spread: 0.1, size: 0.03, floor: y0 + T[1][0] });
  Wt.mist(s.x, y0 + 1.0, s.z, 8, 1.3, { spread: 3, rise: 1.2, alpha: 0.12 });
  Wt.mist(s.x, y0 + T[0][0] + 0.4, s.z, 5, 1.0, { spread: 1.8, rise: 1.2, alpha: 0.1 });
  Wt.mist(s.x, y0 + ty, s.z, 4, 1.2, { spread: 1, rise: 1.5, alpha: 0.1 });

  X.fx.push(rainbow(s.x, y0 + 0.4, s.z, 7.5));
}

/** A faint double rainbow that always faces the viewer. */
function rainbow(x, y, z, r) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), shader({
    uniforms: { uC: { value: new THREE.Vector4(x, y, z, r) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `uniform vec4 uC; varying vec2 vQ; varying vec3 vP;
      void main(){ vec3 V = cameraPosition - uC.xyz; V.y = 0.; V /= max(length(V), 1e-3); vec3 rt = vec3(V.z, 0., -V.x);
        vQ = vec2(position.x, position.y*.5 + .5); vP = uC.xyz - V*1.0 + rt*vQ.x*uC.w + vec3(0., vQ.y*uC.w, 0.);
        gl_Position = projectionMatrix*viewMatrix*vec4(vP, 1.); }`,
    fragmentShader: `varying vec2 vQ; varying vec3 vP;
      float band(float b){ return smoothstep(0., .25, b)*(1. - smoothstep(.75, 1., b)); }
      vec3 hue(float h){ return clamp(abs(mod(h*6. + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.); }
      void main(){
        float l = length(vQ), b = (l - .70)/.13, b2 = (l - .9)/.08;
        float m = band(b), m2 = band(b2)*.35;
        vec3 c = m > 0. ? hue(clamp(1. - b, 0., 1.)*.78) : hue(clamp(b2, 0., 1.)*.78);
        float d = length(cameraPosition - vP);
        float n = texture2D(uNoise, vec2(vQ.x*.6 + uTime*.02, vQ.y*.6)).r;
        float k = max(m, m2)*smoothstep(.08, .45, vQ.y)*(.65 + .5*n)*smoothstep(6., 13., d)*(1. - smoothstep(70., 110., d));
        gl_FragColor = vec4(hdDim(mix(c, vec3(1.), .25)*1.5), k*.3);
      }`,
  }));
  m.frustumCulled = false; m.renderOrder = 8; m.userData.noReflect = true; m.name = 'celadon-rainbow';
  return m;
}

export function smallFountain(X, s, i) {
  const y0 = X.h(s.x, s.z), Wt = X.water, R = s.r - 0.2, S = seg(48, 24), wy = 0.5, T1 = 1.9, R1 = 1.15, T2 = 3.0, R2 = 0.6;
  X.put(s.x, s.z, 0, (K) => {
    stone(K, COL.stoneDark); lobed(K, [[R + 0.2, -0.3, 0.8], [R + 0.2, 0.12], [R, 0.16]], 6, 0.1, S);
    stone(K, COL.stone, 'masonry'); lobed(K, [[R, 0.1, 0.8], [R, 0.6]], 6, 0.1, S);
    glaze(K, i ? 0xe8a0b0 : COL.jade); lobed(K, [[R + 0.02, 0.3], [R + 0.02, 0.46]], 6, 0.1, S);
    stone(K, COL.cream); lobed(K, [[R - 0.02, 0.58, 0.8], [R + 0.1, 0.62], [R + 0.1, 0.72], [R + 0.04, 0.76], [R - 0.3, 0.76], [R - 0.34, 0.7], [R - 0.34, 0.35, 0.6]], 6, 0.1, S);
    stem(K, 0.3, T1 - 0.7, 0.36);
    bowl(K, T1, R1, 0.45, 8);
    stem(K, T1 - 0.05, T2 - T1 - 0.15, 0.18);
    bowl(K, T2, R2, 0.28, 6);
    for (let k = 0; k < 6; k++) { K.push(0, 0, 0, (k / 6) * TAU); gold(K); petal(K, 0.08, T2 + 0.05, 0.45, 0.13, 0.6, 0.8, 0.3); K.pop(); }
    gold(K); ring(K, 0, 0.62, 0, 0.55, 0.04, 16);
  }, { y: y0 });
  const P = (a, d, y) => [s.x + Math.cos(a) * d, y0 + y, s.z + Math.sin(a) * d];
  Wt.disc(s.x, y0 + wy, s.z, R - 0.3, { rad: (a) => R - 0.32 + 0.1 * Math.cos(a * 6), r0: 0.5, seg: S, rings: 6, depth: 0.7, petals: 0.5, ring: [[R1 + 0.3, 0.8, 0.3]] });
  Wt.disc(s.x, y0 + T1 + 0.08, s.z, R1 - 0.08, { r0: 0.25, seg: 28, rings: 3, depth: 0.5, petals: 0, ring: [[R2 + 0.2, 0.7, 0.2]] });
  Wt.disc(s.x, y0 + T2 + 0.08, s.z, R2 - 0.08, { seg: 20, rings: 2, depth: 0.4, petals: 0 });
  for (const [y, r, below, n] of [[T1, R1, wy, 8], [T2, R2, T1 + 0.08, 6]]) for (let k = 0; k < n; k++) {
    const a0 = (k / n) * TAU, span = (TAU / n) * 0.5, fall = y + 0.16 - below;
    Wt.sheet((u, v) => P(a0 + (u - 0.5) * span, r * 1.06 + 0.1 + 0.22 * Math.sqrt(v), y + 0.16 - fall * v * (0.3 + 0.7 * v)), r * span, fall, { kind: 2, nu: 3, nv: 5 });
  }
  for (let k = 0; k < (Q < 0.6 ? 3 : 6); k++) { const a = (k / 6) * TAU; Wt.jet(P(a, R - 0.4, 0.7), P(a, 1.0, T1 + 0.08), 1.0, 0.025, { phase: k, pulse: 0.5, n: 10, seg: 4 }); }
  Wt.plume(s.x, y0 + T2 + 0.3, s.z, 0.9, 0.04, { pulse: 0.3, phase: i * 2 });
  Wt.drops(s.x, y0 + T2 + 1.1, s.z, 16, { up: 1.2, out: 0.6, spread: 0.1, floor: y0 + T1 });
}
