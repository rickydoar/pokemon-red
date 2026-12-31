import { QUALITY } from '../../../shared.js';
import { S, PAT, FIN, paint, matte, brass, seg, disc, prism, roundRect, archPts, TAU, HP, FONT, text } from './kit.js';
import { SHIP, MID, SEA, HOUSE, STERN, halfBeam, outline } from './ship-layout.js';
import * as P from './ship-props.js';

const { C } = P;
const W = (s, y, f) => SHIP.w(s, y, f);
// kit-local coordinates inside SHIP.push(K): x = s, z = -f

/** Footprint with a rounded aft face, as [x, z] in kit space. */
function plan(cx, hw, f0, f1, r, n = 6, r2 = 3) {
  const pts = [];
  const arc = (x, f, rad, a0) => { for (let i = 0; i <= n; i++) { const a = a0 + (i / n) * HP; pts.push([x + Math.cos(a) * rad, -(f + Math.sin(a) * rad)]); } };
  arc(cx + hw - r, f0 + r, r, -HP); arc(cx + hw - r2, f1 - r2, r2, 0); arc(cx - hw + r2, f1 - r2, r2, HP); arc(cx - hw + r, f0 + r, r, Math.PI);
  return pts;
}
const grow = (o, d) => plan(o.cx, o.hw + d, o.f0 - d, o.f1 + d, Math.max(0.3, o.r + d), 6, 3 + d);

/** Walk the wall of a footprint, calling fn(x, z, ry, len) for spots every `gap` meters. */
function along(pts, gap, fn, skip = () => false) {
  let carry = gap / 2, i = 0;
  for (let k = 0; k < pts.length; k++) {
    const [ax, az] = pts[k], [bx, bz] = pts[(k + 1) % pts.length], len = Math.hypot(bx - ax, bz - az);
    if (len < 1e-4) continue;
    const tx = (bx - ax) / len, tz = (bz - az) / len, nx = -tz, nz = tx; // outward for this winding
    let t = carry;
    for (; t < len; t += gap) { const x = ax + tx * t, z = az + tz * t; if (!skip(x, -z)) fn(x, z, Math.atan2(nx, nz), i++); }
    carry = t - len;
  }
}

function band(K, o, y0, y1, d = 0.03) {
  const pts = grow(o, d);
  for (let k = 0; k < pts.length; k++) {
    const [ax, az] = pts[k], [bx, bz] = pts[(k + 1) % pts.length], len = Math.hypot(bx - ax, bz - az) || 1;
    K.face([[ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az]], [-(bz - az) / len, 0, (bx - ax) / len]);
  }
}

function tier(K, o, y0, h, over = 0.7) {
  S(K, C.white, 0); prism(K, grow(o, 0), y0, y0 + h, { b: 0 });
  if (h > 1) { paint(K, C.navy); band(K, o, y0, y0 + 0.4); paint(K, C.red); band(K, o, y0 + h - 0.36, y0 + h - 0.24); }
  // overhanging deck slab
  paint(K, C.white); prism(K, grow(o, over), y0 + h, y0 + h + 0.32, { b: 0.06, back: true, ks: 1 });
  matte(K, 0xb88a5c); prism(K, grow(o, over - 0.15), y0 + h + 0.32, y0 + h + 0.34, { b: 0 });
  brass(K); band(K, o, y0 + h + 0.1, y0 + h + 0.18, over + 0.02);
  return y0 + h + 0.34;
}

/** Vertical wall strip around a closed [s,f] outline (counterclockwise). */
function skirt(K, O, y0, y1, o0 = 0, o1 = 0, k0 = 1, k1 = 1) {
  const n = O.length; let len = 0, pa, pb;
  for (let j = 0; j <= n; j++) {
    const i = j % n, a = O[(i + n - 1) % n], b = O[(i + 1) % n], [s, f] = O[i];
    const tx = b[0] - a[0], tf = b[1] - a[1], l = Math.hypot(tx, tf) || 1, nx = tf / l, nf = -tx / l;
    if (j) len += Math.hypot(s - O[j - 1][0], f - O[j - 1][1]);
    const va = K.v(s + nx * o0, y0, -(f + nf * o0), nx, 0, -nf, len, y0, k0), vb = K.v(s + nx * o1, y1, -(f + nf * o1), nx, 0, -nf, len, y1, k1);
    if (j) K.quad(pa, va, vb, pb);
    pa = va; pb = vb;
  }
}

function hull(K) {
  const O = outline(120);
  S(K, C.navy, PAT.hull, 1); skirt(K, O, SEA - 1.5, -0.9, -0.5, -0.1, 0.7, 1);
  paint(K, C.red); skirt(K, O, SEA - 1.5, SEA + 0.45, -0.45, -0.33);
  paint(K, C.white); skirt(K, O, -0.9, 0.12, -0.1, 0.05);
  brass(K); skirt(K, O, -0.75, -0.62, -0.06, -0.04);
  // gunwale cap
  paint(K, C.white);
  const inner = outline(120, 0.35);
  for (let i = 0; i < O.length; i++) {
    const j = (i + 1) % O.length, q = (p, y) => [p[0], y, -p[1]];
    K.face([q(O[i], 0.12), q(O[j], 0.12), q(inner[j], 0.12), q(inner[i], 0.12)], [0, 1, 0]);
    const tx = inner[j][0] - inner[i][0], tf = inner[j][1] - inner[i][1], l = Math.hypot(tx, tf) || 1;
    K.face([q(inner[i], 0), q(inner[j], 0), q(inner[j], 0.12), q(inner[i], 0.12)], [-tf / l, 0, -tx / l], 0.85);
  }
  // portholes along the hull
  for (let f = -20; f < 90; f += 3) for (const sd of [-1, 1]) {
    const s = MID + sd * (halfBeam(f) - 0.2), ds = (halfBeam(f + 1) - halfBeam(f - 1)) / 2;
    const ry = Math.atan2(sd, ds); // outward normal (sd, -ds) in (s,f) is (sd, ds) in (x,z)
    K.push(s, -1.35, -f, ry);
    brass(K); disc(K, 0, 0, 0, 0.3, 0.08, 10, 0);
    S(K, 0x9ab8e0, 0, FIN.glass); disc(K, 0, 0, 0.08, 0.22, 0.02, 10, 0);
    K.pop();
  }
}

/** Raked elliptical funnel. Returns the mouth in world space. */
function funnel(K, s, y, f, rx, rz, h, rake = 0.16) {
  const n = seg(32, 18);
  const at = (t, a, k = 1) => { const tp = (1 - 0.12 * t) * k; return [s + Math.cos(a) * rx * tp, y + t * h, -(f - t * h * rake) + Math.sin(a) * rz * tp]; };
  const shell = (t0, t1, k = 1, col, fx = 1) => {
    S(K, col, 0, fx);
    K.grid(n, 2, (u, v) => { const t = t0 + (t1 - t0) * v; return [...at(t, u * TAU, k), 0.82 + 0.2 * t]; }, { n: (p) => { const t = (p[1] - y) / h; return [(p[0] - s) / (rx * rx), 0.05, (p[2] + (f - t * h * rake)) / (rz * rz)]; } });
  };
  shell(0, 0.5, 1, C.red);
  shell(0.5, 0.53, 1.01, C.navy, 0);
  shell(0.53, 0.74, 1, C.white);
  shell(0.74, 0.77, 1.01, C.navy, 0);
  shell(0.77, 1, 1, 0x3a3e50, 0);
  shell(0.97, 1.01, 1.04, 0x3a3e50, 0);
  shell(0, 0.06, 1.06, C.white);
  // lip and throat
  paint(K, C.black);
  K.grid(n, 1, (u, v) => at(1.01, u * TAU, 1.04 - v * 0.14), { n: () => [0, 1, 0] });
  matte(K, 0x15151c);
  K.grid(n, 1, (u, v) => at(1.01 - v * 0.15, u * TAU, 0.9), { n: (p) => [s - p[0], 0.3, -(f - h * rake) - p[2]] });
  K.grid(n, 1, (u, v) => at(0.88, u * TAU, 0.92 * (1 - v) + 0.001), { n: () => [0, 1, 0] });
  // exhaust pipes
  chrome2(K);
  for (const o of [-0.35, 0.35]) { const [x, yy, z] = at(0.9, 0, 0); K.cyl(x + o * rx, yy, z, 0.35, 0.35, h * 0.13, 8); }
  // steam pipes flanking the crest
  brass(K);
  for (const ang of [HP - 0.75, HP + 0.75]) { const a = at(0.02, ang, 1.05), b = at(0.5, ang, 1.05); K.rod(a, b, 0.1, 0.1, 6); K.ball(b[0], b[1], b[2], 0.16, 0.2, 0.16, 6, 4); }
  // crest on the white band, facing aft and both beams
  for (const ang of [HP]) {
    const t = 0.635, [x, yy, z] = at(t, ang, 1.0), cz = -(f - t * h * rake);
    K.push(x, yy, z, Math.atan2(x - s, z - cz), Math.atan(rake) * Math.sin(ang));
    paint(K, C.red); disc(K, 0, 0, -0.4, h * 0.09, 0.5, seg(20, 12), 0.03);
    P.anchor(K, 0, 0, 0.12, h * 0.14, (k) => paint(k, C.white));
    K.pop();
  }
  const top = at(1.02, 0, 0);
  return K.world(...top).toArray();
}
const chrome2 = (K) => S(K, 0x8a90a0, 0, FIN.chrome);

function stairs(K, s, f, w, h, run) {
  const n = Math.round(h / 0.24);
  for (let i = 0; i < n; i++) {
    const y = ((i + 1) / n) * h, z = -(f - run + ((i + 0.5) / n) * run);
    paint(K, C.white); K.box(s, y - 0.12, z, w, 0.24, run / n + 0.02, { b: 0 });
    S(K, C.teak, 'wood'); K.box(s, y + 0.02, z, w, 0.04, run / n + 0.04, { b: 0 });
  }
  for (const sd of [-1, 1]) {
    const x = s + sd * (w / 2 + 0.06);
    paint(K, C.white); K.beam([x, 0, -(f - run)], [x, h - 0.1, -f], 0.12, 0.4, { b: 0.02 });
    S(K, C.teak, 'wood', 1); K.rod([x, 1.0, -(f - run)], [x, h + 0.95, -f], 0.05, 0.05, 6);
    paint(K, C.white); for (let i = 0; i <= 4; i++) { const t = i / 4; K.rod([x, t * h, -(f - run + t * run)], [x, t * h + 0.98, -(f - run + t * run)], 0.03, 0.03, 4, { top: false }); }
  }
}

function mast(K, s, y, f, h, yard) {
  paint(K, C.white); K.cyl(s, y, -f, 0.32, 0.12, h, 10);
  paint(K, C.cream); K.cyl(s, y, -f, 0.6, 0.45, 1.2, 10);
  const yy = y + h * 0.68;
  paint(K, C.white); K.rod([s - yard, yy, -f], [s + yard, yy, -f], 0.1, 0.1, 6);
  K.rod([s - yard * 0.55, y + h * 0.86, -f], [s + yard * 0.55, y + h * 0.86, -f], 0.07, 0.07, 5);
  matte(K, 0x4a4a55);
  for (const sd of [-1, 1]) K.rod([s + sd * yard, yy, -f], [s, y + h * 0.97, -f], 0.025, 0.025, 3, { top: false });
  // crow's nest
  paint(K, C.navy); K.lathe(s, y + h * 0.5, -f, [[0.3, 0], [0.9, 0.3], [1.0, 1.2], [0.9, 1.2], [0.85, 0.5, 0.6]], 12);
  brass(K); K.ball(s, y + h + 0.1, -f, 0.2);
  return { top: W(s, y + h, f), yard: [W(s - yard, yy, f), W(s + yard, yy, f)], nest: W(s, y + h * 0.5 + 1.3, f) };
}

/** Builds the liner. Returns anchor points for effects and onlookers. */
export function buildShip(K, D, cloth, signs, fx) {
  const out = { seats: [], mouths: [] };
  const seat = (s, y, f, turn = 0) => out.seats.push([...W(s, y, f), SHIP.ry + turn]);
  SHIP.push(K); SHIP.push(D);
  hull(K);

  // ---- main rail
  const rail = outline(140, 0.2).map(([s, f]) => [s, -f]);
  P.railing(K, rail, 0.12, { closed: true, h: 0.98, gap: 2.4 });
  for (let f = -24; f <= 30; f += 12) for (const sd of [-1, 1]) {
    const ff = f + (sd > 0 ? 6 : 0), s = MID + sd * (halfBeam(ff) - 0.32), ds = (halfBeam(ff + 1) - halfBeam(ff - 1)) / 2;
    K.push(s, 0.68, -ff, Math.atan2(-sd, -ds)); P.lifeRing(K, 0, 0, 0.02, 0.34); K.pop();
  }

  // ---- deckhouse, kept low so the funnels fit the battle cameras
  const T1 = { cx: MID, hw: 11.5, f0: HOUSE, f1: 96, r: 6 };
  const T2 = { cx: MID, hw: 9, f0: HOUSE + 6, f1: 92, r: 5 };
  const T3 = { cx: MID, hw: 7.8, f0: HOUSE + 9, f1: 86, r: 4 };
  const y1 = tier(K, T1, 0, 2.9, 0.8), y2 = tier(K, T2, y1, 0.9, 0.3), y3 = tier(K, T3, y2, 0.2, 0.1);
  const far = (x, f) => f > HOUSE + 30;
  along(grow(T1, 0), 2.3, (x, z, ry, i) => { K.push(x, 0, z, ry); P.cabinWindow(K, 0, 1.5, 0, 1.5, 1.2, i % 4 === 1); K.pop(); }, (x, f) => far(x, f) || (f < HOUSE + 1.5 && Math.abs(x - MID) < 7.6));
  along(grow(T2, 0), 1.5, (x, z, ry, i) => { K.push(x, y1, z, ry); P.porthole(K, 0, 0.45, 0, 0.24, i % 4 === 1); K.pop(); }, far);

  // grand entrance
  K.push(MID, 0, -HOUSE);
  paint(K, C.cream); K.extrude(archPts(7.4, 2.9, 0.5, 10), 0, 0.25, { b: 0.05, back: false });
  S(K, C.mahog, 'wood', 1); K.extrude(archPts(4.8, 2.7, 0.6, 10), 0.25, 0.35, { b: 0.03, back: false });
  S(K, 0xe89a58, 0, 6);
  for (const sd of [-1, 1]) for (let i = 0; i < 2; i++) K.box(sd * (0.56 + i * 1.08), 1.15, 0.37, 0.88, 2.0, 0.04, { b: 0 });
  brass(K); K.box(0, 1.15, 0.4, 0.1, 2.3, 0.06, { b: 0 }); K.box(0, 2.2, 0.4, 4.4, 0.1, 0.06, { b: 0 });
  for (const sd of [-1, 1]) K.box(sd * 1.1, 1.15, 0.4, 0.08, 2.1, 0.05, { b: 0 });
  for (const sd of [-1, 1]) {
    paint(K, C.white); K.cyl(sd * 3.1, 0, 0.5, 0.28, 0.24, 2.9, 12, { k0: 0.8 });
    brass(K); K.cyl(sd * 3.1, 0, 0.5, 0.36, 0.34, 0.3, 12); K.cyl(sd * 3.1, 2.65, 0.5, 0.28, 0.38, 0.25, 12);
  }
  P.awning(K, 0, 3.0, 0.3, 5.4, 1.6, C.red);
  matte(K, 0xa82a30); K.box(0, 0.015, 2.0, 3.2, 0.03, 3.8, { b: 0 });
  brass(K); for (const sd of [-1, 1]) K.box(sd * 1.5, 0.035, 2.0, 0.08, 0.01, 3.8, { b: 0 });
  K.pop();

  // name board crowning the entrance
  const name = signs.add(1024, 192, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2c5cb4'); gr.addColorStop(1, '#162e6c');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#f0c060'; g.lineWidth = 8; g.strokeRect(12, 12, w - 24, h - 24);
    g.lineWidth = 2; g.strokeRect(25, 25, w - 50, h - 50);
    text(g, 'S.S. ANNE', w / 2, h / 2 + 8, 150, w - 250, { font: FONT.serif, style: '700', fill: '#ffe6a8', stroke: '#0e1e48', lw: 12, spacing: 0.07 });
    g.fillStyle = '#f0c060';
    for (const x of [82, w - 82]) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -HP + (i * Math.PI) / 5, r = i % 2 ? 13 : 32; g.lineTo(x + Math.cos(a) * r, h / 2 + Math.sin(a) * r); } g.fill(); }
  });
  K.push(MID, y1 + 0.85, -(HOUSE - 0.3));
  paint(K, C.white); K.extrude(roundRect(8.4, 1.9, 0.5), -0.4, 0.1, { b: 0.06 });
  brass(K); K.extrude(roundRect(8.0, 1.62, 0.3), 0.1, 0.2, { b: 0.03, back: false });
  signs.put(K, name, 0, 0, 0.23, 7.7, 1.44);
  for (const sd of [-1, 1]) { brass(K); K.ball(sd * 4.3, 0.2, -0.15, 0.22, 0.22, 0.22, 8, 6); paint(K, C.white); K.box(sd * 4.3, -0.4, -0.15, 0.3, 1.0, 0.4, { b: 0.04 }); }
  K.pop();

  // stairs up to the promenade
  for (const sd of [-1, 1]) stairs(K, MID + sd * 6.0, HOUSE - 0.2, 2.0, y1, 4.6);

  const railOf = (o, d, y, fMax, gapMid = 0) => {
    const pts = grow(o, d).filter(([, z]) => -z < fMax);
    const right = [...pts.filter(([x]) => x > o.cx), [o.cx + o.hw + d, -fMax]], left = [[o.cx - o.hw - d, -fMax], ...pts.filter(([x]) => x <= o.cx)];
    if (gapMid) { P.railing(K, [...left, [o.cx - gapMid, -(o.f0 - d)]], y, { h: 1.0, lo: true }); P.railing(K, [[o.cx + gapMid, -(o.f0 - d)], ...right], y, { h: 1.0, lo: true }); }
    else P.railing(K, [...left, ...right], y, { h: 1.0, lo: true });
  };
  railOf(T1, 0.6, y1, HOUSE + 34, 4.4); railOf(T2, 0.15, y2, HOUSE + 30);

  // onlookers on the promenade decks
  const step = 1.1 / Math.min(1.1, 0.4 + QUALITY.k * 0.6);
  for (const sd of [-1, 1]) {
    for (let x = 5.0; x < 11; x += step) { const f = HOUSE + 0.1 + Math.max(0, x - 5.5) ** 2 * 0.09; if (K.R() < 0.85) seat(MID + sd * x, y1, f + K.rnd(0, 0.7), sd * Math.max(0, x - 5.5) * 0.15); }
    for (let f = HOUSE + 7; f < HOUSE + 26; f += step * 1.7) if (K.R() < 0.6 && Math.abs(f - HOUSE - 9) > 1.5 && Math.abs(f - HOUSE - 20) > 1.5) seat(MID + sd * 11.4, y1, f, sd * 1.2);
    for (let x = 0.6; x < 7.5; x += step * 1.1) if (K.R() < 0.8) seat(MID + sd * x, y2, T2.f0 + 0.4 + Math.max(0, x - 3.6) ** 2 * 0.1 + K.rnd(0, 0.4), sd * 0.2);
  }

  // ---- twin funnels
  const FH = 8.0, FUN = [[-4.1, T3.f0 + 6], [4.1, T3.f0 + 12]];
  for (const [o, f] of FUN) {
    paint(K, C.white); K.push(MID + o, y3, -f, 0, 0, 0, [1, 1, 1.25]); K.cyl(0, 0, 0, 3.4, 3.3, 0.45, seg(28, 14)); K.pop();
    out.mouths.push(funnel(K, MID + o, y3 + 0.3, f, 3.05, 3.7, FH, 0.2));
  }
  for (const sd of [-1, 1]) {
    P.cowl(K, MID + sd * 10.3, y1, HOUSE + 9, sd * 0.5, 0.9);
    P.cowl(K, MID + sd * 10.3, y1, HOUSE + 20, sd * 0.9, 0.9);
    for (const f of [HOUSE + 14, HOUSE + 24]) P.lifeboat(K, MID + sd * 13.9, 5.2, f, sd * HP, 7);
  }

  // ---- masts
  const fore = mast(K, MID, y3, 82, 13, 5);
  const aft = mast(K, MID, y3, T3.f0 + 21, 10, 4.2);
  const fly = [-SHIP.fx * 0.3 + SHIP.rx, -SHIP.fz * 0.3 + SHIP.rz];
  cloth.flag([aft.top[0], aft.top[1] - 0.2, aft.top[2]], fly[0], fly[1], 3.6, 2.3, C.navy, 0xffd060);
  cloth.streamer(fore.top, fly[0], fly[1], 10, 1.4, C.red, C.white);
  // radar pedestal between the funnels
  paint(K, C.white); K.cyl(MID, y3, -(T3.f0 + 1.5), 0.5, 0.3, 1.6, 10);
  out.radar = W(MID, y3 + 1.8, T3.f0 + 1.5);

  // ---- dressing on the open deck, all outside the camera ring
  const edge = (f, sd, inset) => MID + sd * (halfBeam(f) - inset);
  for (const sd of [-1, 1]) {
    P.planterBox(K, MID + sd * 4.3, 0, HOUSE - 0.9, 0, 1.6, sd + 1);
    P.pottedPalm(K, MID + sd * 9.2, 0, HOUSE - 0.2, 3.0);
    fx.halo(P.deckLamp(K, MID + sd * 2.4, 0, HOUSE - 4.2, 2.3), 1.0, 0xffb060, 0.3);
    P.planterBox(K, MID + sd * 3, y1, HOUSE + 4.5, 0, 3, sd + 1);
    P.planterBox(K, MID + sd * 11.0, 0, HOUSE + 2.2, sd * 0.8, 2.4, sd + 2);
  }
  // lounge corners toward the bow shoulders and the stern quarters
  const lounge = (s, f, ry, col) => {
    K.push(s, 0, -f, ry);
    P.parasol(K, 0, 0, 0, col);
    P.deckChair(K, -1.25, 0, 0.3, 0.25, col); P.deckChair(K, 1.25, 0, 0.3, -0.25, col);
    K.pop();
  };
  const face = (s, f) => Math.atan2(-s, f); // local +Z toward the origin
  for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) { const f = 20 + i * 2.2, s = edge(f, sd, 1.8); P.deckChair(K, s, 0, -f, face(s, f), i % 2 ? C.red : C.blue); }
  lounge(edge(-17, 1, 3), -17, face(edge(-17, 1, 3), -17), C.teal);
  lounge(edge(-18, -1, 3), -18, face(edge(-18, -1, 3), -18), C.yellow);
  for (const [f, sd] of [[-8, 1], [8, 1], [14, -1], [14, 1]]) {
    P.bollard(K, edge(f, sd, 1.0), 0, -f, HP);
    P.ropeCoil(K, edge(f + 2, sd, 1.3), 0, -(f + 2), 0.55);
  }
  P.trunk(K, MID - 13.2, 0, -(HOUSE + 6), 0.3, 0x8a3a2a, 1.3); P.trunk(K, MID - 13.1, 0.78, -(HOUSE + 6), 0.6, 0x2f6a5a, 1.0); P.trunk(K, MID - 14.3, 0, -(HOUSE + 7.4), 1.2, 0xc89a50, 1.1);
  P.trunk(K, MID + 13.4, 0, -(HOUSE + 6), -0.4, 0x34508a, 1.3); P.trunk(K, MID + 13.5, 0.78, -(HOUSE + 6), -0.1, 0xb04a3a, 1.0);

  // ---- stern: a raised quarterdeck lounge with a helm and the ensign
  const QF = -27;
  const qpts = [];
  for (let i = 0; i <= 24; i++) { const f = QF + (STERN + 0.4 - QF) * (1 - (1 - i / 24) ** 1.4); qpts.push([MID + Math.max(0, halfBeam(f) - 0.4), -f]); }
  const qall = [...qpts, ...qpts.slice(0, -1).reverse().map(([x, z]) => [2 * MID - x, z])];
  const QY = 1.6;
  paint(K, C.white); prism(K, qall, 0, QY, { b: 0.05 });
  S(K, 0xb07a4c, 'planks'); prism(K, qall.map(([x, z]) => [MID + (x - MID) * 0.98, z]), QY, QY + 0.03, { b: 0 });
  const qw = halfBeam(QF) - 0.4;
  paint(K, C.navy); K.box(MID, 0.25, -QF + 0.02, qw * 2, 0.5, 0.06, { b: 0 });
  brass(K); K.box(MID, QY - 0.15, -QF + 0.03, qw * 2, 0.1, 0.06, { b: 0 });
  for (let x = -qw + 2; x <= qw - 2; x += 2.6) if (Math.abs(x) > 4) P.porthole(K, MID + x, 0.95, -QF, 0.3, Math.round(x) % 3 === 0);
  stairs(K, MID, QF, 6, QY, -3.2);
  for (const sd of [-1, 1]) {
    P.railing(K, [[MID + sd * 3.2, -QF - 0.1], [MID + sd * (qw - 0.1), -QF - 0.1]], QY, { h: 1.0 });
    P.railing(K, qpts.map(([x, z]) => [MID + sd * (x - MID), z]), QY, { h: 1.0, lo: true });
    for (let x = 4; x < qw - 1; x += step * 1.3) if (K.R() < 0.7) seat(MID + sd * x, QY, QF - 0.8 - K.rnd(0, 0.8), Math.PI);
    P.pottedPalm(K, MID + sd * (qw - 4), QY, QF - 4, 4.5);
    P.planterBox(K, MID + sd * 8, 0, QF + 0.6, 0, 4, sd + 1);
    fx.halo(P.deckLamp(K, MID + sd * 3.6, 0, QF + 3.4, 2.8), 1.2, 0xffb060, 0.35);
  }
  // helm pedestal and a pergola
  S(K, C.mahog, 'wood', 1); K.box(MID, QY + 0.7, -(QF - 5), 1.0, 1.4, 0.8, { b: 0.08 });
  brass(K); K.ball(MID, QY + 1.6, -(QF - 5), 0.35, 0.3, 0.35, 12, 8);
  P.wheel(K, MID, QY + 1.5, -(QF - 4.4), 1.0);
  for (const sd of [-1, 1]) {
    K.push(MID + sd * 8, QY, -(QF - 8), Math.PI); P.parasol(K, 0, 0, 0, sd > 0 ? C.red : C.blue, 2.2); P.deckChair(K, -1.3, 0, 0.4, 0.2, C.navy); P.deckChair(K, 1.3, 0, 0.4, -0.2, C.navy); K.pop();
    P.capstan(K, MID + sd * 5, QY, -(STERN + 9));
  }
  const staff = [MID, QY, -(STERN + 2)];
  paint(K, C.white); K.rod(staff, [MID, QY + 9, -(STERN - 0.5)], 0.14, 0.07, 8);
  brass(K); K.ball(MID, QY + 9.1, -(STERN - 0.5), 0.18);
  const staffTop = W(MID, QY + 8.8, STERN - 0.4);
  cloth.flag(staffTop, fly[0], fly[1], 4.2, 2.8, C.red, C.white);
  const poles = [];
  for (const sd of [-1, 1]) {
    const f = -24, s = edge(f, sd, 0.8);
    paint(K, C.white); K.cyl(s, 0, -f, 0.16, 0.09, 8, 8);
    brass(K); K.ball(s, 8.1, -f, 0.18);
    poles.push(W(s, 7.8, f));
  }
  K.pop(); D.pop();

  for (const sd of [-1, 1]) {
    const i = sd > 0 ? 1 : 0;
    cloth.bunting(D, aft.yard[i], W(MID + sd * 11.6, y1 + 1.1, HOUSE + 5), 1.2, 0.75);
    cloth.bunting(D, aft.yard[i], W(MID + sd * 12, y1 + 1.1, HOUSE + 32), 1.0, 0.8);
    cloth.bunting(D, fore.yard[i], W(MID + sd * 12, y1 + 1.1, 76), 1.0, 0.85);
    cloth.bunting(D, poles[i], staffTop, 1.2, 0.7, { every: 1.5 });
    const m = out.mouths[i];
    for (const o of [-5, 5]) cloth.line(D, [m[0], m[1] - 2.2, m[2]], W(MID + sd * 7.6, y3, FUN[i][1] + o));
  }
  cloth.bunting(D, [aft.top[0], aft.top[1] - 2.8, aft.top[2]], [fore.top[0], fore.top[1] - 1, fore.top[2]], 1.2, 0.8);
  return out;
}
