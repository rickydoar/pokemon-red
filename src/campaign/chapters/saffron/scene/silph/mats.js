import * as THREE from 'three';
import { toon, shader } from '../../../../../hd/shared.js';
import { surfaceArray } from '../../../../../hd/town/tex.js';
import { roomUniforms, F } from '../../../../../hd/rooms/civic/kit.js';

// Surfaces of Silph Co. Codes 0-9 match the civic kit so its props can be reused.

export const FX = { ...F, blink: 10, flow: 11, breathe: 12, hazard: 13, slat: 14, liquid: 15 };

export const LIGHTS = /* glsl */`
uniform vec3 uPal[6];
uniform vec4 uRoom; uniform vec4 uHaze;
uniform vec4 uLP[6]; uniform vec4 uLC[6];
uniform float uPulse; uniform vec3 uPulseCol;
vec3 civLights(vec3 w, vec3 n){
  vec3 acc = vec3(0.);
  for (int i = 0; i < 6; i++) {
    vec3 d = uLP[i].xyz - w; float l = length(d) + 1e-4;
    float a = clamp(1. - l / max(uLP[i].w, 1e-3), 0., 1.);
    acc += uLC[i].rgb * (a * a * clamp(dot(n, d / l) * .6 + .4, 0., 1.));
  }
  return acc;
}
vec3 civHaze(vec3 c, vec3 w){ return c; }
`;

export function uniforms(pal) {
  const u = roomUniforms({ hw: 500, hd: 500, pal, hazeK: 0, pulse: 0xff3020 });
  u.uAlert = { value: 1 };
  return u;
}

export function surfaceMat(u) {
  return toon({
    vertexColors: true, key: 'silph-main', soft: 0.2, ramp: 0.0, amb: 1.08, rim: 0.14, shade: 0xe8ecff,
    uniforms: { ...u, uSurf: { value: surfaceArray() } },
    vhead: 'attribute vec4 aS; varying vec4 vS; varying vec2 vT;',
    vert: /* glsl */`
      vS = aS; vT = uv;
      if (aS.y > 0.) {
        float ph = aS.w * 6.283 + position.x * .9 + position.z * .7;
        transformed.x += aS.y * 1.6 * sin(uTime * 1.3 + ph);
        transformed.z += aS.y * 1.1 * sin(uTime * 1.1 + ph * 1.3 + position.y * 1.5);
      }`,
    fhead: `uniform highp sampler2DArray uSurf; uniform float uAlert; varying vec4 vS; varying vec2 vT; ${LIGHTS}`,
    frag: /* glsl */`
      float code = floor(vS.z + .5); float slot = floor(code / 16.); float fx = code - slot * 16.;
      if (slot > .5) diffuseColor.rgb *= uPal[int(slot) - 1];
      vec3 tx = texture(uSurf, vec3(vT, floor(vS.x + .5))).rgb * 1.25;
      float macro = texture2D(uNoise, vHdW.xz * .06 + vHdW.y * .04).r;
      bool lit = fx == 3. || fx == 6. || fx == 7. || (fx > 9.5 && fx < 12.5) || fx == 15.;
      if (!lit) diffuseColor.rgb *= tx * (.96 + macro * .08);
      if (fx == 8.) {
        float n = texture2D(uNoise, vHdW.xy * .21 + vHdW.z * .17).g;
        float vein = 1. - smoothstep(0., .05, abs(sin((vHdW.x + vHdW.y * 1.3 + vHdW.z) * 2.2 + n * 7.)));
        diffuseColor.rgb *= 1. - vein * .12;
      } else if (fx == 9.) {
        float n = texture2D(uNoise, vHdW.xy * .5 + vHdW.z * .4).r;
        diffuseColor.rgb *= mix(vec3(.8, .7, .62), vec3(1.06, 1.04, 1.), smoothstep(.25, .7, n));
      } else if (fx == 13.) {
        float s = fract((vHdW.x + vHdW.z + vHdW.y) * 2.2);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.03, .035, .05), step(.5, s));
      } else if (fx == 14.) {
        float s = fract((vHdW.x + vHdW.z) * 5.);
        diffuseColor.rgb *= .62 + .45 * smoothstep(.0, .3, s) * (1. - smoothstep(.75, 1., s));
      }
    `,
    outc: /* glsl */`
      vec3 Vw = normalize(cameraPosition - vHdW);
      vec3 Nw = transformDirectionByInverseViewMatrix(normal, viewMatrix);
      float nv = max(dot(Nw, Vw), 0.); float fr = 1. - nv;
      vec3 alb = diffuseColor.rgb;
      outgoingLight += alb * civLights(vHdW, Nw);
      if (fx == 1. || fx == 8.) {
        vec3 H = normalize(Vw + uSunDir);
        float s = pow(max(dot(Nw, H), 0.), 40.);
        vec3 R = reflect(-Vw, Nw);
        float env = smoothstep(.55, .75, R.y) * .08 + smoothstep(.1, .2, R.y) * (1. - smoothstep(.25, .35, R.y)) * .06;
        outgoingLight += (alb * .6 + .4) * smoothstep(.35, .6, s) * (fx == 8. ? .25 : .45) * hdShadow + (alb * .5 + .5) * (fr * fr * .22 + env);
      } else if (fx == 2.) {
        vec3 R = reflect(-Vw, Nw);
        float band = smoothstep(-.2, .5, R.y) * .5 + smoothstep(.75, .9, sin(R.x * 4. + R.z * 3. + vHdW.y + vHdW.x * .3)) * .22;
        vec3 H = normalize(Vw + uSunDir);
        float s = pow(max(dot(Nw, H), 0.), 24.);
        outgoingLight = outgoingLight * (.66 + band * .7) + (alb * .8 + .25) * smoothstep(.4, .65, s) * .7 * hdShadow + alb * fr * fr * .4;
      } else if (fx == 3.) {
        outgoingLight = alb * (.85 + .35 * nv);
      } else if (fx == 4.) {
        outgoingLight += alb * fr * fr * .35;
      } else if (fx == 5.) {
        outgoingLight += alb * uSunCol * .10 * hdShadow;
      } else if (fx == 6.) {
        outgoingLight = mix(outgoingLight, alb, .8);
      } else if (fx == 7.) {
        outgoingLight = alb * (.9 + .1 * sin(uTime * 2.2 + vHdW.x * .8)) + uPulseCol * uPulse;
      } else if (fx == 9.) {
        outgoingLight += vec3(1., .85, .65) * smoothstep(.5, .9, fr) * .12;
      } else if (fx == 10.) {
        float ph = vS.w;
        float b = step(.38, fract(sin(floor(uTime * (1.5 + ph * 3.) + ph * 91.) * 12.9898 + ph * 78.233) * 43758.5453));
        outgoingLight = alb * (.18 + 1.25 * b);
      } else if (fx == 11.) {
        float s = fract((vHdW.x + vHdW.z + vHdW.y * 2.) * .22 - uTime * .45);
        outgoingLight = alb * (.55 + 1.3 * smoothstep(.55, .95, s) * (1. - smoothstep(.95, 1., s)));
      } else if (fx == 12.) {
        outgoingLight = alb * (.7 + .55 * (.5 + .5 * sin(uTime * 2.6 + vS.w * 6.283 + vHdW.x * .5)));
      } else if (fx == 15.) {
        float n = texture2D(uNoise, vec2((vHdW.x + vHdW.z) * .5, vHdW.y * .35 - uTime * .12)).b;
        float n2 = texture2D(uNoise, vec2((vHdW.x - vHdW.z) * .3 + uTime * .03, vHdW.y * .2 - uTime * .05)).r;
        outgoingLight = alb * (.55 + .5 * nv + .35 * n2) + alb * smoothstep(.72, .95, n) * .7 + vec3(.5, .8, 1.) * fr * fr * .3;
      }
    `,
  });
}

/** Decals. aS.z: 0 lit, 1 self-lit, 3 screen with scanlines, 4 screen that flickers under alert. */
export function decalMat(u, map) {
  return toon({
    map, vertexColors: true, key: 'silph-decal', soft: 0.2, amb: 1.1,
    uniforms: { ...u },
    vhead: 'attribute vec4 aS; varying float vMode; varying vec2 vD;',
    vert: 'vMode = aS.z; vD = uv;',
    fhead: `uniform float uAlert; varying float vMode; varying vec2 vD; ${LIGHTS}`,
    outc: /* glsl */`
      vec3 Nw = transformDirectionByInverseViewMatrix(normal, viewMatrix);
      if (vMode > 2.5) {
        float y = vHdW.y + vHdW.z * .5;
        float scan = .94 + .06 * sin(y * 90.);
        float roll = smoothstep(.92, 1., fract(y * .35 - uTime * .25)) * .12;
        vec3 c = diffuseColor.rgb * scan + roll * vec3(.5, .8, 1.);
        if (vMode > 3.5) {
          float l = dot(c, vec3(.3, .5, .2));
          float fl = .85 + .15 * step(.3, fract(sin(floor(uTime * 7.) + floor(vHdW.x)) * 437.5));
          c = mix(c, vec3(1.25, .3, .24) * (l * 1.5 + .06) * fl, uAlert * .6);
        }
        outgoingLight = c;
      } else if (vMode > .5) outgoingLight = diffuseColor.rgb;
      else outgoingLight = max(outgoingLight + diffuseColor.rgb * civLights(vHdW, Nw), diffuseColor.rgb * .5);
    `,
  });
}

/**
 * Floor. aS: x pattern, y tile size, z sheen. Patterns: 0 tiles, 1 checker, 2 marble, 3 planks,
 * 4 carpet tiles, 5 raised tech floor, 6 plain carpet, 7 diamond plate, 8 hex-ish inlay.
 * The mask's red channel turns the pattern off under rugs and inlays.
 */
export function floorMat(u, map, mask) {
  return toon({
    map, vertexColors: true, key: 'silph-floor', soft: 0.3, amb: 1.05,
    uniforms: { ...u, uMask: { value: mask } },
    vhead: 'attribute vec4 aS; varying vec4 vS; varying vec2 vF;',
    vert: 'vS = aS; vF = uv;',
    fhead: `uniform sampler2D uMask; uniform float uAlert; varying vec4 vS; varying vec2 vF; ${LIGHTS}`,
    frag: /* glsl */`
      float st = floor(vS.x + .5); float ts = vS.y;
      vec2 p = vHdW.xz;
      vec2 fp = p / ts, sc = vec2(1.);
      if (st == 2.) fp.x += .5 * mod(floor(fp.y), 2.);
      if (st == 3.) { fp = vec2(p.x / (ts * 6.), p.y / ts); fp.x += hdHash(vec2(floor(fp.y), 3.)); sc = vec2(6., 1.); }
      vec2 id = floor(fp), f = fract(fp);
      vec2 ed = min(f, 1. - f) * sc;
      float e = min(ed.x, ed.y) * ts;
      float aa = fwidth(p.x) + fwidth(p.y) + .004;
      float line = 1. - smoothstep(.012, .012 + aa, e);
      float hsh = hdHash(id + 17.);
      float n1 = texture2D(uNoise, p * .08).r, n2 = texture2D(uNoise, p * .23 + hsh).g, n3 = texture2D(uNoise, p * 1.7).a;
      float pat = 1. + (hsh - .5) * .08, grout = .16;
      if (st == 1.) pat *= mod(id.x + id.y, 2.) > .5 ? .78 : 1.04;
      else if (st == 2.) { float v = 1. - smoothstep(0., .07, abs(sin((p.x * .8 + p.y * 1.1) * 2.2 + n2 * 9. + hsh * 6.))); pat *= 1. - v * .08; grout = .12; }
      else if (st == 3.) { pat = 1. + (hsh - .5) * .2; pat *= .92 + .16 * texture2D(uNoise, vec2(p.x * .05 + hsh, p.y * .9)).a; grout = .25; }
      else if (st == 4.) { float o = mod(id.x + id.y, 2.); float s = o > .5 ? f.x : f.y; pat = (o > .5 ? .9 : 1.03) * (.97 + .05 * sin(s * 40.)) * (.95 + n3 * .1); grout = .08; }
      else if (st == 5.) {
        vec2 q = abs(f - .5); float vent = step(.72, hsh) * step(max(q.x, q.y), .36);
        vec2 g = fract(f * 10.) - .5; pat *= 1. - vent * (1. - smoothstep(.18, .3, length(g))) * .45;
        pat *= 1. - (1. - smoothstep(.02, .05, length(q - .44))) * .3; grout = .35;
      }
      else if (st == 6.) { pat = .95 + n3 * .1; grout = 0.; line = 0.; }
      else if (st == 7.) { vec2 g = fract(p * 4.) - .5; float o = mod(floor(p.x * 4.) + floor(p.y * 4.), 2.); g.x *= o * 2. - 1.; float d = abs(g.x + g.y) + abs(g.x - g.y) * 3.; pat *= 1. + (1. - smoothstep(.3, .45, d)) * .18 * (1. - smoothstep(.04, .1, aa)); grout = .3; }
      else if (st == 8.) { vec2 q = abs(f - .5); float dm = q.x + q.y; pat *= dm > .5 ? .86 : 1.03; pat *= 1. - (1. - smoothstep(.01, .03, abs(dm - .5))) * .15; grout = .1; }
      pat *= 1. - line * grout;
      vec3 mk = texture2D(uMask, vF).rgb;
      float mask = 1. - mk.r;
      diffuseColor.rgb *= mix(.96 + n3 * .08, pat, mask) * (.96 + n1 * .08);
    `,
    outc: /* glsl */`
      vec3 Vw = normalize(cameraPosition - vHdW);
      outgoingLight += diffuseColor.rgb * civLights(vHdW, vec3(0., 1., 0.));
      float s = p.x * .35 - p.y * .5 + Vw.x * 1.5 + (n1 - .5) * .6;
      float sh = smoothstep(.55, .95, sin(s * 1.3)) * .6 + smoothstep(.8, 1., sin(s * 3.1 + 1.)) * .4;
      float fr = 1. - max(Vw.y, 0.);
      outgoingLight += vec3(1., .98, .96) * vS.z * (sh * .8 + fr * fr * 1.5) * (.4 + .6 * hdShadow) * mask * (1. - line);
      outgoingLight += diffuseColor.rgb * mk.g * (.9 + .5 * sin(uTime * 2. - (p.x + p.y) * .8));
    `,
  });
}

/** City view behind glass, with parallax. uv.y runs 0..1 up the pane. */
export function windowMat(u, map, span) {
  return shader({
    uniforms: { uMap: { value: map }, uSpan: { value: span }, uAlert: u.uAlert },
    vertexShader: `varying vec3 vW; varying vec2 vU; varying vec3 vN;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vU = uv; vN = normal; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform sampler2D uMap; uniform float uSpan; uniform float uAlert; varying vec3 vW; varying vec2 vU; varying vec3 vN;
      void main(){
        vec3 V = normalize(vW - cameraPosition);
        float along = abs(vN.z) > .5 ? vW.x : vW.z;
        float side = abs(vN.z) > .5 ? V.x / max(abs(V.z), .3) : V.z / max(abs(V.x), .3);
        vec2 uv = vec2((along + side * 5.) / uSpan, clamp(vU.y * .86 + .07 + (V.y + .75) * .25, .01, .99));
        vec3 c = texture2D(uMap, uv).rgb;
        c = mix(c, c * vec3(.86, .84, .96), uAlert * .8);
        float g = fract(along * .32 + vW.y * .3 + side * .8);
        float gl = smoothstep(.5, .52, g) * (1. - smoothstep(.6, .62, g)) + smoothstep(.68, .69, g) * (1. - smoothstep(.72, .73, g));
        c += gl * .07 + vec3(.5, .7, 1.) * .06 * vU.y;
        gl_FragColor = vec4(hdDim(c * 1.05), 1.);
      }`,
  });
}

/**
 * Animated light. aS: x, y = centre offset or size, z = kind, w = phase.
 * 0 warp pad disc, 1 warp column, 2 rising mote, 3 alert pool, 4 alert beacon sweep, 5 hologram,
 * 6 chevrons, 7 energy bars, 8 soft pulse pool, 9 scan line.
 */
export function fxMat() {
  return shader({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexColors: true,
    uniforms: { uA: { value: 1 } },
    vertexShader: `attribute vec4 aS; varying vec3 vC; varying vec2 vU; varying vec4 vK; varying vec3 vW; varying float vF;
      void main(){
        vec4 w = modelMatrix * vec4(position, 1.); vC = color; vU = uv; vK = aS; vF = 1.;
        if (aS.z > 1.5 && aS.z < 2.5) {
          float t = fract(aS.w * 7.31 + uTime * (.25 + fract(aS.w * 13.7) * .3));
          float a = aS.w * 40. + t * 3.;
          w.xyz += vec3(cos(a) * .25, t * aS.y, sin(a) * .25);
          vec4 mv = viewMatrix * w; mv.xy += (uv * 2. - 1.) * aS.x;
          vF = smoothstep(0., .15, t) * (1. - smoothstep(.6, 1., t));
          vW = w.xyz; gl_Position = projectionMatrix * mv; return;
        }
        vW = w.xyz;
        if ((aS.z > .5 && aS.z < 1.5) || (aS.z > 4.5 && aS.z < 5.5)) { vec3 n = normalize(mat3(modelMatrix) * normal); vF = abs(dot(n, normalize(cameraPosition - w.xyz))); }
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `uniform float uA; varying vec3 vC; varying vec2 vU; varying vec4 vK; varying vec3 vW; varying float vF;
      float ring(float r, float c, float w){ return 1. - smoothstep(w * .4, w, abs(r - c)); }
      void main(){
        float k = floor(vK.z + .5), t = uTime + vK.w * 10.;
        vec2 q = vU * 2. - 1.; float r = length(q), an = atan(q.y, q.x);
        vec3 c = vC; float a = 0.;
        if (k < .5) {
          float seg = step(.35, fract(an / 6.2832 * 12. + t * .15));
          float seg2 = step(.5, fract(an / 6.2832 * 6. - t * .25));
          float wave = fract(t * .6);
          a = ring(r, .93, .06) * 1.2 + ring(r, .78, .07) * seg + ring(r, .55, .05) * seg2 * .9 + ring(r, wave * .9, .08) * (1. - wave) * 1.3;
          a += (1. - smoothstep(0., 1., r)) * (.35 + .15 * sin(t * 3.));
          a += ring(r, .25 + .04 * sin(t * 3.), .06);
          float hex = abs(sin(an * 3. + t)); a += (1. - smoothstep(.0, .12, hex)) * step(.3, r) * step(r, .5) * .6;
          c = mix(c, vec3(1.), clamp(a - .8, 0., .6));
        } else if (k < 1.5) {
          float s = texture2D(uNoise, vec2(vU.x * 2., vU.y * .3 - t * .5)).r;
          float band = smoothstep(.75, 1., sin((vU.y * 2.5 - t * .9) * 6.283));
          a = pow(vF, 1.6) * (1. - smoothstep(.1, 1., vU.y)) * smoothstep(0., .06, vU.y) * (.25 + s * .8 + band * .7);
        } else if (k < 2.5) {
          vec2 b = abs(q); a = (pow(clamp(1. - r, 0., 1.), 2.) + clamp(1. - (sqrt(b.x) + sqrt(b.y)), 0., 1.) * 1.5) * vF;
        } else if (k < 3.5) {
          float p = .5 + .5 * sin(t * 4.2); p = p * p;
          a = pow(clamp(1. - r, 0., 1.), 1.6) * (.25 + .95 * p);
        } else if (k < 4.5) {
          float sw = cos(an - t * 3.2); float sw2 = cos(an - t * 3.2 + 3.1416);
          float lobe = pow(max(max(sw, sw2), 0.), 10.);
          a = lobe * (1. - smoothstep(.2, 1., r)) * smoothstep(0., .1, r) + pow(clamp(1. - r * 2.5, 0., 1.), 2.) * .6;
        } else if (k < 5.5) {
          float scan = .6 + .4 * sin(vW.y * 60. - t * 6.);
          float fl = .85 + .15 * sin(t * 23.) * sin(t * 7.);
          a = (.25 + (1. - vF) * 1.1) * scan * fl;
        } else if (k < 6.5) {
          float c3 = vU.y * vK.x, cell = floor(c3), yy = fract(c3);
          float dd = abs(yy - (.72 - abs(q.x) * .5));
          float on = .35 + .65 * pow(.5 + .5 * cos((cell / vK.x - t * .7) * 6.2832), 2.);
          a = (1. - smoothstep(.1, .15, dd)) * (1. - smoothstep(.75, .85, abs(q.x))) * on;
        } else if (k < 7.5) {
          float bars = smoothstep(.32, .12, abs(fract(vU.x * vK.x) - .5));
          float fl = .6 + .4 * sin(vU.y * 12. - t * 5. + floor(vU.x * vK.x) * 1.7);
          float flick = .8 + .2 * step(.2, fract(sin(floor(t * 12.)) * 91.7));
          a = (bars * fl * 1.1 + .12 + .1 * sin(vU.y * 80.)) * flick + smoothstep(.9, 1., abs(q.y)) * .8;
        } else if (k < 8.5) {
          a = pow(clamp(1. - r, 0., 1.), 2.) * (.75 + .25 * sin(t * 2.4));
        } else {
          float s = abs(fract(vU.y - t * .35) - .5);
          vec2 g = abs(fract(vU * vec2(vK.x, vK.y)) - .5);
          a = (1. - smoothstep(0., .08, s)) * .8 + step(.46, max(g.x, g.y)) * .18;
        }
        gl_FragColor = vec4(hdDim(c * a * uA), 1.);
      }`,
  });
}

/** Stylised pool and tank water. */
export function waterMat() {
  return shader({
    vertexColors: true, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 aS; varying vec3 vW; varying vec3 vC; varying vec2 vU; varying float vK; varying vec3 vN;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vC = color; vU = uv; vK = aS.z; vN = normal; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec3 vW; varying vec3 vC; varying vec2 vU; varying float vK; varying vec3 vN;
      void main(){
        vec2 p = abs(vN.y) > .5 ? vW.xz : vec2(vW.x + vW.z, vW.y);
        float a = texture2D(uNoise, p * .22 + vec2(uTime * .03, uTime * .02)).b;
        float b = texture2D(uNoise, p * .27 - vec2(uTime * .025, -uTime * .015) + .3).b;
        float caus = smoothstep(.6, .95, 1. - abs(a - b) * 2.2) * smoothstep(.2, .7, a + b * .4);
        vec2 e = min(vU, 1. - vU);
        float edge = 1. - smoothstep(0., .12, min(e.x, e.y) + (a - .5) * .05);
        vec3 c = vC * (.85 + .3 * a) + vec3(.7, .95, 1.) * caus * .22;
        float al = .82;
        if (vK < .5) { c = mix(c, vec3(.9, 1., 1.), edge * .55); }
        else {
          c = vC * mix(.45, 1.2, vU.y) + vec3(.5, .9, 1.) * caus * .06;
          float ray = smoothstep(.55, .8, texture2D(uNoise, vec2(p.x * .15 + p.y * .05 + uTime * .01, .3)).r);
          c += vec3(.4, .8, 1.) * ray * vU.y * .4; al = .42;
        }
        gl_FragColor = vec4(hdDim(c), al);
      }`,
  });
}

/** The city far below the tower. */
export function cityMat(u, o) {
  return toon({
    vertexColors: true, key: 'silph-city', soft: 0.3, amb: 1.1,
    uniforms: { uAlert: u.uAlert, uAir: { value: new THREE.Color(o.air) }, uDepth: { value: new THREE.Vector3(o.ground, o.haze, o.lit) } },
    vhead: 'attribute vec4 aS; varying vec4 vS; varying vec3 vNw;',
    vert: 'vS = aS; vNw = normal;',
    fhead: 'uniform float uAlert; uniform vec3 uAir; uniform vec3 uDepth; varying vec4 vS; varying vec3 vNw;',
    frag: /* glsl */`
      float win = 0.;
      if (vS.z > .5 && abs(vNw.y) < .5) {
        vec2 p = vec2(vHdW.x + vHdW.z, vHdW.y) / vec2(2.2, 3.2);
        vec2 f = fract(p), id = floor(p);
        float m = step(.18, f.x) * step(f.x, .82) * step(.25, f.y) * step(f.y, .8);
        win = m * step(1. - uDepth.z, hdHash(id + vS.w * 50.));
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.45, .6, .85), m * .8);
      } else if (vS.z > 2.5) {
        vec2 p = vHdW.xz / 2.; vec2 f = abs(fract(p) - .5);
        diffuseColor.rgb *= (.94 + .1 * hdHash(floor(p))) * (1. - .18 * step(.47, max(f.x, f.y)));
      } else if (vS.z < .5) {
        vec2 p = vHdW.xz / 24.; vec2 f = abs(fract(p) - .5);
        float road = step(.4, max(f.x, f.y));
        float dash = step(.495, max(f.x, f.y)) * step(.5, fract((vHdW.x + vHdW.z) * .25));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.16, .18, .24) + dash * .4, road);
      }
    `,
    outc: /* glsl */`
      outgoingLight += vec3(1., .75, .4) * win * .8;
      float h = clamp((vHdW.y - uDepth.x) / 40., 0., 1.);
      float d = length(vHdW - cameraPosition);
      float hz = clamp(uDepth.y * (1.15 - h * .5) + smoothstep(60., 220., d) * .5, 0., .92);
      outgoingLight = mix(outgoingLight, uAir, hz);
      outgoingLight = mix(outgoingLight, outgoingLight * vec3(.7, .66, .85), uAlert * .8);
    `,
  });
}
