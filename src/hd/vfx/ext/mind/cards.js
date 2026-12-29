import { faceCam } from '../../kit.js';
import { V, ease, seg, rand, TAU, lerp } from '../../stage.js';
import { defMat, spawn, CARD_VS as VS } from './core.js';

// uA: kind, progress, param, param. uB, uC: extra params.
export const K = { wave: 0, arcs: 1, ripple: 2, jag: 3, rays: 4, veil: 5, streak: 6, speed: 7, crack: 8, arc: 9, halo: 10, glow: 11 };
export const E = { eye: 0, plot: 1, seal: 2, swirl: 3, lotus: 4, gate: 5, moon: 6 };

const PRE = /* glsl */`
float ringL(float r, float R, float w){ return fill(abs(r-R)-w); }
// Tapered crescent along a circle: u in 0..1 around, n segments, len 0..1 of each.
float crescent(float r, float u, float R, float w, float n, float len){
  float f = fract(u*n)/len; if (f>1.) return 1.;
  float t = pow(max(sin(PI*f),0.), .8)*mix(.45,1.,f);
  return abs(r-R) - w*t;
}
void main(){
  vec2 p = vUv*2.-1.; float r = length(p); float an = atan(p.y, p.x+1e-6); float u = an/TAU+.5;
  int kind = int(uA.x+.5); float k = uA.y; float T = uEro.z; float I = uEro.w;
  vec3 c = uC1; float a = 0.; vec3 g = vec3(0.);
  float edge = 1.-smoothstep(.84,1.,r);
  float box = 1.-smoothstep(.86,1.,max(abs(p.x),abs(p.y)));
`;
const POSTF = /* glsl */`
  float o = uEro.y;
  if (uC.w>0.) o *= smoothstep(0., uC.w, vW.y);
  gl_FragColor = outc(c, a*o, g*o);
}`;

const FX = PRE + /* glsl */`
  if (kind==0) { // pulse ring: crisp rim, soft inner wake, gentle wobble. z wobble, w lobes. uB: width, hue, jag, breakup
    float wob = sin(an*uA.w + T*10.)*uA.z;
    if (uB.z>0.) { float s = u*uA.w; wob = (abs(fract(s)-.5)*2.-.5)*uA.z*2.*(.5+hsh(mod(floor(s),uA.w))); }
    float R = .8+wob; float w = uB.x*(1.-k*.7)+.004;
    float d = R-r;
    float outer = fill(-d);
    float rim = fill(d-w)*outer;
    float core = fill(abs(d-w*.35)-w*.25)*outer;
    float wake = clamp(1.-d/(w*6.+.12),0.,1.)*outer;
    float n = texture2D(uTex, vec2(u*2., .37)).r;
    float keep = uB.w>0. ? aa(0., n+.7-k*uB.w*1.6) : 1.;
    vec3 base = uB.y>0. ? spec(uB.y+k*.25) : uC1;
    vec3 lite = uB.y>0. ? mix(base,vec3(1.),.6) : uC3;
    c = mix(base, lite, core*.85);
    a = max(rim*.92, wake*wake*.3)*keep;
    g = (base*(exp(-max(-d,0.)*18.)*.35*step(d,0.) + wake*wake*.3) + c*rim*.45)*I*keep*edge;
  } else if (kind==1) { // spinning crescent arcs. z: count, w: spin. uB: width, len, hue, seed
    float uu = fract(u + T*uA.w*.1 + uB.w);
    float d1 = crescent(r, uu, .8, uB.x*(1.-k*.5), uA.z, uB.y);
    float d2 = crescent(r, fract(uu*1.+.37-T*uA.w*.22), .66, uB.x*.55*(1.-k*.5), uA.z+1., uB.y*.8);
    float d = min(d1,d2);
    float m = fill(d), core = fill(d+uB.x*.45);
    vec3 base = uB.z>0. ? spec(uB.z+u) : uC1;
    c = mix(base, uC3, core*.8); a = m*.92;
    g = (c*m*.5 + base*exp(-max(d,0.)*16.)*.3)*I*edge;
  } else if (kind==2) { // concentric psychic ripples. z: count, w: speed (negative = inward)
    float wob = sin(an*5.+T*6.)*.025 + sin(an*3.-T*4.)*.02;
    float rr = r+wob*r;
    float s = rr*uA.z - T*uA.w;
    float f = fract(s);
    float band = fill(abs(f-.5)-.07*mix(1.,.5,r));
    float wake = smoothstep(.0,.5,f)*(1.-smoothstep(.5,.56,f));
    float mask = smoothstep(.08,.35,r)*(1.-smoothstep(.55,.95,r));
    c = mix(mix(uC1,uC2,r), uC3, band*.5);
    a = (band*.8+wake*.22)*mask;
    g = (c*band*.6+uC1*wake*.25)*mask*I;
  } else if (kind==3) { // spiky impact burst. k life, z spikes
    float n = uA.z; float s = u*n; float i = floor(s); float f = abs(fract(s)-.5)*2.;
    float L = .5+.48*hsh(i+uB.x);
    float outer = mix(L, .3, pow(f,.7));
    float inner = mix(.0, outer, k*k*.9+k*.1);
    float d = max(r-outer, inner-r);
    a = fill(d);
    float q = (r-inner)/max(outer-inner,.01);
    c = mix(uC3, uC2, aa(.35,q)); c = mix(c, uC1, aa(.7,q));
    g = c*a*I*.5;
  } else if (kind==4) { // light rays
    float m = 0.;
    for (int j=0;j<2;j++){ // two counter-turning layers of soft tapered spokes
      float fj = float(j); float n = 11.+fj*6.;
      float s = fract(u + T*(fj*2.-1.)*.025 + fj*.31)*n; float i = mod(floor(s),n)+fj*17.;
      float f = abs(fract(s)-.5)*2.; float h = hsh(i+3.1);
      float L = .55+.45*h; float w = .25+.5*hsh(i+8.3);
      m += (1.-smoothstep(w*.3,w,f))*(1.-smoothstep(L*.3,L,r))*(.55+.45*sin(T*3.+h*20.))*(.8-fj*.3);
    }
    m = min(m,1.2)*smoothstep(.05,.3,r);
    g = mix(uC2,uC1,r)*m*I*.8;
  } else if (kind==5) { // soft veil
    float n = texture2D(uTex, p*.4+vec2(T*.04,0.)).r;
    float m = (1.-smoothstep(.15,.95,r+(n-.5)*.3))*(1.-smoothstep(.85,1.,r));
    c = uC0; a = m*uA.z; g = uC1*m*m*I*.3;
  } else if (kind==6) { // anamorphic streak
    vec2 q = abs(p);
    float s = max(0.,1.-q.x); float core = fill(q.y - .1*s*s);
    float soft = s*s*exp(-q.y*5.)*box;
    c = uC3; a = core*.9; g = (uC1*soft*.9+uC3*core*.6)*I;
  } else if (kind==7) { // fine radial speed lines
    float n = 90.; float s = u*n; float i = floor(s); float f = abs(fract(s)-.5);
    float h = hsh(i+floor(T*14.)*1.7);
    float st = .5+h*.4;
    float w = clamp((r-st)*.9,0.,.22)*step(.45,hsh(i*3.1+floor(T*14.)));
    a = fill(f-w)*step(.001,w)*(1.-smoothstep(.85,1.,r))*.8;
    c = mix(uC1,uC3,h); g = c*a*I*.4;
  } else if (kind==8) { // cracking glass. k growth, z seed, w clear radius at the centre
    float N = 9.; float s = u*N + (texture2D(uTex, vec2(r*.8, .2+uA.z)).r-.5)*.5;
    float i = mod(floor(s),N); float f = fract(s);
    float d = min(f,1.-f)*r*TAU/N;
    float L = (.55+.4*hsh(i+uA.z))*k;
    float rad = fill(d-.012*(1.1-r))*step(r,L);
    float off = (hsh(i*1.7+uA.z)-.5)*.16;
    float rr = r+off+(f-.5)*.1*(hsh(i+5.)-.5)*2.;
    float cell = floor(rr*4.);
    float conc = fill(abs(fract(rr*4.)-.5)/4.-.008)*step(r,L*.85)*step(.4,hsh(i*7.+cell+uA.z));
    float m = clamp(rad+conc,0.,1.);
    float pane = step(r,L*.8)*(.05+.16*hsh(i+cell*13.))*(1.-r*.6);
    float clear = uA.w>0. ? smoothstep(uA.w*.4, uA.w*1.3, r+(hsh(i*3.+uA.z)-.5)*.1) : 1.;
    m *= mix(.25,1.,clear); pane *= clear;
    c = mix(uC2,uC3,m); a = max(m*.95,pane); g = uC1*m*I*.8;
  } else if (kind==9) { // forward sound arc, opening toward +x. z: half span, w: jag. uB.x width
    float t = an/uA.z; float env = max(0.,1.-t*t);
    float jg = uA.w>0. ? (abs(fract(t*uA.w)-.5)*2.-.5)*.16*env : 0.;
    float R = .7+jg; float w = uB.x*pow(env,.7)*(1.-k*.5);
    float d = abs(r-R)-w;
    float m = fill(d)*step(.001,env), core = fill(d+w*.5)*step(.001,env);
    float d2 = abs(r-(R-.2))-w*.45;
    float m2 = fill(d2)*step(.001,env);
    c = mix(uC1,uC3,core*.85); c = mix(c,uC2,m2*.6);
    a = max(m*.95,m2*.7);
    g = (c*a*.5 + uC1*exp(-max(d,0.)*14.)*.3*env)*I*edge;
  } else if (kind==10) { // lunar halo
    float h = exp(-max(r-.42,0.)*7.)*edge;
    float ring1 = ringL(r,.5,.004)*.6, ring2 = fill(crescent(r, fract(u+T*.02), .56, .008, 3., .6));
    float m = max(ring1,ring2);
    c = uC2; a = m*.6*k;
    g = (uC1*h*.55 + uC2*h*h*h*.5 + uC2*m*.5)*I*k;
  } else { // glow
    float s = max(0.,1.-r); g = mix(uC1,uC2,s*s)*s*s*I; c = uC1; a = s*s*uA.z;
  }
` + POSTF;

const EMBLEM = PRE + /* glsl */`
  if (kind==0) { // glaring eye. k openness, z side, w heat
    vec2 q = vec2(p.x*uA.z, p.y); // +x outer corner
    q = rot(-.3)*q;
    float o = max(k, .001);
    float x = q.x/.8; float env = max(0., 1.-x*x);
    float top = (.16+.2*smoothstep(-1.,.6,x))*pow(env,.75)*o;
    float bot = -.3*pow(env,1.2)*o*(1.-.35*x);
    float d = max(max(q.y-top, bot-q.y), abs(q.x)-.8);
    float on = step(.02,k);
    float body = fill(d)*on;
    vec2 ic = q-vec2(-.14,-.04);
    float iris = length(ic);
    vec3 ec = mix(uC3, uC2, smoothstep(.05,.4,iris));
    ec = mix(ec, uC1, smoothstep(.3,.8,iris));
    ec = mix(ec, uC1*.8, aa(.0, q.y-top+.07)*.7);
    float pupil = fill(sdEll(ic, vec2(.05+.035*(1.-uA.w),.32)));
    ec = mix(ec, uC0, pupil);
    float lid = fill(abs(q.y-top)-.035*env-.005)*step(abs(x),1.)*on;
    // swept brow
    vec2 bq = q-vec2(0.,.1+.08*o);
    float bt = clamp((bq.x+.8)/1.65,0.,1.);
    float by = mix(.08,.5,bt)+.06*sin(bt*PI);
    float brow = fill(abs(bq.y-by)-.075*sin(PI*pow(bt,.7))-.002)*step(abs(bq.x-.02),.82)*smoothstep(0.,.4,k);
    c = mix(ec, uC2, max(lid*.6,brow));
    a = max(max(body,lid),brow);
    float halo = exp(-max(d,0.)*5.)*o;
    g = (ec*body*(1.-pupil)*.5 + uC1*halo*.8 + uC1*brow*.6)*I*box;
    g += uC2*exp(-abs(ic.y)*30.)*max(0.,1.-abs(p.x))*uA.w*o*I*.8;
  } else if (kind==1) { // scheming thought cloud. k grin, z mirror
    vec2 q = vec2(p.x*uA.z, p.y);
    vec2 m = q-vec2(.04,.14);
    float d = sdEll(m, vec2(.6,.38));
    for (int i=0;i<10;i++){ float fi=float(i); float t=fi/10.*TAU+.2; vec2 o=vec2(cos(t)*.56, sin(t)*.35); float rr=.2+.06*hsh(fi*3.3)+.012*sin(T*7.+fi*2.); d = smin(d, length(m-o)-rr, .05); }
    float b1 = length(q-vec2(-.44,-.6))-.1, b2 = length(q-vec2(-.62,-.82))-.06;
    float dd = min(d, min(b1,b2));
    float body = fill(dd), outer = fill(dd-.04);
    float n = texture2D(uTex, m*.5+vec2(T*.08,0.)).r;
    vec3 inner = mix(uC0, uC1, smoothstep(-.45,.55,m.y+(n-.5)*.3)*.8);
    inner = mix(inner, uC1*1.5+uC2*.1, (1.-fill(dd+.06))*body*.7);
    // narrowed wicked eyes
    vec2 e = vec2(abs(m.x)-.25, m.y-.12);
    e = rot(-.35)*e;
    float eo = max(k,.02);
    float eye = max(sdEll(e, vec2(.16,.1*eo)), e.y-(.03+.04*eo));
    float pup = fill(sdEll(e-vec2(-.03,-.02), vec2(.025,.07)));
    vec2 s = m-vec2(.02,-.06);
    float sw = .38*k+.001;
    float sx = s.x/sw; float se = max(0.,1.-sx*sx);
    float up = -.1+.16*sx*sx+.04*sx, lo = up-.19*se*k;
    float mouth = max(max(s.y-up, lo-s.y), abs(s.x)-sw);
    float zz = abs(fract(s.x*8.)-.5)*.12;
    float teeth = fill(abs(s.y-(up+lo)*.5-zz+.03)-.012);
    float em = fill(eye)*(1.-pup*.9), mm = fill(mouth)*(1.-teeth*.8);
    float face = max(em,mm)*step(.03,k)*body;
    c = mix(uC2, inner, body);
    c = mix(c, mix(vec3(1.,.75,.3),uC3,.3), em*step(.03,k)*body);
    c = mix(c, uC3, mm*step(.03,k)*body);
    a = outer*.97;
    g = (c*face*.7 + uC2*(outer-body)*.6 + uC2*exp(-max(dd,0.)*9.)*.45)*I*box;
  } else if (kind==2) { // psychic seal. k reveal, z spin, w points
    float R1 = T*uA.z; float n = max(uA.w,3.);
    float m = ringL(r,.9,.014)+ringL(r,.85,.006)+ringL(r,.6,.01)+ringL(r,.22,.01);
    float uu = fract(u+R1*.06);
    float cell = uu*20.; float ci = floor(cell);
    vec2 cp = vec2((fract(cell)-.5)*TAU*.725/20., r-.725);
    float h = hsh(ci);
    float rune = h<.3 ? abs(length(cp)-.04)-.011 : h<.6 ? (abs(cp.x)+abs(cp.y)*.7-.055) : h<.8 ? sdBox(cp, vec2(.011,.06)) : abs(sdBox(rot(.785)*cp, vec2(.035,.035)))-.01;
    m += fill(rune);
    float sec = TAU/n; float a2 = an-R1*.5; vec2 sp = rot(-floor(a2/sec+.5)*sec)*(vec2(cos(a2),sin(a2))*r);
    m += fill(abs(length(sp-vec2(.36,0.))-.22)-.009);
    m += fill(length(sp-vec2(.6,0.))-.035);
    float a3 = an+R1*.3; vec2 op = rot(-floor(a3/(TAU/4.)+.5)*(TAU/4.))*(vec2(cos(a3),sin(a3))*r);
    m += fill(abs(op.x-.9)*.7+abs(op.y)-.06);
    m = clamp(m,0.,1.);
    float rev = aa(r, k*1.15);
    float wash = (1.-smoothstep(.3,.92,r))*.2;
    c = mix(uC1, uC2, m*.8); a = max(m*.85, wash)*rev;
    g = (uC1*m*.9 + uC1*exp(-abs(r-.9)*16.)*.35*(1.-smoothstep(.93,1.,r)))*rev*I;
  } else if (kind==3) { // hypnotic spiral. z arms, w spin
    float s = r*2.4 - (an/TAU)*uA.z + T*uA.w;
    float f = fract(s);
    float w = .24*(1.-smoothstep(.45,.85,r));
    float band = fill(abs(f-.5)-w), core = fill(abs(f-.5)-w*.4);
    float mask = smoothstep(.0,.12,r)*step(.01,w);
    float disc = fill(r-.78), rim = fill(abs(r-.78)-.035);
    c = mix(uC0, mix(uC1, uC3, core*.8), band*mask); c = mix(c, uC2, rim);
    a = max(max(disc*.7, rim*.95), band*mask*.97); g = (c*band*mask*.5 + uC1*(rim*.6+exp(-max(r-.78,0.)*12.)*.5*edge))*I;
  } else if (kind==4) { // lotus seal
    float R1 = T*.4;
    float m = ringL(r,.92,.012)+ringL(r,.28,.01);
    float fillA = 0.;
    for (int j=0;j<2;j++){
      float fj=float(j); float sec=TAU/8.; float a2=an+R1*(fj*2.-1.)+fj*sec*.5;
      vec2 sp = rot(-floor(a2/sec+.5)*sec)*(vec2(cos(a2),sin(a2))*r);
      float len = .88-fj*.26;
      float t = clamp((sp.x-.28)/(len-.28),0.,1.);
      float w = (len-.28)*.36*sin(PI*pow(t,.8));
      float pd = max(abs(sp.y)-w, max(.28-sp.x, sp.x-len));
      m += fill(abs(pd)-.009)*step(.28,sp.x);
      fillA = max(fillA, fill(pd)*(.12+.15*t));
    }
    m = clamp(m,0.,1.);
    float rev = aa(r,k*1.15);
    c = mix(uC1,uC3,m*.6); a = max(fillA,m*.85)*rev; g = uC1*(m*.9+fillA*.6)*rev*I;
  } else if (kind==5) { // prismatic gate. z hue
    float m = ringL(r,.84,.025)+fill(crescent(r, fract(u+T*.3), .72, .03, 4., .7));
    float sec=TAU/6.; float a2=an-T*1.5; vec2 sp=rot(-floor(a2/sec+.5)*sec)*(vec2(cos(a2),sin(a2))*r);
    m += fill((abs(sp.x-.84)+abs(sp.y))-.08);
    m = clamp(m,0.,1.);
    vec3 base = spec(uA.z+u);
    c = mix(base, vec3(1.), .3); a = m*.92; g = (base*m*.9 + base*exp(-abs(r-.84)*12.)*.4*edge)*I;
  } else { // great crescent moon. k reveal
    vec2 q = rot(.5)*p;
    float d = max(length(q)-.7, -(length(q-vec2(.3,.08))-.6));
    float m = fill(d);
    float n = texture2D(uTex, q*.6).r;
    float sh = smoothstep(-.25,0.,d);
    c = mix(uC3, uC2, aa(.58,n)*.6);
    c = mix(c, uC2, (1.-smoothstep(0.,.12,length(q-vec2(.3,.08))-.6))*.8);
    c = mix(c, vec3(1.), sh*.5);
    a = m*k; g = (c*m*.45 + uC1*exp(-max(d,0.)*8.)*.8)*I*k*edge;
  }
` + POSTF;
defMat('fx', VS, FX);
defMat('emblem', VS, EMBLEM);

export const card = (S, kind, o = {}) => spawn(S, 'fx', null, { ...o, a: [kind, o.k || 0, o.z || 0, o.w || 0] });
export const emblem = (S, kind, o = {}) => spawn(S, 'emblem', null, { ...o, a: [kind, o.k || 0, o.z || 0, o.w || 0] });

const _t = V();
export function place(S, m, p, face, roll = 0) {
  m.position.copy(p);
  if (!face || face === 'cam') faceCam(S, m, roll);
  else if (face === 'ground') { m.position.y = 0.1; m.rotation.set(-Math.PI / 2, 0, roll); }
  else { m.lookAt(_t.copy(p).add(face)); if (roll) m.rotateZ(roll); }
  return m;
}
const at = (p) => (typeof p === 'function' ? p() : p);
const soft = (o) => [0, 0, 0, o.face === 'ground' || o.depthTest === false ? 0 : o.soft ?? 0.6];

// Expanding (or, with r0 > 1, contracting) pulse ring.
export function wave(S, p, r, o = {}) {
  const { life = 0.5, r0 = 0.2, w = 0.04, wob = 0, lobes = 6, hue = 0, jag = 0, brk = 0.6 } = o;
  return card(S, K.wave, { order: 16, ...o, life, z: wob, w: lobes, b: [w, hue, jag, r0 > 1 ? 0 : brk], c: soft(o), fn: (f, k) => {
    place(S, f.mesh, at(p), o.face);
    f.mesh.scale.setScalar(Math.max(0.01, (r / 0.8) * lerp(r0, 1, (o.ease || ease.out)(k))));
    f.A.y = k; f.op = (o.op ?? 1) * Math.min(1, k * 10) * (1 - seg(k, 0.5, 1));
  } });
}
export function arcs(S, p, r, o = {}) {
  const { life = 0.6, r0 = 0.4, w = 0.05, n = 3, spin = 3, len = 0.7, hue = 0 } = o;
  return card(S, K.arcs, { order: 16, ...o, life, z: n, w: spin, b: [w, len, hue, rand()], c: soft(o), fn: (f, k) => {
    place(S, f.mesh, at(p), o.face);
    f.mesh.scale.setScalar(Math.max(0.01, (r / 0.8) * lerp(r0, 1, (o.ease || ease.out)(k))));
    f.A.y = k; f.op = (o.op ?? 1) * Math.min(1, k * 8) * (1 - seg(k, 0.55, 1));
  } });
}
export function ripples(S, p, r, life, o = {}) {
  return card(S, K.ripple, { order: 15, ...o, life, z: o.n || 4, w: o.speed ?? 2.5, c: soft(o), fn: (f, k) => {
    place(S, f.mesh, at(p), o.face); f.mesh.scale.setScalar(r * (0.6 + 0.4 * ease.out(seg(k, 0, 0.3))));
    f.op = (o.op ?? 1) * Math.min(1, k * 6) * (1 - seg(k, 0.65, 1));
  } });
}
export function seal(S, p, r, life, o = {}) {
  return emblem(S, o.kind ?? E.seal, { order: 3, ...o, life, z: o.spin ?? 2, w: o.n || 6, fn: (f, k) => {
    place(S, f.mesh, at(p), o.face || 'ground');
    f.mesh.scale.setScalar(r * (0.8 + 0.2 * ease.out(seg(k, 0, 0.3))));
    f.A.y = ease.out(seg(k, 0, 0.35)); f.op = (o.op ?? 1) * (1 - seg(k, 0.7, 1));
  } });
}
export function burst(S, p, r, o = {}) {
  const roll = rand(0, TAU);
  return card(S, K.jag, { life: 0.32, order: 28, depthTest: false, ...o, z: o.n || 14, b: [rand(0, 50), 0, 0, 0], fn: (f, k) => {
    place(S, f.mesh, p, 'cam', roll); f.mesh.scale.setScalar(r * (0.6 + 0.5 * ease.out(k))); f.A.y = k; f.op = 1 - seg(k, 0.6, 1);
  } });
}
export function glintLine(S, p, r, o = {}) {
  return card(S, K.streak, { life: 0.35, order: 31, depthTest: false, glow: 1.1, ...o, fn: (f, k) => {
    place(S, f.mesh, p, 'cam', o.roll || 0); const s = Math.sin(Math.PI * Math.min(1, 0.1 + k * 0.9));
    f.mesh.scale.set(r * (0.4 + 0.6 * s), r * (o.h || 0.2) * s + 0.001, 1);
  } });
}
export function veil(S, p, r, life, o = {}) {
  return card(S, K.veil, { order: 4, glow: 0, ...o, life, z: o.alpha ?? 0.6, c: soft(o), fn: (f, k) => {
    place(S, f.mesh, at(p), o.face); f.mesh.scale.setScalar(r);
    f.op = Math.min(1, f.t / (o.inn || 0.25)) * (1 - seg(k, o.out || 0.7, 1));
  } });
}
export function glow(S, p, r, life, o = {}) {
  return card(S, K.glow, { order: 8, glow: 0.6, ...o, life, z: o.alpha || 0, c: soft(o), fn: (f, k) => {
    place(S, f.mesh, at(p), o.face); f.mesh.scale.setScalar(typeof r === 'function' ? r() : r);
    f.op = Math.min(1, f.t / (o.inn || 0.1)) * (1 - seg(k, o.out ?? 0.3, 1));
  } });
}
export function rays(S, p, r, life, o = {}) {
  return card(S, K.rays, { order: 8, glow: 0.7, ...o, life, c: soft(o), fn: (f, k) => {
    place(S, f.mesh, at(p), 'cam'); f.mesh.scale.setScalar(r * (0.7 + 0.3 * ease.out(k)));
    f.op = Math.min(1, k * 5) * (1 - seg(k, 0.5, 1));
  } });
}
export function crackGlass(S, p, r, o = {}) {
  return card(S, K.crack, { life: 0.6, order: 27, depthTest: false, ...o, z: rand(0, 9), w: o.clear || 0, fn: (f, k) => {
    place(S, f.mesh, p, o.face); f.mesh.scale.setScalar(r); f.A.y = ease.out(seg(k, 0, 0.25)); f.op = 1 - seg(k, 0.5, 1);
  } });
}
