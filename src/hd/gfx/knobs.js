// Live graphics knobs. Rendering systems read these every frame (or when `rev` changes);
// the settings menu writes them through setKnobs(). The defaults leave each system exactly
// as the build-time QUALITY level made it. This module has no imports.

export const KNOBS = {
  rev: 0, // bumped on every change; systems that cache culling results should refresh
  dist: 1, // multiplier on draw distances and level-of-detail distances (0.5 .. 1.3)
  foliage: 1, // multiplier on grass and small-plant density (0.3 .. 1)
  shadow: 1, // multiplier on how far scenery casts shadows (0.5 .. 1.2); 0 = shadows off
  refl: null, // water reflections: null = as built, 'off', 'low' (lighter), 'high' (as High builds them), 'ultra'
};

const subs = new Set();

export function setKnobs(next) {
  let changed = false;
  for (const k in next) if (k !== 'rev' && k in KNOBS && KNOBS[k] !== next[k]) { KNOBS[k] = next[k]; changed = true; }
  if (!changed) return false;
  KNOBS.rev++;
  for (const f of subs) f(KNOBS);
  return true;
}

/** Calls f(KNOBS) after each change. Returns an unsubscribe function. */
export function onKnobs(f) { subs.add(f); return () => subs.delete(f); }
