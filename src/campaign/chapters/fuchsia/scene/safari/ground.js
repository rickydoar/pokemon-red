import * as THREE from 'three';
import { smooth } from '../../../../../core.js';
import { glc } from '../../../../../hd/terrain/ground.js';
import { eastK, westK, northK, groveK, shoreD, holeD } from './look.js';

// Recolors this area's terrain and grass for savanna: golden turf, red earth, lush marsh.
// Each replacement is optional, so a changed shared shader falls back to its own look.

const HEAD = /* glsl */`
uniform sampler2D uSav; // red earth, lush, high grass, grove
vec4 gSav = vec4(0.);
vec3 savRamp(vec3 a, vec3 b, vec3 c, float v){ return mix(mix(a,b,smoothstep(0.,.55,v)), c, smoothstep(.55,1.,v)*.85); }
void groundBiome(vec2 xz){
  vec4 s = textureLod(uSav, fieldUv(xz), 0.);
  float n = textureLod(uNoise, xz/37. + vec2(.41,.17), 0.).g - .5;
  float m = textureLod(uNoise, mat2(.6,.8,-.8,.6)*xz/11., 0.).r - .5;
  vec3 e = s.xyz + (n*.6 + m*.3)*smoothstep(0.,.25,s.xyz)*smoothstep(1.,.75,s.xyz);
  gSav = vec4(smoothstep(.1,.9,e), s.w);
  gBio = vec4(0.);
}
float groundOpen(){ return 0.; }
float groundDapple(vec3 p){
  if (gSav.w <= 0.) return 1.;
  vec2 q = p.xz - uSunDir.xz*(p.y/max(uSunDir.y,.3));
  float a = textureLod(uNoise, q/30., 0.).r, b = textureLod(uNoise, q/11.+.5, 0.).g;
  return mix(1., mix(.45, 1.2, smoothstep(.48,.62,a*.7+b*.3)), gSav.w);
}
// Encounter grass stays a deep, saturated green so it stands out from the golden turf.
vec3 savPick(vec3 gold, vec3 red, vec3 lush){ return mix(mix(gold, red, gSav.x), lush, gSav.y); }
vec3 groundTall(){ return savPick(${glc(0x1f4a2c)}, ${glc(0x24452c)}, ${glc(0x123c34)}); }
vec3 groundTallMid(){ return savPick(${glc(0x3f7a34)}, ${glc(0x4c7434)}, ${glc(0x1c6450)}); }
vec3 groundTallTip(){ return savPick(${glc(0x9cc04a)}, ${glc(0xa8b04c)}, ${glc(0x58b890)}); }
vec3 groundColor(vec2 xz, float tall){
  vec2 v = groundVar(xz);
  vec3 c = savRamp(${glc(0x9a7c34)}, ${glc(0xbf9a44)}, ${glc(0xd8b45a)}, v.x);
  c = mix(c, ${glc(0xa8a040)}*(.8+.4*v.x), smoothstep(.5,.05,v.y)*.45);
  c = mix(c, c*vec3(1.06,.9,.78), smoothstep(.5,1.,v.y)*.5);
  // northern high grass leans toward straw and bronze
  c = mix(c, savRamp(${glc(0x96743a)}, ${glc(0xbc9448)}, ${glc(0xd6b468)}, v.x), gSav.z*.7);
  c = mix(c, savRamp(${glc(0x8e6a34)}, ${glc(0xb48a44)}, ${glc(0xccaa58)}, v.x), gSav.x);
  vec3 lush = savRamp(${glc(0x2c5e3a)}, ${glc(0x4a803c)}, ${glc(0x74983f)}, v.x);
  lush = mix(lush, ${glc(0x36744c)}*(.75+.6*v.x), v.y*.5);
  lush = mix(lush, ${glc(0x7c8a40)}*(.75+.5*v.x), smoothstep(.45,.1,v.y)*.45);
  lush = mix(lush, savRamp(${glc(0x1f4a3a)}, ${glc(0x2f6a48)}, ${glc(0x4f8a4a)}, v.x), gSav.w);
  c = mix(c, lush, gSav.y);
  return mix(c, groundTall()*(.85+.3*v.x), smoothstep(.15,.7,tall));
}
vec3 groundColor(vec2 xz){ return groundColor(xz, fieldB(xz).g); }
vec3 groundTip(vec3 base){
  vec3 t = savPick(${glc(0xe8cc80)}, ${glc(0xd8b470)}, ${glc(0x8cb04a)});
  return mix(base*vec3(1.25,1.2,1.), t, .35);
}
vec3 groundCanopy(vec3 base, float tall){ return mix(mix(base, groundTip(base), .5), mix(groundTall(), groundTallMid(), .75), smoothstep(.15,.7,tall)); }
`;

const START = '// Sets gBio for the following ground* calls.', END = '// Signed surface coverage';

function swapGround(src) {
  const a = src.indexOf(START), b = src.indexOf(END);
  if (a < 0 || b < a) return null;
  return src.slice(0, a) + HEAD + '\n' + src.slice(b);
}
const before = (s, at, code) => (s.includes(at) ? s.replace(at, code + '\n' + at) : s);
const after = (s, at, code) => (s.includes(at) ? s.replace(at, at + '\n' + code) : s);

function patchTerrain(src) {
  let f = swapGround(src);
  if (!f) return src;
  f = before(f, 'col = mix(col, s, w.y);', `s = mix(s*vec3(.98,.9,.8), s*vec3(1.,.72,.55), gSav.x*.8);`);
  f = before(f, 'col = mix(col, d, w.x);', `{
      vec3 ochre = d*vec3(.92,.7,.56);
      vec3 red = d*vec3(.95,.66,.5);
      // dry cracks in the red earth
      float cr = textureLod(uNoise, xz/5., 0.).b;
      red *= 1. - .22*(1.-smoothstep(.02,.1,cr))*near*gSav.x;
      vec3 mud = mix(d, vec3(dot(d,vec3(.33))), .3)*vec3(.62,.52,.42);
      d = mix(mix(ochre, red, gSav.x), mud, gSav.y*.9);
    }`);
  f = before(f, 'float side = 1.-top;', `{
      vec3 rr = mix(${glc(0xa8482c)}, ${glc(0xd0703e)}, smoothstep(.1,.6,lh.y));
      rr = mix(rr, ${glc(0xe0a060)}, smoothstep(.6,.95,lh.z)*.7);
      rc = mix(rc*vec3(1.12,.98,.84), rr, gSav.x);
    }`);
  f = before(f, 'moss -= (1.-smoothstep(.3,1.5,above))*4.;', 'moss -= 8.*(1.-gSav.y);');
  f = before(f, 'col = mix(col, rc, w.z);', 'rc = mix(rc, mix(rc, vec3(dot(rc,vec3(.33))), .35)*vec3(1.25,1.12,1.0), top*gSav.x);');
  return f;
}

function patchGrass(src) {
  let v = swapGround(src);
  if (!v) return src;
  const tall = v.includes('tallK');
  v = before(v, 'h *= mix(.45, 1., grow) * sc;', tall
    ? 'h *= 1.08 + .22*gSav.z;'
    : 'h *= 1.1 + .6*gSav.z - .25*gSav.x - .1*gSav.y; wid *= 1.1; lean += .08*(1.-gSav.y);');
  if (!tall) v = after(v, 'tip = mix(tip, tip*vec3(1.12,1.05,.85), step(.85,h4.w)*.7);',
    `tip = mix(tip, tip*vec3(1.08,.86,.74), step(.72,aClump.w)*.6*(1.-gSav.y));
      tip = mix(tip, ${glc(0xeedcae)}, gSav.z*step(.7,h4.z)*.4);`);
  return v;
}

function hook(m, fn, uniforms, vert) {
  if (!m || m.userData.sav) return;
  m.userData.sav = true;
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.customProgramCacheKey = () => key.call(m) + '|safari';
  m.onBeforeCompile = (s, r) => {
    prev.call(m, s, r);
    Object.assign(s.uniforms, uniforms);
    if (vert) s.vertexShader = fn(s.vertexShader); else s.fragmentShader = fn(s.fragmentShader);
  };
  m.needsUpdate = true;
}

/** Bakes the range weights and hooks every terrain and grass material under `root`. */
export function paintGround(root, F, edge) {
  const st = 3, nx = Math.ceil(F.w / st) + 1, nz = Math.ceil(F.d / st) + 1, data = new Uint8Array(nx * nz * 4);
  const b8 = (v) => Math.round(Math.max(0, Math.min(1, v)) * 255);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = F.x0 + (i / (nx - 1)) * F.w, z = F.z0 + (j / (nz - 1)) * F.d, k = (j * nx + i) * 4;
    const E = eastK(x, z), G = groveK(x, z), e = edge(x, z);
    // a fringe of green along the water
    const wet = Math.max(smooth(12, 4, shoreD(x, z, e)) * 0.55, smooth(9, 3, holeD(x, z)) * 0.5) * (1 - E);
    data[k] = b8(E);
    data[k + 1] = b8(Math.max(westK(x, z), G, wet));
    data[k + 2] = b8(northK(x, z) * (1 - G) * (1 - E));
    data[k + 3] = b8(G);
  }
  const t = new THREE.DataTexture(data, nx, nz);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  const u = { uSav: { value: t } };
  root.traverse((o) => {
    const m = o.material;
    if (!m?.userData?.u?.uGroundM) return;
    if (m.userData.u.uGCam) hook(m, patchGrass, u, true);
    else hook(m, patchTerrain, u, false);
  });
}
