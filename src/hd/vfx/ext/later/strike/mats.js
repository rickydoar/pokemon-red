import * as THREE from 'three';
import { rand, seg } from '../../../stage.js';
import { defMat, spawn, CARD_VS } from '../../mind/core.js';

// Materials owned by the strike pack. They ride on the pooled effect objects of the mind pack.

export const SKIN = { energy: 0, chrome: 1, stone: 2, gloss: 3, shadow: 4 };

// ---------- sculpted solids ----------
// aInfo: accent mix, solidity (0 dissolves), shade bias, edge light. aOut: smoothed normal for the outline.
// uA: skin, flash, sheen position, depth pull. uB: accent rgb, outline width. uC: charge, alpha, seed, reveal.
const SOLID_VS = /* glsl */`
attribute vec4 aInfo; attribute vec3 aOut;
varying vec4 vI;
void main(){
  vUv = uv; vO = position; vI = aInfo;
  mat3 m3 = mat3(modelMatrix);
  vec3 sc = max(vec3(dot(m3[0],m3[0]), dot(m3[1],m3[1]), dot(m3[2],m3[2])), vec3(1e-8));
  vN = m3*(normal/sc);
  vec4 w = modelMatrix*vec4(position,1.);
  if (uB.w > 0.) {
    vec3 n = m3*aOut; float l = length(n);
    float d = distance(cameraPosition, w.xyz);
    w.xyz += (l > 1e-5 ? n/l : vec3(0.))*uB.w*clamp(d*.12,.5,2.2);
  }
  vW = w.xyz;
  vec4 mv = viewMatrix*w;
  gl_Position = projectionMatrix*mv;
  if (uA.w > 0.) { vec4 b = projectionMatrix*vec4(mv.xy, min(mv.z+uA.w, -.2), 1.); gl_Position.z = b.z/b.w*gl_Position.w; }
}`;

const SOLID_FS = /* glsl */`
varying vec4 vI;
void main(){
  int skin = int(uA.x+.5); float T = uEro.z, I = uEro.w, charge = uC.x;
  vec3 acc = uB.rgb;
  vec2 nuv = vO.xy*.5 + vec2(vO.z*.37, vO.z*.23) + uC.z;
  vec4 nz = texture2D(uTex, nuv);
  float tail = smoothstep(0., 1., vI.y*1.15 + (nz.b-.5)*.35*(1.-vI.y));
  float f = uEro.x > 0. ? 1.05 - uEro.x*1.6 + (nz.r-.5)*1.1 - (1.-vI.y)*.6 : 1.;
  // reveal grows the solid along uv.y
  if (uC.w < 1.) f = min(f, (uC.w*1.3 - vUv.y + (nz.r-.5)*.3)*1.2);
  if (f < 0. || tail < .01) discard;
  float burn = (1.-smoothstep(0.,.1,f))*step(.001, max(uEro.x, 1.-uC.w));
  if (uB.w > 0.) {
    vec3 oc = skin==4 ? uC2 : (skin==2 || skin==3) ? uC0*.4 : mix(uC0*.5, uC1, .2);
    oc = mix(oc, uC2, burn);
    float o = uEro.y*tail*tail;
    gl_FragColor = outc(oc, .9*o, (skin==4 ? uC2*.5 : uC1*.2)*I*o);
    return;
  }
  vec3 V = snorm(cameraPosition-vW), N = snorm(vN);
  vec3 vn = snorm((viewMatrix*vec4(N,0.)).xyz);
  float ndv = clamp(dot(N,V),0.,1.), fr = 1.-ndv;
  float key = dot(vn, normalize(vec3(-.45,.7,.55)));
  float lit = mix(key, dot(N,uSunDir), skin==2 ? .5 : .2) + vI.z;
  vec3 base = mix(uC1, acc, vI.x);
  vec3 shade = mix(uC0, acc*mix(vec3(.5,.48,.68), uC1, .35), vI.x);
  vec3 light = mix(uC2, mix(acc, vec3(1.), .55), vI.x);
  float sp = dot(vn, normalize(vec3(-.4,.55,.73)));
  float edge = vI.w;
  float sweep = aa(0., .07-abs(vUv.y + (vUv.x-.5)*.15 - uA.z)) + aa(0., .025-abs(vUv.y + (vUv.x-.5)*.15 - uA.z + .14))*.7;
  sweep = min(sweep, 1.)*step(-5., uA.z);
  vec3 c; vec3 g = vec3(0.); float a = uC.y;

  if (skin==0) { // sculpted energy
    c = mix(shade, base, smoothstep(.02,.14,lit));
    c = mix(c, light, smoothstep(.6,.72,lit)*.7);
    float rim = smoothstep(.6,.76,fr);
    c = mix(c, mix(light,uC3,.35), max(rim*.75, edge*.8));
    float hl = aa(.975, sp);
    c = mix(c, uC3, hl);
    float flow = smoothstep(.7,.9, texture2D(uTex, vec2(vUv.x*1.5+uC.z, vUv.y*.5+T*1.1)).b)*(1.-vI.x*.7);
    c = mix(c, light, flow*(.2+.4*charge));
    c = mix(c, uC2, (1.-tail)*.5);
    g = (uC2*rim*.6 + uC2*edge*.7 + uC3*hl*.5 + base*(.1+.25*charge) + uC2*flow*(.15+.4*charge) + uC1*(1.-tail)*.4)*I;
    a = mix(a, 1., max(max(rim, hl), edge));
  } else if (skin==1) { // polished chrome with a painted horizon
    vec3 R = reflect(vec3(0.,0.,-1.), vn);
    float h = R.y*.9 + R.x*.35 + (vUv.y-.5)*.5 + vI.z;
    vec3 sky = mix(uC1*.8, uC2, smoothstep(.1,.8,h));
    vec3 gr = mix(uC0*.7, uC1*.75, smoothstep(-.9,-.05,h));
    c = mix(gr, sky, aa(-.02, h));
    c = mix(c, uC0*.8, aa(0., .05-abs(h+.08))*.7);
    c = mix(c, uC3, aa(0., .05-abs(h-.45))*.8);
    c = mix(c, mix(shade, base, smoothstep(.0,.15,lit)), vI.x*.85);
    c = mix(c, light, vI.x*smoothstep(.6,.72,lit)*.6);
    float rim = smoothstep(.62,.8,fr);
    c = mix(c, uC3, max(edge*.8, rim*.35));
    c = mix(c, uC3, aa(.97, sp));
    g = (uC2*(edge*.6 + rim*.35 + charge*.25) + uC3*aa(.97,sp)*.4)*I;
  } else if (skin==2) { // chiselled stone with charged seams
    vec3 q = vO*1.3 + uC.z*3.;
    vec4 n2 = texture2D(uTex, q.xy*.45 + q.z*.31);
    float strata = aa(.5, fract(vO.y*2.2 + vO.x*.4 + nz.r*1.3));
    c = mix(shade, base, smoothstep(.0,.12,lit));
    c = mix(c, light, smoothstep(.55,.68,lit)*.75);
    c *= mix(.9, 1.08, strata*.6 + smoothstep(.4,.6,n2.r)*.4);
    c = mix(c, mix(light, uC3, .3), edge*.55);
    c = mix(c, hdFog(c, vW), .5);
    c = mix(c, hdDim(c), .5);
    float seam = aa(.78, n2.g + (nz.r-.5)*.3)*charge;
    float rim = smoothstep(.55,.85,fr)*charge;
    c = mix(c, acc, max(seam, edge*charge*.7));
    g = (acc*(seam*1.6 + edge*charge*.9 + rim*.7) + uC3*seam*.3)*I;
  } else if (skin==3) { // glossy enamel, bone and chitin
    c = mix(shade, base, smoothstep(.0,.12,lit));
    c = mix(c, light, smoothstep(.55,.68,lit)*.65);
    float rim = smoothstep(.62,.8,fr);
    c = mix(c, light, max(rim*.55, edge*.8));
    float hl = aa(.955, sp);
    c = mix(c, uC3, hl);
    c = mix(c, hdDim(c), .35);
    g = (uC2*(rim*.35 + edge*.5 + charge*.3) + uC3*hl*.25 + base*charge*.15)*I;
  } else { // shadow: near-black body, burning rim
    float rim = smoothstep(.5,.72,fr);
    float flow = smoothstep(.68,.9, texture2D(uTex, vec2(vUv.x*1.5+uC.z, vUv.y*.5+T*.9)).b);
    c = mix(uC0, uC1, smoothstep(.1,.3,lit)*.8);
    c = mix(c, uC1*1.4, flow*.5);
    c = mix(c, uC2, max(rim, edge*.8));
    vec3 tooth = mix(mix(acc*vec3(.45,.4,.6), uC1, .3), acc, smoothstep(.0,.15,lit));
    tooth = mix(tooth, uC3, max(aa(.96,sp), edge*.6));
    c = mix(c, tooth, vI.x);
    g = (uC2*max(rim, edge*.7)*.8*(1.-vI.x*.6) + uC1*flow*.5 + acc*vI.x*(.08+charge*.3))*I;
  }
  c = mix(c, vec3(1.15), sweep*.8); g += uC3*sweep*.7;
  c = mix(c, mix(uC2,uC3,.5), burn); g += uC2*burn*(.3+I*.6);
  c = mix(c, vec3(1.1), uA.y*.6); g += uC2*uA.y*.35;
  float o = uEro.y*tail;
  gl_FragColor = outc(c, a*o, g*o);
}`;
defMat('strike-solid', SOLID_VS, SOLID_FS, { side: THREE.FrontSide, depthWrite: true });
defMat('strike-ink', SOLID_VS, SOLID_FS, { side: THREE.BackSide, depthWrite: false });

// Held effects wait for release().
function held(f) {
  f.release = (d, fn) => { f.t = 0; f.life = Math.max(d, 1e-3); f.fn = fn || ((f, k) => f.fade(k, 0)); return f; };
  f.fade = (k, a = 0.4) => { const u = seg(k, a, 1); f.ero = u * 0.8; f.op = 1 - u * u; };
  f.held = true;
  return f;
}
const _c = new THREE.Color();

/** A sculpted solid. Without `life` it stays until release() or kill(). */
export function solid(S, geo, o = {}) {
  const skin = SKIN[o.skin || 'energy'];
  _c.set(o.acc ?? 0xfff4e0);
  const init = { pal: o.pal, life: o.life ?? 8, order: o.order ?? 16, glow: o.glow ?? 0.8, op: o.op, depthTest: o.depthTest,
    a: [skin, 0, -9, o.over || 0], b: [_c.r, _c.g, _c.b, 0], c: [o.charge || 0, o.alpha ?? (skin === 0 ? 0.94 : 1), rand(0, 5), 1] };
  const f = spawn(S, 'strike-solid', geo, init);
  Object.defineProperties(f, {
    flash: { set(v) { f.A.y = v; } }, sheen: { set(v) { f.A.z = v; } },
    charge: { set(v) { f.C.x = v; } }, reveal: { set(v) { f.C.w = v; } },
  });
  const ink = o.ink ?? 0.02;
  if (ink > 0) {
    const h = spawn(S, 'strike-ink', geo, { ...init, life: 1e6, order: init.order - 0.5 });
    h.B.w = ink; f.mesh.add(h.mesh);
    h.mesh.onBeforeRender = () => { h.u.uEro.value.copy(f.u.uEro.value); h.A.copy(f.A); h.C.copy(f.C); };
    f.onKill = () => h.kill();
  }
  held(f); f.held = o.life === undefined;
  f.fn = o.fn; f.fn?.(f, 0, 0);
  return f;
}

// ---------- graphic cards ----------
// uA: kind, progress, param, param. uB: extra params. uC.x: seed.
export const CARD = { cut: 0, rush: 1, brawl: 2, spiral: 3, rune: 4, heart: 5, flex: 6, clang: 7, split: 8, cross: 9 };

const CARD_FS = /* glsl */`
float h1(float n){ return fract(sin(n*127.1+uC.x*311.7)*43758.5453); }
float cov(float f){ return aa(0., f); }
float ease_(float t){ return 1.-(1.-t)*(1.-t); }
void ink(float d, float w, vec3 col, inout vec3 c, inout float a, inout vec3 g){
  float outer = fill(d-w), inner = fill(d);
  c = mix(uC0*.55, col, inner); a = outer;
  g = col*inner*uEro.w*.3 + uC1*exp(-max(d-w,0.)*9.)*.3*uEro.w;
}
// Tapered stroke from a to b.
float sdTaper(vec2 p, vec2 a, vec2 b, float ra, float rb){
  vec2 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/max(dot(ba,ba),1e-6),0.,1.); return length(pa-ba*h)-mix(ra,rb,h);
}
// One blade of a cut along x. Returns the signed field (>0 inside) and the across coordinate.
vec2 blade(vec2 p, float w, float bend){
  float x = p.x;
  float along = clamp(1.-x*x, 0., 1.);
  float y = p.y - bend*along;
  float ww = w*pow(along, 1.1)*mix(.75, 1.15, x*.5+.5);
  return vec2(ww-abs(y), y/max(ww,.002));
}
void main(){
  vec2 p = vUv*2.-1.; float r = length(p); float an = atan(p.y,p.x+1e-6); float u = an/TAU+.5;
  int kind = int(uA.x+.5); float k = uA.y, T = uEro.z, I = uEro.w;
  vec3 c = uC1; float a = 0.; vec3 g = vec3(0.);
  float edge = 1.-smoothstep(.86,1.,r);
  float box = 1.-smoothstep(.88,1.,max(abs(p.x),abs(p.y)));

  if (kind==0) { // blade cut along +x. k: decay, z: reveal, w: bend. uB: width, openness, raggedness
    float open = uB.y;
    float w = uB.x*mix(.3, 1., open)*(1.-k*.92);
    float n = texture2D(uTex, vec2(p.y*1.3+uC.x, p.x*.35-T*.8)).b;
    vec2 q = p; q.y += (n-.5)*w*uB.z;
    vec2 b = blade(q, w, uA.w);
    float vis = cov(uA.z*2.2-1.1-p.x);
    float along = clamp(1.-abs(p.x),0.,1.);
    a = cov(b.x)*vis*step(.001, along);
    c = mix(uC0, uC1, cov(b.y+.75));
    c = mix(c, uC2, cov(b.y+.2));
    float core = cov(b.y-.3)*cov(.92-b.y);
    core = max(core, cov(.45-abs(b.y))*(1.-open*.5));
    c = mix(c, uC3, core);
    // hairline running past both ends
    float hair = cov(mix(.05,.012,open)*(1.-k)*along*1.5+.002-abs(p.y-uA.w*(1.-p.x*p.x)))*vis*step(abs(p.x),.98);
    c = mix(c, uC3, hair); a = max(a, hair*.9);
    float halo = exp(-max(-b.x,0.)/(w*.9+.04))*along*(1.-k)*box;
    g = ((c*a*(.35+.5*core)) + uC1*halo*.55*vis)*I;
    a *= .96;
  } else if (kind==1) { // horizontal speed lines rushing toward +x. z: density, w: clear band in the middle
    float rows = uA.z; float s = (p.y*.5+.5)*rows; float i = floor(s); float fy = fract(s)-.5;
    float sp = 1.5+h1(i)*2.5;
    float x = p.x*.5 - T*sp + h1(i+3.)*7.;
    float cell = floor(x); float fx = fract(x);
    float on = step(.45, h1(cell+i*13.));
    float len = .35+.5*h1(cell*3.+i);
    float t = clamp(fx/len,0.,1.);
    float w = .32*sin(PI*t)*(.4+.8*h1(i+cell))*(.4+.8*t);
    float m = cov(w-abs(fy+(h1(i+9.)-.5)*.3))*on*step(fx,len);
    m *= smoothstep(uA.w*.6, uA.w+.25, abs(p.y));
    m *= 1.-smoothstep(.75,1.,abs(p.x));
    c = mix(uC2, uC3, step(.5,h1(i+cell*7.))); a = m*.85; g = uC1*m*I*.6;
  } else if (kind==2) { // playful scuffle cloud with paws and feet flailing out of it
    float tick = floor(T*11.);
    vec2 cp = p*vec2(1.,1.12);
    float ld = 9., lsh = 0., which = 0., pad = 9.;
    for (int i=0;i<5;i++){
      float fi=float(i); float ph = T*5.+fi*.37+uC.x; float tk = floor(ph); float fr = fract(ph);
      float ang = mix(-.25, 3.4, (fi+.2+.6*h1(fi*7.+tk))/5.);
      vec2 dir=vec2(cos(ang),sin(ang)); vec2 nr=vec2(-dir.y,dir.x);
      float pop = sin(PI*fr);
      vec2 B = dir*(.48+.22*pow(max(pop,0.),.5))*vec2(1.06,.92);
      vec2 lq = vec2(dot(p-B,dir), dot(p-B,nr));
      float arm = sdSeg(lq,vec2(-.5,0.),vec2(0.))-.06;
      float e; float pd;
      if (mod(fi+tk,2.)<.5) { // round paw with toe beans
        e = sdEll(lq-vec2(.05,0.), vec2(.1,.12));
        pd = sdEll(lq-vec2(.03,0.), vec2(.04,.05));
        for (int j=0;j<3;j++){ vec2 o = vec2(.11-abs(float(j)-1.)*.025, (float(j)-1.)*.075); e = smin(e, length(lq-o)-.045, .02); pd = min(pd, length(lq-o)-.02); }
      } else { // stubby foot
        e = smin(sdEll(lq-vec2(.05,.06), vec2(.075,.14)), length(lq-vec2(.03,-.02))-.08, .05);
        pd = sdEll(lq-vec2(.06,.08), vec2(.03,.07));
      }
      e = smin(arm, e, .03);
      if (e<ld) { ld=e; lsh=(p-B).y; which=mod(fi,2.); pad=pd; }
    }
    float d = length(cp)-.4, lit = length(cp-vec2(-.07,.13))-.37, mid = length(cp-vec2(-.03,.06))-.39, curl = 9.;
    for (int i=0;i<9;i++){
      float fi=float(i);
      float ang = fi*.698+.3+(h1(fi*3.)-.5)*.4+(h1(fi+tick)-.5)*.18;
      vec2 o = vec2(cos(ang),sin(ang))*(.33+.06*h1(fi*2.+tick));
      float rr = .15+.09*h1(fi*5.+tick);
      vec2 lq = cp-o;
      d = min(d, length(lq)-rr);
      lit = min(lit, length(lq-vec2(-.07,.13))-rr*.95);
      mid = min(mid, length(lq-vec2(-.03,.06))-rr*.97);
    }
    for (int i=0;i<5;i++){
      float fi=float(i);
      vec2 o = vec2(-.24+.12*fi, .1-.15*mod(fi,2.)-.03*fi) + (vec2(h1(fi+tick), h1(fi*4.+tick))-.5)*.08;
      vec2 cq = cp-o; float rr = .08+.05*h1(fi*9.+tick);
      float w = dot(cq,normalize(vec2(.5+.6*(h1(fi*2.+tick)-.5), -1.)))/max(length(cq),1e-3);
      curl = min(curl, abs(length(cq)-rr) + max(.6-w,0.)*.04);
    }
    vec3 sh = mix(uC1, uC2, .1), md = mix(uC1, uC2, .65), lt = mix(uC2, uC3, .45);
    vec3 col = mix(mix(sh,md,fill(mid)), lt, fill(lit));
    col = mix(col, sh*.9, fill(curl-.011)*.8);
    float tk2 = 9.;
    for (int i=0;i<7;i++){
      float fi=float(i); float ang = mix(-.3, 3.44, fi/6.)+(h1(fi*7.+tick)-.5)*.2; vec2 dir=vec2(cos(ang),sin(ang));
      tk2 = min(tk2, sdTaper(p, dir*.8, dir*.95, .028, .005));
    }
    vec3 lc = which<.5 ? uC1 : uB.rgb;
    vec3 lf = mix(lc, lc*vec3(.7,.6,.8), cov(-lsh-.035)*.7);
    lf = mix(lf, uC3, fill(pad)*.85);
    if (d < .03) ink(d, .03, col, c, a, g);
    else if (ld < .026) ink(ld, .026, lf, c, a, g);
    else ink(tk2, .015, uC2, c, a, g);
    g *= .3;
  } else if (kind==3) { // drilling vortex. z: arms, w: spin
    float s = r*2.2 - (an/TAU)*uA.z + T*uA.w;
    float f = fract(s);
    float w = .3*(1.-smoothstep(.35,.95,r))*(1.-k*.7);
    float m = cov(w-abs(f-.5))*smoothstep(.05,.25,r)*step(.005,w);
    float core = cov(w*.4-abs(f-.5))*m;
    c = mix(uC1, uC2, cov(w*.7-abs(f-.5))); c = mix(c, uC3, core);
    a = m*.9; g = (c*m*.5 + uC1*exp(-r*4.)*.4*(1.-k))*I*edge;
  } else if (kind==4) { // ancient rune circle. k: reveal, z: spin
    float R1 = T*uA.z;
    float m = fill(abs(r-.93)-.014) + fill(abs(r-.7)-.012) + fill(abs(r-.66)-.005);
    float uu = fract(u+R1*.05);
    float N = 18.; float cell = uu*N; float ci = floor(cell);
    vec2 cp = vec2((fract(cell)-.5)*TAU*.815/N, r-.815);
    float h = h1(ci+1.);
    // angular runes built from a stem and branches
    float d = sdSeg(cp, vec2(0.,-.07), vec2(0.,.07));
    if (h>.25) d = min(d, sdSeg(cp, vec2(0.,.06), vec2(.05,.01)));
    if (fract(h*7.)>.4) d = min(d, sdSeg(cp, vec2(0.,.0), vec2(-.05,.05)));
    if (fract(h*13.)>.5) d = min(d, sdSeg(cp, vec2(-.045,-.06), vec2(.045,-.02)));
    else d = min(d, abs(length(cp-vec2(0.,-.03))-.03));
    m += fill(d-.011);
    // twin triangles and an ammonite spiral at the heart
    for (int j=0;j<2;j++){
      vec2 q = rot(-R1*.4+float(j)*PI/3.)*p;
      float qa = atan(q.y,q.x+1e-6); float sec = TAU/3.;
      float hd = r*cos(mod(qa,sec)-sec*.5);
      m += fill(abs(hd-.33)-.01);
      vec2 tq = rot(-floor(qa/sec)*sec)*q;
      m += fill(length(tq-vec2(.66,0.))-.035);
    }
    float sp = (an/TAU + r*9. - R1*.3);
    m += fill(abs(fract(sp)-.5)/9.-.012)*step(r,.26)*step(.03,r);
    m = clamp(m,0.,1.);
    float rev = aa(r, k*1.15);
    float wash = (1.-smoothstep(.2,.95,r))*.22;
    c = mix(uC1, uC2, m*.8); a = max(m*.88, wash)*rev;
    g = (uC1*m*.9 + uC1*wash*.5 + uC1*exp(-abs(r-.93)*16.)*.35*(1.-smoothstep(.95,1.,r)))*rev*I;
  } else if (kind==5) { // plump heart
    vec2 q = p*1.05; q.y += .55;
    float d = sdHeart(q*1.05)/1.05 - .04;
    vec3 col = mix(uC1, uC2, cov(p.y*.9-p.x*.6+.05));
    col = mix(col, uC3, fill(sdEll(rot(.6)*(p-vec2(-.3,.28)), vec2(.13,.07))));
    ink(d, .09, col, c, a, g);
  } else if (kind==6) { // flexed arm emblem. k: flex
    vec2 q = p; q.y += .05;
    float fl = k;
    float upper = sdTaper(q, vec2(-.62,-.42), vec2(.38,-.4), .2, .17);
    float bic = sdEll(q-vec2(-.12,-.2+fl*.04), vec2(.3,.2+fl*.07));
    float fore = sdTaper(q, vec2(.42,-.38), vec2(.3,.38), .19, .14);
    float fist = sdBox(rot(.15)*(q-vec2(.24,.5)), vec2(.13,.11))-.09;
    float d = smin(smin(upper,bic,.08), smin(fore,fist,.06), .08);
    d = max(d, -.72-q.x);
    float crease = min(sdSeg(q, vec2(.14,-.12), vec2(.2,.05)), sdSeg(q, vec2(-.3,-.36), vec2(.05,-.33)));
    crease = min(crease, sdSeg(q, vec2(.12,.5), vec2(.3,.47)));
    vec3 col = mix(uC1, uC2, cov(-sdEll(q-vec2(-.18,-.12+fl*.05), vec2(.2,.1))));
    col = mix(col, uC2, cov(.0-sdSeg(q, vec2(.27,-.2), vec2(.22,.25))+.05)*.8);
    col = mix(col, uC0*.7, fill(crease-.018));
    col = mix(col, uC3, fill(sdEll(q-vec2(-.22,-.1+fl*.05), vec2(.08,.035))));
    float tk = 9.;
    for (int i=0;i<3;i++){ float ang = 1.7+float(i)*.5; vec2 dir=vec2(cos(ang),sin(ang)); vec2 o=vec2(-.15,-.15); tk=min(tk, sdTaper(q, o+dir*.48, o+dir*(.62+.12*fl), .04, .01)); }
    if (d < .07) ink(d, .07, col, c, a, g); else ink(tk, .03, uC2, c, a, g);
  } else if (kind==7) { // metallic clang: faceted shock polygon with glints
    float N = uA.z; float sec = TAU/N;
    float hd = r*cos(mod(an+uC.x,sec)-sec*.5);
    float R = .72; float w = .035*(1.-k)+.006;
    float m = cov(w-abs(hd-R));
    float m2 = cov(w*.4-abs(hd-R*.78))*step(.3, fract((an+uC.x)/sec*1.+.15));
    float s = u*N*2.; float i = floor(s); float fr = abs(fract(s)-.5);
    float ray = cov(.07*(1.-k)*clamp(1.-abs(r-.6)/.38,0.,1.)-fr)*step(.55,h1(i));
    float all = max(max(m,m2*.8),ray);
    c = mix(uC1, uC3, max(cov(w*.5-abs(hd-R)), ray));
    a = all*.95; g = (c*all*.5 + uC1*exp(-abs(hd-R)*14.)*.4*(1.-k))*I*edge;
  } else if (kind==8) { // the air itself sliding apart along a cut on the x axis
    float top = step(0., p.y);
    float sg = top*2.-1.;
    vec2 q = p - vec2(sg*.22, sg*.06)*ease_(k);
    float rr = length(q*vec2(1.,1.25));
    float gap = cov(abs(p.y)-.015-.03*k);
    float body = (1.-smoothstep(.2,.8,rr))*gap;
    float lip = cov(.03*(1.-abs(q.x)) - abs(q.y))*gap;
    float streak = cov(texture2D(uTex, vec2(q.y*1.5+uC.x, q.x*.3)).b-.62)*body;
    float keep = 1.-smoothstep(.4,1.,k);
    c = mix(uC1, uC3, max(lip, streak*.6));
    a = max(max(body*.22, streak*.35), lip*.95)*keep;
    g = uC1*(lip*.8+streak*.3+body*.12)*keep*I*box;
  } else { // great X. k: decay, z: reveal, w: width
    float f = -1.; float e = 0.;
    for (int j=0;j<2;j++){
      float sg = j==0 ? 1. : -1.;
      vec2 q = rot(.785*sg)*p*vec2(sg,1.);
      float n = texture2D(uTex, vec2(q.y*1.5+uC.x+sg, q.x*.4-T)).b;
      float w = uA.w*(1.-k*.9);
      vec2 b = blade(vec2(q.x*.95, q.y+(n-.5)*w*.5), w, 0.);
      float vis = step(q.x, uA.z*2.2-1.1);
      float ff = vis>.5 ? b.x : -1.;
      if (ff>f) { f=ff; e=b.y; }
    }
    a = cov(f)*.96;
    c = mix(uC0, uC1, cov(f-.015)); c = mix(c, uC2, cov(f-uA.w*.3*(1.-k))); float core = cov(f-uA.w*.6*(1.-k)); c = mix(c,uC3,core);
    g = (c*a*(.35+.5*core) + uC1*exp(-max(-f,0.)*10.)*.6*(1.-k))*I*edge;
  }
  float o = uEro.y;
  gl_FragColor = outc(c, a*o, g*o*box);
}`;
defMat('strike-card', CARD_VS, CARD_FS);

/** A graphic card. fn(f, k, dt). */
export function glyph(S, kind, o = {}) {
  const f = spawn(S, 'strike-card', null, { order: 26, depthTest: false, glow: 0.9, ...o, fn: null, delay: 0,
    a: [kind, o.k || 0, o.z || 0, o.w || 0], c: [rand(0, 9), 0, 0, 0] });
  held(f); f.held = o.life === undefined; if (f.held) f.life = 8;
  f.fn = o.fn; f.fn?.(f, 0, 0);
  return f;
}
