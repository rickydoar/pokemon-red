// Shared helpers for Rhyhorn, Rhydon and Snorlax: hand-built armor, claws and horns,
// fierce eyes, named pose channels and heavy-bodied motion.
import { add, sub, mul, mix, dot, len, norm, cross, clamp, lerp, smooth, f, v2, v3, field, eyes, mouth, clipSet, clip, rot,
  Spring, pivotAbout, Limb, layTail, stepCycle, bez, spline, make } from './sandshrew.js';

export { add, sub, mul, mix, len, norm, cross, clamp, lerp, smooth, f, v2, v3, field, mouth, rot, pivotAbout, Limb, layTail,
  stepCycle, bez, spline };

export const TAU = Math.PI * 2;
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
/** Orthonormal pair (X, Y) perpendicular to axis T, with Y leaning toward `up`. cross(X, Y) = T. */
export function basis(T, up = [0, 1, 0]) {
  const t = norm(T); let X = cross(up, t); if (len(X) < 1e-4) X = cross([1, 0, 0], t);
  X = norm(X); return [X, cross(t, X), t];
}
/** Piecewise smooth lookup over [[t, value], ...]. */
export function track(keys, t) {
  let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const [t0, a] = keys[i], [t1, b] = keys[i + 1], u = clamp((t - t0) / (t1 - t0), 0, 1);
  const p0 = keys[Math.max(0, i - 1)], p3 = keys[Math.min(keys.length - 1, i + 2)];
  const m0 = (b - p0[1]) / (t1 - p0[0]), m1 = (p3[1] - a) / (p3[0] - t0), d = t1 - t0;
  return (2 * u ** 3 - 3 * u ** 2 + 1) * a + (u ** 3 - 2 * u ** 2 + u) * d * m0 + (-2 * u ** 3 + 3 * u ** 2) * b + (u ** 3 - u ** 2) * d * m1;
}
/** GLSL for a piecewise-linear function of one variable. */
export function glslTrack(name, keys) {
  let g = `float ${name}(float x){ float r = ${f(keys[0][1])};\n`;
  for (let i = 1; i < keys.length; i++) g += `r += ${f(keys[i][1] - keys[i - 1][1])} * clamp((x - ${f(keys[i - 1][0])}) / ${f(keys[i][0] - keys[i - 1][0])}, 0., 1.);\n`;
  return g + 'return r; }\n';
}

// ---------- geometry ----------
/** Grid whose winding is chosen so that faces point away from `inside` (a point or fn(p, u, v) -> point). */
export function skin(P, nu, nv, fn, inside, o = {}) {
  const at = (i, j) => fn(i / nu, j / nv, i, j).p;
  let vote = 0;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i += Math.max(1, nu >> 3)) {
    const a = at(i, j), b = at(i + 1, j), d = at(i + 1, j + 1);
    const ref = typeof inside === 'function' ? inside(a, i / nu, j / nv) : inside;
    vote += dot(cross(sub(b, a), sub(d, a)), sub(a, ref));
  }
  return P.grid(nu, nv, fn, { ...o, flip: vote < 0 });
}

/** Ellipsoid part. */
export function blob(P, c, r, o = {}) {
  return skin(P, o.nu || 14, o.nv || 9, (u, v) => {
    const a = u * TAU, b = (v - 0.5) * Math.PI, d = [Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)];
    const k = v <= 0 || v >= 1 ? 0 : 1;
    const p = add(c, [d[0] * r[0] * k, d[1] * r[1], d[2] * r[2] * k]), n = norm([d[0] / r[0], d[1] / r[1], d[2] / r[2]]);
    return { p, n, w: o.w, ext: [u, v, 0, o.part || 1], ao: o.ao ?? 1 };
  }, c, { wrap: true });
}

/** Stout conical claw or horn. */
export function claw(P, at, dir, L, r, o = {}) {
  const d = norm(dir); let h = norm(o.hook || [0, -1, 0]); h = add(h, d, -dot(h, d));
  h = len(h) < 1e-3 ? basis(d)[1] : norm(h);
  const curl = o.curl ?? 0.12, a = add(at, d, -(o.sink ?? r * 0.8)), b = add(add(at, d, L), h, L * curl), m = add(mix(a, b, 0.5), h, -L * curl * 0.8);
  const pw = o.pow ?? 0.8, fl = o.flat ?? 0.9;
  P.sweep(bez(a, m, b), (t) => { const R = r * Math.pow(Math.max(0, 1 - t), pw) * (1 + (o.bulge ?? 0.25) * Math.sin(t * Math.PI)); return [R, R * fl]; },
    { up: mul(h, -1), nu: o.nu || 10, nv: o.nv || 6, w: o.w, part: o.part || 1, ao: (t) => (o.ao ?? 0.72) + (1 - (o.ao ?? 0.72)) * smooth(0.1, 0.5, t) });
}

/** Weights along a chain of bones whose joints sit at parameters `J`. */
export function chainW(names, J, t, soft = 0.08) {
  for (let i = names.length - 1; i > 0; i--) {
    const j = J[i];
    if (t >= j + soft) return [[names[i], 1]];
    if (t > j - soft) { const k = smooth(j - soft, j + soft, t); return [[names[i], k], [names[i - 1], 1 - k]]; }
  }
  return [[names[0], 1]];
}

// ---------- shading ----------
const LIB = /* glsl */`
// Soft stone mottling.
float rNoise(vec2 p){ vec2 i = floor(p), u = fract(p); u = u * u * (3. - 2. * u);
  return mix(mix(fHash(i), fHash(i + vec2(1, 0)), u.x), mix(fHash(i + vec2(0, 1)), fHash(i + vec2(1, 1)), u.x), u.y); }
`;
/** Claw shading for part 1, reading palette slot i. */
export const clawGLSL = (i) => `col = mix(uPal2[${i}], uPal[${i}], smoothstep(.15, .65, vExt.y)); gSheen = 1.; gSpec = .15;`;

/** Narrow, fierce eye with a red iris. */
export function fierceEye(S, F, o) {
  const w = o.w || 0.04, h = o.h || 0.03;
  return eyes(S, F, {
    w, h, line: o.line ?? h * 0.13, lineLo: 0.6, color: 0xd8262c, color2: 0xff7a5a, color3: 0x6a0c18, anger: 0.45,
    closedW: w * 0.85, closedT: Math.max(0.004, h * 0.16), blushAt: false,
    shape: `float tri = cTri(e, vec2(-er.x, -er.y * .6), vec2(er.x * 1.05, -er.y * .45), vec2(er.x * ${f(o.peak ?? 0.3)}, er.y * 1.)) - er.y * .2;
      shape = fSmax(tri, cEll(e - vec2(er.x * .05, -er.y * .1), er * vec2(1.2, 1.15)), er.y * .3);`,
    fill: `ec = mix(uWhite, uWhite * vec3(.7, .72, .85), smoothstep(-er.y * .5, 0., ap) * step(0., e.y) * .5);
      vec2 ic = ip - vec2(-er.x * ${f(o.look ?? 0.22)}, -er.y * .12); vec2 ir = vec2(er.y * .62, er.y * .95);
      float id = cEll(ic, ir), gy = ic.y / ir.y;
      vec3 icol = mix(uIris2, uIris, smoothstep(-.8, -.1, gy)); icol = mix(icol, uIris3, smoothstep(.1, .8, gy));
      icol = mix(icol, uIris3 * .5, smoothstep(-er.y * .16, -er.y * .03, id));
      ec = mix(ec, icol, cFill(id));
      ec = mix(ec, uIris3 * .2, cFill(cEll(ic, ir * vec2(.38, .55) * uEye2.w)) * .9);
      vec2 gp = vec2(ic.x * side, ic.y);
      gl = cFill(length(gp - vec2(ir.x * .3, ir.y * .3)) - ir.x * .3);`,
    extra: `col = mix(col, ink, cFill(fStroke(e, vec2(-er.x * 1.2, -er.y * .6), vec2(er.x * ${f((o.peak ?? 0.3) - 0.05)}, er.y * 1.08 - angry * er.y * .35), ${f(h * 0.08)}, ${f(h * 0.17)})) * vis);`,
    ...o,
  });
}

// ---------- animation ----------
const ZERO = { hx: 0, hy: 0, hz: 0, lean: 0, twist: 0, side: 0, hp: 0, hyaw: 0, hr: 0, sq: 0, up: 0, fw: 0, bend: 0, fz: 0, angry: 0, mouth: 0, flap: 0, tLift: 0, wag: 0, ear: 0, aux: 0 };

/** Named aliases over spare kit channels. */
export function channels(map) {
  const pose = (o) => { const r = {}; for (const k in o) r[map[k] || k] = o[k]; return r; };
  const keys = (K) => K.map(([t, o, e]) => [t, pose(o), e]);
  return {
    ch: (o, k) => o[map[k]],
    stance: (o) => ({ ...ZERO, ...pose(o) }),
    clip: (dur, K, x) => clip(dur, keys(K), x),
    clips: (spec) => clipSet(Object.fromEntries(Object.entries(spec).map(([n, [d, K, x]]) => [n, [d, keys(K), x]]))),
  };
}

/** Springy lag driven by body motion. Returns [vertical, sideways]. */
export function jiggle(k = 110, c = 9) {
  const a = new Spring(k, c), b = new Spring(k, c); let py = null, px = 0; const out = [0, 0];
  return (o, dt, extra = 0) => {
    const y = o.y + o.hy - o.sq * 0.3 + o.hz * 0.5 + o.lean * 0.1 + extra, x = o.x + o.hx + o.twist * 0.15 + o.side * 0.2;
    if (py !== null && dt > 0) { a.v += clamp((y - py) / dt, -3, 3) * dt * 25; b.v += clamp((x - px) / dt, -3, 3) * dt * 25; }
    py = y; px = x;
    out[0] = clamp(a.step(0, dt), -0.6, 0.6); out[1] = clamp(b.step(0, dt), -0.6, 0.6);
    return out;
  };
}

/** Drives a tail chain. Positive lift raises the tail. */
export function tailDriver(ctx, names, o = {}) {
  const bones = names.map((n) => ctx.B[n]), n = bones.length; let ph = Math.random() * 6;
  const amp = o.amp ?? 1;
  return (c, lag, rest = 0, curl = 0) => {
    const { o: P, dt, mv } = c, live = 1 - clamp(P.down, 0, 1);
    ph += dt * ((o.rate ?? 2) + P.wag * 5 + mv * 4);
    bones.forEach((b, i) => {
      const k = (i + 1) / n, w = Math.sin(ph - i * 0.7) * ((o.sway ?? 0.05) + 0.13 * P.wag + 0.06 * mv) * (0.6 + k * 0.7) * live * amp;
      const lift = (clamp(P.tLift, -0.3, 1) * 0.5 * amp) / n + (lag[0] * 0.5) / n + Math.sin(ph * 0.5 - i) * 0.012;
      b.rotation.set(lift * live + (i === 0 ? rest : 0), w + (P.tCurl * 0.9 * amp) / n + curl / n + (lag[1] * 0.8) / n, 0);
    });
  };
}

/**
 * creature() with the shared extensions. Beyond sandshrew's make():
 *   fx(ctx) -> { update(ctx), flash(v), dispose() }   extra objects
 *   wrap(c, ctx)   adjusts the returned creature
 *   shinyAO       occlusion tint for the shiny palette
 */
export function beast(def) {
  let last = null;
  const mod = make({
    ...def, glslHead: LIB + (def.glslHead || ''),
    rig(ctx) {
      const drive = def.rig ? def.rig(ctx) : null, fx = def.fx ? def.fx(ctx) : null;
      if (ctx.shiny && def.shinyAO) ctx.u.uAO.value.set(def.shinyAO);
      ctx.fx = fx; last = ctx;
      return (c) => { drive?.(c); fx?.update?.(c); };
    },
  });
  return {
    ...mod,
    make(shiny) {
      const c = mod.make(shiny); if (!c) return c;
      const ctx = last; last = null;
      if (ctx.fx) {
        const fl = c.flash, dp = c.dispose;
        c.flash = (col, v) => { fl(col, v); ctx.fx.flash?.(v || 0); };
        c.dispose = () => { dp(); ctx.fx.dispose?.(); };
      }
      def.wrap?.(c, ctx);
      return c;
    },
  };
}
