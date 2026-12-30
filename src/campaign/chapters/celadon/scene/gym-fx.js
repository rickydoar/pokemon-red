import * as THREE from 'three';
import { shader } from '../../../../hd/shared.js';
import { PREMUL } from '../../../../hd/arenas/water/fx.js';
import { rng } from '../../../../core.js';
import { cnt, RAINBOW, GU } from './gym-kit.js';

// Drifting petals, butterflies, pollen and the burst of petals when the badge is won.

const PINKS = [0xffa8c8, 0xffc4d8, 0xff8ab4, 0xfff0f4];

function instanced(list) {
  const q = new THREE.PlaneGeometry(2, 2), g = new THREE.InstancedBufferGeometry();
  g.index = q.index; g.setAttribute('position', q.attributes.position);
  const A = [], B = [], C = [], c = new THREE.Color();
  for (const [a, b, col, k] of list) { A.push(...a); B.push(...b); c.set(col); C.push(c.r, c.g, c.b, k); }
  for (const [n, d] of [['iA', A], ['iB', B], ['iC', C]]) g.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(d), 4));
  g.instanceCount = list.length;
  return g;
}

const VERT = /* glsl */`
attribute vec4 iA; attribute vec4 iB; attribute vec4 iC;
uniform float uT; uniform vec3 uAt;
varying vec2 vQ; varying vec4 vC; varying float vA; varying float vS;
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
void main(){
  float kind = iC.w, seed = iA.w, s = iB.w, a = 1., shade = 1.;
  vec3 c = iA.xyz; vec2 q = position.xy;
  if (kind < .5) {
    // drifting petal: falls iB.y while travelling iB.xz
    float k = fract(uTime * (.07 + .05 * fract(seed * 7.3)) + seed);
    c += vec3(iB.x * k, -iB.y * k, iB.z * k);
    c.x += sin(uTime * 1.1 + seed * 40.) * .6; c.z += cos(uTime * .9 + seed * 23.) * .4; c.y += sin(uTime * 1.7 + seed * 31.) * .12;
    a = smoothstep(0., .1, k) * (1. - smoothstep(.85, 1., k));
    float fl = sin(uTime * 2.6 + seed * 50.);
    q = rot(uTime * (1. + fract(seed * 3.1)) + seed * 20.) * (q * vec2(1., .35 + .65 * abs(fl)));
    shade = .8 + .3 * fl;
  } else if (kind < 1.5) {
    // butterfly wandering around its home
    float t = uTime * .35 + seed * 30.;
    c += vec3(sin(t) * iB.x + sin(t * 2.3) * .4, sin(t * 3.1) * .25 + sin(uTime * 5. + seed * 9.) * .06, cos(t * .8) * iB.z);
    float flap = .25 + .75 * abs(sin(uTime * 13. + seed * 20.));
    q = rot(cos(t) * 1.5 + seed * 6.) * (q * vec2(flap, 1.));
  } else if (kind < 2.5) {
    // pollen
    float k = fract(uTime * .05 + seed);
    c += vec3(sin(uTime * .5 + seed * 30.) * .6, iB.y * k, cos(uTime * .4 + seed * 20.) * .6);
    a = sin(k * 3.1416) * (.6 + .4 * sin(uTime * 2. + seed * 60.));
  } else {
    // burst: thrown outward, slowed by the air, then fluttering down in a swirl
    float delay = fract(seed * 13.7) * .5, t = max(uT - delay, 0.);
    float drag = (1. - exp(-t * 2.2)) / 2.2;
    vec3 o = iB.xyz * drag;
    float sw = t * .9 * (1. - exp(-t));
    o.xz = rot(sw) * o.xz;
    c = uAt + iA.xyz + o;
    c.y -= .55 * t * t / (1. + t * .6) * (.6 + .6 * fract(seed * 5.1));
    c.x += sin(t * 3. + seed * 40.) * .25 * min(t, 1.); c.z += cos(t * 2.6 + seed * 30.) * .25 * min(t, 1.);
    float ground = step(c.y, .06); c.y = max(c.y, .06);
    float life = 4.5 + 2. * fract(seed * 3.3);
    a = step(.0001, t) * (1. - smoothstep(life - 1.2, life, t));
    float fl = sin(t * 9. + seed * 50.);
    if (kind < 3.5) { q = rot(t * 4. * (1. - ground) + seed * 20.) * (q * vec2(1., mix(.35 + .65 * abs(fl), .8, ground))); shade = .85 + .3 * fl; s *= smoothstep(0., .15, t); }
    else { a *= 1. - smoothstep(.6, 2.2, t); s *= .6 + .6 * sin(t * 12. + seed * 30.); }
  }
  vec4 mv = viewMatrix * vec4(c, 1.);
  a *= smoothstep(1.5, 4., -mv.z);
  mv.xy += q * s * step(.001, a);
  vQ = position.xy; vC = iC; vA = a; vS = shade;
  gl_Position = projectionMatrix * mv;
}`;

const FRAG = /* glsl */`
varying vec2 vQ; varying vec4 vC; varying float vA; varying float vS;
void main(){
  float kind = vC.w; vec2 q = vQ; vec3 c = vC.rgb; float a;
  vec3 lit = uAmbSky * .9 + uSunCol * .75;
  if (kind < .5 || (kind > 2.5 && kind < 3.5)) {
    // notched cherry petal
    vec2 p = vec2(q.x, q.y * 1.35 + .0);
    float w = .75 + .35 * q.x;
    float d = length(vec2(p.x, p.y / w));
    a = 1. - smoothstep(.8, .95, d);
    a *= smoothstep(.12, .3, length(q - vec2(.95, 0.)));
    c = mix(c * vec3(1., .8, .9), c * 1.1 + .05, smoothstep(-.8, .6, q.x)) * lit * vS;
    a *= vA; c *= a;
  } else if (kind < 1.5) {
    vec2 p = vec2(abs(q.x), q.y);
    float fw = length((p - vec2(.5, .25)) * vec2(1., 1.15)), dn = length((p - vec2(.38, -.38)) * vec2(1.2, 1.3));
    float d = min(fw, dn * 1.15);
    a = 1. - smoothstep(.42, .5, d);
    c = mix(c * 1.15, c * .35, smoothstep(.3, .45, d));
    c = mix(c, vec3(1.), (1. - smoothstep(.06, .1, length(p - vec2(.62, .38)))) * .8);
    c = mix(c, vec3(.1), 1. - smoothstep(.04, .08, p.x)) * lit;
    a *= vA; c *= a;
  } else if (kind < 2.5) {
    float r = length(q); c *= pow(max(1. - r, 0.), 2.) * vA * 1.4; a = 0.;
  } else {
    vec2 b = abs(q); float r = length(q);
    float st = max(0., 1. - (b.x * 7. + b.y)) + max(0., 1. - (b.y * 7. + b.x));
    c *= (st * st * 2.5 + exp(-r * 6.) * 1.5) * vA * 1.8 * step(r, 1.); a = 0.;
  }
  gl_FragColor = vec4(hdDim(c), a);
}`;

function layer(list, u, name) {
  const m = new THREE.Mesh(instanced(list), shader({ ...PREMUL, uniforms: u, vertexShader: VERT, fragmentShader: FRAG }));
  m.frustumCulled = false; m.renderOrder = 6; m.name = name; m.userData.noReflect = true;
  return m;
}

/** Soft rainbow hanging in the air over the bower. */
function airBow(x, y, z, r) {
  const g = new THREE.RingGeometry(r * 0.72, r, 64, 1, 0, Math.PI);
  const m = new THREE.Mesh(g, shader({
    ...PREMUL, side: THREE.DoubleSide, uniforms: { uR: { value: r }, ...GU },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uR; uniform float uWon; uniform float uBurst; varying vec2 vP;
      void main(){
        float t = (length(vP) / uR - .72) / .28, an = atan(vP.y, vP.x) / 3.1416;
        vec3 c = clamp(abs(mod((1. - t) * .8 * 6. + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.);
        float k = sin(clamp(t, 0., 1.) * 3.1416) * smoothstep(0., .18, an) * smoothstep(1., .82, an);
        k *= .75 + .25 * sin(an * 9. - uTime * 1.5);
        float s = (.1 + uWon * .22 + uBurst * .55) * k;
        gl_FragColor = vec4(hdDim(c * s), s * .35);
      }`,
  }));
  m.position.set(x, y, z); m.rotation.x = -0.55; m.renderOrder = 5; m.name = 'gym-rainbow'; m.userData.noReflect = true;
  return m;
}

export function buildLife({ bower, at, sources, homes, emblem }) {
  const R = rng(77), r = (a, b) => a + (b - a) * R(), pick = (a) => a[Math.floor(R() * a.length)];
  const amb = [];
  const [x0, z0, x1, z1] = bower;
  for (let i = 0; i < cnt(150, 50); i++) amb.push([[r(x0, x1), r(3.5, 6), r(z0, z1), R()], [r(1.5, 4), 0, r(0.5, 3), r(0.09, 0.14)], pick(PINKS), 0]);
  for (const [x, y, z, n, cols] of sources) for (let i = 0; i < cnt(n, 4); i++) amb.push([[x + r(-1.8, 1.8), y + r(-0.5, 0.8), z + r(-1.2, 1.2), R()], [r(1, 3.5), 0, r(0.5, 3.5), r(0.09, 0.14)], pick(cols || PINKS), 0]);
  for (const p of amb) p[1][1] = p[0][1];
  for (const [x, z] of homes) for (let i = 0; i < cnt(2, 1); i++) amb.push([[x + r(-1, 1), r(0.9, 1.8), z + r(-1, 1), R()], [r(1, 2.2), 0, r(0.8, 1.8), 0.17], pick([0xfff4c0, 0xffb040, 0x80c0ff, 0xffffff, 0xff90c0]), 1]);
  for (let i = 0; i < cnt(90, 25); i++) amb.push([[r(-14, 14), r(0.2, 2), r(-21, 20), R()], [0, r(1.5, 3), 0, r(0.05, 0.09)], 0xffe8a0, 2]);

  const burst = [];
  for (let i = 0; i < cnt(420, 160); i++) {
    const a = r(0, Math.PI * 2), sp = r(3, 14), up = r(5, 14);
    const col = i % 3 === 0 ? pick(RAINBOW) : pick(PINKS);
    burst.push([[r(-0.4, 0.4), r(0, 0.8), r(-0.4, 0.4), R()], [Math.cos(a) * sp, up, Math.sin(a) * sp * 0.8, r(0.13, 0.22)], col, 3]);
  }
  // a second fountain from the emblem
  for (let i = 0; i < cnt(160, 60); i++) {
    const a = r(0, Math.PI * 2), sp = r(5, 13);
    burst.push([[emblem[0] - at[0], emblem[1] - 1, emblem[2] - at[1], R()], [Math.cos(a) * sp, r(0, 9), Math.abs(Math.sin(a)) * sp, r(0.12, 0.2)], pick(RAINBOW), 3]);
  }
  for (let i = 0; i < cnt(70, 25); i++) {
    const a = r(0, Math.PI * 2), sp = r(3, 12);
    burst.push([[0, 0.5, 0, R()], [Math.cos(a) * sp, r(2, 10), Math.sin(a) * sp, r(0.2, 0.4)], pick([0xfff0b0, 0xffc0e0, 0xc0f0ff]), 4]);
  }

  const u = { uT: { value: 0 }, uAt: { value: new THREE.Vector3(at[0], 1, at[1]) } };
  const group = new THREE.Group(); group.name = 'gym-life';
  const B = layer(burst, u, 'gym-burst'); B.visible = false;
  group.add(layer(amb, u, 'gym-petals'), B, airBow(emblem[0], 0.2, emblem[2] + 2.2, 6.2));
  let t = -1;
  return {
    object: group,
    burst() { t = 0; B.visible = true; u.uT.value = 0; },
    stop() { t = -1; B.visible = false; GU.uBurst.value = 0; },
    update(dt) {
      if (t < 0) return;
      t += dt; u.uT.value = t;
      GU.uBurst.value = Math.min(1, t * 4) * Math.max(0, 1 - Math.max(0, t - 1.5) / 3.5);
      if (t > 7.5) this.stop();
    },
  };
}
