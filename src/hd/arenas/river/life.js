import * as THREE from 'three';
import { shader, toon, QUALITY } from '../../shared.js';
import { FIELD_GLSL } from '../../field.js';
import { rng, lerp, smooth, fbm } from '../../../core.js';
import { WATER_Y, waterDist } from './layout.js';
import { riverPoint, RIVER_LEN } from './current.js';

function quads(n, fill) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  for (const name of ['aA', 'aB']) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4));
  for (let i = 0; i < n; i++) fill(i, g.attributes.aA.array.subarray(i * 4, i * 4 + 4), g.attributes.aB.array.subarray(i * 4, i * 4 + 4));
  g.instanceCount = n; return g;
}

const PETAL = /* glsl */`
varying vec2 vQ; varying vec3 vCol;
void main(){
  // notched teardrop
  vec2 q = vQ; float w = .75 * sqrt(max(0., 1. - q.y * q.y)) * (.75 + .25 * q.y);
  if (abs(q.x) > w || (q.y > .6 && abs(q.x) < (q.y - .6) * .8)) discard;
  gl_FragColor = vec4(vCol * (.85 + .25 * (q.y * .5 + .5)), 1.);
}`;

// The stretch of river that drifting things ride along.
const S0 = 60, S1 = Math.min(RIVER_LEN - 10, 230);
function courseTex() {
  const N = 128, d = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) { const p = riverPoint(lerp(S0, S1, i / (N - 1))); d.set([p.x, p.z, p.dx, p.dz], i * 4); }
  const t = new THREE.DataTexture(d, N, 1, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true;
  return t;
}
const COURSE = /* glsl */`
uniform sampler2D uCourse;
vec4 course(float t){ float f = clamp(t, 0., 1.) * 127.; int i = min(int(f), 126); return mix(texelFetch(uCourse, ivec2(i, 0), 0), texelFetch(uCourse, ivec2(i + 1, 0), 0), f - float(i)); }
vec2 onRiver(float t, float c){ vec4 k = course(t); vec2 d = normalize(k.zw + 1e-5); return k.xy + vec2(-d.y, d.x) * c; }
const float CLEN = ${(S1 - S0).toFixed(1)};
`;

/** Blossom petals carried across the arena on the wind and rafts of petals riding the current. */
export function buildPetals(F) {
  const R = rng(808), group = new THREE.Group(); group.name = 'river-petals'; group.userData.noReflect = true;
  const uC = { value: new THREE.Vector3() }, uCourse = { value: courseTex() };
  const air = new THREE.Mesh(quads(Math.round(300 * QUALITY.k), (i, a, b) => { a.set([R(), R(), R(), R()]); b.set([R(), R(), R(), R()]); }), shader({
    uniforms: { ...F.uniforms, uC }, side: THREE.DoubleSide,
    vertexShader: FIELD_GLSL + /* glsl */`
      attribute vec4 aA; attribute vec4 aB; uniform vec3 uC; varying vec2 vQ; varying vec3 vCol;
      void main(){
        vQ = position.xy;
        float S = 44., life = 10. + aA.w * 8., tt = uTime / life + aB.x * 20., t = fract(tt), cyc = mod(floor(tt), 97.);
        vec2 seed = vec2(hdHash(vec2(cyc, aA.x * 97.)), hdHash(vec2(aA.y * 71., cyc)));
        vec2 p = seed * 400. + uWind.xy * (uTime * 1.6 + t * 6.);
        p = uC.xz + mod(p - uC.xz + S * .5, S) - S * .5;
        float ph = aB.y * 40.;
        p += vec2(sin(uTime * 1.2 + ph), cos(uTime * .9 + ph)) * .7;
        float gy = max(fieldH(p), uWaterY);
        vec3 c = vec3(p.x, gy + mix(5. + aA.z * 5., .1, t) + sin(uTime * 2. + ph) * .15, p.y);
        // shockwaves from attacks throw the petals outward
        if (uWave.w > 0.) { vec2 o = c.xz - uWave.xz; float l = length(o) + 1e-3; float k = 1. - smoothstep(0., 4., abs(l - uWave.w)); c.xz += o / l * k * 1.5; c.y += k; }
        float a1 = uTime * (1.2 + aB.z * 2.5) + ph, a2 = uTime * (1. + aB.w * 2.) + ph * 1.7;
        vec3 ax = normalize(vec3(cos(a1), sin(a2) * .8, sin(a1)));
        vec3 ay = normalize(cross(ax, vec3(sin(a2), cos(a2 * .7) + 1.3, cos(a1))));
        float d = length(cameraPosition - c);
        float vis = smoothstep(0., .08, t) * (1. - smoothstep(.92, 1., t)) * smoothstep(2.5, 5., d) * (1. - smoothstep(16., 22., length(p - uC.xz)));
        float sz = (.045 + aB.z * .035) * vis;
        vec3 w = c + (ax * position.x + ay * position.y * 1.3) * sz;
        vec3 n = cross(ax, ay);
        vec3 alb = mix(vec3(1., .5, .66), vec3(1., .82, .88), aA.z);
        float back = pow(max(dot(normalize(cameraPosition - w), -uSunDir), 0.), 3.);
        vCol = hdDim(hdFog(alb * (uAmbSky + uSunCol * (.5 + .4 * abs(dot(n, uSunDir)) + back * .5)), w));
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
      }`,
    fragmentShader: PETAL,
  }));
  air.frustumCulled = false; group.add(air);

  const nc = Math.round(40 * QUALITY.k), per = 16;
  const clusters = Array.from({ length: nc }, () => ({ ph: R(), c: (R() < 0.5 ? -1 : 1) * lerp(2, 9, R()), sp: 0.8 + R() * 1.4 }));
  const raft = new THREE.Mesh(quads(nc * per, (i, a, b) => {
    const c = clusters[Math.floor(i / per)];
    a.set([c.ph, c.c + (R() - 0.5) * 1.8 * c.sp, (R() - 0.5) * 7 * c.sp, R()]);
    b.set([R(), R(), R(), R()]);
  }), shader({
    uniforms: { ...F.uniforms, uCourse }, side: THREE.DoubleSide,
    vertexShader: FIELD_GLSL + COURSE + /* glsl */`
      attribute vec4 aA; attribute vec4 aB; varying vec2 vQ; varying vec3 vCol;
      void main(){
        vQ = position.xy;
        float t = fract(aA.x + (uTime * 2.2 + aA.z) / CLEN);
        vec2 p = onRiver(t, aA.y + sin(t * 30. + aA.x * 20.) * 1.2) + vec2(sin(uTime + aB.y * 30.), cos(uTime * .8 + aB.z * 30.)) * .15;
        float an = aB.y * 6.283 + uTime * .3; mat2 m = mat2(cos(an), sin(an), -sin(an), cos(an));
        float sz = (.1 + aB.z * .08) * smoothstep(0., .06, t) * (1. - smoothstep(.94, 1., t)) * step(fieldH(p), uWaterY - .2);
        vec2 o = m * position.xy * vec2(1., 1.3) * sz;
        vec3 w = vec3(p.x + o.x, ${(WATER_Y + 0.07).toFixed(2)}, p.y + o.y);
        vec3 alb = mix(vec3(1., .55, .7), vec3(1., .85, .9), aB.w);
        vCol = hdDim(hdFog(alb * (uAmbSky + uSunCol * .8), w));
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
      }`,
    fragmentShader: PETAL,
  }));
  raft.frustumCulled = false; raft.renderOrder = 1; group.add(raft);
  group.add(floatingLanterns(R, uCourse));
  const f = new THREE.Vector3();
  return { object: group, update(dt, t, cam) { if (!cam) return; cam.getWorldDirection(f); uC.value.set(cam.position.x + f.x * 12, 0, cam.position.z + f.z * 12); } };
}

// Lotus lanterns set adrift for the festival.
function floatingLanterns(R, uCourse) {
  const pos = [], col = [], idx = [];
  const v = (x, y, z, c) => { pos.push(x, y, z); col.push(...c); return pos.length / 3 - 1; };
  const ring = (n, r0, r1, y0, y1, c0, c1, off) => {
    for (let i = 0; i < n; i++) {
      const a = ((i + off) / n) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), w = 0.16;
      const A = v(ca * r0, y0, sa * r0, c0), B = v(ca * (r0 + r1) * 0.5 - sa * w, (y0 + y1) * 0.5, sa * (r0 + r1) * 0.5 + ca * w, c1);
      const C = v(ca * r1, y1, sa * r1, c1), D = v(ca * (r0 + r1) * 0.5 + sa * w, (y0 + y1) * 0.5, sa * (r0 + r1) * 0.5 - ca * w, c1);
      idx.push(A, B, C, A, C, D);
    }
  };
  ring(8, 0.1, 0.55, 0.02, 0.22, [1, 0.45, 0.6], [1, 0.8, 0.85], 0);
  ring(6, 0.08, 0.3, 0.05, 0.42, [1.6, 0.8, 0.4], [1.3, 0.75, 0.7], 0.5);
  const top = v(0, 0.55, 0, [3, 2, 0.8]), bot = v(0, 0.1, 0, [2.5, 1.4, 0.5]), mid = [0, 1, 2, 3].map((i) => v(Math.cos(i * 1.571) * 0.12, 0.3, Math.sin(i * 1.571) * 0.12, [3, 1.8, 0.6]));
  for (let i = 0; i < 4; i++) idx.push(top, mid[i], mid[(i + 1) % 4], bot, mid[(i + 1) % 4], mid[i]);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  const n = Math.round(26 * Math.min(1.2, QUALITY.k)), a = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) a.set([(i + R() * 0.7) / n, lerp(-8, 8, R()), R() * 6.28, 1.3 + R() * 0.5], i * 4);
  g.setAttribute('aA', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
  const m = new THREE.Mesh(g, shader({
    uniforms: { uCourse }, side: THREE.DoubleSide,
    vertexShader: COURSE + /* glsl */`
      attribute vec4 aA; attribute vec3 color; varying vec3 vCol;
      void main(){
        float t = fract(aA.x + uTime * 1.6 / CLEN);
        vec2 p = onRiver(t, aA.y + sin(t * 20. + aA.z) * 1.);
        float an = aA.z + uTime * .2; mat2 r = mat2(cos(an), sin(an), -sin(an), cos(an));
        float k = aA.w * smoothstep(0., .05, t) * (1. - smoothstep(.95, 1., t));
        vec3 l = position * k; l.xz = r * l.xz;
        vec3 w = vec3(p.x + l.x, ${(WATER_Y + 0.02).toFixed(2)} + l.y + sin(uTime * 1.7 + aA.z) * .04, p.y + l.z);
        vCol = hdDim(hdFog(color.r > 1.5 ? color : color * (uAmbSky + uSunCol * .8), w));
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
      }`,
    fragmentShader: 'varying vec3 vCol; void main(){ gl_FragColor = vec4(vCol, 1.); }',
  }));
  m.frustumCulled = false;
  return m;
}

/** Rolling wooded land that carries the edge of the terrain out to the horizon. */
export function buildSkirt(F) {
  const ring = [], M = 72, x0 = F.x0, z0 = F.z0, x1 = x0 + F.w, z1 = z0 + F.d, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  for (let i = 0; i < M; i++) ring.push([lerp(x0, x1, i / M), z0]);
  for (let i = 0; i < M; i++) ring.push([x1, lerp(z0, z1, i / M)]);
  for (let i = 0; i < M; i++) ring.push([lerp(x1, x0, i / M), z1]);
  for (let i = 0; i < M; i++) ring.push([x0, lerp(z1, z0, i / M)]);
  ring.push(ring[0]);
  const rows = [-1.5, 12, 35, 70, 120, 200, 320, 520], pos = [], col = [], idx = [], c = new THREE.Color(), g1 = new THREE.Color(0x5a9440), g2 = new THREE.Color(0x3a7044);
  for (const [x, z] of ring) {
    const h0 = Math.max(F.height(x, z), WATER_Y - 1), dx = (x - cx) / (F.w / 2), dz = (z - cz) / (F.d / 2);
    rows.forEach((r, j) => {
      const X = x + dx * r, Z = z + dz * r, n = fbm(X * 0.007 + 4, Z * 0.007, 3);
      const valley = r > 0 && r < 200 ? smooth(30, 0, waterDist(X, Z)) : 0;
      const far = lerp(lerp(14 + n * 50, 0, valley), -2, smooth(200, 520, r));
      pos.push(X, j ? lerp(h0, far, smooth(0, 140, r)) : h0 - 0.4, Z);
      c.copy(g1).lerp(g2, smooth(0.35, 0.65, fbm(X * 0.03, Z * 0.03, 2))); col.push(c.r, c.g, c.b);
    });
  }
  const n = rows.length;
  for (let i = 0; i < ring.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + n; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, toon({ vertexColors: true, side: THREE.DoubleSide, soft: 0.4 })); m.userData.noReflect = true; m.name = 'river-skirt';
  return m;
}
