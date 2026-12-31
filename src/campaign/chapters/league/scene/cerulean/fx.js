import * as THREE from 'three';
import { rng } from '../../../../../core.js';
import { shader, QUALITY } from '../../../../../hd/shared.js';
import { detailTextures } from '../../../../../hd/terrain/bake.js';
import { LIGHT_GLSL } from '../../../../../hd/cave/light.js';
import { Mesh3 } from '../../../../../hd/cave/geo.js';

// Water, the guiding vein, the sanctum's sigil and the camera-side cutaway of Cerulean Cave.

const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };

/** Shared state: uSink (focus x, z, direction to camera x, z), uSinkK, uMood (awake, calm, pulse, wave radius). */
export function caveUniforms(center, plat) {
  return { uPlat: { value: new THREE.Vector3(...plat) }, uSink: { value: new THREE.Vector4(0, 0, 0, 1) }, uSinkK: { value: 0 }, uMood: { value: new THREE.Vector4(0, 0, 0, 0) }, uHeart: { value: new THREE.Vector2(...center) } };
}

// Tall scenery on the camera side of the player sinks out of the way.
const SINK = /* glsl */`
uniform vec4 uSink; uniform float uSinkK;
float lgSink(vec3 w){
  if (uSinkK <= 0. || w.y < 1.) return w.y;
  vec2 o = w.xz-uSink.xy; float a = dot(o, uSink.zw), s = abs(o.x*uSink.w-o.y*uSink.z);
  float k = smoothstep(0., 4., a)*(1.-smoothstep(6.+a*.3, 12.+a*.4, s))*uSinkK;
  float cap = 1. + max(a-3.,0.)*.22;
  float low = w.y < cap ? w.y : cap + (w.y-cap)*.2;
  return mix(w.y, low, k);
}
`;
const MOOD = /* glsl */`
uniform vec4 uMood; uniform vec2 uHeart;
vec3 lgMood(vec3 c, vec3 w){
  float d = length(w.xz-uHeart);
  float near = 1.-smoothstep(18., 60., d);
  c *= 1. + uMood.x*near*.12;
  c = mix(c, c*vec3(1.3,.75,1.2), uMood.x*near*.7);
  c = mix(c, mix(c, vec3(dot(c,vec3(.3,.5,.2)))*vec3(.75,1.,1.35), .55)*.85, uMood.y);
  float wq = (d-uMood.w)/3.; float wv = exp(-wq*wq)*uMood.z;
  return c*(1.+wv*1.6);
}
`;

// Ring paving on the sanctum floor, centred on Mewtwo.
const PAVING = /* glsl */`
{
  vec2 o = xz-uHeart, q = xz-uPlat.xy; float rr = length(o), rq = length(q);
  if (rq < uPlat.z+.5) {
    float ang = atan(o.y,o.x+1e-5)/6.2832+.5;
    float rb = floor(rr/1.8), rf = fract(rr/1.8), ns = 6.+rb*6., sa = ang*ns+rb*.41, sf = fract(sa);
    float se = min(min(rf,1.-rf)*1.8, min(sf,1.-sf)*6.2832*max(rr,.5)/ns);
    vec3 h3 = cHash(vec2(floor(sa),rb+9.));
    vec3 pv = base*(.62+.25*h3.y)*(1.+(p1.r-.5)*.14)*mix(.88,1.03,smoothstep(0.,.4,se));
    pv *= mod(rb,2.) < 1. ? 1. : .88;
    pv = mix(pv*.6, pv, smoothstep(.015,.05+px,se));
    float rimB = smoothstep(uPlat.z-1.6,uPlat.z-1.5,rq);
    pv = mix(pv, base*.45, rimB);
    fc = pv; ft *= .15; path = 1.; fringe = 0.;
  }
}
`;

/** Teach the cave kit's materials the cutaway and the mood of the sanctum. */
export function adapt(scene, U) {
  const seen = new Set();
  scene.traverse((o) => {
    const m = o.material; if (!m || seen.has(m)) return; seen.add(m);
    if (m.isMeshLambertMaterial && m.userData.u?.uCvL) {
      const base = m.onBeforeCompile, key = m.customProgramCacheKey();
      m.customProgramCacheKey = () => key + '|lg-cc';
      m.onBeforeCompile = (s, r) => {
        base(s, r); Object.assign(s.uniforms, U);
        s.vertexShader = s.vertexShader.replace('void main() {', `${SINK}\nvoid main() {`)
          .replace('#include <project_vertex>', '{ vec4 lw = modelMatrix*vec4(transformed,1.); transformed.y += lgSink(lw.xyz)-lw.y; }\n#include <project_vertex>');
        s.fragmentShader = s.fragmentShader.replace('void main() {', `${MOOD}\nvoid main() {`)
          .replace('vec3 B = cvBaked(vHdW, cN)*cOcc;', 'vec3 B = lgMood(cvBaked(vHdW, cN), vHdW)*cOcc;')
          // a fixed key picks out each facet of the rock
          .replace('vec3 o = outgoingLight*uCvKey + albB*B*sh;', 'float fk = mix(.55+1.0*max(dot(cN, normalize(vec3(.6,.55,.55))),0.), 1., fl); vec3 o = (outgoingLight*uCvKey + albB*B*sh)*fk;')
          .replace('o += (B*.4+vec3(.03,.1,.15))*cCaus*.7;', 'o += (B*.4+vec3(.03,.1,.15))*cCaus*.4;')
          .replace('fc = mix(fc, pc, path*.8);', 'fc = mix(fc, pc*base*2.6, path*.5);')
          .replace('if (uCvArena > 0.) {', PAVING + 'if (uCvArena > 0.) {')
          .replace('uniform vec4 uMood; uniform vec2 uHeart;', 'uniform vec4 uMood; uniform vec2 uHeart; uniform vec3 uPlat;')
          .replace('vec3 B = cvBaked(vHdW, Nw);', 'vec3 B = lgMood(cvBaked(vHdW, Nw), vHdW);')
          .replace('outgoingLight = alb*(.7+.9*ndv)*', 'outgoingLight = lgMood(alb, vHdW)*(.7+.9*ndv)*');
      };
    } else if (m.isShaderMaterial && m.uniforms.uCvGem) {
      Object.assign(m.uniforms, U);
      m.vertexShader = m.vertexShader.replace('void main(){', `${SINK}\nvoid main(){`)
        .replace('vW = (modelMatrix*vec4(p,1.)).xyz; vN = normal;', 'vW = (modelMatrix*vec4(p,1.)).xyz; vW.y = lgSink(vW); vN = normalize(mat3(modelMatrix)*normal);');
      m.fragmentShader = m.fragmentShader.replace('void main(){', `${MOOD}\nvoid main(){`).replace('c *= pulse*uCvGem;', 'c = lgMood(c*pulse*uCvGem, vW);');
    }
  });
}

/** Self-lit water. */
export function makeWater(T, y, CU, U) {
  const { box, poolD, height, waterCol } = T, s = QUALITY.low ? 1.2 : 0.8;
  const nx = Math.ceil(box.w / s), nz = Math.ceil(box.d / s), M = new Mesh3(8192);
  const D = new Float32Array((nx + 1) * (nz + 1)), map = new Int32Array(D.length).fill(-1);
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = box.x0 + i * s, z = box.z0 + j * s; D[j * (nx + 1) + i] = poolD(x, z) > 1.5 ? -1 : y - height(x, z); }
  const vid = (i, j) => { const k = j * (nx + 1) + i; if (map[k] < 0) { const x = box.x0 + i * s, z = box.z0 + j * s; map[k] = M.v(x, y, z, 0, 1, 0, waterCol(x, z), 1, D[k]); } return map[k]; };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * (nx + 1) + i;
    if (Math.max(D[k], D[k + 1], D[k + nx + 1], D[k + nx + 2]) <= 0) continue;
    const a = vid(i, j), b = vid(i + 1, j), c = vid(i + 1, j + 1), e = vid(i, j + 1); M.tri(a, c, b); M.tri(a, e, c);
  }
  const mesh = new THREE.Mesh(M.geometry(), shader({
    uniforms: { ...CU, ...U, uPaint: { value: detailTextures().paint } }, vertexColors: true, transparent: true, depthWrite: false,
    vertexShader: 'attribute vec4 aD; varying vec3 vW; varying float vDep; varying vec3 vT; void main(){ vW = position; vDep = aD.x; vT = color; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: LIGHT_GLSL + MOOD + /* glsl */`
      uniform sampler2D uPaint; varying vec3 vW; varying float vDep; varying vec3 vT;
      void main(){
        vec2 p = vW.xz; float dep = max(vDep,0.);
        vec3 toC = cameraPosition-vW; float dist = length(toC); vec3 V = toC/max(dist,1e-3);
        float sp = 1.+uMood.x*1.5-uMood.y*.5;
        vec4 a = texture2D(uNoise, p*.06+uTime*vec2(.008,.006)*sp);
        vec4 b = texture2D(uNoise, p*.14-uTime*vec2(.007,.01)*sp+.5);
        vec2 g = (a.rg-.5)+(b.gr-.5)*.6;
        float dk = smoothstep(0.,1.8,dep);
        vec3 tint = vT;
        vec3 irr = min(cvIrr(vW+vec3(0.,1.,0.)), vec3(2.));
        vec3 shallow = tint*.36, deep = tint*vec3(.05,.05,.22)+vec3(.003,.003,.02);
        vec3 c = mix(shallow, deep, dk);
        // glow welling up from below
        float well = smoothstep(.35,.8,a.g*.6+b.r*.5);
        c += tint*well*(.06+.3*dk);
        vec2 cp = p - V.xz*min(dep,2.)*.6 + g*.4;
        float c1 = texture2D(uPaint, cp/6.+uTime*vec2(.015,.01)).b, c2 = texture2D(uPaint, mat2(.8,.6,-.6,.8)*cp/7.3-uTime*vec2(.013,.015)).b;
        float cs = smoothstep(.3,1.1,c1*c2*2.+(c1+c2)*.3);
        c += mix(tint,vec3(1.),.2)*cs*mix(.26,.1,dk);
        c += irr*.1;
        // drifting plankton
        vec2 q = p*1.6+g; vec2 id = floor(q); float h = hdHash(id);
        vec2 o = fract(q)-.5-(vec2(hdHash(id+3.1),hdHash(id+7.7))-.5)*.6;
        c += mix(tint,vec3(1.),.6)*step(.93,h)*(1.-smoothstep(.02,.09,length(o)))*(.5+.5*sin(uTime*2.+h*90.))*1.6;
        // drip rings
        vec2 cell = floor(p/5.); float ch = hdHash(cell+3.1); float tt = uTime*.28+ch*7.; float cyc = floor(tt), ph = fract(tt);
        vec2 ctr = (cell+.3+.4*vec2(hdHash(cell+cyc), hdHash(cell.yx+cyc*1.7)))*5.;
        float rr = length(p-ctr);
        float ring = (1.-smoothstep(0.,.06,abs(rr-ph*1.4)))*(1.-ph)*step(.45,ch);
        // shore
        float sh = dep+(a.r-.5)*.12;
        float foam = 1.-smoothstep(.02,.07,sh);
        float lap = (1.-smoothstep(0.,.07,abs(fract(sh*2.2-uTime*.18)-.5)))*(1.-smoothstep(.1,.6,sh))*smoothstep(.3,.6,b.g);
        c += mix(tint,vec3(1.),.4)*(foam*.45+lap*.3+ring*.4);
        // rings spreading from the heart of the sanctum
        float hd = length(p-uHeart);
        float pulse = pow(.5+.5*sin(hd*.9-uTime*(1.5+uMood.x*3.)),8.)*(1.-smoothstep(14.,34.,hd));
        c += mix(tint,vec3(1.),.3)*pulse*(.15+uMood.x*.5)*(1.-uMood.y*.7);
        float fres = pow(1.-max(V.y,0.),3.);
        c += (uFogCol*2.+irr*.3)*fres*.5;
        c = lgMood(c, vW);
        float alpha = max(mix(.8,.98,dk), foam*.9)*smoothstep(0.,.05,vDep);
        gl_FragColor = vec4(hdDim(hdFog(c,vW)), alpha);
      }`,
  }));
  mesh.renderOrder = 2;
  return mesh;
}

/** Faint vein in the floor along the true route, with a slow pulse running inward. */
export function makeVein(pts, U) {
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
  const len = curve.getLength(), n = Math.ceil(len / 1), P = curve.getSpacedPoints(n), M = new Mesh3(n * 2 + 4), w = 1.6;
  for (let i = 0; i <= n; i++) {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(n, i + 1)], t = b.clone().sub(a).normalize(), s = (i / n) * len;
    for (const e of [-1, 1]) M.v(P[i].x - t.z * e * w, 0.03, P[i].z + t.x * e * w, 0, 1, 0, [1, 1, 1], 1, s, e, len);
    if (i) { const k = i * 2; M.quad(k - 2, k - 1, k + 1, k); }
  }
  const mesh = new THREE.Mesh(M.geometry(), shader({
    ...ADD, uniforms: { ...U }, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: 'attribute vec4 aD; varying vec3 vD; varying vec3 vW; void main(){ vD = aD.xyz; vW = position; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: /* glsl */`uniform vec4 uMood; varying vec3 vD; varying vec3 vW;
      void main(){
        float s = vD.x, x = vD.y;
        float n1 = texture2D(uNoise, vec2(s*.035, .3)).r, n2 = texture2D(uNoise, vec2(s*.21, .7)).a, n3 = texture2D(uNoise, vec2(s*.05, .55)).g;
        float off = (n1-.5)*1.1 + (n2-.5)*.25;
        float d = abs(x-off);
        float line = 1.-smoothstep(.0,.04,d);
        float off2 = off + (n3-.5)*.9;
        float line2 = (1.-smoothstep(.0,.035,abs(x-off2)))*smoothstep(.45,.6,n1);
        float halo = exp(-d*4.)*.3;
        float gaps = smoothstep(.42,.62,texture2D(uNoise, vec2(s*.11, .1)).g);
        float pulse = pow(max(1.-abs(fract(s/26.-uTime*.11)-.5)*2.,0.),6.);
        float k = ((line+line2*.5)*(.07+.4*pulse) + halo*(.08+.45*pulse))*gaps;
        k *= smoothstep(0.,8.,s)*(1.-smoothstep(vD.z-6.,vD.z,s))*(1.-smoothstep(.8,1.,abs(x)));
        k *= mix(.7,1.3,s/vD.z)*(1.-uMood.y*.6)*(1.-smoothstep(30.,50.,length(vW-cameraPosition)));
        gl_FragColor = vec4(mix(vec3(.4,.55,1.),vec3(.75,.4,1.),s/vD.z)*k, 1.);
      }`,
  }));
  mesh.renderOrder = 3;
  return { mesh, curve, len };
}

/** Wisps drifting inward along the route. */
export function makeWisps(curve, len, U) {
  const n = Math.max(20, Math.round(len / 2.4 * QUALITY.k)), R = rng(44);
  // bake the route into a small texture
  const N = 512, data = new Float32Array(N * 4);
  curve.getSpacedPoints(N - 1).forEach((p, i) => data.set([p.x, 0, p.z, 1], i * 4));
  const tex = new THREE.DataTexture(data, N, 1, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true;
  const pos = new Float32Array(n * 12), dat = new Float32Array(n * 16), idx = [];
  for (let i = 0; i < n; i++) {
    const d = [R(), R(), (R() - 0.5) * 2.2, 0.3 + R() * 1.2];
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach((c, k) => { pos.set([c[0], c[1], 0], (i * 4 + k) * 3); dat.set(d, (i * 4 + k) * 4); });
    idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aD', new THREE.BufferAttribute(dat, 4)); g.setIndex(idx);
  const m = new THREE.Mesh(g, shader({
    ...ADD, uniforms: { ...U, uRoute: { value: tex }, uLen: { value: len } },
    vertexShader: /* glsl */`uniform sampler2D uRoute; uniform float uLen; uniform vec4 uMood; attribute vec4 aD; varying vec2 vQ; varying float vA;
      vec3 at(float t){ float f = clamp(t,0.,1.)*511.; int i = int(f); return mix(texelFetch(uRoute, ivec2(i,0), 0).xyz, texelFetch(uRoute, ivec2(min(i+1,511),0), 0).xyz, fract(f)); }
      void main(){
        float life = fract(uTime*.07*(.7+aD.y*.6)+aD.x*7.);
        float t = fract(aD.x + (uTime*1.6)/uLen);
        vec3 p = at(t), q = at(t+.004); vec3 dir = normalize(q-p+vec3(1e-4,0.,0.));
        p += vec3(-dir.z,0.,dir.x)*(aD.z+sin(uTime*.8+aD.y*20.)*.4); p.y = aD.w+sin(uTime+aD.x*30.)*.2;
        vec4 mv = viewMatrix*vec4(p,1.); float d = -mv.z;
        mv.xy += position.xy*(.16+.1*aD.y);
        vQ = position.xy; vA = sin(life*3.1416)*(1.-smoothstep(25.,40.,d))*(1.-uMood.y*.7);
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: 'varying vec2 vQ; varying float vA; void main(){ float r = length(vQ); float g = exp(-r*r*16.)*1.6+exp(-r*r*4.)*.3; gl_FragColor = vec4(vec3(.8,.6,1.3)*g*vA*(1.-smoothstep(.7,1.,r))*1.3,1.); }',
  }));
  m.frustumCulled = false; m.renderOrder = 13; return m;
}

/** Carved sigil on the sanctum floor. */
export function makeSigil(x, z, r, U, [px, pz, pr]) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(pr, 72).rotateX(-Math.PI / 2).translate(px - x, 0, pz - z), shader({
    transparent: true, depthWrite: false, uniforms: { ...U, uR: { value: r }, uO: { value: new THREE.Vector3(px - x, pz - z, pr) } },
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: /* glsl */`uniform vec4 uMood; uniform float uR; uniform vec3 uO; varying vec2 vP;
      float ln(float d, float w, float aa){ return 1.-smoothstep(w, w+aa, abs(d)); }
      void main(){
        vec2 p = vP/uR; float r = length(p), aa = fwidth(r)*1.2+.002;
        float ang = atan(p.y,p.x);
        float awake = uMood.x, calm = uMood.y;
        float spin = uTime*.06;
        float g = 0.;
        g += ln(r-.96,.006,aa) + ln(r-.92,.003,aa)*.6;
        g += ln(r-.62,.008,aa) + ln(r-.58,.003,aa)*.6;
        g += ln(r-.30,.008,aa) + ln(r-.26,.003,aa)*.6;
        // rune band
        float a1 = (ang+spin)/6.2832*36.; float id = floor(a1); vec2 q = vec2((fract(a1)-.5)*6.2832*r/36., r-.77);
        float h = hdHash(vec2(mod(id,36.),1.));
        float rune = 0.;
        rune = max(rune, ln(q.x,.006,aa)*step(abs(q.y),.06));
        if (h > .3) rune = max(rune, ln(q.y-q.x*.9-.02,.006,aa)*step(abs(q.x),.04));
        if (h > .6) rune = max(rune, ln(length(q-vec2(0.,.03))-.03,.006,aa));
        if (h < .5) rune = max(rune, ln(q.y+.04,.006,aa)*step(abs(q.x),.035));
        g += rune*.8 + ln(r-.86,.003,aa)*.5 + ln(r-.68,.003,aa)*.5;
        // eight-point star between the rings
        float a2 = ang - spin*.6;
        float seg = 6.2832/8.; float fa = mod(a2, seg)-seg*.5;
        vec2 s = vec2(cos(fa), abs(sin(fa)))*r;
        vec2 A = vec2(.58,0.), B = vec2(cos(seg*.5), sin(seg*.5))*.32;
        vec2 pa = s-A, ba = B-A; float t = clamp(dot(pa,ba)/dot(ba,ba),0.,1.);
        g += ln(length(pa-ba*t),.005,aa)*.8;
        g += ln(s.y,.004,aa)*step(.3,r)*step(r,.58)*.5;
        g += (1.-smoothstep(.015,.02+aa,length(s-vec2(.5,0.))))*.8;
        // eye at the centre
        vec2 e = vec2(abs(p.x), abs(p.y));
        float eye = length(vec2(e.x, e.y+.16))-.26;
        g += ln(eye,.006,aa)*step(e.x,.21);
        g += ln(r-.07,.007,aa) + (1.-smoothstep(.03,.035,r))*.8;
        g = min(g,1.3);
        // rays and far rings reaching across the platform
        vec2 o = vP-uO.xy; float ro = length(o), am = fwidth(ro)*1.2+.01;
        float out_ = step(1.,r)*(1.-smoothstep(uO.z-1.9,uO.z-1.7,ro));
        float sg = 6.2832/16., fa2 = (mod(ang+sg*.5,sg)-sg*.5)*r*uR;
        float ray = ln(fa2,.03,am)*step(.25,fract(r*2.5));
        float far = ln((r-1.3)*uR,.05,am)+ln((r-1.36)*uR,.02,am)+ln((r-1.8)*uR,.05,am)+ln((r-2.3)*uR,.04,am);
        float node = ln(length(vec2(fa2,(r-1.55)*uR))-.35,.04,am);
        float oa = atan(o.y,o.x)/6.2832*64.; vec2 oq = vec2((fract(oa)-.5)*6.2832*ro/64., ro-(uO.z-.85));
        float rim = ln(ro-(uO.z-1.5),.05,am)+ln(ro-(uO.z-.2),.03,am)*.6+(1.-smoothstep(.22,.26+am,abs(oq.x)+abs(oq.y)))*.7;
        float outer = (ray*.4+far*.7+node*.6)*out_+rim*.8;
        float wv = fract(uTime*(.15+awake*.35)); float wq = (r-wv*3.)*5.; float sweep = exp(-wq*wq)*(1.-wv);
        float wave = .55+.45*sin(r*14.-uTime*(1.2+awake*4.));
        float bq = (r*uR-uMood.w)/1.5; float burst = exp(-bq*bq)*uMood.z;
        vec3 col = mix(vec3(.45,.32,1.), vec3(.95,.35,1.), awake);
        col = mix(col, vec3(.3,.6,1.), calm);
        float k = (.45+.35*wave)*(1.+awake*.8)*(1.-calm*.75) + burst*3.;
        sweep *= 1.-calm;
        float wear = .6+.4*smoothstep(.3,.6,texture2D(uNoise,p*1.3).r);
        vec3 em = col*g*k*wear + col*outer*wear*(k*.9+sweep*(1.+awake*1.5)) + col*sweep*(.04+awake*.15) + col*(1.-smoothstep(0.,.7,r))*(.05+awake*.25);
        float shade = (1.-smoothstep(.97,1.,r))*.3;
        gl_FragColor = vec4(hdDim(em) + vec3(.01,.01,.03)*shade, shade);
      }`,
  }));
  m.position.set(x, 0.04, z); m.renderOrder = 3; return m;
}

/** Glowing ring, used for the halo that turns above the sanctum. */
export function makeHaloRing(r, w, col, dashes, U) {
  const g = new THREE.RingGeometry(r - w, r + w, 128, 1);
  const m = new THREE.Mesh(g, shader({
    ...ADD, uniforms: { ...U, uC: { value: new THREE.Color(col) }, uP: { value: new THREE.Vector3(r, w, dashes) } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: /* glsl */`uniform vec3 uC; uniform vec3 uP; uniform vec4 uMood; varying vec2 vP;
      void main(){
        float r = (length(vP)-uP.x)/uP.y, a = atan(vP.y,vP.x)/6.2832;
        float core = exp(-abs(r)*6.), soft = exp(-abs(r)*2.5)*.4;
        float dash = uP.z > 0. ? smoothstep(.0,.1,fract(a*uP.z))*(1.-smoothstep(.6,.7,fract(a*uP.z))) : 1.;
        float sweep = .5+.5*sin(a*6.2832*3.+uTime);
        vec3 c = mix(mix(uC, vec3(1.,.4,1.), uMood.x*.6), vec3(.35,.65,1.), uMood.y);
        gl_FragColor = vec4(c*(core*dash*(.6+.6*sweep)+soft)*(1.5+uMood.x*.8+uMood.z)*(1.-uMood.y*.5), 1.);
      }`,
  }));
  m.renderOrder = 11; return m;
}

/** Rising column of psychic light. */
export function makeAura(r, h, col, U) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.15, h, 48, 1, true).translate(0, h / 2, 0), shader({
    ...ADD, uniforms: { ...U, uC: { value: new THREE.Color(col) } },
    vertexShader: 'varying vec2 vU; varying vec3 vN; varying vec3 vV; void main(){ vU = uv; vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalMatrix*normal; vV = -mv.xyz; gl_Position = projectionMatrix*mv; }',
    fragmentShader: /* glsl */`uniform vec3 uC; uniform vec4 uMood; varying vec2 vU; varying vec3 vN; varying vec3 vV;
      void main(){
        float f = pow(abs(dot(normalize(vN),normalize(vV))),1.5);
        float a = vU.x*6.2832; vec2 ring = vec2(cos(a),sin(a));
        float s = texture2D(uNoise, ring*.6+vec2(0.,vU.y*.4-uTime*(.08+uMood.x*.4))).r;
        float s2 = texture2D(uNoise, ring*1.4+vec2(.3,vU.y*.8-uTime*.2)).g;
        float k = f*pow(1.-vU.y,1.6)*smoothstep(0.,.04,vU.y)*smoothstep(.35,.85,s*.7+s2*.5);
        vec3 c = mix(mix(uC, vec3(1.,.35,1.), uMood.x*.6), vec3(.35,.65,1.), uMood.y);
        gl_FragColor = vec4(c*k*(.25+uMood.x*.4+uMood.z*.8)*(1.-uMood.y*.6),1.);
      }`,
  }));
  m.renderOrder = 11; return m;
}
