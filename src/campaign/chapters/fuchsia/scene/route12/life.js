import * as THREE from 'three';
import { rng } from '../../../../../core.js';
import { shader } from '../../../../../hd/shared.js';
import { count } from './ctx.js';

// Ambient motion drawn entirely on the GPU: leaping fish and fluttering butterflies.

function instanced(pos, col, A, S) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aC', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aA', new THREE.InstancedBufferAttribute(new Float32Array(A), 4));
  g.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array(S), 4));
  g.instanceCount = A.length / 4;
  return g;
}

/** Fish that arc out of the water now and then, with a splash ring. spots: [[x, z]]. */
export function leapingFish(spots, wy) {
  const R = rng(404), P = [], C = [], A = [], S = [];
  const tri = (a, b, c, k) => { P.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) C.push(k, 0, 0); };
  // body along +Z
  const nose = [0, 0, 0.45], tail = [0, 0, -0.3], ring = [[0, 0.17, 0.1], [0.09, 0, 0.1], [0, -0.15, 0.1], [-0.09, 0, 0.1]];
  for (let i = 0; i < 4; i++) { const a = ring[i], b = ring[(i + 1) % 4], k = i === 0 || i === 3 ? 1 : 0.5; tri(nose, a, b, k); tri(tail, b, a, k); }
  tri([0, 0, -0.25], [0, 0.2, -0.55], [0, -0.2, -0.55], 1);
  tri([0, 0.15, 0.15], [0, 0.3, -0.1], [0, 0.1, -0.12], 1);
  // splash ring, flagged by aC.y
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 6.2832, b = ((i + 1) / 12) * 6.2832, q = (t, r) => [Math.cos(t) * r, 0, Math.sin(t) * r];
    for (const v of [q(a, 0.7), q(a, 1), q(b, 1), q(a, 0.7), q(b, 1), q(b, 0.7)]) { P.push(...v); C.push(0, 1, 0); }
  }
  for (const [x, z] of spots) { A.push(x, wy, z, R() * 6.283); S.push(R(), 5 + R() * 6, 0.9 + R() * 0.6, R()); }
  const m = new THREE.Mesh(instanced(P, C, A, S), shader({
    side: THREE.DoubleSide,
    vertexShader: `attribute vec3 aC; attribute vec4 aA; attribute vec4 aB; varying vec3 vC; varying vec3 vW;
    void main(){
      float tt = uTime / aB.y + aB.x * 10., cyc = floor(tt), t = fract(tt) * aB.y / 1.1;
      float ang = aA.w + hdHash(vec2(cyc, aB.x * 50.)) * 6.283;
      vec3 fw = vec3(cos(ang), 0., sin(ang)), rt = vec3(-fw.z, 0., fw.x);
      float L = 2.6 * aB.z, H = 1.3 * aB.z;
      vec3 w;
      if (aC.y > .5) {
        float k = t < 1. ? t : t - 1.;
        float on = step(0., k) * step(k, .9);
        vec3 c = aA.xyz + fw * (t < 1. ? -.5 : .5) * L;
        w = c + position * (.2 + k * 1.1) * on + vec3(0., .06 - (1. - on) * 5., 0.);
        vC = vec3(.95);
      } else {
        float u = clamp(t, 0., 1.);
        vec3 c = aA.xyz + fw * (u - .5) * L + vec3(0., 4. * H * u * (1. - u) - .25 - step(1., t) * 5., 0.);
        vec3 d = normalize(fw * L + vec3(0., 4. * H * (1. - 2. * u), 0.)), up = cross(rt, d);
        vec3 p = position * aB.z; p.x += sin(uTime * 25. + p.z * 6.) * .04;
        w = c + rt * p.x + up * p.y + d * p.z;
        vec3 back = aB.w < .4 ? vec3(1., .35, .12) : aB.w < .75 ? vec3(.35, .55, .8) : vec3(.95, .7, .2);
        vC = mix(vec3(.95, .92, .85), back, aC.x);
      }
      vW = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
    }`,
    fragmentShader: `varying vec3 vC; varying vec3 vW; void main(){ gl_FragColor = vec4(hdDim(hdFog(vC * (uAmbSky * 1.2 + uSunCol * .8), vW)), 1.); }`,
  }));
  m.frustumCulled = false; m.userData.noReflect = true;
  return m;
}

/** Butterflies wandering over fixed spots: [[x, y, z, radius, n]]. */
export function butterflies(spots, cols) {
  const R = rng(77), P = [], C = [], A = [], S = [], c = new THREE.Color();
  for (const s of [-1, 1]) for (const v of [[0, 0, 0.08], [s * 0.2, 0, 0.16], [s * 0.18, 0, -0.02], [0, 0, 0.08], [s * 0.18, 0, -0.02], [0, 0, -0.08], [0, 0, -0.08], [s * 0.18, 0, -0.02], [s * 0.1, 0, -0.16]]) { P.push(...v); C.push(Math.abs(v[0]) * 5, 0, 0); }
  for (const [x, y, z, r, n] of spots) for (let i = 0; i < count(n); i++) { c.set(cols[Math.floor(R() * cols.length)]); A.push(x, y + 0.6 + R() * 1.4, z, r * (0.4 + R() * 0.6)); S.push(R() * 50, c.r, c.g, c.b); }
  const m = new THREE.Mesh(instanced(P, C, A, S), shader({
    side: THREE.DoubleSide,
    vertexShader: `attribute vec3 aC; attribute vec4 aA; attribute vec4 aB; varying vec3 vC; varying vec3 vW;
    vec3 path(float t){ float s = aB.x; return aA.xyz + vec3(sin(t*.31+s)*aA.w + sin(t*.9+s*2.)*.6, sin(t*1.3+s)*.35 + sin(t*.5+s*3.)*.3, cos(t*.27+s*1.7)*aA.w + cos(t*.8+s)*.6); }
    void main(){
      vec3 c = path(uTime); float near = smoothstep(2.5, 5., distance(c, cameraPosition)) * .75; vec3 fw = normalize(vec3(path(uTime+.2).x - c.x, 0., path(uTime+.2).z - c.z) + 1e-4), rt = vec3(-fw.z, 0., fw.x);
      float a = .2 + abs(sin(uTime*13. + aB.x)) * 1.1, x = abs(position.x) * near;
      vW = c + rt * sign(position.x) * x * cos(a) + vec3(0., x * sin(a), 0.) + fw * position.z * near;
      vC = mix(aB.yzw * .5, aB.yzw * 1.2, smoothstep(0., .6, aC.x));
      gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
    }`,
    fragmentShader: `varying vec3 vC; varying vec3 vW; void main(){ gl_FragColor = vec4(hdDim(hdFog(vC * (uAmbSky * 1.3 + uSunCol * .7), vW)), 1.); }`,
  }));
  m.frustumCulled = false; m.userData.noReflect = true;
  return m;
}

/** A startled flock of gulls that bursts outward from a point. */
export function flock(x, y, z, n = 18) {
  const R = rng(12), P = [], C = [], A = [], S = [];
  const tri = (...vs) => { for (const v of vs) { P.push(...v); C.push(Math.abs(v[0]), 0, 0); } };
  for (const s of [-1, 1]) {
    const a = [0, 0, 0.22], b = [s * 0.5, 0.1, 0.2], c = [s * 0.5, 0.1, -0.18], d = [0, 0, -0.2], e = [s, 0, -0.25];
    tri(a, b, c); tri(a, c, d); tri(b, e, c);
    tri([0, 0, 0.5], [s * 0.12, 0, 0], [0, 0.13, 0]); tri([0, 0, -0.5], [s * 0.12, 0, 0], [0, 0.13, 0]);
    tri([0, 0, 0.5], [s * 0.12, 0, 0], [0, -0.12, 0]); tri([0, 0, -0.5], [s * 0.12, 0, 0], [0, -0.12, 0]);
  }
  for (let i = 0; i < n; i++) { A.push(x, y, z, (i / n) * 6.283 + R() * 0.4); S.push(R(), 6 + R() * 6, 0.6 + R() * 0.5, R() * 0.6); }
  const uT = { value: -1 };
  const m = new THREE.Mesh(instanced(P, C, A, S), shader({
    side: THREE.DoubleSide, uniforms: { uT },
    vertexShader: `attribute vec3 aC; attribute vec4 aA; attribute vec4 aB; uniform float uT; varying vec3 vC; varying vec3 vW;
    void main(){
      float t = max(uT - aB.w, 0.), a = aA.w + t * .25;
      vec3 fw = vec3(cos(a), 0., sin(a)), rt = vec3(-fw.z, 0., fw.x);
      vec3 c = aA.xyz + fw * (3. + t * aB.y * .5) + vec3(0., 1.5 + (1. - exp(-t * .6)) * (4. + aB.x * 5.), 0.);
      float f = .25 + sin(uTime * 12. + aB.x * 20.) * .75, k = aB.z * smoothstep(0., .2, t) * (1. - smoothstep(5., 7., t));
      vW = c + (rt * position.x * cos(f) + vec3(0., position.y + abs(position.x) * sin(f), 0.) + fw * position.z) * k;
      vC = mix(vec3(1.), vec3(.3, .32, .38), smoothstep(.6, 1., aC.x));
      gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
    }`,
    fragmentShader: `varying vec3 vC; varying vec3 vW; void main(){ gl_FragColor = vec4(hdDim(hdFog(vC * (uAmbSky * 1.3 + uSunCol * .8), vW)), 1.); }`,
  }));
  m.frustumCulled = false; m.userData.noReflect = true; m.visible = false;
  return { m, start() { uT.value = 0; m.visible = true; }, update(dt) { if (!m.visible) return; uT.value += dt; if (uT.value > 8) m.visible = false; } };
}
