import * as THREE from 'three';
import { shader as hdShader } from '../shared.js';
import { vfxTex } from './tex.js';

// Premultiplied output: rgb = body*a + glow, a = coverage. One blend state serves both.
export const PREMUL = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, forceSinglePass: true };

// Per-arena grading shared by every effect: x = extra body for bright backdrops, y = glow restraint for dark ones.
export const GRADE = { value: new THREE.Vector2() };
export const shader = (o) => hdShader({ ...o, uniforms: { uFxGrade: GRADE, ...o.uniforms } });

export const COMMON = /* glsl */`
uniform vec2 uFxGrade;
uniform sampler2D uTex;
vec3 snorm(vec3 v){ float l = length(v); return l > 1e-5 ? v/l : vec3(0.,1.,0.); }
float aa(float e, float x){ float w = clamp(fwidth(x)*.75, .002, .08); return smoothstep(e-w, e+w, x); }
vec4 outc(vec3 c, float a, vec3 g){
  a = clamp(a,0.,1.);
  if (uFxGrade.x > 0.) {
    // On a pale backdrop, deepen the body, firm up coverage and back additive glow with a darker halo.
    float k = uFxGrade.x;
    float l = dot(c, vec3(.3,.59,.11));
    vec3 deep = max(mix(vec3(l), c, 1.5), 0.) * mix(.72, .92, smoothstep(.75, 1.1, l));
    c = mix(c, deep, k);
    a = mix(a, 1.-(1.-a)*(1.-a), k);
    float gl = max(g.r, max(g.g, g.b));
    float back = (1.-a) * clamp(gl*1.1, 0., .6) * k;
    vec3 hue = g / max(gl, 1e-3);
    vec3 halo = hue*hue*.32;
    return vec4(clamp(c*a + halo*back + g*(1.-.25*k), 0., 12.), a+back);
  }
  g *= 1.-uFxGrade.y;
  return vec4(clamp(c*a+g, 0., 12.), a);
}
`;

const VARY = /* glsl */`
varying vec2 vUv; varying vec2 vL; varying vec3 vN; varying vec3 vW; varying float vF;
uniform vec4 uWin;   // tail, head, mode, seed
uniform vec4 uRad;   // r0, r1, bulge, curve
uniform vec4 uCap;   // tail taper, head cap, head cap roundness, twist
uniform vec4 uHel;   // helix r0, r1, turns, phase
uniform vec4 uWob;   // wobble amp, freq, speed, lump
uniform vec4 uLobe;  // count, radial amp, axial spike, spike phase
uniform vec4 uRef;   // reference axis, band cup
uniform vec4 uFlow;  // uv scale xy, scroll zw
uniform vec4 uEro;   // erosion, opacity, time, glow
uniform vec4 uMask;  // across mask, tail fade, head fade, foam/extra
uniform vec4 uExt;   // style extras
uniform vec3 uC0; uniform vec3 uC1; uniform vec3 uC2; uniform vec3 uC3;
`;

const FLOW_VS = VARY + /* glsl */`
uniform sampler2D uTex;
uniform vec3 uP0; uniform vec3 uP1; uniform vec3 uP2; uniform vec3 uP3;
uniform float uLen;
vec3 sn(vec3 v){ float l=length(v); return l>1e-5? v/l : vec3(0.,0.,1.); }
vec3 bez(float t){ float s=1.-t; return s*s*s*uP0+3.*s*s*t*uP1+3.*s*t*t*uP2+t*t*t*uP3; }
vec3 bezT(float t){ float s=1.-t; vec3 d = 3.*s*s*(uP1-uP0)+6.*s*t*(uP2-uP1)+3.*t*t*(uP3-uP2); return dot(d,d)>1e-8? normalize(d) : sn(uP3-uP0); }
float prof(float l){
  float r = mix(uRad.x, uRad.y, pow(max(l,1e-4), uRad.w)) + uRad.z*sin(3.14159*clamp(l,0.,1.));
  if (uCap.x>0.) { float k = clamp(l/uCap.x,0.,1.); r *= 1.-(1.-k)*(1.-k); }
  if (uCap.y>0.) { float k = clamp((1.-l)/uCap.y,0.,1.); float q = 1.-k; r *= mix(k*k*(3.-2.*k)*.5+k*.5, sqrt(max(1.-q*q,0.)), uCap.z); }
  return max(r,0.);
}
vec3 center(float t, out vec3 T, out vec3 X, out vec3 Y){
  T = bezT(t); X = sn(cross(uRef.xyz, T)); Y = cross(T, X);
  vec3 c = bez(t);
  float hr = mix(uHel.x, uHel.y, t);
  float a = uHel.w + t*uHel.z*6.28318;
  c += (X*cos(a)+Y*sin(a))*hr;
  float ph = t*uWob.y*6.28318 - uEro.z*uWob.z + uWin.w*10.;
  c += (X*sin(ph)+Y*cos(ph*.83+1.3))*uWob.x*smoothstep(0.,.35,t);
  return c;
}
void main(){
  float mode = uWin.z; vec3 w, n;
  if (mode < .5) {
    vec3 p = position; n = normal;
    float nz = textureLod(uTex, uv*vec2(1.,.7)+vec2(uWin.w, -uEro.z*uWob.z*.1), 1.).r-.5;
    p += n*nz*uWob.w*(uLobe.w>0. ? sin(3.14159*uv.y) : uv.y);
    // uHel.x opens a crown outward, uHel.y lifts it
    p.xz *= 1.+uHel.x*uv.y*uv.y; p.y *= 1.+uHel.y;
    w = (modelMatrix*vec4(p,1.)).xyz; n = sn(mat3(modelMatrix)*n);
    vUv = uv; vL = uv; vF = 0.;
  } else {
    float l = uv.y; float t = mix(uWin.x, uWin.y, l);
    vec3 T,X,Y; vec3 c = center(t,T,X,Y);
    float r = prof(l);
    float e = .02; float l2 = l<.98? l+e : l-e;
    float dr = (prof(l2)-r)/((l2-l)*max((uWin.y-uWin.x)*uLen,.05));
    if (mode < 1.5) {
      float a = uv.x*6.28318 + t*uCap.w;
      vec3 d = X*cos(a)+Y*sin(a);
      float nz = textureLod(uTex, vec2(uv.x+uWin.w, t*uLen*.12-uEro.z*uWob.z*.08), 1.5).r-.5;
      float lobe = 0.;
      if (uLobe.x>0.) { float s1 = sin(uv.x*6.28318*uLobe.x+uLobe.w); float s2 = sin(uv.x*6.28318*(uLobe.x*.5+1.)+uWin.w*7.); lobe = (s1*.6+s2*.4); }
      float rr = r*(1.+nz*uWob.w+lobe*uLobe.y*l);
      w = c + d*rr + T*(lobe*uLobe.z*l*l);
      n = sn(d - T*clamp(dr,-4.,4.));
    } else {
      float s = uv.x*2.-1.;
      vec3 W;
      if (mode < 2.5) {
        float a = uHel.w + t*uHel.z*6.28318 + t*uCap.w + 1.5708;
        vec3 T2,X2,Y2; vec3 c2 = center(t+.01,T2,X2,Y2); vec3 tt = sn(c2-c);
        vec3 rad = X*cos(a-1.5708)+Y*sin(a-1.5708);
        W = sn(cross(tt, rad));
        if (uHel.x+uHel.y < .001) W = X*cos(a)+Y*sin(a);
        n = sn(cross(W, tt));
      } else {
        vec3 T2,X2,Y2; vec3 c2 = center(min(t+.01,1.),T2,X2,Y2); if (t>.99) { c2 = c*2.-center(t-.01,T2,X2,Y2); }
        vec3 tt = sn(c2-c); vec3 V = sn(cameraPosition-c); W = sn(cross(tt,V)); n = sn(cross(W,tt));
      }
      w = c + W*s*r + n*(s*s)*uRef.w*r;
      n = sn(n - W*s*uRef.w*2.);
    }
    vUv = vec2(uv.x, t*uLen); vL = vec2(uv.x,l); vF = t;
  }
  vN = n; vW = w;
  gl_Position = projectionMatrix*viewMatrix*vec4(w,1.);
}`;

// Curling breaker. uv.x across; uv.y runs from the front trough up the concave face, round the barrel to the lip.
// A second layer (position.z = 1) is the back of the wave.
const WAVE_VS = VARY + /* glsl */`
uniform sampler2D uTex;
uniform vec4 uWaveP; // half width, height, curl, crash
vec2 cr(vec2 a, vec2 b, vec2 c, vec2 d, float t){ return .5*((2.*b)+(-a+c)*t+(2.*a-5.*b+4.*c-d)*t*t+(-a+3.*b-3.*c+d)*t*t*t); }
vec2 fp(int i, float c){
  // x forward, y up
  if (i<=0) return vec2(1.5,-.05);
  if (i==1) return vec2(.75,.06);
  if (i==2) return vec2(.28,.3);
  if (i==3) return vec2(.08,.62);
  if (i==4) return mix(vec2(.02,.9), vec2(.2,.9), c);
  if (i==5) return mix(vec2(.05,1.), vec2(.6,.93), c);
  if (i==6) return mix(vec2(.1,1.02), vec2(.95,.68), c);
  return mix(vec2(.12,1.02), vec2(1.0,.4), c);
}
vec2 bp(int i, float c){
  if (i<=0) return vec2(-2.4,-.05);
  if (i==1) return vec2(-1.5,.2);
  if (i==2) return vec2(-.75,.62);
  if (i==3) return vec2(-.2,.98);
  if (i==4) return mix(vec2(.0,1.04), vec2(.25,1.06), c);
  if (i==5) return mix(vec2(.07,1.05), vec2(.66,1.0), c);
  if (i==6) return mix(vec2(.11,1.03), vec2(1.0,.71), c);
  return mix(vec2(.12,1.02), vec2(1.0,.4), c);
}
vec2 wp(float v, float c, float back){
  float x = clamp(v,0.,1.)*7.; int i = int(min(floor(x),6.)); float t = x-float(i);
  if (back>.5) return cr(bp(i-1,c),bp(i,c),bp(i+1,c),bp(i+2,c),t);
  return cr(fp(i-1,c),fp(i,c),fp(i+1,c),fp(i+2,c),t);
}
void main(){
  float x = uv.x*2.-1.; float v = uv.y; float back = position.z;
  float nz = textureLod(uTex, vec2(uv.x*1.1+uWin.w, .3+uEro.z*.05), 2.).r;
  float ax = abs(x);
  float env = 1.-smoothstep(.5,1.,ax);
  float H = uWaveP.y*(.04+.96*pow(env,.8))*(.9+.2*nz);
  float curl = clamp(uWaveP.z*(.5+.5*env)+(nz-.5)*.4 - x*.15, 0., 1.);
  vec2 p = wp(v,curl,back); vec2 q = wp(v+.01,curl,back); vec2 o = wp(v-.01,curl,back);
  vec2 tg = normalize(q-o+vec2(1e-5,0.));
  vec3 n = back>.5 ? vec3(0., tg.x, -tg.y) : vec3(0., -tg.x, tg.y);
  float bow = -x*x*uWaveP.x*.3;
  float lip = smoothstep(.55,1.,v);
  float jag = textureLod(uTex, vec2(uv.x*2.5+uWin.w, uEro.z*.25), 1.).r-.5;
  vec3 pos = vec3(x*uWaveP.x, p.y*H, p.x*H+bow+jag*H*.25*lip);
  pos.y += jag*H*.12*lip;
  pos.z += uWaveP.w*H*.4*lip; pos.y -= uWaveP.w*H*.3*lip;
  vW = (modelMatrix*vec4(pos,1.)).xyz; vN = normalize(mat3(modelMatrix)*n);
  vUv = vec2(x*uWaveP.x, v*uWaveP.y*2.2 + back*7.); vL = uv; vF = env + back*2.;
  gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.);
}`;

const FHEAD = VARY + COMMON + /* glsl */`
// Coverage field shared by every style. >0 is inside.
float field(float n, out float edge){
  float across = 1.-abs(vL.x*2.-1.);
  float m = mix(1., across, uMask.x);
  float tl = uMask.y>0. ? clamp(vL.y/uMask.y,0.,1.) : 1.;
  float hd = uMask.z>0. ? clamp((1.-vL.y)/uMask.z,0.,1.) : 1.;
  edge = min(m, min(tl,hd));
  float f = edge*.75 + (n-.5)*.9 + .25;
  return f - uEro.x*1.45 - (1.-edge)*.25;
}
`;

const WATER_FS = FHEAD + /* glsl */`
void main(){
  float T = uEro.z;
  vec2 uv = vUv*uFlow.xy + uFlow.zw*T + uWin.w;
  vec4 a = texture2D(uTex, uv);
  vec4 b = texture2D(uTex, uv*vec2(1.,1.3)+vec2(.37,.11)+ (a.r-.5)*.12 + uFlow.zw*T*.45);
  float n = a.r*.55 + a.b*.45;
  float edge; float f = field(n, edge);
  if (uExt.w < -.5) { // crown: carve rounded fingers
    float fing = texture2D(uTex, vec2(vUv.x*2.+uWin.w, .2+uWin.w)).b;
    float fing2 = texture2D(uTex, vec2(vUv.x+uWin.w, .6)).r;
    float top = .35+fing*.75+(fing2-.5)*.6;
    f = min(f, (top-vL.y)*2.2 + (b.a-.4)*.35 - uEro.x*.8);
  }
  float wBack = step(1.5, vF); float wEnv = vF-wBack*2.;
  if (uExt.w > .5) { // wave: dissolve the lip into fingers and the sides away
    float lip = smoothstep(.8,1.,vL.y);
    f = min(f, 1.-lip*1.3 + (a.b-.5)*1.1*lip);
    f = min(f, (wEnv-.03)*5. + (n-.5)*.4);
    f = min(f, vL.y*6.-.25+(n-.5)*.6);
  }
  if (f < 0.) discard;
  float cov = 1.;
  vec3 V = snorm(cameraPosition-vW);
  vec3 N = snorm(vN); if (dot(N,V)<0.) N = -N;
  vec3 pert = vec3(a.r-.5, b.r-.5, b.a-.4);
  vec3 Np = snorm(N + pert*.4);
  float ndv = clamp(dot(Np,V),0.,1.);
  float fr = 1.-ndv;
  float lit = dot(Np, uSunDir)*.5+.5;
  float body = lit*.55 + (a.r-.5)*.9 + .12 + uExt.x;
  if (uExt.w > .5) body = mix(.12 + smoothstep(.05,.8,vL.y)*.62 + (1.-smoothstep(0.,.2,vL.y))*.3, .3+vL.y*.4, wBack) + (a.r-.5)*.4 + (a.b-.5)*.25;
  vec3 c = mix(uC0, uC1, smoothstep(.3,.42,body));
  c = mix(c, uC2, smoothstep(.66,.74,body)*.8);
  // translucent inner glow facing the viewer
  c += uC1*pow(ndv,3.)*.18;
  float web = aa(.7, b.g*.8+a.r*.35);
  c = mix(c, uC2, web*.35);
  float streak = aa(.8, a.b*.75+b.r*.4);
  c = mix(c, mix(uC2,uC3,.45), streak*(uExt.w>.5?.4:.75));
  float rim = smoothstep(.62,.9,fr);
  c = mix(c, uC2, rim*.55);
  float foamAmt = uMask.w;
  if (uExt.w > .5) foamAmt += smoothstep(.7,.95,vL.y)*.7 + (1.-smoothstep(.02,.16,vL.y))*.5*(1.-wBack);
  float fz = b.a*.5+a.b*.4+b.r*.35;
  if (uExt.w > .5) fz = a.b*.4 + b.g*.3 + b.a*.35 + b.r*.3;
  float foamF = fz + foamAmt*.7 - 1.02;
  foamF = max(foamF, .1 - f*1.6 + (b.a-.4)*.2);
  float foamEdge = aa(-.06, foamF);
  float foam = aa(0., foamF);
  c = mix(c, mix(uC2,uC3,.5), foamEdge*.7);
  vec3 fc = mix(mix(uC2,uC3,.55)*.9, uC3*1.05, smoothstep(.4,.55,lit+(b.a-.4)*.8));
  c = mix(c, fc, foam);
  vec3 H = snorm(uSunDir+V);
  float sp = aa(.975, dot(Np,H));
  vec3 vn = (viewMatrix*vec4(Np,0.)).xyz;
  sp = max(sp, aa(.982, dot(vn, normalize(vec3(-.35,.6,.72)))));
  sp *= 1.-foam*.8;
  c = mix(c, vec3(1.), sp);
  float alpha = mix(uExt.y, 1., max(max(rim*.8, foam), max(streak*.5,sp)));
  alpha *= cov*uEro.y;
  vec3 glow = uC3*sp*1.2 + uC2*uEro.w*(.04+web*.2+streak*.3+rim*.15);
  c = mix(c, hdFog(c, vW), .6);
  gl_FragColor = outc(c, alpha, glow*cov*uEro.y);
}`;

const FIRE_FS = FHEAD + /* glsl */`
void main(){
  float T = uEro.z;
  vec2 uv = vUv*uFlow.xy + uFlow.zw*T + uWin.w;
  vec4 a = texture2D(uTex, uv);
  vec4 b = texture2D(uTex, uv*vec2(2.,1.)+(a.rg-.5)*.15+uFlow.zw*T*.6);
  float n = a.r*.6+b.r*.25+b.b*.15;
  vec3 V = snorm(cameraPosition-vW); vec3 N = snorm(vN);
  float facing = abs(dot(N,V));
  float edge; float f = field(n, edge);
  if (uMask.x < .5) f -= (1.-facing)*.6;
  float cov = aa(0., f);
  if (cov<.01) discard;
  float heat = f*.85 + (b.r-.5)*.55 + uExt.x - vL.y*uExt.y;
  vec3 c = uC0;
  c = mix(c, uC1, aa(.14, heat));
  c = mix(c, uC2, aa(.36, heat));
  float core = aa(.68, heat);
  c = mix(c, uC3, core);
  float hot = smoothstep(.4,1.,heat);
  gl_FragColor = outc(c, cov*uEro.y*.95, c*uEro.w*(.08+hot*.6)*cov*uEro.y);
}`;

const ENERGY_FS = FHEAD + /* glsl */`
void main(){
  float T = uEro.z;
  vec2 uv = vUv*uFlow.xy + uFlow.zw*T + uWin.w;
  vec4 a = texture2D(uTex, uv);
  vec4 b = texture2D(uTex, uv*vec2(1.,.8)+vec2(.5,.3)+uFlow.zw*T*.5);
  float n = a.b*.65+b.r*.35;
  float edge; float f;
  float across = uExt.x>0. ? vL.x : 1.-abs(vL.x*2.-1.); // uExt.x>0: blade with hard outer edge at x=1
  float m = mix(1., across, uMask.x);
  if (uMask.x<.5) { vec3 V = snorm(cameraPosition-vW); float fc = abs(dot(snorm(vN),V)); m = uExt.z>1.5 ? .75-.45*fc : uExt.z>0. ? 1.-fc : fc; }
  float tl = uMask.y>0. ? clamp(vL.y/uMask.y,0.,1.) : 1.;
  float hd = uMask.z>0. ? clamp((1.-vL.y)/uMask.z,0.,1.) : 1.;
  edge = min(tl,hd);
  f = m*.8*edge + (n-.5)*uMask.w - .22 - uEro.x*1.1;
  if (uExt.w>0.) { // hex lattice shield
    vec2 hp = vUv*vec2(18., 6.); vec2 rr = vec2(1.,1.732); vec2 hh = rr*.5;
    vec2 ha = mod(hp,rr)-hh, hb = mod(hp-hh,rr)-hh; vec2 gv = dot(ha,ha)<dot(hb,hb)?ha:hb;
    vec2 ag = abs(gv); float hx = max(dot(ag, vec2(.5,.866)), ag.x);
    float line = aa(.455, hx);
    float sweep = exp(-abs(vUv.y-uExt.w*1.4+.2)*6.);
    vec3 V2 = snorm(cameraPosition-vW); float fr2 = 1.-abs(dot(snorm(vN),V2));
    float vis = aa(0., (1.-uEro.x)*1.3 - a.r*.8 - .1 + (vUv.y<uExt.w*1.3?0.:-2.));
    float al = (.06 + fr2*fr2*.5 + line*(.15+sweep*.6+fr2*.3) + sweep*.15)*vis*uEro.y;
    vec3 cc = mix(uC1,uC3,clamp(line*.6+sweep*.5,0.,1.));
    gl_FragColor = outc(cc, al, uC2*(line*.5+fr2*fr2*.4+sweep*.4)*uEro.w*vis*uEro.y); return;
  }
  float cov = aa(0., f);
  if (uExt.x>0.) cov *= 1.-smoothstep(.97,1.,vL.x);
  float k = clamp(f*1.5,0.,1.5);
  vec3 c = mix(uC0, uC1, aa(.12,k));
  c = mix(c, uC2, aa(.5,k));
  float core = aa(.8, k + (a.b-.5)*.3);
  c = mix(c, uC3, core);
  float soft = smoothstep(-.3,0.,f)*(1.-cov)*.2*uEro.w*edge;
  if (uExt.x>0.) soft *= 1.-smoothstep(.9,1.,vL.x);
  float alpha = cov*uEro.y*uExt.y;
  gl_FragColor = outc(c, alpha, (c*uEro.w*(.15+core*.6)*cov*uEro.y) + uC1*soft*uEro.y);
}`;

const BUBBLE_VS = VARY + /* glsl */`
void main(){
  vec3 p = position; float T=uEro.z*9.+uWin.w*20.;
  p *= 1.+.06*sin(p.x*3.+T)*sin(p.y*3.-T*.7)+.03*sin(p.z*4.+T*1.3);
  vW=(modelMatrix*vec4(p,1.)).xyz; vN=normalize(mat3(modelMatrix)*normal); vUv=uv; vL=uv; vF=0.;
  gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);
}`;
const BUBBLE_FS = VARY + COMMON + /* glsl */`
void main(){
  vec3 V = snorm(cameraPosition-vW); vec3 N = snorm(vN);
  float ndv = clamp(dot(N,V),0.,1.); float fr = 1.-ndv;
  vec3 vn = normalize((viewMatrix*vec4(N,0.)).xyz);
  float sw = texture2D(uTex, vUv*vec2(2.,1.)+vec2(uEro.z*.1,uWin.w)).r;
  vec3 irid = .5+.5*cos(6.2831*(fr*1.2+sw*.8+uWin.w+vec3(0.,.33,.67)));
  vec3 c = mix(uC1, irid*.9+.1, .4);
  c = mix(c, uC2, smoothstep(.5,.9,fr));
  float rim = aa(.62, fr);
  float a = .2 + fr*fr*.6 + rim*.4;
  // window highlight upper left, bounce lower right
  vec2 q = vn.xy;
  float h1 = aa(.0, .2-length((q-vec2(-.38,.42))*vec2(1.,1.5)*mat2(.8,.6,-.6,.8)));
  float h2 = aa(.0, .07-length(q-vec2(-.12,.62)));
  float arc = aa(.0, .06-abs(length(q)-.72))*smoothstep(.3,.8,dot(normalize(q+1e-4),normalize(vec2(.6,-.8))));
  c = mix(c, uC2*1.2, arc*.8); a = max(a, arc*.8);
  float hl = max(h1,h2);
  c = mix(c, vec3(1.2), hl); a = max(a, hl);
  a *= uEro.y;
  gl_FragColor = outc(c, a, (vec3(1.)*hl*.8 + uC2*rim*uEro.w)*uEro.y);
}`;

// Flat cards: rings, bursts, flares, sigils, decals.
const CARD_VS = VARY + /* glsl */`
void main(){ vUv=uv; vL=uv; vF=0.; vN=vec3(0.,1.,0.); vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
const CARD_FS = VARY + COMMON + /* glsl */`
uniform float uKind; uniform float uK;
float h1(float n){ return fract(sin(n*127.1+uWin.w*311.7)*43758.5453); }
void main(){
  vec2 p = vUv*2.-1.; float r = length(p); float ang = atan(p.y,p.x+1e-6); float u = ang/6.28318+.5;
  float k = uK; float T = uEro.z; int kind = int(uKind+.5);
  vec3 c = uC1; float a = 0.; vec3 g = vec3(0.);
  if (kind==0) { // shock ring: crisp outer edge, soft inner tail
    float R = .94; float w = uExt.x*.6*(1.-k*.75)+.012;
    float n = texture2D(uTex, vec2(u*2.+uWin.w, r*.3+T*.2)).r;
    float d = (R-r)/w;
    float outer = aa(0., R-r);
    float brk = aa(0., n+.55-k*1.3);
    float tail = clamp(1.-d,0.,1.);
    float edgeL = aa(0., .3-d)*outer;
    float m = (tail*tail*.55 + edgeL*.6)*outer*brk;
    c = mix(uC1, uC3, edgeL*.8);
    a = m*uExt.y;
    g = uC2*m*uEro.w*.6;
  } else if (kind==1) { // impact star
    float N = uExt.x; float s = u*N; float i = floor(s); float fr = fract(s)-.5;
    float len = .45+.55*h1(i);
    float spike = len*(1.-abs(fr)*2.*2.2);
    float s2 = u*N*1.7+.3; float i2 = floor(s2)+40.; float sp2 = (.3+.4*h1(i2))*(1.-abs(fract(s2)-.5)*3.);
    float shape = max(max(spike, sp2), .2);
    float hole = k*k*1.1;
    float f = shape - r;
    a = aa(0., f)*aa(hole-.1, r);
    c = mix(uC1, uC2, aa(.08, f)); c = mix(c, uC3, aa(.2, f));
    g = c*uEro.w*a*.6;
  } else if (kind==2) { // four point flare
    vec2 q = abs(p);
    float s = 1.-(pow(q.x+.0005,.36)+pow(q.y+.0005,.36));
    float core = aa(0., s);
    float halo = exp(-r*7.)*.35*(1.-smoothstep(.6,1.,r));
    float streak = exp(-q.y*60.)*max(0.,1.-q.x)*.6;
    c = mix(uC2,uC3,core); a = core*.85;
    g = (uC3*core*.5 + uC1*(halo+streak)*.7)*uEro.w;
  } else if (kind==3) { // soft light pool (kept subtle)
    float s = max(0.,1.-r); s*=s;
    g = uC1*s*uEro.w;
  } else if (kind==4) { // sigil
    float rot = T*uExt.x; float uu = fract(u+rot*.1);
    float ring = aa(0., .018-abs(r-.9)) + aa(0., .008-abs(r-.82)) + aa(0., .012-abs(r-.55));
    float seg = fract(uu*24.); float tick = aa(0.,.2-abs(seg-.5))*aa(0.,.025-abs(r-.86))*step(.4,h1(floor(uu*24.)));
    float uu2 = fract(u-rot*.15); float arc = aa(0.,.03-abs(r-.68))*aa(0.,.3-abs(fract(uu2*3.)-.5));
    float pet = abs(sin((ang+rot*.5)*3.)); float petal = aa(0., .02-abs(r-(.2+pet*.33)));
    float m = clamp(ring+tick+arc+petal,0.,1.);
    float reveal = aa(r, k*1.2);
    c = mix(uC1,uC3,.35); a = m*reveal*.75; g = (uC1*m*1.2 + uC1*exp(-abs(r-.9)*12.)*.3*(1.-smoothstep(.95,1.,r)))*reveal*uEro.w;
  } else if (kind==5) { // wet puddle
    vec4 n = texture2D(uTex, p*.45+uWin.w);
    float f = .78 - r + (n.r-.5)*.7 - uEro.x*.9;
    float wet = smoothstep(-.12,.05,f);
    float pool = aa(.12, f);
    vec3 V = snorm(cameraPosition-vW);
    float fres = .35+.65*pow(1.-clamp(V.y,0.,1.),3.);
    vec4 rp = texture2D(uTex, p*.9+vec2(T*.05,T*.03)+uWin.w);
    float rings = 0.;
    for (int i=0;i<3;i++){ float fi=float(i); float ph = fract(T*.7+fi*.37); vec2 o = vec2(h1(fi+floor(T*.7+fi*.37))-.5, h1(fi*3.+floor(T*.7+fi*.37))-.5)*.7; rings += aa(0., .012-abs(length(p-o)-ph*.35))*(1.-ph); }
    rings *= uExt.x;
    vec3 refl = mix(uC0*.6+vec3(.02,.03,.04), mix(uSkyHorizon,uC1,.35)*.85, fres*.75);
    float glint = aa(.72, rp.g*.7+rp.r*.45);
    vec3 pc = refl + uC2*glint*.25 + vec3(.8)*rings*.6;
    pc = mix(pc, uC2, aa(0., .03-abs(f-.15))*.5);
    c = mix(vec3(.03,.05,.08), pc, pool);
    c = hdDim(c);
    a = max(wet*.35, pool*.7);
  } else if (kind==6) { // scorch
    vec4 n = texture2D(uTex, p*.5+uWin.w);
    float rays = texture2D(uTex, vec2(u*2.+uWin.w, .3)).b;
    float f = .7 - r + (n.r-.5)*.6 + (rays-.5)*.5;
    a = smoothstep(-.05,.25,f)*.8*(1.-uEro.x);
    c = hdDim(vec3(.035,.025,.03));
    float cr = aa(.7, n.g*.85+n.r*.3)*smoothstep(.1,.4,f);
    float heat = uExt.x*(.7+.3*sin(T*6.+n.r*20.));
    g = mix(vec3(1.,.15,.02), vec3(1.,.6,.15), cr)*cr*heat*2.5;
    c *= 1.-cr*heat;
  } else if (kind==7) { // cracks / scuff
    vec4 n = texture2D(uTex, p*.4+uWin.w);
    float N = 9.; float s = u*N + (n.r-.5)*1.5; float i = floor(s);
    float d = abs(fract(s)-.5)*r*6.28/N;
    float len = .5+.45*h1(mod(i,N));
    float w = .035*(1.-r/len);
    float cr = aa(0., w-d)*step(r,len*min(1.,k*4.));
    float blot = smoothstep(0.,.3,.55-r+(n.r-.5)*.6);
    c = hdDim(uC0); a = max(cr*.85, blot*.35)*(1.-uEro.x);
    g = uC1*cr*uEro.w*(1.-r);
  } else if (kind==9) { // chevron
    vec2 q = vec2(abs(p.x), p.y);
    float d = abs(q.y + q.x*.8 - .25) - .16;
    d = max(d, q.x-.75);
    a = aa(0., -d);
    c = mix(uC1, uC3, aa(.07,-d));
    g = uC1*exp(-max(d,0.)*10.)*.5*uEro.w + c*a*uEro.w*.6;
    g *= 1.-smoothstep(.85,1.,max(abs(p.x),abs(p.y)));
  } else if (kind==10) { // foam / dust ring on ground, or sand patch
    vec4 n = texture2D(uTex, p*.5+uWin.w);
    float f = .72-r+(n.r-.5)*.8-uEro.x;
    a = smoothstep(0.,.15,f)*uExt.y;
    c = hdDim(mix(uC0,uC1,smoothstep(.3,.7,n.a+n.r*.4)));
  } else if (kind==12) { // broken shield shards / hex flash handled by dome; sound arc
    float w = .16*(1.-abs(p.y))*(1.-k*.6);
    float d = abs(r-.8+0.) ;
    float arcM = smoothstep(.2,.6,p.x);
    float n = texture2D(uTex, vec2(u*2., r+uWin.w)).r;
    float f = (w*arcM - d)*12. + (n-.5)*.8 - k*.8;
    a = aa(0.,f)*step(.01,arcM);
    c = mix(uC1,uC3,aa(.5,f)); g = c*a*uEro.w; a*=.9;
  } else if (kind==11) { // hex shield glint / sparkle cross handled; ground caustic glow
    vec4 n = texture2D(uTex, p*.7+vec2(T*.2,T*.1));
    vec4 m = texture2D(uTex, p*.9-vec2(T*.15,-T*.2));
    float s = max(0.,1.-r);
    g = uC1*(aa(.55,n.g*.6+m.g*.6)*.8+s*.5)*s*uEro.w;
  }
  float o = uEro.y;
  gl_FragColor = outc(c, a*o, g*o);
}`;

const v4 = (x = 0, y = 0, z = 0, w = 0) => ({ value: new THREE.Vector4(x, y, z, w) });
const v3 = () => ({ value: new THREE.Vector3() });
const col = () => ({ value: new THREE.Color(1, 1, 1) });

const DEFS = {
  water: [FLOW_VS, WATER_FS, THREE.DoubleSide],
  fire: [FLOW_VS, FIRE_FS, THREE.DoubleSide],
  energy: [FLOW_VS, ENERGY_FS, THREE.DoubleSide],
  wave: [WAVE_VS, WATER_FS, THREE.DoubleSide],
  bubble: [BUBBLE_VS, BUBBLE_FS, THREE.FrontSide],
  card: [CARD_VS, CARD_FS, THREE.DoubleSide],
};
export const MAT_KINDS = Object.keys(DEFS);

const pools = {};
export function getMat(kind) {
  const m = pools[kind]?.pop();
  if (m) return m;
  const [vs, fs, side] = DEFS[kind];
  const mat = shader({
    ...PREMUL, side, vertexShader: vs, fragmentShader: fs,
    uniforms: { uTex: { value: vfxTex() }, uWin: v4(), uRad: v4(), uCap: v4(), uHel: v4(), uWob: v4(), uLobe: v4(), uRef: v4(), uFlow: v4(), uEro: v4(), uMask: v4(), uExt: v4(), uC0: col(), uC1: col(), uC2: col(), uC3: col(), uP0: v3(), uP1: v3(), uP2: v3(), uP3: v3(), uLen: { value: 1 }, uWaveP: v4(), uKind: { value: 0 }, uK: { value: 0 } },
  });
  mat.userData.kind = kind;
  if (kind === 'water' || kind === 'wave') mat.depthWrite = true;
  return mat;
}
export function freeMat(m) { (pools[m.userData.kind] ||= []).push(m); }
