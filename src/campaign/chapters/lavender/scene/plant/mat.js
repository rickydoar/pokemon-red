import * as THREE from 'three';
import { toon, shader, QUALITY } from '../../../../../hd/shared.js';
import { surfaceArray } from '../../../../../hd/town/tex.js';
import { FX } from '../../../../../hd/town/kit.js';

// Weathered industrial surfaces for the Power Plant, all in one material so each chunk is one draw.
// aS.z picks the effect, aS.w carries a per-part phase or wear amount.

export const PX = {
  ...FX,
  concrete: 7, // stained, streaked concrete; moss on top faces
  brick: 8,
  paint: 9, // chipped painted steel with rust
  steel: 10, // bare or rusty metal
  sheet: 11, // corrugated cladding
  hazard: 12, // worn warning stripes
  charge: 13, // emissive that follows the plant's charge
  flicker: 14, // failing lamp
  flow: 15, // current running along u
  floor: 16, // cracked concrete slabs of the yard
  hollow: 17, // dark interior lit from within by the charge
  grate: 18, // steel grating
  screen: 19, // console display, uv 0..1
  puddle: 20,
  ceramic: 21,
};

const FLICKER = /* glsl */`
float plFlick(float ph){
  float t = uTime * 9. + ph * 97.;
  float slow = hdHash(vec2(floor(uTime * .8 + ph * 13.), ph * 31.));
  float fast = hdHash(vec2(floor(t), ph * 57.));
  float on = slow < .28 ? step(.55, fast) * .9 : slow < .4 ? .15 : 1. - .12 * fast;
  return on;
}`;

export function plantUniforms(dais, coil) {
  return {
    uCharge: { value: 1 }, uBurst: { value: 0 },
    uDais: { value: new THREE.Vector4(...dais) }, uCoil: { value: new THREE.Vector4(...coil) },
    uYard: { value: new THREE.Vector4() },
    uOcc: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, -9, -9)) },
  };
}

const WIND = /* glsl */`
if (aS.y > 0.) {
  float g = hdGust(transformed.xz);
  float ph = aS.w * 6.283 + transformed.x * .7 + transformed.z * .5;
  float fl = sin(uTime * 3.1 + ph) * .5 + sin(uTime * 5.3 + ph * 1.7 + transformed.y * 3.) * .25;
  float amp = aS.y * (.35 + g * .9);
  vec2 d = uWind.xy;
  transformed.xz += d * amp * (.55 + fl * .6 + g * .5) + vec2(-d.y, d.x) * amp * .35 * sin(uTime * 4.1 + ph + transformed.y * 4.);
  transformed.y += amp * (.18 + .15 * fl);
}`;

/** `x` extends the shader for the interior: { key, vhead, vert, fhead, pre, frag, outc }. */
export function plantMat(U2, x = {}) {
  const fine = QUALITY.low ? '' : '#define PL_FINE\n';
  return toon({
    vertexColors: true, key: 'lav-plant' + (QUALITY.low ? '-lo' : '') + (x.key || ''), soft: 0.16, ramp: 0.02, amb: 1.15, rim: 0.1,
    uniforms: { uSurf: { value: surfaceArray() }, ...U2 },
    vhead: 'attribute vec4 aS; varying vec4 vS; varying vec2 vT; varying vec3 vWN;' + (x.vhead || ''),
    vert: `vS = aS; vT = uv; vWN = mat3(modelMatrix) * objectNormal;\n${WIND}\n${x.vert || ''}`,
    fhead: /* glsl */`${fine}
      uniform highp sampler2DArray uSurf; varying vec4 vS; varying vec2 vT; varying vec3 vWN;
      uniform float uCharge, uBurst; uniform vec4 uDais, uCoil, uYard; uniform vec4 uOcc[6];
      ${FLICKER}
      float plBox(vec2 p, vec4 b){ vec2 q = abs(p - b.xy) - b.zw; return length(max(q, 0.)) + min(max(q.x, q.y), 0.); }
      float plAA(float d, float w){ float a = fwidth(d) + 1e-4; return smoothstep(w - a, w + a, d); }
      ${x.fhead || ''}
    `,
    frag: /* glsl */`
      ${x.pre || ''}
      float fx = floor(vS.z + .5);
      vec3 alb = diffuseColor.rgb;
      vec3 N0 = normalize(vWN), an = abs(N0);
      vec2 wp = an.y > .7 ? vHdW.xz : an.x > an.z ? vHdW.zy : vHdW.xy;
      float dist = length(cameraPosition - vHdW);
      float near = 1. - smoothstep(25., 70., dist);
      vec4 nz = texture2D(uNoise, wp * .11 + vHdW.zy * .013);
      vec4 nz2 = texture2D(uNoise, wp * .37 + .31);
      float hgt = vHdW.y - uDais.y;
      float wear = 0.;
      vec3 rust = mix(vec3(.22, .09, .05), vec3(.42, .19, .08), nz2.r);
      vec3 moss = mix(vec3(.09, .19, .05), vec3(.24, .36, .08), nz2.g);
      if (fx < 6.5 || fx == 21.) {
        vec3 tx = texture(uSurf, vec3(vT, floor(vS.x + .5))).rgb * 1.25;
        diffuseColor.rgb *= tx * (.93 + nz.r * .14);
      } else if (fx == 7. || fx == 8.) {
        vec3 c = alb * (.86 + nz.r * .24 + (nz2.a - .5) * .12 * near);
        if (fx == 8.) {
          vec2 g = wp / vec2(.62, .28); g.x += mod(floor(g.y), 2.) * .5;
          vec2 id = floor(g), f = fract(g), e = min(f, 1. - f) * vec2(.62, .28);
          float m = plAA(min(e.x, e.y), .022);
          float h = hdHash(id);
          vec3 b = c * (.78 + .4 * h) * (.9 + .16 * f.y);
          b = mix(b, b * vec3(1.15, .95, .85), step(.7, h));
          c = mix(c * .95, mix(vec3(.50, .45, .40) * (.8 + nz.g * .3), b, m), near * .9 + .1);
        } else {
          // formwork seams
          vec2 g = wp / vec2(2.4, 1.2); vec2 f = fract(g), e = min(f, 1. - f) * vec2(2.4, 1.2);
          c *= mix(.86, 1., plAA(min(e.x, e.y), .015) ) * (.96 + .08 * hdHash(floor(g)));
        }
        // rain streaks and grime
        float st = texture2D(uNoise, vec2(wp.x * .23, wp.y * .025)).g;
        c *= mix(1., .72 + .4 * st, (1. - an.y) * .8);
        c *= .72 + .28 * smoothstep(0., 2.2, hgt + (nz.g - .5) * 1.5);
        float mo = smoothstep(.66, .72, nz.g * .7 + nz2.r * .4 + (an.y > .6 ? .08 : 0.) + (1. - smoothstep(0., 1.2, hgt)) * .04 - .06 - vS.w${x.moss || ''});
        diffuseColor.rgb = mix(c, moss, mo * .8);
      } else if (fx == 9. || fx == 10. || fx == 11. || fx == 12.) {
        vec3 c = alb * (.92 + nz.r * .16);
        if (fx == 11.) {
          float r = sin(wp.x * 22.) * .5 + .5;
          c *= mix(.95, .8 + .3 * r, near);
        } else if (fx == 12.) {
          float s = abs(fract((wp.x + wp.y) * 1.6) - .5);
          c = mix(vec3(.05, .05, .06), c, plAA(s, .25));
        }
        float st = texture2D(uNoise, vec2(wp.x * .5, wp.y * .06)).r;
        float amt = (fx == 10. ? .02 : 0.) + vS.w * .08;
        float rv = nz.g * .5 + nz2.r * .5 + st * .2 - .17 + amt;
        wear = smoothstep(.60, .63, rv);
        float edge = smoothstep(.57, .60, rv) - wear;
        c *= 1. - edge * .25;
        c = mix(c, rust * (fx == 10. ? .8 : .95), wear * .85);
        c *= .9 + .12 * st;
        float mo = smoothstep(.74, .78, nz.g * .7 + nz2.g * .45${x.moss || ''}) * step(.6, N0.y) * step(-.5, vS.w);
        diffuseColor.rgb = mix(c, moss, mo * .8); wear = max(wear, mo);
      } else if (fx == 16.) {
        vec2 p = vHdW.xz;
        vec2 g = (p - uYard.xy) / 3.8; vec2 id = floor(g), f = fract(g), e = min(f, 1. - f) * 3.8;
        float seam = min(e.x, e.y), h = hdHash(id);
        vec3 c = alb * (.84 + .22 * h) * (.84 + nz.r * .3 + (nz2.a - .5) * .18 * near);
        c *= mix(vec3(1.), vec3(1.06, 1., .93), fract(h * 7.));
        // distance to walls and machines: growth creeps in from there
        float wd = -plBox(p, vec4((uYard.xy + uYard.zw) * .5, (uYard.zw - uYard.xy) * .5));
        float od = 99.;
        for (int i = 0; i < 6; i++) od = min(od, plBox(p, uOcc[i]));
        float dd = length(p - uDais.xz) - uDais.w;
        // painted lane from the gate up the middle to the dais
        float lx = abs(p.x - uDais.x);
        float lane = (1. - plAA(abs(lx - 2.6), .09)) * step(p.y, uYard.w - 9.) * step(1.2, dd);
        float lz = abs(p.y - (uYard.w - 12.));
        float lane2 = (1. - plAA(abs(lz - 2.6), .09)) * step(p.x, uDais.x - 2.6);
        float hz = (1. - plAA(abs(od - .45), .22)) * plAA(abs(fract((p.x + p.y) * 1.4) - .5), .25);
        float ring = (1. - plAA(abs(dd - 1.1), .25)) * plAA(abs(fract(atan(p.y - uDais.z, p.x - uDais.x) * 6.) - .5), .25);
        float worn = smoothstep(.35, .6, nz2.g * .6 + nz.r * .5);
        c = mix(c, vec3(.78, .52, .08), max(max(lane, lane2), max(hz, ring)) * worn * .75);
        // cracks
        #ifdef PL_FINE
        float cr = abs(texture2D(uNoise, p * .07 + h * .37).r - .5) + abs(nz2.r - .5) * .03;
        float crack = (1. - smoothstep(.004, .012, cr)) * step(.35, h) * near;
        c *= 1. - crack * .45;
        #endif
        c *= mix(.62, 1., plAA(seam, .03));
        c *= 1. - .18 * smoothstep(.6, .75, nz.g); // oil stains
        // scorch around the dais
        float ang = atan(p.y - uDais.z, p.x - uDais.x);
        float sc = (1. - smoothstep(0., 5., dd + (texture2D(uNoise, vec2(ang * .8, .2)).r - .5) * 6.)) * .5;
        c *= 1. - sc;
        float grow = nz.g * .6 + nz2.r * .45 + (1. - smoothstep(0., 4.5, wd)) * .38 + (1. - smoothstep(0., 1.6, od)) * .2 + (1. - smoothstep(0., .25, seam)) * .16;
        grow -= (1. - smoothstep(1.5, 4., min(lx, p.x < uDais.x ? lz : 9.))) * (p.x < uYard.x ? .6 : .25) + (1. - smoothstep(1., 6., dd)) * .5;
        float mo = smoothstep(.66, .70, grow);
        c = mix(c * (1. - .15 * smoothstep(.6, .66, grow)), moss * (.9 + .25 * nz2.a), mo);
        c *= .62 + .38 * smoothstep(-.2, 1.8, min(od, wd + .3));
        diffuseColor.rgb = c;
      } else if (fx == 18.) {
        vec2 g = fract(wp * vec2(7., 4.));
        float bar = max(1. - plAA(g.x, .45), 1. - plAA(g.y, .2));
        diffuseColor.rgb = mix(vec3(.04, .04, .05), alb * (.8 + nz.r * .3), mix(.6, bar, near));
      }
      ${x.frag || ''}
    `,
    outc: /* glsl */`
      vec3 Vw = normalize(cameraPosition - vHdW);
      vec3 Nw = transformDirectionByInverseViewMatrix(normal, viewMatrix);
      float nv = max(dot(Nw, Vw), 0.);
      float chg = uCharge + uBurst * 1.5;
      if (fx == 1. || fx == 21.) {
        vec3 H = normalize(Vw + uSunDir);
        float s = pow(max(dot(Nw, H), 0.), 36.);
        float fr = 1. - nv;
        outgoingLight += (diffuseColor.rgb * .7 + .3) * smoothstep(.3, .6, s) * .5 * hdShadow + diffuseColor.rgb * fr * fr * .3;
      } else if (fx == 2.) {
        float fr = 1. - nv;
        vec3 R = reflect(-Vw, Nw);
        vec3 sky = mix(vec3(.06, .10, .16), uSkyHorizon * .75, smoothstep(-.2, .8, R.y) * .7 + fr * .3);
        float d = fract(wp.x * .35 + wp.y * .4 + Vw.x * .2);
        sky += (smoothstep(.5, .53, d) - smoothstep(.6, .63, d)) * .12;
        outgoingLight = sky * mix(vec3(1.), alb * 1.6, .4) * (.75 + .4 * hdLit);
      } else if (fx == 3.) {
        outgoingLight = alb * (1.4 + 1.4 * nv * nv);
      } else if (fx == 5.) {
        outgoingLight += diffuseColor.rgb * uSunCol * .14 * hdShadow * max(dot(Vw, -uSunDir) * .5 + .5, 0.);
      } else if (fx == 9. || fx == 10. || fx == 11.) {
        vec3 H = normalize(Vw + uSunDir);
        float s = pow(max(dot(Nw, H), 0.), fx == 10. ? 30. : 18.);
        float fr = 1. - nv;
        vec3 R = reflect(-Vw, Nw);
        float k = (1. - wear);
        outgoingLight += (diffuseColor.rgb * .6 + .25) * smoothstep(.3, .7, s) * (fx == 10. ? .5 : .28) * hdShadow * k;
        outgoingLight += uSkyHorizon * fr * fr * smoothstep(-.3, .5, R.y) * .16 * k;
      } else if (fx == 13.) {
        float pulse = .8 + .25 * sin(uTime * 3. + vS.w * 6.283) + .15 * step(.8, hdHash(vec2(floor(uTime * 14.), vS.w)));
        outgoingLight = mix(outgoingLight * .4 + alb * .06, alb * (1.3 + 1.5 * nv * nv) * pulse, min(chg, 1.)) + alb * max(chg - 1., 0.) * .8;
      } else if (fx == 14.) {
        float on = plFlick(vS.w) * mix(.55, 1., uCharge) + uBurst;
        outgoingLight = mix(outgoingLight * .7, alb * (1.5 + 1.5 * nv * nv), min(on, 1.));
      } else if (fx == 15.) {
        float w = fract(vT.x * .12 - uTime * .9 + vS.w);
        float k = smoothstep(0., .08, w) * (1. - smoothstep(.08, .6, w));
        outgoingLight = mix(outgoingLight * .35, alb * (.5 + k * 2.2 + uBurst), min(chg, 1.)) + alb * .04;
      } else if (fx == 17.) {
        float fl = .55 + .45 * plFlick(vS.w) * (.6 + .4 * sin(uTime * 2. + vS.w * 9.));
        float g = clamp(alb.r, 0., 2.5);
        vec3 dark = vec3(.018, .018, .03) * (.6 + .6 * nz.r);
        outgoingLight = dark + vec3(1., .66, .16) * (.04 + .6 * min(chg, 1.6) * fl) * (.45 + .8 * nz.g) * g * vS.w;
      } else if (fx == 19.) {
        vec2 q = vT;
        float y = .5 + .22 * sin(q.x * 14. + uTime * 5.) * sin(q.x * 3. + uTime) * (.3 + .7 * min(chg, 1.5));
        float ln = 1. - smoothstep(.01, .05, abs(q.y - y));
        vec2 gr = abs(fract(q * vec2(8., 5.)) - .5);
        float grid = step(.46, max(gr.x, gr.y)) * .12;
        float scan = .85 + .15 * sin(q.y * 120. + uTime * 8.);
        float on = mix(.45, 1., uCharge) * (.75 + .25 * plFlick(.37));
        outgoingLight = alb * (.12 + grid + ln * 2.2) * scan * on;
      } else if (fx == 20.) {
        float fr = pow(1. - nv, 2.);
        vec3 R = reflect(-Vw, Nw);
        float rip = texture2D(uNoise, vHdW.xz * .6 + uTime * .03).r;
        outgoingLight = mix(alb * .6, hdSky(normalize(R + vec3(rip - .5, 0., 0.) * .2)) * .8, .35 + fr * .55);
      }
      // light thrown by the charged dais and the central coil
      if (fx < 13. || fx == 16. || fx == 18. || fx >= 20.) {
        vec3 d1 = uDais.xyz + vec3(0., 3.5, 0.) - vHdW; float l1 = length(d1);
        float a1 = 1. - smoothstep(0., 20. + uBurst * 14., l1);
        vec3 d2 = uCoil.xyz - vHdW; float l2 = length(d2);
        float a2 = 1. - smoothstep(0., uCoil.w, l2);
        float tw = .8 + .2 * hdHash(vec2(floor(uTime * 12.), 3.));
        vec3 L = vec3(1., .72, .22) * a1 * a1 * clamp(dot(Nw, d1 / l1) * .6 + .5, 0., 1.) * (.75 + uBurst * .8)
               + vec3(.55, .75, 1.) * a2 * a2 * clamp(dot(Nw, d2 / l2) * .6 + .5, 0., 1.) * .7;
        outgoingLight += (diffuseColor.rgb + .03) * L * tw * min(chg, 1.6);
      }
      ${x.outc || ''}
    `,
  });
}

/** Chain-link fencing: one alpha-tested sheet per panel, uv in metres, aS.w = tear amount. */
export function fenceMat() {
  return toon({
    vertexColors: true, key: 'lav-plant-fence', side: THREE.DoubleSide, soft: 0.3, amb: 1.3,
    vhead: 'attribute vec4 aS; varying vec4 vS; varying vec2 vT;', vert: 'vS = aS; vT = uv;',
    fhead: 'varying vec4 vS; varying vec2 vT;',
    frag: /* glsl */`
      vec2 g = vec2(vT.x + vT.y, vT.x - vT.y) * 3.2;
      vec2 f = abs(fract(g) - .5);
      float d = .5 - max(f.x, f.y);
      float aa = fwidth(g.x);
      float w = .07 + aa * .35;
      if (d > w) discard;
      if (aa > .5 && hdIGN(gl_FragCoord.xy) > .3) discard;
      float n = texture2D(uNoise, vT * .21 + vS.w * 3.7).r;
      if (n < vS.w) discard;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.35, .17, .08), smoothstep(.6, .8, texture2D(uNoise, vT * .4).g));
    `,
  });
}

export function signMat(map) {
  return toon({ map, key: 'lav-plant-sign', soft: 0.2, amb: 1.25, vertexColors: true, outc: 'outgoingLight = max(outgoingLight, diffuseColor.rgb * .6);' });
}

export { FLICKER, shader };
