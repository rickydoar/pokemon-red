import * as THREE from 'three';
import { smooth, damp } from '../../../../../../core.js';
import { shader } from '../../../../../../hd/shared.js';
import { mul, archPts } from '../../../../../../hd/town/kit.js';
import { TFX } from '../../../scene/tower/mat.js';
import { buildShell, buildExits, partition, BAYS } from '../../../scene/tower/shell.js';
import { graveRow } from '../../../scene/tower/rows.js';
import { HP, TAU, IRON, candles, grave, rubble, drape, shimenawa, crescent, stone, metal, miniBall } from '../../../scene/tower/props.js';
import { count, fxMesh, column } from '../../../scene/tower/fx.js';
import { sigil } from '../../../scene/tower/sigil.js';
import { F4 as T } from '../plan.js';
import { begin, rows, mid, lamp, prop, edgeDress, fog, wisps, numberFloors, charmWall, votive } from './kit.js';

// 4F: cold blue mist between long rows of graves, hanging charms and a crypt behind a curtain.

const COLD = 0x90c4ff, PALE = 0xb8dcff;
const HALL = { H: 6.5, wall: 0x7c809c, trim: 0xa0a4be, dado: 0x5c607c, glass: 0x88a8ff, moon: 0x98b4ff, cloth: 0x34487a, curtain: 0x3c4c80, band: 0x88a8d0, sigil: TFX.rune, flame: COLD, rag: 0.4, web: 0.4, broken: 0.3, nicheCandles: 0.25 };
const CRYPT = { ...HALL, H: 5.5, wall: 0x606a88, trim: 0x848ea8, crackCol: COLD, web: 0.8, fill: ['cracked', 'niches', 'plain'] };

export function build4F(ctx) {
  const C = begin(ctx, T, {
    seed: 77, key: 0.6, flame: COLD, wisp: 0x80c0ff, mist: 0x8898cc, grime: 0.36, follow: [0.11, 0.13, 0.2], abyss: 0x1c2c58,
    floor: { a: 0x747890, b: 0x6a6e86, c: 0x80829c, path: 0x8e90a8, moss: 0x44606e, inlay: 0x6a7490, scale: 1.5, cracks: 0.22, glow: 0x50a0ff, glowK: 0.25 },
  }, { stone: 0x9098b4, col: 0x90c0ff });
  const [x0, z0, x1, z1] = T.hall;
  const feats = [...C.feats, ...[-2.5, 9].map((z) => ({ at: [x0, z], w: 5, build: BAYS.curtain })), { at: [x1, -4], w: 5, build: BAYS.curtain },
    { at: [T.shrine[2], 8], w: 6, build: charmWall }];
  buildShell(C, (x, z, b) => (x < x0 - 0.1 ? { ...CRYPT, fill: b.len < 4 ? null : CRYPT.fill } : { ...HALL, fill: b.len < 4 ? null : ['window', charmWall, 'sconce', 'window', 'niches', 'banner', charmWall] }), feats);
  buildExits(C);
  numberFloors(C, '4F', { col: PALE, slab: 0x3a4464, side: { down: 1, up: -1 }, inlay: { down: [-11.6, 7.6] } });

  const st = { kinds: ['pillar', 'pillar', 'spire', 'slab', 'gorinto', 'obelisk'], cols: [0xa0a8c4, 0x9098b4, 0xa8acc4, 0x8890b0], kerb: 0x8690aa, bed: 0x565e78, tilt: 0.07, care: 0.4, candle: 0.55, incense: 0.12, sotoba: 0.35, moss: 0.5, mossCol: 0x44646e, rune: 0.3, runeCol: COLD, ruin: 0.35, flame: COLD, every: 5, fill: 0.4, power: 1.3 };
  rows(C).forEach((g, i) => {
    const long = g[3] - g[1] > 15;
    graveRow(C, g, { ...st, phase: i * 2, spine: long ? 0.7 : 0, gap: 1.75, sotoba: long ? 0 : 0.35, lamp: i % 2 ? 'candelabra' : 'toro', face: g[0] > 5 ? -1 : 1 },
      long ? (k, n) => (k === (g[1] <= z0 ? 0 : n - 1) ? () => {} : null) : i === 2 ? (k) => (k === 0 ? () => {} : null) : null);
    if (long) brazier(C, (g[0] + g[2]) / 2, g[1] <= z0 ? g[3] - 0.5 : g[1] + 0.5);
  });

  // the whispering stone
  const [wx, wz] = T.spots.whisper;
  C.at(wx, 0.16, wz - 1.6, 0, (K) => {
    stone(K, 0x6a7090); K.box(0, 0.2, 0, 1.8, 0.4, 1.0, { ao: 0.3 }); stone(K, 0x5a6080);
    K.push(0, 0.4, 0); K.extrude(archPts(1.3, 2.3, 0.65, 10), -0.22, 0.22, { b: 0.05 });
    crescent(K, -0.05, 1.6, 0.22, 0.36, PALE, TFX.rune);
    K.mat(COLD, 'plain', TFX.rune); for (let i = -1; i <= 1; i++) for (let j = 0; j < 5; j++) { K.phase = j * 0.2; K.box(i * 0.28, 1.05 - j * 0.17, 0.23, 0.16, 0.05, 0.01, { b: 0 }); } K.phase = 0; K.pop();
    candles(C, -0.7, 0.4, 0.35, 3); candles(C, 0.7, 0.4, 0.35, 3);
  });
  C.lightAt(wx, 2, wz + 1, COLD, 1.0, 7);
  C.wisp(wx, 3.2, wz - 1.5, PALE, { rx: 1.2, rz: 0.8, s: 0.28 });
  C.motes(wx, 1.5, wz, 0.8, 1, 1, 16, PALE, { star: true, s: 0.09 });

  // charms strung across the aisles
  for (const [a, b, z] of [[x0, x1, -8.5], [x0, x1, 3]]) charms(C, [a, 5.2, z], [b, 5.2, z]);

  crypt(C);
  shrine(C);
  for (const [x, z] of [[x0 + 1, z0 + 1], [x1 - 1, z1 - 1], [1, z0 + 1], [-3, z0 + 1], [5, z0 + 1]]) if (C.clear(x, z, 0.5)) lamp(C, x, z, 'candelabra', { power: 1.3 });
  edgeDress(C, T.hall, { ...st, kinds: ['broken', 'boulder', 'jizo', 'slab'] }, { skip: [[x0, -2.5, 3.5], [x0, 9, 3.5], [x1, -4, 3.5], [-16.5, 14, 3], [16.5, -14, 3]] });
  for (let i = 0; i < 12; i++) C.grime.push([C.r(x0, x1), C.r(z0, z1), C.r(2, 5), 0.5]);

  fog(C, T.hall, 50, 0.28, undefined, { d: 4, a: HP });
  wisps(C, [[-12, -8], [-12, 4], [-5, 6], [0, 4], [-3, -10], [7, 6], [7, -3], [14, 6], [14, -6], [8, 12]], [0x80c0ff, 0x9a90ff, 0x70e0e0]);
  C.motes(0, 2.5, 0, 16, 1.8, 14, 130, 0xa0c8ff, { k: 1.8 });
  C.finish();
}

function brazier(C, x, z) {
  C.at(x, 0, z, 0, (K) => {
    stone(K, 0x8690aa); K.box(0, 0.6, 0, 2.1, 1.2, 1.0, { ao: 0.3, b: 0.05 });
    stone(K, 0x98a4c0); K.box(0, 1.27, 0, 2.25, 0.16, 1.15, { b: 0.04 });
    metal(K, 0x444c64); K.lathe(0, 1.35, 0, [[0.15, 0], [0.1, 0.1], [0.4, 0.3], [0.42, 0.4], [0.3, 0.38], [0, 0.3]], 10);
    for (let i = 0; i < 4; i++) C.flame(Math.cos(i * 1.6) * (i ? 0.13 : 0), 1.65, Math.sin(i * 1.6) * (i ? 0.13 : 0), i ? 0.17 : 0.26, COLD, 2.2);
    C.halo(0, 2.1, 0, 2.6, COLD, 0.4, 1); C.light(0, 2.5, 0, COLD, 1.6, 9);
  });
}

function charms(C, a, b) {
  const K = C.K, P = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + 0.6 - Math.sin(t * Math.PI) * 0.7, a[2]];
  K.mat(0xb8a888, 'rope'); K.tube(Array.from({ length: 13 }, (_, i) => P(i / 12)), 0.03, 4);
  const n = Math.floor((b[0] - a[0]) / 1.6);
  for (let i = 1; i < n; i++) {
    const [x, y, z] = P(i / n), l = C.r(0.4, 0.6);
    K.phase = C.R(); K.swayFn = (px, py) => Math.max(0, y - py) * 0.15;
    K.mat(0xc0c4d4, 'plain'); K.grid(1, 3, (u, v) => [x + (u - 0.5) * 0.16, y - v * l, z], { two: true });
    K.mat(COLD, 'plain', TFX.rune); for (const s of [-1, 1]) K.grid(1, 3, (u, v) => [x + (u - 0.5) * 0.05, y - 0.1 - v * (l - 0.2), z + s * 0.012], { two: true });
    K.swayFn = null; K.phase = 0;
  }
}

function crypt(C) {
  const [cx0, cz0, cx1, cz1] = T.crypt, x = T.hall[0], mz = (T.cryptNeck[1] + T.cryptNeck[3]) / 2, gap = 2, H = HALL.H, top = H - 1.2;
  partition(C, x, mz, 1, 0, gap * 2, H, (K) => {
    K.mat(HALL.wall, 'masonry'); K.box(0, (top + H) / 2, -0.35, gap * 2, H - top, 0.7, { b: 0 });
    K.mat(mul(HALL.trim, 0.7), 'stone'); K.box(0, H, -0.25, gap * 2, 0.3, 1.1, { b: 0.04 });
    metal(K, IRON); K.rod([-gap - 0.3, top, 0.35], [gap + 0.3, top, 0.35], 0.05, 0.05, 5);
  }, { twoSided: true });
  const bay = C.bays[C.bays.length - 1];
  const halves = [-1, 1].map((s) => {
    const m = C.mover(x + 0.35, top, mz + s * gap, (K) => { K.push(0, 0, 0, HP); K.push(s * gap / 2, 0, 0); drape(K, gap + 0.1, top - 0.1, HALL.curtain, { amp: 0.1, sway: 0.16, rag: 0.5, band: HALL.band }); K.pop(); K.pop(); });
    m.castShadow = false; return m;
  });
  // shadowed masonry hides the crypt until someone comes near
  const cw = x - cx0 + 0.9, cd = cz1 - cz0 + 1.6, ch = CRYPT.H + 0.2;
  const veil = C.add(fxMesh(new THREE.BoxGeometry(cw, ch + 6, cd).translate(0, (ch - 6) / 2, 0), shader({
    uniforms: { uA: { value: 1 }, uTop: { value: ch } }, transparent: true, depthWrite: true,
    vertexShader: 'varying vec3 vW; varying vec3 vN; void main(){ vN = normal; vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: /* glsl */`uniform float uA; uniform float uTop; varying vec3 vW; varying vec3 vN;
      void main(){ vec2 q = abs(vN.y) > .5 ? vW.xz : vec2(vW.x+vW.z, vW.y);
        vec2 b = q/vec2(1.4,.8); b.x += floor(b.y)*.5; vec2 f = abs(fract(b)-.5);
        float n = texture2D(uNoise, q*.07).r, h = hdHash(floor(b));
        vec3 c = vec3(.04,.05,.11)*(.7+.5*h)*(.7+.6*n)*(1.-smoothstep(.44,.48,max(f.x,f.y))*.5);
        c *= abs(vN.y) > .5 ? 1.3 : .7*smoothstep(-6.,uTop,vW.y);
        float d = texture2D(uNoise, q*.12).r;
        gl_FragColor = vec4(c, smoothstep(d*.6, d*.6+.4, uA)); }`,
  }), 15));
  veil.position.set(x - 0.1 - cw / 2, 0, mz);
  let open = 0, seen = 0;
  C.ups.push((dt, t, cam, P) => {
    const near = P.x < x + 3.5 && Math.abs(P.z - mz) < 5 ? 1 : 0;
    seen = C.snap ? near : damp(seen, near, 3, dt);
    veil.material.uniforms.uA.value = 1 - seen; veil.material.depthWrite = seen < 0.05; veil.visible = seen < 0.99;
    const want = 1 - smooth(1.5, 4.5, Math.hypot((P.x - x) * 0.8, P.z - mz));
    open = C.snap ? want : damp(open, want, 5, dt);
    for (const m of halves) { m.scale.set(1, 1 - bay.k * 0.97, 1 - open * 0.65); m.position.y = top - bay.k * (top - 0.7); m.visible = bay.k < 0.9; }
  });
  for (let i = 0, n = count(8); i < n; i++) C.mote(x + C.r(0.5, 2.5), C.r(0.3, 1.2), mz + C.r(-1.4, 1.4), PALE, { rise: 0.8, drift: 0.8, k: 2 });
  C.mist(x + 1.3, 0.3, mz, 2, 0x88b0e0, 0.25, { a: 0, d: 1.5 });

  const st = { kinds: ['gorinto', 'boulder', 'broken'], cols: [0x8890ac, 0x78809c], tilt: 0.12, care: 0.4, dead: true, candle: 0.7, flame: COLD, moss: 0.8, mossCol: 0x3e6070, rune: 0.6, runeCol: COLD };
  for (const [gx, gz] of [[cx0 + 2, cz0 + 0.8], [cx0 + 4.2, cz0 + 0.8], [cx1 - 1.5, cz0 + 0.8]]) prop(C, gx, gz, C.r(-0.2, 0.2), 0.5, () => grave(C, st), 0.9);
  C.at(cx0 + 0.9, 0, mz, HP, (K) => {
    stone(K, 0x78809c); K.box(0, 0.25, 0, 2.6, 0.5, 1.2, { ao: 0.3 });
  });
  C.at(cx0 + 1.3, 0.5, mz, HP, () => grave(C, { ...st, cols: [0xa0a8c0], tilt: 0, care: 0, candle: 0, rune: 1 }, 'boulder'), C.K, 1.5);
  candles(C, cx0 + 1.2, 0.5, mz - 1.05, 3); candles(C, cx0 + 1.2, 0.5, mz + 1.05, 3);
  C.A.rect(cx0 + 0.9, mz, 0.65, 1.3);
  C.lightAt(cx0 + 2.5, 2.4, mz, COLD, 1.5, 7);
  C.motes(cx0 + 4, 2, mz, 3, 1.5, 3, 30, PALE);
  fog(C, T.crypt, 4, 0.3); rubble(C, cx1 - 1.5, cz1 - 1.2, 1, 8, 0x78809c, 0.25);
}

function shrine(C) {
  const [x0, z0, x1, z1] = T.shrine, [cx, cz] = mid(T.shrine);
  C.at(x1 - 0.8, 0, cz - 1.5, -HP, () => votive(C, 3.2, { stone: 0x8890ac, out: 0.4 })); C.A.rect(x1 - 0.8, cz - 1.5, 0.65, 1.6);
  prop(C, cx - 1, z0 + 1.2, 0, 0.8, (K) => {
    stone(K, 0x8890ac); K.box(0, 0.4, 0, 1.4, 0.8, 1.0, { ao: 0.3 });
    K.push(0, 0.8, 0, 0, 0, 0, 1.3); grave(C, { kinds: ['jizo'], cols: [0xa0a8c4], care: 0, candle: 0, bib: 0x4a6ab0 }); K.pop();
    shimenawa(K, [-0.7, 0.75, 0.56], [0.7, 0.75, 0.56], 0.15, 3);
    miniBall(K, 0.5, 0.9, 0.4, 0.1, 0.4, 0x8a60c0);
  });
  const S = C.add(sigil(2.2, 0x5080e0, 0xc0e0ff, 1)); S.position.set(cx, 0.04, cz + 0.5); S.userData.u.uK.value = 0.55;
  C.ups.push((dt) => S.userData.spin(dt * 0.6));
  const col = C.add(column(1.6, 1.2, 5, COLD, 0.1)); col.position.set(cx, 0, cz + 0.5);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, x = cx + Math.cos(a) * 2.6, z = cz + 0.5 + Math.sin(a) * 2.6; if (C.clear(x, z, -0.6) && x > x0 + 1) candles(C, x, 0, z, 2, { halo: 0.15, out: i % 3 === 0 }); }
  lamp(C, x0 + 0.9, z1 - 0.9, 'toro', { stone: 0x9098b4 });
  C.lightAt(cx, 2.5, cz, COLD, 1.0, 8);
  fog(C, T.shrine, 6, 0.3);
}
