import * as THREE from 'three';
import { rng } from '../../../../../core.js';
import { shader } from '../../../../../hd/shared.js';
import { mesh } from '../../../../../hd/town/mat.js';
import { civicMat } from '../../../../../hd/world/civic/mat.js';
import { AT } from '../../layout/city.js';
import { F, has } from '../../layout/plan.js';
import { Kit, CFX, count, FESTIVE } from './util.js';

function quads(n, fill, sizes) {
  const g = new THREE.BufferGeometry(), P = new Float32Array(n * 12), A = sizes.map((s) => new Float32Array(n * 4 * s)), I = [];
  for (let i = 0; i < n; i++) {
    const v = fill(i);
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([x, y], k) => { P.set([x, y, 0], (i * 4 + k) * 3); sizes.forEach((s, j) => A[j].set(v[j], (i * 4 + k) * s)); });
    const b = i * 4; I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  sizes.forEach((s, j) => g.setAttribute('a' + j, new THREE.BufferAttribute(A[j], s)));
  g.setIndex(I);
  return g;
}

/** Confetti drifting over the plaza and the market, with a burst when the city is freed. */
export function confetti() {
  const R = rng(5), cols = FESTIVE.map((c) => new THREE.Color(c));
  // [x, z, radius, share]
  const zones = [[0, 12, 22, 0.5], [9, 68, 14, 0.3], [-40, 13, 8, 0.05], [40, 13, 8, 0.05], [0, -70, 8, 0.05], [-88, -21, 8, 0.05]];
  const g = quads(count(700, 0.3), () => {
    let t = R(), z = zones[0]; for (const q of zones) { if ((t -= q[3]) <= 0) { z = q; break; } }
    const a = R() * 6.283, d = Math.sqrt(R()) * z[2], c = cols[Math.floor(R() * cols.length)];
    return [[z[0] + Math.cos(a) * d, R(), z[1] + Math.sin(a) * d, R()], [c.r, c.g, c.b]];
  }, [4, 3]);
  const u = { uBurst: { value: 0 } };
  const m = new THREE.Mesh(g, shader({
    side: THREE.DoubleSide, uniforms: u,
    vertexShader: /* glsl */`
      attribute vec4 a0; attribute vec3 a1; uniform float uBurst; varying vec3 vC; varying vec3 vW;
      void main(){
        float sp = .05 + a0.w * .04, k = fract(a0.y + uTime * sp);
        vec3 p = vec3(a0.x, 16. * (1. - k), a0.z);
        p.x += sin(uTime * 1.3 + a0.w * 40.) * .8 + k * 4.; p.z += cos(uTime * 1.1 + a0.y * 30.) * .8;
        float on = step(a0.w, .35 + uBurst * .65);
        float t = uTime * (3. + a0.w * 5.) + a0.y * 50.;
        vec2 q = position.xy * vec2(.07, .045) * on * smoothstep(0., .05, k) * (1. - smoothstep(.95, 1., k)) * smoothstep(1.5, 4., distance(p, cameraPosition));
        vec3 o = vec3(q.x * cos(t), q.y + q.x * sin(t) * .6, q.x * sin(t));
        o.xz = mat2(cos(a0.y * 9.), sin(a0.y * 9.), -sin(a0.y * 9.), cos(a0.y * 9.)) * o.xz;
        vW = p + o; vC = a1 * (.8 + .5 * abs(sin(t)));
        gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
      }`,
    fragmentShader: 'varying vec3 vC; varying vec3 vW; void main(){ gl_FragColor = vec4(hdDim(hdFog(vC * (uAmbSky + uSunCol * .8), vW)), 1.); }',
  }));
  m.frustumCulled = false; m.name = 'saffron-confetti';
  return { mesh: m, u };
}

/** Soft halos around lamps. list: [[x, y, z, size, r, g, b]] */
export function halos(list, name) {
  const g = quads(list.length, (i) => [list[i].slice(0, 4), list[i].slice(4, 7)], [4, 3]);
  const m = new THREE.Mesh(g, shader({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute vec4 a0; attribute vec3 a1; varying vec2 vQ; varying vec3 vC;
      void main(){
        vec4 mv = viewMatrix * vec4(a0.xyz, 1.); float d = -mv.z;
        mv.xy += position.xy * a0.w; mv.z += a0.w * .3;
        vQ = position.xy; vC = a1 * (1. - smoothstep(50., 110., d)) * smoothstep(1., 4., d) * (.92 + .08 * sin(uTime * 3. + a0.x));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: 'varying vec2 vQ; varying vec3 vC; void main(){ float a = max(0., 1. - length(vQ)); gl_FragColor = vec4(vC * a * a * (1. - uDim), 1.); }',
  }));
  m.frustumCulled = false; m.renderOrder = 6; m.name = name;
  return m;
}

/** The courier's lost parcels. */
export function parcels(X) {
  const K = new Kit(12);
  K.mat(0xc8985e, 'plain'); K.box(0, 0.24, 0, 0.62, 0.46, 0.48, { b: 0.03, ao: 0.2 });
  K.mat(0x2a8ad8, 'plain', CFX.enamel);
  K.box(0, 0.24, 0, 0.12, 0.475, 0.495, { b: 0 }); K.box(0, 0.24, 0, 0.635, 0.478, 0.1, { b: 0 });
  for (const s of [-1, 1]) K.ball(s * 0.1, 0.52, 0, 0.1, 0.06, 0.05, 8, 5);
  K.mat(0xfffaf0); K.box(0.19, 0.28, 0.245, 0.18, 0.14, 0.01, { b: 0 });
  K.mat(0xe8402e); K.box(0.23, 0.31, 0.252, 0.06, 0.05, 0.01, { b: 0 });
  K.mat(0x5a5a6a); K.box(0.16, 0.25, 0.252, 0.1, 0.015, 0.01, { b: 0 });
  const body = mesh(K, civicMat()); K.release();
  const G = new Kit(13);
  G.mat(0xffd860, 'plain', CFX.pulse);
  for (let i = 0; i < 2; i++) { G.push(0, 0, 0, (i * Math.PI) / 2); G.extrude([[0, 0.2], [0.05, 0.05], [0.2, 0], [0.05, -0.05], [0, -0.2], [-0.05, -0.05], [-0.2, 0], [-0.05, 0.05]], -0.01, 0.01, { b: 0 }); G.pop(); }
  const star = mesh(G, civicMat(), { cast: false }); G.release();
  const list = AT.parcels.map(([x, z], i) => {
    const o = new THREE.Group(), b = body.clone(), s = star.clone();
    o.position.set(x, 0.02, z); o.rotation.y = 0.5 + i * 1.7; b.scale.setScalar(1.25); o.add(b, s); o.name = 'saffron-parcel';
    X.root.add(o); X.mow(x, z, 0.6, 0.6);
    return { o, b, s, pop: -1 };
  });
  const sync = () => list.forEach((p, i) => { if (p.pop < 0) { p.o.visible = !has(F.parcel(i)); p.o.scale.setScalar(1); p.o.position.y = 0.02; } });
  sync();
  return {
    sync() { for (const p of list) p.pop = -1; sync(); },
    take(i) { const p = list[i]; if (p && p.o.visible) p.pop = 0; },
    update(dt, t) {
      sync();
      list.forEach((p, i) => {
        if (!p.o.visible) return;
        p.s.position.y = 1.25 + Math.sin(t * 2.5 + i) * 0.1; p.s.rotation.y = t * 2;
        if (p.pop >= 0) {
          p.pop += dt / 0.45; const k = Math.min(1, p.pop);
          p.o.position.y = 0.02 + Math.sin(k * Math.PI * 0.6) * 1.0; p.o.scale.setScalar(Math.max(0.01, k < 0.3 ? 1 + k : 1.3 * (1 - (k - 0.3) / 0.7)));
          p.o.rotation.y += dt * 12;
          if (k >= 1) { p.pop = -1; p.o.visible = false; }
        }
      });
    },
  };
}
