import * as THREE from 'three';
import { shader, QUALITY } from '../../shared.js';
import { add, sub, mul, mix, norm, cross, dot, len, clamp, lerp, smooth, pulse, rng, f, v2, v3, field, eyes, mouth, clipSet, clip, rot, Spring, pivotAbout, Limb, stepCycle, layTail, bez, make } from './sandshrew.js';

// Shared body, ears, fur, face, rig and clips for Eevee and its three evolutions.
// Geometry helpers and the creature wrapper come from the Sandshrew family.

export { add, sub, mul, mix, norm, cross, lerp, smooth, rng, v3, field, clip, bez };

const TAU = Math.PI * 2;

/** Part ids stored in vExt.w. */
export const PART = { tuft: 1, fluff: 2, ear: 3, extra: 4, extra2: 5 };

/** Piecewise smooth profile through [[t, v], ...]. */
export function prof(keys) {
  return (t) => {
    const n = keys.length;
    if (t <= keys[0][0]) return keys[0][1];
    if (t >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 0; while (t > keys[i + 1][0]) i++;
    const [t0, a] = keys[i], [t1, b] = keys[i + 1], h = t1 - t0, u = (t - t0) / h;
    const slope = (j) => (j <= 0 || j >= n - 1 ? (keys[Math.min(j + 1, n - 1)][1] - keys[Math.max(j - 1, 0)][1]) / (keys[Math.min(j + 1, n - 1)][0] - keys[Math.max(j - 1, 0)][0]) : (keys[j + 1][1] - keys[j - 1][1]) / (keys[j + 1][0] - keys[j - 1][0]));
    const m0 = slope(i) * h, m1 = slope(i + 1) * h, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * b + (u3 - u2) * m1;
  };
}
export const linear = (keys) => (t) => {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) return lerp(keys[i - 1][1], keys[i][1], (t - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]));
  return keys[keys.length - 1][1];
};

/** Weights along a chain whose bones start at joints[i] (0..1). */
export function chainW(names, joints, t, soft = 0.5) {
  let i = 0; while (i < names.length - 1 && t >= joints[i + 1]) i++;
  const a = joints[i], b = i < names.length - 1 ? joints[i + 1] : 1, u = clamp((t - a) / Math.max(b - a, 1e-4), 0, 1);
  if (u > 1 - soft && i < names.length - 1) { const k = 0.5 * smooth(1 - soft, 1, u); return [[names[i], 1 - k], [names[i + 1], k]]; }
  if (u < soft && i > 0) { const k = 0.5 * (1 - smooth(0, soft, u)); return [[names[i], 1 - k], [names[i - 1], k]]; }
  return names[i];
}

/** A path through points with parallel-transported frames. */
export function track(pts, up = [0, 1, 0], n = 64) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  const P = [], T = [], X = [], Y = [];
  let U = norm(up);
  for (let i = 0; i <= n; i++) {
    const t = i / n, tg = c.getTangentAt(t).normalize().toArray();
    let x = cross(U, tg); if (len(x) < 1e-4) x = cross([1, 0, 0], tg);
    x = norm(x); U = cross(tg, x);
    P.push(c.getPointAt(t).toArray()); T.push(tg); X.push(x); Y.push(U);
  }
  const at = (A, t) => { const s = clamp(t, 0, 1) * n, i = Math.min(n - 1, Math.floor(s)); return mix(A[i], A[i + 1], s - i); };
  // parameter of each control point along the arc
  const L = c.getLengths(200), total = L[200];
  const joints = pts.map((_, i) => L[Math.round((i / (pts.length - 1)) * 200)] / total);
  return { p: (t) => at(P, t), t: (t) => norm(at(T, t)), x: (t) => norm(at(X, t)), y: (t) => norm(at(Y, t)), len: total, joints };
}

// ---------- body ----------
/**
 * Sculpts the shared quadruped. b:
 *  hip, chest: { c, r } torso masses; neck: [from, to, r0, r1]
 *  head: { c, r, pivot, cheek, snout, chin }
 *  fore, hind: { j: [top, mid, ankle], r: [top, mid, ankle], paw: [w, h, l] }, hind.haunch
 */
export function body(S, b) {
  const H = b.head;
  S.bone('hips', 'root', b.hip.c);
  S.ball(b.hip.c, b.hip.r);
  const mid = mix(b.hip.c, b.chest.c, 0.5);
  S.bone('chest', 'hips', mix(b.hip.c, b.chest.c, 0.45));
  S.ball(add(mid, [0, b.waist?.[3] || 0, 0]), b.waist ? b.waist.slice(0, 3) : mul(mix(b.hip.r, b.chest.r, 0.5), 0.9), { k: 0.08, bone: 'hips' });
  S.ball(b.chest.c, b.chest.r, { k: 0.08 });
  const [n0, n1, r0, r1] = b.neck;
  S.bone('neck', 'chest', n0);
  S.limb(n0, n1, r0, r1, { k: 0.06 });

  S.bone('head', 'neck', H.pivot);
  const h0 = S.prims.length;
  S.ball(H.c, H.r, { k: H.k ?? 0.04 });
  if (H.cheek) S.both(() => S.ball(add(H.c, H.cheek[0]), H.cheek[1], { k: H.cheek[2] ?? 0.05 }));
  if (H.snout) S.limb(add(H.c, H.snout[0]), add(H.c, H.snout[1]), H.snout[2], H.snout[3], { k: H.snout[4] ?? 0.05 });
  if (H.chin) S.ball(add(H.c, H.chin[0]), H.chin[1], { k: 0.04 });
  // face queries see the head alone
  const all = S.prims; S.prims = all.slice(h0); S.F = field(S); S.prims = all;

  S.with({ group: 'leg', color: 'leg' }, () => S.both(() => {
    for (const [L, pre, par] of [[b.fore, 'f', 'chest'], [b.hind, 'h', 'hips']]) {
      const [a, m, e] = L.j, [ra, rm, re] = L.r, [pw, ph, pl] = L.paw;
      S.bone(pre + 'UpL', par, a); S.bone(pre + 'LoL', pre + 'UpL', m); S.bone(pre + 'PawL', pre + 'LoL', e);
      if (L.haunch) S.ball(L.haunch[0], L.haunch[1], { bone: pre + 'UpL', k: L.haunch[3] ?? 0.035, rot: L.haunch[2] });
      S.limb(a, m, ra, rm, { bone: pre + 'UpL', k: L.k ?? 0.04 });
      S.limb(m, e, rm, re, { bone: pre + 'UpL', bone2: pre + 'LoL', k: 0.02 });
      S.limb(mix(m, e, 0.3), e, lerp(rm, re, 0.3), re, { bone: pre + 'LoL', k: 0.01 });
      const c = [e[0], ph * 0.85, e[2] + pl * 0.3];
      S.ball(c, [pw, ph, pl], { bone: pre + 'PawL', k: 0.025 });
      for (const i of [-1, 0, 1]) S.ball([c[0] + i * pw * 0.52, ph * 0.62, c[2] + pl * (i ? 0.62 : 0.74)], [pw * 0.4, ph * 0.66, pl * 0.42], { bone: pre + 'PawL', k: 0.008 });
    }
  }));
  S.B = field(S);
}

/** Toe creases on the front of each paw. */
function toes(b) {
  return [b.fore, b.hind].map((L) => {
    const e = L.j[2], [pw, ph, pl] = L.paw, cz = e[2] + pl * 0.3;
    return `{ vec3 d = q - ${v3([e[0], 0, cz])}; if (abs(d.x) < ${f(pw)} && d.z > ${f(pl * 0.3)} && d.z < ${f(pl * 1.4)} && d.y < ${f(ph * 1.3)}) {
      float g = abs(abs(d.x) - ${f(pw * 0.27)}); col = mix(col, uLine, fLine(g, .0022) * (1. - smoothstep(${f(ph * 0.7)}, ${f(ph * 1.15)}, d.y)) * .7); } }`;
  }).join('\n');
}

// ---------- ears ----------
/**
 * Ear frame. o: { a, b, face, bend, up(t), lo(t) half widths, thick, cup }
 * Across coordinate: +1 is the upper edge, -1 the lower edge.
 */
export function earFrame(o) {
  const ax = norm(sub(o.b, o.a)), L = len(sub(o.b, o.a));
  let X = norm(cross(o.face || [0.3, 0.1, 1], ax)); const N = cross(ax, X);
  if (X[1] < 0) X = mul(X, -1);
  const bend = o.bend || [0, 0, 0];
  const c = (t) => add(add(o.a, ax, t * L), bend, Math.sin(Math.PI * clamp(t, 0, 1)) * 0.6 + t * t * 0.4);
  const w = (t, s) => Math.max(0, (s > 0 ? o.up : o.lo || o.up)(t));
  return { ...o, ax, X, N, c, w };
}

export function earBones(S, E) {
  S.both(() => { S.bone('earL', 'head', E.c(0.12)); S.bone('earTipL', 'earL', E.c(0.5)); });
}

export function earMesh(P, E) {
  const nu = E.nu || 20, nv = E.nv || 18, flip = dot(cross(E.X, E.N), E.ax) < 0;
  P.both(() => {
    P.grid(nu, nv, (u, t) => {
      const a = u * TAU, cs = Math.cos(a), sn = Math.sin(a);
      const end = t >= 1 ? 0 : 1;
      const w = E.w(t, cs) * end;
      const th = (E.thick || 0.03) * Math.pow(1 - t, 0.7) * end;
      const cup = (E.cup ?? 0.03) * Math.sin(Math.PI * Math.min(1, t * 1.05));
      // front face sinks into a bowl, back face bulges
      const bowl = Math.max(0, 1 - (cs / 0.85) ** 2);
      const h = sn > 0 ? sn * th * 0.7 - cup * bowl * Math.min(1, sn * 2) : sn * th - cup * 0.8 * bowl;
      const p = add(add(E.c(t), E.X, cs * w), E.N, h);
      const k = smooth(0.3, 0.7, t);
      return { p, w: [['earL', 1 - k], ['earTipL', k]], ext: [E.ref ? (cs * w) / Math.max(E.ref(t, cs), 1e-3) : cs, t, sn, PART.ear], ao: (sn > 0 ? 1 - 0.3 * bowl : 1) * (0.75 + 0.25 * smooth(0.05, 0.3, t)) };
    }, { wrap: true, flip });
  });
}

/** GLSL for the ear: `inner` is an expression over x (across), t (along) giving a signed distance. */
export const earGLSL = (inner, shade = '') => `{
  float x = vExt.x, t = vExt.y, s = vExt.z;
  float d = max(${inner}, -s * .05);
  vec3 ic = mix(uPal2[2], uPal[2], smoothstep(.15, .8, t));
  ${shade}
  col = mix(col, ic, cFill(d));
}`;

// ---------- fur ----------
/**
 * One clump of fur from `a` to `b`. o: { r, flat, up, bend, sharp, w, part, n, nb, nu, nv }
 * sharp 0 is a soft rounded lock, 1 a straight spike.
 */
export function tuft(P, a, b, o = {}) {
  const r = o.r || 0.04, fl = o.flat ?? 0.6, sh = o.sharp ?? 0.3;
  const m = add(mix(a, b, 0.5), o.bend || [0, 0, 0]);
  const path = bez(a, m, b);
  const shape = (t) => {
    const soft = (t < 0.3 ? lerp(0.75, 1, smooth(0, 0.3, t)) : Math.pow(1 - (t - 0.3) / 0.7, 1.25) * (1 + 0.25 * Math.sin(Math.PI * (t - 0.3) / 0.7)));
    const hard = (1 - t) * (t < 0.15 ? lerp(0.85, 1, t / 0.15) : 1);
    return lerp(soft, hard, sh);
  };
  P.sweep(path, (t) => { const k = r * shape(t) + 0.0008; return [k, k * fl]; }, {
    up: o.up || [0, 1, 0], nu: o.nu || 8, nv: o.nv || 6, w: o.w, n: o.n, nb: o.nb ?? 0.5,
    ext: (u, t, c, s) => [c, t, s, o.part || PART.tuft], ao: (t) => lerp(o.ao ?? 0.8, 1, smooth(0.1, 0.6, t)),
  });
}

/** A plump lock of fur: rounded body ending in a soft point. */
export function lock(P, pts, r, o = {}) {
  const T = track(pts, o.up || [0, 1, 0], 24), fl = o.flat ?? 0.7, peak = o.peak ?? 0.4, tip = o.tip ?? 1.1;
  const shape = (t) => (t < peak ? lerp(o.root ?? 0.55, 1, Math.sin((t / peak) * Math.PI * 0.5)) : Math.pow(Math.max(0, Math.cos(((t - peak) / (1 - peak)) * Math.PI * 0.5)), tip));
  return solid(P, T, (t) => { const k = r * shape(t); return [k, k * fl]; }, { nu: o.nu || 12, nv: o.nv || 10, w: o.w, part: o.part || PART.fluff, n: o.n, nb: o.nb, ao: o.ao || ((t, s) => lerp(0.78, 1, smooth(0, 0.4, t)) * (s < 0 ? 0.9 : 1)) });
}

/** Returns the outward direction around `axis` for an angle (0 = front). */
export function ring(axis) {
  const A = norm(axis);
  let F = add([0, 0, 1], A, -A[2]); if (len(F) < 1e-3) F = [0, -1, 0]; F = norm(F);
  const R = cross(A, F);
  return (a) => add(mul(F, Math.cos(a)), R, Math.sin(a));
}

/**
 * GLSL that draws soft creases between the lobes of a ruff around `c`.
 * seams: angles (0 = front) on one side; y0..y1: height range over which they show.
 */
export function seams(c, list, y0, y1, k = 0.5) {
  return `if (mFluff > .01) { vec3 rd = q - ${v3(c)}; float ra = atan(rd.x, rd.z + 1e-6), rr = length(rd.xz);
    float ry = clamp((rd.y - ${f(y0)}) / ${f(y1 - y0)}, 0., 1.), sm = 0.;
    ${list.map((a) => `sm = max(sm, fLine((ra - ${f(a)} - (ry - .5) * .12) * rr, .0035 * sin(ry * 3.1416)));`).join(' ')}
    col = mix(col, uPal2[1] * vec3(.72, .62, .58), sm * ${f(k)} * mFluff * step(.001, ry) * step(ry, .999)); }`;
}

/** Sculpts a tail tube along a track inside the current shell. */
export function tailTube(S, T, R, names, joints, n = 14, end = 0.96) {
  const bone = (t) => { let i = 0; while (i < names.length - 1 && t >= joints[i + 1]) i++; return names[i]; };
  for (let i = 0; i < n; i++) {
    const a = (i / n) * end, b = ((i + 1) / n) * end;
    S.limb(T.p(a), T.p(b), Math.max(R(a), 0.01), Math.max(R(b), 0.01), { bone: bone((a + b) / 2), k: i ? 0.01 : 0.03 });
  }
}

/** Closed swept solid along a track with per-vertex control. r(t, ang) -> [rx, ry]. */
export function solid(P, T, r, o = {}) {
  const nu = o.nu || 16, nv = o.nv || 20;
  return P.grid(nu, nv, (u, v) => {
    const t = v, a = u * TAU, c = Math.cos(a), s = Math.sin(a);
    let R = r(t, a, c, s); if (typeof R === 'number') R = [R, R];
    if (v >= 1) R = [0, 0];
    const p = add(add(T.p(t), T.x(t), c * R[0]), T.y(t), s * R[1]);
    const g = { p, w: typeof o.w === 'function' ? o.w(t) : o.w, ext: [c, t, s, o.part || PART.tuft], ao: o.ao ? o.ao(t, s) : 1 };
    if (o.n) { g.n = o.n; g.nb = o.nb ?? 0.5; }
    return g;
  }, { wrap: true });
}

// ---------- face ----------
/**
 * Glossy dark eyes with a colored lower crescent and one bright glint.
 * o: { from, dir, w, h, tilt, almond, cut, color, color2, color3, glint, glintAt }
 */
export function eye(S, o) {
  const al = o.almond || 0, g = o.glint ?? 0.34, [gx, gy] = o.glintAt || [0.22, 0.42];
  return eyes(S, S.F, {
    from: o.from, dir: o.dir, front: o.front ?? 0.25, w: o.w, h: o.h, tilt: o.tilt || 0, line: o.line ?? 0.003, lineLo: 0.8,
    color: o.color, color2: o.color2, color3: o.color3, anger: o.anger ?? 0.8, depth: o.depth,
    closedW: o.w * 0.95, closedT: Math.max(0.0045, o.w * 0.13), blushAt: o.blushAt || [o.w * 0.5, -o.h * 1.45],
    shape: `vec2 ee = e;
      ee.y *= 1. + ${f(al)} * pow(abs(e.x / er.x), 2.);
      ee.x *= 1. + ${f(o.egg || 0)} * (e.y / er.y);
      shape = cEll(ee, er);
      ${o.cut ? `shape = fSmax(shape, dot(e, ${v2(-Math.sin(o.cut), Math.cos(o.cut))}) - er.y * ${f(o.cutAt ?? 0.7)}, er.y * .25);` : ''}`,
    fill: `vec2 ic = e + (ip - e) * .6, n2 = ic / er;
      float cr = cEll(ic - er * vec2(-.05, -.62), er * vec2(.72, .5));
      ec = mix(uIris, uIris3, smoothstep(-.5, .3, n2.y));
      ec = mix(ec, mix(uIris2, uIris, smoothstep(-1., -.3, n2.y)), 1. - smoothstep(-er.y * .12, er.y * .12, cr));
      vec2 gp = vec2(ic.x * side, ic.y);
      gl = cFill(cEll(gp - vec2(er.x * ${f(gx)}, er.y * (${f(gy)} - angry * .3)), vec2(${f(Math.min(o.w, o.h) * g)}, ${f(Math.min(o.w, o.h) * g * 1.15)})));
      ${o.glint2 === false ? '' : `gl = max(gl, cFill(length(gp - vec2(-er.x * .32, -er.y * .5)) - ${f(Math.min(o.w, o.h) * 0.11)}) * .8);`}`,
  });
}

/** Small nose and a cat-like mouth. o: { from, nose, mouth (directions), w, open, cat, smile, rest, fangs } */
export function muzzle(S, o) {
  const nAt = S.F.out(o.from, o.nose), mAt = S.F.out(o.from, o.mouth);
  const zc = o.zc ?? o.from[2], R = mAt[2] - zc;
  const nw = o.nw || 0.011, nh = o.nh || 0.008;
  const cat = o.cat ?? 0.008, sm = o.smile ?? 0.01;
  const M = mouth(S, {
    at: mAt, w: o.w, open: o.open || o.w * 0.9, rest: o.rest || 0, line: o.line || 0.0028, round: 0.7, lift: o.lift ?? 0.3,
    inside: 0x8a2a3a, tongue: 0xf0909a,
    coords: `float ma = atan(p.x, p.z - (${f(zc)}) + 1e-6); m = vec2(ma * ${f(R)}, p.y - ${f(mAt[1])}); gate = step(${f(zc)}, p.z);`,
    curve: `${f(cat)} * (1. - smoothstep(0., .45, t)) * (1. - .6 * min(op, 1.)) + ${f(sm)} * (1. - 1.8 * uEye.y) * smoothstep(.3, 1., t) * t`,
    inner: o.fangs ? `float fx = abs(m.x) / MW - ${f(o.fangs)}; inner = mix(inner, vec3(.95, .93, .88), cFill(max(abs(fx) * .8 - (v - .62) * .4, .62 - v) * .05));` : '',
  });
  const N = `{ vec2 nd = p.xy - ${v2(0, nAt[1])};
    float d = cTri(nd, vec2(${f(-nw * 0.7)}, ${f(nh * 0.4)}), vec2(${f(nw * 0.7)}, ${f(nh * 0.4)}), vec2(0., ${f(-nh * 0.6)})) - ${f(nh * 0.45)};
    if (p.z > ${f(nAt[2] - 0.05)}) { col = mix(col, uLine * .5, cFill(d)); col = mix(col, vec3(1.), cFill(length(nd - vec2(${f(nw * 0.3)}, ${f(nh * 0.35)})) - ${f(nh * 0.22)}) * .5); } }`;
  return M + N;
}

// ---------- shader ----------
const HEAD = /* glsl */`
float eTri(float x){ return abs(fract(x) - .5) * 2.; }
// jagged fur edge in 0..1, n teeth per unit
float eFur(float x, float n){ float c = x * n; float z = eTri(c); return z * z * (.65 + .7 * fHash(vec2(mod(floor(c), n), 7.))); }
`;

/** Assembles the body shader. o: { body, ear, tuft, fluff, extra, extra2, sheen, b } */
export function skin(o) {
  return `{
  vec3 base = fPal(0, p.y), fluff = fPal(1, p.y);
  col = base; gSheen = ${f(o.sheen ?? 0.25)};
  float part = floor(vExt.w + .5);
  if (part < .5) {
    float mFluff = cLayer(vP0.x), mLeg = cLayer(vP0.w);
    col = mix(base, fluff, mFluff);
    ${o.body || ''}
    if (mLeg > .5) { ${toes(o.b)} }
  } else if (part < 1.5) { ${o.tuft || 'col = base * mix(.97, 1.04, vExt.y);'} }
  else if (part < 2.5) { ${o.fluff || 'col = fluff * mix(.96, 1.03, vExt.y);'} }
  else if (part < 3.5) { ${o.ear || ''} }
  else if (part < 4.5) { ${o.extra || ''} }
  else { ${o.extra2 || ''} }
  ${o.post || ''}
}`;
}

// ---------- clips ----------
// aux: rear up on the hind legs. flap: flare the ruff and bristle. aux2: elemental effect.
// bend: stretch the neck forward. fold: tuck the head down.
const ZERO = { up: 0, fw: 0, bend: 0, flap: 0, aux: 0, aux2: 0, tLift: 0, wag: 0, ear: 0, hp: 0, fold: 0 };

export function anims(o = {}) {
  const k = (o.k ?? 1) * 0.85, cute = o.cute || 0, fx = o.fx ? 1 : 0;
  const mad = lerp(0.9, 0.45, cute);
  const crouch = { hy: -0.06 * k, lean: 0.12, hp: 0.05, sq: 0.08, ear: -0.5, tLift: -0.2 };
  const cry = { aux: 0.35 + 0.2 * cute, lean: -0.15, hp: -0.3, sq: -0.05, mouth: 1.1, angry: mad * (1 - cute), happy: 0, ear: 0.6, flap: 1, tLift: 0.5, wag: 1, aux2: 0.8 * fx, fy: 0.04 };
  const wind = { hz: -0.07 * k, hy: -0.06 * k, lean: 0.1, hp: -0.05, sq: 0.08, angry: 1, mouth: 0.3, ear: -0.7, tLift: 0.5, wag: 1.2, flap: 0.5 };
  const strike = { hz: 0.1 * k, y: 0.12 * k, lean: 0.1, hp: -0.22, sq: -0.07, angry: 1, mouth: 1.2, ear: -0.9, flap: 1, fz: 0.1 * k, fy: 0.07 * k, bz: -0.08 * k, by: 0.05 * k, bend: 0.6, tLift: -0.2, aux2: 0.6 * fx };
  const bite = { hz: 0.1 * k, hy: -0.04 * k, lean: 0.15, hp: 0.12, sq: 0.06, angry: 1, mouth: 0, ear: -0.5, flap: 0.8, fz: 0.1 * k, bend: 0.8, tLift: 0.3 };
  const inhale = { hz: -0.06 * k, hy: -0.03 * k, aux: 0.2, lean: -0.2, hp: -0.3, sq: 0.06, angry: 0.8, mouth: 0.25, ear: -0.3, glow: 0.4, flap: 0.8, tLift: 0.5, aux2: 0.7 * fx };
  const exhale = { hz: 0.07 * k, hy: -0.04 * k, lean: 0.1, hp: -0.25, sq: -0.04, angry: 1, mouth: 1.25, ear: -0.8, glow: 0.5, shake: 0.4, flap: 1, bend: 1, fzL: 0.06 * k, fzR: 0.02 * k, tLift: 0.5, aux2: fx };
  const hit = { z: -0.08, hz: -0.05 * k, aux: 0.2, lean: -0.2, hp: -0.3, hr: 0.18, sq: 0.1, hurt: 1, mouth: 0.8, ear: -1, tLift: -0.4 };
  const cheer = { y: 0.16 * (o.hop ?? 1), sq: -0.08, aux: 0.3, hp: -0.25, happy: 1, mouth: 0.9, blush: 1, fy: 0.05, by: 0.04, ear: 0.8, wag: 2, tLift: 0.6, flap: 0.6, aux2: 0.5 * fx };
  const land = { hy: -0.05 * k, sq: 0.12, happy: 1, mouth: 0.6, blush: 1, ear: -0.4, wag: 2, tLift: 0.3 };
  const ko = { down: 1, blink: 1, mouth: 0.4, ear: -0.6, hp: 0.05, hr: -0.15, tLift: -0.3 };
  const guard = { hy: -0.07 * k, hz: -0.03, lean: 0.12, hp: 0.22, twist: 0.25, hyaw: -0.2, sq: 0.07, angry: 0.9, blink: 0.3, ear: -1, flap: 1, fold: 1, fx: 0.02, tCurl: 0.8, tLift: 0.2 };
  const taunt = { hy: -0.05 * k, hz: 0.03, lean: 0.25, hp: -0.25, angry: mad, mouth: 0.7, ear: 0.2 - 0.6 * (1 - cute), flap: 0.8, wag: 2, tLift: 0.7, fz: 0.06 * k, aux2: 0.6 * fx };
  const P = (name, p) => ({ ...p, ...(o.poses?.[name] || {}) });
  const W = P('wind', wind), St = P('strike', strike), Bt = P('bite', bite), I = P('inhale', inhale), X = P('exhale', exhale), C = P('cry', cry), G = P('guard', guard), T = P('taunt', taunt), K = P('ko', ko);
  return {
    plan: 'quad', fall: 'none', stride: 0, lift: 0, cadence: o.cadence || 12, waddle: 0.03, squash: 0.7, headAmp: 0.9, energy: o.energy ?? 1, breath: o.breath || 3,
    idle: o.idle || {},
    battle: { ...ZERO, hy: -0.025 * k, lean: 0.08, hp: -0.08, fzL: 0.04 * k, fzR: -0.03 * k, angry: lerp(0.5, 0.25, cute), ear: -0.1, tLift: 0.25, wag: 0.5, flap: 0.3, ...(o.battle || {}) },
    windup: { ...ZERO, ...W, hz: -0.05 * k, hy: -0.04 * k },
    strike: { ...ZERO, hz: 0.09 * k, hy: -0.02, lean: 0.12, hp: -0.12, sq: -0.05, mouth: 1, ear: -0.7, bend: 0.6, flap: 0.8, tLift: 0.2 },
    ...clipSet({
      intro: [1.4, [[0, { ...crouch, sq: 0.15, blink: 1 }], [0.14, { ...crouch, angry: mad * 0.6 }], [0.3, { y: 0.13 * (o.hop ?? 1), sq: -0.1, aux: 0.3, hp: -0.2, mouth: 0.7, angry: mad * 0.6, fy: 0.05, by: 0.04, ear: 0.6, tLift: 0.4 }, 'out'], [0.42, { ...crouch, angry: mad }, 'in'], [0.56, { ...C, shake: 0.4 * (1 - cute) }, 'back'], [0.7, { ...C, hr: 0.12 * cute, shake: 0.3 * (1 - cute) }], [0.82, { ...C, hr: -0.1 * cute }], [1, {}]]],
      attack: [0.75, [[0, {}], [0.28, W, 'out'], [0.42, St, 'snap'], [0.54, { ...St, y: St.y * 0.8, mouth: 1 }, 'lin'], [0.64, Bt, 'snap'], [0.78, { ...Bt, hz: 0.08 * k, hp: 0.05 }], [1, {}]]],
      shoot: [0.95, [[0, {}], [0.3, I, 'out'], [0.42, X, 'snap'], [0.78, { ...X, hz: 0.05 * k, shake: 0.25 }], [1, {}]]],
      charge: [1.1, [[0, {}], [0.25, { ...crouch, angry: 1, glow: 0.4, shake: 0.4, flap: 0.6, tLift: 0.5, aux2: 0.5 * fx }, 'out'], [0.8, { ...crouch, hy: -0.08 * k, angry: 1, mouth: 0.5, glow: 1, shake: 1, flap: 1.2, tLift: 0.7, aux2: fx }], [1, {}]]],
      hit: [0.6, [[0, { ...hit, sq: 0.14 }], [0.2, hit, 'out'], [0.55, { hz: -0.02, lean: 0.08, hp: 0.1, angry: 0.6, blink: 0.4, ear: -0.3 }], [1, {}]]],
      faint: [1.2, [[0, hit], [0.25, { ...hit, hurt: 0.6, blink: 0.5, roll: -0.06 }, 'out'], [0.45, { ...K, down: 0.2, hy: -0.04 * k, hp: 0.3 }], [0.75, K, 'in'], [0.86, { ...K, y: 0.03 }, 'out'], [1, K]]],
      guard: [1.0, [[0, {}], [0.2, { ...G, glow: 0.4 }, 'back'], [0.78, G], [1, {}]]],
      happy: [1.4, [[0, {}], [0.12, land, 'out'], [0.3, cheer, 'out'], [0.46, land, 'in'], [0.64, { ...cheer, hr: 0.25 }, 'out'], [0.8, land, 'in'], [1, {}]]],
      taunt: [1.3, [[0, {}], [0.2, T, 'back'], [0.4, { ...T, hr: 0.2, side: 0.08 }], [0.6, { ...T, hr: -0.2, side: -0.08, mouth: 1 }], [0.8, { ...T, mouth: 0.5 }], [1, {}]]],
    }),
    fidgets: [
      // curious head tilt
      clip(2.4, [[0, {}], [0.18, { hr: 0.38, hyaw: 0.2, wide: 1, ear: 0.6, wag: 0.8 }, 'back'], [0.5, { hr: 0.38, hyaw: 0.2, ear: 0.5, wag: 0.8 }], [0.65, { hr: -0.3, hyaw: -0.2, ear: 0.3 }], [0.85, { hr: -0.3, hyaw: -0.2 }], [1, {}]]),
      // play-bow stretch and yawn
      clip(2.8, [[0, {}], [0.25, { hy: -0.05 * k, hz: -0.05 * k, lean: 0.3, hp: -0.4, fz: 0.1 * k, tLift: 0.7, blink: 1, mouth: 1, ear: -0.6 }], [0.6, { hy: -0.055 * k, hz: -0.06 * k, lean: 0.32, hp: -0.45, fz: 0.1 * k, tLift: 0.8, blink: 1, mouth: 0.9, ear: -0.7, shake: 0.2 }], [0.8, { hp: -0.1, ear: 0.3, wag: 1 }], [1, {}]]),
      // shake off
      clip(1.3, [[0, {}], [0.2, { hr: 0.3, side: 0.12, twist: 0.2, blink: 1, ear: 0.8, wag: 1.5, flap: 1 }], [0.35, { hr: -0.3, side: -0.12, twist: -0.2, blink: 1, ear: -0.8, wag: 1.5, flap: 1 }], [0.5, { hr: 0.25, side: 0.1, twist: 0.15, blink: 1, ear: 0.7, wag: 1.5, flap: 0.8 }], [0.65, { hr: -0.18, side: -0.06, blink: 1, ear: -0.5, wag: 1 }], [0.8, { hr: 0.08 }], [1, {}]]),
      // look around
      clip(2.6, [[0, {}], [0.2, { hyaw: 0.7, twist: 0.2, ear: 0.5 }], [0.45, { hyaw: 0.7, twist: 0.2, hp: -0.1, ear: 0.5 }], [0.65, { hyaw: -0.6, twist: -0.15, ear: 0.4 }], [0.85, { hyaw: -0.6, twist: -0.15 }], [1, {}]]),
      ...(o.fidgets || []),
    ],
  };
}

// ---------- rig ----------
/**
 * o: { b, tail: [names], tailTip, tailRest, tailYaw, lieEar, lieSquash, chinUp, flare, earAmp, wag, wagRate, liftAmp, tailPose, extra(ctx) }
 */
export function rig(o) {
  return (ctx) => {
    const { B } = ctx, b = o.b;
    const legs = ['L', 'R'].map((s, i) => ({ s, i, sg: i ? -1 : 1, f: new Limb(ctx, 'fUp' + s, 'fLo' + s, 'fPaw' + s, [0.1, 0, -1]), h: new Limb(ctx, 'hUp' + s, 'hLo' + s, 'hPaw' + s, [0.25, 0, 1]) }));
    const tail = (o.tail || []).map((n) => B[n]);
    const ey = new Spring(140, 8), ez = new Spring(140, 8), ex = new Spring(120, 8);
    let py = 0, pz = 0, px = 0, wag = Math.random() * 6;
    const legLen = b.fore.j[0][1] - b.fore.j[2][1];
    const st = { sy: 0, sz: 0, sx: 0, dn: 0, live: 1, wag: 0, flare: 0 };
    const stride = legLen * 0.4, lift = legLen * 0.28, ea = o.earAmp ?? 1;
    const extra = o.extra?.(ctx);
    return (c) => {
      const { o: q, t, dt, mv, gait } = c;
      const dn = clamp(q.down, 0, 1), live = 1 - dn;
      const y = q.y + q.hy + q.aux * 0.1 - dn * 0.1, z = q.z + q.hz, x = q.twist * 0.2 + q.hyaw * 0.1 + q.side * 0.3;
      if (dt > 0) { ey.v += clamp((y - py) / dt, -3, 3) * dt * 30; ez.v += clamp((z - pz) / dt, -3, 3) * dt * 30; ex.v += clamp((x - px) / dt, -3, 3) * dt * 20; }
      py = y; pz = z; px = x;
      const sy = (st.sy = clamp(ey.step(0, dt), -0.6, 0.6)), sz = (st.sz = clamp(ez.step(0, dt), -0.6, 0.6)), sx = (st.sx = clamp(ex.step(0, dt), -0.6, 0.6));
      wag += dt * ((o.wagRate || 3) + q.wag * 5 + mv * 4);
      Object.assign(st, { dn, live, wag, flare: q.flap });

      const gc = Math.cos(gait);
      // torso
      B.hips.position.y += (0.004 + 0.012 * Math.abs(gc)) * mv;
      B.hips.rotation.x += -q.aux * 0.55 + gc * 0.03 * mv;
      B.hips.position.y += q.aux * 0.02;
      B.chest.rotation.x += -gc * 0.03 * mv;
      // share the head turn with the neck
      const hy = B.head.rotation.y, hp = B.head.rotation.x;
      B.neck.rotation.y += hy * 0.35; B.head.rotation.y = hy * 0.7;
      B.neck.rotation.x += hp * 0.3 + q.bend * 0.22 + q.fold * 0.1;
      B.neck.rotation.z -= 0.25 * dn;
      B.head.rotation.x = hp * 0.75 - q.bend * 0.32 + q.aux * 0.4 - gc * 0.03 * mv;
      const open = clamp(q.mouth, 0, 1.2) * live;
      B.neck.position.z += q.bend * 0.03 + open * 0.01; B.neck.position.y += q.bend * 0.015 + open * (o.chinUp ?? 0.015);
      if (B.ruff) { const s = 1 + q.flap * (o.flare ?? 0.08) + Math.sin(t * 3) * 0.008 * live; B.ruff.scale.set(s * (1 - (o.lieSquash ?? 0.25) * dn), s, s); B.ruff.rotation.x += sy * 0.15 + open * 0.06; B.ruff.position.y -= open * 0.008; }

      for (const L of legs) {
        const { s, sg, i } = L;
        const tw = pulse(t, 4.1 + i * 1.3, 0.2, i * 1.7) + 0.6 * pulse(t, 4.1 + i * 1.3, 0.18, i * 1.7 - 0.26);
        const ear = clamp(q.ear, -1.2, 1.2);
        if (B['ear' + s]) {
          // ear+: perk up, ear-: fold back and out
          const back = (-ear * 0.4 + sz * 0.5 + mv * 0.2 + tw * 0.15 * live) * ea;
          const up = (ear * 0.22 - sy * 0.45 + Math.sin(t * 1.8 + i) * 0.02 * live + gc * 0.04 * mv - tw * 0.1 * live) * ea;
          rot(B['ear' + s], sg, -back - (i ? 0 : 0.5) * dn, back * 0.5 + (i ? 0 : 0.5) * dn, up + (i ? (o.lieEar ?? 0.6) : 0.3) * dn, 'YZX');
          rot(B['earTip' + s], sg, -back * 0.3, back * 0.2 + tw * 0.12 * live, up * 0.4 - sy * 0.3 * ea, 'YZX');
        }
        const ph = gait + i * Math.PI;
        const [fs, fl] = stepCycle(ph, 0.55), [hs, hl] = stepCycle(ph + Math.PI - 0.5, 0.55);
        const free = smooth(0, 0.6, dn);
        // limp legs once toppled
        rot(L.f.up, sg, (-0.35 + i * 0.25) * free, 0, (i ? 0.1 : -0.2) * free); rot(L.f.lo, sg, 0.25 * free, 0, 0); rot(L.f.end, sg, 0.4 * free, 0, 0);
        rot(L.h.up, sg, (0.25 - i * 0.25) * free, 0, (i ? 0.1 : -0.2) * free); rot(L.h.lo, sg, -0.15 * free, 0, 0); rot(L.h.end, sg, 0.4 * free, 0, 0);
        const fy = Math.max(0, q['fy' + s]) + fl * lift * mv + q.aux * legLen * 0.55;
        const fz = q['fz' + s] + fs * stride * mv + q.aux * legLen * 0.25;
        L.f.place(q.fx, fy, fz, fl * 0.5 * mv + Math.min(0.8, Math.max(0, q['fy' + s]) * 6 + q.aux * 1.2), 0, 0, free);
        const by = Math.max(0, q.by) + hl * lift * 0.85 * mv;
        L.h.place(q.fx, by, q.bz + hs * stride * mv, hl * 0.5 * mv + Math.min(0.8, Math.max(0, q.by) * 6), 0, 0, free);
      }

      const n = tail.length, wa = o.wag ?? 1;
      tail.forEach((bn, i) => {
        const kk = (i + 1) / n, per = 2.5 / Math.max(n, 2.5);
        const w = Math.sin(wag - i * 0.7) * (0.08 + 0.14 * q.wag) * (0.6 + kk * 0.6) * wa * live;
        bn.rotation.set((q.tLift * 0.3 * per * (o.liftAmp ?? 1) + Math.sin(wag * 0.5 - i * 0.6) * 0.025 * live + sy * 0.4 * per) * (i === 0 ? 1 : 0.8),
          (w + q.tCurl * 0.35 + sx * 0.6 + (o.tailYaw || 0)) * per, 0);
      });
      if (o.tailPose) o.tailPose(tail, c, st);
      if (dn > 0) { pivotAbout(c, [0, b.chest.c[1], 0], 0, 0, dn * 1.4); c.pivot.position.x += dn * 0.2; }
      if (o.tailRest && tail[0]) layTail(c, tail[0], o.tailTip, o.tailRest, dn);
      extra?.(c, st);
    };
  };
}

// ---------- elemental motes ----------
const FX_VS = /* glsl */`
attribute vec2 aCorner; attribute vec4 aSeed; attribute vec3 aAt;
uniform vec4 uF; uniform float uKind;
varying vec2 vQ; varying float vL; varying vec4 vS;
void main(){
  float S = length(modelMatrix[0].xyz), t = uF.x, amt = uF.y;
  vec3 c = aAt; float sz = uF.z * (.6 + .7 * aSeed.z), life, rot = 0.;
  vec2 asp = vec2(1.);
  if (uKind < .5) { // sparks
    float ph = t * (6. + aSeed.x * 6.) + aSeed.y * 10.; life = fract(ph); float cyc = floor(ph);
    float h1 = hdHash(vec2(cyc, aSeed.z * 91.)), h2 = hdHash(vec2(aSeed.w * 57., cyc));
    vec3 d = normalize(vec3(sign(aAt.x + 1e-4), (h2 - .3) * 1.6, (aSeed.x - .6)));
    sz *= (.7 + .6 * h1) * (.6 + amt * .5);
    c += d * (sz * .8 + .05 * h1);
    vec3 vd = mat3(viewMatrix) * mat3(modelMatrix) * d; rot = atan(vd.y, vd.x + 1e-5) + (h2 - .5) * .6;
    vS = vec4(h1, h2, cyc, aSeed.w);
    sz *= step(aSeed.w, amt * 1.1);
  } else {
    float ph = t * (uKind < 1.5 ? .9 : .6) * (.7 + .6 * aSeed.x) + aSeed.y; life = fract(ph); float cyc = floor(ph);
    float h1 = hdHash(vec2(cyc, aSeed.x * 31.)), h2 = hdHash(vec2(aSeed.w * 17., cyc));
    c += vec3((h1 - .5) * uF.w + sin(life * 6. + aSeed.y * 9.) * .04, life * (uKind < 1.5 ? .45 : .35), (h2 - .5) * uF.w);
    sz *= smoothstep(0., .15, life) * (1. - smoothstep(.6, 1., life)) * smoothstep(aSeed.w * .8, aSeed.w * .8 + .2, amt);
    if (uKind < 1.5) { asp = vec2(.8, 1.5); sz *= 1. - life * .5; }
    vS = vec4(h1, h2, aSeed.z, aSeed.w);
  }
  vec4 mv = viewMatrix * modelMatrix * vec4(c, 1.);
  vec2 k = aCorner * asp; float cs = cos(rot), sn = sin(rot);
  mv.xy += vec2(k.x * cs - k.y * sn, k.x * sn + k.y * cs) * sz * S;
  mv.z += .08 * S;
  vQ = aCorner; vL = life;
  gl_Position = projectionMatrix * mv;
}`;
const FX_FS = /* glsl */`
uniform float uKind; uniform vec3 uC0, uC1; uniform float uFade;
varying vec2 vQ; varying float vL; varying vec4 vS;
float seg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0., 1.)); }
void main(){
  vec2 p = vQ;
  if (uKind < .5) {
    float j = (vS.x - .5) * .5, k = (vS.y - .5) * .5;
    vec2 a1 = vec2(-.35, .35 + j), a2 = vec2(.05, -.3 + k), a3 = vec2(.45, .25 - j);
    float d = min(min(seg(p, vec2(-.9, 0.), a1), seg(p, a1, a2)), min(seg(p, a2, a3), seg(p, a3, vec2(.9, -.05))));
    float tp = 1. - .6 * abs(p.x);
    float core = 1. - smoothstep(.06 * tp, .11 * tp, d), halo = 1. - smoothstep(.12 * tp, .2 * tp, d);
    float a = halo * (1. - vL * .6) * uFade;
    gl_FragColor = vec4(mix(uC0, uC1, core) * a, a * .85);
  } else if (uKind < 1.5) { // ember
    vec2 e = p; e.x *= 1. + max(e.y, 0.) * 1.2; e.y += .2;
    float r = length(e * vec2(1.2, 1.1));
    float a = (1. - smoothstep(.6, .75, r)) * uFade;
    vec3 c = mix(uC1, uC0, smoothstep(.2, .5, r + vL * .3));
    gl_FragColor = vec4(c * a, a * .9);
  } else { // bubble
    float r = length(p);
    float rim = smoothstep(.55, .75, r) * (1. - smoothstep(.8, .95, r));
    float fill = (1. - smoothstep(.7, .9, r)) * .25;
    float gl = 1. - smoothstep(.12, .22, length(p - vec2(-.32, .35)));
    float a = max(max(rim * .85, fill), gl) * uFade;
    gl_FragColor = vec4(mix(uC0, uC1, max(gl, rim * .5)) * a, a * .6);
  }
}`;

/** kind: 'spark' | 'ember' | 'bubble'. Returns { mesh, set(t, amt), flash, dispose }. */
function motes(kind, anchors, { n = 12, size = 0.05, spread = 0.2, c0, c1, seed = 5 } = {}) {
  n = Math.max(4, Math.round(n * (QUALITY.k || 1)));
  const R = rng(seed), corner = [], sd = [], at = [], idx = [];
  for (let i = 0; i < n; i++) {
    const s = [R(), R(), R(), (i + 0.5) / n], A = anchors[i % anchors.length];
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { corner.push(x, y); sd.push(...s); at.push(...A); }
    idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  }
  const g = new THREE.BufferGeometry();
  // Zeroed positions keep the cards invisible when another material is substituted.
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 12), 3));
  g.setAttribute('aCorner', new THREE.Float32BufferAttribute(corner, 2));
  g.setAttribute('aSeed', new THREE.Float32BufferAttribute(sd, 4));
  g.setAttribute('aAt', new THREE.Float32BufferAttribute(at, 3));
  g.setIndex(idx); g.boundingBox = new THREE.Box3(new THREE.Vector3(), new THREE.Vector3()); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 0.01);
  const u = { uF: { value: new THREE.Vector4(0, 0, size, spread) }, uKind: { value: { spark: 0, ember: 1, bubble: 2 }[kind] }, uC0: { value: new THREE.Color().setRGB(...c0) }, uC1: { value: new THREE.Color().setRGB(...c1) }, uFade: { value: 1 } };
  const mat = shader({ uniforms: u, vertexShader: FX_VS, fragmentShader: FX_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.raycast = () => {}; mesh.renderOrder = 8; mesh.visible = false;
  return { mesh, set(t, amt) { u.uF.value.x = t; u.uF.value.y = amt; mesh.visible = amt > 0.02; }, flash(col, v) { u.uFade.value = v > 1 ? 0 : 1; }, dispose() { g.dispose(); mat.dispose(); } };
}

/** Attach motes to a bone, driven by the aux2 channel. anchors are in model space. */
export function withMotes(kind, bone, anchors, opts) {
  return (ctx) => {
    const bn = ctx.B[bone], o = bn.userData.bind.toArray();
    const fx = motes(kind, anchors.map((a) => sub(a, o)), ctx.shiny && opts.shiny ? { ...opts, ...opts.shiny } : opts);
    bn.add(fx.mesh); ctx.fx = fx;
    let amt = 0;
    return (c, st) => { amt += (clamp(c.o.aux2, 0, 1.2) * st.live - amt) * Math.min(1, c.dt * 12); fx.set(c.t, amt); };
  };
}

/** Builds the creature module. Palette slots: fluff, ear, accent; `leg` and `tail` only mark regions for the shader. */
export function evo(def) {
  const colors = { fluff: def.base, ear: 0x302020, accent: 0x808080, leg: 0x808080, tail: 0x808080, ...def.colors };
  const mod = make({
    res: 0.0055, tris: 9000, floor: 0, skinSoft: 0.025, smoothSkin: 4, aoReach: 0.1, mouthBone: 'head',
    shade: { rim: 0.4, soft: 0.2, ramp: -0.08, shade: 0xfff2f0 },
    ...def, colors, glslHead: HEAD,
  });
  const attach = mod.def.attach;
  mod.def.attach = (ctx) => {
    const a = attach(ctx);
    return { ...a, flash: (col, v) => ctx.fx?.flash(col, v), dispose: () => ctx.fx?.dispose() };
  };
  return mod;
}

/**
 * Two-sided membrane. fn(u, v) -> { p, w, ext, ao }. `thick` separates the faces.
 */
export function membrane(P, nu, nv, fn, thick = 0.006) {
  for (const flip of [false, true]) {
    const base = P.grid(nu, nv, fn, { flip });
    for (let k = base * 3; k < P.n * 3; k++) P.pos[k] += P.nor[k] * thick * 0.5;
  }
}
