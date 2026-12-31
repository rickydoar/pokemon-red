import { C, PX, PI, HP, TAU, seg, cnt, conc, paint, steel, glow, plain, bx, strut, ring, alongX, boltPts, insulator, cable, dangle, pipe, gauge, girder, pylon, ivy, vine, clump, shrub, weeds, sapling, rubble, rebar, drum, spool, lampPost, curve } from './kit.js';

// Floor, perimeter, gate, dais and the clutter of the generator yard.

// ---------------- floor ----------------
export function buildFloor(P) {
  const { F: K, site } = P, { x0, z0, x1, z1, nook, ramp } = site;
  K.mat(0xb0aaa0, 'plain', PX.floor);
  const st = site.level ? 4 : 1;
  const patch = (a, b, c, d, f = site.y) => {
    const nu = Math.max(1, Math.ceil((c - a) / st)), nv = Math.max(1, Math.ceil((d - b) / st));
    K.grid(nu, nv, (u, v) => { const x = a + (c - a) * u, z = b + (d - b) * v; return [x, f(x, z), z]; }, { n: () => [0, 1, 0], su: c - a, sv: d - b });
  };
  const e = 0.7;
  patch(x0 - e, z0 - 1.6, x1 + e, z1 + e);
  patch(nook[0] - e, z1 + e, nook[2] + e, nook[3] + e);
  // ramp up from the landing
  K.grid(12, 6, (u, v) => { const x = ramp.x0 + (x0 - e - ramp.x0) * u, z = ramp.z0 + (ramp.z1 - ramp.z0) * v; return [x, site.y(x, z), z]; }, { flip: true, su: 8, sv: 10 });

  // skirt hiding the gap down to the terrain
  conc(K, C.concreteDark);
  const skirt = (ax, az, bx_, bz, nx, nz) => {
    const n = Math.max(1, Math.ceil(Math.hypot(bx_ - ax, bz - az) / 2));
    for (let i = 0; i < n; i++) {
      const p = (t) => [ax + (bx_ - ax) * t, az + (bz - az) * t], [px, pz] = p(i / n), [qx, qz] = p((i + 1) / n);
      const lo = (x, z) => Math.min(site.y(x, z), P.terrain(x, z)) - 1.2;
      K.face([[px, lo(px, pz), pz], [qx, lo(qx, qz), qz], [qx, site.y(qx, qz), qz], [px, site.y(px, pz), pz]], [nx, 0, nz], [0.6, 0.6, 1, 1]);
    }
  };
  const X0 = x0 - e, X1 = x1 + e, Z0 = z0 - 1.6, Z1 = z1 + e, N0 = nook[0] - e, N1 = nook[2] + e, N2 = nook[3] + e;
  skirt(X0, Z0, X1, Z0, 0, -1); skirt(X1, Z0, X1, Z1, 1, 0); skirt(X0, Z0, X0, ramp.z0, -1, 0); skirt(X0, ramp.z1, X0, Z1, -1, 0);
  skirt(X0, Z1, N0, Z1, 0, 1); skirt(N1, Z1, X1, Z1, 0, 1); skirt(N0, Z1, N0, N2, -1, 0); skirt(N1, Z1, N1, N2, 1, 0); skirt(N0, N2, N1, N2, 0, 1);
  skirt(ramp.x0, ramp.z0, X0, ramp.z0, 0, -1); skirt(ramp.x0, ramp.z1, X0, ramp.z1, 0, 1);

  // cable trenches carrying current from the machines to the dais
  const [dx, dz, dr] = P.dais;
  const trench = (pts, w = 0.7) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx_, bz] = pts[i + 1], l = Math.hypot(bx_ - ax, bz - az), ux = (bx_ - ax) / l, uz = (bz - az) / l, n = site.level ? 1 : Math.ceil(l / 2);
      const strip = (o0, o1, lift) => {
        for (let j = 0; j < n; j++) {
          const q = (t, o) => { const x = ax + ux * t - uz * o, z = az + uz * t + ux * o; return [x, site.y(x, z) + lift, z]; };
          const t0 = (j / n) * l - (j ? 0 : w / 2), t1 = ((j + 1) / n) * l + (j === n - 1 ? w / 2 : 0);
          const ids = K.face([q(t0, o0), q(t1, o0), q(t1, o1), q(t0, o1)], [0, 1, 0]);
          [t0, t1, t1, t0].forEach((t, k) => K.rawUV(ids[k], t, 0));
        }
      };
      K.mat(0x6a6e78, 'plain', PX.grate); strip(-w / 2, w / 2, 0.02);
      glow(K, C.volt, PX.flow, 0.2); strip(-0.06, 0.06, 0.035);
      K.phase = 0;
    }
  };
  for (const m of P.machines) {
    if (m.kind === 'coil') trench([[m.x, m.z - m.hd], [dx, Math.min(dz + dr + 4, m.z - m.hd - 0.5)]], 1.0);
    else if (m.kind === 'turbine') { const s = Math.sign(dx - m.x); trench([[m.x + s * m.hw, m.z], [dx + s * 4.5, m.z], [dx + s * 4.5, P.entry.end + 0.5]]); }
    else if (m.kind === 'transformer') trench([[m.x, m.z - m.hd], [m.x, -6], [m.x - 4, -6]]);
  }
  // puddles
  for (const [x, z, r] of [[112.5, 9, 1.8], [99, 3, 1.3], [114, -12.5, 1.5], [101.5, -15, 1.2], [123, -15, 1.6], [97.5, -33, 1.4], [117, -36, 1.1]]) {
    if (!P.clear(x, z, r)) continue;
    K.mat(0x3a4a5a, 'plain', PX.puddle);
    const pts = [], ph = K.R() * 6; for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU, q = r * (0.8 + 0.25 * Math.sin(a * 3 + ph) + K.R() * 0.1); pts.push([x + Math.cos(a) * q * 1.3, z + Math.sin(a) * q * 0.8]); }
    K.face(pts.map(([a, b]) => [a, site.y(a, b) + 0.015, b]), [0, 1, 0]);
  }
}

// ---------------- dais ----------------
export function buildDais(P) {
  const { K } = P, [cx, cz, R] = P.dais, y = P.floor(cx, cz), n = seg(48, 28), H = P.daisH;
  K.push(cx, y, cz);
  conc(K, 0xa8a49e); K.phase = 1;
  K.lathe(0, 0, 0, [[R + 0.3, -0.4, 0.7], [R + 0.3, H * 0.45], [R - 0.5, H * 0.45], [R - 0.5, H], [R - 0.6, H + 0.02]], n);
  // steel deck
  K.mat(0x5c6270, 'plain', PX.steel); K.phase = -0.6;
  K.lathe(0, H, 0, [[R - 0.55, 0.02], [R - 1.3, 0.02]], n);
  K.mat(0x8a8a90, 'plain', PX.concrete); K.phase = 1;
  K.lathe(0, H, 0, [[R - 1.3, 0.02], [0, 0.02]], n);
  // glowing rings and spokes
  glow(K, C.volt, PX.charge, 0.1);
  K.lathe(0, H, 0, [[R - 0.85, 0.035], [R - 1.0, 0.035]], n);
  K.lathe(0, H, 0, [[2.6, 0.035], [2.45, 0.035]], n);
  K.lathe(0, 0, 0, [[R - 0.48, H * 0.6], [R - 0.48, H * 0.85]], n);
  glow(K, C.volt, PX.flow, 0); K.us = 1; K.uo = 0;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU, c = Math.cos(a), s = Math.sin(a), w = 0.06;
    const q = (r, o) => [c * r - s * o, H + 0.035, s * r + c * o];
    const ids = K.face([q(R - 1.0, -w), q(2.6, -w), q(2.6, w), q(R - 1.0, w)], [0, 1, 0]);
    [0, 2.4, 2.4, 0].forEach((u, k) => K.rawUV(ids[k], u * 2, 0));
  }
  // copper contact plates
  steel(K, C.copper, -0.7);
  for (let i = 0; i < 12; i++) { const a = ((i + 0.5) / 12) * TAU; K.rbox(Math.cos(a) * 3.8, H + 0.03, Math.sin(a) * 3.8, 1.3, 0.03, 0.7, 0, -a, 0, { b: 0 }); }
  // bolt inlay
  glow(K, C.volt, PX.charge, 0.5);
  K.push(0, H + 0.02, 0.6, 0, -HP); K.extrude(boltPts(3.2), 0, 0.02, { b: 0, back: false }); K.pop();
  K.phase = 0;
  // scorch marks
  plain(K, 0x2a282c);
  for (let i = 0; i < 9; i++) {
    let a = K.R() * TAU, r = 2.7, px = Math.cos(a) * r, pz = Math.sin(a) * r;
    for (let j = 0; j < 4; j++) { r += 0.5; a += K.rnd(-0.12, 0.12); const qx = Math.cos(a) * r, qz = Math.sin(a) * r, w = 0.09 - j * 0.02; K.face([[px - Math.sin(a) * w, H + 0.028, pz + Math.cos(a) * w], [px + Math.sin(a) * w, H + 0.028, pz - Math.cos(a) * w], [qx, H + 0.028, qz]], [0, 1, 0]); px = qx; pz = qz; }
  }

  // electrode masts around the back half
  const masts = [], angs = [200, 235, 270, 305, 340].map((d) => (d * PI) / 180);
  angs.forEach((a, i) => {
    const r = R + 0.9, x = Math.cos(a) * r, z = Math.sin(a) * r, h = i === 2 ? 8.5 : i % 2 ? 7 : 5.6;
    conc(K, C.concreteDark); K.cyl(x, -0.3, z, 0.85, 0.75, 1.0, 8, { b: 0.05 });
    K.mat(C.ochre, 'plain', PX.hazard); K.phase = 0.5; K.cyl(x, 0.35, z, 0.8, 0.78, 0.22, 8, { top: false });
    steel(K, C.iron, 0.3); K.cyl(x, 0.7, z, 0.42, 0.25, h * 0.45, 10, { b: 0 });
    for (let k = 0; k < 4; k++) { const b = (k / 4) * TAU + 0.4; strut(K, [x + Math.cos(b) * 0.65, 0.7, z + Math.sin(b) * 0.65], [x + Math.cos(b) * 0.25, h * 0.35, z + Math.sin(b) * 0.25], 0.08); }
    const t = insulator(K, x, 0.7 + h * 0.45, z, 0.42, h * 0.4, 8, i % 2 ? C.ceramic : C.ceramic2);
    steel(K, C.copper, -0.9); ring(K, x, t + 0.2, z, 0.7, 0.2, seg(18, 12), 6);
    glow(K, C.volt, PX.charge, i * 0.2); K.ball(x, t + 0.75, z, 0.42, 0.42, 0.42, 12, 8); K.phase = 0;
    // arm reaching in over the dais
    steel(K, C.copper, -0.9);
    const tip = [x - Math.cos(a) * 1.8, t + 1.6, z - Math.sin(a) * 1.8];
    K.tube(curve([[x, t + 0.6, z], [x - Math.cos(a) * 0.8, t + 1.7, z - Math.sin(a) * 0.8], tip], 6), (u) => 0.1 - u * 0.05, 5);
    glow(K, C.volt); K.ball(...tip, 0.16, 0.16, 0.16, 8, 6); K.phase = 0;
    const W = (p) => K.world(...p).toArray();
    masts.push({ top: W([x, t + 0.75, z]), tip: W(tip), foot: W([Math.cos(a) * 3.8, H + 0.05, Math.sin(a) * 3.8]) });
    P.glows.push({ p: W([x, t + 0.75, z]), col: C.volt, size: 2.4, k: 0.55 });
    P.A.circ(cx + x, cz + z, 0.8);
    // feeder cable on the ground
    cable(K, [x, 0.5, z], [x * 1.25, 0.08, z - 1.5], -0.1, 0.1);
  });
  for (let i = 0; i < masts.length; i++) {
    const m = masts[i], o = masts[i + 1];
    if (o) P.arcs.push({ a: m.top, b: o.top, rate: 0.55, w: 0.09, col: C.volt });
    P.arcs.push({ a: m.tip, b: m.foot, rate: 0.35, w: 0.08, col: i % 2 ? C.arc : C.volt });
    P.arcs.push({ a: m.tip, b: [cx + (m.tip[0] - cx) * 0.25, y + 3.2, cz - 1 + (m.tip[2] - cz) * 0.2], rate: 0.3, w: 0.08, col: C.volt });
  }
  P.masts = masts;
  P.sparks.push({ p: [cx, y + 0.3, cz], n: 70, r: R, rise: 6 });
  P.glows.push({ p: [cx, y + 1.5, cz], col: C.volt, size: 8, k: 0.22 });
  // broken kerb stones and weeds at the rim
  for (let i = 0; i < cnt(10); i++) { const a = K.rnd(PI * 0.95, PI * 2.05) + (i % 4 === 0 ? PI : 0); if (Math.abs(Math.cos(a)) < 0.5 && Math.sin(a) > 0) continue; weeds(K, Math.cos(a) * (R + 0.4), 0, Math.sin(a) * (R + 0.4), 0.9, 6); }
  K.pop();
}

// ---------------- perimeter ----------------
/** Run of crumbling wall and fencing from a to b. Local +Z of the run faces the yard. */
function run(P, a, b, o = {}) {
  const { K, M } = P, len = Math.hypot(b[0] - a[0], b[1] - a[1]), ry = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
  const n = Math.max(1, Math.round(len / 4)), st = len / n, hmax = o.h ?? 1.0, off = 0.35;
  const ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len;
  for (let i = 0; i < n; i++) {
    const mx = a[0] + ux * (i + 0.5) * st, mz = a[1] + uz * (i + 0.5) * st, y = P.floor(mx, mz);
    const kind = o.kind ? o.kind(i, n) : K.R();
    K.push(mx, y, mz, ry); K.push(0, 0, -off);
    const L = st / 2;
    // footing
    conc(K, C.concreteDark); bx(K, 0, -0.6, 0, st + 0.02, 1.6, 0.6);
    if (kind < 0.5) {
      // wall with a ragged top
      const h = hmax * K.rnd(0.7, 1.15), pts = [[-L, 0], [L, 0]], m = 6, bite = K.rnd(-L, L);
      for (let j = m; j >= 0; j--) { const x = -L + (j / m) * st, d = Math.max(0, 1 - Math.abs(x - bite) / 1.4); pts.push([x, Math.max(0.3, h - d * h * 0.6 + K.rnd(-0.12, 0.12))]); }
      const isBrick = K.R() < 0.4;
      if (isBrick) K.mat(C.brick, 'plain', PX.brick); else conc(K, K.vary(C.concrete, 0.06));
      K.extrude(pts, -0.22, 0.22, { b: 0 });
      conc(K, C.stone); if (Math.abs(bite) > 0.6) K.box(-Math.sign(bite) * L * 0.6, h + 0.05, 0, st * 0.38, 0.14, 0.6, { b: 0.03 });
      rebar(K, bite, h * 0.45, 0, 3, 0.7);
      if (K.R() < 0.6) rubble(K, bite, 0, -0.9, 0.8, 5);
      if (K.R() < 0.55) ivy(K, K.rnd(-1, 1), 0.1, h * 0.95, 1.8, 0.24, { s: 0.24, d: 9, autumn: K.R() < 0.3 ? 0.6 : 0 });
      if (K.R() < 0.5) clump(K, K.rnd(-1.2, 1.2), h * 0.9, -0.1, 0.6, 0.3, 0.4, 0.5);
      for (let j = 0; j < 3; j++) { const s = K.rnd(0.15, 0.3); conc(K); K.rbox(bite + K.rnd(-0.8, 0.8), 0.06, 0.6 + K.R() * 0.5, s * 1.4, s * 0.6, s, 0.2, K.R() * 3, 0.1, { b: 0 }); }
    } else {
      // kerb and chain-link fence
      conc(K); K.box(0, 0.35, 0, st, 0.35, 0.45, { b: 0.04 });
      const fh = o.fh ?? 1.9, lean = kind > 0.85 ? -K.rnd(0.3, 0.6) : K.rnd(-0.06, 0.06);
      K.push(0, 0.5, 0, 0, lean);
      steel(K, 0x8a9098, 0.7);
      K.cyl(-L, -0.1, 0, 0.06, 0.06, fh + 0.2, 6, { b: 0 });
      strut(K, [-L, fh, 0], [L, fh - (kind > 0.75 ? 0.3 : 0), 0], 0.06);
      strut(K, [-L, fh + 0.1, 0], [-L, fh + 0.45, -0.3], 0.05);
      if (kind < 0.92) {
        M.M.copy(K.M); M.NM.copy(K.NM);
        M.mat(0x9aa0a8, 'plain'); M.phase = kind > 0.7 ? 0.5 : 0.3; M.us = 1; M.uo = K.R() * 9; M.vo = K.R() * 9;
        const sagY = kind > 0.75 ? 0.3 : 0;
        M.grid(3, 2, (u, v) => [-L + u * st, v * (fh - sagY * u) - Math.sin(u * PI) * 0.08 * v, Math.sin(u * PI) * Math.sin(v * PI) * 0.12], { su: st, sv: fh });
      }
      if (K.R() < 0.18 && o.signs !== false) { steel(K, C.iron); bx(K, 0, fh * 0.55, 0.14, 0.75, 0.75, 0.03); P.sign(K.R() < 0.5 ? 'warn' : 'hv', 0, fh * 0.55, 0.17, 0.7, 0.7); }
      if (K.R() < 0.5) { ivy(K, K.rnd(-1, 1), 0, fh, 2.2, 0.16, { s: 0.26, d: 7 }); K.push(0, 0, 0, PI); ivy(K, 0, 0, fh * 0.8, 1.8, 0.16, { s: 0.26, d: 5 }); K.pop(); }
      K.pop();
    }
    // pier
    if (i % 2 === 0) { conc(K, C.concrete); K.box(-L, hmax * 0.6, 0, 0.6, hmax * 1.2 + 0.3, 0.7, { b: 0.05 }); conc(K, C.stone); K.box(-L, hmax * 1.2 + 0.2, 0, 0.75, 0.14, 0.85, { b: 0.03 }); }
    for (let j = 0; j < cnt(2); j++) weeds(K, K.rnd(-L, L), 0, 0.45 + K.R() * 0.5, K.rnd(0.8, 1.4), 6, j === 0);
    K.pop(); K.pop();
  }
}

function gateLeaf(K, w, h) {
  paint(K, C.tealDark, 0.8);
  strut(K, [0, 0.2, 0], [w, 0.2, 0], 0.1); strut(K, [0, h, 0], [w, h, 0], 0.1); strut(K, [0, 0.2, 0], [0, h, 0], 0.12); strut(K, [w, 0.2, 0], [w, h, 0], 0.12);
  strut(K, [0, 0.2, 0], [w, h, 0], 0.07);
  const n = seg(10, 6); for (let i = 1; i < n; i++) bx(K, (i / n) * w, (h + 0.2) / 2, 0, 0.05, h - 0.2, 0.05);
  K.mat(C.ochre, 'plain', PX.hazard); bx(K, w / 2, 1.1, 0.04, w, 0.3, 0.04); K.phase = 0;
}

function buildGate(P, gx, gz) {
  const { K } = P, half = 5.6, y = P.floor(gx, gz);
  // frame: local +Z faces west, out toward the landing
  K.push(gx - 0.3, y, gz, -HP);
  for (const s of [-1, 1]) {
    const x = s * half, h = s < 0 ? 7.4 : 5.4;
    K.mat(C.brick, 'plain', PX.brick); K.box(x, h / 2 - 0.5, 0, 1.5, h + 1, 1.5, { b: 0.05 });
    conc(K, C.stone); K.box(x, 0.4, 0, 1.8, 1.0, 1.8, { b: 0.06 }); K.box(x, 3.2, 0, 1.7, 0.25, 1.7, { b: 0.04 });
    if (s < 0) {
      K.box(x, h + 0.15, 0, 1.9, 0.35, 1.9, { b: 0.06 });
      const t = insulator(K, x, h + 0.3, 0, 0.35, 1.0, 4);
      glow(K, C.volt); K.ball(x, t + 0.3, 0, 0.38, 0.38, 0.38, 10, 8); K.phase = 0;
      P.glows.push({ p: K.world(x, t + 0.3, 0).toArray(), col: C.volt, size: 2.2, k: 0.5 });
    } else {
      K.mat(C.brick, 'plain', PX.brick);
      K.rbox(x - 0.3, h + 0.2, 0.1, 0.8, 0.6, 1.2, 0, 0.1, 0.15, { b: 0.03 }); K.rbox(x + 0.35, h + 0.05, -0.2, 0.6, 0.4, 0.8, 0.1, 0.3, -0.2, { b: 0.03 });
      rebar(K, x, h, 0, 4, 1.0);
      clump(K, x, h + 0.3, 0.2, 0.9, 0.5, 0.9, 0.5);
    }
    ivy(K, x, 0.6, h - 0.8, 1.5, 0.8, { s: 0.28, d: 8 });
    P.sign('hv', x, 2.3, 0.95, 0.8, 0.8);
    const ph = K.R();
    steel(K, C.iron); strut(K, [x - s * 0.7, 3.9, 0], [x - s * 1.4, 4.1, 0], 0.08);
    K.lathe(x - s * 1.4, 3.85, 0, [[0.32, 0], [0.08, 0.28], [0, 0.3]], 8);
    glow(K, 0xffd890, PX.flicker, ph); K.ball(x - s * 1.4, 3.82, 0, 0.16, 0.16, 0.16, 8, 6); K.phase = 0;
    P.lamps.push({ p: K.world(x - s * 1.4, 3.7, 0).toArray(), ph, col: 0xffd890, size: 1.5 });
  }
  // overhead truss carrying the name, snapped at the south end
  steel(K, C.iron, 0.7);
  const ty = 7.0;
  strut(K, [-half, ty + 0.6, 0], [1.5, ty + 0.6, 0], 0.16); strut(K, [-half, ty - 0.6, 0], [1.5, ty - 0.6, 0], 0.16);
  for (let i = 0; i < 6; i++) { const x = -half + i * 1.18; strut(K, [x, ty - 0.6, 0], [x + 1.18, ty + 0.6, 0], 0.08); }
  strut(K, [1.5, ty + 0.6, 0], [half - 0.4, 5.5, 0.2], 0.16); strut(K, [1.5, ty - 0.6, 0], [3.6, 5.4, 0.3], 0.14);
  steel(K, 0x3a3e4a, 0.3); K.box(-1.9, ty, 0.12, 6.2, 1.25, 0.12, { b: 0.03 });
  P.sign('gate', -1.9, ty, 0.2, 6, 1.1);
  K.push(-1.9, ty, 0, PI); steel(K, 0x3a3e4a, 0.3); K.box(0, 0, 0.12, 6.2, 1.25, 0.12, { b: 0.03 }); P.sign('gate', 0, 0, 0.2, 6, 1.1); K.pop();
  for (let i = 0; i < 4; i++) vine(K, -4.6 + i * 0.4 + (i > 1 ? 5 : 0), ty - 0.6, 0.1, K.rnd(0.8, 1.8));
  clump(K, -4.4, ty + 0.8, 0, 0.8, 0.4, 0.5, 0.5);
  dangle(K, [3.6, 5.4, 0.3], 1.4, 0.3, 0.2);
  // gate leaves swung back against the inside of the wall
  K.push(-half + 0.6, 0, -0.9, PI + 0.25); gateLeaf(K, 4, 2.6); K.pop();
  K.push(half - 0.4, 0.25, -1.6, -0.5, -1.35); gateLeaf(K, 3.6, 2.4); K.pop();
  K.pop();
}

export function buildPerimeter(P, gate) {
  const { x0, z0, x1, z1, nook } = P.site, [gx, gz] = gate;
  // Runs go clockwise seen from above so local +Z points inward.
  // The south and west sides sit between the usual camera and the player, so they stay low.
  run(P, [x0, gz - 6.3], [x0, z0], { h: 1.0, fh: 1.8 });
  run(P, [x0, z1], [x0, gz + 6.3], { h: 0.9, fh: 1.6 });
  run(P, [x1, z0], [x1, z1], { h: 1.5, fh: 2.2 });
  run(P, [x1, z1], [nook[2], z1], { h: 0.8, fh: 1.4 });
  run(P, [nook[0], z1], [x0, z1], { h: 0.8, fh: 1.4 });
  // the service nook: a breach in the wall
  const low = () => 0.2;
  run(P, [nook[2], z1 + 0.4], [nook[2], nook[3]], { h: 0.8, kind: low });
  run(P, [nook[2], nook[3]], [nook[0], nook[3]], { h: 0.7, kind: low });
  run(P, [nook[0], nook[3]], [nook[0], z1 + 0.4], { h: 0.8, kind: low });
  // short returns beside the hall
  run(P, [x0, z0], [x0 + 1.5, z0], { h: 1.5, kind: low });
  run(P, [P.hall.x + P.hall.w / 2 - 0.5, z0], [x1, z0], { h: 1.5, kind: low });
  const { K } = P;
  for (const s of [nook[0] - 0.3, nook[2] + 0.3]) {
    const y = P.floor(s, z1);
    conc(K); K.rbox(s, y + 0.8, z1 + 0.35, 0.8, 1.8, 0.8, 0, 0.2, s < 107 ? -0.12 : 0.1, { b: 0.05 });
    rebar(K, s, y + 1.6, z1 + 0.35, 3, 0.6);
    rubble(K, s + (s < 107 ? -1.6 : 1.6), P.terrain(s, z1 + 2), z1 + 2.2, 1.2, 7);
  }
  // fallen lintel and a maintenance sign mark the nook
  const ny = P.floor(107, nook[3]);
  steel(K, C.iron, 0.8); strut(K, [nook[0] + 0.5, ny + 0.6, nook[3] + 0.4], [nook[0] + 0.5, ny + 2.0, nook[3] + 0.4], 0.08);
  K.push(nook[0] + 0.5, ny + 1.9, nook[3] + 0.35, PI); bx(K, 0, 0, 0, 1.3, 0.5, 0.05); P.sign('service', 0, 0, 0.04, 1.2, 0.42); K.pop();
  drum(K, nook[2] + 1.4, P.terrain(nook[2] + 1.4, 18), 18, C.green); drum(K, nook[2] + 2.1, P.terrain(nook[2] + 2.1, 18.5), 18.5, C.red, true, 0.6);
  buildGate(P, gx, gz);
}

// ---------------- clutter inside the yard ----------------
export function buildClutter(P) {
  const { K, A } = P, { x0, z0, x1, z1 } = P.site;
  // solid leftovers hug the walls, clear of every path and spot
  const solid = (x, z, r, fn) => { if (!P.clear(x, z, r + 1.5)) return; K.push(x, P.floor(x, z), z, K.R() * TAU); fn(); K.pop(); A.circ(x, z, r); };
  solid(x0 + 1.6, -12, 0.9, () => { drum(K, 0, 0, 0, C.blue); drum(K, 0.7, 0, 0.2, C.red); drum(K, 0.2, 0, 0.7, C.ochre); });
  solid(x0 + 1.8, -31, 1.0, () => { spool(K, 0, 0, 0, 1.0); });
  solid(x1 - 1.7, -6, 1.0, () => { spool(K, 0, 0, 0, 0.9, 0, true); spool(K, 0.1, 0.9, 0, 0.6, 0, true); });
  solid(x1 - 1.6, -30, 0.9, () => { drum(K, 0, 0, 0, C.green); drum(K, 0.65, 0, 0.3, C.green); drum(K, -0.3, 0, 0.9, C.ochre, true, 1); });
  solid(117.5, z1 - 1.5, 1.0, () => { rubble(K, 0, 0, 0, 1.1, 9); girder(K, [-1.2, 0.2, 0], [1.0, 0.9, 0.4], 0.3); });
  solid(99, z1 - 1.4, 0.8, () => { spool(K, 0, 0, 0, 0.75); });
  solid(118.5, z0 + 1.3, 1.0, () => { rubble(K, 0, 0, 0, 1.2, 10); shrub(K, 0.6, 0.2, 0, 0.7); });
  solid(98.5, z0 + 1.2, 0.9, () => { for (let i = 0; i < 3; i++) { paint(K, C.teal, 0.8); alongX(K, -1, 0.3 + (i === 2 ? 0.5 : 0), i === 2 ? 0 : i * 0.62 - 0.31, [[0.24, 2], [0.24, 0], [0.3, 0], [0.3, 2], [0.24, 2]], 10); } });

  // old switch cabinets against the walls
  const cabinet = (x, z, ry, n) => {
    if (!P.clear(x, z, 2.5)) return;
    K.push(x, P.floor(x, z), z, ry);
    for (let i = 0; i < n; i++) {
      const cx = (i - (n - 1) / 2) * 1.05;
      paint(K, K.vary(0x8a9a8c, 0.08), 0.5); K.box(cx, 1.05, 0, 1.0, 2.1, 0.6, { b: 0.04, ao: 0.2 });
      if (i === 1) {
        plain(K, 0x1c1c24); K.face([[cx - 0.42, 0.2, 0.31], [cx + 0.42, 0.2, 0.31], [cx + 0.42, 1.95, 0.31], [cx - 0.42, 1.95, 0.31]], [0, 0, 1]);
        for (let j = 0; j < 4; j++) { plain(K, [C.red, C.ochre, C.blue, 0xd8d0c0][j]); K.tube(curve([[cx - 0.3 + j * 0.2, 1.9, 0.33], [cx - 0.2 + j * 0.15, 1.1, 0.36], [cx + 0.2 - j * 0.12, 0.3, 0.33]], 5), 0.025, 3); }
        paint(K, 0x8a9a8c, 0.6); K.push(cx - 0.45, 0, 0.32, -1.9); K.box(0.45, 1.07, 0, 0.9, 1.8, 0.05, { b: 0 }); K.pop();
        P.sparks.push({ p: K.world(cx, 1.2, 0.5).toArray(), n: 6, r: 0.5 });
      } else {
        paint(K, 0x7a8a7e, 0.4); bx(K, cx, 1.07, 0.31, 0.86, 1.8, 0.03);
        gauge(K, cx, 1.6, 0.32, 0.16); P.sign('warn', cx, 1.0, 0.335, 0.4, 0.4);
        glow(K, i ? 0x60e080 : 0xff6040, PX.flicker); K.ball(cx + 0.25, 1.3, 0.34, 0.05, 0.05, 0.03, 6, 4); K.phase = 0;
      }
    }
    clump(K, -0.5, 2.2, 0, 0.7, 0.3, 0.4, 0.5); vine(K, -0.9, 2.1, 0.35, 1.3);
    K.pop();
    const along = Math.abs(Math.sin(ry)) > 0.5;
    A.rect(x, z, along ? 0.35 : n * 0.53, along ? n * 0.53 : 0.35);
  };
  cabinet(x0 + 0.5, -16, HP, 3); cabinet(x1 - 0.5, -17, -HP, 3); cabinet(x1 - 0.5, -1, -HP, 2);

  // flat debris anyone can walk over
  for (let i = 0; i < cnt(110); i++) {
    const x = K.rnd(x0 + 1, x1 - 1), z = K.rnd(z0 + 1, z1 - 1);
    if (!P.clear(x, z, 1) || !P.open(x, z, 0.8)) continue;
    const y = P.floor(x, z), r = K.R();
    if (r < 0.5) for (let j = 0; j < 4; j++) { const s = K.rnd(0.08, 0.22); if (j % 2) conc(K, K.vary(C.brick, 0.1)); else conc(K); K.rbox(x + K.rnd(-0.6, 0.6), y + 0.03, z + K.rnd(-0.6, 0.6), s * 1.5, 0.08, s, 0, K.R() * 3, 0, { b: 0 }); }
    else if (r < 0.6) { K.push(x, y, z, K.R() * 3); for (let j = 0; j < 3; j++) { K.mat(K.vary(C.wood, 0.15), 'wood'); K.rbox(j * 0.3 - 0.3, 0.03 + j * 0.02, K.rnd(-0.2, 0.2), 0.22, 0.05, K.rnd(1, 1.8), 0, K.rnd(-0.5, 0.5), 0, { b: 0 }); } K.pop(); }
    else if (r < 0.66) { plain(K, C.dark); const a = K.R() * 6, pts = []; for (let j = 0; j < 5; j++) { const px = x + Math.cos(a) * j * 0.9 + K.rnd(-0.3, 0.3), pz = z + Math.sin(a) * j * 0.9 + K.rnd(-0.3, 0.3); pts.push([px, P.floor(px, pz) + 0.05, pz]); } K.tube(curve(pts, 10), 0.05, 4); }
    else weeds(K, x, y, z, K.rnd(0.6, 1.0), 6, r > 0.92);
  }
  // heaved slabs
  for (const [x, z] of [[94, -1.5], [119, -1], [116.5, -21], [99.5, -21], [101, 12], [114, 13], [93.5, 13]]) {
    if (!P.clear(x, z, 2)) continue;
    const y = P.floor(x, z);
    conc(K, 0xa09a90); K.phase = 0.5; K.rbox(x, y + 0.02, z, 1.5, 0.12, 1.1, 0.06, K.R() * 3, 0.05, { b: 0.03 }); K.phase = 0;
    for (let j = 0; j < 4; j++) weeds(K, x + K.rnd(-1, 1), y, z + K.rnd(-0.8, 0.8), 0.9, 6, j === 1);
  }
}

// ---------------- outside the walls ----------------
export function buildOutside(P, gate) {
  const { K } = P, T = P.terrain, { x0, x1, z1 } = P.site;
  // lamp posts just outside the wall, leaning in
  const posts = [[x0 - 1.2, -8, HP], [x0 - 1.2, -27, HP], [x1 + 1.2, -14, -HP], [x1 + 1.2, -33, -HP], [x1 + 1.2, 1, -HP], [95, z1 + 1.3, PI], [120, z1 + 1.3, PI]];
  posts.forEach(([x, z, ry], i) => {
    const l = lampPost(K, x, Math.max(T(x, z), P.floor(x, z) - 0.3), z, ry, 5.2, { dead: i === 4, tilt: i === 1 ? 0.12 : i === 6 ? -0.1 : 0 });
    if (l) P.lamps.push({ ...l, size: 1.8 });
  });

  // transmission line down the west shore, in full view from the mainland
  const line = [[80.5, -52, 20, 0.9], [84.5, -17, 18, 0.3]].map(([x, z, h, ry], i) => pylon(K, x, Math.max(T(x, z), P.waterY + 0.8), z, h, ry, { broken: i === 1 ? 2 : -1, lean: i === 1 ? 0.04 : 0, caisson: T(x, z) < P.waterY + 0.5 }));
  const east = pylon(K, 131.5, T(131.5, -20), -20, 21, 0.05, { w: 2.2 });
  const east2 = pylon(K, 131.5, T(131.5, 6), 6, 17, -0.1, { w: 2.0, lean: -0.08, broken: 1 });
  const link = (A, B, drop = 2.5, skip = []) => A.forEach((a, i) => { if (B[i] && !skip.includes(i)) cable(K, a, B[i], drop + (i % 2) * 0.5, 0.06); });
  link(line[0], line[1], 3.5, [2]);
  link(east, east2, 3, [1]);
  cable(K, line[0].peak, line[1].peak, 2, 0.04);
  P.anchors.bus.forEach((b, i) => cable(K, b, line[0][i], 1.8, 0.06));
  // snapped ends toward the old crossing
  dangle(K, line[1][0], 7, -2.5, 2, 0.06); dangle(K, line[1][2], 5, -1, 1.5, 0.06); dangle(K, line[0][2], 6, 0.5, 3, 0.06); dangle(K, east2[1], 6, 1.5, 1, 0.06);
  const coilTop = P.coilTop, tr = P.machines.find((m) => m.kind === 'transformer');
  if (coilTop) cable(K, line[1][1], [coilTop[0] - 1.5, coilTop[1], coilTop[2]], 2.2, 0.06, C.arc, PX.flow);
  if (tr) tr.tops.forEach((t, i) => cable(K, t, east2[[0, 2, 3][i]], 1.5, 0.05));
  cable(K, east[0], P.anchors.piers[1], 4, 0.06); cable(K, line[0][3], P.anchors.piers[0], 3, 0.06);
  P.arcs.push({ a: P.anchors.crown, b: P.anchors.stacks[0], rate: 0.18, w: 0.22, col: C.volt, far: true }, { a: P.anchors.crown, b: P.anchors.stacks[1], rate: 0.18, w: 0.22, col: C.volt, far: true });
  P.arcs.push({ a: P.anchors.piers[0], b: P.masts[0].top, rate: 0.2, w: 0.12, col: C.volt }, { a: P.anchors.piers[1], b: P.masts[1].top, rate: 0.2, w: 0.12, col: C.volt });
  if (coilTop) P.arcs.push({ a: [coilTop[0], coilTop[1] + 2, coilTop[2]], b: P.masts[0].top, rate: 0.12, w: 0.12, col: C.arc });

  // switchyard on the west strip
  for (const zz of [-25, -28.5, -36]) {
    const x = 86.5, y = T(x, zz);
    conc(K, C.concreteDark); K.box(x, y, zz, 2.2, 1.0, 2.2, { b: 0.05 });
    paint(K, 0x7d8c86, 0.7); K.box(x, y + 1.3, zz, 1.4, 1.6, 1.4, { b: 0.06 });
    for (const s of [-0.35, 0.35]) insulator(K, x + s, y + 2.1, zz, 0.18, 1.3, 5, C.ceramic2);
    shrub(K, x - 1.3, T(x - 1.3, zz + 0.8), zz + 0.8, 0.8);
  }
  // outfall pipes running into the reservoir
  for (const z of [-30, -9]) {
    const y = T(x1 + 2, z);
    pipe(K, [[x1 + 0.6, y - 0.5, z], [x1 + 0.6, y + 0.6, z], [x1 + 7.5, y + 0.2, z], [x1 + 8.5, P.waterY - 1, z]], 0.6, 0x7a8a80, { n: 12, wear: 0.9 });
  }
  // guard hut beside the gate, north of the path
  {
    const x = 85.5, z = gate[1] - 8.2, y = T(x, z);
    K.push(x, y, z, -0.25);
    conc(K, C.concreteDark); K.box(0, -0.4, 0, 3.6, 1.4, 3.2, { b: 0.05 });
    conc(K, 0xc4b8a0); K.box(0, 0.8, 0, 3.2, 1.1, 2.8, { b: 0.04 });
    for (const a of [-1, 1]) for (const b of [-1, 1]) bx(K, a * 1.5, 1.9, b * 1.3, 0.22, 1.3, 0.22);
    K.mat([0.6, 0.6, 0.6], 'plain', PX.hollow); K.phase = 0.3; bx(K, 0, 1.9, 0, 2.9, 1.2, 2.5); K.phase = 0;
    plain(K, C.glass, PX.glass);
    K.face([[-1.4, 1.35, 1.3], [-0.3, 1.35, 1.3], [-0.9, 1.9, 1.3], [-1.4, 2.4, 1.3]], [0, 0, 1]);
    K.face([[0.4, 1.35, 1.3], [1.4, 1.35, 1.3], [1.4, 2.0, 1.3]], [0, 0, 1]);
    K.face([[-1.55, 1.35, -1.2], [-1.55, 1.35, 0.2], [-1.55, 2.45, -0.4], [-1.55, 2.45, -1.2]], [-1, 0, 0]);
    paint(K, C.tealDark, 0.7); bx(K, 0.9, 1.3, 1.42, 0.9, 2.0, 0.06);
    conc(K, C.concrete); K.rbox(0, 2.7, 0, 4.0, 0.3, 3.6, 0.05, 0, -0.06, { b: 0.05 });
    clump(K, -0.8, 3.0, 0.3, 1.2, 0.5, 1.1, 0.5); clump(K, 0.6, 2.95, -0.6, 0.9, 0.4, 0.8, 0.4);
    for (let i = 0; i < 4; i++) vine(K, -1.6 + i * 0.5, 2.7, 1.85, K.rnd(0.8, 2));
    ivy(K, -0.8, 0.3, 1.4, 1.6, 1.42, { s: 0.25 });
    K.pop();
  }
  // overgrowth reclaiming the strip around the walls
  const keep = [[80.5, -52, 4], [84.5, -17, 4], [131.5, -20, 3.5], [131.5, 6, 3.5], [85.5, gate[1] - 8.2, 3.5], [86.5, -25, 2], [86.5, -28.5, 2], [86.5, -36, 2]];
  const free = (x, z, r) => P.D.walk.d(x, z, 10) > r && P.D.waterSet.d(x, z, 10) > r && keep.every(([a, b, q]) => Math.hypot(a - x, b - z) > q + r * 0.5)
    && !(Math.abs(x - P.hall.x) < P.hall.w / 2 + r && Math.abs(z - P.hall.z) < P.hall.d / 2 + r);
  for (let i = 0; i < cnt(36); i++) {
    const x = K.rnd(79, 134), z = K.rnd(-60, 21);
    if (free(x, z, 1.2)) shrub(K, x, T(x, z) - 0.1, z, K.rnd(0.7, 1.4), K.rnd(0.25, 0.55));
  }
  for (const [x, z, h] of [[87.5, -41, 4.5], [83, -32, 3.5], [130.5, -40, 5.5], [130.5, -3, 4.5], [124, 19, 3.6], [86, 13.5, 3.4], [128.5, -50, 6]]) if (free(x, z, 0.8)) sapling(K, x, T(x, z), z, h, K.rnd(0.35, 0.6));
  return free;
}

/** Skeleton of the collapsed shed that once roofed the turbines: columns outside the walls, trusses high overhead. */
export function buildFrame(P) {
  const { K } = P, { x0, x1 } = P.site, xa = x0 - 0.9, xb = x1 + 0.9, y = P.floor(P.cx, -10), H = y + 10.5, span = xb - xa, mid = (xa + xb) / 2;
  const col = 0x6a5a58;
  const top = (x) => H + 1 + 3 * (1 - Math.abs(x - mid) / (span / 2));
  const column = (x, z, h) => {
    conc(K, C.concreteDark); K.box(x, y - 0.3, z, 1.1, 1.8, 1.1, { b: 0.06 });
    girder(K, [x, y + 0.5, z], [x, h, z], 0.5, col);
    if (K.R() < 0.7) { K.push(x, y, z, x < mid ? HP : -HP); ivy(K, 0, 0.6, Math.min(6, h - y - 1), 0.9, 0.3, { s: 0.26, d: 10 }); K.pop(); }
  };
  // truss from one column reaching `reach` metres inward; a short reach ends in a drooping break
  const truss = (x, z, dir, reach) => {
    steel(K, col, 0.6);
    const n = Math.round(reach / 2.4), st = reach / n, full = reach > span - 1;
    const sagAt = (d) => (full ? 0 : Math.max(0, d - reach * 0.55) ** 2 * 0.035);
    const lo = (d) => [x + dir * d, H - sagAt(d), z], hi = (d) => [x + dir * d, top(x + dir * d) - sagAt(d), z];
    for (let i = 0; i < n; i++) {
      const a = i * st, b = a + st;
      strut(K, lo(a), lo(b), 0.22, 0.28); strut(K, hi(a), hi(b), 0.22, 0.28);
      strut(K, lo(a), hi(a), 0.1); strut(K, i % 2 ? hi(a) : lo(a), i % 2 ? lo(b) : hi(b), 0.1);
    }
    strut(K, [x, H - 2.5, z], lo(2.5), 0.18);
    for (let i = 0; i < cnt(4); i++) { const p = lo(K.rnd(1, reach - 0.5)); vine(K, p[0], p[1], p[2], K.rnd(1.2, 3.5), 0.3); }
    const p = hi(K.rnd(0.5, 3)); clump(K, p[0], p[1], p[2], 1.1, 0.6, 0.8, 0.5);
    if (!full) { const e = lo(reach); dangle(K, e, 2.5, dir * 0.6, 0.3, 0.05); }
  };
  const lamp = (x, z) => {
    const ph = K.R();
    plain(K, C.dark); strut(K, [x, H, z], [x, H - 1.6, z], 0.04);
    paint(K, C.tealDark, 0.5); K.lathe(x, H - 2.0, z, [[0.6, 0], [0.15, 0.45], [0, 0.47]], 10);
    glow(K, 0xffd890, PX.flicker, ph); K.ball(x, H - 2.02, z, 0.24, 0.18, 0.24, 8, 6); K.phase = 0;
    P.lamps.push({ p: [x, H - 2.2, z], ph, col: 0xffd890, size: 2.2 });
  };
  const rows = [[-2, 13, 14], [-11, span, 0], [-21, 9, 0], [-31, 0, 8]];
  for (const [z, l, r] of rows) {
    if (l) { column(xa, z, top(xa)); truss(xa, z, 1, l); } else column(xa, z, y + 4);
    if (r || l === span) { column(xb, z, top(xb)); if (r) truss(xb, z, -1, r); } else column(xb, z, y + 5.5);
  }
  lamp(mid - 8, -11); lamp(mid + 8, -11); lamp(xb - 7, -2);
  // purlins and a few surviving roof sheets
  steel(K, col, 0.7);
  for (const d of [0, 4.8, 9.6]) { const x = xa + d; strut(K, [x, top(x) + 0.15, -2], [x, top(x) + 0.15, d > 9 ? -11 : -21], 0.14, 0.2); }
  for (const d of [0, 4.8]) { const x = xb - d; strut(K, [x, top(x) + 0.15, -2], [x, top(x) + 0.15, -11], 0.14, 0.2); strut(K, [xb, H - 3, -2], [xb, H - 3, -11], 0.3, 0.5); }
  K.mat(0x6f8a86, 'plain', PX.sheet); K.phase = 0.9;
  const pitch = Math.atan2(3, span / 2);
  for (const [d, z, s] of [[2.4, -4, 1], [2.4, -6.2, 1], [7, -4, 1], [2.4, -14, 1], [2.4, -8.5, -1], [2.4, -4.2, -1]]) {
    const x = s > 0 ? xa + d : xb - d; K.col(K.vary(0x6f8a86, 0.1)); K.rbox(x, top(x) + 0.3, z, 4.6, 0.06, 2.1, 0, 0, s * pitch, { b: 0 });
  }
  K.rbox(xa + 8, top(xa + 8) - 1.2, -7, 2.4, 0.06, 3, 1.1, 0.2, 0.2, { b: 0 });
  K.phase = 0;
  // crane hook left hanging
  steel(K, C.iron, 0.5); bx(K, xb - 4, H - 0.5, -6.5, 1.2, 0.6, 1.0);
  strut(K, [xb - 4, H - 0.2, -2], [xb - 4, H - 0.2, -11], 0.3, 0.4);
  plain(K, C.dark); strut(K, [xb - 4, H - 0.8, -6.5], [xb - 4, H - 4, -6.5], 0.05);
  paint(K, C.ochre, 0.6); K.box(xb - 4, H - 4.2, -6.5, 0.5, 0.6, 0.4, { b: 0.05 });
  steel(K, C.iron); K.push(xb - 4, H - 4.8, -6.5, 0, 0, 2.2); K.torus(0, 0, 0, 0.28, 0.07, 10, 5, 4.4); K.pop();
}
