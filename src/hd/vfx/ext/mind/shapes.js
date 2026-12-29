import { faceCam } from '../../kit.js';
import { seg, ease, lerp } from '../../stage.js';
import { defMat, spawn, scr } from './core.js';

const VS = /* glsl */`
void main(){ vUv=uv; vO=position; vN=vec3(0.,0.,1.); vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;

// Spectral maw. uA: openness 0..1, unused, flash.
const MAW = /* glsl */`
#define MW .8
// One curved fang hanging down from root (x0, 0). Returns distance; shade in .y.
vec2 fang(vec2 q, float x0, float w, float L, float bend){
  float t = clamp(-q.y/L, 0., 1.);
  float cx = x0 + bend*t*t;
  float hw = w*pow(1.-t, .8)*(1.+.25*sin(t*PI));
  float d = max(abs(q.x-cx)-hw, max(q.y-.06, -q.y-L));
  return vec2(d, (q.x-cx)/max(hw,.01));
}
// Jaw line: both jaws share their corners, so the mouth opens like a lens.
float archE(float x){ return max(0., 1.-(x*x)/(MW*MW)); }
float archY(float x, float h){ return h*pow(archE(x),.5); }
void jaw(vec2 q, float h, float lower, float sc, out float gum, out vec2 tooth, out float inside){
  float x = q.x; float ax = abs(x);
  float y = archY(x, h);
  float env = max(0., 1.-ax*ax/(.88*.88));
  float n = texture2D(uTex, vec2(x*.55+lower*.37, q.y*.35-uEro.z*1.1)).b;
  float n2 = texture2D(uTex, vec2(x*.7+.3+lower*.5, q.y*.5-uEro.z*.8)).r;
  float th = (.08+.14*n*n+.04*n2)*pow(env,.5)*sc;
  float slope = 1./(1.+abs(h)*ax*ax*5.);
  gum = max(max((y-.035-q.y), (q.y-(y+th)))*slope, ax-.88);
  inside = max((q.y-y)*slope, ax-MW);
  vec2 m = vec2(ax, q.y);
  tooth = vec2(1.,0.);
  for (int i=0;i<4;i++){
    float fi = float(i);
    float x0 = (lower>.5 ? .0+fi*.195 : .1+fi*.185);
    float L = lower>.5 ? (i==2 ? .28 : i==3 ? .12 : .16) : (i==2 ? .4 : i==3 ? .15 : i==1 ? .21 : .16);
    float w = (i==2) ? .105 : .088;
    float y0 = archY(x0, h)+.02;
    vec2 f = fang(vec2(m.x, m.y-y0), x0, w, L, -.12*x0-(i==2?.04:0.));
    if (f.x<tooth.x) tooth = f;
  }
}
void main(){
  vec2 p = vUv*2.-1.; float o1 = uA.x; float I = uEro.w;
  float hu = mix(.2,.58,o1), hl = mix(.15,.46,o1);
  vec2 qu = p, ql = vec2(p.x, -p.y);
  float g1, g2, i1, i2; vec2 t1, t2;
  jaw(qu, hu, 0., 1., g1, t1, i1); jaw(ql, hl, 1., .75, g2, t2, i2);
  float gum = min(g1,g2);
  float inside = max(i1,i2);
  float cav = fill(inside);
  vec2 tooth = t1.x<t2.x ? t1 : t2;
  float tm = fill(tooth.x), to = fill(tooth.x-.016);
  float gm = fill(gum);
  float rim = gm*(1.-fill(gum+.022));
  float n = texture2D(uTex, p*.7+uEro.z*.2).r;
  // the throat darkens toward the jaws and stays clear over the target
  float deep = smoothstep(0.,.4,-inside);
  vec3 c = mix(uC1*.55, uC0, deep);
  float a = cav*mix(.75,.3,deep);
  vec3 gc = mix(uC0*1.6+uC1*.2, uC1, smoothstep(.3,.7,n)*.8);
  gc = mix(gc, uC2, rim*.85);
  c = mix(c, gc, gm); a = max(a, gm*.96);
  c = mix(c, uC0, to); a = max(a, to);
  vec3 tc = mix(uC3, mix(uC2,uC3,.25), aa(.25, tooth.y));
  tc = mix(tc, uC2, gm*.4);
  c = mix(c, tc, tm);
  c = mix(c, vec3(1.), uA.z*.5*max(tm,gm));
  float edge = 1.-smoothstep(.88,1.,max(abs(p.x),abs(p.y)));
  vec3 g = (uC1*exp(-max(gum,0.)*14.)*.7*(1.-tm) + uC2*rim*.6 + uC3*tm*.12)*I*edge;
  float keep = 1.;
  if (uEro.x>0.) { float f = n*.8+.15-uEro.x*1.05; keep = aa(0.,f); g += uC2*(1.-smoothstep(0.,.1,f))*a*1.2; }
  float o = uEro.y*keep;
  gl_FragColor = outc(c, a*o, g*o);
}`;
defMat('maw', VS, MAW);

// Flame aura drawn behind a body. uA: darkness, speed.
const AURA = /* glsl */`
// Signed field of a crown of swaying flame tongues; >0 inside.
float tongues(vec2 p, float T, float seed, float sc){
  float h = (p.y+1.)*.5;
  float f = -1.;
  for (int i=0;i<5;i++){
    float fi = float(i);
    float m = (fi-2.)/2.;
    float hs = hsh(fi*7.1+seed);
    float top = (1.-abs(m)*.35)*(.8+.15*hs+.1*sin(T*6.+fi*2.3))*sc;
    float t = h/top;
    float x0 = m*.42*sc;
    float cx = x0*(1.-.3*t) + m*.1*t + sin(t*4.5-T*8.+fi*1.9)*.1*t;
    float w = .3*sc*pow(max(0.,1.-t),.6)*(.7+.3*sin(min(t*1.6,1.)*PI*.8));
    f = max(f, (w-abs(p.x-cx)) - max(t-1.,0.));
  }
  return f;
}
void main(){
  vec2 p = vUv*2.-1.; float T = uEro.z*uA.y; float I = uEro.w;
  float h = (p.y+1.)*.5;
  vec4 n = texture2D(uTex, vec2(p.x*.3, p.y*.22-T*.8));
  vec2 q = p + vec2((n.r-.5)*.2*h, 0.);
  float f = tongues(q, T, 1., 1.) + (n.b-.5)*.1*h;
  float f2 = tongues(q, T*1.2, 5., .8) - .03 + (n.r-.5)*.06;
  float base = smoothstep(0.,.14,h);
  float box = 1.-smoothstep(.9,1.,max(abs(p.x),abs(p.y)));
  float cov = aa(0.,f)*base*box;
  float rim = 1.-aa(.025,f);
  float mid = aa(0.,f2);
  float dk = uA.x;
  vec3 c = mix(mix(uC1,uC0,dk*.85), mix(uC2,uC1,dk), mid*mix(.55,.75,dk));
  c = mix(c, uC2, rim*mix(.5,.9,dk));
  float a = cov*mix(.4+.2*mid,.88,dk);
  vec3 g = (uC2*rim*.7 + uC1*(.25+.25*mid)*(1.-dk*.6))*cov*I;
  g += uC1*smoothstep(-.12,0.,f)*(1.-cov)*.35*I*base*box;
  gl_FragColor = outc(c, a*uEro.y, g*uEro.y);
}`;
defMat('aura', VS, AURA);

export function maw(S, p, s, o = {}) {
  const { open = 0.22, snap = 0.09, hold = 0.28, roll = 0, onSnap } = o;
  const life = open + snap + hold + 0.25; let fired = false;
  return spawn(S, 'maw', null, { pal: o.pal, life, order: 26, depthTest: false, glow: 1, fn: (f) => {
    const t = f.t, g = Math.max(0, ease.back(seg(t, 0, open))), c = ease.in(seg(t, open, open + snap)), since = t - open - snap;
    if (c >= 1 && !fired) { fired = true; onSnap?.(); }
    const kick = fired ? Math.exp(-since * 14) : 0;
    f.mesh.position.copy(p); faceCam(S, f.mesh, roll + Math.sin(t * 80) * 0.03 * kick);
    const sc = s * 1.35 * (0.7 + 0.3 * g);
    f.mesh.scale.set(sc * (1 + kick * 0.12), sc * (1 - kick * 0.1), 1);
    f.A.set(lerp(0.3 + 0.7 * Math.min(1.1, g) + Math.sin(t * 50) * 0.02, -0.12, c), g, kick, 0);
    f.op = Math.min(1, t / 0.08); f.ero = seg(t, life - 0.25, life);
  } });
}

// Aura standing behind a fighter. `at` is the foot point or a function returning it.
export function aura(S, at, r, h, life, o = {}) {
  return spawn(S, 'aura', null, { pal: o.pal, life, order: 6, glow: o.glow ?? 0.9, delay: o.delay, a: [o.dark ?? 1, o.speed ?? 1, 0, 0], fn: (f, k) => {
    const q = typeof at === 'function' ? at() : at, e = ease.out(seg(k, 0, 0.25));
    const H = h * 0.55 * (0.4 + 0.6 * e);
    f.mesh.position.copy(scr(S, q, 0, H * 0.95, -(o.back ?? r * 0.8))); faceCam(S, f.mesh);
    f.mesh.scale.set(r * 1.6, H, 1); f.op = (o.op ?? 1) * Math.min(1, k * 8) * (1 - seg(k, 0.7, 1));
  } });
}
