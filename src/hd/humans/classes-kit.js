import { K, clamp, lerp, ss, gauss, TAU, spow, add, norm, mix3, prof, col, tint, spline, rrect, rotX, rotY, rotZ } from './geo.js';
import { B, BONES, D, MIR } from './rig.js';
import { shell, torsoW, armW, legW } from './body.js';
import { hemW, buildCollar } from './gear.js';
import { bow, flower } from './hats.js';
import { GRIPS, STANCES } from './clips.js';
import { PAINT, PAT } from './classes-paint.js';
import { buildClassHead, mark, feather } from './classes-head.js';

// Garments, carried gear, props and idle stances for the trainer classes in cast-classes.js.
const PI = Math.PI;
const tw = (u, v, q) => { q.w = torsoW(q.p[1]); };
const radial = (t, p) => norm([p[0] * 0.6, (p[1] - 1.05) * 1.2, p[2]]);
const ARM = prof([[0.70, 0.021, 0.025], [0.74, 0.023, 0.027], [0.80, 0.029, 0.032], [0.86, 0.034, 0.036], [0.915, 0.032, 0.033], [0.97, 0.035, 0.037], [1.04, 0.038, 0.040], [1.10, 0.042, 0.045], [1.135, 0.040, 0.044]]);
const LEG = prof([[0.08, 0.030, 0.034, -0.004], [0.14, 0.031, 0.035, -0.006], [0.22, 0.038, 0.042, -0.010], [0.31, 0.047, 0.052, -0.012], [0.38, 0.044, 0.047, -0.004], [0.425, 0.045, 0.048, 0.004], [0.50, 0.052, 0.056, 0.004], [0.60, 0.062, 0.068, 0.002], [0.70, 0.068, 0.076, 0.0], [0.78, 0.066, 0.078, 0.0]]);

// ---------- repainting parts the base builders made ----------
function each(b, fn) { for (let i = 0; i < b.n; i++) fn(i, b.S[i * 4 + 2], b.E[i * 4 + 1]); }
function paint(b, i, pat, c2, u, v, f = 0, g = 0) {
  b.S[i * 4] = u; b.S[i * 4 + 1] = v; b.S[i * 4 + 2] = PAINT;
  b.E[i * 4 + 1] = pat; b.E[i * 4 + 2] = f; b.E[i * 4 + 3] = g;
  if (c2 != null) b.C2.set(col(c2), i * 3);
}
// Marker ids handed to the base builders, replaced here.
export const TAG = { top: 90, legs: 91, arms: 92, skirt: 93, coat: 94 };

function repaint(b, L) {
  const O = L.outfit, X = L.x;
  const isPrint = (p) => p >= 20;
  each(b, (i, k, e) => {
    const u = b.S[i * 4], v = b.S[i * 4 + 1];
    if (k === K.face && X.face) { b.E[i * 4 + 1] = X.face[0]; b.C2.set(col(X.face[1]), i * 3); }
    else if (k === K.torso && e === TAG.top) { const [p, c2, g = 0] = X.top; paint(b, i, p, c2, isPrint(p) ? u * 0.13 : u, v, b.E[i * 4 + 2], g); }
    else if (k === K.garb && e === TAG.coat) { const [p, c2] = X.coat; paint(b, i, p, c2, isPrint(p) ? u * 0.13 : u, v, b.E[i * 4 + 2], b.E[i * 4 + 3]); }
    else if (k === K.limb && (e === TAG.legs || e === TAG.legs + 10)) { const [p, c2] = X.legs; paint(b, i, p, c2, u * (e > TAG.legs ? 0.12 : 0.06), v, b.E[i * 4 + 2]); }
    else if (k === K.limb && e === TAG.arms) { const [p, c2] = X.arms; paint(b, i, p, c2, u * 0.045, v, b.E[i * 4 + 2]); }
    else if (k === K.stripe && e === TAG.skirt) { const [p, c2] = X.skirt, len = 0.92 - (O.skirtHem ?? 0.58); paint(b, i, p, c2, u * (0.15 + 0.08 * v), -v * len, -len); }
  });
  if (O.skirt && (O.skirtHem ?? 0.58) < 0.35) {
    // Legs that push through a long skirt while walking take its colour.
    const c = tint(O.skirt, 0.8);
    each(b, (i, k) => { if (k === K.skin && [B.hips, B.thighL, B.thighR, B.shinL, B.shinR].includes(b.I[i * 4]) && b.P[i * 3 + 1] > O.skirtHem + 0.06) b.C.set(c, i * 3); });
  }
  if (X.barefoot) {
    const sk = col(L.skin);
    each(b, (i, k) => {
      if (k !== K.shoe && k !== K.sole) return;
      b.C.set(sk, i * 3); b.C2.set(sk, i * 3); b.S[i * 4 + 2] = K.skin; b.E[i * 4 + 1] = 0;
      b.P[i * 3 + 1] *= 0.8; b.P[i * 3 + 2] *= 0.95;
      if (k === K.sole) { const cx = Math.sign(b.P[i * 3]) * D.legX; b.P[i * 3] = cx + (b.P[i * 3] - cx) * 0.9; b.P[i * 3 + 2] = 0.05 + (b.P[i * 3 + 2] - 0.05) * 0.95; }
    });
  }
}

// ---------- garments ----------
// A tube around each limb.
function tube(b, cx, y0, y1, rad, wfn, o = {}) {
  const nv = o.nv ?? 6, nu = o.nu ?? b.seg(14, 10), rows = [[y1, 1]];
  for (let j = 1; j <= nv; j++) rows.push([lerp(y1, y0, j / nv), 1]);
  if (o.lip !== false) rows.push([y0 + 0.004, 0.82], [y0 + 0.03, 0.75]);
  b.grid(nu, rows.length - 1, (u, v, q, i, j) => {
    const [y, k] = rows[j], th = u * TAU + PI, t = clamp((y1 - y) / (y1 - y0)), r = rad(y, t, th);
    q.p = [cx + (r[3] || 0) + r[0] * k * Math.sin(th), y + (r[4] || 0), (r[2] || 0) + r[1] * k * Math.cos(th)];
    q.u = (th - TAU) * 0.06; q.v = y; q.w = wfn(y, q.p);
    if (k < 1) { q.c = tint(o.c, 0.55); q.ao = 0.6; }
  }, { wrap: true, mirror: MIR, in: (p) => [cx, clamp(p[1], y0 + 0.01, y1 - 0.01), 0], ...o });
}
const surf = (o, c, c2) => (o.print ? { c, c2: c2 ?? c, k: PAINT, e: o.print } : { c, c2: c2 ?? c, k: o.k ?? K.cloth, e: o.e ?? 0 });

// Flared cloth hanging from the waist over trousers, such as the skirt of a gi.
function drape(b, body, o) {
  const top = o.top ?? 0.9, bot = o.bot ?? 0.72, flare = o.flare ?? 0.035;
  const [rx0, zf0, zb0] = body.dims(top), len = top - bot, nv = 6;
  const P = (u, t, inset) => {
    const th = u * TAU, cs = Math.cos(th);
    const g = 0.012 + 0.022 * ss(0, 0.35, t) + flare * Math.pow(t, 0.9) + 0.006 * Math.sin(th * 10) * t - inset;
    const jag = o.jag ? o.jag * Math.abs(((u * o.jags) % 1) * 2 - 1) * t : 0;
    return [(rx0 + g) * spow(Math.sin(th), 0.9), lerp(top, bot, t) + jag, ((cs > 0 ? zf0 : zb0) + g + 0.02 * t) * spow(cs, 0.9)];
  };
  const W = (p) => {
    const f = ss(top - 0.06, top - 0.25, p[1]) * ss(-0.08, 0.06, p[2]) * 0.8;
    return [...hemW(p, top - 0.04, len).map(([i, x]) => [i, x * (1 - f)]).sort((a, c) => c[1] - a[1]).slice(0, 3), [p[0] > 0 ? B.thighL : B.thighR, f]];
  };
  b.grid(o.nu ?? 32, nv + 2, (u, v, q, i, j) => {
    const t = j <= nv ? j / nv : 1 - (j - nv) * 0.15;
    q.p = P(u, t, j > nv ? 0.01 : 0); q.w = W(q.p);
    if (o.print) { q.u = u * 1.1; q.v = q.p[1]; } else { q.u = u * TAU; q.v = t; }
    if (j > nv) { q.c = tint(o.c, 0.55); q.c2 = q.c; q.ao = 0.6; }
  }, { ...surf(o, o.c, o.c2), wrap: true, in: (p) => [0, p[1], 0], line: 0.8 });
}

// Two-sided cloth: outer face, lining and a rim joining them.
function cloth(b, nu, nv, P, W, S, inner, inside) {
  b.grid(nu, nv, (u, v, q) => { q.p = P(u, v, 0); q.w = W(q.p); }, { ...S, in: inside });
  b.grid(Math.ceil(nu / 2), Math.ceil(nv / 2), (u, v, q) => { q.p = P(u, v, 1); q.w = W(q.p); }, { c: inner, in: inside, flip: true, line: 0 });
  b.grid(nu, 1, (u, v, q) => { q.p = P(u, 1, v); q.w = W(q.p); }, { c: S.c, in: (p) => { const c = inside(p); return [c[0], p[1] + 0.2, c[2]]; }, line: 0.5 });
}

function cape(b, body, o) {
  const bot = o.bot, [rx, , zb] = body.dims(1.1), wide = o.wide;
  const P = (u, t, inset) => {
    const s = u * 2 - 1, a = s * 1.3, sa = Math.sin(a), ca = Math.cos(a);
    const neck = body.at(1.18, PI + s * 1.7, 0.02);
    const sh = [sa * (rx + 0.03), 1.14, -ca * (zb + 0.04) - 0.03];
    const fold = 0.022 * Math.sin(u * PI * 8) * t;
    const end = [sa * (wide + fold), bot + 0.07 * s * s + 0.012 * Math.cos(u * PI * 8), -ca * (zb + 0.12 + fold) - 0.07];
    let p;
    if (t < 0.12) p = mix3(neck, sh, ss(0, 0.12, t));
    else { const k = (t - 0.12) / 0.88, e = Math.pow(k, 0.85); p = [lerp(sh[0], end[0], e), lerp(sh[1], end[1], k), lerp(sh[2], end[2], Math.sqrt(k))]; }
    return [p[0] - sa * 0.01 * inset, p[1], p[2] + ca * 0.01 * inset];
  };
  const W = (p) => {
    const f = ss(1.0, bot, p[1]) * 0.8;
    return [...torsoW(Math.max(p[1], 0.95)).map(([i, w]) => [i, w * (1 - f)]), [B.hemB, f]];
  };
  cloth(b, 24, 10, P, W, { c: o.c }, o.inner, (p) => [0, p[1], 0.05]);
  if (o.clasp) {
    for (const s of [1, -1]) b.blob(body.at(1.15, s * 0.75, 0.03), [0.018, 0.018, 0.01], { c: o.clasp, k: K.metal, w: B.chest, nu: 8, nv: 6 });
    b.sweep((t) => { const s = t * 2 - 1; return body.at(1.15 - 0.03 * (1 - s * s), s * 0.75, 0.03); }, () => [0.005, 0.005], { nu: 4, nv: 8, c: o.clasp, k: K.metal, w: B.chest, line: 0.3 });
  }
}

// Shawl or capelet draped over the shoulders.
function shawl(b, body, o) {
  const drop = o.drop, [rx, zf, zb] = body.dims(1.08), reach = Math.max(rx + 0.04, body.ax + 0.062 * body.bulk);
  const P = (u, t, inset) => {
    const a0 = 0.2 * (0.3 + 1.2 * t), th = lerp(a0, TAU - a0, u), a = Math.min(th, TAU - th), cs = Math.cos(th), sn = Math.sin(th);
    const n = body.at(1.19, th, 0.014);
    const d = drop * (1 + (o.point ?? 0.5) * ss(1.8, PI, a) + 0.25 * ss(1.2, 0.2, a));
    const r = Math.sin(Math.min(1, t * 1.25) * PI * 0.5) * 0.94 + 0.06 * t, g = 0.01 * inset - 0.004 * Math.sin(th * 12) * t;
    const ex = reach - g, ez = (cs > 0 ? zf : zb) + 0.035 - g;
    return [lerp(n[0], ex * spow(sn, 0.85), r), 1.205 - d * Math.pow(t, 1.5) - 0.006 * inset, lerp(n[2], ez * spow(cs, 0.85), r)];
  };
  const W = (p) => { const f = ss(0.1, 0.2, Math.abs(p[0])) * 0.35; return [[B.chest, 1 - f], [p[0] > 0 ? B.armL : B.armR, f]]; };
  cloth(b, 36, 7, P, W, surf(o, o.c, o.c2), tint(o.c, 0.6), (p) => [0, Math.min(p[1], 1.1) - 0.05, 0]);
  if (o.pin) b.blob(add(P(0, 0.5, 0), [-0.015, 0, 0.012]), [0.018, 0.018, 0.01], { c: o.pin, k: K.metal, w: B.chest, nu: 8, nv: 6 });
}

function beads(b, path, n, r, c, o = {}) {
  for (let i = 0; i < n; i++) {
    b.blob(path(i / (n - 1)), [r, r, r], { c, k: o.k ?? K.gloss, w: o.w ?? torsoW(path(i / (n - 1))[1]), nu: 6, nv: 4, line: 0.4 });
  }
}

function pokeball(b, p, r, w, c = 0xe03030, rot = rotY(PI)) {
  const k = 0.026 / r;
  b.blob(p, [r, r, r], { c, c2: 0xf4f4f4, k: K.decal, e: 1, w, nu: 12, nv: 8, rot, line: 0.7, fn: (u, v, q, l) => { q.u = l[0] * k; q.v = l[1] * k; q.g = l[2] * k; } });
}

export function dressClass(b, body, L) {
  const O = L.outfit, X = L.x, k = body.bulk, ax = body.ax, lx = D.legX;
  repaint(b, L);
  buildClassHead(b, L);
  const outer = O.coat ? 0.02 : O.vest ? (O.vestPuff ?? 0.016) + 0.012 : 0.01;
  const thAt = (y, x, off) => { const [rx] = body.dims(y); return Math.asin(Math.pow(clamp(Math.abs(x) / (rx + off), 0, 0.97), 1 / 0.86)) * Math.sign(x || 1); };
  const front = (y, x, off = outer) => body.at(y, thAt(y, x, off), off);
  const rear = (y, x, off = outer) => body.at(y, PI - thAt(y, x, off), off);
  const topY = 1.172 + (k - 1) * 0.03;
  const mus = L.muscle ?? 0;
  const armR = (y, e = 0) => { const r = ARM(y), m = mus * (0.008 * gauss(y - 1.01, 0.05) + 0.006 * gauss(y - 0.86, 0.04) + 0.006 * gauss(y - 1.11, 0.04)); return [r[0] * k + e + m, r[1] * k + e + m, 0, 0]; };
  const legR = (y, e = 0) => { const r = LEG(y); return [r[0] * k + e, r[1] * k + e, r[2], (k - 1) * 0.03]; };
  const across = (c, w, s) => { const off = outer + 0.008, hx = body.dims(0.86)[0] + off; b.sweep(spline([[-s * hx, 0.86, 0.02], front(0.95, -s * 0.06, off), front(1.06, s * 0.03, off), front(1.15, s * 0.09, off), [s * 0.1, topY + off, 0], rear(1.12, s * 0.07, off), rear(1.0, -s * 0.03, off), [-s * hx, 0.86, -0.03]]), () => [w, 0.005], { nu: 6, nv: 28, shape: rrect(0.5), up: radial, c, fn: tw, line: 0.5 }); };

  // ---- torso ----
  if (X.drape) drape(b, body, X.drape);
  if (X.tails) for (const s of [1, -1]) b.sweep((t) => [s * (0.07 + 0.06 * t), lerp(0.86, 0.46, t), -(body.dims(0.84)[2] + 0.015 + 0.09 * t)], (t) => [0.075 * (t > 0.7 ? ((1 - t) / 0.3) * 0.8 + 0.2 : 1) * (t === 1 ? 0.2 : 1), 0.01], { nu: 8, nv: 8, up: [0, 0, -1], c: X.tails, fn: (u, v, q) => { q.w = [[B.hips, 1 - v * 0.8], [B.hemB, v * 0.8]]; } });
  if (X.cape) cape(b, body, X.cape);
  if (X.shawl) shawl(b, body, X.shawl);
  if (X.obi) {
    const { c, c2, y0 = 0.88, y1 = 0.99, knot } = X.obi;
    shell(b, body, y0, y1, (y) => 0.03 + 0.006 * ss(0.95, 0.88, y), { c, lipT: true, nv: 4, lip: 0.02 });
    if (c2) shell(b, body, (y0 + y1) / 2 - 0.008, (y0 + y1) / 2 + 0.008, 0.037, { c: c2, lipT: true, nv: 1, line: 0.3 });
    if (knot) bow(b, rear((y0 + y1) / 2, 0.0001, 0.06), 0.11, knot, { w: B.spine, rot: rotY(PI), tails: 1.3 });
  }
  if (X.knot) {
    // tied cloth belt with hanging ends
    const { c, y = 0.9, len = 0.2, w = 0.022, x = 0.02 } = X.knot, off = 0.03;
    shell(b, body, y - w, y + w, off, { c, lipT: true, nv: 2, lip: 0.02 });
    const p = front(y, x, off + 0.012);
    b.blob(p, [0.03, 0.028, 0.02], { c: tint(c, 0.9), w: B.hips, nu: 8, nv: 6 });
    for (const s of [1, -1]) b.sweep((t) => add(p, [s * (0.01 + 0.05 * t), -len * t * (s > 0 ? 1 : 0.85), 0.01 + 0.05 * t]), () => [w * 0.9, 0.006], { nu: 6, nv: 6, shape: rrect(0.5), up: [0, 0, 1], c, fn: (u, v, q) => { q.w = [[B.hips, 1 - v * 0.7], [B.hemF, v * 0.7]]; } });
  }
  if (X.neckerchief) {
    const c = X.neckerchief, p = front(1.09, 0, outer + 0.012);
    b.blob(p, [0.022, 0.02, 0.016], { c, w: B.chest, nu: 8, nv: 6 });
    for (const s of [1, -1]) {
      b.sweep(spline([front(1.18, s * 0.06, outer + 0.01), front(1.13, s * 0.03, outer + 0.012), p]), () => [0.014, 0.006], { nu: 6, nv: 6, up: [0, 0, 1], c, w: B.chest, line: 0.5 });
      b.sweep((t) => front(lerp(1.09, 1.0, t), s * (0.005 + 0.04 * t), outer + 0.014), (t) => [0.012 + 0.014 * Math.sin(t * 2.6), 0.005], { nu: 6, nv: 6, up: [0, 0, 1], c, w: B.chest, line: 0.5 });
    }
  }
  if (X.cravat) {
    const p = front(1.16, 0, 0.02);
    b.blob(p, [0.02, 0.018, 0.014], { c: X.cravat, w: B.chest, nu: 8, nv: 6 });
    b.sweep((t) => front(lerp(1.16, 1.07, t), 0, 0.02), (t) => [0.012 + 0.022 * Math.sin(t * 2.8), 0.008], { nu: 8, nv: 6, up: [0, 0, 1], c: X.cravat, w: B.chest });
    b.blob(front(1.125, 0, 0.03), [0.007, 0.007, 0.005], { c: 0xf0c040, k: K.metal, w: B.chest, nu: 6, nv: 4 });
  }
  if (X.highCollar) buildCollar(b, body, X.highCollar, { h: X.collarH ?? 0.042, open: 0.6, flare: 0.014, y: 1.178 });
  if (X.ruff) {
    // pointed jester collar
    const n = 10;
    b.grid(n * 4, 4, (u, v, q, i) => {
      const th = u * TAU, tip = 1 - Math.abs(((i % 4) / 4) * 2 - 1), base = body.at(1.185, th, 0.012);
      const [rx, zf, zb] = body.dims(1.1), cs = Math.cos(th), R = 0.75 + 0.35 * tip;
      const e = [(rx + 0.07) * R * Math.sin(th), 1.13 - 0.07 * tip - 0.01, ((cs > 0 ? zf : zb) + 0.05) * (0.85 + 0.3 * tip) * cs];
      q.p = mix3(base, e, v); q.p[1] += 0.03 * Math.sin(v * PI);
    }, { c: X.ruff, w: B.chest, wrap: true, in: (p) => [0, p[1] - 0.1, 0] });
  }
  if (X.pads) {
    const { c, c2, r = 0.07, one } = X.pads;
    for (const s of one ? [one] : [1, -1]) {
      const w = [[B.chest, 0.3], [s > 0 ? B.clavL : B.clavR, 0.2], [s > 0 ? B.armL : B.armR, 0.5]], p = [s * (ax + 0.005), 1.135, 0];
      const R = rotZ(-s * 0.45);
      b.blob(p, [r * k, r * 0.75, r * 1.05 * k], { c, k: X.pads.k ?? K.leather, w, nu: 12, nv: 8, rot: R, warp: (l) => [l[0], Math.max(l[1], -r * 0.2), l[2]] });
      if (c2) b.blob(add(p, R([0, -r * 0.15, 0])), [r * 1.04 * k, r * 0.16, r * 1.09 * k], { c: c2, k: K.metal, w, nu: 12, nv: 4, rot: R, line: 0.4 });
    }
  }
  if (X.fringeEpaulet) for (let i = 0; i < 6; i++) {
    const a = lerp(-1.3, 1.3, i / 5), p = [ax - 0.01 + Math.cos(a) * 0.04, topY - 0.005, Math.sin(a) * 0.045];
    b.sweep((t) => add(p, [0.012 * t, -0.05 * t, 0]), () => [0.008, 0.008], { nu: 4, nv: 1, c: X.fringeEpaulet, w: [[B.chest, 0.4], [B.armL, 0.6]], mirror: MIR, line: 0.3 });
  }
  if (X.beads) {
    const { c, n, r, low, k: kind } = X.beads;
    beads(b, (t) => { const s = t * 2 - 1; return front(low + (1.18 - low) * Math.pow(Math.abs(s), 1.6), s * 0.07 + 0.0001, outer + r); }, n, r, c, { k: kind });
  }
  if (X.fangs) for (let i = 0; i < 7; i++) {
    const s = (i / 6) * 2 - 1, p = front(1.07 + 0.1 * Math.pow(Math.abs(s), 1.5), s * 0.065 + 0.0001, outer + 0.008);
    b.sweep((t) => add(p, [0, -0.04 * t * (1 - 0.4 * Math.abs(s)), 0.006 * t]), (t) => [0.01 * (1 - t) + 0.001, 0.008 * (1 - t) + 0.001], { nu: 5, nv: 3, c: X.fangs, w: B.chest, line: 0.4 });
    if (!i) b.sweep((t) => { const q = t * 2 - 1; return front(1.07 + 0.1 * Math.pow(Math.abs(q), 1.5), q * 0.065 + 0.0001, outer + 0.006); }, () => [0.004, 0.004], { nu: 4, nv: 10, c: 0x4a3020, w: B.chest, line: 0 });
  }
  if (X.chest) { const [kind, c1, c2, x = 0.075, y = 1.09, r = 0.024] = X.chest; mark(b, front(y, x, outer + 0.004), r, kind, c1, c2, { w: B.chest, yaw: x * 4, d: 0.006 }); }
  if (X.corsage) flower(b, front(1.11, 0.08, outer + 0.008), 0.028, X.corsage, [0.3, 0.1, 1], B.chest);
  if (X.chain) b.sweep((t) => body.at(0.86 - 0.07 * Math.sin(t * PI), lerp(0.3, 1.5, t), outer + 0.02), () => [0.006, 0.006], { nu: 5, nv: 10, c: X.chain, k: K.metal, w: B.hips, line: 0.4 });
  if (X.fob) b.sweep((t) => front(0.97 - 0.035 * Math.sin(t * PI), lerp(0.01, 0.09, t), outer + 0.002), () => [0.004, 0.004], { nu: 4, nv: 8, c: X.fob, k: K.metal, fn: tw, line: 0.3 });

  // ---- limbs ----
  if (X.sleeves) {
    // wide hanging sleeves
    const { c, c2, end = 0.76, wide = 0.05, hang = 0.05, print } = X.sleeves;
    tube(b, ax, end, 1.12, (y, t, th) => { const r = armR(y, 0.014 + wide * Math.pow(t, 1.3)); const bk = Math.max(0, -Math.cos(th)); return [r[0] * (1 - 0.15 * t), r[1] + hang * 0.5 * t, -hang * 0.5 * t, -0.015 * ss(0.2, 0, t), -hang * 0.6 * t * t * bk]; },
      (y, p) => armW(Math.max(y, 0.75), p), { ...surf({ print }, c, c2), nv: 8, f: end });
    if (c2 && !print) tube(b, ax, end - 0.002, end + 0.03, (y, t, th) => { const T = (1.12 - y) / (1.12 - end), r = armR(y, 0.018 + wide * Math.pow(T, 1.3)); const bk = Math.max(0, -Math.cos(th)); return [r[0] * (1 - 0.15 * T), r[1] + hang * 0.5 * T, -hang * 0.5 * T, 0, -hang * 0.6 * T * T * bk]; },
      (y, p) => armW(Math.max(y, 0.75), p), { c: c2, nv: 1, lip: false });
  }
  if (X.bracer) { const { c, c2, y0 = 0.73, y1 = 0.84, e = 0.01, print, k: kind = K.leather } = X.bracer; tube(b, ax, y0, y1, (y, t) => armR(y, e + 0.006 * (1 - t)), armW, { ...surf({ print, k: kind }, c, c2), nv: 4 }); }
  if (X.armband) { const { c, y } = X.armband; tube(b, ax, y - 0.02, y + 0.02, (y2) => armR(y2, (O.sleeve ?? 1) < y ? (O.sleeveLoose ?? 0.009) + 0.008 : 0.006), armW, { c, nv: 1 }); }
  if (X.bangles) for (let i = 0; i < 2; i++) tube(b, ax, 0.735 + i * 0.022, 0.748 + i * 0.022, (y) => armR(y, 0.008), armW, { c: X.bangles, k: K.metal, nv: 1 });
  if (X.hakama) {
    const { c, c2, end = 0.12, wide = 0.05 } = X.hakama;
    tube(b, lx, end, 0.86, (y, t, th) => { const g = 0.075 + wide * t + 0.005 * Math.sin(th * 7); return [g * k * lerp(0.85, 1, ss(0, 0.2, t)), g * 1.08 * k, 0, 0.02 * t - 0.02 * ss(0.2, 0, t)]; },
      (y) => { const f = ss(0.84, 0.6, y), kn = ss(0.5, 0.3, y) * 0.8; return [[B.hips, 1 - f], [B.thighL, f * (1 - kn)], [B.shinL, f * kn]]; }, { c, c2: c2 ?? c, k: PAINT, e: PAT.pleat, f: end, nv: 8, nu: 21 });
  }
  if (X.flares) tube(b, lx, 0.1, 0.42, (y, t) => legR(y, 0.022 + 0.035 * t * t), legW, { c: X.flares, nv: 5 });
  if (X.wraps) { const { c, y0 = 0.13, y1 = 0.3, e = 0.008 } = X.wraps; tube(b, lx, y0, y1, (y) => legR(y, e), legW, { c, c2: c, k: PAINT, e: PAT.wrap, nv: 4 }); }
  if (X.kneepads) b.blob([lx + (k - 1) * 0.03, 0.43, 0.062 * k + (O.baggy ?? 0)], [0.045 * k, 0.055, 0.025], { c: X.kneepads, k: K.leather, w: [[B.thighL, 0.5], [B.shinL, 0.5]], nu: 10, nv: 8, mirror: MIR, e1: 0.7 });

  // ---- carried gear ----
  if (X.tools) {
    const y = 0.87;
    shell(b, body, y - 0.025, y + 0.025, 0.02, { c: X.tools, k: K.leather, lipT: true, nv: 1, lip: 0.014 });
    for (const th of [0.9, -0.9, 2.4, -2.4]) b.blob(body.at(y - 0.04, th, 0.04), [0.04, 0.05, 0.025], { c: tint(X.tools, 1.15), k: K.leather, w: B.hips, e1: 0.5, nu: 8, nv: 6, rot: rotY(th) });
    const p = body.at(y, 0.9, 0.05), q = body.at(y, -0.9, 0.05);
    b.sweep((t) => add(p, [0.005, 0.09 * t, 0]), () => [0.012, 0.012], { nu: 6, nv: 2, c: 0xe84030, w: B.hips, line: 0.5 });
    b.sweep((t) => add(q, [0, 0.1 * t, 0]), () => [0.008, 0.008], { nu: 5, nv: 2, c: 0xb8c0cc, k: K.metal, w: B.hips, line: 0.5 });
    b.blob(add(q, [0, 0.105, 0]), [0.02, 0.018, 0.008], { c: 0xb8c0cc, k: K.metal, w: B.hips, nu: 8, nv: 4 });
  }
  if (X.binoculars) {
    b.sweep((t) => { const s = t * 2 - 1; return front(1.05 + 0.13 * Math.pow(Math.abs(s), 1.3), s * 0.055 + 0.0001, outer + 0.004); }, () => [0.006, 0.003], { nu: 4, nv: 12, up: [0, 0, 1], c: 0x4a3020, w: B.chest, line: 0.3 });
    const p = front(1.03, 0, outer + 0.025);
    for (const s of [1, -1]) {
      b.sweep((t) => add(p, [s * 0.026, lerp(0.035, -0.04, t), 0]), (t) => { const r = lerp(0.017, 0.024, t); return [r, r]; }, { nu: 10, nv: 2, c: X.binoculars, k: K.leather, w: B.chest });
      b.blob(add(p, [s * 0.026, -0.04, 0]), [0.02, 0.005, 0.02], { c: 0x6ab0e0, k: K.gloss, w: B.chest, nu: 8, nv: 4, line: 0 });
    }
    b.blob(p, [0.02, 0.015, 0.01], { c: 0x2a2a30, w: B.chest, nu: 6, nv: 4 });
  }
  if (X.coil) {
    // rope or whip coiled at the hip
    const { c, s = -1, r = 0.07 } = X.coil, p = body.at(0.8, s * 1.45, 0.05);
    for (let i = 0; i < 3; i++) b.sweep((t) => add(p, [i * 0.014 * s - s * 0.014, Math.cos(t * TAU) * r * 1.15 - i * 0.006, Math.sin(t * TAU) * r]), () => [0.011, 0.011], { nu: 5, nv: 16, up: [1, 0, 0], c: tint(c, 0.9 + 0.1 * i), w: B.hips, line: 0.6 });
  }
  if (X.sack) {
    const zb = body.dims(1.0)[2], c0 = [-0.15, 1.02, -zb - 0.12], w = [[B.chest, 0.6], [B.pack, 0.4]];
    b.blob(c0, [0.21, 0.23, 0.16], { c: X.sack, w, nu: 16, nv: 12, warp: (l, u, v) => { const n = 1 + 0.06 * Math.sin(u * 31 + v * 9) - 0.55 * ss(0.6, 1, v); return [l[0] * n - 0.06 * ss(0.5, 1, v), l[1], l[2] * n]; } });
    const neck = add(c0, [-0.07, 0.22, 0.01]);
    b.blob(neck, [0.045, 0.02, 0.045], { c: 0x8a6a40, w, nu: 10, nv: 4 });
    b.sweep((t) => add(neck, [0, 0.08 * t, 0]), (t) => { const r = 0.03 + 0.04 * t; return [r, r]; }, { nu: 10, nv: 3, c: tint(X.sack, 0.9), w });
    mark(b, add(c0, [0.0, -0.03, -0.165]), 0.07, PAT.coin, 0xe8b840, 0xa87a20, { w, yaw: PI, d: 0.01 });
    across(0x8a6a40, 0.014, -1);
  }
  if (X.ring) {
    // swim ring around the waist
    const [c, c2] = X.ring, R = 0.25, r = 0.065, y = 0.86;
    b.grid(32, 10, (u, v, q, i) => {
      const a = u * TAU, s = v * TAU, rr = R + r * Math.cos(s);
      q.p = [rr * Math.sin(a), y + r * Math.sin(s), rr * Math.cos(a) * 0.95];
      q.c = Math.floor(i / 4) % 2 ? c2 : c;
    }, { c, k: K.gloss, w: B.hips, wrap: true, wrapV: true, in: (p, v, u) => [R * Math.sin(u * TAU), y, R * Math.cos(u * TAU) * 0.95] });
  }
  if (X.perch) {
    // a small songbird riding on the shoulder
    const [c, c2] = X.perch, p = [0, 0, 0], w = [[B.chest, 0.7], [B.clavR, 0.3]], n0 = b.n, seat = [-(ax + 0.03), topY + 0.075, 0.02];
    b.blob(p, [0.04, 0.042, 0.055], { c, w, nu: 10, nv: 8, rot: rotX(-0.3) });
    b.blob(add(p, [0, -0.008, 0.022]), [0.032, 0.032, 0.036], { c: 0xf8ecd0, w, nu: 8, nv: 6, line: 0 });
    b.blob(add(p, [0, 0.05, 0.03]), [0.034, 0.033, 0.034], { c, w, nu: 10, nv: 8 });
    b.sweep((t) => add(p, [0, 0.048, 0.06 + 0.025 * t]), (t) => [0.01 * (1 - t) + 0.001, 0.008 * (1 - t) + 0.001], { nu: 5, nv: 2, up: [0, 1, 0], c: 0xf0a830, w, line: 0.4 });
    for (const s of [1, -1]) {
      b.blob(add(p, [s * 0.022, 0.056, 0.054]), [0.006, 0.008, 0.005], { c: 0x1a1a20, k: K.gloss, w, nu: 6, nv: 4, line: 0 });
      b.blob(add(p, [s * 0.038, 0.0, -0.01]), [0.012, 0.03, 0.045], { c: c2, w, nu: 8, nv: 6, rot: rotX(-0.3) });
    }
    feather(b, add(p, [0, -0.01, -0.04]), [0, -0.3, -1], 0.08, c2, c, w, { up: [0, 1, 0], w: 0.02, bend: [0, 0, 0] });
    feather(b, add(p, [0, 0.075, 0.03]), [0, 0.8, -0.6], 0.04, c2, c2, w, { w: 0.01 });
    for (let i = n0; i < b.n; i++) for (let j = 0; j < 3; j++) b.P[i * 3 + j] = seat[j] + b.P[i * 3 + j] * 1.5;
  }
  if (X.hipBalls) for (let i = 0; i < 3; i++) { const th = -0.6 - i * 0.42; pokeball(b, body.at(0.86, th, outer + 0.03), 0.028, B.hips, X.hipBalls, rotY(th + PI)); }
  if (X.orbit) {
    // motes of psychic light drifting beside the shoulders
    for (const [x, y, z, r] of [[0.36, 1.32, 0.05, 0.022], [-0.38, 1.42, 0.0, 0.028], [-0.3, 1.18, 0.12, 0.016], [0.3, 1.55, -0.05, 0.015]])
      b.blob([x, y, z], [r, r * 1.5, r], { c: X.orbit, k: K.glow, w: B.chest, nu: 4, nv: 2, line: 0 });
  }

  if (L.classProp) PROPS[L.prop](propKit(b, body), L);
}

// ---------- props ----------
function propKit(b, body) {
  const g = BONES[B.prop].src, G = [g[0] + (body.ax - D.shX), g[1], g[2]], w = B.prop;
  const at = (x, y, z) => [G[0] + x, G[1] + y, G[2] + z];
  return {
    b, at, w,
    rod: (y0, y1, r0, r1, c, k = K.cloth) => b.sweep((t) => at(0, lerp(y0, y1, t), 0), (t) => { const r = lerp(r0, r1, t) * (t === 0 || t === 1 ? 0.3 : 1); return [r, r]; }, { nu: 8, nv: 6, c, k, w, line: 0.7 }),
    ball: (x, y, z, r, c, o = {}) => b.blob(at(x, y, z), Array.isArray(r) ? r : [r, r, r], { c, w, nu: 12, nv: 8, ...o }),
    path: (pts, r, c, o = {}) => b.sweep(spline(pts.map((p) => at(...p))), (t) => { const q = typeof r === 'function' ? r(t) : r; return [q, q]; }, { nu: 6, nv: 12, c, w, line: 0.6, ...o }),
    lathe: (x, y, z, pts, c, o = {}) => { const P = prof(pts.map(([r, h]) => [h, r])); const h0 = pts[0][1], h1 = pts.at(-1)[1]; b.grid(o.nu ?? 14, o.nv ?? 10, (u, v, q) => { const h = lerp(h0, h1, v), r = Math.max(0, P(h)[0]); q.p = at(x + Math.sin(u * TAU) * r, y + h, z + Math.cos(u * TAU) * r); }, { c, w, wrap: true, in: at(x, y + (h0 + h1) / 2, z), ...o }); },
  };
}

const PROPS = {
  stick(P, L) { // dress cane
    P.rod(-0.76, 0.05, 0.011, 0.015, L.propC ?? 0x2a2430, K.gloss);
    P.rod(-0.77, -0.72, 0.013, 0.013, 0xe0b040, K.metal);
    P.ball(0, 0.075, 0, 0.03, 0xe8c050, { k: K.metal });
  },
  wrench(P, L) {
    P.rod(-0.1, 0.26, 0.016, 0.016, 0xb8c0cc, K.metal);
    P.rod(-0.09, 0.08, 0.02, 0.02, L.propC ?? 0xd83a30);
    P.ball(0, 0.28, 0, [0.05, 0.035, 0.016], 0xb8c0cc, { k: K.metal, e1: 0.6 });
    for (const s of [1, -1]) P.ball(s * 0.036, 0.33, 0, [0.016, 0.04, 0.015], 0xb8c0cc, { k: K.metal, e1: 0.6 });
  },
  cards(P) {
    for (let i = 0; i < 5; i++) {
      const a = (i - 2) * 0.32, R = rotZ(-a), c = add([0, 0.02, 0], R([0, 0.09, 0]));
      const n0 = P.b.n;
      mark(P.b, [0, 0, 0], 0.04, i % 2 ? PAT.spade : PAT.card, 0xffffff, i % 2 ? 0x24242e : 0xd82838, { w: P.w, sq: 1, tall: 1.4, d: 0.004, nu: 12, nv: 8 });
      for (let j = n0; j < P.b.n; j++) { const p = P.at(...add(R([P.b.P[j * 3], P.b.P[j * 3 + 1], P.b.P[j * 3 + 2]]), [c[0], c[1], 0.02 + i * 0.006])); P.b.P.set(p, j * 3); }
    }
  },
  chips(P) {
    [0xd83a40, 0x3a6ad0, 0x2e9a5a, 0xd83a40, 0xf0c040].forEach((c, i) => P.ball(0, 0.03 + i * 0.02, 0.01, [0.045, 0.01, 0.045], c, { k: K.gloss, e1: 0.4 }));
    P.ball(0.0, 0.16, 0.01, [0.028, 0.028, 0.028], 0xffffff, { e1: 0.35, rot: (p) => rotY(0.6)(rotX(0.5)(p)) });
  },
  fan(P, L) {
    const c = L.propC ?? 0xd84a6a, n = 16;
    for (const d of [1, -1]) P.b.grid(n, 4, (u, v, q, i) => {
      const a = lerp(-1.2, 1.2, u), r = lerp(0.02, 0.2, v);
      q.p = P.at(Math.sin(a) * r, 0.02 + Math.cos(a) * r, 0.02 + (i % 2 ? 0.008 : -0.008) * v + d * 0.002);
      q.c = v < 0.3 ? 0x8a5a38 : v > 0.9 ? (L.propC2 ?? 0xf0c040) : c; q.ao = i % 2 ? 1 : 0.75;
    }, { c, w: P.w, in: P.at(0, 0.1, -d), line: d > 0 ? 0.5 : 0 });
    flower(P.b, P.at(0, 0.15, 0.035), 0.035, 0xe8506a, [0, 0, 1], P.w);
  },
  juzu(P, L) { // loop of prayer beads
    const c = L.propC ?? 0x6a3a5a;
    beads(P.b, (t) => { const a = t * TAU * 0.94; return P.at(0.07 * Math.sin(a), -0.1 + 0.11 * Math.cos(a), 0.02); }, 16, 0.017, c, { w: P.w });
    P.ball(0, -0.225, 0.02, 0.026, L.propC2 ?? 0xc8a0ff, { k: K.glow });
    P.b.sweep((t) => P.at(0, -0.24 - 0.1 * t, 0.02), (t) => [0.01 + 0.016 * t, 0.01 + 0.016 * t], { nu: 8, nv: 3, c: L.propC2 ?? 0xc8a0ff, w: P.w });
  },
  gohei(P) {
    P.rod(-0.12, 0.4, 0.011, 0.011, 0xc8a070);
    // zigzag paper streamers
    for (const s of [1, -1]) for (const z of [-0.012, 0.012]) for (const d of [1, -1]) P.b.grid(1, 8, (u, v, q, i, j) => {
      q.p = P.at(s * (0.01 + j * 0.012 + (j % 2) * 0.03 + u * 0.035), 0.4 - j * 0.03 - u * 0.01, z + d * 0.002 + (j % 2) * 0.01);
    }, { c: 0xffffff, w: P.w, in: P.at(0, 0.3, z - d), line: 0.4 });
  },
  spoon(P, L) {
    P.path([[0, -0.06, 0], [0, 0.1, 0], [0.01, 0.15, 0], [0.06, 0.17, 0.01], [0.09, 0.21, 0.01]], 0.009, 0xd8dce8, { k: K.metal });
    P.ball(0.115, 0.255, 0.01, [0.035, 0.05, 0.012], 0xd8dce8, { k: K.metal, rot: rotZ(-0.5) });
    P.b.sweep((t) => P.at(0.1 + Math.cos(t * TAU) * 0.09, 0.24 + Math.sin(t * TAU) * 0.09, 0.01), () => [0.005, 0.005], { nu: 4, nv: 20, c: L.propC ?? 0xff70d0, k: K.glow, w: P.w, line: 0 });
  },
  orb(P, L) {
    P.ball(0, 0.13, 0.01, 0.065, L.propC ?? 0xc070ff, { k: K.glow, nu: 14, nv: 10, line: 0.5 });
    for (const r of [0.5, -0.6]) P.b.sweep((t) => P.at(...add([0, 0.13, 0.01], rotZ(r)([Math.cos(t * TAU) * 0.1, 0, Math.sin(t * TAU) * 0.1]))), () => [0.005, 0.005], { nu: 4, nv: 20, up: [0, 1, 0], c: 0xf0d0ff, k: K.glow, w: P.w, line: 0 });
  },
  cage(P, L) {
    const c = L.propC ?? 0xd8b050, y0 = -0.36, y1 = -0.14, R = 0.11;
    P.b.sweep((t) => P.at(0, -0.02 + Math.cos(t * TAU) * 0.03, Math.sin(t * TAU) * 0.03), () => [0.006, 0.006], { nu: 4, nv: 10, up: [1, 0, 0], c, k: K.metal, w: P.w });
    for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, s = Math.sin(a), q = Math.cos(a); P.path([[0, -0.05, 0], [s * R * 0.75, -0.08, q * R * 0.75], [s * R, y1, q * R], [s * R, y0, q * R]], 0.005, c, { k: K.metal, nu: 4, nv: 8, line: 0.3 }); }
    P.lathe(0, y0 - 0.03, 0, [[0, 0], [R + 0.012, 0.002], [R + 0.012, 0.035], [0, 0.037]], c, { k: K.metal, nv: 6 });
    P.b.sweep((t) => P.at(Math.sin(t * TAU) * R, y1, Math.cos(t * TAU) * R), () => [0.007, 0.007], { nu: 4, nv: 16, up: [0, 1, 0], c, k: K.metal, w: P.w, line: 0.3 });
    pokeball(P.b, P.at(0, y0 + 0.06, 0), 0.05, P.w, 0x3a7ae0);
  },
  juggle(P, L) {
    const cs = L.propC ?? [0xe03030, 0x3a7ae0, 0xf0b020];
    [[0, 0.06, 0.01], [0.14, 0.3, 0.06], [0.1, 0.52, 0.08], [-0.06, 0.4, 0.14]].forEach((p, i) => pokeball(P.b, P.at(...p), 0.05, P.w, cs[i % cs.length], (q) => rotY(PI + i * 0.5)(rotZ(i * 0.7)(q))));
  },
  clubs(P, L) {
    const cs = L.propC ?? [0xe8403a, 0x3a8ae0, 0xf0c030];
    [[0, 0.05, 0, 0.1], [0.16, 0.34, 0.08, -0.6], [0.02, 0.5, 0.14, 2.6]].forEach(([x, y, z, a], i) => {
      const R = rotZ(a), F = prof([[0, 0.012], [0.08, 0.014], [0.5, 0.02], [0.75, 0.04], [0.92, 0.03], [1, 0.005]]);
      P.b.sweep((t) => P.at(...add([x, y, z], R([0, lerp(-0.12, 0.16, t), 0]))), (t) => { const r = F(t)[0]; return [r, r]; }, { nu: 8, nv: 10, c: cs[i], k: K.gloss, w: P.w, fn: (u, v, q) => { if (v > 0.68 && v < 0.82) q.c = 0xffffff; } });
    });
  },
  whip(P, L) {
    P.rod(-0.1, 0.16, 0.016, 0.012, L.propC ?? 0x5a3420, K.leather);
    P.ball(0, -0.11, 0, 0.022, 0xe0b040, { k: K.metal });
    P.path([[0, 0.15, 0], [0.03, 0.3, 0.04], [0.12, 0.36, 0.08], [0.18, 0.22, 0.1], [0.15, 0.0, 0.12], [0.08, -0.12, 0.14], [0.05, -0.3, 0.16], [0.12, -0.42, 0.2], [0.2, -0.38, 0.22]], (t) => lerp(0.012, 0.005, t), 0x7a4a2a, { k: K.leather, nv: 28 });
  },
  loot(P, L) {
    const c = L.propC ?? 0xc8a878;
    P.lathe(0, -0.3, 0, [[0, 0], [0.1, 0.02], [0.13, 0.1], [0.09, 0.2], [0.03, 0.26], [0.025, 0.3], [0.05, 0.36], [0, 0.37]], c);
    P.ball(0, -0.02, 0, [0.036, 0.014, 0.036], 0x8a6a40);
    mark(P.b, P.at(0, -0.2, 0.128), 0.05, PAT.coin, 0xe8b840, 0xa87a20, { w: P.w, d: 0.012 });
  },
  flask(P, L) {
    const c = L.propC ?? 0x60f080;
    P.lathe(0, -0.08, 0.01, [[0, 0], [0.065, 0.005], [0.06, 0.03], [0.035, 0.08], [0, 0.082]], c, { k: K.glow, nv: 6 });
    P.lathe(0, 0.0, 0.01, [[0.036, 0], [0.018, 0.04], [0.018, 0.1], [0.024, 0.11], [0, 0.112]], 0xd8ecf4, { k: K.gloss, nv: 6 });
    P.ball(0.01, 0.16, 0.01, 0.014, c, { k: K.glow, nu: 6, nv: 4, line: 0 }); P.ball(-0.015, 0.21, 0.01, 0.01, c, { k: K.glow, nu: 6, nv: 4, line: 0 });
  },
  handbag(P, L) {
    const c = L.propC ?? 0xc84a6a;
    P.path([[0, -0.1, -0.06], [0, 0.0, -0.03], [0, 0.0, 0.03], [0, -0.1, 0.06]], 0.008, tint(c, 0.7), { k: K.leather });
    P.ball(0, -0.17, 0, [0.045, 0.08, 0.11], c, { k: K.leather, e1: 0.5, warp: (l) => [l[0], l[1], l[2] * (1 - l[1] * 3)] });
    P.ball(0.046, -0.14, 0, [0.006, 0.014, 0.014], 0xe8c050, { k: K.metal, nu: 8, nv: 6 });
  },
  basket(P, L) {
    P.path([[0, -0.12, -0.1], [0, 0.0, -0.05], [0, 0.0, 0.05], [0, -0.12, 0.1]], 0.01, 0xa87a48);
    P.lathe(0, -0.26, 0, [[0, 0], [0.1, 0.005], [0.13, 0.14], [0.12, 0.145], [0, 0.12]], 0xc89a60, { c2: 0xa87a48, k: K.straw });
    [[0.04, 0.03, L.propC ?? 0xe86a80], [-0.04, -0.02, 0x8ab0e8], [0.02, -0.06, 0xf0d070]].forEach(([x, z, c]) => P.ball(x, -0.11, z, 0.05, c, { k: K.knit }));
    for (const s of [1, -1]) P.path([[s * 0.02, -0.12, 0.02], [s * 0.08, 0.02, 0.1]], 0.005, 0xe8dcc0, { nv: 2, nu: 4 });
  },
};

export const hasProp = (n) => !!n && Object.hasOwn(PROPS, n);

const IN = [-1, 0, 0];
const HOLD = { at: [0.1, -0.26, 0.2], palm: IN, up: [0.12, 1, 0.12], level: 1 };
const CARRY = { at: [0.15, -0.36, 0.06], palm: IN, up: [0, 1, 0], level: 1 };
const SHOW = { at: [0.08, -0.22, 0.26], palm: [-0.5, 0.8, 0], up: [0, 1, 0], level: 1 };
const RAISE = { at: [0.14, -0.16, 0.24], palm: [-0.6, 0.2, 0.8], up: [0.1, 1, 0.05], level: 1 };
Object.assign(GRIPS, {
  stick: { at: [0.1, -0.36, 0.14], palm: IN, up: [0, 1, -0.05], level: 1 }, wrench: HOLD, cards: RAISE, chips: SHOW,
  fan: { ...RAISE, up: [0.3, 1, 0.05] }, juzu: { ...SHOW, palm: IN, at: [0.1, -0.2, 0.26] }, gohei: { ...HOLD, up: [0.25, 1, 0.12] },
  spoon: { ...RAISE, at: [0.12, -0.2, 0.26] }, orb: SHOW, cage: { ...CARRY, at: [0.2, -0.3, 0.1] }, juggle: { ...SHOW, at: [0.18, -0.26, 0.22] }, clubs: { ...SHOW, at: [0.18, -0.26, 0.22] },
  whip: { ...HOLD, at: [0.14, -0.26, 0.18] }, loot: { ...CARRY, at: [0.18, -0.34, 0.08] }, flask: { ...RAISE, palm: IN, at: [0.14, -0.22, 0.26] }, handbag: CARRY, basket: { ...CARRY, at: [0.18, -0.34, 0.08] },
});

// ---------- idle stances ----------
const sin = Math.sin;
Object.assign(STANCES, {
  // martial guard
  guard(P, w, t) {
    const b = sin(t * 3);
    P.hy -= (0.05 + 0.006 * b) * w; P.chPitch += 0.08 * w; P.hdPitch -= 0.08 * w; P.chYaw += 0.3 * w; P.hdYaw -= 0.3 * w;
    P.L.foot3.x += 0.07 * w; P.R.foot3.x -= 0.07 * w; P.L.foot3.z += 0.12 * w; P.R.foot3.z -= 0.1 * w;
    P.ik(P.L, 0.06, -0.14 + 0.008 * b, 0.3, [0.6, -1, -0.2], IN, 1, w);
    P.ik(P.R, 0.06, -0.26, 0.12, [0.5, -0.6, -1], [0, 1, 0], 1, w);
  },
  // fingers to the temple
  focus(P, w, t) {
    P.ik(P.R, 0.08, 0.17, 0.08, [1, -0.5, 0.1], [-1, 0, -0.2], 0.3, w);
    P.hdPitch += 0.1 * w; P.chPitch += 0.03 * w; P.hy += 0.006 * sin(t * 2) * w;
  },
  // hunched and sneaking
  sneak(P, w, t) {
    P.hy -= 0.04 * w; P.chPitch += 0.14 * w; P.hdPitch -= 0.14 * w; P.hdYaw += 0.25 * sin(t * 0.9) * w;
    for (const S of P.sides) P.ik(S, 0.1, -0.3, 0.2, [0.7, -0.6, -0.6], [0, -1, 0.3], 0.6, w);
    P.L.foot3.z += 0.08 * w; P.R.foot3.z -= 0.06 * w;
  },
  // showman's open arms
  showman(P, w, t) {
    const b = sin(t * 5);
    P.ik(P.R, 0.16, -0.2 + 0.03 * b, 0.22, [0.5, -1, -0.4], [-0.3, 1, 0.2], 0.4, w);
    P.ik(P.L, 0.14, -0.22 - 0.03 * b, 0.22, [0.5, -1, -0.4], [-0.3, 1, 0.2], 0.4, w);
    P.hy -= 0.01 * Math.abs(b) * w; P.chRoll += 0.04 * sin(t * 2.5) * w; P.hdRoll -= 0.06 * sin(t * 2.5) * w;
  },
  // right hand on the hip, leaving the left free for a prop
  poise(P, w) {
    P.ik(P.R, 0.045, -0.25, 0.0, [1, 0.2, -0.5], [-1, -0.3, 0.2], 0.7, w);
    P.hx += 0.015 * w; P.hipRoll += 0.04 * w; P.chRoll -= 0.08 * w; P.hdRoll += 0.06 * w; P.hipYaw -= 0.1 * w;
    P.R.foot3.x -= 0.03 * w;
  },
  // gentle stoop with the free hand forward
  elder(P, w) {
    P.chPitch += 0.16 * w; P.hdPitch -= 0.14 * w; P.hy -= 0.015 * w;
    for (const S of P.sides) P.ik(S, -0.08, -0.3, 0.16, [0.8, -0.5, -0.5], IN, 0.5, w);
  },
});
