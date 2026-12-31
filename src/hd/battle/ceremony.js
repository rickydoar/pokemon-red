import * as THREE from 'three';
import { clock } from '../../core.js';
import { DEX, BADGES, STATNAMES, TYPES, typeColor, nameOf } from '../../data.js';
import { el, esc, icon, uiAfter } from '../../ui.js';
import { toon } from '../shared.js';
import { stageOf } from '../vfx/stage.js';
import { V, TAU, cnt, seg, ease, clamp, lerp, rand, SH, PAL, play, act, mid, size, rad, typePal, sigil, helices, aura, camRight, camUp } from './fx.js';
import { snd, ring, groundRing, flare, sparks, glints, dust, gather, pillar, cracks, crown, drops } from '../vfx/kit.js';
import { GL, glyph, rays, shaft } from './glyphs.js';
import { contain, extents } from './framing.js';
import { bossOf, signature, flourishFor, makeCampaignBadge, rankClass, emblem, rankMark, triumph } from '../../campaign/ui/ceremony.js';
export { versusCard, battleMusic } from '../../campaign/ui/ceremony.js';

// Gym leader ceremony, the badge moment and the small title cards around a battle.

export const CREST = '<svg class="bcrest" viewBox="0 0 320 24" aria-hidden="true"><path d="M0 12h128M192 12h128" stroke="currentColor" stroke-width="1"/><path d="M160 2l10 10-10 10-10-10z" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M160 7l5 5-5 5-5-5zM140 9l3 3-3 3-3-3zM180 9l3 3-3 3-3-3z" fill="currentColor"/></svg>';
const hex = (c) => '#' + new THREE.Color(c).getHexString();

const LEADERS = {
  brock: { name: 'Brock', gym: 'Pewter City Gym', title: 'The Rock-Solid Pokémon Trainer', type: 'rock', badge: 'boulder', greet: 'command', rally: 'fistpump', concede: 'bow' },
  misty: { name: 'Misty', gym: 'Cerulean City Gym', title: 'The Tomboyish Mermaid', type: 'water', badge: 'cascade', greet: 'taunt', rally: 'angry', concede: 'give' },
};
// trainer.leader or trainer.badge may describe other leaders.
export function leaderOf(B) {
  const t = B.trainer; if (!t) return null;
  const later = bossOf(t); if (later === false) return null;
  const known = later || LEADERS[t.look], named = /^(gym )?leader /i.test(t.name || '');
  if (!known && !named && !t.leader && !t.badge) return null;
  const type = DEX[B.foes?.[B.foes.length - 1]?.id]?.types?.[0] || 'normal';
  const L = { name: String(t.name || '').replace(/^(gym )?leader /i, ''), gym: 'Pokémon Gym', title: 'Gym Leader', type, badge: null, ...known, ...(typeof t.leader === 'object' ? t.leader : {}) };
  if (t.badge) L.badge = t.badge;
  if (!TYPES[L.type]) L.type = type;
  return L;
}

const balls = (n) => `<div class="team">${'<i></i>'.repeat(Math.min(6, n))}</div>`;
const heightOf = (h) => h.height || 1.62 * (h.look?.scale || 1);
const gesture = (h, name, fallback, o) => (name && act(h, name, o)) || act(h, fallback, o);
// Camera around a trainer: ang 0 in front, positive toward the trainer's left.
function orbitH(h, ang, d, y) { const a = h.obj.rotation.y + ang, p = h.obj.position; return V(p.x + Math.sin(a) * d, p.y + y, p.z + Math.cos(a) * d); }

function card(B, cls, html, color) { const c = el(html, 'bcer ' + cls, B.hud); if (color) c.style.setProperty('--c', color); return c; }
function dismiss(c, after = 0.4) { c.classList.add('out'); uiAfter(after, () => c.remove()); }

// A skippable beat that drives the camera directly.
async function drive(B, dur, fn, o = {}) {
  const D = B.director; B.clicked = false;
  D.featured = o.featured || null;
  await D.path(o.kind || 'trainer', dur, (k, p, l, u) => { const f = fn(k, p, l, u ?? k); return contain(B.arena, p, l, D.fit(f)); }, { e: o.e || ease.io, hand: 0.5, roll: o.roll || 0, skip: true, focus: o.focus || null });
  D.featured = o.featured || null;
}
// Offset the aim so the subject lands off center.
function aimOff(p, at, l, off) { const f = at.clone().sub(p).setY(0).normalize(); l.copy(at).add(V(-f.z, 0, f.x).multiplyScalar(off * p.distanceTo(at))); }

function flourish(S, type, p, K = 1) {
  const pal = typePal(type);
  groundRing(S, p, 5 * K, { pal, life: 0.8 });
  if (type === 'rock' || type === 'ground') { cracks(S, p, 3 * K, { pal, life: 2.5 }); dust(S, p, 12, { r: 1, sp: 5, s: 0.7 }); S.shake(0.4); snd('rock'); }
  else if (type === 'water') { crown(S, p, 2.2 * K, 1.1 * K, { pal }); drops(S, p.clone().setY(0.3), 50, 5, { up: 5 }); S.ripple(p, 1.5); snd('water'); }
  else { helices(S, p, 1.2 * K, 3.5, 1.2, pal, 3, 0.12); sparks(S, p.clone().setY(1), 30, 10, { pal }); snd('surge'); }
}

// Opening: the leader is revealed, the challenger answers, and the matchup slams in.
export async function leaderIntro(B, L, G) {
  const S = stageOf(B), [me, foe] = B.humans, pal = L.rank === 'champion' ? PAL.gold : typePal(L.type), col = L.col || hex(pal[1]);
  const H = heightOf(foe), at = foe.obj.position.clone().setY(H * 0.68);
  document.body.classList.add('cine');
  try {
    const c = card(B, 'leader' + rankClass(L), `<div class="bcer-in"><small>${esc(L.gym)}</small><h1>${esc(L.name)}</h1>${CREST}<p>${emblem(L)}<span>${esc(L.title)}</span></p>${rankMark(L)}${balls(B.foes.length)}</div>`, col);
    sigil(S, foe.obj.position, 2.2, pal, 2.6, 1.5);
    shaft(S, foe.obj.position, 7, 1.6, pal[1], 2.6, 0.45);
    if (!signature(S, L.fx, L.type, foe.obj.position, 0.7, foe.obj.rotation.y + 0.4)) flourish(S, L.type, foe.obj.position, 0.7);
    S.emit(2.4, 30, () => { const a = rand(0, TAU); S.P.add(SH.spark, foe.obj.position.clone().add(V(Math.cos(a) * 1.6, 0.1, Math.sin(a) * 1.6)), V(0, rand(1.5, 3.5), 0), { c: pal[2], c2: pal[1], s: 0.03, life: 1, str: 0.05, I: 2 }); });
    S.after(0.7, () => { if (!gesture(foe, L.greet, 'point', { dur: 1.5 })) foe.reach = 1; });
    snd('alert');
    await drive(B, L.rank === 'champion' ? 2.8 : L.fx ? 2.4 : 2.1, (k, p, l) => { p.copy(orbitH(foe, lerp(0.75, 0.25, k), lerp(5.2, 3.7, k) * H / 1.6, lerp(0.5, H * 0.58, k))); aimOff(p, at.clone().setY(lerp(H * 0.5, H * 0.6, k)), l, -0.2); return lerp(40, 35, k); }, { featured: foe, e: ease.out });
    dismiss(c); foe.reach = 0;

    // Challenger
    const Hm = heightOf(me), am = me.obj.position.clone().setY(Hm * 0.5);
    const v = card(B, 'clash' + rankClass(L), `<div class="clash-a"><small>Challenger</small><b>${esc(G.S.name)}</b>${balls(G.S.party.length)}</div><div class="clash-vs">VS</div><div class="clash-b"><small>${esc(L.role || 'Gym Leader')}</small><b>${esc(L.name)}</b>${balls(B.foes.length)}</div>`, col);
    snd('bighit'); S.post({ flash: 0.25, ab: 0.4 }); B.shake(0.4); B.cheer?.(1.2);
    gesture(me, 'command', 'point', { dur: 1.4 });
    await drive(B, 1.5, (k, p, l) => { p.copy(orbitH(me, lerp(-0.2, -0.55, k), lerp(4.2, 3.6, k), Hm * 0.6)); aimOff(p, am, l, 0.2); return 36; }, { featured: me, e: ease.out, roll: 0.04 });
    dismiss(v);
  } finally { document.body.classList.remove('cine'); }
}

// Before the leader's last Pokémon comes out.
export async function lastStand(B, L, m) {
  const S = stageOf(B), foe = B.humans[1], type = DEX[m.id].types[0], pal = typePal(type), H = heightOf(foe);
  document.body.classList.add('cine'); B.hud.classList.add('faceoff'); B.msgEl?.classList.remove('on');
  const c = card(B, 'last', `<div class="bcer-in"><small>${esc(L.name)}'s final Pokémon</small><h1>${esc(nameOf(m))}</h1></div>`, hex(pal[1]));
  try {
    S.setDim(0.45, 4); snd('surge');
    aura(S, foe.obj.position, 1.0, 3.2, pal, 1.6, { a: S.look.body ? 0.25 : 0.5 });
    gather(S, foe.obj.position.clone().setY(1.2), 40, 3, { pal, over: 0.8, life: 0.4 });
    if (!gesture(foe, L.rally, 'point', { dur: 1.3 })) foe.reach = 1;
    const at = foe.obj.position.clone().setY(H * 0.7);
    await drive(B, 1.2, (k, p, l) => { p.copy(orbitH(foe, lerp(-0.5, -0.2, k), lerp(3.8, 3.0, k) * H / 1.6, H * 0.5)); aimOff(p, at, l, -0.18); return 36; }, { featured: foe, e: ease.out, roll: -0.05 });
  } finally { dismiss(c); foe.reach = 0; S.setDim(0, 3); document.body.classList.remove('cine'); B.hud.classList.remove('faceoff'); }
}
export function aceEntrance(B, s) {
  const S = stageOf(B), type = DEX[s.b.m.id].types[0], pal = typePal(type), K = size(s), c = mid(s);
  if (!(B.leader?.fx && signature(S, B.leader.type === type || B.leader.rank === 'champion' ? B.leader.fx : flourishFor(type), type, s.home, K, 0))) flourish(S, type, s.home, K);
  rays(S, c, 4 * K, pal[1], 1.6, 0.6);
  pillar(S, s.home, rad(s) + 0.8, 14, { pal, life: 1.1 });
  S.post({ ab: 0.4, shock: 0.7, at: c }); S.shake(0.6);
}

// ---------- badges ----------
function badgeGeo(id) {
  const shape = new THREE.Shape();
  if (id === 'cascade') {
    shape.moveTo(0, 1.15);
    shape.bezierCurveTo(0.25, 0.7, 0.85, 0.2, 0.85, -0.3);
    shape.bezierCurveTo(0.85, -0.8, 0.45, -1.1, 0, -1.1);
    shape.bezierCurveTo(-0.45, -1.1, -0.85, -0.8, -0.85, -0.3);
    shape.bezierCurveTo(-0.85, 0.2, -0.25, 0.7, 0, 1.15);
  } else {
    const n = id === 'boulder' ? 8 : 6;
    for (let i = 0; i <= n; i++) { const a = (i / n) * TAU + Math.PI / n, x = Math.cos(a), y = Math.sin(a); i ? shape.lineTo(x, y) : shape.moveTo(x, y); }
  }
  const pts = shape.getSpacedPoints(id === 'cascade' ? 64 : id === 'boulder' ? 8 : 6).slice(0, -1);
  let area = 0; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; area += p.x * q.y - q.x * p.y; }); if (area < 0) pts.reverse();
  const cy = id === 'cascade' ? -0.25 : 0;
  // Faceted gem: rings of [scale, z, twist]
  const gem = (rings, base) => {
    const pos = [], col = [], n = pts.length, P = (r, i) => { const [s, z, tw = 0] = rings[r], q = pts[(i + n) % n], x = q.x * s, y = (q.y - cy) * s; return [x * Math.cos(tw) - y * Math.sin(tw), cy + x * Math.sin(tw) + y * Math.cos(tw), z]; };
    const tri = (a, b, c, k) => { pos.push(...a, ...b, ...c); const cc = new THREE.Color(base).multiplyScalar(k); for (let j = 0; j < 3; j++) col.push(cc.r, cc.g, cc.b); };
    for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < n; i++) {
      const a = P(r, i), b = P(r, i + 1), c = P(r + 1, i + 1), d = P(r + 1, i), k = n > 12 ? 0.85 + 0.3 * Math.sin(i * 0.4 + r) : (i + r) % 2 ? 0.78 : 1.15;
      tri(a, b, c, k); tri(a, c, d, n > 12 ? k : k * 0.92);
    }
    const last = rings.length - 1, top = [0, cy, rings[last][1]];
    for (let i = 0; i < n; i++) tri(P(last, i), P(last, i + 1), top, 1.25);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
  };
  const rim = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(p.x * 1.12, cy + (p.y - cy) * 1.12))), { depth: 0.16, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 3, curveSegments: 4 }).translate(0, 0, -0.16);
  return { gem, rim };
}
function makeBadge(id) {
  const later = makeCampaignBadge(id); if (later) return later;
  const { gem, rim } = badgeGeo(id), g = new THREE.Group();
  const water = id === 'cascade';
  const body = gem(water ? [[1, 0.02], [0.86, 0.16], [0.62, 0.3], [0.34, 0.38]] : [[1, 0.02], [0.8, 0.2, 0.39], [0.5, 0.36, 0.39]], water ? 0x2f8cff : 0x8c8896);
  const stone = toon({ vertexColors: true, rim: 0.8, spec: 1.2, gloss: 50, soft: 0.06, character: true, emissive: water ? 0x1060c0 : 0x403c48, emissiveIntensity: water ? 0.7 : 0.5 });
  const gold = toon({ color: 0xf0c050, rim: 0.8, spec: 1.2, gloss: 40, character: true, emissive: 0x805010, emissiveIntensity: 0.6 });
  const parts = [new THREE.Mesh(body, stone), new THREE.Mesh(rim, gold)];
  if (water) {
    const hi = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 10).scale(0.7, 1.8, 0.3), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.8, 2) }));
    hi.position.set(-0.36, -0.3, 0.36); hi.rotation.z = -0.3; parts.push(hi);
  }
  g.add(...parts);
  g.userData.dispose = () => { g.removeFromParent(); for (const p of parts) { p.geometry.dispose(); p.material.dispose(); } };
  return g;
}

// After the win: the leader concedes and the badge rises into the light.
export async function badgeMoment(B, L, G) {
  const info = BADGES.find((b) => b[0] === L.badge) || (L.badge ? [L.badge, String(L.badge), typeColor(L.type)] : null);
  const S = stageOf(B), [me, foe] = B.humans, D = B.director;
  B.msgEl?.classList.remove('on'); B.hud.classList.add('faceoff'); document.body.classList.add('cine');
  let badge = null, c = null;
  try {
    // The leader acknowledges the win.
    if (foe) {
      const H = heightOf(foe), at = foe.obj.position.clone().setY(H * 0.62);
      // Rises out of the defeat pose the automatic reactions left them in.
      D.placeTrainers(); gesture(foe, info || L.won ? L.concede || 'give' : 'bow', 'wave', { dur: 1.8 });
      B.note?.(`${L.name} concedes the match.`);
      await drive(B, 1.4, (k, p, l) => { p.copy(orbitH(foe, lerp(0.4, 0.15, k), lerp(3.8, 3.3, k) * H / 1.6, H * 0.6)); l.copy(at); return 36; }, { featured: foe });
      act(foe, 'clap', { loop: true });
      B.msgEl?.classList.remove('on');
    }
    if (!info && L.won) { await triumph(B, L, G, { S, drive, card, CREST }); return; }
    if (!info) return;
    const [id, name] = info, pal = typePal(L.type), gold = PAL.gold;
    // Stage the badge in open air in front of the challenger.
    const P = B.P, spot = V(0, 0, 1.5), at = V(0, 1.75, 1.5);
    if (me) { me.obj.position.set(-1.35, 0, 0.0); me.obj.rotation.y = 0.35; me.cheer = 1; me.update(0.1); }
    const hideP = P?.c.obj.visible;
    const e = hideP ? extents(P) : null;
    if (hideP) { P.c.obj.position.set(0.95 + Math.min(e.w, 2.4) * 0.75, 0, -0.2 - Math.min(e.front, 2) * 0.6); P.c.obj.rotation.y = -0.4; play(P, 'happy', { dur: 2 }); }
    badge = makeBadge(id); badge.position.copy(at); S.root.add(badge);
    S.setDim(0.45, 3); S.setVig(0.4);
    const camAt = (a, d, y) => V(at.x + Math.sin(a) * d, y, at.z + Math.cos(a) * d);
    // Seat the group in the upper part of the frame, clear of the caption.
    const top = Math.max(2.5, e ? e.hi + 0.2 : 0), half = e ? P.c.obj.position.x + Math.min(e.w, 2.6) : 2;
    const tv = Math.tan((19 * Math.PI) / 180), th = tv * (B.camera.aspect || 1.78);
    const span = Math.max(top / 0.6, ((half + 1.9) / 0.9) * (tv / th)), endD = span / (2 * tv) - 1.2, endY = top * 0.5 - span * 0.1, endX = (half - 1.9) / 2;
    S.camSet(camAt(0.3, 4.2, 1.4), at, 38);
    snd('surge');
    sigil(S, spot, 2.2, gold, 6, 1, { glow: 0.5, op: 0.6 });
    shaft(S, spot, 8, 1.3, gold[1], 6, 0.35);
    gather(S, at, 70, 3.5, { pal: gold, over: 0.7, life: 0.4, s: 0.04 });
    helices(S, spot, 1.0, 3.2, 1.3, pal, 3, 0.1);
    glyph(S, GL.rays, at.clone().add(V(0, 0, -0.5)), { back: true, c: gold[1], life: 12, I: 0.8, fn: (it, k, dt) => { it.rot += dt * 0.2; it.size = 2.6 + Math.sin(it.t * 2) * 0.1; it.a = clamp((it.t - 0.8) * 2, 0, 1); } });
    let t = 0, landed = false;
    const spin = (dt) => {
      t += dt; const u = ease.out(seg(t, 0, 1.5));
      badge.scale.setScalar(Math.max(0.001, 0.42 * ease.back(seg(t, 0.1, 0.9))));
      badge.position.y = lerp(0.5, at.y, u) + Math.sin(t * 2) * 0.04 * u;
      badge.rotation.y = (1 - u) * TAU * 3 + Math.sin(t * 1.3) * 0.45 * u; badge.rotation.x = -0.08;
    };
    S.task(60, (k, dt) => spin(dt));
    const land = () => {
      if (landed) return; landed = true;
      snd('badge'); B.cheer?.(1.5); S.post({ flash: 0.35, col: 0xfff0c8, ab: 0.4, shock: 0.7, at });
      flare(S, at, 1.1, { pal: gold, life: 0.4, sx: 1.6, glow: 0.9 });
      ring(S, at, 1.4, { pal: gold, face: 'cam', life: 0.6, w: 0.15 }); 
      groundRing(S, spot, 7, { pal: gold, life: 0.9 });
      sparks(S, at, 50, 9, { pal: gold, g: 2, l: 2, s: 0.03 });
      for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; glyph(S, GL.star, at, { c: i % 2 ? 0xffd040 : pal[2], s: 0.13, v: camRight(S).multiplyScalar(Math.cos(a) * 4.5).addScaledVector(camUp(S), Math.sin(a) * 4.5), drag: 3, life: 1.1, spin: 5 }); }
      const conf = [0xff5a6a, 0xffc83a, 0x4ac0ff, 0x7ad860, 0xc080ff];
      for (let i = 0; i < cnt(90); i++) S.P.add(SH.shard, V(rand(-5, 5), rand(4, 8), rand(-2, 3)), V(rand(-0.5, 0.5), -1, 0), { c: conf[i % 5], s: 0.07, s1: 0.07, life: 4, g: 0.6, drag: 1, wob: 3, spin: rand(-8, 8), I: 0.3 });
      const n = (G.S.badges?.length || 0) + (G.S.badges?.includes(id) ? 0 : 1);
      c = card(B, 'award', `<small>${esc(L.gym)} conquered</small><h1>${esc(name)}</h1>${CREST}<p>${esc(G.S.name)} earned badge No. ${n}</p>`, hex(pal[1]));
      (G.log ||= []).push(`${name} earned!`);
    };
    S.emit(8, 14, () => glints(S, at, 1.5, 1.3, { pal: gold, s: 0.14, rise: 0.5 }));
    const look = at.clone();
    await drive(B, 4.2, (k, p, l, u) => {
      if (u > 0.28) land();
      const pull = ease.io(seg(u, 0.3, 0.75));
      p.copy(camAt(lerp(0.35, 0, ease.out(u)), lerp(4.4, endD, pull), lerp(1.5, 1.7, pull))); p.x += endX * pull;
      l.copy(look); l.x = endX * pull; l.y = lerp(at.y - 0.3, endY, pull);
      return 38;
    }, { e: ease.lin, featured: me });
    const early = t < 3; land(); t = Math.max(t, 1.5);
    await B.hold?.(early ? 1.6 : 0.6);
  } finally {
    // Leave the frame dressed; the battle fades out right after.
    if (badge) { (B.onEnd ||= []).push(() => { badge.userData.dispose(); c?.remove(); }); }
    else if (!L.won) { document.body.classList.remove('cine'); B.hud.classList.remove('faceoff'); }
  }
}

// ---------- small cards ----------
export function levelCard(B, m, gain) {
  if (clock.skip || !B.hud) return;
  B.hud.querySelector('.lvl')?.remove();
  const rows = Object.entries(gain).filter(([, v]) => v).map(([k, v], i) => `<li style="--i:${i}"><span>${STATNAMES[k] || k}</span><b>${m.stats[k] ?? ''}</b><em>+${v}</em></li>`).join('');
  const c = card(B, 'lvl', `<header><small>Level up</small><strong>${esc(nameOf(m))}</strong><span class="lvl-n"><small>Lv</small>${m.lv}</span></header><ul>${rows}</ul>`);
  uiAfter(2.6, () => dismiss(c));
}
export function surgeCard(B, s, mv) {
  if (clock.skip || !B.hud) return;
  const pal = typePal(mv.type);
  document.body.style.setProperty('--surge', hex(pal[1]));
  const c = card(B, 'surgecut' + (s.mine ? '' : ' foe'), `<div class="bcer-in"><small>${esc(nameOf(s.b.m))}</small><h1>${icon(mv.type)}Surge ${esc(mv.name)}</h1></div>`, hex(pal[1]));
  uiAfter(1.5, () => c.remove());
}
export function catchCard(B, m, isNew) {
  if (clock.skip || !B.hud) return;
  B.hud.classList.add('faceoff');
  const c = card(B, m.shiny ? 'gotcha shcaught' : 'gotcha', `<small>${m.shiny ? 'Shiny Pokémon caught' : isNew ? 'New Pokédex entry' : 'Caught'}</small><h1>Gotcha!</h1>${CREST}<p>${esc(nameOf(m))} <span>Lv ${m.lv}</span></p>`);
  uiAfter(2.6, () => dismiss(c));
}
