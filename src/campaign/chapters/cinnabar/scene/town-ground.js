import * as THREE from 'three';
import { glc } from '../../../../hd/terrain/ground.js';
import { TOWN, townLand as L } from '../layout/town.js';
import { smooth } from '../util.js';

// Recolours the shared terrain for Cinnabar: basalt slopes, lava, ash, sulfur, black sand and
// warm island paving. The code is spliced into this area's own terrain material.

const f = (v) => v.toFixed(2);
const [VX, VZ, VR, VH] = TOWN.volcano;
const [PX, PZ] = TOWN.plaza;
const PLAZA_R = 10.5;

function masks(ctx) {
  const F = ctx.F, n = F.nx * F.nz, A = new Uint8Array(n * 4), B = new Uint8Array(n * 4);
  const b8 = (v) => (v <= 0 ? 0 : v >= 1 ? 255 : (v * 255 + 0.5) | 0);
  for (let j = 0; j < F.nz; j++) for (let i = 0; i < F.nx; i++) {
    const x = F.x0 + i * F.step, z = F.z0 + j * F.step, k = (j * F.nx + i) * 4;
    if (F.H[j * F.nx + i] < -4) { B[k] = 255; continue; }
    const e = ctx.edge(x, z), C = L.cover(x, z, e);
    const dark = Math.max(C.point, smooth(1.5, 1.1, C.v), C.vent);
    A[k] = b8(C.cinder); A[k + 1] = b8(C.manor); A[k + 2] = b8(C.vent); A[k + 3] = b8(dark);
    const l = L.lava(x, z) + (1 - smooth(3, 8, e)) * 12;
    B[k] = b8((l + 4) / 20);
    B[k + 1] = b8(C.grove);
    B[k + 2] = b8(Math.max(C.walk * 0.5, C.vent * 0.4, C.mount * smooth(0.5, 0.9, C.v) * 0.7));
    B[k + 3] = b8(smooth(14, 6, Math.hypot(x - TOWN.springs[0], (z - TOWN.springs[1]) * 1.3)));
  }
  const tex = (d) => { const t = new THREE.DataTexture(d, F.nx, F.nz); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
  return { uCinA: { value: tex(A) }, uCinB: { value: tex(B) } };
}

const HEAD = /* glsl */`
uniform sampler2D uCinA; uniform sampler2D uCinB;
vec4 cinA; vec4 cinB; vec3 cinGlow = vec3(0.); float cinLava = 16.;
const vec2 CIN_V = vec2(${f(VX)}, ${f(VZ)});

// Cellular stones: x edge distance, y id, zw offset from the centre.
vec4 cinCell(vec2 p){
  vec2 i = floor(p), q = fract(p); float d1 = 9., d2 = 9., id = 0.; vec2 o = vec2(0.);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(float(x), float(y)); vec3 h = tHash(i + g);
    vec2 r = g + .15 + h.xy*.7 - q; float d = dot(r, r);
    if (d < d1) { d2 = d1; d1 = d; id = h.z; o = r; } else if (d < d2) d2 = d;
  }
  d1 = sqrt(d1); return vec4((sqrt(d2) - d1)*.5, id, o);
}

vec3 cinLavaCol(vec2 xz, float heat, float t){
  vec2 rad = normalize(xz - CIN_V + 1e-3);
  // two phases of advection outward from the crater
  float ph = fract(t*.08), ph2 = fract(t*.08 + .5), wgt = abs(ph*2.-1.);
  vec2 a = xz*.07 - rad*ph*1.2, b = xz*.07 - rad*ph2*1.2 + .37;
  vec4 n1 = mix(texture2D(uNoise, a), texture2D(uNoise, b), wgt);
  vec4 n2 = mix(texture2D(uNoise, a*2.7 + .5), texture2D(uNoise, b*2.7 + .1), wgt);
  float crust = smoothstep(.5, .56, n1.r*.6 + n2.g*.4 + (1.-heat)*.3 - .1);
  float vein = 1. - smoothstep(.0, .25, n2.b);
  float h = clamp(heat + (n1.g-.5)*.8, 0., 1.2);
  vec3 c = mix(vec3(1.3, .08, .01), vec3(2.1, .38, .02), smoothstep(.15, .6, h));
  c = mix(c, vec3(2.6, 1.05, .12), smoothstep(.75, 1.15, h));
  vec3 k = mix(vec3(.12, .025, .02), vec3(1.1, .12, .01), vein*.7);
  return mix(c, k, crust*(1.-smoothstep(.7, 1.1, heat)*.8));
}

// Island paving: cream limestone, terracotta and basalt inlay.
vec3 cinPave(vec2 xz, float px, vec4 p1, float edge, inout vec3 tilt){
  vec3 cream = ${glc(0xe8d4b0)}, terra = ${glc(0xc8683e)}, ochre = ${glc(0xdca060)}, basalt = ${glc(0x5e5458)}, joint = ${glc(0x8a6a54)};
  float aa = max(px, .008);
  vec2 d = xz - vec2(${f(PX)}, ${f(PZ)}); float r = length(d);
  const float R = ${f(PLAZA_R)};
  if (r < R + .6) {
    float ang = atan(d.y, d.x + 1e-6)/6.2832 + .5;
    vec2 rd = d/max(r, 1e-4), td = vec2(-rd.y, rd.x);
    if (r < 5.2) {
      // sixteen-ray sunburst
      float s = ang*16., fs = fract(s), id = floor(s);
      float tri = abs(fs - .5)*2.;
      float ray = mix(5.1, 2.6, tri);
      float ray2 = mix(4.0, 2.4, 1.-tri);
      float w = aa*2.5;
      vec3 c = mix(cream, ochre*.98, .25);
      c = mix(c, ochre, smoothstep(ray2 + w, ray2 - w, r));
      c = mix(c, mod(id, 2.) < .5 ? terra : terra*.82, smoothstep(ray + w, ray - w, r));
      c *= fs < .5 ? 1.06 : .93;
      c = mix(c, basalt, smoothstep(.12 + aa, .12 - aa, abs(r - 5.05)));
      c = mix(c, basalt*1.1, smoothstep(2.5 + aa, 2.5 - aa, r));
      return c*(.95 + .1*p1.g);
    }
    float r0, r1, len, zone; vec3 c = cream;
    if (r > R - .45) { r0 = R - .45; r1 = R + .6; len = 1.3; c = mix(basalt, cream, .45); zone = 1.; }
    else if (r > 7.6 && r < 8.3) { r0 = 7.6; r1 = 8.3; len = .9; zone = 2.; }
    else if (r > 8.3) { float w = (R - .45 - 8.3)/2.; float q = floor((r - 8.3)/w); r0 = 8.3 + q*w; r1 = r0 + w; len = 1.1; zone = 10. + q; }
    else { float w = (7.6 - 5.2)/3.; float q = floor((r - 5.2)/w); r0 = 5.2 + q*w; r1 = r0 + w; len = 1.; zone = 20. + q; }
    float cnt = floor(6.2832*(r0 + r1)*.5/len + .5);
    float u = ang*cnt + fract(zone*.618), id = mod(floor(u), cnt), fu = fract(u), arc = 6.2832*r/cnt;
    vec3 h = tHash(vec2(id, zone));
    if (zone == 2.) c = mod(id, 2.) < .5 ? terra : ochre;
    else if (zone > 2. && h.z > .86) c = mix(cream, ochre, .6);
    float er = min(r - r0, r1 - r), ea = min(fu, 1. - fu)*arc;
    vec2 o = er < ea ? (r - r0 < r1 - r ? -rd : rd) : (fu < .5 ? -td : td);
    return bStone(min(er, ea), o, h, c, px, p1, tilt);
  }
  // irregular flagstones with a basalt kerb
  float far = smoothstep(.05, .16, px);
  vec3 avg = mix(cream, ochre, .25)*.95;
  if (far >= 1.) return avg;
  vec4 q = cinCell(xz*2.);
  float e = q.x/2.;
  vec3 c = mix(cream, ochre, smoothstep(.3, 1., q.y)*.7);
  c = mix(c, terra, step(.94, fract(q.y*7.3))*.4);
  c *= .92 + .14*fract(q.y*13.1);
  c *= .94 + .12*p1.g;
  vec2 o = -normalize(q.zw + 1e-4);
  float bev = 1. - smoothstep(.03, .12, e);
  tilt += vec3(o.x, 0., o.y)*bev*.4;
  c *= 1. + bev*dot(o, normalize(uSunDir.xz + 1e-4))*.18;
  c = mix(c, mix(terra, cream, .35), 1. - smoothstep(.04, .08, edge));
  c = mix(joint, c, smoothstep(.025 - aa, .025 + aa, e));
  return mix(c, avg, far);
}
`;

const PRE = /* glsl */`
  cinA = textureLod(uCinA, fuv, 0.); cinB = textureLod(uCinB, fuv, 0.);
  cinLava = cinB.r*20. - 4.;
  // keep the volcano's own rock everywhere on its slopes
  float cinVd = length(xz - CIN_V)/${f(VR)};
`;

const MEADOW = /* glsl */`
    col *= mix(mix(vec3(1.08, 1.03, .82), vec3(1.25, 1.05, .7), smoothstep(.4, .7, p3.g)), vec3(1.), smoothstep(.1, .6, B.g));
`;

const SAND = /* glsl */`
    s *= vec3(1.02, .97, .9);
    if (cinA.a > .01) {
      vec3 bs = mix(${glc(0x4a4248)}, ${glc(0x6a5a58)}, smoothstep(.3, .7, p2.g));
      bs *= .9 + .2*p1.g;
      bs *= 1. + (smoothstep(.2, .9, rip) - .5)*.16*ripK;
      if (near > 0.) {
        vec4 pb = tPebble(xz*2.3 + 7.1, .16, .14, px*2.3);
        bs = mix(bs, mix(${glc(0x2e2a30)}, ${glc(0x8a6a5a)}, pb.z)*(.85 + .35*pb.w), pb.x*near*.8);
        vec4 gl = tPebble(xz*9. + 1.3, .08, .18, px*9.);
        bs += gl.x*vec3(.25, .12, .05)*near*step(.6, gl.z);
      }
      s = mix(s, bs, smoothstep(.35, .6, cinA.a + (p2.g - .5)*.5));
    }
`;

const PATH = /* glsl */`
    d = mix(d, d*vec3(1.04, .9, .8), .7);
    if (cinA.r + cinA.g > .01) {
      vec3 ash = mix(${glc(0x8a7c78)}, ${glc(0xb0a298)}, smoothstep(.0, .8, wear));
      ash *= .9 + .2*p1.g;
      ash = mix(ash, ${glc(0xb8a070)}*(.9 + .2*p1.g), cinA.b*.5);
      if (near > 0.) { vec4 pb = tPebble(xz*2.6 + 2., .2, .15, px*2.6); ash = mix(ash, ${glc(0x3e3638)}*(.8 + .6*pb.w), pb.x*near*.8); }
      d = mix(d, ash, smoothstep(.3, .7, max(cinA.r, cinA.g*.8)));
    }
    if (cinA.a > .01) {
      // trodden black sand, a shade lighter than the loose sand beside it
      vec3 bs = mix(${glc(0x4c4448)}, ${glc(0x6e6060)}, smoothstep(.0, .8, wear));
      bs *= .85 + .3*p1.g;
      float wr = sin(dot(xz, vec2(.35, 1.))*5.5 + p2.g*9. + p1.g*1.5)*.5 + .5;
      bs *= 1. + (smoothstep(.2, .9, wr) - .5)*.22*(1. - smoothstep(.03, .12, px));
      if (near > 0.) {
        vec4 pb = tPebble(xz*2.4 + 4., .22, .15, px*2.4);
        bs *= 1. - pb.y*.25*near;
        bs = mix(bs, mix(${glc(0x2e2a30)}, ${glc(0xa07a64)}, pb.z)*(.85 + .35*pb.w), pb.x*near*.85);
        vec4 gl = tPebble(xz*9. + 1.3, .08, .18, px*9.);
        bs += gl.x*vec3(.3, .14, .05)*near*step(.6, gl.z);
      }
      d = mix(d, bs, smoothstep(.35, .6, cinA.a*(1. - cinA.b) + (p2.g - .5)*.5));
    }
`;

const ROCK = /* glsl */`
    {
      float top2 = smoothstep(.6, .85, N0.y);
      vec2 rv = xz - CIN_V; float ang = atan(rv.y, rv.x);
      // streaks running down the flanks
      vec2 su = vec2(ang*3., P.y*.012);
      float st = textureLod(uNoise, su, 0.).r, st2 = textureLod(uNoise, vec2(ang*9., P.y*.03) + .3, 0.).g;
      float hgt = clamp(P.y/${f(VH)}, 0., 1.);
      vec3 bas = mix(${glc(0x3c3840)}, ${glc(0x5c5460)}, smoothstep(.25, .75, val));
      vec3 rust = mix(${glc(0x5a4040)}, ${glc(0x7e5a50)}, smoothstep(.25, .75, val));
      float band = smoothstep(.45, .6, textureLod(uNoise, vec2(ang*.8, P.y*.05 + st*.3), 0.).g);
      vec3 bc = mix(bas, rust, clamp(band*.4 + smoothstep(.6, 1., hgt)*.45 + (st - .5)*.5, 0., 1.));
      bc *= .7 + .6*smoothstep(.3, .7, st*.6 + st2*.4);
      bc *= .8 + .4*val;
      bc = mix(bc, bc*vec3(.5, .48, .6), clamp(crack*.8, 0., 1.));
      float fs2 = t2.x*.8 + t2.y*.9;
      float fstep2 = smoothstep(-.45, -.2, fs2)*.5 + smoothstep(.1, .35, fs2)*.5;
      bc *= mix(vec3(.72, .72, .88), vec3(1.18, 1.1, 1.02), fstep2);
      // ash settles on gentler ground
      vec3 ashc = mix(${glc(0x625a60)}, ${glc(0x8c8284)}, smoothstep(.25, .75, p2.g*.75 + p1.g*.25));
      ashc *= .95 + .1*val;
      ashc = mix(ashc, ${glc(0xa89a90)}*(.92 + .16*p1.g), cinB.g*.7);
      float flatK = smoothstep(.82, .95, N0.y + (p2.g - .5)*.12)*(1. - smoothstep(.25, .6, hgt));
      if (near > 0. && flatK > 0.) {
        vec4 pb = tPebble(xz*1.9 + 5., .35*smoothstep(.45, .7, p2.a), .2, px*1.9);
        ashc *= 1. - pb.y*.25*near;
        ashc = mix(ashc, mix(${glc(0x3a3438)}, ${glc(0x7a5a50)}, pb.z)*(.8 + .5*pb.w), pb.x*near);
      }
      bc = mix(bc, ashc, flatK*.85);
      // scorched manor grounds
      vec3 sc = mix(${glc(0x4a403c)}, ${glc(0x6e6054)}, smoothstep(.3, .75, p2.g*.7 + p1.g*.3));
      sc = mix(sc, ${glc(0x8a7c58)}, smoothstep(.5, .7, p2.a*.6 + p1.g*.4)*.6);
      sc = mix(sc, ${glc(0x7c7a48)}*(.85 + .3*p1.g), (1. - smoothstep(.45, .95, cinA.g + (p2.g - .5)*.6))*.7);
      bc = mix(bc, sc, smoothstep(.3, .7, cinA.g)*(1. - cinA.r*.7));
      // sulfur crust
      if (cinA.b > .01) {
        float sv = cinA.b*.32 + textureLod(uNoise, xz/26., 0.).r*.5 + textureLod(uNoise, xz/7., 0.).g*.3 - .08;
        float cr = smoothstep(.5, .54, sv + crack*.05);
        vec3 sul = mix(${glc(0xa8863e)}, ${glc(0xccb25a)}, smoothstep(.3, .7, p1.g));
        sul = mix(sul, ${glc(0xc8c0a4)}, smoothstep(.55, .75, p2.a)*.55);
        vec3 rimc = mix(bc, ${glc(0x8e6446)}, smoothstep(.36, .48, sv)*.6);
        rimc = mix(rimc, ${glc(0xa09480)}*(.9 + .2*p1.g), smoothstep(.45, .5, sv)*.6);
        bc = mix(rimc, sul*(.8 + .3*val), cr);
      }
      // glowing cinders
      if (cinB.b > .05 && dist < 70.) {
        vec4 em = tPebble(xz*2.2 + 11., .08*cinB.b, .12, px*2.2);
        float fl = .6 + .4*sin(uTime*2. + em.z*40.);
        cinGlow += vec3(2.2, .5, .06)*em.x*fl*(1. - smoothstep(40., 70., dist))*w.z;
      }
      rc = bc;
      moss = -9.;
      tilt *= 1. - flatK*.7;
    }
`;

const AFTER = /* glsl */`
  {
    float vd = length(xz - CIN_V);
    // crater
    float cr = 1. - smoothstep(${f(L.rim * 0.55)}, ${f(L.rim * 0.95)}, vd);
    float lv = cinLava + (p2.g - .5)*1.6 + (p1.g - .5)*.5;
    lv = min(lv, vd - ${f(L.rim * 0.62)});
    if (lv < 12.) {
      float inside = 1. - smoothstep(-.1 - px, .1 + px, lv);
      float halo = exp(-max(lv, 0.)*.6);
      col = mix(col, col*vec3(.55, .5, .52), smoothstep(5., .5, lv)*.8);
      float pulse = .85 + .15*sin(uTime*1.3 + vd*.15);
      cinGlow += vec3(.8, .12, .02)*halo*.4*pulse*(1. - inside);
      // cracks of heat in the cooled margin
      if (lv < 4. && lv > -.2) {
        float ck = textureGrad(uRock, xz/9., dPx.xz/9., dPy.xz/9.).a;
        cinGlow += vec3(2., .4, .04)*smoothstep(.55, .8, ck)*smoothstep(4., .3, lv)*(1. - inside);
      }
      if (inside > 0.) {
        float heat = clamp(-lv/2.6, 0., 1.)*(1. - .25*smoothstep(.5, 1., cinVd));
        heat = max(heat, cr*.9);
        vec3 lc = cinLavaCol(xz, heat + .05, uTime);
        col = mix(col, vec3(.05, .02, .02), inside);
        cinGlow = mix(cinGlow, lc, inside);
        tN = normalize(mix(tN, N0, inside));
      }
    }
    // inner crater wall lit from below
    float wallK = (1. - smoothstep(${f(L.rim * 0.8)}, ${f(L.rim * 1.08)}, vd));
    cinGlow += vec3(1.1, .28, .05)*wallK*(1. - smoothstep(${f(L.floor)}, ${f(VH * 1.05)}, P.y))*.8;
    // warm mineral staining around the springs
    col = mix(col, col*vec3(1.05, .95, .85), cinB.a);
  }
`;

const OUT = /* glsl */`
  outgoingLight += cinGlow;
`;

/** Returns false when the terrain shader is not one this patch understands. */
export function dressGround(ctx) {
  const root = ctx.A.world?.terrain;
  if (!root) return false;
  const mats = new Set();
  root.traverse((m) => { if (m.material && !Array.isArray(m.material)) mats.add(m.material); });
  const need = ['tN = N0; tGloss = 0.; tCaust = 0.;', 'void main()', 'float gust = groundGust(xz);', 'col = mix(col, s, w.y);', 'col = mix(col, d, w.x);', 'float mm = smoothstep(0., .1+px, moss);', 'pc = bPaving(xz, px, p1, bPave-.5, tilt);', '// submerged ground', 'outgoingLight += diffuseColor.rgb*uSunCol*vec3(.9,1.05,1.)*tCaust*.7*hdShadow;'];
  const fits = (src) => need.every((k) => src.includes(k));
  let ok = false, U = null;
  for (const m of mats) {
    const key = m.customProgramCacheKey?.() || '';
    if (!key.includes('env-terrain-biome')) continue;
    const prev = m.onBeforeCompile;
    // probe the source now so the caller can fall back when it has changed
    const probe = { uniforms: {}, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader };
    try { prev.call(m, probe); } catch { continue; }
    if (!fits(probe.fragmentShader)) continue;
    U ||= masks(ctx);
    m.customProgramCacheKey = () => key + '|cinnabar';
    m.onBeforeCompile = function (s, r) {
      prev.call(this, s, r);
      let src = s.fragmentShader;
      if (!fits(src)) return;
      Object.assign(s.uniforms, U);
      const before = (k, c) => { src = src.replace(k, () => c + '\n' + k); };
      const after = (k, c) => { src = src.replace(k, () => k + '\n' + c); };
      before('void main()', HEAD);
      after(need[0], PRE);
      before(need[2], MEADOW);
      before(need[3], SAND);
      before(need[4], PATH);
      before(need[5], ROCK);
      src = src.replace(need[6], 'pc = cinPave(xz, px, p1, bPave-.5, tilt);');
      before(need[7], AFTER);
      after(need[8], OUT);
      s.fragmentShader = src;
    };
    m.needsUpdate = true;
    ok = true;
  }
  return ok;
}
