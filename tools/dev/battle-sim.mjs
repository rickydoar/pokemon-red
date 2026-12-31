// Headless copy of the turn rules in src/battle.js, for measuring difficulty. Keep in step with that file.
import { clamp, rand, randi } from '../../src/core.js';
import { DEX, MOVES, ITEMS, effectiveness, useItem, battler, speedOf, calcDamage, aiChoose, PARALYSIS_CHANCE, hitChance, SURGE, addSurge, surgeForHit, surgeForHurt, priorityOf, foeSurges, expGain, addExp, evoFor, setSpecies, makeMon } from '../../src/data.js';

const est = (a, d, id) => (MOVES[id].pow ? calcDamage(a, d, MOVES[id], false, true).dmg : 0);
const best = (a, d) => Math.max(0, ...a.m.moves.map((x) => (x.pp > 0 ? est(a, d, x.id) : 0)));
const hurt = (m, d) => { d = Math.min(m.hp, d); m.hp -= d; return d; };
const mend = (m, d) => { if (d > 0) m.hp = Math.min(m.stats.hp, m.hp + d); };

/** How well `m` matches up against foe `E`. */
export function matchup(m, E) {
  const b = battler(m), a = best(b, E) / E.m.stats.hp, d = Math.max(1, best(E, b));
  return Math.min(a, 1) * (m.hp / d);
}

const charge = (S, mine, v) => { const k = mine ? 'surge' : 'foeSurge'; S[k] = addSurge(S[k], v); };

function useMove(S, mine, A, D, slot, surge) {
  const m = A.m, mv = MOVES[slot.id], types = DEX[D.m.id].types;
  if (A.flinch) { A.flinch = false; return; }
  if (m.status === 'slp') { if (m.slp-- > 0) return; m.status = null; }
  if (m.status === 'par' && rand() < PARALYSIS_CHANCE) return;
  if (A.conf > 0 && --A.conf > 0 && rand() < 0.3) { hurt(m, Math.max(1, Math.floor(calcDamage(A, A, MOVES.struggle, false, true).dmg * 0.8))); return; }
  if (slot.id !== 'struggle') slot.pp--;
  const immune = !mv.self && effectiveness(mv.type, types) === 0 && mv.id !== 'struggle';
  const acc = hitChance(A, mv);
  if (!surge && !mv.self && !mv.always && acc < 1 && rand() > acc) return;
  if (immune) return;
  if (mv.pow) {
    const res = calcDamage(A, D, mv, surge);
    const dealt = hurt(D.m, res.dmg);
    charge(S, !mine, surgeForHurt(dealt, D.m)); charge(S, mine, surgeForHit(res, surge));
    if (mv.drain) mend(m, Math.max(1, Math.floor(dealt * mv.drain)));
    if (mv.recoil) hurt(m, Math.max(1, Math.floor(dealt * mv.recoil)));
  }
  const second = !mv.pow || rand() < (mv.ch || 0);
  if (mv.heal) { mend(m, Math.floor(m.stats.hp * mv.heal)); return; }
  if (!second || D.m.hp <= 0) return;
  if (mv.flinch && rand() < mv.flinch) D.flinch = true;
  if (mv.st) {
    const imm = (mv.st === 'brn' && types.includes('fire')) || (mv.st === 'psn' && types.includes('poison')) || (mv.st === 'par' && types.includes('electric'));
    if (!D.m.status && !imm) { D.m.status = mv.st; if (mv.st === 'slp') D.m.slp = randi(1, 2); }
  } else if (mv.conf) { if (!D.conf) D.conf = randi(2, 4); }
  if (mv.stat) { const [k, v] = mv.stat, T = mv.self ? A : D; T.st[k] = clamp(T.st[k] + v, -4, 4); }
}

const pickBest = (party, P, E) => party.filter((m) => m.hp > 0 && m !== P?.m).sort((a, b) => matchup(b, E) - matchup(a, E))[0];

// A reasonable player: hits hard, heals when low, switches out of bad matchups.
function choose(S, P, E) {
  const avail = P.m.moves.filter((x) => x.pp > 0 && MOVES[x.id].pow);
  const score = (x) => Math.min(est(P, E, x.id), E.m.hp * 1.1) * (MOVES[x.id].acc / 100) * (MOVES[x.id].pri && est(P, E, x.id) >= E.m.hp ? 1.3 : 1);
  const mv = avail.sort((a, b) => score(b) - score(a))[0];
  const mine = mv ? est(P, E, mv.id) : 0, theirs = best(E, P);
  const faster = speedOf(P) > speedOf(E), ko = mine >= E.m.hp;
  if (S.tr) {
    const pot = Object.keys(S.bag).find((k) => S.bag[k] > 0 && ITEMS[k].heal);
    if (pot && !(ko && faster) && P.m.hp < P.m.stats.hp * 0.4 && P.m.hp <= theirs * 1.6) return { item: pot, target: P.m };
    const rev = Object.keys(S.bag).find((k) => S.bag[k] > 0 && ITEMS[k].revive);
    const down = S.party.filter((m) => m.hp <= 0);
    if (rev && down.length >= 2 && S.party.filter((m) => m.hp > 0).length <= 2 && P.m.hp > theirs * 1.2) return { item: rev, target: down[0] };
    if (!ko && S.since > 1 && mine < E.m.stats.hp * 0.15) {
      const s = pickBest(S.party, P, E);
      if (s && best(battler(s), E) > mine * 2.5) return { sw: s };
    }
  }
  if (!mv) return { mv: P.m.moves.find((x) => x.pp > 0) || { id: 'struggle', pp: 1 } };
  const pick = rand() < (S.skill ?? 0.85) ? mv : avail[Math.floor(rand() * avail.length)];
  return { mv: pick, surge: S.surge >= 100 && !!S.tr && (!ko || !faster) };
}

/**
 * Fights one battle. S: { party, bag, surge, skill, exp }. Mutates S. Returns { win, turns, used, kos }.
 */
export function fight(S, team, tr) {
  S.tr = tr; S.bag ||= {}; S.surge ??= 50;
  const foes = team.map(([id, lv, moves]) => makeMon(id, lv, { shiny: false, moves }));
  S.foeSurge = SURGE.start;
  let E = battler(foes[0]), used = 0, kos = 0;
  let P = battler(S.lead ? pickBest(S.party, null, E) : S.party.find((m) => m.hp > 0));
  S.since = 2;
  for (let turn = 0; turn < 300; turn++) {
    const act = choose(S, P, E), eAct = { mv: aiChoose(E, P, tr ? tr.smart ?? 0.5 : 0.25) };
    let acted = true; S.since++;
    if (act.sw) { P = battler(act.sw); acted = false; S.since = 0; }
    else if (act.item) { S.bag[act.item]--; used++; useItem(act.target, act.item); acted = false; }
    if (tr && foeSurges(S.foeSurge, E, P, eAct.mv.id)) { eAct.surge = true; S.foeSurge = 0; }
    if (act.surge) S.surge = 0;
    let order = [[false, eAct]];
    if (acted) {
      const pp = priorityOf(act), ep = priorityOf(eAct);
      const first = pp !== ep ? pp > ep : speedOf(P) > speedOf(E) || (speedOf(P) === speedOf(E) && rand() < 0.5);
      order = first ? [[true, act], [false, eAct]] : [[false, eAct], [true, act]];
    }
    P.flinch = E.flinch = false;
    for (const [mine, a] of order) if (P.m.hp > 0 && E.m.hp > 0) useMove(S, mine, mine ? P : E, mine ? E : P, a.mv, a.surge);
    for (const s of [P, E]) {
      if (P.m.hp <= 0 || E.m.hp <= 0) break;
      if (s.m.status === 'psn' || s.m.status === 'brn') hurt(s.m, Math.max(1, Math.floor(s.m.stats.hp / 12)));
    }
    if (!act.surge) charge(S, true, SURGE.turn);
    if (!eAct.surge) charge(S, false, SURGE.turn);
    if (E.m.hp <= 0) {
      if (S.exp) for (const m of S.party) if (m.hp > 0 && addExp(m, expGain(E.m, m, !!tr, m === P.m)).length) S.exp(m);
      const next = foes.find((f) => f.hp > 0);
      if (!next) {
        for (const m of S.party) { if (m.status === 'slp') m.status = null; const e = S.exp && evoFor(m); if (e) { setSpecies(m, e); S.exp(m); } }
        return { win: true, turns: turn + 1, used, kos };
      }
      E = battler(next); S.since = 2;
    }
    if (P.m.hp <= 0) {
      kos++; P.m.status = null;
      const n = rand() < 0.75 ? pickBest(S.party, P, E) : S.party.find((m) => m.hp > 0);
      if (!n) return { win: false, turns: turn + 1, used, kos };
      P = battler(n); S.since = 0;
    }
  }
  return { win: false, turns: 300, used, kos };
}
