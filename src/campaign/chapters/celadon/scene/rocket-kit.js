import * as THREE from 'three';
import { G } from '../../../../state.js';
import { clock, clamp, ease, wait } from '../../../../core.js';
import { toon, shader, QUALITY } from '../../../../hd/shared.js';
import { makeEnv, mixEnv } from '../../../../hd/light.js';
import { canvasTexture } from '../../../../hd/town/tex.js';
import { Kit, chamferRect } from '../../../../hd/town/kit.js';
import { Build, Atlas, CKit, F as M, Q, seg, PI, TAU, mix, mul, rgb, roundRect, archPts, circlePts, curve, sag, roomUniforms, setLight, civicMat, decalMat, glassMat, addMat, shadeMat, mount, mesh, part, cached, eventTimer } from '../../../../hd/rooms/civic/kit.js';
import { Screens } from '../../../../hd/rooms/cozy/fx.js';
import { particles, beam, wave, setA } from '../../../../hd/rooms/civic/fx.js';

// Shared construction kit for the Game Corner and the Rocket Hideout, built on the civic interior kit.

export { G, M, Q, seg, PI, TAU, mix, mul, rgb, roundRect, archPts, circlePts, chamferRect, curve, setLight, mesh, part, particles, beam, wave, setA, clamp, ease, clock };
export const HP = PI / 2;
export const LOW = QUALITY.low;
export const C = {
  red: 0xe0302e, redDark: 0x9a1e2a, ink: 0x2a2c3a, dark: 0x3a3e50, steel: 0x8a93a8, steelLight: 0xb4bccb, steelDark: 0x5a6178,
  hazard: 0xf2b632, white: 0xf2eee8, gold: 0xe8b04a, wood: 0x6a3a2c, woodDark: 0x44241e, green: 0x50f0a0, cyan: 0x50c8ff, amber: 0xffa040,
};

// ---------------------------------------------------------------- animated light
/** Modes of the opaque light batch. */
export const FXM = { steady: 0, chase: 1, breathe: 2, blink: 3, hue: 4, flow: 5, reel: 6, invader: 7, racer: 8, blocks: 9, chevron: 10, scan: 11, pad: 12 };
/** Modes of the additive batch. */
export const ADD = { pool: 0, field: 1, sparkle: 2, strip: 3, orb: 4, rise: 5, ring: 6 };

let litM, addM2;
/** `power` (a uniform) gives a private copy that can be dimmed. */
export function litMat(power) {
  if (litM && !power) return litM;
  const m = shader({
    vertexColors: true, uniforms: { uPow: power || { value: 1 } },
    vertexShader: `attribute vec4 aS; varying vec3 vC; varying vec2 vU; varying vec4 vS; varying vec3 vW;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vC = color; vU = uv; vS = aS; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`
      uniform float uPow; varying vec3 vC; varying vec2 vU; varying vec4 vS; varying vec3 vW;
      vec3 hue(float h){ return clamp(abs(mod(h * 6. + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.); }
      float box(vec2 p, vec2 b){ vec2 d = abs(p) - b; return step(max(d.x, d.y), 0.); }
      float disc(vec2 p, float r){ return 1. - smoothstep(r - .02, r + .02, length(p)); }
      vec3 sym(vec2 q, float id){
        // slot symbols in a unit cell centred on 0
        float k = mod(floor(id), 5.);
        if (k < .5) { // seven
          float s = max(box(q - vec2(0., .24), vec2(.24, .07)), box(vec2(q.x + q.y * .45 - .02, q.y + .04), vec2(.07, .28)));
          return mix(vec3(0.), vec3(1.3, .12, .12), s);
        } else if (k < 1.5) { // ball
          float r = length(q); vec3 c = q.y > 0. ? vec3(1.1, .2, .18) : vec3(1.);
          c = mix(c, vec3(.08), step(abs(q.y), .04)); c = mix(c, vec3(.08), disc(q, .11)); c = mix(c, vec3(1.1), disc(q, .06));
          return c * disc(q, .3);
        } else if (k < 2.5) { // cherries
          float s = max(disc(q - vec2(-.13, -.14), .13), disc(q - vec2(.14, -.1), .13));
          float st = box(vec2(q.x - q.y * .5 + .05, q.y - .1), vec2(.025, .18)) + box(vec2(q.x + q.y * .3 - .1, q.y - .1), vec2(.025, .16));
          return vec3(1.2, .1, .35) * s + vec3(.2, .8, .2) * min(st, 1.) * (1. - s);
        } else if (k < 3.5) { // bar
          float s = box(q, vec2(.3, .15)); float t = box(q, vec2(.22, .05)) * step(.3, fract(q.x * 7.));
          return mix(vec3(.1, .1, .2), vec3(1.3, 1., .3), t) * s;
        }
        // gem
        float d = abs(q.x) + abs(q.y) * .9; return mix(vec3(.2, .6, 1.3), vec3(.7, 1.1, 1.4), step(0., q.x + q.y)) * step(d, .32);
      }
      void main(){
        float mode = floor(vS.z + .5), ph = vS.w, sp = vS.y, asp = vS.x;
        float t = uTime;
        vec3 c = vC; vec2 uv = vU;
        if (mode < .5) { c *= .97 + .03 * sin(t * 3. + ph * 20.); }
        else if (mode < 1.5) { float k = fract(t * sp - ph); c *= mix(.18, 1.25, smoothstep(.0, .08, k) * (1. - smoothstep(.35, .6, k))); }
        else if (mode < 2.5) { c *= .62 + .38 * sin(t * sp + ph * 6.283); }
        else if (mode < 3.5) { c *= mix(.12, 1.2, step(.5, fract(t * sp + ph))); }
        else if (mode < 4.5) { c = (hue(fract(t * sp + ph)) * .85 + .15) * vC; }
        else if (mode < 5.5) { float k = fract(uv.x * .5 - t * sp + ph); c *= .45 + 1.1 * smoothstep(.0, .15, k) * (1. - smoothstep(.15, .5, k)); }
        else if (mode < 9.5) {
          vec2 p = (uv - .5) * vec2(asp, 1.);
          float tt = t + ph * 37.;
          vec3 o = vC * .08 + vec3(.01, .01, .03);
          if (mode < 6.5) { // slot reels
            float col = floor(uv.x * 3.), fx = fract(uv.x * 3.);
            float cyc = mod(tt, 6.), spin = clamp(cyc, 0., 1.2 + col * .6);
            float y = uv.y * 1.6 + spin * 7. + floor(tt / 6.) * 3. + col * 2. + floor(ph * 10.);
            vec2 q = vec2(fx - .5, fract(y) - .5) * vec2(1., 1.1);
            vec3 bg = mix(vec3(.95, .9, .8), vec3(.55, .5, .6), abs(uv.y - .5) * 1.6);
            vec3 s = sym(q * .95, floor(y) + col);
            o = mix(bg, s, step(.001, s.r + s.g + s.b)) * .85;
            o *= step(.04, fx) * step(fx, .96);
            o = mix(o, vec3(1.4, .2, .2), step(abs(uv.y - .5), .012) * .7);
            if (cyc > 3. && cyc < 4.5) o += vC * .35 * step(.5, fract(tt * 5.));
          } else if (mode < 7.5) { // invaders
            vec2 g = floor(uv * vec2(32. * asp, 32.)); vec2 q = (g + .5) / vec2(32. * asp, 32.);
            o += step(.985, hdHash(g + floor(ph * 50.))) * .5;
            float sw = sin(tt * .8) * .12;
            vec2 cell = (q - vec2(sw, -fract(tt * .05) * .1)) * vec2(6. * asp, 7.);
            vec2 id = floor(cell), f = fract(cell) - .5;
            if (id.y > 3. && id.y < 6. && id.x > 0. && id.x < 6. * asp - 1.) {
              float legs = step(.5, fract(tt * 2.));
              float b = max(box(f, vec2(.28, .14)), max(box(vec2(abs(f.x) - .18, f.y + .2 - legs * .06), vec2(.07, .1)), box(vec2(abs(f.x) - .14, f.y - .2), vec2(.05, .08))));
              b *= 1. - box(vec2(abs(f.x) - .11, f.y - .02), vec2(.05, .05));
              o += (id.y > 4.5 ? vC : hue(ph + .4)) * b * 1.3;
            }
            float px = .5 + .32 * sin(tt * 1.3 + ph * 9.);
            o += vec3(.4, 1.2, .6) * max(box(q - vec2(px, .1), vec2(.07, .03)), box(q - vec2(px, .15), vec2(.025, .03)));
            o += vec3(1.3, 1.2, .6) * box(q - vec2(px, .2 + fract(tt * 1.5) * .7), vec2(.015, .05));
          } else if (mode < 8.5) { // racer
            float hz = .58;
            if (uv.y > hz) {
              o = mix(vec3(1.1, .35, .5), vec3(.15, .05, .4), (uv.y - hz) / .42);
              vec2 s = p - vec2(0., .2); o = mix(o, vec3(1.4, .9, .3), disc(s, .16) * step(.3, fract(uv.y * 18.)) );
            } else {
              float d = .12 / (hz - uv.y + .03), x = p.x * d * 2.2 + sin(tt * .7) * .3 * d;
              float st = step(.5, fract(d * 1.5 + tt * 4.));
              o = mix(vC * .25, vC * .4, st);
              if (abs(x) < 1.) o = mix(vec3(.16, .15, .22), vec3(.2, .19, .27), st);
              if (abs(abs(x) - 1.) < .12) o = mix(vec3(1.2, .2, .2), vec3(1.1), st);
              if (abs(x) < .04) o += st * .8;
            }
            vec2 car = p - vec2(sin(tt * 1.1) * .12, -.36);
            o = mix(o, vec3(1.2, .25, .2), max(box(car, vec2(.14, .05)), box(car - vec2(0., .07), vec2(.08, .04))));
            o = mix(o, vec3(.05), box(vec2(abs(car.x) - .12, car.y + .06), vec2(.04, .03)));
          } else { // falling blocks
            vec2 g = uv * vec2(8., 10.); vec2 id = floor(g), f = fract(g);
            float hgt = 1. + floor(hdHash(vec2(id.x, floor(ph * 20.))) * 4.);
            float edge = step(.1, f.x) * step(.1, f.y);
            if (id.y < hgt) o = hue(hdHash(floor(id / vec2(2., 1.)) + ph) ) * edge;
            float cyc = floor(tt / 3.), col = floor(hdHash(vec2(cyc, ph)) * 6.) + 1., row = 9. - floor(fract(tt / 3.) * 7.);
            vec2 r = id - vec2(col, row);
            if ((r.y == 0. && abs(r.x) < 1.5) || (r.y == 1. && r.x == 0.)) o = (vC * 1.2 + .1) * edge;
          }
          vec2 e = abs(uv - .5) * 2.;
          o *= 1. - .4 * pow(max(e.x, e.y), 4.);
          o *= .92 + .08 * sin(uv.y * 90.);
          o += .07 * step(abs(uv.x + uv.y * .6 - 1.), .07);
          c = o * sp;
        }
        else if (mode < 10.5) { // chevrons running along +v
          float x = abs(uv.x - .5) * 2.;
          float k = fract(uv.y + x * .45 - t * sp);
          float ch = smoothstep(.0, .06, k) * (1. - smoothstep(.34, .4, k)) * (1. - smoothstep(.72, .8, x));
          float pulse = .55 + .75 * pow(.5 + .5 * sin(uv.y * .7 - t * 4. + ph * 6.), 3.);
          float rail = smoothstep(.84, .88, x) * (1. - smoothstep(.95, 1., x));
          c = mix(vC * .06 + vec3(.012, .014, .022), vC * pulse, ch) + vC * rail * .55;
        }
        else if (mode < 11.5) { // scanning bars
          float k = fract(uv.y * 3. - t * sp + ph); c *= .35 + .9 * smoothstep(.6, 1., k);
        }
        else { // landing pad
          vec2 q = uv * 2. - 1.; float r = length(q), a = atan(q.y, q.x);
          float ring = smoothstep(.78, .82, r) * (1. - smoothstep(.93, .97, r));
          float dash = step(.45, fract(a / 6.2832 * 8. + t * sp)) * smoothstep(.56, .6, r) * (1. - smoothstep(.68, .72, r));
          float core = (1. - smoothstep(.3, .34, max(abs(q.x), abs(q.y)))) * (.6 + .3 * sin(t * 3.));
          c = mix(vC * .08 + vec3(.02), vC, max(max(ring, dash * .8), core));
        }
        if (uPow < .999) c = mix(vec3(.035, .04, .055) + vec3(dot(c, vec3(.33))) * .07, c, uPow);
        gl_FragColor = vec4(hdDim(hdFog(c, vW)), 1.);
      }`,
  });
  return power ? m : (litM = m);
}
export function glowMat(power) {
  if (addM2 && !power) return addM2;
  const m = shader({
    uniforms: { uPow: power || { value: 1 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexColors: true,
    vertexShader: `attribute vec4 aS; varying vec3 vC; varying vec2 vU; varying vec4 vS; varying vec3 vW;
      void main(){
        vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vC = color; vU = uv; vS = aS;
        float mode = floor(aS.z + .5);
        if (mode == 2. || mode == 4.) {
          vec4 mv = viewMatrix * w; float s = aS.x;
          if (mode == 2.) { float k = fract(uTime * aS.y + aS.w); s *= pow(max(sin(k * 3.1416), 0.), 6.); }
          else s *= .9 + .1 * sin(uTime * aS.y + aS.w * 6.283);
          mv.xy += (uv * 2. - 1.) * s; gl_Position = projectionMatrix * mv;
        } else gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform float uPow; varying vec3 vC; varying vec2 vU; varying vec4 vS; varying vec3 vW;
      void main(){
        float mode = floor(vS.z + .5), sp = vS.y, ph = vS.w; vec2 q = vU * 2. - 1.; float r = length(q), a;
        if (mode < .5) { a = clamp(1. - r, 0., 1.); a = a * a * (3. - 2. * a); a *= a; a *= 1. - .25 * step(.001, sp) * (.5 + .5 * sin(uTime * sp + ph * 6.283)); }
        else if (mode < 1.5) { // energy field: u in metres, v 0..1
          float v = vU.y;
          float n = texture2D(uNoise, vec2(vU.x * .35 + uTime * .15, v * .3 - uTime * .5)).r;
          float lines = smoothstep(.75, 1., sin(v * 16. - uTime * 5.)) * .5;
          float base = (1. - v) * (1. - v);
          float top = smoothstep(.86, .95, v) * (1. - smoothstep(.95, 1., v));
          float zap = pow(max(sin(vU.x * 1.3 - uTime * 3. + ph * 6.), 0.), 12.);
          a = .18 + base * .8 + lines * (.4 + .6 * (1. - v)) + top * 1.2 + n * .5 * (1. - v * .6) + zap * .6 * (1. - v * .5);
        }
        else if (mode < 2.5) { vec2 s = abs(q); a = clamp(1. - (sqrt(s.x) + sqrt(s.y)) * .95, 0., 1.) * 3. + pow(clamp(1. - r, 0., 1.), 3.) * .6; }
        else if (mode < 3.5) { a = clamp(1. - abs(q.y), 0., 1.); a *= a; a *= smoothstep(0., .08, vU.x) * smoothstep(1., .92, vU.x); }
        else if (mode < 4.5) { a = pow(clamp(1. - r, 0., 1.), 2.2); }
        else if (mode < 5.5) { a = (1. - vU.y) * (1. - vU.y) * smoothstep(1., .5, abs(q.x)); }
        else { float k = fract(uTime * sp + ph); a = (1. - smoothstep(0., .12, abs(r - k))) * (1. - k) + (1. - smoothstep(.0, .06, abs(r - .8))) * .5; }
        gl_FragColor = vec4(hdDim(vC * a * uPow), 1.);
      }`,
  });
  return power ? m : (addM2 = m);
}

/** A batch of shader-animated quads and shapes. */
class FxKit extends Kit {
  constructor() { super(3); this.us = 1; this.uo = this.vo = 0; }
  set(col, k = 1, mode = 0, ph = 0, sp = 1, x = 1) { this.c = mul(col, k); this.fx = mode; this.phase = ph; this.sway = sp; this.layer = x; this.us = 1; this.uo = this.vo = 0; return this; }
  /** Quad in XY facing +Z. */
  q(x, y, z, w, h, u1 = 1, v1 = 1, u0 = 0, v0 = 0) {
    const a = this.v(x - w / 2, y - h / 2, z, 0, 0, 1, u0, v0), b = this.v(x + w / 2, y - h / 2, z, 0, 0, 1, u1, v0);
    const c = this.v(x + w / 2, y + h / 2, z, 0, 0, 1, u1, v1), d = this.v(x - w / 2, y + h / 2, z, 0, 0, 1, u0, v1);
    this.quad(a, b, c, d); return this;
  }
  /** Quad lying flat; v runs toward -Z. */
  flat(x, y, z, w, d, u1 = 1, v1 = 1) { this.push(x, y, z, 0, -HP); this.q(0, 0, 0, w, d, u1, v1); return this.pop(); }
  pts(P, uv = [[0, 0], [1, 0], [1, 1], [0, 1]]) { const i = P.map((p, j) => this.v(p[0], p[1], p[2], 0, 1, 0, uv[j][0], uv[j][1])); this.quad(i[0], i[1], i[2], i[3]); return this; }
  bulb(x, y, z, r = 0.06) { return this.ball(x, y, z, r, r, r, 6, 4, { ao: 0 }); }
  sprite(x, y, z) { return this.pts([[x, y, z], [x, y, z], [x, y, z], [x, y, z]]); }
}

// ---------------------------------------------------------------- cozy adapter
const COZY = { 0: 0, 1: M.gloss, 2: M.gloss, 3: M.glow, 4: M.cloth, 5: M.leaf, 6: M.glow, 7: M.metal, 8: M.gloss, 10: 0, 11: M.glow, 12: M.glow, 13: M.soft, 14: M.gloss, 15: 0, 16: M.glow, 17: M.cloth };
/** Kit that accepts props written for the cozy interiors. */
class CozyKit extends CKit {
  mat(c, layer = 'plain', fx = 0) {
    const f = COZY[fx] ?? 0;
    super.mat(c, layer, f);
    if (f === M.glow) this.c = mul(this.c, fx === 6 ? 1.5 : 1.25);
    return this;
  }
}

// ---------------------------------------------------------------- builder
/** Collects geometry for a room or one movable piece of it. */
export class Kit3 extends Build {
  constructor(seed = 5, atlas) {
    super(seed, 10, 10, [8, 8]);
    if (atlas) this.A = atlas;
    this.E = new FxKit(); this.X = new FxKit();
    this.scr = new Screens();
    this.movers = [];
    this.Z = new CozyKit(seed + 9);
    const self = this;
    this.R = {
      K: this.Z, G: this.G,
      at: (x, y, z, ry, fn, rx = 0, rz = 0, s = 1) => this.at(x, y, z, ry, fn, rx, rz, s),
      glow: (x, y, z, col = 0xffb060, size = 0.8, k = 0.35) => this.orb(x, y, z, col, size, k),
      lamp() {}, many() {}, sprite() {},
      screen: (x, y, z, w, h, mode, col) => this.screen(x, y, z, w, h, mode, col),
      mover: (x, y, z, build, fn) => { const k = new CozyKit(11); build(k); self.movers.push({ g: k.geometry(), M: self.K.M.clone(), p: [x, y, z], fn }); },
    };
  }
  get kits() { return (this._k ||= [this.K, this.T, this.G, this.L, this.E, this.X, this.Z]); }
  at(x, y, z, ry, fn, rx = 0, rz = 0, s = 1) { const ks = this.kits; for (const k of ks) k.push(x, y, z, ry, rx, rz, s); fn(); for (const k of ks) k.pop(); }
  /** Painted art from the atlas. */
  art(key, w, h, paint) { return this.A.add(w, h, paint, key); }
  dec(r, x, y, z, w, h, mode = 0, k = 1) { this.decal(r, x, y, z, w, h, mode, k); }
  flatDec(r, x, y, z, w, d, mode = 0, k = 1, ry = 0) { this.T.fx = mode; this.T.c = [k, k, k]; this.T.push(x, y, z, ry); this.T.flatUV(r, 0, 0, 0, w, d); this.T.pop(); }
  screen(x, y, z, w, h, mode = 1, col = 0x50e0a0) { this.scr.add(this.K.M, x, y, z, w, h, mode, col); }
  game(x, y, z, w, h, mode, col, ph = 0, k = 1.15) { this.E.set(col, 1, mode, ph, k, w / h).q(x, y, z, w, h); }
  orb(x, y, z, col, size = 0.6, k = 0.35, sp = 1.5) { this.X.set(col, k, ADD.orb, (x * 0.37 + z * 0.11 + y) % 1, sp, size).sprite(x, y, z); }
  glint(x, y, z, col, size = 0.3, k = 2, ph = 0, sp = 0.5) { this.X.set(col, k, ADD.sparkle, ph, sp, size).sprite(x, y, z); }
  glowPool(x, z, rx, rz, col, k = 0.3, y = 0.03, sp = 0) { this.X.set(col, k, ADD.pool, (x * 0.13 + z * 0.07) % 1, sp).flat(x, y, z, rx * 2, rz * 2); }
  glowHalo(x, y, z, rx, ry, col, k = 0.3, sp = 0) { this.X.set(col, k, ADD.pool, (x * 0.13 + y) % 1, sp).q(x, y, z, rx * 2, ry * 2); }
  /** Soft strip of light on the floor along local X. */
  strip(x, y, z, w, d, col, k = 0.3) { this.X.set(col, k, ADD.strip).flat(x, y, z, w, d); }
  /** Light washing up a wall from y. */
  wash(x, y, z, w, h, col, k = 0.3) { this.X.set(col, k, ADD.rise).q(x, y + h / 2, z, w, h); }
  mover(x, y, z, build, fn) { const k = new CKit(11); build(k); this.movers.push({ g: k.geometry(), M: this.K.M.clone(), p: [x, y, z], fn }); }
}

// ---------------------------------------------------------------- scene
export function relight(A, o) {
  const { background, ...rest } = o;
  const e = makeEnv({ sunDir: [0.35, 1, 0.5], sunColor: 0xfff0dc, sunPower: 1.8, ambSky: [0.6, 0.6, 0.68], ambGround: [0.42, 0.4, 0.44], fog: background ?? 0x141018, fogDensity: 0, cloudShadow: 0, wind: 0.15, shafts: 0, grade: 0.7, ...rest });
  mixEnv(A.light.env, e, e, 0);
  if (background !== undefined) A.scene.background = new THREE.Color(background);
}

/** One dressed interior: static batch, movable pieces, per-frame hooks and events. */
export function createRoom(ctx, { seed = 5, light = {}, atlas = [2048, 2048], ...opts } = {}) {
  const { A } = ctx;
  relight(A, light);
  const u = roomUniforms({ hw: 500, hd: 500, hazeK: 0, ...opts });
  const mat = civicMat(u, opts);
  const B = new Kit3(seed);
  B.A = new (B.A.constructor)(...atlas);
  const scrU = { uEvent: { value: 0 }, uPhase: { value: 0 } };
  // cut-out lettering painted straight onto the floor
  let cut = null;
  B.paintOn = (key, w, h, paint, x, y, z, sw, sd, ry = 0) => {
    if (!cut) { cut = { A: new Atlas(1024, 512), K: new CKit(2) }; cut.A.g.clearRect(0, 0, 1024, 512); cut.K.m(0xffffff); }
    const r = cut.A.add(w, h, (g, a, b) => { g.clearRect(-4, -4, a + 8, b + 8); paint(g, a, b); }, key);
    cut.K.push(x, y, z, ry); cut.K.flatUV(r, 0, 0, 0, sw, sd); cut.K.pop();
  };
  const ups = [], events = {}, arrivals = [];
  let decM = null;
  const decal = () => (decM ||= decalMat(u, B.A.texture()));

  const extras = (b, parent, cast, power) => {
    const add = (o, order = 0) => { if (o) { o.renderOrder = order; parent.add(o); } return o; };
    if (b.Z.n) add(mesh(b.Z.geometry(), mat, cast, true));
    if (b.E.n) add(mesh(b.E.geometry(), litMat(power), false, false));
    if (b.X.n) { const m = add(mesh(b.X.geometry(), glowMat(power), false, false), 3); m.frustumCulled = false; }
    add(b.scr.build(scrU));
    for (const mv of b.movers) {
      const piv = new THREE.Group(); mv.M.decompose(piv.position, piv.quaternion, piv.scale);
      const m = mesh(mv.g, mat, false, true); m.position.set(...mv.p); piv.add(m); parent.add(piv);
      if (mv.fn) { mv.fn(m, 0, 0); ups.push((dt, t) => mv.fn(m, t, dt)); }
    }
  };

  const room = {
    ctx, A, B, K: B.K, u, mat, scrU, env: A.light.env,
    /** A separate, movable group built with the same tools. */
    piece(fn, { cast = true, add = true, power } = {}) {
      const b = new Kit3(seed + 31, B.A); fn(b, b.K);
      const g = new THREE.Group();
      if (b.K.n) g.add(mesh(b.K.geometry(), mat, cast, true));
      if (b.T.n) { const m = mesh(b.T.geometry(), decal(), false, true); g.add(m); }
      if (b.G.n) { const m = mesh(b.G.geometry(), glassMat(), false, false); m.renderOrder = 4; g.add(m); }
      if (b.L.n) { const m = mesh(b.L.geometry(), addMat(), false, false); m.renderOrder = 3; g.add(m); }
      if (b.D.n) { const m = mesh(b.D.geometry(), shadeMat(), false, false); m.renderOrder = 1; g.add(m); }
      extras(b, g, cast, power);
      if (add) A.scene.add(g);
      return g;
    },
    add(o, x = 0, y = 0, z = 0) { o.position.set(x, y, z); A.scene.add(o); return o; },
    up(fn) { ups.push(fn); return fn; },
    on(name, fn) { events[name] = fn; },
    arrive(fn) { arrivals.push(fn); },
    /** A one-shot flourish. */
    flourish(dur, fn) {
      const s = eventTimer(dur);
      ups.push((dt) => { if (!s.on) return; s.step(dt); fn(s.on ? s.k : 1, s.on); });
      return () => { s.fire(); return wait(dur); };
    },
    finish() {
      mount(A, B.finish(), { u, mat });
      extras(B, A.scene, true);
      if (cut) { const m = mesh(cut.K.geometry(), toon({ map: cut.A.texture(), alphaTest: 0.4, key: 'rocket-cut', soft: 0.3, amb: 1.1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), false, true); A.scene.add(m); }
      const tick = (dt, t, cam) => { for (const f of ups) f(dt, t || 0, cam); };
      tick(0, 0);
      A.updaters.push(tick);
      A.onEvent = (name, arg) => events[name]?.(arg);
      const prev = A.arrive;
      A.arrive = () => { prev?.(); for (const f of arrivals) f(); tick(0, clock.t); };
      return room;
    },
  };
  return room;
}

/**
 * A state that opens once. Follows test(); an event may start it early and holds it for the visit.
 * k runs 0..1 over `dur` seconds when it opens in view.
 */
export function latch(room, test, dur, apply, start) {
  const s = { k: test() ? 1 : 0, held: false, run: false };
  const want = () => s.held || !!test();
  const snap = () => { s.held = false; s.run = false; s.k = test() ? 1 : 0; apply(s.k); };
  const go = () => { if (s.k >= 1 || s.run) return; if (clock.skip) { s.k = 1; apply(1); return; } s.run = true; start?.(); };
  room.arrive(snap);
  room.up((dt) => {
    if (test()) s.held = false;
    if (s.run) { s.k = Math.min(1, s.k + dt / dur); if (s.k >= 1) s.run = false; apply(s.k); }
    else if (want()) go();
    else if (s.k > 0) { s.k = 0; apply(0); }
  });
  apply(s.k);
  s.fire = () => { s.held = !test(); go(); return wait(s.run ? dur * (1 - s.k) : 0); };
  s.open = want;
  return s;
}

// ---------------------------------------------------------------- floors
/** Canvas covering [x0, z0, x1, z1]; fn(g) draws in world metres. */
export function paintTex([x0, z0, x1, z1], ppm, fn, data = false) {
  const c = document.createElement('canvas'); c.width = Math.round((x1 - x0) * ppm); c.height = Math.round((z1 - z0) * ppm);
  const g = c.getContext('2d'); g.setTransform(ppm, 0, 0, ppm, -x0 * ppm, -z0 * ppm); fn(g);
  const t = canvasTexture(c);
  if (data) { t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.NearestFilter; }
  return t;
}

/** Flat quads over a list of rects, mapped onto a paintTex of `box`. */
export function floorGeo(rects, [x0, z0, x1, z1], y = 0) {
  const P = [], N = [], T = [], I = [];
  for (const [a, b, c, d] of rects) {
    const i = P.length / 3;
    for (const [x, z] of [[a, b], [a, d], [c, d], [c, b]]) { P.push(x, y, z); N.push(0, 1, 0); T.push((x - x0) / (x1 - x0), 1 - (z - z0) / (z1 - z0)); }
    I.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2));
  g.setIndex(I); g.computeBoundingSphere();
  return g;
}

export const FLOOR = { plate: 0, grate: 1, carpet: 2, marble: 3, spin: 4, pad: 5, plain: 6, wood: 7 };
export const floorCode = (s) => `rgb(${s * 32 + 16},0,0)`;

/**
 * Floor material: painted colour times a procedural surface chosen per texel by `mask`.
 * `tile` is an optional repeating pattern multiplied over carpet.
 */
export function floorMaterial(room, map, mask, { tile = null, tileScale = 6, spinCol = 0xff5040, glow = 0 } = {}) {
  return toon({
    map, key: 'rocket-floor' + (tile ? 't' : ''), soft: 0.3, amb: 1.05,
    uniforms: { uLP: room.u.uLP, uLC: room.u.uLC, uMask: { value: mask }, uTile: { value: tile }, uTS: { value: tileScale }, uSpin: { value: new THREE.Color(spinCol) }, uGlow: { value: glow }, uPow: { value: 1 } },
    fhead: `uniform vec4 uLP[6]; uniform vec4 uLC[6]; uniform sampler2D uMask; uniform sampler2D uTile; uniform float uTS; uniform vec3 uSpin; uniform float uGlow; uniform float uPow;
      float ln(float d, float w){ float aa = fwidth(d) * 1.2 + .002; return 1. - smoothstep(w, w + aa, d); }`,
    frag: /* glsl */`
      vec2 w = vHdW.xz;
      float st = floor(texture2D(uMask, vMapUv).r * 255. / 32.);
      float n1 = texture2D(uNoise, w * .07).r, n2 = texture2D(uNoise, w * .31).g, n3 = texture2D(uNoise, w * 1.7).a;
      float sheen = .1, pat = 1.; vec3 emit = vec3(0.);
      if (st < .5) { // riveted steel plates
        vec2 fp = w / 2.; fp.x += .5 * mod(floor(fp.y), 2.);
        vec2 id = floor(fp), f = fract(fp), e = min(f, 1. - f) * 2.; float d = min(e.x, e.y), h = hdHash(id + 3.);
        pat = (.93 + h * .14) * (1. - ln(d, .025) * .45) + ln(abs(d - .07), .015) * .08;
        vec2 r = abs(f - .5) * 2.; pat -= (1. - smoothstep(.03, .05, length(r - .84))) * .3;
        if (h > .72) pat -= ln(abs(d - .3), .012) * .15;
        pat *= (.92 + n2 * .16) * (.92 + n1 * .16); sheen = .07;
      } else if (st < 1.5) { // grating
        vec2 f = fract(w * vec2(4., 2.)); float g = smoothstep(.3, .4, f.x) * (1. - smoothstep(.85, .95, f.x)) * smoothstep(.08, .14, f.y) * (1. - smoothstep(.86, .92, f.y));
        vec2 e = min(fract(w / 2.), 1. - fract(w / 2.)) * 2.;
        pat = mix(1.02, .68, g * (1. - ln(min(e.x, e.y), .1))); sheen = .05;
      } else if (st < 2.5) { // carpet
        vec2 cq = abs(fract(vec2(w.x + w.y, w.x - w.y) * .7) - .5);
        pat = (.93 + n3 * .14)${tile ? '' : ' * (1. - ln(min(cq.x, cq.y), .02) * .12) * (1. + (1. - smoothstep(.06, .1, length(cq - .5))) * .15)'}; sheen = 0.;
${tile ? `        vec3 tc = texture2D(uTile, w / uTS).rgb; diffuseColor.rgb *= tc; emit = max(tc - .25, 0.) * uGlow;
` : ''}
      } else if (st < 3.5) { // polished checker marble
        vec2 fp = w / 1.5, id = floor(fp), f = fract(fp); float h = hdHash(id);
        float v = 1. - smoothstep(0., .05, abs(sin((w.x * .8 + w.y * 1.1) * 2.5 + n2 * 9. + h * 6.)));
        pat = (mod(id.x + id.y, 2.) > .5 ? .62 : 1.08) * (1. - v * .12) * (1. - ln(min(min(f.x, 1. - f.x), min(f.y, 1. - f.y)), .008) * .3); sheen = .1;
      } else if (st < 4.5) { // spinner field
        vec2 id = floor(w), f = fract(w) - .5, e = .5 - abs(f); float h = hdHash(id + 11.), h2 = hdHash(floor(id / 3.) + 5.);
        float d = min(e.x, e.y);
        pat = (.85 + h * .2) * (1. - ln(d, .03) * .55) + ln(abs(d - .08), .012) * .12;
        float dir = floor(h2 * 4.); vec2 q = dir < 1. ? f : dir < 2. ? -f : dir < 3. ? f.yx : -f.yx;
        float ar = max(abs(q.x) - (q.y + .22) * .9, max(q.y - .12, -.22 - q.y));
        float ar2 = max(abs(q.x) - .07, abs(q.y - .18) - .1);
        float arrow = 1. - smoothstep(0., .03, min(ar, ar2));
        pat += arrow * .35;
        float wv = pow(.5 + .5 * sin(dot(id, vec2(.45, .3)) - uTime * 1.6 + h * 1.5), 8.);
        emit = uSpin * arrow * (.06 + wv * .55) * uPow;
        sheen = .16;
      } else if (st < 5.5) { // safe pad
        vec2 fp = w, f = fract(fp), e = min(f, 1. - f); float d = min(e.x, e.y);
        vec2 r = fract(w * 4.) - .5;
        pat = 1. - ln(d, .02) * .3 - (1. - smoothstep(.12, .18, length(r))) * .07; sheen = .06;
      } else if (st < 6.5) { pat = .96 + n2 * .08; sheen = .08; }
      else { // parquet
        vec2 fp = vec2(w.x / .5, w.y / 2.); fp.y += hdHash(vec2(floor(fp.x), 1.));
        vec2 id = floor(fp), f = fract(fp); float h = hdHash(id);
        pat = (.85 + h * .3) * (.92 + .16 * texture2D(uNoise, vec2(w.x * .9 + h, w.y * .06)).a) * (1. - ln(min(min(f.x, 1. - f.x) * .5, min(f.y, 1. - f.y) * 2.), .01) * .4); sheen = .06;
      }
      diffuseColor.rgb *= pat * (.95 + n1 * .1);
    `,
    outc: /* glsl */`
      vec3 acc = vec3(0.);
      for (int i = 0; i < 6; i++) { vec3 d = uLP[i].xyz - vHdW; float l = length(d) + 1e-4; float a = clamp(1. - l / max(uLP[i].w, 1e-3), 0., 1.); acc += uLC[i].rgb * (a * a * clamp(d.y / l * .6 + .4, 0., 1.)); }
      outgoingLight += diffuseColor.rgb * acc + emit;
      vec3 Vw = normalize(cameraPosition - vHdW);
      float s = w.x * .35 - w.y * .5 + Vw.x * 1.5 + (n1 - .5) * .6;
      float sh = smoothstep(.55, .95, sin(s * 1.3)) * .6 + smoothstep(.8, 1., sin(s * 3.1 + 1.)) * .4;
      outgoingLight += vec3(1., .97, .94) * sheen * (sh * .7 + (1. - Vw.y) * (1. - Vw.y)) * (.4 + .6 * hdShadow);
    `,
  });
}

// ---------------------------------------------------------------- shapes
// Bold slanted R, one unit tall and centred, as an outline with a counter.
const R_OUT = [[-0.38, -0.5], [-0.12, -0.5], [-0.12, -0.12], [0.02, -0.12], [0.2, -0.5], [0.48, -0.5], [0.27, -0.08], [0.38, 0.0], [0.44, 0.1], [0.45, 0.22], [0.42, 0.34], [0.34, 0.44], [0.22, 0.5], [-0.38, 0.5]];
const R_HOLE = [[-0.12, 0.08], [0.12, 0.08], [0.19, 0.13], [0.2, 0.2], [0.18, 0.26], [0.12, 0.3], [-0.12, 0.3]];
const R_TRI = (() => {
  const v = (l) => l.map(([x, y]) => new THREE.Vector2(x, y)), o = v(R_OUT), h = v(R_HOLE);
  const t = THREE.ShapeUtils.triangulateShape(o, [h]);
  return { pts: [...o, ...h].map((q) => [q.x, q.y]), t };
})();
/** Extruded Team Rocket R in the XY plane, `h` tall. */
export function rGlyph(K, x, y, z, h, d = 0.08, slant = 0.14) {
  const P = ([a, b]) => [x + (a + b * slant - 0.04) * h, y + b * h];
  const ids = R_TRI.pts.map((p) => { const [u, v] = P(p); return K.v(u, v, z + d, 0, 0, 1, u, v); });
  for (const [a, b, c] of R_TRI.t) K.otri(ids[a], ids[b], ids[c]);
  for (const [L, sg] of [[R_OUT, 1], [R_HOLE, -1]]) for (let i = 0; i < L.length; i++) {
    const [ax, ay] = P(L[i]), [bx, by] = P(L[(i + 1) % L.length]), l = Math.hypot(bx - ax, by - ay) || 1;
    K.face([[ax, ay, z], [bx, by, z], [bx, by, z + d], [ax, ay, z + d]], [(sg * (by - ay)) / l, (-sg * (bx - ax)) / l, 0], 0.65);
  }
}
/** R on a round badge. */
export function rBadge(K, x, y, z, r, { bg = C.ink, fg = C.red, rim = C.steelLight, glow = 0, d = 0.08 } = {}) {
  const n = seg(r > 0.6 ? 32 : 16, 12);
  K.m(rim, M.metal); K.disc(x, y, z, r, d, n);
  K.m(bg, M.gloss); K.disc(x, y, z + d, r * 0.86, d * 0.4, n, { b: 0 });
  if (glow) K.e(fg, glow); else K.m(fg, M.gloss);
  rGlyph(K, x, y, z + d * 1.4, r * 1.15, d * 0.8);
}
/** Flat R lying on the floor. */
export function rFlat(K, x, y, z, h, d = 0.02) { K.push(x, y, z, 0, -HP); rGlyph(K, 0, 0, 0, h, d); K.pop(); }

/** Diagonal hazard stripes filling a w x h rectangle in XY at z. */
export function hazard(K, x, y, z, w, h, a = C.hazard, b = C.ink, pitch = Math.max(0.3, h * 1.4)) {
  K.m(b); K.face([[x - w / 2, y - h / 2, z], [x + w / 2, y - h / 2, z], [x + w / 2, y + h / 2, z], [x - w / 2, y + h / 2, z]], [0, 0, 1]);
  K.m(a);
  const s = h * 0.8, x0 = -w / 2, x1 = w / 2, cl = (v) => x + clamp(v, x0, x1);
  for (let i = x0 - s; i < x1; i += pitch) {
    const p = [[cl(i), y - h / 2], [cl(i + pitch / 2), y - h / 2], [cl(i + pitch / 2 + s), y + h / 2], [cl(i + s), y + h / 2]];
    if (p[2][0] - p[0][0] < 0.01) continue;
    K.face(p.map(([u, v]) => [u, v, z + 0.004]), [0, 0, 1]);
  }
}
export function hazardFlat(K, x, y, z, w, d, ry = 0, a, b) { K.push(x, y, z, ry, -HP); hazard(K, 0, 0, 0, w, d, a, b, Math.max(0.5, d * 1.5)); K.pop(); }

/** Flat rectangle on the floor. */
export function flat(K, x, y, z, w, d) { K.face([[x - w / 2, y, z - d / 2], [x + w / 2, y, z - d / 2], [x + w / 2, y, z + d / 2], [x - w / 2, y, z + d / 2]], [0, 1, 0]); }
/** Flat ring on the floor. */
export function flatRing(K, x, y, z, r0, r1, n = 32) { K.lathe(x, y, z, [[r1, 0], [r0, 0]], n); }

/** Pipe through corner points with rounded elbows and flanges. */
export function pipe(K, pts, r, col = C.steel, { flange = 2.5, fx = M.metal, n = seg(10, 6) } = {}) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = new THREE.Vector3(...pts[i - 1]), b = new THREE.Vector3(...pts[i]), c = new THREE.Vector3(...pts[i + 1]);
    const k = Math.min(r * 2.2, a.distanceTo(b) / 2, c.distanceTo(b) / 2);
    const p = b.clone().lerp(a, k / a.distanceTo(b)), q = b.clone().lerp(c, k / c.distanceTo(b));
    for (let j = 0; j <= 4; j++) { const t = j / 4; out.push(p.clone().lerp(b, t).lerp(b.clone().lerp(q, t), t).toArray()); }
  }
  out.push(pts[pts.length - 1]);
  K.m(col, fx); K.tube(out, r, n);
  if (!flange) return;
  K.m(mul(col, 0.7), fx);
  for (let i = 0; i < pts.length - 1; i++) {
    const a = new THREE.Vector3(...pts[i]), b = new THREE.Vector3(...pts[i + 1]), L = a.distanceTo(b), cnt = Math.floor(L / flange);
    for (let j = 0; j < cnt; j++) {
      const c = a.clone().lerp(b, (j + 0.5) / cnt), d = b.clone().sub(a).normalize().multiplyScalar(0.05);
      K.rod(c.clone().sub(d).toArray(), c.clone().add(d).toArray(), r * 1.3, r * 1.3, n, { b: 0, bottom: true });
    }
  }
}

/** Valve wheel facing +Z. */
export function valve(K, x, y, z, r = 0.2, col = C.red) {
  K.m(C.steelDark, M.metal); K.rod([x, y, z - 0.2], [x, y, z], 0.04, 0.04, 6);
  K.m(col, M.gloss); K.torus(x, y, z, r, r * 0.14, 14, 5);
  for (let i = 0; i < 3; i++) K.rbox(x, y, z, r * 2, r * 0.14, r * 0.12, 0, 0, i * 1.047, { b: 0 });
}

/** Star outline. */
export const starPts = (r, k = 0.45, n = 5) => Array.from({ length: n * 2 }, (_, i) => { const a = HP + (i / n) * PI, q = i % 2 ? r * k : r; return [Math.cos(a) * q, Math.sin(a) * q]; });

/** Runs fn in a frame whose +Z faces `ry`, with width along local X and depth along local Z. */
export function framed(B, s, ry, fn) {
  const side = Math.abs(Math.sin(ry)) > 0.5;
  B.at(s.x, 0, s.z, ry, () => fn(side ? s.hd * 2 : s.hw * 2, side ? s.hw * 2 : s.hd * 2));
}
