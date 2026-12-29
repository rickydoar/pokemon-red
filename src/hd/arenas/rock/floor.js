import * as THREE from 'three';
import { toon } from '../../shared.js';
import { detailTextures } from '../../terrain/bake.js';
import { FIELD_GLSL } from './stone.js';

const COMMON = /* glsl */`
uniform sampler2D uPaint; uniform sampler2D uRock;
float octd(vec2 p){ p=abs(p); return max(max(p.x,p.y),(p.x+p.y)*.7071); }
float band(float d, float w, float aa){ return 1.-smoothstep(w-aa, w+aa, abs(d)); }
float fill(float d, float aa){ return 1.-smoothstep(-aa, aa, d); }
vec2 slabs(vec2 p, vec2 sz){
  p /= sz; float r = floor(p.y); p.x += hdHash(vec2(r,1.7))*3.;
  vec2 id = floor(p), f = fract(p); vec2 e = min(f,1.-f)*sz; return vec2(min(e.x,e.y), hdHash(id+3.1));
}
vec3 slabbed(vec3 c, float ed, float aa, float w){
  float fade = 1.-smoothstep(w*1.5, w*6., aa);
  c *= 1.+.12*(1.-smoothstep(w, w*4., ed))*fade;
  return c*(1.-.5*(1.-smoothstep(w-aa*.5, w+aa, ed))*fade);
}
`;
const OUT = /* glsl */`
  vec4 fld = rkField(vHdW); float sk = rkSun(vHdW,fld);
  vec3 up = vec3(0.,1.,0.);
  outgoingLight = reflectedLight.indirectDiffuse + reflectedLight.directDiffuse*sk + diffuseColor.rgb*(rkFire(vHdW,fld)+rkExtra(vHdW,up));
  vec3 Vw = normalize(cameraPosition-vHdW);
  float fr = pow(1.-max(Vw.y,0.), 4.);
  outgoingLight += sheen*fr*(uAmbSky*.25 + rkFire(vHdW,fld)*.4);
  if (uBack.w > 0.) { vec3 R = reflect(-Vw, up); float s = max(dot(R, normalize(uBack.xyz-vHdW)),0.); outgoingLight += uBackC*sheen*(pow(s,12.)*.5+pow(s,60.)*.8); }
  outgoingLight += glowC;
  outgoingLight = rkHaze(outgoingLight, vHdW);
`;
function floorMat(F, key, frag) {
  const T = detailTextures();
  return toon({ key, soft: 0.3, amb: 1.1, shade: 0xd8dcf6, uniforms: { ...F, uPaint: { value: T.paint }, uRock: { value: T.rock } }, fhead: FIELD_GLSL + COMMON, frag, outc: OUT });
}

/** Stadium floor: a broad carved court ringed by concentric paving. */
export function arenaFloor(F, R = 30, wall = 27) {
  const m = floorMat(F, 'rk-arena-floor2', /* glsl */`
      vec2 p = vHdW.xz; float r = length(p); float aa = max(fwidth(r), .004);
      vec4 n1 = texture2D(uNoise, p*.04), p1 = texture2D(uPaint, p*.09), p2 = texture2D(uPaint, p*.27+.3);
      float ang = atan(p.y,p.x);
      // concentric paving, larger slabs toward the middle
      float ringW = r < 12. ? 3. : 2.;
      float ri = floor(r/ringW) + (r < 12. ? 0. : 20.);
      float rr = (floor(r/ringW)+.5)*ringW, cnt = max(6., floor(6.2832*rr/(ringW*1.5)));
      float u = (ang/6.2832+.5)*cnt + ri*.37; float cu = fract(u), cr = fract(r/ringW);
      float ed = min(min(cu,1.-cu)*6.2832*r/cnt, min(cr,1.-cr)*ringW);
      float h = hdHash(vec2(mod(floor(u),cnt), ri));
      vec3 inner = mix(vec3(.40,.29,.21), vec3(.50,.37,.26), h);
      vec3 outer = mix(vec3(.24,.21,.22), vec3(.34,.29,.27), h);
      vec3 c = mix(inner, outer, step(12., r));
      c *= (.86+.28*n1.r)*(.93+.14*p1.r)*(.96+.08*p2.a);
      c = slabbed(c, ed, aa, r < 12. ? .035 : .05);
      // drifted sand softens the court
      float drift = smoothstep(.45,.7,n1.g*.7+p1.g*.4) * (1.-smoothstep(10.,20.,r));
      vec3 sand = vec3(.58,.42,.27)*(.9+.2*p2.r);
      c = mix(c, sand, drift*.55);
      vec3 inlay = vec3(.80,.70,.56), dark = vec3(.12,.11,.15), gold = vec3(.85,.55,.18);
      float wear = .72+.28*smoothstep(.3,.6,p1.g);
      vec2 q = abs(p);
      float court = max(q.x-6., q.y-9.5);
      float lines = max(band(court,.14,aa), band(p.y,.11,aa)*step(q.x,6.)*step(3.6,r));
      lines = max(lines, band(r-3.6,.16,aa));
      float o = octd(p);
      float disc = fill(r-3.6, aa);
      c = mix(c, dark*1.6*(.85+.3*p1.r), disc*.85);
      float sect = floor((ang+3.14159+.3927)/.7854);
      float core = fill(o-1.9, aa);
      vec3 coreC = mix(vec3(.55,.52,.52), vec3(.36,.34,.38)*(.75+.5*cos(sect*.7854+2.)*.5+.25), step(1.05,o));
      c = mix(c, coreC, core*.85);
      float emb = band(o-2.45,.09,aa);
      c = mix(c, inlay, lines*.75*wear);
      c = mix(c, gold, emb*.9);
      // compass points
      float ca = mod(ang+.3927, .7854)-.3927; float lat = abs(sin(ca))*r;
      float spike = fill(lat - (1.-(r-3.8)/2.)*.45, aa)*step(3.8,r);
      c = mix(c, gold*.8, spike*.45*wear);
      // border ring with a glowing channel
      float br = band(r-12.4,.6,aa);
      c = mix(c, dark*(.9+.2*p1.r), br);
      float gl = band(abs(r-12.4)-.48,.06,aa);
      float tick = band((fract(ang/6.2832*48.)-.5)*1.62,.3,aa)*band(r-12.4,.12,aa);
      c = mix(c, gold, max(gl, tick*.8));
      float sp = abs(fract(ang/6.2832*12.+.5)-.5)*6.2832/12.*r;
      float spoke = band(sp,.5,aa)*step(13.,r);
      c = mix(c, dark*1.3, spoke*.85);
      float chan = band(sp,.07,aa)*step(13.,r);
      c *= mix(1., .5, smoothstep(${(wall - 5).toFixed(1)},${wall.toFixed(1)},r));
      diffuseColor.rgb = c;
      float sheen = (1.-drift*.8)*(.5+.5*h)*(.6+.6*p1.g);
      float pulse = .5+.5*sin(r*.6-uTime*2.5);
      vec3 glowC = vec3(1.6,.6,.15)*(chan*(.35+.4*pulse+uExcite*1.5) + (emb+tick)*(.12+uExcite*1.2));
    `);
  const g = new THREE.Mesh(new THREE.CircleGeometry(R, 64).rotateX(-Math.PI / 2), m); g.receiveShadow = true; return g;
}

/** Hall floor: flagstones with a processional runner. */
export function hallFloor(F, w, d) {
  const m = floorMat(F, 'rk-hall-floor2', /* glsl */`
      vec2 p = vHdW.xz; float aa = max(length(fwidth(p))*.7, .003);
      vec4 n1 = texture2D(uNoise, p*.08), p1 = texture2D(uPaint, p*.15), p2 = texture2D(uPaint, p*.4);
      vec2 s = slabs(p, vec2(1.8,1.2));
      vec3 c = slabbed(mix(vec3(.22,.21,.25), vec3(.32,.29,.30), s.y)*(.88+.24*n1.r)*(.94+.12*p1.r), s.x, aa, .025);
      float ax = abs(p.x);
      vec2 s2 = slabs(p+vec2(.0,.3), vec2(1.2,1.2));
      vec3 aisle = slabbed(mix(vec3(.46,.40,.35), vec3(.56,.49,.41), s2.y)*(.92+.16*p1.r), s2.x, aa, .02);
      c = mix(c, aisle, fill(ax-2.6, aa));
      vec3 red = vec3(.40,.06,.06), gold = vec3(.85,.55,.18), dark = vec3(.12,.11,.15);
      float run = fill(ax-1.3, aa);
      vec3 rc = red*(.9+.15*p2.a);
      rc = mix(rc, gold, band(ax-1.12,.05,aa));
      vec2 m = vec2(p.x, mod(p.y,3.)-1.5);
      float dia = abs(m.x)+abs(m.y);
      rc = mix(rc, gold*.9, band(dia-.5,.05,aa) + fill(dia-.2,aa)*.8);
      c = mix(c, rc, run);
      c = mix(c, dark, band(ax-2.7,.15,aa));
      vec2 mp = p-vec2(0.,8.4); float o = octd(mp);
      float med = fill(o-2.4, aa);
      float ang = atan(mp.y,mp.x), sect = floor((ang+3.14159+.3927)/.7854);
      vec3 mc = mix(dark*1.5, mix(vec3(.55,.52,.52), vec3(.38,.36,.40)*(.8+.4*(.5+.5*cos(sect*.7854+2.))), step(.75,o)), fill(o-1.35,aa));
      mc = mix(mc, gold, band(o-2.2,.07,aa)+band(o-1.7,.06,aa));
      c = mix(c, mc, med);
      c *= mix(1.,.6,smoothstep(4.5,10.,ax))*mix(1.,.35,smoothstep(14.,20.,p.y));
      diffuseColor.rgb = c;
      float sheen = (1.-run*(1.-med))*(.5+.5*s.y);
      vec3 glowC = vec3(0.);
    `);
  const g = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), m); g.receiveShadow = true; return g;
}
