import * as THREE from 'three';
import { G } from '../../../../state.js';
import { anim, ease, wait, clock, clamp, damp, smooth, rand, lerp } from '../../../../core.js';
import { makeEnv, mixEnv } from '../../../../hd/light.js';
import { POST, toon } from '../../../../hd/shared.js';
import { makeField } from '../../../../hd/arenas/rock/stone.js';
import { makeFlames, makeHalos, makeSparks, makeShafts } from '../../../../hd/arenas/rock/fx.js';
import { boulder, column } from '../../../../hd/arenas/rock/geo.js';
import { Atlas, CKit, FONT } from '../../../../hd/rooms/civic/kit.js';
import { text, fill, grad } from '../../../../hd/rooms/civic/paint.js';
import { GYM } from '../layout/gym.js';
import { LOOKS, has } from '../shared.js';
import { Kit, KIND, P, addSplit, ROCKS, PI, TAU, count, dynUniforms, setDyn, gymMat, addMesh, stone, metal, glow, disc, earthBadge, rocketR } from './gym/kit.js';
import { ROOMS, SWITCHES, inRoom, mid, ridePath } from './gym/plan.js';
import { makeFloor } from './gym/floor.js';
import { Banners, makeTrail, makeGrit, makeColumn } from './gym/fx.js';
import { gateKit } from './gym/props.js';
import { buildHalls, colliders } from './gym/halls.js';

// Viridian Gym: Giovanni's fortress of basalt, ochre and bronze.

const SUN = new THREE.Vector3(0.4, 0.85, 0.45).normalize();
const ENV = {
  sunDir: SUN.toArray(), sunColor: 0xffdcb0, sunPower: 2.3, ambSky: [0.44, 0.42, 0.56], ambGround: [0.40, 0.31, 0.27],
  fog: 0x1c1418, fogDensity: 0.006, cloudShadow: 0, wind: 0.3, shafts: 0, charFill: [0.16, 0.14, 0.15], bloom: 1.15, vignette: 0.14, grade: 0.8,
};
const CAM = { pitch: 0.72, dist: 14, minPitch: 0.48, maxYaw: 0.35, maxDist: 19 };
const gateOf = (b) => GYM.gates.find((g) => g.id === b.id) || { hw: (b.box?.[0] ?? 2.5) - 0.5, flag: b.until, at: [b.x, b.z] };
const gateGeo = new Map();

LOOKS.gymgate = (A, b) => {
  const g = gateOf(b), key = g.hw + (g.side ? 's' : '');
  if (!gateGeo.has(key)) { const K = gateKit(g.hw, !!g.side); gateGeo.set(key, K.geometry()); K.release(); }
  const mat = A.gym?.gateMat || gymMat(makeField(), dynUniforms([0, 0, 0, 0], [0, 0, 0, 0]), { lift: 0.6 });
  const m = new THREE.Mesh(gateGeo.get(key), mat); m.castShadow = m.receiveShadow = true;
  const o = new THREE.Group(); o.add(m); o.userData.body = m;
  return o;
};

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const quiet = () => clock.skip || G.noRender;

function build(ctx) {
  const { A, D } = ctx;
  for (const [x, z, r] of D.keep || []) ctx.take(x, z, r);
  for (const [x, z, a, b] of colliders()) b === undefined ? A.circ(x, z, a) : A.rect(x, z, a, b);
  if (G.noRender) return;

  A.cam = { ...CAM };
  const envA = makeEnv(ENV), envB = makeEnv({ ...ENV, sunColor: 0xffb8a0, ambSky: [0.46, 0.36, 0.46], vignette: 0.22 });
  const envC = makeEnv({ ...ENV, sunColor: 0xfff0dc, sunPower: 2.5, ambSky: [0.5, 0.5, 0.62], vignette: 0.08 });
  mixEnv(A.light.env, envA, envA, 0);
  A.scene.background = new THREE.Color(0x140e10);
  A.scene.fog = new THREE.FogExp2(envA.fog, envA.fogDensity);
  A.light.sun.shadow.camera.far = 50;

  const root = new THREE.Group(); root.name = 'vir_gym';
  const H = buildHalls();
  const T = ROOMS.throne, VR = ROOMS.vault, gio = GYM.spots.giovanni;

  // light shafts
  const beams = [], shafts = [];
  const beam = (x, z, w, i) => { const L = 16, a = [x + SUN.x * L, SUN.y * L, z + SUN.z * L], b = [x, -0.3, z]; beams.push({ a, b, w }); shafts.push({ a, b, w0: w * 0.6, w1: w, i }); };
  beam(gio[0], gio[1] + 0.5, 2.6, 1);
  for (const n of ['hall1', 'hall2']) { const [x, z] = mid(ROOMS[n]); beam(x - 5, z, 2.2, 0.7); beam(x + 5, z, 2.2, 0.7); }
  beam(...mid(ROOMS.foyer), 2, 0.7);

  const F = makeField({ fires: H.fires, pools: H.pools, beams, half: 46, shade: [0.5, 3, 12, 0.75], yRange: 10, fireH: 3.2, wobble: 2,
    haze: [22, 0.03, 14, 0.55], hazeCol: [0.06, 0.04, 0.05], beamCol: [0.22, 0.16, 0.1] });
  const U = dynUniforms([T[0] - 5, T[1] - 8, T[2] + 5, T[3]], [VR[0] - 6, VR[1] - 2, VR[2], VR[3]]);
  const mat = gymMat(F, U);
  A.gym = { gateMat: gymMat(F, U, { lift: 0.55 }) };

  const floor = makeFloor(F, U); root.add(floor.mesh);
  const B = new Banners();
  for (const [x, y, z, ry, w, h, col, style, amp] of H.banners) B.hang(H.W, x, y, z, ry, w, h, col, style, amp ?? 0.5);
  root.add(B.build(F, U));
  addSplit(root, H.W, mat, false); addSplit(root, H.K, mat, true);
  H.W.release(); H.K.release();
  root.add(signs(H.signs));

  root.add(makeFlames(H.flames, F), makeHalos(H.halos, F), makeSparks(H.flames, { per: 6, rise: 3.5, size: 0.05 }));
  root.add(makeShafts(shafts, [1, 0.72, 0.42], 0.22), makeGrit(H.grit));
  const motes = [];
  for (const r of Object.values(ROOMS)) { const n = Math.ceil(((r[2] - r[0]) * (r[3] - r[1])) / 30); for (let i = 0; i < n; i++) motes.push({ x: lerp(r[0], r[2], Math.random()), y: rand(0, 3), z: lerp(r[1], r[3], Math.random()), s: 1 }); }
  root.add(makeSparks(motes, { per: 3, rise: 4, col: [1.3, 0.9, 0.5], size: 0.04, speed: 0.07, spread: 3, drift: 1 }));

  // throne fires ignite pair by pair, nearest the door first
  const pairs = [H.throneFlames.slice(2), H.throneFlames.slice(0, 2)].map((l) => {
    const g = new THREE.Group();
    g.add(makeFlames(l, F), makeHalos(l.map((f) => ({ x: f.x, y: f.y + 0.8, z: f.z, r: 2.6, c: [0.45, 0.14, 0.04], push: 1 })), F), makeSparks(l, { per: 10, rise: 4 }));
    root.add(g); return { g, l };
  });

  // the great crest: Earth Badge in front, the Rocket R behind
  const crest = makeCrest(H.crest, F, U); root.add(crest.obj, crest.halo);

  // rock lid over the secret vault
  const lid = makeLid(mat); root.add(lid);

  const rides = GYM.arrows.map((a) => {
    const pts = ridePath(a), acc = [0];
    for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    return { a, pts, acc, len: acc[acc.length - 1], bonus: !!a.bonus };
  });
  const trail = makeTrail(rides); root.add(trail.mesh);
  const pillar = makeColumn(0xff5030); pillar.mesh.position.set(gio[0], 0, gio[1]); pillar.mesh.scale.set(1.6, 12, 1.6); root.add(pillar.mesh);

  // ------------------------------------------------------------ state
  const st = {
    reveal: 0, revealT: 0, fall: 0, fallT: 0, lid: 0, excite: 0, flash: 0, col: 0,
    ride: null, sw: floor.sw.map(() => ({ on: 0, run: 0, forced: false, t: 0 })), gates: [], lit: [0, 0], near: 0, busy: 0, hold: 0,
  };
  const live = (a) => !has(a.stage) && !has('giovanni');
  const opened = (s) => has(s.flag) || has('b_' + s.gate.id);
  const vaultSw = SWITCHES.find((s) => s.gate.side);
  const vaultOpen = () => !vaultSw || opened(vaultSw) || st.sw[floor.sw.indexOf(vaultSw)]?.forced || (G.player && inRoom(VR, G.player.x, G.player.z, 1.5));
  const fx = () => (quiet() ? null : A.fx);

  function snap() {
    st.ride = null; trail.mesh.visible = false; floor.ride.w = 0;
    GYM.arrows.forEach((a, i) => floor.arrows[i].set(live(a) ? 1 : 0, 0));
    floor.sw.forEach((s, i) => { const o = opened(s) ? 1 : 0; Object.assign(st.sw[i], { on: o, run: o, forced: false, t: 0 }); floor.switches[i].set(o, o); });
    st.fall = st.fallT = has('giovanni') ? 1 : 0;
    st.reveal = st.revealT = 0; st.near = 0; st.hold = 0; st.busy++;
    st.lit = [0, 0]; st.excite = st.flash = st.col = 0;
    st.lid = vaultOpen() ? 1 : 0;
    for (const g of st.gates) { g.k = g.open ? 1 : 0; g.forced = false; pose(g); }
    apply();
  }

  function pose(g) {
    const v = g.view; if (!v) return;
    v.obj.visible = g.k < 1;
    v.obj.position.set(g.b.x, 0, g.b.z);
    const body = v.obj.userData.body || v.obj.children[0];
    const k = g.k, shake = k > 0 && k < 1 ? 0.04 : 0;
    body.position.set(rand(-shake, shake), -3.1 * k * k * (1.6 - 0.6 * k), rand(-shake, shake));
  }

  function apply() {
    const rv = st.reveal, fl = st.fall, menace = rv * (1 - fl);
    // before the reveal the hall waits in half light
    U.uGain.value.set(lerp(lerp(0.72, 1.0, rv), 1.08, fl) + st.flash * 0.4, lerp(0.3, 1, st.lid), menace, 1);
    const [vx, vz] = mid(VR);
    setDyn(U, 0, vx, 3.5, vz, 11, 0xff6040, 0.9 * st.lid);
    setDyn(U, 1, gio[0], 4, gio[1] + 2, 13, 0xff4a30, 0.45 * menace + st.flash * 0.5);
    setDyn(U, 2, H.crest.x, H.crest.y - 1, H.crest.z + 3, 10, menace > 0.5 ? 0xff3020 : 0x60e090, 0.35 + menace * 0.4);
    if (st.ride) setDyn(U, 3, floor.ride.x, 1.5, floor.ride.z, 7, st.ride.r.bonus ? 0xff3030 : 0xffa040, 1.6 * trail.u.z);
    else setDyn(U, 3, 0, -50, 0, 1, 0, 0);
    F.uExcite.value = st.excite * 0.6 + menace * 0.15;
    B.uFall.value = fl; B.uShow.value = rv;
    crest.set(rv, fl, st.flash);
    pairs.forEach((p, i) => { p.g.visible = st.lit[i] > 0 || fl > 0.5; });
    lid.visible = st.lid < 0.999; lid.position.y = -st.lid * st.lid * 8;
    pillar.set(st.col * 0.5);
    const inT = G.player ? 1 - smooth(0, 8, G.player.z - T[3]) : 0;
    mixEnv(A.light.env, envA, envB, menace * inT);
    if (fl > 0) mixEnv(A.light.env, A.light.env, envC, fl * 0.8);
  }

  // ------------------------------------------------------------ events
  function ride(arg) {
    const id = typeof arg === 'object' && arg ? arg.id : arg;
    const i = rides.findIndex((r) => r.a.id === id); if (i < 0) return;
    const r = rides[i], [x, z] = r.a.at, c = r.bonus ? 0xff4030 : 0xffb040;
    st.ride = { r, i, s: 0, t: 0, done: 0, moved: false };
    floor.arrows[i].y = 1; trail.u.set(i, 0, 1, 0); trail.mesh.visible = true; floor.ride.set(x, z, 0, 1);
    const f = fx(); if (f) { f.ring(V(x, 0.1, z), c, 3, 0.5); f.burst(V(x, 0.3, z), c, 24, 5, { s: 0.6 }); }
  }

  function press(arg) {
    const key = typeof arg === 'object' && arg ? arg.flag || arg.opens || arg.id : arg;
    const i = floor.sw.findIndex((s) => s.flag === key || s.gate.id === key || s.arrow?.id === key);
    if (i < 0) return;
    const s = floor.sw[i], q = st.sw[i];
    if (q.forced || q.run > 0) return;
    q.forced = true; q.t = 0;
    const c = s.bonus ? 0xff4030 : 0x70ff90, f = fx();
    if (f) { f.ring(V(s.at[0], 0.1, s.at[1]), c, 4, 0.6); f.burst(V(s.at[0], 0.3, s.at[1]), c, 30, 6, { s: 0.7 }); f.dust(V(s.at[0], 0, s.at[1]), 8, 0xa88a68, 1.2, 0.7); }
    st.excite = 0.6;
    const g = st.gates.find((g) => g.def.flag === s.flag);
    if (g) g.forced = true;
    if (quiet()) { q.on = q.run = 1; floor.switches[i].set(1, 1); if (g) { g.k = 1; pose(g); } return; }
    return wait(0.9);
  }

  async function reveal() {
    if (st.revealT || st.fallT) return;
    st.revealT = 1; const id = ++st.busy;
    if (quiet()) { st.reveal = 1; st.lit = [1, 1]; apply(); return; }
    for (let i = 0; i < pairs.length; i++) {
      st.lit[i] = 1;
      for (const f of pairs[i].l) { fx()?.burst(V(f.x, f.y + 0.5, f.z), 0xff7030, 26, 6, { s: 0.8 }); fx()?.ring(V(f.x, 0.1, f.z), 0xff6030, 3, 0.5); }
      st.excite = 1;
      await wait(0.35); if (id !== st.busy) return;
    }
    st.flash = 1; st.excite = 1.2;
    POST.flashColor.setRGB(1, 0.35, 0.25); POST.flash = Math.max(POST.flash, 0.15); POST.shockwave(0.5);
    fx()?.ring(V(gio[0], 0.1, gio[1]), 0xff4030, 9, 0.9);
    fx()?.burst(V(H.crest.x, H.crest.y, H.crest.z + 0.8), 0xff4030, 50, 9, { s: 1.2, l: 1.5 });
    await anim(1.1, (k) => { if (id !== st.busy) return; st.reveal = k; st.col = Math.sin(k * PI); });
    if (id === st.busy) { st.reveal = 1; st.col = 0; }
  }

  async function disband() {
    if (st.fallT && (st.fall > 0 || st.falling)) return st.falling;
    st.fallT = 1; st.hold = 0; const id = ++st.busy;
    if (quiet()) { st.fall = 1; st.reveal = 0; st.col = 0; apply(); return; }
    if (st.reveal < 1) { st.reveal = 1; st.lit = [1, 1]; }
    st.falling = (async () => {
      st.flash = 1; st.excite = 1;
      POST.flashColor.setRGB(1, 0.9, 0.75); POST.flash = Math.max(POST.flash, 0.2); POST.shockwave(0.7);
      const c = V(H.crest.x, H.crest.y, H.crest.z + 0.8);
      fx()?.burst(c, 0xff4030, 70, 11, { s: 1.3, l: 1.8 }); fx()?.burst(c, 0xffc060, 40, 7, { s: 0.8, l: 2, pool: 'star' });
      fx()?.ring(c, 0xff6040, 8, 0.8, V(c.x, c.y + 4, c.z + 10));
      await anim(1.8, (k) => {
        if (id !== st.busy) return;
        st.fall = k;
        if (Math.random() < 0.3) fx()?.dust(V(H.crest.x + rand(-7, 7), 0.8, T[1] - 0.5), 2, 0x8a7060, 1.5, 1);
      }, ease.lin);
      if (id !== st.busy) return;
      st.fall = 1; st.reveal = st.revealT = 0;
      fx()?.ring(V(gio[0], 0.1, gio[1]), 0x80ffa0, 10, 1.2);
      fx()?.burst(V(H.crest.x, H.crest.y, H.crest.z + 1), 0x80ffa0, 30, 5, { s: 0.8, l: 2, pool: 'star' });
    })().finally(() => { st.falling = null; });
    return st.falling;
  }

  A.onEvent = (name, arg) => {
    switch (name) {
      case 'ride': return ride(arg);
      case 'switch': return press(arg);
      case 'reveal': return reveal();
      case 'disband': return disband();
      default: return undefined;
    }
  };
  // Inside the throne hall the view tilts up and back to take in the crest.
  let framed = 0;
  function frame(dt, now) {
    const C = G.cam; if (!C || G.freeCam) return;
    const want = 1 - smooth(T[3] - 3, T[3] + 3, G.player.z);
    const next = now ? want : damp(framed, want, 2, dt), dk = next - framed;
    framed = next;
    if (Math.abs(dk) < 1e-5) return;
    C.pitch = clamp(C.pitch - dk * 0.22, CAM.minPitch, 1.2); C.dist = clamp(C.dist + dk * 2.5, 3.5, CAM.maxDist);
  }
  A.gym.snap = snap;
  A.arrive = () => { framed = 0; frame(0, true); snap(); };

  // ------------------------------------------------------------ per frame
  function along(r, x, z, from) {
    // nearest point on the ride at or after `from`
    let best = 1e9, s = from;
    for (let i = 0; i < r.pts.length - 1; i++) {
      if (r.acc[i + 1] < from - 0.5) continue;
      const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1], l = r.acc[i + 1] - r.acc[i] || 1e-6;
      const t = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / (l * l), 0, 1);
      const d = Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t) + Math.max(0, r.acc[i] - from - 3) * 0.05;
      if (d < best) { best = d; s = r.acc[i] + t * l; }
    }
    return [s, best];
  }
  const at = (r, s) => {
    let i = 0; while (i < r.pts.length - 2 && r.acc[i + 1] < s) i++;
    const t = clamp((s - r.acc[i]) / ((r.acc[i + 1] - r.acc[i]) || 1), 0, 1);
    return [lerp(r.pts[i][0], r.pts[i + 1][0], t), lerp(r.pts[i][1], r.pts[i + 1][1], t)];
  };

  function update(dt, t) {
    if (G.area !== A) return;
    const pl = G.player;
    GYM.arrows.forEach((a, i) => {
      const u = floor.arrows[i], riding = st.ride?.i === i && !st.ride.done;
      u.x = damp(u.x, live(a) || riding ? 1 : 0, 3, dt); u.y = Math.max(riding ? 0.6 : 0, u.y - dt * 1.5);
    });

    // ride trail follows the rider, or runs ahead by itself when nobody moves
    const R = st.ride;
    if (R) {
      R.t += dt;
      const [s, d] = along(R.r, pl.x, pl.z, R.s);
      if (d < 2.5 && s > R.s + 0.01) { if (s > 0.5) R.moved = true; R.s = Math.max(R.s, s); R.idle = 0; } else R.idle = (R.idle || 0) + dt;
      if (!R.moved && R.t > 0.4) R.s = Math.min(R.r.len, R.s + dt * 14);
      if (!R.done && (R.s > R.r.len - 0.4 || (R.moved && R.idle > 2.5) || R.t > 12)) {
        R.done = 0.001; const [x, z] = at(R.r, R.s); fx()?.dust(V(x, 0, z), 10, 0xb89870, 1, 0.8);
      }
      if (R.done) { R.done += dt; trail.u.z = Math.max(0, 1 - R.done / 0.8); }
      const [x, z] = at(R.r, R.s); trail.u.y = R.s; floor.ride.set(x, z, 0, trail.u.z);
      if (!R.done && R.s > 0.2 && fx()) {
        const c = R.r.bonus ? 0xff4030 : 0xffb040;
        for (let k = 0; k < 2; k++) A.fx.glow.spawn(V(x + rand(-0.5, 0.5), 0.15, z + rand(-0.5, 0.5)), V(rand(-1, 1), rand(1, 3), rand(-1, 1)), { c, size: rand(0.15, 0.3), life: rand(0.3, 0.6), drag: 2, I: 4 });
        if (Math.random() < 0.3) A.fx.puff(V(x, 0.2, z), 0xb89870, { size: 0.5, size1: 1.4, life: 0.7, a: 0.3 });
      }
      if (R.done > 0.8) { st.ride = null; trail.mesh.visible = false; floor.ride.w = 0; }
    }

    floor.sw.forEach((s, i) => {
      const q = st.sw[i], o = opened(s);
      if (o && !q.forced && q.run === 0) press(s.flag);
      if (!o && q.on === 1 && q.run === 1 && (!q.forced || (q.t += dt) > 20)) { q.forced = false; q.on = q.run = 0; }
      if (q.forced || o) { q.on = Math.min(1, q.on + dt * 5); q.run = Math.min(1, q.run + dt * 2.2); }
      floor.switches[i].set(q.on, q.run);
    });

    for (const g of st.gates) {
      const i = floor.sw.findIndex((s) => s.flag === g.def.flag), q = st.sw[i];
      if (g.forced && !g.open && q && !q.forced) g.forced = false;
      const want = g.open || g.forced ? 1 : 0;
      // a rider who does not pause at the switch finds the gate already dropping
      const rush = want && g.k < 1 && Math.hypot(pl.x - g.b.x, pl.z - g.b.z) < 4;
      if (want && g.k < 1 && (!q || q.run > 0.85 || g.k > 0 || rush)) {
        if (g.k === 0) { st.excite = Math.max(st.excite, 0.5); }
        g.k = Math.min(1, g.k + dt / (rush ? 0.25 : 0.7));
        if (Math.random() < 0.5) fx()?.dust(V(g.b.x + rand(-1.8, 1.8) * Math.cos(g.b.yaw || 0), 0, g.b.z - rand(-1.8, 1.8) * Math.sin(g.b.yaw || 0)), 2, 0xa88a68, 1, 0.9);
        pose(g);
      } else if (!want && g.k > 0) { g.k = 0; pose(g); }
    }

    const vo = vaultOpen() ? 1 : 0;
    st.lid = vo ? Math.min(1, st.lid + dt * 0.8) : 0;

    // The leader's flag is set before the closing lines. Wait for the story to call
    // `disband` itself; fall anyway once it lets go.
    if (has('giovanni') && !st.fallT && (!G.busy || quiet())) disband();
    else if (!has('giovanni') && st.fallT && st.fall >= 1 && (st.hold += dt) > 20) { st.fall = st.fallT = 0; st.hold = 0; }
    // Without a `reveal` from the story, the hall wakes once the challenger stands before its master.
    if (!st.revealT && !st.fallT && !has('giovanni')) {
      st.near = Math.hypot(pl.x - gio[0], pl.z - gio[1]) < 4.5 ? st.near + dt : 0;
      if (st.near > 2.5) reveal();
    }
    st.excite = damp(st.excite, 0, 1.5, dt); st.flash = damp(st.flash, 0, 2.5, dt);
    crest.tick(t);
    frame(dt);
    apply();
  }

  A.gym.st = st;
  ctx.part({ object: root, update });
}

/** Take over the gates' motion so that a flag set mid-visit sinks them instead of hiding them. */
function after({ A }) {
  if (!A.gym) return;
  const st = A.gym.st;
  for (const [b, view] of A.blockViews || []) {
    if (b.look !== 'gymgate') continue;
    const g = { b, view, def: gateOf(b), open: !view.obj.visible, k: view.obj.visible ? 0 : 1, forced: false };
    view.reset = (open) => { g.open = !!open; };
    view.clear = async () => { g.forced = true; g.open = true; if (quiet()) { g.k = 1; view.obj.visible = false; return; } await wait(1.4); };
    st.gates.push(g);
  }
  A.gym.snap();
}

// ---------------------------------------------------------------- moving pieces

function makeCrest({ x, y, z, r }, F, U) {
  const obj = new THREE.Group(); obj.position.set(x, y, z);
  const spin = new THREE.Group(); obj.add(spin);
  const mat = gymMat(F, U, { lift: 0.8 });
  // front: the badge
  const Kf = new Kit(3);
  stone(Kf, P.basaltD); disc(Kf, 0, 0, 0, r, 0.2, 32);
  metal(Kf, P.gold); Kf.torus(0, 0, 0.2, r, 0.12, 40, 6); Kf.torus(0, 0, 0.22, r * 0.82, 0.05, 40, 5);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; Kf.rbox(Math.cos(a) * r * 0.91, Math.sin(a) * r * 0.91, 0.22, 0.14, 0.14, 0.06, 0, 0, a + PI / 4, { b: 0 }); }
  earthBadge(Kf, 0, 0.1, 0.2, r * 0.68);
  addMesh(spin, Kf, mat, false, false);
  // back: the R
  const Kb = new Kit(4);
  Kb.push(0, 0, 0, PI);
  stone(Kb, P.ink); disc(Kb, 0, 0, 0, r, 0.2, 32);
  glow(Kb, 0xd01820, 0.6); Kb.torus(0, 0, 0.2, r * 0.95, 0.09, 40, 6);
  metal(Kb, 0xb8bcc8); Kb.torus(0, 0, 0.22, r * 0.8, 0.05, 40, 5);
  rocketR(Kb, 0, 0, 0.21, r * 1.15, 0xd01820, KIND.glow, 0.6);
  Kb.pop();
  const backMat = gymMat(F, U, { lift: 0.8 });
  addMesh(spin, Kb, backMat, false, false);
  // shards thrown off when it breaks
  const Ks = new Kit(9); glow(Ks, P.redGlow, 0.8); Ks.extrude([[-0.3, -0.2], [0.35, -0.1], [0.05, 0.4]], -0.06, 0.06, { b: 0 });
  const n = count(18, 8), shards = new THREE.InstancedMesh(Ks.geometry(), backMat, n); shards.frustumCulled = false; shards.visible = false; obj.add(shards);
  const seeds = Array.from({ length: n }, (_, i) => ({ a: (i / n) * TAU + rand(-0.2, 0.2), v: rand(3, 7), up: rand(1, 5), s: rand(0.6, 1.6), w: rand(-8, 8) }));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3();

  const halo = makeHalos([{ x, y, z: z + 0.5, r: r * 2.4, c: [0.08, 0.2, 0.1], push: 1.5 }], F);
  const haloR = makeHalos([{ x, y, z: z + 0.5, r: r * 2.8, c: [0.3, 0.03, 0.02], push: 1.5 }], F);
  const halos = new THREE.Group(); halos.add(halo, haloR);
  let shake = 0;
  return {
    obj, halo: halos,
    set(rv, fl, flash) {
      // flip to the R on reveal; on disband it shudders, then turns back to the badge
      const back = fl > 0 ? 1 - smooth(0.35, 0.85, fl) : ease.io(clamp(rv, 0, 1));
      spin.rotation.y = back * PI;
      spin.position.z = Math.sin(back * PI) * 1.6;
      shake = fl > 0 && fl < 0.4 ? 0.08 : 0;
      backMat.userData.u.uGlowK.value = (1 + flash * 0.4) * (1 - smooth(0.1, 0.5, fl) * 0.9);
      halo.visible = back < 0.5; haloR.visible = back >= 0.5 && fl < 0.4;
      const k = clamp((fl - 0.15) / 0.6, 0, 1);
      shards.visible = k > 0 && k < 1;
      if (shards.visible) {
        seeds.forEach((s, i) => {
          const tt = k * 1.2;
          p.set(Math.cos(s.a) * (1 + s.v * tt), Math.sin(s.a) * (1 + s.v * 0.6 * tt) + s.up * tt - 9 * tt * tt, 0.6 + s.v * 0.5 * tt);
          q.setFromEuler(e.set(s.w * tt, s.w * 0.7 * tt, s.a)); sc.setScalar(s.s * (1 - k * k));
          shards.setMatrixAt(i, m4.compose(p, q, sc));
        });
        shards.instanceMatrix.needsUpdate = true;
      }
    },
    tick(t) { spin.position.x = shake ? Math.sin(t * 60) * shake : 0; spin.position.y = Math.sin(t * 1.2) * 0.05; },
  };
}

/** Mass of rock that hides the vault until its door opens. */
function makeLid(mat) {
  const [x0, z0, x1, z1] = ROOMS.vault, K = new Kit(77), w = x1 - x0 + 5, d = z1 - z0, cx = x1 - w / 2, cz = (z0 + z1) / 2;
  stone(K, 0x5a3c30); K.box(cx, 1.0, cz - 0.5, w, 2.2, d + 1.2, { b: 0 });
  for (let x = x0 - 4.5; x < x1 + 0.3; x += 2.2) for (let z = z0 - 1.2; z < z1 + 0.3; z += 2.2) {
    const edge = clamp((x1 - x) / w, 0, 1), south = clamp((z1 - z) / 4, 0, 1);
    column(K, x + K.rnd(-0.4, 0.4), -0.5, z + K.rnd(-0.4, 0.4), K.rnd(1.6, 2.0), (z < z0 + 0.5 ? 5.8 : 2.6 + (edge * 2.5 + (1 - (z - z0) / d) * 1.5) * (0.5 + south * 0.5)) + K.R() * 0.8, K.pick(ROCKS), { detail: 0.9 });
  }
  for (let i = 0; i < 6; i++) boulder(K, x1 + 0.2, 0, z0 + 1 + (i / 5) * (d - 2), 0.8, 1.0 + K.R() * 0.6, K.pick(ROCKS));
  const g = new THREE.Group(); addMesh(g, K, mat, false, true); K.release(); return g;
}

function signs(list) {
  const atlas = new Atlas(1024, 512), T = new CKit(1);
  for (const s of list) {
    const h = 160, w = Math.min(1000, Math.round(h * s.w / s.h));
    const r = atlas.add(w, h, (g, w, h) => {
      fill(g, w, h, grad(g, 0, 0, 0, h, ['#2c2630', '#1a161c']));
      g.strokeStyle = '#d8a448'; g.lineWidth = 7; g.strokeRect(10, 10, w - 20, h - 20);
      g.strokeStyle = 'rgba(216,164,72,.5)'; g.lineWidth = 2; g.strokeRect(22, 22, w - 44, h - 44);
      text(g, s.text, w / 2, h / 2 + 4, h * 0.62, grad(g, 0, h * 0.25, 0, h * 0.8, ['#fff0b8', '#e0a040']), { font: FONT.serif, weight: 700, max: w - 80, spacing: 0.12, shadow: '#000' });
    }, s.text);
    T.quadUV(r, s.x, s.y, s.z, s.w, s.h);
  }
  const m = new THREE.Mesh(T.geometry(), toon({ map: atlas.texture(), key: 'lg-gym-sign', outc: 'outgoingLight = max(outgoingLight, diffuseColor.rgb*.85);' }));
  return m;
}

export default { vir_gym: { shell: false, doors: false, build, after } };
