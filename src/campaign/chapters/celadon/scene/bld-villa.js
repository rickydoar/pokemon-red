import { FX, mix, mul, c, HP, COL, ASHLAR, BLOOMS, hole, glass, wall, coneRoof, brass, iron, enamel, stoneM, glazed, strip, arc, moulding, roofOf, hip, gable, gableZ, gableFill, footing, rustic, course, entablature, win, entry, stoop, balcony, cresting, finial, sconce, clump, fbox, ivyPatch, clearOf, garland, wisteria, topiaryPot, trough, mansard, lucarne, domeAwning, stack, roundWindow, lantern } from './bld-kit.js';

// Celadon townhouses. Each id picks its own silhouette, palette and a nod to the note on its door.

const STYLES = [
  // 1: turreted villa, a Meowth in the window
  { roof: 'turret', wall: 0xf6ead0, acc: 0x3f8a6a, glaze: [0x4aa486, 0x78c4a2], fl: BLOOMS.rose, fl2: BLOOMS.white, floors: 2, win: 'arch', porch: 'arch', quirk: 'meowth', side: 1 },
  // 2: Dutch-gabled townhouse
  { roof: 'dutch', wall: 0xf4d8c4, acc: 0xc0604e, glaze: [0x5a9e8e, 0x86bcaa], fl: BLOOMS.coral, fl2: BLOOMS.gold, floors: 3, win: 'ped', porch: 'arch', quirk: 'bags', side: -1 },
  // 3: Italianate villa with a loggia, piano practice
  { roof: 'loggia', wall: 0xf8ecc8, acc: 0x3f78a0, glaze: [0x4a9a9a, 0x74bcb4], fl: BLOOMS.blue, fl2: BLOOMS.white, floors: 2, win: 'shutter', porch: 'loggia', quirk: 'notes', side: 1 },
  // 4: mansarded house with a bay window and a Slowpoke knocker
  { roof: 'mansard', wall: 0xf2e2bc, acc: 0xa8742e, glaze: [0x5c9c78, 0x8cbc90], fl: BLOOMS.gold, fl2: BLOOMS.rose, floors: 2, win: 'seg', porch: 'canopy', quirk: 'slowpoke', side: -1 },
  // 5: tall gabled house with a wisteria pergola
  { roof: 'cross', wall: 0xece4ee, acc: 0x7a5a9a, glaze: [0x4e9488, 0x7ab8aa], fl: BLOOMS.lilac, fl2: BLOOMS.white, floors: 2, win: 'shutter', porch: 'pergola', quirk: 'vane', side: 1 },
];

function hash(s) { let h = 7; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; }

function meowth(K, x, y, z) {
  K.push(x, y, z);
  const fur = 0xf4e2b8;
  K.mat(fur); K.ball(0, 0.1, 0, 0.16, 0.18, 0.08, 8, 6); K.ball(0, 0.38, 0.02, 0.24, 0.19, 0.1, 10, 7);
  for (const s of [-1, 1]) { K.mat(0x5a4030); K.extrude([[s * 0.08, 0.52], [s * 0.24, 0.44], [s * 0.24, 0.68]], 0, 0.05, { b: 0 }); K.mat(0xffffff); K.ball(s * 0.09, 0.4, 0.11, 0.05, 0.06, 0.02, 6, 4); K.mat(0x201818); K.box(s * 0.09, 0.4, 0.13, 0.015, 0.07, 0.01, { b: 0 }); K.mat(0x5a4030); for (const d of [-0.03, 0.03]) strip(K, s * 0.2, 0.34, s * 0.36, 0.34 + d * 2, 0.012, 0.1); }
  brass(K, COL.gold); K.ball(0, 0.52, 0.11, 0.05, 0.08, 0.03, 6, 4);
  K.pop();
}
function slowpoke(K, x, y, z) {
  K.push(x, y, z, 0, 0, 0, 1.5);
  brass(K); c.disc(K, 0, 0, 0, 0.13, 0.03, 12, 0);
  enamel(K, 0xf09ab0); K.ball(0, 0, 0.07, 0.12, 0.1, 0.06, 10, 7);
  for (const s of [-1, 1]) { K.ball(s * 0.1, 0.09, 0.06, 0.04, 0.04, 0.03, 6, 4); }
  enamel(K, 0xf4dcb0); K.ball(0, -0.04, 0.11, 0.09, 0.05, 0.04, 8, 5);
  K.mat(0x302028); for (const s of [-1, 1]) K.box(s * 0.05, 0.03, 0.125, 0.04, 0.012, 0.01, { b: 0 });
  brass(K); K.torus(0, -0.14, 0.08, 0.07, 0.015, 10, 4);
  K.pop();
}
function note(K, s, col) {
  K.push(0, 0, 0, 0, 0, 0, s); K.mat(col, 'plain', FX.gloss);
  for (const o of [0, 0.5]) { K.ball(o, o * 0.2, 0, 0.16, 0.12, 0.06, 8, 6); K.box(o + 0.13, o * 0.2 + 0.35, 0, 0.05, 0.7, 0.05, { b: 0 }); }
  K.beam([0.13, 0.7, 0], [0.63, 0.8, 0], 0.12, 0.05, { up: [0, 0, 1], b: 0 });
  K.pop();
}

/** Canted bay window projecting from the wall. */
function bay(K, x, y, w, h, d, S, roofCol) {
  const f = w / 2 - d * 0.8, pts = [[x - w / 2, 0], [x - f, d], [x + f, d], [x + w / 2, 0]];
  const plan = pts.map(([a, q]) => [a, q]);
  stoneM(K, COL.stone); c.slab(K, plan, y - 0.9, y, { b: 0.03 });
  stoneM(K, COL.ivory); c.slab(K, plan.map(([a, q]) => [x + (a - x) * 1.06, q * 1.1]), y + h, y + h + 0.25, { b: 0.04 });
  c.slab(K, plan.map(([a, q]) => [x + (a - x) * 1.04, q * 1.08]), y - 0.1, y + 0.02, { b: 0.02 });
  for (let i = 0; i < 3; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], l = Math.hypot(bx - ax, bz - az);
    K.push((ax + bx) / 2, 0, (az + bz) / 2, Math.atan2(-(bz - az), bx - ax));
    glass(K, [[-l / 2, y], [l / 2, y], [l / 2, y + h], [-l / 2, y + h]], 0, i === 1);
    enamel(K, COL.ivory);
    for (const s of [-1, 1]) K.box((s * l) / 2, y + h / 2, 0, 0.12, h, 0.12, { b: 0 });
    K.box(0, y + h * 0.72, 0.02, l, 0.07, 0.07, { b: 0 }); if (l > 1) K.box(0, y + h / 2, 0.02, 0.07, h, 0.07, { b: 0 });
    if (i === 1) fbox(K, 0, y - 0.25, 0.18, l, S.fl, S.acc);
    K.pop();
    enamel(K, roofCol);
    K.face([[x + (ax - x) * 1.08, y + h + 0.25, az * 1.15], [x + (bx - x) * 1.08, y + h + 0.25, bz * 1.15], [x + (bx - x) * 0.9, y + h + 0.85, 0], [x + (ax - x) * 0.9, y + h + 0.85, 0]], [(ax + bx) / 2 - x, 1, 0.8]);
  }
}

export function villa(C, b) {
  const m = /(\d+)$/.exec(b.id || ''), idx = m ? (+m[1] - 1) % STYLES.length : hash(b.id) % STYLES.length, S = STYLES[idx];
  const { K } = C, E = b.d / 2, sd = S.side;
  const narrow = S.roof === 'dutch';
  const hw = b.w / 2 - (narrow ? 1.3 : 0.6), hd = E - 1.0, zc = -0.5;
  const FH = 3.3, G0 = 3.7, H = G0 + FH * (S.floors - 1) + (S.floors === 2 ? 0.3 : 0);
  const roof = roofOf(S.glaze[0], S.glaze[1], { tw: 0.75, step: 0.56 });
  const wx = narrow ? 2.6 : 3.0;
  const wopt = (f, k, i) => {
    const front = i === 0, o = { rows: 3, lit: (k + f + i + idx) % 3 === 0, curtain: mix(S.acc, 0xffffff, 0.7), lite: i === 2, frame: 0xfffaf0, boxCol: S.acc };
    if (S.win === 'arch' || (f === 0 && S.win !== 'shutter')) Object.assign(o, { arch: true, wall: f ? S.wall : ASHLAR[1], wallTex: f ? 'plaster' : 'stone', key: front ? COL.brass : undefined });
    else if (S.win === 'shutter') Object.assign(o, { shutter: i === 2 ? null : S.acc, sw: 0.42, head: 'cap' });
    else o.head = front ? S.win : 'cap';
    if (front ? !(f === 1 && k === 1) : i === (sd > 0 ? 3 : 1) && k === 0 && f === 0) o.flowers = (k + f) % 2 ? S.fl2 : S.fl;
    return o;
  };

  K.push(0, 0, zc);
  footing(K, hw, hd, 0.5, 1.1);
  const D = hole(0, 1.55, 1.6, 2.9);
  const turret = S.roof === 'turret', hasBay = S.roof === 'mansard' || S.roof === 'cross';
  c.allSides(K, hw, hd, (w, i) => {
    const front = i === 0, xs = front ? [-wx, wx] : i === 2 ? [-2.2, 2.2] : [-1.6, 1.6], all = [];
    let lo = xs.filter((x) => !(front && ((hasBay && Math.sign(x) === sd) || (turret && Math.sign(x) === sd)))).map((x) => hole(x, 2.15, 1.2, 1.8));
    if (front && turret) lo = [hole(-sd * 3.1, 2.15, 1.5, 1.9)];
    const holes = front ? [D, ...lo] : lo; all.push(...holes);
    if (i === 2 || S.win === 'shutter') { K.mat(mix(S.wall, COL.stone2, 0.4), 'plaster'); wall(K, -w, w, 0, G0, holes); }
    else rustic(K, -w, w, 0, G0, holes, ASHLAR[1], 0.62);
    const base = i === 2 || S.win === 'shutter' ? { wall: mix(S.wall, COL.stone2, 0.4), wallTex: 'plaster' } : {};
    lo.forEach((h, k) => win(K, h, { ...wopt(0, k, i), ...base }));
    if (front) {
      entry(K, D, { col: S.acc, single: S.quirk !== 'notes', rise: 0.6, fw: 0.2, glazed: S.quirk !== 'slowpoke', key: COL.brass, wall: ASHLAR[1], ...base });
      if (hasBay) bay(K, sd * 3.0, 1.1, 2.6, 1.8, 0.75, S, S.glaze[0]);
      if (S.quirk === 'slowpoke') slowpoke(K, 0, 1.75, -0.2);
    }
    for (let f = 1; f < S.floors; f++) {
      const y = G0 + (f - 1) * FH, top = f === S.floors - 1 ? H : y + FH;
      let ux = front ? [-wx, 0, wx] : xs;
      if (front && turret) ux = [-sd * 3.1, 0];
      const ws = ux.map((x) => (front && x === 0 ? hole(0, y + 1.5, 1.3, 2.3) : hole(x, y + 1.65, 1.15, 1.85))); all.push(...ws);
      K.mat(S.wall, 'plaster'); wall(K, -w, w, y, top, ws, [0.93, 1, f === S.floors - 1 ? 0.8 : 0.95]);
      ws.forEach((h, k) => {
        const mid = front && h.x === 0, o = wopt(f, mid ? 1 : k * 2, i);
        if (mid) Object.assign(o, { shutter: null, sill: false, head: o.head && 'cap' });
        if (mid && S.quirk === 'meowth') Object.assign(o, { lit: true, cols: 1, curtain: null });
        win(K, h, o);
        if (mid) {
          if (S.porch !== 'loggia' || f > 1) balcony(K, 0, y + 0.3, 2.4, 0.8, { flowers: f === 1 && S.quirk !== 'meowth' ? S.fl : null, boxCol: S.acc });
          if (S.quirk === 'meowth') meowth(K, 0.1, h.y0 + 0.95, -0.1);
        }
      });
    }
    const skip0 = clearOf(all, 0, w), skip = (x, y) => skip0(x, y) || (S.win === 'shutter' && i !== 2 && all.some((h) => h !== D && Math.abs(x - h.x) < h.w / 2 + 0.35 && y > h.y0 && y < h.y1));
    if (front) ivyPatch(K, -sd * (w - 0.7), 0.2, H - 0.6, 0.9, { skip, z: 0.12, flowers: idx % 2 ? S.fl : null });
    else if ((i + idx) % 2 === 0 || i === 2) ivyPatch(K, (idx % 2 ? 1 : -1) * (i === 2 ? 0 : 0.1), 0.2, H - 0.4, 1.1, { skip, z: 0.12, flowers: i === 2 ? null : S.fl2 });
  });
  if (S.win !== 'shutter') c.quoins(K, hw, hd, G0 + 0.1, H - 0.3, COL.ivory, 0.9);
  course(K, hw, hd, G0 - 0.1, COL.ivory, 0.16, 0.24);
  for (let f = 2; f < S.floors; f++) course(K, hw, hd, G0 + (f - 1) * FH - 0.05, COL.ivory, 0.1, 0.16);

  // ---------- roofs ----------
  let top = H + 3;
  const corn = () => { stoneM(K, COL.ivory); c.cornice(K, hw, hd, H - 0.35, 0.35, 0.4); };
  if (S.roof === 'turret') {
    corn();
    const R = hip(K, hw + 0.45, hd + 0.45, H + 0.15, 3.0, { ...roof, flare: 0.4 }); top = R.top;
    K.push(-sd * 2.4, H + 0.6, hd - 0.3); lucarne(K, { w: 1.4, h: 1.9, dep: 2.6, roof: mul(S.glaze[0], 0.8), frame: S.acc, lit: true }); K.pop();
    const tx = sd * (hw - 1.15), tz = hd - 0.9, r = 1.65, T = H + 1.8;
    stoneM(K, ASHLAR[1]); K.cyl(tx, -0.3, tz, r + 0.08, r + 0.05, G0 + 0.3, 18, { top: false, k0: 0.85 });
    K.mat(S.wall, 'plaster'); K.cyl(tx, G0, tz, r, r, T - G0, 18, { top: false });
    stoneM(K, COL.ivory); for (const y of [G0 - 0.1, T - 0.3]) K.lathe(tx, y, tz, [[r, 0], [r + 0.2, 0.1], [r + 0.22, 0.3], [r, 0.35]], 18);
    for (let k = -1; k <= 2; k++) {
      K.push(tx, 0, tz, sd * (k * 0.85)); K.push(0, 0, r - 0.05);
      for (const [y, hh] of [[1.3, 1.7], [G0 + 0.7, 1.9], [H + 0.1, 1.2]]) if (k < 2 || y > H) win(K, hole(0, y + hh / 2, 0.75, hh), { flat: true, arch: true, lite: true, rows: 2, key: false, t: 0.1, fd: 0.14, lit: (k + y) % 2 < 1 });
      K.pop(); K.pop();
    }
    glazed(K, () => coneRoof(K, tx, T + 0.05, tz, r + 0.45, 4.2, { col: S.glaze[0], alt: S.glaze[1], seg: 16, flare: 0.5, lite: true, tw: 0.6, step: 0.5, round: 0.8, under: COL.ivory }));
    stack(C, -sd * 3, -1.4, H, top + 0.8, { smoke: true });
  } else if (S.roof === 'dutch') {
    corn();
    const R = gableZ(K, { hl: hd, hd: hw - 0.3, y: H, rise: 3.6, over: 0.6, x0: -hd + 0.1, x1: hd + 0.4, barge0: false, flare: 0.15, sagY: 0, ...roof, trim: COL.ivory }); top = R.top;
    c.facade(K, 2, hw, hd, () => { K.mat(S.wall, 'plaster'); gableFill(K, R, hw, H, hd); roundWindow(K, 0, H + 1.3, 0.5, { frame: S.acc }); });
    K.push(0, 0, hd);
    const g = hw + 0.2, half = [[g, 0], [g, 0.6], [g * 0.78, 0.6], [g * 0.78, 1.5], [g * 0.56, 1.5], [g * 0.56, 2.5], [g * 0.34, 2.5], [g * 0.34, 3.5], ...arc(0, 3.5, g * 0.34, 1.0, 6, 0, HP).slice(1)];
    const out = [...half, ...half.slice(0, -1).reverse().map(([x, y]) => [-x, y])].map(([x, y]) => [x, y + H - 0.05]);
    K.mat(S.wall, 'plaster'); K.extrude(out, -0.4, 0.15, { b: 0.04 });
    stoneM(K, COL.ivory);
    for (const s of [-1, 1]) for (let k = 1; k < 7; k += 2) { const [x0, y0] = half[k], [x1] = half[k + 1]; K.box((s * (x0 + x1)) / 2, H + y0, -0.1, x0 - x1 + 0.25, 0.18, 0.75, { b: 0.03 }); K.ball(s * (x0 - 0.1), H + y0 + 0.3, -0.1, 0.2, 0.22, 0.2, 8, 6); }
    moulding(K, arc(0, H + 3.45, g * 0.34 - 0.05, 0.95, 10), 0.18, 0.7, -0.45);
    finial(K, 0, H + 4.55, -0.1, 0.8);
    K.push(0, 0, 0.15);
    for (const s of [-1, 1]) win(K, hole(s * 0.85, H + 1.3, 0.95, 1.6), { flat: true, arch: true, lit: s > 0, flowers: s < 0 ? S.fl : null, boxCol: S.acc, key: COL.brass });
    roundWindow(K, 0, H + 3.3, 0.42, { frame: S.acc, spokes: true });
    K.pop(); K.pop();
    stack(C, 2.2, -1.5, H, top + 0.6, { col: 0xc08068 });
  } else if (S.roof === 'loggia') {
    const R0 = entablature(K, hw, hd, H - 0.3, { s: 0.6, frieze: S.acc, dots: COL.gold, gap: 0.8 });
    const R = hip(K, hw + 0.6, hd + 0.6, R0 + 0.1, 1.9, { ...roof, arch: 0.06, round: 0.1, flare: 0.1, run: 3.0 }); top = R.top;
    // belvedere
    K.push(sd * 1.2, top - 0.6, -0.6);
    K.mat(S.wall, 'plaster'); K.box(0, 1.2, 0, 2.6, 2.4, 2.6, { b: 0.04 });
    c.allSides(K, 1.3, 1.3, (w, i) => { for (const s of [-1, 1]) win(K, hole(s * 0.5, 1.45, 0.6, 1.2), { flat: true, arch: true, lite: true, rows: 1, cols: 1, key: false, t: 0.08, lit: i === 0 }); });
    stoneM(K, COL.ivory); c.cornice(K, 1.3, 1.3, 2.2, 0.25, 0.3);
    const R2 = hip(K, 1.8, 1.8, 2.6, 1.2, { ...roof, arch: 0.06, round: 0.1, flare: 0.1 });
    finial(K, 0, R2.top, 0, 0.8);
    K.pop();
    stack(C, -sd * 3, -1.2, H, top + 1.0);
  } else if (S.roof === 'mansard') {
    const R0 = entablature(K, hw, hd, H - 0.3, { s: 0.65, step: 0.7 });
    const M = mansard(K, hw + 0.1, hd + 0.1, R0, 2.6, 0.9, { col: S.glaze[0], alt: S.glaze[1], bulge: 0.7, cap: 0.9, tw: 0.75, step: 0.55 }); top = M.peak;
    for (const i of [0, 2]) c.facade(K, i, hw, hd, () => { for (const x of i ? [0] : [-2.6, 0, 2.6]) { K.push(x, R0 + 0.4, 0.05); lucarne(K, { w: 1.35, h: 1.95, dep: 1.2, roof: mul(S.glaze[0], 0.75), frame: S.acc, lit: x === 0, finial: !i }); K.pop(); } });
    c.allSides(K, M.tw - 0.05, M.td - 0.05, (w) => cresting(K, [-w, M.top, 0], [w, M.top, 0], 0.45));
    for (const s of [-1, 1]) stack(C, s * (hw - 1.2), -0.8, R0 + 1, top + 1.0, { smoke: s > 0, w: 1.0 });
  } else {
    corn();
    const R = gable(K, { hl: hw, hd, y: H, rise: 3.4, over: 0.55, gover: 0.4, flare: 0.3, sagY: 0.05, ...roof, trim: COL.ivory, barge: COL.ivory, rr: 0.16 }); top = R.top;
    for (const i of [1, 3]) c.facade(K, i, hw, hd, () => { K.mat(S.wall, 'plaster'); gableFill(K, R, hd, H, hw); win(K, hole(0, H + 1.2, 0.9, 1.4), { flat: true, arch: true, lite: true, lit: i === 1 }); });
    K.push(sd * 2.6, 0, hd);
    const R2 = gableZ(K, { hl: 1.5, hd: 2.1, y: H, rise: 3.0, over: 0.4, x0: -0.45, x1: hd, barge1: false, rafters: false, sagY: 0, flare: 0.2, ...roof, trim: COL.ivory, barge: COL.ivory, rr: 0.15 });
    K.mat(S.wall, 'plaster'); gableFill(K, R2, 2.1, H, 0);
    roundWindow(K, 0, H + 1.05, 0.6, { frame: S.acc, spokes: true, lit: true });
    finial(K, 0, R2.top, 0.4, 0.7);
    K.pop();
    K.push(-sd * 2.4, H + 0.7, hd - 0.6); lucarne(K, { w: 1.3, h: 1.8, dep: 2.4, roof: mul(S.glaze[0], 0.8), frame: S.acc }); K.pop();
    stack(C, -sd * 3.4, -1.0, H, top + 0.9, { smoke: true });
  }

  // ---------- porches ----------
  K.push(0, 0, hd);
  const pd = 1.25;
  if (S.porch === 'arch') {
    for (const s of [-1, 1]) { stoneM(K, COL.ivory); K.box(s * 1.25, 0.25, pd - 0.25, 0.4, 0.5, 0.4); K.cyl(s * 1.25, 0.5, pd - 0.25, 0.14, 0.12, G0 - 0.75, 10); K.box(s * 1.25, G0 - 0.2, pd - 0.25, 0.36, 0.16, 0.36); }
    stoneM(K, COL.ivory); K.box(0, G0 + 0.02, pd / 2, 3.0, 0.3, pd + 0.1, { b: 0.04 });
    garland(K, [-1.3, G0 - 0.12, pd + 0.1], [1.3, G0 - 0.12, pd + 0.1], 0.28, S.fl, 9);
  } else if (S.porch === 'loggia') {
    const lw = hw - 0.2;
    stoneM(K, COL.ivory); K.box(0, G0 + 0.15, pd / 2, lw * 2 + 0.3, 0.3, pd + 0.1, { b: 0.04 });
    const px = [-lw, -1.5, 1.5, lw];
    for (const x of px) c.column(K, x, 0, pd - 0.2, 0.17, G0, COL.ivory, { ionic: false });
    for (let k = 0; k < 3; k++) { const a = px[k], e = px[k + 1], cx = (a + e) / 2, r = (e - a) / 2; stoneM(K, COL.ivory); moulding(K, arc(cx, G0 - 0.75, r - 0.1, 0.7, 10), 0.16, 0.25, pd - 0.32); for (const s of [-1, 1]) for (let j = 0; j < 5; j++) { const a0 = (j / 5) * HP, a1 = ((j + 1) / 5) * HP; for (const f of [1, -1]) K.face([[cx + s * r, G0, pd - 0.2], [cx + s * Math.cos(a0) * r, G0 - 0.7 + Math.sin(a0) * 0.72, pd - 0.2], [cx + s * Math.cos(a1) * r, G0 - 0.7 + Math.sin(a1) * 0.72, pd - 0.2]], [0, 0, f]); } }
    c.balustrade(K, [-lw, G0 + 0.3, pd - 0.1], [lw, G0 + 0.3, pd - 0.1], 0.85, COL.ivory);
    for (const s of [-1, 1]) { c.balustrade(K, [s * lw, G0 + 0.3, 0.1], [s * lw, G0 + 0.3, pd - 0.1], 0.85, COL.ivory); c.urn(K, s * lw, G0 + 1.2, pd - 0.1, 0.8, COL.ivory, S.fl); fbox(K, s * 3, G0 + 0.95, pd + 0.2, 1.8, S.fl, S.acc, true); }
    stoneM(K, COL.stone); K.box(0, -0.05, pd / 2, lw * 2 + 0.3, 0.3, pd, { b: 0.03 });
  } else if (S.porch === 'canopy') {
    domeAwning(C, 0, 2.95, 1.3, S.acc, 0xfff4e0, { dep: 1.1, h: 0.6 });
  } else {
    enamel(K, 0xfffaf0);
    for (const s of [-1, 1]) { K.box(s * 1.5, 1.6, pd, 0.16, 3.2, 0.16, { b: 0.02 }); K.box(s * 1.5, 3.25, pd / 2 + 0.1, 0.14, 0.2, pd + 0.5, { b: 0.02 }); }
    for (let k = 0; k < 7; k++) K.box(-1.8 + k * 0.6, 3.42, pd / 2 + 0.15, 0.08, 0.14, pd + 0.6, { b: 0 });
    K.box(0, 3.25, pd, 4.0, 0.2, 0.14, { b: 0.02 });
    for (let k = 0; k < 8; k++) clump(K, -1.8 + k * 0.52, 3.6, pd * K.rnd(0.4, 1.1), 0.45, 0.25, 0.45, 0x4f9a48, 6);
    for (let k = 0; k < 16; k++) wisteria(K, -1.9 + (k / 15) * 3.8, 3.45, pd + K.rnd(0.1, 0.4), K.rnd(0.4, 0.9), k % 3 ? 0xa880f0 : 0xd0b0ff);
    for (const s of [-1, 1]) ivyPatch(K, s * 1.5, 0.2, 3.1, 0.25, { z: pd + 0.1 });
  }
  if (S.porch === 'canopy' || S.porch === 'pergola') for (const s of [-1, 1]) sconce(K, s * 1.22, 2.3, 1.0);
  if (S.porch === 'arch') lantern(K, 0, G0 - 0.45, 0.7, 1.0, COL.brass);

  // ---------- quirks ----------
  if (S.quirk === 'notes') for (let k = 0; k < 3; k++) C.spin([-3.9, -2.2, 2.8][k], G0 + 1.7 + (k % 2) * 0.7, 1.7, [0, 0, 1], 2 + k * 0.4, (Q) => note(Q, 1.0, [COL.gold, 0x3f78a0, 0xe0607a][k]), 0.25);
  K.pop();
  if (S.quirk === 'vane') {
    iron(K); K.cyl(-sd * 0.5, top - 0.2, 0, 0.04, 0.03, 1.6, 5);
    for (const a of [0, HP]) K.rbox(-sd * 0.5, top + 0.7, 0, 0.9, 0.03, 0.03, 0, a, 0, { b: 0 });
    C.spin(-sd * 0.5, top + 1.4, 0, [0, 1, 0], 0.7, (Q) => {
      brass(Q); Q.box(0, 0, 0, 1.5, 0.05, 0.05, { b: 0 });
      Q.extrude([[0.7, -0.15], [1.0, 0], [0.7, 0.15]], -0.02, 0.02, { b: 0 }); Q.extrude([[-0.9, -0.2], [-0.5, 0], [-0.9, 0.2], [-0.75, 0]], -0.02, 0.02, { b: 0 });
      Q.ball(0, 0.3, 0, 0.3, 0.2, 0.06, 8, 6); Q.ball(0.28, 0.5, 0, 0.12, 0.12, 0.06, 8, 6); Q.extrude([[-0.2, 0.3], [-0.55, 0.6], [-0.45, 0.25]], -0.03, 0.03, { b: 0 });
    }, 0.7);
  }
  K.pop();

  // ---------- front garden strip ----------
  const fz = zc + hd;
  stoop(K, fz - 0.3, E, 2.2, { mat: S.acc, out: 0.4 });
  for (const s of [-1, 1]) {
    if (S.porch === 'loggia') { topiaryPot(K, s * 2.1, 0.1, fz + 0.6, 0.75, { kind: 'cone', col: S.acc, round: true }); continue; }
    if (turret && s === sd) continue;
    topiaryPot(K, s * (S.porch === 'pergola' ? 2.05 : 1.85), 0, E - 0.4, 0.75, { kind: ['ball', 'flowers', 'cone', 'double', 'flowers'][idx], col: S.acc, flowers: S.fl2, round: idx % 2 === 1 });
    if (!(hasBay && s === sd) && !(S.quirk === 'bags' && s > 0)) trough(K, s * (hw - 1.4), 0, fz + 0.75, narrow ? 1.6 : 2.2, 0.6, { flowers: s < 0 ? S.fl : S.fl2, h: 0.4 });
  }
  if (narrow) for (const s of [-1, 1]) { // side gardens fill the narrower plot
    K.push(s * (hw + 0.65), 0, zc, s * HP); trough(K, 0, 0, 0, hd * 1.6, 0.8, { flowers: S.fl, h: 0.5, tall: 1.6 }); K.pop();
  }
  if (S.quirk === 'bags') [[2.6, 0.1, 0xe86a8a, 0.5], [3.15, 0.3, 0x3f9c84, 0.4], [2.85, -0.3, 0xf0b040, 0.45]].forEach(([x, z, col, h], k) => {
    K.push(x + 0.2, 0, fz + 0.7 + z, k * 0.7);
    enamel(K, col); K.box(0, h / 2, 0, 0.4, h, 0.22, { b: 0.02 }); K.mat(0xffffff); K.torus(0, h, 0, 0.1, 0.015, 6, 3, Math.PI);
    K.pop();
  });
  return Math.round(top);
}
