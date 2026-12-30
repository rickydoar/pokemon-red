import { FX, CFX, mix, mul, c, HP, TAU, LOW, COL, RAINBOW, hole, glass, wall, archPts, circlePts, roundRect, curve, brass, iron, enamel, stoneM, quadXY, block, strip, arc, moulding, archPath, entry, stoop, plaque, roundWindow } from './bld-kit.js';
import { FxKit, LIGHT } from './bld-fx.js';

// Rocket Game Corner: an Art Deco arcade in crimson and gold, lit by neon and chasing bulbs.

const RED = 0xc8243c, DEEP = 0x7a1830, PLUM = 0x2e1a3a, GOLD = 0xf0b838, CREAM = 0xffe8c0;
const BULB = 0xffc860, PINK = 0xff3a8a, CYAN = 0x30d8ff, LIME = 0x80ff60, AMBER = 0xffa020;

const star = (r, n = 5, k = 0.45, a0 = HP) => Array.from({ length: n * 2 }, (_, i) => { const a = a0 + (i / (n * 2)) * TAU, q = i % 2 ? r * k : r; return [Math.cos(a) * q, Math.sin(a) * q]; });

function neonArt(text, col, glow, o = {}) {
  return {
    id: 'neon' + text, bg: o.bg || '#1e0f2a',
    art(g, w, h, font) {
      const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.6); gr.addColorStop(0, o.bg2 || '#4a1440'); gr.addColorStop(1, o.bg || '#1e0f2a');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      let fs = h * (o.size || 0.72); g.font = font(o.font || 'round', fs);
      if ('letterSpacing' in g) g.letterSpacing = `${fs * 0.06}px`;
      const tw = g.measureText(text).width; if (tw > w * 0.9) { fs *= (w * 0.9) / tw; g.font = font(o.font || 'round', fs); }
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      const x = w / 2 + fs * 0.03, y = h / 2 + fs * 0.05;
      g.shadowColor = glow; g.shadowBlur = fs * 0.35; g.strokeStyle = glow; g.lineWidth = fs * 0.16;
      g.strokeText(text, x, y); g.strokeText(text, x, y);
      g.shadowBlur = fs * 0.12; g.fillStyle = col; g.fillText(text, x, y);
      g.shadowBlur = 0; g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = fs * 0.03; g.strokeText(text, x, y);
      if ('letterSpacing' in g) g.letterSpacing = '0px';
    },
  };
}
function bladeArt(text, col, glow) {
  return {
    id: 'blade' + text, bg: '#1e0f2a',
    art(g, w, h, font) {
      g.fillStyle = '#2a0f30'; g.fillRect(0, 0, w, h);
      const n = text.length, st = (h * 0.92) / n, fs = Math.min(w * 0.8, st * 1.05);
      g.font = font('round', fs); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      [...text].forEach((ch, i) => {
        const y = h * 0.04 + st * (i + 0.55);
        g.shadowColor = glow; g.shadowBlur = fs * 0.3; g.strokeStyle = glow; g.lineWidth = fs * 0.16; g.strokeText(ch, w / 2, y); g.strokeText(ch, w / 2, y);
        g.shadowBlur = 0; g.fillStyle = col; g.fillText(ch, w / 2, y);
      });
    },
  };
}
const poster = (k) => ({
  id: 'gcposter' + k, bg: '#3a1050',
  art(g, w, h, font) {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, k ? '#ff4a8a' : '#7a3ae0'); gr.addColorStop(1, k ? '#5a0a30' : '#1a1060'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,230,150,0.18)';
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; g.beginPath(); g.moveTo(w / 2, h * 0.45); g.arc(w / 2, h * 0.45, h, a, a + 0.25); g.fill(); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const T = (s, y, fs, f, e) => { g.font = font('round', fs); g.strokeStyle = e; g.lineWidth = fs * 0.2; g.strokeText(s, w / 2, y, w * 0.9); g.fillStyle = f; g.fillText(s, w / 2, y, w * 0.9); };
    if (k) {
      for (let i = 0; i < 7; i++) { const x = w * (0.2 + ((i * 0.37) % 0.6)), y = h * (0.3 + ((i * 0.23) % 0.35)), r = w * 0.13; g.fillStyle = '#c88a10'; g.beginPath(); g.arc(x, y + 4, r, 0, 7); g.fill(); g.fillStyle = '#ffd84a'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = '#d89a18'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r * 0.7, 0, 7); g.stroke(); }
      T('WIN BIG', h * 0.13, h * 0.13, '#fff6c0', '#8a1030'); T('PRIZES!', h * 0.85, h * 0.14, '#ffd84a', '#8a1030');
    } else {
      g.fillStyle = '#fff8ee'; g.beginPath(); g.roundRect(w * 0.08, h * 0.3, w * 0.84, h * 0.34, 12); g.fill();
      g.font = font('round', h * 0.26); for (let i = 0; i < 3; i++) { g.fillStyle = '#e0203a'; g.fillText('7', w * (0.22 + i * 0.28), h * 0.48); }
      T('JACKPOT', h * 0.15, h * 0.13, '#ffd84a', '#3a0a60'); T('777', h * 0.82, h * 0.16, '#60f0ff', '#3a0a60');
    }
  },
});

/** The Rocket "R", extruded, centred on the origin. */
function rocketR(K, s, d, col = 0xe8202e, fx = CFX.enamel) {
  K.push(0, 0, 0, 0, 0, 0, s); K.mat(col, 'plain', fx);
  const o = { b: 0.03, back: true };
  K.extrude([[-0.55, -0.8], [-0.15, -0.8], [-0.15, 0.8], [-0.55, 0.8]], -d, d, o);
  const bowl = [[-0.2, 0.8], [0.15, 0.8], ...arc(0.15, 0.36, 0.44, 0.44, 10, HP, -HP).slice(1), [-0.2, -0.08], [-0.2, 0.24], [0.12, 0.24], ...arc(0.12, 0.36, 0.12, 0.12, 6, -HP, HP).slice(1), [-0.2, 0.48]];
  K.extrude(bowl, -d * 0.98, d * 0.98, o);
  K.extrude([[-0.1, 0.0], [0.3, 0.0], [0.68, -0.8], [0.22, -0.8]], -d * 0.96, d * 0.96, o);
  K.pop();
}
function coin(K, r) {
  brass(K, GOLD);
  K.push(0, 0, 0, 0, HP); K.lathe(0, -r * 0.12, 0, [[0, 0.03 * r], [r * 0.8, 0.03 * r], [r * 0.85, 0], [r, 0], [r * 1.02, r * 0.12], [r, r * 0.24], [r * 0.85, r * 0.24], [r * 0.8, r * 0.21], [0, r * 0.21]], 28); K.pop();
  rocketR(K, r * 0.72, r * 0.16, 0xe8202e, CFX.lamp);
}

export function corner(C, b) {
  const { K } = C, E = b.d / 2, hw = b.w / 2 - 0.4, hd = E - 1.0, zc = -0.5, H = 7.4, r = 1.6;
  const L = new FxKit(C);
  const bulb = (x, y, z, i, col = BULB, mode = LIGHT.chase, s = 0.085) => { L.set(col, i, mode, mode === LIGHT.chase ? 7 : 1.2, 0); L.ball(x, y, z, s, s, s, 6, 4, { ao: 0 }); };
  /** Bulbs spaced along a polyline in the current frame. */
  const chase = (pts, gap = 0.42, col = BULB, mode, s) => L.here(() => {
    let i = 0, acc = 0; const g = LOW ? gap * 1.5 : gap;
    for (let k = 0; k < pts.length - 1; k++) {
      const a = pts[k], e = pts[k + 1], l = Math.hypot(e[0] - a[0], e[1] - a[1], e[2] - a[2]);
      for (; acc < l; acc += g) { const t = acc / l; bulb(a[0] + (e[0] - a[0]) * t, a[1] + (e[1] - a[1]) * t, a[2] + (e[2] - a[2]) * t, i++, col, mode, s); }
      acc -= l;
    }
  });
  const neon = (pts, col, rad = 0.05, mode = LIGHT.neon, ph = 0) => L.here(() => {
    L.set(col, 0, mode, mode === LIGHT.rainbow ? 0.15 : 3, ph);
    if (mode === LIGHT.rainbow || mode === LIGHT.pulse) for (let k = 0; k < pts.length - 1; k++) { L.x[0] = k; L.tube([pts[k], pts[k + 1]], rad, 5); }
    else L.tube(pts, rad, 5);
  });
  const rectPts = (x, y, w, h, z) => [[x - w / 2, y - h / 2, z], [x + w / 2, y - h / 2, z], [x + w / 2, y + h / 2, z], [x - w / 2, y + h / 2, z], [x - w / 2, y - h / 2, z]];

  K.push(0, 0, zc);
  // body
  enamel(K, PLUM); c.roundBody(K, hw + 0.1, hd + 0.1, r + 0.1, -0.6, 0.7, { skipFront: true, rows: [[0, 0.8], [1, 1]] });
  enamel(K, RED); c.roundBody(K, hw, hd, r, 0.6, H, { skipFront: true, n: 6, rows: [[0, 0.85], [0.3, 1], [0.85, 1], [1, 0.85]] });
  brass(K, GOLD);
  c.band(K, hw, hd, 4.3, [[0.1, 0], [0.18, 0.08], [0.18, 0.2], [0.1, 0.28]], { r });
  enamel(K, DEEP); c.band(K, hw, hd, H - 0.3, [[0.1, 0, 0.8], [0.35, 0.2], [0.4, 0.6], [0.4, 1.0], [-0.1, 1.0]], { r });
  brass(K, GOLD); c.band(K, hw, hd, H + 0.6, [[0.45, 0], [0.48, 0.1], [0.4, 0.2], [-0.1, 0.2]], { r });
  c.band(K, hw, hd, H - 0.05, [[0.42, 0], [0.42, 0.1]], { r });
  K.mat(0x4a3a50); c.roundBody(K, hw, hd, r, H, H + 0.3, { cap: true });
  // neon racing around the parapet
  const ring = (y, e) => {
    const p = [];
    for (const [sx, sz, a0] of [[1, 1, HP], [1, -1, 0], [-1, -1, -HP], [-1, 1, -Math.PI]]) for (let i = 0; i <= 4; i++) { const a = a0 - (i / 4) * HP; p.push([sx * (hw - r) + Math.cos(a) * (r + e), y, sz * (hd - r) + Math.sin(a) * (r + e)]); }
    p.push(p[0]);
    const out = []; for (let i = 0; i < p.length - 1; i++) { const l = Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][2] - p[i][2]), n = Math.max(1, Math.round(l / 1.2)); for (let k = 0; k < n; k++) out.push(p[i].map((v, j) => v + ((p[i + 1][j] - v) * k) / n)); }
    out.push(p[0]); return out;
  };
  neon(ring(H + 0.35, 0.44), PINK, 0.07, LIGHT.rainbow);
  neon(ring(4.75, 0.06), CYAN, 0.05);

  // rounded corners with gold flutes
  for (let i = 0; i < 4; i++) {
    const sx = i === 0 || i === 3 ? 1 : -1, sz = i < 2 ? 1 : -1;
    for (let k = -1; k <= 1; k++) {
      const a = Math.atan2(sx, sz) + k * 0.45, x = sx * (hw - r) + Math.sin(a) * r, z = sz * (hd - r) + Math.cos(a) * r;
      brass(K, GOLD); K.cyl(x, 0.8, z, 0.09, 0.09, 3.5, 6, { top: false }); K.cyl(x, 4.9, z, 0.09, 0.09, H - 5.2, 6, { top: false });
    }
    const x = sx * (hw - r * 0.6), z = sz * (hd - r * 0.6);
    enamel(K, RED); K.lathe(x, H + 0.3, z, [[0.9, 0], [0.9, 1.2], [0.7, 1.3], [0.7, 2.0], [0.45, 2.1], [0.45, 2.6]], 16);
    brass(K, GOLD); for (const [q, y] of [[0.93, 1.15], [0.73, 1.95], [0.48, 2.55]]) K.cyl(x, H + 0.3 + y, z, q, q, 0.14, 16);
    K.lathe(x, H + 3.0, z, [[0.3, 0], [0.1, 0.5], [0.03, 1.6]], 8);
    L.here(() => { L.set(PINK, i, LIGHT.pulse, 3, i); L.ball(x, H + 3.6, z, 0.3, 0.3, 0.3, 10, 8); });
  }

  // side and rear faces: deco fins and glowing panels
  for (const i of [1, 2, 3]) c.facade(K, i, hw, hd, (w) => {
    const fw = w - r, n = i === 2 ? 5 : 2, st = (fw * 2) / n;
    for (let k = 0; k <= n; k++) {
      const x = -fw + k * st;
      enamel(K, DEEP); block(K, x, H / 2 + 0.3, 0.6, H - 0.6, 0.25);
      brass(K, GOLD); block(K, x, H / 2 + 0.6, 0.16, H - 0.4, 0.12, 0.25);
      block(K, x, H + 1.0, 0.4, 0.8, 0.4, -0.2); K.ball(x, H + 1.55, 0, 0.2, 0.2, 0.2, 8, 6);
    }
    for (let k = 0; k < n; k++) {
      const x = -fw + (k + 0.5) * st, pw = st - 1.3;
      enamel(K, PLUM); block(K, x, 2.5, pw, 2.6, 0.06);
      brass(K, GOLD); moulding(K, rectPts(x, 2.5, pw, 2.6, 0).map(([a, q]) => [a, q]), 0.1, 0.12);
      if (i === 2 && k % 2 === 0) C.text('', x, 2.5, 0.08, pw - 0.2, 2.4, poster(k === 2 ? 0 : 1), 192);
      else {
        // sunburst grille
        K.mat(0xff9a50, 'plain', CFX.room); c.backdrop(K, hole(x, 2.5, pw - 0.2, 2.4), 0.07, k % 2 ? 0xff7aa8 : 0xffb860);
        brass(K, GOLD); for (let q = 1; q < 8; q++) { const a = (q / 8) * Math.PI, ex = Math.cos(a) * 3, ey = Math.sin(a) * 3, t = Math.min(1, (pw / 2 - 0.1) / Math.max(1e-3, Math.abs(ex)), 2.4 / ey); strip(K, x, 1.3, x + ex * t, 1.3 + ey * t, 0.07, 0.1); }
        enamel(K, RED); K.face(arc(x, 1.3, 0.6, 0.6, 10).map(([a, q]) => [a, q, 0.12]), [0, 0, 1]);
      }
      // upper chevrons
      enamel(K, DEEP); block(K, x, 5.9, pw, 1.6, 0.05);
      neon([[x - pw / 2 + 0.2, 5.5, 0.1], [x, 6.3, 0.1], [x + pw / 2 - 0.2, 5.5, 0.1]], k % 2 ? CYAN : PINK, 0.06, LIGHT.pulse, k);
      brass(K, GOLD); for (const s of [-1, 1]) strip(K, x, 5.9, x + s * (pw / 2 - 0.4), 5.3, 0.1, 0.08);
    }
  });

  // front
  K.push(0, 0, hd);
  const fw = hw - r, D = hole(0, 1.75, 3.4, 3.3), ws = [hole(-5.6, 2.2, 3.2, 2.4), hole(5.6, 2.2, 3.2, 2.4)];
  enamel(K, RED); wall(K, -fw, fw, 0, H, [D, ...ws], [0.85, 1, 0.85]);
  enamel(K, PLUM); for (const s of [-1, 1]) block(K, s * (1.9 + (fw - 1.9) / 2), 0.25, fw - 1.9, 0.9, 0.1);
  entry(K, D, { col: GOLD, bar: GOLD, trim: GOLD, trimTex: 'plain', trimFx: FX.gloss, reveal: DEEP, wall: RED, wallTex: 'plain', rise: 0.5, d: 0.4, fw: 0.25, key: false, pull: true, tint: 0xffb0d0 });
  ws.forEach((h, k) => {
    c.shopWindow(K, h, { frame: GOLD, bg: k ? 0xff8ac0 : 0xb090ff, side: 0x5a2a60, d: 0.7, t: 0.16 }, (q, z) => {
      for (let j = 0; j < 3; j++) cabinet(K, q.x + (j - 1) * 1.0, q.y0, z + 0.35, [0xe83a5a, 0x3a8ae8, 0xf0b030][(j + k) % 3], j + k);
    });
    chase(rectPts(h.x, h.y, h.w + 0.5, h.h + 0.5, 0.12), 0.4);
    enamel(K, DEEP); moulding(K, rectPts(h.x, h.y, h.w + 0.14, h.h + 0.14, 0).map(([a, q]) => [a, q]), 0.24, 0.08);
  });
  // ticket-window style gold pilasters
  for (const s of [-1, 1]) {
    for (const x of [2.9, 7.85]) { enamel(K, DEEP); block(K, s * x, 2.2, 0.5, 4.4, 0.25); brass(K, GOLD); for (const o of [-0.13, 0.13]) block(K, s * x + o, 2.2, 0.08, 4.2, 0.08, 0.25); }
    neon([[s * 2.35, 0.4, 0.12], [s * 2.35, 3.5, 0.12]], CYAN, 0.05);
  }

  // marquee
  const mw = 4.6, md = 2.1, my = 3.75, mh = 1.5;
  const plan = [[-mw, 0], [mw, 0], [mw, md - 0.8], [mw - 1.2, md], [-mw + 1.2, md], [-mw, md - 0.8]];
  enamel(K, DEEP); c.slab(K, plan, my, my + mh, { b: 0.05 });
  brass(K, GOLD);
  const grow = (e) => plan.map(([x, z]) => [x + Math.sign(x) * e, z > 0 ? z + e : z]);
  c.slab(K, grow(0.1), my + mh, my + mh + 0.16, { b: 0.04 }); c.slab(K, grow(0.1), my - 0.14, my, { b: 0.04 });
  C.text('', 0, my + mh / 2, md + 0.02, (mw - 1.2) * 2 - 0.2, mh - 0.3, neonArt('GAME CORNER', '#fff6c8', '#ff2a6a'), 160);
  const edge = plan.slice(1).concat([plan[0]]).slice(0, 5).map(([x, z]) => [x * 1.01, z + 0.06]);
  for (const y of [my + 0.08, my + mh - 0.08]) chase(edge.map(([x, z]) => [x, y, z]), 0.36);
  for (const s of [-1, 1]) {
    K.push(s * (mw - 0.6), my + mh / 2, md - 0.4, s * Math.atan2(0.8, 1.2));
    C.text('', 0, 0, 0.02, 1.3, 1.1, neonArt(s < 0 ? '777' : 'WIN', '#c8fbff', '#10b8ff', { size: 0.5 }), 96); K.pop();
    K.push(s * mw, my + mh / 2, (md - 0.8) / 2, s * HP); C.text('', 0, 0, 0.02, 1.1, 1.1, neonArt('GO', '#fff6c8', '#ffa020', { size: 0.55 }), 96); K.pop();
  }
  // underside lights
  L.here(() => { for (let i = 0; i < 4; i++) for (let j = 0; j < 11; j++) { L.set(i % 2 ? PINK : BULB, i + Math.abs(j - 5), LIGHT.chase, 6, 0); L.lathe((j - 5) * 0.62, my - 0.15, 0.3 + i * 0.45, [[0, -0.06], [0.1, 0]], 6); } });

  // stepped deco tower
  const tiers = [[4.2, 5.4, 10.3], [3.2, 10.3, 12.1], [2.1, 12.1, 13.5]];
  tiers.forEach(([w, y0, y1], k) => {
    enamel(K, k % 2 ? DEEP : RED); K.box(0, (y0 + y1) / 2, -1.6, w * 2, y1 - y0, 3.8, { b: 0.06 });
    brass(K, GOLD); K.box(0, y1, -1.6, w * 2 + 0.2, 0.2, 4.0, { b: 0.04 });
    for (const s of [-1, 1]) { for (let j = 0; j < 3; j++) block(K, s * (w - 0.15 - j * 0.22), (y0 + y1) / 2, 0.1, y1 - y0 - 0.2 - j * 0.3, 0.1, 0.3); }
  });
  // sunburst fan behind the tower
  const fy = 8.6, fr = 6.6;
  for (let i = 0; i < 13; i++) {
    const a0 = (i / 13) * Math.PI, a1 = ((i + 1) / 13) * Math.PI, rr = i % 2 ? fr * 0.82 : fr;
    K.mat(i % 2 ? GOLD : RED, 'plain', i % 2 ? FX.gloss : CFX.enamel);
    K.extrude([[0, fy], [Math.cos(a0) * rr, fy + Math.sin(a0) * rr], [Math.cos((a0 + a1) / 2) * rr * 1.06, fy + Math.sin((a0 + a1) / 2) * rr * 1.06], [Math.cos(a1) * rr, fy + Math.sin(a1) * rr]], -2.2, -1.9, { b: 0 });
    const am = (a0 + a1) / 2;
    chase([[Math.cos(am) * 3.6, fy + Math.sin(am) * 3.6, -1.82], [Math.cos(am) * (rr - 0.3), fy + Math.sin(am) * (rr - 0.3), -1.82]], 0.45, i % 2 ? 0xfff0c0 : PINK, LIGHT.chase, 0.1);
  }
  enamel(K, PLUM); K.extrude(arc(0, fy, 4.0, 4.0, 20), -2.3, -1.8, { b: 0 });
  // medallion on the tower face
  enamel(K, PLUM); c.disc(K, 0, 7.85, 0.3, 1.9, 0.15, 32, 0.04);
  brass(K, GOLD); K.torus(0, 7.85, 0.45, 1.95, 0.14, 32, 6);
  chase(arc(0, 7.85, 1.65, 1.65, 24, 0, TAU).map(([x, y]) => [x, y, 0.5]), 0.38);
  neon(arc(0, 7.85, 2.25, 2.25, 32, 0, TAU).map(([x, y]) => [x, y, 0.4]), PINK, 0.06);
  K.push(0, 7.85, 0.55); rocketR(K, 1.35, 0.12, 0xff3040, CFX.pulse); K.pop();
  enamel(K, PLUM); block(K, 0, 11.2, 4.6, 1.2, 0.1, 0.3);
  C.text('', 0, 11.2, 0.42, 4.4, 1.05, neonArt('ROCKET', '#ffd0d0', '#ff2030', { bg2: '#5a0a18' }), 128);
  L.here(() => { for (let i = 0; i < 5; i++) { L.set(AMBER, i, LIGHT.chase, 6, 0); L.box((i - 2) * 0.5, 12.8, 0.36, 0.22, 0.9 - Math.abs(i - 2) * 0.2, 0.1, { b: 0 }); } });
  brass(K, GOLD); K.lathe(0, 13.6, -1.4, [[0.9, 0], [0.7, 0.4], [0.3, 0.6], [0.15, 1.6], [0.3, 1.7]], 12);
  C.spin(0, 16.9, -1.4, [0, 1, 0], 1.1, (S) => coin(S, 1.6));

  // upper front: neon stars and slot reels
  for (const s of [-1, 1]) {
    const x = s * 6.2;
    enamel(K, PLUM); block(K, x, 6.0, 3.4, 1.9, 0.1);
    brass(K, GOLD); moulding(K, rectPts(x, 6.0, 3.4, 1.9, 0).map(([a, q]) => [a, q]), 0.12, 0.16);
    for (let j = 0; j < 3; j++) {
      const rx = x + (j - 1) * 1.05;
      K.mat(0xfff4e0, 'plain', CFX.lamp); K.k = 0.7;
      K.grid(1, 6, (u, v) => [rx + (u - 0.5) * 0.9, 5.25 + v * 1.5, 0.12 + Math.sin(v * Math.PI) * 0.18]);
      const kind = (j + (s > 0 ? 1 : 0)) % 3;
      K.push(rx, 6.0, 0.31);
      if (s < 0 || kind === 0) { K.mat(0xe0203a, 'plain', CFX.lamp); K.extrude([[-0.28, 0.4], [0.3, 0.4], [0.3, 0.25], [0.02, -0.42], [-0.18, -0.42], [0.08, 0.22], [-0.28, 0.22]], 0, 0.04, { b: 0, back: false }); }
      else if (kind === 1) { K.mat(0xe0203a, 'plain', FX.gloss); K.ball(-0.14, -0.15, 0.03, 0.15, 0.15, 0.06, 8, 6); K.ball(0.16, -0.2, 0.03, 0.15, 0.15, 0.06, 8, 6); K.mat(0x30a040); strip(K, -0.14, 0, 0.08, 0.38, 0.05, 0.03); strip(K, 0.16, -0.05, 0.08, 0.38, 0.05, 0.03); }
      else c.ballBadge(K, 0, 0, 0, 0.28, { rim: false, d: 0.05 });
      K.pop();
    }
    // rooftop star
    brass(K, GOLD); K.cyl(x, H + 0.5, -0.6, 0.08, 0.08, 1.6, 6);
    C.spin(x, H + 2.9, -0.6, [0, 0, 1], s * 0.8, (S) => { brass(S, GOLD); S.extrude(star(1.1), -0.12, 0.12, { b: 0.05 }); S.mat(s < 0 ? PINK : CYAN, 'plain', CFX.pulse); S.extrude(star(0.7), -0.16, 0.16, { b: 0 }); });
  }
  // blade sign on the corner
  K.push(hw - 1.0, 0, -1.0, 0.75);
  brass(K, GOLD); for (const y of [5.2, 8.8]) K.box(0, y, 0.6, 0.12, 0.12, 1.4, { b: 0 });
  enamel(K, DEEP); K.box(0, 7.0, 1.75, 0.4, 5.0, 1.3, { b: 0.06 });
  for (const s of [-1, 1]) {
    K.push(s * 0.2, 7.0, 1.75, s * HP);
    C.text('', 0, 0, 0.02, 1.05, 4.6, bladeArt('SLOTS', '#fff6c8', '#ff8a20'), 384);
    chase(rectPts(0, 0, 1.3, 5.0, 0.04), 0.4, BULB, LIGHT.chase, 0.07);
    K.pop();
  }
  brass(K, GOLD); K.lathe(0, 9.5, 1.75, [[0.3, 0], [0.1, 0.3], [0.2, 0.5], [0, 0.9]], 8);
  K.pop();
  K.pop();

  // rear billboard facing the plaza
  K.push(0, H + 0.3, -hd + 1.2, Math.PI);
  iron(K); for (const x of [-4, 0, 4]) { K.box(x, 1.2, -0.3, 0.2, 2.4, 0.2, { b: 0 }); K.beam([x, 0, -1.8], [x, 3.5, -0.3], 0.12, 0.12, { b: 0 }); }
  enamel(K, DEEP); K.box(0, 2.9, 0, 11, 3.0, 0.4, { b: 0.06 });
  C.text('', 0, 2.9, 0.22, 10.2, 2.3, neonArt('GAME CORNER', '#fff6c8', '#ff2a6a'), 160);
  chase(rectPts(0, 2.9, 10.7, 2.7, 0.26), 0.45, BULB, LIGHT.chase, 0.1);
  K.push(0, 5.6, 0); brass(K, GOLD); K.push(0, 0, 0, 0, HP); K.cyl(0, -0.15, 0, 1.3, 1.3, 0.3, 24, { bottom: true }); K.pop(); rocketR(K, 1.1, 0.22, 0xff3040, CFX.pulse); K.pop();
  K.pop();
  // rooftop vents
  for (const s of [-1, 1]) { K.mat(0x8a8494, 'plain', FX.gloss); K.box(s * 6.5, H + 0.8, -0.5, 1.6, 1.0, 1.2, { b: 0.05 }); K.cyl(s * 6.5, H + 1.3, -0.5, 0.4, 0.4, 0.3, 10); }
  K.pop();

  // red carpet and velvet ropes, inside the footprint
  const fz = zc + hd;
  stoop(K, fz - 0.4, E, 4.2, { col: 0x4a3448, mat: 0xd02038, runner: true, edge: GOLD, mw: 2.8, out: 0.5 });
  for (const s of [-1, 1]) {
    const x = s * 2.5;
    for (const z of [fz + 0.4, E - 0.15]) { brass(K, GOLD); K.lathe(x, 0, z, [[0.18, 0], [0.16, 0.06], [0.04, 0.12], [0.04, 0.95], [0.08, 1.0], [0.07, 1.08], [0, 1.12]], 8); }
    K.mat(0xc01838, 'cloth'); K.tube(curve([[x, 0.95, fz + 0.4], [x, 0.7, (fz + 0.4 + E) / 2], [x, 0.95, E - 0.15]], 6), 0.04, 5);
    // gilded planters with clipped balls: a token nod to the garden city
    brass(K, GOLD); K.lathe(s * 5.6, 0, fz + 0.75, [[0.3, 0], [0.45, 0.6], [0.5, 0.7], [0, 0.68]], 12);
    K.mat(0x3c8a48, 'leaf', FX.leaf); K.ball(s * 5.6, 1.15, fz + 0.75, 0.5, 0.5, 0.5, 10, 7, { wob: 0.08 });
    L.here(() => { for (let i = 0; i < 10; i++) { const a = i * 2.4, e = -0.4 + i * 0.18; L.set(RAINBOW[i % 7], i, LIGHT.blink, 0.8, 0); L.ball(s * 5.6 + Math.cos(a) * Math.cos(e) * 0.52, 1.15 + Math.sin(e) * 0.52, fz + 0.75 + Math.sin(a) * Math.cos(e) * 0.52, 0.05, 0.05, 0.05, 5, 3); } });
  }
  L.finish('light');
  return 12;
}

function cabinet(K, x, y, z, col, k) {
  enamel(K, col);
  K.push(x, y, z, -HP);
  K.extrude([[-0.3, 0], [0.3, 0], [0.3, 0.9], [0.4, 1.0], [0.15, 1.1], [0.05, 1.7], [0.25, 1.8], [0.25, 2.15], [-0.3, 2.15]], -0.38, 0.38, { b: 0.02 });
  K.pop();
  K.mat([0x60f0ff, 0xffe060, 0x80ff90, 0xff80d0][k % 4], 'plain', CFX.lamp);
  K.face([[x - 0.3, y + 1.15, z + 0.16], [x + 0.3, y + 1.15, z + 0.16], [x + 0.3, y + 1.65, z + 0.08], [x - 0.3, y + 1.65, z + 0.08]], [0, 0.2, 1]);
  K.mat(0xfff0c0, 'plain', CFX.lamp); quadXY(K, x - 0.32, y + 1.86, x + 0.32, y + 2.08, z + 0.26);
  K.mat(0x202030); K.rod([x - 0.12, y + 1.03, z + 0.3], [x - 0.12, y + 1.18, z + 0.3], 0.015, 0.015, 4);
  K.mat(0xff3030, 'plain', FX.gloss); K.ball(x - 0.12, y + 1.2, z + 0.3, 0.05, 0.05, 0.05, 6, 4);
}
