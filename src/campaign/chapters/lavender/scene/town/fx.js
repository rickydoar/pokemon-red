import * as THREE from 'three';
import { shader } from '../../../../../hd/shared.js';
import { FIELD_GLSL } from '../../../../../hd/field.js';
import { rng } from '../../../../../core.js';
import { count, Q } from './kit.js';

// GPU-driven atmosphere: halos, pools of lamplight, low mist, drifting petals, wisps and the lantern flourishes.

const OFF = 'vec4(2., 2., 2., 1.)';
const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };

function quads(n, attrs) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  for (const k in attrs) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(attrs[k]), 4));
  g.instanceCount = n;
  return g;
}
function fx(g, m, name, order = 6) { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; o.name = name; o.userData.noReflect = true; return o; }
const seeds = (n, R) => Array.from({ length: n * 4 }, () => R());
const HALO = `varying vec2 vQ; varying vec3 vC; void main(){ float r = dot(vQ, vQ); if (r > 1.) discard; float f = 1. - r; gl_FragColor = vec4(hdDim(vC * f * f * f), 1.); }`;
const MOTE = `varying vec2 vQ; varying vec3 vC; void main(){ float r = length(vQ); if (r > 1.) discard; float core = smoothstep(.35, .0, r), h = (1. - r) * (1. - r); gl_FragColor = vec4(hdDim(vC * (core * 1.6 + h * .45)), 1.); }`;

/** glows: [[x,y,z,r,cr,cg,cb]] */
export function halos(glows) {
  const A = [], B = [];
  for (const g of glows) { A.push(g[0], g[1], g[2], g[3]); B.push(g[4], g[5], g[6], g[3] > 5 ? 1 : 0); }
  return fx(quads(glows.length, { aA: A, aB: B }), shader({
    ...ADD,
    vertexShader: `attribute vec4 aA; attribute vec4 aB; varying vec2 vQ; varying vec3 vC;
      void main(){
        vec3 c = aA.xyz; float d = distance(c, cameraPosition), ph = c.x * .7 + c.z * .5;
        float k = .9 + .07 * sin(uTime * 1.7 + ph) + .04 * sin(uTime * 7.3 + ph * 3.);
        k *= smoothstep(.8, 3., d) * mix(1. - smoothstep(70., 110., d), 1., aB.w);
        vec4 mv = viewMatrix * vec4(c, 1.); mv.z += min(aA.w * .45, 4.); mv.xy += position.xy * aA.w;
        vQ = position.xy; vC = aB.rgb * k;
        gl_Position = k > .002 ? projectionMatrix * mv : ${OFF};
      }`,
    fragmentShader: HALO,
  }), 'lav-halos', 7);
}

/** pools: [[x,z,r,cr,cg,cb]] brightening the ground beneath lamps. */
export function pools(list, F) {
  const P = [], Qd = [], Cc = [], I = [], n = 6;
  for (const [x, z, r, cr, cg, cb] of list) {
    const b = P.length / 3;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const u = (i / n) * 2 - 1, v = (j / n) * 2 - 1, px = x + u * r, pz = z + v * r;
      P.push(px, Math.max(F.height(px, pz), F.waterY) + 0.1, pz); Qd.push(u, v); Cc.push(cr, cg, cb);
      if (i && j) { const a = b + j * (n + 1) + i; I.push(a - n - 2, a - 1, a, a - n - 2, a, a - n - 1); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(Qd, 2)); g.setAttribute('aC', new THREE.Float32BufferAttribute(Cc, 3));
  g.setIndex(I);
  return fx(g, shader({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
    vertexShader: `attribute vec3 aC; varying vec2 vQ; varying vec3 vC; void main(){ vQ = uv; float d = distance(position, cameraPosition);
      vC = aC * (1. - smoothstep(50., 80., d)) * (.94 + .06 * sin(uTime * 2. + position.x * .3)); gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec2 vQ; varying vec3 vC; void main(){ float r = length(vQ); if (r > 1.) discard; float f = 1. - r; gl_FragColor = vec4(vC * f * f * 2.2 * (1. - uDim), 1.); }`,
  }), 'lav-pools', 2);
}

/** Low mist: banks anchored at places plus a drifting layer around the camera. banks: [[x,y,z,r,a]] */
export function mist(F, banks, keepOut = [0, 0, 0]) {
  const R = rng(77), A = [], B = [];
  for (const [x, y, z, r, a] of banks) { A.push(x, y, z, r); B.push(R() * 10, a, 0, R()); }
  for (let i = 0, n = count(34, 0.5); i < n; i++) { A.push(R(), R(), R(), 5 + R() * 4); B.push(R() * 10, 0.12, 1, R()); }
  return fx(quads(A.length / 4, { aA: A, aB: B }), shader({
    uniforms: { ...F.uniforms, uKeep: { value: new THREE.Vector3(...keepOut) } }, transparent: true, depthWrite: false,
    vertexShader: FIELD_GLSL + `uniform vec3 uKeep; attribute vec4 aA; attribute vec4 aB; varying vec2 vQ; varying vec3 vC; varying vec3 vK; varying vec2 vH;
      void main(){
        vec3 c = aA.xyz; float r = aA.w, k = aB.y;
        if (aB.z > .5) {
          float S = 90.; vec2 w = aA.xy * S + uWind.xy * uTime * (.25 + aA.z * .25);
          vec2 xz = cameraPosition.xz + mod(w - cameraPosition.xz + S * .5, S) - S * .5;
          c = vec3(xz.x, max(fieldH(xz), uWaterY) + .5, xz.y);
          k *= (1. - smoothstep(30., 44., distance(xz, cameraPosition.xz))) * (1. - fieldC(xz).a * .7) * smoothstep(uKeep.z, uKeep.z + 10., distance(xz, uKeep.xy));
        } else c.xz += vec2(sin(uTime * .07 + aB.x), cos(uTime * .06 + aB.x * 1.3)) * r * .25;
        vec3 toC = cameraPosition - c; float d = length(toC.xz);
        vec3 right = normalize(vec3(toC.z, 0., -toC.x) + 1e-4);
        float hgt = r * .32;
        vec3 w = c + right * position.x * r * 1.5 + vec3(0., (position.y * .5 + .5) * hgt * 2. - .6, 0.);
        k *= smoothstep(r * .8 + 5., r * 1.8 + 12., d) * (1. - smoothstep(110., 160., d));
        float s = pow(max(dot(normalize(-toC), uSunDir), 0.), 4.);
        vC = uFogCol * 1.25 + uAmbSky * .25 + uSunCol * s * .35;
        vQ = position.xy; vK = vec3(k, aB.x, aB.w); vH = vec2(position.y * .5 + .5, 0.);
        gl_Position = k > .002 ? projectionMatrix * viewMatrix * vec4(w, 1.) : ${OFF};
      }`,
    fragmentShader: `varying vec2 vQ; varying vec3 vC; varying vec3 vK; varying vec2 vH;
      void main(){
        float n = texture2D(uNoise, vec2(vQ.x * .35 + vK.y + uTime * .006, vQ.y * .12 + vK.z)).r;
        float n2 = texture2D(uNoise, vec2(vQ.x * .8 - uTime * .01 + vK.z, vQ.y * .3 + vK.y)).g;
        float side = 1. - smoothstep(.3, 1., abs(vQ.x));
        float h = vH.x + (n - .5) * .7 + (n2 - .5) * .25;
        float a = smoothstep(.0, .3, vH.x) * (1. - smoothstep(.15, .85, h)) * (1. - smoothstep(.8, 1., vH.x)) * side;
        gl_FragColor = vec4(hdDim(vC), a * vK.x);
      }`,
  }), 'lav-mist', 5);
}

/** Petals drifting around the camera. */
export function petals(F) {
  const R = rng(31), n = count(90, 0.4);
  return fx(quads(n, { aA: seeds(n, R), aB: seeds(n, R) }), shader({
    uniforms: { ...F.uniforms }, side: THREE.DoubleSide,
    vertexShader: FIELD_GLSL + `attribute vec4 aA; attribute vec4 aB; varying vec2 vQ; varying vec3 vC; varying vec3 vW;
      void main(){
        float S = 34.;
        vec3 fw = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
        vec2 ctr = cameraPosition.xz + fw.xz * 9.;
        float life = 11. + aA.z * 7., tt = uTime / life + aA.w * 9., t = fract(tt), cyc = floor(tt);
        vec2 p = vec2(hdHash(vec2(cyc, aA.x * 91.)), hdHash(vec2(aA.y * 77., cyc))) * 500. + uWind.xy * (t * life * .8);
        p = ctr + mod(p - ctr + S * .5, S) - S * .5;
        float ph = aB.x * 40.;
        vec3 w = vec3(p.x + sin(uTime * 1.1 + ph) * .7, max(fieldH(p), uWaterY) + mix(5. + aB.y * 3., .05, t), p.y + cos(uTime * .9 + ph) * .7);
        float vis = (1. - smoothstep(12., 16., length(p - ctr))) * smoothstep(0., .08, t) * (1. - smoothstep(.93, 1., t)) * smoothstep(3., 6., distance(w, cameraPosition));
        float a = uTime * (1.4 + aB.z * 2.) + ph, b = uTime * (1. + aB.w * 1.5) + ph * 2.;
        vec3 u = vec3(cos(a), sin(a) * .8, sin(b) * .6), v = normalize(cross(u, vec3(sin(b), .3, cos(a))));
        float sz = (.035 + aB.w * .03) * vis;
        w += (u * position.x * .75 + v * position.y) * sz;
        vQ = position.xy; vW = w;
        vec3 c = aB.z < .55 ? vec3(.62, .42, 1.) : aB.z < .85 ? vec3(.85, .7, 1.) : vec3(1., .75, .85);
        vC = c * (uAmbSky * 1.3 + uSunCol * (.5 + .4 * abs(sin(a))));
        gl_Position = vis > .01 ? projectionMatrix * viewMatrix * vec4(w, 1.) : ${OFF};
      }`,
    fragmentShader: `varying vec2 vQ; varying vec3 vC; varying vec3 vW; void main(){ if (dot(vQ, vQ) > 1.) discard; gl_FragColor = vec4(hdDim(hdFog(vC * (vQ.x > 0. ? 1. : .85), vW)), 1.); }`,
  }), 'lav-petals', 0);
}

/** Wandering spirit lights. list: [[x,y,z,r,n,hue]] hue 0 violet, 1 blue, 2 gold. */
export function wisps(list) {
  const R = rng(404), A = [], B = [];
  for (const [x, y, z, r, n, hue = 0] of list) for (let i = 0, m = count(n, 0.5); i < m; i++) {
    const s = [R(), R(), R()];
    // each wisp trails a few fading motes
    for (let k = 0; k < (Q < 0.6 ? 2 : 4); k++) { A.push(x, y, z, r); B.push(s[0], s[1], s[2] * 0.99 + Math.floor(hue) , k); }
  }
  return fx(quads(A.length / 4, { aA: A, aB: B }), shader({
    ...ADD,
    vertexShader: `attribute vec4 aA; attribute vec4 aB; varying vec2 vQ; varying vec3 vC;
      void main(){
        float hue = floor(aB.z), s3 = fract(aB.z), tr = aB.w, t = uTime - tr * .16, p = aA.w + aB.x * 60.;
        float sp = (.08 + aB.y * .1) * (s3 > .5 ? 1. : -1.);
        float ang = aB.x * 6.283 + t * sp * (6. / (aA.w + 3.)), rr = aA.w * (.35 + .65 * s3) + sin(t * .3 + p) * aA.w * .15;
        vec3 c = aA.xyz + vec3(cos(ang) * rr + sin(t * .7 + p) * .5, .6 + aB.y * 2.6 + sin(t * .5 + p * 1.3) * .6, sin(ang) * rr + cos(t * .6 + p) * .5);
        float bl = .35 + .65 * smoothstep(-.6, .8, sin(uTime * (.6 + s3 * .8) + p));
        float d = distance(c, cameraPosition);
        float k = bl * smoothstep(2.5, 6., d) * (1. - smoothstep(60., 90., d)) * (1. - tr * .24);
        vec4 mv = viewMatrix * vec4(c, 1.); mv.xy += position.xy * max(.26, d * .011) * (1. - tr * .18);
        vec3 col = hue < .5 ? vec3(.62, .45, 1.3) : hue < 1.5 ? vec3(.4, .8, 1.3) : vec3(1.3, .85, .4);
        vQ = position.xy; vC = col * k * 1.3;
        gl_Position = k > .002 ? projectionMatrix * mv : ${OFF};
      }`,
    fragmentShader: MOTE,
  }), 'lav-wisps', 7);
}

/**
 * Light of the three memorial lanterns and the flourishes played on them.
 * lamps: [[x, y, z, groundY]]. u.lit[i] 0..1, u.burst[i] seconds since 'lamp', u.done seconds since 'lamps_done'.
 */
export function lampFx(lamps, heart) {
  const R = rng(2024), A = [], B = [], C = [];
  const push = (p, kind, i, s = 0) => { A.push(p[0], p[1], p[2], kind); B.push(R(), R(), R(), i); C.push(p[3], s, R(), R()); };
  lamps.forEach((p, i) => {
    push(p, 0, i); // halo
    push(p, 1, i); // ground pool
    push(p, 2, i); push(p, 2, i, 0.5); // beckoning rings while dark
    for (let k = 0; k < 5; k++) push(p, 3, i, k / 5); // beckoning motes
    push(p, 9, i); // faint cold glimmer in the dark firebox
    for (let k = 0, n = count(10); k < n; k++) push(p, 4, i, k / n); // rising embers
    push(p, 5, i); push(p, 5, i, 0.25); // shock rings
    for (let k = 0, n = count(60); k < n; k++) push(p, 6, i, k / n); // spiral burst
    push(p, 7, i); // beam
  });
  for (let k = 0, n = count(140); k < n; k++) push(heart, 8, 3, k / n); // lights rising over the town
  push(heart, 5, 3); push(heart, 5, 3, 0.4); push(heart, 7, 3);
  const u = { uLit: { value: new THREE.Vector4() }, uBurst: { value: new THREE.Vector4(99, 99, 99, 99) }, uAt: { value: new THREE.Vector3() } };
  const m = fx(quads(A.length / 4, { aA: A, aB: B, aC: C }), shader({
    ...ADD, uniforms: u, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aA; attribute vec4 aB; attribute vec4 aC; uniform vec4 uLit; uniform vec4 uBurst; uniform vec3 uAt;
      varying vec2 vQ; varying vec3 vC; varying vec2 vM;
      float pick(vec4 v, float i){ return i < .5 ? v.x : i < 1.5 ? v.y : i < 2.5 ? v.z : v.w; }
      void main(){
        float kind = aA.w, i = aB.w, on = pick(uLit, i), bt = pick(uBurst, i), done = uBurst.w;
        vec3 c = aA.xyz, warm = vec3(1.5, .85, .45), soul = vec3(.75, .6, 1.6), col = warm;
        float k = 0., size = 1., mode = 0., flat_ = 0.;
        vec2 q = position.xy;
        if (kind < .5) { k = on * (.9 + .1 * sin(uTime * 3. + i)); size = 2.6 + (1. - smoothstep(0., 1.5, bt)) * 3.; col = vec3(.55, .32, .2); mode = 1.; }
        else if (kind < 1.5) { k = on; c.y = aC.x + .12; size = 5.; flat_ = 1.; col = vec3(.24, .13, .06); mode = 1.; }
        else if (kind < 2.5) { float t = fract(uTime * .4 + i * .3 + aC.y); k = (1. - on) * sin(t * 3.1416) * 1.3; c.y = aC.x + .16; size = 1.2 + t * 1.8; flat_ = 1.; col = vec3(.5, .6, 1.5); mode = 2.; }
        else if (kind < 3.5) { float a = uTime * .8 + aC.y * 6.283; c += vec3(cos(a) * 1.05, sin(uTime * 1.3 + aC.y * 9.) * .5 + .3, sin(a) * 1.05); k = (1. - on) * (.7 + .3 * sin(uTime * 2. + aC.y * 6.)); size = .4; col = vec3(.7, .8, 1.9); }
        else if (kind > 8.5) { k = (1. - on) * (.6 + .4 * sin(uTime * 2.2 + i)); size = 1.5; col = vec3(.16, .2, .5); mode = 1.; }
        else if (kind < 4.5) { float t = fract(uTime * (.18 + aB.x * .15) + aC.y); float a = aB.y * 6.283 + t * 3.; c += vec3(cos(a) * (.3 + t * .8), .6 + t * 3.5, sin(a) * (.3 + t * .8)); k = on * sin(t * 3.1416); size = .16; col = mix(warm, soul, aB.z); }
        else if (kind < 5.5) { float t = (bt - aC.y) / 1.6; if (t > 0. && t < 1.) { k = (1. - t) * 1.1; c.y = aC.x + .2; size = (i > 2.5 ? 4. : .5) + (1. - (1. - t) * (1. - t)) * (i > 2.5 ? 16. : 7.); flat_ = 1.; col = mix(warm, soul, t); mode = 2.; } }
        else if (kind < 6.5) { float t = (bt - aB.x * .5) / (1.8 + aB.y); if (t > 0. && t < 1.) { float e = 1. - (1. - t) * (1. - t); float a = aB.z * 6.283 + e * 7.; float r = .3 + e * (1. + aC.z * 2.2); c += vec3(cos(a) * r, e * (1.5 + aC.w * 5.) - .3, sin(a) * r); k = (1. - t) * 1.6; size = .22 + aC.z * .15; col = mix(warm, soul, aB.y); } }
        else if (kind < 7.5) { float t = i > 2.5 ? done / 7. : max(bt < 3. ? 1. - bt / 3. : 0., 0.); float kk = i > 2.5 ? 0. : t * .8; if (done < 8.) kk = max(kk, smoothstep(0., 1., done) * (1. - smoothstep(4., 8., done))); k = kk; mode = 3.; col = i > 2.5 ? soul : mix(warm, soul, .5); }
        else { float t = (done - aB.x * 4.) / (5. + aB.y * 3.); if (t > 0. && t < 1.) { float a = aB.z * 6.283 + t; float r = 2. + sqrt(aC.z) * 22.; c = uAt + vec3(cos(a) * r + sin(t * 6. + a) * .6, .3 + t * (8. + aC.w * 14.), sin(a) * r); k = sin(t * 3.1416) * 1.5; size = .35 + aC.w * .3; col = mix(warm, soul, step(.6, aB.y)); } }
        float d = distance(c, cameraPosition);
        if ((kind > 1.5 && kind < 4.5) || kind > 8.5) k *= 1. - smoothstep(45., 70., d);
        vec4 mv;
        if (mode > 2.5) {
          vec3 toC = cameraPosition - c; vec3 right = normalize(vec3(toC.z, 0., -toC.x) + 1e-4);
          float w = i > 2.5 ? 3.5 : 1.3, h = i > 2.5 ? 60. : (done < 8. ? 40. : 12.);
          mv = viewMatrix * vec4(c + right * q.x * w + vec3(0., (q.y * .5 + .5) * h - .5, 0.), 1.);
        } else if (flat_ > .5) mv = viewMatrix * vec4(c + vec3(q.x, 0., q.y) * size, 1.);
        else { mv = viewMatrix * vec4(c, 1.); if (mode > .5) mv.z += .6; mv.xy += q * max(size, mode < .5 ? d * .008 : 0.); }
        vQ = q; vC = col * k; vM = vec2(mode, i);
        gl_Position = k > .002 ? projectionMatrix * mv : ${OFF};
      }`,
    fragmentShader: `varying vec2 vQ; varying vec3 vC; varying vec2 vM;
      void main(){
        float r = length(vQ), a;
        if (vM.x > 2.5) { float n = texture2D(uNoise, vec2(vQ.x * .5 + vM.y, vQ.y * .4 - uTime * .3)).r; a = exp(-vQ.x * vQ.x * 5.) * (1. - smoothstep(-.2, 1., vQ.y)) * smoothstep(-1., -.9, vQ.y) * (.5 + n) * .6; }
        else { if (r > 1.) discard;
          if (vM.x < .5) { float h = 1. - r; a = smoothstep(.35, 0., r) * 1.6 + h * h * .45; }
          else if (vM.x < 1.5) { float f = 1. - r * r; a = f * f * f; }
          else a = exp(-pow((r - .85) * 9., 2.)) + (1. - r) * .15; }
        gl_FragColor = vec4(hdDim(vC * a), 1.);
      }`,
  }), 'lav-lamp-fx', 8);
  return { object: m, u };
}
