import * as THREE from 'three';
import { toon } from '../../shared.js';
import { surfaceArray } from '../../town/tex.js';
import { glc } from '../../terrain/ground.js';
import { WATER_Y, PLAZA_R, BED } from './layout.js';

// Surface effects understood by the architecture material (stored in the Kit's fx channel).
export const M = { matte: 0, gold: 1, glow: 3, lacquer: 7, tile: 8 };

export const C = {
  ivory: 0xeee2c8, stone: 0xdccdb0, stoneDark: 0xb9a88e, stoneShade: 0xa8988a,
  red: 0xc8402c, redDark: 0x8e2c28, gold: 0xf2b23a, goldDeep: 0xd98a22,
  roof: 0x2f6a86, roofDark: 0x244a6a, wood: 0x8a5236, deck: 0xc89a68, ink: 0x3a2c34, glow: 0xffb85c,
  cream: 0xf8ecd2,
};

let arch;
export function archMat() {
  return (arch ||= toon({
    vertexColors: true, key: 'riverarena-arch', soft: 0.18, ramp: 0.0, amb: 1.15, rim: 0.1, shade: 0xf2ecff,
    uniforms: { uSurf: { value: surfaceArray() } },
    vhead: 'attribute vec4 aS; varying vec4 vS; varying vec2 vT;',
    vert: 'vS = aS; vT = uv;',
    fhead: 'uniform highp sampler2DArray uSurf; varying vec4 vS; varying vec2 vT;',
    frag: /* glsl */`
      float fx = floor(vS.z + .5);
      vec3 tx = texture(uSurf, vec3(vT, floor(vS.x + .5))).rgb * 1.25;
      float macro = texture2D(uNoise, vHdW.xz * .05 + vHdW.y * .04).r;
      diffuseColor.rgb *= mix(tx, vec3(1.), fx == 1. ? 1. : .25) * (.92 + macro * .16);
      // damp, slightly mossy stone just above the waterline
      if (fx == 0.) {
        float wet = 1. - smoothstep(.1, 1.1 + macro, vHdW.y - ${WATER_Y.toFixed(2)});
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.55, .66, .6), wet * .8);
      }
    `,
    outc: /* glsl */`
      vec3 Vw = normalize(cameraPosition - vHdW);
      vec3 Nw = transformDirectionByInverseViewMatrix(normal, viewMatrix);
      float ndv = max(dot(Nw, Vw), 0.);
      if (fx == 1.) {
        // painted gold: a banded reflection of sky and ground plus a crisp sun glint
        vec3 R = reflect(-Vw, Nw);
        float band = R.y + (texture2D(uNoise, vHdW.xy * .08 + vHdW.z * .05).g - .5) * .5;
        vec3 alb = diffuseColor.rgb;
        vec3 lo = alb * vec3(.62, .40, .26), mid = alb * vec3(1.05, .95, .8), hi = mix(alb, vec3(1., .93, .7), .55) * 1.35;
        vec3 g = mix(lo, mid, smoothstep(-.55, -.05, band));
        g = mix(g, hi, smoothstep(.25, .6, band) * .8);
        g *= mix(.62, 1.08, hdLit);
        g = mix(g * vec3(.85, .8, 1.05), g, hdLit);
        float s = pow(max(dot(Nw, normalize(Vw + uSunDir)), 0.), 24.);
        g += vec3(1.3, 1.05, .6) * smoothstep(.35, .6, s) * .7 * hdShadow;
        g += alb * smoothstep(.55, .95, 1. - ndv) * .25;
        outgoingLight = mix(outgoingLight, g, .85);
      } else if (fx == 3.) {
        outgoingLight = diffuseColor.rgb * (1.3 + 1.3 * ndv * ndv) * (.95 + .05 * sin(uTime * 6. + vHdW.x * 2.));
      } else if (fx == 7. || fx == 8.) {
        float s = pow(max(dot(Nw, normalize(Vw + uSunDir)), 0.), fx == 7. ? 40. : 18.);
        outgoingLight += (diffuseColor.rgb * .5 + .35) * smoothstep(.3, .6, s) * .35 * hdShadow;
        outgoingLight += uSkyHorizon * pow(1. - ndv, 3.) * (fx == 8. ? .22 : .1);
      }
    `,
  }));
}

export function solid(kit, { cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(kit.geometry(), archMat());
  m.castShadow = cast; m.receiveShadow = receive; m.matrixAutoUpdate = false;
  return m;
}

// ---------- plaza paving ----------
// Painted entirely in the shader so the floor stays exactly at y=0.
export function plazaFloor() {
  const mat = toon({
    key: 'riverarena-floor', polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, ramp: 0.0, soft: 0.3, shade: 0xf0ecff,
    fhead: /* glsl */`
      float rGold = 0.; vec3 rN = vec3(0., 1., 0.); float rSheen = 0.;
      float rLine(float d, float w, float aa){ return 1. - smoothstep(w - aa, w + aa, abs(d)); }
      float rFill(float d, float aa){ return 1. - smoothstep(-aa, aa, d); }
      // Concentric courses of slabs. Returns edge distance; sets slab ids and the bevel normal.
      float rSlabs(vec2 p, float r, float a, float r0, float cw, float len, out vec2 id){
        float row = floor((r - r0) / cw), rc = r0 + (row + .5) * cw;
        float n = max(6., floor(6.28318 * rc / len));
        float s = (a / 6.28318 + .5) * n + hdHash(vec2(row, 3.1 + r0));
        float k = mod(floor(s), n), arc = 6.28318 * rc / n;
        id = vec2(hdHash(vec2(k, row * 7.3 + r0)), hdHash(vec2(row + r0, k + 11.)));
        float fr = (r - r0) - (row + .5) * cw, fa = (fract(s) - .5) * arc;
        float er = cw * .5 - abs(fr), ea = arc * .5 - abs(fa);
        vec2 rad = p / max(r, 1e-3), tan_ = vec2(-rad.y, rad.x);
        vec2 g = er < ea ? rad * sign(fr) : tan_ * sign(fa);
        float e = min(er, ea);
        float bev = 1. - smoothstep(0., .12, e);
        vec2 t = g * bev * .45 + (id - .5) * .05;
        rN = normalize(vec3(t.x, 1., t.y));
        return e;
      }
      float rBloom(vec2 p, float R){
        float a = atan(p.y, p.x + 1e-5), r = length(p) / R;
        float k = abs(fract(a / 6.28318 * 5. + .5) - .5) * 2.;
        float edge = mix(.98, .45, smoothstep(.2, 1., k)) - .14 * (1. - smoothstep(0., .2, k));
        return (r - edge) * R;
      }
    `,
    frag: /* glsl */`
      {
        vec2 p = vHdW.xz; float r = length(p), a = atan(p.y, p.x + 1e-5);
        float aa = max(length(fwidth(p)) * .6, .004);
        vec4 n0 = texture2D(uNoise, p / 53. + .4), n1 = texture2D(uNoise, p / 19.), n2 = texture2D(uNoise, p / 5.3 + .3), n3 = texture2D(uNoise, p / 1.7);
        vec3 base = ${glc(0xc4ae90)}, light = ${glc(0xd8c6a6)}, cool = ${glc(0xa9a3a0)};
        vec3 teal = ${glc(0x5f8a94)}, clay = ${glc(0xb9806a)}, gold = ${glc(0xe2a83c)};
        vec3 c; float e = 1.; vec2 id = vec2(.5);
        if (r < 3.0) {
          float b = rBloom(p, 2.5);
          c = mix(teal, cool, .25 + n1.r * .3);
          vec3 pet = mix(${glc(0xe0b0a8)}, light, smoothstep(.4, 1.8, r));
          c = mix(c, pet, rFill(b, aa));
          rGold = max(rLine(b, .05, aa), rLine(r - 2.88, .08, aa));
          rGold = max(rGold, rFill(r - .36, aa));
          rSheen = .6;
        } else if (r < 9.4) {
          e = rSlabs(p, r, a, 3.0, 1.28, 1.9, id);
          c = mix(base, light, id.x * .8); c = mix(c, cool, smoothstep(.6, 1., id.y) * .55);
          // lotus inlay radiating from the medallion
          float k = a / 6.28318 * 10.;
          float f = abs(fract(k) - .5) * 2.;
          float t = clamp((r - 3.) / 2.6, 0., 1.);
          float lot = max((f - (sin(t * 3.14159) * .7 + .1)) * (3.14159 / 10. * r), r - 5.6);
          float inl = rFill(lot, aa);
          c = mix(c, mix(light, ${glc(0xd9b8a4)}, .45), inl * .55);
          rGold = max(rLine(lot, .03, aa) * .6, rLine(r - 5.56, .045, aa));
          e = mix(e, 1., inl * .7);
        } else if (r < 10.3) {
          c = mix(teal, cool, .25 + n1.g * .3);
          float q = r - 9.4, n = 44., cw = 6.28318 * 9.85 / n;
          float cx = (fract(a / 6.28318 * n) - .5) * cw;
          float sc = length(vec2(cx, q - .08));
          c = mix(c, light, rFill(sc - .55, aa) * .3);
          rGold = max(rLine(sc - .55, .03, aa), rLine(sc - .3, .025, aa)) * .8;
          rGold = max(rGold, rLine(abs(q - .45) - .4, .045, aa));
          rSheen = .4;
        } else {
          float sg = 6.28318 / ${BED.n}.;
          float fa = abs(fract(a / sg + .5) - .5);
          float bed = -min((.5 - fa) * sg * r - ${BED.gap.toFixed(2)}, min(r - ${BED.r0.toFixed(2)}, ${BED.r1.toFixed(2)} - r));
          if (bed < 0.) discard;
          e = rSlabs(p, r, a, 10.3, 1.15, 1.8, id);
          c = mix(base, light, .4 + id.x * .6); c = mix(c, cool, smoothstep(.6, 1., id.y) * .4);
          if (bed < .3) { c = mix(light, ${glc(0xe6d8bc)}, .5); e = 1.; rN = vec3(0., 1., 0.); }
          rGold = rLine(bed - .3, .03, aa) * .7;
        }
        float fade = 1. - smoothstep(.05, .25, aa);
        float joint = (1. - smoothstep(.012, .035 + aa, e)) * mix(.4, 1., fade);
        rN = normalize(mix(vec3(0., 1., 0.), rN, fade));
        c *= mix(vec3(.88, .88, .94), vec3(1.08, 1.05, 1.0), smoothstep(.3, .7, n0.g * .5 + n1.r * .5));
        c *= .94 + .12 * n2.r + .07 * (n2.a - .5) + .05 * (n3.a - .5);
        // moss creeping through the outer joints
        float mossK = smoothstep(7., 10., r) * .6 * smoothstep(.45, .65, n1.g * .6 + n2.g * .5);
        float moss = mossK * (1. - smoothstep(.02, .1 + n3.a * .25, e));
        c = mix(c, ${glc(0x80705f)}, joint * .5);
        c = mix(c, ${glc(0x6f9440)} * (.8 + n3.a * .4), moss * .8);
        c = mix(c, gold * (.9 + n2.a * .2), rGold * .9);
        // fallen petals, thicker toward the rim
        float drift = smoothstep(6., 14., r) * smoothstep(.45, .8, n1.g * .6 + n0.r * .5) + .04;
        vec2 g = p * 4.5; vec2 cell = floor(g);
        float h = hdHash(cell);
        vec2 o = fract(g) - .5 - (vec2(hdHash(cell + 7.), hdHash(cell + 13.)) - .5) * .4;
        float ca = cos(h * 40.), sa = sin(h * 40.); o = mat2(ca, sa, -sa, ca) * o;
        float pet = (1. - smoothstep(.17, .25, length(o * vec2(1., 1.7)))) * step(h, drift * .6) * fade;
        c = mix(c, ${glc(0xd8a0a8)}, drift * .15);
        c = mix(c, mix(${glc(0xf09ab4)}, ${glc(0xffd2de)}, fract(h * 17.)), pet * .9);
        rGold *= 1. - pet;
        diffuseColor.rgb = c;
      }
    `,
    fnorm: 'normal = normalize((viewMatrix * vec4(rN, 0.)).xyz);',
    outc: /* glsl */`
      {
        vec3 Vw = normalize(cameraPosition - vHdW);
        vec3 Rf = reflect(-Vw, rN);
        float s = pow(max(dot(Rf, uSunDir), 0.), 10.);
        float fr = pow(1. - max(Vw.y, 0.), 4.);
        outgoingLight += rGold * vec3(1., .72, .3) * (.15 + s * .9) * mix(.4, 1., hdShadow);
        outgoingLight += uSkyHorizon * fr * (.04 + rSheen * .08);
      }
    `,
  });
  const g = new THREE.CircleGeometry(PLAZA_R, 96).rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.name = 'river-plaza'; m.userData.noReflect = true; m.matrixAutoUpdate = false;
  return m;
}
