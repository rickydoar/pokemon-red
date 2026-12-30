import * as THREE from 'three';
import { toon, U, GLSL } from '../../../../hd/shared.js';
import { surfaceArray } from '../../../../hd/town/tex.js';
import { Kit, FX } from '../../../../hd/town/kit.js';
import { massifTexture } from '../../../../hd/terrain/massif-tex.js';

// Surfaces for the sea route. Props use the town Kit's finishes plus ice, crystals and pools,
// and can bob on the water. Rock, snow and glacier ice share one painted material.

export const SFX = {
  ...FX,
  enamel: 7, // glazed paint
  water: 8, // glowing pool surface
  ice: 9, // clear ice; vertex color tints it
  lamp: 10, // soft emissive
  gem: 11, // breathing crystal
  blink: 13, // beacon lamp, aS.w = phase
  ground: 14, // islet ground: uv.x grass, uv.y wet
  pearl: 15, // iridescent nacre
};

// aM: xyz = pivot of a floating body, w = bob amplitude.
const MOTION = /* glsl */`
if (aS.y > 0.) {
  vec3 wp = transformed;
  float g = hdGust(wp.xz);
  float ph = aS.w * 6.283 + wp.x * .7 + wp.z * .5;
  float fl = sin(uTime * 2.6 + ph) * .5 + sin(uTime * 4.7 + ph * 1.7 + wp.y * 3.) * .25;
  float amp = aS.y * (.4 + g * .8);
  vec2 d = uWind.xy;
  transformed.xz += d * amp * (.5 + fl * .6 + g * .4) + vec2(-d.y, d.x) * amp * .35 * sin(uTime * 3.7 + ph + wp.y * 4.);
  transformed.y += amp * (.12 + .2 * fl);
}
if (aM.w > 0.) {
  vec3 r = transformed - aM.xyz;
  float ph = aM.x * .37 + aM.z * .61, k = aM.w;
  vec2 tl = vec2(sin(uTime * 1.3 + ph), cos(uTime * 1.05 + ph * 1.7)) * k * .8;
  r.y += dot(r.xz, tl);
  r.xz -= tl * r.y;
  transformed = aM.xyz + r + vec3(0., sin(uTime * 1.2 + ph) * k, 0.);
}`;

const FRAG = /* glsl */`
float fx = floor(vS.z + .5);
vec3 alb = diffuseColor.rgb;
if (fx == 14.) {
  float n1 = texture2D(uNoise, vHdW.xz * .05).r, n2 = texture2D(uNoise, vHdW.xz * .2).g;
  float gw = smoothstep(.42, .56, vT.x + (n1 - .5) * .7 + (n2 - .5) * .3);
  vec3 sand = mix(vec3(.70, .56, .36), vec3(.84, .70, .48), n2);
  sand = mix(sand, sand * vec3(.62, .6, .64), smoothstep(.1, .9, vT.y));
  vec3 grass = mix(vec3(.09, .26, .05), vec3(.24, .42, .07), smoothstep(.2, .85, n1 * .7 + n2 * .4));
  diffuseColor.rgb = mix(sand, grass, gw) * alb;
} else if (fx < 8.) {
  vec3 tx = texture(uSurf, vec3(vT, floor(vS.x + .5))).rgb * 1.25;
  float macro = texture2D(uNoise, vHdW.xz * .045 + vHdW.y * .03).r;
  diffuseColor.rgb *= tx * (.93 + macro * .14);
}`;

const OUT = /* glsl */`
vec3 Vw = normalize(cameraPosition - vHdW);
vec3 Nw = transformDirectionByInverseViewMatrix(normal, viewMatrix);
float nv = max(dot(Nw, Vw), 0.);
float fr = 1. - nv;
if (fx == 1. || fx == 7.) {
  vec3 H = normalize(Vw + uSunDir);
  float s = pow(max(dot(Nw, H), 0.), fx == 1. ? 36. : 18.);
  if (fx == 1.) outgoingLight += (diffuseColor.rgb * .7 + .3) * smoothstep(.3, .6, s) * .55 * hdShadow + diffuseColor.rgb * fr * fr * .35;
  else outgoingLight += (diffuseColor.rgb * .6 + .25) * smoothstep(.25, .75, s) * .3 * hdShadow + uSkyHorizon * fr * fr * .18;
} else if (fx == 2. || fx == 6.) {
  vec2 q = vT;
  vec3 sky = mix(vec3(.07, .13, .26), vec3(.30, .52, .78), smoothstep(-.1, 1.1, q.y));
  sky = mix(sky, uSkyHorizon * .8, fr * .5);
  float dgl = fract((q.x * .8 + q.y + (Vw.x + Vw.z) * .25) * .9);
  float gl = smoothstep(.5, .53, dgl) * (1. - smoothstep(.62, .65, dgl));
  vec3 gcol = sky * (.75 + .4 * hdLit) + gl * vec3(.10, .13, .16) * smoothstep(.1, .6, q.y);
  if (fx == 6.) {
    float w = 1. - smoothstep(.05, .75, length((q - vec2(.5, .42)) * vec2(1.3, 1.1)));
    gcol = mix(mix(vec3(.55, .26, .10), vec3(1.75, 1.15, .5), w), gcol, .12 + fr * .3) + gl * .12;
  }
  outgoingLight = gcol * mix(vec3(1.), diffuseColor.rgb, .35);
} else if (fx == 3.) {
  outgoingLight = diffuseColor.rgb * (1.5 + 1.6 * nv * nv) * (.95 + .05 * sin(uTime * 7. + vHdW.x * 3.));
} else if (fx == 5.) {
  outgoingLight += diffuseColor.rgb * uSunCol * .12 * hdShadow * max(dot(Vw, -uSunDir) * .5 + .5, 0.);
} else if (fx == 8.) {
  vec2 p = vHdW.xz;
  float a = texture2D(uNoise, p * .2 + vec2(uTime * .03, uTime * .02)).b;
  float b = texture2D(uNoise, p * .27 - vec2(uTime * .025, -uTime * .035)).b;
  float caus = smoothstep(.55, .95, 1. - min(a, b) * 1.6);
  float n = texture2D(uNoise, p * .1 + uTime * .015).r;
  vec2 cell = floor(p * 5.); float h = hdHash(cell);
  float star = step(.93, h) * smoothstep(.3, .05, length(fract(p * 5.) - .5)) * (.5 + .5 * sin(uTime * 3. + h * 90.));
  vec3 c = alb * (.9 + .5 * n) + caus * mix(alb, vec3(1.), .6) * .7 + star * 1.6;
  outgoingLight = mix(c, uSkyHorizon, pow(fr, 4.) * .35);
} else if (fx == 9.) {
  vec3 R = reflect(-Vw, Nw);
  vec2 q = vec2(vHdW.x + vHdW.z * .7, vHdW.y);
  float st = texture2D(uNoise, q * vec2(.35, .08)).r;
  float vein = smoothstep(.62, .7, texture2D(uNoise, q * .22 + R.xz * .2).g);
  vec3 deep = alb * vec3(.2, .42, .85), pale = mix(alb, vec3(1.), .35);
  vec3 c = mix(deep, pale, clamp(.1 + .5 * hdLit + (st - .5) * .9 + Nw.y * .35, 0., 1.));
  c = mix(c, pale * 1.1, vein * .3);
  c *= mix(vec3(.62, .74, 1.05), vec3(1.05, 1.05, 1.02), hdLit);
  c += mix(uSkyHorizon, vec3(1.), .4) * smoothstep(.5, .9, fr) * .25;
  float s = pow(max(dot(R, uSunDir), 0.), 40.);
  outgoingLight = c + uSunCol * smoothstep(.3, .6, s) * .8 * hdShadow;
} else if (fx == 10.) {
  outgoingLight = alb * 1.5 + outgoingLight * .25;
} else if (fx == 11.) {
  float pulse = .85 + .25 * sin(uTime * 1.8 + vS.w * 6.283);
  vec3 R = reflect(-Vw, Nw);
  float facet = .5 + .5 * dot(Nw, normalize(vec3(.4, .8, .45)));
  vec3 c = alb * (.55 + .9 * facet + .9 * nv * nv) * pulse;
  c += mix(alb, vec3(1.), .6) * smoothstep(.55, .8, fr) * .6;
  c += vec3(1.) * smoothstep(.8, .9, pow(max(dot(R, normalize(uSunDir + vec3(0., .3, 0.))), 0.), 8.)) * .6;
  outgoingLight = c;
} else if (fx == 13.) {
  float on = smoothstep(.2, .5, sin(uTime * 2.6 + vS.w * 6.283));
  outgoingLight = alb * mix(.9, 2.2 + 2. * nv * nv, on);
} else if (fx == 15.) {
  float t = fr * 1.6 + vHdW.y * .25 + texture2D(uNoise, vHdW.xz * .2 + vHdW.y * .1).r * .6;
  vec3 irid = .5 + .5 * cos(6.283 * (t + vec3(0., .33, .67)));
  outgoingLight = mix(outgoingLight, outgoingLight * (.75 + irid * .5) + irid * .08, .6) + alb * .12;
}`;

const mats = {};
function make(key, extra) {
  return toon({
    vertexColors: true, key, soft: 0.16, ramp: 0.02, amb: 1.12, rim: 0.12,
    uniforms: { uSurf: { value: surfaceArray() } },
    vhead: 'attribute vec4 aS; attribute vec4 aM; varying vec4 vS; varying vec2 vT;',
    vert: `vS = aS; vT = uv;\n${MOTION}`,
    fhead: 'uniform highp sampler2DArray uSurf; varying vec4 vS; varying vec2 vT;',
    frag: FRAG, outc: OUT, ...extra,
  });
}
const solidMat = () => (mats.solid ||= make('sea-solid', {}));
export const clothMat = () => (mats.cloth ||= make('sea-cloth', { side: THREE.DoubleSide, trans: 0.7, soft: 0.3, amb: 1.2 }));
// Foliage keeps its authored normals on both sides and thins out between the camera and the player.
export const leafMat = () => (mats.leaf ||= make('sea-leaf', {
  side: THREE.DoubleSide, keepNormal: true, trans: 0.45, soft: 0.25, amb: 1.15, rim: 0.08,
  frag: FRAG + `
  if (uCut.w > .5) {
    vec3 ax = uCut.xyz - cameraPosition; float L = length(ax); ax /= max(L, 1e-3);
    vec3 rel = vHdW - cameraPosition; float t = dot(rel, ax);
    if (t < L - .8) {
      float r = length(rel - ax * t);
      float k = smoothstep(1.9, .9, r) * smoothstep(L - .8, L - 2.5, t);
      if (k > hdIGN(gl_FragCoord.xy)) discard;
    }
  }`,
  outc: 'outgoingLight += diffuseColor.rgb * uSunCol * .1 * hdShadow;',
}));

function depthMat() {
  if (mats.depth) return mats.depth;
  const d = (mats.depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }));
  d.customProgramCacheKey = () => 'sea-depth';
  d.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${GLSL}\nattribute vec4 aS; attribute vec4 aM;`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${MOTION}`);
  };
  return d;
}

/** Kit that also records a floating pivot per vertex. */
export class SeaKit extends Kit {
  constructor(seed) { super(seed); this.bob = []; }
  float(x, y, z, amp, fn) { const a = this.n; fn(this); if (this.n > a) this.bob.push([a, this.n, [x, y, z, amp]]); }
  geometry() {
    const g = super.geometry(), m = new Float32Array(this.n * 4);
    for (const [a, b, v] of this.bob) for (let i = a; i < b; i++) m.set(v, i * 4);
    g.setAttribute('aM', new THREE.BufferAttribute(m, 4));
    if (this.bob.length) g.boundingSphere.radius += 1;
    return g;
  }
  build(mat = solidMat(), { cast = true, receive = true } = {}) {
    if (!this.n) return null;
    const m = new THREE.Mesh(this.geometry(), mat);
    m.castShadow = cast; m.receiveShadow = receive;
    if (this.bob.length || mat !== mats.solid) m.customDepthMaterial = depthMat();
    return m;
  }
}

const glc = (hex) => { const c = new THREE.Color(hex); return `vec3(${c.r.toFixed(3)},${c.g.toFixed(3)},${c.b.toFixed(3)})`; };

/**
 * Painted rock. Vertex color is the stone's albedo.
 * aR: x occlusion (1 open), y cover (turf when > 0, snow when < 0), z ice glaze, w scale (0 boulder .. 1 crag).
 */
export function rockMat() {
  return (mats.rock ||= toon({
    vertexColors: true, key: 'sea-rock', ramp: 0.02, soft: 0.22, rim: 0.06, shade: 0xe4ecff, amb: 1.15,
    uniforms: { uCliff: { value: massifTexture() } },
    vhead: 'attribute vec4 aR; varying vec4 vR; varying vec3 vRN;',
    vert: 'vR = aR; vRN = normalize(mat3(modelMatrix) * objectNormal);',
    fhead: /* glsl */`
      uniform sampler2D uCliff; varying vec4 vR; varying vec3 vRN;
      vec3 rN; float rSnow; float rIce; vec3 rGlow;`,
    frag: /* glsl */`
      {
        vec3 P = vHdW; vec3 N = normalize(vRN);
        float big = vR.w, sc = mix(.4, 1., big);
        vec3 bw = pow(abs(N) + 1e-3, vec3(4.)); bw /= bw.x + bw.y + bw.z;
        vec2 s1 = vec2(30., 26.) * sc, s2 = vec2(11., 10.) * sc;
        vec4 ca = texture2D(uCliff, P.zy / s1), cb = texture2D(uCliff, P.xy / s1 + .37);
        vec4 da = texture2D(uCliff, P.zy / s2 + .6), db = texture2D(uCliff, P.xy / s2 + .13);
        vec2 ta = ca.rg * 2. - 1., tb = cb.rg * 2. - 1., ua = da.rg * 2. - 1., ub = db.rg * 2. - 1.;
        float side = bw.x + bw.z;
        vec3 tilt = vec3(0., ta.y, ta.x) * bw.x + vec3(tb.x, tb.y, 0.) * bw.z + (vec3(0., ua.y, ua.x) * bw.x + vec3(ub.x, ub.y, 0.) * bw.z) * .5;
        float t2 = (ta.y * .9 + ta.x * .6) * bw.x + (tb.y * .9 + tb.x * .6) * bw.z + ((ua.y + ua.x * .5) * bw.x + (ub.y + ub.x * .5) * bw.z) * .5;
        float z = ca.b * bw.x + cb.b * bw.z + .5 * bw.y;
        float crack = max(ca.a * .8, da.a * .6) * bw.x + max(cb.a * .8, db.a * .6) * bw.z;
        vec4 n1 = texture2D(uNoise, P.zy / (26. * sc)) * bw.x + texture2D(uNoise, P.xz / (26. * sc)) * bw.y + texture2D(uNoise, P.xy / (26. * sc) + .4) * bw.z;
        vec4 n2 = texture2D(uNoise, P.xz / (7. * sc) + P.y * .07);
        vec4 n3 = texture2D(uNoise, vec2((P.x + P.z) / (9. * sc), P.y / (60. * sc)));

        vec3 rc = diffuseColor.rgb;
        // strata
        float sy = P.y * .55 / sc + dot(P.xz, vec2(.05, -.03)) + (n1.r - .5) * 1.6 + (z - .5) * .6;
        float layer = floor(sy), f = fract(sy), lh = hdHash(vec2(layer, 3.7));
        rc *= mix(vec3(.9, .92, 1.02), vec3(1.1, 1.05, .98), lh);
        float ledge = smoothstep(.85, .97, f) * step(.4, lh) * side;
        float under = (1. - smoothstep(0., .12, f)) * step(.4, hdHash(vec2(layer - 1., 3.7))) * side;
        rc *= 1. + ledge * .1 - under * .18;
        tilt.y += ledge * .4 - under * .3;
        float paint = smoothstep(-.45, -.2, t2) * .5 + smoothstep(.1, .35, t2) * .5;
        paint = mix(paint, smoothstep(-.6, .7, t2), .45);
        paint = mix(.55, paint, side);
        rc *= mix(vec3(.78, .8, .92), vec3(1.12, 1.08, 1.03), paint);
        rc *= mix(vec3(.8, .8, .9), vec3(1.06), smoothstep(.15, .8, z));
        rc = mix(rc, rc * vec3(.6, .6, .72), clamp(crack * .8, 0., 1.));
        rc *= .94 + .12 * n2.g;
        // wet band at the waterline
        float wet = 1. - smoothstep(-.6, .9 + n2.r * .8, P.y + .9);
        rc *= mix(vec3(1.), vec3(.55, .6, .66), wet * .85);

        // glacier glaze
        float streak = n3.r * .7 + n3.a * .4;
        float ice = smoothstep(.0, .06, vR.z - .8 + (streak - .55) * 1.4 + (z - .5) * .5) * step(.01, vR.z);
        vec3 ic = mix(${glc(0x3a86c8)}, ${glc(0xa8dcf4)}, clamp(paint * .5 + (streak - .4) * 1.4 + N.y * .4, 0., 1.));
        rc = mix(rc, ic, ice);

        // turf or snow on ledges and crowns
        float cov = abs(vR.y), on = smoothstep(.02, .15, cov);
        float brk = (n1.g - .5) * 1.1 + (n2.a - .5) * .35 + max(t2, 0.) * .5;
        float m = vR.y < 0.
          ? (N.y - .55) * 2.4 + (cov - .5) * 3.4 + brk + (n3.g - .5) * 1.4 + (z - .5) * .8
          : (N.y - .7) * 4. + (cov - .5) * 1.6 + brk * .8;
        float mm = smoothstep(0., .12, m) * on;
        rc *= 1. - .22 * smoothstep(-.45, 0., m) * (1. - mm) * on;
        rSnow = vR.y < 0. ? mm : 0.;
        vec3 top = vR.y < 0.
          ? mix(${glc(0xc8dcf4)}, ${glc(0xfbfcff)}, clamp(.6 + N.y * .5 + (n2.r - .5) * .8, 0., 1.))
          : mix(${glc(0x4a7a3a)}, ${glc(0x86a84a)}, clamp(.45 + (n2.r - .5) * 1.4 + (n1.r - .5) + t2 * .4, 0., 1.));
        rc = mix(rc, top, mm);
        rIce = ice * (1. - mm);
        rGlow = ic;
        diffuseColor.rgb = rc * mix(.62, 1., vR.x);
        rN = normalize(N + tilt * .65 * (1. - mm * .75) * (1. - rIce * .4) + vec3(0., .12 + mm * .3, 0.));
      }`,
    fnorm: 'normal = normalize((viewMatrix * vec4(rN, 0.)).xyz);',
    outc: /* glsl */`
      {
        vec3 V = normalize(cameraPosition - vHdW);
        float form = dot(rN, normalize(vec3(-.5, .7, .45)));
        outgoingLight += diffuseColor.rgb * uAmbSky * (.1 + smoothstep(-.2, .9, form) * .35) * (1. - hdLit * .8);
        outgoingLight += diffuseColor.rgb * vec3(.10, .16, .26) * rSnow * (1. - hdLit);
        float fr = 1. - max(dot(rN, V), 0.);
        float s = pow(max(dot(reflect(-V, rN), uSunDir), 0.), 30.);
        outgoingLight += (rGlow * .22 + uSkyHorizon * fr * fr * .3 + uSunCol * smoothstep(.3, .6, s) * .6 * hdShadow) * rIce;
        outgoingLight *= mix(.72, 1., vR.x);
      }`,
  }));
}
