import { rng } from '../../../../../core.js';
import { FONT } from '../../../../../hd/rooms/civic/kit.js';
import { circ, ell, glow, text, ball2d, heart, grad } from '../../../../../hd/rooms/civic/paint.js';

// Paintings, posters and textiles of the Pokémon Fan Club.

const TAU = Math.PI * 2;
const bg = (g, w, h, c) => { g.fillStyle = c; g.fillRect(-6, -6, w + 12, h + 12); };
const path = (g, d, fill, stroke, lw = 4) => { const p = new Path2D(d); if (fill) { g.fillStyle = fill; g.fill(p); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.lineJoin = g.lineCap = 'round'; g.stroke(p); } return p; };
const line = (g, pts, c, lw) => { g.strokeStyle = c; g.lineWidth = lw; g.lineCap = g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
const ring = (g, x, y, r, c, lw) => { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); };
const star = (g, x, y, r, c, n = 5, k = 0.45) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * TAU - Math.PI / 2, q = i % 2 ? r * k : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); };
const rays = (g, x, y, r, n, c) => { g.fillStyle = c; for (let i = 0; i < n; i++) { g.beginPath(); g.moveTo(x, y); g.arc(x, y, r, (i / n) * TAU, ((i + 0.5) / n) * TAU); g.fill(); } };
const vign = (g, w, h, a = 0.4, c = '50,20,20') => { const gr = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75); gr.addColorStop(0, `rgba(${c},0)`); gr.addColorStop(1, `rgba(${c},${a})`); g.fillStyle = gr; g.fillRect(0, 0, w, h); };
const dabs = (g, w, h, R, n, a = 0.05) => { for (let i = 0; i < n; i++) ell(g, R() * w, R() * h, 6 + R() * 16, 2 + R() * 4, R() < 0.5 ? `rgba(255,240,220,${a})` : `rgba(60,20,20,${a})`, R() * 3); };
const weave = (g, w, h) => { g.fillStyle = 'rgba(40,20,20,.07)'; for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1.5); };
const scribble = (g, x, y, w, rows, gap, c, R) => { g.fillStyle = c; for (let i = 0; i < rows; i++) g.fillRect(x, y + i * gap, w * (0.55 + R() * 0.45), Math.max(2, gap * 0.35)); };

/** One licking, S-curved tongue of flame from (x,y) heading along angle a. */
function tongue(g, x, y, a, len, wid, curl, c, ph) {
  g.save(); g.translate(x, y); g.rotate(a);
  const N = 14, L = [], Rr = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, cy = curl * t * t + Math.sin(t * 7 + ph) * wid * 0.35 * t;
    const hw = wid * 0.62 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.18 + t * 0.82)), 0.9) * (1 - t * 0.35);
    L.push([t * len, cy - hw]); Rr.push([t * len, cy + hw]);
  }
  g.fillStyle = c; g.beginPath(); g.moveTo(-wid * 0.4, 0);
  for (const p of L) g.lineTo(...p); for (const p of Rr.reverse()) g.lineTo(...p);
  g.closePath(); g.fill(); g.beginPath(); g.arc(0, 0, wid * 0.42, 0, TAU); g.fill(); g.restore();
}
function flames(g, list, R) {
  const L = [['#b8241c', 1.08, 1.3], ['#ee4e1c', 1.0, 1.05], ['#ff8e22', 0.82, 0.78], ['#ffcc40', 0.6, 0.52], ['#fff4b8', 0.36, 0.26]];
  const J = list.map(() => [(R() - 0.5) * 0.3, 0.85 + R() * 0.3, R() * 6]);
  for (const [c, kl, kw] of L) list.forEach(([x, y, a, len, wid, curl = 0], i) => tongue(g, x, y, a + J[i][0], len * kl * J[i][1], wid * kw, curl * kl, c, J[i][2]));
}

/** A rearing Rapidash in a 1000 x 750 box, facing left. */
function rapidash(g, R) {
  const ink = '#7a4630', coat = '#fcf2d8', shade = '#e8cca4', deep = '#d2ac88', hoof = '#5e5060';
  const limb = (pts, ws, c) => {
    const P = [];
    for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k <= 10; k++) { const u = k / 10; P.push([pts[i][0] + (pts[i + 1][0] - pts[i][0]) * u, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * u, ws[i] + (ws[i + 1] - ws[i]) * u]); }
    for (const [x, y, r] of P) circ(g, x, y, r + 3.5, ink);
    for (const [x, y, r] of P) circ(g, x, y, r - 0.5, c);
    const [a, b] = pts.slice(-2), w = ws[ws.length - 1];
    g.save(); g.translate(b[0], b[1]); g.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]));
    path(g, `M0 ${-w - 1} Q14 ${-w - 3} 24 ${-w - 7} L24 ${w + 7} Q14 ${w + 3} 0 ${w + 1}Z`, hoof, ink, 3); g.restore();
    return [b[0] + (a[0] - b[0]) * 0.12, b[1] + (a[1] - b[1]) * 0.12];
  };
  const tuft = (p, a, s = 1) => flames(g, [[p[0], p[1], a, 62 * s, 22 * s, -18], [p[0], p[1], a - 0.55, 46 * s, 16 * s, -12], [p[0], p[1], a + 0.5, 46 * s, 16 * s, 12]], R);

  // tail streaming back
  flames(g, [[650, 420, -0.55, 270, 62, 50], [655, 425, -0.25, 310, 66, 30], [660, 432, 0.05, 290, 60, -20], [660, 440, 0.35, 230, 50, -40], [650, 415, -0.9, 190, 46, 50], [720, 400, -0.5, 200, 40, -30], [740, 440, 0.15, 200, 40, 40]], R);
  // mane
  const mane = [[405, 170, -1.5, 110, 34, 40], [420, 175, -1.15, 160, 42, 40]];
  for (let i = 0; i < 10; i++) { const t = i / 9; mane.push([430 + t * 140, 185 + t * 195, -0.9 + t * 0.75, 170 + Math.sin(t * 3.1) * 80, 50, (i % 2 ? 35 : -25)]); }
  flames(g, mane, R);

  // far legs
  tuft(limb([[440, 400], [350, 395], [335, 490]], [30, 17, 12], deep), -0.2, 0.8);
  tuft(limb([[575, 500], [540, 590], [560, 672]], [40, 19, 13], deep), -0.5, 0.85);
  // near hind leg under the haunch
  const n2 = limb([[615, 490], [650, 590], [625, 680]], [44, 20, 14], coat);
  // body and neck as one silhouette
  const sil = 'M392 205 C380 260 378 320 392 370 C398 420 420 450 455 470 C500 500 545 530 590 540 C640 552 680 520 680 470 C680 425 640 405 600 395 C560 385 535 365 515 335 C490 295 470 240 452 190Z';
  path(g, sil, coat, ink, 5);
  g.save(); g.clip(new Path2D(sil));
  path(g, 'M370 250 C420 290 420 380 470 430 C530 490 600 520 700 480 L700 600 L360 600Z', shade);
  path(g, 'M390 240 C420 275 445 265 455 235 L400 215Z', deep);
  ell(g, 560, 400, 80, 14, 'rgba(255,255,255,.75)', 0.45); ell(g, 470, 290, 60, 10, 'rgba(255,255,255,.7)', 1.1);
  g.restore();
  path(g, 'M585 470 C575 510 600 540 628 556', null, 'rgba(150,100,70,.55)', 5);
  path(g, 'M640 430 C660 450 662 480 652 505', null, 'rgba(255,255,255,.7)', 8);
  tuft(n2, -0.4, 1);
  // near foreleg
  const n1 = limb([[450, 425], [375, 470], [410, 555]], [32, 18, 13], coat);
  ell(g, 455, 418, 40, 38, coat, 0.4);
  path(g, 'M470 385 C492 410 488 440 462 458', null, 'rgba(150,100,70,.55)', 5);
  tuft(n1, -0.1, 1);
  // head
  path(g, 'M432 185 Q445 150 458 132 Q462 165 455 198Z', shade, ink, 4);
  const head = 'M458 205 C452 172 412 166 388 186 C365 206 338 248 312 278 C296 296 304 320 326 320 C342 320 352 308 366 298 C392 282 428 282 446 258 C460 240 463 220 458 205Z';
  path(g, head, coat, ink, 5);
  g.save(); g.clip(new Path2D(head)); path(g, 'M290 312 C340 300 400 272 465 222 L470 340 L290 340Z', shade); ell(g, 372, 224, 38, 8, 'rgba(255,255,255,.85)', -0.85); g.restore();
  path(g, 'M412 186 Q408 150 418 126 Q436 150 440 182Z', coat, ink, 4); path(g, 'M419 178 Q417 158 420 144 Q430 160 432 178Z', '#eaa898');
  path(g, 'M374 202 L322 108 L397 190Z', '#fffaf0', ink, 4);
  for (let i = 1; i < 5; i++) { const t = i / 5.2; line(g, [[374 - 52 * t, 202 - 94 * t], [397 - 75 * (t + 0.08), 190 - 82 * (t + 0.08)]], '#c8a888', 3); }
  path(g, 'M380 234 C386 216 406 212 417 223 C410 240 392 244 380 234Z', '#fff', ink, 3.5);
  ell(g, 397, 229, 9, 10.5, '#d0282a'); ell(g, 396, 230, 4.5, 6, '#3a1018'); circ(g, 393, 225, 3.2, '#fff');
  path(g, 'M376 230 C387 211 407 209 423 221', null, '#3a1a18', 5);
  ell(g, 322, 295, 6, 4, ink, -0.6); path(g, 'M322 316 C334 310 342 304 350 298', null, ink, 3.5);
  // flames lapping over the crest
  const crest = [[428, 178, -1.0, 80, 24, 25], [408, 180, -2.4, 44, 15, 12]];
  for (let i = 0; i < 8; i++) { const t = i / 7; crest.push([445 + t * 125 + (t > 0.7 ? 20 : 0), 188 + t * 190, -0.35 + t * 0.5, 120 + (i % 2) * 30, 30, i % 2 ? 22 : -18]); }
  flames(g, crest, R);
}

export function portrait(g, w, h) {
  const R = rng(78);
  g.save(); g.scale(w / 1000, h / 750);
  bg(g, 1000, 750, grad(g, 0, 0, 0, 620, ['#3a2a6a', '#8a3a6a', '#e8704a', '#ffc860']));
  glow(g, 520, 420, 520, 'rgba(255,220,140,.75)');
  rays(g, 520, 430, 1100, 18, 'rgba(255,230,170,.10)');
  circ(g, 520, 470, 150, 'rgba(255,240,190,.55)');
  for (let i = 0; i < 16; i++) { const x = R() * 1000, y = 60 + R() * 330; ell(g, x, y, 80 + R() * 120, 10 + R() * 16, i % 2 ? 'rgba(255,190,150,.35)' : 'rgba(120,50,100,.3)'); }
  const hills = (y, amp, f, ph, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(-10, 760); for (let x = -10; x <= 1010; x += 20) g.lineTo(x, y + Math.sin(x * f + ph) * amp + Math.sin(x * f * 2.7 + ph) * amp * 0.3); g.lineTo(1010, 760); g.fill(); };
  hills(520, 30, 0.008, 1, '#b0607a'); hills(565, 22, 0.011, 3, '#7a5a6a'); hills(610, 16, 0.007, 5, '#6a7a48');
  g.fillStyle = grad(g, 0, 600, 0, 750, ['#8a9a48', '#3e5a30']); g.fillRect(0, 630, 1000, 130);
  hills(625, 10, 0.01, 2, '#8a9a48');
  for (let i = 0; i < 160; i++) { const x = R() * 1000, y = 630 + R() * 120; line(g, [[x, y], [x + 6, y - 10 - R() * 10]], R() < 0.5 ? 'rgba(220,220,120,.35)' : 'rgba(30,60,30,.35)', 3); }
  for (let i = 0; i < 40; i++) circ(g, R() * 1000, 650 + R() * 100, 4, ['#fff', '#ffd84a', '#ff8a8a'][i % 3]);
  ell(g, 560, 735, 160, 18, 'rgba(30,30,20,.4)');
  glow(g, 600, 330, 330, 'rgba(255,150,50,.6)');
  for (let i = 0; i < 50; i++) circ(g, 450 + R() * 520, 80 + R() * 450, 1.5 + R() * 3.5, R() < 0.5 ? '#ffe080' : '#ff9a40');
  g.save(); g.translate(-75, 10); g.scale(1.04, 1.04); rapidash(g, R); g.restore();
  dabs(g, 1000, 750, R, 260, 0.05);
  vign(g, 1000, 750, 0.55);
  g.restore();
}

// ---------------------------------------------------------------- chibi faces
const INK = '#3a2a36';
function eyes(g, x, y, dx, r, c = INK) { for (const s of [-1, 1]) { ell(g, x + s * dx, y, r * 0.8, r, c); circ(g, x + s * dx - r * 0.25, y - r * 0.35, r * 0.35, '#fff'); } }
function blob(g, x, y, rx, ry, c, a = 0) { g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, TAU); g.fillStyle = c; g.fill(); g.strokeStyle = INK; g.lineWidth = Math.max(2, rx * 0.07); g.stroke(); }
function poly(g, pts, c, lw) { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = lw; g.stroke(); g.fillStyle = c; g.fill(); }
function smile(g, x, y, r) { g.strokeStyle = INK; g.lineWidth = r * 0.35; g.lineCap = 'round'; g.beginPath(); g.arc(x - r, y, r, 0.1, 3.0); g.stroke(); g.beginPath(); g.arc(x + r, y, r, 0.1, 3.0); g.stroke(); }

export const FACES = 8;
export function face(g, kind, x, y, r) {
  const lw = r * 0.1;
  switch (kind % FACES) {
    case 0: // Pikachu
      for (const s of [-1, 1]) { poly(g, [[x + s * r * 0.3, y - r * 0.6], [x + s * r * 1.0, y - r * 1.45], [x + s * r * 0.75, y - r * 0.35]], '#f8cc30', lw); poly(g, [[x + s * r * 0.78, y - r * 1.18], [x + s * r * 1.0, y - r * 1.45], [x + s * r * 0.92, y - r * 1.1]], INK, lw); }
      blob(g, x, y, r, r * 0.85, '#f8cc30'); for (const s of [-1, 1]) circ(g, x + s * r * 0.62, y + r * 0.25, r * 0.18, '#e8483a'); eyes(g, x, y - r * 0.1, r * 0.36, r * 0.14); smile(g, x, y + r * 0.25, r * 0.1); break;
    case 1: // Clefairy
      for (const s of [-1, 1]) { poly(g, [[x + s * r * 0.3, y - r * 0.7], [x + s * r * 0.95, y - r * 1.15], [x + s * r * 0.85, y - r * 0.3]], '#f8b0c0', lw); poly(g, [[x + s * r * 0.75, y - r * 1.0], [x + s * r * 0.95, y - r * 1.15], [x + s * r * 0.92, y - r * 0.9]], '#7a4a3a', lw); }
      blob(g, x, y, r, r * 0.92, '#f8b0c0'); blob(g, x + r * 0.05, y - r * 0.85, r * 0.28, r * 0.22, '#f8b0c0'); eyes(g, x, y, r * 0.35, r * 0.12);
      for (const s of [-1, 1]) ell(g, x + s * r * 0.62, y + r * 0.25, r * 0.15, r * 0.09, '#f07a90'); smile(g, x, y + r * 0.3, r * 0.1); break;
    case 2: // Seel
      poly(g, [[x - r * 0.15, y - r * 0.75], [x, y - r * 1.3], [x + r * 0.15, y - r * 0.75]], '#fff', lw);
      blob(g, x, y, r * 1.02, r * 0.88, '#f4f6fa'); eyes(g, x, y - r * 0.15, r * 0.38, r * 0.13);
      ell(g, x, y + r * 0.42, r * 0.16, r * 0.2, '#f07a8a'); for (const s of [-1, 1]) { blob(g, x + s * r * 0.18, y + r * 0.2, r * 0.22, r * 0.17, '#fff'); poly(g, [[x + s * r * 0.2, y + r * 0.33], [x + s * r * 0.32, y + r * 0.33], [x + s * r * 0.26, y + r * 0.52]], '#fff', lw * 0.6); }
      ell(g, x, y + r * 0.08, r * 0.09, r * 0.06, INK); break;
    case 3: // Jigglypuff
      for (const s of [-1, 1]) poly(g, [[x + s * r * 0.35, y - r * 0.8], [x + s * r * 0.9, y - r * 1.15], [x + s * r * 0.9, y - r * 0.4]], '#f8b8d0', lw);
      blob(g, x, y, r, r * 0.95, '#f8b8d0'); blob(g, x, y - r * 0.72, r * 0.3, r * 0.24, '#f8b8d0');
      for (const s of [-1, 1]) { circ(g, x + s * r * 0.38, y, r * 0.27, '#fff'); ring(g, x + s * r * 0.38, y, r * 0.27, INK, lw * 0.5); }
      eyes(g, x, y, r * 0.38, r * 0.22, '#3a9ac8'); smile(g, x, y + r * 0.45, r * 0.08); break;
    case 4: // Psyduck
      for (const s of [-1, 0, 1]) line(g, [[x + s * r * 0.1, y - r * 0.8], [x + s * r * 0.3, y - r * 1.3]], INK, lw);
      blob(g, x, y, r, r * 0.9, '#f6c850'); for (const s of [-1, 1]) { circ(g, x + s * r * 0.38, y - r * 0.2, r * 0.2, '#fff'); ring(g, x + s * r * 0.38, y - r * 0.2, r * 0.2, INK, lw * 0.5); circ(g, x + s * r * 0.38, y - r * 0.2, r * 0.05, INK); }
      blob(g, x, y + r * 0.3, r * 0.55, r * 0.26, '#fbe8b0'); break;
    case 5: // Eevee
      for (const s of [-1, 1]) { poly(g, [[x + s * r * 0.3, y - r * 0.6], [x + s * r * 1.2, y - r * 1.3], [x + s * r * 0.85, y - r * 0.1]], '#b87a48', lw); poly(g, [[x + s * r * 0.55, y - r * 0.6], [x + s * r * 1.0, y - r * 1.05], [x + s * r * 0.8, y - r * 0.35]], '#6a4030', 1); }
      star(g, x, y + r * 0.8, r * 0.95, '#f8e8c0', 9, 0.75); blob(g, x, y, r * 0.95, r * 0.82, '#b87a48'); eyes(g, x, y, r * 0.36, r * 0.17, '#4a2a20'); smile(g, x, y + r * 0.3, r * 0.08); break;
    case 6: // Slowpoke
      for (const s of [-1, 1]) blob(g, x + s * r * 0.7, y - r * 0.65, r * 0.25, r * 0.2, '#f0a0b0', s * 0.5);
      blob(g, x, y, r * 1.05, r * 0.85, '#f0a0b0'); blob(g, x, y + r * 0.35, r * 0.7, r * 0.38, '#f8e0b8');
      for (const s of [-1, 1]) { circ(g, x + s * r * 0.42, y - r * 0.25, r * 0.17, '#fff'); ring(g, x + s * r * 0.42, y - r * 0.25, r * 0.17, INK, lw * 0.5); circ(g, x + s * r * 0.42, y - r * 0.25, r * 0.06, INK); }
      line(g, [[x - r * 0.5, y + r * 0.4], [x + r * 0.5, y + r * 0.4]], INK, lw * 0.7); break;
    default: // Snorlax
      for (const s of [-1, 1]) poly(g, [[x + s * r * 0.4, y - r * 0.7], [x + s * r * 0.85, y - r * 1.15], [x + s * r * 0.9, y - r * 0.4]], '#3a6a78', lw);
      blob(g, x, y, r * 1.05, r * 0.9, '#3a6a78'); ell(g, x, y + r * 0.15, r * 0.82, r * 0.62, '#f4e4c0');
      for (const s of [-1, 1]) { line(g, [[x + s * r * 0.2, y], [x + s * r * 0.5, y - r * 0.03]], INK, lw * 0.8); poly(g, [[x + s * r * 0.25, y + r * 0.42], [x + s * r * 0.37, y + r * 0.38], [x + s * r * 0.3, y + r * 0.25]], '#fff', lw * 0.4); }
      g.strokeStyle = INK; g.lineWidth = lw * 0.7; g.beginPath(); g.arc(x, y + r * 0.05, r * 0.45, 0.6, 2.5); g.stroke();
  }
}

const POSTERS = [
  ['#ffd84a', '#ff9a3a', 0, 'PIKA PIKA!', '#c8402a'], ['#ffc0d8', '#f07aa8', 1, 'SO FLUFFY', '#b03a70'], ['#a8e0ff', '#4a90e0', 2, 'SEEL CLUB', '#2a5aa8'],
  ['#d8c0ff', '#9a70e0', 3, 'SING ALONG', '#6a3ab0'], ['#b8f0d0', '#50b890', 4, 'HUH?', '#2a7a60'], ['#ffe8c0', '#e8a060', 5, 'BEST FRIEND', '#9a5a30'],
  ['#ffd0c0', '#f08878', 6, 'TAKE IT EASY', '#c0504a'], ['#c0e8e8', '#5aa0b0', 7, 'NAP TIME', '#2a5a68'],
];
export const poster = (i) => (g, w, h) => {
  const [a, b, k, label, c] = POSTERS[i % POSTERS.length], R = rng(i + 11);
  bg(g, w, h, '#fffaf0');
  const m = w * 0.05; g.save(); g.beginPath(); g.rect(m, m, w - 2 * m, h - 2 * m); g.clip();
  bg(g, w, h, grad(g, 0, 0, 0, h, [a, b]));
  if (i % 3 === 0) rays(g, w / 2, h * 0.45, h, 14, 'rgba(255,255,255,.3)');
  else if (i % 3 === 1) for (let y = 0; y < h; y += w / 6) for (let x = ((y / (w / 6)) % 2) * w / 12; x < w; x += w / 6) circ(g, x, y, w * 0.03, 'rgba(255,255,255,.4)');
  else for (let j = 0; j < 12; j++) star(g, R() * w, R() * h * 0.75, w * 0.04, 'rgba(255,255,255,.7)');
  circ(g, w / 2, h * 0.47, w * 0.36, 'rgba(255,255,255,.55)');
  face(g, k, w / 2, h * 0.5, w * 0.25);
  heart(g, w * 0.8, h * 0.2, w * 0.08, '#ff4a6a'); heart(g, w * 0.18, h * 0.66, w * 0.06, '#ff4a6a');
  text(g, 'No.1 FAN', w * 0.4, h * 0.13, w * 0.13, '#fff', { stroke: c, sw: 0.25 });
  g.fillStyle = c; g.fillRect(0, h * 0.78, w, h * 0.2);
  text(g, label, w / 2, h * 0.865, w * 0.14, '#fff', { max: w * 0.82 });
  g.restore();
};

export const photo = (i) => (g, w, h) => {
  const [a, b, k] = POSTERS[(i * 3 + 1) % 8];
  bg(g, w, h, '#fffdf6'); g.fillStyle = grad(g, 0, 0, 0, h * 0.8, [a, b]); g.fillRect(w * 0.08, w * 0.08, w * 0.84, h * 0.7);
  face(g, k, w / 2, h * 0.46, w * 0.24);
  if (i % 2) heart(g, w * 0.78, h * 0.2, w * 0.07, '#ff4a6a');
  scribble(g, w * 0.2, h * 0.86, w * 0.6, 1, 10, '#a898a0', rng(i));
};

export function board(g, w, h) {
  const R = rng(5);
  bg(g, w, h, '#c8945e'); for (let i = 0; i < 900; i++) { g.fillStyle = R() < 0.5 ? 'rgba(100,60,30,.25)' : 'rgba(255,230,190,.2)'; g.fillRect(R() * w, R() * h, 3, 3); }
  const pin = (x, y, pw, ph, rot, fn, c = '#e84040') => {
    g.save(); g.translate(x, y); g.rotate(rot);
    g.fillStyle = 'rgba(60,30,10,.3)'; g.fillRect(-pw / 2 + 5, -ph / 2 + 6, pw, ph);
    g.save(); g.translate(-pw / 2, -ph / 2); g.beginPath(); g.rect(0, 0, pw, ph); g.clip(); fn(pw, ph); g.restore();
    circ(g, 2, -ph / 2 + 12, 8, 'rgba(0,0,0,.3)'); circ(g, 0, -ph / 2 + 9, 8, c); circ(g, -2, -ph / 2 + 7, 3, '#fff'); g.restore();
  };
  const W = (f) => (pw, ph) => f(g, pw, ph);
  const note = (c, title, tc = '#c8402a') => (pw, ph) => { bg(g, pw, ph, c); text(g, title, pw / 2, ph * 0.24, ph * 0.17, tc, { max: pw * 0.85 }); scribble(g, pw * 0.12, ph * 0.42, pw * 0.76, 5, ph * 0.1, 'rgba(80,70,90,.5)', R); };
  pin(w * 0.17, h * 0.36, w * 0.24, h * 0.56, -0.05, W(poster(0)));
  pin(w * 0.42, h * 0.27, w * 0.2, h * 0.36, 0.06, note('#fff8e0', 'MEETING'), '#3a80e0');
  pin(w * 0.63, h * 0.3, w * 0.16, h * 0.4, -0.08, W(photo(1)), '#40b060');
  pin(w * 0.84, h * 0.3, w * 0.22, h * 0.42, 0.05, (pw, ph) => { bg(g, pw, ph, '#ffe0ea'); text(g, 'CUTEST', pw / 2, ph * 0.2, ph * 0.16, '#d0407a'); face(g, 3, pw / 2, ph * 0.62, ph * 0.24); }, '#f0b020');
  pin(w * 0.14, h * 0.8, w * 0.18, h * 0.28, 0.07, note('#c8f0c8', 'SWAP!', '#2a8a50'), '#f0b020');
  pin(w * 0.36, h * 0.72, w * 0.15, h * 0.38, 0.1, W(photo(2)));
  pin(w * 0.56, h * 0.73, w * 0.2, h * 0.36, -0.04, (pw, ph) => { bg(g, pw, ph, '#fff'); g.fillStyle = '#e8483a'; g.fillRect(0, 0, pw, ph * 0.3); text(g, 'CONTEST', pw / 2, ph * 0.17, ph * 0.17, '#fff', { max: pw * 0.85 }); for (let i = 0; i < 3; i++) star(g, pw * (0.25 + i * 0.25), ph * 0.55, ph * 0.12, '#f0b020'); scribble(g, pw * 0.15, ph * 0.78, pw * 0.7, 2, ph * 0.1, '#998', R); }, '#3a80e0');
  pin(w * 0.8, h * 0.74, w * 0.24, h * 0.34, 0.04, note('#fff0a0', 'TEA AT 3', '#a05a20'), '#40b060');
}

export const sign = (label, a = '#c83a48', b = '#8a2038', fg = '#ffe08a') => (g, w, h) => {
  bg(g, w, h, grad(g, 0, 0, 0, h, [a, b]));
  g.strokeStyle = fg; g.lineWidth = h * 0.05; g.beginPath(); g.roundRect(h * 0.1, h * 0.1, w - h * 0.2, h * 0.8, h * 0.2); g.stroke();
  for (const x of [h * 0.55, w - h * 0.55]) ball2d(g, x, h / 2, h * 0.24);
  text(g, label, w / 2, h / 2 + h * 0.03, h * 0.56, fg, { max: w - h * 2.1, shadow: 'rgba(60,10,20,.6)', spacing: 0.04 });
};
export const plaque = (a, b) => (g, w, h) => {
  bg(g, w, h, grad(g, 0, 0, w, h, ['#d8a040', '#f8dc88', '#c89030']));
  g.strokeStyle = '#6a4018'; g.lineWidth = 4; g.strokeRect(7, 7, w - 14, h - 14);
  text(g, a, w / 2, b ? h * 0.4 : h / 2, h * 0.42, '#5a3010', { font: FONT.serif, weight: 700, max: w * 0.86 });
  if (b) text(g, b, w / 2, h * 0.74, h * 0.2, '#5a3010', { font: FONT.serif, weight: 700, max: w * 0.8 });
};

export function clubRug(g, w, h) {
  const R = rng(3), m = Math.min(w, h), red = '#b8344a', cream = '#f8e4c0', gold = '#e8b04a', deep = '#7a2440';
  bg(g, w, h, red);
  const fr = (i, c, lw) => { g.strokeStyle = c; g.lineWidth = lw; g.strokeRect(i, i, w - 2 * i, h - 2 * i); };
  fr(m * 0.08, deep, m * 0.1); fr(m * 0.03, gold, m * 0.015); fr(m * 0.13, gold, m * 0.015); fr(m * 0.16, cream, m * 0.008);
  const o = m * 0.08, st = m * 0.09, nx = Math.round((w - 2 * o) / st), ny = Math.round((h - 2 * o) / st);
  for (let i = 0; i <= nx; i++) for (const y of [o, h - o]) { const x = o + ((w - 2 * o) * i) / nx; i % 2 ? heart(g, x, y, st * 0.26, '#f08aa0') : ball2d(g, x, y, st * 0.22, '#e8483a', '#4a2030'); }
  for (let i = 1; i < ny; i++) for (const x of [o, w - o]) { const y = o + ((h - 2 * o) * i) / ny; i % 2 ? heart(g, x, y, st * 0.26, '#f08aa0') : ball2d(g, x, y, st * 0.22, '#e8483a', '#4a2030'); }
  g.globalAlpha = 0.22; let r = 0;
  for (let y = m * 0.24; y < h - m * 0.2; y += m * 0.1, r++) for (let x = m * 0.24 + (r % 2) * m * 0.05; x < w - m * 0.2; x += m * 0.1) (r % 2 ? heart(g, x, y, m * 0.02, cream) : star(g, x, y, m * 0.022, gold));
  g.globalAlpha = 1;
  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { const x = sx > 0 ? m * 0.17 : w - m * 0.17, y = sy > 0 ? m * 0.17 : h - m * 0.17; g.fillStyle = gold; g.beginPath(); g.moveTo(x, y); g.lineTo(x + sx * m * 0.14, y); g.quadraticCurveTo(x + sx * m * 0.06, y + sy * m * 0.06, x, y + sy * m * 0.14); g.fill(); }
  weave(g, w, h); dabs(g, w, h, R, 80, 0.04);
}
export function ballRug(g, w) {
  const c = w / 2; bg(g, w, w, '#f6e2c0');
  circ(g, c, c, c, '#d89a48'); circ(g, c, c, c * 0.93, '#e8c8a0');
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; heart(g, c + Math.cos(a) * c * 0.82, c + Math.sin(a) * c * 0.82, c * 0.055, i % 2 ? '#f08aa0' : '#e8604a'); }
  g.globalAlpha = 0.8; ball2d(g, c, c, c * 0.64, '#d0504a', '#5a3a48'); g.globalAlpha = 1; circ(g, c, c, c * 0.7, 'rgba(160,90,60,.25)');
  weave(g, w, w);
}
export const runner = (g, w, h) => {
  bg(g, w, h, '#d8485a'); g.fillStyle = '#f0c060'; g.fillRect(w * 0.08, 0, w * 0.07, h); g.fillRect(w * 0.85, 0, w * 0.07, h);
  for (let y = w * 0.4, i = 0; y < h; y += w * 0.7, i++) i % 2 ? heart(g, w / 2, y, w * 0.16, '#ffd0d8') : star(g, w / 2, y, w * 0.18, '#f8d070');
  weave(g, w, h);
};
export const pennant = (a, b, k) => (g, w, h) => {
  bg(g, w, h, a); g.fillStyle = b; g.fillRect(0, 0, w, h * 0.06); g.fillRect(w * 0.06, 0, w * 0.05, h); g.fillRect(w * 0.89, 0, w * 0.05, h);
  circ(g, w / 2, h * 0.36, w * 0.36, '#fff6e6'); ring(g, w / 2, h * 0.36, w * 0.36, b, w * 0.04);
  face(g, k, w / 2, h * 0.39, w * 0.22);
  for (let i = 0; i < 3; i++) star(g, w * (0.3 + i * 0.2), h * 0.66, w * 0.08, b);
  heart(g, w / 2, h * 0.8, w * 0.12, '#fff6e6');
  weave(g, w, h);
};
export function honour(g, w, h) {
  const R = rng(9); bg(g, w, h, '#2f5a50');
  for (let i = 0; i < 20; i++) ell(g, R() * w, R() * h, w * 0.12, h * 0.06, 'rgba(255,255,255,.04)', R());
  text(g, 'FAN RANKING', w / 2, h * 0.14, h * 0.14, '#fff4d0');
  for (let i = 0; i < 4; i++) { const y = h * (0.34 + i * 0.17); text(g, String(i + 1), w * 0.12, y, h * 0.11, '#ffd870'); face(g, [0, 2, 1, 5][i], w * 0.26, y, h * 0.06); for (let j = 0; j < 6 - i; j++) heart(g, w * (0.4 + j * 0.09), y, h * 0.04, '#ff9ab0'); }
}
export function certificate(g, w, h) {
  const R = rng(2); bg(g, w, h, '#fbf3dc'); g.strokeStyle = '#c8a050'; g.lineWidth = 6; g.strokeRect(10, 10, w - 20, h - 20);
  text(g, 'BEST IN SHOW', w / 2, h * 0.27, h * 0.15, '#8a3a30', { font: FONT.serif, weight: 700, max: w * 0.8 });
  scribble(g, w * 0.2, h * 0.45, w * 0.6, 3, h * 0.1, '#a89888', R); star(g, w * 0.78, h * 0.76, h * 0.13, '#d8402e', 12, 0.8);
}
export function magazine(i) { return (g, w, h) => { const [a, , k, , c] = POSTERS[i % 8]; bg(g, w, h, a); g.fillStyle = c; g.fillRect(0, 0, w, h * 0.25); text(g, 'FANZINE', w / 2, h * 0.13, h * 0.16, '#fff', { max: w * 0.9 }); face(g, k, w / 2, h * 0.64, w * 0.28); }; }
export function pawRug(g, w) {
  const c = w / 2; bg(g, w, w, '#5a9a98');
  circ(g, c, c, c * 0.92, '#e8d2a8'); circ(g, c, c, c * 0.86, '#6aaaa4');
  for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU; circ(g, c + Math.cos(a) * c * 0.96, c + Math.sin(a) * c * 0.96, c * 0.018, '#f0d8a0'); }
  const p = '#f0dcb8'; ell(g, c, c + c * 0.18, c * 0.36, c * 0.28, p);
  for (const [x, y] of [[-0.42, -0.12], [-0.16, -0.36], [0.16, -0.36], [0.42, -0.12]]) ell(g, c + x * c, c + y * c, c * 0.12, c * 0.15, p, x);
  heart(g, c, c + c * 0.2, c * 0.14, '#e07a80');
  weave(g, w, w);
}
