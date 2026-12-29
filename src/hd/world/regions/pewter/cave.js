import * as THREE from 'three';
import { shader, QUALITY } from '../../../shared.js';
import { FX } from '../../../town/kit.js';
import { PAL, lantern } from '../../../town/parts.js';
import { lerp, smooth, noise, fbm } from '../../../../core.js';
import { RockGeo } from './rock.js';
import { prism } from './stone.js';

const ROCK = 0xa39c9a, ROCK2 = 0x9a96a0;

/** Cluster of glowing moon crystals. */
export function crystals(K, x, y, z, s = 1, n = 5, tilt = [0, 0]) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + K.R(), d = i ? 0.28 * s : 0, h = (i ? K.rnd(0.4, 0.8) : 1.1) * s, r = h * 0.17, lean = i ? 0.45 : 0.08;
    K.push(x + Math.cos(a) * d, y - 0.1 * s, z + Math.sin(a) * d, 0, tilt[0] + Math.sin(a) * lean, tilt[1] - Math.cos(a) * lean);
    K.mat(i % 2 ? 0x3a6ad8 : 0x5a8ae8, 'plain', FX.glow);
    prism(K, 0, 0, 0, [[r * 0.8, 0, 0.5], [r, h * 0.7, 0.9], [0, h, 1.3]], 6, i);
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
        vec2 p = (vU-vec2(.56,.36))*vec2(1.25,1.);
        float r = length(p), a = atan(p.y, p.x+1e-5);
        float n = texture2D(uNoise, vec2(a*.6, log(r+.03)*.5)).r;
        float rings = .5+.5*sin(log(r+.03)*14.+n*3.);
        vec3 c = mix(vec3(.012,.014,.03), vec3(.05,.05,.08), smoothstep(.1,.7,r)*(.6+.5*rings));
        float gl = exp(-r*9.)*(.8+.2*sin(uTime*1.3));
        c += vec3(.12,.3,.8)*gl*1.2;
        float sp = step(.93, texture2D(uNoise, vec2(a*2., log(r+.03)*1.5)).b)*smoothstep(.5,.15,r);
        c += vec3(.2,.45,1.)*sp*.5;
        gl_FragColor = vec4(hdDim(hdFog(c, vW)), 1.);
      }`,
  });
  const o = new THREE.Mesh(g, m); o.userData.noReflect = true; return o;
}

export function buildCave(W) {
  const { G, F, ctx, area } = W, cv = G.CAVES.west;
  const c = Math.cos(cv.ry), s = Math.sin(cv.ry), y0 = F.height(cv.x, cv.z);
  const wx = (a, b) => cv.x + a * c + b * s, wz = (a, b) => cv.z - a * s + b * c;
  const gy = (a, b) => F.height(wx(a, b), wz(a, b)) - y0;
  // foremost z at which the terrain reaches height y
  const faceZ = (a, y) => { for (let b = 8; b > -16; b -= 0.5) if (gy(a, b) > y) return b; return -16; };

  const HW = 3.0, HH = 5.0, LIP = 2.4, BACK = -1.0;
  const R = new RockGeo(404); R.frame(cv.x, y0, cv.z, cv.ry);

  // arch profile, u in 0..1 from the left foot over the crown to the right foot
  const ring = (u) => {
    if (u < 0.12) return [-HW, lerp(-0.5, 1.6, u / 0.12)];
    if (u > 0.88) return [HW, lerp(1.6, -0.5, (u - 0.88) / 0.12)];
    const ang = ((u - 0.12) / 0.76) * Math.PI, x = -Math.cos(ang), y = Math.max(0, Math.sin(ang));
    return [Math.sign(x) * Math.pow(Math.abs(x), 0.75) * HW, Math.pow(y, 0.8) * (HH - 1.6) + 1.6];
  };
  const nu = QUALITY.low ? 20 : 32;
  // inner tunnel
  R.surface(nu, 8, (u, v) => {
    const [x, y] = ring(u), k = lerp(1.08, 0.8, v), n = noise(u * 8, v * 4) - 0.5;
    return [x * k * (1 + n * 0.12) + v * 0.3, y * lerp(1.05, 0.82, v) + n * 0.4, lerp(LIP, BACK - 0.3, v), lerp(0.75, 0.0, Math.pow(v, 0.7)) * 0.6, 0, [0.3 * (1 - v * 0.95), 0.28 * (1 - v * 0.95), 0.3 * (1 - v * 0.9)]];
  }, ROCK, (p) => [-p[0], 1.5 - p[1], 0.3]);
  // outer shell from the lip out into the mountainside
  R.surface(nu, 12, (u, v) => {
    const [x, y] = ring(u);
    let dx = x, dy = y - 0.5; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const spread = v * 13, px = x + dx * spread * 1.15, py = y + Math.max(dy, -0.1) * spread * 1.1;
    const n = fbm(px * 0.18 + 5, py * 0.18, 3) - 0.5;
    const bulge = LIP + 0.9 * Math.sin(Math.min(1, v * 5) * Math.PI * 0.5) - v * 5 + n * 3 * smooth(0, 0.2, v);
    const fz = faceZ(px, Math.max(0.3, py));
    const z = lerp(Math.max(bulge, fz + 0.8), fz - 1.5, smooth(0.7, 1, v));
    return [px, py, Math.min(z, LIP + 1.2), lerp(0.6, 1, smooth(0, 0.15, v)), 0.25 * smooth(0.1, 0.4, v)];
  }, ROCK, (p) => [p[0] * 0.05, 0.2, 1]);

  // brow and jamb boulders
  for (let i = 0; i <= 10; i++) {
    const u = 0.06 + (i / 10) * 0.88, [x, y] = ring(u), l = Math.hypot(x, y - 1) || 1, ox = x / l, oy = (y - 1) / l;
    const r = R.rnd(1.1, 1.6) + (i === 5 ? 0.5 : 0);
    R.chunk(x + ox * (r * 0.75 + 0.2), y + oy * (r * 0.7 + 0.2), LIP + 0.5 + R.rnd(-0.2, 0.4), r * 1.25, r, r * 1.1, { col: i % 2 ? ROCK : ROCK2, turf: 0.35, az: Math.atan2(oy, ox) - 1.57, ay: 0 });
  }
  // flanking buttresses
  const tops = [];
  for (const sd of [-1, 1]) {
    const lim = sd < 0 ? 1.2 : 2.6; // keep clear of the sign on the north side
    R.crag(sd * 6.3, -0.5, lim - 2.2, 2.6, 9 + (sd > 0 ? 2 : 0), { col: ROCK, taper: 0.75, tiers: 3, lean: [sd * 0.5, -1], turf: 0.5 });
    tops.push(R.crag(sd * 10, -0.5, lim - 2.8, 3.2, 13 + (sd < 0 ? 3 : 0), { col: ROCK2, taper: 0.7, tiers: 3, lean: [sd, -1.5], turf: 0.6 }));
    R.crag(sd * 14, -0.5, lim - 2.5, 3.4, 17, { col: ROCK, taper: 0.65, tiers: 4, lean: [sd, -2], turf: 0.5 });
    R.crag(sd * 18, -0.5, lim - 1.5, 3.6, 22, { col: ROCK2, taper: 0.6, tiers: 4, lean: [sd, -2], turf: 0.5 });
    R.chunk(sd * 4.6, 0.4, sd < 0 ? 1.6 : 3.0, 1.3, 1.0, 1.1, { col: ROCK2, turf: 0.4 });
    R.chunk(sd * 8.5, 0.5, lim, 1.8, 1.3, 1.4, { col: ROCK, turf: 0.5 });
    R.chunk(sd * 12.5, 0.6, lim + 0.3, 2.0, 1.5, 1.6, { col: ROCK2, turf: 0.5 });
  }
  // mass over the mouth
  tops.push(R.crag(0.5, 6.6, -2.5, 5.5, 8, { col: ROCK, sx: 1.3, sz: 0.75, ry: 0, taper: 0.8, tiers: 2, lean: [0, -1], turf: 0.7, sink: 0.3 }));
  tops.push(R.crag(-5, 9, -5, 5, 14, { col: ROCK2, taper: 0.7, tiers: 3, lean: [-1, -2], turf: 0.6 }));
  tops.push(R.crag(6, 8, -5.5, 5, 17, { col: ROCK, taper: 0.65, tiers: 3, lean: [1, -2], turf: 0.6 }));
  R.crag(1, 14, -9, 7, 22, { col: ROCK2, taper: 0.6, tiers: 4, lean: [0, -3], turf: 0.5 });
  for (let i = 0; i < 6; i++) { const a = R.rnd(-9, 9), y = R.rnd(8, 13); R.chunk(a, y, Math.max(faceZ(a, y) + 1, 0.5 - (y - 8) * 0.6), 2.4, 1.8, 2, { col: i % 2 ? ROCK : ROCK2, turf: 0.4 }); }
  W.add(R.mesh({ name: 'pewter-cave' }), 300);

  const panel = depthPanel(6.4, 5.4); panel.position.set(wx(0.3, BACK - 0.15), y0 - 0.2, wz(0.3, BACK - 0.15)); panel.rotation.y = cv.ry; W.add(panel);

  // collision: everything behind the mouth, plus the jambs
  area.rect(wx(0, -6), wz(0, -6), 22, 6.3, cv.ry, 12);
  area.rect(wx(-12.6, 0.6), wz(-12.6, 0.6), 10, 1.6, cv.ry, 12);
  area.rect(wx(12.6, 1.2), wz(12.6, 1.2), 10, 2.2, cv.ry, 12);
  for (let a = -20; a <= 20; a += 4) { ctx.take(wx(a, 0), wz(a, 0), 4); ctx.take(wx(a, -6), wz(a, -6), 5); }
  ctx.take(wx(0, 4), wz(0, 4), 4);
  for (const [a, y, b] of tops.slice(0, 3)) ctx.add(a < 0 ? 'maple' : 'pine', wx(a, b), wz(a, b), 0.8, { y: y0 + y - 0.3 });

  // timber frame, lanterns, crystals
  W.site.chunk(cv.x, y0, cv.z, cv.ry, (C) => {
    const { K } = C, fz = LIP - 0.3;
    C.mow(0, 1, 4, 3);
    K.mat(0x4a4650, 'soil');
    K.grid(4, 6, (u, v) => [(u - 0.5) * 6.4, 0.04, lerp(LIP + 0.4, BACK - 0.3, v), lerp(1, 0.05, v)], { flip: true });
    for (const [z, k, sh] of [[fz, 1, 1], [fz - 2.2, 0.9, 0.45]]) {
      K.mat([0.25 * sh, 0.1 * sh, 0.045 * sh], 'wood');
      for (const sd of [-1, 1]) {
        K.beam([sd * 2.75 * k, -0.3, z], [sd * 2.5 * k, 3.9 * k, z], 0.4, 0.4, { b: 0.06 });
        K.beam([sd * 2.55 * k, 2.9 * k, z], [sd * 1.6 * k, 3.85 * k, z], 0.25, 0.25, { b: 0.04 });
      }
      K.box(0, 4.0 * k, z, 6.6 * k, 0.45, 0.5, { b: 0.07 });
    }
    K.mat(PAL.iron, 'plain', FX.gloss);
    for (const sd of [-1, 1]) { K.box(sd * 2.55, 3.6, fz, 0.5, 0.15, 0.48, { b: 0.02 }); K.rod([sd * 1.9, 3.8, fz + 0.3], [sd * 1.9, 3.55, fz + 0.3], 0.02, 0.02, 4); lantern(K, sd * 1.9, 3.25, fz + 0.3, 1.4); K.mat(PAL.iron, 'plain', FX.gloss); W.glow(K, sd * 1.9, 3.25, fz + 0.5, 1.3, [0.5, 0.25, 0.08]); }
    // crescent crest
    K.mat(0x5a3a28, 'wood'); K.box(0, 4.05, fz + 0.28, 1.3, 1.0, 0.1, { b: 0.04 });
    const cres = []; for (let i = 0; i <= 12; i++) { const a = 0.9 + (i / 12) * 4.48; cres.push([Math.cos(a) * 0.4, 4.05 + Math.sin(a) * 0.4]); }
    for (let i = 12; i >= 0; i--) { const a = 1.3 + (i / 12) * 3.68; cres.push([0.16 + Math.cos(a) * 0.3, 4.05 + Math.sin(a) * 0.33]); }
    K.mat(0xc8b070, 'plain', FX.glow); K.extrude(cres, fz + 0.32, fz + 0.38, { b: 0.01, back: false });
    // crystals
    const blue = [0.12, 0.25, 0.7];
    crystals(K, -2.3, 0, 0.6, 0.9); crystals(K, 2.3, 0, 0.2, 0.7); W.glow(K, 0, 1.2, 0.4, 3.2, blue, 10);
    crystals(K, 4.4, 1.0, 3.6, 1.5, 6); W.glow(K, 4.4, 1.8, 3.8, 2.4, blue, 6);
    crystals(K, -4.3, 1.1, 2.2, 1.1, 5); W.glow(K, -4.3, 1.7, 2.5, 1.8, blue, 4);
    crystals(K, 3.2, 6.3, 3.2, 1.4, 5, [0.6, -0.3]); W.glow(K, 3.4, 7, 3.8, 2.4, blue);
    crystals(K, -6.5, 8.5, 1.4, 1.8, 5, [0.7, 0.3]); W.glow(K, -6.8, 9.2, 2.2, 3, blue);
    crystals(K, 9.5, 1.2, 3.6, 1.3, 5); W.glow(K, 9.5, 2, 3.8, 2.2, blue, 4);
  }, 200);
}
