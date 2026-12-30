import * as THREE from 'three';
import { add, sub, mul, mix, len, norm, cross, clamp, lerp, smooth, pulse, rng, f, v2, v3, field, eyes, mouth, clipSet, clip, mirror, rot, Spring, pivotAbout, Limb, boneQ, layTail, stepCycle, bez, make as baseMake } from './sandshrew.js';

// Shared helpers for Meowth, Persian, Drowzee and Hypno: cupped ears, whiskers, curled tails,
// IK arms driven by named hand poses, sibling-safe skin relaxation and a shared biped rig.
// The mesh, face and floor-contact plumbing comes from the Sandshrew family.

export { add, sub, mul, mix, norm, cross, clamp, lerp, smooth, pulse, rng, f, v2, v3, field, eyes, mouth, clipSet, clip, mirror, rot, Spring, pivotAbout, Limb, boneQ, layTail, stepCycle };

// ---------- GLSL ----------
const GLSL = /* glsl */`
// almond eye: x outward, w half width, up/lo heights of the lids, skew shifts the widest point outward
float pAlmond(vec2 e, float w, float up, float lo, float skew){
  float x = clamp(e.x / w, -1., 1.);
  float xs = x - skew * (1. - x * x);
  float b = max(1. - xs * xs, 0.);
  float top = up * pow(b, .75), bot = -lo * pow(b, .85);
  float d = max(e.y - top, bot - e.y) * .8;
  return max(d, abs(e.x) - w);
}
`;

/** Fill code for a white eye with a narrow dark pupil. */
export function slitFill({ at = [-0.15, -0.05], r = [0.16, 0.7], glint = 0.5 } = {}) {
  return `ec = mix(uWhite, uWhite * vec3(.72, .74, .86), smoothstep(-er.y * .45, 0., ap) * smoothstep(-er.y * .2, er.y * .5, e.y) * .55);
    vec2 ic = ip - er * ${v2(at[0], at[1])}; vec2 ir = er * ${v2(r[0], r[1])} * vec2(uEye2.w * (1. - wide * .3), 1.);
    float id = cEll(ic, ir);
    ec = mix(ec, mix(uIris2, uIris, smoothstep(-.8, .4, ic.y / ir.y)), cFill(id));
    gl = ${f(glint)} * cFill(length(vec2(ic.x * side, ic.y) - vec2(ir.x * .25, ir.y * .35)) - max(ir.x * .55, .0015));`;
}

// ---------- geometry ----------
function polyDist(poly, x, y) {
  let d = 1e9, inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[j], [bx, by] = poly[i], ex = bx - ax, ey = by - ay;
    const h = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1), 0, 1);
    d = Math.min(d, Math.hypot(x - ax - ex * h, y - ay - ey * h));
    if ((ay > y) !== (by > y) && x < ax + ((y - ay) / ey) * ex) inside = !inside;
  }
  return inside ? -d : d;
}
function outline(pts, n) {
  const c = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'centripetal');
  const out = c.getSpacedPoints(n).slice(0, n).map((p) => [p.x, p.y]);
  let area = 0; out.forEach((p, i) => { const q = out[(i + 1) % out.length]; area += p[0] * q[1] - q[0] * p[1]; });
  if (area < 0) out.reverse();
  return out;
}

/**
 * Cupped ear from a 2D outline (x across, y along the ear).
 * o: { at, dir, face, pts, center, bowl | inset, depth, thick, rim, soft, w, part, nu }
 * ext = (x, y, signed distance to the hollow, part)
 */
export function ear(P, o) {
  const Y = norm(o.dir), X = norm(cross(Y, o.face)), N = cross(X, Y);
  const nu = o.nu || 36, out = outline(o.pts, nu), C = o.center;
  const inset = o.inset ?? 0.02, depth = o.depth ?? 0.03, th = o.thick ?? 0.02, rim = o.rim ?? 0.012;
  const bowl = o.bowl ? outline(o.bowl, 28) : null;
  const rings = [[0, 1], [0.3, 1], [0.5, 1], [0.62, 1], [0.72, 1], [0.8, 1], [0.87, 1], [0.93, 1], [0.975, 1], [1, 0], [0.96, -1], [0.85, -1], [0.65, -1], [0.35, -1], [0, -1]];
  const W = (x, y, z) => add(add(add(o.at, X, x), Y, y), N, z);
  P.grid(nu, rings.length - 1, (u, v, i, j) => {
    const q = out[i], dx = q[0] - C[0], dy = q[1] - C[1], R = Math.hypot(dx, dy);
    const [r, side] = rings[j], x = C[0] + dx * r, y = C[1] + dy * r, edge = (1 - r) * R;
    const bd = bowl ? polyDist(bowl, x, y) : polyDist(out, x, y) + inset;
    const round = Math.sqrt(clamp(edge / rim, 0, 1)), hol = smooth(-0.01, o.soft ?? 0.04, -bd);
    let z = 0;
    if (side > 0) z = th * 0.5 * round - depth * hol;
    if (side < 0) z = -th * 0.5 * round - depth * 0.9 * smooth(-0.03, 0.08, -bd) - 0.01 * smooth(0, 0.06, edge);
    return { p: W(x, y, z), w: o.w, ext: [x, y, side > 0 ? bd : 0.05, o.part || 1], ao: side > 0 ? 1 - 0.2 * hol : 0.95 };
  }, { wrap: true, flip: true });
}

/** Tapered whisker from `a` along `dir`. */
export function whisker(P, a, dir, L, r, o = {}) {
  const d = norm(dir), b = add(a, d, L), m = add(mix(a, b, 0.5), o.bow || [0, 0, 0]);
  const fl = o.flat ?? 1;
  P.sweep(bez(add(a, d, -(o.sink ?? 0.015)), m, b), (t) => { const R = r * (1 - 0.75 * Math.pow(t, 1.3)) * (0.8 + 0.2 * smooth(0, 0.2, t)); return [R, R * fl]; },
    { nu: o.nu || 6, nv: o.nv || 8, w: o.w, part: o.part || 2, up: o.up || [0, 0, 1] });
}

/** Ellipsoid part. ext = local unit position. */
export function blob(P, c, r, o = {}) {
  const Z = norm(o.dir || [0, 0, 1]); let X = cross(o.up || [0, 1, 0], Z); if (len(X) < 1e-4) X = [1, 0, 0]; X = norm(X); const Y = cross(Z, X);
  P.grid(o.nu || 16, o.nv || 10, (u, v) => {
    const a = u * Math.PI * 2, b = (v - 0.5) * Math.PI, cb = Math.abs(b) > 1.57 ? 0 : Math.cos(b);
    const l = [Math.cos(a) * cb, Math.sin(b), -Math.sin(a) * cb];
    const p = add(add(add(c, X, l[0] * r[0]), Y, l[1] * r[1]), Z, l[2] * r[2]);
    const n = norm(add(add(mul(X, l[0] / r[0]), Y, l[1] / r[1]), Z, l[2] / r[2]));
    return { p, n, w: o.w, ext: [l[0], l[1], l[2], o.part || 1] };
  }, { wrap: true });
}

/** Torus in the plane spanned by X and Y. */
export function torus(P, c, X, Y, R, r, o = {}) {
  const N = cross(X, Y);
  P.grid(o.nu || 8, o.nv || 24, (u, v) => {
    const a = u * Math.PI * 2, b = v * Math.PI * 2, rad = add(mul(X, Math.cos(b)), Y, Math.sin(b));
    const n = add(mul(rad, Math.cos(a)), N, Math.sin(a));
    return { p: add(add(c, rad, R), n, r), n, w: o.w, ext: [u, v, 0, o.part || 1] };
  }, { wrap: true, flip: true });
}

/**
 * Tail path in the YZ plane: lead points followed by a spiral.
 * spiral: { c:[y,z], r0, r1, a0, turns } with angle 0 pointing backward (-z) and growing upward.
 */
export function curlPath(lead, { c, r0, r1, a0, turns, n = 10 }) {
  const pts = lead.slice();
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = a0 + t * turns * Math.PI * 2, r = lerp(r0, r1, t);
    pts.push([0, c[0] + Math.sin(a) * r, c[1] - Math.cos(a) * r]);
  }
  return pts;
}

/** Arc-length resampled curve. */
export function curve(pts) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  c.arcLengthDivisions = 400;
  const at = (t) => c.getPointAt(clamp(t, 0, 1)).toArray();
  return at;
}

/** Chain of bones along a curve at the given fractions. Returns names. */
export function tailBones(S, name, parent, at, stops) {
  const names = [];
  for (let i = 0; i < stops.length - 1; i++) { const n = name + i; S.bone(n, i ? names[i - 1] : parent, at(stops[i])); names.push(n); }
  return names;
}

/** Swept tail weighted along `names`. ext = (cos, t, sin, part). */
export function tailMesh(P, at, stops, names, radius, o = {}) {
  const cap = o.cap ?? 0.05;
  const wt = (t) => {
    let i = 0; while (i < names.length - 1 && t > stops[i + 1]) i++;
    const u = (t - stops[i]) / (stops[i + 1] - stops[i]);
    if (u > 0.5 && i < names.length - 1) { const k = smooth(0.5, 1.5, u); return [[names[i], 1 - k], [names[i + 1], k]]; }
    if (u <= 0.5 && i > 0) { const k = smooth(-0.5, 0.5, u); return [[names[i - 1], 1 - k], [names[i], k]]; }
    return names[i];
  };
  P.sweep(at, (t) => { const r = radius(t); return t > 1 - cap ? r * Math.sqrt(Math.max(0, 1 - ((t - 1 + cap) / cap) ** 2)) : r; },
    { up: [1, 0, 0], nu: o.nu || 10, nv: o.nv || 48, w: wt, ext: (u, t, c, s) => [c, t, s, o.part || 1] });
}

// ---------- skin ----------
/** Relax baked weights, then hand any weight from an unrelated bone to the shared ancestor. */
function relaxSkin(geo, bones, iters) {
  const nb = bones.length, par = bones.map((b) => bones.indexOf(b.parent));
  const SI = geo.attributes.skinIndex.array, SW = geo.attributes.skinWeight.array, I = geo.index.array, n = SI.length / 4;
  const chain = (b) => { const c = []; for (; b >= 0; b = par[b]) c.push(b); return c; };
  const anc = bones.map((_, i) => chain(i));
  const lca = (a, b) => anc[a].find((x) => anc[b].includes(x)) ?? 0;
  const W = new Float32Array(n * nb), T = new Float32Array(n * nb), deg = new Float32Array(n);
  for (let v = 0; v < n; v++) for (let k = 0; k < 4; k++) W[v * nb + SI[v * 4 + k]] += SW[v * 4 + k] / 255;
  for (let i = 0; i < I.length; i++) deg[I[i]] += 2;
  for (let it = 0; it < iters; it++) {
    T.fill(0);
    for (let i = 0; i < I.length; i += 3) for (let e = 0; e < 3; e++) {
      const a = I[i + e] * nb, b = I[i + ((e + 1) % 3)] * nb;
      for (let j = 0; j < nb; j++) { T[a + j] += W[b + j]; T[b + j] += W[a + j]; }
    }
    for (let v = 0; v < n; v++) { if (!deg[v]) continue; const o = v * nb, inv = 0.6 / deg[v]; for (let j = 0; j < nb; j++) W[o + j] = W[o + j] * 0.4 + T[o + j] * inv; }
  }
  for (let v = 0; v < n; v++) {
    const o = v * nb; let best = 0;
    for (let j = 1; j < nb; j++) if (W[o + j] > W[o + best]) best = j;
    // one lineage per vertex: pick the deepest weighted descendant line
    let line = best;
    for (;;) {
      let next = -1;
      for (let j = 0; j < nb; j++) if (j !== line && W[o + j] > 0.01 && anc[j].includes(line) && (next < 0 || W[o + j] > W[o + next])) next = j;
      if (next < 0) break;
      line = next;
    }
    for (let j = 0; j < nb; j++) {
      if (j === line || W[o + j] <= 0) continue;
      if (anc[line].includes(j) || anc[j].includes(line)) continue;
      W[o + lca(line, j)] += W[o + j]; W[o + j] = 0;
    }
    writeW(SI, SW, v, Array.from(W.subarray(o, o + nb), (w, j) => [j, w]));
  }
}
function writeW(SI, SW, v, L) {
  const top = L.filter((e) => e[1] > 0.01).sort((a, b) => b[1] - a[1]).slice(0, 4), tot = top.reduce((s, e) => s + e[1], 0);
  let acc = 0;
  for (let k = 0; k < 4; k++) { const e = top[k], q = e ? Math.round((e[1] / tot) * 255) : 0; SI[v * 4 + k] = e ? e[0] : 0; SW[v * 4 + k] = q; acc += q; }
  SW[v * 4] = clamp(SW[v * 4] + 255 - acc, 0, 255);
}

/** Blend a vertex toward `bone` by k (0..1). */
export function blendTo(skin, v, bone, k) {
  if (k <= 0.001) return;
  const m = new Map();
  for (let i = 0; i < 4; i++) { const w = skin.SW[v * 4 + i] / 255; if (w) m.set(skin.SI[v * 4 + i], (m.get(skin.SI[v * 4 + i]) || 0) + w * (1 - k)); }
  const b = skin.bi[bone]; m.set(b, (m.get(b) || 0) + k);
  writeW(skin.SI, skin.SW, v, [...m]);
}

// ---------- IK arm ----------
const _m = new THREE.Matrix4(), _X = new THREE.Vector3(), _Y = new THREE.Vector3(), _Z = new THREE.Vector3();
const _d = new THREE.Vector3(), _p = new THREE.Vector3(), _k = new THREE.Vector3(), _a = new THREE.Vector3(), _g = new THREE.Vector3();
const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion();
function frameQ(out, dir, pole) { _Y.copy(dir).normalize(); _X.crossVectors(_Y, pole); if (_X.lengthSq() < 1e-8) _X.set(1, 0, 0); _X.normalize(); _Z.crossVectors(_X, _Y); return out.setFromRotationMatrix(_m.makeBasis(_X, _Y, _Z)); }

/** Two-bone arm solved in its parent's bind space. Targets are authored for the +X side. */
class Arm {
  constructor(ctx, up, lo, end, pole) {
    const B = ctx.B; this.up = B[up]; this.lo = B[lo]; this.end = B[end];
    const h = this.up.userData.bind, k = this.lo.userData.bind, a = this.end.userData.bind;
    this.sg = h.x < 0 ? -1 : 1; this.h = h;
    this.pole = new THREE.Vector3(pole[0] * this.sg, pole[1], pole[2]).normalize();
    this.l1 = h.distanceTo(k); this.l2 = k.distanceTo(a);
    this.i1 = frameQ(new THREE.Quaternion(), _g.subVectors(k, h), this.pole).invert();
    this.i2 = frameQ(new THREE.Quaternion(), _g.subVectors(a, k), this.pole).invert();
  }
  /** p: target; pole: optional bend hint; hand: [x,y,z] wrist rotation relative to the forearm. */
  reach(p, pole, hand) {
    const sg = this.sg, { l1, l2 } = this;
    _d.set(p[0] * sg, p[1], p[2]).sub(this.h);
    let d = Math.max(_d.length(), 1e-4); _d.divideScalar(d);
    d = clamp(d, Math.max(Math.abs(l1 - l2) + 0.02, (l1 + l2) * 0.3), (l1 + l2) * 0.995);
    const al = (l1 * l1 - l2 * l2 + d * d) / (2 * d), hg = Math.sqrt(Math.max(0, l1 * l1 - al * al));
    if (pole) _p.set(pole[0] * sg, pole[1], pole[2]); else _p.copy(this.pole);
    _p.addScaledVector(_d, -_p.dot(_d)).normalize();
    _k.copy(this.h).addScaledVector(_d, al).addScaledVector(_p, hg); _a.copy(this.h).addScaledVector(_d, d);
    frameQ(_q1, _g.subVectors(_k, this.h), _p).multiply(this.i1);
    this.up.quaternion.copy(_q1);
    frameQ(_q2, _g.subVectors(_a, _k), _p).multiply(this.i2);
    this.lo.quaternion.copy(_q3.copy(_q1).invert()).multiply(_q2);
    if (hand) this.end.rotation.set(hand[0], hand[1] * sg, hand[2] * sg, 'YXZ');
  }
}

// ---------- biped rig ----------
/**
 * Drives arms, legs, ears and a fall for an upright creature.
 * Arm poses are { p, pole, hand } in bind space; channels blend between them:
 *   aux -> guard, aux2 -> cheer, flap -> wide, fold -> low, beat -> cast,
 *   fw+ -> strike, fw- -> wind, up -> raise the hand, bend -> curl the wrist.
 * A pose keyed `<name>L` or `<name>R` applies to that side only.
 * jaw channel releases the legs.
 */
export function biped(cfg) {
  const P = {};
  for (const k in cfg.arms) { const a = cfg.arms[k]; P[k] = { p: a.p, pole: a.pole || cfg.pole, hand: a.hand || [0, 0, 0] }; }
  const get = (k) => P[k] || P.rest;
  const blend = (a, b, t) => { if (t <= 0) return a; for (const k of ['p', 'pole', 'hand']) a[k] = mix(a[k], b[k], t); return a; };
  return (ctx) => {
    const { B } = ctx;
    const sides = ['L', 'R'].map((s, i) => ({
      s, i, sg: i ? -1 : 1,
      arm: new Arm(ctx, 'sh' + s, 'elb' + s, 'hand' + s, cfg.pole),
      leg: new Limb(ctx, 'thigh' + s, 'calf' + s, 'foot' + s, cfg.knee),
      ear: B['ear' + s],
    }));
    const bob = new Spring(140, 10); let py = 0;
    const st = { lag: 0, wag: 0 };
    const extra = cfg.extra(ctx, st);
    return (c) => {
      const { o, t, dt, mv, gait } = c;
      const dn = clamp(o.down, 0, 1), free = clamp(o.jaw, 0, 1), live = 1 - dn;
      const y = o.y + o.hy; if (dt > 0) bob.v += clamp((y - py) / dt, -3, 3) * dt * 3; py = y;
      const lag = (st.lag = clamp(bob.step(0, dt), -0.08, 0.08));
      st.wag += dt * (2.5 + o.wag * 5 + mv * 4);
      st.dn = dn; st.live = live;
      for (const S of sides) {
        const { s, sg, i } = S;
        const pick = (k) => P[k + s] || get(k), r0 = pick('rest');
        const A = { p: r0.p.slice(), pole: r0.pole, hand: r0.hand };
        blend(A, pick('low'), clamp(o.fold, 0, 1));
        blend(A, pick('wide'), clamp(o.flap, 0, 1));
        blend(A, pick('guard'), clamp(o.aux, 0, 1));
        blend(A, pick('cheer'), clamp(o.aux2, 0, 1));
        blend(A, pick('cast'), clamp(o.beat, 0, 1));
        const fw = o['fw' + s] * (1 - mv), up = o['up' + s];
        blend(A, fw > 0 ? pick('strike') : pick('wind'), clamp(Math.abs(fw), 0, 1));
        A.p = A.p.slice(); A.hand = A.hand.slice();
        A.p[1] += up * (cfg.raise ?? 0.1) - lag * 0.6;
        A.hand[0] += o.bend * (1 - mv) * 0.6;
        const sw = Math.sin(gait + i * Math.PI);
        A.p[2] += sw * (cfg.swing ?? 0.07) * mv; A.p[1] += Math.max(0, sw) * 0.03 * mv;
        A.p[1] += Math.sin(t * 2.6 + i * 1.7) * 0.008 * live;
        extra?.arm?.(c, S, A);
        S.arm.reach(A.p, A.pole, A.hand);

        if (S.ear) {
          const tw = (pulse(t, 3.4 + i * 0.8, 0.22, i * 1.3)) * live;
          const ek = cfg.earK ?? 1;
          rot(S.ear, sg, (-o.ear * 0.3 + lag * 2.5) * ek, 0, (o.ear * 0.15 - tw * 0.18 + Math.sin(t * 1.8 + i) * 0.02) * ek);
        }
        const [stp, lf] = stepCycle(gait + i * Math.PI, 0.55);
        rot(S.leg.up, sg, -0.2 * free, 0, 0.25 * free); rot(S.leg.lo, sg, 0.3 * free, 0, 0); rot(S.leg.end, sg, 0.3 * free, 0, 0);
        const fy = Math.max(0, o['fy' + s]);
        S.leg.place(o.fx, fy + lf * (cfg.lift ?? 0.06) * mv, o['fz' + s] + stp * (cfg.stride ?? 0.1) * mv, lf * 0.3 * mv + Math.min(fy * 3, 0.4), 0, 0, free);
      }
      if (dn > 0) {
        const F = cfg.fall;
        pivotAbout(c, F.c, dn * F.tilt, 0, dn * F.roll);
        c.pivot.position.z += dn * 0.1;
      }
      extra.post(c);
    };
  };
}

/** Zero the kit's default arm channels so stances only carry what they name. */
export const stance = (p) => ({ up: 0, fw: 0, bend: 0, flap: 0, aux: 0, tLift: 0, wag: 0, ear: 0, ...p });

/** A full set of biped clips; `over` replaces individual poses or whole clips. */
export function bipedClips(over = {}, clips = {}) {
  const K = {
    crouch: { hy: -0.05, lean: 0.2, hp: 0.1, sq: 0.08, aux: 0.4, ear: -0.4 },
    roar: { lean: -0.2, hp: -0.25, sq: -0.06, aux2: 0.8, flap: 0.5, mouth: 1, angry: 0.8, tLift: 0.5, wag: 1, ear: 0.4 },
    wind: { hz: -0.06, hy: -0.04, twist: -0.45, lean: -0.1, hyaw: 0.35, sq: 0.06, fwR: -1, fwL: 0.4, angry: 1, mouth: 0.3, tCurl: -0.5, ear: -0.5 },
    strike: { hz: 0.12, hy: -0.03, twist: 0.45, lean: 0.3, hyaw: -0.35, hp: -0.2, sq: -0.06, fwR: 1, fwL: -0.6, angry: 1, mouth: 1, fzL: 0.1, tCurl: 0.6, ear: 0.3 },
    inhale: { hz: -0.05, hy: -0.04, lean: -0.25, hp: -0.25, sq: 0.06, fw: -0.8, angry: 0.8, mouth: 0.3, glow: 0.4, ear: -0.3 },
    exhale: { hz: 0.07, hy: -0.03, lean: 0.25, hp: -0.2, sq: -0.04, beat: 1, angry: 1, mouth: 1.1, glow: 0.6, tLift: 0.4, ear: -0.5, shake: 0.4 },
    hit: { z: -0.08, hz: -0.05, lean: -0.3, hp: -0.25, hr: 0.2, sq: 0.1, flap: 1, hurt: 1, mouth: 0.7, ear: -0.8, tLift: -0.3 },
    cheer: { y: 0.16, sq: -0.08, lean: -0.12, hp: -0.2, aux2: 1, happy: 1, mouth: 0.9, blush: 1, wag: 1.5, tLift: 0.5, fy: 0.05, ear: 0.5 },
    land: { hy: -0.05, sq: 0.12, aux2: 0.5, happy: 1, mouth: 0.6, blush: 1, wag: 1.5, ear: -0.3 },
    guard: { hy: -0.06, lean: 0.2, hp: 0.2, sq: 0.08, aux: 1, angry: 0.8, blink: 0.3, ear: -0.6 },
    charge: { hy: -0.06, lean: 0.2, hp: 0.1, sq: 0.1, aux: 0.8, angry: 1, mouth: 0.4, glow: 1, shake: 1, tLift: 0.6 },
    ko: { down: 1, blink: 1, mouth: 0.3, flap: 0.7, fold: 0.5, jaw: 1, ear: -0.8, tLift: -0.4, hp: -0.1 },
    ...over,
  };
  const { crouch, roar, wind, strike, inhale, exhale, hit, cheer, land, guard, charge, ko } = K;
  return clipSet({
    intro: [1.3, [[0, { ...crouch, sq: 0.16, blink: 1 }], [0.14, { ...crouch, angry: 0.5 }], [0.28, { ...roar, y: 0.12, fy: 0.05 }, 'out'], [0.4, { ...crouch, angry: 0.8 }, 'in'], [0.55, { ...roar, shake: 0.5 }, 'back'], [0.8, { ...roar, shake: 0.25 }], [1, {}]]],
    attack: [0.75, [[0, {}], [0.3, wind, 'out'], [0.46, strike, 'snap'], [0.68, { ...strike, hz: strike.hz * 0.8, mouth: 0.6 }], [1, {}]]],
    shoot: [1.0, [[0, {}], [0.28, inhale, 'out'], [0.4, exhale, 'snap'], [0.78, { ...exhale, hz: (exhale.hz || 0) * 0.7, shake: 0.25 }], [1, {}]]],
    charge: [1.1, [[0, {}], [0.25, { ...charge, glow: 0.4, shake: 0.4, mouth: 0 }, 'out'], [0.8, charge], [1, {}]]],
    hit: [0.6, [[0, { ...hit, sq: 0.14 }], [0.2, hit, 'out'], [0.55, { hz: -0.02, lean: 0.1, hp: 0.1, angry: 0.6, blink: 0.4 }], [1, {}]]],
    faint: [1.1, [[0, hit], [0.25, { ...hit, hurt: 0.6, blink: 0.5, roll: 0.08 }, 'out'], [0.45, { ...ko, down: 0.3, roll: -0.06, jaw: 0.3 }], [0.75, ko, 'in'], [0.85, { ...ko, y: 0.03, sq: 0.06 }, 'out'], [1, ko]]],
    guard: [0.9, [[0, {}], [0.2, { ...guard, glow: 0.3 }, 'back'], [0.75, guard], [1, {}]]],
    happy: [1.4, [[0, {}], [0.12, land, 'out'], [0.3, cheer, 'out'], [0.46, land, 'in'], [0.64, { ...cheer, hr: 0.2 }, 'out'], [0.8, land, 'in'], [1, {}]]],
    ...clips,
  });
}

/**
 * Sandshrew-family creature plus `relax` (sibling-safe weight smoothing) and
 * `skin(K)` which may rewrite baked weights through { P, SI, SW, C, n, bi }.
 */
export function make(def) {
  const mod = baseMake({ ...def, glslHead: GLSL + (def.glslHead || '') });
  const attach = mod.def.attach;
  mod.def.attach = (ctx) => {
    const geo = ctx.mesh.geometry;
    if (!geo.attributes.aExt) {
      if (def.relax) relaxSkin(geo, ctx.bones, def.relax);
      if (def.skin) {
        const A = geo.attributes, bi = {}; ctx.bones.forEach((b, i) => (bi[b.name] = i));
        def.skin({ P: A.position.array, SI: A.skinIndex.array, SW: A.skinWeight.array, C: A.aP0.array, n: A.position.count, bi });
      }
    }
    return attach(ctx);
  };
  return mod;
}
