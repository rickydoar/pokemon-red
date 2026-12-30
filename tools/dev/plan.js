import { buildOverworld } from '/src/world.js';
import * as G from '/src/hd/world/geo.js';
import * as SL from '/src/hd/layout.js';
import { probeWorld } from '/src/hd/world/index.js';
import { NPCS } from '/src/story.js';
import { TRAILS } from '/src/explore/trails.js';

// Top-down planning map: walkable ground, paths, trees, colliders (black), tall meshes (magenta), NPCs and trails.
export default async () => {
  await G.preloadWorld(); let items = [];
  probeWorld({ dressed(F, it) { items = it.map((i) => [i.kind, i.x, i.z, i.s]); } });
  const A = buildOverworld(), meshes = [];
  A.scene.updateMatrixWorld(true);
  A.scene.traverse((o) => { if (o.parent?.name === 'terrain' || o.name === 'terrain') return; if (o.isMesh && o.geometry && !o.isInstancedMesh) { o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld); if (b.max.x - b.min.x < 40 && b.max.z - b.min.z < 40 && b.max.y - b.min.y > 2.5) meshes.push(b); } });
  window.draw = ([x0, z0, x1, z1], s) => {
    const c = document.createElement('canvas'); c.width = (x1 - x0) * s; c.height = (z1 - z0) * s; const g = c.getContext('2d');
    const X = (x) => (x - x0) * s, Z = (z) => (z - z0) * s, H = A.ground, L = (x, z) => (z > 52 && Math.abs(x) < 108 ? SL : G);
    for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) {
      const h = H(x, z), w = A.inside(x, z), l = L(x, z); let col;
      if (h < -0.9) col = [60, 120, 210];
      else {
        const sh = 0.75 + Math.max(-0.4, Math.min(0.4, (H(x + 1, z) - h) * 0.5)) + Math.min(0.5, h / 60);
        col = w ? [120, 190, 90] : h > 8 ? [130, 120, 110] : [70, 100, 60];
        if (l.tallAt(x, z) > 0.5) col = [50, 130, 50];
        if (l.pathDist(x, z) < 0) col = [220, 190, 140];
        col = col.map((v) => v * sh);
      }
      g.fillStyle = `rgb(${col})`; g.fillRect(X(x), Z(z), s + 1, s + 1);
    }
    for (const [k, x, z, sc] of items) {
      const r = { great: 4, ancient: 4, canopy: 1.5, cliff: 4, spire: 2.5, boulder: 1.5, rock: 1 }[k] || (/tree|pine|willow|birch|maple|autumn$|ginkgo|blossom/.test(k) ? 1 : 0);
      if (!r) continue; g.fillStyle = /cliff|spire|boulder|rock/.test(k) ? '#555' : r > 3 ? '#a00' : 'rgba(0,50,0,.7)';
      g.beginPath(); g.arc(X(x), Z(z), r * sc * s, 0, 7); g.fill();
    }
    g.strokeStyle = '#f0f'; g.lineWidth = 1;
    for (const b of meshes) g.strokeRect(X(b.min.x), Z(b.min.z), (b.max.x - b.min.x) * s, (b.max.z - b.min.z) * s);
    g.fillStyle = '#000';
    for (const q of A.cols) { g.beginPath(); if (q.r) g.arc(X(q.x), Z(q.z), q.r * s, 0, 7); else { g.save(); g.translate(X(q.x), Z(q.z)); g.rotate(-q.ry); g.rect(-q.hw * s, -q.hd * s, q.hw * 2 * s, q.hd * 2 * s); g.restore(); } g.fill(); }
    g.strokeStyle = 'rgba(255,255,255,.25)'; g.fillStyle = '#fff'; g.font = '11px sans-serif';
    for (let x = Math.ceil(x0 / 20) * 20; x < x1; x += 20) { g.beginPath(); g.moveTo(X(x), 0); g.lineTo(X(x), c.height); g.stroke(); g.fillText(x, X(x) + 2, 11); }
    for (let z = Math.ceil(z0 / 20) * 20; z < z1; z += 20) { g.beginPath(); g.moveTo(0, Z(z)); g.lineTo(c.width, Z(z)); g.stroke(); g.fillText(z, 2, Z(z) - 2); }
    g.strokeStyle = 'rgba(255,255,255,.7)';
    for (const t of TRAILS) { g.beginPath(); t.pts.forEach((p, i) => (i ? g.lineTo(X(p[0]), Z(p[1])) : g.moveTo(X(p[0]), Z(p[1])))); g.stroke(); const m = t.pts[t.pts.length >> 1]; g.fillStyle = '#fff'; g.fillText(t.id, X(m[0]) + 4, Z(m[1])); }
    for (const n of NPCS) if (n.area === 'world') { g.fillStyle = n.prop === 'find' ? '#0ff' : n.trainer ? '#f66' : '#ff0'; g.fillRect(X(n.x) - 3, Z(n.z) - 3, 6, 6); g.fillText(n.id, X(n.x) + 5, Z(n.z) + 4); }
    return c.toDataURL('image/png');
  };
};
