// Shared helpers for Lapras, Slowpoke and Slowbro: hand-built surfaces, curled ears, the Slowpoke
// head (muzzle, jaw, vacant eyes), named pose channels and small ambient effects.
// Generic meshing and rigging come from the Rattata family.
import * as THREE from 'three';
import { shader, QUALITY } from '../../shared.js';
import { rng } from '../../../core.js';
import { NEUTRAL, clip } from '../kit/clips.js';
import { ratCreature, add, mix, norm, cross, f5, g2, surf, curve, chainSkin, Spring, poser, clamp, lerp, smooth, damp } from './rattata.js';

export { add, mix, norm, cross, f5, g2, surf, curve, chainSkin, Leg, Chain, euler, burst, step, poseTail, keepAbove, clamp, lerp, smooth } from './rattata.js';

export const TAU = Math.PI * 2;
export const V = (a) => (a?.isVector3 ? a.clone() : new THREE.Vector3(a[0], a[1], a[2]));
export const A = (v) => [v.x, v.y, v.z];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const g3 = (a) => `vec3(${f5(a[0])},${f5(a[1])},${f5(a[2])})`;

/** Smooth lookup through [[x, y], ...] sorted by x. */
export function ramp(K) {
  return (x) => {
    if (x <= K[0][0]) return K[0][1];
    for (let i = 0; i < K.length - 1; i++) if (x <= K[i + 1][0]) {
      const p0 = K[Math.max(0, i - 1)], p1 = K[i], p2 = K[i + 1], p3 = K[Math.min(K.length - 1, i + 2)];
      const h = p2[0] - p1[0], t = (x - p1[0]) / h, t2 = t * t, t3 = t2 * t;
      const m1 = i ? (p2[1] - p0[1]) / (p2[0] - p0[0]) : 0, m2 = i + 2 < K.length ? (p3[1] - p1[1]) / (p3[0] - p1[0]) : 0;
      return (2 * t3 - 3 * t2 + 1) * p1[1] + (t3 - 2 * t2 + t) * h * m1 + (-2 * t3 + 3 * t2) * p2[1] + (t3 - t2) * h * m2;
    }
    return K[K.length - 1][1];
  };
}

/** Tangent frame on a surface: R points toward +X, U up. */
export function frame(n) {
  const N = norm(n), R = cross([0, 1, 0], N);
  return { N, R, U: cross(N, R) };
}
export const decal = (name, at, n) => { const F = frame(n); return `vec3 ${name}o = q - ${g3(at)}; vec2 ${name} = vec2(dot(${name}o, ${g3(F.R)}), dot(${name}o, ${g3(F.U)})); float ${name}d = dot(${name}o, ${g3(F.N)});`; };

// ---------------------------------------------------------------- surfaces

/** Grid whose facing is chosen so that its middle faces `out(p)` (a direction). */
export function grid(M, nu, nv, fn, out, o = {}) {
  const e = 0.02, p = fn(0.5, 0.5).p, du = sub(fn(0.5 + e, 0.5).p, fn(0.5 - e, 0.5).p), dv = sub(fn(0.5, 0.5 + e).p, fn(0.5, 0.5 - e).p);
  const n = [du[1] * dv[2] - du[2] * dv[1], du[2] * dv[0] - du[0] * dv[2], du[0] * dv[1] - du[1] * dv[0]];
  return M.grid(nu, nv, fn, { wrap: false, ...o, flip: dot(n, out(p)) < 0 });
}

/**
 * Closed sweep along a list of stations. st[j] = { c, S, N, t }. sec(a, t, j) -> [x, y].
 * attr(t, ca, sa, p) adds per-vertex data. Ends close to a point when sec returns ~0 there.
 */
export function sweep(M, st, nu, sec, attr, base = {}) {
  const nv = st.length - 1;
  return M.grid(nu, nv, (u, v) => {
    const j = Math.round(v * nv), F = st[j], a = u * TAU, ca = Math.cos(a), sa = Math.sin(a), [x, y] = sec(a, F.t, j, ca, sa);
    const p = add(add(F.c, F.S, x), F.N, y);
    return { p, x: [F.t, ca, sa], ...attr(F.t, ca, sa, p, j) };
  }, { wrap: true, base });
}

/** Stations along a curve with transported frames. */
export function stations(pts, n, up = [0, 1, 0], ease = (t) => t) {
  const c = curve(pts), out = []; let prev = V(up).normalize();
  for (let j = 0; j <= n; j++) {
    const t = ease(j / n), T = c.getTangentAt(Math.min(t, 0.9999));
    let S = new THREE.Vector3().crossVectors(prev, T); if (S.lengthSq() < 1e-8) S.set(1, 0, 0).cross(T); S.normalize();
    const N = new THREE.Vector3().crossVectors(T, S); prev = N.clone();
    out.push({ c: A(c.getPointAt(t)), T: A(T), S: A(S), N: A(N), t });
  }
  return out;
}

/** Surface of revolution about `dir` at `at`. prof: [[r, h], ...] from base to tip. */
export function lathe(M, at, dir, prof, nu, attr, base = {}) {
  const Y = norm(dir), X = cross(Math.abs(Y[1]) < 0.95 ? [0, 1, 0] : [1, 0, 0], Y), Z = cross(X, Y);
  const nv = prof.length - 1;
  return M.grid(nu, nv, (u, v) => {
    const j = Math.round(v * nv), [r, h] = prof[j], a = u * TAU, t = j / nv;
    const p = add(add(add(at, Y, h), X, Math.cos(a) * r), Z, -Math.sin(a) * r);
    return { p, x: [t, Math.cos(a), Math.sin(a)], ...attr(t, a, p) };
  }, { wrap: true, base });
}

/** Tapered horn, claw or tooth from `a` to `b`. */
export function horn(M, a, b, r, { bend = [0, 0, 0], pow = 1, blunt = 0.08, flat = 1, nu = 10, seg = 6, up, ...o } = {}) {
  const m = add(mix(a, b, 0.5), bend), d = norm(sub(b, a));
  const st = stations([a, m, b], seg, up || (Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1]), (t) => 1 - (1 - t) ** 1.3);
  return sweep(M, st, nu, (_, t, j, ca, sa) => {
    // cone with a rounded tip
    const k = (1 - blunt) * (1 - t ** (1 + pow * 0.6)) ** 0.9 + blunt * Math.sqrt(Math.max(0, 1 - t * t));
    const rr = j === seg ? 0 : r * k;
    return [ca * rr, sa * rr * flat];
  }, (t) => ({ ao: lerp(o.ao0 ?? 0.75, 1, smooth(0, 0.5, t)) }), { id: o.id, skin: o.skin, line: o.line ?? 0.8 });
}

/**
 * Round, curled ear: a plump disc whose face carries a spiral. Local coords in vX: x outward, y up (both / R), z facing.
 */
export function curlEar(M, c, n, R, { thick = 0.5, up = [0, 1, 0], id, skin, nu = 24, nv = 12 } = {}) {
  const N = norm(n), X = cross(up, N), Y = cross(N, X);
  M.grid(nu, nv, (u, v) => {
    const a = u * TAU, b = (v - 0.5) * Math.PI, cb = Math.cos(b), sb = Math.sin(b);
    const ly = Math.sin(a) * cb;
    // slightly squared profile so the face reads as a disc
    const rr = Math.abs(cb) ** 0.85, zz = Math.sign(sb) * Math.abs(sb) ** 1.1;
    const dish = sb > 0 ? -0.18 * (1 - smooth(0.1, 0.7, rr)) : 0;
    const p = add(add(add(c, X, Math.cos(a) * rr * R), Y, Math.sin(a) * rr * R), N, (zz * thick + dish * thick) * R);
    return { p, x: [Math.cos(a) * rr, Math.sin(a) * rr, sb], ao: lerp(0.8, 1, smooth(-0.9, 0.2, ly)) };
  }, { wrap: true, base: { id, skin } });
}

// ---------------------------------------------------------------- GLSL
const LIB = /* glsl */`
uniform vec4 uFx; // x: psychic glow, y: dizzy
float lFill(float d){ float w = clamp(fwidth(d), 1e-5, .02)*.75; return 1.-smoothstep(-w, w, d); }
// Spiral groove on a curled ear. e in disc units, x outward.
float lCurl(vec2 e, float turns, float r0, float r1, float a0){
  vec2 c = e - vec2(.06,.04); float r = length(c), a = atan(c.y, c.x+1e-5);
  float span = turns*6.28318, best = 9.;
  for (int i=0;i<3;i++){
    float th = mod(a0-a, 6.28318) + float(i)*6.28318;
    if (th > span) continue;
    float rr = mix(r0, r1, th/span);
    float taper = smoothstep(0., .5, th)*(1.-smoothstep(span-.6, span, th)*.6);
    best = min(best, abs(r-rr) + (1.-taper)*.05);
  }
  return best;
}
float lHappy(vec2 e, float R, float w){ vec2 h = e - vec2(0., -R*.6); return max(abs(length(h*vec2(1.,.95))-R)-w, -h.y+R*.25); }
float lHurt(vec2 e, float R, float w){ return min(cSeg(e, vec2(R*.8,R*.65), vec2(-R*.7,0.)), cSeg(e, vec2(R*.8,-R*.65), vec2(-R*.7,0.)))-w; }
`;

// ---------------------------------------------------------------- assembly
/**
 * Keep each vertex's weights on one line of descent. Where sibling branches overlap, the overlap
 * moves to their shared ancestor, so the boundary between them stays continuous.
 */
function oneLineage(bones) {
  const nb = bones.length, kids = bones.map(() => []);
  bones.forEach((b, i) => { if (b.parent >= 0) kids[b.parent].push(i); });
  const sub = bones.map((_, i) => [i]);
  for (let i = nb - 1; i > 0; i--) sub[bones[i].parent].push(...sub[i]);
  const forks = []; for (let i = nb - 1; i >= 0; i--) if (kids[i].length > 1) forks.push(i);
  const tot = new Float32Array(nb);
  return (_, W) => {
    for (const f of forks) {
      let best = -1, w1 = 0, w2 = 0;
      for (const k of kids[f]) {
        let t = 0; for (const j of sub[k]) t += W[j];
        tot[k] = t;
        if (t > w1) { w2 = w1; w1 = t; best = k; } else if (t > w2) w2 = t;
      }
      if (w2 <= 0) continue;
      for (const k of kids[f]) {
        if (tot[k] <= 0) continue;
        const keep = k === best ? (w1 - w2) / w1 : 0;
        for (const j of sub[k]) W[j] *= keep;
        W[f] += tot[k] * (1 - keep);
      }
    }
  };
}

/**
 * ratCreature plus an `uFx` uniform, a per-instance `post(ctx, rig, dt)` hook after the face uniforms are set,
 * and optional effects from `fx(ctx)` returning [{ set, flash, dispose }].
 */
export function make(def) {
  def.glslHead = LIB + (def.glslHead || '');
  const setup = def.setup, pose = def.pose;
  def.anim.pose = poser(setup, pose);
  const build = def.build;
  def.build = (S) => { build(S); def.soften = { ...def.soften, adjust: oneLineage(S.bones) }; };
  const mod = ratCreature(def), attach = def.attach;
  def.attach = (ctx) => {
    attach(ctx);
    ctx.u.uFx = { value: new THREE.Vector4() };
    if (ctx.shiny && def.shinyAO !== undefined) ctx.u.uAO.value.set(def.shinyAO);
    if (ctx.shiny && def.shinyLine !== undefined) ctx.u.uLine.value.set(def.shinyLine);
    const fx = (ctx.fx = def.fx ? def.fx(ctx) : []);
    return {
      update(dt, c) { def.post?.(c, c.rig, dt); },
      flash(col, v) { for (const f of fx) f.flash(col, v); },
      dispose() { for (const f of fx) f.dispose(); },
    };
  };
  return mod;
}

// ---------------------------------------------------------------- clips
const ZERO = Object.fromEntries(Object.keys(NEUTRAL).map((k) => [k, 0]));
/** Alias spare kit channels. Returns converters for clips and stances and a reader. */
export function channels(map) {
  const tr = (o) => { const r = {}; for (const k in o) r[map[k] || k] = o[k]; return r; };
  const full = (o) => { const r = { ...ZERO }; for (const [k, v] of Object.entries(tr(o))) { if (k in NEUTRAL) r[k] = v; else { r[k + 'L'] = v; r[k + 'R'] = v; } } return r; };
  const C = (dur, K, x) => clip(dur, K.map(([t, o, e]) => [t, tr(o), e]), x);
  return {
    clip: C, full,
    get: (o, k) => o[map[k]],
    /** Standard and no-windup versions of an action. */
    act(dur, fastDur, wind, strike, hold = strike, t = [0.3, 0.46, 0.7], ft = [0.22, 0.65]) {
      return { slow: C(dur, [[0, {}], [t[0], wind, 'out'], [t[1], strike, 'snap'], [t[2], hold], [1, {}]]), fast: C(fastDur, [[0, wind], [ft[0], strike, 'snap'], [ft[1], hold], [1, {}]]) };
    },
  };
}

/** Secondary motion driven by body velocity. */
export class Lag {
  constructor(k = 90, c = 8) { this.x = new Spring(k, c); this.y = new Spring(k, c); this.z = new Spring(k, c); this.last = new THREE.Vector3(); this.cur = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.init = false; this.o = { x: 0, y: 0, z: 0 }; }
  step(x, y, z, dt, gain = 12) {
    this.cur.set(x, y, z);
    if (!this.init) { this.last.copy(this.cur); this.init = true; }
    if (dt > 0) {
      this.vel.subVectors(this.cur, this.last).divideScalar(dt).clampLength(0, 4); this.last.copy(this.cur);
      this.x.v -= this.vel.x * dt * gain; this.y.v -= this.vel.y * dt * gain; this.z.v -= this.vel.z * dt * gain;
    }
    this.o.x = clamp(this.x.step(0, dt), -0.5, 0.5); this.o.y = clamp(this.y.step(0, dt), -0.5, 0.5); this.o.z = clamp(this.z.step(0, dt), -0.5, 0.5);
    return this.o;
  }
}

// ---------------------------------------------------------------- effects
const FX_VS = /* glsl */`
attribute vec2 aC; attribute vec4 aI; uniform vec4 uA; uniform vec3 uAt; uniform vec2 uSz; uniform float uKind;
varying vec2 vC; varying vec4 vI; varying float vK;
void main(){
  float S = length(modelMatrix[0].xyz), t = uA.x, R = uSz.x;
  vec4 mv = viewMatrix*modelMatrix*vec4(uAt,1.);
  vec2 off = vec2(0.); float sz = R*.2, k = aI.x; vC = aC; vI = aI; vK = 0.;
  if (uKind < .5) { // psychic rings and aura, then a question mark
    if (k < .5) { float ph = fract(t*1.4+aI.y); sz = R*mix(.7, 1.9, ph); vK = uA.y*sin(ph*3.14159); mv.z += R*.3*S; }
    else if (k < 1.5) { sz = R*1.7; vK = uA.y*(.8+.2*sin(t*16.)); mv.z -= R*.5*S; }
    else if (k < 2.5) { off = vec2(R*.75, R*1.25+.02*sin(t*4.)); sz = uSz.y*uA.z; vK = uA.z; mv.z += R*S; }
    else { float l = fract(t*.8+aI.y*5.), a = aI.z*6.283+t*2.5; off = vec2(cos(a), sin(a)*.8)*R*(.9+.9*l); sz = R*.09*sin(l*3.14159); vK = uA.y; mv.z += R*.6*S; }
  } else { // frost glints and drifting notes
    if (k < .5) {
      float l = fract(t*.7+aI.y*7.), a = aI.z*6.283+t*.8;
      off = vec2(cos(a)*R*(.8+.7*aI.w), (l-.3)*R*2.2); sz = R*.16*sin(l*3.14159)*(.6+.6*aI.w); vK = uA.y; mv.z += (aI.w-.3)*R*S;
    } else if (k < 1.5) { sz = R*1.8; vK = uA.y*(.75+.25*sin(t*9.)); mv.z -= R*.4*S; }
    else {
      float l = fract(t*.55+aI.y); float sd = aI.z < .5 ? -1. : 1.;
      off = vec2(sd*uSz.y*(2.2+l*2.2)+sin(l*6.+aI.z*5.)*uSz.y*.4, (l*.9-.1)*uSz.y*4.);
      sz = uSz.y*smoothstep(0.,.15,l)*(1.-smoothstep(.75,1.,l)); vK = uA.z; mv.z += uSz.y*2.*S;
      vC = mat2(cos(.2*sd), -sin(.2*sd), sin(.2*sd), cos(.2*sd))*aC;
    }
  }
  mv.xy += (off+aC*sz)*S;
  gl_Position = projectionMatrix*mv;
}`;
const FX_FS = /* glsl */`
uniform vec4 uA; uniform float uKind; uniform vec3 uC0, uC1; uniform float uFade;
varying vec2 vC; varying vec4 vI; varying float vK;
float seg(vec2 p, vec2 a, vec2 b){ vec2 pa=p-a, ba=b-a; return length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.)); }
void main(){
  if (vK < .01) discard;
  float k = vI.x, r = length(vC); vec3 c; float a, occ;
  vec3 tint = mix(uC0, uC1, .5+.5*sin(uA.x*5.+vI.y*9.));
  if (uKind < .5) {
    if (k < .5) { float d = abs(r-.85); a = ((1.-smoothstep(.0,.05,d)) + (1.-smoothstep(0.,.15,d))*.35)*vK*step(r,1.); c = tint; occ = .35; }
    else if (k < 1.5) { float g = max(1.-r,0.); a = g*g*.6*vK; c = tint; occ = .1; }
    else if (k < 2.5) {
      vec2 p = vC-vec2(0.,.3); float an = atan(p.y,p.x);
      float arc = abs(length(p)-.36); if (an < -1.2) arc = 9.;
      float d = min(arc, seg(vC, vec2(.13,-.04), vec2(0.,-.3)));
      d = min(d-.14, length(vC-vec2(0.,-.72))-.16);
      float fill = 1.-smoothstep(-.03,.03,d), edge = 1.-smoothstep(.08,.14,d);
      a = edge*vK; c = mix(vec3(.12,.1,.2), vec3(1.1), fill); occ = 1.;
    } else { a = max(1.-r,0.)*vK; c = tint*1.4; occ = .2; }
  } else {
    if (k < .5) {
      vec2 q = abs(vC); float d = sqrt(q.x)+sqrt(q.y);
      a = ((1.-smoothstep(.65,.95,d)) + exp(-r*5.)*.45*step(r,1.))*vK; c = mix(tint, vec3(1.6), 1.-smoothstep(0.,.6,d)); occ = .25;
    } else if (k < 1.5) { float g = max(1.-r,0.); a = g*g*.5*vK; c = tint; occ = .05; }
    else {
      vec2 p = vC; float d;
      vec2 h = mat2(.94,-.34,.34,.94)*(p-vec2(-.2,-.45));
      d = (length(h/vec2(.32,.23))-1.)*.23;
      d = min(d, seg(p, vec2(.07,-.4), vec2(.07,.68))-.07);
      d = min(d, min(seg(p, vec2(.07,.68), vec2(.45,.42)), seg(p, vec2(.45,.42), vec2(.42,.12)))-.09);
      float aa = fwidth(d)+.01;
      float fill = 1.-smoothstep(-aa,aa,d), edge = 1.-smoothstep(-aa,aa,d-.09);
      c = mix(vec3(1.1), mix(vec3(.2,.55,1.), vec3(.9,.4,.8), vI.z), fill); a = edge*vK; occ = 1.;
    }
  }
  a *= uFade;
  gl_FragColor = vec4(c*a, a*occ);
}`;

/** kind 'psy' (rings + question mark) or 'frost' (glints + notes). set(t, power, extra). */
export function makeFx(kind, bone, at, { R = 0.3, size = 0.09, c0 = [0.3, 0.75, 1.6], c1 = [1.1, 0.5, 1.6], n = 12 } = {}) {
  const c = [], info = [], idx = []; let nv = 0;
  const quad = (k, a = 0, b = 0, d = 0) => { for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { c.push(x, y); info.push(k, a, b, d); } idx.push(nv, nv + 1, nv + 2, nv, nv + 2, nv + 3); nv += 4; };
  const rnd = rng(7), m = Math.max(4, Math.round(n * QUALITY.k));
  quad(1);
  if (kind === 'psy') { for (let i = 0; i < 3; i++) quad(0, i / 3); quad(2); for (let i = 0; i < m; i++) quad(3, rnd(), rnd(), rnd()); }
  else { for (let i = 0; i < m; i++) quad(0, rnd(), rnd(), rnd()); for (let i = 0; i < 4; i++) quad(2, i / 4, (i * 0.618 + 0.2) % 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(nv * 3), 3));
  g.setAttribute('aC', new THREE.Float32BufferAttribute(c, 2)); g.setAttribute('aI', new THREE.Float32BufferAttribute(info, 4)); g.setIndex(idx);
  g.boundingBox = new THREE.Box3(new THREE.Vector3(-0.01, -0.01, -0.01), new THREE.Vector3(0.01, 0.01, 0.01)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 0.01);
  const u = { uA: { value: new THREE.Vector4() }, uAt: { value: V(at) }, uSz: { value: new THREE.Vector2(R, size) }, uKind: { value: kind === 'psy' ? 0 : 1 }, uC0: { value: new THREE.Vector3(...c0) }, uC1: { value: new THREE.Vector3(...c1) }, uFade: { value: 1 } };
  const mat = shader({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: FX_VS, fragmentShader: FX_FS });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.raycast = () => {}; mesh.renderOrder = 6; mesh.visible = false; bone.add(mesh);
  let a = 0, b = 0;
  return {
    set(t, x, y, dt) { a = damp(a, clamp(x, 0, 1), 12, dt); b = damp(b, clamp(y, 0, 1), 10, dt); u.uA.value.set(t, a, b, 0); mesh.visible = a + b > 0.01; return a; },
    flash(col, v) { u.uFade.value = v > 1 ? 0 : 1; },
    dispose() { g.dispose(); mat.dispose(); },
  };
}

// ---------------------------------------------------------------- the Slowpoke head
export const PART = { lip: 1, maw: 2, tooth: 3, ear: 4, claw: 5, shell: 7, extra: 8, extra2: 9 };

/**
 * The Slowpoke family's head: a broad skull carrying a hand-built cream muzzle with a gaping mouth.
 * `c` is the head center; `s` scales a head of radius ~0.25.
 */
export function slowHead(c, s, o = {}) {
  const gap = o.gap ?? 0.12, y0 = o.y0 ?? -0.045, lip = o.lip ?? 0.1, chin = o.chin ?? 0.034;
  const Rx = o.rx ?? 0.215, Rz = o.rz ?? 0.19, zc = o.zc ?? 0.115, span = o.span ?? 0.98, jut = o.jut ?? 0.03;
  const P = (x, y, z) => [c[0] + x * s, c[1] + y * s, c[2] + z * s];
  const R = (x, y, z) => [x * s, y * s, z * s];
  const E = { at: [0.215, 0.16, 0.0], n: [0.5, 0.12, 1], r: 0.08, ...(o.ear || {}) };
  // Point on the muzzle's wrap surface: arc angle a, height y, pushed out by d.
  const W = (a, y, d = 0) => [(Rx + d) * Math.sin(a), y, zc + (Rz + d) * Math.cos(a)];
  const rc = 0.026; // rounding of the corners
  const top = (u) => y0 + 0.014 * (1 - u * u) - rc * 0.6;
  const bot = (u) => top(u) - gap * Math.pow(Math.max(0, 1 - u * u), 0.5);
  // Opening loop. phi: 0 right corner, pi/2 top center, pi left corner, 3pi/2 bottom center.
  const loop = (phi) => {
    const u = Math.cos(phi), sn = Math.sin(phi);
    const y = top(u) + (sn >= 0 ? rc * 0.6 * sn : (rc * 0.4 + gap) * sn);
    return { u, y, up: sn };
  };
  const hinge = P(0, y0 - 0.005, zc - 0.04);
  const H = {};
  const full = Math.atan2(gap, Rz + 0.04);
  /** Jaw rotation for an opening, where 1 is the bind pose. */
  H.jaw = (k) => (k - 1) * full;
  H.mouthAt = P(0, y0 - gap * 0.5, zc + Rz);
  H.weight = (p) => {
    const x = (p[0] - c[0]) / s, y = (p[1] - c[1]) / s, z = (p[2] - c[2]) / s;
    return 0.8 * smooth(y0, y0 - 0.06, y) * smooth(zc - 0.12, zc + 0.04, z) * smooth(y0 - gap - 0.22, y0 - gap - 0.1, y) * (1 - smooth(0.12, 0.24, Math.abs(x)));
  };

  H.sculpt = (S, bone = 'skull') => {
    S.on(bone);
    S.ball(P(0, 0.035, 0), R(0.255, 0.215, 0.235), { k: 0.08 * s });
    S.both(() => S.ball(P(0.1, -0.05, 0.03), R(0.155, 0.15, 0.165), { k: 0.07 * s }));
    // fill behind the muzzle so it grows out of the face
    S.ball(P(0, y0 - gap * 0.45, zc - 0.02), R(Rx * 0.98, gap * 0.5 + 0.055, Rz * 0.88), { k: 0.06 * s });
    H.eye = surf(S, P(0, 0.03, 0.02), o.eyeDir || [0.6, 0.24, 0.8]);
  };
  H.bones = (S, head = 'skull') => {
    S.bone('maw', head, hinge);
    S.both(() => S.bone('earL', head, P(E.at[0] * 0.8, E.at[1] * 0.8, E.at[2])));
    S.on(head);
  };
  /** Hollow the face behind the opening. Call after the body is blended in. */
  H.carve = (S) => {
    S.carve(() => {
      for (let i = -8; i <= 8; i++) {
        const u = (i / 8) * 0.94, a = u * span, t = top(u) + 0.022, b = bot(u) - 0.018, h = t - b, r = clamp(h / 2, 0.012, 0.03);
        const n = Math.max(1, Math.ceil((h - 2 * r) / 0.03) + 1);
        for (let k = 0; k < n; k++) {
          const y = n === 1 ? (t + b) / 2 : lerp(b + r, t - r, k / (n - 1));
          const p1 = W(a, y, 0.1), pm = W(a, y, 0), p0 = [pm[0] * 0.7, lerp(y, y0 - gap * 0.45, 0.3), zc + 0.02];
          S.limb(P(...p0), P(...pm), r * 0.8 * s, r * s, { k: 0.015 * s });
          S.limb(P(...pm), P(...p1), r * s, r * s, { k: 0.015 * s });
        }
      }
    }, 0.015 * s);
  };

  H.mesh = (M, head = 'skull', jaw = 'maw') => {
    const jw = (w) => (w > 0.999 ? [[jaw, 1]] : w < 0.001 ? [[head, 1]] : [[jaw, w], [head, 1 - w]]);
    const NU = 40;
    // Per loop sample: opening point in (arc length, y) and the outward 2D direction.
    const L = Rx * span;
    const at2 = (phi) => { const q = loop(phi); return [q.u * L, q.y]; };
    const samples = [];
    for (let i = 0; i < NU; i++) {
      const phi = (i / NU) * TAU, q = loop(phi), [x, y] = at2(phi);
      const a = at2(phi - 0.03), b = at2(phi + 0.03);
      let nx = b[1] - a[1], ny = -(b[0] - a[0]); const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
      // mostly vertical, turning outward at the corners
      const side = Math.sign(q.u) * Math.abs(q.u) ** 8, vert = Math.sign(q.up) * Math.abs(q.up) ** 0.4;
      nx = lerp(nx, side * 0.8, 0.85); ny = lerp(ny, vert, 0.85); const l2 = Math.hypot(nx, ny) || 1; nx /= l2; ny /= l2;
      const upK = smooth(-0.3, 0.3, q.up), mid = 1 - q.u * q.u;
      const thick = lerp(chin, lip * (0.42 + 0.58 * Math.pow(mid, 0.8)), upK);
      const out = lerp(-0.018, jut, upK) * (0.5 + 0.5 * mid);
      const w = (1 - smooth(-0.5, 0.05, q.up)) * (1 - smooth(0.75, 1.0, Math.abs(q.u)) * 0.7);
      samples.push({ x, y, nx, ny, thick, out, w, upK, q });
    }
    // profiles [across 0..1, depth] for the upper and lower lip
    const mk = (pr) => curve(pr.map(([a, d]) => [a * 0.1, d, 0]));
    const pu = mk([[-0.08, -0.04], [-0.04, -0.022], [0.0, -0.01], [0.08, 0.01], [0.22, 0.028], [0.4, 0.034], [0.6, 0.026], [0.78, 0.008], [0.92, -0.02], [1.02, -0.06], [1.08, -0.11], [1.1, -0.17]]);
    const pl = mk([[-0.1, -0.035], [-0.05, -0.02], [0.0, -0.01], [0.12, 0.004], [0.3, 0.014], [0.5, 0.016], [0.7, 0.011], [0.86, 0.0], [0.97, -0.02], [1.03, -0.055], [1.05, -0.11], [1.05, -0.17]]);
    const NV = 12;
    const lipPt = (S0, v) => {
      const q = pl.getPoint(v).lerp(pu.getPoint(v), S0.upK), k = q.x / 0.1;
      const d = S0.out + q.y;
      const x = S0.x + S0.nx * S0.thick * k, y = S0.y + S0.ny * S0.thick * k;
      // behind the lip the jaw runs straight back into the head
      const back = k > 0.8 ? Math.min(0, d - S0.out) : 0, p = W(x / Rx, y, d - back);
      p[0] *= 1 + back * 2.5; p[2] += back;
      return { p, k };
    };
    grid(M, NU, NV, (u, v) => {
      const S0 = samples[Math.round(u * NU) % NU], { p, k } = lipPt(S0, v);
      const w = S0.w * (1 - 0.5 * smooth(0.85, 1, v));
      return { p: P(...p), x: [k, S0.upK, S0.q.u], skin: jw(w), ao: lerp(0.7, 1, smooth(0.05, 0.3, v)) * lerp(1, 0.85, smooth(0.8, 1, v)) };
    }, (p) => [p[0] - c[0], 0, p[2] - c[2] - zc * s], { wrap: true, base: { id: PART.lip } });

    // cavity
    grid(M, NU, 6, (u, v) => {
      const S0 = samples[Math.round(u * NU) % NU], { p } = lipPt(S0, 0.04);
      const k = Math.sin(v * Math.PI / 2), cy = y0 - gap * 0.45;
      const e = v * v; const q = [lerp(p[0], p[0] * 0.1, e * 0.6 + k * 0.4), lerp(p[1], cy + (p[1] - cy) * 0.1, e * 0.7 + k * 0.3), lerp(p[2], zc + 0.02, Math.sqrt(v))];
      return { p: P(...q), x: [v, S0.upK, 0], skin: jw(S0.w * (1 - 0.3 * v)), ao: 0.8 };
    }, (p) => [c[0] - p[0], c[1] + (y0 - gap * 0.45) * s - p[1], 0.05], { wrap: true, base: { id: PART.maw, line: 0 } });

    // tongue
    const tg = [0, y0 - gap + 0.026, zc + Rz * 0.42], tr = [Rx * 0.6, 0.042, Rz * 0.45];
    M.grid(16, 8, (u, v) => {
      const a = u * TAU, b = (v - 0.5) * Math.PI, l = [Math.cos(b) * Math.sin(a), Math.sin(b), Math.cos(b) * Math.cos(a)];
      return { p: P(tg[0] + l[0] * tr[0], tg[1] + l[1] * tr[1] - l[2] * 0.028, tg[2] + l[2] * tr[2]), x: [l[2], l[1], 1] };
    }, { base: { id: PART.maw, skin: jaw, line: 0 } });

    M.both(() => {
      const u = o.fangAt ?? 0.6, f = W(u * span, top(u), jut * 0.5 - 0.012);
      horn(M, P(f[0], f[1] + 0.02, f[2]), P(f[0], f[1] - (o.fang ?? 0.034), f[2] + 0.002), 0.017 * s, { id: PART.tooth, skin: head, pow: 0.5, nu: 8, seg: 5, line: 0.5, flat: 0.8 });
      curlEar(M, P(...E.at), E.n, E.r * s, { id: PART.ear, skin: 'earL', thick: 0.62, nu: 20, nv: 10 });
    });
  };

  /** GLSL for the head's hand-built parts. Expects `float id`, `vec3 skin`, `vec3 cream`. */
  H.glsl = () => /* glsl */`
  if (id < 1.5) {
    col = cream*mix(vec3(.92,.86,.82), vec3(1.), smoothstep(-.05,.35,vX.x)); gSpec = .03;
    vec3 hl = (p - ${g3(c)})/${f5(s)};
    vec2 nq = cRot(-.8)*(vec2(abs(hl.x), hl.y) - vec2(.036, ${f5(y0 + 0.016 + lip * 0.55)}));
    col = mix(col, uLine*.8, lFill(cEll(nq, vec2(.0045,.012))*${f5(s)})*step(.5, vX.y)*step(${f5(zc + Rz * 0.7)}, hl.z)*.85);
  } else if (id < 2.5) {
    col = vX.z > .5 ? mix(uMouth*1.25, uTongue, smoothstep(-.9,.2,vX.x)) : mix(mix(uTongue*.85, uMouth*1.1, vX.y), uMouth*.7, smoothstep(.1,1.,vX.x)); gIn = .85;
  } else if (id < 3.5 || (id > 4.5 && id < 5.5)) {
    col = mix(vec3(.72,.7,.78), vec3(1.,.99,.97), smoothstep(.0,.5,vX.x)); gSpec = .25;
  } else if (id < 4.5) {
    col = skin;
    vec2 e = vX.xy; float front = smoothstep(.1,.4,vX.z);
    float g = lCurl(e, .95, .2, .6, -2.2);
    col = mix(col, col*vec3(.88,.78,.84), (1.-smoothstep(.15,.55,length(e-vec2(.06,.04))))*front*.7);
    col = mix(col, uLine*1.3, lFill((g-.04)*.08)*front*.75);
  }`;

  H.face = () => {
    const ew = (o.eyeW ?? 0.064) * s, eh = (o.eyeH ?? 0.072) * s, n = norm(mix(H.eye.n, [0.3, 0.1, 1], 0.3));
    const lift = (o.lift ?? 0.3) * eh;
    return /* glsl */`{
  ${decal('e', H.eye.p, n)}
  vec2 er = ${g2(ew, eh)}; const float S = ${f5(Math.min(ew, eh))};
  if (abs(ed) < ${f5(0.1 * s)} && length(e) < ${f5(Math.max(ew, eh) * 1.8)}) {
    float blink = uEye.x, strain = uEye.y, happy = uEye.z, hurt = uEye.w, psy = uFx.x, dizzy = uFx.y;
    vec3 ink = vec3(.05,.03,.04);
    e = cRot(${f5(o.tilt ?? 0.12)})*e; er *= 1.+uEye2.z*.08;
    float shape = cEll(e, er), ux = clamp(e.x/er.x,-1.2,1.2), bow = max(1.-ux*ux,0.);
    float cy = ${f5(lift)}, ob = 1.-blink;
    float top = mix(er.y*1.15, cy, blink) - strain*(er.y*.4-er.y*.3*ux)*ob - bow*er.y*.12*blink;
    float bot = mix(-er.y*1.15, cy, blink) - bow*er.y*.12*blink + happy*.5*er.y*ob;
    float ap = max(shape, max(e.y-top, bot-e.y));
    float emote = smoothstep(.4,.6,max(happy,hurt)), vis = (1.-emote)*(1.-smoothstep(.85,1.,blink));
    float ins = lFill(ap)*vis;
    col = mix(col, ink, lFill(ap-S*.075)*vis);
    col = mix(col, ink, lFill(max(abs(e.y-(cy-bow*er.y*.12))-S*.08*(.4+.6*bow), abs(e.x)-er.x*.9))*smoothstep(.8,.95,blink)*(1.-emote));
    vec3 ec = mix(uWhite, uWhite*vec3(.75,.75,.88), smoothstep(-S*.45,-S*.03,max(e.y-top, e.y<0.?-1.:shape))*.5);
    vec2 pp = e - er*${g2(o.px ?? -0.08, o.py ?? 0.2)} - vec2(uEye2.x*side, uEye2.y)*er*.22;
    float pr = S*.15*(1.-uEye2.z*.25)*(1.-strain*.15), pw = clamp(length(fwidth(e))*.7, 1e-4, S*.12);
    pr = max(pr, pw*1.4);
    ec = mix(ec, ink, (1.-smoothstep(pr-pw, pr+pw, length(pp*vec2(1.,.9))))*(1.-dizzy));
    vec2 de = e - vec2(0., cy*.6); float sr = length(de), sa = atan(de.y, de.x+1e-5), per = S*.32;
    float sp = abs(fract(sr/per - sa/6.28318 - uFace.w*1.2)-.5)*per;
    ec = mix(ec, ink, lFill(max(sp-S*.06, sr-S*.8))*dizzy);
    float pg = length(e/er);
    vec3 pc = mix(vec3(1.,.9,1.), vec3(.85,.4,1.), smoothstep(.1,1.,pg)) + .2*sin(pg*12.-uFace.w*12.);
    ec = mix(ec, pc*1.2, psy*.85);
    col = mix(col, ec, ins); gEye = ins*(1.-psy*.5); gGlow = max(gGlow, ins*psy*.5);
    vec2 me = e - vec2(0., cy);
    col = mix(col, ink, lFill(lHappy(me, S*.7, S*.11))*smoothstep(.4,.6,happy)*(1.-smoothstep(.4,.6,hurt)));
    col = mix(col, ink, lFill(lHurt(me, S*.7, S*.11))*smoothstep(.4,.6,hurt));
  }
}`;
  };
  return H;
}

/** Rounded claw. */
export function claw(M, a, dir, len, r, skin, o = {}) {
  const d = norm(dir), dn = o.down || [0, -1, 0];
  horn(M, add(a, d, -r * 0.7), add(add(a, d, len), dn, len * (o.hook ?? 0.15)), r, { id: PART.claw, skin, pow: o.pow ?? 1.2, bend: mul(dn, -len * 0.06), nu: o.nu || 10, seg: o.seg || 6, flat: o.flat ?? 0.85, line: 0.7 });
}

/** A sculpted tail blended into the body. `along(p)` returns the 0..1 position nearest a point. */
export function softTail(S, parent, pts, rad, n = 8, o = {}) {
  const c = curve(pts), M = 64, smp = [];
  for (let i = 0; i <= M; i++) smp.push(A(c.getPointAt(i / M)));
  const names = [];
  for (let i = 0; i < n; i++) { names.push('tl' + i); S.bone('tl' + i, i ? 'tl' + (i - 1) : parent, A(c.getPointAt(i / n))); }
  const K = o.seg || 24;
  for (let i = 0; i < K; i++) {
    const t0 = i / K, t1 = (i + 1) / K, b = Math.min(n - 1, Math.floor(((t0 + t1) / 2) * n));
    S.limb(A(c.getPointAt(t0)), A(c.getPointAt(t1)), rad(t0), rad(t1), { bone: names[b], k: i ? 0.004 : o.k ?? 0.06, group: 'tail' });
  }
  const along = (p) => {
    let best = 1e9, bt = 0;
    for (let i = 0; i < M; i++) {
      const a = smp[i], b = smp[i + 1], e = sub(b, a), w = sub(p, a), u = clamp(dot(w, e) / dot(e, e), 0, 1);
      const d = Math.hypot(w[0] - e[0] * u, w[1] - e[1] * u, w[2] - e[2] * u);
      if (d < best) { best = d; bt = (i + u) / M; }
    }
    return bt;
  };
  return { names, tip: smp[M], along, skin: (t) => chainSkin(names, t * n, parent, 1) };
}
