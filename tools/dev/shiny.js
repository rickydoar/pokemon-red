// Side-by-side shiny comparison for tools/dev/shiny-check.mjs.
// lab.pair(id, px) renders the normal and shiny model in the same pose and measures how far apart they look.
import * as THREE from 'three';
import { DEX } from '/src/data.js';
import { makeCreature } from '/src/models.js';
import { loadCreatures, creatureReady, creatureDef } from '/src/hd/creatures/index.js';
import { createIndoorLight, applyEnv } from '/src/hd/light.js';
import { LIN, labOf } from '/src/shiny/color.js';
import { shinyOf, resetShiny } from '/src/shiny/palette.js';

const seeded = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

function bounds(c) {
  const box = new THREE.Box3(), b = new THREE.Box3();
  c.obj.updateMatrixWorld(true);
  c.obj.traverse((o) => {
    const mat = Array.isArray(o.material) ? o.material[0] : o.material;
    if (!o.isMesh || o.isInstancedMesh || !o.visible || !o.geometry || (mat?.transparent && !mat.depthWrite) || mat?.side === THREE.BackSide) return;
    const src = o.boundingBox || (o.geometry.boundingBox || (o.geometry.computeBoundingBox(), o.geometry.boundingBox));
    if (src && !src.isEmpty()) box.union(b.copy(src).applyMatrix4(o.matrixWorld));
  });
  if (box.isEmpty() || box.max.y - box.min.y < c.height * 0.3) box.set(new THREE.Vector3(-c.radius, 0, -c.radius), new THREE.Vector3(c.radius, c.height, c.radius));
  return box;
}

export default async (lab) => {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.toneMapping = THREE.NeutralToneMapping; r.setClearColor(0x000000, 0);
  const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, 0.1, 60);
  createIndoorLight(s, { sunDir: [0.55, 0.75, 0.6], sunColor: 0xfff2e0, sunPower: 2.5, ambSky: [0.5, 0.54, 0.68], ambGround: [0.4, 0.37, 0.4], shadows: false, wind: 0.5 });
  s.background = null;
  const piv = new THREE.Group(); s.add(piv);
  const cv = document.createElement('canvas'), g = cv.getContext('2d', { willReadFrequently: true });

  const make = (id, shiny) => {
    const real = Math.random; Math.random = seeded(7);
    try { const c = makeCreature(id, shiny); c.obj.scale.setScalar(c.scale || 1); c.obj.position.set(0, 0, 0); c.obj.rotation.set(0, 0, 0); for (let i = 0; i < 6; i++) c.update(0.05); return c; } finally { Math.random = real; }
  };
  // Animators start at different phases, so the shiny model copies the normal one's pose.
  const samePose = (a, b) => {
    const A = [], B = []; a.obj.traverse((o) => A.push(o)); b.obj.traverse((o) => B.push(o));
    if (A.length !== B.length) return;
    A.forEach((o, i) => {
      const q = B[i]; q.position.copy(o.position); q.quaternion.copy(o.quaternion); q.scale.copy(o.scale); q.visible = o.visible;
      if (o.morphTargetInfluences && q.morphTargetInfluences) q.morphTargetInfluences = [...o.morphTargetInfluences];
      const u = o.material?.userData?.u, v = q.material?.userData?.u;
      if (u && v) for (const k of ['uEye', 'uEye2', 'uFace']) if (u[k]?.value?.isVector4 && v[k]?.value?.isVector4) v[k].value.copy(u[k].value);
    });
  };
  const shoot = (c, px, yaw) => {
    piv.add(c.obj); piv.rotation.y = yaw; applyEnv(s); r.render(s, cam);
    g.clearRect(0, 0, px, px); g.drawImage(r.domElement, 0, 0);
    piv.remove(c.obj);
    return { url: cv.toDataURL(), px: g.getImageData(0, 0, px, px).data };
  };
  const A = [0, 0, 0], B = [0, 0, 0];
  const measure = (a, b, acc) => {
    for (let i = 0; i < a.length; i += 4) {
      if (a[i + 3] < 250 || b[i + 3] < 250) continue;
      labOf(LIN[a[i]], LIN[a[i + 1]], LIN[a[i + 2]], A); labOf(LIN[b[i]], LIN[b[i + 1]], LIN[b[i + 2]], B);
      const d = 100 * Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]);
      // Black and white details (eyes, claws, stripes) usually stay put, so they count for less.
      const neutral = (L) => Math.hypot(L[1], L[2]) < 0.03 && (L[0] < 0.4 || L[0] > 0.85);
      const w = d < 4 && neutral(A) && neutral(B) ? 0.3 : 1;
      acc.n += w; acc.sum += d * w; if (d > 10) acc.far += w; if (d > 16) acc.strong += w;
    }
  };

  lab.ids = () => Object.values(DEX).sort((a, b) => a.no - b.no).map((d) => ({ id: d.id, name: d.name, no: d.no }));
  lab.pair = async (id, px = 256, generated = false) => {
    await loadCreatures([id]);
    if (!creatureReady(id)) return { id, error: 'model failed to load' };
    r.setSize(px, px, false); cv.width = cv.height = px;
    const def = creatureDef(id), kit = !!def && !def.ownShiny && def.base !== undefined && typeof def.base !== 'function';
    if (generated && !kit) return { id, skip: true };
    let n, sh, auto = false; const kept = def?.shiny;
    try {
      if (generated) { def.shiny = undefined; resetShiny(def); }
      auto = kit && shinyOf(def).generated;
      n = make(id, false); sh = make(id, true);
    } catch (e) { return { id, error: String(e) }; } finally { if (generated) { def.shiny = kept; resetShiny(def); } }
    samePose(n, sh);
    const box = bounds(n), sz = box.getSize(new THREE.Vector3()), ce = box.getCenter(new THREE.Vector3());
    const wide = Math.max(sz.x, sz.z), f = 2 / Math.max(sz.y, wide * 0.95, 1e-3), h = sz.y * f, w = wide * f;
    for (const c of [n, sh]) { c.obj.scale.multiplyScalar(f); c.obj.position.set(-ce.x * f, -box.min.y * f, -ce.z * f); }
    const tan = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)), d = Math.max((h * 0.5 + 0.15) / tan, (w * 0.52) / tan) + w * 0.3, y = h * 0.5;
    cam.position.set(0, y + Math.sin(0.14) * d, Math.cos(0.14) * d); cam.lookAt(0, y, 0);
    const acc = { n: 0, sum: 0, far: 0, strong: 0 }; let out;
    for (const yaw of [0.45, 2.6]) {
      const a = shoot(n, px, yaw), b = shoot(sh, px, yaw); measure(a.px, b.px, acc);
      out ||= { normal: a.url, shiny: b.url };
    }
    const hd = !!sh.hd;
    n.dispose(); sh.dispose();
    return { id, hd, auto, ...out, mean: acc.n ? acc.sum / acc.n : 0, changed: acc.n ? acc.far / acc.n : 0, strong: acc.n ? acc.strong / acc.n : 0 };
  };
  // Compose one contact sheet and return it as a JPEG data URL.
  lab.sheet = async (cells, cols, px, title, scores) => {
    const load = (u) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.src = u; });
    const pad = 12, head = 64, cap = 58, cw = px * 2, ch = px + cap, rows = Math.ceil(cells.length / cols);
    const o = document.createElement('canvas'); o.width = cols * (cw + pad) + pad; o.height = head + rows * (ch + pad) + pad;
    const x = o.getContext('2d'); x.fillStyle = '#1b2030'; x.fillRect(0, 0, o.width, o.height);
    x.fillStyle = '#fff'; x.font = 'bold 30px sans-serif'; x.textBaseline = 'middle'; x.fillText(title, pad + 6, head / 2);
    for (const [i, c] of cells.entries()) {
      const X = pad + (i % cols) * (cw + pad), Y = head + Math.floor(i / cols) * (ch + pad);
      x.fillStyle = '#c9d2e0'; x.fillRect(X, Y, px, px); x.fillStyle = '#b9c3d6'; x.fillRect(X + px, Y, px, px);
      x.drawImage(await load(c.normal), X, Y); x.drawImage(await load(c.shiny), X + px, Y);
      x.fillStyle = '#2a3146'; x.fillRect(X, Y + px, cw, cap);
      x.fillStyle = '#fff'; x.font = 'bold 22px sans-serif'; x.fillText(`#${c.no} ${c.name}${scores ? `   Δ ${c.mean.toFixed(1)} · ${Math.round(c.changed * 100)}%` : ''}`, X + 12, Y + px + 18);
      x.font = '17px sans-serif'; x.fillStyle = '#c8d0e0'; x.fillText('Normal', X + 12, Y + px + 43); x.fillStyle = '#ffd75a'; x.fillText('★ Shiny', X + px + 12, Y + px + 43);
    }
    return o.toDataURL('image/jpeg', 0.9);
  };
};
