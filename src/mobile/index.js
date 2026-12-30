import './mobile.css';
import './menus.css';
import './battle.css';
import { initMenus } from './menus.js';
import { initBattle } from './battle.js';

// Entry point for the touch interface. Only called when MOBILE is true.
export function initMobile(ctx) {
  document.documentElement.classList.add('mobile');
  const vp = document.querySelector('meta[name=viewport]');
  if (vp) vp.content = 'width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover';
  initMenus(ctx);
  initBattle(ctx);
}
