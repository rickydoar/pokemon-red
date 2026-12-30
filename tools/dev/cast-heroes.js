// Preview hero characters: ?s=cast-heroes&looks=surge,erika[&indoor]
// lab.view(angle, zoom, focus) turns the cast; lab.pose(name, t) freezes a clip; lab.stats(looks) reports triangles.
// lab.sheet(looks, views, cols, w, h) returns a contact sheet as a JPEG data URL. Views: front three side back face battle ready throw taunt defeat cheer walk.
import { makeHDHuman } from '/src/hd/humans.js';

const NAMES = { surge: 'Lt. Surge', erika: 'Erika', koga: 'Koga', sabrina: 'Sabrina', blaine: 'Blaine', giovanni: 'Giovanni', lorelei: 'Lorelei', bruno: 'Bruno', agatha: 'Agatha', lance: 'Lance', fuji: 'Mr. Fuji', captain: 'S.S. Anne Captain', president: 'Silph Co. President', safariman: 'Safari Zone Warden', brock: 'Brock', misty: 'Misty' };
// [label, angle, clip, seconds, zoom, focus]
const VIEWS = {
  front: [0, null, 0, 1, 0.5], three: [0.65, null, 0, 1, 0.5], side: [1.57, null, 0, 1, 0.5], back: [2.6, null, 0, 1, 0.5],
  face: [0.35, null, 0, 2.5, 0.86], battle: [-0.55, 'command', 0.7, 0.95, 0.5], ready: [0.5, 'ready', 0.8, 1, 0.5],
  throw: [0.6, 'throw', 0.34, 0.95, 0.5], taunt: [0.4, 'taunt', 0.9, 1, 0.5], defeat: [0.6, 'defeat', 1.6, 1, 0.4], cheer: [0.3, 'cheer', 0.6, 0.9, 0.55], walk: [1.2, 'walk', 1.3, 1, 0.5],
};
// Pose shown in the battle view for each hero.
const SIGNATURE = { surge: ['command', 0.7], erika: ['command', 0.7], koga: ['ready', 0.8], sabrina: ['command', 0.7], blaine: ['taunt', 0.9], giovanni: ['taunt', 0.9], lorelei: ['command', 0.7], bruno: ['ready', 0.8], agatha: ['command', 0.7], lance: ['command', 0.7], fuji: ['give', 0.8], captain: ['salute', 0.7], president: ['shrug', 0.7], safariman: ['laugh', 0.8] };

export default async (lab) => {
  const { THREE, camera } = lab;
  if (lab.q.has('indoor')) lab.indoor({ background: 0x8a90a4 }); else lab.sky();
  lab.ground(lab.q.has('indoor') ? 0x70768a : 0x7d9a50);
  // Keep the camera on the sunlit side and turn the character instead.
  const base = 0.75;
  let cast = [];
  const clear = () => { for (const h of cast) h.dispose(); cast = lab.cast = []; };
  const spawn = (name, x = 0) => {
    const h = makeHDHuman(name);
    if (!h || (name !== 'red' && name !== 'blue' && !h.look.cast)) throw new Error('look failed to build: ' + name);
    h.auto = false; h.blink = 0; h.obj.position.x = x; lab.scene.add(h.obj); cast.push(h);
    return h;
  };
  const settle = (h, sec) => { for (let t = 0; t < sec; t += 1 / 30) h.update(1 / 30); };
  const aim = (h, a) => {
    h.obj.rotation.y = base - a;
    const p = h.obj.position;
    h.lookAt = new THREE.Vector3(p.x + Math.sin(h.obj.rotation.y) * 5, 1.4, p.z + Math.cos(h.obj.rotation.y) * 5);
  };
  lab.view = (a = 0.5, zoom = 1, focus = 0.5, h = cast[0]) => {
    for (const c of cast) aim(c, a);
    const H = Math.max(1.6, h.height) * 1.12, d = (H * 2.2) / zoom, y = h.height * focus * (zoom > 2 ? 1 : 1.04);
    lab.look([Math.sin(base) * d, y + d * 0.06, Math.cos(base) * d], [0, y, 0], 28);
  };
  lab.pose = (name, t = 0.6, o) => { for (const h of cast) { if (name === 'walk') h.speed = 1.5; else h.play(name, o); settle(h, t); } };
  lab.stats = (names) => names.map((n) => { const t0 = performance.now(), h = makeHDHuman(n), ms = performance.now() - t0; const g = h.mesh.geometry; let bad = 0; for (const k of ['position', 'normal', 'color', 'skinWeight']) for (const v of g.attributes[k].array) if (!Number.isFinite(v)) bad++; const r = { n, ok: !!h.look.cast, tris: g.index.count / 3, ms: Math.round(ms), bad, h: +h.height.toFixed(2) }; h.dispose(); return r; });

  // Each look gets one tile holding its views side by side, with its name underneath.
  lab.sheet = (names, views = ['front', 'three', 'battle'], cols = 2, w = 300, hgt = 440) => {
    const bar = 34, tw = w * views.length, th = hgt + bar, rows = Math.ceil(names.length / cols);
    const out = document.createElement('canvas'); out.width = tw * cols; out.height = th * rows;
    const g = out.getContext('2d'); g.fillStyle = '#1d2230'; g.fillRect(0, 0, out.width, out.height);
    lab.pipe.setSize(w, hgt, 1); camera.aspect = w / hgt; camera.updateProjectionMatrix();
    names.forEach((n, i) => {
      const x0 = (i % cols) * tw, y0 = Math.floor(i / cols) * th;
      views.forEach((v, j) => {
        let [a, clip, t, zoom, focus] = VIEWS[v] || [0.5, v, 0.8, 1, 0.5];
        if (v === 'battle' && SIGNATURE[n]) [clip, t] = SIGNATURE[n];
        clear(); const h = spawn(n); lab.view(a, zoom, focus, h); settle(h, 1.2);
        if (clip) lab.pose(clip, t);
        lab.draw(); lab.draw();
        g.drawImage(lab.renderer.domElement, x0 + j * w, y0, w, hgt);
      });
      g.fillStyle = '#1d2230'; g.fillRect(x0, y0 + hgt, tw, bar); g.fillRect(x0 + tw - 3, y0, 3, th);
      g.fillStyle = '#f4f1e8'; g.font = '600 20px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(NAMES[n] || n, x0 + tw / 2, y0 + hgt + bar / 2, tw - 12);
    });
    clear();
    return out.toDataURL('image/jpeg', 0.9);
  };

  const names = (lab.q.get('looks') || 'surge').split(',');
  names.forEach((n, i) => spawn(n, (i - (names.length - 1) / 2) * 0.9));
  lab.view(0.4, names.length > 1 ? 0.8 : 1);
  for (const h of cast) settle(h, 1);
};
