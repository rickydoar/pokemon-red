import * as THREE from 'three';
import { rng } from '../../../../core.js';
import { shader } from '../../../../hd/shared.js';
import { FIELD_GLSL } from '../../../../hd/field.js';
import { leaf } from '../../../../hd/town/parts.js';
import { F, has } from '../layout/common.js';
import { AT } from '../layout/city.js';
import { showWhen } from './common.js';
import { FX, CFX, TAU, HP, qn, curve, mix, solo } from './city-kit.js';

// Ambient life, glows and the collectible blooms and coins.

const QUAD = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0];
function instanced(attrs, n, pos = QUAD, idx = [0, 1, 2, 0, 2, 3]) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  for (const [k, [a, s]] of Object.entries(attrs)) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(a), s));
  g.instanceCount = n; return g;
}
const fxMesh = (g, m, name, order = 6) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; o.name = name; o.userData.noReflect = true; return o; };
const BILL = 'vec3 bbR = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), bbU = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);';

/** Petals drifting on the breeze around the camera. */
function petals(X) {
  const R = rng(31), n = qn(260, 60), a = [];
  for (let i = 0; i < n * 4; i++) a.push(R());
  const uC = { value: new THREE.Vector3() };
  const m = fxMesh(instanced({ aS: [a, 4] }, n), shader({
    uniforms: { ...X.F.uniforms, uC }, side: THREE.DoubleSide, transparent: true, depthWrite: false,
    vertexShader: FIELD_GLSL + `attribute vec4 aS; uniform vec3 uC; varying vec2 vQ; varying vec3 vC; varying float vA;
      void main(){
        float life = 8. + aS.x*6., tt = uTime/life + aS.y*10., t = fract(tt), cyc = floor(tt);
        vec2 h = vec2(hdHash(vec2(cyc, aS.z*91.)), hdHash(vec2(aS.w*57., cyc)));
        float S = 36.;
        vec2 w = h*400. + uWind.xy*uTime*(1.2 + aS.x);
        vec2 xz = uC.xz + mod(w - uC.xz + S*.5, S) - S*.5;
        float ph = aS.z*40.;
        xz += vec2(sin(uTime*1.3 + ph), cos(uTime*1.1 + ph*1.3))*.6;
        float gy = max(fieldH(xz), uWaterY);
        vec3 p = vec3(xz.x, gy + mix(5. + aS.w*3., .15, t) + sin(uTime*2. + ph)*.15, xz.y);
        float a1 = uTime*(1.5 + aS.x*2.) + ph, a2 = uTime*(1. + aS.w*2.) + ph*2.;
        vec3 ax = normalize(vec3(cos(a1), sin(a2)*.8, sin(a1))), ay = normalize(cross(ax, vec3(sin(a2), cos(a2*.7) + 1.2, cos(a1))));
        float sz = .06 + aS.x*.04;
        vec3 q = p + (ax*position.x + ay*position.y*1.3)*sz;
        float d = length(cameraPosition - q);
        vec3 alb = aS.w < .6 ? mix(vec3(1., .5, .68), vec3(1., .75, .85), aS.x) : aS.w < .85 ? vec3(1., .95, .92) : vec3(.75, .6, 1.);
        vC = hdDim(hdFog(alb*(uAmbSky + uSunCol*(.6 + .4*abs(dot(cross(ax, ay), uSunDir)))), q));
        // fewer petals out on the routes
        float city = 1. - smoothstep(40., 70., p.x)*.6;
        vA = step(aS.y, city)*smoothstep(0., .1, t)*(1. - smoothstep(.85, 1., t))*smoothstep(1., 2.5, d)*(1. - smoothstep(12., 18., length(xz - uC.xz)));
        vQ = position.xy;
        gl_Position = vA < .01 ? vec4(2., 2., 2., 1.) : projectionMatrix*viewMatrix*vec4(q, 1.);
      }`,
    fragmentShader: `varying vec2 vQ; varying vec3 vC; varying float vA;
      void main(){ float wd = .85*sqrt(max(1. - vQ.y*vQ.y, 0.))*(.75 + .35*vQ.y);
        float a = (1. - smoothstep(wd - .15, wd, abs(vQ.x)))*smoothstep(0., .25, length(vQ - vec2(0., 1.05)))*vA;
        if (a < .02) discard; gl_FragColor = vec4(vC*(.9 + .15*vQ.x), a); }`,
  }), 'celadon-petals', 5);
  const f = new THREE.Vector3();
  X.ctx.part({ object: m, update: (dt, t, cam) => { if (!cam) return; cam.getWorldDirection(f); uC.value.set(cam.position.x + f.x * 10, 0, cam.position.z + f.z * 10); } });
}

/** Butterflies that keep to the gardens. */
function butterflies(X) {
  const R = rng(57), A = [], S = [];
  for (const [x, z, r] of X.life) for (let i = 0; i < qn(r * 0.6, 2); i++) {
    const a = R() * TAU, d = Math.sqrt(R()) * r, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
    A.push(px, Math.max(X.h(px, pz), X.ctx.WATER_Y) + 0.8 + R() * 1.2, pz, 0.16 + R() * 0.07); S.push(R(), R(), R(), R());
  }
  const pos = [0, 0, -1, 1, 0, -1, 1, 0, 1, 0, 0, 1, 0, 0, -1, -1, 0, -1, -1, 0, 1, 0, 0, 1];
  X.ctx.part({ object: fxMesh(instanced({ aA: [A, 4], aS: [S, 4] }, A.length / 4, pos, [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]), shader({
    side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aA; attribute vec4 aS; varying vec2 vQ; varying vec3 vC;
      vec2 path(float t, float s){ return vec2(sin(t*.31 + s*20.)*3. + sin(t*.83 + s*7.)*.8, cos(t*.27 + s*13.)*3. + sin(t*.71 + s*3.)*.8); }
      void main(){
        float s = aS.z, t = uTime*(.8 + aS.w*.5);
        vec2 o = path(t, s), f = normalize(path(t + .15, s) - o + 1e-4);
        vec3 c = aA.xyz + vec3(o.x, sin(t*1.7 + s*9.)*.3 + sin(t*5. + s)*.04, o.y);
        float d = length(cameraPosition - c);
        float glide = smoothstep(.6, .9, sin(t*.9 + s*30.));
        float flap = mix(sin(uTime*18. + s*40.)*.7 + .45, .35 + sin(uTime*4.)*.1, glide);
        vec3 up = normalize(mix(vec3(0., 1., 0.), normalize(cameraPosition - c), .55));
        vec3 fw = normalize(vec3(f.x, 0., f.y) - up*dot(vec3(f.x, 0., f.y), up) + 1e-4), rt = normalize(cross(up, fw));
        float sz = aA.w*(1. - smoothstep(40., 55., d));
        vec3 w = c + (rt*sign(position.x)*cos(flap) + up*sin(flap))*abs(position.x)*sz + fw*position.z*sz;
        vQ = vec2(abs(position.x), position.z);
        float k = aS.x;
        vec3 alb = k < .25 ? vec3(1., .95, .85) : k < .45 ? vec3(1., .75, .15) : k < .65 ? vec3(.3, .65, 1.) : k < .82 ? vec3(1., .45, .7) : vec3(.4, .95, .7);
        vC = hdDim(hdFog(alb*(uAmbSky + uSunCol*.85)*(.8 + .2*cos(flap)), w));
        gl_Position = projectionMatrix*viewMatrix*vec4(w, 1.);
      }`,
    fragmentShader: `varying vec2 vQ; varying vec3 vC;
      void main(){ vec2 a = (vQ - vec2(.5, .3))/vec2(.52, .5); a.y -= a.x*.35; vec2 b = (vQ - vec2(.36, -.42))/vec2(.36, .4);
        float d = min(length(a), length(b));
        if (d > 1. && !(vQ.x < .05 && abs(vQ.y) < .6)) discard;
        vec3 c = mix(vC*mix(1.1, .75, vQ.x), vC*.25, smoothstep(.72, .85, d)*.7);
        gl_FragColor = vec4(vQ.x < .06 ? vec3(.05) : c, 1.); }`,
  }), 'celadon-butterflies', 0) });
}

// Glows: kind 0 halo, 1 rising motes, 2 twinkling star, 3 drifting fireflies.
let glowMat;
function glowMaterial() {
  return (glowMat ||= shader({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec4 aA; attribute vec4 aB; attribute vec3 aC; varying vec2 vQ; varying vec3 vC; varying float vK;
      void main(){
        ${BILL}
        float kind = aB.x, s = aB.y, r = aA.w, I = aB.w; vec3 c = (modelMatrix*vec4(aA.xyz, 1.)).xyz;
        if (kind < .5) { r *= 1. + .08*sin(uTime*2. + s*9.); I *= .85 + .15*sin(uTime*2.4 + s*6.); }
        else if (kind < 1.5) { float k = fract(uTime*(.25 + s*.2) + s*7.); float a = s*40. + k*3.; c += vec3(cos(a), 0., sin(a))*aB.z*(.4 + .6*fract(s*13.)) + vec3(0., k*1.8, 0.); I *= sin(k*3.14159); }
        else if (kind < 2.5) { float k = pow(max(sin(uTime*(1.6 + s) + s*30.), 0.), 6.); r *= .3 + k; I *= k; }
        else { float t = uTime*.3 + s*50.; c += vec3(sin(t + s*9.), sin(t*1.3 + s*5.)*.4, cos(t*.8 + s*3.))*aB.z; I *= .3 + .7*pow(.5 + .5*sin(uTime*1.5 + s*40.), 2.); }
        float d = length(cameraPosition - c);
        I *= (1. - smoothstep(45., 70., d))*(1. - uDim);
        r = max(r, d*.004);
        vQ = position.xy; vC = aC*I; vK = kind;
        gl_Position = projectionMatrix*viewMatrix*vec4(c + (bbR*position.x + bbU*position.y)*r, 1.);
      }`,
    fragmentShader: `varying vec2 vQ; varying vec3 vC; varying float vK;
      void main(){ float r = max(1. - length(vQ), 0.), a = r*r*r + r*r*.2;
        if (vK > 1.5 && vK < 2.5) { vec2 q = abs(vQ); a = max(max(0., 1. - q.x*9. - q.y), max(0., 1. - q.y*9. - q.x)) + r*r*r; }
        gl_FragColor = vec4(vC*a, 1.); }`,
  }));
}
class Glows {
  constructor() { this.A = []; this.B = []; this.C = []; this.R = rng(9); }
  add(kind, x, y, z, r, col, I = 1, spread = 0) { const c = new THREE.Color(col); this.A.push(x, y, z, r); this.B.push(kind, this.R(), spread, I); this.C.push(c.r, c.g, c.b); return this; }
  build() { return fxMesh(instanced({ aA: [this.A, 4], aB: [this.B, 4], aC: [this.C, 3] }, this.A.length / 4), glowMaterial(), 'celadon-glow', 7); }
}

// ---------------- rare blooms ----------------
const BLOOM = [
  { col: 0xb8c8ff, core: 0xe8f0ff, glow: 0x8aa8ff }, // Moonpetal
  { col: 0xffc030, core: 0xfff0a0, glow: 0xffb020 }, // Sunbell
  { col: 0x50a8ff, core: 0xc0f0ff, glow: 0x40b0ff }, // Dewdrop Lily
];

function blade(K, len, wid, out, up) {
  K.grid(2, 4, (u, v) => {
    const w = wid * Math.sin(Math.PI * Math.min(0.97, 0.1 + v * 0.9)) * (u * 2 - 1);
    return [w, up * len * (v - 0.35 * v * v) + Math.abs(w) * 0.4, out * len * v, 0.7 + v * 0.4];
  }, { two: true });
}

function bloomModel(K, i) {
  const B = BLOOM[i];
  for (let k = 0; k < 7; k++) leaf(K, 0, 0.02, 0, (k / 7) * TAU, 0.55, 0.2, 0.7, 0.6, 0x3f8a58);
  const stemC = 0x4a9a60;
  if (i === 0) {
    // one wide silver flower on a tall stem, with two buds
    K.mat(stemC); K.tube(curve([[0, 0, 0], [0.05, 0.5, 0], [0, 1.05, 0.05]], 6), 0.03, 5);
    K.push(0, 1.05, 0.05, 0, 0.2);
    for (let k = 0; k < 8; k++) { K.push(0, 0, 0, (k / 8) * TAU); K.mat(B.col, 'plain', CFX.lamp); blade(K, 0.5, 0.14, 0.9, 0.8); K.pop(); }
    for (let k = 0; k < 6; k++) { K.push(0, 0.02, 0, (k / 6) * TAU + 0.3); K.mat(B.core, 'plain', CFX.pulse); blade(K, 0.28, 0.08, 0.8, 0.8); K.pop(); }
    K.mat(0xfff0b0, 'plain', FX.glow); K.ball(0, 0.08, 0, 0.07, 0.07, 0.07, 8, 6);
    K.pop();
    for (const s of [-1, 1]) { K.mat(stemC); K.tube(curve([[0, 0, 0], [s * 0.2, 0.4, 0.1], [s * 0.3, 0.7, 0.1]], 4), 0.02, 4); K.mat(B.col, 'plain', CFX.lamp); K.ball(s * 0.3, 0.78, 0.1, 0.07, 0.12, 0.07, 8, 5); }
  } else if (i === 1) {
    // an arching stem hung with golden bells
    for (const [ry, h] of [[0, 1.3], [2.4, 1.0]]) {
      K.push(0, 0, 0, ry);
      const pts = curve([[0, 0, 0], [0, h * 0.6, 0], [0.2, h, 0], [0.7, h * 0.98, 0], [1.0, h * 0.8, 0]], 10);
      K.mat(stemC); K.tube(pts, (t) => 0.035 - t * 0.02, 5);
      for (const k of [6, 8, 10]) {
        const [x, y, z] = pts[k], s = 1.45 - (k - 6) * 0.08;
        K.mat(B.col, 'plain', CFX.lamp);
        K.lathe(x, y - 0.3 * s, z, [[0.16 * s, 0], [0.11 * s, 0.06 * s], [0.1 * s, 0.18 * s], [0.05 * s, 0.26 * s], [0, 0.28 * s]], 10);
        K.lathe(x, y - 0.3 * s, z, [[0, 0.2 * s], [0.15 * s, 0]], 10);
        K.mat(B.core, 'plain', FX.glow); K.ball(x, y - 0.3 * s, z, 0.04, 0.04, 0.04, 6, 4);
      }
      K.pop();
    }
  } else {
    // three upturned lilies beaded with dew
    for (const [a, h, d] of [[0, 1.15, 0], [2, 0.85, 0.3], [4.2, 0.7, 0.32]]) {
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      K.mat(stemC); K.tube(curve([[0, 0, 0], [x * 0.5, h * 0.5, z * 0.5], [x, h, z]], 5), 0.025, 5);
      K.push(x, h, z, -a + HP, d ? 0.5 : 0.15);
      for (let k = 0; k < 6; k++) { K.push(0, 0, 0, (k / 6) * TAU); K.mat(k % 2 ? B.col : mix(B.col, B.core, 0.4), 'plain', CFX.lamp); blade(K, 0.36, 0.09, 0.8, 0.9); K.pop(); }
      K.mat(B.core, 'plain', FX.glow);
      for (let k = 0; k < 4; k++) K.ball(Math.cos(k * 1.6) * 0.08, 0.22, Math.sin(k * 1.6) * 0.08, 0.03, 0.03, 0.03, 6, 4);
      K.pop();
    }
  }
}

function coinModel(K) {
  const coin = (x, y, z, rx = 0, rz = 0) => {
    K.push(x, y, z, K.R() * 6, rx, rz);
    K.mat(K.vary(0xf0b830, 0.08), 'plain', FX.gloss); K.cyl(0, 0, 0, 0.11, 0.11, 0.03, 12, { b: 0, bottom: true });
    K.mat(0xffe080, 'plain', CFX.lamp); K.cyl(0, 0.03, 0, 0.06, 0.06, 0.006, 8, { b: 0 });
    K.pop();
  };
  for (const [x, z, n] of [[0, 0, 6], [0.2, 0.1, 4], [-0.12, 0.2, 3], [0.05, -0.2, 2]]) for (let i = 0; i < n; i++) coin(x + K.rnd(-0.015, 0.015), 0.03 + i * 0.032, z + K.rnd(-0.015, 0.015));
  for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.3, d = K.rnd(0.35, 0.6); coin(Math.cos(a) * d, 0.04, Math.sin(a) * d, K.rnd(-0.15, 0.15)); }
  coin(0.3, 0.12, -0.1, 1.2);
}

/** One-shot burst of motes for story events. */
function bursts(X) {
  const n = 48, g = instanced({ aS: [Array.from({ length: n * 4 }, Math.random), 4] }, n);
  const u = { uO: { value: new THREE.Vector3() }, uT: { value: 9 }, uCol: { value: new THREE.Color() }, uR: { value: 1 } };
  const m = fxMesh(g, shader({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec4 aS; uniform vec3 uO; uniform float uT; uniform float uR; varying vec2 vQ; varying float vA;
      void main(){ ${BILL}
        float a = aS.x*6.283 + uT*2., k = clamp(uT/1.6, 0., 1.), e = 1. - (1. - k)*(1. - k);
        vec3 c = uO + vec3(cos(a), 0., sin(a))*(.2 + aS.y*1.4)*e*uR + vec3(0., (aS.z*2.2 - .3)*e + .3, 0.);
        vQ = position.xy; vA = (1. - k)*step(uT, 1.6);
        gl_Position = projectionMatrix*viewMatrix*vec4(c + (bbR*position.x + bbU*position.y)*(.08 + aS.w*.1), 1.); }`,
    fragmentShader: `uniform vec3 uCol; varying vec2 vQ; varying float vA; void main(){ float r = max(1. - length(vQ), 0.); gl_FragColor = vec4(uCol*r*r*2.5*vA, 1.); }`,
  }), 'celadon-burst', 8);
  m.visible = false;
  X.ctx.part({ object: m, update: (dt) => { if (!m.visible) return; u.uT.value += dt; if (u.uT.value > 1.6) m.visible = false; } });
  return (x, y, z, col, r = 1) => { u.uO.value.set(x, y, z); u.uCol.value.set(col); u.uR.value = r; u.uT.value = 0; m.visible = true; };
}

export function buildFx(X) {
  petals(X);
  butterflies(X);
  const G = new Glows();
  for (const [x, y, z, r, c] of X.glows) G.add(0, x, y, z, r, c, 0.45);
  const [tx, tz] = X.D.trails.find((t) => t.id === 'cel_shrine').goal;
  for (let i = 0; i < qn(40, 12); i++) { const a = G.R() * TAU, d = G.R() * 8; G.add(3, tx + Math.cos(a) * d, X.h(tx, tz) + 0.6 + G.R() * 2.5, tz + Math.sin(a) * d, 0.09, i % 2 ? 0xa8d0ff : 0xd0ffa0, 1.6, 1.2); }
  X.ctx.part({ object: G.build() });

  const near = (x, z) => !X.cam || Math.hypot(X.cam.x - x, X.cam.z - z) < 80;
  const spinners = [];
  AT.blooms.forEach(([x, z], i) => {
    const g = new THREE.Group(), m = solo((K) => bloomModel(K, i), 11 + i, { cast: false });
    m.scale.setScalar(i === 1 ? 1.1 : 1.5); g.add(m);
    const L = new Glows().add(0, 0, 1.4, 0, 1.6, BLOOM[i].glow, 0.6).add(0, 0, 0.3, 0, 1.0, BLOOM[i].glow, 0.25);
    for (let k = 0; k < 12; k++) L.add(1, 0, 0.3, 0, 0.07, BLOOM[i].glow, 2, 0.6);
    for (let k = 0; k < 3; k++) L.add(2, Math.cos(k * 2) * 0.4, 1.1 + k * 0.2, Math.sin(k * 2) * 0.4, 0.25, 0xffffff, 1.5);
    g.add(L.build());
    g.position.set(x, X.h(x, z), z); g.name = 'celadon-bloom';
    showWhen(X.ctx, g, () => !has(F.bloom + i) && near(x, z));
    spinners.push(m);
    // a ring of pebbles marks the spot even after picking
    X.plant('pebbles', x, z, 1.1); X.mow(x, z, 1.2, 0.3);
  });
  AT.coins.forEach(([x, z], i) => {
    const g = new THREE.Group(), m = solo(coinModel, 21 + i, { cast: false }); m.scale.setScalar(1.3); g.add(m);
    const L = new Glows().add(0, 0, 0.2, 0, 0.6, 0xffc040, 0.3);
    for (let k = 0; k < 4; k++) L.add(2, Math.cos(k * 1.7) * 0.25, 0.15 + k * 0.06, Math.sin(k * 1.7) * 0.25, 0.3, 0xfff0b0, 2);
    g.add(L.build());
    g.position.set(x, X.h(x, z), z); g.name = 'celadon-coins';
    showWhen(X.ctx, g, () => !has(F.coin + 'c' + i) && near(x, z));
    X.mow(x, z, 1.4, 0);
  });
  X.ctx.part({ object: new THREE.Group(), update: (dt, t, cam) => { if (cam) X.cam = cam.position; spinners.forEach((m, i) => { m.rotation.y = i * 2 + Math.sin(t * 0.5 + i) * 0.6; }); } });

  const burst = bursts(X);
  X.A.onEvent = (name, arg) => {
    if (name === 'bloom' && AT.blooms[arg]) { const [x, z] = AT.blooms[arg]; burst(x, X.h(x, z) + 0.6, z, BLOOM[arg].glow); }
    else if (name === 'quest') { const [x, z] = AT.perfumer; burst(x, X.h(x, z) + 1, z - 1.5, 0xff80c0, 2.5); }
  };
}
