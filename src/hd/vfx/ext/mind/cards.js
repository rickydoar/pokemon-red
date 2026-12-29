import { faceCam } from '../../kit.js';
import { V, ease, seg, rand, TAU, lerp } from '../../stage.js';
import { defMat, spawn } from './core.js';

// uA: kind, progress, param, param. uB: extra params.
export const K = { wave: 0, eye: 1, plot: 2, seal: 3, swirl: 4, jag: 5, halo: 6, rays: 7, veil: 8, crack: 9, lotus: 10, streak: 11, gate: 12, speed: 13 };

const VS = /* glsl */`
void main(){ vUv=uv; vO=position; vN=vec3(0.,0.,1.); vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;

const FS = /* glsl */`
float ringL(float r, float R, float w){ return fill(abs(r-R)-w); }
void main(){
  vec2 p = vUv*2.-1.; float r = length(p); float an = atan(p.y, p.x+1e-6); float u = an/TAU+.5;
  int kind = int(uA.x+.5); float k = uA.y; float T = uEro.z; float I = uEro.w;
  vec3 c = uC1; float a = 0.; vec3 g = vec3(0.);
  float edge = 1.-smoothstep(.86,1.,r);

  if (kind==0) { // wobbling wave ring. z: wobble amp, w: lobes. uB.x width, uB.y prism, uB.z jag
    float wob = sin(an*uA.w + T*14.)*uA.z + sin(an*(uA.w*2.+1.) - T*9.)*uA.z*.4;
    if (uB.z>0.) { float s = u*uA.w; wob = (abs(fract(s)-.5)*2.-.5)*uA.z*2.4*(.6+.8*hsh(mod(floor(s),uA.w))); }
    float R = .78+wob; float w = uB.x*(1.-k*.6);
    float d = abs(r-R)-w;
    float body = fill(d), core = fill(abs(r-R)-w*.4);
    float tail = clamp(1.-(R-r)/(w*5.+.05),0.,1.)*step(r,R);
    vec3 base = uB.y>0. ? prism(uB.y+k*.3) : uC1;
    c = mix(base, mix(base,uC3,.75), core);
    a = max(body*.95, tail*tail*.35);
    g = (base*exp(-max(d,0.)*14.)*.5 + c*core*.5)*I*edge;
    a *= 1.-smoothstep(.93,1.,r);
  } else if (kind==1) { // glaring eye. k: openness, z: side (+1/-1), w: heat
    vec2 q = vec2(p.x*uA.z, p.y); // +x is the outer corner
    q = rot(-.28)*q;
    float o = max(k, .001);
    float x = q.x/.78; float env = max(0., 1.-x*x);
    float top = (.2+.16*(x+.2))*pow(env,.8)*o;
    float bot = -.3*pow(env,1.1)*o*(1.-.3*x);
    float d = max(max(q.y-top, bot-q.y), abs(q.x)-.78);
    // brow slash above
    float brow = sdSeg(q, vec2(-.72,.12+.1*o), vec2(.7,.52+.12*o)) - mix(.07,.015,clamp((q.x+.7)/1.4,0.,1.));
    float body = fill(d)*step(.02,k);
    vec2 ic = q-vec2(-.12,-.02);
    float iris = length(ic);
    vec3 ec = mix(uC3, uC2, smoothstep(.1,.45,iris));
    ec = mix(ec, uC1, smoothstep(.3,.75,iris+abs(q.x)*.2));
    float pupil = fill(sdEll(ic, vec2(.055+.03*(1.-uA.w),.3)));
    ec = mix(ec, uC0, pupil);
    float rim = fill(abs(d)-.03)*step(.02,k);
    float bm = fill(brow)*smoothstep(0.,.4,k);
    c = mix(uC0, ec, body); c = mix(c, uC2, max(rim*.8, bm));
    a = max(max(body, rim), bm);
    float halo = exp(-max(d,0.)*6.)*o;
    g = (ec*body*(1.-pupil)*.55 + uC1*halo*.7 + uC1*bm*.6)*I*(1.-smoothstep(.75,1.,max(abs(p.x),abs(p.y))));
    // horizontal glint
    g += uC2*exp(-abs(ic.y)*40.)*max(0.,1.-abs(p.x))*uA.w*o*I;
  } else if (kind==2) { // scheming thought cloud. k: grin reveal, z: mirror
    vec2 q = vec2(p.x*uA.z, p.y);
    vec2 m = q-vec2(0.,.12);
    float d = sdEll(m, vec2(.62,.4));
    for (int i=0;i<9;i++){ float fi=float(i); float t=fi/9.*TAU+.3; vec2 o=vec2(cos(t)*.58, sin(t)*.36); float rr=.22+.05*sin(fi*2.4)+.012*sin(T*8.+fi); d = smin(d, length(m-o)-rr, .06); }
    float b1 = length(q-vec2(-.42,-.6))-.1, b2 = length(q-vec2(-.6,-.82))-.06;
    float dd = min(d, min(b1,b2));
    float body = fill(dd), outer = fill(dd-.045);
    vec3 inner = mix(uC0, uC1, smoothstep(-.5,.6,m.y)*.75);
    inner = mix(inner, uC1*1.3, (1.-fill(d+.07))*body*.8);
    // wicked eyes and grin
    vec2 e = vec2(abs(m.x)-.24, m.y-.13);
    e = rot(.38)*e;
    float eye = max(sdEll(e, vec2(.15,.075*max(k,.05))), e.y-.02-e.x*.3);
    vec2 s = m-vec2(0.,-.02);
    float sw = .4*k+.001;
    float sx = s.x/sw; float se = max(0.,1.-sx*sx);
    float up = -.12+.2*sx*sx+.03*sx, lo = up-.2*se*k;
    float mouth = max(max(s.y-up, lo-s.y), abs(s.x)-sw);
    float teeth = abs(fract(s.x*9.)-.5);
    float face = max(fill(eye), fill(mouth)*(1.-fill(teeth-.07)*.85))*step(.03,k)*body;
    c = mix(uC2, inner, body); c = mix(c, mix(uC3,uC2,.25), face);
    a = outer*.96;
    g = (uC2*face*.9 + uC2*(outer-body)*.7 + uC1*exp(-max(dd,0.)*10.)*.6)*I*(1.-smoothstep(.88,1.,max(abs(p.x),abs(p.y))));
  } else if (kind==3) { // psychic seal. k: reveal, z: spin, w: points
    float R1 = T*uA.z; float n = max(uA.w,3.);
    float m = ringL(r,.9,.016)+ringL(r,.84,.007)+ringL(r,.5,.012)+ringL(r,.2,.01);
    float uu = fract(u+R1*.08);
    float cell = uu*18.; float ci = floor(cell);
    vec2 cp = vec2((fract(cell)-.5)*TAU*.72/18., r-.72);
    float h = hsh(ci);
    float rune = h<.33 ? abs(length(cp)-.045)-.012 : h<.66 ? (abs(cp.x)+abs(cp.y)*.8-.06) : sdBox(cp, vec2(.012,.06));
    m += fill(rune)+ringL(r,.62,.008);
    float sec = TAU/n; float a2 = an-R1*.6; vec2 sp = rot(-floor(a2/sec+.5)*sec)*(vec2(cos(a2),sin(a2))*r);
    m += fill(abs(length(sp-vec2(.3,0.))-.2)-.01);
    m += fill(abs(sp.x-.9)*.8+abs(sp.y)-.07);
    m = clamp(m,0.,1.);
    float rev = aa(r, k*1.15);
    float wash = (1.-smoothstep(.2,.92,r))*.22;
    c = mix(uC1, uC2, m*.8); a = max(m*.85, wash)*rev;
    g = (uC1*m*.9 + uC1*exp(-abs(r-.9)*16.)*.35*edge)*rev*I;
  } else if (kind==4) { // hypnotic spiral. z: arms, w: spin
    float s = r*2.6 - (an/TAU)*uA.z + T*uA.w;
    float f = fract(s);
    float band = fill(abs(f-.5)-.2);
    float core = fill(abs(f-.5)-.07);
    float mask = (1.-smoothstep(.55,.95,r))*smoothstep(.02,.15,r);
    c = mix(uC1, uC3, core*.8); a = band*mask*.85; g = c*band*mask*I*.6;
  } else if (kind==5) { // jagged burst. k: life, z: spikes
    float n = uA.z; float s = u*n; float i = floor(s); float f = abs(fract(s)-.5)*2.;
    float L = .55+.4*hsh(i+floor(T*20.)*3.1);
    float outer = mix(L, .38, f);
    float inner = outer*(.55+.4*k);
    float d = max(r-outer, inner-r);
    a = fill(d);
    c = ramp4((r-inner)/max(outer-inner,.01)*1.1, uC3, uC2, uC1, uC0);
    g = c*a*I*.6;
  } else if (kind==6) { // lunar halo. k: reveal
    float h = exp(-max(r-.5,0.)*5.)*edge;
    float ring1 = ringL(r,.56,.012), ring2 = ringL(r,.7,.006)*step(.3,fract(u*36.+T*.1));
    float rays = texture2D(uTex, vec2(u*3.+T*.02, .3)).b;
    float ray = smoothstep(.55,.9,rays)*smoothstep(.5,.6,r)*(1.-smoothstep(.6,1.,r));
    c = uC2; a = (ring1*.8+ring2*.6)*k;
    g = (uC1*h*.55 + uC2*(ring1*.8+ring2*.5) + uC2*ray*.45)*I*k;
  } else if (kind==7) { // god rays from the center
    float rays = texture2D(uTex, vec2(u*2.+T*.03, .5)).b*.6+texture2D(uTex, vec2(u*3.-T*.02,.1)).b*.4;
    float m = smoothstep(.45,.75,rays)*(1.-smoothstep(.1,1.,r))*smoothstep(0.,.2,r);
    g = mix(uC2,uC1,r)*m*I;
  } else if (kind==8) { // soft veil of color (dark or light backdrop)
    float n = texture2D(uTex, p*.5+vec2(T*.05,0.)).r;
    float m = 1.-smoothstep(.25,1.,r+(n-.5)*.35);
    c = uC0; a = m*uA.z; g = uC1*m*m*I*.3;
  } else if (kind==9) { // shattering glass cracks. k: growth
    vec4 n = texture2D(uTex, p*.6+uA.z);
    float N = 11.; float s = u*N+(n.r-.5)*.8; float i = floor(s);
    float d = abs(fract(s)-.5)*r*TAU/N;
    float L = (.45+.5*hsh(mod(i,N)+uA.z))*k;
    float rad = fill(d-.018*(1.-r*.8))*step(r,L);
    float rr = r+(hsh(mod(i,N)+3.)-.5)*.12+abs(fract(s)-.5)*.15;
    float conc = (ringL(rr,.3,.01)+ringL(rr,.55,.008))*step(rr,L)*step(.35,hsh(mod(i,N)*7.+floor(rr*4.)));
    float m = clamp(rad+conc,0.,1.);
    float pane = step(r,L*.8)*(.08+.12*hsh(mod(i,N)+floor(rr*3.)));
    c = mix(uC2,uC3,m); a = max(m*.95,pane); g = uC1*m*I;
  } else if (kind==10) { // healing lotus seal
    float R1 = T*.5;
    float m = ringL(r,.9,.014)+ringL(r,.3,.012);
    for (int j=0;j<2;j++){
      float fj=float(j); float n=8.; float sec=TAU/n; float a2=an+R1*(fj*2.-1.)+fj*sec*.5;
      vec2 sp = rot(-floor(a2/sec+.5)*sec)*(vec2(cos(a2),sin(a2))*r);
      float len = .86-fj*.25;
      float pd = max(length(sp-vec2(len*.62,.22))-.3, length(sp-vec2(len*.62,-.22))-.3);
      pd = max(pd, .3-r);
      m += fill(abs(pd)-.011);
      a = max(a, fill(pd)*.18);
    }
    m = clamp(m,0.,1.);
    float rev = aa(r,k*1.15);
    c = mix(uC1,uC3,m*.6); a = max(a,m*.85)*rev; g = uC1*(m*.9+a*.4)*rev*I;
  } else if (kind==11) { // anamorphic streak
    vec2 q = abs(p);
    float s = max(0.,1.-q.x)*max(0.,1.-q.y*q.y);
    float core = fill(q.y - .12*(1.-q.x)*(1.-q.x));
    c = uC3; a = core*.9; g = (uC1*pow(s,2.)*.8+uC3*core*.6)*I;
  } else if (kind==12) { // prismatic gate. z: hue
    float m = ringL(r,.86,.035)+ringL(r,.74,.012);
    float sec=TAU/6.; float a2=an+T*2.; vec2 sp=rot(-floor(a2/sec+.5)*sec)*(vec2(cos(a2),sin(a2))*r);
    m += fill(abs(sp.x-.74)-.012)*step(r,.86);
    m += fill((abs(sp.x-.86)+abs(sp.y))-.09);
    m = clamp(m,0.,1.);
    vec3 base = prism(uA.z+u);
    c = mix(base, vec3(1.), .35); a = m*.9; g = (base*m + base*exp(-abs(r-.86)*12.)*.4*edge)*I;
  } else { // radial speed lines
    float n = 48.; float s = u*n; float i = floor(s); float f = abs(fract(s)-.5);
    float h = hsh(i+floor(T*15.)*1.7);
    float st = .45+h*.5;
    float w = clamp((r-st)*1.2,0.,.35);
    a = fill(f-w)*step(st,r)*.7;
    c = mix(uC1,uC3,h); g = c*a*I*.4;
  }
  float o = uEro.y;
  gl_FragColor = outc(c, a*o, g*o);
}`;
defMat('card', VS, FS);

export function card(S, kind, o = {}) {
  return spawn(S, 'card', null, { ...o, a: [kind, o.k || 0, o.z || 0, o.w || 0] });
}
const place = (S, m, p, face, roll = 0) => {
  m.position.copy(p);
  if (!face || face === 'cam') faceCam(S, m, roll);
  else if (face === 'ground') { m.position.y = 0.1; m.rotation.set(-Math.PI / 2, 0, roll); }
  else { m.lookAt(_t.copy(p).add(face)); if (roll) m.rotateZ(roll); }
};
const _t = V();

// Expanding (or contracting) wavy ring.
export function wave(S, p, r, o = {}) {
  const { life = 0.5, r0 = 0.2, w = 0.05, wob = 0.03, lobes = 6, hue = 0, jag = 0 } = o;
  return card(S, K.wave, { order: 16, ...o, z: wob, w: lobes, b: [w, hue, jag, 0], fn: (f, k) => {
    place(S, f.mesh, typeof p === 'function' ? p() : p, o.face);
    const e = (o.ease || ease.out)(k);
    f.mesh.scale.setScalar(Math.max(0.01, (r / 0.78) * lerp(r0, 1, e)));
    f.A.y = k; f.op = (o.op ?? 1) * Math.min(1, k * 10) * (1 - seg(k, 0.55, 1));
  } });
}
export function seal(S, p, r, life, o = {}) {
  return card(S, o.kind ?? K.seal, { order: 3, ...o, z: o.spin ?? 2, w: o.n || 6, fn: (f, k) => {
    place(S, f.mesh, typeof p === 'function' ? p() : p, o.face || 'ground');
    f.mesh.scale.setScalar(r * (0.8 + 0.2 * ease.out(seg(k, 0, 0.3))));
    f.A.y = ease.out(seg(k, 0, 0.35)); f.op = (o.op ?? 1) * (1 - seg(k, 0.7, 1));
  } });
}
export function burst(S, p, r, o = {}) {
  const roll = rand(0, TAU);
  return card(S, K.jag, { life: 0.35, order: 28, depthTest: false, ...o, z: o.n || 14, fn: (f, k) => {
    place(S, f.mesh, p, 'cam', roll); f.mesh.scale.setScalar(r * (0.6 + 0.5 * ease.out(k))); f.A.y = k; f.op = 1 - seg(k, 0.6, 1);
  } });
}
export function glintLine(S, p, r, o = {}) {
  return card(S, K.streak, { life: 0.35, order: 31, depthTest: false, glow: 1.2, ...o, fn: (f, k) => {
    place(S, f.mesh, p, 'cam', o.roll || 0); const s = Math.sin(Math.PI * Math.min(1, 0.1 + k * 0.9));
    f.mesh.scale.set(r * (0.4 + 0.6 * s), r * (o.h || 0.18) * s + 0.001, 1);
  } });
}
export function veil(S, p, r, life, o = {}) {
  return card(S, K.veil, { order: 4, glow: 0, ...o, life, z: o.alpha ?? 0.6, fn: (f, k) => {
    place(S, f.mesh, typeof p === 'function' ? p() : p, o.face); f.mesh.scale.setScalar(r);
    f.op = Math.min(1, f.t / (o.inn || 0.25)) * (1 - seg(k, o.out || 0.7, 1));
  } });
}
export function rays(S, p, r, life, o = {}) {
  return card(S, K.rays, { order: 8, glow: 0.7, ...o, life, fn: (f, k) => {
    place(S, f.mesh, typeof p === 'function' ? p() : p, 'cam'); f.mesh.scale.setScalar(r * (0.7 + 0.3 * ease.out(k)));
    f.op = Math.min(1, k * 5) * (1 - seg(k, 0.5, 1));
  } });
}
export function crackGlass(S, p, r, o = {}) {
  return card(S, K.crack, { life: 0.6, order: 27, depthTest: false, ...o, z: rand(0, 9), fn: (f, k) => {
    place(S, f.mesh, p, o.face); f.mesh.scale.setScalar(r); f.A.y = ease.out(seg(k, 0, 0.25)); f.op = 1 - seg(k, 0.5, 1);
  } });
}
