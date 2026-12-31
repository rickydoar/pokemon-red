import { crag, boulder } from '../../../../../../hd/cave/forms.js';
import { FLOORS } from '../../../../../dungeons/floors.js';
import { rockColor } from '../../../scene/tunnel/shell.js';
import { TFX } from '../../../scene/tunnel/mats.js';
import { count } from '../../../scene/tunnel/kit.js';
import * as T from '../../../scene/tunnel/props.js';
import * as Fm from '../../../scene/tunnel/forms.js';

// Steps between the two floors of Rock Tunnel, and painted floor numbers.

// Seven-segment strokes for the characters of a floor number, in a 1 x 2 cell.
const SEG = { a: [0, 2, 1, 2], b: [1, 2, 1, 1], c: [1, 1, 1, 0], d: [0, 0, 1, 0], e: [0, 1, 0, 0], f: [0, 2, 0, 1], g: [0, 1, 1, 1], m: [0.5, 2, 0.5, 0], B: [0.8, 2, 1, 1.8], C: [1, 1.8, 1, 1.2], D: [1, 1.2, 0.8, 1], E: [0.8, 1, 1, 0.8], G: [1, 0.8, 1, 0.2], H: [1, 0.2, 0.8, 0], A: [0, 2, 0.8, 2], I: [0, 1, 0.8, 1], J: [0, 0, 0.8, 0] };
const GLYPH = { B: 'efabcdg', 1: 'm', F: 'efag' };

/** Paints a floor number such as 'B1F' on the local XY plane, facing +Z. */
function paintText(K, text, cx, cy, z, h) {
  const u = h / 2, w = u * 0.95, adv = (ch) => (ch === '1' ? w * 1.1 : w * 1.75), total = [...text].reduce((t, ch) => t + adv(ch), 0) - w * 0.75;
  K.mat(0xf0dca0, 'plain', TFX.dim);
  let pen = cx - total / 2;
  for (const ch of text) {
    const x0 = ch === '1' ? pen - w * 0.32 : pen; pen += adv(ch);
    for (const k of GLYPH[ch] || '') {
      const [ax, ay, bx, by] = SEG[k], A = [x0 + ax * w, cy - h / 2 + ay * u], B = [x0 + bx * w, cy - h / 2 + by * u];
      const l = Math.hypot(B[0] - A[0], B[1] - A[1]);
      K.rbox((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, z, l + u * 0.22, u * 0.24, 0.03, 0, 0, Math.atan2(B[1] - A[1], B[0] - A[0]), { b: 0 });
    }
  }
}

/** A plank board on two posts showing a floor number. Faces along ry. */
export function floorBoard(C, x, z, ry, text) {
  const y = C.ground(x, z);
  C.group(x, z, 2, (K) => {
    K.push(x, y, z, ry);
    K.mat(T.WOOD_D, 'wood');
    for (const s of [-1, 1]) K.beam([s * 0.95, -0.3, 0], [s * 0.95, 2.7, 0], 0.18, 0.18);
    K.mat(0x6a4c36, 'planks'); K.box(0, 2.05, 0.1, 2.4, 1.15, 0.1, { b: 0.03 });
    paintText(K, text, 0, 2.05, 0.17, 0.72);
    K.mat(T.WOOD, 'wood'); K.beam([-1.3, 2.75, 0.05], [1.3, 2.75, 0.05], 0.16, 0.16);
    T.lantern(C, 1.25, 1.25, 0.35, 1.1, { power: 1.1, reach: 7 });
    K.pop();
  });
  if (C.P.walk(x, z) < 0.8) C.A.rect(x, z, 1.1, 0.25, ry);
  C.claim(x, z, 2);
}

/** Steps cut into the rock beyond an exit that leads to another floor. */
export function steps(C, E) {
  const P = C.P, here = FLOORS[E.p.area], there = FLOORS[E.p.to], up = there.level > here.level;
  const at = (d, s = 0) => [E.x + E.ox * d - E.oz * s, E.z + E.oz * d + E.ox * s];
  const [mx, mz] = at(E.len), ry = E.yaw, col = rockColor(P, C.look, mx, 2, mz);
  const glowC = up ? 0xffc080 : 0x90c8d8;

  // rock jambs and a brow, as at the daylight mouths
  const v0 = C.forms.n;
  for (const s of [-1, 1]) {
    const [x, z] = at(E.len + 0.8, s * 4.4);
    crag(C.forms, C.R, x, -0.4, z, 1.6, 6, 2, col, { rot: ry, taper: 0.85, lean: [-s * 0.12, -0.1], tilt: 0.2 });
    const [x2, z2] = at(E.len - 1.2, s * 4.5);
    crag(C.forms, C.R, x2, -0.4, z2, 1.2, 3 + C.r(0, 1), 1.4, col, { rot: ry, taper: 0.75, lean: [-s * 0.05, 0] });
    const [x3, z3] = at(E.len + 3.2, s * 3.4);
    boulder(C.forms, C.R, x3, 6, z3, 2.4, 1.6, 2, col, { rot: ry });
  }
  Fm.own(C.forms, v0, { form: 0.5 });
  { const [x, z] = at(E.len + 7.5); const v1 = C.decor.n; boulder(C.decor, C.R, x, 3, z, 7.5, 7, 3, col, { rot: ry }); Fm.own(C.decor, v1, { form: 0.5 }); }

  const [sx, sz] = at(Math.max(1.6, E.end - 1.6));
  const K = C.K;
  K.push(sx, 0, sz, ry); // local -Z runs away from the floor
  const n = 9, run = 0.62, W = 5.2;
  if (up) {
    for (let i = 0; i < n; i++) {
      const h = 0.32 * (i + 1);
      K.mat(K.vary(0x8e8478, 0.08), 'stone'); K.k = 1 - i * 0.07;
      K.box(0, h / 2 - 0.2, -i * run - run / 2, W + K.rnd(-0.2, 0.2), h + 0.4, run + 0.08, { b: 0.05 });
      K.mat(K.vary(T.WOOD_D, 0.1), 'wood'); K.k = 1 - i * 0.07;
      K.box(0, h + 0.02, -i * run - 0.08, W - 0.4, 0.1, 0.18, { b: 0 });
    }
    K.mat(0x0c0a0a); K.box(0, 3.5, -n * run - 0.3, 8, 8, 0.4, { b: 0 });
    for (const s of [-1, 1]) {
      K.mat(T.WOOD, 'wood'); K.beam([s * 2.5, 1.1, 0.2], [s * 2.5, 1.1 + 0.32 * n, -n * run], 0.12, 0.12);
      for (let i = 0; i < n; i += 3) K.beam([s * 2.5, 0.32 * i, -i * run - 0.3], [s * 2.5, 1.25 + 0.32 * i, -i * run - 0.3], 0.12, 0.12);
    }
  } else {
    // a dark shaft mouth: treads that sink out of sight between timber kerbs
    K.mat(0x08080a); K.box(0, 0.03, -3, W + 0.4, 0.04, 6.2, { b: 0 });
    for (let i = 0; i < n; i++) {
      const k = Math.max(0.06, 1 - i / (n - 1));
      K.mat(K.vary(0x8e8478, 0.06), 'stone'); K.k = k * k;
      K.box(0, 0.06, -i * run - run / 2, W, 0.05, run * 0.72, { b: 0 });
      K.mat(T.WOOD, 'wood'); K.k = k * k;
      K.box(0, 0.1, -i * run - 0.06, W - 0.3, 0.06, 0.14, { b: 0 });
    }
    K.mat(0x08080a); K.box(0, 3, -6.2, 9, 7, 0.4, { b: 0 });
    for (const s of [-1, 1]) {
      K.mat(T.WOOD_D, 'wood'); K.box(s * 2.85, 0.2, -3, 0.4, 0.45, 6.4, { b: 0.04 });
      K.mat(T.WOOD, 'wood');
      for (let i = 0; i < 4; i++) K.beam([s * 2.85, 0.3, -i * 1.8], [s * 2.85, 1.3 - i * 0.2, -i * 1.8], 0.14, 0.14);
      K.mat(T.ROPE, 'rope'); K.tube([[s * 2.85, 1.25, 0], [s * 2.85, 0.95, -0.9], [s * 2.85, 1.05, -1.8], [s * 2.85, 0.75, -2.7], [s * 2.85, 0.85, -3.6], [s * 2.85, 0.6, -5.4]], 0.04, 4);
    }
  }
  K.k = 1; K.pop();

  const [fx0, fz0] = at(1.2), half = Math.max(P.cast(P.walk, fx0, fz0, -E.oz, E.ox, 8), 3) + 0.3;
  T.timberSet(C, fx0, fz0, ry, Math.min(half, 4.2) * 2, 3.9, { kind: 'full', lag: 0, lamp: 1, power: 1.1 });
  // a second frame deeper in
  const [gx, gz] = at(E.len + 1.2);
  T.timberSet(C, gx, gz, ry, 6.6, up ? 5.4 : 3.6, { kind: 'full', lag: 2 });

  const [lx, lz] = at(E.len + 1.5);
  C.lightAt(lx, 2.5, lz, glowC, 1.3, 10);
  C.halo(lx, up ? 3.6 : 1, lz, 4.5, glowC, 0.22);
  for (let k = 0; k < count(24); k++) { const [x, z] = at(E.len - C.r(-2, 5), C.r(-2.4, 2.4)); C.mote(x, C.r(0.4, 3.5), z, glowC, { rise: up ? 1 : -0.8, drift: 0.5, k: 1.8 }); }
  for (let d = -2; d < E.len + 3; d += 2) { const [x, z] = at(d); C.claim(x, z, 4.5); }
}
