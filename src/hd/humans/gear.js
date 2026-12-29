import { K, clamp, lerp, ss, TAU, spow, add, sub, mad, norm, mix3, prof, prof1, tint, spline, rrect, rotX, rotY } from './geo.js';
import { B, MIR } from './rig.js';
import { HC, CAP } from './head.js';
import { shell, torsoW } from './body.js';

// ---------------- cap ----------------
export function buildCap(b, L) {
  const c = L.hat, front = L.hat2 ?? L.hat;
  const R = rotX(CAP.tilt), C0 = CAP.c;
  const X = (p) => add(C0, R(p));
  const [rx, ry, rz] = CAP.r;
  const crown = (az, t, off = 0) => {
    const el = t * Math.PI * 0.5;
    const fr = ss(0.2, 1, Math.cos(az));
    const ce = Math.pow(Math.max(0, Math.cos(el)), lerp(0.95, 0.62, fr)), se = Math.pow(Math.sin(el), lerp(1, 0.8, fr));
    // six panels with pinched seams
    const pa = ((az / TAU) * 6 + 60) % 1;
    const panel = 1 + (0.018 * Math.sin(pa * Math.PI) - 0.008) * Math.sin(Math.min(1, t * 1.3) * Math.PI * 0.9);
    const k = ce * panel;
    return [Math.sin(az) * k * (rx + off), se * (ry + off), Math.cos(az) * k * (rz + off) + 0.012 * fr * Math.sin(t * Math.PI)];
  };
  const isRed = L.hatStyle === 'redcap';
  const nv = b.seg(16, 10);
  b.grid(b.seg(48, 36), nv + 2, (u, v, o, i, j) => {
    const az = (u - 0.5) * TAU;
    const t = j < 2 ? 0 : (j - 2) / nv;
    const p = crown(az, Math.pow(t, 1.1), j === 0 ? -0.014 : j === 1 ? -0.004 : 0);
    if (j < 2) p[1] = j === 0 ? 0.004 : -0.005;
    o.p = X(p); o.u = az; o.v = Math.pow(t, 1.1);
    o.ao = j < 2 ? 0.6 : 1;
    if (j < 2) { o.k = K.cloth; o.c = tint(c, 0.5); }
    o.g = p[0]; o.f = p[1];
  }, { c, c2: front, k: K.cap, e: isRed ? 1 : (L.capLogo ?? 0), w: B.head, wrap: true, in: C0 });
  // inner lining so no gap shows under the rim
  b.grid(32, 1, (u, v, o) => { o.p = X(add(crown(u * TAU, 0, lerp(-0.05, -0.01, v)), [0, 0.006, 0])); }, { c: tint(L.hair, 0.7), w: B.head, wrap: true, in: add(C0, [0, 0.1, 0]), line: 0, ao: 0.6 });
  const span = 1.2, nr = 5;
  const rows = [];
  for (let j = 0; j <= nr; j++) rows.push([j / nr, 1]);
  rows.push([1.035, 0]);
  for (let j = nr; j >= 0; j--) rows.push([j / nr, -1]);
  b.grid(b.seg(24, 14), rows.length - 1, (u, v, o, i, j) => {
    const s = u * 2 - 1, az = s * span;
    const root = crown(az, 0, -0.012);
    const reach = 0.13 * Math.pow(Math.max(0, Math.cos(s * Math.PI * 0.5)), 0.5);
    const [t, side] = rows[j];
    const dir = norm([Math.sin(az) * 0.5, 0, 1]);
    const p = mad(root, dir, reach * t);
    p[1] += side * 0.0055 + 0.001 - 0.002 * t + 0.014 * (1 - s * s) * t - 0.034 * s * s * t;
    o.p = X(p); o.u = s; o.v = t;
    if (side < 0) { o.c = L.brimUnder ?? tint(c, 0.55); o.ao = 0.75; o.f = 1; }
  }, { c: L.brim ?? c, c2: L.brim ?? c, k: K.cap, e: 5, w: B.head, flip: true });
  b.blob(X([0, ry + 0.001, 0]), [0.017, 0.009, 0.017], { c, w: B.head, nu: 12, nv: 6, rot: R });
  // back strap
  b.sweep((t) => X(crown(Math.PI + (t - 0.5) * 0.8, 0.05, 0.004)), () => [0.011, 0.004], { nu: 8, nv: 10, shape: rrect(0.5), up: (t, p) => norm(sub(p, C0)), c: L.strapCap ?? tint(c, 0.8), k: K.cloth, w: B.head, line: 0.6 });
}

export function buildStraw(b, L) {
  const c = L.hat ?? 0xe8c878, C0 = [0, HC[1] + 0.07, HC[2] - 0.01], R = rotX(-0.1);
  const P = spline([[0.0, 0.125, 0], [0.09, 0.118, 0], [0.145, 0.08, 0], [0.158, 0.02, 0], [0.17, 0.0, 0], [0.24, -0.008, 0], [0.29, -0.03, 0], [0.292, -0.038, 0], [0.24, -0.018, 0], [0.15, -0.01, 0], [0.13, 0.03, 0]]);
  b.grid(b.seg(48, 28), b.seg(24, 14), (u, v, o) => {
    const p = P(v), a = u * TAU;
    o.p = add(C0, R([Math.sin(a) * p[0], p[1] + 0.006 * Math.sin(a * 3) * ss(0.16, 0.29, p[0]), Math.cos(a) * p[0] * 1.05]));
    o.u = a; o.v = p[0] + (0.13 - p[1]);
    if (v > 0.72) o.ao = 0.7;
  }, { c, c2: tint(c, 0.8), k: K.straw, w: B.head, wrap: true, in: add(C0, [0, 0.0, 0]), flip: false });
  b.grid(b.seg(40, 24), 4, (u, v, o) => {
    const a = u * TAU, r = 0.163 - 0.006 * v + 0.003 * Math.sin(v * Math.PI);
    o.p = add(C0, R([Math.sin(a) * r, 0.005 + v * 0.035, Math.cos(a) * r * 1.05]));
  }, { c: L.hat2 ?? 0x3a6ab0, k: K.cloth, w: B.head, wrap: true, in: add(C0, [0, 0.02, 0]) });
}

export function buildNurseHat(b, L) {
  const C0 = [0, HC[1] + 0.15, HC[2] + 0.04], R = rotX(0.25);
  b.grid(24, 8, (u, v, o) => {
    const s = u * 2 - 1, a = v * TAU;
    const h = 0.045 * (1 - 0.45 * s * s);
    o.p = add(C0, R([s * 0.1, spow(Math.sin(a), 0.6) * h + 0.01, spow(Math.cos(a), 0.6) * 0.02 * (1 - 0.6 * s ** 4) - 0.05 * s * s]));
    o.u = s * 0.1; o.v = Math.cos(a) > 0 ? Math.sin(a) * h : 1;
  }, { c: 0xfafafa, c2: 0xe8405a, k: K.decal, e: 2, w: B.head, in: C0 });
}

// ---------------- outer garments ----------------
export function buildVest(b, body, L) {
  const O = L.outfit, c = O.vest, trim = O.vestTrim ?? 0xf4f0e8;
  const y0 = O.vestHem ?? 0.83, y1 = body.top - 0.012;
  const ow = O.vestOpen ?? 0.3;
  const vee = O.vestV ?? 1;
  const open = prof1([[0.83, ow], [0.95, ow], [1.08, ow + 0.06 * vee], [1.19, ow + 0.45 * vee]]);
  const puff = O.vestPuff ?? 0.016;
  shell(b, body, y0, y1, (y, th, t) => (puff + 0.01 * ss(1.0, 0.85, y) + 0.004 * Math.sin(t * Math.PI)) * (1 - 0.5 * ss(1.08, 1.15, y) * Math.abs(Math.sin(th))), {
    c, c2: trim, k: O.vestK ?? K.torso, e: O.vestPat ?? 1, open: (y) => open(y), lip: 0.012, f: y0,
    fn: (q, y, th) => { q.g = Math.min(th, TAU - th) - open(y); },
  });
  if (O.collar !== false) buildCollar(b, body, O.collarC2 ?? trim, { h: O.collarH ?? 0.045, open: 0.7, flare: 0.016, y: 1.178, off: 0.0 });
}

export function buildCollar(b, body, c, o = {}) {
  const h = o.h ?? 0.014, a0 = o.open ?? 0, y0 = (o.y ?? 1.19) + (body.top - 1.2), fl = o.flare ?? 0.0;
  const sec = [[0, -0.4], [0.0, 0.5], [0.5, 1.0], [1.0, 0.98], [1.0, 0.6], [0.8, -0.4]];
  b.grid(b.seg(28, 16), sec.length - 1, (u, v, q, i, j) => {
    const th = lerp(a0, TAU - a0, u);
    const front = Math.max(0, Math.cos(th));
    const endk = a0 ? 0.35 + 0.65 * ss(0, 0.15, Math.min(u, 1 - u)) : 1;
    const hh = h * endk * (1 - 0.3 * front);
    const [r, t] = sec[j];
    const base = body.at(y0, th, (o.off ?? 0.004));
    const d = norm([base[0], 0, base[2]]);
    q.p = mad(base, d, (j === 0 ? -0.014 : (a0 ? 0.002 : -0.008) + r * (0.01 + fl * Math.max(0, t))));
    q.p[1] = y0 + t * hh - 0.012 * front;
    q.ao = j < 2 ? 0.7 : 1;
  }, { c, k: K.cloth, w: B.chest, wrap: !a0, line: 0.7, in: (p) => { const th = Math.atan2(p[0], p[2]); const base = body.at(y0, th, (o.off ?? 0.004)); return mad([base[0], y0 + h * 0.3, base[2]], norm([base[0], 0, base[2]]), 0.006); } });
}

export function hemW(p, top, len2) {
  const f = ss(top, top - len2, p[1]);
  const a = Math.atan2(p[0], p[2]);
  const wf = Math.max(0, Math.cos(a)) ** 2, wb = Math.max(0, -Math.cos(a)) ** 2, wl = Math.max(0, Math.sin(a)) ** 2, wr = Math.max(0, -Math.sin(a)) ** 2;
  return [[B.hips, 1 - f], [B.hemF, f * wf], [B.hemB, f * wb], [B.hemL, f * wl], [B.hemR, f * wr]];
}

export function buildSkirt(b, body, L) {
  const O = L.outfit, c = O.skirt, top = 0.92, bot = O.skirtHem ?? 0.58, flare = O.skirtFlare ?? 0.09;
  const [rx0, zf0, zb0] = body.dims(top);
  const n = 16, nu = n * 4, nv = b.seg(10, 6), dup = L.cast ? 1 : 0;
  const rows = nv + 3 + dup;
  b.grid(nu, rows, (u, v, o, i, j) => {
    let t = Math.min(1, j / nv), inner = j > nv;
    // Cast skirts repeat the hem row so the lining never blends surface kinds across a triangle.
    if (inner) t = 1 - (j - nv - dup) * 0.12;
    const th = u * TAU;
    const pleat = (O.pleats ?? 1) * ((i % 4) / 3 - 0.5) * 0.016 * t;
    const grow = Math.pow(t, 0.8);
    const hip = 0.03 * ss(0, 0.4, t);
    const rx = rx0 + 0.008 + hip + flare * grow + pleat - (inner ? 0.008 : 0);
    const rz = (Math.cos(th) > 0 ? zf0 : zb0) + 0.008 + hip + flare * 0.85 * grow + pleat - (inner ? 0.008 : 0);
    const y = lerp(top, bot, t) + (inner ? 0.004 : 0);
    o.p = [rx * Math.sin(th), y, rz * Math.cos(th)];
    o.u = th; o.v = t;
    o.w = hemW(o.p, top - 0.04, top - bot);
    if (inner) { o.c = tint(c, 0.5); o.ao = 0.5; o.k = K.cloth; } else o.ao = 0.85 + 0.15 * ((i % 4) / 3);
  }, { c, c2: O.skirt2 ?? c, k: K.stripe, e: O.skirtPat ?? 1, wrap: true, in: (p) => [0, p[1], 0] });
}

export function buildCoat(b, body, L) {
  const O = L.outfit, c = O.coat, bot = O.coatHem ?? 0.50, top = 1.19;
  const co = O.coatOpen ?? 0.3;
  const open = prof1([[Math.min(0.5, bot), co + 0.12], [0.85, co], [1.0, co], [1.19, 0.8]]);
  const nu = b.seg(40, 24), nv = b.seg(30, 16);
  const fake = { at: (y, th, off) => {
    if (y >= 0.84) return body.at(y, th, off);
    const t = (0.84 - y) / (0.84 - bot);
    const p0 = body.at(0.84, th, off);
    const g = 1 + 0.4 * t + 0.02 * Math.sin(th * 9) * t;
    return [p0[0] * g, y, p0[2] * (g + 0.25 * t)];
  } };
  shell(b, fake, bot, top, 0.014, { c, c2: O.coat2 ?? tint(c, 0.8), k: O.coatK ?? K.torso, e: O.coatPat ?? 3, f: bot, open: (y) => open(y), nu, nv, lip: 0.01,
    wfn: (p) => {
      if (p[1] > 0.84) return torsoW(p[1]);
      const w = hemW(p, 0.82, 0.82 - bot), f = ss(0.82, 0.66, p[1]) * ss(-0.06, 0.06, p[2]) * 0.85;
      return [...w.map(([i, x]) => [i, x * (1 - f)]).sort((a, b) => b[1] - a[1]).slice(0, 3), [p[0] > 0 ? B.thighL : B.thighR, f]];
    },
    fn: (q, y, th) => { q.g = Math.min(th, TAU - th) - open(y); } });
  // lapels
  if (O.lapels !== false) b.grid(4, 10, (u, v, o) => {
    const y = lerp(1.0, 1.18, v), a = open(y);
    const wdt = 0.32 * Math.sin(Math.min(1, v * 1.1) * Math.PI * 0.75) ;
    o.p = body.at(y, a + u * wdt - 0.01, 0.02 + 0.006 * (1 - u));
    o.w = torsoW(y);
  }, { c: O.lapelC ?? tint(c, 0.93), k: K.cloth, mirror: MIR, in: (p) => [0, p[1], 0] });
  buildCollar(b, body, O.coatCollar ?? c, { h: 0.035, open: L.cast ? 0.6 : 0 });
}

export function buildBelt(b, body, c, buckle = 0xd8b050, y = 0.875) {
  shell(b, body, y - 0.016, y + 0.016, 0.012, { c, k: K.leather, lipT: true, lip: 0.01, nv: 2 });
  const p = body.at(y, 0, 0.014);
  b.blob(p, [0.024, 0.02, 0.007], { c: buckle, k: K.metal, w: B.hips, e1: 0.4, nu: 12, nv: 6 });
}

// ---------------- backpack ----------------
// Sack surface parameterised by (az, t): az 0 faces away from the wearer (-Z), t 0 bottom .. 1 top.
function sackFn(C, prof2, e = 0.6) {
  const P = prof(prof2); const tmp = [0, 0, 0, 0];
  return (az, t, off = 0) => {
    const [y, w, dOut, dIn] = P(clamp(t), tmp);
    const s = Math.sin(az), c = Math.cos(az);
    const x = (w + off) * spow(s, e), z = ((c > 0 ? dOut : dIn) + off) * spow(c, e);
    const yo = off * (t > 0.5 ? 1 : -1) * ss(0.3, 0.5, Math.abs(t - 0.5));
    return [C[0] + x, C[1] + y + yo, C[2] - z];
  };
}
function sackMesh(b, S, C, o) {
  b.grid(o.nu ?? b.seg(32, 20), o.nv ?? b.seg(18, 10), (u, v, q) => {
    const az = (u - 0.5) * TAU;
    q.p = S(az, v, 0); q.w = o.wfn(q.p);
    q.u = az; q.v = v; q.g = q.p[0] - C[0]; q.f = q.p[1] - C[1];
  }, { wrap: true, in: C, k: K.pack, ...o });
}
// A flap draped over a sack from the inner top, across the crown and down the outside.
function flapMesh(b, S, C, o) {
  const nu = o.nu ?? b.seg(24, 14), nv = o.nv ?? 12;
  const start = o.start ?? 0.8, span = o.span ?? 1.5;
  b.grid(nu + 2, nv + 1, (u, v, q, i, j) => {
    const edge = i === 0 || i === nu + 2 || j > nv;
    const s = clamp((i - 1) / nu) * 2 - 1;
    const t = Math.min(1, j / nv);
    const end = o.end + (o.round ?? 0.1) * Math.pow(Math.abs(s), 4);
    const up = 1 - start, down = 1 - end, d = t * (up + down);
    const w = span;
    let az, tt;
    const cap = 0.95;
    if (d < up) { tt = start + d; az = Math.PI - s * w; } else { tt = 1 - (d - up); az = s * w; }
    const off = edge ? -0.006 : (o.off ?? 0.012) * (1 - 0.5 * ss(0.8, 1, Math.abs(s)));
    let p = S(az, Math.min(tt, cap), off);
    if (tt > cap) {
      // bridge over the top
      const k = (d - (cap - start)) / (2 * (1 - cap));
      const A = S(Math.PI - s * w, cap, off), Bq = S(s * w, cap, off);
      p = mix3(A, Bq, k); p[1] += Math.sin(k * Math.PI) * (o.dome ?? 0.02) * (1 - 0.8 * s * s);
    }
    q.p = p; q.u = s; q.v = t; q.w = o.wfn(p);
    if (edge) { q.c = tint(o.c2, 0.7); q.ao = 0.6; }
  }, { in: C, k: K.pack, e: 1, c: o.c, c2: o.c2 });
}

export function buildPack(b, body, L) {
  const c = L.pack, c2 = L.pack2 ?? tint(c, [0.8, 0.6, 0.5]), strap = L.strap ?? 0x7a4a2a, metal = 0xe2e4ec;
  const flapC = L.flap ?? c2, trim = L.flapTrim ?? 0xf6ecd2;
  const back = body.dims(1.0)[2] + (L.outfit.vest ? 0.02 : 0.01);
  const C = [0, 0.975, -back - 0.062];
  body.packC = C;
  const wfn = (p) => { const f = 0.15 + 0.85 * ss(C[1] + 0.16, C[1] - 0.05, p[1]); return [[B.chest, 1 - f], [B.pack, f]]; };
  const S = sackFn(C, [[0, -0.165, 0, 0, 0], [0.04, -0.162, 0.09, 0.05, 0.04], [0.12, -0.145, 0.132, 0.078, 0.058], [0.3, -0.08, 0.142, 0.088, 0.062], [0.55, 0.01, 0.136, 0.084, 0.062], [0.75, 0.085, 0.126, 0.076, 0.06], [0.88, 0.135, 0.108, 0.062, 0.05], [0.96, 0.162, 0.07, 0.038, 0.03], [1, 0.168, 0, 0, 0]], 0.72);
  sackMesh(b, S, C, { c, c2, e: 0, wfn, nu: b.seg(36, 20), nv: b.seg(20, 12) });
  flapMesh(b, S, C, { c: flapC, c2: trim, wfn, start: 0.8, end: 0.55, round: 0.1, span: 1.5708, off: 0.011, dome: 0.012, nv: b.seg(22, 14) });

  // front pocket
  const PC = [0, C[1] - 0.085, C[2] - 0.085];
  const PS = sackFn(PC, [[0, -0.066, 0, 0, 0], [0.08, -0.062, 0.07, 0.03, 0.03], [0.25, -0.045, 0.094, 0.046, 0.04], [0.7, 0.03, 0.092, 0.044, 0.04], [0.92, 0.058, 0.075, 0.03, 0.03], [1, 0.064, 0, 0, 0]], 0.55);
  sackMesh(b, PS, PC, { c: L.pocket ?? c, c2, e: 2, wfn, nu: b.seg(28, 16), nv: b.seg(12, 8) });
  flapMesh(b, PS, PC, { c: flapC, c2: trim, wfn, start: 0.85, end: 0.55, round: 0.12, span: 1.5708, off: 0.009, dome: 0.01, nu: 18, nv: 10 });
  // pocket clasp
  const cp = PS(0, 0.55, 0.012);
  b.blob(cp, [0.016, 0.02, 0.006], { c: strap, k: K.leather, e1: 0.5, nu: 10, nv: 6, w: wfn(cp), line: 0.5 });
  b.blob(add(cp, [0, -0.006, -0.006]), [0.007, 0.007, 0.004], { c: metal, k: K.metal, nu: 8, nv: 6, w: wfn(cp), line: 0 });

  // two buckle straps over the main flap
  for (const sx of [-1, 1]) {
    const az = sx * 0.5;
    const pth = (t) => S(az, lerp(0.8, 0.5, t), 0.021 - 0.01 * ss(0.8, 1, t));
    b.sweep(pth, () => [0.011, 0.004], { nu: 8, nv: 8, up: [0, 0.2, -1], shape: rrect(0.5), c: strap, k: K.leather, fn: (u, v, q) => (q.w = wfn(q.p)), line: 0.5 });
    const bp = S(az, 0.6, 0.026);
    b.blob(bp, [0.017, 0.014, 0.006], { c: metal, k: K.metal, e1: 0.4, nu: 10, nv: 6, w: wfn(bp), line: 0.5, rot: rotY(-sx * 0.2) });
  }
  if (L.badge) {
    const bp = S(0, 0.68, 0.018);
    b.blob(bp, [0.024, 0.024, 0.008], { c: 0xe03030, c2: 0xf4f4f4, k: K.decal, e: 1, w: wfn(bp), nu: 16, nv: 10, rot: rotX(0.25), line: 0.6, fn: (u, v, q, l) => { q.u = l[0]; q.v = l[1]; q.g = l[2]; } });
  }
  // side pockets
  const SC2 = [0.138, C[1] - 0.075, C[2] - 0.005];
  b.blob(SC2, [0.032, 0.062, 0.052], { c: c2, c2: trim, k: K.pack, e: 4, nu: 16, nv: 10, mirror: MIR, e1: 0.6, e2: 0.7, fn: (u, v, q, l) => { q.w = wfn(q.p); q.v = v; } });

  if (L.bedroll) {
    b.sweep((t) => [lerp(-0.17, 0.17, t), C[1] + 0.2, C[2]], (t) => { const r = 0.05 * (t === 0 || t === 1 ? 0 : 1); return [r, r]; }, { nu: 14, nv: 12, c: L.bedroll, c2: tint(L.bedroll, 0.7), k: K.stripe, e: 3, w: B.chest });
  } else {
    b.sweep((t) => { const a = t * Math.PI; return [Math.cos(a) * 0.04, C[1] + 0.165 + Math.sin(a) * 0.04, C[2] + 0.015]; }, () => [0.011, 0.005], { nu: 8, nv: 10, up: (t) => [Math.cos(t * Math.PI), Math.sin(t * Math.PI), 0], shape: rrect(0.6), c: strap, k: K.leather, w: B.chest });
  }

  // shoulder straps
  const off = (L.outfit.vest ? 0.02 : 0.01) + 0.006;
  const sxp = 0.092 * (1 + (body.bulk - 1) * 0.6);
  const onT = (y, x, fr, extra = 0) => {
    const [rx] = body.dims(y);
    const th = Math.asin(Math.pow(clamp(x / (rx + off), 0, 0.97), 1 / 0.86));
    return body.at(y, fr ? th : Math.PI - th, off + extra);
  };
  const topY = 1.172 + (body.bulk - 1) * 0.03;
  const pts = [[0.07, C[1] + 0.13, C[2] + 0.04], onT(1.15, sxp * 0.9, false, 0.004), [sxp, topY + off, -0.005], onT(1.15, sxp, true, 0.004), onT(1.09, sxp * 1.02, true), onT(1.02, sxp * 1.1, true), onT(0.965, sxp * 1.5, true, 0.004), [body.dims(0.925)[0] + off, 0.925, -0.02], [0.11, C[1] - 0.12, C[2] + 0.03]];
  const path = spline(pts);
  b.sweep(path, (t) => [lerp(0.02, 0.012, ss(0.52, 0.62, t)), lerp(0.007, 0.004, ss(0.52, 0.62, t))], {
    nu: 8, nv: b.seg(36, 22), shape: rrect(0.55), up: (t, p) => norm([p[0] * 0.5, (p[1] - 1.07) * 1.3, p[2]]), c: strap, c2: L.strap2 ?? tint(strap, 1.5), k: K.leather, e: 1, mirror: MIR,
    fn: (u, v, q) => { q.w = torsoW(q.p[1]); },
  });
  b.blob(add(path(0.55), [0, 0, 0.007]), [0.018, 0.013, 0.006], { c: metal, k: K.metal, e1: 0.4, nu: 10, nv: 6, w: B.chest, mirror: MIR, line: 0.5 });

  if (L.charm) {
    const a = [0.128, C[1] + 0.05, C[2] - 0.03], e = [0.175, C[1] - 0.0, C[2] - 0.06];
    b.sweep((t) => mix3(a, e, t), () => [0.003, 0.003], { nu: 4, nv: 2, c: 0x333333, w: B.charm, line: 0 });
    b.blob(add(e, [0.004, -0.02, 0]), [0.024, 0.024, 0.024], { c: 0xe03030, c2: 0xf4f4f4, k: K.decal, e: 1, w: B.charm, nu: 16, nv: 10, fn: (u, v, q, l) => { q.u = l[0]; q.v = l[1]; q.g = l[2]; } });
  }
}

// ---------------- small extras ----------------
export function buildExtras(b, body, L) {
  const O = L.outfit;
  const front = (y, x, off) => { const [rx] = body.dims(y); const th = Math.asin(Math.pow(clamp(Math.abs(x) / (rx + off), 0, 0.97), 1 / 0.86)) * Math.sign(x || 1); return body.at(y, th, off); };
  if (L.glasses) {
    const y = HC[1] - 0.04, z = HC[2] + 0.142;
    b.sweep((t) => { const a = t * TAU; return [0.055 + Math.cos(a) * 0.032, y + Math.sin(a) * 0.027, z - 0.012 * Math.max(0, Math.cos(a))]; }, () => [0.0035, 0.0035], { nu: 5, nv: 20, up: [0, 0, 1], c: 0x2a2a30, w: B.head, mirror: {}, line: 0.3 });
    b.sweep((t) => mix3([0.087, y + 0.005, z - 0.012], [0.132, y + 0.005, HC[2]], t), () => [0.003, 0.003], { nu: 4, nv: 2, c: 0x2a2a30, w: B.head, mirror: {}, line: 0 });
    b.sweep((t) => [lerp(-0.024, 0.024, t), y + 0.006 + 0.004 * Math.sin(t * Math.PI), z], () => [0.003, 0.003], { nu: 4, nv: 4, c: 0x2a2a30, w: B.head, line: 0 });
  }
  if (O.tie) {
    b.sweep((t) => front(lerp(1.175, 0.95, t), 0, 0.012), (t) => [t < 0.1 ? 0.014 : lerp(0.01, 0.022, t) * (t > 0.9 ? (1 - t) * 10 : 1), 0.005], { nu: 8, nv: 12, up: [0, 0, 1], c: O.tie, fn: (u, v, q) => (q.w = torsoW(q.p[1])), line: 0.6 });
  }
  if (O.bow) {
    const c = front(1.15, 0, 0.02);
    b.blob(c, [0.012, 0.012, 0.01], { c: O.bow, w: B.chest, nu: 8, nv: 6 });
    b.sweep((t) => add(c, [t * 0.05, -0.005 * t, -0.012 * t]), (t) => [0.008 + 0.016 * Math.sin(t * 2.6), 0.007], { nu: 8, nv: 6, up: [0, 0, 1], c: O.bow, w: B.chest, mirror: {} });
    b.sweep((t) => front(lerp(1.15, 1.07, t), 0.005 + t * 0.02, 0.016), (t) => [0.01 * (1 - t * 0.3), 0.004], { nu: 6, nv: 4, up: [0, 0, 1], c: O.bow, w: B.chest, mirror: {} });
  }
  if (O.pendant) {
    b.sweep((t) => { const s = t * 2 - 1; return front(1.07 + 0.11 * Math.pow(Math.abs(s), 1.5), s * 0.045, 0.01); }, () => [0.0025, 0.0025], { nu: 4, nv: 14, c: 0x303038, w: B.chest, line: 0 });
    b.blob(front(1.06, 0, 0.016), [0.012, 0.017, 0.007], { c: O.pendant, k: K.metal, w: B.chest, nu: 10, nv: 8 });
  }
  if (O.pouch) {
    const p = body.at(0.85, -1.9, 0.04);
    b.blob(p, [0.03, 0.05, 0.06], { c: O.pouch, c2: tint(O.pouch, 0.7), k: K.pack, e: 4, w: B.hips, e1: 0.5, nu: 14, nv: 10 });
  }
  if (O.suspenders) {
    const off = 0.012;
    const path = spline([front(0.89, 0.06, off), front(1.05, 0.065, off), front(1.15, 0.075, off), [0.078, 1.19, 0], body.at(1.12, Math.PI - 0.6, off), body.at(0.89, Math.PI - 0.4, off)]);
    b.sweep(path, () => [0.012, 0.004], { nu: 6, nv: 24, shape: rrect(0.5), up: (t, p) => norm([p[0] * 0.3, p[1] - 1.05, p[2]]), c: O.suspenders, fn: (u, v, q) => (q.w = torsoW(q.p[1])), mirror: {}, line: 0.5 });
  }
  if (O.apronSkirt) {
    const top = 0.93, bot = (O.skirtHem ?? 0.58) + 0.04, [rx0, zf0] = body.dims(0.92), flare = O.skirtFlare ?? 0.09;
    b.grid(16, 10, (u, v, o) => {
      const y = lerp(top, bot, v), t = clamp((0.92 - y) / (0.92 - (O.skirtHem ?? 0.58)));
      const th = (u - 0.5) * 1.9 * (1 - 0.25 * ss(0.8, 1, v));
      const g = 0.03 * ss(0, 0.4, t) + 0.024, gr = Math.pow(t, 0.8);
      o.p = [(rx0 + g + flare * gr) * Math.sin(th), y, (zf0 + g + flare * 0.85 * gr) * Math.cos(th)];
      o.w = hemW(o.p, 0.88, 0.92 - (O.skirtHem ?? 0.58));
    }, { c: O.apronSkirt, in: (p) => [0, p[1], 0], line: 0.5 });
  }
  if (L.ribbon) {
    const c = [0, HC[1] + 0.165, HC[2] + 0.02];
    b.sweep((t) => add(c, [t * 0.09, 0.02 * t, 0]), (t) => [0.01 + 0.025 * Math.sin(t * 2.7), 0.012], { nu: 8, nv: 8, up: [0, 0, 1], c: L.ribbon, w: B.head, mirror: {} });
  }
}
