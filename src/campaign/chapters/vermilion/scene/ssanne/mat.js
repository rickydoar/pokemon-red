import * as THREE from 'three';
import { toon, shader } from '../../../../../hd/shared.js';
import { surfaceArray } from '../../../../../hd/town/tex.js';
import { F as COZY } from '../../../../../hd/rooms/cozy/mat.js';

// One surface material for the whole ship. It understands the cozy furniture codes, so that
// furniture drops straight in, plus procedural floors, sea views and animated water.

export const F = {
  ...COZY,
  deck: 20, parquet: 21, carpet: 22, marble: 23, tile: 24, disco: 25, pool: 26, view: 27,
  runner: 28, plate: 29, stripe: 30, twinkle: 31, quilt: 32, planks: 33, enamel: 34, bob: 35,
};

const SWAY = /* glsl */`
if (aS.y > 0.) {
  vec3 wp = (modelMatrix * vec4(transformed, 1.)).xyz;
  float ph = aS.w * 6.283 + wp.x * .7 + wp.z * .5;
  if (aS.z > 34.5) {
    // balloons bobbing on their strings
    float q = aS.w * 6.283;
    transformed += vec3(sin(uTime * 1.1 + q) * .7, sin(uTime * 1.6 + q * 1.7), cos(uTime * .9 + q * 2.3) * .6) * aS.y;
  } else {
    float g = hdGust(wp.xz);
    float fl = sin(uTime * 2.6 + ph) * .5 + sin(uTime * 4.7 + ph * 1.7 + wp.y * 3.) * .25;
    float amp = aS.y * (.5 + g * .7);
    transformed += vec3(uWind.x * (.5 + fl * .6) - uWind.y * .4 * sin(uTime * 3.7 + ph), .15 + .15 * fl, uWind.y * (.5 + fl * .6) + uWind.x * .4 * sin(uTime * 3.3 + ph)) * amp;
  }
}`;

const HEAD = /* glsl */`
uniform highp sampler2DArray uSurf; uniform float uEvent;
varying vec4 vS; varying vec2 vT;
float ssLine(float d, float w) { float a = fwidth(d) * .75 + 1e-4; return 1. - smoothstep(w - a, w + a, d); }
float ssEdge(vec2 f, vec2 size) { vec2 e = min(f, 1. - f) * size; return min(e.x, e.y); }
vec3 ssWood(vec2 p) { return texture(uSurf, vec3(p * .62, 1.)).rgb * 1.25; }
`;

const FRAG = /* glsl */`
float fx = floor(vS.z + .5);
vec3 base = diffuseColor.rgb;
vec3 tx = texture(uSurf, vec3(vT, floor(vS.x + .5))).rgb * 1.25;
float macro = texture2D(uNoise, vHdW.xz * .07 + vHdW.y * .05).r;
float wu = vHdW.x + vHdW.z;
vec2 P = vT;
if (fx < 19.5) {
  diffuseColor.rgb *= tx * (.94 + macro * .12);
  if (fx == 10.) {
    float st = abs(fract(wu * 2.5) - .5);
    float band = smoothstep(.28, .32, st) * .07;
    vec2 g = vec2(wu * 2.5, vHdW.y * 2.5 + floor(wu * 2.5) * .5); vec2 f = fract(g) - .5;
    float motif = 1. - smoothstep(.09, .12, abs(f.x) + abs(f.y) * .8);
    diffuseColor.rgb *= mix(vec3(1.), vec3(.9, .86, .86), motif) * (1. - band);
  } else if (fx == 14.) {
    vec2 g = vec2(wu / .3, vHdW.y / .15); g.x += mod(floor(g.y), 2.) * .5;
    vec2 f = fract(g);
    diffuseColor.rgb *= mix(.74, 1., 1. - ssLine(ssEdge(f, vec2(.3, .15)), .006)) * (.95 + .08 * hdHash(floor(g)));
  }
} else if (fx == 20. || fx == 33.) {
  // planks running along P.y
  bool deck = fx == 20.;
  float w = deck ? .3 : .42, L = deck ? 4.2 : 2.6;
  float i = floor(P.x / w), fu = fract(P.x / w);
  float s = P.y / L + hdHash(vec2(i, 3.1)) * 7.;
  float j = floor(s), fv = fract(s);
  float h = hdHash(vec2(i, j));
  vec3 g = ssWood(vec2(P.y * .7 + h * 5., P.x * 1.3 + h * 3.));
  vec3 c = base * g * (.86 + .26 * h) * vec3(1. + (h - .5) * .08, 1., 1. - (h - .5) * .1) * (.92 + macro * .16);
  float e = min(min(fu, 1. - fu) * w, min(fv, 1. - fv) * L);
  float seam = ssLine(e, deck ? .011 : .006);
  c *= .9 + .1 * smoothstep(0., .05, e);
  diffuseColor.rgb = mix(c, deck ? vec3(.07, .05, .045) : c * .55, seam * (deck ? .85 : 1.));
} else if (fx == 21.) {
  // basket-weave parquet
  float S = .9;
  vec2 q = mat2(.7071, -.7071, .7071, .7071) * P / S;
  vec2 id = floor(q), f = fract(q);
  if (mod(id.x + id.y, 2.) > .5) f = f.yx;
  float k = floor(f.y * 4.); vec2 ff = vec2(f.x, fract(f.y * 4.));
  float h = hdHash(id + k * 7.3);
  vec3 c = base * ssWood(vec2(ff.x * .9 + h * 4., ff.y * .3 + h * 3.)) * (.84 + .28 * h) * (.93 + macro * .14);
  float e = ssEdge(ff, vec2(S, S / 4.));
  diffuseColor.rgb = mix(c * (.92 + .08 * smoothstep(0., .04, e)), c * .55, ssLine(e, .006));
} else if (fx == 22.) {
  // trellis carpet
  vec2 q = mat2(.7071, -.7071, .7071, .7071) * P / .8;
  vec2 f = fract(q) - .5;
  float d = abs(f.x) + abs(f.y);
  float lat = ssLine(abs(max(abs(f.x), abs(f.y)) - .5), .018);
  float a = atan(f.y, f.x + 1e-5);
  float mot = 1. - smoothstep(.13, .16, length(f) + .04 * cos(a * 4.));
  float dot2 = 1. - smoothstep(.05, .08, length(.5 - abs(f)));
  vec3 acc = mix(base * 1.3, vec3(.75, .52, .2), .22);
  float wv = texture(uSurf, vec3(P * 1.4, 8.)).r * 1.25;
  diffuseColor.rgb = mix(base, acc, max(lat * .55, max(mot * .6, dot2 * .7))) * (.8 + wv * .2) * (.94 + macro * .12);
} else if (fx == 23.) {
  // marble slabs with navy insets at the corners
  float S = 1.6;
  vec2 q = mat2(.7071, -.7071, .7071, .7071) * P / S;
  vec2 id = floor(q), f = fract(q);
  float chk = mod(id.x + id.y, 2.);
  float n = texture2D(uNoise, P * .11 + id * .37).r;
  float vein = smoothstep(.05, 0., abs(fract(n * 2.5 + P.x * .15) - .5)) * .07;
  vec3 c = mix(base, base * vec3(.86, .84, .86), chk) * (.95 + n * .1) - vein;
  float e = ssEdge(f, vec2(S));
  vec2 cf = min(f, 1. - f) * S; float ins = cf.x + cf.y;
  c = mix(c, vec3(.62, .56, .5), ssLine(e, .008));
  c = mix(c, vec3(.7, .45, .14), ssLine(ins, .3));
  diffuseColor.rgb = mix(c, vec3(.04, .08, .22), ssLine(ins, .26));
} else if (fx == 24.) {
  float S = .75;
  vec2 q = P / S, id = floor(q), f = fract(q);
  float chk = mod(id.x + id.y, 2.);
  vec3 c = mix(vec3(.8, .78, .72), mix(base, vec3(.8), .25), chk) * (.95 + .08 * hdHash(id));
  float e = ssEdge(f, vec2(S));
  diffuseColor.rgb = mix(c * (.9 + .1 * smoothstep(0., .04, e)), vec3(.35, .35, .38), ssLine(e, .01));
} else if (fx == 27.) {
  diffuseColor.rgb = base;
} else if (fx == 28.) {
  // carpet runner: P.x across (centered), P.y along; vS.w = half width
  float hw = vS.w, ax = abs(P.x), e = hw - ax;
  vec3 gold = vec3(.78, .52, .16), dark = base * .45;
  vec3 c = base;
  vec2 f = vec2(P.x, (fract(P.y / 1.6) - .5) * 1.6);
  float d = abs(f.x) + abs(f.y) * .9;
  float r = min(hw - .45, .62);
  c = mix(c, dark, (1. - smoothstep(r - .02, r, d)) * .8);
  c = mix(c, gold, ssLine(abs(d - r), .025) + ssLine(abs(d - r * .55), .015));
  float a = atan(f.y, f.x + 1e-5);
  c = mix(c, gold * 1.1, 1. - smoothstep(r * .22, r * .26, length(f) + r * .07 * cos(a * 8.)));
  vec2 f2 = vec2(ax - r * .95, (fract(P.y / 1.6 + .5) - .5) * 1.6);
  c = mix(c, gold, (1. - smoothstep(.1, .12, abs(f2.x) + abs(f2.y))) * .8);
  float border = step(e, .32);
  vec2 bf = vec2(e - .17, (fract(P.y / .4) - .5) * .4);
  vec3 b = mix(vec3(.04, .07, .2), gold, 1. - smoothstep(.08, .1, abs(bf.x) + abs(bf.y) * .7));
  c = mix(c, b, border);
  c = mix(c, gold, max(ssLine(abs(e - .33), .02), ssLine(abs(e - .04), .02)));
  float wv = texture(uSurf, vec3(P * 1.4, 8.)).r * 1.25;
  diffuseColor.rgb = c * (.78 + wv * .22) * (.95 + macro * .1);
} else if (fx == 29.) {
  // riveted steel deck plate
  vec2 S = vec2(1.6, 1.2);
  vec2 q = P / S; q.x += mod(floor(q.y), 2.) * .5;
  vec2 id = floor(q), f = fract(q);
  float e = ssEdge(f, S);
  vec2 t = mat2(.7071, -.7071, .7071, .7071) * P * 5.;
  vec2 tf = fract(t) - .5; if (mod(floor(t.x) + floor(t.y), 2.) > .5) tf = tf.yx;
  float tread = 1. - smoothstep(.3, .4, abs(tf.x) + abs(tf.y) * 3.);
  vec3 c = base * (.88 + .2 * hdHash(id)) * (.85 + macro * .3) * (1. + tread * .12);
  diffuseColor.rgb = mix(c, c * .5, ssLine(e, .012));
} else if (fx == 30.) {
  float s = step(.5, fract(P.x));
  diffuseColor.rgb = mix(base, vec3(.92, .9, .84), s) * (.85 + texture(uSurf, vec3(P, 8.)).r * .2);
} else if (fx == 32.) {
  vec2 q = mat2(.7071, -.7071, .7071, .7071) * P / .32;
  vec2 f = fract(q) - .5;
  float puff = 1. - max(abs(f.x), abs(f.y)) * 2.;
  float chk = mod(floor(q.x) + floor(q.y), 2.);
  vec3 c = mix(base, mix(base, vec3(.95, .9, .8), .45), chk * vS.w);
  diffuseColor.rgb = c * (.78 + .3 * smoothstep(0., .5, puff)) * (.85 + texture(uSurf, vec3(P * 1.5, 8.)).r * .2);
} else if (fx == 34.) {
  diffuseColor.rgb = base * (.97 + macro * .06);
} else {
  diffuseColor.rgb = base;
}
`;

const OUT = /* glsl */`
vec3 Vw = normalize(cameraPosition - vHdW);
vec3 Nw = transformDirectionByInverseViewMatrix(normal, viewMatrix);
vec3 alb = diffuseColor.rgb;
float nv = max(dot(Nw, Vw), 0.);
float fr = 1. - nv;
if (fx == 3.) {
  outgoingLight = alb * (1.3 + 1.2 * nv * nv);
} else if (fx == 6.) {
  outgoingLight = alb * (1.05 + .9 * nv * nv) * (1. + .03 * sin(uTime * 3. + vHdW.x * 2.));
} else if (fx == 11.) {
  float k = .35 + .65 * smoothstep(.25, .75, .5 + .5 * sin(uTime * (1.5 + vS.w * 3.) + vS.w * 40.));
  outgoingLight = alb * (k * 2.1 + uEvent * 1.5);
} else if (fx == 31.) {
  float k = .5 + .5 * sin(uTime * 3. - vS.w * 6.283);
  outgoingLight = alb * (.7 + 1.8 * smoothstep(.3, .9, k));
} else if (fx == 12.) {
  float n = texture2D(uNoise, vec2(wu * 1.5, vHdW.y * 1.2 - uTime * 1.6)).r;
  outgoingLight = mix(alb * vec3(1.6, .7, .4), vec3(3., 2., .8), smoothstep(.3, .8, n * .6 + nv * .5));
} else if (fx == 13. || fx == 16.) {
  float n = texture2D(uNoise, vec2(wu * .8, vHdW.y * .6 - uTime * .15)).r;
  outgoingLight = alb * (.8 + .6 * nv + .5 * n);
} else if (fx == 25.) {
  // dance floor
  vec2 q = P / 1., id = floor(q), f = fract(q);
  float beat = uTime * 1.6, st = floor(beat), ph = fract(beat);
  float h = hdHash(id + st * 1.7);
  float wave = .5 + .5 * sin(length(id) * 1.1 - beat * 2.);
  float on = smoothstep(.35, .6, mix(h, wave, .55));
  float pick = floor(hdHash(id * .7 + floor(beat / 4.)) * 4.);
  vec3 hue = pick < 1. ? vec3(1., .25, .45) : pick < 2. ? vec3(1., .65, .15) : pick < 3. ? vec3(.2, .6, 1.) : vec3(.6, .3, 1.);
  float e = ssEdge(f, vec2(1.));
  float inner = smoothstep(.04, .07, e);
  vec3 lit = hue * (.3 + on * 1.1 * (1. - ph * .35)) * (.8 + .4 * (1. - length(f - .5)));
  outgoingLight = mix(vec3(.08, .07, .12), lit + outgoingLight * .15, inner);
} else if (fx == 26.) {
  // pool water over tiles
  vec2 q = vHdW.xz;
  float a = texture2D(uNoise, q * .22 + vec2(uTime * .03, uTime * .02)).b;
  float b = texture2D(uNoise, q * .27 - vec2(uTime * .025, -uTime * .03)).b;
  float caust = smoothstep(.08, 0., abs(a - b)) ;
  vec2 tq = (q + (a - .5) * .12) / .4;
  float tl = ssLine(ssEdge(fract(tq), vec2(.4)), .012);
  float lane = step(abs(fract(P.x * .5 + .25) - .5), .06) * step(abs(P.y), vS.w);
  vec3 c = mix(vec3(.12, .62, .85), vec3(.03, .36, .72), smoothstep(0., 1., .5 + .5 * sin(P.y * .4))) ;
  c = mix(c, c * .55, lane * .7) * (1. - tl * .12);
  c += caust * vec3(.45, .6, .6) * .8;
  float sh = mix(.6, 1.05, hdShadow);
  outgoingLight = c * sh + uSkyHorizon * fr * fr * .4;
} else if (fx == 27.) {
  // sea and sky seen through a porthole; uv 0..1
  vec3 T = normalize(vec3(Nw.z, 0., -Nw.x) + 1e-5);
  float par = dot(Vw, T) * .4 + vHdW.x * .13 + vHdW.z * .21;
  float hz = .46 + sin(uTime * .8 + vHdW.x) * .012;
  vec3 sky = mix(vec3(.75, .95, 1.15), vec3(.18, .5, 1.05), smoothstep(hz, 1., P.y));
  float cl = texture2D(uNoise, vec2(P.x * .25 + par + uTime * .004, P.y * .4)).r;
  sky = mix(sky, vec3(1.3), smoothstep(.58, .66, cl) * smoothstep(hz + .05, hz + .2, P.y) * .8);
  vec3 sea = mix(vec3(.03, .22, .55), vec3(.1, .45, .8), smoothstep(0., hz, P.y));
  float w = texture2D(uNoise, vec2(P.x * .5 + par + uTime * .02, P.y * 2.2)).g;
  sea += smoothstep(.68, .74, w) * .45;
  vec3 c = mix(sea, sky, smoothstep(hz - .01, hz + .01, P.y));
  float d = fract(P.x * .8 + P.y * .6 + par * .3);
  c += (step(.5, d) * step(d, .6) + step(.66, d) * step(d, .7)) * .12;
  outgoingLight = c * alb;
} else {
  if (fx == 1. || fx == 35. || fx == 34.) {
    vec3 H = normalize(Vw + uSunDir);
    float s = pow(max(dot(Nw, H), 0.), fx == 34. ? 60. : 36.);
    outgoingLight += (alb * .6 + .4) * smoothstep(.3, .6, s) * (fx == 34. ? .25 : .5) * hdShadow + alb * fr * fr * (fx == 34. ? .12 : .3);
  } else if (fx == 7.) {
    vec3 R = reflect(-Vw, Nw);
    float env = smoothstep(-.4, .7, R.y) * .6 + smoothstep(.4, .8, sin(R.x * 5. + R.z * 3. + R.y * 2.)) * .35;
    vec3 H = normalize(Vw + uSunDir);
    float s = pow(max(dot(Nw, H), 0.), 30.);
    outgoingLight = outgoingLight * (.62 + env * .7) + alb * fr * fr * .35 + (alb * .7 + .3) * smoothstep(.3, .6, s) * .6 * hdShadow;
  } else if (fx == 2.) {
    float d = fract(wu * .7 + vHdW.y * .6 + Vw.x * .3);
    float g = step(.5, d) * step(d, .62) + step(.68, d) * step(d, .72);
    outgoingLight = mix(alb * .45, vec3(.2, .36, .6), .5) * (.8 + .3 * hdLit) + g * .14 + fr * .2;
  } else if (fx == 5.) {
    outgoingLight += alb * uSunCol * .12 * hdShadow;
  } else if (fx == 17.) {
    outgoingLight += alb * fr * fr * .45;
  } else if (fx == 8. || fx == 21. || fx == 23. || fx == 24. || fx == 33.) {
    vec3 R = reflect(-Vw, Nw);
    float s = pow(max(dot(R, uSunDir), 0.), 12.);
    float k = fx == 23. ? 1. : .6;
    outgoingLight += (uSunCol * s * .12 * hdShadow + uSkyHorizon * (.03 + fr * fr * .25)) * k;
  }
}
`;

export function surfaceMat(U2, cloth = false) {
  return toon({
    vertexColors: true, key: 'ssanne-surf' + (cloth ? '-cloth' : ''), soft: 0.16, ramp: 0.02, amb: 1.1, rim: 0.1,
    side: cloth ? THREE.DoubleSide : THREE.FrontSide, trans: cloth ? 0.6 : 0,
    uniforms: { uSurf: { value: surfaceArray() }, uEvent: U2.uEvent },
    vhead: 'attribute vec4 aS; varying vec4 vS; varying vec2 vT;',
    vert: `vS = aS; vT = uv;\n${SWAY}`,
    fhead: HEAD, frag: FRAG, outc: OUT,
  });
}

export function artMat(map) {
  return toon({
    map, vertexColors: true, key: 'ssanne-art', soft: 0.2, amb: 1.15,
    vhead: 'attribute vec4 aS; varying vec4 vS;', vert: 'vS = aS;',
    fhead: 'varying vec4 vS;',
    outc: 'if (vS.z > 2.5 && vS.z < 3.5) outgoingLight = diffuseColor.rgb * 1.5; else outgoingLight = max(outgoingLight, diffuseColor.rgb * .5);',
  });
}

/** Soft additive light pools and sun patches lying on the floor. */
export function poolMat() {
  return shader({
    vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6,
    vertexShader: `attribute vec4 aS; varying vec2 vQ; varying vec3 vC; varying float vK;
      void main(){ vQ = uv; vC = color; vK = aS.z; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec2 vQ; varying vec3 vC; varying float vK;
      void main(){
        float a;
        if (vK < .5) { a = clamp(1. - length(vQ), 0., 1.); a = a * a * (3. - 2. * a); }
        else { vec2 e = abs(vQ); a = (1. - smoothstep(.6, 1., max(e.x, e.y))) * (.5 + .5 * (vQ.y * .5 + .5)); a *= .75 + .25 * smoothstep(.02, .1, e.x); }
        gl_FragColor = vec4(hdDim(vC * a), 1.);
      }`,
  });
}
