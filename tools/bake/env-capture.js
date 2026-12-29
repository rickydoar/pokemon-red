// Runs the overworld builders in a browser and hands back the field as the regions left it.
import * as THREE from 'three';
import { ctx, installFog } from '/src/hd/shared.js';
import { setRenderer } from '/src/env.js';
import { buildOverworld } from '/src/world.js';
import { preloadWorld } from '/src/hd/world/geo.js';
import { probeWorld } from '/src/hd/world/index.js';
import '/src/story.js'; // reserves the NPC spots, as in the game

try {
  const renderer = new THREE.WebGLRenderer(); installFog(); ctx.renderer = renderer; setRenderer(renderer);
  await preloadWorld();
  const stop = new Error('captured');
  probeWorld({
    dressed(F) {
      const n = F.H.length, b = new Uint8Array(n * 16);
      b.set(new Uint8Array(F.H.buffer, F.H.byteOffset, n * 4)); b.set(F.A, n * 4); b.set(F.B, n * 8); b.set(F.C, n * 12);
      let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768));
      window.captured = btoa(s);
      throw stop;
    },
  });
  try { buildOverworld(); } catch (e) { if (e !== stop) throw e; }
} catch (e) { window.failed = String(e.stack || e); }
