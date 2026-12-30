// The entrance of a wild rare Pokémon: an omen, a reveal in its own style and a title card.
import { clock } from '../core.js';
import { DEX, nameOf } from '../data.js';
import { cry, music } from '../audio.js';
import { el, esc, icon, uiAfter } from '../ui.js';
import { stageOf } from '../hd/vfx/stage.js';
import { V, TAU, cnt, seg, rdir, ease, clamp, lerp, rand, SH, PAL, GEO, play, mid, size, rad, sigil, helices, sweep, implode, camRight, camUp, orbit } from '../hd/battle/fx.js';
import { snd, ring, groundRing, flare, glowAt, cracks, sparks, glints, dust, drops, leaves, gather, crown, slash, streak, pillar } from '../hd/vfx/kit.js';
import { sprite, mote, rays, shaft } from './vfx-props.js';
import { contain, extents } from '../hd/battle/framing.js';
import { CREST } from '../hd/battle/ceremony.js';
import { isRare, rareEscaped } from './data.js';
import { lookOf, rarityOf, rareLine } from './look.js';
import './rare.css';

export const isRareFoe = (B, m = B?.foes?.[0]) => !!m && !B.trainer && isRare(m.id);
export const rareTag = (id) => (isRare(id) ? `<span class="type raretag ${id === 'mew' ? 'myth' : ''}">${icon('star')}${rarityOf(id)}</span>` : '');

/** Called as a battle starts. */
export function rareStart(B) {
  if (!isRareFoe(B)) return;
  B.rareWipe = 'rare';
  Object.assign(B.pace, { intro: 1.0, introFrom: 0.65, faceOff: 'none', msg: 1, fx: 1, cam: 1, showThrow: true });
  music('rare');
  // A little glinting around the foe for the rest of the fight.
  if (!clock.skip && B.scene) {
    const S = stageOf(B), pal = lookOf(B.foes[0].id).pal;
    const tick = () => {
      const s = B.E;
      if (s?.rare && s.c.obj.visible && s.b.m.hp > 0 && s.c.obj.position.distanceToSquared(s.home) < 0.5) {
        const a = rand(0, TAU), r = rad(s) + 0.3;
        S.P.add(SH.glint, V(s.home.x + Math.cos(a) * r, rand(0.3, s.h), s.home.z + Math.sin(a) * r), V(0, 0.5, 0), { c: pal[1 + (Math.random() < 0.5 ? 1 : 0)], s: rand(0.12, 0.22) * size(s), life: 0.8, I: 1.4 });
      }
      S.after(0.35, tick);
    };
    S.after(1, tick);
  }
}

/** After a throw. */
export function rareThrown(m, ok) { if (!ok) rareEscaped(m); }

// ---------- reveal styles. Each returns { dur, start(), step(t) } with t in 0..1. ----------
// `lead` starts the model's own intro clip that many seconds before the reveal.
const STYLES = {
  // Mew drifts down inside a shimmering bubble. Its own intro clip bursts out of one.
  bubble({ S, s, o, pal, e }) {
    const br = Math.max(e.body * 0.55, 0.8) + 0.25, lift = 2.6;
    let b;
    return { dur: 1.3, lead: 0.24, start() {
      b = S.shape('bubble', GEO.sphere(), { pal, life: 3, glow: 0.8, order: 16 });
      S.emit(1.2, 18, () => S.P.add(SH.bubble, V(s.home.x + rand(-3, 3), rand(0.2, 2), s.home.z + rand(-2, 1)), V(0, rand(1, 2.5), 0), { c: pal[2], s: rand(0.06, 0.14), s1: 0.16, life: 1.2, wob: 3, I: 0.6 }));
      S.emit(1.1, 24, () => glints(S, o.position.clone().setY(o.position.y + e.mid), 1.5, br * 1.2, { pal, rise: -0.5 }));
    }, step(t) {
      const k = ease.io(t), g = ease.back(seg(t, 0, 0.35));
      o.position.set(s.home.x + Math.sin(t * 5) * 0.6 * (1 - k), lift * (1 - k), s.home.z);
      o.rotation.y = (1 - k) * TAU; o.scale.setScalar(Math.max(0.01, s.s * g));
      s.c.flash(pal[2], 1.6 * (1 - seg(t, 0.05, 0.6)));
      if (b && !b.dead) {
        b.mesh.position.copy(o.position).setY(o.position.y + e.mid);
        const w = Math.sin(t * 18) * 0.03;
        b.mesh.scale.set(br * g * (1 + w) + 0.01, br * g * (1 - w) + 0.01, br * g + 0.01);
        b.op = 0.85 * (s.c.hd ? 1 - seg(t, 0.8, 0.95) : 1);
      }
    }, end() {
      if (!b || b.dead) return; const c = b.mesh.position.clone(); b.kill();
      snd('pop'); ring(S, c, br * 2.4, { pal, face: 'cam', life: 0.5, w: 0.12 }); sparks(S, c, 30, 8, { pal, g: 0, l: 1.4 }); S.post({ ab: 0.25, shock: 0.4, at: c });
    } };
  },
  // Serpents rise out of a whirl of water and light.
  rise({ S, s, o, pal, K, R }) {
    return { dur: 1.2, start() {
      snd('water'); crown(S, s.home, R + 0.8, 0.8 * K, { pal, life: 1.0, glow: 0.5 });
      helices(S, s.home, R + 0.5, s.h + 1, 1.3, pal, 3, 0.08 * K, { turns: 1.4 });
      S.emit(0.9, 40, () => drops(S, V(s.home.x, 0.3, s.home.z), 1.5, 5, { up: 6, jit: R }));
      S.ripple(s.home, 1.5);
    }, step(t) {
      const k = ease.out(seg(t, 0, 0.8));
      o.position.y = -s.h * (1 - k); o.rotation.y = (1 - k) * TAU * 0.75;
      s.c.flash(pal[2], 1.2 * (1 - seg(t, 0.2, 0.8)));
    }, end() { drops(S, V(s.home.x, 0.4, s.home.z), 30, 5, { up: 5, jit: R }); groundRing(S, s.home, R + 3, { pal, life: 0.7 }); } };
  },
  // Dragonite lands from the sky. Its own intro clip swoops the last stretch.
  drop({ S, s, o, pal, K, R }) {
    let hit = false; const land = s.c.hd ? 0.95 : 0.55;
    return { dur: s.c.hd ? 0.9 : 1.1, lead: 0.45, start() {
      snd('whoosh');
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, q = V(s.home.x + Math.cos(a) * R, 0, s.home.z + Math.sin(a) * R); streak(S, q.clone().setY(14), q.clone().setY(1), { pal, r: 0.12, life: 0.7, len: 0.5, ease: ease.in }); }
    }, step(t) {
      o.position.y = 7 * (1 - ease.in(seg(t, 0, land)));
      if (t >= land && !hit) {
        hit = true; snd('bighit'); S.shake(1.1); S.grassWave(s.home, 14, 1);
        S.post({ ab: 0.4, blur: 0.4, shock: 0.8, at: mid(s) });
        cracks(S, s.home, R + 2.5, { pal, life: 3 }); dust(S, s.home, 18, { r: R, sp: 8, s: 0.9, life: 1.2 });
        for (let i = 0; i < 3; i++) S.after(i * 0.1, () => groundRing(S, s.home, 5 + i * 3, { pal, life: 0.7 }));
      }
    } };
  },
  // Chansey appears in a swirl of petals and hearts.
  bloom({ S, s, o, pal, K, R }) {
    return { dur: 1.2, start() {
      for (let i = 0; i < cnt(50); i++) S.P.add(SH.leaf, V(0, rand(0.1, 1), 0), V(0, rand(1.5, 3.5), 0), { orb: orbit(s, R + 1.6, rand(0, TAU), 5, R * 0.7), c: [0xffa8c8, 0xffd0e0, 0xffffff][i % 3], s: 0.16, life: 1.1, spin: 6, I: 0.3, delay: rand(0, 0.3) });
      for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; mote(S, 'heart', V(s.home.x + Math.cos(a) * (R + 0.8), rand(0.5, s.h), s.home.z + Math.sin(a) * (R + 0.8)), V(0, 1.2, 0), { c: 0xff6a9a, s: 0.3 * K, life: 1.2, delay: 0.3 + i * 0.07, sway: 0.6 }); }
      sweep(S, s.home, R + 0.6, 0.2, s.h + 0.5, pal, 0.9);
    }, step(t) {
      o.scale.setScalar(Math.max(0.01, s.s * ease.back(seg(t, 0.1, 0.6))));
      o.position.y = Math.abs(Math.sin(seg(t, 0.4, 1) * Math.PI * 2)) * 0.35 * (1 - t * 0.5);
      s.c.flash(pal[2], 0.8 * (1 - seg(t, 0.15, 0.55)));
    } };
  },
  // Scyther cuts across the field in a zigzag.
  dash({ S, s, o, pal, K }) {
    const h = s.home, pts = [V(h.x - 10, 0, h.z - 6), V(h.x + 4, 0, h.z - 4), V(h.x - 3.5, 0, h.z - 1.5), h.clone()];
    let leg = -1;
    return { dur: 1.0, start() { s.c.move = 1; }, step(t) {
      const u = seg(t, 0, 0.6) * 3, i = Math.min(2, Math.floor(u)), k = u - i;
      if (i !== leg) {
        leg = i; snd(i === 2 ? 'blade' : 'whoosh');
        const a = pts[i].clone().setY(s.cy), b = pts[i + 1].clone().setY(s.cy);
        streak(S, a, b, { pal, r: s.h * 0.3, life: 0.5, len: 1.2, glow: 1.1 });
        for (let j = 0; j < 3; j++) { const d = rdir(0.7); streak(S, a.clone().add(d), b.clone().add(d), { pal, r: 0.06, life: 0.55, len: 1 }); }
        leaves(S, a, 10, 5);
        if (i === 2) S.after(0.2, () => { slash(S, mid(s), 2.6 * K, { pal, roll: 0.8, w: 0.2, span: 2.2 }); slash(S, mid(s), 2.6 * K, { pal, roll: 2.3, w: 0.2, span: 2.2, flip: true }); leaves(S, mid(s), 24, 7); });
      }
      o.position.lerpVectors(pts[i], pts[i + 1], k);
      o.rotation.y = u >= 3 ? 0 : Math.atan2(pts[i + 1].x - pts[i].x, pts[i + 1].z - pts[i].z);
      if (u >= 3) s.c.move = 0;
    } };
  },
  // Tauros thunders in and skids to a stop.
  charge({ S, s, o, pal, K, R }) {
    const from = V(s.home.x - 5, 0, s.home.z - 14), yaw = Math.atan2(5, 14), dir = s.home.clone().sub(from).normalize();
    let skid = false;
    return { dur: 1.2, start() {
      s.c.move = 1; snd('rock');
      S.emit(0.9, 30, () => { dust(S, o.position, 2, { r: R * 0.6, sp: 2, s: 0.7 * K, life: 0.9 }); S.shake(0.25); });
    }, step(t) {
      const k = seg(t, 0, 0.7), m = k < 0.75 ? k * 1.15 : 0.8625 + 0.1375 * ease.out((k - 0.75) / 0.25);
      o.position.lerpVectors(from, s.home, m); o.rotation.y = yaw * (1 - seg(t, 0.7, 1));
      if (k >= 0.75 && !skid) {
        skid = true; s.c.move = 0; snd('hit'); S.shake(0.8); S.grassWave(s.home, 10, 0.8);
        dust(S, s.home, 16, { r: R, sp: 7, s: 0.8, dir, life: 1.1 }); groundRing(S, s.home, 6, { pal, life: 0.7 });
      }
    } };
  },
};

function burst(S, s, pal, K, R, grand) {
  const c = mid(s), Rt = camRight(S), U = camUp(S), n = grand ? 16 : 10;
  rays(S, c, 4.5 * K, pal[1], 2.6, 0.7);
  if (!grand) flare(S, c, 2.0 * K, { pal, life: 0.35, sx: 2.2, glow: 0.7 });
  ring(S, c, 3.4 * K, { pal, face: 'cam', life: 0.6, w: 0.14 });
  S.after(0.12, () => ring(S, c, 4.2 * K, { pal: PAL.gold, face: 'cam', life: 0.7, w: 0.1 }));
  groundRing(S, s.home, 7 * K, { pal: PAL.gold, life: 0.9 });
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, d = Rt.clone().multiplyScalar(Math.cos(a)).addScaledVector(U, Math.sin(a));
    mote(S, 'star', c, d.multiplyScalar(7 * K), { c: i % 2 ? 0xffd040 : pal[2], s: 0.3 * K, drag: 3, life: 1.1, spin: 3 });
  }
  glints(S, c, grand ? 50 : 30, R + 1.8, { pal, over: 1.6, rise: 0.8 });
  S.post({ flash: 0.25, col: pal[2], ab: 0.3 });
  S.light(c, pal[1], 140);
}

/** Replaces the walk-in of a wild foe. Resolves once the announcement has been read. */
export async function rareEntrance(B, s) {
  const m = s.b.m, L = lookOf(m.id), line = rareLine(m.id, nameOf(m), m.shiny);
  const other = { home: V(0, 0, -s.home.z), h: s.h };
  s.rare = true;
  if (clock.skip || !B.scene) { B.card(s, true); mark(B); return B.msg(line); }

  const S = stageOf(B), D = B.director, o = s.c.obj, pal = L.pal, K = size(s), R = rad(s), e = extents(s), grand = m.id === 'mew';
  const style = STYLES[L.enter]({ S, s, o, pal, K, R, e });
  const OMEN = grand ? 1.1 : 0.8, SHOW = grand ? 1.8 : 1.6, total = OMEN + style.dur + SHOW;
  const c = mid(s), aspect = B.camera.aspect || 1.78, tall = aspect < 1.2;
  const raw = tall ? 30 : 38, fov = D.fit(raw), tv = Math.tan((fov * Math.PI) / 360);
  const body = Math.max(e.hi, 1.4), wide = Math.max(e.w, e.len * 0.4, 0.7) * 2;
  const dist = Math.max(body / (tall ? 0.36 : 0.52), wide / ((tall ? 0.7 : 0.42) * aspect)) / (2 * tv) + Math.min(e.front, 2) * 0.5;
  const at = V(s.home.x, Math.max(e.mid, body * 0.5), s.home.z);
  const f = V(), right = V(), up = V(), room = 0.42 + clamp(nameOf(m).length - 6, 0, 4) * 0.04;

  let card = null, started = false, shown = false, acted = false;
  const lead = s.c.hd ? style.lead || 0 : 0;
  const act = () => { if (acted) return; acted = true; if (!play(s, 'intro')) play(s, 'taunt'); };
  const settle = () => { o.visible = true; o.position.copy(s.home); o.rotation.set(0, 0, 0); o.scale.setScalar(s.s); s.c.flash(); s.c.move = 0; };
  const begin = () => { if (started) return; started = true; o.visible = true; style.start(); };
  const reveal = () => {
    if (shown) return; shown = true; begin(); style.step(1); style.end?.(); settle();
    snd('rarechime'); cry(DEX[m.id].no); burst(S, s, pal, K, R, grand); S.setDim(0.2, 3);
    act();
    card = el(`<div class="bcer-in"><small>${esc(L.kicker || 'Rare encounter')}</small><h1>${esc(nameOf(m))}</h1>${CREST}<p>${icon(DEX[m.id].types[0])}<span>${esc(L.title)}</span></p></div>`, 'bcer leader rarecer', B.hud);
    card.style.setProperty('--c', L.css);
  };

  o.visible = false; B.clicked = false;
  document.body.classList.add('cine'); B.msgEl?.classList.remove('on');
  try {
    S.setDim(grand ? 0.65 : 0.5, 4); S.setVig(0.45); snd('rareomen');
    sigil(S, s.home, R + 2.0, pal, total + 0.3, 1.5, { op: 0.8 }); sigil(S, s.home, R + 1.1, PAL.gold, total + 0.3, -2.5, { op: 0.6 });
    shaft(S, s.home, 10, R + 1.6, pal[1], total, 0.55);
    glowAt(S, s.home, R + 4, { pal, ground: true, life: OMEN + style.dur + 0.5, glow: 0.6 });
    gather(S, c, grand ? 90 : 50, 5 * K, { pal, over: OMEN * 0.8, life: 0.45, s: 0.05 });
    for (let i = 0; i < 3; i++) S.after(i * OMEN * 0.3, () => implode(S, V(s.home.x, 0.15, s.home.z), 6, i % 2 ? PAL.gold : pal, 0.5, 'ground'));
    for (let i = 0; i < cnt(grand ? 60 : 36); i++) S.P.add(SH.glow, V(0, rand(0.1, 0.6), 0), V(0, rand(1.5, 4), 0), { orb: orbit(s, R + 2.5, rand(0, TAU), 4, 0.3), c: i % 2 ? pal[2] : PAL.gold[2], s: 0.16, s1: 0.04, life: 0.9, I: 1.6, delay: rand(0, OMEN) });
    const core = sprite(S, 'orb', c, { c: pal[1], life: OMEN + 0.1, I: 1.4, fn: (it, k) => { it.size = (0.2 + k * 1.1) * K * (1 + Math.sin(it.t * 30) * 0.08); } });

    await D.path('rare', total, (k, p, l, u = k) => {
      const t = u * total;
      if (t >= OMEN && !started) { core.dead = true; if (L.enter !== 'dash' && L.enter !== 'charge') pillar(S, s.home, R + 0.9, 14, { pal, life: 0.8, glow: 0.6 }); flare(S, c, 1.6 * K, { pal, life: 0.3, sx: 1.8, glow: 0.8 }); begin(); }
      if (started && !shown) { style.step(seg(t, OMEN, OMEN + style.dur)); if (lead && t >= OMEN + style.dur - lead) act(); }
      if (t >= OMEN + style.dur) reveal();
      const q = ease.out(seg(t, 0, OMEN + style.dur + 0.6)), slide = ease.io(seg(t, OMEN + style.dur - 0.1, OMEN + style.dur + 0.6));
      const a = lerp(1.05, 0.4, q) - 0.12 * seg(t, OMEN + style.dur, total), d = dist * lerp(1.7, 1.12, q);
      p.set(at.x + Math.sin(a) * d, lerp(0.6, clamp(at.y * 1.05, 0.8, 2.6), q), at.z + Math.cos(a) * d);
      l.copy(at); if (started && (L.enter === 'bubble' || L.enter === 'drop')) l.y += L.enter === 'drop' ? o.position.y * 0.75 : o.position.y * 0.6;
      const F = contain(B.arena, p, l, fov, 0.5), T = Math.tan((F * Math.PI) / 360), len = p.distanceTo(l);
      // Make room for the title: beside the subject on wide screens, below it on tall ones.
      f.subVectors(l, p).normalize(); right.crossVectors(f, V(0, 1, 0)).normalize(); up.crossVectors(right, f);
      if (tall) l.addScaledVector(up, -0.3 * slide * T * len); else l.addScaledVector(right, -room * slide * T * aspect * len);
      return F;
    }, { e: ease.lin, skip: true, focus: at, hand: 0.4 });
    reveal();
  } catch (err) { console.error('rare entrance', err); style.end?.(); }
  finally {
    settle(); S.setDim(0, 3); S.setVig(S.vig0); document.body.classList.remove('cine');
    if (card) { card.classList.add('out'); const x = card; uiAfter(0.4, () => x.remove()); }
  }
  if (tall) {
    const p = V(at.x + Math.sin(0.3) * dist, clamp(at.y * 1.05, 0.8, 2.6), at.z + Math.cos(0.3) * dist);
    D.hold(p, at, { fov: raw, cut: false, focus: at, life: 2.5, move: at.clone().sub(p).multiplyScalar(0.05) });
  } else if (D.beat) D.beat(s, other, { fill: 0.46, ang: 0.3, cut: false, life: 2.5, push: 0.05 }); else B.shot('face', s, other);
  glints(S, c, 16, R + 1, { pal, over: 1.8, rise: 0.6 });
  if (m.shiny) await B.piece('shiny', s);
  B.card(s, true); mark(B);
  await B.msg(line, 2.0);
}

function mark(B) {
  const cd = B.cards?.E, id = B.E?.b.m.id; if (!cd) return;
  cd.classList.add('rarefoe'); cd.style.setProperty('--rare', lookOf(id).css);
  cd.querySelector('.stw')?.insertAdjacentHTML('beforebegin', rareTag(id));
}
