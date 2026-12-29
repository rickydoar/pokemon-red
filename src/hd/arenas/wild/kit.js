import * as THREE from 'three';
import { rng, clamp, lerp, smooth, noise } from '../../../core.js';
import { toon, shader, U, GLSL, QUALITY } from '../../shared.js';
import { makeField } from '../../field.js';
import { createTerrain } from '../../terrain.js';
import { createGrass } from '../../grass.js';
import { createNature } from '../../nature.js';
import { EXTRA_KINDS } from '../../nature/extra.js';
import { LeafGeo, SolidGeo, tube, V, UP, lin } from '../../nature/geo.js';
import { TILE, getAtlas } from '../../nature/atlas.js';
import { detailTextures } from '../../terrain/bake.js';

// Shared building blocks for the forest and autumn arenas.
export { LeafGeo, SolidGeo, tube, V, UP, lin, TILE };
export const TAU = Math.PI * 2;
export const dirA = (a, y = 0) => V(Math.cos(a), y, Math.sin(a));
export const glc = (hex, k = 1) => { const c = new THREE.Color(hex); return `vec3(${(c.r * k).toFixed(4)},${(c.g * k).toFixed(4)},${(c.b * k).toFixed(4)})`; };
export const mixc = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const mulc = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const count = (n, min = 1) => Math.max(min, Math.round(n * QUALITY.k));

// Frame aligned with the idle camera: `f` runs from the origin toward the backdrop, `s` to screen right.
export const VIEW = Math.atan2(-0.93, -0.37);
export const at = (f, s) => { const c = Math.cos(VIEW), n = Math.sin(VIEW); return [c * f - n * s, n * f + c * s]; };
export const toView = (x, z) => { const c = Math.cos(VIEW), n = Math.sin(VIEW); return [c * x + n * z, -n * x + c * z]; };

// Worn oval of packed earth under the fighters.
export function worn(x, z, k = 2.3) {
  const ring = Math.min(Math.hypot(x, z - 4.5), Math.hypot(x, z + 4.5), Math.hypot(x * 1.9, z * 0.62)) / k + (noise(x * 0.6, z * 0.6) - 0.5) * 0.5;
  return smooth(1.2, 0.6, ring) * 0.7;
}

// ---------- field ----------
// Samples heights once and hands the slope to the mask function.
export function arenaField({ x0, z0, w, d, step = 0.5, biome, height, mask }) {
  const nx = Math.round(w / step) + 1, nz = Math.round(d / step) + 1, H = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = x0 + i * step, z = z0 + j * step; H[j * nx + i] = Math.hypot(x, z) < 15.5 ? 0 : height(x, z); }
  let k = 0;
  return makeField({ x0, z0, w, d, step, waterY: -400, biome, sample: (x, z, o) => {
    const i = k % nx, j = (k / nx) | 0;
    const l = i > 0 ? k - 1 : k, r = i < nx - 1 ? k + 1 : k, u = j > 0 ? k - nx : k, dn = j < nz - 1 ? k + nx : k;
    const sl = Math.hypot((H[r] - H[l]) / ((r - l) * step), (H[dn] - H[u]) / (((dn - u) / nx) * step));
    o.h = H[k++];
    mask(x, z, o, sl);
  } });
}

// Until the shared ground shaders read biome weights, recolor them here. The check is tied to the
// pre-biome shader versions, so real biome support takes over untouched.
function standInGround(root, key, glsl) {
  const done = new Set();
  root.traverse((o) => {
    const m = o.material; if (!m || done.has(m)) return; done.add(m);
    const ck = m.customProgramCacheKey();
    if (!/^hd\|(terrain|grass|grass-tall)-v1(\|k)?$/.test(ck)) return;
    const prev = m.onBeforeCompile;
    m.customProgramCacheKey = () => ck + '|wild-' + key;
    m.onBeforeCompile = (s, r) => {
      prev(s, r);
      const src = s.vertexShader + s.fragmentShader;
      if ((src.match(/fieldC\(|uFieldC/g) || []).length > (src.match(/vec4 fieldC\(vec2 xz\)\{ return textureLod\(uFieldC/g) || []).length * 2 + (src.match(/uniform sampler2D uFieldC;/g) || []).length) return;
      s.fragmentShader = s.fragmentShader.replace('#include <alphamap_fragment>', `{ vec3 c = diffuseColor.rgb; float L = dot(c, vec3(.3,.59,.11)); float green = smoothstep(.02,.12,(c.g-c.r)/max(c.g,1e-3)); ${glsl} diffuseColor.rgb = c; }\n#include <alphamap_fragment>`);
    };
  });
}
export function ground(F, key, glsl) {
  const terrain = createTerrain(F), grass = createGrass(F, { arena: true });
  standInGround(terrain, key, glsl); standInGround(grass.object, key, glsl);
  return { terrain, grass };
}

// ---------- foliage ----------
const WIND = /* glsl */`
vec3 wildWind(vec3 w, float sw, float ph, float flut){
  float g = hdGust(w.xz); vec2 d = uWind.xy; float ws = min(uWind.z, 1.5); float t = uTime;
  float osc = sin(t*1.3 + w.x*.2)*.5 + sin(t*2.1 + w.z*.15)*.25;
  vec2 off = d*(.25*ws + g*1.1 + osc*(.25*ws+.5*g)) + vec2(-d.y,d.x)*sin(t*.9+w.x*.5)*.2*ws;
  vec3 r = vec3(off.x, -g*.15, off.y)*sw;
  float f = ph*6.283;
  r += vec3(sin(t*3.1+f*3.+w.x), sin(t*3.7+f*5.+w.z)*.7, cos(t*2.9+f*7.+w.y))*flut*(.35*ws+g)*min(sw*1.5,1.);
  return r;
}`;
const LEAF_V = WIND + /* glsl */`
attribute vec4 aQ; attribute vec4 aD; attribute vec4 aC;
uniform vec4 uWild; // x wind, y flutter, z shadow strength, w shadow offset
vec3 wildLeaf(out vec3 off, out vec3 w0, out vec3 wn){
  mat4 M = modelMatrix;
  #ifdef USE_INSTANCING
  M = M*instanceMatrix;
  #endif
  w0 = (M*vec4(position,1.)).xyz; wn = normalize(mat3(M)*normal);
  float sc = length(M[0].xyz);
  vec3 R = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 Up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  float fl = sin(uTime*2.3 + aQ.z*40.)*.06*uWild.y;
  vec2 q = mat2(cos(fl), sin(fl), -sin(fl), cos(fl))*aQ.xy;
  off = (R*q.x + Up*q.y)*sc;
  return w0 + off + wildWind(w0, aQ.w*sc*uWild.x, aQ.z, uWild.y*.05);
}`;

/** Leaf material in the style of the shared nature shading, with its own palettes. */
export function leafMaterial(pals, { wind = 1, flut = 1, shadow = 0.6, offset = 1.5, shadeTint = [1, 1.15, 1.3], trans = [1.15, 1.1, 0.8], glow = 1, lift = 1 } = {}) {
  const pal = [0, 0, 0, 0].map(() => new THREE.Color());
  for (const p of pals) for (const h of p) pal.push(new THREE.Color(h));
  const uWild = { value: new THREE.Vector4(wind, flut, shadow, offset) };
  const m = toon({
    map: getAtlas(), side: THREE.DoubleSide, alphaTest: 0.5, alphaToCoverage: QUALITY.k >= 1, keepNormal: true, key: 'wild-leaf' + pal.length,
    uniforms: { uWild, uWPal: { value: pal }, uWShade: { value: new THREE.Vector3(...shadeTint).multiplyScalar(lift) }, uWTrans: { value: new THREE.Vector3(...trans).multiplyScalar(glow) } },
    vhead: LEAF_V + 'varying vec4 vD; varying vec4 vC; varying vec3 vN;',
    vert: `vec3 nOff, nW0, wn; vec3 nW = wildLeaf(nOff, nW0, wn); float ol = length(nOff);
      vN = normalize(wn + nOff/max(ol,1e-4)*aD.w*step(1e-5,ol)); vD = aD; vC = aC; vec4 wildW = vec4(nW,1.);`,
    fhead: `uniform vec3 uWPal[${pal.length}]; uniform vec4 uWild; uniform vec3 uWShade; uniform vec3 uWTrans; varying vec4 vD; varying vec4 vC; varying vec3 vN;`,
    frag: `
      vec4 tx = diffuseColor; vec3 N = normalize(vN); vec3 Vd = normalize(cameraPosition - vHdW);
      float nl = dot(N, uSunDir); int pi = int(vD.z+.5)*4; float leafv = tx.r-.55;
      float g = clamp(nl*.5+.5 + vD.y + leafv*.45 + (tx.g-.5)*.06, 0., 1.2)*mix(.45, 1., vD.x);
      vec3 c0,c1,c2,c3;
      if (pi==0) { c2 = vC.rgb; c0 = c2*vec3(.55,.62,.85); c1 = c2*vec3(.8,.82,.95); c3 = c2*vec3(1.12,1.08,1.); }
      else { c0=uWPal[pi]; c1=uWPal[pi+1]; c2=uWPal[pi+2]; c3=uWPal[pi+3]; }
      vec3 alb = mix(mix(mix(c0,c1,smoothstep(.12,.42,g)),c2,smoothstep(.36,.66,g)),c3,smoothstep(.66,1.08,g));
      diffuseColor.rgb = alb;`,
    fnorm: 'normal = normalize((viewMatrix*vec4(N,0.)).xyz);',
    outc: `#if NUM_SUN_LIGHTS > 0
    { float sh = mix(1., hdShadow, uWild.z); float lit = smoothstep(.34,.74,g)*sh; vec3 amb = hdAmbient(N);
      vec3 col = mix(mix(c0,c1,smoothstep(.05,.6,g+leafv*.2))*amb*uWShade*mix(.75,1.1,vD.x), alb*(amb*.55 + uSunCol*1.05), lit);
      col += alb*uSunCol*.10*smoothstep(.2,.6,g)*sh;
      float back = max(dot(Vd,-uSunDir),0.), fr = 1.-max(dot(N,Vd),0.), edgeT = 1.-abs(dot(N,Vd));
      float thin = pi==0 ? .8 : (.12 + 1.1*edgeT*edgeT + .25*smoothstep(-.1,.2,leafv))*vD.x*vD.x;
      col += mix(c2,c3,.7)*uWTrans*uSunCol*(pow(back,4.)*1.3 + pow(back,1.5)*.3)*thin*vC.a*mix(.5,1.,hdShadow)*.9;
      col += alb*uSunCol*smoothstep(.6,1.,fr)*smoothstep(-.1,.6,nl)*.18*sh;
      outgoingLight = col; }
    #endif`,
  });
  m.shadowSide = THREE.DoubleSide;
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    prev(s, r);
    s.vertexShader = s.vertexShader
      .replace('#include <project_vertex>', 'vec4 mvPosition = viewMatrix*wildW; gl_Position = projectionMatrix*mvPosition;')
      .replace(/\{ vec4 hw = vec4\(transformed,1\.\);[\s\S]*?vHdW = \(modelMatrix\*hw\)\.xyz; \}/, 'vHdW = wildW.xyz;')
      .replace('#include <worldpos_vertex>', '#if defined( USE_ENVMAP ) || defined( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0\nvec4 worldPosition = vec4(nW0 + (wn*.6 + uSunDir*.8)*uWild.w, 1.);\n#endif');
  };
  const d = new THREE.MeshDepthMaterial();
  d.customProgramCacheKey = () => 'wild-leafd';
  d.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, { uWild });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${GLSL}\n${LEAF_V}`)
      .replace('#include <project_vertex>', 'vec3 nOff, nW0, wn; vec4 mvPosition = viewMatrix*vec4(wildLeaf(nOff,nW0,wn),1.); gl_Position = projectionMatrix*mvPosition;');
  };
  m.userData.depth = d;
  return m;
}

// Fill lobes {c, r, pal} with leaf cards. `group` is the set that shades together.
export function canopy(G, lobes, R, { size = 1.6, density = 1, sway = () => 0.1, global = 0.45, minY = -0.8, bias = 0, far = false, sprigs = true, aoMin = 0.25, tiles = [TILE.leaf, TILE.leaf2, TILE.leaf] } = {}) {
  const lo = V(1e9, 1e9, 1e9), hi = V(-1e9, -1e9, -1e9);
  for (const l of lobes) { lo.min(l.c.clone().sub(l.r)); hi.max(l.c.clone().add(l.r)); }
  const C = lo.clone().add(hi).multiplyScalar(0.5), E = hi.clone().sub(lo).multiplyScalar(0.5).max(V(0.1, 0.1, 0.1));
  const inside = (p, self, m) => lobes.some((l) => { if (l === self) return false; const x = (p.x - l.c.x) / l.r.x, y = (p.y - l.c.y) / l.r.y, z = (p.z - l.c.z) / l.r.z; return x * x + y * y + z * z < m; });
  const occl = (p) => {
    let occ = 0;
    for (const l of lobes) { if (l.c.y - p.y < 0.2) continue; const dx = (l.c.x - p.x) / l.r.x, dz = (l.c.z - p.z) / l.r.z; occ += Math.max(0, 1 - (dx * dx + dz * dz) / 1.6) * 0.35; }
    const shell = p.clone().sub(C).divide(E).length();
    return clamp(1.05 - occ * 0.6 - Math.max(0, 0.8 - shell) * 0.8, aoMin, 1);
  };
  const fib = (i, n, j) => { const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996 + j; return V(Math.cos(a) * r, y, Math.sin(a)); };
  const dense = far ? TILE.leafFar : TILE.leafDense;
  const qk = Math.sqrt(clamp(QUALITY.k, 0.5, 1.2));
  for (const l of lobes) {
    if (l.pal) G.pal = l.pal;
    const area = (l.r.x * l.r.z + l.r.y * (l.r.x + l.r.z)) / 3, cs = (size * (far ? 1.7 : 1)) / Math.sqrt(qk);
    const n = Math.max(far ? 5 : 6, Math.round(((area * 12.5) / (cs * cs)) * 1.9 * density));
    const j = R() * 6, lb = (R() - 0.5) * 0.1 + (l.bias || 0);
    for (let i = 0; i < n; i++) {
      const d = fib(i, n, j); d.x += (R() - 0.5) * 0.25; d.y += (R() - 0.5) * 0.25; d.z += (R() - 0.5) * 0.25; d.normalize();
      if (d.y < minY) continue;
      const rr = 0.72 + R() * 0.25, p = V(l.c.x + d.x * l.r.x * rr, l.c.y + d.y * l.r.y * rr, l.c.z + d.z * l.r.z * rr);
      if (inside(p, l, 0.7)) continue;
      const nn = d.clone().lerp(p.clone().sub(C).divide(E).normalize(), global); nn.y += 0.12; nn.normalize();
      G.card(p, nn, cs * (0.8 + R() * 0.4), R() * TAU, far ? dense : tiles[(R() * tiles.length) | 0], { ph: R(), sw: sway(p) + 0.04, ao: occl(p), bias: bias + lb + ((p.y - lo.y) / (hi.y - lo.y) - 0.5) * 0.16 + d.y * 0.03, bend: 0.55, flip: R() < 0.5 });
    }
    const nf = far ? 2 : 4;
    for (let i = 0; i < nf; i++) {
      const d = fib(i, nf, j + 1), p = V(l.c.x + d.x * l.r.x * 0.35, l.c.y + d.y * l.r.y * 0.35, l.c.z + d.z * l.r.z * 0.35);
      const gn = p.clone().sub(C).divide(E); if (gn.lengthSq() < 1e-4) gn.set(0, 1, 0);
      G.card(p, d.clone().lerp(gn.normalize(), 0.6).normalize(), Math.max(l.r.x, l.r.z) * (far ? 1.7 : 1.45) * Math.min(1, (l.r.y / l.r.x) * 1.1), (R() - 0.5) * 0.6, dense, { ph: R(), sw: sway(p), ao: occl(p) * 0.75, bias: bias + lb - 0.12, bend: 0.7, aspect: Math.min(1.3, l.r.x / l.r.y) });
    }
    if (sprigs && !far) for (let i = 0; i < n * 0.2; i++) {
      const d = V(R() - 0.5, R() * 1.2 - 0.45, R() - 0.5).normalize(), p = V(l.c.x + d.x * l.r.x * 1.05, l.c.y + d.y * l.r.y * 1.05, l.c.z + d.z * l.r.z * 1.05);
      if (inside(p, l, 1.1)) continue;
      G.card(p, d.clone().lerp(p.clone().sub(C).divide(E).normalize(), global).normalize(), cs * 0.8, R() * TAU, TILE.sprig, { ph: R(), sw: sway(p) + 0.08, ao: 1, bias: bias + lb + 0.05, bend: 0.4 });
    }
  }
}

// ---------- solid surfaces ----------
// aW: x sway, y ao, z moss, w glow (bark) or cap (rock)
export function barkMaterial({ moss = [0x3f7a30, 0x8aa83c], veins = null, lift = 0.5 } = {}) {
  const m = toon({
    vertexColors: true, key: 'wild-bark' + (veins ? 'v' : ''), ramp: -0.05, soft: 0.3, rim: 0.14, shade: 0xdcd8f4, amb: 1.25,
    uniforms: { uM0: { value: new THREE.Color(moss[0]) }, uM1: { value: new THREE.Color(moss[1]) }, uVein: { value: new THREE.Color(...(veins || [0, 0, 0])) }, uLift: { value: lift } },
    vhead: WIND + 'attribute vec4 aW; varying vec4 vW; varying vec2 vUv2; varying vec3 vN;',
    vert: 'vW=aW; vUv2=uv; vN=normalize(mat3(modelMatrix)*normal); transformed += wildWind(position, aW.x, 0., 0.);',
    fhead: 'uniform vec3 uM0; uniform vec3 uM1; uniform vec3 uVein; uniform float uLift; varying vec4 vW; varying vec2 vUv2; varying vec3 vN;',
    frag: `
      vec2 bu = vUv2;
      float n1 = texture2D(uNoise, vec2(bu.x*.9, bu.y*.22)).r, n2 = texture2D(uNoise, vec2(bu.x*1.7+.3, bu.y*.35)).a;
      float groove = smoothstep(.36,.46,n1*.7+n2*.3);
      vec3 bc = diffuseColor.rgb*mix(.72,1.08,groove)*(.92+.2*n2)*mix(vec3(.8,.85,1.05), vec3(1.), groove);
      vec3 N = normalize(vN);
      float mn = texture2D(uNoise, vHdW.xz*.3+vHdW.y*.2).r;
      float moss = smoothstep(.55,.65, vW.z*(.35+max(N.y,0.)*1.3) + (mn-.5)*.7);
      diffuseColor.rgb = mix(bc, mix(uM0, uM1, smoothstep(.3,.8,n2*.5+N.y*.5+.2)), moss)*mix(.45,1.,vW.y);`,
    outc: `outgoingLight *= mix(.75,1.,vW.y);
      ${veins ? `if (vW.w > .01) { float vn = texture2D(uNoise, vec2(bu.x*.35, bu.y*.12)).g; float line = 1.-smoothstep(.0,.018,abs(vn-.5)); line *= smoothstep(.45,.6,texture2D(uNoise, bu*.2+.4).r);
        float pulse = .55+.45*sin(vHdW.y*.9 - uTime*1.6 + bu.x);
        outgoingLight += uVein*line*vW.w*pulse*(1.-moss*.7); }` : ''}`,
  });
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => { prev(s, r); s.fragmentShader = s.fragmentShader.replace('float lit = ramp * mix(.72, 1., soft) * hdShadow;', 'hdShadow = mix(uLift, 1., hdShadow); float lit = ramp * mix(.72, 1., soft) * hdShadow;'); };
  return m;
}

/** Stratified cliff rock for custom outcrops. aW: y ao, z moss amount. */
export function rockMaterial({ cap = [0x6a8a30, 0xb8a040], warm = 0xb8a08c, cool = 0x8e8a96 } = {}) {
  const T = detailTextures();
  return toon({
    vertexColors: true, key: 'wild-rock', ramp: 0.02, soft: 0.18, rim: 0.08, shade: 0xdcd8f4, amb: 1.15,
    uniforms: { uRockT: { value: T.rock }, uC0: { value: new THREE.Color(cap[0]) }, uC1: { value: new THREE.Color(cap[1]) }, uWarm: { value: new THREE.Color(warm) }, uCool: { value: new THREE.Color(cool) } },
    vhead: 'attribute vec4 aW; varying vec4 vW; varying vec3 vN;',
    vert: 'vW=aW; vN=normalize(mat3(modelMatrix)*normal);',
    fhead: 'uniform sampler2D uRockT; uniform vec3 uC0; uniform vec3 uC1; uniform vec3 uWarm; uniform vec3 uCool; varying vec4 vW; varying vec3 vN; vec3 rN;',
    frag: `
      vec3 N = normalize(vN); vec3 P = vHdW;
      vec3 bw = pow(abs(N)+1e-3, vec3(4.)); bw /= (bw.x+bw.y+bw.z);
      const vec2 S = vec2(1./14., 1./15.);
      vec4 a = texture2D(uRockT, P.zy*S), b = texture2D(uRockT, P.xz*S+.3), c = texture2D(uRockT, P.xy*S+.6);
      vec4 t = a*bw.x + b*bw.y + c*bw.z;
      vec2 tilt = t.rg*2.-1.;
      vec3 tw = vec3(0., a.g*2.-1., a.r*2.-1.)*bw.x + vec3(b.r*2.-1., 0., b.g*2.-1.)*bw.y + vec3(c.r*2.-1., c.g*2.-1., 0.)*bw.z;
      vec4 nz = texture2D(uNoise, P.xz/23. + P.y*.03);
      float sy = P.y*.55 + nz.r*.8 + (t.b-.5)*.15, layer = floor(sy), f = fract(sy);
      float lh = hdHash(vec2(layer, 3.7));
      vec3 rc = mix(uCool, uWarm, smoothstep(.1,.7,lh)) * diffuseColor.rgb;
      float side = 1.-smoothstep(.6,.85,N.y);
      rc *= mix(1., .9+.16*f, side*.8);
      rc *= .8 + .4*t.b;
      float fs = tilt.x*.8 + tilt.y*.9;
      float fstep = smoothstep(-.45,-.2,fs)*.5 + smoothstep(.1,.35,fs)*.5;
      rc *= mix(vec3(.78,.76,.88), vec3(1.1,1.07,1.02), fstep);
      rc = mix(rc, rc*vec3(.64,.6,.7), clamp(t.a*.7 + (1.-smoothstep(0.,.04,min(f,1.-f)))*side*.4, 0., 1.));
      float mv = (N.y - .72)*5. + (vW.z-.5)*3. + (nz.g-.5)*1.6 + (t.b-.5)*1.2;
      float mm = smoothstep(0.,.12,mv)*step(.01,vW.z);
      rc *= 1.-.25*smoothstep(-.6,0.,mv)*(1.-mm)*step(.01,vW.z);
      diffuseColor.rgb = mix(rc, mix(uC0,uC1,clamp(t.b*.8+nz.a*.6-.2+fstep*.2,0.,1.)), mm)*mix(.55,1.,vW.y);
      rN = normalize(mix(N+tw*.5, N+vec3(0.,.6,0.), mm*.7));`,
    fnorm: 'normal = normalize((viewMatrix*vec4(rN,0.)).xyz);',
  });
}

/** Generic parametric surface. fn(u, v) -> Vector3; attr(p, n, u, v) -> [color, aW]. */
export function surface(G, nu, nv, fn, attr, { wrap = false, flip = false } = {}) {
  const P = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(fn(i / nu, j / nv));
  const W = nu + 1, base = G.count, e1 = V(), e2 = V();
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const i0 = wrap ? (i + nu - 1) % nu : Math.max(0, i - 1), i1 = wrap ? (i + 1) % nu : Math.min(nu, i + 1);
    e1.subVectors(P[j * W + i1], P[j * W + i0]); e2.subVectors(P[Math.min(nv, j + 1) * W + i], P[Math.max(0, j - 1) * W + i]);
    const n = e2.clone().cross(e1); if (n.lengthSq() < 1e-12) n.set(0, 1, 0); n.normalize(); if (flip) n.negate();
    const p = P[j * W + i], [c, w, uv] = attr(p, n, i / nu, j / nv);
    G.v(p, n, uv ? uv[0] : i / nu, uv ? uv[1] : j / nv, c, w);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = base + j * W + i, b = a + W;
    if (flip) G.i.push(a, a + 1, b, b, a + 1, b + 1); else G.i.push(a, b, a + 1, b, b + 1, a + 1);
  }
}

/**
 * Chunky stratified outcrop standing at (x,y,z): a rounded prism with ledged sides and a flat top.
 * Returns the top height.
 */
export function outcrop(G, R, x, y, z, { rx = 4, rz = 3, h = 5, rot = 0, taper = 0.15, steps = 2, moss = 0.6, tint = [1, 1, 1], seg = 28, rows = 12, lean = [0, 0], rough = 1 } = {}) {
  const seed = R() * 50, c = Math.cos(rot), s = Math.sin(rot);
  const prof = (u) => { const a = u * TAU; return 1 + rough * ((noise(Math.cos(a) * 1.6 + seed, Math.sin(a) * 1.6) - 0.5) * 0.5 + (noise(Math.cos(a) * 4 + seed, Math.sin(a) * 4 + 9) - 0.5) * 0.16); };
  surface(G, seg, rows, (u, v) => {
    const a = (u % 1) * TAU, wall = Math.min(1, v / 0.75), top = clamp((v - 0.75) / 0.25, 0, 1);
    const q = wall * steps, fl = Math.floor(q), st = (fl + smooth(0.55, 1, q - fl)) / steps;
    let k = prof(u % 1) * (1 - taper * lerp(wall, st, 0.8)) * (1 + 0.12 * smooth(0.25, 0, wall));
    k *= 1 - 0.1 * smooth(0, 0.4, top) - 0.9 * smooth(0.3, 1, top);
    const lx = Math.cos(a) * rx * k, lz = Math.sin(a) * rz * k;
    const yy = y - 1.5 + (h + 1.5) * wall + Math.sin(top * 1.57) * Math.min(rx, rz) * 0.12 + (noise(Math.cos(a) + seed, Math.sin(a) + 3) - 0.5) * h * 0.08 * wall * (1 - top);
    return V(x + lx * c - lz * s + lean[0] * wall, yy, z + lx * s + lz * c + lean[1] * wall);
  }, (p, n, u, v) => [tint, [0, lerp(0.45, 1, smooth(0, 0.45, v)), moss, 0]], { wrap: true });
  return y + h + Math.min(rx, rz) * 0.1;
}

export function mesh(geo, mat, { cast = true, receive = true, name = '' } = {}) {
  const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = receive; m.name = name;
  if (mat.userData.depth) m.customDepthMaterial = mat.userData.depth;
  m.matrixAutoUpdate = false; m.updateMatrix();
  return m;
}

// ---------- nature ----------
/**
 * Collects shared nature items. New kinds are used when they exist; `stand(kind, ...)` may supply a
 * local stand-in until then. `h` is the height the layout expects, used to normalise unknown kinds.
 */
export function planter(F, seed, stand) {
  const R = rng(seed), items = [], taken = [];
  const free = (x, z, d) => !taken.some(([a, b, r]) => Math.hypot(a - x, b - z) < d + r);
  const take = (x, z, r) => taken.push([x, z, r]);
  const add = (kind, x, z, s = 1, o = {}) => {
    const y = o.y ?? F.height(x, z), r = o.r ?? R() * TAU;
    const K = EXTRA_KINDS[kind];
    if (K) { const k = o.h && K.h > 0 ? clamp(o.h / K.h, 0.3, 3) : 1; items.push({ kind, x, y, z, s: s * k, r }); return; }
    if (stand && stand(kind, x, y, z, s, r, R)) return;
    const { h, ...rest } = o;
    items.push({ kind, x, y, z, s, r, ...rest });
  };
  return { R, items, free, take, add, build: () => createNature(items, { F, arena: true }) };
}

/** Instanced copies of one geometry. list: [{x,y,z,s,r,sy}] */
export function instances(geo, mat, list, { cast = true, receive = true, name = '' } = {}) {
  const m = new THREE.InstancedMesh(geo, mat, list.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), p = V(), sc = V();
  list.forEach((it, i) => { q.setFromAxisAngle(UP, it.r || 0); M.compose(p.set(it.x, it.y, it.z), q, sc.set(it.s, it.s * (it.sy || 1), it.s)); m.setMatrixAt(i, M); });
  m.castShadow = cast; m.receiveShadow = receive; m.name = name; m.computeBoundingSphere();
  if (mat.userData.depth) m.customDepthMaterial = mat.userData.depth;
  return m;
}

// ---------- assembly ----------
export function assemble(A, { sky, F, terrain, parts, objects, focus, intro, dust, floorAt }) {
  const S = A.scene;
  A.light = sky; A.field = F; A.dust = dust;
  S.add(terrain, ...objects); for (const p of parts) S.add(p.object);
  A.focus = focus; A.intro = intro;
  A.floorAt = floorAt || ((x, z) => F.height(x, z));
  A.updaters.push((dt, t, cam) => { sky.update(dt, t, cam); for (const p of parts) p.update(dt, t, cam); });
  return true;
}

// ---------- effects ----------
export function quads(n, attrs) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  for (const k in attrs) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(attrs[k]), 4));
  g.instanceCount = n; return g;
}
export function fxMesh(g, m, order = 5) { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; o.userData.noReflect = true; return o; }
export const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };

/** Soft additive halos. list: [[x,y,z,size,r,g,b,phase]] */
export function halos(list, { pulse = 0.2, push = 0.5 } = {}) {
  const a = [], b = [];
  for (const h of list) { a.push(h[0], h[1], h[2], h[3]); b.push(h[4], h[5], h[6], h[7] || 0); }
  return fxMesh(quads(list.length, { aP: a, aC: b }), shader({
    ...ADD,
    vertexShader: `attribute vec4 aP; attribute vec4 aC; varying vec2 vUv; varying vec3 vCol;
      void main(){ vUv = position.xy; vec3 toC = cameraPosition-aP.xyz; float d = length(toC);
        vec3 p = aP.xyz + toC/max(d,1e-3)*min(aP.w*${push.toFixed(2)}, d*.5);
        vCol = aC.rgb*(1.+${pulse.toFixed(2)}*sin(uTime*1.4+aC.w))*exp(-d*uFogDensity*.6)*(1.-uDim*.6)*smoothstep(1.,4.,d);
        vec4 mv = viewMatrix*vec4(p,1.); mv.xy += position.xy*aP.w; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `varying vec2 vUv; varying vec3 vCol; void main(){ float r = max(1.-length(vUv),0.); gl_FragColor = vec4(vCol*r*r*r, 1.); }`,
  }), 6);
}
