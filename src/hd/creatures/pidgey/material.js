import * as THREE from 'three';
import { toon } from '../../shared.js';

const f = (x) => x.toFixed(4);

// Smooth a closed outline. Points are [x, y] (smooth) or [x, y, 1] (sharp corner).
function outline(pts, sub = 4) {
  const n = pts.length, out = [];
  for (let i = 0; i < n; i++) {
    const a = pts[(i + n - 1) % n], b = pts[i], c = pts[(i + 1) % n], d = pts[(i + 2) % n];
    const tb = b[2] ? [0, 0] : [(c[0] - a[0]) * 0.5, (c[1] - a[1]) * 0.5];
    const tc = c[2] ? [0, 0] : [(d[0] - b[0]) * 0.5, (d[1] - b[1]) * 0.5];
    const k = b[2] && c[2] ? 1 : sub;
    for (let j = 0; j < k; j++) {
      const t = j / k, t2 = t * t, t3 = t2 * t;
      const h = [2 * t3 - 3 * t2 + 1, t3 - 2 * t2 + t, -2 * t3 + 3 * t2, t3 - t2];
      out.push([0, 1].map((i2) => h[0] * b[i2] + h[1] * tb[i2] + h[2] * c[i2] + h[3] * tc[i2]));
    }
  }
  return out;
}
function polyFn(name, pts, sub) {
  const o = outline(pts, sub);
  return `float ${name}(vec2 p){ const vec2 v[${o.length}] = vec2[${o.length}](${o.map((p) => `vec2(${f(p[0])},${f(p[1])})`).join(',')});
  float d = dot(p-v[0],p-v[0]); float s = 1.;
  for (int i=0, j=${o.length - 1}; i<${o.length}; j=i, i++) { vec2 e=v[j]-v[i]; vec2 w=p-v[i]; vec2 b=w-e*clamp(dot(w,e)/dot(e,e),0.,1.); d=min(d,dot(b,b));
    bvec3 c=bvec3(p.y>=v[i].y,p.y<v[j].y,e.x*w.y>e.y*w.x); if(all(c)||all(not(c))) s=-s; }
  return s*sqrt(d); }\n`;
}

// Face chart: x = arc length back from the beak, y = height above head center.
const EYE = [0.112, 0.012];
const MASK = [
  [0.05, -0.002, 1], [0.09, 0.042], [0.15, 0.06], [0.215, 0.046], [0.262, 0.006], [0.274, -0.04, 1],
  [0.2, -0.114, 1], [0.213, -0.064], [0.186, -0.034], [0.135, -0.024], [0.09, -0.016],
];
const WHITE = [
  [0.068, 0.003, 1], [0.097, 0.031], [0.135, 0.045], [0.17, 0.041, 1], [0.168, 0.008], [0.149, -0.016], [0.108, -0.012],
];
// cream face region; its rear edge hides inside the mask
const FACE = [
  [-0.1, -0.4, 1], [-0.1, 0.12, 1], [0.06, 0.12, 1], [0.1, 0.035, 1], [0.2, 0.03, 1], [0.255, -0.035, 1], [0.2, -0.11, 1], [0.17, -0.15], [0.16, -0.4, 1],
];

const PAL = {
  normal: { brown: 0xb97c43, brownD: 0x8c5431, brownL: 0xd9a05e, cream: 0xf7e7b6, creamD: 0xdcc092, beak: 0xe6a3ad, beakD: 0xc07a8c, foot: 0xe6a2aa, footD: 0xbf788a, mask: 0x2c2230 },
  shiny: { brown: 0xb3a23e, brownD: 0x7f7628, brownL: 0xd8c862, cream: 0xf8eebd, creamD: 0xdfcd92, beak: 0xe9cf68, beakD: 0xbf9f40, foot: 0xe6cb66, footD: 0xbb9c40, mask: 0x2e2a22 },
};

const VHEAD = `attribute vec4 aD; attribute vec4 aE; varying vec4 vD; varying vec4 vE; uniform vec4 uFluff;`;
const VERT = `vD = vec4(aD.x*255., aD.y, aD.z, aD.w*2.-1.); vE = vec4(aE.x, aE.yzw*2.-1.);
if (vD.x < .5 || (vD.x > 4.5 && vD.x < 5.5)) {
  float torso = 1. - smoothstep(.46, .6, position.y);
  float rip = sin(position.y*30. - uFluff.z*32. + position.x*18. + vE.x*6.) * uFluff.y;
  float amt = (uFluff.x + rip*.35) * torso;
  if (vD.x > 4.5) amt += vD.z*vD.z*(uFluff.x*1.2 + rip*1.5);
  transformed += objectNormal * amt;
}`;

const FHEAD = `varying vec4 vD; varying vec4 vE;
uniform vec3 uHead; uniform vec3 uC[11]; uniform vec4 uEye; uniform vec4 uEye2; uniform vec3 uGlow;
${polyFn('sdMask', MASK)}${polyFn('sdFace', FACE, 3)}${polyFn('sdWhite', WHITE)}
float gSpec = 0.; float gEmit = 0.; float gAO = 1.; float gDark = 0.;
float fill(float d){ float w = max(fwidth(d), 1e-5)*.75; return 1.-smoothstep(-w, w, d); }
// overlapping scallops, returns 0..1 shade inside each feather
float scallop(vec2 g){
  vec2 r = g; float row = floor(r.y); r.x += mod(row,2.)*.5;
  vec2 f = fract(r) - vec2(.5, 0.);
  float d = length(vec2(f.x*1.1, (f.y-.1)*.75));
  return smoothstep(.25, .62, d);
}
`;

const FRAG = `
{
vec3 brown=uC[0], brownD=uC[1], brownL=uC[2], cream=uC[3], creamD=uC[4], beak=uC[5], beakD=uC[6], foot=uC[7], footD=uC[8], mask=uC[9], claw=uC[10];
int part = int(vD.x+.5); float ao=vD.y, s=vD.z, c=vD.w, seed=vE.x, face=vE.y, ex=vE.z;
vec3 col = cream; vec3 p = vHdL;
vec3 creamBody = mix(creamD, cream, smoothstep(.1, .42, p.y));
if (part == 0) {
  vec3 q = p - uHead; vec3 m = vec3(abs(q.x), q.y, q.z);
  float az = atan(m.x, m.z + 1e-6);
  vec2 fc = vec2(az*.14 + .018, q.y);
  vec3 b = p - vec3(0., .36, -.01);
  float baz = atan(abs(b.x), b.z + 1e-6);
  // boundary between the cream front and the brown back
  float edge = mix(2.6, 1.15, smoothstep(.22, .46, p.y));
  float dBody = (edge - baz) * .2;
  float dHead = q.y > -.3 ? -sdFace(fc) : 0.;
  float cr = fill(-mix(dBody, dHead, smoothstep(.42, .5, p.y)));
  vec3 br = mix(brownD, brown, smoothstep(.18, .55, p.y));
  br = mix(br, brownL, smoothstep(.45,.75,p.y)*.25);
  float sc = scallop(vec2(p.x*16., (p.y - p.z*.8)*13.));
  br *= 1. - .07*sc*(1.-smoothstep(.45,.55,p.y));
  vec3 cm = creamBody;
  float bibY = .245 + .075*pow(min(baz/1.08,1.3),2.);
  float under = smoothstep(bibY-.1, bibY+.01, p.y)*(1.-smoothstep(bibY+.03,bibY+.1,p.y))*(1.-smoothstep(1.05,1.4,baz));
  cm = mix(cm, creamD*.85, under*.85);
  col = mix(br, cm, cr);
  if (q.y > -.2 && fc.x < .36) {
    float mk = fill(sdMask(fc));
    col = mix(col, mask, mk); gDark = mk;
    // eye. uEye: close, anger, gaze x, gaze y. uEye2: happy, pain, pupil scale, wide
    vec2 e = fc - vec2(${f(EYE[0])}, ${f(EYE[1])});
    float dw = sdWhite(fc) - uEye2.w*.004;
    float lid = mix(.06, -.04, uEye.x) + e.x*(.15 + uEye.y*.5) - uEye.y*.024;
    float alt = step(.5, max(uEye2.x, uEye2.y));
    float wh = fill(max(dw, e.y - lid)) * (1.-alt) * (1.-step(.97,uEye.x));
    vec2 pc = e - vec2(-.004 + uEye.z*.012, .012 + uEye.w*.006);
    float pr = length(pc / (vec2(.0125, .027) * uEye2.z));
    float pu = fill((pr-1.)*.015);
    vec3 ec = mix(vec3(.97,.97,1.), mix(vec3(.012,.01,.016), vec3(.1,.055,.05), smoothstep(.0,-.02,pc.y)), pu);
    float hl = fill(length(pc - vec2(-.004, .008)) - .0052)*pu;
    ec = mix(ec, vec3(1.), hl);
    col = mix(col, ec, wh);
    gEmit = wh*(1.-pu+hl);
    float shut = smoothstep(.75, 1., uEye.x) * (1.-alt);
    float ln = max(abs(e.y + .002 - e.x*.2 - 5.*e.x*e.x) - .003, abs(e.x-.01) - .032);
    vec2 hq = e - vec2(.012, -.008);
    float arc = max(abs(length(hq*vec2(.85,1.)) - .024) - .0055, -hq.y - .002);
    vec2 pq = e - vec2(-.01, .008);
    float chev = max(abs(abs(pq.y) - pq.x*.5) - .0055, max(-pq.x - .004, pq.x - .042));
    float mark = max(max(fill(ln)*shut*.45, fill(arc)*step(.5,uEye2.x)), fill(chev)*step(.5,uEye2.y));
    col = mix(col, vec3(.95), mark);
    gEmit = max(gEmit, mark);
  }
} else if (part == 1) {
  col = mix(beakD, beak, smoothstep(0., .7, c));
  col = mix(col, beak*1.08, smoothstep(.5,1.,s)*.5);
  col = mix(col, vec3(.42,.07,.09), fill(c + .3));
  gSpec = 1.;
} else if (part == 2) {
  col = mix(vec3(.25,.03,.05), vec3(.6,.14,.16), smoothstep(.6,1.,s));
} else if (part == 3) {
  col = mix(footD, foot, ex > .5 ? .8 : smoothstep(-.9, .5, c));
  gSpec = .3;
} else if (part == 4) {
  col = mix(vec3(.72,.72,.84), claw, smoothstep(0.,.6,s)); gSpec = 1.;
} else if (part == 5) {
  col = mix(creamBody, creamD*.93, smoothstep(.5, 1., abs(c))*smoothstep(.4,.9,s)*.7);
  if (face<0.) col = creamD*.8;
} else if (part == 6) {
  col = mix(brownD, brown, smoothstep(0., .45, s)); col = mix(col, brownL, smoothstep(.45, 1., s)*.7);
  col = mix(col, brownL, (1.-smoothstep(0.,.5,abs(c)))*.15);
} else if (part == 7) {
  col = mix(creamD, cream, smoothstep(0., .45, s));
} else if (part == 8) {
  col = mix(brownD, brown, smoothstep(.1, .7, s));
  col = mix(col, brownL, smoothstep(.7,1.,s)*.4 + (1.-smoothstep(0., .07, abs(c)))*.3);
  col *= 1.-.1*smoothstep(.6,1.,abs(c));
} else if (part == 9) {
  col = mix(creamD*.88, cream, smoothstep(.4, .9, s));
  col = mix(col, creamD, (1.-smoothstep(0., .07, abs(c)))*.45*(1.-s*.5) + smoothstep(.65,1.,abs(c))*.35);
  if (face < 0.) col = mix(mix(brown, brownL, .2), creamD, smoothstep(.45, .8, s)*.85);
} else if (part == 11) {
  col = mix(brown, brownL, .12*(1.-s));
  col = mix(col, mix(brown, brownL, .2), (1.-smoothstep(-.7, -.2, face))*.8);
} else {
  col = mix(brownD, brown, (ex > .5 ? .9 : .65) + (ex > .5 ? .1 : .35)*smoothstep(.3, .8, s));
  if (ex > .5) col = mix(col, brownL, .1);
  col = mix(col, brownL, smoothstep(.6, 1., s)*.4*(.5+.5*seed));
  col *= 1. - .08*smoothstep(.65,1.,abs(c));
  if (face < 0.) col = mix(brown, brownL, .2);
}
gAO = ao;
col *= mix(vec3(.6,.52,.62), vec3(1.), ao);
diffuseColor.rgb = col;
}`;

const OUTC = `
{
  vec3 V = normalize(vViewPosition);
  float fr = 1. - max(dot(normal, V), 0.);
  // soft sky fill on the shadow side keeps the silhouette readable
  vec3 wn = transformDirectionByInverseViewMatrix(normal, viewMatrix);
  outgoingLight += diffuseColor.rgb * vec3(.10,.11,.16) * (.5+.5*wn.y) * (1.-hdLit) * gAO;
  outgoingLight += diffuseColor.rgb * vec3(.5,.55,.7) * smoothstep(.6,.9,fr) * .18 * (1.-gDark);
  if (gSpec > 0.) { vec3 H = normalize(V + normalize(vec3(.3,.8,.5))); outgoingLight += vec3(1.,.97,.95)*smoothstep(.93,.96,dot(normal,H))*.22*gSpec; }
  outgoingLight = mix(outgoingLight, max(outgoingLight, diffuseColor.rgb*.8), gEmit);
  outgoingLight += uGlow * (.4 + fr*2.);
}
`;

export function makeMaterial(shiny, head) {
  const P = shiny ? PAL.shiny : PAL.normal;
  const cols = ['brown', 'brownD', 'brownL', 'cream', 'creamD', 'beak', 'beakD', 'foot', 'footD', 'mask'].map((k) => new THREE.Color(P[k]));
  cols.push(new THREE.Color(0xf4f2f6));
  const uniforms = {
    uHead: { value: head }, uC: { value: cols },
    uEye: { value: new THREE.Vector4(0, 0, 0, 0) }, uEye2: { value: new THREE.Vector4(0, 0, 1, 0) },
    uFluff: { value: new THREE.Vector4() }, uGlow: { value: new THREE.Color(0, 0, 0) },
  };
  return toon({ character: true, rim: 0.35, soft: 0.14, ramp: 0.0, key: 'pidgey1', uniforms, vhead: VHEAD, vert: VERT, fhead: FHEAD, frag: FRAG, outc: OUTC });
}
