import * as THREE from 'three';
import { rng } from '../../../../../core.js';
import { Atlas, FONT, cached } from '../../../../../hd/rooms/civic/kit.js';
import { grad, fill, circ, ell, rr, glow, text, ball2d, sparkle, heart, landscape, notice } from '../../../../../hd/rooms/civic/paint.js';
import { canvasTexture } from '../../../../../hd/town/tex.js';

// Painted signs, screens, posters and the view of Saffron from each floor.

const NAVY = '#1f3560', BLUE = '#35609c', STEEL = '#5a8cc4', GOLD = '#f0c058', PALE = '#eef4fb', RED = '#e8323a';
const sans = (weight = 800, o = {}) => ({ font: FONT.sans, weight, ...o });

/** The Silph mark: a ringed capsule crowned by three rising spires. */
export function mark(g, x, y, r, col = GOLD, bg = NAVY) {
  g.save(); g.translate(x, y); g.scale(r, r);
  circ(g, 0, 0, 1, col); circ(g, 0, 0, 0.9, bg);
  g.fillStyle = col;
  g.beginPath(); g.arc(0, 0.06, 0.74, 0.06, Math.PI - 0.06); g.closePath(); g.fill();
  g.fillStyle = bg; g.beginPath(); g.arc(0, 0.06, 0.52, 0.35, Math.PI - 0.35); g.arc(0, 0.06, 0.44, Math.PI - 0.35, 0.35, true); g.fill();
  g.fillStyle = col;
  for (const [cx, hw, top] of [[-0.42, 0.13, -0.36], [0, 0.17, -0.66], [0.42, 0.13, -0.36]]) {
    g.beginPath(); g.moveTo(cx - hw, -0.02); g.lineTo(cx - hw, top + 0.12); g.lineTo(cx, top - 0.06); g.lineTo(cx + hw, top + 0.12); g.lineTo(cx + hw, -0.02); g.fill();
  }
  circ(g, 0, 0.06, 0.27, bg); circ(g, 0, 0.06, 0.18, col);
  g.restore();
}

/** Team Rocket's R. */
export function rocketR(g, x, y, s, col = RED, edge = '#ffffff') {
  text(g, 'R', x, y + s * 0.04, s, col, { font: FONT.sans, weight: 900, stroke: edge, sw: 0.09, shadow: 'rgba(0,0,0,.5)' });
}

const lines = (g, x, y, w, n, gap, c, R, th = 4) => { g.fillStyle = c; for (let i = 0; i < n; i++) g.fillRect(x, y + i * gap, w * (0.45 + R() * 0.55), th); };
const screenBg = (g, w, h, a = '#0e2344', b = '#163c6e') => { fill(g, w, h, grad(g, 0, 0, w, h, [a, b])); g.fillStyle = 'rgba(120,190,255,.07)'; for (let x = 0; x < w; x += 16) g.fillRect(x, 0, 1, h); for (let y = 0; y < h; y += 16) g.fillRect(0, y, w, 1); };
const chart = (g, x, y, w, h, c, R, n = 12) => {
  g.strokeStyle = c; g.lineWidth = 3; g.beginPath(); let v = 0.3;
  for (let i = 0; i <= n; i++) { v = Math.min(0.95, Math.max(0.1, v + (R() - 0.4) * 0.3)); const px = x + (w * i) / n, py = y + h * (1 - v); i ? g.lineTo(px, py) : g.moveTo(px, py); }
  g.stroke(); g.lineTo(x + w, y + h); g.lineTo(x, y + h); g.globalAlpha = 0.2; g.fillStyle = c; g.fill(); g.globalAlpha = 1;
};
const bars = (g, x, y, w, h, n, cols, R) => { for (let i = 0; i < n; i++) { const v = 0.2 + R() * 0.8; g.fillStyle = cols[i % cols.length]; g.fillRect(x + (i * w) / n, y + h * (1 - v), (w / n) * 0.7, h * v); } };
const donut = (g, x, y, r, parts) => { let a = -1.57; for (const [f, c] of parts) { g.strokeStyle = c; g.lineWidth = r * 0.4; g.beginPath(); g.arc(x, y, r, a, a + f * 6.283); g.stroke(); a += f * 6.283; } };

const ART = {
  logo: [768, 192, (g, w, h) => {
    fill(g, w, h, grad(g, 0, 0, 0, h, ['#2a4a80', '#172a50']));
    g.strokeStyle = GOLD; g.lineWidth = 5; g.strokeRect(10, 10, w - 20, h - 20);
    mark(g, 110, h / 2, 66, GOLD, '#20396a');
    text(g, 'SILPH CO.', 450, 84, 104, grad(g, 0, 40, 0, 130, ['#fff0b8', '#f0c058', '#d89a30']), sans(900, { max: 540, spacing: 0.06, shadow: 'rgba(0,0,20,.6)' }));
    text(g, 'BUILDING TOMORROW, TODAY', 450, 152, 28, '#cfe0f6', sans(700, { spacing: 0.22, max: 520 }));
  }],
  emblem: [256, 256, (g, w, h) => { fill(g, w, h, NAVY); mark(g, w / 2, h / 2, 118); }],
  directory: [256, 320, (g, w, h) => {
    fill(g, w, h, grad(g, 0, 0, 0, h, ['#22396a', '#16264a']));
    g.strokeStyle = GOLD; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16);
    mark(g, 44, 48, 22); text(g, 'DIRECTORY', 152, 50, 32, GOLD, sans(900, { max: 160 }));
    ['LOBBY', 'SALES', 'DESIGN', 'TRAINING', 'PROTOTYPES', 'DATA', 'RESEARCH', 'MANAGEMENT', 'REST LOUNGE', 'SECURITY', 'PRESIDENT'].forEach((s, i) => {
      const y = 294 - i * 20.5, c = i === 10 ? GOLD : i >= 7 ? '#f0b0a0' : i >= 4 ? '#6ad8c8' : i ? '#9cc8ff' : '#ffffff';
      rr(g, 26, y - 8.5, 50, 17, 4, c); text(g, i + 1 + 'F', 51, y + 1, 15, NAVY, sans(900)); text(g, s, 90, y + 1, 16, '#f4f8ff', sans(800, { align: 'left', max: 140 }));
    });
  }],
  scrawl: [320, 128, (g, w, h) => {
    fill(g, w, h, '#f4efe2'); g.strokeStyle = '#c8bca0'; g.lineWidth = 4; g.strokeRect(2, 2, w - 4, h - 4);
    g.save(); g.translate(w / 2, h / 2); g.rotate(-0.06);
    text(g, 'UNDER NEW', 0, -24, 46, '#d8202a', { max: 290 }); text(g, 'MANAGEMENT', 0, 26, 46, '#d8202a', { max: 300 }); g.restore();
  }],
  thanks: [256, 96, (g, w, h) => { fill(g, w, h, '#fff3b0'); text(g, 'THANK YOU!', w / 2 - 14, h / 2 + 2, 40, '#2a5aa0', { max: 190 }); heart(g, w - 26, 24, 13, '#e8485a'); }],
  banner: [160, 320, (g, w, h) => {
    fill(g, w, h, grad(g, 0, 0, w, 0, ['#1a1a22', '#33333f', '#1c1c26']));
    g.fillStyle = RED; g.fillRect(10, 0, 8, h); g.fillRect(w - 18, 0, 8, h); g.fillRect(0, 14, w, 10);
    rocketR(g, w / 2, 130, 170);
    g.fillStyle = RED; for (let i = 0; i < 3; i++) { g.beginPath(); const y = 225 + i * 22; g.moveTo(40, y); g.lineTo(80, y + 14); g.lineTo(120, y); g.lineTo(120, y + 8); g.lineTo(80, y + 22); g.lineTo(40, y + 8); g.fill(); }
  }],
  rbanner: [512, 128, (g, w, h) => {
    fill(g, w, h, grad(g, 0, 0, 0, h, ['#2c2c38', '#17171e']));
    g.fillStyle = RED; g.fillRect(0, 6, w, 8); g.fillRect(0, h - 14, w, 8);
    rocketR(g, 64, h / 2, 100); rocketR(g, w - 64, h / 2, 100);
    text(g, 'TEAM ROCKET', w / 2, 52, 54, '#ffffff', { max: 290 }); text(g, 'PROPERTY', w / 2, 96, 28, '#ff5a5a', sans(900, { spacing: 0.3 }));
  }],
  rmark: [128, 128, (g, w, h) => { fill(g, w, h, '#24242e'); g.strokeStyle = RED; g.lineWidth = 8; g.strokeRect(6, 6, w - 12, h - 12); rocketR(g, w / 2, h / 2, 110); }],
  alert: [256, 144, (g, w, h) => {
    fill(g, w, h, '#3a080c');
    g.save(); g.beginPath(); g.rect(0, 0, w, 18); g.rect(0, h - 18, w, 18); g.clip(); g.fillStyle = '#ff4a3a'; for (let x = -h; x < w; x += 28) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 14, h); g.lineTo(x + 14 + h, 0); g.lineTo(x + h, 0); g.fill(); } g.restore();
    g.fillStyle = '#ffcc40'; g.beginPath(); g.moveTo(46, 44); g.lineTo(76, 98); g.lineTo(16, 98); g.fill(); text(g, '!', 46, 80, 40, '#3a080c');
    text(g, 'LOCKDOWN', 164, 62, 38, '#ff6a5a', sans(900, { max: 160 })); text(g, 'SECURITY ALERT', 164, 98, 18, '#ffb0a0', sans(800, { max: 160 }));
  }],
  hacked: [256, 144, (g, w, h) => { const R = rng(4); screenBg(g, w, h, '#200608', '#4a0c12'); lines(g, 10, 12, 70, 12, 10, 'rgba(255,90,80,.6)', R); lines(g, 190, 12, 56, 12, 10, 'rgba(255,90,80,.5)', R); rocketR(g, 134, 70, 110); }],
  welcome: [256, 144, (g, w, h) => { screenBg(g, w, h, '#1c4a8a', '#2f7ac0'); mark(g, 56, 72, 36, GOLD, '#22558f'); text(g, 'WELCOME', 170, 60, 36, '#fff', sans(900, { max: 140 })); text(g, 'ALL SYSTEMS GO', 170, 96, 17, '#ffe08a', sans(800, { max: 140 })); }],
  // desktop screens
  pc0: [128, 80, (g, w, h) => { const R = rng(1); screenBg(g, w, h); g.fillStyle = '#3a8ae0'; g.fillRect(0, 0, w, 10); chart(g, 8, 20, 70, 50, '#60f0c0', R, 8); lines(g, 88, 20, 32, 6, 9, '#9cc8ff', R); }],
  pc1: [128, 80, (g, w, h) => { const R = rng(2); fill(g, w, h, '#e8f0fa'); g.fillStyle = '#35609c'; g.fillRect(0, 0, w, 12); g.fillStyle = '#c8d8ee'; g.fillRect(0, 12, 26, h); lines(g, 34, 20, 84, 7, 8, '#7a8aa8', R); }],
  pc2: [128, 80, (g, w, h) => { const R = rng(3); screenBg(g, w, h, '#0a1a2a', '#10304a'); for (let i = 0; i < 9; i++) { g.fillStyle = ['#60e0a0', '#60c0ff', '#f0c060', '#e080c0'][i % 4]; g.fillRect(8 + (i % 3) * 8, 8 + i * 8, 20 + R() * 70, 4); } }],
  pc3: [128, 80, (g, w, h) => { const R = rng(5); screenBg(g, w, h); donut(g, 36, 42, 22, [[0.5, '#f0c058'], [0.3, '#58c8ff'], [0.2, '#ff7a8a']]); bars(g, 70, 16, 52, 52, 5, ['#58c8ff', '#f0c058'], R); }],
  cctv: [384, 192, (g, w, h) => {
    const R = rng(8); fill(g, w, h, '#10141c');
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
      const x = i * 96 + 4, y = j * 96 + 4; g.save(); g.beginPath(); g.rect(x, y, 88, 88); g.clip();
      g.fillStyle = grad(g, 0, y, 0, y + 88, ['#3a5a6a', '#7a9aa0']); g.fillRect(x, y, 88, 88);
      g.fillStyle = '#a8c0c0'; g.beginPath(); g.moveTo(x, y + 88); g.lineTo(x + 28, y + 44); g.lineTo(x + 60, y + 44); g.lineTo(x + 88, y + 88); g.fill();
      g.fillStyle = '#2a3a48'; g.fillRect(x + 36, y + 22, 16, 22);
      for (let k = 0; k < 2; k++) { const px = x + 20 + R() * 48, py = y + 56 + R() * 16; circ(g, px, py - 12, 5, '#202830'); rr(g, px - 6, py - 7, 12, 18, 4, '#202830'); }
      g.fillStyle = 'rgba(0,0,0,.15)'; for (let s = 0; s < 88; s += 4) g.fillRect(x, y + s, 88, 2);
      circ(g, x + 10, y + 10, 4, '#ff4040'); text(g, 'CAM ' + (i + j * 4 + 1), x + 44, y + 80, 12, '#e0fff0', sans(800)); g.restore();
    }
  }],
  bigchart: [384, 192, (g, w, h) => {
    const R = rng(11); screenBg(g, w, h);
    text(g, 'QUARTERLY CAPTURE RATE', 16, 22, 20, '#cfe6ff', sans(800, { align: 'left' }));
    bars(g, 20, 50, 200, 120, 8, ['#4aa8ff', '#6ad0ff'], R); chart(g, 20, 44, 200, 110, GOLD, R, 8);
    donut(g, 300, 90, 42, [[0.45, '#ff6a5a'], [0.3, '#4aa8ff'], [0.25, GOLD]]); lines(g, 250, 152, 110, 3, 11, '#9cc8ff', R);
  }],
  dna: [384, 192, (g, w, h) => {
    const R = rng(12); screenBg(g, w, h, '#082a34', '#0e4a5a');
    for (let i = 0; i < 26; i++) { const x = 20 + i * 9, s = Math.sin(i * 0.5) * 44; g.fillStyle = 'rgba(140,255,230,.4)'; g.fillRect(x, 96 - Math.abs(s), 3, Math.abs(s) * 2); circ(g, x, 96 + s, 6, '#60f0d0'); circ(g, x, 96 - s, 6, '#f0a0ff'); }
    for (let i = 0; i < 3; i++) { rr(g, 270, 18 + i * 56, 100, 46, 6, 'rgba(100,240,220,.15)'); chart(g, 276, 24 + i * 56, 88, 34, ['#60f0d0', '#ffd060', '#ff80a0'][i], R, 10); }
  }],
  servers: [384, 192, (g, w, h) => {
    const R = rng(13); screenBg(g, w, h, '#06182a', '#0c2a44');
    const N = Array.from({ length: 14 }, () => [20 + R() * 220, 20 + R() * 150]);
    g.strokeStyle = 'rgba(80,200,255,.5)'; g.lineWidth = 2; N.forEach((a, i) => { for (const k of [1, 4]) { const b = N[(i + k) % 14]; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); } });
    N.forEach((a, i) => circ(g, a[0], a[1], 6, i % 4 ? '#60e0ff' : '#60ff90'));
    for (let i = 0; i < 8; i++) { g.fillStyle = '#123a5a'; g.fillRect(270, 16 + i * 21, 100, 12); g.fillStyle = i === 5 ? '#ffb040' : '#50f0a0'; g.fillRect(270, 16 + i * 21, 30 + R() * 70, 12); }
  }],
  warpmap: [384, 192, (g, w, h) => {
    screenBg(g, w, h, '#140e3a', '#2a1a6a');
    for (let i = 1; i < 5; i++) { g.strokeStyle = 'rgba(160,140,255,.5)'; g.lineWidth = 3; g.beginPath(); g.arc(110, 96, i * 20, 0, 7); g.stroke(); }
    g.strokeStyle = '#80f0ff'; g.lineWidth = 4; g.beginPath(); for (let i = 0; i < 80; i++) { const a = i * 0.25, r = i; g.lineTo(110 + Math.cos(a) * r, 96 + Math.sin(a) * r); } g.stroke();
    text(g, 'WARP GRID', 300, 40, 28, '#e0d8ff', sans(900, { max: 140 })); const R = rng(3); bars(g, 240, 70, 120, 100, 6, ['#b090ff', '#80f0ff'], R);
  }],
  worldmap: [384, 192, (g, w, h) => {
    const R = rng(21); screenBg(g, w, h, '#10284e', '#1a3c70');
    const blob = (x, y, s) => { for (let i = 0; i < 16; i++) circ(g, x + (R() - 0.5) * s * 1.6, y + (R() - 0.5) * s, s * (0.2 + R() * 0.25), '#3f78b8'); };
    blob(90, 80, 70); blob(130, 140, 36); blob(230, 70, 80); blob(320, 130, 40); blob(210, 130, 34);
    const P = [[80, 80], [130, 140], [220, 70], [260, 90], [320, 130], [210, 130]];
    g.strokeStyle = GOLD; g.lineWidth = 2; for (const p of P) { g.beginPath(); g.moveTo(250, 80); g.quadraticCurveTo((250 + p[0]) / 2, 20, ...p); g.stroke(); }
    for (const p of P) { glow(g, p[0], p[1], 14, 'rgba(255,210,100,.9)'); circ(g, ...p, 4, '#fff'); }
  }],
  care: [256, 144, (g, w, h) => {
    screenBg(g, w, h, '#0c3a50', '#14607a'); heart(g, 50, 60, 30, '#ff7a9a');
    g.strokeStyle = '#70ffc0'; g.lineWidth = 4; g.beginPath(); g.moveTo(100, 60); for (let i = 0; i < 4; i++) { const x = 110 + i * 34; g.lineTo(x, 60); g.lineTo(x + 6, 30); g.lineTo(x + 12, 84); g.lineTo(x + 18, 60); } g.lineTo(250, 60); g.stroke();
    text(g, 'WATER 18°C', 128, 118, 24, '#d8f8ff', sans(800));
  }],
  white: [256, 144, (g, w, h) => {
    const R = rng(9); fill(g, w, h, '#f8fafc');
    g.lineWidth = 3; [['#2a60c0', 20, 20], ['#d83a3a', 100, 30], ['#2a9050', 60, 90]].forEach(([c, x, y]) => { g.strokeStyle = c; g.strokeRect(x, y, 56, 30); });
    g.strokeStyle = '#333'; g.beginPath(); g.moveTo(76, 36); g.lineTo(100, 44); g.moveTo(128, 60); g.lineTo(100, 90); g.stroke();
    lines(g, 175, 24, 64, 6, 12, '#4a5a80', R, 3);
    for (let i = 0; i < 5; i++) { g.fillStyle = ['#ffe066', '#ff9ab0', '#9ae0ff'][i % 3]; g.fillRect(150 + (i % 3) * 32, 98 + (i > 2 ? 22 : 0), 20, 18); }
  }],
  menu: [384, 128, (g, w, h) => {
    fill(g, w, h, '#26343a'); g.strokeStyle = '#c89a60'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8);
    text(g, 'SILPH CAFÉ', w / 2, 28, 30, '#ffd27a');
    [['SOUP', '200'], ['CURRY', '450'], ['SODA', '300'], ['MOOMOO', '500']].forEach(([a, b], i) => { const x = 24 + (i >> 1) * 180, y = 66 + (i % 2) * 32; text(g, a, x, y, 22, '#f4f0e4', sans(700, { align: 'left' })); text(g, b, x + 156, y, 22, '#9ae0c0', sans(700, { align: 'right' })); });
  }],
  vend: [96, 160, (g, w, h) => {
    fill(g, w, h, '#d8f0ff');
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const c = ['#ff5a5a', '#4aa0ff', '#ffc040', '#60c870', '#c080ff'][(i + j * 2) % 5]; rr(g, 8 + i * 21, 10 + j * 37, 15, 28, 4, c); g.fillStyle = '#fff'; g.fillRect(8 + i * 21, 20 + j * 37, 15, 7); }
  }],
  poster0: [128, 176, (g, w, h) => { fill(g, w, h, grad(g, 0, 0, 0, h, ['#ffcf5a', '#ff7a4a'])); glow(g, 64, 80, 70, 'rgba(255,255,255,.8)'); ball2d(g, 64, 82, 34, '#3a3a48'); text(g, 'ULTRA', 64, 26, 30, '#fff', { shadow: '#a04020' }); text(g, 'CATCH MORE', 64, 148, 20, '#fff', sans(900, { max: 110 })); }],
  poster1: [128, 176, (g, w, h) => { fill(g, w, h, grad(g, 0, 0, 0, h, ['#2a4a90', '#58a8e8'])); mark(g, 64, 70, 38); text(g, 'TEAMWORK', 64, 136, 22, '#fff', sans(900, { max: 112 })); text(g, 'builds the future', 64, 158, 14, '#cfe6ff', sans(600)); }],
  poster2: [128, 176, (g, w, h) => { fill(g, w, h, grad(g, 0, 0, 0, h, ['#1a6a70', '#5ac8b0'])); rr(g, 30, 50, 68, 40, 18, '#f4f4f4'); circ(g, 48, 72, 14, '#ff5a6a'); circ(g, 82, 72, 14, '#ff5a6a'); text(g, 'SCOPE', 64, 26, 28, '#fff'); text(g, 'SEE THE UNSEEN', 64, 140, 16, '#fff', sans(900, { max: 112 })); }],
  poster3: [128, 176, (g, w, h) => { fill(g, w, h, grad(g, 0, 0, 0, h, ['#3a1a6a', '#8a4ac8'])); glow(g, 64, 84, 64, 'rgba(255,180,255,.8)'); ball2d(g, 64, 86, 32, '#8a3ac8'); text(g, 'M', 64, 70, 20, '#fff'); sparkle(g, 24, 40, 10, '#fff'); sparkle(g, 104, 120, 8, '#fff'); text(g, 'COMING SOON', 64, 152, 18, '#ffe08a', sans(900, { max: 112 })); }],
  art0: [192, 128, landscape('green', 3)],
  art1: [192, 128, landscape('water', 5)],
  art2: [192, 128, landscape('moon', 2)],
  art3: [192, 128, (g, w, h) => { fill(g, w, h, '#f2ead8'); circ(g, 70, 64, 40, '#2f5a9c'); g.fillStyle = '#e8b04a'; g.fillRect(90, 30, 70, 70); circ(g, 125, 65, 20, '#d8584a'); g.fillStyle = '#23304a'; g.fillRect(20, 100, 150, 6); }],
  art4: [192, 128, (g, w, h) => { fill(g, w, h, '#1f3560'); for (let i = 0; i < 7; i++) { g.strokeStyle = i % 2 ? '#f0c058' : '#7ab0e8'; g.lineWidth = 6; g.beginPath(); for (let x = 0; x <= w; x += 8) g.lineTo(x, 20 + i * 15 + Math.sin(x * 0.05 + i) * 10); g.stroke(); } }],
  notice: [192, 128, notice(4)],
  portrait: [128, 160, (g, w, h) => { fill(g, w, h, grad(g, 0, 0, 0, h, ['#5a3a2a', '#2a1a18'])); ell(g, 64, 160, 54, 50, '#3a4a6a'); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(50, 112); g.lineTo(78, 112); g.lineTo(64, 150); g.fill(); g.fillStyle = '#c83a3a'; g.fillRect(61, 116, 6, 30); ell(g, 64, 72, 26, 32, '#f0c8a0'); ell(g, 64, 48, 28, 14, '#e8e8e8'); circ(g, 55, 72, 3, '#333'); circ(g, 73, 72, 3, '#333'); ell(g, 64, 88, 14, 5, '#eee'); }],
  clock: [96, 96, (g, w, h) => { fill(g, w, h, '#fff'); g.fillStyle = NAVY; for (let i = 0; i < 12; i++) { const a = i * 0.5236; circ(g, 48 + Math.cos(a) * 38, 48 + Math.sin(a) * 38, 3, NAVY); } g.strokeStyle = NAVY; g.lineWidth = 5; g.beginPath(); g.moveTo(48, 48); g.lineTo(48, 20); g.moveTo(48, 48); g.lineTo(68, 58); g.stroke(); }],
  keypad: [64, 96, (g, w, h) => { fill(g, w, h, '#1a2030'); for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) rr(g, 8 + i * 17, 10 + j * 20, 13, 14, 3, '#8aa0c0'); }],
  books: [256, 64, (g, w, h) => { const R = rng(17); fill(g, w, h, '#3a2a24'); let x = 0; while (x < w) { const bw = 8 + R() * 10, bh = 40 + R() * 22; g.fillStyle = ['#8a3a3a', '#2f5a8a', '#3a7a5a', '#c89a40', '#e8dcc0', '#5a4a7a'][(R() * 6) | 0]; g.fillRect(x, h - bh, bw - 1, bh); g.fillStyle = 'rgba(255,230,160,.6)'; g.fillRect(x + 1, h - bh + 8, bw - 3, 3); x += bw; } }],
  binders: [256, 64, (g, w, h) => { const R = rng(18); fill(g, w, h, '#5a6478'); for (let x = 0, i = 0; x < w; x += 16, i++) { if (R() < 0.08) continue; g.fillStyle = ['#35609c', '#e8ecf2', '#5a8cc4', '#e0b050', '#7a8698'][((i / 4) | 0) % 5]; g.fillRect(x, 6, 14, 58); g.fillStyle = '#fff'; g.fillRect(x + 3, 14, 8, 22); circ(g, x + 7, 50, 3, '#333'); } }],
  rack: [96, 192, (g, w, h) => { const R = rng(19); fill(g, w, h, '#141a26'); for (let y = 6; y < h - 8; y += 14) { g.fillStyle = '#2a3448'; g.fillRect(6, y, 84, 11); for (let i = 0; i < 6; i++) if (R() < 0.6) { g.fillStyle = ['#50ff9a', '#50c8ff', '#50c8ff', '#ffb040'][(R() * 4) | 0]; g.fillRect(10 + i * 8, y + 4, 5, 3); } g.fillStyle = '#0c1018'; g.fillRect(62, y + 3, 24, 5); } }],
  blueprint: [192, 128, (g, w, h) => { fill(g, w, h, '#2a5aa8'); g.strokeStyle = 'rgba(255,255,255,.15)'; g.lineWidth = 1; for (let i = 0; i < w; i += 12) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); } g.strokeStyle = '#e8f4ff'; g.lineWidth = 3; g.beginPath(); g.arc(70, 64, 42, 0, 7); g.moveTo(28, 64); g.lineTo(112, 64); g.stroke(); g.beginPath(); g.arc(70, 64, 12, 0, 7); g.stroke(); g.strokeRect(130, 30, 44, 60); g.strokeRect(140, 40, 24, 16); }],
  hazard: [128, 32, (g, w, h) => { fill(g, w, h, '#f0b830'); g.fillStyle = '#22252e'; for (let x = -32; x < w; x += 32) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 16, h); g.lineTo(x + 48, 0); g.lineTo(x + 32, 0); g.fill(); } }],
  deposit: [192, 128, (g, w, h) => { fill(g, w, h, '#6a7488'); for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) { rr(g, 4 + i * 31, 4 + j * 25, 28, 22, 2, (i + j) % 3 ? '#b8c0cc' : '#c8b080'); circ(g, 24 + i * 31, 15 + j * 25, 3, '#3a4050'); g.fillStyle = '#7a8090'; g.fillRect(8 + i * 31, 9 + j * 25, 10, 3); } }],
  exitmat: [256, 96, (g, w, h) => { fill(g, w, h, NAVY); g.strokeStyle = GOLD; g.lineWidth = 5; g.strokeRect(8, 8, w - 16, h - 16); text(g, 'SILPH CO.', w / 2, h / 2 + 2, 44, GOLD, sans(900, { max: 210, spacing: 0.08 })); }],
  chess: [64, 64, (g) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { g.fillStyle = (i + j) % 2 ? '#5a3a2a' : '#f0dcb8'; g.fillRect(i * 8, j * 8, 8, 8); } }],
};

let atlas;
export function getAtlas() {
  if (atlas) return atlas;
  atlas = new Atlas(4096, 2048);
  // tallest first packs tighter
  for (const [k, [w, h, fn]] of Object.entries(ART).sort((a, b) => b[1][1] - a[1][1])) atlas.add(w, h, fn, k);
  return atlas;
}
export const art = (k) => getAtlas().memo[k];

/** A wayfinding plate. */
export function plate(label, o = {}) {
  const { bg = NAVY, fg = '#ffffff', edge = GOLD, arrow = '' } = o;
  return getAtlas().add(320, 72, (g, w, h) => {
    fill(g, w, h, bg); g.fillStyle = edge; g.fillRect(0, h - 8, w, 8); g.fillRect(0, 0, 10, h);
    text(g, arrow ? `${label}  ${arrow}` : label, w / 2 + 4, h / 2 - 2, 40, fg, sans(800, { max: w - 40, spacing: 0.06 }));
  }, 'pl' + label + bg + arrow);
}
/** A large gilded floor number for the boardroom. */
export function grandNo(n, round = false) {
  return getAtlas().add(512, round ? 512 : 256, (g, w, h) => {
    const gold = grad(g, 0, h * 0.25, 0, h * 0.75, ['#fff4c8', '#ffd870', '#f0b040']);
    fill(g, w, h, grad(g, 0, 0, 0, h, ['#22386a', '#14203e']));
    g.strokeStyle = GOLD;
    if (round) {
      for (const [r, lw] of [[246, 14], [222, 4]]) { g.lineWidth = lw; g.beginPath(); g.arc(w / 2, h / 2, r, 0, 7); g.stroke(); }
      mark(g, w / 2, 104, 40, GOLD, '#1e3260');
      text(g, n, w / 2, 262, 230, gold, sans(900, { max: 380, shadow: 'rgba(0,0,20,.7)' }));
      text(g, 'SILPH CO.', w / 2, 400, 40, '#e8eefc', sans(800, { spacing: 0.18, max: 260 }));
    } else {
      g.lineWidth = 12; g.strokeRect(10, 10, w - 20, h - 20);
      text(g, n, w / 2, h / 2 + 10, 210, gold, sans(900, { max: w - 90, shadow: 'rgba(0,0,20,.7)' }));
    }
  }, 'grand' + n + round);
}
export function floorNo(n) {
  return getAtlas().add(128, 128, (g, w, h) => { fill(g, w, h, NAVY); g.strokeStyle = GOLD; g.lineWidth = 7; g.strokeRect(8, 8, w - 16, h - 16); text(g, n, w / 2, h / 2 + 4, 62, GOLD, sans(900, { max: 100 })); }, 'no' + n);
}
export function indicator(n, up, col = '#ffc860') {
  return getAtlas().add(128, 48, (g, w, h) => {
    fill(g, w, h, '#12161f'); g.fillStyle = col; g.beginPath();
    if (up) { g.moveTo(30, 10); g.lineTo(44, 36); g.lineTo(16, 36); } else { g.moveTo(30, 38); g.lineTo(44, 12); g.lineTo(16, 12); }
    g.fill(); text(g, n, 84, 26, 32, col, sans(800, { max: 70 }));
  }, 'ind' + n + up + col);
}

// ---------------------------------------------------------------- skyline
const SKIES = [
  { sky: ['#4a9ae8', '#8cc8f4', '#d8eef8'], hor: 0.86, haze: '#cfe4f2', far: '#a8c4dc', sun: [0.7, 0.18] },
  { sky: ['#3a86e0', '#86c0f2', '#e0f0f8'], hor: 0.6, haze: '#d4e6f2', far: '#a4bcd8', sun: [0.3, 0.16] },
  { sky: ['#3a62c0', '#8aa8e8', '#ffd8b0'], hor: 0.42, haze: '#f6dcc8', far: '#b0a8cc', sun: [0.62, 0.3] },
];
const FACADES = [['#f0dcae', '#c8a878'], ['#e8c890', '#b8946a'], ['#dfe6ee', '#a4b0c4'], ['#f4e6c8', '#c8b498'], ['#c8d8e8', '#8ea4c0'], ['#e8b890', '#b88868'], ['#d8d0e8', '#a098b8']];

function cloud(g, x, y, s, R, tint = '#ffffff', shade = 'rgba(190,205,235,.9)') {
  const P = Array.from({ length: 10 }, (_, i) => { const t = i / 9, k = Math.sin(t * Math.PI); return [x + (t - 0.5) * s * 3.4, y - k * s * 0.4 - R() * s * 0.15, s * (0.28 + k * 0.45 + R() * 0.12)]; });
  g.save(); g.beginPath(); g.rect(x - s * 3, y - s * 2, s * 6, s * 2.2); g.clip();
  for (const [px, py, r] of P) circ(g, px, py + s * 0.12, r, shade);
  for (const [px, py, r] of P) circ(g, px + r * 0.08, py - r * 0.06, r * 0.9, tint);
  g.restore();
}
function tower(g, x, base, w, h, R, o = {}) {
  const [lit, sh] = o.col || FACADES[(R() * FACADES.length) | 0], top = base - h, side = w * 0.28;
  g.fillStyle = lit; g.fillRect(x, top, w - side, h + 400);
  g.fillStyle = sh; g.fillRect(x + w - side, top, side, h + 400);
  if (o.depth) { // visible rooftop
    const d = o.depth, sk = d * 0.5;
    g.fillStyle = o.top || '#e8e0d0'; g.beginPath(); g.moveTo(x, top); g.lineTo(x + sk, top - d); g.lineTo(x + w + sk * 0.2, top - d); g.lineTo(x + w, top); g.fill();
    g.fillStyle = 'rgba(80,90,120,.25)'; g.fillRect(x + w * 0.3, top - d * 0.7, w * 0.25, d * 0.4);
    if (R() < 0.3) { g.fillStyle = '#6aa860'; g.fillRect(x + w * 0.15 + sk * 0.4, top - d * 0.8, w * 0.6, d * 0.6); }
  }
  const fl = o.fl || 12, glass = o.glass ?? R() < 0.4;
  if (glass) {
    g.fillStyle = grad(g, x, top, x + w, top + h, ['#7ab4e8', '#4a78b8']); g.fillRect(x + 3, top + 6, w - side - 6, h + 400);
    g.fillStyle = 'rgba(255,255,255,.22)'; for (let y = top + 6; y < base + 200; y += fl) g.fillRect(x + 3, y, w - side - 6, 1.5);
    g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.moveTo(x + 3, top + h * 0.5); g.lineTo(x + w - side - 3, top + h * 0.2); g.lineTo(x + w - side - 3, top + h * 0.32); g.lineTo(x + 3, top + h * 0.62); g.fill();
  } else {
    const cols = Math.max(2, Math.floor((w - side) / (fl * 0.9))), cw = (w - side - 6) / cols;
    for (let y = top + fl * 0.6; y < Math.min(base + 300, 700); y += fl) for (let i = 0; i < cols; i++) {
      g.fillStyle = R() < (o.lights || 0.08) ? '#ffe6a0' : 'rgba(70,100,150,.75)'; g.fillRect(x + 4 + i * cw, y, cw * 0.66, fl * 0.55);
    }
    g.fillStyle = 'rgba(50,70,120,.35)'; for (let y = top + fl * 0.6; y < Math.min(base + 300, 700); y += fl) g.fillRect(x + w - side + 2, y, side - 4, fl * 0.5);
  }
  if (!o.depth) {
    g.fillStyle = sh; g.fillRect(x - 2, top - 4, w + 4, 6);
    const k = R();
    if (k < 0.3) { g.fillStyle = lit; g.fillRect(x + w * 0.2, top - fl * 1.5, w * 0.5, fl * 1.5); }
    else if (k < 0.5) { g.fillStyle = '#8a90a0'; g.fillRect(x + w * 0.45, top - fl * 4, 3, fl * 4); circ(g, x + w * 0.45 + 1.5, top - fl * 4, 3, '#ff6050'); }
    else if (k < 0.62) { g.fillStyle = '#c8a050'; g.beginPath(); g.moveTo(x, top); g.lineTo(x + w / 2, top - w * 0.5); g.lineTo(x + w, top); g.fill(); }
  }
  if (o.fog) { g.globalAlpha = o.fog; g.fillStyle = o.fogc; g.fillRect(x - 3, top - w, w + 12 + (o.depth || 0), h + w + 400); g.globalAlpha = 1; }
}
function tree(g, x, y, r, R, gold) {
  const c = gold ? ['#c8902a', '#e8b830', '#ffdc60'] : ['#3f8a50', '#5aa850', '#8cc85a'];
  g.fillStyle = '#7a5a48'; g.fillRect(x - r * 0.1, y, r * 0.2, r * 1.4);
  for (let i = 0; i < 7; i++) circ(g, x + (R() - 0.5) * r * 1.3, y + (R() - 0.5) * r * 0.8, r * (0.45 + R() * 0.2), c[0]);
  for (let i = 0; i < 6; i++) circ(g, x + (R() - 0.4) * r * 1.1, y - r * 0.15 + (R() - 0.5) * r * 0.6, r * (0.35 + R() * 0.15), c[1]);
  for (let i = 0; i < 4; i++) circ(g, x + R() * r * 0.6, y - r * 0.4 + (R() - 0.5) * r * 0.3, r * 0.25, c[2]);
}

/** A horizontally tileable panorama. level 0 street, 1 mid-rise, 2 above the rooftops. */
export function skyline(level) {
  return cached('silph-sky' + level, () => {
    const W = 2048, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'), S = SKIES[level], R = rng(40 + level), hor = H * S.hor;
    const wrap = (fn) => { for (const o of [-W, 0, W]) { g.save(); g.translate(o, 0); fn(); g.restore(); } };
    const each = (n, fn) => { for (let i = 0; i < n; i++) { const seed = (R() * 1e9) | 0, x = ((i + R() * 0.8) / n) * W; wrap(() => fn(x, rng(seed), i)); } };
    g.fillStyle = grad(g, 0, 0, 0, hor, S.sky); g.fillRect(0, 0, W, H);
    glow(g, W * S.sun[0], H * S.sun[1], 260, level === 2 ? 'rgba(255,220,160,.9)' : 'rgba(255,250,225,.8)');
    circ(g, W * S.sun[0], H * S.sun[1], 26, '#fffbe8');
    each(9, (x, r) => cloud(g, x, H * (0.1 + r() * (S.hor - 0.22)), 26 + r() * 30, r, level === 2 ? '#fff4e8' : '#fff', level === 2 ? 'rgba(220,170,190,.9)' : undefined));
    // distant hills
    g.fillStyle = S.far; g.beginPath(); g.moveTo(0, H);
    for (let x = 0; x <= W; x += 16) { const t = (x / W) * 6.2832; g.lineTo(x, hor - 20 - 22 * Math.sin(t * 3 + 1) - 12 * Math.sin(t * 7) - 6 * Math.sin(t * 17)); }
    g.lineTo(W, H); g.fill();
    if (level === 0) {
      each(40, (x, r) => tower(g, x, hor + 20, 50 + r() * 50, 150 + r() * 220, r, { fog: 0.6, fogc: S.haze, fl: 10 }));
      each(22, (x, r) => tower(g, x, H, 90 + r() * 70, 220 + r() * 330, r, { fog: 0.28, fogc: S.haze, fl: 16 }));
      each(11, (x, r) => tower(g, x, H + 10, 150 + r() * 80, 260 + r() * 300, r, { fog: 0.08, fogc: S.haze, fl: 26 }));
      g.fillStyle = '#b8b4b0'; g.fillRect(0, H - 46, W, 46); g.fillStyle = '#7a8090'; g.fillRect(0, H - 26, W, 26);
      each(26, (x, r, i) => tree(g, x, H - 90 - r() * 30, 34 + r() * 18, r, i % 3 !== 0));
    } else if (level === 1) {
      g.fillStyle = grad(g, 0, hor, 0, H, [S.haze, '#a8b0b8']); g.fillRect(0, hor, W, H - hor);
      each(70, (x, r) => tower(g, x, hor + 30, 26 + r() * 30, 30 + r() * 110, r, { fog: 0.62, fogc: S.haze, fl: 7 }));
      each(40, (x, r) => tower(g, x, hor + 110, 50 + r() * 40, 60 + r() * 170, r, { fog: 0.38, fogc: S.haze, fl: 10 }));
      each(9, (x, r) => tower(g, x, H, 90 + r() * 50, 330 + r() * 160, r, { fog: 0.15, fogc: S.haze, fl: 16, glass: r() < 0.6 }));
      each(26, (x, r) => tower(g, x, H + 20, 80 + r() * 60, 70 + r() * 90, r, { fl: 14, depth: 22, top: '#efe6d4', glass: false }));
      each(30, (x, r, i) => tree(g, x, H - 10 - r() * 20, 16 + r() * 8, r, i % 2));
    } else {
      g.fillStyle = grad(g, 0, hor, 0, H, [S.haze, '#c8b8c0', '#9a94a8']); g.fillRect(0, hor, W, H - hor);
      // river and avenues
      g.strokeStyle = 'rgba(255,230,200,.7)'; g.lineWidth = 16; g.beginPath(); g.moveTo(-10, hor + 150); g.bezierCurveTo(500, hor + 40, 900, hor + 260, 1400, hor + 150); g.bezierCurveTo(1700, hor + 90, 1900, hor + 200, W + 10, hor + 150); g.stroke();
      g.strokeStyle = 'rgba(255,240,220,.35)'; g.lineWidth = 4; for (let i = -10; i < 30; i++) { g.beginPath(); g.moveTo(i * 90, hor); g.lineTo(i * 90 + (i - 10) * 40, H); g.stroke(); }
      const rows = [[110, 14, 18, 40, 0.7, 0], [80, 22, 60, 50, 0.55, 5], [60, 30, 110, 60, 0.4, 9], [44, 42, 170, 70, 0.25, 14], [32, 56, 250, 80, 0.12, 20], [24, 70, 330, 90, 0.05, 28]];
      for (const [n, w, dy, hh, fog, depth] of rows) each(n, (x, r) => { const tall = r() < 0.12 ? 2.6 : 1; tower(g, x, hor + dy + r() * 20, w * (0.8 + r() * 0.6), hh * (0.4 + r()) * tall, r, { fog, fogc: S.haze, fl: Math.max(5, w / 5), depth: depth && tall === 1 ? depth : 0, top: '#f0dcc8', lights: 0.25 }); });
      each(7, (x, r) => { g.globalAlpha = 0.75; cloud(g, x, hor + 60 + r() * 200, 30 + r() * 30, r, '#fff6ee', 'rgba(230,190,200,.8)'); });
    }
    const t = canvasTexture(c); t.wrapS = THREE.RepeatWrapping; return t;
  });
}
