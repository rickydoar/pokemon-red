// Rare Pokémon in the overworld: holding rolls until their model loads, the beacon over a roaming
// rare, the moment before a rare battle, and the debug hook.
import * as THREE from 'three';
import { G } from '../state.js';
import { ZONE } from '../map.js';
import { clock, clamp, rand, wait, angDiff } from '../core.js';
import { sfx } from '../audio.js';
import { toast } from '../ui.js';
import { makeCreature, loadCreatures, creatureReady } from '../models.js';
import { POST } from '../hd/shared.js';
import { Parts, propMesh, glow, beam, TAU } from '../hd/play/kit.js';
import { isRare, RARE_IDS } from './data.js';
import { lookOf } from './look.js';
import { rareRoll, roamTravel, resetTravel, settleRoamer, forceRare, keepRare, clearKept, sourcesIn, speciesIn, keyOf, setLaterAreas, ODDS } from './encounters.js';

let host = null, owner = null;
const zoneOf = new WeakMap(), told = new WeakSet(), met = new WeakSet();
const quiet = () => clock.skip || G.noRender || G.trailer;

/** host: { play, rollWild, wildFight, trailEnc, trails } from main.js. */
export function initRare(h) { host = h; setLaterAreas(() => G.campaign?.AREAS); }

export function rollRare(z, m, roam) {
  if (owner !== G.S) { owner = G.S; clearKept(); resetTravel(); }
  roamTravel(G.area, G.player.x, G.player.z);
  let r = rareRoll(z, m); if (roam) r = settleRoamer(r);
  if (isRare(r.id)) zoneOf.set(r, keyOf(z));
  return r;
}

// ---------- beacon ----------
let starGeo;
function star() {
  if (starGeo) return starGeo;
  const B = new Parts();
  B.add(new THREE.OctahedronGeometry(0.16, 0), 0xfff0b0, { s: [0.7, 2.6, 0.7], glow: 1.3 });
  B.add(new THREE.OctahedronGeometry(0.16, 0), 0xfff0b0, { s: [2.0, 0.7, 0.7], glow: 1.3 });
  B.add(new THREE.OctahedronGeometry(0.16, 0), 0xffd060, { s: [1.3, 0.5, 0.5], r: [0, 0, Math.PI / 4], glow: 1.1 });
  B.add(new THREE.OctahedronGeometry(0.16, 0), 0xffd060, { s: [1.3, 0.5, 0.5], r: [0, 0, -Math.PI / 4], glow: 1.1 });
  B.add(new THREE.TorusGeometry(0.42, 0.022, 6, 40), 0xc8a0ff, { glow: 1.2 });
  return (starGeo = B.build());
}

function mark(w) {
  const L = lookOf(w.m.id), col = L.pal[1], A = G.area, c = w.c, o = c.obj, glowC = w.m.id === 'mew' ? 0xff50c0 : 0xa060ff;
  // Keep big bodies in proportion with the overworld.
  const k = Math.min(1.25, 2.6 / c.height); o.scale.setScalar(c.scale * k);
  const h = c.height * k, r = clamp(c.radius * k, 0.6, 1.6);
  const g = new THREE.Group(); g.name = 'rare-beacon';
  const gem = propMesh(star(), { shadow: false, line: false }); gem.userData.noReflect = true;
  const halo = glow('halo', glowC, 1.3, { power: 1.6, a: 0.9 });
  const shaft = beam(glowC, { power: 2.2, cover: 0.85 }), inner = beam(0xffe8a0, { power: 1.8, cover: 0.3 });
  const sigil = glow('sigil', glowC, r + 1.0, { flat: true, power: 1.8, a: 1 }); sigil.position.y = 0.12;
  g.add(gem, halo, shaft, inner, sigil); A.scene.add(g);
  const roof = A.cave || A.indoor;
  let t = rand(0, 5), mote = 0, pulse = 0, greeted = false;
  const fx = () => (quiet() ? null : host?.play.fx);

  const place = (dt) => {
    t += dt; g.position.copy(o.position);
    const P = G.player, d = Math.hypot(P.x - w.x, P.z - w.z), far = clamp((d - 12) / 50, 0, 1);
    const s = 1.5 + far * 2.5, y = h + 1.0 + far * 2 + Math.sin(t * 2.6) * 0.12;
    gem.position.y = halo.position.y = y; gem.scale.setScalar(s * (1 + Math.sin(t * 5) * 0.06)); gem.rotation.y = t * 1.8;
    halo.scale.setScalar(1.0 * s); halo.a = 0.8 + Math.sin(t * 3) * 0.2;
    const H = roof ? 8 : 34, W = 0.55 + far * 1.1, fadeK = clamp((d - 2) / 14, 0.45, 1);
    shaft.position.y = inner.position.y = y; shaft.scale.set(W, H, W); inner.scale.set(W * 0.35, H * 0.8, W * 0.35);
    shaft.a = 1.2 * fadeK; inner.a = 0.7 * fadeK;
    const F = fx();
    if (F && d < 50) {
      if ((mote -= dt) < 0) {
        mote = 0.09; const a = rand(0, TAU), q = r * rand(0.6, 1.4);
        F.spawn(Math.random() < 0.4 ? 'spark' : 'mote', w.x + Math.cos(a) * q, o.position.y + rand(0.2, h), w.z + Math.sin(a) * q, { vy: rand(0.5, 1.4), c: Math.random() < 0.5 ? col : 0xffd870, I: 2.4, s: rand(0.14, 0.28), s1: 0.03, life: rand(0.8, 1.4), fin: 0.2 });
      }
      if ((pulse -= dt) < 0) { pulse = 1.6; F.ring(w.x, o.position.y + 0.1, w.z, glowC, r + 2.2, 1.1); }
    }
    // It notices the player and waits, facing them.
    if (d < 9 && !G.busy) {
      w.go = null; w.t = 1; w.yaw += angDiff(w.yaw, Math.atan2(P.x - w.x, P.z - w.z)) * Math.min(1, dt * 5);
      if (!greeted) { greeted = true; c.play?.('taunt') || c.play?.('happy'); }
    }
  };
  const update = c.update.bind(c), dispose = c.dispose.bind(c);
  c.update = (dt) => { update(dt); place(dt); };
  c.dispose = () => {
    if (!met.has(w.m) && zoneOf.has(w.m) && owner === G.S) keepRare(zoneOf.get(w.m), w.m);
    met.add(w.m); g.removeFromParent(); for (const x of [halo, shaft, inner, sigil]) x.material.dispose(); dispose();
  };
  w.rare = true; place(0);
  if (!told.has(w.m) && !quiet()) { told.add(w.m); sfx('rarechime'); toast('Something rare is nearby! Follow the light.', 'raretoast'); }
}

function spawn(m, x, z, biome) {
  const A = G.area, c = makeCreature(m.id, m.shiny);
  c.obj.scale.multiplyScalar(1.25); A.scene.add(c.obj);
  const w = { m, c, x, z, hx: x, hz: z, yaw: Math.atan2(G.player.x - x, G.player.z - z), t: 1, biome };
  c.obj.position.set(x, A.ground(x, z), z); c.obj.rotation.y = w.yaw;
  G.wilds.unshift(w); mark(w);
  return w;
}

/** Takes over spawning when a roaming roll is rare. Returns false for ordinary rolls. */
export function roamRare(m, zn, x, z) {
  if (!isRare(m.id)) return false;
  const A = G.area, S = G.S, biome = ZONE[zn.id] === zn ? undefined : zn.biome;
  if (creatureReady(m.id)) spawn(m, x, z, biome);
  else loadCreatures([m.id]).then(() => {
    if (G.S !== S) return;
    if (G.area === A && G.mode === 'play' && !(G.S.repel > 0)) spawn(m, x, z, biome); else keepRare(keyOf(zn), m);
  });
  return true;
}

/** The beat before a wild battle. Returns null for ordinary foes. */
export function rareAlert(m) {
  if (!isRare(m.id)) return null;
  met.add(m);
  document.querySelectorAll('.raretoast').forEach((t) => t.remove());
  if (quiet()) return Promise.resolve();
  const P = G.player, F = host.play.fx, col = lookOf(m.id).pal[1], y = P.h.obj.position.y;
  sfx('rarechime'); host.play.emotes.show(P.h.obj, 'alert', 1.8, 0.9);
  F.ring(P.x, y + 0.1, P.z, col, 5, 0.8); F.ring(P.x, y + 0.15, P.z, 0xffd870, 3.2, 0.6);
  F.rise(P.x, y, P.z, col, 1.4, 24); F.sparkle(P.x, y + 1.2, P.z, 0xffe08a, 26, 5, { s: 1.3 }); F.flash(P.x, y + 1, P.z, col, 3, 0.6);
  POST.flashColor.set(col); POST.flash = 0.18;
  return wait(0.75);
}

// ---------- debug (?debug only) ----------
function here() {
  const A = G.area, P = G.player;
  if (A.camp) return G.campaign?.encAt?.(A)?.t || (G.zone?.enc ? G.zone : A.camp.patches?.find((p) => p.table)?.table || A.camp.surfTable) || ZONE.route25;
  if (A.cave) return ZONE.cave;
  const t = host.trailEnc(P.x, P.z); if (t) return t;
  if (G.zone?.enc) return G.zone;
  let best = null, bd = Infinity;
  for (const q of [...Object.values(ZONE), ...host.trails]) for (const g of q.grass || []) { const d = Math.hypot(g[0] - P.x, g[1] - P.z); if (q.enc && d < bd) { bd = d; best = q; } }
  return best;
}
const biomeOf = (zn) => (ZONE[zn.id] === zn ? undefined : zn.biome);
function forced(id, o, zn) { forceRare(id || 'any', o); const m = host.rollWild(zn); forceRare(null); return m; }

/**
 * DBG.rare('mew')            fight a rare now, through the normal wild roll
 * DBG.rare.next('dratini')   the next wild roll is rare ({ always: true } keeps it on, null clears)
 * DBG.rare.roam('scyther')   place a roaming rare ahead of the player
 * `?debug&rare=mew` (or `&rare`) makes every wild roll rare.
 */
export function rareDebug(params) {
  const api = (id, o = {}) => {
    const zn = here(); if (!zn || G.busy) return null;
    const m = forced(id, o, zn); host.wildFight(m, o.biome || biomeOf(zn)); return m;
  };
  api.next = (id = 'any', o) => forceRare(id, o);
  api.roam = async (id, o = {}) => {
    const zn = here(), A = G.area, P = G.player, m = forced(id, o, zn);
    await loadCreatures([m.id]);
    let x = o.x, z = o.z;
    if (x === undefined) {
      const base = G.cam.yaw + Math.PI + (o.side ?? 0.35), d0 = o.dist || 9;
      for (let i = 0; i < 40 && x === undefined; i++) {
        const a = base + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.3, d = d0 - Math.floor(i / 20) * 4, px = P.x + Math.sin(a) * d, pz = P.z + Math.cos(a) * d;
        if (A.inside(px, pz) && !A.blocked(px, pz, 0.8)) { x = px; z = pz; }
      }
      x ??= P.x; z ??= P.z + 3;
    }
    return spawn(m, x, z, biomeOf(zn));
  };
  api.roll = (zn = here()) => host.rollWild(zn);
  api.here = () => { const zn = here(); return zn && { zone: zn.id, species: [...speciesIn(zn), 'mew'] }; };
  api.table = () => Object.fromEntries(Object.values(ZONE).map((z) => [z.id, [...new Set(sourcesIn(z).flatMap(speciesIn))]]));
  api.ids = RARE_IDS; api.odds = ODDS;
  if (params.has('rare')) forceRare(params.get('rare') || 'any', { always: true });
  return api;
}
