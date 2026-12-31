import * as THREE from 'three';
import { G } from '../state.js';
import { rng, damp, angDiff } from '../core.js';
import { QUALITY, shader } from '../hd/shared.js';
import { AREA, SPOT, LAUNCH, lurking, owed } from './rules.js';

// The corrupted patch of sea off Cinnabar: flickering tiles on the water, a column of rising blocks
// that can be seen from town, and a sparse trail of tiles leading out from the beach.

const VERT = /* glsl */`
attribute vec4 aHome; // xyz, size
attribute vec4 aInfo; // kind, seed, phase, speed
uniform float uK, uCalm;
varying vec3 vCol; varying vec2 vUv; varying float vSeed; varying vec3 vW; varying float vKind;
vec3 pal(float h){
  if (h < .2) return vec3(1.0, .12, .75);
  if (h < .4) return vec3(.1, .85, 1.0);
  if (h < .58) return vec3(.95, .55, .2);
  if (h < .74) return vec3(.45, .25, .85);
  if (h < .88) return vec3(.92, .9, .82);
  return vec3(.08, .06, .14);
}
void main(){
  float kind = aInfo.x, seed = aInfo.y, ph = aInfo.z, sp = aInfo.w;
  float tick = floor(uTime * (3. + sp * 4.) + ph * 10.);
  float h = hdHash(vec2(seed * 91.7, tick)), h2 = hdHash(vec2(tick, seed * 37.1));
  vec3 c = aHome.xyz, s = vec3(aHome.w);
  float on = uK;
  if (kind < .5) { // tiles on the water
    float d = length(c.xz);
    float wave = .5 + .5 * sin(d * 1.1 - uTime * 3.);
    s = vec3(aHome.w, .08 + wave * .22 * step(.7, h), aHome.w);
    s.xz *= step(.18, h) * (.75 + .25 * wave);
    c.x += (h2 - .5) * .5 * step(.8, h);
    c.y += s.y * .5 - .05;
    on *= mix(1., step(d, 4.), uCalm);
  } else if (kind < 1.5) { // rising column
    float H = mix(34., 5., uCalm);
    float k = fract(ph + uTime * (.05 + sp * .05));
    float kq = floor(k * 60.) / 60.;
    float a = seed * 6.283 + kq * 5.;
    float y = kq * H;
    float r = mix(max(aHome.x, 4.2), aHome.x * .7, smoothstep(4., 11., y)) * (1. - kq * .4);
    r = mix(r, aHome.x * .5, uCalm);
    c = vec3(cos(a) * r, y, sin(a) * r);
    s *= mix(mix(.35 * step(.6, seed), 1., smoothstep(3., 8., y)) * (1. + kq * 1.2), .7 * step(.5, seed), uCalm);
    c.x += (h2 - .5) * 1.2 * step(.88, h);
    s *= smoothstep(0., .08, k) * (1. - smoothstep(.7, 1., k));
    if (h > .7) s.x *= 3.;
  } else if (kind < 2.5) { // torn slabs orbiting the creature
    float a = floor((ph + uTime * .04) * 40.) / 40. * 6.283;
    c = vec3(cos(a) * aHome.x, aHome.y + (h2 - .5) * .3, sin(a) * aHome.x);
    s = vec3(aHome.w * (1.5 + h * 2.), .1 + .1 * h2, .12);
    s *= step(.35, h) * (1. - uCalm);
  } else { // trail from the beach
    float pulse = fract(uTime * .45 - ph);
    float lit = 1. - smoothstep(0., .35, pulse);
    s = vec3(aHome.w, .1 + lit * .25, aHome.w) * vec3(.55 + .45 * lit, 1., .55 + .45 * lit);
    c.y += s.y * .5 - .05;
    on *= 1. - uCalm;
  }
  s *= on;
  vec3 p = c + position * s;
  vCol = pal(fract(seed * 7.13 + (h > .85 ? h2 : 0.))) * (.75 + .5 * max(normal.y, 0.) + .2 * normal.x);
  vUv = uv; vSeed = seed + tick * .013; vKind = kind;
  vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const FRAG = /* glsl */`
varying vec3 vCol; varying vec2 vUv; varying float vSeed; varying vec3 vW; varying float vKind;
void main(){
  vec2 q = floor(vUv * 4.);
  float n = hdHash(q + vSeed * 13.);
  vec3 c = vCol * (n > .72 ? 1.35 : n < .2 ? .55 : 1.);
  vec2 e = abs(vUv - .5);
  c += step(.43, max(e.x, e.y)) * .25;
  gl_FragColor = vec4(hdFog(c * 1.25, vW), 1.);
}`;

const GLOW_V = /* glsl */`
varying vec2 vUv; uniform float uMode;
void main(){
  vUv = uv;
  vec4 o = modelMatrix * vec4(0., 0., 0., 1.);
  if (uMode > .5) { // upright beam facing the camera
    vec3 toC = normalize(vec3(cameraPosition.x - o.x, 0., cameraPosition.z - o.z));
    vec3 right = vec3(toC.z, 0., -toC.x);
    o.xyz += right * position.x + vec3(0., position.y, 0.);
  } else o = modelMatrix * vec4(position, 1.);
  gl_Position = projectionMatrix * viewMatrix * o;
}`;
const GLOW_F = /* glsl */`
varying vec2 vUv; uniform float uMode, uK, uCalm;
void main(){
  vec3 c; float a;
  float tick = floor(uTime * 6.);
  if (uMode > .5) {
    float row = floor(vUv.y * 48.);
    float j = (hdHash(vec2(row, tick)) - .5) * .25 * step(.7, hdHash(vec2(row * 1.7, tick)));
    float x = abs(vUv.x - .5 + j) * 2.;
    a = pow(max(0., 1. - x), 2.5) * (1. - smoothstep(.2, 1., vUv.y)) * smoothstep(0., .05, vUv.y);
    a *= .55 + .45 * hdHash(vec2(row, floor(uTime * 4.)));
    c = mix(vec3(.9, .15, 1.), vec3(.15, .8, 1.), step(.5, hdHash(vec2(floor(row / 3.), 3.))));
    a *= .8 * mix(.25, 1., smoothstep(.05, .25, vUv.y)) * (1. - uCalm);
  } else {
    vec2 cell = floor(vUv * 24.);
    vec2 p = (cell + .5) / 24. * 2. - 1.;
    float d = length(p);
    float ring = .5 + .5 * sin(d * 14. - uTime * 3.);
    float n = hdHash(cell + floor(uTime * 3.) * .37);
    a = (1. - smoothstep(.45, 1., d)) * (.35 + .4 * ring) * (.6 + .6 * n);
    c = mix(vec3(.12, .03, .25), mix(vec3(.9, .1, .8), vec3(.1, .8, 1.), step(.5, n)), step(.8, n) * .8);
    a = min(a, .8);
  }
  gl_FragColor = vec4(c, a * uK);
}`;

function blocks(A) {
  const R = rng(404), home = [], info = [], q = Math.max(0.45, Math.min(1, QUALITY.k ?? 1));
  const add = (kind, x, yy, z, s, ph = R()) => { home.push(x, yy, z, s); info.push(kind, R(), ph, R()); };
  const cell = 0.9;
  for (let i = -8; i <= 8; i++) for (let j = -8; j <= 8; j++) {
    const x = i * cell, z = j * cell, d = Math.hypot(x, z);
    if (d > 7.5 || d < 2.4 || R() > (0.55 - d / 16) * q) continue;
    add(0, x, 0, z, cell * 0.92);
  }
  for (let i = 0; i < 150 * q; i++) add(1, 0.4 + R() * 3.4, 0, 0, 0.2 + R() * 0.45);
  for (let i = 0; i < 10 * q; i++) add(2, 3.6 + R() * 1.4, 0.6 + R() * 4, 0, 0.3 + R() * 0.3);
  const dx = LAUNCH.x - SPOT.x, dz = LAUNCH.z - SPOT.z, len = Math.hypot(dx, dz);
  for (let d = 7.5; d < len; d += 1.6) {
    const x = (dx / len) * d, z = (dz / len) * d;
    if (!A.onWater(SPOT.x + x, SPOT.z + z)) continue;
    for (let k = -1; k <= 1; k++) {
      if (k && R() < 0.4) continue;
      add(3, x - (dz / len) * k * 0.8 + (R() - 0.5) * 0.3, 0, z + (dx / len) * k * 0.8, k ? 0.4 : 0.6, 1 - d / len);
    }
  }
  const box = new THREE.BoxGeometry(1, 1, 1), geo = new THREE.InstancedBufferGeometry();
  geo.index = box.index; geo.setAttribute('position', box.attributes.position); geo.setAttribute('normal', box.attributes.normal); geo.setAttribute('uv', box.attributes.uv);
  geo.setAttribute('aHome', new THREE.InstancedBufferAttribute(new Float32Array(home), 4));
  geo.setAttribute('aInfo', new THREE.InstancedBufferAttribute(new Float32Array(info), 4));
  geo.instanceCount = home.length / 4;
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(-6, 14, 0), 34);
  return geo;
}

export function buildMissingnoScene(A, D) {
  if (D.id !== AREA || G.noRender) return;
  const y = (A.field?.waterY ?? -0.9) + 0.08;
  const root = new THREE.Group(); root.name = 'missingno-rift'; root.position.set(SPOT.x, y, SPOT.z);
  const uK = { value: 0 }, uCalm = { value: 0 };
  const glow = (mode, geo, blending) => {
    const m = new THREE.Mesh(geo, shader({ uniforms: { uK, uCalm, uMode: { value: mode } }, vertexShader: GLOW_V, fragmentShader: GLOW_F, transparent: true, depthWrite: false, blending, side: THREE.DoubleSide }));
    m.renderOrder = 2; m.frustumCulled = false; return m;
  };
  const pool = glow(0, new THREE.PlaneGeometry(18, 18).rotateX(-Math.PI / 2), THREE.NormalBlending);
  pool.position.y = 0.06;
  const beam = glow(1, new THREE.PlaneGeometry(9, 44).translate(0, 22, 0), THREE.AdditiveBlending);
  const cubes = new THREE.Mesh(blocks(A), shader({ uniforms: { uK, uCalm }, vertexShader: VERT, fragmentShader: FRAG }));
  root.add(pool, beam, cubes); A.scene.add(root);
  root.visible = false;
  let fresh = true;

  A.updaters.push((dt) => {
    if (G.area !== A || !G.S) return;
    const live = lurking(), left = owed(), want = live || left ? 1 : 0;
    if (want) uCalm.value = left ? 1 : 0;
    uK.value = fresh ? want : damp(uK.value, want, 2.5, dt); fresh = false;
    root.visible = uK.value > 0.02;
    pool.scale.setScalar(left ? 0.6 : 1);
    if (!live) return;
    // turn toward the player from further off than other creatures do
    const n = G.npcs.find((q) => q.id === SPOT.id), P = G.player;
    if (n?.obj && P) {
      const to = Math.atan2(P.x - n.x, P.z - n.z);
      n.obj.rotation.y += angDiff(n.obj.rotation.y, to) * (1 - Math.exp(-3 * dt));
    }
  });
}
