import { C, PX, seg, conc, paint, steel, glow, plain, bx, insulator, cable, ring } from './kit.js';

// The way in: a broad flight of steps up to the great door of the hall, framed by lit pylons.

const HALF = 4;

/** Height of the approach above the deck. Slopes fall away on both sides, so it needs no colliders. */
export function makeApproach(cx, zFront, rise) {
  const len = Math.max(3, Math.min(9, rise * 2.2)), land = 2.6, side = Math.max(2.5, rise * 1.1);
  const k = (x, z) => Math.max(0, Math.min(1, 1 - (z - zFront - land) / len)) * Math.max(0, Math.min(1, 1 - (Math.abs(x - cx) - HALF) / side));
  return { cx, zFront, rise, len, land, side, end: zFront + land + len, h: (x, z) => rise * k(x, z) };
}

export function buildEntry(P, E) {
  const { K } = P, { cx, zFront, rise, len, land, side } = E, y0 = P.floor(cx, zFront), zDoor = P.hall.z + P.hall.d / 2 - 0.6;
  const zA = zFront + land, zB = E.end;

  // landing and steps
  conc(K, 0xb8b2a8); K.phase = 1;
  K.box(cx, y0 + rise / 2 - 0.3, (zDoor - 1 + zA) / 2, HALF * 2, rise + 0.6, zA - zDoor + 1, { b: 0.04 });
  const n = Math.max(2, Math.round(rise / 0.24)), d = len / n;
  for (let i = 0; i < n; i++) {
    const top = rise * (1 - i / n), z0 = zA + i * d;
    conc(K, K.vary(0xb0aaa0, 0.04)); K.phase = 1;
    K.box(cx, y0 + top / 2 - 0.3, z0 + d / 2, HALF * 2, top + 0.6, d + 0.02, { b: 0.03 });
    for (const s of [-1, 1]) {
      K.mat(C.ochre, 'plain', PX.hazard); K.phase = -0.6;
      bx(K, cx + s * (HALF - 0.5), y0 + top + 0.005, z0 + d / 2, 0.5, 0.02, d);
      glow(K, C.volt, PX.charge, 1 - i / n); K.k = 0.6;
      bx(K, cx + s * 2.6, y0 + top - (rise / n) * 0.5, z0 + d + 0.02, 0.9, 0.06, 0.03);
      K.k = 1;
    }
  }
  K.phase = 0;
  // sloped shoulders
  conc(K, C.concreteDark); K.phase = 0.6;
  for (const s of [-1, 1]) {
    K.grid(4, 12, (u, v) => { const x = cx + s * (HALF + u * side), z = zDoor + (zB - zDoor) * v; return [x, y0 + E.h(x, Math.max(z, zFront)) - 0.02 - u * 0.02, z]; }, { n: () => [s * 0.6, 1, 0], su: side, sv: len });
  }
  K.phase = 0;

  // guide strips across the landing and chevrons leading up to the steps
  for (const s of [-1, 1]) {
    glow(K, C.volt, PX.flow, 0.3); K.us = 1; K.uo = 0;
    K.tube([[cx + s * 2.6, y0 + rise + 0.04, zA], [cx + s * 2.6, y0 + rise + 0.04, zDoor - 0.8]], 0.07, 4);
  }
  for (let i = 0; i < 3; i++) {
    const z = zB + 1.4 + i * 1.8;
    glow(K, C.volt, PX.charge, i * 0.25); K.k = 0.4;
    for (const q of [-1, 1]) K.face([[cx, y0 + 0.05, z - 0.5], [cx + q * 1.1, y0 + 0.05, z + 0.3], [cx + q * 1.1, y0 + 0.05, z + 0.6], [cx, y0 + 0.05, z - 0.2]], [0, 1, 0]);
  }
  K.k = 1; K.phase = 0;

  // pylons flanking the door, standing on the apron beyond the walkable floor
  const top = y0 + rise, pz = zFront - 0.9;
  P.masts = [-1, 1].map((s) => {
    const x = cx + s * 5.3;
    conc(K, C.concreteDark); K.box(x, top + 0.2, pz, 1.5, 1.6, 1.5, { b: 0.06 });
    K.mat(C.ochre, 'plain', PX.hazard); K.phase = 0.4; bx(K, x, top + 0.75, pz + 0.76, 1.4, 0.3, 0.03); K.phase = 0;
    paint(K, C.tealDark, 0.3); K.cyl(x, top + 1, pz, 0.4, 0.28, 3.6, 10, { b: 0 });
    const t = insulator(K, x, top + 4.6, pz, 0.42, 1.6, 6);
    steel(K, C.copper, -0.9); ring(K, x, t + 0.2, pz, 0.65, 0.18, seg(18, 12), 6);
    plain(K, 0xffd060, PX.glow); K.ball(x, t + 0.75, pz, 0.45, 0.45, 0.45, 12, 8);
    const tip = [x, t + 0.75, pz];
    P.glows.push({ p: tip, col: C.volt, size: 3, k: 0.55, steady: true });
    return { top: tip, tip, foot: [x, top, pz] };
  });
  P.arcs.push({ a: P.masts[0].top, b: P.masts[1].top, rate: 0.3, w: 0.08, col: C.volt });
  for (const [i, m] of P.masts.entries()) cable(K, m.top, [cx + (i ? 3.6 : -3.6), top + 8.6, zDoor + 0.4], 0.6, 0.06);

  // lit frame around the doorway and an ENTRANCE board over it
  K.push(cx, top, zDoor);
  for (const s of [-1, 1]) {
    steel(K, C.iron, 0.2); bx(K, s * 3.3, 2.1, -0.2, 0.4, 4.2, 0.4);
    plain(K, 0xffc850, PX.glow); K.k = 0.8; bx(K, s * 3.3, 2.1, 0.02, 0.16, 3.9, 0.05); K.k = 1;
  }
  steel(K, C.iron, 0.2); K.box(0, 4.75, 0.1, 7.6, 1.3, 0.5, { b: 0.05 });
  P.sign('entry', 0, 4.75, 0.37, 7.2, 1.05);
  plain(K, 0xffc850, PX.glow); K.k = 0.8; bx(K, 0, 4.05, 0.1, 6.8, 0.1, 0.2); K.k = 1;
  P.glows.push({ p: K.world(0, 2, 0.4).toArray(), col: 0xffb848, size: 4.5, k: 0.4, steady: true });
  K.pop();
}
