import * as THREE from 'three';
import { rng, lerp, clamp, smooth, fbm, noise } from '../../../core.js';
import { createSky } from '../../sky.js';
import { makeField } from '../../field.js';
import { createGrass } from '../../grass.js';
import { createNature } from '../../nature.js';
import { shader } from '../../shared.js';
import { Kit, hallKit, surf, addMesh, lightField, excitement, discs, count, seg, jag, curve, circlePts, glc, W, WV, toLocal, TAU, YAW } from './ruins/kit.js';
import { Ambience, drift } from './ruins/fx.js';
import { M, C, mansionMat, mansionFloor, glassMat } from './ruins/mansion-mat.js';
import * as P from './ruins/mansion-props.js';
import { Overgrowth } from './ruins/overgrowth.js';
import { remnant } from './ruins/remnant.js';

// The ruined mansion on Cinnabar: a collapsed great hall that has laid bare the laboratory behind it.
// See ../index.js for the contract.
export const meta = { dust: 0xa89880 };

const HX = 31, ZB = -44, ZF = 33, GAL = 8, GX = 25.5, ROOF = 21;
const HERO = -34;

/** Painted island beyond the broken walls: jungle, sea haze and the smoking volcano. */
function outside(dir) {
  const g = new THREE.CylinderGeometry(160, 160, 120, 64, 1, true).translate(0, 40, 0);
  const m = new THREE.Mesh(g, shader({
    side: THREE.BackSide, transparent: true, depthWrite: false, uniforms: { uDir: { value: new THREE.Vector2(dir[0], dir[2]).normalize() } },
    vertexShader: 'varying vec3 vW; void main(){ vW = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform vec2 uDir; varying vec3 vW;
      void main(){
        vec2 f = normalize(vW.xz); float az = atan(f.x*uDir.y-f.y*uDir.x, dot(f,uDir)); float y = vW.y;
        float s = pow(max(dot(normalize(vW-cameraPosition),uSunDir),0.),4.);
        vec3 air = uFogCol*1.1 + uSunCol*s*.3;
        vec3 c = air; float a = 0.;
        // volcano
        float vx = (az-.28)*160.;
        float cone = 62. - pow(abs(vx),1.05)*.75 + texture2D(uNoise, vec2(vx*.02,.3)).r*6.;
        cone = min(cone, 50.);
        float vm = 1.-smoothstep(cone-.4,cone+.4,y);
        vec3 vc = mix(${glc(0x6a5068)}, ${glc(0xa07878)}, step(0., vx + sin(y*.2)*3. + (texture2D(uNoise,vec2(vx*.05,y*.01)).r-.5)*20.));
        vc = mix(vc, air, .45 + .4*smoothstep(30.,0.,y));
        vc += vec3(1.,.35,.1)*exp(-length(vec2(vx,y-50.))*.12)*.8;
        c = mix(c, vc, vm); a = max(a, vm);
        // smoke plume
        float sy = y-50.; float sx = vx + sy*.6 + sin(sy*.1+uTime*.2)*2.;
        float sm = (1.-smoothstep(4.+sy*.3, 10.+sy*.5, abs(sx)))*step(0.,sy)*(1.-smoothstep(20.,45.,sy));
        sm *= smoothstep(.3,.6,texture2D(uNoise, vec2(sx*.02, sy*.02-uTime*.01)).r+.2);
        c = mix(c, mix(${glc(0x8a7880)}, air, .4), sm*(1.-vm)); a = max(a, sm*.8);
        // jungle ranks
        for (int i = 0; i < 3; i++) {
          float fi = float(i);
          float n = texture2D(uNoise, vec2(az*(1.5+fi), .1+fi*.3)).r, b = texture2D(uNoise, vec2(az*(5.+fi*2.), .5+fi*.2)).b;
          float top = 16.-fi*5. + n*14. + b*6.;
          float m = 1.-smoothstep(top-.3,top+.3,y);
          float lf = texture2D(uNoise, vec2(az*12., y*.06)+fi).b;
          vec3 tc = mix(${glc(0x2e5a40)}, ${glc(0x6a8a40)}, lf*.6*smoothstep(top-8.,top,y));
          tc = mix(tc, air, .55-fi*.18);
          c = mix(c, tc, m); a = max(a, m);
        }
        if (a < .01) discard;
        gl_FragColor = vec4(hdDim(c), a);
      }`,
  }));
  m.renderOrder = -5; m.name = 'outside'; m.frustumCulled = false;
  return m;
}

export function build(A) {
  const S = A.scene, R = rng(1996), rnd = (a, b) => a + R() * (b - a);
  const sunDir = WV(0.62, 0.82, 0.28).normalize();
  const sky = (A.light = createSky(S, { far: 70, env: {
    sunDir, sunColor: 0xffd49a, sunPower: 3.0, ambSky: [0.32, 0.33, 0.48], ambGround: [0.28, 0.23, 0.24],
    zenith: 0x3a6ab8, horizon: 0xf4c8a0, fog: 0x7a6c88, fogDensity: 0.0045, cloudShadow: 0, wind: 0.6,
    charFill: [0.26, 0.24, 0.24], bloom: 1.2, vignette: 0.18, shafts: 1.0,
  } }));

  const K = hallKit(21), D = hallKit(22), G = new Kit(23);
  const O = new Overgrowth(24), fx = new Ambience(25);
  const lights = [], taken = [], spills = [], mossy = [], plants = [];
  const light = (x, y, z, r, hex, k = 1) => { const c = new THREE.Color(hex), [a, , b] = W(x, y, z); lights.push({ x: a, y, z: b, r, c: [c.r * k, c.g * k, c.b * k] }); };
  const halo = (x, y, z, s, hex, k, fl = 0) => fx.halo(W(x, y, z), s, hex, k, fl);
  const take = (x, z, r) => taken.push([x, z, r]);
  const free = (x, z, r) => !taken.some(([a, b, q]) => Math.hypot(a - x, b - z) < q + r);
  const at = (kit, x, y, z, ry, fn, ...rest) => { kit.push(x, y, z, ry, ...rest); fn(kit); kit.pop(); };
  const inward = (x, z) => Math.atan2(-x, -z);

  const labTank = (x, z, r, h, state, col = C.fluid, y = 0) => {
    const ry = inward(x, z) + rnd(-0.3, 0.3);
    let t; at(K, x, y, z, ry, (k) => { t = P.tank(k, G, r, h, { state, col }); });
    take(x, z, r * 1.5);
    const k = state === 'full' ? 1 : state === 'cracked' ? 0.75 : 0.5;
    light(x, y + 2, z, r * 5 + 4, col, 0.8 * k);
    halo(x, y + t.base + (t.fluid - t.base) * 0.5, z, r * 2.6, col, 0.22 * k, state === 'burst' ? rnd(0.1, 3) : 0);
    if (state !== 'full') {
      const l = Math.hypot(x, z); spills.push([x - (x / l) * r * 1.8, z - (z / l) * r * 1.8, r * 2.4]);
      fx.motes(W(x, y + t.fluid, z), r * 0.8, 10, col, { rise: h, size: 0.06 });
    }
    return t;
  };

  // ---------------------------------------------------------------- shell of the hall
  const BAY = 8.5;
  const wallH = (z, side) => {
    // the roof caved in over the middle of the hall
    const fall = side < 0 ? Math.exp(-(((z + 14) / 11) ** 2)) : Math.exp(-(((z - 2) / 10) ** 2)) * 0.8;
    return ROOF - fall * 13 + (noise(z * 0.3, side * 5) - 0.5) * 3;
  };
  for (const side of [-1, 1]) {
    const ry = side < 0 ? Math.PI / 2 : -Math.PI / 2; // local +Z faces the hall
    for (let i = 0; i < 9; i++) {
      const z = ZB + BAY * (i + 0.5), h = wallH(z, side);
      // local x of the wall frame maps to world z
      const lz = (lx) => z + (side < 0 ? -lx : lx);
      K.push(side * HX, 0, z, ry);
      const broken = h < ROOF - 3;
      const lower = i % 3 === 1 ? 'window' : 'solid';
      if (lower === 'window') P.windowWall(K, G, BAY, GAL, { ow: 3.4, sill: 1.6, oh: 5.6, t: 1.2, col: C.wall, broken: 0.6 });
      else {
        P.plaster(K, C.wall, 0.6); K.box(0, GAL / 2, -0.6, BAY, GAL, 1.2, { b: 0, ao: 0.35 });
        P.wood(K, C.woodDark, 0.4); K.box(0, 1.3, 0.08, BAY, 2.6, 0.16, { b: 0.03 });
        P.wood(K, C.wood, 0.4); K.box(0, 2.65, 0.14, BAY, 0.18, 0.28, { b: 0.04 });
        for (let q = -1; q <= 1; q++) K.box(q * 2.6, 1.35, 0.18, 2, 1.7, 0.08, { b: 0.03 });
      }
      K.push(0, GAL, 0);
      P.windowWall(K, G, BAY, ROOF - GAL, { ow: 3.6, sill: 1.5, oh: 8, t: 1.2, col: C.plaster, broken: 0.55, top: broken ? (lx) => wallH(lz(lx), side) - GAL : null, wear: 0.55 });
      K.pop();
      // pilaster
      P.stone(K, C.stone, 0.5); K.box(-BAY / 2, Math.min(h, ROOF) / 2, 0.2, 1.1, Math.min(h, ROOF), 0.6, { b: 0.06, ao: 0.3 });
      if (!broken) { P.stone(K, C.stone); K.box(0, ROOF - 0.4, 0.3, BAY, 0.8, 1, { b: 0.1 }); K.box(0, ROOF - 1.1, 0.15, BAY, 0.3, 0.5, { b: 0.05 }); }
      if (h > GAL + 10 && i % 2 === 0) for (const q of [-1, 1]) P.curtain(K, q * 2.4, GAL + 10, 0.6, 1.6, rnd(6, 8.5), C.red, { tie: q });
      // furnishings along the ground floor
      if (lower === 'solid') {
        const kind = (i + (side > 0 ? 1 : 0)) % 4;
        if (kind === 0 || kind === 3) { at(K, -1.9, 0, 0.2, 0, (k) => P.bookshelf(k, 3.4, 6, { fill: 0.75 })); at(K, 1.9, 0, 0.2, 0, (k) => P.bookshelf(k, 3.4, 6, { fill: 0.5 })); }
        else if (kind === 2) { for (let q = -1; q <= 1; q++) at(K, q * 2.6, 0, 0.9, 0, (k) => P.mainframe(k, 2.4, 4.2)); P.pipe(K, [[-4, 5.5, 0.6], [0, 5.6, 0.6], [4, 5.5, 0.6]], 0.25); }
        else { P.portrait(K, 0, 5, 0.1, 2.6, 3.2, rnd(-0.12, 0.12)); at(K, 0, 0, 1.4, 0, (k) => P.bench(k, 4.5)); }
      }
      K.pop();
      // gallery
      const gz = z, collapsed = broken && h < 15;
      if (!collapsed) {
        P.stone(K, C.stoneDark, 0.5); K.box(side * (GX + HX) / 2, GAL - 0.35, gz, HX - GX, 0.7, BAY, { b: 0.05 });
        P.wood(K, C.wood, 0.4); K.box(side * (GX + HX) / 2, GAL + 0.03, gz, HX - GX - 0.4, 0.06, BAY, { b: 0 });
        P.stone(K, C.stone, 0.5); K.box(side * GX, GAL - 0.4, gz, 0.5, 1.0, BAY, { b: 0.06 });
        P.metal(K, C.brass, 0.5); K.box(side * (GX - 0.27), GAL - 0.4, gz, 0.06, 0.15, BAY, { b: 0 });
        P.balustrade(K, side * GX, gz - BAY / 2, side * GX, gz + BAY / 2, GAL, { gaps: 0.15 });
        // arcade under the gallery
        at(K, side * GX, 0, gz, ry, (k) => {
          P.stone(k, C.stone, 0.5);
          const pts = [[-BAY / 2, GAL - 3.2]]; for (let q = 0; q <= 10; q++) { const a = Math.PI - (q / 10) * Math.PI; pts.push([Math.cos(a) * (BAY / 2 - 0.4), GAL - 3.2 + Math.sin(a) * 2.3]); }
          pts.push([BAY / 2, GAL - 3.2], [BAY / 2, GAL - 0.6], [-BAY / 2, GAL - 0.6]);
          k.extrude(pts, -0.3, 0.3, { b: 0.04 });
        });
        P.column(K, side * GX, 0, gz - BAY / 2, 0.6, GAL - 0.7);
        take(side * GX, gz - BAY / 2, 1.2);
        if (R() < 0.6) O.climb(side * GX, 0, gz - BAY / 2, 0.7, GAL - 1);
        for (let q = 0; q < 3; q++) if (R() < 0.6) O.hang(side * (GX - 0.35), GAL + (R() < 0.5 ? 1.3 : 0), gz + rnd(-3.5, 3.5), rnd(1.8, 3), rnd(2, 4.5), -side, 0, R() < 0.2 ? 5 : 1);
        if (R() < 0.5) O.bush(side * (GX + 0.3), GAL + 1.3, gz + rnd(-3, 3), rnd(0.8, 1.3), { pal: R() < 0.3 ? 4 : 1 });
      } else {
        // the gallery has come down in a ramp of slabs
        P.column(K, side * GX, 0, gz - BAY / 2, 0.6, rnd(2.5, 5), { broken: true });
        take(side * GX, gz - BAY / 2, 1.2);
        P.stone(K, C.stoneDark, 0.8); K.rbox(side * (GX + 2.5), 2.2, gz, 6, 0.6, 6.5, rnd(-0.15, 0.15), rnd(-0.2, 0.2), side * 0.6, { b: 0.08 });
        P.rubble(K, side * (GX + 1.5), 0, gz + rnd(-2, 2), 3.6, 2.2, 14);
        for (let q = 0; q < 3; q++) P.timber(K, [side * (HX - 0.5), rnd(5, 9), gz + rnd(-3, 3)], [side * (GX - 1), 0.3, gz + rnd(-4, 4)], 0.55);
        take(side * (GX + 1.5), gz, 4);
        mossy.push([side * (GX - 2), gz, 9, 1]);
        O.bush(side * (GX + 1), 1.8, gz, 2, { pal: 1 }); O.bush(side * (GX - 1.5), 0.6, gz + 2.5, 1.3, { pal: 3 });
        O.ivy(side * (HX - 0.1), 5, gz, 8, 7, -side, 0, { density: 1.2, size: 1.5 });
        O.monstera(side * (GX - 2.2), 0, gz - 2, 1.6);
      }
      if (R() < 0.5 && h > 12) O.ivy(side * (HX - 0.1), rnd(10, 15), gz + rnd(-2, 2), 6, 6, -side, 0, { size: 1.4 });
    }
  }

  // ---------------------------------------------------------------- roof trusses
  for (let i = 0; i <= 9; i++) {
    const z = ZB + i * BAY, hl = wallH(z, -1), hr = wallH(z, 1);
    const apex = [0, ROOF + 8, z];
    for (const [s, h] of [[-1, hl], [1, hr]]) {
      if (h < ROOF - 3) continue;
      const whole = hl > ROOF - 3 && hr > ROOF - 3, reach = whole ? 1 : rnd(0.3, 0.6);
      const e = [s * HX, ROOF, z], m = [lerp(e[0], 0, reach), lerp(ROOF, apex[1], reach) - (whole ? 0 : 1.5), z];
      P.timber(K, e, m, 0.7, { splinter: !whole });
      P.timber(K, [s * HX, ROOF - 0.3, z], [lerp(s * HX, 0, reach), ROOF - 0.3 - (whole ? 0 : 2.5), z], 0.6, { splinter: !whole });
      for (let q = 1; q < 4; q++) { const t = q / 4; if (t > reach) break; const x = s * HX * (1 - t); P.timber(K, [x, ROOF - 0.3 - (whole ? 0 : 2.5 * t / reach), z], [x, lerp(ROOF, apex[1], t) - (whole ? 0 : 1.5 * t / reach), z], 0.35, { splinter: false }); }
      if (!whole) O.hang(m[0], m[1] - 0.3, z, 2.5, rnd(3, 5), 0, 1);
      // surviving roof boards
      if (i < 9 && wallH(z + BAY, s) > ROOF - 3) {
        const cover = whole ? rnd(0.5, 1) : reach;
        for (let q = 0; q < 6; q++) {
          const t0 = (q / 6) * cover, t1 = ((q + 0.92) / 6) * cover;
          if (R() < 0.2) continue;
          P.wood(K, K.vary(C.woodDark, 0.15), 0.6);
          const len = BAY * (R() < 0.3 ? rnd(0.4, 0.8) : 1);
          K.beam([s * HX * (1 - (t0 + t1) / 2), lerp(ROOF, apex[1], (t0 + t1) / 2) + 0.5, z], [s * HX * (1 - (t0 + t1) / 2), lerp(ROOF, apex[1], (t0 + t1) / 2) + 0.5, z + len], (HX * (t1 - t0)) * 1.03, 0.25, { b: 0, up: [s * 8, HX, 0] });
        }
      }
    }
  }

  // ---------------------------------------------------------------- back wall and the great breach
  const backH = (x) => ROOF + 8 * (1 - Math.abs(x) / HX) - 9 * Math.exp(-(((x + 16) / 7) ** 2)) + (noise(x * 0.25, 9) - 0.5) * 3;
  {
    K.push(0, 0, ZB);
    // central bay with a towering arched opening
    const ow = 17, oh = 19, r = ow / 2, spring = oh - r;
    P.plaster(K, C.plaster, 0.6);
    const pts = [[-13, 0], [-r, 0]];
    for (let i = 0; i <= 16; i++) { const a = Math.PI - (i / 16) * Math.PI; pts.push([Math.cos(a) * r, spring + Math.sin(a) * r]); }
    pts.push([r, 0], [13, 0], ...jag(K, -13, 13, backH, 1.2, 12));
    K.extrude(pts, -1.6, 0, { b: 0 });
    // moulded archivolt
    for (const [o, w, c] of [[0.5, 1.0, C.stone], [1.5, 0.6, C.stoneDark]]) {
      P.stone(K, c, 0.6);
      const arc = [[r + o, 0, 0.3]]; for (let i = 0; i <= 20; i++) { const a = (i / 20) * Math.PI; arc.push([Math.cos(a) * (r + o), spring + Math.sin(a) * (r + o), 0.3]); } arc.push([-r - o, 0, 0.3]);
      K.sweep(arc, [[-w / 2, -0.4], [w / 2, -0.4], [w / 2, 0.4], [-w / 2, 0.4]], { up: [0, 0, 1] });
    }
    P.stone(K, C.stone, 0.5); K.extrude([[-0.8, oh - 0.3], [0.8, oh - 0.3], [1.2, oh + 2.2], [-1.2, oh + 2.2]], 0, 1, { b: 0.1 });
    // remains of the tracery: a rose in the arch head
    const rc = [0, spring + 2.2], rr = 4.6;
    P.wood(K, C.woodDark, 0.6);
    K.push(rc[0], rc[1], -0.8);
    K.torus(0, 0, 0, rr, 0.22, 32, 6, Math.PI * 1.55); K.torus(0, 0, 0, 1.5, 0.18, 20, 6);
    P.sync(G, K);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU, b = ((i + 1) / 12) * TAU, gone = a > Math.PI * 1.5;
      if (!gone || i % 2) K.beam([Math.cos(a) * 1.5, Math.sin(a) * 1.5, 0], [Math.cos(a) * (gone ? 3 : rr), Math.sin(a) * (gone ? 3 : rr), 0], 0.16, 0.16, { b: 0 });
      for (let q = 0; q < 2; q++) {
        if (gone || R() < 0.3) continue;
        const r0 = q ? 3.1 : 1.5, r1 = q ? rr : 3.1;
        surf(G, [0xffb050, 0xc070ff, 0xff7060][(i + q) % 3], 0, 1.1);
        const p = (an, d) => [Math.cos(an) * d, Math.sin(an) * d, 0];
        P.gtri(G, p(a, r0), p(a, r1), p(b, r1), [0, 0, 1], [0.5, 0.5, 0.5]); P.gtri(G, p(a, r0), p(b, r1), p(b, r0), [0, 0, 1], [0.5, 0.5, 0.5]);
      }
    }
    K.pop();
    for (const x of [-5.5, -2.8, 2.8, 5.5]) { const top = spring + Math.sqrt(r * r - x * x) - (Math.abs(x) < 4 ? 6 : 1); P.timber(K, [x, 0, -0.8], [x + rnd(-0.3, 0.3), rnd(3, top * 0.6), -0.8], 0.25); }
    // flanking bays
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) {
      const x = s * (17.5 + i * 9);
      at(K, x, 0, 0, 0, (k) => {
        P.plaster(k, C.wall, 0.6); k.box(0, GAL / 2, -0.8, 9, GAL, 1.6, { b: 0, ao: 0.35 });
        at(k, 0, GAL, 0, 0, (q) => P.windowWall(q, G, 9, ROOF - GAL, { ow: 3.6, sill: 1.5, oh: 8, t: 1.6, broken: 0.6, top: (lx) => backH(x + lx) - GAL, wear: 0.6 }));
        at(k, 0, 0, 0.1, 0, (q) => P.bookshelf(q, 5, 6.5, { fill: 0.6 }));
      });
    }
    for (const s of [-1, 1]) P.column(K, s * 12, 0, 1.2, 0.9, 17);
    K.pop();
  }
  // ground beyond the breach so the opening never shows a void
  surf(K, 0x3e5230, M.cloth);
  K.grid(48, 48, (u, v) => { const x = (u - 0.5) * 360, z = (v - 0.5) * 360, e = Math.max(Math.abs(x) - HX, ZB - z, z - ZF); return [x, -0.3 + smooth(8, 60, e) * (2 + fbm(x * 0.03, z * 0.03, 2) * 14), z, 0.7 + 0.5 * noise(x * 0.1, z * 0.1)]; }, { n: () => [0, 1, 0] });
  for (let i = 0; i < 9; i++) O.bush(-16 + i * 4 + rnd(-1, 1), 1, ZB - rnd(5, 10), rnd(2.5, 4), { pal: 1 + (i % 3), n: 2 });

  // ---------------------------------------------------------------- the great tank
  const daisY = 1.2;
  for (let i = 0; i < 4; i++) {
    P.stone(K, i % 2 ? C.stoneDark : 0x9a9088, 0.0);
    K.cyl(0, i * 0.3, HERO, 9.6 - i * 0.9, 9.6 - i * 0.9, 0.3, seg(40, 24), { b: 0.05, k0: 0.7 });
  }
  P.metal(K, C.iron, 0.5); K.cyl(0, daisY, HERO, 6.0, 5.8, 0.25, seg(40, 24), { b: 0.05 });
  P.glow(K, C.fluid, 0.7); K.lathe(0, daisY, HERO, [[5.94, 0.06], [5.9, 0.16]], seg(40, 24));
  let great;
  at(K, 0, daisY + 0.25, HERO, 0, (k) => { great = P.tank(k, G, 3.8, 6.6, { state: 'burst', col: C.fluid, level: 0.1, gain: 1.0, shards: 1.5 }); });
  const g0 = daisY + 0.25, gTop = g0 + great.top, gCap = g0 + great.cap, CORE = g0 + great.base + 2.9;
  take(0, HERO, 10);
  light(0, 4, HERO + 3, 20, C.fluid, 0.9);
  halo(0, CORE, HERO, 9, C.fluid, 0.45); halo(0, CORE, HERO, 3.6, 0xf0b0ff, 0.55);
  fx.motes(W(0, g0 + great.fluid, HERO), 3, 70, C.fluid3, { rise: 7, size: 0.09, speed: 0.1 });
  fx.motes(W(2.2, gCap - 2.5, HERO + 1.5), 0.3, 14, 0xffc070, { rise: -5, size: 0.05, speed: 0.9, k: 2.5 });
  spills.push([2.5, HERO + 10.8, 3.4], [-4.5, HERO + 10.2, 2.2]);
  // emitter cradle under the core
  P.metal(K, C.steel, 0.3); K.lathe(0, g0 + great.fluid - 0.2, HERO, [[1.3, 0], [1.0, 0.6], [0.6, 0.9], [0.9, 1.3], [0.7, 1.35]], 16);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.78, c = Math.cos(a), s = Math.sin(a); P.metal(K, C.brass, 0.4); K.tube(curve([[c * 0.8, g0 + great.fluid + 1, HERO + s * 0.8], [c * 1.9, CORE - 1.2, HERO + s * 1.9], [c * 1.8, CORE - 0.2 + (i % 2) * 0.6, HERO + s * 1.8]], 6), (t) => 0.14 - t * 0.08, 6); }
  // feed pipes and cables
  for (const s of [-1, 1]) {
    P.pipe(K, [[s * 0.5, gTop - 0.6, HERO], [s * 1.5, gTop + 1.8, HERO - 0.5], [s * 6, gTop + 2.2, HERO - 3], [s * 10.5, gTop - 1, ZB + 2], [s * 11, 0, ZB + 1.5]], 0.42);
    P.pipe(K, [[s * 4.6, g0 + 0.8, HERO - 1], [s * 7, g0 + 0.6, HERO - 2], [s * 10, 0.5, HERO - 4], [s * 14, 0.45, ZB + 3], [s * 20, 0.45, ZB + 2]], 0.35, C.steel);
    P.pipe(K, [[s * 3, gCap + 0.8, HERO - 2], [s * 5, gCap + 2.5, HERO - 5], [s * 9.5, 10, ZB + 1], [s * 9.8, 0, ZB + 1]], 0.25, C.brass);
    for (let i = 0; i < 2; i++) P.cable(K, [s * 3.8, gCap + 0.5, HERO + i - 0.5], [s * 12, 11 + i * 3, ZB + 1.5], 2 + i, 0.08);
    // flanking specimen tanks
    labTank(s * 13, HERO + 3, 1.6, 4.6, s < 0 ? 'full' : 'cracked', s < 0 ? C.fluid2 : C.fluid3);
    at(K, s * 8.6, 0, HERO + 8.2, s * -0.5, (k) => P.terminal(k, s < 0 ? C.fluid2 : C.fluid, 1.0), 0, s * 0.04);
    take(s * 8.6, HERO + 8.2, 1.6); light(s * 8.2, 2.2, HERO + 9.2, 6, s < 0 ? C.fluid2 : C.fluid, 0.4);
    // guardian statues at the foot of the stairs
    at(K, s * 15.5, 0, -22.5, s * -0.35, (k) => P.statue(k, 1.35, { headless: s > 0 }));
    take(s * 15.5, -22.5, 2); halo(s * 15.2, 1.6, -21.2, 1.2, 0xff5040, 0.3);
  }
  // overhead containment ring, knocked askew
  K.push(0, gCap + 0.6, HERO, 0.3, 0.1, -0.08);
  P.metal(K, C.iron, 0.5); K.lathe(0, 0, 0, [[5.6, -0.3], [6.1, -0.3], [6.1, 0.3], [5.6, 0.3], [5.6, -0.3]], seg(40, 24), { arc: TAU * 0.82, crease: 0.7 });
  P.lamp(K, C.fluid, 0.9); K.lathe(0, 0, 0, [[6.13, -0.08], [6.13, 0.08]], seg(40, 24), { arc: TAU * 0.82 });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU * 0.82; P.metal(K, C.brass, 0.4); K.rod([Math.cos(a) * 5.7, 0, Math.sin(a) * 5.7], [Math.cos(a) * 4, -0.2, Math.sin(a) * 4], 0.12, 0.12, 6); }
  K.pop();

  // twin staircases up to the galleries
  for (const s of [-1, 1]) {
    const x = s * 20.5, z0 = -24, n = 20, rise = GAL / n, run = 0.62;
    at(K, x, 0, z0, 0, (k) => {
      P.stairs(k, 6, n, rise, run, { damage: s < 0 ? 0.35 : 0.12 });
      P.balustrade(k, -s * 3, 0, -s * 3, -n * run * (s < 0 ? 0.5 : 1), rise, { y1: rise + GAL * (s < 0 ? 0.5 : 1) - rise, gaps: 0.2 });
      P.stone(k, C.stoneDark, 0.6); k.box(s * 2.5, GAL / 2, -n * run - (ZB * -1 + z0 - n * run) / 2, 11, GAL, -ZB + z0 - n * run, { b: 0.05, ao: 0.3 });
    });
    for (let i = 0; i < 4; i++) take(x, z0 - 2 - i * 4, 3.5);
    O.hang(x - s * 3.2, 5, z0 - 8, 3, 3.5, -s, 0);
    O.ivy(x - s * 3, 2.5, z0 - 9.5, 6, 4, -s, 0, { size: 1.2 });
    O.ivy(x, 4, z0 - n * run, 8, 7, 0, 1, { size: 1.4 });
    for (let i = 0; i < 5; i++) { const st = 2 + Math.floor(R() * 16); O.tuft(x + (R() < 0.5 ? -1 : 1) * rnd(1.6, 2.6), (st + 1) * rise, z0 - (st + 0.5) * run, 0.7); }
  }

  // the tree that broke in through the left breach
  const TX = -23, TZ = -15;
  const tree = O.tree(TX, 0, TZ, { H: 20, r: 1.4, fork: 0.4, spread: 8, lean: [3, -1], size: 2.6, low: [[-YAW - 1.2, 6.5, 7], [-YAW + 1.9, 7.5, 7], [-YAW + 0.6, 9, 6]] });
  tree.hang.forEach((p, i) => { if (i % 2 || p.y < 6) return; const [x, z] = toLocal(p.x, p.z); O.hang(x, p.y, z, rnd(2, 3), Math.min(p.y - 3.5, rnd(2, 4)), 1, 0.5, i % 4 ? 1 : 5); });
  take(TX, TZ, 4); mossy.push([TX + 2, TZ, 11, 1.1]);
  for (const [ex, ez] of [[-16, -12], [-17, -19], [-15, -7], [-20, -6]]) O.root([[TX, 1.2, TZ], [lerp(TX, ex, 0.4), 0.5, lerp(TZ, ez, 0.4) + 1], [lerp(TX, ex, 0.75), 0.15, lerp(TZ, ez, 0.75)], [ex, -0.2, ez]], 0.55, 0.08, { leaves: 3 });
  P.rubble(K, -25, 0, -10, 3, 1.6, 10);
  O.bush(-20, 0.8, -17.5, 1.6, { pal: 2 }); O.bush(-20.5, 0.6, -11.5, 1.3, { pal: 1 });
  // roots strangling the breach
  O.root([[-12, 18, ZB + 1], [-8, 19.5, ZB + 1.2], [-3, 20.5, ZB + 1], [3, 19.8, ZB + 1.3], [8, 16, ZB + 1], [10, 9, ZB + 1.2], [11, 0, ZB + 2]], 0.7, 0.25, { leaves: 40 });
  O.root([[-13, 0, ZB + 3], [-11.5, 5, ZB + 2.2], [-12.5, 10, ZB + 2.3], [-10, 15, ZB + 1.5], [-8, 19.5, ZB + 1.2]], 0.6, 0.3, { leaves: 20 });
  for (let i = 0; i < 9; i++) { const a = lerp(0.15, 0.85, i / 8) * Math.PI; O.hang(Math.cos(a) * 8.3, 10.5 + Math.sin(a) * 8.3, ZB + 0.6, rnd(2, 3.2), rnd(2.5, 6) * (Math.abs(i - 4) < 2 ? 0.6 : 1), 0, 1, i % 4 === 1 ? 5 : 1); }
  O.ivy(-17, 13, ZB + 0.1, 10, 9, 0, 1, { size: 1.6 }); O.ivy(20, 14, ZB + 0.1, 9, 8, 0, 1, { size: 1.6, pal: 2 });
  O.bush(-9, 1, ZB + 3, 2.5); O.bush(9, 1, ZB + 3, 2.2, { pal: 2 }); O.bush(-16, 1, -27, 1.6, { pal: 4 });
  O.climb(12, 0, ZB + 1.2, 1.0, 14, { turns: 3, leaves: 30 });
  // growth swallowing one side of the great tank
  O.root([[-9, 0, HERO - 3], [-6.5, 1.6, HERO - 2], [-4.6, 3, HERO - 1], [-4.2, 7, HERO - 1.5], [-3.5, gCap, HERO - 2.5], [-1, gCap + 2, HERO - 2]], 0.4, 0.1, { leaves: 22 });
  O.fern(-8.5, 0.3, HERO + 3.5, 1.3); O.fern(7.5, 0.6, HERO - 3, 1.4); O.bush(-7, 1.2, HERO - 4, 1.5, { pal: 2 });

  // ---------------------------------------------------------------- front of the hall
  {
    K.push(0, 0, ZF, Math.PI);
    P.plaster(K, C.wall, 0.6);
    const pts = [[-HX - 1, 0], [-4, 0]]; for (let i = 0; i <= 10; i++) { const a = Math.PI - (i / 10) * Math.PI; pts.push([Math.cos(a) * 4, 6 + Math.sin(a) * 4]); }
    pts.push([4, 0], [HX + 1, 0], [HX + 1, ROOF], [0, ROOF + 8], [-HX - 1, ROOF]);
    K.extrude(pts, -1.4, 0, { b: 0 });
    // great doors, one hanging open
    for (const s of [-1, 1]) at(K, s * 4, 0, -0.6, s < 0 ? 1.1 : 0, (k) => {
      P.wood(k, C.wood, 0.5); k.box(-s * 2, 4, 0, 4, 8, 0.4, { b: 0.05 });
      P.wood(k, C.woodDark, 0.5); for (const y of [2, 5.5]) k.box(-s * 2, y, 0.22, 3, 2.6, 0.1, { b: 0.04 });
      P.metal(k, C.brass, 0.5); k.torus(-s * 3.4, 3.6, 0.3, 0.25, 0.05, 10, 5);
    });
    P.stone(K, C.stone, 0.6);
    const arc = [[4.5, 0, 0.2]]; for (let i = 0; i <= 14; i++) { const a = (i / 14) * Math.PI; arc.push([Math.cos(a) * 4.5, 6 + Math.sin(a) * 4.5, 0.2]); } arc.push([-4.5, 0, 0.2]);
    K.sweep(arc, [[-0.5, -0.4], [0.5, -0.4], [0.5, 0.4], [-0.5, 0.4]], { up: [0, 0, 1] });
    // rose window over the door
    P.stone(K, C.stoneDark, 0.5); K.push(0, 16, 0.1); K.extrude(circlePts(3.6, 24), 0, 0.1, { b: 0 }); K.pop();
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; P.glow(K, i % 2 ? 0xffb060 : 0xb080ff, 0.7); K.push(0, 16, 0.22, 0, 0, a); K.extrude([[1.2, -0.25], [3.1, -0.7], [3.1, 0.7], [1.2, 0.25]], 0, 0.02, { b: 0, back: false }); K.pop(); }
    P.glow(K, 0xffe0a0, 0.9); K.push(0, 16, 0.22); K.extrude(circlePts(0.9, 12), 0, 0.02, { b: 0, back: false }); K.pop();
    for (const s of [-1, 1]) {
      P.portrait(K, s * 10, 6, 0.1, 3.4, 4.4, s * 0.06);
      P.portrait(K, s * 10, 14, 0.1, 3, 3.6, -s * 0.1);
      for (const x of [16, 20.5]) at(K, s * x, 0, 0.1, 0, (k) => P.bookshelf(k, 4.2, 7, { fill: 0.65 }));
      P.column(K, s * 6.5, 0, 1, 0.8, 12); P.column(K, s * 13.3, 0, 1, 0.8, ROOF);
      P.curtain(K, s * 6.2, 12, 1.8, 2, 9, C.red, { tie: s });
    }
    P.stone(K, C.stone); K.box(0, 12.2, 0.8, 15, 0.8, 2.4, { b: 0.1 });
    K.pop();
  }
  O.ivy(-14, 15, ZF - 0.1, 10, 8, 0, -1, { size: 1.5 }); O.ivy(18, 12, ZF - 0.1, 8, 8, 0, -1, { size: 1.5 });
  for (let i = 0; i < 4; i++) O.hang(-4 + i * 2.7, 12, ZF - 2.1, 2.6, rnd(2, 4), 0, -1);

  // ---------------------------------------------------------------- dressing around the floor
  // a toppled tank on the right
  at(K, 23.5, 1.75, -15, 0.2, (k) => P.tank(k, G, 1.3, 4, { state: 'burst', col: C.fluid, level: 0, shards: 0 }), 0, 1.5);
  take(21, -14.5, 4); spills.push([17.5, -13, 3.5]); light(18, 1, -13, 9, C.fluid, 0.5);
  labTank(23, -3, 1.4, 4.4, 'full', C.fluid2); labTank(23.2, 1.2, 1.4, 4.4, 'cracked', C.fluid); labTank(23, 5.4, 1.4, 4.4, 'burst', C.fluid3);
  for (const z of [-3, 1.2, 5.4]) P.pipe(K, [[24.5, 0.6, z], [26.5, 0.4, z + 0.5], [28, 1, z + 1], [30.5, 4, z + 1]], 0.18);
  labTank(-23, 6, 1.5, 4.6, 'cracked', C.fluid); labTank(-23.3, 10.5, 1.3, 4, 'full', C.fluid2);
  labTank(-17, 26, 1.5, 4.6, 'burst', C.fluid); labTank(18, 25, 1.4, 4.4, 'full', C.fluid3);
  at(K, -22.5, 0, 0, Math.PI / 2 + 0.2, (k) => P.bench(k, 5)); take(-22.5, 0, 2.5);
  at(K, 22.5, 0, 12, -Math.PI / 2 - 0.3, (k) => P.terminal(k, C.amber, 1.3)); take(22.5, 12, 1.8);
  at(K, -22, 0, 17, Math.PI / 2 + 0.4, (k) => P.terminal(k, C.fluid2, 1.3)); take(-22, 17, 1.8);
  // fallen chandelier
  at(K, 19.5, 0.9, 18, 0.4, (k) => P.chandelier(k, 2.6), 0.25, 0.2); take(19.5, 18, 3);
  P.rubble(K, 21, 0, 19.5, 2.5, 1, 8);
  // another still hangs, askew, well above the cameras
  at(K, -8, 17.5, 22, 0, (k) => P.chandelier(k, 2.8), 0.15, 0.1);
  P.cable(K, [-8, 21.5, 22], [-8, ROOF + 5, 22], 0, 0.06);
  // reading corner
  at(K, -11, 0, 27, 2.6, (k) => P.chair(k)); at(K, 11, 0.8, 27.5, 0.5, (k) => P.chair(k, 0x3e5e5a), 0, 1.5);
  at(K, -21, 0.5, 22, 1.2, (k) => P.bookshelf(k, 3.6, 5.5, { fill: 0.3 }), -1.35);
  for (const [x, z, n, ry] of [[-19.5, 21, 3, 0.4], [22, -19, 2, 1.9], [-24, 14, 2, 1.4]]) { P.fallenColumn(K, x, z, 0.6, n, ry); take(x, z, 2.5); }
  for (const [x, z] of [[24, 22], [-25, 26], [26, -22]]) { P.crate(K, x, 0, z, 1.6, R()); P.crate(K, x + 0.3, 1.6, z, 1.1, R()); P.crate(K, x - 1.8, 0, z + 0.8, 1.3, R()); }
  // collapsed roof beams
  P.timber(K, [29, 6, 8], [22.5, 0.3, 9], 0.7); P.timber(K, [-26, 7, 12], [-21, 0.3, 20], 0.7); P.timber(K, [8, 0.4, 25], [16, 3.5, 30], 0.7);
  P.timber(K, [-6, 0.35, 29], [-15, 0.4, 24.5], 0.6);
  for (const [x, z, r] of [[14, 29, 3], [-4, 30.5, 2.2], [25, -19, 2.4], [-24, -4, 2.4], [12, -40, 2.5]]) { P.rubble(K, x, 0, z, r, r * 0.5, 10); take(x, z, r); }
  // scattered research
  for (const [x, z, r, n] of [[-8, -19, 4, 14], [9, -18, 4, 12], [-19, 2, 3, 14], [18, 10, 3, 10], [-14, 20, 4, 12], [5, 22, 4, 10], [-12, -12, 2, 5]]) P.pages(D, x, z, r, count(n, 4));
  for (let i = 0; i < count(40, 15); i++) { const a = R() * TAU, d = rnd(17, 24), x = Math.cos(a) * d, z = Math.sin(a) * d; if (free(x, z, 0.3)) P.book(D, x, 0, z, R() * 6); }
  // loose bricks at the edge of the floor
  for (let i = 0; i < count(70, 30); i++) {
    const a = R() * TAU, d = rnd(15.5, 25), x = Math.cos(a) * d, z = Math.sin(a) * d, s = rnd(0.1, 0.3) * (d > 20 ? 1.8 : 1);
    if (Math.abs(x) < 4 && z < 0) continue;
    (R() < 0.5 ? P.brick : P.stone)(D, K.vary(R() < 0.5 ? C.brick : C.stone, 0.12), 0.7);
    D.rbox(x, s * 0.3, z, s * 2, s * 0.8, s, rnd(-0.2, 0.2), R() * 3, rnd(-0.2, 0.2), { b: s * 0.12 });
  }

  // ---------------------------------------------------------------- overgrowth on the floor
  mossy.push([-24, 4, 8, 0.9], [24, 10, 8, 0.9], [-14, 28, 9, 1], [12, 29, 8, 0.9], [-16, -24, 7, 0.9], [17, -22, 6, 0.8], [0, ZB - 2, 9, 0.8], [-13, -6, 5, 0.75], [12, -9, 4.5, 0.7], [-11, 11, 4.5, 0.7], [13, 6, 4, 0.65]);
  const mossAt = (x, z) => clamp(Math.max(discs(mossy, x, z, 0.2), smooth(17, 30, Math.hypot(x, z)) * 0.75) * (0.6 + 0.8 * fbm(x * 0.12 + 3, z * 0.12, 2)), 0, 1);
  for (let i = 0, n = 0; i < 1500 && n < count(150, 70); i++) {
    const a = R() * TAU, d = rnd(15, 30), x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (Math.abs(x) > HX - 1 || z > ZF - 1 || z < ZB + 1 || mossAt(x, z) < 0.45 || !free(x, z, 0.2)) continue;
    if (Math.abs(x) < 6 && z < -15) continue;
    n++;
    const q = R(), big = smooth(18, 26, d);
    if (q < 0.4 || d < 19) O.tuft(x, 0, z, rnd(0.5, 0.9) + big * 0.5, q < 0.2 ? 3 : 1);
    else if (q < 0.75) O.fern(x, 0, z, rnd(0.8, 1.3) + big * 0.8);
    else if (q < 0.87 && d > 21) O.monstera(x, 0, z, rnd(1, 1.7));
    else if (d > 21) O.bush(x, 0.5, z, rnd(0.9, 1.6), { pal: R() < 0.25 ? 4 : R() < 0.5 ? 3 : 1 });
  }
  for (let i = 0; i < count(40, 16); i++) {
    const a = R() * TAU, d = rnd(14, 24), x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (mossAt(x, z) < 0.4 || !free(x, z, 0.5)) continue;
    const [wx, , wz] = W(x, 0, z); plants.push({ kind: 'flowers', x: wx, y: 0, z: wz, s: rnd(0.9, 1.3), r: R() * 6, tint: [0, 3, 4][i % 3] });
  }
  // jungle pressing in from outside
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * TAU + R() * 0.1, d = rnd(58, 80), x = Math.cos(a) * d, z = Math.sin(a) * d - 5;
    const [wx, , wz] = W(x, 0, z);
    plants.push({ kind: i % 3 ? 'tree' : 'canopy', variant: i % 2, x: wx, y: -0.2, z: wz, s: rnd(1.6, 2.4), r: R() * 6 });
  }
  for (const [x, z, s] of [[-14, -56, 1.3], [13, -58, 1.4], [-4, -70, 1.2]]) { const [wx, , wz] = W(x, 0, z); plants.push({ kind: 'tree', variant: 1, x: wx, y: 0, z: wz, s: s * 1.3, r: R() * 6 }); }

  // ---------------------------------------------------------------- shafts of light
  const beams = [[-9, -20, 3.2, 1.1], [6, -22, 2.6, 1], [-15, -6, 3, 1], [13, -14, 2.4, 0.9], [-17, 10, 2.8, 0.9], [16, 8, 2.6, 0.8], [-4, 20, 3, 0.8], [-13, -27, 2.5, 0.9]];
  const pools = [[0, 0, 15, 0.9]];
  for (const [x, z, w, k] of beams) {
    const b = WV(x, 0, z).addScaledVector(sunDir, -3), a = b.clone().addScaledVector(sunDir, 40);
    fx.shaft(a.toArray(), b.toArray(), w * 0.75, w, k);
    const off = WV(-0.3, 0, 1).multiplyScalar(w * 1.5);
    fx.shaft(a.clone().add(off).toArray(), b.clone().add(off).toArray(), w * 0.25, w * 0.35, k * 0.8);
    pools.push([x, z, w * 1.9, 1]);
    const m = b.clone().addScaledVector(sunDir, 6);
    fx.motes([m.x, 0.3, m.z], w * 1.1, 16, 0xffd890, { rise: 8, size: 0.045, speed: 0.05, k: 1.6 });
  }
  // low sun through the breach
  for (const [x, w, k] of [[-6, 2.5, 0.6], [6, 3, 0.7]]) fx.shaft(W(x + 2, 18, ZB - 6), W(x * 1.8 - 2, -1, HERO + 12), w * 0.8, w * 1.3, k);
  halo(0, 14, ZB - 4, 14, 0xffb070, 0.14);
  light(0, 8, ZB + 2, 16, 0xffa860, 0.35);
  fx.motes(W(0, 0.5, 0), 22, 80, 0xffe0b0, { rise: 10, size: 0.04, speed: 0.04, k: 1 });
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; fx.mist(W(Math.cos(a) * 26, 1.5, Math.sin(a) * 28), 10, 3, 0.08); }

  const F = lightField({
    half: 64, n: 160, lights,
    sun: (x, z) => { const [a, b] = toLocal(x, z); return Math.max(discs(pools, a, b, 0.6), smooth(34, 40, Math.abs(a)), smooth(ZB - 2, ZB - 8, b)); },
    ao: (x, z) => { const [a, b] = toLocal(x, z); const wall = Math.min(HX - Math.abs(a), b - ZB, ZF - b); return (wall < -2 ? 1 : lerp(0.55, 1, smooth(0, 9, wall))) * (1 - 0.35 * discs(taken, a, b, 0.4)); },
    cover: (x, z) => { const [a, b] = toLocal(x, z); return mossAt(a, b) * smooth(8, 13, Math.hypot(a, b)); },
    lift: [6, 22, 0.28, 0.85], reach: 7, haze: [30, 0.01, 0.3, 25], hazeCol: [0.26, 0.22, 0.32], wobble: 8,
  });
  const mat = mansionMat(F);
  S.add(mansionFloor(F, { w: HX * 2 + 4, d: ZF - ZB + 4, z: (ZF + ZB) / 2, spills }));
  S.add(outside(W(0, 0, -1)));
  addMesh(S, K, mat, { name: 'mansion-hall' });
  addMesh(S, D, mat, { name: 'mansion-debris' });
  const glass = addMesh(S, G, glassMat(F), { name: 'mansion-glass', receive: false }); if (glass) glass.renderOrder = 4;
  O.build(S);

  const field = makeField({ x0: -48, z0: -48, w: 96, d: 96, step: 1, waterY: -400, biome: { forest: 0.5 }, sample: (x, z, o) => {
    const [a, b] = toLocal(x, z), inside = Math.abs(a) < HX - 0.5 && b > ZB + 0.5 && b < ZF - 0.5;
    const m = inside ? mossAt(a, b) * smooth(11, 15, Math.hypot(a, b)) * (1 - discs(taken, a, b, 0.6)) : 0;
    o.grass = smooth(0.5, 0.7, m); o.ao = 0.8;
  } });
  const grass = createGrass(field, { arena: true });
  const nature = createNature(plants, { arena: true });
  nature.object.traverse((o) => { o.castShadow = false; });
  S.add(grass.object, nature.object);

  fx.build(S, F, { shaft: [0.38, 0.25, 0.11], mist: [0.5, 0.42, 0.45] });
  S.add(drift(70, [0x6aa040, 0xa8b848, 0xc87a30], { box: 56, top: 18, size: 0.13 }));
  S.add(drift(16, [0xe8dcc0, 0xd8c8a8], { box: 50, top: 10, size: 0.2, paper: true, wind: [0.6, 0.4] }));

  A.enclosed = true;
  A.vfxLook = { calm: 0.1, dimK: 0.8 };
  A.dust = meta.dust;
  A.focus = WV(0, CORE, HERO);
  A.camLimit = 19;
  A.floorAt = () => 0;
  A.intro = { pos: [W(7, 4.5, -12), W(13, 6, -4), W(14, 5, 6), [8.5, 2.8, 11]], look: [W(0, 7, HERO), W(-1, 5.5, HERO + 6), [-3, 2, -8], [-0.5, 1.3, -1.5]] };
  const core = remnant(F); core.object.position.copy(WV(0, CORE, HERO)); core.object.scale.setScalar(1.2); S.add(core.object);

  const tick = excitement(A, F);
  A.updaters.push((dt, t, cam) => { dt = dt > 0 ? dt : 0; tick(dt); core.update(dt, t); sky.update(dt, t, cam); grass.update(dt, t, cam); nature.update(dt, t, cam); });
  return true;
}
