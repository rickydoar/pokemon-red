import * as THREE from 'three';
import { toon } from '../../../../../hd/shared.js';
import { detailTextures } from '../../../../../hd/terrain/bake.js';
import { surfaceArray } from '../../../../../hd/town/tex.js';
import { LIGHT_GLSL } from '../../../../../hd/cave/light.js';
import { CUT_GLSL, glc, crystalMat } from '../../../../../hd/cave/mats.js';

// Surfaces of the burrow: layered soil, trodden earth and the props that stand on it.

// Extra fx codes for the prop kit, shared with src/hd/cave/mats.js where they overlap.
export const GLOW = { blink: 7, screen: 8, soft: 9, gold: 10, root: 11, dark: 12 };

export function uniforms() {
  return {
    uCvCut: { value: new THREE.Vector4(0, 0, 0, -1) }, uCvCutR: { value: 1 },
    uCvFollow: { value: new THREE.Vector4(0, 0, 0, 1) }, uCvFollowC: { value: new THREE.Color(0, 0, 0) },
    uCvKey: { value: 0.62 }, uCvGem: { value: 1 },
    uFlash: { value: new THREE.Vector4(0, 0, 0, 0) }, // xyz centre, w strength
    uFlashR: { value: 0 },
    uGate: { value: 1 }, // 1 when the west exit is open
    uGateAt: { value: new THREE.Vector3() },
    uVeil: { value: 0 }, // 1 while Glimmer Hollow lies in the dark
  };
}

// Glimmer Hollow stays dim until someone walks down its passage.
const VEIL = /* glsl */`
uniform float uVeil;
float dgVeil(vec3 p, float low){
  float m = (1.-smoothstep(9., 15., distance(p.xz, vec2(-31.5, -31.)))) * (1.-smoothstep(-22., -17., p.z));
  return mix(1., low, m*uVeil);
}
`;

const LIGHT = LIGHT_GLSL + CUT_GLSL + VEIL + /* glsl */`
uniform vec4 uFlash; uniform float uFlashR; uniform float uGate; uniform vec3 uGateAt;
vec3 dgLight(vec3 p, vec3 n){
  vec3 B = cvBaked(p, n);
  if (uGate < 1.) { float g = 1.-smoothstep(4., 13., distance(p.xz, uGateAt.xz)); B *= mix(1., .45, g*(1.-uGate)); }
  if (uFlash.w > 0.) {
    vec3 v = uFlash.xyz-p; float d = length(v);
    float f = (1.-smoothstep(uFlashR*.3, uFlashR, d)) * uFlash.w;
    float ring = exp(-abs(d-uFlashR*.85)*.5)*uFlash.w;
    B += vec3(1., .93, .72)*(f*2.6+ring*2.)*(.45+.55*max(dot(n, v/max(d,1e-3)),0.));
  }
  return B;
}
`;

const EARTH_HEAD = LIGHT + /* glsl */`
uniform sampler2D uPaint; uniform sampler2D uZone; uniform vec4 uZoneBox;
varying vec3 vN; varying vec4 vD;
vec3 eN; float eOcc; float eGlint; float eGlow; float eFl;
vec3 eHash(vec2 p){ vec3 q = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q += dot(q,q.yxz+33.33); return fract((q.xxy+q.yzz)*q.zyx); }

// x mask, y contact shadow, z tone, w light
vec4 ePebble(vec2 p, float dens, float rmax, float aa){
  vec2 c = floor(p); vec3 h = eHash(c);
  if (h.z > dens) return vec4(0.);
  float r = rmax*(.45+.55*fract(h.x*5.13+h.z*3.7));
  vec2 o = fract(p) - (.5 + (h.xy-.5)*(1.-2.4*rmax));
  float an = (h.y-.5)*1.2; vec2 ax = vec2(cos(an),sin(an));
  vec2 q = vec2(dot(o,ax), dot(o,vec2(-ax.y,ax.x))*1.35);
  float d = length(q)/r;
  vec2 os = o - vec2(-.15,-.4)*r; vec2 qs = vec2(dot(os,ax), dot(os,vec2(-ax.y,ax.x))*1.35);
  float sh = 1.-smoothstep(.8,1.45,length(qs)/r);
  float m = 1.-smoothstep(1.-aa/r, 1.+aa/r, d);
  return vec4(m, sh, fract(h.x*7.31+h.y*3.1), clamp(dot(o/r, vec2(.5,.8))*.5+.5,0.,1.));
}

vec3 eStrata(float i){
  float k = mod(i, 7.);
  if (k < .5) return ${glc(0xc08c60)};
  if (k < 1.5) return ${glc(0xdcb68a)};
  if (k < 2.5) return ${glc(0xb0704c)};
  if (k < 3.5) return ${glc(0x845a44)};
  if (k < 4.5) return ${glc(0xcc9e6e)};
  if (k < 5.5) return ${glc(0xb87c58)};
  return ${glc(0x98725a)};
}

// Three parallel claw gouges. x = groove, y = lit lip.
vec2 eClaw(vec2 p, float dens){
  vec2 c = floor(p); vec3 h = eHash(c+17.);
  if (h.z > dens) return vec2(0.);
  vec2 o = fract(p)-.5-(h.xy-.5)*.2;
  float an = (h.x < .5 ? .55 : -.55) + (h.y-.5)*.5;
  vec2 ax = vec2(cos(an), sin(an));
  vec2 q = vec2(dot(o,ax), dot(o,vec2(-ax.y,ax.x)));
  q.x += q.y*q.y*1.6;
  float g = 0., lip = 0.;
  for (int i = -1; i <= 1; i++) {
    float fi = float(i);
    float L = .24 - abs(fi)*.05;
    float t = clamp(q.y/L, -1., 1.);
    float w = .034*(1.-t*t)+.002;
    float dx = q.x - fi*.1;
    float inside = step(abs(q.y), L);
    g = max(g, (1.-smoothstep(w*.5, w, abs(dx)))*inside);
    lip = max(lip, (1.-smoothstep(w, w*1.9, abs(dx+w*.9)))*inside*(1.-t*t));
  }
  return vec2(g, lip*(1.-g));
}
`;

// vD: x trodden path, y floor, z loose soil, w stone. What is left over is layered wall.
const EARTH_FRAG = /* glsl */`
{
  vec3 P = vHdW; vec3 N0 = normalize(vN+vec3(0.,1e-5,0.));
  vec3 dPx = dFdx(P), dPy = dFdy(P);
  float px = max(length(dPx), length(dPy));
  float near = 1.-smoothstep(.05, .16, px);
  float fl = clamp(vD.y,0.,1.), loose = clamp(vD.z,0.,1.), stone = clamp(vD.w,0.,1.);
  float wall = clamp(1.-fl-loose-stone, 0., 1.);
  CV_DISSOLVE(P, max(fl, 1.-smoothstep(.3,.9,P.y)))
  vec4 Z = texture2D(uZone, (P.xz-uZoneBox.xy)*uZoneBox.zw);
  float moss = Z.r, churn = Z.g, glim = Z.b, grass = Z.a;
  vec3 tint = diffuseColor.rgb;
  eN = N0; eOcc = 1.; eGlint = 0.; eGlow = 0.; eFl = fl;
  vec3 col = vec3(0.);
  vec3 tilt = vec3(0.);
  vec2 xz = P.xz;
  vec4 p1 = textureGrad(uPaint, xz/6., dPx.xz/6., dPy.xz/6.);
  vec4 p2 = textureGrad(uPaint, xz/19.+.3, dPx.xz/19., dPy.xz/19.);

  if (wall > .01) {
    vec3 an = abs(N0); vec2 bw = pow(an.xz+1e-3, vec2(4.)); bw /= bw.x+bw.y;
    float top = smoothstep(.72,.93,N0.y);
    float macro = textureLod(uNoise, xz/60., 0.).r;
    float warp = textureLod(uNoise, xz/14., 0.).g;
    vec2 wuv = vec2(P.x*bw.y + P.z*bw.x, P.y);
    vec4 w1 = texture2D(uPaint, wuv/vec2(7.,4.));
    // layered strata of uneven thickness
    float sy = P.y*1.25 + macro*3.2 + (warp-.5)*.7 + P.x*.05 + (w1.g-.5)*.12;
    sy += .35*sin(sy*1.7);
    float li = floor(sy), f = fract(sy);
    vec3 lh = eHash(vec2(li, 5.1));
    vec3 sc = eStrata(li);
    // each region shifts the palette
    sc = mix(sc, sc*vec3(.72,.66,.6)+vec3(.02,.015,0.), moss*.8);
    sc = mix(sc, sc*vec3(1.05,.84,.76), churn*.8);
    sc = mix(sc, sc*vec3(.5,.42,.58), glim*.9);
    // soft painted shading inside each layer, a dark seam below and a pale lip above
    sc *= mix(.8, 1.06, smoothstep(0., .75, f));
    float seam = 1.-smoothstep(.0, .07+px, f);
    sc *= 1.-seam*.28;
    sc += sc*.18*smoothstep(.86,.93,f)*(1.-smoothstep(.95,1.,f));
    float fine = sin(sy*19.+w1.r*3.)*.5+.5;
    sc *= 1.+(fine-.5)*.07*step(.4,lh.x)*near;
    sc *= 1.+(w1.r-.5)*.16+(w1.a-.5)*.1;
    tilt.y += (smoothstep(.8,1.,f)*.5 - (1.-smoothstep(0.,.25,f))*.5)*(1.-top);

    // project detail on the dominant axis
    vec2 W = bw.y > .5 ? P.xy : P.zy;
    vec3 T = bw.y > .5 ? vec3(1.,0.,0.) : vec3(0.,0.,1.);
    float side = 1.-top;
    // broad scoop marks left by digging
    vec2 sq = W*vec2(.55,.8);
    vec3 sh = eHash(floor(sq));
    vec2 so = fract(sq)-vec2(.5,.75);
    float arc = length(so*vec2(1.,1.3));
    float scoop = (1.-smoothstep(.0,.06,abs(arc-.42)))*step(so.y,0.)*step(.35,sh.x)*side;
    sc *= 1.-scoop*.16;
    tilt += T*so.x*.5*(1.-smoothstep(.3,.45,arc))*step(.35,sh.x)*side;

    // pebbles bedded in some layers
    float pd = (.08+.4*step(.62,lh.y))*side;
    vec4 pb = ePebble(W*vec2(1.5,1.9), pd, .2, px*1.7);
    vec3 pc = mix(${glc(0xb8a48c)}, ${glc(0x8a7468)}, pb.z);
    pc = mix(pc, pc*vec3(.8,.7,.95), glim);
    sc *= 1.-pb.y*.35;
    sc = mix(sc, pc*mix(.62,1.15,smoothstep(.2,.8,pb.w)), pb.x);
    vec4 pb2 = ePebble(W*4.3+3., .25*side, .2, px*4.3);
    sc *= 1.+(pb2.x*(pb2.z-.35)*.45-pb2.y*.08)*near;

    // claw scores
    vec2 cl = eClaw(W/mix(2.6, 3.6, step(.5,churn))+.3, mix(.4,.65,churn)*(1.-glim));
    cl *= side*(1.-pb.x);
    sc = mix(sc, sc*vec3(.5,.4,.38), cl.x*.85);
    sc += sc*cl.y*.35;
    eOcc = 1.-cl.x*.4-seam*.2;

    // glittering seams in the hollow
    if (glim > .01) {
      eGlow = smoothstep(.93,.97,f)*step(.6,lh.z)*smoothstep(.4,.6,warp)*glim*side*.5;
      vec2 g = W*7.; vec3 h = eHash(floor(g));
      eGlint = step(.97,h.z)*(1.-smoothstep(.08,.3,length(fract(g)-.5)))*(.5+.5*sin(uTime*2.5+h.x*40.))*glim;
    }

    // topsoil cap
    vec3 cap = mix(${glc(0x5a4032)}, ${glc(0x70523c)}, smoothstep(.35,.65,p2.g))*(1.+(p1.r-.5)*.2);
    cap = mix(cap, cap*vec3(.8,.75,.7), moss*.7);
    cap = mix(cap, cap*vec3(1.05,.88,.8), churn*.7);
    cap = mix(cap, cap*vec3(.65,.55,.8), glim*.8);
    vec4 cp = ePebble(xz*1.3+9., .3, .18, px*1.3);
    cap *= 1.-cp.y*.3; cap = mix(cap, pc*mix(.6,1.05,cp.w)*.8, cp.x);
    float m = smoothstep(.5,.62, moss*(.5+p2.g*.8) + (p1.g-.5)*.4 + grass*.9 - .1);
    vec3 mc = mix(${glc(0x4a6434)}, ${glc(0x74883e)}, smoothstep(.4,.7,p1.g*.6+p2.g*.4));
    mc = mix(mc, ${glc(0x6a9440)}, grass);
    float capK = smoothstep(.62,.85,N0.y+(p1.g-.5)*.25)*smoothstep(.4,1.2,P.y);
    sc = mix(sc, cap, capK);
    float hang = smoothstep(.5,.75, N0.y+(w1.g-.5)*.5)*smoothstep(1.,2.5,P.y);
    sc = mix(sc, mc*(1.+(p1.a-.5)*.25), m*max(capK,hang));
    col += sc*tint/vec3(.36,.22,.13)*wall;
  }

  if (fl > .01) {
    float pe = vD.x+(p1.g-.5)*.25+(p2.g-.5)*.3;
    float path = smoothstep(.3,.75,pe);
    // soft painted patches of soil
    float blot = p2.g*.65+p1.g*.35;
    vec3 fc = tint*mix(.92, 1.06, smoothstep(.3,.7,blot)*.7+smoothstep(.48,.54,blot)*.3);
    fc *= 1.+(p1.a-.5)*.14+(p1.r-.5)*.08;
    vec3 pathC = tint*1.14*(1.+(p1.r-.5)*.07);
    float fringe = smoothstep(.1,.4,pe)*(1.-path);
    fc *= 1.-fringe*.06;
    fc = mix(fc, pathC, path*.8);
    // raked furrows along the dug floor
    float fur = sin((xz.x*.35+xz.y*1.1+p2.g*5.)*3.2)*.5+.5;
    float rake = smoothstep(.45,.6,textureLod(uNoise, xz/23., 0.).g);
    fc *= 1.+(smoothstep(.55,.95,fur)-.35)*.12*rake*(1.-path*.7);
    vec2 ft = vec2(p1.g-.5, p1.a-.5)*.25;

    if (churn > .01) {
      float cr = textureGrad(uPaint, xz/9.+.6, dPx.xz/9., dPy.xz/9.).b;
      float crack = smoothstep(.78,.92,cr)*smoothstep(.45,.62,p2.g)*churn;
      float cr2 = textureGrad(uPaint, xz/4.+.2, dPx.xz/4., dPy.xz/4.).b;
      crack = max(crack, smoothstep(.85,.97,cr2)*churn*.3*near);
      fc = mix(fc, fc*vec3(.55,.45,.42), crack*.75);
      float sw = sin(length(xz-vec2(-4.,30.))*4.+p2.g*6.)*.5+.5;
      fc *= 1.+(sw-.5)*.12*churn;
      ft += (vec2(cr,cr2)-.4)*.6*churn;
    }
    if (moss > .01 || grass > .01) {
      float m = smoothstep(.55,.68, (moss*.8+grass*.8)*(.45+p2.g) + (p1.g-.5)*.4 - path*.4 - .18);
      vec3 mc = mix(${glc(0x4e6634)}, ${glc(0x7a8c44)}, smoothstep(.35,.75,p1.g));
      mc *= clamp(dot(tint,vec3(.333))*3.4, .6, 1.1);
      fc = mix(fc, mc*(1.+(p1.a-.5)*.2), m*.75);
    }
    float dens = mix(.26,.06,path)+fringe*.25+churn*.15;
    vec4 pb = ePebble(xz*1.7+3.1, dens, .15, px*1.7);
    fc *= 1.-pb.y*.28*near;
    fc = mix(fc, mix(fc, ${glc(0xb09a84)}, .45)*(.8+.4*pb.z)*(.8+.35*pb.w), pb.x*near);
    vec4 pb2 = ePebble(xz*5.1+7.7, dens*1.3, .18, px*5.1);
    fc *= 1.+(pb2.x*(pb2.z-.3)*.45-pb2.y*.1)*near;
    if (glim > .01) {
      vec2 g = xz*6.; vec3 h = eHash(floor(g));
      eGlint = max(eGlint, step(.965,h.z)*(1.-smoothstep(.08,.3,length(fract(g)-.5)))*(.5+.5*sin(uTime*2.5+h.x*40.))*glim);
    }
    tilt += vec3(ft.x,0.,ft.y)*fl;
    col += fc*fl;
  }

  if (loose > .01) {
    vec2 uv = xz + P.y*vec2(.6,.4);
    vec4 q = texture2D(uPaint, uv/3.);
    vec4 q2 = texture2D(uPaint, uv/8.+.5);
    vec3 lc = tint*mix(.88,1.1,smoothstep(.4,.6,q2.g))*(1.+(q.a-.5)*.2+(q.r-.5)*.1);
    // clods
    vec4 cl = ePebble(uv*3.2, .55, .24, px*3.2);
    lc *= 1.-cl.y*.22*near;
    lc *= 1.+cl.x*(cl.w-.45)*.35*near;
    float ring = sin(P.y*9.+q2.g*5.)*.5+.5;
    lc *= 1.+(ring-.5)*.08;
    tilt += vec3(q.g-.5, 0., q.a-.5)*.5*loose;
    col += lc*loose;
  }

  if (stone > .01) {
    vec2 uv = vec2(P.x+P.z*.7, P.y+P.z*.5);
    vec4 q = texture2D(uPaint, uv/2.5);
    vec3 sc = tint*(1.+(q.r-.5)*.18+(q.g-.5)*.15);
    sc *= mix(.9, 1.12, smoothstep(.5,.8,N0.y));
    if (moss > .01) sc = mix(sc, ${glc(0x6a9440)}*1.1, smoothstep(.55,.75,N0.y+(q.g-.5)*.6)*moss);
    col += sc*stone;
  }
  eN = normalize(N0+tilt*.7);
  diffuseColor.rgb = col;
}
`;

const EARTH_OUT = /* glsl */`
{
  vec3 alb = diffuseColor.rgb;
  vec3 B = dgLight(vHdW, eN)*eOcc;
  float sh = mix(1., .45+.55*hdShadow, .9);
  vec3 albB = mix(alb, vec3(dot(alb,vec3(.333))), .45);
  vec3 o = outgoingLight*uCvKey + albB*B*sh;
  o += vec3(1.,.45,.7)*eGlow*(.5+.25*sin(uTime*1.3+vHdW.x*.7));
  o += vec3(1.,.8,.45)*eGlint*3.;
  outgoingLight = o*dgVeil(vHdW, .3);
}
`;

export function earthMat(U, zone) {
  const T = detailTextures();
  return toon({
    vertexColors: true, key: 'diglett-earth', ramp: 0.05, soft: 0.22, shade: 0xf0e8ff,
    uniforms: { ...U, uPaint: { value: T.paint }, uZone: { value: zone.tex }, uZoneBox: { value: zone.box } },
    vhead: 'attribute vec4 aD; varying vec3 vN; varying vec4 vD;',
    vert: 'vN = normalize(mat3(modelMatrix)*objectNormal); vD = aD;',
    fhead: EARTH_HEAD, frag: EARTH_FRAG,
    fnorm: 'normal = normalize((viewMatrix*vec4(eN,0.)).xyz);',
    outc: EARTH_OUT,
  });
}

export function propMat(U) {
  return toon({
    vertexColors: true, key: 'diglett-prop', soft: 0.16, ramp: 0.02, amb: 1.1, rim: 0.18,
    uniforms: { ...U, uSurf: { value: surfaceArray() } },
    vhead: 'attribute vec4 aS; varying vec4 vS; varying vec2 vT;',
    vert: /* glsl */`vS = aS; vT = uv;
      if (aS.y > 0.) { float ph = aS.w*6.283 + transformed.y*2.2; transformed.x += sin(uTime*1.7+ph)*aS.y; transformed.z += cos(uTime*1.3+ph*1.3)*aS.y*.8; }`,
    fhead: LIGHT + 'uniform highp sampler2DArray uSurf; varying vec4 vS; varying vec2 vT;',
    frag: /* glsl */`
      CV_DISSOLVE(vHdW, 1.-smoothstep(.15,.5,vHdW.y))
      vec3 tx = texture(uSurf, vec3(vT, floor(vS.x+.5))).rgb*1.25;
      diffuseColor.rgb *= tx;
      if (floor(vS.z+.5) == 11.) {
        // bark furrows running along the root
        float b = texture2D(uNoise, vec2(vT.x*.35, vT.y*2.2)).r;
        float b2 = texture2D(uNoise, vec2(vT.x*.9, vT.y*4.)).g;
        diffuseColor.rgb *= mix(.68, 1.15, smoothstep(.3,.6,b*.7+b2*.3));
      }`,
    outc: /* glsl */`
      float fx = floor(vS.z+.5);
      vec3 Vw = normalize(cameraPosition-vHdW);
      vec3 Nw = transformDirectionByInverseViewMatrix(normal, viewMatrix);
      vec3 alb = diffuseColor.rgb;
      float ndv = max(dot(Nw,Vw),0.);
      if (fx == 3.) {
        outgoingLight = alb*(1.6+2.*ndv*ndv)*(.93+.07*sin(uTime*9.+vHdW.x*3.)*sin(uTime*5.3+vHdW.z));
      } else if (fx == 7.) {
        float b = smoothstep(.35,.6,.5+.5*sin(uTime*3.2+vS.w*6.283));
        outgoingLight = alb*(.35+3.4*b);
      } else if (fx == 8.) {
        vec2 q = vT; float scan = .85+.15*sin(q.y*90.-uTime*6.);
        float tr = .5+.22*sin(q.x*23.+uTime*5.)*sin(q.x*7.+uTime*1.3)*(.4+.6*sin(q.x*3.-uTime));
        float line = smoothstep(.05,0.,abs(q.y-tr));
        float grid = max(step(.94,fract(q.x*8.)), step(.92,fract(q.y*5.)))*.25;
        outgoingLight = alb*(.3+grid+line*2.4)*scan*1.5;
      } else if (fx == 9.) {
        outgoingLight = alb*(.75+.85*ndv)*(.85+.15*sin(uTime*1.6+vS.w*6.283));
      } else if (fx == 12.) {
        outgoingLight = alb*.5;
      } else {
        vec3 B = dgLight(vHdW, Nw);
        outgoingLight = outgoingLight*uCvKey*1.2 + alb*B;
        float fr = 1.-ndv;
        if (fx == 1.) {
          vec3 H = normalize(Vw+uSunDir);
          float s = pow(max(dot(Nw,H),0.), 30.);
          outgoingLight += (alb*.6+.25)*smoothstep(.3,.6,s)*.35*hdShadow + (B*.5+.08)*(alb+.2)*fr*fr*.6;
        } else if (fx == 10.) {
          // treasure gold
          vec3 R = reflect(-Vw, Nw);
          float band = smoothstep(.1,.5,sin(R.y*5.+R.x*3.+vHdW.x)*.5+.5);
          float tw = pow(max(sin(uTime*3.+dot(vHdW,vec3(9.,7.,11.))),0.), 24.);
          float coin = texture2D(uNoise, vHdW.xz*1.7+vHdW.y).b;
          outgoingLight = outgoingLight*.5 + alb*(.3+.55*band)*(.7+.6*coin) + vec3(1.,.85,.5)*(tw*2.5+fr*fr*.3);
        }
      }
      outgoingLight *= dgVeil(vHdW, .2);`,
  });
}

/** Mt. Moon's crystal surface, dimmed with the hollow. */
export function gemMat(U) {
  const m = crystalMat(U);
  m.fragmentShader = VEIL + m.fragmentShader.replace('c *= pulse*uCvGem;', 'c *= pulse*uCvGem*dgVeil(vW, .12);');
  return m;
}

/** Dims the glows of an additive effect mesh that lie inside the hollow. */
export function veiled(mesh) {
  const m = mesh.material;
  m.vertexShader = VEIL + m.vertexShader.replace(/gl_Position = projectionMatrix/, 'vC *= dgVeil(position, 0.); gl_Position = projectionMatrix');
  return mesh;
}
