import * as THREE from 'three';

// Recolors the shared terrain and grass shaders for one area. The shaders are rewritten as they
// compile, so the stock look of every other scene stays untouched.

export const GROUNDS = {
  savanna: {
    grass: [0x8e8438, 0xbea04a, 0xdcb862, 0xf0d488], alt: 0x84923e, altK: 0.5,
    tall: [0x6a4a22, 0xb07a30, 0xf0c060], tallH: 1.15, grassH: 1.5,
    soil: [0xa8704a, 0xc08a5c], open: 0.3, stone: [0xb08868, 0xdcc0a0],
    path: [0xa87850, 0xc09064, 0xd4aa7c], sand: [0xc8a070, 0xdcb888], rock: [1.25, 0.86, 0.62], moss: -0.8,
  },
  volcanic: {
    grass: [0x3e6a3a, 0x5e8a40, 0x86a448, 0xb0c060], alt: 0x4e8450, altK: 0.5,
    tall: [0x2c3a26, 0x5a6e34, 0xc8a848], tallH: 1.05, grassH: 1.1,
    soil: [0x6a5e58, 0x7c6e66], open: 0.42, stone: [0x554c4c, 0x8e8078], embers: 1,
    path: [0x8a7466, 0xa48c7c, 0xbca48e], sand: [0x6a605c, 0x80746c], rock: [0.4, 0.35, 0.36], moss: -1.4, pave: [0.72, 0.68, 0.7],
  },
  dusk: {
    grass: [0x3a6458, 0x56806a, 0x7a9a78, 0xa8b8a0], alt: 0x6a6a94, altK: 0.45,
    tall: [0x24304a, 0x44507e, 0x9a98d0], tallH: 1.05, grassH: 1.15,
    soil: [0x5e5668, 0x6e6678], open: 0.18, stone: [0x7a7488, 0xa8a0b8],
    path: [0x8e8078, 0xaa9a90, 0xc4b4a6], sand: [0x8e8696, 0xa49cac], rock: [0.78, 0.76, 0.98], moss: -0.3, pave: [0.82, 0.8, 0.98],
  },
  tropical: {
    grass: [0x2f7a44, 0x52a040, 0x86bc44, 0xb4d45a], alt: 0x3a9060, altK: 0.4,
    tall: [0x16503a, 0x24884e, 0x8ad050], tallH: 1.1, grassH: 1.1,
    soil: [0xa89068, 0xbca47a], open: 0, stone: [0xa8a090, 0xe0d8c8],
    path: [0xc4a478, 0xdcc096, 0xeed8b0], sand: [0xecd6a8, 0xf8ecd0], rock: [1.08, 1.02, 0.94], moss: 0.2,
  },
};

/** Resolves a palette name or an object of overrides. */
export function groundOf(g) {
  if (!g) return null;
  if (typeof g === 'string') return GROUNDS[g] || null;
  const base = GROUNDS[g.preset] || GROUNDS.tropical;
  return { ...base, ...g };
}

const col = (h) => new THREE.Color(h);
const vec = (a = [1, 1, 1]) => new THREE.Vector3(...a);

/** `ref` holds the biome weights the area starts from; painting away from them shifts the palette. */
export function paletteUniforms(P, ref = {}) {
  const list = [...P.grass, P.alt ?? P.grass[1], ...P.tall, ...P.soil, ...P.stone, ...P.path, ...P.sand].map(col);
  return {
    uLP: { value: list },
    uLK: { value: new THREE.Vector4(P.altK ?? 0.4, P.open ?? 0, P.grassH ?? 1, P.tallH ?? 1) },
    uLRock: { value: vec(P.rock) }, uLPave: { value: vec(P.pave) },
    uLM: { value: new THREE.Vector2(P.moss ?? 0, P.embers ?? 0) },
    uLRef: { value: vec([ref.forest || 0, ref.autumn || 0, ref.rocky || 0]) },
  };
}

const HEAD = /* glsl */`
uniform vec3 uLP[17]; uniform vec4 uLK; uniform vec3 uLRock; uniform vec3 uLPave; uniform vec2 uLM; uniform vec3 uLRef;
`;

const swap = (s, a, b) => { if (!s.includes(a)) throw new Error('land palette: ' + a); return s.split(a).join(b); };

/** Rewrites the shared ground functions. */
export function groundSource(src) {
  const a = src.indexOf('vec4 gBio = vec4(0.);'), b = src.indexOf('// Signed surface coverage');
  if (a < 0 || b < 0) throw new Error('land palette: ground');
  return src.slice(0, a) + HEAD + /* glsl */`
vec4 gBio = vec4(0.);
float gPatch = .5;
float gBare = 0.;
vec2 gShift = vec2(0.); // x lusher, y barer
void groundShift(vec3 b){ vec3 d = b - uLRef; gShift = vec2(clamp(d.x*1.1 - min(d.y,0.)*.8, 0., .6), clamp(d.z + max(d.y,0.)*.6, -.5, 1.)); }
void groundBiome(vec2 xz){
  vec4 b = fieldC(xz);
  groundShift(b.xyz);
  gBio = vec4(0., 0., 0., b.w);
  gBare = textureLod(uGroundC, fieldUv(xz), 0.).g;
  gPatch = textureLod(uNoise, mat2(.8,-.6,.6,.8)*xz/27. + .3, 0.).r*.5 + textureLod(uNoise, xz/71. + .6, 0.).g*.3 + textureLod(uNoise, xz/9., 0.).a*.2;
}
float groundOpen(){
  float o = clamp(uLK.y + gBare*.6 + gShift.y*.5 - gShift.x*.6, 0., 1.2);
  if (o <= 0.) return 0.;
  float th = .78 - .5*o;
  return smoothstep(th, th+.07, gPatch);
}
float groundDapple(vec3 p){ return 1.; }
vec3 groundTallMid(){ return mix(uLP[6], G_TALL_MID, gShift.x); }
vec3 groundTallTip(){ return mix(uLP[7], G_TALL_TIP, gShift.x); }
vec3 groundTall(){ return mix(uLP[5], G_TALL, gShift.x); }
vec3 groundColor(vec2 xz, float tall){
  vec2 v = groundVar(xz);
  vec3 c = mix(uLP[0], uLP[1], smoothstep(0.,.55,v.x));
  c = mix(c, uLP[2], smoothstep(.55,1.,v.x)*.8);
  c = mix(c, uLP[4]*(.75+.55*v.x), smoothstep(.35,.9,v.y)*uLK.x);
  c = mix(c, mix(G_DEEP, G_MID, v.x), gShift.x);
  return mix(c, mix(uLP[5], G_TALL, gShift.x)*(.85+.3*v.x), smoothstep(.15,.7,tall));
}
vec3 groundColor(vec2 xz){ return groundColor(xz, fieldB(xz).g); }
vec3 groundTip(vec3 base){ return mix(base*vec3(1.3,1.25,1.1), uLP[3], .35*(1.-gShift.x)); }
vec3 groundCanopy(vec3 base, float tall){ return mix(mix(base, groundTip(base), .5), mix(groundTall(), groundTallMid(), .75), smoothstep(.15,.7,tall)); }
` + src.slice(b);
}

const between = (s, a, b, code) => { const i = s.indexOf(a), j = s.indexOf(b, i); if (i < 0 || j < 0) throw new Error('land palette: ' + a); return s.slice(0, i) + code + s.slice(j); };
const before = (s, at, code) => swap(s, at, code + at);

function terrainSource(src) {
  let s = groundSource(src);
  // gravel and bare soil
  s = s.replace(/vec3 soil = mix\(vec3\([^)]*\), vec3\([^)]*\), smoothstep\(\.3,\.7,p2\.g\)\);/, 'vec3 soil = mix(uLP[8], uLP[9], smoothstep(.3,.7,p2.g));');
  s = s.replace(/vec3 st = mix\(vec3\([^)]*\), vec3\([^)]*\), smoothstep\(\.3,\.7,tone\)\);/, 'vec3 st = mix(uLP[10], uLP[11], smoothstep(.3,.7,tone));');
  s = s.replace(/vec3 base = (vec3\([^)]*\)), accent = (vec3\([^)]*\)), trim = (vec3\([^)]*\));/, 'vec3 base = $1*uLPave, accent = $2*uLPave, trim = $3*uLPave;');
  s = s.replace(/col = mix\(col, mix\(base, vec3\([^)]*\), \.45\), bare\*\.6\);/, 'col = mix(col, mix(base, uLP[8], .6), bare*.6);');
  s = between(s, 'if (gBio.x + gBio.y + gBio.z > 0.) {\n      float turf', 'float gust = groundGust(xz);', `{
      float turf = 1.-smoothstep(.15,.6,B.g);
      bOpen = groundOpen()*turf;
      if (bOpen > 0. || uLK.y + gBare > 0.) {
        float ln = 1.-smoothstep(14., 34., dist);
        float op = smoothstep(.35,.55,bOpen + (p1.g-.5)*.5)*smoothstep(0.,.2,bOpen+.1)*step(.001,bOpen);
        col = mix(col, col*.82, smoothstep(.05,.4,bOpen)*(1.-op)*.6);
        if (op > 0.) {
          vec3 gv = bGravel(xz, dPx.xz, dPy.xz, p1, p2, ln);
          if (uLM.y > 0.) {
            // hairline cracks of cooling rock, a few still warm
            float cr = abs(textureLod(uNoise, xz/9. + (p1.g-.5)*.03, 0.).r - .5);
            float hot = smoothstep(.62,.75,textureLod(uNoise, xz/40.+.2, 0.).g)*gBare*uLM.y;
            float line = 1.-smoothstep(.0,.012+px*.02,cr);
            gv *= 1.-.35*line;
            lGlow += vec3(1.,.32,.06)*line*hot*1.6*op;
          }
          col = mix(col, gv, op);
        }
      }
    }
    `);
  s = swap(s, 'float bDapple = 1.;', 'float bDapple = 1.; vec3 lGlow = vec3(0.);');
  s = s.replace(/vec3 s = mix\(vec3\([^)]*\), vec3\([^)]*\), smoothstep\(\.3,\.7,p2\.g\)\);/, 'vec3 s = mix(uLP[15], uLP[16], smoothstep(.3,.7,p2.g));');
  s = s.replace(/s = mix\(s, vec3\([^)]*\), \(1\.-smoothstep\(0\.,\.18,cov\.y\)\)\*\.5\);/, 's = mix(s, uLP[15]*.78, (1.-smoothstep(0.,.18,cov.y))*.5);');
  s = s.replace(/s = mix\(s, mix\(vec3\([^)]*\), vec3\([^)]*\), pb\.z\)/, 's = mix(s, mix(uLP[11], uLP[10], pb.z)');
  s = s.replace(/vec3 edgeC = vec3\([^)]*\), midC = vec3\([^)]*\), wornC = vec3\([^)]*\);/, 'vec3 edgeC = uLP[12], midC = uLP[13], wornC = uLP[14];');
  s = s.replace(/vec3 stone = mix\(vec3\([^)]*\), vec3\([^)]*\), pb\.z\);/, 'vec3 stone = mix(uLP[10], uLP[11], pb.z);');
  s = s.replace(/vec3 stone2 = mix\(vec3\([^)]*\), vec3\([^)]*\), pc\.z\)/, 'vec3 stone2 = mix(uLP[12]*.9, uLP[14]*1.05, pc.z)');
  s = before(s, 'float side = 1.-top;', 'rc *= uLRock;\n    ');
  s = before(s, 'moss -= (1.-smoothstep(.3,1.5,above))*4.;', 'moss += uLM.x;\n    ');
  s = s.replace(/vec3 mc = mix\(vec3\([^)]*\), vec3\([^)]*\), clamp/, 'vec3 mc = mix(uLP[0], uLP[2], clamp');
  s = s.replace(/col = mix\(col, vec3\([^)]*\)\*\(\.92\+\.16\*p2\.g\)/, 'col = mix(col, uLP[15]*.85*(.92+.16*p2.g)');
  s = before(s, 'outgoingLight -= reflectedLight.directDiffuse*(1.-bDapple);', 'outgoingLight += lGlow;\n');
  return s;
}

function grassSource(src) {
  let s = groundSource(src);
  s = s.replace('if (gBio.x + gBio.y + gBio.z > 0.) dens *=', 'dens *=');
  s = swap(s, 'h *= mix(.45, 1., grow) * sc;', `h *= ${src.includes('float tallK') ? 'uLK.w' : 'uLK.z'};\n      h *= mix(.45, 1., grow) * sc;`);
  return s;
}

function patch(m, fn, U, stage) {
  if (!m || m.userData.landPatched) return;
  m.userData.landPatched = true;
  Object.assign(m.userData.u, U);
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey() + '|land-ground';
  m.customProgramCacheKey = () => key;
  m.onBeforeCompile = function (s, r) { prev.call(this, s, r); s[stage] = fn(s[stage]); };
  m.needsUpdate = true;
}

export function paintTerrain(obj, U) { obj.traverse((o) => o.material && patch(o.material, terrainSource, U, 'fragmentShader')); }
export function paintGrass(obj, U) { obj.traverse((o) => o.material && patch(o.material, grassSource, U, 'vertexShader')); }
