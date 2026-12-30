// Shared helpers for Gloom, Vileplume and Parasect: the pear-shaped body, stubby limbs and
// waddling rig of the two flowers, plus surface and shading utilities used by all three.
import * as THREE from 'three';
import { mon, clip, action, stance, V, arr, v2, v3, f, curve, keys, frames, chainW, place, facing, Spring, Limb, turn, rot, ground, pivotAbout, clamp, smooth } from './oddish.js';
import { lerp, rng } from '../../../core.js';

export { mon, clip, action, stance, V, arr, v2, v3, f, curve, keys, chainW, place, facing, Spring, Limb, turn, rot, ground, pivotAbout, clamp, smooth, lerp, rng };

export const AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0), AZ = new THREE.Vector3(0, 0, 1);
export const enc = (x) => x * 0.5 + 0.5;
export const TAU = Math.PI * 2;

// ---------- surfaces ----------
/**
 * Closed tube along a curve with rounded ends. rad(t) -> radius or [rx, ry].
 * attr(t, a, p) -> vertex attributes.
 */
export function tube(X, c, nu, nv, up, rad, attr, o = {}) {
  const len = c.getLength(), cap0 = o.cap0 ?? 1, cap1 = o.cap1 ?? 1;
  const R = (t) => { const r = rad(t); return Array.isArray(r) ? r : [r, r]; };
  const r0 = Math.max(...R(0)) * cap0, r1 = Math.max(...R(1)) * cap1;
  const F = frames(c, nv, up, o.twist);
  const rows = [];
  const nc = o.nc ?? 3;
  if (r0 > 0) for (let i = nc; i > 0; i--) { const a = (i / nc) * Math.PI / 2; rows.push({ F: F[0], t: 0, off: -Math.sin(a) * r0, k: Math.cos(a) }); }
  for (let j = 0; j <= nv; j++) rows.push({ F: F[j], t: j / nv, off: 0, k: 1 });
  if (r1 > 0) for (let i = 1; i <= nc; i++) { const a = (i / nc) * Math.PI / 2; rows.push({ F: F[nv], t: 1, off: Math.sin(a) * r1, k: Math.cos(a) }); }
  return X.grid(nu, rows.length - 1, (u, v, i, j) => {
    const { F: fr, t, off, k } = rows[j], a = u * TAU, [rx, ry] = R(t);
    const p = fr.C.clone().addScaledVector(fr.T, off).addScaledVector(fr.S, Math.cos(a) * rx * k).addScaledVector(fr.N, Math.sin(a) * ry * k);
    return { p, ...attr(t, a, p) };
  }, { wrap: true });
}

/** Replace the normals at the two poles of the last wrapped grid. */
export function poles(X, nu, nv, n0, n1) {
  const base = X.n - (nu + 1) * (nv + 1);
  for (let i = 0; i <= nu; i++) for (const [j, n] of [[0, n0], [nv, n1]]) { const k = (base + j * (nu + 1) + i) * 3; X.nor[k] = n.x; X.nor[k + 1] = n.y; X.nor[k + 2] = n.z; }
}

/** Rigid segment of a jointed limb from a to b. */
export function segment(X, a, b, radii, bone, attr = {}, o = {}) {
  const A = V(a), B = V(b);
  return tube(X, new THREE.LineCurve3(A, B), o.nu || 10, o.nv || 6, o.up || [0, 0, 1], (t) => keys(radii, t), (t) => ({ w: [[bone, 1]], ...attr(t) }), o);
}

/**
 * Lens-shaped blade along a curve. o: { w(t), th(t), fold(s, t, w), nu, nv, up, twist, attr(u, t, top, p) }.
 * Each half runs from the midrib on top, around the edge and back underneath.
 */
export function blade(X, c, o) {
  const nu = o.nu || 6, nv = o.nv || 20, F = frames(c, nv, o.up, o.twist), ring = nu * 2;
  for (const sd of [1, -1]) {
    X.grid(ring, nv, (u, v, i, j) => {
      const { C, S, N } = F[j], top = i <= nu, s = top ? i / nu : (ring - i) / nu;
      const w = Math.max(o.w(v), 0.0012), th = o.th(v), lens = Math.sqrt(Math.max(0, 1 - s * s));
      const y = (o.fold ? o.fold(s, v, w, sd) : 0) + (top ? th * 0.6 : -th * 0.8) * lens;
      const p = C.clone().addScaledVector(S, sd * s * w).addScaledVector(N, y);
      return { p, ...o.attr(sd * s, v, top, p) };
    }, { flip: sd > 0 });
  }
}

/** GLSL accumulating the distance to a list of elliptical spots [x, y, rx, ry, rot] into `out`. */
export function spots2(list, P = 'sp', out = 'sd') {
  return list.map(([x, y, rx, ry, a]) => `${out} = min(${out}, cEll(cRot(${f(a)})*(${P}-${v2(x, y)}), ${v2(rx, ry)}));`).join('\n');
}

export const GLSL_HEAD = /* glsl */`
// distance to a quadratic arc from a to b bowed through c, tapered at both ends
float vArc(vec2 p, vec2 a, vec2 c, vec2 b, float r){
  float d = 1e3; vec2 prev = a;
  for (int i = 1; i <= 8; i++) {
    float t = float(i)/8., s = 1.-t; vec2 cur = s*s*a + 2.*s*t*c + t*t*b;
    vec2 pa = p-prev, ba = cur-prev; float h = clamp(dot(pa,ba)/dot(ba,ba),0.,1.);
    float k = (float(i-1)+h)/8.;
    d = min(d, length(pa-ba*h) - r*(.35+.65*sqrt(max(sin(k*3.14159),0.))));
    prev = cur;
  }
  return d;
}
float vHash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float vNoise(vec2 p){ vec2 i=floor(p), u=fract(p); u=u*u*(3.-2.*u); return mix(mix(vHash(i),vHash(i+vec2(1,0)),u.x), mix(vHash(i+vec2(0,1)),vHash(i+vec2(1,1)),u.x), u.y); }
// happy ^ and hurt > eyes around the origin, R ~ half size
float vExpr(vec2 e, float R, float w, float hap, float hurt){
  vec2 hp = e-vec2(0.,-R*.55);
  float happy = cFill(max(abs(length(hp*vec2(1.,.95))-R)-w, -hp.y+R*.25))*step(.5,hap);
  float hd = min(cSeg(e, vec2(R*.8,R*.75), vec2(-R*.75,0.)), cSeg(e, vec2(R*.8,-R*.75), vec2(-R*.75,0.)))-w;
  return max(happy, cFill(hd)*step(.5,hurt)*(1.-step(.5,hap)));
}
`;

// ---------- flower body ----------
/**
 * Pear-shaped bulb with stubby arms and splayed feet.
 * g: { y, rx, ry, rz, taper, arm: [shoulder, elbow, hand], armR, hip, knee, ankle, toe, footR }
 */
export function flowerBody(g) {
  const G = { ...g };
  G.balls = [
    [[0, G.y, 0], [G.rx, G.ry, G.rz], 0.04],
    [[0, G.y - G.ry * 0.3, 0.004], [G.rx * 1.04, G.ry * 0.7, G.rz * 1.04], 0.1],
    [[0, G.y + G.ry * 0.42, -0.004], [G.rx * G.taper, G.ry * 0.72, G.rz * G.taper], 0.12],
  ];
  const A = V(G.ankle), T = V(G.toe), K = V(G.knee), H = V(G.hip);
  G.legC = curve([H, K, A.clone().lerp(K, 0.25), A.clone().lerp(T, 0.18).setY(A.y - 0.008), A.clone().lerp(T, 0.55), T]);
  return G;
}

export function buildFlowerBody(S, G) {
  S.bone('hips', 'root', [0, G.hip[1] + 0.04, 0]);
  for (const [c, r, k] of G.balls) S.ball(c, r, { k });
  const [sh, el, hd] = G.arm, [r0, r1, r2] = G.armR;
  const root = arr(V(sh).lerp(V(el), -0.4)), mid = arr(V(sh).lerp(V(el), 0.5));
  S.both(() => {
    S.bone('shL', 'hips', sh); S.bone('elL', 'shL', el);
    S.with({ group: 'limb' }, () => {
      S.limb(root, mid, r0 * 1.15, lerp(r0, r1, 0.5), { bone: 'hips', bone2: 'shL', k: 0.05 });
      S.limb(mid, el, lerp(r0, r1, 0.5), r1, { bone: 'shL', k: 0.015 });
      S.limb(el, hd, r1, r2, { bone: 'elL', k: 0.015 });
    });
    S.bone('thighL', 'hips', G.hip); S.bone('calfL', 'thighL', G.knee); S.bone('toeL', 'calfL', G.ankle);
  });
}

function paramOf(c, p) {
  let best = 0, bd = 1e9; const q = V(p);
  for (let i = 0; i <= 200; i++) { const d = c.getPointAt(i / 200).distanceToSquared(q); if (d < bd) { bd = d; best = i / 200; } }
  return best;
}

/** Thin ankles and flat splayed feet as smooth tubes rooted inside the body. */
export function flowerLegs(X, G, tag) {
  const [a0, a1, a2] = G.footR;
  const tk = paramOf(G.legC, G.knee), ta = paramOf(G.legC, G.ankle);
  const dir = V(G.toe).sub(V(G.ankle)).setY(0).normalize();
  X.both(() => {
    tube(X, G.legC, 12, 22, [dir.z, 0, -dir.x], (t) => {
      if (t < ta) { const r = lerp(a0 * 1.25, a0, smooth(0, ta * 0.7, t)) + 0.007 * smooth(ta * 0.7, ta, t); return [r, r]; }
      const k = (t - ta) / (1 - ta), r = keys([a0 + 0.007, a1, a2, a2], k);
      // x is vertical along the foot, y runs across it
      return [r * lerp(1, 0.78, smooth(0, 0.5, k)), r * lerp(1, 1.12, smooth(0, 0.6, k))];
    }, (t, a, p) => {
      if (p.y < 0.004) p.y = 0.004 + (p.y - 0.004) * 0.15;
      return { w: chainW(['thighL', 'calfL', 'toeL'], [0, tk, ta + 0.04], t, 0.07), tag, ao: 0.5 + 0.5 * smooth(tk * 0.6, ta, t) };
    }, { cap0: 0, nc: 4 });
  });
}

// ---------- flower animation ----------
// up/fw/bend: arms. aux: bloom opens (+) / closes (-). aux2: bloom tips forward (+) / back (-).
// flap: petals or leaves lift (+) / droop (-). wag: wiggle. ear: flutter. beat: feet kick.
// tLift: bloom swells. tCurl: bloom rolls sideways. fold: tuck in to guard.
export function flowerAnim(o = {}) {
  const hop = o.hop ?? 1, slow = o.slow ?? 1;
  const wind = { hz: -0.05, hy: -0.03, lean: -0.28, twist: -0.3, sq: 0.1, angry: 1, up: 0.5, fw: -0.6, aux: -0.5, aux2: -1, flap: 0.3, fzL: 0.03 };
  const strike = { hz: 0.1, hy: -0.01, y: 0.03 * hop, lean: 0.32, twist: 0.25, sq: -0.08, angry: 1, mouth: 1, up: 0.5, fw: 1, aux: 0.3, aux2: 1, flap: -0.2, fzL: 0.08, fzR: -0.05, fyR: 0.03 };
  const inhale = { hz: -0.04, hy: -0.03, lean: -0.28, sq: 0.1, puff: 1, angry: 0.8, up: 0.3, fw: -0.4, aux: -1, aux2: -0.7, tLift: -0.6, glow: 0.5 };
  const exhale = { hz: 0.06, hy: -0.02, lean: 0.25, sq: -0.06, angry: 1, mouth: 1.2, up: 0.6, fw: -0.5, aux: 1, aux2: 0.8, flap: 0.4, tLift: 1, glow: 0.7, shake: 0.5, ear: 0.8, fx: 0.02 };
  const atk = action(0.75 * slow, 0.55 * slow, wind, strike, { ...strike, hz: 0.07, y: 0, mouth: 0.6, aux2: 0.7, fyR: 0, twist: 0.1 });
  const sht = action(1.0 * slow, 0.8 * slow, inhale, exhale, { ...exhale, hz: 0.04, shake: 0.3, tLift: 0.6 }, [0.28, 0.4, 0.78]);
  const hit = { z: -0.07, hz: -0.03, lean: -0.38, hr: 0.25, sq: 0.12, hurt: 1, mouth: 0.8, up: 0.9, fw: 0.4, aux: 0.6, aux2: -0.6, flap: 0.5, fyL: 0.04, fzL: 0.05, ear: 1 };
  const land = { hy: -0.03, sq: 0.13, happy: 1, mouth: 0.6, blush: 1, up: 0.4, aux: 0.5, flap: -0.4, wag: 1, tLift: -0.4 };
  const cheer = { y: 0.16 * hop, sq: -0.09, lean: -0.15, happy: 1, mouth: 1, blush: 1, up: 1.3, fw: 0.2, aux: 1, flap: 0.8, wag: 1.5, fy: 0.03, fx: 0.03, beat: 1, tLift: 0.6 };
  const ko = { down: 1, blink: 1, mouth: 0.3, flap: -0.8, aux: -0.3, sq: 0.05, up: 0.2, fw: 0.3 };
  const crouch = { hy: -0.035, sq: 0.13, lean: 0.15, aux: -1, flap: -0.3, fw: 0.4, up: -0.1, tLift: -0.6 };
  const taunt = (s) => ({ side: 0.28 * s, hx: -0.03 * s, hr: 0.2 * s, lean: -0.12, mouth: 0.6, angry: 0.4, wag: 1.5, aux: 0.5, tCurl: 0.6 * s, [s > 0 ? 'upL' : 'upR']: 1.1, [s > 0 ? 'fyL' : 'fyR']: 0.04, fx: 0.02 });
  const guard = { hy: -0.035, sq: 0.12, lean: 0.18, fold: 1, aux: -0.8, aux2: 0.8, flap: -0.3, blink: 0.6, angry: 0.8, fx: 0.02, up: 0.5, fw: 1.2, bend: 1 };
  const charge = { hy: -0.035, sq: 0.1, lean: 0.1, angry: 1, glow: 0.5, shake: 0.4, aux: -0.9, flap: 0.4, fx: 0.02, up: 0.3, fw: 0.5, bend: 0.8, tLift: -0.5 };
  const roar = { lean: -0.2, sq: -0.06, aux: 1.1, flap: 0.6, mouth: 1, angry: 0.8, wag: 1.5, up: 1.1, fw: 0.1, tLift: 0.8, aux2: -0.4 };
  const clips = {
    intro: clip(1.3 * slow, [[0, { ...crouch, sq: 0.2, blink: 1, aux: -1.3 }], [0.14, { ...crouch, aux: -1.2 }], [0.3, { y: 0.15 * hop, sq: -0.1, aux: 1.2, flap: 0.7, mouth: 1, wide: 1, fy: 0.03, fx: 0.03, up: 1.2, tLift: 0.8 }, 'out'], [0.44, { ...land, happy: 0, blush: 0, mouth: 0.4, angry: 0.6 }, 'in'], [0.58, { ...roar, shake: 0.4 }, 'back'], [0.82, { ...roar, lean: -0.15, aux: 0.9, mouth: 0.8, wag: 1.2 }], [1, {}]]),
    attack: atk.slow, shoot: sht.slow,
    charge: clip(1.1, [[0, {}], [0.25, charge, 'out'], [0.85, { ...charge, hy: -0.04, glow: 1, shake: 1, mouth: 0.4, ear: 1, aux: -0.5, tLift: 0.8, up: 0.5 }], [1, {}]]),
    hit: clip(0.6, [[0, { ...hit, sq: 0.18 }], [0.2, hit, 'out'], [0.55, { hz: -0.01, lean: 0.12, angry: 0.6, blink: 0.4, aux2: 0.4, up: 0.2 }], [1, {}]], { scaled: true }),
    faint: clip(1.1, [[0, hit], [0.25, { ...hit, hurt: 0.6, blink: 0.5, side: 0.3, fyL: 0, aux: 0.3 }, 'out'], [0.45, { down: 0.25, blink: 0.8, side: -0.3, flap: -0.6, mouth: 0.3 }], [0.75, ko, 'in'], [0.85, { ...ko, y: 0.03, sq: 0.1 }, 'out'], [1, ko]], { hold: true }),
    guard: clip(0.9, [[0, {}], [0.2, { ...guard, glow: 0.3 }, 'back'], [0.75, guard], [1, {}]]),
    happy: clip(1.4 * slow, [[0, {}], [0.12, land, 'out'], [0.3, cheer, 'out'], [0.46, land, 'in'], [0.64, { ...cheer, hr: 0.3, twist: 0.3, tCurl: 0.5 }, 'out'], [0.8, land, 'in'], [1, {}]]),
    taunt: clip(1.2 * slow, [[0, {}], [0.18, taunt(1), 'back'], [0.38, taunt(-1)], [0.58, taunt(1)], [0.78, taunt(-1)], [1, {}]]),
  };
  const fidgets = [
    clip(2.6, [[0, {}], [0.2, { hyaw: 0.9, hr: 0.25, upL: 0.3 }], [0.45, { hyaw: 0.9, hr: 0.25, upL: 0.3 }], [0.65, { hyaw: -0.8, hr: -0.2, upR: 0.3 }], [0.85, { hyaw: -0.8, hr: -0.2, upR: 0.3 }], [1, {}]]),
    clip(1.5, [[0, {}], [0.15, { side: 0.25, hr: 0.3, blink: 1, wag: 2, aux: 0.6, tCurl: 0.8, up: 0.5 }], [0.3, { side: -0.25, hr: -0.3, blink: 1, wag: 2, aux: 0.6, tCurl: -0.8, up: 0.5 }], [0.45, { side: 0.22, hr: 0.25, blink: 1, wag: 2, aux: 0.6, tCurl: 0.7, up: 0.5 }], [0.6, { side: -0.18, hr: -0.2, blink: 1, wag: 1.5, aux: 0.4, tCurl: -0.5, up: 0.3 }], [0.8, { happy: 1, mouth: 0.5 }], [1, {}]]),
    clip(2.4, [[0, {}], [0.3, { hy: 0.012, lean: -0.25, sq: -0.08, happy: 1, mouth: 0.5, aux: 1, flap: 0.6, blush: 0.6, up: 1.2, tLift: 0.6 }], [0.7, { hy: 0.012, lean: -0.25, side: 0.15, sq: -0.08, happy: 1, mouth: 0.4, aux: 1, flap: 0.6, blush: 0.6, up: 1.2, tLift: 0.5 }], [1, {}]]),
    clip(2.0, [[0, {}], [0.2, { side: 0.2, hr: 0.3, upR: 1.2, happy: 1, mouth: 0.5, wag: 1 }], [0.35, { side: 0.2, hr: 0.3, upR: 0.8, happy: 1, mouth: 0.5, wag: 1 }], [0.5, { side: 0.2, hr: 0.3, upR: 1.25, happy: 1, mouth: 0.5, wag: 1 }], [0.65, { side: 0.2, hr: 0.3, upR: 0.8, happy: 1, mouth: 0.5, wag: 1 }], [0.8, { side: 0.15, hr: 0.25, upR: 1.1, happy: 1, mouth: 0.4 }], [1, {}]]),
  ];
  const anim = {
    plan: 'custom', fall: 'none', cadence: o.cadence ?? 11, energy: o.energy ?? 1, stride: 0, lift: 0,
    battle: stance({ hy: -0.012, lean: 0.08, angry: 0.5, aux: 0.3, up: 0.35, fw: 0.3, fzL: 0.03, fzR: -0.03, fx: 0.01 }),
    windup: stance(wind), strike: stance({ ...strike, y: 0 }),
    clips, fast: { attack: atk.fast, shoot: sht.fast }, fidgets,
  };
  o.custom?.({ anim, clips, fidgets, wind, strike, inhale, exhale, hit, land, cheer, ko, crouch, guard, charge, roar });
  return anim;
}

/**
 * Rig for the flower body. o: { fall: [tilt, spin, roll], slump, feetFwd, armMax, armFwd, stride, k, twirl(ctx), bloom(ctx, st) }.
 * `st` carries smoothed secondary motion for the bloom.
 */
export function flowerRig(G, o = {}) {
  const PIV = new THREE.Vector3(0, G.y, 0), fall = o.fall || [-0.3, 0.5, 1.1];
  const armMax = o.armMax ?? 1.3, armFwd = o.armFwd ?? 1, stride = o.stride ?? 0.06, k = o.k ?? 1;
  return (ctx) => {
    const { B } = ctx;
    const sides = ['L', 'R'].map((s, i) => ({ s, sg: i ? -1 : 1, L: new Limb(B['thigh' + s], B['calf' + s], B['toe' + s], [i ? -0.3 : 0.3, 0, 1]), sh: B['sh' + s], el: B['el' + s], arm: new Spring(110, 9, 0.6) }));
    const tgt = new THREE.Vector3(), rest = new THREE.Vector3(), q = new THREE.Quaternion();
    const st = { wig: 0, sx: new Spring(80, 7, 0.5), sz: new Spring(80, 7, 0.5), sy: new Spring(100, 8, 0.5), swell: new Spring(140, 10, 2), open: new Spring(120, 11, 2) };
    const bloom = o.bloom?.(ctx, st);
    return {
      pose(c) {
        const { o: P, t, dt, mv, bat, gait, vel, pivot } = c;
        const dn = clamp(P.down, 0, 1), live = 1 - dn, s = Math.sin(gait), co = Math.cos(gait), hop = Math.abs(co);
        pivot.position.set(P.x + Math.sin(t * 71) * P.shake * 0.005, P.y + hop * 0.025 * mv, P.z);
        pivot.rotation.set(P.tilt + dn * fall[0], P.spin + dn * fall[1] + (o.twirl ? o.twirl(c) : 0), P.roll + dn * fall[2]);
        const sq = clamp(P.sq + (0.025 - hop * 0.05) * mv, -0.25, 0.3) * 0.75;
        pivot.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
        pivotAbout(ctx, PIV); pivot.position.y -= (1 - pivot.scale.y) * PIV.y;

        const h = B.hips, r = h.userData.rest;
        h.position.set(r.x + P.hx + s * 0.012 * mv, r.y + clamp(P.hy, -0.045, 0.02) - 0.01 * mv - dn * (o.slump || 0), r.z + P.hz);
        rot(h, clamp((P.lean * 0.7 + P.hp * 0.45) * k, -0.45, 0.45), (P.twist * 0.5 + clamp(P.hyaw * 0.45, -0.4, 0.4)) + s * 0.1 * mv, (P.side * 0.65 + P.hr * 0.55) * k + s * 0.14 * mv);
        h.scale.setScalar(1 + P.puff * 0.04);

        st.wig += dt * (2.2 + P.wag * 8 + P.ear * 10 + mv * 4);
        st.sx.v -= vel.x * dt * 8; st.sz.v -= vel.z * dt * 8; st.sy.v -= vel.y * dt * 8;
        Object.assign(st, { lx: st.sx.step(0, dt), lz: st.sz.step(0, dt), ly: st.sy.step(0, dt), sw: st.swell.step(P.tLift, dt), op: st.open.step(P.aux, dt), dn, live });
        bloom?.(c, st);

        for (const S of sides) {
          const { s: n, sg, L } = S, ph = sg > 0 ? s : -s, lift = Math.max(0, sg > 0 ? co : -co);
          // arms
          S.arm.v -= vel.y * dt * 8;
          const lag = S.arm.step(0, dt);
          const idle = Math.sin(t * 2.4 + sg) * 0.06 * live + Math.sin(t * 6 + sg) * 0.08 * bat * live;
          const flutter = Math.sin(st.wig * 1.4 + sg * 1.5) * 0.18 * Math.min(P.wag, 1.5);
          const up = clamp(P['up' + n] + idle + flutter + lag + Math.abs(s) * 0.25 * mv, -0.4, armMax);
          const fw = P['fw' + n] * (1 - 0.4 * mv), bend = P.bend - 0.3 * mv;
          S.sh.quaternion.identity();
          const reach = clamp(fw, -0.8, 1.3), fwd = Math.max(reach, 0) * armFwd, back = Math.max(-reach, 0);
          turn(S.sh, AZ, sg * up * 0.75);
          turn(S.sh, AY, -sg * (fwd * 0.5 - back * 0.5));
          turn(S.sh, AX, -fwd * 0.25);
          rot(S.el, 0, -sg * (bend * 0.4 + fwd * 0.15), sg * (up * 0.2 + flutter * 0.6 + lag * 0.5 + bend * 0.2));
          // legs
          tgt.copy(L.rest);
          tgt.x += sg * P.fx; tgt.z += P['fz' + n] * 0.7 + P.hz * 0.5 + ph * stride * mv; tgt.y += Math.max(0, P['fy' + n]) + lift * 0.045 * mv;
          tgt.z += Math.sin(t * 16 + sg) * 0.025 * P.beat;
          if (dn > 0) tgt.lerp(rest.set(L.rest.x * 1.3, L.rest.y, L.rest.z + (o.feetFwd ?? 0.08)), dn);
          q.setFromAxisAngle(AX, -ph * 0.25 * mv * lift - P['fy' + n] * 3);
          L.solve(tgt, q);
        }
      },
      post({ o: P }) { ground(ctx, smooth(0.2, 1, P.down), 0.001); },
    };
  };
}
