import * as THREE from 'three';
import { toon } from '../../shared.js';
import { surfaceArray } from '../../town/tex.js';
import { glc } from '../../terrain/ground.js';
import { WATER_Y, PLAZA_R, YAW } from './layout.js';

// Surface effects understood by the architecture material (stored in the Kit's fx channel).
export const M = { matte: 0, gold: 1, glow: 3, lacquer: 7, tile: 8 };

export const C = {
  ivory: 0xeee2c8, stone: 0xdccdb0, stoneDark: 0xb9a88e, stoneShade: 0xa8988a,
  red: 0xc8402c, redDark: 0x8e2c28, gold: 0xf2b23a, goldDeep: 0xd98a22,
  roof: 0x2c6488, roofRib: 0x3f82a4, wood: 0x8a5236, deck: 0xc89a68, ink: 0x3a2c34, glow: 0xffb85c,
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
const f3 = (v) => v.toFixed(3);
export function plazaFloor() {
  const mat = toon({
    key: 'riverarena-floor', ramp: 0.0, soft: 0.3, shade: 0xeee8ff,
    fhead: /* glsl */`
      float rGold = 0.; vec3 rN = vec3(0., 1., 0.); float rSheen = 0.; float rBev = 0.;
      float rLine(float d, float w, float aa){ float ww = max(w, aa * .7); return (1. - smoothstep(ww - aa, ww + aa, abs(d))) * min(1., w / ww * 1.3); }
      float rFill(float d, float aa){ return 1. - smoothstep(-aa, aa, d); }
      void rEdge(vec2 g, float e, vec2 id){
        float bev = 1. - smoothstep(0., .1, e);
        vec2 t = g * bev * .5 + (id - .5) * .04;
        rN = normalize(vec3(t.x, 1., t.y));
        rBev = bev * dot(g, normalize(uSunDir.xz + 1e-4));
      }
      // Concentric courses of slabs. Returns edge distance; sets slab ids and the bevel normal.
      float rSlabs(vec2 p, float r, float a, float r0, float cw, float len, out vec2 id){
        float row = floor((r - r0) / cw), rc = r0 + (row + .5) * cw;
        float n = max(6., floor(6.28318 * rc / len));
        float s = (a / 6.28318 + .5) * n + hdHash(vec2(row, 3.1 + r0));
        float k = mod(floor(s), n), arc = 6.28318 * rc / n;
        id = vec2(hdHash(vec2(k, row * 7.3 + r0)), hdHash(vec2(row + r0, k + 11.)));
        float fr = (r - r0) - (row + .5) * cw, fa = (fract(s) - .5) * arc;
        float er = cw * .5 - abs(fr), ea = arc * .5 - abs(fa);
        vec2 rad = p / max(r, 1e-3), tn = vec2(-rad.y, rad.x);
        float e = min(er, ea);
        rEdge(er < ea ? rad * sign(fr) : tn * sign(fa), e, id);
        return e;
      }
      float rBloom(vec2 p, float R){
        float a = atan(p.y, p.x + 1e-5), r = length(p) / R;
        float k = abs(fract(a / 6.28318 * 5. + .5) - .5) * 2.;
        float edge = mix(.98, .42, smoothstep(.25, 1., k)) - .16 * (1. - smoothstep(0., .22, k));
        return (r - edge) * R;
      }
    `,
    frag: /* glsl */`
      {
        vec2 p = vHdW.xz; float r = length(p), a = atan(p.y, p.x + 1e-5);
        float aa = max(length(fwidth(p)) * .55, .003);
        // view-aligned coordinates: q.x across, q.y toward the bridge
        vec2 q = vec2(p.x * ${f3(Math.cos(YAW))} - p.y * ${f3(Math.sin(YAW))}, -p.x * ${f3(Math.sin(YAW))} - p.y * ${f3(Math.cos(YAW))});
        vec4 n0 = texture2D(uNoise, p / 47. + .4), n1 = texture2D(uNoise, p / 17.), n2 = texture2D(uNoise, p / 4.7 + .3), n3 = texture2D(uNoise, p / 1.6);
        vec3 base = ${glc(0xbba184)}, light = ${glc(0xd2bd9c)}, cool = ${glc(0x9d9898)}, ivory = ${glc(0xe2d3b6)};
        vec3 teal = ${glc(0x5a8290)}, clay = ${glc(0xb06e58)}, gold = ${glc(0xe6a838)};
        vec3 c; float e = 1.; vec2 id = vec2(.5);
        if (r < 2.8) {
          float b = rBloom(q, 2.35);
          c = mix(teal, cool, .15 + n1.r * .3);
          vec3 pc = mix(${glc(0xd89a9c)}, ivory, smoothstep(.3, 1.7, r));
          c = mix(c, pc, rFill(b, aa));
          // stamens
          float sa = atan(q.y, q.x + 1e-5) / 6.28318 * 10.;
          float st = length(vec2((fract(sa) - .5) * .628 * r, r - .72));
          rGold = max(rLine(b, .045, aa), rLine(r - 2.68, .08, aa));
          rGold = max(rGold, max(rFill(r - .32, aa), rFill(st - .07, aa)));
          rSheen = .6;
        } else if (r < 9.6) {
          e = rSlabs(p, r, a, 2.8, 1.36, 2.0, id);
          c = mix(base, light, id.x * .8); c = mix(c, cool, smoothstep(.6, 1., id.y) * .45);
          c *= .96 + .07 * fract(id.x * 7.31);
          // a quiet ring of inlaid petals around the medallion
          float qa = atan(q.y, q.x + 1e-5);
          float k = qa / 6.28318 * 12.;
          float t = clamp((r - 2.8) / 1.36, 0., 1.);
          float f = abs(fract(k) - .5) * 2.;
          float lot = max((f - (.75 * sqrt(max(0., 1. - t * t)))) * (.2618 * r), r - 4.16);
          float inl = rFill(lot, aa);
          c = mix(c, mix(teal, cool, .6), inl * .6);
          rGold = max(rLine(lot, .025, aa) * .6, rLine(r - 4.16, .04, aa));
          rGold = max(rGold, rLine(r - 6.88, .035, aa) * .8);
          e = mix(e, 1., inl);
          // small blossom studs set into the middle course
          float k8 = (fract(qa / .7854) - .5) * .7854 * r;
          vec2 sp = vec2(k8, r - 8.24);
          float st = rBloom(sp, .42);
          float sI = rFill(st, aa);
          c = mix(c, mix(clay, light, .45), sI * .6);
          rGold = max(rGold, rLine(st, .025, aa) * .7);
          e = mix(e, 1., sI);
        } else if (r < 10.8) {
          // border of overlapping waves
          c = mix(teal, cool, .15 + n1.g * .3);
          float y = r - 9.6, n = 40., cw = 6.28318 * 10.2 / n;
          float cx = (fract(a / 6.28318 * n) - .5) * cw;
          float cx2 = (fract(a / 6.28318 * n + .5) - .5) * cw;
          float s1 = length(vec2(cx, y - .05)), s2 = length(vec2(cx2, y - .5));
          float front = rFill(s1 - .78, aa);
          float sc = mix(s2, s1, front);
          float rings = max(rLine(sc - .76, .03, aa), max(rLine(sc - .5, .025, aa), rLine(sc - .25, .025, aa)));
          c = mix(c, mix(c, light, .35), front);
          c = mix(c, ivory, rings * .45);
          float inner = step(.12, y) * step(y, 1.08);
          c = mix(mix(teal, cool, .3), c, inner);
          rGold = rLine(abs(y - .6) - .5, .05, aa);
          rSheen = .4;
        } else if (r < 15.0) {
          e = rSlabs(p, r, a, 10.8, 1.05, 1.7, id);
          c = mix(base, cool, .25 + id.x * .55); c = mix(c, clay, step(.85, id.y) * .4);
          c *= .94 + .1 * fract(id.y * 5.17);
          // ceremonial walk running toward the bridge
          float walk = abs(q.x) - 2.6;
          if (walk < 0.) {
            vec2 g = vec2(q.x + (mod(floor(q.y / 1.2), 2.) * .65), q.y) / vec2(1.3, 1.2);
            vec2 cell = floor(g), f = (fract(g) - .5) * vec2(1.3, 1.2);
            id = vec2(hdHash(cell), hdHash(cell + 5.));
            vec2 ee = vec2(.65, .6) - abs(f);
            e = min(ee.x, ee.y);
            vec2 gg = ee.x < ee.y ? vec2(sign(f.x), 0.) : vec2(0., sign(f.y));
            rEdge(vec2(gg.x * ${f3(Math.cos(YAW))} - gg.y * ${f3(Math.sin(YAW))}, -gg.x * ${f3(Math.sin(YAW))} - gg.y * ${f3(Math.cos(YAW))}), e, id);
            c = mix(light, ivory, id.x);
          }
          rGold = rLine(walk, .05, aa);
        } else {
          e = rSlabs(p, r, a, 15.0, 1.2, 2.3, id);
          c = mix(light, ivory, .5 + id.x * .5);
          rGold = rLine(r - 15.08, .04, aa) * .8;
        }
        float fade = 1. - smoothstep(.05, .25, aa);
        float joint = (1. - smoothstep(.012, .035 + aa, e)) * mix(.4, 1., fade);
        rN = normalize(mix(vec3(0., 1., 0.), rN, fade));
        c *= mix(vec3(.86, .86, .93), vec3(1.08, 1.05, 1.0), smoothstep(.3, .7, n0.g * .5 + n1.r * .5));
        c *= .93 + .14 * n2.r + .08 * (n2.a - .5) + .05 * (n3.a - .5);
        c *= 1. + rBev * .16 * fade;
        // moss creeping through the joints near the beds and the rim
        float mossK = smoothstep(10.8, 14., r) * .8 * smoothstep(.4, .6, n1.g * .6 + n2.g * .5);
        float moss = mossK * (1. - smoothstep(.02, .08 + n3.a * .2, e));
        c = mix(c, ${glc(0x75665a)}, joint * .55);
        c = mix(c, ${glc(0x6f9440)} * (.8 + n3.a * .4), moss * .8);
        c = mix(c, gold * (.9 + n2.a * .2), rGold * .92);
        // fallen petals, thicker toward the rim
        float drift = smoothstep(5., 14., r) * smoothstep(.42, .78, n1.g * .6 + n0.r * .5) + .03;
        vec2 g = p * 4.2; vec2 cell = floor(g);
        float h = hdHash(cell);
        vec2 o = fract(g) - .5 - (vec2(hdHash(cell + 7.), hdHash(cell + 13.)) - .5) * .4;
        float ca = cos(h * 40.), sa = sin(h * 40.); o = mat2(ca, sa, -sa, ca) * o;
        float pet = (1. - smoothstep(.16, .24, length(o * vec2(1., 1.7)))) * step(h, drift * .45) * fade;
        c = mix(c, ${glc(0xd8a0a8)}, drift * .1);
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
        outgoingLight += rGold * vec3(1., .72, .3) * (.14 + s * .9) * mix(.4, 1., hdShadow);
        outgoingLight += uSkyHorizon * fr * (.03 + rSheen * .08);
      }
    `,
  });
  const g = new THREE.CircleGeometry(PLAZA_R, 96).rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.name = 'river-plaza'; m.userData.noReflect = true; m.matrixAutoUpdate = false;
  return m;
}
