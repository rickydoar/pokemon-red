// Runtime defaults from the touch-device module, when the build includes one.
// The preset itself already arrives through `level` in src/hd/shared.js.

// An optional import: the glob is empty in a build without src/mobile/device.js.
const found = Object.values(import.meta.glob('../../mobile/device.js', { eager: true }))[0];

/** Fills in the device's frame cap and pixel ratio, and hands frame pacing over to the settings. */
export function adoptDevice(dev) {
  const m = found?.MOBILE && found.MOBILE_GFX;
  if (!m) return dev;
  if (typeof m.fps === 'number') {
    dev.cap ??= m.fps;
    // That module paces frames itself. Stand it down so the player's choice of cap applies.
    if (!Object.isFrozen(m)) m.fps = 0;
  }
  if (typeof found.mobilePR === 'function') dev.pixelRatio ??= found.mobilePR;
  return dev;
}
