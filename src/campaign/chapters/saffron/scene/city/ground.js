import * as THREE from 'three';
import { toon } from '../../../../../hd/shared.js';

// Every paved surface of Saffron in one sheet. The pattern follows world position, so streets,
// crossings and the inlaid plaza meet without seams.

const HEAD = /* glsl */`
float gIn(vec2 p, vec4 b){ return step(b.x, p.x) * step(b.y, p.y) * step(p.x, b.z) * step(p.y, b.w); }
float gSd(vec2 p, vec4 b){ vec2 c = (b.xy + b.zw) * .5, h = (b.zw - b.xy) * .5; vec2 d = abs(p - c) - h; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
float gLine(float d, float w, float aa){ return 1. - smoothstep(w, w + aa, abs(d)); }
float gBand(float x, float a, float b, float aa){ return smoothstep(a - aa, a + aa, x) * (1. - smoothstep(b - aa, b + aa, x)); }
// x: hash, y: joint mask, z: bevel
vec3 gSlab(vec2 q, vec2 sz, float aa){
  vec2 g = q / sz; g.x += mod(floor(g.y), 2.) * .5;
  vec2 id = floor(g), f = fract(g), e = min(f, 1. - f) * sz;
  float d = min(e.x, e.y), fade = smoothstep(.08, .3, aa);
  return vec3(mix(hdHash(id + 7.), .5, fade), mix(smoothstep(.012, .035 + aa, d), .9, fade), smoothstep(0., .14, d));
}
vec3 gPave(vec2 q, vec2 sz, vec3 a, vec3 b, float aa){ vec3 s = gSlab(q, sz, aa); return mix(a, b, s.x) * mix(.74, 1., s.y) * mix(.95, 1., s.z); }

const vec3 IVORY = vec3(.74, .64, .50), CREAM = vec3(.66, .55, .42), SAND = vec3(.56, .42, .28), AMBER = vec3(.62, .33, .10),
  GOLD = vec3(.80, .52, .12), BRONZE = vec3(.26, .16, .10), TEAL = vec3(.10, .30, .30), ROAD = vec3(.25, .22, .22);

// A carriageway. u runs along, v across. hw: half width of the road. Returns colour; m = road mask.
vec3 gRoad(float u, float v, float hw, float aa, vec4 nz, out float m){
  float e = abs(v);
  m = 1. - smoothstep(hw - aa, hw + aa, e);
  vec3 side = gPave(vec2(u, v), vec2(1.2, .8), IVORY, CREAM, aa);
  side = mix(side, SAND * (.9 + .1 * nz.g), gBand(e, hw + .9, hw + 1.25, aa) * .8);
  vec3 road = ROAD * (.9 + .2 * nz.r) * (.96 + .08 * nz.a);
  vec3 s = gSlab(vec2(u, v), vec2(.5, .34), aa);
  road = mix(road, vec3(.33, .27, .23) * (.85 + .3 * s.x), .55) * mix(.8, 1., s.y);
  // dashed centre line and edge lines
  float dash = step(.45, fract(u / 6.));
  road = mix(road, vec3(.85, .62, .18), gLine(v, .07, aa) * dash * .85);
  road = mix(road, vec3(.8, .76, .68), gLine(e - (hw - .45), .05, aa) * .7);
  road *= mix(.8, 1., smoothstep(0., .3, hw - e));
  vec3 c = mix(side, road, m);
  // kerb stones
  float kerb = gBand(e, hw, hw + .32, aa);
  float kj = smoothstep(.0, .03 + aa, abs(fract(u / 1.) - .5) * -1. + .5);
  c = mix(c, vec3(.82, .76, .66) * mix(.7, 1., kj) * mix(.85, 1.05, smoothstep(hw, hw + .1, e)), kerb);
  return c;
}
float gZebra(float u, float v, float at, float hw, float aa){
  float along = gBand(u, at - 1.6, at + 1.6, aa) * step(abs(v), hw - .2);
  return along * gBand(fract(v / 1.1), .2, .7, aa);
}

vec3 gPlaza(vec2 p, float aa, vec4 nz, out float shine){
  shine = 0.;
  // large diagonal-checked field
  vec2 dq = vec2(p.x + p.y, p.x - p.y) * .7071;
  vec3 s = gSlab(p, vec2(2., 2.), aa);
  vec2 cell = floor(p / 4.);
  float chk = mod(cell.x + cell.y, 2.);
  vec3 c = mix(IVORY, CREAM, s.x * .6 + chk * .35) * mix(.8, 1., s.y);
  vec2 g4 = abs(fract(p / 8.) - .5) * 8.;
  float grid = smoothstep(3.75 - aa, 3.75 + aa, max(g4.x, g4.y));
  c = mix(c, SAND, grid * .8);
  vec2 dm = abs(fract(p / 8. + .5) - .5) * 8.;
  float dia = 1. - smoothstep(.9 - aa, .9 + aa, dm.x + dm.y);
  c = mix(c, AMBER, dia * .8);

  // processional carpet from the fountain to Silph Co. and down to the market
  float ax = abs(p.x);
  if (ax < 4.2) {
    vec3 k = gPave(dq, vec2(1.), vec3(.78, .66, .48), vec3(.70, .56, .38), aa);
    vec2 m = vec2(p.x, mod(p.y, 4.) - 2.);
    float d = abs(m.x) + abs(m.y);
    k = mix(k, TEAL, (1. - smoothstep(1.5, 1.5 + aa, d)) * .75);
    k = mix(k, GOLD, 1. - smoothstep(.8, .8 + aa, d));
    shine = max(shine, 1. - smoothstep(.8, .8 + aa, d));
    k = mix(k, BRONZE, gBand(ax, 3.3, 3.6, aa));
    k = mix(k, GOLD, gBand(ax, 3.6, 3.8, aa)); shine = max(shine, gBand(ax, 3.6, 3.8, aa));
    c = mix(c, k, 1. - smoothstep(4. - aa, 4. + aa, ax));
  }
  // border around Silph Co.
  float sb = gSd(p, vec4(-12., -26., 12., -6.));
  if (sb < 4.5 && ax > 4.) {
    vec3 k = gPave(p, vec2(1.5, 1.), vec3(.70, .60, .48), vec3(.62, .52, .40), aa);
    k = mix(k, BRONZE, gBand(sb, 3.6, 3.9, aa));
    k = mix(k, GOLD, gBand(sb, 3.9, 4.1, aa));
    c = mix(c, k, 1. - smoothstep(4.3, 4.3 + aa, sb));
  }
  // promenade along the avenue axis
  float az = abs(p.y - 15.);
  if (az < 3. && abs(p.x) > 12.) {
    vec3 k = gPave(p, vec2(1.5, .75), vec3(.76, .64, .46), vec3(.68, .54, .36), aa);
    k = mix(k, AMBER, gBand(az, 2.4, 2.8, aa));
    k = mix(k, GOLD, gLine(az, .12, aa));
    c = mix(c, k, 1. - smoothstep(2.9, 2.9 + aa, az));
  }

  // the great sunburst around the fountain
  vec2 q = p - vec2(0., 15.);
  float r = length(q);
  if (r < 15.5) {
    float a = atan(q.y, q.x + 1e-5) + 3.14159;
    float row = floor(r / .9), n = max(8., floor(r * 6.));
    vec2 g = vec2(a / 6.28318 * n + mod(row, 2.) * .5, r / .9), f = fract(g);
    float d = min(min(f.x, 1. - f.x) * r * 6.28318 / n, min(f.y, 1. - f.y) * .9);
    float h = hdHash(vec2(mod(floor(g.x), n), row));
    vec3 k = mix(vec3(.80, .70, .55), vec3(.70, .58, .43), h) * mix(.8, 1., smoothstep(.01, .03 + aa, d));
    float sh = 0.;
    // inner ring of chevrons
    float ch = abs(fract(a / 6.28318 * 40.) - .5);
    float inner = gBand(r, 5.2, 6.6, aa);
    k = mix(k, mix(TEAL, GOLD, step(5.9 + (ch - .25) * 1.6, r)), inner);
    sh = max(sh, inner * step(5.9 + (ch - .25) * 1.6, r));
    // sixteen rays, long and short, each split light and dark
    float kk = a / 6.28318 * 16. + .5, id = floor(kk), fc = fract(kk) - .5;
    float lng = mod(id, 4.) < .5 ? 13.2 : mod(id, 2.) < .5 ? 11.4 : 9.6;
    float t = clamp((r - 6.6) / (lng - 6.6), 0., 1.);
    float wdt = (1. - t) * .46;
    float ray = (1. - smoothstep(wdt - .01, wdt + .01 + aa * .3, abs(fc))) * step(6.6, r) * step(r, lng);
    vec3 rc = mod(id, 2.) < .5 ? mix(GOLD, AMBER, step(0., fc)) : mix(TEAL * 1.3, TEAL * .8, step(0., fc));
    k = mix(k, rc, ray * .92);
    sh = max(sh, ray * (1. - mod(id, 2.)));
    // fine rings
    float r1 = gLine(r - 6.7, .1, aa) + gLine(r - 10.4, .06, aa) * (1. - ray);
    k = mix(k, GOLD, clamp(r1, 0., 1.)); sh = max(sh, clamp(r1, 0., 1.));
    // outer deco fret
    float o = gBand(r, 13.4, 14.8, aa);
    float seg = fract(a / 6.28318 * 96.), rr = (r - 13.4) / 1.4;
    float fret = step(.5, mod(floor(seg * 2.) + floor(rr * 3.), 2.));
    vec3 oc = mix(BRONZE * 1.3, vec3(.78, .62, .40), mix(fret, .5, smoothstep(.05, .2, aa)));
    oc = mix(oc, GOLD, max(gBand(rr, 0., .12, .02), gBand(rr, .88, 1., .02)));
    k = mix(k, oc, o); sh = max(sh, o * max(gBand(rr, 0., .12, .02), gBand(rr, .88, 1., .02)));
    float w = 1. - smoothstep(14.8, 14.8 + aa, r);
    c = mix(c, k, w); shine = mix(shine, sh, w);
  }
  // edge course of the plaza
  float pe = -gSd(p, vec4(-26., -40., 26., 30.));
  c = mix(c, SAND, gBand(pe, .0, 1.2, aa) * .7 * step(7., ax) * step(7.5, abs(p.y - 13.)) * step(-39., p.y));
  return c;
}
`;

const FRAG = /* glsl */`
  vec2 p = vHdW.xz;
  float aa = clamp(length(fwidth(p)) * .7, .003, .4);
  vec4 nz = texture2D(uNoise, p * .06);
  float shine = 0.;
  vec3 c;
  float far = max(abs(p.x), abs(p.y));
  // grass shows through in the park and the hidden courtyard
  bool green = (p.x > -81. && p.x < -14. && p.y > 56.3 && p.y < 101.) || (p.x > 80.3 && p.x < 113. && p.y > 25. && p.y < 50.5);
  if (green && far < 150.) discard;

  float m;
  bool plaza = gIn(p, vec4(-26., -40., 26., 30.)) > .5;
  bool ave = abs(p.y - 13.) < 7.6 && abs(p.x) >= 26.;
  bool nAve = abs(p.x) < 7.6 && p.y <= -40.;
  bool sLink = abs(p.x) < 7.6 && p.y >= 30. && p.y < 46.;
  bool ringX = (abs(p.y + 46.) < 6.6 || abs(p.y - 50.) < 6.6) && abs(p.x) < 62.6;
  bool ringZ = abs(abs(p.x) - 56.) < 6.6 && p.y > -52.6 && p.y < 56.6;

  if (plaza) c = gPlaza(p, aa, nz, shine);
  else if (ave || nAve || ringX || ringZ) {
    float sx = sign(p.x);
    if (ave) {
      float u = abs(p.x), v = p.y - 13.;
      c = gRoad(u, v, 3.6, aa, nz, m);
      float z = gZebra(u, v, 29.5, 3.6, aa) + gZebra(u, v, 47.5, 3.6, aa) + gZebra(u, v, 64.5, 3.6, aa) + gZebra(u, v, 86., 3.6, aa);
      if (sx > 0.) z += gZebra(u, v, 77., 3.6, aa);
      c = mix(c, vec3(.86, .82, .74), clamp(z, 0., 1.) * .9);
    } else if (nAve) {
      float u = -p.y, v = p.x;
      c = gRoad(u, v, 3.6, aa, nz, m);
      c = mix(c, vec3(.86, .82, .74), clamp(gZebra(u, v, 55., 3.6, aa) + gZebra(u, v, 84., 3.6, aa), 0., 1.) * .9);
    } else if (ringX) {
      float cz = p.y < 0. ? -46. : 50., v = p.y - cz;
      c = gRoad(p.x, v, 3., aa, nz, m);
      float z = gZebra(abs(p.x), v, 47.5, 3., aa) + (p.y < 0. ? gZebra(abs(p.x), v, 32., 3., aa) + gZebra(abs(p.x), v, 10., 3., aa) : gZebra(p.x, v, 43., 3., aa) + gZebra(p.x, v, 0., 3., aa) + gZebra(p.x, v, -40., 3., aa));
      c = mix(c, vec3(.86, .82, .74), clamp(z, 0., 1.) * .9);
    } else {
      float v = abs(p.x) - 56.;
      c = gRoad(p.y, v, 3., aa, nz, m);
      float z = gZebra(p.y, v, 3.5, 3., aa) + gZebra(p.y, v, 22.5, 3., aa) + gZebra(p.y, v, -37.5, 3., aa) + gZebra(p.y, v, 41.5, 3., aa);
      c = mix(c, vec3(.86, .82, .74), clamp(z, 0., 1.) * .9);
    }
    // junctions are plain setts
    float jx = abs(abs(p.x) - 56.), jn = abs(p.x);
    bool junc = (jx < 3.4 && (abs(p.y - 13.) < 4. || abs(p.y + 46.) < 3.4 || abs(p.y - 50.) < 3.4)) || (jn < 4. && abs(p.y + 46.) < 3.4);
    if (junc) { vec3 s = gSlab(p, vec2(.5, .34), aa); c = mix(ROAD * (.9 + .2 * nz.r), vec3(.33, .27, .23) * (.85 + .3 * s.x), .55) * mix(.8, 1., s.y); }
    // the side road keeps running across the pavement of the main one
    if (ave && jx < 3. && abs(p.y - 13.) >= 3.6) { vec3 s = gSlab(p, vec2(.5, .34), aa); c = mix(ROAD, vec3(.33, .27, .23) * (.85 + .3 * s.x), .55) * mix(.8, 1., s.y); }
    if (nAve && jn >= 3.6 && abs(p.y + 46.) < 3.) { vec3 s = gSlab(p, vec2(.5, .34), aa); c = mix(ROAD, vec3(.33, .27, .23) * (.85 + .3 * s.x), .55) * mix(.8, 1., s.y); }
    if (ringX && jx < 3. && ((p.y < 0. && p.y > -43.) || (p.y > 0. && p.y < 47.))) { vec3 s = gSlab(p, vec2(.5, .34), aa); c = mix(ROAD, vec3(.33, .27, .23) * (.85 + .3 * s.x), .55) * mix(.8, 1., s.y); }
  } else if (sLink) {
    c = gPlaza(p, aa, nz, shine);
  } else if (gIn(p, vec4(-9., 56., 27., 81.)) > .5) {
    // South Market: warm brick in a basket weave around a medallion
    vec2 g = p / 1.2, id = floor(g), f = fract(g);
    float o = mod(id.x + id.y, 2.);
    vec2 b = o > .5 ? f.yx : f;
    float row = floor(b.y * 3.);
    vec2 e = vec2(min(b.x, 1. - b.x) * 1.2, min(fract(b.y * 3.), 1. - fract(b.y * 3.)) * .4);
    float h = hdHash(id * 3. + row);
    c = mix(vec3(.62, .36, .22), vec3(.72, .50, .32), h) * mix(mix(.72, 1., smoothstep(.01, .03 + aa, min(e.x, e.y))), .93, smoothstep(.06, .2, aa));
    vec2 q = p - vec2(8., 67.); float r = length(q), a = atan(q.y, q.x + 1e-5);
    float pet = 3.2 + .9 * cos(a * 8.);
    c = mix(c, IVORY, (1. - smoothstep(pet, pet + aa, r)) * .85);
    c = mix(c, GOLD, (1. - smoothstep(1.6, 1.6 + aa, r)));
    c = mix(c, TEAL, gLine(r - 4.8, .25, aa) * .8);
    c = mix(c, IVORY, gLine(r - 5.3, .12, aa));
    float ed = -gSd(p, vec4(-8., 50., 26., 80.));
    c = mix(c, CREAM, (1. - smoothstep(1., 1. + aa, ed)) * .8);
  } else if (gIn(p, vec4(80.2, 50., 112., 84.)) > .5) {
    // depot yard: concrete slabs, painted bays
    vec3 s = gSlab(p, vec2(3.), aa);
    c = mix(vec3(.40, .38, .36), vec3(.48, .45, .41), s.x) * mix(.7, 1., s.y) * (.85 + .25 * nz.g);
    float bay = gLine(fract((p.y - 55.) / 4.) * 4. - 2., .07, aa) * step(94., p.x) * step(p.x, 99.5) * step(55., p.y) * step(p.y, 71.);
    c = mix(c, vec3(.8, .6, .15), bay * .8);
    float hz = gBand(p.x, 87.6, 88.4, aa) * step(60., p.y) * step(p.y, 66.);
    c = mix(c, mix(vec3(.06), vec3(.85, .6, .1), step(.5, fract((p.x + p.y) * 1.2))), hz);
    c *= 1. - .25 * smoothstep(.62, .7, texture2D(uNoise, p * .15).g);
  } else if (gIn(p, vec4(38., 56.6, 82., 80.)) > .5 || gIn(p, vec4(73., 20.6, 81., 80.)) > .5) {
    // Lantern Lane: old flagstones with a granite gutter
    bool vert = (p.x < 47. && p.y < 72.) || (p.x > 73. && p.y < 72.);
    vec2 q = vert ? vec2(p.y, p.x - (p.x < 60. ? 43. : 77.)) : vec2(p.x, p.y - 75.);
    c = gPave(q, vec2(.9, .6), vec3(.50, .45, .40), vec3(.40, .36, .33), aa);
    float e = abs(q.y);
    vec3 gut = gPave(q + 3., vec2(1.4, .5), vec3(.62, .58, .52), vec3(.56, .52, .47), aa);
    c = mix(c, gut, 1. - smoothstep(.5, .5 + aa, e));
    c = mix(c, vec3(.2, .18, .17), gLine(e - 2.5, .1, aa));
    c *= mix(1., .8, smoothstep(2.2, 3.2, e));
  } else if (gIn(p, vec4(-98., -34., -62.6, -8.)) > .5) {
    // Copycat Row: cobbles
    vec2 g = p / .45; g.x += mod(floor(g.y), 2.) * .5;
    vec2 f = fract(g) - .5; float d = length(max(abs(f) - .22, 0.));
    float h = hdHash(floor(g));
    c = mix(vec3(.66, .52, .42), vec3(.74, .62, .50), h) * mix(mix(1.05, .7, smoothstep(.18, .28, d)), .92, smoothstep(.05, .2, aa));
    vec2 q = p - vec2(-88., -21.); float r = length(q);
    c = mix(c, mix(vec3(.80, .52, .55), IVORY, step(.5, fract(atan(q.y, q.x + 1e-5) / 6.28318 * 12.))), gBand(r, 3., 3.8, aa) * .8);
    c = mix(c, IVORY, (1. - smoothstep(3., 3. + aa, r)) * .5);
  } else if (gIn(p, vec4(25., -41., 42., -16.)) > .5) {
    vec3 s = gSlab(p, vec2(2.5), aa);
    c = mix(vec3(.42, .39, .36), vec3(.50, .46, .41), s.x) * mix(.72, 1., s.y);
  } else if (gIn(p, vec4(-46., -60., -18., -52.)) > .5) {
    // dojo forecourt: raked gravel framed by stepping slabs
    c = gPave(p, vec2(1.6, 1.1), vec3(.62, .58, .52), vec3(.54, .50, .45), aa);
    c = mix(c, vec3(.45, .2, .12), gLine(abs(p.x + 32.) - 2.5, .15, aa));
  } else if (gIn(p, vec4(16., -62., 48., -52.)) > .5) {
    vec2 q = p - vec2(32., -60.); float r = length(q);
    c = gPave(p, vec2(1.5), vec3(.72, .66, .64), vec3(.64, .58, .58), aa);
    c = mix(c, vec3(.55, .25, .45), gLine(mod(r, 3.) - 1.5, .12, aa) * step(r, 9.) * .7);
  } else {
    // aprons in front of the buildings
    c = gPave(p, vec2(1.5, 1.), vec3(.58, .50, .41), vec3(.52, .45, .37), aa);
    if (far > 150.) c = vec3(.36, .32, .28) * (.8 + .4 * nz.r);
  }
  c *= .93 + .12 * nz.r;
  diffuseColor.rgb = c;
`;

export function buildGround(X) {
  const mat = toon({
    key: 'saffron-ground', soft: 0.2, amb: 1.12,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4,
    fhead: HEAD, frag: FRAG,
    outc: /* glsl */`
      if (shine > .01) {
        vec3 Vw = normalize(cameraPosition - vHdW);
        float s = pow(max(dot(reflect(-Vw, vec3(0., 1., 0.)), uSunDir), 0.), 12.);
        outgoingLight += vec3(.5, .34, .1) * shine * (.12 + s * .8 * hdShadow);
      }`,
  });
  // a coarse grid keeps interpolation and culling tidy
  const g = new THREE.PlaneGeometry(760, 760, 19, 19).rotateX(-Math.PI / 2).translate(0, 0.015, 0);
  g.deleteAttribute('uv');
  const m = new THREE.Mesh(g, mat);
  m.name = 'saffron-ground'; m.receiveShadow = true; m.matrixAutoUpdate = false; m.userData.noReflect = true; m.userData.keep = true;
  X.root.add(m);
}
