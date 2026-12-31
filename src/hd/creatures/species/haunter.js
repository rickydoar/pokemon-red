// Haunter: a spiky floating head with a jagged grin, a trailing wisp and two loose claws.
import * as THREE from 'three';
import { ghost, clip, gen, ch, battle, windup, strike, moves, scalePose, envelope, clamp, smooth, V, arr, TAU, SIDES,
  wrap, ghostEye, grin, horn, tongueBones, tongueGeo, poseTongue, bodyRig, lowest, wisps } from '../families/gengar.js';

const C = [0, 0.55, 0], HOVER = 0.3;
const HORNS = [
  [[0.11, 0.65, -0.03], [0.4, 0.98, -0.15], 0.145],
  [[0.18, 0.57, -0.07], [0.49, 0.66, -0.22], 0.11],
  [[0.16, 0.47, -0.09], [0.41, 0.4, -0.25], 0.095],
];
const TAIL = [[0, 0.45, -0.08], [0, 0.32, -0.14], [0, 0.2, -0.21], [0, 0.1, -0.3], [0, 0.05, -0.43]];
const HAND = [0.4, 0.4, 0.22], HS = 0.92;
const CZ = 0.02, CY = 0.55, FR = 0.26;
let T = null;

// Hand frame on the +X side: F along the fingers, N out of the back of the hand, X across.
const HF = V([-0.25, -0.45, 0.85]).normalize();
const HN = V([0.45, 0.85, 0.25]); HN.addScaledVector(HF, -HN.dot(HF)).normalize();
const HX = new THREE.Vector3().crossVectors(HN, HF).normalize();
const hp = (x, n, f) => arr(V(HAND).addScaledVector(HX, x * HS).addScaledVector(HN, n * HS).addScaledVector(HF, f * HS));
const FINGERS = [[-1, 0.17], [0, 0.2], [1, 0.17]];
const finger = (k, len) => [hp(k * 0.052, 0, 0.05), hp(k * 0.08, 0.02, 0.05 + len * 0.45), hp(k * 0.092, -0.025, 0.05 + len * 0.85), hp(k * 0.09, -0.1, 0.05 + len * 0.95)];

function build(S, def) {
  S.bone('hips', 'root', C);
  S.ball(C, [0.27, 0.235, 0.25]);
  S.ball([0, 0.46, 0.05], [0.225, 0.18, 0.215], { k: 0.1 });
  S.ball([0, 0.6, 0.06], [0.2, 0.16, 0.19], { k: 0.08 });
  const mouthAt = S.surf([0, CY - 0.1, 0], [0, 0, 1]);
  S.mouth({ at: mouthAt, n: [0, 0, 1], none: true });

  S.with({ group: 'tail' }, () => {
    S.chain('tail', 'hips', TAIL, [0.19, 0.15, 0.1, 0.055, 0.01], { kind: 'custom', k: 0.08, inner: 0.01 });
  });
  S.both(() => {
    HORNS.forEach(([a, b, r], i) => {
      const n = `horn${i}L`; S.bone(n, 'hips', arr(V(a).lerp(V(b), 0.3)));
      S.with({ group: 'horn' }, () => horn(S, a, b, r, { flat: 0.62, up: [0.35, 0.1, 1], k: 0.05, n: 5, tip: 0.009, bend: [0.01, 0.01, 0.02], pow: 0.95 }));
    });
    S.with({ group: 'tail' }, () => {
      horn(S, [0.09, 0.3, -0.16], [0.24, 0.2, -0.26], 0.065, { bone: 'tail1', flat: 0.6, up: [0, 0.5, 1], k: 0.03, n: 3 });
      horn(S, [0.05, 0.19, -0.23], [0.16, 0.1, -0.33], 0.05, { bone: 'tail2', flat: 0.6, up: [0, 0.5, 1], k: 0.025, n: 3 });
    });
    S.shell({ group: 'hand', res: 0.004, tris: 2200 }, () => {
      S.bone('clawL', 'hips', HAND);
      const o = { dir: arr(HF), up: arr(HN) };
      S.ball(hp(0, 0, 0), [0.09, 0.05, 0.08], o);
      S.ball(hp(0, -0.005, -0.07), [0.058, 0.044, 0.055], { ...o, k: 0.04 });
      FINGERS.forEach(([k, len], i) => {
        const P = finger(k, len);
        S.bone(`f${i}L`, 'clawL', P[0]); S.bone(`g${i}L`, `f${i}L`, P[1]);
        S.tube(P, [0.036, 0.032, 0.024, 0.009], { bones: [`f${i}L`, `g${i}L`, `g${i}L`], k: 0.025, inner: 0.006 });
      });
    });
  });
  S.with({ group: 'tail' }, () => horn(S, [0, 0.36, -0.22], [0, 0.34, -0.4], 0.065, { bone: 'tail1', flat: 0.6, up: [1, 0, 0], k: 0.03, n: 3 }));
  T = tongueBones(S, 'hips', [0, mouthAt[1] - 0.06, mouthAt[2] - 0.03], 0.24, 0.075);

  def.glsl = /* glsl */`
    if (vP0.x < .5) { col = mix(uPal2[1], uPal[1], smoothstep(.0,1.,vAux.x)); col = mix(col, uPal2[1]*.7, cLayer(vP0.y)); gRim = 0.; gSpec = .15; }`;
  def.glslFace = /* glsl */`
  if (p.z > .03) {
    ${wrap('m', CZ, CY - 0.075, FR)}
    if (abs(m.x) < .3 && abs(m.y) < .25) ${grin({
      w: 0.215, rise: 0.075, depth: 0.125, open: 0.06, p: 2.0, q: 2.6, rr: 0.6, lift: 0.15, line: 0.004, tick: 0.025,
      body: `
        mc = mix(uTongue, uMouth, smoothstep(.2, 1., v));
        mc = mix(mc, uMouth*.6, smoothstep(.012, 0., top-m.y)*.6);
        float cx = m.x/MW*2.2;
        float zt = gTri(cx+.5), zb = gTri(cx);
        float sc_ = min(H, .15)*smoothstep(1., .65, t);
        float up_ = (top - zt*.34*sc_) - m.y, dn_ = m.y - (bot + zb*.26*sc_);
        float teeth = min(up_, dn_)*.7;
        d = max(d, -teeth);`,
    })}
    ${wrap('e', CZ, CY + 0.06, FR, 'q')}
    e.x -= .115;
    if (length(e) < .2) ${ghostEye({
      a: [-0.09, -0.035], b: [0.085, 0.085], dep: 0.09, skew: 1.05, full: 0.8, sag: 0.004,
      pup: [-0.005, -0.012, 0.0085, 0.02], line: 0.0035, brow: 0.008, ext: 0.02, expr: 0.048, glare: 'uAura',
      fill: `ec = mix(uWhite*vec3(.72,.7,.88), uWhite, smoothstep(.0, .35, gy));`,
    })}
  }`;
}

function skin(sk) {
  const comp = sk.shells();
  sk.blur(8, (i) => !comp[i]);
  sk.blur(2, (i) => comp[i] > 0);
  sk.lineage();
  sk.soften(3, (p, i) => (!comp[i] && p.z > 0.08 ? 1 : 0));
  sk.ao((a, p, i) => Math.max(a, comp[i] ? 0.75 : p.z > 0.1 ? 0.92 : 0.72));
}

// ---------- animation ----------
// up/fw move the claws; bend pulls them inward; grip curls the fingers.
const crouch = { y: -0.08, lean: 0.2, sq: 0.1, up: -0.3, fw: 0.2, bend: 0.6, grip: 0.8, ear: -0.5 };
const wind = { z: -0.08, twist: -0.6, hyaw: 0.4, lean: -0.15, sq: 0.06, upR: 1.0, fwR: -0.6, upL: -0.2, fwL: 0.5, grip: -0.6, angry: 1, mouth: 0.4, ear: -0.4, glare: 0.5 };
const swipe = { z: 0.14, twist: 0.6, hyaw: -0.4, lean: 0.35, sq: -0.06, upR: -0.2, fwR: 1.4, bend: 0.6, upL: 0.3, fwL: -0.6, grip: 0.6, angry: 1, mouth: 1, ear: -0.3, glare: 0.6 };
const inhale = { y: 0.08, z: -0.06, lean: -0.3, up: 0.2, fw: 0.8, bend: 0.5, grip: 0.3, angry: 0.8, mouth: 0.5, glow: 0.5, glare: 1, fx: 1, flare: 1 };
const blow = { y: 0.06, z: 0.1, lean: 0.3, hp: -0.15, up: 0.2, fw: 1.3, bend: -0.3, grip: -0.7, angry: 1, mouth: 1.2, ear: -0.6, shake: 0.4, glow: 0.6, glare: 1, fx: 1, flare: 1 };
const M = moves({ wind, hit: swipe, follow: { ...swipe, z: 0.1, upR: -0.5, bend: 0.9, mouth: 0.6 }, inhale, blow, after: { ...blow, z: 0.07, shake: 0.2 } });
const hit = { z: -0.1, sq: 0.12, lean: -0.4, hr: 0.3, up: 0.8, fw: 0.2, bend: -0.6, grip: -0.8, hurt: 1, mouth: 0.8, ear: -1 };
const joy = { happy: 1, mouth: 0.9, wag: 1.5 };
const air = { ...joy, y: 0.14, sq: -0.08, lean: -0.2, up: 1.1, grip: -0.6, ear: 0.4 };
const land = { ...joy, y: -0.05, sq: 0.12, up: 0.3, bend: 0.5, ear: -0.4 };
const ko = { down: 1, tilt: -0.35, roll: 0.5, spin: 0.2, sq: 0.08, up: -0.5, bend: -0.5, grip: -0.3, blink: 1, mouth: 0.6, lick: 0.9, ear: -0.8 };
const guard = { y: -0.05, sq: 0.08, lean: 0.2, up: 0.5, fw: 0.9, bend: 1.2, grip: -0.3, angry: 1, blink: 0.35, ear: -0.9 };
const cackle = (k, e, n = 6) => { const b = Math.abs(Math.sin(k * Math.PI * n)), s = Math.sin(k * TAU * 1.5); return { ...scalePose({ lean: -0.3, angry: 0.6, fw: 0.3, bend: 0.1, grip: 0.4, wag: 1 }, e), mouth: (0.5 + 0.6 * b) * e, y: 0.04 * b * e, side: s * 0.15 * e, upL: (0.2 + b * 0.4) * e, upR: (0.2 + b * 0.4) * e }; };
const boo = { z: 0.1, grow: 0.1, lean: 0.15, up: 0.9, fw: 0.4, bend: -0.7, grip: -0.8, wide: 1, mouth: 1.2, glare: 1, fx: 1, ear: 0.6, flare: 1, lick: 1 };

const clips = {
  ...M.clips,
  intro: clip(1.3, [[0, { ...crouch, grow: -0.5, blink: 1 }], [0.15, { ...crouch, grow: -0.1, glare: 1, angry: 1 }, 'out'], [0.36, { ...boo, lick: 0, y: 0.1, shake: 0.4 }, 'back'],
    [0.5, { ...crouch, angry: 1 }], [0.62, { lean: -0.2, up: 0.8, fw: 0.2, bend: -0.5, grip: -0.6, mouth: 1.1, angry: 1, glare: 1, fx: 0.8, shake: 0.5, ear: 0.4, flare: 1 }, 'back'], [0.82, { lean: -0.15, up: 0.6, fw: 0.2, bend: -0.4, grip: 0.3, mouth: 0.8, angry: 1, glare: 0.6, shake: 0.2 }], [1, {}]]),
  charge: gen(1.1, 22, (k) => { const e = smooth(0, 0.25, k); return { ...scalePose({ up: 0.0, fw: 0.9, bend: 0.3, grip: 0.4, angry: 1, lean: -0.1, flare: 1 }, e), y: 0.08 * e, glow: k, glare: k * 1.2, fx: e, shake: 0.2 + 0.7 * k, mouth: 0.3 + 0.6 * k, grow: 0.05 * k }; }),
  hit: clip(0.6, [[0, { ...hit, z: -0.03, sq: 0.18 }], [0.18, hit, 'snap'], [0.5, { z: -0.04, lean: 0.15, hr: -0.2, hurt: 1, mouth: 0.4, ear: -0.6, fw: 0.5, bend: 0.5 }], [0.75, { angry: 0.8 }], [1, {}]], { scaled: true }),
  faint: clip(1.1, [[0, hit], [0.2, { ...hit, z: -0.06, hr: 0.4 }, 'out'], [0.42, { hr: -0.4, side: -0.2, blink: 0.6, mouth: 0.5, up: -0.5, ear: -0.8, lick: 0.4, down: 0.2 }],
    [0.75, { ...ko, sq: 0.12 }, 'in'], [0.87, { ...ko, y: 0.04 }, 'out'], [1, ko, 'in']], { hold: true }),
  guard: clip(0.9, [[0, {}], [0.08, { wide: 0.8, sq: -0.05 }], [0.22, { ...guard, sq: 0.12, glow: 0.4 }, 'back'], [0.78, guard], [1, {}]]),
  happy: clip(1.4, [[0, {}], [0.1, land, 'out'], [0.28, { ...air, hr: 0.3, twist: 0.4 }, 'out'], [0.44, land, 'in'], [0.6, { ...air, hr: -0.3, twist: -0.4 }, 'out'], [0.76, land, 'in'], [0.86, { ...joy, happy: 0, wink: 1, lick: 1, hr: 0.25, upL: 1, upR: 0.2, fwR: 0.6 }, 'back'], [1, {}]]),
  taunt: gen(1.3, 26, (k) => { const e = envelope(k); return { lick: e, mouth: e, wink: e, hr: 0.3 * e, lean: 0.15 * e, up: 1.0 * e, fw: -0.2 * e, bend: -0.4 * e, grip: Math.sin(k * 30) * 0.6 * e, wag: e }; }),
};
const fidgets = [
  gen(2.4, 48, (k) => cackle(k, envelope(k), 10)),
  // drum the fingers and lick its lips
  gen(2.6, 40, (k) => { const e = envelope(k, 0.2, 0.8); return { lick: e, mouth: 0.8 * e, angry: 0.5 * e, hr: 0.2 * e, up: 0.5 * e, fw: 0.4 * e, bend: -0.2 * e, grip: Math.sin(k * 25) * 0.5 * e }; }),
  // juggle: one claw up, the other down
  gen(2.8, 40, (k) => { const e = envelope(k), s = Math.sin(k * TAU * 2); return { upL: (0.5 + s * 0.8) * e, upR: (0.5 - s * 0.8) * e, fw: 0.3 * e, bend: -0.4 * e, hr: s * 0.25 * e, hyaw: s * 0.4 * e, mouth: 0.5 * e, happy: e, y: Math.abs(s) * 0.04 * e }; }),
  clip(2.0, [[0, {}], [0.25, { ...crouch, grow: -0.15, blink: 0.5, angry: 0.8 }], [0.4, { ...crouch, grow: -0.18, blink: 0.5, angry: 0.8, shake: 0.3 }], [0.52, boo, 'back'], [0.75, { ...boo, shake: 0.3 }], [1, {}]]),
];

function rig(ctx) {
  const { B, o, bones } = ctx;
  const st = bodyRig(ctx, { cy: C[1], hover: HOVER, bob: 0.045 });
  const fx = ctx.shiny ? wisps({ r: 0.5, size: 0.075, c0: [0.1, 0.6, 1.1], c1: [0.6, 1.4, 1.6] }) : wisps({ r: 0.5, size: 0.075 });
  B.hips.add(fx.mesh);
  const sides = SIDES.map(([s, sg]) => {
    const ax = new THREE.Vector3(HX.x * sg, HX.y, HX.z).multiplyScalar(sg);
    const hand = B['claw' + s], set = new Set(); hand.traverse((b) => set.add(bones.indexOf(b)));
    return { s, sg, ax, hand, set, off: new THREE.Vector3(), fingers: [0, 1, 2].map((i) => [B[`f${i}${s}`], B[`g${i}${s}`]]), horns: [0, 1, 2].map((i) => B[`horn${i}${s}`]) };
  });
  const tgt = new THREE.Vector3(), qi = new THREE.Quaternion(), up = new THREE.Vector3();
  let wag = 0, init = false;
  return {
    pose(c) {
      st.step(c);
      const { t, dt } = c, { mv, dn, live } = st, [lx, ly, lz] = st.lag;
      const pitch = clamp(o.lean * 0.6 + o.hp * 0.5, -0.5, 0.55), yaw = clamp(o.twist * 0.8 + o.hyaw * 0.6, -1, 1), roll = clamp(o.side * 0.8 + o.hr * 0.6, -0.5, 0.5);
      B.hips.rotation.set(pitch, yaw, roll);
      B.hips.position.z += clamp(o.hz, -0.1, 0.14);
      const flare = clamp(ch(o, 'flare'), -1, 1.2), perk = clamp(o.ear, -1.2, 1);
      for (const S of sides) {
        const { sg } = S;
        const u = clamp(o['up' + S.s], -1, 1.4), fw = clamp(o['fw' + S.s], -1, 1.6), bd = clamp(o.bend, -1, 1.4);
        const idle = live * (1 - st.act * 0.7);
        tgt.set(sg * (-bd * 0.16 + Math.max(0, u) * 0.04), u * 0.17 + Math.sin(t * 2.2 - 1 + sg) * 0.025 * idle + ly.x * 0.15, fw * 0.2 + Math.max(0, bd) * 0.08 + lz.x * 0.15 - mv * 0.08);
        tgt.x += lx.x * 0.1;
        if (dn > 0) tgt.lerp(up.set(sg * 0.12, -0.25, 0.05), dn);
        // keep the claws out of the head
        const r = S.hand.userData.rest, px = r.x + tgt.x, py = r.y + tgt.y, pz = r.z + tgt.z;
        const dist = Math.hypot(px / 0.36, py / 0.32, pz / 0.36);
        if (dist < 1) { const k = 1 / Math.max(dist, 0.1); tgt.set(px * k - r.x, py * k - r.y, pz * k - r.z); }
        if (!init) S.off.copy(tgt); else S.off.lerp(tgt, 1 - Math.exp(-22 * dt));
        S.hand.position.add(S.off);
        S.hand.rotation.set(-u * 0.7 + fw * -0.25 + Math.sin(t * 1.7 + sg) * 0.08 * idle + dn * 0.4, -sg * bd * 0.5, sg * (u * 0.3 - bd * 0.2));
        const grip = clamp(ch(o, 'grip'), -1, 1.2);
        S.fingers.forEach(([a, b], i) => {
          const w = Math.sin(t * 3.2 - i * 1.1 + sg * 2) * 0.14 * idle;
          a.quaternion.setFromAxisAngle(S.ax, grip * 0.55 + w); b.quaternion.setFromAxisAngle(S.ax, grip * 0.7 + w);
        });
        S.horns.forEach((h, i) => {
          const w = Math.sin(t * 2.4 - i * 0.8) * 0.025 * live;
          h.rotation.set(0, sg * (-perk * 0.15 - flare * 0.12 + lz.x * 0.3), sg * (perk * 0.1 + flare * 0.06 * (1 - i) + w) + lx.x * 0.2);
        });
      }
      init = true;
      wag += dt * (2.4 + o.wag * 4 + mv * 4);
      for (let i = 0; i < 4; i++) { const k = i ? 1 : 0.4; B['tail' + i].rotation.set((0.05 * Math.sin(wag * 0.7 - i) * live + mv * 0.1 - lz.x * 0.25) * k + dn * 0.3, (Math.sin(wag - i * 0.8) * (0.08 + 0.08 * Math.min(o.wag, 1.5)) * live + lx.x * 0.25) * k, 0); }
      poseTongue(B, st.lick, t, 0.7 * live);
      fx.set(t, st.fx);
    },
    after(c) {
      // loose claws settle on the floor by themselves
      for (const S of sides) {
        const lo = lowest(c, c.probes, S.set);
        const want = st.dn > 0.3 ? (0.002 - lo) * smooth(0.3, 0.9, st.dn) : Math.max(0, 0.002 - lo);
        if (Math.abs(want) < 1e-4) continue;
        qi.copy(c.pivot.quaternion).multiply(B.hips.quaternion).invert();
        S.hand.position.add(up.set(0, want / c.pivot.scale.y, 0).applyQuaternion(qi));
      }
    },
    flash: fx.flash, dispose: fx.dispose,
  };
}

export default ghost({
  id: 'haunter', size: 1.3, height: 0.98, hover: HOVER, radius: 0.5, center: 0.52, mouthBone: 'hips',
  res: 0.0055, tris: 9500, blend: 0.05, skinSoft: 0.03,
  base: { c: 0x8470bc, c2: 0x64529a, lo: 0.1, hi: 0.8 },
  colors: { tongue: { c: 0xf58a94, c2: 0xc8506e }, groove: 0xb03a5a },
  shiny: { base: { c: 0x3a90c8, c2: 0x26689e }, tongue: { c: 0x8ad8ff, c2: 0x4a90e0 }, groove: 0x2c58a8 },
  pal: { mouth: 0xc84a6a, tongue: 0xff9a9a, aura: 0xa070ff },
  palShiny: { mouth: 0x3a70d0, tongue: 0x9ae0ff, aura: 0x50c8ff, line: 0x10143a, ink: 0x10143a, outline: 0x12163e },
  line: 0x24143c, outline: 0x2a1a48, ao: 0xa890c8, glow: 0xa070ff, rim: 0.25,
  shade: { shade: 0xe8e0ff, rim: 0.35, soft: 0.2, ramp: -0.08 },
  loose: (n) => /^(claw|f\d|g\d)/.test(n),
  build, skin, extra: (G) => tongueGeo(G, T), rig,
  anim: {
    battle: battle({ lean: 0.12, up: 0.3, fw: 0.3, grip: 0.3, angry: 0.4, wag: 0.3 }),
    windup: windup({ ...wind, glare: 0.3 }),
    strike: strike({ ...swipe, glare: 0.3 }),
    clips, fast: M.fast, fidgets,
  },
});
