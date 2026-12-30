// Live shadow quality for every shadow-casting light the renderer meets.
import { SHADOWS } from './presets.js';

export function createShadows(renderer, built) {
  const sm = renderer.shadowMap, render = sm.render, seen = new WeakMap();
  let mode = built, rev = 0;

  function apply(light) {
    const s = light.shadow;
    let o = seen.get(s);
    if (!o) seen.set(s, (o = { size: s.mapSize.x, intensity: s.intensity, auto: s.autoUpdate, rev: -1 }));
    if (o.rev === rev) return;
    o.rev = rev;
    // A near-black light only masks window beams indoors; keep it so rooms keep their light.
    const mask = light.isDirectionalLight && light.intensity < 0.01;
    const off = mode === 'off' && !mask;
    const size = mode === built ? o.size : off ? 256 : SHADOWS[mode === 'off' ? 'low' : mode].size;
    s.mapSize.set(size, size);
    s.intensity = off ? 0 : o.intensity;
    // The map must exist before updates stop, or shaders sample nothing.
    s.autoUpdate = off ? false : o.auto;
    s.needsUpdate = true;
  }

  sm.render = function (lights, scene, camera) {
    if (rev) for (let i = 0; i < lights.length; i++) if (lights[i].shadow) apply(lights[i]);
    return render.call(this, lights, scene, camera);
  };
  return {
    set(next) { if (next !== mode && SHADOWS[next]) { mode = next; rev++; } },
  };
}
