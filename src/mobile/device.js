// Device detection and the mobile graphics defaults. No imports, so src/hd/shared.js can read it early.

const params = new URLSearchParams(typeof location === 'undefined' ? '' : location.search);
const media = (q) => typeof matchMedia === 'function' && matchMedia(q).matches;

/** True when touch is the primary input. `?touch` forces it on and `?touch=0` forces it off. */
export const MOBILE = params.has('touch') ? params.get('touch') !== '0' : media('(pointer: coarse)') && media('(hover: none)');

const shortSide = MOBILE ? Math.min(screen.width || innerWidth, screen.height || innerHeight) : 0;
export const PHONE = MOBILE && shortSide < 600;

/** Graphics defaults for touch devices. `?q=`, `?low` and `?pr=` still win. */
export const MOBILE_GFX = {
  quality: PHONE ? 'low' : 'medium',
  maxPR: 1.25, // upper bound on the render pixel ratio
  maxPixels: 1.1e6, // and on the number of rendered pixels, for large tablets
  fps: 60, // frame cap for 90/120 Hz screens
};

/** Render pixel ratio for a touch device. */
export function mobilePR() {
  const fit = Math.sqrt(MOBILE_GFX.maxPixels / Math.max(1, innerWidth * innerHeight));
  return Math.max(0.7, Math.min(devicePixelRatio || 1, MOBILE_GFX.maxPR, fit));
}

/** True when this animation frame comes too early for the frame cap. The slack keeps 60 Hz screens from dropping frames. */
export const skipFrame = (now, last) => MOBILE && MOBILE_GFX.fps > 0 && now - last < 1000 / MOBILE_GFX.fps - 6;
