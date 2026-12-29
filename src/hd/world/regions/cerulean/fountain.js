import * as THREE from 'three';
import { shader, toon } from '../../../shared.js';
import { Kit, FX, curve } from '../../../town/kit.js';
import { mesh } from '../../../town/mat.js';
import { C, BLOOM, TAU, HP, seg, drop, urn, globe } from './common.js';

/** Lathe whose radius is modulated around the axis, for scalloped basins. prof: [r, y, k, w]. */
function fluted(K, prof, n, amp, segN = 96) {
  const m = prof.length - 1;
  K.grid(segN, m, (u, v) => {
    const a = u * TAU, [r, py, k = 1, w = 1] = prof[Math.round(v * m)], rr = r + amp * w * Math.cos(a * n);
    return [Math.cos(a) * rr, py, Math.sin(a) * rr, k];
  }, { flip: true, su: 20, sv: 3 });
}

function bowl(K, y, r, depth, n = 12) {
  const S = seg(n * 6, n * 3), pr = [];
  for (let i = 0; i <= 6; i++) { const t = i / 6; pr.push([r * (0.22 + 0.78 * Math.sin(t * HP)), y - depth * Math.cos(t * HP), 0.62 + t * 0.38, t]); }
  K.mat(C.marble, 'plain');
  fluted(K, [...pr, [r + 0.1, y + 0.04, 1.05, 1], [r + 0.08, y + 0.14, 1.1, 1], [r - 0.1, y + 0.14, 1, 1], [r - 0.14, y - 0.1, 0.7, 1]], n, r * 0.04, S);
  // glazed underside band
  K.mat(C.sky, 'plain', FX.gloss);
  fluted(K, [2, 3, 4, 5].map((i) => [pr[i][0] + 0.025, pr[i][1] - 0.02, pr[i][2] + 0.1, pr[i][3]]), n, r * 0.04, S);
  K.mat(C.gold, 'plain', FX.gloss);
  fluted(K, [[r * 0.97, y - 0.17, 1, 0.95], [r + 0.06, y - 0.12, 1, 1], [r + 0.07, y - 0.03, 1, 1]], n, r * 0.04, S);
}

export function buildFountain(X) {
  const f = X.G.FOUNTAINS[1], y0 = X.h(f.x, f.z), W = X.water, R = f.r - 0.3;
  const N = 8, AMP = 0.22, S = seg(96, 48), wy = 0.62;
  const lobes = (a) => R + AMP * Math.cos(a * N);
  const T1 = 2.9, R1 = 2.5, T2 = 4.9, R2 = 1.45;

  // mosaic plaza
  const PR = X.G.PLAZAS.cerulean.r;
  X.paving.grid(64, 4, (u, v) => { const a = u * TAU, r = 4.5 + v * (PR - 4.5), dx = Math.cos(a) * r, dz = Math.sin(a) * r; return [[f.x + dx, y0 + 0.025, f.z + dz], [dx, dz, PR, 1]]; });

  X.site.chunk(f.x, y0, f.z, 0, ({ K }) => {
    // outer basin
    K.mat(C.stone2, 'stone');
    fluted(K, [[R + 0.4, -0.2, 0.8], [R + 0.4, 0.12], [R + 0.34, 0.17], [R - 0.1, 0.17]], N, AMP, S);
    K.mat(C.marble2, 'masonry');
    fluted(K, [[R, 0.14, 0.8], [R - 0.03, 0.4, 0.95], [R, 0.7]], N, AMP, S);
    K.mat(C.blue, 'plain', FX.gloss);
    fluted(K, [[R, 0.36], [R + 0.02, 0.38], [R + 0.025, 0.56], [R, 0.58]], N, AMP, S);
    K.mat(C.gold, 'plain', FX.gloss);
    fluted(K, [[R + 0.035, 0.56], [R + 0.035, 0.6]], N, AMP, S);
    K.mat(C.marble, 'stone');
    fluted(K, [[R - 0.02, 0.68, 0.8], [R + 0.12, 0.72, 0.9], [R + 0.14, 0.82], [R + 0.08, 0.88, 1.05], [R - 0.4, 0.88, 1.05], [R - 0.46, 0.82], [R - 0.46, 0.4, 0.6]], N, AMP, S);

    for (let i = 0; i < N; i++) {
      const a = ((i + 0.5) / N) * TAU, d = R - AMP - 0.12, x = Math.cos(a) * d, z = Math.sin(a) * d;
      K.push(x, 0, z, Math.atan2(x, z));
      K.mat(C.marble2, 'stone'); K.box(0, 0.5, 0, 0.7, 1.3, 0.7, { b: 0.06, ao: 0.2 });
      K.mat(C.marble, 'stone'); K.box(0, 1.2, 0, 0.84, 0.14, 0.84, { b: 0.04 });
      K.mat(C.blueDeep, 'plain', FX.gloss); K.extrude(Array.from({ length: 16 }, (_, k) => [Math.cos((k / 16) * TAU) * 0.24, 0.68 + Math.sin((k / 16) * TAU) * 0.24]), 0.34, 0.37, { b: 0 });
      K.mat(C.gold, 'plain', FX.gloss); K.torus(0, 0.68, 0.38, 0.24, 0.035, 16, 4);
      drop(K, 0, 0.66, 0.39, 0.11, C.white, FX.gloss, 0.4);
      if (i % 2) urn(K, 0, 1.27, 0, 0.95, BLOOM[(i >> 1) % 3]);
      else { K.mat(C.navy, 'plain', FX.gloss); K.cyl(0, 1.27, 0, 0.12, 0.05, 0.45, 8); globe(K, 0, 1.95, 0, 0.2); }
      K.pop();
      // gilded spout on each lobe
      const b = (i / N) * TAU, e = lobes(b) - 0.5;
      K.mat(C.gold, 'plain', FX.gloss); K.ball(Math.cos(b) * e, 0.78, Math.sin(b) * e, 0.14, 0.14, 0.14, 8, 5);
    }

    // central pedestal
    K.mat(C.marble2, 'stone');
    K.lathe(0, 0.3, 0, [[1.6, 0, 0.7], [1.55, 0.55], [1.35, 0.65], [1.3, 1.0], [1.05, 1.1], [0.8, 1.3, 0.9], [0.68, 1.7, 0.85], [0.8, 2.0, 0.75], [1.0, 2.15, 0.7]], 32);
    K.mat(C.blue, 'plain', FX.gloss); K.lathe(0, 1.02, 0, [[1.35, 0], [1.33, 0.2]], 32);
    K.mat(C.gold, 'plain', FX.gloss); K.lathe(0, 1.28, 0, [[1.3, 0], [1.36, 0.05], [1.25, 0.12]], 32);
    for (let i = 0; i < 4; i++) {
      K.push(0, 0, 0, (i / 4) * TAU + Math.PI / 4);
      K.mat(C.marble, 'plain');
      K.tube(curve([[0, 0.6, 1.9], [0, 1.15, 1.85], [0, 1.45, 1.3], [0, 1.95, 1.05], [0, 2.35, 1.5]], 12), (t) => 0.27 - t * 0.1, 8);
      K.ball(0, 1.1, 2.0, 0.25, 0.25, 0.25, 10, 6);
      K.mat(C.gold, 'plain', FX.gloss); K.ball(0, 1.1, 2.24, 0.1, 0.1, 0.08, 8, 5);
      K.pop();
    }
    bowl(K, T1, R1, 0.9);
    K.mat(C.marble2, 'plain');
    K.lathe(0, T1 - 0.1, 0, [[0.8, 0, 0.8], [0.75, 0.3], [0.52, 0.42], [0.38, 0.8], [0.52, 1.02], [0.36, 1.25], [0.34, 1.5, 0.8], [0.55, 1.75, 0.7]], 20);
    for (let i = 0; i < 4; i++) {
      K.push(0, T1, 0, (i / 4) * TAU);
      K.mat(C.marble, 'plain');
      K.tube(curve([[0, 0, 1.05], [0, 0.4, 1.05], [0, 0.7, 0.65], [0, 1.2, 0.6], [0, 1.65, 0.95]], 10), (t) => 0.16 - t * 0.06, 6);
      K.pop();
    }
    bowl(K, T2, R2, 0.55);
    // crown: four gilded ribs rising to a finial cup
    K.mat(C.marble, 'plain');
    K.lathe(0, T2 - 0.05, 0, [[0.5, 0], [0.45, 0.3], [0.3, 0.4], [0.55, 0.6], [0.6, 0.7], [0, 0.7]], 16);
    K.mat(C.gold, 'plain', FX.gloss);
    for (let i = 0; i < 4; i++) {
      K.push(0, T2 + 0.6, 0, (i / 4) * TAU + Math.PI / 4);
      K.tube(curve([[0, 0, 0.45], [0, 0.5, 0.95], [0, 1.3, 1.0], [0, 2.0, 0.6], [0, 2.4, 0.12]], 14), (t) => 0.075 - t * 0.03, 6);
      K.pop();
    }
    K.lathe(0, T2 + 2.9, 0, [[0.05, -0.1], [0.22, 0.05], [0.14, 0.2], [0.3, 0.4], [0.32, 0.46], [0, 0.44]], 12);
  }, 400);
  X.area.circ(f.x, f.z, f.r + 0.05);
  X.take(f.x, f.z, f.r + 1);

  // ---------- water ----------
  const P = (a, d, y) => [f.x + Math.cos(a) * d, y0 + y, f.z + Math.sin(a) * d];
  W.disc(f.x, y0 + wy, f.z, R, { rad: (a) => lobes(a) - 0.42, r0: 1.4, seg: S, rings: 12, depth: 0.8, petals: 0.3, ring: [[R1 + 0.5, 0.85, 0.45], [3.5, 0.45, 0.3]], fountain: 1 });
  W.disc(f.x, y0 + T1 + 0.07, f.z, R1 - 0.08, { r0: 0.7, seg: 48, rings: 5, depth: 0.5, petals: 0, ring: [[R2 + 0.35, 0.8, 0.3]], fountain: 1 });
  W.disc(f.x, y0 + T2 + 0.07, f.z, R2 - 0.08, { r0: 0.4, seg: 32, rings: 3, depth: 0.4, petals: 0, ring: [[1.1, 0.7, 0.3]], fountain: 1 });

  const curtain = (r, y, fall, reach, n, fill) => {
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * TAU, span = (TAU / n) * fill;
      W.sheet((u, v) => P(a0 + (u - 0.5) * span * (1 + v * 0.3), r + reach * Math.sqrt(v), y + 0.02 - fall * v * (0.3 + 0.7 * v)), r * span, fall, { kind: 2, nu: 4, nv: 7 });
    }
  };
  curtain(R1 + 0.12, T1 + 0.14, T1 + 0.16 - wy, 0.4, 12, 0.4);
  curtain(R2 + 0.12, T2 + 0.14, T2 - T1 + 0.1, 0.28, 8, 0.5);

  // choreographed arcs: rim jets leap inward, pedestal jets answer outward
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU, d = lobes(a) - 0.55;
    W.jet(P(a, d, 0.82), P(a + 0.35, 3.3, wy), 1.7, 0.04, { phase: i * 0.785, pulse: 1.6, n: 14, seg: 5 });
    W.drops(...P(a + 0.35, 3.3, wy), 5, { up: 1.6, out: 0.6, spread: 0.12 });
    const b = a + Math.PI / N;
    W.jet(P(b, 1.3, 1.15), P(b, 3.7, wy), 1.2, 0.04, { phase: -i * 0.785 + 2, pulse: 1.2, n: 12, seg: 5 });
    W.drops(...P(b, 3.7, wy), 4, { up: 1.5, out: 0.6, spread: 0.12 });
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.5;
    W.jet(P(a, 0.55, T2 + 0.6), P(a, R1 - 0.35, T1 + 0.07), 1.1, 0.032, { phase: i * 1.57, pulse: 0.7, n: 14, seg: 5 });
  }
  const top = T2 + 3.3;
  W.plume(f.x, y0 + top, f.z, 1.5, 0.06, { pulse: 0.5 });
  for (let i = 0; i < 5; i++) W.jet(P((i / 5) * TAU, 0.1, top + 0.9), P((i / 5) * TAU, 1.2, T2 + 0.07), 1.3, 0.022, { n: 16, seg: 4, taper: 2.4 });
  W.drops(f.x, y0 + top + 1.2, f.z, 50, { up: 1.8, out: 1.0, spread: 0.1, size: 0.028, floor: y0 + T2 });
  for (let i = 0; i < 12; i++) W.drops(...P((i / 12) * TAU, R1 + 0.52, wy), 4, { up: 1.5, out: 0.6, spread: 0.3 });
  W.mist(f.x, y0 + 1.0, f.z, 8, 1.2, { spread: 3, rise: 1.0, alpha: 0.12 });
  W.mist(f.x, y0 + T1 + 0.3, f.z, 4, 0.8, { spread: 1.6, rise: 1, alpha: 0.1 });

  // ---------- floating crystal ----------
  const K = new Kit(9);
  drop(K, 0, 0, 0, 0.45, 0xffffff, 0);
  const gem = new THREE.Mesh(K.geometry(), toon({
    key: 'cerulean-gem',
    outc: `vec3 V = normalize(cameraPosition - vHdW); vec3 Nw = transformDirectionByInverseViewMatrix(normal, viewMatrix);
      float fr = 1. - max(dot(Nw, V), 0.); float sw = texture2D(uNoise, vHdL.xy*1.2 + vec2(uTime*.1, -uTime*.15)).r;
      vec3 c = mix(vec3(.05, .35, 1.1), vec3(.3, 1.1, 1.8), smoothstep(.3, .8, sw)*.7 + (1. - fr)*.3);
      c += vec3(.5, .9, 1.4)*smoothstep(.55, .9, fr);
      c += vec3(2.)*smoothstep(.93, .96, dot(Nw, normalize(V + vec3(.3, .6, .2))));
      outgoingLight = c*(.9 + .15*sin(uTime*2.));`,
  }));
  const gy = y0 + T2 + 1.6;
  gem.position.set(f.x, gy, f.z); X.obj(gem, 300);
  const H = new Kit(10); H.mat(C.gold, 'plain', FX.gloss);
  H.push(0, 0, 0, 0, HP); H.torus(0, 0, 0, 1.45, 0.035, 40, 5); H.pop();
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU; drop(H, Math.cos(a) * 1.45, 0, Math.sin(a) * 1.45, 0.12, 0x3a90e0, FX.glow); }
  const halo = mesh(H, undefined, { cast: false }); halo.position.set(f.x, gy, f.z); halo.rotation.order = 'YXZ'; X.obj(halo, 160);

  const bow = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), shader({
    uniforms: { uC: { value: new THREE.Vector4(f.x, y0 + 0.8, f.z, 5.4) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `uniform vec4 uC; varying vec2 vQ; varying vec3 vP;
      void main(){ vec3 V = cameraPosition - uC.xyz; V.y = 0.; V /= max(length(V), 1e-3); vec3 rt = vec3(V.z, 0., -V.x);
        vQ = vec2(position.x, position.y*.5 + .5); vP = uC.xyz + V*1.5 + rt*vQ.x*uC.w + vec3(0., vQ.y*uC.w, 0.); gl_Position = projectionMatrix*viewMatrix*vec4(vP, 1.); }`,
    fragmentShader: `varying vec2 vQ; varying vec3 vP;
      void main(){ float b = (length(vQ) - .78)/.16; float m = smoothstep(0., .3, b)*(1. - smoothstep(.7, 1., b));
        vec3 c = clamp(abs(mod(clamp(1. - b, 0., 1.)*.78*6. + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.);
        float d = length(cameraPosition - vP);
        float k = m*smoothstep(.1, .5, vQ.y)*(.7 + .3*sin(vQ.x*3. + uTime*.5))*smoothstep(5., 11., d)*(1. - smoothstep(50., 80., d));
        gl_FragColor = vec4(hdDim(c*c*.12*k*exp(-d*uFogDensity)), 1.); }`,
  }));
  bow.frustumCulled = false; bow.renderOrder = 8; bow.userData.noReflect = true; bow.position.set(f.x, y0, f.z); X.obj(bow, 90);

  X.anims.push((t) => {
    gem.position.y = gy + Math.sin(t * 1.4) * 0.1; gem.rotation.y = t * 0.6;
    halo.position.y = gy + 0.1 + Math.sin(t * 1.4 + 0.6) * 0.12; halo.rotation.set(0.3, t * 0.9, 0.12);
  });
}
