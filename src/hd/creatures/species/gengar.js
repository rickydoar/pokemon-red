// Gengar: a stout, spiky shadow with a wicked grin and a long tongue.
import { ghost, clip, gen, ch, battle, windup, strike, moves, scalePose, envelope, clamp, smooth, V, arr, TAU, SIDES,
  wrap, ghostEye, grin, horn, tongueBones, tongueGeo, poseTongue, bodyRig, Leg, Arm, wisps } from '../families/gengar.js';

const C = [0, 0.42, 0];
const EAR_A = [0.16, 0.6, -0.01], EAR_B = [0.42, 0.93, -0.08];
const SH = [0.27, 0.44, 0.02], EL = [0.4, 0.425, 0.08], TIP = [0.52, 0.41, 0.15];
const HIP = [0.17, 0.2, 0.01], KNEE = [0.195, 0.125, 0.05], ANK = [0.2, 0.06, 0.02];
const TAIL = [[0, 0.26, -0.17], [0, 0.21, -0.31], [0, 0.19, -0.42], [0, 0.21, -0.51]];
const CZ = 0.0, CY = 0.47, FR = 0.32;
let T = null;

function build(S, def) {
  S.bone('hips', 'root', [0, 0.28, 0]);
  S.ball([0, 0.33, 0.0], [0.36, 0.245, 0.31]);
  S.bone('torso', 'hips', [0, 0.4, 0]);
  S.ball([0, 0.49, 0.0], [0.335, 0.255, 0.29], { k: 0.12 });
  S.ball([0, 0.42, 0.04], [0.32, 0.22, 0.28], { k: 0.1 });

  const spikes = [];
  const sp = (d, len, r, sweep = [0, 0.4, -0.5]) => {
    const at = V(S.surf([0, 0.46, -0.02], d)), n = V(S.normal(arr(at)));
    const dir = n.clone().add(V(sweep)).normalize();
    spikes.push({ a: arr(at.clone().addScaledVector(dir, -0.04)), b: arr(at.clone().addScaledVector(dir, len)), r, bone: at.y > 0.38 ? 'torso' : 'hips' });
  };
  sp([0, 1, -0.28], 0.13, 0.065);
  sp([0, 0.72, -0.75], 0.14, 0.07);
  sp([0, 0.3, -1], 0.13, 0.07);
  sp([0, -0.1, -1], 0.1, 0.06);
  for (const s of [1, -1]) {
    sp([s * 0.3, 1, -0.4], 0.11, 0.058, [s * 0.1, 0.4, -0.5]);
    sp([s * 0.48, 0.55, -0.85], 0.12, 0.062, [s * 0.2, 0.35, -0.5]);
    sp([s * 0.5, 0.1, -1], 0.1, 0.058, [s * 0.2, 0.25, -0.5]);
    sp([s * 0.8, 0.6, -0.6], 0.085, 0.05, [s * 0.3, 0.35, -0.5]);
  }

  const mouthAt = S.surf([0, CY - 0.07, 0], [0, 0, 1]);
  S.mouth({ at: mouthAt, n: [0, 0, 1], none: true });
  S.with({ group: 'spike' }, () => { for (const k of spikes) S.limb(k.a, k.b, k.r, 0.009, { bone: k.bone, k: 0.025 }); });

  S.both(() => {
    const A = V(EAR_A), B = V(EAR_B);
    S.bone('ear0L', 'torso', arr(A.clone().lerp(B, 0.3))); S.bone('ear1L', 'ear0L', arr(A.clone().lerp(B, 0.6)));
    S.with({ group: 'ear' }, () => horn(S, EAR_A, EAR_B, 0.175, { flat: 0.55, up: [0.3, 0, 1], k: 0.06, n: 5, tip: 0.01, bend: [0.0, 0.012, 0], bones: ['ear0L', 'ear0L', 'ear1L'] }));

    S.shell({ group: 'limb', res: 0.005, tris: 1600 }, () => {
      S.bone('upperL', 'torso', SH); S.bone('lowerL', 'upperL', EL);
      const d = V(TIP).sub(V(EL)).normalize(), up = V([0, 1, 0]).addScaledVector(d, -d.y).normalize(), base = V(EL).lerp(V(TIP), 0.62);
      S.tube([[0.22, 0.445, 0.0], [0.31, 0.44, 0.035], EL, arr(base)], [0.12, 0.115, 0.1, 0.075], { bones: ['upperL', 'upperL', 'lowerL'], inner: 0.03 });
      for (const k of [-1, 0, 1]) {
        const a = base.clone().addScaledVector(up, k * 0.038), b = base.clone().addScaledVector(d, 0.09 - Math.abs(k) * 0.014).addScaledVector(up, k * 0.075);
        S.limb(arr(a), arr(b), 0.04, 0.012, { bone: 'lowerL', k: 0.015 });
      }
    });
    S.shell({ group: 'limb', res: 0.005, tris: 1500, floor: 0 }, () => {
      S.bone('thighL', 'hips', HIP); S.bone('calfL', 'thighL', KNEE); S.bone('footL', 'calfL', ANK);
      S.limb([0.17, 0.25, 0.0], KNEE, 0.12, 0.12, { bone: 'thighL' });
      S.limb(KNEE, [0.2, 0.08, 0.03], 0.12, 0.105, { bone: 'calfL', k: 0.03 });
      S.ball([0.205, 0.055, 0.07], [0.11, 0.065, 0.135], { bone: 'footL', k: 0.04, rot: [0, 0.2, 0] });
      for (const k of [-1, 0, 1]) {
        const an = 0.2 + k * 0.42, dx = Math.sin(an), dz = Math.cos(an);
        S.limb([0.205 + dx * 0.09, 0.042, 0.07 + dz * 0.1], [0.205 + dx * 0.135, 0.022, 0.07 + dz * 0.17], 0.036, 0.012, { bone: 'footL', k: 0.015 });
      }
    });
  });
  S.with({ group: 'tail' }, () => S.chain('tail', 'hips', TAIL, [0.14, 0.1, 0.058, 0.012], { kind: 'custom', k: 0.06, inner: 0.01 }));
  T = tongueBones(S, 'torso', [0, mouthAt[1] - 0.08, mouthAt[2] - 0.025], 0.27, 0.085);

  def.glsl = /* glsl */`
    if (vP0.x < .5) { col = mix(uPal2[1], uPal[1], smoothstep(.0,1.,vAux.x)); col = mix(col, uPal2[1]*.7, cLayer(vP0.y)); gRim = 0.; gSpec = .15; }`;
  def.glslFace = /* glsl */`
  if (p.z > .02) {
    ${wrap('m', CZ, CY - 0.085, FR)}
    if (abs(m.x) < .36 && abs(m.y) < .28) ${grin({
      w: 0.265, rise: 0.115, depth: 0.1, open: 0.065, p: 2.3, q: 2.8, rr: 0.6, lift: 0.1, line: 0.0045, tick: 0.028,
      body: `
        float gap = smoothstep(.05, .6, op);
        float tooth = mix(H*.5+.01, min(H*.5, .04*prof+.004), gap);
        float toothB = mix(H*.5+.01, min(H*.5, .022*prof), gap);
        float inner = max(m.y-(top-tooth), (bot+toothB)-m.y);
        mc = mix(uMouth*1.4, uMouth*.6, v);
        mc = mix(mc, uTongue*.85, cFill(cEll(vec2(m.x, m.y-bot-toothB), vec2(MW*.5, max(H*.35,1e-3)))));
        float cell = m.x/MW*3.5+.5;
        float seam = abs(fract(cell+.5)-.5)/3.5*MW;
        vec3 tc_ = mix(vec3(.74,.76,.92), vec3(.97,.97,1.), smoothstep(0., .4, v));
        tc_ = mix(tc_, uLine, cFill(seam-.0022)*.85);
        tc_ = mix(tc_, uLine, cFill(abs(m.y-(top-H*.55))-.0022)*smoothstep(.0,.3,op)*(1.-gap)*.8);
        mc = mix(tc_, mc, cFill(inner)*step(.001,gap));`,
    })}
    ${wrap('e', CZ, CY + 0.075, FR, 'q')}
    e.x -= .135;
    if (length(e) < .22) ${ghostEye({
      a: [-0.09, -0.03], b: [0.085, 0.095], dep: 0.1, skew: 0.75, full: 0.6, sag: 0.006,
      pup: [-0.01, -0.006, 0.009, 0.022], line: 0.004, brow: 0.008, ext: 0.025, expr: 0.055,
      fill: `ec = mix(uIris, uIris2, smoothstep(.45, 1., gy)); ec = mix(ec, uIris3, (1.-smoothstep(.0, .3, gy))*.6);
        ec = mix(ec, uIris3, smoothstep(.012, .0, d)*.45);`,
    })}
  }`;
}

function extra(G) {
  tongueGeo(G, T);
}

function skin(sk, S) {
  const comp = sk.shells();
  sk.blur(10, (i) => !comp[i]);
  sk.blur(3, (i) => comp[i] > 0);
  sk.lineage();
  sk.soften(3, (p, i) => (!comp[i] && p.z > 0.05 && p.y < 0.68 && Math.abs(p.x) < 0.28 ? 1 : 0));
  sk.graft((p, i) => (comp[i] ? 0.85 * (1 - smooth(-0.01, 0.07, S.dist(p, 0))) : 0));
  sk.ao((a, p, i) => Math.max(a, comp[i] ? 0.85 : p.z > 0.1 ? 0.92 : 0.75));
}

// ---------- animation ----------
const crouch = { hy: -0.05, lean: 0.2, sq: 0.12, up: -0.3, fw: 0.3, bend: 0.4, ear: -0.5 };
const wind = { hz: -0.07, hy: -0.03, sq: 0.1, twist: -0.6, hyaw: 0.4, lean: -0.15, upR: 0.8, fwR: -0.6, upL: 0.3, fwL: 0.8, bend: 0.3, angry: 1, mouth: 0.3, ear: -0.4, glare: 0.5 };
const swipe = { hz: 0.1, y: 0.03, sq: -0.08, twist: 0.3, hyaw: -0.2, lean: 0.35, upR: 0.5, fwR: 1.1, upL: 0.4, fwL: -0.7, angry: 1, mouth: 1, ear: -0.3, fzL: 0.06, fyL: 0.02, glare: 0.6 };
const inhale = { y: 0.1, sq: -0.04, lean: -0.25, up: 0.5, fw: 0.9, bend: 0.6, angry: 0.8, mouth: 0.4, ear: 0.3, glow: 0.5, glare: 1, fx: 1, free: 1, toe: 0.5 };
const blow = { y: 0.1, hz: 0.08, sq: 0.04, lean: 0.3, hp: -0.15, up: 0.15, fw: 0.9, angry: 1, mouth: 1.2, ear: -0.6, shake: 0.4, glow: 0.6, glare: 1, fx: 1, free: 1, toe: 0.5 };
const M = moves({ wind, hit: swipe, follow: { ...swipe, y: 0, sq: 0.06, fyL: 0, upR: -0.1, mouth: 0.6 }, inhale, blow, after: { ...blow, y: 0.08, hz: 0.05, shake: 0.2 } });
const hit = { z: -0.08, sq: 0.12, lean: -0.4, hr: 0.25, up: 0.8, fw: 0.3, hurt: 1, mouth: 0.8, ear: -1, fyL: 0.05, fzL: 0.06 };
const joy = { happy: 1, mouth: 1, wag: 1.5 };
const air = { ...joy, y: 0.18, sq: -0.1, lean: -0.2, up: 1.0, toe: 0.4, ear: 0.4 };
const land = { ...joy, sq: 0.15, hy: -0.04, up: 0.4, ear: -0.4, mouth: 0.7 };
const ko = { down: 1, tilt: -0.45, roll: 0.5, spin: 0.3, sq: 0.08, up: 0.1, fw: 0.4, free: 1, blink: 1, mouth: 0.7, lick: 0.9, ear: -0.8 };
const guard = { hy: -0.05, sq: 0.1, lean: 0.25, hp: 0.1, twist: 0.25, hyaw: -0.25, up: -0.1, fw: 1.3, bend: 0.7, angry: 1, blink: 0.35, ear: -0.9 };
const cackle = (k, e, n = 6) => { const b = Math.abs(Math.sin(k * Math.PI * n)), s = Math.sin(k * TAU * 1.5); return { ...scalePose({ lean: -0.3, mouth: 0.8, angry: 0.6, up: 0.3, fw: 0.8, bend: 0.7, wag: 1 }, e), mouth: (0.6 + 0.5 * b) * e, sq: (0.06 - 0.1 * b) * e, hy: 0.015 * b * e, side: s * 0.12 * e, upL: (0.3 + b * 0.3) * e, upR: (0.3 + b * 0.3) * e }; };
const boo = { y: 0.14, sq: -0.08, grow: 0.08, lean: 0.15, up: 0.9, fw: 0.1, wide: 1, mouth: 1.2, glare: 1, fx: 1, free: 1, toe: 0.5, ear: 0.5, lick: 1 };

const clips = {
  ...M.clips,
  intro: clip(1.3, [[0, { ...crouch, grow: -0.5, sq: 0.2, blink: 1 }], [0.15, { ...crouch, grow: -0.1, glare: 1, angry: 1 }, 'out'], [0.36, { ...boo, lick: 0, y: 0.2, shake: 0.4 }, 'back'],
    [0.5, { ...crouch, angry: 1 }, 'in'], [0.62, { lean: -0.25, up: 0.8, fw: 0.2, mouth: 1.1, angry: 1, glare: 1, fx: 0.8, shake: 0.5, ear: 0.4 }, 'back'], [0.82, { lean: -0.2, up: 0.7, fw: 0.3, mouth: 0.9, angry: 1, glare: 0.6, shake: 0.2 }], [1, {}]]),
  charge: gen(1.1, 22, (k) => { const e = smooth(0, 0.25, k); return { ...scalePose({ up: 0.5, fw: 0.6, bend: 0.6, angry: 1, lean: -0.1, free: 1, toe: 0.5, ear: 0.3 }, e), y: 0.12 * e, glow: k, glare: k * 1.2, fx: e, shake: 0.2 + 0.7 * k, mouth: 0.3 + 0.6 * k, grow: 0.05 * k }; }),
  hit: clip(0.6, [[0, { ...hit, z: -0.03, sq: 0.18 }], [0.18, hit, 'snap'], [0.5, { z: -0.03, sq: 0.06, lean: 0.15, hr: -0.15, hurt: 1, mouth: 0.4, ear: -0.6, fw: 0.6 }], [0.75, { angry: 0.8 }], [1, {}]], { scaled: true }),
  faint: clip(1.1, [[0, hit], [0.2, { ...hit, z: -0.05, fyL: 0, hr: 0.4 }, 'out'], [0.42, { hr: -0.4, side: -0.2, blink: 0.6, mouth: 0.5, up: -0.4, ear: -0.8, lick: 0.4 }],
    [0.75, { ...ko, sq: 0.12 }, 'in'], [0.87, { ...ko, y: 0.04, tilt: -0.4 }, 'out'], [1, ko, 'in']], { hold: true }),
  guard: clip(0.9, [[0, {}], [0.08, { wide: 0.8, sq: -0.05 }], [0.22, { ...guard, sq: 0.15, glow: 0.4 }, 'back'], [0.78, guard], [1, {}]]),
  happy: clip(1.4, [[0, {}], [0.1, land, 'out'], [0.28, { ...air, hr: 0.25, twist: 0.3 }, 'out'], [0.44, land, 'in'], [0.6, { ...air, hr: -0.25, twist: -0.3 }, 'out'], [0.76, land, 'in'], [0.86, { ...joy, wink: 1, happy: 0, lick: 1, hr: 0.25, upL: 0.9, upR: 0.2, fwR: 0.8 }, 'back'], [1, {}]]),
  taunt: gen(1.3, 26, (k) => ({ ...cackle(k, envelope(k)), glare: envelope(k) * 0.6 })),
};
const fidgets = [
  gen(2.4, 48, (k) => cackle(k, envelope(k), 10)),
  // a long, sloppy lick
  gen(2.4, 36, (k) => { const e = envelope(k, 0.2, 0.8); return { lick: e, mouth: e, wink: e, hr: 0.25 * e + Math.sin(k * 12) * 0.08 * e, lean: 0.1 * e, upL: 0.7 * e, fwL: 0.1 * e, upR: 0.1 * e, fwR: 0.8 * e, bend: 0.6 * e, wag: e }; }),
  // drift up off the ground
  clip(3.2, [[0, {}], [0.1, crouch], [0.35, { y: 0.2, up: 0.6, free: 1, toe: 0.6, twist: 0.35, mouth: 0.5, fx: 0.5, glare: 0.5 }], [0.65, { y: 0.24, up: 0.7, free: 1, toe: 0.6, twist: -0.35, mouth: 0.6, fx: 0.5, glare: 0.5 }], [0.88, { ...crouch, sq: 0.1 }], [1, {}]]),
  // boo!
  clip(2.0, [[0, {}], [0.25, { ...crouch, grow: -0.15, blink: 0.5, angry: 0.8 }], [0.4, { ...crouch, grow: -0.18, blink: 0.5, angry: 0.8, shake: 0.3 }], [0.52, boo, 'back'], [0.75, { ...boo, y: 0.12, shake: 0.3 }], [1, {}]]),
];

function rig(ctx) {
  const { B, o } = ctx;
  const st = bodyRig(ctx, { cy: C[1], squash: 0.8 });
  const fx = ctx.shiny ? wisps({ r: 0.55, size: 0.08, c0: [1.1, 0.45, 0.08], c1: [1.8, 1.2, 0.5] }) : wisps({ r: 0.55, size: 0.08 });
  B.hips.add(fx.mesh); fx.mesh.position.y = 0.1;
  const sides = SIDES.map(([s, sg]) => ({ s, sg, arm: new Arm(B['upper' + s], B['lower' + s], [TIP[0] * sg, TIP[1], TIP[2]]), leg: new Leg(B['thigh' + s], B['calf' + s], B['foot' + s]), ears: [B['ear0' + s], B['ear1' + s]] }));
  let wag = 0;
  return {
    pose(c) {
      st.step(c);
      const { t, dt, gait } = c, { mv, dn, live } = st, [lx, ly, lz] = st.lag;
      const s = Math.sin(gait), co = Math.cos(gait), rest = B.hips.userData.rest;
      const pitch = clamp(o.lean * 0.6 + o.hp * 0.4, -0.45, 0.5), yaw = clamp(o.twist * 0.7 + o.hyaw * 0.5, -0.9, 0.9) + s * 0.12 * mv, roll = clamp(o.side * 0.7 + o.hr * 0.5, -0.45, 0.45) + co * 0.1 * mv;
      B.hips.position.set(rest.x + o.hx, rest.y + clamp(o.hy, -0.06, 0.03) + Math.abs(co) * 0.02 * mv, rest.z + clamp(o.hz, -0.1, 0.14));
      B.hips.rotation.set(pitch * 0.6, yaw * 0.6, roll * 0.6);
      B.torso.rotation.set(pitch * 0.4, yaw * 0.4, roll * 0.4);
      const airborne = smooth(0.04, 0.14, st.lift), free = Math.max(clamp(ch(o, 'free')), dn, airborne);
      for (const S of sides) {
        const { sg } = S;
        const el = clamp(o['up' + S.s] + (0.15 + 0.1 * co * sg) * mv, -0.6, 1.1) * 0.9, az = clamp(o['fw' + S.s] - s * sg * 0.4 * mv, -1, 1.4) * 0.7;
        S.arm.pose(el, az, clamp(o.bend, -0.5, 1) * 0.6);
        // slide the shoulder around the body so forward reaches stay outside it
        const ar = S.arm.up.userData.rest, sw = az * 0.4 * sg;
        S.arm.up.position.set(ar.x * Math.cos(sw) - ar.z * Math.sin(sw), ar.y + Math.max(0, el) * 0.03, ar.z * Math.cos(sw) + ar.x * Math.sin(sw));
        const fz = o['fz' + S.s] + s * sg * 0.07 * mv + clamp(o.hz, -0.1, 0.14) * 0.5, fy = o['fy' + S.s] + Math.max(0, co * sg) * 0.05 * mv;
        S.leg.solve(o.fx, fy, fz, clamp(ch(o, 'toe'), -0.5, 1) * 0.5 + Math.max(0, fy) * 2 * mv, free);
        const perk = clamp(o.ear, -1.2, 1);
        S.ears.forEach((b, i) => { const w = i ? 0.35 : 0.5; b.rotation.set((Math.min(perk, 0) * 0.4 + Math.max(perk, 0) * 0.1 - lz.x * 0.4 + ly.x * 0.3) * w, 0, (sg * (perk * 0.2 + Math.sin(t * 2 + sg) * 0.015) + lx.x * 0.4) * w); });
      }
      wag += dt * (2.5 + o.wag * 5 + mv * 4);
      for (let i = 0; i < 3; i++) B['tail' + i].rotation.set(ly.x * 0.2 + dn * 0.25 - pitch * 0.3, Math.sin(wag - i * 0.8) * (0.06 + 0.12 * Math.min(o.wag, 1.5)) * live + lx.x * 0.3, 0);
      poseTongue(B, st.lick, t, 0.6 * live);
      fx.set(t, st.fx);
    },
    flash: fx.flash, dispose: fx.dispose,
  };
}

export default ghost({
  id: 'gengar', size: 1.7, height: 0.95, radius: 0.5, center: 0.5, mouthBone: 'torso',
  res: 0.0055, tris: 9000, blend: 0.05, skinSoft: 0.04,
  base: { c: 0x8470bc, c2: 0x68569e, lo: 0.1, hi: 0.75 },
  colors: { tongue: { c: 0xf27a90, c2: 0xc84a6a }, groove: 0xb03a5a },
  shiny: { base: { c: 0x62656f, c2: 0x40424c } },
  pal: { eye: [0xf2403a, 0xff8a6a, 0xb01c2c], mouth: 0x5a1030, tongue: 0xf27a90, aura: 0xa070ff },
  palShiny: { eye: [0xffa020, 0xffe080, 0xc85a10], mouth: 0x4a1420, aura: 0x8a8ca8, line: 0x16161c, ink: 0xe8e8f0, outline: 0x18181e },
  line: 0x24143c, outline: 0x2a1a48, ao: 0xa890c8, glow: 0xa070ff, rim: 0.22,
  shade: { shade: 0xe8e0ff, rim: 0.35, soft: 0.2, ramp: -0.08 },
  build, skin, extra, rig,
  anim: {
    cadence: 10,
    battle: battle({ hy: -0.02, lean: 0.12, up: 0.3, fw: 0.5, bend: 0.4, angry: 0.4, fzL: 0.04, fzR: -0.04, wag: 0.3 }),
    windup: windup({ ...wind, glare: 0.3 }),
    strike: strike({ ...swipe, y: 0, glare: 0.3 }),
    clips, fast: M.fast, fidgets,
  },
});
