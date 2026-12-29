import * as THREE from 'three';
import { toon } from '../../shared.js';
import { FIELD_GLSL } from './stone.js';

const COMMON = /* glsl */`
float octd(vec2 p){ p=abs(p); return max(max(p.x,p.y),(p.x+p.y)*.7071); }
float band(float d, float w, float aa){ return 1.-smoothstep(w-aa, w+aa, abs(d)); }
// Running-bond slabs. Returns (edge distance, hash).
vec2 slabs(vec2 p, vec2 sz){
  p /= sz; float r = floor(p.y); p.x += hdHash(vec2(r,1.7))*3.;
  vec2 id = floor(p), f = fract(p); vec2 e = min(f,1.-f)*sz; return vec2(min(e.x,e.y), hdHash(id+3.1));
}
`;
const OUT = /* glsl */`
  vec4 fld = rkField(vHdW); float sk = rkSun(vHdW,fld);
  outgoingLight = reflectedLight.indirectDiffuse + reflectedLight.directDiffuse*sk + diffuseColor.rgb*rkFire(vHdW,fld);
  outgoingLight += glowC;
  outgoingLight = rkHaze(outgoingLight, vHdW);
`;

/** Stadium floor: packed sand court inside concentric carved paving. */
export function arenaFloor(F, R = 30) {
  const m = toon({
    key: 'rk-arena-floor', soft: 0.3, amb: 1.1, shade: 0xdcdcf4, uniforms: { ...F }, fhead: FIELD_GLSL + COMMON,
    frag: /* glsl */`
      vec2 p = vHdW.xz; float r = length(p); float aa = max(fwidth(r), .004);
      vec4 n1 = texture2D(uNoise, p*.045), n2 = texture2D(uNoise, p*.21);
      vec3 sand = mix(vec3(.40,.27,.19), vec3(.55,.39,.26), smoothstep(.3,.7,n1.r*.75+n2.g*.25));
      sand *= .96+.08*n2.a;
      float ang = atan(p.y,p.x);
      float ringW = 2.2, ri = floor(r/ringW), cnt = floor(6.2832*(ri+.5)*ringW/3.2);
      float u = (ang/6.2832+.5)*cnt + ri*.37; float cu = fract(u), cr = fract(r/ringW);
      float ed = min(min(cu,1.-cu)*6.2832*r/cnt, min(cr,1.-cr)*ringW);
      float h = hdHash(vec2(mod(floor(u),cnt), ri));
      vec3 pave = mix(vec3(.27,.24,.27), vec3(.40,.33,.31), h)*(.9+.2*n1.g);
      pave *= 1. - .5*(1.-smoothstep(.04,.04+aa+.03,ed));
      pave *= 1. + .12*(1.-smoothstep(.06,.25,ed));
      float drift = (n1.g-.5)*5. + (n2.r-.5)*.8;
      vec3 c = mix(sand, pave, smoothstep(12.5, 13.5, r+drift));
      // broad carved compass inlay
      vec3 inlay = vec3(.78,.66,.50), dark = vec3(.20,.17,.21), gold = vec3(.80,.50,.16);
      float wear = .7+.3*smoothstep(.3,.6,n2.r);
      vec2 q = abs(p);
      float court = max(q.x-6., q.y-9.5);
      float lines = max(band(court,.13,aa), band(p.y,.1,aa)*step(q.x,6.)*step(3.4,r));
      lines = max(lines, band(r-3.4,.15,aa));
      float o = octd(p);
      float inner = 1.-smoothstep(3.4-aa,3.4+aa,r);
      c = mix(c, dark*1.5*(.9+.2*n2.r), inner*.55);
      float sect = floor((ang+3.14159+0.3927)/.7854);
      float emb = band(o-2.3,.1,aa);
      float core = 1.-smoothstep(1.7-aa,1.7+aa,o);
      vec3 coreC = mix(vec3(.62,.56,.50), vec3(.50,.45,.44)*(0.8+.4*fract(sect*.37)), step(.95,o));
      c = mix(c, coreC, core*.6*wear);
      c = mix(c, inlay, clamp(lines,0.,1.)*.7*wear);
      c = mix(c, gold, emb*.8*wear);
      // outer inlaid ring with spokes
      float br = band(r-16.5,.9,aa);
      c = mix(c, dark*(.9+.2*n2.r), br);
      float sp = abs(fract(ang/6.2832*8.+.5)-.5)*6.2832/8.*r;
      float spoke = band(sp,.35,aa)*step(17.4,r);
      c = mix(c, dark*1.2, spoke*.8);
      float tick = band(abs(fract(ang/6.2832*64.)-.5)*1.62,.25,aa)*band(r-16.5,.22,aa);
      float gl = max(band(abs(r-16.5)-.7,.07,aa), tick*.7);
      c = mix(c, gold, gl);
      c *= mix(1., .55, smoothstep(23.,27.,r));
      diffuseColor.rgb = c;
      vec3 glowC = vec3(1.,.55,.2)*clamp(emb+gl*.6,0.,1.)*uExcite*.35;
    `,
    outc: OUT,
  });
  const g = new THREE.Mesh(new THREE.CircleGeometry(R, 64).rotateX(-Math.PI / 2), m); g.receiveShadow = true; return g;
}

/** Hall floor: flagstones with a processional runner. */
export function hallFloor(F, w, d) {
  const m = toon({
    key: 'rk-hall-floor', soft: 0.3, amb: 1.1, shade: 0xdcdcf4, uniforms: { ...F }, fhead: FIELD_GLSL + COMMON,
    frag: /* glsl */`
      vec2 p = vHdW.xz; float aa = max(length(fwidth(p))*.7, .003);
      vec4 n1 = texture2D(uNoise, p*.08), n2 = texture2D(uNoise, p*.4);
      vec2 s = slabs(p, vec2(1.8,1.2));
      vec3 c = mix(vec3(.30,.27,.29), vec3(.42,.37,.34), s.y)*(.9+.2*n1.r);
      c *= 1.-.45*(1.-smoothstep(.025,.03+aa,s.x));
      c *= 1.+.1*(1.-smoothstep(.04,.14,s.x));
      // central aisle
      float ax = abs(p.x);
      vec2 s2 = slabs(p+vec2(.0,.3), vec2(1.2,1.2));
      vec3 aisle = mix(vec3(.52,.45,.38), vec3(.62,.54,.45), s2.y)*(.92+.16*n2.r)*(1.-.35*(1.-smoothstep(.02,.025+aa,s2.x)));
      float inA = 1.-smoothstep(2.4-aa,2.4+aa,ax);
      c = mix(c, aisle, inA);
      vec3 red = vec3(.42,.07,.06), gold = vec3(.8,.52,.18);
      float run = 1.-smoothstep(1.25-aa,1.25+aa,ax);
      vec3 rc = red*(.9+.15*n2.a);
      rc = mix(rc, gold, band(ax-1.08,.05,aa));
      vec2 m = vec2(p.x, mod(p.y,3.)-1.5);
      float dia = abs(m.x)+abs(m.y);
      rc = mix(rc, gold*.9, band(dia-.5,.05,aa) + (1.-smoothstep(.2-aa,.2+aa,dia))*.8);
      c = mix(c, rc, run);
      c = mix(c, vec3(.2,.18,.22), band(ax-2.5,.14,aa));
      // medallion
      vec2 mp = p-vec2(0.,8.6); float o = octd(mp);
      float med = 1.-smoothstep(2.3-aa,2.3+aa,o);
      vec3 mc = mix(vec3(.24,.22,.27), vec3(.62,.55,.46), 1.-smoothstep(1.3-aa,1.3+aa,o));
      mc = mix(mc, gold, band(o-2.1,.07,aa)+band(o-1.6,.06,aa));
      mc *= 1.-.2*step(.75,o)*step(o,1.3)*step(0.,mp.x+mp.y);
      c = mix(c, mc, med);
      c *= mix(1.,.55,smoothstep(4.5,9.,ax));
      diffuseColor.rgb = c;
      vec3 glowC = vec3(0.);
    `,
    outc: OUT,
  });
  const g = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), m); g.receiveShadow = true; return g;
}
