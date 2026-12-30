// Shared helpers for the Bellsprout line and Venomoth: hollow bell bodies with rolled lips,
// rigged leaves and vines, custom eyes, and a common set of plant animations.
import * as THREE from 'three';
import { creature, clip } from '../kit/index.js';
import { NEUTRAL, expand } from '../kit/clips.js';
import { clamp, lerp, smooth } from '../../../core.js';
import { f, v2, v3, add, norm, project, LIB, Spring, strikeClips, clipSet, ground, turnAbout, once, Geo, extendSkin, curve, polyG } from './caterpie.js';
import { Limb, Motion } from './oddish.js';

export { clamp, lerp, smooth, clip, f, v2, v3, add, norm, project, LIB, Spring, strikeClips, clipSet, ground, turnAbout, Geo, curve, polyG, Limb };

const TAU = Math.PI * 2;
export const V = (a) => (a.isVector3 ? a.clone() : new THREE.Vector3(a[0], a[1], a[2]));
export const A = (v) => [v.x, v.y, v.z];
export const AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0), AZ = new THREE.Vector3(0, 0, 1);
export const path = (pts) => { const c = new THREE.CatmullRomCurve3(pts.map(V), false, 'centripetal'); c.arcLengthDivisions = 400; return c; };
export const on = (c, t) => A(c.getPointAt(clamp(t, 0, 1)));
export const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

const _q = new THREE.Quaternion(), _e = new THREE.Euler();
/** Rotate a bone about an axis in its parent's space, on top of its current rotation. */
export function turn(b, axis, a) { if (a) b.quaternion.premultiply(_q.setFromAxisAngle(axis, a)); }
export function rot(b, x, y, z) { b.quaternion.setFromEuler(_e.set(x, y, z, 'YXZ')); }

// Surface kinds carried in vK.w.
export const K = { BODY: 1, LEAF: 2, STEM: 3, TOOTH: 4, BUD: 5, EYE: 6, LID: 11, WING: 7, HIND: 8, FUZZ: 9, LEG: 10 };

// Palette slots shared by the plant line.
export const plantColors = (c) => ({ leaf: c.leaf, sheen: c.sheen, rib: c.rib, lip: c.lip, stem: c.stem, spot: c.spot, inner: c.inner, deep: c.deep });

// ---------- rigging ----------
/** Bones along a curve. joints: parameters where each bone starts. */
export function chain(name, c, joints, soft = 0.1) {
  const sided = name.endsWith('L'), stem = sided ? name.slice(0, -1) : name;
  const names = joints.map((_, i) => stem + i + (sided ? 'L' : ''));
  const ch = { c, joints, names, soft };
  ch.bones = (S, parent) => { names.forEach((n, i) => S.bone(n, i ? names[i - 1] : parent, on(c, joints[i]))); return ch; };
  ch.w = (t) => skin(names, joints, t, soft);
  return ch;
}
/** Smooth weights along a chain. */
export function skin(names, joints, t, soft = 0.1) {
  for (let i = names.length - 1; i > 0; i--) {
    const j = joints[i], s = Math.min(soft, (j - joints[i - 1]) * 0.5, i < names.length - 1 ? (joints[i + 1] - j) * 0.5 : 1);
    if (t >= j + s) return [[names[i], 1]];
    if (t > j - s) { const k = smooth(j - s, j + s, t); return [[names[i], k], [names[i - 1], 1 - k]]; }
  }
  return [[names[0], 1]];
}
/** Blend a set of weights toward one bone. */
export const toward = (w, b, k) => (k <= 0.004 ? w : k >= 0.996 ? [[b, 1]] : [[b, k], ...w.map(([n, x]) => [n, x * (1 - k)])]);

/** Frames along a curve, parallel transported. */
export function frames(c, n, up, twist) {
  const F = []; let prev = V(up).normalize();
  for (let j = 0; j <= n; j++) {
    const t = j / n, C = c.getPointAt(t), T = c.getTangentAt(Math.min(t, 0.9995));
    const S = new THREE.Vector3().crossVectors(prev, T); if (S.lengthSq() < 1e-8) S.set(1, 0, 0).cross(T);
    S.normalize(); const N = new THREE.Vector3().crossVectors(T, S); prev = N.clone();
    if (twist) { const a = typeof twist === 'function' ? twist(t) : twist * t; S.applyAxisAngle(T, a); N.applyAxisAngle(T, a); }
    F.push({ C, T, S, N });
  }
  return F;
}

/** Round tube. R(t) radius; w(t) weights. Ends close where R reaches 0. */
export function tube(G, c, R, w, o = {}) {
  const nv = o.seg || 16, nu = o.nu || 10, F = frames(c, nv, o.up || [1, 0, 0]);
  const kind = o.kind ?? K.STEM;
  return G.grid(nu, nv, (u, v) => {
    const { C, S, N } = F[Math.round(v * nv)], a = u * TAU; let r = R(v); if (typeof r === 'number') r = [r, r];
    return A(C.clone().addScaledVector(S, Math.cos(a) * r[0]).addScaledVector(N, Math.sin(a) * r[1]));
  }, (u, v, p) => ({ w: typeof w === 'function' ? w(v, p) : w, uv: [v, Math.cos(u * TAU), o.tag || 0, kind], ao: o.ao ? o.ao(v) : 1 }), { wrap: true, cap0: true, cap1: true, mirror: o.mirror });
}
/** Radius keys with rounded ends. */
export const taper = (keys, c0 = 0, c1 = 0.06) => { const k = curve(keys); return (t) => k(t) * (c0 && t < c0 ? Math.sqrt(Math.max(0, 1 - (1 - t / c0) ** 2)) : 1) * (c1 && t > 1 - c1 ? Math.sqrt(Math.max(0, 1 - ((t - 1 + c1) / c1) ** 2)) : 1); };

// ---------- bell bodies ----------
/**
 * A hollow bell swept along a spine in the YZ plane, from its closed end to the mouth.
 * Angle 0 is the side the spine's "up" points to (above a forward spine, behind an upward one).
 * o: { spine, prof: [[t, r]], sx, sy, mouth: (a) => [x, y] shape of the rim in units of the end radius,
 *      slant: (a) => axial offset of the rim, reach, lip: { tube, out, fwd, flat }, depth, inner }
 */
export function bell(o) {
  const c = path(o.spine), len = c.getLength(), prof = curve(o.prof), R1 = prof(1);
  const sx = o.sx || 1, sy = o.sy || 1, reach = o.reach ?? 0.35;
  const N = 200, fr = [];
  for (let i = 0; i <= N; i++) { const t = i / N, T = c.getTangentAt(Math.min(t, 0.9995)).normalize(); fr.push({ C: c.getPointAt(t), T, U: new THREE.Vector3().crossVectors(T, AX) }); }
  const frame = (t) => {
    if (t >= 1) { const e = fr[N]; return { C: e.C.clone().addScaledVector(e.T, (t - 1) * len), T: e.T, U: e.U }; }
    const x = clamp(t, 0, 1) * N, i = Math.min(N - 1, Math.floor(x)), k = x - i;
    const T = fr[i].T.clone().lerp(fr[i + 1].T, k).normalize();
    return { C: fr[i].C.clone().lerp(fr[i + 1].C, k), T, U: new THREE.Vector3().crossVectors(T, AX) };
  };
  // Cross-section offset for angle a at parameter t, radius r.
  const sect = (a, t, r) => {
    const ca = Math.cos(a), sa = Math.sin(a);
    let x = sa * sx, y = ca * sy;
    if (o.shape) { const k = o.shape(a, t); x *= k; y *= k; }
    if (o.mouth) { const m = smooth(1 - reach, 1, t); if (m > 0) { const [mx, my] = o.mouth(a); x = lerp(x, mx, m); y = lerp(y, my, m); } }
    return [x * r, y * r];
  };
  const place = (a, t, r, s = 0, extra = 0, F = frame(t)) => {
    let [x, y] = sect(a, t, r);
    if (extra) { const l = Math.hypot(x, y) || 1; x += (x / l) * extra; y += (y / l) * extra; }
    const sl = o.slant ? o.slant(a) * smooth(1 - (o.slantReach ?? reach), 1, t) : 0;
    const P = F.C.clone().addScaledVector(AX, x).addScaledVector(F.U, y).addScaledVector(F.T, s + sl);
    return o.warp ? o.warp(P, a, t, r) : P;
  };
  const at = (t, a, off = 0) => place(a, t, Math.max(0, prof(t)), 0, off);
  const normal = (t, a) => {
    const e = 0.01, du = at(t, a + 0.05).sub(at(t, a - 0.05)), dv = at(Math.min(1, t + e), a).sub(at(Math.max(0, t - e), a));
    return A(dv.cross(du).normalize());
  };
  const end = frame(1);
  const B = { c, len, prof, R1, at: (t, a, off) => A(at(t, a, off)), normal, frame, axis: (t) => A(frame(t).C), mouth: A(end.C), dir: A(end.T), up: A(end.U) };

  // Lip roll and cavity, as [axial offset, radial offset from R1, lip mask, depth].
  const L = { tube: 0.03, out: 0, fwd: 0, flat: 1, ...(o.lip || {}) };
  B.lipAt = (a, ang, k = 1) => { const tb = L.tube * (o.lipSize ? o.lipSize(a) : 1); return A(place(a, 1, R1, L.fwd + Math.sin(ang) * tb * k * L.flat, L.out + Math.cos(ang) * tb * k, end)); };

  B.mesh = (G, w, m = {}) => {
    const nu = m.nu || 40, nb = m.seg || 28, nl = m.lipSeg || 10, ni = m.inSeg || 8, depth = o.depth || 0.2;
    const rows = [];
    const a0 = L.from ?? -1.5, a1 = Math.PI + 1.0; // around the lip from its outer underside to its inner underside
    for (let j = 0; j <= nb; j++) { const t = 1 - (1 - j / nb) ** (m.bias || 1.15); rows.push({ t }); }
    for (let j = 1; j <= nl; j++) rows.push({ lip: lerp(a0, a1, j / nl), k: j / nl });
    for (let j = 1; j <= ni; j++) rows.push({ d: j / ni });
    const tbAt = (a) => L.tube * (o.lipSize ? o.lipSize(a) : 1);
    const inner0 = (a) => ({ s: L.fwd + Math.sin(a1) * tbAt(a) * L.flat, e: L.out + Math.cos(a1) * tbAt(a) });
    const P = (row, a) => {
      if (row.t !== undefined) {
        // The neck tucks under the lip.
        const k = smooth(m.tuck ?? 0.82, 1, row.t), tb = tbAt(a);
        const r = Math.max(0, prof(row.t));
        return place(a, row.t, r, (L.fwd + Math.sin(a0) * tb * L.flat) * k, (L.out + Math.cos(a0) * tb) * k);
      }
      if (row.lip !== undefined) { const tb = tbAt(a); return place(a, 1, R1, L.fwd + Math.sin(row.lip) * tb * L.flat, L.out + Math.cos(row.lip) * tb, end); }
      const i0 = inner0(a), d = row.d, s = i0.s - d * depth, t = 1 + s / len;
      const close = Math.sqrt(Math.max(0, 1 - d ** 2.4)), swell = 1 + (o.swell || 0) * Math.sin(Math.PI * Math.min(1, d * 1.2));
      const r0 = R1 + i0.e, lim = Math.max(0.002, prof(Math.min(1, t)) * (o.wall ?? 0.78));
      const r = lerp(r0, Math.min(r0 * swell, lim), smooth(0, 0.35, d)) * close;
      return place(a, t, r);
    };
    const nv = rows.length - 1;
    G.grid(nu, nv, (u, v) => A(P(rows[Math.round(v * nv)], u * TAU + Math.PI)), (u, v, p) => {
      const row = rows[Math.round(v * nv)], a = u * TAU + Math.PI;
      let t = row.t ?? 1, lip = 0, d = 0, ao = 1;
      if (row.t !== undefined) { lip = -(1 - row.t) * len - 0.002; ao = m.ao ? m.ao(row.t, a) : 1; ao *= 1 - 0.35 * smooth(0.93, 1, row.t); }
      else if (row.lip !== undefined) { lip = 0.004 + row.k * 0.05; d = -0.05 * (1 - row.k); }
      else { lip = 0.06; d = row.d; t = 1 - (d * depth) / len; }
      return { w: w(t, a, row.t === undefined, d), uv: [t, lip, d, K.BODY], ao, face: row.t !== undefined };
    }, { wrap: true, cap0: true, cap1: true, flip: true });
  };
  return B;
}

// ---------- leaves ----------
const oval = (t) => Math.pow(Math.sin(Math.PI * Math.pow(t, 0.72)), 0.75);

/**
 * Describe a leaf. o: { name, pts, w (half width), up, prof(t), prof2(t) for the other half,
 *   fold, cup, thick, twist, joints, droop }
 */
export function leafDef(o) {
  const c = path(o.pts), joints = o.joints || [0, 0.34, 0.66];
  const ch = chain(o.name, c, joints, 0.16);
  const d = V(on(c, 0.6)).sub(V(on(c, 0))).normalize();
  return { prof: oval, fold: 0.22, thick: 0.014, ...o, c, ch, d };
}

export function leafMesh(G, L) {
  const nv = L.seg || 22, h = L.nu || 6, F = frames(L.c, nv, L.up, L.twist);
  const prof2 = L.prof2 || L.prof;
  // One closed loop: top from -1 to 1, then back underneath.
  const ring = [];
  for (let i = 0; i <= 2 * h; i++) ring.push([-1 + i / h, 1]);
  for (let i = 2 * h - 1; i >= 1; i--) ring.push([-1 + i / h, -1]);
  ring.push(ring[0]);
  const nu = ring.length - 1;
  const sect = (s, side, v) => {
    const { C, S, N } = F[Math.round(v * nv)], as = Math.abs(s);
    const pr = Math.max(0, (s >= 0 ? L.prof : prof2)(v)), w = Math.max(L.w * pr, 0.0008);
    const th = L.thick * (1 - v * 0.6) * Math.min(1, 0.25 + pr * 1.6) * (v > 0.97 ? (1 - v) / 0.03 : 1);
    const lens = Math.sqrt(Math.max(0, 1 - as * as));
    const fold = (typeof L.fold === 'function' ? L.fold(v) : L.fold) * w * (as * 0.8 + as * as * 0.2) - (L.curl || 0) * w * as ** 3;
    const y = fold + (side > 0 ? th * 0.6 : -th) * lens;
    return A(C.clone().addScaledVector(S, s * w).addScaledVector(N, y));
  };
  G.grid(nu, nv, (u, v) => { const [s, sd] = ring[Math.round(u * nu)]; return sect(s, sd, v); }, (u, v) => {
    const [s, sd] = ring[Math.round(u * nu)];
    let w = L.ch.w(v);
    if (L.root) w = toward(w, L.root, 1 - smooth(0, 0.12, v));
    return { w, uv: [s, v, sd, L.kind || K.LEAF], ao: lerp(L.ao0 ?? 0.55, 1, smooth(0, 0.25, v)) };
  }, { wrap: true, flip: true, mirror: L.mirror });
}

/** A broad blade fanned out from a root point over an outline, for lobed leaves. */
export function fanMesh(G, o) {
  const nu = o.nu || 48, nv = o.seg || 10;
  for (const sd of [1, -1]) {
    G.grid(nu, nv, (u, v) => o.at(u, v, sd), (u, v, p) => ({ ...o.attr(u, v, sd, p) }), { flip: (sd < 0) !== !!o.flip });
  }
}

// ---------- shading ----------
export const HEAD = LIB + /* glsl */`
float gSoft = 0.;
vec3 pal(int i, float k){ return mix(uPal2[i], uPal[i], clamp(k, 0., 1.)); }
// Irregular oval spot in the tangent plane at c.
float spot(vec3 p, vec3 c, vec3 n, vec2 r, float a){
  vec3 d = p - c; float h = dot(d, n); if (abs(h) > .08) return 1.;
  vec3 X = normalize(cross(n, vec3(.3, 1., .2))), Y = cross(n, X);
  vec2 e = cRot(a)*vec2(dot(d, X), dot(d, Y));
  e.x += r.x*.18*sin(e.y/r.y*2.6 + a*3.);
  e.x *= 1. + .22*e.y/r.y;
  return cEll(e, r);
}
`;

/** GLSL for a list of spots on a bell: [t, angle, rx, ry, rot]. */
export const spots = (B, list) => list.map(([t, a, rx, ry, r = 0]) => `sd = min(sd, spot(p, ${v3(B.at(t, a))}, ${v3(B.normal(t, a))}, ${v2(rx, ry)}, ${f(r)}));`).join('\n');

/** Shared shading for the plant line. `body` runs on the outer skin with `t` along the body. */
export const plantCode = (body = '', o = {}) => /* glsl */`
  float kind = vK.w;
  if (kind < 1.5) {
    float t = vK.x, lip = vK.y, dep = vK.z;
    col = pal(0, ${o.grad || 'smoothstep(.0, .8, t)'}); gSpec = .05;
    ${body}
    float lk = cFill(-lip);
    vec3 lc = pal(4, smoothstep(.0, .03, lip));
    col = mix(col, lc, lk); gSpec = mix(gSpec, .1, lk);
    float ik = cFill(.012 - dep);
    vec3 ic = mix(uPal[7], uPal[8], smoothstep(.04, ${f(o.dark ?? 0.4)}, dep));
    ${o.inner || ''}
    col = mix(col, ic, ik); gIn = ik*.9; gSpec *= 1.-ik;
    gGlow = ik*uFace.z*.5*smoothstep(.1,.6,dep);
  } else if (kind < 2.5) {
    float u = vK.x, v = vK.y, top = smoothstep(-.3, .3, vK.z), au = abs(u);
    vec3 lc = pal(1, smoothstep(.0, .9, v));
    lc *= mix(.9, 1.05, smoothstep(-.06, .06, u));
    float band = smoothstep(.2,.5,u)*(1.-smoothstep(.6,.9,u))*smoothstep(.25,.45,v)*(1.-smoothstep(.65,.88,v));
    lc = mix(lc, uPal[2], band*.3*top);
    float sv = v*6. - au*.8; float sd = abs(fract(sv)-.5);
    lc = mix(lc, uPal[3], (1.-smoothstep(.03,.08,sd))*smoothstep(.1,.25,au)*(1.-smoothstep(.5,.8,au))*smoothstep(.15,.3,v)*(1.-smoothstep(.7,.85,v))*.1);
    float rw = mix(.07, .012, smoothstep(.0, .9, v));
    float rib = cFill((au-rw)*.12)*(1.-smoothstep(.8,.95,v));
    lc = mix(lc, mix(uPal[2], uPal[3], top), rib*.7);
    lc = mix(mix(lc, uPal2[2], .55), lc, top);
    lc *= mix(.72, 1., smoothstep(0., .22, v));
    col = lc; gSpec = .04*top; gSoft = .25;
    gGlow = uFace.z*.3*smoothstep(.2,1.,v)*(.6+.4*sin(v*10.-uFace.w*9.));
  } else if (kind < 3.5) {
    col = pal(5, vK.x); gSpec = 0.;
    col *= .94 + .08*smoothstep(-.6, .8, vK.y);
  } else if (kind < 4.5) {
    col = mix(vec3(.62,.6,.66), vec3(.97,.96,.93), smoothstep(.0,.6,vK.x)); gIn = .6; gSpec = 0.;
  } else if (kind < 5.5) {
    col = pal(0, smoothstep(.1,.9,vK.x)); gSpec = .05;
  }
  ${o.extra || ''}`;

const SOFT = `if (gSoft > 0.) outgoingLight = mix(outgoingLight, diffuseColor.rgb*max(dot(outgoingLight, vec3(.33))/max(dot(diffuseColor.rgb, vec3(.33)), .05), .8) + uFlash.rgb*uFlash.a, gSoft);`;

/**
 * Custom eye. o: { at, n, w, h, tilt, pupil, look:[x,y], lid, slant, line, bead, glint, cut }
 * With `bead` the eye is a small dark dot. Otherwise a white eye with a dark pupil.
 */
export function eyeCode(o) {
  const w = o.w, h = o.h || o.w, s = Math.min(w, h), ln = (o.line ?? 0.09) * s, look = o.look || [-0.15, -0.05];
  const R = Math.max(w, h) * (o.mark || 0.85), mw = o.markW || Math.max(0.004, s * 0.13);
  return /* glsl */`{
    ${project(o.at, o.n)}
    if (abs(ed) < ${f(o.depth || Math.max(w, h) * 1.4)} && length(e) < ${f(Math.max(w, h, R) * 2.4)}) {
      ${o.blush === false ? '' : `{ vec2 bq = (e - ${v2(w * 0.5, -h * (o.bead ? 2.2 : 1.35))})*vec2(.8, 1.4); float bl = 1.-smoothstep(0., ${f(Math.max(s, 0.02) * (o.bead ? 1.5 : 0.9))}, length(bq)); col = mix(col, vec3(1.,.22,.2), bl*.4*uFace.y); }`}
      float blink = uEye.x, angry = uEye.y, happy = smoothstep(.35,.6,uEye.z), hurt = smoothstep(.35,.6,uEye.w)*(1.-happy);
      vec2 m = e;
      e = cRot(${f(o.tilt || 0)})*e;
      vec2 er = ${v2(w, h)}*(1.+uEye2.z*${f(o.bead ? 0.2 : 0.08)});
      ${o.bead ? 'e -= vec2(uEye2.x*side, uEye2.y)*er*.25;' : ''}
      float shape = cEll(e, er);
      float ux = clamp(e.x/er.x, -1.2, 1.2), bow = max(1.-ux*ux, 0.), cy = -er.y*.25;
      float lid = ${f(o.lid || 0)}*(1.-uEye2.z*.8);
      float cl = max(blink, lid);
      float top = mix(er.y*1.15, cy, cl) - (angry*${f(o.anger ?? 1)} + ${f(o.slant || 0)})*(er.y*.6 - er.y*.55*ux)*(1.-blink) - bow*er.y*.12*blink;
      float bot = mix(-er.y*1.15, cy, blink) - bow*er.y*.12*blink + angry*er.y*.15*(1.-blink);
      float ap = max(shape, max(e.y-top, bot-e.y));
      float vis = (1.-max(happy,hurt));
      float open = vis*(1.-smoothstep(.88,1.,blink));
      float inside = kFill(ap)*open;
      ${o.bead ? `
      vec3 ec = mix(uIris2, uIris, smoothstep(-1., .1, e.y/er.y));
      vec2 g = vec2(e.x*side, e.y);
      float gl = kFill(cEll(g-vec2(er.x*.3, er.y*(.36-angry*.3)), er*vec2(.36,.3)));
      ec = mix(ec, vec3(1.), gl);
      ` : `
      col = mix(col, uLine*.6, kFill(max(shape-${f(ln)}, max(e.y-top-${f(ln * 1.5)}, bot-e.y-${f(ln)})))*open);
      vec3 ec = mix(uWhite, uWhite*vec3(.7,.72,.86), smoothstep(-${f(s * 0.5)}, 0., max(e.y-top, shape*.8))*.5);
      vec2 pp = e - er*${v2(look[0], look[1])} - vec2(uEye2.x*side, uEye2.y)*er*.14;
      vec2 pr = er*${v2(o.pupil || 0.5, (o.pupil || 0.5) * (o.pupilY || 1))}*(1.-uEye2.z*.25)*uEye2.w;
      float pd = cEll(pp, pr);
      vec3 pc = mix(uIris2, uIris, smoothstep(-1., 0., pp.y/pr.y));
      ec = mix(ec, pc, kFill(pd));
      vec2 g = vec2(pp.x*side, pp.y);
      float gl = ${o.glint === 0 ? '0.' : `kFill(cEll(g-vec2(pr.x*.32, pr.y*.36), pr*vec2(.3,.28)*${f(o.glint ?? 1)}))`};
      ec = mix(ec, vec3(1.), gl);
      `}
      col = mix(col, ec, inside); gEye = inside; gGlint = gl*inside; gSpec *= 1.-inside;
      float shut = kFill(max(abs(e.y-(cy-bow*er.y*.12))-${f(mw * 0.8)}*(.45+.55*bow), abs(e.x)-max(er.x, ${f(R)})*.95))*smoothstep(.8,.95,blink)*vis;
      float mk = max(shut, max(kFill(kHappy(m, ${f(R)}, ${f(mw)}))*happy, kFill(kHurt(m, ${f(R)}, ${f(mw)}))*hurt));
      col = mix(col, uLine*.6, mk);
    }
  }`;
}

// ---------- motion ----------
/**
 * Drives a pair of leaves (or one) from the shared channels.
 * up: raise. fw: swing forward. bend: curl. fold: wrap in front. wag: wiggle. ear: flutter. flap: extra lift.
 */
export class LeafRig {
  constructor(B, L, side = 1, o = {}) {
    this.L = L; this.sg = side; this.o = o;
    this.b = L.ch.names.map((n) => B[side < 0 ? n.replace(/L$/, 'R') : n]);
    this.d = L.d.clone().setX(L.d.x * side);
    this.lift = new THREE.Vector3().crossVectors(this.d, AY); if (this.lift.lengthSq() < 1e-4) this.lift.set(1, 0, 0); this.lift.normalize();
    this.sx = new Spring(90, 7); this.sy = new Spring(100, 7); this.sz = new Spring(90, 7);
    this.ph = (o.ph || 0) + (side < 0 ? 1.3 : 0); this.wig = 0;
  }
  pose({ o, t, dt, mv, bat, gait, vel }, x = {}) {
    const { b, sg, o: c } = this, n = b.length, dn = clamp(o.down, 0, 1), live = 1 - dn, k = c.k ?? 1;
    const up = (sg > 0 ? o.upL : o.upR) + o.flap * 0.5 + (x.up || 0), fw = (sg > 0 ? o.fwL : o.fwR) + (x.fw || 0);
    this.wig += dt * (2 + o.wag * 9 + o.ear * 12 + mv * 5);
    this.sx.v -= vel.x * dt * 8; this.sy.v -= vel.y * dt * 8; this.sz.v -= vel.z * dt * 8;
    const lx = clamp(this.sx.step(0, dt), -0.5, 0.5), ly = clamp(this.sy.step(0, dt), -0.5, 0.5), lz = clamp(this.sz.step(0, dt), -0.5, 0.5);
    const fold = clamp(o.fold + (x.fold || 0), 0, 1.2);
    if (c.reach) { b[0].position.z += c.reach * Math.max(fold, clamp(fw - 0.6, 0, 1) * 0.6); b[0].position.x += sg * (c.out || 0) * fold; }
    for (let j = 0; j < n; j++) {
      const bn = b[j], w = j ? 0.55 : 1, lag = j * 0.8;
      const idle = Math.sin(t * 2.3 + this.ph - lag) * (c.idle ?? 0.06) * live + Math.sin(t * 5 + this.ph * 0.2 - lag) * 0.05 * bat * live;
      const wig = Math.sin(this.wig + this.ph - lag) * (0.22 * o.wag + 0.1 * o.ear + 0.08 * mv) * live;
      const step = Math.sin(gait * 2 - 1 - lag) * 0.12 * mv;
      let raise = (up * (c.raise ?? 0.55) + (c.rest || 0)) * (j ? 0.35 : 1) + (idle + wig + step + ly * 0.7) * w;
      raise += j ? (o.bend * (c.curl ?? 0.25) + (c.droop ?? -0.15) * dn) : (c.down ?? -0.2) * dn + fold * (c.foldUp ?? 0.1);
      if (!j) raise = clamp(raise, c.min ?? -0.7, c.max ?? 1.1);
      const swing = j ? o.bend * 0.25 + fold * (c.foldCurl ?? 0.45) + (fw * 0.15) : clamp(fw * (c.swing ?? 0.7) + fold * (c.fold ?? 1.1) - mv * 0.25 + (c.fwd || 0), -0.9, 1.5);
      bn.quaternion.identity();
      turn(bn, this.lift, raise * k);
      if (c.roll && !j) turn(bn, this.d, sg * c.roll * fold);
      turn(bn, AY, -sg * swing * k + Math.sin(this.wig * 0.7 + this.ph - lag) * 0.08 * o.wag * live);
      turn(bn, AX, lz * 0.5 * w);
      turn(bn, AZ, -lx * 0.4 * w);
    }
  }
}

/** Springy follow-through for a chain of bones. */
export class Sway {
  constructor(B, names, o = {}) {
    this.b = names.map((n) => B[n]); this.o = o;
    this.sx = new Spring(o.k || 80, 7); this.sz = new Spring(o.k || 80, 7); this.wig = 0;
  }
  pose({ o, t, dt, mv, vel }, x = 0, y = 0, z = 0) {
    const n = this.b.length, live = 1 - clamp(o.down, 0, 1), a = this.o.amp ?? 1, ph = this.o.ph || 0;
    this.wig += dt * (2 + o.wag * 8 + mv * 5);
    this.sx.v -= vel.x * dt * 8; this.sz.v -= (vel.z - vel.y * 0.6) * dt * 8;
    const lx = clamp(this.sx.step(0, dt), -0.5, 0.5), lz = clamp(this.sz.step(0, dt), -0.5, 0.5);
    for (let j = 0; j < n; j++) {
      const s = (Math.sin(t * 1.8 + ph - j * 0.7) * 0.05 + Math.sin(this.wig + ph - j * 0.8) * (0.16 * o.wag + 0.06 * mv)) * live * a;
      const s2 = Math.sin(t * 2.4 + ph * 1.7 - j * 0.7) * 0.035 * live * a;
      rot(this.b[j], x / n + (lz * 0.9 * a) / n + s2, y / n, z / n + (-lx * 0.9 * a) / n + s);
    }
  }
}

/** Place the whole body, rotating about `c`. */
export function body(ctx, c, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sq = 0, k = 0.7 } = {}) {
  const { o, t, pivot } = ctx, sh = o.shake * 0.005, s = clamp(o.sq + sq, -0.25, 0.3) * k;
  pivot.scale.set(1 + s * 0.5, 1 - s, 1 + s * 0.5);
  turnAbout(pivot, c, o.tilt + rx, o.spin + ry, o.roll + rz, o.x + x + Math.sin(t * 71) * sh, o.y + y + Math.sin(t * 83) * sh * 0.5, o.z + z);
  const h = ctx.B.hips; h.position.copy(h.userData.rest); h.quaternion.identity(); h.scale.setScalar(1);
  if (ctx.B.head) { ctx.B.head.quaternion.identity(); ctx.B.head.scale.setScalar(1); }
}

/** A full stance: every channel the kit's defaults touch is zeroed. */
export const stance = (o) => ({ ...NEUTRAL, ...expand(o) });

/**
 * The plant line's clips. `over` replaces or extends individual poses; `k` scales body travel.
 */
export function plantAnim(over = {}, o = {}) {
  const k = o.k ?? 1, hop = o.hop ?? 1;
  const P = {
    crouch: { hy: -0.04 * k, sq: 0.14, lean: 0.2, hp: 0.2, fold: 0.8, up: -0.2, jaw: -0.6 },
    pop: { y: 0.14 * hop, sq: -0.1, lean: -0.15, hp: -0.2, up: 1.1, fw: -0.2, mouth: 1, wide: 1, tLift: 0.6 },
    roar: { lean: -0.25, hp: -0.3, sq: -0.06, up: 0.9, fw: 0.1, bend: 0.3, mouth: 1.2, angry: 0.9, wag: 1.2, tLift: 0.8, shake: 0.4, puff: 0.5 },
    wind: { hz: -0.07 * k, hy: -0.03 * k, lean: -0.3, twist: -0.5, hyaw: 0.35, hp: 0.05, sq: 0.08, angry: 1, upR: 0.9, fwR: -0.9, upL: 0.1, fwL: 0.5, bend: 0.3, tCurl: -0.8, tLift: 0.5, jaw: -0.3, aux: -1 },
    strike: { hz: 0.13 * k, hy: -0.01 * k, lean: 0.4, twist: 0.55, hyaw: -0.35, hp: -0.15, sq: -0.08, angry: 1, mouth: 1, upR: 0.2, fwR: 1.5, upL: 0.3, fwL: -0.7, bend: 0.5, tCurl: 1, tLift: -0.2, aux: 1 },
    inhale: { hz: -0.06 * k, hy: -0.02 * k, lean: -0.35, hp: -0.3, sq: 0.08, puff: 1, angry: 0.8, jaw: -0.8, up: 0.6, fw: -0.4, glow: 0.4, tLift: 0.6 },
    exhale: { hz: 0.08 * k, hy: -0.02 * k, lean: 0.3, hp: -0.1, sq: -0.05, angry: 1, mouth: 1.3, up: 0.3, fw: -0.8, glow: 0.6, shake: 0.5, ear: 0.8, tLift: 0.3 },
    hit: { z: -0.08 * k, hz: -0.04 * k, lean: -0.4, hp: -0.3, hr: 0.25, side: 0.15, sq: 0.12, hurt: 1, mouth: 0.9, up: 0.8, fw: 0.6, ear: 1, tLift: -0.4 },
    land: { hy: -0.035 * k, sq: 0.14, happy: 1, mouth: 0.5, blush: 1, up: -0.1, wag: 1 },
    cheer: { y: 0.16 * hop, sq: -0.1, lean: -0.15, hp: -0.2, happy: 1, mouth: 1, blush: 1, up: 1.3, wag: 1.5, tLift: 0.8 },
    ko: { down: 1, blink: 1, mouth: 0.3, hp: 0.3 },
    guard: { hy: -0.04 * k, hz: -0.03 * k, sq: 0.12, lean: 0.2, hp: 0.25, fold: 1, jaw: -1, angry: 0.8, blink: 0.5, tLift: -0.3 },
    charge: { hy: -0.04 * k, sq: 0.1, lean: 0.12, hp: 0.1, angry: 1, glow: 0.4, shake: 0.4, up: 0.5, fw: 0.3, bend: 0.6, jaw: -0.5, tLift: 0.6, puff: 0.6 },
    battle: { hy: -0.015 * k, lean: 0.1, hp: -0.05, angry: 0.5, up: 0.25, fw: 0.3, bend: 0.3, tLift: 0.3 },
  };
  for (const n in over) P[n] = { ...P[n], ...over[n] };
  const taunt = (s) => ({ side: 0.3 * s, hx: -0.03 * s * k, hr: 0.25 * s, lean: -0.15, hp: -0.15, mouth: 0.7, angry: 0.4, wag: 1.5, [s > 0 ? 'upL' : 'upR']: 1.1, [s > 0 ? 'upR' : 'upL']: -0.2, tCurl: 0.6 * s, ...(over.taunt || {}) });
  const hold = { ...P.strike, hz: P.strike.hz * 0.75, mouth: P.strike.mouth * 0.6, ...(over.hold || {}) };
  const set = clipSet({
    intro: clip(1.3, [[0, { ...P.crouch, sq: 0.2, blink: 1, fold: 1 }], [0.14, { ...P.crouch, angry: 0.5 }], [0.3, P.pop, 'out'], [0.44, { ...P.land, happy: 0, blush: 0, mouth: 0.3, angry: 0.6 }, 'in'], [0.58, P.roar, 'back'], [0.82, { ...P.roar, shake: 0.2, mouth: 1 }], [1, {}]]),
    charge: clip(1.1, [[0, {}], [0.25, P.charge, 'out'], [0.82, { ...P.charge, glow: 0.9, shake: 1, ear: 1, mouth: 0.3, jaw: 0, puff: 1, up: (P.charge.up || 0) + 0.3 }], [1, {}]]),
    hit: clip(0.6, [[0, { ...P.hit, sq: 0.18 }], [0.2, P.hit, 'out'], [0.55, { hz: -0.015 * k, lean: 0.12, hp: 0.1, angry: 0.6, blink: 0.4, fw: -0.2 }], [1, {}]], { scaled: true }),
    faint: clip(1.1, [[0, P.hit], [0.25, { ...P.hit, hurt: 0.6, blink: 0.5, side: 0.3, up: 0.4 }, 'out'], [0.45, { ...P.ko, down: 0.25, blink: 0.8, side: -0.25, up: -0.4 }], [0.75, P.ko, 'in'], [0.85, { ...P.ko, y: 0.03, sq: 0.08 }, 'out'], [1, P.ko]], { hold: true }),
    guard: clip(0.9, [[0, {}], [0.2, { ...P.guard, glow: 0.3 }, 'back'], [0.75, P.guard], [1, {}]]),
    happy: clip(1.4, [[0, {}], [0.12, P.land, 'out'], [0.3, { ...P.cheer, hr: -0.2, side: -0.1 }, 'out'], [0.46, P.land, 'in'], [0.64, { ...P.cheer, hr: 0.25, side: 0.12, twist: 0.25 }, 'out'], [0.8, P.land, 'in'], [1, {}]]),
    taunt: clip(1.2, [[0, {}], [0.18, taunt(1), 'back'], [0.38, taunt(-1)], [0.58, taunt(1)], [0.78, taunt(-1)], [1, {}]]),
    ...(o.clips || {}),
  }, o.attack || strikeClips('attack', 0.75, 0.55, [[0.3, P.wind, 'out']], [[0.46, P.strike, 'snap'], [0.7, hold]]),
  o.shoot || strikeClips('shoot', 1.0, 0.8, [[0.28, P.inhale, 'out']], [[0.4, P.exhale, 'snap'], [0.78, { ...P.exhale, hz: P.exhale.hz * 0.7, shake: 0.3 }]]));
  return {
    plan: 'custom', fall: 'none', cadence: 11, energy: 1,
    battle: stance(P.battle), windup: stance(P.wind), strike: stance({ ...P.strike, y: 0 }),
    ...set,
    fidgets: [
      clip(2.4, [[0, {}], [0.2, { hyaw: 0.7, hr: 0.2, twist: 0.2, wide: 0.5 }], [0.45, { hyaw: 0.7, hr: 0.2, twist: 0.2 }], [0.65, { hyaw: -0.6, hr: -0.15, twist: -0.2 }], [0.85, { hyaw: -0.6, hr: -0.15, twist: -0.2 }], [1, {}]]),
      clip(1.4, [[0, {}], [0.15, { side: 0.25, hr: 0.3, blink: 1, wag: 2, up: 0.5 }], [0.3, { side: -0.25, hr: -0.3, blink: 1, wag: 2, up: 0.5 }], [0.45, { side: 0.22, hr: 0.25, blink: 1, wag: 2, up: 0.5 }], [0.6, { side: -0.18, hr: -0.2, blink: 1, wag: 1.5, up: 0.3 }], [0.8, { happy: 1, mouth: 0.5 }], [1, {}]]),
      clip(2.2, [[0, {}], [0.3, { lean: -0.25, hp: -0.3, sq: -0.08, blink: 1, mouth: 1.2, up: 1.1, fw: -0.3, tLift: 0.6 }], [0.65, { lean: -0.28, hp: -0.32, sq: -0.08, blink: 1, mouth: 1.2, up: 1.2, fw: -0.3, tLift: 0.6, shake: 0.2 }], [1, {}]]),
      ...(o.fidgets || []),
    ],
  };
}

/** Mouth opening from the channels: negative closes, positive opens. */
export const gape = (o) => clamp(o.mouth + o.jaw, -1, 1.4);

/**
 * creature() with generated surfaces and a per-instance rig.
 * def.mesh(G) builds surfaces; def.rig(ctx) -> (ctx) => void. Unless def.keep, the baked
 * placeholder is replaced by the generated surfaces.
 */
export function mon(def) {
  const build = def.build;
  def.build = (S) => {
    build(S);
    // Only the colors are used; the eyes themselves are drawn by glslFace.
    S.eyes({ at: [0, -9, 0], n: [0, 0, 1], w: 0.001, h: 0.001, depth: 0.0001, blush: false, color: 0x1c1618, color2: 0x4a3a40, color3: 0x0c0a0c, ...(def.eyes || {}) });
    if (!def.keep) S.ball(def.core || [0, 0.5, 0], 0.1, { bone: 'hips' }); };
  if (!def.keep) { def.res = 0.04; def.tris = 100; }
  def.attach = (ctx) => {
    once(ctx, (g, bi) => { const G = new Geo(bi); def.mesh(G); G.install(g, !def.keep); });
    extendSkin(ctx, 'vb-' + def.id, { outc: SOFT + (def.outc || '') });
    ctx.motion = new Motion(); ctx.vel = ctx.motion.vel;
    ctx.drive = def.rig(ctx);
    return {};
  };
  def.anim = { ...def.anim, pose: (ctx) => { ctx.vel = ctx.motion.step(ctx.o, ctx.dt); ctx.drive(ctx); } };
  return creature(def);
}
