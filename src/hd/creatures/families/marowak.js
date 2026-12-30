// Shared helpers for Cubone, Marowak, Diglett and Dugtrio: named pose channels, a wrapper
// around the kit creature, the burrowing rig of the Diglett line and the club-wielding
// biped rig of the Cubone line.
import * as THREE from 'three';
import { creature, clip } from '../kit/index.js';
import { clamp, lerp, smooth, damp, rng } from '../../../core.js';
import { V, f, v2, v3, faceFrame, Surfaces, Spring, Limb, rootXf, ground, pivotAbout, stance } from './oddish.js';

export { Spring, v3, faceFrame, clamp };
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const TAU = Math.PI * 2;
const AY = V3(0, 1, 0), AZ = V3(0, 0, 1);

// ---------------------------------------------------------------- pose channels

/** Maps friendly names onto spare kit channels so custom controls crossfade with the rest. */
function channels(map, alias = {}) {
  const ch = (o) => {
    const r = {};
    for (const k in o) {
      if (alias[k]) for (const a of alias[k]) r[map[a]] = o[k];
      else r[map[k] || k] = o[k];
    }
    return r;
  };
  const C = (dur, ks, extra) => clip(dur, ks.map(([t, o, e]) => [t, ch(o), e]), extra);
  /** Standard and windup-free versions of an action. `then` lists [t, pose, ease] after the strike. */
  const act = (dur, fastDur, wind, strike, then = [], t = [0.3, 0.46]) => ({
    slow: C(dur, [[0, {}], [t[0], wind, 'out'], [t[1], strike, 'snap'], ...then, [1, {}]]),
    fast: C(fastDur, [[0, wind], [0.2, strike, 'snap'], ...then.map(([k, o, e]) => [0.2 + ((k - t[1]) / (1 - t[1])) * 0.8, o, e]), [1, {}]]),
  });
  return { ch, C, act, st: (o) => stance(ch(o)), get: (o, k) => o[map[k]] };
}

// ---------------------------------------------------------------- geometry

function merge(geo, X) {
  const n0 = geo.attributes.position.count;
  const cat = (name, more, size, nrm) => {
    const a = geo.attributes[name].array, b = new a.constructor(a.length + more.length); b.set(a); b.set(more, a.length);
    geo.setAttribute(name, new THREE.BufferAttribute(b, size, nrm));
  };
  cat('position', X.pos, 3); cat('normal', X.nor, 3); cat('aAux', X.aux, 4, true); cat('aP0', X.p0, 4, true); cat('aP1', X.p1, 4, true);
  cat('skinIndex', X.si, 4); cat('skinWeight', X.sw, 4, true);
  const i0 = geo.index.array, idx = new Uint16Array(i0.length + X.idx.length); idx.set(i0);
  for (let i = 0; i < X.idx.length; i++) idx[i0.length + i] = X.idx[i] + n0;
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
}

/**
 * creature() with runtime extras.
 *   refine(geo, S)      edits the baked geometry once
 *   surfaces(X, S)      adds parametric surfaces (vAux.z > 0 marks them)
 *   rig(ctx)            -> { pose(ctx), post(ctx), dispose?() }
 *   outc                extra GLSL after lighting
 *   shader(S)           -> { head, frag, face } built after sculpting
 *   bounds              [[min], [max]] posed bounds for framing
 */
function mon(def) {
  let done = false, code = null;
  const sh = () => (code ||= def.shader ? def.shader(mod.sculpt()) : {});
  const kdef = {
    ...def,
    get glslHead() { return LIB + (sh().head || ''); },
    get glsl() { return sh().frag || ''; },
    get glslFace() { return sh().face || ''; },
    attach(ctx) {
      const geo = ctx.mesh.geometry, S = mod.sculpt();
      if (!done) {
        done = true;
        def.refine?.(geo, S);
        if (def.surfaces) { const X = new Surfaces(S); def.surfaces(X, S); merge(geo, X); }
        geo.computeBoundingBox(); geo.computeBoundingSphere();
      }
      if (def.bounds) ctx.mesh.boundingBox.set(V(def.bounds[0]), V(def.bounds[1])); else ctx.mesh.boundingBox.copy(geo.boundingBox);
      ctx.mesh.boundingSphere.copy(geo.boundingSphere); ctx.mesh.boundingSphere.radius *= 1.8;
      const u = ctx.u;
      u.uX = { value: new THREE.Vector4() };
      if (ctx.shiny) for (const [k, c] of Object.entries(def.shinyTint || {})) u[k].value.set(c);
      if (def.outc) {
        const mat = ctx.mesh.material, prev = mat.onBeforeCompile;
        mat.onBeforeCompile = (s, r) => { prev.call(mat, s, r); s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', def.outc + '\n#include <opaque_fragment>'); };
      }
      const line = ctx.pivot.children.find((c) => c !== ctx.mesh && c.isSkinnedMesh);
      if (line && def.lines) line.material.color.set(def.lines[ctx.shiny ? 1 : 0]);
      ctx.line = line;
      const rig = (ctx.rig = def.rig(ctx));
      return { update: () => rig.post?.(ctx), dispose: () => rig.dispose?.() };
    },
    anim: { ...def.anim, pose: (ctx) => ctx.rig.pose(ctx) },
  };
  const mod = creature(kdef);
  const pre = mod.preload;
  // Prepare the shared geometry while loading so the first spawn stays cheap.
  mod.preload = () => pre().then(() => { if (!done) mod.make(false)?.dispose(); });
  if (def.bounds) {
    const make = mod.make;
    mod.make = (s) => { const c = make(s); if (c) c.zoff = ((def.bounds[0][2] + def.bounds[1][2]) / 2) * c.scale; return c; };
  }
  return mod;
}

const LIB = /* glsl */`
uniform vec4 uX;
float mFill(float d){ float w = clamp(fwidth(d), 1e-5, .6)*.75; return 1.-smoothstep(-w, w, d); }
float mSmax(float a, float b, float k){ return -cSmin(-a, -b, k); }
`;

// ================================================================ Diglett line

// rise: + stretches up, - sinks into the mound.  r0..r2: extra rise per head.
// nod: head pitch. look: head yaw. w0..w2: per-head lean. wig, twirl: shaking and circling.
// quake: mound rumble. swell: body swell.
const DIG = channels({ rise: 'aux', r0: 'upL', r1: 'upR', r2: 'fwL', w0: 'fwR', w1: 'bz', w2: 'by', quake: 'aux2', swell: 'puff', nod: 'flap', wig: 'wag', look: 'fold', twirl: 'beat' });
export const dig = DIG;

const NJ = 5; // joints in each column; the last carries the head

function column(c, i) {
  const { x = 0, z = 0, r, top, dome = 1.0, lean = [0, 0], yaw = 0 } = c;
  const dh = r * dome, sh = top - dh; // shoulder height
  const eyeY = sh + dh * 0.33, noseY = sh - r * 0.16;
  const neck = noseY - r * 0.4;
  const base = 0.03;
  const J = Array.from({ length: NJ }, (_, k) => lerp(base, neck, k / (NJ - 1)));
  const bones = J.map((_, k) => (i === 0 && k === NJ - 1 ? 'head' : i === 0 && k === 0 ? 'hips' : `col${i}_${k}`));
  const rad = (y) => {
    if (y <= sh) return r * (1 + 0.025 * (1 - y / sh));
    const t = clamp((y - sh) / dh, 0, 1);
    return r * Math.pow(Math.max(0, 1 - Math.pow(t, 2.05)), 1 / 2.05);
  };
  return { ...c, i, x, z, r, top, dh, sh, eyeY, noseY, neck, J, bones, rad, lean, yaw };
}

function columnSurface(X, C, nu, nv, nb) {
  const { x, z, r, sh, dh, J, bones } = C;
  const rows = nv + nb;
  const wAt = (y) => {
    if (y >= J[NJ - 1]) return [[bones[NJ - 1], 1]];
    if (y <= J[0]) return [[bones[0], 1]];
    let k = 0; while (y > J[k + 1]) k++;
    const t = (y - J[k]) / (J[k + 1] - J[k]);
    return [[bones[k], 1 - t], [bones[k + 1], t]];
  };
  const cs = Math.cos(C.yaw), sn = Math.sin(C.yaw);
  const put = (lx, y, lz) => V3(x + lx * cs + lz * sn, y, z - lx * sn + lz * cs);
  const dir = (lx, y, lz) => V3(lx * cs + lz * sn, y, -lx * sn + lz * cs);
  const id = (C.i + 1) / 4;
  X.grid(nu, rows, (u, v, i, j) => {
    const a = u * TAU + Math.PI; // seam at the back
    let y, rr, ny = 0, nr = 1;
    if (j <= nv) { y = lerp(J[0], sh, j / nv); rr = C.rad(y); }
    else {
      const th = ((j - nv) / nb) * Math.PI / 2, e = 2 / 2.05;
      const ct = Math.pow(Math.max(0, Math.cos(th)), e), st = Math.pow(Math.max(0, Math.sin(th)), e);
      rr = r * ct; y = sh + dh * st;
      nr = Math.pow(ct, 1.05) / r; ny = Math.pow(st, 1.05) / dh;
      const l = Math.hypot(nr, ny) || 1; nr /= l; ny /= l;
    }
    const ao = lerp(0.45, 1, smooth(C.moundH * 0.6, C.moundH + r * 0.55, y));
    return { p: put(Math.sin(a) * rr, y, Math.cos(a) * rr), n: dir(Math.sin(a) * nr, ny, Math.cos(a) * nr), w: wAt(y), d: [id, 0, 0, 0], ao, tag: 1 };
  }, { wrap: true });

  // nose
  const nr = V3(r * 0.38, r * 0.225, r * 0.17), nc = [0, C.noseY, C.rad(C.noseY) - r * 0.03];
  X.grid(24, 14, (u, v) => {
    const a = u * TAU, b = (v - 0.5) * Math.PI;
    let dx = Math.cos(a) * Math.cos(b), dy = Math.sin(b), dz = -Math.sin(a) * Math.cos(b);
    // slightly squarer than an ellipsoid, flatter underneath
    const k = 1 + 0.06 * (1 - Math.abs(dy)) * Math.abs(dx);
    const px = dx * nr.x * k, py = dy * nr.y * (dy < 0 ? 0.9 : 1), pz = dz * nr.z - (px * px) / (2 * r) * 0.6;
    const n = dir(dx / nr.x, dy / nr.y, dz / nr.z).normalize();
    return { p: put(nc[0] + px, nc[1] + py, nc[2] + pz), n, w: [[bones[NJ - 1], 1]], d: [id, 1, dy * 0.5 + 0.5, dx * 0.5 + 0.5], ao: lerp(0.7, 1, smooth(-0.6, 0.4, dz)), tag: 0.6 };
  }, { wrap: true });
}

function mound(S, M, cols) {
  const R = rng(M.seed || 7), { rx, rz, h } = M, cz = M.z || 0, cl = M.clod || 0.13;
  S.bone('mound', 'root', [0, 0, 0]);
  S.with({ color: 'dirt', group: 'dirt' }, () => {
    S.ball([0, -h * 0.1, cz], [rx * 0.9, h * 0.9, rz * 0.9], { noise: 0.015, freq: 8 });
    // loose clods heaped against each body
    for (const C of cols) {
      S.ball([C.x, 0, C.z], [C.r * 1.5, h * 1.05, C.r * 1.5], { k: 0.05, noise: 0.012, freq: 10 });
      const n = Math.round(8 * (M.inner || 1));
      for (let i = 0; i < n; i++) {
        const a = ((i + R() * 0.6) / n) * TAU, d = C.r * (1.05 + R() * 0.15), s = cl * (0.6 + R() * 0.6);
        const c = [C.x + Math.sin(a) * d, h * (0.4 + R() * 0.3), C.z + Math.cos(a) * d];
        if (cols.some((o) => o !== C && Math.hypot(c[0] - o.x, c[2] - o.z) < o.r * 0.9)) continue;
        S.ball(c, [s * 1.3, s * 0.75, s], { rot: [R() - 0.5, a, R() - 0.5], k: 0.05, noise: 0.012, freq: 11 });
      }
    }
    const n = M.clods || 12;
    for (let i = 0; i < n; i++) {
      const a = ((i + R() * 0.6) / n) * TAU, d = 0.72 + R() * 0.12, s = cl * (0.75 + R() * 0.6);
      S.ball([Math.sin(a) * rx * d, h * (0.05 + R() * 0.25), cz + Math.cos(a) * rz * d], [s * 1.3, s * 0.75, s * 1.1], { rot: [R() * 0.6 - 0.3, a + R(), R() * 0.6 - 0.3], k: 0.05, noise: 0.012, freq: 11 });
    }
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5 + R() * 0.6) / n) * TAU, d = 0.9 + R() * 0.1, s = cl * (0.3 + R() * 0.3);
      S.ball([Math.sin(a) * rx * d, s * 0.15, cz + Math.cos(a) * rz * d], [s * 1.25, s * 0.8, s], { rot: [0, R() * 3, 0], k: 0.015 });
    }
  });
  // pebbles resting on the slope
  const stones = M.stones || 9;
  for (let i = 0; i < stones; i++) {
    const a = ((i + R() * 0.8) / stones) * TAU, d = 0.6 + R() * 0.32;
    const px = Math.sin(a) * rx * d, pz = cz + Math.cos(a) * rz * d;
    if (cols.some((C) => Math.hypot(px - C.x, pz - C.z) < C.r * 1.15)) continue;
    if (S.dist([px, 0.01, pz]) > 0) continue;
    const at = S.surf([px, 0.01, pz], [0, 1, 0]), nrm = norm(mix3(S.normal(at), [0, 1, 0], 0.3));
    const s = (M.stone || 0.06) * (i % 3 === 0 ? 1.3 : 0.55 + R() * 0.5);
    const q = new THREE.Quaternion().setFromUnitVectors(AY, V(nrm)).multiply(new THREE.Quaternion().setFromAxisAngle(AY, R() * 3));
    const e = new THREE.Euler().setFromQuaternion(q, 'YXZ');
    S.gem(add(at, nrm, -s * 0.05), [s * (1.1 + R() * 0.4), s * 0.6, s * (0.75 + R() * 0.25)], { rot: [e.x, e.y, e.z], color: 'stone', nu: 12, seg: 8, bone: 'mound' });
  }
}

function digShader(cols, M) {
  const each = cols.map((C) => {
    const cs = Math.cos(C.yaw), sn = Math.sin(C.yaw);
    return `if (cid < ${f(C.i + 0.5)}) { cc = ${v3([C.x, C.eyeY, C.z])}; cr = ${f(C.r)}; ctop = ${f(C.top)}; crot = mat2(${f(cs)}, ${f(sn)}, ${f(-sn)}, ${f(cs)}); cny = ${f(C.noseY)}; cph = ${f(C.i * 2.3)}; cang = ${f(C.angry || 0)}; }`;
  }).join(' else ');
  const frag = /* glsl */`
  if (vAux.z > .3) {
    float cid = vP0.x*4.-1.;
    vec3 cc = vec3(0.); float cr = .3, ctop = 1., cny = .5, cph = 0., cang = 0.; mat2 crot = mat2(1.);
    ${each}
    vec3 l = p - cc; l.xz = crot*l.xz;
    if (vP0.y > .5) {
      float ny = vP0.z*2.-1., nx = vP0.w*2.-1.;
      col = mix(uPal2[1], uPal[1], smoothstep(-.8, .7, ny));
      // painted gloss
      vec2 g = vec2(nx*1.7, ny) - vec2(-.55, .42);
      float gl = mFill(cEll(cRot(.25)*g, vec2(.36, .17)));
      col = mix(col, vec3(1.), gl*.85); gGlint = gl*.6; gSpec = .25; gIn = .25;
    } else {
      float hgt = clamp(p.y/ctop, 0., 1.);
      col = mix(uPal2[0], uPal[0], smoothstep(.1, .95, hgt))*(1.-.035*cid);
      // soft contact shade under the nose
      float nd = cEll(vec2(l.x, p.y-cny+cr*.06)/cr, vec2(.4, .25));
      col *= mix(.78, 1., smoothstep(-.05, .14, nd + step(l.z, 0.)));
      gSpec = 0.;
      if (l.z > 0. && abs(l.y) < cr*.6) {
        float sd = l.x < 0. ? -1. : 1.;
        float E = cr*.23;
        vec2 e = vec2(atan(abs(l.x), l.z)*cr - cr*.3, l.y)/E;
        float bl = 1.-smoothstep(0., 1.1, length((e-vec2(.55,-1.05))*vec2(.8,1.3)));
        col = mix(col, vec3(1.,.22,.2), bl*.4*uFace.y);
        float blink = uEye.x, ang = max(uEye.y, cang), hap = uEye.z, hurt = uEye.w;
        ${cols.length > 1 ? `float own = fract(uFace.w*.27 + cph*.37); blink = max(blink, (1.-smoothstep(.0,.025,abs(own-.5)))*uX.y);` : ''}
        e -= vec2(uEye2.x*sd, uEye2.y)*vec2(.16,.1);
        vec2 er = vec2(.34, .8)*(1.+uEye2.z*.16);
        float shape = cEll(e, er);
        float ux = e.x/er.x;
        float top = mix(er.y*1.15, -er.y*.2, blink) - ang*(er.y*.75 - er.y*.6*ux)*(1.-blink);
        float bot = mix(-er.y*1.15, -er.y*.2, blink) + ang*er.y*.1*(1.-blink);
        float ap = max(shape, max(e.y-top, bot-e.y));
        float shut = step(.5, max(hap, hurt));
        float vis = (1.-shut)*(1.-smoothstep(.85, 1., blink));
        vec3 ink = uIris3;
        vec3 ic = mix(uIris2, uIris, smoothstep(-1., -.1, e.y/er.y)); ic = mix(ic, uIris3, smoothstep(-.1, .6, e.y/er.y));
        vec2 gp = vec2(e.x*sd, e.y);
        float gl = mFill(cEll(gp-vec2(er.x*.12, er.y*(.5-ang*.45)), vec2(er.x*.5, er.y*.24)));
        ic = mix(ic, vec3(1.), gl);
        float ins = mFill(ap)*vis;
        col = mix(col, ic, ins); gEye = ins; gGlint = gl*ins;
        float bow = max(1.-(e.x/.6)*(e.x/.6), 0.);
        float closed = mFill(max(abs(e.y-(-.12-bow*.12))-.1*(.4+.6*bow), abs(e.x)-.6))*smoothstep(.8,.95,blink)*(1.-shut);
        vec2 hp = e-vec2(0.,-.4);
        float happy = mFill(max(abs(length(hp*vec2(1.,.8))-.5)-.14, -hp.y+.1))*step(.5,hap);
        float hd = min(cSeg(e, vec2(.45,.5), vec2(-.42,0.)), cSeg(e, vec2(.45,-.5), vec2(-.42,0.)))-.14;
        col = mix(col, ink, max(closed, max(happy, mFill(hd)*step(.5,hurt)*(1.-step(.5,hap)))));
      }
    }
  } else {
    float stone = cLayer(vP0.z);
    if (stone < .5) {
      vec2 uv = vec2(p.x+p.y*.7, p.z-p.y*.6);
      float n1 = texture2D(uNoise, uv*.9).r, n2 = texture2D(uNoise, uv*4.5).b;
      col *= .88 + .24*n1;
      col = mix(col, uPal[4], smoothstep(.8,.88,n2)*.35);
      // darker soil where the bodies emerge
      ${cols.map((C) => `col *= mix(.6, 1., smoothstep(${f(C.r)}, ${f(C.r * 1.3)}, length(p.xz-${v2(C.x, C.z)})));`).join('\n')}
      col *= mix(.85, 1.05, smoothstep(0., ${f(M.h)}, p.y));
    } else {
      col *= .94 + .12*texture2D(uNoise, p.xz*3.).g;
      gSpec = .06;
    }
  }`;
  return { frag };
}

function digRig(ctx, cols, cfg) {
  const { B } = ctx, g = DIG.get;
  const C = cols.map((c) => ({ c, b: c.bones.map((n) => B[n]), sx: new Spring(110 + c.i * 15, 9, 0.5), sz: new Spring(110 + c.i * 12, 9, 0.5), sy: new Spring(160 + c.i * 20, 12, 0.2), prev: V3(), init: false, ph: c.i * 2.1 + Math.random() }));
  const eu = new THREE.Euler(0, 0, 0, 'YXZ');
  let wig = 0, quake = 0;
  return {
    pose({ o, t, dt, mv, bat, gait, pivot }) {
      pivot.position.set(0, 0, 0); pivot.rotation.set(0, 0, 0); pivot.scale.set(1, 1, 1);
      const dn = clamp(o.down, 0, 1), live = 1 - dn;
      wig += dt * (3 + g(o, 'wig') * 9 + mv * 6);
      quake = damp(quake, Math.max(0, g(o, 'quake')) + o.shake * 0.5 + mv * 0.35, 14, dt);
      const rise = g(o, 'rise') + o.hy * 2 + o.y;
      const lean = (o.lean + o.hz * 2.5 + o.z * 2.5 + o.tilt) + mv * 0.22;
      const side = (o.side + o.roll + o.hr * 0.5 - o.hx * 2);
      const look = clamp(o.hyaw * 0.8 + o.twist + g(o, 'look'), -1.3, 1.3);
      const nod = o.hp * 0.8 + g(o, 'nod');
      const swell = g(o, 'swell') + o.sq;

      for (const K of C) {
        const { c, b } = K, i = c.i, many = cols.length > 1;
        const travel = c.neck - c.J[0];
        const r = rise + g(o, 'r' + i);
        const idle = Math.sin(t * 2.4 + K.ph) * 0.012 * live + Math.sin(t * 5 + K.ph) * 0.015 * bat * live;
        const bob = Math.sin(gait + K.ph) * 0.03 * mv;
        // positive rise stretches, negative sinks (r = -1 buries the column to its eyes)
        let dy = r >= 0 ? r * c.r * (cfg.stretch ?? 1.1) : Math.max(r, -1) * travel;
        const bury = clamp((-r - 1) / 0.6, 0, 1);
        dy += (idle + bob) * c.r * 3 * 0.5;
        const w = g(o, 'w' + i);
        const wg = Math.sin(wig + K.ph) * (0.22 * g(o, 'wig') + 0.06 * mv);
        const tw = g(o, 'twirl');
        let lx = lean + Math.sin(t * 1.3 + K.ph) * 0.025 * live + Math.cos(wig * 1.5 + K.ph) * 0.25 * tw + c.lean[0];
        let lz = side + w + wg + Math.sin(t * 1.1 + K.ph * 1.7) * 0.03 * live + Math.sin(wig * 1.5 + K.ph) * 0.25 * tw + c.lean[1];
        if (many) { lx *= 0.8; lz = c.lean[1] + (lz - c.lean[1]) * 0.8; }
        lx += Math.sin(t * 60 + i) * o.shake * 0.03; lz += Math.sin(t * 53 + i * 2) * o.shake * 0.04;

        if (dt > 0) {
          if (!K.init) { K.prev.set(lz, dy, lx); K.init = true; }
          const vx = clamp((lz - K.prev.x) / dt, -8, 8), vy = clamp((dy - K.prev.y) / dt, -4, 4), vz = clamp((lx - K.prev.z) / dt, -8, 8);
          K.sx.v -= vx * dt * 5; K.sz.v -= vz * dt * 5; K.sy.v -= vy * dt * 6;
          K.prev.set(lz, dy, lx);
        }
        lx += K.sz.step(0, dt) * live; lz += K.sx.step(0, dt) * live; dy += K.sy.step(0, dt) * 0.5 * live;
        dy = Math.max(dy, -travel);

        // Heights of the joints: the column slides through the floor and folds flat beneath it.
        const y0 = c.J[0], span = travel;
        const headY = c.neck + dy;
        const vis = clamp((headY - y0) / span, 0.15, 1.4);
        const bend = Math.min(1, vis);
        const seg = span / (NJ - 1);
        let prevY = y0;
        for (let k = 0; k < NJ; k++) {
          let y;
          if (dy >= 0) y = y0 + (c.J[k] - y0) * (1 + dy / span);
          else y = Math.max(y0 + k * 0.004, c.J[k] + dy);
          y = Math.max(y, k ? prevY + 0.002 : -1);
          const bone = b[k];
          if (k === 0) bone.position.set(c.x, y, c.z);
          else bone.position.set(0, y - prevY, 0);
          const len = k ? y - prevY : 0;
          const share = clamp(len / seg, 0, 1.3) / (NJ - 1);
          prevY = y;
          if (k < NJ - 1) {
            const s2 = k === 0 ? 0 : share * 1.2;
            eu.set(lx * s2 * 1.05, (look * 0.5) / (NJ - 1), lz * s2 * 1.05);
          } else eu.set((lx * 0.15 * bend + nod * 0.6) * (1 - bury), look * 0.5, lz * 0.15 * bend * (1 - bury));
          bone.quaternion.setFromEuler(eu);
        }
        // swell the head a touch; the column follows through the blend
        const sw = clamp(swell, -0.3, 0.4), bk = 1 - bury * 0.75;
        b[NJ - 1].scale.set((1 + sw * 0.35) * (1 - bury * 0.3), (1 - sw * 0.4) * bk, (1 + sw * 0.35) * (1 - bury * 0.3));
      }
      const m = B.mound, j = quake * 0.012;
      m.position.set(Math.sin(t * 47) * j, Math.abs(Math.sin(t * 39)) * j * 0.6, Math.cos(t * 41) * j);
      m.scale.set(1 + quake * 0.02 * Math.sin(t * 30), 1 + quake * 0.12 * Math.sin(t * 25) + 0.05 * quake, 1 + quake * 0.02 * Math.cos(t * 31));
    },
    post({ u }) { u.uX.value.y = ctx.clip ? 0 : 1; },
  };
}

/** Builds a Diglett-line creature. cfg.cols: [{ x, z, r, top, lean:[fwd, side], yaw }] */
export function burrower(cfg) {
  const M = cfg.mound;
  const cols = cfg.cols.map((c, i) => column({ moundH: M.h, ...c }, i));
  const c0 = cols[0];
  const A = cfg.anim;
  return mon({
    id: cfg.id, size: cfg.size, height: cfg.height, radius: cfg.radius, center: cfg.center,
    res: cfg.res || 0.007, tris: cfg.tris || 6000, floor: 0, aoReach: 0.1, blend: 0.04,
    base: { c: 0xb98a6c, c2: 0x9c6c52 },
    colors: { nose: { c: 0xf0a8c4, c2: 0xc8749a }, dirt: { c: 0x8a837e, c2: 0x6c6562, lo: 0, hi: M.h }, stone: { c: 0xb0aaa4, c2: 0x9a948e, lo: 0, hi: M.h }, grit: 0x625a56 },
    shiny: { base: { c: 0xf8cc40, c2: 0xe4a428 }, nose: { c: 0x8fb4ff, c2: 0x5470e0 } },
    shinyTint: { uAO: 0xd8a890, uGlowC: 0x90b8ff },
    lines: [0x3e2618, 0x4a2a10],
    ao: 0xc8a0a0, glow: 0xffc890, line: 0x2a1810,
    mouthAt: [c0.x, c0.noseY, c0.z + c0.r * 1.15], mouthBone: 'head',
    build(S) {
      for (const C of cols) C.bones.forEach((n, k) => S.bone(n, k ? C.bones[k - 1] : 'root', [C.x, C.J[k], C.z]));
      mound(S, M, cols);
      S.eyes({ at: [0, c0.eyeY, c0.r], n: [0, 0, 1], color: 0x2a1c1a, color2: 0x6a4a40, color3: 0x140c0c });
    },
    faceGroups: [],
    surfaces(X) { for (const C of cols) columnSurface(X, C, cfg.nu || 40, cfg.nv || 14, cfg.nb || 12); },
    shader: () => digShader(cols, M),
    rig: (ctx) => digRig(ctx, cols, cfg),
    anim: { plan: 'serpent', fall: 'none', squash: 0, energy: 0.6, cadence: 12, ...A },
  });
}

// ================================================================ Cubone line

// el, az, ex: hand elevation, azimuth (0 out to the side, + forward) and reach.
// cEl, cAz: where the club points, in the same terms as the right arm.
// twirl: how fast the club whirls in the hand. toss, arc: club flight out and sideways.
// yaw: whole-body turn. fx1, fx2: per-species extras. fp: foot pitch.
const BIP = channels(
  { elL: 'upL', elR: 'upR', azL: 'fwL', azR: 'fwR', exL: 'bend', exR: 'bz', cEl: 'by', cAz: 'flap', twirl: 'fold', toss: 'aux', arc: 'aux2', yaw: 'spin', fx1: 'ear', fx2: 'beat', fp: 'jaw' },
  { el: ['elL', 'elR'], az: ['azL', 'azR'], ex: ['exL', 'exR'] },
);
export const bip = BIP;

/**
 * Clip authoring in absolute angles. A(pose) takes { L: [el, az, ex], R: [...], c: [el, az], ... }
 * and returns offsets from the rest pose in `rig`.
 */
export function poser(rig) {
  const A = (o) => {
    const { L, R, B: both, c, ...r } = o;
    for (const [s, v] of [['L', L || both], ['R', R || both]]) {
      if (!v) continue;
      const b = rig.arm[s];
      r['el' + s] = v[0] - b.el; r['az' + s] = v[1] - b.az; r['ex' + s] = (v[2] ?? b.ex) - b.ex;
    }
    if (c) { r.cEl = c[0] - rig.club.el; r.cAz = c[1] - rig.club.az; }
    return r;
  };
  const C = (dur, ks, extra) => BIP.C(dur, ks.map(([t, o, e]) => [t, A(o), e]), extra);
  const act = (dur, fd, w, s, then = [], t) => BIP.act(dur, fd, A(w), A(s), then.map(([k, o, e]) => [k, A(o), e]), t);
  return { C, act, st: (o) => BIP.st(A(o)) };
}

/** Frame for a hand or foot: F forward, S across, U up. */
export function frame(o, fwd, up = [0, 1, 0]) {
  const F = norm(fwd), S = norm(cross(up, F)), U = cross(F, S);
  return { o, F, S, U, at: (s, u, w) => add(add(add(o, S, s), U, u), F, w), dir: (s, u, w) => norm(add(add(mul(S, s), U, u), F, w)) };
}

/** Rounded white nail. */
export function nail(S, at, dir, up, size, bone) {
  const F = frame(at, dir, up);
  S.spike(F.at(0, 0, -size * 0.6), F.at(0, -size * 0.25, size * 1.5), size * 0.75, { bone, color: 'claw', radii: [size * 0.7, size * 0.78, size * 0.7, size * 0.5, size * 0.2], flat: 0.62, normal: F.U, nu: 10, seg: 6 });
}

/**
 * A bone club bound along +Y from its grip. `from`..`to` span the shaft; each end in `ends`
 * gets a pair of knobs spread along X.
 */
export function club(S, grip, parent, { from, to, r, knob, ends = [1], tris = 1400 }) {
  S.bone('club', parent, grip);
  const P = (x, y, z = 0) => [grip[0] + x, grip[1] + y, grip[2] + z];
  S.with({ bone: 'club', group: 'club' }, () => S.shell({ res: 0.004, tris, color: 'club' }, () => {
    const mid = (from + to) / 2, both = ends.length > 1;
    if (both) {
      S.limb(P(0, mid), P(0, to - knob), r * 0.9, r * 1.15);
      S.limb(P(0, mid), P(0, from + knob), r * 0.9, r * 1.15, { k: 0.01 });
    } else {
      S.limb(P(0, from), P(0, to - knob), r * 0.85, r * 1.3);
      S.ball(P(0, from), r * 1.05, { k: 0.02 });
    }
    for (const e of ends) {
      const y = e > 0 ? to - knob : from + knob;
      S.limb(P(0, y - e * knob * 2.2), P(0, y), r * 1.05, knob * 0.85, { k: 0.03, flat: 0.85, up: [0, 0, 1] });
      for (const s of [-1, 1]) S.ball(P(s * knob * 0.95, y + e * knob * 0.15), [knob * 1.02, knob * 0.95, knob * 0.85], { k: knob * 0.45 });
    }
  }));
}

// ---------------------------------------------------------------- face shading

/**
 * Eye drawn in a tangent frame, x pointing away from the nose, in units of E.w.
 * Lids are curves: brow and low give height at the center, slant and bow shape them.
 */
export function eyeGLSL(E) {
  const F = faceFrame(E.n), H = E.h / E.w;
  return /* glsl */`{
    vec3 ed = q-${v3(E.at)}; vec2 e = vec2(dot(ed,${v3(F.R)}), dot(ed,${v3(F.U)}))/${f(E.w)};
    if (abs(dot(ed,${v3(F.N)}))<${f(E.depth || E.w * 1.5)} && length(e)<2.4) {
      const float H=${f(H)};
      float blink=uEye.x, angry=uEye.y, happy=uEye.z, hurt=uEye.w, wide=uEye2.z, sad=${E.sad || '0.'};
      e /= 1.+wide*.08;
      float ux = clamp(e.x,-1.3,1.3), bow = max(1.-ux*ux,0.);
      float brow = H*(${f(E.brow ?? 0.5)} + ${f(E.slant ?? 0.3)}*ux + ${f(E.arch ?? 0.15)}*bow);
      brow += H*(wide*.4 - angry*(${f(E.anger ?? 0.4)}-.3*ux) - sad*(.1+.5*ux));
      float low = -H*${f(E.low ?? 0.8)} + H*${f(E.lowSlant ?? 0.1)}*ux + H*${f(E.lowBow ?? 0.5)}*ux*ux;
      low += H*(angry*.1+happy*.3);
      float outer = cEll(e-vec2(${f(E.ox ?? 0)},0.), vec2(${f(E.rx ?? 1.05)}, H*${f(E.ry ?? 1.4)}));
      float closeY = -H*.3 + H*${f((E.lowSlant ?? 0.1) * 0.8)}*ux - H*.15*bow;
      float top = mix(brow, closeY, blink), bot = mix(low, closeY, blink);
      float ap = mSmax(outer, max(e.y-top, bot-e.y), ${f(E.round ?? 0.12)});
      float shut = step(.5, max(happy, hurt));
      float vis = (1.-shut)*(1.-smoothstep(.86,1.,blink));
      float inside = mFill(ap)*vis;
      vec3 ec = mix(uWhite, uWhite*vec3(.62,.64,.8), smoothstep(-.4,-.05,e.y-top)*.5);
      vec2 ir = ${v2(E.ir[0], E.ir[1])}*(1.-wide*.12);
      vec2 ip = e-${v2(E.look[0], E.look[1])}-vec2(uEye2.x*side*.18, uEye2.y*.1);
      float id = cEll(ip, ir), gy = ip.y/ir.y;
      vec3 ic = mix(uIris2, uIris, smoothstep(-.8,-.1,gy)); ic = mix(ic, uIris3, smoothstep(0.,.7,gy));
      ic = mix(ic, uIris3*.5, smoothstep(-.12,-.02,id));
      ec = mix(ec, ic, mFill(id));
      ${E.pupil ? `ec = mix(ec, vec3(.01,.008,.01), mFill(cEll(ip-vec2(0.,.03), ir*${v2(E.pupil[0], E.pupil[1])}*uEye2.w*(1.-wide*.2))));` : ''}
      vec2 gp = vec2(ip.x*side, ip.y);
      float gs = ${f(E.glint ?? 1)};
      float gl = max(mFill(cEll(gp-vec2(ir.x*.3, ir.y*.35-angry*.1), vec2(ir.x*.3, ir.y*.22)*gs)), mFill(length(gp-vec2(-ir.x*.35,-ir.y*.45))-ir.x*.14*gs));
      ec = mix(ec, vec3(1.), gl); gGlint = gl*inside;
      float ow = mix(${f(E.rim ?? 0.05)}, ${f(E.lash ?? 0.14)}, smoothstep(-.12,.03,e.y-top));
      float outline = mFill(ap-ow)*vis;
      float closed = mFill(max(abs(e.y-closeY)-.09*(.35+.65*bow), abs(e.x)-.95))*smoothstep(.8,.95,blink)*(1.-shut);
      vec3 ink = uLine*.4;
      col = mix(col, ink, max(outline,closed));
      col = mix(col, ec, inside); gEye = inside; gSpec *= 1.-max(outline, inside);
      ${E.after || ''}
      float hr = ${f(E.expr ?? 0.8)};
      vec2 hp = e-vec2(0.,-hr*.75);
      col = mix(col, ink, mFill(max(abs(length(hp*vec2(1.,.9))-hr)-.12, -hp.y+hr*.3))*step(.5,happy));
      float hd = min(cSeg(e, vec2(hr*.8,hr*.65), vec2(-hr*.75,0.)), cSeg(e, vec2(hr*.8,-hr*.65), vec2(-hr*.75,0.)))-.13;
      col = mix(col, ink, mFill(hd)*step(.5,hurt)*(1.-step(.5,happy)));
    }
  }`;
}

/** GLSL distance to a polyline of 2D points, for cracks and seams. */
export function seam(pts, w0, w1 = w0) {
  const n = pts.length - 1;
  return pts.slice(1).map((b, i) => {
    const a = pts[i], wa = lerp(w0, w1, i / n), wb = lerp(w0, w1, (i + 1) / n);
    return `sd = min(sd, mSeg(sp, ${v2(...a)}, ${v2(...b)}, ${f(wa)}, ${f(wb)}));`;
  }).join(' ');
}
const LIB2 = `float mSeg(vec2 p, vec2 a, vec2 b, float wa, float wb){ vec2 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h)-mix(wa,wb,h); }\n`;

// ---------------------------------------------------------------- rig

const _a = V3(), _b = V3(), _c = V3(), _d = V3(), _e = V3(), _t = V3(), _p = V3(), _x = V3(), _y = V3(), _z = V3();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _q4 = new THREE.Quaternion(), _m = new THREE.Matrix4(), _eu = new THREE.Euler(0, 0, 0, 'YXZ');
function frameQ(out, dir, pole) { _y.copy(dir).normalize(); _x.crossVectors(_y, pole); if (_x.lengthSq() < 1e-8) _x.set(1, 0, 0); _x.normalize(); _z.crossVectors(_x, _y); return out.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); }
const sph = (out, sg, el, az) => { const c = Math.cos(el); return out.set(sg * c * Math.cos(az), Math.sin(el), c * Math.sin(az)); };

function bipedRig(ctx, R) {
  const { B } = ctx, g = BIP.get;
  const sides = ['L', 'R'].map((s, i) => {
    const sg = i ? -1 : 1;
    const leg = new Limb(B['thigh' + s], B['calf' + s], B['toe' + s], [sg * (R.pole ?? 0.3), 0, 1]);
    const sh = B['sh' + s], el = B['el' + s], hd = B['hd' + s];
    const S0 = sh.userData.bind, E0 = el.userData.bind, W0 = hd.userData.bind;
    const D = V3().subVectors(W0, S0).normalize(), pole = V3().subVectors(E0, S0); pole.addScaledVector(D, -pole.dot(D)).normalize();
    const arm = { sh, el, hd, l1: S0.distanceTo(E0), l2: E0.distanceTo(W0), i1: frameQ(new THREE.Quaternion(), _a.subVectors(E0, S0), pole).invert(), i2: frameQ(new THREE.Quaternion(), _a.subVectors(W0, E0), pole).invert() };
    arm.len = arm.l1 + arm.l2;
    return { s, sg, leg, arm, rest: R.arm[s] };
  });
  const tail = ctx.bones.filter((b) => b.name.startsWith('tail'));
  const tip = V(R.tail.pts[R.tail.pts.length - 1]).sub(tail[tail.length - 1].userData.bind);
  const tY = tail.map((_, i) => new Spring(140 - i * 15, 10, 1.2)), tP = tail.map((_, i) => new Spring(130 - i * 12, 10, 1.2));
  const armS = new Spring(140, 10, 0.4), headS = new Spring(150, 11, 0.25), clubS = new Spring(160, 12, 0.4);
  const prev = V3(), cur = V3(), vel = V3();
  const chestP = V3(), chestQ = new THREE.Quaternion(), handP = V3(), handQ = new THREE.Quaternion(), clubQ = new THREE.Quaternion(), clubP = V3();
  const wq = new THREE.Quaternion(), wp = V3(), fq = new THREE.Quaternion(), piv = V(R.fall.at);
  let init = false, wag = Math.random() * 6, spinA = 0, whirl = 0;
  const st = { ctx, B, sides, tail, R };
  const K = R.club;
  R.init?.(st);

  function solveArm(A, target, pole) {
    const H = A.sh.position, D = _b.subVectors(target, H); let d = Math.max(D.length(), 1e-4); D.divideScalar(d);
    d = clamp(d, A.len * 0.35, A.len * 0.995);
    const al = (A.l1 * A.l1 - A.l2 * A.l2 + d * d) / (2 * d), hg = Math.sqrt(Math.max(0, A.l1 * A.l1 - al * al));
    const P = _c.copy(pole).addScaledVector(D, -pole.dot(D)).normalize();
    const Kn = _d.copy(H).addScaledVector(D, al).addScaledVector(P, hg), W = _e.copy(H).addScaledVector(D, d);
    frameQ(_q, _a.subVectors(Kn, H), pole).multiply(A.i1); A.sh.quaternion.copy(_q);
    frameQ(_q3, _a.subVectors(W, Kn), pole).multiply(A.i2); A.el.quaternion.copy(_q2.copy(_q).invert()).multiply(_q3);
  }

  return {
    pose(c) {
      const { o, t, dt, mv, bat, gait, pivot } = c;
      const dn = clamp(o.down, 0, 1), live = 1 - dn;
      const act = c.clip && c.clip !== 'fidget';
      const gm = act ? 0 : mv; // share of the kit's gait still in the channels
      const s = Math.sin(gait), co = Math.cos(gait);
      const shake = o.shake * 0.005;

      // whole body
      const F = R.fall, fall = dn;
      pivot.position.set(o.x + Math.sin(t * 71) * shake, Math.max(o.y, 0), o.z);
      pivot.rotation.set(o.tilt + F.tilt * fall, (F.yaw || 0) * fall, o.roll + (F.roll || 0) * fall);
      const sq = clamp(o.sq, -0.25, 0.3) * (R.squash ?? 0.7);
      pivot.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
      if (fall > 0) { pivotAbout(c, piv); pivot.position.z += (F.z || 0) * fall; pivot.position.x += (F.x || 0) * fall; }

      cur.set(o.hx + g(o, 'yaw') * 0.2 + o.twist * 0.1, o.y + o.hy - o.sq * 0.3, o.z + o.hz + o.lean * 0.12);
      c.vel = vel;
      if (dt > 0) {
        if (!init) { prev.copy(cur); init = true; }
        vel.subVectors(cur, prev).divideScalar(dt).clampLength(0, 4); prev.copy(cur);
        headS.v += (vel.y * 0.5 - vel.z * 0.4) * dt * 8; armS.v -= vel.y * dt * 14; clubS.v -= (vel.y + vel.z) * dt * 10;
        tY.forEach((sp, i) => { sp.v -= vel.x * dt * (5 + i * 2); tP[i].v -= vel.y * dt * (3 + i); });
      }
      const hs = headS.step(0, dt), as = armS.step(0, dt), cs = clubS.step(0, dt);

      // torso
      const yaw = g(o, 'yaw') - s * 0.1 * mv;
      const reach = R.reach ?? 1;
      const hz = o.hz * reach, lim = R.hipZ ?? 0.06, lz = clamp(hz, -lim, lim);
      pivot.position.z += (hz - lz) * 1.3;
      B.hips.position.x += o.hx - co * 0.01 * mv;
      B.hips.position.y += Math.max(o.hy * reach, -(R.crouch ?? 0.06)) - (R.sink ?? 0.008);
      B.hips.position.z += lz;
      const lean = o.lean * (R.leanK ?? 1) + (R.stoop || 0) * live;
      B.hips.rotation.set(lean * 0.2, yaw, co * (R.waddle ?? 0.05) * mv + o.side * 0.3);
      B.chest.rotation.set(lean * 0.8, o.twist * 0.9, o.side * 0.7);
      const br = Math.sin(t * (R.breath || 2.8)) * 0.01 * live + clamp(o.puff, 0, 1.5) * 0.04;
      B.chest.scale.setScalar(1 + br);
      B.head.scale.setScalar(1 / (1 + br));
      const hk = R.headK ?? 1;
      B.head.rotation.set(clamp((o.hp + hs) * hk + (R.chin || 0) * live, -0.7, 0.7), clamp(o.hyaw * hk, -1, 1), o.hr * hk - co * 0.04 * mv);
      if (B.jaw) B.jaw.rotation.x = clamp(o.mouth - 0.2 * gm, 0, 1.25) * (R.jaw ?? 0.35);

      // arms
      for (const S of sides) {
        const A = S.arm, r = S.rest, sg = S.sg;
        const isClub = S.s === 'R';
        const sw = isClub ? 0.3 : 0.8;
        const el = clamp(r.el + g(o, 'el' + S.s) + as * 0.6 + Math.max(0, lean) * 0.5 * live, -1.45, 1.45);
        const az = clamp(r.az + g(o, 'az' + S.s) + s * sg * 0.7 * gm * (1 - sw), -1.4, 2.3);
        const ex = clamp(r.ex + g(o, 'ex' + S.s) - (S.s === 'L' ? 0.4 * gm : 0), 0.4, 1);
        sph(_t, sg, el, az).multiplyScalar(A.len * ex).add(A.sh.position);
        // keep the fist out of the torso
        R.clear(_t, sg);
        _p.set(sg * 0.6, -0.7, -0.5).normalize();
        if (el > 0.5) _p.lerp(_a.set(sg * 0.8, -0.3, 0.3), smooth(0.5, 1.2, el)).normalize();
        solveArm(A, _t, _p);
      }

      // legs
      for (const S of sides) {
        const fp = g(o, 'fp') + (-co * S.sg * 0.2) * mv;
        _t.copy(S.leg.rest);
        _t.x += S.sg * o.fx; _t.z += o['fz' + S.s] * reach;
        const lift = fp > 0 ? Math.sin(Math.min(fp, 1.4)) * (R.toe || 0.12) : Math.sin(Math.min(-fp, 1.4)) * 0.06;
        _t.y += Math.max(0, o['fy' + S.s]) + lift * live;
        if (fall > 0 && F.feet) _t.lerp(_a.set(S.sg * F.feet[0], F.feet[1], F.feet[2]), fall);
        fq.setFromEuler(_eu.set(fp + (F.fp || 0) * fall, yaw * 0.6, 0));
        S.leg.solve(_t, fq);
      }

      // tail
      wag += dt * (2.6 + o.wag * 3.5 + mv * 4);
      const T = R.tail, nt = tail.length;
      wq.copy(pivot.quaternion).multiply(B.hips.quaternion);
      wp.copy(B.hips.position).applyQuaternion(pivot.quaternion).add(pivot.position);
      for (let i = 0; i < nt; i++) {
        const b = tail[i], fr = nt > 1 ? i / (nt - 1) : 0;
        const rk = i ? 1.15 : 0.6; // the root bends less, where the tail meets the thighs
        let ty = (i ? T.sweep2 ?? 0.08 : T.sweep ?? 0.2) + (o.tCurl * 0.25 + Math.sin(wag - i * 0.8) * ((T.wag ?? 0.07) + 0.12 * o.wag) * (0.6 + fr) * live) * rk - (i ? 0 : yaw * 0.4);
        let tp = (o.tLift * 0.25 + Math.sin(wag * 0.5 - i * 0.6) * 0.02 * live) * rk;
        if (T.down) { ty = lerp(ty, T.down[0], fall); tp = lerp(tp, T.down[1], fall); }
        if (dt > 0 && tY[i].on) { ty = tY[i].step(ty, dt); tp = tP[i].step(tp, dt); } else { tY[i].x = ty; tP[i].x = tp; tY[i].on = true; }
        b.quaternion.setFromEuler(_eu.set(tp, ty, 0));
        wp.add(_a.copy(b.position).applyQuaternion(wq));
        const seg = i + 1 < nt ? tail[i + 1].position : tip;
        _q.copy(wq).multiply(b.quaternion);
        _b.copy(seg).applyQuaternion(_q);
        const need = T.radii[i + 1] + 0.005 - (wp.y + _b.y);
        if (need > 0) {
          const L = seg.length(), n = _b.normalize();
          const ny = clamp(n.y + need / L, -1, 0.95), hl = Math.hypot(n.x, n.z) || 1, k = Math.sqrt(1 - ny * ny) / hl;
          _q.premultiply(_q2.setFromUnitVectors(n, _c.set(n.x * k, ny, n.z * k)));
          b.quaternion.copy(_q3.copy(wq).invert()).multiply(_q);
        }
        wq.copy(_q);
      }

      R.pose?.(c, st);

      // club, aimed in root space but following the body's turn
      const hd = B.hdR, cb = B.club;
      rootXf(B.chest, chestP, chestQ);
      rootXf(hd, handP, handQ);
      const cEl = K.el + g(o, 'cEl') + cs * 0.5 + s * 0.08 * mv, cAz = K.az + g(o, 'cAz');
      sph(_d, -1, cEl, cAz);
      _q4.setFromAxisAngle(AY, yaw + o.twist * 0.6);
      _d.applyQuaternion(_q4);
      // lean with the chest a little
      _e.copy(_d).applyQuaternion(_q2.copy(_q4).invert()).applyQuaternion(chestQ);
      _d.lerp(_e, K.follow ?? 0.5).normalize();
      clubP.copy(cb.userData.rest).applyQuaternion(handQ).add(handP);

      // keep both ends above the floor
      const floorY = (K.knob || 0.05) + 0.005 - pivot.position.y;
      if (fall < 0.5) {
        for (const L of [K.to, K.from]) {
          if (Math.abs(L) < 0.08) continue;
          const y = clubP.y + _d.y * L;
          if (y < floorY) {
            const ny = clamp((floorY - clubP.y) / L, -0.98, 0.98), hl = Math.hypot(_d.x, _d.z) || 1, k = Math.sqrt(1 - ny * ny) / hl;
            _d.set(_d.x * k, ny, _d.z * k);
          }
        }
      }
      // knobs spread across the view from the front
      _p.set(K.face?.[0] ?? -0.5, K.face?.[1] ?? 0.2, K.face?.[2] ?? 1).applyQuaternion(_q4).normalize();
      frameQ(clubQ, _d, _p);
      // whirl while twirl is held, then settle on the next whole turn
      const tw = g(o, 'twirl');
      if (tw > 0.05) whirl += dt * tw * 3.2;
      else if (whirl > 0) { whirl = Math.min(Math.ceil(whirl), whirl + dt * 4); if (whirl >= Math.ceil(whirl)) whirl = 0; }
      if (whirl) clubQ.multiply(_q.setFromAxisAngle(AZ, whirl * TAU));

      const toss = Math.max(0, g(o, 'toss'));
      if (toss > 0.001) {
        const T2 = K.toss || [0.1, 0.15, 0.9];
        spinA += dt * 28;
        _a.set(T2[0] + g(o, 'arc') * 0.25, T2[1], T2[2]).multiplyScalar(toss);
        _a.y += Math.sin(Math.min(toss, 1) * Math.PI) * 0.08;
        clubP.add(_a);
        _q.setFromEuler(_eu.set(Math.PI / 2 - 0.35, spinA, 0));
        _q.premultiply(_q2.setFromAxisAngle(AZ, 0.35));
        clubQ.slerp(_q, smooth(0, 0.25, toss));
      }
      if (fall > 0 && K.drop) {
        // lay the club on the ground beside the body
        pivot.updateMatrix(); _m.copy(pivot.matrix).invert();
        _b.fromArray(K.drop.dir).transformDirection(_m);
        _c.set(0, 1, 0).transformDirection(_m);
        frameQ(_q, _b, _c);
        clubQ.slerp(_q, smooth(0.1, 0.9, fall));
      }
      _q2.copy(handQ).invert();
      cb.position.copy(clubP).sub(handP).applyQuaternion(_q2);
      cb.quaternion.copy(_q2).multiply(clubQ);
    },
    post(c) {
      const dn = clamp(c.o.down, 0, 1);
      if (dn > 0 && K.drop) {
        // settle the body without the club, then place the club again
        const cb = B.club;
        cb.scale.setScalar(1e-3); cb.position.set(0, 0, 0);
        ground(c, smooth(0.2, 1, dn), 0.002);
        cb.scale.setScalar(1);
        rootXf(B.hdR, handP, handQ);
        c.pivot.updateMatrix(); _m.copy(c.pivot.matrix).invert();
        _a.fromArray(K.drop.at).applyMatrix4(_m);
        const w = smooth(0.1, 0.9, dn);
        clubP.lerp(_a, w);
        cb.position.copy(clubP).sub(handP).applyQuaternion(_q2.copy(handQ).invert());
      } else ground(c, 0, 0.006);
      R.post?.(c, st);
    },
    dispose() { R.dispose?.(st); },
  };
}

/**
 * Pouch of mouth interior between the skull and the jaw. Its upper rim rides on `head` and its
 * lower rim on `jaw`, so it stretches open with the jaw. Rings run from the throat to the lips.
 */
export function gullet(X, { back, front, w0, w1, h }) {
  const B = V(back), F = V(front), nu = 16, nv = 6;
  X.grid(nu, nv, (u, v) => {
    const a = u * TAU, cx = Math.cos(a), cy = Math.sin(a);
    const k = v > 0.7 ? Math.sqrt(Math.max(0, 1 - ((v - 0.7) / 0.3) ** 2)) : 1;
    const p = B.clone().lerp(F, v); p.x += cx * lerp(w0, w1, v) * k; p.y += cy * h * k;
    const j = clamp(0.5 - cy * 1.2, 0, 1);
    return { p, w: [['jaw', j], ['head', 1 - j]], d: [v, cy * 0.5 + 0.5, 1, 1], tag: 1 };
  }, { wrap: true });
}

/** Eases the baked weights where the arms meet the chest, so raised arms stretch less. */
function softenShoulders(geo, S, reach = 0.07) {
  const P = geo.attributes.position, SI = geo.attributes.skinIndex.array, SW = geo.attributes.skinWeight.array, ch = S.bi.chest;
  for (const s of ['L', 'R']) {
    const sh = S.bi['sh' + s], o = S.bones[sh].pos;
    for (let i = 0; i < P.count; i++) {
      let a = -1, b = -1, free = -1, other = false;
      for (let k = 0; k < 4; k++) { const w = SW[i * 4 + k], id = SI[i * 4 + k]; if (!w) { if (free < 0) free = k; } else if (id === sh) a = k; else if (id === ch) b = k; else other = true; }
      if (a < 0 || other) continue;
      const d = (P.getX(i) - o[0]) * Math.sign(o[0]);
      const keep = lerp(0.35, 1, smooth(-0.02, reach, d));
      if (keep >= 1 || (b < 0 && free < 0)) continue;
      if (b < 0) { b = free; SI[i * 4 + b] = ch; }
      const tot = SW[i * 4 + a] + SW[i * 4 + b], wa = Math.round(SW[i * 4 + a] * keep);
      SW[i * 4 + a] = wa; SW[i * 4 + b] = tot - wa;
    }
  }
}

/**
 * Where two unrelated limbs touch (thigh against tail), hand the seam over to their common
 * parent, then spread the weights of the lower body along the surface.
 */
function bridgeSeams(geo, S, { top, reach = 0.07, passes = 8 }) {
  const P = geo.attributes.position.array, I = geo.index.array, SI = geo.attributes.skinIndex.array, SW = geo.attributes.skinWeight.array;
  const claw = geo.attributes.aP0.array;
  const n = P.length / 3, nb = S.bones.length, par = S.bones.map((b) => b.parent);
  const up = S.bones.map((_, b) => { const c = []; for (; b >= 0; b = par[b]) c.push(b); return c; });
  const body = new Set(S.bones.map((b, i) => (/^(hips|chest|tail|thigh|calf|toe)/.test(b.name) ? i : -1)));
  const live = (i) => body.has(SI[i * 4]) && claw[i * 4 + 2] > 127;
  const nbr = Array.from({ length: n }, () => []), seams = [];
  for (let k = 0; k < I.length; k += 3) for (let e = 0; e < 3; e++) {
    const a = I[k + e], b = I[k + ((e + 1) % 3)];
    if (a > b || !live(a) || !live(b)) continue;
    nbr[a].push(b); nbr[b].push(a);
    const A = SI[a * 4], B = SI[b * 4];
    if (!up[A].includes(B) && !up[B].includes(A)) seams.push([a, up[A].find((x) => up[B].includes(x))]);
  }
  let W = new Float32Array(n * nb), W2 = new Float32Array(n * nb);
  const zone = [];
  for (let i = 0; i < n; i++) {
    if (!nbr[i].length) continue;
    for (let k = 0; k < 4; k++) W[i * nb + SI[i * 4 + k]] += SW[i * 4 + k] / 255;
    let best = reach, to = -1;
    for (const [s, c] of seams) {
      const d = Math.hypot(P[i * 3] - P[s * 3], P[i * 3 + 1] - P[s * 3 + 1], P[i * 3 + 2] - P[s * 3 + 2]);
      if (d < best) { best = d; to = c; }
    }
    if (to >= 0) {
      const t = 0.8 * (1 - smooth(0, reach, best));
      for (let b = 0; b < nb; b++) W[i * nb + b] *= 1 - t;
      W[i * nb + to] += t;
    }
    if (P[i * 3 + 1] < top) zone.push(i);
  }
  for (let it = 0; it < passes; it++) {
    W2.set(W);
    for (const i of zone) {
      const o = i * nb, N = nbr[i], k = 0.6 / N.length;
      for (let b = 0; b < nb; b++) { let s = 0; for (const j of N) s += W[j * nb + b]; W2[o + b] = W[o + b] * 0.4 + s * k; }
    }
    [W, W2] = [W2, W];
  }
  for (const i of zone) {
    const l = []; for (let b = 0; b < nb; b++) if (W[i * nb + b] > 0.01) l.push([W[i * nb + b], b]);
    l.sort((x, y) => y[0] - x[0]); l.length = Math.min(l.length, 4);
    const tot = l.reduce((s, x) => s + x[0], 0); let acc = 0;
    for (let k = 0; k < 4; k++) { SI[i * 4 + k] = l[k] ? l[k][1] : 0; SW[i * 4 + k] = l[k] ? Math.round((l[k][0] / tot) * 255) : 0; acc += SW[i * 4 + k]; }
    SW[i * 4] += 255 - acc;
  }
}

/** Builds a Cubone-line creature. */
export function clubber(def) {
  const R = def.rig;
  return mon({
    res: 0.005, floor: 0, skinSoft: 0.022, aoReach: 0.1, ...def,
    shader: (S) => {
      const o = def.paint(S);
      return {
        head: LIB2,
        frag: /* glsl */`
  float limb = (.5-vP0.x)*.08, isBone = cLayer(vP0.y), isClaw = cLayer(vP0.z);
  if (vP1.z < .5) { col = uPal[7]; gSpec = .06; } else {
  ${o.frag}
  }`,
        face: o.face || '',
      };
    },
    refine: (geo, S) => { softenShoulders(geo, S); bridgeSeams(geo, S, { top: S.bones[S.bi.chest].pos[1] }); },
    rig: (ctx) => bipedRig(ctx, R),
    anim: { plan: 'biped', fall: 'none', cadence: 11, stride: 0.08, lift: 0.05, ...def.anim },
  });
}

/**
 * Carves (or adds) a rounded triangular prism through `at` along n.
 * pts: [[x, y, r], ...] in the tangent frame; the prism spans z0..z1 along n.
 */
export function prism(S, at, n, pts, z0, z1, steps = 3) {
  const F = faceFrame(n), R = F.R.toArray(), U = F.U.toArray();
  const P = (x, y, z) => add(add(add(at, R, x), U, y), n, z);
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  for (let k = 0; k < steps; k++) {
    const z = lerp(z0, z1, steps > 1 ? k / (steps - 1) : 0);
    pts.forEach((a, i) => {
      const b = pts[(i + 1) % pts.length];
      S.limb(P(a[0], a[1], z), P(b[0], b[1], z), a[2], b[2]);
      S.limb(P(a[0], a[1], z), P(cx, cy, z), a[2], a[2] * 1.3);
    });
  }
}
/** GLSL signed distance to the same rounded polygon. */
export function polyGLSL(v, pts) {
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  const segs = pts.map((a, i) => { const b = pts[(i + 1) % pts.length]; return `mSeg(${v}, ${v2(a[0], a[1])}, ${v2(b[0], b[1])}, ${f(a[2])}, ${f(b[2])})`; });
  const tris = pts.map((a, i) => { const b = pts[(i + 1) % pts.length]; return `cTri(${v}, ${v2(a[0], a[1])}, ${v2(b[0], b[1])}, ${v2(cx, cy)})`; });
  return [...segs, ...tris].reduce((a, b) => `min(${a}, ${b})`);
}

/**
 * Runs fn and then scales everything it sculpted about `c` and shifts it by `off`.
 * Returns a function mapping authored points the same way.
 */
export function scaled(S, c, k, off, fn) {
  const i0 = S.prims.length; fn();
  const T = (p) => [0, 1, 2].map((i) => c[i] + (p[i] - c[i]) * k + off[i]);
  for (const P of S.prims.slice(i0)) { P.a = T(P.a); P.b = T(P.b); P.r = P.r.map((v) => v * k); P.k *= k; P.round *= k; }
  return T;
}

/**
 * Optional spectral look. Set `creature.ghost` to a value in 0..1 (or true) to tint the body
 * like a restless spirit; it eases in and out.
 */
export function spirit(ctx) {
  let v = 0;
  const line = ctx.line, base = line?.material.color;
  let own = null;
  return {
    update({ c, u, dt }) {
      const want = clamp(+(c?.ghost || 0), 0, 1);
      if (!want && !v) return;
      v = dt > 0 ? damp(v, want, 6, dt) : want;
      if (Math.abs(v - want) < 0.002) v = want;
      u.uX.value.y = v;
      if (line) {
        if (!own) { own = line.material.clone(); own.onBeforeCompile = line.material.onBeforeCompile; own.customProgramCacheKey = line.material.customProgramCacheKey; line.material = own; }
        own.color.copy(base).lerp(GHOST, v);
      }
    },
    dispose() { own?.dispose(); },
  };
}
const GHOST = new THREE.Color(0x6a50c8);
spirit.glsl = /* glsl */`if (uX.y > .001) {
  vec3 gv = normalize(vViewPosition);
  float rim = 1.-max(dot(normal, gv), 0.);
  float lum = dot(outgoingLight, vec3(.3,.55,.15));
  float wisp = texture2D(uNoise, vec2(vHdL.x*1.5+vHdL.z, vHdL.y*1.2-uFace.w*.25)).r;
  vec3 sc = mix(vec3(.07,.04,.2), vec3(.62,.58,1.), smoothstep(.05, .85, lum));
  sc += vec3(.45,.35,1.1)*smoothstep(.45, .95, rim)*(.8+.2*sin(uFace.w*3.));
  sc = mix(sc, vec3(.5,.4,1.), smoothstep(.55,.9,wisp)*.25*(1.-smoothstep(.1,.7,vHdL.y)));
  sc = mix(sc, mix(vec3(.05,.02,.15), vec3(1.1,1.2,1.9), smoothstep(.1,.6,dot(diffuseColor.rgb,vec3(.33)))), gEye*.8);
  outgoingLight = mix(outgoingLight, sc + uFlash.rgb*uFlash.a, uX.y*.85);
}`;
