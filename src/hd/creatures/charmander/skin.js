import * as THREE from 'three';
import { toon } from '../../shared.js';

const f = (v) => (+v).toFixed(5);
const v3 = (a) => (a.isVector3 ? `vec3(${f(a.x)},${f(a.y)},${f(a.z)})` : `vec3(${f(a[0])},${f(a[1])},${f(a[2])})`);

export const PALETTES = {
  normal: { skin: 0xfa8430, skin2: 0xf06c28, belly: 0xffe6a6, belly2: 0xfbd48c, line: 0x4a160c, iris: 0x1c93b4, iris2: 0x6fe0dc, iris3: 0x0c3d63 },
  shiny: { skin: 0xfbc52c, skin2: 0xf2a81e, belly: 0xfff3cc, belly2: 0xfbe6b0, line: 0x5c3006, iris: 0x2a7ccc, iris2: 0x7ccdf4, iris3: 0x12306a },
};

function frame(n) {
  const N = new THREE.Vector3(...n).normalize();
  const R = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), N).normalize();
  return { N, R, U: new THREE.Vector3().crossVectors(N, R) };
}

function common(meta) {
  const [mcz, my0, msm, mend, mb] = meta.mouth;
  return /* glsl */`
varying vec4 vAux;
uniform vec4 uFace;  // mouth open, blush, fire glow in mouth, charge
const float MCZ=${f(mcz)}, MY0=${f(my0)}, MSM=${f(msm)}, MEND=${f(mend)}, MB=${f(mb)};
float cMouthY(float a){ float t = clamp(a/MEND,0.,1.3); return MY0+MSM*t*t; }
float cMouthA(vec3 p){ return atan(abs(p.x), p.z-MCZ+1e-6); }
`;
}

const VERT = /* glsl */`
vAux=aAux;
#ifdef USE_SKINNING
if (position.y>.6 && position.y<.8 && aAux.y<.9 && uFace.x>0.) {
  float ma=cMouthA(position); float s=(position.y-cMouthY(ma))/MB;
  if (abs(s)<.95) {
    float k=(1.-s*s)*(1.-smoothstep(.2,.8,ma/MEND));
    vec3 inward=normalize(vec3(-position.x, 0., MCZ-.06-position.z));
    mat4 sm=skinWeight.x*boneMatX+skinWeight.y*boneMatY+skinWeight.z*boneMatZ+skinWeight.w*boneMatW;
    transformed += mat3(sm)*inward*(k*.03*min(uFace.x,1.2));
  }
}
#endif
`;

function head(meta) {
  const E = frame(meta.eyeN), Nf = frame(meta.noseN);
  const T = meta.tailS;
  let tail = '';
  for (let i = 0; i < T.length - 1; i++) {
    const a = T[i], b = T[i + 1], v4 = (t) => `vec4(${t.slice(0, 4).map(f).join(',')})`, v2 = (t) => `vec2(${f(t[4])},${f(t[5])})`;
    tail += `cTailSeg(p, ${v4(a)}, ${v4(b)}, ${v2(a)}, ${v2(b)}, acc);\n`;
  }
  return common(meta) + /* glsl */`
uniform vec3 uSkin, uSkin2, uBelly, uBelly2, uLine, uIris, uIris2, uIris3;
uniform vec4 uEye;   // blink, angry, happy, hurt
uniform vec4 uEye2;  // look x, look y, wide, pupil
uniform vec4 uFire;  // world pos of flame, intensity
uniform float uGlowR;
uniform vec4 uFlash;
const vec3 EC=${v3(meta.eye)}, EN=${v3(E.N)}, ER=${v3(E.R)}, EU=${v3(E.U)};
const vec3 NC=${v3(meta.nose)}, NN=${v3(Nf.N)}, NR=${v3(Nf.R)}, NU=${v3(Nf.U)};
float gEye = 0., gGlint = 0., gIn = 0.;

float cFill(float d){ float w = clamp(fwidth(d), 1e-5, .01)*.75; return 1.-smoothstep(-w, w, d); }
float cEll(vec2 p, vec2 r){ float k0 = length(p/r), k1 = length(p/(r*r)); return k0*(k0-1.)/max(k1,1e-4); }
float cSmin(float a, float b, float k){ float h = max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float cSeg(vec2 p, vec2 a, vec2 b){ vec2 pa=p-a, ba=b-a; return length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.)); }

// The tail stripe is the intersection of the skin with a second tube tucked under the tail.
void cTailSeg(vec3 p, vec4 a, vec4 b, vec2 ta, vec2 tb, inout float acc){
  vec2 ca=a.xy+vec2(ta.y,-ta.x)*a.z*.75, cb=b.xy+vec2(tb.y,-tb.x)*b.z*.75;
  vec2 ba=cb-ca; float h=clamp(dot(p.yz-ca,ba)/dot(ba,ba),0.,1.);
  float u=mix(a.w,b.w,h);
  float r=mix(a.z,b.z,h)*(mix(1.12,1.0,u)-.9*smoothstep(.62,.92,u));
  acc=cSmin(acc, length(vec3(p.x*.92,p.yz-(ca+ba*h)))-r, .01);
}
// negative inside the cream belly
float cBelly(vec3 p, float ma){
  float x=p.x, y=p.y, z=p.z;
  // One continuous ventral region: inside a width profile and in front of a side-view boundary.
  float g=(y-.32)/.17;
  float w = .07 + .072*exp(-g*g);
  w = y>.32 ? max(w,.082) : w;
  w += .06*smoothstep(.56,.67,y);
  // rear boundary seen from the side, sweeping forward under the cheek
  float zb = mix(-.3, .02, smoothstep(.14,.36,y));
  zb = mix(zb, .05, smoothstep(.40,.56,y));
  zb += .15*pow(smoothstep(.56,.72,y),1.5);
  float d = -cSmin(w-x, z-zb, .05);
  // top boundary just under the lip
  float top = cMouthY(ma) - .004;
  d = -cSmin(-d, top-y, .015);
  if (z < .08 && y < .6) {
    float acc=1.;
    ${tail}
    float td = acc;
    td = max(td, z+.02);
    d = cSmin(d, td, .04);
  }
  return d;
}
`;
}

const FRAG = /* glsl */`{
  vec3 p = vHdL; vec3 q = vec3(abs(p.x), p.y, p.z); float side = p.x<0. ? -1. : 1.;
  float ma = cMouthA(p);
  vec3 col = mix(uSkin, uSkin2, smoothstep(.6,1.0,p.y)*.5 + smoothstep(-.1,-.6,p.z)*.5);
  float bd = cBelly(q, ma);
  bd = max(bd, (vAux.y-.3)*.1);
  bd = -cSmin(-bd, (vAux.w-.5)*.25+.004, .02);
  col = mix(col, mix(uBelly2,uBelly,smoothstep(.15,.45,p.y)), cFill(bd));

  if (p.y > .6 && vAux.y < .9) {
    // ---- mouth ----
    float s = p.y - cMouthY(ma);
    float mt = ma/MEND;
    float open = uFace.x, ok = smoothstep(.03,.25,open);
    float taper = 1.-smoothstep(.7,1.0,mt);
    float lw = .0024*(.3+.7*taper);
    float lineD = max(abs(s)-lw, (mt-1.)*.15);
    float band = MB*.97*(1.-.85*smoothstep(.55,.93,mt));
    float inD = max(abs(s)-band, (mt-.93)*.15);
    float inM = cFill(inD)*ok;
    float v = clamp(s/MB,-1.,1.);
    vec3 inner = mix(vec3(.36,.045,.05), vec3(.14,.014,.022), smoothstep(-.8,.8,v));
    float tongue = cFill(length(vec2(mt*1.7, (v+1.1)*.7))-.75);
    inner = mix(inner, mix(vec3(.95,.32,.30), vec3(.7,.16,.18), smoothstep(-.9,-.1,v)), tongue);
    float fg = length(vec2(mt*1.6, v*.55));
    inner = mix(inner, vec3(1.6,.35,.03), uFace.z*(1.-smoothstep(.3,.95,fg))*.85);
    inner = mix(inner, vec3(2.6,1.5,.3), uFace.z*(1.-smoothstep(.15,.5,fg)));
    float rimD = max(abs(s)-band-.001, (mt-.95)*.15);
    col = mix(col, uLine, max(cFill(lineD), cFill(rimD)*ok)*.92);
    col = mix(col, inner, inM); gIn = inM;

    // ---- nostrils ----
    vec3 nd = q-NC;
    if (abs(dot(nd,NN))<.03) col = mix(col, uLine*1.8, cFill(cEll(vec2(dot(nd,NR),dot(nd,NU)), vec2(.0042,.0062)))*.8);

    // ---- eyes ----
    vec3 ed=q-EC; vec2 e=vec2(dot(ed,ER), dot(ed,EU));
    if (abs(dot(ed,EN))<.09 && length(e)<.14) {
      float bl = 1.-smoothstep(0.,.04,length((e-vec2(.015,-.092))*vec2(.75,1.4)));
      col = mix(col, vec3(1.,.2,.14), bl*.4*uFace.y);
      float blink=uEye.x, angry=uEye.y, happy=uEye.z, hurt=uEye.w;
      // lean the tops slightly inward
      e = mat2(.995,-.1,.1,.995)*e;
      vec2 er = vec2(.047,.069)*(1.+uEye2.z*.07);
      vec2 ee = e; ee.x *= 1.+.10*(e.y/er.y);
      float shape = cEll(ee, er);
      float closeY = -.024;
      float ux = clamp(e.x/er.x,-1.2,1.2), bow = max(1.-ux*ux,0.);
      float ob = 1.-blink;
      float top = mix(er.y*1.1, closeY, blink) - angry*(.036 - .034*ux)*ob + bow*mix(.012,-.008,blink);
      float bot = mix(-er.y*1.1, closeY, blink) + bow*mix(-.012,-.008,blink) + (angry*.012 + happy*.03)*ob;
      float lid = max(e.y-top, bot-e.y);
      float ap = max(shape, lid);
      float vis = 1.-smoothstep(.35,.6,max(happy,hurt));
      float inside = cFill(ap)*vis*(1.-smoothstep(.88,1.,blink));
      vec3 ec = vec3(1.,.985,.96);
      float lidS = smoothstep(-.022,-.004,max(e.y-top, shape*.9+ (e.y<0.?-.1:0.)));
      ec = mix(ec, vec3(.66,.68,.82), lidS*.45);
      vec2 look = vec2(-.011 + uEye2.x*side*.008, -.005+uEye2.y*.009);
      vec2 ip = e-look; vec2 ir = vec2(.036,.057)*(1.-uEye2.z*.1);
      float id = cEll(ip, ir);
      float gy = ip.y/ir.y;
      vec3 ic = mix(uIris2, uIris, smoothstep(-.85,-.15,gy));
      ic = mix(ic, uIris3, smoothstep(-.05,.75,gy));
      ic = mix(ic, uIris3*.5, smoothstep(-.007,-.001,id));
      ec = mix(ec, ic, cFill(id));
      float pd = cEll(ip-vec2(0.,.005), vec2(.0155,.032)*uEye2.w);
      ec = mix(ec, vec3(.008,.012,.028), cFill(pd));
      vec2 gp = vec2(ip.x*side, ip.y);
      float gl = max(cFill(cEll(gp-vec2(.012,.026-angry*.012), vec2(.0105,.0145))), cFill(length(gp-vec2(-.013,-.027))-.005));
      ec = mix(ec, vec3(1.), gl);
      gGlint = gl*inside;
      float ow = mix(.0016,.006,smoothstep(-.035,.045,e.y));
      float outline = cFill(max(shape-ow, max(e.y-top-.0065, bot-e.y-.002)))*vis*(1.-smoothstep(.88,1.,blink));
      float closed = cFill(max(abs(e.y-(closeY-bow*.008))-.004*(.35+.65*bow), abs(e.x)-er.x*.92))*smoothstep(.8,.95,blink)*vis;
      col = mix(col, uLine*.4, max(outline,closed));
      col = mix(col, ec, inside); gEye = inside;
      vec2 hp = e-vec2(0.,-.032);
      float arc = max(abs(length(hp*vec2(1.,.85))-.037)-.006, -hp.y+.006);
      col = mix(col, uLine*.4, cFill(arc)*smoothstep(.35,.6,happy));
      float hd = min(cSeg(e, vec2(.03,.027), vec2(-.026,0.)), cSeg(e, vec2(.03,-.027), vec2(-.026,0.)))-.0065;
      col = mix(col, uLine*.4, cFill(hd)*smoothstep(.35,.6,hurt));
    }
  }
  col = mix(col, vec3(1.,.96,.88), step(.9, vAux.y));
  diffuseColor.rgb = col;
}`;

const OUTC = /* glsl */`{
  vec3 Vd = normalize(vViewPosition);
  vec3 wn = transformDirectionByInverseViewMatrix(normal, viewMatrix);
  vec3 aoT = mix(vec3(.70,.50,.56), vec3(1.), smoothstep(.1,.95,vAux.x));
  vec3 base = outgoingLight - totalEmissiveRadiance;
  #if NUM_SUN_LIGHTS == 0
    float lum = max(max(base.r,base.g),base.b);
    base *= 1./(1.+max(lum-1.,0.)*.6);
  #endif
  base *= aoT;
  float el = clamp(dot(base,vec3(.33))/max(dot(diffuseColor.rgb,vec3(.33)),.08), .78, 1.05);
  base = mix(base, diffuseColor.rgb*el, gEye*.85) + gGlint*.3;
  base = mix(base, diffuseColor.rgb*.95, gIn*.75);
  vec3 L = uFire.xyz - vHdW; float d2 = dot(L,L);
  float fl = uFire.w / (1.+d2/max(uGlowR*uGlowR,1e-6));
  float ndl = clamp(dot(wn, L*inversesqrt(max(d2,1e-8)))*.6+.5,0.,1.);
  base += (diffuseColor.rgb*.8+.1)*vec3(1.4,.6,.16)*fl*ndl;
  float fr = 1.-max(dot(normal,Vd),0.);
  base += vec3(1.6,.55,.08)*uFace.w*smoothstep(.55,.95,fr)*.8;
  outgoingLight = base + totalEmissiveRadiance + uFlash.rgb*uFlash.a;
}`;

export function makeSkin(meta, shiny) {
  const P = shiny ? PALETTES.shiny : PALETTES.normal;
  const c = (h) => ({ value: new THREE.Color(h) }), z = () => ({ value: new THREE.Vector4(0, 0, 0, 0) });
  const uniforms = {
    uSkin: c(P.skin), uSkin2: c(P.skin2), uBelly: c(P.belly), uBelly2: c(P.belly2), uLine: c(P.line),
    uIris: c(P.iris), uIris2: c(P.iris2), uIris3: c(P.iris3),
    uEye: z(), uEye2: { value: new THREE.Vector4(0, 0, 0, 1) },
    uFace: z(), uFire: z(), uGlowR: { value: 0.15 }, uFlash: z(),
  };
  return toon({
    character: true, rim: 0.5, ramp: -0.05, soft: 0.16, spec: 0.035, gloss: 16, shade: 0xfff4f4, amb: 1.3,
    key: 'charmander-skin', uniforms,
    vhead: 'attribute vec4 aAux;' + common(meta), vert: VERT,
    fhead: head(meta), frag: FRAG, outc: OUTC,
  });
}

// Thin inverted-hull outline, sized to match the other creatures.
export function makeOutline(meta, shiny, skin) {
  const m = new THREE.MeshBasicMaterial({ color: shiny ? 0x7a4a10 : 0x7a2a14, side: THREE.BackSide });
  m.customProgramCacheKey = () => 'charmander-outline';
  m.onBeforeCompile = (s) => {
    s.uniforms.uFace = skin.userData.u.uFace;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec4 aAux;${common(meta)}`)
      .replace('#include <project_vertex>', `${VERT}
vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.);
float wpx = clamp(max(-mvPosition.z, .1)*.0022, .0012, .012) * (aAux.y>.9 ? .5 : 1.);
mvPosition.xyz += normalize(normalMatrix * objectNormal)*wpx; mvPosition.z -= wpx*1.5;
gl_Position = projectionMatrix*mvPosition;`);
  };
  return m;
}
