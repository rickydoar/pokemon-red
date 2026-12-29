import * as THREE from 'three';
import { toon } from '../shared.js';

/**
 * A toon() material whose output is fully authored in `outc`, keeping the cascaded sun shadow
 * (hdShadow), scene fog and battle dimming. With `premult`, outc writes premultiplied color in
 * outgoingLight and coverage in diffuseColor.a. `wExtra` collects light from point lights.
 */
export function waterMaterial({ premult = false, fhead = '', outc = '', ...o }) {
  const m = toon({
    color: 0xffffff, ramp: -0.6, soft: 0.3, ...o,
    fhead: `vec3 wExtra = vec3(0.);\n${fhead}`,
    outc: `{ ${outc} }`,
  });
  const base = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    base(s, r);
    // keep only the sun's shadow term; gather local lights separately
    s.fragmentShader = s.fragmentShader
      .replace('void RE_Direct_HD( const in IncidentLight L, const in vec3 P, const in vec3 N, const in vec3 V, const in vec3 CN, const in LambertMaterial m, inout ReflectedLight o ) {',
        'void RE_Direct_HD( const in IncidentLight L, const in vec3 P, const in vec3 N, const in vec3 V, const in vec3 CN, const in LambertMaterial m, inout ReflectedLight o ) {\n if (hdKey < .5) { wExtra += L.color * RECIPROCAL_PI * (.35 + .65*max(dot(N,L.direction),0.)); return; }')
      .replace(/getPointLightInfo\( pointLight, geometryPosition, directLight \);/g, '$& hdKey = 0.;')
      .replace(/getSpotLightInfo\( spotLight, geometryPosition, directLight \);/g, '$& hdKey = 0.;');
    let tail = '\n#if NUM_SUN_LIGHTS == 0\noutgoingLight = hdDim(outgoingLight);\n#endif\n#include <opaque_fragment>';
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', tail);
    if (premult) {
      s.fragmentShader = s.fragmentShader
        .replace('#include <opaque_fragment>', 'gl_FragColor = vec4(outgoingLight, diffuseColor.a);')
        .replace('#include <fog_fragment>', `#ifdef USE_FOG
        { vec3 wC = gl_FragColor.rgb; float wA = gl_FragColor.a;
          gl_FragColor.rgb = vec3(0.);
          {
#include <fog_fragment>
}
          vec3 wF0 = gl_FragColor.rgb; gl_FragColor.rgb = vec3(1.);
          {
#include <fog_fragment>
}
          gl_FragColor.rgb = wC * (gl_FragColor.rgb - wF0) + wF0 * wA; }
        #endif`);
    }
  };
  if (premult) {
    m.transparent = true;
    m.blending = THREE.CustomBlending;
    m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor;
    m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor;
  }
  return m;
}

export const col = (hex) => new THREE.Color(hex);
