import { ease, seg, rand, TAU, lerp } from '../../../stage.js';
import { CARD_VS } from '../../mind/core.js';
import { place } from '../../mind/cards.js';
import { defMat, fx } from './core.js';

const PRE = /* glsl */`
float ringL(float r, float R, float w){ return fill(abs(r-R)-w); }
void main(){
  vec2 p = vUv*2.-1.; float r = length(p); float an = atan(p.y, p.x+1e-6); float u = an/TAU+.5;
  int kind = int(uA.x+.5); float k = uA.y; float T = uEro.z; float I = uEro.w;
  vec3 c = uC1; float a = 0.; vec3 g = vec3(0.);
  float edge = 1.-smoothstep(.8,1.,r);
  float box = 1.-smoothstep(.86,1.,max(abs(p.x),abs(p.y)));
`;
const POSTF = /* glsl */`
  if (uEro.x>0.) { float n = texture2D(uTex, p*.6+.3).r; float f = n*.8+.15-uEro.x*1.05; float keep = aa(0.,f); g = g*keep + uC2*(1.-smoothstep(0.,.1,f))*a*keep; a *= keep; }
  float o = uEro.y;
  gl_FragColor = outc(c, a*o, g*o);
}`;

// ---------- energy orbs. The body fills about half the card. ----------
export const O = { aura: 0, void: 1, sun: 2, chrome: 3, flame: 4, frost: 5, spark: 6, drake: 7 };
const ORB = PRE + /* glsl */`
  float R = .5; float q = r/R;
  if (kind==0) { // aura sphere: white heart, swirling shell, licking corona
    vec2 s = rot(T*5.+q*2.5)*p;
    float n = texture2D(uTex, s*.7+T*.2).r;
    float n2 = texture2D(uTex, vec2(u*3.+T*.4, q*.5-T*1.5)).b;
    float body = fill(r-R);
    float heat = 1.15-q*.85+(n-.5)*.7;
    c = ramp4(heat, uC0, uC1, uC2, uC3);
    c = mix(c, uC2, aa(.86,q)*.8);
    float cor = (1.-(q-1.)/(.75*(.35+n2*1.1))) ;
    float cm = aa(.1, cor)*(1.-body);
    c = mix(mix(uC1,uC2,aa(.55,cor)), c, body);
    a = max(body*.97, cm*.75);
    g = (c*body*(.25+.6*(1.-min(q,1.))) + uC1*cm*.5 + uC1*exp(-max(r-R,0.)*7.)*.6)*I*edge;
  } else if (kind==1) { // void: black heart wreathed in writhing shadow
    float n = texture2D(uTex, vec2(u*2.+T*.25+q*.3, q*.4-T*.9)).r;
    float n2 = texture2D(uTex, vec2(u*3.-T*.2, q*.5-T*1.2)).b;
    float f = 1.15-q+((n-.5)*.6+(n2-.5)*.4)*smoothstep(.5,1.,q);
    a = aa(0.,f);
    float rim = 1.-aa(.16,f);
    float vein = aa(.72, texture2D(uTex, rot(T*3.+q*3.)*p*.8).g)*(1.-rim);
    c = mix(uC0, uC1, (1.-aa(.45,f))*.8);
    c = mix(c, uC2, max(rim, vein*.6));
    g = (uC2*(rim*.9+vein*.5)*a + uC2*exp(-max(-f,0.)*8.)*.35*(1.-a))*I*edge;
    a *= .97;
  } else if (kind==2) { // blazing sun with a spiked corona
    float n = texture2D(uTex, rot(T*2.)*p*.8+T*.3).r;
    float s = u*16.+T*.8; float sp = 1.-abs(fract(s)-.5)*2.;
    float L = 1.15+.6*hsh(mod(floor(s),16.)+floor(T*12.)*3.1)*sp;
    float s2 = u*11.-T*.6; float sp2 = 1.-abs(fract(s2)-.5)*2.;
    L = max(L, 1.1+.45*hsh(mod(floor(s2),11.)+7.)*sp2);
    float f = L-q;
    a = aa(0.,f);
    float heat = 1.5-q*.95+(n-.5)*.5;
    c = ramp4(heat, uC0, uC1, uC2, uC3);
    g = (c*a*(.3+.5*clamp(heat,0.,1.)) + uC1*exp(-max(r-R,0.)*6.)*.7)*I*edge;
    a *= .97;
  } else if (kind==3) { // polished chrome with a burning heart
    vec2 v = p/R; float z = sqrt(max(0.,1.-dot(v,v)));
    vec3 N = vec3(v,z);
    float env = N.y*.9+N.x*.3+sin(T*4.)*.1;
    vec3 m = mix(uC0, uC1, aa(-.35,env)); m = mix(m, uC2, aa(.1,env)); m = mix(m, uC3, aa(.55,env));
    m = mix(m, uC2, aa(.0,-env-.6)*.6);
    float core = 1.-smoothstep(.1,.55,q);
    float hot = clamp(k,0.,1.);
    c = mix(m, uC3, core*(.4+.6*hot)); c = mix(c, uC3, hot*.25);
    c = mix(c, uC3, aa(.85,q)*.7);
    float body = fill(r-R);
    a = body;
    float st = max(sparkle(p*vec2(1.,2.2),.4), sparkle(p*vec2(2.6,1.3),.4));
    float sm = aa(0.,st)*hot;
    c = mix(uC3, c, body); a = max(a, sm*.9);
    g = (uC3*(core*.5+hot*.15)*body + uC2*sm*.6 + uC1*exp(-max(r-R,0.)*8.)*(.4+.6*hot))*I*box;
  } else if (kind==4) { // fireball licking upward
    float n = texture2D(uTex, vec2(p.x*.6, p.y*.5-T*1.8)).r;
    float w = R*(1.-smoothstep(0.,.95,p.y)*.75);
    float d = p.y>0. ? length(vec2(p.x/max(w,.02)*R, p.y*.62)) : r;
    float f = 1.-d/R+(n-.5)*(.35+.6*smoothstep(-.2,.6,p.y));
    a = aa(0.,f);
    c = ramp4(f*1.25+.05, uC0, uC1, uC2, uC3);
    g = (c*a*.45 + uC1*exp(-max(r-R,0.)*8.)*.4)*I*edge; a *= .97;
  } else if (kind==5) { // faceted frost crystal
    float h = sdHex(p, R*.95);
    float sec = floor((an+PI)/(TAU/6.));
    float body = fill(h);
    float facet = hsh(sec+2.);
    float inner = fill(sdHex(p, R*.5));
    c = mix(uC0, uC1, .35+.65*facet); c = mix(c, uC2, inner*.8);
    float spoke = abs(fract((an+PI)/(TAU/6.)+.5)-.5)*r*1.047;
    float ln = max(fill(abs(sdHex(p,R*.5))-.018), fill(spoke-.012)*(1.-inner));
    c = mix(c, uC3, max(ln, 1.-fill(h+.04))*.85);
    // snowflake in the heart
    vec2 sp = rot(-floor(an/(TAU/6.)+.5)*(TAU/6.))*p;
    float fl = fill(min(sdSeg(sp,vec2(0.),vec2(.2,0.)), sdSeg(vec2(sp.x,abs(sp.y)),vec2(.11,0.),vec2(.16,.05)))-.014);
    c = mix(c, uC3, fl);
    a = body*.95;
    g = (c*body*.35 + uC1*exp(-max(h,0.)*9.)*.7)*I*edge;
  } else if (kind==6) { // crackling spark
    float t = floor(T*16.);
    float s = u*12.; float i = floor(s); float f = abs(fract(s)-.5)*2.;
    float L = 1.+.85*hsh(i+t*1.7)*(1.-f);
    float m = aa(0., L-q);
    c = ramp4(1.25-q*.85+(hsh(i+t)-.5)*.3, uC0, uC1, uC2, uC3);
    a = m*.97;
    g = (c*m*.35 + uC1*exp(-max(r-R,0.)*7.)*.5)*I*edge;
  } else { // draconic orb: banded vortex
    vec2 s = rot(T*4.-q*3.)*p;
    float n = texture2D(uTex, s*.6).r;
    float arms = sin(atan(s.y,s.x+1e-6)*3.)*.5+.5;
    float body = fill(r-R);
    float heat = 1.1-q*.8+(n-.5)*.5+(arms-.5)*.35;
    c = ramp4(heat, uC0, uC1, uC2, uC3);
    c = mix(c, uC2, aa(.88,q));
    float n2 = texture2D(uTex, vec2(u*2.+T*.5+q*.4, q*.4-T)).b;
    float cor = 1.-(q-1.)/(.6*(.3+n2));
    float cm = aa(.1,cor)*(1.-body);
    c = mix(uC1, c, body); a = max(body*.97, cm*.7);
    g = (c*body*.4 + uC1*cm*.5 + uC1*exp(-max(r-R,0.)*7.)*.6)*I*edge;
  }
` + POSTF;
defMat('orb', CARD_VS, ORB);

// ---------- sigils and bursts ----------
export const D = { tri: 0, hex: 1, dazzle: 2, gloom: 3, gash: 4, crest: 5, warp: 6, hypno: 7 };
const SIG = PRE + /* glsl */`
  if (kind==0) { // three-element frame. k reveal. Corners take uC0 (top), uC1 and uC2.
    vec2 q = p; float d = sdTri(q, .62);
    float rev = aa(0., k*1.2-fract(u+.25));
    float ln = fill(abs(d)-.022)+fill(abs(sdTri(q,.5))-.008)*.8;
    float inv = fill(abs(sdTri(vec2(q.x,-q.y),.31))-.01);
    float ring = ringL(r,.86,.008)*.7;
    float dash = fill(abs(r-.8)-.014)*step(.5,fract(u*24.+T*.5))*.7;
    vec2 dn = p/max(r,1e-4);
    vec3 w = pow(max(vec3(dn.y, dot(dn, vec2(-.866,-.5)), dot(dn, vec2(.866,-.5))), 0.)+.15, vec3(3.)); w /= w.x+w.y+w.z;
    vec3 base = uC0*w.x+uC1*w.y+uC2*w.z;
    float nodes = 0.;
    for (int i=0;i<3;i++){ float t = PI*.5+float(i)*TAU/3.; vec2 o = vec2(cos(t),sin(t))*.716; nodes = max(nodes, fill(abs(length(q-o)-.13)-.014)); }
    float m = clamp(ln+inv+ring+dash+nodes,0.,1.)*rev;
    float wash = fill(d)*.16*rev;
    c = mix(base, vec3(1.), m*.35); a = max(m*.95, wash);
    g = (base*m*.9 + base*exp(-abs(d)*14.)*.4*rev)*I*edge;
  } else if (kind==1) { // hexagonal focusing lens. k life, z thickness, w fill
    float d = sdHex(p, .74);
    float w = uA.z*(1.-k*.6)+.004;
    float ln = fill(abs(d)-w), core = fill(abs(d)-w*.4);
    float ln2 = fill(abs(sdHex(p,.6))-.008)*.7;
    float sec = TAU/6.; vec2 sp = rot(-floor(an/sec+.5)*sec)*p;
    float tick = fill(sdBox(sp-vec2(.855,0.), vec2(.06,.018)));
    float m = clamp(ln+ln2+tick,0.,1.);
    float pane = fill(d)*uA.w*(.4+.6*smoothstep(-.6,0.,d));
    float sheen = fill(abs(p.x*.7+p.y*.7-.25+sin(T*3.)*.3)-.06)*fill(d)*uA.w;
    c = mix(uC1, uC3, max(core,sheen)*.9); c = mix(c,uC2,ln2*.5);
    a = max(m*.95, pane+sheen*.6);
    g = (c*m*.6 + uC1*exp(-abs(d)*14.)*.4 + uC2*pane*.4)*I*edge;
  } else if (kind==2) { // dazzling starburst. k life, z seed
    float m = 0.; vec3 col = vec3(0.); float wsum = 0.;
    for (int j=0;j<3;j++){
      float fj = float(j); float n = 8.+fj*5.;
      float s = fract(u+T*(fj==1.?-.06:.04)+fj*.21)*n; float i = mod(floor(s),n); float f = abs(fract(s)-.5)*2.;
      float h = hsh(i+fj*31.+uA.z);
      float L = (j==0 ? .98 : .55+.4*h)*(.85+.15*sin(T*9.+h*30.));
      float w = (j==0?.5:.7)*max(0.,1.-r/L);
      float ray = fill((f-w)*r/n*3.)*step(r,L);
      vec3 rc = mix(rainbow(h*.8+fj*.3+T*.15), uC1, .3);
      col += rc*ray; wsum += ray; m = max(m, ray*(1.-fj*.15));
    }
    col /= max(wsum,.001);
    float st = aa(0., sparkle(p*1.5,.42));
    float st2 = aa(0., sparkle(rot(.785)*p*2.3,.42));
    float core = max(max(st,st2), fill(r-.16));
    float hole = k>0. ? smoothstep(k*.9-.1, k*.9, r) : 1.;
    c = mix(mix(col, vec3(1.), (1.-smoothstep(.1,.5,r))*.6), uC3, core);
    a = max(m*.92, core*.97)*hole;
    g = (col*m*.45 + uC2*core*.5 + uC1*exp(-r*5.)*.6)*I*hole*edge;
  } else if (kind==3) { // ring of gloom. k life, z width, w seed. uB: licks, breakup
    float n = texture2D(uTex, vec2(u*2.+uA.w+T*.3, r*.6-T*.5)).r;
    float n2 = texture2D(uTex, vec2(u*4.+uA.w, .3+T*.2)).b;
    float R = .66+(n-.5)*.06;
    float w = uA.z*(1.-k*.5);
    float outer = R+w+(n2-.4)*.12*uB.x;
    float d = max(r-outer, (R-w)-r);
    float m = fill(d);
    float rim = 1.-fill(d+.022);
    float lit = fill(abs(r-(R+w*.3))-.012)*(.5+.5*sin(an*3.+T*8.));
    c = mix(uC0, uC1, smoothstep(R-w,R+w,r)*.8);
    c = mix(c, uC2, max(rim, lit*.5));
    float keep = uB.y>0. ? aa(0., n+.6-k*uB.y*1.6) : 1.;
    a = m*.96*keep;
    g = (uC2*(rim*.9+lit*.4)*m + uC2*exp(-max(d,0.)*16.)*.4*(1.-m))*I*keep*edge;
  } else if (kind==4) { // three claw gashes raking down -y. k sweep, z fade, w seed
    float m = 0., core = 0., halo = 0., mid = 0.;
    for (int i=0;i<3;i++){
      float fi = float(i)-1.;
      float len = .92-abs(fi)*.16;
      float t = clamp(.5-p.y/len*.5,0.,1.);
      float cx = fi*.36*(.8+.3*sin(t*PI)) + .16*sin(t*PI) - .06;
      float sw = clamp(k*1.25-float(i)*.12,0.,1.);
      float n = texture2D(uTex, vec2(t*.8+fi*.3+uA.w, fi*.2+T*.3)).r;
      float prof = pow(max(sin(PI*pow(t,.8)),0.),.8);
      float w = .125*prof*(1.-uA.z*.7)*(.8+.4*n)*clamp((sw*1.15-t)/.15,0.,1.);
      float d = abs(p.x-cx)-w;
      float on = step(.002,w);
      m = max(m, fill(d)*on); mid = max(mid, fill(d+w*.25)*on); core = max(core, fill(d+w*.72)*on);
      halo = max(halo, exp(-max(d,0.)*12.)*on*prof);
    }
    c = mix(uC0, uC1, mid); c = mix(c, uC2, mid*.6); c = mix(c, uC3, core);
    a = m*.97; g = (uC1*halo*.6 + uC2*mid*.25 + uC3*core*.4)*I*box;
  } else if (kind==5) { // dragon crest: ring of scales around a slit eye. k reveal
    float m = ringL(r,.9,.014)+ringL(r,.62,.01);
    float s = fract(u+T*.05)*18.; vec2 cp = vec2((fract(s)-.5)*TAU*.76/18., r-.76);
    float sc = abs(cp.x)*1.3+abs(cp.y)-.1;
    m += fill(abs(sc)-.012)+fill(sc+.05)*.8;
    float f2 = fract(fract(u-T*.08)*6.);
    m += fill(abs(r-(.5+.06*f2))-.03*sin(PI*f2));
    float lid = max(length(p-vec2(0.,-.3))-.5, length(p-vec2(0.,.3))-.5);
    m += fill(abs(lid)-.014)+fill(sdEll(p,vec2(.05,.17)));
    m = clamp(m,0.,1.);
    float rev = aa(r,k*1.15);
    float wash = (1.-smoothstep(.3,.92,r))*.18;
    c = mix(uC1,uC2,m*.8); a = max(m*.88,wash)*rev;
    g = (uC1*m*.9+uC1*exp(-abs(r-.9)*16.)*.35*(1.-smoothstep(.93,1.,r)))*rev*I;
  } else if (kind==6) { // warped space: undulating bands bent around the centre. z strength
    float bend = uA.z*exp(-r*3.);
    vec2 q = rot(bend*1.6)*p;
    q *= 1.-bend*.25;
    float y = q.y + sin(q.x*7.+T*6.)*.05 + sin(q.x*3.-T*3.)*.04;
    float s = y*9.+T*1.2;
    float f = fract(s);
    float band = fill(abs(f-.5)-.2), ln = fill(abs(f-.5)-.035);
    float rings = fill(abs(fract(r*7.+T*1.6)-.5)-.05)*(1.-smoothstep(.1,.5,r));
    vec3 hue = mix(uC1, uC2, .5+.5*sin(floor(s)*1.3+T*2.));
    float mask = 1.-smoothstep(.55,1.,r);
    c = mix(uC0, hue*.75, band*.8); c = mix(c, mix(hue,uC3,.4), max(ln,rings)*.7);
    a = (.72+band*.15)*mask;
    g = (hue*(band*.12+ln*.35+rings*.5))*mask*I;
  } else { // hypnotic tunnel of rings. z spin
    float s = r*6.-T*2.2;
    float i = floor(s), f = fract(s);
    float wob = sin(an*3.+T*4.+i)*.08;
    float band = fill(abs(f+wob-.5)-.2);
    float sp = fill(abs(fract(an/TAU*2.+r*2.5-T*uA.z)-.5)-.12);
    vec3 hue = mix(uC1, uC2, mod(i,2.));
    float mask = smoothstep(.05,.3,r)*(1.-smoothstep(.5,.98,r));
    c = mix(hue, uC3, sp*.4); a = max(band*.6, sp*.35)*mask;
    g = hue*(band*.4+sp*.3)*mask*I;
  }
` + POSTF;
defMat('sigil', CARD_VS, SIG);

// ---------- props for the mind moves ----------
export const E = { coin: 0, thought: 1, huh: 2, doze: 3, flake: 4 };
const EMB = PRE + /* glsl */`
  if (kind==0) { // hypnotist's coin. k glint
    float d = r-.7; float body = fill(d), outer = fill(d-.05);
    float l = dot(p, vec2(-.6,.8));
    vec3 gold = mix(uC0,uC1,aa(-.35,l)); gold = mix(gold,uC2,aa(.25,l));
    float face = fill(r-.54);
    float s = fract(r*5.-an/TAU*2.+T*1.8);
    vec3 hyp = mix(vec3(.25,.05,.5), vec3(1.,.45,.85), fill(abs(s-.5)-.22));
    hyp = mix(hyp, vec3(1.), fill(r-.08));
    c = mix(uC0*.5, gold, body); c = mix(c, hyp, face);
    c = mix(c, uC0*.7, ringL(r,.55,.02));
    float gl = fill(abs(p.x+p.y-(k*3.-1.5))-.08)*body;
    c = mix(c, vec3(1.), gl*.7);
    a = outer;
    g = (vec3(1.,.4,.85)*face*.35 + uC1*exp(-max(d,0.)*10.)*.6 + vec3(1.)*gl*.5)*I*edge;
  } else if (kind==1) { // thought bubble. k wipe 0..1, z mirror, w dots shown
    vec2 q = vec2(p.x*uA.z, p.y); vec2 m = q-vec2(.04,.14);
    float d = sdEll(m, vec2(.6,.38));
    for (int i=0;i<10;i++){ float fi=float(i); float t=fi/10.*TAU+.2; d = smin(d, length(m-vec2(cos(t)*.56, sin(t)*.35))-(.2+.06*hsh(fi*3.3)+.01*sin(T*4.+fi*2.)), .05); }
    float dd = min(d, min(length(q-vec2(-.44,-.6))-.1, length(q-vec2(-.62,-.82))-.06));
    float body = fill(dd), outer = fill(dd-.04);
    vec3 inner = mix(uC2*.8, uC3*.92, aa(-.25, m.y+.1*sin(m.x*6.)));
    // memories: a jumble of little doodles, wiped away left to right
    vec2 mm = vec2(m.x*uA.z, m.y);
    float edgeX = mix(-.9,.9,k)+sin(mm.y*14.)*.05;
    float mem = 0.; vec3 mc = vec3(0.);
    for (int i=0;i<5;i++){
      float fi = float(i);
      vec2 o = (i<3 ? vec2(-.4+fi*.4, .14) : vec2(-.2+(fi-3.)*.4, -.15))+vec2(0.,sin(T*5.+fi)*.015);
      vec2 e = rot(sin(T*3.+fi*2.)*.3)*(mm-o)/1.3;
      int t = i-(i/4)*4; float s;
      if (t==0) s = sdStar(e,.12,.5)-.01;
      else if (t==1) s = sdHeart((e+vec2(0.,.1))*5.)/5.;
      else if (t==2) s = min(length(e-vec2(-.03,-.07))-.05, min(sdBox(e-vec2(.012,.02),vec2(.014,.1)), sdSeg(e,vec2(.012,.11),vec2(.08,.06))-.02));
      else s = max(length(e)-.1, -(length(e-vec2(.05,.03))-.085));
      float f = fill(s*1.3)*step(edgeX, o.x);
      if (f>mem) { mem = f; mc = t==0?vec3(1.,.45,.02):t==1?vec3(.95,.1,.35):t==2?vec3(.08,.3,.95):vec3(.45,.15,.9); }
    }
    float wipe = fill(abs(mm.x-edgeX)-.03)*step(.01,k)*step(k,.99);
    float dots = 0.;
    for (int i=0;i<3;i++){ float fi=float(i); dots = max(dots, fill(length(mm-vec2((fi-1.)*.24,0.))-.08)*step(fi+.5,uA.w)); }
    inner = mix(inner, mc, mem); inner = mix(inner, uC0, dots); inner = mix(inner, uC1, wipe*.8);
    c = mix(uC0, inner, body); a = outer*.97;
    g = (uC1*exp(-max(dd,0.)*9.)*.4*(1.-body) + uC1*wipe*body*.6)*I*box;
  } else if (kind==2) { // question mark
    vec2 q = p-vec2(0.,.25);
    float ang = atan(q.y,q.x);
    float arc = ang<-1.5708 ? min(length(q-vec2(-.3,0.)), length(q-vec2(0.,-.3)))-.11 : abs(length(q)-.3)-.11;
    float stem = sdSeg(p, vec2(0.,-.05), vec2(0.,-.25))-.11;
    float d = min(min(arc,stem), length(p-vec2(0.,-.62))-.13);
    float body = fill(d), outer = fill(d-.07);
    vec3 inner = mix(uC1,uC2,aa(.0,p.y-p.x*.5)); inner = mix(inner,uC3,aa(.4,p.y-p.x*.6)*.6);
    c = mix(uC0,inner,body); a = outer; g = (uC1*exp(-max(d,0.)*9.)*.5+inner*body*.2)*I*box;
  } else if (kind==3) { // drowsy eye. k openness
    float x = p.x/.75; float env = max(0.,1.-x*x);
    float o = max(k,.001);
    float top = .42*pow(env,.8)*o - .12*(1.-o)*env, bot = -.3*pow(env,.9)*o - .12*(1.-o)*env;
    float d = max(max(p.y-top, bot-p.y), abs(p.x)-.75);
    float on = step(.03,k);
    float body = fill(d)*on;
    vec2 e = p-vec2(0.,.02); float er = length(e);
    float s = fract(er*7.-atan(e.y,e.x+1e-6)/TAU+T*2.);
    vec3 iris = mix(uC0, uC2, fill(abs(s-.5)-.2));
    vec3 ec = mix(uC3, iris, fill(er-.3));
    float lid = fill(abs(p.y-top)-.05*env-.015)*step(abs(x),1.);
    float lash = 0.;
    for (int i=-1;i<=1;i++){ float lx = float(i)*.35; float le = 1.-(lx/.75)*(lx/.75); vec2 b = vec2(lx, -.12*le); lash = max(lash, fill(sdSeg(p,b,b+vec2(lx*.35,-.18))-.035)); }
    lash *= 1.-smoothstep(0.,.3,k);
    float ink = max(lid,lash);
    c = mix(ec, uC2, ink); a = max(body*.95, ink);
    float outer = max(fill(d-.04)*on, fill(abs(p.y-top)-.05*env-.05)*step(abs(x),1.03));
    c = mix(uC0, c, max(body,ink)); a = max(a, outer);
    g = (uC1*exp(-max(d,0.)*8.)*.5*o + ec*body*.25 + uC2*ink*.4)*I*box;
  } else { // snowflake
    float sec = TAU/6.; vec2 q = rot(-floor(an/sec+.5)*sec)*p; q.y = abs(q.y);
    float d = sdSeg(q, vec2(0.), vec2(.8,0.));
    d = min(d, sdSeg(q, vec2(.35,0.), vec2(.55,.2)));
    d = min(d, sdSeg(q, vec2(.58,0.), vec2(.72,.13)));
    float m = fill(d-.04), core = fill(d-.015);
    c = mix(uC1,uC3,core); a = m*.95; g = (uC1*exp(-max(d,0.)*10.)*.6+c*m*.4)*I*edge;
  }
` + POSTF;
defMat('emblem', CARD_VS, EMB);

const at = (p) => (typeof p === 'function' ? p() : p);
export const sigil = (S, kind, o = {}) => fx(S, 'sigil', null, { ...o, a: [kind, o.k || 0, o.z || 0, o.w || 0] });
export const emblem = (S, kind, o = {}) => fx(S, 'emblem', null, { order: 26, depthTest: false, ...o, a: [kind, o.k || 0, o.z || 0, o.w || 0] });

// Billboard orb of body radius r (number or getter) following p.
export function orb(S, kind, p, r, o = {}) {
  return fx(S, 'orb', null, { order: 17, glow: 1, life: 6, ...o, a: [kind, 0, 0, 0], fn: (f, k, dt) => {
    place(S, f.mesh, at(p));
    const s = Math.max(0.001, (typeof r === 'function' ? r(f, k) : r) * 2 * (1 + Math.sin(f.t * 28) * (o.throb ?? 0.04)));
    f.mesh.scale.set(s, s, 1); o.tick?.(f, k, dt);
  } });
}
// Orb that swells and burns away.
export const bloom = (S, kind, p, r, o = {}) => orb(S, kind, p, (f, k) => r * (0.45 + 0.55 * ease.out(seg(k, 0, 0.6))), { life: 0.5, order: 24, depthTest: false, ...o, tick: (f, k) => { f.ero = seg(k, 0.25, 1); } });

export function hexRing(S, p, r, o = {}) {
  const roll = o.roll ?? 0;
  return sigil(S, D.hex, { life: 0.45, order: 16, ...o, z: o.w || 0.04, w: o.fill || 0, fn: (f, k) => {
    place(S, f.mesh, at(p), o.face, roll + k * (o.spin || 0));
    f.mesh.scale.setScalar(Math.max(0.01, (r / 0.74) * lerp(o.r0 ?? 0.25, 1, (o.ease || ease.out)(k))));
    f.A.y = k; f.op = (o.op ?? 1) * Math.min(1, k * 10) * (1 - seg(k, 0.5, 1));
  } });
}
export function gloom(S, p, r, o = {}) {
  return sigil(S, D.gloom, { life: 0.5, order: 16, glow: 1, ...o, z: o.w || 0.08, w: rand(0, 5), b: [o.lick ?? 1, o.brk ?? 0.7, 0, 0], fn: (f, k) => {
    place(S, f.mesh, at(p), o.face);
    f.mesh.scale.setScalar(Math.max(0.01, (r / 0.66) * lerp(o.r0 ?? 0.25, 1, (o.ease || ease.out)(k))));
    f.A.y = k; f.op = (o.op ?? 1) * Math.min(1, k * 10) * (1 - seg(k, 0.55, 1));
  } });
}
export function dazzle(S, p, r, o = {}) {
  const roll = rand(0, TAU);
  return sigil(S, D.dazzle, { life: 0.6, order: 27, depthTest: false, glow: 1, ...o, z: rand(0, 20), fn: (f, k) => {
    place(S, f.mesh, at(p), 'cam', roll); f.mesh.scale.setScalar(r * (0.3 + 0.7 * ease.out(seg(k, 0, 0.35))) + 0.01);
    f.A.y = ease.in(seg(k, 0.35, 1)); f.op = (o.op ?? 1) * (1 - seg(k, 0.7, 1));
  } });
}
export function gashes(S, p, r, roll, o = {}) {
  const life = o.life || 0.6;
  return sigil(S, D.gash, { order: 27, depthTest: false, glow: 1.1, ...o, life, w: rand(0, 5), fn: (f, k) => {
    place(S, f.mesh, p, 'cam', roll); f.mesh.scale.set(r * (o.flip ? -1 : 1), r, 1);
    f.A.y = ease.out(seg(f.t - (o.delay || 0), 0, 0.16)); f.A.z = ease.in(seg(k, 0.3, 1)); f.op = 1 - seg(k, 0.75, 1);
  } });
}
export function crest(S, p, r, life, o = {}) {
  return sigil(S, D.crest, { order: 3, glow: 1, ...o, life, fn: (f, k) => {
    place(S, f.mesh, at(p), o.face || 'ground');
    f.mesh.scale.setScalar(r * (0.8 + 0.2 * ease.out(seg(k, 0, 0.3))));
    f.A.y = ease.out(seg(k, 0, 0.35)); f.op = (o.op ?? 1) * (1 - seg(k, 0.7, 1));
  } });
}
