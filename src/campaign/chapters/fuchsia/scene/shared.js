import * as THREE from 'three';
import { G } from '../../../../state.js';
import { Kit } from '../../../../hd/town/kit.js';
import { mesh } from '../../../../hd/town/mat.js';
import { F, flag } from '../common.js';

// Wraps each area's scenery: installs the colliders fixed in the layout, keeps NPC spots clear
// and adds the few visuals the story depends on.

/** Distance from (x, z) to segment w. */
const segDist = ([ax, az, bx, bz], x, z) => {
  const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
};

function zTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  g.font = 'bold 52px sans-serif'; g.textAlign = 'center'; g.lineJoin = 'round';
  g.lineWidth = 9; g.strokeStyle = '#1c2a50'; g.strokeText('Z', 32, 50); g.fillStyle = '#f4f8ff'; g.fillText('Z', 32, 50);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Scales the sleeping Snorlax up to fill its passage and floats Zs above it. */
function snorlax(ctx) {
  const { A, D } = ctx, b = D.blocks.find((k) => k.id.startsWith('fuch_lax_'));
  if (!b) return;
  const tex = zTexture(), root = new THREE.Group(); A.scene.add(root);
  const zs = [0, 1, 2].map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false })); root.add(s); return s; });
  let top = 3;
  A.updaters.push((dt, t) => {
    const n = G.area === A && G.npcs.find((q) => q.id === b.id);
    root.visible = !!n && !n.waking;
    if (!n?.c) return;
    const c = n.c;
    n.fitted ||= (c.scale || 1) * (3.3 / c.height);
    const k = n.fitted, br = n.waking ? 0 : Math.sin(t * 1.8) * 0.025;
    c.obj.scale.set(k * (1 + br * 0.5), k * (n.waking ? 1 : 0.86 + br), k * (1 + br * 0.5));
    c.lookAt = null;
    top = 3.3 * 0.86;
    const y = A.ground(b.x, b.z);
    root.position.set(b.x, y + top, b.z);
    zs.forEach((s, i) => {
      const u = (t * 0.4 + i / 3) % 1;
      s.position.set(0.6 + u * 1.4 + Math.sin(u * 6) * 0.2, u * 2.4, 0);
      s.scale.setScalar(0.5 + u * 0.7); s.material.opacity = Math.min(1, u * 5, (1 - u) * 3);
    });
  });
}

/** Invisible panes of Koga's maze. They ripple where bumped and show once revealed. */
function panes(ctx) {
  const { A, D } = ctx, walls = D.plan.walls, H = 2.6;
  const geo = new THREE.PlaneGeometry(1, 1, 1, 1).translate(0, 0.5, 0);
  const vert = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
  const frag = `uniform float uA, uT, uHit; uniform vec2 uP; varying vec2 vUv;
    void main(){
      vec2 q = vec2(vUv.x * 4.0, vUv.y * 2.6);
      float edge = smoothstep(0.12, 0.0, min(min(q.x, 4.0 - q.x), min(q.y, 2.6 - q.y)));
      float lat = smoothstep(0.06, 0.0, abs(fract((q.x + q.y) * 1.2) - 0.5) - 0.42) * 0.35;
      float d = length(q - uP);
      float ring = uHit * (exp(-d * 1.3) * 0.8 + smoothstep(0.25, 0.0, abs(d - (1.0 - uHit) * 4.0)) * 0.9);
      float a = uA * (0.16 + edge * 0.5 + lat + 0.05 * sin(uT * 2.0 + q.x * 2.0)) + ring;
      gl_FragColor = vec4(mix(vec3(0.75, 0.45, 1.0), vec3(1.0, 0.85, 1.0), edge + ring * 0.5), clamp(a, 0.0, 0.85));
    }`;
  const list = walls.map(([ax, az, bx, bz]) => {
    const m = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uA: { value: 0 }, uT: { value: 0 }, uHit: { value: 0 }, uP: { value: new THREE.Vector2(2, 1) } } });
    const o = new THREE.Mesh(geo, m);
    o.position.set((ax + bx) / 2, 0, (az + bz) / 2); o.scale.set(Math.hypot(bx - ax, bz - az), H, 1); o.rotation.y = -Math.atan2(bz - az, bx - ax);
    o.visible = false; A.scene.add(o); return o;
  });
  let show = 0;
  ctx.on('bump', ({ i, x, z }) => {
    walls.forEach((w, j) => {
      if (j !== i && segDist(w, x, z) > 1.2) return;
      const [ax, az, bx, bz] = w, u = list[j].material.uniforms;
      u.uHit.value = 1; u.uP.value.set(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / 4, 1.1);
    });
  });
  A.updaters.push((dt, t) => {
    const want = G.S && (flag(F.reveal) || flag('koga')) ? 1 : 0;
    show += (want - show) * Math.min(1, dt * 1.5);
    for (const o of list) {
      const u = o.material.uniforms;
      u.uHit.value = Math.max(0, u.uHit.value - dt * 1.4); u.uA.value = show; u.uT.value = t;
      o.visible = show > 0.01 || u.uHit.value > 0;
    }
  });
}

/** Plain stand-in planks, used until an area draws its own decks. */
export function basicDecks(ctx) {
  for (const s of ctx.D.decks || []) {
    const y = s.y ?? 0.2;
    ctx.site.chunk(0, 0, 0, 0, ({ K }) => {
      K.mat(0xa87a50, 'planks');
      if (s.rect) { const [x, z, hw, hd] = s.rect; K.box(x, y - 0.15, z, hw * 2, 0.3, hd * 2); return; }
      for (let i = 0; i < s.path.length - 1; i++) {
        const [ax, az] = s.path[i], [bx, bz] = s.path[i + 1], l = Math.hypot(bx - ax, bz - az);
        K.at((ax + bx) / 2, 0, (az + bz) / 2, Math.atan2(bx - ax, bz - az), () => K.box(0, y - 0.15, 0, s.w * 2, 0.3, l + s.w));
      }
    }, 400);
  }
}

export function kitMesh(fn, seed = 5) { const K = new Kit(seed); fn(K); return mesh(K); }

export function wrap(id, scene = {}) {
  return {
    ...scene,
    build(ctx) {
      const { A, D } = ctx, handlers = {};
      ctx.on = (name, fn) => (handlers[name] ||= []).push(fn);
      for (const p of Object.values(D.at || {})) ctx.take(p[0], p[1], 1.8);
      for (const s of D.solids || []) {
        if (s.length === 3) A.circ(s[0], s[1], s[2]);
        else A.rect(s[0], s[1], s[2], s[3], s[4] || 0, s[5] || 0);
      }
      snorlax(ctx);
      if (D.plan?.walls) panes(ctx);
      scene.build?.(ctx);
      // a scene may also assign A.onEvent directly
      const own = A.onEvent;
      A.onEvent = (name, arg) => { for (const f of handlers[name] || []) f(arg); own?.(name, arg); };
    },
  };
}
