import * as THREE from 'three';
import { rng } from '../../../../../core.js';
import { C, PX, conc, paint, steel, glow, plain, bx, strut, ring, boltPts, dangle, weeds, ivy, rubble, drum, spool, curve } from './kit.js';

// The ruined landing on the west shore, the notice board, and every painted sign of the plant.

const wood = (K, c = C.wood) => { K.mat(K.vary(c, 0.14), 'wood'); K.phase = 0; return K; };

function piling(K, x, z, top, wy, lean = 0) {
  wood(K, C.woodDark);
  K.rod([x, wy - 2.5, z], [x + lean, top, z + lean * 0.5], 0.2, 0.17, 8, { b: 0.03 });
  K.mat(0x4a6a48, 'plain'); K.cyl(x + lean * 0.4, wy - 0.3, z + lean * 0.2, 0.215, 0.21, 0.6, 8, { top: false });
}

/** Broken stretch of jetty running west from x. */
function jetty(K, x, z, y, len, w, wy) {
  const n = Math.floor(len / 0.45);
  for (let i = 0; i < n; i++) {
    const t = i / n; if (K.R() < t * 0.9) continue;
    const l = w * (K.R() < 0.3 ? K.rnd(0.4, 0.8) : 1);
    wood(K); K.rbox(x - i * 0.45, y - t * 0.5, z + K.rnd(-0.2, 0.2) * (w - l + 0.3), 0.4, 0.08, l, K.rnd(-0.08, 0.08) * (1 + t * 3), K.rnd(-0.1, 0.1), K.rnd(-0.05, 0.05) - t * 0.1, { b: 0 });
  }
  for (const s of [-1, 1]) {
    wood(K, C.woodDark); strut(K, [x, y - 0.15, z + s * (w / 2 - 0.2)], [x - len * (s > 0 ? 1 : 0.6), y - 0.7, z + s * (w / 2 - 0.2)], 0.16, 0.22);
    for (let d = 0.3; d <= len + 0.1; d += 2.6) piling(K, x - d, z + s * (w / 2), y + (K.R() < 0.5 ? 0.9 : 0.2) - (d / len) * 0.5, wy, K.rnd(-0.25, 0.25));
  }
}

export function buildLanding(P, [lx, lz]) {
  const { K, site } = P, wy = P.waterY, r = site.ramp;
  // timber slipway laid over the shore, flush with the ground
  const sx0 = r.x0 - 3.2;
  for (let x = sx0; x < r.x0 + 0.2; x += 0.42) {
    const edge = (x - sx0) / 3.2;
    for (let k = -1; k <= 1; k++) {
      if (K.R() < 0.45 - edge * 0.5) continue;
      const z = lz + k * 2.3, y = Math.max(site.y(x, z), wy + 0.02);
      const slope = (site.y(x + 0.3, z) - site.y(x - 0.3, z)) / 0.6;
      wood(K, 0x8c7058); K.rbox(x, y + 0.03, z + K.rnd(-0.05, 0.05), 0.38, 0.08, 2.2 - K.R() * 0.3, 0, K.rnd(-0.03, 0.03), Math.atan(slope), { b: 0 });
    }
  }
  // quay edges either side of the slipway
  for (const s of [-1, 1]) {
    const z = s < 0 ? r.z0 - 0.3 : r.z1 + 0.3;
    for (let x = r.x0 - 2.5; x < r.x0 + 6; x += 1.6) {
      if (K.R() < 0.15) continue;
      const y = Math.max(site.y(Math.max(x, r.x0), lz + s * 4.5), wy + 0.3) + 0.25;
      conc(K, K.vary(C.concrete, 0.1));
      K.rbox(x, y - 1.0, z, 1.55, 2.0, 0.8, K.rnd(-0.05, 0.05), K.rnd(-0.06, 0.06), K.rnd(-0.08, 0.08), { b: 0.06 });
      if (K.R() < 0.4) weeds(K, x, y, z, 0.9, 6);
    }
    // mooring bollards
    for (const x of [r.x0 - 1.2, r.x0 + 2.4]) {
      const y = Math.max(site.y(Math.max(x, r.x0), lz + s * 4.5), wy + 0.3) + 0.25;
      steel(K, C.iron, 0.8); K.lathe(x, y - 0.05, z, [[0.28, 0], [0.18, 0.12], [0.16, 0.45], [0.26, 0.52], [0.24, 0.62], [0, 0.66]], 10);
      if (x < r.x0) { K.mat(0xb8a078, 'rope'); ring(K, x, y + 0.3, z, 0.2, 0.05, 10, 4); K.tube(curve([[x, y + 0.3, z], [x - 1, y, z + s * 0.6], [x - 2.2, wy - 0.1, z + s * 1.2]], 6), 0.04, 4); }
    }
  }
  // remains of two jetties flanking the approach
  jetty(K, r.x0 - 3, r.z0 - 1.6, wy + 0.9, 7, 2.2, wy);
  jetty(K, r.x0 - 3, r.z1 + 1.8, wy + 0.8, 4.5, 2.0, wy);
  for (const [dx, dz, h] of [[-12, -7.5, 1.2], [-13.5, -5.6, 0.6], [-10, 7.6, 0.9], [-15, 8.5, 0.5], [-11, -10, 1.6]]) piling(K, r.x0 + dx, lz + dz, wy + h, wy, K.rnd(-0.4, 0.4));
  // drifting planks and a channel buoy
  for (let i = 0; i < 5; i++) { wood(K); K.rbox(r.x0 - K.rnd(6, 11), wy + 0.03, lz + (i % 2 ? 1 : -1) * K.rnd(6, 10), 0.35, 0.07, K.rnd(1.2, 2.2), 0, K.R() * 3, 0, { b: 0 }); }
  {
    const x = r.x0 - 8, z = r.z1 + 5.5;
    paint(K, C.red, 0.8); K.push(x, wy, z, 0, 0.15, 0.1);
    K.lathe(0, -0.3, 0, [[0.5, 0], [0.6, 0.4], [0.5, 0.7], [0.15, 1.0]], 10);
    K.mat(C.ochre, 'plain', PX.hazard); K.cyl(0, 0.6, 0, 0.16, 0.12, 0.9, 8, { b: 0 }); K.phase = 0;
    glow(K, 0xff6040, PX.flicker, 0.83); K.ball(0, 1.65, 0, 0.16, 0.16, 0.16, 8, 6); K.phase = 0;
    P.lamps.push({ p: K.world(0, 1.65, 0).toArray(), ph: 0.83, col: 0xff6040, size: 1.4 });
    K.pop();
  }
  // beacon marking the way in
  const bxp = r.x0 - 2.2, bzp = r.z0 - 0.3, by = Math.max(site.y(r.x0, lz - 4.5), wy + 0.3) + 0.2;
  steel(K, C.iron, 0.8); K.cyl(bxp, by, bzp, 0.12, 0.08, 3.4, 8, { b: 0 });
  K.mat(C.ochre, 'plain', PX.hazard); K.cyl(bxp, by + 0.6, bzp, 0.13, 0.12, 0.8, 8, { top: false });
  steel(K, C.iron); K.cyl(bxp, by + 3.3, bzp, 0.25, 0.25, 0.1, 8, { b: 0 }); K.lathe(bxp, by + 3.85, bzp, [[0.3, 0], [0, 0.25]], 8);
  const ph = 0.61; glow(K, 0xffc860, PX.flicker, ph); K.cyl(bxp, by + 3.4, bzp, 0.18, 0.18, 0.45, 8, { b: 0 }); K.phase = 0;
  P.lamps.push({ p: [bxp, by + 3.6, bzp], ph, col: 0xffc860, size: 2.2 });
  // a toppled crane jib on the north bank
  const cx = r.x0 + 1, cz = r.z0 - 4.5, cy = P.terrain(cx, cz);
  conc(K, C.concreteDark); K.box(cx, cy, cz, 1.6, 1.6, 1.6, { b: 0.06 });
  paint(K, C.ochre, 1);
  K.cyl(cx, cy + 0.8, cz, 0.3, 0.25, 3.5, 8, { b: 0 });
  strut(K, [cx + 1, cy + 4.2, cz], [cx - 5, cy + 5.2, cz - 0.8], 0.3, 0.4); strut(K, [cx, cy + 2.8, cz], [cx - 2.5, cy + 4.7, cz - 0.4], 0.15);
  steel(K, C.iron); bx(K, cx + 1.2, cy + 4.1, cz, 0.8, 0.8, 0.8);
  dangle(K, [cx - 4.8, cy + 5.1, cz - 0.8], 3, 0.1, 0.1, 0.03);
  // leftovers on the bank
  drum(K, r.x0 + 4, P.terrain(r.x0 + 4, r.z1 + 1.6), r.z1 + 1.6, C.red, true, 0.4);
  drum(K, r.x0 + 5, P.terrain(r.x0 + 5, r.z1 + 1.4), r.z1 + 1.4, C.blue);
  spool(K, r.x0 + 2.5, P.terrain(r.x0 + 2.5, r.z1 + 2.6) - 0.1, r.z1 + 2.6, 0.8, 0.5);
  rubble(K, r.x0 + 0.5, P.terrain(r.x0 + 0.5, r.z1 + 2.5), r.z1 + 2.5, 1.0, 6);
}

/** Notice board standing just behind its inspect point. */
export function buildNotice(P, [x, z, yaw = 0]) {
  const { K } = P, back = 0.5, bxw = x - Math.sin(yaw) * back, bzw = z - Math.cos(yaw) * back, y = P.floor(bxw, bzw);
  K.push(bxw, y, bzw, yaw);
  for (const s of [-1, 1]) { wood(K, C.woodDark); K.box(s * 1.05, 1.2, 0, 0.16, 3.0, 0.16, { b: 0.02 }); conc(K); K.box(s * 1.05, 0.1, 0, 0.4, 0.4, 0.4, { b: 0.04 }); }
  K.push(0, 1.65, 0, 0, 0, 0.035);
  wood(K, C.woodDark); K.box(0, 0, 0, 2.3, 1.5, 0.1, { b: 0.02 });
  wood(K); for (const s of [-1, 1]) { K.box(0, s * 0.75, 0.05, 2.45, 0.12, 0.14, { b: 0.02 }); K.box(s * 1.17, 0, 0.05, 0.12, 1.5, 0.14, { b: 0.02 }); }
  P.sign('notice', 0, 0, 0.06, 2.2, 1.38);
  K.pop();
  // little roof and header
  K.mat(0x6f8a86, 'plain', PX.sheet); K.phase = 0.8;
  K.rbox(0, 2.95, 0.25, 2.9, 0.06, 0.8, 0.4, 0, 0, { b: 0 }); K.rbox(0, 2.95, -0.3, 2.9, 0.06, 0.7, -0.4, 0, 0, { b: 0 }); K.phase = 0;
  K.mat(C.ochre, 'plain', PX.hazard); bx(K, 0, 2.6, 0.04, 2.2, 0.22, 0.06);
  // lamp
  steel(K, C.iron); strut(K, [0, 2.8, 0.4], [0, 2.8, 0.75], 0.04);
  plain(K, 0xffe0a0, PX.glow); K.ball(0, 2.72, 0.75, 0.09, 0.09, 0.09, 8, 6);
  P.glows.push({ p: K.world(0, 2.6, 0.75).toArray(), col: 0xffd890, size: 1.2, k: 0.35, steady: true });
  weeds(K, -1.1, 0, 0.3, 1, 7, true); weeds(K, 1.1, 0, 0.25, 1.1, 7); weeds(K, 0.3, 0, -0.2, 0.9, 6);
  K.push(0.9, 0, 0.1); ivy(K, 0.25, 0.2, 1.0, 0.5, 0.05, { s: 0.16, d: 30 }); K.pop();
  K.pop();
  P.A.rect(bxw, bzw, 1.2, 0.2, yaw);
}

// ---------------- painted signs ----------------
const FONT = '"Trebuchet MS", "DejaVu Sans", Arial, sans-serif';
function text(g, s, x, y, size, col, maxW = 1e9) {
  g.font = `900 ${size}px ${FONT}`; const w = g.measureText(s).width; if (w > maxW) g.font = `900 ${(size * maxW) / w}px ${FONT}`;
  g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y);
}
function bolt(g, x, y, h, col) { g.fillStyle = col; g.beginPath(); boltPts(h).forEach(([a, b], i) => (i ? g.lineTo(x + a, y - b) : g.moveTo(x + a, y - b))); g.fill(); }
function age(g, w, h, R, k = 1) {
  for (let i = 0; i < 40 * k; i++) { g.fillStyle = `rgba(${R() < 0.6 ? '110,50,20' : '30,30,30'},${0.08 + R() * 0.18})`; g.beginPath(); g.ellipse(R() * w, R() * h, 3 + R() * w * 0.06, 2 + R() * h * 0.08, R() * 3, 0, 7); g.fill(); }
  for (let i = 0; i < 14 * k; i++) { const x = R() * w, l = h * (0.2 + R() * 0.6), gr = g.createLinearGradient(0, 0, 0, l); gr.addColorStop(0, 'rgba(100,45,20,.45)'); gr.addColorStop(1, 'rgba(100,45,20,0)'); g.fillStyle = gr; g.fillRect(x, 0, 2 + R() * 6, l); }
}
function tri(g, x, y, s) {
  g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s * 1.1, y + s * 0.85); g.lineTo(x - s * 1.1, y + s * 0.85); g.closePath();
  g.fillStyle = '#f0c030'; g.fill(); g.lineJoin = 'round'; g.lineWidth = s * 0.16; g.strokeStyle = '#26242c'; g.stroke();
  bolt(g, x, y + s * 0.15, s * 1.15, '#26242c');
}
const plate = (label, bg, fg) => (g, w, h, R) => {
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = h * 0.05; g.strokeRect(h * 0.08, h * 0.08, w - h * 0.16, h - h * 0.16);
  text(g, label, w / 2, h / 2 + h * 0.04, h * 0.62, fg, w * 0.86); age(g, w, h, R);
};
const SIGNS = {
  name: [1024, 144, (g, w, h, R) => {
    g.fillStyle = '#3a3c48'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#c89a48'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16);
    bolt(g, 70, h / 2, 110, '#f0c040'); bolt(g, w - 70, h / 2, 110, '#f0c040');
    const s = 'POWER PLANT'; g.font = `900 104px ${FONT}`;
    const tw = g.measureText(s).width, k = Math.min(1, 760 / tw); let x = w / 2 - (tw * k) / 2;
    [...s].forEach((ch, i) => {
      g.font = `900 ${104 * k}px ${FONT}`; const cw = g.measureText(ch).width;
      g.save(); g.translate(x + cw / 2, h / 2 + 6);
      if (i === 3) { g.fillStyle = 'rgba(0,0,0,.35)'; } else { if (i === 8) { g.rotate(0.28); g.translate(4, 12); } g.fillStyle = '#ecdcb8'; }
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, 0, 0); g.restore(); x += cw;
    });
    age(g, w, h, R, 1.5);
  }],
  gate: [768, 140, (g, w, h, R) => {
    g.fillStyle = '#d8a830'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#26242c'; for (let i = -2; i < 40; i++) { g.beginPath(); g.moveTo(i * 30, 0); g.lineTo(i * 30 + 15, 0); g.lineTo(i * 30 + 30, 16); g.lineTo(i * 30 + 15, 16); g.fill(); g.beginPath(); g.moveTo(i * 30, h - 16); g.lineTo(i * 30 + 15, h - 16); g.lineTo(i * 30 + 30, h); g.lineTo(i * 30 + 15, h); g.fill(); }
    text(g, 'POWER PLANT', w / 2, h / 2 + 4, 84, '#26242c', w * 0.9); age(g, w, h, R, 1.5);
  }],
  warn: [192, 192, (g, w, h, R) => { g.fillStyle = '#e8e0cc'; g.fillRect(0, 0, w, h); tri(g, w / 2, h / 2 - 4, 78); age(g, w, h, R, 0.6); }],
  hv: [192, 192, (g, w, h, R) => {
    g.fillStyle = '#ece4d0'; g.fillRect(0, 0, w, h); g.fillStyle = '#b83a30'; g.fillRect(0, 0, w, 56);
    text(g, 'DANGER', w / 2, 30, 40, '#fff4e0', w - 20); bolt(g, w / 2, 98, 70, '#26242c'); text(g, 'HIGH VOLTAGE', w / 2, 162, 26, '#26242c', w - 16); age(g, w, h, R, 0.6);
  }],
  g1: [256, 116, plate('GEN 1', '#2e4a50', '#f0e4c8')],
  g2: [256, 116, plate('GEN 2', '#2e3a58', '#f0e4c8')],
  entry: [768, 112, plate('ENTRANCE', '#26242c', '#ffd040')],
  service: [320, 112, plate('SERVICE', '#d8a830', '#26242c')],
  notice: [640, 400, (g, w, h, R) => {
    g.fillStyle = '#a07a54'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(60,35,20,${R() * 0.25})`; g.fillRect(R() * w, R() * h, 3, 3); }
    const sheet = (x, y, sw, sh, a, col, fn) => {
      g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(-sw / 2 + 5, -sh / 2 + 6, sw, sh);
      g.fillStyle = col; g.fillRect(-sw / 2, -sh / 2, sw, sh); fn(sw, sh);
      g.fillStyle = '#c83a30'; g.beginPath(); g.arc(0, -sh / 2 + 12, 7, 0, 7); g.fill(); g.restore();
    };
    const lines = (sw, y0, n, col = 'rgba(50,50,60,.55)') => { g.fillStyle = col; for (let i = 0; i < n; i++) g.fillRect(-sw / 2 + 16, y0 + i * 16, (sw - 32) * (0.5 + R() * 0.5), 6); };
    sheet(190, 190, 320, 330, -0.03, '#efe6cc', (sw, sh) => {
      g.fillStyle = '#b83a30'; g.fillRect(-sw / 2, -sh / 2, sw, 70); text(g, 'CLOSED', 0, -sh / 2 + 38, 52, '#fff4e0', sw - 30);
      tri(g, 0, -10, 62); text(g, 'KEEP OUT', 0, 82, 44, '#26242c', sw - 30); lines(sw, 115, 2);
    });
    sheet(480, 120, 230, 170, 0.06, '#3c6a9a', (sw, sh) => {
      g.strokeStyle = 'rgba(230,240,255,.8)'; g.lineWidth = 3; g.strokeRect(-sw / 2 + 20, -sh / 2 + 30, sw - 40, sh - 50);
      g.strokeRect(-70, -40, 100, 30); g.beginPath(); g.arc(-20, 20, 22, 0, 7); g.stroke(); g.strokeRect(40, 0, 30, 40);
      bolt(g, -20, 20, 30, '#ffe060');
    });
    sheet(440, 300, 150, 140, -0.1, '#f4e2a0', (sw) => { text(g, '!', 0, -25, 60, '#b83a30'); lines(sw, 15, 3); });
    sheet(570, 290, 100, 120, 0.12, '#d8e8d0', (sw) => lines(sw, -30, 5));
    age(g, w, h, R, 1.2);
  }],
};

export { plate, text as signText, bolt as signBolt, age as ageSign, tri as signTri };

export function makeSigns(extra = {}, height = 1024) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = height;
  const g = c.getContext('2d'), uv = {}; let x = 0, y = 0, row = 0, i = 0;
  g.fillStyle = '#555'; g.fillRect(0, 0, 1024, height);
  for (const [k, [w, h, fn]] of Object.entries({ ...SIGNS, ...extra })) {
    if (x + w > 1024) { x = 0; y += row + 4; row = 0; }
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); fn(g, w, h, rng(31 + i++ * 7)); g.restore();
    uv[k] = [(x + 1) / 1024, 1 - (y + h - 1) / height, (x + w - 1) / 1024, 1 - (y + 1) / height];
    x += w + 4; row = Math.max(row, h);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return { tex: t, uv };
}
