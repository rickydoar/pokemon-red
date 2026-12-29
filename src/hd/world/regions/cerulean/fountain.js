import * as THREE from 'three';
import { shader } from '../../../shared.js';
import { Kit, FX, curve, mix } from '../../../town/kit.js';
import { mesh } from '../../../town/mat.js';
import { C, BLOOM, TAU, HP, seg, drop, finial, urn, globe } from './common.js';

/** Lathe whose radius is modulated around the axis, for scalloped basins. */
function fluted(K, prof, n, amp, { segN = 96, y = 0, from = 0 } = {}) {
  const m = prof.length - 1;
  K.grid(segN, m, (u, v) => { const j = Math.round(v * m);
    const a = u * TAU, [r, py, k = 1, w = 1] = prof[j], rr = r + (r > from ? amp * w * Math.cos(a * n) : 0);
    return [Math.cos(a) * rr, y + py, Math.sin(a) * rr, k];
  }, { flip: true, su: 20, sv: 3 });
}

export function buildFountain(X) {
  const f = X.G.FOUNTAINS[1], y0 = X.h(f.x, f.z), W = X.water, R = f.r - 0.25;
  const N = 8, AMP = 0.22, S = seg(96, 48);
  const lobes = (a) => R + AMP * Math.cos(a * N);
  const wy = 0.62;

  X.site.chunk(f.x, y0, f.z, 0, (Cc) => {
    const { K } = Cc;
    // inlaid compass ring on the plaza, flush with the ground
    const ring = (r0, r1, colr, y = 0.025) => { K.mat(colr, 'stone'); K.lathe(0, y, 0, [[r1, 0], [r0, 0]], S); };
    ring(R + 0.2, R + 0.75, C.marble2); ring(R + 0.75, R + 1.05, 0x4a86c0); ring(R + 1.05, R + 1.2, C.marble);
    ring(8.3, 8.5, 0x4a86c0); ring(8.5, 8.62, C.marble);
    for (let i = 0; i < 16; i++) {
      K.push(0, 0.03, 0, (i / 16) * TAU);
      K.mat(i % 2 ? C.marble : 0x4a86c0, 'stone');
      const l = i % 2 ? 7.0 : 7.9, w = i % 2 ? 0.25 : 0.4;
      K.face([[-w, 0, R + 1.25], [0, 0, l], [0, 0, R + 1.25]], [0, 1, 0]);
      K.mat(i % 2 ? C.stone2 : 0x6aa6d8, 'stone');
      K.face([[w, 0, R + 1.25], [0, 0, l], [0, 0, R + 1.25]], [0, 1, 0]);
      K.pop();
    }

    // outer basin
    K.mat(C.stone, 'stone');
    fluted(K, [[R + 0.35, -0.2, 0.8], [R + 0.35, 0.12], [R + 0.3, 0.16], [R, 0.16]], N, AMP, { segN: S });
    K.mat(C.marble2, 'masonry');
    fluted(K, [[R, 0.14, 0.8], [R - 0.04, 0.4, 0.95], [R, 0.68]], N, AMP, { segN: S });
    K.mat(C.blue, 'plain', FX.gloss);
    fluted(K, [[R + 0.0, 0.4], [R + 0.015, 0.42], [R + 0.02, 0.54], [R, 0.56]], N, AMP, { segN: S });
    K.mat(C.marble, 'stone');
    fluted(K, [[R - 0.02, 0.66, 0.8], [R + 0.12, 0.7, 0.9], [R + 0.14, 0.8], [R + 0.08, 0.86, 1.05], [R - 0.4, 0.86, 1.05], [R - 0.46, 0.8], [R - 0.46, 0.4, 0.6]], N, AMP, { segN: S });

    // pedestals in the notches between lobes
    for (let i = 0; i < N; i++) {
      const a = ((i + 0.5) / N) * TAU, d = R - AMP - 0.12, x = Math.cos(a) * d, z = Math.sin(a) * d;
      K.push(x, 0, z, Math.atan2(x, z));
      K.mat(C.marble2, 'stone'); K.box(0, 0.5, 0, 0.7, 1.3, 0.7, { b: 0.06, ao: 0.2 });
      K.mat(C.marble, 'stone'); K.box(0, 1.18, 0, 0.84, 0.14, 0.84, { b: 0.04 });
      K.mat(C.gold, 'plain', FX.gloss); K.push(0, 0.62, 0.36); K.torus(0, 0, 0, 0.2, 0.035, 12, 4); K.pop();
      drop(K, 0, 0.6, 0.37, 0.1, C.sky, FX.gloss, 0.4);
      if (i % 2) urn(K, 0, 1.25, 0, 0.95, BLOOM[(i >> 1) % 3]);
      else { K.mat(C.navy, 'plain', FX.gloss); K.cyl(0, 1.25, 0, 0.12, 0.05, 0.5, 8); globe(K, 0, 1.98, 0, 0.2); }
      K.pop();
    }

    // central pedestal with buttress scrolls
    K.mat(C.marble2, 'stone');
    K.lathe(0, 0.3, 0, [[1.5, 0, 0.7], [1.45, 0.5], [1.25, 0.6], [1.2, 0.9], [1.0, 1.0], [0.75, 1.2, 0.9], [0.62, 1.7, 0.85], [0.7, 2.0, 0.8], [0.95, 2.15, 0.7]], 32);
    K.mat(C.gold, 'plain', FX.gloss); K.lathe(0, 1.3, 0, [[1.0, 0], [1.04, 0.06], [0.95, 0.12]], 32);
    for (let i = 0; i < 4; i++) {
      K.push(0, 0, 0, (i / 4) * TAU + Math.PI / 4);
      K.mat(C.marble, 'stone');
      K.tube(curve([[0, 0.6, 1.75], [0, 1.1, 1.7], [0, 1.35, 1.2], [0, 1.9, 0.95], [0, 2.4, 1.3]], 12), (t) => 0.26 - t * 0.1, 8);
      K.ball(0, 1.05, 1.85, 0.24, 0.24, 0.24, 10, 6);
      K.pop();
    }

    // middle bowl
    const bowl = (y, r, depth) => {
      K.mat(C.marble, 'stone');
      const pr = [];
      for (let i = 0; i <= 6; i++) { const t = i / 6; pr.push([r * (0.25 + 0.75 * Math.sin(t * HP)), y - depth * Math.cos(t * HP), 0.65 + t * 0.35, t]); }
      pr.push([r + 0.1, y + 0.04, 1.05, 1], [r + 0.08, y + 0.14, 1.1, 1], [r - 0.1, y + 0.14, 1, 1], [r - 0.14, y - 0.1, 0.7, 1]);
      fluted(K, pr, 12, r * 0.035, { segN: seg(72, 36) });
      K.mat(C.gold, 'plain', FX.gloss);
      fluted(K, [[r * 0.985, y - 0.16, 1, 0.9], [r * 1.0 + 0.05, y - 0.12, 1, 0.95], [r * 1.0 + 0.06, y - 0.04, 1, 1]], 12, r * 0.035, { segN: seg(72, 36) });
    };
    bowl(3.0, 2.35, 0.85);
    K.mat(C.marble2, 'stone');
    K.lathe(0, 2.9, 0, [[0.75, 0, 0.8], [0.7, 0.3], [0.5, 0.4], [0.36, 0.8], [0.48, 1.0], [0.34, 1.2], [0.32, 1.5, 0.8], [0.5, 1.7, 0.7]], 20);
    for (let i = 0; i < 4; i++) {
      K.push(0, 0, 0, (i / 4) * TAU);
      K.mat(C.marble, 'stone');
      K.tube(curve([[0, 3.0, 0.95], [0, 3.4, 0.95], [0, 3.7, 0.6], [0, 4.2, 0.55], [0, 4.6, 0.8]], 10), (t) => 0.15 - t * 0.06, 6);
      K.pop();
    }
    bowl(4.95, 1.3, 0.5);
    K.mat(C.marble2, 'stone');
    K.lathe(0, 4.9, 0, [[0.4, 0], [0.36, 0.25], [0.2, 0.4], [0.16, 0.8], [0.3, 1.0], [0.42, 1.15], [0, 1.15]], 16);
    // gilded cradle for the crystal
    K.mat(C.gold, 'plain', FX.gloss);
    for (let i = 0; i < 6; i++) {
      K.push(0, 6.0, 0, (i / 6) * TAU);
      K.tube(curve([[0, 0, 0.3], [0, 0.3, 0.62], [0, 0.75, 0.68], [0, 1.05, 0.5]], 8), (t) => 0.06 - t * 0.04, 5);
      K.pop();
    }
    // spouts on the rim
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU, d = lobes(a) - 0.5;
      K.mat(C.gold, 'plain', FX.gloss); K.ball(Math.cos(a) * d, 0.72, Math.sin(a) * d, 0.13, 0.13, 0.13, 8, 5);
    }
  }, 400);
  X.area.circ(f.x, f.z, f.r + 0.05);
  X.take(f.x, f.z, f.r + 1);

  // ---------- water ----------
  const P = (a, d, y) => [f.x + Math.cos(a) * d, y0 + y, f.z + Math.sin(a) * d];
  W.disc(f.x, y0 + wy, f.z, R, { rad: (a) => lobes(a) - 0.42, r0: 1.3, seg: S, rings: 12, depth: 0.85, petals: 0.35, ring: [[2.85, 0.95, 0.55], [3.1, 0.5, 0.4]], fountain: 1 });
  W.disc(f.x, y0 + 3.06, f.z, 2.3, { r0: 0.6, seg: 48, rings: 5, depth: 0.5, petals: 0, ring: [[1.65, 0.9, 0.35]], fountain: 1 });
  W.disc(f.x, y0 + 5.02, f.z, 1.25, { r0: 0.3, seg: 32, rings: 3, depth: 0.4, petals: 0, ring: [[0.6, 0.8, 0.4]], fountain: 1 });

  // overflow curtains
  const curtain = (r, y, drop_, reach, n, fill) => {
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * TAU, span = (TAU / n) * fill;
      W.sheet((u, v) => P(a0 + (u - 0.5) * span, r + reach * Math.sqrt(v), y - drop_ * v * v * 0.6 - drop_ * v * 0.4), r * span, drop_, { kind: 2, nu: 5, nv: 7 });
    }
  };
  curtain(2.42, 3.12, 2.52, 0.45, 12, 0.62);
  curtain(1.36, 5.08, 2.04, 0.3, 8, 0.7);

  // choreographed arcs from the rim into the middle bowl
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU, d = lobes(a) - 0.55;
    W.jet(P(a, d, 0.75), P(a + 0.25, 1.9, 3.05), 2.6, 0.055, { phase: i * 0.785, pulse: 1.3, n: 18 });
    W.jet(P(a, 1.35, 1.0), P(a, 3.4, wy), 1.5, 0.045, { phase: -i * 0.785 + 2, pulse: 0.9, n: 12 });
    W.drops(...P(a, 3.4, wy), 6, { up: 1.8, out: 0.7, spread: 0.15 });
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.3;
    W.jet(P(a, 0.45, 6.0), P(a, 1.05, 5.0), 1.5, 0.04, { phase: i, pulse: 0.6, n: 10, seg: 5 });
  }
  W.plume(f.x, y0 + 7.6, f.z, 2.2, 0.09, { pulse: 1.4 });
  W.drops(f.x, y0 + 9.4, f.z, 70, { up: 2.2, out: 1.3, spread: 0.15, size: 0.035, floor: y0 + 5.0 });
  for (let i = 0; i < 12; i++) W.drops(...P((i / 12) * TAU, 2.9, wy), 5, { up: 1.6, out: 0.6, spread: 0.3 });
  W.mist(f.x, y0 + 1.0, f.z, 10, 1.3, { spread: 3, rise: 1.2, alpha: 0.16 });
  W.mist(f.x, y0 + 3.2, f.z, 5, 0.9, { spread: 1.6, rise: 1, alpha: 0.12 });

  // ---------- floating crystal and halo ----------
  const K = new Kit(9);
  drop(K, 0, 0, 0, 0.42, 0x3a90e0, FX.glow);
  const gem = mesh(K, undefined, { cast: false }); gem.position.set(f.x, y0 + 6.75, f.z); X.obj(gem, 300);
  const H = new Kit(10); H.mat(C.gold, 'plain', FX.gloss);
  H.push(0, 0, 0, 0, HP); H.torus(0, 0, 0, 0.95, 0.035, 40, 5); H.pop();
  for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; drop(H, Math.cos(a) * 0.95, 0, Math.sin(a) * 0.95, 0.1, 0x4aa0e8, FX.glow); }
  const halo = mesh(H, undefined, { cast: false }); halo.position.set(f.x, y0 + 6.9, f.z); halo.rotation.order = 'YXZ'; X.obj(halo, 160);

  const bow = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), shader({
    uniforms: { uC: { value: new THREE.Vector4(f.x, y0 + 0.8, f.z, 5.2) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `uniform vec4 uC; varying vec2 vQ; varying vec3 vP;
      void main(){ vec3 V = cameraPosition - uC.xyz; V.y = 0.; V /= max(length(V), 1e-3); vec3 rt = vec3(V.z, 0., -V.x);
        vQ = vec2(position.x, position.y*.5 + .5); vP = uC.xyz + V*1.5 + rt*vQ.x*uC.w + vec3(0., vQ.y*uC.w, 0.); gl_Position = projectionMatrix*viewMatrix*vec4(vP, 1.); }`,
    fragmentShader: `varying vec2 vQ; varying vec3 vP;
      void main(){ float b = (length(vQ) - .78)/.16; float m = smoothstep(0., .3, b)*(1. - smoothstep(.7, 1., b));
        vec3 c = clamp(abs(mod(clamp(1. - b, 0., 1.)*.78*6. + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.);
        float d = length(cameraPosition - vP);
        float k = m*smoothstep(.1, .5, vQ.y)*(.7 + .3*sin(vQ.x*3. + uTime*.5))*smoothstep(5., 11., d)*(1. - smoothstep(50., 80., d));
        gl_FragColor = vec4(hdDim(c*c*.13*k*exp(-d*uFogDensity)), 1.); }`,
  }));
  bow.frustumCulled = false; bow.renderOrder = 8; bow.userData.noReflect = true; bow.position.set(f.x, y0, f.z); X.obj(bow, 90);

  X.anims.push((t) => {
    gem.position.y = y0 + 6.75 + Math.sin(t * 1.4) * 0.08; gem.rotation.y = t * 0.6;
    halo.position.y = y0 + 6.95 + Math.sin(t * 1.4 + 0.6) * 0.1; halo.rotation.set(0.35, t * 0.9, 0.15);
  });
}
