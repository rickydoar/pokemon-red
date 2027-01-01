import { rng } from '../../../../../../core.js';
import { FONT } from '../../../../../../hd/rooms/civic/kit.js';
import { grad, fill, circ, ell, rr, glow, text, ball2d, sparkle, css } from '../../../../../../hd/rooms/civic/paint.js';
import { getAtlas, mark, rocketR } from '../../../scene/silph/art.js';

// Painted signs and screens of the added floors, kept in the shared Silph atlas.

const sans = (weight = 800, o = {}) => ({ font: FONT.sans, weight, ...o });
const POP = ['#ff5a5a', '#ffb030', '#40c8a0', '#4a90f0', '#b070f0', '#ff80b0'];
const grid = (g, w, h, s, c) => { g.fillStyle = c; for (let x = 0; x < w; x += s) g.fillRect(x, 0, 1.5, h); for (let y = 0; y < h; y += s) g.fillRect(0, y, w, 1.5); };
const ring = (g, x, y, r, c, lw = 3) => { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); };
const line = (g, pts, c, lw = 3) => { g.strokeStyle = c; g.lineWidth = lw; g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };

const ART = {
  sale: [512, 192, (g, w, h) => {
    fill(g, w, h, grad(g, 0, 0, w, h, ['#ff6a4a', '#ffb040']));
    g.fillStyle = 'rgba(255,255,255,.14)'; for (let i = 0; i < 14; i++) { const a = i * 0.45; g.beginPath(); g.moveTo(110, 96); g.arc(110, 96, 600, a, a + 0.2); g.fill(); }
    glow(g, 110, 96, 100, 'rgba(255,255,255,.9)'); ball2d(g, 110, 96, 62);
    text(g, 'GOTTA CATCH', 350, 70, 58, '#fff', { max: 290, shadow: '#b03a20' }); text(g, "'EM ALL!", 350, 132, 58, '#fff6c0', { max: 290, shadow: '#b03a20' });
  }],
  leaders: [384, 192, (g, w, h) => {
    fill(g, w, h, '#2a1e30'); text(g, 'TOP SELLERS', w / 2, 26, 30, '#ffc860', sans(900));
    ['MAYA', 'KEN', 'ROSA', 'DEV'].forEach((n, i) => { const y = 62 + i * 34; text(g, n, 20, y, 22, '#fff', sans(800, { align: 'left' })); rr(g, 110, y - 11, 250 - i * 50, 22, 6, POP[i]); });
  }],
  mood: [512, 192, (g, w, h) => {
    const R = rng(5); fill(g, w, h, '#c8a078');
    for (let i = 0; i < 12; i++) {
      const x = 50 + (i % 6) * 82 + R() * 10, y = 52 + ((i / 6) | 0) * 88 + R() * 8;
      g.save(); g.translate(x, y); g.rotate((R() - 0.5) * 0.3); g.fillStyle = '#fff'; g.fillRect(-34, -38, 68, 76);
      const k = i % 4;
      if (k === 0) ball2d(g, 0, -4, 22, POP[i % 6]);
      else if (k === 1) for (let j = 0; j < 4; j++) { g.fillStyle = POP[(i + j) % 6]; g.fillRect(-26, -30 + j * 15, 52, 13); }
      else if (k === 2) { g.fillStyle = POP[(i + 2) % 6]; g.fillRect(-28, -32, 56, 56); circ(g, 8, -12, 12, '#fff6c0'); g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.moveTo(-28, 24); g.lineTo(-6, -6); g.lineTo(14, 14); g.lineTo(28, 0); g.lineTo(28, 24); g.fill(); }
      else { ring(g, 0, -4, 22, '#555', 2); line(g, [[-22, -4], [22, -4]], '#555', 2); ring(g, 0, -4, 7, '#555', 2); line(g, [[-26, 26], [26, 26]], '#e04060', 2); }
      circ(g, 0, -34, 5, '#e03040'); g.restore();
    }
  }],
  sketch: [192, 128, (g, w, h) => {
    fill(g, w, h, '#fbf8f0'); ring(g, 64, 64, 40, '#3a4a6a'); line(g, [[24, 64], [104, 64]], '#3a4a6a'); circ(g, 64, 64, 12, '#fbf8f0'); ring(g, 64, 64, 12, '#3a4a6a');
    line(g, [[24, 114], [104, 114]], '#e04060', 2); line(g, [[12, 24], [12, 104]], '#e04060', 2);
    for (let i = 0; i < 3; i++) circ(g, 148, 30 + i * 34, 13, POP[i * 2]);
  }],
  wheel: [192, 192, (g) => {
    fill(g, 192, 192, '#fffaf0');
    for (let i = 0; i < 12; i++) { g.fillStyle = `hsl(${i * 30},80%,60%)`; g.beginPath(); g.moveTo(96, 96); g.arc(96, 96, 84, i * 0.5236, (i + 1) * 0.5236); g.fill(); }
    circ(g, 96, 96, 40, '#fffaf0'); ball2d(g, 96, 96, 24);
  }],
  backdrop: [384, 192, (g, w, h) => {
    fill(g, w, h, grad(g, 0, 0, 0, h, ['#7ad0ff', '#c8f0ff', '#fff0d0']));
    circ(g, 300, 50, 28, '#fff6a0'); ell(g, 100, 210, 200, 80, '#70c870'); ell(g, 320, 220, 180, 70, '#50b060');
    for (const [x, y] of [[80, 50], [190, 80]]) { ell(g, x, y, 36, 14, '#fff'); circ(g, x + 6, y - 10, 16, '#fff'); }
  }],
  score: [512, 192, (g, w, h) => score(g, w, h, 'STAFF', '0', 'ROCKET', '12', '#ff5040')],
  score2: [512, 192, (g, w, h) => score(g, w, h, 'STAFF', '1', 'ROCKET', '0', '#60ff90')],
  types: [384, 192, (g, w, h) => {
    fill(g, w, h, '#1e4a3a'); g.strokeStyle = '#c89a60'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
    const P = [[192, 44, '#ff7a40', 'FIRE'], [300, 146, '#60d070', 'GRASS'], [84, 146, '#60a8ff', 'WATER']];
    for (let i = 0; i < 3; i++) { const a = P[i], b = P[(i + 1) % 3]; line(g, [[a[0], a[1]], [b[0], b[1]]], '#f0f0e0', 4); }
    for (const [x, y, c, s] of P) { rr(g, x - 50, y - 18, 100, 36, 10, c); text(g, s, x, y + 1, 22, '#fff', sans(900)); }
  }],
  supply: [384, 128, (g, w, h) => {
    fill(g, w, h, '#f4faf4'); ball2d(g, 56, 64, 34);
    text(g, 'EQUIPMENT', 236, 66, 60, '#2f8a58', sans(900, { max: 260 }));
  }],
  proto: [384, 192, (g, w, h) => {
    fill(g, w, h, '#1a3a80'); grid(g, w, h, 16, 'rgba(255,255,255,.12)');
    const c = '#e8f4ff';
    g.strokeStyle = c; g.lineWidth = 4; g.beginPath(); g.arc(110, 86, 60, Math.PI, 0); g.closePath(); g.stroke();
    g.beginPath(); g.arc(110, 108, 60, 0, Math.PI); g.closePath(); g.stroke();
    ring(g, 110, 97, 16, '#ffc040', 4); line(g, [[40, 97], [180, 97]], 'rgba(255,200,60,.6)', 2);
    text(g, 'PROTO-X', 280, 44, 36, c, sans(900)); for (let i = 0; i < 5; i++) { g.fillStyle = i === 2 ? '#ffc040' : c; g.fillRect(210, 80 + i * 20, 130 - i * 17, 6); }
  }],
  core: [512, 192, (g, w, h) => {
    const R = rng(8); fill(g, w, h, grad(g, 0, 0, w, 0, ['#041a24', '#0a3040'])); grid(g, w, h, 16, 'rgba(80,255,200,.08)');
    for (let i = 0; i < 3; i++) ring(g, 256, 96, 30 + i * 22, ['#60ffc0', '#40c8ff', '#2a80c0'][i], 8 - i * 2);
    text(g, 'CORE', 256, 98, 22, '#c0ffe8', sans(900));
    for (let i = 0; i < 10; i++) for (const x of [20, 370]) { g.fillStyle = 'rgba(80,255,200,.2)'; g.fillRect(x, 16 + i * 17, 120, 10); g.fillStyle = R() < 0.15 ? '#ffb040' : '#50f0b0'; g.fillRect(x, 16 + i * 17, 20 + R() * 100, 10); }
  }],
  honour: [512, 160, (g, w, h) => honour(g, w, h, false)],
  honour2: [512, 160, (g, w, h) => honour(g, w, h, true)],
  nap: [384, 128, (g, w, h) => {
    fill(g, w, h, grad(g, 0, 0, w, h, ['#3a3a80', '#7a5ab0'])); circ(g, 64, 64, 36, '#fff0b0'); circ(g, 80, 54, 32, '#4a4290');
    text(g, 'NAP ROOM', 230, 66, 54, '#fff6e0', sans(900, { max: 250 })); sparkle(g, 120, 24, 8, '#fff'); sparkle(g, 360, 104, 8, '#fff');
  }],
  arcade: [128, 96, (g, w, h) => {
    fill(g, w, h, '#10082a'); for (let i = 0; i < 12; i++) { g.fillStyle = POP[(i / 4) | 0]; g.fillRect(14 + (i % 4) * 27, 12 + ((i / 4) | 0) * 16, 18, 10); }
    g.fillStyle = '#60ff90'; g.fillRect(54, 74, 20, 10); g.fillRect(62, 68, 4, 6); g.fillRect(63, 58, 2, 6);
  }],
  coffee: [384, 128, (g, w, h) => {
    fill(g, w, h, '#3a2a22'); g.strokeStyle = '#d8a868'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8);
    text(g, 'SKY CAFÉ', w / 2, 40, 44, '#ffd890'); text(g, 'LATTE · MOCHA · BERRY TEA', w / 2, 94, 24, '#f4ead8', sans(700, { max: 340 }));
  }],
  gate: [512, 128, (g, w, h) => {
    fill(g, w, h, '#1c2028'); g.fillStyle = '#f0b830'; g.fillRect(0, 0, w, 12); g.fillRect(0, h - 12, w, 12);
    text(g, 'SECURITY CHECKPOINT', w / 2, 66, 50, '#ffd060', sans(900, { max: 470 }));
  }],
  tower: [384, 192, (g, w, h) => {
    fill(g, w, h, '#0c1424'); grid(g, w, h, 16, 'rgba(255,180,60,.08)');
    for (let i = 0; i < 11; i++) { const ww = 120 - (i > 7 ? 30 : 0); g.fillStyle = i === 10 ? '#ff5040' : i === 9 ? '#ffd040' : '#3a6aa8'; g.fillRect(110 - ww / 2, 168 - i * 14, ww, 11); }
    text(g, 'TOWER STATUS', 280, 40, 26, '#ffd890', sans(900, { max: 170 }));
    for (let i = 0; i < 5; i++) { circ(g, 210, 76 + i * 22, 6, i % 2 ? '#ff5040' : '#60e090'); g.fillStyle = '#8aa0c0'; g.fillRect(226, 72 + i * 22, 120 - i * 12, 8); }
  }],
};

function score(g, w, h, a, x, b, y, c) {
  fill(g, w, h, '#141a22'); g.strokeStyle = '#f0c040'; g.lineWidth = 8; g.strokeRect(6, 6, w - 12, h - 12);
  text(g, a, 120, 46, 36, '#80c0ff', sans(900)); text(g, b, 392, 46, 36, '#ff8080', sans(900));
  text(g, x, 120, 124, 96, c, sans(900)); text(g, y, 392, 124, 96, '#ffc040', sans(900));
  text(g, 'VS', 256, 110, 44, '#ffffff', sans(900));
}
function honour(g, w, h, free) {
  fill(g, w, h, '#4a2c22'); text(g, 'EMPLOYEE OF THE MONTH', w / 2, 24, 26, '#f0c860', sans(900, { spacing: 0.1 }));
  for (let i = 0; i < 5; i++) {
    const x = 64 + i * 96, y = 98; rr(g, x - 38, y - 48, 76, 96, 4, '#e0b050'); g.fillStyle = free ? '#c8dcf0' : '#22222c'; g.fillRect(x - 31, y - 41, 62, 82);
    if (!free) { rocketR(g, x, y, 64); continue; }
    ell(g, x, y + 44, 30, 24, POP[i]); circ(g, x, y - 6, 17, '#f4c8a0');
    g.fillStyle = i === 2 ? '#e03a30' : ['#5a3a2a', '#2a2a30', '', '#c89040', '#8a8a90'][i]; g.beginPath(); g.arc(x, y - 10, 19, Math.PI, 0); g.fill();
    if (i === 2) g.fillRect(x - 22, y - 13, 44, 6);
  }
}

export const pic = (k) => { const [w, h, fn] = ART[k]; return getAtlas().add(w, h, fn, 'fl_' + k); };

/** The floor's number and name, in its own colours. */
export function title(F) {
  const bg = css(F.ink), ac = css(F.accent);
  return getAtlas().add(640, 160, (g, w, h) => {
    fill(g, w, h, bg); g.fillStyle = ac; g.fillRect(0, 0, 190, h); g.fillRect(0, h - 10, w, 10);
    text(g, F.no, 95, 84, 104, '#ffffff', sans(900, { max: 170, shadow: 'rgba(0,0,0,.35)' }));
    mark(g, 240, 76, 28, '#f0c058', bg);
    text(g, F.title.toUpperCase(), 455, 80, 52, '#ffffff', sans(900, { max: 330 }));
  }, 'fl_title' + F.no);
}
