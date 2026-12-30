import * as THREE from 'three';
import { toon } from '../../../../hd/shared.js';
import { contours } from '../../../../hd/arenas/water/deck.js';
import { GU, ROOF_GLSL, gl, Q, C, RAINBOW, steppingStone, cnt } from './gym-kit.js';
import { HX, HZ, WALL, DAIS, MEDAL, PATHS, POOLS, BEDS, LANTERNS, STATUES, ARBOR, FINDS, HALL, BOWER, WATER_Y, hedgeD, pathD, poolD, sdBox, nearFind } from './gym-plan.js';

// The garden floor: moss lawn, gravel walks, raked sand, flagstones and the rainbow mosaic.

const X0 = -16, Z0 = -23, FW = 32, FD = 46;

function bake() {
  const nx = Q < 0.6 ? 128 : 192, nz = Math.round((nx * FD) / FW), data = new Uint16Array(nx * nz * 4), h = THREE.DataUtils.toHalfFloat;
  const beds = BEDS.map(([a, b, c, d]) => [(a + c) / 2, (b + d) / 2, (c - a) / 2, (d - b) / 2]);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = X0 + ((i + 0.5) / nx) * FW, z = Z0 + ((j + 0.5) / nz) * FD;
    let d = Math.min(hedgeD(x, z), HX - Math.abs(x), HZ - Math.abs(z), sdBox(x, z, ARBOR.x, ARBOR.z, ARBOR.hw, ARBOR.hd));
    let soil = 9;
    for (const b of beds) { const e = sdBox(x, z, ...b); d = Math.min(d, e); soil = Math.min(soil, e); }
    for (const p of POOLS) soil = Math.min(soil, sdBox(x, z, p.x, p.z, p.hw, p.hd));
    for (const [a, b] of LANTERNS) d = Math.min(d, Math.hypot(x - a, z - b) - 0.3);
    for (const s of STATUES) d = Math.min(d, Math.hypot(x - s.x, z - s.z) - s.r * 0.9);
    const k = (j * nx + i) * 4;
    data[k] = h(Math.min(d, 8)); data[k + 1] = h(Math.min(pathD(x, z), 8)); data[k + 2] = h(Math.min(poolD(x, z), 6)); data[k + 3] = h(Math.min(soil, 8));
  }
  const t = new THREE.DataTexture(data, nx, nz, THREE.RGBAFormat, THREE.HalfFloatType);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}

const f = (v) => v.toFixed(3);

function groundMat(tex) {
  return toon({
    key: 'celgym-ground', soft: 0.2, amb: 1.05, shade: 0xe8ecff,
    uniforms: { uField: { value: tex }, uBow: { value: RAINBOW.map((c) => new THREE.Color(c)) }, ...GU },
    fhead: /* glsl */`
      uniform sampler2D uField; uniform vec3 uBow[8]; ${ROOF_GLSL}
      float aa(float e, float v, float w){ return smoothstep(e - w, e + w, v); }
      float band(float r, float a, float b, float w){ return aa(a, r, w) * (1. - aa(b, r, w)); }
      vec3 hash3(vec2 p){ return vec3(hdHash(p), hdHash(p + 17.1), hdHash(p + 41.7)); }
      // eight-petal Rainbow Badge inlay. returns coverage; col is the inlay colour
      float badge(vec2 q, float R, float w, out vec3 col){
        float r = length(q) / R, ww = w / R; col = vec3(0.);
        if (r > 1.05) return 0.;
        float a = atan(q.x, -q.y) / 6.2832 + 1.;
        float k = floor(a * 8. + .5), fa = (a * 8. - k);
        float t = (r - .2) / .78, cov = 0.;
        col = ${gl(0xe0a848)};
        if (t > 0. && t < 1.) {
          float hw = 1.08 * t * (1. - t) * (1.25 - .5 * t);
          float off = abs(fa) / 8. * 6.2832 * r;
          cov = 1. - aa(hw, off, ww);
          float inner = 1. - aa(hw - .045, off, ww);
          vec3 pc = uBow[int(clamp(mod(k, 8.), 0., 7.))] * (.75 + .3 * clamp(1. - off / max(hw, .02), 0., 1.));
          col = mix(col, pc, inner);
        }
        float heart = 1. - aa(.3, r, ww);
        col = mix(col, mix(${gl(0xfff2d8)}, ${gl(0xe0a848)}, aa(.22, r, ww)), heart);
        return max(cov, heart);
      }`,
    frag: /* glsl */`
      vec2 p = vHdW.xz; float w = max(length(fwidth(p)) * .7, .002);
      vec4 F = texture2D(uField, (p - vec2(${f(X0)}, ${f(Z0)})) / vec2(${f(FW)}, ${f(FD)}));
      float sd = F.r, pd = F.g, wd = F.b, soil = F.a;
      if (wd < -.05) discard;
      vec4 n1 = texture2D(uNoise, p * .07), n2 = texture2D(uNoise, p * .31), n3 = texture2D(uNoise, p * 1.3);
      float glowm = 0.; vec3 glowc = vec3(0.);

      // moss lawn
      vec3 c = mix(${gl(0x5a9440)}, ${gl(0x86b048)}, smoothstep(.3, .7, n1.r * .7 + n2.g * .3));
      c = mix(c, ${gl(0xa8c45a)}, smoothstep(.55, .8, n2.b * .6 + n1.g * .5) * .45);
      c *= .9 + .2 * n3.a;
      c = mix(c, ${gl(0x3f7a44)}, (1. - smoothstep(.0, 1.3, sd + (n2.r - .5) * .6)) * .55);
      // tiny clover flecks
      vec2 cg = p * 5.; vec3 ch = hash3(mod(floor(cg), 251.));
      float fleck = (1. - smoothstep(.12, .2, length(fract(cg) - .3 - ch.xy * .4))) * step(.93, ch.z) * (1. - smoothstep(.02, .06, w));
      c = mix(c, ch.x > .5 ? vec3(.95, .92, .8) : vec3(1., .8, .3), fleck * .8);

      // gravel walk under the stepping stones
      vec3 gravel = mix(${gl(0xc4b494)}, ${gl(0xd8caa8)}, n2.r) * (.84 + .28 * n3.b + .1 * (n3.a - .5));
      float wn = pd + (n2.g - .5) * .6 + (n1.g - .5) * .5;
      c = mix(c, ${gl(0xa4b85a)} * (.9 + .2 * n3.a), (1. - smoothstep(.7, 1.5, wn)) * .55);
      float walk = (1. - smoothstep(.62, .78, wn)) * smoothstep(${f(-9.5)}, ${f(-7.5)}, p.y);
      c = mix(c, gravel, walk);

      // raked sand garden around the dais
      vec2 dq = p - vec2(${f(DAIS.x)}, ${f(DAIS.z)}); float dr = length(dq);
      float sandE = min(dr - ${f(DAIS.r + 1.1)}, length((dq - vec2(0., -2.8)) * vec2(.75, 1.)) - 2.6);
      float sand = 1. - aa(0., sandE + (n1.r - .5) * .8, .05);
      float rake = sin(dr * 26.) * .5 + .5;
      rake = mix(.5, rake, 1. - smoothstep(.03, .1, w));
      c = mix(c, ${gl(0xdcd2bc)} * (.82 + .22 * rake) * (.95 + .1 * n3.a), sand);

      // soil in the beds and wet pebbles at the water
      c = mix(c, mix(${gl(0x5a4030)}, ${gl(0x4f7a38)}, smoothstep(.4, .6, n2.r)), (1. - aa(.0, soil, .1)) * .8);
      vec3 peb = mix(${gl(0x8a8478)}, ${gl(0xb8b0a0)}, n3.b) * (.7 + .4 * smoothstep(.1, .5, n2.b));
      c = mix(c, peb * mix(.6, 1., smoothstep(0., .4, wd)), 1. - smoothstep(.35, .6, wd + (n2.r - .5) * .3));

      // fallen petals in the bower
      float fall = (1. - smoothstep(${f(BOWER[3] - 1)}, ${f(BOWER[3] + 3)}, p.y)) * smoothstep(.35, .65, n1.g + .15 * (1. - smoothstep(3., 9., dr)));
      vec2 pg = mat2(.8, .6, -.6, .8) * p * 4.; vec3 ph = hash3(mod(floor(pg), 241.));
      vec2 po = fract(pg) - .25 - ph.xy * .5; po = mat2(cos(ph.z * 6.), sin(ph.z * 6.), -sin(ph.z * 6.), cos(ph.z * 6.)) * po;
      float pet = (1. - smoothstep(.13, .18, length(po * vec2(1., 1.7)))) * step(ph.z, fall * .4) * (1. - smoothstep(.03, .09, w));
      c = mix(c, mix(${gl(0xffa8c4)}, ${gl(0xffe0ea)}, ph.x), pet);

      // dais: radial paving around the rainbow mosaic
      float R = ${f(DAIS.r)};
      if (dr < R + .1) {
        float a = atan(dq.y, dq.x) / 6.2832 + .5;
        float ring = max(floor((dr - 1.9) / .55), 0.), nr = 18. + ring * 6.;
        vec2 g = vec2(a * nr + ring * .5, max(dr - 1.9, 0.) / .55), gf = fract(g);
        float hh = hdHash(vec2(mod(floor(g.x), nr), ring));
        vec3 st = mix(${gl(0xcabca2)}, ${gl(0xded2b8)}, hh) * (.94 + .1 * n2.a);
        float e = min(min(gf.x, 1. - gf.x) * 6.2832 * dr / nr, min(gf.y, 1. - gf.y) * .55);
        st = mix(st, ${gl(0x7a9a50)}, (1. - aa(.018, e, w)) * .8);
        // rainbow arcs laid in tesserae on the southern half
        float bowR = (dr - 2.4) / .95;
        if (bowR > 0. && bowR < 1.) {
          float bi = floor((1. - bowR) * 7.);
          vec2 tg = vec2(a * 110., bowR * 7.); vec2 tf = abs(fract(tg) - .5);
          float tess = 1. - .12 * aa(.4, max(tf.x, tf.y), .08) * (1. - smoothstep(.02, .06, w));
          vec3 bc = uBow[int(clamp(bi, 0., 7.))] * (.88 + .2 * hdHash(floor(tg))) * tess;
          float bf = fract(bowR * 7.);
          bc = mix(bc, ${gl(0xf4ecd8)}, (1. - aa(.06, min(bf, 1. - bf), w * 5.)) * .7);
          st = mix(st, mix(bc, ${gl(0xe8dcc4)}, .3), band(bowR, 0., 1., w));
          float wv = (bowR - fract(uTime * .8)) * 4., wave = exp(-wv * wv);
          glowc = bc; glowm = uBurst * (.25 + wave * .8) + uWon * .05;
        }
        st = mix(st, ${gl(0x2f6a58)} * (.9 + .2 * n3.b), 1. - aa(1.95, dr, w));
        st = mix(st, ${gl(0xe0a848)}, max(band(dr, 1.9, 2.02, w), band(dr, R - .22, R - .12, w)));
        st = mix(st, ${gl(0xa59c8c)}, aa(R - .12, dr, w));
        vec3 bc; float cov = badge(dq, 1.75, w, bc);
        st = mix(st, bc, cov);
        if (cov > 0.) { glowc = bc; glowm = cov * (uBurst * .6 + uWon * .08); }
        c = mix(c, st, 1. - aa(R, dr, w));
      }

      // entrance hall: laid stone courses with a brick border
      float hz = ${f(HALL[1])};
      if (p.y > hz) {
        vec2 g = p / vec2(1.2, .8); g.x += floor(g.y) * .5 + hdHash(vec2(floor(g.y), 3.)) * .3;
        vec2 id = floor(g), gf = fract(g);
        float hh = hdHash(mod(id, 97.));
        vec3 st = mix(${gl(0xc8b89c)}, ${gl(0xdccdb0)}, hh) * (.92 + .14 * n2.r);
        float e = min(min(gf.x, 1. - gf.x) * 1.2, min(gf.y, 1. - gf.y) * .8);
        st *= .9 + .1 * smoothstep(0., .12, e);
        st = mix(st, mix(${gl(0x6f8a48)}, ${gl(0x8a7c68)}, smoothstep(.4, .6, n1.r)), (1. - aa(.02, e, w)) * .85);
        float edge = min(min(${f(HX)} - abs(p.x), ${f(HZ)} - p.y), p.y - hz - .7);
        vec2 bq = vec2(p.x + p.y, p.x - p.y) * vec2(2.2, 4.4);
        vec2 bf = fract(bq);
        vec3 brick = mix(${gl(0xa8604a)}, ${gl(0xc07c60)}, hdHash(mod(floor(bq), 97.)));
        brick *= .84 + .16 * aa(.04, min(min(bf.x, 1. - bf.x) * 2., min(bf.y, 1. - bf.y)), w * 4.);
        float run = abs(p.x);
        // the runner: a chequer of cream and celadon tiles
        vec2 tq = mat2(.7071, .7071, -.7071, .7071) * p / .6; vec2 tf = fract(tq), ti = floor(tq);
        vec3 tile = mod(ti.x + ti.y, 2.) < .5 ? ${gl(0xe6dcc4)} : ${gl(0x9cc4a8)};
        tile *= .9 + .1 * aa(.02, min(min(tf.x, 1. - tf.x), min(tf.y, 1. - tf.y)), w * 2.);
        st = mix(st, tile * (.95 + .08 * n2.g), 1. - aa(1.9, run, w));
        st = mix(st, brick, max(1. - aa(.5, edge, w), band(run, 1.9, 2.25, w)));
        vec2 mq = p - vec2(${f(MEDAL.x)}, ${f(MEDAL.z)}); float mr = length(mq) / ${f(MEDAL.r)}, mw = w / ${f(MEDAL.r)};
        if (mr < 1.1) {
          vec3 mc = ${gl(0x2f6a58)} * (.9 + .2 * n3.b);
          float a = atan(mq.y, mq.x) / 6.2832 + .5;
          mc = mix(mc, uBow[int(min(floor(a * 8.), 7.))], band(mr, .84, .93, mw));
          mc = mix(mc, ${gl(0xd8a048)}, max(band(mr, .93, 1., mw), band(mr, .8, .84, mw)));
          vec3 bc; float cov = badge(mq, ${f(MEDAL.r * 0.76)}, w, bc);
          st = mix(st, mix(mc, bc, cov), 1. - aa(1., mr, mw));
        }
        c = mix(c, st, aa(hz, p.y, .05));
      }

      c *= mix(.62, 1., smoothstep(-.1, 1.1, sd));
      diffuseColor.rgb = c;`,
    outc: `outgoingLight -= reflectedLight.directDiffuse * (1. - gRoof(vHdW)); outgoingLight += glowc * glowm;`,
  });
}

/** Lawn and gravel walks outside the glass. */
function outside() {
  const s = new THREE.Shape([[-120, -120], [120, -120], [120, 120], [-120, 120]].map(([x, y]) => new THREE.Vector2(x, y)));
  const hx = HX + WALL, hz = HZ + WALL;
  s.holes.push(new THREE.Path([[-hx, -hz], [-hx, hz], [hx, hz], [hx, -hz]].map(([x, y]) => new THREE.Vector2(x, y))));
  const g = new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2).translate(0, -0.12, 0);
  const m = new THREE.Mesh(g, toon({
    key: 'celgym-outside', soft: 0.2, amb: 1.05,
    frag: `vec2 p = vHdW.xz; vec4 n1 = texture2D(uNoise, p * .03), n2 = texture2D(uNoise, p * .25);
      vec3 c = mix(${gl(0x56903f)}, ${gl(0x86b04c)}, smoothstep(.3, .7, n1.r * .7 + n2.g * .3)) * (.92 + .16 * n2.a);
      vec2 q = abs(p) - vec2(${f(HX)}, ${f(HZ)}); float d = length(max(q, 0.));
      float stripe = step(.5, fract(p.x / 4.)); c *= .96 + .06 * stripe;
      float walk = (1. - smoothstep(2.6, 2.8, d + (n2.r - .5) * .3)) + (1. - smoothstep(1.6, 1.8, abs(p.x) + (n2.r - .5) * .3)) * step(0., p.y);
      c = mix(c, ${gl(0xc8b898)} * (.9 + .2 * n2.b), clamp(walk, 0., 1.));
      c = mix(c, ${gl(0x4f6a3a)}, (1. - smoothstep(.9, 1.1, d)) * step(1.7, abs(p.x) + step(p.y, 0.) * 9.));
      diffuseColor.rgb = mix(c, ${gl(0x9cc8b0)}, smoothstep(20., 70., d) * .6);`,
  }));
  m.receiveShadow = true; m.name = 'gym-outside'; m.userData.noReflect = true;
  return m;
}

export function buildGround(G) {
  const geo = new THREE.PlaneGeometry((HX + WALL) * 2, (HZ + WALL) * 2).rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, groundMat(bake()));
  m.receiveShadow = true; m.name = 'gym-ground'; m.userData.noReflect = true;

  // earth banks dropping to the water
  const { F } = G;
  for (const p of POOLS) for (const loop of contours(poolD, p.x - p.hw - 0.2, p.z - p.hd - 0.2, p.x + p.hw + 0.2, p.z + p.hd + 0.2, 0.12)) {
    p.loop = loop;
    F.mat(0x7a6a58, 'soil');
    let pa, pb;
    for (let i = 0; i <= loop.length; i++) {
      const [x, z] = loop[i % loop.length], e = 0.05, nx = poolD(x + e, z) - poolD(x - e, z), nz = poolD(x, z + e) - poolD(x, z - e), l = Math.hypot(nx, nz) || 1;
      const a = F.v(x + (nx / l) * 0.12, 0.005, z + (nz / l) * 0.12, -nx / l, 0.6, -nz / l, i * 0.2, 0, 1), b = F.v(x - (nx / l) * 0.25, WATER_Y - 0.1, z - (nz / l) * 0.25, -nx / l, 0.6, -nz / l, i * 0.2, 0.4, 0.5);
      if (i) F.quad(pa, a, b, pb); pa = a; pb = b;
    }
  }

  // stepping stones
  const placed = [];
  const put = (x, z, rx, rz, ry) => {
    if (placed.some(([a, b, r]) => Math.hypot(a - x, b - z) < (r + Math.min(rx, rz)) * 0.95)) return;
    if (nearFind(x, z, 1.3) || Math.hypot(x - DAIS.x, z - DAIS.z) < DAIS.r + 0.35) return;
    placed.push([x, z, Math.min(rx, rz)]);
    steppingStone(F, x, z, rx, rz, ry);
  };
  // a broad landing stone where paths meet
  for (const p of PATHS) if (p.skipEnd) { const [x, z] = p.pts[p.pts.length - 1]; put(x, z, 0.75, 0.7, F.R() * 3); }
  let side = 1;
  for (const p of PATHS) {
    const cv = new THREE.CatmullRomCurve3(p.pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
    const len = cv.getLength(), n = Math.max(1, Math.round(len / 1.2));
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, q = cv.getPointAt(t), d = cv.getTangentAt(t);
      side = -side;
      const off = side * (p.wide ? 0.42 : 0.3) * F.rnd(0.7, 1.2), k = p.wide ? 1.1 : 1;
      const x = q.x - d.z * off, z = q.z + d.x * off;
      put(x, z, F.rnd(0.5, 0.62) * k, F.rnd(0.4, 0.48) * k, Math.atan2(-d.z, d.x) + Math.PI / 2 + F.rnd(-0.3, 0.3));
      if (F.R() < 0.3 * Q) put(q.x + d.z * side * 0.75 + d.x * 0.4, q.z - d.x * side * 0.75 + d.z * 0.4, 0.2, 0.17, F.R() * 3);
    }
  }
  // moss cushions ringing the hidden finds
  for (const [x, z] of FINDS) for (let i = 0; i < cnt(9, 5); i++) {
    const a = (i / cnt(9, 5)) * Math.PI * 2;
    F.mat(F.vary(C.moss, 0.12), 'leaf'); F.ball(x + Math.cos(a) * 1.15, 0, z + Math.sin(a) * 1.15, 0.32, 0.1, 0.28, 7, 3, { wob: 0.2 });
  }
  return [m, outside()];
}
