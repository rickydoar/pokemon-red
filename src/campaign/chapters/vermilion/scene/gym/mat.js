import * as THREE from 'three';
import { toon, QUALITY } from '../../../../../hd/shared.js';
import { CKit, mul } from '../../../../../hd/rooms/civic/kit.js';
import { surfaceArray } from '../../../../../hd/town/tex.js';

// Surfaces of Vermilion Gym. Static coloured light is baked into one floor-plan texture;
// a handful of live lights carry the barrier, the coils and the cans.

export const M = { matte: 0, paint: 1, metal: 2, glow: 3, cloth: 4, hazard: 5, rib: 6, blink: 7, flow: 8, chan: 9, camo: 10, plate: 11, coil: 12, core: 13, tread: 14 };

export const C = {
  steel: 0x8a98ac, steelD: 0x56627a, iron: 0x343c50, ink: 0x222838, chrome: 0xc8d2e0,
  olive: 0x6f7f48, oliveD: 0x4c5a36, oliveL: 0x8e9a5c, khaki: 0xc4aa78, sand: 0xb89c6c,
  yellow: 0xf6b81c, orange: 0xf07a24, red: 0xd8402e, copper: 0xd88a50, brass: 0xe8b44a,
  volt: 0xffd23a, spark: 0x58c8ff, green: 0x50f08a, cream: 0xf0e6cc, rubber: 0x2a2c38, concrete: 0x7c8494,
};

export const FIELD = { x0: -18, z0: -26, w: 36, h: 52 };

export class GKit extends CKit {
  s(c, fx = M.paint, layer = 'plain', ch = 0) { this.mat(c, layer, fx); this.phase = ch; return this; }
  g(c, k = 1.5, fx = M.glow, ch = 0) { this.mat(mul(c, k), 'plain', fx); this.phase = ch; return this; }
  /** Energy strip whose pulses travel along u. */
  flow(c, k = 1.2, ch = 0) { this.g(c, k, M.flow, ch); this.us = 1; this.uo = 0; this.vo = 0; return this; }
}

/** Bake static lamps into an RGB field. lamps: [x, z, r, col, k]. */
function bake(lamps) {
  const W = 72, H = 104, d = new Float32Array(W * H * 3), c = new THREE.Color();
  for (const [x, z, r, col, k = 1] of lamps) {
    c.set(col);
    const px = ((x - FIELD.x0) / FIELD.w) * W, pz = ((z - FIELD.z0) / FIELD.h) * H, pr = (r / FIELD.w) * W;
    for (let j = Math.max(0, Math.floor(pz - pr)); j < Math.min(H, pz + pr); j++) for (let i = Math.max(0, Math.floor(px - pr)); i < Math.min(W, px + pr); i++) {
      const a = Math.max(0, 1 - Math.hypot(i + 0.5 - px, j + 0.5 - pz) / pr), f = a * a * k, o = (j * W + i) * 3;
      d[o] += c.r * f; d[o + 1] += c.g * f; d[o + 2] += c.b * f;
    }
  }
  const out = new Uint8Array(W * H * 4);
  for (let i = 0; i < W * H; i++) { for (let k = 0; k < 3; k++) out[i * 4 + k] = Math.min(255, d[i * 3 + k] * 127); out[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(out, W, H); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}

export const LIVE = 6, CHAN = 8;
export function gymUniforms(lamps) {
  return {
    uField: { value: bake(lamps) },
    uLP: { value: Array.from({ length: LIVE }, () => new THREE.Vector4(0, -50, 0, 1)) },
    uLC: { value: Array.from({ length: LIVE }, () => new THREE.Vector3()) },
    uCh: { value: Array.from({ length: CHAN }, () => new THREE.Vector3()) },
    uPow: { value: new THREE.Vector4(0, 0, 0, 0) }, // x: excite, y: phase, z: alarm, w: surge
  };
}
const _c = new THREE.Color();
export function live(u, i, x, y, z, r, col, k) { u.uLP.value[i].set(x, y, z, r); _c.set(col); u.uLC.value[i].set(_c.r * k, _c.g * k, _c.b * k); }
export function chan(u, i, col, k) { _c.set(col); u.uCh.value[i].set(_c.r * k, _c.g * k, _c.b * k); }

export const LIGHT = /* glsl */`
uniform sampler2D uField; uniform vec4 uLP[${LIVE}]; uniform vec3 uLC[${LIVE}]; uniform vec3 uCh[${CHAN}]; uniform vec4 uPow;
vec3 vgField(vec3 w){
  vec2 q = (w.xz - vec2(${FIELD.x0}., ${FIELD.z0}.)) / vec2(${FIELD.w}., ${FIELD.h}.);
  return texture2D(uField, q).rgb * 2. * (1. - smoothstep(3., 11., w.y) * .75);
}
vec3 vgLive(vec3 w, vec3 n){
  vec3 acc = vec3(0.);
  for (int i = 0; i < ${LIVE}; i++) {
    vec3 d = uLP[i].xyz - w; float l = length(d) + 1e-3;
    float a = clamp(1. - l / uLP[i].w, 0., 1.);
    acc += uLC[i] * (a * a * clamp(dot(n, d / l) * .6 + .4, 0., 1.));
  }
  return acc;
}
vec3 vgHaze(vec3 c, vec3 w){
  float f = smoothstep(5., 15., w.y) * .7 + smoothstep(14., 22., abs(w.x)) * .5 + smoothstep(19., 28., w.z) * .6;
  return mix(c, vec3(.012, .016, .03), clamp(f, 0., .85));
}
`;

const HEAD = /* glsl */`
uniform highp sampler2DArray uSurf; varying vec4 vS; varying vec2 vT;
${LIGHT}
float vgAA(float d, float e){ float a = fwidth(d) + 1e-4; return smoothstep(e - a, e + a, d); }
`;

const FRAG = /* glsl */`
  float fx = floor(vS.z + .5);
  vec3 vgN = transformDirectionByInverseViewMatrix(normalize(vNormal), viewMatrix);
  vec3 an = abs(vgN);
  vec2 pp = an.y > .7 ? vHdW.xz : an.x > an.z ? vHdW.zy : vHdW.xy;
  float macro = texture2D(uNoise, vHdW.xz * .07 + vHdW.y * .05).r;
  float fine = texture2D(uNoise, pp * .45).a;
  bool lit = fx == 3. || fx == 7. || fx == 8. || fx == 9. || fx == 13.;
  if (!lit) {
    vec3 tx = texture(uSurf, vec3(vT, floor(vS.x + .5))).rgb * 1.25;
    diffuseColor.rgb *= tx * (.93 + macro * .14);
  }
  if (fx == 5.) {
    float s = fract((pp.x + pp.y) * 1.6);
    float st = vgAA(abs(s - .5), .25);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.03, .032, .045), st) * (.9 + fine * .15);
  } else if (fx == 6.) {
    float r = sin(pp.x * 22.);
    diffuseColor.rgb *= .82 + .22 * smoothstep(-.6, .8, r);
  } else if (fx == 10.) {
    vec4 n = texture2D(uNoise, pp * .32 + vS.w);
    vec3 c = diffuseColor.rgb;
    c = mix(c, c * vec3(.55, .62, .5), smoothstep(.56, .58, n.r));
    c = mix(c, c * vec3(1.45, 1.25, .85), smoothstep(.62, .64, n.g));
    c = mix(c, c * vec3(.75, .55, .45), smoothstep(.72, .8, n.b * n.a * 1.6));
    diffuseColor.rgb = c;
  } else if (fx == 11.) {
    vec2 g = pp / vec2(2.4, 1.6); g.x += mod(floor(g.y), 2.) * .5;
    vec2 f = fract(g), id = floor(g);
    vec2 e = min(f, 1. - f) * vec2(2.4, 1.6);
    float ed = min(e.x, e.y);
    float seam = 1. - vgAA(ed, .025);
    float bev = (1. - vgAA(ed, .07)) * (1. - seam);
    vec2 rv = abs(e - .14);
    float rivet = 1. - vgAA(length(rv), .035);
    diffuseColor.rgb *= (.9 + hdHash(id + 3.) * .18) * (1. - seam * .55) * (1. + bev * .18) * (1. + rivet * .5) * (.94 + f.y * .1);
  } else if (fx == 12.) {
    float r = sin(vHdW.y * 70.);
    diffuseColor.rgb *= .7 + .45 * smoothstep(-.8, 1., r);
  } else if (fx == 14.) {
    vec2 g = pp * 5.; vec2 id = floor(g), f = fract(g) - .5;
    if (mod(id.x + id.y, 2.) > .5) f.x = -f.x;
    float d = abs(f.x - f.y) * .7 + abs(f.x + f.y) * .22;
    diffuseColor.rgb *= .85 + .4 * (1. - vgAA(d, .12));
  }
`;

const OUT = /* glsl */`
  vec3 Vw = normalize(cameraPosition - vHdW);
  vec3 Nw = transformDirectionByInverseViewMatrix(normal, viewMatrix);
  float nv = max(dot(Nw, Vw), 0.), fr = 1. - nv;
  vec3 alb = diffuseColor.rgb;
  if (fx == 3.) {
    outgoingLight = alb * (.8 + .45 * nv);
  } else if (fx == 7.) {
    float ph = vS.w;
    float k = .25 + .85 * smoothstep(.35, .65, .5 + .5 * sin(uTime * (1.5 + fract(ph * 7.3) * 3.) + ph * 40.));
    outgoingLight = alb * (k + uPow.x * .8) * (.8 + .4 * nv);
  } else if (fx == 8.) {
    float w = fract(vT.x * .35 - uPow.y * .8);
    float k = smoothstep(0., .1, w) * (1. - smoothstep(.1, .6, w));
    vec3 c = vS.w > .5 ? uCh[int(vS.w + .5)] * alb : alb;
    outgoingLight = c * (.55 + k * 1.3 + uPow.x) + vec3(.012, .014, .02);
  } else if (fx == 9.) {
    vec3 c = uCh[int(vS.w + .5)];
    outgoingLight = vec3(.02, .022, .03) + (alb * .04) + c * alb * (.75 + .6 * nv * nv) + vec3(.25) * smoothstep(.93, .97, dot(Nw, normalize(vec3(-.4, .8, .5))));
  } else if (fx == 13.) {
    float n = texture2D(uNoise, vec2(vHdW.x * .3 + vHdW.z * .3, vHdW.y * .2 - uPow.y * .5)).r;
    float band = smoothstep(.6, 1., sin(vHdW.y * 5. - uPow.y * 5.));
    outgoingLight = alb * (.6 + .8 * nv + .6 * n + .35 * band + uPow.x * 1.2);
  } else {
    vec3 fl = vgField(vHdW);
    outgoingLight += alb * (fl * (.65 + .35 * max(Nw.y, 0.) + .2) + vgLive(vHdW, Nw));
    outgoingLight += alb * vec3(1., .15, .08) * uPow.z * .5;
    if (fx == 1. || fx == 5. || fx == 11.) {
      vec3 H = normalize(Vw + uSunDir);
      float s = pow(max(dot(Nw, H), 0.), 36.);
      vec3 R = reflect(-Vw, Nw);
      float env = smoothstep(.5, .8, R.y) * .07;
      outgoingLight += (alb * .6 + .4) * smoothstep(.35, .6, s) * (fx == 1. ? .4 : .15) * hdShadow + (alb * .5 + .4 + fl) * (fr * fr * .2 + env);
    } else if (fx == 2. || fx == 12.) {
      vec3 R = reflect(-Vw, Nw);
      float band = smoothstep(-.3, .5, R.y) * .5 + smoothstep(.7, .9, sin(R.x * 4. + R.z * 3. + vHdW.y * .7)) * .25;
      vec3 H = normalize(Vw + uSunDir);
      float s = pow(max(dot(Nw, H), 0.), 24.);
      outgoingLight = outgoingLight * (.68 + band * .7) + (alb * .8 + .25) * smoothstep(.4, .65, s) * .7 * hdShadow + (alb + fl * .5) * fr * fr * .4;
    } else if (fx == 4.) {
      outgoingLight += alb * fr * fr * .3;
    }
  }
`;

export function gymMat(u) {
  return toon({
    vertexColors: true, key: 'vgym-main', soft: 0.2, ramp: 0.0, amb: 1.1, rim: 0.18, shade: 0xe4e8ff,
    uniforms: { ...u, uSurf: { value: surfaceArray() } },
    vhead: 'attribute vec4 aS; varying vec4 vS; varying vec2 vT;',
    vert: 'vS = aS; vT = uv;',
    fhead: HEAD, frag: FRAG,
    outc: OUT + 'outgoingLight = vgHaze(outgoingLight, vHdW);',
  });
}

/** Instanced cans. aI: rgb glow colour, a: strength. */
export function canMat(u) {
  return toon({
    vertexColors: true, key: 'vgym-can', soft: 0.2, ramp: 0.0, amb: 1.15, rim: 0.25, shade: 0xe4e8ff,
    uniforms: { ...u, uSurf: { value: surfaceArray() } },
    vhead: 'attribute vec4 aS; attribute vec4 aI; varying vec4 vS; varying vec2 vT; varying vec4 vI;',
    vert: 'vS = aS; vT = uv; vI = aI;',
    fhead: HEAD + 'varying vec4 vI;',
    frag: FRAG,
    outc: OUT + /* glsl */`
      if (fx == 9.) outgoingLight = alb * (.6 + .6 * nv) + vI.rgb * vI.a * (1.2 + .8 * nv);
      else outgoingLight += vI.rgb * vI.a * (.12 + fr * fr * 1.1) + (alb * vI.rgb) * vI.a * .5;
    `,
  });
}

export function decalMat(u, map) {
  return toon({
    map, vertexColors: true, key: 'vgym-decal', soft: 0.2, amb: 1.15, uniforms: { ...u },
    vhead: 'attribute vec4 aS; varying float vMode;', vert: 'vMode = aS.z;',
    fhead: LIGHT + 'varying float vMode;',
    outc: /* glsl */`
      vec3 Nw = transformDirectionByInverseViewMatrix(normal, viewMatrix);
      if (vMode > .5) outgoingLight = diffuseColor.rgb * (.97 + .03 * sin(uTime * 9. + vHdW.y * 3.)) * (1. + uPow.x * .5);
      else outgoingLight = max(outgoingLight + diffuseColor.rgb * (vgField(vHdW) + vgLive(vHdW, Nw)), diffuseColor.rgb * .4);
      outgoingLight = vgHaze(outgoingLight, vHdW);
    `,
  });
}

/**
 * Steel deck. map: painted layout. mask: r = plate pattern strength, g = sheen, b = emission, a unused.
 */
export function floorMat(u, map, mask) {
  return toon({
    map, key: 'vgym-floor' + (QUALITY.low ? 'l' : ''), soft: 0.3, amb: 1.05,
    uniforms: { ...u, uMask: { value: mask } },
    fhead: LIGHT + 'uniform sampler2D uMask;',
    frag: /* glsl */`
      vec3 mk = texture2D(uMask, vMapUv).rgb;
      vec2 wp = vHdW.xz;
      float n1 = texture2D(uNoise, wp * .06).r, n2 = texture2D(uNoise, wp * .31).g, n3 = texture2D(uNoise, wp * .9).a;
      vec2 sz = vec2(2.4, 1.8);
      vec2 g = (wp + vec2(0., 1.2)) / sz; g.x += mod(floor(g.y), 2.) * .5;
      vec2 id = floor(g), f = fract(g), e = min(f, 1. - f) * sz;
      float ed = min(e.x, e.y), aa = fwidth(ed) + .003;
      float seam = 1. - smoothstep(.015, .015 + aa * 1.5 + .01, ed);
      float bev = (1. - smoothstep(.05, .07 + aa, ed)) * (1. - seam);
      float hsh = hdHash(id + 11.);
      float rivet = 1. - smoothstep(.03, .04 + aa, length(e - .13));
      float pat = 1. + (hsh - .5) * .2;
      ${QUALITY.low ? '' : `
      if (hsh > .62) {
        vec2 t = wp * 4.; vec2 ti = floor(t), tf = fract(t) - .5;
        if (mod(ti.x + ti.y, 2.) > .5) tf.x = -tf.x;
        float d = abs(tf.x - tf.y) * .7 + abs(tf.x + tf.y) * .25;
        float fade = 1. - smoothstep(.1, .4, fwidth(t.x));
        pat *= 1. + (1. - smoothstep(.08, .16, d)) * step(.2, ed) * .22 * fade;
      } else if (hsh < .18) {
        float inner = abs(ed - .3);
        pat *= 1. - (1. - smoothstep(.01, .02 + aa, inner)) * .25;
      }`}
      pat *= (1. - seam * .5) * (1. + bev * (f.y > .5 ? .2 : .08)) * (1. + rivet * .6);
      diffuseColor.rgb *= mix(1., pat, mk.r) * (.9 + n1 * .14 + n3 * .08);
      diffuseColor.rgb *= 1. - smoothstep(.62, .8, n2) * .12;
    `,
    outc: /* glsl */`
      vec3 Vw = normalize(cameraPosition - vHdW);
      vec3 fl = vgField(vHdW), lv = vgLive(vHdW, vec3(0., 1., 0.));
      outgoingLight += diffuseColor.rgb * (fl * 1.1 + lv * 1.3);
      outgoingLight += diffuseColor.rgb * vec3(1., .15, .08) * uPow.z * .6;
      float st = wp.x * .4 - wp.y * .55 + Vw.x * 1.6 + (n1 - .5) * .8;
      float sh = smoothstep(.5, .95, sin(st * 1.2)) * .6 + smoothstep(.8, 1., sin(st * 2.9 + 1.)) * .4;
      float fr = 1. - max(Vw.y, 0.);
      float sheen = mk.g * (1. - seam * mk.r);
      outgoingLight += (vec3(.75, .85, 1.) * .09 + fl * .5 + lv * .8) * (sh * .8 + fr * fr * 2.2 + .15) * sheen * (.5 + .5 * hdShadow);
      float pulse = .75 + .35 * sin(length(wp - vec2(0., -12.5)) * 1.6 - uPow.y * 3.);
      outgoingLight += diffuseColor.rgb * mk.b * (pulse * 1.6 + uPow.x * 1.5 + uPow.w);
      outgoingLight = vgHaze(outgoingLight, vHdW);
    `,
  });
}
