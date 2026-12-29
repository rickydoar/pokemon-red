import * as THREE from 'three';
import { G } from '../../state.js';

// Reads the running game so characters react without hooks in main.js or battle.js:
// the NPC whose line is being typed talks, nearby NPCs glance at the player, and the
// beaten trainer slumps when the player cheers. Set h.auto = false to opt out.

let dlg = null, who = null;
const eye = new THREE.Vector3();

function speaker() {
  if (!G.busy || typeof document === 'undefined') return null;
  if (!dlg?.isConnected) { dlg = document.querySelector('.dialog'); who = dlg?.querySelector('.who'); }
  if (!who || dlg.classList.contains('hidden') || who.style.display === 'none') return null;
  return who.textContent || null;
}

export function makeReactor(h, A) {
  let npc = null, own = false, beaten = false, linger = 0;
  h.obj.addEventListener('childadded', (e) => { if (h.auto && e.child.isSprite) A.play('surprise', { dur: 0.8 }); });
  return (dt) => {
    if (!h.auto || dt <= 0) return;
    const B = G.battle;
    if (B?.humans) {
      if (!beaten && B.humans[1] === h && B.humans[0]?.cheer > 0) { beaten = true; A.play('defeat', { hold: true }); }
      return;
    }
    const P = G.player;
    if (!P || P.h === h || !G.npcs) return;
    if (!npc || npc.h !== h) npc = G.npcs.find((n) => n.h === h) || null;
    if (!npc) return;
    const d = Math.hypot(P.x - npc.x, P.z - npc.z);
    const talking = d < 6 && speaker() === npc.name;
    if (talking) {
      // keep gesturing briefly between lines
      linger = dlg.classList.contains('done') ? linger - dt : 0.6;
      if (!own) { linger = 1.2; }
    } else linger -= dt;
    const want = linger > 0 && (talking || G.busy);
    if (want !== own) { own = want; h.talking = want; }
    if (d < 5 && (talking || !G.busy)) { h.lookAt = eye.set(P.x, P.h.obj.position.y + 1.4, P.z); h.glancing = true; }
    else if (h.glancing) { h.lookAt = null; h.glancing = false; }
  };
}
