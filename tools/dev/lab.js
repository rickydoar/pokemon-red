// Dev-only preview harness. Run: npx vite --config tools/dev/vite.dev.mjs
import * as THREE from 'three';
import { U, POST, ctx, installFog, toon, setPusher } from '/src/hd/shared.js';
import { createPipeline } from '/src/hd/post.js';
import { createSky } from '/src/hd/sky.js';
import { tickTweens, clock } from '/src/core.js';
import { setRenderer } from '/src/env.js';
import { createIndoorLight } from '/src/hd/light.js';
import { preloadCreatures, loadCreatures } from '/src/hd/creatures/index.js';
const q = new URLSearchParams(location.search);
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
installFog(); ctx.renderer = renderer; setRenderer(renderer);
const pipe = createPipeline(renderer); pipe.setSize(innerWidth, innerHeight, 1); document.body.prepend(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.05, 5000);
camera.position.set(0, 1.5, 5); camera.lookAt(0, 1, 0);
const ups = [];
const lab = (window.lab = { THREE, renderer, scene, camera, pipe, U, POST, q, clock, setPusher, onUpdate: (f) => ups.push(f),
  look(p, t, fov) { camera.position.set(...p); camera.lookAt(...t); if (fov) { camera.fov = fov; camera.updateProjectionMatrix(); } },
  sky(o) { const s = createSky(scene, o); ups.push((dt, t) => s.update(dt, t, camera)); return s; },
  indoor(o) { return createIndoorLight(scene, o); },
  ground(c = 0x6f9a48) { const g = new THREE.Mesh(new THREE.CircleGeometry(200, 48).rotateX(-Math.PI / 2), toon({ color: c, soft: 0.4 })); g.receiveShadow = true; scene.add(g); return g; },
  async step(sec, dt = 1 / 30) { for (let t = 0; t < sec - 1e-6; t += dt) { clock.t += dt; U.uTime.value = clock.t; tickTweens(dt); for (const f of ups) f(dt, clock.t); lab.acc = (lab.acc || 0) + dt; await new Promise((r) => setTimeout(r, 0)); } },
  draw() { pipe.render(lab.scene, camera, lab.acc || 1 / 30); lab.acc = 0; },
});
try { await preloadCreatures(); await loadCreatures(['a', 'd', 'id'].map((k) => q.get(k)).concat((q.get('ids') || '').split(','))); const m = await import(/* @vite-ignore */ `/tools/dev/${q.get('s')}.js`); await m.default(lab); await lab.step(0.1); lab.ready = true; } catch (e) { console.error(e); lab.error = String(e.stack || e); }
