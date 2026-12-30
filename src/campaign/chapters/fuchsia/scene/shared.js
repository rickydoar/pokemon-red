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

/** Invisible panes of Koga's maze. They ripple where bumped and show once revealed. */
function panes(ctx) {
  const { A, D } = ctx, walls = D.plan.walls, H = 1.6;
  const geo = new THREE.PlaneGeometry(1, 1, 1, 1).translate(0, 0.5, 0);
  const vert = 'varying vec2 vUv; varying float vD; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }';
  const frag = `uniform float uA, uT, uHit, uS; uniform vec2 uP; varying vec2 vUv; varying float vD;
    void main(){
      vec2 q = vec2(vUv.x * 4.0, vUv.y * 1.6);
      float w = q.x + uS;
      float wisp = 0.5 + 0.5 * sin(w * 1.7 + sin(q.y * 2.3 - uT * 0.7) * 1.4 + uT * 0.4) * sin(w * 0.9 - q.y * 3.1 + uT * 0.6);
      float fade = 1.0 - smoothstep(0.45, 1.0, vUv.y);
      float foot = smoothstep(0.12, 0.0, q.y);
      float post = smoothstep(0.1, 0.0, min(q.x, 4.0 - q.x)) * 0.5;
      float d = length(q - uP);
      float ring = uHit * (exp(-d * 1.4) * 0.7 + smoothstep(0.3, 0.0, abs(d - (1.0 - uHit) * 4.0)) * 0.8);
      float near = mix(0.35, 1.0, smoothstep(9.0, 15.0, vD));
      float a = uA * ((0.2 + wisp * 0.22 + post * 0.6) * fade * near + foot * 0.6) + ring * (0.4 + 0.6 * fade);
      gl_FragColor = vec4(mix(vec3(0.62, 0.3, 1.0), vec3(0.85, 0.55, 1.0), clamp(foot + ring * 0.5, 0.0, 1.0)), clamp(a, 0.0, 0.8));
    }`;
  const list = walls.map(([ax, az, bx, bz]) => {
    const m = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uS: { value: ax * 0.7 + az * 1.3 }, uA: { value: 0 }, uT: { value: 0 }, uHit: { value: 0 }, uP: { value: new THREE.Vector2(2, 1) } } });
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

export function kitMesh(fn, seed = 5) { const K = new Kit(seed); fn(K); return mesh(K); }

/**
 * Keeps obstacle colliders out of the navigation grid, which is baked once and would otherwise
 * stay cut in two after an obstacle opens. Walking still collides with them.
 */
function routeThroughBlocks(A, D) {
  const mine = new Set(A.cols.filter((c) => 'off' in c && D.blocks.some((b) => b.x === c.x && b.z === c.z)));
  if (!mine.size) return;
  A.cols = A.cols.filter((c) => !mine.has(c));
  const blocked = A.blocked.bind(A);
  A.blocked = (x, z, r, tallOnly) => {
    const live = [];
    for (const c of mine) if (!c.off) { c.off = true; live.push(c); }
    const hit = blocked(x, z, r, tallOnly);
    for (const c of live) c.off = false;
    return hit;
  };
}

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
      if (D.plan?.walls) panes(ctx);
      scene.build?.(ctx);
      // a scene may also assign A.onEvent directly
      const own = A.onEvent;
      A.onEvent = (name, arg) => { for (const f of handlers[name] || []) f(arg); own?.(name, arg); };
    },
    after(ctx) {
      scene.after?.(ctx);
      const { A, D } = ctx;
      if (!D.blocks.length) return;
      const arrive = A.arrive; let done = false;
      A.arrive = (...a) => { if (!done) { done = true; routeThroughBlocks(A, D); } return arrive?.(...a); };
    },
  };
}
