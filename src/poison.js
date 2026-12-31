import './poison.css';
import { G, lead } from './state.js';
import { nameOf } from './data.js';
import { clock, rand } from './core.js';
import { sfx, addSfx, music } from './audio.js';
import { el, say, uiAnim, hpClass } from './ui.js';

// Poison keeps hurting outside battle, as in the original: 1 HP every four steps.

// One tile of the original's grid in world units. Pallet Town to Viridian City is about 135 units here
// and about 54 tiles there.
export const STEP = 2.5;
export const POISON_EVERY = 4 * STEP;

const TINT = 0xb060f0, PULSE = 0.45;
const poisoned = (m) => m.status === 'psn' && m.hp > 0;

// A short warble, like the original's, kept quiet because it repeats.
addSfx('poison', ({ tone, hiss, now }) => {
  for (let i = 0; i < 4; i++) tone(i % 2 ? 330 : 440, 0.05, { type: 'square', vol: 0.07, lp: 1600, at: now + i * 0.045 });
  tone(260, 0.22, { type: 'sine', to: 150, vol: 0.16, at: now });
  hiss(0.12, { f: 700, to: 300, vol: 0.12, at: now });
});

/** Returns walk(dist), to call each frame the player is free to move with the distance covered. */
export function createPoison({ hud, play, script, whiteout, follower }) {
  const party = hud.querySelector('.hparty');
  const veil = el('', 'poisonflash'); hud.prepend(veil);
  let walked = 0, owner = null, pulse = 0;

  function show(hurt) {
    const chips = hurt.map((m) => {
      const chip = party.children[G.S.party.indexOf(m)]; if (!chip) return null;
      const f = m.hp / m.stats.hp, bar = chip.querySelector('.bar i');
      bar.style.width = f * 100 + '%'; bar.className = hpClass(f);
      if (m.hp <= 0) { chip.classList.add('ko'); chip.querySelector('.st')?.remove(); }
      return chip;
    }).filter(Boolean);
    if (clock.skip || G.noRender) return;

    const id = ++pulse, f = follower(), lit = f && f.c.obj.visible && hurt.includes(f.m) ? f : null;
    veil.classList.add('on');
    for (const chip of chips) {
      chip.querySelector('.psnhit')?.remove();
      const hit = el('<b>−1</b>', 'psnhit', chip);
      uiAnim(0.8, (t) => { const k = t / 0.8; hit.style.setProperty('--k', Math.max(0, 1 - k * 1.6)); hit.firstChild.style.opacity = Math.min(1, (1 - k) * 3); hit.firstChild.style.transform = `translateY(${-k * 0.5}em)`; }, () => hit.remove());
    }
    if (lit) {
      const y = G.area.ground(lit.x, lit.z), top = lit.tall || 1;
      for (let i = 0; i < 6; i++) play.fx.spawn('mote', lit.x + rand(-0.5, 0.5) * lit.r * 1.6, y + top * rand(0.4, 1), lit.z + rand(-0.5, 0.5) * lit.r * 1.6,
        { c: i % 2 ? TINT : 0xe0a0ff, I: 1.6, s: 0.12, s1: 0.3, vx: (lit.vx || 0) * 0.6, vy: rand(0.8, 1.6), vz: (lit.vz || 0) * 0.6, life: rand(0.45, 0.7), delay: i * 0.04 });
    }
    uiAnim(PULSE, (t) => {
      if (id !== pulse) return false;
      const k = t < 0.06 ? t / 0.06 : Math.max(0, 1 - (t - 0.06) / (PULSE - 0.06)) ** 1.5;
      veil.style.opacity = k;
      if (lit && follower() === lit) lit.c.flash(TINT, 0.35 * k);
    }, () => {
      if (lit && follower() === lit) lit.c.flash();
      if (id === pulse) { veil.style.opacity = 0; veil.classList.remove('on'); }
    });
  }

  async function fainted(list) {
    sfx('faint'); G.dirty = true;
    await say('', list.map((m) => `${nameOf(m)} fainted!`));
    if (lead()) return;
    music(null);
    await say('', `${G.S.name} is out of usable Pokémon!`);
    await whiteout();
  }

  return function walk(dist) {
    if (owner !== G.S) { owner = G.S; walked = 0; }
    if (G.trailer) return;
    if (!G.S.party.some(poisoned)) { walked = 0; return; }
    walked += dist;
    // a tick that falls on the frame something else starts waits for the next free frame
    if (walked < POISON_EVERY || G.busy) return;
    walked = Math.min(walked - POISON_EVERY, POISON_EVERY / 2);
    const hurt = G.S.party.filter(poisoned);
    for (const m of hurt) { m.hp = Math.max(0, m.hp - 1); if (!m.hp) m.status = null; }
    sfx('poison'); show(hurt);
    const down = hurt.filter((m) => !m.hp);
    if (down.length) script(() => fainted(down));
  };
}
