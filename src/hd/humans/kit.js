import { K, clamp, lerp, ss, TAU, add, norm, tint, spline, rrect, rotX, rotY, rotZ } from './geo.js';
import { B, BONES, D, MIR } from './rig.js';
import { shell, torsoW, limb, armW } from './body.js';
import { hemW, buildCollar } from './gear.js';
import { emblem, bow, flower } from './hats.js';

const PI = Math.PI;
const tw = (u, v, q) => { q.w = torsoW(q.p[1]); };
const radial = (t, p) => norm([p[0] * 0.6, (p[1] - 1.05) * 1.2, p[2]]);

// Garment details and carried gear for the wider cast.
export function buildKit(b, body, L) {
  const O = L.outfit;
  const outer = O.coat ? 0.02 : O.vest ? (O.vestPuff ?? 0.016) + 0.012 : 0.01;
  const thAt = (y, x, off) => { const [rx] = body.dims(y); return Math.asin(Math.pow(clamp(Math.abs(x) / (rx + off), 0, 0.97), 1 / 0.86)) * Math.sign(x || 1); };
  const front = (y, x, off) => body.at(y, thAt(y, x, off), off);
  const rear = (y, x, off) => body.at(y, PI - thAt(y, x, off), off);
  const topY = 1.172 + (body.bulk - 1) * 0.03;
  const strap = (pts, w, c, o = {}) => b.sweep(spline(pts), () => [w, o.th ?? 0.005], { nu: 6, nv: o.nv ?? 20, shape: rrect(0.5), up: radial, c, k: o.k ?? K.cloth, fn: tw, line: 0.5, mirror: o.mirror });

  if (O.shirtCollar) {
    // folded shirt collar with two points
    buildCollar(b, body, O.shirtCollar, { h: 0.028, open: 0.35, y: 1.185 });
    b.grid(4, 4, (u, v, q) => {
      const y = lerp(1.195, 1.135, v), x = lerp(0.012 + 0.03 * v, 0.06 - 0.015 * v, u);
      q.p = front(y, x, 0.012 + 0.006 * (1 - v)); q.w = B.chest;
    }, { c: O.shirtCollar, mirror: {}, in: (p) => [0, p[1], 0], line: 0.6 });
  }
  if (O.peterpan) b.grid(12, 4, (u, v, q) => {
    const th = lerp(0.08, 2.6, u), drop = 0.05 * Math.sin(Math.min(1, u * 1.6 + 0.25) * PI * 0.8) * (u < 0.1 ? 0.6 + u * 4 : 1);
    const y = 1.19 - drop * v;
    q.p = body.at(y, th, 0.012 + 0.006 * v);
  }, { c: O.peterpan, w: B.chest, mirror: {}, in: (p) => [0, p[1] - 0.05, 0], line: 0.6 });
  if (O.sailor) {
    b.grid(20, 6, (u, v, q) => {
      const th = lerp(0.25, TAU - 0.25, u), bk = ss(1.0, 2.2, Math.min(th, TAU - th));
      const y = 1.19 - lerp(0.03 + 0.08 * (1 - ss(0.25, 0.9, Math.min(th, TAU - th))), 0.13, bk) * v;
      q.p = body.at(y, th, 0.013 + 0.004 * v); q.v = v; q.w = torsoW(y);
    }, { c: O.sailor, c2: O.sailor2 ?? 0xffffff, k: K.stripe, e: 1, in: (p) => [0, p[1] - 0.05, 0], line: 0.6 });
  }
  if (O.scarf) {
    b.grid(24, 8, (u, v, q) => {
      const a = u * TAU, r = v * TAU, R = 0.068 + 0.022 * Math.cos(r);
      q.p = [R * Math.sin(a), 1.19 + 0.024 * Math.sin(r) - 0.012 * Math.cos(a), R * Math.cos(a)];
    }, { c: O.scarf, w: B.chest, wrap: true, wrapV: true, in: (p, v, u) => [0.068 * Math.sin(u * TAU), 1.19 - 0.012 * Math.cos(u * TAU), 0.068 * Math.cos(u * TAU)] });
    b.grid(8, 6, (u, v, q) => { const y = lerp(1.18, 1.07, v); q.p = front(y, (u - 0.5) * 0.12 * (1 - v) + 0.0001, outer + 0.006); }, { c: O.scarf, w: B.chest, in: (p) => [0, p[1], 0] });
    b.blob(front(1.15, 0, outer + 0.012), [0.02, 0.018, 0.015], { c: O.scarf2 ?? tint(O.scarf, 0.8), w: B.chest, nu: 8, nv: 6 });
  }
  if (O.towel) {
    b.sweep(spline([front(0.99, 0.1, outer + 0.014), front(1.1, 0.1, outer + 0.016), [0.095, topY + 0.03, 0], rear(1.16, 0.07, 0.03), rear(1.175, 0.0001, 0.035)]), (t) => [0.03, 0.013 * (t < 0.03 ? 0.6 : 1)], { nu: 8, nv: 16, shape: rrect(0.6), up: radial, c: O.towel, c2: O.towel2 ?? 0x3a8ad0, k: K.stripe, e: 8, mirror: {}, fn: (u, v, q) => { tw(u, v, q); q.v = v * 0.5; } });
  }
  if (O.hood) b.blob(rear(1.16, 0.0001, 0.03), [0.11, 0.06, 0.05], { c: O.hood, w: B.chest, nu: 14, nv: 8, rot: rotX(0.3) });
  if (O.bowtie) bow(b, front(1.165, 0, 0.02), 0.045, O.bowtie, { w: B.chest });
  if (O.bigBow) bow(b, front(1.13, 0, outer + 0.01), 0.06, O.bigBow, { w: B.chest, tails: 1.3 });

  // bib apron with straps and a back bow
  if (O.apron) {
    const c = O.apron, c2 = O.apron2 ?? c;
    b.grid(14, 10, (u, v, q) => {
      const y = lerp(0.9, O.apronTop ?? 1.11, v), wdt = lerp(1.0, 0.58, ss(0.9, 1.0, y)) * (O.apronW ?? 1);
      q.p = body.at(y, (u - 0.5) * 2 * wdt, 0.012 + 0.004); q.w = torsoW(y); q.v = 1 - v; q.u = u;
    }, { c, c2, k: K.stripe, e: O.apronPat ?? 1, in: (p) => [0, p[1], 0], line: 0.5 });
    strap([front((O.apronTop ?? 1.11) - 0.01, 0.06, 0.016), front(1.16, 0.07, 0.014), [0.075, topY + 0.012, 0], rear(1.1, 0.05, 0.014), rear(0.93, 0.0001, 0.014)], 0.012, c, { mirror: {} });
    shell(b, body, 0.915, 0.945, 0.02, { c, lipT: true, nv: 1 });
    bow(b, rear(0.93, 0.0001, 0.035), 0.08, c, { w: B.hips, rot: rotY(PI), tails: 1.4 });
    const hem = O.skirt ? (O.skirtHem ?? 0.58) : 0.55, bot = O.apronHem ?? hem + 0.05, flare = O.skirt ? (O.skirtFlare ?? 0.09) : 0.04;
    const [rx0, zf0] = body.dims(0.92);
    const ap = (u, v, extra = 0) => {
      const y = lerp(0.93, bot, v), t = clamp((0.92 - y) / (0.92 - hem));
      const th = (u - 0.5) * (O.skirt ? 2.0 : 1.8) * (1 - 0.25 * ss(0.85, 1, v) ** 2);
      const g = 0.03 * ss(0, 0.4, t) + 0.026 + extra + 0.004 * Math.sin(u * 18) * v, gr = Math.pow(t, 0.8);
      return [(rx0 + g + flare * gr) * Math.sin(th), y, (zf0 + g + flare * 0.85 * gr) * Math.cos(th)];
    };
    b.grid(24, 10, (u, v, q) => { q.p = ap(u, v); q.w = hemW(q.p, 0.88, 0.92 - hem); q.v = v; }, { c, c2, k: K.stripe, e: O.apronPat ?? 1, in: (p) => [0, p[1], 0], line: 0.5 });
    b.grid(12, 5, (u, v, q) => { q.p = ap(u, v, -0.004); q.w = hemW(q.p, 0.88, 0.92 - hem); }, { c: tint(c, 0.7), in: (p) => [0, p[1], 0], flip: true, line: 0 });
    if (O.apronPocket) for (const s of [0.3, 0.7]) b.grid(4, 3, (u, v, q) => { q.p = ap(s + (u - 0.5) * 0.24, 0.25 + v * 0.3, 0.006); q.w = hemW(q.p, 0.88, 0.92 - hem); }, { c: O.apronPocket, in: (p) => [0, p[1], 0], line: 0.4 });
    if (O.apronMark) emblem(b, front((O.apronTop ?? 1.11) - 0.065, 0, 0.022), 0.026, O.apronMark, O.markC ?? 0xe8405a, O.markC2 ?? 0xffffff, { w: B.chest, d: 0.005 });
  }
  if (O.petticoat) {
    const bot = O.skirtHem ?? 0.58, flare = O.skirtFlare ?? 0.09, [rx0, zf0, zb0] = body.dims(0.92);
    b.grid(48, 3, (u, v, q) => {
      const th = u * TAU, r = 0.03 + flare * 0.95 + 0.012 * v + 0.008 * Math.sin(th * 16) * v;
      q.p = [(rx0 + r) * Math.sin(th), bot + 0.04 - 0.065 * v - 0.008 * Math.abs(Math.sin(th * 8)) * v, ((Math.cos(th) > 0 ? zf0 : zb0) + r * 0.9) * Math.cos(th)];
      q.w = hemW(q.p, 0.88, 0.92 - bot);
    }, { c: O.petticoat, wrap: true, in: (p) => [0, p[1], 0], line: 0.6 });
  }
  if (O.sash) shell(b, body, 0.9, 0.95, 0.02, { c: O.sash, lipT: true, nv: 2 });
  if (O.waistband) shell(b, body, 0.87, 0.905, 0.007, { c: O.waistband, lipT: true, nv: 2, line: 0.5 });
  if (O.badge) emblem(b, front(1.1, 0.075, outer + 0.004), 0.02, O.badge, O.badgeC ?? 0xe8b840, O.badgeC2 ?? 0xfff0b0, { w: B.chest, yaw: 0.3 });
  if (O.epaulet) b.blob([0.12 * (1 + (body.bulk - 1) * 0.5), topY + 0.005, 0], [0.045, 0.01, 0.03], { c: O.epaulet, k: K.cloth, w: [[B.chest, 0.6], [B.clavL, 0.4]], e1: 0.5, nu: 10, nv: 6, mirror: MIR, rot: rotZ(-0.3) });
  if (O.pens) {
    const p = front(1.07, 0.1, 0.02);
    b.blob(add(p, [0, -0.02, 0]), [0.028, 0.028, 0.006], { c: tint(O.coat ?? O.shirt, 0.95), w: B.chest, e1: 0.4, nu: 10, nv: 6, rot: rotY(0.5), line: 0.5 });
    [0x3060c0, 0xd03030, 0x303030].forEach((c, i) => b.blob(add(p, [(i - 1) * 0.012, 0.015, 0.004 - (i - 1) * 0.006]), [0.005, 0.02, 0.005], { c, k: K.gloss, w: B.chest, nu: 6, nv: 4, line: 0.3 }));
  }
  if (O.lanyard) {
    b.sweep((t) => { const s = t * 2 - 1; return front(1.04 + 0.14 * Math.pow(Math.abs(s), 1.3), s * 0.05 + 0.0001, 0.014); }, () => [0.006, 0.003], { nu: 4, nv: 14, up: [0, 0, 1], c: O.lanyard, w: B.chest, line: 0.3 });
    emblem(b, front(1.01, 0, 0.02), 0.022, O.lanyardE ?? 7, O.lanyardC ?? 0x8a6a50, 0xf8f8f8, { w: B.chest, sq: 1, tall: 1.25, d: 0.005 });
  }
  if (O.whistle) {
    b.sweep((t) => { const s = t * 2 - 1; return front(1.05 + 0.13 * Math.pow(Math.abs(s), 1.3), s * 0.05 + 0.0001, outer + 0.004); }, () => [0.004, 0.004], { nu: 4, nv: 14, c: O.whistle, w: B.chest, line: 0.2 });
    b.blob(front(1.035, 0, outer + 0.012), [0.013, 0.02, 0.012], { c: 0xd8dce8, k: K.metal, w: B.chest, nu: 8, nv: 6 });
  }
  if (O.armband) limb(b, body.ax, 1.03, 1.07, (y) => body.armR(y, (O.sleeveLoose ?? 0.009) + 0.006), { c: O.armband, wfn: armW, lipB: true, lipT: true, nv: 1 });
  if (O.watch) b.blob([body.ax + 0.03, D.wristY + 0.035, 0], [0.008, 0.016, 0.016], { c: O.watch, k: K.metal, w: B.foreL, nu: 8, nv: 6 });

  // belt gear
  if (O.balls) for (let i = 0; i < O.balls; i++) {
    const th = (i % 2 ? -1 : 1) * (0.75 + Math.floor(i / 2) * 0.45), p = body.at(0.875, th, 0.035);
    b.blob(p, [0.026, 0.026, 0.026], { c: 0xe03030, c2: 0xf4f4f4, k: K.decal, e: 1, w: B.hips, nu: 12, nv: 8, rot: rotY(th + PI), line: 0.6, fn: (u, v, q, l) => { q.u = l[0]; q.v = l[1]; q.g = l[2]; } });
  }
  if (O.pouches) for (const th of [1.3, -1.3]) b.blob(body.at(0.86, th, 0.03), [0.035, 0.04, 0.022], { c: O.pouches, c2: tint(O.pouches, 0.7), k: K.pack, e: 4, w: B.hips, e1: 0.5, nu: 10, nv: 8, rot: rotY(th) });
  if (O.canteen) {
    const p = body.at(0.8, 1.7, 0.04);
    b.blob(p, [0.03, 0.06, 0.055], { c: O.canteen, k: K.metal, w: B.hips, nu: 12, nv: 8 });
    b.blob(add(p, [0, 0.065, 0]), [0.015, 0.012, 0.015], { c: 0x404048, w: B.hips, nu: 8, nv: 4 });
  }
  if (O.satchel) {
    const off = outer + 0.008;
    strap([[-0.15, 0.86, 0.02], front(0.95, -0.06, off), front(1.06, 0.03, off), front(1.15, 0.09, off), [0.1, topY + off, 0], rear(1.12, 0.07, off), rear(1.0, -0.03, off), [-0.15, 0.86, -0.03]], 0.016, O.satchelStrap ?? 0x7a4a2a, { nv: 28, k: K.leather });
    const x = -(body.dims(0.82)[0] + 0.045);
    b.blob([x, 0.8, 0], [0.04, 0.075, 0.095], { c: O.satchel, c2: tint(O.satchel, 0.7), k: K.pack, e: 4, w: B.hips, e1: 0.45, nu: 14, nv: 10 });
    b.blob([x - 0.012, 0.83, 0], [0.036, 0.05, 0.1], { c: O.satchel2 ?? tint(O.satchel, 0.8), w: B.hips, e1: 0.45, nu: 14, nv: 8 });
    b.blob([x - 0.05, 0.8, 0], [0.006, 0.012, 0.012], { c: 0xe0c060, k: K.metal, w: B.hips, nu: 8, nv: 6 });
  }
  if (O.bugbox) {
    const off = outer + 0.008;
    strap([[-0.15, 0.86, 0.02], front(0.95, -0.06, off), front(1.06, 0.03, off), front(1.15, 0.09, off), [0.1, topY + off, 0], rear(1.12, 0.07, off), rear(1.0, -0.03, off), [-0.15, 0.86, -0.03]], 0.01, 0xf4f0e0, { nv: 24 });
    const x = -(body.dims(0.82)[0] + 0.05);
    b.blob([x, 0.79, 0], [0.045, 0.055, 0.08], { c: 0xbfe8d8, c2: O.bugbox, k: K.stripe, e: 2, w: B.hips, e1: 0.3, nu: 12, nv: 8, fn: (u, v, q) => (q.v = u) });
    b.blob([x, 0.845, 0], [0.05, 0.014, 0.085], { c: O.bugbox, k: K.gloss, w: B.hips, e1: 0.4, nu: 12, nv: 6 });
  }
  if (O.floatie) b.grid(32, 10, (u, v, q) => {
    const a = u * TAU, r = v * TAU, R = 0.2 + 0.055 * Math.cos(r);
    q.p = [R * Math.sin(a), 0.86 + 0.05 * Math.sin(r), R * 0.85 * Math.cos(a)];
    q.c = Math.floor(u * 8 + 0.01) % 2 ? 0xffffff : O.floatie;
  }, { c: O.floatie, k: K.gloss, w: B.hips, wrap: true, wrapV: true, in: (p, v, u) => [0.2 * Math.sin(u * TAU), 0.86, 0.17 * Math.cos(u * TAU)] });
  if (L.bigPack && body.packC) {
    const c = body.packC;
    b.blob(add(c, [0, 0.1, -0.03]), [0.16, 0.16, 0.1], { c: L.pack, c2: L.pack2, k: K.pack, e: 4, w: B.chest, e1: 0.6, nu: 16, nv: 10 });
    b.sweep((t) => add(c, [lerp(-0.21, 0.21, t), 0.3, -0.04]), (t) => { const r = 0.065 * Math.min(1, Math.min(t, 1 - t) * 12); return [r, r]; }, { nu: 14, nv: 14, c: L.bigPack, c2: 0x5a3a28, k: K.stripe, e: 3, w: B.chest });
    b.blob(add(c, [-0.19, 0.02, -0.05]), [0.015, 0.07, 0.07], { c: 0x9aa0b0, k: K.metal, w: B.chest, nu: 12, nv: 8 });
  }
  if (L.prop) PROPS[L.prop](propKit(b, body), L);
}

// Props are authored upright around the left grip point.
function propKit(b, body) {
  const g = BONES[B.prop].src, G = [g[0] + (body.ax - D.shX), g[1], g[2]], w = B.prop;
  const at = (x, y, z) => [G[0] + x, G[1] + y, G[2] + z];
  return {
    b, at, w,
    rod: (y0, y1, r0, r1, c, k = K.cloth, o = {}) => b.sweep((t) => at(o.x ?? 0, lerp(y0, y1, t), (o.z ?? 0) + (o.bend ?? 0) * t * t), (t) => { const r = lerp(r0, r1, t) * (t === 0 || t === 1 ? 0.3 : 1); return [r, r]; }, { nu: 8, nv: o.nv ?? 8, c, k, w, line: 0.7 }),
    ball: (x, y, z, r, c, o = {}) => b.blob(at(x, y, z), Array.isArray(r) ? r : [r, r, r], { c, w, nu: 12, nv: 8, ...o }),
    path: (pts, r, c, o = {}) => b.sweep(spline(pts.map((p) => at(...p))), () => [r, r], { nu: 6, nv: 12, c, w, line: 0.6, ...o }),
  };
}

const PROPS = {
  net(P, L) {
    const c = L.propC ?? 0x3a8ad0;
    P.rod(-0.25, 0.62, 0.013, 0.011, 0xd8b070);
    P.rod(-0.08, 0.08, 0.016, 0.016, c);
    const cy = 0.78, R = 0.16;
    P.b.sweep((t) => P.at(Math.sin(t * TAU) * R, cy - Math.cos(t * TAU) * R, 0), () => [0.011, 0.011], { nu: 6, nv: 24, up: [0, 0, 1], c, k: K.gloss, w: P.w });
    // net bag hanging back
    const bag = (u, v, q) => { const a = u * TAU, r = R * Math.sqrt(Math.max(0, 1 - v * v)); q.p = P.at(Math.cos(a) * r, cy + Math.sin(a) * r - 0.1 * v * v, -0.28 * v); q.u = u * 4; q.v = v * 1.2; };
    P.b.grid(16, 8, bag, { c: 0xf4f8f0, k: K.net, f: 3, w: P.w, wrap: true, line: 0, in: P.at(0, cy, -0.1) });
    P.b.grid(16, 8, bag, { c: 0xf4f8f0, k: K.net, f: 3, w: P.w, wrap: true, line: 0, in: P.at(0, cy, -0.1), flip: true });
  },
  rod(P, L) {
    P.rod(-0.3, 1.0, 0.014, 0.005, L.propC ?? 0x3a5a8a, K.gloss, { bend: 0.1, nv: 12 });
    P.rod(-0.28, 0.1, 0.018, 0.018, 0xc89a60);
    P.ball(0, 0.14, 0.05, [0.02, 0.035, 0.035], 0xc8ccd8, { k: K.metal });
    P.path([[0, 1.0, 0.1], [0, 0.8, 0.06], [0, 0.6, 0.02]], 0.0025, 0xeeeeee, { line: 0, nu: 3 });
    P.ball(0, 0.58, 0.02, 0.025, 0xe83030, { c2: 0xffffff, k: K.decal, e: 1, fn: (u, v, q, l) => { q.u = l[0]; q.v = l[1]; q.g = 1; } });
  },
  cane(P) {
    P.rod(-0.74, 0.02, 0.014, 0.016, 0x8a5a38, K.leather);
    P.path([[0, 0.0, 0], [0, 0.06, 0.0], [0, 0.08, 0.05], [0, 0.05, 0.09]], 0.016, 0x8a5a38, { k: K.leather });
  },
  staff(P, L) {
    P.rod(-0.82, 0.75, 0.016, 0.018, 0x9a6a40, K.leather);
    P.rod(0.7, 0.78, 0.024, 0.024, 0xe0b040, K.metal);
    P.ball(0, 0.84, 0, 0.06, L.propC ?? 0xe03030, { c2: 0xf4f4f4, k: K.decal, e: 1, nu: 16, nv: 10, rot: rotY(PI), fn: (u, v, q, l) => { q.u = l[0] * 0.4; q.v = l[1] * 0.4; q.g = l[2]; } });
  },
  pole(P) {
    P.rod(-0.8, 0.08, 0.008, 0.012, 0x8a90a0, K.metal);
    P.rod(-0.06, 0.1, 0.018, 0.018, 0x3a3a44);
    P.ball(0, -0.7, 0, [0.04, 0.006, 0.04], 0x3a3a44);
  },
  clip(P, L) {
    // board faces outward-forward
    emblem(P.b, P.at(-0.03, 0.1, 0.05), 0.1, 7, L.propC ?? 0xa87848, 0xfafaf6, { w: P.w, sq: 1, tall: 1.3, d: 0.008, line: 0.7 });
  },
  tablet(P) { emblem(P.b, P.at(-0.03, 0.09, 0.05), 0.09, 11, 0x3a3e4c, 0x60c8f0, { w: P.w, sq: 1, tall: 1.25, d: 0.008, line: 0.7 }); },
  book(P, L) {
    P.ball(-0.03, 0.09, 0.05, [0.08, 0.11, 0.022], L.propC ?? 0xb83a3a, { e1: 0.25 });
    P.ball(-0.024, 0.09, 0.05, [0.078, 0.1, 0.015], 0xf8f0dc, { e1: 0.25, line: 0 });
  },
  can(P, L) {
    const c = L.propC ?? 0x4aa88a;
    P.path([[0, -0.1, -0.07], [0, 0.0, -0.04], [0, 0.0, 0.04], [0, -0.1, 0.07]], 0.01, c, { k: K.gloss });
    P.b.sweep((t) => P.at(0, lerp(-0.3, -0.1, t), 0), (t) => { const r = lerp(0.1, 0.085, t) * (t === 0 || t === 1 ? 0.2 : 1); return [r, r]; }, { nu: 14, nv: 10, c, k: K.gloss, w: P.w });
    P.path([[0, -0.26, 0.08], [0, -0.2, 0.18], [0, -0.1, 0.26]], 0.016, c, { k: K.gloss });
    P.ball(0, -0.09, 0.27, [0.035, 0.035, 0.02], 0xe8c050, { k: K.metal, rot: rotX(-0.8) });
  },
  basket(P) {
    P.path([[0, -0.12, -0.12], [0, 0.0, -0.05], [0, 0.0, 0.05], [0, -0.12, 0.12]], 0.012, 0xa8743c);
    P.b.sweep((t) => P.at(0, lerp(-0.28, -0.12, t), 0), (t) => { const r = lerp(0.1, 0.14, t) * (t === 0 ? 0.2 : 1); return [r * 0.8, r * 1.1]; }, { nu: 14, nv: 6, c: 0xc8945a, c2: 0xa8743c, k: K.straw, w: P.w, fn: (u, v, q) => (q.v = v * 0.2) });
    [[0, 0, 0xf06a80], [0.05, 0.07, 0xfff0f0], [-0.04, -0.07, 0xf8c040], [0.03, -0.06, 0xc080e0]].forEach(([x, z, c]) => flower(P.b, P.at(x, -0.1, z), 0.05, c, [x * 4, 1, z * 4], P.w));
    P.ball(0, -0.13, 0, [0.1, 0.04, 0.14], 0x5a9a48);
  },
  hammer(P) {
    P.rod(-0.1, 0.25, 0.015, 0.015, 0xa8743c);
    P.ball(0, 0.27, 0, [0.04, 0.045, 0.09], 0x7a8090, { k: K.metal, e1: 0.4 });
  },
  fossil(P) { emblem(P.b, P.at(0, 0.06, 0.03), 0.07, 10, 0xd8c098, 0x8a7050, { w: P.w, d: 0.03, line: 0.7 }); },
  nugget(P) { P.ball(0, 0.05, 0.04, [0.05, 0.045, 0.045], 0xf0c040, { k: K.metal, warp: (l, u, v) => { const k = 1 + 0.15 * Math.sin(u * 18.85 + v * 7); return [l[0] * k, l[1] * k, l[2] * k]; } }); },
  bucket(P, L) {
    const c = L.propC ?? 0x4a80c0;
    P.path([[0, -0.14, -0.11], [0, 0.0, -0.05], [0, 0.0, 0.05], [0, -0.14, 0.11]], 0.006, 0x9098a8, { k: K.metal });
    P.b.sweep((t) => P.at(0, lerp(-0.36, -0.14, t), 0), (t) => { const r = lerp(0.085, 0.115, t) * (t === 0 ? 0.2 : 1); return [r, r]; }, { nu: 14, nv: 8, c, k: K.gloss, w: P.w });
    P.ball(0, -0.15, 0, [0.105, 0.01, 0.105], 0x3a90d0, { k: K.gloss, line: 0 });
    // a tail fin poking out
    P.b.sweep((t) => P.at(0, -0.16 + t * 0.13, 0.02), (t) => [0.01 + 0.05 * t * t, 0.012], { nu: 8, nv: 6, up: [1, 0, 0], c: 0xf07030, w: P.w });
  },
  baton(P) { P.rod(-0.08, 0.3, 0.016, 0.02, 0xff5030, K.glow); P.rod(-0.1, 0.06, 0.02, 0.02, 0x303038); },
};
