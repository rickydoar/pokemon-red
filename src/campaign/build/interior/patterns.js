// Procedural surfaces per style. `floor` gets c (base), p (world xz) and e (metres from the wall);
// `wall` and `wains` get c, q (along the wall, height) and H (wall height).
// uInA and uInB are the style's accents, uInD its trim.

const PLANK = (w, l, vary = 0.22) => /* glsl */`
  vec2 g = vec2(p.x / ${l}, p.y / ${w});
  float row = floor(g.y); g.x += hdHash(vec2(row, 7.)) * 3.;
  vec2 id = floor(g), f = fract(g); float hs = hdHash(id + 3.1);
  vec2 ed = min(f, 1. - f) * vec2(${l}, ${w}); float d = min(ed.x, ed.y);
  vec3 grain = inTex(vec2(p.x * .35 + hs * 5., p.y * .9 + hs * 3.), 1.);
  c *= (1. + (hs - .5) * ${vary}) * grain * mix(vec3(1.04, 1., .95), vec3(.97, 1., 1.04), fract(hs * 7.3));
  c *= mix(.55, 1., smoothstep(.004, .018 + fwidth(d), d));
  c *= 1. + .08 * (1. - smoothstep(.02, .05, ed.y)) * step(.5, f.y);
`;

const SLAB = (w, h, off = 0.5, vary = 0.12, joint = 0.6) => /* glsl */`
  vec2 g = p / vec2(${w}, ${h}); g.x += mod(floor(g.y), 2.) * ${off};
  vec2 id = floor(g), f = fract(g); float hs = hdHash(id + 1.7);
  vec2 ed = min(f, 1. - f) * vec2(${w}, ${h}); float d = min(ed.x, ed.y);
  c *= 1. + (hs - .5) * ${vary};
  c *= mix(${joint}, 1., smoothstep(.01, .035 + fwidth(d), d));
  c *= .93 + .07 * smoothstep(.03, .14, d);
`;

const BRICK = (w, h, vary = 0.16, joint = 0.62, bev = 0.1) => /* glsl */`
  vec2 g = q / vec2(${w}, ${h}); float row = floor(g.y); g.x += mod(row, 2.) * .5 + hdHash(vec2(row, 2.)) * .3;
  vec2 id = floor(g), f = fract(g); float hs = hdHash(id + 5.3);
  vec2 ed = min(f, 1. - f) * vec2(${w}, ${h}); float d = min(ed.x, ed.y);
  c *= 1. + (hs - .5) * ${vary};
  c *= mix(${joint}, 1., smoothstep(.012, .04 + fwidth(d), d));
  c *= mix(1. - ${bev}, 1. + ${bev} * .6, f.y) * (.94 + .06 * smoothstep(.04, .16, d));
`;

const BOARDS = (w, vary = 0.14) => /* glsl */`
  float g = q.x / ${w}; float id = floor(g), f = fract(g); float hs = hdHash(vec2(id, 4.));
  c *= (1. + (hs - .5) * ${vary}) * inTexG(vec2(q.y * .5 + hs * 4., q.x * 1.2));
  c *= mix(.6, 1., smoothstep(.0, .03 + fwidth(g) * ${w}, min(f, 1. - f) * ${w}));
`;

export const PATTERNS = {
  planks: { floor: `${PLANK('0.36', '2.6', '0.22')} c *= mix(.78, 1., smoothstep(.3, .34, e)); inGloss = .8;` },
  cloth: { floor: `
    vec2 g = mat2(.7071, -.7071, .7071, .7071) * p / 1.1; vec2 f = abs(fract(g) - .5);
    float dm = f.x + f.y;
    c *= .9 + .14 * texture2D(uNoise, p * 1.3).a;
    c = mix(c, c * 1.6 + uInB * .12, inLine(dm - .5, .025) * .7);
    c = mix(c, uInB * .7, (1. - smoothstep(.07, .09, dm)) * .6);
    c = mix(c, uInB * .8, inLine(e - .6, .04) * .8);` },
  room: {
    floor: `${PLANK('0.32', '2.4', '0.26')}
      c *= mix(.8, 1., smoothstep(.25, .3, e)); inGloss = .8;`,
    wall: `
      float st = abs(fract(q.x * 1.6) - .5);
      float band = smoothstep(.28, .3, st) * .07 + inLine(st - .24, .012) * .08;
      vec2 g = vec2(q.x * 1.6, q.y * 1.6 + floor(q.x * 1.6) * .5); vec2 f = fract(g) - .5;
      float a = atan(f.y, f.x + 1e-5);
      float motif = 1. - smoothstep(.09, .12, length(f) - .03 * cos(a * 5.));
      c = mix(c * (1. - band * .8), c * mix(vec3(1.), uInA * 1.6, .35), motif * .7);
      c *= .97 + .06 * inN(q * .3);`,
    wains: `${BOARDS('0.22', '0.1')}`,
  },
  gym: {
    floor: `${SLAB('1.5', '1.5', '0.', '0.1', '0.72')}
      float n = inN2(p * .2 + hs);
      float vein = 1. - smoothstep(0., .06, abs(sin((p.x * .8 + p.y * 1.1) * 2.5 + n * 9. + hs * 6.)));
      c *= (1. - vein * .08) * (.97 + .06 * inN(p * .5));
      float chk = mod(id.x + id.y, 2.); c *= mix(.93, 1.03, chk);
      // inlaid border
      float b1 = step(.45, e) * step(e, .85), b2 = inLine(e - .98, .03);
      c = mix(c, uInA * (.9 + .15 * hs), b1 * .85); c = mix(c, uInB, b2);
      c = mix(c, uInD * 1.1, step(e, .45) * .6);
      inGloss = 1.2 * smoothstep(.02, .06, d);`,
    wall: `${BRICK('1.6', '0.8', '0.1', '0.78', '0.08')}
      c *= inTexW(q * .5);
      float band = step(H - 1.25, q.y) * step(q.y, H - .95);
      c = mix(c, uInA, band * .9);
      c = mix(c, uInB, inLine(q.y - (H - 1.32), .025));`,
    wains: `${BRICK('1.2', '0.6', '0.14', '0.6', '0.14')} c *= inTexW(q * .6);`,
  },
  ship: {
    floor: `${PLANK('0.3', '3.6', '0.16')}
      c = mix(c, vec3(.08, .05, .035), (1. - smoothstep(.004, .012 + fwidth(d), ed.y)) * .55);
      vec2 nail = vec2(ed.x - .08, abs(f.y - .5) * .3 - .08);
      c *= 1. - .35 * (1. - smoothstep(.008, .016, length(nail)));
      c *= mix(.75, 1., smoothstep(.3, .34, e)); inGloss = 1.;`,
    wall: `
      float g = q.y / .28; float f = fract(g);
      c *= .95 + .06 * f; c *= mix(.84, 1., smoothstep(0., .08, min(f, 1. - f)));
      float seam = abs(fract(q.x / 2.4) - .5) * 2.4;
      c *= 1. - .12 * inLine(1.2 - seam, .012);
      vec2 rv = vec2(1.2 - seam - .08, (fract(q.y / .28) - .5) * .28);
      c *= 1. - .18 * (1. - smoothstep(.012, .022, length(rv)));
      inGloss = .25;`,
    wains: `${BOARDS('0.16', '0.16')} inGloss = .5;`,
  },
  hideout: {
    floor: `${SLAB('2.', '2.', '0.', '0.16', '0.45')}
      vec2 t = fract(p * 5.) - .5; float alt = mod(floor(p.x * 5.) + floor(p.y * 5.), 2.);
      vec2 r = alt > .5 ? vec2(t.x + t.y, t.x - t.y) : vec2(t.x - t.y, t.x + t.y);
      float tread = (1. - smoothstep(.08, .14, abs(r.x))) * (1. - smoothstep(.3, .4, abs(r.y))) * step(.5, hs);
      float fade = 1. - smoothstep(.02, .06, fwidth(p.x));
      c *= 1. + tread * .16 * fade;
      vec2 bolt = ed - .12; c *= 1. + .3 * (1. - smoothstep(.025, .04, length(bolt)));
      c *= .7 + .3 * inN(p * .12);
      float grate = step(hs, .18) * step(.3, d);
      float sl = step(.5, fract(p.y * 7.));
      c = mix(c, mix(vec3(.02, .02, .03), c * 1.2, mix(.5, sl, fade)), grate);
      inGlowC = uInA * .5; inGlow = grate * (1. - sl) * .5 * fade;
      float hz = step(.12, e) * step(e, .42) * step(.5, fract((p.x + p.y) * 1.4));
      c = mix(c, uInB * .8, hz * .75);
      float gl = inLine(e - .62, .025) * (.6 + .4 * sin((p.x + p.y) * .8 - uTime * 2.)); if (gl > 0.) { inGlowC = uInA * 1.6; inGlow = gl; }
      inGloss = .9;`,
    wall: `${BRICK('2.', '1.4', '0.14', '0.5', '0.12')}
      vec2 bolt = ed - .1; c *= 1. + .35 * (1. - smoothstep(.02, .035, length(bolt)));
      float inner = inLine(d - .22, .012); c *= 1. - inner * .25;
      c *= .88 + .2 * inN(vec2(q.x * .4, q.y * .08));
      inGloss = .35;`,
    wains: `
      float rib = abs(fract(q.x * 4.) - .5); c *= .75 + .4 * smoothstep(.1, .35, rib);
      float hz = step(.08, q.y) * step(q.y, .3);
      c = mix(c, mix(vec3(.03), uInB * .8, step(.5, fract((q.x + q.y) * 1.6))), hz);
      inGloss = .4;`,
  },
  tower: {
    floor: `${SLAB('1.3', '1.0', '0.5', '0.24', '0.5')}
      c *= inTex(p * .45 + hs, 4.);
      float cr = abs(inN2(p * .18 + hs * 3.) - .5);
      c *= 1. - .3 * (1. - smoothstep(.0, .012, cr)) * step(.6, hs);
      c = mix(c, c * vec3(.8, .78, 1.05), smoothstep(.4, .7, inN(p * .07)));
      float moss = (1. - smoothstep(.0, 1.2, e + (inN(p * .4) - .5) * 1.2));
      c = mix(c, c * vec3(.75, .7, .95), moss * .6);
      float ring = inLine(e - .7, .02) * step(.3, fract((p.x - p.y) * .7));
      inGlowC = uInA; inGlow = ring * .35 * (.6 + .4 * sin(uTime + p.x * .3));
      inGloss = .35;`,
    wall: `${BRICK('1.1', '0.55', '0.26', '0.5', '0.16')}
      c *= inTexW(q * .5 + hs);
      float stain = smoothstep(.45, .8, inN(vec2(q.x * .25, q.y * .05)));
      c *= 1. - stain * .22;
      c = mix(c, c * vec3(.85, .8, 1.1), smoothstep(H * .5, H, q.y));`,
    wains: `${BRICK('0.8', '0.5', '0.2', '0.5', '0.16')} c *= inTexW(q * .7);`,
  },
  office: {
    floor: `${SLAB('1.2', '1.2', '0.', '0.06', '0.8')}
      float sp = texture2D(uNoise, p * 1.7).a; c *= .97 + .06 * sp;
      float n = inN2(p * .15 + hs);
      c *= 1. - .05 * (1. - smoothstep(0., .05, abs(sin((p.x + p.y) * 2. + n * 8.))));
      // carpet inset away from the walls
      float cp = smoothstep(1.6, 1.63, e);
      vec2 cg = fract(p / .6); float dir = mod(floor(p.x / .6) + floor(p.y / .6), 2.);
      float weave = .5 + .5 * sin((dir > .5 ? cg.x : cg.y) * 60.);
      vec3 carpet = mix(uInA, vec3(dot(uInA, vec3(.33))), .3) * .75 * (.9 + .1 * dir + .05 * weave * (1. - smoothstep(.01, .04, fwidth(p.x))));
      vec2 cq = abs(fract(p / 2.4) - .5) * 2.4; carpet = mix(carpet, carpet * 1.5, inLine(max(cq.x, cq.y) - 1.1, .02) * .6);
      c = mix(c, carpet * (.95 + .1 * sp), cp * .9);
      c = mix(c, uInB, inLine(e - 1.6, .03));
      c = mix(c, uInA * .8, inLine(e - .5, .05) * .8);
      inGloss = 1.4 * (1. - cp);`,
    wall: `
      vec2 g = q / vec2(1.5, 3.); vec2 f = fract(g); vec2 ed = min(f, 1. - f) * vec2(1.5, 3.);
      c *= mix(.86, 1., smoothstep(.005, .02 + fwidth(q.x), min(ed.x, ed.y)));
      c *= .98 + .04 * hdHash(floor(g));
      float band = step(1.05, q.y) * step(q.y, 1.3);
      c = mix(c, uInA, band); c = mix(c, uInB, inLine(q.y - 1.38, .02));
      inGloss = .3;`,
    wains: `float s = abs(fract(q.x / .75) - .5) * .75; c *= mix(.8, 1., smoothstep(.0, .015, .375 - s)); inGloss = .4;`,
  },
  mansion: {
    floor: `
      // herringbone-like basket parquet
      vec2 rp = mat2(.7071, -.7071, .7071, .7071) * p;
      vec2 g = rp / 1.2; vec2 id = floor(g), f = fract(g); float dir = mod(id.x + id.y, 2.);
      vec2 l = dir > .5 ? f : f.yx;
      float b = floor(l.y * 4.), bf = fract(l.y * 4.); float hs = hdHash(id * 1.3 + b);
      float d = min(min(bf, 1. - bf) * .3, min(l.x, 1. - l.x) * 1.2);
      c *= (.86 + .24 * hs) * inTex(vec2(l.x * .6 + hs * 3., l.y + hs), 1.);
      c *= mix(.62, 1., smoothstep(.004, .02 + fwidth(d), d));
      float dust = smoothstep(.45, .75, inN(p * .1)) * .5 + (1. - smoothstep(0., 1.4, e)) * .4;
      c = mix(c, vec3(dot(c, vec3(.4))) * 1.3 + .02, clamp(dust, 0., .6));
      c *= mix(.7, 1., smoothstep(.35, .4, e));
      inGloss = .7 * (1. - clamp(dust, 0., 1.));`,
    wall: `
      // damask
      vec2 g = vec2(q.x * 1.3, q.y * 1.0); g.y += mod(floor(g.x), 2.) * .5;
      vec2 f = abs(fract(g) - .5);
      float ogee = abs(f.x - (.32 * cos(f.y * 3.1416) * (.8 + .2 * cos(f.y * 12.))));
      float m = inLine(ogee, .025);
      float a = atan(f.y, f.x + 1e-5);
      m = max(m, 1. - smoothstep(.13, .15, length(f * vec2(1.3, 1.)) - .04 * cos(a * 6.)));
      m = max(m, inLine(length(f * vec2(1.3, 1.)) - .24, .012));
      c = mix(c * .92, mix(c, uInB, .35) * 1.12, m * .8);
      // peeling paper and damp
      float n = inN(q * .22 + 3.1) * .7 + inN2(q * .8) * .3;
      float peel = smoothstep(.66, .68, n), rim = smoothstep(.63, .66, n) - peel;
      c = mix(c, vec3(.32, .28, .24) * (.8 + .3 * inN(q * 2.)), peel * .85);
      c *= 1. - rim * .35;
      c *= 1. - .25 * smoothstep(.5, .8, inN(vec2(q.x * .3, q.y * .06)));`,
    wains: `${BOARDS('0.5', '0.12')} inGloss = .3;`,
  },
};
