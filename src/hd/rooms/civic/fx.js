import * as THREE from 'three';
import { shader } from '../../shared.js';
import { rng } from '../../../core.js';
import { cached, Q, PI } from './kit.js';

/**
 * GPU particles. shape 0 mote, 1 sparkle, 2 heart, 3 bubble.
 * Each particle rises through a cylinder or box around the origin.
 */
export function particles({ n = 40, box = [1, 2, 1], size = 0.08, col = 0xffffff, k = 1.5, speed = 0.2, shape = 0, swirl = 0, drift = 0.2, seed = 1, alpha = 1, solid = false }) {
  n = Math.max(4, Math.round(n * Q));
  const geo = cached(`pt${n}${seed}`, () => {
    const R = rng(seed), pos = new Float32Array(n * 12), d = new Float32Array(n * 16), idx = [];
    for (let i = 0; i < n; i++) {
      const p = [R(), R(), R()], s = R(), s2 = R();
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b], j) => { pos.set(p, (i * 4 + j) * 3); d.set([a, b, s, s2], (i * 4 + j) * 4); });
      idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aD', new THREE.BufferAttribute(d, 4)); g.setIndex(idx); return g;
  });
  const mat = shader({
    transparent: true, depthWrite: false, blending: solid ? THREE.NormalBlending : THREE.AdditiveBlending, defines: solid ? { SOLID: 1 } : {},
    uniforms: { uBox: { value: new THREE.Vector3(...box) }, uCol: { value: new THREE.Color(col).multiplyScalar(k) }, uP: { value: new THREE.Vector4(size, speed, swirl, drift) }, uA: { value: alpha }, uShape: { value: shape }, uPh: { value: 0 } },
    vertexShader: `attribute vec4 aD; uniform vec3 uBox; uniform vec4 uP; uniform float uPh; varying vec2 vQ; varying float vA;
      void main(){
        float t = fract(position.y + (uTime * uP.y + uPh) * (.6 + aD.z * .8));
        vec3 c;
        if (uP.z != 0.) { float a = position.x * 6.283 + t * uP.z + uTime * .5; float r = (.35 + .65 * position.z); c = vec3(cos(a) * r * uBox.x, t * uBox.y, sin(a) * r * uBox.z); }
        else c = vec3((position.x * 2. - 1.) * uBox.x, t * uBox.y, (position.z * 2. - 1.) * uBox.z);
        c.x += sin(uTime * .7 + aD.z * 20.) * uP.w; c.z += cos(uTime * .6 + aD.w * 20.) * uP.w;
        vec4 mv = modelViewMatrix * vec4(c, 1.);
        float tw = .6 + .4 * sin(uTime * (2. + aD.w * 3.) + aD.z * 30.);
        vA = smoothstep(0., .15, t) * (1. - smoothstep(.7, 1., t)) * tw;
#ifdef SOLID
 vA = smoothstep(0., .1, t) * (1. - smoothstep(.75, 1., t));
#endif
        mv.xy += aD.xy * uP.x * (.6 + aD.w * .8);
        vQ = aD.xy; gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform vec3 uCol; uniform float uA; uniform float uShape; varying vec2 vQ; varying float vA;
      void main(){
        float r = length(vQ), a;
        if (uShape < .5) { a = clamp(1. - r, 0., 1.); a *= a; }
        else if (uShape < 1.5) { vec2 q = abs(vQ); a = clamp(1. - (sqrt(q.x) + sqrt(q.y)) * .95, 0., 1.) * 2.5 + pow(clamp(1. - r, 0., 1.), 3.) * .5; }
        else if (uShape < 2.5) { vec2 p = vQ * 1.35; p.y = p.y + .15 - abs(p.x) * .55; float d = length(p * vec2(1., 1.1)); a = smoothstep(.85, .7, d) + clamp(1. - r, 0., 1.) * .25; }
        else { a = smoothstep(.6, .8, r) * (1. - smoothstep(.85, 1., r)) + (1. - smoothstep(.1, .25, length(vQ - vec2(-.3, .35)))) + .1 * step(r, .8); }
        #ifdef SOLID
 gl_FragColor = vec4(hdDim(uCol * (.85 + .3 * vQ.y)), clamp(a, 0., 1.) * vA * uA);
#else
 gl_FragColor = vec4(hdDim(uCol * a * vA * uA), 1.);
#endif
      }`,
  });
  const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = 6; return m;
}

/** Rising column of light. */
export function beam(r0, r1, h, col) {
  const geo = cached(`beam${r0}${r1}${h}`, () => new THREE.CylinderGeometry(r1, r0, h, 32, 1, true).translate(0, h / 2, 0));
  const mat = shader({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uCol: { value: new THREE.Color(col) }, uA: { value: 0 } },
    vertexShader: `varying vec2 vU; varying float vF; void main(){ vU = uv; vec4 mv = modelViewMatrix * vec4(position, 1.); vF = abs(dot(normalize(normalMatrix * normal), normalize(-mv.xyz))); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uCol; uniform float uA; varying vec2 vU; varying float vF;
      void main(){
        float s = texture2D(uNoise, vec2(vU.x * 2., vU.y * .25 - uTime * .6)).r;
        float band = smoothstep(.7, 1., sin((vU.y * 3. - uTime * 1.5 + vU.x) * 6.283)) * .5;
        float a = pow(clamp(vF, 0., 1.), 1.5) * (1. - smoothstep(.2, 1., vU.y)) * smoothstep(0., .08, vU.y) * (.4 + s + band);
        gl_FragColor = vec4(hdDim(uCol * a * uA), 1.);
      }`,
  });
  const m = new THREE.Mesh(geo, mat); m.renderOrder = 5; return m;
}

/** Flat expanding ring (or soft disc when soft). Lies in XZ. */
export function wave(col, soft = false) {
  const geo = cached('waveq', () => new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2));
  const mat = shader({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uCol: { value: new THREE.Color(col) }, uA: { value: 0 }, uS: { value: soft ? 1 : 0 } },
    vertexShader: `varying vec2 vU; void main(){ vU = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform vec3 uCol; uniform float uA; uniform float uS; varying vec2 vU;
      void main(){ float r = length(vU); float a = uS > .5 ? pow(clamp(1. - r, 0., 1.), 2.) : smoothstep(.55, .9, r) * (1. - smoothstep(.9, 1., r)); gl_FragColor = vec4(hdDim(uCol * a * uA), 1.); }`,
  });
  const m = new THREE.Mesh(geo, mat); m.renderOrder = 5; return m;
}
export const setA = (m, a) => { m.material.uniforms.uA.value = a; m.visible = a > 0.002; };
