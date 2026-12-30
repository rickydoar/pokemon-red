import * as THREE from 'three';
import { shader, QUALITY } from '../../../../hd/shared.js';
import { rng } from '../../../../core.js';
import { makeFire } from '../../../../hd/world/regions/pewter/fx.js';

// GPU-animated smoke, steam, glows and embers for Cinnabar Island. Each kind is one draw call.

function quads(attrs) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  for (const k in attrs) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(attrs[k]), 4));
  g.instanceCount = Object.values(attrs)[0].length / 4;
  return g;
}
const batch = (g, m, name, order) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; o.name = name; o.userData.noReflect = true; return o; };
const lin = (c) => { const k = new THREE.Color(c); return [k.r, k.g, k.b]; };

const SMOKE_V = /* glsl */`
attribute vec4 aA; attribute vec4 aB; attribute vec4 aC; attribute vec4 aD; attribute vec4 aE;
varying vec2 vQ; varying vec2 vS; varying float vK; varying vec3 vW; varying vec4 vC; varying vec4 vE; varying float vSeed;
void main(){
  float k = fract(uTime*aC.z + aA.w + aD.w);
  vec3 c = aA.xyz;
  float sd = aD.w*37.;
  c.y += pow(k, .85)*aB.x;
  c.xz += uWind.xy*k*k*aB.y;
  c.x += sin(k*5. + sd)*aC.y*.35*k + aE.z*aC.x;
  c.z += cos(k*4. + sd*1.3)*aC.y*.35*k + aE.w*aC.x;
  float r = mix(aB.z, aC.y, pow(k, .7))*(.8 + .4*fract(sd*7.1));
  float a = sd + k*1.6*(fract(sd) > .5 ? 1. : -1.);
  vec4 mv = viewMatrix*vec4(c, 1.);
  mv.xy += position.xy*r;
  mv.z += r*.35;
  vS = position.xy; vQ = mat2(cos(a), sin(a), -sin(a), cos(a))*position.xy;
  vK = k; vW = c; vSeed = fract(sd*3.3);
  float near = smoothstep(r*.6, r*2.5 + 1., -mv.z);
  float far = 1. - smoothstep(aE.y*.7, aE.y, -mv.z);
  vC = vec4(aD.rgb, aC.w*near*far);
  vE = vec4(max(aE.x, 0.), aB.w, max(-aE.x, 0.), 0.);
  gl_Position = projectionMatrix*mv;
  if (vC.a <= .001) gl_Position = vec4(2., 2., 2., 1.);
}`;
const SMOKE_F = /* glsl */`
varying vec2 vQ; varying vec2 vS; varying float vK; varying vec3 vW; varying vec4 vC; varying vec4 vE; varying float vSeed;
void main(){
  float r = length(vS);
  float n = texture2D(uNoise, vQ*.2 + vSeed*7.).r;
  float n2 = texture2D(uNoise, vQ*.45 + vSeed*3. + uTime*.01).g;
  float d = r + (n - .5)*.75 + (n2 - .5)*.3;
  float hard = vE.y;
  float a = smoothstep(1., mix(.1, .62, hard), d)*smoothstep(1., .75, r);
  a *= smoothstep(0., .1, vK)*(1. - smoothstep(mix(.3, .55, hard), 1., vK))*vC.a;
  if (a < .004) discard;
  vec3 sv = (viewMatrix*vec4(uSunDir, 0.)).xyz;
  vec2 L = normalize(sv.xy + vec2(0., .5));
  float l = dot(vS, L)*.8 + (n - .5)*1.3 + (n2 - .5)*.5;
  float lit = mix(smoothstep(-.8, .8, l), smoothstep(-.25, .1, l)*.65 + smoothstep(.25, .5, l)*.35, hard);
  vec3 c = vC.rgb*mix(uAmbSky*1.25, uAmbSky*.8 + uSunCol*.95, lit);
  // steam: brighter crowns and cooler bellies so it reads against clouds
  c = mix(c, vC.rgb*mix(uAmbSky*.95 + vec3(.02, .03, .06), uAmbSky*.7 + uSunCol*1.35, lit*smoothstep(-1., .2, vS.y + (n - .5)*.8)), vE.z);
  // firelight from below
  float under = vE.x*(1. - smoothstep(0., .4, vK))*smoothstep(.6, -.8, vS.y + (n - .5));
  c += vec3(1.6, .42, .08)*under;
  gl_FragColor = vec4(hdDim(hdFog(c, vW)), a);
}`;

const GLOW_V = /* glsl */`
attribute vec4 aA; attribute vec4 aB; attribute vec4 aC;
varying vec2 vQ; varying vec3 vC; varying float vKind;
void main(){
  vec3 c = aA.xyz; float r = aA.w, kind = aC.x, sd = aB.w, k = 1.;
  if (kind < .5) {
    k = .82 + .12*sin(uTime*1.7 + sd*6.) + .06*sin(uTime*4.3 + sd*9.);
  } else {
    float t = fract(uTime*aC.z + sd);
    c.y += t*aC.y;
    c.x += sin(t*6. + sd*40.)*(.3 + aC.y*.08) + uWind.x*t*t*aC.y*.4;
    c.z += cos(t*5. + sd*31.)*(.3 + aC.y*.08) + uWind.y*t*t*aC.y*.4;
    k = smoothstep(0., .1, t)*(1. - smoothstep(.5, 1., t))*(.7 + .3*sin(uTime*9. + sd*50.));
    r *= 1. - t*.5;
  }
  vec4 mv = viewMatrix*vec4(c, 1.);
  if (kind < .5) mv.z += min(r*.4, max(-mv.z - 1., 0.));
  float px = max(r, -mv.z*.0016);
  if (kind > .5) { k *= r/px; r = px; }
  k *= 1. - smoothstep(aC.w*.7, aC.w, -mv.z);
  mv.xy += position.xy*r;
  vQ = position.xy; vC = aB.rgb*k; vKind = kind;
  gl_Position = projectionMatrix*mv;
}`;
const GLOW_F = /* glsl */`
varying vec2 vQ; varying vec3 vC; varying float vKind;
void main(){
  float r = length(vQ);
  float a = max(1. - r, 0.);
  a = vKind < .5 ? a*a*(.6 + .8*a*a) : smoothstep(1., .3, r);
  gl_FragColor = vec4(hdDim(vC*a), 1.);
}`;

let smokeMat, glowMat;
const getSmoke = () => (smokeMat ||= shader({ transparent: true, depthWrite: false, vertexShader: SMOKE_V, fragmentShader: SMOKE_F }));
const getGlow = () => (glowMat ||= shader({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: GLOW_V, fragmentShader: GLOW_F }));

/** Collects emitters, then builds the batches. */
export function makeFx(seed = 21) {
  const R = rng(seed), q = Math.max(0.5, Math.min(1.2, QUALITY.k));
  const S = { aA: [], aB: [], aC: [], aD: [], aE: [] }, G = { aA: [], aB: [], aC: [] }, fires = [];
  const api = {
    /** o: { n, rise, drift, r0, r1, spread, speed, alpha, col, hard, heat, steam, far } */
    smoke(x, y, z, o = {}) {
      const n = Math.max(3, Math.round((o.n ?? 10) * q)), c = lin(o.col ?? 0xf4f0ec), ph = R();
      for (let i = 0; i < n; i++) {
        S.aA.push(x, y, z, i / n + ph);
        S.aB.push(o.rise ?? 6, o.drift ?? 4, o.r0 ?? 0.4, o.hard ?? 0.3);
        S.aC.push(o.spread ?? 0.3, o.r1 ?? 1.8, o.speed ?? 0.12, o.alpha ?? 0.5);
        S.aD.push(c[0], c[1], c[2], R() * 0.02 + Math.floor(R() * 50));
        S.aE.push(o.steam ? -o.steam : o.heat ?? 0, o.far ?? 160, R() * 2 - 1, R() * 2 - 1);
      }
    },
    glow(x, y, z, r, c, far = 160) { G.aA.push(x, y, z, r); G.aB.push(c[0], c[1], c[2], R()); G.aC.push(0, 0, 0, far); },
    embers(x, y, z, o = {}) {
      const n = Math.max(1, Math.round((o.n ?? 8) * q)), c = o.c || [3, 1.0, 0.2], sp = o.spread ?? 1;
      for (let i = 0; i < n; i++) {
        G.aA.push(x + (R() - 0.5) * 2 * sp, y, z + (R() - 0.5) * 2 * sp, (o.size ?? 0.05) * (0.6 + R() * 0.8));
        G.aB.push(c[0], c[1], c[2], R());
        G.aC.push(1, (o.rise ?? 3) * (0.6 + R() * 0.8), (o.speed ?? 0.25) * (0.7 + R() * 0.6), o.far ?? 90);
      }
    },
    fire(x, y, z, s = 1) { fires.push({ x, y, z, s }); },
    build() {
      const g = new THREE.Group(); g.name = 'cin-fx'; g.userData.noReflect = true;
      if (S.aA.length) g.add(batch(quads(S), getSmoke(), 'cin-smoke', 5));
      if (G.aA.length) g.add(batch(quads(G), getGlow(), 'cin-glow', 6));
      if (fires.length) g.add(makeFire(fires));
      return g;
    },
  };
  return api;
}

/** A one-shot ring of sparks for story events. */
export function makeBurst() {
  const n = 28, R = rng(4), A = [];
  for (let i = 0; i < n; i++) { const a = R() * 6.283, e = R() * 1.3; A.push(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e), 0.5 + R()); }
  const u = { uAt: { value: new THREE.Vector3() }, uT: { value: 1 }, uCol: { value: new THREE.Color(1, 0.6, 0.2) } };
  const m = batch(quads({ aA: A }), shader({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`uniform vec3 uAt; uniform float uT; attribute vec4 aA; varying vec2 vQ; varying float vK;
      void main(){ float t = 1. - (1. - uT)*(1. - uT); vec3 c = uAt + aA.xyz*t*aA.w*1.8 + vec3(0., t*.6 - uT*uT*.8, 0.);
      vec4 mv = viewMatrix*vec4(c, 1.); mv.xy += position.xy*.09*(1. - uT*.7)*aA.w; vQ = position.xy; vK = 1. - uT; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: /* glsl */`uniform vec3 uCol; varying vec2 vQ; varying float vK;
      void main(){ float a = max(1. - length(vQ), 0.); gl_FragColor = vec4(uCol*a*a*vK*4., 1.); }`,
  }), 'cin-burst', 7);
  m.visible = false;
  return {
    object: m,
    play(p, col = 0xffa040) { u.uAt.value.copy(p); u.uCol.value.set(col); u.uT.value = 0; m.visible = true; },
    update(dt) { if (!m.visible) return; u.uT.value = Math.min(1, u.uT.value + dt / 1.1); if (u.uT.value >= 1) m.visible = false; },
  };
}
