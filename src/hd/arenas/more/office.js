import * as THREE from 'three';
import { createIndoorLight } from '../../light.js';
import { F, PI, TAU, Q, YAW, count, seg, gl, W, W3, Wd, at, Stage, Atlas, makeField, spireMat, floorMesh, mover, excite, glassMat, curve } from './spire/kit.js';
import { halos, shafts, motes } from './spire/fx.js';
import { sunsetDome, skyline, SUN } from './spire/city.js';
import { O, white, metal, dark, led, rackRow, masterBall, silphMark, screen, desk, consoleDesk, warpPad, vitrine, trough, tree, lounge, column, elevators, logoSign, floorSign, poster, wallMap } from './spire/officekit.js';

// Silph Co.: a glass-walled executive floor high above Saffron City at sunset.
export const meta = { dust: 0xc8d0e0 };

const RAD = 31, H = 15, SIDES = 20, STEP = TAU / SIDES;

export function build(A) {
  const Sc = A.scene, B = new Stage(2027), { K, S, R } = B, rnd = (a, b) => B.rnd(a, b);
  A.light = createIndoorLight(Sc, {
    sunDir: Wd(0.5, 0.75, 0.5), sunColor: 0xffe2c8, sunPower: 2.1,
    ambSky: [0.5, 0.52, 0.72], ambGround: [0.4, 0.36, 0.44],
    zenith: 0x2a3a98, horizon: 0xffa070, fog: 0x8a78c8, fogDensity: 0, background: 0x5a5ab8,
    charFill: [0.16, 0.15, 0.18], far: 60, wind: 0.2, bloom: 1.15, vignette: 0.1, grade: 0.9,
  });
  B.atlas = new Atlas(2048, 1024);
  const logo = B.atlas.add(1024, 256, logoSign);
  const map = B.atlas.add(768, 384, wallMap);
  const posters = [0, 1, 2].map((i) => B.atlas.add(256, 384, poster(i)));
  const f11 = B.atlas.add(512, 128, floorSign('11F', 'EXECUTIVE RESEARCH'));
  const srv = B.atlas.add(512, 128, floorSign('SERVER HALL', 'AUTHORIZED STAFF ONLY'));
  const put = (x, z, ry, fn, s = 1) => { B.push(x, 0, z, ry, 0, 0, s); fn(); B.pop(); };
  const onRing = (a, r, fn, turn = 0) => { const [x, , z] = at(a, r); put(x, z, -a + turn, fn); };

  // ---------------------------------------------------------------- curtain wall
  const fw = 2 * RAD * Math.tan(STEP / 2);
  const solid = (i) => i >= 9 && i <= 11; // core wall behind the player
  for (let i = 0; i < SIDES; i++) {
    const a = i * STEP;
    B.ring(a, RAD, () => {
      if (solid(i)) { K.m(0x3a4466, F.marble); K.box(0, H / 2, -0.5, fw + 0.3, H, 1, { b: 0, skip: 'y' }); }
      else {
        B.glass([[-fw / 2, 0, 0], [fw / 2, 0, 0], [fw / 2, H, 0], [-fw / 2, H, 0]], 0xb8c8ff);
        metal(S, O.slate);
        for (let k = 1; k < 3; k++) S.box(-fw / 2 + (k * fw) / 3, H / 2, 0, 0.14, H, 0.3, { b: 0 });
        for (const y of [9.5]) S.box(0, y, 0, fw, 0.14, 0.25, { b: 0 });
        dark(S, O.navy); S.box(0, 0.2, 0.1, fw + 0.1, 0.4, 0.6, { b: 0.03, skip: 'y' });
        led(S, O.cyan, 1.2); S.box(0, 0.42, 0.3, fw, 0.04, 0.06, { b: 0 });
        // low sun through the panes behind the rig
        if (i <= 3 || i === 19) {
          const dir = [-0.3 + (i === 19 ? -1 : i) * 0.3, -0.42, 1];
          B.beam(0, 0.4, 0, fw, 11, dir, { arch: 0, bars: 3, rows: 2.2, k: 0.8, len: 45 });
          if (i !== 19 && i !== 0) for (const ox of [-3, 0.5, 3.2]) { const t = 9 / 0.42; B.shaft([ox, 9, 0], [ox + dir[0] * t, 0, t], 1.2, 2, 0xffa060, 0.09); }
        }
      }
      // major mullion
      white(S, O.pearl); S.box(fw / 2, H / 2, 0.3, 0.7, H, 1.2, { b: 0.08, skip: 'yY' });
      // spandrel
      white(S); S.box(0, H - 0.6, 0.6, fw + 0.3, 1.6, 1.6, { b: 0.05 });
      led(S, O.warm, 1.5); S.box(0, H - 1.45, 1.2, fw, 0.08, 0.2, { b: 0 });
    });
  }

  // ---------------------------------------------------------------- ceiling
  {
    const n = seg(64, 40);
    white(S, O.pearl); S.lathe(0, 0, 0, [[23, H + 1.6, 0.8], [23, H + 0.8], [24, H], [RAD + 1, H]], n);
    dark(S, O.navy); S.lathe(0, 0, 0, [[0, H + 1.6], [23, H + 1.6]], n);
    led(S, O.warm, 1.8); S.lathe(0, 0, 0, [[22.9, H + 0.95], [23.2, H + 0.7]], n);
    for (const r of [17, 11]) {
      white(S); S.lathe(0, H - 0.6 + (17 - r) * 0.05, 0, [[r + 0.6, 0.5], [r + 0.6, 0], [r - 0.6, 0], [r - 0.6, 0.5], [r + 0.6, 0.5]], n);
      led(S, r > 12 ? O.warm : O.cyan, 1.8, r > 12 ? F.glow : F.run); S.lathe(0, H - 0.62 + (17 - r) * 0.05, 0, [[r - 0.3, 0], [r + 0.3, 0]], n);
      metal(S, O.slate); for (let i = 0; i < 8; i++) { const [x, , z] = at((i / 8) * TAU, r); S.rod([x, H - 0.2, z], [x, H + 1.6, z], 0.04, 0.04, 4, { top: false }); }
    }
    for (let i = 0; i < SIDES; i++) {
      const a = (i + 0.5) * STEP;
      S.m(O.wood, F.matte, 'wood');
      S.beam(at(a, 24.5, H - 0.25), at(a, RAD - 1, H - 0.25), 0.5, 0.5, { b: 0 });
      led(S, O.warm, 1.6); S.beam(at(i * STEP, 25.5, H - 0.03), at(i * STEP, RAD - 2, H - 0.03), 0.25, 0.06, { b: 0 });
      led(S, O.cyan, 1.0, F.run); S.beam(at(a, 6, H + 1.55), at(a, 22, H + 1.55), 0.12, 0.06, { b: 0 });
    }
    led(S, 0xfff0e0, 1.3); S.lathe(0, H + 1.5, 0, [[0, 0], [5, 0]], 32);
  }

  // ---------------------------------------------------------------- the prototype rig
  const HZ = -25.5, CY = 5.6;
  B.push(0, 0, HZ);
  {
    const n = seg(48, 28);
    dark(K, O.navy); K.lathe(0, 0, 0, [[5.6, 0, 0.7], [5.6, 0.3], [5.4, 0.4], [0, 0.4]], n);
    white(K); K.lathe(0, 0.4, 0, [[4.7, 0, 0.8], [4.7, 0.3], [4.5, 0.4], [0, 0.4]], n);
    led(K, O.cyan, 1.8, F.run); K.lathe(0, 0.4, 0, [[4.73, 0.1], [4.73, 0.22]], n);
    led(K, O.violet, 1.6, F.run); K.lathe(0, 0.81, 0, [[4.0, 0], [3.75, 0]], n);
    white(K); K.lathe(0, 0.8, 0, [[2.4, 0, 0.8], [2.2, 0.35], [1.3, 0.8], [1.15, 1.1], [1.7, 1.55], [1.6, 1.7], [0, 1.6, 0.6]], n);
    metal(K, O.gold); K.lathe(0, 0.8, 0, [[1.2, 0.98], [1.27, 1.02], [1.27, 1.14], [1.2, 1.18]], n);
    led(K, 0xc8a0ff, 2.2, F.pulse); K.lathe(0, 2.45, 0, [[1.35, 0], [0, 0.05]], 24);
    // two great arms sweeping up around the prototype
    for (const s of [-1, 1]) {
      const path = curve([[s * 3.6, 0.2, -0.5], [s * 5.6, 2.5, -0.8], [s * 6.0, 6.0, -1.0], [s * 4.6, 9.4, -1.0], [s * 2.2, 11.2, -0.8]], 20);
      white(K); K.loft(path, (t) => [0.75 - t * 0.55, 0.9 - t * 0.65], 10, { up: [0, 0, 1], cap: true });
      K.m(O.red, F.gloss); K.loft(path.slice(2, 9).map(([x, y, z]) => [x + s * 0.12, y, z]), (t) => [0.72 - t * 0.15, 0.92 - t * 0.2], 10, { up: [0, 0, 1], cap: true });
      led(K, O.cyan, 2, F.run); K.tube(path.slice(2, 19).map(([x, y, z], j) => [x, y, z + 0.88 - ((j + 2) / 20) * 0.62]), 0.09, 4);
      const tip = path[20];
      metal(K, O.gold); K.ball(tip[0], tip[1], tip[2], 0.4, 0.4, 0.4, 12, 8);
      led(K, 0xc8a0ff, 2.4, F.pulse); K.ball(tip[0] - s * 0.3, tip[1] - 0.2, tip[2], 0.3, 0.3, 0.3, 10, 8);
      B.shaft([tip[0], tip[1], tip[2]], [0, CY, 0], 0.3, 1.4, 0xb080ff, 0.3);
    }
    B.shaft([0, 2.5, 0], [0, CY, 0], 1.2, 1.8, 0xb080ff, 0.4);
    B.halo(0, CY, -1, 7, O.violet, 0.3, { mode: 3, push: 0 });
    B.light(0, 2, 2, 13, O.violet, 1.0);
    for (let i = 0; i < count(40); i++) { const a = R() * TAU, d = rnd(1.5, 4); B.mote(Math.cos(a) * d, 1, Math.sin(a) * d, 0.06, i % 2 ? O.violet : O.cyan, 2, { rise: 9, sp: 0.15, drift: 0.4, stretch: 2.5 }); }
  }
  B.pop();

  // server bank on the left, brand wall and an open view on the right
  onRing(-0.5, 26.5, () => {
    rackRow(B, 6, { back: true });
    metal(K, O.slate); for (const x of [-5.2, 5.2]) K.box(x, 3.6, 1.3, 0.25, 7.2, 0.25, { b: 0.03 });
    dark(K, O.ink); K.box(0, 7.0, 1.3, 10.8, 1.5, 0.4, { b: 0.05 });
    B.decal(srv, 0, 7.0, 1.52, 5.2, 1.3, 1, 1.1);
    led(K, O.cyan, 1.6, F.run); for (const x of [-4, 4]) K.box(x, 7.0, 1.52, 2, 0.12, 0.04, { b: 0 });
  });
  onRing(-0.95, 25, () => warpPad(B, 1.5));
  onRing(0.45, 27.5, () => {
    // low monument sign that leaves the skyline open above it
    dark(K, O.navy); K.block(0, 0, 0, 10, 2.6, 1.0, 0.3);
    metal(K, O.gold); K.box(0, 2.65, 0, 10.1, 0.14, 1.1, { b: 0.03 });
    dark(K, O.navy); K.disc(-3.6, 2.6, -0.55, 2.0, 1.15, 40, { back: true });
    metal(K, O.gold); K.torus(-3.6, 2.6, 0.6, 2.0, 0.1, 40, 6);
    K.push(-3.6, 2.6, 0.62); silphMark(K, 1.6, 0.2); K.pop();
    B.decal(logo, 1.6, 1.35, 0.53, 6.4, 1.6, 1, 1.25);
    led(K, O.warm, 1.6); K.box(1.5, 0.15, 0.53, 6.6, 0.08, 0.06, { b: 0 });
    B.light(0, 1.5, 3, 8, O.warm, 0.4);
  });
  onRing(0.78, 25.5, () => consoleDesk(B, 5, 2));
  onRing(1.02, 28, () => rackRow(B, 3));

  // ---------------------------------------------------------------- left flank: server hall and control wall
  onRing(-1.3, 27.5, () => rackRow(B, 5));
  onRing(-1.3, 23.6, () => consoleDesk(B, 6, 1));
  onRing(-1.82, 28.5, () => {
    // video wall
    dark(K, O.navy); K.box(0, 5, -0.6, 13, 10, 1.2, { b: 0.1, skip: 'y' });
    B.decal(map, 0, 5.6, 0.03, 9.6, 4.8, 1, 1.2);
    for (const s of [-1, 1]) for (let j = 0; j < 3; j++) screen(K, s * 5.65, 4.0 + j * 1.6, 0.12, 1.3, 1.4, j % 2 ? O.teal : O.cyan, 0.11 * (j + 3 * s) + 0.5);
    led(K, O.cyan, 1.6, F.run); K.box(0, 8.5, 0.05, 12, 0.1, 0.1, { b: 0 }); K.box(0, 2.7, 0.05, 12, 0.1, 0.1, { b: 0 });
    K.m(O.red, F.gloss); K.box(0, 9.4, 0.05, 13, 0.5, 0.15, { b: 0 });
    B.light(0, 2, 4, 12, O.cyan, 0.8);
    B.push(0, 0, 4); consoleDesk(B, 7, 4); B.pop();
  });
  onRing(-2.35, 27.5, () => rackRow(B, 5));
  onRing(-2.35, 23.5, () => { for (const x of [-2, 2]) { B.push(x, 0, 0); vitrine(B, x > 0 ? 1 : 2); B.pop(); } });

  // ---------------------------------------------------------------- right flank: open office and lounge
  onRing(1.3, 26.5, () => { for (let i = 0; i < 2; i++) { K.push((i - 0.5) * 4.2, 0, 0, 0, 0, 0, 1.35); desk(K, i); K.pop(); } });
  onRing(1.3, 29.3, () => trough(K, 9));
  onRing(1.72, 27, () => { B.push(0, 0, 0, 0, 0, 0, 1.2); lounge(K, 0x34406a); B.pop(); });
  onRing(2.12, 26.5, () => { for (let i = 0; i < 2; i++) { K.push((i - 0.5) * 4.2, 0, 0, 0, 0, 0, 1.35); desk(K, i + 3); K.pop(); } });
  onRing(2.45, 26, () => { for (let i = 0; i < 3; i++) { B.push((i - 1) * 3, 0, 0); vitrine(B, i + 2); B.pop(); } });
  for (const a of [1.52, 1.93, -2.1, -2.62, -0.8]) onRing(a, a === -0.8 ? 28.5 : 26.5, () => tree(K, rnd(1.0, 1.2)));
  for (const a of [-1.52, 1.52, -2.62, -1.06]) { const [x, , z] = at(a, 29.5); column(K, x, z, H); }

  // ---------------------------------------------------------------- core wall with elevators and reception
  onRing(PI, 28.5, () => {
    elevators(B, 3, H, logo);
    K.push(0, 11.8, 0.05); silphMark(K, 1.8); K.pop();
    for (const s of [-1, 1]) {
      dark(K, O.ink); K.box(s * 9.3, 4.5, -0.35, 3.0, 4.4, 0.2, { b: 0.03 });
      B.decal(posters[s > 0 ? 1 : 0], s * 9.3, 4.5, -0.23, 2.7, 4.05, 1, 1.0);
    }
  });
  onRing(PI - 0.42, 25, () => {
    // reception counter
    white(K); K.block(0, 0, 0, 7, 1.5, 1.6, 0.6);
    K.m(O.wood, F.slats); K.box(0, 0.75, 0.8, 5.6, 1.0, 0.06, { b: 0 });
    K.m(0xf4f0ea, F.marble); K.block(0, 1.5, 0, 7.3, 0.15, 1.9, 0.7);
    led(K, O.warm, 1.6); K.box(0, 0.12, 0.82, 5.8, 0.08, 0.05, { b: 0 });
    B.decal(f11, 0, 0.78, 0.85, 3.6, 0.9, 1, 1.1);
    for (const x of [-2, 2]) { K.push(x, 1.65, -0.2, PI); screen(K, 0, 0.5, 0, 1.1, 0.65, O.cyan, 0.3 + x * 0.1); K.pop(); }
  });

  // ---------------------------------------------------------------- outside
  const city = skyline(B);

  const U0 = makeField({
    lights: B.lights, beams: B.beams, half: 40, reach: 6,
    key: [1, 14, 26, 0.75], up: [12, 17, 0.8], fog: [40, 0.004, 0.2, 0], fogCol: 0x6a64a8,
    beamCol: [0.75, 0.42, 0.22], rimCol: [0.5, 0.28, 0.2], rimDir: Wd(0.3, 0.2, -1).toArray(), env: [0xffc0a0, 0x303060],
  });
  const mat = spireMat(U0, { shade: 0xe4e0ff, rim: 0.12 });
  B.mount(Sc, U0, mat, { glass: glassMat({ base: 0.03, edge: 0.3, glint: 0.025, scale: 0.07 }) });

  const floor = floorMesh(new THREE.CircleGeometry(RAD + 1, 80).rotateX(-Math.PI / 2), U0, {
    key: 'office', reflect: true,
    uniforms: { uPulse: { value: new THREE.Vector4(0, 0, 9, 0) } },
    head: 'uniform vec4 uPulse;',
    body: /* glsl */`
      // large polished slabs on the diagonal
      vec2 g = mat2(.7071,.7071,-.7071,.7071)*q/3.;
      vec2 id = floor(g), f = fract(g); float h = hdHash(id+11.);
      float ed = min(min(f.x,1.-f.x),min(f.y,1.-f.y))*3.;
      float grout = (1.-spAA(.015, ed, aa))*(1.-smoothstep(.03,.15,aa));
      float n = texture2D(uNoise, p*.06+h).r;
      float vein = 1.-smoothstep(0.,.04,abs(sin((p.x*.5+p.y*.8)*1.3+n*9.+h*6.)));
      vec3 pale = ${gl(0xb8bccb)}, pale2 = ${gl(0xa4a9bc)}, navy = ${gl(0x2a3354)}, gold = ${gl(0xd8a858)}, red = ${gl(0xc8403a)};
      vec3 c = mix(pale, pale2, h)*(.95+.1*n)*(1.-vein*.08);
      float gloss = 1.;
      float turn = a/6.2832+.5;
      // dark inlaid court
      float court = 1.-spAA(10.5, r, aa);
      vec3 cc = mix(${gl(0x5a6688)}, ${gl(0x4c5878)}, h)*(.95+.1*n)*(1.+vein*.12);
      float rays = abs(fract(turn*24.)-.5);
      cc *= 1.-.12*step(.25,rays)*step(4.,r);
      c = mix(c, cc, court);
      // outer band
      float outer = spAA(19., r, aa);
      c = mix(c, mix(navy*1.5, navy*1.8, h)*(1.+vein*.2), outer);
      float gm = max(spBand(r-10.5,.12,aa), spBand(r-19.,.1,aa));
      gm = max(gm, spBand(r-11.1,.04,aa));
      // spokes
      float sp = abs(fract(turn*8.+.5)-.5)*6.2832/8.*r;
      float spoke = spBand(sp,.25,aa)*step(11.1,r)*step(r,19.);
      c = mix(c, navy*1.6, spoke);
      float run = .5+.5*sin(r*.6-uTime*2.5);
      vec3 glow = ${gl(O.cyan)}*spBand(sp,.05,aa)*step(11.1,r)*step(r,19.)*(.4+1.2*run*run);
      // court markings
      vec2 w2 = abs(p);
      float lines = max(spBand(p.y,.07,aa)*step(3.6,r), spBand(r-9.6,.06,aa))*court;
      c = mix(c, ${gl(0xdfe6f4)}, lines*.75);
      // medallion with the company mark
      float M = 3.3, med = 1.-spAA(M, r, aa);
      vec3 mc = navy*1.3*(1.+vein*.2);
      float ma = fract(turn*3. + r*.12);
      float blade = spAA(1.6,r,aa)*(1.-spAA(2.6,r,aa))*(1.-spAA(.7-(r-1.6)*.25, ma, aa*.2))*spAA(.02,ma,aa*.2);
      float bi = floor(turn*3.+r*.12);
      mc = mix(mc, mod(bi,3.) < .5 ? red*.8 : ${gl(0x9aa6c4)}, blade);
      mc = mix(mc, ${gl(0x3a90c0)}, 1.-spAA(.8,r,aa));
      c = mix(c, mc, med);
      gm = max(gm, spBand(r-M,.1,aa));
      c = mix(c, gold, gm);
      c *= 1.-grout*.35*(1.-med);
      gloss *= 1.-grout;
      glow += ${gl(O.cyan)}*(spBand(r-M-.35,.05,aa)*(.5+.5*sin(a*3.-uTime*1.5)) + (1.-spAA(.8,r,aa))*.2);
      glow += ${gl(O.cyan)}*spBand(r-19.6,.06,aa)*(.5+.8*(.5+.5*sin(a*10.+uTime*2.)));
      float pd = length(p-uPulse.xy), pr = uPulse.z*14.;
      glow += ${gl(O.cyan)}*exp(-(pd-pr)*(pd-pr)/1.5)*uPulse.w*(1.-smoothstep(.3,1.6,uPulse.z))*1.5;
      float spot = 1.-smoothstep(8.,20.,r);
      col = c*(amb*.95 + sun*sh*mix(.6,.85,spot) + loc + beam + wExtra*.8);
      // polished reflection
      vec2 off = (vec2(h, fract(h*7.3))-.5)*.002 + (n-.5)*.003;
      vec3 rc;
      if (uReflOn > .5) rc = spRefl(off, 1.6)*.5 + spRefl(off+vec2(0.,.012), 2.6)*.5;
      else {
        vec3 rd = reflect(-V, up);
        float s = max(dot(normalize(rd.xz+1e-5), normalize(vec2(${SUN.x.toFixed(3)},${SUN.z.toFixed(3)})))*.5+.5,0.);
        rc = mix(${gl(0x6a64b0)}, ${gl(0xffa070)}, s*s*s);
        rc = mix(rc, ${gl(0x404868)}, smoothstep(.25,.5,rd.y));
        rc += ${gl(O.warm)}*spBand(fract(atan(rd.z,rd.x)*3.18)-.5,.04,.03)*.5*smoothstep(.2,.4,rd.y);
      }
      float k = mix(.16, .62, fres)*gloss*mix(.75,1.25,max(court,outer));
      col = mix(col, rc, clamp(k,0.,.7)*(.93+.14*h));
      col += glow*(1.+uExcite*1.5);
    `,
  });
  Sc.add(floor.mesh);
  floor.refl?.attach(floor.mesh);

  Sc.add(sunsetDome(), city);

  // floating prototype and its gyroscope rings
  const hub = new THREE.Group(); hub.position.copy(W3(0, CY, HZ)); hub.rotation.y = YAW; Sc.add(hub);
  const orb = mover((k) => masterBall(k, 2.2), mat); hub.add(orb);
  const rings = [[3.1, O.gold, 0.22], [3.7, O.white, -0.16]].map(([r, c, tilt], i) => {
    const m = mover((k) => {
      if (i) white(k); else metal(k, c);
      k.ring(0, 0, 0, r, 0.1, seg(64, 32), 6);
      for (let j = 0; j < 4; j++) { const a = (j / 4) * TAU; led(k, i ? O.cyan : O.violet, 2.4); k.ball(Math.cos(a) * r, 0, Math.sin(a) * r, 0.24, 0.24, 0.24, 10, 8); }
    }, mat);
    const piv = new THREE.Group(), lean = new THREE.Group(); lean.rotation.x = tilt; lean.position.y = i ? -1.5 : -0.9; lean.add(m); piv.add(lean); hub.add(piv);
    return { piv, m };
  });

  for (let i = 0; i < count(90); i++) { const [x, , z] = at(rnd(0, TAU), rnd(10, 28)); B.mote(x, rnd(0.5, 8), z, 0.04, i % 3 ? 0xffc890 : O.cyan, 1.2, { rise: 3, sp: 0.05, drift: 1 }); }
  Sc.add(halos(B.halos, U0), shafts(B.shafts, U0), motes(B.motes, U0));

  A.enclosed = true;
  A.vfxLook = { body: 0.4, veil: 0.2 };
  A.dust = meta.dust;
  A.camLimit = 19.5;
  A.floorAt = () => 0;
  A.focus = W3(0, CY, HZ);
  const pu = floor.u.uPulse.value;
  A.water = { ripple: (x, z, s = 1) => { if (pu.z > 0.3) pu.set(x, z, 0, Math.min(1, s)); }, setReflections: (on) => { if (floor.refl) floor.refl.enabled = !!on; } };
  A.waterCarry = false;
  A.intro = { pos: [W(-8, 4.5, -11), W(3, 6, -7), W(12, 4.5, 3), [8.5, 2.8, 11]], look: [W(0, 5.5, HZ), W(0, 5, HZ), [-3, 2, -8], [-0.5, 1.3, -1.5]] };
  let spin = 0;
  excite(A, U0, (dt, t, cam, ex) => {
    spin += dt * (1 + ex * 3);
    orb.position.y = Math.sin(t * 1.2) * 0.2;
    orb.rotation.y = Math.sin(t * 0.4) * 0.6;
    rings.forEach(({ piv, m }, i) => { const d = i ? -1 : 1; piv.rotation.y = d * spin * 0.35 + i * 2; m.rotation.y = d * spin * 0.8; });
    pu.z = Math.min(9, pu.z + dt);
  });
  return true;
}
