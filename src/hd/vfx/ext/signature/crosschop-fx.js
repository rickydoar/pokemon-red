import { V, seg, ease, rand, clamp } from '../../stage.js';
import { defMat, fx, once, grid, CARD_VS } from './mats.js';
import { defGrab, grabFx } from './extremespeed-grab.js';

// ---------- the screen splits along an X ----------
// uA: center xy, gap, slide. uB: reveal of each cut, heat, angle. uC: dark, extra cross, line width, surge.
defGrab('sig-crosschop-split', /* glsl */`
void main(){
  float asp = uGrab.z; vec2 ndc = vUv*2.-1.;
  vec2 p = (ndc-uA.xy)*vec2(asp,1.);
  float an = uB.w; vec2 d1 = vec2(cos(an), -sin(an)), d2 = vec2(-cos(an), -sin(an));
  vec2 n1 = vec2(-d1.y,d1.x), n2 = vec2(-d2.y,d2.x);
  float s1 = dot(p,n1), s2 = dot(p,n2);
  vec2 q1 = vec2(sign(s1), sign(s2));
  vec2 away = normalize(n1*q1.x+n2*q1.y+1e-5);
  float gap = uA.z;
  float e1 = abs(s1)-gap, e2 = abs(s2)-gap;
  float e = min(e1,e2);
  // each cut is drawn from its upper end
  float r1 = step(dot(p,d1), mix(-3.,3.,uB.x)), r2 = step(dot(p,d2), mix(-3.,3.,uB.y));
  float T = uEro.z, I = uEro.w;
  float along = e1<e2 ? dot(p,d1) : dot(p,d2);
  float n = texture2D(uTex, vec2(along*.6-T*2.5, e*2.+q1.x*.3)).b;
  float n2v = texture2D(uTex, vec2(p*.8+T*.3)).r;
  float rev = e1<e2 ? r1 : r2;
  float heat = uB.z;
  float w = uC.z*(.6+.8*n);
  float seam = fill(abs(e)-w*.5)*rev;
  float core = fill(abs(e)-w*.2)*rev;
  float flame = aa(0., (1.-e/(w*3.+.02)) + (n-.5)*1.4 - .6)*rev*heat;
  float inside = gap>.0005 ? fill(e) : 0.;
  vec3 hot = mix(uC1, uC2, aa(0., w*.35-abs(e))); hot = mix(hot, uC3, core);
  float depth = clamp(-e/max(gap,.001),0.,1.);
  vec3 rift = mix(uC1*.6, vec3(.012,.0,.008), smoothstep(0.,.4,depth+(n2v-.5)*.4));
  rift += uC2*aa(.78,n)*(1.-depth*.7)*.5;
  vec3 glow = uC1*exp(-max(e,0.)*18.)*.4*heat*rev*I + uC2*core*.4*I*heat;
  float extra = 0.;
  if (uC.y>0.) { float ex = min(abs(p.x),abs(p.y)); extra = fill(ex-uC.z*.5*uC.y)*step(length(p),uC.y*3.); glow += uC2*exp(-ex*20.)*.5*uC.y; }
  if (uGrab.w<.5) {
    float a = max(max(seam, flame*.7), max(inside, extra));
    gl_FragColor = outc(mix(hot, rift, inside*(1.-core)), a*uEro.y, glow*uEro.y); return;
  }
  vec2 off = away*gap + vec2(-away.y,away.x)*uA.w;
  vec2 uv = .5+(vUv-.5)*(1.-min(.12,(gap+uA.w)*.5)) - off/vec2(asp,1.)*.5;
  vec3 c = grab(uv);
  // chromatic fringe near the cut
  float fr = exp(-max(e,0.)*8.)*heat*.012;
  c.r = grab(uv+away*fr).r; c.b = grab(uv-away*fr).b;
  c = mix(c, c*mix(vec3(1.),uC0*1.6+.3,.5)*(q1.x*q1.y>0. ? .35 : .7), uC.x);
  c = mix(c, rift, inside);
  c = mix(c, mix(uC0,uC1,.5), flame*.55*(1.-inside));
  c = mix(c, hot, seam*max(heat, inside));
  c = mix(c, uC3, extra);
  gl_FragColor = vec4(mix(grab(vUv), c+glow, uEro.y), 1.);
}`);

const _v = V();
export function split(S, at, pal, o = {}) {
  const st = { gap: 0, slide: 0, r1: 0, r2: 0, heat: 1, dark: 0, extra: 0, w: 0.02, op: 1 };
  const f = grabFx(S, 'sig-crosschop-split', { pal, life: 10, order: o.order ?? 24, glow: 1, fn: (f) => {
    _v.copy(at).project(S.cam);
    f.A.set(clamp(_v.x, -0.9, 0.9), clamp(_v.y, -0.9, 0.9), st.gap, st.slide);
    f.B.set(st.r1, st.r2, st.heat, o.ang ?? 0.72); f.C.set(st.dark, st.extra, st.w, 0); f.op = st.op;
  } });
  f.st = st; return f;
}

// ---------- colossal energy blade ----------
// A crescent along local Y, tip at -Y, cutting edge at +X. uv.x across (1 = edge), uv.y along.
const bladeGeo = () => once('cc-blade', () => grid(10, 64, (u, v) => {
  // broad cleaver: square heel at +Y, swept point at -Y
  const prof = v < 0.45 ? Math.pow(v / 0.45, 0.7) : 1 - 0.25 * ((v - 0.45) / 0.55);
  const edge = 0.12 + 0.14 * Math.sin(Math.PI * Math.min(1, v * 0.8 + 0.1)) - (v < 0.45 ? 0.1 * (1 - v / 0.45) : 0), w = 0.42 * prof;
  return [edge - (1 - u) * w - 0.05, v * 2 - 1, 0];
}));
// uA: reveal, heat, seed, trail.
defMat('sig-crosschop-blade', /* glsl */`
void main(){ vUv=uv; vO=position; vN=vec3(0.,0.,1.); vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=project(vW); }`, /* glsl */`
void main(){
  float x = vUv.x, y = vUv.y, T = uEro.z, I = uEro.w;
  vec4 n = texture2D(uTex, vec2(x*.5+uA.z, y*1.6-T*3.));
  vec4 m = texture2D(uTex, vec2(x*.8+uA.z*2., y*2.4-T*4.5));
  float rev = aa(0., uA.x*1.2-(1.-y)+(n.r-.5)*.15);
  float f = x*1.2 + (n.b-.5)*.8 + .05 - uEro.x*1.8 - smoothstep(.8,1.,y)*(.6+n.b);
  float cov = aa(0.,f)*rev;
  float k = x+(m.b-.5)*.35;
  vec3 c = mix(uC0*.35, uC0, aa(.25,k)); c = mix(c, uC1, aa(.5,k)); c = mix(c, uC2, aa(.74,k)); c = mix(c, uC3, aa(.9,x+(n.r-.5)*.06));
  // veins of ki run down the dark spine
  float vein = aa(.72, m.b*.6+n.g*.6)*(1.-aa(.6,x));
  c = mix(c, uC2, vein*.8);
  float spine = 1.-aa(.06,f);
  c = mix(c, uC1, spine);
  c = mix(c, uC3, uA.y*.4);
  vec3 g = (c*.5*aa(.7,k) + uC2*vein*.4 + uC1*spine*.5 + uC2*uA.y*.6)*I;
  gl_FragColor = outc(c, cov*.97*uEro.y, g*cov*uEro.y);
}`);
// Re-pose just before drawing, so a camera cut never shows a stale orientation.
function posed(S, kind, geo, o) {
  const f = fx(S, kind, geo, o);
  if (o.fn) f.mesh.onBeforeRender = (r, scene, cam) => { f.fn(f, Math.min(1, f.t / f.life), 0); f.mesh.updateMatrixWorld(); f.mesh.modelViewMatrix.multiplyMatrices(cam.matrixWorldInverse, f.mesh.matrixWorld); };
  return f;
}

export const blade = (S, pal, fn, o = {}) => posed(S, 'sig-crosschop-blade', bladeGeo(), { pal, life: 10, order: o.order ?? 27, depthTest: false, glow: 1, a: [0, 0, rand(0, 5), 0], fn });

// ---------- the carved X, in the air or in the ground ----------
// uA: reveal 1, reveal 2, width, heat. uB: ground mode, seed, angle, extra cross.
defMat('sig-crosschop-x', CARD_VS, /* glsl */`
vec3 arm(vec2 p, vec2 d, float rev, float W, float seed){
  float t = dot(p,d), s = dot(p, vec2(-d.y,d.x));
  float n = texture2D(uTex, vec2(t*.7+seed, seed+uEro.z*.2)).r;
  float jag = texture2D(uTex, vec2(t*1.3+seed*3., s*.5-uEro.z*1.5)).b;
  float prof = pow(max(0.,1.-t*t), .7);
  float w = W*prof*(.75+.5*n);
  float on = step(t, mix(-1.,1.05,rev))*step(abs(t),1.);
  float e = abs(s)-w;
  float lick = (1.-abs(s)/(w*2.2+.02*prof+.001)) + (jag-.5)*1.3 - .6;
  return vec3(on>.5 ? e : 1., on*aa(0.,lick-uEro.x), w);
}
void main(){
  vec2 p = vUv*2.-1.; float I = uEro.w, T = uEro.z, an = uB.z, heat = uA.w;
  vec2 d1 = vec2(cos(an),-sin(an)), d2 = vec2(-cos(an),-sin(an));
  vec3 A = arm(p,d1,uA.x,uA.z,uB.y), B = arm(p,d2,uA.y,uA.z,uB.y+.37);
  vec3 X = A.x<B.x ? A : B; float lick = max(A.y,B.y);
  if (uB.w>0.) { vec3 C1 = arm(p*1.15,vec2(1.,0.),uB.w,uA.z*.6,uB.y+.6), C2 = arm(p*1.15,vec2(0.,1.),uB.w,uA.z*.6,uB.y+.8); vec3 Y = C1.x<C2.x?C1:C2; if (Y.x<X.x) X=Y; lick=max(lick,max(C1.y,C2.y)); }
  float e = X.x, w = max(X.z,.002);
  float cov = fill(e);
  float mid = fill(e+w*.5), core = fill(e+w*.8);
  vec4 n = texture2D(uTex, p*1.2+uB.y);
  float edge = 1.-smoothstep(.85,1.,max(abs(p.x),abs(p.y)));
  vec3 c, g; float a;
  if (uB.x>.5) { // trench gouged into the earth
    float scorch = smoothstep(.16,0.,e+(n.r-.5)*.14);
    float cracks = aa(.8,n.g)*(1.-smoothstep(0.,.16,e));
    vec3 lava = mix(uC1,uC2,mid); lava = mix(lava,uC3,core*(.6+.4*n.r));
    lava *= .8+.3*sin(T*12.+n.r*8.);
    c = mix(vec3(.04,.02,.02), uC1*.8, cracks*heat);
    c = mix(c, mix(vec3(.06,.03,.03), lava, heat), cov);
    a = max(cov, max(scorch*.8, cracks*.8));
    g = (lava*cov*.6 + uC1*cracks*.4 + uC1*exp(-max(e,0.)*16.)*.25)*heat*I;
  } else {
    float ink = fill(e-.012-w*.15);
    c = mix(uC0*.8, vec3(.05,.0,.01), ink); c = mix(c, uC1, cov); c = mix(c, uC2, mid); c = mix(c, uC3, core);
    float keep = aa(0., n.r*.7+.45-uEro.x*1.3);
    a = max(ink*.97, lick*.7*heat)*keep;
    g = (uC1*exp(-max(e,0.)*14.)*.4*(1.-ink) + uC1*cov*.15 + uC2*mid*.3 + uC1*lick*.2)*heat*I*keep;
  }
  gl_FragColor = outc(c, a*edge*uEro.y, g*edge*uEro.y);
}`);
export const cross = (S, pal, o = {}) => posed(S, 'sig-crosschop-x', null, { pal, life: o.life || 10, order: o.order ?? 25, depthTest: o.depthTest ?? false, glow: o.glow ?? 1,
  a: [0, 0, o.w || 0.09, 1], b: [o.ground ? 1 : 0, rand(0, 5), o.ang ?? 0.72, 0], fn: o.fn });

// ---------- wall of flame rising out of a trench, along local X ----------
// uA: half length, height, growth, seed.
defMat('sig-crosschop-wall', /* glsl */`
void main(){
  float t = uv.x*2.-1.; float prof = pow(max(0.,1.-t*t),.6);
  vUv = vec2(t, uv.y); vO = vec3(prof,0.,0.); vN = vec3(0.,0.,1.);
  vW = (modelMatrix*vec4(t*uA.x, uv.y*uA.y*uA.z*(.25+.75*prof), 0.,1.)).xyz; gl_Position = project(vW);
}`, /* glsl */`
void main(){
  float t = vUv.x, v = vUv.y, T = uEro.z, I = uEro.w;
  vec2 q = vec2(t*uA.x*.12+uA.w, v*.5-T*2.2);
  float n = texture2D(uTex,q).b*.6+texture2D(uTex,q*1.7+vec2(.3,-T)).r*.4;
  float f = (1.-v)*1.2 + (n-.5)*1.5 - .55 - uEro.x*1.2;
  f -= (1.-smoothstep(0.,.2,vO.x))*2.;
  float cov = aa(0.,f);
  vec3 c = ramp4(f*1.1, uC0,uC1,uC2,uC3);
  gl_FragColor = outc(c, cov*.8*uEro.y, c*cov*.25*I*uEro.y);
}`);
export function wall(S, p, yaw, len, h, life, pal, o = {}) {
  return fx(S, 'sig-crosschop-wall', once('cc-wall', () => grid(24, 4)), { pal, life, delay: o.delay, order: 14, glow: 1, a: [len, h, 0, rand(0, 5)], fn: (f, k) => {
    const t = f.t - (o.delay || 0);
    f.mesh.position.set(p.x, 0, p.z); f.mesh.rotation.y = yaw;
    f.A.z = Math.max(0.01, ease.out(seg(t, 0, 0.2)) * (1 + 0.3 * Math.exp(-t * 6)));
    f.ero = seg(k, o.fade ?? 0.5, 1);
  } });
}

// ---------- fighting aura: a roaring crown of ki behind the body ----------
// uA: strength, flare, seed, surge.
defMat('sig-crosschop-aura', CARD_VS, /* glsl */`
float ki(vec2 p, float T, float sc, float seed){
  vec2 o = vec2(0.,-.4);
  vec2 q = (p-o)/sc;
  float h = clamp((q.y+.3)/1.6,0.,1.);
  float sway = (texture2D(uTex, vec2(q.y*.4-T*.9, seed)).r-.5)*.25*h;
  q.x += sway;
  // teardrop body
  float wdt = .62*(1.-.55*smoothstep(.2,1.,h));
  float r = length(vec2(q.x/wdt, q.y/(q.y>0. ? 1.05 : .42)));
  float an = atan(q.x, q.y+.25);
  float s = texture2D(uTex, vec2(an*.9+seed, r*.35-T*1.6)).b;
  float s2 = texture2D(uTex, vec2(q.x*.7+seed, q.y*.35-T*2.2)).b;
  float tongue = pow(abs(sin(an*5.5+s*2.5)),2.)*.35;
  float lift = smoothstep(-.35,.5,q.y);
  return (.85 - r)*.6 + ((s-.5)*.3 + (s2-.5)*.35 + tongue*.6)*lift;
}
void main(){
  vec2 p = vUv*2.-1.; float T = uEro.z, I = uEro.w, k = uA.x;
  float f = ki(p,T,1.,uA.z) - (1.-k)*.5 - uEro.x;
  float f2 = ki(p,T*1.3,.8,uA.z+.4) - (1.-k)*.5 - uEro.x;
  float f3 = ki(p,T*1.6,.6,uA.z+.7) - (1.-k)*.5 - uEro.x;
  float box = 1.-smoothstep(.85,1.,max(abs(p.x),abs(p.y)));
  float cov = aa(0.,f)*box;
  float rim = cov*(1.-aa(.035,f));
  vec3 c = mix(uC0, uC1*.85, aa(.0,f-.05));
  c = mix(c, mix(uC1,uC2,.6)*.9, aa(0.,f2)); c = mix(c, uC2, aa(.06,f3));
  c = mix(c, uC2, rim*.7);
  float halo = exp(-max(-f,0.)*9.)*(1.-cov)*box*k;
  vec3 g = (uC1*halo*.6 + uC1*rim*.5 + c*cov*.06 + uC1*uA.y*cov*.3)*I;
  gl_FragColor = outc(c, cov*.92*uEro.y, g*uEro.y);
}`);
export const aura = (S, pal, fn) => posed(S, 'sig-crosschop-aura', null, { pal, life: 10, order: 9, glow: 1, a: [0, 0, rand(0, 5), 0], fn });

export function warmFx(S) { for (const k of ['split', 'blade', 'x', 'wall', 'aura']) fx(S, 'sig-crosschop-' + k, null); }
