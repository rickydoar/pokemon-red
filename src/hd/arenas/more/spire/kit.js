import * as THREE from 'three';
import { clamp, damp, rng } from '../../../../core.js';
import { toon, shader, QUALITY, U, POST } from '../../../shared.js';
import { CKit, F as CF, Atlas, FONT, rgb, mix, mul, roundRect, archPts, circlePts, curve, sag, part } from '../../../rooms/civic/kit.js';
import { Flora, floraMat, floraDepth } from '../../../rooms/civic/flora.js';
import { surfaceArray } from '../../../town/tex.js';
import { waterMaterial } from '../../../water/material.js';
import { createReflection } from '../../../water/reflect.js';

// Shared building blocks for the tower and office arenas.
export { CKit, Atlas, FONT, rgb, mix, mul, roundRect, archPts, circlePts, curve, sag, part, Flora };
export const PI = Math.PI, TAU = Math.PI * 2;
export const Q = QUALITY.k;
export const count = (n, min = 1) => Math.max(min, Math.round(n * Q));
export const seg = (n, min = 5) => Math.max(min, Math.round(n * clamp(0.5 + 0.5 * Q, 0.65, 1.2)));
export const gl = (hex, k = 1) => { const c = new THREE.Color(hex); return `vec3(${(c.r * k).toFixed(4)},${(c.g * k).toFixed(4)},${(c.b * k).toFixed(4)})`; };
export const f2 = (v) => v.toFixed(3);

// Surface kinds. 0..9 match the civic kit so its props drop in.
export const F = { ...CF, rack: 10, screen: 11, ashlar: 12, run: 13, wax: 14, slats: 15 };

// ---------------------------------------------------------------- view frame
// Both arenas are laid out facing the idle camera: local +X is screen right, local -Z lies behind the foe.
export const YAW = 0.3;
const CS = Math.cos(YAW), SN = Math.sin(YAW);
export const W = (x, y, z) => [x * CS + z * SN, y, -x * SN + z * CS];
export const W3 = (x, y, z) => new THREE.Vector3(...W(x, y, z));
/** Direction in the view frame, as a world vector. */
export const Wd = (x, y, z) => W3(x, y, z).normalize();
/** Bearing in the view frame: 0 straight ahead, positive to the right. */
export const at = (a, r, y = 0) => [Math.sin(a) * r, y, -Math.cos(a) * r];
/** Rotation that turns local +Z toward the origin from bearing a. */
export const inward = (a) => -a;
const FRAME_GLSL = `vec2 spFrame(vec2 p){ return vec2(p.x*${CS.toFixed(5)} - p.y*${SN.toFixed(5)}, p.x*${SN.toFixed(5)} + p.y*${CS.toFixed(5)}); }`;

// ---------------------------------------------------------------- lighting field
const MAXB = 8;

/**
 * Per-arena lighting shared by every surface.
 * lights: [{x,y,z,r,c,i}] in world space, baked into a top-down field.
 * beams: [{o:[x,y,z] bottom center of a window, r:[x,z] unit across, d:[x,y,z] travel dir, w, h, arch, bars, k}]
 * key: [base, r0, r1, outer] share of the key light reaching scenery by distance from the center.
 * up: [y0, y1, k] darkening toward the ceiling. fog: [start, density, max, height falloff].
 */
export function makeField({ lights = [], beams = [], half = 44, reach = 6, flicker = 0, key = [1, 10, 20, 1], up = [10, 30, 1], fog = [20, 0.02, 0.6, 0], fogCol = 0x000000, beamCol = [1, 1, 1], rimCol = [0, 0, 0], rimDir = [0, 0, -1], env = [0x8090a0, 0x404050], gain = 4 } = {}) {
  const N = Q < 0.6 ? 96 : 160, data = new Uint8Array(N * N * 4), acc = new Float32Array(N * N * 5);
  const cell = (2 * half) / N;
  for (const L of lights) {
    const c = rgb(L.c), I = L.i ?? 1;
    const i0 = Math.max(0, Math.floor((L.x - L.r + half) / cell)), i1 = Math.min(N - 1, Math.ceil((L.x + L.r + half) / cell));
    const j0 = Math.max(0, Math.floor((L.z - L.r + half) / cell)), j1 = Math.min(N - 1, Math.ceil((L.z + L.r + half) / cell));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const dx = (i + 0.5) * cell - half - L.x, dz = (j + 0.5) * cell - half - L.z, d2 = (dx * dx + dz * dz) / (L.r * L.r);
      if (d2 >= 1) continue;
      const v = (1 - d2) ** 2 * I, o = (j * N + i) * 5;
      acc[o] += c[0] * v; acc[o + 1] += c[1] * v; acc[o + 2] += c[2] * v; acc[o + 3] += L.y * v * v; acc[o + 4] += v * v;
    }
  }
  for (let i = 0; i < N * N; i++) {
    for (let k = 0; k < 3; k++) data[i * 4 + k] = Math.sqrt(clamp(acc[i * 5 + k] / gain, 0, 1)) * 255;
    data[i * 4 + 3] = clamp(acc[i * 5 + 4] ? acc[i * 5 + 3] / acc[i * 5 + 4] / 32 : 0, 0, 1) * 255;
  }
  const t = new THREE.DataTexture(data, N, N); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  const bO = [], bR = [], bD = [], bS = [];
  for (let i = 0; i < MAXB; i++) {
    const b = beams[i];
    if (!b) { bO.push(new THREE.Vector4()); bR.push(new THREE.Vector4(1, 0, 1, 0)); bD.push(new THREE.Vector4(0, -1, 0, 0)); bS.push(new THREE.Vector4()); continue; }
    const d = new THREE.Vector3(...b.d).normalize();
    bO.push(new THREE.Vector4(...b.o, b.w / 2)); bR.push(new THREE.Vector4(b.r[0], b.r[1], b.h, b.arch ?? 1));
    bD.push(new THREE.Vector4(d.x, d.y, d.z, b.len ?? 60)); bS.push(new THREE.Vector4(b.bars ?? 2, b.rows ?? 3, b.k ?? 1, 0));
  }
  const col = (c) => ({ value: Array.isArray(c) ? new THREE.Color().setRGB(...c) : new THREE.Color(c) });
  return {
    uSpF: { value: t }, uSpFK: { value: new THREE.Vector4(0.5 / half, gain, reach, flicker) },
    uSpKey: { value: new THREE.Vector4(...key) }, uSpUp: { value: new THREE.Vector3(...up) },
    uSpFog: { value: new THREE.Vector4(...fog) }, uSpFogC: col(fogCol),
    uSpBO: { value: bO }, uSpBR: { value: bR }, uSpBD: { value: bD }, uSpBS: { value: bS }, uSpBC: col(beamCol),
    uSpRim: col(rimCol), uSpRimD: { value: new THREE.Vector3(...rimDir).normalize() },
    uSpEnvA: col(env[0]), uSpEnvB: col(env[1]),
    uExcite: { value: 0 },
  };
}

export const FIELD_GLSL = /* glsl */`
uniform sampler2D uSpF; uniform vec4 uSpFK; uniform vec4 uSpKey; uniform vec3 uSpUp; uniform vec4 uSpFog; uniform vec3 uSpFogC;
uniform vec4 uSpBO[${MAXB}]; uniform vec4 uSpBR[${MAXB}]; uniform vec4 uSpBD[${MAXB}]; uniform vec4 uSpBS[${MAXB}]; uniform vec3 uSpBC;
uniform vec3 uSpRim; uniform vec3 uSpRimD; uniform vec3 uSpEnvA; uniform vec3 uSpEnvB; uniform float uExcite;
${FRAME_GLSL}
float spAA(float e, float v, float w){ return smoothstep(e-w, e+w, v); }
float spBand(float d, float hw, float w){ return 1.-smoothstep(hw-w, hw+w, abs(d)); }
vec3 spLocal(vec3 w){
  vec4 f = textureLod(uSpF, w.xz*uSpFK.x+.5, 0.);
  float dy = (w.y - f.a*32.)/uSpFK.z;
  float fl = 1. - uSpFK.w*(.5+.5*sin(uTime*8.3+w.x*.6)*sin(uTime*5.1+w.z*.8));
  return f.rgb*f.rgb*uSpFK.y*exp(-dy*dy)*fl*(1.+uExcite*.5);
}
float spKey(vec3 w){ return mix(uSpKey.x, uSpKey.w, smoothstep(uSpKey.y, uSpKey.z, length(w.xz))); }
float spUp(vec3 w){ return mix(1., uSpUp.z, smoothstep(uSpUp.x, uSpUp.y, w.y)); }
// Light thrown through the windows, with their mullions.
vec3 spBeam(vec3 w, vec3 n){
  float acc = 0.;
  for (int i = 0; i < ${MAXB}; i++) {
    vec4 D = uSpBD[i]; if (D.w <= 0.) break;
    vec4 O = uSpBO[i], R = uSpBR[i], S = uSpBS[i];
    vec2 pn = vec2(-R.y, R.x);
    vec3 q = w - O.xyz;
    float dn = dot(D.xz, pn);
    float t = dot(q.xz, pn)/dn;
    if (t < .2 || t > D.w) continue;
    vec3 p = q - D.xyz*t;
    float x = dot(p.xz, R.xy), y = p.y, hw = O.w;
    if (abs(x) > hw+1. || y < -1. || y > R.z+1.) continue;
    float rise = hw*R.w*1.5, sy = R.z - rise;
    float lim = y > sy && rise > 0. ? hw*sqrt(max(1.-pow((y-sy)/rise, 1.6), 0.)) : hw;
    float soft = .06 + t*.012;
    float m = smoothstep(-soft, soft, min(lim-abs(x), min(y, R.z-y)));
    if (m <= 0.) continue;
    vec2 g = vec2((x/hw*.5+.5)*S.x, y/R.z*S.y);
    vec2 e = abs(fract(g+.5)-.5)*vec2(2.*hw/S.x, R.z/S.y);
    m *= mix(.15, 1., smoothstep(.04, .1+soft*1.5, min(e.x, e.y)));
    m *= 1.-smoothstep(D.w*.6, D.w, t);
    acc += m*S.z*smoothstep(-.15, .35, dot(n, -D.xyz));
  }
  return uSpBC*min(acc, 1.4);
}
vec3 spFog(vec3 c, vec3 w){
  float d = length(w-cameraPosition);
  float f = min(1.-exp(-max(d-uSpFog.x,0.)*uSpFog.y), uSpFog.z);
  f *= 1. + uSpFog.w*(1.-smoothstep(0.,6.,w.y));
  return mix(c, uSpFogC, min(f, 1.));
}
vec3 civLights(vec3 w, vec3 n){ return spLocal(w) + spBeam(w, n); }
vec3 civHaze(vec3 c, vec3 w){ return spFog(c*spUp(w), w); }
`;

/** One material for all static architecture and props. Works with instancing. */
export function spireMat(U0, { amb = 1.05, rim = 0.1, shade = 0xe0e0ff, ashlar = [2.2, 1.1], moss = 0, mossCol = 0x5a7a70, glow = 1 } = {}) {
  return toon({
    vertexColors: true, key: 'spire-main', soft: 0.18, ramp: 0.02, amb, rim, shade,
    uniforms: { ...U0, uSurf: { value: surfaceArray() }, uSpA: { value: new THREE.Vector4(ashlar[0], ashlar[1], moss, glow) }, uSpMoss: { value: new THREE.Color(mossCol) } },
    vhead: 'attribute vec4 aS; varying vec4 vS; varying vec2 vT; varying vec3 vNw; uniform float uExcite;',
    vert: /* glsl */`
      vS = aS; vT = uv;
      vec3 spP = position; vec3 spN = objectNormal;
      #ifdef USE_INSTANCING
        spP = (instanceMatrix*vec4(position,1.)).xyz; spN = mat3(instanceMatrix)*objectNormal;
        vS.w += fract(instanceMatrix[3].x*.137 + instanceMatrix[3].z*.291);
      #endif
      vNw = normalize(mat3(modelMatrix)*spN);
      if (aS.y > 0.) {
        float ph = aS.w*6.283 + spP.x*.5 + spP.z*.4;
        float a = aS.y*(1.4 + uExcite*1.5);
        transformed.x += a*(sin(uTime*1.3+ph-spP.y*.8)*.7 + sin(uTime*2.7+ph*1.7+spP.y*1.6)*.3);
        transformed.z += a*.8*sin(uTime*1.1+ph*1.3-spP.y*.7);
        transformed.y += a*.2*sin(uTime*2.1+ph);
      }`,
    fhead: `uniform highp sampler2DArray uSurf; uniform vec4 uSpA; uniform vec3 uSpMoss; varying vec4 vS; varying vec2 vT; varying vec3 vNw; ${FIELD_GLSL}`,
    frag: /* glsl */`
      float fx = floor(vS.z+.5);
      vec3 Nw0 = normalize(vNw);
      vec2 aP = abs(Nw0.y) > .7 ? vHdW.xz : vec2(dot(vHdW.xz, normalize(vec2(-Nw0.z, Nw0.x)+1e-5)), vHdW.y);
      float aW = max(length(fwidth(vHdW))*.7, 1e-4);
      vec3 tx = texture(uSurf, vec3(vT, floor(vS.x+.5))).rgb*1.25;
      vec4 nz = texture2D(uNoise, aP*.07 + vS.w);
      vec3 alb = diffuseColor.rgb;
      if (fx < 2.5 || fx == 4. || fx == 5. || fx == 8. || fx == 9. || fx == 12.) alb *= tx*(.93+nz.r*.14);
      if (fx == 8.) {
        float n = texture2D(uNoise, aP*.13).g;
        alb *= 1. - (1.-smoothstep(0., .06, abs(sin((aP.x*.7+aP.y)*1.6+n*8.))))*.13;
      } else if (fx == 12.) {
        vec2 b = aP/uSpA.xy; float row = floor(b.y); b.x += mod(row,2.)*.5 + hdHash(vec2(row,3.))*.35;
        vec2 id = floor(b), fr = fract(b); vec2 e = min(fr,1.-fr)*uSpA.xy; float ed = min(e.x,e.y);
        float fade = 1.-smoothstep(.06,.25,aW);
        alb *= .86+.28*hdHash(mod(id,211.)+7.);
        alb *= 1.+.12*(1.-smoothstep(.04,.2,ed))*fade*step(.5,fr.y);
        alb *= 1.-.45*(1.-spAA(.035, ed, aW))*fade;
      } else if (fx == 15.) {
        float g = fract(aP.x*2.5), fade = 1.-smoothstep(.03,.15,aW);
        alb *= mix(1., mix(.45,1.,spAA(.18,g,aW*2.5))*(.92+.16*hdHash(vec2(floor(aP.x*2.5),1.))), fade);
      }
      if (uSpA.z > 0. && (fx == 0. || fx == 12.) && vS.x > 3.5 && vS.x < 5.5) {
        // grime creeping up from the floor and lichen on ledges
        float g = (1.-smoothstep(0., 1.6, vHdW.y + (nz.g-.5)*1.6))*.8 + smoothstep(.6,.9,Nw0.y)*smoothstep(.5,.65,nz.g)*.7;
        alb = mix(alb, uSpMoss*(.7+.6*nz.a), clamp(g,0.,1.)*uSpA.z);
      }
      diffuseColor.rgb = alb;
    `,
    outc: /* glsl */`
      vec3 Vw = normalize(cameraPosition-vHdW);
      vec3 Nw = transformDirectionByInverseViewMatrix(normal, viewMatrix);
      float nv = max(dot(Nw,Vw),0.), fr = 1.-nv;
      float kk = spKey(vHdW);
      vec3 loc = spLocal(vHdW)*(.75+.25*Nw.y) + spBeam(vHdW, Nw);
      vec3 c = (reflectedLight.indirectDiffuse + reflectedLight.directDiffuse*kk)*spUp(vHdW) + alb*loc;
      c += (alb*.7+.12)*uSpRim*smoothstep(.5,.8,fr)*smoothstep(-.2,.6,dot(Nw,uSpRimD));
      vec3 R = reflect(-Vw, Nw);
      if (fx == 1. || fx == 8.) {
        vec3 H = normalize(Vw+uSunDir);
        float s = pow(max(dot(Nw,H),0.), 40.);
        float env = smoothstep(.5,.7,R.y)*.12 + spBand(R.y-.15,.06,.04)*.08;
        c += (alb*.6+.4)*smoothstep(.35,.6,s)*(fx == 8. ? .25 : .5)*hdShadow*kk + (alb*.5+.5)*(fr*fr*.22+env);
      } else if (fx == 2.) {
        float band = smoothstep(-.25,.5,R.y)*.6 + smoothstep(.7,.9,sin(R.x*4.+R.z*3.+vHdW.y*.7))*.3;
        vec3 H = normalize(Vw+uSunDir);
        float s = pow(max(dot(Nw,H),0.), 24.);
        c = c*(.6+band*.8) + alb*mix(uSpEnvB,uSpEnvA,band)*.35 + (alb*.8+.25)*smoothstep(.4,.65,s)*.7*hdShadow*kk + alb*fr*fr*.4 + alb*loc*.4;
      } else if (fx == 3.) {
        c = alb*(.85+.35*nv)*uSpA.w*(1.+uExcite*.5);
      } else if (fx == 4.) {
        c += alb*fr*fr*.3;
      } else if (fx == 5.) {
        c += alb*uSunCol*.1*hdShadow*kk;
      } else if (fx == 6.) {
        c = mix(c, alb, .8);
      } else if (fx == 7.) {
        c = alb*(.8+.25*sin(uTime*2.2+vS.w*6.283+vHdW.y*.4))*uSpA.w*(1.+uExcite*1.2);
      } else if (fx == 10.) {
        // server rack front: vT in meters, alb tints the lights
        vec2 p = vT;
        float rowH = .32, ry = floor(p.y/rowH), fy = fract(p.y/rowH);
        float h = hdHash(vec2(ry, floor(vS.w*97.)));
        float fade = 1.-smoothstep(.02,.09,aW);
        vec3 body = vec3(.035,.04,.065)*(.7+.6*h);
        float gap = spAA(.06, fy, aW/rowH)*(1.-spAA(.94, fy, aW/rowH));
        body *= mix(.3, 1., gap);
        vec3 led = vec3(0.);
        float kind = floor(h*4.);
        if (kind < 1.) {
          // drive bays with status lights
          vec2 g = vec2(p.x/.16, fy); float id = floor(g.x); vec2 f = vec2(fract(g.x), fy);
          body *= .75+.5*step(.12,f.x);
          float on = step(.25, hdHash(vec2(id+ry*13., floor(uTime*(1.5+h*4.)+id*.37))));
          led = (hdHash(vec2(id,ry)) > .85 ? vec3(1.,.55,.15) : alb)*spBand(f.x-.5,.16,.06)*spBand(f.y-.72,.07,.04)*(.25+on*2.2);
        } else if (kind < 2.) {
          // switch ports
          vec2 g = vec2(p.x/.09, fy*3.); vec2 id = floor(g), f = fract(g);
          float on = step(.45, hdHash(id+vec2(ry*7., floor(uTime*6.+h*9.))));
          led = mix(alb, vec3(.3,1.,.6), step(.6,h*4.-1.))*spBand(f.x-.5,.22,.1)*spBand(f.y-.5,.2,.1)*step(1.,g.y)*(.15+on*1.8);
        } else if (kind < 3.) {
          // light bar
          float run = .5+.5*sin(p.x*3.-uTime*3.+h*20.);
          led = alb*spBand(fy-.5,.08,.05)*(.6+1.4*run);
          body += .03*step(.5,fract(p.x*12.));
        } else {
          body *= .6+.6*step(.5,fract(fy*6.));
          led = alb*spBand(fract(p.x/1.2)-.1,.03,.02)*spBand(fy-.5,.1,.05)*2.;
        }
        led = mix(alb*.28, led, fade);
        c = body*(uAmbSky*1.2 + loc + uSunCol*.25*kk) + led*uSpA.w*(1.+uExcite*1.5) + uSpEnvA*fr*fr*.12;
      } else if (fx == 11.) {
        // animated display: vT in 0..1
        vec2 p = vT; float sd = floor(vS.w*50.);
        vec3 s = alb*.12*(.6+.6*p.y);
        vec2 gr = abs(fract(p*vec2(16.,10.))-.5);
        s += alb*.06*step(.46,max(gr.x,gr.y));
        float mode = mod(sd,3.);
        if (mode < 1.) {
          float i = floor(p.x*14.), f = fract(p.x*14.);
          float v = .25+.5*(.5+.5*sin(uTime*1.3+i*1.7+sd))*(.5+.5*hdHash(vec2(i,sd)));
          s += alb*1.3*step(.2,f)*step(f,.8)*step(p.y,v)*step(.12,p.y)*(.5+p.y);
        } else if (mode < 2.) {
          float y = .5+.18*sin(p.x*7.+uTime*1.5+sd)+.08*sin(p.x*17.-uTime*2.);
          s += alb*(2.*(1.-smoothstep(.0,.025,abs(p.y-y))) + .35*step(p.y,y)*p.y);
          float y2 = .45+.12*sin(p.x*5.-uTime+sd*2.);
          s += vec3(1.,.6,.3)*1.2*(1.-smoothstep(.0,.015,abs(p.y-y2)));
        } else {
          vec2 q = (p-vec2(.3,.5))*vec2(1.7,1.); float r = length(q), a = fract(atan(q.y,q.x)/6.2832+uTime*.1);
          s += alb*1.5*spBand(r-.3,.05,.01)*step(a,.72) + alb*.8*spBand(r-.17,.025,.01)*step(fract(a*2.+.3),.6);
          float i = floor(p.y*9.), f = fract(p.y*9.);
          s += alb*step(.58,p.x)*step(p.x,.62+.3*hdHash(vec2(i,sd+floor(uTime*.7))))*step(.35,f)*step(f,.7)*step(.1,p.y)*step(p.y,.9);
        }
        s *= .92+.08*sin(p.y*120.);
        c = s*uSpA.w*(1.+uExcite*.8) + uSpEnvA*fr*.08;
      } else if (fx == 13.) {
        float run = .5+.5*sin(dot(vHdW, vec3(.45,.6,.35)) - uTime*2.6);
        c = alb*(.7+.8*run*run)*uSpA.w*(1.+uExcite*1.4);
      } else if (fx == 14.) {
        // candle wax, lit from the flame above
        c = c*.55 + alb*vec3(.75,.5,.28)*(.35+.5*clamp(vS.w,0.,1.5));
      }
      outgoingLight = spFog(max(c, vec3(0.)), vHdW);
    `,
  });
}

/** Painted signs and screens from an atlas. aS.z: 0 lit, 1 self-lit. */
export function decalMat(U0, map) {
  return toon({
    map, vertexColors: true, key: 'spire-decal', soft: 0.2, amb: 1.1, uniforms: { ...U0 },
    vhead: 'attribute vec4 aS; varying float vMode;', vert: 'vMode = aS.z;',
    fhead: `varying float vMode; ${FIELD_GLSL}`,
    outc: `vec3 Nw = transformDirectionByInverseViewMatrix(normal, viewMatrix);
      outgoingLight = vMode > .5 ? diffuseColor.rgb*(1.+uExcite*.4) : max(outgoingLight + diffuseColor.rgb*civLights(vHdW,Nw), diffuseColor.rgb*.4);
      outgoingLight = spFog(outgoingLight, vHdW);`,
  });
}

export function foliage(geo, U0, cast = false) {
  const m = floraMat(U0, FIELD_GLSL);
  m.customProgramCacheKey = () => 'hd|spire-flora|k';
  const o = new THREE.Mesh(geo, m); o.castShadow = cast; o.receiveShadow = cast; o.name = 'spire-flora';
  if (cast) o.customDepthMaterial = floraDepth();
  return o;
}

/**
 * Fully authored floor. `body` runs in the fragment stage with p (world xz), q (view frame), r, a, aa, V, dist
 * and must set `col`. Available: sh (shadow), amb, sun, loc, beam, refl(off, lod).
 */
export function floorMesh(geo, U0, { key, head = '', body, uniforms = {}, reflect = false }) {
  const refl = reflect ? createReflection(0, () => true, Q >= 1) : null;
  const ru = refl ? refl.uniforms : { uRefl: { value: null }, uReflMat: { value: new THREE.Matrix4() }, uReflOn: { value: 0 } };
  const mat = waterMaterial({
    key: 'spire-floor-' + key, fog: false, uniforms: { ...U0, ...ru, ...uniforms },
    fhead: `${FIELD_GLSL}
      uniform sampler2D uRefl; uniform mat4 uReflMat; uniform float uReflOn;
      vec3 spRefl(vec2 off, float lod){ vec4 q = uReflMat*vec4(vHdW,1.); vec2 uv = q.xy/max(q.w,1e-4);
        return clamp(textureLod(uRefl, clamp(uv+off,.002,.998), lod).rgb, 0., 5.)/mix(vec3(1.),vec3(.28,.34,.5),uDim); }
      ${head}`,
    outc: `vec2 p = vHdW.xz, q = spFrame(p); float r = length(p), a = atan(q.y, q.x);
      vec3 toC = cameraPosition-vHdW; float dist = length(toC); vec3 V = toC/max(dist,1e-4);
      float aa = max(length(fwidth(p))*.7, .002);
      float sh = hdShadow; vec3 amb = uAmbSky, sun = uSunCol*.95, up = vec3(0.,1.,0.);
      vec3 loc = spLocal(vHdW), beam = spBeam(vHdW, up);
      float fres = pow(1.-max(V.y,0.), 4.);
      vec3 col = vec3(0.);
      ${body}
      outgoingLight = spFog(max(col, vec3(0.)), vHdW);`,
  });
  const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; m.name = 'spire-floor'; m.userData.noReflect = true;
  return { mesh: m, u: mat.userData.u, refl };
}

// ---------------------------------------------------------------- assembly
/** Collects geometry in the view frame. */
export class Stage {
  constructor(seed) {
    this.R = rng(seed);
    this.K = new CKit(seed);     // casts shadows
    this.S = new CKit(seed + 1); // shell, casts none
    this.T = new CKit(seed + 2); // decals
    this.G = new CKit(seed + 3); // glass
    this.kits = [this.K, this.S, this.T, this.G];
    for (const k of this.kits) k.push(0, 0, 0, YAW);
    this.K.flora = new Flora(this.K, seed + 4);
    this.T.m(0xffffff);
    this.lights = []; this.beams = []; this.halos = []; this.flames = []; this.shafts = []; this.motes = [];
    this.inst = [];
  }
  rnd(a, b) { return a + (b - a) * this.R(); }
  push(x, y, z, ry = 0, rx = 0, rz = 0, s = 1) { for (const k of this.kits) k.push(x, y, z, ry, rx, rz, s); }
  pop() { for (const k of this.kits) k.pop(); }
  /** Run fn at bearing a, radius r, facing the center. */
  ring(a, r, fn, y = 0) { const [x, , z] = at(a, r); this.push(x, y, z, inward(a)); fn(); this.pop(); }
  w(x, y, z) { return this.K.world(x, y, z).toArray(); }
  wdir(x, y, z) { const o = this.K.world(0, 0, 0), p = this.K.world(x, y, z); return p.sub(o).normalize().toArray(); }
  light(x, y, z, r, c, i = 1) { const [X, Y, Z] = this.w(x, y, z); this.lights.push({ x: X, y: Y, z: Z, r, c, i }); }
  halo(x, y, z, r, c, k = 0.3, o = {}) { const [X, Y, Z] = this.w(x, y, z); this.halos.push({ x: X, y: Y, z: Z, r, c: mul(c, k), ...o }); }
  flame(x, y, z, s, c = 0xffa040, o = {}) { const [X, Y, Z] = this.w(x, y, z); this.flames.push({ x: X, y: Y, z: Z, s, c: rgb(c), ...o }); }
  shaft(a, b, w0, w1, c, k = 0.2) { this.shafts.push({ a: this.w(...a), b: this.w(...b), w0, w1, c: mul(c, k) }); }
  mote(x, y, z, s, c, k = 1.5, o = {}) { const [X, Y, Z] = this.w(x, y, z); this.motes.push({ x: X, y: Y, z: Z, s, c: mul(c, k), ...o }); }
  /** Window light: opening centered at local x, sill y, plane z; light travels along local dir. */
  beam(x, y, z, w, h, dir, o = {}) {
    const d = this.wdir(...dir), r = this.wdir(1, 0, 0);
    this.beams.push({ o: this.w(x, y, z), r: [r[0], r[2]], d, w, h, ...o });
  }
  decal(rect, x, y, z, w, h, mode = 0, k = 1) { this.T.fx = mode; this.T.c = [k, k, k]; this.T.quadUV(rect, x, y, z, w, h); }
  glass(pts, col = 0xcfe8ff) {
    const G = this.G; G.c = rgb(col);
    const a = new THREE.Vector3(...pts[0]), b = new THREE.Vector3(...pts[1]), c = new THREE.Vector3(...pts[2]);
    const n = b.sub(a).cross(c.sub(a)).normalize(); G.face(pts, [n.x, n.y, n.z]);
  }
  /** Instance a template under the current transform. */
  place(geo, tint = 1, cast = true) {
    let e = this.inst.find((i) => i.geo === geo);
    if (!e) this.inst.push((e = { geo, list: [], cast }));
    e.list.push({ m: this.K.M.clone(), c: typeof tint === 'number' ? [tint, tint, tint] : rgb(tint) });
  }
  mount(scene, U0, mat, { glass } = {}) {
    const add = (k, m, cast, recv, name, order = 0) => {
      if (!k.n) return null;
      const o = new THREE.Mesh(k.geometry(), m); o.castShadow = cast; o.receiveShadow = recv; o.name = name; o.renderOrder = order; o.matrixAutoUpdate = false;
      scene.add(o); k.release(); return o;
    };
    const fl = this.K.flora.build();
    add(this.K, mat, true, true, 'spire-props');
    add(this.S, mat, false, false, 'spire-shell');
    if (this.T.n && this.atlas) add(this.T, decalMat(U0, this.atlas.texture()), false, false, 'spire-signs');
    if (this.G.n) add(this.G, glass || glassMat(), false, false, 'spire-glass', 4).userData.noReflect = true;
    if (fl) scene.add(foliage(fl, U0, false));
    const c = new THREE.Color();
    for (const e of this.inst) {
      const im = new THREE.InstancedMesh(e.geo, mat, e.list.length);
      e.list.forEach((it, i) => { im.setMatrixAt(i, it.m); im.setColorAt(i, c.setRGB(...it.c)); });
      im.castShadow = e.cast; im.receiveShadow = e.cast; im.computeBoundingSphere(); im.name = 'spire-inst'; im.matrixAutoUpdate = false;
      scene.add(im);
    }
  }
}

/** A free-moving piece built around its own origin. */
export function mover(fn, mat, seed = 5) {
  const K = new CKit(seed); fn(K);
  const m = new THREE.Mesh(K.geometry(), mat); K.release(); m.name = 'spire-mover'; return m;
}

/** Clear glazing with soft diagonal glints. */
export function glassMat({ base = 0.06, edge = 0.35, glint = 0.08, scale = 0.12 } = {}) {
  return shader({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexColors: true, forceSinglePass: true,
    uniforms: { uG: { value: new THREE.Vector4(base, edge, glint, scale) } },
    vertexShader: `varying vec3 vW; varying vec3 vN; varying vec3 vC;
      void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; vN = normalize(mat3(modelMatrix)*normal); vC = color; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform vec4 uG; varying vec3 vW; varying vec3 vN; varying vec3 vC;
      void main(){
        vec3 V = normalize(cameraPosition-vW); vec3 N = normalize(vN);
        float fr = 1.-abs(dot(N,V));
        float g = fract((vW.x+vW.z*.7)*uG.w + vW.y*uG.w*.8 + (V.x+V.z)*.6);
        float gl = smoothstep(.5,.52,g)*(1.-smoothstep(.6,.62,g)) + smoothstep(.67,.68,g)*(1.-smoothstep(.71,.72,g));
        float a = uG.x + fr*fr*fr*uG.y + gl*uG.z;
        gl_FragColor = vec4(hdDim(vC*(.8+gl*.6)), clamp(a,0.,.8));
      }`,
  });
}

/** Sky dome that follows the camera. `body` sets `col` from direction D. */
export function dome(body, uniforms = {}, head = '') {
  const m = new THREE.Mesh(new THREE.SphereGeometry(3000, 32, 16), shader({
    side: THREE.BackSide, depthWrite: false, uniforms,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); gl_Position = p.xyww; }',
    fragmentShader: `${FRAME_GLSL} ${head} varying vec3 vD; void main(){ vec3 D = normalize(vD); vec3 col; ${body} gl_FragColor = vec4(hdDim(col),1.); }`,
  }));
  m.frustumCulled = false; m.renderOrder = -10; m.name = 'spire-sky';
  return m;
}

/** Excitement that swells on big hits and cheers. */
export function excite(A, U0, tick) {
  let ex = 0;
  A.cheer = (v = 1) => { ex = Math.max(ex, Math.min(1.2, v)); };
  A.updaters.push((dt, t, cam) => {
    dt = dt > 0 ? dt : 0;
    if (U.uWave.value.w > 0 || POST.impact > 0.2) ex = Math.max(ex, 0.7);
    ex = damp(ex, 0, 0.7, dt);
    U0.uExcite.value = damp(U0.uExcite.value, ex, 5, dt);
    tick?.(dt, t, cam, U0.uExcite.value);
  });
}

// ---------------------------------------------------------------- shapes
/** Pointed arch outline, base at y=0. rise is the height of the curved head. */
export function gothic(w, h, rise = w * 0.8, n = 8) {
  const hw = w / 2, sy = h - rise, out = [[-hw, 0], [hw, 0]];
  for (let i = 0; i <= n; i++) { const t = i / n; out.push([hw * Math.sqrt(Math.max(0, 1 - t ** 1.6)), sy + rise * t]); }
  for (let i = n - 1; i >= 0; i--) { const t = i / n; out.push([-hw * Math.sqrt(Math.max(0, 1 - t ** 1.6)), sy + rise * t]); }
  return out;
}
/** Path around a gothic opening from the right foot to the left foot. */
export function gothicPath(w, h, rise, z = 0, n = 8, y0 = 0) {
  const p = gothic(w, h, rise, n);
  return [p[1], ...p.slice(2), p[0]].map(([x, y]) => [x, y + y0, z]);
}
/** Wall in XY with a gothic opening that starts at y0. */
export function gothicWall(K, W0, H, w, h, rise, y0, z0, z1, o = {}) {
  const side = (W0 - w) / 2, hw = w / 2;
  const head = gothic(w, h, rise, o.n ?? 8).slice(2).map(([x, y]) => [x, y + y0]);
  // spandrel above the opening
  K.extrude([[-hw, y0 + h - rise], ...head.slice().reverse(), [hw, H], [-hw, H]], z0, z1, { b: 0, ...o });
  for (const s of [-1, 1]) K.box(s * (hw + side / 2), H / 2, (z0 + z1) / 2, side, H, z1 - z0, { b: 0, skip: o.back === false ? 'zyY' : 'yY' });
  if (y0 > 0) K.box(0, y0 / 2, (z0 + z1) / 2, w, y0, z1 - z0, { b: 0, skip: o.back === false ? 'zxXy' : 'xXy' });
}
/** Flat quad in XY with 0..1 or metric uvs. */
export function face(K, x, y, z, w, h, metric = false) {
  return K.quadUV(metric ? [0, 0, w, h] : [0, 0, 1, 1], x, y, z, w, h);
}
