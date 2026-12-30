import { GEO } from '../../../geo.js';
import { V, seg, ease, rand } from '../../../stage.js';
import { faceCam } from '../../../kit.js';
import { defMat, spawn, CARD_VS } from '../../mind/core.js';

// Custom-shaded pieces for the storm pack. They live in the shared material pool under their own names.

// ---------- flat cards ----------
// uA: kind, progress, param, param. uB: extra params.
export const SK = { dai: 0, sun: 1, skull: 2, buzz: 3, wing: 4, cyclone: 5, blade: 6, rainbow: 7, vent: 8 };

const CARD_FS = /* glsl */`
// Tapered stroke from a to b with half widths wa..wb. Positive inside.
float limb(vec2 p, vec2 a, vec2 b, float wa, float wb){
  vec2 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);
  return mix(wa,wb,h)-length(pa-ba*h);
}
float smax(float a, float b, float k){ return -smin(-a,-b,k); }
// The five-armed blaze of Fire Blast.
float dai(vec2 p, float g){
  vec2 o = vec2(0.,.12);
  float f = limb(p, o, o+vec2(0.,.62)*g, .12, .075);
  f = smax(f, limb(p, o, o+vec2(-.78,.02)*g, .1, .07), .04);
  f = smax(f, limb(p, o, o+vec2(.78,.02)*g, .1, .07), .04);
  for (int i=0;i<2;i++){
    float s = i==0 ? -1. : 1.;
    vec2 m = o+vec2(s*.16,-.42)*g;
    f = smax(f, limb(p, o, m, .12, .1), .04);
    f = smax(f, limb(p, m, o+vec2(s*.62,-.8)*g, .1, .085), .04);
  }
  return f;
}
float bone(vec2 p, vec2 a, vec2 b){
  vec2 d = normalize(b-a), n = vec2(-d.y,d.x)*.07;
  float s = sdSeg(p,a,b)-.055;
  s = min(s, min(length(p-a-n), length(p-a+n))-.075);
  return min(s, min(length(p-b-n), length(p-b+n))-.075);
}
void main(){
  vec2 p = vUv*2.-1.; float r = length(p); float an = atan(p.y, p.x+1e-6); float u = an/TAU+.5;
  int kind = int(uA.x+.5); float k = uA.y; float T = uEro.z; float I = uEro.w; float ero = uEro.x;
  vec3 c = uC1; float a = 0.; vec3 g = vec3(0.);
  float edge = 1.-smoothstep(.82,1.,r);
  float box = 1.-smoothstep(.88,1.,max(abs(p.x),abs(p.y)));
  if (kind==0) { // Fire Blast blaze. k: growth
    vec4 n = texture2D(uTex, p*vec2(.9,.7)+vec2(uB.x, -T*1.3));
    vec4 m = texture2D(uTex, p*vec2(1.6,1.2)+vec2(uB.x+.4, -T*2.1));
    vec2 q = p + (n.rg-.5)*.07;
    float f = dai(q, max(k,.05));
    // tongues lick upward off every stroke
    float lick = dai(q-vec2((m.r-.5)*.1, .03+.12*n.b), max(k,.05));
    float F = max(f, lick-.02) + (n.r-.5)*.09 + (m.b-.5)*.06 - ero*.3;
    a = aa(0.,F)*box;
    float heat = f*8.5 + (m.r-.5)*.6 + .1 - ero*.8;
    c = mix(uC0, uC1, aa(.05,heat)); c = mix(c, uC2, aa(.38,heat));
    float core = aa(.72,heat); c = mix(c, uC3, core);
    g = (c*a*(.15+.5*smoothstep(.3,1.,heat)) + uC1*exp(-max(-F,0.)*14.)*.45*(1.-ero))*I*box;
  } else if (kind==1) { // sun: white disc in a crown of flame-like rays. k: charge
    float R0 = .3;
    float s = u*12.+T*.25; float i = mod(floor(s),12.); float fr = abs(fract(s)-.5)*2.;
    float L = .55+.25*mod(i,2.)*(.6+.4*k)+.05*sin(T*9.+i);
    float ray = (1.-(r-R0)/(L-R0)) - fr*1.5;
    float s2 = u*18.-T*.35; float fr2 = abs(fract(s2)-.5)*2.;
    float ray2 = (1.-(r-R0)/.3) - fr2*1.1;
    float n = texture2D(uTex, vec2(u*3., r*.8-T*.8)).r;
    float cor = R0+.07+(n-.5)*.14-r;
    float disc = R0-r;
    float F = max(max(ray,ray2)*.25, cor);
    a = aa(0.,max(F,disc));
    c = mix(uC0,uC1,aa(.02,F)); c = mix(c,uC2,aa(.07,F));
    float d = aa(0.,disc);
    float sw = texture2D(uTex, rot(T*1.5)*p*1.2).r;
    c = mix(c, mix(uC2,uC3,aa(.03,disc+(sw-.5)*.2)), d);
    float halo = exp(-max(r-R0,0.)*4.5)*edge;
    g = (uC1*halo*.7 + c*a*.25 + uC3*d*.5*(.5+k))*I;
  } else if (kind==2) { // skull and crossbones. k: jaw chatter
    vec2 q = p-vec2(0.,.1);
    float bones = min(bone(p, vec2(-.62,-.66), vec2(.62,.42)), bone(p, vec2(.62,-.66), vec2(-.62,.42)));
    float skull = sdEll(q-vec2(0.,.14), vec2(.46,.42));
    skull = smin(skull, sdBox(q-vec2(0.,-.16), vec2(.3,.1))-.06, .1);
    float jaw = sdBox(q-vec2(0.,-.34-k*.06), vec2(.17,.07))-.05;
    float head = min(skull, jaw);
    vec2 e = vec2(abs(q.x)-.18, q.y-.04);
    e = rot(-.35)*e;
    float eyes = sdEll(e, vec2(.115,.1));
    float nose = sdEll(q-vec2(0.,-.13), vec2(.05,.065));
    float teeth = max(abs(fract(q.x*7.+.5)-.5)/7.-.012, abs(q.y+.3+k*.03)-.07);
    teeth = max(teeth, abs(q.x)-.17);
    float holes = min(min(eyes,nose),teeth);
    float all = min(head,bones);
    float line = fill(all-.06);
    float body = fill(head);
    float bn = fill(bones)*fill(.05-head);
    vec3 boneC = mix(uC2, uC3, aa(-.1, q.y-q.x*.4+.1));
    c = uC0*.5;
    c = mix(c, mix(uC1,uC2,.55), bn);
    c = mix(c, boneC, body);
    float h = fill(holes)*body;
    c = mix(c, uC0*.4, h);
    float glint = fill(length(vec2(abs(q.x)-.17,q.y-.04))-.035);
    c = mix(c, uC1*1.3+uC2*.4, glint);
    a = line;
    g = (uC1*exp(-max(all,0.)*7.)*.7*(1.-line) + uC1*glint*1.5 + uC1*fill(eyes)*body*.35)*I*box;
  } else if (kind==3) { // buzzing sound ring: a sawtooth rim. k life, z teeth, w half span (0 = full ring)
    float span = uA.w>0. ? max(0.,1.-pow(abs(an)/uA.w,2.)) : 1.;
    float s = u*uA.z + T*3.;
    float saw = fract(s)-.5;
    float jit = .6+.4*hsh(mod(floor(s),uA.z)+floor(T*24.));
    float R0 = .72 + saw*.09*jit*(uA.w>0.?span:1.);
    float w = (.04*(1.-k*.6)+.008)*(uA.w>0.?pow(span,.6):1.);
    float d = abs(r-R0)-w;
    float on = step(.001,span);
    float m = fill(d)*on, core = fill(d+w*.55)*on;
    float d2 = abs(r-(R0-.17))-w*.45;
    float m2 = fill(d2)*on;
    float d3 = abs(r-(R0-.29))-w*.25;
    float m3 = fill(d3)*on*step(.5,fract(u*uA.z*.5));
    c = mix(uC0, uC1, fill(d+w*.2)); c = mix(c, uC3, core*.8); c = mix(c, uC2, max(m2,m3));
    a = max(m, max(m2*.8, m3*.4))*.95;
    g = (c*a*.45 + uC1*exp(-max(d,0.)*16.)*.3*on)*I*(1.-smoothstep(.92,1.,r));
  } else if (kind==4) { // insect wing rooted at the left edge. k: shimmer
    vec2 q = vec2(p.x+.9, p.y);
    // fore wing and hind wing
    vec2 f1 = rot(-.28)*(q-vec2(.85,.12));
    float w1 = sdEll(f1, vec2(.88, .34*(1.-.25*f1.x)));
    vec2 f2 = rot(.42)*(q-vec2(.55,-.36));
    float w2 = sdEll(f2, vec2(.58,.27));
    float d = min(w1,w2);
    float m = fill(d);
    float rim = fill(abs(d+.025)-.028);
    float ang = atan(q.y,q.x+1e-4), L = length(q);
    float vein = fill(abs(fract(ang*5.+.2)-.5)/5.*L-.012)*smoothstep(.1,.4,L);
    float cell = aa(.72, texture2D(uTex, q*.55+uB.x).g)*.6;
    vec3 irid = .5+.5*cos(TAU*(L*.6+ang+T*.8+k+vec3(0.,.33,.67)));
    c = mix(uC1, irid, .3); c = mix(c, uC2, max(vein,cell*.6)); c = mix(c, uC3, rim*.8);
    a = m*max(.28+.15*L, max(rim*.95, max(vein*.8, cell*.5)));
    g = (uC1*m*.2 + uC2*(rim*.7+vein*.4) + uC1*exp(-max(d,0.)*12.)*.25*(1.-m))*I*box;
  } else if (kind==5) { // cyclone seen from above: spiral arms around a clear eye. z arms
    float arms = uA.z;
    float n = texture2D(uTex, rot(T*.6)*p*.6).r;
    float sp = an*arms + log(r+.05)*5.5 - T*5. + (n-.5)*1.6;
    float arm = sin(sp)*.5+.5;
    float thr = texture2D(uTex, vec2(sp*.25, r*.15-T*.2)).b;
    float f = arm*.9 + (thr-.5)*.6 - .45 - ero;
    float mask = smoothstep(.1,.3,r)*(1.-smoothstep(.55,.98,r+(n-.5)*.2));
    float wall = exp(-abs(r-.24)*14.);
    float cov = smoothstep(0.,.25,f)*mask;
    c = mix(uC0,uC1,smoothstep(0.,.35,f)); c = mix(c,uC2,aa(.45,f)); c = mix(c,uC3,wall*.5);
    a = max(max(cov*.85, wall*.6*mask), mask*uA.w);
    g = c*a*I*.4;
  } else if (kind==6) { // crescent of compressed air, cutting edge toward +x
    vec2 q = p-vec2(-.45,0.);
    float outer = length(q)-1.;
    float inner = length(q-vec2(-.3-ero*.2,0.))-1.08;
    float d = max(outer,-inner);
    float ang = atan(q.y,q.x+1e-4);
    float thr = texture2D(uTex, vec2(length(q)*2.2+uB.x, ang*.25-T*1.5)).b;
    float depth = clamp(-outer/.24,0.,1.);
    float f = -d + (thr-.5)*.16*depth;
    a = aa(0.,f)*box;
    c = mix(uC3,uC2,aa(.18,depth)); c = mix(c,uC1,aa(.5,depth+(thr-.5)*.4)); c = mix(c,uC0,aa(.85,depth)*.7);
    // trailing threads of wind
    float back = smoothstep(0.,.1,inner)*step(outer,0.)*smoothstep(-.1,.3,q.x);
    float tail = aa(.72,thr)*back*(1.-smoothstep(0.,.35,inner))*(1.-ero);
    c = mix(c,uC2,tail*(1.-a)); a = max(a*.95, tail*.55*box);
    g = (uC2*a*.35 + uC3*(1.-smoothstep(0.,.3,depth))*a*.5 + uC1*exp(-max(d,0.)*14.)*.35*(1.-a))*I*box;
  } else if (kind==7) { // rainbow arc. k reveal
    vec2 q = p-vec2(0.,-.55);
    float rr = length(q); float t = (rr-.62)/.3;
    float band = floor(clamp(t,0.,.999)*6.)/5.;
    vec3 col = clamp(abs(mod(band*.78*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.);
    col = mix(col*col, vec3(1.), .25);
    float ang = atan(q.x,q.y)/1.4*.5+.5;
    float m = smoothstep(0.,.12,t)*(1.-smoothstep(.88,1.,t))*smoothstep(0.,.2,ang)*(1.-smoothstep(.8,1.,ang))*(1.-smoothstep(k-.1,k,ang));
    c = col; a = m*.5; g = col*m*I*.5;
  } else { // molten vent on the ground. k growth
    vec4 n = texture2D(uTex, p*.5+uB.x);
    float R0 = .85*k;
    float s = u*9.+(n.r-.5)*1.4; float i = mod(floor(s),9.);
    float dd = abs(fract(s)-.5)*r*.7;
    float L = R0*(.6+.5*hsh(i+uB.x*10.));
    float crack = aa(0., .06*(1.-r/max(L,.01))+.005-dd)*step(r,L);
    float pit = .34*k-r+(n.r-.5)*.2;
    float pm = aa(0.,pit);
    float web = aa(.7,n.g)*(1.-smoothstep(R0*.3,R0*.8+.01,r));
    float hot = max(max(crack,pm),web*.8);
    float scorch = smoothstep(0.,.3,R0-r+(n.r-.5)*.4);
    float pulse = .8+.2*sin(T*14.+r*12.);
    c = mix(vec3(.05,.03,.03), mix(uC1,uC3,smoothstep(0.,.25,pit)), hot);
    a = max(scorch*.7, hot);
    g = (mix(uC1,uC2,pm)*hot*1.3*pulse + uC1*exp(-r*4.)*.5*k)*I*edge;
    a *= edge;
  }
  float o = uEro.y;
  gl_FragColor = outc(c, a*o, g*o);
}`;
defMat('stormCard', CARD_VS, CARD_FS);

// ---------- volumes ----------
// Every volume is a grid driven by its vertex shader.
// uA: mode, tail, head, radius. uB, uC: per-mode params.
export const SV = { fall: 0, funnel: 1, beam: 2, plume: 3, shaft: 4 };
const VOL_VS = /* glsl */`
uniform sampler2D uTex;
void main(){
  int m = int(uA.x+.5); float T = uEro.z;
  float t = mix(uA.y, uA.z, uv.y);
  vec3 p, n;
  if (m==0) { // waterfall curtain: runs along +Z over a lip, then drops. uB: half width, height, run-in, bow
    float x = uv.x*2.-1.;
    float H = uB.y, run = uB.z;
    float s = t*(run+H);
    float z, y; vec2 tg;
    if (s<run) { float q = s/run; z = -run*(1.-q); y = H; tg = vec2(1.,0.); }
    else { float q = (s-run)/H; float lip = H*.16; z = lip*(1.-exp(-q*7.)) + q*H*.06; y = H*(1.-q); tg = normalize(vec2(lip*7.*exp(-q*7.)/H+.06, -1.)); }
    float w = uB.x*(.8+.2*smoothstep(run, run+H*.5, s)+.25*smoothstep(run+H*.8,run+H,s));
    float nz = textureLod(uTex, vec2(uv.x*1.3, s*.08-T*1.2), 2.).r-.5;
    n = vec3(0., tg.x, -tg.y);
    p = vec3(x*w, y, z - x*x*uB.w) + n*nz*H*.05;
    vUv = vec2(x*w, s); vO = vec3(uv.x, uv.y, (s-run)/H);
  } else if (m==1) { // tornado funnel. uB: top radius, height, sway, flare
    float an = uv.x*6.28318;
    float rr = mix(uA.w, uB.x, pow(t, uB.w));
    rr *= 1.+.5*(1.-smoothstep(0.,.12,t));
    float nz = textureLod(uTex, vec2(uv.x*2.-T*.8, t*.8-T*.5), 2.).r-.5;
    rr *= 1.+nz*.18;
    vec2 sway = vec2(sin(t*3.2+T*3.), cos(t*2.6+T*2.4))*uB.z*sin(t*3.14159*.9);
    vec3 d = vec3(cos(an),0.,sin(an));
    p = d*rr + vec3(sway.x, t*uB.y, sway.y); n = normalize(d-vec3(0.,(uB.x-uA.w)/uB.y,0.));
    vUv = vec2(uv.x, t); vO = vec3(uv.x, uv.y, t);
  } else if (m==2) { // beam along +Z. uB: length, flare, ripple, muzzle
    float an = uv.x*6.28318; float L = t*uB.x;
    float rr = uA.w*mix(uB.w, 1., smoothstep(0.,1.6,L));
    rr *= 1.+uB.y*smoothstep(.75,1.,t);
    rr *= 1.+uB.z*sin(L*1.8-T*26.);
    rr *= .25+.75*smoothstep(0.,.03,uv.y); rr *= 1.-.5*smoothstep(.97,1.,uv.y);
    vec3 d = vec3(cos(an),sin(an),0.);
    p = d*rr+vec3(0.,0.,L); n = d;
    vUv = vec2(uv.x, L); vO = vec3(uv.x, uv.y, t);
  } else if (m==3) { // erupting plume. uB: height, spread, spin, 0
    float an = uv.x*6.28318;
    float nz = textureLod(uTex, vec2(uv.x*2., t*.7-T*1.6), 2.).r-.5;
    float rr = uA.w*(1.25-.45*smoothstep(0.,.25,t)+uB.y*t*t)*(1.+nz*.6);
    vec3 d = vec3(cos(an),0.,sin(an));
    p = d*rr+vec3(0.,t*uB.x,0.); n = d;
    vUv = vec2(uv.x, t*uB.x); vO = vec3(uv.x, uv.y, t);
  } else { // light shaft along +Z, widening toward its end. uB: length, end scale
    float an = uv.x*6.28318; vec3 d = vec3(cos(an),sin(an),0.);
    p = d*uA.w*mix(1.,uB.y,t)+vec3(0.,0.,t*uB.x); n = d;
    vUv = vec2(uv.x, t); vO = vec3(uv.x, uv.y, t);
  }
  vW = (modelMatrix*vec4(p,1.)).xyz; vN = mat3(modelMatrix)*n;
  gl_Position = project(vW);
}`;
const VOL_FS = /* glsl */`
void main(){
  int m = int(uA.x+.5); float T = uEro.z; float I = uEro.w; float ero = uEro.x;
  vec3 V = snorm(cameraPosition-vW), N = snorm(vN);
  float ndv = abs(dot(N,V));
  vec3 c = uC1; float a = 0.; vec3 g = vec3(0.);
  if (m==0) {
    float x = abs(vO.x*2.-1.); float q = vO.z;
    vec4 n = texture2D(uTex, vec2(vUv.x*.28, vUv.y*.07-T*1.5));
    vec4 n2 = texture2D(uTex, vec2(vUv.x*.55+.3, vUv.y*.13-T*2.3));
    float lanes = texture2D(uTex, vec2(vUv.x*.22, .37)).b;
    float side = 1.-x + (n.r-.5)*.35 + (lanes-.5)*.2;
    float head = uA.z>.999 ? 1. : (1.-vO.y)*8. - (1.-lanes)*1.6 - n2.b*.6;
    float tail = uA.y>0.001 ? vO.y*8. - lanes*1.2 : (vO.y*10.-.6+(n.r-.5));
    float f = min(side*4.-.15, min(head, tail)) - ero*1.6 + (n.r-.5)*ero*1.5;
    if (f<0.) discard;
    a = 1.;
    float st = n.b*.6+n2.b*.5+lanes*.25;
    float body = .42 + (lanes-.5)*.5 + (n.r-.5)*.4 - smoothstep(.1,.8,q)*.12;
    c = mix(uC0,uC1,smoothstep(.2,.35,body)); c = mix(c,uC2,smoothstep(.55,.7,body));
    float streak = aa(.78, st);
    c = mix(c, mix(uC2,uC3,.6), streak*.8);
    // foam on the lip, along the edges and in the churn at the foot
    float foamAmt = exp(-abs(q-.04)*9.)*.4 + smoothstep(.7,1.,q)*.6 + (1.-smoothstep(0.,.4,f))*.4 + uC.x;
    float fz = n2.a*.35+n.b*.4+n2.r*.35 + foamAmt*.6 - .85;
    c = mix(c, mix(uC2,uC3,.5), aa(-.07,fz)*.7);
    float foam = aa(0.,fz);
    c = mix(c, mix(mix(uC2,uC3,.6)*.92, uC3*1.05, smoothstep(.4,.6,n.r)), foam);
    a = mix(.9,1.,max(foam,streak));
    g = uC2*I*(.05+streak*.25+foam*.12);
    c = mix(c, hdFog(c,vW), .5);
  } else if (m==1) {
    float t = vO.z;
    // streaks run around the funnel and climb in a spiral
    float sp = vUv.x + t*1.5 - T*uC.y*.6;
    vec4 n = texture2D(uTex, vec2(t*2.2+vUv.x, sp));
    vec4 n2 = texture2D(uTex, vec2(t*3.-vUv.x, sp+T*.2));
    float band = sin((t*5.-vUv.x*2.+T*2.4)*6.28318 + n.r*2.5)*.5+.5;
    float f = ndv*.8 + (n.b-.5)*.7 + (band-.5)*.3 + (n2.r-.5)*.3 + .15 - ero*1.2;
    f -= (1.-smoothstep(0.,.06,t))*.3 + smoothstep(.82,1.,t)*.9;
    float cov = smoothstep(0.,.25,f);
    vec3 vn = (viewMatrix*vec4(N,0.)).xyz;
    float lit = dot(vn, normalize(vec3(-.6,.5,.6)))*.5+.5;
    float l = lit*.55 + band*.25 + (n.b-.5)*.45 + (n2.r-.5)*.25 - .08;
    c = mix(uC0,uC1,smoothstep(.2,.5,l)); c = mix(c,uC2,smoothstep(.55,.8,l));
    float thr = aa(.86, n2.b*.8+band*.25);
    c = mix(c,uC3,thr*.45);
    a = cov*uC.x*(.65+.35*smoothstep(0.,.6,f));
    a = max(a, thr*cov*.6);
    g = (uC2*thr*.2 + uC3*uC.z*(.3+n.r)*.6)*cov*I;
  } else if (m==2) {
    vec4 n = texture2D(uTex, vec2(vUv.x*2.+vUv.y*.04, vUv.y*.04-T*2.4));
    vec4 n2 = texture2D(uTex, vec2(vUv.x*3.-vUv.y*.06, vUv.y*.06-T*3.2));
    float f = ndv*1.1 + (n.b-.5)*.5 - .2 - ero;
    float cov = aa(0.,f);
    float pulse = aa(.72, fract(vUv.y*.35-T*5.+ndv*.4));
    float k = f + (n2.b-.5)*.35 + pulse*.12 + uC.x;
    c = mix(uC0,uC1,aa(.12,k)); c = mix(c,uC2,aa(.45,k));
    float core = aa(.78,k); c = mix(c,uC3,core);
    a = cov*uC.y;
    g = c*cov*I*(.15+.3*core);
  } else if (m==3) {
    float t = vO.z;
    vec4 n = texture2D(uTex, vec2(vUv.x*2.+t*uB.z, vUv.y*.1-T*1.8));
    vec4 n2 = texture2D(uTex, vec2(vUv.x*3.-t*uB.z, vUv.y*.16-T*2.6));
    float f = ndv*.9 + (n.b-.5)*.9 + (n2.r-.5)*.5 - .2 - t*.75 - ero - (1.-smoothstep(0.,.08,1.-vO.y))*.5;
    float cov = aa(0.,f);
    float k = f*1.3 + (n2.b-.5)*.5;
    c = mix(uC0,uC1,aa(.15,k)); c = mix(c,uC2,aa(.5,k));
    float core = aa(.85,k); c = mix(c,uC3,core);
    a = cov*uC.x;
    g = c*cov*I*(.2+.5*core);
  } else {
    float t = vO.z;
    float n = texture2D(uTex, vec2(vUv.x*2.+uC.y, t*.3-T*.5)).b;
    float s = ndv*ndv;
    float fade = smoothstep(0.,.35,t)*(1.-smoothstep(.8,1.,t));
    float v = s*fade*(.55+.7*n);
    c = mix(uC1,uC2,s); a = v*uC.x; g = mix(uC1,uC2,s)*v*I;
  }
  gl_FragColor = outc(c, a*uEro.y, g*uEro.y);
}`;
defMat('stormVol', VOL_VS, VOL_FS);
defMat('stormFall', VOL_VS, VOL_FS, { depthWrite: true });

// ---------- spawning ----------
const _v = V();
const at = (p) => (typeof p === 'function' ? p() : p);

/** A card. o.face: 'cam' (default), 'ground' or a direction. o.fn(f, k) may adjust it after placement. */
export function scard(S, kind, p, r, o = {}) {
  const seed = o.seed ?? rand(0, 5);
  return spawn(S, 'stormCard', null, { order: 16, ...o, a: [kind, o.k ?? 1, o.z || 0, o.w || 0], b: [seed, 0, 0, 0], fn: (f, k, dt) => {
    const m = f.mesh; m.position.copy(at(p));
    if (o.face === 'ground') { m.position.y = 0.1; m.rotation.set(-Math.PI / 2, 0, o.roll || 0); }
    else if (o.face && o.face !== 'cam') { m.lookAt(_v.copy(m.position).add(o.face)); if (o.roll) m.rotateZ(o.roll); }
    else faceCam(S, m, o.roll || 0);
    m.scale.setScalar(Math.max(0.001, typeof r === 'function' ? r() : r));
    o.fn?.(f, k, dt);
  } });
}

export function vol(S, mode, o = {}) {
  const f = spawn(S, mode === SV.fall ? 'stormFall' : 'stormVol', GEO.tube(), { order: 11, ...o, a: [mode, 0, 1, o.r ?? 0.5], fn: null });
  f.span = (a, b) => { f.mesh.position.copy(a); f.mesh.lookAt(b); f.B.x = Math.max(0.1, a.distanceTo(b)); return f; };
  f.win = (t0, t1) => { f.A.y = t0; f.A.z = Math.max(t1, t0 + 0.001); f.mesh.visible = t1 - t0 > 0.004; };
  f.fn = o.fn; f.fn?.(f, 0, 0);
  return f;
}

/** Erupting column of energy. */
export function plume(S, p, r, h, life, o = {}) {
  return vol(S, SV.plume, { pal: o.pal, r, life, glow: o.glow ?? 1, delay: o.delay, order: o.order ?? 11, b: [h, o.spread ?? 0.6, o.spin ?? 0.3, 0], c: [o.alpha ?? 0.92, 0, 0, 0], fn: (f, k) => {
    f.mesh.position.set(p.x, p.y || 0, p.z);
    f.win(0, ease.out(seg(k, 0, 0.22)));
    f.A.w = r * (1 + 0.35 * Math.exp(-k * 10)) * (1 - 0.45 * seg(k, 0.5, 1));
    f.ero = (o.ero || 0) + seg(k, 0.5, 1) * 0.9;
  } });
}

/** Soft shaft of light from a to b. */
export function shaft(S, a, b, r, life, o = {}) {
  return vol(S, SV.shaft, { pal: o.pal, r, life, glow: o.glow ?? 0.8, delay: o.delay, order: 9, b: [1, o.spread ?? 1.6, 0, 0], c: [o.alpha ?? 0.25, rand(0, 3), 0, 0], fn: (f, k) => {
    if (f.t === 0 || o.follow) f.span(at(a), at(b));
    f.op = Math.min(1, k * 4) * (1 - seg(k, 0.6, 1));
  } });
}

export function warmStorm(S) {
  scard(S, SK.sun, V(), 1); vol(S, SV.beam); vol(S, SV.fall, { b: [1, 1, 1, 0] });
}
