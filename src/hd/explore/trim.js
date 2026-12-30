import * as THREE from 'three';

// Keeps the world's grass short around nearby hiding spots so low ones stay visible.
// Hooks into the grass materials already in the scene and does nothing if their shader has changed.

const MAX = 8, TALL_K = 0.6;
const ANCHOR = 'h *= mix(.45, 1., grow) * sc;';
const U = {
  uXTrim: { value: Array.from({ length: MAX }, () => new THREE.Vector4()) },
  uXTrimBox: { value: new THREE.Vector4(1e9, 1e9, -1e9, -1e9) },
  uXTrimN: { value: 0 },
};
const HEAD = `uniform vec4 uXTrim[${MAX}]; uniform vec4 uXTrimBox; uniform int uXTrimN;\n`;
// tall grass gets a wider, lower clearing so it cannot hide a spot from the camera
const body = (tall) => `${ANCHOR}
      if (root.x > uXTrimBox.x && root.y > uXTrimBox.y && root.x < uXTrimBox.z && root.y < uXTrimBox.w) {
        for (int i = 0; i < ${MAX}; i++) {
          if (i >= uXTrimN) break;
          vec4 xt = uXTrim[i];
          float xd = (length(root - xt.xy) + (h4.z - .5) * .3)${tall ? ' * ' + TALL_K.toFixed(2) : ''};
          h *= mix(${tall ? 'xt.w * .6, 1., smoothstep(xt.z * .8, xt.z * 1.25, xd)' : 'xt.w, 1., smoothstep(xt.z * .6, xt.z * 1.25, xd)'});
        }
      }`;

const groups = new WeakMap();

function patch(m) {
  if (!m?.userData?.u?.uGCam || m.userData.xTrim) return;
  m.userData.xTrim = true;
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.customProgramCacheKey = () => key.call(m) + '|xtrim';
  m.onBeforeCompile = (s, r) => {
    prev.call(m, s, r);
    if (!s.vertexShader.includes(ANCHOR)) return;
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + HEAD).replace(ANCHOR, body(s.vertexShader.includes('tallK')));
  };
  m.needsUpdate = true;
}

/** Hooks every grass material in a scene. Safe to call repeatedly. */
export function hookGrass(scene) {
  let list = groups.get(scene);
  if (!list) { list = []; scene.traverse((o) => { if (o.name === 'grass' && o.isGroup) list.push(o); }); groups.set(scene, list); }
  for (const g of list) for (const c of g.children) patch(c.material);
}

/** `list` holds up to eight { x, z, r, keep }, nearest first. */
export function setTrim(list) {
  const n = Math.min(MAX, list.length), b = U.uXTrimBox.value.set(1e9, 1e9, -1e9, -1e9);
  for (let i = 0; i < n; i++) {
    const { x, z, r, keep } = list[i], e = (r * 1.25) / TALL_K + 0.2;
    U.uXTrim.value[i].set(x, z, r, keep);
    b.set(Math.min(b.x, x - e), Math.min(b.y, z - e), Math.max(b.z, x + e), Math.max(b.w, z + e));
  }
  U.uXTrimN.value = n;
}
export const TRIM_MAX = MAX;
