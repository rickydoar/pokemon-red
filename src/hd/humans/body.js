import { K, clamp, lerp, ss, gauss, TAU, spow, prof, tint } from './geo.js';
import { B, D, MIR } from './rig.js';

// y, half width, front, back
const TORSO = {
  boy: [[0.69, 0.05, 0.03, 0.03], [0.72, 0.105, 0.065, 0.075], [0.77, 0.128, 0.082, 0.092], [0.83, 0.126, 0.084, 0.086], [0.90, 0.116, 0.080, 0.076], [0.97, 0.118, 0.084, 0.078], [1.04, 0.128, 0.092, 0.086], [1.10, 0.136, 0.090, 0.088], [1.138, 0.130, 0.078, 0.082], [1.163, 0.106, 0.062, 0.070], [1.185, 0.075, 0.050, 0.056], [1.20, 0.046, 0.042, 0.046]],
  girl: [[0.69, 0.05, 0.03, 0.03], [0.72, 0.108, 0.064, 0.076], [0.77, 0.132, 0.080, 0.094], [0.83, 0.124, 0.080, 0.084], [0.91, 0.098, 0.072, 0.068], [0.97, 0.104, 0.078, 0.070], [1.035, 0.118, 0.098, 0.078], [1.09, 0.124, 0.086, 0.080], [1.135, 0.124, 0.070, 0.076], [1.162, 0.104, 0.056, 0.064], [1.183, 0.068, 0.046, 0.052], [1.20, 0.042, 0.040, 0.042]],
  man: [[0.69, 0.05, 0.03, 0.03], [0.72, 0.11, 0.07, 0.08], [0.77, 0.134, 0.088, 0.095], [0.83, 0.134, 0.092, 0.09], [0.90, 0.130, 0.094, 0.086], [0.97, 0.134, 0.098, 0.09], [1.04, 0.146, 0.106, 0.098], [1.10, 0.150, 0.102, 0.10], [1.14, 0.142, 0.088, 0.094], [1.168, 0.116, 0.07, 0.08], [1.19, 0.08, 0.056, 0.062], [1.205, 0.05, 0.046, 0.05]],
  athletic: [[0.69, 0.05, 0.03, 0.03], [0.72, 0.108, 0.068, 0.08], [0.77, 0.13, 0.085, 0.094], [0.83, 0.128, 0.088, 0.088], [0.90, 0.122, 0.088, 0.082], [0.97, 0.134, 0.098, 0.09], [1.04, 0.152, 0.112, 0.102], [1.10, 0.158, 0.108, 0.104], [1.14, 0.15, 0.092, 0.098], [1.168, 0.122, 0.072, 0.082], [1.19, 0.082, 0.058, 0.064], [1.205, 0.052, 0.048, 0.052]],
  stout: [[0.69, 0.06, 0.04, 0.04], [0.72, 0.13, 0.09, 0.09], [0.77, 0.158, 0.115, 0.11], [0.84, 0.166, 0.135, 0.112], [0.91, 0.170, 0.148, 0.112], [0.98, 0.168, 0.142, 0.114], [1.05, 0.168, 0.128, 0.116], [1.11, 0.166, 0.114, 0.114], [1.145, 0.154, 0.096, 0.104], [1.172, 0.124, 0.076, 0.086], [1.192, 0.088, 0.06, 0.068], [1.208, 0.056, 0.052, 0.056]],
};

export function torsoW(y) {
  const a = ss(0.82, 0.94, y), c = ss(0.94, 1.06, y);
  return [[B.hips, 1 - a], [B.spine, a * (1 - c)], [B.chest, c]];
}

export function makeBody(L) {
  const P = prof(TORSO[L.build || 'boy']);
  const tmp = [0, 0, 0];
  const bulk = { boy: 1, girl: 0.9, man: 1.15, athletic: 1.2, stout: 1.38 }[L.build || 'boy'];
  // th 0 = front
  const at = (y, th, off = 0) => {
    const [rx, zf, zb] = P(y, tmp);
    const s = Math.sin(th), c = Math.cos(th);
    const e = 0.86;
    let x = (rx + off) * spow(s, e);
    let z = (c >= 0 ? zf + off : zb + off) * spow(c, e);
    if (L.build === 'girl' && c > 0) z += 0.008 * gauss(y - 1.035, 0.035) * gauss(Math.abs(x) - 0.05, 0.04);
    // spine groove
    if (c < 0) z += 0.002 * gauss(x, 0.03) * ss(0.9, 1.0, y) * ss(1.16, 1.1, y);
    return [x, y, z];
  };
  const dims = (y) => P(y, [0, 0, 0]);
  return { at, dims, bulk, top: TORSO[L.build || 'boy'].at(-1)[0] };
}

// A shell over the torso between y0 and y1. th0(y) gives the front opening half angle.
export function shell(b, body, y0, y1, off, o = {}) {
  const open = o.open;
  const nu = o.nu ?? b.seg(32, 20), nv = o.nv ?? b.seg(Math.max(4, (y1 - y0) * 60), 3);
  const lip = o.lip ?? 0.008;
  // rows: inner lip, then surface, then top lip
  const rows = [];
  if (o.lipB !== false) rows.push([0, -lip, 0.004], [0, -lip * 0.3, -0.002]);
  for (let j = 0; j <= nv; j++) rows.push([j / nv, 0, 0]);
  if (o.lipT) rows.push([1, -lip * 0.3, 0.002], [1, -lip, -0.004]);
  const cols = [];
  if (open) { cols.push([0, -lip, -0.03]); for (let i = 0; i <= nu; i++) cols.push([i / nu, 0, 0]); cols.push([1, -lip, 0.03]); }
  b.grid(open ? cols.length - 1 : nu, rows.length - 1, (u, v, q, i, j) => {
    const [t, dy, dyoff] = rows[j];
    let th, dx = 0;
    const yb = lerp(y0, y1, t);
    if (open) {
      const [s, d, da] = cols[i]; dx = d;
      const a0 = open(yb);
      th = lerp(a0, TAU - a0, s) + da;
    } else th = u * TAU + Math.PI;
    let y = yb + dyoff;
    const of = (typeof off === 'function' ? off(yb, th, t) : off) + Math.min(dx, dy);
    q.p = body.at(y, th, of);
    q.u = open ? Math.atan2(Math.sin(th), Math.cos(th)) : th - TAU; q.v = y;
    q.w = o.wfn ? o.wfn(q.p) : torsoW(y);
    if (dx < 0 || dy < 0) { q.c = tint(o.c, 0.6); q.ao = 0.7; }
    if (o.fn) o.fn(q, y, th, t, dx < 0 || dy < 0);
  }, { wrap: !open, in: (p) => [0, p[1], 0], ...o });
}

// ---------- limbs ----------
// Limb axis for the left side. t along the limb measured by y.
export function limb(b, cx, y0, y1, rad, o = {}) {
  // rad(y) -> [rx, rz, dz, dx]
  const nu = o.nu ?? b.seg(16, 10), nv = o.nv ?? b.seg(Math.max(4, Math.abs(y1 - y0) * 70), 4);
  const rows = [];
  const lip = o.lip ?? 0.01;
  if (o.capT) rows.push([y1 + o.capT * 0.9, 0.0], [y1 + o.capT * 0.75, 0.45], [y1 + o.capT * 0.45, 0.8]);
  if (o.lipT) rows.push([y1 - 0.01, -1]);
  for (let j = 0; j <= nv; j++) rows.push([lerp(y1, y0, j / nv), 1]);
  if (o.lipB) rows.push([y0 - 0.003, 0.97], [y0 - 0.002, -0.5], [y0 + 0.02, -1]);
  if (o.capB) rows.push([y0 - o.capB * 0.5, 0.75], [y0 - o.capB * 0.85, 0.4], [y0 - o.capB, 0]);
  b.grid(nu, rows.length - 1, (u, v, q, i, j) => {
    const [y, s] = rows[j];
    const th = u * TAU + Math.PI; // seam at back; th=0 front, +pi/2 outer
    const r = rad(clamp(y, y0, y1), th);
    let k = s, d = 0;
    if (s < 0) { k = 1; d = lip * s; q.c = tint(o.c, 0.55); q.ao = 0.6; q.k = K.cloth; }
    const e = o.ex ?? 1;
    let rx = Math.max(0, r[0] * k + d), rz = Math.max(0, r[1] * k + d);
    q.p = [cx + (r[3] || 0) + rx * spow(Math.sin(th), e), y, (r[2] || 0) + rz * spow(Math.cos(th), e)];
    q.u = th - TAU; q.v = y;
    q.w = o.wfn(y, q.p);
    if (o.fn) o.fn(q, y, th, s < 0);
  }, { wrap: true, mirror: MIR, in: (p) => { const r = rad(clamp(p[1], y0, y1), 0); return [cx + (r[3] || 0), clamp(p[1], y0 + 0.01, y1 - 0.01), r[2] || 0]; }, ...o });
}

export function armW(y, p) {
  const f = ss(D.elbowY + 0.035, D.elbowY - 0.035, y);
  const h = ss(D.wristY + 0.015, D.wristY - 0.015, y);
  const top = ss(D.shY - 0.07, D.shY + 0.03, y);
  const inner = p ? ss(D.shX + 0.03, D.shX - 0.04, p[0]) : 0.5;
  const ch = top * (0.25 + 0.45 * inner);
  return [[B.chest, ch * 0.6], [B.clavL, ch * 0.4], [B.armL, (1 - f) * (1 - ch)], [B.foreL, f * (1 - h)], [B.handL, h]];
}
export function legW(y, p) {
  const k = ss(D.kneeY + 0.05, D.kneeY - 0.05, y);
  const f = ss(D.ankleY + 0.03, D.ankleY - 0.01, y) * 0.6;
  const hp = ss(D.thighY - 0.08, D.thighY + 0.06, y);
  return [[B.hips, hp], [B.thighL, (1 - k) * (1 - hp)], [B.shinL, k * (1 - f)], [B.footL, f]];
}

const ARM = prof([[0.70, 0.021, 0.025], [0.74, 0.023, 0.027], [0.80, 0.029, 0.032], [0.86, 0.034, 0.036], [0.915, 0.032, 0.033], [0.97, 0.035, 0.037], [1.04, 0.038, 0.040], [1.10, 0.042, 0.045], [1.135, 0.040, 0.044]]);
const LEG = prof([[0.08, 0.030, 0.034, -0.004], [0.14, 0.031, 0.035, -0.006], [0.22, 0.038, 0.042, -0.010], [0.31, 0.047, 0.052, -0.012], [0.38, 0.044, 0.047, -0.004], [0.425, 0.045, 0.048, 0.004], [0.50, 0.052, 0.056, 0.004], [0.60, 0.062, 0.068, 0.002], [0.70, 0.068, 0.076, 0.0], [0.78, 0.066, 0.078, 0.0]]);

const TROUSER = prof([[0.10, 0.050, 0.054], [0.2, 0.050, 0.055], [0.32, 0.054, 0.059], [0.425, 0.054, 0.058], [0.55, 0.064, 0.070], [0.68, 0.072, 0.080], [0.8, 0.070, 0.080]]);

export function buildBody(b, L) {
  const body = makeBody(L), k = body.bulk;
  const skin = L.skin;
  const O = L.outfit;

  // neck
  b.grid(b.seg(18, 12), 8, (u, v, o) => {
    const th = u * TAU, y = lerp(1.14, 1.33, v), r = (0.040 + 0.012 * ss(1.21, 1.15, y)) * (L.build === 'girl' ? 0.88 : k > 1 ? 1 + (k - 1) * 0.8 : 1);
    o.p = [r * Math.sin(th), y, r * 1.02 * Math.cos(th) - 0.008 + (v * 0.006)];
    o.w = [[B.chest, ss(1.21, 1.16, y)], [B.neck, 1 - ss(1.21, 1.16, y) - ss(1.24, 1.30, y)], [B.head, ss(1.24, 1.30, y)]];
    o.e = ss(1.215, 1.25, y) * 0.9; // cast shadow from chin
    o.ao = 0.9;
  }, { c: skin, k: K.skin, wrap: true, in: (p) => [0, p[1], 0] });

  // ---- base torso (shirt) ----
  const shirtY0 = O.shirtHem ?? 0.80;
  shell(b, body, shirtY0, body.top, (y, th, t) => 0.004 + (O.loose ?? 0.006) * ss(1.0, 0.82, y), {
    c: O.shirt, c2: O.shirt2 ?? O.shirt, k: O.shirtK ?? K.torso, e: O.shirtPat ?? 0, f: shirtY0, g: O.shirtG ?? 0,
    fn: (q, y) => { q.ao = 1 - 0.2 * ss(1.17, 1.2, y); },
  });

  if (shirtY0 > 0.9) shell(b, body, 0.87, shirtY0 + 0.03, -0.002, { c: skin, k: K.skin, lipB: false, nv: 6, fn: (q, y) => { q.ao = 1 - 0.25 * ss(shirtY0 - 0.03, shirtY0, y); } });

  // ---- pelvis ----
  const pelC = O.pants;
  shell(b, body, 0.69, O.waist ?? 0.90, 0.0, { c: pelC, c2: O.pants2 ?? tint(pelC, 1.35), k: O.pantsK ?? K.cloth, lipB: false, e: O.pantsK === K.limb ? (O.pantsE ?? 0) + 10 : 1, nv: b.seg(10, 6), nu: b.seg(28, 18),
    wfn: (p) => { const f = 0.5 * ss(0.80, 0.70, p[1]) * ss(0.0, 0.08, Math.abs(p[0])); return [[B.hips, 1 - f], [p[0] > 0 ? B.thighL : B.thighR, f]]; } });
  // close the crotch
  b.blob([0, 0.715, 0], [0.07, 0.03, 0.05], { c: pelC, w: B.hips, nu: 12, nv: 6, line: 0 });

  // ---- legs ----
  const lx = D.legX;
  const legR = (y, extra = 0) => { const r = LEG(y); return [r[0] * k + extra, r[1] * k + extra, r[2], (k - 1) * 0.03]; };
  const legEnd = O.legEnd ?? 0.13; // where trousers stop
    if (legEnd < 0.7 && !O.bareLegs) {
    limb(b, lx, legEnd, 0.80, (y, th) => {
      const r = LEG(y);
      const tr = TROUSER(y);
      const fit = O.fit ?? 1;
      let rx = lerp(r[0] + 0.004, tr[0] + (O.cuffAdd ?? 0) * ss(0.5, 0.15, y), fit) * k, rz = lerp(r[1] + 0.004, tr[1] + (O.cuffAdd ?? 0) * ss(0.5, 0.15, y), fit) * k;
      if (O.short) { const f = (O.shortFlare ?? 0.012) * ss(0.75, legEnd, y); rx += f; rz += f; }
      if (O.baggy) { const f = O.baggy * ss(0.78, 0.6, y) * (O.taper ? ss(legEnd, legEnd + 0.12, y) : 1); rx += f; rz += f; }
      const fold = (0.004 * Math.sin(y * 60 + th * 1.5) * gauss(y - D.kneeY, 0.05) + 0.005 * Math.sin(y * 75 + th * 1.2) * gauss(y - legEnd - 0.05, 0.045)) * (O.folds ?? 1);
      const tuck = ss(0.72, 0.81, y);
      rx = rx + fold - tuck * 0.016; rz = rz + fold - tuck * 0.012;
      return [rx, rz, r[2] * 0.7, (k - 1) * 0.03 - tuck * 0.012];
    }, { c: O.pants, c2: O.pants2 ?? tint(O.pants, 1.35), k: O.pantsK ?? K.cloth, wfn: legW, lipB: true, lip: 0.012, nv: b.seg(L.hero || !L.cast ? 34 : Math.min(30, 8 + (0.8 - legEnd) * 40), 14), nu: b.seg(18, 12), e: O.pantsE ?? 0, f: legEnd,
      fn: (q, y) => { q.ao = 1 - 0.25 * ss(0.66, 0.74, y) * ss(lx, lx - 0.06, q.p[0]); } });
    if (O.roll) limb(b, lx, legEnd - 0.005, legEnd + 0.04, (y) => { const tr = TROUSER(y); const f = (O.short ? (O.shortFlare ?? 0.012) : 0) + 0.007 + (O.cuffAdd ?? 0) + (O.baggy ?? 0); return [tr[0] * k + f, tr[1] * k + f, LEG(y)[2] * 0.7, (k - 1) * 0.03]; }, { c: O.roll, k: K.cloth, wfn: legW, lipB: true, lipT: true, lip: 0.014, nv: 2, nu: b.seg(18, 12) });
  }
  const skinTop = O.bareLegs ? 0.78 : legEnd + 0.03;
  if (skinTop > 0.16) {
    limb(b, lx, 0.09, skinTop, (y) => legR(y), { c: skin, k: K.skin, wfn: legW, fn: (q, y) => { q.ao = 1 - 0.3 * ss(skinTop - 0.07, skinTop - 0.02, y); } });
  }
  if (O.socks) {
    const st = O.sockTop ?? 0.2;
    limb(b, lx, 0.09, st, (y) => legR(y, 0.004 + 0.002 * ss(st - 0.03, st - 0.02, y)), { c: O.socks, c2: O.socks2 ?? O.socks, k: K.knit, wfn: legW, lipT: true, lip: 0.006, f: st });
  }
  if (O.bootTop) {
    const st = O.bootTop;
    limb(b, lx, 0.1, st, (y) => legR(y, 0.016 + 0.012 * ss(0.15, st, y)), { c: O.bootC ?? O.shoe, c2: O.boot2 ?? O.shoe2 ?? tint(O.shoe, 0.8), k: K.limb, e: 6, wfn: legW, lipT: true, lip: 0.014, f: st, nv: b.seg(10, 6) });
  }

  // ---- arms ----
  const ax = D.shX + (L.armOut ?? 0);
  const mus = L.muscle ?? 0;
  const armR = (y, extra = 0) => { const r = ARM(y), m = mus * (0.008 * gauss(y - 1.01, 0.05) + 0.006 * gauss(y - 0.86, 0.04) + 0.006 * gauss(y - 1.11, 0.04)); return [r[0] * k + extra + m, r[1] * k + extra + m, 0, 0]; };
  body.armR = armR; body.ax = ax; body.legR = legR;
  const sl = O.sleeve ?? 1.0; // y where sleeve ends
  limb(b, ax, D.wristY - 0.01, Math.min(1.135, sl + 0.04), (y) => armR(y), { c: skin, k: K.skin, wfn: armW, capT: sl > 1.1 ? 0.04 : 0, fn: (q, y) => { q.ao = 1 - 0.3 * ss(sl - 0.05, sl, y); } });
  if (sl < 1.12) {
    const sc = O.sleeveC ?? O.shirt;
    limb(b, ax, sl, 1.135, (y, th) => {
      const r = armR(y, (O.sleeveLoose ?? 0.009) + (O.flare ?? 0.006) * ss(sl + 0.08, sl, y) + (O.puff ?? 0) * Math.sin(clamp((1.14 - y) / (1.14 - sl)) * Math.PI));
      const fold = 0.003 * Math.sin(y * 80 + th * 1.3) * gauss(y - D.elbowY, 0.05);
      const tk = ss(1.08, 1.14, y); return [r[0] + fold - tk * 0.006, r[1] + fold - tk * 0.004, 0, -0.022 * tk];
    }, { c: sc, c2: O.sleeve2 ?? sc, k: O.sleeveK ?? K.cloth, wfn: armW, capT: 0.036, lipB: true, lip: 0.012, f: sl, e: O.sleeveE ?? 2 });
    if (O.cuffC) limb(b, ax, sl - 0.004, sl + (O.cuffH ?? 0.03), (y) => armR(y, (O.sleeveLoose ?? 0.009) + (O.flare ?? 0.006) + 0.004), { c: O.cuffC, k: K.knit, wfn: armW, lipB: true, lipT: true, lip: 0.01, nv: 3, f: sl });
  }
  if (O.gloveTop) limb(b, ax, D.wristY - 0.01, O.gloveTop, (y) => armR(y, 0.005 + (O.gauntlet ?? 0.004) * ss(D.wristY + 0.02, O.gloveTop, y)), { c: O.glove, c2: O.glove2 ?? tint(O.glove, 0.8), k: K.limb, e: 6, wfn: armW, lipT: true, lip: 0.01, f: O.gloveTop, nv: 5 });
  if (O.wrist) limb(b, ax, D.wristY + 0.015, D.wristY + 0.06, (y) => armR(y, 0.006), { c: O.wrist, k: K.knit, wfn: armW, lipB: true, lipT: true, lip: 0.008, nv: 3 });

  buildHand(b, ax, L, k);
  buildShoe(b, lx + (k - 1) * 0.03, L);
  return body;
}

function buildHand(b, ax, L, k) {
  const c = L.outfit.glove ?? L.skin, s = 1.15 * (1 + (k - 1) * 0.5);
  const wy = D.wristY, ky = D.knuckleY;
  const kind = L.outfit.glove ? K.cloth : K.skin;
  const fc = L.outfit.fingerless ? L.skin : c, fk = L.outfit.fingerless ? K.skin : kind;
  // palm: thickness in x, width in z. Palm faces -x.
  const palm = prof([[ky - 0.012, 0.010, 0.030], [ky, 0.014, 0.036], [ky + 0.03, 0.017, 0.037], [wy - 0.015, 0.018, 0.030], [wy + 0.01, 0.019, 0.023]]);
  b.grid(b.seg(14, 10), 8, (u, v, o) => {
    const y = lerp(ky - 0.016, wy + 0.012, v), th = u * TAU;
    const r = palm(y), cap = v === 0 ? 0 : 1;
    o.p = [ax + r[0] * s * cap * spow(Math.cos(th), 0.8), y, r[1] * s * cap * spow(Math.sin(th), 0.8)];
    o.w = [[B.foreL, ss(wy - 0.01, wy + 0.015, y)], [B.handL, ss(wy + 0.015, wy - 0.01, y)]];
  }, { c, k: kind, wrap: true, mirror: MIR, in: [ax, (wy + ky) / 2, 0] });
  const lens = [0.05, 0.056, 0.052, 0.042];
  for (let i = 0; i < 4; i++) {
    const z = (0.027 - i * 0.018) * s, l = lens[i] * s, r = 0.0105 * s;
    const bone = i === 0 ? B.idxL : B.fingL;
    b.sweep((t) => [ax - 0.016 * t * t, ky + 0.012 - t * (l + 0.012), z * (1 + 0.12 * t)], (t) => { const e = t > 0.82 ? Math.sqrt(Math.max(0, 1 - ((t - 0.82) / 0.18) ** 2)) : 1; return [r * e * (1 - 0.15 * t), r * e * (1 - 0.15 * t)]; },
      { nu: 6, nv: 6, up: [1, 0, 0], c: fc, k: fk, mirror: MIR, line: 0.6, fn: (u, v, o) => { const f = ss(0.05, 0.3, v); o.w = [[B.handL, 1 - f], [bone, f]]; } });
  }
  b.sweep((t) => [ax - 0.006 - 0.016 * t, wy - 0.018 - 0.052 * t * s, 0.022 * s + 0.03 * t * s], (t) => { const e = t > 0.8 ? Math.sqrt(Math.max(0, 1 - ((t - 0.8) / 0.2) ** 2)) : 1; const r = 0.0125 * s * e * (1 - 0.2 * t); return [r, r]; },
    { nu: 8, nv: 7, up: [1, 0, 0], c: fc, k: fk, mirror: MIR, line: 0.6, fn: (u, v, o) => { const f = ss(0.1, 0.4, v); o.w = [[B.handL, 1 - f], [B.thumbL, f]]; } });
}

function buildShoe(b, x, L) {
  const O = L.outfit, style = O.shoeStyle ?? 'sneaker';
  const low = style === 'flat' || style === 'sandal' || style === 'loafer' || style === 'mary';
  const c = style === 'sandal' ? L.skin : O.shoe;
  const hi = style === 'boot' ? 0.17 : style === 'high' ? 0.145 : low ? 0.075 : 0.115;
  const sc = (low ? 0.92 : 1.08) * (O.shoeK ?? 1);
  // z, half width, top height
  const S = prof([[-0.068, 0.0, 0.05], [-0.062, 0.026, 0.085], [-0.045, 0.040, hi], [-0.01, 0.045, hi], [0.03, 0.047, hi * 0.97], [0.065, 0.050, Math.min(hi, 0.105)], [0.10, 0.053, 0.078], [0.135, 0.051, 0.066], [0.165, 0.040, 0.058], [0.182, 0.022, 0.048], [0.188, 0.0, 0.035]]);
  const soleH = style === 'flat' ? 0.016 : low ? 0.024 : 0.03;
  const wfn = (z) => { const t = ss(0.08, 0.13, z); return [[B.footL, 1 - t], [B.toeL, t]]; };
  const zs = (v) => lerp(-0.068, 0.188, 0.5 - 0.5 * Math.cos(v * Math.PI));
  const spring = (z) => 0.012 * ss(0.11, 0.19, z);
  // upper
  b.grid(b.seg(20, 12), b.seg(18, 10), (u, v, o) => {
    const z = zs(v), [w, h] = S(z);
    const a = u * TAU; // a=0 top
    const ca = Math.cos(a), sa = Math.sin(a);
    const top = Math.max(h, soleH + 0.01);
    const yy = ca > 0 ? soleH * 0.8 + (top - soleH * 0.8) * spow(ca, 0.75) : soleH * 0.8 + 0.01 * ca;
    const narrow = ca > 0 ? 1 - 0.18 * ca * ca * ss(0.08, 0.02, z) : 1;
    const xx = w * spow(sa, 0.8) * narrow;
    o.p = [x + xx * sc, yy + spring(z), z * sc];
    o.u = a; o.v = z;
    o.e = yy; o.f = style === 'sneaker' || style === 'high' ? 0 : style === 'boot' ? 1 : style === 'sandal' ? 3 : style === 'loafer' ? 4 : style === 'mary' ? 5 : 2;
    o.w = wfn(z);
  }, { c, c2: style === 'sandal' ? O.shoe : O.shoe2 ?? 0xf2efe8, k: K.shoe, wrap: true, mirror: MIR, g: hi, in: (p) => [x, 0.045, clamp(p[2], -0.03, 0.15)] });
  // sole: outline ring
  const outline = (u) => {
    const a = u * TAU; const z = 0.06 - 0.128 * Math.cos(a);
    const w = S(clamp(z, -0.0675, 0.1875))[0];
    return [Math.sign(Math.sin(a)) * w, z];
  };
  const ring = [[-0.03, 0], [-0.004, 0], [0.004, 0.004], [0.005, soleH * 0.5], [0.004, soleH - 0.003], [-0.002, soleH + 0.002], [-0.03, soleH]];
  b.grid(b.seg(32, 20), ring.length - 1, (u, v, o, i, j) => {
    const [ox, z] = outline(u); const [d, y] = ring[j];
    let px = ox, pz = z;
    if (d < -0.02) { px = 0; pz = lerp(0.06, z, 0.5); } else { const dz = (z - 0.06) / 0.128; px = ox + Math.sign(ox) * d * (1 - Math.abs(dz) ** 6); pz = z + dz * d * Math.abs(dz) ** 4; }
    o.p = [x + px * sc, y + spring(z), pz * sc]; o.v = y / soleH; o.u = u;
    o.w = wfn(z);
  }, { c: O.sole ?? 0xf0ece4, c2: O.sole2 ?? 0x8a8690, k: K.sole, wrap: true, mirror: MIR, in: (p) => [x, soleH / 2, clamp(p[2], 0, 0.1)] });
  // collar
  if (!low && !O.bootTop) {
    b.grid(b.seg(18, 12), 8, (u, v, o) => {
      const a = u * TAU, r = v * TAU;
      const R = 0.036 + 0.011 * Math.cos(r);
      o.p = [x + R * Math.sin(a) * sc, hi - 0.004 + 0.011 * Math.sin(r) - 0.006 * Math.cos(a), (-0.008 + R * 1.1 * Math.cos(a)) * sc];
    }, { c: O.collarC ?? tint(c, 0.8), k: K.cloth, w: B.footL, wrap: true, wrapV: true, mirror: MIR, line: 0.5, in: (p, v, u) => [x + 0.036 * Math.sin(u * TAU) * sc, hi - 0.004, (-0.008 + 0.04 * Math.cos(u * TAU)) * sc] });
  }
}
