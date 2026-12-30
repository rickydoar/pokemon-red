import * as THREE from 'three';
import { damp } from '../../../../core.js';
import { U, POST, toon } from '../../../shared.js';

/** Excitement shared by crowd, flames and inlays. */
export function mood(A, F, floor, extra) {
  let ex = 0;
  A.cheer = (v = 1) => { ex = Math.max(ex, Math.min(1.5, +v || 1)); if (v >= 0.9) floor.pulse(0, 0, v); };
  A.updaters.push((dt, t, cam) => {
    dt = dt > 0 ? dt : 0;
    if (U.uWave.value.w > 0 || POST.impact > 0.2 || U.uDim.value > 0.3) ex = Math.max(ex, 0.8);
    ex = damp(ex, 0, 0.5, dt);
    F.uExcite.value = damp(F.uExcite.value, ex, 4, dt);
    floor.update(dt);
    extra?.(dt, t, cam);
  });
}

let fonts;
function loadFonts() {
  if (fonts) return fonts;
  if (!document.fonts || !window.FontFace) return (fonts = Promise.resolve());
  fonts = Promise.all([['League Serif', 'cormorant-garamond-latin-wght-normal', '300 700', 'normal'], ['League Punch', 'barlow-condensed-latin-800-italic', '800', 'italic']].map(([fam, file, weight, style]) => {
    const f = new FontFace(fam, `url(${import.meta.env.BASE_URL}hd/fonts/${file}.woff2)`, { weight, style });
    document.fonts.add(f); return f.load().catch(() => null);
  }));
  return fonts;
}

/** Inscribed plaque. */
export function plaque(text, w, { bg = '#1e1c52', punch = false, gain = 1 } = {}) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 160;
  const g = c.getContext('2d'), tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const draw = () => {
    g.fillStyle = bg; g.fillRect(0, 0, 1024, 160);
    g.strokeStyle = '#e0aa48'; g.lineWidth = 7; g.strokeRect(9, 9, 1006, 142); g.lineWidth = 2; g.strokeRect(20, 20, 984, 120);
    const font = (s) => (punch ? `italic 800 ${s}px "League Punch", "Arial Narrow", Impact, sans-serif` : `700 ${s}px "League Serif", Georgia, "DejaVu Serif", serif`);
    if ('letterSpacing' in g) g.letterSpacing = punch ? '6px' : '14px';
    g.font = font(112); const tw = g.measureText(text).width; if (tw > 900) g.font = font(Math.floor((112 * 900) / tw));
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(0,0,0,.6)'; g.fillText(text, 518, 90);
    const gr = g.createLinearGradient(0, 40, 0, 125); gr.addColorStop(0, '#fff4c8'); gr.addColorStop(1, '#e8a840');
    g.fillStyle = gr; g.fillText(text, 515, 86);
    tex.needsUpdate = true;
  };
  draw(); loadFonts().then(draw);
  return new THREE.Mesh(new THREE.PlaneGeometry(w, (w * 160) / 1024), toon({ map: tex, key: 'lg-plaque', uniforms: { uG: { value: gain } }, fhead: 'uniform float uG;', outc: 'outgoingLight = max(outgoingLight, diffuseColor.rgb*uG);' }));
}
