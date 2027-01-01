import './markers.css';
import * as THREE from 'three';
import { G } from '../../../state.js';
import { clamp, damp, smooth, rand } from '../../../core.js';
import { shader } from '../../../hd/shared.js';
import { layer, el, esc, icon, uiOpen } from '../../../ui.js';
import { zoneAt } from '../../../map.js';
import { AREAS } from '../../registry.js';
import { portalsOf, WORLD_PORTALS, held, portalOpen } from '../../route.js';
import { canUseHM } from '../../hm/known.js';
import { fxOf, quiet, PREMULT } from './fx.js';
import { seaOf } from './mount.js';
import { MOBILE } from '../../../mobile/device.js';

// Makes portals easy to find: chevrons flowing across the ground toward each exit and a name tag above it.

const LOCK = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M7 10V7a5 5 0 0 1 10 0v3h1a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2zm2.5 0h5V7a2.5 2.5 0 0 0-5 0zM12 14a1.6 1.6 0 0 0-.8 3v1.5h1.6V17a1.6 1.6 0 0 0-.8-3z"/></svg>';
const OPEN = new THREE.Color(0x8fe8ff), SHUT = new THREE.Color(0xff8a70);

/** Where a portal leads, in words. */
export function destName(p) {
  if (p.dest) return p.dest;
  if (p.to === 'world') { const q = WORLD_PORTALS[p.link]; return q?.home || (q ? zoneAt(q.x, q.z).name : 'Kanto'); }
  return p.door?.name || AREAS[p.to]?.name || p.to;
}
export function isShut(p) {
  if (!G.S) return false;
  try { return !portalOpen(p); } catch { return false; }
}

const VS = 'varying vec2 vU; varying vec3 vW; void main(){ vU = uv; vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }';
const FS = `varying vec2 vU; varying vec3 vW; uniform vec3 uC; uniform float uA; uniform float uShut; uniform float uHot;
void main(){
  vec2 p = vU; float r = length(p); if (r > 1.) discard;
  float an = atan(p.y, p.x);
  float ring = smoothstep(.05, .015, abs(r-.9));
  float dash = smoothstep(.035, .01, abs(r-.78)) * step(.4, fract(an*1.9099 + uTime*.15*(1.-uShut)));
  // chevrons run toward -y, the way through
  float y = p.y - abs(p.x)*.75;
  float f = fract(y*1.5 + uTime*.9*(1.-uShut));
  float chev = smoothstep(.0, .06, f) * smoothstep(.42, .36, f) * smoothstep(.5, .44, abs(p.x)) * smoothstep(.72, .5, abs(p.y));
  float bar = smoothstep(.09, .06, abs(p.y)) * smoothstep(.5, .46, abs(p.x));
  float mark = mix(chev, bar, uShut);
  float fill = smoothstep(.95, .2, r) * (.16 + .14*uHot);
  float a = (ring*.8 + dash*.45 + mark*(.75+.25*uHot) + fill) * uA;
  float fog = exp(-length(vW-cameraPosition)*uFogDensity*.6);
  gl_FragColor = vec4(hdDim(uC*(1.1+.5*uHot))*a*fog, clamp(a*.45 + fill*.8*uA, 0., .8)*fog);
}`;

function decal(A, p, R) {
  const n = 8, pos = [], uv = [], idx = [], c = Math.cos(p.yaw), s = Math.sin(p.yaw);
  const wet = A.onWater?.(p.x, p.z);
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const u = (i / n) * 2 - 1, v = (j / n) * 2 - 1, lx = u * R, lz = v * R;
    const x = p.x + lx * c + lz * s, z = p.z - lx * s + lz * c;
    const y = wet ? (A.field?.waterY ?? -0.9) + 0.3 : Math.max(A.ground(x, z), A.ground(p.x, p.z) - 1.5) + (A.indoor ? 0.1 : 0.12);
    pos.push(x, y, z); uv.push(u, v);
    if (i && j) { const b = j * (n + 1) + i; idx.push(b - n - 2, b - n - 1, b, b - n - 2, b, b - 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = new THREE.Mesh(g, shader({ ...PREMULT, vertexShader: VS, fragmentShader: FS, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    uniforms: { uC: { value: OPEN.clone() }, uA: { value: 0 }, uShut: { value: 0 }, uHot: { value: 0 } } }));
  m.renderOrder = 3; m.userData.noReflect = true; m.visible = false; m.name = 'portal-mark';
  return m;
}

const _v = new THREE.Vector3();
const NEEDS = { cut: 'hm_cut', strength: 'hm_strength' };

export function createMarkers({ P }) {
  let cur = null, list = [], root = null, checkT = 0, glintT = 0, panels = [];
  // On small screens tags slide below the panels along the top edge.
  const measure = () => {
    panels = [...document.querySelectorAll('#ui > .hud .obj, #ui > .hud .hparty, #ui > .hud .mini, #ui > .hud .zone, #ui > .hud .btns')]
      .map((e) => e.getBoundingClientRect()).filter((r) => r.width && r.height).sort((a, b) => a.top - b.top);
  };
  const host = () => { if (!root) { root = layer('tmarks'); const hud = document.querySelector('#ui > .hud'); if (hud) hud.prepend(root); } return root; };

  function clear() { for (const m of list) { m.tag?.remove(); m.decal.visible = false; } list = []; cur = null; }

  function enter(A) {
    clear(); cur = A; checkT = 0;
    if (G.showcase || G.noRender) return;
    const room = A.indoor && !A.cave;
    list = (A.travMarks ||= Object.values(portalsOf(A.id)).filter((p) => p.mark !== false).map((p) => {
      const small = !!p.door || room || p.r < 1.6, R = p.markR ?? (small ? 1.0 : A.onWater?.(p.x, p.z) ? clamp(p.r, 2.5, 4) : clamp(p.r * 0.85, 1.2, 2.2));
      const d = decal(A, p, R); A.scene.add(d);
      const y = A.onWater?.(p.x, p.z) ? A.field?.waterY ?? -0.9 : A.ground(p.x, p.z);
      return { p, decal: d, y, R, wet: !!A.onWater?.(p.x, p.z), h: p.tagY ?? (room ? 1.8 : A.indoor ? 2.6 : p.door ? 3.6 : 3.0), range: room ? 9 : A.indoor ? 22 : p.door ? 16 : 34, vis: 0, hot: 0, shut: false, tag: null, key: '' };
    }));
    for (const m of list) { m.vis = 0; m.tag = null; m.key = ''; }
  }

  const tagFor = (m) => (m.tag ||= el('', 'tmark', host()));

  function update(A, dt) {
    if (A !== cur) enter(A);
    if (!cur || quiet() || G.showcase) { if (root) root.style.display = 'none'; return; }
    const cam = G.camera, live = !G.busy && !uiOpen() && !G.trailer && G.mode === 'play';
    if (root) root.style.display = '';
    const check = (checkT -= dt) <= 0; if (check) { checkT = 0.4; if (MOBILE && list.length) measure(); }
    const W = innerWidth, H = innerHeight;
    for (const m of list) {
      const p = m.p, d = Math.hypot(p.x - P.x, p.z - P.z);
      if (d > m.range * 1.6 && m.vis < 0.01) { if (m.decal.visible) m.decal.visible = false; if (m.tag) m.tag.style.display = 'none'; continue; }
      if (check || !m.seen) { m.seen = true; m.hidden = !!p.hidden?.(); m.shut = isShut(p); }
      const hot = G.target?.portal === p;
      m.vis = damp(m.vis, m.hidden || G.busy ? 0 : 1 - smooth(m.range, m.range * 1.5, d), G.busy ? 10 : 6, dt);
      m.hot = damp(m.hot, hot ? 1 : 0, 10, dt);
      const u = m.decal.material.uniforms;
      m.decal.visible = m.vis > 0.02;
      u.uA.value = m.vis * (m.shut ? 0.6 : 0.85); u.uShut.value = m.shut ? 1 : 0; u.uHot.value = m.hot; u.uC.value.copy(m.shut ? SHUT : OPEN);
      if (m.wet) { const S = seaOf(A.water); m.decal.position.y = S ? S.height(p.x, p.z) : 0; }

      // name tag
      // up close the prompt and the structure's own sign take over
      m.fade = damp(m.fade || 0, hot ? 0 : 1, 8, dt);
      let a = live && !m.hidden ? (1 - smooth(m.range * 0.7, m.range, d)) * m.fade : 0;
      // in the first chapter, shut roads stay quiet until the journey continues
      if (m.shut && A.id === 'world' && !held('ending') && !p.early) a *= 1 - smooth(7, 11, d);
      if (a > 0.01) {
        _v.set(p.x, m.y + m.h, p.z).project(cam);
        if (_v.z > 1 || Math.abs(_v.x) > 1.05 || Math.abs(_v.y) > 1.05) a = 0;
      }
      if (a <= 0.01) { if (m.tag) m.tag.style.display = 'none'; continue; }
      const t = tagFor(m), key = m.shut ? 's' : 'o';
      if (key !== m.key) {
        m.key = key;
        t.className = 'tmark' + (m.shut ? ' shut' : '');
        t.innerHTML = `<span>${m.shut ? LOCK : icon('run')}<b>${esc(destName(p))}</b></span><i></i>`; m.tw = 0;
      }
      t.style.display = ''; t.style.opacity = a.toFixed(2);
      let x = clamp((_v.x * 0.5 + 0.5) * W, 60, W - 60), y = clamp((0.5 - _v.y * 0.5) * H, 70, H - 40);
      if (MOBILE) {
        if (!m.tw) { m.tw = t.offsetWidth; m.th = t.offsetHeight; }
        const hw = m.tw / 2 + 6;
        x = clamp(x, Math.min(hw, W / 2), Math.max(W - hw, W / 2));
        for (const r of panels) if (x + hw > r.left && x - hw < r.right && y > r.top && y - m.th < r.bottom + 6) y = r.bottom + m.th + 6;
      }
      t.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%) scale(${(1 - smooth(6, m.range, d) * 0.2).toFixed(3)})`;
    }
    // a glint now and then on obstacles the player can clear
    if (A.travBlocks && live && (glintT -= dt) <= 0) {
      glintT = 0.7;
      for (const v of A.travBlocks) {
        const b = v.b, need = NEEDS[b.kind];
        if (!need || !v.obj.visible || !canUseHM(b.kind) || !held(b.needs) || Math.hypot(b.x - P.x, b.z - P.z) > 16) continue;
        const q = rand(6.28);
        fxOf(A)?.spawn('spark', b.x + Math.cos(q) * 1.1 * v.s, v.y + rand(0.6, 2.2) * v.s, b.z + Math.sin(q) * 1.1 * v.s, { c: b.kind === 'cut' ? 0xd8ffb0 : 0xffe0a0, I: 2, s: 0.3, s1: 0.05, life: 0.7, vy: 0.3, rot: 0, fin: 0.3 });
      }
    }
  }
  return { enter, update, clear };
}
