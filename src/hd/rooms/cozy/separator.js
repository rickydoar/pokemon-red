import * as THREE from 'three';
import { shader, POST, QUALITY } from '../../shared.js';
import { clamp, smooth, ease } from '../../../core.js';
import { mul, curve, chamferRect } from '../../town/kit.js';
import { PAL } from '../../town/parts.js';
import { F } from './mat.js';
import * as f from './furn.js';
import { hring, cable } from './science.js';

// Bill's cell separator: two glass pods joined by an arched conduit over a control console.
const HP = Math.PI / 2, TAU = Math.PI * 2;
const SHELL = 0xf2ece0, STEEL = 0x5a6478, DARK = 0x343a4c, CORAL = 0xf06a4a, TEAL = 0x2a8494;
const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };

const VS = `varying vec2 vUv; varying vec3 vW; varying vec3 vN; varying vec3 vL;
void main(){ vUv = uv; vL = position; vW = (modelMatrix*vec4(position,1.)).xyz; vN = normalize(mat3(modelMatrix)*normal); gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.); }`;

function energyMat(U2, col, open = 0) {
  return shader({
    ...ADD, side: THREE.DoubleSide,
    uniforms: { uCol: { value: new THREE.Color(col) }, uPow: { value: 0 }, uPh: { value: 0 }, uOpen: { value: open } },
    vertexShader: VS,
    fragmentShader: /* glsl */`
      uniform vec3 uCol; uniform float uPow, uPh, uOpen; varying vec2 vUv; varying vec3 vW; varying vec3 vN;
      void main(){
        vec3 V = normalize(cameraPosition - vW); float nv = abs(dot(normalize(vN), V));
        float a = vUv.x, y = vUv.y;
        float n = texture2D(uNoise, vec2(a * 2. + y * .6 - uPh * .15, y * .8 - uPh * .5)).r;
        float n2 = texture2D(uNoise, vec2(a * 3. - y - uPh * .1, y * 1.5 - uPh * .9)).g;
        float helix = pow(.5 + .5 * sin((a * 3. + y * 2.2 - uPh * .8) * 6.2832), 6.);
        float helix2 = pow(.5 + .5 * sin((a * -2. + y * 1.6 - uPh * .6) * 6.2832), 10.);
        float scan = exp(-pow((y - fract(uPh * .35)) * 14., 2.));
        float ends = exp(-y * 5.) * .8 + exp(-(1. - y) * 7.) * .5;
        float body = smoothstep(.45, .9, n * .7 + n2 * .5);
        float e = (body * .35 + helix * .45 + helix2 * .3 + scan * .5) * (.35 + .65 * nv) + ends;
        float k = mix(.55 + uPow * 2.6, uPow * 1.6 * (1. - smoothstep(.3, 1., y)), uOpen);
        vec3 c = mix(uCol, vec3(1.), clamp(uPow * .5 * (helix + body), 0., .8)) * e * k * (.6 + uPow * .8);
        gl_FragColor = vec4(hdDim(c), 1.);
      }`,
  });
}
function glassMat(col) {
  return shader({
    transparent: true, depthWrite: false,
    uniforms: { uCol: { value: new THREE.Color(col) }, uPow: { value: 0 } },
    vertexShader: VS,
    fragmentShader: /* glsl */`
      uniform vec3 uCol; uniform float uPow; varying vec2 vUv; varying vec3 vW; varying vec3 vN;
      void main(){
        vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
        float fr = 1. - max(dot(N, V), 0.);
        vec3 T = normalize(cross(vec3(0., 1., 0.), V));
        float s = dot(N, T);
        float g = (smoothstep(.62, .66, -s) - smoothstep(.74, .78, -s)) + (smoothstep(.80, .82, -s) - smoothstep(.84, .86, -s)) * .7 + (smoothstep(.7, .72, s) - smoothstep(.75, .77, s)) * .5;
        g *= smoothstep(.05, .25, vUv.y) * (1. - smoothstep(.75, .95, vUv.y));
        float a = .07 + fr * fr * fr * .6 + g * .35 + uPow * .15;
        vec3 c = mix(mix(vec3(.7, .9, 1.), uCol, .5), vec3(1.5), g) * (1. + uPow);
        gl_FragColor = vec4(hdDim(c), min(a, .85));
      }`,
  });
}
function conduitMat(c0, c1) {
  return shader({
    uniforms: { uA: { value: new THREE.Color(c0) }, uB: { value: new THREE.Color(c1) }, uPow: { value: 0 }, uPh: { value: 0 }, uHead: { value: -1 } },
    vertexShader: VS,
    fragmentShader: /* glsl */`
      uniform vec3 uA, uB; uniform float uPow, uPh, uHead; varying vec2 vUv; varying vec3 vW; varying vec3 vN;
      void main(){
        float nv = max(dot(normalize(vN), normalize(cameraPosition - vW)), 0.);
        float x = vUv.x;
        float w = fract(x * 6. - uPh * .6);
        float p = smoothstep(0., .1, w) * (1. - smoothstep(.1, .6, w));
        float n = texture2D(uNoise, vec2(x * 3. - uPh * .8, vUv.y)).r;
        float head = exp(-pow((x - uHead) * 9., 2.)) * step(-.5, uHead);
        vec3 c = mix(uA, uB, smoothstep(.2, .8, x));
        vec3 o = c * (.55 + p * 1.3 + n * .5 + uPow * 1.8) * (.5 + .7 * nv) + vec3(1., .95, 1.) * head * 4.;
        gl_FragColor = vec4(hdDim(o), 1.);
      }`,
  });
}
function ringMat(col) {
  return shader({
    ...ADD, side: THREE.DoubleSide,
    uniforms: { uCol: { value: new THREE.Color(col) }, uT: { value: 1 } },
    vertexShader: VS,
    fragmentShader: `uniform vec3 uCol; uniform float uT; varying vec2 vUv;
      void main(){ float r = length(vUv - .5) * 2.; float d = abs(r - uT); float a = (exp(-d * 18.) + exp(-d * 5.) * .3) * (1. - uT) * step(r, 1.); gl_FragColor = vec4(uCol * a * 2.5, 1.); }`,
  });
}
// Jagged electric arcs rebuilt on the CPU while the separator runs.
function arcs(n, segs, col) {
  const pos = new Float32Array(n * (segs + 1) * 2 * 3), uv = [], idx = [];
  for (let i = 0; i < n; i++) for (let j = 0; j <= segs; j++) {
    uv.push(j / segs, -1, j / segs, 1);
    const b = (i * (segs + 1) + j) * 2; if (j < segs) idx.push(b, b + 1, b + 3, b, b + 3, b + 2);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = shader({
    ...ADD, side: THREE.DoubleSide, uniforms: { uCol: { value: new THREE.Color(col) }, uA: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform vec3 uCol; uniform float uA; varying vec2 vUv; void main(){ float d = abs(vUv.y); gl_FragColor = vec4((uCol * (1. - d) * 2. + vec3(2.) * (1. - smoothstep(0., .35, d))) * uA, 1.); }`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 8; mesh.visible = false;
  const h = (x) => { const s = Math.sin(x * 127.1) * 43758.5453; return s - Math.floor(s) - 0.5; };
  const P = new THREE.Vector3(), D = new THREE.Vector3(), S = new THREE.Vector3(), up = new THREE.Vector3(0, 0.3, 1).normalize();
  return {
    mesh, mat: m,
    set(i, a, b, seed, amp, w = 0.05) {
      D.subVectors(b, a); S.crossVectors(D, up).normalize();
      for (let j = 0; j <= segs; j++) {
        const t = j / segs, e = Math.sin(t * Math.PI) * amp;
        P.lerpVectors(a, b, t); P.x += h(seed + j * 3.1) * e; P.y += h(seed + j * 7.7) * e; P.z += h(seed + j * 1.3) * e;
        const o = (i * (segs + 1) + j) * 6;
        pos[o] = P.x - S.x * w; pos[o + 1] = P.y - S.y * w; pos[o + 2] = P.z - S.z * w; pos[o + 3] = P.x + S.x * w; pos[o + 4] = P.y + S.y * w; pos[o + 5] = P.z + S.z * w;
      }
      g.attributes.position.needsUpdate = true;
    },
  };
}

export function buildSeparator(R, { x: PX = 3.9, z: PZ = -3.6, cols = [0xff70c0, 0x40e0ff], target = [-1.5, -1.5] } = {}) {
  const { K, A, U2 } = R, seg = QUALITY.low ? 20 : 36;
  const r = 1.05, y0 = 0.62, y1 = 3.25;
  const pods = [];

  [-1, 1].forEach((s, i) => {
    const x = s * PX, col = cols[i];
    R.round(x, PZ, 1.5, () => {
      // plinth
      K.mat(DARK, 'plain', F.gloss); K.lathe(0, 0, 0, [[1.58, 0, 0.7], [1.6, 0.04], [1.6, 0.12], [1.54, 0.18], [0, 0.18]], seg);
      K.mat(STEEL, 'plain', F.metal); for (let k = 0; k < 16; k++) { const a = (k / 16) * TAU; K.ball(Math.cos(a) * 1.5, 0.185, Math.sin(a) * 1.5, 0.035, 0.02, 0.035, 6, 4); }
      K.mat(mul(col, 0.8), 'plain', F.glow); K.lathe(0, 0.18, 0, [[1.42, 0], [1.42, 0.05], [1.36, 0.05]], seg);
      K.mat(SHELL, 'plain', F.gloss); K.lathe(0, 0.2, 0, [[1.36, 0, 0.8], [1.38, 0.08], [1.3, 0.26], [1.2, 0.36], [1.16, 0.42], [0, 0.42]], seg);
      K.mat(TEAL, 'plain', F.gloss); K.lathe(0, 0.3, 0, [[1.375, 0], [1.345, 0.09]], seg);
      K.mat(PAL.brass, 'plain', F.metal); hring(K, 0, y0, 0, r + 0.06, 0.07, seg, 8); hring(K, 0, y1, 0, r + 0.06, 0.07, seg, 8);
      // emitter plate
      K.mat(STEEL, 'plain', F.metal); K.cyl(0, y0, 0, r, r, 0.03, seg, { b: 0 });
      K.mat(col, 'plain', F.glow); for (const q of [0.3, 0.6, 0.88]) K.lathe(0, y0 + 0.035, 0, [[q + 0.04, 0], [q - 0.04, 0]], seg);
      K.cyl(0, y1 - 0.04, 0, 0.5, 0.5, 0.04, 20, { bottom: true });
      // vents and lamps around the base
      for (let k = 0; k < 8; k++) {
        K.push(0, 0, 0, (k / 8) * TAU + Math.PI / 8);
        K.mat(DARK, 'plain'); K.rbox(0, 0.47, 1.27, 0.4, 0.12, 0.06, -0.5, 0, 0, { b: 0.01 });
        K.mat(k % 2 ? col : 0xffc040, 'plain', F.pulse); K.phase = k / 8; K.ball(0, 0.48, 1.31, 0.05, 0.04, 0.03, 8, 5);
        K.pop();
      }
      // struts
      for (let k = 0; k < 3; k++) {
        const a = -HP + (k - 1) * 1.75, c = Math.cos(a), sn = Math.sin(a);
        const P = (rr, y) => [c * rr, y, sn * rr];
        K.mat(SHELL, 'plain', F.gloss);
        K.sweep(curve([P(1.3, 0.4), P(1.32, 0.8), P(1.18, 1.3), P(1.16, 2.6), P(1.3, 3.1), P(1.28, 3.45)], 14), chamferRect(0.26, 0.16, 0.05), { up: [c, 0, sn] });
        K.mat(mul(col, 0.9), 'plain', F.flow); K.us = 1; K.tube(curve([P(1.41, 0.8), P(1.27, 1.3), P(1.25, 2.6), P(1.39, 3.1)], 10), 0.035, 5);
        K.mat(TEAL, 'plain', F.gloss); for (const y of [1.5, 2.4]) K.ball(...P(1.19, y), 0.17, 0.09, 0.17, 12, 6);
      }
      // crown
      K.mat(SHELL, 'plain', F.gloss);
      const dome = [[0, 0], [1.2, 0], [1.36, 0.08], [1.38, 0.26], [1.3, 0.34]];
      for (let k = 1; k <= 8; k++) { const a = (k / 8) * HP; dome.push([0.35 + Math.cos(a) * 0.9, 0.36 + Math.sin(a) * 0.62]); }
      K.lathe(0, y1, 0, dome, seg);
      K.mat(TEAL, 'plain', F.gloss); K.lathe(0, y1 + 0.12, 0, [[1.39, 0], [1.395, 0.1]], seg);
      K.mat(col, 'plain', F.glow); for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU; K.ball(Math.cos(a) * 1.39, y1 + 0.17, Math.sin(a) * 1.39, 0.05, 0.05, 0.05, 8, 5); }
      K.mat(PAL.brass, 'plain', F.metal); hring(K, 0, y1 + 0.62, 0, 1.17, 0.035, seg, 5);
      // coil stack
      K.mat(STEEL, 'plain', F.metal); K.cyl(0, y1 + 0.95, 0, 0.4, 0.3, 0.2, 16); K.cyl(0, y1 + 1.1, 0, 0.16, 0.12, 0.7, 12);
      K.mat(0xd08050, 'plain', F.metal); for (let k = 0; k < 4; k++) hring(K, 0, y1 + 1.25 + k * 0.13, 0, 0.36 - k * 0.06, 0.045, 20, 6);
      K.mat(col, 'plain', F.glow); K.ball(0, y1 + 1.92, 0, 0.17, 0.17, 0.17, 14, 10);
      R.glow(0, y1 + 1.92, 0, col, 0.8, 0.5, 0.15);
      // step
      K.mat(STEEL, 'plain', F.metal); K.box(0, 0.1, 1.6, 1.0, 0.2, 0.4, { b: 0.03 });
      K.mat(0xf0c040, 'plain'); for (let k = 0; k < 4; k++) K.rbox(-0.36 + k * 0.24, 0.205, 1.6, 0.1, 0.01, 0.3, 0, 0.5, 0, { b: 0 });
      R.many(2, 26, 0, y0 + 0.05, 0, col, 0.045, { a: y1 - y0 - 0.1, b: r * 0.85, k: 1.4 });
      R.many(5, 14, 0, (y0 + y1) / 2, 0, [col, 0xffffff], 0.07, { a: 2.0, b: 0.7, k: 2, grp: 1 });
      R.many(5, 30, 0, (y0 + y1) / 2, 0, [col, 0xffffff], 0.1, { a: 2.6, b: 1.6, k: 2.5, grp: 2 });
      R.sprite(3, 0, (y0 + y1) / 2, 0, col, 2.2, { k: 0.22, a: 0.15, grp: 1 });
    });
    A.rect(x, PZ + 1.6, 0.5, 0.2);

    const grp = R.add(new THREE.Group()); grp.position.set(x, 0, PZ);
    const H = y1 - y0;
    const em = energyMat(U2, col), gm = glassMat(col);
    const e1 = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.92, r * 0.92, H, seg, 1, true), em); e1.position.y = y0 + H / 2; e1.renderOrder = 3;
    const e2 = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.45, r * 0.55, H, 20, 1, true), em); e2.position.y = y0 + H / 2; e2.rotation.y = 1; e2.renderOrder = 3;
    const gl = new THREE.Mesh(new THREE.CylinderGeometry(r, r, H, seg, 1, true), gm); gl.position.y = y0 + H / 2; gl.renderOrder = 5;
    grp.add(e1, e2, gl);
    // gyroscope core
    const rings = [0.7, 0.54, 0.4].map((q, k) => R.mover(x, 1.95, PZ, (m) => { m.mat(k === 1 ? 0xd8e0ec : PAL.brass, 'plain', F.metal); m.torus(0, 0, 0, q, 0.04, 36, 6); m.mat(col, 'plain', F.glow); for (let j = 0; j < 4; j++) m.ball(Math.cos(j * HP) * q, Math.sin(j * HP) * q, 0, 0.06, 0.06, 0.06, 8, 6); }));
    const core = R.mover(x, 1.95, PZ, (m) => { m.mat(col, 'plain', F.glow); m.lathe(0, -0.3, 0, [[0, 0], [0.16, 0.3], [0, 0.6]], 6, { crease: 0 }); });
    // scanning halo
    const halo = R.mover(x, 1.5, PZ, (m) => { m.mat(col, 'plain', F.glow); hring(m, 0, 0, 0, r * 0.97, 0.025, seg, 5); });
    const lamp = R.lamp(x, 1.9, PZ + 1.4, col, 5, 0.6);
    pods.push({ x, s, col: new THREE.Color(col), grp, em, gm, e2, rings, core, halo, lamp, base: lamp.clone(), ph: i * 3 });
  });

  // arched conduit
  const top = y1 + 0.75, apex = 4.75;
  const path = new THREE.CatmullRomCurve3([[-PX + 0.9, top, PZ], [-PX + 1.6, apex - 0.35, PZ], [-1.2, apex, PZ], [0, apex + 0.05, PZ], [1.2, apex, PZ], [PX - 1.6, apex - 0.35, PZ], [PX - 0.9, top, PZ]].map((p) => new THREE.Vector3(...p)));
  const cm = conduitMat(cols[0], cols[1]);
  R.add(new THREE.Mesh(new THREE.TubeGeometry(path, 64, 0.13, 12), cm));
  const pts = path.getSpacedPoints(40).map((p) => p.toArray());
  for (const dz of [-0.24, 0.24]) { K.mat(STEEL, 'plain', F.metal); K.tube(pts.map(([a, b, c]) => [a, b + 0.05, c + dz]), 0.05, 6); }
  for (let i = 1; i < 16; i++) {
    if (i === 8) continue;
    const t = i / 16, p = path.getPointAt(t), d = path.getTangentAt(t);
    K.push(p.x, p.y, p.z, 0, 0, Math.atan2(d.y, d.x)); K.push(0, 0, 0, HP);
    K.mat(i % 2 ? PAL.brass : SHELL, 'plain', i % 2 ? F.metal : F.gloss); K.torus(0, 0, 0, 0.2, i % 2 ? 0.04 : 0.07, 16, 6); K.pop(); K.pop();
  }
  // central nexus
  const ny = apex - 0.05;
  K.mat(SHELL, 'plain', F.gloss);
  K.lathe(0, ny + 0.35, PZ, [[0.2, 0], [0.55, 0.05], [0.6, 0.15], [0.3, 0.35], [0.1, 0.4], [0.05, 0.9], [0, 0.95]], 24);
  K.lathe(0, ny - 0.75, PZ, [[0, 0], [0.1, 0.1], [0.3, 0.25], [0.55, 0.35], [0.5, 0.42], [0, 0.42]], 24);
  K.mat(PAL.brass, 'plain', F.metal); for (let k = 0; k < 4; k++) { const a = k * HP + Math.PI / 4; K.tube(curve([[Math.cos(a) * 0.5, ny - 0.35, PZ + Math.sin(a) * 0.5], [Math.cos(a) * 0.68, ny, PZ + Math.sin(a) * 0.68], [Math.cos(a) * 0.52, ny + 0.4, PZ + Math.sin(a) * 0.52]], 8), 0.035, 6); }
  const orbMat = shader({
    uniforms: { uA: { value: new THREE.Color(cols[0]) }, uB: { value: new THREE.Color(cols[1]) }, uPow: { value: 0 }, uPh: { value: 0 } },
    vertexShader: VS,
    fragmentShader: `uniform vec3 uA, uB; uniform float uPow, uPh; varying vec2 vUv; varying vec3 vW; varying vec3 vN;
      void main(){ float nv = max(dot(normalize(vN), normalize(cameraPosition - vW)), 0.);
        float n = texture2D(uNoise, vUv * vec2(2., 1.) + vec2(uPh * .2, sin(uPh) * .1)).r;
        vec3 c = mix(uA, uB, smoothstep(.35, .65, n)) * (1. + uPow * 2.) + vec3(1.) * pow(nv, 3.) * (.6 + uPow * 2.);
        gl_FragColor = vec4(hdDim(c), 1.); }`,
  });
  const orb = R.add(new THREE.Mesh(new THREE.SphereGeometry(0.34, 24, 16), orbMat)); orb.position.set(0, ny, PZ);
  R.sprite(3, 0, ny, PZ, 0xb0a0ff, 1.6, { k: 0.35, a: 0.15, grp: 1 });
  R.many(5, 10, 0, ny, PZ, cols, 0.06, { a: 0.5, b: 0.85, k: 2, grp: 1 });

  consoleUnit(R, 0, PZ - 0.9, cols);
  // feed cables from console to pods
  for (const s of [-1, 1]) {
    cable(K, [[s * 1.2, 0.3, PZ - 1.0], [s * 1.8, 0.06, PZ - 0.8], [s * 2.3, 0.06, PZ - 0.2], [s * (PX - 1.3), 0.25, PZ]], DARK, 0.07);
    cable(K, [[s * 1.2, 0.5, PZ - 1.2], [s * 1.9, 0.08, PZ - 1.3], [s * 2.8, 0.08, PZ - 1.3], [s * (PX - 0.8), 0.3, PZ - 1.1]], CORAL, 0.05);
    K.mat(mul(cols[s < 0 ? 0 : 1], 0.8), 'plain', F.flow); K.us = 1;
    K.tube(curve([[s * 1.2, 0.7, PZ - 1.1], [s * 1.8, 1.0, PZ - 1.2], [s * 2.4, 2.6, PZ - 1.0], [s * (PX - 0.7), y1 + 0.2, PZ - 1.0]], 16), 0.05, 6);
  }

  // burst effects
  const fx = arcs(6, 12, 0xc0a0ff); R.add(fx.mesh);
  const wave = R.add(new THREE.Mesh(new THREE.PlaneGeometry(9, 9).rotateX(-HP), ringMat(0x90e0ff))); wave.position.set(target[0], 0.06, target[1]); wave.visible = false; wave.renderOrder = 6;
  const beamMat = energyMat(U2, 0x90e8ff, 1);
  const pillar = R.add(new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.9, 4, 24, 1, true), beamMat)); pillar.position.set(target[0], 2, target[1]); pillar.visible = false; pillar.renderOrder = 6;
  R.many(5, 40, target[0], 1.2, target[1], [cols[0], cols[1], 0xffffff], 0.1, { a: 2.4, b: 1.0, k: 2.5, grp: 2 });

  const env = R.light.env, sun0 = env.sunPower, bloom0 = env.bloom, sky0 = U2.uSky.value.clone(), key0 = U2.uKey.value.clone(), beam0 = U2.uBeamCol.value.clone();
  const nexusLamp = R.lamp(0, 3.2, PZ + 1.5, 0x80c0ff, 7, 0.25), nexus0 = nexusLamp.clone();
  const va = new THREE.Vector3(), vb = new THREE.Vector3();
  let T = -1, burst = false, spin = 0;

  A.onEvent = (name) => { if (name === 'separate') { T = 0; burst = false; } };

  R.anim((dt, t, cam) => {
    let ev = 0, charge = 0, after = 0;
    if (T >= 0) {
      T += dt;
      charge = smooth(0, 1.2, T);
      ev = smooth(0, 0.5, T) * (1 - smooth(1.6, 3.6, T));
      after = T >= 1.5 ? 1 - smooth(1.5, 3.0, T) : 0;
      if (T >= 1.5 && !burst) {
        burst = true;
        POST.flash = 0.3; POST.flashColor.setRGB(0.7, 0.9, 1); POST.aberration = 0.45; POST.radialBlur = 0.35;
        if (cam) { va.set(target[0], 1, target[1]).project(cam); POST.shockwave(0.9, clamp(va.x * 0.5 + 0.5, 0, 1), clamp(va.y * 0.5 + 0.5, 0, 1)); }
      }
      if (T < 1.5) POST.aberration = Math.max(POST.aberration, charge * 0.2);
      if (T > 4) { T = -1; POST.flashColor.setRGB(1, 1, 1); }
    }
    U2.uEvent.value = ev;
    spin += dt * (1 + ev * 7);
    pods.forEach((p, i) => {
      // the left pod surges first and hands its charge to the right
      const lead = T < 0 ? 0 : i === 0 ? smooth(0, 0.5, T) * (1 - smooth(1.0, 1.6, T)) : smooth(0.6, 1.3, T) * (1 - smooth(1.6, 3.2, T));
      const pw = Math.max(lead, ev * 0.35);
      p.ph += dt * (1 + pw * 5);
      p.em.uniforms.uPow.value = pw; p.em.uniforms.uPh.value = p.ph; p.gm.uniforms.uPow.value = pw;
      const sh = pw * 0.025;
      p.grp.position.set(p.x + Math.sin(t * 70 + i) * sh, 0, PZ + Math.cos(t * 63) * sh);
      p.e2.scale.set(1 + pw * 0.6, 1, 1 + pw * 0.6);
      const bob = Math.sin(t * 1.4 + i * 2) * 0.12;
      p.rings.forEach((m, k) => { m.position.y = 1.95 + bob; m.rotation.set(p.ph * (0.7 + k * 0.4) + k, p.ph * (0.6 - k * 0.75), k * 0.8); });
      p.core.position.y = 1.95 + bob; p.core.rotation.y = p.ph * 1.5; p.core.scale.setScalar(1 + Math.sin(t * 3 + i) * 0.08 + pw * 0.9);
      p.halo.position.y = y0 + 0.2 + (0.5 - 0.5 * Math.cos(p.ph * 1.1)) * (y1 - y0 - 0.4);
      p.lamp.copy(p.base).multiplyScalar(1 + 0.1 * Math.sin(t * 2 + i) + pw * 2.2);
    });
    cm.uniforms.uPow.value = ev; cm.uniforms.uPh.value = spin; cm.uniforms.uHead.value = T >= 0.4 && T < 1.5 ? ((T - 0.4) / 0.55) % 1 : -1;
    orbMat.uniforms.uPow.value = ev; orbMat.uniforms.uPh.value = spin; orb.scale.setScalar(1 + ev * 0.35 + Math.sin(t * 2.5) * 0.04);
    nexusLamp.copy(nexus0).multiplyScalar(1 + ev * 5);
    // dim the daylight so the machine takes over
    env.sunPower = sun0 * (1 - ev * 0.25); env.bloom = bloom0 + ev * 0.5;
    U2.uSky.value.copy(sky0).multiplyScalar(1 - ev * 0.5); U2.uKey.value.copy(key0).multiplyScalar(1 - ev * 0.6); U2.uBeamCol.value.copy(beam0).multiplyScalar(1 - ev * 0.7);

    fx.mesh.visible = ev > 0.05;
    if (fx.mesh.visible) {
      fx.mat.uniforms.uA.value = ev;
      const sd = Math.floor(t * 18);
      for (let i = 0; i < 2; i++) { va.set(pods[i].x, y1 + 1.92, PZ); vb.set(0, ny + 0.9, PZ); fx.set(i, va, vb, sd * 3 + i * 17, 0.9, 0.06); }
      for (let i = 0; i < 2; i++) { va.set(pods[i].x, 1.95, PZ); vb.set(pods[i].x + Math.sin(sd + i) * 0.9, y0 + 0.2 + ((sd * 0.37 + i * 0.5) % 1) * 2.2, PZ + Math.cos(sd * 1.3 + i) * 0.9); fx.set(2 + i, va, vb, sd + i * 5, 0.4, 0.04); }
      for (let i = 0; i < 2; i++) { va.set(i ? 0 : pods[0].x, i ? ny - 0.7 : 1.95, PZ); vb.set(target[0], 0.9, target[1]); fx.set(4 + i, va, vb, sd * 7 + i, T < 1.6 ? 0.8 : 0, T < 1.6 ? 0.06 : 0); }
    }
    const wt = T >= 1.5 ? clamp((T - 1.5) / 1.1, 0, 1) : 1;
    wave.visible = wt < 1; wave.material.uniforms.uT.value = ease.out(wt);
    const pl = T < 0 ? 0 : smooth(0.9, 1.5, T) * (1 - smooth(1.6, 2.6, T));
    pillar.visible = pl > 0.01;
    if (pillar.visible) { beamMat.uniforms.uPow.value = pl * (0.5 + after * 0.6); beamMat.uniforms.uPh.value = spin * 2; pillar.scale.set(0.3 + pl * 0.8, 1, 0.3 + pl * 0.8); }
  });
}

function consoleUnit(R, x, z, cols) {
  const { K } = R;
  R.put(x, z, 0, 2.8, 1.2, () => {
    K.mat(DARK, 'plain', F.gloss); K.box(0, 0.08, 0, 2.5, 0.16, 1.0, { b: 0.03 });
    K.mat(SHELL, 'plain', F.gloss);
    K.push(0, 0, 0, HP); K.extrude([[-0.5, 0.12], [0.55, 0.12], [0.55, 1.45], [0.05, 1.45], [-0.05, 1.35], [-0.65, 1.05], [-0.65, 0.9], [-0.5, 0.8]], -1.3, 1.3, { b: 0.05 }); K.pop();
    K.mat(TEAL, 'plain', F.gloss); for (const s of [-1, 1]) { K.push(s * 1.32, 0, 0, HP); K.extrude([[-0.55, 0.05], [0.6, 0.05], [0.6, 1.55], [0.0, 1.55], [-0.72, 1.1], [-0.72, 0.85], [-0.55, 0.75]], -0.06, 0.06, { b: 0.03 }); K.pop(); }
    K.mat(DARK, 'plain'); K.box(0, 0.5, 0.51, 2.2, 0.5, 0.04, { b: 0.01 });
    K.mat(STEEL, 'plain', F.metal); for (let i = 0; i < 5; i++) K.box(-0.5, 0.34 + i * 0.08, 0.535, 0.9, 0.03, 0.02, { b: 0 });
    f.buttons(K, 0.55, 0.58, 0.54, 5, 0.16); f.buttons(K, 0.55, 0.42, 0.54, 5, 0.16, [cols[1], cols[0]]);
    R.at(0, 1.21, 0.35, 0, () => {
      K.mat(DARK, 'plain'); K.box(0, 0, 0, 2.4, 0.03, 0.58, { b: 0.01 });
      f.keyboard(K, -0.6, 0.01, 0.05, 0xd8dce4);
      for (let i = 0; i < 2; i++) for (let j = 0; j < 5; j++) { K.mat([0xff5040, 0x50e080, 0xffc040, 0x50a0ff, cols[0]][(i + j) % 5], 'plain', F.pulse); K.phase = K.R(); K.box(0.0 + j * 0.13, 0.03, -0.1 + i * 0.18, 0.09, 0.04, 0.11, { b: 0.01 }); }
      K.mat(0xf0c040, 'plain'); K.cyl(0.92, 0.01, 0.02, 0.17, 0.17, 0.04, 16);
      K.mat(0xff3020, 'plain', F.glow); K.lathe(0.92, 0.05, 0.02, [[0.12, 0], [0.12, 0.04], [0.08, 0.09], [0, 0.1]], 16);
    }, 0.46);
    // three angled screens
    const scr = (sx, sz, ry, w, h, mode, c) => R.at(sx, 1.5, sz, ry, () => {
      K.mat(STEEL, 'plain', F.metal); K.box(0, 0.05, -0.1, 0.2, 0.3, 0.15, { b: 0.02 });
      R.at(0, 0.12 + h / 2, 0, 0, () => {
        K.mat(SHELL, 'plain', F.gloss); K.box(0, 0, -0.06, w + 0.14, h + 0.14, 0.16, { b: 0.05 });
        K.mat(DARK, 'plain'); K.box(0, 0, 0.02, w + 0.04, h + 0.04, 0.02, { b: 0 });
        R.screen(0, 0, 0.035, w, h, mode, c);
      }, -0.15);
    });
    scr(0, -0.25, 0, 1.15, 0.8, 5, cols[1]);
    scr(-1.0, -0.1, 0.4, 0.6, 0.6, 1, cols[0]);
    scr(1.0, -0.1, -0.4, 0.6, 0.6, 4, 0x80ff90);
    // big lever
    K.mat(STEEL, 'plain', F.metal); K.box(1.45, 1.0, 0.1, 0.14, 0.4, 0.4, { b: 0.03 });
    R.mover(1.55, 1.0, 0.1, (k) => { k.mat(0xd8dce4, 'plain', F.metal); k.rod([0, 0, 0], [0, 0.55, 0], 0.025, 0.025, 6); k.mat(CORAL, 'plain', F.gloss); k.ball(0, 0.58, 0, 0.08, 0.08, 0.08, 10, 8); }, (m) => { m.rotation.x = -0.6 + R.U2.uEvent.value * 1.3; });
    R.glow(0, 2.0, 0.2, cols[1], 1.5, 0.15);
  });
}
