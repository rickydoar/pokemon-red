import * as THREE from 'three';
import { toon, shader } from '../../shared.js';
import { surfaceArray } from '../../town/tex.js';

// Surface effects understood by the interior material (aS.z). 0..6 match the town kit.
export const F = { matte: 0, gloss: 1, glass: 2, glow: 3, cloth: 4, leaf: 5, lamp: 6, metal: 7, floor: 8, tile: 9, paper: 10, pulse: 11, flame: 12, liquid: 13, bead: 14, brick: 15, flow: 16, velvet: 17 };

export const MAX_WIN = 8, MAX_LAMP = 10;

const C3 = (r, g, b) => ({ value: new THREE.Color().setRGB(r, g, b) });

// Shared lighting uniforms for one room.
export function roomUniforms() {
  return {
    uBeamDir: { value: new THREE.Vector3(0, 0.6, -0.8).normalize() }, // toward the sun outside the windows
    uBeamCol: C3(1, 0.8, 0.5),
    uWinA: { value: Array.from({ length: MAX_WIN }, () => new THREE.Vector4()) }, // center xyz, half width
    uWinB: { value: Array.from({ length: MAX_WIN }, () => new THREE.Vector4()) }, // tangent xz, half height, arch (0..1) or -1 round
    uWinC: { value: Array.from({ length: MAX_WIN }, () => new THREE.Vector4()) }, // panes x, panes y, strength, dapple
    uWinD: { value: Array.from({ length: MAX_WIN }, () => new THREE.Vector4(0, 0.6, -0.8, 0)) }, // beam direction, spill
    uLampP: { value: Array.from({ length: MAX_LAMP }, () => new THREE.Vector4(0, -50, 0, 1)) },
    uLampC: { value: Array.from({ length: MAX_LAMP }, () => new THREE.Vector3()) },
    uRoom: { value: new THREE.Vector4(6, 5, 4.5, 0) }, // half w, half d, height
    uSky: C3(0.5, 0.48, 0.6), uGnd: C3(0.36, 0.28, 0.3), uKey: C3(0.3, 0.26, 0.22), uSpill: C3(0.3, 0.26, 0.2),
    uShadeT: C3(0.8, 0.78, 1.0),
    uEvent: { value: 0 }, uPhase: { value: 0 },
  };
}

// Analytic mask of the sunlight entering through each window.
export const BEAM_GLSL = /* glsl */`
uniform vec3 uBeamDir; uniform vec3 uBeamCol;
uniform vec4 uWinA[${MAX_WIN}]; uniform vec4 uWinB[${MAX_WIN}]; uniform vec4 uWinC[${MAX_WIN}]; uniform vec4 uWinD[${MAX_WIN}];
vec3 czDir = vec3(0., 1., 0.);
float czShape(vec2 q, vec2 hs, float arch){
  if (arch < 0.) return length(q) - hs.x;
  vec2 e = abs(q) - hs; float d = max(e.x, e.y);
  if (arch > 0.) { float rise = arch * hs.x; float sy = hs.y - rise; if (q.y > sy) d = max(d, (length(vec2(q.x / hs.x, (q.y - sy) / rise)) - 1.) * hs.x); }
  return d;
}
float czBeam(vec3 p, float soft){
  float acc = 0.;
  for (int i = 0; i < ${MAX_WIN}; i++) {
    vec4 C = uWinC[i];
    if (C.z <= 0.) break;
    vec4 A = uWinA[i], B = uWinB[i]; vec3 D = uWinD[i].xyz;
    vec2 n = vec2(-B.y, B.x); // inward normal
    float t = dot(A.xz - p.xz, n) / min(dot(D.xz, n), -1e-3);
    if (t < -0.05) continue;
    vec3 h = p + D * t;
    vec2 q = vec2(dot(h.xz - A.xz, B.xy), h.y - A.y);
    vec2 hs = vec2(A.w, B.z);
    float s = soft + t * .014;
    float m = 1. - smoothstep(-s, s, czShape(q, hs, B.w));
    if (m <= 0.) continue;
    vec2 uv = (q / hs) * .5 + .5;
    vec2 bar = (.5 - abs(fract(uv * C.xy) - .5)) / C.xy * hs * 2.;
    vec2 edge = hs - abs(q);
    float b = min(edge.x > .15 ? bar.x : 9., edge.y > .15 ? bar.y : 9.);
    m *= mix(.12, 1., smoothstep(.02, .045 + s, b));
    if (C.w > 0.) {
      vec2 w = vec2(sin(uTime * .7 + q.y) * .012, cos(uTime * .5 + q.x) * .01);
      float lf = textureLod(uNoise, q * .21 + w + float(i) * .31, 0.).r;
      float lf2 = textureLod(uNoise, q * .45 - w * 1.5, 0.).b;
      m *= mix(1., smoothstep(.38, .6, lf * .65 + lf2 * .45), C.w * smoothstep(.2, 1., uv.y + (lf - .5)));
    }
    if (m * C.z > acc) { acc = m * C.z; czDir = D; }
  }
  return min(acc, 1.2);
}
`;

const LIGHT_GLSL = /* glsl */`
${BEAM_GLSL}
uniform vec4 uLampP[${MAX_LAMP}]; uniform vec3 uLampC[${MAX_LAMP}];
uniform vec4 uRoom; uniform vec3 uSky; uniform vec3 uGnd; uniform vec3 uKey; uniform vec3 uSpill; uniform vec3 uShadeT;
uniform float uEvent; uniform float uPhase;
float czShadow = 1.; float czKey = 1.;
vec3 czLamps(vec3 p, vec3 N, vec3 V, float gloss, inout vec3 spec){
  vec3 acc = vec3(0.);
  for (int i = 0; i < ${MAX_LAMP}; i++) {
    vec3 d = uLampP[i].xyz - p; float r = uLampP[i].w;
    float l2 = dot(d, d); if (l2 > r * r) continue;
    float l = sqrt(l2) + 1e-4; d /= l;
    float f = 1. - l / r; f = f * f * (1.6 - .6 * f);
    acc += uLampC[i] * f * clamp(dot(N, d) * .55 + .5, 0., 1.);
    if (gloss > 0.) spec += uLampC[i] * f * smoothstep(.3, .7, pow(max(dot(N, normalize(d + V)), 0.), 30.)) * gloss;
  }
  return acc;
}
// Interior lighting, independent of the scene sun that lights the garden and the characters.
vec3 czLight(vec3 alb, vec3 p, vec3 N, vec3 V, float gloss, float wrap){
  vec3 amb = mix(uGnd, uSky, N.y * .5 + .5);
  // soft occlusion where walls meet the floor and each other
  float wx = max(uRoom.x - abs(p.x), 0.), wz = max(p.z + uRoom.y, 0.);
  float wallD = min(wx, wz), corner = max(wx, wz), y = max(p.y, 0.);
  float ao = 1. - .30 * (1. - smoothstep(0., 1.3, wallD + y * .9));
  ao -= .2 * (1. - smoothstep(0., 1.8, corner));
  ao -= .14 * smoothstep(uRoom.z - 1.4, uRoom.z + .3, p.y);
  ao -= .10 * (1. - smoothstep(0., .5, y)) * (1. - abs(N.y));
  // gentle key from the scene sun so forms and characters' shadows read
  float nk = dot(N, uSunDir);
  float key = smoothstep(-.15 - wrap, .35, nk) * mix(.25, 1., czKey);
  // daylight spilling in around each window, and warm bounce off the sunlit floor
  float spill = 0., bounce = 0.;
  for (int i = 0; i < ${MAX_WIN}; i++) {
    vec4 W = uWinD[i]; if (W.w <= 0.) break;
    vec4 C = uWinC[i], A = uWinA[i], B = uWinB[i];
    vec3 n = vec3(-B.y, 0., B.x);
    vec3 d = A.xyz + n * .5 - p; float l = length(d) + 1e-3;
    float f = 1. - smoothstep(0., 5.5, l);
    spill += f * f * clamp(dot(N, d / l) * .6 + .45, 0., 1.) * W.w;
    if (C.z <= 0.) continue;
    vec3 fp = A.xyz - W.xyz * (A.y / W.y) + vec3(0., .4, 0.);
    vec3 e = fp - p; float le = length(e) + 1e-3;
    float g = 1. - smoothstep(.5, 5., le);
    bounce += g * g * clamp(dot(N, e / le) * .5 + .55, 0., 1.) * C.z;
  }
  float b = czBeam(p, .02);
  vec3 D = czDir; float nl = dot(N, D);
  float ramp = smoothstep(-.02 - wrap, .22, nl);
  float lit = b * ramp * mix(.8, 1., clamp(nl, 0., 1.)) * czShadow;
  float band = (1. - abs(clamp(b, 0., 1.) * 2. - 1.)) * ramp * czShadow;
  vec3 sat = alb * mix(vec3(1.), alb * 1.5 + .2, .3);
  vec3 spec = vec3(0.);
  vec3 lamps = czLamps(p, N, V, gloss, spec);
  vec3 c = sat * amb * mix(uShadeT, vec3(1.), key) * ao;
  c += alb * uKey * key * mix(1., ao, .5);
  c += alb * uSpill * min(spill, 1.3) * ao;
  c += alb * uBeamCol * min(bounce, 1.2) * .13 * ao;
  c += alb * uBeamCol * lit + alb * alb * uBeamCol * band * .35;
  c += alb * lamps * mix(1., ao, .4);
  if (gloss > 0.) {
    vec3 H = normalize(V + D);
    spec += uBeamCol * smoothstep(.25, .75, pow(max(dot(N, H), 0.), 16.)) * gloss * b * czShadow;
    vec3 H2 = normalize(V + uSunDir);
    spec += (alb * .5 + .5) * uKey * smoothstep(.35, .65, pow(max(dot(N, H2), 0.), 40.)) * gloss * 2.2 * czKey;
  }
  // faint rim keeps silhouettes crisp
  float fr = 1. - max(dot(N, V), 0.);
  c += (alb * .6 + .2) * (uSpill + uBeamCol * .3) * smoothstep(.6, .85, fr) * smoothstep(-.2, .6, nl) * .25;
  return c + spec;
}
`;

// Capture the shadow of the hidden window light instead of shading with it.
function hookBeam(m) {
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    prev(s, r);
    s.fragmentShader = s.fragmentShader.replace(
      /getDirectionalLightInfo\( directionalLight, directLight \);[\s\S]*?RE_Direct\([^;]*\);/,
      (blk) => blk.replace('hdKey = 1.; hdShadow = 1.;', '').replace('hdShadow =', 'czShadow =').replace(/RE_Direct\([^;]*\);/, ''))
      .replace(/(getSunLightInfo[\s\S]*?)RE_Direct\([^;]*\);/, '$1czKey = hdShadow;');
  };
  return m;
}

const SWAY = /* glsl */`
if (aS.y > 0.) {
  vec3 wp = (modelMatrix * vec4(transformed, 1.)).xyz;
  float ph = aS.w * 6.283 + wp.x * .8 + wp.z * .6;
  float br = .6 + .4 * sin(uTime * .8 + ph * .5) + .2 * sin(uTime * 1.9 + ph);
  vec3 off = vec3(sin(uTime * 1.7 + ph + wp.y * 2.) * .5, sin(uTime * 2.3 + ph) * .12, .65 + .45 * sin(uTime * 2.4 + ph + wp.y * 3. + wp.x * 2.)) * aS.y * br;
  transformed += off;
}`;

export function surfaceMat(U2, { cloth = false } = {}) {
  const m = toon({
    vertexColors: true, key: 'cozy-surf' + (cloth ? '-cloth' : ''), fog: false,
    side: cloth ? THREE.DoubleSide : THREE.FrontSide,
    uniforms: { uSurf: { value: surfaceArray() }, ...U2 },
    vhead: 'attribute vec4 aS; varying vec4 vS; varying vec2 vT;',
    vert: `vS = aS; vT = uv;\n${SWAY}`,
    fhead: `uniform highp sampler2DArray uSurf; varying vec4 vS; varying vec2 vT;\n${LIGHT_GLSL}`,
    frag: /* glsl */`
      float fx = floor(vS.z + .5);
      vec3 tx = texture(uSurf, vec3(vT, floor(vS.x + .5))).rgb * 1.25;
      float macro = texture2D(uNoise, vHdW.xz * .09 + vHdW.y * .07).r;
      diffuseColor.rgb *= tx * (.94 + macro * .12);
      float wu = vHdW.x + vHdW.z;
      if (fx == 9.) { // checker tiles
        vec2 g = vHdW.xz / 0.7; vec2 f = fract(g); vec2 id = floor(g);
        float chk = mod(id.x + id.y, 2.);
        float grout = smoothstep(.0, .03, min(min(f.x, 1. - f.x), min(f.y, 1. - f.y)));
        diffuseColor.rgb *= mix(vec3(1.), vec3(.66, .64, .7), chk) * (.95 + .08 * hdHash(id)) * mix(.72, 1., grout);
      } else if (fx == 10.) { // striped wallpaper with a small motif
        float v = vHdW.y;
        float st = abs(fract(wu * 2.) - .5);
        float band = smoothstep(.3, .32, st) * .06 + (1. - smoothstep(.0, .015, abs(st - .26))) * .07;
        vec2 g = vec2(wu * 2., v * 2. + floor(wu * 2.) * .5); vec2 f = fract(g) - .5;
        float a = atan(f.y, f.x + 1e-5);
        float motif = 1. - smoothstep(.08, .1, length(f) - .025 * cos(a * 4.));
        diffuseColor.rgb *= mix(vec3(1.), vec3(.93, .89, .88), motif) * (1. - band * .7);
      } else if (fx == 14.) { // subway tile
        vec2 g = vec2(wu / .3, vHdW.y / .15); g.x += mod(floor(g.y), 2.) * .5;
        vec2 f = fract(g); vec2 e = min(f, 1. - f) * vec2(2., 1.);
        diffuseColor.rgb *= mix(.72, 1., smoothstep(.02, .08, min(e.x, e.y))) * (.94 + .1 * hdHash(floor(g))) * (.95 + .1 * f.y);
      } else if (fx == 15.) { // brick
        vec2 g = vec2(wu / .42, vHdW.y / .2); g.x += mod(floor(g.y), 2.) * .5;
        vec2 f = fract(g); vec2 e = min(f, 1. - f) * vec2(2., 1.);
        float k = smoothstep(.04, .12, min(e.x, e.y));
        diffuseColor.rgb = mix(vec3(.62, .55, .48), diffuseColor.rgb * (.8 + .35 * hdHash(floor(g))) * (.9 + .15 * f.y), k);
      }
    `,
    outc: /* glsl */`
      vec3 Vw = normalize(cameraPosition - vHdW);
      vec3 Nw = transformDirectionByInverseViewMatrix(normal, viewMatrix);
      vec3 alb = diffuseColor.rgb;
      float nv = max(dot(Nw, Vw), 0.);
      if (fx == 3.) {
        outgoingLight = alb * (1.25 + 1.3 * nv * nv);
      } else if (fx == 11.) {
        float ph = vS.w;
        float k = .3 + .7 * smoothstep(.25, .75, .5 + .5 * sin(uTime * (1.5 + ph * 3.) + ph * 40.));
        outgoingLight = alb * (k * 2.3 + uEvent * 2.5);
      } else if (fx == 16.) { // energy flowing along u
        float w = fract(vT.x * .8 - uPhase * 1.2);
        float k = smoothstep(0., .15, w) * (1. - smoothstep(.15, .7, w));
        outgoingLight = alb * (.7 + k * 1.6 + uEvent * 2.5) * (.7 + .5 * nv);
      } else if (fx == 13.) { // glowing liquid
        float n = texture2D(uNoise, vec2(wu * .8, vHdW.y * .6 - uTime * .15)).r;
        float n2 = texture2D(uNoise, vec2(wu * 1.3 + .3, vHdW.y * .9 - uTime * .25)).b;
        outgoingLight = alb * (.75 + .7 * nv + .5 * n + .4 * smoothstep(.6, .9, n2) + uEvent * 1.5);
      } else if (fx == 6.) {
        float fl = 1. + .03 * sin(uTime * 3. + vHdW.x * 2.) + .015 * sin(uTime * 7.3);
        outgoingLight = alb * (1.05 + 1.0 * nv * nv) * fl;
      } else if (fx == 12.) {
        float n = texture2D(uNoise, vec2(wu * 1.5, vHdW.y * 1.2 - uTime * 1.6)).r;
        outgoingLight = mix(alb * vec3(1.6, .7, .4), vec3(3., 2., .8), smoothstep(.3, .8, n * .6 + nv * .5));
      } else {
        float gl = fx == 1. ? .4 : fx == 7. ? .8 : fx == 8. ? .2 : fx == 9. ? .3 : fx == 14. ? .25 : 0.;
        ${cloth ? `
        vec3 Nc = normalize(Nw * .5 + vec3(0., .35, .5));
        outgoingLight = czLight(alb, vHdW, Nc, Vw, 0., .6);
        outgoingLight += alb * uBeamCol * .35 * czBeam(vHdW + uBeamDir * .35, .25);` : `
        outgoingLight = czLight(alb, vHdW, Nw, Vw, gl, fx == 5. || fx == 17. || fx == 4. ? .4 : 0.);`}
        if (fx == 7.) {
          vec3 R = reflect(-Vw, Nw);
          float env = smoothstep(-.3, .6, R.y) * .55 + smoothstep(.5, .8, sin(R.x * 5. + R.z * 3. + R.y * 2.)) * .4;
          outgoingLight = outgoingLight * (.6 + env * .8) + alb * (1. - nv) * (1. - nv) * .4;
        } else if (fx == 2.) {
          float d = fract(wu * .7 + vHdW.y * .6 + Vw.x * .3);
          float g = step(.5, d) * step(d, .62) + step(.68, d) * step(d, .72);
          outgoingLight = mix(alb * .5, vec3(.32, .46, .66), .4) + g * .16 + (1. - nv) * .2;
        } else if (fx == 5.) {
          outgoingLight += alb * uBeamCol * .3 * czBeam(vHdW, .1);
        } else if (fx == 17.) {
          outgoingLight += alb * (1. - nv) * (1. - nv) * .5;
        } else if (fx == 8. || fx == 9.) {
          // soft sheen of the windows on a polished floor
          vec3 R = reflect(-Vw, Nw);
          float sh = 0.;
          for (int i = 0; i < ${MAX_WIN}; i++) {
            if (uWinD[i].w <= 0.) break;
            vec4 A = uWinA[i], B = uWinB[i];
            vec2 n = vec2(-B.y, B.x); float dn = dot(R.xz, n);
            if (dn > -.05) continue;
            vec3 h = vHdW + R * (dot(A.xz - vHdW.xz, n) / dn);
            vec2 q = vec2(dot(h.xz - A.xz, B.xy), (h.y - A.y) * .6) + (tx.r - 1.) * 1.5;
            sh += 1. - smoothstep(-.3, .9, czShape(q, vec2(A.w, B.z), B.w));
          }
          outgoingLight += uSpill * min(sh, 1.) * (.12 + .5 * (1. - nv) * (1. - nv));
        }
      }
    `,
  });
  return hookBeam(m);
}

export function artMat(U2, map) {
  return hookBeam(toon({
    map, key: 'cozy-art', vertexColors: true, fog: false,
    uniforms: { ...U2 },
    vhead: 'attribute vec4 aS; varying vec4 vS;', vert: `vS = aS;\n${SWAY}`,
    fhead: `varying vec4 vS;\n${LIGHT_GLSL}`,
    outc: /* glsl */`
      vec3 Vw = normalize(cameraPosition - vHdW);
      vec3 Nw = transformDirectionByInverseViewMatrix(normal, viewMatrix);
      if (vS.z > 2.5 && vS.z < 3.5) outgoingLight = diffuseColor.rgb * 1.4;
      else outgoingLight = czLight(diffuseColor.rgb, vHdW, Nw, Vw, vS.z > .5 && vS.z < 1.5 ? .25 : 0., .1);
    `,
  }));
}

// Painted view through the glass, with parallax so it reads as depth from a high camera.
export function viewMat(U2, pano, o = {}) {
  return shader({
    uniforms: { uPano: { value: pano }, uGain: { value: o.gain ?? 1.35 }, uSea: { value: o.sea ? 1 : 0 }, uBeamCol: U2.uBeamCol },
    vertexShader: /* glsl */`
      attribute vec4 aS; varying vec3 vW; varying vec2 vUv; varying vec3 vN; varying vec3 vSz;
      void main(){ vW = (modelMatrix * vec4(position, 1.)).xyz; vUv = uv; vN = normal; vSz = aS.xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uPano; uniform vec3 uBeamCol; uniform float uGain, uSea;
      varying vec3 vW; varying vec2 vUv; varying vec3 vN; varying vec3 vSz;
      void main(){
        vec3 V = normalize(vW - cameraPosition);
        vec3 T = vec3(vN.z, 0., -vN.x);
        float dn = max(-dot(V, vN), .3);
        vec2 sl = vec2(dot(V, T), V.y) / dn;
        vec2 base = (vUv - .5) * vSz.xy;
        vec2 uv = vec2(vSz.z + base.x * .16 + sl.x * .12, .5 - uSea * .07 + base.y * mix(.36, .3, uSea) + clamp(sl.y + .75, -.8, .8) * .12);
        uv.y = clamp(uv.y, .01, .99);
        // foliage sways, water ripples
        float sway = (1. - uSea) * smoothstep(.75, .3, uv.y);
        uv.x += sin(uTime * 1.3 + uv.y * 9. + uv.x * 20.) * .0015 * sway;
        float sea = uSea * (1. - smoothstep(.44, .47, uv.y));
        uv.x += sin(uv.y * 160. + uTime * 2.) * .002 * sea;
        vec3 c = texture2D(uPano, uv).rgb;
        if (sea > 0.) {
          float w = texture2D(uNoise, vec2(uv.x * 6. + uTime * .01, uv.y * 14. + uTime * .004)).r;
          float w2 = texture2D(uNoise, vec2(uv.x * 9. - uTime * .012, uv.y * 20.)).g;
          c += smoothstep(.66, .72, w * .6 + w2 * .5) * vec3(1., .95, .85) * .5 * sea;
        }
        c *= uGain;
        // sunlight haze gathering at the frame
        vec2 e = abs(vUv - .5) * 2.;
        float edge = smoothstep(.55, 1.05, max(e.x, e.y));
        c = mix(c, uBeamCol * 1.2 + .35, .06 + edge * .22);
        float d = fract(base.x * .4 + base.y * .3 + sl.x * .15);
        c += (smoothstep(.5, .52, d) - smoothstep(.6, .62, d) + smoothstep(.66, .67, d) - smoothstep(.70, .71, d)) * .08;
        gl_FragColor = vec4(hdDim(c), 1.);
      }`,
  });
}

/** Clear glass for jars, domes and tanks. Vertex color tints it. */
export function glassMat(U2) {
  return shader({
    uniforms: { uBeamCol: U2.uBeamCol, uEvent: U2.uEvent }, vertexColors: true, transparent: true, depthWrite: false,
    vertexShader: `varying vec3 vW; varying vec3 vN; varying vec3 vC; void main(){ vW = (modelMatrix*vec4(position,1.)).xyz; vN = normalize(mat3(modelMatrix)*normal); vC = color; gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.); }`,
    fragmentShader: /* glsl */`
      uniform vec3 uBeamCol; varying vec3 vW; varying vec3 vN; varying vec3 vC;
      void main(){
        vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
        float fr = 1. - max(dot(N, V), 0.);
        vec3 R = reflect(-V, N);
        float g1 = smoothstep(.93, .96, dot(R, normalize(vec3(-.7, .5, .5))));
        float g2 = smoothstep(.97, .985, dot(R, normalize(vec3(.8, .3, .5))));
        float streak = smoothstep(.55, .6, fr) * (1. - smoothstep(.66, .7, fr)) * smoothstep(.2, .5, -N.x);
        float a = .08 + fr * fr * .55 + g1 * .6 + g2 * .4 + streak * .25;
        vec3 c = mix(vC * .9, vec3(1.4, 1.35, 1.25), clamp(g1 + g2 + streak * .6, 0., 1.));
        gl_FragColor = vec4(hdDim(c), min(a, .9));
      }`,
  });
}
