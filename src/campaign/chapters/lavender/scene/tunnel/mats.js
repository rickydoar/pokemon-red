import * as THREE from 'three';
import { toon } from '../../../../../hd/shared.js';
import { detailTextures } from '../../../../../hd/terrain/bake.js';
import { surfaceArray } from '../../../../../hd/town/tex.js';
import { caveTextures } from '../../../../../hd/cave/tex.js';
import { glc } from '../../../../../hd/cave/mats.js';
import { TUNNEL } from '../../layout/tunnel.js';

// Shared GLSL and materials of Rock Tunnel: the three light modes and the cutaway that lowers
// whatever stands between the camera and the player.

export const COMMON = /* glsl */`
uniform sampler2D uRtMap; uniform sampler2D uRtL; uniform sampler2D uRtLD; uniform vec4 uRtBox;
uniform vec4 uRtFocus; // xyz player, w cutaway on
uniform vec4 uRtView;  // xz unit vector from camera to player, z camera distance, w slope
vec4 rtMap(vec2 p){ return textureLod(uRtMap, (p-uRtBox.xy)*uRtBox.zw, 0.); }
float rtEdge(vec2 p){ return rtMap(p).r*32.-8.; }
`;

// 0 = full height, 1 = cut down.
export const CUT = /* glsl */`
// The corridor of sight between camera and player.
float rtSight(vec2 p, float wide){
  if (uRtFocus.w <= 0.) return 0.;
  vec2 f = uRtView.xy, r = p-uRtFocus.xz;
  float ahead = dot(r,f), side = abs(dot(r, vec2(-f.y,f.x)));
  float w = wide + max(-ahead,0.)*.45;
  return (1.-smoothstep(-1.5, 1.5, ahead)) * (1.-smoothstep(w, w+2.5, side)) * uRtFocus.w;
}
float rtCut(vec2 p){
  if (uRtFocus.w <= 0.) return 0.;
  vec2 f = uRtView.xy, r = p-uRtFocus.xz;
  float ahead = dot(r,f), side = abs(dot(r, vec2(-f.y,f.x)));
  float w = 3. + max(-ahead,0.)*.7;
  float wedge = (1.-smoothstep(-3., 1.5, ahead - side*.3)) * (1.-smoothstep(w, w+6., side));
  // rock hiding floor that lies just behind it
  float occ = 0.;
  float reach = clamp(4.5/max(uRtView.w,.3), 3., 8.);
  for (int i = 1; i <= 4; i++) {
    float e = rtEdge(p + f*reach*float(i)*.25);
    occ = max(occ, (1.-smoothstep(-2., 0., e))*(1.2-float(i)*.15));
  }
  occ = clamp(occ,0.,1.) * (1.-smoothstep(-1., 8., ahead)) * (1.-smoothstep(12., 22., length(r)));
  return clamp(max(wedge, occ*.9), 0., 1.)*uRtFocus.w;
}
float rtLower(float y, float c){
  const float knee = .3;
  return y < knee ? y : knee + (y-knee)*mix(1., .16, c);
}
// How a prop gives way. mode 1 lowers with the rock, 2 is a standing prop, 3 hangs overhead.
float rtPropCut(vec4 A, vec3 p){
  if (A.z < .5) return 0.;
  if (A.z < 1.5) return rtCut(A.xy);
  if (A.z < 2.5) return rtSight(A.xy, 1.2);
  return max(rtSight(A.xy-uRtView.xy*1., 3.5), rtSight(p.xz-uRtView.xy*1., 2.));
}
`;

export const LIGHT = /* glsl */`
uniform vec3 uRtKey; uniform vec3 uRtSky; uniform vec3 uRtGnd; uniform vec3 uRtKey0; uniform vec3 uRtSky0; uniform vec3 uRtGnd0;
uniform vec4 uRtPool; uniform vec4 uRtPoolC; // pool: xyz, reach. C: rgb, core
uniform vec4 uRtK; // x lamps, y glow, z halo, w flicker
uniform vec4 uRtWave; uniform vec3 uRtWaveC; // xz centre, radius, strength
uniform vec3 uRtDir;
float rtWaveIn(vec3 p){ return uRtWave.z <= 0. ? 1. : 1.-smoothstep(uRtWave.z-6., uRtWave.z, length(p.xz-uRtWave.xy)); }
vec3 rtBaked(vec3 p, vec3 n){
  vec2 uv = (p.xz+n.xz*.8-uRtBox.xy)*uRtBox.zw;
  vec4 c = textureLod(uRtL, uv, 0.); vec3 l = c.rgb*c.rgb*4.;
  vec3 d = textureLod(uRtLD, uv, 0.).rgb*2.-1.;
  float k = mix(.35, 1.2, smoothstep(-.4,.6,dot(n,d)));
  float h = 1.-smoothstep(2.5, 9., p.y)*.6;
  return l*k*h*(.95+.05*sin(uTime*7.+p.x*.7)*sin(uTime*4.3+p.z));
}
vec3 rtPool(vec3 p, vec3 n){
  vec3 d = uRtPool.xyz-p; float r = length(vec3(d.x, d.y*.55, d.z))/uRtPool.w;
  float f = 1.-smoothstep(uRtPoolC.w, 1., r);
  f = f*f*(3.-2.*f)*.75 + f*.25;
  float nl = dot(n, normalize(d+vec3(0.,1.5,0.)));
  return uRtPoolC.rgb*f*mix(.4, 1.1, smoothstep(-.4,.7,nl))*uRtK.w;
}
vec3 rtAmb(vec3 p, vec3 n, float sh){
  float wi = rtWaveIn(p);
  vec3 key = mix(uRtKey0, uRtKey, wi), sky = mix(uRtSky0, uRtSky, wi), gnd = mix(uRtGnd0, uRtGnd, wi);
  float nl = dot(n, uRtDir);
  float lit = smoothstep(-.05,.4,nl)*mix(.7,1.,clamp(nl,0.,1.));
  vec3 o = mix(gnd, sky, n.y*.5+.5) + key*lit*mix(.25,1.,sh);
  if (uRtWave.w > 0.) { float e = (length(p.xz-uRtWave.xy)-uRtWave.z+3.)/2.5; o += uRtWaveC*exp(-e*e)*uRtWave.w; }
  return o;
}
vec3 rtLight(vec3 p, vec3 n, float sh){
  vec3 o = rtAmb(p,n,sh) + rtPool(p,n)*mix(.7,1.,sh) + rtBaked(p,n)*uRtK.x;
  float m = max(o.r,max(o.g,o.b));
  return o/(1.+max(m-1.,0.)*.4);
}
`;

const [DX, DZ] = TUNNEL.secret;
const f1 = (v) => v.toFixed(2);

// vD on rock: x = cap (0 wall .. 1 deep cap) or, when negative, -form; y = floor; z = lichen; w = wet.
// vD on floor: x = worn path.
export function rockMat(U, look) {
  const T = detailTextures();
  return toon({
    vertexColors: true, key: 'rocktunnel-rock', ramp: 0, soft: 0.3,
    uniforms: { ...U, uPaint: { value: T.paint }, uRock: { value: T.rock }, uFloor: { value: caveTextures().floor } },
    vhead: COMMON + CUT + 'attribute vec4 aD; varying vec3 vN; varying vec4 vD; varying vec3 vO; varying float vCut;',
    vert: `vN = normal; vD = aD; vO = transformed; vCut = 0.;
      if (aD.y < .5) { vCut = rtCut(transformed.xz); transformed.y = rtLower(transformed.y, vCut); }`,
    fhead: COMMON + LIGHT + /* glsl */`
      uniform sampler2D uPaint; uniform sampler2D uRock; uniform sampler2D uFloor;
      varying vec3 vN; varying vec4 vD; varying vec3 vO; varying float vCut;
      vec3 cN; float cLich; float cWet; float cGlint; float cOcc; float cCap; float cPath;
      vec3 rHash(vec2 p){ vec3 q = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q += dot(q,q.yxz+33.33); return fract((q.xxy+q.yzz)*q.zyx); }
      vec4 rPeb(vec2 p, float dens, float rmax, float aa){
        vec2 c = floor(p); vec3 h = rHash(c);
        if (h.z > dens) return vec4(0.);
        float r = rmax*(.45+.55*fract(h.x*5.13+h.z*3.7));
        vec2 o = fract(p) - (.5 + (h.xy-.5)*(1.-2.6*rmax));
        float an = h.y*6.283 + h.z*20.; vec2 ax = vec2(cos(an),sin(an));
        vec2 q = vec2(dot(o,ax), dot(o,vec2(-ax.y,ax.x))*1.35);
        float d = (abs(q.x)*.6+length(q)*.6)/r;
        vec2 os = o - vec2(-.3,-.3)*r;
        float sh = 1.-smoothstep(.8,1.5,length(os)/r);
        float m = 1.-smoothstep(1.-aa/r, 1.+aa/r, d);
        return vec4(m, sh, fract(h.x*7.31+h.y*3.1), dot(o/r, vec2(.6,.6))*.6 + (1.-d)*.5);
      }`,
    frag: /* glsl */`{
      vec3 P = vO; vec3 N0 = normalize(vN+vec3(0.,1e-5,0.));
      vec3 dPx = dFdx(P), dPy = dFdy(P);
      float px = max(length(dPx), length(dPy));
      float near = 1.-smoothstep(.03, .09, px);
      float fl = clamp(vD.y,0.,1.);
      vec4 MK = rtMap(P.xz); // r edge, g damp, b moss, a grass
      cN = N0; cLich = 0.; cWet = 0.; cGlint = 0.; cOcc = 1.; cCap = 0.; cPath = 0.;
      vec3 base = diffuseColor.rgb, col = base;
      float top = smoothstep(.55,.85,N0.y);
      vec2 den = P.xz-vec2(${f1(DX)},${f1(DZ)}); float denR = length(den);
      float denK = 1.-smoothstep(11.,16.,denR);
      if (fl < .5) {
        float form = clamp(-vD.x,0.,1.); cCap = clamp(vD.x,0.,1.);
        vec3 bw = pow(abs(N0)+1e-3, vec3(4.)); bw /= bw.x+bw.y+bw.z;
        float S = mix(1./9., 1./5., form);
        vec4 rx = textureGrad(uRock, P.zy*S, dPx.zy*S, dPy.zy*S);
        vec4 rz = textureGrad(uRock, P.xy*S+.37, dPx.xy*S, dPy.xy*S);
        vec4 ry = textureGrad(uRock, P.xz*S*.8+.11, dPx.xz*S*.8, dPy.xz*S*.8);
        vec4 r = rx*bw.x + ry*bw.y + rz*bw.z;
        vec2 t2 = (r.rg*2.-1.);
        vec3 tilt = vec3(0.,t2.y,t2.x)*bw.x + vec3(t2.x,0.,t2.y)*bw.y + vec3(t2.x,t2.y,0.)*bw.z;
        float k = mix(1., .55, form)*(1.-denK*.5);
        vec2 g = vec2(P.x*.8+P.z*.6, P.y) + vec2(0., (P.z*.8-P.x*.6)*.5*bw.y);
        float macro = textureLod(uNoise, (P.xz+P.y*.5)/30., 0.).r;
        float macro2 = textureLod(uNoise, g/11., 0.).g;
        vec3 rc = base*mix(vec3(.92,.95,1.04), vec3(1.1,1.,.9), smoothstep(.3,.7,macro));
        rc *= mix(1., .72+.56*r.b, k);
        float fs = t2.x*.6+t2.y;
        rc *= mix(vec3(1.), mix(vec3(.84,.84,.92), vec3(1.1,1.06,1.), smoothstep(-.4,.4,fs)), k*.8);
        rc = mix(rc, rc*vec3(.55,.52,.56), clamp(r.a*.8*k,0.,1.));
        cOcc = 1.-r.a*.3*k;
        // granite speckle
        vec4 sp = textureGrad(uPaint, g/2.2, dPx.xy/2.2, dPy.xy/2.2);
        float spk = textureGrad(uNoise, (g+P.zx*.37)/3.1, dPx.xz/3.1, dPy.xz/3.1).a;
        rc *= 1.+(sp.a-.5)*.22 + (smoothstep(.62,.7,spk)*.1 - smoothstep(.38,.3,spk)*.1)*near;
        // rust streaks running down
        float streak = textureLod(uNoise, vec2((P.x+P.z)*.09, P.y*.012), 0.).g;
        rc = mix(rc, rc*vec3(1.18,.92,.74), smoothstep(.55,.75,streak*macro2*1.6)*.6*(1.-top));
        // quartz seam
        float seam = abs(fract((P.y*.35+P.x*.08+macro*1.5))-.5);
        rc = mix(rc, rc*1.35+vec3(.03), (1.-smoothstep(.006,.02,seam))*smoothstep(.5,.65,macro2)*.6*(1.-form));
        // gouges left by something huge
        if (denK > 0.) {
          float an = atan(den.y, den.x);
          float gg = sin(an*46.+P.y*1.6+macro2*5.)*.5+.5;
          float g2 = sin(P.y*5.+an*6.+macro*6.)*.5+.5;
          rc *= mix(1., .78+.3*smoothstep(.2,.8,gg)*(.7+.3*g2), denK*(1.-form));
          tilt.y += (g2-.5)*.8*denK*(1.-form);
        }
        rc = mix(rc, rc*vec3(1.12,1.08,1.03), top*.6*(1.-cCap));
        // moss
        float moss = smoothstep(.45,.6, MK.b*(.5+.7*macro2) + top*.25*MK.b + (sp.g-.5)*.3);
        rc = mix(rc, ${glc(0x56663e)}*(.8+.4*sp.a), moss*.6);
        // lichen rosettes
        if (vD.z > .02) {
          vec2 la = P.zy, lb = P.xy+3.7; float lw = bw.x/max(bw.x+bw.z,1e-3);
          lw = smoothstep(.3,.7,lw);
          #define LT(s,o,ch) mix(textureLod(uNoise, lb/s+o, 0.).ch, textureLod(uNoise, la/s+o, 0.).ch, lw)
          float l1 = LT(3.2,0.,b), l2 = LT(1.3,.3,a), l3 = LT(8.,.6,r);
          float m = smoothstep(.5,.68,l3+(vD.z-.6)*.4)*min(vD.z*1.4,1.);
          cLich = m*(.25*smoothstep(.3,.7,l1+l2*.3) + .75*smoothstep(.55,.75,l1*.7+l2*.4));
          rc = mix(rc, mix(rc, ${glc(look.lichen)}*.45, .6), cLich*.7);
        }
        cWet = max(vD.w, MK.g*.5)*(.5+.5*smoothstep(.4,.6,streak));
        rc *= mix(vec3(1.), vec3(.68,.7,.74), cWet);
        cN = normalize(N0 + tilt*.75*k);
        col = rc;
      } else {
        vec2 xz = P.xz;
        vec4 p1 = textureGrad(uPaint, xz/5., dPx.xz/5., dPy.xz/5.);
        vec4 p2 = textureGrad(uPaint, xz/16.+.3, dPx.xz/16., dPy.xz/16.);
        float big = textureLod(uNoise, xz/37., 0.).r;
        float pe = vD.x+(p1.g-.5)*.35+(p2.g-.5)*.4;
        float path = smoothstep(.35,.65,pe); cPath = path;
        const float FS = 1./10.;
        vec4 F = textureGrad(uFloor, xz*FS, dPx.xz*FS, dPy.xz*FS);
        float cover = smoothstep(.45,.6, big*.6+p2.g*.4+(F.b-.5)*.25)*(1.-path*.8)*(1.-denK*.8);
        float aa = clamp(px*.9,.01,.25);
        float joint = (1.-smoothstep(.03, .09+aa, F.a))*smoothstep(.3,.55,p2.a*.5+p1.g*.5+.15);
        vec3 soil = base*vec3(.95,.9,.86)*(.86+.28*p2.g)*(1.+(p1.a-.5)*.22);
        vec3 stone = base*vec3(.98,.98,1.02)*(.9+.25*F.b)*(1.+(p1.r-.5)*.14)*mix(.88,1.04,smoothstep(.05,.5,F.a));
        stone = mix(stone, soil*.62, joint*.85);
        vec3 fc = mix(soil, stone, cover);
        float fringe = smoothstep(.05,.35,pe)*(1.-path);
        float lum = dot(base, vec3(.333));
        vec3 pc = ${glc(look.floor.path)}*(lum/${(0.2).toFixed(2)})*(.92+.14*p2.g)*(1.+(p1.a-.5)*.14);
        pc = mix(pc, base*1.3, .3);
        fc *= 1.-fringe*.1;
        fc = mix(fc, pc, path*.6);
        vec2 ft = (F.rg*2.-1.)*cover*.6;
        if (denK > 0.) {
          // furrows ploughed in sweeping arcs
          vec2 o = den-vec2(3.,2.); float rr = length(o)+p2.g*1.5;
          float fu = sin(rr*5.5+p1.g)*.5+.5, band = smoothstep(.3,.8,sin(rr*.9+1.)*.5+.5)*smoothstep(.3,.6,p2.g+.1);
          fc *= mix(1., .86+.2*fu, band*denK);
          ft += normalize(o+1e-3)*cos(rr*5.5)*.5*band*denK;
        }
        if (near > 0.) {
          float dens = mix(.3,.07,path)+fringe*.35;
          vec4 pb = rPeb(xz*1.7+3.1, dens, .17, px*1.7);
          fc *= 1.-pb.y*.3*near;
          fc = mix(fc, mix(fc, base*1.15, .5)*(.8+.45*pb.z)*(.85+.3*pb.w), pb.x*near);
          vec4 pb2 = rPeb(xz*4.7+7.7, dens*1.3, .2, px*4.7);
          fc *= 1.+(pb2.x*(pb2.z-.3)*.55-pb2.y*.12)*near;
          vec2 gq = xz*6.; vec3 h = rHash(floor(gq));
          cGlint = step(.993,h.z)*(1.-smoothstep(.05,.25,length(fract(gq)-.5)))*(.5+.5*sin(uTime*2.+h.x*40.))*near;
        }
        float moss = smoothstep(.45,.62, MK.b*(.55+.6*p2.g)+(p1.g-.5)*.35);
        fc = mix(fc, mix(fc, ${glc(0x56683c)}*(.75+.5*p1.a)*(.6+lum*2.), .75), moss*.8);
        float grass = smoothstep(.4,.6, MK.a+(p1.g-.5)*.4+(p2.g-.5)*.3-path*.25);
        fc = mix(fc, mix(${glc(0x5f7f3c)}, ${glc(0x848c48)}, p2.g)*(.75+.35*p1.r), grass*.9);
        if (vD.z > .02) {
          float l1 = textureLod(uNoise, xz/3., 0.).b, l2 = textureLod(uNoise, xz/1.2, 0.).a, l3 = textureLod(uNoise, xz/7., 0.).g;
          cLich = smoothstep(.6,.8, l1*.7+l2*.4)*smoothstep(.5,.65,l3)*vD.z;
          fc = mix(fc, mix(fc, ${glc(look.lichen)}*.45, .6), cLich*.6);
        }
        cWet = max(vD.w, MK.g*smoothstep(.35,.6,p2.g+MK.g*.3));
        cWet = max(cWet, 1.-smoothstep(-.25,-.08,P.y+(p1.g-.5)*.1));
        fc *= mix(vec3(1.), vec3(.62,.64,.7), cWet);
        col = fc;
        cN = normalize(N0+vec3(ft.x,0.,ft.y)*.45+vec3(p1.g-.5,0.,p1.a-.5)*.15);
      }
      diffuseColor.rgb = col;
    }`,
    fnorm: 'normal = normalize((viewMatrix*vec4(cN,0.)).xyz);',
    outc: /* glsl */`{
      vec3 alb = diffuseColor.rgb, P = vHdW;
      float fl = step(.5, vD.y);
      vec3 V = normalize(cameraPosition-P);
      vec3 L = rtLight(P, cN, mix(1., hdShadow, mix(.5,.9,fl)))*cOcc;
      vec3 albB = mix(alb, vec3(dot(alb,vec3(.333))), .2);
      vec3 o = albB*L;
      float fr = 1.-max(dot(cN,V),0.);
      o += L*smoothstep(.6,.95,fr)*.06*(1.-fl);
      // sheen on wet stone
      if (cWet > .01) {
        vec3 H = normalize(V+normalize(uRtPool.xyz-P+vec3(0.,2.,0.)));
        vec3 Ns = normalize(mix(normalize(vN), cN, .35));
        float s = pow(max(dot(Ns,H),0.), 60.);
        o += min(L,vec3(1.))*cWet*(smoothstep(.4,.9,s)*.1 + fr*fr*.05);
      }
      // the trodden way keeps a trace of light in the dark
      o += alb*vec3(.05,.055,.075)*cPath*max(uRtK.y-.5,0.);
      float pulse = .75+.25*sin(uTime*1.1+vO.x*.35+vO.z*.27);
      o += ${glc(look.lichen)}*cLich*.2*uRtK.y*uRtK.y*pulse;
      o += (L*.5+vec3(.06))*cGlint*.6;
      // solid rock fades into the dark away from the passages
      float fade = cCap*mix(1., .8, vCut);
      o *= mix(1., .1, smoothstep(.3,1.,fade));
      o *= mix(1., .62, vCut*smoothstep(.5,4.,vO.y));
      outgoingLight = o;
    }`,
  });
}

// Props from the town Kit. aA: anchor xz, cut mode (see rtPropCut).
export const TFX = { gloss: 1, glow: 3, soft: 9, ember: 10, dim: 11 };
export function propMat(U) {
  return toon({
    vertexColors: true, key: 'rocktunnel-prop', soft: 0.18, ramp: 0.02,
    uniforms: { ...U, uSurf: { value: surfaceArray() } },
    vhead: COMMON + CUT + 'attribute vec4 aS; attribute vec4 aA; varying vec4 vS; varying vec2 vT; varying float vFade; varying float vY;',
    vert: /* glsl */`vS = aS; vT = uv; vY = transformed.y; vFade = 1.;
      if (aS.y > 0.) { float ph = aS.w*6.283 + transformed.y*2.2; transformed.x += sin(uTime*1.7+ph)*aS.y; transformed.z += cos(uTime*1.3+ph*1.3)*aS.y*.8; }
      float c = rtPropCut(aA, transformed);
      if (aA.z > 2.5) vFade = 1.-c;
      else if (aA.z > 1.5) transformed.y = transformed.y < .4 ? transformed.y : .4+(transformed.y-.4)*mix(1.,.25,c);
      else if (aA.z > .5) transformed.y = rtLower(transformed.y, c);`,
    fhead: COMMON + LIGHT + 'uniform highp sampler2DArray uSurf; varying vec4 vS; varying vec2 vT; varying float vFade; varying float vY;',
    frag: /* glsl */`
      if (vFade < .999 && smoothstep(.4,.6,vFade) <= hdIGN(gl_FragCoord.xy)*.98+.01) discard;
      vec3 tx = texture(uSurf, vec3(vT, floor(vS.x+.5))).rgb*1.25;
      diffuseColor.rgb *= tx;`,
    outc: /* glsl */`{
      float fx = floor(vS.z+.5);
      vec3 Vw = normalize(cameraPosition-vHdW);
      vec3 Nw = transformDirectionByInverseViewMatrix(normal, viewMatrix);
      vec3 alb = diffuseColor.rgb;
      float ndv = max(dot(Nw,Vw),0.);
      if (fx == 3.) {
        outgoingLight = alb*(1.6+2.*ndv*ndv)*(.92+.08*sin(uTime*9.+vHdW.x*3.)*sin(uTime*5.3+vHdW.z));
      } else if (fx == 9.) {
        outgoingLight = alb*(.55+.75*ndv)*(.85+.15*sin(uTime*1.6+vS.w*6.283))*mix(.75,1.1,clamp(uRtK.y-.4,0.,1.));
      } else if (fx == 10.) {
        outgoingLight = alb*(1.2+1.*sin(uTime*3.+vHdW.x*9.+vHdW.z*7.)*.5+.5);
      } else {
        vec3 L = rtLight(vHdW, Nw, mix(1.,hdShadow,.7));
        outgoingLight = alb*L*1.1;
        float fr = 1.-ndv;
        outgoingLight += L*smoothstep(.6,.9,fr)*.05;
        if (fx == 1.) {
          vec3 H = normalize(Vw+normalize(uRtPool.xyz-vHdW+vec3(0.,3.,0.)));
          float s = pow(max(dot(Nw,H),0.), 24.);
          outgoingLight += (alb*.6+.2)*L*smoothstep(.3,.7,s)*.4;
        } else if (fx == 11.) outgoingLight += alb*.22;
      }
    }`,
  });
}

/** Shadow caster for props: overhead timbers cast none, so they leave no bars across the path. */
export function propDepth(maxY = 3.2) {
  const m = new THREE.MeshDepthMaterial();
  m.customProgramCacheKey = () => 'rocktunnel-depth' + maxY;
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vRtY;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRtY = transformed.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vRtY;').replace('void main() {', `void main() {\nif (vRtY > ${maxY.toFixed(2)}) discard;`);
  };
  return m;
}
