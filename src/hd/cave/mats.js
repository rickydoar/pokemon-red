import * as THREE from 'three';
import { toon, shader } from '../shared.js';
import { detailTextures } from '../terrain/bake.js';
import { surfaceArray } from '../town/tex.js';
import { LIGHT_GLSL } from './light.js';
import { caveTextures } from './tex.js';

export const glc = (hex, k = 1) => { const c = new THREE.Color(hex); return `vec3(${(c.r * k).toFixed(4)},${(c.g * k).toFixed(4)},${(c.b * k).toFixed(4)})`; };

// Occluders between the camera and the player dissolve. uCut drives it when the game enables it;
// uCvCut carries the same target otherwise.
export const CUT_GLSL = /* glsl */`
uniform vec4 uCvCut; uniform float uCvCutR;
float cvCut(vec3 w){
  vec4 C = uCvCut.w < 0. ? vec4(0.) : (uCut.w > 0. ? uCut : uCvCut);
  if (C.w <= 0.) return 1.;
  vec3 ax = C.xyz-cameraPosition; float L = length(ax); if (L < .01) return 1.; ax /= L;
  vec3 r = w-cameraPosition; float t = dot(r,ax);
  vec3 e = r-ax*t; e.y *= .8;
  float d = length(e);
  float rad = mix(2.6, 1.9, clamp(t/L,0.,1.))*uCvCutR;
  float k = smoothstep(rad*.75, rad*1.6, d);
  k = mix(k, 1., smoothstep(L-1.8, L-.6, t));
  k = min(k, smoothstep(1.2, 3.2, length(r)));
  return k;
}
#define CV_DISSOLVE(w, keep) { float ck = max(cvCut(w), keep); if (ck < 1. && ck <= hdIGN(gl_FragCoord.xy)*.98+.01) discard; }
`;

const ROCK_HEAD = LIGHT_GLSL + CUT_GLSL + /* glsl */`
uniform sampler2D uPaint; uniform sampler2D uRock; uniform sampler2D uFloor; uniform float uCvWater; uniform vec4 uCvRing; uniform vec4 uCvRing2; uniform float uCvScale; uniform float uCvArena;
varying vec3 vN; varying vec4 vD;
vec3 cN; float cVein; float cCaus; float cWet; float cGlint; float cGlow; float cOcc;
vec3 cHash(vec2 p){ vec3 q = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q += dot(q,q.yxz+33.33); return fract((q.xxy+q.yzz)*q.zyx); }
vec4 cPebble(vec2 p, float dens, float rmax, float aa){
  vec2 c = floor(p); vec3 h = cHash(c);
  if (h.z > dens) return vec4(0.);
  float r = rmax*(.45+.55*fract(h.x*5.13+h.z*3.7));
  vec2 o = fract(p) - (.5 + (h.xy-.5)*(1.-2.6*rmax));
  float an = h.y*6.283 + h.z*20.; vec2 ax = vec2(cos(an),sin(an));
  vec2 q = vec2(dot(o,ax), dot(o,vec2(-ax.y,ax.x))*1.3);
  float d = length(q)/r;
  vec2 os = o - vec2(-.3,-.35)*r; vec2 qs = vec2(dot(os,ax), dot(os,vec2(-ax.y,ax.x))*1.3);
  float sh = 1.-smoothstep(.8,1.4,length(qs)/r);
  float m = 1.-smoothstep(1.-aa/r, 1.+aa/r, d);
  return vec4(m, sh, fract(h.x*7.31+h.y*3.1), dot(o/r, vec2(.6,.7))*.6 + (1.-d)*.5);
}
`;

// vD: x = worn path (on rock: smoothness of the form), y = floor-ness, z = crystal veins, w = water caustics
const ROCK_FRAG = /* glsl */`
{
  vec3 P = vHdW; vec3 N0 = normalize(vN+vec3(0.,1e-5,0.));
  vec3 dPx = dFdx(P), dPy = dFdy(P);
  float px = max(length(dPx), length(dPy));
  float dist = length(P-cameraPosition);
  float near = 1.-smoothstep(14., 38., dist);
  float fl = clamp(vD.y,0.,1.);
  CV_DISSOLVE(P, max(fl, 1.-smoothstep(.15,.6,P.y)))
  cN = N0; cVein = 0.; cCaus = 0.; cWet = 0.; cGlint = 0.; cGlow = 0.; cOcc = 1.;
  vec3 base = diffuseColor.rgb, col = base;
  float top = smoothstep(.6,.85,N0.y);

  if (fl < .99) {
    float form = clamp(vD.x,0.,1.); // 1 = small sculpted forms, which carry their own shape
    vec3 an = abs(N0); vec2 bw = pow(an.xz+1e-3, vec2(5.)); bw /= bw.x+bw.y;
    vec2 S = vec2(1./18., 1./22.)*mix(1.,1.8,form)/uCvScale;
    vec4 rx = textureGrad(uRock, P.zy*S, dPx.zy*S, dPy.zy*S);
    vec4 rz = textureGrad(uRock, P.xy*S+.37, dPx.xy*S, dPy.xy*S);
    vec4 r = rx*bw.x + rz*bw.y;
    vec2 t2 = (r.rg*2.-1.)*1.25;
    vec3 tilt = vec3(0., t2.y, t2.x)*bw.x + vec3(t2.x, t2.y, 0.)*bw.y;
    float macro = textureLod(uNoise, (P.xz+P.y*.4)/46., 0.).r;
    float macro2 = textureLod(uNoise, (P.zx+P.y*.7)/17., 0.).g;
    float side = (1.-top)*mix(1.,.35,form);
    // broad strata
    float sy = (P.y + P.x*.1 - P.z*.06 + macro*4.)*.42/uCvScale;
    float layer = floor(sy), f = fract(sy);
    vec3 lh = cHash(vec2(layer, 3.7));
    vec3 rc = base*mix(vec3(.88,.93,1.1), vec3(1.12,1.,.96), smoothstep(.15,.85,lh.y*.55+macro*.45));
    float strat = (.25+.75*lh.x)*side*smoothstep(.25,.6,macro2);
    tilt.y += (smoothstep(.88,.98,f)*.45 - (1.-smoothstep(0.,.12,f))*.4)*strat;
    rc *= mix(1., .88+.2*smoothstep(0.,.9,f), strat);
    float fs = t2.x*.7 + t2.y;
    float fstep = smoothstep(-.5,-.25,fs)*.5 + smoothstep(.1,.35,fs)*.5;
    rc *= mix(vec3(1.), mix(vec3(.8,.8,.92), vec3(1.1,1.07,1.03), fstep), side*.8);
    rc *= mix(1., .8+.4*r.b, side);
    rc = mix(rc, rc*vec3(.6,.6,.78), clamp(r.a*.7*side,0.,1.));
    cOcc = 1.-r.a*.3*side;
    // fine painted grain along the flow of the stone
    vec2 guv = vec2(P.x+P.z, P.y)/vec2(5.,11.);
    float gr = texture2D(uPaint, guv).r;
    rc *= 1.+(gr-.5)*.12;
    // pale dust on ledges
    rc = mix(rc, rc*vec3(1.15,1.12,1.1), top*.7);
    if (vD.z > .01) {
      float vn = r.a;
      float br = textureLod(uNoise, (P.xz+P.y*.8)/7., 0.).g;
      cVein = smoothstep(.3,.8,vn)*smoothstep(.55,.75,br)*vD.z*(1.-fl);
    }
    cN = normalize(N0 + tilt*.6*side*(1.-fl));
    col = rc;
  }
  if (fl > .01) {
    vec2 xz = P.xz;
    vec4 p1 = textureGrad(uPaint, xz/5., dPx.xz/5., dPy.xz/5.);
    vec4 p2 = textureGrad(uPaint, xz/17.+.3, dPx.xz/17., dPy.xz/17.);
    float big = textureLod(uNoise, xz/40., 0.).r;
    float pe = vD.x+(p1.g-.5)*.3+(p2.g-.5)*.35;
    float path = smoothstep(.35,.6,pe);
    // worn flagstones
    const float FS = 1./13.;
    vec4 F = textureGrad(uFloor, xz*FS, dPx.xz*FS, dPy.xz*FS);
    float cover = smoothstep(.42,.62, big*.65+p2.g*.35 + (F.b-.5)*.2);
    float aa = clamp(px*.8,.01,.2);
    float jw = .02+.05*p1.g;
    float joint = (1.-smoothstep(jw, jw+.05+aa, F.a))*smoothstep(.3,.55,p2.a*.5+p1.g*.5+.12);
    float rim = smoothstep(.05,.5,F.a);
    vec3 soil = base*vec3(.86,.84,.92)*(.9+.2*p2.g)*(1.+(p1.a-.5)*.16);
    vec3 stone = base*(.96+.18*F.b)*mix(vec3(.97,.98,1.04), vec3(1.04,1.,.97), F.b);
    stone *= (1.+(p1.r-.5)*.12) * mix(.92,1.03,rim);
    stone = mix(stone, soil*.7, joint*.8);
    vec3 fc = mix(soil, stone, cover);
    // gravel fringe and the trodden trail
    float fringe = smoothstep(.05,.35,pe)*(1.-path);
    vec3 pc = ${glc(0xaea8ac)}*(.93+.12*p2.g)*(1.+(p1.a-.5)*.1+(p1.r-.5)*.06);
    pc *= mix(vec3(1.), base/max(dot(base,vec3(.333)),.01), .2);
    pc *= mix(vec3(.9), vec3(1.06), smoothstep(.5,1.,pe));
    fc *= 1.-fringe*.12;
    fc = mix(fc, pc, path*.8);
    vec2 ft = (F.rg*2.-1.)*cover*(1.-path)*.7;
    // carved rings around a landmark
    vec4 RG = uCvRing2.z > 0. && distance(xz,uCvRing2.xy) < uCvRing2.z+1. ? uCvRing2 : uCvRing;
    if (RG.z > 0.) {
      vec2 o = xz-RG.xy; float rr = length(o);
      if (rr < RG.z+1.) {
        float ang = atan(o.y,o.x+1e-5)/6.2832+.5;
        float band = floor(rr/1.5), bf = fract(rr/1.5);
        float nseg = 6.+band*6.; float sa = ang*nseg+band*.37; float sf = fract(sa);
        float e = min(min(bf,1.-bf)*1.5, min(sf,1.-sf)*6.2832*rr/nseg);
        float inside = 1.-smoothstep(RG.z-.05,RG.z+.05,rr+(p1.g-.5)*.3);
        vec3 hh = cHash(vec2(floor(sa),band));
        vec3 sc = ${glc(0x9c98b4)}*(.92+.14*hh.x)*mix(.9,1.03,smoothstep(0.,.25,e))*(1.+(p1.r-.5)*.1);
        sc = mix(sc*.7, sc, smoothstep(.01,.035+px,e));
        fc = mix(fc, sc, inside); ft *= 1.-inside;
        float ringL = 1.-smoothstep(.02,.045+px,abs(rr-RG.w));
        float ring2 = 1.-smoothstep(.015,.04+px,abs(rr-RG.w-.45));
        vec2 tq = vec2((fract(ang*16.)-.5)*6.2832*rr/16., rr-RG.w-.23); float tick = 1.-smoothstep(.08,.12,abs(tq.x)*.6+abs(tq.y));
        // crescent moon inlay
        vec2 mo = o-vec2(0.,RG.w*.62);
        float moon = (1.-smoothstep(.62,.66,length(mo)))*smoothstep(.52,.56,length(mo-vec2(.28,-.12)));
        cGlow = max(max(ringL,ring2*.5), max(tick*.7,moon*.8))*inside;
      }
    }
    if (uCvArena > 0.) {
      // faint inlaid boundary of the fighting ground
      float rr = length(xz), ang = atan(xz.y,xz.x+1e-5)/6.2832+.5;
      float w = .05+px;
      // broad worn paving laid in rings, half buried in dust
      float rb = floor(rr/2.5), rf = fract(rr/2.5), ns = 5.+rb*7., sa = ang*ns+rb*.41, sf = fract(sa);
      float se = min(min(rf,1.-rf)*2.5, min(sf,1.-sf)*6.2832*max(rr,.5)/ns);
      vec3 sh3 = cHash(vec2(floor(sa),rb+9.));
      float bury = smoothstep(.3,.7,big*.6+p2.g*.4+(sh3.x-.5)*.3)*(1.-smoothstep(12.,12.4,rr));
      vec3 pv = base*(1.02+.16*sh3.y)*(1.+(p1.r-.5)*.1)*mix(.9,1.03,smoothstep(0.,.5,se));
      pv = mix(pv*.68, pv, smoothstep(.02,.06+px,se));
      fc = mix(fc, pv, bury*.6); ft *= 1.-bury*.6;
      float l1 = 1.-smoothstep(w*.6,w*1.4,abs(rr-12.5));
      float l2 = 1.-smoothstep(w*.4,w,abs(rr-13.3));
      vec2 tq = vec2((fract(ang*32.)-.5)*6.2832*rr/32., rr-12.9);
      float tk = 1.-smoothstep(.16,.22+px,abs(tq.x)*.5+abs(tq.y));
      float wear = smoothstep(.3,.6,p2.g*.7+p1.g*.3);
      cGlow = max(max(l1,l2*.6),tk*.8)*wear*uCvArena;
      float band = smoothstep(12.3,12.5,rr)*(1.-smoothstep(13.3,13.5,rr));
      fc *= 1.-band*.15;
    }
    if (near > 0.) {
      float dens = mix(.22,.05,path)+fringe*.3;
      vec4 pb = cPebble(xz*1.9+3.1, dens, .16, px*1.9);
      fc *= 1.-pb.y*.3*near;
      fc = mix(fc, mix(fc, ${glc(0xa8a0b0)}, .4)*(.8+.45*pb.z)*(.85+.3*pb.w), pb.x*near);
      vec4 pb2 = cPebble(xz*5.3+7.7, dens*1.2, .18, px*5.3);
      fc *= 1.+(pb2.x*(pb2.z-.3)*.5-pb2.y*.1)*near;
      // glittering mineral dust
      vec2 g = xz*9.; vec3 h = cHash(floor(g));
      float gd = length(fract(g)-.5);
      cGlint = step(.975,h.z)*(1.-smoothstep(.05,.2,gd))*(.5+.5*sin(uTime*2.+h.x*40.))*near*(1.-path*.7);
    }
    float above = P.y-uCvWater;
    cWet = (1.-smoothstep(.03,.2,above+(p1.g-.5)*.1))*fl;
    fc *= mix(vec3(1.), vec3(.6,.64,.8), cWet);
    col = mix(col, fc, fl);
    cN = normalize(mix(cN, normalize(N0+vec3(ft.x,0.,ft.y)*.45+vec3(p1.g-.5,0.,p1.a-.5)*.12), fl));
  }
  if (vD.w > .01) {
    vec2 cp = vec2(P.x*.8+P.z*.6, P.y*.8+P.z*.3-P.x*.3);
    cp += .25*vec2(sin(cp.y*1.3+uTime*.8), cos(cp.x*1.1+uTime*.7));
    float c1 = texture2D(uPaint, cp/5.+uTime*vec2(.02,.03)).b;
    float c2 = texture2D(uPaint, mat2(.8,.6,-.6,.8)*cp/6.3-uTime*vec2(.025,.015)).b;
    cCaus = smoothstep(.25,1.,c1*c2*2.4)*vD.w;
  }
  diffuseColor.rgb = col;
}
`;

const ROCK_OUT = /* glsl */`
{
  vec3 alb = diffuseColor.rgb;
  vec3 B = cvBaked(vHdW, cN)*cOcc;
  vec3 V = normalize(cameraPosition-vHdW);
  float fl = clamp(vD.y,0.,1.);
  float sh = mix(1., .5+.5*hdShadow, fl*.85);
  // saturated light keeps some of its hue on grey stone
  vec3 albB = mix(alb, vec3(dot(alb,vec3(.333))), .35);
  vec3 o = outgoingLight*uCvKey + albB*B*sh;
  float fr = 1.-max(dot(cN,V),0.);
  o += (B*.8+uAmbSky*.25)*smoothstep(.55,.95,fr)*.22*(1.-fl);
  o += (B*1.5+alb*.05)*cVein*1.6;
  o += (B*.4+vec3(.03,.1,.15))*cCaus*.7;
  o += B*cWet*fr*fr*.6;
  o += (B+vec3(.25,.3,.5))*cGlint*2.5;
  o += vec3(.4,.6,1.3)*cGlow*(.55+.3*sin(uTime*1.5-length(vHdW.xz-(uCvRing2.z > 0. && distance(vHdW.xz,uCvRing2.xy) < uCvRing2.z+1. ? uCvRing2.xy : uCvRing.xy))*1.5));
  outgoingLight = o;
}
`;

export function rockMat(U) {
  const T = detailTextures(), C = caveTextures();
  return toon({
    vertexColors: true, key: 'mtmoon-rock', ramp: 0, soft: 0.3, shade: 0xe8e4ff,
    uniforms: { ...U, uPaint: { value: T.paint }, uRock: { value: C.rock }, uFloor: { value: C.floor } },
    vhead: 'attribute vec4 aD; varying vec3 vN; varying vec4 vD;',
    vert: 'vN = normalize(mat3(modelMatrix)*objectNormal); vD = aD;',
    fhead: ROCK_HEAD, frag: ROCK_FRAG,
    fnorm: 'normal = normalize((viewMatrix*vec4(cN,0.)).xyz);',
    outc: ROCK_OUT,
  });
}

// Props built with the town Kit. Extra fx codes: 7 pulsing lamp, 8 screen, 9 soft glow.
export const CFX = { blink: 7, screen: 8, soft: 9 };
export function propMat(U) {
  return toon({
    vertexColors: true, key: 'mtmoon-prop', soft: 0.18, ramp: 0.02, amb: 1.15, rim: 0.15,
    uniforms: { ...U, uSurf: { value: surfaceArray() } },
    vhead: 'attribute vec4 aS; varying vec4 vS; varying vec2 vT;',
    vert: /* glsl */`vS = aS; vT = uv;
      if (aS.y > 0.) { float ph = aS.w*6.283 + transformed.y*2.2; transformed.x += sin(uTime*1.7+ph)*aS.y; transformed.z += cos(uTime*1.3+ph*1.3)*aS.y*.8; }`,
    fhead: LIGHT_GLSL + CUT_GLSL + 'uniform highp sampler2DArray uSurf; varying vec4 vS; varying vec2 vT;',
    frag: /* glsl */`
      CV_DISSOLVE(vHdW, 1.-smoothstep(.12,.4,vHdW.y))
      vec3 tx = texture(uSurf, vec3(vT, floor(vS.x+.5))).rgb*1.25;
      diffuseColor.rgb *= tx;`,
    outc: /* glsl */`
      float fx = floor(vS.z+.5);
      vec3 Vw = normalize(cameraPosition-vHdW);
      vec3 Nw = transformDirectionByInverseViewMatrix(normal, viewMatrix);
      vec3 alb = diffuseColor.rgb;
      float ndv = max(dot(Nw,Vw),0.);
      if (fx == 3.) {
        outgoingLight = alb*(1.8+2.2*ndv*ndv)*(.93+.07*sin(uTime*9.+vHdW.x*3.)*sin(uTime*5.3+vHdW.z));
      } else if (fx == 7.) {
        float b = smoothstep(.35,.6,.5+.5*sin(uTime*3.2+vS.w*6.283));
        outgoingLight = alb*(.35+3.6*b);
      } else if (fx == 8.) {
        vec2 q = vT; float scan = .85+.15*sin(q.y*90.-uTime*6.);
        float bars = step(.5, fract(q.x*7.))*step(fract(q.y*1.), .25+.5*hdHash(vec2(floor(q.x*7.), floor(uTime*1.5))));
        float line = smoothstep(.03,0.,abs(q.y-.6-.15*sin(q.x*9.+uTime*2.)));
        outgoingLight = alb*(.45+bars*.5+line*2.2)*scan*1.6;
      } else if (fx == 9.) {
        outgoingLight = alb*(.7+.9*ndv)*(.85+.15*sin(uTime*1.6+vS.w*6.283));
      } else {
        vec3 B = cvBaked(vHdW, Nw);
        outgoingLight = outgoingLight*uCvKey*1.15 + alb*B;
        if (fx == 1.) {
          vec3 H = normalize(Vw+uSunDir);
          float s = pow(max(dot(Nw,H),0.), 30.);
          float fr = 1.-ndv;
          outgoingLight += (alb*.6+.25)*smoothstep(.3,.6,s)*.35*hdShadow + (B*.5+.08)*(alb+.2)*fr*fr*.6;
        }
      }`,
  });
}

// Crystals. vD: x = height 0..1, y = across-face -1..1, z = seed, w = face random (+2 on bevel strips)
export function crystalMat(U) {
  return shader({
    uniforms: U, vertexColors: true,
    vertexShader: /* glsl */`
      attribute vec4 aD; varying vec3 vW; varying vec3 vN; varying vec3 vC; varying vec4 vD;
      void main(){
        vec3 p = position;
        if (aD.z > 1.) { // floating shards bob
          float s = aD.z*6.283; p.y += sin(uTime*.8+s)*.25; p.x += sin(uTime*.5+s*1.7)*.08;
        }
        vW = (modelMatrix*vec4(p,1.)).xyz; vN = normal; vC = color; vD = aD; gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.); }`,
    fragmentShader: CUT_GLSL + /* glsl */`
      uniform float uCvGem; varying vec3 vW; varying vec3 vN; varying vec3 vC; varying vec4 vD;
      void main(){
        CV_DISSOLVE(vW, 0.)
        vec3 N = normalize(vN+vec3(0.,1e-5,0.)), V = normalize(cameraPosition-vW);
        float h = vD.x, u = vD.y, seed = fract(vD.z), bev = step(1.5,vD.w), fr = fract(vD.w);
        float ndv = max(dot(N,V),0.);
        float fres = pow(1.-ndv, 2.5);
        vec3 col = vC;
        vec3 sat = col*col*1.6;
        vec3 deep = sat*.25 + vec3(.01,.01,.05);
        vec3 mid = mix(col,sat,.7)*1.05;
        vec3 hot = mix(col, vec3(1.), .28)*2.4;
        // refracted interior
        vec3 R = refract(-V, N, .7);
        vec3 ip = vW + R*.9;
        float n1 = texture2D(uNoise, ip.xy*.28+ip.z*.19+seed).r;
        float n2 = texture2D(uNoise, vec2((u+dot(R,vec3(.7,0.,.7))*.8)*.12+fr*5., h*.35-uTime*.02)+seed*3.).g;
        float core = 1.-abs(u);
        float pulse = .88+.12*sin(uTime*1.4+seed*6.283);
        float wave = smoothstep(.8,1.,sin(h*4.-uTime*1.1+seed*6.283)*.5+.5);
        // each facet takes its own value from a fixed key
        float key = dot(N, normalize(vec3(.55,.45,.7)));
        float facet = smoothstep(-.7,.9,key)*.75 + fr*.35;
        float g = clamp(h*.6 + facet*.5 + (n1-.5)*.25 - .12, 0., 1.3);
        vec3 c = mix(deep, mid, smoothstep(.1,.68,g));
        c = mix(c, hot, smoothstep(.8,1.25,g+core*.1));
        // inner glow column and cloudy inclusions
        c += mid*smoothstep(.3,1.,core)*smoothstep(.1,.6,h)*.3*(1.-bev);
        c += mid*smoothstep(.55,.75,n2)*.4*(1.-bev);
        // painted diagonal sheen
        float gl = fract(h*1.1+u*.22+fr*7.+dot(V.xz,N.zx)*.5);
        float sheen = smoothstep(0.,.02,gl)*(1.-smoothstep(.1,.13,gl)) + smoothstep(.17,.18,gl)*(1.-smoothstep(.2,.22,gl))*.7;
        c += mix(col,vec3(1.),.5)*sheen*.35*step(.5,fr)*(1.-bev);
        float e = smoothstep(.9,1.,abs(u))*(1.-bev);
        c = mix(c, mix(mid,hot,.25+.5*h)*(1.+.3*h), max(bev*.6, e*.45));
        c += sat*fres*.5 + hot*wave*.12;
        c *= pulse*uCvGem;
        gl_FragColor = vec4(hdDim(mix(c, hdFog(c, vW), .7)), 1.);
      }`,
  });
}

/** Shadow caster that ignores overhead beams, so the key light leaves no stripes across the path. */
export function lowShadow(maxY = 3.6) {
  const m = new THREE.MeshDepthMaterial();
  m.customProgramCacheKey = () => 'mtmoon-depth' + maxY;
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vCvY;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCvY = (modelMatrix*vec4(transformed,1.)).y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vCvY;').replace('void main() {', `void main() {\nif (vCvY > ${maxY.toFixed(2)}) discard;`);
  };
  return m;
}
