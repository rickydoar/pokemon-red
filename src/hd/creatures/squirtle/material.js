import * as THREE from 'three';
import { toon } from '../../shared.js';
import { RIG, BONES } from './rig.js';
const bone = (n) => BONES.find((b) => b[0] === n)[2];

const f = (v) => v.toFixed(5);
const v3 = (a) => `vec3(${a.map(f).join(',')})`;
const v2 = (a) => `vec2(${a.map(f).join(',')})`;

const PAL = {
  normal: { skin: 0x74c4ee, skinDeep: 0x4f9fe0, shell: 0xa35e36, shell2: 0xbf7a46, groove: 0x55291a, rim: 0xf6efdc, belly: 0xf3dc94, bellyLine: 0xa98448, iris: 0x7c1c34, iris2: 0xc23a48, line: 0x2a3a66, lineShell: 0x4a2418 },
  shiny: { skin: 0x78e0a8, skinDeep: 0x46bc8c, shell: 0x6f8a3c, shell2: 0x93a84c, groove: 0x34421e, rim: 0xf4f2dc, belly: 0xf1e6a0, bellyLine: 0x9c9a58, iris: 0x7c1c34, iris2: 0xc23a48, line: 0x1a4a3c, lineShell: 0x2c3818 },
};

const eyeN = new THREE.Vector3(...RIG.eyeN).normalize();
const eyeX = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), eyeN).normalize();
const eyeY = new THREE.Vector3().crossVectors(eyeN, eyeX);

const VHEAD = /* glsl */`
attribute vec4 aDat;
varying vec4 vDat; varying vec3 vBN; varying vec3 vAX; varying vec3 vAY;
`;
const VERT = /* glsl */`
vDat = aDat; vBN = normal;
#ifdef USE_SKINNING
mat3 sqM = mat3(modelViewMatrix) * mat3(skinMatrix);
#else
mat3 sqM = mat3(modelViewMatrix);
#endif
vAX = sqM[0]; vAY = sqM[1];
`;

const FHEAD = /* glsl */`
varying vec4 vDat; varying vec3 vBN; varying vec3 vAX; varying vec3 vAY;
uniform vec3 uSkin, uSkinDeep, uShell, uShell2, uGroove, uRimC, uBelly, uBellyLine, uIris, uIris2;
uniform vec4 uEye;   // lookX, lookY, blink, determined
uniform vec4 uExpr;  // happy, hurt, dizzy, closed
uniform vec4 uMouth; // open, width, smile, round
uniform vec4 uMisc;  // time, blush, surprise, glow
uniform vec3 uGlowC;
uniform float uHide;
const vec3 HC = ${v3(RIG.head)};
const vec3 EYE = ${v3(RIG.eye)};
const vec3 EN = ${v3(eyeN.toArray())}, EX = ${v3(eyeX.toArray())}, EY = ${v3(eyeY.toArray())};
const vec3 SC = ${v3(RIG.shell)};
const vec2 SAB = ${v2(RIG.shellAB)};
const vec2 SDEP = ${v2(RIG.depth)};
const vec3 TB = ${v3(RIG.tailBase)};
const vec3 HOLE_A = ${v3(bone('armL'))}, HOLE_L = ${v3(bone('legL'))}, HOLE_N = ${v3(bone('head'))}, HOLE_T = ${v3(bone('tail0'))};
const vec2 CURL = ${v2(RIG.curl)};
const vec2 SCUTE[7] = vec2[7](${RIG.scutes.map(v2).join(',')});

float gGloss = 0., gGlossP = 30., gSheen = 0., gEmit = 0., gFlat = 0., gRimK = 1.;
vec3 gBump = vec3(0.);

float aaW(float d, float w){ return 1.-smoothstep(-w, w, d); }
float sminf(float a, float b, float k){ float h = max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float smaxf(float a, float b, float k){ return -sminf(-a,-b,k); }
float seg(vec2 p, vec2 a, vec2 b){ vec2 pa=p-a, ba=b-a; return length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.)); }
float ell(vec2 p, vec2 r){ float k0=length(p/r), k1=length(p/(r*r)); return k0*(k0-1.)/max(k1,1e-4); }

// ---------- face ----------
const vec2 ES = vec2(.045, .060);
float eyeShape(vec2 e){
  // tall arch: rounded crown, straighter inner edge, flatter base
  vec2 p = e - vec2(0., -.002);
  p.x *= 1. + .10*clamp(p.y/ES.y, -1., 1.);
  float d = ell(p, vec2(ES.x, ES.y*1.04));
  return smaxf(d, -(e.y + ES.y*.93) - e.x*.08 - 6.*e.x*e.x, .026);
}
float strokeArc(vec2 e, float w, float h, float th){
  // circular arc through (-w,0),(0,h),(w,0)
  float s = h<0. ? -1. : 1.; float H = abs(h); vec2 p = vec2(abs(e.x), e.y*s);
  float R = (w*w+H*H)/(2.*H); vec2 c = vec2(0., H-R); vec2 v = p-c;
  vec2 end = vec2(w,0.);
  float d = (v.x*end.y - v.x*c.y > (v.y)*w) ? length(p-end) : abs(length(v)-R);
  return d - th*(1.-.35*clamp(p.x/w,0.,1.));
}

vec3 paintFace(vec3 col, vec3 p, float px){
  vec3 q = p - HC;
  if (q.z < -.02) return col;
  float side = q.x < 0. ? -1. : 1.;
  vec3 m = vec3(abs(p.x), p.y, p.z) - EYE;
  const vec2 EK = vec2(1.2, 1.24); // eye scale
  vec2 e = vec2(dot(m, EX), dot(m, EY));
  e *= 1. + 2.5*dot(e,e); // undo some stretch of the planar projection
  e /= EK;
  float near = step(abs(dot(m, EN)), .12);
  vec3 ink = vec3(.03, .022, .05);
  float open = uMouth.x, det = uEye.w, sur = uMisc.z;

  float az = atan(q.x, q.z);
  vec2 fc = vec2(az*.23, q.y);

  vec2 bq = (e-vec2(.03,-.075))/vec2(.036,.02);
  col = mix(col, vec3(.95,.40,.50), exp(-dot(bq,bq))*uMisc.y*near*.4);

  float special = max(max(uExpr.x, uExpr.y), max(uExpr.z, uExpr.w));
  if (near > .5 && abs(e.x) < .1 && abs(e.y) < .12) {
    float w = px/1.2;
    float blink = max(uEye.z, smoothstep(0., .6, special));
    vec2 es = e / (1. + .07*sur);
    float d = eyeShape(es);
    float lidY = mix(ES.y*1.25, -ES.y*.42, blink) - det*.036*(1.-blink);
    float curve = (es.x*es.x)*mix(9., -6., blink);
    float lid = es.y - (lidY + det*.7*es.x) + curve*(1.-det*.7);
    float low = -(es.y - (-ES.y*1.2 + det*.016 + blink*.04));
    float vis = max(d, max(lid, low));
    float show = 1.-smoothstep(.85, .98, blink);

    float ow = mix(.0024, .0058, smoothstep(-.035, .045, es.y));
    ow = max(ow, (1.-smoothstep(0.,.01,abs(lid-vis)))*(.0045+det*.003));
    float outer = aaW(vis - ow, w)*show;
    float inner = aaW(vis, w)*show;
    vec3 ec = vec3(.95,.95,1.);
    ec *= mix(.7, 1., smoothstep(0., .025, -max(lid, d)));
    vec2 lk = vec2(uEye.x*side, uEye.y)*vec2(.012,.010);
    vec2 ic = vec2(-.007, .0) + lk;
    float isc = 1.-.22*sur - .06*det;
    vec2 ir = vec2(.041, .068)*isc;
    vec2 ip = es - ic;
    float id = ell(ip, ir);
    float g = smoothstep(.02, -.045, ip.y);
    vec3 iris = mix(uIris*.3, uIris, smoothstep(.05,-.01,ip.y));
    iris = mix(iris, uIris2, smoothstep(-.012,-.03,ip.y - 8.*ip.x*ip.x));
    float cres = aaW(ell(ip-vec2(0.,-.04), vec2(.022,.009)), .005);
    iris += uIris2*cres*.3*g;
    iris = mix(iris, uIris*.4, smoothstep(-.006, -.001, id)*.75);
    ec = mix(ec, iris, aaW(id, w));
    vec2 pp = ip - vec2(-.001, .014);
    float pd = ell(pp, vec2(.0245, .041)*isc*(1.-.15*sur));
    ec = mix(ec, vec3(.018,.006,.016), aaW(pd, w*1.5));
    vec2 hp = vec2(ip.x*side, ip.y);
    float h1 = aaW(ell(hp - vec2(.009, .028-det*.012), vec2(.0125,.0135)), w);
    float h2 = aaW(length(hp - vec2(-.013, -.028)) - .0048, w);
    ec = mix(ec, vec3(1.05), max(h1, h2*.8));
    col = mix(col, ink, outer);
    col = mix(col, ec, inner);
    gFlat = max(gFlat, max(inner*.8, outer*.5));
    gEmit = max(gEmit, max(h1,h2*.6)*inner);

    float closed = smoothstep(.72, .95, blink)*(1.-smoothstep(.3,.7,special));
    col = mix(col, ink, aaW(strokeArc(e-vec2(0.,-.02), .04, -.009, .0045), w)*closed);

    float browA = (1.-smoothstep(.2,.6,special))*(1.-smoothstep(.1,.5,det));
    vec2 bq2 = e - vec2(-.004, .083+sur*.012); bq2 = mat2(.95,-.31,.31,.95)*bq2;
    float bd = strokeArc(bq2, .011, .003, .0022);
    col = mix(col, uSkinDeep*.35, aaW(bd, w)*browA*.5);

    float sp = 0.;
    if (uExpr.x > .01) sp = max(sp, aaW(strokeArc(e-vec2(0.,-.016), .038, .03, .0075), w)*smoothstep(.4,.8,uExpr.x));
    if (uExpr.y > .01) {
      vec2 c = vec2(-.03, 0.);
      float hd = min(seg(e, c, vec2(.034,.03)), seg(e, c, vec2(.034,-.027))) - .0064;
      sp = max(sp, aaW(hd, w)*smoothstep(.4,.8,uExpr.y));
    }
    if (uExpr.w > .01) sp = max(sp, aaW(strokeArc(e-vec2(0.,-.006), .04, -.016, .0055), w)*smoothstep(.4,.8,uExpr.w));
    if (uExpr.z > .01) {
      vec2 s = vec2(e.x*side, e.y);
      float r = length(s), a = atan(s.y, s.x) + uMisc.x*7.;
      float pitch = .019;
      float k = (r/pitch - a/6.2832);
      float sd = max(abs(fract(k)-.5)*pitch - .004, r-.044);
      float on = smoothstep(.4,.8,uExpr.z);
      float disc = aaW(r-.05, w)*on;
      col = mix(col, vec3(.95,.95,1.), disc);
      gFlat = max(gFlat, disc*.7);
      sp = max(sp, aaW(min(sd, abs(r-.05)-.003), w)*on);
    }
    col = mix(col, ink, sp);
    gFlat = max(gFlat, sp*.5);
  }

  vec2 fm = vec2(abs(fc.x), fc.y);
  const float MY = -.100;
  float rnd = uMouth.w;
  float nd = ell(fm - vec2(.017, MY+.034+open*.008), vec2(.0028,.0036));
  col = mix(col, uSkinDeep*.28, aaW(nd, px)*.65);

  float mw = mix(.124*uMouth.y*(1.-.25*open), .066, rnd);
  float x = fm.x, u = clamp(x/mw, 0., 1.);
  float sm = uMouth.z;
  float beak = -.0075*(1.-smoothstep(0.,.03,x))*(1.-rnd)*(1.-.6*open);
  float u2=u*u; float line = MY + beak + sm*.02*u2*(1.-rnd) + .008*u2*u2*u2*max(sm,0.)*(1.-rnd)*(1.-open);
  float H = open*mix(.075, .095, rnd);
  float prof = sqrt(max(0., 1.-u*u));
  float base = line + open*.006;
  float top = base + H*mix(.2, .5, rnd)*prof;
  float bot = base - H*mix(.9, .55, rnd)*pow(prof, mix(1.0, 1., rnd));
  float inside = max(max(fc.y-top, bot-fc.y), x-mw);
  float lw = mix(.0033, .002, u*u) + open*.0008;
  float edge = x > mw ? length(vec2(x-mw, fc.y-top)) : min(abs(fc.y-top), abs(fc.y-bot));
  vec3 mline = vec3(.025,.035,.09);
  float fill = aaW(inside, px)*smoothstep(.02,.1,open);
  float depth = clamp((top-fc.y)/max(top-bot,1e-3),0.,1.);
  vec3 mc = mix(vec3(.12,.015,.03), vec3(.34,.05,.08), depth);
  float tg = ell(vec2(fc.x, fc.y-(MY+.006-H*mix(.95,.62,rnd))), vec2(mw*.66, H*.48+1e-3));
  mc = mix(mc, mix(vec3(.9,.3,.34), vec3(.7,.18,.24), smoothstep(-.02,0.,tg)), aaW(tg, px*1.5));
  col *= 1.-.12*open*(1.-smoothstep(0.,.012,inside))*(1.-fill);
  col = mix(col, mc, fill);
  col = mix(col, mline, aaW(edge-lw, px));
  gFlat = max(gFlat, fill*.6);
  return col;
}

// ---------- shell ----------
float rimZf(vec3 q){ float u=q.x/SAB.x, v=q.y/SAB.y; return .045*u*u-.03*v; }
vec2 shellUV(vec3 q){
  vec3 d = normalize(vec3(q.x/SAB.x, q.y/SAB.y, (q.z-.06)/(SDEP.x+.06)));
  float th = acos(clamp(-d.z,-1.,1.)); float l = max(length(d.xy),1e-5);
  return d.xy/l*th*.22;
}
// returns edge distance; g = direction toward cell interior
float scute(vec2 s, out vec2 g, out float id, out float rad){
  int bi=0; float best=1e9;
  for(int i=0;i<7;i++){ vec2 d=s-SCUTE[i]; float k=dot(d,d); if(k<best){best=k;bi=i;} }
  float e=1e9; g=vec2(0.);
  for(int i=0;i<7;i++){ if(i==bi) continue; vec2 d=normalize(SCUTE[i]-SCUTE[bi]); float k=-dot(s-(SCUTE[i]+SCUTE[bi])*.5,d); e=min(e,k);
    float b=1.-smoothstep(0.,.045,k); g+=d*b*b; }
  g += (s-SCUTE[bi])*1.2;
  id=float(bi); rad=sqrt(best); return e;
}
float bellyLines(vec2 b){
  float x=abs(b.x), y=b.y;
  float y1=.125-.9*x*x, y2=.005-1.1*x*x;
  float d=abs(y-y1);
  d=min(d,abs(y-y2));
  d=min(d,max(x, y-y1));
  // lower side seams
  float sx=.085+(y2-y)*.45;
  d=min(d,max(abs(x-sx)*.92, y-y2));
  float y3=-.125-.5*x;
  d=min(d,max(abs(y-y3)*.9, x-sx));
  return d;
}

vec3 paintShell(vec3 p, float px){
  vec3 q=p-SC;
  float zr=q.z-rimZf(q);
  float isRim=aaW(vDat.z, max(px*1.5,.001));
  float isHole=0.;
  if (uHide>0.) {
    vec3 mq=vec3(abs(p.x),p.y,p.z);
    float hd=min(min(length(mq-HOLE_A-vec3(.05,.01,-.05))-.06, length(mq-HOLE_L-vec3(.05,-.04,-.05))-.065), min(length(p-HOLE_N-vec3(0.,0.,-.03))-.09, length(p-HOLE_T)-.07));
    hd=max(hd, -vDat.z);
    isHole=aaW(hd,px)*uHide;
  }
  vec3 col;
  if (zr<0.){
    vec2 s=shellUV(q), g; float id, rad;
    float e=scute(s,g,id,rad);
    float v=fract(sin(id*12.989+1.7)*437.58);
    col=mix(uShell,uShell2,clamp(.25+.5*v+.5*(1.-smoothstep(0.,.12,rad)),0.,1.));
    // faint growth ring
    col*=1.-.07*(1.-smoothstep(.0,.005,abs(e-.028)));
    col=mix(col,uShell*.62,1.-smoothstep(.004,.016,e));
    float gr=aaW(e-.0042,px);
    col=mix(col,uGroove,gr);
    gBump=vec3(g*.55,0.)*(1.-isRim);
    gGloss=.55*(1.-gr); gGlossP=26.; gSheen=1.-gr;
  } else {
    vec2 b=vec2(q.x,q.y);
    float d=bellyLines(b);
    col=uBelly*mix(.86,1.03,smoothstep(.0,.03,d));
    float ln=aaW(d-.0028,px);
    col=mix(col,uBellyLine,ln);
    vec2 gb=vec2(bellyLines(b+vec2(.002,0.))-d, bellyLines(b+vec2(0.,.002))-d)/.002;
    gBump=vec3(-gb*(1.-smoothstep(0.,.014,d))*.5,0.)*(1.-isRim);
    gGloss=.12*(1.-ln); gGlossP=18.; gSheen=.2;
  }
  vec3 rc=uRimC*mix(.9,1.,smoothstep(-.02,.02,zr+ .0));
  col=mix(col,rc,isRim);
  gGloss=mix(gGloss,.25,isRim); gGlossP=mix(gGlossP,24.,isRim); gSheen=mix(gSheen,.4,isRim);
  col=mix(col,vec3(.13,.08,.06),isHole);
  gGloss*=1.-isHole; gSheen*=1.-isHole; gRimK=1.-isHole; gBump*=1.-isHole;
  return col;
}

float tailGroove(vec2 s){
  vec2 d=s-CURL; float r=length(d); float ang=atan(d.y,d.x); float best=1e9;
  for(int k=-1;k<=2;k++){
    float t=(ang+6.2831853*float(k))/6.2831853+.62;
    if(t<0.||t>1.2) continue;
    float R=.008+.125*pow(max(t/1.2,1e-4),.85);
    float tp=smoothstep(0.,.1,t)*(1.-smoothstep(1.,1.2,t));
    best=min(best,abs(r-R)*.9+(1.-tp)*.02);
  }
  return best;
}
`;

const FRAG = /* glsl */`
vec3 sqP = vHdL;
float sqPx = max(length(fwidth(sqP))*.6, 2e-4);
vec3 sqC;
if (vDat.y > .5 && vDat.y < 1.5) sqC = paintShell(sqP, sqPx);
else {
  sqC = mix(uSkin, uSkinDeep, .35*smoothstep(.2,-.9,vBN.y));
  gGloss=.10; gGlossP=70.; gSheen=.3;
  if (vDat.y < .5) sqC = paintFace(sqC, sqP, sqPx);
  else if (vDat.y > 2.5) {
    vec3 tq=sqP-TB; float g=tailGroove(vec2(-tq.z,tq.y));
    float k=smoothstep(.03,.06,abs(tq.x));
    sqC=mix(sqC,uSkinDeep*.8,(1.-smoothstep(0.,.02,g))*k*.6);
    sqC=mix(sqC,uSkinDeep*.32,aaW(g-.004,sqPx)*k*.85);
  }
}
float sqAO = vDat.x;
sqC *= mix(vec3(.55,.55,.72), vec3(1.), smoothstep(.15,1.,sqAO));
diffuseColor.rgb = sqC;
`;

const FNORM = /* glsl */`
if (dot(gBump,gBump)>0.) { normal=normalize(normal+normalize(vAX)*gBump.x+normalize(vAY)*gBump.y); }
`;

const OUTC = /* glsl */`
{
  vec3 V=normalize(vViewPosition); vec3 N=normal;
  #if NUM_SUN_LIGHTS > 0
  vec3 L=sunLights[0].direction; vec3 LC=sunLights[0].color*RECIPROCAL_PI;
  #elif NUM_DIR_LIGHTS > 0
  vec3 L=directionalLights[0].direction; vec3 LC=min(directionalLights[0].color*RECIPROCAL_PI, vec3(1.));
  #else
  vec3 L=normalize(vec3(.4,.7,.5)); vec3 LC=vec3(.5);
  #endif
  float nl=dot(N,L);
  // gentle form gradient inside the toon bands
  outgoingLight *= mix(1., .9+.16*smoothstep(-.6,1.,nl), 1.-gFlat);
  vec3 H=normalize(L+V+vec3(0.,1e-4,0.));
  float nh=max(dot(N,H),0.);
  float keep=1.-gFlat;
  float sp=pow(nh,gGlossP);
  float spec=(smoothstep(.45,.75,sp)*.6+sp*.4)*gGloss;
  float broad=pow(nh,6.)*gSheen*.08;
  vec3 R=reflect(-V,N); vec3 wr=inverseTransformDirection(R,viewMatrix);
  float env=smoothstep(.1,.9,wr.y)*gSheen*.07;
  float fr=pow(1.-max(dot(N,V),0.),3.);
  outgoingLight += (LC*(spec+broad)*smoothstep(0.,.3,nl)*hdShadow + vec3(.8,.9,1.)*(env+fr*gSheen*.12))*keep*sqAO;
  // keep painted features readable in shadow
  vec3 flatC = diffuseColor.rgb*.95 + totalEmissiveRadiance;
  outgoingLight = mix(outgoingLight, max(flatC, outgoingLight*.8), gFlat*.6);
  outgoingLight += gEmit*.12;
  outgoingLight += uGlowC*uMisc.w*(fr*2.5+.12);
}
`;

export function makeMaterial(shiny) {
  const P = shiny ? PAL.shiny : PAL.normal;
  const c = (h) => ({ value: new THREE.Color(h) });
  const uniforms = {
    uSkin: c(P.skin), uSkinDeep: c(P.skinDeep), uShell: c(P.shell), uShell2: c(P.shell2), uGroove: c(P.groove),
    uRimC: c(P.rim), uBelly: c(P.belly), uBellyLine: c(P.bellyLine), uIris: c(P.iris), uIris2: c(P.iris2),
    uEye: { value: new THREE.Vector4(0, 0, 0, 0) }, uExpr: { value: new THREE.Vector4(0, 0, 0, 0) },
    uMouth: { value: new THREE.Vector4(0, 1, 0.6, 0) }, uMisc: { value: new THREE.Vector4(0, 0, 0, 0) }, uGlowC: c(0x60c8ff), uHide: { value: 0 },
  };
  return toon({ character: true, rim: 0.28, soft: 0.24, ramp: -0.12, shade: 0xf0f2ff, amb: 1.4, key: 'squirtle', uniforms, vhead: VHEAD, vert: VERT, fhead: FHEAD, frag: FRAG, fnorm: FNORM, outc: OUTC });
}

export function makeOutline(shiny) {
  const P = shiny ? PAL.shiny : PAL.normal;
  const m = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.BackSide });
  const u = { uL1: { value: new THREE.Color(P.line) }, uL2: { value: new THREE.Color(P.lineShell) } };
  m.userData.u = u;
  m.customProgramCacheKey = () => 'squirtle-outline';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aDat; varying float vPart;')
      .replace('#include <project_vertex>', `vPart = aDat.y;
vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.);
vec3 on = normalize(normalMatrix * objectNormal);
float dist = max(-mvPosition.z, .1);
float wpx = clamp(dist*.0022, .0012, .012);
mvPosition.xyz += on*wpx; mvPosition.z -= wpx*1.5;
gl_Position = projectionMatrix*mvPosition;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uL1, uL2; varying float vPart;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = (vPart>.5&&vPart<1.5)?uL2:uL1;');
  };
  return m;
}
