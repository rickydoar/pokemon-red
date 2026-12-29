import { glc } from './ground.js';
import { MAX_PLAZAS } from './biome.js';

// Fragment code for biome ground, spliced into the terrain shader.

export const BIOME_HEAD = /* glsl */`
uniform sampler2D uLitter; uniform vec3 uPlaza[${MAX_PLAZAS}];
float bDapple = 1.;

// Scattered leaves. Returns (mask, tone, shade). dens 0..1.
vec3 bLeaves(vec2 p, vec2 dx, vec2 dy, float s, float dens){
  vec4 L = textureGrad(uLitter, p/s, dx/s, dy/s);
  float th = max(.03, 1.-dens);
  float m = smoothstep(th, th+.02, L.r)*step(.001, dens);
  return vec3(m, L.g, L.b);
}
vec3 bLeafAutumn(float t){
  vec3 c = mix(${glc(0xc8452a)}, ${glc(0xe07a28)}, smoothstep(.2,.4,t));
  c = mix(c, ${glc(0xe8b03a)}, smoothstep(.55,.7,t));
  return mix(c, ${glc(0x9a5a30)}, smoothstep(.86,.95,t));
}
vec3 bLeafForest(float t){
  vec3 c = mix(${glc(0x8a6a40)}, ${glc(0xa8844a)}, smoothstep(.2,.5,t));
  return mix(c, ${glc(0x7c8a48)}, smoothstep(.65,.85,t));
}
// Leaf litter over a surface. far blends to the average tint.
vec3 bLitter(vec3 col, vec2 xz, vec2 dx, vec2 dy, float dens, float near){
  if (dens <= .001) return col;
  float au = gBio.y/max(gBio.x+gBio.y, 1e-3);
  vec3 avg = mix(${glc(0x6e6040)}, ${glc(0xc8742e)}, au);
  vec3 farC = mix(col, avg, dens*.5);
  if (near <= 0.) return farC;
  const mat2 R = mat2(.6,.8,-.8,.6);
  vec3 a = bLeaves(xz, dx, dy, 5.4, dens);
  vec3 b = bLeaves(R*xz+1.7, R*dx, R*dy, 3.9, dens*.7);
  vec3 L = a.x > .5 ? a : b;
  vec3 lc = mix(bLeafForest(L.y), bLeafAutumn(L.y), au)*(.8+.35*L.z);
  return mix(farC, mix(col, lc, max(a.x,b.x)*.9), near);
}

// Gravelly ground: packed earth with drifts of loose stones.
vec3 bGravel(vec2 xz, vec2 dx, vec2 dy, vec4 p1, vec4 p2, float near){
  vec3 soil = mix(${glc(0xa89880)}, ${glc(0xbcab90)}, smoothstep(.3,.7,p2.g));
  soil = mix(soil, soil*vec3(1.1,.98,.86), gBio.y*.8);
  soil *= .95 + .1*p1.a;
  float drift = smoothstep(.42,.62, p1.g*.45 + p2.a*.35 + textureLod(uNoise, xz/14., 0.).g*.2);
  vec3 c = mix(soil, soil*vec3(.9,.9,.94), drift*.6);
  if (near > 0.) {
    const float S = 1./4.4;
    vec2 uv = xz*S;
    float h = textureGrad(uLitter, uv, dx*S, dy*S).a;
    vec2 sd = normalize(uSunDir.xz+1e-4);
    float h2 = textureGrad(uLitter, uv+sd*.005, dx*S, dy*S).a;
    float th = mix(.8, .35, drift);
    float tone = textureLod(uNoise, xz/3.1, 0.).a;
    vec3 st = mix(${glc(0x9a9088)}, ${glc(0xd2c6b0)}, smoothstep(.3,.7,tone));
    st = mix(st, st*vec3(1.08,1.,.9), gBio.y*.7);
    float lit = clamp(.5+(h-h2)*2.5, 0., 1.);
    vec3 g = c*(1.-.16*smoothstep(th-.05,th+.2,h2));
    g = mix(g, st*mix(vec3(.8,.8,.88), vec3(1.08,1.06,1.02), smoothstep(.3,.7,lit)), smoothstep(th,th+.12,h)*.8);
    c = mix(c, g, near);
  }
  return c;
}

// One paving stone. e: distance to its edge (m), o: outward direction, id: random.
vec3 bStone(float e, vec2 o, vec3 id, vec3 base, float px, vec4 p1, inout vec3 tilt){
  float gap = .022;
  float aa = max(px, .006);
  float m = smoothstep(gap-aa, gap+aa, e);
  vec3 s = base*(.92+.14*id.x);
  s = mix(s, s*vec3(1.06,.98,.92), id.y*.7);
  s *= .93 + .14*p1.g; s *= mix(vec3(.9,.88,.88), vec3(1.), smoothstep(gap, gap+.2, e));
  // bevel catches the light on the sunny edge
  float bev = 1.-smoothstep(gap, gap+.09, e);
  float facing = dot(o, normalize(uSunDir.xz+1e-4));
  s *= 1. + bev*facing*.22*(1.-smoothstep(.03,.1,px));
  tilt += vec3(o.x, 0., o.y)*bev*.5*m;
  vec3 joint = mix(${glc(0x8e7e6c)}, ${glc(0x6a7a48)}, smoothstep(.55,.8,p1.a)*.6);
  vec3 c = mix(joint, s, m);
  return mix(c, mix(base, joint, .12), smoothstep(.06,.2,px));
}

vec3 bPaving(vec2 xz, float px, vec4 p1, float edge, inout vec3 tilt){
  vec3 base = ${glc(0xd2c0a2)}, accent = ${glc(0xc09a78)}, trim = ${glc(0xb8a890)};
  // cooler grey stone in autumn and rocky country
  float cool = max(gBio.y, gBio.z);
  base = mix(base, ${glc(0xb8b0a6)}, cool); accent = mix(accent, ${glc(0x9a8c84)}, cool); trim = mix(trim, ${glc(0x9e968e)}, cool);
  for (int i = 0; i < ${MAX_PLAZAS}; i++) {
    vec3 P = uPlaza[i];
    if (P.z <= 0.) break;
    vec2 d = xz-P.xy; float r = length(d);
    if (r > P.z+1.5) continue;
    vec2 rd = d/max(r,1e-4), td = vec2(-rd.y, rd.x);
    float ang = atan(d.y, d.x+1e-6)/6.2832+.5;
    float R = P.z;
    // curb, outer field, inlay ring, inner field, medallion
    float curb = R-.6, ring = R*.62, med = min(2.2, R*.28);
    float r0, r1, len; vec3 c = base; float zone;
    if (r > curb) { r0 = curb; r1 = R+.3; len = 1.5; c = trim; zone = 0.; }
    else if (r > ring+.3) { float w = (curb-ring-.3); float k = max(1., floor(w/.8+.5)); float q = (r-ring-.3)/w*k; float f = floor(q); r0 = ring+.3+f*w/k; r1 = r0+w/k; len = 1.15; zone = 10.+f; }
    else if (r > ring-.3) { r0 = ring-.3; r1 = ring+.3; len = 1.2; c = accent; zone = 1.; }
    else if (r > med) { float w = ring-.3-med; float k = max(1., floor(w/.75+.5)); float q = (r-med)/w*k; float f = floor(q); r0 = med+f*w/k; r1 = r0+w/k; len = 1.; zone = 60.+f; }
    else {
      // eight-point star medallion
      float a8 = abs(fract(ang*8.)-.5)*2.;
      float star = med*mix(.92,.5,a8);
      float aa = max(px,.01);
      vec3 mc = mix(base*1.03, mix(base,accent,.8), smoothstep(star+aa, star-aa, r));
      mc = mix(mc, base*1.08, smoothstep(med*.28+aa, med*.28-aa, r));
      return mix(${glc(0x7c6e62)}, mc*(.96+.08*p1.g), smoothstep(.02-aa, .02+aa, med-r));
    }
    float cnt = max(6., floor(6.2832*(r0+r1)*.5/len+.5));
    float u = ang*cnt + fract(zone*.618);
    float id = mod(floor(u), cnt), fu = fract(u);
    float arc = 6.2832*r/cnt;
    float er = min(r-r0, r1-r), ea = min(fu,1.-fu)*arc;
    vec2 o = er < ea ? (r-r0 < r1-r ? -rd : rd) : (fu < .5 ? -td : td);
    vec3 h = tHash(vec2(id, zone+P.x));
    if (zone > 1. && h.z > .94) c = mix(base, accent, .35);
    return bStone(min(er,ea), o, h, c, px, p1, tilt);
  }
  // running bond elsewhere
  const mat2 M = mat2(.9239,.3827,-.3827,.9239);
  vec2 q = M*xz/vec2(1.2,.75);
  float row = floor(q.y); q.x += mod(row,2.)*.5 + tHash(vec2(row,3.)).x*.2;
  vec2 f = fract(q), id = floor(q);
  vec2 dm = min(f,1.-f)*vec2(1.2,.75);
  vec2 o = dm.x < dm.y ? vec2(f.x < .5 ? -1. : 1., 0.) : vec2(0., f.y < .5 ? -1. : 1.);
  vec3 h = tHash(id);
  vec3 c = mix(base, accent, step(.93,h.z)*.5);
  c = mix(c, trim, 1.-smoothstep(.12,.16,edge));
  return bStone(min(dm.x,dm.y), o*M, h, c, px, p1, tilt);
}
`;

// Inserted at the top of the fragment body.
export const BIOME_PRE = /* glsl */`
  groundBiome(xz);
  float bPave = gBio.w; bDapple = groundDapple(P);
  for (int i = 0; i < ${MAX_PLAZAS}; i++) { vec3 Q = uPlaza[i]; if (Q.z <= 0.) break; float rr = length(xz-Q.xy); if (rr < Q.z+1.5) bPave = clamp(.5+(Q.z-rr), 0., 1.); }
  float bOpen = 0.;
`;

// After the meadow color is computed.
export const BIOME_MEADOW = /* glsl */`
    if (gBio.x + gBio.y + gBio.z > 0.) {
      float turf = 1.-smoothstep(.15,.6,B.g);
      bOpen = groundOpen()*turf;
      float ln = 1.-smoothstep(14., 34., dist);
      float dens = 0.;
      if (gBio.x > 0.) {
        // cushions of moss between pockets of dark loam
        float cell = textureLod(uNoise, xz/7., 0.).b;
        float cush = cell*.6 + p1.a*.25 + p2.g*.3 - .1;
        vec3 moss = mix(${glc(0x2c5a38)}, ${glc(0x46783c)}, smoothstep(.3,.42,cush));
        moss = mix(moss, ${glc(0x6a9644)}, smoothstep(.55,.68,cush));
        float loam = smoothstep(.57,.63, gPatch + (p1.g-.5)*.2 + (cell-.4)*.1);
        vec3 soil = mix(${glc(0x5c4c3a)}, ${glc(0x6e5c44)}, smoothstep(.4,.6,p1.g));
        vec3 fl = mix(moss, soil, loam*.7);
        col = mix(col, fl, smoothstep(.2,.8,bOpen + (p1.g-.5)*.4)*gBio.x);
        dens = gBio.x*mix(.02, .22, loam*bOpen);
      }
      if (gBio.z > 0.) {
        col = mix(col, bGravel(xz, dPx.xz, dPy.xz, p1, p2, ln), smoothstep(.35,.55,bOpen + (p1.g-.5)*.5)*smoothstep(0.,.3,gBio.z));
      }
      if (gBio.y > 0.) {
        col = mix(col, ${glc(0x8a6a40)}*(.9+.2*p1.g), bOpen*gBio.y*(1.-gBio.z)*.8);
        dens = max(dens, gBio.y*(.015 + .3*smoothstep(.56,.72,gPatch)));
      }
      col = bLitter(col, xz, dPx.xz, dPy.xz, dens*turf, ln);
    }
`;

export const BIOME_SAND = /* glsl */`
    s = mix(s, s*vec3(.5,.52,.5), gBio.x*.8);
`;

export const BIOME_PATH = /* glsl */`
    if (gBio.x + gBio.y + gBio.z > 0.) {
      float ln = 1.-smoothstep(14., 34., dist);
      float fringe = 1.-smoothstep(.0,.35,cov.x);
      d = mix(d, d*vec3(.56,.5,.46), gBio.x*.85);
      d = mix(d, d*vec3(1.02,.9,.8), gBio.y*.6);
      if (gBio.z > 0.) { d = mix(d, bGravel(xz, dPx.xz, dPy.xz, p1, p2, ln)*1.08, gBio.z*.6); }
      float dens = (gBio.x*.3 + gBio.y*.5)*(.015 + .985*max(fringe*smoothstep(.35,.65,p2.g), smoothstep(.62,.8,gPatch)*.5));
      d = bLitter(d, xz, dPx.xz, dPy.xz, min(dens,1.), ln);
    }
`;

export const BIOME_ROCK = /* glsl */`
    rc = mix(rc, rc*vec3(.72,.8,.82), gBio.x);
    rc = mix(rc, rc*vec3(1.12,.98,.86), gBio.y*.8);
    rc = mix(rc, mix(rc, vec3(dot(rc,vec3(.33)))*vec3(.95,1.,1.12), .6), gBio.z*(1.-gBio.y));
`;
export const BIOME_MOSS = /* glsl */`
    moss += gBio.x*.8 - gBio.z*1.6;
`;
export const BIOME_MOSSC = /* glsl */`
    mc = mix(mc, mix(${glc(0x2a5c38)}, ${glc(0x6a9a44)}, clamp(.6-depth*.3+(val-.5)*1.8,0.,1.)), gBio.x);
`;

export const BIOME_PAVE = /* glsl */`
  if (bPave > .3) {
    float pw = smoothstep(.5-aa*.5, .5+aa*.5, bPave);
    if (pw > 0.) {
      vec3 tilt = vec3(0.);
      vec3 pc = bPaving(xz, px, p1, bPave-.5, tilt);
      pc = bLitter(pc, xz, dPx.xz, dPy.xz, (gBio.y*.1 + gBio.x*.2)*smoothstep(.4,.7,gPatch), 1.-smoothstep(14., 34., dist));
      col = mix(col, pc, pw);
      tN = normalize(mix(tN, normalize(N0+tilt), pw));
    }
  } else if (bPave > .05) col *= mix(.82, 1., smoothstep(.5,.2,bPave));
`;
