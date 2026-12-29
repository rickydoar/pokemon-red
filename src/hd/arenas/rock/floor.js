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
      float ang = atan(p.y,p.x), turn = ang/6.2832+.5;
      vec3 pale = vec3(.56,.47,.38), warm = vec3(.46,.33,.23), ochre = vec3(.55,.30,.13), dark = vec3(.13,.12,.15), mid = vec3(.27,.25,.27), gold = vec3(.90,.58,.18);
      vec3 c; float h = .5, glow = 0.;
      if (r < 15.) {
        // great radial court
        float ringW = r < 9. ? 4.5 : 3.;
        float ri = floor(r/ringW) + (r < 9. ? 0. : 10.);
        float rr = (floor(r/ringW)+.5)*ringW, cnt = r < 9. ? 16. : floor(6.2832*rr/3.6);
        float u = turn*cnt + (r < 9. ? 0. : ri*.5); float cu = fract(u), cr = fract(r/ringW);
        float ed = min(min(cu,1.-cu)*6.2832*r/cnt, min(cr,1.-cr)*ringW);
        h = hdHash(vec2(mod(floor(u),cnt), ri));
        float alt = mod(floor(u)+ri, 2.);
        c = mix(pale, warm, .25+.5*h);
        if (r < 9.) c = mix(c, mix(pale*1.08, warm*.95, alt), .7);
        c = slabbed(c, ed, aa, .03);
        // eight-point compass inlay
        float ca = (fract(turn*8.+.5)-.5)*6.2832/8.; float lat = abs(sin(ca))*r;
        float major = step(mod(floor(turn*8.+.5),2.), .5);
        float len = mix(6.8, 8.6, major);
        float wdt = (1.-clamp((r-3.)/(len-3.),0.,1.))*mix(.8,1.1,major);
        float pt = fill(lat-wdt, aa)*step(r,len);
        c = mix(c, mix(mid, ochre*.9, step(0.,ca)), pt*.8);
        c = mix(c, gold, band(lat-wdt,.04,aa)*step(r,len)*.8);
        // engraved rings
        c = mix(c, dark, band(r-9.,.35,aa));
        c = mix(c, gold, band(abs(r-9.)-.27,.04,aa));
        float tk = (fract(turn*72.)-.5)*.785;
        float rune = fill(abs(tk)+abs(r-9.)*.8-.16, aa);
        c = mix(c, gold, rune*.9); glow += rune*.5;
        // court lines
        vec2 q = abs(p);
        float court = max(q.x-5.5, q.y-10.);
        float lines = max(band(court,.1,aa), band(p.y,.08,aa)*step(q.x,5.5)*step(3.5,r));
        c = mix(c, vec3(.85,.78,.66), lines*.7);
        // outer frieze
        float fz = band(r-14.1,.75,aa);
        c = mix(c, dark*1.3, fz);
        float zz = abs(fract(turn*64.)-.5)*2.;
        c = mix(c, ochre, band(r-14.1-(zz-.5)*.7,.1,aa));
        c = mix(c, gold, band(abs(r-14.1)-.68,.06,aa));
        // medallion
        float o = octd(p);
        float disc = fill(r-3.5, aa);
        c = mix(c, dark*1.2, disc);
        c = mix(c, gold, band(r-3.5,.12,aa)+band(r-3.1,.04,aa));
        float sect = floor((ang+3.14159+.3927)/.7854);
        float core = fill(o-2.1, aa);
        float fsh = .5+.5*cos(sect*.7854-2.4);
        vec3 coreC = mix(vec3(.62,.60,.60), mix(vec3(.25,.25,.30), vec3(.55,.53,.54), fsh), step(1.2,o));
        c = mix(c, coreC, core);
        float emb = band(o-2.3,.1,aa);
        c = mix(c, gold, emb); glow += emb;
      } else {
        float ringW = 2.;
        float ri = floor(r/ringW), cnt = floor(6.2832*(ri+.5)*ringW/3.);
        float u = turn*cnt + ri*.37; float cu = fract(u), cr = fract(r/ringW);
        float ed = min(min(cu,1.-cu)*6.2832*r/cnt, min(cr,1.-cr)*ringW);
        h = hdHash(vec2(mod(floor(u),cnt), ri));
        c = slabbed(mix(vec3(.20,.18,.20), vec3(.32,.27,.25), h), ed, aa, .05);
        float sp = abs(fract(turn*12.+.5)-.5)*6.2832/12.*r;
        c = mix(c, dark, band(sp,.6,aa));
        glow += band(sp,.08,aa)*(.6+.4*sin(r*.7-uTime*2.5));
        c *= mix(1., .55, smoothstep(${(wall - 4).toFixed(1)},${wall.toFixed(1)},r));
      }
      c *= (.9+.2*n1.r)*(.94+.12*p1.r)*(.96+.08*p2.a);
      diffuseColor.rgb = c;
      float sheen = (.5+.5*h)*(.6+.6*p1.g);
      vec3 glowC = vec3(1.5,.55,.12)*glow*(.25+uExcite*1.6);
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
