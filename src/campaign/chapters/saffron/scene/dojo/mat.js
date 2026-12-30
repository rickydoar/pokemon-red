import * as THREE from 'three';
import { toon } from '../../../../../hd/shared.js';
import { surfaceArray } from '../../../../../hd/town/tex.js';
import { roomUniforms, BEAM_GLSL, MAX_WIN, MAX_LAMP } from '../../../../../hd/rooms/cozy/mat.js';

// Surfaces of the dojo. Lighting follows the cozy interiors: analytic sunlight through the
// openings (so the shared shafts and dust agree with it), soft lamps, and a dim key light.

// 0..17 match the cozy and town kits so their props drop in unchanged.
export const FX = { matte: 0, gloss: 1, glass: 2, glow: 3, cloth: 4, leaf: 5, lamp: 6, metal: 7, velvet: 17, shoji: 20, plaster: 21, tatami: 22, prize: 23, lacquer: 24, gold: 25 };

export function dojoUniforms() {
  const U2 = roomUniforms();
  U2.uFocus = { value: new THREE.Vector3() }; // point the camera looks at
  U2.uPrize = { value: new THREE.Vector2() }; // glow of the left and right prize mats
  U2.uHaze = { value: new THREE.Vector4(0.2, 0.11, 0.07, 0.5) };
  U2.uHall = { value: new THREE.Vector4(9.4, -14.6, 14.2, 7) }; // half width, north z, south z, eave height
  return U2;
}

// aS.y > 0 sways like cloth; aS.y < 0 is the drop below a pivot and swings like a pendulum.
const MOVE = /* glsl */`
if (aS.y > 0.) {
  float ph = aS.w * 6.283 + transformed.x * .7 + transformed.z * .5;
  float br = .65 + .35 * sin(uTime * .7 + ph * .5) + .15 * sin(uTime * 1.7 + ph);
  transformed += vec3(sin(uTime * 1.5 + ph + transformed.y * 1.8) * .55, sin(uTime * 2.1 + ph) * .1, .5 + .55 * sin(uTime * 2. + ph + transformed.y * 2.4 + transformed.x * 1.6)) * aS.y * br;
} else if (aS.y < 0.) {
  float ph = aS.w * 6.283, d = -aS.y;
  float amp = .035 + .02 * sin(uTime * .37 + ph * 2.);
  vec2 s = vec2(sin(uTime * 1.9 + ph), cos(uTime * 1.3 + ph * 1.7) * .6) * amp;
  transformed.xz += s * d;
  transformed.y += dot(s, s) * d * .5;
}`;

const LIGHT = /* glsl */`
${BEAM_GLSL}
uniform vec4 uLampP[${MAX_LAMP}]; uniform vec3 uLampC[${MAX_LAMP}];
uniform vec3 uSky; uniform vec3 uGnd; uniform vec3 uKey; uniform vec3 uSpill; uniform vec3 uShadeT;
uniform vec4 uHaze; uniform vec4 uHall; uniform vec3 uFocus; uniform vec2 uPrize;
float djKey = 1.;

vec3 djLamps(vec3 p, vec3 N, vec3 V, float gloss, inout vec3 spec){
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

vec3 djLight(vec3 alb, vec3 p, vec3 N, vec3 V, float gloss, float wrap){
  vec3 amb = mix(uGnd, uSky, N.y * .5 + .5);
  float wx = max(uHall.x - abs(p.x), 0.), wz = max(p.z - uHall.y, 0.);
  float wallD = min(wx, wz), y = max(p.y, 0.);
  float ao = 1. - .28 * (1. - smoothstep(0., 1.6, wallD + y * .9));
  ao -= .12 * (1. - smoothstep(0., .6, y)) * (1. - abs(N.y));
  // the rafters sink into warm shadow
  float high = 1. - .5 * smoothstep(uHall.w - 1., uHall.w + 4., p.y);
  float nk = dot(N, uSunDir);
  float key = smoothstep(-.15 - wrap, .35, nk) * mix(.3, 1., djKey);
  float spill = 0., bounce = 0.;
  for (int i = 0; i < ${MAX_WIN}; i++) {
    vec4 W = uWinD[i]; if (W.w <= 0.) break;
    vec4 C = uWinC[i], A = uWinA[i], B = uWinB[i];
    vec3 n = vec3(-B.y, 0., B.x);
    vec3 d = A.xyz + n * .6 - p; float l = length(d) + 1e-3;
    float f = 1. - smoothstep(0., 8., l);
    spill += f * f * clamp(dot(N, d / l) * .6 + .45, 0., 1.) * W.w;
    if (C.z <= 0.) continue;
    vec3 e = A.xyz - W.xyz * (A.y / W.y) + vec3(0., .5, 0.) - p; float le = length(e) + 1e-3;
    float g = 1. - smoothstep(.5, 6.5, le);
    bounce += g * g * clamp(dot(N, e / le) * .5 + .55, 0., 1.) * C.z;
  }
  float b = p.z > uHall.z ? 0. : czBeam(p, .025);
  vec3 D = czDir; float nl = dot(N, D);
  float ramp = smoothstep(-.02 - wrap, .22, nl);
  float lit = b * ramp * mix(.8, 1., clamp(nl, 0., 1.));
  float band = (1. - abs(clamp(b, 0., 1.) * 2. - 1.)) * ramp;
  vec3 sat = alb * mix(vec3(1.), alb * 1.5 + .2, .3);
  vec3 spec = vec3(0.);
  vec3 lamps = djLamps(p, N, V, gloss, spec);
  vec3 c = sat * amb * mix(uShadeT, vec3(1.), key) * ao;
  c += alb * uKey * key * mix(1., ao, .5);
  c += alb * uSpill * min(spill, 1.3) * ao;
  c += alb * uBeamCol * min(bounce, 1.2) * .14 * ao;
  c *= high;
  c += alb * uBeamCol * lit + alb * alb * uBeamCol * band * .35;
  c += alb * lamps * mix(1., ao, .4);
  if (gloss > 0.) {
    vec3 H = normalize(V + D);
    spec += uBeamCol * smoothstep(.25, .75, pow(max(dot(N, H), 0.), 18.)) * gloss * b;
    vec3 H2 = normalize(V + uSunDir);
    spec += (alb * .5 + .5) * uKey * smoothstep(.35, .65, pow(max(dot(N, H2), 0.), 40.)) * gloss * 2. * djKey;
  }
  float fr = 1. - max(dot(N, V), 0.);
  c += (alb * .6 + .2) * (uSpill + uBeamCol * .3) * smoothstep(.6, .85, fr) * smoothstep(-.2, .6, nl) * .22;
  return c + spec;
}

vec3 djHaze(vec3 c, vec3 p){
  float d = length(p - cameraPosition);
  return mix(c, uHaze.rgb, uHaze.a * smoothstep(16., 48., d));
}

// Overhead timbers dissolve when they hang between the camera and the player.
void djCut(vec3 p){
  vec3 ax = uFocus - cameraPosition; float L = length(ax); ax /= L;
  vec3 v = p - cameraPosition; float t = dot(v, ax);
  float r = length(v - ax * t);
  float keep = smoothstep(2.5, 5., length(v));
  keep = min(keep, max(smoothstep(2., 4.5, r - t * .12), smoothstep(L - 3., L + 1., t)));
  // from high above, clear everything over the floor
  keep = min(keep, 1. - smoothstep(uHall.w + .5, uHall.w + 3., cameraPosition.y) * (1. - smoothstep(uHall.x - 2.5, uHall.x - .8, abs(p.x))));
  if (keep < .999 && hdIGN(gl_FragCoord.xy) >= keep) discard;
}
// Banners hanging along the side walls fade out close to the camera.
void djNear(vec3 p){
  vec3 ax = uFocus - cameraPosition; float L = length(ax); ax /= L;
  vec3 v = p - cameraPosition; float t = dot(v, ax), r = length(v - ax * t);
  float keep = min(smoothstep(4.5, 5.2, length(v)), max(smoothstep(1.8, 2.2, r - t * .1), smoothstep(L - 5.5, L - 5., t)));
  if (keep < .999 && hdIGN(gl_FragCoord.xy) >= keep) discard;
}
`;

// The scene sun lights the characters; its shadow map only softens the key light here.
function hook(m) {
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    prev(s, r);
    s.fragmentShader = s.fragmentShader.replace(/(getSunLightInfo[\s\S]*?)RE_Direct\([^;]*\);/, '$1djKey = hdShadow;');
  };
  return m;
}

/** mode: 'in' for the hall, 'over' for overhead timbers that cut away, 'out' for the garden. */
export function surfaceMat(U2, mode = 'in') {
  const out = mode === 'out';
  return hook(toon({
    vertexColors: true, key: 'dojo-' + mode, fog: false,
    uniforms: { uSurf: { value: surfaceArray() }, ...U2 },
    vhead: 'attribute vec4 aS; varying vec4 vS; varying vec2 vT;',
    vert: `vS = aS; vT = uv;\n${MOVE}`,
    fhead: `uniform highp sampler2DArray uSurf; varying vec4 vS; varying vec2 vT;\n${LIGHT}`,
    frag: /* glsl */`
      ${mode === 'over' ? 'djCut(vHdW);' : ''}
      float fx = floor(vS.z + .5), fwT = fwidth(vT.y);
      vec3 tx = texture(uSurf, vec3(vT, floor(vS.x + .5))).rgb * 1.25;
      float wu = vHdW.x + vHdW.z;
      float macro = texture2D(uNoise, vHdW.xz * .07 + vHdW.y * .05).r;
      diffuseColor.rgb *= tx * (.92 + macro * .16);
      if (fx == 21.) { // aged clay plaster: mottling, soot toward the top, hairline cracks
        vec2 q = vec2(wu, vHdW.y);
        float n = texture2D(uNoise, q * .23).g, n2 = texture2D(uNoise, q * .9).a;
        diffuseColor.rgb *= mix(vec3(.86, .8, .74), vec3(1.06, 1.04, 1.), smoothstep(.25, .75, n)) * (.96 + n2 * .08);
        diffuseColor.rgb *= mix(vec3(1.), vec3(.72, .62, .55), smoothstep(3.5, 7., vHdW.y + n));
        float cr = abs(texture2D(uNoise, q * .31 + 3.1).r - .5);
        diffuseColor.rgb *= 1. - .12 * (1. - smoothstep(.0, .004, cr)) * smoothstep(.62, .75, texture2D(uNoise, q * .17 + 1.7).g);
      } else if (fx == 22.) {
        float w = sin(vT.y * 160.) * .5 + .5;
        float fw = clamp(1. - fwT * 60., 0., 1.);
        diffuseColor.rgb *= 1. + (w - .5) * .16 * fw;
      }
    `,
    outc: out ? /* glsl */`
      vec3 Vw = normalize(cameraPosition - vHdW);
      vec3 Nw = transformDirectionByInverseViewMatrix(normal, viewMatrix);
      vec3 alb = diffuseColor.rgb;
      vec3 L = normalize(vec3(.35, .8, .45));
      float l = smoothstep(-.2, .4, dot(Nw, L));
      vec3 c = alb * (vec3(.42, .42, .55) + vec3(1.1, .85, .55) * l);
      if (fx == 5.) c += alb * vec3(.3, .2, .08);
      if (fx == 3. || fx == 6.) c = alb * 1.8;
      float d = max(abs(vHdW.x) - uHall.x, uHall.y - vHdW.z);
      outgoingLight = mix(c, vec3(1.3, .95, .6), smoothstep(4., 18., d) * .35);
    ` : /* glsl */`
      vec3 Vw = normalize(cameraPosition - vHdW);
      vec3 Nw = transformDirectionByInverseViewMatrix(normal, viewMatrix);
      vec3 alb = diffuseColor.rgb;
      float nv = max(dot(Nw, Vw), 0.);
      if (fx == 3.) {
        outgoingLight = alb * (1.2 + 1.2 * nv * nv);
      } else if (fx == 6.) {
        float fl = 1. + .04 * sin(uTime * 3. + vHdW.x * 2. + vHdW.z) + .02 * sin(uTime * 7.3 + vHdW.z);
        outgoingLight = alb * (1.1 + 1.1 * nv * nv) * fl;
      } else if (fx == 12.) {
        float n = texture2D(uNoise, vec2(wu * 1.5, vHdW.y * 1.2 - uTime * 1.6)).r;
        outgoingLight = mix(alb * vec3(1.6, .7, .4), vec3(3., 2., .8), smoothstep(.3, .8, n * .6 + nv * .5));
      } else if (fx == 20.) { // shoji paper lit from behind, with bamboo shadows drifting across it
        vec2 q = vec2(wu, vHdW.y);
        float fib = texture2D(uNoise, q * 1.7).a;
        float sw = sin(uTime * .8 + q.x * .7) * .04 + sin(uTime * 1.9 + q.y) * .015;
        float sx = q.x * .9 + q.y * .06 + sw;
        float id = floor(sx), h = hdHash(vec2(id, 3.));
        float stalk = (1. - smoothstep(.03, .09, abs(fract(sx) - .3 - h * .4))) * step(.45, h);
        vec2 lq = vec2(q.x * .5 + q.y * .35 + sw * 2., q.y * 1.1 - q.x * .4);
        float lf = smoothstep(.55, .8, texture2D(uNoise, lq * .45).r * .7 + texture2D(uNoise, lq * vec2(.5, 1.4)).b * .45) * smoothstep(1., 3.2, q.y);
        float glowk = .78 + .4 * smoothstep(0., 3.5, q.y) + .25 * (texture2D(uNoise, q * .08).g - .5);
        vec3 c = alb * glowk * (.95 + fib * .1);
        c *= mix(vec3(1.), vec3(.62, .55, .5), clamp(stalk * .55 + lf * .6, 0., 1.) * vS.w);
        outgoingLight = c;
      } else if (fx == 23.) { // prize inlay
        float k = vHdW.x < 0. ? uPrize.x : uPrize.y;
        float pulse = .75 + .25 * sin(uTime * 3. - length(vHdW.xz - vec2(sign(vHdW.x) * 3., -10.5)) * 4.);
        outgoingLight = djLight(alb, vHdW, Nw, Vw, .5, 0.) + alb * vec3(1.6, 1.1, .6) * k * pulse * 2.6;
      } else {
        float gl = fx == 1. ? .4 : fx == 7. ? .8 : fx == 24. ? .55 : fx == 25. ? .7 : 0.;
        float wrap = fx == 5. || fx == 17. || fx == 4. ? .45 : 0.;
        outgoingLight = djLight(alb, vHdW, Nw, Vw, gl, wrap);
        if (fx == 7. || fx == 25.) {
          vec3 R = reflect(-Vw, Nw);
          float env = smoothstep(-.3, .6, R.y) * .55 + smoothstep(.5, .8, sin(R.x * 5. + R.z * 3. + R.y * 2.)) * .4;
          outgoingLight = outgoingLight * (.65 + env * .8) + alb * (1. - nv) * (1. - nv) * .4 + alb * (fx == 25. ? .22 : .05);
        } else if (fx == 24.) {
          outgoingLight += vec3(1., .75, .5) * pow(1. - nv, 3.) * .18;
        } else if (fx == 2.) {
          float d = fract(wu * .7 + vHdW.y * .6 + Vw.x * .3);
          float g = step(.5, d) * step(d, .62) + step(.68, d) * step(d, .72);
          outgoingLight = mix(alb * .5, vec3(.32, .4, .5), .4) + g * .16 + (1. - nv) * .2;
        } else if (fx == 5. || fx == 4.) {
          outgoingLight += alb * uBeamCol * .3 * czBeam(vHdW, .1);
        } else if (fx == 17.) {
          outgoingLight += alb * (1. - nv) * (1. - nv) * .5;
        }
      }
      outgoingLight = djHaze(outgoingLight, vHdW);
    `,
  }));
}

/** Painted surfaces. aS.z: 0 matte, 1 gloss, 3 emissive, 4 cloth, 9 lifted (kept readable in shade), 10 hanging banner. */
export function artMat(U2, map) {
  return hook(toon({
    map, key: 'dojo-art', vertexColors: true, fog: false, side: THREE.DoubleSide,
    uniforms: { ...U2 },
    vhead: 'attribute vec4 aS; varying vec4 vS;', vert: `vS = aS;\n${MOVE}`,
    fhead: `varying vec4 vS;\n${LIGHT}`,
    frag: 'if (vS.z > 9.5) djNear(vHdW);',
    outc: /* glsl */`
      vec3 Vw = normalize(cameraPosition - vHdW);
      vec3 Nw = transformDirectionByInverseViewMatrix(normal, viewMatrix);
      vec3 alb = diffuseColor.rgb;
      float fx = floor(vS.z + .5);
      if (fx == 3.) outgoingLight = alb * 1.5;
      else if (fx == 4. || fx == 10.) {
        vec3 Nc = normalize(Nw * .6 + vec3(0., .3, .45));
        outgoingLight = djLight(alb, vHdW, Nc, Vw, 0., .6) + alb * uBeamCol * .3 * czBeam(vHdW + uBeamDir * .3, .25) + alb * .12;
      } else {
        outgoingLight = djLight(alb, vHdW, Nw, Vw, fx == 1. ? .25 : 0., .15);
        if (fx == 9.) outgoingLight += alb * vec3(.42, .36, .3);
      }
      outgoingLight = djHaze(outgoingLight, vHdW);
    `,
  }));
}

/**
 * The hall floor: long polished boards around a field of tatami with a painted crest.
 * mat: [half width, z0, z1]; crest: [x, z, radius].
 */
export function floorMat(U2, crestMap, mat, crest) {
  return hook(toon({
    key: 'dojo-floor', fog: false,
    uniforms: { uSurf: { value: surfaceArray() }, uCrest: { value: crestMap }, uMat: { value: new THREE.Vector3(...mat) }, uCrestAt: { value: new THREE.Vector3(...crest) }, ...U2 },
    fhead: `uniform highp sampler2DArray uSurf; uniform sampler2D uCrest; uniform vec3 uMat; uniform vec3 uCrestAt;\n${LIGHT}
      float aaLine(float d, float w, float px){ return 1. - smoothstep(w - px, w + px, d); }`,
    outc: /* glsl */`
      vec2 p = vHdW.xz;
      vec3 Vw = normalize(cameraPosition - vHdW);
      float px = max(length(fwidth(p)), 1e-4);
      float nv = max(Vw.y, 0.);
      float big = texture2D(uNoise, p * .06).r, mid = texture2D(uNoise, p * .21).g, fine = texture2D(uNoise, p * 1.3).a;

      // distance outside the tatami field
      vec2 mc = vec2(0., (uMat.y + uMat.z) * .5), mh = vec2(uMat.x, (uMat.z - uMat.y) * .5);
      vec2 me = abs(p - mc) - mh; float md = max(me.x, me.y);

      vec3 alb, N = vec3(0., 1., 0.);
      float gloss = 0., grain = 0.;
      if (md < 0.) {
        // tatami in a basket weave: each square holds two mats, turned on alternate squares
        vec2 q = p - vec2(-uMat.x, uMat.y);
        vec2 cells = vec2(4., 6.), cs = vec2(uMat.x * 2., uMat.z - uMat.y) / cells;
        vec2 cell = floor(q / cs), cq = (q - cell * cs);
        bool turn = mod(cell.x + cell.y, 2.) > .5;
        vec2 sz = turn ? cs.yx : cs; if (turn) cq = cq.yx;
        float cw = sz.x * .5, cl = sz.y, hf = step(cw, cq.x);
        vec2 id = cell * 2. + hf;
        vec2 f = vec2(cq.x - hf * cw, cq.y);
        float h = hdHash(id + 7.), h2 = hdHash(id + 19.);
        vec3 straw = mix(vec3(.47, .37, .16), vec3(.56, .45, .21), h);
        if (h2 > .88) straw = mix(straw, vec3(.44, .42, .18), .6); // a newer replacement mat
        straw *= turn ? 1.07 : .93;
        float weave = sin(f.y * 150.) * .5 + .5;
        float wf = clamp(1. - px * 45., 0., 1.);
        float stitch = aaLine(abs(fract(f.x * 12.) - .5), .06, px * 12.) * wf;
        alb = straw * (1. + (weave - .5) * .22 * wf - stitch * .08) * (.88 + .24 * texture2D(uNoise, vec2(f.x * .08 + h, f.y * 2.5)).a);
        // worn pale patches where students drill
        float wear = smoothstep(.4, .75, big * .6 + mid * .5);
        alb = mix(alb, vec3(.62, .52, .33), wear * .35);
        alb *= .92 + mid * .16;
        alb *= 1. - .1 * smoothstep(.6, .85, texture2D(uNoise, p * .13 + 4.).g);
        // cloth edging
        float ex = min(f.x, cw - f.x), ez = min(f.y, cl - f.y);
        float edge = aaLine(ex, .04, px);
        vec3 heri = vec3(.07, .065, .09);
        float pat = step(.5, fract((f.y + abs(ex - .02)) * 9.));
        heri += vec3(.12, .08, .03) * pat * aaLine(abs(ex - .02), .01, px) * wf;
        alb = mix(alb, heri, edge * .9);
        alb *= 1. - .4 * aaLine(ez, .008, px);
        alb *= .85 + .15 * smoothstep(0., .1, min(ex, ez) + .02);
        // crest painted across the middle, scuffed by years of feet
        vec2 cu = (p - uCrestAt.xy) / uCrestAt.z;
        if (max(abs(cu.x), abs(cu.y)) < 1.) {
          vec4 cr = texture2D(uCrest, vec2(cu.x, -cu.y) * .5 + .5);
          float scuff = smoothstep(.25, .6, mid * .6 + fine * .5 + .12);
          alb = mix(alb, cr.rgb * (.95 + (weave - .5) * .3 * wf), cr.a * (.45 + .45 * scuff) * (1. - edge * .5));
        }
        gloss = .06;
      } else if (md < .22) {
        // dark frame around the field
        float t = md / .22;
        alb = vec3(.11, .05, .025) * (.7 + .5 * sin(t * 3.1416));
        alb = mix(alb, vec3(.45, .28, .08), aaLine(abs(t - .5), .06, px * 4.));
        gloss = .5;
      } else {
        float bw = .36;
        float bi = floor(p.x / bw), bh = hdHash(vec2(bi, 1.));
        float bl = 3.2 + bh * 1.8, bz = p.y / bl + bh * 7.;
        vec2 id = vec2(bi, floor(bz));
        vec2 f = vec2(fract(p.x / bw) * bw, fract(bz) * bl);
        float h = hdHash(id + 3.3);
        vec3 tx = texture(uSurf, vec3(vec2(f.y, f.x + h * 3.) * .62 + h * 5., 1.)).rgb * 1.25;
        grain = tx.r - 1.;
        alb = mix(vec3(.27, .125, .055), vec3(.40, .20, .09), h) * tx;
        if (hdHash(id + 8.) > .95) alb = mix(alb, vec3(.55, .32, .15) * tx, .6); // patched board
        // traffic polish down the middle, duller toward the walls
        float lane = (1. - smoothstep(.5, 3., abs(p.x) + (mid - .5))) * step(uMat.z, p.y);
        alb = mix(alb, alb * vec3(1.25, 1.25, 1.2), lane * .6);
        alb *= .88 + big * .24;
        float ex = min(f.x, bw - f.x), ez = min(f.y, bl - f.y);
        alb *= 1. - .6 * aaLine(min(ex, ez), .006, px * .7);
        alb *= .75 + .25 * smoothstep(.22, .5, md);
        N = normalize(vec3((h - .5) * .02 + grain * .08, 1., (bh - .5) * .01));
        gloss = .55 + .45 * lane - .3 * smoothstep(.55, .8, mid);
      }
      vec3 c = djLight(alb, vHdW, N, Vw, gloss * .35, 0.);

      // reflections of the glowing screens and lamps stretched along the boards
      if (md >= 0.) {
        vec3 R = reflect(-Vw, normalize(N + vec3(grain * .25, 0., (fine - .5) * .05)));
        R.y = max(R.y, .02);
        float fres = .08 + .9 * pow(1. - nv, 4.);
        vec3 refl = vec3(0.);
        // west wall of shoji
        if (R.x < -.01) {
          vec3 hp = vHdW + R * ((-uHall.x - vHdW.x) / R.x);
          float bay = abs(fract((hp.z + 14.5) / 4.1) - .5) * 4.1;
          float m = (1. - smoothstep(1.2, 2., bay)) * smoothstep(.2, 1.2, hp.y) * (1. - smoothstep(3., 6., hp.y)) * step(-14.6, hp.z) * step(hp.z, 14.);
          refl += vec3(1.3, .85, .45) * m;
        }
        // north wall: screens either side of the alcove
        if (R.z < -.01) {
          vec3 hp = vHdW + R * ((uHall.y - vHdW.z) / R.z);
          float ax = abs(hp.x);
          float m = smoothstep(5.6, 6.4, ax) * (1. - smoothstep(8.4, 9.2, ax)) * smoothstep(.3, 1.2, hp.y) * (1. - smoothstep(3., 6.5, hp.y));
          refl += vec3(1.2, .8, .42) * m;
          refl += vec3(.5, .28, .1) * (1. - smoothstep(2., 5., ax)) * smoothstep(.5, 2., hp.y) * (1. - smoothstep(3., 7., hp.y));
        }
        for (int i = 0; i < ${MAX_LAMP}; i++) {
          vec3 d = uLampP[i].xyz - vHdW; float t = dot(d, R);
          if (t < 0.) continue;
          vec3 o = d - R * t;
          refl += uLampC[i] * exp(-dot(o, o) * 1.6) * .9;
        }
        c += refl * fres * gloss;
      }
      outgoingLight = djHaze(c, vHdW);
    `,
  }));
}
