import * as THREE from 'three';
import { toon } from '../../shared.js';
import { surfaceArray } from '../../town/tex.js';
import { WATER_Y } from './layout.js';

// Surface effects understood by the architecture material (stored in the Kit's fx channel).
export const M = { matte: 0, gold: 1, glow: 3, lacquer: 7, tile: 8 };

export const C = {
  ivory: 0xeee2c8, stone: 0xdccdb0, stoneDark: 0xb9a88e,
  red: 0xc8402c, redDark: 0x8e2c28, gold: 0xf2b23a,
  roof: 0x2c6488, roofRib: 0x3f82a4, wood: 0x8a5236, deck: 0xc89a68, ink: 0x3a2c34, glow: 0xffb85c,
  cream: 0xf8ecd2,
};

let arch;
function archMat() {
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

export function solid(kit) {
  const m = new THREE.Mesh(kit.geometry(), archMat());
  m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false;
  return m;
}
