import * as THREE from 'three';
import { G } from '../../state.js';
import { DEX, typeColor } from '../../data.js';
import { clamp, damp, ease, rand } from '../../core.js';
import { makeCreature, loadCreatures, creatureReady } from '../../models.js';
import { cry } from '../../audio.js';
import { posedShape } from '../creatures/shape.js';
import { U, shader, QUALITY } from '../shared.js';
import { createIndoorLight, applyEnv } from '../light.js';
import { shimmer } from '../../shiny/sparkle.js';
import { dressStage } from '../../shiny/ui.js';

// Shared 3D creature viewer for the menus, lit with the same model as the world.

let V;
const thumbs = new Map(), queue = [];

function bounds(c) {
  const box = new THREE.Box3(), b = new THREE.Box3();
  c.obj.updateMatrixWorld(true);
  c.obj.traverse((o) => {
    const mat = Array.isArray(o.material) ? o.material[0] : o.material;
    if (!o.isMesh || o.isInstancedMesh || !o.visible || !o.geometry || (mat?.transparent && !mat.depthWrite) || mat?.side === THREE.BackSide) return;
    const src = o.boundingBox || (o.geometry.boundingBox || (o.geometry.computeBoundingBox(), o.geometry.boundingBox));
    if (src && !src.isEmpty()) box.union(b.copy(src).applyMatrix4(o.matrixWorld));
  });
  if (box.isEmpty() || !Number.isFinite(box.max.y) || box.max.y - box.min.y < c.height * 0.3) box.set(new THREE.Vector3(-c.radius, 0, -c.radius), new THREE.Vector3(c.radius, c.height, c.radius));
  return box;
}

// Distance at which every hull point, turned by `yaw`, stays within `fill` of the frame.
// With `mid`, the aim moves to center the body on screen and `mid` receives it.
function reach(hull, yaw, tilt, tan, aspect, fill, y, mid) {
  const cs = Math.cos(yaw), sn = Math.sin(yaw), ct = Math.cos(tilt), st = Math.sin(tilt), tv = tan * fill, th = tv * aspect;
  let d = 0, cx = 0;
  for (let pass = 0; pass < (mid ? 4 : 1); pass++) {
    d = 0;
    for (const p of hull) {
      const x = p.x * cs + p.z * sn - cx, z = p.z * cs - p.x * sn, h = p.y - y, up = h * ct - z * st, near = h * st + z * ct;
      d = Math.max(d, near + Math.abs(x) / th, near + Math.abs(up) / tv);
    }
    if (!mid || pass === 3) break;
    let l = Infinity, r = -Infinity, lo = Infinity, hi = -Infinity;
    for (const p of hull) {
      const x = p.x * cs + p.z * sn - cx, z = p.z * cs - p.x * sn, h = p.y - y, far = d - (h * st + z * ct), q = (h * ct - z * st) / far;
      l = Math.min(l, x / far); r = Math.max(r, x / far); lo = Math.min(lo, q); hi = Math.max(hi, q);
    }
    cx += ((l + r) / 2) * d; y += (((lo + hi) / 2) * d) / ct;
  }
  if (mid) { mid.x = cx; mid.y = y; }
  return d;
}

function stageMaterial() {
  return shader({
    uniforms: { uCol: { value: new THREE.Color() }, uA: { value: 1 } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 vP; uniform vec3 uCol; uniform float uA;
      void main(){
        float r = length(vP); if (r > 1.) discard;
        float ang = atan(vP.y, vP.x+1e-5)/6.2832;
        float w = fwidth(r)*1.5;
        float ring = smoothstep(w*2.,0.,abs(r-.78)-.006);
        float tick = smoothstep(w*2.,0.,abs(r-.86)-.012)*step(.5,fract(ang*48.+uTime*.4));
        float arc = smoothstep(w*2.,0.,abs(r-.7)-.004)*step(.25,fract(ang*3.-uTime*.08));
        float fill = (1.-smoothstep(.2,.8,r))*.35;
        float shade = (1.-smoothstep(.1,.55,r))*.55;
        float l = (ring*.9+tick*.5+arc*.5)*uA;
        vec3 c = uCol*(fill*uA) + mix(uCol,vec3(1.),.45)*l;
        gl_FragColor = vec4(c, max(shade, fill*uA*.6));
      }`,
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  });
}

function motes() {
  const n = QUALITY.low ? 14 : 30, pos = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i++) pos[i] = Math.random();
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = shader({
    uniforms: { uCol: { value: new THREE.Color() }, uPx: { value: 400 } },
    vertexShader: `uniform float uPx; varying float vA;
      void main(){ float t = fract(position.z + uTime*(.08+position.x*.08)); float a = position.x*6.283+uTime*.2; float r = .7+position.y*.9;
        vec4 mv = modelViewMatrix*vec4(cos(a)*r, t*2.6, sin(a)*r, 1.); vA = sin(t*3.1416);
        gl_PointSize = uPx*(.03+.04*position.y)/-mv.z; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 uCol; varying float vA; void main(){ float d = length(gl_PointCoord-.5)*2.; float a = max(0.,1.-d); a*=a*vA; gl_FragColor = vec4(mix(uCol,vec3(1.),.4)*a, a*.5); }`,
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
  });
  const p = new THREE.Points(g, m); p.frustumCulled = false; return p;
}

function create() {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); r.setSize(400, 400, false); r.toneMapping = THREE.NeutralToneMapping; r.setClearColor(0x000000, 0);
  const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, 0.1, 60);
  createIndoorLight(s, { sunDir: [0.55, 0.75, 0.6], sunColor: 0xfff2e0, sunPower: 2.5, ambSky: [0.5, 0.54, 0.68], ambGround: [0.4, 0.37, 0.4], shadows: false, wind: 0.5 });
  s.background = null;
  // reflections for any classic PBR creature
  const es = new THREE.Scene(), eg = new THREE.SphereGeometry(10, 16, 8), col = [];
  for (let i = 0; i < eg.attributes.position.count; i++) { const y = eg.attributes.position.getY(i) / 10; col.push(0.5 + y * 0.3, 0.55 + y * 0.3, 0.65 + y * 0.35); }
  eg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  es.add(new THREE.Mesh(eg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const pm = new THREE.PMREMGenerator(r); s.environment = pm.fromScene(es, 0.02).texture; pm.dispose(); s.environmentIntensity = 0.7;

  const deco = new THREE.Group(), stage = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), stageMaterial()), dust = motes();
  stage.scale.setScalar(1.6); stage.renderOrder = -1; deco.add(stage, dust); s.add(deco);
  const piv = new THREE.Group(), holder = new THREE.Group(); piv.add(holder); s.add(piv);
  const cv = r.domElement; cv.className = 'viewer3d';

  const st = { rot: 0.5, vel: 0, tilt: 0.16, zoom: 1, drag: false, moved: 0, idle: 0, t: 0, born: 0, next: 6, dark: false, id: null, fit: null };
  cv.addEventListener('pointerdown', (e) => { st.drag = true; st.moved = 0; st.vel = 0; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', (e) => { if (!st.drag) return; st.moved += Math.abs(e.movementX) + Math.abs(e.movementY); st.rot += e.movementX * 0.012; st.vel = e.movementX * 0.6; st.tilt = clamp(st.tilt + e.movementY * 0.005, -0.05, 0.7); st.idle = 0; });
  cv.addEventListener('pointerup', () => { if (st.drag && st.moved < 6) V.poke(); st.drag = false; });
  cv.addEventListener('pointercancel', () => (st.drag = false));
  cv.addEventListener('wheel', (e) => { e.preventDefault(); st.zoom = clamp(st.zoom * Math.exp(e.deltaY * 0.001), 0.6, 1.4); }, { passive: false });

  const mount = (id, shiny) => {
    const c = makeCreature(id, shiny); c.obj.scale.setScalar(c.scale || 1); c.obj.position.set(0, 0, 0); c.obj.rotation.set(0, 0, 0); c.update(0);
    const k = c.scale || 1, sh = posedShape(c, id);
    const b = sh ? new THREE.Box3(sh.box.min.clone().multiplyScalar(k), sh.box.max.clone().multiplyScalar(k)) : bounds(c), sz = b.getSize(new THREE.Vector3()), ce = b.getCenter(new THREE.Vector3());
    const wide = Math.max(sz.x, sz.z), f = 2 / Math.max(sz.y, wide * 0.95, 1e-3);
    c.obj.scale.multiplyScalar(f); c.obj.position.set(-ce.x * f, -b.min.y * f + (c.float ? 0.12 : 0), -ce.z * f);
    const place = (shape) => shape?.hull.map((p) => p.clone().multiplyScalar(k * f).add(c.obj.position));
    // Long, narrow bodies turn further so the flank shows.
    const turn = sh && sz.z > sz.x * 2.2 ? 0.4 : 0;
    // Each instance starts at its own point of the idle sway, so its pose counts beside the shared one.
    const own = sh && !c.float ? place(posedShape(c, null, true)) : null;
    return { c, h: sz.y * f + (c.float ? 0.12 : 0), w: wide * f, hull: own ? [...place(sh), ...own] : place(sh), place, turn };
  };
  const frame = (fit, tilt, zoom, aspect, margin = 1.3, yaw) => {
    const tan = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    const need = Math.max((fit.h * 0.5 + 0.2) / tan, (fit.w * 0.55) / (tan * aspect));
    let d = (need * margin + fit.w * 0.35) * zoom, y = fit.h * 0.45, x = 0;
    if (fit.hull) {
      y = fit.h * 0.5;
      if (yaw !== undefined) {
        // A thumbnail shows one moment, so it is fitted to that moment alone.
        const mid = { x, y }; d = reach(fit.place(posedShape(fit.c, null, true)) || fit.hull, yaw, tilt, tan, aspect, 0.86, y, mid); x = mid.x; y = mid.y;
      }
      else {
        // One distance for every angle, so turning the model never pumps the camera.
        const key = Math.round(aspect * 50) + ':' + Math.round(tilt * 20);
        if (fit.key !== key) {
          fit.key = key; fit.d = 0;
          for (let i = 0; i < 12; i++) fit.d = Math.max(fit.d, reach(fit.hull, (i / 12) * Math.PI * 2, tilt, tan, aspect, 0.9, y));
          let sway = 0; for (const a of [0.1, 0.45, 0.8]) sway = Math.max(sway, reach(fit.hull, a + fit.turn, tilt, tan, aspect, fit.c.float ? 0.74 : 0.66, y));
          fit.d = Math.max(fit.d, sway);
        }
        d = fit.d * zoom;
      }
    }
    cam.aspect = aspect; cam.position.set(x, y + Math.sin(tilt) * d, Math.cos(tilt) * d); cam.lookAt(x, y, 0); cam.updateProjectionMatrix();
  };
  const render = () => { const dim = U.uDim.value, cut = U.uCut.value.w; U.uDim.value = 0; U.uCut.value.w = 0; applyEnv(s); r.render(s, cam); U.uCut.value.w = cut; U.uDim.value = dim; if (G.view?.scene) applyEnv(G.view.scene); };
  let glints = null;
  const clear = () => { if (V.c) { V.c.dispose(); V.c = null; } glints?.userData.dispose(); glints = null; holder.clear(); };

  V = {
    cv, st, key: '', c: null, host: null,
    show(host, id, { shiny, dark } = {}) {
      if (!host) return;
      V.host = host; if (cv.parentNode !== host) host.prepend(cv);
      const key = id + (shiny ? 's' : '') + (dark ? 'd' : '');
      host.classList.toggle('loading', !creatureReady(id)); dressStage(host, shiny && !dark);
      if (key === V.key) return;
      V.key = key; clear();
      const col = new THREE.Color(dark ? 0x8090b0 : typeColor(DEX[id].types[0]));
      stage.material.uniforms.uCol.value.copy(col); dust.material.uniforms.uCol.value.copy(col);
      if (!creatureReady(id)) {
        r.clear();
        loadCreatures([id]).then(() => { if (V.key === key && creatureReady(id)) { V.key = ''; V.show(V.host, id, { shiny, dark }); } });
        return;
      }
      const fit = mount(id, shiny); V.c = fit.c; st.fit = fit; st.id = id; st.dark = !!dark;
      // silhouettes keep each creature's own shaders and are darkened in CSS
      cv.classList.toggle('sil', !!dark); deco.visible = !dark;
      holder.add(fit.c.obj);
      if (shiny && !dark) { glints = shimmer('view', fit.h, fit.w * 0.5); holder.add(glints); }
      Object.assign(st, { rot: -0.6, vel: 0, born: 0, idle: 2, next: rand(5, 8), zoom: 1, tilt: 0.16 });
      V.tick(0);
    },
    poke() {
      if (!V.c || st.dark) return;
      cry(DEX[st.id].no);
      if (!V.c.play?.(rand() < 0.6 ? 'happy' : 'taunt')) st.hop = 1;
    },
    tick(dt) {
      if (G.noRender) return;
      if (queue.length) snap();
      if (!cv.isConnected || !V.c) return;
      const w = Math.round(cv.clientWidth), h = Math.round(cv.clientHeight); if (!w || !h) return;
      if (w !== V.w || h !== V.h) { V.w = w; V.h = h; r.setSize(w, h, false); dust.material.uniforms.uPx.value = h * r.getPixelRatio() * 2; }
      st.t += dt; st.born = Math.min(1, st.born + dt / 0.5);
      if (!st.drag) {
        st.idle += dt; st.rot += st.vel * dt; st.vel = damp(st.vel, 0, 5, dt);
        // ease into a three-quarter pose, then sway gently
        if (st.idle > 1.5) { const want = 0.45 + st.fit.turn + Math.sin(st.t * 0.6) * 0.35, d = Math.atan2(Math.sin(want - st.rot), Math.cos(want - st.rot)); st.rot += d * (1 - Math.exp(-3 * dt)); }
      }
      if (!st.dark && (st.next -= dt) < 0) { st.next = rand(7, 11); V.c.play?.('happy'); }
      let hop = 0; if (st.hop > 0) { st.hop = Math.max(0, st.hop - dt * 2.2); hop = Math.sin(st.hop * Math.PI) * 0.3; }
      const k = ease.back(st.born);
      holder.scale.setScalar(Math.max(0.01, 0.6 + 0.4 * k)); holder.position.y = hop;
      stage.material.uniforms.uA.value = 0.4 + 0.6 * st.born;
      piv.rotation.y = st.rot;
      V.c.update(dt);
      frame(st.fit, st.tilt, st.zoom, w / h);
      render();
    },
  };

  // Portrait thumbnails, one per frame.
  const out = document.createElement('canvas'); out.width = out.height = 224; const og = out.getContext('2d');
  function snap() {
    const q = queue.shift();
    if (!creatureReady(q.id)) { loadCreatures([q.id]).then(() => { if (creatureReady(q.id)) queue.push(q); }); return; }
    let fit; try { fit = mount(q.id, q.shiny); } catch (e) { console.error(e); return; }
    const keep = V.c; if (keep) keep.obj.visible = false; if (glints) glints.visible = false;
    const pr = piv.rotation.y, ps = holder.scale.x, py = holder.position.y;
    holder.add(fit.c.obj); holder.scale.setScalar(1); holder.position.y = 0; piv.rotation.y = 0.45; deco.visible = false;
    const pr0 = r.getPixelRatio(); r.setPixelRatio(1); r.setSize(224, 224, false);
    piv.rotation.y += fit.turn; frame(fit, 0.12, 1, 1, 1.0, piv.rotation.y); render();
    og.clearRect(0, 0, 224, 224); og.drawImage(cv, 0, 0);
    const url = out.toDataURL(); thumbs.set(q.key, url);
    fit.c.dispose(); fit.c.obj.removeFromParent();
    if (keep) keep.obj.visible = true; if (glints) glints.visible = true; piv.rotation.y = pr; holder.scale.setScalar(ps); holder.position.y = py; deco.visible = !st.dark;
    r.setPixelRatio(pr0); V.w = 0; if (keep) r.setSize(400, 400, false);
    for (const im of document.querySelectorAll(`img[data-thumb="${q.key}"]`)) { im.src = url; im.classList.add('ok'); }
  }
  return V;
}

export const viewer = () => V || create();
export const tickViewer = (dt) => { if (V) V.tick(dt); else if (queue.length && !G.noRender) create().tick(dt); };

const pendingT = new Set();
/** <img> that fills in with a rendered portrait of the species. */
export function thumb(id, shiny) {
  const key = id + (shiny ? '-s' : ''), url = thumbs.get(key);
  if (!url && !pendingT.has(key) && !G.noRender) { pendingT.add(key); queue.push({ key, id, shiny: !!shiny }); }
  return `<img class="thumb ${url ? 'ok' : ''}" data-thumb="${key}" alt="" ${url ? `src="${url}"` : ''}>`;
}
