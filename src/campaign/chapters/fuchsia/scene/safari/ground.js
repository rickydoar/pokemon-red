import * as THREE from 'three';
import { glc } from '../../../../../hd/terrain/ground.js';
import { eastK, northK, groveK, lushK } from './look.js';

// Gives each range its own ground on top of the theme's savanna palette: red earth and rock in the
// east, taller straw in the north, full green in the marsh and dappled shade in the Elder Grove.
// Every edit is optional, so a changed shared shader keeps the theme's look.

const HEAD = /* glsl */`
uniform sampler2D uSav; // red earth, lush, high grass, grove
vec4 gSav = vec4(0.);
void savRead(vec2 xz){
  vec4 s = textureLod(uSav, fieldUv(xz), 0.);
  float n = textureLod(uNoise, xz/37. + vec2(.41,.17), 0.).g - .5;
  float m = textureLod(uNoise, mat2(.6,.8,-.8,.6)*xz/11., 0.).r - .5;
  vec3 e = s.xyz + (n*.6 + m*.3)*smoothstep(0.,.25,s.xyz)*smoothstep(1.,.75,s.xyz);
  gSav = vec4(smoothstep(.1,.9,e), s.w);
}
vec3 savRamp(vec3 a, vec3 b, vec3 c, float v){ return mix(mix(a,b,smoothstep(0.,.55,v)), c, smoothstep(.55,1.,v)*.8); }
vec3 savSoil(vec3 c){ return mix(mix(c, c*vec3(1.02,.84,.76), gSav.x), c*vec3(.66,.64,.62), gSav.y*.85); }
`;

const before = (s, at, code) => (s.includes(at) ? s.replace(at, () => code + '\n' + at) : s);
const after = (s, at, code) => (s.includes(at) ? s.replace(at, () => at + '\n' + code) : s);
const swap = (s, a, b) => s.replace(a, () => b);

function extend(src) {
  let s = before(src, 'vec4 gBio = vec4(0.);', HEAD);
  s = after(s, 'groundShift(b.xyz);', 'savRead(xz); gShift.y *= 1.-gSav.y;');
  s = swap(s, 'float groundDapple(vec3 p){ return 1.; }', `float groundDapple(vec3 p){
  if (gSav.w <= 0.) return 1.;
  vec2 q = p.xz - uSunDir.xz*(p.y/max(uSunDir.y,.3));
  float a = textureLod(uNoise, q/30., 0.).r, b = textureLod(uNoise, q/11.+.5, 0.).g;
  return mix(1., mix(.45, 1.2, smoothstep(.48,.62,a*.7+b*.3)), gSav.w);
}`);
  // cooler, deeper encounter grass stands out in the marsh
  s = swap(s, 'mix(uLP[5], G_TALL, gShift.x); }', `mix(uLP[5], ${glc(0x143c30)}, gSav.y); }`);
  s = swap(s, 'mix(uLP[6], G_TALL_MID, gShift.x); }', `mix(uLP[6], ${glc(0x1c6450)}, gSav.y); }`);
  s = swap(s, 'mix(uLP[7], G_TALL_TIP, gShift.x); }', `mix(uLP[7], ${glc(0x58b890)}, gSav.y); }`);
  s = swap(s, 'c = mix(c, mix(G_DEEP, G_MID, v.x), gShift.x);', `c = mix(c, c*vec3(1.04,.93,.84), gSav.z*.7);
  c = mix(c, c*vec3(.98,.84,.74), gSav.x);
  if (gSav.y > 0.) {
    vec3 lush = savRamp(${glc(0x2c5e3a)}, ${glc(0x4a803c)}, ${glc(0x74983f)}, v.x);
    lush = mix(lush, ${glc(0x36744c)}*(.75+.6*v.x), v.y*.5);
    lush = mix(lush, ${glc(0x7c8a40)}*(.75+.5*v.x), smoothstep(.45,.1,v.y)*.45);
    lush = mix(lush, savRamp(${glc(0x28543e)}, ${glc(0x3a764c)}, ${glc(0x5c944e)}, v.x), gSav.w);
    c = mix(c, lush, gSav.y);
  }`);
  s = swap(s, 'return mix(c, mix(uLP[5], G_TALL, gShift.x)*', 'return mix(c, groundTall()*');
  s = swap(s, '.35*(1.-gShift.x)); }', '.35*(1.-gShift.x)*(1.-gSav.y)); }');
  return s;
}

function patchTerrain(src) {
  let f = extend(src);
  f = before(f, 'return c;\n}\n\n// One paving stone.', 'c = savSoil(c);');
  f = before(f, 'col = mix(col, s, w.y);', 's = savSoil(s);');
  f = before(f, 'col = mix(col, d, w.x);', 'd = savSoil(d);');
  f = before(f, 'float side = 1.-top;', `{
      vec3 rr = mix(${glc(0xb0583a)}, ${glc(0xd07c4c)}, smoothstep(.1,.6,lh.y));
      rr = mix(rr, ${glc(0xe0a060)}, smoothstep(.6,.95,lh.z)*.7);
      rc = mix(mix(rc, rr, gSav.x*.8), rc/uLRock*vec3(.9,.95,.95), gSav.y);
    }`);
  f = before(f, 'moss -= (1.-smoothstep(.3,1.5,above))*4.;', 'moss += 1.2*gSav.y;');
  f = before(f, 'rc = mix(rc, mc, mm);', `mc = mix(mc, mix(${glc(0x2a5c38)}, ${glc(0x6a9a44)}, clamp(.6-depth*.3+(val-.5)*1.8,0.,1.)), gSav.y);`);
  return f;
}

function patchGrass(src) {
  let v = extend(src);
  if (v.includes('float tallK')) return before(v, 'h *= mix(.45, 1., grow) * sc;', 'h *= 1. + .08*gSav.z;');
  v = before(v, 'h *= mix(.45, 1., grow) * sc;', 'h *= 1. + .55*gSav.z - .3*gSav.x - .2*gSav.y; wid *= 1. + .25*gSav.z; lean += .1*gSav.z;');
  return after(v, 'tip = mix(tip, tip*vec3(1.12,1.05,.85), step(.85,h4.w)*.7);', `tip = mix(tip, ${glc(0xf2e0b0)}, gSav.z*step(.7,h4.z)*.4);`);
}

function patchBackdrop(src) {
  let f = extend(src);
  f = after(f, 'groundShift(vLand.xyz);', 'savRead(xz); gSav *= 1.-smoothstep(60., 400., vLand.w);');
  f = swap(f, 'mix(uLP[8], uLP[9], p2.g), smoothstep(th, th+.07, gp)', 'savSoil(mix(uLP[8], uLP[9], p2.g)), smoothstep(th, th+.07, gp)*(1.-gSav.y*.8)');
  return swap(f, 'col = mix(col, uFarRock*', 'col = mix(col, mix(uFarRock, uFarRock*vec3(1.05,.72,.6), gSav.x)*');
}

function hook(m, fn, uniforms, stage) {
  if (m.userData.sav) return;
  m.userData.sav = true;
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey() + '|safari';
  m.customProgramCacheKey = () => key;
  m.onBeforeCompile = function (s, r) {
    prev.call(this, s, r);
    Object.assign(s.uniforms, uniforms);
    s[stage] = fn(s[stage]);
  };
  m.needsUpdate = true;
}

/** Bakes the range weights and extends every palette-painted material under `root`. */
export function paintGround(root, F, edge) {
  const st = 3, nx = Math.ceil(F.w / st) + 1, nz = Math.ceil(F.d / st) + 1, data = new Uint8Array(nx * nz * 4);
  const b8 = (v) => Math.round(Math.max(0, Math.min(1, v)) * 255);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = F.x0 + (i / (nx - 1)) * F.w, z = F.z0 + (j / (nz - 1)) * F.d, k = (j * nx + i) * 4;
    const E = eastK(x, z), G = groveK(x, z);
    data[k] = b8(E);
    data[k + 1] = b8(lushK(x, z, edge(x, z)));
    data[k + 2] = b8(northK(x, z) * (1 - G) * (1 - E));
    data[k + 3] = b8(G);
  }
  const t = new THREE.DataTexture(data, nx, nz);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  const u = { uSav: { value: t } };
  root.traverse((o) => {
    const m = o.material, U = m?.userData?.u;
    if (!U?.uLP) return;
    if (U.uGCam) hook(m, patchGrass, u, 'vertexShader');
    else if (U.uFarRock) hook(m, patchBackdrop, u, 'fragmentShader');
    else hook(m, patchTerrain, u, 'fragmentShader');
  });
}
