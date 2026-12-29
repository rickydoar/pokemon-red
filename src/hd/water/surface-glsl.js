import { FIELD_GLSL } from '../field.js';

export const MAX_RIPPLES = 16;
export const MAX_FALLS = 4;

export const COMMON = (defs) => /* glsl */`
${defs}
${FIELD_GLSL}
uniform float uT;
uniform sampler2D uWData; uniform vec2 uWTexel;
uniform sampler2D uWaveTex; uniform sampler2D uStrokeTex; uniform sampler2D uFoamTex;
uniform vec4 uBounds; // minx, minz, maxx, maxz
uniform vec3 uSeaward; // xz axis in xy, start in z

vec4 wData(vec2 p){ return textureLod(uWData, (p-uFieldRect.xy)/uFieldRect.zw*(1.-uWTexel)+uWTexel*.5, 0.); }
float wOutside(vec2 p){ vec2 o = max(uFieldRect.xy-p, p-(uFieldRect.xy+uFieldRect.zw)); return max(max(o.x,o.y),0.); }

// Gerstner swell. Returns displacement; accumulates normal terms.
void wGerstner(vec2 p, vec2 dir, float len, float amp, float steep, inout vec3 d, inout vec3 n){
  float k = 6.2832/len, c = sqrt(9.8/k)*.8;
  float f = k*(dot(dir,p)-c*uT);
  float s = sin(f), co = cos(f), q = steep/(k*4.);
  d.xz += dir*(q*co); d.y += amp*s;
  n.xz -= dir*(k*amp*co); n.y -= q*k*s;
}
void wSwell(vec2 p, float m, out vec3 d, out vec3 n){
  d = vec3(0.); n = vec3(0.,1.,0.);
  if (m < .002) return;
  wGerstner(p, vec2(-.287,-.958), 23., .26, .6, d, n);
  wGerstner(p, vec2(.371,-.929), 14.3, .15, .55, d, n);
  wGerstner(p, vec2(-.707,-.707), 9.1, .08, .5, d, n);
  wGerstner(p, vec2(.6,-.8), 37., .16, .35, d, n);
  d *= m; n = normalize(mix(vec3(0.,1.,0.), n, m));
}
// 0 inland of the coast (outside the field), 1 toward open sea.
float wSeaward(vec2 p){ return dot(uSeaward.xy, uSeaward.xy) > .5 ? smoothstep(uSeaward.z+25., uSeaward.z+70., dot(p,uSeaward.xy)) : 1.; }
float wSwellMask(vec2 p, float depth, vec4 D, float outD){
#ifdef W_OPEN
  float m = D.g*smoothstep(2.6, 6.5, depth)*smoothstep(8., 30., D.r);
  if (outD > 0.) {
    m = mix(m, wSeaward(p), smoothstep(0., 40., outD));
  }
  return m;
#else
  return 0.;
#endif
}
`;

export const VERT = /* glsl */`
{
  vec2 p = (modelMatrix*vec4(transformed,1.)).xz;
#if defined(W_OPEN) && !defined(W_STRIP)
  p = clamp(p, uBounds.xy, uBounds.zw);
  transformed.xz = p - modelMatrix[3].xz;
  float outD = wOutside(p);
  float depth = uWaterY-fieldH(p);
  if (outD > 0.) depth = depth < 1. ? 9. : mix(depth, 9., smoothstep(0.,30.,outD));
  float dist = length(p-cameraPosition.xz);
  float m = wSwellMask(p, depth, wData(p), outD)*(1.-smoothstep(60.,130.,dist));
  vec3 d, n; wSwell(p, m, d, n);
  transformed += d;
#endif
}
`;

export const FHEAD = /* glsl */`
uniform sampler2D uRefl; uniform mat4 uReflMat; uniform float uReflOn;
uniform sampler2D uFlowTex; uniform vec2 uFlowTexel;
uniform vec4 uRip[${MAX_RIPPLES}]; // x, z, age, strength
uniform int uRipN;
uniform vec4 uFallsA[${MAX_FALLS}]; // landing x, z, dir x, dir z
uniform vec4 uFallsB[${MAX_FALLS}]; // half width, scale, on, 0
uniform vec3 uCShallow; uniform vec3 uCMid; uniform vec3 uCDeep; uniform vec3 uCAbyss; uniform vec3 uCClear;

float wAA(float e, float w, float v){ return smoothstep(e-w, e+w, v); }
const mat2 WROT = mat2(.8,.6,-.6,.8);
vec2 wDx, wDy; // screen derivatives of world xz, valid inside branches
vec4 wTex(sampler2D t, vec2 uv, float s){ return textureGrad(t, uv, wDx/s, wDy/s); }
// coverage 0..1 -> lacy foam mask
float wLace(float n, float cov, float aa){ float t = mix(1.+aa, -aa, clamp(cov,0.,1.)); return smoothstep(t-aa, t+aa, n); }
// One twinkling sparkle per cell, stretched across the view.
vec2 wRight;
float wSparkle(vec2 p, float cell, float dens, float px){
  vec2 g = p/cell, id = mod(floor(g), 251.), f = fract(g)-.5;
  float h = hdHash(id), h2 = hdHash(id+17.31);
  float life = uT*(1.+h2*1.8)+h*10.;
  float ph = fract(life), cyc = mod(floor(life), 97.);
  float on = step(hdHash(id+cyc*1.37), dens);
  vec2 o = (vec2(hdHash(id+cyc+3.1), hdHash(id+cyc+7.7))-.5)*.4;
  vec2 d = (f-o)*cell;
  d = vec2(dot(d,wRight)*.6, dot(d,vec2(-wRight.y,wRight.x))*1.2);
  float tw = sin(ph*3.14159); tw *= tw;
  float r = max(cell*(.025+.05*h*h), px*.7)*(.4+.6*tw);
  float core = 1.-smoothstep(r*.3, r+px*.6, length(d));
  return core*on*tw*(.5+h2);
}

// Layered ripple slopes in world xz.
vec3 wRipples(vec2 p, float t, float sc){
  vec2 a = p/(11.*sc) + vec2(.021,.013)*t;
  vec2 b = WROT*p/(5.3*sc) + vec2(-.017,.031)*t;
  vec4 A = texture2D(uWaveTex, a), B = texture2D(uWaveTex, b);
  vec2 s = (A.rg*2.-1.) + ((B.rg*2.-1.)*WROT)*.7;
  return vec3(s, A.b*.6+B.b*.4);
}

vec3 wSkyRefl(vec3 R){
  vec3 c = hdSky(R);
#ifndef W_LOW
  vec2 uv = R.xz/(R.y+.12);
  float cl = textureLod(uNoise, uv*.11+uWind.xy*uT*.004, 1.).r*.65 + textureLod(uNoise, uv*.31+uT*.003, 1.).g*.35;
  float cov = smoothstep(.52,.68,cl)*smoothstep(.02,.2,R.y);
  vec3 cc = mix(uAmbSky*1.5+uSkyHorizon*.3, uSunCol*1.05+uAmbSky*.8, smoothstep(.55,.8,cl));
  c = mix(c, cc, cov*.75);
#endif
  return c;
}

// Cheap stand-in for mirrored scenery: march the height field.
vec4 wLandRefl(vec3 P, vec3 R){
  float t = 2., hit = 0.; vec3 q = P;
  for (int i=0;i<12;i++){
    q = P + R*t;
    float h = fieldH(q.xz);
    float canopy = 0.;
    if (h > uWaterY+.8) canopy = 5.*smoothstep(.3,.9,fieldB(q.xz).r)*(.5+textureLod(uNoise,q.xz/40.,0.).r);
    if (q.y < h+canopy) { hit = 1.; break; }
    t = t*1.3+.8;
  }
  if (hit < .5) return vec4(0.);
  vec4 a = fieldA(q.xz);
  vec3 alb = mix(vec3(.10,.24,.07), vec3(.36,.32,.30), a.b);
  alb = mix(alb, vec3(.6,.5,.32), a.g*.5);
  vec3 c = alb*(uAmbSky + uSunCol*.6);
  return vec4(hdFog(c, q), 1.-smoothstep(60.,100.,t));
}
`;

export const OUTC = /* glsl */`
vec3 P = vHdW; vec2 p = P.xz;
vec3 toC = cameraPosition-P; float dist = length(toC); vec3 V = toC/max(dist,1e-4);
wDx = dFdx(p); wDy = dFdy(p);
float px = max(length(abs(wDx)+abs(wDy)), 1e-4); // meters per pixel
float nearK = 1.-smoothstep(.04,.35,px);
float farK = smoothstep(60.,400.,dist);
float shadow = hdShadow;

float outD = wOutside(p);
vec4 D = wData(p);
float bed = fieldH(p);
float depth0 = uWaterY-bed;
float sd = D.r, sea = D.g, wide = D.b, flowK = D.a;
#ifdef W_OPEN
if (outD > 0.) {
  float o = depth0 < 1. ? 1. : smoothstep(0., 30., outD);
  depth0 = mix(depth0, 9., o); sd = mix(max(sd,0.), 80., o); float sw = smoothstep(uSeaward.z-20., uSeaward.z, dot(p,uSeaward.xy)); if (dot(uSeaward.xy,uSeaward.xy) < .5) sw = 1.;
  sea = mix(sea, sw, o); wide = mix(wide, mix(6.,40.,sw), o); flowK = 0.;
}
#endif
float depth = max(depth0, 0.);
#ifdef W_SPLIT
// the beach band is drawn by a separate mesh draped over the terrain
bool inBand = outD <= 0. && D.g > .5 && D.r < 1.5 && D.r > -6.;
#ifdef W_STRIP
if (!inBand) discard;
#else
if (inBand) discard;
#endif
#endif

// ---------- swell ----------
float swellM = wSwellMask(p, depth, D, outD);
vec3 gD, gN; wSwell(p, swellM*(1.-smoothstep(150.,600.,dist)), gD, gN);
float crest = gD.y;

// ---------- macro variation ----------
vec4 mac = texture2D(uNoise, p/97. + vec2(uT*.002, uT*.001));
vec4 mac2 = texture2D(uFoamTex, p/29.);
float gust = hdGust(p);

// ---------- flow coordinates ----------
vec2 fuv = vec2(0.), fdir = vec2(1.,0.);
#ifdef W_FLOW
if (flowK > .001) {
  vec4 fl = textureLod(uFlowTex, (p-uFieldRect.xy)/uFieldRect.zw*(1.-uFlowTexel)+uFlowTexel*.5, 0.);
  fuv = fl.xy; fdir = normalize(fl.zw+vec2(1e-4,0.));
}
#endif

// ---------- waterfall churn field ----------
float churn = 0., churnRing = 0., aer = 0.; vec2 churnS = vec2(0.);
for (int i=0;i<${MAX_FALLS};i++){
  if (uFallsB[i].z < .5) continue;
  vec2 o = p-uFallsA[i].xy, fd = uFallsA[i].zw, fc = vec2(-fd.y, fd.x);
  float hw = uFallsB[i].x, sc = uFallsB[i].y;
  float a = dot(o,fd), c = dot(o,fc);
  // elliptical distance around the plunge line
  vec2 e = vec2(a < 0. ? a*1.6 : a, c*.62);
  float el = length(e);
  float r = max(el - hw*.45, 0.)/sc;
  if (r > 20.) continue;
  vec2 rad = (fd*e.x + fc*e.y)/max(el,1e-3);
  float n1 = textureLod(uFoamTex, p/(18.*sc)+uT*.008, 0.).b;
  float ph0 = fract(uT*.35), ph1 = fract(uT*.35+.5), wph = abs(ph0*2.-1.);
  vec2 adv = rad*3.*sc;
  vec4 c0 = wTex(uFoamTex, (p-adv*ph0)/(8.*sc), 8.*sc);
  vec4 c1 = wTex(uFoamTex, (p-adv*ph1)/(8.*sc)+.37, 8.*sc);
  vec4 cc = mix(c0,c1,wph);
  float lace = clamp((cc.r-.5)*(1.+.6*(1.-abs(wph*2.-1.)))+.5, 0., 1.);
  float rr = r + (n1-.5)*3.;
  float tail = 1.-smoothstep(0., 8., rr);
  float ringPh = r*2.2 - uT*3.6 + n1*4.;
  float ring = sin(ringPh);
  float cov = pow(tail,2.4)*.85 + ring*.05*tail;
  churn = max(churn, wLace(lace, cov, .05+px*.4)*smoothstep(0.,.1,cov));
  aer = max(aer, 1.-smoothstep(0., 8., rr));
  float fall = 1.-smoothstep(4., 18., r);
  churnS += rad*cos(ringPh)*.14*fall + (cc.bg-.5)*.45*tail;
  churnRing = max(churnRing, wAA(.96,.03,ring)*fall*(1.-smoothstep(0.,.3,tail))*smoothstep(.45,.6,n1)*.35);
}

// ---------- surface slopes ----------
float calm = mix(.55, 1., smoothstep(1., 8., wide));
float amp = mix(.11*calm, .17, sea) * (.7 + .6*gust) * mix(.35,1.,smoothstep(0.,.6,depth));
amp *= mix(1., .55, farK);
vec3 rp = wRipples(p, uT, sea > .5 ? 1.4 : .8);
#ifdef W_OPEN
if (sea > .01) {
  vec2 q = p + (mac.rg-.5)*30.;
  vec2 b1 = wTex(uWaveTex, q/53. + vec2(.004,.006)*uT, 53.).rg*2.-1.;
  vec2 b2 = (wTex(uWaveTex, WROT*q/131. - vec2(.003,.002)*uT, 131.).rg*2.-1.)*WROT;
  vec2 b3 = wTex(uWaveTex, mat2(.28,-.96,.96,.28)*p/23. + vec2(-.01,.008)*uT, 23.).rg*2.-1.;
  vec2 big = (b1*.8+b2*.9)*(1.-smoothstep(500.,1500.,dist)) + b3*.5*(1.-farK);
  rp = mix(rp, vec3(rp.xy*(1.-farK*.8) + big*(.5+farK*.3)*(.6+.8*mac.g), rp.z), sea);
}
#endif
vec2 slope = rp.xy*amp;
float hgt = rp.z;
float flowLine = 0., flowFoam = 0., flowBody = 0.;
#ifdef W_FLOW
if (flowK > .001) {
  float sp = 1.7;
  vec2 q = vec2(fuv.y, fuv.x - uT*sp);
  vec4 A = wTex(uWaveTex, vec2(q.x/5., q.y/8.), 6.);
  vec4 B = wTex(uWaveTex, vec2(q.x/3.1+.3, (fuv.x-uT*sp*1.35)/4.6), 3.8);
  vec2 s = (A.rg*2.-1.)*.8 + (B.rg*2.-1.)*.6;
  vec2 fc = vec2(-fdir.y, fdir.x);
  vec2 ws = (fc*s.x + fdir*s.y)*.24*mix(.4,1.,smoothstep(0.,.5,depth));
  slope = mix(slope, ws + slope*.25, flowK);
  hgt = mix(hgt, A.b*.6+B.b*.4, flowK);
  float bend = (textureLod(uFoamTex, vec2(fuv.y/14., fuv.x/30.), 0.).b-.5)*.08;
  vec4 st = wTex(uStrokeTex, vec2(fuv.y/6.+bend, (fuv.x-uT*sp*1.1)/13.), 8.);
  vec4 st2 = wTex(uStrokeTex, vec2(fuv.y/8.+.5, (fuv.x-uT*sp*1.2)/26.), 10.);
  float mid = smoothstep(.3,1.6,sd)*smoothstep(.5,.95,flowK);
  flowLine = smoothstep(.4,.8,st.b)*smoothstep(.2,.55,st2.a) * flowK * nearK * mid;
  flowBody = st2.r*flowK*mid;
  // flecks of foam drifting down the current, more along the banks
  vec4 fz = wTex(uFoamTex, vec2(fuv.y/6., (fuv.x-uT*sp)/11.), 7.);
  float bank = 1.-smoothstep(.1,1.3,sd);
  flowFoam = wLace(fz.g*.5+fz.r*.5, .03 + bank*.14 + smoothstep(.6,.9,st2.a)*.08, .06+px*.5) * flowK * nearK;
}
#endif
slope += churnS;

// ---------- interactive ripples ----------
float ripHi = 0.;
for (int i=0;i<${MAX_RIPPLES};i++){
  if (i >= uRipN) break;
  vec4 r = uRip[i];
  vec2 o = p-r.xy; float d = length(o);
  float str = r.w, age = r.z;
  float sz = .6+.6*str;
  float R = (.15 + 4.5*(1.-exp(-age*.45)))*sz;
  if (d > R+1.5*sz) continue;
  float x = (d-R)/sz;
  float life = 1.6+str*.9;
  float env = (1.-smoothstep(life*.35, life, age))*smoothstep(0.,.08,age);
  float pack = smoothstep(-1.8, -.1, x)*(1.-smoothstep(0.,.35,x));
  float ph = x*6.;
  vec2 rd = o/max(d,1e-3);
  float k = min(str,2.5);
  slope += rd*cos(ph)*pack*env*.4*min(k,1.6);
  float ring = wAA(.86, .1, sin(ph))*pack;
  ripHi = max(ripHi, ring*env*clamp(.4+k*.3,0.,.85));
  if (str > .8) { float sp = (1.-smoothstep(0., .9*sz, d))*(1.-smoothstep(.0,.9,age)); ripHi = max(ripHi, wLace(wTex(uFoamTex,p/3.,3.).r, sp*.9, .06)); }
}

vec3 N = normalize(vec3(gN.x - slope.x, 1., gN.z - slope.y));

// ---------- body color ----------
float dscale = mix(1.15, 1.1, sea); // fresh water reads a little deeper than it is
vec2 refr = -V.xz/max(V.y+.35,.4);
float optical = depth*dscale*(1. + .6*(1.-V.y));
vec2 bedP = p + refr*min(depth,3.)*.55 + slope*min(depth+.3,2.5)*1.6;
float bedD = max(uWaterY-fieldH(bedP), 0.);
if (outD > 0.) bedD = depth;
float od = mix(optical, bedD*dscale*(1.+.6*(1.-V.y)), .6) + (mac.r-.5)*.5*smoothstep(.3,1.5,depth);

vec3 light = uAmbSky*.95 + uSunCol*(.72*shadow) + wExtra*.5;
vec3 bodyL = mix(vec3(1.), light/1.08, .85);
bodyL *= mix(vec3(.62,.72,.95), vec3(1.), shadow*.6+.4);

vec3 body = mix(uCClear, uCShallow, smoothstep(.1, 1., od));
body = mix(body, uCMid, smoothstep(.7, 2.6, od));
body = mix(body, uCDeep, smoothstep(2.2, 5.5, od));
body = mix(body, uCAbyss, smoothstep(5., 12., od)*.8);
// soft painted variation
body *= .93 + .14*mac.g;
float alpha = 1.-exp(-max(od,0.)*2.);
alpha = max(alpha, mix(.32,.5,sea)*smoothstep(-.3,.1,depth0));
alpha = clamp(alpha, 0., .985);
alpha = max(alpha, smoothstep(4.,8.,depth));

// subsurface glow through crests
float sss = clamp(crest*2.+.1, 0., 1.)*swellM;
body *= 1. + clamp(crest,-.5,.5)*.35*swellM;
float back = pow(max(dot(normalize(vec3(-V.x,0.,-V.z)+1e-4), normalize(vec3(uSunDir.x,0.,uSunDir.z)+1e-4)),0.), 3.);
body += uCShallow*sss*(.14+.4*back)*shadow;
body = mix(body, mix(uCShallow,uCClear,.4), aer*.6);
body = mix(body, uCShallow, flowBody*.18);
alpha = max(alpha, aer*.9);

vec3 C = body*bodyL*alpha;

// ---------- caustic shimmer on the bed ----------
float ck = smoothstep(.05,.4,depth)*(1.-smoothstep(.8,3.2,od))*nearK*shadow;
if (ck > .01) {
  vec2 cp = bedP + (textureLod(uFoamTex, bedP/9.+uT*.02, 0.).b-.5)*1.4;
  float c1 = wTex(uFoamTex, cp/5. + vec2(uT*.03,uT*.018), 5.).a;
  float c2 = wTex(uFoamTex, WROT*cp/6.3 - vec2(uT*.025,-uT*.02), 6.3).a;
  float caus = smoothstep(.15,.6,min(c1,c2));
  float patchy = .4+.6*smoothstep(.3,.7,mac2.b);
  C += (uSunCol*vec3(.75,1.,.95)) * caus*ck*patchy*.26;
}

// ---------- reflection ----------
vec3 Nr = normalize(mix(vec3(0.,1.,0.), N, .75));
vec3 R = reflect(-V, Nr); R.y = abs(R.y)+.01; R = normalize(R);
float fr = .03 + .97*pow(1.-max(dot(Nr,V),0.), 5.);
fr = clamp(fr*mix(1.05,.9,sea) + .03, 0., mix(.85,.6,sea));
fr *= mix(.55, 1., smoothstep(0.,1.2,depth));
vec3 refl;
if (uReflOn > .5) {
  vec4 rc = uReflMat*vec4(p.x, uWaterY, p.y, 1.);
  vec2 uv = rc.xy/max(rc.w,1e-4);
  vec2 off = (viewMatrix*vec4(N.x,0.,N.z,0.)).xz;
  uv += vec2(off.x, off.y*1.6)*mix(.11,.2,sea)/(1.+dist*.02);
  uv = clamp(uv, .002, .998);
  refl = textureLod(uRefl, uv, .6+sea*1.2+farK*1.5).rgb;
  refl = clamp(refl, vec3(0.), vec3(4.));
} else {
  refl = wSkyRefl(R);
#if !defined(W_LOW)
  if (sea < .99 && dist < 160. && outD <= 0.) { vec4 L = wLandRefl(vec3(p.x,uWaterY,p.y), R); refl = mix(refl, L.rgb, L.a*(1.-sea)*.85); }
#endif
}
// the mirror pass is already dimmed and toon dims again afterwards
if (uReflOn > .5) refl /= mix(vec3(1.), vec3(.28,.34,.5), uDim);
refl *= mix(vec3(.86,.97,1.), vec3(1.), fr);
refl = mix(refl, refl*vec3(.7,.9,1.05), sea*.6);
C = C*(1.-fr) + refl*fr; alpha = alpha + fr*(1.-alpha);

// ---------- stylized surface sheen ----------
float sheen = smoothstep(.62,.72,hgt)*.5 + smoothstep(.75,.8,hgt)*.5;
C += uSkyHorizon*sheen*.04*nearK*(.4+.6*shadow);

// ---------- sun glints ----------
vec3 H = normalize(V+uSunDir);
float nh = max(dot(N,H),0.);
vec3 glint = vec3(0.);
if (shadow > .02) {
  float broad = pow(nh, 80.);
  float sharp = smoothstep(.6,.8,pow(nh, 600.));
  glint += uSunCol*(broad*.18 + sharp*1.8*(.3+.7*nearK));
  // scattered sparkles, denser toward the sun path
  float toward = pow(nh, 10.);
  if (nearK > .01) {
    wRight = normalize(vec2(viewMatrix[0][0], viewMatrix[2][0])+1e-5);
    float dens = .01 + .4*toward*toward*toward;
    float sp1 = wSparkle(p, .55, dens, px) + wSparkle(WROT*p+3.7, .9, dens*.6, px);
    glint += uSunCol*vec3(1.,.97,.9)*sp1*(2.5+3.*toward)*nearK;
  }
  glint += uSunCol*pow(nh,40.)*.2*(1.-nearK);
  glint *= shadow*smoothstep(0.,.25,depth);
}

// ---------- foam ----------
float foam = 0., foamSoft = 0.;
float cover = 1.;
float wet = 0.;
float aa = clamp(px*1.2, .03, .25);
if (sd < 16. && outD < 1.) {
  float wob = (textureLod(uNoise, p/31., 0.).r-.5);
  float wob2 = (textureLod(uFoamTex, p/11., 0.).b-.5);
  vec4 F0 = wTex(uFoamTex, p/6. + vec2(sin(uT*.3),cos(uT*.27))*.015, 6.);

  // calm shores: a thin breathing line and a faint broken second ring
  float br = sin(uT*1.3 + wob*9.)*.5+.5;
  float edgeW = .05 + .06*br + wob*.12;
  float fEdge = wAA(0., .04+px*.7, edgeW - sd + (F0.g-.5)*.1) * mix(.55,1.,smoothstep(.3,.6,F0.b));
  float ringD = .45 + .3*br + wob*.8;
  float fRing = (1.-smoothstep(.015,.045+px*.7, abs(sd-ringD)))*smoothstep(.5,.62,F0.b)*.45;
  float calmF = max(fEdge*.6, fRing)*(1.-flowK*.4);

  // sea shores
  float seaF = 0.;
  if (sea > .01) {
    float per = 6.5;
    float ph = uT/per + wob*.8 + p.x*.006;
    float cyc = fract(ph);
    // swash: quick run up, slow retreat
    float k0 = 1.-min(cyc/.3,1.);
    float up = cyc < .3 ? 1.-k0*k0 : 1.-smoothstep(.3,1.,cyc);
    float reach = mix(.3, -2.4, up) + wob*1.2 + wob2*.6;
    reach = min(max(reach, sd - (depth0+.26)*8.), 1.1);
    float x = sd-reach; // meters seaward of the swash front
    float swashCover = smoothstep(-.05, .1+px, x);
    cover = mix(1., swashCover, sea);
    wet = sea*(1.-swashCover)*smoothstep(-3.2, -2.4, sd+wob*1.2)*smoothstep(-.34,-.24,depth0);

    // lace drifts with the swash
    vec2 drift = vec2(wob, wob2)*.3;
    float n1 = wTex(uFoamTex, p/4.2 + drift + vec2(0., up*.12), 4.2).r;
    float n2 = wTex(uFoamTex, WROT*p/7. + vec2(up*.05, 0.), 7.).g;
    float net = clamp((n1*.7+n2*.3-.5)*1.35+.5,0.,1.);
    float energy = mix(.5, 1., smoothstep(0.,.12,cyc)*(1.-smoothstep(.35,1.,cyc)));
    float front = 1.-smoothstep(.06, .16+px, x + (n2-.5)*.2);
    float trail = 1.-clamp(x/3.6,0.,1.);
    float laceF = wLace(net, (.25*trail+.7*trail*trail*trail)*energy, aa);
    seaF = max(front*(.7+.3*energy), laceF*.92);
    foamSoft = trail*.10*sea;

    // breakers rolling in
    float spc = 6.;
    float bw = (sd + wob*3. + wob2*.8)/spc + uT/per;
    float b = fract(bw); // 0 at the crest, grows seaward
    float zone = smoothstep(1.5, 3.5, sd)*(1.-smoothstep(8., 15., sd));
    float seg = smoothstep(.38,.55, textureLod(uNoise, p/45.+floor(bw)*.37, 0.).g);
    float crestL = (1.-smoothstep(.015,.05+px/spc,b+(n2-.5)*.04))*smoothstep(0.,.012+px/spc,b);
    float wake = 1.-smoothstep(0.,.4,b);
    float brk = max(crestL, wLace(net, wake*wake*.8, aa)*.85*step(.001,wake));
    seaF = max(seaF, brk*zone*seg);
    foamSoft = max(foamSoft, wake*.10*zone*seg*sea);
    C += uCShallow*wake*zone*seg*.08*sea*bodyL;
  }
  foam = mix(calmF, seaF, sea);
}
// whitecaps on the tallest crests
if (swellM > .05) {
  float cap = smoothstep(.42,.62,crest)*swellM*smoothstep(.45,.65,mac.r);
  float L = wTex(uFoamTex, p/12.+uT*.01, 12.).r;
  foam = max(foam, wLace(L, cap*.35, .1)*.45*(1.-farK));
}
foam = max(foam, max(churn, churnRing));
foam = max(foam, flowFoam*.7);
foam = max(foam, ripHi*.85);
foam = clamp(foam,0.,1.);
foamSoft *= 1.-foam;

vec3 foamC = (uAmbSky*1.05 + uSunCol*(.85*shadow) + wExtra*.6)*vec3(.97,1.,1.);
foamC = mix(foamC*vec3(.8,.92,1.), foamC, smoothstep(.3,1.,foam));
float lineA = flowLine*.36;
C += (uSkyHorizon*.6+uCShallow*.4)*bodyL*lineA;
C = C*(1.-foamSoft) + foamC*foamSoft; alpha += foamSoft*(1.-alpha);
C += glint*(1.-foam);
C = mix(C, foamC, foam); alpha = mix(alpha, 1., foam);

// soft contact with the ground on calm shores
float contact = mix(smoothstep(-.01,.025,depth0), 1., sea);
contact *= cover;
C *= contact; alpha *= contact;
// damp sand left by the retreating swash
float wa = wet*.10;
C += vec3(.12,.10,.08)*bodyL*wa; alpha += wa;

if (alpha < .003 && max(C.r,max(C.g,C.b)) < .003) discard;
outgoingLight = max(C, vec3(0.));
diffuseColor.a = clamp(alpha,0.,1.);
`;

const swap = (s, a, b) => { if (!s.includes(a)) throw new Error('water: ' + a); return s.replace(a, b); };

// Optional outer map describing water beyond the field: r shore distance, g depth, b sea.
export function outerCommon(src) {
  let s = swap(src, '// Gerstner swell.', `uniform sampler2D uOuter; uniform vec4 uOuterRect; uniform vec4 uCutRect;
vec4 wOuter(vec2 p){ return textureLod(uOuter, (p-uOuterRect.xy)/uOuterRect.zw, 0.); }
// Gerstner swell.`);
  return swap(s, 'm = mix(m, wSeaward(p), smoothstep(0., 40., outD));', '{ vec4 O = wOuter(p); m = mix(m, O.b*smoothstep(3., 8., O.g)*smoothstep(10., 40., O.r), smoothstep(0., 40., outD)); }');
}
export function outerVert(src) {
  return swap(src, 'if (outD > 0.) depth = depth < 1. ? 9. : mix(depth, 9., smoothstep(0.,30.,outD));', 'if (outD > 0.) depth = mix(depth, wOuter(p).g, smoothstep(0.,30.,outD));');
}
export function outerOut(src) {
  const a = src.indexOf('if (outD > 0.) {\n  float o ='), b = src.indexOf('#endif', a);
  return src.slice(0, a) + `if (outD > 0.) {
  if (p.x > uCutRect.x && p.y > uCutRect.y && p.x < uCutRect.z && p.y < uCutRect.w) discard;
  vec4 O = wOuter(p);
  float o = smoothstep(0., 30., outD);
  depth0 = mix(max(depth0, 0.), O.g, o); sd = mix(max(sd,0.), O.r, o);
  sea = mix(sea, O.b, o); wide = mix(wide, mix(6.,40.,O.b), o); flowK = 0.;
}
` + src.slice(b);
}

// Custom style variant. The default shaders never include it.
export const STYLE_HEAD = `
uniform vec4 uStyA; // clarity, depth scale, waves, scale
uniform vec4 uStyB; // speed, flow speed, foam, caustics
uniform vec4 uStyC; // sparkle, reflectivity, glow, opacity
uniform vec3 uCFoam;
`;
export function styleOut(src) {
  let s = src;
  s = swap(s, 'vec3 rp = wRipples(p, uT, sea > .5 ? 1.4 : .8);', 'amp *= uStyA.z;\nvec3 rp = wRipples(p, uT*uStyB.x, (sea > .5 ? 1.4 : .8)*uStyA.w);');
  s = swap(s, 'float sp = 1.7;', 'float sp = 1.7*uStyB.y;');
  s = swap(s, '// fresh water reads a little deeper than it is', 'dscale *= uStyA.y;');
  s = swap(s, 'float alpha = 1.-exp(-max(od,0.)*2.);', 'float alpha = 1.-exp(-max(od,0.)*2./max(uStyA.x,.05));');
  s = swap(s, 'alpha = max(alpha, mix(.32,.5,sea)*smoothstep(-.3,.1,depth0));', 'alpha = max(alpha, min(1., mix(.32,.5,sea)/max(uStyA.x,.05))*smoothstep(-.3,.1,depth0));');
  s = swap(s, 'alpha = max(alpha, smoothstep(4.,8.,depth));', 'alpha = max(alpha, smoothstep(4.,8.,depth/max(uStyA.x,1.)));');
  s = swap(s, 'vec3 C = body*bodyL*alpha;', 'alpha *= uStyC.w;\nbodyL += uStyC.z;\nvec3 C = body*bodyL*alpha;');
  s = swap(s, '*nearK*shadow;\nif (ck', '*nearK*shadow*uStyB.w;\nif (ck');
  s = swap(s, 'fr *= mix(.55, 1., smoothstep(0.,1.2,depth));', 'fr *= mix(.55, 1., smoothstep(0.,1.2,depth));\nfr = clamp(fr*uStyC.y, 0., .95);');
  s = swap(s, 'glint *= shadow*smoothstep(0.,.25,depth);', 'glint *= shadow*smoothstep(0.,.25,depth)*uStyC.x;');
  s = swap(s, 'foam = mix(calmF, seaF, sea);', 'foam = mix(calmF, seaF, sea)*uStyB.z; foamSoft *= uStyB.z;');
  s = swap(s, '*vec3(.97,1.,1.);', '*vec3(.97,1.,1.)*uCFoam + uCFoam*uStyC.z*.5;');
  return s;
}
