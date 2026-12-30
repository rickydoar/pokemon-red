import { V, ease, seg, rand, TAU, lerp } from '../../../stage.js';
import { defMat, spawn } from '../../mind/core.js';
import { place } from '../../mind/cards.js';
import { FP, FLIB } from './core.js';

// uA: kind, progress, param, param. uB, uC: extra params. uC.w fades the card into the floor.
const IC = { flake: 0, frost: 1, burst: 2, whiteout: 3, prism: 4, gate: 5, streak: 6 };
export const GC = { ball: 0, wisp: 1, lure: 2, wraith: 3, hand: 4, rift: 5, pool: 6, nova: 7, gloom: 8 };

// uC.z pins the card over the whole view.
const VS = /* glsl */`
void main(){ vUv=uv; vO=position; vN=vec3(0.,0.,1.); vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position = uC.z>0. ? vec4(position.xy,0.,1.) : project(vW); }`;

const PRE = FLIB + /* glsl */`
float ringL(float r, float R, float w){ return fill(abs(r-R)-w); }
`;
const MAIN = /* glsl */`
void main(){
  vec2 p = vUv*2.-1.; float r = length(p); float an = atan(p.y, p.x+1e-6); float u = an/TAU+.5;
  int kind = int(uA.x+.5); float k = uA.y; float T = uEro.z; float I = uEro.w;
  vec3 c = uC1; float a = 0.; vec3 g = vec3(0.);
  float edge = 1.-smoothstep(.82,1.,r);
  float box = 1.-smoothstep(.88,1.,max(abs(p.x),abs(p.y)));
`;
const END = /* glsl */`
  float o = uEro.y;
  if (uC.w>0.) o *= smoothstep(0., uC.w, vW.y);
  gl_FragColor = outc(c, a*o, g*o);
}`;

const ICE = PRE + MAIN + /* glsl */`
  if (kind==0) { // great snowflake. k growth
    vec2 q = hex6(p);
    float d = taper(q, vec2(0.), vec2(.9,0.), .05, .012);
    for (int i=0;i<4;i++){
      float fi = float(i); float x0 = .26+fi*.16; float L = .3-fi*.055;
      d = min(d, taper(q, vec2(x0,0.), vec2(x0+L*.5, L*.866), .03, .008));
      if (i<2) d = min(d, taper(q, vec2(x0+L*.25, L*.43), vec2(x0+L*.25+L*.4, L*.43), .018, .006));
    }
    float hx = q.x+q.y*.577;
    d = min(d, abs(hx-.17)-.018);
    d = min(d, (abs(q.x-.9)+q.y*1.6)-.09);
    float core = hx-.15;
    float rev = aa(r, k*1.05);
    float m = fill(d)*rev, outer = fill(d-.022)*rev;
    float pane = fill(core)*rev;
    c = mix(uC0, mix(uC2,uC3,.6), m);
    c = mix(c, mix(uC1,uC2,step(.0, sin(an*6.))), pane*(1.-m));
    a = max(max(m, outer*.7), pane*.55);
    g = (uC1*exp(-max(d,0.)*14.)*.55 + uC2*m*.35)*rev*I*edge;
  } else if (kind==1) { // rime spreading over the ground. k growth, z seed, w snow cover
    vec4 n = texture2D(uTex, p*.55+uA.z);
    vec4 n2 = texture2D(uTex, p*1.4+uA.z*1.7);
    float N = 18.; float s = u*N + (n.r-.5)*1.2; float i = mod(floor(s),N); float f = abs(fract(s)-.5)*2.;
    float L = .66+.3*hsh(i+uA.z*9.);
    float spike = mix(L*(1.-f*.35), .78, .45);
    float R = mix(spike, .8, uA.w) + (n.r-.5)*mix(.25,.4,uA.w);
    float fld = R*k - r + (n2.r-.5)*mix(.1,.25,uA.w) - uEro.x*.9;
    float m = mix(aa(0., fld), smoothstep(0.,.25,fld), uA.w)*(1.-smoothstep(.9,1.,r));
    float rim = (1.-aa(.04, fld))*(1.-uA.w);
    float web = aa(.7, n.g*.85+n2.r*.3)*(1.-uA.w);
    float fern = fill(flakeD(p*1.4, .025)/1.4)*(1.-uA.w);
    vec2 cell = floor(p*36.);
    float glint = step(.95, hdHash(cell))*(.5+.5*sin(T*8.+hdHash(cell+3.)*40.))*fill(length(fract(p*36.)-.5)-.3);
    vec3 ic = mix(uC1, uC2, aa(.5, n.r*.7+n2.a*.4));
    ic = mix(ic, uC3, max(web*.6, fern*.5));
    ic = mix(ic, mix(mix(uC1,uC2,.6),uC3,smoothstep(.35,.6,n.r*.8+n2.r*.3)), uA.w);
    c = mix(ic, uC3, rim*.8);
    c = mix(c, hdDim(c), .5);
    a = m*mix(.5+.3*max(max(web,fern),rim), .85, uA.w);
    g = (uC2*rim*.3 + uC1*web*.1 + uC3*glint*.7)*m*I;
  } else if (kind==2) { // burst of ice needles. k life, z count, w seed
    float N = uA.z; float s = u*N; float i = floor(s); float f = fract(s)-.5;
    float L = .5+.48*hsh(i+uA.w);
    float w = .42*(1.-r/L);
    float inner = L*k*k*.9;
    float d = max(max((abs(f)-w)*r*TAU/N, r-L), inner-r);
    float s2 = u*N*1.5+.3; float i2 = floor(s2)+30.; float f2 = fract(s2)-.5; float L2 = .35+.3*hsh(i2+uA.w);
    float d2 = max(max((abs(f2)-.4*(1.-r/L2))*r*TAU/(N*1.5), r-L2), L2*k*k-r);
    float m = fill(d), m2 = fill(d2);
    c = mix(uC0, uC1, step(0.,f2));
    c = mix(c, mix(mix(uC1,uC2,.6),uC3,step(0.,f)), m);
    a = max(m,m2)*.95; g = c*a*I*.4;
  } else if (kind==3) { // wind-driven snow haze across the view. z direction, w density
    vec2 q = vec2(p.x*uA.z*1.7, p.y); q.y += q.x*.12;
    float warp = texture2D(uTex, vec2(q.x*.15-T*.5, q.y*.3)).r-.5;
    q.y += warp*.35;
    float n1 = texture2D(uTex, vec2(q.y*.7, q.x*.22-T*1.4)).b;
    float n2 = texture2D(uTex, vec2(q.x*.25-T*.8, q.y*.4)).r;
    float n3 = texture2D(uTex, vec2(q.y*1.3+.4, q.x*.35-T*2.2)).b;
    float vig = smoothstep(.3,1.3,length(p*vec2(.9,1.1)));
    float haze = (.2+.8*vig)*(.4+1.*n2);
    float lines = smoothstep(.62,.8, n3*.6+n1*.5)*(.3+.7*vig)*smoothstep(.3,.6,n2);
    c = mix(uC1, uC2, smoothstep(.3,.8,n2)); c = mix(c, uC3, lines);
    a = clamp(haze*uA.w + lines*.5*uA.w, 0., .85);
    g = uC2*lines*.1*I;
  } else if (kind==4) { // aurora halo. k life, z hue
    float R = .72; float w = .16*(1.-k*.6)+.02;
    float t = (r-(R-w))/(w*1.6);
    float band = fill(abs(t-.5)-.5);
    vec3 col = aur(t*.8+uA.z);
    float rays = .6+.4*texture2D(uTex, vec2(u*3.+uA.z, T*.2)).b;
    float curtain = smoothstep(R-.05,R,r)*(1.-smoothstep(R,R+.25*rays,r))*rays;
    c = mix(col, vec3(1.), fill(abs(t-.5)-.12)*.6);
    a = max(band*.85, curtain*.4);
    g = col*(band*.6+curtain*.6)*I*edge;
  } else if (kind==5) { // hex frost gate. k reveal, z spin
    vec2 q = rot(T*uA.z)*p; vec2 h = hex6(q);
    float hx = h.x*.866+h.y*.5; // hexagon with corners on the arms
    float m = fill(abs(hx-.74)-.022)+fill(abs(hx-.64)-.008);
    m += fill(flakeD(q*1.6,.04)/1.6);
    vec2 h2 = hex6(rot(-T*uA.z*1.7)*p);
    m += fill(abs(h2.x-.9)+h2.y*1.5-.08);
    m = clamp(m,0.,1.);
    float rev = aa(r,k*1.1);
    float wash = fill(hx-.74)*.16;
    c = mix(uC1,uC3,m*.65); a = max(m*.92,wash)*rev;
    g = (uC1*m*.8+uC1*exp(-abs(hx-.74)*14.)*.35)*rev*I*edge;
  } else { // frozen trail on the ground, running along +y. k growth, z aspect
    vec2 q = vec2(p.x, p.y*uA.z);
    vec4 n = texture2D(uTex, q*vec2(.5,.35)+uA.w);
    float along = p.y*.5+.5;
    float jag = abs(fract(q.y*1.3+sign(p.x)*.3)-.5);
    float w = min(.9,(.5+.2*jag+(n.r-.5)*.5))*smoothstep(0.,.25,along+.03)*(1.-smoothstep(.85,1.,along)*.5);
    float fld = min(w-abs(p.x), (k*1.1-along)*3.) - uEro.x;
    float m = aa(0.,fld); float rim = 1.-aa(.08,fld);
    float web = aa(.68, n.g*.85+n.r*.3);
    c = mix(mix(uC1,uC2,aa(.5,n.r)), uC3, max(rim,web*.7)); c = mix(c,hdDim(c),.55);
    a = m*(.45+.3*max(rim,web)); g = uC2*(rim*.2+web*.1)*m*I;
  }
` + END;
defMat('frost-icard', VS, ICE);

const GHOST = PRE + /* glsl */`
// Hooked talon from a through bend b to tip t.
float talon(vec2 p, vec2 a, vec2 b, vec2 t, float w){
  float d = 1e3; vec2 prev = a;
  for (int i=1;i<=6;i++){
    float s = float(i)/6., s0 = s-1./6.;
    vec2 q = mix(mix(a,b,s), mix(b,t,s), s);
    d = min(d, taper(p, prev, q, w*pow(1.-s0,.8), w*pow(1.-s,.8)+.002));
    prev = q;
  }
  return d;
}
` + MAIN + /* glsl */`
  if (kind==0) { // shadow ball. k charge, z spin, w flare. Core radius .42
    float R = .42;
    vec2 q = rot(T*uA.z)*p;
    float sw = an + (r-R)*5. - T*uA.z*2.;
    float n = texture2D(uTex, vec2(sw/TAU*2., r*.5-T*.6)).r;
    float n2 = texture2D(uTex, vec2(sw/TAU*3.+.3, r*.4-T*1.1)).b;
    // corona of swirling licks
    float lick = pow(.5+.5*sin(sw*7.+n*4.), 2.);
    float reach = R + (.1+.32*lick*(.5+n))*(.6+.4*k) + uA.w*.15;
    float cf = reach - r + (n2-.5)*.12;
    float cor = aa(0., cf);
    float cor2 = aa(.0, R+(reach-R)*.5 - r + (n-.5)*.08);
    // core
    float core = fill(r-R);
    vec2 cq = p/R; float z = sqrt(max(0.,1.-dot(cq,cq)));
    vec2 vq = rot(T*uA.z*1.5 + (1.-z)*2.5)*cq;
    vec4 vn = texture2D(uTex, vq*.35+vec2(T*.2,0.));
    float swirl = aa(.55, vn.r*.8+.25*sin(atan(vq.y,vq.x+1e-6)*3.+length(vq)*8.));
    float fil = aa(.7, vn.g*.8+vn.r*.35);
    vec3 cc = mix(uC0, uC1, swirl*.75);
    cc = mix(cc, uC2, fil*.6*z);
    cc = mix(cc, uC2, smoothstep(.55,1.,length(cq))*.85);
    cc = mix(cc, uC3, (1.-smoothstep(0.,.1,1.-length(cq)))*.9);
    cc = mix(cc, uC3, fill(sdEll(rot(.7)*(cq-vec2(-.42,.45)), vec2(.2,.08)))*.7);
    cc += uC2*exp(-length(cq)*3.5)*(.3+.5*uA.w);
    vec3 oc = mix(uC1, uC2, cor2);
    oc = mix(oc, uC3, aa(0., R+.04-r+(n-.5)*.05));
    c = mix(oc, cc, core);
    a = max(core, cor*.92);
    float halo = exp(-max(r-R,0.)*6.)*edge;
    g = (uC1*halo*.9*(1.-core) + oc*cor*(1.-core)*.45 + uC2*smoothstep(.6,1.,length(cq))*core*.5 + uC2*fil*core*.4)*I;
  } else if (kind==1) { // will-o-wisp. k face, z lean, w seed
    vec2 q = p; q.x -= uA.z*(q.y+.4)*.6;
    float t = clamp((q.y+.75)/1.65,0.,1.);
    vec4 n = texture2D(uTex, vec2(q.x*.35+uA.w, q.y*.3-T*1.1));
    float x = q.x - sin(t*6.-T*8.+uA.w*9.)*.16*t*t - (n.r-.5)*.35*t;
    float w = .46*sqrt(clamp(t/.28,0.,1.)*(2.-clamp(t/.28,0.,1.)))*pow(max(1.-max(t-.28,0.)/.72,0.),1.1);
    float f = w - abs(x) + (n.b-.5)*.22*smoothstep(.3,.8,t) - uEro.x*.5;
    // side licks
    for (int i=0;i<2;i++){
      float sd = i==0?-1.:1.; float tt = clamp((q.y+.5)/1.05,0.,1.);
      float cx = sd*(.3+.12*sin(tt*3.+T*7.+sd)) ;
      float ww = .14*sin(PI*tt)*(1.-tt*.5);
      f = max(f, ww-abs(q.x-cx-(n.r-.5)*.2) - step(tt,0.) - step(1.,tt) - uEro.x*.5);
    }
    f = min(f, (.99-t)*3.);
    float m = aa(0.,f);
    float heat = f*2.2 - t*.55 + (n.r-.5)*.2;
    c = ramp4(heat, uC0, uC1, uC2, uC3);
    vec2 e = vec2(abs(q.x)-.14, q.y+.36);
    float eyes = fill(sdEll(rot(.35)*e, vec2(.055,.1)))*k;
    c = mix(c, uC0*.6, eyes);
    a = m*.96;
    g = (c*m*(.25+.3*clamp(heat,0.,1.))*(1.-eyes) + uC1*exp(-length(p-vec2(0.,-.25))*3.2)*.6*(1.-m))*I*box;
  } else if (kind==2) { // sinister lure light. k flash, z spin
    float R = .3;
    float core = fill(r-R);
    vec2 cq = rot(T*uA.z)*(p/R);
    float s = fract(length(cq)*1.6 - atan(cq.y,cq.x+1e-6)/TAU*2.);
    float sw = fill(abs(s-.5)-.2)*(1.-smoothstep(.6,1.,length(cq)));
    vec3 cc = mix(uC3, uC2, smoothstep(.2,1.,length(cq)));
    cc = mix(cc, uC1, sw*.55);
    cc = mix(cc, uC0, smoothstep(.75,1.,length(cq))*.6);
    cc = mix(cc, vec3(1.), k);
    // wobbling rings and four-point glint
    float wob = sin(an*5.+T*9.)*.03;
    float r1 = ringL(r+wob, .46+.03*sin(T*12.), .025);
    float r2 = ringL(r-wob, .62+.05*sin(T*8.+1.), .014)*step(.3,fract(u*6.+T*.5));
    vec2 b = abs(rot(T*.8)*p);
    float st = fill((pow(b.x+.001,.4)+pow(b.y+.001,.4))-(.95+k*.1));
    c = mix(mix(uC0,uC1,.5), uC2, max(r1,st));
    c = mix(c, cc, core);
    a = max(max(core, r1*.9), max(r2*.7, st*.8));
    float halo = exp(-max(r-R,0.)*5.)*edge;
    g = (uC1*halo*.9*(1.-core*.7) + uC2*(r1+st)*.5 + uC3*core*(.3+k))*I;
  } else if (kind==3) { // looming wraith. k eyes open, z reach, w flash
    vec2 q = p; float reach = uA.z;
    vec4 n = texture2D(uTex, vec2(q.x*.5, q.y*.35+T*.35));
    float low = (1.-smoothstep(-.8,.5,q.y));
    vec2 w = q + vec2((n.r-.5)*(.05+.16*low) + sin(q.y*5.+T*4.)*.03*low, 0.);
    vec2 m = vec2(abs(w.x), w.y);
    // hood, shoulders and a shroud that narrows into tatters
    float head = sdEll(w-vec2(0.,.45), vec2(.25,.29));
    float hood = talon(w, vec2(0.,.5), vec2(.02,.78), vec2(.1,.93), .2);
    float sh = sdEll(w-vec2(0.,.14), vec2(.44,.16));
    float body = taper(w, vec2(0.,.1), vec2(0.,-.95), .34, .2);
    float d = smin(smin(head,hood,.08), smin(body,sh,.14), .12);
    // tattered streamers hanging off the shroud
    for (int i=0;i<3;i++){ float fi=float(i); float x0=.12+fi*.13; float sway=sin(T*5.+fi*2.+sign(q.x))*.06;
      d = smin(d, talon(m, vec2(x0,.05), vec2(x0+.12+sway,-.4), vec2(x0+.05+fi*.08+sway*1.5,-.95+fi*.15), .11), .06); }
    // swept horns
    d = smin(d, talon(m, vec2(.14,.6), vec2(.4,.62), vec2(.42,.9), .075), .04);
    // long arms curling around the victim
    vec2 s0 = vec2(.34,.16), mid = mix(vec2(.64,.1), vec2(.7,-.08), reach), hd = mix(vec2(.7,.3), vec2(.5,-.3), reach);
    float arm = min(taper(m,s0,mid,.13,.09), taper(m,mid,hd,.09,.07));
    arm = min(arm, length(m-hd)-.1);
    float aimA = mix(1.5, 3.75, reach);
    for (int i=0;i<4;i++){ float fi=float(i)/3.; float an = aimA + mix(-.75,.75,fi)*(1.-reach*.3); vec2 dir = vec2(cos(an),sin(an)); vec2 nr = vec2(-dir.y,dir.x);
      arm = min(arm, talon(m, hd, hd+dir*.2-nr*.08, hd+dir*.32+nr*.05, .05)); }
    // ragged sleeve
    arm = smin(arm, talon(m, mid, mid+vec2(.02,-.2), mid+vec2(-.08+sin(T*6.)*.04,-.36), .08), .05);
    d = smin(d, arm, .07);
    float tat = texture2D(uTex, vec2(q.x*1.1, T*.3)).b;
    d += (tat-.45)*.16*(1.-smoothstep(-.9,-.2,q.y)) + (n.b-.5)*.03;
    d = max(d, -.97-q.y);
    float body1 = fill(d);
    float rim = 1.-fill(d+.022);
    float inner = texture2D(uTex, vec2(q.x*.9, q.y*.25+T*.5)).b;
    c = mix(uC0, uC1, aa(.66, inner)*.55*(1.-smoothstep(-.3,.3,q.y)));
    c = mix(c, uC1, (1.-smoothstep(0.,.1,-d))*.5);
    c = mix(c, uC2, rim*.9);
    // hollow eyes and a jagged grin
    vec2 e = rot(-.42)*(vec2(abs(q.x),q.y)-vec2(.115,.5));
    float eo = max(k,.01);
    float eye = max(sdEll(e, vec2(.09,.065*eo)), e.y-.035*eo-e.x*.2);
    float em = fill(eye)*step(.03,k);
    vec2 mo = q-vec2(0.,.33);
    float mw = .16*k+.001; float mx = mo.x/mw;
    float top = .08*mx*mx, bot = top-.13*max(0.,1.-mx*mx)*k;
    float zz = (1.-abs(fract(mo.x*14.)-.5)*2.)*.05;
    float mouth = max(max(mo.y-top+zz, bot+(.05-zz)*.8-mo.y), abs(mo.x)-mw);
    float mm = fill(mouth)*step(.05,k);
    float face = max(em,mm);
    c = mix(c, mix(uC3, vec3(1.), fill(eye+.02)*.6), face);
    c = mix(c, uC2, uA.w*.5*body1);
    a = body1*mix(.95,.55,(1.-smoothstep(-.95,-.3,q.y)));
    g = (uC2*rim*body1*.7 + uC2*exp(-max(d,0.)*9.)*.55*(1.-body1) + uC3*face*.9 + uC3*exp(-max(min(eye,mouth),0.)*16.)*.5*k)*I*box;
    if (uEro.x>0.) { float f = n.r*.8+.15-uEro.x*1.05; float keep = aa(0.,f); g += uC2*(1.-smoothstep(0.,.1,f))*a; a*=keep; g*=keep; }
  } else if (kind==4) { // spectral claw hand, talons pointing down. k curl, z mirror
    vec2 q = vec2(p.x*uA.z, p.y);
    vec4 n = texture2D(uTex, vec2(q.x*.6, q.y*.4-T*.9));
    float curl = k;
    float palm = sdEll(q-vec2(0.,.38), vec2(.36,.24));
    float wrist = taper(q, vec2(0.,.45), vec2(-.12,1.1), .24, .06);
    float d = smin(palm, wrist, .1);
    float cl = 1e3;
    for (int i=0;i<3;i++){
      float fi = float(i)-1.;
      vec2 a0 = vec2(fi*.24, .28-abs(fi)*-.04);
      vec2 kn = vec2(fi*.42, -.05);
      vec2 tp = vec2(fi*.36+.12*curl+.05, -.82+abs(fi)*.14+curl*.12);
      float fing = taper(q, a0, kn, .11, .085);
      d = smin(d, fing, .05);
      cl = min(cl, talon(q, kn, kn+vec2(fi*.12-.06,-.45), tp, .1));
    }
    float th = talon(q, vec2(-.3,.4), vec2(-.7,.3), vec2(-.72,-.1), .09);
    cl = min(cl, th);
    float smoke = smoothstep(.5,.95,q.y);
    d += (n.r-.2)*smoke*.45;
    float all = min(d,cl);
    float m = fill(all), cm = fill(cl);
    float rim = 1.-fill(all+.022);
    c = mix(uC0, uC1, aa(.6,n.b)*.55);
    c = mix(c, mix(uC1,uC2,(1.-smoothstep(-.8,-.1,q.y))), cm*.85);
    c = mix(c, uC3, cm*(1.-fill(cl+.018))*.8);
    c = mix(c, uC2, rim*.85);
    a = m*.95*(1.-smoothstep(.6,.95,q.y));
    g = (uC2*rim*m*.6 + uC2*cm*.25 + uC1*exp(-max(all,0.)*10.)*.6*(1.-m))*I*box*(1.-smoke);
    if (uEro.x>0.) { float f = n.r*.8+.15-uEro.x*1.05; float keep = aa(0.,f); g += uC2*(1.-smoothstep(0.,.1,f))*a; a*=keep; g*=keep; }
  } else if (kind==5) { // three rifts torn from top to bottom. k reveal, z closing, w seed
    float m = 0., rimA = 0., glowA = 0., hot = 0.;
    for (int i=0;i<3;i++){
      float fi = float(i)-1.;
      float len = .92-abs(fi)*.16;
      float t = (len - p.y)/(2.*len); // 0 top .. 1 bottom
      float rev = clamp(k*1.25-(fi+1.)*.1,0.,1.);
      float tc = clamp(t,0.,1.);
      float cx = fi*.36 + .16*sin(tc*PI) - .08 + (texture2D(uTex, vec2(tc*.8, fi*.3+uA.w)).r-.5)*.03;
      float prof = pow(max(sin(PI*tc),0.),.75)*(1.15-.4*tc);
      float w = .085*prof*(1.-uA.z)*(1.-smoothstep(rev-.15, rev, tc));
      float dx = abs(p.x-cx);
      float on = step(0.,t)*step(t,1.)*step(.002,w);
      float dd = dx-w;
      m = max(m, fill(dd)*on);
      rimA = max(rimA, fill(abs(dd)-.018*prof-.004)*on);
      hot = max(hot, fill(dx-w*.3)*on*(1.-smoothstep(0.,.5,rev-tc+uA.z)));
      glowA = max(glowA, exp(-max(dd,0.)*16.)*on*prof);
    }
    float n = texture2D(uTex, p*.8+vec2(0.,T*.5)).r;
    c = mix(uC0, uC1*.7, aa(.6,n));
    c = mix(c, uC2, rimA); c = mix(c, uC3, max(hot, rimA*.35));
    a = max(m*.96, rimA);
    g = (uC1*glowA*.9*(1.-m*.8) + uC2*rimA*.8 + uC3*hot)*I*box;
  } else if (kind==6) { // creeping pool of shadow. k growth, z seed, w tendrils
    vec4 n = texture2D(uTex, p*.5+uA.z+vec2(T*.05,0.));
    float N = max(uA.w,3.); float s = u*N + sin(r*6.-T*3.)*.12; float i = mod(floor(s),N); float f = abs(fract(s)-.5)*2.;
    float L = .6+.38*hsh(i+uA.z*7.);
    float tend = (L*k - r)*.5 - f*.22*(.4+r);
    float fld = max(.55*k - r + (n.r-.5)*.25, tend) - uEro.x*.8;
    float m = aa(0.,fld); float rim = 1.-aa(.035,fld);
    float sw = aa(.6, texture2D(uTex, vec2(u*2.+r*.8-T*.2, r*.6)).r);
    c = mix(uC0, uC1, sw*.5); c = mix(c, uC2, rim*.85);
    a = m*.88; g = (uC2*rim*.6 + uC1*sw*.2)*m*I;
  } else if (kind==7) { // dark nova. k life, z seed
    float n = texture2D(uTex, vec2(u*2.+uA.z, r*.4-k*.5)).r;
    float n2 = texture2D(uTex, vec2(u*4.+uA.z, .3+k*.2)).b;
    float R = .35+.55*(1.-(1.-k)*(1.-k));
    float outer = R*(.75+.35*n2) ;
    float inner = R*smoothstep(.1,1.,k)*.95;
    float f = min(outer-r, r-inner+(n-.5)*.2) + (n-.5)*.15;
    float m = aa(0.,f);
    float rim = 1.-aa(.05,f);
    c = mix(uC0, uC1, aa(.55,n)*.8); c = mix(c, uC2, rim); c = mix(c, uC3, (1.-aa(.015,f))*.8);
    a = m*.95*(1.-smoothstep(.7,1.,k));
    g = (uC2*rim*.8 + uC1*.3)*a*I;
  } else { // gloom closing in around the view. z density
    float n = texture2D(uTex, vec2(u*2., r*.3-T*.15)).r;
    float v = smoothstep(.45,1.35,length(p*vec2(1.,1.1))+(n-.5)*.35);
    c = mix(uC1, uC0, smoothstep(.2,.8,v)); a = v*uA.z;
  }
` + END;
defMat('frost-gcard', VS, GHOST);

export const icard = (S, kind, o = {}) => spawn(S, 'frost-icard', null, { pal: FP.ice, ...o, a: [kind, o.k || 0, o.z || 0, o.w || 0] });
export const gcard = (S, kind, o = {}) => spawn(S, 'frost-gcard', null, { pal: FP.ghost, ...o, a: [kind, o.k || 0, o.z || 0, o.w || 0] });
const at = (p) => (typeof p === 'function' ? p() : p);
const soft = (o) => [0, 0, 0, o.face === 'ground' || o.depthTest === false ? 0 : o.soft ?? 0];

// Great snowflake that grows in, turns and fades.
export function snowflake(S, p, r, life, o = {}) {
  const roll = o.roll ?? rand(0, 1);
  return icard(S, IC.flake, { order: 16, glow: 0.8, ...o, life, c: soft(o), fn: (f, k) => {
    place(S, f.mesh, at(p), o.face, roll + f.t * (o.spin ?? 0.8));
    f.mesh.scale.setScalar(Math.max(0.01, r * (0.6 + 0.4 * ease.back(seg(k, 0, 0.35))) * (1 + (o.grow || 0) * k)));
    f.A.y = ease.out(seg(k, 0, o.inn ?? 0.3)); f.op = (o.op ?? 1) * (1 - seg(k, o.out ?? 0.65, 1));
  } });
}
// Rime on the ground.
export function rime(S, p, r, life = 3, o = {}) {
  const roll = rand(0, TAU);
  return icard(S, IC.frost, { order: 2, glow: 0.6, ...o, life, z: rand(0, 5), w: o.snow || 0, fn: (f, k) => {
    if (f.t === 0) { place(S, f.mesh, p, 'ground', roll); f.mesh.position.y = 0.08 + rand(0, 0.015); f.mesh.scale.setScalar(r * 1.15); }
    f.A.y = ease.out(seg(f.t, 0, o.grow || 0.4)); f.ero = seg(k, 0.65, 1); f.op = (o.op ?? 1) * (1 - seg(k, 0.85, 1));
  } });
}
export function rimeTrail(S, a, b, w, life = 2.5, o = {}) {
  const d = V(b.x - a.x, 0, b.z - a.z), L = Math.max(0.2, d.length()), mid = a.clone().lerp(b, 0.5);
  return icard(S, IC.streak, { order: 2, glow: 0.6, ...o, life, z: L / (w * 2), w: rand(0, 5), fn: (f, k) => {
    if (f.t === 0) { place(S, f.mesh, mid, 'ground', Math.atan2(-d.x, -d.z)); f.mesh.position.y = 0.085; f.mesh.scale.set(w, L / 2, 1); }
    f.A.y = seg(f.t, 0, o.grow || 0.3); f.ero = seg(k, 0.6, 1);
  } });
}
export function iceBurst(S, p, r, o = {}) {
  const roll = rand(0, TAU);
  return icard(S, IC.burst, { life: 0.35, order: 28, depthTest: false, glow: 0.8, ...o, z: o.n || 12, w: rand(0, 40), fn: (f, k) => {
    place(S, f.mesh, p, 'cam', roll); f.mesh.scale.setScalar(r * (0.55 + 0.55 * ease.out(Math.min(1, k * 1.6)))); f.A.y = k; f.op = 1 - seg(k, 0.7, 1);
  } });
}
export function prismRing(S, p, r, o = {}) {
  return icard(S, IC.prism, { life: 0.5, order: 16, glow: 0.9, ...o, z: o.hue ?? rand(), c: soft({ soft: 0.5, ...o }), fn: (f, k) => {
    place(S, f.mesh, at(p), o.face); f.mesh.scale.setScalar(Math.max(0.01, (r / 0.72) * lerp(o.r0 ?? 0.2, 1, ease.out(k))));
    f.A.y = k; f.op = (o.op ?? 1) * Math.min(1, k * 10) * (1 - seg(k, 0.5, 1));
  } });
}
export function frostGate(S, p, r, life, o = {}) {
  return icard(S, IC.gate, { order: 3, glow: 0.8, ...o, life, z: o.spin ?? 1.2, fn: (f, k) => {
    place(S, f.mesh, at(p), o.face || 'ground'); f.mesh.scale.setScalar(r * (0.75 + 0.25 * ease.out(seg(k, 0, 0.3))));
    f.A.y = ease.out(seg(k, 0, 0.35)); f.op = (o.op ?? 1) * (1 - seg(k, 0.7, 1));
  } });
}
export function shadowPool(S, p, r, life, o = {}) {
  const roll = rand(0, TAU);
  return gcard(S, GC.pool, { order: 2, glow: 0.8, ...o, life, z: rand(0, 5), w: o.n || 9, fn: (f, k) => {
    place(S, f.mesh, at(p), 'ground', roll); f.mesh.scale.setScalar(r);
    f.A.y = ease.out(seg(f.t, 0, o.grow || 0.4)); f.ero = seg(k, o.out ?? 0.7, 1);
  } });
}
export function nova(S, p, r, o = {}) {
  const roll = rand(0, TAU);
  return gcard(S, GC.nova, { life: 0.55, order: 24, depthTest: false, glow: 1, ...o, z: rand(0, 5), fn: (f, k) => {
    place(S, f.mesh, p, 'cam', roll); f.mesh.scale.setScalar(r); f.A.y = k;
  } });
}

// Card covering the whole view.
const fadeIO = (life, o, inn, out) => (f) => { f.op = seg(f.t, 0, o.inn || inn) * (1 - seg(f.t, life - (o.out || out), life)); };
export const whiteout = (S, life, o = {}) => icard(S, IC.whiteout, { pal: FP.frost, order: 32, depthTest: false, glow: 0.6, ...o, life, z: o.dir || 1, w: o.density ?? 0.5, c: [0, 0, 1, 0], fn: fadeIO(life, o, 0.4, 0.5) });
export const gloom = (S, life, o = {}) => gcard(S, GC.gloom, { pal: FP.shade, order: 32, depthTest: false, ...o, life, z: o.density ?? 0.7, c: [0, 0, 1, 0], fn: fadeIO(life, o, 0.3, 0.4) });

// ---------- fist of carved ice, punching toward +x with its knuckles at x≈0.7 ----------
// uA: flash, crack, mirror, 0.
const FIST = /* glsl */`
// Block with cut corners.
float cbox(vec2 p, vec2 b, float r){ vec2 q = abs(p)-b; return max(max(q.x,q.y), (q.x+q.y+r)*.7071)-.012; }
float shard(vec2 p, vec2 a, vec2 b, float w){ vec2 d = b-a; float L = length(d); d/=L; vec2 q = vec2(dot(p-a,d)/L, dot(p-a,vec2(-d.y,d.x))); float hw = w*(q.x<.3 ? mix(.6,1.,q.x/.3) : (1.-q.x)/.7); return max(abs(q.y)-hw, -q.x*L)*.8; }
// Lay one rounded, chiselled piece over the stack. q is local to the piece, h its half height.
void piece(inout vec3 c, inout float a, float d, vec2 q, float h, float base){
  float o = fill(d-.024), m = fill(d);
  c = mix(c, uC0*.5, o); a = max(a,o);
  float y = q.y/h;
  float k = base + y*.35 - q.x*.25 + (step(0., q.x*.9-q.y*1.2)-.5)*.18;
  vec3 pc = mix(mix(uC0,uC1,.45), uC1, aa(.2,k));
  pc = mix(pc, mix(uC1,uC2,.55), aa(.5,k));
  pc = mix(pc, uC2, aa(.75,k));
  pc = mix(pc, uC2, (1.-fill(d+.018))*.6);
  pc = mix(pc, uC3, fill(sdBox(vec2(q.x+q.y*.5+.02,q.y-h*.5), vec2(h*.6,h*.09)))*.8);
  c = mix(c, pc, m);
}
void main(){
  vec2 p = vUv*2.-1.; p.x *= uA.z; float T = uEro.z, I = uEro.w;
  vec3 c = uC0; float a = 0.; float all = 1e3, d; vec2 q;
  // icicles streaming back from the wrist
  for (int i=0;i<5;i++){
    float fi = float(i)-2.; vec2 r0 = vec2(-.4, fi*.16); vec2 r1 = vec2(-.96+abs(fi)*.13+(mod(fi,2.))*.08, fi*.29);
    d = shard(p, r0, r1, .1); all = min(all,d); piece(c,a,d,p-(r0+r1)*.5,.1,.35);
  }
  q = p-vec2(-.38,-.04); d = cbox(q, vec2(.15,.36), .06); all=min(all,d); piece(c,a,d,q,.36,.3);
  q = p-vec2(.05,-.02); d = cbox(q, vec2(.4,.5), .16); all=min(all,d); piece(c,a,d,q,.5,.42);
  // four curled fingers, little finger first
  for (int i=3;i>=0;i--){
    float fi=float(i); float y=.3-fi*.235; float x=.42-abs(fi-.8)*.06;
    q = p-vec2(x,y); d = cbox(q, vec2(.27,.108), .07); all=min(all,d); piece(c,a,d,q,.112,.5);
  }
  // thumb lying over the top and hooking down across the fingers
  d = smin(sdSeg(p, vec2(-.2,.42), vec2(.16,.42))-.13, sdSeg(p, vec2(.16,.42), vec2(.34,.14))-.12, .06); all=min(all,d);
  q = p-vec2(.08,.36); piece(c,a,d,q,.2,.55);
  vec4 n = texture2D(uTex, p*.7+.3);
  float sweep = aa(0., .05-abs(fract((p.x+p.y)*.5-T*1.5)-.5));
  float cr = uA.y>0. ? aa(.95-uA.y*.15, n.g*.9+n.r*.2)*step(.45,n.r+.2*uA.y) : 0.;
  c = mix(c, uC3, clamp(sweep*.2+cr+uA.x,0.,1.));
  float box = 1.-smoothstep(.9,1.,max(abs(p.x),abs(p.y)));
  vec3 g = (uC1*exp(-max(all,0.)*9.)*.6*(1.-a) + c*a*.1 + uC3*(cr*.7+uA.x*.4+sweep*.2)*a)*I*box;
  gl_FragColor = outc(c, a*uEro.y, g*uEro.y);
}`;
defMat('frost-fist', VS, FIST);
export function fist(S, o = {}) {
  const f = spawn(S, 'frost-fist', null, { pal: FP.ice, order: 29, depthTest: false, glow: 0.9, life: 5, ...o, a: [0, 0, o.flip ? -1 : 1, 0], fn: null });
  Object.defineProperties(f, { flash: { set(v) { f.A.x = v; } }, crack: { set(v) { f.A.y = v; } } });
  f.fn = o.fn; f.fn?.(f, 0, 0); return f;
}
