import * as THREE from 'three';
import { rng } from '../../../../core.js';
import { V, TAU, seg, ease, rand } from '../../stage.js';
import { defMat, fx, once, grid, CARD_VS } from './mats.js';

// ---------- fractured stone geometry ----------
// Every shape is a stack of closed chunks. aF holds the chunk's center and a random value, so the
// vertex shader can blow the stone apart. aE: x edge wear, y 1 on inner fracture faces, z facet tone.
function builder(seed) {
  const R = rng(seed), P = [], N = [], F = [], E = [];
  const a = V(), b = V(), n = V();
  let chunk = [0, 0, 0, 0];
  const tri = (p, q, r, out, e0, e1, e2, inner, tone) => {
    n.crossVectors(a.subVectors(q, p), b.subVectors(r, p));
    if (n.lengthSq() < 1e-10) return;
    n.normalize();
    if (n.dot(a.subVectors(p, out)) < 0) { [q, r] = [r, q]; [e1, e2] = [e2, e1]; n.negate(); }
    for (const [v, e] of [[p, e0], [q, e1], [r, e2]]) { P.push(v.x, v.y, v.z); N.push(n.x, n.y, n.z); F.push(...chunk); E.push(e, inner, tone); }
  };
  // One closed chunk between two rings of points.
  const piece = (lo, hi, edge) => {
    const c = V(); for (const v of [...lo, ...hi]) c.add(v); c.multiplyScalar(1 / (lo.length + hi.length));
    chunk = [c.x, c.y, c.z, R()];
    const cl = V(), chh = V(); lo.forEach((v) => cl.add(v)); hi.forEach((v) => chh.add(v)); cl.multiplyScalar(1 / lo.length); chh.multiplyScalar(1 / hi.length);
    for (let i = 0; i < lo.length; i++) {
      const j = (i + 1) % lo.length, t = R(), ei = edge(i), ej = edge(j);
      tri(lo[i], lo[j], hi[j], c, ei, ej, ej, 0, t); tri(lo[i], hi[j], hi[i], c, ei, ej, ei, 0, t);
      tri(lo[i], lo[j], cl, c, 0, 0, 0, 1, t); tri(hi[i], hi[j], chh, c, 0, 0, 0, 1, t);
    }
  };
  const done = () => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute('aF', new THREE.Float32BufferAttribute(F, 4)); g.setAttribute('aE', new THREE.Float32BufferAttribute(E, 3));
    return g;
  };
  return { R, piece, done, j: (s) => (R() - 0.5) * 2 * s };
}

// Split a ring stack into chunks, cutting each layer in two across its width.
function stack(B, rings, edge, split = true) {
  const n = rings[0].length;
  for (let l = 0; l < rings.length - 1; l++) {
    const lo = rings[l], hi = rings[l + 1];
    if (!split || n < 6) { B.piece(lo, hi, edge); continue; }
    const o = (l * 2) % n, h = n >> 1;
    for (const s of [o, o + h]) {
      const ids = Array.from({ length: h + 1 }, (_, i) => (s + i) % n);
      B.piece(ids.map((i) => lo[i]), ids.map((i) => hi[i]), (i) => edge(ids[i]));
    }
  }
}

// Great stone blade, about 1.3 wide and 4 tall, edges on ±X, with a raised spine.
const bladeGeo = (v) => once('se-blade' + v, () => {
  const B = builder(11 + v * 7), rings = [], bend = [0.18, -0.15, 0.05][v];
  const sec = [[1, 0], [0.12, 1], [-0.12, 1], [-1, 0], [-0.12, -1], [0.12, -1]];
  const prof = [[0, 0.8], [0.16, 0.95], [0.34, 0.85], [0.5, 0.9], [0.66, 0.8], [0.82, 0.55], [1, 0.01]];
  prof.forEach(([t, w], l) => {
    const cx = bend * t * t * 2, W = 0.55 * w, notch = l === 2 ? 0.6 : l === 3 ? 1.2 : l === 4 ? 0.75 : 1;
    rings.push(sec.map(([x, z], i) => V(cx + x * W * (i === 3 ? notch : 1), t * 4 + (l && l < 6 ? B.j(0.1) + (i === 3 ? 0.12 : 0) : 0), z * W * 0.55)));
  });
  stack(B, rings, (i) => (i === 0 || i === 3 ? 1 : 0.15));
  return B.done();
});
// Jagged spire, 3 tall.
const spireGeo = (v) => once('se-spire' + v, () => {
  const B = builder(40 + v * 5), rings = [], L = 5, n = 6, rad = Array.from({ length: n }, () => 0.75 + B.R() * 0.5);
  for (let l = 0; l <= L; l++) {
    const t = l / L, w = 0.6 * Math.pow(1 - t, 0.85) * (l % 2 ? 0.85 : 1.05) + 0.01, cx = B.j(0.08) + t * t * 0.3;
    rings.push(rad.map((r, i) => { const a = (i / n) * TAU + l * 0.15; return V(cx + Math.cos(a) * w * r, t * 3 + (l && l < L ? B.j(0.1) : 0), Math.sin(a) * w * r); }));
  }
  stack(B, rings, (i) => (i % 2 ? 0.6 : 0.1), false);
  return B.done();
});
// Monolith slab centered on the origin, 3 tall.
const monoGeo = (v) => once('se-mono' + v, () => {
  const B = builder(70 + v * 3), rings = [], prof = [[-1.6, 0.25], [-1.1, 0.8], [-0.3, 1], [0.6, 0.95], [1.3, 0.8], [1.6, 0.45]];
  const sec = [[1, 0.5], [0.6, 1], [-0.6, 1], [-1, 0.4], [-0.9, -0.6], [-0.5, -1], [0.6, -1], [1, -0.5]];
  for (const [y, w] of prof) rings.push(sec.map(([x, z]) => V(x * 0.7 * w + B.j(0.07), y + B.j(0.12) + x * 0.15 * (v ? 1 : -1), z * 0.4 * w + B.j(0.05))));
  stack(B, rings, (i) => (i === 0 || i === 3 || i === 4 || i === 7 ? 0.7 : 0.1));
  return B.done();
});
// Heaved slab of ground, about 2 across.
const slabGeo = () => once('se-slab', () => {
  const B = builder(90), n = 7, rad = Array.from({ length: n }, () => 0.8 + B.R() * 0.4);
  const ring = (y, s) => rad.map((r, i) => { const a = (i / n) * TAU; return V(Math.cos(a) * r * s, y + B.j(0.06), Math.sin(a) * r * s); });
  const r0 = ring(-1.2, 0.8), r1 = ring(-0.2, 1), r2 = ring(0.3, 0.9);
  B.piece(r0, r1, () => 0); B.piece(r1, r2, () => 0.3);
  return B.done();
});
const chipGeo = () => once('se-chip', () => {
  const B = builder(5), ring = (y, s) => Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * TAU; return V(Math.cos(a) * s * (0.7 + B.R() * 0.6), y + B.j(0.2), Math.sin(a) * s * (0.7 + B.R() * 0.6)); });
  B.piece(ring(-0.7, 0.6), ring(0.6, 1), () => 0.4);
  return B.done();
});
export const SHAPES = { blade0: () => bladeGeo(0), blade1: () => bladeGeo(1), blade2: () => bladeGeo(2), spire0: () => spireGeo(0), spire1: () => spireGeo(1), mono0: () => monoGeo(0), mono1: () => monoGeo(1), slab: slabGeo, chip: chipGeo };

// iM0..2: rows of the instance transform. iD: glow, crack, shatter seconds, seed.
// uA: blast center, force. uB.w: carved runes. uC: stone tint, flash. Palette: shadow, mid, lit, molten.
const VS = /* glsl */`
attribute vec4 aF; attribute vec3 aE; attribute vec4 iM0; attribute vec4 iM1; attribute vec4 iM2; attribute vec4 iD;
varying vec3 vE; varying vec4 vD;
mat3 axisRot(vec3 k, float a){ float c=cos(a), s=sin(a), t=1.-c; return mat3(t*k.x*k.x+c, t*k.x*k.y+s*k.z, t*k.x*k.z-s*k.y, t*k.x*k.y-s*k.z, t*k.y*k.y+c, t*k.y*k.z+s*k.x, t*k.x*k.z+s*k.y, t*k.y*k.z-s*k.x, t*k.z*k.z+c); }
vec3 xf(vec3 p){ vec4 q=vec4(p,1.); return vec3(dot(iM0,q),dot(iM1,q),dot(iM2,q)); }
void main(){
  mat3 M = transpose(mat3(iM0.xyz,iM1.xyz,iM2.xyz));
  vec3 w = xf(position), n = M*normal;
  float h = fract(aF.w*7.31+iD.w*3.17);
  // cracks prise the chunks apart before they go
  vec3 cw = xf(aF.xyz);
  if (iD.z>0.) {
    float t = iD.z;
    vec3 out_ = cw-uA.xyz; out_.y = 0.; out_ = normalize(out_+vec3(h-.5,0.,fract(h*13.)-.5)*.8+1e-4);
    vec3 vel = (out_*(.5+h)+vec3(0.,.5+fract(h*7.7)*1.1,0.))*uA.w;
    float drag = (1.-exp(-t*2.5))/2.5;
    vec3 d = vel*drag*1.6; d.y -= 9.*t*t;
    float s = 1.-smoothstep(.55,1.05,t+h*.15);
    mat3 Rm = axisRot(normalize(vec3(h-.5,.3,fract(h*5.3)-.5)), t*(4.+h*8.));
    w = cw + Rm*((w-cw)*s) + d; w.y = max(w.y, -.5);
    n = Rm*n;
  } else if (iD.y>0.) {
    w += normalize(M*(aF.xyz-vec3(0.,aF.y,0.))+vec3(0.,.01,0.)+vec3(h-.5))*iD.y*iD.y*.06;
  }
  vW = w; vN = n; vO = position; vE = aE; vD = iD; vUv = vec2(h,0.);
  gl_Position = project(w);
}`;
const FS = /* glsl */`
varying vec3 vE; varying vec4 vD;
void main(){
  vec3 N = snorm(vN), V = snorm(cameraPosition-vW);
  vec3 L = normalize((vec4(-.65,.6,.45,0.)*viewMatrix).xyz); // keyed from the lens so every shot keeps a lit and a shadowed face
  float I = uEro.w, T = uEro.z;
  vec2 q = vec2(vO.x+vO.z*.7, vO.y*.6)*.22+vD.w*3.;
  vec4 n = texture2D(uTex,q), m = texture2D(uTex,q*2.3+.3);
  float l = dot(N,L)*.5+.5 + (vE.z-.5)*.12 + (n.r-.5)*.15;
  // strata
  float strata = sin(vO.y*7.+n.r*4.+vO.x)*.5+.5;
  vec3 c = mix(uC0, uC1, aa(.5,l)); c = mix(c, uC2, aa(.78,l));
  c *= .88+.16*aa(.6,strata);
  c *= uC.rgb;
  c *= mix(.45,1.,smoothstep(-.2,1.6,vW.y));
  float fr = 1.-max(dot(N,V),0.);
  float rim = aa(.62, fr+(n.r-.5)*.2);
  float glow = vD.x, crack = vD.y;
  vec3 hot = uC3, hot2 = mix(uC3, vec3(1.,.95,.85), .55);
  // honed edges catch the light
  float edge = aa(.8, vE.x+(m.r-.5)*.15);
  c = mix(c, mix(uC2*1.2, hot, .5*min(glow,1.)), edge*.85);
  c = mix(c, mix(uC2, hot, .5), rim*.3);
  vec3 g = hot*(edge*.3+rim*.15)*min(glow,1.)*I;
  // a few long molten seams, joined by a finer web as the stone cracks
  // one jagged molten seam up the spine, branching as the stone cracks
  float zig = (abs(fract(vO.y*1.3+vD.w)-.5)-.25)*.25 + (m.r-.5)*.12;
  float sd = abs(vO.x+vO.z*.3-zig*(1.+vO.y*.3));
  float sw = (.018+.03*crack)*(1.-smoothstep(1.5,3.8,vO.y)*.7)*step(.01,glow+crack);
  float vv = fill(sd-sw)*step(.001,sw);
  float vc = fill(sd-sw*.4);
  float br = abs(fract(n.r*2.+vO.y*.4)-.5);
  vv = max(vv, fill(br-.02*crack-.006)*step(sd, .15+crack*.8)*step(.01,glow+crack));
  float web = aa(mix(1.05,.88,crack), n.g*.5+m.g*.6)*step(.05,crack);
  vv = max(vv, web);
  if (uB.w>.5) { // carved chevrons on the monoliths
    vec2 r = vec2(abs(vO.x), vO.y);
    float ch = abs(fract((r.y-r.x*.8)*1.6)-.5);
    float rune = fill(ch-.06)*step(r.x,.3)*step(abs(vO.y),1.)*step(.25,abs(vO.y));
    rune = max(rune, fill(abs(length(vec2(vO.x,vO.y))-.16)-.035));
    rune = max(rune, fill(length(vec2(vO.x,vO.y))-.06));
    vv = rune; vc = rune*.4;
  }
  float pulse = .75+.25*sin(T*10.-vO.y*3.+vD.w*6.);
  float heat = max(glow, crack);
  c = mix(c, mix(hot,hot2,vc), vv*min(1.,heat*1.5));
  g += hot*vv*min(heat,1.2)*1.1*pulse*I;
  // underglow from the ruptured earth
  g += hot*min(glow,1.)*.18*(1.-smoothstep(0.,2.,vW.y))*I;
  if (vE.y>.5) { float cool = 1.-smoothstep(0.,.5,vD.z); c = mix(uC1*.7, hot, cool*(.4+.5*m.r)); g = hot*(.2+.5*m.r)*I*cool; if (vD.z<=0. && crack<=0.) { c=uC0; g=vec3(0.); } }
  c = mix(c, hot2, uC.w*.4);
  gl_FragColor = vec4(c+g, 1.);
}`;
defMat('sig-stoneedge-rock', VS, FS, { transparent: false, depthWrite: true, blending: THREE.NoBlending, side: THREE.FrontSide });

const _m = new THREE.Matrix4();
/** A field of instanced stones of every shape. add(shape) returns a handle to pose each frame. */
export function quarry(C, pal, o = {}) {
  const S = C.S, groups = {}, st = { center: V(), force: 9, flash: 0 };
  const group = (kind) => {
    if (groups[kind]) return groups[kind];
    const base = SHAPES[kind](), cap = kind === 'chip' ? 160 : 48, g = new THREE.InstancedBufferGeometry();
    for (const k in base.attributes) g.setAttribute(k, base.attributes[k]);
    const buf = [0, 1, 2, 3].map((i) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(['iM0', 'iM1', 'iM2', 'iD'][i], a); return a; });
    g.instanceCount = 0;
    const G = { list: [], cap };
    G.f = fx(S, 'sig-stoneedge-rock', g, { pal, life: 12, glow: o.glow ?? 1, b: [0, 0, 0, kind.startsWith('mono') ? 1 : 0], c: [1, 1, 1, 0], fn: (f, k, dt) => {
      let n = 0;
      for (const s of G.list) {
        s.t += dt;
        if (s.dead || s.t < 0) continue;
        s.fn?.(s, dt);
        if (s.boom >= 0) { s.boom += dt; if (s.boom > 1.1) s.dead = true; }
        if (s.dead || s.scale.x < 0.002) continue;
        const e = _m.compose(s.pos, s.quat, s.scale).elements, j = n * 4;
        for (let r = 0; r < 3; r++) { const A = buf[r].array; A[j] = e[r]; A[j + 1] = e[r + 4]; A[j + 2] = e[r + 8]; A[j + 3] = e[r + 12]; }
        const D = buf[3].array; D[j] = s.glow; D[j + 1] = s.crack; D[j + 2] = Math.max(0, s.boom); D[j + 3] = s.seed;
        n++;
      }
      g.instanceCount = n;
      if (n) for (const b of buf) { b.clearUpdateRanges(); b.addUpdateRange(0, n * 4); b.needsUpdate = true; }
      f.A.set(st.center.x, st.center.y, st.center.z, st.force); f.C.w = st.flash;
    } });
    const kill = G.f.kill.bind(G.f);
    G.f.kill = () => { if (G.f.dead) return; kill(); for (const k in base.attributes) g.deleteAttribute(k); g.dispose(); };
    return (groups[kind] = G);
  };
  return {
    st,
    add(kind, fn, delay = 0) {
      const G = group(kind), s = { pos: V(), quat: new THREE.Quaternion(), scale: V(1, 1, 1), glow: 0, crack: 0, boom: -1, seed: rand(0, 10), t: -delay, fn, dead: false, kind };
      if (G.list.length >= G.cap) { const i = G.list.findIndex((x) => x.dead); if (i < 0) { s.dead = true; return s; } G.list.splice(i, 1); }
      G.list.push(s); return s;
    },
    all() { return Object.values(groups).flatMap((G) => G.list); },
    kill() { for (const k in groups) groups[k].f.kill(); },
  };
}

const _x = V(), _y = V(), _z = V();
/** Orientation with +Y along d and +Z turned toward `face`. */
export function aim(q, d, face) {
  _y.copy(d).normalize(); _x.crossVectors(_y, face);
  if (_x.lengthSq() < 1e-6) _x.set(1, 0, 0);
  _x.normalize(); _z.crossVectors(_x, _y);
  return q.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
}

// ---------- molten fault torn along the ground ----------
// uA: reveal, heat, seed, aspect.
defMat('sig-stoneedge-fault', CARD_VS, /* glsl */`
void main(){
  vec2 p = vUv*2.-1.; float y = vUv.y, I = uEro.w, T = uEro.z;
  float L = y*uA.w;
  float n = texture2D(uTex, vec2(L*.15, uA.z)).r, n2 = texture2D(uTex, vec2(L*.6, uA.z+.5)).r;
  float cx = (n-.5)*.9+(n2-.5)*.35;
  float on = aa(0., uA.x-y);
  float w = (.16+.12*n2)*smoothstep(0.,.08,y)*smoothstep(0.,.1,uA.x-y+.02);
  float d = abs(p.x-cx);
  float core = fill(d-w*.45), body = fill(d-w);
  vec4 t = texture2D(uTex, vec2(p.x*.5, L*.4)+uA.z);
  float web = aa(.68,t.g)*(1.-smoothstep(.1,.9,d));
  float scorch = smoothstep(1.,.3,d+(t.r-.5)*.6);
  float heat = uA.y*(.8+.2*sin(L*2.-T*14.));
  vec3 c = mix(vec3(.05,.035,.03), uC1, max(body,web*.8)*min(1.,heat));
  c = mix(c, uC2, core*min(1.,heat));
  float a = max(max(body,web*.8), scorch*.75)*on;
  vec3 g = (uC1*body*.8+uC2*core*.8+uC1*web*.5+uC1*exp(-d*4.)*.3)*heat*I*on;
  gl_FragColor = outc(c, a*uEro.y, g*uEro.y);
}`);
export function fault(S, a, b, w, pal, o = {}) {
  const d = V(b.x - a.x, 0, b.z - a.z), L = Math.max(0.5, d.length()), life = o.life || 3;
  return fx(S, 'sig-stoneedge-fault', null, { pal, life, order: 3, glow: 1, a: [0, 1, rand(0, 5), L / w], fn: (f, k) => {
    f.mesh.position.set((a.x + b.x) / 2, 0.1, (a.z + b.z) / 2); f.mesh.rotation.set(-Math.PI / 2, 0, Math.atan2(-d.x, -d.z)); f.mesh.scale.set(w, L / 2, 1);
    f.A.x = seg(f.t, 0, o.grow || 0.4) * 1.05; f.A.y = 1 - 0.85 * seg(f.t, o.hold ?? 1, (o.hold ?? 1) + 1); f.op = 1 - seg(k, 0.75, 1);
  } });
}

// ---------- crater: scorched earth split by a few molten faults ----------
// uA: growth, heat, seed, count.
defMat('sig-stoneedge-crater', CARD_VS, /* glsl */`
void main(){
  vec2 p = vUv*2.-1.; float r = length(p), I = uEro.w, T = uEro.z, k = uA.x;
  vec4 n = texture2D(uTex, p*.6+uA.z), m = texture2D(uTex, p*1.8+uA.z);
  float u = atan(p.y,p.x+1e-6)/TAU+.5, N = uA.w;
  float s = u*N + (n.r-.5)*.8 + (m.r-.5)*.3; float i = mod(floor(s),N);
  float d = abs(fract(s)-.5)*r*TAU/N;
  float L = (.55+.45*hsh(i+uA.z*10.))*k;
  float w = .035*clamp(1.-r/max(L,.01),0.,1.)+.003;
  float cr = fill(d-w)*step(r,L), core = fill(d-w*.4)*step(r,L);
  float ringc = fill(abs(r-.38*k-(n.r-.5)*.15)-.012)*step(.45,m.r+n.r*.3);
  float f = max(cr, ringc*.8);
  float scorch = smoothstep(0.,.25,.75*k-r+(n.r-.5)*.4);
  float pit = smoothstep(.45*k,.1,r);
  float heat = uA.y*(.85+.15*sin(T*8.-r*12.));
  vec3 c = mix(vec3(.07,.05,.05), vec3(.02,.015,.02), pit);
  c = mix(c, uC1, f*min(1.,heat)); c = mix(c, uC2, core*min(1.,heat));
  float a = max(f*.95, scorch*.7)*(1.-smoothstep(.85,1.,r));
  vec3 g = (uC1*f*.6 + uC2*core*.4 + uC1*exp(-d*18.)*step(r,L)*.12 + uC1*pit*.1)*heat*I;
  gl_FragColor = outc(c, a*uEro.y, g*uEro.y);
}`);
export function crater(S, p, r, pal, o = {}) {
  const life = o.life || 3, st = { heat: 1 };
  const f = fx(S, 'sig-stoneedge-crater', null, { pal, life, order: 2, glow: o.glow ?? 1, a: [0, 1, rand(0, 5), o.n || 9], fn: (f, k) => {
    f.mesh.position.set(p.x, 0.09, p.z); f.mesh.rotation.set(-Math.PI / 2, 0, 0); f.mesh.scale.setScalar(r);
    f.A.x = ease.out(seg(f.t, 0, o.grow || 0.3)); f.A.y = st.heat * (1 - 0.85 * seg(f.t, o.hold ?? 1, (o.hold ?? 1) + 1.2)); f.op = 1 - seg(k, 0.75, 1);
  } });
  f.st = st; return f;
}

// ---------- shafts of light escaping the broken ground ----------
defMat('sig-stoneedge-shaft', /* glsl */`
void main(){
  float an = uv.x*6.28318; vec3 d = vec3(cos(an),0.,sin(an));
  vUv = uv; vO = position; vN = d;
  vW = (modelMatrix*vec4(d*mix(uA.x,uA.y,uv.y)+vec3(0.,uv.y*uA.z,0.),1.)).xyz; gl_Position = project(vW);
}`, /* glsl */`
void main(){
  float v = vUv.y, T = uEro.z;
  float s = texture2D(uTex, vec2(vUv.x*2.+uA.w, .3+T*.05)).b;
  float s2 = texture2D(uTex, vec2(vUv.x*5.+uA.w, v*.4-T*.6)).r;
  float ndv = abs(dot(snorm(vN), snorm(cameraPosition-vW)));
  float m = smoothstep(.6,.9,s)*(.5+s2)*pow(1.-v,2.)*smoothstep(0.,.15,v)*smoothstep(.1,.7,ndv);
  gl_FragColor = outc(uC1, m*.15*uEro.y, mix(uC1,uC2,m)*m*uEro.w*uEro.y);
}`);
export function shaft(S, p, r, h, life, pal, o = {}) {
  return fx(S, 'sig-stoneedge-shaft', once('se-shaft', () => grid(32, 4)), { pal, life, order: 12, glow: o.glow ?? 0.8, a: [r, r * (o.flare ?? 1.6), h, rand(0, 5)], fn: (f, k) => {
    f.mesh.position.set(p.x, 0, p.z); f.A.z = h * Math.max(0.05, ease.out(seg(f.t, 0, 0.3))); f.op = Math.min(1, f.t / 0.15) * (1 - seg(k, 0.5, 1));
  } });
}

export function warmFx(S) {
  for (const k in SHAPES) SHAPES[k]();
  const Q = quarry({ S }, [0, 0, 0, 0]); Q.add('chip');
  fx(S, 'sig-stoneedge-fault', null); fx(S, 'sig-stoneedge-crater', null); fx(S, 'sig-stoneedge-shaft', null);
}
