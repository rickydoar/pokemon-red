// One-shot and idle performances. Each writes absolute or additive values into a pose.
const S = Math.sin, PI = Math.PI;
export const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const bump = (a, b, x) => (x <= a || x >= b ? 0 : S(((x - a) / (b - a)) * PI));
const env = (k, i = 0.12, o = 0.2) => sm(0, i, k) * (1 - sm(1 - o, 1, k));

// Keyframe track: [[t, v], ...] with smooth easing; a third element 'o' eases out, 'i' eases in, 'l' linear.
export function tr(k, ks) {
  if (k <= ks[0][0]) return ks[0][1];
  for (let i = 1; i < ks.length; i++) {
    const [t1, v1, e] = ks[i];
    if (k <= t1) {
      const [t0, v0] = ks[i - 1]; let u = (k - t0) / (t1 - t0);
      u = e === 'o' ? 1 - (1 - u) * (1 - u) * (1 - u) : e === 'i' ? u * u * u : e === 'l' ? u : u * u * (3 - 2 * u);
      return v0 + (v1 - v0) * u;
    }
  }
  return ks[ks.length - 1][1];
}

// A wing beat. ph in cycles. Downstroke is the faster half.
export function flap(P, ph, amp = 1, base = 0.25) {
  const a = ph * 2 * PI, w = a + 0.35 * S(a);
  P.lift = base + S(w) * 0.7 * amp;
  P.drag = -Math.cos(w) * 0.45 * amp;
  P.twist = -Math.cos(w) * 0.3 * amp + 0.25;
  P.sweep = 0.05 + Math.cos(w) * 0.12 * amp;
  return S(w);
}

function hover(P, t, h, rate = 5, amp = 1) {
  P.open = 1; const f = flap(P, t * rate, amp);
  P.y = h - f * 0.018; P.air = 1; P.fy = 0.03; P.fz = -0.03; P.fpitch = 0.7; P.curl = 0.7; P.tfan = 0.8; P.tpitch = 0.1;
  return f;
}

export const ACTIONS = {
  intro: { dur: 1.5, fn(P, k, t) {
    // crouch, spring up with a big flap, cry, land
    const up = tr(k, [[0.12, 0], [0.3, 1, 'o'], [0.62, 1], [0.8, 0, 'i']]);
    const crouch = bump(0, 0.2, k), land = bump(0.76, 0.98, k);
    P.y = -0.05 * crouch - 0.04 * land; P.squash = 0.1 * crouch + 0.1 * land; P.pitch = 0.25 * crouch + 0.15 * land;
    P.open = tr(k, [[0.08, 0], [0.25, 1], [0.7, 1], [0.92, P.open]]);
    if (up > 0) { const y0 = P.y; hover(P, t, 0.2 * up, 5.5); P.open = tr(k, [[0.08, 0], [0.25, 1], [0.7, 1], [0.92, 0.3]]); P.y = y0 + P.y * up; P.air = sm(0, 0.3, up); }
    const cry = env(sm(0.25, 0.75, k), 0.2, 0.3);
    P.pitch -= 0.2 * cry; P.hpitch = -0.3 * cry; P.jaw = cry * (0.85 + 0.15 * S(t * 40)); P.crest = cry; P.crestS = cry; P.tfan = Math.max(P.tfan, cry);
    P.anger = 0.5 * cry; P.fluff = 0.6 * cry;
  } },

  attack: { dur: 0.85, skip: 0.18, fn(P, k, t, o) {
    // rise, then dive beak-first
    const rise = tr(k, [[0, 0], [0.32, 1, 'o'], [0.5, 0, 'i']]);
    const dive = tr(k, [[0.3, 0], [0.5, 1, 'i'], [0.6, 1], [0.95, 0]]);
    const air = tr(k, [[0, 0], [0.12, 1], [0.8, 1], [1, 0]]);
    P.open = tr(k, [[0, P.open], [0.15, 1], [0.8, 1], [1, P.open]]);
    flap(P, t * 7, 1 - dive);
    P.lift = P.lift * (1 - dive) + 0.05 * dive; P.sweep = P.sweep * (1 - dive) - 0.55 * dive; P.twist = P.twist * (1 - dive) - 0.3 * dive; P.open -= 0.25 * dive;
    P.y = 0.32 * rise + 0.14 * dive + 0.05 * bump(0.6, 0.95, k);
    P.z = (-0.12 * rise + 0.42 * dive) * (o.windup === false ? 0.5 : 1);
    P.air = air; P.fy = 0.04; P.fz = -0.1 * dive - 0.02; P.fpitch = 0.9; P.curl = 0.8;
    P.pitch = -0.3 * rise + 0.8 * dive; P.hpitch = -0.1 * rise - 0.45 * dive; P.hz = 0.05 * dive;
    P.jaw = 0.7 * bump(0.3, 0.52, k); P.anger = 1; P.crest = -0.6 * dive + 0.5 * rise; P.tfan = 0.6 * rise; P.tpitch = 0.2 * rise;
    P.squash = -0.08 * bump(0.35, 0.55, k) + 0.08 * bump(0.5, 0.65, k);
  } },

  shoot: { dur: 1.0, skip: 0.26, fn(P, k, t) {
    // rear back with wings high, then two hard forward beats that throw a gust
    const air = tr(k, [[0, 0], [0.2, 1, 'o'], [0.75, 1], [1, 0]]);
    P.open = tr(k, [[0, P.open], [0.18, 1], [0.82, 1], [1, P.open]]);
    const beat = tr(k, [[0.05, 0], [0.28, -1], [0.4, 1, 'o'], [0.52, -0.8], [0.64, 1, 'o'], [0.9, 0]]);
    const vel = tr(k, [[0.05, 0], [0.2, -0.6], [0.28, 0], [0.33, 1], [0.42, 0], [0.47, -0.6], [0.52, 0], [0.57, 1], [0.66, 0]]);
    P.lift = 0.35 - beat * 0.5; P.sweep = 0.05 + beat * 0.8; P.twist = 0.9 + beat * 0.3; P.drag = vel * 0.6;
    P.y = 0.16 * air + 0.03 * beat; P.z = 0.06 * beat; P.air = sm(0, 0.4, air); P.fy = 0.02; P.fz = 0.03; P.fpitch = 0.5; P.curl = 0.5;
    P.pitch = -0.15 * air + 0.3 * beat; P.hpitch = -0.15 * beat; P.jaw = 0.8 * sm(0, 0.6, beat); P.anger = 1;
    P.tfan = air; P.tpitch = -0.2 * beat; P.crest = 0.6 * air - 0.5 * beat; P.fluff = 0.4 * air;
  } },

  charge: { dur: 1.2, fn(P, k, t) {
    const g = tr(k, [[0, 0], [0.7, 1], [0.8, 1], [1, 0]]), burst = bump(0.72, 1, k), sh = S(t * 70) * g;
    P.y = -0.05 * g + 0.06 * burst; P.squash = 0.1 * g - 0.08 * burst; P.x = sh * 0.006;
    P.pitch = 0.3 * g - 0.4 * burst; P.hpitch = 0.1 * g - 0.4 * burst;
    P.open = Math.max(P.open * 0.5, 0.6 * g + 0.4 * burst); P.lift = 0.1 + sh * 0.08 + burst * 0.8; P.sweep = -0.4 * g; P.twist = -0.6;
    P.fluff = 1.2 * g; P.ruffle = g; P.crest = g + burst; P.crestS = g; P.tfan = g; P.tpitch = 0.4 * g;
    P.anger = 1; P.blink = 0.35 * g * (1 - burst); P.jaw = burst; P.glow = 0.12 * g * (0.7 + 0.3 * S(t * 25)) + 0.2 * burst;
  } },

  hit: { dur: 0.55, in: 0.04, fn(P, k, t, o) {
    const pw = 0.45 + 0.55 * (o.power ?? 0.6), r = tr(k, [[0, 0], [0.12, 1, 'o'], [0.35, 0.8], [1, 0]]) * pw;
    P.z -= 0.14 * r; P.y += 0.05 * bump(0, 0.5, k) * pw; P.pitch = P.pitch * (1 - r) - 0.4 * r; P.roll = 0.2 * r * S(k * 9);
    P.hpitch = -0.25 * r; P.hroll = 0.35 * r; P.squash = 0.12 * bump(0, 0.3, k) * pw;
    P.open = Math.max(P.open, 0.75 * r); P.lift = 0.7 * r; P.sweep = 0.3 * r; P.asym = 0.3 * r;
    P.pain = sm(0, 0.06, k) * (1 - sm(0.6, 0.8, k)); P.jaw = 0.8 * r; P.fluff = 1.3 * r; P.ruffle = r; P.crest = r; P.tfan = r; P.tpitch = 0.4 * r;
    P.air = Math.max(P.air, 0.6 * r); P.fz = 0.06 * r;
  } },

  faint: { dur: 1.3, hold: true, in: 0.06, fn(P, k, t) {
    const stag = tr(k, [[0, 0], [0.15, 1, 'o'], [0.45, 0.6], [0.7, 0]]);
    const fall = tr(k, [[0.35, 0], [0.8, 1, 'i'], [0.88, 0.93, 'o'], [0.96, 1, 'i']]);
    const sway = S(k * 16) * stag;
    // topple sideways, turning so the face stays toward the front
    P.roll = 0.22 * sway + 1.38 * fall; P.yaw = 0.2 * sway - 0.25 * fall;
    P.y = -0.045 * fall + 0.03 * bump(0, 0.25, k); P.x = 0.1 * fall; P.z = -0.06 * stag;
    P.pitch = -0.3 * stag; P.hpitch = 0.1 * fall - 0.2 * stag; P.hroll = 0.25 * sway - 0.2 * fall; P.hyaw = 0.3 * sway + 0.35 * fall;
    P.open = 0.5 * stag * (1 - fall); P.lift = -0.3; P.sweep = 0; P.twist = 0; P.asym = 0;
    P.air = sm(0.3, 0.6, k); P.fy = 0.06 * fall; P.fz = 0.0; P.fpitch = 0.9 * fall; P.curl = 0.6 + 0.4 * bump(0.85, 1, k);
    P.pain = 1 - sm(0.3, 0.4, k); P.blink = sm(0.3, 0.45, k); P.anger = 0; P.jaw = 0.5 * stag + 0.2 * fall;
    P.crest = -0.8 * fall; P.crestS = -0.5 * fall; P.tpitch = -0.2 * fall; P.tfan = 0.3; P.fluff = 0;
  } },

  happy: { dur: 1.4, fn(P, k, t) {
    const hop = Math.abs(S(k * PI * 3)) * env(k, 0.05, 0.1), side = S(k * PI * 3);
    P.y = 0.13 * hop; P.squash = 0.08 * (1 - hop) * env(k) - 0.05 * hop; P.air = sm(0, 0.3, hop); P.fpitch = 0.5 * hop; P.curl = 0.5 * hop;
    P.roll = 0.15 * side; P.hroll = 0.3 * side; P.hpitch = -0.2; P.yaw = 0.2 * side;
    P.open = 0.85; flap(P, t * 6, 0.8, 0.5);
    P.happy = 1; P.anger = 0; P.jaw = 0.6 * hop + 0.2; P.crest = 0.6 + 0.4 * hop; P.crestS = 0.6; P.tfan = 1; P.tpitch = 0.35; P.tyaw = 0.4 * S(t * 25);
  } },

  guard: { dur: 1.0, fn(P, k, t) {
    const g = tr(k, [[0, 0], [0.15, 1, 'o'], [1, 1]]);
    P.y = -0.05 * g; P.z = -0.04 * g; P.squash = 0.07 * g; P.pitch = 0.22 * g; P.yaw = 0; P.cyaw = 0;
    P.hpitch = 0.15 * g; P.hyaw = 0; P.hy = -0.02 * g; P.hz = -0.02;
    P.open = 0.55 * g; P.lift = 0.3; P.sweep = 0.9 * g; P.twist = -1.0 * g; P.drag = 0; P.air = 0; P.fpitch = 0; P.curl = 0;
    P.anger = 1; P.blink = 0.3; P.fluff = 0.8; P.crest = -0.4; P.tpitch = -0.2; P.tfan = 0.3;
    P.x = S(t * 50) * 0.003 * bump(0.1, 0.4, k);
  } },

  taunt: { dur: 1.3, fn(P, k, t) {
    // puff up, flare wings, bob the head twice and chirp
    const g = env(k, 0.15, 0.2), bob = bump(0.2, 0.42, k) + bump(0.48, 0.7, k);
    P.pitch = -0.2 * g + 0.4 * bob; P.y = 0.02 * g + 0.03 * bob; P.hpitch = -0.2 * g + 0.1 * bob; P.hz = 0.04 * bob; P.hroll = 0.25 * bump(0.68, 0.95, k);
    P.open = Math.max(P.open, 0.8 * g); P.lift = 0.7 - 0.4 * bob + 0.06 * S(t * 30); P.sweep = -0.3 + 0.3 * bob; P.twist = -0.8 + 0.5 * bob; P.drag = 0.2 * bob;
    P.air = 0; P.fpitch = 0; P.curl = 0;
    P.jaw = bob; P.anger = 0.8; P.fluff = 1.3 * g; P.crest = g; P.crestS = g; P.tfan = g; P.tpitch = 0.5 * g; P.tyaw = 0.3 * S(t * 18) * g;
  } },
};

// Ambient idle behaviours, layered over the standing pose.
export const IDLES = {
  peck: { dur: 1.5, fn(P, k) {
    const down = env(k, 0.18, 0.22), jab = bump(0.2, 0.36, k) + bump(0.4, 0.56, k) + bump(0.62, 0.78, k);
    P.pitch += 0.55 * down + 0.2 * jab; P.y -= 0.02 * down + 0.015 * jab; P.z += 0.02 * down;
    P.cpitch += 0.15 * down; P.hpitch += 0.05 * down + 0.2 * jab; P.hz += 0.03 * jab; P.tpitch += -0.35 * down; P.crest -= 0.5 * down; P.jaw += 0.3 * jab;
    P.open = Math.max(P.open, 0.08 * jab);
  } },
  ruffle: { dur: 1.3, fn(P, k, t) {
    const g = env(k, 0.2, 0.35), sh = bump(0.2, 0.75, k), o = S(t * 48) * sh;
    P.fluff += 1.4 * g; P.ruffle += sh; P.roll += 0.12 * o; P.yaw += 0.15 * o; P.hroll -= 0.3 * S(t * 48 - 1) * sh;
    P.squash += 0.05 * g; P.blink = Math.max(P.blink, sh > 0.2 ? 1 : 0); P.open = Math.max(P.open, 0.18 * g + 0.06 * o);
    P.crest += 0.8 * g; P.crestS += o; P.tfan += g; P.tyaw += 0.4 * o; P.tpitch += 0.2 * g;
  } },
  stretch: { dur: 1.8, fn(P, k, t) {
    const g = env(k, 0.25, 0.25), f = bump(0.3, 0.75, k);
    P.open = Math.max(P.open, g); flap(P, t * 6, f, 0.7); P.y += 0.04 * f; P.pitch -= 0.15 * g; P.hpitch -= 0.2 * g;
    P.tfan += g; P.crest += 0.5 * g; P.jaw += 0.5 * bump(0.1, 0.35, k); P.happy = Math.max(P.happy, f > 0.3 ? 1 : 0);
  } },
  preen: { dur: 1.8, fn(P, k, t, o) {
    const g = env(k, 0.2, 0.2), n = S(t * 22) * bump(0.25, 0.75, k);
    P.hyaw = P.hyaw * (1 - g) + 1.05 * g * o.side; P.hpitch += 0.4 * g + 0.1 * n; P.hroll = P.hroll * (1 - g) + 0.2 * g * o.side;
    P.cyaw += 0.35 * g * o.side; P.cpitch += 0.1 * g; P.jaw += 0.25 * Math.max(0, n); P.blink = Math.max(P.blink, 0.6 * g);
    P.open = Math.max(P.open, 0.1 * g); P.asym = 0.4 * g * o.side;
  } },
  hop: { dur: 0.6, fn(P, k, t) {
    const a = bump(0.2, 0.75, k);
    P.y += 0.1 * a - 0.03 * bump(0, 0.25, k); P.squash += 0.08 * bump(0, 0.25, k) + 0.08 * bump(0.72, 1, k);
    P.air = Math.max(P.air, sm(0, 0.3, a)); P.fpitch = 0.5 * a; P.curl = 0.5 * a; P.open = Math.max(P.open, 0.6 * a); flap(P, t * 8, 0.8, 0.4);
  } },
};
