import * as THREE from 'three';
import { shader, QUALITY } from '../../shared.js';
import { FIELD_GLSL } from '../../field.js';
import { rng, lerp, smooth, fbm } from '../../../core.js';
import { toon } from '../../shared.js';
import { WATER_Y, RIVER, wx, wz, waterUV } from './layout.js';

function quads(n, fill) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  for (const [name, size] of [['aA', 4], ['aB', 4]]) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(n * size), size));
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

/** Blossom petals carried across the arena on the wind and rafts of petals riding the current. */
export function buildPetals(F) {
  const R = rng(808), group = new THREE.Group(); group.name = 'river-petals'; group.userData.noReflect = true;
  const uC = { value: new THREE.Vector3() };
  const air = new THREE.Mesh(quads(Math.round(260 * QUALITY.k), (i, a, b) => { a.set([R(), R(), R(), R()]); b.set([R(), R(), R(), R()]); }), shader({
    uniforms: { ...F.uniforms, uC }, side: THREE.DoubleSide,
    vertexShader: FIELD_GLSL + /* glsl */`
      attribute vec4 aA; attribute vec4 aB; uniform vec3 uC; varying vec2 vQ; varying vec3 vCol;
      void main(){
        vQ = position.xy;
        float S = 44., life = 10. + aA.w * 8., tt = uTime / life + aB.x * 20., t = fract(tt), cyc = floor(tt);
        vec2 seed = vec2(hdHash(vec2(cyc, aA.x * 97.)), hdHash(vec2(aA.y * 71., cyc)));
        vec2 p = seed * 400. + uWind.xy * (uTime * 1.6 + t * 6.);
        p = uC.xz + mod(p - uC.xz + S * .5, S) - S * .5;
        float ph = aB.y * 40.;
        p += vec2(sin(uTime * 1.2 + ph), cos(uTime * .9 + ph)) * .7;
        float gy = max(fieldH(p), uWaterY);
        vec3 c = vec3(p.x, gy + mix(5. + aA.z * 5., .1, t) + sin(uTime * 2. + ph) * .15, p.y);
        float a1 = uTime * (1.2 + aB.z * 2.5) + ph, a2 = uTime * (1. + aB.w * 2.) + ph * 1.7;
        vec3 ax = normalize(vec3(cos(a1), sin(a2) * .8, sin(a1)));
        vec3 ay = normalize(cross(ax, vec3(sin(a2), cos(a2 * .7) + 1.3, cos(a1))));
        float d = length(cameraPosition - c);
        float vis = smoothstep(0., .08, t) * (1. - smoothstep(.92, 1., t)) * smoothstep(2., 4., d) * (1. - smoothstep(16., 22., length(p - uC.xz)));
        float sz = (.05 + aB.z * .035) * vis;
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

  // Petals on the water travel along short straight runs of the current.
  const runs = [];
  for (let i = 4; i < 48; i += 2) {
    const A = RIVER[i], B = RIVER[i + 4], dx = wx(B.u, B.v) - wx(A.u, A.v), dz = wz(B.u, B.v) - wz(A.u, A.v), l = Math.hypot(dx, dz);
    runs.push({ A, dx: dx / l, dz: dz / l, l });
  }
  const clusters = [];
  const nc = Math.round(46 * QUALITY.k);
  for (let i = 0; i < nc; i++) {
    const r = runs[Math.floor(R() * runs.length)], off = (R() < 0.5 ? -1 : 1) * r.A.w * lerp(0.25, 0.7, R());
    clusters.push({ x: wx(r.A.u, r.A.v) - r.dz * off, z: wz(r.A.u, r.A.v) + r.dx * off, r, ph: R(), sp: 0.8 + R() * 1.6 });
  }
  const per = 14;
  const raft = new THREE.Mesh(quads(nc * per, (i, a, b) => {
    const c = clusters[Math.floor(i / per)], al = (R() - 0.5) * 5 * c.sp, ac = (R() - 0.5) * 1.6 * c.sp;
    a.set([c.x + c.r.dx * al - c.r.dz * ac, c.z + c.r.dz * al + c.r.dx * ac, c.r.dx * c.r.l, c.r.dz * c.r.l]);
    b.set([c.ph + R() * 0.05, R(), R(), R()]);
  }), shader({
    side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      attribute vec4 aA; attribute vec4 aB; varying vec2 vQ; varying vec3 vCol;
      void main(){
        vQ = position.xy;
        float t = fract(uTime * 1.5 / max(length(aA.zw), 1.) + aB.x);
        vec2 p = aA.xy + aA.zw * t + vec2(sin(uTime + aB.y * 30.), cos(uTime * .8 + aB.z * 30.)) * .15;
        float an = aB.y * 6.283 + uTime * .3; mat2 m = mat2(cos(an), sin(an), -sin(an), cos(an));
        float sz = (.09 + aB.z * .07) * smoothstep(0., .15, t) * (1. - smoothstep(.85, 1., t));
        vec2 o = m * position.xy * vec2(1., 1.3) * sz;
        vec3 w = vec3(p.x + o.x, ${(WATER_Y + 0.06).toFixed(2)}, p.y + o.y);
        vec3 alb = mix(vec3(1., .55, .7), vec3(1., .85, .9), aB.w);
        vCol = hdDim(hdFog(alb * (uAmbSky + uSunCol * .8), w));
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
      }`,
    fragmentShader: PETAL,
  }));
  raft.frustumCulled = false; raft.renderOrder = 1; group.add(raft);
  const f = new THREE.Vector3();
  return { object: group, update(dt, t, cam) { if (!cam) return; cam.getWorldDirection(f); uC.value.set(cam.position.x + f.x * 12, 0, cam.position.z + f.z * 12); } };
}

/** Rolling land that carries the edge of the terrain out to the horizon. */
export function buildSkirt(F) {
  const ring = [], M = 64, x0 = F.x0, z0 = F.z0, x1 = x0 + F.w, z1 = z0 + F.d, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  for (let i = 0; i < M; i++) ring.push([lerp(x0, x1, i / M), z0]);
  for (let i = 0; i < M; i++) ring.push([x1, lerp(z0, z1, i / M)]);
  for (let i = 0; i < M; i++) ring.push([lerp(x1, x0, i / M), z1]);
  for (let i = 0; i < M; i++) ring.push([x0, lerp(z1, z0, i / M)]);
  ring.push(ring[0]);
  const rows = [-1, 15, 45, 100, 200, 420], pos = [], col = [], idx = [], c = new THREE.Color(), g1 = new THREE.Color(0x4f8a3a), g2 = new THREE.Color(0x3c7040);
  for (const [x, z] of ring) {
    const h0 = Math.max(F.height(x, z), 0.5), dx = (x - cx) / (F.w / 2), dz = (z - cz) / (F.d / 2);
    rows.forEach((r, j) => {
      const X = x + dx * r, Z = z + dz * r, n = fbm(X * 0.008 + 4, Z * 0.008, 3);
      const far = lerp(8 + n * 40, -2, smooth(150, 420, r));
      pos.push(X, j ? lerp(h0, far, smooth(0, 120, r)) : h0 - 0.4, Z);
      c.copy(g1).lerp(g2, fbm(X * 0.03, Z * 0.03, 2)); col.push(c.r, c.g, c.b);
    });
  }
  const n = rows.length;
  for (let i = 0; i < ring.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + n; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, toon({ vertexColors: true, side: THREE.DoubleSide, soft: 0.4 })); m.userData.noReflect = true; m.name = 'river-skirt';
  return m;
}
