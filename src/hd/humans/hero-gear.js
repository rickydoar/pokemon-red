import { K, clamp, lerp, ss, gauss, TAU, spow, mad, norm, prof, prof1, tint, spline, rrect, rotX, rotY } from './geo.js';
import { B, D, MIR } from './rig.js';
import { shell, torsoW, armW, legW } from './body.js';
import { hemW, buildCollar } from './gear.js';
import { HK, P } from './hero-paint.js';

const PI = Math.PI;
export const paint = (name, c, c2 = c, o = {}) => { if (!P[name]) throw new Error('unknown hero pattern ' + name); return { c, c2, k: HK, e: P[name], ...o }; };
const ARM = prof([[0.70, 0.021, 0.025], [0.74, 0.023, 0.027], [0.80, 0.029, 0.032], [0.86, 0.034, 0.036], [0.915, 0.032, 0.033], [0.97, 0.035, 0.037], [1.04, 0.038, 0.040], [1.10, 0.042, 0.045], [1.135, 0.040, 0.044]]);
const LEG = prof([[0.08, 0.030, 0.034, -0.004], [0.14, 0.031, 0.035, -0.006], [0.22, 0.038, 0.042, -0.010], [0.31, 0.047, 0.052, -0.012], [0.38, 0.044, 0.047, -0.004], [0.425, 0.045, 0.048, 0.004], [0.50, 0.052, 0.056, 0.004], [0.60, 0.062, 0.068, 0.002], [0.70, 0.068, 0.076, 0.0], [0.78, 0.066, 0.078, 0.0]]);
const TROUSER = prof([[0.10, 0.050, 0.054], [0.2, 0.050, 0.055], [0.32, 0.054, 0.059], [0.425, 0.054, 0.058], [0.55, 0.064, 0.070], [0.68, 0.072, 0.080], [0.8, 0.070, 0.080]]);

const ARMS = new Set(['armL', 'foreL', 'handL', 'fingL', 'idxL', 'thumbL', 'armR', 'foreR', 'handR', 'fingR', 'idxR', 'thumbR', 'prop'].map((n) => B[n]));
const LEGS = new Set(['thighL', 'shinL', 'footL', 'toeL', 'thighR', 'shinR', 'footR', 'toeR'].map((n) => B[n]));
const HEADS = new Set(['head', 'hairB', 'hairT', 'hairF', 'hairL', 'hairR', 'hairX'].map((n) => B[n]));

// Garment builders bound to one character.
export function gearKit(b, body, L) {
  const O = L.outfit, k = body.bulk, ax = body.ax, mus = L.muscle ?? 0;
  const thAt = (y, x, off) => { const [rx] = body.dims(y); return Math.asin(Math.pow(clamp(Math.abs(x) / (rx + off), 0, 0.97), 1 / 0.86)) * Math.sign(x || 1); };
  const front = (y, x, off = 0.012) => body.at(y, thAt(y, x, off), off);
  const rear = (y, x, off = 0.012) => body.at(y, PI - thAt(y, x, off), off);
  const armR = (y, e = 0) => { const r = ARM(y), m = mus * (0.008 * gauss(y - 1.01, 0.05) + 0.006 * gauss(y - 0.86, 0.04) + 0.006 * gauss(y - 1.11, 0.04)); return [r[0] * k + e + m, r[1] * k + e + m, 0, 0]; };
  const legR = (y, e = 0) => { const r = LEG(y); return [r[0] * k + e, r[1] * k + e, r[2], (k - 1) * 0.03]; };
  const pantR = (y, e = 0) => {
    const r = LEG(y), tr = TROUSER(y), fit = O.fit ?? 1, end = O.legEnd ?? 0.13;
    let rx = lerp(r[0] + 0.004, tr[0] + (O.cuffAdd ?? 0) * ss(0.5, 0.15, y), fit) * k, rz = lerp(r[1] + 0.004, tr[1] + (O.cuffAdd ?? 0) * ss(0.5, 0.15, y), fit) * k;
    let f = e; if (O.short) f += 0.012 * ss(0.75, end, y);
    if (O.baggy) f += O.baggy * ss(0.78, 0.6, y) * (O.taper ? ss(end, end + 0.12, y) : 1);
    return [rx + f, rz + f, r[2] * 0.7, (k - 1) * 0.03];
  };

  // Tube around the left limb, mirrored. rad(y, th) -> [rx, rz, dz, dx].
  function tube(cx, y0, y1, rad, wfn, o = {}) {
    const nu = o.nu ?? b.seg(18, 12), nv = o.nv ?? b.seg(Math.max(3, (y1 - y0) * 60), 3), lip = o.lip ?? 0.01;
    const rows = [];
    if (o.capT) rows.push([y1 + o.capT * 0.9, 0], [y1 + o.capT * 0.75, 0.45], [y1 + o.capT * 0.45, 0.8]);
    else if (o.lipT !== false) rows.push([y1 - 0.01, -1], [y1 + 0.002, 0.98]);
    for (let j = 0; j <= nv; j++) rows.push([lerp(y1, y0, j / nv), 1]);
    if (o.lipB !== false) rows.push([y0 - 0.003, 0.97], [y0 - 0.002, -0.5], [y0 + (o.deep ?? 0.02), -1]);
    b.grid(nu, rows.length - 1, (u, v, q, i, j) => {
      const [y, s] = rows[j], th = u * TAU + PI, r = rad(clamp(y, y0, y1), th);
      let kk = s, d = 0;
      if (s < 0) { kk = 1; d = lip * s; q.c = o.inner ?? tint(o.c, 0.55); q.ao = 0.6; q.k = K.cloth; }
      const ex = o.ex ?? 1;
      q.p = [cx + (r[3] || 0) + Math.max(0, r[0] * kk + d) * spow(Math.sin(th), ex), y, (r[2] || 0) + Math.max(0, r[1] * kk + d) * spow(Math.cos(th), ex)];
      q.u = th - TAU; q.v = y; q.w = wfn(y, q.p);
      if (o.fn) o.fn(q, y, th - TAU, s < 0);
    }, { wrap: true, mirror: MIR, f: y0, ...o, in: (p) => { const r = rad(clamp(p[1], y0, y1), 0); return [cx + (r[3] || 0), clamp(p[1], y0 + 0.01, Math.max(y0 + 0.01, y1 - 0.01)), r[2] || 0]; } });
  }
  const armTube = (y0, y1, e, o = {}) => tube(ax, y0, y1, (y, th) => armR(y, typeof e === 'function' ? e(y, th) : e), armW, o);
  const legTube = (y0, y1, e, o = {}) => tube(D.legX, y0, y1, (y, th) => (o.over ? pantR : legR)(y, typeof e === 'function' ? e(y, th) : e), legW, o);

  // Wide hanging sleeve (kimono, robe) worn over the body's own sleeve. The pouch drops toward -Z, which hangs down when the forearm is raised.
  function wideSleeve(y0, o = {}) {
    const { drop = 0.1, loose = 0.014, flare = 0.02, ...m } = o;
    const wfn = (y, p) => { const w = armW(y, p), hang = ss(-0.05, -0.14, p[2]) * 0.5; return hang > 0 ? w.map(([i, x]) => [i, x * (1 - hang)]).concat([[B.armL, hang]]) : w; };
    tube(ax, y0, 1.135, (y, th) => {
      const t = clamp((1.135 - y) / (1.135 - y0)), r = armR(y, loose * ss(1.14, 1.06, y) + 0.014 + flare * t * t), tk = ss(1.06, 1.14, y);
      const pouch = drop * ss(0.15, 0.8, t) * (1 - 0.2 * ss(0.85, 1, t)), back = Math.max(0, -Math.cos(th));
      return [r[0] - 0.3 * r[0] * back * ss(0, 0.08, pouch), r[1] + (Math.cos(th) < 0 ? pouch : 0), 0, -0.022 * tk];
    }, wfn, { capT: 0.045, lip: 0.014, deep: 0.06, nv: b.seg(18, 10), nu: b.seg(20, 14), f: y0, ...m });
  }

  // Flat emblem plate facing +Z.
  function mark(c, r, name, c1, c2, o = {}) {
    const ry = rotY(o.yaw ?? 0), rx = rotX(o.pitch ?? 0), tall = o.tall ?? 1, e = o.sq ? 0.3 : 1;
    b.blob(c, [r, r * tall, o.d ?? r * 0.25], { ...paint(name, c1, c2), w: o.w ?? B.chest, nu: o.nu ?? 16, nv: o.nv ?? 10, e1: e, e2: e, ph: PI / 2, line: o.line ?? 0.5, mirror: o.mirror,
      rot: (p) => ry(rx(p)), fn: (u, v, q, l) => { q.u = l[0] / r; q.v = l[1] / (r * tall); } });
  }
  const ball = (c, r, top = 0xe03030, yaw = 0, w = B.hips) => b.blob(c, [r, r, r], { c: top, c2: 0xf4f4f4, k: K.decal, e: 1, w, nu: 14, nv: 10, rot: rotY(yaw + PI), line: 0.6, fn: (u, v, q, l) => { const s = 0.026 / r; q.u = l[0] * s; q.v = l[1] * s; q.g = l[2]; } });
  const box = (c, r, col, o = {}) => b.blob(c, r, { c: col, w: o.w ?? torsoW(c[1]), e1: 0.4, nu: 12, nv: 8, ...o });

  // Closed band around the torso.
  const band = (y0, y1, off, o) => shell(b, body, y0, y1, off, { lipT: true, lip: 0.012, nv: 3, f: y0, ...o });

  // A body that continues below the hips as a flared skirt, for coats and jackets.
  function drape(bot, flare = 0.3, o = {}) {
    const y0 = o.from ?? 0.84, wave = o.wave ?? 0.015;
    return { at: (y, th, off) => {
      if (y >= y0) return body.at(y, th, off);
      const t = (y0 - y) / (y0 - bot), p0 = body.at(y0, th, off), g = 1 + flare * Math.pow(t, o.pow ?? 1) + wave * Math.sin(th * 9) * t;
      return [p0[0] * g, y, p0[2] * (g + (o.deep ?? 0.15) * t)];
    } };
  }
  const coatW = (bot, legs = 0.85) => (p) => {
    if (p[1] > 0.84) return torsoW(p[1]);
    const w = hemW(p, 0.82, Math.max(0.12, 0.82 - bot)), f = ss(0.82, 0.66, p[1]) * ss(-0.06, 0.06, p[2]) * legs;
    return [...w.map(([i, x]) => [i, x * (1 - f)]).sort((a, c) => c[1] - a[1]).slice(0, 3), [p[0] > 0 ? B.thighL : B.thighR, f]];
  };

  // Tailored jacket. open: half angle of the front gap below the button; vee: gap at the neck.
  function jacket(o) {
    const bot = o.bot ?? 0.74, top = o.top ?? 1.19, off = o.off ?? 0.016, btn = o.btn ?? 0.97, gap = o.gap ?? 0.08, vee = o.vee ?? 0.75;
    const open = prof1([[bot - 0.01, gap + (o.cut ?? 0.15)], [Math.min(0.86, btn - 0.08), gap], [btn, gap], [top, vee]]);
    const S = drape(bot, o.flare ?? 0.12, { deep: 0.08, wave: o.wave ?? 0.004 });
    const pad = o.pad ?? 0.006;
    const offF = (y, th) => off + pad * ss(1.06, 1.13, y) * Math.abs(Math.sin(th)) + (o.waist ? -o.waist * gauss(y - 0.93, 0.06) : 0);
    shell(b, S, bot, top, offF, { ...o.m, f: bot, open: (y) => open(y), nu: b.seg(40, 24), nv: b.seg(Math.max(14, (top - bot) * 50), 10), lip: 0.012, wfn: coatW(bot),
      fn: (q, y, th) => { q.g = Math.min(th, TAU - th) - open(y); } });
    if (o.lapel !== false) {
      const lw = o.lapelW ?? 0.42;
      b.grid(6, 14, (u, v, q) => {
        const y = lerp(btn, 1.185, v), a = open(y);
        // notched lapel
        const notch = v > 0.78 ? 0.55 + 0.3 * ss(0.78, 0.9, v) : 1;
        const wdt = lw * Math.pow(Math.min(1, v / 0.78), 0.8) * notch * (1 - 0.5 * ss(0.92, 1, v)) + 0.01;
        const th = a + u * wdt - 0.01;
        q.p = body.at(y, th, offF(y, th) + 0.006 + 0.006 * (1 - u)); q.w = torsoW(y);
      }, { c: o.lapel ?? tint(o.m.c, 0.85), k: K.cloth, mirror: MIR, in: (p) => [0, p[1], 0], line: 0.7 });
    }
    if (o.collar !== false) buildCollar(b, body, o.collar ?? o.lapel ?? o.m.c, { h: o.collarH ?? 0.035, open: 0.6, off: 0.006 });
    return { at: (y, th, e = 0) => S.at(y, th, offF(y, th) + e), open };
  }

  // Closed skirt from `top` to `bot`. shape(t) gives extra radius; folds ripple the cloth.
  function skirt(o) {
    const top = o.top ?? 0.92, bot = o.bot ?? 0.5, n = o.n ?? 14, nu = o.nu ?? n * 4, nv = o.nv ?? b.seg(Math.max(8, (top - bot) * 18), 6);
    const [rx0, zf0, zb0] = body.dims(Math.min(top, 0.92)), hip = o.hip ?? 0.03, flare = o.flare ?? 0.08, amp = o.amp ?? 0.012;
    const at = (t, th, e = 0, i = 0) => {
      const grow = Math.pow(t, o.pow ?? 0.85), h = hip * ss(0, 0.3, t) + (o.off ?? 0.01) + e;
      const fold = o.pleat ? ((i % 4) / 3 - 0.5) * amp * 1.6 * ss(0, 0.5, t) : amp * Math.sin(th * n) * t;
      const fl = (o.shape ? o.shape(t) : flare * grow) + fold;
      const rx = rx0 + h + fl, rz = (Math.cos(th) > 0 ? zf0 : zb0) + h + fl * (o.zk ?? 0.85);
      return [rx * Math.sin(th), lerp(top, bot, t), rz * Math.cos(th)];
    };
    const reach = (top - bot) * (o.stiff ?? (top - bot > 0.6 ? 1.7 : 1));
    const wfn = (p) => {
      const w = hemW(p, top - 0.04, reach);
      if (!o.legs) return w;
      const f = o.legs * ss(top - 0.08, top - 0.3, p[1]) * ss(0.0, 0.1, Math.abs(p[0]));
      return [...w.map(([i, x]) => [i, x * (1 - f)]).sort((a, c) => c[1] - a[1]).slice(0, 3), [p[0] > 0 ? B.thighL : B.thighR, f]];
    };
    const rows = nv + 4;
    b.grid(nu, rows, (u, v, q, i, j) => {
      const inner = j > nv, t = inner ? 1 - (j - nv - 1) * 0.12 : j / nv, th = (u - 0.5) * TAU;
      q.p = at(t, th, inner ? -0.008 : 0, i); if (inner) q.p[1] += 0.004;
      q.u = th; q.v = q.p[1]; q.w = wfn(q.p);
      if (inner) { q.c = tint(o.m.c, 0.5); q.ao = 0.5; q.k = K.cloth; } else q.ao = o.pleat ? 0.85 + 0.15 * ((i % 4) / 3) : 0.9 + 0.1 * Math.sin(th * n);
    }, { ...o.m, f: bot, wrap: true, in: (p) => [0, p[1], 0] });
    return { at, wfn };
  }

  // Two-sided cloth sheet. at(u, v, side) with side +1 outside, -1 inside.
  function sheet(nu, nv, at, wfn, outer, inner, o = {}) {
    for (const s of [1, -1]) {
      const m = s > 0 ? outer : inner;
      b.grid(nu, nv, (u, v, q) => {
        q.p = at(u, v, s); q.w = wfn(q.p, u, v); q.u = o.centered ? u * 2 - 1 : u; q.v = v;
        if (o.fn) o.fn(q, u, v, s);
        if (s < 0) q.ao *= o.innerAo ?? 0.85;
      }, { ...m, in: o.in ?? ((p) => [0, p[1], 0]), flip: s < 0, line: s > 0 ? (o.line ?? 1) : 0 });
    }
  }

  // Cape hanging from the shoulders.
  function cape(o) {
    const top = o.top ?? 1.17, bot = o.bot ?? 0.25, [rx] = body.dims(1.1), zb = body.dims(1.05)[2];
    const w0 = o.w0 ?? rx + 0.08, w1 = o.w1 ?? 0.36, folds = o.folds ?? 7, amp = o.amp ?? 0.03;
    const at = (u, v, s) => {
      const c = u * 2 - 1, sh = ss(0, 0.1, v), fall = ss(0.05, 1, v);
      const span = lerp(2.0, o.span ?? 1.35, ss(0.05, 0.45, v)), a = c * span;
      const W = lerp(lerp(0.08, w0, sh), w1, fall);
      const Dp = lerp(lerp(0.075, zb + 0.045, sh), zb + (o.back ?? 0.2), fall);
      const fold = amp * Math.sin(c * folds * PI * 0.5 + 0.4) * ss(0.08, 0.8, v), th = s * 0.004;
      let y = lerp(top, bot, v) - 0.035 * sh * (1 - v) * Math.abs(c);
      if (o.hem) y += o.hem(c) * ss(0.6, 1, v);
      return [(W + fold + th) * Math.sin(a), y, -(Dp + fold + th) * Math.cos(a) - (o.drift ?? 0.08) * v * v];
    };
    const wfn = (p, u, v) => {
      const lo = ss(0.25, 0.9, v), pk = 0.5 * ss(0.05, 0.5, v) * (1 - lo), c = u * 2 - 1, side = Math.abs(c) * 0.5;
      return [[B.chest, (1 - lo) * (1 - pk)], [B.pack, (1 - lo) * pk], [B.hemB, lo * (1 - side)], [c > 0 ? B.hemL : B.hemR, lo * side]];
    };
    sheet(b.seg(36, 20), b.seg(18, 10), at, wfn, o.m, o.inner, { centered: true, in: (p) => [0, p[1], 0.05], fn: (q, u, v) => { q.ao = 0.88 + 0.12 * Math.sin((u * 2 - 1) * folds * PI * 0.5 + 0.4); } });
  }

  // Tall standing collar flaring out behind the head.
  function highCollar(o) {
    const h = o.h ?? 0.12, a0 = o.open ?? 0.9, fl = o.flare ?? 0.07;
    const at = (u, v, s) => {
      const th = lerp(a0, TAU - a0, u), e = Math.min(u, 1 - u), base = body.at(1.17, th, 0.02);
      const hh = h * lerp(o.tip ?? 1.1, 0.85, ss(0, 0.35, e));
      const d = norm([base[0], 0, base[2]]), r = fl * Math.pow(v, 1.3) + s * 0.004 + 0.012 * v;
      const p = mad(base, d, r); p[1] = 1.16 + hh * v; p[2] -= 0.02 * v * ss(0.3, 0, e); return p;
    };
    sheet(28, 6, at, () => B.chest, o.m, o.inner, { centered: true });
  }

  // Hanging ribbon of cloth (scarf tail, sash end, belt end).
  function ribbon(pts, w, m, o = {}) {
    const path = spline(pts), bone = o.bone ?? B.hemB, root = o.root ?? B.chest;
    b.sweep(path, (t) => { const ww = w * (1 + (o.grow ?? 0.3) * t) * (t > 0.97 && o.tip ? 0.2 : 1); return [ww, o.th ?? 0.006]; },
      { nu: 8, nv: o.nv ?? 14, shape: rrect(0.5), up: o.up ?? [0, 0, -1], twist: o.twist, ...m, line: 0.8,
        fn: (u, v, q, s) => { const f = ss(0.05, 0.8, v) * (o.sway ?? 1); q.w = [[root, 1 - f], [bone, f]]; q.u = s[0] * 0.5 + 0.5; q.v = v; } });
  }

  // Necktie lying on the chest.
  function tie(m, o = {}) {
    const y0 = o.top ?? 1.175, y1 = o.bot ?? 0.95, off = o.off ?? 0.013, wd = o.w ?? 0.024;
    b.sweep((t) => front(lerp(y0 - 0.01, y1, t), 0.0001, off), (t) => [lerp(0.011, wd, t) * (t > 0.88 ? Math.max(0.05, (1 - t) / 0.12) : 1), 0.005],
      { nu: 8, nv: 16, up: [0, 0, 1], shape: rrect(0.6), ...m, line: 0.6, fn: (u, v, q, s) => { q.w = torsoW(q.p[1]); q.u = s[0]; q.v = v * (y0 - y1); } });
    b.blob(front(y0 - 0.008, 0.0001, off + 0.004), [0.017, 0.016, 0.01], { c: tint(m.c, 0.9), w: B.chest, nu: 10, nv: 6, line: 0.5 });
  }

  // Necklace of beads or links hanging in a U over the chest.
  function beads(n, y0, y1, wdt, r, c, o = {}) {
    const off = o.off ?? 0.02;
    for (let i = 0; i < n; i++) {
      const s = (i / (n - 1)) * 2 - 1, y = y1 + (y0 - y1) * Math.pow(Math.abs(s), 1.8), rr = i === (n >> 1) && o.big ? r * o.big : r;
      b.blob(front(y, s * wdt + 0.0001, off), [rr, rr, rr], { c: i === (n >> 1) && o.bigC ? o.bigC : c, k: o.k ?? K.gloss, w: torsoW(y), nu: 8, nv: 6, line: 0.4 });
    }
  }
  const cord = (y0, y1, wdt, c, o = {}) => b.sweep((t) => { const s = t * 2 - 1; return front(y1 + (y0 - y1) * Math.pow(Math.abs(s), 1.6), s * wdt + 0.0001, o.off ?? 0.012); }, () => [o.r ?? 0.003, o.r ?? 0.003], { nu: 4, nv: 16, c, k: o.k ?? K.metal, w: B.chest, line: 0.2 });

  // Reshape the finished torso and arms: chest width, depth and arm girth.
  function reshape({ chest = 0, depth = 0, waist = 0, belly = 0, arm = 0, pecs = 0 }) {
    for (let i = 0; i < b.n; i++) {
      let wa = 0, wl = 0, wh = 0;
      for (let j = 0; j < 4; j++) { const id = b.I[i * 4 + j], w = b.W[i * 4 + j]; if (ARMS.has(id)) wa += w; else if (LEGS.has(id)) wl += w; else if (HEADS.has(id)) wh += w; }
      if (wh > 0.5) continue;
      const x = b.P[i * 3], y = b.P[i * 3 + 1], z = b.P[i * 3 + 2];
      const wt = Math.max(0, 1 - wa - wl - wh);
      const up = ss(0.9, 1.08, y) * ss(1.23, 1.16, y), mid = gauss(y - 0.92, 0.08);
      const kx = 1 + (chest * up + waist * mid) * wt, kz = 1 + (depth * up + waist * mid + (z > 0 ? belly * mid : 0)) * wt;
      let nx = x * kx, nz = z * kz;
      if (pecs && z > 0) nz += pecs * wt * gauss(y - 1.075, 0.045) * gauss(Math.abs(x) - 0.07, 0.06);
      if (arm && wa > 0) {
        const cx = Math.sign(x) * ax, g = arm * wa * ss(0.7, 0.8, y) * (0.6 + 0.4 * ss(0.85, 1.05, y));
        nx += (x - cx) * g; nz += z * g;
      }
      b.P[i * 3] = nx; b.P[i * 3 + 2] = nz;
    }
  }

  return { b, body, O, ax, front, rear, armR, armTube, legTube, wideSleeve, mark, ball, box, band, drape, coatW, jacket, skirt, sheet, cape, highCollar, ribbon, tie, beads, cord, reshape };
}
