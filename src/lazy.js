// Code that loads on demand. `hold` marks a load the game is waiting on, so that stepped
// debug sessions (DBG.adv) let it finish before they advance the clock.

const held = new Set();

export function hold(p) {
  held.add(p);
  const done = () => held.delete(p);
  p.then(done, done);
  return p;
}
export const holding = () => held.size > 0;
export async function settled() {
  while (held.size) await Promise.allSettled([...held]);
  // let whoever waited on the load carry on
  await new Promise((r) => setTimeout(r, 0));
}

/** Runs a dynamic import, trying once more after a failed fetch. */
export function fetchModule(load) {
  return load().catch(() => new Promise((r) => setTimeout(r, 600)).then(load));
}
