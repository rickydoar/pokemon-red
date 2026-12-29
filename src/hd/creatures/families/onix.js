import * as THREE from 'three';
import { ConvexHull } from 'three/addons/math/ConvexHull.js';
import { clamp, lerp, damp, smooth, rng } from '../../../core.js';

// Shared helpers for Brock's rock Pokémon (Geodude and Onix): chiseled stone, a stone shading
// pass on top of the kit skin, angular eyes, a clip player with free channels, and rig math.

export const V = (a) => (a.isVector3 ? a.clone() : new THREE.Vector3(a[0], a[1], a[2]));
export const A3 = (v) => [v.x, v.y, v.z];
export const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
export const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const f = (v) => (+v).toFixed(5);
export const v2 = (a, b) => `vec2(${f(a)},${f(b)})`;
export const v3 = (a) => `vec3(${f(a[0] ?? a.x)},${f(a[1] ?? a.y)},${f(a[2] ?? a.z)})`;

// ---------- sculpting ----------
/** Evenly spread, jittered directions. */
export function spread(n, seed, jitter = 0.25) {
  const R = rng(seed), out = [], ph = R() * 6.28;
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996 + ph;
    out.push(new THREE.Vector3(Math.cos(a) * r + (R() - 0.5) * jitter * 2, y + (R() - 0.5) * jitter * 2, Math.sin(a) * r + (R() - 0.5) * jitter * 2).normalize());
  }
  return out;
}

/** Shave flat facets off the current shell around an ellipsoid. depth is a fraction of the radius. */
export function chisel(S, c, r, { n = 12, seed = 1, depth = 0.1, vary = 0.06, k = 0.02, jitter = 0.25, skip } = {}) {
  const R = rng(seed * 7 + 3), rr = typeof r === 'number' ? [r, r, r] : r;
  for (const d of spread(n, seed, jitter)) {
    const cut = depth + (R() - 0.5) * 2 * vary;
    if (skip && skip(d)) continue;
    const rad = 1 / Math.hypot(d.x / rr[0], d.y / rr[1], d.z / rr[2]);
    const nrm = new THREE.Vector3(d.x / rr[0] ** 2, d.y / rr[1] ** 2, d.z / rr[2] ** 2).normalize();
    S.trim(() => S.plane(add(c, A3(d), rad * (1 - cut)), A3(nrm)), k);
  }
}

/** Local planar cut: removes a slab of half-size `half` lying outside the plane through p. */
export function shave(S, p, n, half, k = 0.01, up) {
  const N = V(n).normalize(), h = half[2] ?? half[0];
  S.carve(() => S.box(add(p, A3(N), h), [half[0], half[1], h], { dir: A3(N), up: up || (Math.abs(N.y) > 0.9 ? [0, 0, 1] : [0, 1, 0]), round: 0.004 }), k);
}

// ---------- shading ----------
export const ROCK_HEAD = /* glsl */`
uniform vec4 uRock; // x: sheen sweep 0..1, y: sheen strength
float gMouth = 0.;
vec4 rkNoise(vec3 p){ return (texture2D(uNoise, p.xy + p.z*.37) + texture2D(uNoise, p.zy*1.13 + vec2(.31,.57) + p.x*.29))*.5; }
float rkHalf(vec2 p, vec2 a, vec2 b){ vec2 e = normalize(b-a); return dot(p-a, vec2(-e.y, e.x)); }
float rkSmax(float a, float b, float k){ return -cSmin(-a, -b, k); }
// Signed distance to a clockwise quad.
float rkQuad(vec2 p, vec2 a, vec2 b, vec2 c, vec2 d, float k){
  return rkSmax(rkSmax(rkHalf(p,a,b), rkHalf(p,b,c), k), rkSmax(rkHalf(p,c,d), rkHalf(p,d,a), k), k);
}
`;

/** Painterly stone: broad tonal drift, worn light edges and cool dark creases. */
export const rockTone = (scale, amt = 1, edge = 1) => /* glsl */`{
  vec4 n = rkNoise(p*${f(scale)});
  float tone = smoothstep(.38,.62,n.r);
  col *= mix(vec3(1.), mix(vec3(.91,.91,.97), vec3(1.06,1.04,1.0), tone), ${f(amt)});
  col *= 1. - smoothstep(.6,.66,n.g)*.06*${f(amt)};
  float cv = (vAux.z-.5)*2.;
  col *= 1. + smoothstep(.1,.8,cv)*.16*${f(edge)}*vec3(1.,.97,.9);
  col *= mix(vec3(1.), vec3(.66,.62,.72), smoothstep(.08,.8,-cv)*${f(edge)});
}`;

const prepared = new WeakSet();
/** Stores smoothed curvature in aAux.z (0.5 flat, above convex, below concave). */
export function bakeCurvature(geo, scale = 1) {
  if (prepared.has(geo)) return; prepared.add(geo);
  const P = geo.attributes.position.array, N = geo.attributes.normal.array, I = geo.index.array, n = P.length / 3;
  const acc = new Float32Array(n), cnt = new Float32Array(n);
  const edge = (a, b) => {
    const dx = P[b * 3] - P[a * 3], dy = P[b * 3 + 1] - P[a * 3 + 1], dz = P[b * 3 + 2] - P[a * 3 + 2], l2 = dx * dx + dy * dy + dz * dz;
    if (l2 < 1e-12) return;
    const c = ((N[b * 3] - N[a * 3]) * dx + (N[b * 3 + 1] - N[a * 3 + 1]) * dy + (N[b * 3 + 2] - N[a * 3 + 2]) * dz) / l2;
    acc[a] += c; cnt[a]++; acc[b] += c; cnt[b]++;
  };
  for (let i = 0; i < I.length; i += 3) { edge(I[i], I[i + 1]); edge(I[i + 1], I[i + 2]); edge(I[i + 2], I[i]); }
  let cur = acc.map((v, i) => (cnt[i] ? clamp(v / cnt[i] / scale, -3, 3) : 0));
  for (let it = 0; it < 4; it++) {
    acc.fill(0); cnt.fill(0);
    const s = (a, b) => { acc[a] += cur[b]; cnt[a]++; acc[b] += cur[a]; cnt[b]++; };
    for (let i = 0; i < I.length; i += 3) { s(I[i], I[i + 1]); s(I[i + 1], I[i + 2]); s(I[i + 2], I[i]); }
    cur = cur.map((v, i) => (cnt[i] ? v * 0.4 + (acc[i] / cnt[i]) * 0.6 : v));
  }
  const X = geo.attributes.aAux;
  for (let i = 0; i < n; i++) X.array[i * 4 + 2] = Math.round(clamp(0.5 + cur[i] * 0.5, 0, 1) * 255);
  X.needsUpdate = true;
}

/** Per-vertex hook over the shared geometry, run once: fn(i, bone, pos, aux) may edit aux[i*4..]. */
export function eachVertex(geo, fn) {
  if (geo.userData.tagged) return; geo.userData.tagged = true;
  const P = geo.attributes.position.array, I = geo.attributes.skinIndex.array, X = geo.attributes.aAux, p = new THREE.Vector3();
  for (let i = 0; i < P.length / 3; i++) { p.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); fn(i * 4, I[i * 4], p, X.array); }
  X.needsUpdate = true;
}

/**
 * Extends the kit skin for stone: a broader form gradient so facets separate on both the lit
 * and the shaded side, plus a sweeping sheen for Harden.
 */
export function stoneSkin(ctx, key, { form = 0.5, shadow = 0.35, sweep = [0, 1], sheen = [1, 0.95, 0.85], sky = 0.12, model = 0 } = {}) {
  const mat = ctx.mesh.material, prev = mat.onBeforeCompile, u = { uRock: { value: new THREE.Vector4() } };
  Object.assign(mat.userData.u, u);
  mat.customProgramCacheKey = () => 'onixfam-' + key;
  mat.onBeforeCompile = (s, r) => {
    prev.call(mat, s, r);
    s.fragmentShader = s.fragmentShader
      .replace('float lit = ramp * mix(.72, 1., soft) * hdShadow;',
        `float rkF = clamp(nl, 0., 1.); float lit = ramp * mix(${f(1 - form)}, 1.15, rkF) * hdShadow;`)
      .replace('o.indirectDiffuse += mix(alb, alb*alb*1.6, .25*(1.-hdLit)) * amb * uHdShade * uHdB.w;',
        `float rkS = dot(wn, normalize(vec3(-.5,.8,.45)));
    o.indirectDiffuse += mix(alb, alb*alb*1.6, .25*(1.-hdLit)) * amb * uHdShade * uHdB.w * (1. + ${f(shadow)}*rkS*(1.-hdLit*.7));`)
      .replace('base += uGlowC*uFace.z*smoothstep(.5,.95,fr)*.9;', 'base += uGlowC*uFace.z*smoothstep(.5,.95,fr)*.9*(1.-gMouth);')
      .replace('outgoingLight = base + totalEmissiveRadiance',
        `{ vec3 rkN = transformDirectionByInverseViewMatrix(normal, viewMatrix); float rkK = dot(normal, normalize(vec3(-.55,.6,.58))); base *= mix(1., 1. + ${f(sky)}*(rkN.y*1.2 - .1) + ${f(model)}*(rkK - .55), (1.-gEye)*(1.-gIn)); }
  if (uRock.y > 0.) { float sw = (vHdL.y + vHdL.x*.6 - ${f(sweep[0])})/${f(sweep[1] - sweep[0])}; float b = 1.-smoothstep(0.,.09,abs(sw-uRock.x)); base += ${v3(sheen)}*(b*b*.45 + smoothstep(.6,.95,fr)*.3)*uRock.y*(1.-gEye)*(1.-gMouth); }
  outgoingLight = base + totalEmissiveRadiance`);
  };
  return u.uRock.value;
}

export function frame(n) {
  const N = V(n).normalize(), R = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), N).normalize();
  return { N, R, U: new THREE.Vector3().crossVectors(N, R) };
}

/**
 * Angular white eye with a small dark pupil, mirrored. Corners in units of `s`, clockwise from
 * inner-top: it, ot, ob, ib. +x points away from the midline. `cut` [low, high] trims the outer lower corner.
 */
export function rockEyes({ at, n, s, quad, pupil = [-0.2, -0.05], pr = [0.2, 0.3], depth = 1.6, round = 0.3, line = 0.08, blush = true, glint = 1, glare = 1, cut, mood = 0, emote = 0.8, lift = 1 }) {
  const F = frame(n), [it, ot, ob, ib] = quad;
  const cx = (it[0] + ot[0] + ob[0] + ib[0]) / 4, cy = (it[1] + ot[1] + ob[1] + ib[1]) / 4;
  const hw = (Math.max(ot[0], ob[0]) - Math.min(it[0], ib[0])) / 2;
  const slope = (ot[1] - it[1]) / (ot[0] - it[0]);
  const S = `*${f(s)}`;
  return /* glsl */`{
  vec3 ed = q - ${v3(at)}; vec2 e = vec2(dot(ed, ${v3(F.R)}), dot(ed, ${v3(F.U)}))/${f(s)};
  if (abs(dot(ed, ${v3(F.N)})) < ${f(depth * s)} && length(e) < 3.) {
    float blink=uEye.x, angry=uEye.y*${f(glare)}, happy=uEye.z, hurt=uEye.w, wide=uEye2.z;
    ${blush ? `col = mix(col, vec3(1.,.25,.18), (1.-smoothstep(0.,.75,length((e-vec2(${f(cx + 0.35)},${f(cy - 1.0)}))*vec2(.8,1.5))))*.22*uFace.y);` : ''}
    vec2 it=${v2(...it)}, ot=${v2(...ot)}, ob=${v2(...ob)}, ib=${v2(...ib)};
    it.y += wide*${f(0.4 * lift)} - angry*.16; ot.y += wide*${f(0.2 * lift)} - angry*.04; ob.y += angry*.12 - wide*.1; ib.y += angry*.08 - wide*.08;
    vec2 mt = mix(ib, it, .3), mo = mix(ob, ot, .3);
    vec2 ct = mix(it, mt, blink), co = mix(ot, mo, blink), cb = mix(ib, mt, blink), cbo = mix(ob, mo, blink);
    ct.y += .02*blink; co.y += .02*blink;
    float d = rkQuad(e, ct, co, cbo, cb, ${f(round)});${cut ? `
    d = rkSmax(d, rkHalf(e, ${v2(...cut[1])}, ${v2(...cut[0])}), ${f(round)});` : ''}
    float vis = (1.-smoothstep(.35,.6,max(happy,hurt)))*(1.-smoothstep(.8,.95,blink));
    float top = rkHalf(e, ct, co);
    float inside = cFill(d${S})*vis;
    float ow = mix(${f(line)}, ${f(line * 2)}, smoothstep(-.5,-.1,top));
    float outline = cFill((d-ow)${S})*vis;
    vec3 ec = mix(uWhite, uWhite*vec3(.6,.62,.78), smoothstep(-.4,-.1,top)*.6);
    vec2 ip = e - ${v2(...pupil)} - vec2(uEye2.x*side*.2, uEye2.y*.1 - angry*.04);
    vec2 ir = ${v2(...pr)}*(1.-wide*.22-angry*.1);
    ec = mix(ec, mix(uIris2, uIris, smoothstep(-.9,.2,ip.y/ir.y)), cFill(cEll(ip, ir)${S}));
    float gl = ${glint ? `cFill(length(vec2(ip.x*side, ip.y)-ir*vec2(.3,.4))-ir.x*${f(0.34 * glint)})` : '0.'};
    ec = mix(ec, vec3(1.), gl); gGlint = gl*inside*.6;
    col = mix(col, uLine, outline); col = mix(col, ec, inside); gEye = inside;
    vec2 c = e - ${v2(cx, cy + mood)};
    float W = ${f(hw)};
    vec2 cl = cRot(${f(-Math.atan(slope) * 0.5)})*c;
    float ux = clamp(cl.x/W,-1.,1.), bow = 1.-ux*ux;
    float closed = cFill(max(abs(cl.y+.2+.1*bow)-${f(line * 1.6)}*(.4+.6*bow), abs(cl.x)-W*.95)${S})*smoothstep(.75,.92,blink)*(1.-smoothstep(.35,.6,max(happy,hurt)));
    float R = W*${f(emote)}; vec2 hp = c-vec2(0.,-R*.65);
    float joy = cFill(max(abs(length(hp*vec2(1.,.9))-R)-${f(line * 1.8)}, -hp.y+R*.2)${S})*smoothstep(.35,.6,happy);
    float hd = min(cSeg(c, vec2(R*.8,R*.65), vec2(-R*.7,0.)), cSeg(c, vec2(R*.8,-R*.65), vec2(-R*.7,0.)))-${f(line * 1.8)};
    col = mix(col, uLine, max(max(closed, joy), cFill(hd${S})*smoothstep(.35,.6,hurt)));
  }
}`;
}

// ---------- animation ----------
const EASE = {
  io: (t) => t * t * (3 - 2 * t), out: (t) => 1 - (1 - t) ** 3, snap: (t) => 1 - (1 - t) ** 4, in: (t) => t * t * t, in2: (t) => t * t,
  lin: (t) => t, back: (t) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2, slow: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
};
const FACE = ['mouth', 'blink', 'angry', 'happy', 'hurt', 'wide', 'blush', 'glow', 'shake', 'down', 'sheen'];

/**
 * Builds a clip set over free-form channels. `alias` expands shorthand keys, e.g. { x: ['lx','rx'] }.
 * Keys are [t, pose, ease]; unspecified channels are 0.
 */
export function clipSet(names, alias, build) {
  const ch = [...new Set([...FACE, ...names])];
  const full = (o = {}) => {
    const r = {}; for (const k of ch) r[k] = 0;
    for (const k in o) {
      if (alias[k]) for (const a of alias[k]) r[a] = o[k];
      else if (k in r) r[k] = o[k];
      else throw new Error('unknown channel ' + k);
    }
    return r;
  };
  const clip = (dur, keys, extra = {}) => ({ dur, keys: keys.map(([t, o, e = 'io']) => ({ t, p: full(o), e: EASE[e] })), ...extra });
  const set = build(clip);
  return { ch, full, ...set, idle: full(set.idle), battle: full(set.battle), windup: full(set.windup), strike: full(set.strike) };
}

function sample(c, ch, k, out) {
  const K = c.keys; let i = 0; while (i < K.length - 2 && k > K[i + 1].t) i++;
  const a = K[i], b = K[i + 1], t = b.e(clamp((k - a.t) / Math.max(1e-5, b.t - a.t), 0, 1));
  for (const n of ch) out[n] = a.p[n] + (b.p[n] - a.p[n]) * t;
}

const _l = new THREE.Vector3();
/**
 * Replaces the kit's clip player on one instance, keeping its contract (names, opts, fast
 * variants after a charge, scaled hits, held faint). `apply(st)` poses the rig.
 */
export function animator(ctx, set, apply, { eyeY = 0.6 } = {}) {
  const ch = set.ch, c = ctx.c;
  const st = { o: set.full(), t: ctx.t, dt: 0, mv: 0, bat: 0, clip: null, k: 0, act: 0, lookY: 0, lookP: 0, glance: 0, fresh: true, lunge: 0 };
  const P = set.full(), C = set.full(), from = set.full();
  let cur = null, fade = 1, fadeDur = 0.1, lastCharge = -9, fidT = 4 + Math.random() * 5, started = false;
  let blinkT = 1.5 + Math.random() * 3, blinkP = -1, glanceT = 2, glance = 0;
  const snap = (d) => { Object.assign(from, st.o); fade = 0; fadeDur = d; };
  const addP = (src, w) => { if (w > 0) for (const k of ch) P[k] += src[k] * w; };

  c.play = (name, opts) => {
    let cl = Object.prototype.hasOwnProperty.call(set.clips, name) ? set.clips[name] : null;
    if (!cl || (cur?.name === 'faint' && name === 'hit')) return 0;
    opts = opts || {};
    const dur = opts.dur > 0 && Number.isFinite(+opts.dur) ? clamp(+opts.dur, 0.05, 20) : cl.dur;
    const a = cl.scaled ? lerp(0.6, 1.1, clamp(Number.isFinite(opts.power) ? opts.power : 0.6, 0, 1)) : 1;
    const primed = cur?.name === 'charge' || st.t - lastCharge < 0.6 || c.lunge < -0.2 || st.lunge < -0.2;
    const fast = !!set.fast?.[name] && (opts.windup === undefined ? primed : !opts.windup); if (fast) cl = set.fast[name];
    const sn = fast || name === 'hit' || name === 'intro';
    snap(name === 'intro' ? 0.001 : sn ? 0.06 : 0.12);
    cur = { name, clip: cl, t: 0, dur, amp: a, snap: sn };
    if (name === 'intro') { fade = 1; st.fresh = true; ctx.c.update(0); }
    return dur;
  };

  st.update = (dt) => {
    st.dt = dt; st.t += dt; st.mv = ctx.mv;
    if (!started) { st.bat = c.battle ? 1 : 0; if (dt > 0) started = true; } else st.bat = damp(st.bat, c.battle ? 1 : 0, 5, dt);
    st.lunge = damp(st.lunge, clamp(c.lunge || 0, -1, 1.4), 16, dt);
    Object.assign(P, set.idle); addP(set.battle, st.bat);
    const cw = cur && !cur.fid ? 1 : 0;
    if (!cur && !c.battle && st.mv < 0.05 && set.fidgets?.length && (fidT -= dt) < 0) { const cl = set.fidgets[Math.floor(Math.random() * set.fidgets.length)]; cur = { name: 'fidget', clip: cl, t: 0, dur: cl.dur, amp: 1, fid: true }; fidT = 6 + Math.random() * 7; }
    else if (cur?.fid && (c.battle || st.mv > 0.3 || c.wobble > 0.1)) { snap(0.25); cur = null; }
    if (st.lunge < 0) addP(set.windup, -st.lunge * (1 - cw * 0.7)); else addP(set.strike, Math.min(st.lunge, 1.2) * 0.85 * (1 - cw * 0.7));
    st.wobble = c.wobble > 0 && !(cur && (cur.name === 'hit' || cur.name === 'faint')) ? c.wobble : 0;
    if (st.wobble) { P.hurt = Math.max(P.hurt, st.wobble > 0.4 ? 1 : 0); P.mouth += 0.4 * st.wobble; }
    let act = 0;
    if (cur) {
      cur.t += dt / cur.dur; const k = Math.min(1, cur.t); sample(cur.clip, ch, k, C);
      act = cur.clip.hold ? 1 : (cur.snap ? 1 : smooth(0, 0.08, k)) * (1 - smooth(0.85, 1, k));
      const w = act * cur.amp; for (const n of ch) P[n] = lerp(P[n], C[n] + set.idle[n], w);
      if (cur.amp < 1) P.hurt = Math.max(P.hurt, C.hurt * act);
      st.k = k; st.clip = cur.name;
      if (cur.t >= 1 && !cur.clip.hold) { if (cur.name === 'charge') lastCharge = st.t; cur = null; st.clip = null; st.k = 0; }
    } else { st.clip = null; st.k = 0; }
    st.act = act;
    let ly = 0, lp = 0;
    if (c.lookAt && Number.isFinite(c.lookAt.x)) {
      _l.copy(c.lookAt); c.obj.worldToLocal(_l); _l.y -= eyeY; const d = Math.hypot(_l.x, _l.z);
      if (d > 1e-3) { ly = clamp(Math.atan2(_l.x, _l.z), -1, 1); lp = clamp(-Math.atan2(_l.y, d), -0.4, 0.4); }
    }
    const lw = cur?.clip.hold ? 0 : 1 - act * 0.6;
    st.lookY = damp(st.lookY, ly * lw, 6, dt); st.lookP = damp(st.lookP, lp * lw, 6, dt);
    glanceT -= dt; if (glanceT < 0) { glanceT = 1.8 + Math.random() * 3; glance = Math.random() < 0.45 ? 0 : (Math.random() - 0.5) * 1.4; }
    st.glance = damp(st.glance, glance * (1 - st.mv) * (1 - st.bat * 0.7) * (1 - act), 5, dt);
    if (fade < 1) { fade = Math.min(1, fade + dt / fadeDur); const w = EASE.io(fade); for (const n of ch) st.o[n] = lerp(from[n], P[n], w); } else Object.assign(st.o, P);
    blinkT -= dt; if (blinkT < 0 && blinkP < 0) { blinkP = 0; blinkT = Math.random() < 0.2 ? 0.3 : 2.2 + Math.random() * 3.5; }
    if (blinkP >= 0) { blinkP += dt / 0.18; if (blinkP >= 1) blinkP = -1; }
    st.blink = blinkP >= 0 ? Math.sin(blinkP * Math.PI) : 0;
    ctx.pivot.position.set(0, 0, 0); ctx.pivot.rotation.set(0, 0, 0); ctx.pivot.scale.set(1, 1, 1);
    apply(st);
    st.fresh = false;
  };
  // Runs after the kit has written its own face uniforms.
  st.face = () => {
    const o = st.o, u = ctx.u;
    u.uEye.value.set(clamp(Math.max(o.blink, st.blink), 0, 1), clamp(o.angry, 0, 1), clamp(o.happy, 0, 1), clamp(o.hurt, 0, 1));
    u.uEye2.value.set(clamp(st.lookY * 2 + st.glance, -1, 1), clamp(-st.lookP * 2, -1, 1), clamp(o.wide, 0, 1), 1);
    u.uFace.value.set(clamp(o.mouth, 0, 1.3), clamp(o.blush, 0, 1), Math.max(0, o.glow), st.t);
    if (u.uRock) { u.uRock.value.x = lerp(-0.3, 1.3, clamp(o.sheen, 0, 1)); u.uRock.value.y = smooth(0, 0.15, o.sheen) * (1 - smooth(0.85, 1, o.sheen)); }
  };
  return st;
}

// ---------- rig ----------
export class Spring {
  constructor(k = 90, c = 10) { this.x = 0; this.v = 0; this.k = k; this.c = c; }
  step(t, dt) {
    if (dt <= 0) return this.x;
    const n = Math.ceil(dt / 0.01), h = dt / n;
    for (let i = 0; i < n; i++) { this.v += ((t - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; }
    return this.x;
  }
  reset(t) { this.x = t; this.v = 0; return t; }
  /** Follows target and returns the clamped lag. */
  lag(t, dt, max, fresh) { if (fresh) this.reset(t); return clamp(this.step(t, dt) - t, -max, max); }
}

const hulls = new WeakMap();
/** Extreme points of each bone's vertices, in bind space. */
export function hull(geo) {
  if (hulls.has(geo)) return hulls.get(geo);
  const P = geo.attributes.position.array, I = geo.attributes.skinIndex.array, n = P.length / 3;
  const dirs = spread(64, 5, 0);
  for (const d of [[0, -1, 0], [0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]]) dirs.push(V(d));
  const D = dirs.length, best = [], idx = [];
  for (let i = 0; i < n; i++) {
    const b = I[i * 4], x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
    if (!best[b]) { best[b] = new Float32Array(D).fill(-1e9); idx[b] = new Int32Array(D); }
    for (let j = 0; j < D; j++) { const d = x * dirs[j].x + y * dirs[j].y + z * dirs[j].z; if (d > best[b][j]) { best[b][j] = d; idx[b][j] = i; } }
  }
  const out = Array.from(idx, (B) => (B ? [...new Set(B)].map((i) => new THREE.Vector3(P[i * 3], P[i * 3 + 1], P[i * 3 + 2])) : []));
  hulls.set(geo, out); return out;
}

/** Lowest y of a set of points moved by matrix m. */
export function lowY(pts, m) {
  const e = m.elements; let lo = 1e9;
  for (let i = 0; i < pts.length; i++) { const p = pts[i], y = e[1] * p.x + e[5] * p.y + e[9] * p.z + e[13]; if (y < lo) lo = y; }
  return lo;
}
const _t = new THREE.Matrix4();
/** Skinning matrix of a bone relative to `top`. */
export function skinMat(b, top, out) {
  out.identity();
  for (let n = b; n && n !== top; n = n.parent) { n.updateMatrix(); out.premultiply(n.matrix); }
  const o = b.userData.bind; return out.multiply(_t.makeTranslation(-o.x, -o.y, -o.z));
}

const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _fm = new THREE.Matrix4();
/** Rotation whose +Y follows dir and whose +Z leans toward pole. */
export function aim(out, dir, pole) {
  _y.copy(dir).normalize(); _x.crossVectors(_y, pole);
  if (_x.lengthSq() < 1e-8) _x.set(Math.abs(_y.x) < 0.9 ? 1 : 0, 0, Math.abs(_y.x) < 0.9 ? 0 : 1).cross(_y);
  _x.normalize(); _z.crossVectors(_x, _y);
  return out.setFromRotationMatrix(_fm.makeBasis(_x, _y, _z));
}

const _d = new THREE.Vector3(), _p = new THREE.Vector3();
/** Two-bone IK. Writes elbow and (clamped) wrist positions. */
export function ik2(sh, target, l1, l2, pole, elbow, wrist) {
  const D = _d.subVectors(target, sh); let d = D.length();
  if (d < 1e-5) { D.set(0, -1, 0); d = 1e-5; } else D.divideScalar(d);
  d = clamp(d, Math.abs(l1 - l2) + 0.3 * l1, (l1 + l2) * 0.99);
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  _p.copy(pole).addScaledVector(D, -pole.dot(D));
  if (_p.lengthSq() < 1e-8) _p.set(0, 0, 1).addScaledVector(D, -D.z);
  _p.normalize();
  elbow.copy(sh).addScaledVector(D, a).addScaledVector(_p, h);
  wrist.copy(sh).addScaledVector(D, d);
}

/** Plane through three points, facing away from `inside`. */
export function pl(a, b, c, inside, tag = 0) {
  const A = V(a), n = V(b).sub(A).cross(V(c).sub(A)).normalize();
  if (V(inside).sub(A).dot(n) > 0) n.negate();
  return [a, A3(n), tag];
}
/** Repeats every off-axis plane on the other side. */
export const mirrorPlanes = (L) => L.flatMap((q) => (Math.abs(q[1][0]) > 1e-6 ? [q, [[-q[0][0], q[0][1], q[0][2]], [-q[1][0], q[1][1], q[1][2]], q[2]]] : [q]));

// ---------- explicit stone meshes (baked by tools/bake/onix.mjs) ----------
/** Polygon mesh under construction: shared corner positions plus faces. */
export class Cage {
  constructor() { this.v = []; this.f = []; }
  vert(p) { this.v.push(V(p)); return this.v.length - 1; }
  face(ids, tag = 0) { this.f.push({ v: ids, tag }); return this; }
  normal(fc) {
    const n = new THREE.Vector3(), L = fc.v.length;
    for (let i = 0; i < L; i++) { const a = this.v[fc.v[i]], b = this.v[fc.v[(i + 1) % L]]; n.x += (a.y - b.y) * (a.z + b.z); n.y += (a.z - b.z) * (a.x + b.x); n.z += (a.x - b.x) * (a.y + b.y); }
    return n.normalize();
  }
  center(fc) { const c = new THREE.Vector3(); for (const i of fc.v) c.add(this.v[i]); return c.multiplyScalar(1 / fc.v.length); }
  /** Makes every face wind outward from point `inside` (convex cages). */
  orient(inside) {
    for (const fc of this.f) if (this.normal(fc).dot(this.center(fc).sub(inside)) < 0) fc.v.reverse();
    return this;
  }
  transform(m) { for (const p of this.v) p.applyMatrix4(m); return this; }
  clone() { const c = new Cage(); c.v = this.v.map((p) => p.clone()); c.f = this.f.map((fc) => ({ v: [...fc.v], tag: fc.tag })); return c; }
  /** Convex hull of points with coplanar triangles merged. */
  static hull(pts) {
    const h = new ConvexHull().setFromPoints(pts.map(V)), c = new Cage(), map = new Map();
    const id = (p) => { if (!map.has(p)) map.set(p, c.vert(p)); return map.get(p); };
    const seen = new Set();
    for (const f0 of h.faces) {
      if (seen.has(f0)) continue;
      const grp = [f0]; seen.add(f0);
      for (let g = 0; g < grp.length; g++) {
        let e = grp[g].edge;
        do { const o = e.twin.face; if (!seen.has(o) && o.normal.dot(f0.normal) > 0.9995) { seen.add(o); grp.push(o); } e = e.next; } while (e !== grp[g].edge);
      }
      const S = new Set(grp), next = new Map();
      for (const fc of grp) { let e = fc.edge; do { if (!S.has(e.twin.face)) next.set(e.twin.vertex, e.vertex); e = e.next; } while (e !== fc.edge); }
      const start = next.keys().next().value, loop = []; let cur = start;
      do { loop.push(id(cur.point)); cur = next.get(cur); } while (cur && cur !== start && loop.length < 200);
      c.face(loop);
    }
    return c;
  }
  /** Convex solid bounded by planes [[point, normal], ...]. */
  static planes(list, size = 2, mid = [0, 0, 0], weld) {
    const M = V(mid), s = size, P = (x, y, z) => new THREE.Vector3(x * s, y * s, z * s).add(M);
    let polys = [
      [P(1, -1, -1), P(1, 1, -1), P(1, 1, 1), P(1, -1, 1)], [P(-1, -1, -1), P(-1, -1, 1), P(-1, 1, 1), P(-1, 1, -1)],
      [P(-1, 1, -1), P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1)], [P(-1, -1, -1), P(1, -1, -1), P(1, -1, 1), P(-1, -1, 1)],
      [P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1)], [P(-1, -1, -1), P(-1, 1, -1), P(1, 1, -1), P(1, -1, -1)],
    ].map((v) => ({ v, tag: 0 }));
    for (const [p, n, tag = 0] of list) {
      const N = V(n).normalize(), d = N.dot(V(p)), cap = [], out = [];
      for (const poly of polys) {
        const r = [], L = poly.v.length;
        for (let i = 0; i < L; i++) {
          const a = poly.v[i], b = poly.v[(i + 1) % L], da = N.dot(a) - d, db = N.dot(b) - d;
          if (da <= 0) r.push(a);
          if ((da < 0 && db > 0) || (da > 0 && db < 0)) { const q = a.clone().lerp(b, da / (da - db)); r.push(q); cap.push(q); }
          else if (da === 0) cap.push(a);
        }
        if (r.length >= 3) out.push({ v: r, tag: poly.tag });
      }
      if (cap.length >= 3) {
        const c = cap.reduce((a, q) => a.add(q), new THREE.Vector3()).multiplyScalar(1 / cap.length);
        const u = cap[0].clone().sub(c).normalize(), w = N.clone().cross(u);
        const uniq = []; for (const q of cap) if (!uniq.some((o) => o.distanceToSquared(q) < 1e-12)) uniq.push(q);
        const ang = (q) => { const t = q.clone().sub(c); return Math.atan2(t.dot(w), t.dot(u)); };
        uniq.sort((a, b) => ang(a) - ang(b));
        if (uniq.length >= 3) out.push({ v: uniq, tag });
      }
      polys = out;
    }
    const c = new Cage(), eps = size * (weld ?? 2e-4);
    const id = (p) => { for (let i = 0; i < c.v.length; i++) if (c.v[i].distanceToSquared(p) < eps * eps) return i; return c.vert(p); };
    for (const poly of polys) {
      const ids = []; for (const p of poly.v) { const i = id(p); if (ids[ids.length - 1] !== i) ids.push(i); }
      if (ids.length > 1 && ids[0] === ids[ids.length - 1]) ids.pop();
      if (new Set(ids).size >= 3) c.face(ids, poly.tag);
    }
    return c;
  }
  /** Loft through rings of equal length, capped at both ends. */
  static loft(rings, { capA = true, capB = true, tag } = {}) {
    const c = new Cage(), n = rings[0].length, R = rings.map((r) => r.map((p) => c.vert(p)));
    for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < n; i++) { const k = (i + 1) % n; c.face([R[j][i], R[j][k], R[j + 1][k], R[j + 1][i]], tag ? tag(j, i) : 0); }
    if (capA) c.face([...R[0]].reverse(), tag ? tag(-1, 0) : 0);
    if (capB) c.face([...R[R.length - 1]], tag ? tag(R.length, 0) : 0);
    return c.fixWinding();
  }
  fixWinding() {
    let vol = 0;
    for (const fc of this.f) for (let i = 1; i < fc.v.length - 1; i++) { const a = this.v[fc.v[0]], b = this.v[fc.v[i]], d = this.v[fc.v[i + 1]]; vol += a.dot(_x.crossVectors(b, d)); }
    if (vol < 0) for (const fc of this.f) fc.v.reverse();
    return this;
  }
}

/** Collects beveled cages into one skinned mesh. */
export class StoneMesh {
  constructor() { this.pos = []; this.nor = []; this.bone = []; this.edge = []; this.tint = []; this.layer = []; this.face = []; this.idx = []; this.occ = []; this.ao = []; }
  get n() { return this.bone.length; }
  /**
   * o: { bone, bevel, tint, layer, face, soft (0..1 blend toward smooth normals), rings, tagLayer(tag) }
   */
  add(cage, o = {}) {
    const F = cage.f, N = F.map((fc) => cage.normal(fc)), C = F.map((fc) => cage.center(fc));
    const bevel = o.bevel ?? 0.006, soft = o.soft ?? 0, start = this.n;
    const vn = cage.v.map(() => new THREE.Vector3());
    F.forEach((fc, i) => { for (const v of fc.v) vn[v].add(N[i]); });
    vn.forEach((n) => n.normalize());
    const emit = (p, n, edge, tag) => {
      this.pos.push(p.x, p.y, p.z); this.nor.push(n.x, n.y, n.z); this.bone.push(o.bone); this.edge.push(edge);
      this.tint.push(o.tint ?? 0.5); this.layer.push((o.tagLayer && o.tagLayer(tag)) ?? o.layer ?? -1); this.face.push(o.face ? 1 : 0);
      return this.n - 1;
    };
    const inner = [];
    F.forEach((fc, fi) => {
      const L = fc.v.length, P = fc.v.map((i) => cage.v[i]), n = N[fi];
      let minR = 1e9;
      const en = P.map((a, i) => { const b = P[(i + 1) % L], e = b.clone().sub(a).normalize(), m = n.clone().cross(e).normalize(); minR = Math.min(minR, Math.abs(C[fi].clone().sub(a).dot(m))); return m; });
      const b = Math.min(bevel, minR * 0.45);
      const ring = P.map((a, i) => {
        const m0 = en[(i + L - 1) % L], m1 = en[i], bis = m0.clone().add(m1);
        if (bis.lengthSq() < 1e-8) bis.copy(m1); bis.normalize();
        const s = b / Math.max(0.35, bis.dot(m1));
        return a.clone().addScaledVector(bis, s);
      });
      const nrm = (i) => (soft ? n.clone().lerp(vn[fc.v[i]], soft).normalize() : n);
      const ids = ring.map((p, i) => emit(p, nrm(i), o.wear ?? 1, fc.tag));
      inner.push(ids);
      // interior rings carry occlusion gradients
      const rings = o.rings ?? (minR > bevel * 5 ? 2 : minR > bevel * 2.5 ? 1 : 0);
      let prev = ids;
      for (let r = 1; r <= rings; r++) {
        const t = r === 1 ? Math.min(0.5, (bevel * 2.2) / minR) : 0.6;
        const cur = ring.map((p, i) => emit(p.clone().lerp(C[fi], t), soft ? nrm(i).lerp(n, t).normalize() : n, 0, fc.tag));
        for (let i = 0; i < L; i++) { const j = (i + 1) % L; this.idx.push(prev[i], prev[j], cur[j], prev[i], cur[j], cur[i]); }
        prev = cur;
      }
      if (rings || L > 4) { const c = emit(C[fi], n, 0, fc.tag); for (let i = 0; i < L; i++) this.idx.push(prev[i], prev[(i + 1) % L], c); }
      else if (L === 4 && ring[1].distanceToSquared(ring[3]) < ring[0].distanceToSquared(ring[2])) this.idx.push(prev[1], prev[2], prev[3], prev[1], prev[3], prev[0]);
      else for (let i = 1; i < L - 1; i++) this.idx.push(prev[0], prev[i], prev[i + 1]);
    });
    // chamfers between faces
    const E = new Map(), key = (a, b) => a * 100000 + b;
    F.forEach((fc, fi) => fc.v.forEach((a, i) => E.set(key(a, fc.v[(i + 1) % fc.v.length]), [fi, i])));
    const around = cage.v.map(() => new Map());
    for (const [fi, i] of E.values()) {
      const fc = F[fi], L = fc.v.length, a = fc.v[i], j = (i + 1) % L, b = fc.v[j], tw = E.get(key(b, a));
      if (!tw) continue;
      around[a].set(fi, tw[0]);
      if (a < b) { const [gi, g] = tw, h = (g + 1) % F[gi].v.length; this.idx.push(inner[fi][j], inner[fi][i], inner[gi][h], inner[fi][j], inner[gi][h], inner[gi][g]); }
    }
    around.forEach((nx, v) => {
      if (nx.size < 3) return;
      const s = nx.keys().next().value, loop = []; let cur = s;
      do { loop.push(inner[cur][F[cur].v.indexOf(v)]); cur = nx.get(cur); } while (cur !== undefined && cur !== s && loop.length <= nx.size);
      for (let i = 1; i < loop.length - 1; i++) this.idx.push(loop[0], loop[i + 1], loop[i]);
    });
    if (o.occlude !== false) {
      const K = o.proxy || cage, box = new THREE.Box3().setFromPoints(K.v), sph = box.getBoundingSphere(new THREE.Sphere());
      this.occ.push({ start, end: this.n, sph, planes: K.f.map((fc) => { const n = K.normal(fc); return [n, n.dot(K.center(fc))]; }) });
    }
    return this;
  }
  /** Ambient occlusion against the other convex pieces. */
  bakeAO(reach = 0.08, skip, floor = 0.15) {
    const dirs = spread(40, 3, 0), p = new THREE.Vector3(), n = new THREE.Vector3(), o = new THREE.Vector3();
    const owner = new Int32Array(this.n).fill(-1); this.occ.forEach((q, i) => owner.fill(i, q.start, q.end));
    for (let i = 0; i < this.n; i++) {
      p.fromArray(this.pos, i * 3); n.fromArray(this.nor, i * 3); o.copy(p).addScaledVector(n, reach * 0.03);
      const near = this.occ.filter((q, k) => k !== owner[i] && q.sph.center.distanceTo(o) < q.sph.radius + reach && !(skip && skip(this.bone[i], this.bone[q.start])));
      let vis = 0, tot = 0;
      for (const d of dirs) {
        const w = d.dot(n); if (w < 0.15) continue;
        tot += w; let hit = reach;
        for (const q of near) {
          let t0 = 0, t1 = hit, ok = true;
          for (const [pn, pd] of q.planes) {
            const den = pn.dot(d), dist = pd - pn.dot(o);
            if (Math.abs(den) < 1e-9) { if (dist < 0) { ok = false; break; } continue; }
            const t = dist / den;
            if (den < 0) { if (t > t0) t0 = t; } else if (t < t1) t1 = t;
            if (t0 > t1) { ok = false; break; }
          }
          if (ok) hit = Math.min(hit, t0);
        }
        vis += w * Math.min(1, floor + ((1 - floor) * hit) / reach);
      }
      this.ao[i] = tot ? vis / tot : 1;
    }
    return this;
  }
}

/** A faceted boulder cage around the origin; r is [x, y, z]. */
export function boulderCage(r, seed, { n = 18, vary = 0.08, chips = 2 } = {}) {
  const R = rng(seed * 13 + 1), L = [];
  const face = (d, cut) => {
    const rad = 1 / Math.hypot(d.x / r[0], d.y / r[1], d.z / r[2]);
    const nrm = new THREE.Vector3(d.x / r[0] ** 2, d.y / r[1] ** 2, d.z / r[2] ** 2).normalize();
    L.push([A3(d.clone().multiplyScalar(rad * (1 - cut))), A3(nrm)]);
  };
  for (const d of spread(n, seed, 0.25)) face(d, (R() - 0.5) * 2 * vary);
  for (const d of spread(9, seed + 77, 0.6).slice(3, 3 + chips)) face(d, 0.12 + R() * 0.06);
  return Cage.planes(L, Math.max(...r) * 2, [0, 0, 0], 0.02);
}

/**
 * Closed cage from half cross-sections. Each row lists points from the top midline (x=0) around
 * the +X side to the bottom midline (x=0). tag(row, col) labels faces; caps close both ends.
 */
export function halfLoft(rows, tag) {
  const n = rows[0].length;
  const rings = rows.map((r) => [...r, ...r.slice(1, -1).reverse().map(([x, y, z]) => [-x, y, z])]);
  const M = rings[0].length;
  return Cage.loft(rings, { tag: tag && ((j, i) => tag(j, i < n - 1 ? i : M - 1 - i)) });
}
