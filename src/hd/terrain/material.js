import { toon } from '../shared.js';
import { GROUND_GLSL, glc } from './ground.js';
import { detailTextures } from './bake.js';
import { biomeGround } from './biome.js';
import { biomeTexture } from './biome-tex.js';
import * as BG from './biome-glsl.js';
import * as MG from './massif-glsl.js';
import { KNOBS, onKnobs } from '../gfx/knobs.js';

// The ground's fade toward distant canopy follows the live grass range.
const fadeK = { value: 1 };
const tuneFade = () => { fadeK.value = 1 / Math.min(1.3, Math.max(0.25, KNOBS.dist)); };
tuneFade(); onKnobs(tuneFade);

export const GROUND_LIGHT = { ramp: 0.0, soft: 0.3, shade: 0xf4f0ff };

const HEAD = GROUND_GLSL + /* glsl */`
uniform sampler2D uPaint; uniform sampler2D uRock; uniform float uFadeK;
varying vec3 vTN;
vec3 tN; float tGloss; float tCaust;

vec3 tHash(vec2 p){ vec3 q = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q += dot(q,q.yxz+33.33); return fract((q.xxy+q.yzz)*q.zyx); }

// One scattered pebble per cell. Returns (mask, shadow, tone, light).
vec4 tPebble(vec2 p, float dens, float rmax, float aa){
  vec2 c = floor(p); vec3 h = tHash(c);
  if (h.z > dens) return vec4(0.);
  float r = rmax*(.5+.5*fract(h.x*5.13+h.z*3.7));
  vec2 o = fract(p) - (.5 + (h.xy-.5)*(1.-2.6*rmax));
  float an = h.y*6.283 + h.z*20.; vec2 ax = vec2(cos(an),sin(an));
  vec2 q = vec2(dot(o,ax), dot(o,vec2(-ax.y,ax.x))*1.25);
  q.x *= 1. + .25*(q.y/r)*(h.x-.5)*2.;
  float d = length(q)/r;
  vec2 sd = -normalize(uSunDir.xz+1e-4);
  vec2 os = o - sd*r*.45; vec2 qs = vec2(dot(os,ax), dot(os,vec2(-ax.y,ax.x))*1.25);
  float sh = 1.-smoothstep(.85,1.25,length(qs)/r);
  float m = 1.-smoothstep(1.-aa/r, 1.+aa/r, d);
  float l = dot(o/r, -sd)*.7 + (1.-d)*.5;
  return vec4(m, sh, fract(h.x*7.31+h.y*3.1), l);
}

// Rounded hanging lobes along a wall, 0..1.
float tLobe(float u){
  float r = 0.;
  for (int i = 0; i < 2; i++) {
    float sc = i == 0 ? 1.7 : 0.8; float x = u/sc + float(i)*.37; float c = floor(x);
    for (int j = -1; j <= 1; j++) {
      vec3 h = tHash(vec2(c+float(j), 11.+float(i)));
      float d = (x - (c+float(j)+.2+.6*h.x)) / (.45+.4*h.y);
      r = max(r, sqrt(max(1.-d*d,0.))*(.3+.7*h.z)*(i == 0 ? 1. : .6));
    }
  }
  return r;
}
// Rock sample on one plane. uv in meters.
struct RockS { vec2 tilt; float val; float crack; };
RockS tRockPlane(vec2 uv, vec2 dx, vec2 dy){
  const vec2 S = vec2(1./24., 1./26.);
  vec4 a = textureGrad(uRock, uv*S, dx*S, dy*S);
  vec2 S2 = S*3.1;
  vec4 b = textureGrad(uPaint, uv*S2*vec2(1.6,.7)+.37, dx*S2*vec2(1.6,.7), dy*S2*vec2(1.6,.7));
  RockS r;
  r.tilt = a.rg*2.-1.;
  r.val = a.b + (b.r-.5)*.18;
  r.crack = a.a;
  return r;
}
`;

const FRAG = /* glsl */`
{
  vec3 P = vHdW; vec2 xz = P.xz;
  vec3 dPx = dFdx(P), dPy = dFdy(P);
  float px = max(length(dPx), length(dPy));
  float dist = length(P-cameraPosition);
  vec3 N0 = normalize(vTN);
  vec2 fuv = fieldUv(xz);
  vec4 A = textureLod(uGroundM, fuv, 0.), B = textureLod(uFieldB, fuv, 0.);
  vec4 C = textureLod(uGroundC, fuv, 0.), D = textureLod(uGroundD, fuv, 0.);
  tN = N0; tGloss = 0.; tCaust = 0.;

  vec3 cov = groundCover(xz, A);
  float aa = clamp(px*1.2, .012, .2);
  vec3 w = smoothstep(-aa, aa, cov);
  // soften the sandy transition a touch
  w.y = smoothstep(-aa-.03, aa+.03, cov.y);
  float near = 1.-smoothstep(18., 45., dist);

  #define PAINT(s, o) textureGrad(uPaint, xz/(s)+(o), dPx.xz/(s), dPy.xz/(s))
  vec4 p1 = PAINT(7., vec2(0.));
  vec4 p2 = PAINT(23., vec2(.31,.57));

  vec3 col = vec3(0.);
  float above = P.y - uWaterY;

  // ---- meadow
  if (max(w.x,max(w.y,w.z)) < 1.) {
    vec3 base = groundColor(xz, B.g);
    float fade = groundFade(dist*uFadeK);
    float grassy = D.b;
    vec3 can = groundCanopy(base, B.g);
    col = mix(base, can, mix(.4, 1., fade)*grassy);
    vec4 p3 = PAINT(61., vec2(.7,.2));
    float stroke = (p1.r-.5)*mix(1.,.3,fade) + (p2.r-.5)*.8 + (p3.r-.5)*.7*fade;
    col *= 1. + stroke*.26*smoothstep(.45,.8,N0.y);
    col = mix(col, col*vec3(1.1,1.05,.88), smoothstep(.55,.75,p3.a*.6+p2.g*.4)*.6);
    col = mix(col, col*vec3(.88,.95,1.), smoothstep(.45,.3,p3.g)*.5*fade);
    // bare soil where grass was cleared away from any surface
    float bare = (1.-smoothstep(.1,.6,grassy)) * step(.3, above) * (1.-smoothstep(.15,.4,max(A.r,max(A.g,A.b))));
    col = mix(col, mix(base, ${glc(0x8a7a52)}, .45), bare*.6);
    float gust = groundGust(xz);
    col = mix(col, groundSheen(col), smoothstep(.25,1.,gust) * fade * grassy * .6);
  }

  // ---- sand
  if (w.y > 0.) {
    vec3 s = mix(${glc(0xe2c592)}, ${glc(0xf0dcae)}, smoothstep(.3,.7,p2.g));
    s *= .96 + .08*p1.g;
    // wind ripples
    float rp = dot(xz, vec2(.35,1.))*5.5 + p2.g*9. + p1.g*1.5;
    float rip = sin(rp)*.5+.5;
    float ripK = smoothstep(.35,.65,p2.a*.5+p2.g*.5) * (1.-smoothstep(.03,.12,px)) * smoothstep(.25,.6,above);
    s *= 1. + (smoothstep(.2,.9,rip)-.5)*.09*ripK;
    tN = normalize(N0 + vec3(.35,0.,1.)*cos(rp)*.12*ripK);
    // darker fringe where grass meets sand
    s = mix(s, ${glc(0xc9a877)}, (1.-smoothstep(0.,.18,cov.y))*.5);
    if (near > 0.) {
      vec4 pb = tPebble(xz*1.7+3.1, .05, .12, px*1.7);
      s *= 1.-pb.y*.18*near;
      s = mix(s, mix(${glc(0xf6ead2)}, ${glc(0xc8a888)}, pb.z)*(.9+.2*pb.w), pb.x*near);
    }
    col = mix(col, s, w.y);
  }

  // ---- dirt path
  if (w.x > 0.) {
    float wear = C.r + (p2.g-.5)*.5 + (p1.a-.5)*.25;
    float worn = smoothstep(.35,.75,wear);
    vec3 edgeC = ${glc(0xb28e62)}, midC = ${glc(0xccaa7a)}, wornC = ${glc(0xe0c496)};
    vec3 d = mix(edgeC, midC, smoothstep(-.05,.4,wear));
    d = mix(d, wornC, worn*.85);
    // broad painted mottling
    float mot = smoothstep(.42,.5,p1.g*.6+p2.a*.4);
    d *= mix(vec3(.95,.92,.9), vec3(1.03,1.02,1.), mot);
    d *= .97 + .06*p1.a;
    // contact shade right under the grass lip
    d *= mix(vec3(.78,.72,.74), vec3(1.), smoothstep(0.,.12,cov.x));
    if (near > 0.) {
      float cl = smoothstep(.35,.7,p2.g*.6+p1.g*.4);
      float dens = mix(.3,.06,worn)*(.25+1.5*cl);
      vec4 pb = tPebble(xz*1.8, dens*.8, .17, px*1.8);
      vec4 pc = tPebble(mat2(.8,.6,-.6,.8)*xz*5.+7., dens*1.3, .2, px*5.);
      d *= 1. - max(pb.y, pc.y*.8)*.28*near;
      vec3 stone = mix(${glc(0xa89480)}, ${glc(0xe2d0b2)}, pb.z);
      stone *= mix(.86, 1.1, smoothstep(-.4,.5,pb.w));
      vec3 stone2 = mix(${glc(0xa58c6c)}, ${glc(0xe0ccaa)}, pc.z)*mix(.88,1.08,smoothstep(-.4,.5,pc.w));
      d = mix(d, stone2, pc.x*near*.85);
      d = mix(d, stone, pb.x*near);
    }
    col = mix(col, d, w.x);
    tN = normalize(mix(tN, N0, w.x));
  }

  // ---- cliff rock
  if (w.z > 0.) {
    // Multi-planar projection: four vertical planes 45 degrees apart plus the ground plane,
    // so walls at any heading keep their proportions.
    float top = smoothstep(.62,.8,N0.y);
    float head = atan(N0.z, N0.x+1e-6)/0.7853982;
    float k0 = floor(head), kf = head-k0;
    // narrow, noise-offset handoff between neighbouring planes
    float kb = smoothstep(.4,.6,kf + (textureLod(uNoise, vec2(P.y/9., (P.x+P.z)/9.), 0.).r-.5)*.3);
    vec3 tilt = vec3(0.); vec2 t2 = vec2(0.); float val = 0., crack = 0., wsum = 0., lobe = 0.;
    for (int i = 0; i < 2; i++) {
      float wi = (i == 0 ? 1.-kb : kb)*(1.-top);
      if (wi < .01) continue;
      float kk = mod(k0+float(i), 4.);
      float an = kk*0.7853982; vec2 ax = vec2(-sin(an), cos(an));
      vec2 off = vec2(kk*7.3, kk*3.1);
      RockS r = tRockPlane(vec2(dot(xz,ax),P.y)+off, vec2(dot(dPx.xz,ax),dPx.y), vec2(dot(dPy.xz,ax),dPy.y));
      tilt += vec3(ax.x*r.tilt.x, r.tilt.y, ax.y*r.tilt.x)*wi; t2 += r.tilt*wi; val += r.val*wi; crack += r.crack*wi; wsum += wi;
      lobe += tLobe(dot(xz,ax)+off.x)*wi;
    }
    if (top > .01) { RockS r = tRockPlane(xz+5.1, dPx.xz, dPy.xz); tilt += vec3(r.tilt.x, 0., r.tilt.y)*top; t2 += r.tilt*top; val += r.val*top; crack += r.crack*top; wsum += top; lobe += .5*top; }
    wsum = 1./max(wsum,1e-3); tilt *= wsum; t2 *= wsum; val *= wsum; crack *= wsum; lobe *= wsum;

    // strata follow world height so they wrap around every face
    float warp = textureLod(uNoise, xz/70., 0.).r;
    float sy = P.y*.36 + warp*.9 + dot(xz,vec2(.02,.012)) + (val-.5)*.12;
    float layer = floor(sy), f = fract(sy);
    vec3 lh = tHash(vec2(layer, 3.7));
    vec3 warm = ${glc(0xae9f8f)}, cool = ${glc(0x94939a)}, ochre = ${glc(0xb99a80)};
    vec3 rc = mix(cool, warm, smoothstep(.1,.55,lh.y));
    rc = mix(rc, ochre, smoothstep(.65,.95,lh.z)*.65);
    rc = mix(rc, ${glc(0xa29a93)}, .3);
    float side = 1.-top;
    float brk = smoothstep(.3,.6,textureLod(uNoise, vec2((P.x+P.z)/25., layer*.173), 0.).g);
    float strat = (.35+.65*lh.x) * side * (.35+.65*brk);
    float lip = smoothstep(.86,.96,f);
    float under = 1.-smoothstep(0.,.12,f);
    tilt.y += (lip*.6 - under*.5)*strat;
    rc *= mix(1., .88+.2*smoothstep(0.,1.,f), strat);
    float seam = (1.-smoothstep(0., .025+px*.3, min(f,1.-f))) * strat;
    float f2 = fract(sy*(2.+floor(lh.y*3.))+lh.z);
    rc *= 1. - .06*smoothstep(.85,.95,f2)*strat*step(.4,lh.x)*(1.-smoothstep(.05,.2,px));

    rc *= .78 + .44*val;
    rc = mix(rc, rc*vec3(.62,.58,.68), clamp(crack*.7+seam*.55,0.,1.));
    vec2 ext = textureLod(uGroundE, fuv, 0.).rg;
    float foot = max(P.y-ext.y,0.), depth = max(ext.x-P.y,0.);
    rc *= mix(vec3(.82,.82,.92), vec3(1.06,1.03,1.), smoothstep(0.,7.,foot));
    // painted facet contrast in the plane of the face, so every wall reads as chiseled
    float lat = t2.x;
    float fs = lat*.8 + t2.y*.9;
    float fstep = smoothstep(-.45,-.2,fs)*.5 + smoothstep(.1,.35,fs)*.5;
    rc *= mix(vec3(.74,.73,.86), vec3(1.12,1.08,1.02), mix(fstep, clamp(fs+.5,0.,1.), .35));

    // moss: upward faces and drips hanging from the lip
    float drip = smoothstep(.35,.7,textureLod(uNoise, xz/50.+.3, 0.).r);
    float dripLen = .4 + drip*1.2 + lobe*(.6+1.8*drip);
    float mossTop = dripLen - depth - (val-.5)*.6;
    float mossUp = (N0.y - .7 + (p2.g-.5)*.25)*5.;
    float moss = max(mossTop, mossUp);
    moss -= (1.-smoothstep(.3,1.5,above))*4.;
    float mm = smoothstep(0., .1+px, moss);
    rc *= 1.-.28*smoothstep(-.6, 0., moss)*(1.-mm);
    vec3 mc = mix(${glc(0x467c36)}, ${glc(0x8cb043)}, clamp(.75 - depth*.35 + (val-.5)*1.8 + fstep*.25, 0., 1.));
    mc = mix(mc, groundCanopy(groundColor(xz,0.),0.), .5);
    rc = mix(rc, mc, mm);
    col = mix(col, rc, w.z);
    tN = normalize(mix(tN, normalize(mix(normalize(N0+tilt*.6), N0+vec3(0.,.6,0.), mm*.7)), w.z));
  }

  // submerged ground that carries no surface mask turns to silt
  col = mix(col, ${glc(0xcbb48a)}*(.92+.16*p2.g), (1.-smoothstep(-.6,.05,above))*(1.-max(w.y,w.z)));
  // ---- wet shoreline and underwater bed
  float wetH = above + (p2.g-.5)*.1 + (p1.g-.5)*.03;
  float wet = 1.-smoothstep(.12, .3, wetH);
  float soak = 1.-smoothstep(.0, .1, wetH);
  vec3 wetC = col*mix(vec3(.66,.6,.58), vec3(.55,.5,.5), soak);
  float bed = 1.-smoothstep(-.5, -.05, above);
  wetC = mix(wetC, col*vec3(.82,.84,.8), bed);
  col = mix(col, wetC, wet);
  tGloss = wet*(1.-bed*.8)*(.5+.5*soak);

  if (above < 0.) {
    float dep = -above;
    vec2 cp = xz + uSunDir.xz*dep*.5;
    vec2 wob = vec2(sin(xz.y*1.7+uTime*1.1), cos(xz.x*1.5+uTime*.9))*.1;
    const float S1 = 1./5., S2 = 1./6.7;
    float c1 = textureGrad(uPaint, (cp+wob)*S1 + uTime*vec2(.04,.025), dPx.xz*S1, dPy.xz*S1).b;
    float c2 = textureGrad(uPaint, mat2(.8,.6,-.6,.8)*(cp-wob)*S2 - uTime*vec2(.035,.03), dPx.xz*S2, dPy.xz*S2).b;
    float cs = max(min(c1,c2)*1.6, (c1+c2)*.55);
    tCaust = smoothstep(.35,1.,cs) * smoothstep(.02,.35,dep) * (1.-smoothstep(2.5,7.,dep)) * (.45+.75*smoothstep(.3,.7,p2.g));
    col = mix(col, col*vec3(.8,.95,1.), smoothstep(1.,6.,dep));
  }

  // ambient occlusion from the field and terrain cavities
  float cav = C.a*2.-1.;
  col *= mix(.62, 1., smoothstep(.4,1.,A.a)) * (1. + clamp(cav,-1.,.5)*.18);
  diffuseColor.rgb = col;
}
`;

const OUT = /* glsl */`
{
  vec3 V = normalize(cameraPosition-vHdW);
  if (tGloss > 0.) {
    vec3 H = normalize(V+uSunDir);
    float s = pow(max(dot(tN,H),0.), 60.);
    float fr = pow(1.-max(dot(tN,V),0.), 4.);
    outgoingLight += tGloss*(uSunCol*s*.5*hdShadow + uSkyHorizon*fr*.22);
  }
  outgoingLight += diffuseColor.rgb*uSunCol*vec3(.9,1.05,1.)*tCaust*.7*hdShadow;
}
`;

let biomeSrc;
function biomeSource() {
  if (biomeSrc) return biomeSrc;
  const ins = (s, at, code, after = true) => { if (!s.includes(at)) throw new Error('terrain: ' + at); return s.replace(at, after ? at + code : code + at); };
  let f = FRAG;
  f = ins(f, 'tN = N0; tGloss = 0.; tCaust = 0.;', BG.BIOME_PRE);
  f = ins(f, '(1.-smoothstep(.15,.4,max(A.r,max(A.g,A.b))));', '\n    bare *= 1.-gFar;');
  f = ins(f, 'float gust = groundGust(xz);', BG.BIOME_MEADOW, false);
  f = ins(f, 'col = mix(col, s, w.y);', BG.BIOME_SAND, false);
  f = ins(f, 'col = mix(col, d, w.x);', BG.BIOME_PATH, false);
  f = ins(f, 'float side = 1.-top;', BG.BIOME_ROCK, false);
  f = ins(f, 'moss -= (1.-smoothstep(.3,1.5,above))*4.;', BG.BIOME_MOSS, false);
  f = ins(f, 'rc = mix(rc, mc, mm);', BG.BIOME_MOSSC, false);
  f = ins(f, '// submerged ground', BG.BIOME_PAVE, false);
  return (biomeSrc = { head: biomeGround(HEAD) + 'uniform float gFar;\n' + BG.BIOME_HEAD, frag: f });
}

const LOD_N = '{ vec2 q = D.rg*2.-1.; N0 = normalize(vec3(q.x, sqrt(max(1.-dot(q,q),.02)), q.y)); }\n  tN = N0;';

/** Variant of the biome material for chunks that carry a massif (see massif.js). */
export function massifMaterial(G, M) {
  const T = detailTextures(), S = biomeSource();
  const ins = (s, at, code) => { if (!s.includes(at)) throw new Error('terrain: ' + at); return s.replace(at, code); };
  let f = ins(S.frag, 'tN = N0;', LOD_N);
  f = ins(f, 'float near = 1.-smoothstep(18., 45., dist);', MG.MASSIF_PRE + 'float near = 1.-smoothstep(18., 45., dist);');
  // the ordinary cliff pattern is only needed where the massif fades out
  f = ins(f, 'if (wi < .01) continue;', 'if (wi < .01 || mK > .99) continue;');
  f = ins(f, 'if (top > .01) {', 'if (top > .01 && mK <= .99) {');
  f = ins(f, 'col *= mix(.62, 1., smoothstep(.4,1.,A.a)) * (1. + clamp(cav,-1.,.5)*.18);', 'cav *= 1.-mW;\n  col *= mix(.62, 1., smoothstep(.4,1.,A.a)) * (1. + clamp(cav,-1.,.5)*.18);');
  f = ins(f, 'col = mix(col, rc, w.z);', MG.MASSIF_ROCK + 'col = mix(col, rc, w.z);');
  f = ins(f, 'mm*.7)), w.z));', 'mm*.7)), w.z));\n    tN = normalize(mix(tN, mN, mK*w.z));');
  return toon({
    ...GROUND_LIGHT, key: 'env-terrain-massif',
    uniforms: { ...G.uniforms, uFadeK: fadeK, ...M.uniforms, uPaint: { value: T.paint }, uRock: { value: T.rock }, uLitter: { value: biomeTexture() }, gFar: { value: G.far ? 1 : 0 } },
    vhead: 'varying vec3 vTN;', vert: 'vTN = normalize(mat3(modelMatrix)*objectNormal);',
    fhead: S.head + MG.MASSIF_HEAD, frag: f,
    fnorm: 'normal = normalize((viewMatrix*vec4(tN,0.)).xyz);',
    outc: 'outgoingLight -= reflectedLight.directDiffuse*(1.-bDapple*mShade);\noutgoingLight += mFill*(1.-hdLit*.8);\noutgoingLight = mix(outgoingLight, mix(vec3(dot(outgoingLight,vec3(.3,.55,.15))), outgoingLight, .55)*vec3(1.04,1.02,.98), mW*(1.-hdLit));\n' + OUT,
  });
}

export function terrainMaterial(G) {
  const T = detailTextures();
  if (G.biome) {
    const S = biomeSource();
    return toon({
      ...GROUND_LIGHT,
      key: 'env-terrain-biome' + (G.lod ? '-lod' : ''),
      uniforms: { ...G.uniforms, uFadeK: fadeK, uPaint: { value: T.paint }, uRock: { value: T.rock }, uLitter: { value: biomeTexture() }, gFar: { value: G.far ? 1 : 0 } },
      vhead: 'varying vec3 vTN;',
      vert: 'vTN = normalize(mat3(modelMatrix)*objectNormal);',
      fhead: S.head,
      // coarse chunks keep the full-resolution normals stored per texel
      frag: G.lod ? S.frag.replace('tN = N0;', LOD_N) : S.frag,
      fnorm: 'normal = normalize((viewMatrix*vec4(tN,0.)).xyz);',
      outc: 'outgoingLight -= reflectedLight.directDiffuse*(1.-bDapple);\n' + OUT,
    });
  }
  return toon({
    ...GROUND_LIGHT,
    key: 'terrain-v1',
    uniforms: { ...G.uniforms, uFadeK: fadeK, uPaint: { value: T.paint }, uRock: { value: T.rock } },
    vhead: 'varying vec3 vTN;',
    vert: 'vTN = normalize(mat3(modelMatrix)*objectNormal);',
    fhead: HEAD,
    frag: FRAG,
    fnorm: 'normal = normalize((viewMatrix*vec4(tN,0.)).xyz);',
    outc: OUT,
  });
}
