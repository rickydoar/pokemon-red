import * as THREE from 'three';
import { rng } from '../../../../core.js';
import { shader } from '../../../shared.js';
import { Kit, K8, TAU, count, surf, metal, glow, prism, boulder, addMesh, BADGE_GLSL } from './kit.js';
import { floorMat } from './mat.js';

// Pieces of the Viridian colosseum.

export const EC = {
  clay: 0x94684c, clayLight: 0xb48c68, clayDark: 0x6a4636, umber: 0x46322c, ochre: 0xb09060,
  basalt: 0x34303a, black: 0x221f28, gold: 0xe8b04a, bronze: 0xa8743a, jade: 0x34b070, lamp: 0xffc070,
  ink: 0x1e1a22, wine: 0x4a1420, moss: 0x16302a,
};

/** Raked earth floor inlaid with dark stone and gold. */
export function earthFloor(F, R, wall) {
  const m = floorMat(F, 'mg-earth-floor', /* glsl */`
    vec2 p = vHdW.xz; float r = length(p), aa = max(length(fwidth(p))*.7, .004);
    vec4 n1 = texture2D(uNoise, p*.035), n2 = texture2D(uNoise, p*.13+.2), p1 = texture2D(uPaint, p*.08), p2 = texture2D(uPaint, p*.29+.3);
    float ang = atan(p.y,p.x), turn = ang/6.2832+.5;
    vec3 soil = mix(vec3(.32,.19,.11), vec3(.47,.31,.18), smoothstep(.25,.75,n1.r*.6+p1.g*.5));
    soil *= (.9+.2*p1.r)*(.92+.16*p2.a);
    // raked furrows, concentric with a gentle wave
    float fr = r*2.2+.35*sin(ang*12.);
    float ff = 1.-smoothstep(.15,.5,aa*2.2);
    float furrow = sin(fr*6.2832);
    vec3 c = soil*(1.+.09*furrow*ff*smoothstep(4.,6.,r));
    // scuffed ground where fighters stand
    float scuff = 1.-smoothstep(1.5,4.5,length(vec2(p.x*1.2,abs(p.y)-4.8))+(n2.r-.5)*2.);
    c = mix(c, soil*1.12, scuff*.7);
    // pebbles
    vec2 pc = floor(p*3.); float ph = hdHash(pc); vec2 po = fract(p*3.)-.5-(vec2(hdHash(pc+1.),hdHash(pc+2.))-.5)*.5;
    c *= 1.-.3*step(.9,ph)*(1.-smoothstep(.08,.14,length(po)))*ff;
    vec3 stone = vec3(.075,.06,.065)*(.85+.3*p1.r), gold = vec3(.85,.52,.14), jade = vec3(.04,.24,.12);
    float g = 0., gl = 0.;
    // eight inlaid wedges of dark stone outside the court line
    float sa = (fract(turn*8.)-.5)*.7854, lat = abs(sin(sa))*r;
    float wedge = lat-(r-9.6)*.3, inW = step(9.6,r)*step(r,11.8);
    c = mix(c, stone*1.3, mgFill(wedge,aa)*inW);
    g += mgBand(wedge,.04,aa)*inW*.8;
    // hairline fissures in the packed earth
    float fis = smoothstep(.9,.99,texture2D(uPaint, p*.06+(n2.rg-.5)*.04).b)*smoothstep(.58,.7,n1.g)*step(5.,r);
    c *= 1.-.35*fis;
    // boundary: a dark ring carrying a gold key pattern
    float ring = mgBand(r-12.6,.9,aa);
    c = mix(c, stone, ring);
    float ku = fract(turn*48.), kv = (r-11.7)/1.8;
    vec2 kq = vec2(ku*1.65, kv*1.8);
    float key = max(mgBand(max(abs(kq.x-.82),abs(kq.y-.9))-.5,.05,aa), mgFill(abs(kq.x-.82)+abs(kq.y-.9)-.2,aa));
    g += key*ring*.8+mgBand(abs(r-12.6)-.82,.05,aa);
    // inner court line
    float court = mgBand(r-9.,.07,aa);
    float tick = mgBand((fract(turn*36.)-.5)*1.57,.05,aa)*mgBand(r-9.3,.25,aa);
    c = mix(c, vec3(.78,.62,.42), max(court,tick)*.55);
    // four arrow marks of the old spinner floor, pointing inward
    vec2 ap = abs(p.x) > abs(p.y) ? vec2(p.y,abs(p.x)) : vec2(p.x,abs(p.y));
    for (int i = 0; i < 2; i++) {
      float yy = ap.y-10.1-float(i)*.7;
      float ar = mgBand(yy+abs(ap.x)*.8-.3,.11,aa)*step(abs(ap.x),.8);
      g += ar*.8;
    }
    // outer paving of dark flags
    if (r > 15.) {
      float rw = 2.2, ri = floor(r/rw), cnt = floor(6.2832*(ri+.5)*rw/3.2);
      float u = turn*cnt+ri*.37, cu = fract(u), cr = fract(r/rw);
      float ed = min(min(cu,1.-cu)*6.2832*r/cnt, min(cr,1.-cr)*rw), h = hdHash(vec2(mod(floor(u),cnt),ri));
      vec3 fl = mix(vec3(.12,.08,.07), vec3(.2,.13,.09), h)*(.9+.2*p1.r);
      fl *= 1.-.5*(1.-smoothstep(.04,.04+aa+.02,ed));
      float spill = smoothstep(15.,17.5,r+(n1.g-.5)*4.);
      c = mix(c, fl, spill);
      float sp = abs(fract(turn*16.+.5)-.5)*6.2832/16.*r;
      g += mgBand(sp,.06,aa)*step(17.,r)*.7;
      c *= mix(1.,.5,smoothstep(${(wall - 5).toFixed(1)},${wall.toFixed(1)},r));
    }
    g += mgBand(r-14.6,.06,aa)*.8;
    // medallion
    float disc = mgFill(r-3.7,aa);
    vec3 mc = stone;
    float sect = abs(fract(turn*16.)-.5);
    mc = mix(mc, vec3(.13,.09,.07), step(.25,sect)*step(2.6,r));
    g = g*(1.-disc)+mgBand(r-3.6,.12,aa)+mgBand(r-3.25,.035,aa)+mgBand(r-2.6,.04,aa);
    g += mgFill(abs(fract(turn*16.+.5)-.5)*1.15+abs(r-2.93)-.16,aa);
    vec2 e = vec2(p.x,-p.y)/2.15+vec2(0.,.07); float ea = aa/2.15;
    float ld = mgLeaf(e);
    float lf = mgFill(ld,ea);
    vec3 lc = mix(jade*1.3, jade*.7, step(0.,e.x))*(.85+.3*p1.g);
    mc = mix(mc, lc, lf);
    float vein = mgBand(e.x,.035,ea)*step(-.7,e.y)*step(e.y,.85);
    vec2 vq = vec2(abs(e.x), e.y);
    vein = max(vein, mgBand(mod(vq.y-vq.x*.9,.38)-.19,.025,ea)*step(vq.x,.26)*step(-.3,e.y)*step(e.y,.7)*lf);
    g += mgBand(ld-.03,.035,ea)+vein*.9;
    gl += lf;
    c = mix(c, mc, disc);
    g = clamp(g,0.,1.);
    c = mix(c, gold, g);
    diffuseColor.rgb = c;
    float sheen = .15+g*1.5+disc*.5;
    vec3 glowC = gold*g*(.06+uExcite*.5)+vec3(.1,.8,.35)*gl*(.12+.08*sin(uTime*1.5)+uExcite*1.2);
  `, { head: BADGE_GLSL });
  const g = new THREE.Mesh(new THREE.CircleGeometry(R, 96).rotateX(-Math.PI / 2), m); g.receiveShadow = true; g.name = 'mg-floor'; return g;
}

/** One bay of an arcade in the XY plane: piers, a round arch and spandrels. */
export function arcade(K, w, h, ow, spring, depth, { col = EC.clay, trim = EC.clayLight, n = 8, key = EC.gold } = {}) {
  const r = ow / 2, pts = [[-w / 2, 0], [-r, 0]];
  for (let i = 0; i <= n; i++) { const a = Math.PI - (i / n) * Math.PI; pts.push([Math.cos(a) * r, spring + Math.sin(a) * r]); }
  pts.push([r, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]);
  surf(K, col, K8.brick); K.extrude(pts, -depth, 0, { b: 0, back: false, ks: 0.7 });
  // archivolt
  const t = Math.min(0.45, (w - ow) * 0.3);
  surf(K, trim, K8.cut);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI, b = ((i + 1) / n) * Math.PI, P = (q, rr, z) => [Math.cos(q) * rr, spring + Math.sin(q) * rr, z];
    K.face([P(a, r, 0.15), P(a, r + t, 0.15), P(b, r + t, 0.15), P(b, r, 0.15)], [0, 0, 1], i % 2 ? 1 : 0.9);
    const m = (a + b) / 2; K.face([P(a, r, 0.15), P(b, r, 0.15), P(b, r, 0), P(a, r, 0)], [-Math.cos(m), -Math.sin(m), 0], 0.7);
  }
  for (const s of [-1, 1]) K.box(s * (r + t / 2), spring, 0.1, t * 1.5, t * 0.7, 0.4, { b: 0 });
  if (key !== null) { metal(K, key); K.extrude([[-t * 0.5, spring + r - 0.05], [t * 0.5, spring + r - 0.05], [t * 0.75, spring + r + t * 1.5], [-t * 0.75, spring + r + t * 1.5]], 0, 0.28, { b: 0, back: false }); }
}

/** Gilded lantern on a dark post. Returns the light position. */
export function lantern(K, x, y, z, s = 1, h = 2.4, col = EC.lamp) {
  K.push(x, y, z, 0, 0, 0, s);
  surf(K, EC.basalt, K8.cut); prism(K, 0, 0, 0, 0.55, 0.5, { n: 4, rot: Math.PI / 4, top: 0.85 });
  prism(K, 0, 0.5, 0, 0.28, h - 0.5, { n: 4, rot: Math.PI / 4, top: 0.7, b: 0.03 });
  metal(K, EC.gold); prism(K, 0, h, 0, 0.3, 0.25, { n: 4, rot: Math.PI / 4, top: 1.7, b: 0 });
  glow(K, col, 0.9); prism(K, 0, h + 0.25, 0, 0.36, 0.8, { n: 4, rot: Math.PI / 4, top: 1.2, b: 0, k0: 1 });
  metal(K, EC.gold);
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + (i * Math.PI) / 2; K.rod([Math.cos(a) * 0.4, h + 0.25, Math.sin(a) * 0.4], [Math.cos(a) * 0.47, h + 1.05, Math.sin(a) * 0.47], 0.04, 0.04, 4); }
  prism(K, 0, h + 1.05, 0, 0.62, 0.5, { n: 4, rot: Math.PI / 4, top: 0.1, b: 0, cap: false });
  K.ball(0, h + 1.65, 0, 0.1, 0.14, 0.1, 6, 4);
  const w = K.world(0, h + 0.65, 0); K.pop(); return w;
}

/** Colossal armored sentinel leaning on a planted greatsword, facing +Z. About 12 units tall at s=1. */
export function sentinel(K, x, y, z, s, ry = 0) {
  K.push(x, y, z, ry, 0, 0, s);
  const TONE = { [EC.clayLight]: 0x9a8474, [EC.clay]: 0x7a665c, [EC.clayDark]: 0x5c4c4a };
  const st = (c = EC.clayLight) => surf(K, TONE[c] ?? c, K8.cut);
  const taper = (x0, y0, z0, w0, w1, h, d, c) => { st(c); K.extrude([[x0 - w0 / 2, y0], [x0 + w0 / 2, y0], [x0 + w1 / 2, y0 + h], [x0 - w1 / 2, y0 + h]], z0 - d / 2, z0 + d / 2, { b: 0.15 }); };
  st(EC.basalt); K.box(0, 0.9, 0, 5.6, 1.8, 5, { b: 0.15, ao: 0.3, skip: 'y' });
  metal(K, EC.gold); K.box(0, 1.5, 0, 5.75, 0.2, 5.15, { b: 0.04 });
  st(EC.umber); K.box(0, 2.0, 0, 5, 0.4, 4.4, { b: 0.1 });
  K.push(0, 2.2, -0.3);
  // cape
  st(EC.basalt); K.extrude([[-2.3, 0], [2.3, 0], [1.7, 7.6], [-1.7, 7.6]], -1.5, -0.9, { b: 0.12 });
  for (const e of [-1, 1]) {
    taper(e * 0.85, 0, 0, 1.3, 1.0, 0.7, 1.9, EC.clayDark);
    taper(e * 0.85, 0.6, -0.1, 1.0, 1.2, 3.4, 1.2, EC.clay);
    metal(K, EC.gold); K.extrude([[e * 0.85, 1.7], [e * 0.85 + 0.45, 2.3], [e * 0.85, 2.9], [e * 0.85 - 0.45, 2.3]], 0.45, 0.7, { b: 0.06, back: false });
  }
  // tassets and torso
  taper(0, 2.9, 0, 3.3, 2.5, 1.7, 1.7, EC.clayDark);
  metal(K, EC.gold); K.box(0, 4.6, 0, 2.7, 0.4, 1.9, { b: 0.06 });
  taper(0, 4.7, 0, 2.4, 3.6, 2.8, 1.8, EC.clayLight);
  metal(K, EC.gold); for (const e of [-1, 1]) K.beam([e * 1.5, 7.2, 0.95], [0, 6.0, 0.95], 0.15, 0.2, { b: 0 });
  surf(K, EC.jade, K8.crystal); K.k = 0.8; K.extrude([[0, 5.5], [0.35, 6.1], [0, 6.7], [-0.35, 6.1]], 0.9, 1.1, { b: 0.08, back: false });
  for (const e of [-1, 1]) {
    // pauldrons
    for (let i = 0; i < 3; i++) { if (i === 1) metal(K, EC.gold); else st(i ? EC.clayDark : EC.clay); K.rbox(e * (2.0 + i * 0.18), 7.4 - i * 0.5, 0, 1.7 - i * 0.15, 0.6, 2.3 - i * 0.2, 0, 0, -e * 0.35, { b: 0.12 }); }
    metal(K, EC.gold); K.rod([e * 2.1, 7.6, 0], [e * 2.7, 9.0, 0], 0.35, 0.03, 5);
    // arms folded onto the pommel
    st(EC.clay); K.beam([e * 2.1, 6.6, 0.1], [e * 2.0, 5.0, 0.7], 0.95, 0.95, { b: 0.15 });
    st(EC.clayLight); K.beam([e * 2.0, 5.0, 0.7], [e * 0.4, 5.3, 1.6], 0.85, 0.85, { b: 0.15 });
    st(EC.clayDark); K.box(e * 0.3, 5.35 + e * 0.25, 1.65, 0.8, 0.6, 0.8, { b: 0.15 });
  }
  // greatsword
  metal(K, 0x8a8490); K.extrude([[0, 0], [0.5, 0.8], [0.5, 4.3], [-0.5, 4.3], [-0.5, 0.8]], 1.55, 1.75, { b: 0.08 });
  metal(K, EC.gold); K.box(0, 4.45, 1.65, 2.6, 0.35, 0.45, { b: 0.08 }); K.box(0, 2.6, 1.77, 0.14, 3.2, 0.06, { b: 0 });
  K.box(0, 5.3, 1.65, 0.3, 1.6, 0.3, { b: 0 }); K.ball(0, 6.2, 1.65, 0.3, 0.3, 0.3, 6, 4);
  // helm
  st(EC.clayDark); K.cyl(0, 7.4, 0, 0.7, 0.6, 0.5, 8);
  st(EC.clayLight); prism(K, 0, 7.7, 0.05, 1.0, 1.5, { n: 6, top: 0.85, b: 0.25, rot: Math.PI / 6 });
  st(EC.black); K.box(0, 8.45, 0.9, 1.1, 0.22, 0.12, { b: 0 }); K.box(0, 8.15, 0.92, 0.18, 0.7, 0.1, { b: 0 });
  glow(K, 0x50e090, 0.8); for (const e of [-1, 1]) K.box(e * 0.3, 8.45, 0.97, 0.3, 0.09, 0.05, { b: 0 });
  metal(K, EC.gold); K.box(0, 8.75, 0.9, 1.3, 0.16, 0.2, { b: 0 });
  K.push(0, 9.0, 0, Math.PI / 2); K.extrude([[-1.1, 0], [1.0, 0], [0.7, 0.9], [-0.4, 1.3], [-1.5, 0.9]], -0.14, 0.14, { b: 0.05 }); K.pop();
  for (const e of [-1, 1]) { metal(K, EC.gold); K.extrude([[e * 0.8, 8.3], [e * 1.7, 9.6], [e * 1.5, 8.6], [e * 0.9, 7.9]], -0.1, 0.1, { b: 0.03 }); }
  K.pop(); K.pop();
}

/** Chunks of earth drifting in slow orbits. groups: [{c:[x,y,z], r, n, s, tilt, speed, flat}] */
export function drifters(groups, mat) {
  const root = new THREE.Group(), R = rng(808), spins = [];
  for (const g of groups) {
    const K = new Kit(Math.floor(R() * 1000)), n = count(g.n, 3);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + R() * 0.4, r = g.r * (0.9 + R() * 0.2), s = g.s * (0.5 + R() * 0.8);
      const x = Math.cos(a) * r, y = Math.sin(a) * r, z = (R() - 0.5) * g.s * 2;
      if (i % 3 === 0) { surf(K, EC.jade, K8.crystal); K.k = 0.7; K.push(x, y, z, R() * 3, R() * 3); K.lathe(0, 0, 0, [[0, -s, 0.5], [s * 0.4, 0], [0, s, 1.3]], 5, { crease: 1 }); K.pop(); }
      else boulder(K, x, y, z, s, s * 1.3, i % 2 ? EC.clay : EC.clayDark, { center: true, tilt: 1.5, k0: 0.8 });
    }
    const pivot = new THREE.Group(); pivot.position.set(...g.c); pivot.rotation.set(g.tilt || 0, g.ry || 0, 0, 'YXZ');
    const m = addMesh(pivot, K, mat, false, false); root.add(pivot); spins.push([m, g.speed ?? 0.1]);
  }
  return { object: root, update(dt, ex) { for (const [m, sp] of spins) m.rotation.z += dt * sp * (1 + ex * 4); } };
}

/** Thin falls of sand. list: [{x,y,z,len,w,ry}] */
export function sandFalls(list, col = [0.75, 0.5, 0.28]) {
  const P = [], T = [], D = [], I = [], R = rng(19);
  for (const f of list) {
    const b = P.length / 3, c = Math.cos(f.ry), s = Math.sin(f.ry), sd = R() * 10;
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      const l = (u - 0.5) * f.w * (1 + v * 0.8);
      P.push(f.x + l * c + s * v * 0.6, f.y - v * f.len, f.z - l * s + c * v * 0.6); T.push(u, v); D.push(f.w, f.len, sd);
    }
    I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setAttribute('aD', new THREE.Float32BufferAttribute(D, 3)); g.setIndex(I);
  const m = new THREE.Mesh(g, shader({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, uniforms: { uC: { value: new THREE.Vector3(...col) } },
    vertexShader: 'attribute vec3 aD; varying vec2 vU; varying vec3 vD; varying vec3 vW; void main(){ vU=uv; vD=aD; vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform vec3 uC; varying vec2 vU; varying vec3 vD; varying vec3 vW;
      void main(){ vec2 q = vU*vD.xy; float n = texture2D(uNoise, vec2(q.x*.6+vD.z, q.y*.025-uTime*.3)).r, n2 = texture2D(uNoise, vec2(q.x*1.6+vD.z, q.y*.05-uTime*.6)).g;
        float e = 1.-abs(vU.x-.5)*2.; float a = smoothstep(.1,.7,e+(n-.5)*.8)*(.3+.7*smoothstep(.3,.7,n2))*smoothstep(0.,.04,vU.y)*(1.-smoothstep(.75,1.,vU.y));
        gl_FragColor = vec4(hdDim(hdFog(uC*(.75+.4*n2),vW)), a*.55); }`,
  }));
  m.renderOrder = 4; return m;
}
