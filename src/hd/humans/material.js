import * as THREE from 'three';
import { toon } from '../shared.js';

const VHEAD = /* glsl */`
attribute vec3 aCol2; attribute vec4 aSurf; attribute vec4 aExt;
varying vec3 vCol2; varying vec4 vSurf; varying vec4 vExt;
`;
const VERT = `vCol2 = aCol2; vSurf = aSurf; vExt = aExt;`;

const FHEAD = /* glsl */`
varying vec3 vCol2; varying vec4 vSurf; varying vec4 vExt;
uniform vec4 uFace;   // blink, mouthOpen, happy, brow
uniform vec4 uFace2;  // lookX, lookY, style, seed
uniform vec4 uEye;    // w, h, spacing, y
uniform vec4 uEye2;   // tilt, lash, iris, lid
uniform vec3 uIris; uniform vec3 uIris2; uniform vec3 uBrow; uniform vec3 uLash;
uniform vec4 uMouth;  // y, w, smile, asym
uniform vec4 uMisc;   // blush, browThick, browY, fringe shade
uniform vec3 uAcc;
uniform float uIndoor;
uniform vec4 uFace3;  // smile delta, wide eyes, squeeze, gloom
uniform vec4 uFace4;  // freckles, age lines, stubble, bandage

float gEmit = 0.; float gGlow = 0.; float gShade = 0.; float gSpec = 0.; float gFlat = 0.; float gStrand = 0.;

float aa(float d){ float w = max(fwidth(d), 1e-5); return 1.-smoothstep(-w, w, d); }
float aaw(float d, float w){ return 1.-smoothstep(-w, w, d); }
float sdSeg(vec2 p, vec2 a, vec2 b){ vec2 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h); }
float sdBox(vec2 p, vec2 b, float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
float sdEll(vec2 p, vec2 r){ float k0=length(p/r); float k1=length(p/(r*r)); return k0*(k0-1.)/max(k1,1e-5); }
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
float sq(float x){ return x*x; }

float sdR(vec2 p){
  float d = sdBox(p-vec2(-.45,0.), vec2(.2,.9), .02);
  d = min(d, max(abs(length((p-vec2(.05,.42))*vec2(1.,1.15))-.42)-.2, -.45-p.x));
  d = min(d, sdSeg(p, vec2(0.,0.), vec2(.5,-.75))-.2);
  return d;
}
float star5(vec2 p, float r){ float a = atan(p.x,p.y); float k = abs(mod(a+.6283,1.2566)-.6283)/.6283; return length(p) - r*mix(1.,.48,k); }
float sdCross(vec2 p, float r){ vec2 q=abs(p); return min(max(q.x-r*.34,q.y-r), max(q.x-r,q.y-r*.34)); }
vec3 face(vec3 skin, vec3 l){
  vec2 p = l.xy;
  float front = smoothstep(.03,.07,l.z);
  float w = max(length(fwidth(p))*.6, .00025);
  if (front <= 0.) return skin;
  vec3 c = skin;
  float sx = p.x < 0. ? -1. : 1.;
  vec2 q = vec2(abs(p.x), p.y);
  float style = uFace2.z; // 0 boy 1 girl 2 adult 3 squint

  // blush
  vec2 bq = q - vec2(uEye.z+.012, uEye.w-.036);
  float bl = exp(-dot(bq/vec2(.022,.011), bq/vec2(.022,.011)));
  c = mix(c, c*vec3(1.02,.66,.64), bl*uMisc.x);

  if (uFace4.z > 0.) {
    float sb = smoothstep(-.075,-.1,p.y - max(q.x-.03,0.)*.75) * (1.-.6*exp(-dot((p-vec2(0.,uMouth.x))/vec2(.03,.012),(p-vec2(0.,uMouth.x))/vec2(.03,.012))));
    c = mix(c, mix(c*.7, uBrow, .35), sb*uFace4.z);
  }
  if (uFace4.x > 0.) {
    float fr = 0.;
    for (int i=0;i<4;i++){ float fi=float(i); vec2 o = vec2(uEye.z-.012+fi*.008 + .003*sin(fi*3.), uEye.w-.03-.006*mod(fi,2.)); fr = max(fr, aaw(length(p*vec2(sx,1.)-o)-.0016,w)); }
    c = mix(c, c*vec3(.75,.5,.42), fr*uFace4.x);
  }
  if (uFace4.y > 0.) {
    float ag = sdSeg(q, vec2(.024,-.082), vec2(.03,-.106))-.0007;
    ag = min(ag, sdSeg(q, vec2(uEye.z-.01,uEye.w-.03), vec2(uEye.z+.012,uEye.w-.028))-.0006);
    ag = min(ag, sdSeg(q, vec2(uEye.z+uEye.x+.006,uEye.w), vec2(uEye.z+uEye.x+.014,uEye.w-.006))-.0006);
    c = mix(c, c*vec3(.72,.48,.45), aaw(ag,w*1.5)*uFace4.y);
  }
  if (uFace4.w > 0.) {
    vec2 bd = rot(.35)*(p-vec2(-uEye.z-.012,uEye.w-.04));
    float d1 = sdBox(bd, vec2(.013,.005), .003);
    c = mix(c, vec3(.95,.85,.7), aaw(d1,w));
    c = mix(c, vec3(.8,.62,.48), aaw(sdBox(bd, vec2(.005,.005), .001),w));
  }
  if (uFace3.w > 0.) {
    float gl = smoothstep(-.03,.03,p.y)*uFace3.w;
    float ln = smoothstep(.3,.8,sin(p.x*420.))*.5+.5;
    c = mix(c, c*vec3(.55,.55,.85), gl*ln*.7);
  }
  // soft shade cast by fringe or brim
  gShade = uMisc.w*smoothstep(.0,.03,p.y - .012*cos(p.x*60.) + abs(p.x)*.1);
  // nose shade
  vec2 nq = p - vec2(.004,-.07);
  float nd = sdSeg(nq, vec2(0.,.004), vec2(-.004,-.004)) - .0016;
  c = mix(c, c*vec3(.82,.58,.55), aaw(nd, w*1.5)*.55);

  // ---- eye ----
  vec2 e = q - uEye.zw;
  e = rot(uEye2.x)*e;
  float ew = uEye.x, eh = uEye.y*(1.+.18*uFace3.y);
  float blink = uFace.x, happy = uFace.z;
  float ex = e.x/ew;
  float exc = clamp(ex,-1.,1.);
  // upper and lower lid curves
  float arch = sqrt(max(1.-exc*exc,0.));
  float tq = clamp((exc+.05)/1.05,-1.,1.);
  float topO = eh*(mix(-.1,.25,tq*.5+.5) + .95*pow(max(1.-pow(abs(tq), 2.6),0.),.55));
  topO -= eh*uEye2.w*(1.-uFace3.y)*(1.-.3*exc);
  float botO = mix(eh*mix(-.1,.25,tq*.5+.5)*.6, -eh*.95, pow(max(1.-exc*exc,0.),.55));
  float closedY = -eh*.25 - eh*.25*(1.-exc*exc);
  float happyY = -eh*.3 + eh*.75*(1.-exc*exc);
  float shut = max(max(blink, happy), uFace3.z);
  float cy = mix(closedY, happyY, happy);
  float top = mix(topO, cy, shut);
  float bot = mix(botO, cy, shut*.95);
  float inX = (abs(ex)-1.)*ew;
  float dEye = max(max(e.y-top, bot-e.y), inX);
  float open = 1.-smoothstep(.75,.95,shut);
  if (style > 2.5) open = 0.;
  float mEye = aaw(dEye, w)*open;
  if (mEye > 0.) {
    vec3 ec = vec3(.93,.93,.95);
    // lid shadow
    float ls = smoothstep(eh*.75, eh*.15, top-e.y);
    ec = mix(ec, vec3(.55,.55,.72), ls*.75);
    vec2 ic = e - vec2(sx*uFace2.x*ew*.25 - ew*.06, uFace2.y*eh*.2 - eh*.02);
    vec2 ir = vec2(ew*.6, uEye.y*1.02)*uEye2.z*(1.-.3*uFace3.y);
    float di = sdEll(ic, ir);
    float mi = aaw(di, w);
    float gy = ic.y/ir.y;
    vec3 iris = mix(uIris2, uIris, smoothstep(-.8,.5,gy));
    iris = mix(iris, uIris*.35, smoothstep(-.004,-.0005,di)*.8);
    // lower glow
    float gl = sdEll(ic-vec2(0.,-ir.y*.55), ir*vec2(.62,.28));
    iris += uIris2*.5*aaw(gl, .003);
    float dp = sdEll(ic-vec2(0.,ir.y*.05), ir*vec2(.46,.55));
    iris = mix(iris, uIris*.18+vec3(.01,.005,.01), aaw(dp, w*1.5));
    iris *= mix(1., .45, ls);
    ec = mix(ec, iris, mi);
    // highlights, same side in both eyes
    vec2 hq = vec2(ic.x*sx, ic.y);
    float hl = aaw(sdEll(rot(.5)*(hq-vec2(ir.x*.38, ir.y*.42)), vec2(ir.x*.34, ir.y*.24)), w);
    hl = max(hl, aaw(length(hq-vec2(-ir.x*.42,-ir.y*.45))-ir.x*.15, w)*.85);
    ec = mix(ec, vec3(1.), hl);
    gGlow = max(gGlow, hl*mEye);
    gFlat = max(gFlat, mEye);
    c = mix(c, ec, mEye);
  }
  // upper lash
  float lx = clamp(ex,-1.15,1.2);
  float lashT = (.0018 + .0036*smoothstep(-1.,.5,exc))*uEye2.y;
  float lashY = top + lashT*.4;
  if (style > 2.5) { lashY = eh*.12*(1.-exc*exc) - eh*.1 + happy*eh*.6*(.6-exc*exc); lashT = (.0028*arch+.0006)*uEye2.y; }
  float ext = ex > 0. ? 1.12 : 1.02;
  float taper = smoothstep(ext, ext-.25, abs(ex));
  float wing = ex > .8 ? (ex-.8)*eh*.5*(1.-shut)*uEye2.y*.6 : 0.;
  float dl = max(abs(e.y-lashY-wing) - lashT*taper, (abs(ex)-ext)*ew);
  // lower lash
  float dll = max(abs(e.y-bot)-.0009*smoothstep(-.2,.6,exc), max(inX, -ex*ew));
  c = mix(c, uLash*1.8+vec3(.08,.03,.03), aaw(dll,w)*.7*open);
  // crease
  float dc = max(abs(e.y-(topO+.0075))-.0006, abs(ex+.05)*ew-ew*.6);
  c = mix(c, skin*vec3(.7,.45,.42), aaw(dc,w)*.45*open);
  if (uFace3.z > .01) {
    float sqz = min(sdSeg(e, vec2(-ew*.7,0.), vec2(ew*.6,uEye.y*.55)), sdSeg(e, vec2(-ew*.7,0.), vec2(ew*.6,-uEye.y*.5)))-.0026;
    dl = mix(dl, sqz, step(.5,uFace3.z));
  }
  c = mix(c, uLash, aaw(dl, w));

  // brow
  vec2 b = q - vec2(uEye.z+.002, uEye.w+uMisc.z+.008*uFace3.y);
  b = rot(uEye2.x*1.3 + uFace.w)*b;
  float bx = b.x/(ew*1.15);
  float by = .004*(1.-bx*bx) ;
  float bt = uMisc.y*mix(1.,.45,smoothstep(-.6,1.,bx))*smoothstep(1.05,.8,abs(bx));
  float db = max(abs(b.y-by)-bt, (abs(bx)-1.05)*ew);
  c = mix(c, uBrow, aaw(db,w));

  // mouth
  vec2 m = p - vec2(0., uMouth.x);
  float mw = uMouth.y;
  float mo = uFace.y;
  float mx = m.x/mw;
  float sm = uMouth.z+uFace3.x;
  float curve = sm*(mx*mx) + uMouth.w*mx;
  vec3 mc = vec3(.22,.05,.05);
  if (mo > .02 && uFace3.y > .5) {
    float dm = sdEll(m-vec2(0.,-.002), vec2(mw*.55, .006+.008*mo));
    c = mix(c, mc, aaw(dm-.0012, w));
    c = mix(c, vec3(.35,.06,.07), aaw(dm+.0004, w));
  } else if (mo > .02) {
    float mw2 = mw*(.8+.3*mo);
    float nx = m.x/mw2;
    float mt = .004 + curve*.6 + max(-uFace3.x,0.)*-.6;
    float mb = mt - (.004+.016*mo)*sqrt(max(1.-nx*nx,0.));
    float dm = max(max(m.y-mt, mb-m.y), (abs(nx)-1.)*mw2);
    vec3 inner = mix(vec3(.30,.05,.06), vec3(.75,.25,.25), smoothstep(mb+.006, mb+.003, m.y));
    inner = mix(inner, vec3(.95), smoothstep(mt-.0035, mt-.0025, m.y)*.9);
    c = mix(c, mc, aaw(dm-.0012, w));
    c = mix(c, inner, aaw(dm+.0004, w));
  } else {
    float th = .0013*smoothstep(1.1,.6,abs(mx))+.0003;
    float dm = max(abs(m.y-curve)-th, (abs(mx)-1.)*mw);
    c = mix(c, mc, aaw(dm,w));
  }
  return mix(skin, c, front);
}
`;

const FRAG = /* glsl */`
vec3 alb = diffuseColor.rgb;
int kind = int(vSurf.z+.5);
vec2 st = vSurf.xy;
float ao = vSurf.w;
float pat = vExt.y;
if (kind == 2) { alb = face(alb, vec3(st, vExt.w)); }
else if (kind == 1) { gShade = vExt.y; }
else if (kind == 3) {
  float across = cos(st.x*6.2831);
  float outer = smoothstep(-.1,.4,sin(st.x*6.2831));
  alb *= mix(.7, 1.05, smoothstep(0.,.55,st.y));
  alb = mix(alb, vCol2, smoothstep(.5,1.,st.y)*.6);
  if (vExt.z < .5) {
    gSpec = outer*smoothstep(.95,.2,abs(across))*smoothstep(.1,.3,st.y)*smoothstep(.95,.6,st.y);
    gStrand = sin(across*8.+pat*40.)*.5+.5;
    // soft central sheen line
    alb *= 1. + .12*outer*smoothstep(.6,0.,abs(across+.2));
  }
}
else if (kind == 4) { gSpec = 1.; }
else if (kind == 10) { gSpec = 2.; }
else if (kind == 5) {
  float a = st.x;
  if (pat < .5) {
    float fade = exp(-sq((st.y-.6)/.1))*smoothstep(1.5,.0,abs(a-.15)) + .7*exp(-sq((st.y-.43)/.05))*smoothstep(1.2,.0,abs(a));
    alb = mix(alb, vCol2, clamp(fade,0.,1.)*.5);
    alb = mix(alb, alb*.62, aa(abs(a-1.57)-.03)*.8);
    float stch = aa(abs(a-1.68)-.014)*step(.45,fract(st.y*80.));
    alb = mix(alb, vec3(.8,.55,.22), stch*.45);
    // knee creases
    float cr = aa(abs(st.y-.40-.012*a)-.0025)*step(abs(a),.7) + aa(abs(st.y-.45+.01*a)-.002)*step(abs(a-.2),.5);
    alb *= 1.-.25*clamp(cr,0.,1.);
    // back pocket
    vec2 bp = vec2((abs(a)-2.6)*.07, st.y-.745);
    float pk = max(abs(bp.x)-.032, max(bp.y-.03, -bp.y-.04+abs(bp.x)*.4));
    alb = mix(alb, alb*.85, aa(pk));
    alb = mix(alb, vec3(.8,.55,.22), aa(abs(pk+.004)-.0012)*.5);
    // front pocket curve
    float fp = abs(length(vec2((a-1.5)*.07, st.y-.80))-.07)-.002;
    alb = mix(alb, alb*.6, aa(fp)*step(a,1.5)*step(.7,st.y));
  } else {
    alb = mix(alb, alb*.65, aa(abs(a)-.02)*step(.72,st.y));
  }
}
else if (kind == 6) {
  float a = abs(st.x), t = st.y;
  if (pat > 4.5) {
    // brim stitching
    if (vExt.z < .5) {
      float s1 = aa(abs(t-.86)-.012) + aa(abs(t-.74)-.01);
      alb = mix(alb, alb*.7, clamp(s1,0.,1.)*.6*step(.4,fract(st.x*30.)));
    }
  } else {
    float pa = fract(st.x/6.2831*6.);
    float seam = aa((min(pa,1.-pa))*.16*(1.-t*.8)-.0012);
    if (pat > .5 && pat < 1.5) {
      // white front panel
      float panel = aa(max((a - (1.05-.35*t))*.15, (t-.86)*.15));
      alb = mix(alb, vCol2, panel);
      seam *= 1.-panel;
      // emblem: open ring
      vec2 lp = rot(.6)*vec2(vExt.w, vExt.z-.08);
      float r = length(lp);
      float ring = abs(r-.022)-.0075;
      float cut = max(-lp.x+.006, abs(lp.y)-lp.x*.75);
      float em = max(ring, -cut);
      alb = mix(alb, uAcc, aa(em)*panel);
    } else if (pat > 2.5 && pat < 3.5) {
      vec2 lp = vec2(vExt.w, vExt.z-.068)/.036;
      alb = mix(alb, uAcc, aa(sdR(lp))*step(a,1.));
      alb = mix(alb, vCol2, aa((t-.1)*.2));
    } else if (pat > 3.5) {
      vec2 lp = vec2(vExt.w, vExt.z-.065);
      alb = mix(alb, vCol2, aa((a-(1.0-.3*t))*.15));
      alb = mix(alb, uAcc, aa(star5(lp,.03))*step(a,1.));
    } else if (pat > 1.5) {
      vec2 lp = vec2(vExt.w, vExt.z-.065);
      alb = mix(alb, uAcc, aa(length(lp)-.022)*step(a,1.));
    }
    alb = mix(alb, alb*.6, seam*.7);
    // eyelets
    vec2 ep = vec2((pa-.5)*.13, (t-.55)*.2);
    alb = mix(alb, alb*.55, aa(length(ep)-.004)*step(1.1,a));
    // back opening
    vec2 op = vec2((3.14159-a)*.16, t*.2);
    float od = sdEll(op, vec2(.045,.062));
    alb = mix(alb, vec3(.03,.025,.04), aa(od));
    alb = mix(alb, alb*.6, aa(abs(od)-.003)*.8);
  }
}
else if (kind == 7) {
  if (pat < .5) {
    float y = vExt.z;
    alb = mix(alb, vCol2, aa(y+.115));
    alb = mix(alb, alb*.6, aa(abs(y+.115)-.002));
    float zip = aa(abs(abs(st.x)-1.25)-.04)*step(-.1,y);
    alb = mix(alb, alb*.55, zip*.8);
    ao *= mix(.55,1.,smoothstep(2.6,1.6,abs(st.x)));
    ao *= 1.-.3*exp(-sq((y-.02)/.02));
  } else if (pat < 1.5) {
    float e = min((1.-abs(st.x))*.13, (1.-st.y)*.3);
    alb = mix(alb, vCol2, aa(e-.012));
    alb = mix(alb, alb*.6, aa(abs(e-.012)-.0015));
    alb = mix(alb, alb*1.25, aa(abs(e-.02)-.0012)*step(.5,fract((st.x+st.y)*40.))*.6);
  } else if (pat < 2.5) {
    alb = mix(alb, vCol2, aa(vExt.z+.04));
    alb = mix(alb, alb*.65, aa(abs(abs(st.x)-1.3)-.03));
  } else {
    alb = mix(alb, vCol2, aa(abs(st.y-.72)-.05));
  }
}
else if (kind == 8) {
  float a = min(st.x, 6.2832-st.x), z = st.y, y = vExt.y;
  if (vExt.z < .5) {
    alb = mix(alb, vCol2, aa(.13 - z + (y-.03)*.6));
    float lace = aa(max(a-.42, max(.035-z, z-.12)));
    alb = mix(alb, mix(alb*.55, vCol2, step(.45, fract(z*62.))), lace);
    float sw = aa(abs((y-.058) - (z-.03)*.4)-.008*max(1.-abs(z-.03)/.08,0.));
    alb = mix(alb, vCol2, sw*step(.9,a));
    alb = mix(alb, vCol2*.9, aa(z+.052)*step(.05,y)*step(z,0.));
  } else if (vExt.z < 1.5) {
    alb = mix(alb, vCol2, aa(abs(y-(vExt.w-.025))-.01));
    alb *= mix(1.,.8,aa(.12-z));
  } else if (vExt.z > 2.5 && vExt.z < 3.5) {
    float strap = min(abs(z-.105)-.022, abs(z-.01-(y-.05)*.8)-.012);
    strap = min(strap, z+.05);
    float m = aa(strap);
    alb = mix(alb, vCol2, m);
    if (m < .5) kind = 1;
  } else if (vExt.z > 3.5 && vExt.z < 4.5) {
    alb = mix(alb, vCol2, aa(max(abs(z-.07)-.012, a-.9)));
    alb *= mix(1., .85, aa(abs(sdEll(vec2(a*.04,z-.12),vec2(.035,.045)))-.002));
    gSpec = .5;
  } else if (vExt.z > 4.5) {
    float open = sdEll(vec2(a*.04, z-.045), vec2(.04,.05));
    float m = aa(open)*(1.-aa(abs(z-.04)-.008));
    alb = mix(alb, vCol2, m);
    gSpec = .5*(1.-m);
  }
}
else if (kind == 18) { alb = mix(vCol2, alb, aa(.3-st.y)); }
else if (kind == 9) { alb *= .94+.06*sin(st.x*40.); if (vExt.z > .1 && vExt.z < .6) alb = mix(alb, vCol2, aa(abs(st.y-(vExt.z-.02))-.006)); }
else if (kind == 11) { alb = mix(alb, vCol2, .5*smoothstep(.3,.7,sin(st.y*260.)*.5+.5)); alb *= .95+.05*sin(st.x*60.); }
else if (kind == 12) { gFlat = 1.; }
else if (kind == 13) {
  if (pat < 1.5) {
    vec3 l = vec3(st, vExt.w);
    alb = mix(vCol2, alb, aa(-l.y));
    alb = mix(alb, vec3(.03), aa(abs(l.y)-.003));
    float bt = length(l.xy);
    if (l.z < 0.) { alb = mix(alb, vec3(.03), aa(bt-.009)); alb = mix(alb, vCol2, aa(bt-.006)); }
    gSpec = 1.;
  } else if (pat < 2.5) {
    vec2 q = abs(st);
    alb = mix(alb, vCol2, aa(min(max(q.x-.006,q.y-.018), max(q.x-.018,q.y-.006))));
  } else {
    // emblem plate: st in -1..1
    float r = length(st);
    if (pat < 3.5) { alb = mix(alb, vCol2, aa(star5(st,.8))); gSpec = 2.; }
    else if (pat < 4.5) { alb = mix(vCol2, alb, aa(-st.y)); alb = mix(alb, vec3(.04), aa(min(abs(st.y)-.1, abs(r-.32)-.08))); alb = mix(alb, vCol2, aa(r-.26)); alb = mix(alb, vec3(.04), aa(.9-r)); gSpec = 1.; }
    else if (pat < 5.5) { alb = mix(alb, vCol2, aa(sdR(st*1.25))); }
    else if (pat < 6.5) { alb = mix(alb, vCol2, aa(sdCross(st,.7))); }
    else if (pat < 7.5) { // clipboard
      float pg = aa(sdBox(st-vec2(0.,-.06), vec2(.8,.78), .03));
      alb = mix(alb, vCol2, pg);
      float ln = aa(abs(fract(st.y*4.)-.5)-.08)*step(abs(st.x),.6)*step(abs(st.y+.1),.55);
      alb = mix(alb, vec3(.35,.4,.5), ln*pg*.7);
      alb = mix(alb, vec3(.7,.72,.78), aa(sdBox(st-vec2(0.,.78), vec2(.35,.14), .05)));
    }
    else if (pat < 8.5) { // lens glint
      alb = mix(alb, vCol2, smoothstep(.6,-.8,st.y));
      alb = mix(alb, vec3(1.), aa(abs(st.x+st.y*.8-.25)-.13)*.7);
      gSpec = 1.;
    }
    else if (pat < 9.5) { // hexagon / gem
      vec2 q = abs(st); float hx = max(q.x*.866+q.y*.5, q.y);
      alb = mix(alb, vCol2, aa(hx-.55)); alb *= mix(1.15,.8,step(0.,st.x-st.y)); gSpec = 1.;
    }
    else if (pat < 10.5) { // spiral shell
      float an = atan(st.y,st.x)/6.2831; float sp = fract(r*2.6-an);
      alb = mix(alb, vCol2, aa(abs(sp-.5)-.12)); alb *= 1.-.2*step(.5,fract(an*14.));
    }
    else if (pat < 11.5) { // screen
      alb = mix(alb, vCol2, aa(sdBox(st, vec2(.8,.62), .08))); gEmit = .5*aa(sdBox(st, vec2(.8,.62), .08));
    }
    else { // ring badge
      alb = mix(alb, vCol2, aa(abs(r-.6)-.14)); alb = mix(alb, vCol2, aa(r-.25));
    }
  }
}
else if (kind == 14) {
  if (pat > .5) { float ac = abs(cos(st.x*6.2831)); alb = mix(alb, vCol2, aa(abs(ac-.7)-.06)*.5); }
  gSpec = .3;
}
else if (kind == 16) {
  if (pat < 1.5) alb = mix(alb, vCol2, aa(abs(st.y-.86)-.035));
  else if (pat < 2.5) alb = mix(alb, vCol2, aa(abs(fract(st.y*18.)-.5)-.2));
  else if (pat < 3.5) alb = mix(alb, vCol2, aa(abs(abs(st.y-.5)-.28)-.03));
  else if (pat < 4.5) { alb = mix(alb, vCol2, aa(.9-st.y)); alb = mix(alb, vCol2, aa(abs(st.y-.82)-.015)); }
  else if (pat < 5.5) { // gingham
    vec2 g = vec2(st.x*6., st.y*9.); float cx = step(.5,fract(g.x)), cy = step(.5,fract(g.y));
    alb = mix(alb, vCol2, (cx+cy)*.4);
  }
  else if (pat < 6.5) { // polka
    vec2 g = vec2(st.x*4., st.y*6.); g.x += .5*mod(floor(g.y),2.);
    alb = mix(alb, vCol2, aa(length(fract(g)-.5)-.16));
  }
  else if (pat < 7.5) { // petals / scallop hem
    float sc = .86+.05*abs(sin(st.x*8.));
    alb = mix(alb, vCol2, aa(sc-st.y));
  }
  else { // towel
    alb = mix(alb, vCol2, aa(abs(abs(st.y-.5)-.4)-.025));
  }
}
else if (kind == 19) {
  float a = st.x, y = st.y, f = vExt.z;
  bool pel = pat > 9.5; float pt = pel ? pat-10. : pat;
  float sa = pel ? abs(a) : a;
  if (pt < 1.5) { // side stripe
    alb = mix(alb, vCol2, aa(abs(sa-1.57)*.06-.009));
    if (!pel) alb = mix(alb, alb*.85, aa(y-(f+.018)));
  } else if (pt < 2.5) { // hem band
    if (!pel) { alb = mix(alb, vCol2, aa(y-(f+.03))); }
  } else if (pt < 3.5) { // cargo
    if (!pel) {
      vec2 pq = vec2((a-1.35)*.07, y-.57);
      float pd = sdBox(pq, vec2(.035,.045), .006);
      alb = mix(alb, vCol2, aa(pd));
      alb = mix(alb, alb*.6, aa(abs(pd)-.002));
      alb = mix(alb, alb*.65, aa(abs(pq.y-.022)-.002)*step(pd,0.));
      alb = mix(alb, alb*.85, aa(y-(f+.025)));
      alb *= 1.-.15*aa(abs(y-.42-.01*a)-.003)*step(abs(a),.8);
    } else alb = mix(alb, alb*.7, aa(abs(a)-.02)*step(.72,y));
  } else if (pt < 4.5) { // double track stripes
    float d = abs(sa-1.57)*.06;
    alb = mix(alb, vCol2, aa(abs(d-.009)-.0045));
  } else if (pt < 5.5) { // hoops
    if (!pel) alb = mix(alb, vCol2, aa(abs(fract(y*14.)-.5)-.22));
  } else if (pt < 6.5) { // boot / gauntlet cuff
    alb = mix(alb, vCol2, aa((f-.035)-y));
    alb = mix(alb, alb*.6, aa(abs(y-(f-.035))-.002));
    gSpec = .35;
  } else if (pt < 7.5) { // pressed crease
    if (!pel) { alb = mix(alb, alb*1.12, aa(abs(a)-.05)*.6); alb = mix(alb, alb*.85, aa(y-(f+.02))); }
    else alb = mix(alb, alb*.7, aa(abs(a)-.02)*step(.72,y));
  } else if (pt < 8.5) { // swim panel
    float d = (sa-1.57)*.06 + .012*sin(y*30.);
    alb = mix(alb, vCol2, aa(abs(d)-.014));
    if (!pel) alb = mix(alb, vCol2, aa(y-(f+.015)));
  } else { // two-tone upper
    if (!pel) { alb = mix(alb, vCol2, aa((f+.09)-y)); alb = mix(alb, vec3(.9), aa(abs(y-(f+.09))-.005)); }
  }
}
else if (kind == 20) { gEmit = 1.; }
else if (kind == 22) {
  vec2 g = vec2(st.x+st.y, st.x-st.y)*vExt.z;
  vec2 d = abs(fract(g)-.5);
  if (max(d.x,d.y) < .44) discard;
  gFlat = .3;
}
else if (kind == 21) {
  float a = min(abs(st.x), 3.14159), y = st.y, x = a*.13, sx = st.x*.13, f = vExt.z;
  float fr = step(a, 1.5);
  if (pat < 1.5) { // polo
    alb = mix(alb, alb*.8, aa(abs(sdBox(vec2(x,y-1.13), vec2(.013,.06), .003))-.0015)*fr);
    alb = mix(alb, vCol2, aa(length(vec2(x,(fract(y*22.)-.5)/22.))-.0045)*fr*step(1.08,y));
    alb = mix(alb, vCol2, aa(sdBox(vec2(sx-.065,y-1.08), vec2(.022,.022), .004))*.9);
    alb = mix(alb, alb*.85, aa(y-(f+.022)));
  } else if (pat < 2.5) { // zip track jacket
    alb = mix(alb, vCol2, aa(1.1-.02*cos(a*2.)-y));
    alb = mix(alb, vCol2, aa(y-(f+.035)));
    alb = mix(alb, vec3(.85), aa(x-.004)*fr);
    alb = mix(alb, alb*.6, aa(sdSeg(vec2(x,y), vec2(.06,f+.07), vec2(.1,f+.13))-.003)*fr);
  } else if (pat < 3.5) { // uniform tunic
    alb = mix(alb, vCol2, aa(x-.004)*fr);
    alb = mix(alb, uAcc, aa(length(vec2(sx-.016,(fract(y*12.)-.5)/12.))-.007)*fr);
    vec2 pq = vec2(x-.075, y-1.07);
    float pd = sdBox(pq, vec2(.03,.03), .004);
    alb = mix(alb, alb*.85, aa(pd)*fr);
    alb = mix(alb, alb*.6, aa(abs(pd)-.0015)*fr);
    alb = mix(alb, vCol2, aa(sdBox(pq-vec2(0.,.024), vec2(.032,.01), .003))*fr);
    alb = mix(alb, vCol2, aa(y-(f+.02)));
    alb = mix(alb, alb*.7, aa(abs(y-1.1)-.002)*(1.-fr));
  } else if (pat < 4.5) { // cycling jersey
    alb = mix(alb, vCol2, aa(abs(y-1.04+x*.5)-.03));
    alb = mix(alb, uAcc, aa(abs(y-.99+x*.5)-.012));
    alb = mix(alb, vCol2, aa(abs(a-1.57)*.13-.025));
    alb = mix(alb, alb*.6, aa(x-.002)*fr);
  } else if (pat < 5.5) { // rash guard
    float rg = (1.2-y)*1.1+.03;
    alb = mix(alb, vCol2, aa(max(rg-x, .9-y)));
    alb = mix(alb, vCol2, aa(abs(a-1.57)*.13-.02));
    alb = mix(alb, uAcc, aa(abs(y-.93-.008*sin(st.x*4.))-.008));
  } else if (pat < 6.5) { // one-piece swimsuit: skin above the neckline
    float neck = mix(1.1, 1.05, smoothstep(1.,2.2,a)) - .06*exp(-sq((a-1.57)/.4)) - .012*exp(-sq(a/.25));
    float strap = abs(x-.065)-.014;
    float sk = aa(max(neck-y, -strap));
    alb = mix(alb, uAcc, aa(abs(a-1.57)*.13-.03+.02*sin(y*12.)));
    alb = mix(alb, uAcc, aa(abs(y-neck+.008)-.008));
    alb = mix(alb, vCol2, sk);
    if (sk > .5) kind = 1;
  } else if (pat < 7.5) { // tank top with skin shoulders
    float neck = 1.2 - .17*exp(-sq((a-1.57)/.42)) - .075*exp(-sq(a/.42)) - .07*exp(-sq((a-3.1416)/.45));
    float sk = aa(neck-y);
    alb = mix(alb, uAcc, aa(abs(y-neck+.008)-.008));
    alb = mix(alb, vCol2, sk);
    if (sk > .5) kind = 1;
  } else if (pat < 8.5) { // plaid
    float cx = step(.6,fract(sx*14.)), cy = step(.6,fract(y*14.));
    alb = mix(alb, vCol2, (cx+cy)*.35);
    alb = mix(alb, alb*.7, aa(abs(x-.012)-.0015)*fr);
    alb = mix(alb, vec3(.9,.85,.75), aa(length(vec2(x,(fract(y*14.)-.5)/14.))-.004)*fr);
  } else if (pat < 9.5) { // sweater with diamond band
    vec2 g = vec2(fract(sx*16.)-.5, (y-1.06)*16.);
    alb = mix(alb, vCol2, aa(abs(g.x)+abs(g.y)-.42));
    alb = mix(alb, vCol2, aa(abs(abs(y-1.06)-.04)-.005));
    alb = mix(alb*(.96+.04*sin(st.x*90.)), alb*.82, aa(y-(f+.035)));
  } else if (pat < 10.5) { // tee with emblem
    float r = length(vec2(sx,y-1.05));
    alb = mix(alb, vCol2, aa(r-.04)*fr);
    alb = mix(alb, uAcc, aa(star5(vec2(sx,y-1.05),.026))*fr);
    alb = mix(alb, alb*.85, aa(y-(f+.022)));
  } else if (pat < 11.5) { // rocket uniform
    vec2 rp = vec2(st.x*.13, y-1.055)/.062;
    alb = mix(alb, vCol2, aa(sdR(rp))*step(a,1.2));
    alb = mix(alb, alb*1.35, aa(abs(a-1.57)*.13-.008));
    alb = mix(alb, alb*1.4, aa(abs(y-1.12)-.003)*(1.-fr));
  } else if (pat < 12.5) { // hoodie
    vec2 pq = vec2(x, y-(f+.08));
    float pd = max(abs(pq.y)-.045, pq.x-.09+max(pq.y,0.)*.8);
    alb = mix(alb, alb*.9, aa(pd)*fr); alb = mix(alb, alb*.65, aa(abs(pd)-.002)*fr);
    alb = mix(alb, vCol2, aa(sdSeg(vec2(x,y), vec2(.025,1.17), vec2(.028,1.08))-.004)*fr);
    alb = mix(alb, vCol2, aa(y-(f+.035)));
  } else if (pat < 13.5) { // bib overalls
    float wdt = y > .95 ? .075 : .3;
    float ap = min(max(x-wdt, y-1.1), abs(x-.06)-.014);
    if (a > 1.57) ap = min(y-.98, abs(sx*.9 + (y-1.08)*.8*(sx>0.?1.:-1.))-.016);
    alb = mix(alb, vCol2, aa(ap));
    alb = mix(alb, vCol2*.7, aa(abs(sdBox(vec2(x,y-1.03), vec2(.035,.025), .005))-.002)*fr);
    alb = mix(alb, vec3(.9,.7,.3), aa(length(vec2(x-.06,y-1.09))-.008)*fr);
  } else if (pat < 14.5) { // vest with big pockets (open shell)
    float g = vExt.w*.13;
    alb = mix(alb, vCol2, aa(g-.01));
    alb = mix(alb, alb*.6, aa(abs(g-.01)-.0015));
    vec2 pq = vec2(g-.06, y-(f+.08));
    float pd = sdBox(pq, vec2(.034,.042), .006);
    alb = mix(alb, vCol2, aa(pd));
    alb = mix(alb, vCol2*.75, aa(sdBox(pq-vec2(0.,.03), vec2(.036,.014), .004)));
    alb = mix(alb, alb*.5, aa(abs(pd)-.0015)*.7);
    vec2 cq = vec2(g-.05, y-1.07);
    alb = mix(alb, vCol2, aa(sdBox(cq, vec2(.022,.024), .004)));
    alb = mix(alb, vCol2, aa(max(1.1+.012*cos(a*3.)-y, (1.75-a)*.13)));
    alb = mix(alb, alb*.8, aa(y-(f+.025)));
  } else if (pat < 15.5) { // waistcoat
    float g = vExt.w*.13;
    alb = mix(alb, vCol2, aa(g-.006));
    alb = mix(alb, uAcc, aa(length(vec2(g-.016,(fract(y*16.)-.5)/16.))-.006)*step(y,1.06));
    alb = mix(alb, vCol2, aa(sdSeg(vec2(g,y), vec2(.04,f+.07), vec2(.09,f+.08))-.004));
    alb = mix(alb, alb*.85, aa((1.75-a)*.13));
  } else if (pat < 16.5) { // cardigan
    float g = vExt.w*.13;
    alb *= .95+.05*sin(st.x*110.);
    alb = mix(alb, vCol2, aa(g-.014));
    alb = mix(alb, vCol2, aa(y-(f+.03)));
    alb = mix(alb, alb*.75, aa(abs(sdBox(vec2(g-.06,y-(f+.08)), vec2(.028,.028), .01))-.002));
  } else if (pat < 17.5) { // dress bodice
    alb = mix(alb, vCol2, aa(abs(y-.93)-.014));
    alb = mix(alb, vCol2, aa(1.15-y));
    alb = mix(alb, alb*.85, aa(abs(x-.06+.0)-.0015)*step(y,1.1));
  } else if (pat < 18.5) { // happi / open robe
    float g = vExt.w*.13;
    alb = mix(alb, vCol2, aa(g-.03));
    float wv = f+.05+.012*sin(st.x*14.);
    alb = mix(alb, vCol2, aa(y-wv));
    vec2 bp = vec2((3.1416-a)*.13, y-1.02);
    alb = mix(alb, vCol2, aa(abs(length(bp)-.05)-.008));
    alb = mix(alb, vCol2, aa(length(bp)-.02));
  } else if (pat < 19.5) { // bare chest shading
    float pc = abs(length((vec2(x,y)-vec2(.06,1.09))*vec2(1.,1.3))-.06)-.002;
    alb *= 1.-.12*aaw(pc,.004)*step(y,1.07)*fr;
    alb *= 1.-.1*aaw(sdSeg(vec2(x,y),vec2(0.,.92),vec2(0.,1.05))-.002,.005)*fr;
    kind = 1;
  } else if (pat < 20.5) { // suit jacket
    float g = vExt.w*.13;
    alb = mix(alb, vCol2, aa(g-.005));
    alb = mix(alb, alb*.6, aa(sdSeg(vec2(g,y), vec2(.04,f+.08), vec2(.1,f+.08))-.003));
    alb = mix(alb, uAcc, aa(length(vec2(g-.014,f+.1))-.007));
  } else if (pat < 21.5) { // open field vest with flap pockets
    float g = vExt.w*.13;
    alb = mix(alb, vCol2, aa(g-.012));
    alb = mix(alb, alb*.6, aa(abs(g-.012)-.0015));
    alb = mix(alb, vCol2, aa(y-(f+.03)));
    vec2 pq = vec2(g-.062, y-(f+.095));
    float pd = sdBox(pq, vec2(.034,.04), .006);
    alb = mix(alb, alb*.9, aa(pd));
    alb = mix(alb, alb*.55, aa(abs(pd)-.0018)*.8);
    alb = mix(alb, vCol2, aa(sdBox(pq-vec2(0.,.03), vec2(.037,.013), .004)));
    alb = mix(alb, uAcc, aa(length(pq-vec2(0.,.026))-.006));
    vec2 cq = vec2(g-.05, y-1.075);
    alb = mix(alb, alb*.55, aa(abs(sdBox(cq, vec2(.024,.026), .004))-.0016)*.8);
    alb = mix(alb, vCol2, aa(sdBox(cq-vec2(0.,.02), vec2(.026,.009), .003)));
    float yk = 1.1+.01*cos(a*3.);
    alb = mix(alb, vCol2, aa(max(yk-y, (1.7-a)*.13)));
    alb = mix(alb, alb*.6, aa(abs(a-1.57)*.13-.0015)*.7);
  } else { // blouse with soft placket and buttons
    alb = mix(alb, alb*.85, aa(abs(x-.01)-.0015)*fr);
    alb = mix(alb, vCol2, aa(length(vec2(x,(fract(y*18.)-.5)/18.))-.005)*fr);
  }
}
else if (kind == 17) {
  float a = min(abs(st.x), 3.14159), y = st.y, x = a*.13;
  if (pat > .5 && pat < 1.5) {
    // vest
    float g = vExt.w*.13;
    alb = mix(alb, vCol2, aa(g-.012));
    alb = mix(alb, alb*.6, aa(abs(g-.012)-.0015));
    alb = mix(alb, alb*.78, aa(y-(vExt.z+.028)));
    alb = mix(alb, alb*.55, aa(abs(y-(vExt.z+.028))-.0015));
    // pocket
    vec2 pq = vec2(g-.05, y-(vExt.z+.09));
    float pd = sdBox(pq, vec2(.026,.03), .006);
    alb = mix(alb, alb*.88, aa(pd));
    alb = mix(alb, alb*.55, aa(abs(pd)-.0015)*.8);
    alb = mix(alb, vCol2, aa(sdBox(pq-vec2(0.,.024), vec2(.028,.009), .004)));
    // back yoke
    float yk = 1.09 + .02*cos(a*2.);
    alb = mix(alb, alb*.6, aa(abs(y-yk)-.0018)*step(1.6,a));
    alb = mix(alb, alb*.6, aa(abs(a-1.57)*.13-.0015)*.7);
  } else if (pat > 1.5 && pat < 2.5) {
    // plain jacket edge
    float g = vExt.w*.13;
    alb = mix(alb, vCol2, aa(g-.008));
    alb = mix(alb, alb*.8, aa(y-(vExt.z+.025)));
  } else if (pat > 2.5 && pat < 3.5) {
    float g = vExt.w*.13;
    alb = mix(alb, vCol2, aa(abs(g-.012)-.0015)*.7);
    vec2 pq = vec2(g-.07, y-.76);
    float pd = sdBox(pq, vec2(.035,.04), .005);
    alb = mix(alb, vCol2, aa(abs(pd)-.0018));
    alb = mix(alb, vCol2, aa(abs(y-.9)-.002)*step(2.,a));
    alb = mix(alb, vCol2, aa(abs((3.1416-a)*.13)-.002)*step(y,.75));
  } else if (pat > 3.5 && pat < 4.5) {
    // hem band + chest stripe
    alb = mix(alb, alb*.8, aa(y-(vExt.z+.025)));
    alb = mix(alb, vCol2, aa(abs(y-1.06)-.022));
  } else if (pat > 4.5 && pat < 5.5) {
    // button placket
    alb = mix(alb, alb*.75, aa(abs(x-.012)-.0015)*step(a,1.));
    alb = mix(alb, vCol2, aa(length(vec2(x, (fract(y*14.)-.5)/14.))-.004)*step(a,1.));
    alb = mix(alb, alb*.82, aa(y-(vExt.z+.02)));
  } else if (pat > 5.5 && pat < 6.5) {
    // apron / bib
    float wdt = y > .93 ? .07 : .12;
    float ap = max(x-wdt, y-1.1);
    alb = mix(alb, vCol2, aa(ap)*step(a,1.5));
    alb = mix(alb, vCol2, aa(abs(y-.93)-.012));
  } else if (pat > 6.5 && pat < 7.5) {
    // R shirt
    vec2 rp = vec2(st.x*.13, y-1.05)/.06;
    alb = mix(alb, vCol2, aa(sdR(rp))*step(a,1.2));
  } else if (pat > 7.5 && pat < 8.5) {
    // crop top: skin below
    float sk = aa(y-.95);
    alb = mix(alb, vCol2, sk);
    if (sk > .5) kind = 1;
  } else if (pat > 8.5 && pat < 9.5) {
    // V neck / sailor
    float vn = (y-1.08)*.55 - x;
    alb = mix(alb, vCol2, aa(abs(vn)-.012)*step(a,1.4)*step(1.075,y));
    alb = mix(alb, alb*.82, aa(y-(vExt.z+.022)));
  } else if (pat > 10.5) {
    // two-tone top with contrast yoke
    float yk = 1.085 - .03*cos(a*2.);
    alb = mix(alb, vCol2, aa(yk-y));
    alb = mix(alb, vec3(.85,.82,.9), aa(abs(y-yk)-.004));
    alb = mix(alb, vCol2, aa(y-(vExt.z+.03)));
    alb = mix(alb, vCol2*.8, aa(abs(a-1.57)*.13-.006)*step(y,yk));
  } else if (pat > 9.5) {
    alb = mix(alb, vCol2, aa(abs(fract(y*16.)-.5)-.22));
  } else {
    alb = mix(alb, alb*.82, aa(y-(vExt.z+.022)));
  }
}
diffuseColor.rgb = vec3(1.);
`;

const OUTC = /* glsl */`
{
  vec3 N = normal; vec3 V = normalize(vViewPosition);
  vec3 direct = reflectedLight.directDiffuse;
  vec3 amb = reflectedLight.indirectDiffuse;
  vec3 Ld = vec3(0.,1.,0.); vec3 Lc = vec3(0.);
  #if NUM_SUN_LIGHTS > 0
    Ld = sunLights[0].direction; Lc = sunLights[0].color*RECIPROCAL_PI;
  #elif NUM_DIR_LIGHTS > 0
    Ld = directionalLights[0].direction; Lc = directionalLights[0].color*RECIPROCAL_PI;
  #endif
  vec3 extra = max(direct - Lc*hdLit, vec3(0.));
  // Enclosed scenes: bend the key toward the viewer and bound its strength so faces stay readable.
  float indoor = uIndoor;
  if (indoor > 0.) {
    vec3 fillD = normalize(vec3(-.55,.5,.65));
    Ld = normalize(mix(Ld, fillD, .4*indoor)+vec3(0.,1e-3,0.));
    hdShadow = mix(hdShadow, 1., .6*indoor);
  }
  float nl = dot(N, Ld);
  bool skin = kind==1 || kind==2;
  float sh = mix(.3, 1., smoothstep(0.,1.,hdShadow));
  float ctr = .08, sft = .07;
  if (skin) { ctr = -.2; sft = .08; }
  if (kind==2) { ctr = -.5; sft = .1; sh = mix(.5,1.,hdShadow); }
  if (kind==3) { ctr = .0; sft = .12; }
  float ramp = smoothstep(ctr-sft, ctr+sft, nl) * (1.-gShade);
  float al = dot(amb, vec3(.333));
  vec3 ambC = max(mix(vec3(al), amb, .55), vec3(.30,.30,.34));
  ambC = min(ambC, vec3(.62));
  vec3 key = Lc / max(1., max(Lc.r,max(Lc.g,Lc.b))/0.95);
  if (indoor > 0.) {
    float kl = max(dot(key, vec3(.333)), 1e-3);
    vec3 hue = kl > .01 ? mix(vec3(1.), key/kl, .65) : vec3(1.);
    key = mix(key, hue*clamp(kl*1.1, .42, .72), indoor);
    vec3 a2 = clamp(ambC, vec3(.32,.32,.36), vec3(.46));
    #if NUM_SUN_LIGHTS > 0
      a2 += min(uCharFill, vec3(.4))*.3;
    #endif
    ambC = mix(ambC, a2, indoor);
  }
  vec3 wn = transformDirectionByInverseViewMatrix(N, viewMatrix);
  float hemi = .9 + .14*wn.y;
  // coloured shadow: cooler and a little more saturated
  vec3 sat = alb*mix(vec3(1.), alb*1.5+.15, .35);
  vec3 shadeC = sat * ambC * vec3(1.12,1.08,1.36) * hemi;
  vec3 litC = alb*(ambC*.85 + key*.72) * (.9 + .14*clamp(nl,0.,1.));
  if (skin) { shadeC = alb*mix(ambC, vec3(max(al,.32)), .6)*vec3(1.55,1.2,1.22); litC = alb*(ambC*.8 + key*.62); }
  if (kind==3) shadeC = alb*ambC*vec3(1.1,1.1,1.45)*hemi;
  float l = ramp*sh;
  vec3 colr = mix(shadeC, litC, l);
  float band = (1.-abs(ramp*2.-1.))*sh;
  colr += alb*(skin ? vec3(.25,.08,.04) : alb*.2)*key*band;
  colr *= mix(vec3(.5,.47,.62), vec3(1.), ao);
  colr += alb*min(extra, vec3(.8))*.45;
  if (gFlat > 0.) colr = mix(colr, alb*(ambC*.8+key*.5+vec3(.15)), gFlat*.75);
  colr += gGlow*.3;
  if (gEmit > 0.) colr = mix(colr, alb*2.2, gEmit);
  vec3 H = normalize(Ld+V+vec3(0.,1e-4,0.));
  if (kind==3) {
    vec3 Hh = normalize(V + vec3(0.,.9,0.) + Ld*.4);
    float nh = dot(N,Hh) + (gStrand-.5)*.06;
    float sheen = smoothstep(.86,.93,nh)*gSpec;
    colr += (alb*.9+vec3(.03,.035,.06))*sheen*(.35+.65*l)*.55;
  }
  else if (gSpec > 1.5) { float s = pow(max(dot(N,H),0.), 24.); colr = colr*.8 + (alb*.5+.5)*smoothstep(.3,.5,s)*.45 + alb*.25*smoothstep(.0,.8,wn.y); }
  else if (gSpec > .1) { float s = pow(max(dot(N,H),0.), 30.); colr += key*smoothstep(.4,.6,s)*.22*gSpec*sh; }
  float fr = 1.-max(dot(N,V),0.);
  float rim = smoothstep(.6,.78,fr)*smoothstep(-.1,.5,nl);
  float rimK = kind==2 ? .2 : (kind==3 ? .7 : 1.);
  rimK *= smoothstep(.55,.95,ao);
  colr += (alb*.6+.3)*key*rim*uHdA.z*rimK*sh;
  colr += ambC*(alb+.15)*smoothstep(.65,.9,fr)*.22*rimK;
  if (indoor > 0.) colr = mix(colr, min(colr, vec3(1.))+max(colr-1.,0.)*.4, indoor*(1.-gEmit));
  outgoingLight = max(colr, vec3(0.));
}
`;

export function makeMaterial(L) {
  const F = L.face;
  const C = (c) => ({ value: new THREE.Color(c) });
  const V4 = (...a) => ({ value: new THREE.Vector4(...a) });
  const m = toon({
    character: true, rim: 0.45, vertexColors: true, key: 'humans2',
    uniforms: {
      uFace: V4(0, F.open ?? 0, 0, F.brow ?? 0), uFace2: V4(0, 0, F.style ?? 0, 0),
      uEye: V4(F.ew ?? 0.026, F.eh ?? 0.023, F.ex ?? 0.055, F.ey ?? -0.04),
      uEye2: V4(F.tilt ?? 0.05, F.lash ?? 1, F.iris ?? 1, F.lid ?? 0),
      uIris: C(F.c1 ?? 0x3a2018), uIris2: C(F.c2 ?? 0xa86a40), uBrow: C(F.browC ?? L.hair), uLash: C(F.lashC ?? 0x2a1614),
      uMouth: V4(F.my ?? -0.106, F.mw ?? 0.016, F.smile ?? 0.004, F.asym ?? 0),
      uMisc: V4(F.blush ?? 0.35, F.bt ?? 0.003, F.by ?? 0.04, L.fringe ?? (L.hairStyle === 'old' || L.hairStyle === 'brock' ? 0 : L.hatStyle && L.hatStyle !== 'nurse' ? 0.8 : 0.5)),
      uAcc: C(L.acc ?? 0xffffff), uIndoor: { value: 0 },
      uFace3: V4(0, 0, 0, 0), uFace4: V4(F.freckles ?? 0, F.age ?? 0, F.stubble ?? 0, F.bandage ?? 0),
    },
    vhead: VHEAD, vert: VERT, fhead: FHEAD, frag: FRAG, outc: OUTC,
  });
  // Look up shadows from a point shifted toward the light: the world still shades the
  // character, but blotchy self-shadowing from the coarse cascades is skipped.
  const base = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    base(sh, r);
    sh.vertexShader = sh.vertexShader.replace('#include <shadowmap_vertex>', `#include <shadowmap_vertex>
#if defined( USE_SHADOWMAP ) && NUM_SUN_LIGHT_SHADOWS > 0
  vSunShadowWorldPosition.xyz += uSunDir*1.1 + vec3(0.,.15,0.);
#endif
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
  #pragma unroll_loop_start
  for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) { vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * (worldPosition + vec4(shadowWorldNormal*.5 + vec3(0.,.6,0.), 0.)); }
  #pragma unroll_loop_end
#endif`);
  };
  return m;
}

let outlineMat = null;
export function outlineMaterial() {
  if (outlineMat) return outlineMat;
  outlineMat = toon({
    character: true, vertexColors: true, side: THREE.BackSide, key: 'humanline1',
    vhead: 'attribute vec4 aExt; attribute vec4 aSurf; varying float vK;',
    vert: `vK = aSurf.z;
      { vec4 mv = modelViewMatrix*vec4(transformed,1.); float d = -mv.z;
        float wdt = clamp(d*.0016, .0009, .006)*aExt.x;
        transformed += normalize(objectNormal)*wdt; }`,
    fhead: 'varying float vK;',
    outc: `outgoingLight = diffuseColor.rgb*diffuseColor.rgb*.35 + diffuseColor.rgb*.06 + vec3(.012,.008,.02);`,
  });
  return outlineMat;
}
