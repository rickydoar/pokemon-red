import * as THREE from 'three';
import { rng } from '../../core.js';
import { findPath } from '../../nav.js';
import { shader } from '../../hd/shared.js';
import { TAU, HP, Q, FX, CFX, mul, mix, seg, build, model, boulder, crystals, limb, Leaves, leafMesh } from '../build/traversal/kit.js';
import { PREMULT } from '../build/traversal/fx.js';
import { T, next, isWall } from './sokoban.js';

// Models for Strength boards, Flash locks, thickets and the landmarks around gaps.

const LOOK = {
  wood: { tile: [0xc8b08a, 0xb09870], base: 0x8a7050, wall: 0x9a6a44, rock: 0xa89a8c, moss: 0x7a9a50, glow: 0xffb040, ok: 0x60e080, dust: 0xd8c8a8 },
  stone: { tile: [0xb4aa9a, 0xa09688], base: 0x5e564e, wall: 0x7a726c, rock: 0xd0a878, moss: 0, glow: 0xffa838, ok: 0x60e080, dust: 0xc8c0b4 },
  hall: { tile: [0xb8ac9c, 0xa49888], base: 0x5e564e, wall: 0x8a7c70, rock: 0xd8a870, moss: 0, glow: 0xffa838, ok: 0x60e080, dust: 0xc8c0b4 },
  ice: { tile: [0x6a84a4, 0x607a9a], base: 0x40587a, wall: 0x5a78a0, rock: 0x8a7a78, moss: 0xf0f8ff, glow: 0x50d8ff, ok: 0x70ffa0, dust: 0xe8f4ff },
};
export const lookOf = (s) => LOOK[s] || LOOK.stone;

const ring = (K, x, y, z, r0, r1, n = 24) => K.lathe(x, y, z, [[r1, 0], [r0, 0]], n);

function wallCell(K, st, L, x, y, z, c, edge, low) {
  const h = low ? 0.7 : 1.35;
  if (st === 'wood') {
    if (edge) {
      // a run of fence on a stone footing
      K.mat(K.vary(0xa89c8c, 0.08), 'stone'); K.box(x, y + 0.15, z, c * 0.98, 0.7, c * 0.98, { b: 0.1, ao: 0.3, skip: 'y' });
      K.mat(K.vary(L.wall, 0.1), 'wood');
      for (const [a, b] of [[-0.3, -0.3], [0.3, 0.3], [0.3, -0.3], [-0.3, 0.3]]) K.cyl(x + a * c, y + 0.4, z + b * c, 0.2, 0.17, h * 0.8 + K.rnd(0, 0.3), 7);
      K.mat(0xd8b860, 'thatch'); K.box(x, y + 0.5 + h * 0.3, z, c * 0.8, h * 0.6, c * 0.8, { b: 0.12, ao: 0.25 });
    } else {
      K.mat(K.vary(L.wall, 0.08), 'planks'); K.box(x, y + 0.7, z, c * 0.82, 1.4, c * 0.82, { b: 0.05, ao: 0.3 });
      K.mat(mul(L.wall, 0.7), 'wood');
      for (const yy of [0.12, 1.3]) K.box(x, y + yy, z, c * 0.86, 0.18, c * 0.86, { b: 0.03 });
      K.mat(0xd8b860, 'thatch'); K.cyl(x, y + 1.4, z, 0.6, 0.55, 0.45, 10);
    }
    return;
  }
  if (st === 'ice') {
    K.mat(K.vary(L.wall, 0.08), 'stone'); K.box(x, y + h * 0.4, z, c * 0.96, h * 0.8 + 0.2, c * 0.96, { b: 0.18, ao: 0.3, skip: 'y' });
    K.mat(0xeef6ff, 'plain'); K.box(x, y + h * 0.8 + 0.12, z, c * 0.9, 0.16, c * 0.9, { b: 0.07 });
    if (!low && K.R() < 0.6) crystals(K, x + K.rnd(-0.3, 0.3), y + h * 0.8, z + K.rnd(-0.3, 0.3), K.rnd(0.6, 1), 0x80d0ff, 0xc0ecff);
    return;
  }
  if (edge) {
    const hh = h * K.rnd(0.85, 1.15);
    K.mat(K.vary(L.wall, 0.08), 'masonry'); K.box(x, y + hh / 2 - 0.2, z, c * 0.99, hh + 0.4, c * 0.99, { b: 0.12, ao: 0.35, skip: 'y' });
    boulder(K, x + K.rnd(-0.2, 0.2), y + hh - 0.05, z + K.rnd(-0.2, 0.2), c * 0.5, 0.35 + K.rnd(0, 0.3), c * 0.5, mul(L.wall, 1.12), { moss: st === 'hall' ? 0 : 0.35, mossCol: 0x7a8a5a });
  } else {
    K.mat(mul(L.wall, 0.85), 'stone'); K.box(x, y + 0.15, z, c * 0.92, 0.4, c * 0.92, { b: 0.06, ao: 0.3 });
    K.mat(K.vary(L.wall, 0.06), 'masonry'); K.box(x, y + 0.95, z, c * 0.72, 1.3, c * 0.72, { b: 0.08, ao: 0.2 });
    K.mat(mul(L.wall, 1.2), 'stone'); K.box(x, y + 1.7, z, c * 0.86, 0.24, c * 0.86, { b: 0.06 });
    K.mat(0xc8a050, 'plain', FX.gloss); K.box(x, y + 1.2, z, c * 0.75, 0.12, c * 0.75, { b: 0.02 });
  }
}

function rockModel(st) {
  const L = lookOf(st);
  return model('hm-rock-' + st, (K) => {
    boulder(K, 0, 0, 0, 0.92, 0.86, 0.92, L.rock, { round: true, shape: 2, ry: 0.3, bev: 0.2, moss: L.moss ? 0.45 : 0, mossCol: L.moss || 0 });
    boulder(K, 0.42, 0.1, 0.36, 0.55, 0.55, 0.55, mul(L.rock, 0.94), { round: true, shape: 4 });
    boulder(K, -0.4, -0.15, -0.3, 0.58, 0.55, 0.55, mul(L.rock, 1.05), { round: true, shape: 1 });
    // a painted band marks it as movable
    K.mat(L.glow, 'plain', CFX.lamp); K.lathe(0, -0.06, 0, [[0.9, 0], [0.93, 0.06], [0.9, 0.12]], 20);
  });
}

function plate(st, on) {
  const L = lookOf(st);
  return model(`hm-plate-${st}-${on}`, (K) => {
    K.mat(on ? L.ok : L.glow, 'plain', on ? CFX.lamp : CFX.pulse);
    ring(K, 0, 0, 0, 0.62, 0.78, 28);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.785; K.rbox(Math.cos(a) * 0.36, 0, Math.sin(a) * 0.36, 0.34, 0.02, 0.1, 0, -a, 0, { b: 0 }); }
    K.cyl(0, -0.01, 0, 0.16, 0.16, 0.03, 12);
  }, { cast: false });
}

/** Builds the board of puzzle P. */
export function boardView(A, P) {
  const { B, cell: c } = P, st = LOOK[P.style] ? P.style : 'stone', L = LOOK[st];
  const obj = new THREE.Group(); obj.name = 'hm-board-' + P.id;
  let y = -1e9;
  for (let k = 0; k < B.n; k++) { const [x, z] = P.pos(k); y = Math.max(y, A.ground(x, z)); }
  y = Math.min(y, A.ground(...P.at) + 0.3) + 0.06;
  const R = rng(P.id.length * 97 + B.n);
  const edgeOf = (k) => { const i = k % B.w, j = (k / B.w) | 0; return i === 0 || j === 0 || i === B.w - 1 || j === B.h - 1; };
  // walls on the side the camera looks from stay low
  const lowSide = (k) => { const [x, z] = P.pos(k); return edgeOf(k) && (x - P.at[0]) * P.fwd[0] + (z - P.at[1]) * P.fwd[1] < 0; };

  obj.add(build((K) => {
    for (let k = 0; k < B.n; k++) {
      if (B.outside[k]) continue;
      const [x, z] = P.pos(k), t = B.cell[k], i = k % B.w, j = (k / B.w) | 0;
      if (t === T.WALL) {
        if ([0, 1, 2, 3].every((d) => isWall(B, next(B, k, d)))) { K.mat(mul(L.wall, 0.8), 'stone'); K.box(x, y + 0.4, z, c, 1.2, c, { b: 0, skip: 'y' }); continue; }
        wallCell(K, st, L, x, y, z, c, edgeOf(k), lowSide(k));
        continue;
      }
      K.mat(L.base, 'stone'); K.box(x, y - 0.45, z, c, 0.8, c, { b: 0, skip: 'yY' });
      K.face([[x - c / 2, y - 0.05, z - c / 2], [x - c / 2, y - 0.05, z + c / 2], [x + c / 2, y - 0.05, z + c / 2], [x + c / 2, y - 0.05, z - c / 2]], [0, 1, 0]);
      if (t === T.HOLE) {
        K.mat(0x0c0a0a, 'plain'); K.box(x, y - 0.03, z, c * 0.86, 0.04, c * 0.86, { b: 0 });
        K.mat(0x2a2420, 'plain'); K.box(x, y - 0.015, z - c * 0.36, c * 0.86, 0.03, c * 0.14, { b: 0 });
        K.mat(mul(L.tile[0], 0.8), 'stone');
        for (const s of [-1, 1]) { K.box(x + s * c * 0.45, y + 0.03, z, c * 0.1, 0.14, c, { b: 0.03 }); K.box(x, y + 0.03, z + s * c * 0.45, c * 0.8, 0.14, c * 0.1, { b: 0.03 }); }
        continue;
      }
      if (t === T.ICE) {
        K.mat(mix(0xbfe6ff, 0x9cd0f4, R() * 0.6), 'plain', FX.gloss); K.box(x, y - 0.02, z, c * 0.99, 0.06, c * 0.99, { b: 0.01 });
        K.mat(0xf4fbff, 'plain', FX.gloss);
        for (let n = 0; n < 2; n++) K.rbox(x + (R() - 0.5) * c * 0.5, y + 0.012, z + (R() - 0.5) * c * 0.5, c * (0.2 + R() * 0.25), 0.005, 0.05, 0, 0.6, 0, { b: 0 });
        continue;
      }
      K.mat(K.vary(L.tile[(i + j) % 2], 0.04), st === 'wood' ? 'soil' : 'stone', 0);
      K.box(x, y - 0.03, z, c * 0.95, 0.08, c * 0.95, { b: 0.03, skip: 'y' });
      if (t === T.SWITCH) {
        K.mat(0x4a4440, 'stone'); K.cyl(x, y, z, c * 0.46, c * 0.44, 0.06, 24);
        K.mat(0x6a625a, 'plain', FX.gloss); K.cyl(x, y + 0.05, z, c * 0.27, c * 0.26, 0.06, 20);
      }
      if (t === T.EXIT || k === B.start) {
        K.mat(0xe8d8a8, 'plain');
        const a = Math.atan2(P.fwd[0], P.fwd[1]);
        K.push(x, y + 0.02, z, a);
        for (const o of [-0.3, 0.2]) for (const s of [-1, 1]) K.rbox(s * 0.2, 0, o, 0.12, 0.02, 0.6, 0, -s * 0.8, 0, { b: 0 });
        K.pop();
      }
    }
    // lever post
    const [lx, lz] = P.lever, ly = A.ground(lx, lz);
    K.mat(0x8a8278, 'stone'); K.box(lx, ly + 0.3, lz, 0.8, 0.8, 0.7, { b: 0.08, ao: 0.3 });
    K.mat(0x3d4350, 'plain', FX.gloss); K.box(lx, ly + 0.72, lz, 0.5, 0.08, 0.3, { b: 0.02 });
  }, 11 + B.n));

  const lever = model('hm-lever', (K) => { K.mat(0x6a4a30, 'wood'); K.cyl(0, 0, 0, 0.05, 0.05, 0.8, 6); K.mat(0xe04a3a, 'plain', FX.gloss); K.ball(0, 0.85, 0, 0.14, 0.14, 0.14, 10, 8); });
  lever.position.set(P.lever[0], A.ground(...P.lever) + 0.7, P.lever[1]); lever.rotation.z = 0.5; obj.add(lever);

  const plates = B.switches.map((k) => {
    const [x, z] = P.pos(k), off = plate(st, false), on = plate(st, true), s = c / 2.1;
    for (const m of [off, on]) { m.position.set(x, y + 0.13, z); m.scale.set(s, 1, s); obj.add(m); }
    return { k, off, on };
  });
  const plugs = B.holes.map((k) => {
    const [x, z] = P.pos(k);
    const m = model('hm-plug-' + st, (K) => { K.mat(mul(L.rock, 0.85), 'stone'); K.box(0, 0, 0, 1, 0.1, 1, { b: 0.04 }); boulder(K, 0, 0.02, 0, 0.42, 0.08, 0.42, L.rock, { round: true, shape: 2 }); });
    m.position.set(x, y - 0.02, z); m.scale.set(c * 0.86, 1, c * 0.86); obj.add(m);
    return { k, m };
  });
  const rs = (c / 2.2) * 1.08;
  const rocks = B.rocks.map(() => { const m = rockModel(st); m.scale.setScalar(rs); const g = new THREE.Group(); m.position.y = 0.78 * rs; g.add(m); obj.add(g); return { g, m }; });

  // arrow showing where the next push goes
  const hint = new THREE.Mesh(arrowGeo(), glowMat(0xffe080, 0.9)); hint.visible = false; hint.renderOrder = 4; obj.add(hint);
  A.scene.add(obj);

  const V = {
    obj, y, rocks, lever, look: L,
    place(i, k) { const r = rocks[i]; r.g.visible = k >= 0; if (k < 0) return; const [x, z] = P.pos(k); r.g.position.set(x, y, z); r.m.position.y = 0.78 * rs; r.g.scale.setScalar(1); },
    sync(s) {
      s.rocks.forEach((k, i) => V.place(i, k));
      V.marks(s);
    },
    marks(s) {
      for (const p of plates) { const on = s.rocks.includes(p.k); p.on.visible = on; p.off.visible = !on; }
      for (const p of plugs) p.m.visible = s.filled.has(p.k);
    },
    hint(k, d) {
      hint.visible = k >= 0; if (k < 0) return;
      const [x, z] = P.pos(k); hint.position.set(x, y + 0.16, z); hint.rotation.y = [Math.PI, HP, 0, -HP][d]; hint.scale.setScalar(c / 2.2);
    },
  };
  return V;
}

let arrow;
function arrowGeo() {
  if (arrow) return arrow;
  const s = new THREE.Shape(); s.moveTo(-0.5, 0); s.lineTo(0, 0.55); s.lineTo(0.5, 0); s.lineTo(0.25, 0); s.lineTo(0, 0.28); s.lineTo(-0.25, 0);
  arrow = new THREE.ShapeGeometry(s); arrow.rotateX(HP); arrow.scale(1.2, 1, 1.2);
  // ShapeGeometry faces +Y after rotating the other way; the material is double sided
  return arrow;
}

/** Flat additive glow. */
export function glowMat(col, a = 1) {
  return shader({ ...PREMULT, uniforms: { uC: { value: new THREE.Color(col) }, uA: { value: a } },
    vertexShader: 'void main(){ gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform vec3 uC; uniform float uA; void main(){ float a = uA*(.75+.25*sin(uTime*5.)); gl_FragColor = vec4(uC*a*1.4, a*.6); }' });
}

// ---------- Flash locks ----------

/** A chasm drawn over the floor, with stepping stones that show only in the light. */
export function pitView(A, L) {
  const obj = new THREE.Group(); obj.name = 'hm-pit-' + L.id;
  const [x0, z0, x1, z1] = L.pitSet.box, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, y = A.ground(cx, cz);
  // mask: r = inside the pit, g = distance-ish to the way
  const N = 128, data = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = x0 + ((i + 0.5) / N) * w, z = z0 + ((j + 0.5) / N) * d, k = (j * N + i) * 4;
    data[k] = Math.max(0, Math.min(255, 128 - L.pitSet.d(x, z) * 40));
    data[k + 1] = Math.max(0, Math.min(255, 128 - L.waySet.d(x, z) * 40));
    data[k + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, N, N); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
  const mat = shader({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    uniforms: { uM: { value: tex }, uLit: { value: 0 }, uShade: { value: 1 }, uS: { value: new THREE.Vector2(w, d) } },
    vertexShader: 'varying vec2 vU; varying vec3 vW; void main(){ vU = uv; vec4 p = modelMatrix*vec4(position,1.); vW = p.xyz; gl_Position = projectionMatrix*viewMatrix*p; }',
    fragmentShader: `uniform sampler2D uM; uniform float uLit; uniform float uShade; uniform vec2 uS; varying vec2 vU; varying vec3 vW;
      void main(){
        vec2 m = (texture2D(uM, vU).rg - .5) * 6.4;
        float n = texture2D(uNoise, vW.xz*.21).r - .5, n2 = texture2D(uNoise, vW.xz*.06).r - .5;
        float pit = m.r + .5 + n*.7 + n2*1.4, way = m.g + n*.5;
        float hole = min(pit, -way*uLit + (1.-uLit)*9.);
        if (hole < -.1) discard;
        // look down into the chasm along the view ray
        vec3 V = normalize(vW - cameraPosition);
        vec2 par = V.xz / max(-V.y, .25);
        float depth = 0.;
        for (int i = 1; i <= 6; i++) { vec2 q = vU + par*float(i)*.7/uS; vec2 s = (texture2D(uM, q).rg - .5)*6.4; float h2 = min(s.r, -s.g*uLit + (1.-uLit)*9.); if (h2 < 0.) break; depth = float(i)/6.; }
        float strata = texture2D(uNoise, vec2((vW.x+vW.z)*.3, depth*.8)).r;
        vec3 wall = mix(vec3(.13,.11,.15), vec3(.01,.01,.02), smoothstep(0., .6, depth)) * (.6+.8*strata);
        vec2 deep = vW.xz + par*8.;
        float mist = texture2D(uNoise, deep*.05 + uTime*.02).r;
        vec3 col = mix(wall, vec3(.004,.006,.014) + vec3(.02,.05,.10)*mist*mist*mist*2., smoothstep(.5, .9, depth));
        float rim = smoothstep(.35, 0., hole);
        col = mix(col, vec3(.2,.18,.22), rim*.6);
        float glow = smoothstep(.6, 0., -way) * uLit;
        col += vec3(1., .7, .3) * glow * .12;
        gl_FragColor = vec4(col*uShade, smoothstep(-.1, .1, hole));
      }` });
  const g = new THREE.PlaneGeometry(w, d); g.rotateX(-HP);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
  const pit = new THREE.Mesh(g, mat); pit.position.set(cx, y + 0.08, cz); pit.renderOrder = 1; pit.userData.noReflect = true; obj.add(pit);

  const stones = [], R = rng(77);
  for (let i = 0; i < L.path.length - 1; i++) {
    const [ax, az] = L.path[i], [bx, bz] = L.path[i + 1], len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(len / 1.5));
    for (let k = 0; k < n; k++) { const t = k / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t; if (L.pitSet.d(x, z) < 0.8) stones.push([x, z, Math.atan2(bx - ax, bz - az)]); }
  }
  obj.add(build((K) => {
    const Q2 = rng(5);
    for (let i = 0; i < 500; i++) {
      const x = x0 + Q2() * w, z = z0 + Q2() * d, e = L.pitSet.d(x, z);
      if (Math.abs(e) > 0.7 || L.waySet.d(x, z) < 1.2 || A.camp.walk.d(x, z, 4) > 0.5) continue;
      const s = 0.4 + Q2() * 0.6; boulder(K, x, y, z, s * 1.4, s * 0.6, s, 0x6a6474);
    }
  }, 8, { cast: false }));
  const way = new THREE.Group();
  way.add(build((K) => {
    for (const [x, z, a] of stones) {
      K.push(x, y, z, a + (R() - 0.5) * 0.3);
      boulder(K, 0, 0.0, 0, L.w * 0.95, 0.16, 0.8, 0x8a8494, { ry: 0, bev: 0.3 });
      K.pop();
    }
  }));
  way.add(build((K) => {
    K.mat(0xffc860, 'plain', CFX.pulse);
    for (const [x, z, a] of stones) { K.push(x, y + 0.17, z, a); ring(K, 0, 0, 0, 0.3, 0.4, 12); K.rbox(0, 0, 0, 0.22, 0.03, 0.22, 0, 0.785, 0, { b: 0 }); K.pop(); }
  }, 3, { cast: false }));
  obj.add(way); A.scene.add(obj);
  return { obj, set(k) { mat.uniforms.uLit.value = k; if (L.dim) mat.uniforms.uShade.value = 0.06 + 0.94 * k; way.visible = k > 0.05; way.position.y = (1 - k) * -0.3; } };
}

/** Hidden floor switches and the grooves that lead from them to their door. */
export function switchView(A, L) {
  const obj = new THREE.Group(); obj.name = 'hm-switch-' + L.id;
  const [gx, gz] = L.gate.at;
  obj.add(build((K) => {
    for (const [x, z] of L.at) {
      const y = A.ground(x, z);
      K.mat(0x5a5460, 'stone'); K.cyl(x, y - 0.1, z, 1.0, 0.9, 0.22, 8);
      K.mat(0x8a8090, 'stone'); K.cyl(x, y + 0.1, z, 0.62, 0.58, 0.12, 8);
    }
  }, 5, { cast: false }));
  let trail = null;
  const makeTrail = () => build((K) => {
    K.mat(0xffc860, 'plain', CFX.lamp);
    for (const [x, z] of L.at) {
      const line = [{ x, z }, ...findPath(A, { x, z }, { x: gx, z: gz }), { x: gx, z: gz }];
      let acc = -1;
      for (let i = 0; i < line.length - 1; i++) {
        const a = line[i], b = line[i + 1], len = Math.hypot(b.x - a.x, b.z - a.z); if (len < 1e-3) continue;
        for (; acc < len; acc += 1.1) { if (acc < 0) continue; const t = acc / len, px = a.x + (b.x - a.x) * t, pz = a.z + (b.z - a.z) * t; K.rbox(px, A.ground(px, pz) + 0.05, pz, 0.12, 0.04, 0.5, 0, Math.atan2(b.x - a.x, b.z - a.z), 0, { b: 0 }); }
        acc -= len;
      }
    }
  }, 6, { cast: false });
  const gem = (col, fx) => model('hm-gem' + col, (K) => {
    K.mat(col, 'plain', fx); ring(K, 0, 0.14, 0, 0.7, 0.86, 8);
    K.lathe(0, 0.9, 0, [[0, -0.35], [0.24, 0], [0, 0.4]], 6);
  }, { cast: false });
  const list = L.at.map(([x, z]) => {
    const off = gem(0xffc040, CFX.pulse), on = gem(0x60f0a0, CFX.lamp), y = A.ground(x, z);
    for (const m of [off, on]) { m.position.set(x, y, z); obj.add(m); }
    return { off, on, y };
  });
  A.scene.add(obj);
  return { obj, set(k, pressed) { obj.visible = k > 0.05;
    if (obj.visible && !trail) obj.add((trail = makeTrail()));
    if (trail) trail.visible = !pressed.every(Boolean); list.forEach((s, i) => { s.on.visible = !!pressed[i]; s.off.visible = !pressed[i]; s.off.rotation.y += 0.02; }); } };
}

// ---------- thicket ----------
export function thicketModel(A, b) {
  const obj = new THREE.Group(), hw = (b.box?.[0] || 2.5) - 0.3;
  obj.add(build((K) => {
    for (let i = 0; i < 16; i++) {
      const x = K.rnd(-hw, hw), z = K.rnd(-0.4, 0.4), h = K.rnd(1.4, 2.4), l = K.rnd(-1.4, 1.4);
      K.mat(K.vary(0x6a4a34, 0.15), 'wood');
      limb(K, [[x, -0.2, z], [x + l * 0.3, h * 0.6, z + 0.3], [x + l, h, z - 0.2], [x + l * 1.4, h * 0.7, z]], 0.09, 0.02, { n: 6, seg: 5 });
      K.mat(0xe8dcc0, 'plain');
      for (let t = 1; t < 4; t++) { const px = x + l * t * 0.25, py = h * t * 0.25; K.rod([px, py, z + 0.2], [px + 0.1, py + 0.12, z + 0.42], 0.03, 0.003, 3); }
    }
    // a ribbon tied across marks the spot
    K.mat(0xe84a3a, 'cloth', FX.cloth); K.box(0, 1.5, 0.75, 0.5, 0.16, 0.03, { b: 0 }); K.rbox(0.1, 1.25, 0.76, 0.12, 0.45, 0.03, 0, 0, 0.3, { b: 0 });
  }, 21));
  const lobes = []; for (let x = -hw + 0.6; x <= hw - 0.5; x += 1.1) lobes.push([x, 0.9 + (lobes.length % 2) * 0.3, 0, 1.0, 0.95, 0.8]);
  const Lf = new Leaves(9); Lf.canopy(lobes, { pal: 6, size: 0.7, sway: 0.04, density: 0.8, flowers: [0xff7090, 0xffffff], nf: 14 });
  obj.add(leafMesh(Lf.geo()));
  return obj;
}

// ---------- landmarks ----------

/** A cave mouth in a heap of rock. Local +Z faces out. */
export function mouthView(A, m) {
  const obj = build((K) => {
    const R = rng(5);
    for (let i = 0; i < 11; i++) {
      const a = (i / 10) * Math.PI, x = Math.cos(a) * 4.4, y = Math.sin(a) * 5.2;
      boulder(K, x, y, -1.2 - R(), 1.7 + R() * 0.5, 1.5 + R() * 0.5, 1.8, 0x8e8884, { moss: 0.3 });
    }
    for (const s of [-1, 1]) { boulder(K, s * 6, 2.5, -3.5, 3.2, 4.5, 3.5, 0x847e7c, { moss: 0.4 }); boulder(K, s * 4.2, 0.3, 0.4, 0.9, 0.8, 0.9, 0x9a948e); }
    boulder(K, 0, 7.5, -5, 5.5, 3.5, 4, 0x847e7c, { moss: 0.5 });
    boulder(K, 0, 3, -6.5, 5, 5, 3, 0x6a6464);
    K.mat(0x050508, 'plain');
    const pts = []; for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI; pts.push([Math.cos(a) * 3.4, Math.sin(a) * 4.6 - 0.3, -1.4]); }
    K.face(pts, [0, 0, 1]);
    K.mat(0x6a4a30, 'wood'); for (const s of [-1, 1]) K.box(s * 2.4, 1.7, -0.9, 0.4, 3.8, 0.4, { b: 0.04 });
    K.box(0, 3.6, -0.9, 5.8, 0.45, 0.45, { b: 0.04 });
    K.mat(0xffb050, 'plain', CFX.lamp); for (const s of [-1, 1]) K.ball(s * 2.4, 2.7, -0.55, 0.18, 0.22, 0.18, 8, 6);
  }, 31);
  const x = m.at[0] - Math.sin(m.yaw) * 0.5, z = m.at[1] - Math.cos(m.yaw) * 0.5;
  obj.position.set(x, A.ground(...m.at), z); obj.rotation.y = m.yaw; A.scene.add(obj);
  return obj;
}

/** A pillar of rock crowned by a paved lookout. */
export function spireView(A, g) {
  const [x, z, r] = g.isle, y = g.spire, obj = new THREE.Group();
  obj.add(build((K) => {
    const n = seg(18, 10);
    K.mat(0x8c8a90, 'stone');
    K.lathe(x, y - 50, z, [[r * 2.6, 0, 0.6], [r * 1.9, 18, 0.7], [r * 1.3, 34, 0.8], [r * 1.1, 42, 0.9], [r + 1.6, 48.5, 1], [r + 1.4, 49.8, 1], [0, 49.9, 1]], n);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU + 0.3, d = 8 + (i % 4) * 6, q = r * (1.0 + d / 40); boulder(K, x + Math.cos(a) * q, y - d, z + Math.sin(a) * q, 3.5, 6, 3.5, 0x84828a, { moss: 0.3 }); }
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; boulder(K, x + Math.cos(a) * (r + 0.6), y - 2.2 - (i % 3), z + Math.sin(a) * (r + 0.6), 2.6, 2.4, 2.6, 0x8c8a90, { moss: 0.6, mossCol: 0x6a9a50 }); }
    K.mat(0x6a9a50, 'soil'); K.cyl(x, y - 0.3, z, r + 1.3, r + 1.1, 0.28, n);
    K.mat(0xd8d0c0, 'stone'); K.cyl(x, y - 0.1, z, r * 0.72, r * 0.7, 0.14, n);
    K.mat(0xd8b050, 'plain', FX.gloss); ring(K, x, y + 0.05, z, r * 0.6, r * 0.64, 32);
    // columns around the back
    const back = g.yaw;
    for (let i = -2; i <= 2; i++) {
      const a = back + i * 0.55, px = x + Math.sin(a) * (r + 0.2), pz = z + Math.cos(a) * (r + 0.2), h = 4.5 - Math.abs(i) * 0.8;
      K.mat(0xece4d4, 'stone'); K.box(px, y + 0.2, pz, 1.1, 0.5, 1.1, { b: 0.06 }); K.cyl(px, y + 0.4, pz, 0.4, 0.34, h, 10); K.box(px, y + h + 0.5, pz, 1.1, 0.3, 1.1, { b: 0.05 });
      K.mat(0xd8b050, 'plain', FX.gloss); K.ball(px, y + h + 0.95, pz, 0.3, 0.3, 0.3, 10, 8);
    }
  }, 41));
  A.scene.add(obj);
  return obj;
}

/** Rock lining the walls of a carved chasm. */
export function chasmView(A, g) {
  const col = g.style === 'red' ? 0xb8683e : 0x8e8884, deep = mul(col, 0.55), [l, r] = g.carve.len, R = rng(13), gapV = Q < 0.7 ? 4 : 2.8;
  const obj = build((K) => {
    for (const s of [-1, 1]) for (let v = -l - 2; v <= r + 2; v += gapV) {
      const [tx, tz] = g.world(s * (g.half + 2), v), top = A.ground(tx, tz), depth = top - g.carve.floor;
      if (depth < 2.5) continue;
      const rows = Math.max(2, Math.round(depth / 3.2));
      for (let k = 0; k < rows; k++) {
        const t = (k + 0.5) / rows, [x, z] = g.world(s * (g.half - 0.4 - t * 1.8), v + (R() - 0.5) * 1.5 + (k % 2));
        boulder(K, x, top - 0.4 - t * depth, z, gapV * 0.75, (depth / rows) * 0.75, 1.6, mix(col, deep, t * 0.8 + R() * 0.2), { ry: g.yaw + (R() - 0.5) * 0.5 });
      }
      if (Math.abs(v) > g.width + 1.5 && R() < 0.45) { const [a, b] = g.world(s * (g.half + 0.6), v); boulder(K, a, top - 0.2, b, 1.2, 0.7, 1.0, col); }
    }
    for (let i = 0; i < 16; i++) { const [x, z] = g.world((R() - 0.5) * g.half, -l + R() * (l + r)), s = 0.8 + R() * 1.6; boulder(K, x, A.ground(x, z), z, s * 1.3, s, s, deep); }
  }, 51, { cast: false });
  A.scene.add(obj);
  return obj;
}
