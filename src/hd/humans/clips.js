// Gesture clips and idle stances layered over the base animator.
// Each clip edits the pose accumulator P. Arm targets are wrist offsets from the shoulder in a
// mirrored frame: x outward, y up, z forward.

const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const ss = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const pulse = (a, b, c, d, v) => ss(a, b, v) * ss(d, c, v);
const sin = Math.sin;

// Syllable-like mouth motion.
export const chatter = (t) => clamp(0.45 + 0.4 * sin(t * 15) + 0.3 * sin(t * 9.3 + 1.3) - 0.5 * ss(0.6, 0.95, sin(t * 2.1 + 0.5)));

const IN = [-1, 0, 0], UP = [-0.3, 1, 0.2], FWD = [0, 0, 1], BACK = [0, 0, -1], DOWN = [0, -1, 0];

// dur: seconds. loop: seamless when repeated with opts.loop. hold: a pose that fades out while walking.
export const CLIPS = {
  talk: { dur: 2.4, loop: 1, fn(P, k, t, w) {
    const g1 = sin(t * 3.1), g2 = sin(t * 4.3 + 1), beat = Math.max(0, sin(t * 6.2));
    P.ik(P.R, 0.1 + 0.06 * g1, -0.16 + 0.06 * g2, 0.26 + 0.03 * beat, [0.6, -1, -0.3], UP, 0.2, w);
    P.ik(P.L, 0.02 + 0.04 * g2, -0.27 + 0.04 * g1, 0.2, [0.6, -1, -0.3], UP, 0.25, w * (0.55 + 0.35 * sin(t * 1.7)));
    P.hdPitch += 0.05 * sin(t * 5) * w; P.hdRoll += 0.06 * sin(t * 1.9) * w; P.hdYaw += 0.06 * g1 * w;
    P.chYaw += 0.08 * sin(t * 1.3) * w; P.chPitch += 0.03 * w;
    P.mouth = Math.max(P.mouth, chatter(t) * 0.8 * w); P.brow -= 0.08 * beat * w; P.focus = w;
  } },
  nod: { dur: 0.9, fn(P, k, t, w) {
    const n = Math.max(0, sin(k * Math.PI * 4 - 0.3));
    P.hdPitch += 0.32 * n * w; P.chPitch += 0.05 * n * w; P.smile += 0.003 * w; P.focus = w;
    P.shut = 0.5 * n * w;
  } },
  shake: { dur: 1.0, fn(P, k, t, w) {
    P.hdYaw += 0.4 * sin(k * Math.PI * 5) * w; P.chYaw -= 0.05 * sin(k * Math.PI * 5) * w;
    P.hdPitch += 0.06 * w; P.smile -= 0.006 * w; P.brow -= 0.1 * w; P.focus = w;
  } },
  surprise: { dur: 1.2, fn(P, k, t, w) {
    const pre = pulse(0, 0.06, 0.08, 0.14, k), hop = Math.max(0, sin(clamp((k - 0.1) / 0.25) * Math.PI)), land = pulse(0.33, 0.4, 0.42, 0.6, k);
    const e = ss(0.08, 0.18, k) * ss(1, 0.8, k);
    for (const S of P.sides) {
      P.ik(S, 0.14, 0.0, 0.2, [0.8, -1, -0.2], FWD, 0.05, e, 0.2);
      S.foot3.y += hop * 0.1; S.pitch += hop * 0.5;
    }
    P.hy += -0.05 * pre + 0.11 * hop - 0.04 * land; P.hz -= 0.04 * e;
    P.chPitch += 0.1 * pre - 0.16 * e; P.hdPitch -= 0.08 * e;
    P.wide = e; P.mouth = Math.max(P.mouth, 0.8 * e); P.brow -= 0.2 * e; P.focus = e;
  } },
  defeat: { dur: 2.4, hold: 1, fn(P, k, t, w) {
    const shock = pulse(0, 0.06, 0.14, 0.26, k), drop = ss(0.18, 0.42, k) * w, over = pulse(0.36, 0.44, 0.46, 0.6, k) * w;
    const sigh = sin(t * 2.2) * 0.015;
    P.chPitch += -0.12 * shock + (0.32 + sigh) * drop + 0.08 * over;
    P.hipPitch += 0.12 * drop;
    P.hdPitch += -0.15 * shock + 0.22 * drop; P.hdYaw += 0.12 * sin(t * 1.6) * drop;
    if (P.skirt) {
      // skirts stay standing and hang forward with hands on the knees
      P.hy -= (0.07 + 0.02 * over) * drop; P.chPitch += 0.15 * drop;
      for (const S of P.sides) P.ik(S, -0.04, -0.4, 0.04, [0.6, 0, -1], BACK, 0.4, drop, -0.1);
    } else {
      // one knee down
      P.hy -= (0.3 + 0.03 * over) * drop; P.hz -= 0.04 * drop;
      P.L.foot3.z += 0.2 * drop; P.R.foot3.z -= 0.3 * drop; P.R.pitch += 1.0 * drop;
      P.ik(P.L, -0.04, -0.36, 0.16, [0.8, 0, -0.5], DOWN, 0.4, drop);
      P.ik(P.R, 0.08, -0.4, 0.08, [0.5, 0, -1], IN, 0.7, drop, -0.1);
    }
    P.wide = shock; P.mouth = Math.max(P.mouth, 0.7 * shock);
    P.shut = 0.7 * drop; P.brow -= 0.3 * drop; P.smile -= 0.01 * drop; P.gloom = 0.8 * drop; P.focus = Math.max(shock, drop);
  } },
  sad: { dur: 2.0, hold: 1, fn(P, k, t, w) {
    P.chPitch += 0.2 * w; P.hdPitch += 0.4 * w; P.hy -= 0.02 * w;
    for (const S of P.sides) P.ik(S, -0.06, -0.4, 0.12, [0.5, 0, -1], IN, 0.3, w, -0.1);
    P.shut = 0.35 * w; P.brow -= 0.3 * w; P.smile -= 0.009 * w; P.gloom = 0.5 * w; P.focus = w;
  } },
  bow: { dur: 1.6, fn(P, k, t, w) {
    const d = pulse(0.1, 0.35, 0.65, 0.9, k);
    P.hipPitch += 0.25 * d; P.chPitch += 0.3 * d; P.hdPitch += 0.15 * d; P.hz -= 0.06 * d;
    for (const S of P.sides) P.ik(S, -0.08, -0.38, 0.16, [0.6, 0, -1], IN, 0.3, w);
    P.happy = d; P.focus = w;
  } },
  think: { dur: 2.4, loop: 1, fn(P, k, t, w) {
    P.ik(P.R, -0.12, 0.02, 0.18, [0.2, -1, 0.3], BACK, 0.8, w);
    P.ik(P.L, -0.2, -0.22, 0.17, [0.6, -1, 0], UP, 0.5, w);
    P.hdRoll += 0.14 * w; P.hdPitch -= 0.1 * w; P.hdYaw += 0.15 * w; P.lookY = 0.8 * w; P.lookX = 0.6 * w;
    P.brow += 0.1 * w; P.smile -= 0.004 * w; P.focus = w;
  } },
  shrug: { dur: 1.4, fn(P, k, t, w) {
    for (const S of P.sides) P.ik(S, 0.2, -0.16, 0.16, [0.3, -1, -0.4], UP, 0.1, w, 0.3);
    P.hdRoll += 0.15 * w; P.hdPitch += 0.05 * w; P.brow -= 0.2 * w; P.smile -= 0.006 * w; P.shut = 0.3 * w;
  } },
  laugh: { dur: 1.8, loop: 1, fn(P, k, t, w) {
    const b = sin(t * 22);
    P.chPitch += (-0.14 + 0.03 * b) * w; P.hdPitch += (-0.22 + 0.04 * b) * w; P.hy += 0.008 * b * w;
    P.ik(P.R, -0.1, -0.26, 0.15, [1, -0.5, -0.3], BACK, 0.3, w, 0.08 * b);
    P.ik(P.L, -0.1, -0.25, 0.16, [1, -0.5, -0.3], BACK, 0.3, w, 0.08 * b);
    P.happy = w; P.mouth = Math.max(P.mouth, (0.8 + 0.2 * b) * w);
  } },
  clap: { dur: 1.6, loop: 1, fn(P, k, t, w) {
    const c = Math.abs(sin(t * 9));
    for (const S of P.sides) P.ik(S, -0.125 + 0.07 * c, -0.14, 0.26, [0.8, -1, -0.2], IN, 0.05, w);
    P.happy = w; P.mouth = Math.max(P.mouth, 0.5 * w); P.hdPitch += 0.04 * c * w; P.focus = w;
  } },
  angry: { dur: 1.6, fn(P, k, t, w) {
    const s = sin(t * 14), st = Math.max(0, s);
    for (const S of P.sides) P.ik(S, 0.1, -0.28 + 0.05 * s * S.s, 0.14, [0.6, -0.3, -1], IN, 1, w, 0.15);
    P.R.foot3.y += 0.06 * st * w; P.chPitch += 0.14 * w; P.hdPitch -= 0.08 * w; P.chRoll += 0.04 * s * w;
    P.brow += 0.35 * w; P.mouth = Math.max(P.mouth, 0.7 * w); P.smile -= 0.008 * w; P.focus = w;
  } },
  flinch: { dur: 0.9, fn(P, k, t, w) {
    const e = ss(0, 0.12, k) * ss(1, 0.5, k);
    P.chPitch -= 0.18 * e; P.chYaw += 0.35 * e; P.hdYaw -= 0.5 * e; P.hdPitch += 0.15 * e; P.hy -= 0.05 * e; P.hz -= 0.06 * e;
    P.ik(P.R, -0.16, 0.06, 0.2, [1, -0.2, 0.2], FWD, 0.8, e, 0.15);
    P.ik(P.L, 0.0, -0.12, 0.22, [0.6, -1, 0], FWD, 0.8, e, 0.15);
    P.squeeze = e; P.mouth = Math.max(P.mouth, 0.5 * e); P.smile -= 0.008 * e; P.brow -= 0.2 * e;
  } },
  command: { dur: 1.3, fn(P, k, t, w) {
    // wind up, then sweep the arm forward
    const wind = pulse(0, 0.15, 0.2, 0.32, k), go = ss(0.22, 0.34, k) * ss(1, 0.8, k);
    P.ik(P.R, -0.15, -0.05, 0.15, [0.8, -1, 0], BACK, 1, wind);
    P.chYaw -= 0.35 * wind; P.hy -= 0.03 * wind;
    P.set(P.R, [0.25, 0.15, 1], [0.1, 0.25, 1], [-0.4, -1, 0], 1, go, 1);
    P.ik(P.L, 0.1, -0.3, -0.15, [0.5, 0, -1], IN, 1, go);
    P.chYaw += 0.45 * go; P.hipYaw += 0.15 * go; P.hdYaw -= 0.55 * go; P.chPitch += 0.12 * go; P.hy -= 0.04 * go;
    P.L.foot3.z += 0.16 * go; P.R.foot3.z -= 0.12 * go;
    P.brow += 0.3 * w; P.mouth = Math.max(P.mouth, pulse(0.25, 0.32, 0.65, 0.8, k)); P.focus = w;
  } },
  fistpump: { dur: 1.3, fn(P, k, t, w) {
    const p = Math.abs(sin(clamp((k - 0.15) / 0.6) * Math.PI * 2));
    P.ik(P.R, 0.08, -0.08 + 0.2 * (1 - p), 0.2, [0.5, -1, -0.5], IN, 1, w, 0.1);
    P.hy -= 0.04 * p * w; P.chPitch += 0.1 * p * w; P.chYaw += 0.15 * w; P.hdPitch += 0.08 * p * w;
    P.mouth = Math.max(P.mouth, 0.8 * w); P.brow += 0.15 * w; P.smile += 0.004 * w;
  } },
  taunt: { dur: 1.8, fn(P, k, t, w) {
    const beck = sin(t * 10);
    P.ik(P.R, 0.08, -0.06 + 0.02 * beck, 0.36, [0.6, -1, -0.2], UP, 0.5 + 0.5 * beck, w);
    P.ik(P.L, 0.03, -0.25, -0.01, [1, 0.2, -0.5], [-1, -0.3, 0.2], 0.7, w);
    P.chPitch -= 0.1 * w; P.hdPitch -= 0.15 * w; P.chYaw += 0.2 * w; P.hdYaw -= 0.2 * w; P.hdRoll += 0.08 * w;
    P.shut = 0.25 * w; P.smile += 0.004 * w; P.mouth = Math.max(P.mouth, 0.4 * chatter(t) * w); P.focus = w;
  } },
  ready: { dur: 2.0, loop: 1, fn(P, k, t, w) {
    const b = sin(t * 5);
    P.hy -= (0.06 + 0.012 * b) * w; P.chPitch += 0.14 * w; P.hdPitch -= 0.12 * w; P.chYaw += 0.25 * w; P.hdYaw -= 0.25 * w;
    P.L.foot3.x += 0.06 * w; P.R.foot3.x -= 0.06 * w; P.L.foot3.z += 0.1 * w; P.R.foot3.z -= 0.1 * w;
    P.ik(P.L, 0.0, -0.12 + 0.01 * b, 0.28, [0.6, -1, -0.2], IN, 1, w);
    P.ik(P.R, 0.04, -0.18 + 0.01 * b, 0.18, [0.6, -1, -0.4], IN, 1, w);
    P.brow += 0.25 * w; P.focus = w;
  } },
  salute: { dur: 1.5, fn(P, k, t, w) {
    P.ik(P.R, 0.06, 0.2, 0.14, [1, 0.1, 0], [-0.2, -0.6, 0.8], 0, w, 0.1);
    P.ik(P.L, 0.06, -0.41, 0.0, [0.3, 0, -1], IN, 0.1, w);
    P.chPitch -= 0.06 * w; P.hdPitch -= 0.05 * w; P.brow += 0.15 * w; P.focus = w;
  } },
  give: { dur: 1.6, hold: 1, fn(P, k, t, w) {
    for (const S of P.sides) P.ik(S, -0.07, -0.16, 0.34, [0.6, -1, -0.2], UP, 0.3, w);
    P.chPitch += 0.1 * w; P.hdPitch += 0.05 * w; P.smile += 0.003 * w; P.focus = w;
  } },
  stretch: { dur: 2.6, fn(P, k, t, w) {
    for (const S of P.sides) P.set(S, [0.25, 1, 0.05], [-0.2, 1, 0.05], UP, 0.6, w);
    P.chPitch -= 0.12 * w; P.hdPitch -= 0.15 * w; P.chRoll += 0.1 * sin(k * Math.PI * 2) * w;
    P.shut = w; P.mouth = Math.max(P.mouth, 0.6 * pulse(0.3, 0.45, 0.6, 0.75, k));
  } },
  look: { dur: 3.0, fn(P, k, t, w) {
    const y = sin(k * Math.PI * 2);
    P.ik(P.R, 0.02, 0.3, 0.24, [1, 0.2, 0.2], DOWN, 0.1, w, 0.1);
    P.hdYaw += 0.6 * y * w; P.chYaw += 0.3 * y * w; P.shut = 0.2 * w; P.focus = w;
  } },
};
export const ALIASES = { speak: 'talk', yes: 'nod', no: 'shake', shocked: 'surprise', alert: 'surprise', lose: 'defeat', hit: 'flinch', attack: 'command', victory: 'cheer', happy: 'laugh', idle: 'stop' };

// Idle stances. w fades out as the character starts moving.
export const STANCES = {
  hip(P, w, t) {
    P.ik(P.L, 0.045, -0.25, 0.0, [1, 0.2, -0.5], [-1, -0.3, 0.2], 0.7, w);
    P.hx -= 0.015 * w; P.hipRoll -= 0.04 * w; P.chRoll += 0.08 * w; P.hdRoll -= 0.06 * w; P.hipYaw += 0.1 * w;
    P.L.foot3.x += 0.03 * w;
  },
  proud(P, w) {
    for (const S of P.sides) { P.ik(S, 0.05, -0.25, -0.01, [1, 0.2, -0.5], [-1, -0.3, 0.2], 0.8, w); S.foot3.x += S.s * 0.04 * w; }
    P.chPitch -= 0.06 * w; P.hdPitch -= 0.03 * w;
  },
  behind(P, w) {
    for (const S of P.sides) P.ik(S, -0.1, -0.32, -0.16, [1, 0, -0.2], BACK, 0.5, w);
    P.chPitch -= 0.03 * w;
  },
  eager(P, w, t) {
    const b = Math.max(0, sin(t * 4.2));
    P.hy -= 0.012 * b * w; P.chPitch += 0.05 * w; P.hdPitch -= 0.05 * w;
    for (const S of P.sides) P.ik(S, 0.08, -0.3 + 0.015 * b, 0.14, [0.5, -0.5, -1], IN, 0.9, w * 0.8);
  },
  shy(P, w) {
    P.chPitch += 0.1 * w; P.hdPitch -= 0.04 * w;
    for (const S of P.sides) P.ik(S, -0.09, -0.24, 0.18, [0.6, -1, -0.3], IN, 0.5, w, 0.05);
  },
};

// How the left arm carries each prop: wrist target, palm, and the prop's up direction [out, up, fwd].
const HOLD = { at: [0.1, -0.26, 0.2], palm: IN, up: [0.12, 1, 0.12] };
const CARRY = { at: [0.14, -0.36, 0.06], palm: IN, up: [0, 1, 0] };
const READ = { at: [0.1, -0.25, 0.2], palm: [-0.8, 0.5, 0.2], up: [-0.1, 0.9, -0.4], face: 1 };
const SHOW = { at: [0.06, -0.2, 0.26], palm: [-0.5, 0.8, 0], up: [0, 1, 0] };
export const GRIPS = { net: { ...HOLD, up: [0.14, 1, 0.2] }, rod: { ...HOLD, up: [0.16, 1, 0.15] }, cane: { at: [0.1, -0.36, 0.14], palm: IN, up: [0, 1, -0.05] }, staff: { ...HOLD, up: [0.04, 1, 0.03] }, pole: { at: [0.12, -0.34, 0.16], palm: IN, up: [0, 1, 0.05] },
  clip: READ, book: READ, fossil: SHOW, nugget: SHOW, can: CARRY, bucket: CARRY, hammer: HOLD, baton: HOLD };
