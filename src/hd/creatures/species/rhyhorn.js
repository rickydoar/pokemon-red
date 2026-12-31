// Rhyhorn: a low, stubborn battering ram in stacked stone plates.
import { add, sub, mul, mix, norm, cross, len, clamp, lerp, smooth, TAU, field, rot, pivotAbout, Limb, stepCycle, bez,
  basis, track, skin, claw, clawGLSL, fierceEye, channels, jiggle, beast } from '../families/rhydon.js';

const TRUNK = [[[0, 0.34, -0.28], [0.28, 0.22, 0.25], 'hips'], [[0, 0.37, -0.12], [0.29, 0.24, 0.27], 'chest'], [[0, 0.37, 0.04], [0.27, 0.22, 0.2], 'chest']];
const NOSE = [0, 0.3, 0.56];
const TOP = [0, 0.64, 0.2];
const FLEG = [[0.2, 0.27, 0.08], [0.225, 0.165, 0.06], [0.23, 0.07, 0.1]];
const HLEG = [[0.2, 0.27, -0.32], [0.225, 0.165, -0.28], [0.23, 0.07, -0.33]];
// Shield frame: u runs from the nose up to the back of the shield, h leaves its face.
const SU = norm(sub(TOP, NOSE)), SN = norm(cross([1, 0, 0], SU)), SL = len(sub(TOP, NOSE));
const sh = (x, u, h = 0) => add(add(add(NOSE, [x, 0, 0]), SU, u * SL), SN, h);

const JAW0 = [0, 0.235, 0.27], JAW1 = [0, 0.2, 0.5];

// ---- head shell, lofted along the shield ----
const K = (keys) => (u) => track(keys, u);
const hW = K([[0, 0.035], [0.12, 0.07], [0.3, 0.115], [0.55, 0.165], [0.8, 0.2], [1, 0.215]]); // ridge half spacing
const hR = K([[0, 0.03], [0.15, 0.04], [0.5, 0.05], [0.85, 0.065], [1, 0.065]]); // ridge half width
const hT = K([[0, 0.0], [0.2, 0.03], [0.6, 0.05], [1, 0.065]]); // ridge height
const hC = K([[0, 0.08], [0.12, 0.13], [0.3, 0.21], [0.5, 0.285], [0.7, 0.335], [0.85, 0.325], [1, 0.26]]); // cheek half width
const hD = K([[0, 0.11], [0.12, 0.15], [0.3, 0.21], [0.5, 0.3], [0.7, 0.37], [1, 0.4]]); // depth under the shield
const hF = K([[0, 0], [0.3, 0.3], [0.6, 1], [0.8, 0.8], [1, 0.2]]); // cheek flare
// Half cross-section from the middle of the shield around to the throat.
function section(u) {
  const w = hW(u), r = hR(u), t = hT(u), c = Math.max(hC(u), w + r * 0.6), d = hD(u), fl = hF(u);
  const dish = -0.02 * smooth(0.2, 0.6, u);
  return [
    [0, dish],
    [Math.max(0.001, (w - r) * 0.55), dish * 0.8],
    [Math.max(0.002, w - r * 1.05), t * 0.15],
    [w - r * 0.55, t * 0.85],
    [w + r * 0.1, t],
    [w + r * 0.75, t * 0.6],
    [w + r * 0.95, -0.01],
    [w + r * 1.0 + (c - w - r) * 0.25, -0.04 - d * 0.06], // crease
    [lerp(w + r, c, 0.9), -d * 0.33],
    [c, -d * 0.52],
    [c * (0.93 + 0.07 * fl), -d * 0.72],
    [c * (0.8 - 0.18 * fl), -d * 0.85],
    [c * 0.5, -d * 0.98],
    [0, -d],
  ];
}
const NS = 14;
const catmull = (P, s) => {
  const n = P.length - 1, x = clamp(s, 0, 1) * n, i = Math.min(n - 1, Math.floor(x)), t = x - i;
  const g = (k) => (k < 0 ? [-P[1][0], P[1][1]] : k > n ? [-P[n - 1][0], P[n - 1][1]] : P[k]);
  const a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2);
  return [0, 1].map((m) => 0.5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * t * t + (3 * (b[m] - c[m]) + d[m] - a[m]) * t * t * t));
};
// v in 0..1 along the loft: nose cap, body, rear cap.
function headPt(v, s) {
  const capF = 0.08, capB = 0.86;
  const u = clamp((v - capF) / (capB - capF), 0, 1);
  let [x, h] = catmull(section(u), s), uu = u;
  const d = hD(u), mid = -d * 0.5;
  if (v < capF) { const k = 1 - v / capF, a = k * Math.PI / 2, sc = Math.cos(a); x *= sc; h = mid + (h - mid) * sc; uu = -0.1 * Math.sin(a); }
  // the brow corners reach further back than the middle of the shield
  const w = hW(u), corner = Math.exp(-(((x - w) / 0.07) ** 2)) * smooth(-0.15, 0.0, h);
  uu += 0.1 * corner * smooth(0.6, 1, u) - 0.04 * smooth(0.7, 1, u) * (1 - corner);
  if (v > capB) { const k = (v - capB) / (1 - capB), a = k * Math.PI / 2, sc = Math.cos(a); x *= sc; h = mid + (h - mid) * sc; uu += 0.1 * Math.sin(a); }
  // lean the underside forward so the jaw runs back level from the chin
  const p = sh(x, uu, h), k = clamp(-h / d, 0, 1.2);
  p[2] += -Math.min(h, 0) * 0.45 * (1 - 0.6 * smooth(0.2, 0.8, u));
  // level the palate
  const floorY = lerp(JAW1[1], JAW0[1], clamp((JAW1[2] - p[2]) / (JAW1[2] - JAW0[2]), 0, 1));
  const under = smooth(0.6, 1, k) * (1 - smooth(0.45, 0.75, u));
  p[1] = lerp(p[1], Math.max(p[1], floorY) * 0.3 + floorY * 0.7, under * 0.85);
  return { p, u: uu, h };
}
const vOf = (u) => 0.08 + u * 0.78;
function headN(v, s) { const e = 0.01, a = sub(headPt(v + e, s).p, headPt(v - e, s).p), b = sub(headPt(v, s + e).p, headPt(v, s - e).p); return norm(cross(b, a)); }

function build(S, def) {
  S.bone('hips', 'root', [0, 0.33, -0.25]);
  S.bone('chest', 'hips', [0, 0.35, -0.05]);
  S.bone('head', 'chest', [0, 0.4, 0.14]);
  S.bone('jaw', 'head', JAW0);

  // trunk
  S.with({ group: 'torso', color: 'hide' }, () => {
    for (const [c, r, bone] of TRUNK) S.ball(c, r, { bone, k: 0.08 });
  });
  S.torso = field(S);
  const T = S.torso;
  // Chunky armor. Each plate is a slab of inflated trunk cut to shape in its own shell,
  // so the seams between plates stay crisp.
  const plate = (bone, c, d, o) => S.both(() => S.shell({ res: 0.01, tris: Math.round((o.tris || 500) * 0.8) }, () => {
    S.with({ bone, group: 'armor' }, () => {
      const D = norm(d), at = T.out(c, D), [X, Y] = basis(D, o.up || [0, 1, 0]);
      const L = (x, y, z = 0) => add(add(add(at, X, x), Y, y), D, z);
      const th = o.th ?? 0.06, off = o.off || [0, 0, 0];
      for (const [tc, r] of TRUNK) S.ball(add(tc, off), r.map((v) => v + th), { k: 0.08 });
      // keep only the part of the hull near this side
      S.trim(() => S.ball(L(0, 0, -0.06), [o.r[0] * 1.25, o.r[1] * 1.25, 0.2], { dir: D, up: Y }), 0.03);
      for (const [a, k] of o.cuts) {
        const cx = Math.cos(a), cy = Math.sin(a);
        S.trim(() => S.plane(L(cx * o.r[0] * k, cy * o.r[1] * k), norm(add(add(mul(X, cx), Y, cy), D, 0.15))), 0.025);
      }
      for (const [x, y, aim, len, w] of o.spikes || []) {
        const b = L(x, y, 0.0), A = norm(aim), side = norm(cross(A, [0, 1, 0]));
        S.tube([b, add(b, A, len * 0.6), add(add(b, A, len), [0, len * 0.3, -len * 0.15])], [w, w * 0.66, 0.02], { k: 0.05, inner: 0.015, flat: 0.62, up: side });
      }
    });
  }));
  const hex = [[0.2, 0.95], [1.3, 0.9], [2.3, 1], [3.3, 0.95], [4.5, 0.9], [5.5, 1]];
  plate('chest', [0, 0.36, -0.1], [0.5, 1, 0], { up: [0, 0, 1], r: [0.13, 0.32], th: 0.07, tris: 450, cuts: [[0, 1], [3.14, 1.1], [1.4, 0.95], [4.9, 0.9]] });
  plate('chest', [0, 0.33, 0.04], [1, 0.15, 0.2], { r: [0.17, 0.2], th: 0.08, off: [0.02, 0, -0.02], tris: 700, cuts: hex, spikes: [[0.0, 0.05, [0.75, 0.6, -0.4], 0.2, 0.1], [0.06, -0.08, [0.9, 0.4, -0.6], 0.14, 0.075]] });
  plate('chest', [0, 0.35, -0.16], [1, 0.3, 0], { r: [0.14, 0.2], th: 0.06, off: [0.015, 0, -0.02], tris: 500, cuts: hex.map(([a, k]) => [a + 0.5, k]), spikes: [[0.04, 0.1, [0.6, 0.75, -0.5], 0.16, 0.08]] });
  plate('hips', [0, 0.32, -0.33], [1, 0.15, -0.35], { r: [0.17, 0.2], th: 0.08, off: [0.02, 0, -0.02], tris: 700, cuts: hex, spikes: [[0.0, 0.05, [0.7, 0.6, -0.6], 0.2, 0.1], [0.06, -0.08, [0.8, 0.4, -0.8], 0.14, 0.075]] });
  plate('hips', [0, 0.33, -0.3], [0.4, 0.3, -1], { r: [0.16, 0.2], th: 0.06, tris: 550, cuts: hex.map(([a, k]) => [a + 0.3, k]), spikes: [[0.0, 0.08, [0.4, 0.6, -0.9], 0.16, 0.08]] });
  S.limb([0, 0.37, 0.06], sh(0, 0.75, -0.24), 0.19, 0.14, { bone: 'chest', bone2: 'head', group: 'torso', color: 'hide', k: 0.05 });

  S.both(() => S.with({ group: 'leg', color: 'leg' }, () => {
    for (const [n, L, par] of [['f', FLEG, 'chest'], ['h', HLEG, 'hips']]) {
      S.bone(n + 'UpL', par, L[0]); S.bone(n + 'LoL', n + 'UpL', L[1]); S.bone(n + 'PawL', n + 'LoL', L[2]);
      S.limb(L[0], L[1], 0.12, 0.11, { bone: n + 'UpL', k: 0.04 });
      S.limb(L[1], L[2], 0.11, 0.1, { bone: n + 'LoL', k: 0.02 });
      S.ball(add(L[2], [0, -0.025, 0.02]), [0.11, 0.07, 0.12], { bone: n + 'PawL', k: 0.02 });
    }
  }));

  const ev = vOf(0.33), es = 8.1 / (NS - 1), at = headPt(ev, es).p;
  let en = headN(ev, es); if (en[0] < 0) en = mul(en, -1);
  const E = fierceEye(S, null, { at, n: norm(mix(en, norm([0.6, 0.15, 0.8]), 0.45)), w: 0.045, h: 0.032, tilt: 0.4, depth: 0.05, peak: 0.5 });
  S.mouth({ at: JAW1, none: true });
  def.glsl = GLSL + `if (vExt.w > 4.5 && vExt.w < 5.5) {\n${E}\n}`;
}

// Crest top height along its length (0 front .. 1 back).
const CREST = [[0, 0.5], [0.06, 0.62], [0.1, 0.7], [0.13, 0.85], [0.17, 0.9], [0.28, 0.91], [0.31, 0.89], [0.36, 0.81], [0.43, 0.78], [0.5, 0.81], [0.55, 0.9], [0.58, 0.95], [0.72, 0.95], [0.75, 0.92], [0.81, 0.77], [0.9, 0.68], [1, 0.5]];
const crestTop = (t) => { let i = 0; while (i < CREST.length - 2 && t > CREST[i + 1][0]) i++; const [a, ya] = CREST[i], [b, yb] = CREST[i + 1]; return lerp(ya, yb, (t - a) / (b - a)); };

function parts(P) {
  // head shell
  const NU = 46, NV = 24;
  skin(P, NU, NV, (a, v) => {
    const s = a <= 0.5 ? a * 2 : 2 - a * 2, H = headPt(v, s), p = a <= 0.5 ? H.p : [-H.p[0], H.p[1], H.p[2]];
    const k = s * (NS - 1);
    return { p, w: 'head', ext: [H.u, s, H.h, 5], ao: 1 - 0.25 * Math.exp(-(((k - 7) / 0.8) ** 2)) - 0.2 * smooth(10, 13, k) - 0.1 * (1 - smooth(0, 2.5, k)) * smooth(0.3, 0.8, H.u) };
  }, (p, a, v) => sh(0, clamp((v - 0.08) / 0.78, 0.05, 0.95), -hD(clamp((v - 0.08) / 0.78, 0, 1)) * 0.5), { wrap: true });
  // lower jaw
  const jd = norm(sub(JAW1, JAW0)), JL = len(sub(JAW1, JAW0)), ju = norm(cross(jd, [1, 0, 0]));
  const jr = (t) => lerp(0.125, 0.075, t), jw = (t) => jr(t) * (t > 0.7 ? Math.sqrt(Math.max(0, 1 - ((t - 0.7) / 0.3) ** 2)) : 1);
  skin(P, 20, 12, (a, t) => {
    const an = a * TAU, c = Math.cos(an), s = Math.sin(an), w = jw(t), k = w / jr(t);
    const hgt = (s > 0 ? 0.02 : 0.075) * Math.sqrt(k);
    const p = add(add(add(JAW0, jd, t * (JL + 0.05)), [1, 0, 0], c * w), ju, s * hgt + 0.02);
    return { p, w: 'jaw', ext: [c, t, s, 6], ao: 0.85 };
  }, (p, a, t) => add(add(JAW0, jd, t * (JL + 0.05)), ju, 0.005), { wrap: true });
  // throat
  skin(P, 12, 6, (a, t) => {
    const an = a * TAU, c = Math.cos(an), s = Math.sin(an), k = Math.sqrt(Math.max(0, 1 - t * t)), low = clamp(0.5 - s * 1.5, 0, 1);
    return { p: add(add(add(JAW0, jd, t * 0.16), [1, 0, 0], c * 0.1 * k), ju, (s * 0.02 + 0.01) * k), w: [['jaw', low + 0.001], ['head', 1.001 - low]], ext: [c, t, s, 7], ao: 0.6 };
  }, (p, a, t) => add(add(JAW0, jd, t * 0.16), ju, 0.005), { wrap: true });
  // horn
  const hb = sh(0, 0.1, -0.04);
  P.sweep(bez(hb, add(hb, [0, 0.09, 0.08]), add(hb, [0, 0.19, 0.08])), (t) => { const r = 0.075 * Math.pow(1 - t, 0.8) * (1 + 0.15 * Math.sin(t * 3)); return [r, r * 1.1]; },
    { up: [0, 0, 1], nu: 14, nv: 8, w: 'head', part: 4, ao: (t) => 0.8 + 0.2 * smooth(0.1, 0.4, t) });
  // dorsal crest
  const ts = []; for (let i = 0; i < CREST.length - 1; i++) { const n = Math.max(1, Math.round((CREST[i + 1][0] - CREST[i][0]) * 40)); for (let k = 0; k < n; k++) ts.push(lerp(CREST[i][0], CREST[i + 1][0], k / n)); } ts.push(1);
  const sec = [[-1, 0], [-1, 0.5], [-0.95, 0.9], [-0.8, 0.98], [-0.5, 1], [0.5, 1], [0.8, 0.98], [0.95, 0.9], [1, 0.5], [1, 0]];
  skin(P, sec.length - 1, ts.length - 1, (u, v, i, j) => {
    const t = ts[j], top = crestTop(t), base = 0.48, [sx, sy] = sec[i];
    const y = lerp(base, top, sy), w = lerp(0.075, 0.045, smooth(0.55, 0.9, y)) * (0.5 + 0.5 * Math.sin(Math.PI * clamp(t, 0.02, 0.98)) ** 0.4);
    return { p: [sx * w, y, lerp(0.2, -0.46, t)], w: 'chest', ext: [t, sy, (1 - sy) * (top - base) + 0.01, 3], ao: 0.7 + 0.3 * smooth(0.5, 0.68, y) };
  }, (p) => [0, 0.45, p[2]]);

  P.both(() => {
    claw(P, add(add(add(JAW0, jd, 0.15), [1, 0, 0], 0.1), ju, 0.035), [0.1, -1, 0.1], 0.06, 0.02, { w: 'head', curl: 0.05, hook: [0, 0, -1], nu: 8, nv: 4 });
    for (const [n, L] of [['f', FLEG], ['h', HLEG]]) for (const s of [-1, 1]) {
      const fd = norm([s * 0.42 + 0.1, 0, 1]);
      claw(P, add(add(L[2], [0, -0.035, 0.02]), fd, 0.105), add(fd, [0, -0.15, 0]), 0.075, 0.036, { w: n + 'PawL', curl: 0.12 });
    }
  });
}

const GLSL = /* glsl */`{
  vec3 stone = fPal(0, p.y);
  float n = rNoise(p.xy * 9. + p.z * 5.) * .6 + rNoise(p.zy * 23.) * .4;
  stone *= .97 + .05 * n;
  col = stone; gSheen = .3;
  float part = vExt.w;
  if (part > 6.5) {
    col = mix(stone * .8, uPal[6] * .5, smoothstep(.05, .3, uFace.x)); gIn = .7 * smoothstep(.05, .3, uFace.x);
  } else if (part > 5.5) {
    float k = fFill(max(abs(vExt.x) - .8, .2 - vExt.z) * .1) * smoothstep(.05, .3, uFace.x);
    col = mix(stone * .92, mix(uPal[6], uPal2[6], fFill((abs(vExt.x) - .5) * .1)), k); gIn = k * .7;
  } else if (part > 4.5) {
    float u = vExt.x, k = vExt.y * 13.;
    // crease under the ridge
    float on = smoothstep(-.02, .05, u) * (1. - smoothstep(.55, .8, u));
    col = mix(col, uPal[3], fLine((k - 7.) * .03, .003) * on * .85);
    // nostril
    col = mix(col, uLine, fFill(cEll(vec2((u - .04) * .5, (k - 7.3) * .03), vec2(.024, .011))));
    // ear hollow
    vec2 e = vec2((u - .95) * .5, (k - 5.5) * .03);
    col = mix(col, uPal[5], fFill(cTri(e, vec2(.03, -.02), vec2(.02, .03), vec2(-.035, .0)) - .005));
    col *= mix(1., .9, smoothstep(9.5, 12., k));
    float pal = fFill(max(max((11.6 - k) * .03, (u - .42) * .5), (.02 - u) * .5)) * smoothstep(.05, .3, uFace.x); col = mix(col, uPal[6] * .8, pal); gIn = pal * .7;
  } else if (part > 3.5) {
    col = mix(stone * .88, stone * 1.06, smoothstep(.2, .8, vExt.y));
  } else if (part > 2.5) {
    col = mix(stone * .85, stone * 1.04, smoothstep(0., .025, vExt.z));
  } else if (part > .5) {
    ${clawGLSL(4)}
  } else if (cLayer(vP0.y) > .5) {
    col = fPal(2, p.y);
    col = mix(col, uPal[3], fLine(p.y - .115, .003) * .6);
  } else if (cLayer(vP0.x) > .5) {
    col = fPal(1, p.y);
  }
}`;

// rear: lift the forequarters. free: release the legs.
const A = channels({ rear: 'aux', free: 'aux2' });
const crouch = { hy: -0.04, lean: 0.08, hp: 0.15, sq: 0.06 };
const roar = { rear: 0.6, hp: -0.35, sq: -0.04, mouth: 1.2, angry: 1, fy: 0.05 };
const wind = { hz: -0.06, hy: -0.04, hp: 0.3, sq: 0.07, angry: 1, fzR: -0.05 };
const ram = { hz: 0.1, z: 0.1, hy: -0.02, hp: 0.25, sq: -0.05, angry: 1, fz: 0.08, fy: 0.03, bz: -0.07 };
const toss = { hz: 0.08, z: 0.1, rear: 0.25, hp: -0.45, hr: 0.15, angry: 1, mouth: 1, fz: 0.08, bz: -0.05 };
const inhale = { hz: -0.05, rear: 0.3, hp: -0.3, sq: 0.05, angry: 0.8, mouth: 0.3, glow: 0.4 };
const exhale = { hz: 0.06, hy: -0.02, hp: -0.3, sq: -0.03, angry: 1, mouth: 1.3, glow: 0.5, shake: 0.5, fzL: 0.06, fzR: 0.03 };
const hit = { z: -0.07, hz: -0.04, rear: 0.3, hp: -0.3, hr: 0.15, sq: 0.08, hurt: 1, mouth: 0.8 };
const cheer = { y: 0.12, sq: -0.06, rear: 0.3, hp: -0.3, happy: 1, mouth: 1, fy: 0.04, by: 0.03 };
const land = { hy: -0.045, sq: 0.1, happy: 1, mouth: 0.6 };
const ko = { down: 1, blink: 1, mouth: 0, hp: 0.1, free: 1 };
const guard = { hy: -0.05, hz: -0.02, hp: 0.25, sq: 0.05, angry: 1, blink: 0.3, fx: 0.03 };

const anim = {
  plan: 'quad', fall: 'none', headAmp: 0.7, stride: 0, lift: 0, cadence: 10, waddle: 0.04, squash: 0.6, energy: 0.7, breath: 2.4,
  battle: A.stance({ hy: -0.02, hp: 0.1, fzL: 0.04, fzR: -0.03, angry: 0.6 }),
  windup: A.stance(wind), strike: A.stance({ ...ram, z: 0, fy: 0 }),
  ...A.clips({
    intro: [1.5, [[0, { ...crouch, sq: 0.12, blink: 1, z: -0.1 }], [0.15, { ...crouch, angry: 0.8 }, 'out'], [0.35, { ...roar, rear: 1, shake: 0.3 }, 'out'], [0.5, { ...roar, rear: 0.9 }],
      [0.62, { ...crouch, hy: -0.06, sq: 0.12, angry: 1, mouth: 0.8, shake: 1 }, 'in'], [0.82, { hy: -0.03, hp: -0.15, angry: 1, mouth: 1, shake: 0.4 }], [1, {}]]],
    attack: [0.85, [[0, {}], [0.3, wind, 'out'], [0.45, ram, 'snap'], [0.6, toss, 'out'], [0.78, { ...toss, z: 0.08, mouth: 0.5 }], [1, {}]]],
    shoot: [1.0, [[0, {}], [0.3, inhale, 'out'], [0.42, exhale, 'snap'], [0.8, { ...exhale, hz: 0.04, shake: 0.3 }], [1, {}]]],
    charge: [1.1, [[0, {}], [0.25, { ...crouch, hp: 0.3, angry: 1, glow: 0.4, shake: 0.4 }, 'out'], [0.82, { ...crouch, hy: -0.05, hp: 0.3, angry: 1, mouth: 0.5, glow: 1, shake: 1 }], [1, {}]]],
    hit: [0.6, [[0, { ...hit, sq: 0.12 }], [0.2, hit, 'out'], [0.55, { hz: -0.02, hp: 0.15, angry: 0.8, blink: 0.3 }], [1, {}]]],
    faint: [1.3, [[0, hit], [0.22, { ...hit, hurt: 0.7, blink: 0.5 }, 'out'], [0.45, { hy: -0.06, hp: 0.3, blink: 0.8, roll: 0.08 }], [0.75, ko, 'in'], [0.85, { ...ko, y: 0.03 }, 'out'], [1, ko]]],
    guard: [1.0, [[0, {}], [0.2, { ...guard, glow: 0.4 }, 'back'], [0.78, guard], [1, {}]]],
    happy: [1.5, [[0, {}], [0.12, land, 'out'], [0.3, cheer, 'out'], [0.46, land, 'in'], [0.64, { ...cheer, hr: 0.2 }, 'out'], [0.8, land, 'in'], [1, {}]]],
    // paws the ground
    taunt: [1.5, [[0, {}], [0.15, { ...wind, fzR: 0.08, fyR: 0.07 }, 'out'], [0.3, { ...wind, fzR: -0.08 }, 'in'], [0.45, { ...wind, fzR: 0.08, fyR: 0.07 }, 'out'], [0.6, { ...wind, fzR: -0.08 }, 'in'],
      [0.75, { hp: -0.3, mouth: 1.1, angry: 1, shake: 0.4 }, 'out'], [1, {}]]],
  }),
  fidgets: [
    A.clip(2.8, [[0, {}], [0.2, { hyaw: 0.5 }], [0.42, { hyaw: 0.5, hp: 0.1 }], [0.62, { hyaw: -0.5 }], [0.82, { hyaw: -0.45 }], [1, {}]]),
    // sniffs the ground
    A.clip(2.6, [[0, {}], [0.25, { hp: 0.4, hy: -0.02 }], [0.4, { hp: 0.33, hy: -0.02, hyaw: 0.15 }], [0.55, { hp: 0.42, hy: -0.02, hyaw: -0.1 }], [0.75, { hp: 0.35, hy: -0.02 }], [1, {}]]),
    // shakes itself
    A.clip(1.4, [[0, {}], [0.2, { hr: 0.25, side: 0.1, blink: 1 }], [0.38, { hr: -0.25, side: -0.1, blink: 1 }], [0.56, { hr: 0.2, side: 0.08, blink: 1 }], [0.74, { hr: -0.1 }], [1, {}]]),
  ],
};

function rig(ctx) {
  const { B } = ctx, lag = jiggle(120, 10);
  const legs = ['L', 'R'].map((s) => ({ f: new Limb(ctx, 'fUp' + s, 'fLo' + s, 'fPaw' + s, [0.1, 0, -1]), h: new Limb(ctx, 'hUp' + s, 'hLo' + s, 'hPaw' + s, [0.1, 0, 1]) }));
  return (c) => {
    const { o, dt, mv, gait } = c, dn = clamp(o.down, 0, 1), free = clamp(A.ch(o, 'free'), 0, 1), rear = clamp(A.ch(o, 'rear'), 0, 1.2);
    const J = lag(o, dt, rear * 0.1);
    const h = B.hips, r = h.userData.rest;
    h.position.y = Math.max(h.position.y, r.y - 0.06) + Math.abs(Math.sin(gait)) * 0.012 * mv;
    const lz = clamp(h.position.z - r.z, -0.06, 0.07); c.pivot.position.z += (h.position.z - r.z - lz) * 1.5; h.position.z = r.z + lz;
    h.rotation.x -= rear * 0.4; h.position.y += rear * 0.03;
    B.head.rotation.x = Math.min(B.head.rotation.x, 0.2) + rear * 0.25 + J[0] * 0.15;
    B.jaw.rotation.x = clamp(o.mouth, 0, 1.3) * 0.34;
    B.head.rotation.y = clamp(B.head.rotation.y, -0.45, 0.45);
    ['L', 'R'].forEach((s, i) => {
      const sg = i ? -1 : 1, L = legs[i];
      const [fs, fl] = stepCycle(gait + i * Math.PI), [hs, hl] = stepCycle(gait + (i + 1) * Math.PI);
      rot(L.f.up, sg, -0.3 * free, 0, 0.15 * free); rot(L.f.end, sg, 0.4 * free, 0, 0);
      rot(L.h.up, sg, 0.3 * free, 0, 0.15 * free); rot(L.h.end, sg, 0.4 * free, 0, 0);
      const fy = Math.max(0, o['fy' + s]);
      L.f.place(o.fx, fy + fl * 0.05 * mv + rear * 0.14, o['fz' + s] + fs * 0.08 * mv + rear * 0.02, fl * 0.3 * mv + fy * 4 + rear * 0.6, 0, 0, free);
      L.h.place(o.fx, o.by + hl * 0.05 * mv, o.bz + hs * 0.08 * mv, hl * 0.3 * mv + o.by * 4, 0, 0, free);
    });
    if (dn > 0) { pivotAbout(c, [0, 0.38, -0.1], 0, 0, dn * 1.35); c.pivot.position.x += dn * 0.2; }
  };
}

export default beast({
  id: 'rhyhorn', size: 1.6, height: 0.92, radius: 0.55, center: 0.42,
  res: 0.009, tris: 3200, floor: 0, blend: 0.04, skinSoft: 0.03,
  base: { c: 0xa6acb6, c2: 0x8c929e, lo: 0.1, hi: 0.9 },
  colors: {
    hide: { c: 0x747a88, c2: 0x626876, lo: 0.1, hi: 0.7 },
    leg: { c: 0x8a909c, c2: 0x7a808c, lo: 0, hi: 0.3 },
    seam: 0x4a5064,
    claw: { c: 0xfffcf4, c2: 0xc8ccd4 },
    hollow: 0x2e303c,
    maw: { c: 0xa83a44, c2: 0xe88080 },
  },
  shiny: { base: { c: 0xe0a47c, c2: 0xc88a64 }, hide: { c: 0xa87050, c2: 0x945e44 }, leg: { c: 0xc08460, c2: 0xac7454 }, seam: 0x7a4428, hollow: 0x4a2414 },
  line: 0x262a38, lineCol: [0x3a4054, 0x6a3a20], ao: 0x8c8ea4, shinyAO: 0xd0a090, glow: 0xffc070,
  shade: { rim: 0.45, soft: 0.18, ramp: -0.06, shade: 0xf0f0ff },
  mouthAt: [0, 0.2, 0.6], mouthBone: 'head',
  build, parts, anim, rig,
});
