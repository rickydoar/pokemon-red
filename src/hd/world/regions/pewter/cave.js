import * as THREE from 'three';
import { shader, QUALITY } from '../../../shared.js';
import { FX, mul } from '../../../town/kit.js';
import { PAL, lantern } from '../../../town/parts.js';
import { lerp, smooth, noise, fbm } from '../../../../core.js';
import { RockGeo, lin } from './rock.js';
import { prism } from './stone.js';

const ROCK = 0xb0a496, ROCK2 = 0xa69e98, ROCK3 = 0xb6a690;
const carved = new WeakMap();

/** Cluster of glowing moon crystals. */
export function crystals(K, x, y, z, s = 1, n = 5, tilt = [0, 0]) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + K.R(), d = i ? 0.3 * s : 0, h = (i ? K.rnd(0.35, 0.8) : 1.15) * s, r = h * 0.16, lean = i ? 0.5 : 0.1;
    K.push(x + Math.cos(a) * d, y - 0.12 * s, z + Math.sin(a) * d, 0, tilt[0] + Math.sin(a) * lean, tilt[1] - Math.cos(a) * lean);
    K.mat(i % 3 === 0 ? 0x3c5cb8 : i % 3 === 1 ? 0x4c4cb0 : 0x2e6aa8, 'plain', FX.glow);
    prism(K, 0, 0, 0, [[r * 0.8, 0, 0.3], [r, h * 0.72, 0.62], [0, h, 1.15]], 6, i, 0.35);
    K.pop();
  }
}

// Painted depth at the back of the tunnel: a receding passage with a faint moonlit glow.
function depthPanel(w, h) {
  const g = new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0);
  const m = shader({
    vertexShader: 'varying vec2 vU; varying vec3 vW; void main(){ vU=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: /* glsl */`
      varying vec2 vU; varying vec3 vW;
      void main(){
        vec2 p = (vU-vec2(.55,.3))*vec2(1.2,1.);
        float r = length(p), a = atan(p.y, p.x+1e-5);
        float lr = log(r+.04);
        float n = texture2D(uNoise, vec2(a*.5, lr*.4)).r;
        float rings = smoothstep(.3, .7, .5+.5*sin(lr*11.+n*4.));
        vec3 c = mix(vec3(.008,.01,.022), vec3(.028,.03,.05), smoothstep(.08,.7,r)*(.5+.6*rings));
        float gl = exp(-r*16.)*(.85+.15*sin(uTime*1.3));
        c += vec3(.1,.28,.75)*gl*.8;
        float sp = smoothstep(.86, .95, texture2D(uNoise, vec2(a*1.5, lr*1.2)).b)*smoothstep(.45,.12,r);
        c += vec3(.2,.45,1.)*sp*.6*(.6+.4*sin(uTime*2.+a*5.));
        gl_FragColor = vec4(hdDim(hdFog(c, vW)), 1.);
      }`,
  });
  const o = new THREE.Mesh(g, m); o.userData.noReflect = true; o.name = 'pewter-cave-depth'; return o;
}

export function buildCave(W) {
  const { G, F, ctx, area } = W, cv = G.CAVES.west;
  const c = Math.cos(cv.ry), s = Math.sin(cv.ry);
  if (!carved.has(F)) carved.set(F, F.height(cv.x, cv.z));
  const y0 = carved.get(F);
  const wx = (a, b) => cv.x + a * c + b * s, wz = (a, b) => cv.z - a * s + b * c;

  // Carve a short recess into the terrain behind the mouth so the tunnel has real depth.
  // The rock shell hides the cut, and a collider keeps the player out of it.
  const DEPTH = 8;
  const tex = F.uniforms?.uFieldH?.value;
  for (let j = Math.floor((cv.z - 12 - F.z0) / F.step); j <= (cv.z + 12 - F.z0) / F.step; j++) for (let i = Math.floor((cv.x - 12 - F.x0) / F.step); i <= (cv.x + 12 - F.x0) / F.step; i++) {
    const ox = F.x0 + i * F.step - cv.x, oz = F.z0 + j * F.step - cv.z, a = ox * c - oz * s, b = ox * s + oz * c;
    if (Math.abs(a) > 5.2 || b < -DEPTH - 1.2 || b > 0.5) continue;
    const k = j * F.nx + i; F.H[k] = Math.min(F.H[k], y0 - 0.1); F.B[k * 4] = 0; F.A[k * 4] = 255; F.A[k * 4 + 2] = 0;
    if (tex) tex.image.data[k] = THREE.DataUtils.toHalfFloat(F.H[k]);
  }
  if (tex) tex.needsUpdate = true;
  const gy = (a, b) => F.height(wx(a, b), wz(a, b)) - y0;
  const faceZ = (a, y) => { const aa = Math.abs(a) < 7.5 ? (a < 0 ? -7.5 : 7.5) : a; for (let b = 8; b > -18; b -= 0.5) if (gy(aa, b) > y) return b; return -18; };

  const HW = 3.6, HH = 6.0, LIP = 1.0, BACK = -DEPTH;
  const R = new RockGeo(404, { big: 0.6 }); R.frame(cv.x, y0, cv.z, cv.ry);

  // Irregular arch, u in 0..1 from the left foot over the crown to the right foot.
  const ring = (u) => {
    if (u < 0.14) return [-HW - 0.15 * (1 - u / 0.14), lerp(-0.6, 1.8, u / 0.14)];
    if (u > 0.86) return [HW + 0.15 * ((u - 0.86) / 0.14), lerp(1.8, -0.6, (u - 0.86) / 0.14)];
    const t = (u - 0.14) / 0.72, ang = t * Math.PI, x = -Math.cos(ang), y = Math.max(0, Math.sin(ang));
    const wob = 1 + 0.05 * Math.sin(t * 11 + 1) + 0.03 * Math.sin(t * 23);
    return [Math.sign(x) * Math.pow(Math.abs(x), 0.8) * HW * wob + 0.35 * y, 1.8 + Math.pow(y, 0.85) * (HH - 1.8) * wob];
  };
  const nu = QUALITY.low ? 22 : 34, inner = lin(0x9a8c84);
  // tunnel
  R.surface(nu, 14, (u, v) => {
    const [x, y] = ring(u), k = lerp(1.06, 0.78, v), n = noise(u * 9, v * 6) - 0.5, n2 = noise(u * 20 + 3, v * 10) - 0.5;
    const dk = 0.06 + 0.94 * Math.pow(1 - v, 1.8);
    return [x * k * (1 + n * 0.16) + v * 0.4, y * lerp(1.04, 0.8, v) + n * 0.6 + n2 * 0.2, lerp(LIP, BACK - 0.3, v), 0.2 + 0.8 * (1 - v), 0, inner.map((q) => q * dk), -smooth(0.05, 0.8, v)];
  }, ROCK, (p) => [-p[0], 1.5 - p[1], 0.3]);
  // backing shell from the lip into the mountainside
  R.surface(nu, 12, (u, v) => {
    const [x, y] = ring(u);
    let dx = x, dy = y - 0.5; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const spread = v * 11, px = x + dx * spread * 1.1, py = y + Math.max(dy, -0.1) * spread * 0.9;
    const n = fbm(px * 0.2 + 5, py * 0.2, 3) - 0.5;
    const bulge = LIP - 0.6 - v * 7 + n * 3 * smooth(0, 0.2, v);
    const fz = faceZ(px, Math.max(0.3, py));
    const z = lerp(Math.max(bulge, fz + 0.8), fz - 2.5, smooth(0.6, 1, v));
    return [px, py, Math.min(z, LIP + 0.8), lerp(0.5, 0.85, smooth(0, 0.3, v)), 0];
  }, ROCK2, (p) => [p[0] * 0.05, 0.2, 1]);

  // A heavy natural brow wrapping the mouth: thick over the crown, swelling at the feet.
  const nb = QUALITY.low ? 28 : 48;
  R.surface(nb, QUALITY.low ? 7 : 11, (u, v) => {
    const [x, y] = ring(u);
    let dx = x - 0.2, dy = y - 1.2; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const n = fbm(u * 7 + 3, 1.7, 3) - 0.5, n2 = noise(u * 19, v * 3) - 0.5;
    const crown = smooth(0.25, 0.5, u) * smooth(0.8, 0.55, u), foot = smooth(0.25, 0.05, u) + smooth(0.75, 0.95, u);
    const thick = 2.3 + crown * 1.3 + foot * 1.0 + n * 2.2 + (u > 0.5 ? 0.4 : 0);
    const out = 1.5 + crown * 1.1 + foot * 0.5 + n * 1.6;
    // cross-section from inside the lip, around the brow and back into the face
    const a = v * Math.PI * 1.05 - 0.25, ca = Math.cos(a), sa = Math.sin(a);
    const rad = thick * (0.5 - 0.5 * ca) - 0.15 + n2 * 0.35 + smooth(0.75, 1, v) * 1.5;
    const z = LIP - 0.9 + Math.max(sa, -0.2) * (out + 0.6) + (v < 0.1 ? -0.6 : 0) - smooth(0.8, 1, v) * 2.5 + n2 * 0.3;
    const ao = lerp(0.35, 1, smooth(0.05, 0.4, v)) * lerp(1, 0.7, smooth(0.8, 1, v)) * lerp(0.6, 1, smooth(0, 3, y));
    return [x + dx * rad, y + dy * rad, z, ao, 0.4 * smooth(0.5, 0.75, v)];
  }, ROCK, (p, u, v) => { const [x, y] = ring(u); const a = v * Math.PI * 1.05 - 0.25, l = Math.hypot(x - 0.2, y - 1.2) || 1; return [(-(x - 0.2) / l) * Math.cos(a), (-(y - 1.2) / l) * Math.cos(a), Math.sin(a)]; });
  const B = (x, y, z, rx, ry, rz, o = {}) => R.block(x, y, z, rx, ry, rz, { col: ROCK, turf: 0.3, ay: 0, g: 0, aoH: 3, soft: 0.45, ...o });
  B(-6.6, 1.6, 0.6, 1.6, 2.4, 1.8, { az: -0.1, turf: 0.3 });
  B(6.9, 1.8, 0.9, 1.8, 2.6, 2.0, { az: 0.1, col: ROCK2, turf: 0.4 });
  // small teeth hanging from the lip
  for (const [x, l] of [[-1.8, 0.7], [-1.1, 0.45], [1.7, 0.6], [2.3, 0.9]]) R.block(x, 6.0 - Math.abs(x) * 0.25, 0.0, 0.3, l, 0.32, { ax: Math.PI, taper: 0.5, col: ROCK2, turf: 0, ao: 0.6, g: -5, sides: 5, cuts: 1 });

  // flanking masses stepping back into the mountain
  const tops = [];
  const C = (x, y, z, r, h, o) => R.crag(x, y, z, r, h, { col: ROCK, turf: 0.5, g: 0, aoH: 5, crown: 0.4, ...o });
  C(-8.6, -0.5, -2.4, 3.0, 9.5, { beds: 2, taper: 0.8, lean: [-0.4, -0.8] });
  C(8.8, -0.5, -1.6, 3.2, 11, { beds: 3, taper: 0.75, col: ROCK2, lean: [0.5, -1] });
  tops.push(C(-12.5, -0.5, -2.8, 3.6, 14, { col: ROCK2, beds: 3, lean: [-0.8, -1.5] }));
  tops.push(C(13, -0.5, -2.0, 3.8, 16, { col: ROCK3, beds: 3, lean: [0.8, -1.5] }));
  C(-17, -0.5, -1.5, 4, 20, { beds: 3, lean: [-1, -2], col: ROCK3 });
  C(17.5, -0.5, -0.5, 4.2, 22, { beds: 3, lean: [1, -2], col: ROCK2 });
  C(-21, -0.5, 1, 4.2, 25, { beds: 3, lean: [-1, -2] });
  C(22, -0.5, 2, 4.2, 26, { beds: 3, lean: [1, -2], col: ROCK3 });
  // mass over the tunnel, leaning back into the slope
  tops.push(C(-1.5, 7.5, -7, 5, 8, { sx: 1.3, sz: 1.0, ry: 0.2, taper: 0.8, beds: 2, lean: [0, -2], turf: 0.6, sink: 0.5, g: 6, crown: 0.4 }));
  C(4, 7, -7.5, 4.5, 11, { col: ROCK2, beds: 2, lean: [0.5, -2.5], g: 6, sink: 0.5, crown: 0.5, turf: 0.45 });
  C(-5.5, 6, -6, 3.6, 7, { col: ROCK3, beds: 2, lean: [-0.5, -1.5], g: 5, sink: 0.5 });
  C(-9, 0, -6, 3.5, 12, { beds: 1, g: 0 }); C(9, 0, -6, 3.5, 12, { beds: 1, g: 0 });
  C(-7, 10, -10, 5, 16, { col: ROCK2, beds: 2, lean: [-1, -4], g: 9, taper: 0.65, crown: 0.5, turf: 0.4 });
  C(8, 10, -10.5, 5.5, 20, { beds: 3, lean: [1, -4], g: 9, taper: 0.65, crown: 0.5, turf: 0.4 });
  C(-14, 12, -11, 5.5, 18, { beds: 2, lean: [-1, -3], g: 10, taper: 0.7 });
  C(15, 12, -11, 5.5, 20, { col: ROCK2, beds: 2, lean: [1, -3], g: 10, taper: 0.7 });
  // fallen boulders at the foot
  const ch = (x, z, r, col = ROCK) => R.chunk(x, r * 0.45, z, r * 1.25, r, r, { col, turf: 0.45, g: 0 });
  ch(5.8, 2.6, 1.1, ROCK2); ch(7.1, 3.2, 0.65); ch(-5.6, 1.8, 0.85, ROCK3); ch(10.3, 2.2, 1.6); ch(12.3, 2.8, 1.0, ROCK2); ch(-10.4, 1.0, 1.4, ROCK2); ch(14.5, 3, 1.8, ROCK3); ch(-14, 2, 1.7);
  for (let i = 0; i < 10; i++) { const sd = i % 2 ? 1 : -1; ch(sd * R.rnd(4.2, 8), R.rnd(1.8, 3.8) - (sd < 0 ? 1.2 : 0), R.rnd(0.15, 0.35), i % 3 ? ROCK : ROCK2); }
  W.add(R.mesh({ name: 'pewter-cave' }), 320);

  const panel = depthPanel(7, 6); panel.position.set(wx(0.4, BACK - 0.1), y0 - 0.4, wz(0.4, BACK - 0.1)); panel.rotation.y = cv.ry; W.add(panel);

  // collision: everything behind the mouth, plus the jambs
  area.rect(wx(0, -6.2), wz(0, -6.2), 24, 6, cv.ry, 12);
  area.rect(wx(-13.2, 0.4), wz(-13.2, 0.4), 10, 1.6, cv.ry, 12);
  area.rect(wx(13.2, 1.2), wz(13.2, 1.2), 10, 2.4, cv.ry, 12);
  for (let a = -22; a <= 22; a += 3) { ctx.take(wx(a, 0.5), wz(a, 0.5), 2.8); ctx.take(wx(a, -6), wz(a, -6), 5); }
  ctx.take(wx(0, 4), wz(0, 4), 4);
  tops.forEach(([a, y, b], i) => ctx.add(i === 1 ? 'maple' : i === 2 ? 'autumn' : 'pine', wx(a, b), wz(a, b), 0.75 + i * 0.1, { y: y0 + y - 0.5 }));

  W.site.chunk(cv.x, y0, cv.z, cv.ry, (C) => {
    const { K } = C, fz = LIP - 0.6;
    C.mow(0, 1.5, 4, 3);
    K.mat(0xa89478, 'soil');
    K.grid(8, 12, (u, v) => { const e = Math.abs(u - 0.5) * 2, z = lerp(LIP + 2, BACK - 0.3, v); return [(u - 0.5) * 10, lerp(-0.15, 0.04, smooth(0, 0.15, v)) - (v < 0.3 ? e * e * 0.12 : 0), z, 0.02 + 0.98 * Math.pow(1 - v, 2.2)]; }, { su: 10, sv: 11 });
    // old mine timbers receding into the dark
    for (const [z, k, sh] of [[fz, 1, 1], [fz - 3.2, 0.93, 0.4], [fz - 6.2, 0.86, 0.15]]) {
      K.push((fz - z) * 0.04, 0, 0);
      K.mat(mul(0x8a5a3a, sh), 'wood');
      for (const sd of [-1, 1]) {
        K.beam([sd * 3.1 * k, -0.3, z], [sd * 2.85 * k, 4.3 * k, z], 0.44, 0.44, { b: 0.06 });
        K.beam([sd * 2.9 * k, 3.3 * k, z], [sd * 1.95 * k, 4.25 * k, z], 0.28, 0.28, { b: 0.04 });
      }
      K.box(0, 4.4 * k, z, 7.4 * k, 0.48, 0.52, { b: 0.07 });
      K.pop();
    }
    for (const sd of [-1, 1]) {
      K.mat(PAL.iron, 'plain', FX.gloss);
      K.box(sd * 2.9, 3.9, fz, 0.54, 0.14, 0.52, { b: 0.02 }); K.box(sd * 3.05, 0.8, fz, 0.54, 0.14, 0.52, { b: 0.02 });
      K.rod([sd * 1.5, 4.2, fz + 0.3], [sd * 1.5, 3.95, fz + 0.3], 0.02, 0.02, 4);
      lantern(K, sd * 1.5, 3.65, fz + 0.3, 1.4);
      W.glow(K, sd * 1.5, 3.65, fz + 0.5, 1.3, [0.28, 0.14, 0.04]);
    }
    K.push(0, 0.3, 0);
    // crescent crest
    K.mat(0x5a3a28, 'wood'); K.box(0, 4.15, fz + 0.28, 1.2, 1.05, 0.1, { b: 0.04 });
    const cres = []; for (let i = 0; i <= 14; i++) { const a = 0.9 + (i / 14) * 4.48; cres.push([Math.cos(a) * 0.4, 4.15 + Math.sin(a) * 0.4]); }
    for (let i = 14; i >= 0; i--) { const a = 1.3 + (i / 14) * 3.68; cres.push([0.16 + Math.cos(a) * 0.3, 4.15 + Math.sin(a) * 0.33]); }
    K.mat(0xb8a070, 'plain', FX.glow); K.extrude(cres, fz + 0.32, fz + 0.38, { b: 0.01, back: false });
    K.pop();
    const blue = [0.04, 0.08, 0.26];
    crystals(K, -2.5, 0, -3.8, 1.1); crystals(K, 2.7, 0, -5.4, 1.3); crystals(K, -1.9, 0, -6.9, 0.9); crystals(K, 2.6, 0, -1.8, 0.6, 4);
    W.glow(K, 0, 1.3, -5, 3.2, [0.03, 0.07, 0.22], 12);
    crystals(K, 6.3, 1.0, 2.9, 1.6, 6, [0.2, -0.2]); W.glow(K, 6.4, 2.0, 3.3, 2.0, blue, 6);
    crystals(K, -5.9, 0.8, 2.0, 1.1, 5); W.glow(K, -5.9, 1.6, 2.3, 1.5, blue, 4);
    crystals(K, 4.6, 7.6, 0.8, 1.8, 6, [0.6, -0.4]); W.glow(K, 5.0, 8.6, 2.0, 2.4, blue);
    crystals(K, 11, 1.6, 2.8, 1.5, 5); W.glow(K, 11, 2.5, 3.1, 1.8, blue, 4);
  }, 220);
}
