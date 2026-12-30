import * as THREE from 'three';
import { G } from '../../state.js';
import { clock } from '../../core.js';
import { onWatch } from '../../sight.js';

// Reads the running game so characters react without hooks in main.js or battle.js:
// the NPC whose line is being typed talks, nearby NPCs glance at the player, trainers
// react to heavy hits and knockouts, and the loser slumps. Set h.auto = false to opt out.

let dlg = null, who = null, beatenLook = null, beatenAt = 0;
const eye = new THREE.Vector3();
const enabled = (h) => h.auto && !G.showcase && !G.trailer;

function speaker() {
  if (!G.busy || typeof document === 'undefined') return null;
  if (!dlg?.isConnected) { dlg = document.querySelector('.dialog'); who = dlg?.querySelector('.who'); }
  if (!who || dlg.classList.contains('hidden') || who.style.display === 'none') return null;
  return who.textContent || null;
}

export function makeReactor(h, A) {
  let npc = null, own = false, beaten = false, glance = false, linger = 0;
  let mine = null, theirs = null, myHp = 0, theirHp = 0;
  let cued = null;
  const cue = (name, o = {}) => { if (!A.current && !(h.reach > 0) && !(h.cheer > 0)) { A.play(name, o); cued = A.current; } };
  h.obj.addEventListener('childadded', (e) => { if (enabled(h) && e.child.isSprite) A.play('surprise', { dur: 0.8 }); });

  function battle(B) {
    const side = B.humans.indexOf(h);
    if (side < 0 || beaten) return;
    // The game's own reach and cheer take over from a passing reaction.
    if (cued && (h.reach > 0 || h.cheer > 0)) { if (A.current === cued) A.play('stop', {}); cued = null; }
    if (side === 1 && B.humans[0]?.cheer > 0) { lose(B); return; }
    const me = (side ? B.E : B.P)?.b?.m, foe = (side ? B.P : B.E)?.b?.m;
    if (me && me === mine && me.hp < myHp) {
      const team = side ? B.foes : G.S?.party;
      if (me.hp <= 0 && team && !team.some((m) => m.hp > 0)) { lose(B); return; }
      if (me.hp <= 0 || myHp - me.hp > me.stats.hp * 0.3) cue(me.hp <= 0 ? 'surprise' : 'flinch');
    } else if (foe && foe === theirs && foe.hp <= 0 && theirHp > 0) cue('fistpump');
    mine = me; theirs = foe; myHp = me?.hp ?? 0; theirHp = foe?.hp ?? 0;
  }
  function lose(B) {
    beaten = true;
    A.play('defeat', { hold: true });
    if (B.humans[1] === h) { beatenLook = B.trainer?.look ?? null; beatenAt = clock.t; }
  }

  return (dt) => {
    if (dt <= 0 || !enabled(h)) return;
    const B = G.battle;
    if (B?.humans) { battle(B); return; }
    const P = G.player;
    if (!P || P.h === h || !G.npcs) return;
    if (!npc || npc.h !== h) npc = G.npcs.find((n) => n.h === h) || null;
    if (!npc) return;
    const d = Math.hypot(P.x - npc.x, P.z - npc.z);
    if (beatenLook && d < 6 && npc.look === beatenLook) { beatenLook = null; if (clock.t - beatenAt < 30) cue('sad', { dur: 2.4 }); }
    const talking = d < 6 && speaker() === npc.name;
    // Gesture while the line types out and briefly after, so short lines still register.
    if (talking && !dlg.classList.contains('done')) linger = 0.8; else linger -= dt;
    const want = linger > 0 && (talking || G.busy);
    if (want !== own) { own = want; h.talking = want; }
    // Only look toward a player who is roughly in front. Undefeated trainers keep their eyes ahead.
    const off = Math.atan2(P.x - npc.x, P.z - npc.z) - h.obj.rotation.y;
    const ahead = Math.cos(off) > -0.3;
    if (d < 5 && (talking || (!G.busy && ahead && !onWatch(npc)))) { h.lookAt = eye.set(P.x, P.h.obj.position.y + 1.4, P.z); glance = true; }
    else if (glance) { h.lookAt = null; glance = false; }
  };
}
