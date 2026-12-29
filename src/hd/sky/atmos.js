// Shared atmosphere so sky, clouds and distant land agree at the horizon.
export const ATMOS_GLSL = /* glsl */`
uniform vec3 uHazeCol; uniform float uMist;
// Color of fully fogged geometry in direction d (matches hdFog at infinite distance).
vec3 skyHaze(vec3 d){ float s = pow(max(dot(d,uSunDir),0.),6.); return uHazeCol + uSunCol*s*.25; }
vec3 skyBase(vec3 d){
  float h = max(d.y,0.);
  float s = max(dot(d,uSunDir),0.);
  // richer mid sky than hdSky with the same endpoints
  float g = pow(h,.40);
  vec3 mid = mix(uSkyHorizon, uSkyZenith, .62)*vec3(.72,1.0,1.1);
  vec3 c = mix(uSkyHorizon, uSkyZenith, g);
  c = mix(c, mid, .5*sin(clamp(g,0.,1.)*3.14159));
  c += uSunCol*(pow(s,8.)*.16 + pow(s,64.)*.28 + pow(s,400.)*.5);
  // settle into the fog color right at the horizon
  float hz = 1.-smoothstep(0., .07 + uMist*.5, h);
  c = mix(c, skyHaze(d), max(hz*hz*.85, uMist*(1.-smoothstep(0.,.9,h))*.8));
  return c;
}
`;
