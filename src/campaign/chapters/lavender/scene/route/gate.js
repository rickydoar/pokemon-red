import { FX, sag } from '../../../../../hd/town/kit.js';
import { PAL, lantern } from '../../../../../hd/town/parts.js';
import { flag, clothPanel } from '../../../../../hd/town/props.js';
import { CAMP } from '../../../../../hd/world/regions/pewter/camp.js';
import { lodge } from '../../../../../hd/world/civic/services.js';
import * as civic from '../../../../../hd/world/civic/common.js';
import { pier, log, pennants, cairn, board, WOOD, DARK, PALE, FLAGS } from './props.js';
import { GATE } from './plan.js';

// The trailhead gate from Cerulean and the Rock Tunnel lodge.

const HP = Math.PI / 2;

/** Log gateway on fieldstone piers. +Z faces into the canyon. */
export function trailGate(W, K, C) {
  const hw = 3.8, h = 5.2;
  for (const s of [-1, 1]) {
    const x = s * hw, y = C.gy(x, 0);
    pier(K, x, y - 0.6, 0, 1.3, 2.2, 1.3);
    // paired log uprights
    K.mat(WOOD, 'wood');
    for (const d of [-0.32, 0.32]) K.cyl(x, y + 1.7, d, 0.24, 0.21, h - y - 0.9, 10, { k0: 0.8 });
    K.mat(PAL.rope, 'rope'); for (const yy of [2.6, 4.2]) K.box(x, yy, 0, 0.56, 0.16, 1.2, { b: 0.05 });
    K.mat(DARK, 'wood');
    K.beam([x, h - 1.5, 0], [x - s * 1.4, h, 0], 0.24, 0.24);
    K.beam([x, h - 1.2, 0], [x + s * 1.1, h, 0], 0.2, 0.2);
    // lantern arm
    K.box(x - s * 0.55, 3.6, 0.3, 1.1, 0.14, 0.14);
    lantern(K, x - s * 0.95, 3.15, 0.3, 1.5); W.glow(K, x - s * 0.95, 3.15, 0.5, 1.4);
    // wing wall and fence out to the canyon side
    const len = 5.5;
    for (let i = 0; i < 3; i++) {
      const cx = x + s * (1.6 + i * 1.8), cy = C.gy(cx, 0);
      K.mat(0xb09a84, 'masonry'); K.box(cx, cy + 0.1, 0, 1.85, 1.6, 0.7, { b: 0.05, ao: 0.3 });
      K.mat(0xccb89c, 'stone'); K.box(cx, cy + 0.95, 0, 1.9, 0.16, 0.85, { b: 0.04 });
    }
    const ex = x + s * (len + 0.6), ey = C.gy(ex, 0);
    pier(K, ex, ey - 0.5, 0, 0.9, 2.0);
    K.mat(DARK, 'wood'); K.cyl(ex, ey + 1.6, 0, 0.09, 0.06, 4.2, 7);
    C.W.push(ex, ey + 5.4, 0, -HP - 0.64); flag(C.W, 1.6, 0.65, s < 0 ? FLAGS[0] : FLAGS[2], { pennant: true, amp: 0.4 }); C.W.pop();
    pennants(C, [x + s * 1.2, h + 0.1, 0], [ex, ey + 4.6, 0], 0.5, 0.55);
    // hanging trail banner
    C.W.push(x, h - 0.4, 0.75); clothPanel(C.W, 0.7, 1.6, s < 0 ? FLAGS[2] : FLAGS[0], { nu: 2, nv: 5, amp: 0.15, stripes: [s < 0 ? FLAGS[2] : FLAGS[0], s < 0 ? FLAGS[2] : FLAGS[0], FLAGS[3], s < 0 ? FLAGS[2] : FLAGS[0], FLAGS[1]] }); C.W.pop();
    C.rect(x, 0, 0.7, 0.7, 0, 7);
    C.rect(x + s * (len / 2 + 0.8), 0, len / 2 + 0.6, 0.45);
  }
  // crossbeams and a little shingled roof
  log(K, 0, h, 0, hw * 2 + 3.4, 0.3, 0, WOOD);
  log(K, 0, h + 0.75, 0, hw * 2 + 1.6, 0.2, 0, DARK);
  K.mat(DARK, 'wood'); for (let i = -3; i <= 3; i++) K.box(i * 1.2, h + 0.38, 0, 0.16, 0.6, 0.16);
  for (const d of [-1, 1]) K.mat(0x9a4a32, 'shingle').rbox(0, h + 1.35, d * 0.62, hw * 2 + 2.6, 0.14, 1.6, d * 0.55, 0, 0, { b: 0.03 });
  K.mat(DARK, 'wood'); for (const s of [-1, 0, 1]) K.box(s * hw, h + 1.2, 0, 0.2, 1.0, 0.2);
  log(K, 0, h + 1.8, 0, hw * 2 + 3.0, 0.16, 0, DARK);
  // mountain crest on the ridge
  K.mat(0x6a4630, 'wood'); K.extrude([[-1.3, h + 1.85], [-0.5, h + 2.7], [-0.2, h + 2.45], [0.3, h + 3.1], [1.3, h + 1.85]], -0.08, 0.08, { b: 0.02 });
  K.mat(0xf4ece0, 'plain'); K.extrude([[0.02, h + 2.75], [0.3, h + 3.12], [0.62, h + 2.72], [0.42, h + 2.8], [0.3, h + 2.68], [0.18, h + 2.8]], -0.1, 0.1, { b: 0 });

  // name boards, one for each direction
  K.mat(DARK, 'wood'); K.box(0, h - 0.95, 0, 3.8, 0.95, 0.14, { b: 0.04 });
  K.mat(PAL.iron, 'plain', FX.gloss); for (const s of [-1.4, 1.4]) K.rod([s, h - 0.5, 0], [s, h - 0.2, 0], 0.025, 0.025, 4);
  const st = { bg: '#6a4630', fg: '#ffe6b4', edge: '#d8a860', size: 0.64 };
  C.label('ROUTE 9', 0, h - 0.95, 0.078, 3.6, 0.8, st, 112);
  K.push(0, 0, 0, Math.PI); C.label('CERULEAN CITY', 0, h - 0.95, 0.078, 3.6, 0.8, st, 112); K.pop();
  K.mat(PAL.rope, 'rope'); K.tube(sag([-hw, h - 0.3, -0.4], [hw, h - 0.3, -0.4], 0.25, 10), 0.04, 4);

  // the road runs on, but travellers turn back at the gate
  C.rect(0, -3.2, 12, 0.5);
  for (const s of [-1, 1]) C.put(s * 5.4, 2.2, 0, (c) => { cairn(c.K, 1.1); c.circ(0, 0, 0.5); });
  C.put(-5.6, 5.5, 0.5, (c) => board(c, 'MIND THE CRAGS', { w: 2.0, h: 0.6, y: 1.4 }));
}

export function dressGate(W) {
  for (let a = -10; a <= 10; a += 3) W.ctx.take(...GATE.at(a, 0), 2.2);
  W.ctx.take(...GATE.at(-5.6, 5.5), 1.5);
  for (const [a, b, s] of [[-11, 6, 1.1], [11.5, 3, 1.2], [-9, -8, 1.0], [9, -10, 1.2], [-8, -16, 1.1], [8.5, -20, 1.3], [-9, -26, 1.2]]) W.add(b < -12 ? 'tree' : 'pine', ...GATE.at(a, b), s, { space: 2.5 });
}

/** The Mt. Moon lodge fits the 10x8 footprint; dress it for the canyon. */
export function canyonLodge(C, b) {
  const h = lodge(C, b), { K } = C, hw = b.w / 2, hd = b.d / 2;
  // hiking packs left by the door
  K.push(2.85, 0, hd + 0.55, -0.3); CAMP.pack(K, 0x3f8a8a); K.pop();
  K.push(-2.75, 0, hd + 0.5, 0.4, 0, 0, 0.85); CAMP.pack(K, 0xd8a040); K.pop();
  // walking sticks leaning on the porch post
  K.mat(PALE, 'wood'); for (let i = 0; i < 3; i++) K.rod([2.55 + i * 0.08, 0, hd + 1.9 - i * 0.1], [2.35, 1.5 + i * 0.1, hd + 1.55 - i * 0.08], 0.025, 0.02, 5);
  // coil of climbing rope on the wall
  K.mat(0xd8603a, 'rope'); for (let i = 0; i < 3; i++) K.torus(-1.75, 2.4, hd + 0.2 + i * 0.05, 0.24 - i * 0.02, 0.035, 12, 4);
  // a carved trail plaque under the right window
  civic.sign(C, 'ROCK TUNNEL', 3.4, 1.45, hd + 0.2, 1.9, 0.36, { bg: '#6a3c24', fg: '#ffe9c0', edge: '#e8b060', frame: 0x7a4a2e, tex: 'wood', r: 0.04, size: 0.7 });
  // fieldstone edging and shrubs along the front
  for (const s of [-1, 1]) {
    K.push(s * (hw + 0.2), 0, hd + 2.4); cairn(K, 0.8); K.pop(); C.circ(s * (hw + 0.2), hd + 2.4, 0.4);
    civic.planter(C, s * 3.6, -hd - 0.6, 2.2, 0.6, { col: 0xb49a82, cap: 0xccb89c, h: 0.4, flowers: [0xff9a3a, 0xffc93a, 0xe8603a] });
  }
  return h;
}
