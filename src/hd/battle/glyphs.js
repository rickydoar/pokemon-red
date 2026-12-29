import * as THREE from 'three';
import { shader, toon, QUALITY } from '../shared.js';
import { PREMUL, COMMON } from '../vfx/mats.js';
import { vfxTex } from '../vfx/tex.js';

// Instanced storybook glyphs (stars, Z's, crosses, bolts, rays) and solid debris for battle set pieces.

export const GL = { star: 0, zee: 1, plus: 2, bolt: 3, rays: 4, heart: 5, swirl: 6, halo: 7, note: 8, drop: 9, beam: 10, orb: 11 };

const VS = /* glsl */`
attribute vec4 iP; attribute vec4 iC; attribute vec4 iD; attribute vec4 iE;
varying vec2 vQ; varying vec4 vC; varying vec4 vD; varying vec4 vE;
void main(){
  vQ = position.xy; vC = iC; vD = iD; vE = iE;
  vec4 mv = viewMatrix*vec4(iP.xyz,1.);
  float c = cos(iD.z), s = sin(iD.z);
  vec2 q = position.xy*vec2(iE.x, 1.);
  mv.xy += vec2(q.x*c-q.y*s, q.x*s+q.y*c)*iP.w;
  gl_Position = projectionMatrix*viewMatrix*vec4(mv.xyz,1.);
}`;
const FS = COMMON + /* glsl */`
varying vec2 vQ; varying vec4 vC; varying vec4 vD; varying vec4 vE;
float sdSeg(vec2 p, vec2 a, vec2 b){ vec2 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h); }
float sdStar(vec2 p, float r, float rf){
  const vec2 k1 = vec2(.809017,-.587785); const vec2 k2 = vec2(-.809017,-.587785);
  p.x = abs(p.x); p -= 2.*max(dot(k1,p),0.)*k1; p -= 2.*max(dot(k2,p),0.)*k2;
  p.x = abs(p.x); p.y -= r; vec2 ba = rf*vec2(-k1.y,k1.x)-vec2(0,1); float h = clamp(dot(p,ba)/dot(ba,ba),0.,r);
  return length(p-ba*h)*sign(p.y*ba.x-p.x*ba.y);
}
float sdBox(vec2 p, vec2 b, float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
void main(){
  int sh = int(vD.x+.5); float k = vD.y; float I = vD.w; float seed = vE.y; float T = vE.z;
  vec2 q = vQ; float r = length(q); vec3 c = vC.rgb; float a = 0.; vec3 g = vec3(0.);
  float edge = 1.-smoothstep(.7,1.,r);
  if (sh==4) { // god rays
    float an = atan(q.y,q.x+1e-6)/6.28318+.5;
    float n1 = texture2D(uTex, vec2(an*2.+seed, .3+T*.03)).b;
    float n2 = texture2D(uTex, vec2(an*3.-seed*.7, .7-T*.04)).r;
    float spokes = .5+.5*sin(an*6.28318*14.+seed*9.);
    float ray = smoothstep(.35,.8,n1*.6+n2*.5+spokes*.25);
    float fall = pow(max(0.,1.-r),1.6)*smoothstep(.0,.18,r);
    g = c*(ray*.8+.15)*fall*I;
  } else if (sh==7) { // thin halo ring
    float w = .05+.05*vE.w; float d = abs(r-.78)-w*.4;
    a = aa(0.,-d); g = c*exp(-max(d,0.)*14.)*.6*I*edge; c = mix(c,vec3(1.),.5); g += c*a*I*.5;
  } else if (sh==10) { // soft vertical shaft
    float x = abs(q.x); float s = exp(-x*x*5.)*(1.-smoothstep(.6,1.,x));
    float n = texture2D(uTex, vec2(q.x*.6+seed, q.y*.25-T*.3)).b;
    float v = smoothstep(-1.,-.6,q.y)*(1.-smoothstep(.0,1.,q.y));
    g = c*s*v*(.55+.7*n)*I;
  } else if (sh==11) { // glowing orb
    float core = aa(0., .32-r); float body = smoothstep(.5,.3,r);
    a = body*.9; g = c*exp(-r*4.)*1.2*I*edge + c*body*I*.5; c = mix(c, vec3(1.), core*.85);
  } else {
    float d = 1.;
    if (sh==0) d = sdStar(q, .62, .5)-.06;
    else if (sh==1) { d = min(min(sdSeg(q,vec2(-.38,.4),vec2(.38,.4)), sdSeg(q,vec2(.38,.4),vec2(-.38,-.4))), sdSeg(q,vec2(-.38,-.4),vec2(.38,-.4)))-.13; }
    else if (sh==2) d = min(sdBox(q,vec2(.6,.21),.1), sdBox(q,vec2(.21,.6),.1));
    else if (sh==3) { d = min(min(sdSeg(q,vec2(.25,.75),vec2(-.25,.05)), sdSeg(q,vec2(-.25,.05),vec2(.25,-.05))), sdSeg(q,vec2(.25,-.05),vec2(-.25,-.75)))-.1; }
    else if (sh==5) { vec2 p = q*1.5; p.y += .55; p.x = abs(p.x); if (p.y+p.x>1.) d = length(p-vec2(.25,.75))-.3536; else d = sqrt(min(dot(p-vec2(0.,1.),p-vec2(0.,1.)), dot(p-.5*max(p.x+p.y,0.),p-.5*max(p.x+p.y,0.))))*sign(p.x-p.y); d /= 1.5; }
    else if (sh==6) { float an = atan(q.y,q.x+1e-6); float s = fract(r*2.6 - an/6.28318); d = max((abs(s-.5)-.17)/2.6, r-.72); }
    else if (sh==8) { d = min(length((q-vec2(-.18,-.4))*vec2(1.,1.25))-.24, min(sdSeg(q,vec2(.03,-.4),vec2(.03,.55)), sdSeg(q,vec2(.03,.55),vec2(.4,.3)))-.08); }
    else if (sh==9) { vec2 p = q; float w = p.y<-.15 ? .42 : .42*max(0.,1.-(p.y+.15)/.9); d = p.y<-.15 ? length(p-vec2(0.,-.15))-.42 : max(abs(p.x)-w*(1.3-.3*(1.-(p.y+.15)/.9)), p.y-.75); }
    float fill = aa(0., -d), line = aa(0., .11-d);
    vec3 dark = vC.rgb*vec3(.2,.16,.32);
    vec3 body = mix(vC.rgb*.82, mix(vC.rgb, vec3(1.), .35), aa(0., q.y+q.x*-.4+.05));
    body = mix(body, vec3(1.), aa(0., -d-.1)*.25);
    c = mix(dark, body, fill); a = line;
    g = vC.rgb*(exp(-max(d,0.)*9.)*.5*edge + fill*.35)*I;
  }
  gl_FragColor = outc(c, a*vC.a, g*vC.a);
}`;

const _c = new THREE.Color();
// Materials outlive each battle so their compiled programs stay warm.
const mats = {};
class Glyphs {
  constructor(S, back = false, max = 160) {
    this.S = S; this.max = max; this.list = [];
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.buf = ['iP', 'iC', 'iD', 'iE'].map((n) => { const b = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); return b; });
    g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, (mats['g' + back] ||= shader({ ...PREMUL, side: THREE.DoubleSide, depthTest: back, vertexShader: VS, fragmentShader: FS, uniforms: { uTex: { value: vfxTex() } } })));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = back ? 8 : 29;
    S.prop(this.mesh, { life: 1e9, fn: (f, k, dt) => this.update(dt), end: () => { g.dispose(); if (back) S.glyphsBack = null; else S.glyphs = null; } });
  }
  update(dt) {
    const [P, C, D, E] = this.buf.map((b) => b.array); let n = 0, m = 0;
    for (const it of this.list) {
      it.t += dt; if (it.dead || it.t >= it.life) continue;
      this.list[n++] = it; if (it.t < 0) continue;
      const k = it.t / it.life;
      if (it.fn) it.fn(it, k, dt);
      else {
        const dr = Math.exp(-it.drag * dt); it.v.multiplyScalar(dr); it.v.y -= it.g * dt; it.p.addScaledVector(it.v, dt);
        if (it.sway) it.p.x += Math.sin(it.t * 4 + it.seed * 9) * it.sway * dt;
        it.rot += it.spin * dt;
        const pop = Math.min(1, it.t / 0.18), e = 1 + 2.7 * (pop - 1) ** 3 + 1.7 * (pop - 1) ** 2, out = Math.min(1, (1 - k) / 0.3);
        it.size = (it.s + (it.s1 - it.s) * k) * Math.max(0, e) * (0.6 + 0.4 * out); it.a = out;
      }
      const j = m++ * 4;
      P[j] = it.p.x; P[j + 1] = it.p.y; P[j + 2] = it.p.z; P[j + 3] = Math.max(0, it.size);
      C[j] = it.c.r; C[j + 1] = it.c.g; C[j + 2] = it.c.b; C[j + 3] = it.a;
      D[j] = it.sh; D[j + 1] = k; D[j + 2] = it.rot; D[j + 3] = it.I;
      E[j] = it.sx; E[j + 1] = it.seed; E[j + 2] = it.t; E[j + 3] = it.w;
    }
    this.list.length = n; this.mesh.geometry.instanceCount = m;
    for (const b of this.buf) { b.clearUpdateRanges(); b.addUpdateRange(0, Math.max(4, m * 4)); b.needsUpdate = true; }
  }
}
export const glyphsOf = (S) => { S.glyphsBack ||= new Glyphs(S, true, 24); return (S.glyphs ||= new Glyphs(S)); };

// o: c, s, s1, v, life, delay, g, drag, rot, spin, I, sx, sway, fn(it, k, dt) for full manual control
export function glyph(S, sh, p, o = {}) {
  const G0 = glyphsOf(S), G = o.back ? S.glyphsBack : G0; if (G.list.length >= G.max) return {};
  const s = o.s ?? 0.3;
  const it = { sh, p: p.clone(), v: o.v ? o.v.clone() : new THREE.Vector3(), c: new THREE.Color(o.c ?? 0xffd040), s, s1: o.s1 ?? s, size: s, a: 1, life: o.life ?? 1, t: -(o.delay || 0), g: o.g || 0, drag: o.drag || 0, rot: o.rot || 0, spin: o.spin || 0, I: o.I ?? 0.8, sx: o.sx ?? 1, sway: o.sway || 0, w: o.w || 0, seed: Math.random(), fn: o.fn, dead: false };
  if (it.fn && it.t >= 0) it.fn(it, 0, 0);
  G.list.push(it); return it;
}
// Fading burst of light rays behind a point.
export const rays = (S, p, r, c, life = 1.2, I = 1) => glyph(S, GL.rays, p, { back: true, c, s: r, life, I, fn: (it, k, dt) => { it.rot += dt * 0.25; it.size = r * (0.7 + 0.3 * (1 - (1 - k) ** 3)); it.a = Math.min(1, k * 6) * (1 - k) ** 1.2; } });
export const shaft = (S, p, h, w, c, life = 1.2, I = 0.8) => glyph(S, GL.beam, new THREE.Vector3(p.x, h * 0.8, p.z), { back: true, c, s: h, sx: w / h, life, I, fn: (it, k) => { it.a = Math.min(1, k * 5) * (1 - k * k); it.sx = (w / h) * (1 - k * 0.5); } });

// ---------- solid debris ----------
let rockGeo, spikeGeo, solidMat; const glowMats = {};
function chunkGeo() {
  const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const h = Math.sin(v.x * 12.9 + v.y * 78.2 + v.z * 37.7) * 0.5 + 0.5; v.multiplyScalar(0.78 + h * 0.35); v.y *= 0.85; p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
}
const _o = new THREE.Object3D();
// A batch of solid pieces driven by fn(i, obj, k, t) which sets position/rotation/scale.
export function solids(S, n, life, fn, { kind = 'rock', col = 0x9a8c80, glow = 0 } = {}) {
  rockGeo ||= chunkGeo(); spikeGeo ||= new THREE.OctahedronGeometry(1, 0).scale(0.35, 1, 0.35);
  solidMat ||= toon({ color: 0xffffff, rim: 0.5, spec: 0.3, character: true, soft: 0.08 });
  let mat = solidMat;
  if (glow) { const gc = Array.isArray(col) ? col[0] : col; mat = (glowMats[gc + ':' + glow] ||= toon({ color: 0xffffff, rim: 0.8, spec: 0.6, character: true, emissive: gc, emissiveIntensity: glow })); }
  n = Math.max(1, Math.round(n * Math.min(1, QUALITY.k + 0.2)));
  const mesh = new THREE.InstancedMesh(kind === 'spike' ? spikeGeo : rockGeo, mat, n); mesh.frustumCulled = false;
  for (let i = 0; i < n; i++) mesh.setColorAt(i, _c.set(Array.isArray(col) ? col[i % col.length] : col).multiplyScalar(0.85 + ((i * 0.37) % 0.3)));
  return S.prop(mesh, { life, fn: (f, k) => {
    for (let i = 0; i < n; i++) { _o.rotation.set(0, 0, 0); _o.scale.setScalar(1); fn(i, _o, k, f.t, n); _o.scale.max(_min); _o.updateMatrix(); mesh.setMatrixAt(i, _o.matrix); }
    mesh.instanceMatrix.needsUpdate = true;
  }, end: () => { mesh.dispose(); } });
}
const _min = new THREE.Vector3(1e-4, 1e-4, 1e-4);

// ---------- lightning ----------
// Every live bolt is one instanced draw of camera-facing segments.
class Bolts {
  constructor(S, max = 256) {
    this.max = max; this.list = [];
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.buf = ['iA', 'iB', 'iC'].map((n) => { const b = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); return b; });
    g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, (mats.bolt ||= shader({ ...PREMUL, side: THREE.DoubleSide, depthTest: false,
      vertexShader: `attribute vec4 iA; attribute vec4 iB; attribute vec4 iC; varying vec2 vQ; varying vec4 vC;
        void main(){ vec3 a = (viewMatrix*vec4(iA.xyz,1.)).xyz, b = (viewMatrix*vec4(iB.xyz,1.)).xyz; vec2 d = b.xy-a.xy; float l = length(d); d = l>1e-4 ? d/l : vec2(0.,1.);
          vec3 p = mix(a,b,position.y); p.xy += vec2(-d.y,d.x)*position.x*iA.w + d*(position.y*2.-1.)*iA.w*.5; vQ = position.xy; vC = vec4(iC.rgb, iB.w); gl_Position = projectionMatrix*vec4(p,1.); }`,
      fragmentShader: COMMON + `varying vec2 vQ; varying vec4 vC; void main(){ float x = abs(vQ.x); float core = 1.-smoothstep(.15,.4,x); float halo = (1.-x)*(1.-x); gl_FragColor = outc(mix(vC.rgb,vec3(1.),core*.8), core*vC.a, vC.rgb*halo*1.4*vC.a); }` })));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 27;
    S.prop(this.mesh, { life: 1e9, fn: (f, k, dt) => this.update(dt), end: () => { g.dispose(); S.bolts = null; } });
  }
  update(dt) {
    const [A, B, C] = this.buf.map((b) => b.array); let m = 0;
    this.list = this.list.filter((b) => (b.t += dt) < b.life);
    for (const b of this.list) {
      const k = b.t / b.life, a = (1 - k * k) * (Math.sin(b.t * 70 + b.seed) > -0.7 ? 1 : 0.5);
      for (let i = 0; i < b.pts.length - 1 && m < this.max; i++, m++) {
        const p = b.pts[i], q = b.pts[i + 1], j = m * 4, w = b.r * 1.6 * (1 - (i / b.pts.length) * 0.5);
        A[j] = p.x; A[j + 1] = p.y; A[j + 2] = p.z; A[j + 3] = w; B[j] = q.x; B[j + 1] = q.y; B[j + 2] = q.z; B[j + 3] = a; C[j] = b.c.r; C[j + 1] = b.c.g; C[j + 2] = b.c.b;
      }
    }
    this.mesh.geometry.instanceCount = m;
    for (const b of this.buf) { b.clearUpdateRanges(); b.addUpdateRange(0, Math.max(4, m * 4)); b.needsUpdate = true; }
  }
}
export function boltPath(S, pts, c, r, life) { (S.bolts ||= new Bolts(S)).list.push({ pts, c: new THREE.Color(c), r, life, t: 0, seed: Math.random() * 6 }); }
