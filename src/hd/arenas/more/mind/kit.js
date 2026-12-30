import * as THREE from 'three';
import { clamp, damp } from '../../../../core.js';
import { toon, shader, U, POST, QUALITY } from '../../../shared.js';
import { Kit, curve, sag, chamferRect, circlePts } from '../../../town/kit.js';
import { surfaceArray } from '../../../town/tex.js';
import { waterMaterial } from '../../../water/material.js';
import { createReflection, reflecting } from '../../../water/reflect.js';

// Shared building blocks for the dojo and psychic arenas.
export { Kit, curve, sag, chamferRect, circlePts };

export const TAU = Math.PI * 2;
export const Q = QUALITY.k;
export const count = (n, min = 1) => Math.max(min, Math.round(n * Q));
export const seg = (n, min = 6) => Math.max(min, Math.round(n * clamp(0.5 + Q * 0.5, 0.6, 1.2)));
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const gl = (hex, k = 1) => { const c = new THREE.Color(hex); return `vec3(${(c.r * k).toFixed(4)},${(c.g * k).toFixed(4)},${(c.b * k).toFixed(4)})`; };
export const f = (v) => (+v).toFixed(4);

// ---------- layout frame ----------
// The idle camera looks through the foe toward a bearing about 0.3 rad west of north.
// `along` runs from the origin toward the landmark, `side` to screen right.
export const BEAR = 0.3;
const FX = -Math.sin(BEAR), FZ = -Math.cos(BEAR);
export const YAW = BEAR; // local +Z of a frame with this yaw faces the camera, local +X is screen right
export const at = (along, side = 0) => [FX * along - FZ * side, FZ * along + FX * side];
export const at3 = (along, y, side = 0) => { const [x, z] = at(along, side); return [x, y, z]; };
export const toFrame = (x, z) => [x * FX + z * FZ, -x * FZ + z * FX];
export const FRAME_GLSL = `vec2 frame(vec2 p){ return vec2(dot(p, vec2(${f(-FZ)},${f(FX)})), dot(p, vec2(${f(FX)},${f(FZ)}))); }`; // x side, y along
/** Point on a ring; angle 0 is the landmark, positive turns toward screen right. */
export const ring = (a, r, y = 0) => at3(Math.cos(a) * r, y, Math.sin(a) * r);
/** Yaw that turns local +Z toward the origin from ring angle `a`. */
export const faceIn = (a) => BEAR - a;
export const place = (K, a, r, y = 0, s = 1) => K.push(...ring(a, r, y), faceIn(a), 0, 0, s);
export const yawOf = (K) => { const e = K.M.elements; return Math.atan2(e[8], e[10]); };
export const w3 = (K, x, y, z) => K.world(x, y, z).toArray();

// ---------- surfaces ----------
export const M = { matte: 0, gloss: 1, metal: 2, glow: 3, cloth: 4, paper: 5, gem: 6, pulse: 7, tile: 8, lit: 9 };
export const mat = (K, c, layer = 'plain', fx = M.matte, k = 1) => { K.mat(c, layer, fx); K.k = k; return K; };
export const wood = (K, c) => mat(K, c, 'wood');
export const stone = (K, c, l = 'stone') => mat(K, c, l);
export const gloss = (K, c) => mat(K, c, 'plain', M.gloss);
export const metal = (K, c = 0xe8b048) => mat(K, c, 'plain', M.metal);
export const glow = (K, c, k = 1) => mat(K, c, 'plain', M.glow, k);
export const pulse = (K, c, k = 1) => mat(K, c, 'plain', M.pulse, k);
export const gem = (K, c, k = 1) => mat(K, c, 'plain', M.gem, k);

/**
 * Per-arena lighting extras shared by its materials.
 * lamps: [{x,y,z,r,c,i}] baked into a top-down light field.
 * key: [outside, r0, r1] share of key light reaching scenery beyond the court.
 * bounce: [r,g,b,height] light thrown up from below. haze: [start, density, max] with hazeCol.
 */
export function makeLight({ lamps = [], half = 64, yRange = [-10, 30], reach = 7, key = [1, 14, 30], bounce = [0, 0, 0, 1], bounceY = 0, haze = [60, 0, 0], hazeCol = [0, 0, 0], env = [0.5, 0.5, 0.7], envLo = [0.1, 0.1, 0.15] } = {}) {
  const N = 128, acc = new Float32Array(N * N * 5), data = new Uint8Array(N * N * 4), px = (2 * half) / N, c = new THREE.Color();
  for (const L of lamps) {
    c.set(L.c ?? 0xffa050); const I = L.i ?? 1;
    const i0 = clamp(Math.floor((L.x - L.r + half) / px), 0, N - 1), i1 = clamp(Math.ceil((L.x + L.r + half) / px), 0, N - 1);
    const j0 = clamp(Math.floor((L.z - L.r + half) / px), 0, N - 1), j1 = clamp(Math.ceil((L.z + L.r + half) / px), 0, N - 1);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const dx = (i + 0.5) * px - half - L.x, dz = (j + 0.5) * px - half - L.z, d2 = (dx * dx + dz * dz) / (L.r * L.r);
      if (d2 >= 1) continue;
      const v = (1 - d2) ** 2 * I, o = (j * N + i) * 5;
      acc[o] += c.r * v; acc[o + 1] += c.g * v; acc[o + 2] += c.b * v; acc[o + 3] += L.y * v * v; acc[o + 4] += v * v;
    }
  }
  for (let i = 0; i < N * N; i++) {
    for (let k = 0; k < 3; k++) data[i * 4 + k] = Math.round(Math.sqrt(clamp(acc[i * 5 + k] / 4, 0, 1)) * 255);
    const w = acc[i * 5 + 4]; data[i * 4 + 3] = w ? Math.round(clamp((acc[i * 5 + 3] / w - yRange[0]) / (yRange[1] - yRange[0]), 0, 1) * 255) : 0;
  }
  const t = new THREE.DataTexture(data, N, N); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  const v3 = (a) => ({ value: new THREE.Vector3(a[0], a[1], a[2]) });
  return {
    uLamp: { value: t }, uLampK: { value: new THREE.Vector4(0.5 / half, yRange[0], yRange[1] - yRange[0], reach) },
    uKey: { value: new THREE.Vector4(key[0], key[1], key[2], bounceY) }, uBounce: { value: new THREE.Vector4(...bounce) },
    uHaze: v3(haze), uHazeC: v3(hazeCol), uEnv: v3(env), uEnvLo: v3(envLo),
    uExcite: { value: 0 }, uPulse: { value: new THREE.Vector4(0, 0, 9, 0) },
  };
}

export const LIGHT_GLSL = /* glsl */`
uniform sampler2D uLamp; uniform vec4 uLampK; uniform vec4 uKey; uniform vec4 uBounce;
uniform vec3 uHaze; uniform vec3 uHazeC; uniform vec3 uEnv; uniform vec3 uEnvLo; uniform float uExcite; uniform vec4 uPulse;
vec3 lamps(vec3 w){
  vec4 t = textureLod(uLamp, w.xz*uLampK.x + .5, 0.);
  float dy = (w.y - (uLampK.y + t.a*uLampK.z))/uLampK.w;
  return t.rgb*t.rgb*4.*exp(-dy*dy)*(1.+uExcite*.5);
}
float keyAt(vec3 w){ return mix(1., uKey.x, smoothstep(uKey.y, uKey.z, length(w.xz))); }
vec3 bounceAt(vec3 w, vec3 n){ float k = 1.-smoothstep(0., uBounce.w, w.y-uKey.w); return uBounce.rgb*k*k*(.55-.45*n.y); }
vec3 hazeAt(vec3 c, vec3 w){ float d = length(w-cameraPosition); return mix(c, uHazeC, min(1.-exp(-max(d-uHaze.x,0.)*uHaze.y), uHaze.z)); }
float pulseAt(vec2 p){ float d = length(p-uPulse.xy)-uPulse.z*14.; return exp(-d*d/6.)*uPulse.w*(1.-smoothstep(.5,2.4,uPulse.z)); }
float aa(float e, float v, float w){ return smoothstep(e-w, e+w, v); }
float band(float v, float a, float b, float w){ return aa(a,v,w)*(1.-aa(b,v,w)); }
`;

const SWAY = `if (aS.y > 0.) { float ph = aS.w*6.283 + transformed.x*.35 + transformed.z*.3;
  float fl = sin(uTime*1.7+ph-transformed.y*.9)*.7 + sin(uTime*3.1+ph*1.7)*.3;
  transformed += vec3(fl, .1*fl, cos(uTime*1.3+ph-transformed.y*.7)*.8)*aS.y*(1.+uExcite); }`;

/**
 * One material for all Kit geometry of an arena.
 * o.vhead / o.vert / o.vnorm add motion for instanced floaters; o.fhead / o.frag extend the surface.
 */
export function surfMat(L, key, o = {}) {
  return toon({
    vertexColors: true, key: 'mind-' + key, soft: o.soft ?? 0.2, ramp: 0.02, amb: o.amb ?? 1.1, rim: o.rim ?? 0.12, shade: o.shade ?? 0xe8e4ff, side: THREE.FrontSide,
    uniforms: { ...L, uSurf: { value: surfaceArray() }, uLift: { value: o.lift ?? 0 } },
    vhead: `attribute vec4 aS; uniform float uExcite; uniform vec4 uPulse; varying vec4 vS; varying vec2 vT; ${o.vhead || ''}`,
    vnorm: o.vnorm || '',
    vert: `vS = aS; vT = uv; ${SWAY} ${o.vert || ''}`,
    fhead: `${LIGHT_GLSL} uniform highp sampler2DArray uSurf; uniform float uLift; varying vec4 vS; varying vec2 vT; ${o.fhead || ''}`,
    frag: /* glsl */`
      float fx = floor(vS.z+.5);
      vec3 tx = texture(uSurf, vec3(vT, floor(vS.x+.5))).rgb*1.25;
      vec4 macro = texture2D(uNoise, vHdW.xz*.045 + vHdW.y*.035);
      if (fx < 1.5 || fx == 4. || fx == 8. || fx == 9.) diffuseColor.rgb *= mix(tx, vec3(1.), .2)*(.92+macro.r*.16);
      if (fx == 8.) {
        // rows of round roof tiles
        float w = fwidth(vT.x)*9., fade = 1.-smoothstep(.25,.8,w);
        float r = abs(fract(vT.x*9.)-.5)*2., row = fract(vT.y*7.);
        diffuseColor.rgb *= mix(1., mix(1.25,.62,smoothstep(.3,1.,r))*mix(.8,1.05,smoothstep(0.,.3,row)), fade);
      }
      ${o.frag || ''}
    `,
    outc: /* glsl */`
      vec3 Vw = normalize(cameraPosition-vHdW);
      vec3 Nw = transformDirectionByInverseViewMatrix(normal, viewMatrix);
      float nv = max(dot(Nw,Vw),0.), fr = 1.-nv;
      vec3 alb = diffuseColor.rgb;
      float kk = max(keyAt(vHdW), uLift);
      vec3 lp = lamps(vHdW)*(.75+.25*Nw.y) + bounceAt(vHdW, Nw);
      vec3 c = reflectedLight.indirectDiffuse + reflectedLight.directDiffuse*kk + alb*lp;
      vec3 R = reflect(-Vw, Nw);
      if (fx == 1. || fx == 8.) {
        float s = pow(max(dot(Nw, normalize(Vw+uSunDir)),0.), fx == 1. ? 36. : 16.);
        c += (alb*.5+.3)*uSunCol*smoothstep(.3,.6,s)*.5*hdShadow*kk;
        c += uEnv*fr*fr*fr*(fx == 8. ? .5 : .35);
        c += lp*fr*fr*.25;
      } else if (fx == 2.) {
        float b = R.y*.8 + Nw.y*.5 + (macro.g-.5)*.5 + .2*sin(R.x*5.+R.z*3.+R.y*4.);
        vec3 g = mix(alb*alb*vec3(.55,.45,.5), alb*vec3(1.,.92,.8), smoothstep(-.5,.05,b));
        g = mix(g, mix(alb, vec3(1.,.95,.75), .35)*1.3, smoothstep(.35,.6,b)*.85);
        g *= mix(.72, 1.08, hdLit*kk);
        float s = pow(max(dot(Nw, normalize(Vw+uSunDir)),0.), 24.);
        g += mix(alb,vec3(1.),.5)*smoothstep(.35,.6,s)*.7 + alb*smoothstep(.6,.95,fr)*.25 + alb*lp*.2;
        c = mix(c, g, .9);
      } else if (fx == 3.) {
        c = alb*(1.3+1.2*nv*nv)*(.94+.06*sin(uTime*5.+vHdW.x*1.3+vHdW.z))*(1.+uExcite*.5);
      } else if (fx == 4.) {
        c += alb*(uAmbSky*.25 + lp*.3);
      } else if (fx == 5.) {
        // lamp-lit paper: hot core, deeper rim
        c = mix(alb*vec3(.9,.6,.6)*.9, mix(alb, vec3(1.,.9,.7), .35)*2.1, smoothstep(.1,.95,nv))*(.95+.05*sin(uTime*7.+vHdW.x*2.+vHdW.z))*(1.+uExcite*.4);
      } else if (fx == 6.) {
        float gl2 = smoothstep(.6,.85,sin(R.x*7.+R.y*10.+R.z*5.+uTime*.8)*.5+.5);
        float inner = texture2D(uNoise, (vHdW.xy+vHdW.z*.6)*.25 + vec2(0.,-uTime*.05)).b;
        c = alb*(.35+.6*nv+.5*inner) + alb*fr*fr*2.2 + mix(alb,vec3(1.),.6)*gl2*.35 + alb*uExcite;
      } else if (fx == 7.) {
        float run = .5+.5*sin(length(vHdW.xz)*.5 - vHdW.y*.8 - uTime*2.4 + vS.w*6.283);
        c = alb*(.9+1.1*run+1.6*uExcite+2.*pulseAt(vHdW.xz));
      } else if (fx == 9.) {
        c = max(c, alb*.75) + alb*.15;
      }
      outgoingLight = hazeAt(c, vHdW);
    `,
  });
}

export function kitMesh(K, m, { cast = false, receive = true, name = '', reflect = true } = {}) {
  const o = new THREE.Mesh(K.geometry(), m);
  o.castShadow = cast; o.receiveShadow = receive; o.name = name; o.matrixAutoUpdate = false;
  if (!reflect) o.userData.noReflect = true;
  return o;
}

/** A fully authored floor or ground surface with the shared light extras and optional mirror. */
export function floorMat(L, key, { fhead = '', outc, refl = null, ...rest }) {
  const R = refl ? refl.uniforms : { uRefl: { value: null }, uReflMat: { value: new THREE.Matrix4() }, uReflOn: { value: 0 } };
  return waterMaterial({
    key: 'mind-' + key, uniforms: { ...L, ...R, ...(rest.uniforms || {}) },
    fhead: `${LIGHT_GLSL} ${FRAME_GLSL}
      uniform sampler2D uRefl; uniform mat4 uReflMat; uniform float uReflOn;
      vec3 mirror(vec2 off, float lod, vec3 fallback){
        if (uReflOn < .5) return fallback;
        vec4 q = uReflMat*vec4(vHdW,1.); vec2 uv = q.xy/max(q.w,1e-4);
        return clamp(textureLod(uRefl, clamp(uv+off,.002,.998), lod).rgb, 0., 6.)/mix(vec3(1.), vec3(.28,.34,.5), uDim);
      }
      ${fhead}`,
    outc,
  });
}

export function makeMirror(y = 0) { return createReflection(y, () => true, Q >= 1); }
export function attachMirror(refl, mesh) {
  mesh.userData.noReflect = true;
  if (!refl) return;
  refl.attach(mesh);
  mesh.onBeforeRender = () => { if (!reflecting()) refl.attach(mesh); };
}

/** Sky dome drawn behind everything. `body` fills `vec3 c` from direction `d`. */
export function skyDome(body, uniforms = {}, head = '') {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1500, 48, 24), shader({
    side: THREE.BackSide, depthWrite: false, uniforms,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 vD; ${head}
      float stars(vec3 d, float sc, float dens){
        vec3 q = d*sc, i = floor(q), fq = fract(q)-.5;
        float h = fract(sin(dot(i, vec3(12.9898,78.233,37.719)))*43758.5453);
        vec3 o = (vec3(fract(h*13.1),fract(h*71.7),fract(h*37.3))-.5)*.5;
        float s = max(1.-length(fq-o)*4., 0.);
        return step(1.-dens,h)*s*s*(.6+.4*sin(uTime*(1.+fract(h*91.)*3.)+h*100.));
      }
      void main(){ vec3 d = normalize(vD); vec3 c = vec3(0.); ${body} gl_FragColor = vec4(hdDim(max(c,0.)),1.); }`,
  }));
  m.frustumCulled = false; m.renderOrder = 1000; m.name = 'sky';
  return m;
}

/** Wires excitement, impact pulses and per-frame work into the arena. */
export function drive(A, L, { refl = null, tick = null } = {}) {
  let ex = 0;
  const hit = (x, z, s) => {
    const p = L.uPulse.value;
    if (p.z > 0.4) p.set(x, z, 0, clamp(s, 0.4, 1.5));
    ex = Math.min(1.2, Math.max(ex, 0.35 * s + 0.2));
  };
  A.cheer = (v = 1) => { ex = Math.max(ex, Math.min(1.3, v)); };
  A.water = { ripple: hit, setReflections: (on) => { if (refl) refl.enabled = !!on; } };
  A.waterCarry = false;
  A.updaters.push((dt, t, cam) => {
    dt = dt > 0 ? dt : 0;
    if (U.uWave.value.w > 0 || POST.impact > 0.3) ex = Math.max(ex, 0.7);
    ex = damp(ex, 0, 0.7, dt);
    L.uExcite.value = damp(L.uExcite.value, ex, 5, dt);
    L.uPulse.value.z = Math.min(9, L.uPulse.value.z + dt);
    tick?.(dt, t, cam, L.uExcite.value);
  });
}

// ---------- geometry helpers ----------
/** Flat-shaded triangle facing away from `ctr`. */
export function facet(K, a, b, c, ctr, k = 1) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  if (nx * (a[0] - ctr[0]) + ny * (a[1] - ctr[1]) + nz * (a[2] - ctr[2]) < 0) { nx = -nx; ny = -ny; nz = -nz; }
  K.face([a, b, c], [nx, ny, nz], k);
}
/** Faceted bipyramid crystal along Y. */
export function crystal(K, r, up, down = up, n = 6, mid = 0) {
  const ctr = [0, 0, 0], P = (i, y) => { const a = (i / n) * TAU; return [Math.cos(a) * r, y, Math.sin(a) * r]; };
  for (let i = 0; i < n; i++) {
    const k = 0.75 + 0.5 * (((i * 7) % n) / n);
    facet(K, P(i, mid), P(i + 1, mid), [0, mid + up, 0], ctr, k);
    facet(K, P(i, -mid), P(i + 1, -mid), [0, -mid - down, 0], ctr, k * 0.85);
    if (mid > 0) { facet(K, P(i, -mid), P(i + 1, -mid), P(i + 1, mid), ctr, k); facet(K, P(i, -mid), P(i + 1, mid), P(i, mid), ctr, k); }
  }
}
/** Horizontal ring (torus lying flat). */
export function hoop(K, x, y, z, R, r, n = 32, rs = 6) { K.push(x, y, z, 0, Math.PI / 2); K.torus(0, 0, 0, R, r, n, rs); K.pop(); }
/** Annulus in the XY plane with a chamfered rectangular section. */
export function annulus(K, r0, r1, d, n = 48, o = {}) {
  const b = Math.min(o.b ?? d * 0.2, (r1 - r0) * 0.4), h = d / 2;
  K.push(0, 0, 0, 0, Math.PI / 2);
  K.lathe(0, 0, 0, [[r0, -h + b], [r0 + b, -h], [r1 - b, -h], [r1, -h + b], [r1, h - b], [r1 - b, h], [r0 + b, h], [r0, h - b], [r0, -h + b]], n, o);
  K.pop();
}
