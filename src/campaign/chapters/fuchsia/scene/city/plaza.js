import * as THREE from 'three';
import { toon } from '../../../../../hd/shared.js';
import { fountainWater, spray } from '../../../../../hd/world/regions/viridian/fx.js';
import { sculpt, smin, smax, ell, cap } from '../../../../../hd/rooms/civic/sculpt.js';
import { stone } from '../../../../../hd/town/parts.js';
import { rgb } from '../../../../../hd/town/kit.js';
import { AVENUES, WALKS, walkCurve, pathDist } from './ground.js';
import { P, STONES, FX, CFX, HP, TAU, Q, seg, mix, lacquer, gold, finial, lotus, lilyPad, lanternLine, postLamp, azalea } from './kit.js';

// Paving, the plaza and the Slowpoke fountain at its heart.

// aP = (along, across, half width, style). 0 avenue, 1 plaza, 2 garden walk.
function paveMat() {
  return toon({
    key: 'fuchsia-paving', soft: 0.2, amb: 1.12, side: THREE.DoubleSide, keepNormal: true,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
    vhead: 'attribute vec4 aP; varying vec4 vPv;', vert: 'vPv = aP;',
    fhead: `varying vec4 vPv;
      vec3 slabs(vec2 q, vec2 sz, float aa){
        vec2 g = q/sz; g.x += mod(floor(g.y), 2.)*.5 + hdHash(vec2(floor(g.y), 3.))*.3;
        vec2 id = floor(g), f = fract(g);
        vec2 e = min(f, 1.-f)*sz; float d = min(e.x, e.y);
        return vec3(hdHash(id + 7.), smoothstep(.012, .03 + aa, d), smoothstep(.0, .12, d));
      }
      // irregular flagstones: x = id hash, y = distance to the joint
      vec2 flags(vec2 q){
        vec2 i = floor(q), f = fract(q); float d1 = 9., d2 = 9., h = 0.;
        for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++){
          vec2 o = vec2(float(x), float(y)), c = i+o;
          vec2 r = o + .15 + .7*vec2(hdHash(c), hdHash(c+17.3)) - f; float d = dot(r,r);
          if (d<d1){ d2=d1; d1=d; h=hdHash(c+5.1);} else if (d<d2) d2=d;
        }
        return vec2(h, sqrt(d2)-sqrt(d1));
      }`,
    frag: `
      vec2 q = vPv.xy; float hw = vPv.z, st = vPv.w;
      float aa = clamp(length(fwidth(vHdW.xz)), .002, .2);
      vec4 nz = texture2D(uNoise, vHdW.xz*.08);
      vec3 ivory = vec3(.62, .52, .43), warm = vec3(.48, .39, .34), rose = vec3(.56, .17, .24), blush = vec3(.72, .40, .40), plum = vec3(.28, .12, .17);
      vec3 c;
      if (st > .5 && st < 1.5) {
        float r = length(q), a = atan(q.y, q.x + 1e-5) + 3.1416;
        if (r > hw) discard;
        float row = floor(r/.75), n = max(6., floor(r*6.));
        vec2 g = vec2(a/6.2832*n + mod(row, 2.)*.5, r/.75);
        vec2 id = vec2(mod(floor(g.x), n), row), f = fract(g);
        float d = min(min(f.x, 1.-f.x)*r*6.2832/n, min(f.y, 1.-f.y)*.75);
        float h = hdHash(id + 3.);
        c = mix(ivory, warm, h*.7)*(.93 + .1*nz.r);
        c *= mix(.78, 1., smoothstep(.01, .03 + aa, d));
        // great five-petal blossom
        float k = a/6.2832*5. + .25, cell = abs(fract(k) - .5)*2.;
        float pr = 8.3 - 3.4*cell*cell - .9*(1.-smoothstep(0., .16, cell));
        float pet = (1.-smoothstep(pr-aa, pr+aa, r))*step(3., r);
        vec3 pc = mix(mix(rose, warm, .15), mix(blush, ivory, .25), smoothstep(3.2, 8., r))*(.94+.1*h);
        pc *= mix(.85, 1., smoothstep(.01, .03 + aa, d));
        float vein = (1.-smoothstep(.02, .05+aa*.3, abs(fract(cell*3.+.5)-.5)))*step(r, pr-1.2)*step(3.6, r);
        pc = mix(pc, ivory, vein*.35);
        c = mix(c, pc, pet);
        c = mix(c, plum, (1.-smoothstep(.05, .09+aa, abs(r-pr)))*step(3., r)*.6);
        // inner and outer rings with a wave pattern
        float inr = 1.-smoothstep(3.3, 3.3+aa, r);
        c = mix(c, mix(plum, rose, .4), inr);
        float band = smoothstep(8.9, 8.9+aa, r)*(1.-smoothstep(9.7, 9.7+aa, r));
        vec2 w = vec2(a/6.2832*72., (r-8.9)/.4); w.x += mod(floor(w.y),2.)*.5;
        float sc = length(vec2(fract(w.x)-.5, fract(w.y)*.5));
        c = mix(c, mix(rose, ivory, smoothstep(.3, .34, sc)*.8), band);
        c = mix(c, ivory*1.08, smoothstep(9.75, 9.75+aa, r));
      } else if (st < .5) {
        vec3 s = slabs(q, vec2(1.0, .62), aa);
        c = mix(ivory, warm, s.x*.75)*(.93 + .1*nz.r);
        c = mix(c, blush, step(.93, s.x)*.35);
        float e = abs(q.y);
        // running border of rose setts and a blossom every few metres
        float bd = smoothstep(hw-.75, hw-.75+aa, e)*(1.-smoothstep(hw-.4, hw-.4+aa, e));
        c = mix(c, mix(rose, blush, step(.5, fract(q.x/1.2))*.5), bd*.7);
        c = mix(c, ivory*1.1, smoothstep(hw-.4, hw-.4+aa, e));
        vec2 m = vec2(mod(q.x, 14.)-7., q.y)*1.2; float mr = length(m), ma = atan(m.y, m.x+1e-5);
        float mc = abs(fract(ma/6.2832*5.)-.5)*2., mp = 1.25 - .6*mc*mc - .15*(1.-smoothstep(0.,.2,mc));
        float bl = 1.-smoothstep(mp-aa, mp+aa, mr);
        c = mix(c, mix(rose, blush, smoothstep(.2, 1.2, mr)), bl*.65);
        c = mix(c, vec3(.85,.6,.2), 1.-smoothstep(.2, .2+aa, mr));
        c *= mix(.8, 1., s.y)*mix(.95, 1., s.z);
      } else {
        vec4 wn = texture2D(uNoise, vHdW.xz*.21);
        vec2 f = flags(vHdW.xz*1.05 + (wn.rg-.5)*.7);
        float e = abs(q.y) + (nz.g-.5)*.5 + (f.x-.5)*.4;
        if (e > hw || hw < .05) discard;
        c = mix(vec3(.56,.48,.40), vec3(.40,.35,.32), f.x)*(.88+.22*wn.a);
        c *= mix(.86, 1.03, smoothstep(.04, .35, f.y));
        float j = smoothstep(.035, .07+aa*1.2, f.y);
        c = mix(mix(vec3(.20,.22,.10), vec3(.30,.24,.18), nz.r), c, j);
      }
      // fallen petals
      vec2 pq = vHdW.xz*2.2, pi = floor(pq);
      float ph = hdHash(pi);
      if (ph > .93 && nz.g > .4) { vec2 o = fract(pq)-.5-(vec2(hdHash(pi+1.), hdHash(pi+2.))-.5)*.5; float an = ph*90.; o = mat2(cos(an),sin(an),-sin(an),cos(an))*o; c = mix(c, vec3(1.,.55,.68), (1.-smoothstep(.1,.14,length(o*vec2(1.,1.5))))*(1.-smoothstep(.03,.08,aa))); }
      diffuseColor.rgb = c;`,
  });
}

export function buildPaving(X) {
  const pos = [], at = [], idx = [];
  const grid = (nu, nv, f) => {
    const b = pos.length / 3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const [p, a] = f(i / nu, j / nv, j); pos.push(...p); at.push(...a); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = b + j * (nu + 1) + i, c = a + nu + 1; idx.push(a, c, a + 1, a + 1, c, c + 1); }
  };
  const strip = (pts, hw, style, y, pad) => {
    if (pad) {
      // run past both ends so the stones close in a rounded cap
      const ext = (a, b) => { const l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; return [a[0] + ((a[0] - b[0]) / l) * hw, a[1] + ((a[1] - b[1]) / l) * hw]; };
      pts = [ext(pts[0], pts[1]), ...pts, ext(pts[pts.length - 1], pts[pts.length - 2])];
    }
    const S = []; let len = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1], l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(l / (pad ? 1 : 4)));
      for (let k = 0; k < n; k++) S.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n, len + (l * k) / n]);
      len += l;
    }
    S.push([...pts[pts.length - 1].slice(0, 2), len]);
    grid(2, S.length - 1, (u, v, j) => {
      const a = S[Math.max(0, j - 1)], b = S[Math.min(S.length - 1, j + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const o = (u * 2 - 1) * (hw + pad), x = S[j][0] - ((b[1] - a[1]) / l) * o, z = S[j][1] + ((b[0] - a[0]) / l) * o;
      const cap = pad ? Math.min(1, Math.sqrt(Math.max(0, Math.min(S[j][2], len - S[j][2])) / hw)) : 1;
      return [[x, y, z], [S[j][2], o, hw * cap, style]];
    });
  };
  WALKS.forEach(([w, pts], i) => strip(walkCurve(pts), w, 2, 0.02 + i * 0.0008, 0.5));
  for (const [w, pts] of AVENUES) strip(pts, w, 0, 0.045, 0);
  const [px, pz, pr] = X.D.plan.plaza, R = pr + 0.3;
  grid(1, 1, (u, v) => { const x = (u * 2 - 1) * R, z = (v * 2 - 1) * R; return [[px + x, 0.06, pz + z], [x, z, R, 1]]; });
  const g = new THREE.BufferGeometry(), n = new Float32Array(pos.length);
  for (let i = 1; i < n.length; i += 3) n[i] = 1;
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  g.setAttribute('aP', new THREE.Float32BufferAttribute(at, 4)); g.setIndex(idx); g.computeBoundingSphere();
  const m = new THREE.Mesh(g, paveMat()); m.receiveShadow = true; m.matrixAutoUpdate = false; m.userData.noReflect = true; m.name = 'fuchsia-paving';
  X.obj(m);
}

// ---------------------------------------------------------------- the statue
const TAIL = [[0, 0.45, -0.7], [-0.1, 0.5, -1.1], [-0.3, 0.8, -1.4], [-0.55, 1.25, -1.5], [-0.7, 1.7, -1.4], [-0.72, 2.0, -1.15], [-0.65, 2.1, -0.9]];
function slowpokeSDF(x, y, z) {
  const ax = Math.abs(x);
  let d = ell(x, y, z, 0, 0.5, -0.2, 0.56, 0.44, 0.78);
  d = smin(d, ell(x, y, z, 0, 0.55, 0.25, 0.5, 0.42, 0.45), 0.2);
  // head
  let h = ell(x, y, z, 0, 0.98, 0.6, 0.54, 0.46, 0.46);
  h = smin(h, ell(x, y, z, 0, 0.9, 1.02, 0.38, 0.15, 0.3), 0.12); // upper muzzle
  h = smin(h, ell(x, y, z, 0, 0.64, 0.95, 0.32, 0.1, 0.26), 0.1); // jaw
  h = smax(h, -ell(x, y, z, 0, 0.76, 1.15, 0.29, 0.09, 0.3), 0.03); // mouth
  // ears
  h = smin(h, ell(ax, y, z, 0.43, 1.33, 0.5, 0.13, 0.15, 0.09), 0.06);
  d = smin(d, h, 0.15);
  // legs
  d = smin(d, cap(ax, y, z, 0.36, 0.45, 0.35, 0.4, 0.12, 0.55, 0.2, 0.18), 0.1);
  d = smin(d, cap(ax, y, z, 0.4, 0.45, -0.55, 0.46, 0.12, -0.5, 0.24, 0.19), 0.1);
  // tail
  let t = 9;
  for (let i = 0; i < TAIL.length - 1; i++) t = Math.min(t, cap(x, y, z, ...TAIL[i], ...TAIL[i + 1], 0.24 - i * 0.03, 0.21 - i * 0.03));
  return smin(d, t, 0.12);
}

function slowpoke(K) {
  const pink = rgb(0xf08aa8), cream = rgb(0xf6dca8), mouth = rgb(0xa83a58), white = rgb(0xfff4ec);
  K.mat(0xffffff, 'plain', CFX.enamel);
  sculpt(K, slowpokeSDF, [-0.95, -0.12, -1.8], [0.8, 2.25, 1.42], Q < 0.6 ? 0.08 : 0.06, (x, y, z, ao) => {
    let c = pink;
    if (z > 0.86 && y > 0.52 && y < 1.06 && Math.abs(x) < 0.42) c = cream;
    if (z > 0.82 && Math.abs(y - 0.76) < 0.08 && Math.abs(x) < 0.29 && z < 1.22) c = mouth;
    if (y > 1.85 && z > -1.3 && z < -0.7) c = white;
    if (y < 0.12 && (z > 0.66 || (z > -0.4 && z < -0.2)) && Math.abs(x) > 0.25) c = white;
    K.c = c;
    return 0.6 + 0.45 * ao;
  });
  for (const s of [-1, 1]) {
    K.push(s * 0.24, 1.15, 0.99, s * 0.4, -0.25);
    K.mat(0xffffff, 'plain', FX.gloss); K.ball(0, 0, 0, 0.12, 0.13, 0.06, 10, 8, { ao: 0 });
    K.mat(0x2a2030, 'plain', FX.gloss); K.ball(0, 0, 0.055, 0.035, 0.04, 0.02, 6, 4, { ao: 0 });
    K.pop();
    K.mat(0xffffff, 'plain', FX.gloss); K.cyl(s * 0.18, 0.75, 1.17, 0, 0.035, 0.09, 5);
    K.mat(0x6a4a40); K.ball(s * 0.08, 0.97, 1.29, 0.02, 0.015, 0.02, 5, 3);
    K.mat(0xc8607e); K.torus(s * 0.44, 1.34, 0.59, 0.06, 0.015, 8, 3, 4.5);
  }
}

/** A ring of broad glazed petals. */
function petalRing(K, y, n, r0, r1, rise, wid, c0, c1, off = 0) {
  for (let i = 0; i < n; i++) {
    K.push(0, y, 0, (i / n) * TAU + off);
    K.mat(c0, 'plain', CFX.enamel);
    K.grid(4, 5, (u, v) => {
      const s = u * 2 - 1, w = wid * Math.sin(Math.PI * Math.min(0.98, 0.12 + v * 0.88)) ** 0.8, r = r0 + (r1 - r0) * Math.sin(v * HP * 1.05);
      return [s * w, rise * v * v * 0.8 + rise * 0.2 * v + s * s * wid * 0.35 * Math.sin(v * Math.PI), r, 0.75 + v * 0.3];
    }, { two: true, col: (u, v) => mix(c0, c1, v) });
    K.pop();
  }
}

export function buildPlaza(X) {
  const [px, pz, pr] = X.D.plan.plaza, R = 2.55, n = seg(48, 28);
  const yaw = 0.95; // turned so its tail and profile read from the south
  const S = 1.3, sy = 2.0, back = 0.35;
  X.put(px, pz, 0, (K) => {
    // basin
    K.mat(P.stoneDark, 'stone'); K.lathe(0, -0.1, 0, [[R + 0.25, 0, 0.7], [R + 0.25, 0.25], [R + 0.18, 0.3], [R - 0.2, 0.3]], n);
    K.mat(0x9a8c88, 'masonry'); K.lathe(0, 0.2, 0, [[R - 0.12, 0, 0.75], [R - 0.12, 0.45]], n);
    for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU; K.push(Math.sin(a) * (R - 0.13), 0, Math.cos(a) * (R - 0.13), a); stone(K, 0, 0.42, 0.7, 0.34, 0.08, STONES[i % 4]); K.pop(); }
    lacquer(K, P.rose); K.lathe(0, 0.6, 0, [[R - 0.05, 0], [R - 0.02, 0.08]], n);
    K.mat(P.stoneLight, 'stone'); K.lathe(0, 0.66, 0, [[R - 0.15, 0, 0.7], [R + 0.06, 0.04], [R + 0.1, 0.12, 1.05], [R + 0.04, 0.2, 1.1], [R - 0.3, 0.2, 1.05], [R - 0.36, 0.14], [R - 0.36, -0.3, 0.6]], n);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + TAU / 16, x = Math.cos(a) * (R - 0.12), z = Math.sin(a) * (R - 0.12);
      K.mat(P.stone, 'stone'); K.rbox(x, 0.55, z, 0.46, 0.8, 0.46, 0, -a, 0, { b: 0.05, ao: 0.25 });
      finial(K, x, 0.95, z, 0.14);
    }
    // pedestal cradled in a lotus
    K.mat(P.stone, 'stone'); K.lathe(0, 0.6, 0, [[0.9, 0, 0.7], [0.8, 0.3], [0.6, 0.5, 0.85], [0.6, 0.7, 0.8], [0.9, 1.0, 0.75], [1.4, 1.28, 0.9], [1.45, 1.36], [1.35, 1.4, 1.05], [0, 1.4]], 24);
    petalRing(K, 1.2, 12, 0.6, 1.9, 0.75, 0.5, 0xfff0f0, 0xf0609a);
    petalRing(K, 1.5, 12, 0.9, 1.65, 0.7, 0.42, 0xfff4f0, 0xff8ab4, TAU / 24);
    gold(K); K.lathe(0, 1.0, 0, [[0.62, 0], [0.68, 0.06], [0.62, 0.12]], 20);
    // spouts
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; gold(K); K.push(0, 1.1, 0, HP - a); K.rod([0, 0, 0.5], [0, 0.1, 0.95], 0.08, 0.05, 6); K.pop(); }
    K.push(-Math.sin(yaw) * back, sy, -Math.cos(yaw) * back, yaw, 0, 0, S); slowpoke(K); K.pop();
    for (let i = 0; i < 5; i++) { const a = i * 1.3 + 2.2, r = 1.75 + (i % 2) * 0.2; lilyPad(K, Math.cos(a) * r, 0.78, Math.sin(a) * r, 0.24); if (i % 2 === 0) lotus(K, Math.cos(a) * r, 0.82, Math.sin(a) * r, 0.2); }
  }, { y: 0, space: 4 });

  // water: a lazy stream from the mouth and arcs from the pedestal
  const fa = HP - yaw, jets = [{ a: fa, r0: 1.15 * S - back, y0: sy + 0.76 * S, r1: 2.05, y1: 0.76, lift: 0.35, w: 0.08 }];
  for (let i = 0; i < 6; i++) jets.push({ a: (i / 6) * TAU, r0: 0.95, y0: 1.2, r1: 1.95, y1: 0.76, lift: 0.4, w: 0.055 });
  const w = fountainWater({ pools: [{ y: 0.78, r: R - 0.34, hits: [1.95, 1.0] }], jets, falls: [] });
  w.position.set(px, 0, pz); X.obj(w);
  const drops = jets.map((j, i) => ({ p: [px + Math.cos(j.a) * j.r1, 0.8, pz + Math.sin(j.a) * j.r1], v: [0, 1.5, 0], spread: 1.0, life: 0.34, n: i ? 10 : 18, size: 0.03 }));
  X.obj(spray(drops));

  // kerb arcs, flower beds and lamp posts in the four quadrants
  const open = (a) => { const x = px + Math.cos(a) * (pr + 1.2), z = pz + Math.sin(a) * (pr + 1.2); return pathDist(x, z) > 0.4; };
  X.raw(px, pz, (K, C) => {
    const N = 72;
    for (let i = 0; i < N; i++) {
      const a = ((i + 0.5) / N) * TAU;
      if (!open(a)) continue;
      K.mat(K.vary(P.stoneLight, 0.06), 'stone');
      K.rbox(px + Math.cos(a) * (pr + 0.4), 0.06, pz + Math.sin(a) * (pr + 0.4), ((TAU * pr) / N) - 0.04, 0.24, 0.4, 0, -a + HP, 0, { b: 0.04, skip: 'y' });
    }
    for (let q = 0; q < 4; q++) {
      const mid = q * HP + HP / 2;
      for (let k = -2; k <= 2; k++) {
        const a = mid + k * 0.16, x = px + Math.cos(a) * (pr + 1.5), z = pz + Math.sin(a) * (pr + 1.5);
        if (!X.clear(x, z, 0.3, { walk: 0 })) continue;
        azalea(C, x, 0, z, 0.62 + (k & 1) * 0.12, [0xff5a90, 0xfff0f4, 0xff90b8, 0xc8a0ff][(k + 4 + q) % 4]);
        X.take(x, z, 0.7);
      }
    }
  });
  // lantern strings over each avenue mouth
  for (let q = 0; q < 4; q++) {
    const a = q * HP, ca = Math.cos(a), sa = Math.sin(a), d = pr + (q === 2 ? 3.4 : 1.6), o = 3.9;
    const L = [px + ca * d - sa * o, pz + sa * d + ca * o], Rr = [px + ca * d + sa * o, pz + sa * d - ca * o];
    for (const [x, z] of [L, Rr]) X.put(x, z, Math.atan2(-(pz - z), px - x), (K) => postLamp(K, 4.6, P.lampPink), { r: 0.25, space: 0.8 });
    X.raw(px + ca * d, pz + sa * d, (K) => lanternLine(K, [L[0], 4.5, L[1]], [Rr[0], 4.5, Rr[1]], 0.6, 7));
  }
}
