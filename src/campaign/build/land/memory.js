import { QUALITY } from '../../../hd/shared.js';
import { groundData } from '../../../hd/terrain/ground.js';

// Frees the GPU copies of outdoor areas the player left a while ago.
// Only buffers and data textures that keep their contents in main memory are released, so three.js
// uploads them again when the area is next drawn. Materials and shared textures are left alone,
// and so is anything a chapter's scene added itself.

const KEEP = QUALITY.k < 0.8 ? 1 : 2; // areas besides the current one that stay resident
const recent = []; // most recent first
const owned = new WeakMap();

const PER_AREA = ['uWData', 'uFlowTex', 'uOuter', 'uFar', 'tMask'];

/** Records what the builder made for an area. `roots` hold only builder-owned geometry. */
export function own(A, roots) { owned.set(A, { roots: roots.filter(Boolean), asleep: false }); }

const backed = (g) => g && Object.values(g.attributes).every((a) => (a.array || a.data?.array)?.length) && (!g.index || g.index.array?.length);
const dataTex = (t) => t?.isDataTexture && t.image?.data?.length;

/** Releases one area's GPU memory now. Returns how many resources were released. */
export function release(A) {
  const o = owned.get(A); if (!o || o.asleep) return 0;
  o.asleep = true;
  const seen = new Set();
  const drop = (r) => { if (r && !seen.has(r)) { seen.add(r); r.dispose(); } };
  const W = A.world;
  for (const u of Object.values(groundData(W.F).uniforms)) if (dataTex(u.value)) drop(u.value);
  for (const root of o.roots) root.traverse((m) => {
    if (!m.isMesh || m.isSkinnedMesh) return;
    if (backed(m.geometry)) drop(m.geometry);
    if (m.isInstancedMesh) m.dispose();
    for (const t of [m._matricesTexture, m._indirectTexture]) if (dataTex(t) && t.image.width * t.image.height > 4) drop(t);
    const u = m.material?.userData?.u || m.material?.uniforms;
    if (u) for (const k of PER_AREA) if (dataTex(u[k]?.value)) drop(u[k].value);
  });
  const rt = W.water?.refl?.uniforms?.uRefl?.value?.renderTarget; if (rt) drop(rt);
  const sh = A.light?.sun?.shadow; if (sh?.map) { drop(sh.map); sh.needsUpdate = true; }
  return seen.size;
}

/** Forgets an area that will not be drawn again. */
export function forget(A) { owned.delete(A); const i = recent.indexOf(A); if (i >= 0) recent.splice(i, 1); }

/** Call while an area is in use. */
export function touch(A) {
  if (recent[0] === A) return;
  const o = owned.get(A); if (!o) return;
  o.asleep = false;
  const i = recent.indexOf(A);
  if (i > 0) recent.splice(i, 1);
  recent.unshift(A);
  for (let j = KEEP + 1; j < recent.length; j++) release(recent[j]);
  recent.length = Math.min(recent.length, KEEP + 1);
}
