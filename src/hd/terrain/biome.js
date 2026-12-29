import * as THREE from 'three';

// Biome-aware ground shared by terrain and grass. Only compiled for fields that carry F.C,
// so fields without biome data keep their original shaders untouched.

const glc = (hex, k = 1) => { const c = new THREE.Color(hex); return `vec3(${(c.r * k).toFixed(4)},${(c.g * k).toFixed(4)},${(c.b * k).toFixed(4)})`; };

export const MAX_PLAZAS = 8;

/** Round paved regions, which get concentric paving. Returns [x, z, r] triples. */
export function findPlazas(F) {
  const { nx, nz, C, step } = F, n = nx * nz, seen = new Uint8Array(n), stack = [], out = [];
  for (let k0 = 0; k0 < n; k0++) {
    if (seen[k0] || C[k0 * 4 + 3] < 128) continue;
    let cnt = 0, i0 = nx, i1 = 0, j0 = nz, j1 = 0, sx = 0, sz = 0, sxx = 0, szz = 0;
    seen[k0] = 1; stack.push(k0);
    while (stack.length) {
      const k = stack.pop(), i = k % nx, j = (k / nx) | 0; cnt++; sx += i; sz += j; sxx += i * i; szz += j * j;
      if (i < i0) i0 = i; if (i > i1) i1 = i; if (j < j0) j0 = j; if (j > j1) j1 = j;
      for (let q = 0; q < 4; q++) {
        const m = q === 0 ? (i > 0 ? k - 1 : -1) : q === 1 ? (i < nx - 1 ? k + 1 : -1) : q === 2 ? k - nx : k + nx;
        if (m >= 0 && m < n && !seen[m] && C[m * 4 + 3] >= 128) { seen[m] = 1; stack.push(m); }
      }
    }
    // a disc of area A has variance A / (4 pi) on each axis
    const cx = sx / cnt, cz = sz / cnt, vx = sxx / cnt - cx * cx, vz = szz / cnt - cz * cz, want = cnt / (4 * Math.PI), r = Math.sqrt(cnt / Math.PI) * step;
    const inside = i0 > 0 && j0 > 0 && i1 < nx - 1 && j1 < nz - 1;
    if (inside && Math.abs(vx / want - 1) < 0.03 && Math.abs(vz / want - 1) < 0.03 && r > 2.5 && r < 40)
      out.push([F.x0 + cx * step, F.z0 + cz * step, r]);
  }
  return out.sort((a, b) => b[2] - a[2]).slice(0, MAX_PLAZAS);
}

export function plazaUniform(list) {
  return { value: Array.from({ length: MAX_PLAZAS }, (_, i) => (list[i] ? new THREE.Vector3(...list[i]) : new THREE.Vector3(0, 0, 0))) };
}

const HEAD = /* glsl */`
vec4 gBio = vec4(0.); // forest, autumn, rocky, pave at the point being shaded
float gPatch = .5;
const vec3 BF_DEEP = ${glc(0x1f4a3a)};
const vec3 BF_MID = ${glc(0x2f6a48)};
const vec3 BF_SUN = ${glc(0x4f8a4a)};
const vec3 BF_TIP = ${glc(0x6fae6a)};
const vec3 BF_TALL = ${glc(0x143c2c)};
const vec3 BF_TALL_MID = ${glc(0x257048)};
const vec3 BF_TALL_TIP = ${glc(0x6cb86a)};
const vec3 BA_DEEP = ${glc(0x8a7a3a)};
const vec3 BA_MID = ${glc(0xb39a48)};
const vec3 BA_SUN = ${glc(0xcdb45e)};
const vec3 BA_TIP = ${glc(0xe6cc7c)};
const vec3 BA_TALL = ${glc(0x5e3a24)};
const vec3 BA_TALL_MID = ${glc(0xa85a2e)};
const vec3 BA_TALL_TIP = ${glc(0xe0a050)};
const vec3 BR_DEEP = ${glc(0x4e6e44)};
const vec3 BR_MID = ${glc(0x6e8a50)};
const vec3 BR_SUN = ${glc(0x93a05c)};
const vec3 BR_TIP = ${glc(0xb0b874)};
const vec3 BR_TALL = ${glc(0x2c4a36)};
const vec3 BR_TALL_MID = ${glc(0x4c7a4c)};
const vec3 BR_TALL_TIP = ${glc(0xa4b86a)};

// Sets gBio for the following ground* calls.
void groundBiome(vec2 xz){
  vec4 b = fieldC(xz);
  gBio = b;
  if (b.x + b.y + b.z <= 0.) return;
  float n = textureLod(uNoise, xz/37. + vec2(.41,.17), 0.).g - .5;
  float m = textureLod(uNoise, mat2(.6,.8,-.8,.6)*xz/11., 0.).r - .5;
  gPatch = textureLod(uNoise, mat2(.8,-.6,.6,.8)*xz/27. + .3, 0.).r*.5 + textureLod(uNoise, xz/71. + .6, 0.).g*.3 + textureLod(uNoise, xz/9., 0.).a*.2;
  // break up the broad transitions
  vec3 e = b.xyz + (n*.7 + m*.35)*smoothstep(0.,.25,b.xyz)*smoothstep(1.,.75,b.xyz);
  gBio.xyz = smoothstep(.1,.9,e);
  gBio.z *= 1. - .55*gBio.y; // autumn hills keep most of their grass
}
// How much of the ground is open floor (moss and litter, or gravel) rather than turf. 0..1.
float groundOpen(){
  float f = gBio.x*smoothstep(.4,.52,gPatch);
  float r = gBio.z*smoothstep(.74-.22*gBio.z, .79-.22*gBio.z, gPatch);
  float a = gBio.y*smoothstep(.66,.74,gPatch)*.8;
  return max(max(f, r), a);
}
// Light filtering through an overhead canopy in the forest. 1 = open.
float groundDapple(vec3 p){
  if (gBio.x <= 0.) return 1.;
  vec2 q = p.xz - uSunDir.xz*(p.y/max(uSunDir.y,.3));
  q += vec2(sin(uTime*.7), cos(uTime*.55))*.12;
  float a = textureLod(uNoise, q/38., 0.).r, b = textureLod(uNoise, q/13.+.5, 0.).g;
  float open = smoothstep(.5,.62,a*.7+b*.3);
  return mix(1., mix(.3, 1.15, open), gBio.x);
}
vec3 groundTallMid(){
  vec3 c = mix(G_TALL_MID, BR_TALL_MID, gBio.z);
  c = mix(c, BF_TALL_MID, gBio.x);
  return mix(c, BA_TALL_MID, gBio.y);
}
vec3 groundTallTip(){
  vec3 c = mix(G_TALL_TIP, BR_TALL_TIP, gBio.z);
  c = mix(c, BF_TALL_TIP, gBio.x);
  return mix(c, BA_TALL_TIP, gBio.y);
}
vec3 groundTall(){
  vec3 c = mix(G_TALL, BR_TALL, gBio.z);
  c = mix(c, BF_TALL, gBio.x);
  return mix(c, BA_TALL, gBio.y);
}
vec3 bioRamp(vec3 a, vec3 b, vec3 c, float v){ return mix(mix(a,b,smoothstep(0.,.55,v)), c, smoothstep(.55,1.,v)*.8); }
`;

const COLOR = /* glsl */`
vec3 groundColor(vec2 xz, float tall){
  vec2 v = groundVar(xz);
  vec3 c = mix(G_DEEP, G_MID, smoothstep(0.,.55,v.x));
  c = mix(c, G_SUN, smoothstep(.55,1.,v.x)*.7);
  c = mix(c, G_COOL*(.75+.6*v.x), v.y*.45);
  vec3 tc = G_TALL;
  if (gBio.x + gBio.y + gBio.z > 0.) {
    c = mix(c, bioRamp(BR_DEEP, BR_MID, BR_SUN, v.x), gBio.z);
    c = mix(c, bioRamp(BF_DEEP, BF_MID, BF_SUN, v.x)*mix(vec3(1.), vec3(.85,1.,1.15), v.y*.6), gBio.x);
    vec3 au = bioRamp(BA_DEEP, BA_MID, BA_SUN, v.x);
    au = mix(au, au*vec3(1.08,.86,.8), smoothstep(.4,.9,v.y)*.6);
    au = mix(au, ${glc(0x86963e)}*(.75+.5*v.x), smoothstep(.55,.1,v.y)*.7);
    c = mix(c, au, gBio.y);
    tc = groundTall();
  }
  return mix(c, tc*(.85+.3*v.x), smoothstep(.15,.7,tall));
}
vec3 groundColor(vec2 xz){ return groundColor(xz, fieldB(xz).g); }
vec3 groundTip(vec3 base){
  vec3 t = mix(mix(mix(G_TIP, BR_TIP, gBio.z), BF_TIP, gBio.x), BA_TIP, gBio.y);
  return mix(base*vec3(1.3,1.25,1.), t, .3);
}
vec3 groundCanopy(vec3 base, float tall){ return mix(mix(base, groundTip(base), .5), mix(groundTall(), groundTallMid(), .75), smoothstep(.15,.7,tall)); }
`;

/** Rewrites the shared ground GLSL into its biome-aware form. */
export function biomeGround(src) {
  const a = src.indexOf('// The canonical meadow albedo'), b = src.indexOf('// Signed surface coverage');
  return src.slice(0, a) + HEAD + COLOR + '\n' + src.slice(b);
}
