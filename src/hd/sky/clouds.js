import * as THREE from 'three';

// Cumulus impostor atlas baked offline by tools/bake/sky.mjs. Each cell is one cloud seen from +Z.
//   A: r = lit from -X, g = lit from +X, b = lit from above
//   B: r = lit from the viewer side, g = sky visibility, b = coverage
export const COLS = 4, ROWS = 2, ASPECT = 4 / 3;

function load(name) {
  return new Promise((res) => {
    new THREE.TextureLoader().load(import.meta.env.BASE_URL + 'hd/sky/' + name, (t) => {
      t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4;
      res(t);
    }, undefined, () => res(null));
  });
}

// Resolved before any scene is built so the first frame already has its clouds.
const [a, b] = typeof document === 'undefined' ? [null, null] : await Promise.all([load('clouds_a.webp'), load('clouds_b.webp')]);
export const cloudAtlas = a && b ? { a, b } : null;
