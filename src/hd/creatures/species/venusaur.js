import { saur, MAT, V, f, v2 } from '../families/bulbasaur.js';
import { rng } from '../../../core.js';

// Venusaur: a heavy, toad-like bruiser under a canopy of fronds and a great spotted bloom.

function petalSpots() {
  // Spots live in petal space (x across -1..1, t along 0..1), scaled to roughly even units.
  const R = rng(5), sets = [[[-0.4, 0.55, 0.17], [0.4, 0.74, 0.15], [0.3, 0.42, 0.1], [-0.35, 0.84, 0.1], [0.0, 0.3, 0.07]], [[0.35, 0.55, 0.18], [-0.42, 0.72, 0.14], [-0.3, 0.42, 0.1], [0.3, 0.86, 0.09], [0.05, 0.32, 0.07]], [[-0.15, 0.64, 0.19], [0.5, 0.5, 0.12], [-0.55, 0.45, 0.1], [0.4, 0.82, 0.11], [-0.45, 0.86, 0.08]]];
  let out = 'if(fa>.5){ vec2 e=vec2(x*.62,t*1.25); float sd=1e3, d, s;\n';
  sets.forEach((set, i) => {
    out += `${i ? 'else ' : ''}${i < sets.length - 1 ? `if(seed<${f((i + 1) / sets.length)})` : ''}{`;
    for (const [x, t, r] of set) {
      const n = 5 + Math.floor(R() * 2), a0 = R() * 6, pts = [];
      for (let k = 0; k < n; k++) { const a = a0 + (k / n) * 6.283 + (R() - 0.5) * 0.4, q = r * (0.7 + R() * 0.35); pts.push(v2(x * 0.62 + Math.cos(a) * q * 0.8, t * 1.25 + Math.sin(a) * q)); }
      out += `d=1e9;s=1.;${pts.map((p, k) => `polyE(e,${p},${pts[(k + 1) % n]},d,s);`).join('')}sd=min(sd,s*sqrt(d)-.025);`;
    }
    out += '}\n';
  });
  return out + 'col=mix(col, mix(vec3(1.,.97,.95), C_bloom3, .12), (1.-smoothstep(-.008,.008,sd))*.95); }';
}

export default saur({
  id: 'venusaur', height: 1.9, modelH: 1.0, radius: 0.6, center: 0.48, tris: 12000, seed: 31,
  pal: {
    skin: 0x3cb8c8, skin2: 0x2a8cac, spot: 0x349fb4, spot2: 0xc8782a, ink: 0x12283a,
    iris: 0xd42a34, iris2: 0xff5a50, iris3: 0x70102a, pupil: 0x2a0c14, mouth: 0xa02a3c, tongue: 0xff8e90,
    leaf: 0x46a83c, leaf2: 0x1f6e3c, leaf3: 0x8ccc4a, bloom: 0xff4a78, bloom2: 0xc0205a, bloom3: 0xff86a0,
    ear: 0xe0303c, trunk: 0xa8742e, crown: 0xffcc2a, claw: 0xfff8ec, glow: 0xfff0a0,
  },
  shiny: { skin: 0x8cc878, skin2: 0x62a464, spot: 0x72ae68, ear: 0xf0902a, ink: 0x1e3420, iris: 0xe0b020, iris2: 0xffe060, iris3: 0x8a5a10, bloom: 0xffd84a, bloom2: 0xe09a2a, bloom3: 0xfff0a0, crown: 0xf4d8a0, trunk: 0xb08a30, leaf: 0x5cb04a, leaf2: 0x2e7a40, leaf3: 0xa0d860 },
  outline: 0x16384a,
  rig: { drop: 0.075, stride: 0.09, step: 0.06, cadence: 1.25, bob: 0.014, sway: 0.05, jaw: 0.2, walk: true, duty: 0.68, head: 0.8 },
  style: {
    hop: 0.4, rear: 0.7, heavy: 1, slow: 1.15, crouch: 0.04,
    custom({ clips, fast, fidgets, c, inhale, exhale }) {
      // the bloom gathers sunlight before the blast
      const gather = { ...inhale, bloom: 1.4, glow: 0.8, lift: 0.9 };
      clips.shoot = c(1.0, [[0, {}], [0.28, gather, 'out'], [0.4, { ...exhale, shake: 0.8, glow: 0.8 }, 'snap'], [0.78, { ...exhale, hz: 0.05, shake: 0.4, bloom: -0.3 }], [1, {}]]);
      fast.shoot = c(0.8, [[0, gather], [0.15, { ...exhale, shake: 0.8, glow: 0.8 }, 'snap'], [0.7, { ...exhale, hz: 0.05, shake: 0.3 }], [1, {}]]);
      // a slow, rumbling huff
      fidgets.push(c(3.0, [[0, {}], [0.3, { rear: 0.06, hp: -0.12, bloom: 0.8, shut: 0.8, blink: 0.4, lift: 0.4 }], [0.5, { hy: -0.03, hp: 0.08, sq: 0.05, mouth: 1.1, shake: 0.5, rustle: 1, lift: -0.3, spread: 0.6, bloom: -0.3 }, 'out'],
        [0.75, { hy: -0.02, hp: 0.05, mouth: 1, shake: 0.2, rustle: 0.4 }], [1, {}]]));
    },
  },
  build(K) {
    const S = K.S;
    K.body({
      torso: [[0, 0.3, -0.15], [0.33, 0.22, 0.27]], chest: [[0, 0.3, 0.07], [0.33, 0.215, 0.24]], neck: [[0, 0.34, 0.17], [0.29, 0.18, 0.17]],
      head: {
        c: [0, 0.4, 0.28], r: [0.32, 0.18, 0.22], k: 0.1, box: [[0, 0.0, 0.02], [0.28, 0.135, 0.17], 0.12],
        muzzle: [[0, -0.02, 0.11], [0.29, 0.085, 0.17], 0.06], jaw: [[0, -0.16, 0.09], [0.27, 0.085, 0.175], 0.05], more: [[[0, -0.09, 0.09], [0.29, 0.11, 0.175], 0.05]],
        cheek: [[0.2, -0.04, 0.04], [0.145, 0.12, 0.16]], brow: [[0.14, 0.08, 0.1], [0.105, 0.085, 0.1], 0.05],
      },
      ear: { a: [0.2, 0.08, 0.05], b: [0.33, 0.2, 0.1], r: [0.095, 0.016], flat: 0.55, k: 0.03, n: [0.3, 0.1, 1], amp: 0.8, inner: { at: 0.62, w: 0.038, h: 0.5, depth: 0.022 } },
      front: { hip: [0.26, 0.3, 0.17], knee: [0.31, 0.19, 0.17], foot: [0.32, 0.08, 0.2], r: [0.135, 0.125, 0.115], paw: [0.125, 0.07, 0.135], claw: 0.027, pole: [0.7, 0, -1], yaw: 0.3 },
      hind: { hip: [0.25, 0.3, -0.23], knee: [0.31, 0.19, -0.2], foot: [0.32, 0.08, -0.24], r: [0.14, 0.125, 0.115], thigh: [[0.26, 0.28, -0.24], [0.14, 0.15, 0.16]], paw: [0.125, 0.07, 0.135], claw: 0.027, pole: [0.7, 0, 1], yaw: 0.3 },
    });
    const E = K.eyes({
      from: [0, 0.07, 0.02], dir: [0.66, 0, 1], face: [0.55, 0.05, 1], w: 0.066, h: 0.058,
      shape: `float shape=el(e-vec2(.004,-.002), vec2(W,H*1.05)); shape=smx(shape, (e.y-e.x*.62-H*.3)*.85, .01);`,
      lash: `outer=max(outer, fl(taper(e, vec2(-W*1.12,-H*.4), vec2(W*1.02,H*.92), .0055, 0.))*show*(1.-smoothstep(.1,.4,max(angry,blink))));`,
      irisAt: [-0.008, 0.008], irisR: [0.031, 0.033], pupilAt: [-0.002, 0.002], pupilR: [0.011, 0.012], glintAt: [0.007, 0.0], glintR: [0.0065, 0.0065], glint2: false,
      closeY: -0.35, lidTop: 1.0, angryAt: 0.12, angrySlope: 0.75, line0: 0.0025, line1: 0.007,
    });
    K.stroke(null, null, [-0.06, 0.035], [0.05, 0.08], 0.0036, { at: E.at, n: E.N.toArray(), kind: 2, bend: 0.03 });
    K.maw({ y: -0.04, cz: 0.0, rx: 0.33, rz: 0.26, ang: 1.05, gap: 0.105, idle: 1, smile: 0.035, beak: 0.016, beakW: 0.4, prof: 0.55, tongueH: 0.66, hinge: 0.1,
      teeth: [[0.72, 0.024, 0.045], [0.6, 0.018, 0.03, true], [0.71, 0.016, 0.024, true]], nose: [0.032, 0.03, 0.011, 0.0045, 0.5] });

    const wart = (which, sg, h, d, r) => {
      const L = K.legs.find((l) => l.id === which + (sg > 0 ? 'L' : 'R')), p = K.bpos(L.lo);
      const at = V(K.hit([p.x, h, p.z], [d[0] * sg, d[1], d[2]])), n = V(S.normal(at.toArray()));
      S.ball(at.clone().addScaledVector(n, -r * 0.45).toArray(), r, { k: 0.012, group: 'leg', bone: h > p.y ? L.up : L.lo });
      K.spot(null, null, [[1, 0], [0, 1], [-1, 0], [0, -1]], { at: at.toArray(), n: n.toArray(), r: r * 1.1, round: 0.75, on: 'body', depth: 0.04 });
    };
    wart('F', 1, 0.2, [0.5, 0.1, 1], 0.026); wart('F', 1, 0.27, [1, 0.3, 0.3], 0.02); wart('F', -1, 0.22, [0.6, 0, 1], 0.024); wart('F', -1, 0.15, [1, 0, 0.5], 0.018);
    wart('B', 1, 0.26, [1, 0.2, 0.2], 0.03); wart('B', 1, 0.18, [1, 0, -0.4], 0.02); wart('B', -1, 0.24, [1, 0.2, 0], 0.028);

    // plant
    const base = V(0, 0.47, -0.1);
    K.sway('plant', 'chest', base, { amp: 0.25, grow: 0.02, lift: 0.03, stiff: 60 });
    // [azimuth, length, half width, rise, tip height]
    const AZ = [[0, 0.62, 0.2, 0.25, 0.16], [1.35, 0.7, 0.23, 0.3, 0.15], [2.1, 0.7, 0.27, 0.2, 0.03], [2.75, 0.7, 0.27, 0.2, 0.03]];
    let li = 0;
    for (const [az0, len, width, rise, tipY] of AZ) for (const sg of az0 ? [1, -1] : [1]) {
      const az = az0 * sg, front = Math.max(0, Math.cos(az));
      K.leaf({ name: 'lf' + li, parent: 'plant', at: base.clone().add(V(Math.sin(az) * 0.06, 0.04, Math.cos(az) * 0.06)), az, len,
        path: [[0, 0], [0.3, rise * 0.85], [0.65, rise], [1, tipY]], width, n: 8, phase: li * 1.3, droop: az0 ? 0.2 : 0.12, lift: 0.14, droopK: 0.5 - 0.4 * front, amp: 0.6, spread: 0.05, seg: 3, coreSeg: 8 });
      li++;
    }
    // trunk
    const tb = base.clone().add(V(0, 0.02, 0)), th = 0.36, tw = K.chainW(['plant', 'trunk'], [0, 0.4]);
    K.sway('trunk', 'plant', tb, { amp: 0.2, grow: 0.0, lift: 0.02, breathe: 0, damp: 10, steady: 0.6 });
    K.lathe(tb, (t) => [0.12 - 0.012 * t + 0.018 * Math.sin(t * Math.PI) + Math.max(0, 0.25 - t) * 0.2 + Math.max(0, t - 0.85) * 0.3, t * th], { mat: MAT.trunk, nu: 20, nv: 8, w: (u, v) => tw(v), ao: (u, v) => 0.65 + 0.35 * Math.sin(v * Math.PI) });
    const top = tb.clone().add(V(0, th, 0));
    K.sway('bloom', 'trunk', top, { amp: 0.25, grow: 0.07, lift: 0.03, damp: 10 });
    for (let i = 0; i < 5; i++) {
      const az = (i / 5) * Math.PI * 2 + Math.PI / 5;
      K.petal({ name: 'pt' + i, parent: 'bloom', at: top.clone().add(V(Math.sin(az) * 0.07, 0, Math.cos(az) * 0.07)), az, len: 0.5, width: 0.29, seed: ((i * 2) % 5) / 5 + 0.05,
        path: [[0, -0.02], [0.25, 0.13], [0.55, 0.17], [0.82, 0.08], [1, -0.12]], phase: i * 2, nu: 20, nv: 14,
        prof: (t) => (t < 0.6 ? 0.2 + 0.8 * Math.sin((t / 0.6) * 1.5708) : Math.max(0.02, Math.pow(Math.max(0, 1 - ((t - 0.6) / 0.4) ** 2.4), 0.55))), cup: -0.22, tilt: 0.11, thick: 0.018 });
    }
    // crown
    const cw = K.rigid('bloom');
    K.lathe(top, (t, u) => {
      const k = 14, ph = (u * k) % 1, tooth = 1 - Math.abs(ph * 2 - 1);
      if (t < 0.5) { const s = t * 2; return [0.1 + 0.05 * s, -0.03 + s * (0.13 + 0.05 * tooth * s)]; }
      const s = (t - 0.5) * 2; return [0.15 - 0.04 * s - 0.006, 0.1 + 0.05 * tooth * (1 - s) - s * 0.07];
    }, { mat: MAT.crown, nu: 56, nv: 4, w: cw, uv: (u, v) => [u, v <= 0.5 ? v * 2 : 2 - v * 2, 1, 0, 0] });
    K.lathe(top, (t) => [0.12 * Math.cos(t * 1.5708), 0.04 + 0.07 * Math.sin(t * 1.5708)], { mat: MAT.crown, nu: 16, nv: 4, w: cw, ex: 1 });
    K.plant = { petalSpots: petalSpots(), zig: 12, rows: 4 };
    K.occluders = [[0, 0.62, -0.1, 0.45, 0.7]];
  },
});
