// Compiles the shaders of scenery that is not on screen yet, a little at a time, so that
// walking into a new region does not stall on a burst of compiles. Needs parallel shader
// compilation; without it every background compile would itself be a stall.

export function createPrewarm(renderer, compile) {
  const parallel = renderer.extensions.has('KHR_parallel_shader_compile');
  const done = new WeakMap(); // scene -> keys already handled
  let one = null, scene = null, queue = [], linking = [], wait = 0, rescan = 0, off = !parallel;
  const proxy = { traverse(f) { f(one); }, traverseVisible() {} };
  const programOf = (m) => renderer.properties.get(m).currentProgram;

  function scan() {
    let seen = done.get(scene); if (!seen) done.set(scene, (seen = new Set()));
    scene.traverse((o) => {
      const m = o.material;
      if (!m || Array.isArray(m) || !m.visible || !(o.isMesh || o.isPoints || o.isLine || o.isSprite) || !o.geometry?.attributes?.position) return;
      const key = m.id + (o.isInstancedMesh ? 'i' : o.isBatchedMesh ? 'b' : o.isSkinnedMesh ? 's' : 'm');
      if (seen.has(key)) return;
      seen.add(key);
      if (!programOf(m)) queue.push(o);
    });
  }

  return {
    get pending() { return queue.length + linking.length; },
    /** Spend up to `ms` on background compiles for `sc`. Call after the frame is drawn. */
    tick(sc, camera, ms = 2) {
      if (off) return;
      if (sc !== scene) { if (scene && queue.length) done.delete(scene); scene = sc; queue = []; linking = []; wait = 30; rescan = 0; }
      if (wait > 0) { wait--; return; }
      if (!queue.length && !linking.length) {
        if (rescan-- > 0) return;
        rescan = 900; scan();
        return;
      }
      const t0 = performance.now();
      try {
        for (let i = linking.length - 1; i >= 0 && performance.now() - t0 < ms; i--) {
          const p = linking[i];
          if (p.program !== undefined) { if (!p.isReady()) continue; p.getUniforms(); }
          linking.splice(i, 1);
        }
        while (queue.length && linking.length < 6 && performance.now() - t0 < ms) {
          one = queue.pop();
          if (!one.parent || Array.isArray(one.material) || programOf(one.material)) continue;
          compile(proxy, camera, scene);
          const p = programOf(one.material); if (p) linking.push(p);
        }
      } catch (e) { console.warn('shader prewarm stopped', e); off = true; }
      one = null;
    },
  };
}
