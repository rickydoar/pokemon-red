import * as THREE from 'three';
import { mon, V, A, f, v3, TAU, clamp, lerp, smooth, curve, channels, clipSet, Spring, rot, ground, place } from '../families/dewgong.js';

// Cloyster: a grinning dark pearl inside two nested, spiked bivalve shells.

const CY = 0.5, HOVER = 0.14;
const P_SHELL = 1, P_INNER = 2, P_FACE = 3, P_SPIKE = 4, P_HORN = 5;
const L_INNER = 0, L_FACE = 1;

const FACE = V(0, CY, 0.1), FR = 0.175;

/**
 * One valve of a bivalve, authored closed: the rim lies near x = 0 and the dome bulges to +x.
 * th runs around the rim (0 forward, pi/2 up, pi at the hinge); s runs from the dome's crown (0) to the rim (1).
 */
function valve({ hz, rz, ry, depth, lobes, amp, wave, thick, open, ribs = 0, crown = -0.3, point = 0.07 }) {
  const cz = hz + rz, hinge = V(0, 0, hz);
  const q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), open);
  const xf = (p) => p.clone().sub(hinge).applyQuaternion(q).add(hinge).add(V(0, CY, 0));
  const wrapA = (th) => Math.atan2(Math.sin(th), Math.cos(th));
  const front = (th) => smooth(2.7, 1.8, Math.abs(wrapA(th)));
  const lob = (th) => Math.cos(th * lobes);
  const rim = (th) => {
    const k = 1 + amp * lob(th) * front(th), c = Math.cos(th), s = Math.sin(th);
    return [cz + rz * k * c, ry * k * s * (1 + point * Math.abs(s) ** 8)];
  };
  const az = cz + crown * rz;
  const fanA = (z, y) => Math.atan2(y, z - hz + 0.04);
  const surf = (th, s) => {
    const [ez, ey] = rim(th), fr = front(th);
    const z = lerp(az, ez, s), y = ey * s;
    let x = depth * (1 - Math.min(1, s) ** 2) ** 0.62;
    x += ribs * lob(th) * smooth(0.3, 0.85, s) * (1 - smooth(0.85, 1, s)) * fr;
    x += wave * lob(th) * smooth(0.6, 1, s) * fr;
    return V(x, y, z);
  };
  const qi = q.clone().invert();
  const inv = (p) => p.clone().sub(V(0, CY, 0)).sub(hinge).applyQuaternion(qi).add(hinge);
  const normal = (th, s) => {
    const e = 0.01, a = surf(th + e, s).sub(surf(th - e, s)), b = surf(th, Math.min(1, s + e)).sub(surf(th, s - e));
    return a.cross(b).normalize().applyQuaternion(q);
  };
  // angle around the umbo, for ribs that fan out from the hinge
  const fanOf = (p) => { const l = inv(p); return fanA(l.z, l.y); };
  return { xf, surf, thick, hinge: xf(hinge), normal, fanOf };
}

const OUT = valve({ hz: -0.3, rz: 0.3, ry: 0.41, depth: 0.27, lobes: 7, amp: 0.05, wave: 0.024, ribs: 0.02, thick: 0.045, open: 0.5, point: 0.1 });
const INN = valve({ hz: -0.2, rz: 0.235, ry: 0.28, depth: 0.215, lobes: 6, amp: 0.045, wave: 0.016, ribs: 0.004, thick: 0.03, open: 0.4, point: 0.05 });

function shellMesh(G, S, { nu, w, part, layer, n1 = 10, n2 = 6 }) {
  const rows = [];
  for (let i = 0; i <= n1; i++) rows.push({ s: 0.975 * Math.sin((i / n1) * Math.PI / 2) ** 0.9, side: 1 });
  rows.push({ lip: 0.2 }, { lip: 0.8 });
  for (let i = n2; i >= 0; i--) rows.push({ s: 0.975 * (i / n2), side: -1 });
  const vs = rows.map((_, j) => j / (rows.length - 1));
  const R = (v) => rows[Math.round(v * (rows.length - 1))];
  const th = (u) => (u - 0.5) * TAU;
  const inner = (t, s) => { const p = S.surf(t, s * 0.96); return V(p.x - S.thick * lerp(1.2, 0.9, s), p.y, p.z); };
  const pt = (u, v) => {
    const r = R(v), t = th(u);
    if (r.lip !== undefined) {
      const a = S.surf(t, 0.975), b = inner(t, 0.975), e = S.surf(t, 1.005);
      const p = a.lerp(b, r.lip); p.y = e.y; p.z = e.z; return S.xf(p);
    }
    return S.xf(r.side > 0 ? S.surf(t, r.s) : inner(t, r.s));
  };
  G.grid(nu, 0, pt, {
    vs, wrap: true, w, part, layer,
    uv: (u, v, p) => { const r = R(v); return [S.fanOf(p), r.lip !== undefined ? 1 : r.s, r.lip !== undefined ? 0 : r.side]; },
    ao: (u, v) => { const r = R(v); return r.side < 0 ? lerp(0.3, 0.85, smooth(0.3, 1, r.s)) : 1; },
  });
}

// Spikes on the left valve: [th, s, length, radius, kind, direction in the open pose]
const SPIKES = [
  [1.3, 0.6, 0.4, 0.09, 'spear', [0.7, 0.7, 0.08]],
  [0.68, 0.82, 0.085, 0.06, 'knob', [0.9, 0.4, 0.2]],
  [0.02, 0.8, 0.2, 0.068, 'spike', [1, 0.02, 0.12]],
  [-0.66, 0.82, 0.085, 0.06, 'knob', [0.9, -0.4, 0.2]],
  [-1.3, 0.72, 0.17, 0.062, 'spike', [0.7, -0.72, 0.05]],
];

function spike(G, S, th, s, len, r, kind, d) {
  const sn = S.normal(th, s), dir = V(d).normalize();
  if (kind === 'knob') dir.lerp(sn, 0.35).normalize();
  const at = S.xf(S.surf(th, s)).addScaledVector(dir, -0.05);
  const L = len + 0.05;
  let prof;
  if (kind === 'spear') {
    prof = [[r * 1.5, -0.05], [r * 1.3, 0.03], [r * 1.0, L * 0.17], [r * 0.72, L * 0.26], [r * 0.6, L * 0.34], [r * 0.6, L * 0.39], [r * 0.98, L * 0.41], [r * 1.08, L * 0.44], [r * 1.05, L * 0.49], [r * 0.86, L * 0.62], [r * 0.62, L * 0.77], [r * 0.38, L * 0.9], [r * 0.18, L * 0.98], [0, L]];
  } else if (kind === 'spike') {
    prof = [[r * 1.7, -0.05], [r * 1.5, 0.03], [r * 1.15, L * 0.3], [r * 0.94, L * 0.45], [r * 0.75, L * 0.7], [r * 0.6, L * 0.9], [r * 0.5, L * 0.97], [r * 0.28, L], [0, L * 1.005]];
  } else {
    prof = [[r * 1.2, -0.06], [r * 1.2, 0.02], [r * 1.05, L * 0.55], [r * 0.95, L * 0.78], [r * 0.8, L * 0.92], [r * 0.5, L], [0, L * 1.02]];
  }
  G.lathe(at, dir, prof, {
    nu: kind === 'knob' ? 12 : 16, w: 'shellL', part: P_SPIKE, uv: (u, v) => [u, v, kind === 'spear' ? 1 : 0],
    normal: (u, v, p, n) => n.clone().lerp(sn, 0.8 * (1 - smooth(0.1, 0.4, v))).normalize(),
    line: (u, v) => smooth(0.15, 0.4, v),
  });
}

function mesh(G) {
  G.both(() => {
    shellMesh(G, OUT, { nu: 84, w: 'shellL', part: P_SHELL, n1: 10, n2: 5 });
    shellMesh(G, INN, { nu: 60, w: 'innerL', part: P_INNER, layer: L_INNER, n1: 7, n2: 6 });
    for (const sp of SPIKES) spike(G, OUT, ...sp);
  });
  // hinge
  G.ball([0, CY, -0.28], [0.07, 0.17, 0.06], { w: 'core', part: P_SPIKE, nu: 14, seg: 10 });
  G.ball([0, CY - 0.01, -0.1], [0.15, 0.23, 0.13], { w: 'core', part: P_INNER, layer: L_INNER, nu: 16, seg: 12, ao: 0.4, uv: [0, 0, -1] });
  // horn rising from the inner shell
  const hc = curve([[0, CY + 0.08, -0.12], [0, CY + 0.2, -0.05], [0, CY + 0.32, 0.09], [0, CY + 0.42, 0.28]]);
  G.tube(hc, (t) => { const r = 0.095 * (1 - t) ** 0.95 + 0.002; return [r, r * 0.95]; }, { seg: 14, nu: 16, cap: 1, up: [0, 1, 0], part: P_HORN, layer: L_INNER, w: 'core', ao: (u, t) => lerp(0.5, 1, smooth(0.1, 0.5, t)) });
  G.ball(FACE, FR, { w: 'head', part: P_FACE, layer: L_FACE, nu: 36, seg: 24, face: true });
}

function sculpt(S) {
  S.bone('core', 'root', [0, CY, 0]);
  S.bone('head', 'core', A(FACE));
  S.ball(A(FACE), FR * 0.8, { bone: 'head' });
  S.both(() => { S.bone('shellL', 'core', A(OUT.hinge)); S.bone('innerL', 'core', A(INN.hinge)); });
}

// ---------- animation ----------
const K = channels(['fwd', 'lift', 'shift', 'pitch', 'yaw', 'bank', 'squash', 'open', 'peek', 'nod', 'look', 'cant', 'chatter', 'shiver', 'fall', 'twirl', 'flare']);

function rig(ctx) {
  const k = K.view(ctx.o);
  const st = { open: new Spring(160, 14), inner: new Spring(120, 12), ph: 0, twirl: 0 };
  return (ctx) => {
    const { o, B, t, dt, mv, pivot } = ctx;
    const fall = clamp(k.fall, 0, 1), live = 1 - fall;
    st.ph += dt * 30;
    const sh = (k.shiver + o.shake) * 0.007;
    const sq = clamp(k.squash + o.sq * 0.4, -0.2, 0.25);
    pivot.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
    st.twirl = ctx.clip !== 'happy' ? 0 : ctx.k > 0.8 ? 1 : k.twirl;
    const bob = Math.sin(t * 2.2) * 0.03 * live + Math.abs(Math.sin(t * 6)) * 0.04 * mv;
    place(pivot, [0, CY, 0], k.pitch + o.lean * 0.4 + mv * 0.15 - fall * 0.75, k.yaw + st.twirl * TAU + o.twist * 0.3, k.bank + o.roll + Math.sin(t * 1.3) * 0.03 * live + fall * 0.45,
      k.shift + Math.sin(t * 70) * sh, (HOVER + k.lift + bob) * live + Math.sin(t * 83) * sh * 0.5, k.fwd);
    const breathe = Math.sin(t * 2.2) * 0.04 * live + Math.sin(t * 6) * 0.12 * mv;
    const chat = Math.sin(st.ph) * 0.25 * k.chatter;
    const op = st.open.step(clamp(k.open + breathe + chat, -1, 1), dt), inn = st.inner.step(op, dt);
    const a = op < 0 ? op * 0.5 : op * 0.35, b = a * (op < 0 ? 0.6 : 0.8) + (inn - op) * 0.05;
    rot(B.shellL, 0, a, 0); rot(B.shellR, 0, -a, 0);
    rot(B.innerL, 0, b, 0); rot(B.innerR, 0, -b, 0);
    B.head.position.z += k.peek * 0.04 - Math.max(0, -op) * 0.09;
    B.head.position.y += Math.sin(t * 2.2 + 1) * 0.006 * live;
    rot(B.head, k.nod + o.hp * 0.5, clamp(k.look + o.hyaw * 0.6, -0.6, 0.6), k.cant + o.hr);
    ctx.u.uK.value.set(k.flare, 0, 0, 0);
    ground(ctx, fall);
  };
}

const shut = { open: -1, lift: -0.05, squash: 0.06 };
const roar = { open: 0.8, peek: 1, lift: 0.06, pitch: -0.15, mouth: 1, angry: 1, squash: -0.05, chatter: 0.3 };
const wind = { fwd: -0.12, lift: 0.03, pitch: -0.3, open: -0.6, squash: 0.06, angry: 1 };
const strike = { fwd: 0.25, pitch: 0.35, open: 0.7, peek: 1, squash: -0.06, angry: 1, mouth: 1 };
const chomp = { fwd: 0.22, pitch: 0.3, open: -0.8, angry: 1, squash: 0.05 };
const inhale = { fwd: -0.08, pitch: -0.2, open: -0.5, squash: 0.06, angry: 0.8, glow: 0.4, flare: 0.5 };
const exhale = { fwd: 0.06, pitch: 0.1, open: 1, peek: 1, squash: -0.05, angry: 1, mouth: 1.2, glow: 0.5, shiver: 0.6, flare: 1 };
const hit = { fwd: -0.12, lift: 0.03, pitch: -0.35, bank: 0.25, open: 0.6, peek: -0.5, squash: 0.08, hurt: 1, mouth: 0.8 };
const joy = { lift: 0.14, open: 0.9, peek: 1, squash: -0.06, happy: 1, mouth: 1, chatter: 0.5 };
const low = { lift: -0.05, open: -0.3, squash: 0.1, happy: 1, mouth: 0.5 };
const ko = { down: 1, fall: 1, blink: 1, open: 0.7, mouth: 0.4, cant: 0.3, yaw: 0.3 };
const guard = { open: -1, fwd: -0.04, lift: -0.04, yaw: 0.5, squash: 0.05, angry: 1, glow: 0.35, flare: 0.6 };
const charge = { open: -0.5, lift: -0.04, squash: 0.06, angry: 1, glow: 0.4, shiver: 0.5, flare: 0.5 };

export default mon({
  id: 'cloyster', size: 1.45, height: 1.05, hover: HOVER, radius: 0.55, center: CY, res: 0.03, tris: 100, replace: true,
  base: { c: 0xaaa4cc, c2: 0x8c86b4, lo: 0.1, hi: 0.9 },
  colors: { inner: { c: 0xd4d8e4, c2: 0xa8aec4, lo: 0.2, hi: 0.8 }, face: { c: 0x5a4c86, c2: 0x3a3060, lo: 0.36, hi: 0.66 }, rim: 0xd8d4f0, deep: 0x625c8c },
  shiny: { base: { c: 0x4c8cf0, c2: 0x2c64cc }, inner: { c: 0xc0dcf8, c2: 0x90b4e4 }, face: { c: 0xb050b8, c2: 0x7c3090 }, rim: 0xa8d4ff, deep: 0x20409a },
  shinyLook: { outline: 0x1c2c60, ao: 0x90a0d0 },
  line: 0x1c1630, outline: 0x2e2850, ao: 0xa098c8, glow: 0x90e0ff,
  shade: { shade: 0xe8e4ff, rim: 0.45, soft: 0.18, ramp: -0.05 },
  mouthAt: [0, FACE.y - 0.06, FACE.z + FR], mouthBone: 'head',
  build: sculpt, mesh, rig,
  glsl: /* glsl */`
  gGloss = .6;
  if (vK.w < 1.5) {
    float a = vK.x, s = vK.y, sd = vK.z;
    if (sd > .5) {
      float g = abs(fract(a*2.2)-.5);
      float on = smoothstep(-.34, -.24, p.z)*(1.-smoothstep(1.25,1.45,abs(a)))*(1.-smoothstep(.86,.95,s));
      float groove = (1.-smoothstep(.02, .06, g))*on;
      col = mix(col, uPal[4]*.8, groove*.6);
      col = mix(col, uPal[4], (1.-smoothstep(.05,.3,g))*.35*on);
      gBump += cos(a*2.2*6.2832)*.008*on;
      col = mix(col, uPal[3], smoothstep(.95, .985, s)*.7);
    } else if (sd < -.5) col = mix(col, uPal[4], .4);
    col = mix(col, uPal[3], 1.-smoothstep(.2, .6, abs(sd)));
  } else if (vK.w < 2.5) {
    if (vK.z < -.5) col *= vec3(.7,.72,.84);
    col = mix(col, vec3(.85,.87,.95), (1.-smoothstep(.2,.6,abs(vK.z)))*.5);
    gGloss = .4;
  } else if (vK.w < 3.5) { gGloss = 1.1; }
  else if (vK.w < 4.5) {
    if (vK.z > .5) col = mix(col, uPal[4], (1.-smoothstep(.0,.08,abs(vK.y-.36)))*.6);
    col = mix(col, uPal[3], smoothstep(.6, 1., vK.y)*.25 + uK.x*.3*smoothstep(.3,1.,vK.y));
    gGlow = uK.x*.25*smoothstep(.4,1.,vK.y);
  }`,
  glslFace: /* glsl */`{
    vec3 d = normalize(p - ${v3(FACE)});
    if (d.z > 0.) {
      vec2 m = vec2(atan(d.x, d.z), asin(clamp(d.y,-1.,1.)))*${f(FR)};
      vec2 e = (vec2(abs(m.x), m.y) - vec2(.09, .02))/1.3;
      float blink = uEye.x, angry = uEye.y, happy = smoothstep(.35,.6,uEye.z), hurt = smoothstep(.35,.6,uEye.w);
      float vis = 1.-max(happy,hurt);
      // eye: a bowl cut by a slanted lid
      vec2 ec = cRot(-.45)*(e - vec2(0., .022));
      float bowl = cEll(ec, vec2(.07, .066));
      float slope = .8 + angry*.2;
      float lidY = .02 + slope*e.x - angry*.008 + uEye2.z*.012;
      float lowY = -.036 + .3*e.x;
      lidY = mix(lidY, lowY, blink);
      float eye = kSmax(bowl, (e.y - lidY)*.78, .005);
      float on = vis*(1.-smoothstep(.85,1.,blink));
      float inside = kFill(eye)*on;
      col = mix(col, vec3(.03,.02,.06), kFill(eye-.0035)*on);
      float px = -.016 + uEye2.x*side*.006;
      vec2 pp = e - vec2(px, .02 + slope*px - angry*.008 - .006);
      float pup = kFill(cEll(pp, vec2(.006, .014)));
      vec3 wc = mix(vec3(.95,.95,1.), vec3(.72,.72,.88), smoothstep(-.015,-.04,e.y)*.5);
      wc = mix(wc, vec3(.65,.95,1.3), uK.x*.5);
      col = mix(col, mix(wc, col*.5, pup), inside); gEye = inside*(1.-pup);
      vec2 ee = e - vec2(0., -.01);
      float shut = kFill(cSeg(ee, vec2(-.04,-.014), vec2(.045,.004))-.005)*smoothstep(.8,.95,blink)*vis;
      col = mix(col, vec3(.95,.95,1.), max(shut, max(kFill(kHappy(ee, .034, .0065))*happy, kFill(kHurt(ee, .032, .0065))*hurt)));

      // grin
      vec2 g = (m - vec2(0., -.08))/1.2;
      float W = .085, tt = g.x/W, t2 = tt*tt;
      float op = clamp(uFace.x, 0., 1.2), mid = max(1.-t2, 0.);
      float top = .004 + .03*t2 + op*.008*mid, bot = -.027 + .061*t2 - op*.022*mid;
      float md = max(max(g.y-top, bot-g.y), (abs(tt)-1.)*W);
      col = mix(col, vec3(.03,.02,.06), kFill(md-.0035));
      float inM = kFill(md);
      float v = (g.y-bot)/max(top-bot,1e-3);
      float gap = kFill(abs(abs(g.x)-.028)-.002);
      vec3 mc = mix(vec3(.95,.95,1.), vec3(.03,.02,.06), gap);
      float o2 = smoothstep(.1,.5,op), band = .013;
      float hole = kFill(max(g.y-(top-band), (bot+band*.8)-g.y))*o2;
      mc = mix(mc, mix(vec3(.45,.08,.16), vec3(.12,.02,.06), v), hole);
      col = mix(col, mc, inM); gIn = inM;
    }
  }`,
  anim: {
    battle: K.stance({ angry: 0.3, open: 0.1 }),
    windup: K.stance(wind), strike: K.stance(strike),
    ...clipSet({
      intro: K.clip(1.3, [[0, { ...shut, lift: -0.1 }], [0.2, { ...shut, shiver: 1 }], [0.35, { ...roar, lift: 0.12, open: 1 }, 'back'], [0.5, { ...roar, bank: 0.12 }], [0.65, { ...roar, bank: -0.12 }], [0.8, roar], [1, {}]]),
      charge: K.clip(1.1, [[0, {}], [0.25, charge, 'out'], [0.8, { ...charge, open: 0.5, glow: 0.9, shiver: 1, flare: 1, mouth: 0.5, chatter: 0.3 }], [1, {}]]),
      hit: K.clip(0.6, [[0, { ...hit, squash: 0.14 }], [0.2, hit, 'out'], [0.55, { fwd: -0.04, open: -0.5, angry: 0.8, bank: -0.08 }], [1, {}]], { scaled: true }),
      faint: K.clip(1.1, [[0, hit], [0.25, { ...hit, hurt: 0.7, blink: 0.5, lift: 0.08 }, 'out'], [0.45, { ...ko, fall: 0.3, blink: 0.6 }], [0.75, ko, 'in'], [0.85, { ...ko, fall: 0.9, lift: 0.3, open: 0.3 }, 'out'], [1, ko]], { hold: true }),
      guard: K.clip(0.9, [[0, {}], [0.15, guard, 'snap'], [0.3, { ...guard, shiver: 0.6 }], [0.75, { ...guard, glow: 0, flare: 0 }], [1, {}]]),
      happy: K.clip(1.4, [[0, {}], [0.12, low, 'out'], [0.3, { ...joy, bank: 0.15, twirl: 0.05 }, 'out'], [0.55, { ...joy, lift: 0.2, twirl: 0.85 }], [0.72, { ...low, twirl: 1 }, 'in'], [0.84, { ...joy, lift: 0.05, twirl: 1 }], [1, { twirl: 1 }]]),
      taunt: K.clip(1.2, [[0, {}], [0.15, { open: 0.8, peek: 1, cant: 0.25, mouth: 1, angry: 0.6 }, 'back'], [0.3, { open: -0.7, cant: 0.2 }, 'snap'], [0.45, { open: 0.8, peek: 1, cant: -0.25, mouth: 1, angry: 0.6 }, 'out'], [0.6, { open: -0.7, cant: -0.2 }, 'snap'], [0.78, { open: 0.5, peek: 0.8, angry: 0.6 }], [1, {}]]),
    }, K.action(0.75, 0.55, 0.3, wind, [[0.44, strike, 'snap'], [0.56, chomp, 'snap'], [0.75, { ...chomp, fwd: 0.15, open: -0.3 }]]),
    K.action(1.0, 0.8, 0.28, inhale, [[0.4, exhale, 'snap'], [0.78, { ...exhale, fwd: 0.03, shiver: 0.3 }]])),
    fidgets: [
      K.clip(2.6, [[0, {}], [0.2, { look: 0.6, yaw: 0.3, cant: 0.15 }], [0.45, { look: 0.6, yaw: 0.3, cant: 0.15 }], [0.65, { look: -0.6, yaw: -0.3, cant: -0.15 }], [0.85, { look: -0.5, yaw: -0.25 }], [1, {}]]),
      K.clip(2.4, [[0, {}], [0.15, { open: -1 }, 'snap'], [0.5, { open: -1, shiver: 0.3 }], [0.7, { open: -0.3, peek: 0.5, look: 0.4 }], [0.85, { open: 0.3, peek: 0.5 }], [1, {}]]),
      K.clip(1.8, [[0, {}], [0.25, { open: 1, peek: 1, mouth: 1.2, blink: 0.8, pitch: -0.2 }], [0.6, { open: 1, peek: 1, mouth: 1.1, blink: 1, pitch: -0.2 }], [0.8, { open: -0.4, chatter: 0.5 }], [1, {}]]),
    ],
  },
});
