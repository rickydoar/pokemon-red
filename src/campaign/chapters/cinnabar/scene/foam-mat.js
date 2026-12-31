import * as THREE from 'three';
import { toon, shader } from '../../../../hd/shared.js';
import { LIGHT_GLSL } from '../../../../hd/cave/light.js';
import { glc, CUT_GLSL } from '../../../../hd/cave/mats.js';
import { iceTexture } from './foam-tex.js';

// Surfaces of the Seafoam cavern: glacial ice, snow, clear floor ice, frosted stone and crystals.

export const NREFL = 8;

const HEAD = LIGHT_GLSL + CUT_GLSL + /* glsl */`
uniform sampler2D uIce; uniform sampler2D uRefl; uniform mat4 uReflMat; uniform float uReflOn;
uniform vec4 uDais; uniform vec4 uGrotto; uniform vec4 uFlare; uniform vec4 uRP[${NREFL}]; uniform vec3 uRC[${NREFL}];
uniform float uWaterY;
varying vec3 vN; varying vec4 vD;
vec3 fN; float fSnow; float fIce; float fGlow; float fCrack; float fInner; float fSheen; float fGlint; float fSigil; float fStone; float fFloor; float fRim; float fSeam;
vec3 fHash(vec2 p){ vec3 q = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q += dot(q,q.yxz+33.33); return fract((q.xxy+q.yzz)*q.zyx); }
float fLine(float d, float w, float aa){ return 1.-smoothstep(w, w+aa, abs(d)); }
float fSeg(vec2 p, vec2 a, vec2 b){ vec2 pa = p-a, ba = b-a; return length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.)); }
// six-fold snowflake inlay
float fFlake(vec2 o, float R, float aa){
  float r = length(o); float a = atan(o.y,o.x+1e-5);
  float s = 1.0472; a = mod(a+s*.5, s)-s*.5;
  vec2 p = vec2(cos(a), abs(sin(a)))*r/R;
  float d = fSeg(p, vec2(.16,0.), vec2(.86,0.));
  d = min(d, fSeg(p, vec2(.36,0.), vec2(.52,.15)));
  d = min(d, fSeg(p, vec2(.54,0.), vec2(.68,.13)));
  d = min(d, fSeg(p, vec2(.70,0.), vec2(.79,.08)));
  d = min(d, fSeg(p, vec2(.16,0.), vec2(.12,.07)));
  d = min(d, fSeg(p, vec2(.44,.254), vec2(.52,.30)));
  return 1.-smoothstep(.011, .011+aa/R, d);
}
`;

// vD: x snow, y floor, z inner glow, w flow streaks (negative: stone)
const FRAG = /* glsl */`
{
  vec3 P = vHdW; vec3 L = vHdL; vec3 N0 = normalize(vN+vec3(0.,1e-5,0.));
  vec3 dPx = dFdx(L), dPy = dFdy(L);
  float px = max(length(dPx), length(dPy));
  vec3 toC = cameraPosition-P; float dist = length(toC); vec3 V = toC/max(dist,1e-3);
  float near = 1.-smoothstep(12., 36., dist);
  fFloor = clamp(vD.y,0.,1.);
  CV_DISSOLVE(P, max(fFloor, 1.-smoothstep(.15,.6,P.y)))
  fN = N0; fSnow = 0.; fIce = 0.; fGlow = vD.z; fCrack = 0.; fInner = 0.; fSheen = 0.; fGlint = 0.; fSigil = 0.; fRim = 0.; fSeam = 0.;
  fStone = clamp(-vD.w,0.,1.);
  float flow = clamp(vD.w,0.,1.);
  vec3 base = diffuseColor.rgb, col = base;
  float snowV = vD.x;
  float macro = textureLod(uNoise, (L.xz+L.y*.45)/38., 0.).r;
  float macro2 = textureLod(uNoise, (L.zx+L.y*.6)/13., 0.).g;

  if (fFloor < .99) {
    vec3 an = abs(N0);
    vec3 bw = pow(an+1e-3, vec3(4.)); bw /= bw.x+bw.y+bw.z;
    float S = mix(1./11., 1./4., fStone);
    vec4 t = textureGrad(uIce, L.zy*S, dPx.zy*S, dPy.zy*S)*bw.x + textureGrad(uIce, L.xz*S+.31, dPx.xz*S, dPy.xz*S)*bw.y + textureGrad(uIce, L.xy*S+.63, dPx.xy*S, dPy.xy*S)*bw.z;
    // dominant plane for the interior layers
    vec2 uv = an.x > an.z ? L.zy : L.xy; vec2 vv = an.x > an.z ? V.zy : V.xy;
    if (an.y > max(an.x, an.z)) { uv = L.xz; vv = V.xz; }
    vec2 par = -vv/max(abs(dot(N0,V)),.35);
    vec4 in1 = texture(uIce, (uv+par*.7)/7.+.17);
    vec4 in2 = texture(uIce, (uv*vec2(1.,.7)+par*1.8)/16.+.52);
    // melt dimples bend the normal
    float S2 = 1./5.;
    vec2 u2 = uv*S2;
    float b0 = texture(uIce, u2).b, b1 = texture(uIce, u2+vec2(.012,0.)).b, b2 = texture(uIce, u2+vec2(0.,.012)).b;
    vec2 g = vec2(b1-b0, b2-b0)*5.;
    vec3 tilt = an.y > max(an.x,an.z) ? vec3(g.x,0.,g.y) : an.x > an.z ? vec3(0.,g.y,g.x) : vec3(g.x,g.y,0.);
    // vertical flow of frozen water
    float fl2 = flow*(1.-smoothstep(.5,.85,an.y));
    vec2 fu = vec2(uv.x*.9, L.y*.09);
    float st = texture2D(uNoise, fu*.5).r*.6 + texture2D(uNoise, fu*vec2(1.3,.8)+.4).g*.4;
    float streak = smoothstep(.52,.7,st)*fl2;
    // broad strata in the glacier
    float sy = (L.y + L.x*.08 - L.z*.05 + macro*5.)*.33;
    float band = smoothstep(.55,.62,fract(sy))*(1.-smoothstep(.7,.95,fract(sy)));
    float tone = smoothstep(.35,.65,macro*.7+macro2*.3);
    vec3 ic = base*mix(vec3(.6,.66,1.), vec3(1.05,1.2,1.1), tone);
    ic *= 1. + band*.18*(1.-flow);
    ic *= mix(1., .75+.45*smoothstep(.3,.6,st), fl2);
    ic = mix(ic, ic*1.4+vec3(.03,.06,.08), streak*.55);
    fInner = smoothstep(.4,.75,in2.a*.8+in1.a*.2);
    fCrack = max(smoothstep(.55,.95,t.r)*.8, smoothstep(.3,.9,in1.r)*.45)*(1.-flow*.7)*(1.-fStone);
    fSeam = smoothstep(.6,.95,t.r);
    fSheen = streak;
    // stone: chiselled plates
    vec3 sc = base*(.75+.45*t.g)*(1.-smoothstep(.4,.9,t.r)*.5);
    col = mix(ic, sc, fStone);
    fN = normalize(N0 - tilt*mix(.3,.12,flow)*(1.-fFloor)*(.3+.7*near) + (t.g-.5)*fStone*vec3(.5,.3,-.4));
    // snow settles on ledges
    float top = smoothstep(.45,.8,N0.y+(t.a-.5)*.5);
    fSnow = smoothstep(.35,.6, snowV*mix(top, 1., step(.9,snowV)) + (t.a-.5)*.35 + (macro2-.5)*.3);
    fSnow = max(fSnow, smoothstep(.5,.7, t.a*.6+N0.y*.4+.1)*fStone*.7);
  }
  if (fFloor > .01) {
    vec2 xz = P.xz;
    vec4 t = textureGrad(uIce, xz/12., dPx.xz/12., dPy.xz/12.);
    vec4 n1 = textureGrad(uNoise, xz/9., dPx.xz/9., dPy.xz/9.);
    float e = snowV*1.3-.15 + (n1.r-.5)*.5 + (macro2-.5)*.45 + (t.a-.5)*.2;
    // the roost's inlaid dais
    vec2 o = xz-uDais.xy; float rr = length(o);
    float onDais = uDais.z > 0. ? 1.-smoothstep(uDais.z-.02, uDais.z+.02+px, rr) : 0.;
    float snow = smoothstep(.46,.56,e)*(1.-onDais);
    float rim = smoothstep(.25,.5,e)*(1.-snow)*(1.-onDais);
    vec2 par = -V.xz/max(V.y,.3);
    vec4 i1 = textureGrad(uIce, (xz+par*.35)/8.+.4, dPx.xz/8., dPy.xz/8.);
    vec4 i2 = textureGrad(uIce, (xz+par*1.1)/19.+.1, dPx.xz/19., dPy.xz/19.);
    vec3 deep = ${glc(0x0a2c78)}, mid = ${glc(0x2a8ae0)};
    float cloud = smoothstep(.4,.8,i2.a*.7+i1.a*.3);
    vec3 ice = mix(deep, mid, cloud*.7+t.g*.25);
    ice = mix(ice, base, .18);
    float cr = max(smoothstep(.5,.95,t.r), smoothstep(.35,.9,i1.r)*.5);
    cr = max(cr, smoothstep(.5,.95,i2.r)*.3);
    ice = mix(ice, ${glc(0xbfe8ff)}, cr*.6);
    ice += mid*smoothstep(.1,.4,t.r)*.25;
    // trapped bubbles
    if (near > 0.) {
      vec2 bq = (xz+par*.25)*5.; vec3 h = fHash(floor(bq));
      float bd = length(fract(bq)-.5-(h.xy-.5)*.5);
      ice += vec3(.25,.35,.45)*(1.-smoothstep(.04,.1,bd))*step(.8,h.z)*near*smoothstep(.4,.6,n1.g);
    }
    ice = mix(ice, ${glc(0x90c8f4)}, rim*rim*.6);
    // wind-combed snow
    vec2 wq = mat2(.8,.6,-.6,.8)*xz;
    float rip = sin(wq.y*5.5 + n1.r*9. + macro2*6.);
    float ripple = smoothstep(.2,.9,rip)*smoothstep(.35,.6,n1.g)*near;
    float dune = textureGrad(uNoise, wq/vec2(30.,12.), dPx.xz/20., dPy.xz/20.).r;
    vec3 sn = base*mix(vec3(.84,.89,1.), vec3(1.05), smoothstep(.25,.75,dune*.7+n1.g*.3))*(1.-ripple*.1);
    sn *= mix(.9, 1., smoothstep(.5,.7,e));
    vec3 fc = mix(ice, sn, snow);
    float aa = clamp(px,.01,.15);
    if (uDais.z > 0. && rr < uDais.z+4.) {
      float R = uDais.z;
      float ang = atan(o.y,o.x+1e-5);
      float hexd = cos(mod(ang+1.0472*.5,1.0472)-.5236)*rr;
      vec3 dc = mix(${glc(0x1a4aa8)}, ${glc(0x5aa8f0)}, smoothstep(R,0.,rr)*.7+cloud*.3);
      dc = mix(dc, ${glc(0xc8ecff)}, cr*.25);
      float seg = floor((ang/6.2832+.5)*24.);
      dc *= .9+.2*fHash(vec2(seg, floor(rr/1.6))).x;
      float fl = fFlake(o, R*.92, aa);
      float rings = max(fLine(rr-R*.95, .035, aa), max(fLine(rr-R*.88, .015, aa)*.7, fLine(hexd-R*.3, .02, aa)*.8));
      float outer = fLine(rr-R-1.2, .03, aa)*.6 + fLine(rr-R-1.5, .015, aa)*.4;
      vec2 tq = vec2((fract(ang/6.2832*48.)-.5)*6.2832*rr/48., rr-R*1.0-1.35);
      float tick = (1.-smoothstep(.05,.08+aa,abs(tq.x)+abs(tq.y)*.5))*.5;
      fSigil = max(max(fl, rings)*onDais, max(outer, tick));
      fc = mix(fc, dc, onDais);
      // frost feathers radiating out from the dais
      float ray = smoothstep(.6,1.,sin(ang*36.+n1.r*3.))*(1.-smoothstep(R, R+3.5, rr))*(1.-onDais);
      fc = mix(fc, ${glc(0xd8f0ff)}, ray*.35);
      cr *= 1.-onDais*.6;
    }
    if (near > 0.) {
      vec2 g = xz*7.; vec3 h = fHash(floor(g));
      float gd = length(fract(g)-.5-(h.xy-.5)*.5);
      float gk = 1.-smoothstep(uGrotto.z, uGrotto.z+3., distance(xz,uGrotto.xy));
      fGlint = step(.965-gk*.06,h.z)*(1.-smoothstep(.06,.2,gd))*(.5+.5*sin(uTime*2.3+h.x*50.+dot(V.xz,vec2(9.))))*near*mix(.5,1.,snow);
    }
    float wet = 1.-smoothstep(.02,.25,P.y-uWaterY+(n1.r-.5)*.1);
    fc *= mix(vec3(1.), vec3(.55,.7,.95), wet);
    col = mix(col, fc, fFloor);
    fSnow = mix(fSnow, snow, fFloor);
    fIce = (1.-snow)*fFloor;
    fCrack = mix(fCrack, cr*.5, fFloor);
    fInner = mix(fInner, cloud, fFloor);
    fRim = rim*fFloor;
    vec3 fn = normalize(N0 + vec3(n1.r-.5,0.,n1.g-.5)*mix(.02,.25,snow) + vec3(.48,0.,.8)*rip*.06*snow*near);
    fN = normalize(mix(fN, fn, fFloor));
  }
  // snow albedo keeps the baked occlusion of the vertex colour
  float lum = clamp(max(base.r,max(base.g,base.b))*1.25, .5, 1.3);
  col = mix(col, ${glc(0xa4bce6)}*lum, fSnow*(1.-fFloor));
  diffuseColor.rgb = col;
}
`;

const OUT = /* glsl */`
{
  vec3 P = vHdW; vec3 alb = diffuseColor.rgb;
  vec3 toC = cameraPosition-P; float dist = length(toC); vec3 V = toC/max(dist,1e-3);
  vec3 B = cvBaked(P, fN);
  float sh = mix(1., .45+.55*hdShadow, fFloor*.9);
  float ndv = max(dot(fN,V),0.), fr = 1.-ndv;
  float clear = (1.-fSnow)*(1.-fStone)*(1.-fFloor);
  vec3 o = outgoingLight*uCvKey + alb*B*sh;
  vec3 Rf = reflect(-V, fN);

  if (clear > .01) {
    // light carried through the body of the ice
    vec3 thru = cvIrr(P - fN*1.5 + vec3(0.,.5,0.));
    vec3 hue = normalize(alb+1e-3)*1.7;
    vec3 body = hue*(.02+.07*fInner) + thru*hue*(.08+.3*fInner);
    body += hue*fGlow*(.12+.7*fInner)*(.85+.15*sin(uTime*.9+P.x*.3+P.y*.4));
    // form shading from above keeps masses readable
    float up = dot(fN, normalize(vec3(.45,.75,.5)));
    up = smoothstep(-.5,-.2,up)*.5+smoothstep(.25,.5,up)*.5;
    vec3 ice = o*mix(vec3(.5,.58,.95), vec3(1.1,1.12,1.1), up)*.85 + body;
    ice += (hue*.3+B*.4+vec3(.02,.05,.08))*fCrack*(.5+fGlow);
    ice += (B*.3+hue*.08)*fSheen;
    // fresnel sheen and painted highlights
    vec3 env = mix(${glc(0x0a1c48)}, ${glc(0x6ab8ff)}, smoothstep(-.2,.9,Rf.y));
    ice += (env*.4+B*.35)*pow(fr,3.)*.8;
    vec3 H = normalize(V+normalize(vec3(.4,.8,.45)));
    float sp = pow(max(dot(fN,H),0.), 60.);
    vec3 H2 = normalize(V+normalize(vec3(-.6,.5,-.5)));
    sp = max(sp, pow(max(dot(fN,H2),0.), 90.)*.7);
    ice += (vec3(.5,.75,1.)+B*.6)*smoothstep(.4,.6,sp)*.5;
    ice += hue*smoothstep(.65,.95,fr)*.1;
    o = mix(o, ice, clear);
  }
  if (fStone > .01) {
    // frost rime and glowing seams in the stone
    o += vec3(.25,.4,.6)*smoothstep(.5,.9,fr)*.5*fStone;
    o += vec3(.15,.55,1.1)*fSeam*fGlow*fStone*(1.-fSnow);
  }
  // snow: cool bounce in the shade
  o += alb*vec3(.01,.03,.08)*fSnow;

  if (fIce > .01) {
    float fres = .15+.85*pow(1.-ndv,2.5);
    vec3 irr = cvIrr(P+vec3(0.,1.,0.));
    vec3 refl;
    if (uReflOn > .5) {
      vec4 rc = uReflMat*vec4(P,1.);
      vec2 uv = rc.xy/max(rc.w,1e-4) + fN.xz*.25;
      refl = textureLod(uRefl, clamp(uv,.002,.998), .8).rgb*.65 + textureLod(uRefl, clamp(uv+vec2(0.,.012),.002,.998), 2.2).rgb*.35;
      refl = refl/(1.+max(refl.r,max(refl.g,refl.b))*.3);
    } else {
      refl = mix(${glc(0x16346e)}, ${glc(0x3a78c8)}, smoothstep(0.,.8,Rf.y)) + irr*.35;
      for (int i = 0; i < ${NREFL}; i++) {
        vec3 Lv = uRP[i].xyz-P; float l = length(Lv); Lv /= max(l,1e-3);
        vec2 hz = normalize(Lv.xz+1e-4), rz = normalize(Rf.xz+1e-4);
        float side = dot(hz,rz) > 0. ? abs(hz.x*rz.y-hz.y*rz.x) : 1.;
        float wdt = .06*uRP[i].w*(6./(l+4.))+.015;
        float s = (1.-smoothstep(0.,wdt*1.6,side))*(1.-smoothstep(.05,.6,abs(Lv.y-Rf.y)));
        refl += uRC[i]*s*s*(1.-smoothstep(15.,50.,l));
      }
    }
    vec3 ice = alb*(.3+min(irr,vec3(1.5))*.4) + alb*B*.3*sh + (alb+vec3(.02,.08,.14))*fGlow*.6;
    float k = clamp(fres*.8+.25, 0., .9)*(1.-fRim*.6)*(1.-fCrack*.5);
    ice = mix(ice, refl*vec3(.85,.95,1.1), k) + ice*.3*k;
    ice += vec3(.2,.35,.5)*fCrack*.35;
    ice *= mix(.7,1.,hdShadow);
    o = mix(o, ice, fIce);
  }
  o += (B+vec3(.4,.55,.8))*fGlint*2.2;
  if (fSigil > 0.) {
    float rr = length(P.xz-uDais.xy);
    float wave = .65+.35*sin(uTime*1.4-rr*1.3);
    o += vec3(.25,.6,1.3)*fSigil*wave*uDais.w;
  }
  if (uFlare.w > 0.) {
    float d = distance(P, uFlare.xyz);
    o += (alb+.15)*vec3(.5,.8,1.3)*uFlare.w*exp(-d*.12);
  }
  outgoingLight = o;
}
`;

export function iceMat(U, { key = '', vhead = '', vert = '' } = {}) {
  return toon({
    vertexColors: true, key: 'seafoam-ice' + key, ramp: 0, soft: 0.3, shade: 0xd8e4ff,
    uniforms: { ...U, uIce: { value: iceTexture() } },
    vhead: 'attribute vec4 aD; varying vec3 vN; varying vec4 vD;' + vhead,
    vert: 'vN = normalize(mat3(modelMatrix)*objectNormal); vD = aD;' + vert,
    fhead: HEAD, frag: FRAG,
    fnorm: 'normal = normalize((viewMatrix*vec4(fN,0.)).xyz);',
    outc: OUT,
  });
}

// Clear ice crystals. Same vertex layout as the cave crystals: vD = height, across face, seed, face random (+2 bevel).
export function gemMat(U) {
  return shader({
    uniforms: { ...U, uIce: { value: iceTexture() } }, vertexColors: true,
    vertexShader: /* glsl */`
      attribute vec4 aD; varying vec3 vW; varying vec3 vN; varying vec3 vC; varying vec4 vD;
      void main(){
        vec3 p = position;
        if (aD.z > 1.) { float s = aD.z*6.283; p.y += sin(uTime*.8+s)*.25; p.x += sin(uTime*.5+s*1.7)*.08; }
        vW = (modelMatrix*vec4(p,1.)).xyz; vN = normalize(mat3(modelMatrix)*normal); vC = color; vD = aD;
        gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.); }`,
    fragmentShader: CUT_GLSL + /* glsl */`
      uniform float uCvGem; uniform sampler2D uIce; uniform vec4 uFlare; uniform vec4 uDais;
      varying vec3 vW; varying vec3 vN; varying vec3 vC; varying vec4 vD;
      void main(){
        CV_DISSOLVE(vW, 0.)
        vec3 N = normalize(vN+vec3(0.,1e-5,0.)), V = normalize(cameraPosition-vW);
        float h = vD.x, u = vD.y, seed = fract(vD.z), bev = step(1.5,vD.w), fr = fract(vD.w);
        float ndv = max(dot(N,V),0.), fres = pow(1.-ndv, 2.5);
        vec3 col = vC, sat = col*col*1.5;
        vec3 deep = sat*.22 + vec3(.005,.015,.06);
        vec3 mid = mix(col,sat,.75)*.95;
        vec3 hot = mix(col, vec3(1.), .35)*2.1;
        vec3 R = refract(-V, N, .76);
        vec3 ip = vW + R*1.1;
        vec4 t = texture2D(uIce, (ip.xy+ip.z*vec2(.7,.3))*.22+seed);
        float n2 = texture2D(uNoise, vec2((u+dot(R,vec3(.7,0.,.7))*.8)*.12+fr*5., h*.35-uTime*.015)+seed*3.).g;
        float core = 1.-abs(u);
        float key = dot(N, normalize(vec3(.55,.45,.7)));
        float facet = smoothstep(-.7,.9,key)*.75 + fr*.35;
        float g = clamp(h*.55 + facet*.5 + (t.a-.5)*.3 - .12, 0., 1.3);
        vec3 c = mix(deep, mid, smoothstep(.1,.7,g));
        c = mix(c, hot, smoothstep(.82,1.25,g+core*.1));
        c += mid*smoothstep(.3,1.,core)*smoothstep(.1,.6,h)*.25*(1.-bev);
        c += mid*smoothstep(.55,.75,n2)*.3*(1.-bev);
        c += mix(col,vec3(1.),.5)*smoothstep(.5,.95,t.r)*.3*(1.-bev);
        float gl = fract(h*1.1+u*.22+fr*7.+dot(V.xz,N.zx)*.5);
        float sheen = smoothstep(0.,.02,gl)*(1.-smoothstep(.1,.13,gl)) + smoothstep(.17,.18,gl)*(1.-smoothstep(.2,.22,gl))*.7;
        c += mix(col,vec3(1.),.6)*sheen*.35*step(.5,fr)*(1.-bev);
        float e = smoothstep(.9,1.,abs(u))*(1.-bev);
        c = mix(c, mix(mid,hot,.3+.5*h)*(1.+.3*h), max(bev*.6, e*.45));
        float wave = smoothstep(.8,1.,sin(h*4.-uTime*1.1+seed*6.283)*.5+.5);
        c += sat*fres*.45 + hot*wave*.1;
        // frost at the root
        c = mix(c, vec3(.55,.7,.95)*(.6+.5*facet), (1.-smoothstep(0.,.12,h+(t.a-.5)*.15))*.5*step(vD.z,1.));
        float k = (.9+.1*sin(uTime*1.4+seed*6.283))*uCvGem;
        float roost = (1.-smoothstep(16.,26.,distance(vW.xz,uDais.xy)));
        k *= mix(1., .45+.55*uDais.w, roost);
        if (uFlare.w > 0.) k += uFlare.w*exp(-distance(vW,uFlare.xyz)*.1)*1.5;
        c *= k;
        gl_FragColor = vec4(hdDim(mix(c, hdFog(c, vW), .7)), 1.);
      }`,
  });
}

export function reflUniforms(list) {
  const rp = [], rc = [];
  for (let i = 0; i < NREFL; i++) { const L = list[i]; rp.push(L ? new THREE.Vector4(L.x, L.y, L.z, L.size || 1) : new THREE.Vector4(0, -999, 0, 1)); rc.push(L ? new THREE.Color(L.col).multiplyScalar(L.k ?? 1) : new THREE.Color(0, 0, 0)); }
  return { uRP: { value: rp }, uRC: { value: rc } };
}
