import { anim, wait, ease, rand, randi, clamp, lerp, damp, clock, hit, patch } from './core.js';
import { FX, V3 } from './fx.js';
import { G, give, count, see, addMon, lead } from './state.js';
import { DEX, MOVES, ITEMS, STATUS, STATNAMES, typeColor, effectiveness, nameOf, mkMove, setSpecies, evoFor, useItem, battler, speedOf, stageMul, calcDamage, aiChoose, catchChance, expGain, expFor, addExp } from './data.js';
import { canLearn, refusal, ONLY_MOVE } from './compat.js';
import { makeCreature, makeHuman, loadCreatures } from './models.js';
import { sfx, cry, music } from './audio.js';
import { getArena, arenaReady, loadArena } from './arena.js';
import { hold } from './lazy.js';
import { playMove } from './movefx.js';
import { prewarmVFX, setPieces } from './hd/vfx/index.js';
import { POST } from './hd/shared.js';
import { Director } from './hd/director.js';
import { playEvolution } from './hd/battle/evolve.js';
import { paceFor } from './hd/battle/pace.js';
import { fitScale, extents, setShapeSource } from './hd/battle/framing.js';
import { leaderOf, leaderIntro, lastStand, aceEntrance, badgeMoment, levelCard, surgeCard, catchCard, versusCard, battleMusic } from './hd/battle/ceremony.js';
import './hd/battle/battle.css';
import { isRareFoe, rareStart, rareEntrance, rareThrown } from './rare/battle.js';
import { el, esc, types, statusTag, hpClass, hpBar, monName, nav, pushUI, popUI, choose, floatText, flashScreen, fade, icon, itemIcon, uiAnim, uiAfter } from './ui.js';

export const moveLine = (id) => { const m = MOVES[id]; return `${types([m.type])} <b>${m.name}</b> <small>${m.pow ? (m.half ? '½ HP' : 'Pow ' + m.pow) : 'Status'} · Acc ${m.acc}</small>`; };

// ---------- growth helpers shared with menus ----------
export async function learnMove(m, id, tell) {
  if (m.moves.some((x) => x.id === id)) return false;
  const nm = MOVES[id].name;
  if (!canLearn(m.id, id)) { await tell?.(refusal(m, id, nameOf(m), nm)); return false; }
  if (m.moves.length < 4) { m.moves.push(mkMove(id)); sfx('item'); await tell(`${nameOf(m)} learned ${nm}!`); return true; }
  let idx;
  if (G.autoBattle || G.battle?.scripted) { const sc = (i) => MOVES[i].pow * (DEX[m.id].types.includes(MOVES[i].type) ? 1.5 : 1); let w = 0; m.moves.forEach((x, i) => { if (sc(x.id) < sc(m.moves[w].id)) w = i; }); idx = sc(id) > sc(m.moves[w].id) ? w : -1; }
  else idx = await choose('', `${nameOf(m)} wants to learn ${nm} (${MOVES[id].type}, ${MOVES[id].pow ? 'power ' + MOVES[id].pow : 'status'}). Forget which move?`, [...m.moves.map((x, i) => ({ value: i, html: moveLine(x.id) })), { value: -1, html: `<b>Don't learn ${nm}</b>` }], { back: -1 });
  if (idx < 0) { await tell(`${nameOf(m)} did not learn ${nm}.`); return false; }
  const old = MOVES[m.moves[idx].id].name; m.moves[idx] = mkMove(id); sfx('item');
  await tell(`1, 2, and… poof! ${nameOf(m)} forgot ${old} and learned ${nm}!`); return true;
}
export async function grantExp(m, amt, tell, onUp) {
  const ups = addExp(m, amt);
  if (ups.length) { sfx('level'); const tot = {}; ups.forEach((u) => Object.entries(u.gain).forEach(([k, v]) => (tot[k] = (tot[k] || 0) + v))); if (onUp) await onUp(tot); else await tell(`${nameOf(m)} grew to Lv. ${m.lv}! (${Object.entries(tot).filter(([, v]) => v).map(([k, v]) => `${STATNAMES[k]} +${v}`).join(', ')})`); }
  for (const u of ups) for (const id of u.learn) await learnMove(m, id, tell);
  return ups.length > 0;
}

setShapeSource(makeCreature);
// Fit any creature to a readable battle size.
function fitCreature(m, boost = 1.8, maxH = 3.4) {
  const c = makeCreature(m.id, m.shiny);
  return { c, id: m.id, ...fitScale(c, m.id, boost, maxH) };
}

export async function evolve(m, to) {
  const from = m.id, commit = () => { setSpecies(m, to); G.S.dex[to] = 2; };
  if (clock.skip) { commit(); await learnEvoMoves(m, from, G.autoBattle ? async () => {} : G.tell); return; }
  const ui = document.body.className;
  loadCreatures([from, to]); await fade(1, '#000', 400); await loadCreatures([from, to]); setBody('cinematic');
  const A = fitCreature(m, 1.8, 3.0), Bm = fitCreature({ id: to, shiny: m.shiny }, 1.8, 3.4);
  try { await playEvolution({ G, A, Bm, from, to, old: nameOf(m), commit }); }
  catch (e) { console.error('evolution', e); if (m.id !== to) commit(); }
  finally { A.c.dispose(); Bm.c.dispose(); document.body.className = ui; }
  await fade(0);
  await learnEvoMoves(m, from, G.tell);
}
async function learnEvoMoves(m, from, tell) {
  // setSpecies has already swapped a single-move species' move for a full set.
  if (ONLY_MOVE[from]) {
    const names = m.moves.map((x) => MOVES[x.id].name), last = names.pop();
    sfx('item');
    return tell(`${nameOf(m)} forgot ${MOVES[ONLY_MOVE[from]].name} and learned ${names.length ? names.join(', ') + ' and ' : ''}${last}!`);
  }
  for (const id of evoMoves(m, from)) await learnMove(m, id, tell);
}
const evoMoves = (m, from) => DEX[m.id].learn.filter(([l, id]) => l <= m.lv && canLearn(m.id, id) && !DEX[from].learn.some((e) => e[1] === id) && !m.moves.some((x) => x.id === id)).slice(0, 3).map((e) => e[1]);

// ======================= battle =======================
export function runBattle(opts) { return new Battle(opts).run(); }

class Battle {
  constructor(o) {
    Object.assign(this, o); // foes, biome, trainer:{name, look, smart, boss, prize, surge}
    this.camera = G.camera;
    // An arena whose code is still on its way is built behind the fade; G.battle exists at once either way.
    if (arenaReady(o.biome)) this.enterArena(o.biome);
    else { this.arena = { biome: o.biome }; this.arenaLoad = hold(loadArena(o.biome).catch((e) => { console.error('arena', o.biome, e); return 'meadow'; })); }
    this.camPos = V3(10, 6, 12); this.camLook = V3(); this.tPos = V3(); this.tLook = V3(); this.fov = 45; this.tFov = 45; this.sh = 0; this.t = 0; this.runs = 0;
    this.leveled = new Set(); this.sides = []; this.orbit = 0.55; this.foeSurge = this.trainer?.surge ? 40 : -1;
    this.gap = 6;
    this.director = new Director(this, { always: true });
    this.leader = leaderOf(this); this.onEnd = [];
  }
  enterArena(biome) {
    this.arena = getArena(biome || 'meadow'); this.scene = this.arena.scene;
    this.fx = (this.arena.fx ||= new FX(this.scene)); this.fx.clear();
  }
  shake(v) { this.sh = Math.max(this.sh, v); }
  // Stir the crowd in arenas that have one.
  cheer(v = 1) { if (!clock.skip) this.arena.cheer?.(v); }
  // The trainer behind a fighter calls out its move. Short, so the automatic reactions to the hit still get through.
  command(s, dur = 0.8) { const h = this.humans?.[s.mine ? 0 : 1]; if (h && !clock.skip && !h.playing && !(h.cheer > 0)) h.play?.('command', { dur }); }
  light(p, c, i) { const L = this.arena.fxLight; L.position.copy(p); L.position.x += 2; L.position.y += 2; L.color.set(c); L.intensity = Math.min(i, 160) * 0.3; }
  // ---------- camera ----------
  shot(kind, A, D, cut = true) { return this.director.shot(kind, A, D, cut); }
  update(dt) {
    this.t += dt;
    const c = this.camera;
    this.director.update(dt);
    for (const s of this.sides) { s.c.update(dt); s.sh.position.set(s.c.obj.position.x, 0.06, s.c.obj.position.z); s.sh.visible = s.c.obj.visible; }
    for (const h of this.humans || []) h.update(dt);
    this.arena.fxLight.intensity = damp(this.arena.fxLight.intensity, 0, 6, dt);
    setPieces.update(this, dt);
    this.arena.update(dt, clock.t, c);
  }
  // ---------- HUD ----------
  buildHud() {
    this.hud = el(`<div class="bcard panel foe"></div><div class="bcard panel me"></div><div class="bmsg panel"></div><div class="bmenu"></div>`, 'bhud');
    this.cards = { E: this.hud.children[0], P: this.hud.children[1] }; this.msgEl = this.hud.children[2]; this.menu = this.hud.children[3];
  }
  card(s, fresh) {
    const key = s.mine ? 'P' : 'E', cd = this.cards[key], m = s.b.m, f = clamp(m.hp / m.stats.hp, 0, 1);
    if (fresh) {
      const team = s.mine ? G.S.party : this.trainer ? this.foes : null;
      const ty = DEX[m.id].types[0]; cd.style.setProperty('--tc', typeColor(ty));
      cd.innerHTML = `<div class="bh"><b>${monName(m)}</b>${!s.mine && !this.trainer && G.S.dex[m.id] === 2 ? '<span class="own" title="Caught">●</span>' : ''}<span class="lv">Lv ${m.lv}</span></div><div class="btags">${types(DEX[m.id].types)}<span class="stw"></span></div><div class="bar big"><em style="width:${f * 100}%"></em><i class="${hpClass(f)}" style="width:${f * 100}%"></i></div>${s.mine ? '<div class="hpn"></div><div class="xp"><i></i></div>' : ''}${team ? `<div class="team">${team.map((t) => `<i class="${t.hp > 0 ? '' : 'ko'}"></i>`).join('')}</div>` : ''}`;
      cd.classList.add('on');
      s.hpv = { f, trail: f, hp: m.hp, id: 0 };
    }
    this.drain(s, cd, f);
    cd.querySelector('.lv').innerHTML = `<small>Lv</small> ${m.lv}`;
    cd.querySelector('.stw').innerHTML = statusTag(m.status) + Object.entries(s.b.st).filter(([, v]) => v).map(([k, v]) => `<span class="stg ${v > 0 ? 'up' : 'dn'}">${{ atk: 'Atk', def: 'Def', spa: 'SpA', spd: 'SpD', spe: 'Spe', acc: 'Acc' }[k]} ${v > 0 ? '+' : ''}${v}</span>`).join('');
    if (s.mine) { cd.querySelector('.xp i').style.width = clamp(((m.exp - expFor(m.lv)) / (expFor(m.lv + 1) - expFor(m.lv))) * 100, 0, 100) + '%'; }
    const team = s.mine ? G.S.party : this.foes; cd.querySelectorAll('.team i').forEach((t, j) => t.classList.toggle('ko', team[j].hp <= 0));
  }
  // HP bar motion on the game clock: the fill drops fast and a pale trail follows after a beat.
  drain(s, cd, f) {
    const m = s.b.m, v = (s.hpv ||= { f, trail: f, hp: m.hp, id: 0 }), i = cd.querySelector('.bar i'), em = cd.querySelector('.bar em'), n = cd.querySelector('.hpn');
    const paint = () => { i.style.width = v.f * 100 + '%'; em.style.width = Math.max(v.f, v.trail) * 100 + '%'; i.className = hpClass(v.f); if (n) n.innerHTML = `<b>${Math.round(v.hp)}</b> / ${m.stats.hp}`; };
    cd.classList.toggle('low', f > 0 && f <= 0.2);
    if (v.goal === f && v.goalHp === m.hp) return;
    const f0 = v.f, h0 = v.hp, t0 = Math.max(v.trail, v.f), id = ++v.id, down = f < f0;
    v.goal = f; v.goalHp = m.hp;
    if (f0 === f) { v.hp = m.hp; v.trail = f; paint(); return; }
    const span = clamp(0.25 + Math.abs(f - f0) * 0.8, 0.3, 0.8);
    em.classList.toggle('gain', !down);
    if (down && !clock.skip) uiAnim(0.35, (t) => { if (v.id === id) cd.style.translate = t >= 0.35 ? '' : `${Math.sin(t * 70) * (1 - t / 0.35) * 0.4}em 0`; }, () => (cd.style.translate = ''));
    uiAnim(down ? span + 0.75 : span, (t) => {
      if (v.id !== id) return false;
      const k = ease.out(clamp(t / span, 0, 1)); v.f = lerp(f0, f, k); v.hp = lerp(h0, m.hp, k);
      v.trail = down ? lerp(t0, f, ease.io(clamp((t - span * 0.8 - 0.2) / 0.6, 0, 1))) : f;
      paint();
    }, () => { if (v.id === id) { v.f = v.trail = f; v.hp = m.hp; paint(); } });
  }
  async msg(t, dur) {
    (G.log ||= []).push(t); if (G.log.length > 400) G.log.splice(0, 200);
    this.say(t);
    if (clock.skip) return;
    const d = Math.max(0.5, (dur ?? clamp(0.55 + t.length * 0.018, 0.8, 2.2)) * (this.pace?.msg || 1)); let n = 0;
    await new Promise((res) => { const h = { tick: (dt) => { n += dt; if (n >= d || (n > 0.15 && hit('Enter', 'Space', 'KeyE')) || this.clicked) { this.clicked = false; popUI(h); res(); } }, battleMsg: 1 }; this.clicked = false; pushUI(h); });
  }
  // A pause the player can cut short.
  hold(d) { return clock.skip ? Promise.resolve() : new Promise((res) => { let n = 0; const h = { tick: (dt) => { n += dt; if (n >= d || (n > 0.15 && (hit('Enter', 'Space', 'KeyE') || this.clicked))) { this.clicked = false; popUI(h); res(); } }, battleMsg: 1 }; this.clicked = false; pushUI(h); }); }
  // Play a set piece; resolves once it is done (at once when skipping).
  piece(name, s, ...a) { return (!clock.skip && setPieces[name](this, s, ...a)) || Promise.resolve(null); }
  note(t) { this.say(t); (G.log ||= []).push(t); }
  say(t) { const e = this.msgEl; e.textContent = t; e.classList.add('on'); if (!clock.skip) e.animate([{ opacity: 0, translate: '0 0.4em' }, { opacity: 1, translate: '0 0' }], { duration: 180, easing: 'ease-out' }); }
  // ---------- actors ----------
  spawn(m, mine) {
    const s = { ...fitCreature(m), b: battler(m), mine, home: V3(0, 0, mine ? this.gap : -this.gap) };
    s.c.battle = true;
    s.c.obj.position.copy(s.home); s.c.obj.rotation.y = mine ? Math.PI : 0; s.c.obj.scale.setScalar(s.s); this.scene.add(s.c.obj);
    s.sh = this.arena.hd ? patch(0, 0, 0, s.r * 1.15 + 0.3, 0.3) : patch(0, 0, 0, s.r * 1.3 + 0.4, 0.45); this.scene.add(s.sh); s.c.update(0); if (!clock.skip) extents(s);
    this.sides.push(s); this[mine ? 'P' : 'E'] = s; return s;
  }
  drop(s) { if (!s) return; s.c.dispose(); s.sh.removeFromParent(); this.sides = this.sides.filter((x) => x !== s); }
  other(s) { return s === this.P ? this.E : this.P; }
  async sendOut(m, mine, wild) {
    this.drop(this[mine ? 'P' : 'E']);
    const first = !this.sent?.[mine ? 'P' : 'E']; (this.sent ||= {})[mine ? 'P' : 'E'] = true;
    const ace = !mine && this.leader && !wild && this.foes.length > 1 && this.foes.filter((f) => f.hp > 0).length === 1 && !clock.skip;
    if (ace) await lastStand(this, this.leader, m);
    const s = this.spawn(m, mine), o = s.c.obj, T = this.pace.fx; see(m.id);
    if (!wild) o.visible = false;
    let played = 0;
    const face = () => this.shot('face', s, { home: V3(0, 0, -s.home.z), h: s.h });
    if (wild && isRareFoe(this, m)) return rareEntrance(this, s);
    if (wild) {
      face();
      const from = s.home.clone().add(V3(-9, 0, -5)); s.c.move = 1; o.position.copy(from);
      this.piece('arrive', s);
      const yaw = Math.atan2(9, 5);
      await anim(0.8 * T, (k) => { o.position.lerpVectors(from, s.home, k); o.rotation.y = yaw * clamp((1 - k) * 4, 0, 1); s.c.move = clamp((1 - k) * 5, 0.2, 1); if (!s.c.hd && !s.c.float) o.position.y = Math.abs(Math.sin(k * 9.42)) * 0.25 * (1 - k); }, (t) => 1 - (1 - t) ** 2);
      o.rotation.y = 0; o.position.copy(s.home);
      s.c.move = 0;
    } else {
      this.note(mine ? `Go, ${nameOf(m)}!` : `${this.trainer.name} sent out ${nameOf(m)}!`);
      const show = !clock.skip && (ace || (first ? this.pace.showThrow : this.pace.showSwitch));
      if (!show) face();
      await this.piece('toss', s, { show, dur: this.pace.tier === 'boss' ? 0.9 : 0.75 });
      if (this.kind !== 'face') face();
      sfx('pop');
      // Notice if the set piece starts the intro itself, so it is not restarted.
      const play = s.c.play; if (play && !clock.skip) s.c.play = (n, ...a) => { const d = play.call(s.c, n, ...a); if (n === 'intro') played = d || 0; return d; };
      if (ace) { aceEntrance(this, s); this.cheer(1.2); } else this.cheer(0.6);
      await this.piece('sendOut', s);
      if (play) s.c.play = play;
      o.visible = true; o.scale.setScalar(s.s); s.c.flash(); o.position.copy(s.home);
    }
    if (wild || (s.h > 3.2 && !s.c.float)) this.piece('land', s); if (s.h > 3) this.shake(0.5);
    cry(DEX[m.id].no);
    const intro = played || s.c.play?.('intro') || 0;
    if (m.shiny && !clock.skip) await this.piece('shiny', s);
    else if (intro > 0) await wait(Math.min(intro, 0.5) * T); else await anim(0.4 * T, (k) => { s.c.lunge = -Math.sin(k * Math.PI) * 0.8; });
    this.card(s, true);
    if (wild) await this.msg(`A wild ${m.shiny ? 'shiny ' : ''}${nameOf(m)} appeared!`); else await wait(this.pace.tier === 'boss' ? clamp(intro - 0.5, 0.3, 0.7) : clamp(intro - 0.5, 0.2, 0.5) * T);
  }
  async recall(s) {
    await this.piece('recall', s);
    this.cards.P.classList.remove('on'); this.drop(s);
  }
  // ---------- flow ----------
  async run() {
    G.battle = this; const prev = G.view; this.prev = prev; this.scripted = Array.isArray(G.battleScript) && G.battleScript.length > 0;
    this.pace = paceFor(this, G, this.leader); const F = this.pace.fade;
    music(battleMusic(this)); sfx('whoosh');
    const need = [...G.S.party, ...this.foes].map((m) => m.id); loadCreatures(need);
    document.body.classList.add('wipe'); flashScreen('#fff', 0.8 * F); await fade(1, '#000', 450 * F); await loadCreatures(need);
    if (this.arenaLoad) this.enterArena((await this.arenaLoad) || this.biome);
    setBody('battle'); this.buildHud(); this.clickH = (e) => { if (!e.target.closest('button')) this.clicked = true; }; addEventListener('pointerdown', this.clickH);
    G.view = this; POST.reset(); rareStart(this);
    if (!clock.skip) {
      const known = [...G.S.party, ...this.foes].flatMap((m) => m.moves.map((x) => x.id));
      if (this.scripted) for (const sc of G.battleScript) for (const x of [sc?.p, sc?.e]) if (x) known.push(x.id || x);
      prewarmVFX(this, known);
    }
    this.gap = [...G.S.party, ...this.foes].some((m) => ['onix', 'gyarados'].includes(m.id)) ? 5.6 : 4.3;
    const me = makeHuman('red'); me.obj.position.set(-6, 0, this.gap + 6); me.obj.rotation.y = Math.PI; this.humans = [me];
    if (this.trainer) { const f = makeHuman(this.trainer.look); f.obj.position.set(1.5, 0, -this.gap - 5); this.humans.push(f); }
    this.humans.forEach((h) => this.scene.add(h.obj));
    this.director.placeTrainers(); const sweep = this.director.intro();
    this.introCard(); await fade(0, '#000', 350 * F); await sweep;
    const res = await this.loop();
    await fade(1, '#000', 350 * F);
    for (const f of this.onEnd) f();
    [...this.sides].forEach((s) => this.drop(s)); this.humans.forEach((h) => h.obj.removeFromParent()); this.fx.clear(); setPieces.cleanup(this); POST.reset(); this.arena.fxLight.intensity = 0;
    removeEventListener('pointerdown', this.clickH); this.hud.remove(); this.camera.clearViewOffset(); setBody(G.trailer ? 'cinematic' : 'play'); G.view = prev; G.battle = null; G.afterBattle?.();
    for (const m of G.S.party) { if (m.status === 'slp') m.status = null; }
    if (!G.trailer) await fade(0);
    if (res !== 'lose') for (const m of this.leveled) { const e = evoFor(m); if (e && m.hp > 0) await evolve(m, e); }
    return res;
  }
  introCard() {
    if (!this.trainer || clock.skip) return;
    const b = versusCard(this) || el(`<small>${this.leader ? esc(this.leader.gym) : this.trainer.boss ? 'Showdown' : 'Challenger'}</small><span class="vsn">${esc(this.leader ? 'Gym Challenge' : this.trainer.name)}</span>`, 'versus ' + (this.trainer.boss ? 'boss' : ''), this.hud);
    const life = Math.min(2.8, this.pace.intro + 0.2); b.style.animationDuration = life + 's';
    uiAfter(life, () => b.remove());
  }
  async loop() {
    if (this.leader && !clock.skip) { (G.log ||= []).push(`${this.trainer.name} wants to battle!`); await leaderIntro(this, this.leader, G); }
    else if (this.trainer) { const f = this.humans[1]; this.director.trainerShot(f); f.cheer = 0; if (!f.play?.('command', { dur: 1.3 }) && !f.play?.('point', { dur: 1.2 })) f.reach = 1; await this.msg(`${this.trainer.name} wants to battle!`, 1.1); f.reach = 0; }
    await this.sendOut(this.foes[0], false, !this.trainer); await this.sendOut(lead(), true);
    this.msgEl.classList.remove('on'); await this.director.faceOff();
    for (let turn = 0; ; turn++) {
      if (turn || clock.skip) this.shot('idle', this.P, this.E, false);
      const sc = this.nextScripted();
      const act = sc ? await this.scriptAction(sc) : await this.chooseAction(); this.msgEl.textContent = ''; this.msgEl.classList.remove('on'); this.armed = false;
      let eAct = sc ? this.scriptMove(this.E, sc.e, sc.eDmg, sc.eSurge || sc.surge === 'e', sc) : { mv: aiChoose(this.E.b, this.P.b, this.trainer ? this.trainer.smart ?? 0.5 : 0.25) };
      let acted = !sc || !!act.mv;
      if (act.run) {
        this.runs++; const ch = 0.65 + 0.2 * this.runs + (speedOf(this.P.b) >= speedOf(this.E.b) ? 0.3 : 0);
        if (Math.random() < ch) { sfx('whoosh'); this.P.c.obj.rotation.y = 0; this.P.c.move = 1; this.piece('escape', this.P); anim(0.6, (k) => (this.P.c.obj.position.z = this.P.home.z + k * 14), ease.in); await this.msg('Got away safely!'); return 'run'; }
        await this.msg("Can't escape!"); acted = false;
      } else if (act.sw) { this.note(`Come back, ${nameOf(this.P.b.m)}!`); await this.recall(this.P); await this.sendOut(act.sw, true); acted = false; }
      else if (act.item) {
        const it = ITEMS[act.item]; give(act.item, -1); acted = false;
        if (it.ball) { if (await this.tryCatch(act.item)) return 'caught'; }
        else {
          const hp0 = act.target.hp, t = useItem(act.target, act.item), here = act.target === this.P.b.m; if (it.cure && here) this.P.b.conf = 0; sfx('heal');
          const fx = this.piece('heal', this.P, it.cure ? 'cure' : it.pp ? 'pp' : it.revive ? 'revive' : 'heal'); this.card(this.P);
          if (here && act.target.hp > hp0) floatText(this.P.home.clone().setY(this.P.h + 0.4), '+' + (act.target.hp - hp0), 'heal', this.camera);
          await fx; await this.msg(`${G.S.name} used ${it.name}. ${t}`);
        }
      }
      if (!sc && this.foeSurge >= 100 && MOVES[eAct.mv.id].pow) { eAct.surge = true; this.foeSurge = -1; }
      if (act.surge) G.S.surge = 0;
      let order = eAct ? [[this.E, eAct]] : [];
      if (sc) { order = [act.mv && [this.P, act], eAct && [this.E, eAct]].filter(Boolean); if (sc.first === 'e' || sc.first === 'E' || (!sc.first && eAct?.surge && !act.surge)) order.reverse(); }
      else if (acted) {
        const pp = (MOVES[act.mv.id].pri || 0) + (act.surge ? 3 : 0), ep = (MOVES[eAct.mv.id].pri || 0) + (eAct.surge ? 1 : 0);
        const first = pp !== ep ? pp > ep : speedOf(this.P.b) > speedOf(this.E.b) || (speedOf(this.P.b) === speedOf(this.E.b) && rand() < 0.5);
        order = first ? [[this.P, act], [this.E, eAct]] : [[this.E, eAct], [this.P, act]];
      }
      this.P.b.flinch = this.E.b.flinch = false;
      for (const [s, a] of order) if (this.P.b.m.hp > 0 && this.E.b.m.hp > 0) await this.useMove(s, this.other(s), a);
      // residual
      for (const s of [this.P, this.E]) {
        const m = s.b.m; if (this.P.b.m.hp <= 0 || this.E.b.m.hp <= 0) break;
        if (m.status === 'psn' || m.status === 'brn') { const d = Math.max(1, Math.floor(m.stats.hp / 12)); const fx = this.piece('status', s, m.status, 'tick'); sfx('weak'); this.hurt(s, d, 'weak'); await fx; await this.msg(`${nameOf(m)} is hurt by ${m.status === 'psn' ? 'poison' : 'its burn'}!`); }
      }
      if (!act.surge) this.gainSurge(20);
      if (this.foeSurge >= 0) this.foeSurge = Math.min(100, this.foeSurge + 25);
      if (this.E.b.m.hp <= 0) {
        await this.faint(this.E); await this.reward(this.E.b.m);
        const next = this.foes.find((f) => f.hp > 0);
        if (!next) { await this.win(); return 'win'; }
        await this.sendOut(next, false);
      }
      if (this.P.b.m.hp <= 0) {
        await this.faint(this.P);
        if (!lead()) { music(null); this.hud.classList.add('dark'); await this.msg(`${G.S.name} is out of usable Pokémon!`, 1.8); return 'lose'; }
        const n = G.autoBattle || this.scripted ? this.bestSwitch() : await this.pickMon(true); await this.sendOut(n, true);
      }
    }
  }
  // ---------- scripted turns for capture: G.battleScript = [{ p, e, surge, pDmg, eDmg, first, hold, crit, miss, item, sw }] ----------
  nextScripted() {
    if (!Array.isArray(G.battleScript)) return null;
    while (G.battleScript.length) { const sc = G.battleScript.shift(); if (sc && typeof sc === 'object') { this.scripted = true; return sc; } }
    return null;
  }
  scriptMove(s, id, dmg, surge, sc) {
    if (id && typeof id === 'object') id = id.id;
    if (!id) return null;
    if (!MOVES[id]) { console.warn(`battleScript: unknown move "${id}"`); return null; }
    const crit = sc.crit === true || sc.crit === (s.mine ? 'p' : 'e');
    return { mv: { id, pp: MOVES[id].pp }, surge: !!surge && !!MOVES[id].pow, script: { dmg: typeof dmg === 'number' && isFinite(dmg) ? Math.max(0, dmg) : null, crit, miss: sc.miss === true || sc.miss === (s.mine ? 'p' : 'e') } };
  }
  async scriptAction(sc) {
    this.msgEl.classList.remove('on');
    const hold = sc.hold ?? sc.wait ?? 0.6; if (hold > 0) await wait(hold);
    if (sc.item && ITEMS[sc.item] && count(sc.item) && !(ITEMS[sc.item].ball && this.trainer)) return { item: sc.item, target: this.P.b.m };
    if (sc.sw !== undefined && G.S.party[sc.sw]?.hp > 0 && G.S.party[sc.sw] !== this.P.b.m) return { sw: G.S.party[sc.sw] };
    return this.scriptMove(this.P, sc.p, sc.pDmg, sc.surge && sc.surge !== 'e', sc) || {};
  }
  gainSurge(v) { G.S.surge = clamp(G.S.surge + v, 0, 100); }
  async win() {
    music('win'); const h = this.humans[0]; h.cheer = 1;
    this.cheer(1.5);
    if (this.P.b.m.hp > 0) await this.piece('victory', this.P);
    G.S.stats.wins++;
    if (this.trainer) {
      const prize = this.trainer.prize || 200; G.S.money += prize; await this.msg(`You defeated ${this.trainer.name}!`, 1.6);
      if (!this.scripted) { sfx('coin'); await this.msg(`You got ₽${prize} for winning!`); }
      if (this.leader && !clock.skip && !G.trailer) await badgeMoment(this, this.leader, G);
    } else await wait(0.4 * this.pace.fx);
  }
  // ---------- menus ----------
  bestSwitch() {
    const E = this.E.b;
    const sc = (m) => { const b = battler(m); const a = Math.max(...m.moves.map((x) => (MOVES[x.id].pow ? calcDamage(b, E, MOVES[x.id], false, true).dmg : 0))) / E.m.stats.hp; const d = Math.max(1, ...E.m.moves.map((x) => (MOVES[x.id].pow ? calcDamage(E, b, MOVES[x.id], false, true).dmg : 0))); return Math.min(a, 1) * (m.hp / d); };
    return G.S.party.filter((m) => m.hp > 0 && m !== this.P.b.m).sort((a, b) => sc(b) - sc(a))[0];
  }
  chooseAction() {
    const P = this.P.b, E = this.E.b;
    if (G.autoBattle) {
      const avail = P.m.moves.filter((x) => x.pp > 0);
      const best = (b) => Math.max(0, ...b.m.moves.filter((x) => x.pp && MOVES[x.id].pow).map((x) => calcDamage(b, E, MOVES[x.id], false, true).dmg)) / E.m.stats.hp;
      const ball = ['pokeball', 'greatball'].find(count);
      if (!this.trainer && ball && G.S.dex[E.m.id] !== 2 && catchChance(E.m, ball) > 0.4 && G.S.party.length < 6) return Promise.resolve({ item: ball });
      // Nothing but Splash: hand over to a teammate who can fight, or leave.
      if (ONLY_MOVE[P.m.id]) {
        const s = this.bestSwitch();
        if (s && best(battler(s)) > 0) return Promise.resolve({ sw: s });
        if (!this.trainer) return Promise.resolve({ run: 1 });
      }
      const pot = ['superpotion', 'potion'].find(count);
      if (pot && P.m.hp < P.m.stats.hp * 0.4 && this.trainer) return Promise.resolve({ item: pot, target: P.m });
      if (this.trainer && best(P) < 0.12) { const s = this.bestSwitch(); if (s && best(battler(s)) > best(P) * 2.5) return Promise.resolve({ sw: s }); }
      const dmgm = avail.filter((x) => MOVES[x.id].pow).sort((a, b) => calcDamage(P, E, MOVES[b.id], false, true).dmg - calcDamage(P, E, MOVES[a.id], false, true).dmg)[0];
      return Promise.resolve({ mv: dmgm || avail[0] || { id: 'struggle', pp: 1 }, surge: !!dmgm && G.S.surge >= 100 && !!this.trainer });
    }
    this.msgEl.classList.remove('on');
    return new Promise((res) => {
      const done = (a) => { popUI(h); this.menu.innerHTML = ''; this.armed = false; document.body.classList.remove('surging'); res(a); };
      let page = 'root', h; this.armed = false;
      const backBtn = `<button data-i="back" class="bk">${icon('back')}Back <kbd>Esc</kbd></button>`;
      const effTag = (mv) => { if (!mv.pow) return ''; const e = effectiveness(mv.type, DEX[E.m.id].types); return e === 0 ? `<em class="e0">${icon('close')}No effect</em>` : e > 1 ? `<em class="e2">${icon('up')}Super effective</em>` : e < 1 ? `<em class="e1">${icon('dn')}Not very effective</em>` : ''; };
      const render = (p) => {
        page = p; if (h) popUI(h); let html;
        if (p === 'root') {
          html = `<div class="bwho">What will ${monName(P.m)} do?</div><div class="cmds">${[['fight', 'Fight', 'fight'], ['bag', 'Bag', 'bag'], ['team', 'Pokémon', 'ball'], ['run', 'Run', 'run']].map(([k, l, i], n) => `<button data-i="${k}" class="cmd c-${k} ${k === 'run' && this.trainer ? 'off' : ''}" style="--n:${n}"><kbd>${n + 1}</kbd><span>${icon(i)}</span>${l}</button>`).join('')}</div>${this.surgeBar()}`;
        } else if (p === 'fight') {
          const ms = P.m.moves.some((x) => x.pp > 0) ? P.m.moves : [{ id: 'struggle', pp: 1 }]; this.ms = ms;
          html = `<div class="moves">${ms.map((x, n) => { const mv = MOVES[x.id]; return `<button data-i="${n}" class="mv ${x.pp ? '' : 'off'} ${this.armed ? 'hot' : ''}" style="--c:${typeColor(mv.type)};--n:${n}"><kbd>${n + 1}</kbd>${icon(mv.type, 'mvi')}<b>${mv.name}</b><span>${mv.type} · ${mv.pow ? (mv.half ? '½ HP' : mv.pow + ' pow') : 'status'}</span><strong class="pp">${x.pp}<small>/${mv.pp} PP</small></strong>${effTag(mv)}</button>`; }).join('')}</div><div class="row">${backBtn}${this.surgeBar()}</div>`;
        } else if (p === 'bag') {
          const items = Object.keys(G.S.bag).filter((k) => { const it = ITEMS[k]; return it.ball || it.heal || it.revive || it.cure || it.pp; });
          html = `<div class="list scroll">${items.map((k) => { const it = ITEMS[k]; const off = it.ball && this.trainer; return `<button data-i="${k}" class="it ${off ? 'off' : ''}"><span>${itemIcon(k)}</span><b>${it.name}</b><small>${it.ball ? (this.trainer ? 'Not on a trainer’s Pokémon' : Math.round(catchChance(E.m, k) * 100) + '% chance') : it.desc}</small><span>×${count(k)}</span></button>`; }).join('') || '<p>Nothing useful in your bag.</p>'}</div><div class="row">${backBtn}</div>`;
        } else if (p === 'team' || p === 'target') html = this.teamHtml(p === 'target' ? this.item : null) + `<div class="row">${backBtn}</div>`;
        this.menu.innerHTML = html; this.menu.dataset.page = p;
        h = nav(this.menu, pickB, { onBack: () => p !== 'root' && render(p === 'target' ? 'bag' : 'root'), horizontal: true, keys: () => { if (hit('KeyF', 'KeyR') && G.S.surge >= 100) { pickB('surge'); return true; } for (let n = 1; n <= 6; n++) if (hit('Digit' + n)) { const b = h.btns()[n - 1]; if (b && b.dataset.i !== 'back' && b.dataset.i !== 'surge') pickB(b.dataset.i); return true; } } });
        h.page = p; h.bmenu = 1; pushUI(h);
      };
      const pickB = (i) => {
        if (i === 'back') return render(page === 'target' ? 'bag' : 'root');
        if (i === 'surge') { if (G.S.surge < 100) return; this.armed = !this.armed; document.body.classList.toggle('surging', this.armed); if (this.armed) { sfx('surge'); this.piece('arm', this.P); } return render('fight'); }
        if (page === 'root') { if (i === 'run') { if (this.trainer) { this.note("There's no running from a trainer battle!"); return; } return done({ run: 1 }); } this.msgEl.classList.remove('on'); return render(i); }
        if (page === 'fight') { const mv = this.ms[+i]; if (mv.pp > 0) done({ mv, surge: this.armed && !!MOVES[mv.id].pow }); return; }
        if (page === 'bag') { if (ITEMS[i].ball) { if (!this.trainer) done({ item: i }); return; } this.item = i; return render('target'); }
        const m = G.S.party[+i];
        if (page === 'team') { if (m.hp > 0 && m !== P.m) done({ sw: m }); } else if (canUse(m, this.item)) done({ item: this.item, target: m });
      };
      render('root');
    });
  }
  surgeBar() { const v = G.S.surge; return `<button data-i="surge" class="surge ${v >= 100 ? 'ready' : 'off'} ${this.armed ? 'armed' : ''}" style="--v:${v}%" title="Charge builds as you fight. A Surge attack strikes first, never misses and deals 1.75× damage."><kbd>F</kbd>${icon('bolt')}<span>${this.armed ? 'Surge armed — pick an attack' : v >= 100 ? 'Surge ready' : 'Surge'}</span>${v < 100 ? `<b>${Math.floor(v)}%</b>` : ''}</button>`; }
  teamHtml(item) { return `<div class="list scroll">${G.S.party.map((m, n) => { const ok = item ? canUse(m, item) : m.hp > 0 && m !== this.P.b.m; return `<button data-i="${n}" class="tm ${ok ? '' : 'off'}"><kbd>${n + 1}</kbd><b>${monName(m)}</b><small>Lv ${m.lv}</small>${statusTag(m.status)}${hpBar(m)}<small>${m.hp}/${m.stats.hp}</small><span>${types(DEX[m.id].types)}</span></button>`; }).join('')}</div>`; }
  pickMon() {
    this.msgEl.classList.remove('on');
    return new Promise((res) => {
      this.menu.dataset.page = 'pick'; this.menu.innerHTML = '<div class="bwho">Choose your next Pokémon</div>' + this.teamHtml();
      const go = (i) => { const m = G.S.party[+i]; if (!m || m.hp <= 0) return; popUI(h); this.menu.innerHTML = ''; res(m); };
      const h = nav(this.menu, go, { start: G.S.party.findIndex((m) => m.hp > 0), keys: () => { for (let n = 1; n <= 6; n++) if (hit('Digit' + n)) { go(n - 1); return true; } } }); h.bmenu = 1; pushUI(h);
    });
  }
  // ---------- actions ----------
  hurt(s, d, cls = '') { const m = s.b.m; d = Math.min(m.hp, d); m.hp -= d; this.card(s); floatText(s.home.clone().setY(s.h + 0.4), '-' + d, cls, this.camera); return d; }
  heal(s, d) { const m = s.b.m; d = Math.min(m.stats.hp - m.hp, d); if (d <= 0) return; m.hp += d; this.card(s); floatText(s.home.clone().setY(s.h + 0.4), '+' + d, 'heal', this.camera); }
  tag(s, t, c = 'info') { floatText(s.home.clone().setY(s.h + 0.6), t, c, this.camera); }
  async useMove(A, D, { mv: slot, surge, script }) {
    const a = A.b, d = D.b, m = a.m, mv = MOVES[slot.id], nm = (A.mine ? '' : this.trainer ? 'Foe ' : 'Wild ') + nameOf(m);
    if (script) a.flinch = false;
    if (a.flinch) { a.flinch = false; const fx = this.piece('status', A, 'flinch'); this.tag(A, 'Flinched'); await fx; return this.msg(`${nm} flinched!`); }
    if (!script && m.status === 'slp') { if (m.slp-- > 0) { const fx = this.piece('status', A, 'slp', 'tick'); this.tag(A, 'Zzz'); await fx; return this.msg(`${nm} is fast asleep.`); } m.status = null; this.card(A); this.piece('status', A, 'wake'); await this.msg(`${nm} woke up!`); }
    if (!script && m.status === 'par' && rand() < (A.mine ? 0.18 : 0.25)) { const fx = this.piece('status', A, 'par', 'tick'); this.tag(A, 'Paralyzed'); await fx; return this.msg(`${nm} is paralyzed! It can't move!`); }
    if (a.conf > 0 && !script) {
      if (--a.conf === 0) { this.piece('status', A, 'calm'); await this.msg(`${nm} snapped out of confusion!`); }
      else if (rand() < 0.3) { const fx = this.piece('status', A, 'conf', 'tick'); await wait(0.25); sfx('hit'); A.c.wobble = 1; this.hurt(A, Math.max(1, Math.floor(calcDamage(a, a, MOVES.struggle, false, true).dmg * 0.8))); await fx; return this.msg(`${nm} hurt itself in confusion!`); }
    }
    if (slot.id !== 'struggle') slot.pp--;
    document.body.classList.add('cine');
    if (surge) {
      this.shot('attack', A, D); sfx('surge'); this.note(`${nm} unleashes a SURGE!`);
      this.cheer(1); this.command(A, 1.1);
      if (!clock.skip) { surgeCard(this, A, mv); document.body.classList.add('surging', 'surge-typed'); await this.piece('surgeCharge', A, mv); A.c.flash(); }
    }
    this.note(`${nm} used ${surge ? 'Surge ' : ''}${mv.name}!`);
    if (!surge && mv.pow) this.command(A);
    const forced = script?.dmg ?? null;
    const immune = !mv.self && effectiveness(mv.type, DEX[d.m.id].types) === 0 && mv.id !== 'struggle' && !(forced > 0);
    const acc = (mv.acc / 100) * (mv.always || mv.self ? 1 : clamp(stageMul(a.st.acc) * 0.5 + 0.5, 0.6, 1.3)) + (A.mine && mv.acc < 100 ? 0.05 : 0);
    const missed = script ? script.miss && !surge && !mv.self : !surge && !mv.self && !mv.always && acc < 1 && rand() > acc;
    // beginner's luck: the foe pulls punches a little
    let res = null, dealt = 0, fired = false, dodge = null;
    const impact = () => {
      fired = true;
      if (missed) { this.tag(D, 'Miss'); sfx('whoosh'); dodge = this.piece('miss', D, A, mv); return; }
      if (immune) { this.tag(D, 'Immune'); this.piece('immune', D); return; }
      if (!mv.pow) return;
      res = calcDamage(a, d, mv, surge, !!script);
      let dmg = res.dmg;
      if (script?.crit) { res.crit = true; dmg = Math.floor(dmg * 1.5); }
      if (forced !== null) { dmg = forced > 0 ? Math.max(1, Math.round(forced * d.m.stats.hp)) : 0; if (!res.eff) res.eff = 1; }
      else if (!A.mine) dmg = Math.max(1, Math.floor(dmg * (this.trainer?.soft || (this.trainer ? (G.S.badges.length ? 0.85 : 0.75) : 0.7))));
      const heavy = surge || res.crit || res.eff > 1 || dmg >= d.m.hp;
      dealt = this.hurt(D, dmg, res.eff > 1 ? 'super' : res.eff < 1 ? 'weak' : res.crit || surge ? 'crit' : '');
      sfx(heavy ? 'bighit' : res.eff < 1 ? 'weak' : 'hit');
      if (!clock.skip) clock.stop = surge ? 0.22 : heavy ? 0.13 : 0.06;
      this.shake(surge ? 1.4 : heavy ? 0.9 : res.eff < 1 ? 0.2 : 0.45); if (heavy) { flashScreen('#fff', surge ? 0.35 : 0.12); this.fov -= 6; }
      D.c.wobble = 1; D.c.flash(0xffffff, 0.9); D.c.play?.('hit', { power: heavy ? 1 : 0.5 });
      if (heavy) this.cheer(d.m.hp <= 0 ? 1.3 : 0.9);
      if (!clock.skip) setPieces.impact(this, A, D, { heavy: !!heavy, surge: !!surge, eff: res.eff, crit: res.crit, ko: d.m.hp <= 0 });
      const dir = D.home.clone().sub(A.home).normalize(), kb = (heavy ? 1.2 : 0.5);
      anim(0.5, (k) => { D.c.flash(0xff6040, (1 - k) * 0.7); const y = D.c.obj.position.y; D.c.obj.position.copy(D.home).addScaledVector(dir, Math.sin(Math.min(1, k) * Math.PI) * kb * (1 - k * 0.5)); D.c.obj.position.y = y; if (k >= 1) D.c.flash(); }, ease.out);
      if (!A.mine) this.gainSurge(Math.min(30, (dealt / d.m.stats.hp) * 60)); else if (!surge) this.gainSurge(res.eff > 1 || res.crit ? 15 : 5);
    };
    const imm = (mv.st === 'brn' && DEX[d.m.id].types.includes('fire')) || (mv.st === 'psn' && DEX[d.m.id].types.includes('poison')) || (mv.st === 'par' && DEX[d.m.id].types.includes('electric'));
    // Tell the effect how the move will turn out, and learn which follow-up beats it already showed.
    const failed = !mv.pow && (mv.heal ? m.hp >= m.stats.hp : mv.st ? !!d.m.status || imm : mv.conf ? !!d.conf : mv.stat ? ((T, [k, v]) => clamp(T.b.st[k] + v, -4, 4) === T.b.st[k])(mv.self ? A : D, mv.stat) : false);
    const outcome = { missed: !!missed, immune: !missed && immune, failed };
    await playMove(this, A, D, mv, surge, impact, outcome); if (!fired) impact();
    const shown = outcome.shown || {};
    const beat = (kind, ...args) => (shown[kind] === 'full' ? null : this.piece(kind === 'drain' ? 'heal' : kind, ...args));
    document.body.classList.remove('cine', 'surging', 'surge-typed'); if (dodge) await dodge; D.c.obj.position.copy(D.home);
    const dn = (D.mine ? '' : this.trainer ? 'Foe ' : 'Wild ') + nameOf(d.m);
    if (missed) return this.msg(`${nm}'s attack missed!`);
    if (immune) return this.msg(`It doesn't affect ${dn}…`);
    if (mv.nothing) return this.msg('But nothing happened!');
    if (res) {
      if (res.crit) await this.msg('A critical hit!', 0.7);
      if (res.eff > 1) await this.msg("It's super effective!", 0.8); else if (res.eff < 1) await this.msg("It's not very effective…", 0.8); else if (!res.crit) await wait(0.25 * this.pace.fx);
      if (mv.drain) { if (m.hp < m.stats.hp) await beat('drain', A, 'drain', D); this.heal(A, Math.max(1, Math.floor(dealt * mv.drain))); }
      if (mv.recoil) { A.c.wobble = 1; A.c.play?.('hit', { power: 0.3 }); } if (mv.recoil) this.hurt(A, Math.max(1, Math.floor(dealt * mv.recoil)));
    }
    const second = !mv.pow || (script ? (mv.ch || 0) >= 1 : rand() < (mv.ch || 0));
    if (mv.heal) { if (m.hp >= m.stats.hp) return this.msg(`${nm}'s HP is full!`); const fx = beat('heal', A, 'move'); this.heal(A, Math.floor(m.stats.hp * mv.heal)); await fx; return this.msg(`${nm} regained health!`); }
    if (!second || d.m.hp <= 0) return;
    if (mv.flinch && (script ? mv.flinch >= 1 : rand() < mv.flinch)) d.flinch = true;
    if (mv.st) {
      if (!d.m.status && !imm) { d.m.status = mv.st; if (mv.st === 'slp') d.m.slp = script ? 1 : randi(1, 2); this.card(D); const fx = beat('status', D, mv.st); this.tag(D, STATUS[mv.st][0]); await fx; await this.msg(`${dn} ${STATUS[mv.st][2]}!`); } else if (!mv.pow) await this.msg('But it failed!');
    } else if (mv.conf) { if (!d.conf) { d.conf = script ? 3 : randi(2, 4); const fx = beat('status', D, 'conf'); this.tag(D, 'Confused'); await fx; await this.msg(`${dn} became confused!`); } else if (!mv.pow) await this.msg('But it failed!'); }
    if (mv.stat) { const [k, v] = mv.stat, T = mv.self ? A : D, o = T.b.st[k]; T.b.st[k] = clamp(o + v, -4, 4); if (o === T.b.st[k]) { if (!mv.pow) await this.msg(`${STATNAMES[k]} won't go any ${v > 0 ? 'higher' : 'lower'}!`); } else { this.card(T); const fx = beat('stat', T, k, v, shown.stat === 'light'); this.tag(T, `${STATNAMES[k]}`, v > 0 ? 'up' : 'dn'); await fx; await this.msg(`${mv.self ? nm : dn}'s ${STATNAMES[k]} ${Math.abs(v) > 1 ? 'sharply ' : ''}${v > 0 ? 'rose' : 'fell'}!`, 0.8); } }
  }
  async faint(s) {
    this.cards[s.mine ? 'P' : 'E'].classList.remove('on'); this.shot('face', s, this.other(s)); sfx('faint');
    const o = s.c.obj;
    await this.piece('faint', s);
    o.visible = false; o.position.copy(s.home); s.b.m.status = null;
    await this.msg(`${s.mine ? '' : this.trainer ? 'Foe ' : 'Wild '}${nameOf(s.b.m)} fainted!`);
  }
  async reward(foe) {
    if (G.showcase) return;
    const P = this.P.b.m, grown = [];
    for (const m of G.S.party) {
      if (m.hp <= 0) continue;
      const g = expGain(foe, m, !!this.trainer, m === P);
      if (m === P) {
        await this.msg(`${nameOf(m)} gained ${g} Exp. Points!${G.S.party.length > 1 ? ' (the team shares some too)' : ''}`, 0.9);
        const tell = (t) => { this.card(this.P); return this.msg(t); };
        const up = clock.skip ? null : async (gain) => { this.card(this.P); const fx = this.piece('levelUp', this.P); levelCard(this, m, gain); await fx; await this.hold(0.4); await this.msg(`${nameOf(m)} grew to Lv. ${m.lv}!`, 2); };
        if (await grantExp(m, g, tell, up)) this.leveled.add(m); this.card(this.P);
      }
      else if (await grantExp(m, g, (t) => this.msg(t, 0.9), clock.skip ? null : async () => { grown.push(m); })) this.leveled.add(m);
    }
    await this.grownMsg(grown);
  }
  // Several level-ups share one line so a full team doesn't stall every knockout.
  async grownMsg(L) { if (L.length) await this.msg(L.length === 1 ? `${nameOf(L[0])} grew to Lv. ${L[0].lv}!` : `${L.map((m) => `${nameOf(m)} (Lv. ${m.lv})`).join(', ')} grew stronger!`, 1.1); }
  async tryCatch(item) {
    const E = this.E, m = E.b.m, ch = catchChance(m, item), ok = rand() < ch || G.forceCatch; rareThrown(m, ok);
    this.note(`${G.S.name} threw a ${ITEMS[item].name}!`); document.body.classList.add('cine');
    const n = ok ? 3 : clamp(Math.floor(ch * 4), 0, 2);
    const done = await this.piece('capture', E, { item, ok: !!ok, n });
    if (typeof done === 'function') this.onEnd.push(done);
    if (ok) {
      music('win'); this.cards.E.classList.remove('on'); E.c.obj.visible = false;
      catchCard(this, m, G.S.dex[m.id] !== 2 && !!G.S.flags.dex);
      const isNew = G.S.dex[m.id] !== 2; if (m.status === 'slp') m.status = null; m.met = this.where || '';
      await this.msg(`Gotcha! ${m.shiny ? 'Shiny ' : ''}${nameOf(m)} was caught!`, 1.8);
      const grown = [];
      for (const q of G.S.party) if (q.hp > 0 && !G.showcase && (await grantExp(q, Math.round(expGain(m, q, false, q === this.P.b.m) * 0.8), (t) => this.msg(t, 0.9), clock.skip ? null : async () => { grown.push(q); }))) this.leveled.add(q);
      await this.grownMsg(grown);
      const boxed = addMon(m); G.S.stats.caught++;
      if (isNew && G.S.flags.dex) await this.msg(`${nameOf(m)}'s data was added to the Pokédex.`);
      if (boxed) await this.msg(`Your party is full, so ${nameOf(m)} was sent to the PC.`);
      document.body.classList.remove('cine'); return true;
    }
    E.c.obj.visible = true; E.c.obj.scale.setScalar(E.s);
    document.body.classList.remove('cine');
    await this.msg(['Oh no! It broke free!', 'Aww! It appeared to be caught!', 'Aargh! Almost had it!'][n]); return false;
  }
}
const setBody = (c) => { document.body.className = document.body.classList.contains('nohud') ? c + ' nohud' : c; };
export const canUse = (m, id) => { const it = ITEMS[id]; if (it.revive) return m.hp <= 0; if (m.hp <= 0) return false; return !!((it.heal && m.hp < m.stats.hp) || (it.cure && m.status) || (it.pp && m.moves.some((x) => x.pp < MOVES[x.id].pp))); };
