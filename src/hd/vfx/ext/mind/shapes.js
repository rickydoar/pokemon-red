import { faceCam } from '../../kit.js';
import { V, seg, ease, lerp } from '../../stage.js';
import { defMat, spawn, CARD_VS as VS, scr, camBack } from './core.js';

// Spectral maw. uA: openness 0..1, unused, flash.
const MAW = /* glsl */`
#define MW .7
#define GW .8
// One curved fang hanging down from root (x0, 0). Returns distance and the side for shading.
vec2 fang(vec2 q, float x0, float w, float L, float bend){
  float t = clamp(-q.y/L, 0., 1.);
  float cx = x0 + bend*t*t;
  float hw = w*pow(1.-t, .8)*(1.+.25*sin(t*PI));
  float d = max((abs(q.x-cx)-hw)*.85, max(q.y-.2, -q.y-L));
  return vec2(d, (q.x-cx)/max(hw,.012));
}
// Jaw line: both jaws share their corners, so the mouth opens like a lens.
float archY(float x, float h, float W){ return h*pow(max(0., 1.-(x*x)/(W*W)), .62); }
// Approximate signed distance above an arch.
float archD(vec2 q, float h, float W){
  float x = clamp(q.x, -W*.985, W*.985);
  float e = 1.-(x*x)/(W*W);
  float y = h*pow(e,.62);
  float s = h*.62*pow(e,-.38)*(-2.*x)/(W*W);
  float d = (q.y-y)/sqrt(1.+s*s);
  float over = abs(q.x)-W*.985;
  return over>0. ? length(vec2(over, max(q.y-y,0.))) : d;
}
// Shadow jaw: a thick crescent trailing swept licks of flame.
float gumD(vec2 q, float h, float lower, float sc){
  float ax = abs(q.x);
  float lift = max(q.y-archY(q.x,h,MW),0.);
  float u = ax*3.6 - min(lift,.3)*2.2*smoothstep(0.,.25,ax) + lower*.5 + .1*(1.-lower);
  float tri = 1.-abs(fract(u)-.5)*2.;
  float lick = pow(tri,1.7)*(.8+.2*sin(uEro.z*15.+floor(u)*2.4+sign(q.x)));
  float th = (.1+.18*lick*(1.-smoothstep(.4,.78,ax)))*sc;
  float outer = archD(q, h+th, GW);
  return max(max(-archD(q, h, MW)-.035, outer), -q.y-.03);
}
vec2 teethD(vec2 q, float h, float gap, float lower, float o){
  vec2 m = vec2(abs(q.x), q.y), tooth = vec2(1.,0.);
  for (int i=0;i<4;i++){
    float fi = float(i);
    // upper and lower rows are offset by half a pitch so they mesh when shut
    float x0 = (lower>.5 ? fi : fi+.5)*.165;
    bool big = lower<.5 && i==2, mid = lower>.5 && i==2;
    float L = lower>.5 ? (i==2 ? .27 : i==3 ? .15 : .18) : (i==2 ? .42 : i==3 ? .16 : i==1 ? .24 : .2);
    float w = big ? .1 : mid ? .09 : i==3 ? .072 : .085;
    float y0 = archY(x0, h, MW);
    float g = archY(x0, gap, MW);
    // shut: ordinary teeth reach most of the way across, the great fangs bite past the other jaw
    float shut = big ? g+.17 : mid ? g*.92 : g*.8;
    L = max(.03, mix(shut, L, o));
    vec2 f = fang(vec2(m.x, m.y-y0), x0, w, L, -(.015+.07*x0)*(big?1.5:.5)*(.3+.7*o));
    if (f.x<tooth.x) tooth = f;
  }
  tooth.x = max(tooth.x, archD(q,h,MW)-.03); // roots stay buried in the gum
  return tooth;
}
vec3 toothC(vec2 t, float root){
  vec3 tc = mix(uC3, mix(uC2,uC3,.35), aa(.25, t.y));
  return mix(tc, uC2, root*.4);
}
void main(){
  vec2 p0 = vUv*2.-1., p = p0; float o1 = uA.x; float I = uEro.w; float oc = clamp(o1,0.,1.);
  float hu = mix(.2,.48,o1), hl = mix(.13,.36,o1);
  // a snarl: the corners hook upward as the jaws shut
  float sx = clamp(p.x/MW,-1.2,1.2);
  p.y -= (1.-oc)*(.09*sx*sx-.04);
  vec2 qu = p, ql = vec2(p.x, -p.y);
  float g1 = gumD(qu, hu, 0., 1.), g2 = gumD(ql, hl, 1., .65);
  vec2 t1 = teethD(qu, hu, hu+hl, 0., oc), t2 = teethD(ql, hl, hu+hl, 1., oc);
  float du = archD(qu,hu,MW), dl = archD(ql,hl,MW);
  float inside = max(max(du,dl), abs(p.x)-MW);
  float cav = fill(inside);
  float n = texture2D(uTex, p*.7+uEro.z*.2).r;
  // the throat darkens toward the jaws and stays clear over the target
  float deep = smoothstep(0.,.3,-inside);
  vec3 c = mix(uC1*.6, uC0, deep);
  float a = cav*mix(mix(.95,.85,oc),.3,deep);
  float n2 = texture2D(uTex, vec2(p.x*.6, p.y*.4-uEro.z*.8)).r;
  vec3 gc = mix(uC0*1.3+uC1*.1, uC1, aa(.55, n2)*.5);
  gc = mix(gc, uC1*.8, (1.-smoothstep(.02,.07,p.y>0.?du:dl))*.6);
  float gm2 = fill(g2), gm1 = fill(g1);
  // no seam where the jaws meet at the corners
  float rimU = 1.-fill(min(g1,g2)+.02); // one outline around both jaws
  float rim2 = gm2*rimU, rim1 = gm1*rimU;
  // lower teeth, lower gum, upper teeth, upper gum
  float o2 = fill(t2.x-.013), m2 = fill(t2.x);
  c = mix(c, uC0, o2); a = max(a, o2);
  c = mix(c, toothC(t2, 1.-smoothstep(0.,.1,-dl))*mix(vec3(1.),uC2,.4), m2);
  c = mix(c, mix(gc, uC2, rim2*.85), gm2); a = max(a, gm2*.97);
  float o1m = fill(t1.x-.013), m1 = fill(t1.x);
  c = mix(c, uC0, o1m); a = max(a, o1m);
  c = mix(c, toothC(t1, 1.-smoothstep(0.,.12,-du)), m1);
  c = mix(c, mix(gc, uC2, rim1*.85), gm1); a = max(a, gm1*.97);
  float tm = max(m1*(1.-gm1), m2*(1.-gm2)*(1.-o1m));
  float rim = max(rim1, rim2*(1.-o1m));
  c = mix(c, vec3(1.), uA.z*.35*max(tm,max(gm1,gm2)));
  float edge = 1.-smoothstep(.8,1.,max(abs(p0.x),abs(p0.y)));
  float halo = exp(-max(sdEll(p, vec2(GW, (p.y>0. ? hu+.1 : hl+.07))),0.)*11.);
  vec3 g = (uC1*halo*.8*(1.-tm)*(1.-cav*.7) + uC2*rim*.6 + uC3*tm*.1)*I*edge;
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
    const sc = s * 1.25 * (0.7 + 0.3 * g);
    f.mesh.scale.set(sc * (1 + kick * 0.12), sc * (1 - kick * 0.1), 1);
    f.A.set(lerp(0.3 + 0.7 * Math.min(1.1, g) + Math.sin(t * 50) * 0.02, -0.06, c), 0, kick, 0);
    f.op = Math.min(1, t / 0.08); f.ero = seg(t, life - 0.25, life);
  } });
}

const _away = V(), _cb = V();
// Aura standing behind a fighter. `at` is the foot point or a function returning it.
// o.clear(dir) gives the depth needed to stay behind the whole body. The card is moved there without
// changing its place on screen, and tests depth just behind the body so the floor never cuts it.
export function aura(S, at, r, h, life, o = {}) {
  return spawn(S, 'aura', null, { pal: o.pal, life, order: 6, glow: o.glow ?? 0.9, delay: o.delay, a: [o.dark ?? 1, o.speed ?? 1, 0, 0], fn: (f, k) => {
    const q = typeof at === 'function' ? at() : at, e = ease.out(seg(k, 0, 0.25));
    const H = h * 0.55 * (0.4 + 0.6 * e), b0 = o.back ?? r * 0.8;
    f.mesh.position.copy(scr(S, q, 0, H * 0.95, -b0)); faceCam(S, f.mesh);
    let g = 1;
    if (o.clear) {
      _away.subVectors(f.mesh.position, S.cam.position); const d = Math.max(0.5, _away.length()); _away.divideScalar(d);
      const more = Math.max(0, o.clear(_away) - b0);
      g = (d + more) / d; f.mesh.position.addScaledVector(_away, more);
      f.pull = (d + more) * Math.max(0.5, -_away.dot(camBack(S, _cb)));
    }
    f.mesh.scale.set(r * 1.6 * g, H * g, 1); f.op = (o.op ?? 1) * Math.min(1, k * 8) * (1 - seg(k, 0.7, 1));
  } });
}
