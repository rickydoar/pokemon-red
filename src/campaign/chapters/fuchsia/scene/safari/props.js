import { roundRect } from '../../../../../hd/town/kit.js';
import { glass } from '../../../../../hd/town/parts.js';
import { barrel, crate, hayBale } from '../../../../../hd/town/props.js';
import { disc, hring, rock, pokeBall } from '../../../../../hd/world/civic/common.js';
import { CFX } from '../../../../../hd/world/civic/mat.js';
import { C, TAU, HP, Q, seg, log, post, lashing, thatchRoof, thatchCone, thatchSlope, deck, rail, fruitBasket, glowLamp, logBench, campChair, curve, mul, FX } from './kit.js';

// Safari props, authored at the origin of K facing +Z. `S` is a site context with
// K, spin(x,y,z,axis,speed,fn,swing), text(str,x,y,z,w,h,o), flag(x,y,z,w,h,cols), gy(x,z).

export const BOARD = { bg: '#5e3a24', fg: '#ffe6b0', edge: '#e0a040', style: 'round', size: 0.64 };
const FLAGS = [C.olive, C.ochre, C.rust];

/** Painted emblem: an acacia against the sun. */
export function emblem(g, w, h) {
  const cx = w / 2, cy = h / 2, r = Math.min(w, h) / 2;
  g.fillStyle = '#5e3a24'; g.fillRect(0, 0, w, h);
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#ffd070'); gr.addColorStop(1, '#f08a3a');
  g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, r * 0.92, 0, 7); g.fill();
  g.save(); g.clip();
  g.fillStyle = '#fff0b0'; g.beginPath(); g.arc(cx + r * 0.25, cy - r * 0.05, r * 0.3, 0, 7); g.fill();
  g.fillStyle = '#4a2c1c';
  g.beginPath(); g.ellipse(cx, cy + r * 0.95, r * 1.3, r * 0.55, 0, 0, 7); g.fill();
  g.lineCap = 'round'; g.strokeStyle = '#4a2c1c'; g.lineWidth = r * 0.1;
  g.beginPath(); g.moveTo(cx - r * 0.15, cy + r * 0.5); g.quadraticCurveTo(cx - r * 0.2, cy, cx - r * 0.1, cy - r * 0.15); g.stroke();
  g.lineWidth = r * 0.06;
  for (const d of [-0.45, 0.3, -0.05]) { g.beginPath(); g.moveTo(cx - r * 0.12, cy); g.lineTo(cx + r * d, cy - r * 0.35); g.stroke(); }
  g.beginPath(); g.ellipse(cx - r * 0.08, cy - r * 0.4, r * 0.62, r * 0.14, 0, 0, 7); g.fill();
  g.beginPath(); g.ellipse(cx - r * 0.15, cy - r * 0.5, r * 0.38, r * 0.12, 0, 0, 7); g.fill();
  g.restore();
  g.strokeStyle = '#e0a040'; g.lineWidth = r * 0.07; g.beginPath(); g.arc(cx, cy, r * 0.93, 0, 7); g.stroke();
}
const EMBLEM = { id: 'safari-emblem', bg: '#5e3a24', art: emblem };

export function board(S, text, x, y, z, w, h, o = {}) {
  const { K } = S;
  K.mat(C.logDark, 'wood'); K.push(x, y, z); K.extrude(roundRect(w + 0.2, h + 0.2, 0.1, 2), -0.08, 0.06, { b: 0.03 }); K.pop();
  S.text(text, x, y, z + 0.075, w, h, o.o || BOARD, o.px || 128);
  if (o.both) { K.push(x, y, z, Math.PI); S.text(text, 0, 0, 0.095, w, h, o.o || BOARD, o.px || 128); K.pop(); }
}
function medallion(S, x, y, z, r) {
  const { K } = S;
  K.mat(C.logDark, 'wood'); disc(K, x, y, z - 0.1, r * 1.08, 0.16, 24, 0.03);
  S.disc(x, y, z + 0.075, r, EMBLEM);
}

// ---------------- entrance ----------------
function tusk(K, s, x, y, z, len) {
  K.mat(0xf4ead0, 'plain', FX.gloss);
  K.tube(curve([[x, y, z], [x - s * len * 0.25, y + len * 0.45, z + 0.1], [x - s * len * 0.6, y + len * 0.8, z + 0.15], [x - s * len * 0.95, y + len * 0.95, z + 0.15]], 10), (t) => 0.28 * (1 - t * 0.92) * (len / 3), 10, { cap: true });
}

/** The lodge gate behind the exit. Opening faces +Z. */
export function lodgeGate(S) {
  const { K } = S, w = 5.2;
  for (const s of [-1, 1]) {
    const x = s * w;
    // stone pier
    K.mat(0xb89878, 'masonry'); K.lathe(x, -1, 0, [[1.5, 0, 0.7], [1.35, 2.2], [1.2, 3.2], [1.3, 3.3], [1.3, 3.5], [0, 3.5]], 8, { a0: 0.39 });
    for (let i = 0; i < 6; i++) { const a = i * 1.05; rock(K, x + Math.cos(a) * 1.3, 0.2, Math.sin(a) * 1.3, 0.5, 0.45, 0.45, 0xb89878); }
    // bundled log tower
    for (let i = 0; i < 4; i++) { const a = i * HP + 0.785; post(K, x + Math.cos(a) * 0.7, Math.sin(a) * 0.7, 8.2, 0.26, C.log, 2.4); }
    for (const y of [3.4, 5.2, 7.0]) for (let i = 0; i < 4; i++) {
      const a = i * HP + 0.785, b = a + HP;
      log(K, [x + Math.cos(a) * 0.7, y, Math.sin(a) * 0.7], [x + Math.cos(b) * 0.7, y, Math.sin(b) * 0.7], 0.12, C.logDark);
      if (y < 7) log(K, [x + Math.cos(a) * 0.7, y, Math.sin(a) * 0.7], [x + Math.cos(b) * 0.7, y + 1.8, Math.sin(b) * 0.7], 0.08, C.logLight, { seg: 5 });
    }
    thatchCone(K, x, 8.1, 0, 2.3, 2.8, { courses: 4 });
    K.mat(C.logDark, 'wood'); K.cyl(x, 11, 0, 0.05, 0.04, 2.2, 6);
    S.flag(x, 13.1, 0, 1.8, 1.0, FLAGS);
    glowLamp(K, x - s * 1.3, 7.9, 0.9, 1.5, 0xffb45a, 0.5);
    // lodge wing
    K.push(s * (w + 6.5), 0, -2.5);
    K.mat(0xa88c70, 'masonry'); K.box(0, 0, 0, 10.4, 1.6, 6.4, { b: 0.05 });
    K.mat(0xe4c49a, 'plaster'); K.box(0, 2.3, 0, 10, 3.2, 6, { ao: 0.2, b: 0.05 });
    K.mat(C.rust, 'plaster'); K.box(0, 1.15, 0, 10.06, 0.5, 6.06, { b: 0 });
    K.mat(C.log, 'wood'); for (let i = 0; i <= 4; i++) for (const f of [-1, 1]) K.cyl(-5 + i * 2.5, 0.7, f * 3.02, 0.16, 0.15, 3.3, 8, { b: 0 });
    for (let i = 0; i < 4; i++) for (const f of [0, Math.PI]) {
      K.push(-3.75 + i * 2.5, 0, 0, f); K.push(0, 0, 3.02);
      K.mat(C.logDark, 'wood'); K.box(0, 2.5, 0.02, 1.6, 1.4, 0.1, { b: 0.02 });
      glass(K, [[-0.65, 1.95], [0.65, 1.95], [0.65, 3.05], [-0.65, 3.05]], 0.08, i % 2 === 0);
      K.mat(C.log, 'wood'); K.box(0, 2.5, 0.1, 0.06, 1.1, 0.04, { b: 0 }); K.box(0, 2.5, 0.1, 1.3, 0.06, 0.04, { b: 0 });
      K.pop(); K.pop();
    }
    thatchRoof(K, 6.2, 4.2, 3.8, 3.8, { round: 1.8, courses: 5, thick: 0.36 });
    K.pop();
  }
  // lintel and roof over the passage
  for (const z of [-0.6, 0.6]) { log(K, [-w - 1, 6.2, z], [w + 1, 6.2, z], 0.32, C.logDark, { seg: 10 }); log(K, [-w - 0.6, 7.6, z], [w + 0.6, 7.6, z], 0.22, C.log, { seg: 8 }); }
  for (const s of [-1, 1]) log(K, [s * (w - 0.6), 4.4, 0], [s * (w - 2.4), 6.1, 0], 0.18, C.log);
  thatchRoof(K, w + 0.5, 2.4, 7.8, 2.6, { round: 1.2, courses: 4 });
  for (const f of [0, Math.PI]) {
    K.push(0, 0, 0, f);
    board(S, 'SAFARI ZONE', 0, 6.9, 1.0, 6.4, 1.25, { px: 160 });
    medallion(S, 0, 9.3, 1.9, 1.0);
    K.pop();
  }
  // closed-looking inner passage: a shaded hall behind the gate
  K.mat(0x8a6444, 'planks'); K.box(0, -0.1, -3, w * 2, 0.3, 7, { b: 0 });
  for (const s of [-1, 1]) { K.mat(0x9a7050, 'boards'); K.box(s * (w + 0.6), 2.5, -3.5, 0.4, 6, 5); }
  K.mat(0x6a4a34, 'boards'); K.box(0, 3, -6.2, w * 2 + 1.6, 7, 0.4);
  // timber doors standing ajar on a sunlit way out
  K.mat(0x8a6a48, 'plain', CFX.lamp); K.box(0, 2.1, -5.98, 2.2, 4.2, 0.05, { b: 0 });
  K.mat(0x5a7a40, 'plain', CFX.lamp); K.box(0, 0.8, -5.95, 2.2, 1.6, 0.04, { b: 0 });
  K.mat(C.logDark, 'wood'); K.box(0, 4.4, -5.85, 6.4, 0.4, 0.3); for (const s of [-1, 1]) K.box(s * 3, 2.2, -5.85, 0.4, 4.6, 0.3);
  for (const s of [-1, 1]) {
    K.push(s * 2.8, 0, -5.8, s * 0.6);
    K.mat(C.logLight, 'boards'); K.box(-s * 1.1, 2.1, 0, 2.2, 4.1, 0.14, { ao: 0.3 });
    K.mat(C.logDark, 'wood'); for (const y of [0.8, 3.4]) K.box(-s * 1.1, y, 0.1, 2.2, 0.25, 0.08);
    K.beam([-s * 0.2, 0.9, 0.1], [-s * 2.0, 3.3, 0.1], 0.2, 0.08, { up: [0, 0, 1] });
    K.pop();
    glowLamp(K, s * 3.8, 5.6, -3, 1.6, 0xffb45a, 1.2);
    K.mat(C.rust, 'cloth'); K.box(s * 4.3, 3.0, -5.95, 1.2, 2.6, 0.04, { b: 0 }); K.mat(C.ochre, 'cloth'); K.box(s * 4.3, 3.0, -5.92, 0.5, 0.5, 0.04, { b: 0 });
  }
  K.mat(C.logDark, 'planks'); K.box(0, 5.8, -3.5, w * 2 + 1.6, 0.3, 6);
}

/** Welcoming arch where the entrance yard opens onto the plains. */
export function welcomeArch(S, w = 5.6) {
  const { K } = S;
  for (const s of [-1, 1]) {
    const x = s * w;
    K.mat(0xb89878, 'masonry'); K.lathe(x, -0.8, 0, [[1.0, 0, 0.7], [0.9, 1.6], [0.8, 2.0], [0.9, 2.1], [0.9, 2.25], [0, 2.25]], 8);
    post(K, x, 0, 6.6, 0.36, C.log, 1.3);
    post(K, x + s * 0.55, 0.1, 5.4, 0.2, C.logDark, 1.3);
    for (const y of [2.2, 4.6]) lashing(K, x, y, 0, 0.34, 4);
    // painted bands
    [C.rust, C.cream, C.olive].forEach((c, i) => { K.mat(c, 'plain'); K.cyl(x, 3.0 + i * 0.3, 0, 0.355, 0.35, 0.22, 10, { b: 0, top: false }); });
    log(K, [x, 4.2, 0], [x - s * 1.6, 5.9, 0], 0.14, C.logLight);
    tusk(K, s, x - s * 0.2, 6.3, 0.1, 3.4);
    K.mat(C.logDark, 'wood'); K.cyl(x, 7.0, -0.3, 0.05, 0.04, 2.6, 6);
    S.flag(x, 9.5, -0.3, 1.6, 0.9, s > 0 ? FLAGS : [C.rust, C.ochre, C.olive]);
    log(K, [x, 4.3, 0], [x - s * 0.9, 4.5, 0.5], 0.06, C.logDark);
    glowLamp(K, x - s * 0.9, 4.5, 0.5, 1.4, 0xffb45a, 0.3);
  }
  K.mat(C.logDark, 'wood'); K.tube(curve([[-w - 1.2, 6.3, 0], [0, 6.0, 0], [w + 1.2, 6.3, 0]], 10), 0.3, 10, { cap: true });
  K.mat(C.log, 'wood'); K.tube(curve([[-w - 0.6, 6.9, 0], [0, 7.3, 0], [w + 0.6, 6.9, 0]], 10), 0.18, 8, { cap: true });
  for (let i = -4; i <= 4; i++) log(K, [i * 1.1, 6.1, 0], [i * 1.1 + 0.3, 7.25 - Math.abs(i) * 0.07, 0], 0.07, C.logLight, { seg: 5 });
  // swinging sign
  for (const s of [-1, 1]) { K.mat(C.rope, 'rope'); K.rod([s * 2.2, 5.9, 0], [s * 2.2, 5.5, 0], 0.03, 0.03, 4); }
  board(S, 'SAFARI ZONE', 0, 5.05, 0, 5.2, 1.0, { both: true, px: 160 });
  for (const f of [0, Math.PI]) { K.push(0, 0, 0, f); medallion(S, 0, 7.6, 0.25, 0.95); K.pop(); }
}

/** Ranger's kiosk beside the entrance. */
export function kiosk(S) {
  const { K } = S;
  for (const [x, z] of [[-1.4, -1], [1.4, -1], [-1.4, 1], [1.4, 1]]) post(K, x, z, 2.7, 0.1);
  K.mat(C.logLight, 'boards'); K.box(0, 0.5, 1.0, 2.9, 1.1, 0.15, { ao: 0.2 }); K.box(0, 1.3, -1.0, 2.9, 2.7, 0.12, { ao: 0.2 });
  for (const s of [-1, 1]) K.box(s * 1.4, 0.5, 0, 0.12, 1.1, 2);
  K.mat(C.deck, 'wood'); K.box(0, 1.08, 1.05, 3.2, 0.1, 0.6);
  thatchRoof(K, 2.2, 1.8, 2.7, 1.6, { round: 0.8, courses: 3, thick: 0.22 });
  board(S, 'RANGER POST', 0, 2.45, 1.15, 2.2, 0.4, { px: 96 });
  // safari balls on the counter
  K.mat(C.logDark, 'wood'); K.box(-0.6, 1.16, 1.05, 1.0, 0.06, 0.4);
  for (let i = 0; i < 4; i++) pokeBall(K, -0.95 + i * 0.23, 1.29, 1.05, 0.1, { top: i % 2 ? 0x6a8a40 : 0x8a9a50, bottom: 0xe8dcc0 });
  fruitBasket(K, 0.8, 1.13, 1.05, 0.6);
  glowLamp(K, 0, 2.6, 0.3, 1, 0xffb45a, 0.2);
  K.push(2.0, 0, 0.3); barrel(K, 0.9); K.pop();
  K.push(-2.0, 0, -0.2, 0.4); crate(K, 0.8); K.pop();
}

// ---------------- jeep ----------------
function wheel(K, r = 0.48, w = 0.34) {
  K.push(0, 0, 0, 0, 0, HP);
  K.mat(0x2e2c30, 'plain'); K.lathe(0, -w / 2, 0, [[r * 0.6, 0], [r * 0.92, 0], [r, 0.07], [r, w - 0.07], [r * 0.92, w], [r * 0.6, w]], seg(16, 10));
  if (Q > 0.6) for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; K.rbox(Math.cos(a) * r, 0, Math.sin(a) * r, 0.05, w * 0.8, 0.1, 0, -a, 0, { b: 0 }); }
  K.mat(0xe8dcc0, 'plain', CFX.enamel); K.cyl(0, -w / 2 + 0.03, 0, r * 0.62, r * 0.62, w - 0.06, 12, { bottom: true, b: 0.02 });
  K.mat(0x6a6a70, 'plain', FX.gloss); K.cyl(0, -w / 2, 0, r * 0.22, r * 0.22, w, 8, { bottom: true });
  K.pop();
}

/** Open-top safari jeep, nose toward +Z. */
export function jeep(S) {
  const { K } = S, body = 0xc8a868, dark = 0x3a3a3c, trim = 0x5e6e3a;
  K.mat(dark); K.box(0, 0.62, 0, 1.5, 0.25, 4.0, { b: 0.03 });
  for (const x of [-0.95, 0.95]) for (const z of [-1.35, 1.35]) { K.push(x, 0.48, z); wheel(K); K.pop(); }
  // tub and bonnet
  K.mat(body, 'plain', CFX.enamel);
  K.box(0, 0.95, -0.75, 1.9, 0.5, 2.8, { b: 0.08 });
  for (const s of [-1, 1]) K.box(s * 0.9, 1.3, -0.75, 0.12, 0.4, 2.8, { b: 0.04 });
  K.box(0, 1.3, -2.1, 1.9, 0.4, 0.12, { b: 0.04 });
  K.box(0, 1.15, 1.35, 1.6, 0.7, 1.5, { b: 0.1 });
  K.box(0, 1.3, 0.62, 1.9, 0.5, 0.2, { b: 0.05 });
  // fenders
  for (const s of [-1, 1]) for (const z of [-1.35, 1.35]) { K.mat(trim, 'plain', CFX.enamel); K.box(s * 0.98, 1.08, z, 0.42, 0.1, 1.25, { b: 0.04 }); }
  // zebra stripes along the flanks
  K.mat(0x4a3424, 'plain');
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) {
    const z = -2.0 + i * 0.3 + (i % 2) * 0.05, x = s * 0.965, l = 0.3 + ((i * 7) % 3) * 0.12;
    K.face([[x, 1.48, z], [x, 1.48, z + 0.14], [x, 1.48 - l, z + 0.12 + (i % 2 ? 0.08 : -0.04)]], [s, 0, 0]);
  }
  for (const s of [-1, 1]) { K.push(s * 0.97, 0, -0.1, s * HP); S.disc(0, 1.05, 0.005, 0.2, EMBLEM); K.pop(); }
  // grille, lamps, bull bar
  K.mat(dark); K.box(0, 1.12, 2.11, 0.9, 0.45, 0.04, { b: 0 });
  K.mat(0xb8b8b0, 'plain', FX.gloss); for (let i = -3; i <= 3; i++) K.box(i * 0.12, 1.12, 2.14, 0.04, 0.42, 0.03, { b: 0 });
  for (const s of [-1, 1]) { K.mat(dark); disc(K, s * 0.62, 1.2, 2.08, 0.16, 0.06, 12); K.mat(0xfff0c0, 'plain', CFX.lamp); disc(K, s * 0.62, 1.2, 2.13, 0.12, 0.03, 12); K.mat(0xd84030, 'plain', CFX.lamp); K.box(s * 0.75, 1.3, -2.17, 0.18, 0.12, 0.04, { b: 0 }); }
  K.mat(dark, 'plain', FX.gloss);
  K.box(0, 0.72, 2.3, 2.0, 0.16, 0.18, { b: 0.03 }); K.box(0, 0.72, -2.3, 2.0, 0.16, 0.18, { b: 0.03 });
  K.tube([[-0.6, 0.75, 2.38], [-0.55, 1.35, 2.32], [0.55, 1.35, 2.32], [0.6, 0.75, 2.38]], 0.04, 6);
  // snorkel
  K.tube(curve([[0.85, 1.2, 1.0], [0.98, 1.6, 0.75], [1.0, 2.3, 0.6]], 5), 0.05, 6); K.box(1.0, 2.35, 0.65, 0.14, 0.14, 0.22);
  // windscreen
  K.push(0, 1.55, 0.62, 0, -0.2);
  K.mat(trim, 'plain', CFX.enamel); for (const s of [-1, 1]) K.box(s * 0.88, 0.35, 0, 0.07, 0.75, 0.07, { b: 0.01 }); K.box(0, 0.72, 0, 1.83, 0.07, 0.07, { b: 0.01 }); K.box(0, 0.35, 0, 0.05, 0.7, 0.05, { b: 0 });
  glass(K, [[-0.85, 0.02], [0.85, 0.02], [0.85, 0.7], [-0.85, 0.7]], 0.01);
  K.push(0, 0, 0, Math.PI); glass(K, [[-0.85, 0.02], [0.85, 0.02], [0.85, 0.7], [-0.85, 0.7]], 0.01); K.pop();
  K.pop();
  // seats
  for (const [z, y] of [[0.0, 1.2], [-1.2, 1.45]]) for (const s of [-1, 1]) {
    K.mat(0x8a4a2e, 'cloth'); K.box(s * 0.45, y + 0.1, z, 0.7, 0.18, 0.6, { b: 0.06 }); K.rbox(s * 0.45, y + 0.5, z - 0.3, 0.7, 0.7, 0.16, -0.15, 0, 0, { b: 0.06 });
    if (y > 1.3) { K.mat(dark); K.box(s * 0.45, 1.32, z, 0.6, 0.3, 0.5, { b: 0 }); }
  }
  K.mat(dark); K.push(-0.45, 1.65, 0.35, 0, -0.6); K.torus(0, 0, 0, 0.18, 0.025, 12, 4); K.pop();
  // roll cage and canvas canopy
  K.mat(dark, 'plain', FX.gloss);
  for (const z of [-0.55, -2.0]) K.tube([[-0.88, 1.45, z], [-0.85, 2.6, z], [0.85, 2.6, z], [0.88, 1.45, z]], 0.04, 6);
  for (const s of [-1, 1]) K.rod([s * 0.86, 2.25, 0.48], [s * 0.85, 2.6, -0.55], 0.035, 0.035, 5);
  K.mat(0xe8d8b0, 'cloth');
  K.grid(6, 6, (u, v) => { const x = (u - 0.5) * 2.1, z = 0.75 - v * 3.0; return [x, 2.68 + Math.sin(u * Math.PI) * 0.14 - Math.abs(Math.sin(v * Math.PI * 2)) * 0.04, z]; }, { two: true, su: 2, sv: 3 });
  K.mat(trim, 'cloth'); for (const s of [-1, 1]) K.box(s * 1.05, 2.6, -0.75, 0.03, 0.18, 3.0, { b: 0 });
  // spare wheel, jerrycans, luggage
  K.push(0.3, 1.35, -2.35, HP); wheel(K, 0.42, 0.28); K.pop();
  K.mat(0xc0482e, 'plain', CFX.enamel); K.box(-0.55, 1.2, -2.32, 0.4, 0.5, 0.22, { b: 0.04 });
  K.mat(0x7a5a3a, 'cloth'); K.box(0.3, 2.95, -1.3, 0.9, 0.3, 0.6, { b: 0.06 });
  K.mat(C.olive, 'cloth'); K.rod([-0.7, 2.95, -0.8], [-0.7, 2.95, -1.8], 0.16, 0.16, 8, { bottom: true });
  // whip antenna with pennant
  K.mat(dark); K.rod([0.9, 1.5, -2.1], [0.95, 3.8, -2.2], 0.015, 0.01, 4);
  S.flag(0.95, 3.8, -2.2, 0.6, 0.35, [C.rust], { pennant: true });
}

// ---------------- viewing platform ----------------
export function tower(S, h = 4.2) {
  const { K } = S, a = 1.8, f = 2.3;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    log(K, [sx * f, -1.5, sz * f], [sx * a, h, sz * a], 0.2, C.log, { seg: 8 });
    post(K, sx * a, sz * a, h + 2.7, 0.13, C.log, h - 0.1);
    lashing(K, sx * a, h + 2.2, sz * a, 0.12);
  }
  const at = (y) => f + ((a - f) * (y + 1.5)) / (h + 1.5);
  for (let i = 0; i < 4; i++) {
    K.push(0, 0, 0, i * HP);
    const y0 = 0.4, y1 = h - 0.4, r0 = at(y0), r1 = at(y1);
    log(K, [-r0, y0, r0], [r1, y1, r1], 0.08, C.logLight, { seg: 5 }); log(K, [r0, y0, r0], [-r1, y1, r1], 0.08, C.logLight, { seg: 5 });
    log(K, [-at(h / 2), h / 2, at(h / 2)], [at(h / 2), h / 2, at(h / 2)], 0.09, C.logDark, { seg: 5 });
    K.pop();
  }
  const d = 2.3;
  deck(K, -d, d, -d, d, h, { skirt: 0.25 });
  rail(K, [-d + 0.1, d - 0.1], [d - 0.1, d - 0.1], h); rail(K, [d - 0.1, -d + 0.1], [d - 0.1, d - 0.1], h); rail(K, [-d + 0.1, -d + 0.1], [-d + 0.1, d - 0.1], h);
  rail(K, [-d + 0.1, -d + 0.1], [0.6, -d + 0.1], h);
  // ladder
  for (const x of [0.9, 1.6]) log(K, [x, -0.3, -d - 1.3], [x, h + 0.9, -d + 0.2], 0.06, C.logDark, { seg: 5 });
  for (let i = 1; i < 12; i++) { const t = i / 12, y = -0.3 + (h + 1.2) * t, z = -d - 1.3 + 1.5 * t; if (y < h + 0.2) log(K, [0.9, y, z], [1.6, y, z], 0.04, C.logLight, { seg: 4 }); }
  for (let i = 0; i < 4; i++) { K.push(0, 0, 0, i * HP); log(K, [-a - 0.3, h + 2.6, a], [a + 0.3, h + 2.6, a], 0.1, C.logDark); K.pop(); }
  const R = thatchRoof(K, 3.0, 3.0, h + 2.55, 2.6, { round: 1.0, courses: 4 });
  K.mat(C.logDark, 'wood'); K.cyl(0, R.top, 0, 0.05, 0.04, 2.4, 6);
  S.flag(0, R.top + 2.35, 0, 1.6, 0.9, FLAGS);
  // telescope and bench
  K.push(-0.8, h, 1.5, 0.3);
  K.mat(0x3a3a3c, 'plain', FX.gloss); for (let i = 0; i < 3; i++) K.rod([0, 1.2, 0], [Math.cos(i * 2.1) * 0.4, 0, Math.sin(i * 2.1) * 0.4], 0.025, 0.025, 4);
  K.mat(0xd8a848, 'plain', FX.gloss); K.rod([0, 1.2, -0.4], [0, 1.35, 0.6], 0.07, 0.11, 8, { bottom: true });
  K.pop();
  K.push(0.6, h, -0.6); logBench(K, 1.6); K.pop();
  glowLamp(K, 0, h + 3.2, 0, 1.3, 0xffb45a, 0.6);
  board(S, 'LOOKOUT', 0, h - 0.75, d + 0.05, 2.0, 0.5, { px: 96 });
}

// ---------------- feeding trough ----------------
export function trough(S, water = false) {
  const { K } = S, L = 3.0;
  for (const x of [-1.2, 1.2]) for (const s of [-1, 1]) log(K, [x, -0.2, s * 0.55], [x, 1.05, -s * 0.45], 0.07, C.logDark, { seg: 6 });
  K.mat(C.logLight, 'planks');
  for (const s of [-1, 1]) K.rbox(0, 0.78, s * 0.36, L, 0.55, 0.07, s * 0.4, 0, 0, { grain: 0 });
  K.box(0, 0.55, 0, L, 0.07, 0.55, { grain: 0 });
  for (const s of [-1, 1]) { K.push(s * L / 2, 0, 0, HP); K.extrude([[-0.28, 0.52], [0.28, 0.52], [0.5, 1.04], [-0.5, 1.04]], -0.04, 0.04); K.pop(); }
  if (water) { K.mat(0x4aa8b0, 'plain', CFX.water); K.face([[-1.45, 0.93, -0.4], [1.45, 0.93, -0.4], [1.45, 0.93, 0.4], [-1.45, 0.93, 0.4]], [0, 1, 0]); }
  else {
    K.mat(0xe0bc60, 'thatch'); for (let i = 0; i < 6; i++) K.ball(-1.2 + i * 0.48, 0.98, K.rnd(-0.05, 0.05), 0.4, 0.2, 0.38, 8, 5, { wob: 0.2 });
    const cols = [0xe8503a, 0xf0a030, 0x7a5ab0, 0x8ab840];
    for (let i = 0; i < 9; i++) { K.mat(cols[i % 4], 'plain', FX.gloss); K.ball(K.rnd(-1.3, 1.3), 1.15, K.rnd(-0.2, 0.2), 0.11, 0.11, 0.11, 7, 5); }
  }
  // hay rack and a little shade roof
  for (const x of [-1.7, 1.7]) post(K, x, -0.75, 2.5, 0.09);
  log(K, [-1.9, 2.45, -0.75], [1.9, 2.45, -0.75], 0.08, C.logDark);
  thatchSlope(K, -2.0, 2.0, -1.1, 2.75, 0.7, 2.2, { fringe: false });
  for (const x of [-1.7, 1.7]) log(K, [x, 1.7, -0.75], [x, 2.1, 0.5], 0.05, C.log, { seg: 5 });
  if (water) { K.push(2.3, 0, -0.4); barrel(K, 1); K.pop(); }
  else { K.push(2.5, -0.05, -0.3, 0.5, 0, 0, 0.85); hayBale(K); K.pop(); }
  // feed sacks
  for (let i = 0; i < 2; i++) { K.mat(K.vary(0xd8c098, 0.06), 'cloth'); K.ball(-2.2 - i * 0.1, 0.3 + i * 0.02, 0.3 - i * 0.7, 0.32, 0.36, 0.28, 8, 6, { wob: 0.1 }); K.mat(C.rope, 'rope'); K.cyl(-2.2 - i * 0.1, 0.62, 0.3 - i * 0.7, 0.08, 0.12, 0.12, 6, { b: 0 }); }
  // salt lick
  K.mat(C.log, 'wood'); K.cyl(0.4, -0.1, 1.6, 0.25, 0.23, 0.5, 8); K.mat(0xf0d8d0, 'stone'); K.rbox(0.4, 0.55, 1.6, 0.32, 0.3, 0.32, 0, 0.4, 0, { b: 0.06 });
}

// ---------------- fences ----------------
/** Ranger fence along world points [[x,z],...] in a chunk at the origin. */
export function fence(K, pts, gy, o = {}) {
  const h = o.h ?? 1.35;
  let prev = null;
  pts.forEach(([x, z], i) => {
    const y = gy(x, z), end = i === 0 || i === pts.length - 1;
    K.mat(K.vary(C.log, 0.1), 'wood');
    K.cyl(x, y - 0.6, z, end ? 0.17 : 0.12, end ? 0.15 : 0.1, h + 0.75 + (end ? 0.25 : 0), 6, { b: 0, k0: 0.7 });
    K.mat(end ? C.ochre : C.cream, 'plain'); K.cyl(x, y + h - 0.12, z, (end ? 0.165 : 0.115), end ? 0.16 : 0.11, 0.14, 6, { b: 0, top: false });
    if (prev) {
      for (const k of [0.45, 0.85]) { K.mat(K.vary(C.logLight, 0.1), 'wood'); K.rod([prev[0], prev[1] + h * k, prev[2]], [x, y + h * k + K.rnd(-0.04, 0.04), z], 0.065, 0.06, 5, { b: 0, top: false }); }
      if (i % 3 === 1) { K.mat(C.log, 'wood'); K.rod([prev[0], prev[1] + h * 0.45, prev[2]], [x, y + h * 0.85, z], 0.04, 0.04, 4, { b: 0, top: false }); }
    }
    prev = [x, y, z];
  });
}

/** Tall palisade of sharpened logs. */
export function palisade(K, pts, gy) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(len / 0.42));
    for (let k = 0; k < n; k++) {
      const t = k / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, y = gy(x, z), h = 2.6 + K.rnd(-0.2, 0.3);
      K.mat(K.vary(C.log, 0.12), 'wood'); K.lathe(x, y - 0.8, z, [[0.22, 0, 0.6], [0.21, h + 0.8], [0, h + 1.25, 1.1]], 6);
    }
    const ya = gy(ax, az), yb = gy(bx, bz);
    for (const k of [0.8, 2.0]) log(K, [ax, ya + k, az], [bx, yb + k, bz], 0.26, C.logDark, { seg: 4 });
  }
}

// ---------------- windpump ----------------
export function windpump(S) {
  const { K } = S, h = 8, metal = 0x8a7a6a;
  K.mat(metal, 'plain', FX.gloss);
  const r = (y) => 1.5 - (1.2 * y) / h;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.rod([sx * 1.6, -0.6, sz * 1.6], [sx * 0.3, h, sz * 0.3], 0.07, 0.05, 5);
  for (let i = 0; i < 4; i++) {
    K.push(0, 0, 0, i * HP);
    for (let k = 0; k < 4; k++) { const y0 = k * 2, y1 = y0 + 2; K.rod([-r(y1), y1, r(y1)], [r(y1), y1, r(y1)], 0.035, 0.035, 4, { top: false }); K.rod([-r(y0), y0, r(y0)], [r(y1), y1, r(y1)], 0.025, 0.025, 3, { top: false }); K.rod([r(y0), y0, r(y0)], [-r(y1), y1, r(y1)], 0.025, 0.025, 3, { top: false }); }
    K.pop();
  }
  K.mat(C.deck, 'planks'); K.box(0, h - 1.2, 0, 1.6, 0.1, 1.6);
  K.mat(0x6a5a50, 'plain', FX.gloss); K.box(0, h + 0.2, 0, 0.4, 0.45, 0.8, { b: 0.08 });
  K.rod([0, h + 0.2, 0], [0, h + 0.3, -2.4], 0.04, 0.04, 4);
  K.mat(C.rust, 'plain', CFX.enamel); K.push(0, h + 0.35, -2.2, HP); K.extrude([[-0.7, -0.5], [0.6, -0.2], [0.6, 0.2], [-0.7, 0.6]], -0.03, 0.03); K.pop();
  K.mat(metal, 'plain', FX.gloss); K.rod([0, 0, 0], [0, h, 0], 0.04, 0.04, 4); K.cyl(0, -0.3, 0, 0.2, 0.15, 1.2, 8);
  K.tube([[0, 0.7, 0], [0, 0.7, 1.5], [0, 0.5, 4.5]], 0.07, 6);
  S.spin(0, h + 0.2, 0.55, [0, 0, 1], 1.8, (k) => {
    k.mat(0x6a5a50, 'plain', FX.gloss); disc(k, 0, 0, -0.1, 0.25, 0.25, 10);
    k.torus(0, 0, 0, 1.0, 0.03, 20, 4); k.torus(0, 0, 0, 1.9, 0.03, 24, 4);
    const n = 16;
    for (let i = 0; i < n; i++) {
      k.push(0, 0, 0, 0, 0, (i / n) * TAU);
      k.mat(i % 4 ? 0xd8d0c0 : C.rust, 'plain', CFX.enamel);
      k.rbox(0, 1.5, 0, 0.42, 1.5, 0.03, 0, 0.5, 0, { b: 0 });
      k.pop();
    }
  });
}

// ---------------- waterside ----------------
export function jetty(S, len = 7, y = 0.6) {
  const { K } = S;
  deck(K, -1.1, 1.1, 0, len, y, { skirt: 0.15, col: C.weathered });
  deck(K, -2, 2, len, len + 2.5, y, { skirt: 0.15, col: C.weathered });
  for (let z = 0.5; z <= len; z += 2.2) for (const s of [-1, 1]) post(K, s * 1.1, z, y + (z > len - 2.5 ? 0.9 : 0.3), 0.12, C.logDark, -4);
  for (const s of [-1, 1]) for (const z of [len + 0.1, len + 2.4]) { post(K, s * 1.95, z, y + 1.0, 0.13, C.logDark, -4); lashing(K, s * 1.95, y + 0.7, z, 0.12); }
  post(K, 1.95, len + 2.4, y + 2.4, 0.08, C.logDark, y);
  log(K, [1.95, y + 2.3, len + 2.4], [1.4, y + 2.4, len + 2.4], 0.05, C.logDark);
  glowLamp(K, 1.45, y + 2.4, len + 2.4, 1.2);
  K.push(-1.2, y, len + 1.6); crate(K, 0.6); K.pop();
  K.mat(C.rope, 'rope'); hring(K, 0.8, y + 0.05, len + 1.2, 0.3, 0.05, 12, 4); hring(K, 0.8, y + 0.12, len + 1.2, 0.24, 0.05, 12, 4);
}

export function rowboat(K, col = 0x3a8a84) {
  const hull = (u, v, inset = 0) => {
    const t = v * 2 - 1, w = 0.75 * Math.sqrt(Math.max(0, 1 - t * t * 0.98)) * (t > 0 ? 1 - t * 0.25 : 1), a = (u - 0.5) * Math.PI;
    return [Math.sin(a) * (w - inset), 0.55 - Math.cos(a) * 0.6 + Math.abs(t) ** 3 * 0.25 + inset, t * 1.9];
  };
  K.mat(col, 'planks'); K.grid(8, 10, (u, v) => hull(u, v), { two: true, su: 2, sv: 4 });
  K.mat(C.cream, 'wood'); for (const u of [0, 1]) K.tube(Array.from({ length: 11 }, (_, i) => hull(u, i / 10)), 0.05, 5);
  K.mat(C.logLight, 'wood'); for (const z of [-0.8, 0.1, 0.9]) K.box(0, 0.38, z, 1.25 - Math.abs(z) * 0.3, 0.05, 0.3, { b: 0.01 });
  for (const s of [-1, 1]) { K.rod([s * 0.3, 0.5, -0.2], [s * 1.3, 0.15, 1.0], 0.03, 0.03, 5); K.rbox(s * 1.4, 0.1, 1.12, 0.18, 0.03, 0.5, 0.25, s * 0.7, 0, { b: 0 }); }
}

// ---------------- Sunbaked Ridge ----------------
/** The warden's abandoned picnic beside the spot where his teeth fell. */
export function picnic(S) {
  const { K } = S;
  // blanket
  K.mat(0xd84a3a, 'gingham'); K.grid(4, 4, (u, v) => [(u - 0.5) * 2.6, 0.04 + Math.sin(u * 9 + v * 7) * 0.012, (v - 0.5) * 2.2], { flip: true, su: 2.6, sv: 2.2 });
  // hamper
  K.push(-0.7, 0.04, -0.5, 0.3);
  K.mat(0xc09050, 'thatch'); K.box(0, 0.22, 0, 0.8, 0.44, 0.5, { b: 0.04, ao: 0.2 });
  K.rbox(0, 0.62, -0.32, 0.8, 0.05, 0.5, -1.2, 0, 0, { b: 0.02 });
  K.mat(0x8a5a30, 'rope'); K.torus(0, 0.44, 0, 0.25, 0.025, 10, 4, Math.PI);
  K.mat(0xe0b070); K.rod([-0.2, 0.3, 0], [0.1, 0.75, 0.1], 0.06, 0.05, 6);
  K.pop();
  // plates, sandwiches, melon, flask
  for (const [x, z] of [[0.3, 0.3], [0.7, -0.4], [-0.3, 0.5]]) { K.mat(0xfaf6ee, 'plain', FX.gloss); K.cyl(x, 0.04, z, 0.16, 0.2, 0.03, 12, { b: 0 }); }
  K.push(0.3, 0.07, 0.3, 0.5, -HP); K.mat(0xf0d8a0); K.extrude([[-0.12, -0.1], [0.12, -0.1], [0, 0.12]], 0, 0.1, { b: 0.01 }); K.mat(0x7ab040); K.extrude([[-0.13, -0.11], [0.13, -0.11], [0, 0.13]], 0.04, 0.06, { b: 0 }); K.pop();
  K.mat(0x3a8a40, 'plain', FX.gloss); K.ball(0.7, 0.2, -0.4, 0.2, 0.16, 0.16, 10, 6);
  K.mat(0xe84a4a); K.push(-0.3, 0.08, 0.5); K.extrude([[-0.13, 0.12], [0.13, 0.12], [0, -0.02]], -0.03, 0.03, { b: 0 }); K.pop();
  K.mat(0x3a7a6a, 'plain', CFX.enamel); K.cyl(1.0, 0.04, 0.5, 0.08, 0.08, 0.35, 8); K.mat(0xc0c0c0, 'plain', FX.gloss); K.cyl(1.0, 0.39, 0.5, 0.07, 0.06, 0.08, 8);
  // parasol
  K.push(-1.5, 0, -1.3, 0, 0.12, -0.15);
  K.mat(C.logLight, 'wood'); K.cyl(0, -0.3, 0, 0.04, 0.035, 2.9, 6);
  const n = 10;
  for (let i = 0; i < n; i++) {
    K.mat(i % 2 ? C.cream : 0xd84a3a, 'cloth');
    K.grid(2, 3, (u, v) => { const a = ((i + u) / n) * TAU, r = 1.7 * v + 0.01; return [Math.cos(a) * r, 2.65 - v * v * 0.6 - v * 0.1, Math.sin(a) * r]; }, { two: true });
  }
  K.pop();
  K.push(1.9, 0, -0.6, -0.8); campChair(K, C.olive); K.pop();
  // the warden's forgotten hat
  K.push(0.9, 0.05, 0.0, 0, 0.1, 0.1);
  K.mat(0xd8c090, 'cloth'); K.lathe(0, 0, 0, [[0, 0.02], [0.3, 0], [0.3, 0.02], [0.17, 0.05], [0.16, 0.16], [0.1, 0.22], [0, 0.23]], 12);
  K.mat(0x6a4a2a); K.cyl(0, 0.05, 0, 0.175, 0.172, 0.05, 12, { b: 0, top: false });
  K.pop();
}

/** A sun-bleached ring of flat stones around the teeth. */
export function sunRing(K, r = 1.9) {
  const n = 14;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    K.mat(K.vary(i % 2 ? 0xe8c8a0 : 0xc87850, 0.08), 'stone');
    K.push(Math.cos(a) * r, 0, Math.sin(a) * r, -a);
    K.ball(0, 0.02, 0, 0.32, 0.1, 0.26, 7, 4, { wob: 0.15 });
    if (i % 2 === 0) K.ball(0.65, 0.0, 0, 0.3, 0.07, 0.12, 6, 3);
    K.pop();
  }
}

/** Bleached ribcage of some ancient giant, half sunk in the sand. */
export function fossil(K) {
  const bone = 0xeee0c4;
  K.mat(bone, 'stone');
  const sp = (t) => [0, 2.6 * Math.sin(Math.PI * (0.15 + t * 0.7)) + 0.6, (t - 0.5) * 9];
  K.tube(Array.from({ length: 12 }, (_, i) => sp(i / 11)), (t) => 0.28 - Math.abs(t - 0.4) * 0.3, 8, { cap: true });
  for (let i = 0; i < 12; i++) { const p = sp(i / 11); K.ball(p[0], p[1], p[2], 0.36, 0.32, 0.25, 7, 5); K.rod(p, [0, p[1] + 0.6, p[2] - 0.15], 0.1, 0.04, 5); }
  for (let i = 0; i < 7; i++) {
    const t = 0.2 + i * 0.09, p = sp(t), w = 1.6 + Math.sin((i / 6) * Math.PI) * 0.9;
    for (const s of [-1, 1]) {
      if (i === 4 && s > 0) continue;
      K.mat(K.vary(bone, 0.05), 'stone');
      K.tube(curve([p, [s * w * 0.7, p[1] + 0.1, p[2] - 0.1], [s * w, p[1] * 0.55, p[2] - 0.3], [s * w * 0.8, -0.4, p[2] - 0.5]], 8), (q) => 0.15 - q * 0.07, 6);
    }
  }
  // skull
  K.push(0.3, 0.7, 5.6, 0.3, 0.15);
  K.mat(bone, 'stone'); K.ball(0, 0.3, 0, 1.0, 0.85, 1.2, 10, 8, { wob: 0.06 }); K.ball(0, 0, 1.2, 0.7, 0.55, 1.0, 10, 6);
  K.rod([0, 0.4, 1.6], [0, 1.4, 2.0], 0.25, 0.03, 8);
  K.mat(0x3a2a24); for (const s of [-1, 1]) K.ball(s * 0.78, 0.45, 0.5, 0.25, 0.28, 0.3, 8, 6);
  K.mat(bone); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) K.rod([s * 0.55, -0.3, 0.8 + i * 0.28], [s * 0.55, -0.65, 0.8 + i * 0.28], 0.08, 0.02, 4);
  K.pop();
}

export function cairn(K, col = 0xc87850) {
  let y = 0;
  for (let i = 0; i < 5; i++) { const r = 0.5 - i * 0.08; K.mat(K.vary(col, 0.12), 'stone'); K.ball(K.rnd(-0.04, 0.04), y + r * 0.4, 0, r, r * 0.5, r * 0.9, 8, 5, { wob: 0.1 }); y += r * 0.8; }
}

// ---------------- small markers ----------------
export function trailPost(S, text, col = C.ochre) {
  const { K } = S;
  post(K, 0, 0, 2.6, 0.13, C.log);
  lashing(K, 0, 1.5, 0, 0.12);
  board(S, text, 0, 2.1, 0.16, 2.0, 0.5, { both: !/[←→]/.test(text), px: 96 });
  K.mat(col, 'plain'); K.cyl(0, 2.6, 0, 0.2, 0.02, 0.3, 6, { b: 0 });
  cairnSmall(K);
}
function cairnSmall(K) { for (let i = 0; i < 5; i++) { K.mat(K.vary(0xb89878, 0.1), 'stone'); K.ball(Math.cos(i * 1.26) * 0.25, 0.08, Math.sin(i * 1.26) * 0.25, 0.2, 0.15, 0.18, 6, 4); } }

export function torch(K) {
  post(K, 0, 0, 2.2, 0.07, C.logDark);
  K.mat(C.thatchDark, 'thatch'); K.lathe(0, 2.0, 0, [[0.08, 0], [0.16, 0.3], [0.14, 0.35]], 8);
  lashing(K, 0, 1.95, 0, 0.07, 2);
}

export function birdHide(S) {
  const { K } = S;
  K.mat(0x8a7050, 'boards'); K.box(0, 1.0, -1.2, 4, 2.6, 0.12, { ao: 0.3 });
  for (const s of [-1, 1]) K.box(s * 2, 1.0, 0, 0.12, 2.6, 2.5, { ao: 0.3 });
  K.box(0, 0.45, 1.2, 4, 1.5, 0.12, { ao: 0.3 }); K.box(0, 2.05, 1.2, 4, 0.5, 0.12);
  for (const x of [-2, -0.7, 0.7, 2]) post(K, x, 1.2, 2.3, 0.08, C.logDark);
  K.mat(0x2a2018); K.box(0, 1.5, -1.1, 3.8, 1.2, 0.05, { b: 0 });
  thatchSlope(K, -2.5, 2.5, -1.6, 2.9, 1.9, 2.35, { col: 0xb09a60, col2: 0x9a8a50 });
}

/** Researcher's tent. */
export function tent(S, col = C.khaki) {
  const { K } = S;
  K.mat(col, 'cloth');
  for (const s of [-1, 1]) K.grid(4, 4, (u, v) => [s * 1.6 * (1 - v), v * 2.2 - Math.sin(u * Math.PI) * 0.08 * (1 - v) - Math.sin(v * Math.PI) * 0.08, (u - 0.5) * 3.4], { two: true, su: 3, sv: 2 });
  K.mat(mul(col, 0.85), 'cloth'); K.face([[-1.6, 0, -1.7], [1.6, 0, -1.7], [0, 2.2, -1.7]], [0, 0, -1]); K.face([[-1.6, 0, -1.69], [1.6, 0, -1.69], [0, 2.2, -1.69]], [0, 0, 1], 0.5);
  K.mat(col, 'cloth'); for (const s of [-1, 1]) for (const f of [1, -1]) K.face([[s * 1.6, 0, 1.7], [s * 0.7, 0, 1.9], [0, 2.2, 1.7]], [0, 0.2, f], 0.95);
  for (const z of [-1.75, 1.75]) post(K, 0, z, 2.35, 0.04, C.logDark, 0);
  log(K, [0, 2.22, -1.9], [0, 2.22, 3.0], 0.04, C.logDark, { seg: 4 });
  post(K, 0, 3.0, 2.3, 0.04, C.logDark, 0);
  K.mat(C.olive, 'cloth'); K.grid(2, 2, (u, v) => [(u - 0.5) * 2.4 * v + (u - 0.5) * 0.1, 2.2 - v * 0.9, 1.75 + v * 1.3], { two: true });
  glowLamp(K, 0.3, 1.95, 2.2, 0.9, 0xffb45a, 0.1);
  K.push(2.2, 0, 0.8, 0.3); crate(K, 0.7); K.pop();
  K.push(2.2, 0.7, 0.8); K.mat(0x3a3a3c, 'plain', FX.gloss); for (const s of [-1, 1]) K.rod([s * 0.06, 0.05, -0.1], [s * 0.07, 0.05, 0.12], 0.04, 0.05, 6, { bottom: true }); K.pop();
}

/** Stone lantern shrine on Mirror Isle. */
export function isleShrine(S) {
  const { K } = S, st = 0xb0a490;
  K.mat(st, 'stone');
  K.lathe(0, -0.4, 0, [[1.1, 0, 0.7], [1.1, 0.6], [0.8, 0.7], [0.8, 0.9], [0.35, 1.1], [0.28, 2.0], [0.6, 2.2], [0.6, 2.35], [0, 2.35]], 8);
  for (let i = 0; i < 4; i++) { const a = i * HP + 0.785; K.box(Math.cos(a) * 0.38, 2.3, Math.sin(a) * 0.38, 0.12, 0.7, 0.12); }
  K.mat(0x80e0f0, 'plain', CFX.pulse); K.ball(0, 2.3, 0, 0.2, 0.26, 0.2, 8, 6);
  K.mat(0x8a9a80, 'stone'); K.lathe(0, 2.62, 0, [[0, 0.05, 0.6], [0.95, 0], [1.0, 0.1], [0.5, 0.35], [0.15, 0.7], [0.2, 0.8], [0, 1.05]], 8);
}
