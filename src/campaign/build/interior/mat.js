import * as THREE from 'three';
import { toon, shader } from '../../../hd/shared.js';
import { surfaceArray } from '../../../hd/town/tex.js';
import { LightBake } from '../../../hd/cave/light.js';
import { floraMat } from '../../../hd/rooms/civic/flora.js';
import { PATTERNS } from './patterns.js';

// Materials of the interior shell: baked lamp light, procedural floors and walls, and the cutaway
// that lowers walls standing between the camera and the player.

// 0..17 follow the town and cozy kits so their props can be reused.
export const F = { matte: 0, gloss: 1, glass: 2, glow: 3, cloth: 4, leaf: 5, lamp: 6, metal: 7, floor: 8, paper: 10, pulse: 11, flame: 12, liquid: 13, tile: 14, brick: 15, flow: 16, velvet: 17,
  wall: 20, wains: 21, cap: 22, marble: 23, soft: 24, screen: 25, portal: 26, pit: 27, outer: 28, ghost: 29, hazard: 30, wisp: 31, grate: 32 };

/**
 * aC: anchor x, z on the wall line; base height; mode (0 untouched, 1 clamped, 2 hidden when cut).
 * aN: inward normal x, z; top of the object; share of the cut (0..1).
 */
export const CUT_GLSL = /* glsl */`
uniform vec4 uInCut;   // target xyz, strength
uniform vec4 uInCutP;  // low height, full height, reach, width
uniform vec3 uInEye;
float inCut(vec2 p, vec2 n){
  if (uInCut.w <= 0.) return 0.;
  vec2 tc = uInEye.xz - uInCut.xz; float hd = length(tc);
  if (hd < .01) return 0.;
  vec2 dir = tc / hd, rel = p - uInCut.xz;
  float along = dot(rel, dir), side = abs(rel.x * dir.y - rel.y * dir.x);
  float slope = max(uInEye.y - uInCut.y, .5) / hd;
  float reach = min(uInCutP.z, (uInCutP.y + 1.) / slope + 1.5);
  float hasN = step(.25, dot(n, n));
  float away = mix(.5, smoothstep(.15, -.35, dot(n, dir)), hasN);
  // the corridor of sight between eye and player
  float w = uInCutP.w + max(along, 0.) * .55;
  float core = (1. - smoothstep(w, w + 1.6, side)) * smoothstep(-1.4, -.5, along) * (1. - smoothstep(reach, reach + 2., along));
  core *= mix(smoothstep(.2, 1.4, along), 1., max(away, 1. - hasN));
  // walls seen from behind, across the whole foreground
  float wide = away * hasN * smoothstep(-.5, 1., along) * (1. - smoothstep(reach + 8., reach + 10., along)) * (1. - smoothstep(18., 20., side));
  return clamp(max(core, wide), 0., 1.) * uInCut.w;
}
`;

const CUT_VERT_HEAD = CUT_GLSL + 'attribute vec4 aC; attribute vec4 aN; varying float vInH; varying float vInCut;';
const CUT_VERT = /* glsl */`
  vInH = position.y - aC.z; vInCut = 0.;
  if (aC.w > .5) {
    float k = inCut(aC.xy, aN.xy);
    // near an outside corner both walls agree, so neither shows its cut end
    if (aC.w < 1.5 && aN.z != 0.) { float an = aN.z; k = max(k, inCut(aC.xy, vec2(cos(an), sin(an)))); }
    k *= aN.w;
    vInCut = k;
    if (k > 0.) {
      float lim = mix(uInCutP.y + 1.5, uInCutP.x, k);
      if (aC.w > 1.5) {
        // mounted pieces sink into the wall as it drops
        float s = smoothstep(aN.z * .7, aN.z, lim);
        vec2 q = aC.xy + (transformed.xz - aC.xy) * mix(.0, 1., s);
        transformed.xz = q; transformed.y = aC.z + mix(min(vInH, lim * .8), vInH, s);
        if (s <= .001) transformed = vec3(aC.x, aC.z - 5., aC.y);
      } else if (aC.w > 2.5) {
        // stairs settle to a low flight
        float s = mix(1., min(1., aN.z), k);
        transformed.y = aC.z + (vInH > 0. ? vInH * s : vInH);
      } else if (vInH > lim) transformed.y = aC.z + lim + (vInH - lim) * .004;
    }
  }
`;

const SWAY = /* glsl */`
if (aS.y > 0.) {
  float ph = aS.w * 6.283 + transformed.x * .8 + transformed.z * .6;
  transformed += vec3(sin(uTime * 1.5 + ph + transformed.y * 2.) * .6, sin(uTime * 2.1 + ph) * .12, cos(uTime * 1.3 + ph * 1.3 + transformed.y * 2.5) * .6) * aS.y;
}`;

export const LIGHT_GLSL = /* glsl */`
uniform highp sampler3D uCvL; uniform highp sampler3D uCvD; uniform vec3 uCvO; uniform vec3 uCvS;
uniform sampler2D uInField; uniform vec4 uInBox;
uniform vec4 uInFollow; uniform vec3 uInFollowC; uniform vec4 uInK; uniform vec3 uInVoid; uniform vec4 uInVoidP;
// signed distance to the wall line, negative on the floor
float inEdge(vec2 p){ return textureLod(uInField, (p - uInBox.xy) * uInBox.zw, 0.).r * 16. - 8.; }
vec3 inIrr(vec3 p){ vec3 c = texture(uCvL, (p - uCvO) * uCvS).rgb; return c * c * 6.; }
vec3 inDir = vec3(0., 1., 0.);
vec3 inLamps(vec3 p, vec3 n){
  vec3 q = (p + n * .6 - uCvO) * uCvS;
  vec3 c = texture(uCvL, q).rgb; c = c * c * 6.;
  vec3 l = texture(uCvD, q).rgb * 2. - 1.;
  float len = length(l); inDir = l / max(len, 1e-3);
  float nl = dot(n, inDir);
  float k = mix(.8, mix(.3, 1.2, smoothstep(-.4, .5, nl)), smoothstep(.1, .6, len));
  vec3 o = c * k * (.97 + .03 * sin(uTime * 2.1 + p.x * .3 + p.z * .2));
  vec3 fv = uInFollow.xyz - p; float fd = length(fv);
  float ff = clamp(1. - fd / max(uInFollow.w, 1e-3), 0., 1.);
  o += uInFollowC * ff * ff * (.4 + .6 * smoothstep(-.3, .6, dot(n, fv / max(fd, 1e-3))));
  float m = max(o.r, max(o.g, o.b));
  return o / (1. + m * .4);
}
// fades what lies outside the rooms into the backdrop
vec3 inVoid(vec3 c, vec3 w){
  float e = inEdge(w.xz);
  return mix(c, uInVoid, smoothstep(uInVoidP.x, uInVoidP.y, e) * uInVoidP.z);
}
`;

const blank = () => { const t = new THREE.DataTexture(new Uint8Array([255, 0, 0, 255]), 1, 1); t.needsUpdate = true; return t; };
let BLANK;

export function makeUniforms(field, o = {}) {
  let tex = (BLANK ||= blank()), box = new THREE.Vector4(0, 0, 1, 1);
  if (field) {
    const d = new Uint8Array(field.W * field.H * 4);
    for (let i = 0; i < field.a.length; i++) { d[i * 4] = Math.round(Math.min(1, Math.max(0, (field.a[i] + 8) / 16)) * 255); d[i * 4 + 3] = 255; }
    tex = new THREE.DataTexture(d, field.W, field.H); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
    box.set(field.x0 - field.step / 2, field.z0 - field.step / 2, 1 / (field.W * field.step), 1 / (field.H * field.step));
  }
  const c = (v) => ({ value: new THREE.Color(v) });
  return {
    uInCut: { value: new THREE.Vector4() }, uInCutP: { value: new THREE.Vector4(o.low ?? 0.5, o.height ?? 4.5, o.reach ?? 14, o.width ?? 2.6) }, uInEye: { value: new THREE.Vector3(0, 10, 10) },
    uInField: { value: tex }, uInBox: { value: box },
    uInFollow: { value: new THREE.Vector4(0, 0, 0, 0) }, uInFollowC: c(0),
    uInK: { value: new THREE.Vector4(o.key ?? 1, o.ao ?? 1, o.height ?? 4.5, o.sheen ?? 0.1) },
    uInVoid: c(o.void ?? 0), uInVoidP: { value: new THREE.Vector4(...(o.voidRange || [1, 8, 0]), 0) },
    uInA: c(o.accent ?? 0xffffff), uInB: c(o.accent2 ?? 0xffffff), uInC: c(o.floor ?? 0x808080), uInD: c(o.trim ?? 0x404040),
    uInHoles: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, -1, -1)) }, uInHoleR: { value: Array.from({ length: 4 }, () => new THREE.Vector2(1, 0)) },
  };
}

export function bakeLights(u, box, y0, y1, lights, occlude) {
  const [x0, z0, x1, z1] = box, w = x1 - x0, d = z1 - z0;
  const s = Math.max(0.5, Math.sqrt((w * d) / 14000));
  const B = new LightBake({ x0, y0: y0 - 1, z0, w, h: y1 - y0 + 2, d, s });
  B.occlude = occlude || null;
  for (const l of lights) B.add(l.x, l.y, l.z, l.col, l.power, l.r, l.through ? { through: true } : {});
  const b = B.bake();
  for (const k of ['uCvL', 'uCvD', 'uCvO', 'uCvS']) u[k] = b[k];
  return b;
}

const SHADE = /* glsl */`
float inSh = 1.;
vec3 inShade(vec3 lit, vec3 alb, vec3 p, vec3 n, float h, float gloss, vec3 V){
  vec3 L = inLamps(p, n);
  float up = abs(n.y);
  float ao = 1. - .28 * uInK.y * (1. - smoothstep(0., 1.1, h)) * (1. - up);
  ao -= .12 * uInK.y * smoothstep(uInK.z - 1.2, uInK.z + .2, h);
  vec3 o = lit * uInK.x * ao + alb * L * mix(1., ao, .5);
  if (gloss > 0.) {
    vec3 H = normalize(V + uSunDir);
    float s = pow(max(dot(n, H), 0.), 36.);
    o += (alb * .6 + .4) * smoothstep(.35, .65, s) * gloss * .8 * inSh * uInK.x;
    vec3 H2 = normalize(V + inDir);
    o += L * smoothstep(.3, .7, pow(max(dot(n, H2), 0.), 20.)) * gloss * 1.2;
    float fr = 1. - max(dot(n, V), 0.);
    o += (alb * .5 + .3) * fr * fr * gloss * .5;
  }
  return o;
}
`;

const NOISE = /* glsl */`
uniform vec3 uInA; uniform vec3 uInB; uniform vec3 uInC; uniform vec3 uInD;
float inGlow = 0.; float inGloss = 0.; vec3 inGlowC = vec3(0.); vec2 inTilt = vec2(0.);
float inAA(float d, float w){ float a = fwidth(d) + 1e-4; return 1. - smoothstep(w - a, w + a, d); }
float inLine(float d, float w){ return inAA(abs(d), w); }
float inN(vec2 p){ return texture2D(uNoise, p).r; }
float inN2(vec2 p){ return texture2D(uNoise, p).g; }
`;

/** Main surface. `kind` picks the wall pattern. */
export function shellMat(u, kind, { cut = true } = {}) {
  const P = PATTERNS[kind] || { wall: '' };
  return toon({
    vertexColors: true, key: 'in-shell-' + kind + (cut ? 'c' : ''), soft: 0.2, ramp: 0.0, amb: 1.08, rim: 0.1, shade: 0xf0ecff,
    uniforms: { ...u, uSurf: { value: surfaceArray() } },
    vhead: 'attribute vec4 aS; varying vec4 vS; varying vec2 vT; varying vec2 vInT;' + (cut ? CUT_VERT_HEAD : 'attribute vec4 aC; attribute vec4 aN; varying float vInH; varying float vInCut;'),
    vert: `vS = aS; vT = uv; vInT = aN.xy;\n${SWAY}\n${cut ? CUT_VERT : 'vInH = position.y - aC.z; vInCut = 0.;'}`,
    fhead: `uniform highp sampler2DArray uSurf; varying vec4 vS; varying vec2 vT; varying vec2 vInT; varying float vInH; varying float vInCut;\n${LIGHT_GLSL}${SHADE}${NOISE}
      vec3 inTexW(vec2 p){ return texture(uSurf, vec3(p, 4.)).rgb * 1.25; }
      vec3 inTexG(vec2 p){ return texture(uSurf, vec3(p, 1.)).rgb * 1.25; }
      vec3 inWall(vec3 c, vec2 q, float H){ ${P.wall} return c; }
      vec3 inWains(vec3 c, vec2 q, float H){ ${P.wains || ''} return c; }`,
    frag: /* glsl */`
      float fx = floor(vS.z + .5);
      vec3 tx = texture(uSurf, vec3(vT, floor(vS.x + .5))).rgb * 1.25;
      float macro = texture2D(uNoise, vHdW.xz * .07 + vHdW.y * .05).r;
      bool emit = fx == 3. || fx == 6. || fx == 11. || fx == 12. || fx == 13. || fx == 16. || (fx > 23.5 && fx < 27.5) || fx == 29. || fx == 31.;
      if (!emit) diffuseColor.rgb *= tx * (.95 + macro * .1);
      float wu = vHdW.x + vHdW.z;
      vec2 wq = vec2(dot(vHdW.xz, vec2(vInT.y, -vInT.x)), vInH);
      if (dot(vInT, vInT) < .25) wq.x = wu;
      if (fx == 20.) diffuseColor.rgb = inWall(diffuseColor.rgb, wq, uInK.z);
      else if (fx == 21.) diffuseColor.rgb = inWains(diffuseColor.rgb, wq, uInK.z);
      else if (fx == 10.) {
        float st = abs(fract(wq.x * 2.) - .5);
        diffuseColor.rgb *= 1. - smoothstep(.3, .32, st) * .05;
      } else if (fx == 14. || fx == 15.) {
        vec2 sz = fx == 14. ? vec2(.3, .15) : vec2(.42, .2);
        vec2 g = wq / sz; g.x += mod(floor(g.y), 2.) * .5;
        vec2 f = fract(g); vec2 e = min(f, 1. - f) * sz;
        float k = smoothstep(.008, .025, min(e.x, e.y));
        diffuseColor.rgb = mix(fx == 15. ? vec3(.5, .45, .4) : diffuseColor.rgb * .72, diffuseColor.rgb * (.86 + .24 * hdHash(floor(g))), k);
      } else if (fx == 23.) {
        float n = texture2D(uNoise, vHdW.xy * .21 + vHdW.z * .17).g;
        float vein = 1. - smoothstep(0., .05, abs(sin((vHdW.x + vHdW.y * 1.3 + vHdW.z) * 2.2 + n * 7.)));
        diffuseColor.rgb *= 1. - vein * .13;
      } else if (fx == 30.) {
        float s = step(.5, fract((wu + vHdW.y) * 2.2));
        diffuseColor.rgb = mix(vec3(.03, .03, .04), diffuseColor.rgb, s);
      } else if (fx == 32.) {
        vec2 g = abs(fract(vT * vec2(8., 3.)) - .5);
        diffuseColor.rgb *= mix(.25, 1., step(.28, max(g.x, g.y * .9)));
      }
    `,
    outc: /* glsl */`
      inSh = hdShadow; vec3 Vw = normalize(cameraPosition - vHdW);
      vec3 Nw = transformDirectionByInverseViewMatrix(normal, viewMatrix);
      vec3 alb = diffuseColor.rgb;
      float nv = max(dot(Nw, Vw), 0.), fr = 1. - nv;
      if (fx == 3.) outgoingLight = alb * (1.2 + 1.1 * nv * nv);
      else if (fx == 6.) outgoingLight = alb * (1.05 + .9 * nv * nv) * (1. + .03 * sin(uTime * 3. + vHdW.x * 2.));
      else if (fx == 11.) { float ph = vS.w; outgoingLight = alb * (.3 + .7 * smoothstep(.25, .75, .5 + .5 * sin(uTime * (1.5 + ph * 3.) + ph * 40.))) * 2.3; }
      else if (fx == 12.) { float n = texture2D(uNoise, vec2(wu * 1.5, vHdW.y * 1.2 - uTime * 1.6)).r; outgoingLight = mix(alb * vec3(1.5, .8, .7), alb * 2.2 + vec3(.8, .7, .5), smoothstep(.3, .8, n * .6 + nv * .5)); }
      else if (fx == 13.) { float n = texture2D(uNoise, vec2(wu * .8, vHdW.y * .6 - uTime * .15)).r; float n2 = texture2D(uNoise, vec2(wu * 1.3 + .3, vHdW.y * .9 - uTime * .25)).b; outgoingLight = alb * (.75 + .7 * nv + .5 * n + .4 * smoothstep(.6, .9, n2)); }
      else if (fx == 16.) { float w = fract(vT.x * .5 - uTime * .8); float k = smoothstep(0., .15, w) * (1. - smoothstep(.15, .7, w)); outgoingLight = alb * (.8 + k * 1.5) * (.75 + .4 * nv); }
      else if (fx == 24.) outgoingLight = mix(inShade(outgoingLight, alb, vHdW, Nw, vInH, 0., Vw), alb * 1.15, .75);
      else if (fx == 25.) {
        vec2 q = vT; float scan = .88 + .12 * sin(q.y * 120. - uTime * 5.);
        float col = floor(q.x * 9.);
        float bars = step(.25, fract(q.x * 9.)) * step(q.y, .15 + .45 * hdHash(vec2(col, floor(uTime * 1.2 + vS.w * 9.)))) * step(.08, q.y);
        float ln = 1. - smoothstep(.0, .025, abs(q.y - .74 - .1 * sin(q.x * 10. + uTime * 2. + vS.w * 6.)));
        outgoingLight = alb * (.28 + bars * .7 + ln * 1.8) * scan * 1.5;
      } else if (fx == 26.) {
        // light beyond an open doorway; uv 0..1 across the opening
        vec2 q = vT * 2. - 1.;
        float r = length(q * vec2(.9, .7) + vec2(0., .15));
        float n = texture2D(uNoise, vec2(vT.x * .6 + vHdW.x * .1, vT.y * .3 - uTime * .03)).r;
        outgoingLight = alb * (mix(1.9, .55, smoothstep(.1, 1.1, r)) * (.9 + .2 * n));
      } else if (fx == 27.) {
        vec2 q = vT * 2. - 1.; float r = length(q);
        float n = texture2D(uNoise, vT * .5 + vec2(0., -uTime * .04)).g;
        outgoingLight = alb * mix(.5, .04, smoothstep(0., 1., vT.y)) * (.7 + .6 * n) + alb * .05 * (1. - r);
      } else if (fx == 29.) {
        float n = texture2D(uNoise, vec2(wu * .4, vHdW.y * .3 - uTime * .12)).r;
        outgoingLight = alb * (.5 + 1.3 * smoothstep(.3, .9, fr) + .5 * n) * (.85 + .15 * sin(uTime * 1.7 + vHdW.x));
      } else if (fx == 31.) {
        float n = texture2D(uNoise, vec2(wu * 1.2, vHdW.y - uTime * 1.1)).r;
        outgoingLight = mix(alb * 1.3, alb * 2. + vec3(.6, .6, .8), smoothstep(.35, .85, n * .6 + nv * .55));
      } else if (fx == 28.) {
        outgoingLight = inVoid(outgoingLight, vHdW);
      } else {
        float gl = fx == 1. ? .45 : fx == 7. ? .8 : fx == 8. || fx == 14. ? .25 : fx == 23. ? .35 : inGloss;
        outgoingLight = inShade(outgoingLight, alb, vHdW, Nw, vInH, gl, Vw);
        if (fx == 7.) {
          vec3 R = reflect(-Vw, Nw);
          float env = smoothstep(-.2, .5, R.y) * .55 + smoothstep(.75, .9, sin(R.x * 4. + R.z * 3. + vHdW.y)) * .3;
          outgoingLight = outgoingLight * (.62 + env * .75) + alb * fr * fr * .4;
        } else if (fx == 2.) {
          float d = fract(wu * .7 + vHdW.y * .6 + (Vw.x + Vw.z) * .3);
          float g = step(.5, d) * step(d, .62) + step(.68, d) * step(d, .72);
          outgoingLight = mix(alb * .55, vec3(.3, .44, .64), .4) * (.5 + .5 * uInK.x) + g * .14 + fr * .2;
        } else if (fx == 4. || fx == 17.) outgoingLight += alb * fr * fr * .35;
        else if (fx == 5.) outgoingLight += alb * uSunCol * .12 * hdShadow;
        else if (fx == 22.) outgoingLight = mix(outgoingLight, alb * (uAmbSky + uSunCol * .5) * max(uInK.x, .6), .6);
        outgoingLight += inGlowC * inGlow;
      }
    `,
  });
}

/** Floor: procedural pattern under a painted overlay (rgb, coverage). */
export function floorMat(u, kind, overlay, obox, clip) {
  const P = PATTERNS[kind] || { floor: `c *= inTex(p * .45, ${kind.slice(6) || 0}.); inGloss = .4;` };
  return toon({
    key: 'in-floor-' + kind + (clip ? 'c' : ''), soft: 0.3, amb: 1.05, shade: 0xf0ecff,
    uniforms: { ...u, uInOver: { value: overlay }, uInOverB: { value: obox }, uSurf: { value: surfaceArray() } },
    vhead: 'attribute float aH; varying float vInH;', vert: 'vInH = aH;',
    fhead: `uniform sampler2D uInOver; uniform vec4 uInOverB; uniform highp sampler2DArray uSurf; uniform vec4 uInHoles[4]; uniform vec2 uInHoleR[4]; varying float vInH;
      ${LIGHT_GLSL}${SHADE}${NOISE}
      vec3 inTex(vec2 p, float l){ return texture(uSurf, vec3(p, l)).rgb * 1.25; }
      vec3 inFloor(vec3 c, vec2 p, float e){ ${P.floor} return c; }`,
    frag: /* glsl */`
      vec2 fp = vHdW.xz;
      float e = -inEdge(fp);
      ${clip ? 'if (e < -.45) discard;' : ''}
      for (int i = 0; i < 4; i++) {
        vec4 H = uInHoles[i]; if (H.z < 0.) break;
        vec2 r = fp - H.xy, ax = uInHoleR[i];
        vec2 l = abs(vec2(dot(r, ax), dot(r, vec2(-ax.y, ax.x))));
        if (l.x < H.z && l.y < H.w) discard;
      }
      vec3 fc = inFloor(uInC, fp, e);
      vec4 ov = texture2D(uInOver, (fp - uInOverB.xy) * uInOverB.zw);
      float grain = .94 + .12 * texture2D(uNoise, fp * .9).a;
      fc = mix(fc, ov.rgb * grain, ov.a);
      inGloss *= 1. - ov.a * .7; inGlow *= 1. - ov.a;
      diffuseColor.rgb = fc;
    `,
    outc: /* glsl */`
      inSh = hdShadow; vec3 Vw = normalize(cameraPosition - vHdW);
      vec3 Nw = transformDirectionByInverseViewMatrix(normal, viewMatrix);
      vec3 alb = diffuseColor.rgb;
      float ao = 1. - .38 * uInK.y * (1. - smoothstep(-.1, 1.5, e));
      vec3 L = inLamps(vHdW + vec3(0., .3, 0.), Nw);
      outgoingLight = outgoingLight * uInK.x * ao + alb * L * mix(1., ao, .6);
      float n1 = texture2D(uNoise, fp * .08).r;
      float st = fp.x * .35 - fp.y * .5 + (Vw.x - Vw.z) * 1.5 + (n1 - .5) * .6;
      float sh = smoothstep(.55, .95, sin(st * 1.3)) * .6 + smoothstep(.8, 1., sin(st * 3.1 + 1.)) * .4;
      float fr = 1. - max(Vw.y, 0.);
      float g = inGloss * uInK.w;
      outgoingLight += (vec3(1., .97, .94) * (uAmbSky + uSunCol * .6) * uInK.x + L) * g * (sh * .8 + fr * fr * 1.5) * (.4 + .6 * hdShadow);
      // lamps mirrored in a polished floor
      vec3 R = reflect(-Vw, Nw);
      outgoingLight += inIrr(vHdW + R * (2.2 / max(R.y, .3))) * g * (.5 + fr) * (.6 + .8 * n1);
      outgoingLight += inGlowC * inGlow;
    `,
  });
}

/** Painted decals. aS.z: 0 lit, 1 self-lit, 2 window view. */
export function decalMat(u, map) {
  return toon({
    map, vertexColors: true, key: 'in-decal', soft: 0.2, amb: 1.1, side: THREE.DoubleSide,
    uniforms: { ...u },
    vhead: 'attribute vec4 aS; varying vec4 vS;' + CUT_VERT_HEAD,
    vert: `vS = aS;\n${SWAY}\n${CUT_VERT}`,
    fhead: `varying vec4 vS; varying float vInH; varying float vInCut; ${LIGHT_GLSL}${SHADE}`,
    outc: /* glsl */`
      inSh = hdShadow; vec3 Vw = normalize(cameraPosition - vHdW);
      vec3 Nw = transformDirectionByInverseViewMatrix(normal, viewMatrix);
      vec3 alb = diffuseColor.rgb;
      if (vS.z > 1.5) {
        float g = fract((vHdW.x + vHdW.z) * .45 + vHdW.y * .35 + (Vw.x + Vw.z) * .6);
        float gl = smoothstep(.5, .52, g) * (1. - smoothstep(.62, .64, g)) + smoothstep(.7, .71, g) * (1. - smoothstep(.74, .75, g));
        outgoingLight = alb + gl * .08;
      } else if (vS.z > .5) outgoingLight = alb;
      else outgoingLight = max(inShade(outgoingLight, alb, vHdW, Nw, vInH, 0., Vw), alb * .3 * max(uInK.x, .7));
    `,
  });
}

/** Additive light cards. aS.z: 0 pool, 1 shaft, 2 window patch, 3 round patch. */
export function glowMat(u) {
  return shader({
    uniforms: { ...u }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexColors: true,
    vertexShader: CUT_VERT_HEAD + /* glsl */`
      attribute vec4 aS; varying vec3 vC; varying vec2 vU; varying float vK; varying vec3 vW;
      void main(){
        float k = aC.w > .5 ? inCut(aC.xy, aN.xy) * aN.w : 0.;
        vC = color * (1. - smoothstep(.1, .5, k)) * (.94 + .06 * sin(uTime * 1.7 + position.x * .7 + position.z));
        vU = uv; vK = aS.z; vW = position; vInH = 0.; vInCut = k;
        gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vC; varying vec2 vU; varying float vK; varying vec3 vW;
      void main(){
        float a; vec2 q = vU * 2. - 1.;
        if (vK < .5) { a = clamp(1. - length(q), 0., 1.); a = a * a * (3. - 2. * a); a *= a; }
        else if (vK < 1.5) {
          a = smoothstep(1., .2, abs(q.x)) * smoothstep(0., .12, vU.y) * (1. - smoothstep(.25, 1., vU.y));
          a *= .65 + .7 * texture2D(uNoise, vec2(vU.x * .8 + vW.x * .1 + uTime * .01, vU.y * .1)).r;
          a *= smoothstep(2., 6., length(vW - cameraPosition));
        } else if (vK < 2.5) {
          vec2 e = smoothstep(vec2(1.), vec2(.85), abs(q));
          vec2 m = smoothstep(vec2(.03), vec2(.1), abs(q));
          a = e.x * e.y * m.x * m.y;
        } else a = smoothstep(1., .8, length(q));
        gl_FragColor = vec4(hdDim(vC * a), 1.);
      }`,
  });
}

/** Props a chapter built with the town kit pick up the baked light and dissolve in front of the player. */
export function adoptProps(u, base, { cut, key }) {
  const m = base.clone();
  const prev = base.onBeforeCompile, ck = base.customProgramCacheKey() + '|in' + (cut ? 'c' : '');
  m.customProgramCacheKey = () => ck;
  const own = { ...u, uInPK: { value: key } };
  m.userData.u = own;
  m.onBeforeCompile = (s, r) => {
    prev(s, r);
    Object.assign(s.uniforms, own);
    s.fragmentShader = s.fragmentShader
      .replace('void main() {', `${LIGHT_GLSL}\nuniform vec4 uInCut; uniform float uInPK;\nvoid main() {`)
      .replace('#include <opaque_fragment>', `
      {
        vec3 iN = transformDirectionByInverseViewMatrix(normal, viewMatrix);
        float ifx = floor(vS.z + .5);
        if (ifx != 3. && ifx != 2. && ifx != 6.) outgoingLight = outgoingLight * uInPK + diffuseColor.rgb * inLamps(vHdW, iN);
      }
      #include <opaque_fragment>`);
    if (cut) s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      if (uInCut.w > 0. && vHdW.y > uInCut.y - .6) {
        vec3 ax = uInCut.xyz - cameraPosition; float L = length(ax); ax /= max(L, 1e-3);
        vec3 r = vHdW - cameraPosition; float t = dot(r, ax);
        float d = length(r - ax * t);
        float k = smoothstep(1.3, 2.6, d);
        k = mix(k, 1., smoothstep(L - 2.2, L - 1., t));
        k = max(k, 1. - smoothstep(-.6, 0., vHdW.y - uInCut.y));
        if (k < 1. && k <= hdIGN(gl_FragCoord.xy) * .98 + .01) discard;
      }`);
  };
  return m;
}

const FLORA_HEAD = `${LIGHT_GLSL}${CUT_GLSL}
vec3 civLights(vec3 w, vec3 n){ return inLamps(w, n) * .8; }
vec3 civHaze(vec3 c, vec3 w){
  if (uInCut.w > 0.) {
    vec3 ax = uInCut.xyz - cameraPosition; float L = length(ax); ax /= max(L, 1e-3);
    vec3 r = w - cameraPosition; float t = dot(r, ax);
    float k = mix(smoothstep(1.5, 3., length(r - ax * t)), 1., smoothstep(L - 2., L - .8, t));
    if (k < 1. && k <= hdIGN(gl_FragCoord.xy) * .98 + .01) discard;
  }
  return inVoid(c * mix(1., uInK.x, .7), w);
}`;

export function leafMat(u) { const m = floraMat(u, FLORA_HEAD); m.customProgramCacheKey = () => 'in-flora'; return m; }
