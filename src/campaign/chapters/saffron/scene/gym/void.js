import * as THREE from 'three';
import { rng } from '../../../../../core.js';
import { shader, QUALITY } from '../../../../../hd/shared.js';
import { GYM } from '../../layout/gym.js';
import { C, STATE_GLSL, count, curve, arc, glc, themeOf, PI, TAU } from './core.js';
import { monolith, underside, column } from './props.js';

// The cosmic void around the islands.

function dome(u) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), shader({
    uniforms: u, side: THREE.BackSide, depthWrite: false, depthTest: false,
    defines: QUALITY.low ? { CHEAP: 1 } : {},
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: STATE_GLSL + /* glsl */`
      varying vec3 vW;
      float nz(vec2 p){ return textureLod(uNoise, p, 0.).r; }
      float nz2(vec2 p){ return textureLod(uNoise, p, 0.).g; }
      vec3 h3(vec2 p){ vec3 q = fract(vec3(p.xyx)*vec3(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz)*q.zyx); }
      // stereographic projection about the usual view direction keeps the sky free of seams
      vec2 proj(vec3 d){ vec3 f = normalize(vec3(0., -.45, -1.)); vec3 x = vec3(1., 0., 0.), y = cross(x, f); vec3 l = vec3(d.x, dot(d, y), dot(d, f)); return l.xy/(1. + max(l.z, -.6)); }
      vec3 stars(vec2 p, float sc, float dens, float px, float gain){
        vec2 g = p*sc, id = floor(g); vec3 h = h3(id);
        if (h.z > dens) return vec3(0.);
        vec2 o = fract(g) - .5 - (h.xy - .5)*.6;
        float d = length(o), b = fract(h.z*91.7 + h.x*7.1);
        float r0 = .035 + b*b*b*.07, r = max(r0, px*sc*1.3);
        float tw = .7 + .3*sin(uTime*(.8 + b*2.5) + h.x*40.);
        vec3 c = mix(vec3(.65, .75, 1.), h.y > .5 ? vec3(1., .75, .95) : vec3(1., .9, .75), h.x*.8);
        float core = exp(-d*d/(r*r)*2.5);
        return c*core*(.25 + b*b*b*2.6)*tw*gain*min(1., r0/r*1.6);
      }
      vec4 nebula(vec2 p, float t){
        vec2 w = vec2(nz(p*.21 + vec2(t*.003, 0.)), nz2(p*.23 - vec2(0., t*.0025)));
        vec2 q = p + (w - .5)*1.6;
        float a = nz(q*.33 + t*.0015), b = nz2(q*.8 - t*.002);
        float f = a*.7 + b*.3;
#ifndef CHEAP
        f += (textureLod(uNoise, q*1.1 + w*.3, 0.).a - .5)*.18;
#endif
        // one broad diagonal band of cloud, dark space elsewhere
        float band = p.y*.8 + p.x*.45 + (w.x - .5)*.9;
        float mask = exp(-band*band*7.)*.9 + .12*smoothstep(.45, .75, nz2(p*.15 + 2.));
        float hue = nz2(p*.19 + 3.1);
        float body = smoothstep(.38, .8, f)*mask;
        vec3 c = ${glc(0x241a80)}*smoothstep(.3, .75, f)*(.3 + mask)*.75;
        c += mix(${glc(0x5a34d8)}, ${glc(0xc03ca8)}, smoothstep(.48, .7, hue))*body*.6;
        c += ${glc(0x1c80d8)}*smoothstep(.5, .8, b)*smoothstep(.55, .38, hue)*(.3 + mask)*.6;
        float fil = 1. - abs(nz(q*.5 + 7.) - .5)*2.;
        c += mix(${glc(0xff70c8)}, ${glc(0x60c8ff)}, hue)*pow(fil, 18.)*body*.35;
        c += ${glc(0xd0b0ff)}*smoothstep(.65, .88, f)*mask*.25;
        c *= .5 + .5*smoothstep(.3, .6, nz2(q*.6 + 1.7));
        return vec4(c, body);
      }
      void main(){
        vec3 d = normalize(vW - cameraPosition);
        float t = uTime, down = max(-d.y, 0.);
        vec2 sp = proj(d);
        vec2 par = vec2(cameraPosition.x, -cameraPosition.z)*.004;
        vec3 c = mix(${glc(0x05041a)}, ${glc(0x150c40)}, smoothstep(-1., .1, d.y));
        // glow pooled behind the sanctum
        vec3 sd = normalize(vec3(uSanct.x, 8., uSanct.y - 20.) - cameraPosition);
        float sg = max(dot(d, sd), 0.);
        c += ${glc(0x5a28b0)}*pow(sg, 14.)*.4 + ${glc(0xc040b0)}*pow(sg, 80.)*.2;
        vec4 neb = nebula(sp*1.5 + par + vec2(.3, .1), t);
        c += neb.rgb;

        // spiral galaxy in the depths
        vec2 gp = sp - vec2(.42, -.42) + par*1.5;
        gp = mat2(.87, .5, -.5, .87)*gp; gp.y *= 1.9;
        float gr = length(gp)/.28, ga = atan(gp.y, gp.x);
        float arms = mix(.6, .5 + .5*sin(ga*2. - log(gr + .05)*5.5 + t*.03), smoothstep(.05, .3, gr));
        float gn = nz(gp*3. + t*.002);
        float gal = exp(-gr*2.8)*(.2 + arms*arms*1.5)*(.4 + gn*1.2);
        c += mix(${glc(0x5878ff)}, ${glc(0xff70d0)}, arms)*gal*.8 + ${glc(0xffd8b0)}*exp(-gr*gr*60.)*1.3;

        float px = length(fwidth(sp));
        float dens = .22 + neb.a*.5 + gal*.6;
        c += stars(sp + par*.5, 70., dens, px, 1.);
#ifndef CHEAP
        c += stars(sp*1.07 + 5. + par, 150., dens*.7, px, .55);
#endif
        c += stars(sp + 11. + par*1.5, 22., .1, px, 1.4);

        c = mix(c, c*vec3(1.5, .65, 1.25) + ${glc(0x500850)}*.45, uMood.x*.8);
        c = mix(c, c*vec3(.7, 1.05, 1.3), uMood.y*.7);
        if (uPulseW.w > 0.) {
          vec2 hp = cameraPosition.xz + d.xz*((cameraPosition.y + 8.)/max(down, .03));
          float w = gWave(hp)*smoothstep(.02, .12, down);
          c += mix(${glc(C.magenta)}, ${glc(C.cyan)}, .35)*w*.6;
        }
        c += ${glc(0x6020a0)}*uMood.z*.2;
        gl_FragColor = vec4(hdDim(c), 1.);
      }`,
  }));
  m.renderOrder = -10; m.frustumCulled = false;
  return m;
}

const gap = (x, z) => { let g = 1e9; for (const o of GYM.list) g = Math.min(g, Math.hypot(x - o.x, z - o.z) - o.rad); return g; };

export function buildVoid(B) {
  const { F, G, u } = B, R = rng(77), r = (a, b) => a + (b - a) * R();

  // drifting debris, mostly below the islands
  for (let i = 0, n = 0, max = count(70, 30); i < 2000 && n < max; i++) {
    const x = r(-60, 60), z = r(-60, 60), g = gap(x, z);
    if (g < 3) continue;
    const outer = Math.abs(x) > 38 || z < -40;
    const y = outer ? r(-25, 4) : r(-24, -6), s = r(0.25, 0.9) * (R() < 0.1 ? 2 : 1) * (outer ? 1.8 : 1);
    const T = themeOf(GYM.roomAt(x, z)), p = [x, y, z];
    F.move(p, { axis: [r(-1, 1), 1, r(-1, 1)], spin: r(0.1, 0.4), bob: r(0.4, 1.2), drift: r(0.5, 1.8) }, () => {
      const k = R();
      if (k < 0.65) { F.rock(C.rock); F.lump(x, y, z, s, s * r(0.7, 1.4), s, 6, 4); if (s > 1.2) F.gem(p, [0.3, 1, 0.2], s * 1.6, s * 0.35, T.glow); }
      else if (k < 0.85) F.gem(p, [0, 1, 0], s * 1.6, s * 0.35, R() < 0.5 ? T.glow : T.glow2, true);
      else { F.push(x, y, z, r(0, 6), r(0, 3)); F.marble(C.lilac); F.cyl(0, -s, 0, s * 0.5, s * 0.5, s * 2, 10, { bottom: true }); F.gold(); F.ring(0, s * 0.6, 0, s * 0.52, s * 0.06, 12, 4); F.pop(); }
    });
    n++;
  }

  // distant monoliths ringing the gym
  const ring = 14;
  for (let i = 0; i < ring; i++) {
    const a = -PI * 0.6 + (i / (ring - 1)) * PI * 1.2 + r(-0.06, 0.06);
    if (Math.abs(a) < 0.3) continue; // keep the sky behind the orrery open
    const d = r(85, 140), x = Math.sin(a) * d, z = -Math.cos(a) * d * 0.9 + 5, h = r(22, 46), y = r(-16, 4);
    const col = [C.magenta, C.cyan, C.purple][i % 3];
    F.move([x, y, z], { spin: r(0.03, 0.07) * (i % 2 ? 1 : -1), bob: r(1, 2.5) }, () => {
      F.push(x, y, z, r(0, 6), r(-0.12, 0.12), r(-0.12, 0.12));
      monolith(F, h, h * 0.16, 0x2e2870, col, { sides: i % 3 ? 4 : 6, d: i % 3 ? 0.6 : 1, gem: i % 2 === 0 });
      if (i % 4 === 0) { F.gold(); F.ring(0, 0, 0, h * 0.22, h * 0.008, 32, 5); }
      F.pop();
    });
    G.halo(x, y, z, h * 0.6, col, 0.08, { pull: 0 });
  }
  // nearer monoliths sunk in the gaps
  for (const [x, y, z, h] of [[-11.5, -13, 21, 7], [11.5, -14, 20, 6], [-13, -15, -5, 8], [13, -13, -6, 7], [-54, -10, 12, 16], [55, -9, 14, 17], [-56, -8, -18, 18], [56, -10, -14, 16]]) {
    const col = x < 0 ? C.cyan : C.magenta;
    F.move([x, y, z], { spin: 0.1, bob: 0.8 }, () => { F.push(x, y, z, 0, 0.1, x * 0.004); monolith(F, h, h * 0.2, 0x342c78, col, { gem: true }); F.pop(); });
    G.halo(x, y + h * 0.3, z, h * 0.5, col, 0.1, { pull: 0 });
  }
  // ruined islets far off
  for (const [x, y, z, s] of [[-58, -12, -40, 6], [60, -10, -44, 7], [-36, -22, -80, 8], [38, -18, -84, 7], [-24, -34, 28, 6], [24, -36, 2, 7]]) {
    F.move([x, y, z], { spin: 0.02, bob: 1 }, () => {
      F.marble(0x7a6cb8); F.lathe(x, y - 0.8, z, [[s, 0], [s, 0.8], [0, 0.8]], 20);
      F.gold(); F.ring(x, y - 0.2, z, s, 0.15, 24, 4);
      underside(F, x, y - 0.8, z, s, s * 2, C.rock, { n: 12, rows: 5, spurs: 2 });
      for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU; column(F, x + Math.cos(a) * s * 0.7, y, z + Math.sin(a) * s * 0.7, s * r(0.6, 1.6), s * 0.1, 0x9888d0, { broken: k % 2 === 0 }); }
      F.cluster([x, y, z], [0, 1, 0], s * 1.2, x < 0 ? C.cyan : C.magenta, 5, C.purple);
    });
    G.halo(x, y + s * 0.6, z, s * 1.6, x < 0 ? C.cyan : C.magenta, 0.14, { pull: 0 });
  }
  // a colossal broken ring far behind the sanctum
  F.move([0, 4, -150], { axis: [0, 0, 1], spin: 0.01 }, () => {
    F.push(0, 4, -150, 0, PI / 2);
    for (let k = 0; k < 9; k++) {
      const a0 = (k / 9) * TAU, len = (TAU / 9) * 0.72;
      F.stone(0x3a2e80); F.band(0, 0, 0, 62, 3, 3, 14, { a0, arc: len });
      F.rune(C.purple, 2.2); F.band(0, 1.55, 0, 62, 0.5, 0.2, 14, { a0: a0 + 0.04, arc: len - 0.08 });
    }
    F.pop();
  });

  // rivers of psychic energy winding beneath the islands
  const rivers = [
    [[-70, -16, 50], [-30, -13, 42], [-11, -11, 24], [-12, -12, 8], [-14, -13, -8], [-40, -16, -30], [-70, -14, -50]],
    [[70, -18, 45], [32, -14, 40], [11, -11, 22], [12, -12, 10], [15, -14, -8], [40, -16, -32], [70, -12, -55]],
    [[-60, -20, -5], [-25, -17, -8], [0, -18, -2], [25, -17, -8], [60, -19, 0]],
  ];
  rivers.forEach((pts, i) => {
    const c = curve(pts, 80), a = [C.cyan, C.magenta, C.purple][i], b = [C.azure, C.purple, C.magenta][i];
    G.ribbon(c, 2.4, a, 0.4, { col2: b, speed: 0.8 });
    G.ribbon(c.map(([x, y, z], k) => [x + Math.sin(k * 0.2) * 1.5, y + 1 + Math.cos(k * 0.15), z]), 0.8, b, 0.6, { col2: a, speed: 1.3 });
    for (let k = 0; k < count(20, 8); k++) { const p = c[Math.floor(R() * c.length)]; G.mote(p[0] + r(-2, 2), p[1] + r(-1, 2), p[2] + r(-2, 2), 0.1, k % 2 ? a : b, 2, { star: k % 5 === 0, drift: 1.5 }); }
  });
  // vast slow gyre beneath everything
  for (let i = 0; i < 3; i++) G.ribbon(arc(0, -30 - i * 6, 5, 30 + i * 14, i * 2, i * 2 + 4.5, 80, (t, a) => [Math.cos(a) * (26 + i * 14 + t * 10), -30 - i * 6 + Math.sin(t * 6) * 2, 5 + Math.sin(a) * (26 + i * 14 + t * 10)]), 5, [C.purple, C.magenta, C.cyan][i], 0.25, { speed: 0.7 });
  // aurora curtains on the horizon
  for (let i = 0; i < 4; i++) {
    const a0 = -1.5 + i * 0.75;
    G.ribbon(arc(0, 0, 0, 1, a0, a0 + 0.9, 50, (t, a) => { const d = 170 + i * 12 + Math.sin(t * 7 + i) * 12; return [Math.sin(a) * d, 14 + Math.sin(t * 5 + i * 2) * 6, -Math.cos(a) * d]; }), 24, i % 2 ? C.magenta : C.cyan, 0.16, { kind: 4, side: [0, 1, 0], col2: C.purple });
  }
  // nebula wisps and stars with real depth
  for (let i = 0; i < count(24, 10); i++) G.mist(r(-80, 80), r(-45, -18), r(-80, 60), r(16, 30), [C.purple, C.magenta, C.azure, C.cyan][i % 4], 0.07, { flat: 0.5 });
  for (let i = 0; i < count(260, 120); i++) {
    const x = r(-110, 110), z = r(-120, 70), y = r(-70, -8);
    G.mote(x, y, z, r(0.06, 0.14), [0xffffff, 0xa0c0ff, 0xffa0e8, 0xffe0a0][i % 4], 1.8, { star: i % 7 === 0, rise: 0.5, drift: 0.6, speed: 0.4 });
  }
  for (let i = 0; i < count(70, 30); i++) {
    const x = r(-45, 45), z = r(-45, 50); if (gap(x, z) < 1.5) continue;
    G.mote(x, r(-5, 2), z, 0.06, i % 2 ? C.pink : C.cyan, 1.8, { rise: 3, drift: 1, star: i % 6 === 0 });
  }
  return dome(u);
}
