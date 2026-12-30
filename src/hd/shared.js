import * as THREE from 'three';
import { bootQuality } from './gfx/presets.js';
import { rng, noise } from '../core.js';
import { MOBILE, MOBILE_GFX } from '../mobile/device.js';

// Shared contract for the upgraded graphics. Every module under src/hd builds on this.

const params = new URLSearchParams(typeof location === 'undefined' ? '' : location.search);
const LEVELS = { low: 0.4, medium: 0.7, high: 1, ultra: 1.4 };
const level = params.has('low') ? 'low' : LEVELS[params.get('q')] ? params.get('q') : MOBILE ? MOBILE_GFX.quality : 'high';
// k scales counts and distances: 0.4 low, 0.7 medium, 1 high, 1.4 ultra.
export const QUALITY = bootQuality(params, { level, k: LEVELS[level], low: level === 'low' }); // `level` is the device default; see gfx/presets.js

export const ctx = { renderer: null };

// ---------- art direction ----------
// Late-afternoon summer. Sun sits to the east-southeast, about 32 degrees up, so the default
// north-facing view is side lit. Colors below are sRGB hex unless noted.
export const LOOK = {
  sunDir: new THREE.Vector3(0.72, 0.56, 0.41).normalize(),
  sunColor: 0xfff0d8,
  sunPower: 2.7, // THREE light intensity; a fully lit surface ends near albedo * 1.15
  skyZenith: 0x1f6fd6,
  skyHorizon: 0xbfe4f7,
  fog: 0xa9d3ee,
  fogDensity: 0.0016,
  grass: 0x5f9a3a,
  grassLight: 0x9cc24a,
  grassDark: 0x2f6a3c,
  dirt: 0xc9a878,
  sand: 0xe6d2a4,
  rock: 0x9a948c,
  waterShallow: 0x49d0c8,
  waterDeep: 0x1470b8,
};
// Linear multipliers applied directly to albedo.
const lin = (r, g, b) => new THREE.Color().setRGB(r, g, b);

// ---------- tileable noise ----------
// R: fbm, G: independent fbm, B: cellular (1 at cell centers), A: fine fbm. All tile seamlessly.
function makeNoise() {
  const N = 256, data = new Uint8Array(N * N * 4), R = rng(91);
  const f = (u, v, p, o, s) => { let a = 0.5, t = 0, n = 0; for (let i = 0; i < o; i++) { t += a * noise(u * p + s * p, v * p + s * p * 3, p); n += a; a *= 0.5; p *= 2; } return t / n; };
  const C = 8, pts = Array.from({ length: C * C }, () => [R(), R()]);
  const st = (v) => Math.max(0, Math.min(1, (v - 0.5) * 1.9 + 0.5));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, i = (y * N + x) * 4;
    const cx = Math.floor(u * C), cy = Math.floor(v * C); let d = 9;
    for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) { const gx = cx + k, gy = cy + j, p = pts[((gy + C) % C) * C + ((gx + C) % C)]; d = Math.min(d, Math.hypot(gx + p[0] - u * C, gy + p[1] - v * C)); }
    data[i] = st(f(u, v, 4, 5, 0)) * 255; data[i + 1] = st(f(v, u, 4, 5, 0.37)) * 255;
    data[i + 2] = Math.max(0, 1 - d) * 255; data[i + 3] = st(f(u, v, 16, 3, 0.61)) * 255;
  }
  const t = new THREE.DataTexture(data, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

// ---------- global uniforms ----------
export const U = {
  uTime: { value: 0 },
  uNoise: { value: makeNoise() },
  uSunDir: { value: LOOK.sunDir.clone() },
  uSunCol: { value: new THREE.Color(LOOK.sunColor).multiplyScalar(LOOK.sunPower / Math.PI) }, // linear, already / PI
  uAmbSky: { value: lin(0.40, 0.47, 0.64) },
  uAmbGround: { value: lin(0.34, 0.33, 0.32) },
  uSkyZenith: { value: new THREE.Color(LOOK.skyZenith) },
  uSkyHorizon: { value: new THREE.Color(LOOK.skyHorizon) },
  uFogCol: { value: new THREE.Color(LOOK.fog) },
  uFogDensity: { value: LOOK.fogDensity },
  uWind: { value: new THREE.Vector3(0.8, 0.6, 1) }, // xz direction in xy, strength in z
  uDim: { value: 0 }, // 0..1 darkens the world (not characters) during big attacks
  uCloudShadow: { value: 0.35 },
  uCharFill: { value: new THREE.Color(0, 0, 0) }, // extra ambient on characters so they read in dark scenes
  // Up to 4 actors that push grass aside: xyz position, w radius (0 = unused).
  uPushers: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 0)) },
  // Expanding shockwave that flattens grass: xyz center, w current radius (0 = off).
  uWave: { value: new THREE.Vector4(0, 0, 0, 0) },
  // Foliage between camera and this point dissolves: xyz target, w = 1 when active.
  uCut: { value: new THREE.Vector4(0, 0, 0, 0) },
};
export const setPusher = (i, x, y, z, r) => U.uPushers.value[i].set(x, y, z, r);

// ---------- post-processing controls ----------
// Gameplay and VFX write here; post.js reads and decays the impulse values each frame.
export const POST = {
  focus: 0, // depth-of-field focus distance in meters, 0 disables DOF
  aperture: 0, // 0..1 blur strength
  exposure: 1,
  // impulses: set to a peak value, post.js decays them back to 0
  aberration: 0, // 0..1
  radialBlur: 0, // 0..1
  impact: 0, // 0..1 brief high-contrast impact frame
  flash: 0, // 0..1
  flashColor: new THREE.Color(1, 1, 1),
  wet: 0, // 0..1 water droplets on the lens
  // sustained
  tint: new THREE.Color(1, 1, 1),
  vignette: 0.25,
  center: new THREE.Vector2(0.5, 0.5), // uv center for radial blur and shockwave
  shock: { t: 1, strength: 0 }, // screen-space refraction ring
  shockwave(strength = 1, x = 0.5, y = 0.5) { this.shock.t = 0; this.shock.strength = strength; this.center.set(x, y); },
  reset() { Object.assign(this, { focus: 0, aperture: 0, exposure: 1, aberration: 0, radialBlur: 0, impact: 0, flash: 0, wet: 0, vignette: 0.25 }); this.tint.set(1, 1, 1); this.center.set(0.5, 0.5); this.shock.t = 1; this.shock.strength = 0; U.uDim.value = 0; U.uWave.value.w = 0; },
};

// ---------- GLSL ----------
export const GLSL = /* glsl */`
#ifndef HD_GLSL
#define HD_GLSL
uniform float uTime; uniform sampler2D uNoise; uniform vec3 uSunDir; uniform vec3 uSunCol;
uniform vec3 uAmbSky; uniform vec3 uAmbGround; uniform vec3 uSkyZenith; uniform vec3 uSkyHorizon;
uniform vec3 uFogCol; uniform float uFogDensity; uniform vec3 uWind; uniform float uDim; uniform float uCloudShadow; uniform vec3 uCharFill;
uniform vec4 uPushers[4]; uniform vec4 uWave; uniform vec4 uCut;
float hdHash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float hdIGN(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
// Gust strength 0..1 travelling across the ground. Shared so grass, trees and cloth agree.
float hdGust(vec2 xz){ vec2 d = uWind.xy; float a = textureLod(uNoise, (xz - d*uTime*7.)/90., 0.).r; float b = textureLod(uNoise, (xz - d*uTime*11.)/31., 0.).g; return clamp(smoothstep(.35,.85,a*.75+b*.35)*uWind.z, 0., 1.5); }
float hdCloud(vec2 xz){ float c = textureLod(uNoise, (xz + uWind.xy*uTime*3.)/420., 0.).g; return 1. - uCloudShadow*smoothstep(.5,.75,c); }
vec3 hdAmbient(vec3 n){ return mix(uAmbGround, uAmbSky, n.y*.5+.5); }
vec3 hdSky(vec3 d){ float h = max(d.y,0.); vec3 c = mix(uSkyHorizon, uSkyZenith, pow(h,.45)); float s = max(dot(d,uSunDir),0.); return c + uSunCol*(pow(s,8.)*.18 + pow(s,64.)*.3); }
vec3 hdFog(vec3 c, vec3 w){ vec3 v = w-cameraPosition; float d = length(v); float f = 1.-exp(-d*uFogDensity*1.1); f *= mix(1., .55, smoothstep(0.,260.,w.y)); float s = pow(max(dot(v/max(d,1e-3),uSunDir),0.),6.); return mix(c, uFogCol + uSunCol*s*.25, f); }
vec3 hdDim(vec3 c){ return mix(c, c*vec3(.28,.34,.5), uDim); }
#endif
`;

// ---------- stylized material ----------
const LIGHTS = /* glsl */`
varying vec3 vViewPosition;
struct LambertMaterial { vec3 diffuseColor; float specularStrength; };
uniform vec4 uHdA; // x: ramp center, y: ramp softness, z: rim, w: translucency
uniform vec4 uHdB; // x: specular, y: gloss power, z: character flag, w: ambient scale
uniform vec3 uHdShade;
float hdShadow = 1.; float hdKey = 0.; float hdLit = 0.;
void RE_Direct_HD( const in IncidentLight L, const in vec3 P, const in vec3 N, const in vec3 V, const in vec3 CN, const in LambertMaterial m, inout ReflectedLight o ) {
  float nl = dot(N, L.direction);
  vec3 irr = L.color * RECIPROCAL_PI;
  float ramp = smoothstep(uHdA.x - uHdA.y, uHdA.x + uHdA.y, nl);
  float soft = clamp(nl*.6+.4, 0., 1.);
  float lit = ramp * mix(.72, 1., soft) * hdShadow;
  vec3 alb = m.diffuseColor;
  // warm, saturated band along the terminator
  float band = (1.-abs(ramp*2.-1.)) * hdShadow;
  o.directDiffuse += alb * irr * lit + alb*alb*irr*band*.25;
  if (hdKey > .5) hdLit = max(hdLit, lit);
  if (uHdB.x > 0.) { vec3 H = normalize(L.direction+V); float s = pow(max(dot(N,H),0.), uHdB.y); o.directDiffuse += irr * smoothstep(.35,.6,s) * uHdB.x * hdShadow * step(0.,nl); }
  if (uHdA.w > 0.) { float t = pow(max(dot(V,-L.direction),0.),3.) ; o.directDiffuse += alb * irr * uHdA.w * (t*1.4 + .15*max(-nl,0.)) * mix(.25,1.,hdShadow); }
  if (uHdA.z > 0. && hdKey > .5) { float fr = 1.-max(dot(N,V),0.); float r = smoothstep(.55,.75,fr) * smoothstep(-.3,.5,nl); o.directDiffuse += (alb*.6+.4) * irr * r * uHdA.z * mix(.3,1.,hdShadow); }
}
void RE_IndirectDiffuse_HD( const in vec3 irradiance, const in vec3 P, const in vec3 N, const in vec3 V, const in vec3 CN, const in LambertMaterial m, inout ReflectedLight o ) {
  #if NUM_SUN_LIGHTS > 0
    vec3 wn = transformDirectionByInverseViewMatrix(N, viewMatrix);
    vec3 amb = hdAmbient(wn);
    vec3 alb = m.diffuseColor;
    o.indirectDiffuse += mix(alb, alb*alb*1.6, .25*(1.-hdLit)) * amb * uHdShade * uHdB.w;
    if (uHdB.z > .5) o.indirectDiffuse += alb * uCharFill * (.75 + .25*wn.y);
  #else
    o.indirectDiffuse += m.diffuseColor * irradiance * RECIPROCAL_PI;
  #endif
}
#define RE_Direct RE_Direct_HD
#define RE_IndirectDiffuse RE_IndirectDiffuse_HD
`;
const LIGHT_LOOP = THREE.ShaderChunk.lights_fragment_begin
  .replace(/directLight\.color \*= \( directLight\.visible && receiveShadow \) \? (getSunShadow\([^;]*\)) : 1\.0;/, 'hdShadow = ( directLight.visible && receiveShadow ) ? $1 : 1.0;')
  .replace(/directLight\.color \*= \( directLight\.visible && receiveShadow \) \? (getShadow\( directionalShadowMap[^;]*\)) : 1\.0;/, 'hdShadow = ( directLight.visible && receiveShadow ) ? $1 : 1.0;')
  .replace('getSunLightInfo( sunLight, directLight );', 'getSunLightInfo( sunLight, directLight ); hdKey = 1.; hdShadow = 1.;')
  .replace(/(sunLightShadow = sunLightShadows\[ i \];[\s\S]*?#endif)/, '$1\n if (uHdB.z < .5) hdShadow *= hdCloud(vHdW.xz);')
  .replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); hdKey = 1.; hdShadow = 1.;');

/**
 * The shared stylized surface. Works with skinning, instancing, vertex colors and shadow maps.
 * opts (all optional):
 *   color, map, vertexColors, side, alphaTest, emissive, emissiveIntensity, transparent, opacity, fog
 *   ramp (default .05), soft (.12), rim (0), trans (0), spec (0), gloss (40), shade (0xffffff), amb (1)
 *   character: true exempts the surface from cloud shadows and battle dimming
 *   keepNormal: true keeps authored normals on back faces
 *   key: unique string required whenever GLSL hooks are given
 *   uniforms: extra { name: {value} }
 *   vhead / fhead: GLSL declarations
 *   vert: GLSL after skinning; may edit `transformed`
 *   vnorm: GLSL that may edit `objectNormal` before it is transformed
 *   frag: GLSL that may edit diffuseColor (after vertex colors)
 *   fnorm: GLSL that may edit view-space `normal`
 *   outc: GLSL that may edit `outgoingLight` before fog
 * Available in fragment hooks: vHdW (world pos), vHdL (object-space bind pos), hdLit, hdShadow.
 */
export function toon(o = {}) {
  const { ramp = 0.05, soft = 0.12, rim = 0, trans = 0, spec = 0, gloss = 40, shade = 0xffffff, amb = 1, character = false, keepNormal = false, key = '', uniforms = {}, vhead = '', fhead = '', vert = '', vnorm = '', frag = '', fnorm = '', outc = '', ...rest } = o;
  const m = new THREE.MeshLambertMaterial(rest);
  const own = { uHdA: { value: new THREE.Vector4(ramp, soft, rim, trans) }, uHdB: { value: new THREE.Vector4(spec, gloss, character ? 1 : 0, amb) }, uHdShade: { value: new THREE.Color(shade) }, ...uniforms };
  m.userData.u = own;
  const ck = 'hd|' + key + (keepNormal ? '|k' : '');
  m.customProgramCacheKey = () => ck;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, own);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${GLSL}\nvarying vec3 vHdW; varying vec3 vHdL;\n${vhead}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${vnorm}`)
      .replace('#include <project_vertex>', `vHdL = position;\n${vert}\n#include <project_vertex>\n{ vec4 hw = vec4(transformed,1.);\n#ifdef USE_INSTANCING\nhw = instanceMatrix*hw;\n#endif\nvHdW = (modelMatrix*hw).xyz; }`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${GLSL}\nvarying vec3 vHdW; varying vec3 vHdL;\n${fhead}`)
      .replace('#include <lights_lambert_pars_fragment>', LIGHTS)
      .replace('#include <lights_fragment_begin>', LIGHT_LOOP)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${frag}`)
      .replace('#include <normal_fragment_maps>', `${keepNormal ? 'normal = normalize(vNormal);' : ''}\n#include <normal_fragment_maps>\n${fnorm}`)
      .replace('#include <opaque_fragment>', `${outc}\n#if NUM_SUN_LIGHTS > 0\nif (uHdB.z < .5) outgoingLight = hdDim(outgoingLight);\n#endif\n#include <opaque_fragment>`);
    s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>', HD_FOG_FRAG);
    s.hdFog = HD_FOG_FRAG;
  };
  return m;
}

/** Raw shader material with the shared uniforms and GLSL prepended to both stages. */
export function shader({ uniforms = {}, vertexShader, fragmentShader, ...rest }) {
  return new THREE.ShaderMaterial({ uniforms: { ...U, ...uniforms }, vertexShader: GLSL + vertexShader, fragmentShader: GLSL + fragmentShader, ...rest });
}

// toon() fog follows the live per-scene uniforms.
const HD_FOG_FRAG = `#ifdef USE_FOG
  #ifdef FOG_EXP2
  float hdD = length(vHdFogV); float fogFactor = 1.-exp(-hdD*fogDensity*1.1);
  fogFactor *= mix(1., .55, smoothstep(0.,260.,cameraPosition.y+vHdFogV.y));
  float hdS = pow(max(dot(vHdFogV/max(hdD,1e-3), uSunDir),0.),6.);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor + uSunCol*hdS*.25, fogFactor);
  #else
  float fogFactor = smoothstep(fogNear, fogFar, vFogDepth);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogFactor);
  #endif
#endif`;

// Give every fogged material the same aerial perspective as hdFog().
export function installFog() {
  const d = LOOK.sunDir, c = U.uSunCol.value, f = (v) => v.toFixed(4);
  THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\nvarying float vFogDepth; varying vec3 vHdFogV;\n#endif';
  THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\nvFogDepth = -mvPosition.z; vHdFogV = (vec4(mvPosition.xyz,0.)*viewMatrix).xyz;\n#endif';
  THREE.ShaderChunk.fog_pars_fragment = THREE.ShaderChunk.fog_pars_fragment.replace('varying float vFogDepth;', 'varying float vFogDepth; varying vec3 vHdFogV;');
  THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
  #ifdef FOG_EXP2
  float hdD = length(vHdFogV); float fogFactor = 1.-exp(-hdD*fogDensity*1.1);
  fogFactor *= mix(1., .55, smoothstep(0.,260.,cameraPosition.y+vHdFogV.y));
  float hdS = pow(max(dot(vHdFogV/max(hdD,1e-3), vec3(${f(d.x)},${f(d.y)},${f(d.z)})),0.),6.);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor + vec3(${f(c.r)},${f(c.g)},${f(c.b)})*hdS*.25, fogFactor);
  #else
  float fogFactor = smoothstep(fogNear, fogFar, vFogDepth);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogFactor);
  #endif
#endif`;
}
