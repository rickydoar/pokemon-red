import * as THREE from 'three';
import { shader, QUALITY } from '../../../../../hd/shared.js';
import { rng } from '../../../../../core.js';

// The flourish for the chairman's favourite story: sunburst behind the portrait, a gleam across
// the canvas, and hearts and confetti bursting over his head.

const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
const VERT = 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';

export function sunburst(r) {
  const m = shader({
    ...ADD, uniforms: { uA: { value: 0 } }, vertexShader: VERT,
    fragmentShader: `uniform float uA; varying vec2 vU;
      void main(){ vec2 p = vU * 2. - 1.; float r = length(p), a = atan(p.y, p.x);
        float ray = smoothstep(.2, .8, sin(a * 14. + uTime * 1.5)) * .7 + smoothstep(.5, 1., sin(a * 9. - uTime)) * .4;
        float f = (1. - smoothstep(.55, 1., r)) * smoothstep(.38, .6, r);
        gl_FragColor = vec4(hdDim(vec3(1., .62, .25) * (ray * .8 + .25) * f * uA), 1.); }`,
  });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), m); o.renderOrder = 5; o.visible = false; return o;
}

export function gleam(w, h) {
  const m = shader({
    ...ADD, uniforms: { uA: { value: 0 }, uT: { value: 0 } }, vertexShader: VERT,
    fragmentShader: `uniform float uA; uniform float uT; varying vec2 vU;
      void main(){ float d = vU.x + vU.y * .5 - (uT * 1.6 - .3);
        float s = (1. - smoothstep(.0, .12, abs(d))) * .6 + (1. - smoothstep(0., .03, abs(d + .2))) * .5;
        float warm = (1. - smoothstep(.1, .7, length((vU - vec2(.58, .55)) * vec2(1.3, 1.)))) * (.22 + .08 * sin(uTime * 9.));
        gl_FragColor = vec4(hdDim((vec3(1., .9, .7) * s + vec3(1., .5, .15) * warm) * uA), 1.); }`,
  });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.renderOrder = 5; o.visible = false; return o;
}

/** Hearts rising and confetti tumbling from the origin. uT counts seconds since the burst. */
export function confetti(n = 90) {
  n = Math.round(n * Math.max(0.5, QUALITY.k));
  const R = rng(12), P = [], Q = [], C = [], I = [], pal = [0xff5a7a, 0xffc83a, 0x5ab0ff, 0x6ad08a, 0xc08aff, 0xff8ac0].map((c) => new THREE.Color(c));
  for (let i = 0; i < n; i++) {
    const heart = i % 5 === 0 ? 1 : 0, s = [R(), R(), R()], c = heart ? new THREE.Color(i % 8 ? 0xff4a6a : 0xff8ab0) : pal[i % 6];
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(...s); Q.push(x, y, heart); C.push(c.r, c.g, c.b); }
    I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aQ', new THREE.Float32BufferAttribute(Q, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I);
  const m = shader({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: 9 } },
    vertexShader: `attribute vec3 aQ; attribute vec3 aC; uniform float uT; varying vec2 vQ; varying vec3 vC; varying vec2 vK;
      void main(){
        vec3 s = position; float heart = aQ.z;
        float t = uT - s.z * (heart > .5 ? 2.2 : .5);
        float life = heart > .5 ? 2.2 : 3.2;
        float k = clamp(t / life, 0., 1.), a = s.x * 6.283, tt = max(t, 0.);
        vec3 p; float size; vec2 q = aQ.xy;
        if (heart > .5) {
          p = vec3(cos(a) * (.5 + s.y * 1.3) * (.4 + k), k * 2.0, sin(a) * .6 * k + .5);
          p.x += sin(tt * 4. + s.x * 20.) * .12; size = (.18 + s.y * .14) * smoothstep(0., .15, k);
        } else {
          float sp = 1.5 + s.y * 2.5, e = 1. - exp(-tt * 2.5);
          p = vec3(cos(a) * sp * e * .8, (2. + s.z * 1.5) * e - tt * tt * .45 - tt * .3, sin(a) * sp * e * .5 + .6);
          p.x += sin(tt * 5. + s.x * 30.) * .1;
          float r = tt * 6. + s.y * 20.; q = mat2(cos(r), sin(r), -sin(r), cos(r)) * (q * vec2(1., .3 + .5 * abs(sin(tt * 7. + s.x * 9.))));
          size = .075;
        }
        vec4 mv = modelViewMatrix * vec4(p, 1.); mv.xy += q * size;
        vQ = aQ.xy; vC = aC; vK = vec2(heart, step(0., t) * (1. - smoothstep(.7, 1., k)));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `varying vec2 vQ; varying vec3 vC; varying vec2 vK;
      void main(){
        float a = 1.;
        if (vK.x > .5) { vec2 p = vQ * 1.3; p.y = p.y + .2 - abs(p.x) * .6; a = 1. - smoothstep(.75, .85, length(p)); }
        a *= vK.y; if (a < .01) discard;
        gl_FragColor = vec4(hdDim(vC * (1.1 + .3 * vQ.y)), a);
      }`,
  });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 8; o.visible = false; return o;
}
