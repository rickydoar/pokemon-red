import * as THREE from 'three';
import { toon } from '../../../../../hd/shared.js';
import { Kit, rgb } from '../../../../../hd/town/kit.js';

// One material for every tower of Saffron. Window grids, lit rooms, shopfronts and roller shutters
// are painted in the shader, so a whole block of towers costs a few thousand triangles.
// aS = (style, 0, accent, seed). Window styles take uv in bays and floors; the rest in metres.

export const ST = {
  stone: 0, deco: 1, curtain: 2, ribbon: 3, classic: 4, tokyo: 5, shop: 6, metal: 7, glow: 8, roof: 9,
  shed: 10, alley: 11, lobby: 12, arch: 13, lattice: 14, leaf: 15, flat: 16, glass: 17, tile: 18, fin: 19,
};
/** Bay width and floor height in metres for each window style. */
const CELL = { 1: [2.2, 3.4], 2: [1.8, 3.5], 3: [2.6, 3.4], 4: [2.8, 3.4], 5: [3.6, 3.2], 6: [4.4, 4.6], 11: [4, 3.4], 12: [3.6, 4.6], 13: [2.6, 3.6], 14: [3.2, 3.4], 19: [1.3, 3.5] };
export const cellOf = (s) => CELL[s] || [3, 3.4];

/** 0 while Team Rocket holds the city, 1 once it is free. */
export const uFree = { value: 0 };

const HEAD = /* glsl */`
varying vec4 vS; varying vec2 vT; uniform float uFree;
float sfBox(vec2 f, vec4 b, vec2 aa){ vec2 a = smoothstep(b.xy - aa, b.xy + aa, f) * (1. - smoothstep(b.zw - aa, b.zw + aa, f)); return a.x * a.y; }
float sfBand(float x, float a, float b, float aa){ return smoothstep(a - aa, a + aa, x) * (1. - smoothstep(b - aa, b + aa, x)); }
vec3 sfAccent(float i){
  i = mod(floor(i + .5), 6.);
  if (i < .5) return vec3(.62, .36, .08);   // brass
  if (i < 1.5) return vec3(.10, .30, .27);  // verdigris
  if (i < 2.5) return vec3(.20, .11, .07);  // bronze
  if (i < 3.5) return vec3(.55, .17, .08);  // terracotta
  if (i < 4.5) return vec3(.12, .17, .30);  // slate blue
  return vec3(.80, .52, .12);               // gold
}
vec3 sfShopCol(float h){
  float i = floor(h * 7.);
  if (i < 1.) return vec3(.62, .12, .08);
  if (i < 2.) return vec3(.08, .32, .26);
  if (i < 3.) return vec3(.12, .22, .50);
  if (i < 4.) return vec3(.80, .42, .06);
  if (i < 5.) return vec3(.36, .14, .36);
  if (i < 6.) return vec3(.22, .13, .08);
  return vec3(.70, .26, .30);
}
`;

const FRAG = /* glsl */`
  // snapped, since interpolation noise would scramble every hash
  float st = floor(vS.x + .5), acc = floor(vS.z + .5), seed = floor(vS.w * 64. + .5) / 64.;
  vec3 alb = diffuseColor.rgb;
  vec2 q = vT, fw = fwidth(q), aa = clamp(fw * .75, vec2(.002), vec2(.25));
  float lod = smoothstep(.12, .45, max(fw.x, fw.y));
  vec2 wp = vec2(vHdW.x + vHdW.z, vHdW.y);
  vec4 nz = texture2D(uNoise, wp * .035 + vHdW.z * .01);
  vec3 A = sfAccent(acc);
  float win = 0., lit = 0., metal = 0., emit = 0., glassy = 0., cover = 0.;
  vec3 ecol = vec3(0.);
  vec2 f = fract(q), id = floor(q), wf = f;
  vec3 c = alb;
  float h1 = hdHash(mod(id, 97.) + floor(seed * 50.) * 1.37), h2 = hdHash(floor(id / vec2(3., 1.)) + floor(seed * 40.) + 3.), h3 = hdHash(vec2(id.y, floor(seed * 30.)));
  float litK = mix(.08, .2, uFree);
  float on = step(h1 * .4 + h2 * .6, litK + (h3 - .5) * .2);
  vec3 warm = mix(vec3(1.35, .85, .40), vec3(1.2, 1.02, .72), step(.7, fract(h1 * 7.3)));

  if (st < .5) {
    // dressed stone courses
    vec2 g = q / vec2(1.6, .8); g.x += mod(floor(g.y), 2.) * .5;
    vec2 e = abs(fract(g) - .5) * vec2(1.6, .8);
    float d = min(.8 - e.x, .4 - e.y), k = 1. - smoothstep(.04, .2, max(fw.x, fw.y));
    c *= mix(1., (.95 + .1 * hdHash(floor(g) + seed)) * mix(.82, 1., smoothstep(.0, .03 + fw.x, d)), k);
  } else if (st < 1.5) {
    // art deco: tall recessed bays between stone piers, chevron spandrels
    float bay = sfBand(f.x, .2, .8, aa.x);
    win = sfBox(f, vec4(.24, .26, .76, .94), aa);
    float ch = abs(f.x - .5) * 1.2 + f.y;
    vec3 sp = mix(mix(A, alb, .25) * .8, mix(A, alb, .25) * 1.05, sfBand(fract(ch * 5.), .35, .6, .12) * (1. - lod));
    c = mix(alb, sp, bay);
    c *= 1. - .25 * sfBand(f.x, .2, .27, aa.x) - .2 * sfBand(f.y, .94, 1., aa.y) * bay;
    c *= mix(1., .9, sfBand(abs(f.x - .5), .42, .45, aa.x));
    win *= 1. - sfBand(f.x, .485, .515, aa.x) * (1. - lod);
    wf = (f - vec2(.24, .26)) / vec2(.52, .68); cover = .36;
  } else if (st < 2.5) {
    // curtain wall
    win = sfBox(f, vec4(.04, .16, .96, .97), aa);
    c = mix(A * .8, alb * .7, .35);
    c = mix(c, alb, sfBand(f.x, .0, .05, aa.x) * .8);
    glassy = 1.; cover = .75; wf = f;
    on = step(h2 * .85 + h1 * .15, litK * .6 + (h3 - .5) * .2);
  } else if (st < 3.5) {
    // streamline ribbons
    win = sfBox(f, vec4(.03, .34, .97, .8), aa);
    c = alb * (1. - .12 * sfBand(f.y, .12, .16, aa.y));
    c = mix(c, A, sfBand(f.y, .84, .9, aa.y));
    c *= 1. - .3 * sfBand(f.y, .28, .34, aa.y);
    wf = vec2(f.x, (f.y - .34) / .46); cover = .43;
  } else if (st < 4.5) {
    // punched windows with sills and lintels
    win = sfBox(f, vec4(.25, .28, .75, .82), aa);
    float frame = sfBox(f, vec4(.2, .24, .8, .88), aa);
    c = mix(alb * .97, alb * 1.12, frame);
    c = mix(c, alb * 1.2, sfBox(f, vec4(.16, .2, .84, .27), aa));
    c *= 1. - .3 * sfBox(f, vec4(.2, .13, .8, .2), aa);
    c = mix(c, A, sfBox(f, vec4(.45, .82, .55, .92), aa));
    win *= 1. - max(sfBand(f.x, .485, .515, aa.x), sfBand(f.y, .6, .63, aa.y)) * (1. - lod);
    wf = (f - vec2(.25, .28)) / vec2(.5, .54); cover = .27;
  } else if (st < 5.5) {
    // Tokyo apartments: wide openings behind balcony rails
    win = sfBox(f, vec4(.1, .12, .9, .84), aa);
    c = alb * (1. - .35 * sfBand(f.y, .84, .95, aa.y) * sfBand(f.x, .06, .94, aa.x));
    c = mix(c, alb * .62, sfBox(f, vec4(.06, .1, .94, .9), aa));
    win *= 1. - sfBand(f.x, .49, .51, aa.x) * (1. - lod);
    float rail = sfBox(f, vec4(.05, .1, .95, .38), aa);
    float bars = mix(sfBand(fract(f.x * 14.), .0, .45, .15), .5, lod);
    float solid = step(.5, fract(seed * 3.7));
    float rm = rail * mix(max(bars, sfBand(f.y, .35, .38, aa.y)), 1., solid);
    win *= 1. - rm;
    c = mix(c, mix(A, alb * 1.08, .55), rm);
    c = mix(c, alb * 1.15, sfBand(f.y, .02, .1, aa.y));
    // the odd air conditioner
    float ac = sfBox(f, vec4(.68, .12, .86, .3), aa) * step(.6, h1) * (1. - lod);
    win *= 1. - ac; c = mix(c, vec3(.62, .6, .56), ac);
    wf = (f - vec2(.1, .12)) / vec2(.8, .72); cover = .42;
  } else if (st < 6.5) {
    // shopfronts: open and glowing once free, shuttered under occupation
    float hs = hdHash(vec2(mod(id.x, 61.), seed * 64.));
    vec3 sc = sfShopCol(hs);
    float open = sfBox(f, vec4(.08, .0, .92, .74), aa);
    float fascia = sfBox(f, vec4(.05, .78, .95, .95), aa);
    c = alb * .95;
    c = mix(c, sc, fascia);
    float txt = sfBox(f, vec4(.08, .805, .92, .925), aa) - sfBox(f, vec4(.09, .815, .91, .915), aa);
    vec2 em = (f - vec2(.5, .865)) * vec2(4.4, 4.6);
    txt = max(txt, 1. - smoothstep(.16, .2, abs(em.x) + abs(em.y)));
    txt = max(txt, sfBox(f, vec4(.25, .86, .43, .87), aa) + sfBox(f, vec4(.57, .86, .75, .87), aa));
    c = mix(c, vec3(.85, .66, .36), clamp(txt, 0., 1.) * .8 * (1. - lod));
    float pane = sfBox(f, vec4(.11, .12, .89, .7), aa);
    float door = sfBox(f, vec4(.62, .0, .86, .62), aa);
    float gl = max(pane, door) * (1. - sfBand(f.x, .595, .62, aa.x)) * (1. - sfBand(f.y, .58, .6, aa.y) * (1. - door));
    vec3 frameC = mix(sc * .6, vec3(.12, .08, .05), .4);
    // interior with shelves of goods
    vec2 g = (f - vec2(.11, .12)) / vec2(.78, .58);
    vec3 inside = mix(vec3(.62, .36, .18), vec3(1.15, .82, .48), smoothstep(.1, .9, g.y));
    inside *= .8 + .3 * (1. - abs(g.x - .5) * 2.);
    float kind = fract(hs * 7.7);
    if (kind < .5) {
      // shelves
      vec2 sh = vec2(g.x * 7., g.y * 3.);
      float gh = hdHash(floor(sh) + floor(hs * 60.));
      float goods = sfBox(fract(sh), vec4(.2, .1, .8, .4 + gh * .35), vec2(.06)) * step(g.y, .67) * step(.2, gh);
      inside = mix(inside, mix(sfShopCol(fract(gh * 5.3 + hs)), vec3(.8, .6, .4), .35) * 1.1, goods * .7 * (1. - lod));
      inside *= 1. - .45 * sfBand(fract(sh.y), .0, .1, .03) * step(g.y, .67);
    } else {
      // a few display pieces on plinths
      vec2 sh = vec2(g.x * 3., g.y);
      float gh = hdHash(vec2(floor(sh.x), floor(hs * 60.)));
      vec2 e = fract(sh) - vec2(.5, 0.);
      float plinth = sfBox(e, vec4(-.28, -.1, .28, .18 + gh * .15), vec2(.02));
      float piece = 1. - smoothstep(.13, .16, length((e - vec2(0., .34 + gh * .15)) * vec2(1., 1.6)));
      inside = mix(inside, vec3(.95, .85, .7), plinth * .7);
      inside = mix(inside, sfShopCol(fract(gh * 3.1 + hs)) * 1.3, piece * .85);
    }
    inside = mix(inside, vec3(1.8, 1.4, .85), (1. - smoothstep(.03, .06, length((vec2(fract(g.x * 3.), g.y) - vec2(.5, .86)) * vec2(1., 1.4)))) * (1. - lod));
    inside = mix(inside, inside * .6, door);
    float shut = step(uFree, .15 + hs * .8);
    float slat = mix(.75 + .3 * smoothstep(.2, .8, fract(f.y * 26.)), .9, lod);
    vec3 shutter = mix(vec3(.30, .30, .33), vec3(.40, .37, .33), fract(hs * 3.)) * slat;
    // hazard tape across some shutters
    float tape = sfBand(abs(f.y - .38 - (f.x - .5) * .25 * (hs > .5 ? 1. : -1.)), -1., .035, aa.y) * step(.45, fract(hs * 11.));
    shutter = mix(shutter, mix(vec3(.05), vec3(.75, .08, .05), step(.5, fract(f.x * 8. + f.y * 8.))), tape);
    c = mix(c, frameC, open);
    c = mix(c, shutter, pane * shut + door * shut * (1. - pane));
    win = gl * (1. - shut); lit = win; ecol = inside; glassy = 2.;
    wf = g; cover = .5;
  } else if (st < 7.5) {
    metal = 1.;
  } else if (st < 8.5) {
    emit = 1.;
  } else if (st < 9.5) {
    vec2 g = fract(q / 3.);
    c *= .9 + .12 * nz.g - .08 * step(.96, max(g.x, g.y));
  } else if (st < 10.5) {
    // corrugated warehouse cladding with a clerestory
    float k = 1. - smoothstep(.05, .25, fw.x);
    c *= mix(1., .92 + .1 * sin(q.x * 14.), k);
    c *= 1. - .2 * sfBand(fract(q.x / 6.), .0, .03, fw.x / 6.);
    vec2 g = vec2(q.x / 3., q.y / 6.);
    win = sfBox(fract(g), vec4(.1, .62, .9, .82), aa / vec2(3., 6.)) * step(q.y, 6.);
    win *= 1. - sfBand(fract(g.x * 4.), .0, .08, .04) * k;
    id = floor(g); h1 = hdHash(id + 3.); h2 = h1; on = step(h1, .3); wf = (fract(g) - vec2(.1, .62)) / vec2(.8, .2); lod = 0.;
  } else if (st < 11.5) {
    // back walls: sparse small windows and drainpipes
    win = sfBox(f, vec4(.35, .4, .65, .75), aa) * step(.35, h1);
    c *= 1. - .25 * sfBand(f.x, .05, .09, aa.x);
    c *= .92 + .1 * nz.r;
    wf = (f - vec2(.35, .4)) / vec2(.3, .35); cover = .07;
  } else if (st < 12.5) {
    // grand lobby glazing
    float pane = sfBox(f, vec4(.12, .0, .88, .86), aa);
    float bars = max(sfBand(fract(f.x * 4.), .0, .07, aa.x * 4.), sfBand(f.y, .62, .65, aa.y));
    c = mix(alb, A, sfBox(f, vec4(.09, .0, .91, .9), aa));
    win = pane * (1. - bars * (1. - lod));
    lit = win; ecol = mix(vec3(.9, .55, .25), vec3(1.5, 1.1, .6), f.y) * mix(.45, 1., uFree); glassy = 2.;
    wf = f; cover = .6;
  } else if (st < 13.5) {
    // arched windows
    vec2 p = vec2((f.x - .5) * 2.6, (f.y - .62) * 3.6);
    float arch = f.y < .62 ? sfBox(f, vec4(.24, .18, .76, .7), aa) : 1. - smoothstep(.676 - .03, .676 + .03 + fw.x * 2.6, length(p));
    float ring = f.y < .62 ? sfBox(f, vec4(.18, .14, .82, .7), aa) : 1. - smoothstep(.83, .87 + fw.x * 2.6, length(p));
    c = mix(alb, alb * 1.15, ring);
    c = mix(c, A, sfBand(f.y, .04, .1, aa.y));
    win = arch * (1. - sfBand(f.x, .485, .515, aa.x) * (1. - lod));
    wf = (f - vec2(.24, .18)) / vec2(.52, .63); cover = .3;
  } else if (st < 14.5) {
    // diamond lattice over glass
    vec2 g = vec2(q.x + q.y, q.x - q.y);
    vec2 e = abs(fract(g) - .5);
    float m = max(e.x, e.y), w = clamp(max(fw.x, fw.y) * 1.2, .005, .3);
    win = 1. - smoothstep(.43 - w, .43 + w, m);
    id = floor(g); on = step(hdHash(floor(id / 2.) + seed * 4.), litK * .5);
    c = alb * 1.05; glassy = 1.; cover = .7; wf = fract(g);
  } else if (st < 15.5) {
    c *= .75 + .5 * texture2D(uNoise, wp * .6 + vHdW.z * .3).a;
  } else if (st < 16.5) {
    c = alb;
  } else if (st < 17.5) {
    win = 1.; glassy = 1.; wf = vec2(.5, fract(q.y * .1)); on = 0.; cover = 1.; lod = 0.;
  } else if (st < 18.5) {
    // small ceramic tiles
    vec2 g = q / vec2(.6, .3); g.x += mod(floor(g.y), 2.) * .5;
    float k = 1. - smoothstep(.03, .12, max(fw.x, fw.y));
    c *= mix(1., .92 + .14 * hdHash(floor(g)), k);
  } else {
    // dense vertical fins over glass
    win = sfBox(f, vec4(.3, .06, .85, .97), aa);
    c = mix(alb, alb * .6, sfBand(f.x, .3, .85, aa.x));
    c *= 1. + .15 * sfBand(f.x, .0, .12, aa.x);
    glassy = 1.; cover = .5; wf = f;
    on = step(h2 * .85 + h1 * .15, litK * .6 + (h3 - .5) * .2);
  }
  if (glassy < 1.5 && win > 0.) {
    lit = win * on;
    vec2 w = clamp(wf, 0., 1.);
    float blind = step(1. - fract(h2 * 13.) * .5, w.y) * step(.6, fract(h2 * 3.1));
    ecol = warm * (.65 + .5 * smoothstep(0., 1., w.y)) * (1. - blind * .45);
    ecol *= .8 + .4 * fract(h2 * 5.);
  }
  if (cover > 0. && lod > 0.) {
    // far away, settle to the average so the grid does not shimmer
    float avgLit = glassy > 1.5 ? (st < 6.5 ? uFree : 1.) : litK;
    win = mix(win, cover * (st > 5.5 && st < 6.5 ? uFree : 1.), lod);
    lit = mix(lit, cover * avgLit, lod);
    c = mix(c, alb * .9, lod * .7);
    if (glassy < 1.5) ecol = mix(ecol, vec3(1.4, .95, .45), lod);
    else ecol = mix(ecol, vec3(.9, .62, .36), lod);
  }
  c *= .94 + .12 * nz.r;
  diffuseColor.rgb = c;
`;

const OUT = /* glsl */`
  vec3 Vw = normalize(cameraPosition - vHdW);
  vec3 Nw = transformDirectionByInverseViewMatrix(normal, viewMatrix);
  float fr = 1. - max(dot(Nw, Vw), 0.);
  // warm bounce between the towers keeps shaded walls golden
  outgoingLight += diffuseColor.rgb * vec3(.10, .075, .05) * (1. - hdLit) * (1. - abs(Nw.y) * .6) * mix(.5, 1., uFree);
  if (win > .001) {
    vec3 R = reflect(-Vw, Nw);
    float jit = (fract(h1 * 5.7) - .5) * .25 * (1. - lod);
    float hy = R.y + jit + vHdW.y * .006;
    vec3 deep = mix(vec3(.06, .10, .17), vec3(.10, .09, .08), fract(seed * 1.9) * .6);
    vec3 sky = mix(uSkyHorizon * .85, uSkyZenith * .9 + .05, smoothstep(.05, .7, hy));
    vec3 g = mix(deep, sky, .22 + .5 * smoothstep(-.3, .5, hy) + fr * .25);
    if (glassy > .5 && glassy < 1.5) g = mix(g, g * (alb * 1.6 + .25), .55);
    // painted diagonal glints
    float dg = (wp.x * .7 + wp.y) * .09 + (Vw.x + Vw.z) * .4;
    float gl = sfBand(fract(dg), .5, .6, .02) + sfBand(fract(dg), .66, .69, .015);
    g += gl * vec3(.10, .11, .12) * (.5 + hdLit * .5);
    g *= .7 + .4 * hdLit + .15;
    g *= .85 + .3 * clamp(wf.y, 0., 1.);
    float s = pow(max(dot(R, uSunDir), 0.), 40.);
    g += uSunCol * smoothstep(.3, .7, s) * .6 * hdShadow * step(.5, glassy);
    float lk = glassy > 1.5 ? .78 : mix(.9, .6, hdLit);
    vec3 w = mix(g, ecol, clamp(lit / max(win, .001), 0., 1.) * lk);
    outgoingLight = mix(outgoingLight, w, win);
  }
  if (metal > .5) {
    vec3 H = normalize(Vw + uSunDir), R = reflect(-Vw, Nw);
    float s = pow(max(dot(Nw, H), 0.), 24.);
    float sheen = .5 + .5 * sin(wp.y * .8 + wp.x * .35 + Vw.x * 2.);
    outgoingLight = outgoingLight * (.85 + .3 * sheen) + diffuseColor.rgb * (.18 + .25 * smoothstep(-.2, .6, R.y));
    outgoingLight += (diffuseColor.rgb * .8 + .25) * smoothstep(.25, .6, s) * .6 * hdShadow + diffuseColor.rgb * fr * fr * .3;
  }
  if (emit > .5) outgoingLight = alb * (1.5 + .5 * (1. - fr)) * (acc > .5 ? mix(.35, 1.1, uFree) : 1.);
`;

let mat;
export function facadeMat() {
  return (mat ||= toon({
    vertexColors: true, key: 'saffron-facade', soft: 0.16, ramp: 0.02, amb: 1.12, rim: 0.08,
    uniforms: { uFree },
    vhead: 'attribute vec4 aS; varying vec4 vS; varying vec2 vT;',
    vert: 'vS = aS; vT = uv;',
    fhead: HEAD, frag: FRAG, outc: OUT,
  }));
}

// ---------------- plans ----------------
// A plan is a closed outline [[x, z], ...]. Normals point outward whichever way it winds.

export const rectPlan = (hw, hd, cx = 0, cz = 0) => [[cx - hw, cz + hd], [cx + hw, cz + hd], [cx + hw, cz - hd], [cx - hw, cz - hd]];
export const chamferPlan = (hw, hd, c, cx = 0, cz = 0) => [[-hw + c, hd], [hw - c, hd], [hw, hd - c], [hw, -hd + c], [hw - c, -hd], [-hw + c, -hd], [-hw, -hd + c], [-hw, hd - c]].map(([x, z]) => [x + cx, z + cz]);
export function roundPlan(hw, hd, r, n = 4, cx = 0, cz = 0) {
  const out = [];
  for (const [sx, sz, a0] of [[1, 1, 0], [1, -1, -1], [-1, -1, -2], [-1, 1, -3]]) {
    for (let i = 0; i <= n; i++) { const a = (a0 + 1 - i / n) * Math.PI / 2; out.push([cx + sx * (hw - r) + Math.cos(a) * r, cz + sz * (hd - r) + Math.sin(a) * r]); }
  }
  out.smooth = true; return out;
}
export function ngonPlan(r, n, a0 = 0, cx = 0, cz = 0, smooth = false) {
  const out = Array.from({ length: n }, (_, i) => { const a = a0 - (i / n) * Math.PI * 2; return [cx + Math.cos(a) * r, cz + Math.sin(a) * r]; });
  out.smooth = smooth; return out;
}
/** Notched art-deco plan: each corner steps inward twice. */
export function notchPlan(hw, hd, s, cx = 0, cz = 0) {
  const q = [[hw - 2 * s, hd], [hw - 2 * s, hd - s], [hw - s, hd - s], [hw - s, hd - 2 * s], [hw, hd - 2 * s]];
  const out = [];
  for (const p of q) out.push([p[0], p[1]]);
  for (let i = 4; i >= 0; i--) out.push([q[i][0], -q[i][1]]);
  for (const p of q) out.push([-p[0], -p[1]]);
  for (let i = 4; i >= 0; i--) out.push([-q[i][0], q[i][1]]);
  return out.map(([x, z]) => [x + cx, z + cz]);
}
const centre = (P) => { let x = 0, z = 0; for (const p of P) { x += p[0]; z += p[1]; } return [x / P.length, z / P.length]; };
const area2 = (P) => { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return a; };
/** Outward normal of edge i. */
function edgeN(P, i, sg) { const p = P[i], q = P[(i + 1) % P.length], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1; return [(dz / l) * sg, (-dx / l) * sg, l]; }
/** Plan grown outward by d. */
export function grow(P, d) {
  const sg = area2(P) > 0 ? 1 : -1, n = P.length;
  const out = P.map((p, i) => {
    const a = edgeN(P, (i + n - 1) % n, sg), b = edgeN(P, i, sg);
    let x = a[0] + b[0], z = a[1] + b[1]; const l = Math.hypot(x, z) || 1; x /= l; z /= l;
    const k = d / Math.max(0.5, x * a[0] + z * a[1]);
    return [p[0] + x * k, p[1] + z * k];
  });
  out.smooth = P.smooth; return out;
}
export function scalePlan(P, k, c = centre(P)) { const o = P.map(([x, z]) => [c[0] + (x - c[0]) * k, c[1] + (z - c[1]) * k]); o.smooth = P.smooth; return o; }

/** Kit that writes facade geometry. */
export class FKit extends Kit {
  constructor(seed = 3) { super(seed); this.detail = []; }
  /** Selects a surface. */
  s(style, col, acc = 0, seed = this.seed ?? 0.5) { this.c = rgb(col); this.layer = style; this.sway = 0; this.fx = acc; this.phase = Math.round(seed * 64) / 64; this.us = 1; this.uo = this.vo = 0; this.k = 1; return this; }
  /** Marks geometry built by fn as near-only detail. */
  fine(fn) { const a = this.ni; fn(); if (this.ni > a) this.detail.push(a, this.ni); }

  /** Walls around a plan from y0 to y1. o: { top: plan at y1, k0, k1, skip(i, nx, nz, mx, mz), style(i) } */
  walls(P, y0, y1, o = {}) {
    const n = P.length, sg = (area2(P) > 0 ? 1 : -1) * (o.inward ? -1 : 1), T = o.top || P, k0 = o.k0 ?? 1, k1 = o.k1 ?? 1;
    const st = this.layer, cell = CELL[st];
    const floors = cell ? Math.max(1, Math.round((y1 - y0) / (o.floor || cell[1]))) : 0;
    const v0 = cell ? 0 : y0, v1 = cell ? floors : y1;
    const E = P.map((_, i) => edgeN(P, i, sg));
    let run = 0, total = 0; for (const e of E) total += e[2];
    const wrapN = cell ? Math.max(1, Math.round(total / (o.bay || cell[0]))) : 0;
    const vn = (i) => { const a = E[(i + n - 1) % n], b = E[i % n]; return [a[0] + b[0], a[1] + b[1]]; };
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, [nx, nz, l] = E[i], p = P[i], q = P[j], tp = T[i], tq = T[j];
      let u0, u1;
      if (P.smooth && cell) { u0 = (run / total) * wrapN; u1 = ((run + l) / total) * wrapN; }
      else if (cell) { const b = Math.round(l / (o.bay || cell[0])); u0 = i * 7; u1 = u0 + Math.max(1, b); }
      else { u0 = run; u1 = run + l; }
      run += l;
      if (l < 0.01) continue;
      if (o.skip && o.skip(i, nx, nz, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2)) continue;
      const keep = this.layer;
      if (cell && !P.smooth && l < (o.bay || cell[0]) * 0.55) { this.layer = ST.flat; }
      let w0 = v0, w1 = v1;
      if (o.style) {
        const s2 = o.style(i, nx, nz, l);
        if (s2 !== undefined && s2 !== keep) {
          this.layer = s2; const c2 = CELL[s2];
          if (c2) { u0 = i * 7; u1 = u0 + Math.max(1, Math.round(l / c2[0])); w0 = 0; w1 = Math.max(1, Math.round((y1 - y0) / c2[1])); } else { u0 = run - l; u1 = run; w0 = y0; w1 = y1; }
        }
      }
      let ny = 0;
      if (o.top) { const inset = (p[0] - tp[0]) * nx + (p[1] - tp[1]) * nz; ny = inset / (y1 - y0); }
      const na = P.smooth ? vn(i) : [nx, nz], nb = P.smooth ? vn(j) : [nx, nz];
      const a = this.v(p[0], y0, p[1], na[0], ny, na[1], u0, w0, k0), b = this.v(q[0], y0, q[1], nb[0], ny, nb[1], u1, w0, k0);
      const c = this.v(tq[0], y1, tq[1], nb[0], ny, nb[1], u1, w1, k1), d = this.v(tp[0], y1, tp[1], na[0], ny, na[1], u0, w1, k1);
      this.quad(a, b, c, d);
      this.layer = keep;
    }
    return this;
  }
  lid(P, y, down = false, k = 1) {
    const [cx, cz] = centre(P), ny = down ? -1 : 1, c = this.v(cx, y, cz, 0, ny, 0, cx, cz, k);
    const ids = P.map(([x, z]) => this.v(x, y, z, 0, ny, 0, x, z, k));
    for (let i = 0; i < P.length; i++) this.otri(c, ids[i], ids[(i + 1) % P.length]);
    return this;
  }
  /** Ring between two plans with the same vertex count. */
  ring(A, B, y, down = false, k = 1) {
    const ny = down ? -1 : 1;
    for (let i = 0; i < A.length; i++) {
      const j = (i + 1) % A.length, V = (p) => this.v(p[0], y, p[1], 0, ny, 0, p[0], p[1], k);
      this.quad(V(A[i]), V(A[j]), V(B[j]), V(B[i]));
    }
    return this;
  }
  /** Solid prism. */
  prism(P, y0, y1, o = {}) { this.walls(P, y0, y1, o); if (o.cap !== false) this.lid(o.top || P, y1, false, o.kc ?? 1); if (o.under) this.lid(P, y0, true, 0.7); return this; }
  /** Projecting band around a plan. */
  ledge(P, y, h, out, o = {}) {
    const G = grow(P, out);
    this.walls(G, y, y + h, { k0: 0.9, k1: 1.05 });
    if (o.full) this.lid(G, y + h); else this.ring(G, o.inner || grow(P, -0.3), y + h);
    this.ring(G, P, y, true, 0.65);
    return this;
  }
  /** Pointed or truncated roof over a plan. */
  spire(P, y0, h, k = 0, o = {}) {
    const c = o.c || centre(P);
    if (k > 0) return this.prism(P, y0, y0 + h, { top: scalePlan(P, k, c), k0: o.k0 ?? 0.9, k1: 1.08 });
    const n = P.length, sg = area2(P) > 0 ? 1 : -1;
    for (let i = 0; i < n; i++) {
      const [nx, nz, l] = edgeN(P, i, sg), p = P[i], q = P[(i + 1) % n];
      const r = Math.abs((p[0] - c[0]) * nx + (p[1] - c[1]) * nz), ny = r / h;
      this.otri(this.v(p[0], y0, p[1], nx, ny, nz, 0, 0, 0.9), this.v(q[0], y0, q[1], nx, ny, nz, l, 0, 0.9), this.v(c[0], y0 + h, c[1], nx, ny, nz, l / 2, h, 1.1));
    }
    return this;
  }
  /** Cheap box standing on y. */
  blk(x, y, z, w, h, d, o = {}) {
    const a = x - w / 2, b = x + w / 2, c = z - d / 2, e = z + d / 2, t = y + h, k0 = o.k0 ?? 0.85, k1 = o.k1 ?? 1.03, sk = o.skip || '';
    const F = (p, n, ks) => { const i = p.map((v, m) => this.v(v[0], v[1], v[2], n[0], n[1], n[2], n[0] ? v[2] : v[0], n[1] ? v[2] : v[1], ks[m])); this.quad(i[0], i[1], i[2], i[3]); };
    const K4 = [k0, k0, k1, k1];
    if (!sk.includes('Z')) F([[a, y, e], [b, y, e], [b, t, e], [a, t, e]], [0, 0, 1], K4);
    if (!sk.includes('z')) F([[b, y, c], [a, y, c], [a, t, c], [b, t, c]], [0, 0, -1], K4);
    if (!sk.includes('X')) F([[b, y, e], [b, y, c], [b, t, c], [b, t, e]], [1, 0, 0], K4);
    if (!sk.includes('x')) F([[a, y, c], [a, y, e], [a, t, e], [a, t, c]], [-1, 0, 0], K4);
    if (!sk.includes('Y')) F([[a, t, e], [b, t, e], [b, t, c], [a, t, c]], [0, 1, 0], [k1, k1, k1, k1]);
    if (o.under) F([[a, y, c], [b, y, c], [b, y, e], [a, y, e]], [0, -1, 0], [0.7, 0.7, 0.7, 0.7]);
    return this;
  }
  /** Flat panel on the local XY plane facing +Z. */
  panel(x0, y0, x1, y1, z, uv, k0 = 1, k1 = k0) {
    const [u0, v0, u1, v1] = uv || [x0, y0, x1, y1];
    this.quad(this.v(x0, y0, z, 0, 0, 1, u0, v0, k0), this.v(x1, y0, z, 0, 0, 1, u1, v0, k0), this.v(x1, y1, z, 0, 0, 1, u1, v1, k1), this.v(x0, y1, z, 0, 0, 1, u0, v1, k1));
    return this;
  }
  /** Dome or rounded cap. */
  dome(x, y, z, r, h, seg = 12, rows = 5, point = 0) {
    const pr = [];
    for (let i = 0; i <= rows; i++) { const t = i / rows, a = t * Math.PI / 2; pr.push([i === rows ? 0 : r * Math.cos(a) * (1 - point * t), h * (Math.sin(a) * (1 - point) + t * point), 0.85 + t * 0.25]); }
    return this.lathe(x, y, z, pr, seg, { crease: 0 });
  }
  post(x, y, z, r0, r1, h, seg = 6) { return this.lathe(x, y, z, r1 > 0.01 ? [[r0, 0, 0.85], [r1, h], [0, h]] : [[r0, 0, 0.85], [0, h, 1.1]], seg); }

  /** Mesh plus a coarse index without the near-only detail. */
  build(name, cast = true) {
    if (!this.n) return null;
    const g = this.geometry(), m = new THREE.Mesh(g, facadeMat());
    m.name = name; m.castShadow = cast; m.receiveShadow = true; m.matrixAutoUpdate = false;
    if (this.detail.length) {
      const I = g.index.array, out = new I.constructor(I.length); let n = 0, at = 0;
      for (let i = 0; i <= this.detail.length; i += 2) {
        const end = i < this.detail.length ? this.detail[i] : I.length;
        out.set(I.subarray(at, end), n); n += end - at; at = this.detail[i + 1];
      }
      const lo = new THREE.BufferGeometry();
      for (const k in g.attributes) lo.setAttribute(k, g.attributes[k]);
      lo.setIndex(new THREE.BufferAttribute(out.slice(0, n), 1)); lo.boundingSphere = g.boundingSphere; lo.boundingBox = g.boundingBox;
      m.userData.lod = { m, hi: g, lo, low: false };
    }
    this.release(); this.detail = [];
    return m;
  }
}
