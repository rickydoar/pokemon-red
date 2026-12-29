import * as THREE from 'three';
import { anim, wait, ease, rand, randi, clamp, lerp, damp, clock, hit, patch, glowTex } from './core.js';
import { FX, V3, rv, addMat } from './fx.js';
import { G, give, count, see, addMon, lead } from './state.js';
import { DEX, MOVES, ITEMS, STATUS, STATNAMES, typeColor, effectiveness, nameOf, mkMove, setSpecies, evoFor, useItem, battler, speedOf, stageMul, calcDamage, aiChoose, catchChance, expGain, expFor, addExp } from './data.js';
import { makeCreature, makeBall, makeHuman, loadCreatures } from './models.js';
import { sfx, cry, music } from './audio.js';
import { indoorLight } from './env.js';
import { getArena } from './arena.js';
import { playMove, look, motif } from './movefx.js';
import { prewarmVFX, setPieces } from './hd/vfx/index.js';
import { POST } from './hd/shared.js';
import { Director } from './hd/director.js';
import { el, esc, types, statusTag, hpClass, hpBar, monName, nav, pushUI, popUI, choose, floatText, flashScreen, fade, icon, itemIcon, uiAnim, uiAfter } from './ui.js';

export const moveLine = (id) => { const m = MOVES[id]; return `${types([m.type])} <b>${m.name}</b> <small>${m.pow ? (m.half ? '½ HP' : 'Pow ' + m.pow) : 'Status'} · Acc ${m.acc}</small>`; };

// ---------- growth helpers shared with menus ----------
export async function learnMove(m, id, tell) {
  if (m.moves.some((x) => x.id === id)) return false;
  const nm = MOVES[id].name;
  if (m.moves.length < 4) { m.moves.push(mkMove(id)); sfx('item'); await tell(`${nameOf(m)} learned ${nm}!`); return true; }
  let idx;
  if (G.autoBattle || G.battle?.scripted) { const sc = (i) => MOVES[i].pow * (DEX[m.id].types.includes(MOVES[i].type) ? 1.5 : 1); let w = 0; m.moves.forEach((x, i) => { if (sc(x.id) < sc(m.moves[w].id)) w = i; }); idx = sc(id) > sc(m.moves[w].id) ? w : -1; }
  else idx = await choose('', `${nameOf(m)} wants to learn ${nm} (${MOVES[id].type}, ${MOVES[id].pow ? 'power ' + MOVES[id].pow : 'status'}). Forget which move?`, [...m.moves.map((x, i) => ({ value: i, html: moveLine(x.id) })), { value: -1, html: `<b>Don't learn ${nm}</b>` }], { back: -1 });
  if (idx < 0) { await tell(`${nameOf(m)} did not learn ${nm}.`); return false; }
  const old = MOVES[m.moves[idx].id].name; m.moves[idx] = mkMove(id); sfx('item');
  await tell(`1, 2, and… poof! ${nameOf(m)} forgot ${old} and learned ${nm}!`); return true;
}
export async function grantExp(m, amt, tell) {
  const ups = addExp(m, amt);
  if (ups.length) { sfx('level'); const tot = {}; ups.forEach((u) => Object.entries(u.gain).forEach(([k, v]) => (tot[k] = (tot[k] || 0) + v))); await tell(`${nameOf(m)} grew to Lv. ${m.lv}! (${Object.entries(tot).filter(([, v]) => v).map(([k, v]) => `${STATNAMES[k]} +${v}`).join(', ')})`); }
  for (const u of ups) for (const id of u.learn) await learnMove(m, id, tell);
  return ups.length > 0;
}

// Fit any creature to a readable battle size.
function fitCreature(m, boost = 1.8, maxH = 3.4) {
  const c = makeCreature(m.id, m.shiny);
  // The smallest bodies get a little extra so they stay readable across the field.
  const tiny = clamp((1.3 - Math.max(c.height, c.radius * 1.35) * boost) / 0.4, 0, 1);
  const k = Math.min(boost * (1 + tiny * 0.18), (maxH / c.height) * (['onix', 'gyarados'].includes(m.id) ? 1.15 : 1), (maxH * (['onix', 'gyarados'].includes(m.id) ? 1.1 : 0.8)) / c.radius);
  return { c, s: c.scale * k, h: c.height * k, r: Math.max(0.7, c.radius * k), cy: c.center * k };
}

// Shared box-free stage for evolution.
let evoStage;
export async function evolve(m, to) {
  const from = m.id;
  if (G.autoBattle && clock.skip) { setSpecies(m, to); G.S.dex[to] = 2; for (const id of evoMoves(m, from)) await learnMove(m, id, async () => {}); return; }
  if (!evoStage) {
    const sc = new THREE.Scene(); const L = indoorLight(sc, 0xa0b8ff, 0x201030, 1.2, 0x05040c); L.castShadow = false;
    const fl = new THREE.Mesh(new THREE.CircleGeometry(6, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1a1830, roughness: 0.3, metalness: 0.5 })); sc.add(fl);
    for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.RingGeometry(3 + i * 0.8, 3.1 + i * 0.8, 64).rotateX(-Math.PI / 2), addMat(0x6080ff, 3)); r.position.y = 0.02; sc.add(r); }
    const dome = new THREE.Mesh(new THREE.SphereGeometry(40, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { c: { value: new THREE.Color() } }, vertexShader: 'varying vec3 v; void main(){ v=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'uniform vec3 c; varying vec3 v; void main(){ float a=atan(v.z,v.x); float ray=.5+.5*sin(a*24.+sin(a*7.)*2.); float h=exp(-abs(v.y-.08)*5.); gl_FragColor=vec4(vec3(.012,.01,.04)+(c*.12+vec3(.03,.03,.12))*h*(.75+.25*ray),1.); }' })); sc.add(dome);
    for (let i = 0; i < 60; i++) { const a = i * 2.4, s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: new THREE.Color(0.5, 0.6, 1.2), blending: THREE.AdditiveBlending, depthWrite: false })); s.position.set(Math.cos(a) * 30, 4 + (i * 7.3) % 20, Math.sin(a) * 30); s.scale.setScalar(0.25 + (i % 5) * 0.12); sc.add(s); }
    evoStage = { scene: sc, fx: new FX(sc), dome };
  }
  const prev = G.view, { scene, fx } = evoStage, cam = G.camera, ui = document.body.className;
  loadCreatures([from, to]); await fade(1); await loadCreatures([from, to]); setBody('cinematic');
  const A = fitCreature(m, 1.8, 3.0), Bm = fitCreature({ id: to, shiny: m.shiny }, 1.8, 3.4);
  scene.add(A.c.obj, Bm.c.obj); A.c.obj.scale.setScalar(A.s); Bm.c.obj.visible = false; Bm.c.obj.scale.setScalar(Bm.s);
  const box = el('', 'bmsg panel'); const old = nameOf(m), col = typeColor(DEX[to].types[0]);
  evoStage.dome.material.uniforms.c.value.set(col); const size = Math.max(A.h, Bm.h, Bm.r * 1.3); let ang = -0.6, dist = 3 + size * 1.5, spin = 0.25;
  G.view = { scene, fx, update(dt) { A.c.update(dt); Bm.c.update(dt); ang += dt * spin; cam.position.set(Math.sin(ang) * dist, 0.8 + size * 0.6, Math.cos(ang) * dist); cam.lookAt(0, size * 0.45, 0); cam.fov = 45; cam.updateProjectionMatrix(); if (rand() < 0.5) fx.star.spawn(V3(rand(-8, 8), rand(0, 8), rand(-8, 8)), V3(0, 0.3, 0), { c: 0x8090ff, size: 0.3, life: 2 }); } };
  await fade(0); sfx('alert'); box.textContent = `What? ${old} is evolving!`; await wait(1.4); box.textContent = '';
  sfx('surge'); spin = 1.1; fx.pillar(V3(), col, Math.max(1.4, size * 0.7), 4.5, 16);
  await anim(1, (k) => { A.c.flash(0xcfe0ff, k * 3); dist -= 0.01; });
  let t = 0.5;
  for (let i = 0; i < 14; i++) { const on = i % 2 === 0; A.c.obj.visible = on; Bm.c.obj.visible = !on; Bm.c.flash(0xcfe0ff, 3); t *= 0.84; sfx('blip'); for (let j = 0; j < 30; j++) { const o = rv(3.5).setY(rand(0, 2.5)); fx.glow.spawn(o, o.clone().negate().multiplyScalar(1.5), { c: col, I: 3, size: 0.15 * size, life: 0.6 }); } if (i === 8) sfx('surge'); await wait(t); }
  flashScreen('#fff', 1); sfx('bighit'); A.c.obj.visible = false; Bm.c.obj.visible = true; spin = 0.35; ang = -0.8; dist = 3.2 + size * 1.6;
  fx.burst(V3(0, Bm.cy, 0), col, 150, 16, { s: 1.6, l: 1.8 }); fx.burst(V3(0, Bm.cy, 0), 0xffffff, 50, 12, { pool: 'star', s: 2, l: 2 }); fx.ring(V3(0, 0.1, 0), col, 12, 1.2); motif(fx, DEX[to].types[0], V3(0, Bm.cy, 0), 60, 10, 1.5);
  await anim(0.8, (k) => { Bm.c.flash(0xcfe0ff, (1 - k) * 3); Bm.c.obj.scale.setScalar(Bm.s * (0.8 + 0.2 * k)); }, ease.back); Bm.c.flash();
  setSpecies(m, to); G.S.dex[to] = 2; cry(DEX[to].no); sfx('badge');
  box.textContent = `Congratulations! ${old} evolved into ${DEX[to].name}!`; await wait(2.6);
  box.remove(); await fade(1); A.c.dispose(); Bm.c.dispose(); fx.clear(); G.view = prev; document.body.className = ui; await fade(0);
  for (const id of evoMoves(m, from)) await learnMove(m, id, G.tell);
}
const evoMoves = (m, from) => DEX[m.id].learn.filter(([l, id]) => l <= m.lv && !DEX[from].learn.some((e) => e[1] === id) && !m.moves.some((x) => x.id === id)).slice(0, 3).map((e) => e[1]);

// ======================= battle =======================
export function runBattle(opts) { return new Battle(opts).run(); }

class Battle {
  constructor(o) {
    Object.assign(this, o); // foes, biome, trainer:{name, look, smart, boss, prize, surge}
    this.arena = getArena(o.biome || 'meadow'); this.scene = this.arena.scene; this.camera = G.camera;
    this.fx = (getArenaCacheFx[this.arena.id] ||= new FX(this.scene)); this.fx.clear();
    this.camPos = V3(10, 6, 12); this.camLook = V3(); this.tPos = V3(); this.tLook = V3(); this.fov = 45; this.tFov = 45; this.sh = 0; this.t = 0; this.runs = 0;
    this.leveled = new Set(); this.sides = []; this.orbit = 0.55; this.foeSurge = this.trainer?.surge ? 40 : -1;
    this.gap = 6;
    this.director = new Director(this);
  }
  shake(v) { this.sh = Math.max(this.sh, v); }
  light(p, c, i) { const L = this.arena.fxLight; L.position.copy(p); L.position.x += 2; L.position.y += 2; L.color.set(c); L.intensity = Math.min(i, 160) * 0.3; }
  // ---------- camera ----------
  shot(kind, A, D, cut = true) {
    if (this.director.hd || kind === 'custom') return this.director.shot(kind, A, D, cut);
    const d = D ? D.home.clone().sub(A.home).normalize() : V3(0, 0, -1), side = V3(1, 0, 0);
    const big = Math.max(A?.h || 1.5, D?.h || 1.5);
    let p, l, fov = 45;
    switch (kind) {
      case 'idle': p = V3(Math.sin(this.orbit) * 15, 4.6 + big * 0.5, Math.cos(this.orbit) * 15); l = V3(-0.8, 0.9 + big * 0.2, 0.3); p.multiplyScalar(0.9); break;
      case 'attack': { // low three-quarter close-up of the attacker
        const r = 3.2 + A.h * 1.5; p = A.home.clone().addScaledVector(d, r * 0.8).addScaledVector(side, r * (rand() < 0.7 ? 0.75 : -0.75)).setY(A.cy * 0.9 + 0.3); l = A.home.clone().setY(A.cy); fov = 40; this.drift = side.clone().multiplyScalar(0.4); break; }
      case 'chase': p = A.home.clone().addScaledVector(d, -5 - A.h).addScaledVector(side, 3.5).setY(A.h + 1.2); l = D.home.clone().setY(D.cy * 0.8); fov = 50; break;
      case 'impact': { const r = 5 + D.h * 1.8 + A.h * 0.4; p = D.home.clone().addScaledVector(d, -r * 0.75).addScaledVector(side, r * 0.85).setY(D.cy + 0.8); l = D.home.clone().setY(D.cy); fov = 42; break; }
      case 'side': { const mid = A.home.clone().lerp(D.home, 0.5); p = mid.addScaledVector(side, this.gap * 2.1 + 3).addScaledVector(d, this.gap * 0.6).setY(1.6 + big * 0.6); l = A.home.clone().lerp(D.home, 0.5).setY(big * 0.5); fov = 48; break; }
      case 'wide': p = V3(13, 9, 9 * (A.mine ? 1 : -1)); l = V3(0, 1, 0); fov = 50; break;
      case 'face': { const r = 3.6 + A.h * 1.7; p = A.home.clone().addScaledVector(d, r).addScaledVector(side, r * 0.5).setY(A.cy + 0.6); l = A.home.clone().setY(A.cy); fov = 40; break; }
    }
    if (!p) return this.director.shot('custom', A, D, cut);
    if (kind !== 'attack') this.drift = side.clone().multiplyScalar(kind === 'idle' ? 0 : 0.3);
    this.director.legacy(kind, p, l, fov, cut);
  }
  update(dt) {
    this.t += dt;
    const c = this.camera;
    if (this.director.hd) this.director.update(dt);
    else {
    if (this.kind === 'idle') { this.orbit = (this.camera.aspect < 1.2 ? 0.4 : 0.68) + Math.sin(this.t * 0.15) * 0.1; const big = Math.max(this.P?.h || 1.5, this.E?.h || 1.5), rr = Math.min(18, this.gap * 1.6 + 4 + big * 0.8 + Math.min(1.5, this.P?.r || 1) * 0.6); this.tPos.set(Math.sin(this.orbit) * rr, 2.6 + big * 0.55, Math.cos(this.orbit) * rr); this.tLook.set(0, 0.7 + big * 0.35, 0.8); }
    this.director.update(dt);
    }
    for (const s of this.sides) { s.c.update(dt); s.sh.position.set(s.c.obj.position.x, 0.06, s.c.obj.position.z); s.sh.visible = s.c.obj.visible; }
    for (const h of this.humans || []) h.update(dt);
    this.arena.fxLight.intensity = damp(this.arena.fxLight.intensity, 0, 6, dt);
    if (this.armed && this.P && rand() < 0.6) { const an = rand(0, 6.28); this.fx.glow.spawn(this.P.home.clone().add(V3(Math.cos(an) * this.P.r, 0.1, Math.sin(an) * this.P.r)), V3(0, 4, 0), { c: 0xffc040, c2: 0xff4020, I: 4, size: 0.4, life: 0.6 }); }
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
    const d = dur ?? clamp(0.55 + t.length * 0.018, 0.8, 2.2); let n = 0;
    await new Promise((res) => { const h = { tick: (dt) => { n += dt; if (n >= d || (n > 0.15 && hit('Enter', 'Space', 'KeyE')) || this.clicked) { this.clicked = false; popUI(h); res(); } }, battleMsg: 1 }; this.clicked = false; pushUI(h); });
  }
  note(t) { this.say(t); (G.log ||= []).push(t); }
  say(t) { const e = this.msgEl; e.textContent = t; e.classList.add('on'); if (!clock.skip) e.animate([{ opacity: 0, translate: '0 0.4em' }, { opacity: 1, translate: '0 0' }], { duration: 180, easing: 'ease-out' }); }
  // ---------- actors ----------
  spawn(m, mine) {
    const s = { ...fitCreature(m), b: battler(m), mine, home: V3(0, 0, mine ? this.gap : -this.gap) };
    s.c.battle = true;
    s.c.obj.position.copy(s.home); s.c.obj.rotation.y = mine ? Math.PI : 0; s.c.obj.scale.setScalar(s.s); this.scene.add(s.c.obj);
    s.sh = this.arena.hd ? patch(0, 0, 0, s.r * 1.15 + 0.3, 0.3) : patch(0, 0, 0, s.r * 1.3 + 0.4, 0.45); this.scene.add(s.sh); s.c.update(0);
    this.sides.push(s); this[mine ? 'P' : 'E'] = s; return s;
  }
  drop(s) { if (!s) return; s.c.dispose(); s.sh.removeFromParent(); this.sides = this.sides.filter((x) => x !== s); }
  other(s) { return s === this.P ? this.E : this.P; }
  async throwArc(ball, a, b, h = 3, t = 0.6, trail) { await anim(t, (k) => { ball.position.lerpVectors(a, b, k); ball.position.y += Math.sin(k * Math.PI) * h; ball.rotation.x += 0.3; if (trail) this.fx.glow.spawn(ball.position, V3(), { c: trail, I: 3, size: 0.5, life: 0.35 }); }, ease.lin); }
  async sendOut(m, mine, wild) {
    this.drop(this[mine ? 'P' : 'E']);
    const s = this.spawn(m, mine), o = s.c.obj, c = s.home.clone().setY(s.cy); see(m.id);
    if (!wild) o.visible = false;
    let played = 0;
    this.shot('face', s, { home: V3(0, 0, -s.home.z), h: s.h });
    if (wild) {
      const from = s.home.clone().add(V3(-9, 0, -5)); s.c.move = 1;
      if (s.c.hd) {
        const yaw = Math.atan2(9, 5);
        await anim(0.8, (k) => { o.position.lerpVectors(from, s.home, k); o.rotation.y = yaw * clamp((1 - k) * 4, 0, 1); s.c.move = clamp((1 - k) * 5, 0.2, 1); }, (t) => 1 - (1 - t) ** 2);
        o.rotation.y = 0; o.position.copy(s.home);
      } else await anim(0.7, (k) => { o.position.lerpVectors(from, s.home, k); o.position.y = Math.abs(Math.sin(k * 6.28)) * 0.5; }, ease.out);
      s.c.move = 0;
    } else {
      this.note(mine ? `Go, ${nameOf(m)}!` : `${this.trainer.name} sent out ${nameOf(m)}!`);
      const hum = this.humans[mine ? 0 : 1]; const ball = makeBall('pokeball', 0.2); this.scene.add(ball);
      const start = hum ? hum.obj.position.clone().setY(1.6) : s.home.clone().add(V3(0, 2, 6)); if (hum) hum.cheer = 0, (hum.reach = 1);
      sfx('whoosh'); await this.throwArc(ball, start, s.home.clone().setY(1), 2.5, 0.5, 0xffffff); if (hum) hum.reach = 0;
      ball.removeFromParent(); sfx('pop');
      // Notice if the set piece starts the intro itself, so it is not restarted.
      const play = s.c.play; if (play && !clock.skip) s.c.play = (n, ...a) => { const d = play.call(s.c, n, ...a); if (n === 'intro') played = d || 0; return d; };
      const hd = !clock.skip && setPieces.sendOut(this, s);
      if (hd) await hd;
      if (play) s.c.play = play;
      if (hd) { o.visible = true; o.scale.setScalar(s.s); s.c.flash(); o.position.copy(s.home); }
      else {
      o.visible = true; this.light(c, 0xffffff, 200);
      this.fx.sprite(c, 0xffffff, 7, 0.4); this.fx.burst(c, 0xfff0e0, 50, 10); this.fx.ring(s.home.clone().setY(0.1), 0xffffff, 5, 0.6);
      await anim(0.45, (k, r) => { o.scale.setScalar(Math.max(0.01, s.s * k)); s.c.flash(0xffffff, (1 - r) * 4); o.position.y = Math.sin(r * Math.PI) * 0.6; }, ease.back); s.c.flash(); o.position.y = 0;
      }
    }
    if (!played) this.fx.dust(s.home, 10, this.arena.dust, s.r); if (s.h > 3) this.shake(0.5);
    cry(DEX[m.id].no); if (m.shiny) this.fx.burst(c, 0xffe080, 40, 6, { pool: 'star', s: 1.8, l: 1.5 });
    const intro = played || s.c.play?.('intro') || 0;
    if (intro > 0) await wait(Math.min(intro, 0.5)); else await anim(0.4, (k) => { s.c.lunge = -Math.sin(k * Math.PI) * 0.8; });
    this.card(s, true);
    if (wild) await this.msg(`A wild ${m.shiny ? 'shining ' : ''}${nameOf(m)} appeared!`); else await wait(clamp(intro - 0.5, 0.3, 0.7));
  }
  async recall(s) {
    const p = s.home.clone().setY(s.cy); this.shot('face', s, this.other(s)); sfx('pop'); this.fx.beam(this.arena.hd ? this.humans[0].obj.position.clone().setY(1.5) : p.clone().add(V3(0, 1, 10)), p, 0xff3020, 0.5, 0.2);
    await anim(0.4, (k) => { s.c.flash(0xff2010, 3); s.c.obj.scale.setScalar(s.s * (1 - k) + 0.01); }, ease.in); this.cards.P.classList.remove('on'); this.drop(s);
  }
  // ---------- flow ----------
  async run() {
    G.battle = this; const prev = G.view; this.prev = prev; this.scripted = Array.isArray(G.battleScript) && G.battleScript.length > 0;
    music(this.trainer?.boss ? 'boss' : 'battle'); sfx('whoosh');
    const need = [...G.S.party, ...this.foes].map((m) => m.id); loadCreatures(need);
    document.body.classList.add('wipe'); flashScreen('#fff', 0.8); await fade(1, '#000', 450); await loadCreatures(need);
    setBody('battle'); this.buildHud(); this.clickH = (e) => { if (!e.target.closest('button')) this.clicked = true; }; addEventListener('pointerdown', this.clickH);
    G.view = this; POST.reset(); prewarmVFX(this);
    this.gap = [...G.S.party, ...this.foes].some((m) => ['onix', 'gyarados'].includes(m.id)) ? 5.6 : 4.3;
    const me = makeHuman('red'); me.obj.position.set(-6, 0, this.gap + 6); me.obj.rotation.y = Math.PI; this.humans = [me];
    if (this.trainer) { const f = makeHuman(this.trainer.look); f.obj.position.set(1.5, 0, -this.gap - 5); this.humans.push(f); }
    this.humans.forEach((h) => this.scene.add(h.obj));
    let sweep;
    if (this.arena.hd) { this.director.placeTrainers(); sweep = this.director.intro(); }
    else {
    this.kind = 'intro'; this.camK = 20; this.camPos.set(-14, 9, -10);
    sweep = anim(1.5, (k) => { const a = lerp(-2.2, -0.6, k); this.tPos.set(Math.sin(a) * 16, lerp(10, 4, k), Math.cos(a) * 16); this.tLook.set(0, 1.5, -2); }, ease.out);
    }
    this.introCard(); await fade(0, '#000', 350); await sweep;
    const res = await this.loop();
    await fade(1, '#000', 350);
    [...this.sides].forEach((s) => this.drop(s)); this.humans.forEach((h) => h.obj.removeFromParent()); this.fx.clear(); setPieces.cleanup(this); POST.reset(); this.arena.fxLight.intensity = 0;
    removeEventListener('pointerdown', this.clickH); this.hud.remove(); this.camera.clearViewOffset(); setBody(G.trailer ? 'cinematic' : 'play'); G.view = prev; G.battle = null; G.afterBattle?.();
    for (const m of G.S.party) { if (m.status === 'slp') m.status = null; }
    if (!G.trailer) await fade(0);
    if (res !== 'lose') for (const m of this.leveled) { const e = evoFor(m); if (e && m.hp > 0) await evolve(m, e); }
    return res;
  }
  introCard() {
    if (!this.trainer || clock.skip) return;
    const b = el(`<small>${this.trainer.boss ? 'Showdown' : 'Challenger'}</small><span class="vsn">${esc(this.trainer.name)}</span>`, 'versus ' + (this.trainer.boss ? 'boss' : ''), this.hud);
    uiAfter(2.8, () => b.remove());
  }
  async loop() {
    if (this.trainer && this.arena.hd) { const f = this.humans[1]; this.director.trainerShot(f); f.cheer = 0; f.reach = 1; await this.msg(`${this.trainer.name} wants to battle!`, 1.1); f.reach = 0; }
    else if (this.trainer) { const f = this.humans[1]; this.tPos.copy(f.obj.position).add(V3(1.2, 1.5, 3.6)); this.tLook.copy(f.obj.position).setY(1.2); this.camPos.copy(this.tPos); this.camLook.copy(this.tLook); f.cheer = 0; f.reach = 1; await this.msg(`${this.trainer.name} wants to battle!`, 1.1); f.reach = 0; }
    await this.sendOut(this.foes[0], false, !this.trainer); await this.sendOut(lead(), true);
    if (this.arena.hd) { this.msgEl.classList.remove('on'); await this.director.faceOff(); }
    for (let turn = 0; ; turn++) {
      if (turn || !this.arena.hd || clock.skip) this.shot('idle', this.P, this.E, false);
      const sc = this.nextScripted();
      const act = sc ? await this.scriptAction(sc) : await this.chooseAction(); this.msgEl.textContent = ''; this.msgEl.classList.remove('on'); this.armed = false;
      let eAct = sc ? this.scriptMove(this.E, sc.e, sc.eDmg, sc.eSurge || sc.surge === 'e', sc) : { mv: aiChoose(this.E.b, this.P.b, this.trainer ? this.trainer.smart ?? 0.5 : 0.25) };
      let acted = !sc || !!act.mv;
      if (act.run) {
        this.runs++; const ch = 0.65 + 0.2 * this.runs + (speedOf(this.P.b) >= speedOf(this.E.b) ? 0.3 : 0);
        if (Math.random() < ch) { sfx('whoosh'); this.fx.dust(this.P.home, 14, this.arena.dust); this.P.c.obj.rotation.y = 0; this.P.c.move = 1; anim(0.6, (k) => (this.P.c.obj.position.z = this.P.home.z + k * 14)); await this.msg('Got away safely!'); return 'run'; }
        await this.msg("Can't escape!"); acted = false;
      } else if (act.sw) { await this.msg(`Come back, ${nameOf(this.P.b.m)}!`, 0.6); await this.recall(this.P); await this.sendOut(act.sw, true); acted = false; }
      else if (act.item) {
        const it = ITEMS[act.item]; give(act.item, -1); acted = false;
        if (it.ball) { if (await this.tryCatch(act.item)) return 'caught'; }
        else { this.shot('face', this.P, this.E); const t = useItem(act.target, act.item); if (it.cure && act.target === this.P.b.m) this.P.b.conf = 0; sfx('heal'); this.fx.pillar(this.P.home, 0x60ff90, this.P.r + 0.5, 1, 6); motif(this.fx, 'fairy', this.P.home.clone().setY(this.P.cy), 20, 4); this.card(this.P); await this.msg(`${G.S.name} used ${it.name}. ${t}`); }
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
        if (m.status === 'psn' || m.status === 'brn') { const d = Math.max(1, Math.floor(m.stats.hp / 12)); this.shot('face', s, this.other(s)); motif(this.fx, m.status === 'psn' ? 'poison' : 'fire', s.home.clone().setY(s.cy), 24, 4); s.c.wobble = 1; sfx('weak'); this.hurt(s, d, 'weak'); await this.msg(`${nameOf(m)} is hurt by ${m.status === 'psn' ? 'poison' : 'its burn'}!`); }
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
  // ---------- scripted turns for capture: G.battleScript = [{ p, e, surge, pDmg, eDmg, first, hold }] ----------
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
    return { mv: { id, pp: MOVES[id].pp }, surge: !!surge && !!MOVES[id].pow, script: { dmg: typeof dmg === 'number' && isFinite(dmg) ? Math.max(0, dmg) : null, crit } };
  }
  async scriptAction(sc) {
    this.msgEl.classList.remove('on');
    const hold = sc.hold ?? sc.wait ?? 0.6; if (hold > 0) await wait(hold);
    return this.scriptMove(this.P, sc.p, sc.pDmg, sc.surge && sc.surge !== 'e', sc) || {};
  }
  gainSurge(v) { G.S.surge = clamp(G.S.surge + v, 0, 100); }
  async win() {
    music('win'); const h = this.humans[0]; h.cheer = 1;
    const hdv = !clock.skip && this.P.b.m.hp > 0 && setPieces.victory(this, this.P);
    if (hdv) await hdv;
    else if (this.P.b.m.hp > 0) { this.shot('face', this.P, this.E); this.camK = 2; this.drift = V3(1.2, 0.2, 0); if (!this.P.c.play?.('happy')) anim(1.2, (k) => (this.P.c.obj.position.y = Math.abs(Math.sin(k * 6.28)) * 0.5)); }
    G.S.stats.wins++;
    if (this.trainer) { const prize = this.trainer.prize || 200; G.S.money += prize; await this.msg(`You defeated ${this.trainer.name}!`, 1.6); if (this.scripted) return; sfx('coin'); await this.msg(`You got ₽${prize} for winning!`); } else await wait(0.4);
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
        if (i === 'surge') { if (G.S.surge < 100) return; this.armed = !this.armed; document.body.classList.toggle('surging', this.armed); if (this.armed) { sfx('surge'); this.fx.ring(this.P.home.clone().setY(0.1), 0xffa020, 6, 0.6); } return render('fight'); }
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
    if (a.flinch) { a.flinch = false; this.tag(A, 'Flinched'); return this.msg(`${nm} flinched!`); }
    if (!script && m.status === 'slp') { if (m.slp-- > 0) { this.tag(A, 'Zzz'); return this.msg(`${nm} is fast asleep.`); } m.status = null; this.card(A); await this.msg(`${nm} woke up!`); }
    if (!script && m.status === 'par' && rand() < (A.mine ? 0.18 : 0.25)) { motif(this.fx, 'electric', A.home.clone().setY(A.cy), 14, 4); sfx('electric'); this.tag(A, 'Paralyzed'); return this.msg(`${nm} is paralyzed! It can't move!`); }
    if (a.conf > 0 && !script) {
      if (--a.conf === 0) await this.msg(`${nm} snapped out of confusion!`);
      else if (rand() < 0.3) { sfx('hit'); A.c.wobble = 1; this.hurt(A, Math.max(1, Math.floor(calcDamage(a, a, MOVES.struggle, false, true).dmg * 0.8))); return this.msg(`${nm} hurt itself in confusion!`); }
    }
    if (slot.id !== 'struggle') slot.pp--;
    document.body.classList.add('cine');
    if (surge) {
      this.shot('attack', A, D); sfx('surge'); this.note(`${nm} unleashes a SURGE!`);
      const hds = !clock.skip && setPieces.surgeCharge(this, A, mv);
      if (hds) { document.body.classList.add('surging'); await hds; A.c.flash(); } else {
      const L = look(mv.type); this.fx.pillar(A.home, L.c, A.r + 0.8, 1.4, 30); this.fx.ring(A.home.clone().setY(0.1), 0xffc040, 9, 0.9); A.c.move = 0;
      document.body.classList.add('surging');
      await anim(1.0, (k) => { A.c.flash(L.c, 0.5 + Math.sin(k * 40) * 0.3); this.light(A.home, L.c, 150); this.tFov = 32; this.shake(0.15); for (let i = 0; i < 5; i++) { const an = k * 14 + i; this.fx.glow.spawn(A.home.clone().add(V3(Math.cos(an) * (A.r + 0.6), rand(0, A.h), Math.sin(an) * (A.r + 0.6))), V3(0, 6, 0), { c: 0xffd060, c2: L.c, I: 5, size: 0.5, life: 0.6 }); } });
      A.c.flash(); flashScreen(typeof L.c === 'string' ? L.c : '#a060ff', 0.25);
      }
    }
    this.note(`${nm} used ${surge ? 'Surge ' : ''}${mv.name}!`);
    const forced = script?.dmg ?? null;
    const immune = !mv.self && effectiveness(mv.type, DEX[d.m.id].types) === 0 && mv.id !== 'struggle' && !(forced > 0);
    const acc = (mv.acc / 100) * (mv.always || mv.self ? 1 : clamp(stageMul(a.st.acc) * 0.5 + 0.5, 0.6, 1.3)) + (A.mine && mv.acc < 100 ? 0.05 : 0);
    const missed = !script && !surge && !mv.self && !mv.always && acc < 1 && rand() > acc;
    // beginner's luck: the foe pulls punches a little
    let res = null, dealt = 0, fired = false;
    const impact = () => {
      fired = true;
      if (missed) { this.tag(D, 'Miss'); sfx('whoosh'); const s0 = D.home.clone(); anim(0.4, (k) => D.c.obj.position.copy(s0).add(V3(Math.sin(k * Math.PI) * 1.8, 0, 0))); return; }
      if (immune) { this.tag(D, 'Immune'); return; }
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
      if (!clock.skip) setPieces.impact(this, A, D, { heavy: !!heavy, surge: !!surge, eff: res.eff, crit: res.crit, ko: d.m.hp <= 0 });
      const dir = D.home.clone().sub(A.home).normalize(), kb = (heavy ? 1.2 : 0.5);
      anim(0.5, (k) => { D.c.flash(0xff6040, (1 - k) * 0.7); const y = D.c.obj.position.y; D.c.obj.position.copy(D.home).addScaledVector(dir, Math.sin(Math.min(1, k) * Math.PI) * kb * (1 - k * 0.5)); D.c.obj.position.y = y; if (k >= 1) D.c.flash(); }, ease.out);
      if (!A.mine) this.gainSurge(Math.min(30, (dealt / d.m.stats.hp) * 60)); else if (!surge) this.gainSurge(res.eff > 1 || res.crit ? 15 : 5);
    };
    await playMove(this, A, D, mv, surge, impact); if (!fired) impact();
    document.body.classList.remove('cine', 'surging'); D.c.obj.position.copy(D.home);
    const dn = (D.mine ? '' : this.trainer ? 'Foe ' : 'Wild ') + nameOf(d.m);
    if (missed) return this.msg(`${nm}'s attack missed!`);
    if (immune) return this.msg(`It doesn't affect ${dn}…`);
    if (res) {
      if (res.crit) await this.msg('A critical hit!', 0.7);
      if (res.eff > 1) await this.msg("It's super effective!", 0.8); else if (res.eff < 1) await this.msg("It's not very effective…", 0.8); else if (!res.crit) await wait(0.25);
      if (mv.drain) this.heal(A, Math.max(1, Math.floor(dealt * mv.drain)));
      if (mv.recoil) this.hurt(A, Math.max(1, Math.floor(dealt * mv.recoil)));
    }
    const second = !mv.pow || (script ? (mv.ch || 0) >= 1 : rand() < (mv.ch || 0));
    if (mv.heal) { if (m.hp >= m.stats.hp) return this.msg(`${nm}'s HP is full!`); this.heal(A, Math.floor(m.stats.hp * mv.heal)); return this.msg(`${nm} regained health!`); }
    if (!second || d.m.hp <= 0) return;
    if (mv.flinch && (script ? mv.flinch >= 1 : rand() < mv.flinch)) d.flinch = true;
    if (mv.st) {
      const imm = (mv.st === 'brn' && DEX[d.m.id].types.includes('fire')) || (mv.st === 'psn' && DEX[d.m.id].types.includes('poison')) || (mv.st === 'par' && DEX[d.m.id].types.includes('electric'));
      if (!d.m.status && !imm) { d.m.status = mv.st; if (mv.st === 'slp') d.m.slp = script ? 1 : randi(1, 2); this.card(D); this.tag(D, STATUS[mv.st][0]); await this.msg(`${dn} ${STATUS[mv.st][2]}!`); } else if (!mv.pow) await this.msg('But it failed!');
    } else if (mv.conf) { if (!d.conf) { d.conf = script ? 3 : randi(2, 4); this.tag(D, 'Confused'); await this.msg(`${dn} became confused!`); } else if (!mv.pow) await this.msg('But it failed!'); }
    if (mv.stat) { const [k, v] = mv.stat, T = mv.self ? A : D, o = T.b.st[k]; T.b.st[k] = clamp(o + v, -4, 4); if (o === T.b.st[k]) { if (!mv.pow) await this.msg(`${STATNAMES[k]} won't go any ${v > 0 ? 'higher' : 'lower'}!`); } else { this.card(T); this.tag(T, `${STATNAMES[k]}`, v > 0 ? 'up' : 'dn'); await this.msg(`${mv.self ? nm : dn}'s ${STATNAMES[k]} ${Math.abs(v) > 1 ? 'sharply ' : ''}${v > 0 ? 'rose' : 'fell'}!`, 0.8); } }
  }
  async faint(s) {
    this.cards[s.mine ? 'P' : 'E'].classList.remove('on'); this.shot('face', s, this.other(s)); sfx('faint');
    const o = s.c.obj;
    const hdf = !clock.skip && setPieces.faint(this, s);
    if (hdf) await hdf;
    else await anim(0.35, (k) => { s.c.lunge = -k; });
    if (hdf) {}
    else if (s.mine || this.trainer) { await anim(0.6, (k) => { o.rotation.z = k * 0.5; s.c.flash(0xff2010, 2); o.scale.setScalar(Math.max(0.01, s.s * (1 - k))); }, ease.in); this.fx.burst(s.home.clone().setY(0.6), 0xff4020, 30, 6); }
    else { await anim(0.6, (k) => { o.rotation.z = k * 1.3; o.position.y = -k * s.h * 0.4; }, ease.in); this.fx.dust(s.home, 16, this.arena.dust, s.r, 1.3); this.fx.burst(s.home.clone().setY(0.8), 0xffffff, 16, 4, { pool: 'star' }); }
    o.visible = false; o.position.copy(s.home); s.b.m.status = null;
    await this.msg(`${s.mine ? '' : this.trainer ? 'Foe ' : 'Wild '}${nameOf(s.b.m)} fainted!`);
  }
  async reward(foe) {
    if (G.showcase) return;
    const P = this.P.b.m;
    for (const m of G.S.party) {
      if (m.hp <= 0) continue;
      const g = expGain(foe, m, !!this.trainer, m === P);
      if (m === P) { await this.msg(`${nameOf(m)} gained ${g} Exp. Points!${G.S.party.length > 1 ? ' (the team shares some too)' : ''}`, 0.9); if (await grantExp(m, g, (t) => { this.card(this.P); this.fx.pillar(this.P.home, 0xffd060, this.P.r + 0.5, 1); return this.msg(t); })) this.leveled.add(m); this.card(this.P); }
      else if (await grantExp(m, g, (t) => this.msg(t, 0.9))) this.leveled.add(m);
    }
  }
  async tryCatch(item) {
    const E = this.E, m = E.b.m, ch = catchChance(m, item), ok = rand() < ch || G.forceCatch;
    this.note(`${G.S.name} threw a ${ITEMS[item].name}!`); document.body.classList.add('cine');
    const ball = makeBall(item, 0.24); this.scene.add(ball); const hum = this.humans[0]; hum.reach = 1;
    this.shot('chase', this.P, E); sfx('whoosh'); const c = E.home.clone().setY(E.cy);
    await this.throwArc(ball, hum.obj.position.clone().setY(1.8), c.clone().add(V3(0, 0.3, E.r * 0.5)), 3, 0.65, 0xfff0d0); hum.reach = 0;
    sfx('pop'); clock.stop = clock.skip ? 0 : 0.1; this.shot('impact', this.P, E);
    const top = E.home.clone().add(V3(0, E.h + 1, 0.8)), b0 = ball.position.clone(); ball.rotation.set(0, 0.6, 0); ball.userData.top.rotation.x = -0.8;
    this.fx.sprite(b0, 0xffffff, 5, 0.3);
    await anim(0.25, (k) => ball.position.lerpVectors(b0, top, k), ease.out);
    this.fx.beam(top, c, 0xff3020, 0.5, 0.35);
    await anim(0.5, (k) => { E.c.flash(0xff2010, 3); E.c.obj.scale.setScalar(Math.max(0.01, E.s * (1 - k))); E.c.obj.position.lerpVectors(E.home, top, k); }, ease.in);
    E.c.obj.visible = false; E.c.flash(); E.c.obj.scale.setScalar(E.s); E.c.obj.position.copy(E.home); ball.userData.top.rotation.x = 0;
    this.tPos.copy(top).set(top.x + 1.8, 1.1, top.z + 2.6); this.tLook.set(top.x, 0.35, top.z); this.drift = null; this.camK = 5; this.director.focusOn(top.clone().setY(0.3), 0.6);
    await anim(0.8, (k) => { ball.position.y = 0.24 + (k < 0.45 ? (top.y - 0.24) * (1 - (k / 0.45) ** 2) : Math.abs(Math.sin(((k - 0.45) / 0.55) * 6.28)) * 0.8 * (1 - k)); }, ease.lin);
    const n = ok ? 3 : clamp(Math.floor(ch * 4), 0, 2);
    for (let i = 0; i < n; i++) { await wait(0.35); sfx('shake'); ball.userData.btn.emissive.set(0xff2010); ball.userData.btn.emissiveIntensity = 5; await anim(0.5, (k) => { ball.rotation.z = Math.sin(k * Math.PI * 2) * 0.6 * (1 - k * 0.4); }); ball.rotation.z = 0; ball.userData.btn.emissiveIntensity = 0.5; }
    await wait(0.45);
    if (ok) {
      sfx('catch'); music('win'); this.fx.burst(ball.position, 0xffe080, 30, 5, { pool: 'star', s: 1.2, l: 1.5 }); this.fx.ring(ball.position.clone().setY(0.1), 0xffd060, 3, 0.8); this.cards.E.classList.remove('on');
      const isNew = G.S.dex[m.id] !== 2; if (m.status === 'slp') m.status = null; m.met = this.where || '';
      await this.msg(`Gotcha! ${nameOf(m)} was caught!`, 1.8);
      ball.removeFromParent();       for (const q of G.S.party) if (q.hp > 0 && !G.showcase && (await grantExp(q, Math.round(expGain(m, q, false, q === this.P.b.m) * 0.8), (t) => this.msg(t, 0.9)))) this.leveled.add(q);
      const boxed = addMon(m); G.S.stats.caught++;
      if (isNew && G.S.flags.dex) await this.msg(`${nameOf(m)}'s data was added to the Pokédex.`);
      if (boxed) await this.msg(`Your party is full, so ${nameOf(m)} was sent to the PC.`);
      document.body.classList.remove('cine'); return true;
    }
    ball.removeFromParent(); sfx('pop'); E.c.obj.visible = true; this.fx.sprite(c, 0xffffff, 6, 0.3); this.fx.burst(c, 0xffffff, 40, 9);
    await anim(0.3, (k) => E.c.obj.scale.setScalar(Math.max(0.01, E.s * k)), ease.back);
    document.body.classList.remove('cine');
    await this.msg(['Oh no! It broke free!', 'Aww! It appeared to be caught!', 'Aargh! Almost had it!'][n]); return false;
  }
}
const getArenaCacheFx = {};
const setBody = (c) => { document.body.className = document.body.classList.contains('nohud') ? c + ' nohud' : c; };
export const canUse = (m, id) => { const it = ITEMS[id]; if (it.revive) return m.hp <= 0; if (m.hp <= 0) return false; return !!((it.heal && m.hp < m.stats.hp) || (it.cure && m.status) || (it.pp && m.moves.some((x) => x.pp < MOVES[x.id].pp))); };
