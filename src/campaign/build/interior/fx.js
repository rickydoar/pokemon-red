import * as THREE from 'three';
import { shader } from '../../../hd/shared.js';
import { rgb } from '../../../hd/town/kit.js';
import { rng } from '../../../core.js';
import { CUT_GLSL, LIGHT_GLSL } from './mat.js';

const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };

function quads(n, fill) {
  const P = new Float32Array(n * 12), C = new Float32Array(n * 12), D = new Float32Array(n * 16), E = new Float32Array(n * 16), G = new Float32Array(n * 16), I = new Uint32Array(n * 6);
  const K = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let i = 0; i < n; i++) {
    const { p, c, d, e = [0, 0, 0, 0], g = [0, 0, 0, 0] } = fill(i);
    for (let k = 0; k < 4; k++) { const o = i * 4 + k; P.set(p, o * 3); C.set(c, o * 3); D.set([K[k][0], K[k][1], d[0], d[1]], o * 4); E.set(e, o * 4); G.set(g, o * 4); }
    I.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3));
  g.setAttribute('aD', new THREE.BufferAttribute(D, 4)); g.setAttribute('aE', new THREE.BufferAttribute(E, 4)); g.setAttribute('aG', new THREE.BufferAttribute(G, 4));
  g.setIndex(new THREE.BufferAttribute(I, 1));
  return g;
}
const fxMesh = (g, m, order) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; return o; };

/** Lamp glows that fade with the wall they hang on. */
export function halos(u, list) {
  const g = quads(list.length, (i) => { const h = list[i], t = h.tag; return { p: [h.x, h.y, h.z], c: rgb(h.col).map((v) => v * h.k), d: [h.r, i * 1.618], e: [h.flicker || 0, h.blink ?? -1, t ? t[4] : 0, 0], g: t ? [t[0], t[1], t[2], t[3]] : [0, 0, 0, 0] }; });
  return fxMesh(g, shader({
    uniforms: { ...u }, vertexColors: true, ...ADD,
    vertexShader: CUT_GLSL + /* glsl */`
      attribute vec4 aD; attribute vec4 aE; attribute vec4 aG; varying vec2 vQ; varying vec3 vC;
      void main(){
        vec4 mv = viewMatrix * vec4(position, 1.); float d = -mv.z;
        mv.z += min(aD.z * .5, max(d - 1., 0.) * .5);
        mv.xy += aD.xy * aD.z;
        float f = mix(.94 + .06 * sin(uTime * 1.3 + aD.w), .88 + .12 * sin(uTime * 9. + aD.w * 7.) * sin(uTime * 5.3 + aD.w), aE.x);
        if (aE.y >= 0.) f = .3 + .7 * smoothstep(.25, .75, .5 + .5 * sin(uTime * (1.5 + aE.y * 3.) + aE.y * 40.));
        float k = aE.z > 0. ? inCut(aG.xy, aG.zw) * aE.z : 0.;
        vC = color * f * smoothstep(1., 4., d) * (1. - smoothstep(.1, .5, k));
        vQ = aD.xy; gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `varying vec2 vQ; varying vec3 vC; void main(){ float a = max(1. - length(vQ), 0.); a = a * a * (.6 + .4 * a); gl_FragColor = vec4(hdDim(vC * a), 1.); }`,
  }), 12);
}

/** Drifting motes in a box that wraps around the view target. */
export function drift(u, { n = 120, col = 0xffffff, k = 1.5, s = 0.04, span = 26, h = 5, rise = 0.15, seed = 3 }) {
  const R = rng(seed), c = rgb(col).map((v) => v * k);
  const g = quads(n, () => ({ p: [R() * span, R() * h, R() * span], c, d: [s * (0.6 + R() * 0.9), R()] }));
  return fxMesh(g, shader({
    uniforms: { ...u, uSpan: { value: new THREE.Vector3(span, h, rise) }, uInAt: u.uInAt }, vertexColors: true, ...ADD,
    vertexShader: /* glsl */`
      attribute vec4 aD; uniform vec3 uSpan; uniform vec3 uInAt; varying vec2 vQ; varying vec3 vC;
      void main(){
        float ph = aD.w * 6.283, sp = .5 + aD.w;
        vec3 p = position;
        float life = fract(position.y / uSpan.y + uTime * uSpan.z * sp / uSpan.y);
        p.y = uInAt.y + .2 + life * uSpan.y;
        p.x += sin(uTime * .4 * sp + ph) * .8; p.z += cos(uTime * .33 * sp + ph * 1.7) * .8;
        p.xz = uInAt.xz + mod(p.xz - uInAt.xz + uSpan.x * .5, uSpan.x) - uSpan.x * .5;
        vec4 mv = viewMatrix * vec4(p, 1.); float d = max(-mv.z, .1);
        float s = max(aD.z, d * .002);
        float edge = 1. - smoothstep(uSpan.x * .35, uSpan.x * .5, length(p.xz - uInAt.xz));
        float a = smoothstep(0., .15, life) * (1. - smoothstep(.8, 1., life)) * edge * smoothstep(1.5, 4., d);
        vC = color * a * (.55 + .45 * sin(uTime * (1.5 + sp * 2.) + ph * 5.)) * (aD.z / s);
        mv.xy += aD.xy * s; vQ = aD.xy; gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `varying vec2 vQ; varying vec3 vC; void main(){ float a = smoothstep(1., 0., length(vQ)); gl_FragColor = vec4(hdDim(vC * a * a), 1.); }`,
  }), 13);
}

const GROUNDS = { void: 0, garden: 1, plaza: 2, sea: 3, city: 4, gloom: 5 };
/** The ground around the rooms. */
export function backdrop(u, kind, cx, cz, y, size, bg, tint) {
  const g = new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2).translate(cx, y, cz);
  const m = new THREE.Mesh(g, shader({
    uniforms: { ...u, uKind: { value: GROUNDS[kind] ?? 0 }, uBg: { value: new THREE.Color(bg) }, uTint: { value: new THREE.Color(tint) } },
    vertexShader: 'varying vec3 vW; void main(){ vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
    fragmentShader: LIGHT_GLSL + /* glsl */`
      uniform float uKind; uniform vec3 uBg; uniform vec3 uTint; varying vec3 vW;
      void main(){
        vec2 p = vW.xz;
        for (int i = 0; i < 4; i++) { vec4 H = uInHoles[i]; if (H.z < 0.) break; vec2 r = p - H.xy, ax = uInHoleR[i]; vec2 l = abs(vec2(dot(r, ax), dot(r, vec2(-ax.y, ax.x)))); if (l.x < H.z && l.y < H.w) discard; }
        float e = inEdge(p);
        float n = texture2D(uNoise, p * .05).r, n2 = texture2D(uNoise, p * .23).g, n3 = texture2D(uNoise, p * .9).a;
        vec3 c; float far = smoothstep(3., 8., e);
        if (uKind < .5) {
          vec2 t = p / 3.; t.x += mod(floor(t.y), 2.) * .5; vec2 g = abs(fract(t) - .5); float grid = smoothstep(.47, .5, max(g.x, g.y));
          float near = 1. - smoothstep(0., 6., e);
          c = uBg * (.8 + .6 * n) * (.85 + .3 * hdHash(floor(t))) * (1. - grid * .5) + uTint * .07 * near * near * (.5 + n2);
          c += inIrr(vW + vec3(0., 1.5, 0.)) * .04;
          c = mix(c, uBg, far);
        } else if (uKind < 1.5 || uKind > 4.5) {
          bool gloom = uKind > 4.5;
          vec3 a = gloom ? vec3(.05, .06, .06) : vec3(.10, .26, .05), b = gloom ? vec3(.09, .09, .08) : vec3(.24, .40, .07);
          c = mix(a, b, smoothstep(.3, .7, n * .7 + n2 * .3)) * (.9 + .2 * n3);
          float ap = 1. - smoothstep(1.5, 1.6, e + (n2 - .5) * .3);
          vec2 t = p / .9; vec2 f = abs(fract(t) - .5);
          vec3 pave = (gloom ? vec3(.12, .11, .12) : vec3(.55, .48, .38)) * (.85 + .2 * hdHash(floor(t))) * mix(.7, 1., smoothstep(.5, .45, max(f.x, f.y)));
          c = mix(c, pave, ap);
          c *= .6 + .4 * smoothstep(.3, 2.5, e);
          c = mix(c, uBg, far * .85);
        } else if (uKind < 2.5 || uKind > 3.5) {
          vec2 t = p / 1.5; t.x += mod(floor(t.y), 2.) * .5; vec2 f = abs(fract(t) - .5);
          c = (uKind > 3.5 ? vec3(.30, .32, .38) : vec3(.42, .40, .38)) * (.88 + .16 * hdHash(floor(t))) * mix(.75, 1., smoothstep(.5, .47, max(f.x, f.y))) * (.92 + .12 * n);
          c = mix(c, uTint * .5, (1. - smoothstep(.1, .15, abs(e - 2.2))) * .7);
          c *= .55 + .45 * smoothstep(.3, 2.5, e);
          c = mix(c, uBg, far * .9);
        } else {
          float w1 = texture2D(uNoise, p * .06 + uTime * vec2(.01, .006)).r, w2 = texture2D(uNoise, p * .11 - uTime * vec2(.008, .012)).g;
          c = mix(vec3(.02, .16, .36), vec3(.06, .38, .55), smoothstep(.3, .7, w1 * .6 + w2 * .4));
          c += vec3(.5, .7, .8) * smoothstep(.62, .7, w1 * w2 * 1.9) * .5;
          float foam = 1. - smoothstep(.6, 1.6 + .4 * sin(uTime + p.x), e + (n2 - .5) * .8);
          c = mix(c, vec3(.85, .95, 1.), foam * .8);
          c = mix(c, uBg, far * .7);
        }
        gl_FragColor = vec4(hdDim(c), 1.);
      }`.replace('void main(){', 'uniform vec4 uInHoles[4]; uniform vec2 uInHoleR[4];\nvoid main(){'),
  }));
  m.matrixAutoUpdate = false; m.renderOrder = -1;
  return m;
}

/** Still water over the wet parts of a plan. */
export function water(u, geo, col) {
  const rip = Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, -99, 0)); let ri = 0;
  const mesh = new THREE.Mesh(geo, shader({
    uniforms: { ...u, uCol: { value: new THREE.Color(col) }, uRip: { value: rip } }, transparent: true, depthWrite: false,
    vertexShader: 'attribute float aDep; varying vec3 vW; varying float vD; void main(){ vW = position; vD = aDep; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
    fragmentShader: LIGHT_GLSL + /* glsl */`
      uniform vec3 uCol; uniform vec4 uRip[4]; varying vec3 vW; varying float vD;
      void main(){
        vec2 p = vW.xz;
        float a = texture2D(uNoise, p * .12 + uTime * vec2(.015, .01)).r, b = texture2D(uNoise, p * .2 - uTime * vec2(.012, .016)).g;
        float caus = smoothstep(.55, .75, texture2D(uNoise, p * .25 + (a - .5) * .2 + uTime * .01).b);
        vec3 L = inIrr(vW + vec3(0., 1., 0.)) + (uAmbSky + uSunCol * .5) * uInK.x;
        vec3 c = uCol * mix(1.2, .55, smoothstep(0., 3., vD)) * (.35 + L * .8) + uCol * caus * .35 * (.4 + L);
        float foam = 1. - smoothstep(.05, .25, vD + (a - .5) * .3);
        float ring = 0.;
        for (int i = 0; i < 4; i++) { float t = uTime - uRip[i].z; if (t > 2.) continue; float r = length(p - uRip[i].xy); ring += (1. - smoothstep(0., .15, abs(r - t * 2.))) * (1. - t / 2.) * uRip[i].w; }
        c += vec3(.8, .9, 1.) * (foam * .5 + ring * .5) * (.4 + .6 * min(L, vec3(1.)));
        gl_FragColor = vec4(hdDim(c), clamp(.82 + foam * .2, 0., 1.) * smoothstep(-.1, .1, vD));
      }`,
  }));
  mesh.renderOrder = 2; mesh.matrixAutoUpdate = false;
  return { mesh, object: mesh, ripple(x, z, s = 1) { rip[ri++ % 4].set(x, z, mesh.material.uniforms.uTime.value, s); } };
}
