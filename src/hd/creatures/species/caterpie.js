import { creature, clip } from '../kit/index.js';
import { clamp, smooth } from '../../../core.js';
import { f, v2, v3, add, mix3, norm, project, LIB, Spring, strikeClips, clipSet, ground, turnAbout, once, reweigh } from '../families/caterpie.js';

const H = [0, 0.735, 0.1];            // head center
const HR = [0.26, 0.228, 0.238];
const SN = [0, 0.635, 0.26];          // snout
const SND = norm([0, -0.45, 1]);
// Body segments from neck to tail: [y, z, radius].
const SEG = [[0.495, 0.05, 0.2], [0.33, 0.07, 0.172], [0.2, 0.04, 0.152], [0.138, -0.07, 0.134], [0.138, -0.19, 0.116], [0.185, -0.295, 0.097], [0.265, -0.37, 0.075]];
const HIP = 3;
const TIP = [0, 0.34, -0.41];
const P = (i) => [0, SEG[i][0], SEG[i][1]];
const BN = (i) => (i === HIP ? 'hips' : 'seg' + i);
// Tangent toward the tail and ventral direction, in (y, z).
const TAN = SEG.map((_, i) => { const a = i ? P(i - 1) : [0, 0.68, 0.04], b = i < SEG.length - 1 ? P(i + 1) : TIP; return norm([0, b[1] - a[1], b[2] - a[2]]); });
const VEN = TAN.map((t) => [0, t[2], -t[1]]);
const NUBS = [0, 1].map((i) => { const r = SEG[i][2], a = 0.68; return add(add(add(P(i), [Math.sin(a) * r * 1.0, 0, 0]), VEN[i], Math.cos(a) * r * 0.93), TAN[i], i ? 0.025 : 0.045); });
const EYE_D = norm([0.78, 0.15, 0.6]);
const EYE = [H[0] + EYE_D[0] * HR[0], H[1] + EYE_D[1] * HR[1], H[2] + EYE_D[2] * HR[2]];
const EYE_N = norm([EYE_D[0] / HR[0], EYE_D[1] / HR[1], EYE_D[2] / HR[2]]);
const ANT = [0, 0.835, 0.335];

// Spine parameter: 0 at the head, i+1 at segment i.
const SPINE = [[0, 0.68, 0.05], ...SEG.map((_, i) => P(i))];
const SPINE_B = ['head', ...SEG.map((_, i) => BN(i))];
function along(y, z) {
  let best = 1e9, s = 0;
  for (let i = 0; i < SPINE.length - 1; i++) {
    const a = SPINE[i], b = SPINE[i + 1], dy = b[1] - a[1], dz = b[2] - a[2];
    const t = clamp(((y - a[1]) * dy + (z - a[2]) * dz) / (dy * dy + dz * dz), 0, 1), d = Math.hypot(y - a[1] - dy * t, z - a[2] - dz * t);
    if (d < best) { best = d; s = i + t; }
  }
  return s;
}

const segCode = SEG.map(([y, z, r], i) => {
  const t = TAN[i], v = VEN[i], ringR = r * (i ? 0.29 : 0.32), off = i ? -0.025 : 0.0;
  const gapL = i ? Math.hypot(y - SEG[i - 1][0], z - SEG[i - 1][1]) * 0.5 : 0.1;
  return `{ vec2 o = p.yz - ${v2(y, z)}; float al = dot(o, ${v2(t[1], t[2])}), ve = dot(o, ${v2(v[1], v[2])});
    float dd = length(vec3(q.x, al*1.25, ve)) - ${f(r)};
    float w = exp(-max(dd, -.2)*50.);
    acc += vec3(atan(q.x, ve + 1e-5)*${f(r)}, ${f(r)}, al)*w; wsum += w;
    ring = min(ring, abs(length(vec2((al - ${f(off)})*1.1, ve + ${f(r * 0.22)})) - ${f(ringR)}) - ${f(Math.max(0.0068, r * 0.058))});
    ${i ? `seam = min(seam, abs(al + ${f(gapL)}));` : ''}
    ${i < 2 ? `wedge = min(wedge, cTri(vec2(q.x, al - ${f(i ? -gapL : -0.075)}), vec2(${f(r * 0.62)}, 0.), vec2(${f(r * 0.9)}, -.06), vec2(${f(r * 0.9)}, ${i ? '.04' : '.03'})) - .005 + (ve < 0. ? 1. : 0.));` : ''} }`;
}).join('\n');

// ---------- animation ----------
// Channels: lean (curl forward), hz (reach), hy (raise), tLift (tail up), tCurl, wag, ear (antenna), up (nubs), aux (wiggle), aux2 (antenna flare).
function pose(ctx) {
  const { B, o, t, dt, mv, bat, gait } = ctx;
  const st = ctx.st || (ctx.st = { a: new Spring(160, 7), b: new Spring(120, 7), c: new Spring(110, 8), d: new Spring(90, 8), py: 0, pz: 0, px: 0, ph: 0 });
  const dn = clamp(o.down, 0, 1), live = 1 - dn;
  st.ph += dt * (5 + o.wag * 6 + o.aux * 10);
  const ph = st.ph, br = Math.sin(t * 2.6) * live;
  const sh = o.shake * 0.005;
  const sq = clamp(o.sq, -0.2, 0.25) * 0.7;
  ctx.pivot.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
  turnAbout(ctx.pivot, [0, 0.3, -0.05], o.tilt, o.spin, o.roll + dn * 1.4, o.x + Math.sin(t * 71) * sh + dn * 0.25, Math.max(0, o.y), o.z);

  // Crawl: an arch travels from tail to head.
  const crawl = mv * live;
  const wave = (i) => Math.sin(gait + i * 1.1);
  const bounce = Math.max(0, Math.sin(t * 5.5)) * bat * (1 - mv) * live;
  const surge = Math.sin(gait - 1) * crawl;

  const hip = B.hips;
  hip.position.set(hip.userData.rest.x, hip.userData.rest.y + Math.max(0, wave(HIP)) * 0.03 * crawl + bounce * 0.01, hip.userData.rest.z + o.hz * 0.5 + surge * 0.02);
  hip.rotation.set(wave(HIP + 1) * 0.1 * crawl, 0, 0);
  hip.scale.set(1, 1, 1);

  const lean = o.lean - dn * 0.2, reach = o.hz, lift = o.hy;
  const yaw = clamp(o.hyaw + o.twist, -1.1, 1.1), side = o.side + Math.sin(t * 1.3) * 0.04 * live;
  const wig = o.aux;
  // Upper body. Positive x rotation tips it forward.
  const bend = clamp(lean * 0.8 + reach * 1.3 - lift * 0.8, -0.6, 0.75) + (0.12 + surge * 0.1) * crawl;
  const up = [[2, 0.34], [1, 0.36], [0, 0.3]];
  up.forEach(([i, k], n) => {
    const b = B[BN(i)];
    const c = wave(i) * crawl;
    b.rotation.set(bend * k + c * 0.08 + br * 0.012, yaw * 0.45 * k, (side * 0.8 + Math.sin(ph - n) * 0.12 * wig) * k * 1.6);
    b.position.z += reach * 0.12; b.position.y += clamp(lift, -0.08, 0.08) * 0.18 + c * 0.008;
  });
  const head = B.head;
  head.rotation.set(clamp(o.hp - bend * 0.75 + br * 0.02 - wave(0) * 0.08 * crawl, -0.6, 0.55), yaw * 0.5, o.hr + side * 0.3);
  head.scale.setScalar(1 + o.puff * 0.05);

  // Tail. Positive x rotation raises it.
  const tl = o.tLift, wg = (0.05 + o.wag * 0.16) * live;
  for (let i = 4; i < SEG.length; i++) {
    const b = B[BN(i)], n = i - 4, c = wave(i);
    b.rotation.set(tl * 0.2 + c * 0.16 * crawl + Math.sin(t * 2.6 - n) * 0.02 * live - dn * 0.12, (o.tCurl * 0.3 + Math.sin(ph * 0.6 - n * 0.9) * wg + Math.sin(gait * 0.5 + i) * 0.08 * crawl) * (0.7 + n * 0.25) + dn * 0.1, 0);
    b.position.y += Math.max(0, c) * 0.012 * crawl;
  }
  // Follow-through on antenna and tail club.
  const my = o.y + o.hy - o.sq * 0.3, mz = o.z + o.hz + o.lean * 0.2 + o.hp * 0.1, mx = yaw * 0.2 + o.x + o.side * 0.2 + o.hr * 0.1;
  if (dt > 0) {
    const vy = clamp((my - st.py) / dt, -3, 3), vz = clamp((mz - st.pz) / dt, -3, 3), vx = clamp((mx - st.px) / dt, -3, 3);
    st.a.v += (vy - vz * 0.8) * dt * 16; st.b.v += vx * dt * 14; st.c.v += (vy + vz * 0.5) * dt * 12; st.d.v -= vx * dt * 12;
  }
  st.py = my; st.pz = mz; st.px = mx;
  const a = clamp(st.a.step(0, dt), -0.5, 0.5), b2 = clamp(st.b.step(0, dt), -0.5, 0.5), c2 = clamp(st.c.step(0, dt), -0.6, 0.6), d2 = clamp(st.d.step(0, dt), -0.6, 0.6);
  const flick = Math.sin(t * 22) * 0.12 * clamp(o.aux2, 0, 1);
  B.ant.rotation.set(-o.ear * 0.25 + a * 0.6 + dn * 0.3, 0, b2 * 0.6 + flick + Math.sin(t * 3.1) * 0.03 * live);
  B.ant.scale.setScalar(1 + clamp(o.aux2, -0.5, 1.5) * 0.18 - dn * 0.12);
  B.club.rotation.set(tl * 0.3 + c2 + Math.sin(t * 2.2) * 0.05 * live, 0, d2 + Math.sin(ph * 0.6 - 3.2) * wg * 1.8);
  for (const [s, sg, u] of [['L', 1, o.upL], ['R', -1, o.upR]]) for (let i = 0; i < 2; i++) {
    const n = B['nub' + i + s], k = Math.sin(gait + i * 1.5 + (sg > 0 ? 0 : 3.14)) * crawl * 0.6 + Math.sin(ph * 1.6 + i * 2 + sg) * 0.7 * (wig + o.wag * 0.3) * live;
    n.position.y += (u * 0.025 + k * 0.018) * (1 - i * 0.2); n.position.z += Math.max(0, u) * 0.012 + k * 0.008;
  }
  ground(ctx, dn, 0.004);
}

const crouch = { hy: -0.07, lean: 0.25, hp: 0.15, sq: 0.14, ear: -0.6, tLift: -0.2 };
const cheerUp = { hy: 0.08, lean: -0.25, hp: -0.2, sq: -0.08, mouth: 1, angry: 0.7, up: 1, tLift: 0.8, wag: 1.2, aux2: 1.2, aux: 0.6, puff: 0.5 };
const wind = { hz: -0.1, hy: 0.03, lean: -0.35, hp: 0.1, sq: 0.08, angry: 1, ear: -0.8, tLift: 0.5, twist: -0.25, up: 0.6 };
const strike = { z: 0.06, hz: 0.2, hy: 0, lean: 0.4, hp: -0.05, sq: -0.08, angry: 1, mouth: 1, ear: 1, tLift: 0.9, twist: 0.2, up: 1, aux2: 0.6 };
const inhale = { hz: -0.07, hy: 0.06, lean: -0.35, hp: -0.25, sq: 0.06, angry: 0.8, mouth: 0.2, puff: 1.2, glow: 0.4, tLift: 0.6, ear: -0.5 };
const exhale = { hz: 0.12, hy: 0.02, lean: 0.3, hp: -0.05, sq: -0.05, angry: 1, mouth: 1.2, glow: 0.5, tLift: 0.8, ear: -0.6, shake: 0.5, aux: 0.5, aux2: 0.5 };
const hit = { z: -0.08, hz: -0.08, lean: -0.4, hp: -0.3, hr: 0.25, sq: 0.1, hurt: 1, mouth: 0.8, ear: -1, tLift: 0.8, up: 1 };
const joy = { y: 0.2, hy: 0.06, sq: -0.1, lean: -0.15, hp: -0.2, happy: 1, mouth: 1, blush: 1, wag: 1.6, tLift: 1, up: 1.2, aux: 1, aux2: 0.8, ear: 0.6 };
const land = { hy: -0.06, sq: 0.16, happy: 1, mouth: 0.6, blush: 1, wag: 1.6, ear: -0.6, aux: 0.6 };
const ko = { down: 1, blink: 1, mouth: 0.4, lean: -0.1, hp: 0.1, tLift: -0.5, ear: -1 };
const guard = { hy: -0.08, lean: 0.4, hp: 0.3, sq: 0.14, angry: 0.8, blink: 0.45, tLift: 1.2, tCurl: 0.4, ear: -0.8, glow: 0.3 };
const charge = { hy: -0.06, lean: 0.2, hp: 0.1, sq: 0.12, angry: 1, glow: 0.5, shake: 0.4, tLift: 0.8, aux2: 0.6, ear: -0.4 };

export default creature({
  id: 'caterpie', size: 0.68, height: 0.97, radius: 0.42, center: 0.48, res: 0.006, tris: 14000, blend: 0.03, skinSoft: 0.03, aoReach: 0.1,
  base: { c: 0x86d468, c2: 0x62b65a, lo: 0.05, hi: 0.85, spec: 0.03 },
  colors: {
    cream: { c: 0xfff0b4, c2: 0xf0d080, lo: 0.2, hi: 0.45 },
    red: { c: 0xf4655a, c2: 0xe04a48, lo: 0.78, hi: 0.92, spec: 0.12 },
    ring: { c: 0xfcd860, c2: 0xf2bc44 },
    club: { c: 0xf8e48c, c2: 0xe9c56a, lo: 0.3, hi: 0.55, spec: 0.08 },
  },
  shiny: { base: { c: 0xfbd84a, c2: 0xf0b83a }, cream: { c: 0xfff0b8, c2: 0xf6dc90 }, red: { c: 0xee5a36, c2: 0xd8462c }, ring: { c: 0xfff6d8, c2: 0xffe9a8 }, club: { c: 0xfff0b0, c2: 0xf2d27e } },
  line: 0x24401e, ao: 0xa8b0c0, glow: 0xd8ffa0,
  mouthAt: add(SN, SND, 0.16), mouthBone: 'head',
  build(S) {
    S.bone('hips', 'root', P(HIP));
    for (let i = HIP - 1; i >= 0; i--) S.bone(BN(i), BN(i + 1), mix3(P(i), P(i + 1), 0.5));
    S.bone('head', BN(0), [0, 0.6, 0.06]);
    for (let i = HIP + 1; i < SEG.length; i++) S.bone(BN(i), BN(i - 1), mix3(P(i), P(i - 1), 0.5));
    S.bone('club', BN(6), TIP);
    S.bone('ant', 'head', ANT);

    S.with({ group: 'trunk' }, () => {
      SEG.forEach(([, , r], i) => {
        const len = i ? Math.hypot(SEG[i][0] - SEG[i - 1][0], SEG[i][1] - SEG[i - 1][1]) : 0.17;
        S.ball(P(i), [r * 1.07, r * 0.97, Math.max(len * 0.8, r * (i ? 0.78 : 0.85))], { dir: TAN[i], up: VEN[i], bone: BN(i), k: i > 2 ? 0.03 : 0.022 });
        if (i < 2) S.ball(add(add(P(i), VEN[i], r * 0.4), TAN[i], i ? 0.005 : 0.03), [r * 0.76, r * 0.62, r * 0.55], { dir: TAN[i], up: VEN[i], bone: BN(i), k: 0.03 });
        if (i) S.limb(P(i - 1), P(i), SEG[i - 1][2] * 0.86, r * 0.86, { bone: BN(i - 1), bone2: BN(i), k: 0.02 });
      });
      S.limb(P(6), TIP, 0.055, 0.024, { bone: BN(6), k: 0.02 });
    });
    S.with({ bone: 'head' }, () => {
      S.ball(H, HR, { k: 0.016 });
      S.both(() => S.ball(add(H, [0.11, -0.085, 0.0]), [0.14, 0.12, 0.16], { k: 0.06 }));
      // Muzzle: short and broad with a softly flattened face.
      S.limb(add(SN, SND, -0.06), add(SN, SND, 0.07), 0.142, 0.118, { k: 0.018, flat: 0.84, up: [0, SND[2], -SND[1]] });
      S.carve(() => S.ball(add(SN, SND, 0.44), [0.3, 0.3, 0.3], { dir: SND }), 0.04);
    });
    // Red Y-shaped osmeterium.
    S.shell({ res: 0.004, tris: 2200, color: 'red', group: 'ant' }, () => S.with({ bone: 'ant' }, () => {
      S.limb(add(ANT, [0, -0.06, -0.012]), add(ANT, [0, 0.012, 0.025]), 0.021, 0.025, { k: 0.02 });
      S.both(() => S.tube([add(ANT, [0, 0.012, 0.025]), add(ANT, [0.09, 0.032, 0.025]), add(ANT, [0.185, 0.058, 0.005])], [0.022, 0.028, 0.04], { k: 0.02 }));
    }));
    // Tail club.
    S.gem(add(TIP, [0, 0.012, -0.004]), 0.024, { color: 'club', bone: 'club', nu: 12, seg: 8 });
    S.spike(null, null, 0.04, { pts: [add(TIP, [0, 0.01, 0]), add(TIP, [0, 0.08, -0.015]), add(TIP, [0, 0.15, -0.025]), add(TIP, [0, 0.21, -0.028]), add(TIP, [0, 0.25, -0.026]), add(TIP, [0, 0.272, -0.024]), add(TIP, [0, 0.28, -0.023])], radii: [0.01, 0.016, 0.034, 0.046, 0.04, 0.024, 0.006], color: 'club', bone: 'club', nu: 16, seg: 20 });
    S.both(() => NUBS.forEach((c, i) => {
      S.bone('nub' + i + 'L', BN(i), c);
      S.gem(c, [0.05, 0.052, 0.05], { color: 'cream', nu: 14, seg: 10 });
    }));
  },
  attach(ctx) {
    once(ctx, (g, bi) => {
      const aux = g.attributes.aAux.array, p0 = g.attributes.aP0.array;
      reweigh(g, (x, y, z, b, i) => {
        if (p0[i * 4 + 1] < 128 || p0[i * 4 + 3] < 128 || p0[i * 4] < 128) return null;
        let s = along(y, z);
        // Keep the face rigid.
        const hd = Math.hypot(x / HR[0], (y - H[1]) / HR[1], (z - H[2]) / HR[2]);
        if (aux[i * 4 + 1] > 128 && (hd < 1.08 || z > 0.2)) s = Math.min(s, z < 0.15 ? s * (1 - smooth(0.51, 0.61, y)) : 0);
        s = clamp(s, 0, SPINE.length - 1.0001);
        const k = Math.floor(s), w = smooth(0.15, 0.85, s - k);
        return [[bi[SPINE_B[k]], 1 - w], [bi[SPINE_B[k + 1]], w]];
      });
    });
    return {};
  },
  glslHead: LIB,
  glsl: /* glsl */`
  float isHead = smoothstep(.3, .7, vAux.y);
  float plain = step(.5, min(min(vP0.x, vP0.y), vP0.w));
  if (plain > .5) {
    vec3 acc = vec3(0.); float wsum = 1e-12, ring = 1., seam = 1., wedge = 1.;
    ${segCode}
    acc /= wsum;
    float r = acc.y;
    float bodyK = 1.-isHead;
    float belly = acc.x - r*1.02;
    col = mix(col, mix(uPal[3], uPal[1], .4), kFill(ring)*bodyK*smoothstep(.0,.01,belly));
    vec3 cream = mix(uPal2[1], uPal[1], smoothstep(0., .45, p.y));
    cream = mix(cream, cream*vec3(.7,.58,.48), kFill(seam-.004)*.8);
    col = mix(col, cream, kFill(belly)*bodyK);
    // small dark gaps between the chest cushions
    float gap = min(wedge, max(cEll(vec2(p.x, p.y-.54), vec2(.15, .05)), .1 - p.z));
    col = mix(col, vec3(.035,.045,.03), kFill(gap)*bodyK);
  }`,
  glslFace: /* glsl */`{
    ${project(EYE, EYE_N)}
    if (ed > -.14 && length(e) < .22) {
      e = cRot(-.18)*e;
      vec2 er = vec2(.08, .096);
      float blink = uEye.x, angry = uEye.y, happy = smoothstep(.35,.6,uEye.z), hurt = smoothstep(.35,.6,uEye.w);
      float outer = cEll(e + vec2(.006, .004), er + vec2(.024, .022));
      col = mix(col, mix(uPal2[3], uPal[3], smoothstep(-.1,.06,e.y)), kFill(outer));
      col = mix(col, uLine*.6, kFill(abs(outer)-.002)*.3);
      er *= 1.+uEye2.z*.06;
      float ux = clamp(e.x/er.x, -1.2, 1.2), bow = max(1.-ux*ux, 0.);
      float cy = -er.y*.25;
      float top = mix(er.y*1.15, cy, blink) - angry*(er.y*.5 - er.y*.45*ux)*(1.-blink) - bow*er.y*.15*blink;
      float bot = mix(-er.y*1.15, cy, blink) - bow*er.y*.15*blink + angry*er.y*.12*(1.-blink);
      float vis = 1.-max(happy,hurt);
      float ap = max(cEll(e, er), max(e.y-top, bot-e.y));
      float inside = kFill(ap)*vis*(1.-smoothstep(.9,1.,blink));
      vec2 g = vec2(e.x*side, e.y) - vec2(uEye2.x, uEye2.y)*er*.15;
      vec3 ec = mix(vec3(.07,.09,.1), vec3(.012,.014,.02), smoothstep(-.9,-.1,e.y/er.y));
      float gl = max(kFill(cEll(g-vec2(er.x*.25, er.y*.4-angry*er.y*.3), vec2(er.x*.36, er.y*.3))), kFill(length(g-vec2(-er.x*.35,-er.y*.45))-er.x*.14));
      ec = mix(ec, vec3(1.), gl);
      col = mix(col, ec, inside); gEye = inside; gGlint = gl*inside;
      float shut = kFill(max(abs(e.y-(cy-bow*er.y*.15))-.007*(.4+.6*bow), abs(e.x)-er.x*.95))*smoothstep(.8,.95,blink)*vis;
      col = mix(col, vec3(.03,.03,.03), max(shut, max(kFill(kHappy(e, er.x*.85, .009))*happy, kFill(kHurt(e, er.x*.9, .009))*hurt)));
    }
    // snout crease and a small mouth that only shows when open
    vec3 so = p - ${v3(SN)}; vec3 sd = ${v3(SND)}; vec3 su = ${v3([0, SND[2], -SND[1]])};
    vec2 m = vec2(so.x, dot(so, su)); float mz = dot(so, sd);
    if (mz > .08) {
      float cr = abs(cEll(m, vec2(.088, .073))) - .0032;
      col = mix(col, uLine, kFill(cr)*.5);
      float op = uFace.x;
      vec2 mm = m - vec2(0., -.004); float md = max(cEll(mm, vec2(.036+.016*op, .006+.04*op)), mm.y - .012*op - .004);
      float ok = smoothstep(.22,.4,op);
      col = mix(col, uLine*.5, kFill(md-.004)*ok);
      float inn = kFill(md)*ok;
      col = mix(col, mix(vec3(.85,.3,.3), vec3(.3,.04,.06), smoothstep(-.03,-.015,mm.y)), inn); gIn = inn;
    }
  }`,
  anim: {
    plan: 'serpent', cadence: 10, energy: 0.6, fall: 'none', pose,
    battle: { hy: 0.02, lean: 0.08, hp: -0.05, angry: 0.5, tLift: 0.4, wag: 0.4, fzL: 0, fzR: 0, up: 0.3, fw: 0, bend: 0 },
    windup: { ...wind, fw: 0, bend: 0, flap: 0, aux: 0 },
    strike: { ...strike, fw: 0, flap: 0, aux: 0 },
    ...clipSet({
      intro: clip(1.3, [[0, { ...crouch, sq: 0.2, blink: 1, aux2: -0.5 }], [0.14, { ...crouch, angry: 0.4 }], [0.28, { y: 0.16, sq: -0.1, hy: 0.06, lean: -0.15, hp: -0.2, mouth: 0.8, wide: 1, tLift: 0.8, up: 1 }, 'out'], [0.4, { ...crouch, angry: 0.8 }, 'in'], [0.55, { ...cheerUp, shake: 0.5 }, 'back'], [0.8, cheerUp], [1, {}]]),
      charge: clip(1.1, [[0, {}], [0.25, charge, 'out'], [0.8, { ...charge, hy: -0.08, glow: 1, shake: 1, aux2: 1.3, mouth: 0.3 }], [1, {}]]),
      hit: clip(0.6, [[0, { ...hit, sq: 0.16 }], [0.2, hit, 'out'], [0.55, { hz: -0.02, lean: 0.1, hp: 0.1, angry: 0.6, blink: 0.4 }], [1, {}]], { scaled: true }),
      faint: clip(1.1, [[0, hit], [0.25, { ...hit, hurt: 0.7, blink: 0.5, roll: 0.1 }, 'out'], [0.45, { ...ko, down: 0.2, roll: -0.1, hp: 0.3 }], [0.75, ko, 'in'], [0.85, { ...ko, y: 0.05, sq: 0.06 }, 'out'], [1, ko]], { hold: true }),
      guard: clip(0.9, [[0, {}], [0.2, guard, 'back'], [0.75, { ...guard, glow: 0 }], [1, {}]]),
      happy: clip(1.4, [[0, {}], [0.12, land, 'out'], [0.3, { ...joy, hr: -0.2 }, 'out'], [0.46, land, 'in'], [0.64, { ...joy, hr: 0.2 }, 'out'], [0.8, land, 'in'], [1, {}]]),
      taunt: clip(1.2, [[0, {}], [0.2, { hy: 0.07, lean: -0.25, hp: -0.2, hr: 0.25, side: 0.15, angry: 0.5, mouth: 0.5, aux2: 1.2, wag: 1.2, tLift: 0.8, upL: 1 }, 'back'], [0.4, { hy: 0.06, lean: -0.2, hp: -0.15, hr: -0.25, side: -0.15, angry: 0.5, mouth: 0.8, aux2: 1, wag: 1.2, tLift: 0.8, upR: 1 }], [0.6, { hy: 0.07, lean: -0.25, hp: -0.2, hr: 0.25, side: 0.15, angry: 0.5, mouth: 0.5, aux2: 1.2, wag: 1.2, tLift: 0.8, upL: 1 }], [0.8, { hy: 0.03, angry: 0.5, aux2: 0.5 }], [1, {}]]),
    }, strikeClips('attack', 0.75, 0.55, [[0.3, wind, 'out']], [[0.46, strike, 'snap'], [0.68, { ...strike, hz: 0.15, mouth: 0.5 }]]),
    strikeClips('shoot', 1.0, 0.8, [[0.28, inhale, 'out']], [[0.4, exhale, 'snap'], [0.78, { ...exhale, hz: 0.09, shake: 0.3 }]])),
    fidgets: [
      clip(2.6, [[0, {}], [0.2, { hy: 0.1, lean: -0.1, hyaw: 0.7, hr: 0.15, aux2: 0.4 }], [0.45, { hy: 0.1, lean: -0.1, hyaw: 0.7, hr: 0.15, aux2: 0.6 }], [0.65, { hy: 0.1, lean: -0.1, hyaw: -0.7, hr: -0.15, aux2: 0.4 }], [0.85, { hy: 0.1, hyaw: -0.6, hr: -0.1 }], [1, {}]]),
      clip(2.0, [[0, {}], [0.2, { lean: 0.55, hp: 0.35, hz: 0.05, mouth: 0.8, tLift: 0.6 }], [0.35, { lean: 0.55, hp: 0.45, hz: 0.05, mouth: 0, tLift: 0.6, wag: 0.6 }], [0.5, { lean: 0.55, hp: 0.35, hz: 0.05, mouth: 0.8, tLift: 0.6, wag: 0.6 }], [0.65, { lean: 0.55, hp: 0.45, hz: 0.05, mouth: 0, tLift: 0.6, wag: 0.6 }], [0.82, { happy: 1, puff: 0.8, hp: -0.1 }], [1, {}]]),
      clip(1.6, [[0, {}], [0.25, { hr: 0.3, side: 0.15, wide: 1, aux2: 1, tLift: 0.8, wag: 1 }], [0.55, { hr: -0.3, side: -0.15, wide: 1, aux2: 1, tLift: 0.8, wag: 1 }], [0.8, { hr: 0.1, aux2: 0.3 }], [1, {}]]),
    ],
  },
});
