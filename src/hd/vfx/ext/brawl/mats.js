import * as THREE from 'three';
import { shader } from '../../../shared.js';
import { PREMUL, COMMON } from '../../mats.js';
import { vfxTex } from '../../tex.js';

// Materials for the brawl moves: sculpted props (with an ink outline), flat graphic cards and a tiled armor shell.
// All keep the uEro layout of the shared effects so they can live in the stage's list.

const UNI = /* glsl */`
uniform vec4 uEro; // erosion, opacity, time, glow
uniform vec4 uExt;
uniform vec4 uExt2;
uniform vec3 uC0; uniform vec3 uC1; uniform vec3 uC2; uniform vec3 uC3; uniform vec3 uAcc;
`;

// ---------- props ----------
// aInfo: x = accent mix, y = solidity (0 dissolves away, used for trailing limbs), z = shade bias
const PROP_VS = UNI + /* glsl */`
attribute vec3 aInfo;
varying vec3 vN; varying vec3 vW; varying vec3 vL; varying vec3 vI; varying vec3 vTint;
void main(){
  mat4 M = modelMatrix; vTint = vec3(1.);
  #ifdef USE_INSTANCING
  M = modelMatrix*instanceMatrix;
  #endif
  #ifdef USE_INSTANCING_COLOR
  vTint = instanceColor;
  #endif
  vL = position; vI = aInfo;
  vec4 w = M*vec4(position,1.);
  vN = mat3(M)*normal;
  float ol = uExt2.x;
  if (ol > 0.) {
    float l = length(vN); vec3 n = l>1e-5 ? vN/l : vec3(0.);
    float d = distance(cameraPosition, w.xyz);
    w.xyz += n*ol*clamp(d*.12,.5,2.2);
  }
  vW = w.xyz;
  vec4 mv = viewMatrix*w;
  gl_Position = projectionMatrix*mv;
  // pull depth toward the lens so overlay props clear the fighters and the floor
  if (uExt2.z > 0.) { vec4 b = projectionMatrix*vec4(mv.xy, min(mv.z+uExt2.z, -.2), 1.); gl_Position.z = b.z/b.w*gl_Position.w; }
}`;

const PROP_FS = UNI + COMMON + /* glsl */`
varying vec3 vN; varying vec3 vW; varying vec3 vL; varying vec3 vI; varying vec3 vTint;
void main(){
  // uExt: flash, unused, style (0 energy, 1 matte), seed
  float T = uEro.z; float style = uExt.z;
  vec2 nuv = vL.xy*.55 + vec2(vL.z*.37, vL.z*.21) + uExt.w;
  vec4 nz = texture2D(uTex, nuv);
  // trailing limbs thin out smoothly along streaks; erosion eats the whole prop
  float tail = smoothstep(0., 1., vI.y*1.15 + (nz.b-.5)*.35*(1.-vI.y));
  float f = uEro.x > 0. ? 1.05 - uEro.x*1.6 + (nz.r-.5)*1.1 - (1.-vI.y)*.6 : 1.;
  if (f < 0. || tail < .01) discard;
  float burn = (1.-smoothstep(0.,.12,f)) * step(.001, uEro.x);
  if (uExt2.x > 0.) { // ink outline
    vec3 oc = style>.5 ? uC0*.35 : mix(uC0*.55, uC1, .25);
    oc = mix(oc, uC2, burn);
    gl_FragColor = outc(oc, uEro.y*.9*tail*tail, uC1*uEro.w*.25*uEro.y*tail);
    return;
  }
  vec3 V = snorm(cameraPosition-vW); vec3 N = snorm(vN);
  
  vec3 vn = snorm((viewMatrix*vec4(N,0.)).xyz);
  float ndv = clamp(dot(N,V),0.,1.); float fr = 1.-ndv;
  // key light fixed to the view so props read the same from either side
  float key = dot(vn, normalize(vec3(-.45,.7,.55)));
  float lit = mix(key, dot(N,uSunDir), style>.5 ? .6 : .2) + vI.z;
  vec3 base = mix(uC1, uAcc, vI.x)*vTint;
  vec3 shade = mix(uC0, uAcc*mix(vec3(.5,.48,.68), uC1, .4), vI.x)*vTint;
  vec3 light = mix(uC2, mix(uAcc, vec3(1.), .6), vI.x)*vTint;
  vec3 c; vec3 g = vec3(0.); float a = uExt2.y;
  float sp = dot(vn, normalize(vec3(-.4,.55,.73)));
  if (style < .5) {
    c = mix(shade, base, smoothstep(.02,.14,lit));
    c = mix(c, light, smoothstep(.62,.72,lit)*.7);
    float rim = smoothstep(.6,.74,fr);
    c = mix(c, mix(light,uC3,.35), rim*.75);
    float hl = aa(.975, sp);
    c = mix(c, uC3, hl);
    // faint streaks of energy running back along the limb
    float flow = smoothstep(.72,.9, texture2D(uTex, vec2(vL.y*.9+vL.z*.5+uExt.w, vL.x*.25+T*.8)).b)*(1.-vI.x*.8);
    c = mix(c, light, flow*.18);
    c = mix(c, uC2, (1.-tail)*.5);
    g = (uC2*rim*.6 + uC3*hl*.5 + base*.1 + uC2*flow*.15 + uC1*(1.-tail)*.4)*uEro.w;
    a = mix(a, 1., max(rim, hl));
  } else {
    float m = smoothstep(.0,.14,lit);
    c = mix(shade*.95, base*1.08, m);
    c = mix(c, light, smoothstep(.6,.75,lit)*.5);
    c *= .93 + .14*nz.r;
    c = mix(c, light, smoothstep(.62,.8,fr)*.35*m);
    c = mix(c, hdFog(c, vW), .6);
    c = mix(c, hdDim(c), .6);
    g = uC2*uEro.w*(.1+fr*.5);
  }
  c = mix(c, mix(uC2,uC3,.5), burn); g += uC2*burn*(.3+uEro.w*.6);
  c = mix(c, vec3(1.1), uExt.x*.6); g += uC2*uExt.x*.35;
  float o = uEro.y*tail;
  gl_FragColor = outc(c, a*o, g*o);
}`;

// ---------- cards ----------
const CARD_VS = UNI + /* glsl */`
varying vec2 vUv; varying vec3 vW;
void main(){ vUv = uv; vW = (modelMatrix*vec4(position,1.)).xyz; gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.); }`;

const CARD_FS = UNI + COMMON + /* glsl */`
uniform float uKind; uniform float uK;
varying vec2 vUv; varying vec3 vW;
float h1(float n){ return fract(sin(n*127.1+uExt.w*311.7)*43758.5453); }
float sdSeg(vec2 p, vec2 a, vec2 b){ vec2 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/max(dot(ba,ba),1e-5),0.,1.); return length(pa-ba*h); }
float sdEll(vec2 p, vec2 r){ float k0=length(p/r); float k1=length(p/(r*r)); return k0*(k0-1.)/max(k1,1e-4); }
float smin(float a, float b, float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,s,-s,c); }
float sdStar(vec2 p, float r, float rf){
  const vec2 k1 = vec2(.809017,-.587785); const vec2 k2 = vec2(-.809017,-.587785);
  p.x = abs(p.x); p -= 2.*max(dot(k1,p),0.)*k1; p -= 2.*max(dot(k2,p),0.)*k2;
  p.x = abs(p.x); p.y -= r; vec2 ba = rf*vec2(-k1.y,k1.x)-vec2(0,1);
  float h = clamp(dot(p,ba)/dot(ba,ba),0.,r); return length(p-ba*h)*sign(p.y*ba.x-p.x*ba.y);
}
// Flame tongue from a to b, half width w at its root. Positive inside.
float tongue(vec2 p, vec2 a, vec2 b, float w, float bend){
  vec2 ba=b-a; float L=max(length(ba),1e-3); vec2 d=ba/L; vec2 q=p-a;
  float t=dot(q,d)/L; float tt=clamp(t,0.,1.);
  float x=dot(q,vec2(-d.y,d.x))-bend*tt*tt;
  float ww=w*pow(1.-tt,1.15)*(1.+.25*sin(tt*3.14159));
  return min(ww-abs(x), min(t*L+w*.5, (1.-t)*L));
}
float smax(float a, float b, float k){ return -smin(-a,-b,k); }
// Detached lick, pointed at both ends. Positive inside.
float lick(vec2 p, vec2 a, vec2 b, float w, float bend){
  vec2 ba=b-a; float L=max(length(ba),1e-3); vec2 d=ba/L; vec2 q=p-a;
  float t=dot(q,d)/L; float tt=clamp(t,0.,1.);
  float x=dot(q,vec2(-d.y,d.x))-bend*sin(tt*3.14159);
  float ww=w*pow(max(sin(3.14159*pow(tt,.6)),0.),.9);
  return min(ww-abs(x), min(t,1.-t)*L);
}
// Silhouette of a ki aura standing on y=-.9. s shrinks it for the inner bands.
float kiShape(vec2 p, float s, float T, float seed){
  vec2 o = vec2(0.,-.9);
  vec2 q = o+(p-o)/s;
  q.x += sin(q.y*6.-T*15.+seed)*.022*max(q.y+.9,0.);
  float f = -sdEll(q-vec2(0.,-.5), vec2(.56,.5));
  f = smax(f, tongue(q, vec2(0.,-.45), vec2(sin(T*13.+seed)*.06,.9), .5, .0), .12);
  for (int i=0;i<3;i++) for (int j=0;j<2;j++){
    float fi=float(i); float sg=j==0?-1.:1.; float id=fi*3.7+sg*11.+seed*5.;
    float fl = .5+.5*sin(T*(13.+fi*3.)+id)+.25*sin(T*23.+id*2.);
    float len = .84+.2*fl;
    vec2 a = vec2(sg*(.36-fi*.1), -.68+fi*.24);
    vec2 dir = normalize(vec2(sg*(.62-fi*.2), 1.));
    float L = (.72+fi*.14)*len;
    f = smax(f, tongue(q, a, a+dir*L, .24-fi*.02, sg*.1), .07);
  }
  return f*s;
}
// Inked sticker: fill with a deep outline.
void ink(float d, float w, vec3 fill, inout vec3 c, inout float a, inout vec3 g){
  float outer = aa(0., w-d); float inner = aa(0., -d);
  c = mix(uC0*.6, fill, inner); a = outer;
  g = fill*inner*uEro.w*.35 + uC1*exp(-max(d-w,0.)*9.)*.35*uEro.w;
}
void main(){
  vec2 p = vUv*2.-1.; float r = length(p); float ang = atan(p.y,p.x+1e-6); float u = ang/6.28318+.5;
  float k = uK; float T = uEro.z; int kind = int(uKind+.5);
  vec3 c = uC1; float a = 0.; vec3 g = vec3(0.);
  float edgeFade = 1.-smoothstep(.9,1.,max(abs(p.x),abs(p.y)));

  if (kind==0) { // comic impact burst: chunky layered spikes that hollow out
    float N = uExt.x; float s = u*N; float i = floor(s); float fr = abs(fract(s)-.5)*2.;
    float len = .62+.36*h1(i);
    float inner = uExt.y;
    float R = mix(len, inner, pow(fr, .75));
    float f = R-r;
    float hole = k*1.2*smoothstep(.2,1.,k)*(.75+.35*h1(i+7.));
    float body = aa(0., f)*(hole>0. ? aa(hole, r) : 1.);
    c = mix(uC0, uC1, aa(.035,f));
    c = mix(c, uC2, aa(.13, f + (1.-r)*.1));
    float core = aa(.26, f+(1.-r)*.25 - k*.3);
    c = mix(c, uC3, core);
    a = body*.97;
    g = (uC2*.35 + uC3*core*.6)*body*uEro.w;
  } else if (kind==1) { // radial speed lines. uExt: count, inner radius, width
    float N = uExt.x; float tick = floor(T*18.);
    float s = u*N; float i = floor(s); float fr = fract(s)-.5;
    float hh = h1(i+tick*3.1); float h2 = h1(i*1.7+tick);
    float r0 = uExt.y + hh*.3;
    float w = uExt.z*smoothstep(r0, .8, r)*(1.-smoothstep(.75,1.,r)*.8)*(.4+h2);
    float d = abs(fr+(h2-.5)*.4);
    a = aa(0., w-d)*step(.3,hh)*step(r0,r);
    a *= 1.-smoothstep(.7,.98,r);
    c = mix(uC2, uC3, step(.6,h2)); g = uC1*a*uEro.w*.6;
  } else if (kind==2) { // anger mark
    vec2 q = abs(p);
    vec2 o = q-vec2(.62);
    float arcD = abs(length(o)-.46)-.085;
    float lim = max(q.x-.6, q.y-.6);
    float d = max(arcD, lim);
    d = min(d, length(q-vec2(.6,.16))-.085); d = min(d, length(q-vec2(.16,.6))-.085);
    ink(d, .07, mix(uC1,uC2,aa(.04,-d)*.6), c, a, g);
  } else if (kind==3) { // cartoon star
    float d = sdStar(p, .72, .52)-.07;
    vec3 fill = mix(uC1, uC2, aa(0., p.y*.8-p.x*.5+.15));
    fill = mix(fill, uC3, aa(0., .13-length(p-vec2(-.14,.2))));
    ink(d, .1, fill, c, a, g);
  } else if (kind==4) { // swing smear: a crescent about the origin, head at angle 0, trailing clockwise. uExt: span, width, mirror. uExt2.x: share revealed
    vec2 q = vec2(p.x, p.y*uExt.z);
    float an = -atan(q.y,q.x+1e-6); if (an < -.3) an += 6.28318;
    float span = uExt.x;
    float head = span*.1*smoothstep(0.,.3,k) - (1.-uExt2.x)*span;
    float t = (an+head)/span; // 0 at the head, 1 at the tail
    float tail = min(1.-k*.95, uExt2.x+.05);
    float tt = clamp(t/max(tail,.02),0.,1.);
    float n = texture2D(uTex, vec2(r*1.6+uExt.w, t*.5+T*.6)).b;
    float w = uExt.y*pow(1.-tt,.8)*smoothstep(0.,.12,t+.02);
    float R = .9;
    float f = min(R-r, r-(R-w*(.75+.5*n)));
    float inside = step(0.,t)*step(t,tail);
    a = aa(0.,f)*inside*.95;
    float e = (R-r)/max(w,.01);
    c = mix(uC0,uC1,aa(.012,f)); c = mix(c,uC2,aa(0.,.62-e)); float core=aa(0.,.3-e); c = mix(c,uC3,core);
    g = (c*a*(.4+.4*core) + uC1*exp(-abs(r-R)*14.)*(1.-tt)*inside*.4)*uEro.w;
  } else if (kind==5) { // cleave: a razor line along x that opens and thins
    float x = p.x; float grow = uExt.x;
    float along = clamp(1.-abs(x),0.,1.);
    float w = uExt.y*pow(along,.8)*(1.-k*.85);
    float n = texture2D(uTex, vec2(x*.5+T*.3, p.y*.4+uExt.w)).b;
    float f = w - abs(p.y) + (n-.5)*w*.25;
    float vis = aa(0., grow*2.2-1.1-x);
    a = aa(0., f)*vis;
    c = mix(uC1, uC2, aa(w*.25,f)); float core = aa(w*.5,f); c = mix(c,uC3,core);
    float halo = exp(-abs(p.y)/(w*.8+.02))*along*(1.-k)*(1.-smoothstep(.5,.95,abs(p.y)));
    g = (c*a*.7 + uC1*halo*.6)*uEro.w*vis;
    a *= .95;
  } else if (kind==6) { // crater decal
    vec4 n = texture2D(uTex, p*.45+uExt.w);
    float rr = r + (n.r-.5)*.25;
    float bowl = 1.-smoothstep(.35,.62,rr);
    float lip = aa(0., .07-abs(rr-.66)+(n.a-.5)*.08);
    float N = 11.; float s = u*N + (n.r-.5)*1.2; float i = floor(s);
    float d = abs(fract(s)-.5)*r*6.28/N;
    float len = .7+.28*h1(mod(i,N));
    float cr = aa(0., .04*(1.-r/len)+.004-d)*step(r,len*min(1.,k*8.+.3));
    float ringc = aa(0., .012-abs(rr-.48))*step(.45,n.b);
    float keep = 1.-smoothstep(.0,1.,uEro.x*1.4-n.r*.4);
    vec3 dark = hdDim(uC0);
    c = mix(dark, hdDim(uAcc), lip*(1.-cr));
    a = max(max(bowl*.55, cr*.85), max(lip*.55, ringc*.6))*keep;
    float heat = uExt.x;
    g = mix(uC1,uC2,cr)*(max(cr,ringc)*1.4 + bowl*.25)*heat*uEro.w*keep;
  } else if (kind==7) { // focus reticle
    vec2 q = rot(uExt.x)*p; float an = atan(q.y,q.x+1e-6);
    float ring1 = aa(0., .025-abs(r-.8));
    float segs = aa(0., .05-abs(r-.66))*aa(0., .32-abs(fract(an/6.28318*4.)-.5));
    vec2 aq = abs(q);
    float tick = aa(0., .03-min(aq.x,aq.y))*step(.55,r)*step(r,.97);
    float ring2 = aa(0., .012-abs(r-.9))*step(.5,fract(an/6.28318*24.-T));
    float m = clamp(ring1+segs+tick+ring2,0.,1.);
    c = mix(uC1,uC3,.5); a = m*.9; g = uC1*(m*1.1+exp(-abs(r-.8)*14.)*.4)*uEro.w;
  } else if (kind==8) { // lightning crackle along x
    float tick = floor(T*24.);
    float x = (p.x*.5+.5)*7.; float i = floor(x); float fx = fract(x);
    float y0 = (h1(i+tick*5.)-.5)*1.1*sin(3.14159*i/7.); float y1 = (h1(i+1.+tick*5.)-.5)*1.1*sin(3.14159*(i+1.)/7.);
    vec2 A = vec2(i/7.*2.-1., y0), B = vec2((i+1.)/7.*2.-1., y1);
    float d = sdSeg(p, A, B);
    float d2 = sdSeg(p, vec2((i-1.)/7.*2.-1., (h1(i-1.+tick*5.)-.5)*1.1*sin(3.14159*max(i-1.,0.)/7.)), A);
    d = min(d,d2);
    float w = .07*sin(3.14159*clamp(p.x*.5+.5,0.,1.))+.01;
    a = aa(0., w-d); c = mix(uC1,uC3,aa(0.,w*.5-d)); g = (uC1*exp(-d*10.)*.8+c*a*.6)*uEro.w;
  } else if (kind==9) { // soft shadow / light pool. uExt.x > 0 darkens
    float s = 1.-smoothstep(uExt.y, 1., r);
    if (uExt.x>0.) { c = uC0; a = s*uExt.x; } else { g = uC1*s*s*uEro.w; }
  } else if (kind==10) { // scuffle cloud: boiling puffs with flailing limbs poking out
    float tick = floor(T*12.);
    vec2 cp = p*vec2(1.,1.15);
    // limbs behind the cloud, fanned over the top and sides
    float ld = 9.; float lshade = 0.; float which = 0.; float cuff = 0.; float crease = 9.;
    for (int i=0;i<4;i++){
      float fi=float(i); float ph = T*6.+fi*.29+uExt.w; float tk = floor(ph); float fr = fract(ph);
      float an = mix(-.1, 3.24, (fi+.15+.7*h1(fi*7.+tk))/4.);
      vec2 dir=vec2(cos(an),sin(an)); vec2 nr=vec2(-dir.y,dir.x);
      float pop = sin(3.14159*fr);
      float reach = .42+.27*pow(max(pop,0.),.5);
      vec2 B = dir*reach*vec2(1.08,.92);
      float sg = h1(fi+tk*3.)<.5?-1.:1.;
      vec2 lq = vec2(dot(p-B,dir), dot(p-B,nr)*sg);
      float arm = sdSeg(lq,vec2(-.5,0.),vec2(0.))-.058;
      float endd; float cr=9.;
      if (mod(fi,2.)<.5) { // fist with knuckles and a thumb
        endd = sdEll(lq-vec2(.04,0.), vec2(.1,.11));
        for (int j=0;j<3;j++) endd = smin(endd, length(lq-vec2(.115,-.065+float(j)*.065))-.042, .02);
        endd = smin(endd, sdSeg(lq, vec2(-.01,.1), vec2(.07,.09))-.04, .02);
        cr = min(sdSeg(lq,vec2(.1,-.033),vec2(.16,-.033)), sdSeg(lq,vec2(.1,.033),vec2(.16,.033)));
        cr = min(cr, sdSeg(lq,vec2(.0,.06),vec2(.08,.05)));
      } else { // boot
        endd = smin(sdEll(lq-vec2(.05,.07), vec2(.075,.15)), length(lq-vec2(.03,-.02))-.08, .05);
        endd = max(endd, lq.x-.115);
        cr = abs(lq.x-.08)+max(-lq.y-.1,0.);
      }
      float e = smin(arm, endd, .025);
      if (e<ld) { ld=e; lshade=(p-B).y; which=mod(fi,2.); cuff=step(abs(lq.x+.075),.028); crease=cr; }
    }
    // one cloud mass: an outer ring of lobes, shaded as a whole
    float d = length(cp)-.38; float lit = length(cp-vec2(-.07,.13))-.35; float mid2 = length(cp-vec2(-.03,.06))-.37; float curl = 9.;
    for (int i=0;i<8;i++){
      float fi=float(i);
      float an = fi*.785+.3+(h1(fi*3.)-.5)*.4+(h1(fi+tick)-.5)*.2;
      float rad = .31+.06*h1(fi*2.+tick);
      vec2 o = vec2(cos(an),sin(an))*rad;
      float rr = .15+.1*h1(fi*5.+tick);
      vec2 lq = cp-o; float e = length(lq)-rr;
      d = min(d,e);
      lit = min(lit, length(lq-vec2(-.07,.13))-rr*.95);
      mid2 = min(mid2, length(lq-vec2(-.03,.06))-rr*.97);
    }
    for (int i=0;i<4;i++){
      float fi=float(i);
      vec2 o = vec2(-.2+.14*fi, .1-.16*mod(fi,2.)-.05*fi*.5) + (vec2(h1(fi+tick), h1(fi*4.+tick))-.5)*.08;
      vec2 cq = cp-o; float rr = .09+.05*h1(fi*9.+tick);
      vec2 n = normalize(vec2(.5+.6*(h1(fi*2.+tick)-.5), -1.));
      float w = dot(cq,n)/max(length(cq),1e-3);
      curl = min(curl, abs(length(cq)-rr) + max(.6-w,0.)*.04);
    }
    vec3 shadeC = vec3(.6,.55,.74), midC = vec3(.83,.79,.9), litC = vec3(1.,.98,.94);
    vec3 fill = mix(shadeC, midC, aa(0., -mid2));
    fill = mix(fill, litC, aa(0., -lit));
    fill = mix(fill, shadeC*.85, aa(0., .011-curl)*.85);
    // action ticks
    float tk2 = 9.;
    for (int i=0;i<6;i++){
      float fi=float(i); float an = mix(-.2, 3.34, fi/5.)+(h1(fi*7.+tick)-.5)*.2; vec2 dir=vec2(cos(an),sin(an));
      float t = clamp((dot(p,dir)-.76)/.18,0.,1.);
      tk2 = min(tk2, sdSeg(p, dir*.76, dir*.94)-.03*(1.-t*.85));
    }
    vec3 lc = which<.5 ? uC1 : uAcc; vec3 ls = which<.5 ? uC0 : uAcc*vec3(.55,.55,.8);
    vec3 lf = mix(lc, ls, aa(0., -lshade-.035)*.75);
    lf = mix(lf, litC, cuff*.9);
    lf = mix(lf, uC0*.6, aa(0., .009-crease));
    if (d < .03) ink(d, .03, fill, c, a, g);
    else if (ld < .026) ink(ld, .026, lf, c, a, g);
    else ink(tk2, .016, uC2, c, a, g);
    g *= .25;
  } else if (kind==11) { // directional thrust spikes fanning toward +x
    float N = uExt.x; float spread = uExt.y;
    vec2 q = p - vec2(-.7,0.); float rr = length(q); float an = atan(q.y,q.x+1e-6);
    float s = (an/spread*.5+.5)*N; float i = floor(s); float fr = abs(fract(s)-.5)*2.;
    float len = (1.0+.65*h1(i))*(1.-abs(an)/spread*.45);
    float head = len*min(1., .4+k*3.); float tail = len*smoothstep(.1,1.,k);
    float t = clamp((rr-tail)/max(head-tail,.01),0.,1.);
    float w = (1.-t)*.95*smoothstep(0.,.25,t+.1);
    float inside = step(abs(an),spread)*step(tail,rr)*step(rr,head);
    float f = w-fr;
    a = aa(0.,f)*inside;
    c = mix(uC1,uC2,aa(.25,f)); c = mix(c,uC3,aa(.55,f));
    g = c*a*uEro.w*.6;
  } else if (kind==12) { // a disc split in two; the lower half slides off and breaks up
    float top = step(0., p.y);
    float sl = smoothstep(0.,.5,k);
    vec2 q = p - (top>.5 ? vec2(-.16,.07) : vec2(.2,-.13))*sl;
    if (top<.5) q = rot(-.18*sl)*q;
    float rr = length(q);
    float gap = aa(.012+.015*k, abs(q.y));
    float R = .56;
    float disc = aa(0., R-rr)*gap;
    float rimL = aa(0., .035-abs(rr-R+.02))*gap;
    float inner = aa(0., .014-abs(rr-.41))*gap;
    float an = atan(q.y,q.x+1e-6);
    float ticks = aa(0., .2-abs(fract(an/6.28318*24.)-.5))*aa(0., .03-abs(rr-.47))*gap;
    float cutL = aa(0., .035-abs(q.y-.035))*aa(0.,R-rr);
    vec4 n = texture2D(uTex, q*.8+uExt.w);
    float keep = top>.5 ? 1.-smoothstep(.55,1.,k) : aa(0., n.r+1.1-k*2.)*(1.-smoothstep(.75,1.,k));
    float m = max(max(rimL,inner),max(cutL,ticks*.8));
    vec3 body = mix(uC0,uC1,.4+.6*(1.-smoothstep(0.,R,rr)));
    if (top<.5) body = mix(body, uC0*.6, sl*.6);
    c = mix(body, top<.5 ? mix(uC3,uC2,sl) : uC3, m);
    a = max(disc*(top<.5 ? .3+.25*sl : .28), m*.95)*keep;
    g = uC1*(m*.9+disc*.15)*keep*uEro.w;
  } else if (kind==13) { // puncture: tight cross-shaped pierce mark
    vec2 q = abs(p);
    float s = 1.-(pow(q.x+.001,.45)+pow(q.y+.001,.45));
    vec2 q2 = abs(rot(.785)*p)*1.7;
    float s2 = 1.-(pow(q2.x+.001,.5)+pow(q2.y+.001,.5));
    float f = max(s,s2) - k*.5;
    a = aa(-.05,f);
    c = mix(uC1,uC3,aa(.12,f)); g = (c*a*.6+uC1*exp(-r*6.)*.5*(1.-k))*uEro.w;
  } else if (kind==14) { // ground fissure along x
    vec4 n = texture2D(uTex, p*vec2(.6,.3)+uExt.w);
    float x = (p.x*.5+.5)*9.; float i = floor(x);
    float off = mix(h1(i),h1(i+1.),fract(x))-.5;
    float along = clamp(1.-abs(p.x),0.,1.);
    float w = .32*sqrt(along);
    float d = abs(p.y-off*.5*along);
    float vis = step(p.x, uExt.y*2.-1.);
    float cr = aa(0., w-d)*vis;
    float keep = 1.-smoothstep(0.,1.,uEro.x*1.4-n.r*.4);
    c = hdDim(uC0); a = max(cr*.9, (1.-smoothstep(w,w+.3,d))*.3*vis*along)*keep;
    g = mix(uC1,uC3,aa(0.,w*.4-d))*cr*uExt.x*uEro.w*1.6*keep;
  } else if (kind==15) { // sweat drop
    vec2 q = p; q.y += .25;
    float d = smin(length(q)-.42, sdSeg(q, vec2(0.), vec2(0.,.95))-.02, .45);
    vec3 fill = mix(uC1,uC2,aa(0.,-q.x+q.y*.3));
    fill = mix(fill,vec3(1.2),aa(0.,.1-length(q-vec2(-.15,.05))));
    ink(d,.08,fill,c,a,g);
  } else if (kind==16) { // ki aura: nested silhouettes of sharp rising tongues. uExt: opacity, hollowness, front-only
    float n2 = texture2D(uTex, vec2(p.x*.6+uExt.w, p.y*.35-T*1.8)).b;
    float n = texture2D(uTex, vec2(p.x*.5-uExt.w, p.y*.4-T*1.3)).r;
    float up = clamp((p.y+.9)/1.8,0.,1.);
    vec2 q = p + vec2((n-.5)*.05*up, (n2-.5)*.04*up);
    if (uExt.z > .5) { // thin licks in front, kept to the flanks
      float f = -1.;
      for (int i=0;i<4;i++){
        float fi=float(i); float sg = mod(fi,2.)<.5?-1.:1.; float hi = step(1.5,fi);
        float ph = fract(T*2.2+fi*.37+uExt.w); float env = sin(ph*3.14159);
        vec2 a = vec2(sg*(.56-hi*.1), -.85+hi*.4+ph*.4);
        f = max(f, lick(q, a, a+vec2(-sg*.04,.3+.25*env), .06*env+.002, sg*.05));
      }
      f -= uEro.x*.2;
      a = aa(0.,f)*uExt.x; c = mix(uC1,uC2,aa(.015,f)); c = mix(c,uC3,aa(.035,f));
      g = c*a*uEro.w*.5;
    } else {
      float f0 = kiShape(q, 1., T, 0.) - uEro.x*.5;
      float f1 = kiShape(q, .8, T*1.15, 1.3) - uEro.x*.6;
      float f2 = kiShape(q, .58, T*1.3, 2.1) + (n2-.5)*.03 - uEro.x*.7;
      float m0 = aa(0.,f0), m1 = aa(0.,f1), m2 = aa(0.,f2);
      c = mix(uC0, uC1, aa(.022,f0));
      c = mix(c, mix(uC1,uC2,.5), aa(.0,f1+.08)*.7);
      c = mix(c, uC2, m1);
      c = mix(c, mix(uC2,uC3,.7), m2);
      float streak = aa(.78, n2)*m1*(1.-m2)*smoothstep(.2,.5,up);
      c = mix(c, uC3, streak*.4);
      float hollow = mix(1., .6, uExt.y*smoothstep(0.,.2,f2));
      float foot = smoothstep(-.98,-.72,p.y);
      a = m0*uExt.x*hollow*foot;
      float halo = exp(-max(-f0,0.)*12.)*(1.-m0)*(1.-uEro.x);
      g = (c*a*(.25+.25*m2) + uC1*halo*.45)*uEro.w*foot;
    }
  } else if (kind==17) { // shield emblem
    vec2 q = vec2(abs(p.x), p.y);
    float wdt = .6*sqrt(clamp((q.y+.85)/1.05,0.,1.));
    float top = .66 - .14*(1.-smoothstep(0.,.6,q.x));
    float d = max(q.x-wdt, max(q.y-top, -.85-q.y));
    vec3 fill = mix(uC1,uC2,step(p.x,0.));
    fill = mix(fill,uC3,aa(0.,.03-abs(d+.12)));
    float ch = abs(q.y+q.x*.7-.15)-.08; fill = mix(fill,uC3,aa(0.,-max(ch,q.x-.28)));
    ink(d,.07,fill,c,a,g);
  } else if (kind==18) { // bow wave: a crescent bulging toward +x with trailing streaks
    float n = texture2D(uTex, vec2(p.y*.8+uExt.w, p.x*.3+T*1.6)).b;
    float n2 = texture2D(uTex, vec2(p.y*.5-uExt.w, p.x*.25+T*1.1)).r;
    float y = abs(p.y)/.85;
    float front = .75 - 1.2*y*y;
    float th = .36*max(1.-y*y,0.) + .05;
    float d = front-p.x;
    float f = min(d*6., (th + (n-.45)*.8*(.5+y) + (n2-.5)*.2 - d)*2.2) - uEro.x*1.2;
    f = min(f, (1.-y)*4.); f = min(f, (p.x+1.)*2.);
    a = aa(0.,f);
    float heat = 1.-d/(th*1.2);
    c = mix(uC0,uC1,aa(.12,f)); c = mix(c,uC2,aa(.2,heat+(n-.5)*.4)); float core = aa(.6,heat); c = mix(c,uC3,core);
    g = c*a*uEro.w*(.35+core*.6) + uC1*exp(-max(-d,0.)*10.)*step(d,0.)*max(1.-y,0.)*.4*uEro.w*(1.-uEro.x);
    a *= .92;
  }
  float o = uEro.y;
  gl_FragColor = outc(c, a*o, g*o*edgeFade);
}`;

// ---------- shell ----------
// A dome of hexagonal armor tiles that lock in one by one. uK = assembly, uExt = flash, sheen, aspect, seed.
const SHELL_VS = UNI + /* glsl */`
varying vec2 vUv; varying vec3 vW; varying vec3 vN;
void main(){ vUv = uv; vW = (modelMatrix*vec4(position,1.)).xyz; vN = mat3(modelMatrix)*normal; gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.); }`;
const SHELL_FS = UNI + COMMON + /* glsl */`
uniform float uK;
varying vec2 vUv; varying vec3 vW; varying vec3 vN;
float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
void main(){
  const float N = 10.;
  vec2 R = vec2(1., 1.7320508);
  float rows = N*.25*uExt.z; vec2 q = vec2(vUv.x*N, vUv.y*rows);
  vec2 a1 = mod(q, R)-R*.5, b1 = mod(q-R*.5, R)-R*.5;
  vec2 g0 = dot(a1,a1)<dot(b1,b1) ? a1 : b1;
  vec2 id = floor((q-g0)*vec2(2.,1.1547)+.5); id.x = mod(id.x, N*2.);
  vec2 aq = abs(g0);
  float hd = max(dot(aq, vec2(.5,.8660254)), aq.x); // .5 at the edge
  float h = hs(id+uExt.w);
  float order = (q.y/rows)*.6 + h*.4;
  float on = clamp((uK*1.25-order)/.25, 0., 1.);
  float off = clamp((uEro.x*1.3-(1.-order))/ .3, 0., 1.);
  float grow = on*(1.-off);
  if (grow <= 0.) discard;
  float e = .47*grow - hd;
  float body = aa(0., e);
  float rim = body*(1.-aa(.035, e));
  float bevel = body*(1.-aa(.12, e));
  vec3 V = snorm(cameraPosition-vW); vec3 Nn = snorm(vN);
  float fr = 1.-abs(dot(Nn,V));
  float front = gl_FrontFacing ? 1. : .35;
  float lit = clamp(.5+g0.y*1.1-g0.x*.6,0.,1.);
  vec3 c = mix(uC0, uC1, .3+.6*lit);
  c = mix(c, uC2, aa(.62, lit+(h-.5)*.3)*.7);
  c = mix(c, mix(uC0,uC2,step(0.,g0.y-g0.x*.5)), bevel*.8);
  c = mix(c, uC3, rim);
  float pop = (1.-on)*step(.001,on);
  float sd = (vW.y*.8 + vW.x*.3 + vW.z*.3) - uExt.y;
  float sh = (aa(0., .13-abs(sd)) + aa(0., .05-abs(sd+.3))*.7)*step(-50., uExt.y)*body;
  float fres = smoothstep(.15,.85,fr);
  float a = body*(.16+.6*fres+.1*h) + bevel*.35 + rim*.5;
  a = max(a, body*max(pop, sh*.8));
  a = clamp(a + uExt.x*.4*body, 0., 1.)*front;
  c = mix(c, vec3(1.1), max(sh, uExt.x*.6));
  vec3 g = (uC2*(rim*.5+bevel*.1) + uC1*body*fres*.35 + uC3*(sh*.6+pop*.8+uExt.x*.3*body))*uEro.w*front;
  float o = uEro.y;
  gl_FragColor = outc(c, a*o, g*o);
}`;

export const ICON = { burst: 0, lines: 1, anger: 2, star: 3, smear: 4, cleave: 5, crater: 6, reticle: 7, bolt: 8, pool: 9, cloud: 10, thrust: 11, halves: 12, pierce: 13, fissure: 14, sweat: 15, aura: 16, shield: 17, bow: 18 };

const v4 = () => ({ value: new THREE.Vector4() });
const col = () => ({ value: new THREE.Color() });
const DEFS = {
  prop: [PROP_VS, PROP_FS, { side: THREE.FrontSide, depthWrite: true }],
  ink: [PROP_VS, PROP_FS, { side: THREE.BackSide, depthWrite: false }],
  shell: [SHELL_VS, SHELL_FS, { side: THREE.DoubleSide, depthWrite: false, forceSinglePass: true }],
  card: [CARD_VS, CARD_FS, { side: THREE.DoubleSide }],
};
const pools = {};
export function takeMat(kind) {
  const m = pools[kind]?.pop();
  if (m) return m;
  const [vertexShader, fragmentShader, o] = DEFS[kind];
  const mat = shader({ ...PREMUL, ...o, vertexShader, fragmentShader, uniforms: { uTex: { value: vfxTex() }, uEro: v4(), uExt: v4(), uExt2: v4(), uC0: col(), uC1: col(), uC2: col(), uC3: col(), uAcc: col(), uKind: { value: 0 }, uK: { value: 0 } } });
  mat.userData.kind = kind;
  return mat;
}
export function giveMat(m) { (pools[m.userData.kind] ||= []).push(m); }
