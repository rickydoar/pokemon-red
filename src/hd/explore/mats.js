import * as THREE from 'three';
import { toon, shader, U, GLSL } from '../shared.js';
import { getMaterials } from '../nature/materials.js';
import { getAtlas } from '../nature/atlas.js';
import { getAtlas2 } from '../nature/atlas2.js';
import { LIGHT_GLSL } from '../cave/light.js';

// Three shared materials draw every hiding spot. Each spot owns one row of a float texture holding
// its transforms and animation state, so shaking, opening and fading never touch vertex buffers.

export const SLOTS = 128, TEXELS = 12;

export function createSlots() {
  const data = new Float32Array(SLOTS * TEXELS * 4);
  const tex = new THREE.DataTexture(data, TEXELS, SLOTS, THREE.RGBAFormat, THREE.FloatType);
  tex.needsUpdate = true;
  const free = Array.from({ length: SLOTS }, (_, i) => SLOTS - 1 - i);
  return {
    u: { value: tex },
    take: () => (free.length ? free.pop() : -1),
    give: (i) => { if (i >= 0) { data.fill(0, i * TEXELS * 4, (i + 1) * TEXELS * 4); free.push(i); tex.needsUpdate = true; } },
    set(i, k, x, y, z, w) { const o = (i * TEXELS + k) * 4; data[o] = x; data[o + 1] = y; data[o + 2] = z; data[o + 3] = w; },
    mat(i, k, m) { const e = m.elements, o = (i * TEXELS + k) * 4; for (let r = 0; r < 3; r++) { data[o + r * 4] = e[r]; data[o + r * 4 + 1] = e[4 + r]; data[o + r * 4 + 2] = e[8 + r]; data[o + r * 4 + 3] = e[12 + r]; } },
    flush() { tex.needsUpdate = true; },
  };
}

// Row layout: 0-2 body, 3-5 moving part, 6 origin + scale, 7 rustle / glow / spread / seed,
// 8 cut / push / shadow offset / glint, 9 moss color + wind, 10 glint position + size, 11 tint + fade.
const SLOT_V = /* glsl */`
attribute vec2 aX; uniform highp sampler2D uSlots;
mat4 xM; vec4 xO, xA, xB, xC, xT;
vec4 xF(int k){ return texelFetch(uSlots, ivec2(k, int(aX.x+.5)), 0); }
mat4 xMat(int k){ vec4 a = xF(k), b = xF(k+1), c = xF(k+2); return mat4(a.x,b.x,c.x,0., a.y,b.y,c.y,0., a.z,b.z,c.z,0., a.w,b.w,c.w,1.); }
void xLoad(){
  xM = xMat(mod(aX.y, 2.) > .5 ? 3 : 0);
  xO = xF(6); xA = xF(7); xB = xF(8); xC = xF(9); xT = xF(11);
}
`;

const CUT = /* glsl */`
float xCut(vec3 w, float rs){
  if (rs <= 0. || uCut.w <= 0. || dot(uCut.xyz,uCut.xyz) == 0.) return 1.;
  vec3 ax = uCut.xyz-cameraPosition; float L = length(ax); if (L < .01) return 1.; ax /= L;
  vec3 r = w-cameraPosition; float t = dot(r,ax);
  float rad = mix(2.4, 1.6, clamp(t/L,0.,1.))*rs;
  float k = smoothstep(rad*.7, rad*1.9, length(r-ax*t));
  k = mix(k, 1., smoothstep(L-1.6, L-.2, t));
  k = min(k, smoothstep(.8*rs, 2.6*rs, length(r)));
  return mix(1., k, clamp(uCut.w,0.,1.));
}
`;

// ---------- foliage ----------
let atlas;
function combinedAtlas() {
  if (atlas) return atlas;
  const a = getAtlas().mipmaps, b = getAtlas2().mipmaps;
  const mips = a.slice(1).map((m) => {
    const w = m.width, row = w * 4, d = new Uint8Array(row * 2 * w);
    let o = b[0]; for (const l of b) if (l.width >= w) o = l;
    const ow = o.width, k = ow / w, S = o.data;
    for (let y = 0; y < w; y++) {
      d.set(m.data.subarray(y * row, y * row + row), y * row * 2);
      const fy = Math.max(0, (y + 0.5) * k - 0.5), y0 = fy | 0, y1 = Math.min(ow - 1, y0 + 1), ty = fy - y0;
      for (let x = 0; x < w; x++) {
        const fx = Math.max(0, (x + 0.5) * k - 0.5), x0 = fx | 0, x1 = Math.min(ow - 1, x0 + 1), tx = fx - x0;
        const i00 = (y0 * ow + x0) * 4, i10 = (y0 * ow + x1) * 4, i01 = (y1 * ow + x0) * 4, i11 = (y1 * ow + x1) * 4, q = y * row * 2 + row + x * 4;
        for (let c = 0; c < 4; c++) d[q + c] = (S[i00 + c] * (1 - tx) + S[i10 + c] * tx) * (1 - ty) + (S[i01 + c] * (1 - tx) + S[i11 + c] * tx) * ty;
      }
    }
    return { data: d, width: w * 2, height: w };
  });
  atlas = new THREE.DataTexture(mips[0].data, mips[0].width, mips[0].height, THREE.RGBAFormat, THREE.UnsignedByteType);
  atlas.mipmaps = mips; atlas.generateMipmaps = false; atlas.minFilter = THREE.LinearMipmapLinearFilter; atlas.magFilter = THREE.LinearFilter;
  atlas.anisotropy = 4; atlas.needsUpdate = true;
  return atlas;
}

const LEAF_V = /* glsl */`
attribute vec4 aQ; attribute vec4 aD; attribute vec4 aC;
#define instanceMatrix xM
#define instanceColor xT.rgb
#define aI vec4(xA.w, max(xB.x, .01), 0., xB.z)
vec3 natLeaf(out vec3 off, out vec3 w0){
  w0 = (xM*vec4(position,1.)).xyz;
  float sc = xO.w*xT.a, ph = aQ.z*6.283;
  vec3 R = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 Up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  float t = uTime + xA.w*20.;
  float fl = sin(t*2.3 + aQ.z*40.)*.06*xC.a + sin(t*23.+ph*5.)*.22*xA.x;
  vec2 q = mat2(cos(fl), sin(fl), -sin(fl), cos(fl))*aQ.xy;
  off = (R*q.x + Up*q.y)*sc;
  float sw = aQ.w*sc;
  // wind
  float g = hdGust(xO.xz), ws = min(uWind.z, 1.5)*xC.a; vec2 d = uWind.xy;
  float osc = sin(t*1.3 + xO.x*.3)*.5 + sin(t*2.1 + xO.z*.2)*.25;
  vec2 wo = d*(.25*ws + g*1.1 + osc*(.25*ws+.5*g)) + vec2(-d.y,d.x)*sin(t*.9+xO.x)*.2*ws;
  vec3 r = vec3(wo.x, -g*.15, wo.y)*sw + vec3(sin(t*3.1+ph*3.+w0.x), sin(t*3.7+ph*5.+w0.z)*.7, cos(t*2.9+ph*7.+w0.y))*.05*(.35*ws+g)*min(sw*1.5,1.);
  r *= xC.a;
  // actors brushing past
  if (xB.y > 0.) for (int i=0;i<4;i++){ vec4 p = uPushers[i]; if (p.w<=0.) continue; vec2 e = w0.xz-p.xz; float l = length(e); float k = (1.-smoothstep(p.w*.3, p.w+.3, l))*step(abs(w0.y-p.y), 2.5)*sw*xB.y; r.xz += e/max(l,1e-3)*k; r.y -= k*.5; }
  // rustle and parting
  float give = clamp(aQ.w*9., .25, 1.3);
  r += vec3(sin(t*19.+ph*7.), sin(t*23.+ph*3.)*.6, cos(t*17.+ph*11.))*.07*xA.x*give*sc;
  if (xA.z > 0.) { vec2 e = w0.xz-xO.xz; float l = length(e); vec2 o = l > .02 ? e/l : vec2(cos(ph), sin(ph)); float k = xA.z*give*sc; r.xz += o*k*.42; r.y -= k*.16; }
  w0 += r*step(.001, xA.z);
  return w0 + off + r*(1.-step(.001, xA.z));
}
`;

function leafMat(slots, cave) {
  const src = getMaterials().leaf;
  const m = new THREE.MeshLambertMaterial({ map: combinedAtlas(), side: THREE.DoubleSide, alphaTest: 0.5, alphaToCoverage: src.alphaToCoverage });
  m.shadowSide = THREE.DoubleSide;
  const leafU = { value: new THREE.Vector4(1, 0.7, 0, 0) };
  m.customProgramCacheKey = () => 'xleaf' + (cave ? 'c' : '');
  m.onBeforeCompile = (s, r) => {
    src.onBeforeCompile(s, r);
    s.uniforms.uSlots = slots.u; s.uniforms.uLeaf = leafU;
    let v = s.vertexShader;
    const a = v.indexOf('attribute vec4 aQ;'), b = v.indexOf('// 1 = fully visible');
    v = v.slice(0, a) + SLOT_V + LEAF_V + v.slice(b);
    v = v.replace(/void main\(\)\s*\{/, 'void main(){ xLoad();')
      .replace('if (uLeaf.x > .5 && uCut.w > 0. && dot', 'if (xB.x > 0. && uCut.w > 0. && dot')
      .replace('else if (uLeaf.x > .5 && uCut.w > 0.)', 'else if (xB.x > 0. && uCut.w > 0.)')
      .replace('uniform vec4 uLeaf;', 'uniform vec4 uLeaf; varying float vXG;')
      .replace('vD = aD;', 'vD = aD; vXG = xA.y;');
    s.vertexShader = v;
    let f = s.fragmentShader.replace('uniform vec4 uLeaf;', 'uniform vec4 uLeaf; varying float vXG;' + (cave ? LIGHT_GLSL : ''));
    const glow = cave
      ? `{ vec3 B = cvBaked(vHdW, N); outgoingLight = alb*(B*1.1 + vec3(.10,.12,.2)) + alb*(vC.a > 1.05 ? (vC.a-1.)*(1.+vXG)*(.85+.15*sin(uTime*1.7+vHdW.x*3.)) : vXG*.25); }`
      : `outgoingLight += alb*vXG*.35;`;
    f = f.replace('#if NUM_SUN_LIGHTS > 0\nif (uHdB.z < .5)', glow + '\n#if NUM_SUN_LIGHTS > 0\nif (uHdB.z < .5)');
    s.fragmentShader = f;
    if (cave) Object.assign(s.uniforms, cave);
  };
  return m;
}

function depthMat(key, slots, head, body) {
  const m = new THREE.MeshDepthMaterial();
  m.customProgramCacheKey = () => key;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, { uSlots: slots.u });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${GLSL}\n${SLOT_V}\n${head}`)
      .replace(/void main\(\)\s*\{/, 'void main(){ xLoad();')
      .replace('#include <project_vertex>', `vec3 nOff, nW0; ${body} vec4 mvPosition = viewMatrix*vec4(xW,1.); gl_Position = aX.y > 1.5 ? vec4(2.,2.,2.,1.) : projectionMatrix*mvPosition;`);
  };
  return m;
}

// ---------- solids ----------
const SOLID_FRAG = /* glsl */`
  if (vXC > 0.) { float ck = xCut(vHdW, vXC); if (ck < .999 && hdIGN(gl_FragCoord.xy) >= ck) discard; }
  vec2 bu = vUv2; vec3 N = normalize(vN); vec3 base = diffuseColor.rgb; vec3 bc = base;
  float st = floor(vS.x+.5), glow = vS.w, spec = 0., seed = vXA.z;
  float n1 = texture2D(uNoise, vec2(bu.x*.9+seed, bu.y*.22)).r;
  float n2 = texture2D(uNoise, vec2(bu.x*1.7+.3, bu.y*.35+seed)).a;
  vec3 Vw = normalize(cameraPosition-vHdW);
  if (st < .5) {
    bc = base*(.95+.1*n2);
  } else if (st < 1.5) {
    float groove = smoothstep(.36,.46,n1*.7+n2*.3);
    bc = base*mix(.72,1.08,groove)*(.92+.2*n2)*mix(vec3(.8,.85,1.05), vec3(1.), groove);
  } else if (st < 2.5) {
    vec3 bw = abs(N)+1e-3; bw *= bw; bw /= (bw.x+bw.y+bw.z);
    vec3 q = vHdL+seed*7.;
    vec4 t1 = texture2D(uNoise, q.zy*.3)*bw.x + texture2D(uNoise, q.xz*.3)*bw.y + texture2D(uNoise, q.xy*.3)*bw.z;
    vec4 t2 = texture2D(uNoise, q.xz*.9+q.y*.31);
    bc = base*(.9+.2*t1.r)*mix(vec3(.92,.94,1.04), vec3(1.05,1.02,.97), smoothstep(-.3,.8,N.y))*(1.+bu.x*.16);
    bc *= .96+.07*smoothstep(.4,.6,texture2D(uNoise, vec2(q.x*.05+q.z*.05, q.y*.8+t1.r*.1)).g);
    float mv = (bu.y - .62)*2. + (vS.z-.42)*1.6 + (t1.g-.5)*1.1 + (t2.a-.5)*.35;
    float moss = smoothstep(.0,.08,mv)*step(.01,vS.z);
    bc = mix(bc, mix(vMoss*.42, vMoss*1.05, smoothstep(.3,.8,t1.r*.7+t2.r*.4)), moss);
  } else if (st < 3.5) {
    // sawn planks: long grain and a few knots
    float g1 = texture2D(uNoise, vec2(bu.x*2.2, bu.y*.18)).r, g2 = texture2D(uNoise, vec2(bu.x*5., bu.y*.5)).a;
    float line = smoothstep(.55,.62,g1*.75+g2*.25);
    bc = base*(.9+.16*g2)*mix(1.,.8,line);
  } else if (st < 4.5) {
    float r = length(bu) + (texture2D(uNoise, bu*.8).r-.5)*.12;
    bc = base*mix(1.05,.8,smoothstep(.55,.9,sin(r*34.))*.7)*mix(.85,1.,smoothstep(0.,.3,r));
  } else if (st < 5.5) {
    bc = base;
  } else if (st < 6.5) {
    vec4 mt = texture2D(uNoise, vHdL.xz*1.6+vHdL.y*.9);
    bc = base*mix(.88,1.1,smoothstep(.2,.8,mt.b*.4+mt.r*.6));
  } else if (st < 7.5) {
    vec2 gq = vec2(bu.x*7.5, bu.y*9.-.6); gq.x += mod(floor(gq.y),2.)*.5;
    vec2 cell = vec2(mod(floor(gq.x),9.), floor(gq.y)), f = fract(gq)-.5;
    float h = hdHash(cell+floor(seed*20.));
    f -= (vec2(h, fract(h*7.3))-.5)*.3;
    float sp = (1.-smoothstep(.24,.28,length(f)/(.7+.5*fract(h*3.1))))*step(.2,fract(h*5.7))*step(0.,gq.y);
    bc = mix(base*(.95+.1*n2), glow > 0. ? vec3(.85,1.,.95) : vec3(.95,.88,.75), sp);
    glow *= 1.+sp*.8; spec = .25;
  } else if (st < 8.5) {
    // shell: growth bands across the ribs
    float band = smoothstep(.3,.8,sin(bu.y*26.+n1*1.5));
    bc = mix(base, base*vec3(.86,.72,.7), band*.55)*(.95+.1*n2); spec = .3;
  } else if (st < 9.5) {
    vec4 mt = texture2D(uNoise, vHdL.xz*1.3+vHdL.y*.7+seed);
    vec4 mt2 = texture2D(uNoise, vHdL.xz*4.1+vHdL.y*2.);
    bc = base*mix(.78,1.14,smoothstep(.25,.75,mt.r*.6+mt2.a*.4))*mix(.9,1.08,smoothstep(.5,.7,mt.b));
  } else if (st < 10.5) {
    bc = base*(.9+.2*n2); spec = .7;
  } else if (st < 11.5) {
    float wv = sin(bu.x*160.)*sin(bu.y*160.);
    bc = base*(.92+.12*n2+.03*wv);
  } else if (st < 12.5) {
    bc = base*mix(.78,1.05,smoothstep(-.3,.6,sin(bu.x*150.)));
  } else {
    bc = base; spec = .9;
  }
  if (vS.z > .01 && abs(st-2.) > .5) {
    vec3 bw = abs(N)+1e-3; bw *= bw; bw /= bw.x+bw.y+bw.z;
    vec3 q = vHdL*.6 + seed*3.7;
    vec4 mt = texture2D(uNoise, q.zy*vec2(1.,.6))*bw.x + texture2D(uNoise, q.xz)*bw.y + texture2D(uNoise, q.xy*vec2(1.,.6))*bw.z;
    vec3 q2 = q*1.25+.31;
    float clump = texture2D(uNoise, q2.zy).b*bw.x + texture2D(uNoise, q2.xz).b*bw.y + texture2D(uNoise, q2.xy).b*bw.z;
    float mv = vS.z*(.55+max(N.y,0.)*1.1) - .62 + (mt.r-.5)*.8 + (clump-.55)*.3 + (mt.a-.5)*.12;
    bc *= 1.-.25*smoothstep(-.08,0.,mv);
    vec3 mc = mix(vMoss*.4, vMoss, smoothstep(.1,1.1,clump*.3+mt.g*.45+max(N.y,0.)*.3+smoothstep(0.,.4,mv)*.15));
    bc = mix(bc, mc, smoothstep(0.,.07,mv));
  }
  float ao = vS.y;
  diffuseColor.rgb = bc*mix(.45,1.,ao);
`;

const SOLID_OUT = (cave) => /* glsl */`
  {
  float ndv = max(dot(N,Vw),0.), fr = 1.-ndv;
  float pulse = .85+.15*sin(uTime*1.6+seed*30.);
  ${cave ? `vec3 B = cvBaked(vHdW, N);
  vec3 alb = diffuseColor.rgb;
  outgoingLight = outgoingLight*uCvKey*1.15 + mix(alb, vec3(dot(alb,vec3(.333))), .2)*B*mix(1., .5+.5*hdShadow, .5) + alb*vec3(.07,.08,.13);
  outgoingLight += (B*.8+uAmbSky*.25)*smoothstep(.55,.95,fr)*.25;` : ''}
  outgoingLight *= mix(.75,1.,ao);
  if (spec > 0.) {
    vec3 H = normalize(Vw+uSunDir);
    float s = smoothstep(.4,.6,pow(max(dot(N,H),0.), 36.));
    outgoingLight += (base*.5+.5)*uSunCol*s*spec*.5*hdShadow + (base*.6+.2)*uAmbSky*fr*fr*spec*.5;
  }
  if (abs(st-5.) < .5) {
    // crystal: uv = (across face -1..1, height 0..1)
    float h = bu.y, u = bu.x;
    vec3 sat = base*base*1.6;
    vec3 deep = sat*.3 + vec3(.01,.01,.05), mid = mix(base,sat,.6)*1.05, hot = mix(base, vec3(1.), .35)*2.;
    vec3 R = refract(-Vw, N, .7);
    float inner = texture2D(uNoise, (vHdL+R*.6).xy*.9+R.z*.3+seed).g;
    float facet = hdHash(floor(N.xz*5.)+floor(N.y*3.));
    vec3 c = mix(deep, mid, smoothstep(-.1,.75,h+(inner-.5)*.5));
    c *= .7+.6*facet;
    c += hot*smoothstep(.55,.95,inner)*.35*h;
    c = mix(c, hot, smoothstep(.7,1.,h)*.55);
    c += hot*smoothstep(.72,1.,abs(u))*.45;
    c += mix(base,vec3(1.),.5)*pow(fr,2.5)*.9;
    float sweep = smoothstep(.08,0.,abs(fract(h*.6-uTime*.12+seed)-.5));
    c += hot*sweep*.25;
    c *= glow*pulse*(1.+vXA.y*.8);
    ${cave ? 'outgoingLight = c;' : 'outgoingLight = mix(outgoingLight*.8, c, .62) + c*.25;'}
  } else if (glow > 0.) {
    outgoingLight += (base*.7+.05)*glow*pulse*(.6+.5*fr*fr)*(1.+vXA.y);
  }
  outgoingLight += base*vec3(1.,.9,.7)*vXA.y*(.12+.5*fr*fr);
  }
`;

function solidMat(slots, cave) {
  const m = toon({
    vertexColors: true, key: 'xsolid' + (cave ? 'c' : ''), ramp: 0.02, soft: 0.2, rim: 0.12, shade: 0xd8dcf4, amb: 1.22,
    uniforms: { uSlots: slots.u, ...(cave || {}) },
    vhead: SLOT_V + 'attribute vec4 aS; varying vec4 vS; varying vec2 vUv2; varying vec3 vN; varying vec3 vXA; varying vec3 vMoss; varying float vXC;',
    vnorm: 'xLoad(); objectNormal = normalize(mat3(xM)*normal);',
    vert: 'transformed = (xM*vec4(position,1.)).xyz; vS = aS; vUv2 = uv; vN = normalize(mat3(xM)*normal); vXA = vec3(xA.x, xA.y, xA.w); vMoss = xC.rgb; vXC = xB.x*.8;',
    fhead: CUT + (cave ? LIGHT_GLSL : '') + 'varying vec4 vS; varying vec2 vUv2; varying vec3 vN; varying vec3 vXA; varying vec3 vMoss; varying float vXC;',
    frag: SOLID_FRAG, outc: SOLID_OUT(cave),
  });
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    prev(s, r);
    s.fragmentShader = s.fragmentShader.replace('float lit = ramp * mix(.72, 1., soft) * hdShadow;', 'hdShadow = mix(.5, 1., hdShadow); ramp = mix(ramp, smoothstep(-.6,.6,nl), .4); float lit = ramp * mix(.72, 1., soft) * hdShadow;');
  };
  return m;
}

// ---------- halos, contact shadows and glints in one premultiplied pass ----------
function fxMat(slots, cave) {
  return shader({
    uniforms: { uSlots: slots.u }, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, vertexColors: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    vertexShader: SLOT_V + /* glsl */`
      attribute vec4 color; attribute vec4 aF; varying vec2 vUv; varying vec4 vCol; varying float vMode;
      void main(){
        xLoad();
        float mode = aF.z, sc = xO.w*xT.a; vUv = uv; vMode = mode;
        vec3 p = position;
        if (mode > 2.5) p = xF(10).xyz;
        vec3 w = (xM*vec4(p,1.)).xyz;
        float dim = 1.-smoothstep(.1,.6,dot(uAmbSky,vec3(.3,.5,.2)));
        float pulse = .85+.15*sin(uTime*1.6+xA.w*30.+aF.w);
        vec4 mv = viewMatrix*vec4(w,1.);
        float d = length(mv.xyz), fog = exp(-d*uFogDensity*1.1)*(1.-uDim);
        if (mode > .5 && mode < 2.5) {
          vec3 o = mat3(xM)*vec3(uv.x*aF.x, 0., uv.y*aF.y);
          mv = viewMatrix*vec4(w+o,1.);
          vCol = mode < 1.5 ? vec4(0.,0.,0.,color.a*xT.a) : vec4(color.rgb*color.a*pulse*(1.+xA.y)*fog*xT.a, 0.);
        } else if (mode > 2.5) {
          float k = xB.w, s = xF(10).w*k;
          mv.xyz -= mv.xyz/max(d,1e-3)*min(.7, d*.5);
          float a = k*1.2+xA.w*6.;
          mv.xy += mat2(cos(a),sin(a),-sin(a),cos(a))*uv*s;
          vCol = vec4(vec3(1.,.9,.62)*k*1.8*fog, 0.);
        } else {
          mv.xyz -= mv.xyz/max(d,1e-3)*min(.3*sc, d*.5);
          mv.xy += uv*aF.x*sc;
          vCol = vec4(color.rgb*color.a*pulse*(1.+xA.y)*fog*${cave ? '1.' : '(.6+.6*dim)'}*smoothstep(.3,1.2,d), 0.);
        }
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vUv; varying vec4 vCol; varying float vMode;
      void main(){
        float l = length(vUv), r = max(1.-l,0.);
        if (vMode > 2.5) {
          vec2 a = abs(vUv);
          float star = max(1.-(a.x*9.+a.y*1.05), 0.) + max(1.-(a.y*9.+a.x*1.05), 0.);
          vec2 b = abs(vec2(vUv.x+vUv.y, vUv.x-vUv.y)*.7071);
          star += (max(1.-(b.x*10.+b.y*2.), 0.) + max(1.-(b.y*10.+b.x*2.), 0.))*.5;
          gl_FragColor = vec4(vCol.rgb*(star*star*1.3 + r*r*r*.35), 0.);
        } else if (vMode > .5 && vMode < 1.5) gl_FragColor = vec4(0.,0.,0., vCol.a*smoothstep(0.,.75,r));
        else gl_FragColor = vec4(vCol.rgb*r*r*(vMode > 1.5 ? 1. : r), 0.);
      }`,
  });
}

/** The material set for one scene. `cave` is the cave's shared light uniforms, when present. */
export function createMats(slots, cave = null) {
  return {
    solid: solidMat(slots, cave), leaf: leafMat(slots, cave), fx: fxMat(slots, cave),
    solidD: depthMat('xsolidd', slots, '', 'vec3 xW = (xM*vec4(position,1.)).xyz;'),
    leafD: depthMat('xleafd', slots, LEAF_V, 'vec3 xW = natLeaf(nOff,nW0);'),
  };
}

/** Finds the baked-light uniforms the cave shares between its materials. */
export function caveUniforms(scene) {
  let u = null;
  scene.traverse((o) => { if (u || !o.material) return; const m = Array.isArray(o.material) ? o.material[0] : o.material; const c = m.userData?.u || m.uniforms; if (c?.uCvL && c.uCvKey) u = c; });
  if (!u) return null;
  const out = {}; for (const k in u) if (k.startsWith('uCv')) out[k] = u[k];
  return out;
}
