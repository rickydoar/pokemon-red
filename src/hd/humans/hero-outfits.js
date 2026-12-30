import { K, lerp, ss, TAU, add, tint, spline, rotY, rotZ } from './geo.js';
import { B, D, MIR } from './rig.js';
import { shell, torsoW } from './body.js';
import { buildCollar } from './gear.js';
import { bow, emblem } from './hats.js';
import { gearKit, paint } from './hero-gear.js';
import { HEADWEAR } from './hero-hats.js';

const PI = Math.PI, GOLD = 0xe8b840, WHITE = 0xf6f3ec;

// Shoulder boards or pads sitting on the shoulder joint.
const pad = (G, c, r, o = {}) => G.b.blob([G.ax + (o.dx ?? 0.005), D.shY + (o.dy ?? 0.035), 0], r, { c, k: o.k ?? K.cloth, w: [[B.armL, 0.6], [B.clavL, 0.4]], e1: o.e ?? 0.7, nu: 14, nv: 8, mirror: MIR, rot: rotZ(o.tilt ?? -0.35) });
// Knot with two hanging ends on the front of a belt.
function knot(G, c, y, x = 0, len = 0.18, o = {}) {
  const p = G.front(y, x + 0.0001, o.off ?? 0.03), w = o.w ?? 0.022;
  G.b.blob(p, [w * 1.3, w * 1.2, w * 0.8], { c: tint(c, 0.9), w: B.hips, nu: 10, nv: 8 });
  for (const s of [1, -1]) G.ribbon([p, add(p, [s * 0.02, -len * 0.4, 0.02]), add(p, [s * (o.spread ?? 0.05), -len * (s > 0 ? 1 : 0.85), 0.035])], w, { c }, { up: [0, 0, 1], root: B.hips, bone: B.hemF, nv: 8, grow: 0.2 });
}
// Tall boot shafts over the shins.
const boots = (G, top, m, o = {}) => G.legTube(0.1, top, (y) => (o.e ?? 0.014) + (o.flare ?? 0.012) * ss(0.15, top, y), { ...m, f: top, lip: 0.014, lipB: false, nv: G.b.seg(12, 6) });

const OUTFITS = {
  surge(G) {
    const { b, body } = G;
    // dog tags
    G.cord(1.19, 1.1, 0.045, 0xc8ccd8, { off: 0.014 });
    G.box(G.front(1.085, 0.006, 0.02), [0.012, 0.018, 0.004], 0xd8dce8, { k: K.metal, rot: rotZ(0.2), line: 0.4 });
    G.box(G.front(1.08, -0.01, 0.024), [0.012, 0.018, 0.004], 0xb8bcc8, { k: K.metal, rot: rotZ(-0.3), line: 0.4 });
    // utility belt with pouches and a bolt buckle
    G.band(0.855, 0.9, 0.016, { c: 0x4a3a2a, k: K.leather });
    G.mark(G.front(0.878, 0.0001, 0.024), 0.03, 'eBolt', 0x3a3a30, 0xf8d030, { w: B.hips, sq: 1, tall: 0.8 });
    for (const th of [0.8, 1.35, 2.4, -2.4, -1.35]) G.box(body.at(0.87, th, 0.035), [0.03, 0.036, 0.02], 0x6a6a3a, { w: B.hips, rot: rotY(th) });
    G.ball(body.at(0.875, -0.75, 0.04), 0.026, 0xe03030, -0.75);
    // cargo pockets
    b.blob([D.legX + 0.1, 0.56, 0.01], [0.018, 0.05, 0.042], { c: 0x6e7444, w: B.thighL, e1: 0.4, nu: 10, nv: 8, mirror: MIR });
    b.blob([D.legX + 0.104, 0.6, 0.01], [0.02, 0.016, 0.045], { c: 0x4e5430, w: B.thighL, e1: 0.4, nu: 10, nv: 6, mirror: MIR });
    // armband
    G.armTube(1.02, 1.055, 0.005, { c: 0xf0c030, nv: 2, line: 0.5 });
    G.armTube(0.72, 0.79, (y) => 0.006 + 0.006 * ss(0.74, 0.79, y), { c: 0x34342e, k: K.leather, nv: 3 });
    boots(G, 0.27, paint('boot', 0x3a342c, 0x4e4638), { e: 0.02, flare: 0.014 });
    G.reshape({ chest: 0.1, depth: 0.08, arm: 0.12, pecs: 0.012 });
  },

  erika(G) {
    const { b, body } = G, Y = G.O.shirt, R = 0xc8323c;
    G.wideSleeve(0.77, { ...paint('kimonoSleeve', Y, R), drop: 0.16, loose: 0.014, flare: 0.022, inner: R });
    // collar fold
    buildCollar(b, body, R, { h: 0.025, open: 0.5, y: 1.185 });
    G.skirt({ top: 0.95, bot: 0.1, m: paint('hakama', R, 0xf4c8c0), flare: 0.13, hip: 0.035, zk: 1, n: 14, pleat: true, amp: 0.014, pow: 1, legs: 0.2 });
    // obi
    G.band(0.9, 1.0, (y) => 0.03 + 0.012 * ss(0.95, 0.9, y), { ...paint('obi', 0x3e8a58, 0xf0d070), f: 0.95, nv: 5 });
    G.band(0.942, 0.958, 0.04, { c: 0xe86a80, nv: 1, line: 0.4 });
    G.mark(G.front(0.95, 0.0001, 0.046), 0.018, 'eFlower', 0xf6f0e0, 0xf07a90, { w: B.spine });
    // big bow at the back
    const bk = G.rear(0.96, 0.0001, 0.06);
    bow(b, bk, 0.15, 0x3e8a58, { w: B.hips, rot: rotY(PI) });
    for (const s of [1, -1]) G.ribbon([bk, add(bk, [s * 0.05, -0.12, -0.04]), add(bk, [s * 0.08, -0.3, -0.08])], 0.04, paint('panel', 0x3e8a58, 0xf0d070), { root: B.hips, bone: B.hemB });
  },

  koga(G) {
    const { b, body } = G, D1 = G.O.shirt, SC = 0xb8324a, V = 0x7a4aa8;
    // short gi skirt
    const S = G.drape(0.7, 0.25);
    shell(b, S, 0.7, 0.9, 0.012, { ...paint('band', D1, V), f: 0.7, g: 0.025, open: (y) => 0.05 + 0.3 * ss(0.86, 0.7, y), nv: 8, wfn: G.coatW(0.7), lip: 0.01 });
    G.band(0.86, 0.93, 0.022, { c: V, nv: 3 });
    knot(G, V, 0.895, 0.06, 0.2);
    G.mark(body.at(0.89, -0.8, 0.035), 0.035, 'eShuriken', 0x3a3a48, 0xd0d4e0, { w: B.hips, yaw: -0.8 });
    G.armTube(1.0, 1.135, (y) => 0.012 + 0.008 * ss(1.08, 1.0, y), { ...paint('band', D1, V), g: 0.02, capT: 0.04, nv: 6 });
    // wrapped forearms and shins
    G.armTube(0.72, 0.9, (y) => 0.006 + 0.003 * Math.sin(y * 160), { ...paint('wraps', 0x4a4458, 0x8a80a0), nv: 10 });
    G.armTube(0.78, 0.88, 0.014, { c: 0x5a5a70, k: K.metal, nv: 3, ex: 0.8 });
    G.legTube(0.1, 0.36, (y) => 0.008 + 0.003 * Math.sin(y * 160), { ...paint('wraps', 0x4a4458, 0x8a80a0), nv: 12, lipB: false });
    G.legTube(0.34, 0.39, 0.012, { c: V, over: true, nv: 2 });
    // scarf wound high around the neck, tails streaming behind
    for (const [y, r, t, tilt] of [[1.19, 0.085, 0.036, 0.012], [1.235, 0.082, 0.03, -0.01]]) {
      b.grid(28, 10, (u, v, q) => {
        const a = u * TAU, s = v * TAU, R = r + t * Math.cos(s) + 0.004 * Math.sin(a * 5);
        q.p = [R * Math.sin(a), y + t * 0.9 * Math.sin(s) - tilt * Math.cos(a) - 0.01 * Math.cos(a * 2 + y), R * Math.cos(a) + 0.005];
        q.ao = 0.85 + 0.15 * Math.sin(s);
      }, { c: y > 1.2 ? SC : tint(SC, 0.88), w: [[B.chest, 0.6], [B.neck, 0.4]], wrap: true, wrapV: true, in: (p, v, u) => [r * Math.sin(u * TAU), y, r * Math.cos(u * TAU)] });
    }
    G.ribbon([[0.03, 1.21, -0.1], [0.1, 1.15, -0.2], [0.2, 1.0, -0.26], [0.3, 0.86, -0.3], [0.4, 0.8, -0.36]], 0.04, { c: SC }, { root: B.chest, bone: B.hemB, sway: 0.6, grow: 0.5, tip: true, twist: (t) => 0.8 * Math.sin(t * 4), nv: 18 });
    G.ribbon([[-0.02, 1.2, -0.1], [0.02, 1.08, -0.18], [0.08, 0.9, -0.22], [0.16, 0.72, -0.26]], 0.036, { c: tint(SC, 0.85) }, { root: B.chest, bone: B.hemB, sway: 0.7, grow: 0.4, tip: true, twist: (t) => -0.6 * t, nv: 14 });
    // shoulder guard on one side
    b.blob([G.ax + 0.01, D.shY + 0.03, 0], [0.075, 0.04, 0.08], { c: 0x5a5a70, k: K.metal, w: [[B.armL, 0.6], [B.clavL, 0.4]], e1: 0.8, nu: 14, nv: 8, rot: rotZ(-0.4) });
    b.blob([G.ax + 0.035, D.shY - 0.01, 0], [0.06, 0.03, 0.07], { c: V, w: [[B.armL, 0.8], [B.clavL, 0.2]], e1: 0.8, nu: 12, nv: 6, rot: rotZ(-0.6) });
  },

  sabrina(G) {
    const { b, body } = G, R = G.O.shirt, K1 = 0x2e2634;
    buildCollar(b, body, K1, { h: 0.05, y: 1.185, flare: 0.004 });
    G.mark(G.front(1.06, 0.0001, 0.012), 0.016, 'eGem', GOLD, 0xe040a0);
    // split tunic tails
    const S = G.drape(0.62, 0.45, { from: 0.88, deep: 0.2 });
    shell(b, S, 0.62, 0.9, 0.01, { ...paint('band', R, K1), f: 0.62, g: 0.03, open: (y) => 0.15 + 0.6 * ss(0.88, 0.62, y), nv: 10, wfn: G.coatW(0.62, 0.6), lip: 0.01 });
    pad(G, R, [0.055, 0.03, 0.058], { dy: 0.025 });
    pad(G, GOLD, [0.058, 0.012, 0.06], { dy: 0.012, dx: 0.012, k: K.metal });
    G.armTube(0.72, 0.76, 0.012, { c: GOLD, k: K.metal, nv: 2 });
    boots(G, 0.5, paint('boot', R, K1), { e: 0.012, flare: 0.012 });
  },

  blaine(G) {
    const { b } = G;
    const J = G.jacket({ bot: 0.52, off: 0.016, btn: 0.98, gap: 0.36, cut: 0.15, vee: 0.8, flare: 0.3, wave: 0.02, m: paint('labcoat', 0xf6f5f0, 0xb4b8c8), lapel: 0xe8e8ee, collar: 0xf6f5f0 });
    G.tie(paint('tie', 0xd8342c, 0xf8b030), { bot: 1.04, w: 0.02 });
    // breast pocket with pens
    const p = J.at(1.07, 0.95, 0.004);
    G.box(p, [0.03, 0.03, 0.006], 0xeeeef2, { rot: rotY(0.95), line: 0.5 });
    [0xe04030, 0xf0a020].forEach((c, i) => b.blob(add(p, [(i - 0.5) * 0.012, 0.035, 0.004 - i * 0.012]), [0.006, 0.022, 0.006], { c, k: K.gloss, w: B.chest, nu: 6, nv: 4, line: 0.3 }));
    G.mark(J.at(1.1, -0.95, 0.008), 0.02, 'eGem', GOLD, 0xf0502a, { yaw: -0.95 });
  },

  giovanni(G) {
    const { b } = G, O1 = G.O.sleeveC, D1 = 0x5a2a18;
    const J = G.jacket({ bot: 0.72, off: 0.018, btn: 0.98, gap: 0.1, cut: 0.2, vee: 0.8, pad: 0.02, waist: 0.004, m: paint('boss', O1, D1), lapel: 0xa8481c, lapelW: 0.42 });
    G.tie({ c: 0xc8202c }, { bot: 0.98, w: 0.02 });
    emblem(b, J.at(1.1, 0.98, 0.012), 0.03, 5, 0x2e2630, 0xf03038, { w: B.chest, yaw: 0.75, d: 0.007 });
  },

  lorelei(G) {
    const { b, body } = G;
    G.skirt({ top: 0.93, bot: 0.5, m: paint('pencil', G.O.pants, 0xf4f4f8), hip: 0.03, shape: (t) => 0.01 + 0.03 * t, amp: 0.003, n: 8, nu: 40, legs: 0.4 });
    buildCollar(b, body, WHITE, { h: 0.022, open: 0.5, y: 1.188 });
    G.mark(G.front(1.08, 0.06, 0.016), 0.022, 'eFlake', 0x3a6ab8, 0xe8f8ff, { yaw: 0.3 });
    for (const y of [0.74, 0.765]) G.armTube(y, y + 0.016, 0.007, { c: y > 0.75 ? 0xd82838 : GOLD, k: K.metal, nv: 1 });
    G.armTube(1.03, 1.05, 0.005, { c: GOLD, k: K.metal, nv: 1 });
  },

  bruno(G) {
    const { b } = G, K1 = 0x2c2a34;
    G.band(0.85, 0.91, 0.018, { c: K1, nv: 3 });
    knot(G, K1, 0.88, 0, 0.24, { w: 0.026, spread: 0.07 });
    // heavy shackles with broken chain links
    const cuff = (fn, y0, y1, e) => {
      fn(y0, y1, e, { c: 0x6a6e80, k: K.metal, nv: 3, lip: 0.014 });
      fn(y0 - 0.004, y0 + 0.012, e + 0.006, { c: 0x3e4050, k: K.metal, nv: 1 });
      fn(y1 - 0.012, y1 + 0.004, e + 0.006, { c: 0x3e4050, k: K.metal, nv: 1 });
    };
    cuff(G.armTube, 0.74, 0.84, 0.016);
    const link = (c, i, w) => b.sweep((t) => { const a = t * TAU, x = Math.cos(a) * 0.014, y = Math.sin(a) * 0.02; return add(c, i % 2 ? [x, y, 0] : [0, y, x]); }, () => [0.006, 0.006], { nu: 5, nv: 10, up: i % 2 ? [0, 0, 1] : [1, 0, 0], c: 0x8a8ea0, k: K.metal, w, mirror: MIR, line: 0.4 });
    const ar = G.armR(0.79)[0] + 0.02;
    for (let i = 0; i < 3; i++) link([G.ax + ar + 0.012 + i * 0.004, 0.78 - i * 0.03, 0], i, B.foreL);
    G.legTube(0.12, 0.2, 0.016, { c: 0x6a6e80, k: K.metal, nv: 3, lip: 0.014 });
    G.legTube(0.2, 0.24, 0.01, { c: K1, nv: 2 });
    // necklace of heavy beads
    G.cord(1.19, 1.1, 0.07, 0x3a2a20, { off: 0.016, r: 0.004, k: K.cloth });
    G.beads(13, 1.19, 1.1, 0.07, 0.013, 0x5a3a2a, { off: 0.018, big: 1.5, bigC: 0xc83a2a });
    G.reshape({ chest: 0.16, depth: 0.14, arm: 0.22, pecs: 0.022, waist: 0.02 });
  },

  agatha(G) {
    const { b, body } = G, V = G.O.shirt;
    const S = G.skirt({ top: 0.93, bot: 0.16, m: paint('dressSkirt', V, 0xe8e0f0), flare: 0.14, hip: 0.04, n: 12, amp: 0.012, pow: 0.7 });
    // apron
    const ap = (u, v, s) => { const th = (u - 0.5) * 2.1 * (1 - 0.2 * ss(0.8, 1, v) ** 2); return S.at(lerp(0.02, 0.72, v), th, 0.022 + s * 0.003 + 0.004 * Math.sin(u * 20) * v); };
    G.sheet(20, 10, ap, (p) => S.wfn(p), paint('apron', 0xf4f0f4, 0xb8a0d8), { c: 0xc8c0d0 });
    G.band(0.905, 0.945, 0.036, { c: 0xf4f0f4, nv: 2 });
    bow(b, G.rear(0.925, 0.0001, 0.06), 0.1, 0xf4f0f4, { w: B.hips, rot: rotY(PI), tails: 1.6 });
    // shawl over the shoulders
    const sh = (u, v, s) => {
      const th = lerp(0.35, TAU - 0.35, u), e = Math.min(th, TAU - th), back = ss(1.2, PI, e);
      const y1 = 1.1 - 0.16 * back * back - 0.06 * ss(1.0, 0.35, e), y = lerp(1.2, y1, v);
      const yy = Math.max(y, 0.9), p = body.at(Math.max(yy, 1.1), th, 0.02 + 0.03 * v + s * 0.004 + 0.03 * Math.abs(Math.sin(th)) * v);
      return [p[0], y, p[2]];
    };
    G.sheet(32, 8, sh, (p) => torsoW(p[1]), paint('cape', 0x3e2a5a, 0xc8a0e8), { c: 0x2e2044 }, { centered: true });
    G.mark(G.front(1.13, 0.0001, 0.03), 0.022, 'eGem', GOLD, 0xa060e0);
    G.reshape({ waist: 0.12, belly: 0.1, chest: 0.08, depth: 0.08 });
  },

  lance(G) {
    const { b, body } = G, OR = 0xf07a28, K1 = 0x2c2c3c, RD = 0xc8283a;
    G.cape({ bot: 0.2, w1: 0.36, back: 0.22, m: paint('dragonCape', K1, OR), inner: { c: RD }, hem: (c) => 0.06 * c * c });
    G.highCollar({ h: 0.15, open: 0.85, flare: 0.09, tip: 0.95, m: paint('cape', K1, OR, { g: 0.3 }), inner: { c: RD } });
    buildCollar(b, body, 0x1e2440, { h: 0.045, y: 1.185 });
    // mantle clasps and cord
    for (const s of [1, -1]) G.mark(G.front(1.13, s * 0.09, 0.03), 0.024, 'eGem', GOLD, RD, { yaw: s * 0.5 });
    G.cord(1.13, 1.1, 0.09, GOLD, { off: 0.03, r: 0.005 });
    pad(G, K1, [0.072, 0.032, 0.078], { dy: 0.04, dx: 0.0 });
    pad(G, OR, [0.072, 0.012, 0.077], { dy: 0.025, dx: 0.01 });
    G.band(0.86, 0.905, 0.016, { c: K1, k: K.leather });
    G.mark(G.front(0.882, 0.0001, 0.024), 0.03, 'eGem', GOLD, RD, { w: B.hips, sq: 1, tall: 0.8 });
    G.ball(body.at(0.88, 0.8, 0.04), 0.026, 0xe03030, 0.8); G.ball(body.at(0.88, -0.8, 0.04), 0.026, 0x3a3a48, -0.8);
    boots(G, 0.36, paint('boot', K1, OR), { e: 0.016, flare: 0.016 });
    G.armTube(0.73, 0.77, 0.014, { c: K1, k: K.leather, nv: 2 });
  },

  fuji(G) {
    const { b, body } = G, H1 = 0x6a5a8a, T = 0xd8c8a0;
    buildCollar(b, body, T, { h: 0.025, open: 0.5, y: 1.185 });
    G.skirt({ top: 0.92, bot: 0.12, m: paint('robeSkirt', G.O.shirt, 0x4a6a5a), flare: 0.08, hip: 0.03, zk: 1.1, n: 10, amp: 0.008, nu: 40 });
    G.band(0.87, 0.95, 0.03, { c: 0x4a6a5a, nv: 3 });
    G.jacket({ bot: 0.5, off: 0.042, btn: 1.0, gap: 0.5, cut: 0.1, vee: 0.75, flare: 0.3, wave: 0.015, pad: 0.004, m: paint('haori', H1, T), lapel: false, collar: false });
    G.wideSleeve(0.78, { ...paint('band', H1, T), g: 0.035, drop: 0.12, loose: 0.024, flare: 0.02, inner: T });
    G.cord(1.06, 1.04, 0.07, 0xc84a4a, { off: 0.05, r: 0.006 });
    G.beads(15, 1.19, 0.99, 0.06, 0.013, 0x7a4a2a, { off: 0.022, big: 1.6, bigC: 0xc84a4a });
  },

  captain(G) {
    const { b } = G, N = G.O.shirt;
    const S = G.drape(0.72, 0.1, { deep: 0.06, wave: 0.003 });
    shell(b, S, 0.72, 0.9, 0.012, { ...paint('naval', N, WHITE), f: 0.72, nv: 8, wfn: G.coatW(0.72), lip: 0.012 });
    G.tie({ c: 0x1e2440 }, { bot: 1.08, w: 0.018 });
    // lapels
    b.grid(4, 10, (u, v, q) => { const y = lerp(1.06, 1.185, v), x0 = (y - 1.06) * 0.55, w = 0.05 * Math.sin(Math.min(1, v * 1.05) * PI * 0.8) + 0.004; q.p = G.front(y, x0 * 1.1 + u * w + 0.002, 0.014 + 0.005 * (1 - u)); q.w = torsoW(y); }, { c: tint(N, 0.8), mirror: MIR, in: (p) => [0, p[1], 0], line: 0.6 });
    // fringed epaulettes
    pad(G, GOLD, [0.06, 0.016, 0.045], { k: K.metal, dy: 0.05, dx: -0.01, e: 0.5 });
    for (let i = 0; i < 9; i++) {
      const a = lerp(-1.6, 1.6, i / 8), p = [G.ax + 0.02 + Math.cos(a) * 0.045, D.shY + 0.035, Math.sin(a) * 0.05];
      b.sweep((t) => add(p, [0.012 * t, -0.045 * t, 0]), () => [0.007, 0.007], { nu: 4, nv: 2, c: 0xd8a030, k: K.metal, w: [[B.armL, 0.7], [B.clavL, 0.3]], mirror: MIR, line: 0.3 });
    }
    G.mark(G.front(1.08, 0.1, 0.016), 0.03, 'eMedals', 0xffffff, 0xffffff, { sq: 1, tall: 0.35, yaw: 0.5, d: 0.005 });
    G.mark(G.front(1.03, 0.1, 0.016), 0.016, 'eAnchor', GOLD, N, { yaw: 0.5 });
    // aiguillette
    b.sweep(spline([G.front(1.15, -0.14, 0.02), G.front(1.04, -0.11, 0.025), G.front(1.06, -0.06, 0.022)]), () => [0.007, 0.007], { nu: 6, nv: 12, c: GOLD, k: K.metal, w: B.chest, line: 0.4 });
    b.sweep(spline([G.front(1.15, -0.15, 0.02), G.front(0.99, -0.12, 0.025), G.front(1.04, -0.06, 0.022)]), () => [0.006, 0.006], { nu: 6, nv: 12, c: GOLD, k: K.metal, w: B.chest, line: 0.4 });
  },

  president(G) {
    const S1 = G.O.sleeveC;
    const J = G.jacket({ bot: 0.72, off: 0.018, btn: 0.96, gap: 0.22, cut: 0.25, vee: 0.8, pad: 0.012, m: paint('suit', S1, tint(S1, 0.7)), lapel: tint(S1, 0.78), lapelW: 0.45 });
    G.tie(paint('tie', 0x2e5aa8, 0xe8c050), { bot: 1.03, w: 0.022 });
    G.box(J.at(1.08, 1.05, 0.004), [0.022, 0.014, 0.006], WHITE, { rot: (p) => rotY(1.05)(rotZ(-0.3)(p)), line: 0.4 });
    G.mark(J.at(1.1, -0.85, 0.016), 0.016, 'eMaster', 0x7a4ac0, 0xf060a0, { yaw: -0.85 });
  },

  safariman(G) {
    const { b, body } = G;
    G.band(0.855, 0.9, 0.016, { c: 0x6a4428, k: K.leather });
    G.box(G.front(0.878, 0.0001, 0.022), [0.026, 0.022, 0.008], GOLD, { k: K.metal, w: B.hips });
    for (const th of [0.7, 1.15, -0.7]) G.mark(body.at(0.87, th, 0.04), 0.027, 'eSafari', 0x7a8a48, 0x4a5a30, { w: B.hips, yaw: th, d: 0.027 });
    G.box(body.at(0.85, -1.4, 0.035), [0.04, 0.045, 0.025], 0x8a5a34, { k: K.leather, w: B.hips, rot: rotY(-1.4) });
    // neckerchief
    buildCollar(b, body, 0xc8402c, { h: 0.03, y: 1.185, flare: 0.01 });
    b.grid(8, 6, (u, v, q) => { const y = lerp(1.18, 1.1, v); q.p = G.front(y, (u - 0.5) * 0.09 * (1 - v) + 0.0001, 0.018); }, { c: 0xc8402c, w: B.chest, in: (p) => [0, p[1], 0] });
    // binoculars
    G.cord(1.19, 1.06, 0.05, 0x4a3020, { off: 0.016, r: 0.005, k: K.leather });
    const bc = G.front(1.02, 0.0001, 0.045);
    for (const s of [1, -1]) {
      b.sweep((t) => add(bc, [s * 0.03, lerp(0.04, -0.045, t), 0.01 * t]), (t) => { const r = lerp(0.02, 0.028, t) * (t === 0 || t === 1 ? 0.85 : 1); return [r, r]; }, { nu: 12, nv: 6, c: 0x3a3e48, k: K.gloss, w: B.chest });
      b.blob(add(bc, [s * 0.03, -0.046, 0.01]), [0.022, 0.005, 0.022], { c: 0x6ab0e0, k: K.gloss, w: B.chest, nu: 10, nv: 4, line: 0 });
    }
    G.box(bc, [0.03, 0.015, 0.012], 0x2a2c34, { w: B.chest });
    pad(G, 0x8a7a50, [0.045, 0.01, 0.03], { dy: 0.045, dx: -0.02, e: 0.5 });
  },
};

export function buildHero(b, body, L) {
  const G = gearKit(b, body, L);
  HEADWEAR[L.heroId]?.(b, L, G);
  OUTFITS[L.heroId]?.(G);
}
