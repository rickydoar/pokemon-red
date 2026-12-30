import * as THREE from 'three';
import { rng, lerp, smooth } from '../../../core.js';
import { createIndoorLight } from '../../light.js';
import { shader } from '../../shared.js';
import { Kit, TAU, YAW, Q, count, seg, V, gl, at, at3, ring, faceIn, place, w3, mat, glow, pulse, gem, makeLight, surfMat, kitMesh, makeMirror, attachMirror, skyDome, drive, crystal, annulus } from './mind/kit.js';
import { FX } from './mind/fx.js';
import * as P from './mind/psy-parts.js';

// Psychic hall: a tiled dais adrift in a violet void, circled by floating tiles and warp pads.
// A colossal orrery around the Marsh Badge turns behind the foe. See ../index.js for the contract.
export const meta = { gym: 1, dust: 0xc8b0ff };

const { C, gold, marble } = P;
const R0 = 16, HERO = 46, HY = 8.6, HR = 6.0;
const TILES = [C.marble, C.marble2, 0xb8a8e0, 0x9080c8, C.marble];

export function build(A) {
  const S = A.scene, R = rng(122), rnd = (a, b) => a + R() * (b - a), pick = (a) => a[Math.floor(R() * a.length)];
  const sunDir = V(0.5, 0.8, 0.45).normalize();
  A.light = createIndoorLight(S, {
    sunDir, sunColor: 0xfff2ec, sunPower: 2.1, ambSky: [0.40, 0.38, 0.62], ambGround: [0.30, 0.18, 0.46],
    zenith: 0x1a0c48, horizon: 0x7a40c0, fog: 0x2a1460, fogDensity: 0.0035, background: 0x1a0c40,
    charFill: [0.34, 0.30, 0.42], far: 60, wind: 0.4, bloom: 1.3, vignette: 0.12, grade: 0.8,
  });

  const K = new Kit(31), H = new Kit(32), F = new Kit(33), fx = new FX(11), T = new P.Tiles(5), TF = new P.Tiles(6), pads = new P.Pads(), lamps = [];
  fx.floor = -1000;
  const lamp = ([x, y, z], c, r = 8, i = 1) => lamps.push({ x, y, z, r, c, i });
  const spinners = []; // { obj, fn(t, ex) }

  // ---------- dais ----------
  const NS = seg(96, 48);
  marble(K, C.marble2); K.lathe(0, 0, 0, [[R0 + 0.5, -1.4, 0.7], [R0 + 0.5, -0.3], [R0 + 0.3, -0.05], [R0 - 0.02, -0.005]], NS);
  gold(K); K.lathe(0, 0, 0, [[R0 + 0.5, -1.7], [R0 + 0.75, -1.6], [R0 + 0.75, -1.3], [R0 + 0.5, -1.2]], NS);
  pulse(K, C.violet); K.lathe(0, 0, 0, [[R0 + 0.53, -0.95], [R0 + 0.53, -0.7]], NS);
  P.underIsle(K, 0, -1.6, 0, R0 + 0.3, 22, 20);

  // ---------- tiles breaking away from the rim ----------
  // Inside the camera's reach they stay below eye level.
  const step = 2.2;
  for (let i = -14; i <= 14; i++) for (let j = -14; j <= 14; j++) {
    const sd = i * step, al = j * step, r = Math.hypot(sd, al);
    if (r < R0 + 1.6 || r > 30) continue;
    const k = (r - R0) / 14;
    if (R() < 0.2 + k * 0.6 + (Q < 1 ? 0.15 : 0)) continue;
    const [x, z] = at(al, sd), drop = -0.45 - k * k * 6 - rnd(0, 0.6) * (0.3 + k * 2);
    T.add(x, drop, z, { s: 2.0, ry: YAW + rnd(-1, 1) * k * 0.6, rx: rnd(-1, 1) * k * 0.6, rz: rnd(-1, 1) * k * 0.6, c: pick(TILES), bob: 0.12 + k * 0.6, ph: r * 0.5 + rnd(0, 0.5) });
  }

  // ---------- the orrery ----------
  const hub = V(...at3(HERO, HY));
  H.push(...at3(HERO, 0), YAW);
  P.isle(H, 0, -3, 0, 12, { depth: 22, n: 12 });
  for (let i = 0; i < 3; i++) {
    const r = 9 - i * 2.2, y = -3 + i * 0.55;
    marble(H, i % 2 ? C.marble2 : C.marble); H.cyl(0, y, 0, r, r - 0.1, 0.55, seg(48, 24), { b: 0.08 });
    gold(H); H.cyl(0, y + 0.4, 0, r + 0.02, r, 0.1, seg(48, 24), { b: 0, top: false });
  }
  pulse(H, C.violet); H.lathe(0, -1.33, 0, [[3.8, 0], [3.4, 0]], 40);
  // crescent arms rising from the dais to cradle the rings
  for (const s of [-1, 1]) {
    const arm = []; for (let i = 0; i <= 16; i++) { const a = lerp(-1.35, 0.75, i / 16); arm.push([s * Math.cos(a) * (HR + 3.6), HY + Math.sin(a) * (HR + 3.6), 0]); }
    marble(H); H.tube(arm, (t) => 0.95 - t * 0.7, 8, { cap: true });
    gold(H); H.tube(arm.map(([x, y], i) => [x, y, 0.9 - (i / 16) * 0.68]), (t) => 0.25 - t * 0.12, 6);
    const e = arm[16]; H.push(e[0], e[1] + 1.3, 0); gem(H, C.pink); crystal(H, 0.7, 1.7, 1.0); H.pop();
    fx.halo(w3(H, e[0], e[1] + 1.3, 0), 3, C.pink, 0.5);
    // obelisks receding behind
    for (const [ox, oy, oz, r, h, tilt] of [[19, -6, -14, 2.0, 22, 0.12], [30, -2, -30, 2.6, 30, 0.2]]) {
      H.push(s * ox, oy, oz, 0.4 * s, 0, -s * tilt); P.obelisk(H, r, h, C.deep, ox > 20 ? C.cyan : C.violet); H.pop();
    }
  }
  H.pop();
  lamp([hub.x, 2, hub.z], C.violet, 24, 1.3);

  // a halo of tiles wheeling around the orrery, in its own plane
  const wheel = new P.Tiles(8);
  for (let i = 0, n = count(28, 16); i < n; i++) {
    const a = (i / n) * TAU, r = HR + 6.2 + (i % 2) * 1.6;
    wheel.add(Math.cos(a) * r, 0, Math.sin(a) * r, { s: i % 2 ? 1.1 : 1.7, ry: -a + Math.PI / 4, rx: 0.5, c: i % 4 ? C.marble : C.gold, orbit: 0.08, bob: 0.3, sy: 1.3 });
  }

  // stepping path toward the orrery
  for (let i = 0; i < 7; i++) for (const sd of [-1.2, 1.2]) {
    const [x, z] = at(R0 + 2.4 + i * 2.4, sd);
    T.add(x, -0.3 - i * 0.4, z, { s: 2.1, ry: YAW, c: C.marble, bob: 0.1, ph: i * 0.8 });
  }

  // grand stairways of tiles climbing past the orrery into the sky
  for (const s of [-1, 1]) {
    const n = 26;
    for (let i = 0; i < n; i++) {
      const t = i / n, a = t * 5.0, rad = 6 - t * 1.5;
      const [x, y, z] = at3(HERO + 4 + Math.cos(a) * rad, -4 + t * 30, s * (25 + Math.sin(a) * rad));
      T.add(x, y, z, { s: 2.8, ry: YAW - s * a, c: i % 2 ? C.marble : C.marble2, bob: 0.25, ph: t * 9, sy: 1.5 });
    }
  }

  // ---------- warp pads ----------
  const padAt = (a, r, y, c, { s = 1.9, h = 12, rad = 3.8 } = {}) => {
    const [x, , z] = ring(a, r);
    P.isle(K, x, y, z, rad, { rim: c });
    place(K, a, r, y);
    mat(K, C.night); K.box(0, 0.06, 0, s * 2 + 0.4, 0.14, s * 2 + 0.4, { b: 0.03 });
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const o = s + 0.35; gold(K); K.box(u * o, 0.35, v * o, 0.45, 0.7, 0.45, { b: 0.05 });
      gem(K, c); K.push(u * o, 1.15, v * o); crystal(K, 0.25, 0.5, 0.4, 4); K.pop();
    }
    K.pop();
    pads.add(x, y + 0.12, z, s, { c, c2: c === C.pink ? C.violet : c === C.cyan ? C.violet : C.pink, h, ry: faceIn(a) });
    fx.motes([x, y, z], 18, { spread: s * 0.8, rise: h, r: 0.11, c, k: 2.5, speed: 0.25 });
    fx.halo([x, y + 1.2, z], 4.5, c, 0.4);
    lamp([x, y + 1.5, z], c, 11, 1.4);
    return [x, y, z];
  };
  // the pair that frames the orrery from the idle camera
  for (const s of [-1, 1]) {
    const c = s < 0 ? C.cyan : C.pink, a = s * (s < 0 ? 0.5 : 0.46);
    padAt(a, 29, 1.0, c, { s: 2.1, h: 12, rad: 4.2 });
    // an answering pad hangs upside down overhead
    const [x, , z] = ring(a, 29);
    K.push(x, 15.5, z, faceIn(a), Math.PI); P.isle(K, 0, 0, 0, 3.4, { depth: 6, rim: c });
    glow(K, c, 0.8); K.box(0, 0.1, 0, 3.4, 0.2, 3.4, { b: 0 });
    gold(K); K.box(0, 0.05, 0, 4.0, 0.15, 4.0, { b: 0 }); K.pop();
    fx.halo([x, 15, z], 4, c, 0.35);
  }

  const sats = [[1.15, 28, 0.5, 'arch', C.cyan], [1.75, 28, -0.5, 'spoons'], [2.4, 28, 1, 'pad', C.pink], [3.14, 32, 0, 'throne', C.cyan], [3.9, 28, 1, 'pad', C.violet], [4.5, 28, -0.5, 'crystals'], [5.1, 28, 0.5, 'arch', C.pink]];
  sats.forEach(([a, r, y, kind, c]) => {
    const [x, , z] = ring(a, r);
    if (c) padAt(a, r, y, c === C.violet ? 0xb070ff : c, { h: kind === 'arch' ? 8 : 12, rad: kind === 'throne' ? 6.5 : 4 });
    else P.isle(K, x, y, z, 3.8);
    place(K, a, r, y);
    if (kind === 'arch') { K.push(0, 0, -0.3); P.arch(K, 5.4, 9.5, 0.8, 1.1, { trim: c }); K.pop(); }
    if (kind === 'throne') {
      for (let k = -2; k <= 2; k++) if (k) { const t = k * 0.65; P.pillar(K, Math.sin(t) * 5.4, 0, -Math.cos(t) * 5.4, 0.5, 10 - Math.abs(k) * 2, { broken: Math.abs(k) === 2 }); }
      K.push(0, 0, -4.6); P.arch(K, 5, 12, 1, 1.3); K.pop();
      K.push(0, 15, -4.6); gold(K); annulus(K, 1.4, 2.2, 0.5, 32); K.push(0, 0, 0, 0, Math.PI / 2); K.cyl(0, -0.25, 0, 1, 1, 0.5, 24, { bottom: true }); K.pop(); K.pop();
      fx.halo(w3(K, 0, 15, -4.6), 5, C.violet, 0.5);
    }
    if (kind === 'crystals') {
      for (let k = 0; k < 7; k++) { const t = k * 2.4, d = k ? 1.7 : 0, s = k ? rnd(0.5, 0.9) : 1.3; K.push(Math.cos(t) * d, 1.2 * s, Math.sin(t) * d, t, k ? 0.5 : 0, 0); gem(K, k % 2 ? C.violet : C.pink, 0.8); crystal(K, 0.7 * s, 3.2 * s, 1.5 * s, 6, 0.8 * s); K.pop(); }
      fx.halo([x, y + 3, z], 6, C.violet, 0.35); lamp([x, y + 3, z], C.violet, 12, 1.3);
    }
    if (kind === 'spoons') {
      marble(K); K.lathe(0, 0, 0, [[1.4, 0], [1.0, 0.4], [0.6, 1.6], [1.1, 2.0], [0, 2.0]], 16);
      gem(K, C.cyan); K.ball(0, 3.6, 0, 0.9, 0.9, 0.9, 20, 14, { ao: 0 });
      fx.halo([x, y + 3.6, z], 4, C.cyan, 0.4); lamp([x, y + 3, z], C.cyan, 10, 1.2);
      const sk = new Kit(40);
      for (let k = 0; k < 5; k++) { const t = (k / 5) * TAU; sk.push(Math.cos(t) * 2.7, Math.sin(k * 2) * 0.6, Math.sin(t) * 2.7, -t + Math.PI / 2, 0, 0.3); P.spoon(sk, 1.0, 0.7); sk.pop(); }
      spinners.push({ kit: sk, pos: [x, y + 4.2, z], fn: (o, t) => { o.rotation.y = t * 0.5; o.position.y = y + 4.2 + Math.sin(t) * 0.3; } });
    }
    K.pop();
  });

  // ---------- the hall ----------
  // Curved walls of tiles hang between the bays, twisting apart toward the top.
  const walls = [1.0, 1.6, 2.2, 2.8, 3.5, 4.15, 4.75, 5.3];
  walls.forEach((a, wi) => {
    const r = 40 + (wi % 2) * 5, cols = 6, rows = 8, ts = 2.3, y0 = -8 + (wi % 3) * 2.5;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const u = i - (cols - 1) / 2, v = j / rows;
      if (Math.abs(u) < 1 && j > 1 && j < 5) continue; // a doorway of empty air
      const loose = smooth(0.4, 1, v);
      if (R() < loose * 0.55) continue;
      const tw = loose * 0.9 * (wi % 2 ? 1 : -1), ang = a + (u * ts * (1 + loose * 0.5)) / r + tw * 0.12;
      const [x, y, z] = ring(ang, r + u * u * 0.35 + loose * rnd(0, 5) + ((i + j) % 2) * 0.3, y0 + j * ts + loose * rnd(0, 3));
      T.add(x, y, z, { s: ts * (0.95 - loose * 0.2), ry: faceIn(ang) + tw + loose * rnd(-0.5, 0.5), rx: Math.PI / 2 + loose * rnd(-0.7, 0.7), c: (i * 7 + j * 3 + wi) % 5 ? ((i + j) % 2 ? 0x8a80c0 : 0x6a60a8) : C.marble, bob: 0.12 + loose * 0.7, ph: (i + j) * 0.6 + wi, sy: 1.6 });
    }
  });
  const NB = 12;
  for (let i = 0; i < NB; i++) {
    const a = ((i + 0.5) / NB) * TAU;
    if (Math.min(a, TAU - a) < 0.8) continue;
    const r = 52, y = rnd(-8, 0), [x, , z] = ring(a, r);
    P.isle(K, x, y, z, 6, { depth: 16 });
    place(K, a, r, y);
    if (i % 2 === 0) {
      P.arch(K, 7, 18, 1.3, 1.8, { trim: i % 4 ? C.cyan : C.violet });
      K.push(0, 42, 0, 0, 0, Math.PI); P.arch(K, 7, 16, 1.3, 1.8); K.pop(); // its impossible reflection overhead
      K.push(0, 22.5, 0); gem(K, C.pink); crystal(K, 1.2, 2.4, 2.4); K.pop();
      fx.halo(w3(K, 0, 22.5, 0), 5, C.pink, 0.4);
    } else {
      for (const s of [-1, 1]) P.pillar(K, s * 3.4, 0, 0, 0.9, s > 0 ? 15 : rnd(6, 10), { broken: s < 0 });
      marble(K); K.rbox(1.8, 16, 0, 7, 1.3, 3, 0, 0, 0.06, { b: 0.1 });
      gold(K); K.rbox(1.8, 15.25, 0, 7.2, 0.28, 3.2, 0, 0, 0.06, { b: 0.05 });
      for (let k = 0; k < 4; k++) { marble(K); K.push(-3.4 - k * 0.5, 13 + k * 3, k * 0.3, k, 0.2 * k, 0.25 * k); K.cyl(0, -0.9, 0, 0.85, 0.82, 1.8, 12, { bottom: true, b: 0.06 }); K.pop(); }
    }
    K.pop();
  }

  // ---------- drifting tiles ----------
  for (let b = 0; b < 2; b++) {
    const n = count(40, 18), r = 34 + b * 12, y = 16 + b * 8;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      (b ? TF : T).add(Math.cos(a) * r, y + Math.sin(a * 3 + b) * 2, Math.sin(a) * r, { s: 2 + b * 0.8, ry: -a, rz: 0.6, c: pick(TILES), orbit: (b ? -1 : 1) * 0.025, bob: 0.4 });
    }
  }
  for (let i = 0, n = count(90, 36); i < n; i++) {
    const a = rnd(0, TAU), r = rnd(27, 65), y = rnd(-16, 26);
    if (Math.min(a, TAU - a) < 0.7 && r < 60) continue;
    const [x, , z] = ring(a, r);
    (r < 40 ? T : TF).add(x, y, z, { s: rnd(0.8, 2.4), ry: rnd(0, 6), rx: rnd(0, 6), c: pick(TILES), spin: rnd(0.1, 0.4) * (R() < 0.5 ? -1 : 1), bob: rnd(0.4, 1.2) });
  }
  // an inverted ceiling of tiles far overhead, open at its centre
  for (let i = -9; i <= 9; i++) for (let j = -9; j <= 9; j++) {
    const r = Math.hypot(i, j) * 4; if (r < 14 || r > 38 || R() < 0.3) continue;
    const [x, z] = at(i * 4, j * 4);
    TF.add(x, 34 - (r - 14) * 0.3 + rnd(-1, 1), z, { s: 3.6, ry: YAW, rx: Math.PI, c: pick(TILES), bob: 0.5, ph: r * 0.3 });
  }
  // a vast undulating field far below
  for (let i = 0, n = count(200, 80); i < n; i++) {
    const a = rnd(0, TAU), r = rnd(10, 140);
    TF.add(Math.cos(a) * r, -30 + Math.sin(a * 4) * 3 - r * 0.05, Math.sin(a) * r, { s: rnd(3, 6), ry: YAW, c: pick([C.deep, C.plum, 0x5a48a0]), bob: 1.5, ph: r * 0.15 });
  }

  // ---------- far monoliths ----------
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU + rnd(-0.1, 0.1), r = rnd(110, 170), [x, , z] = ring(a, r), s = rnd(4, 8);
    if (Math.min(a, TAU - a) < 0.35) continue;
    F.push(x, rnd(-50, -10), z, rnd(0, 3), rnd(-0.15, 0.15), rnd(-0.15, 0.15)); P.obelisk(F, s, s * rnd(7, 11), 0x4a3a90, i % 3 ? C.violet : C.cyan); F.pop();
  }
  for (let i = 0; i < 5; i++) {
    const a = 1.0 + i * 1.07, [x, , z] = ring(a, 120);
    F.push(x, i % 2 ? 50 : -15, z, faceIn(a), 0, i % 2 ? Math.PI : 0); P.arch(F, 24, 55, 3, 4, { col: 0x8a7ac8 }); F.pop();
  }

  // ---------- sky ----------
  const heroDir = hub.clone().normalize();
  S.add(skyDome(/* glsl */`
    float h = d.y;
    c = mix(${gl(0x4a2490)}, ${gl(0x140a3c)}, smoothstep(-.02,.45,h));
    c = mix(c, ${gl(0x0c0624)}, smoothstep(0.,-.45,h));
    c += vec3(.30,.08,.42)*exp(-abs(h)*9.)*.55;
    // seamless projection for the nebula
    vec2 sp = vec2(d.x+d.z*.6, h*1.6+d.z*.3);
    float w1 = texture2D(uNoise, sp*.5+uTime*.002).r;
    float n = texture2D(uNoise, sp*.8+w1*.35).g*.6 + texture2D(uNoise, sp*2.2+w1*.5).r*.4;
    float neb = smoothstep(.45,.9,n);
    c += mix(vec3(.55,.12,.6), vec3(.08,.3,.75), smoothstep(.4,.7,w1))*neb*.4;
    c += vec3(1.,.9,1.2)*(stars(d,110.,.12)*1.6+stars(d,220.,.1)*.9)*smoothstep(-.3,.2,h);
    // slow concentric waves radiating from behind the orrery
    float m = acos(clamp(dot(d,uHero),-1.,1.));
    float wv = pow(.5+.5*sin(m*20.-uTime*.8), 8.)*exp(-m*2.);
    c += vec3(.55,.3,1.)*wv*.4 + vec3(.55,.2,.9)*exp(-m*5.)*.55 + vec3(1.,.5,1.)*exp(-m*12.)*.5;
    // aurora curtains
    float az = atan(d.z, d.x);
    vec2 ring2 = vec2(cos(az), sin(az));
    float cur = texture2D(uNoise, ring2*.9+uTime*.004).r*.7 + texture2D(uNoise, ring2*3.1-uTime*.006).g*.3;
    float ay = h - .2 - .07*sin(az*3.+uTime*.05);
    float au = smoothstep(0.,.06,ay)*exp(-max(ay,0.)*6.)*smoothstep(.4,.75,cur);
    c += mix(vec3(.15,.65,1.), vec3(.9,.3,1.), smoothstep(0.,.2,ay))*au*.4;
    if (h < 0.) {
      vec2 g = d.xz/(-h+.02)*2.; vec2 gf = abs(fract(g)-.5);
      float ln = smoothstep(.46,.5,max(gf.x,gf.y))*smoothstep(.03,.3,-h);
      c += vec3(.45,.2,1.)*ln*.3*(.6+.4*sin(length(g)*.5-uTime));
    }
  `, { uHero: { value: heroDir } }, 'uniform vec3 uHero;'));

  // ---------- light and motes ----------
  for (let i = 0; i < 10; i++) fx.motes(ring((i / 10) * TAU, 24, -6), 16, { spread: 6, rise: 18, r: 0.09, c: i % 2 ? C.cyan : 0xd0a0ff, k: 2.2, speed: 0.06, swirl: 1.2 });
  for (let i = 0, n = count(60, 24); i < n; i++) fx.star(ring(rnd(0, TAU), rnd(24, 50), rnd(-4, 24)), rnd(0.4, 0.9), i % 3 ? 0xe0c0ff : C.cyan, 1.6);
  fx.orbit(hub.toArray(), 50, { rad: 12, h: 6, r: 0.14, c: 0xffd890, k: 2.5, speed: 0.35 });
  fx.halo(at3(HERO + 6, HY), 18, C.violet, 0.5, 0);
  for (let i = 0; i < 6; i++) {
    const s = i % 2 ? 1 : -1, pts = [];
    for (let k = 0; k <= 8; k++) { const t = k / 8, a = t * 3 + i; pts.push(at3(HERO + 6 + Math.sin(a) * 6 * (1 - t), lerp(-14, HY, t) + (i - 3), s * lerp(34, 8, t))); }
    fx.wisp(pts, 1.6, i % 3 ? [0.5, 0.25, 1.0] : [0.2, 0.6, 1.0], 0.5, 1.5);
  }
  for (let i = 0; i < 12; i++) fx.mist(ring((i / 12) * TAU, rnd(40, 70), rnd(-14, -6)), 24, 8, [0.3, 0.12, 0.6], 0.4, 4);
  for (let i = 0; i < 8; i++) { const a = 0.9 + i * 0.64; fx.beam(ring(a, 34, 40), ring(a + 0.1, 26, -6), 2, 4, i % 2 ? [0.6, 0.35, 1] : [0.9, 0.4, 0.9], 0.14); }
  fx.beam(at3(HERO, 50), at3(HERO, -2), 5, 8, [0.7, 0.45, 1], 0.16);

  // ---------- assemble ----------
  const L = makeLight({ lamps, half: 64, yRange: [-10, 30], reach: 9, key: [0.7, 18, 40], bounce: [0.22, 0.08, 0.45, 16], bounceY: -10, haze: [50, 0.008, 0.75], hazeCol: [0.09, 0.04, 0.26], env: [0.4, 0.25, 0.8], envLo: [0.08, 0.04, 0.2] });
  const refl = makeMirror(0);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(R0, NS).rotateX(-Math.PI / 2), P.psyFloor(L, refl, R0));
  floor.receiveShadow = true; floor.name = 'psy-floor'; S.add(floor); attachMirror(refl, floor);
  const sm = surfMat(L, 'psy');
  S.add(kitMesh(K, sm, { name: 'psy-hall', receive: false }), kitMesh(H, surfMat(L, 'psy', { lift: 0.9 }), { name: 'psy-orrery', receive: false }));
  S.add(kitMesh(F, sm, { name: 'psy-far', receive: false, reflect: false }));
  S.add(T.build(L), TF.build(L, { simple: true, name: 'tiles-far', reflect: false }), pads.build(L), fx.build(L, { additive: true }));

  const orrery = buildOrrery(L, sm);
  orrery.obj.position.copy(hub); orrery.obj.rotation.y = YAW; S.add(orrery.obj);
  // the wheel's tiles orbit in their own XZ plane, which is stood upright behind the orrery
  const wm = wheel.build(L, { name: 'tiles-wheel' });
  wm.position.copy(V(...at3(HERO + 3, HY))); wm.rotation.set(Math.PI / 2, YAW, 0, 'YXZ'); S.add(wm);
  const movers = spinners.map((s) => { const o = new THREE.Mesh(s.kit.geometry(), sm); o.position.set(...s.pos); S.add(o); return { o, fn: s.fn }; });

  A.focus = hub.clone();
  A.camLimit = 21;
  A.floorAt = () => 0;
  A.dust = meta.dust;
  A.vfxLook = { calm: 0.2, dimK: 0.7, veil: 0.15 };
  A.intro = { pos: [at3(12, 4, -12), at3(6, 8, 4), at3(-4, 7, 15), [8.5, 2.8, 11]], look: [hub.toArray(), at3(30, 7, 0), [-3, 2, -8], [-0.5, 1.3, -1.5]] };
  let clockT = 0;
  drive(A, L, { refl, tick: (dt, t, cam, ex) => { clockT += dt * (1 + ex * 2.5); orrery.update(clockT, ex); for (const m of movers) m.fn(m.o, clockT); } });
  return true;
}

/** The turning heart of the hall: gyroscope rings around a great golden badge. */
function buildOrrery(L, sm) {
  const obj = new THREE.Group(), parts = [];
  const part = (fn, upd) => { const K = new Kit(50 + parts.length); fn(K); const o = new THREE.Mesh(K.geometry(), sm); obj.add(o); parts.push([o, upd]); return o; };
  const n = seg(72, 40);
  // outer graduated ring
  part((K) => {
    gold(K); annulus(K, HR + 1.3, HR + 2.0, 0.8, n);
    marble(K); annulus(K, HR + 2.0, HR + 2.4, 0.5, n);
    for (let i = 0; i < 24; i++) {
      K.push(0, 0, 0, 0, 0, (i / 24) * TAU);
      if (i % 6 === 0) { gem(K, C.pink); K.push(HR + 3.0, 0, 0, 0, 0, -Math.PI / 2); crystal(K, 0.55, 1.4, 0.7, 4); K.pop(); }
      else { gold(K); K.box(HR + 2.65, 0, 0, i % 2 ? 0.5 : 0.9, 0.22, 0.3, { b: 0 }); }
      K.pop();
    }
    pulse(K, C.violet, 1.1); annulus(K, HR + 1.15, HR + 1.3, 0.4, n);
  }, (o, t) => { o.rotation.z = t * 0.06; });
  // gyroscope rings, kept tilted so the badge stays in view
  [[HR + 0.5, 0.28, 0.5, 0], [HR - 0.4, 0.24, -0.65, 1]].forEach(([r, w, sp, i]) => part((K) => {
    if (i) marble(K); else gold(K);
    annulus(K, r - w, r + w, w * 1.6, n);
    pulse(K, i ? C.cyan : C.pink, 1); annulus(K, r - w - 0.08, r - w, w * 0.8, n);
    for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU; gem(K, i ? C.cyan : C.violet); K.ball(Math.cos(a) * r, Math.sin(a) * r, 0, w * 1.8, w * 1.8, w * 1.8, 10, 8, { ao: 0 }); }
  }, (o, t) => { o.rotation.set(Math.sin(t * sp) * 0.75, Math.cos(t * sp * 0.8 + i * 2) * 0.75, t * 0.2, 'ZYX'); }));
  // the badge: a golden ring around a golden disc
  part((K) => {
    gold(K); K.push(0, 0, 0, 0, Math.PI / 2);
    K.lathe(0, 0, 0, [[2.5, -0.2], [2.8, -0.55], [3.8, -0.55], [4.1, -0.2], [4.1, 0.2], [3.75, 0.6], [3.3, 0.75], [2.85, 0.6], [2.5, 0.2], [2.5, -0.2]], n, { crease: 0.97 });
    K.lathe(0, 0, 0, [[0, -0.7], [1.5, -0.6], [1.95, -0.2], [1.95, 0.2], [1.6, 0.6], [1.0, 0.8], [0, 0.9]], n, { crease: 0.97 });
    K.pop();
    glow(K, C.pink, 1.3); annulus(K, 2.12, 2.32, 0.3, n);
  }, (o, t) => { o.rotation.y = Math.sin(t * 0.4) * 0.3; o.position.y = Math.sin(t * 0.9) * 0.25; });

  // swirling portal behind the badge
  const disc = new THREE.Mesh(new THREE.CircleGeometry(HR + 1.3, 64), shader({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uExcite: L.uExcite },
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: 'varying vec2 vQ; void main(){ vQ = uv*2.-1.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float uExcite; varying vec2 vQ; void main(){
      float r = length(vQ), a = atan(vQ.y,vQ.x);
      float sw = a + r*4. - uTime*.4;
      vec2 q = vec2(cos(sw),sin(sw))*r;
      float n = texture2D(uNoise, q*.5+uTime*.02).r*.6+texture2D(uNoise, q*1.1-uTime*.03).g*.4;
      float arms = .5+.5*sin(sw*5.+n*4.);
      float rings = pow(.5+.5*sin(r*30.-uTime*2.5),8.);
      vec3 c = mix(vec3(.05,.015,.18), vec3(.5,.16,1.), smoothstep(.35,.95,arms*n*1.6));
      c = mix(c, vec3(1.,.3,.85), smoothstep(.75,.3,r)*.55);
      c += vec3(.4,.6,1.4)*rings*.4*smoothstep(.4,.8,r) + vec3(1.2,.6,1.4)*exp(-r*r*8.)*.9;
      c += vec3(.8,.5,1.6)*smoothstep(.88,1.,r);
      c *= 1.+uExcite*.6;
      float al = (1.-smoothstep(.97,1.,r))*.95;
      gl_FragColor = vec4(hdDim(c)*al, al); }`,
  }));
  disc.position.z = -2.5; disc.renderOrder = 2; obj.add(disc);
  return { obj, update(t) { for (const [o, u] of parts) u(o, t); } };
}
