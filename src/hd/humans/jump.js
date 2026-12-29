// Jump layer for the human animator. The game drives it through h.jump:
//   h.jump = { phase: 'wind' | 'air' | 'land', k, run, lead }
// k runs 0..1 through the phase, run is 0 for a standing hop and 1 for a running leap,
// lead (+1 left, -1 right) picks the knee that drives forward in a running leap.
// The layer only poses the body; the game moves h.obj along the arc.

const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// Keyframes over the flight. Each row: k, hip drop, chest pitch, head pitch, twist,
// then per limb [foot out, foot up, foot fwd, foot pitch, arm swing, arm out, elbow].
// Limb A is the leading leg (its arm trails); limb B is the trailing leg.
const STAND = [
  // push-off: legs long, toes pointed, arms thrown up
  [0.0, 0.02, 0.02, -0.08, 0, 0.01, 0.0, -0.02, 0.9, 1.5, 0.6, 0.5, 0.01, 0.0, -0.04, 0.9, 1.5, 0.6, 0.5],
  [0.14, 0.03, -0.06, -0.1, 0, 0.02, 0.03, 0.0, 0.9, 2.2, 0.85, 0.35, 0.02, 0.02, -0.06, 0.9, 2.2, 0.85, 0.35],
  // apex: knees tucked, arms open
  [0.45, -0.02, 0.16, -0.12, 0, 0.05, 0.36, 0.12, 0.35, 1.2, 1.15, 0.6, 0.05, 0.3, 0.03, 0.45, 1.2, 1.15, 0.6],
  [0.65, -0.01, 0.12, -0.04, 0, 0.05, 0.26, 0.1, 0.3, 0.8, 1.2, 0.5, 0.05, 0.22, 0.04, 0.4, 0.8, 1.2, 0.5],
  // reach for the ground
  [1.0, 0.0, 0.1, 0.02, 0, 0.04, 0.02, 0.05, 0.25, 0.7, 0.85, 0.5, 0.04, 0.0, -0.02, 0.3, 0.7, 0.85, 0.5],
];
const RUN = [
  // drive off the trailing leg with the lead knee coming through
  [0.0, 0.0, 0.22, -0.16, 0.2, 0.0, 0.26, 0.24, 0.3, -0.7, 0.25, 1.1, 0.0, 0.02, -0.36, 1.0, 1.3, 0.25, 1.2],
  [0.2, 0.02, 0.16, -0.16, 0.3, 0.0, 0.36, 0.3, 0.25, -1.0, 0.3, 0.9, 0.0, 0.12, -0.44, 1.1, 1.7, 0.3, 1.1],
  // long split stride at the apex
  [0.5, 0.0, 0.16, -0.14, 0.32, 0.01, 0.4, 0.36, 0.15, -1.1, 0.45, 0.6, 0.01, 0.26, -0.5, 1.3, 1.8, 0.4, 0.8],
  [0.75, 0.0, 0.2, -0.12, 0.22, 0.0, 0.18, 0.36, 0.0, -0.6, 0.5, 1.0, 0.0, 0.32, -0.3, 1.3, 1.1, 0.4, 1.2],
  // lead foot plants, trailing knee recovers
  [1.0, -0.03, 0.24, -0.16, 0.12, 0.0, 0.0, 0.24, -0.05, -0.5, 0.3, 1.3, 0.0, 0.24, -0.18, 1.1, 0.8, 0.25, 1.4],
];
const N = STAND[0].length - 1;
const A = new Array(N).fill(0), Bv = new Array(N).fill(0);

function sample(keys, k, out) {
  let i = 0; while (i < keys.length - 2 && k > keys[i + 1][0]) i++;
  const a = keys[i], b = keys[i + 1], t = ss(a[0], b[0], k);
  for (let j = 0; j < N; j++) out[j] = lerp(a[j + 1], b[j + 1], t);
  return out;
}

export function makeJumpLayer({ fkArm, mixArm, tmp, LX }) {
  const S = { w: 0, crouch: 0, land: 0, run: 0, lead: 1, k: 0, row: new Array(N).fill(0), vel: 0, was: '' };

  return {
    S,
    /** Advance blend weights. Returns the gait phase to resume on touchdown, or -1. */
    step(j, dt, ph) {
      const phase = j?.phase || '';
      let resume = -1;
      if (phase && phase !== S.was) {
        if (phase === 'wind' || (phase === 'air' && S.was !== 'wind')) { S.run = clamp(j.run || 0); S.lead = j.lead || (ph < 0.5 ? -1 : 1); S.k = 0; }
        if (phase === 'land') { resume = S.lead > 0 ? 0.02 : 0.52; S.vel = 1; }
      }
      S.was = phase;
      const k = clamp(j?.k || 0);
      if (phase === 'air') S.k = k;
      const wind = phase === 'wind' ? ss(0, 1, k) : 0;
      // weights ease so an interrupted jump never pops
      const rate = (cur, to, up, down) => (to > cur ? Math.min(to, cur + dt * up) : Math.max(to, cur - dt * down));
      S.w = rate(S.w, phase === 'air' ? 1 : 0, 14, 9);
      S.crouch = phase === 'wind' ? Math.max(wind, S.crouch * 0.5) : rate(S.crouch, 0, 10, 14);
      S.land = phase === 'land' ? ss(0, 0.22, k) * (1 - ss(0.3, 1, k)) : rate(S.land, 0, 10, 8);
      if (S.w > 0) {
        sample(STAND, S.k, A); sample(RUN, S.k, Bv);
        for (let i = 0; i < N; i++) S.row[i] = lerp(A[i], Bv[i], S.run);
      }
      S.vel = Math.max(0, S.vel - dt * 5);
      return S.run > 0.5 ? resume : -1;
    },
    get active() { return S.w > 0.001 || S.crouch > 0.001 || S.land > 0.001; },
    /** Hair and pack lag: negative rising, positive falling. */
    get lag() { return S.w * lerp(-0.35, 0.4, ss(0.3, 0.8, S.k)) + S.vel * 0.4; },

    apply(P, sides) {
      const { w, crouch, land, run, lead, row } = S, stand = 1 - run;
      if (crouch > 0.001) {
        const c = crouch * lerp(1, 0.55, run);
        P.hy -= 0.15 * c; P.hz -= 0.04 * c; P.hipPitch += 0.16 * c; P.chPitch += 0.24 * c; P.hdPitch -= 0.25 * c;
        for (const Sd of sides) { fkArm(tmp, -0.95, 0.22, 0.35, 0, 0.6); mixArm(Sd.A, tmp, c); }
      }
      if (w > 0.001) {
        P.hx *= 1 - w; P.hipRoll *= 1 - w; P.chRoll *= 1 - w;
        P.hy = lerp(P.hy, row[0], w);
        P.hipPitch = lerp(P.hipPitch, row[1] * 0.4, w); P.chPitch = lerp(P.chPitch, row[1] * 0.7, w); P.hdPitch = lerp(P.hdPitch, row[2], w);
        P.hipYaw = lerp(P.hipYaw, -row[3] * 0.6 * lead, w); P.chYaw = lerp(P.chYaw, row[3] * 1.3 * lead, w); P.hdYaw = lerp(P.hdYaw, -row[3] * 0.6 * lead, w);
        for (const Sd of sides) {
          const o = Sd.s === lead ? 4 : 11;
          Sd.foot3.x = lerp(Sd.foot3.x, Sd.s * (LX + row[o]), w);
          Sd.foot3.y = lerp(Sd.foot3.y, row[o + 1], w);
          Sd.foot3.z = lerp(Sd.foot3.z, row[o + 2], w);
          Sd.pitch = lerp(Sd.pitch, row[o + 3], w); Sd.yaw *= 1 - w * 0.7;
          fkArm(tmp, row[o + 4], row[o + 5], row[o + 6], lerp(0.05, 0.3, run), lerp(0.4, 0.85, run));
          tmp.clav = 0.18 * ss(1, 2.4, row[o + 4]);
          mixArm(Sd.A, tmp, w);
        }
        P.mouth = Math.max(P.mouth, 0.35 * w * (1 - ss(0.5, 0.9, S.k))); P.brow -= 0.1 * w;
      }
      if (land > 0.001) {
        const l = land * lerp(1, 0.6, run);
        P.hy -= 0.16 * l; P.hz -= 0.03 * l; P.hipPitch += 0.14 * l; P.chPitch += 0.26 * l; P.hdPitch -= 0.22 * l;
        for (const Sd of sides) { fkArm(tmp, 0.55, 0.55, 0.7, 0.1, 0.5); mixArm(Sd.A, tmp, l * lerp(0.85, 0.3, run)); Sd.foot3.x += Sd.s * 0.03 * l * stand; }
      }
    },
  };
}
