import * as THREE from 'three';
import { toon } from '../../shared.js';
import { shinyOf, generatedEyes } from '../../../shiny/palette.js';

const f = (v) => (+v).toFixed(5);
const v3 = (a) => `vec3(${f(a[0] ?? a.x)},${f(a[1] ?? a.y)},${f(a[2] ?? a.z)})`;
const v2 = (a, b) => `vec2(${f(a)},${f(b)})`;
function frame(n) {
  const N = new THREE.Vector3(...n).normalize();
  const up = Math.abs(N.y) > 0.98 ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(0, 1, 0);
  const R = new THREE.Vector3().crossVectors(up, N).normalize();
  return { N, R, U: new THREE.Vector3().crossVectors(N, R) };
}

const LIB = /* glsl */`
varying vec4 vAux; varying vec4 vP0; varying vec4 vP1;
uniform vec4 uEye;   // blink, angry, happy, hurt
uniform vec4 uEye2;  // look x, look y, wide, pupil
uniform vec4 uFace;  // mouth open, blush, glow, time
uniform vec4 uFlash;
uniform vec3 uPal[9]; uniform vec3 uPal2[9]; uniform vec4 uMat[9]; // spec, glow, gradient lo, hi
uniform vec3 uIris, uIris2, uIris3, uWhite, uLine, uMouth, uTongue, uGlowC, uAO;
float gEye = 0., gGlint = 0., gIn = 0., gSpec = 0., gGlow = 0.;
float cFill(float d){ float w = clamp(fwidth(d), 1e-5, .012)*.75; return 1.-smoothstep(-w, w, d); }
float cEll(vec2 p, vec2 r){ float k0 = length(p/r), k1 = length(p/(r*r)); return k0*(k0-1.)/max(k1,1e-4); }
float cSmin(float a, float b, float k){ float h = max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float cSeg(vec2 p, vec2 a, vec2 b){ vec2 pa=p-a, ba=b-a; return length(pa-ba*clamp(dot(pa,ba)/max(dot(ba,ba),1e-8),0.,1.)); }
float cTri(vec2 p, vec2 a, vec2 b, vec2 c){ vec2 e0=b-a,e1=c-b,e2=a-c,v0=p-a,v1=p-b,v2=p-c; vec2 q0=v0-e0*clamp(dot(v0,e0)/dot(e0,e0),0.,1.),q1=v1-e1*clamp(dot(v1,e1)/dot(e1,e1),0.,1.),q2=v2-e2*clamp(dot(v2,e2)/dot(e2,e2),0.,1.); float s=sign(e0.x*e2.y-e0.y*e2.x); vec2 d=min(min(vec2(dot(q0,q0),s*(v0.x*e0.y-v0.y*e0.x)),vec2(dot(q1,q1),s*(v1.x*e1.y-v1.y*e1.x))),vec2(dot(q2,q2),s*(v2.x*e2.y-v2.y*e2.x))); return -sqrt(d.x)*sign(d.y); }
mat2 cRot(float a){ float c=cos(a), s=sin(a); return mat2(c,s,-s,c); }
float cLayer(float v){ return cFill((v-.5)*.08); }
`;

function eyeCode(E) {
  if (!E) return '';
  const F = frame(E.n), w = E.w || 0.05, h = E.h || w * 1.3, s = Math.min(w, h);
  const style = E.style || 'anime'; // anime | bead | slit | dot | glow | closed
  const iris = E.iris ?? (style === 'bead' || style === 'dot' ? 1.05 : 0.78), pup = E.pupil ?? (style === 'bead' ? 0 : 0.42);
  const lw = (E.line ?? 1) * s;
  const look = E.look || [-0.18, -0.06];
  return /* glsl */`{
    vec3 ed = ${E.single ? 'p' : 'q'} - ${v3(E.at)}; vec2 e = vec2(dot(ed, ${v3(F.R)}), dot(ed, ${v3(F.U)}));
    vec2 er = ${v2(w, h)}; const float S = ${f(s)};
    if (abs(dot(ed, ${v3(F.N)})) < ${f(E.depth || Math.max(w, h) * 1.3)} && length(e) < ${f(Math.max(w, h) * 2.2)}) {
      ${E.blush === false ? '' : `float bl = 1.-smoothstep(0., S*.9, length((e-vec2(er.x*.3,-er.y*1.3))*vec2(.75,1.4))); col = mix(col, vec3(1.,.2,.16), bl*.4*uFace.y);`}
      float blink=max(uEye.x, ${f(E.lid || 0)}*(1.-uEye2.z*.6)), angry=max(uEye.y, ${f(E.angry || 0)}), happy=uEye.z, hurt=uEye.w;
      e = cRot(${f(E.tilt || 0)})*e; er *= 1.+uEye2.z*.07;
      vec2 ee = e; ee.x *= 1.+${f(E.egg || 0)}*(e.y/er.y);
      float shape = cEll(ee, er);
      ${E.cut ? `shape = max(shape, dot(e, ${v2(-Math.sin(E.cut), Math.cos(E.cut))}) - er.y*${f(E.cutAt ?? 0.45)});` : ''}
      float closeY = -er.y*.3, ux = clamp(e.x/er.x,-1.2,1.2), bow = max(1.-ux*ux,0.), ob = 1.-blink;
      float top = mix(er.y*1.1, closeY, blink) - angry*(er.y*.55 - er.y*.5*ux)*ob + bow*er.y*mix(.15,-.12,blink);
      float bot = mix(-er.y*1.1, closeY, blink) + bow*er.y*mix(-.15,-.12,blink) + (angry*.18+happy*.4)*er.y*ob;
      float ap = max(shape, max(e.y-top, bot-e.y));
      float vis = (1.-smoothstep(.35,.6,max(happy,hurt)))*(1.-smoothstep(.88,1.,blink));
      ${style === 'closed' ? 'vis = 0.; blink = 1.;' : ''}
      float inside = cFill(ap)*vis;
      vec3 ec = uWhite;
      ec = mix(ec, uWhite*vec3(.66,.68,.82), smoothstep(-S*.45,-S*.08,max(e.y-top, e.y<0.?-1.:shape*.9))*.45);
      vec2 ip = e - er*${v2(look[0], look[1])} - vec2(uEye2.x*side, uEye2.y)*er*.16;
      vec2 ir = er*${v2(iris * (E.irisX || 1), iris * (E.irisY || 1.08))}*(1.-uEye2.z*.1);
      float id = cEll(ip, ir), gy = ip.y/ir.y;
      vec3 ic = mix(uIris2, uIris, smoothstep(-.85,-.15,gy)); ic = mix(ic, uIris3, smoothstep(-.05,.75,gy));
      ${style === 'bead' || style === 'dot' ? '' : 'ic = mix(ic, uIris3*.5, smoothstep(-S*.14,-S*.02,id));'}
      ec = mix(ec, ic, cFill(id));
      ${pup > 0 ? `ec = mix(ec, vec3(.008,.01,.02), cFill(cEll(ip-vec2(0.,ir.y*.08), ir*${v2(style === 'slit' ? pup * 0.4 : pup, style === 'slit' ? 0.85 : pup * 1.3)}*uEye2.w)));` : ''}
      vec2 gp = vec2(ip.x*side, ip.y); float gs = ${f(E.glint ?? 1)};
      float gl = gs > 0. ? max(cFill(cEll(gp-vec2(ir.x*.32, ir.y*.42-angry*ir.y*.2), vec2(ir.x*.3, ir.y*.27)*gs)), cFill(length(gp-vec2(-ir.x*.36,-ir.y*.46))-min(ir.x,ir.y)*.15*gs)) : 0.;
      ec = mix(ec, vec3(1.), gl); gGlint = gl*inside;
      float ow = mix(.035,.13,smoothstep(-er.y*.5,er.y*.65,e.y))*${f(lw)};
      float outline = cFill(max(shape-ow, max(e.y-top-${f(lw * 0.14)}, bot-e.y-${f(lw * 0.045)})))*vis;
      float closed = cFill(max(abs(e.y-(closeY-bow*er.y*.12))-S*.085*(.35+.65*bow), abs(e.x)-er.x*.92))*smoothstep(.8,.95,blink)*(1.-smoothstep(.35,.6,max(happy,hurt)));
      col = mix(col, uLine*.4, max(outline,closed));
      ${style === 'glow' ? 'ec = mix(uIris, uIris2, 1.-smoothstep(0.,1.,length(e/er)))*2.2;' : ''}
      col = mix(col, ec, inside); gEye = inside;
      float R = er.x*.8; vec2 hp = e-vec2(0.,-R*.8);
      col = mix(col, uLine*.4, cFill(max(abs(length(hp*vec2(1.,.85))-R)-S*.13, -hp.y+R*.15))*smoothstep(.35,.6,happy));
      float hd = min(cSeg(e, vec2(R*.8,R*.75), vec2(-R*.7,0.)), cSeg(e, vec2(R*.8,-R*.75), vec2(-R*.7,0.)))-S*.14;
      col = mix(col, uLine*.4, cFill(hd)*smoothstep(.35,.6,hurt));
    }
  }`;
}

function mouthCode(M) {
  if (!M || M.none) return '';
  const F = frame(M.n), w = M.w || 0.06, open = M.open || w * 0.7, lw = M.line || Math.max(0.0022, w * 0.045);
  const wrap = M.wrap; // wrap around a vertical axis at z = wrap
  return /* glsl */`{
    ${wrap !== undefined ? `vec2 m = vec2(atan(p.x, p.z-(${f(wrap)})+1e-6)*${f(M.at[2] - wrap)}, p.y-${f(M.at[1])}); float md = p.z < ${f(wrap - 0.02)} ? 9. : 0.;`
      : `vec3 mo = p-${v3(M.at)}; vec2 m = vec2(dot(mo, ${v3(F.R)}), dot(mo, ${v3(F.U)})); float md = abs(dot(mo, ${v3(F.N)}));`}
    const float MW=${f(w)}, MO=${f(open)};
    if (md < ${f(M.depth || w * 1.2)} && abs(m.x) < MW*1.3 && abs(m.y) < MO*2.+MW) {
      float t = clamp(abs(m.x)/MW, 0., 1.3);
      float curve = ${f(M.smile ?? w * 0.3)}*(1.-uEye.y*${f(M.frown ?? 1.3)})*t*t;
      ${M.cat ? `curve += ${f(M.cat)}*(1.-smoothstep(0.,.5,t)) - ${f(M.cat * 0.3)};` : ''}
      float s = m.y-curve;
      float op = max(uFace.x, ${f(M.rest || 0)});
      float prof = sqrt(max(1.-t*t,0.));
      float lo = -MO*op*prof, hi = MO*op*.18*prof;
      float inD = max(max(lo-s, s-hi), (t-1.)*MW);
      float ok = smoothstep(.02,.15,op);
      float lineD = max(abs(s)-${f(lw)}*(1.-.7*smoothstep(.6,1.,t)), (t-1.)*MW);
      float v = clamp((s-lo)/max(hi-lo,1e-4),0.,1.);
      vec3 inner = mix(uMouth*1.5, uMouth*.6, v);
      inner = mix(inner, uTongue, cFill(length(vec2(m.x/MW*1.1, (v+.05)*1.3))-.75));
      ${M.teeth ? `inner = mix(inner, vec3(.95,.93,.88), step(${f(1 - M.teeth)}, v));` : ''}
      ${M.fangs ? `float fx = abs(m.x)/MW-${f(M.fangs)}; inner = mix(inner, vec3(.95,.93,.88), cFill(max(abs(fx)*.9-(v-.55)*.35, .55-v)*.05));` : ''}
      col = mix(col, uLine, max(${M.hidden ? '0.' : 'cFill(lineD)'}, cFill(inD-${f(lw)})*ok)*.92);
      float inM = cFill(inD)*ok; col = mix(col, inner, inM); gIn = inM;
      ${M.fang ? `vec2 fp = vec2(abs(m.x)/MW-${f(M.fang)}, s/MW); float fd = cTri(fp, vec2(-.13,0.), vec2(.13,0.), vec2(0.,-.3))*MW; col = mix(col, uLine, cFill(fd-${f(lw * 0.7)})*(1.-ok)); col = mix(col, vec3(.95,.93,.88), cFill(fd)*(1.-ok));` : ''}
    }
  }`;
}

const OUTC = /* glsl */`{
  vec3 Vd = normalize(vViewPosition);
  vec3 base = outgoingLight - totalEmissiveRadiance;
  #if NUM_SUN_LIGHTS == 0
    float lum = max(max(base.r,base.g),base.b); base *= 1./(1.+max(lum-1.,0.)*.6);
  #endif
  base *= mix(uAO, vec3(1.), smoothstep(.1,.95,vAux.x));
  #if NUM_SUN_LIGHTS > 0
    vec3 L = sunLights[0].direction;
  #elif NUM_DIR_LIGHTS > 0
    vec3 L = directionalLights[0].direction;
  #else
    vec3 L = normalize(vec3(.4,.7,.5));
  #endif
  if (gSpec > 0.) { float sp = pow(max(dot(normal, normalize(L+Vd)),0.), 40.); base += vec3(1.) * smoothstep(.4,.6,sp) * gSpec * (1.-gEye); }
  float el = clamp(dot(base,vec3(.33))/max(dot(diffuseColor.rgb,vec3(.33)),.08), .78, 1.05);
  base = mix(base, diffuseColor.rgb*el, gEye*.85) + gGlint*.3;
  base = mix(base, diffuseColor.rgb*.95, gIn*.75);
  base = mix(base, diffuseColor.rgb*(1.2+gGlow), clamp(gGlow,0.,1.)*(1.-gEye));
  float fr = 1.-max(dot(normal,Vd),0.);
  base += uGlowC*uFace.z*smoothstep(.5,.95,fr)*.9;
  outgoingLight = base + totalEmissiveRadiance + uFlash.rgb*uFlash.a;
}`;

const cache = new Map();
function code(def, S, nl) {
  if (cache.has(def.id)) return cache.get(def.id);
  let layers = '';
  for (let i = 0; i < S.layers.length; i++) {
    const ch = `vP${i >> 2}.${'xyzw'[i & 3]}`;
    layers += `{ float k = cLayer(${ch}); col = mix(col, mix(uPal2[${i + 1}], uPal[${i + 1}], smoothstep(uMat[${i + 1}].z, uMat[${i + 1}].w, p.y)), k); gSpec = mix(gSpec, uMat[${i + 1}].x, k); gGlow = mix(gGlow, uMat[${i + 1}].y, k); }\n`;
  }
  const c = {
    fhead: LIB + (def.glslHead || ''),
    frag: `{
  vec3 p = vHdL; vec3 q = vec3(abs(p.x), p.y, p.z); float side = p.x<0. ? -1. : 1.;
  vec3 col = mix(uPal2[0], uPal[0], smoothstep(uMat[0].z, uMat[0].w, p.y)); gSpec = uMat[0].x; gGlow = uMat[0].y;
  ${layers}
  ${def.glsl || ''}
  if (vAux.y > .5) { ${mouthCode(S.face.mouth)} ${eyeCode(S.face.eyes)} ${def.glslFace || ''} }
  diffuseColor.rgb = col;
}`,
  };
  cache.set(def.id, c); return c;
}

export function makeSkin(def, S, nl, shiny) {
  const C = (h) => new THREE.Color(h), z = () => ({ value: new THREE.Vector4() });
  const pal = [], pal2 = [], mat = [];
  const look = shiny ? shinyOf(def) : null, over = look ? look.pal : {};
  const entries = [['base', def.base], ...S.layers.map((k) => [k, def.colors[k]])];
  for (let i = 0; i < 9; i++) {
    let [k, e] = entries[i] || ['', 0]; e = typeof e === 'object' ? e : { c: e };
    let o = over[k]; if (o !== undefined) e = { ...e, c2: undefined, ...(typeof o === 'object' ? o : { c: o }) };
    pal.push(C(e.c)); pal2.push(C(e.c2 ?? e.c)); mat.push(new THREE.Vector4(e.spec || 0, e.glow || 0, e.lo ?? 0, e.hi ?? 1));
  }
  const E = { ...(S.face.eyes || {}), ...(look ? look.eyes || (look.generated ? generatedEyes(S.face.eyes, def) : null) : null) }, M = S.face.mouth || {};
  const iris = C(E.color ?? 0x6a3a20);
  const u = {
    uPal: { value: pal }, uPal2: { value: pal2 }, uMat: { value: mat },
    uIris: { value: iris }, uIris2: { value: E.color2 !== undefined ? C(E.color2) : iris.clone().lerp(C(0xffffff), 0.35) }, uIris3: { value: E.color3 !== undefined ? C(E.color3) : iris.clone().multiplyScalar(0.3) },
    uWhite: { value: C(E.white ?? 0xfffcf6) }, uLine: { value: C(look?.line ?? def.line ?? 0x3a1c18) }, uMouth: { value: C(M.inside ?? 0x8a2a30) }, uTongue: { value: C(M.tongue ?? 0xf08a88) },
    uGlowC: { value: C(look?.glow ?? def.glow ?? 0xfff0c0) }, uAO: { value: C(look?.ao ?? def.ao ?? 0xc8a0b0) },
    uEye: z(), uEye2: { value: new THREE.Vector4(0, 0, 0, 1) }, uFace: z(), uFlash: z(),
  };
  return toon({
    character: true, rim: 0.5, ramp: -0.05, soft: 0.16, spec: 0.03, gloss: 16, shade: 0xfff4f4, amb: 1.3, ...(def.shade || {}), ...(look?.shade !== undefined ? { shade: look.shade } : {}),
    key: 'kit-' + def.id, uniforms: u,
    vhead: 'attribute vec4 aAux; attribute vec4 aP0; attribute vec4 aP1; varying vec4 vAux; varying vec4 vP0; varying vec4 vP1;',
    vert: 'vAux=aAux; vP0=aP0; vP1=aP1;', fhead: code(def, S, nl).fhead, frag: code(def, S, nl).frag, outc: OUTC,
  });
}

const outlines = new Map();
export function makeOutline(def, shiny) {
  const key = def.id + (shiny ? 's' : '');
  if (outlines.has(key)) return outlines.get(key);
  const look = shiny ? shinyOf(def) : null, line = look ? look.outline : def.outline;
  const b = (look && look.pal.base) || def.base, c = new THREE.Color(line ?? (typeof b === 'object' ? b.c : b));
  if (line === undefined) c.multiplyScalar(0.22);
  const m = new THREE.MeshBasicMaterial({ color: c, side: THREE.BackSide });
  m.customProgramCacheKey = () => 'kit-outline';
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.);
float wpx = clamp(max(-mvPosition.z, .1)*.0022, .0012, .012);
mvPosition.xyz += normalize(normalMatrix * objectNormal)*wpx; mvPosition.z -= wpx*1.5;
gl_Position = projectionMatrix*mvPosition;`);
  };
  outlines.set(key, m); return m;
}
