import './mobile.css';
import './menus.css';
import './battle.css';
import { initShell } from './shell.js';
import { initControls } from './controls.js';
import { initTrailer } from './trailer.js';
import { initFraming } from './framing.js';
import { initMenus } from './menus.js';
import { initBattle } from './battle.js';

// Entry point for the touch interface. Only called when MOBILE is true.
export function initMobile(ctx) {
  document.documentElement.classList.add('mobile');
  const vp = document.querySelector('meta[name=viewport]');
  if (vp) vp.content = 'width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover';
  const theme = document.createElement('meta'); theme.name = 'theme-color'; theme.content = '#0b1020'; document.head.append(theme);
  const c = { ...ctx, ...initShell() };
  initControls(c);
  const tl = ctx.hud.querySelector('.tl');
  // How far a long objective grows past the room kept for it above the buttons (portrait layout in mobile.css).
  if (tl && window.ResizeObserver) new ResizeObserver(() => document.documentElement.style.setProperty('--hudx', Math.max(0, tl.offsetHeight - 112) + 'px')).observe(tl);
  initTrailer();
  initFraming(c);
  initMenus(c);
  initBattle(c);
}
