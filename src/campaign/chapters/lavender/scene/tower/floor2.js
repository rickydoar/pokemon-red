import * as THREE from 'three';
import { smooth, damp } from '../../../../../core.js';
import { shader } from '../../../../../hd/shared.js';
import { mul, archPts } from '../../../../../hd/town/kit.js';
import { T2 } from '../../layout/tower.js';
import { player } from '../../layout/flags.js';
import { Tower } from './core.js';
import { TFX } from './mat.js';
import { buildShell, planExits, buildExits, partition, cracks, BAYS } from './shell.js';
import { graveRow } from './rows.js';
import { HP, TAU, GOLD, BLOOMS, candles, toro, candelabra, grave, petals, rubble, drape, shimenawa, crescent, stone, miniBall } from './props.js';
import { count, burst, column, ring, fxMesh } from './fx.js';
import { sigil } from './sigil.js';

// Second floor: older, leaning graves that wind around a circle of white-gold sanctuary light.

const MOON = 0x8c9cff, COLD = 0x9a8cff, HOLY = 0xffd890;
const HALL = { H: 6.5, wall: 0x7e76a0, trim: 0xa098bc, dado: 0x5e5680, glass: 0x7c8cff, moon: MOON, cloth: 0x4a3478, curtain: 0x4e3a78, band: 0x9a88c0, flame: 0xffa860, rag: 0.35, web: 0.35, broken: 0.4, nicheCandles: 0.2 };
const NOOK = { ...HALL, H: 5.5, wall: 0x6a6488, trim: 0x8a84a8, flame: 0x70e0d0, crackCol: 0x60d8d0, web: 0.8, fill: ['cracked', 'niches', 'plain'] };

export function buildTower2(ctx) {
  const C = new Tower(ctx, T2, {
    seed: 23, key: 0.6, flame: 0xffa860, wisp: 0x9a80ff, mist: 0x8c80d8, grime: 0.38, follow: [0.12, 0.1, 0.18],
    floor: { a: 0x726e8e, b: 0x686484, c: 0x7e7698, path: 0x8a84a2, moss: 0x4c5e6a, inlay: 0x6e6480, scale: 1.5, cracks: 0.22, glow: 0x7a60ff, glowK: 0.2 },
  });
  const [cx, cz, cr] = T2.circle, [hx0, hz0, hx1, hz1] = T2.hall, [ax0, az0, ax1, az1] = T2.alcove;
  const feats = planExits(C, { stone: 0x9890b4, col: 0xa898ff });
  // matching curtains along the east wall hide which one is hollow
  for (const z of [az0 - 3, az1 + 3]) feats.push({ at: [hx1, z], w: 5, build: (C2, K, w, H, S) => BAYS.curtain(C2, K, w, H, S) });
  feats.push({ at: [hx1, 13], w: 5, build: (C2, K, w, H, S) => BAYS.curtain(C2, K, w, H, S) });
  feats.push({ at: [hx0, 3], w: 5, build: (C2, K, w, H, S) => BAYS.curtain(C2, K, w, H, S) });
  buildShell(C, (x, z) => (x > hx1 + 0.1 ? NOOK : { ...HALL, fill: ['window', 'cracked', 'sconce', 'window', 'niches', 'banner', 'window', 'sconce'] }), feats);
  buildExits(C);

  // ---------- graves ----------
  const st = { kinds: ['pillar', 'slab', 'gorinto', 'obelisk', 'spire', 'broken', 'boulder', 'jizo', 'roofed', 'chest'], cols: [0xa8a4c0, 0x9894b0, 0xb0a8bc, 0x8c90ac], kerb: 0x8c86a6, bed: 0x5e5874, tilt: 0.09, care: 0.45, candle: 0.45, incense: 0.1, sotoba: 0.2, moss: 0.5, mossCol: 0x4a6468, rune: 0.14, runeCol: COLD, ruin: 0.5, every: 5, fill: 0.4, bib: 0x9a4a68 };
  const holy = { ...st, kinds: ['jizo', 'gorinto', 'slab'], cols: [0xd8d0d8, 0xc8c0d0], tilt: 0, care: 1, candle: 0.8, moss: 0, rune: 0, ruin: 0, flame: 0xffd080, blooms: [BLOOMS[0], BLOOMS[1]], bib: 0xe0b060, every: 0, fill: 0.3 };
  for (const g of C.graves) {
    const L = g[2] - g[0], mz = (g[1] + g[3]) / 2, mx = (g[0] + g[2]) / 2;
    if (L > 20) graveRow(C, g, { ...st, spine: 0.6, gap: 1.7, kinds: st.kinds.filter((k) => k !== 'chest'), care: 0.3, every: 4, phase: mz > 0 ? 1 : 3, lamp: mz > 0 ? 'toro' : 'candelabra' }, (i, n) => (i === (g[0] <= hx0 ? n - 1 : 0) ? () => {} : null));
    else if (Math.abs(mz - cz) < 3) {
      const inner = mx < cx ? 1 : -1;
      graveRow(C, g, holy, (i, n) => (i === (inner > 0 ? n - 1 : 0) ? (C2) => { toro(C2, 1.15, { col: HOLY, stone: 0xd8d0d8, power: 1.5, reach: 6 }); } : null));
    } else graveRow(C, g, { ...st, phase: 2, face: mz > cz ? -1 : 1 });
  }
  // end posts where the long rows stop
  for (const g of C.graves) if (g[2] - g[0] > 20) {
    const x = g[0] <= hx0 ? g[2] - 0.45 : g[0] + 0.45, z = (g[1] + g[3]) / 2;
    C.at(x, 0, z, 0, (K) => {
      stone(K, 0x8c86a6); K.box(0, 0.6, 0, 0.9, 1.2, 2.1, { ao: 0.3, b: 0.05 });
      stone(K, 0xa098bc); K.box(0, 1.27, 0, 1.05, 0.16, 2.25, { b: 0.04 });
      K.mat(0x4a4058, 'plain', TFX.gloss); K.lathe(0, 1.35, 0, [[0.15, 0], [0.1, 0.1], [0.38, 0.3], [0.4, 0.38], [0.3, 0.36], [0, 0.3]], 10);
      for (let i = 0; i < 4; i++) C.flame(Math.cos(i * 1.6) * 0.12 * (i ? 1 : 0), 1.65, Math.sin(i * 1.6) * 0.12 * (i ? 1 : 0), i ? 0.16 : 0.24, COLD, 2.2);
      C.halo(0, 2.0, 0, 2.4, COLD, 0.4, 1); C.light(0, 2.4, 0, COLD, 2.4, 9);
    });
  }

  // ---------- the winding way ----------
  C.paths.push({ pts: [[T2.down[0], T2.down[1] - 3], [-14, 12], [10, 12], [19, 9], [18, 3], [8, 2], [cx, cz], [-8, -7], [-19, -8], [-19, -15], [-12, -16], [14, -16], [T2.up[0], T2.up[1] + 3]], w: 2.6 });
  C.paths.push({ pts: [[10, 12], [14, 17], [19, 12]], w: 2 });

  healCircle(C, cx, cz, cr);
  alcove(C);

  // corner clutter
  for (const [x, z] of [[hx1 - 1, hz1 - 1], [hx0 + 1, hz0 + 1], [hx0 + 1, 7], [hx1 - 1, -15]]) {
    C.at(x, 0, z, C.r(0, 6), () => candelabra(C, 1.5, { col: COLD, power: 1.5 })); C.A.circ(x, z, 0.4);
  }
  // neglected graves and offerings hugging the outer walls
  const lone = { ...st, kinds: ['broken', 'boulder', 'jizo', 'gorinto', 'slab'], care: 0.3, every: 0 };
  for (const [x, z, ry] of [[hx1 - 0.7, 8.5, -HP], [hx1 - 0.7, 10, -HP], [hx1 - 0.7, -16.5, -HP], [hx0 + 0.7, -1.5, HP], [hx0 + 0.7, 0, HP], [hx0 + 0.7, -18, HP], [hx0 + 0.7, -19.5, HP], [-14, hz1 - 0.7, Math.PI], [-4, hz1 - 0.7, Math.PI], [2, hz1 - 0.7, Math.PI], [-8, hz0 + 0.7, 0], [10, hz0 + 0.7, 0]]) {
    if (!C.clear(x, z, 0.8)) continue;
    C.at(x, 0, z, ry + C.r(-0.2, 0.2), () => grave(C, lone), C.K, 0.9); C.A.circ(x, z, 0.5);
  }
  for (const [x, z] of [[hx1 - 0.6, 17], [hx0 + 0.6, -12], [-12, hz0 + 0.6], [16, hz1 - 0.6], [hx1 - 0.6, -10.5]]) { candles(C, x, 0, z, 5, { s: 1.4, power: 1.1, reach: 5 }); rubble(C, x, z, 1, 5, st.kerb, 0.2); }
  for (let i = 0; i < 14; i++) { const x = C.r(hx0 + 2, hx1 - 2), z = C.r(hz0 + 2, hz1 - 2); if (Math.hypot(x - cx, z - cz) > 9) C.grime.push([x, z, C.r(2, 5), 0.5]); }

  // ---------- atmosphere ----------
  for (let i = 0, n = count(46); i < n; i++) {
    const x = C.r(hx0 + 2, hx1 - 2), z = C.r(hz0 + 2, hz1 - 2);
    if (Math.hypot(x - cx, z - cz) < cr + 3) continue;
    C.mist(x, C.r(0.3, 0.8), z, C.r(3.5, 6), undefined, 0.3, { d: 3.5 });
  }
  for (const [x, z] of [[-8, 12], [4, 12], [19, 8], [-18, 4], [-19, -4], [12, -8], [-12, -8], [18, 4], [-6, -16], [10, -16], [-18, -20], [3, -22], [0, 18], [18, 16]]) C.wisp(x, C.r(1.5, 2.4), z, C.pick([0x9a80ff, 0x80b0ff, 0xc080ff]), { rx: 3.5, rz: 1.2 });
  C.motes(0, 2.5, -2, 22, 1.8, 20, 160, 0xb0a0ff, { k: 1.8 });
  C.finish();
}

function healCircle(C, x, z, r) {
  C.inlays.push((g) => { g.beginPath(); g.arc(x, z, r + 0.9, 0, TAU); g.fill(); });
  C.grime.push([x, z, r + 4, -1]);
  C.use(C.F, (K) => {
    K.mat(0x8a7c90, 'stone'); K.lathe(x, 0.012, z, [[r + 1.0, 0], [r + 0.6, 0]], 64);
    K.mat(GOLD, 'plain', TFX.gloss); K.lathe(x, 0.016, z, [[r + 0.35, 0], [r + 0.22, 0]], 64);
    // eight small inlaid stones around the rim, flush with the floor
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + TAU / 16; K.push(x + Math.cos(a) * (r + 0.8), 0, z + Math.sin(a) * (r + 0.8), -a);
      K.mat(0xe8dcc8, 'stone'); K.box(0, 0.015, 0, 0.7, 0.03, 0.7, { b: 0 });
      K.mat(HOLY, 'plain', TFX.soft); K.box(0, 0.035, 0, 0.3, 0.01, 0.3, { b: 0 }); K.pop();
    }
  });
  petals(C, x, z, r + 2.5, 90, [0xffffff, 0xfff0c0, 0xffe0a0]);
  C.lightAt(x, 2.5, z, 0xffd8a0, 1.5, 13);
  for (let i = 0, n = count(70); i < n; i++) { const a = C.r(0, TAU), d = Math.sqrt(C.R()) * r; C.mote(x + Math.cos(a) * d, 1.8, z + Math.sin(a) * d, i % 3 ? 0xffe0a0 : 0xffffff, { rise: 3.5, drift: 0.3, sp: C.r(1, 2), star: i % 5 === 0, s: i % 5 ? 0.06 : 0.12 }); }

  const S = C.add(sigil(r, 0xffc050, 0xfff4dc, 0)); S.position.set(x, 0.04, z);
  const col = C.add(column(r * 0.95, r * 0.8, 7, 0xffd890, 0.22)); col.position.set(x, 0, z);
  const inner = C.add(column(1.3, 1.8, 9, 0xfff0c8, 0)); inner.position.set(x, 0, z); inner.visible = false;
  const b1 = C.add(burst({ n: 120, col: 0xffe0a0, r, rise: 6, spread: -0.8, size: 0.13, swirl: 3 })); b1.position.set(x, 0, z);
  const b2 = C.add(burst({ n: 50, col: 0xffffff, r: 0.8, rise: 3.5, spread: 0.8, size: 0.12, swirl: 5, seed: 3 }));
  const r1 = C.add(ring(0xffd890, 18)), r2 = C.add(ring(0xfff4d8, 12)); r1.position.set(x, 0.06, z); r2.position.set(x, 0.07, z);
  let t = 9;
  C.events.heal = () => {
    t = 0; C.play(b1, 2.6); C.play(r1, 1.4); C.play(r2, 1.2, 0.35);
    const P = player(); b2.position.set(P.x, 0, P.z); C.play(b2, 1.8, 0.2);
    inner.position.set(b2.position.x, 0, b2.position.z);
  };
  C.arrivals.push(() => { t = 9; });
  C.ups.push((dt) => {
    t += dt;
    const p = t < 3 ? smooth(0, 0.3, t) * (1 - smooth(1.0, 3, t)) : 0;
    S.userData.u.uP.value = p; S.userData.spin(dt);
    col.userData.k.value = 0.16 + p * 0.35;
    inner.visible = p > 0.01; inner.userData.k.value = p * 0.4;
    C.U.uTwDyn.value.set(x, 2.5, z, 14); C.U.uTwDynC.value.setRGB(1.1 * p, 0.85 * p, 0.5 * p);
  });
}

function alcove(C) {
  const [ax0, az0, ax1, az1] = T2.alcove, x = T2.hall[2], mz = (az0 + az1) / 2, gap = 1.9, H = HALL.H;
  // broken stubs of wall narrow the mouth; the gap between them stays open
  for (const s of [-1, 1]) {
    const len = (az1 - az0) / 2 - gap, zc = mz + s * (gap + len / 2);
    C.A.rect(x + 0.35, zc, 0.4, len / 2);
    // local +x runs toward +z when facing -x
    partition(C, x, zc, -1, 0, len, H, (K) => {
      const e = -s * len / 2, o = s * len / 2; // e: edge at the gap
      const jag = [[o, 0], [e, 0], [e, 0.55], [e + s * 0.25, 1.4], [e - s * 0.1, 2.1], [e + s * 0.3, 3.0], [e + s * 0.05, 3.9], [e - s * 0.5, 4.6], [e - s * gap, 5.0], [e - s * gap, H], [o, H]];
      K.mat(HALL.wall, 'masonry'); K.extrude(jag, -0.7, 0, { b: 0, smooth: 0.2 });
      K.mat(mul(HALL.trim, 0.8), 'stone'); K.box(0, 0.25, -0.3, len, 0.5, 0.82, { b: 0 });
      K.mat(mul(HALL.trim, 0.7), 'stone'); K.box(-s * gap / 2, H, -0.25, len + gap, 0.3, 1.1, { b: 0.04 });
      for (let i = 0; i < 6; i++) { stone(K, HALL.trim); K.rbox(e + s * C.r(0.1, 0.5), 0.9 + i * 0.65, -0.3, 0.6, 0.4, 0.8, 0, 0, C.r(-0.25, 0.25), { b: 0.04 }); }
      K.push(0, 0, 0.02); cracks(C, K, s * 0.2, 3, 1.1); K.pop();
    }, { twoSided: true });
    rubble(C, x - 0.7, zc, 0.9, 9, HALL.trim, 0.22);
  }
  // the curtain: two ragged halves that stir in the draught and part for whoever walks through
  const top = H - 1.2;
  partition(C, x, mz, -1, 0, gap * 2, H, (K) => { K.mat(0x3a3648, 'plain', TFX.gloss); K.rod([-gap - 0.6, top, 0.35], [gap + 0.6, top, 0.35], 0.05, 0.05, 5); }, { twoSided: true });
  const bay = C.bays[C.bays.length - 1];
  const halves = [-1, 1].map((s) => {
    const w = gap + 0.55;
    const m = C.mover(x - 0.35, top, mz + s * (gap + 0.5), (K) => {
      K.push(0, 0, 0, -HP); K.push(-s * w / 2, 0, 0);
      drape(K, w, top - 0.15, HALL.curtain, { amp: 0.1, sway: 0.16, rag: 0.5, band: HALL.band, shape: (u) => 1 - 0.12 * (s > 0 ? 1 - u : u) });
      K.pop(); K.pop();
    });
    m.castShadow = false; return { m, s };
  });
  // a mass of shadowed masonry hides the alcove until someone comes close
  const cw = ax1 - x + 0.9, cd = az1 - az0 + 1.6, ch = NOOK.H + 0.2;
  const veil = C.add(fxMesh(new THREE.BoxGeometry(cw, ch + 6, cd).translate(0, (ch - 6) / 2, 0), shader({
    uniforms: { uA: { value: 1 }, uTop: { value: ch } }, transparent: true, depthWrite: true,
    vertexShader: 'varying vec3 vW; varying vec3 vN; void main(){ vN = normal; vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: /* glsl */`uniform float uA; uniform float uTop; varying vec3 vW; varying vec3 vN;
      void main(){ vec2 q = abs(vN.y) > .5 ? vW.xz : vec2(vW.x+vW.z, vW.y);
        vec2 b = q/vec2(1.4,.8); b.x += floor(b.y)*.5; vec2 f = abs(fract(b)-.5);
        float n = texture2D(uNoise, q*.07).r, h = hdHash(floor(b));
        float grout = smoothstep(.44,.48,max(f.x,f.y));
        vec3 c = vec3(.05,.042,.1)*(.7+.5*h)*(.7+.6*n)*(1.-grout*.5);
        c *= abs(vN.y) > .5 ? 1.3 : .7*smoothstep(-6.,uTop,vW.y);
        float d = texture2D(uNoise, q*.12).r;
        gl_FragColor = vec4(c, smoothstep(d*.6, d*.6+.4, uA)); }`,
  }), 15));
  veil.position.set(x + 0.1 + cw / 2, 0, mz);
  let open = 0, seen = 0;
  C.ups.push((dt, t, cam, P) => {
    const near = P.x > x - 3.5 && Math.abs(P.z - mz) < 5 ? 1 : 0;
    seen = C.snap ? near : damp(seen, near, 3, dt);
    veil.material.uniforms.uA.value = 1 - seen; veil.material.depthWrite = seen < 0.05; veil.visible = seen < 0.99;
    const d = Math.hypot((P.x - x) * 0.8, P.z - mz), want = 1 - smooth(1.5, 4.5, d);
    open = C.snap ? want : damp(open, want, 5, dt);
    for (const { m } of halves) { m.scale.set(1, 1 - bay.k * 0.97, 1 - open * 0.6); m.position.y = top - bay.k * (top - 0.7); m.visible = bay.k < 0.9; }
  });
  // a faint draught of motes slips out under the hem
  for (let i = 0, n = count(6); i < n; i++) C.mote(x - C.r(0.3, 2.2), C.r(0.3, 1.2), mz + C.r(-1.2, 1.2), 0x70e0d0, { rise: 0.8, drift: 0.8, k: 2 });
  C.mist(x - 1.2, 0.3, mz, 2, 0x8890d8, 0.22, { a: Math.PI, d: 1.5 });

  // inside: a forgotten shrine
  const teal = 0x70e0d0, st = { kinds: ['gorinto', 'boulder', 'broken'], cols: [0x8a88a8, 0x7a7898], tilt: 0.12, care: 0.5, dead: true, candle: 0.7, flame: teal, moss: 0.8, mossCol: 0x3e6468, rune: 0.6, runeCol: teal };
  for (const [gx, gz, ry] of [[ax0 + 3.2, az0 + 0.7, 0], [ax0 + 5.2, az0 + 0.7, 0.2], [ax0 + 3.4, az1 - 0.7, Math.PI]]) {
    C.at(gx, 0, gz, ry, () => grave(C, st), C.K, 0.85); C.A.circ(gx, gz, 0.5);
  }
  C.at(ax1 - 0.6, 0, -3, -HP, (K) => {
    stone(K, 0x7a7898); K.box(0, 0.25, 0, 2.4, 0.5, 1.0, { ao: 0.3 });
    stone(K, 0x9490b0); K.push(0, 0.5, -0.2); K.extrude(archPts(1.3, 2.0, 0.65, 8), -0.2, 0.2, { b: 0.05 }); crescent(K, 0, 1.35, 0.2, 0.35, teal, TFX.rune); K.pop();
    candles(C, -0.8, 0.5, 0.2, 3, { col: teal }); candles(C, 0.8, 0.5, 0.2, 3, { col: teal });
    miniBall(K, 0, 0.62, 0.25, 0.12, 0, 0x8a60c0);
    shimenawa(K, [-1.1, 2.3, 0.1], [1.1, 2.3, 0.1], 0.3, 3);
  });
  C.A.rect(ax1 - 0.6, -3, 0.5, 1.2);
  C.lightAt(ax1 - 1.8, 2.2, mz, teal, 1.3, 6);
  C.wisp(ax1 - 3, 2.2, mz, teal, { rx: 1.8, rz: 2 }); C.wisp(ax1 - 4, 1.6, mz + 1, 0xa080ff, { rx: 1.5, rz: 2 });
  C.motes(ax1 - 4, 2, mz, 3, 1.5, 3, 30, teal);
  for (let i = 0; i < 4; i++) C.mist(C.r(ax0 + 3, ax1 - 1), 0.4, C.r(az0 + 1, az1 - 1), 3, 0x70b8c8, 0.3);
  C.grime.push([ax1 - 4, mz, 6, 0.6]);
  rubble(C, ax1 - 2, az0 + 1.5, 1, 8, 0x7a7898, 0.25);
}
