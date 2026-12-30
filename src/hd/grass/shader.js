import * as THREE from 'three';
import { toon } from '../shared.js';
import { GROUND_GLSL } from '../terrain/ground.js';
import { GROUND_LIGHT } from '../terrain/material.js';
import { biomeGround } from '../terrain/biome.js';

const VHEAD = GROUND_GLSL + /* glsl */`
attribute vec4 aRoot;   // xy local root, z rank, w seed
attribute vec4 aClump;  // xy clump center (local), z outward angle, w clump seed
#ifdef USE_BATCHING
// one sub-draw per tile (see compact.js)
#if ! defined( GL_ANGLE_multi_draw )
#define gl_DrawID _gl_DrawID
uniform int _gl_DrawID;
#endif
uniform highp sampler2D batchingTexture;
vec4 aTile;
#else
attribute vec4 aTile; // xy origin, z reference height, w quarter turns
#endif
uniform vec2 uGKnob;    // x density, y inverse range scale
uniform vec3 uGCam; uniform float uGTile;
uniform vec4 uGLod;     // x full-density radius, y falloff power, z range, w max widening
uniform vec4 uGMorph;   // x morph start, y morph end, z target segments (0 none)
uniform vec4 uGWave;    // xyz center, w radius (smoothed)
uniform vec2 uGWaveK;   // x strength, y arena flag
varying vec3 vGCol;
varying vec4 vGAux;     // x side, y t, z sheen, w translucency
vec3 gPos; float gOn;
vec2 gRot(vec2 p, float r){ float T = uGTile; return r < .5 ? p : r < 1.5 ? vec2(T-p.y,p.x) : r < 2.5 ? vec2(T)-p : vec2(p.y,T-p.x); }

vec4 gHash(vec2 p){ vec4 q = fract(vec4(p.xyxy)*vec4(.1031,.1030,.0973,.1099)); q += dot(q,q.wzxy+33.33); return fract((q.xxyz+q.yzzw)*q.zywx); }

// Curve of a blade: returns offset from root for parameter t.
vec3 gCurve(float t, float h, vec2 bend, float arch){
  float b = min(length(bend), 1.3);
  float up = h*t*(1. - .42*b*b*t) ;
  up += arch*h*(.3*t - .9*t*t*t);
  vec2 o = bend*h*(t*t*(1.-arch) + arch*(.35*t+.65*t*t));
  return vec3(o.x, max(up, .02*t), o.y);
}
`;

const prof = (tall) => tall
  ? 'float gProf(float t){ return (.7 + .6*sin(min(t*1.4,1.)*1.5708)) * pow(max(1.-t,0.), .7); }'
  : 'float gProf(float t){ return (1.-t)*(1.+.6*t); }';

const body = (tall) => /* glsl */`
{
  gPos = vec3(0.); gOn = 0.; vGCol = vec3(0.); vGAux = vec4(0.); objectNormal = vec3(0.,1.,0.);
  vec2 root = aTile.xy + gRot(aRoot.xy, aTile.w);
  vec2 cc = aTile.xy + gRot(aClump.xy, aTile.w);
  float side = position.x, t = position.y;
  vec2 rel = root - uFieldRect.xy;
  float dist = length(vec3(root.x, aTile.z, root.y) - uGCam);
  float keep = min(1., pow(uGLod.x/max(dist,uGLod.x), uGLod.y))*uGKnob.x;
  float vis = clamp((keep*1.25 - aRoot.z)/(.25*keep), 0., 1.);
  vis *= 1.-smoothstep(uGLod.z*.8, uGLod.z, dist);
  if (vis > 0. && rel.x > 0. && rel.y > 0. && rel.x < uFieldRect.z && rel.y < uFieldRect.w) {
    vec2 fuv = fieldUv(root);
    vec4 B = textureLod(uFieldB, fuv, 0.);
    vec4 D = textureLod(uGroundD, fuv, 0.);
    float dens = D.b;
    vec4 A = textureLod(uGroundM, fuv, 0.);
    ${tall ? 'if (B.g < .08) dens = 0.;' : ''}
    if (dens > .01) {
      if (max(A.r,max(A.g,A.b)) > .1) {
        vec3 cov = groundCover(root, A);
        dens *= 1.-smoothstep(-.12, .02, max(cov.x,max(cov.y,cov.z)));
      }
    }
    vec4 h4 = gHash(root*1.37 + aRoot.w*17.);
    float y0 = fieldH(root);
    ${tall ? `
    vec4 hc = gHash(cc*.731 + aClump.w*31.);
    float tallK = smoothstep(.12, .6, B.g + (hc.x-.5)*.3);
    dens *= tallK;
    ` : `
    dens *= 1.-.55*smoothstep(.4,.9,B.g);
    `}
    float grow = clamp((dens*1.3 - h4.w*.9)/.4, 0., 1.);
    float sc = vis*grow;
    if (sc > .001) {
      vec3 gn = vec3(D.r*2.-1., 0., D.g*2.-1.); gn.y = sqrt(max(1.-dot(gn.xz,gn.xz), .05));
      vec4 nz = textureLod(uNoise, root/11., 0.);
      float gust = groundGust(root);
      vec2 wd = uWind.xy;
      float arenaK = uGWaveK.y * (1.-smoothstep(10., 17., length(root)));
      float ang, h, wid, lean, arch;
      ${tall ? `
      ang = aClump.z + (hc.y)*6.283;
      h = (.8 + .35*hc.z) * (.75+.4*h4.x) * mix(.6,1.,tallK);
      h *= 1.-arenaK;
      wid = .09 + .04*h4.y;
      lean = .18 + .5*h4.z*h4.z + .1;
      h *= 1.12-.3*h4.z;
      arch = .15 + .35*h4.z;
      ` : `
      ang = aClump.z + aTile.w*1.5708 + (h4.x-.5)*2.2;
      h = (.2 + .16*h4.y) * (.75+.55*nz.g) * (.85+.3*aClump.w);
      h *= mix(1., .5, arenaK);
      wid = (.03 + .016*h4.z)*mix(1., .8, arenaK);
      lean = .12 + .3*fract(h4.x*13.7);
      arch = 0.;
      `}
      h *= mix(.45, 1., grow) * sc;
      float widen = min(uGLod.w, inversesqrt(keep));
      wid *= widen * mix(.3,1.,vis) * mix(.6,1.,grow);

      vec2 face = vec2(cos(ang), sin(ang));
      vec2 bend = face*lean;
      // wind
      float ph = dot(root, wd)*1.3 + h4.y*2.;
      float sway = sin(uTime*2.2 - ph)*.5 + sin(uTime*3.7 - ph*1.7 + h4.z*3.)*.25;
      float ws = min(uWind.z, 1.5);
      float wk = ${tall ? '.5' : '1.'};
      float gk = smoothstep(.25,1.,gust);
      bend += wd*((.06 + .06*sway)*ws + gk*.7)*wk;
      bend += vec2(-wd.y, wd.x)*sway*.05*ws;

      // actors push blades aside
      float flat_ = 0., waveF = 0.;
      for (int i = 0; i < 4; i++) {
        vec4 pu = uPushers[i];
        if (pu.w <= 0.) continue;
        vec2 o = root - pu.xz; float d = length(o);
        float k = (1.-smoothstep(pu.w*.35, pu.w*1.15, d)) * (1.-smoothstep(1., 2.5, abs(pu.y-y0)));
        bend = mix(bend, o/max(d,1e-3)*1.05, k);
        flat_ = max(flat_, k);
      }
      // shockwave
      if (uGWaveK.x > 0.) {
        vec2 o = root - uGWave.xz; float d = length(o);
        float behind = uGWave.w - d;
        float trail = 4. + uGWave.w*.5;
        float k = smoothstep(-.8, .3, behind) * mix(.5, 1., 1.-smoothstep(1., trail, behind)) * uGWaveK.x;
        bend = mix(bend, o/max(d,1e-3)*1.25, k);
        h *= 1.-.45*k;
        flat_ = max(flat_, k);
        waveF = k*(1.-smoothstep(0., 3.5, behind));
      }
      float bl = length(bend); if (bl > 1.25) bend *= 1.25/bl;

      vec3 toCam = uGCam - vec3(root.x,y0,root.y);
      float cd = length(toCam);
      // keep the lens clear
      float clr = smoothstep(.4, 1.6, cd);
      ${tall ? `
      if (uCut.w > 0.) {
        vec3 ax = uCut.xyz - uGCam; float L = max(length(ax),1e-3); ax /= L;
        vec3 r = -toCam + vec3(0.,.5,0.); float s = dot(r,ax);
        float off = length(r-ax*s);
        clr *= 1. - .6*(1.-smoothstep(.6,1.8,off))*step(0.,s)*(1.-smoothstep(L-2.5,L-1.,s));
      }` : ''}
      h *= clr; wid *= clr;

      // width axis, turned partly toward the viewer
      vec2 vdir = toCam.xz/max(length(toCam.xz),1e-3);
      vec2 vr = vec2(-vdir.y, vdir.x);
      vec2 wa = vec2(-face.y, face.x);
      if (dot(wa,vr) < 0.) wa = -wa;
      wa = normalize(mix(wa, vr, ${tall ? '.35' : '.55'}) + 1e-4);

      vec3 off3 = gCurve(t, h, bend, arch);
      float prof = gProf(t);
      if (uGMorph.z > 0.) {
        float m = smoothstep(uGMorph.x, uGMorph.y, dist);
        float s0 = floor(t*uGMorph.z)/uGMorph.z, s1 = min(s0+1./uGMorph.z, 1.);
        vec3 lin3 = mix(gCurve(s0,h,bend,arch), gCurve(s1,h,bend,arch), (t-s0)*uGMorph.z);
        off3 = mix(off3, lin3, m);
        prof = mix(prof, mix(gProf(s0), gProf(s1), (t-s0)*uGMorph.z), m);
      }
      ${tall ? '' : 'if (uGMorph.w > .5) prof = 1.-t;'}
      vec3 w3 = vec3(wa.x, ${tall ? '(h4.y-.5)*1.2*t + .25' : '0.'}, wa.y);
      gOn = 1.; gPos = vec3(root.x, y0-.03, root.y) + off3 + w3*side*wid*prof;

      // shading normal: mostly the ground normal
      vec3 bn = normalize(vec3(face.x, .6, face.y) + vec3(bend.x,0.,bend.y)*.5);
      objectNormal = normalize(mix(gn, bn, ${tall ? '.35' : '.18'}*t));

      vec3 base = groundColor(root, B.g);
      float fade = groundFade(dist*uGKnob.y);
      vec3 col; float sheen;
      ${tall ? `
      vec3 mid = G_TALL_MID*(.85+.3*hc.w);
      mid = mix(mid, mid*vec3(.8,.98,1.2), smoothstep(.5,0.,hc.x)*.6);
      mid = mix(mid, mid*vec3(1.25,1.08,.8), smoothstep(.5,1.,hc.x)*.6);
      vec3 tip = mix(G_TALL_TIP, mid*1.7, .3*h4.y);
      col = mix(mix(base, base*.75, smoothstep(0.,.1,t)), mid, smoothstep(.1,.6,t));
      col = mix(col, tip, smoothstep(.55,1.,t)*(.65+.35*h4.z));
      col = mix(col, groundCanopy(base,B.g), smoothstep(uGLod.z*.6,uGLod.z,dist)*.7);
      sheen = gk*smoothstep(.3,1.,t)*.6;
      ` : `
      vec3 tip = groundTip(base)*(.9+.2*(h4.z*.4+aClump.w*.6));
      tip = mix(tip, tip*vec3(1.12,1.05,.85), step(.85,h4.w)*.7);
      col = mix(mix(base, groundCanopy(base,B.g), .3), tip, smoothstep(0.,1.,t));
      col = mix(col, groundCanopy(base,B.g), max(fade, smoothstep(12.,40.,dist)*.45));
      sheen = gk*smoothstep(.15,.9,t);
      `}
      sheen = max(sheen, flat_*.8*smoothstep(0.,.8,t));
      col = mix(col, groundSheen(col), sheen*mix(1.,.8,fade));
      col = mix(col, groundSheen(col)*1.15, waveF*.7*smoothstep(0.,.7,t));
      col *= mix(.62, 1., smoothstep(.4,1.,A.a));
      vGCol = col;
      vGAux = vec4(side, t, max(sheen*(1.-fade), waveF*t), ${tall ? '1.' : '.6'}*t*(1.-.7*fade));
    }
  }
}
`;

const FHEAD = /* glsl */`
varying vec3 vGCol; varying vec4 vGAux;
`;
const frag = (tall) => /* glsl */`
diffuseColor.rgb = vGCol;
${tall ? `
{ float s = abs(vGAux.x);
  // painted midrib and a lit/shaded half
  diffuseColor.rgb *= mix(.88, 1.08, smoothstep(-.2,.2,vGAux.x));
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*1.35+.01, (1.-smoothstep(.04,.14,s))*.6*(1.-vGAux.y*.6));
}` : ''}
`;
const OUT = /* glsl */`
#if NUM_SUN_LIGHTS > 0
{
  vec3 V = normalize(cameraPosition-vHdW);
  float back = pow(max(dot(V,-uSunDir)*.5+.5,0.), 4.);
  outgoingLight += diffuseColor.rgb*uSunCol*(back*.45*vGAux.w + vGAux.z*.18)*hdShadow;
}
#endif
`;

const BHEAD = biomeGround(VHEAD) + '\nvarying float vGDap;\n';
const swap = (s, a, b) => { if (!s.includes(a)) throw new Error('grass: ' + a); return s.replace(a, b); };
function biomeBody(tall) {
  let s = 'vGDap = 1.;\n' + body(tall);
  s = swap(s, 'vGCol = col;', 'vGCol = col; vGDap = groundDapple(vec3(root.x,y0,root.y));');
  s = swap(s, 'vec4 h4 = gHash(root*1.37 + aRoot.w*17.);', `vec4 h4 = gHash(root*1.37 + aRoot.w*17.);
    if (dens > .01) groundBiome(root);
    dens *= 1.-smoothstep(.2,.45,gBio.w);
    ${tall ? '' : 'if (gBio.x + gBio.y + gBio.z > 0.) dens *= 1.-.92*groundOpen()*(1.-smoothstep(.15,.6,B.g));'}`);
  s = swap(s, 'h *= mix(.45, 1., grow) * sc;', tall
    ? 'h *= 1. + .08*gBio.x; wid *= 1. + .25*gBio.x - .2*gBio.y; arch += .12*gBio.x;\n      h *= mix(.45, 1., grow) * sc;'
    : 'h *= 1. - .15*gBio.x + .3*gBio.y - .1*gBio.z; wid *= 1. + .3*gBio.x;\n      h *= mix(.45, 1., grow) * sc;');
  if (tall) {
    s = swap(s, 'vec3 mid = G_TALL_MID*', 'vec3 mid = groundTallMid()*');
    s = swap(s, 'vec3 tip = mix(G_TALL_TIP,', 'vec3 tip = mix(groundTallTip(),');
  } else {
    s = swap(s, 'col = mix(mix(base, groundCanopy(base,B.g), .3)', 'tip = mix(tip, tip*vec3(1.1,.78,.7), gBio.y*step(.7,aClump.w)*.8);\n      col = mix(mix(base, groundCanopy(base,B.g), .3)');
  }
  return s;
}

export function grassMaterial(G, uniforms, tall) {
  let src = G.biome ? biomeBody(tall) : body(tall), head = G.biome ? BHEAD : VHEAD;
  if (G.clip) {
    // uGClip: rectangle; uGClipIn 1 keeps blades inside it, -1 keeps them outside
    head += '\nuniform vec4 uGClip; uniform float uGClipIn;\n';
    src = swap(src, 'if (vis > 0. && rel.x > 0.', 'if ((all(greaterThanEqual(root,uGClip.xy)) && all(lessThan(root,uGClip.zw))) != (uGClipIn > 0.)) vis = 0.;\n  if (vis > 0. && rel.x > 0.');
  }
  const m = toon({
    ...GROUND_LIGHT,
    key: (tall ? 'grass-tall-v1' : 'grass-v1') + (G.biome ? '-env-biome' : '') + (G.clip ? '-clip' : ''),
    side: THREE.DoubleSide, keepNormal: true,
    uniforms: { ...G.uniforms, ...uniforms },
    vhead: head + prof(tall), vnorm: src, vert: 'transformed = gPos;',
    fhead: FHEAD + (G.biome ? 'varying float vGDap;' : ''), frag: frag(tall),
    outc: G.biome ? 'outgoingLight -= reflectedLight.directDiffuse*(1.-vGDap);\n' + OUT.replace('*hdShadow;', '*hdShadow*vGDap;') : OUT,
  });
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    prev(s, r);
    s.vertexShader = s.vertexShader
      .replace('#include <batching_pars_vertex>', '#ifdef USE_BATCHING\n#define G_TILED\n#undef USE_BATCHING\n#endif')
      .replace(/void main\(\)\s*\{/, 'void main(){\n#ifdef G_TILED\naTile = texelFetch(batchingTexture, ivec2(gl_DrawID % 64, gl_DrawID / 64), 0);\n#endif')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nif (gOn < .5) gl_Position = vec4(2.,2.,2.,1.);');
  };
  return m;
}
