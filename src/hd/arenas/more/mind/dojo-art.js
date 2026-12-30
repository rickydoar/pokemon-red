import { Atlas, stroke, enso, tomoe, mottle, disc, vgrad, inkPeaks, branch } from './paint.js';
import { floorMat, gl } from './kit.js';

// Painted screens, scrolls, banners and the fighting floor of the dojo.

// Silhouettes of students cast on the paper.
function figure(g, x, y, s, pose, col = 'rgba(70,30,20,0.55)') {
  g.save(); g.translate(x, y); g.scale(s, s);
  g.fillStyle = g.strokeStyle = col; g.lineCap = g.lineJoin = 'round';
  const limb = (w, ...p) => { g.lineWidth = w; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
  g.beginPath();
  if (pose === 0) { // seated in meditation
    g.ellipse(0, -18, 62, 20, 0, 0, 6.3); g.moveTo(-34, -20); g.quadraticCurveTo(-40, -95, 0, -100); g.quadraticCurveTo(40, -95, 34, -20); g.fill();
    disc(g, 0, -118, 20, col); disc(g, 0, -142, 9, col);
  } else if (pose === 1) { // punching stance
    limb(20, -10, -80, -45, -45, -62, 0); limb(20, 10, -80, 45, -50, 50, 0);
    limb(38, 0, -85, 8, -135); limb(14, 10, -132, 50, -132, 88, -134); limb(14, 0, -130, -28, -105, -5, -100);
    disc(g, 12, -172, 19, col); limb(5, 0, -178, -30, -172, -48, -180);
  } else if (pose === 2) { // high kick
    limb(20, 0, -85, -10, -45, -15, 0); limb(20, 5, -88, 50, -115, 95, -150);
    limb(36, 0, -90, -25, -135); limb(13, -22, -130, 15, -125, 30, -150); limb(13, -28, -130, -60, -110, -75, -125);
    disc(g, -36, -170, 19, col);
  } else { // staff guard
    limb(20, -8, -80, -35, -40, -45, 0); limb(20, 8, -80, 40, -45, 55, 0);
    limb(38, 0, -85, 0, -135); limb(14, 5, -130, 35, -110, 50, -125); limb(14, -5, -130, 10, -100, 25, -95);
    limb(7, -10, -50, 95, -185); disc(g, 2, -172, 19, col);
  }
  g.restore();
}

function paper(g, w, h, R, warm = ['#e8a860', '#ffd890', '#f0b068']) {
  vgrad(g, w, h, warm);
  const gr = g.createRadialGradient(w / 2, h * 0.55, 5, w / 2, h * 0.55, h * 0.6); gr.addColorStop(0, 'rgba(255,250,220,0.7)'); gr.addColorStop(1, 'rgba(255,250,220,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  mottle(g, w, h, R, 30, 0.03);
}
function lattice(g, w, h, nx, ny, col = '#3a2428', t = 5) {
  g.fillStyle = col;
  for (let i = 1; i < nx; i++) g.fillRect((i / nx) * w - t / 2, 0, t, h);
  for (let j = 1; j < ny; j++) g.fillRect(0, (j / ny) * h - t / 2, w, t);
  g.strokeStyle = col; g.lineWidth = t * 2; g.strokeRect(0, 0, w, h);
}

export function dojoArt() {
  const A = new Atlas(2048, 2048), art = { A };
  // wide painted screens for the alcoves
  art.screen = [
    A.add(1000, 420, (g, w, h, R) => { // gold-leaf pine and moon
      vgrad(g, w, h, ['#c89a48', '#e8c070', '#c09040']); mottle(g, w, h, R, 80, 0.06);
      disc(g, 700, 130, 85, '#c8402e');
      inkPeaks(g, w, 330, 200, R, 'rgba(60,70,110,0.55)', 4); inkPeaks(g, w, 400, 130, R, 'rgba(40,50,80,0.8)', 3);
      branch(g, [[-10, 380], [120, 300], [200, 310], [300, 200], [420, 170], [520, 110]], 34, R, { s: 1.7 });
      g.fillStyle = 'rgba(250,220,140,0.85)'; for (const [x, y, l] of [[80, 70, 300], [560, 300, 380], [300, 380, 300], [760, 60, 220]]) { g.beginPath(); g.roundRect(x, y, l, 26, 13); g.fill(); }
      for (let i = 1; i < 4; i++) { g.fillStyle = 'rgba(60,30,20,0.6)'; g.fillRect(i * 250 - 3, 0, 6, h); }
    }),
    A.add(1000, 420, (g, w, h, R) => { // ink mountains and plum blossom
      vgrad(g, w, h, ['#e8dcc4', '#d8ccb8']); mottle(g, w, h, R, 60, 0.04);
      disc(g, 260, 110, 60, '#b8a8d8');
      inkPeaks(g, w, 250, 190, R, 'rgba(90,90,130,0.5)', 4); inkPeaks(g, w, 320, 170, R, 'rgba(50,50,80,0.7)', 3); inkPeaks(g, w, 410, 120, R, 'rgba(25,25,45,0.9)', 3);
      branch(g, [[1010, 60], [880, 110], [800, 90], [700, 180], [600, 200], [540, 270]], 26, R, { s: 1.3, blossom: true, leaf: '#e88aa8', leaf2: '#f4b8c8' });
      for (let i = 1; i < 4; i++) { g.fillStyle = 'rgba(40,30,30,0.6)'; g.fillRect(i * 250 - 3, 0, 6, h); }
    }),
  ];
  const W = 200, H = 340;
  art.shoji = A.add(W, H, (g, w, h, R) => { paper(g, w, h, R); lattice(g, w, h, 3, 6); });
  art.cool = A.add(W, H, (g, w, h, R) => { paper(g, w, h, R, ['#6a70b0', '#a8b0e0', '#7880c0']); lattice(g, w, h, 3, 6, '#26243c'); });
  art.violet = A.add(W, H, (g, w, h, R) => { paper(g, w, h, R, ['#7a48b0', '#c090f0', '#8a58c0']); lattice(g, w, h, 3, 6, '#2a1c3c'); });
  art.figures = [0, 1, 2, 3].map((p) => A.add(W, H, (g, w, h, R) => {
    paper(g, w, h, R); g.filter = 'blur(3px)'; figure(g, p === 0 ? 100 : p === 2 ? 90 : 85, 330, 1.15, p); g.filter = 'none'; lattice(g, w, h, 3, 6);
  }));
  art.bamboo = A.add(W, H, (g, w, h, R) => {
    paper(g, w, h, R); g.filter = 'blur(2px)';
    for (const x of [50, 130]) { stroke(g, [[x, 350], [x + 8, 170], [x + 20, -10]], 12, 9, 'rgba(70,40,20,0.5)'); for (let i = 0; i < 9; i++) { const y = 40 + i * 32, d = i % 2 ? 1 : -1; stroke(g, [[x + 12, y], [x + 12 + d * 25, y - 8], [x + 12 + d * 50, y + 10]], 9, 1, 'rgba(70,40,20,0.45)'); } }
    g.filter = 'none'; lattice(g, w, h, 3, 6);
  });
  // transom fretwork
  art.ranma = A.add(480, 110, (g, w, h, R) => {
    paper(g, w, h, R); g.strokeStyle = '#3a2428'; g.lineWidth = 5;
    for (let x = -55; x < w + 55; x += 55) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 110, h); g.moveTo(x + 110, 0); g.lineTo(x, h); g.stroke(); }
    g.lineWidth = 12; g.strokeRect(0, 0, w, h);
  });
  // hanging scrolls
  const scroll = (fn) => A.add(180, 420, (g, w, h, R) => {
    g.fillStyle = '#3c3a6a'; g.fillRect(-4, -4, w + 8, h + 8); g.fillStyle = '#b89048'; g.fillRect(14, 50, w - 28, h - 90);
    g.save(); g.translate(20, 56); g.beginPath(); g.rect(0, 0, w - 40, h - 102); g.clip();
    g.fillStyle = '#ece2cc'; g.fillRect(0, 0, w, h); mottle(g, w - 40, h - 100, R, 20, 0.04); fn(g, w - 40, h - 102, R);
    g.fillStyle = '#c03a2c'; g.fillRect(w - 72, h - 140, 20, 20); g.restore();
  });
  art.scrolls = [
    scroll((g, w, h) => { enso(g, w / 2, h * 0.42, 46, 20); stroke(g, [[40, 230], [70, 222], [104, 232]], 12, 3); }),
    scroll((g, w, h, R) => { disc(g, 90, 70, 26, '#c8402e'); inkPeaks(g, w, 200, 130, R, 'rgba(60,60,80,0.6)', 2); inkPeaks(g, w, 280, 110, R, 'rgba(30,30,45,0.9)', 2); }),
    scroll((g, w, h) => { stroke(g, [[50, 320], [56, 160], [66, 0]], 11, 8, '#2a3a30'); for (let i = 0; i < 12; i++) { const y = 30 + i * 22, d = i % 3 ? 1 : -1; stroke(g, [[58, y], [58 + d * 25, y + 4], [58 + d * 48, y + 26]], 10, 1, '#2a3a30'); } }),
    scroll((g, w, h) => { stroke(g, [[30, 70], [70, 60], [112, 66]], 18, 8); stroke(g, [[72, 30], [70, 120], [66, 250], [50, 270]], 20, 6); stroke(g, [[40, 130], [100, 125]], 14, 8); stroke(g, [[68, 150], [45, 200], [25, 225]], 14, 3); stroke(g, [[72, 155], [95, 195], [118, 215]], 14, 4); }),
  ];
  // banners
  const banner = (bg, fg, trim, mark) => A.add(140, 500, (g, w, h, R) => {
    g.fillStyle = bg; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w, h); g.lineTo(w / 2, h - 40); g.lineTo(0, h); g.fill();
    g.save(); g.clip(); mottle(g, w, h, R, 30, 0.05);
    g.fillStyle = trim; g.fillRect(0, 0, w, 26); g.fillRect(0, 36, w, 6); g.fillRect(8, 0, 5, h); g.fillRect(w - 13, 0, 5, h);
    for (let i = 0; i < 3; i++) { g.beginPath(); const y = 380 + i * 22; g.moveTo(0, y + 20); g.lineTo(w / 2, y - 10); g.lineTo(w, y + 20); g.lineTo(w, y + 30); g.lineTo(w / 2, y); g.lineTo(0, y + 30); g.fill(); }
    g.restore(); mark(g, w / 2, 140, fg);
  }, true);
  const ringMark = (g, x, y, c) => { g.strokeStyle = c; g.lineWidth = 7; g.beginPath(); g.arc(x, y, 48, 0, 6.3); g.stroke(); tomoe(g, x, y, 38, c); };
  const moonMark = (g, x, y, c) => { disc(g, x, y, 46, c); };
  art.banners = [
    banner('#5a2a90', '#f0e4ff', '#e0b050', (g, x, y, c) => { ringMark(g, x, y, c); for (let i = 0; i < 3; i++) { g.save(); g.translate(x, y + 100 + i * 42); g.rotate(0.785); g.fillStyle = c; g.fillRect(-11, -11, 22, 22); g.restore(); } }),
    banner('#a82c30', '#fff0d8', '#2a2030', (g, x, y, c) => { enso(g, x, y, 40, 16, c); stroke(g, [[x, y + 80], [x + 4, y + 140], [x - 2, y + 210]], 18, 5, c); stroke(g, [[x - 30, y + 120], [x + 30, y + 115]], 14, 6, c); }),
    banner('#2c3270', '#f4ecd8', '#e0b050', (g, x, y, c) => { moonMark(g, x, y, c); disc(g, x + 18, y - 10, 40, '#2c3270'); for (let i = 0; i < 4; i++) stroke(g, [[x - 35, y + 100 + i * 30], [x, y + 90 + i * 30], [x + 35, y + 100 + i * 30]], 9, 3, c); }),
  ];
  // split entrance curtain
  art.noren = A.add(600, 200, (g, w, h, R) => {
    g.fillStyle = '#3a2c78'; for (let i = 0; i < 5; i++) g.fillRect(i * 120 + 3, 0, 114, h);
    g.fillRect(0, 0, w, 30); g.save(); g.globalCompositeOperation = 'source-atop';
    mottle(g, w, h, R, 30, 0.05); g.fillStyle = '#e8e0f0'; g.fillRect(0, 165, w, 8);
    g.strokeStyle = '#f0e8ff'; g.lineWidth = 8; g.beginPath(); g.arc(300, 95, 58, 0, 6.3); g.stroke(); tomoe(g, 300, 95, 46, '#f0e8ff');
    for (const x of [60, 540]) { g.save(); g.translate(x, 95); g.rotate(0.785); g.fillStyle = '#e0b050'; g.fillRect(-16, -16, 32, 32); g.restore(); }
    g.restore();
  }, true);
  art.drum = A.add(256, 256, (g) => { disc(g, 128, 128, 126, '#e8d8b8'); disc(g, 128, 128, 112, '#d8c4a0'); tomoe(g, 128, 128, 92, '#a82c30'); }, true);
  art.crest = A.add(256, 256, (g) => { disc(g, 128, 128, 126, '#2a2040'); disc(g, 128, 128, 108, '#4a2c80'); tomoe(g, 128, 128, 92, '#f0c060'); }, true);
  return art;
}

/** Polished boards ringed by woven mats, inside an octagon of half-width `half`. */
export function dojoFloor(L, refl, half) {
  return floorMat(L, 'dojo-floor', {
    refl,
    fhead: /* glsl */`
      float octD(vec2 p){ p = abs(p); return max(max(p.x,p.y), (p.x+p.y)*.70711); }
    `,
    outc: /* glsl */`
      vec2 p = vHdW.xz, q = frame(p);
      vec3 toC = cameraPosition-vHdW; float dist = length(toC); vec3 V = toC/max(dist,1e-4);
      float w = max(length(fwidth(p))*.7, .002);
      float r = length(p), od = octD(q);
      vec4 n1 = texture2D(uNoise, p*.05);

      // long boards running toward the gate
      float bw = .7, bi = floor(q.x/bw), bh = hdHash(vec2(bi, 3.1));
      float bl = 5.+bh*4., bz = q.y/bl + bh*7., bj = floor(bz), h2 = hdHash(vec2(bi, bj));
      vec2 bf = vec2(fract(q.x/bw), fract(bz));
      float grain = texture2D(uNoise, vec2(q.x*1.1+h2*9., q.y*.06+h2)).r*.6 + texture2D(uNoise, vec2(q.x*2.6+h2, q.y*.2)).a*.4;
      vec3 alb = mix(${gl(0x84584a)}, ${gl(0x946650)}, h2)*(.88+.24*grain);
      float seam = min(min(bf.x,1.-bf.x)*bw, min(bf.y,1.-bf.y)*bl);
      float fade = 1.-smoothstep(.05,.25,w);
      alb *= 1.-.4*(1.-aa(.014,seam,w))*fade;
      alb *= 1.+.08*(1.-smoothstep(0.,.08,seam))*fade;
      float shine = .7+.4*h2;

      // border inlay
      float edge = aa(${(half - 1.1).toFixed(2)}, od, w);
      alb = mix(alb, ${gl(0x40303e)}*(.9+.2*grain), edge);
      float gild = band(od, ${(half - 1.3).toFixed(2)}, ${(half - 1.18).toFixed(2)}, w);

      // woven mats laid in a ring around the fighting ground
      float ra0 = atan(p.x,p.y);
      float inC = band(r, 8.4, 10.6, w);
      if (inC > 0.) {
        float seg = ra0/6.2832*20., si = floor(seg), sf = fract(seg);
        float mh = hdHash(vec2(si, 5.));
        float arc = min(sf,1.-sf)*6.2832*r/20.;
        float weave = sin(ra0*900.)*.5+.5, wf = 1.-smoothstep(.012,.05,w);
        float fib = texture2D(uNoise, vec2(ra0*.4+mh, r*1.4)).a;
        vec3 t = mix(${gl(0xbca070)}, ${gl(0xa48c64)}, mh)*(.92+.14*fib)*(1.-.07*weave*wf);
        float heri = 1.-aa(.08, min(arc, min(r-8.4, 10.6-r)-.1), w);
        t = mix(t, ${gl(0x4a3c70)}, heri*.75);
        alb = mix(alb, t, inC);
        shine = mix(shine, .1, inC);
      }
      // centre medallion of pale inlaid wood with a brushed circle and crest
      float med = 1.-aa(4.3, r, w);
      alb = mix(alb, mix(${gl(0xb08a68)}, ${gl(0xc09a74)}, h2)*(.9+.2*grain), med*.85);
      float u = fract((ra0+2.4)/6.2832);
      float br = texture2D(uNoise, vec2(u*1.2, r*2.2)).r;
      float th = mix(.5,.1,pow(u,.8))*smoothstep(0.,.03,u)*(1.-smoothstep(.84,.92,u));
      float rr = 3.3+.1*sin(u*5.);
      float ink = (1.-aa(th, abs(r-rr)+(br-.5)*.2, w+.01))*step(.001,th);
      ink *= mix(1., smoothstep(.3,.5,br+(1.-u)*.6), .8);
      alb = mix(alb, ${gl(0x2c2438)}, ink*.8);
      float sun = (1.-aa(1.3, r+(br-.5)*.12, w))*(1.-band(r, .95, 1.05, w)*.8);
      alb = mix(alb, ${gl(0xa8403c)}, sun*.8);
      alb = mix(alb, ${gl(0x4a3440)}, max(band(r, 4.3, 4.5, w), max(band(r, 8.2, 8.4, w), band(r, 10.6, 10.8, w))));
      gild = max(gild, max(band(r, 4.5, 4.58, w), band(r, 10.8, 10.88, w)));
      // halfway line
      alb = mix(alb, ${gl(0xa83a3a)}, (1.-aa(.08, abs(p.y), w))*band(r, 4.58, 8.2, w)*.6);
      alb = mix(alb, ${gl(0xd8a850)}, gild);

      // a pool of moonlight on the fighters
      float spot = 1.-smoothstep(8., 18., length(p*vec2(1.2,.85))+(n1.r-.5)*4.);
      float sh = hdShadow*mix(.5, 1., spot);
      vec3 col = alb*(uAmbSky*1.0 + uSunCol*.95*sh + lamps(vHdW)*.9 + wExtra*.8);
      float fres = pow(1.-max(V.y,0.), 4.);
      vec2 off = vec2((grain-.5)*.02 + (h2-.5)*.006, (grain-.5)*.06);
      vec3 rc = mirror(off*.6, 2.2, mix(uEnvLo, uEnv, .6));
      col = mix(col, rc, clamp((.05+fres*.55)*shine, 0., .42)*(1.-inC*.85)*(1.-med*.5));
      col += rc*.05*shine*(1.-inC);
      float pu = pulseAt(p);
      col += vec3(.5,.2,1.)*pu*(.1+1.2*gild);
      col += vec3(.9,.6,.25)*gild*(.06+uExcite*.5);
      outgoingLight = hazeAt(max(col,0.), vHdW);
    `,
  });
}
