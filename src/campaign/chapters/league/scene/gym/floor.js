import * as THREE from 'three';
import { toon } from '../../../../../hd/shared.js';
import { detailTextures } from '../../../../../hd/terrain/bake.js';
import { FIELD_GLSL } from '../../../../../hd/arenas/rock/stone.js';
import { GYM } from '../../layout/gym.js';
import { DYN_GLSL } from './kit.js';
import { LIST, ROOMS, SWITCHES, mid } from './plan.js';

// The gym floor: paving, inlays, arrow tiles, switches and their grooves, all in one shader.

const f = (v) => v.toFixed(3);
const v2 = (a) => `vec2(${f(a[0])},${f(a[1])})`;
const v4 = (r) => `vec4(${r.map(f).join(',')})`;
const STYLE = { foyer: 0, neck: 3, hall1: 1, hall2: 1, lane1: 3, lane2: 3, vaultDoor: 5, vault: 4, throne: 2 };
export const TILE = 1.0; // half size of an arrow tile

export function makeFloor(F, U) {
  const T = detailTextures();
  const arrows = GYM.arrows, sw = SWITCHES.filter((s) => s.at);
  const NA = Math.max(1, arrows.length), NS = Math.max(1, sw.length);
  const uA = arrows.map(() => new THREE.Vector2(1, 0)), uS = sw.map(() => new THREE.Vector2(0, 0));
  const uRide = { value: new THREE.Vector4(0, 0, 0, 0) };

  const dist = LIST.map(([, r]) => `d = min(d, rbox(p, ${v4(r)}));`).join('\n');
  // halls win over the passages that overlap them
  const order = [...LIST].sort((a, b) => (STYLE[b[0]] === 3 || STYLE[b[0]] === 5) - (STYLE[a[0]] === 3 || STYLE[a[0]] === 5));
  const pick = order.map(([n, r]) => `if (rbox(p, ${v4(r)}) < .001) { st = ${STYLE[n] ?? 1}; R = ${v4(r)}; }`).join('\n');

  const arrowCode = arrows.map((a, i) => {
    const dx = a.path[0][0] - a.at[0], dz = a.path[0][1] - a.at[1], l = Math.hypot(dx, dz) || 1;
    return `arrow(${v2(a.at)}, ${v2([dx / l, dz / l])}, uA[${i}], ${a.bonus ? '1.' : '0.'}, p, aa, c, g, sheen);`;
  }).join('\n');
  const swCode = sw.map((s, i) => {
    let acc = 0, total = 0;
    for (let j = 0; j < s.groove.length - 1; j++) total += Math.hypot(s.groove[j + 1][0] - s.groove[j][0], s.groove[j + 1][1] - s.groove[j][1]);
    let code = '';
    for (let j = 0; j < s.groove.length - 1; j++) {
      const a = s.groove[j], b = s.groove[j + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      code += `groove(${v2(a)}, ${v2(b)}, ${f(acc)}, ${f(total)}, uS[${i}], ${s.bonus ? '1.' : '0.'}, p, aa, c, g);\n`;
      acc += l;
    }
    return code + `plate(${v2(s.at)}, uS[${i}], ${s.bonus ? '1.' : '0.'}, p, aa, c, g, sheen);`;
  }).join('\n');

  const [fx, fz] = mid(ROOMS.foyer), [tx] = mid(ROOMS.throne), [vx, vz] = mid(ROOMS.vault);
  const gio = GYM.spots.giovanni, per = GYM.spots.persian;

  const head = FIELD_GLSL + DYN_GLSL + /* glsl */`
uniform sampler2D uPaint; uniform sampler2D uRock;
uniform vec2 uA[${NA}]; uniform vec2 uS[${NS}]; uniform vec4 uRide;
float band(float d, float w, float aa){ return 1.-smoothstep(w-aa, w+aa, abs(d)); }
float fill(float d, float aa){ return 1.-smoothstep(-aa, aa, d); }
float rbox(vec2 p, vec4 r){ vec2 c = (r.xy+r.zw)*.5, h = (r.zw-r.xy)*.5; vec2 q = abs(p-c)-h; return length(max(q,0.))+min(max(q.x,q.y),0.); }
vec2 slabs(vec2 p, vec2 sz){
  p /= sz; float r = floor(p.y); p.x += mod(r,2.)*.5;
  vec2 id = floor(p), q = fract(p); vec2 e = min(q,1.-q)*sz; return vec2(min(e.x,e.y), hdHash(id+3.1));
}
vec3 slabbed(vec3 c, float ed, float aa, float w){
  float fade = 1.-smoothstep(w*1.5, w*6., aa);
  c *= 1.+.14*(1.-smoothstep(w, w*4., ed))*fade;
  return c*(1.-.55*(1.-smoothstep(w-aa*.5, w+aa, ed))*fade);
}
float sdSeg(vec2 p, vec2 a, vec2 b, out float t){ vec2 pa = p-a, ba = b-a; t = clamp(dot(pa,ba)/max(dot(ba,ba),1e-5),0.,1.); return length(pa-ba*t); }
float leaf(vec2 p, float len, float w){ float t = clamp(p.y/len,0.,1.); float ww = pow(max(sin(t*3.14159),0.),.9)*w*(1.15-t*.4); return max(abs(p.x)-ww, max(-p.y, p.y-len)); }
vec2 rot(vec2 p, float a){ float c = cos(a), s = sin(a); return vec2(c*p.x-s*p.y, s*p.x+c*p.y); }
// Earth Badge sprig, y up, about 2 units tall
float sprig(vec2 p){
  vec2 q = vec2(abs(p.x), p.y);
  float d = leaf(q-vec2(0.,-.72), 1.78, .56);
  // notches between the lobes
  for (int i = 0; i < 3; i++) { vec2 n = rot(q-vec2(.16, -.42+float(i)*.4), .75); d = max(d, -max(abs(n.x)-.035, -n.y)); }
  return min(d, max(q.x-.08, abs(q.y+.8)-.28));
}
const vec3 GOLD = vec3(.80,.48,.14), BRONZE = vec3(.42,.22,.09), INK = vec3(.045,.038,.05), JADE = vec3(.06,.34,.15);

void arrow(vec2 at, vec2 dir, vec2 s, float bonus, vec2 p, float aa, inout vec3 c, inout vec3 g, inout float sheen){
  vec2 o = p-at; if (max(abs(o.x),abs(o.y)) > 2.6) return;
  vec2 q = vec2(dot(o, vec2(-dir.y, dir.x)), dot(o, dir));
  float live = s.x, hit = s.y;
  vec3 hot = mix(vec3(1.,.46,.06), vec3(1.,.08,.10), bonus);
  vec3 core = mix(vec3(1.,.78,.36), vec3(1.,.45,.4), bonus);
  float d = max(max(abs(q.x),abs(q.y)), (abs(q.x)+abs(q.y))*.62) - ${f(TILE)};
  // halo on the paving
  float halo = exp(-max(d,0.)*3.2)*(1.-smoothstep(1.6,2.5,length(o)));
  g += hot*halo*(.16*live*(.8+.2*sin(uTime*3.+at.x)) + hit*.9)*step(0.,d);
  float inside = fill(d, aa);
  if (inside <= 0.) return;
  vec3 t = INK*1.3 + vec3(.02,.012,.008);
  // inner panel
  float rim = band(d+.07, .07, aa);
  float rim2 = band(d+.24, .025, aa);
  // chevrons marching forward
  float ch = 0., lit = 0.;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    vec2 k = q - vec2(0., (fi-1.)*.42 - .02);
    float e = abs(k.y + abs(k.x)*.85 - .16) - .1;
    e = max(e, abs(k.x)-.5);
    float m = fill(e, aa);
    float ph = fract(uTime*(.9+hit*3.) - fi*.22 + at.x*.13 + at.y*.07);
    float w = .55 + .75*smoothstep(.0,.15,ph)*(1.-smoothstep(.15,.6,ph));
    ch = max(ch, m); lit = max(lit, m*w);
  }
  // dim engraved state
  t = mix(t, BRONZE*.8, ch);
  t = mix(t, BRONZE*.8, rim);
  t = mix(t, BRONZE*.4, rim2);
  float on = max(live, hit);
  vec3 em = mix(hot, core, clamp(lit-.6,0.,1.)*.7+hit*.5)*lit*1.7;
  em += hot*rim*1.1 + hot*rim2*.7;
  em += hot*.10*(1.-smoothstep(.2,1.,length(q)));
  // corner studs
  vec2 cq = abs(q)-.6; em += core*fill(abs(cq.x)+abs(cq.y)-.06, aa)*1.2;
  g = mix(g, em*on*(1.+hit), inside);
  c = mix(c, t, inside);
  sheen = mix(sheen, 1.4, inside);
}

void groove(vec2 a, vec2 b, float s0, float total, vec2 s, float bonus, vec2 p, float aa, inout vec3 c, inout vec3 g){
  float t; float d = sdSeg(p, a, b, t); if (d > 1.) return;
  float along = s0 + t*length(b-a);
  vec3 hot = mix(vec3(1.,.25,.06), vec3(1.,.08,.3), bonus);
  vec3 done = mix(vec3(.35,1.,.45), vec3(1.,.3,.2), bonus);
  float cut = fill(d-.16, aa);
  c = mix(c, BRONZE, band(d-.2, .04, aa));
  c = mix(c, INK, cut);
  float core = fill(d-.07, aa);
  float front = s.y*(total+1.);
  float on = 1.-smoothstep(front-1., front, along);
  on *= step(.001, s.y);
  float flow = .5+.5*sin(along*2.2-uTime*3.);
  float idle = smoothstep(.55,1.,flow)*.6 + .3;
  g += core*mix(hot*idle, done*(.8+.5*flow), on);
  g += done*exp(-d*5.)*.12*on;
  g += vec3(1.,.8,.5)*exp(-abs(along-front+1.)*2.)*exp(-d*3.)*step(.001,s.y)*step(s.y,.999)*1.5;
}

void plate(vec2 at, vec2 s, float bonus, vec2 p, float aa, inout vec3 c, inout vec3 g, inout float sheen){
  vec2 o = p-at; float r = length(o); if (r > 2.4) return;
  vec3 hot = mix(vec3(1.,.22,.06), vec3(1.,.08,.3), bonus);
  vec3 done = mix(vec3(.35,1.,.45), vec3(1.,.3,.2), bonus);
  vec3 col = mix(hot, done, s.x);
  float pulse = mix(.7+.3*sin(uTime*4.), 1., s.x);
  g += col*exp(-max(r-1.05,0.)*3.)*.22*pulse*step(1.05,r)*(1.-smoothstep(1.8,2.4,r));
  float m = fill(r-1.08, aa); if (m <= 0.) return;
  float ang = atan(o.y,o.x);
  vec3 t = INK*1.4;
  t = mix(t, BRONZE*1.1, band(r-1.,.08,aa));
  // gear teeth
  float teeth = step(.5, fract(ang/6.2832*16.))*band(r-.84,.06,aa);
  t = mix(t, GOLD*.7, teeth);
  float inner = fill(r-(.66-s.x*.05), aa);
  float shade = .8+.4*dot(o/max(r,1e-3), vec2(.6,-.8))*(1.-s.x);
  t = mix(t, mix(vec3(.30,.10,.05), vec3(.10,.16,.10), s.x)*shade*(.8+.3*smoothstep(.6,0.,r)), inner);
  t = mix(t, GOLD*.8, band(r-.66,.035,aa));
  float ring = band(r-.76,.045,aa);
  float dia = abs(o.x)+abs(o.y);
  float mark = max(band(dia-.36,.05,aa), fill(dia-.16,aa));
  vec3 em = col*(ring*1.8 + mark*1.6 + inner*.12)*pulse;
  g = mix(g, em, m);
  c = mix(c, t, m); sheen = mix(sheen, 1.2, m);
}

vec3 medallion(vec2 o, float R, float aa, inout float g, vec3 base){
  float r = length(o)/R; float e = aa/R;
  vec3 c = base;
  c = mix(c, GOLD*.85, band(r-.97,.025,e));
  c = mix(c, BRONZE, band(r-.78,.02,e));
  float ang = atan(o.y,o.x)/6.2832;
  float tk = (fract(ang*24.)-.5)*6.2832*r/24.;
  c = mix(c, GOLD*.7, fill(abs(tk)+abs(r-.875)-.045, e));
  vec2 q = vec2(o.x, -o.y)/R*1.6;
  float d = sprig(q);
  c = mix(c, GOLD, fill(d-.09, e*1.5));
  c = mix(c, JADE*(q.x > 0. ? .7 : 1.05)*(.8+.3*q.y), fill(d, e*1.5));
  c = mix(c, GOLD, band(q.x,.025,e*1.5)*fill(d+.05,e*1.5));
  g = max(g, fill(d, e*1.5));
  return c;
}
`;

  const frag = /* glsl */`
    vec2 p = vHdW.xz; float aa = max(length(fwidth(p))*.7, .003);
    vec4 n1 = texture2D(uNoise, p*.06), n2 = texture2D(uNoise, p*.21), p1 = texture2D(uPaint, p*.13), p2 = texture2D(uPaint, p*.37);
    float d = 1e3; ${dist}
    int st = 1; vec4 R = ${v4(ROOMS.hall1)};
    ${pick}
    vec2 ctr = (R.xy+R.zw)*.5, hs = (R.zw-R.xy)*.5, o = p-ctr;
    float edge = -rbox(p, R);
    float along = abs(abs(o.x)-hs.x) < abs(abs(o.y)-hs.y) ? p.y : p.x;
    vec3 c; vec3 g = vec3(0.); float sheen = .6; float grain = (.86+.28*n1.r)*(.93+.14*p1.r)*(.96+.08*p2.a);
    vec3 dark = vec3(.085,.072,.085), dark2 = vec3(.13,.105,.115);
    vec3 ochre = vec3(.40,.235,.11), ochre2 = vec3(.30,.165,.08), sand = vec3(.50,.34,.19);

    if (st == 1) {
      // training halls: an earthen court framed by basalt paving
      vec2 s1 = slabs(o+vec2(.3,.1), vec2(2., 1.));
      vec3 pave = slabbed(mix(dark*1.25, dark2*1.45, s1.y), s1.x, aa, .025);
      vec2 inner = hs-vec2(2.6, 2.0);
      vec2 iq = abs(o)-inner;
      float court = max(max(iq.x, iq.y), (iq.x+iq.y+2.2)*.7071);
      // packed ochre earth with raked rings and worn flags showing through
      vec4 rk = texture2D(uRock, p*.06);
      float rr = length(o*vec2(.55,1.));
      vec3 earth = mix(ochre2, ochre, smoothstep(.25,.75,n1.r*.6+n2.g*.4));
      earth = mix(earth, sand*.8, smoothstep(.55,.8,p1.g)*.35);
      float rake = sin(rr*9.+n1.g*3.)*.5+.5;
      earth *= .93+.1*rake;
      earth *= .92+.16*rk.b;
      earth = mix(earth, earth*vec3(.55,.45,.45), smoothstep(.3,.8,rk.a)*smoothstep(.45,.65,n1.g)*.8);
      // inlaid stone courses across the court
      vec2 q = o/2.; vec2 id = floor(q), fr = fract(q); float h = hdHash(id+ctr);
      vec2 e2 = min(fr,1.-fr)*2.;
      float flag = step(.72, h)*fill(max(abs(fr.x-.5),abs(fr.y-.5))*2.-.86+(n2.r-.5)*.25, aa);
      vec3 fc = mix(sand*.75, ochre*1.05, fract(h*7.))*(.9+.2*p1.r);
      earth = mix(earth, fc, flag*.75);
      earth *= 1.-.25*band(max(abs(fr.x-.5),abs(fr.y-.5))*2.-.9+(n2.r-.5)*.25, .04, aa)*step(.72,h);
      // inlaid border course and a quiet lattice, the same under every tile
      earth = mix(earth, dark2*1.3, band(court+.7,.16,aa)*.85);
      earth = mix(earth, GOLD*.65, band(abs(court+.7)-.17,.025,aa));
      vec2 lq = abs(fract(rot(o,.785398)/2.8284)-.5)*2.8284;
      float lat = band(min(lq.x,lq.y),.03,aa)*fill(court+.9,aa);
      earth = mix(earth, dark2*1.4, lat*.45);
      earth = mix(earth, GOLD*.6, fill(lq.x+lq.y-.16,aa)*fill(court+.9,aa)*.7);
      c = mix(pave, earth, fill(court, aa));
      c *= 1.-.3*(1.-smoothstep(0.,.5,-court))*step(court,0.);
      c = mix(c, GOLD*.8, band(court-.06,.06,aa));
      c = mix(c, BRONZE, band(court-.3,.03,aa));
      // frieze
      float z2 = abs(fract(along/1.2)-.5)*2.;
      c = mix(c, BRONZE*1.3, band(edge-.75-(z2-.5)*.4, .05, aa));
      c = mix(c, BRONZE, band(edge-1.15,.03,aa));
      sheen = mix(1.2, .15, fill(court,aa));
    } else if (st == 0 || st == 2) {
      // foyer and throne hall: polished basalt
      vec2 q = rot(o, .785398)/1.5;
      vec2 id = floor(q), fr = fract(q); vec2 e2 = min(fr,1.-fr)*1.5;
      float h = hdHash(id+7.), chk = mod(id.x+id.y,2.);
      c = mix(mix(dark, dark2, h), mix(ochre2*.75, ochre*.7, h), chk*(st == 2 ? .55 : .8));
      float vein = smoothstep(.02,0.,abs(n2.r-.5))*.5;
      c += vein*vec3(.06,.045,.03);
      c = slabbed(c, min(e2.x,e2.y), aa, .02);
      sheen = 1.6;
      float bz = fill(edge-.9, aa);
      c = mix(c, ochre*.8*(.9+.2*n2.g), bz);
      float z2 = abs(fract(along/1.)-.5)*2.;
      c = mix(c, dark, band(edge-.5-(z2-.5)*.35, .06, aa));
      c = mix(c, GOLD*.8, band(edge-.9,.05,aa));
    } else if (st == 3) {
      bool vert = hs.y >= hs.x*.45;
      float ax = vert ? o.x : o.y, al = vert ? o.y : o.x, hw = vert ? hs.x : hs.y;
      vec2 s2 = slabs(vec2(ax, al), vec2(1., 1.));
      c = slabbed(mix(dark2, dark2*1.5, s2.y), s2.x, aa, .025);
      c = mix(c, GOLD*.7, band(abs(ax)-(hw-.55), .05, aa));
      sheen = 1.;
    } else {
      // vault: riveted steel plates
      vec2 q = p/1.5; vec2 id = floor(q), fr = fract(q); vec2 e2 = min(fr,1.-fr)*1.5;
      float h = hdHash(id);
      c = slabbed(mix(vec3(.07,.07,.09), vec3(.11,.11,.13), h), min(e2.x,e2.y), aa, .025);
      vec2 cq = abs(fr-.5)*1.5-.62;
      c += .08*fill(length(cq)-.04, aa);
      vec2 tr = rot(p, .785)*6.; float tread = step(.5, mod(floor(tr.x)+floor(tr.y),2.))*fill(length((fract(tr)-.5)*vec2(1.,3.))-.35, .1);
      c *= 1.+tread*.18;
      float hz = step(.5, fract((along+edge)*1.6));
      c = mix(c, mix(INK, vec3(.55,.36,.05), hz), band(edge-.45,.14,aa)*.8);
      sheen = 1.3;
    }
    c *= grain;

    // processional runner from the door into the first hall
    {
      float ax = abs(p.x-${f(GYM.exit[0])});
      float run = fill(ax-1.25, aa)*step(${f(ROOMS.hall1[3] - 1.6)}, p.y);
      vec3 rc = vec3(.26,.035,.04)*(.88+.2*p2.a);
      rc = mix(rc, GOLD*.8, band(ax-1.08,.05,aa));
      vec2 m = vec2(p.x-${f(GYM.exit[0])}, mod(p.y,2.4)-1.2);
      float dia = abs(m.x)+abs(m.y);
      rc = mix(rc, GOLD*.75, band(dia-.45,.045,aa)+fill(dia-.17,aa));
      rc = mix(rc, GOLD*.8, band(p.y-${f(ROOMS.hall1[3] - 1.45)},.05,aa));
      c = mix(c, rc, run); sheen = mix(sheen, 0., run);
      vec2 mo = p-${v2([fx, fz])}; float mr = length(mo);
      if (mr < 2.2) { float gg = 0.; vec3 mc = medallion(mo, 2.1, aa, gg, dark*1.2*grain); float k = fill(mr-2.1,aa); c = mix(c, mc, k); sheen = mix(sheen,1.5,k); g += JADE*gg*.25; }
    }
    // throne hall
    if (st == 2 || (st == 3 && p.y < ${f(ROOMS.throne[3] + 6)} && abs(p.x-${f(tx)}) < 3.)) {
      float ax = abs(p.x-${f(gio[0])});
      float run = fill(ax-1.4, aa)*step(${f(gio[1])}, p.y);
      vec3 rc = vec3(.24,.03,.04)*(.88+.2*p2.a);
      rc = mix(rc, GOLD*.85, band(ax-1.22,.06,aa)+band(ax-1.05,.02,aa));
      vec2 m = vec2(p.x-${f(gio[0])}, mod(p.y,2.6)-1.3);
      float dia = abs(m.x)+abs(m.y);
      rc = mix(rc, GOLD*.8, band(dia-.55,.05,aa)+fill(dia-.22,aa));
      c = mix(c, rc, run); sheen = mix(sheen, 0., run);
      vec2 mo = p-${v2([gio[0], gio[1] + 5])}; float mr = length(mo);
      if (mr < 2.9) {
        float gg = 0.; vec3 mc = medallion(mo, 2.8, aa, gg, dark*grain); float k = fill(mr-2.8,aa);
        c = mix(c, mc, k); sheen = mix(sheen,1.6,k);
        g += mix(JADE*.35, vec3(.55,.04,.03), uGain.z)*gg;
        g += mix(vec3(.5,.28,.08), vec3(.9,.1,.05), uGain.z)*band(mr-2.72,.06,aa)*(.5+.5*sin(atan(mo.y,mo.x)*6.+uTime*2.))*.8;
      }
      // radiating inlay lines
      if (st == 2) {
        float a = atan(mo.y,mo.x)/6.2832*16.; float sp = abs(fract(a+.5)-.5)*6.2832*mr/16.;
        float ray = band(sp,.04,aa)*step(3.,mr)*(1.-run);
        c = mix(c, BRONZE, ray*.8);
        g += vec3(.8,.08,.04)*ray*uGain.z*(.15+.6*pow(.5+.5*sin(mr*1.2-uTime*4.),3.));
        // Persian's cushion
        vec2 po = p-${v2(per)}; float pr = length(po);
        float cu = fill(pr-1.25, aa);
        vec3 cc = vec3(.32,.05,.07)*(.8+.3*(1.-pr/1.25))*(.9+.2*p2.a);
        cc = mix(cc, GOLD, band(pr-1.12,.07,aa)+band(pr-.8,.025,aa));
        c = mix(c, cc, cu); sheen = mix(sheen,0.,cu); g *= 1.-cu;
      }
    }
    // vault sigil
    if (st == 4) {
      vec2 mo = p-${v2([vx + 0.8, vz + 0.6])}; float mr = length(mo);
      c = mix(c, INK*.8, fill(mr-1.9, aa)*.8);
      c = mix(c, vec3(.35,.03,.04), band(mr-1.9,.12,aa)+band(mr-1.6,.03,aa));
      g += vec3(.8,.05,.04)*band(mr-1.9,.05,aa)*.5;
    }

    ${swCode}
    ${arrowCode}

    // light dragged behind a rider
    if (uRide.w > 0.) { float rd = length(p-uRide.xy); g += vec3(1.,.55,.15)*exp(-rd*1.3)*uRide.w*.6; }

    // contact shade along the walls
    c *= mix(.55, 1., smoothstep(-.1, 1.3, -d));
    diffuseColor.rgb = c;
    vec3 glowC = g;
  `;
  const outc = /* glsl */`
    vec4 fld = rkField(vHdW); float sk = rkSun(vHdW,fld);
    vec3 up = vec3(0.,1.,0.);
    vec3 fire = rkFire(vHdW,fld);
    outgoingLight = reflectedLight.indirectDiffuse + reflectedLight.directDiffuse*sk + diffuseColor.rgb*(fire+rkExtra(vHdW,up));
    vec3 Vw = normalize(cameraPosition-vHdW);
    float fr = pow(1.-max(Vw.y,0.), 3.);
    outgoingLight += sheen*(fr*.5+.04)*(uAmbSky*.3 + fire*.5)*(.6+.8*p1.g);
    outgoingLight = vgGrade(outgoingLight, vHdW, diffuseColor.rgb, up);
    outgoingLight += glowC;
    outgoingLight = rkHaze(outgoingLight, vHdW);
  `;
  const mat = toon({ key: 'lg-gym-floor', soft: 0.3, amb: 1.1, shade: 0xd8dcf6,
    uniforms: { ...F, ...U, uPaint: { value: T.paint }, uRock: { value: T.rock }, uA: { value: uA.length ? uA : [new THREE.Vector2()] }, uS: { value: uS.length ? uS : [new THREE.Vector2()] }, uRide },
    fhead: head, frag, outc });

  // non-overlapping quads covering the union of the rooms
  const xs = [...new Set(LIST.flatMap(([, r]) => [r[0], r[2]]))].sort((a, b) => a - b), zs = [...new Set(LIST.flatMap(([, r]) => [r[1], r[3]]))].sort((a, b) => a - b);
  const pos = [], idx = [];
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) {
    const mx = (xs[i] + xs[i + 1]) / 2, mz = (zs[j] + zs[j + 1]) / 2;
    if (!LIST.some(([, r]) => mx > r[0] && mx < r[2] && mz > r[1] && mz < r[3])) continue;
    const b = pos.length / 3;
    pos.push(xs[i], 0, zs[j], xs[i + 1], 0, zs[j], xs[i + 1], 0, zs[j + 1], xs[i], 0, zs[j + 1]);
    idx.push(b, b + 2, b + 1, b, b + 3, b + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, mat); mesh.receiveShadow = true;
  return { mesh, arrows: uA, switches: uS, sw, ride: uRide.value };
}
