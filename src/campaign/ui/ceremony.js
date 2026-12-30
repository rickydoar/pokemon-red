import './ceremony.css';
import { hasMusic } from '../../audio.js';
import { el, esc, icon } from '../../ui.js';
import { badgeArt } from '../../hd/play/art.js';
import { V, cnt, ease, lerp, rand, SH, PAL, typePal, act, play, helices, sigil } from '../../hd/battle/fx.js';
import { snd, groundRing, sparks, glints, pillar } from '../../hd/vfx/kit.js';
import { extents } from '../../hd/battle/framing.js';
import { sunburst } from './sprites.js';

// League and later-gym dressing for the ceremony in src/hd/battle/ceremony.js.
export { bossOf } from './leaders.js';
export { signature, flourishFor } from './flourish.js';
export { makeCampaignBadge } from './badges3d.js';

const seats = (n, done) => `<div class="cseats">${[1, 2, 3, 4].map((i) => `<i class="${i < n || (done && i === n) ? 'done' : i === n ? 'now' : ''}"></i>`).join('')}</div>`;

/** Extra classes and markup for the reveal card. */
export const rankClass = (L) => (L.rank ? ' c-' + L.rank : '') + (L.name.length > 7 ? ' c-long' : '');
export const emblem = (L) => (L.fx && L.badge ? `<span class="cemblem">${badgeArt(L.badge)}</span>` : icon(L.ico || L.type));
export const rankMark = (L) => (L.seat ? seats(L.seat, false) : '');

/** The opening banner for League opponents, or null to keep the standard one. */
export function versusCard(B) {
  const L = B.leader; if (!L?.versus) return null;
  const c = el(`<small>${esc(L.kicker)}</small><span class="vsn">${esc(L.versus)}</span>${L.seat ? seats(L.seat, false) : ''}`, 'versus boss c-' + L.rank, B.hud);
  if (L.col) c.style.setProperty('--c', L.col);
  return c;
}

/** Music for a battle: the trainer's own track, then the League's, then the usual. */
export function battleMusic(B) {
  const own = B.trainer?.music || B.music;
  if (own && hasMusic(own)) return own;
  if (B.leader?.music && hasMusic(B.leader.music)) return B.leader.music;
  return B.trainer?.boss || B.leader ? 'boss' : 'battle';
}

/** Victory beat for opponents who hand out no badge. */
export async function triumph(B, L, G, { S, drive, card, CREST }) {
  const [me, foe] = B.humans, P = B.P, champ = L.rank === 'champion', pal = champ ? PAL.gold : typePal(L.type);
  const aspect = B.camera.aspect || 1.78, port = aspect < 1, e = P?.c.obj.visible ? extents(P) : null, w = e ? Math.min(e.w, 2.4) : 0;
  if (foe) { foe.obj.visible = false; foe.hiddenByCam = false; }
  if (me) { me.obj.position.set(port ? -0.8 : -1.1, 0, 0.8); me.obj.rotation.y = 0.3; me.cheer = 1; act(me, 'cheer', { dur: 2.4 }); me.update(0.1); }
  if (e) { P.c.obj.position.set((port ? -0.1 : 0.2) + w * 0.7, 0, -0.4 - Math.min(e.front, 2) * 0.5); P.c.obj.rotation.y = -0.4; play(P, 'happy', { dur: 2 }); }
  // Frame the pair above the caption, in the lens the director will really use.
  const left = (me ? me.obj.position.x : -1) - 0.7, right = e ? P.c.obj.position.x + w * 0.9 : 0.5, cx = (left + right) / 2;
  const top = Math.max(2.3, e ? Math.min(e.hi, 5) : 0), tv = Math.tan(((B.director.fit?.(38) ?? 38) * Math.PI) / 360);
  const span = Math.max(top / (port ? 0.45 : 0.56), (right - left) / (port ? 1.05 : 0.85) / aspect, 4), d = span / (2 * tv);
  const ly = top * 0.5 - span * (port ? 0.08 : 0.09), at = V(cx, 1.3, 0.4);
  const c = card(B, 'award c-' + L.rank, `<small>${esc(L.won.kick)}</small><h1>${esc(L.won.title)}</h1>${CREST}<p>${esc(champ ? `${G.S.name} is the Champion of Kanto!` : L.won.line)}</p>${L.seat ? seats(L.seat, true) : ''}`, L.col || '#' + pal[1].toString(16).padStart(6, '0'));
  (G.log ||= []).push(L.won.line);
  snd(champ ? 'badge' : 'level'); B.cheer?.(1.5);
  S.camSet(V(cx + 1.5, 1.7, at.z + d), at, 38);
  sigil(S, at, 3, pal, 4, 1, { glow: 0.5, op: 0.6 });
  groundRing(S, at, 7, { pal, life: 0.9 });
  sunburst(S, at.clone().add(V(0, 0.5, -1.5)), 5, pal[1], 3, 0.6);
  sparks(S, at, 40, 10, { pal, g: 2, l: 1.6, up: 3 });
  S.emit(3, 12, () => glints(S, at, 2.5, 1.5, { pal, s: 0.16, rise: 0.5 }));
  if (champ) {
    S.setDim(0.35, 3); S.post({ flash: 0.35, col: 0xfff0c8 });
    helices(S, at.clone().setY(0), 2.6, 5, 2.4, PAL.gold, 3, 0.08, { spin: 3 });
    for (let i = 0; i < 6; i++) { const a = Math.PI + (i / 5 - 0.5) * 2.6; pillar(S, V(Math.sin(a) * 5, 0, at.z + Math.cos(a) * 5), 0.4, 12, { pal: PAL.gold, life: 2.2 }); }
    const conf = [0xff5a6a, 0xffc83a, 0x4ac0ff, 0x7ad860, 0xffffff];
    for (let i = 0; i < cnt(140); i++) S.P.add(SH.shard, V(rand(-6, 6), rand(3.5, 9), rand(-2, 4)), V(rand(-0.5, 0.5), -1, 0), { c: conf[i % 5], s: 0.08, s1: 0.08, life: 5, g: 0.6, drag: 1, wob: 3, spin: rand(-8, 8), I: 0.3 });
    for (let i = 0; i < 5; i++) S.after(0.3 + i * 0.45, () => { const a = (i - 2) * 0.5; sparks(S, V(Math.sin(a) * 6, 4.5 + (i % 2), at.z - 4), 40, 9, { pal: i % 2 ? PAL.red : PAL.gold, g: 3, l: 2, s: 0.06 }); snd('pop'); });
  }
  (B.onEnd ||= []).push(() => c.remove());
  await drive(B, champ ? 3.6 : 2.4, (k, p, l) => {
    const a = lerp(0.35, -0.1, k), r = d * lerp(0.88, 1, k);
    p.set(cx + Math.sin(a) * r, 1.7, at.z + Math.cos(a) * r); l.set(cx, ly, at.z); return 38;
  }, { e: ease.out, featured: me });
  await B.hold?.(0.5);
}
