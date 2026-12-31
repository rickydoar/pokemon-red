import * as THREE from 'three';
import { shader, POST } from '../../../../hd/shared.js';
import { clamp, smooth, ease } from '../../../../core.js';
import { mul, curve, chamferRect, archPts } from '../../../../hd/town/kit.js';
import { F } from '../../../../hd/rooms/cozy/mat.js';
import * as f from '../../../../hd/rooms/cozy/furn.js';
import { cable } from '../../../../hd/rooms/cozy/science.js';
import { beam, wave, setA } from '../../../../hd/rooms/civic/fx.js';
import { makeCreature, loadCreatures, creatureReady } from '../../../../models.js';
import { has, held } from '../util.js';
import { C, seg, hring, helix, dome, amber, tank } from './lab-props.js';

// The fossil revival chamber: a brass-ribbed glass vat between two culture tanks.

const HP = Math.PI / 2, TAU = Math.PI * 2;
const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
const VS = `varying vec2 vUv; varying vec3 vW; varying vec3 vN;
void main(){ vUv = uv; vW = (modelMatrix*vec4(position,1.)).xyz; vN = normalize(mat3(modelMatrix)*normal); gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.); }`;

export const KINDS = {
  helix: { mon: 'omanyte', col: 0x50c8ff, flag: 'cin_rev_helix' },
  dome: { mon: 'kabuto', col: 0xffc050, flag: 'cin_rev_dome' },
  amber: { mon: 'aerodactyl', col: 0xc890ff, flag: 'cin_rev_amber' },
};
const kindOf = (id) => Object.keys(KINDS).find((k) => k === id || KINDS[k].mon === id || KINDS[k].flag === id) || 'helix';

function fluidMat(u) {
  return shader({
    ...ADD, side: THREE.DoubleSide, uniforms: u, vertexShader: VS,
    fragmentShader: /* glsl */`
      uniform vec3 uCol; uniform float uPow, uPh, uClear; varying vec2 vUv; varying vec3 vW; varying vec3 vN;
      void main(){
        float nv = abs(dot(normalize(vN), normalize(cameraPosition - vW)));
        float a = vUv.x, y = vUv.y;
        float n = texture2D(uNoise, vec2(a*2.+y*.5-uPh*.08, y*.7-uPh*.25)).r;
        float n2 = texture2D(uNoise, vec2(a*3.-uPh*.05, y*1.4-uPh*.45)).g;
        // twin strands of a helix
        float s1 = pow(.5+.5*sin((a+y*1.6-uPh*.25)*6.2832), 14.), s2 = pow(.5+.5*sin((a+.5+y*1.6-uPh*.25)*6.2832), 14.);
        float rung = step(.8, fract(y*16.)) * smoothstep(.3,.9,.5+.5*sin((a+.25+y*1.6-uPh*.25)*12.566));
        float scan = exp(-pow((y-fract(uPh*.3))*12., 2.));
        float ends = exp(-y*6.)*.7 + exp(-(1.-y)*8.)*.4;
        float body = smoothstep(.45,.9,n*.7+n2*.5);
        float e = (body*.3 + (s1+s2)*(.25+uPow*.6) + rung*uPow*.25 + scan*(.15+uPow*.5))*(.35+.65*nv) + ends;
        vec3 c = mix(uCol, vec3(1.), clamp(uPow*.3*(s1+body), 0., .5))*e*(.28*(1.-uClear*.7)+uPow*1.1);
        gl_FragColor = vec4(hdDim(c), 1.);
      }`,
  });
}
function vatGlass(u) {
  return shader({
    transparent: true, depthWrite: false, uniforms: u, vertexShader: VS,
    fragmentShader: /* glsl */`
      uniform vec3 uCol; uniform float uPow, uPh, uClear; varying vec2 vUv; varying vec3 vW; varying vec3 vN;
      void main(){
        vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
        float fr = 1.-max(dot(N,V),0.);
        float s = dot(N, normalize(cross(vec3(0.,1.,0.), V)));
        float g = (smoothstep(.6,.64,-s)-smoothstep(.72,.76,-s)) + (smoothstep(.79,.81,-s)-smoothstep(.83,.85,-s))*.7 + (smoothstep(.7,.72,s)-smoothstep(.75,.77,s))*.5;
        g *= smoothstep(.05,.2,vUv.y)*(1.-smoothstep(.8,.95,vUv.y));
        float top = .9 + .012*sin(vUv.x*40.+uTime*2.) + uPow*.03*sin(vUv.x*25.+uPh*6.);
        float wet = 1.-smoothstep(top-.005, top+.005, vUv.y);
        float men = exp(-abs(vUv.y-top)*90.);
        float a = .04 + wet*(.1+.08*(1.-vUv.y))*(1.-uClear*.8) + fr*fr*fr*.55 + g*.35 + men*.5 + uPow*.08;
        vec3 c = mix(mix(vec3(.75,.92,1.), uCol, .35+wet*.5), vec3(1.5), max(g, men*.6))*(1.+uPow*.8);
        gl_FragColor = vec4(hdDim(c), min(a,.85));
      }`,
  });
}
const FOSSIL = { helix: (K) => helix(K, 0.55, 0xf0c890), dome: (K) => dome(K, 0.55), amber: (K) => amber(K, 0.55) };

/** Builds the chamber centred on (X, Z). Returns { revive(id), reset() }. */
export function buildChamber(R, X, Z) {
  const { K, U2, hd } = R, n = seg(40, 20);
  const r = 1.15, y0 = 0.8, y1 = 3.7, mid = (y0 + y1) / 2, H = y1 - y0;
  const back = -hd - Z; // local z of the back wall

  // ---- alcove on the back wall
  R.at(X, 0, -hd, 0, () => {
    K.mat(C.tealD, 'plain', F.gloss); K.extrude(archPts(6.6, 5.3, 2.2, 20), 0, 0.16, { b: 0.05, back: false });
    K.mat(0x24485e, 'plain', F.bead); K.extrude(archPts(6.1, 5.05, 2.0, 20), 0.1, 0.2, { b: 0.02, back: false });
    K.mat(C.brass, 'plain', F.metal); K.tube(archPts(6.1, 5.05, 2.0, 20).slice(1).concat([[-3.05, 0]]).map(([x, y]) => [x, y, 0.22]), 0.05, 6);
    // radiating dial behind the vat
    K.mat(mul(C.glow, 0.6), 'plain', F.glow); K.torus(0, 2.5, 0.23, 1.95, 0.035, 48, 4);
    for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; if (Math.sin(a) < -0.75) continue; K.mat(mul(i % 2 ? C.glow : C.amber, 0.7), 'plain', F.pulse); K.phase = i / 24; K.rbox(Math.cos(a) * 2.18, 2.5 + Math.sin(a) * 2.18, 0.23, i % 2 ? 0.14 : 0.26, 0.06, 0.04, 0, 0, a, { b: 0 }); }
    // pipework
    for (const s of [-1, 1]) {
      K.mat(C.copper, 'plain', F.metal); K.tube(curve([[s * 2.75, 0, 0.35], [s * 2.75, 3.2, 0.35], [s * 2.5, 4.1, 0.35], [s * 1.4, 4.6, 0.4], [s * 0.5, 4.5, 1.2]], 20), 0.08, 8);
      K.mat(C.brass, 'plain', F.metal); for (const y of [0.8, 1.8, 2.8]) K.cyl(s * 2.75, y, 0.35, 0.12, 0.12, 0.1, 10);
      f.gauge(K, s * 2.75, 2.35, 0.42, 0.16);
    }
  });

  // ---- the vat
  R.round(X, Z, 1.7, () => {
    K.mat(C.ink, 'plain', F.gloss); K.lathe(0, 0, 0, [[1.72, 0, 0.7], [1.74, 0.05], [1.74, 0.14], [1.68, 0.2], [0, 0.2]], n);
    K.mat(mul(C.glow, 0.8), 'plain', F.glow); K.lathe(0, 0.2, 0, [[1.6, 0], [1.6, 0.05], [1.54, 0.05]], n);
    K.mat(C.white, 'plain', F.gloss); K.lathe(0, 0.22, 0, [[1.52, 0, 0.8], [1.54, 0.1], [1.46, 0.34], [1.32, 0.48], [1.26, 0.58], [0, 0.58]], n);
    K.mat(C.teal, 'plain', F.gloss); K.lathe(0, 0.33, 0, [[1.545, 0], [1.515, 0.12]], n);
    K.mat(C.brass, 'plain', F.metal); hring(K, 0, y0, 0, r + 0.07, 0.08, n, 8); hring(K, 0, y1, 0, r + 0.07, 0.08, n, 8);
    for (let k = 0; k < 20; k++) { const a = (k / 20) * TAU; K.ball(Math.cos(a) * 1.66, 0.2, Math.sin(a) * 1.66, 0.03, 0.02, 0.03, 6, 4); }
    // emitter plates and cradle
    K.mat(C.ink, 'plain', F.metal); K.cyl(0, y0, 0, r, r, 0.03, n, { b: 0 });
    K.mat(C.glow, 'plain', F.glow); for (const q of [0.55, 0.8, 1.0]) K.lathe(0, y0 + 0.035, 0, [[q + 0.03, 0], [q - 0.03, 0]], n);
    K.mat(0x1c5a6a, 'plain', F.liquid); K.k = 0.55; K.lathe(0, y0, 0, [[r * 0.97, H * 0.9], [r * 0.97, 0]], n >> 1, { a0: Math.PI + 0.2, arc: Math.PI - 0.4 });
    K.mat(C.steel, 'plain', F.metal); K.lathe(0, y0, 0, [[0.4, 0], [0.2, 0.12], [0.14, 0.3], [0.34, 0.42], [0.3, 0.46], [0, 0.4]], 16);
    K.lathe(0, y1, 0, [[0, -0.4], [0.12, -0.35], [0.2, -0.15], [0.5, 0]], 16);
    K.mat(C.brass, 'plain', F.metal); for (let k = 0; k < 3; k++) { const a = k * 2.094; K.tube(curve([[Math.cos(a) * 0.3, y0 + 0.42, Math.sin(a) * 0.3], [Math.cos(a) * 0.42, y0 + 0.58, Math.sin(a) * 0.42], [Math.cos(a) * 0.36, y0 + 0.72, Math.sin(a) * 0.36]], 6), 0.025, 5); }
    // vents round the base
    for (let k = 0; k < 10; k++) {
      if (k === 0) continue;
      K.push(0, 0, 0, (k / 10) * TAU);
      K.mat(C.ink, 'plain'); K.rbox(0, 0.6, 1.45, 0.42, 0.14, 0.06, -0.55, 0, 0, { b: 0.01 });
      K.mat(k % 2 ? C.glow : C.amber, 'plain', F.pulse); K.phase = k / 10; K.ball(0, 0.62, 1.49, 0.05, 0.04, 0.03, 8, 5);
      K.pop();
    }
    // ribs, kept off the front so the fossil shows
    for (const a of [-HP - 0.9, -HP + 0.9, 0.1, Math.PI - 0.1]) {
      const c = Math.cos(a), s = Math.sin(a), P = (q, y) => [c * q, y, s * q];
      K.mat(C.white, 'plain', F.gloss);
      K.sweep(curve([P(1.42, 0.55), P(1.45, 1.0), P(1.29, 1.5), P(1.27, 3.15), P(1.42, 3.6), P(1.4, 3.95)], 14), chamferRect(0.22, 0.14, 0.04), { up: [c, 0, s] });
      K.mat(mul(C.glow, 0.9), 'plain', F.flow); K.us = 1; K.tube(curve([P(1.53, 1.0), P(1.36, 1.5), P(1.34, 3.15), P(1.49, 3.6)], 10), 0.03, 5);
      K.mat(C.coral, 'plain', F.gloss); for (const y of [1.7, 2.8]) K.ball(...P(1.3, y), 0.14, 0.08, 0.14, 10, 6);
    }
    // crown
    K.mat(C.white, 'plain', F.gloss);
    const cap = [[0, 0], [1.3, 0], [1.48, 0.08], [1.5, 0.3], [1.42, 0.36]];
    for (let k = 1; k <= 8; k++) { const a = (k / 8) * HP; cap.push([0.4 + Math.cos(a) * 0.98, 0.38 + Math.sin(a) * 0.42]); }
    K.lathe(0, y1, 0, cap, n);
    K.mat(C.teal, 'plain', F.gloss); K.lathe(0, y1 + 0.13, 0, [[1.51, 0], [1.515, 0.12]], n);
    K.mat(C.brass, 'plain', F.metal); hring(K, 0, y1 + 0.37, 0, 1.42, 0.04, n, 5);
    for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; K.tube(Array.from({ length: 7 }, (_, j) => { const t = (j / 6) * HP, q = 0.4 + Math.cos(t) * 1.0; return [Math.cos(a) * q, y1 + 0.38 + Math.sin(t) * 0.44, Math.sin(a) * q]; }), 0.03, 4); }
    // coil stack
    K.mat(C.ink, 'plain', F.metal); K.cyl(0, y1 + 0.75, 0, 0.14, 0.1, 0.7, 10);
    K.mat(C.copper, 'plain', F.metal); for (let k = 0; k < 4; k++) hring(K, 0, y1 + 0.92 + k * 0.13, 0, 0.36 - k * 0.06, 0.05, 18, 6);
    // front console
    R.at(0, 0, 1.42, 0, () => {
      K.mat(C.ink, 'plain', F.gloss); K.box(0, 0.45, 0, 1.1, 0.9, 0.36, { b: 0.05 });
      R.at(0, 0.95, 0.05, 0, () => {
        K.mat(C.white, 'plain', F.gloss); K.box(0, 0, 0, 1.25, 0.1, 0.55, { b: 0.04 });
        K.mat(C.ink, 'plain'); K.box(-0.2, 0.055, 0, 0.7, 0.02, 0.4, { b: 0 });
        R.at(-0.2, 0.07, 0, 0, () => R.screen(0, 0, 0, 0.64, 0.34, 5, C.glow), -HP);
        for (let i = 0; i < 4; i++) { K.mat([0xff5040, 0x50e080, 0xffc040, 0x50a0ff][i], 'plain', F.pulse); K.phase = i * 0.3; K.cyl(0.3 + (i % 2) * 0.15, 0.05, -0.1 + (i >> 1) * 0.18, 0.05, 0.05, 0.04, 10); }
      }, 0.5);
    });
    R.many(2, 30, 0, y0 + 0.05, 0, 0xa0fff0, 0.045, { a: H * 0.88, b: r * 0.85, k: 1.4 });
    R.many(5, 14, 0, mid, 0, [C.glow, 0xffffff], 0.07, { a: 1.8, b: 0.8, k: 2, grp: 1 });
    R.many(5, 50, 0, mid, 0, [C.glow, 0xffd070, 0xffffff], 0.13, { a: 3.4, b: 2.0, k: 2.6, grp: 2 });
    R.many(4, 30, 0, 0.3, 0, [0xffe0a0, 0xa0fff0], 0.12, { a: 5, b: 2.6, k: 2.5, grp: 2 });
    R.sprite(3, 0, mid, 0.3, C.glow, 2.6, { k: 0.12, a: 0.15, grp: 1 });
  }, { solid: false });

  // ---- flanking culture tanks
  for (const s of [-1, 1]) {
    const tx = X + s * 2.45, tz = Z + back + 0.95, col = s < 0 ? 0x40c8e8 : 0x70e090;
    let top;
    R.round(tx, tz, 0.62, () => { top = tank(R, 0.48, 1.9, col, (y) => { K.push(0, y, 0.05, s * 0.4); if (s < 0) helix(K, 0.26, 0xc8d8e8); else dome(K, 0.26); K.pop(); }); });
    K.mat(mul(col, 0.8), 'plain', F.flow); K.us = 1;
    const path = curve([[tx, top - 0.05, tz], [tx, top + 0.9, tz], [X + s * 1.9, y1 + 0.9, Z - 0.5], [X + s * 1.1, y1 + 0.5, Z - 0.3]], 18);
    K.tube(path, 0.07, 8);
    K.mat(C.brass, 'plain', F.metal); for (const i of [3, 8, 13]) K.ball(...path[i], 0.11, 0.11, 0.11, 8, 6);
    cable(K, [[tx - s * 0.4, 0.2, tz + 0.3], [X + s * 1.9, 0.06, Z + 0.1], [X + s * 1.5, 0.2, Z + 0.3]], C.ink, 0.06);
    cable(K, [[tx - s * 0.2, 0.15, tz + 0.5], [X + s * 2.1, 0.05, Z + 0.6], [X + s * 1.4, 0.15, Z + 0.8]], C.coral, 0.04);
  }
  R.A.rect(X, -hd + 0.6, 3.1, 0.6);

  // ---- moving parts
  const u = { uCol: { value: new THREE.Color(C.glow) }, uPow: { value: 0 }, uPh: { value: 0 }, uClear: { value: 0 } };
  const grp = R.add(new THREE.Group()); grp.position.set(X, 0, Z);
  const put = (o, y, order) => { o.position.y = y; if (order !== undefined) o.renderOrder = order; grp.add(o); return o; };
  const fm = fluidMat(u);
  put(new THREE.Mesh(new THREE.CylinderGeometry(r * 0.95, r * 0.95, H * 0.9, n, 1, true), fm), y0 + H * 0.45, 3);
  const inner = put(new THREE.Mesh(new THREE.CylinderGeometry(r * 0.55, r * 0.6, H * 0.9, 20, 1, true), fm), y0 + H * 0.45, 3); inner.rotation.y = 2;
  put(new THREE.Mesh(new THREE.CylinderGeometry(r, r, H, n, 1, true), vatGlass(u)), mid, 5);

  const fossils = {}, mons = {};
  for (const k in KINDS) fossils[k] = R.mover(X, mid, Z, FOSSIL[k]);
  // the revived Pokémon itself appears in the vat
  const monFor = (k) => {
    const id = KINDS[k].mon;
    if (mons[k] || !creatureReady(id)) return mons[k];
    const c = makeCreature(id), hold = put(new THREE.Group(), mid);
    const s = Math.min(1.8 / Math.max(c.height, 0.3), 1.15 / Math.max(c.radius, 0.3));
    c.obj.scale.multiplyScalar(s); c.obj.position.y = -(c.center ?? c.height / 2) * s;
    c.obj.traverse((o) => { o.castShadow = false; });
    hold.add(c.obj); hold.visible = false;
    return (mons[k] = { c, hold });
  };
  const core = R.mover(X, mid, Z, (k) => { k.mat(0xfff0c8, 'plain', F.glow); k.ball(0, 0, 0, 0.4, 0.4, 0.4, 16, 12, { ao: 0 }); });
  const orb = R.mover(X, y1 + 1.6, Z, (k) => { k.mat(mul(C.amber, 0.9), 'plain', F.glow); k.ball(0, 0, 0, 0.2, 0.2, 0.2, 14, 10, { ao: 0 }); });
  R.sprite(3, X, y1 + 1.6, Z, C.amber, 1.1, { k: 0.35, a: 0.2, grp: 1 });
  const rings = [0.92, 0.8].map((q, i) => R.mover(X, mid, Z, (k) => {
    k.mat(i ? C.steel : C.brass, 'plain', F.metal); hring(k, 0, 0, 0, q, 0.03, 36, 6);
    k.mat(C.glow, 'plain', F.glow); for (let j = 0; j < 4; j++) k.ball(Math.cos(j * HP) * q, 0, Math.sin(j * HP) * q, 0.06, 0.06, 0.06, 8, 6);
  }));
  // one lamp on the crown for each fossil revived
  const keys = Object.keys(KINDS);
  const lamps = keys.map((k, i) => {
    const a = (i - 1) * 0.5, x = X + Math.sin(a) * 1.52, z = Z + Math.cos(a) * 1.52;
    K.push(x, y1 + 0.19, z, a); K.mat(C.brass, 'plain', F.metal); K.torus(0, 0, 0, 0.13, 0.03, 14, 5); K.mat(C.ink, 'plain', F.gloss); K.ball(0, 0, 0, 0.11, 0.11, 0.05, 10, 6); K.pop();
    const m = R.mover(x, y1 + 0.19, z, (q) => { q.mat(KINDS[k].col, 'plain', F.glow); q.ball(0, 0, 0.02, 0.115, 0.115, 0.07, 10, 6); });
    m.rotation.y = a; return m;
  });

  const pillar = put(beam(1.3, 2.2, 7, 0x80ffe8), 0.4, 6);
  const waves = [0, 1, 2].map(() => put(wave(0x80ffe8), 1, 6));
  const floorW = put(wave(0xffe0a0), 0.06, 6);

  const lamp = R.lamp(X, 2.2, Z + 1.8, C.glow, 6.5, 0.6), lamp0 = lamp.clone();
  const env = R.light.env, sun0 = env.sunPower, bloom0 = env.bloom, sky0 = U2.uSky.value.clone(), key0 = U2.uKey.value.clone(), beam0 = U2.uBeamCol.value.clone();
  const idle = new THREE.Color(C.glow), tint = new THREE.Color(), v = new THREE.Vector3();
  const POP = 1.6, END = 3.6, HOLD = 6;
  let T = -1, kind = 'helix', popped = false, ph = 0;

  const reset = () => { T = -1; loadCreatures(keys.filter((k) => held(k)).map((k) => KINDS[k].mon)); };
  const revive = (id) => { kind = kindOf(id); T = 0; popped = false; tint.set(KINDS[kind].col); loadCreatures([KINDS[kind].mon]); };

  R.anim((dt, t, cam) => {
    if (T >= 0) { T += dt; if (T > HOLD) T = -1; }
    const on = T >= 0;
    const charge = on ? smooth(0, POP, T) : 0;
    const ev = on ? smooth(0, 0.4, T) * (1 - smooth(2.0, END, T)) : 0;
    const pop = on && T >= POP ? Math.exp(-(T - POP) * 3) : 0;
    if (on && T >= POP && !popped) {
      popped = true; POST.aberration = 0.4; POST.radialBlur = 0.3;
      if (cam) { v.set(X, mid, Z).project(cam); POST.shockwave(0.8, clamp(v.x * 0.5 + 0.5, 0, 1), clamp(v.y * 0.5 + 0.5, 0, 1)); }
    }
    if (on && T < POP) POST.aberration = Math.max(POST.aberration, charge * 0.2);
    u.uClear.value = on ? smooth(POP, POP + 0.6, T) * (1 - smooth(HOLD - 1.4, HOLD - 0.6, T)) : 0;
    U2.uEvent.value = ev * 0.8 * (1 - u.uClear.value * 0.6);
    ph += dt * (1 + ev * 6);
    const pw = on && T < POP ? charge : pop * 0.6;
    u.uPow.value = pw; u.uPh.value = ph;
    u.uCol.value.copy(idle); if (on) u.uCol.value.lerp(tint, 1 - smooth(POP, POP + 1, T));
    const sh = on && T < POP ? charge * 0.02 : 0;
    grp.position.set(X + Math.sin(t * 70) * sh, 0, Z + Math.cos(t * 63) * sh);
    inner.visible = pw > 0.02; inner.scale.set(1 + pw * 0.5, 1, 1 + pw * 0.5);

    const y = mid + 0.05 + Math.sin(t * 1.4) * 0.1 + ev * 0.15;
    const shown = on && T < POP ? kind : 'helix';
    for (const k of keys) {
      const m = fossils[k];
      let s = k === shown ? 1 : 0;
      if (on && k === shown) s = T < POP ? (0.6 + 0.4 * smooth(0, 0.25, T)) * (1 + charge * 0.25) * (1 - smooth(POP - 0.15, POP, T)) : ease.back(clamp((T - HOLD + 0.8) / 0.8, 0, 1));
      m.visible = s > 0.01;
      if (m.visible) { m.scale.setScalar(s); m.position.set(X + Math.sin(t * 60) * sh * 3, y, Z); m.rotation.y = ph * 0.7; }
      const a = on && k === kind && T > POP ? 1 - smooth(HOLD - 1.4, HOLD - 0.8, T) : 0;
      const M = a > 0.01 ? monFor(k) : mons[k];
      if (M) {
        M.hold.visible = a > 0.01;
        if (M.hold.visible) { M.hold.position.y = y; M.hold.rotation.y = Math.sin((T - POP) * 1.3) * 0.5; M.hold.scale.setScalar(Math.max(0.01, ease.back(clamp((T - POP) / 0.5, 0, 1)) * a)); M.c.update(dt); }
      }
    }
    const cs = on ? (T < POP ? smooth(POP - 0.6, POP, T) * 1.1 : pop * 1.8) : 0;
    core.visible = cs > 0.02; core.position.y = y; core.scale.setScalar(Math.max(0.01, cs));
    orb.scale.setScalar(1 + ev * 0.6 + Math.sin(t * 2.5) * 0.06);
    rings.forEach((m, i) => { m.position.y = y; m.rotation.set(0.5 + i * 1.4 + Math.sin(t * 0.7 + i) * 0.2 + ph * 0.3 * i, ph * (i ? -1.1 : 0.8), 0.3 * i); m.scale.setScalar(1 + pop * 0.15); m.visible = !(on && T > POP + 0.1 && T < HOLD - 1); });
    lamps.forEach((m, i) => { m.visible = has(KINDS[keys[i]].flag) && !(on && keys[i] === kind && T < POP); });

    setA(pillar, (T < POP ? ev * 0.3 : 0) + pop * 0.7);
    waves.forEach((w, i) => { const p = on ? (T * 1.3 + i / 3) % 1 : 0; w.position.y = y0 + p * H; w.scale.setScalar(1.1 + p * 1.3); setA(w, (T < POP ? ev : pop) * (1 - p) * 1.2); });
    const fp = on ? clamp((T - POP) / 1.4, 0, 1) : 0;
    floorW.scale.setScalar(1.5 + ease.out(fp) * 8); setA(floorW, fp > 0 && fp < 1 ? (1 - fp) * 0.8 : 0);

    lamp.copy(lamp0).multiplyScalar(1 + 0.08 * Math.sin(t * 2) + pw * 2.5);
    env.sunPower = sun0 * (1 - ev * 0.2); env.bloom = bloom0 + ev * 0.4;
    U2.uSky.value.copy(sky0).multiplyScalar(1 - ev * 0.4); U2.uKey.value.copy(key0).multiplyScalar(1 - ev * 0.5); U2.uBeamCol.value.copy(beam0).multiplyScalar(1 - ev * 0.6);
  });
  return { revive, reset };
}
