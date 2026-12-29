import * as THREE from 'three';
import { LOOK } from '../shared.js';
import { makeEnv } from '../light.js';

// Shared atmosphere so sky, clouds and distant land agree at the horizon.
export const ATMOS_GLSL = /* glsl */`
uniform vec3 uHazeCol; uniform float uMist;
// Response to a changed environment. All neutral under the default look.
uniform vec3 uSkyLit; uniform vec3 uSkyShade; uniform vec4 uSkyK; // x warmth, y amount, z glow, w autumn foliage
uniform vec3 uSkyMid;
// Color of fully fogged geometry in direction d (matches hdFog at infinite distance).
vec3 skyHaze(vec3 d){ float s = pow(max(dot(d,uSunDir),0.),6.); return uHazeCol + uSunCol*s*.25; }
vec3 skyBase(vec3 d){
  float h = max(d.y,0.);
  float s = max(dot(d,uSunDir),0.);
  // richer mid sky than hdSky with the same endpoints
  float g = pow(h,.40);
  vec3 mid = mix(uSkyHorizon, uSkyZenith, .62)*vec3(.72,1.0,1.1);
  if (uSkyK.y > 0.) {
    // warm horizons hold their color higher and pass through a soft rose band
    g = mix(g, pow(h,.55), uSkyK.x);
    mid = mix(mid, uSkyMid, uSkyK.y);
  }
  vec3 c = mix(uSkyHorizon, uSkyZenith, g);
  c = mix(c, mid, .5*sin(clamp(g,0.,1.)*3.14159));
  c += uSunCol*(pow(s,8.)*.16 + pow(s,64.)*.28 + pow(s,400.)*.5);
  if (uSkyK.z > 0.) {
    float az = max(dot(normalize(d.xz+1e-5), normalize(uSunDir.xz+1e-5))*.5+.5, 0.);
    c += uSunCol*uSkyK.z*(pow(s,3.)*.22 + az*az*az*(1.-smoothstep(0.,.45,h))*.3);
  }
  // settle into the fog color right at the horizon
  float hz = 1.-smoothstep(0., .07 + uMist*.5, h);
  c = mix(c, skyHaze(d), max(hz*hz*.85, uMist*(1.-smoothstep(0.,.9,h))*.8));
  return c;
}
`;

export function makeAtmos() {
  return {
    uHazeCol: { value: new THREE.Color(LOOK.fog) }, uMist: { value: 0 },
    uSkyLit: { value: new THREE.Color(1, 1, 1) }, uSkyShade: { value: new THREE.Color(1, 1, 1) },
    uSkyK: { value: new THREE.Vector4() }, uSkyMid: { value: new THREE.Color() },
  };
}

let DEF;
const lum = (c) => c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;
const diff = (a, b) => Math.abs(a.r - b.r) + Math.abs(a.g - b.g) + Math.abs(a.b - b.b);
const sat = (v) => Math.min(1, Math.max(0, v));
const ratio = (out, a, b, k) => out.setRGB(1 + (a.r / Math.max(b.r, 1e-3) - 1) * k, 1 + (a.g / Math.max(b.g, 1e-3) - 1) * k, 1 + (a.b / Math.max(b.b, 1e-3) - 1) * k);
const t1 = new THREE.Color(), t2 = new THREE.Color(), t3 = new THREE.Color();

/** Derives cloud, sky and horizon tints from an environment. */
export function syncAtmos(A, e) {
  DEF ||= makeEnv();
  const K = A.uSkyK.value, lit = A.uSkyLit.value, shade = A.uSkyShade.value;
  const change = diff(e.sunColor, DEF.sunColor) + diff(e.zenith, DEF.zenith) + diff(e.horizon, DEF.horizon) + diff(e.ambSky, DEF.ambSky) + Math.abs(e.sunPower - DEF.sunPower) * 0.2;
  const autumn = e.autumn || 0;
  if (change < 1e-4 && !autumn) { lit.setRGB(1, 1, 1); shade.setRGB(1, 1, 1); K.set(0, 0, 0, 0); return; }
  // warmth: how much redder than blue the horizon and the sun have become
  const warmOf = (c) => (c.r - c.b) / Math.max(c.r + c.b, 1e-3);
  const warm = sat((warmOf(e.horizon) - warmOf(DEF.horizon)) * 1.6) * 0.7 + sat((warmOf(e.sunColor) - warmOf(DEF.sunColor)) * 3) * 0.3;
  K.set(sat(warm * 1.3), sat(change * 2.5), sat(warm * 1.4), autumn);
  // lit side follows the sun's hue fully and its power partly
  const pw = Math.pow(Math.max(e.sunPower, 0.05) / DEF.sunPower, 0.6);
  ratio(lit, e.sunColor, DEF.sunColor, 1.25).multiplyScalar(pw);
  lit.r = Math.max(lit.r, 0); lit.g = Math.max(lit.g, 0); lit.b = Math.max(lit.b, 0);
  // shaded side follows ambient and sky
  t1.copy(e.ambSky).lerp(e.zenith, 0.3); t2.copy(DEF.ambSky).lerp(DEF.zenith, 0.3);
  ratio(shade, t1, t2, 0.8);
  shade.lerp(t3.setRGB(shade.r * 1.2, shade.g * 1.0, shade.b * 0.92), K.x);
  // mid sky: keep the cool bias for blue skies, go through a luminous rose-peach for warm ones
  const mid = A.uSkyMid.value.copy(e.horizon).lerp(e.zenith, 0.62);
  mid.setRGB(mid.r * 0.72, mid.g, mid.b * 1.1);
  t3.copy(e.horizon).lerp(e.zenith, 0.4);
  const l = lum(t3); t3.setRGB(t3.r * 1.12 + l * 0.12, t3.g * 1.02 + l * 0.08, t3.b * 0.95);
  mid.lerp(t3, K.x);
}
