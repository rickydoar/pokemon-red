// Painted art of the dojo: banners, ink scrolls, folding screens, the moon window and crests.

const FONT = '"Rockwell", "Roboto Slab", "Georgia", "DejaVu Serif", serif';
const circ = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const ell = (g, x, y, rx, ry, c, a = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, 7); g.fill(); };
const rect = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const bg = (g, w, h, c) => rect(g, -6, -6, w + 12, h + 12, c);
const ring = (g, x, y, r, c, lw) => { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); };
const poly = (g, pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.fill(); };
const grad = (g, w, h, stops) => { const gr = g.createLinearGradient(0, 0, 0, h); stops.forEach(([o, c]) => gr.addColorStop(o, c)); g.fillStyle = gr; g.fillRect(-6, -6, w + 12, h + 12); };
const glow = (g, x, y, r, c) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, c); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); };
const dabs = (g, w, h, R, n, a = 0.05) => { for (let i = 0; i < n; i++) ell(g, R() * w, R() * h, 4 + R() * 16, 2 + R() * 5, R() < 0.5 ? `rgba(255,255,255,${a})` : `rgba(40,20,30,${a})`, R() * 3); };

function heart(g, x, y, r, c) {
  g.fillStyle = c; g.beginPath(); g.moveTo(x, y + r * 0.95);
  g.bezierCurveTo(x - r * 0.5, y + r * 0.55, x - r * 1.05, y + r * 0.1, x - r * 1.0, y - r * 0.38);
  g.bezierCurveTo(x - r * 0.95, y - r * 1.05, x - r * 0.15, y - r * 1.05, x, y - r * 0.5);
  g.bezierCurveTo(x + r * 0.15, y - r * 1.05, x + r * 0.95, y - r * 1.05, x + r * 1.0, y - r * 0.38);
  g.bezierCurveTo(x + r * 1.05, y + r * 0.1, x + r * 0.5, y + r * 0.55, x, y + r * 0.95);
  g.fill();
}
function shuriken(g, x, y, r, c, hole, rot = 0) {
  g.save(); g.translate(x, y); g.rotate(rot); g.fillStyle = c; g.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2, p = (t, k) => [Math.cos(a + t) * r * k, Math.sin(a + t) * r * k];
    if (!i) g.moveTo(...p(0, 1));
    g.quadraticCurveTo(...p(0.55, 0.3), ...p(0.785, 0.3)); g.quadraticCurveTo(...p(1.02, 0.3), ...p(1.5708, 1));
  }
  g.fill(); if (hole) circ(g, 0, 0, r * 0.13, hole); g.restore();
}
/** Tapered brush stroke through points. */
function stroke(g, pts, w, c) {
  g.fillStyle = c;
  const n = 18;
  for (let i = 0; i <= n; i++) {
    const t = i / n, [a, b, d] = pts, u = 1 - t;
    const x = u * u * a[0] + 2 * u * t * b[0] + t * t * d[0], y = u * u * a[1] + 2 * u * t * b[1] + t * t * d[1];
    g.beginPath(); g.arc(x, y, w * (0.35 + 0.65 * Math.sin(Math.PI * (0.15 + t * 0.85))), 0, 7); g.fill();
  }
}
/** An invented calligraphic mark. */
function glyph(g, x, y, s, c, R) {
  const P = (a, b) => [x + a * s, y + b * s], w = s * 0.09;
  const kind = Math.floor(R() * 4);
  stroke(g, [P(-0.42, -0.25), P(0, -0.32), P(0.42, -0.27)], w, c);
  if (kind === 0) { stroke(g, [P(0, -0.5), P(0.03, 0), P(-0.02, 0.5)], w, c); stroke(g, [P(-0.05, -0.1), P(-0.2, 0.2), P(-0.45, 0.38)], w, c); stroke(g, [P(0.05, -0.1), P(0.2, 0.2), P(0.45, 0.38)], w * 1.1, c); }
  else if (kind === 1) { stroke(g, [P(-0.3, 0.0), P(0, -0.04), P(0.3, 0.0)], w, c); stroke(g, [P(-0.45, 0.4), P(0, 0.34), P(0.45, 0.4)], w * 1.1, c); stroke(g, [P(0.02, -0.45), P(0, 0), P(0, 0.38)], w, c); }
  else if (kind === 2) { stroke(g, [P(-0.32, -0.25), P(-0.34, 0.1), P(-0.32, 0.42)], w, c); stroke(g, [P(0.32, -0.27), P(0.34, 0.1), P(0.3, 0.42)], w, c); stroke(g, [P(-0.32, 0.4), P(0, 0.37), P(0.3, 0.4)], w, c); stroke(g, [P(-0.1, -0.05), P(0.05, 0.05), P(0.1, 0.2)], w, c); stroke(g, [P(0, -0.52), P(0.04, -0.45), P(0.02, -0.36)], w, c); }
  else { stroke(g, [P(0.05, -0.52), P(0, 0.1), P(-0.42, 0.45)], w, c); stroke(g, [P(0.02, 0.0), P(0.2, 0.3), P(0.45, 0.45)], w * 1.1, c); stroke(g, [P(-0.3, -0.05), P(-0.25, 0.02), P(-0.22, 0.1)], w, c); }
}
function mountains(g, w, h, y, amp, c, R, f = 3) {
  const ph = R() * 6; g.fillStyle = c; g.beginPath(); g.moveTo(-6, h + 6);
  for (let x = -6; x <= w + 10; x += 6) { const t = (x / w) * f; g.lineTo(x, y - amp * (Math.abs(Math.sin(t * 1.7 + ph)) * 0.7 + 0.3 * Math.sin(t * 4.3 + ph * 2) + 0.08 * Math.sin(t * 13 + ph))); }
  g.lineTo(w + 10, h + 6); g.fill();
}
function mistBand(g, w, y, hh, c) { const gr = g.createLinearGradient(0, y - hh, 0, y + hh); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, c); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(-6, y - hh, w + 12, hh * 2); }
function blossomBranch(g, x, y, s, dir, R, cols = ['#e86aa8', '#f49ac4', '#c84a90']) {
  const ink = '#2a1a2c';
  const br = (x0, y0, a, len, w, d) => {
    const x1 = x0 + Math.cos(a) * len, y1 = y0 + Math.sin(a) * len, mx = (x0 + x1) / 2 + (R() - 0.5) * len * 0.4, my = (y0 + y1) / 2 + (R() - 0.5) * len * 0.4;
    stroke(g, [[x0, y0], [mx, my], [x1, y1]], w, ink);
    if (d > 0) { br(x1, y1, a - 0.45 + R() * 0.2, len * 0.7, w * 0.7, d - 1); br(x1, y1, a + 0.4 - R() * 0.2, len * 0.65, w * 0.65, d - 1); }
    if (d < 2) for (let i = 0; i < 7; i++) {
      const fx = x1 + (R() - 0.5) * s * 0.22, fy = y1 + (R() - 0.5) * s * 0.18, r = s * (0.018 + R() * 0.014), c = cols[i % cols.length];
      for (let k = 0; k < 5; k++) circ(g, fx + Math.cos(k * 1.256) * r, fy + Math.sin(k * 1.256) * r, r * 0.8, c);
      circ(g, fx, fy, r * 0.5, '#ffe0a0');
    }
  };
  br(x, y, dir, s * 0.3, s * 0.018, 3);
}
function bamboo(g, x, h, s, c, R) {
  rect(g, x - s / 2, -6, s, h + 12, c);
  for (let y = R() * 40; y < h; y += s * 5) {
    rect(g, x - s * 0.65, y, s * 1.3, s * 0.3, c);
    if (R() < 0.6) for (let i = 0; i < 4; i++) { const d = R() < 0.5 ? -1 : 1; ell(g, x + d * s * (1.4 + i * 0.5), y + i * s * 0.5, s * 1.6, s * 0.32, c, d * (0.3 + i * 0.25)); }
  }
}
function seigaiha(g, w, y0, h, r, a, b) {
  for (let j = 0, y = y0; y < y0 + h + r; j++, y += r * 0.5) for (let x = (j % 2) * r - r; x < w + r; x += r * 2) {
    circ(g, x, y, r, a); for (let k = 0.85; k > 0.2; k -= 0.22) ring(g, x, y, r * k, b, r * 0.07);
  }
}

export const ART = {
  banner: (base, trim, mark, kind) => (g, w, h, R) => {
    bg(g, w, h, base);
    const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(0,0,0,.25)'); gr.addColorStop(0.5, 'rgba(255,255,255,.08)'); gr.addColorStop(1, 'rgba(0,0,0,.25)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.save(); g.beginPath(); g.rect(0, h * 0.78, w, h * 0.3); g.clip(); g.globalAlpha = 0.35; seigaiha(g, w, h * 0.8, h * 0.25, w * 0.14, base, trim); g.restore();
    for (const s of [0.08, 0.9]) rect(g, w * s, 0, w * 0.025, h, trim);
    rect(g, 0, h * 0.03, w, h * 0.025, trim); rect(g, 0, h * 0.07, w, h * 0.008, trim); rect(g, 0, h * 0.77, w, h * 0.01, trim);
    const cx = w / 2, cy = w * 0.62, r = w * 0.3;
    ring(g, cx, cy, r, trim, w * 0.035);
    if (kind === 0) heart(g, cx, cy + r * 0.05, r * 0.62, mark);
    else if (kind === 1) shuriken(g, cx, cy, r * 0.85, mark, base, 0.3);
    else { circ(g, cx, cy, r * 0.68, mark); circ(g, cx + r * 0.28, cy - r * 0.15, r * 0.58, base); }
    for (let i = 0; i < 3; i++) glyph(g, cx, w * 1.3 + i * w * 0.55, w * 0.42, trim, R);
    dabs(g, w, h, R, 50, 0.04);
  },
  noren: (base, mark) => (g, w, h, R) => {
    bg(g, w, h, base); rect(g, 0, h * 0.88, w, h * 0.03, mark); rect(g, 0, h * 0.94, w, h * 0.015, mark);
    ring(g, w / 2, h * 0.45, w * 0.3, mark, w * 0.04); shuriken(g, w / 2, h * 0.45, w * 0.24, mark, base, 0.78);
    dabs(g, w, h, R, 30);
  },
  scroll: (kind) => (g, w, h, R) => {
    bg(g, w, h, kind === 1 ? '#4a3068' : '#3a2c58');
    for (let y = 0; y < h; y += 14) for (let x = (y / 14) % 2 ? 7 : 0; x < w; x += 14) circ(g, x, y, 2, 'rgba(230,190,110,.25)');
    const m = w * 0.12, t = h * 0.13, iw = w - m * 2, ih = h - t * 1.7;
    g.save(); g.translate(m, t); g.beginPath(); g.rect(0, 0, iw, ih); g.clip();
    bg(g, iw, ih, '#efe2c4'); dabs(g, iw, ih, R, 40);
    if (kind === 0) { for (let i = 0; i < 4; i++) glyph(g, iw / 2, ih * (0.15 + i * 0.22), iw * 0.62, '#1e1624', R); }
    else if (kind === 1) { circ(g, iw * 0.62, ih * 0.25, iw * 0.22, '#d8507a'); mountains(g, iw, ih, ih * 0.62, ih * 0.25, '#b8a8c0', R, 1.5); mistBand(g, iw, ih * 0.62, ih * 0.1, 'rgba(239,226,196,.9)'); mountains(g, iw, ih, ih * 0.85, ih * 0.2, '#6a5a80', R, 2); mistBand(g, iw, ih * 0.86, ih * 0.08, 'rgba(239,226,196,.9)'); }
    else if (kind === 2) { bamboo(g, iw * 0.3, ih, iw * 0.07, '#8a8a90', R); bamboo(g, iw * 0.62, ih, iw * 0.1, '#2a2430', R); }
    else { g.strokeStyle = '#1e1624'; g.lineCap = 'round'; for (let i = 0; i < 40; i++) { const a = 0.4 + i * 0.14; g.lineWidth = iw * 0.12 * (1 - i / 50); g.beginPath(); g.arc(iw / 2, ih * 0.4, iw * 0.32, a, a + 0.16); g.stroke(); } glyph(g, iw / 2, ih * 0.75, iw * 0.4, '#1e1624', R); }
    rect(g, iw * 0.74, ih * 0.88, iw * 0.13, iw * 0.13, '#c0303a');
    g.restore();
    rect(g, m, t - 5, iw, 5, '#d8a850'); rect(g, m, t + ih, iw, 5, '#d8a850');
  },
  screen: (g, w, h, R) => {
    grad(g, w, h, [[0, '#c89a48'], [0.5, '#e8c070'], [1, '#b88a40']]);
    for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 32) rect(g, x, y, 32, 32, `rgba(120,70,20,${R() * 0.12})`);
    circ(g, w * 0.62, h * 0.3, h * 0.16, '#b8305a');
    mountains(g, w, h, h * 0.62, h * 0.3, '#7a5a90', R, 4); mistBand(g, w, h * 0.62, h * 0.08, 'rgba(240,210,140,.95)');
    mountains(g, w, h, h * 0.85, h * 0.25, '#3e2c60', R, 5); mistBand(g, w, h * 0.86, h * 0.07, 'rgba(240,210,140,.9)');
    blossomBranch(g, -10, h * 0.15, h * 0.9, 0.25, R); blossomBranch(g, w + 10, h * 0.75, h * 0.8, 3.6, R);
    for (let i = 1; i < 6; i++) rect(g, (w * i) / 6 - 2, 0, 4, h, 'rgba(40,20,20,.5)');
  },
  moon: (g, w, h, R) => {
    const c = w / 2;
    const gr = g.createRadialGradient(c, c * 0.9, 0, c, c, c); gr.addColorStop(0, '#fff0f8'); gr.addColorStop(0.45, '#f4b8e0'); gr.addColorStop(0.8, '#b06ad0'); gr.addColorStop(1, '#6a3aa0');
    g.fillStyle = gr; g.fillRect(-6, -6, w + 12, h + 12);
    for (let i = 0; i < 9; i++) circ(g, c + (R() - 0.5) * w * 0.6, c + (R() - 0.5) * w * 0.5, w * (0.04 + R() * 0.08), 'rgba(180,100,190,.13)');
    mountains(g, w, h, h * 0.86, h * 0.16, 'rgba(110,60,160,.6)', R, 3); mountains(g, w, h, h * 0.98, h * 0.14, '#4a2878', R, 4);
    for (const [x, y, l] of [[0.25, 0.62, 0.4], [0.7, 0.7, 0.45], [0.75, 0.3, 0.3], [0.2, 0.38, 0.25]]) { g.fillStyle = 'rgba(120,60,170,.45)'; g.beginPath(); g.roundRect(w * (x - l / 2), h * y, w * l, h * 0.035, h * 0.02); g.fill(); g.beginPath(); g.roundRect(w * (x - l / 3), h * (y + 0.03), w * l * 0.7, h * 0.03, h * 0.02); g.fill(); }
    blossomBranch(g, w * 0.02, h * 0.2, w * 0.5, 0.35, R, ['#7a3a90', '#9a4aa8', '#5a2a78']);
    blossomBranch(g, w * 0.98, h * 0.55, w * 0.42, 3.5, R, ['#7a3a90', '#9a4aa8', '#5a2a78']);
  },
  crest: (g, w, h, R) => {
    const c = w / 2; bg(g, w, h, '#2a1c40');
    ring(g, c, c, c * 0.95, '#d8a850', c * 0.04); ring(g, c, c, c * 0.78, '#d8a850', c * 0.02);
    for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283; g.save(); g.translate(c + Math.cos(a) * c * 0.865, c + Math.sin(a) * c * 0.865); g.rotate(a); poly(g, [[-c * 0.05, 0], [0, -c * 0.05], [c * 0.05, 0], [0, c * 0.05]], i % 2 ? '#c85aa0' : '#d8a850'); g.restore(); }
    circ(g, c, c, c * 0.76, '#4a2c70');
    shuriken(g, c, c, c * 0.74, '#6a40a0', null, 0.785); shuriken(g, c, c, c * 0.7, '#c8a0e8', null, 0);
    circ(g, c, c, c * 0.36, '#2a1c40'); ring(g, c, c, c * 0.36, '#d8a850', c * 0.025);
    heart(g, c, c + c * 0.02, c * 0.24, '#e86aa8'); heart(g, c - c * 0.03, c - c * 0.01, c * 0.13, '#f8a0c8');
    dabs(g, w, h, R, 80, 0.04);
  },
  runner: (g, w, h, R) => {
    bg(g, w, h, '#4a2468');
    for (const s of [0.06, 0.9]) rect(g, w * s, 0, w * 0.04, h, '#d8a850');
    for (const s of [0.13, 0.855]) rect(g, w * s, 0, w * 0.015, h, '#c85aa0');
    const n = Math.round(h / w);
    for (let i = 0; i < n; i++) { const y = ((i + 0.5) * h) / n; ring(g, w / 2, y, w * 0.24, '#d8a850', w * 0.02); shuriken(g, w / 2, y, w * 0.2, '#8a58c0', '#4a2468', 0.785); }
    for (let y = 0; y < h; y += 4) rect(g, 0, y, w, 1.5, 'rgba(0,0,0,.1)');
    dabs(g, w, h, R, 60, 0.05);
  },
  mat: (g, w, h, R) => {
    bg(g, w, h, '#3a2458'); g.strokeStyle = '#e0b060'; g.lineWidth = h * 0.05; g.strokeRect(h * 0.1, h * 0.1, w - h * 0.2, h * 0.8);
    g.lineCap = g.lineJoin = 'round'; g.lineWidth = h * 0.08;
    for (let i = -1; i <= 1; i++) { const x = w / 2 + i * h * 0.55; g.beginPath(); g.moveTo(x - h * 0.16, h * 0.42); g.lineTo(x, h * 0.6); g.lineTo(x + h * 0.16, h * 0.42); g.stroke(); }
    for (let i = 0; i < 300; i++) rect(g, R() * w, R() * h, 2, 5, 'rgba(0,0,0,.12)');
  },
  sign: (g, w, h, R) => {
    bg(g, w, h, '#1e1428'); dabs(g, w, h, R, 40, 0.05);
    g.strokeStyle = '#e0b060'; g.lineWidth = h * 0.05; g.strokeRect(h * 0.08, h * 0.08, w - h * 0.16, h * 0.84);
    g.font = `bold ${h * 0.56}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#6a3a20'; g.fillText('FUCHSIA GYM', w / 2 + 3, h * 0.53 + 4, w * 0.74);
    g.fillStyle = '#ffd27a'; g.fillText('FUCHSIA GYM', w / 2, h * 0.53, w * 0.74);
    for (const s of [0.075, 0.925]) heart(g, w * s, h * 0.5, h * 0.2, '#f07ab4');
  },
  target: (g, w) => {
    const c = w / 2; bg(g, w, w, '#d8c090');
    [['#2a2030', 0.92], ['#f0e6d0', 0.78], ['#2a2030', 0.62], ['#f0e6d0', 0.48], ['#c83a70', 0.3], ['#f0e6d0', 0.12]].forEach(([k, r]) => circ(g, c, c, c * r, k));
  },
  drum: (g, w) => {
    const c = w / 2; bg(g, w, w, '#e8d8b8'); ring(g, c, c, c * 0.9, '#8a3a50', c * 0.05);
    for (let i = 0; i < 3; i++) { g.save(); g.translate(c, c); g.rotate(i * 2.094); circ(g, 0, -c * 0.32, c * 0.2, '#5a2a80'); g.fillStyle = '#5a2a80'; g.beginPath(); g.arc(0, 0, c * 0.52, -1.57, 0.1); g.arc(c * 0.1, -c * 0.05, c * 0.3, 0.1, -1.57, true); g.fill(); g.restore(); }
  },
  night: (g, w, h, R) => {
    grad(g, w, h, [[0, '#1a1440'], [0.55, '#5a3a90'], [1, '#c070b0']]);
    for (let i = 0; i < 60; i++) circ(g, R() * w, R() * h * 0.6, 1 + R() * 1.5, 'rgba(255,240,255,.8)');
    glow(g, w * 0.7, h * 0.28, h * 0.35, 'rgba(255,200,240,.6)'); circ(g, w * 0.7, h * 0.28, h * 0.12, '#fff0f8');
    mountains(g, w, h, h * 0.75, h * 0.25, '#3a2868', R, 3); mountains(g, w, h, h * 0.95, h * 0.2, '#1e1438', R, 4);
    bamboo(g, w * 0.15, h, w * 0.03, '#140e28', R); bamboo(g, w * 0.3, h, w * 0.022, '#140e28', R);
  },
};
