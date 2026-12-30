import * as THREE from 'three';
import { rng } from '../../../../../core.js';
import { shader } from '../../../../../hd/shared.js';
import { GYM } from '../../layout/gym.js';
import { C, ADD, STATE_GLSL, count, arc, glc, TAU } from './core.js';

// Warp tiles and the burst that greets each landing.

const KIND = { two: 0, one: 1, secret: 2, shortcut: 3, back: 4 };
const LOOK = {
  two: [0xc030ff, 0x20c8ff], one: [0xff5a78, 0xffa060], secret: [0x60c8c0, 0x9080d0], back: [0x40e0c0, 0x9080ff], shortcut: [0xffb830, 0xfff0a0],
};
export function kindOf(p) {
  if (p.shortcut || p.needs) return 'shortcut';
  if (p.secret) return GYM.rooms[p.from]?.sigil === 'secret' ? 'back' : 'secret';
  return GYM.pads.some((q) => q.from === p.dest && q.dest === p.from && !q.needs) ? 'two' : 'one';
}

const PREMUL = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };

export function buildPads(B) {
  const { K, G, u } = B, pos = [], dat = [], idx = [];
  GYM.pads.forEach((p, i) => {
    const kind = kindOf(p), [x, z] = p.at, r = p.r || 1.1, [a, b] = LOOK[kind], gate = kind === 'shortcut';
    const e = r * 1.9, base = pos.length / 3;
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(x + sx * e, 0.035, z + sz * e); dat.push(sx * 1.9, sz * 1.9, KIND[kind] + (p.main ? 8 : 0), i * 1.37); }
    idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
    if (kind === 'secret') { for (let k = 0; k < 3; k++) G.swirl(x, 0.05, z, r * 0.8, 0.8, 0.04, a, 1.2, { speed: 0.2 }); return; }
    if (!gate) {
      K.gold(kind === 'back' ? 0xa89870 : C.gold); K.lathe(x, 0, z, [[r + 0.2, 0], [r + 0.18, 0.05], [r + 0.1, 0.08], [r + 0.02, 0.05], [r, 0.0]], 40);
      for (let k = 0; k < (kind === 'one' ? 3 : 4); k++) { const an = (k / (kind === 'one' ? 3 : 4)) * TAU + 0.785; K.glow(b, 2); K.spindle(x + Math.cos(an) * (r + 0.12), 0.08, z + Math.sin(an) * (r + 0.12), 0.09, 0.14, 0.05, 4); }
    }
    const faint = kind === 'back' ? 0.5 : 1;
    G.ribbon(arc(x, 0.8, z, r * 0.92, 0, TAU, 32), 0.8, a, 0.4 * faint, { kind: 2, side: [0, 1, 0], loop: true, gate, speed: kind === 'one' ? -1.5 : 1.8 });
    G.halo(x, 0.6, z, 1.7, a, 0.16 * faint, { gate, pull: 0.2 });
    for (let k = 0; k < count(12, 6); k++) G.swirl(x, 0.05, z, r * 0.9, 2.2, 0.06, k % 2 ? a : b, 2.6 * faint, { speed: 0.4, gate });
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aD', new THREE.Float32BufferAttribute(dat, 4)); g.setIndex(idx);
  const m = new THREE.Mesh(g, shader({
    uniforms: u, ...PREMUL, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    vertexShader: STATE_GLSL + `attribute vec4 aD; varying vec4 vD; varying float vB; varying vec3 vW;
      void main(){ vD = aD; vW = position; vB = gWave(position.xz) + gLand(position.xz); gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.); }`,
    fragmentShader: /* glsl */`
      uniform float uGate; varying vec4 vD; varying float vB; varying vec3 vW;
      float ring(float r, float c, float w){ float aa = fwidth(r)*1.2; return 1. - smoothstep(w, w + aa + .01, abs(r - c)); }
      void main(){
        vec2 q = vD.xy; float r = length(q);
        if (r > 1.9) discard;
        float code = floor(vD.z + .5), hint = step(7.5, code), kind = code - hint*8.;
        float t = uTime + vD.w*3.;
        float a = atan(q.y, q.x);
        vec3 c1 = ${glc(LOOK.two[0])}, c2 = ${glc(LOOK.two[1])};
        float vis = 1., spin = 1., seg = 6.;
        if (kind == 1.) { c1 = ${glc(LOOK.one[0])}; c2 = ${glc(LOOK.one[1])}; spin = -1.; seg = 3.; }
        if (kind == 2.) { c1 = ${glc(LOOK.secret[0])}; c2 = ${glc(LOOK.secret[1])}; vis = .22 + .1*sin(t*.8); }
        if (kind == 3.) { c1 = ${glc(LOOK.shortcut[0])}; c2 = ${glc(LOOK.shortcut[1])}; vis = uGate; seg = 8.; }
        if (kind == 4.) { c1 = ${glc(LOOK.back[0])}; c2 = ${glc(LOOK.back[1])}; vis = .6; }
        if (vis < .01) discard;
        float disc = 1. - smoothstep(.97, 1.01, r);
        // vortex
        float sw = sin(a*3. + log(r + .08)*5.*spin - t*2.6*spin)*.5 + .5;
        float nz = texture2D(uNoise, vec2(a*.318 + r*.3 - t*.08*spin, r*.4 + t*.1)).r;
        float vort = smoothstep(.35, 1., sw*.7 + nz*.5)*(1. - smoothstep(.55, .78, r));
        vec3 col = ${glc(0x100830)} + c1*(.12 + vort*.75) + c2*pow(vort, 4.)*.6;
        col += mix(c2, vec3(1.), .3)*exp(-r*9.)*1.8*(.8 + .2*sin(t*3.));
        // rune band
        float ra = a + t*.5*spin;
        float cell = fract(ra/6.2832*seg*2.), id = floor(ra/6.2832*seg*2.);
        float band = step(.74, r)*step(r, .9);
        float tick = band*step(.2, cell)*step(cell, .8)*(mod(id, 2.) < .5 ? ring(r, .82, .025) : step(.44, cell)*step(cell, .56));
        float lines = ring(r, .95, .03) + ring(r, .72, .018);
        if (kind == 1.) {
          // broken ring and chevrons falling inward
          float br = step(.25, fract(a/6.2832*3. - t*.15));
          lines = ring(r, .95, .035)*br + ring(r, .72, .018);
          float ca = fract(a/6.2832*3. + .5) - .5;
          float ch = fract(r*2.2 + t*.9 + abs(ca)*1.6);
          float chev = smoothstep(.0, .05, ch)*(1. - smoothstep(.18, .24, ch))*step(abs(ca), .28)*step(.2, r)*step(r, .7);
          col = ${glc(0x2a0a28)} + c1*(.25 + vort*.4) + c2*chev*1.8 + c1*exp(-r*8.)*1.5;
        } else {
          // counter-rotating triangle seal
          float ta = a - t*.7;
          float tri = cos(3.14159/3.)/cos(mod(ta, 2.0944) - 1.0472);
          float tri2 = cos(3.14159/3.)/cos(mod(ta + 1.0472, 2.0944) - 1.0472);
          lines += (ring(r, .68*tri, .015) + ring(r, .68*tri2, .015))*.7;
        }
        col += c2*(lines*1.3 + tick*.9);
        float pulse = fract(t*.6);
        col += c2*ring(r, pulse*.95, .03)*(1. - pulse)*1.2;
        col *= 1. + vB*1.5;
        float alpha = disc;
        if (kind == 2.) {
          // only fragments of the pattern show through
          float frag = smoothstep(.35, .65, texture2D(uNoise, q*.35 + vD.w).g + .15*sin(a*2. + t*.3));
          alpha = disc*frag*.8; col = col*.8 + c1*lines*.8;
        }
        // halo on the floor
        float halo = exp(-max(r - 1., 0.)*4.5)*(1. - disc)*(.35 + .1*sin(t*2.))*smoothstep(1.9, 1.4, r);
        vec3 outc = col*alpha + c1*halo*(kind == 2. ? .3 : 1.);
        if (hint > .5) {
          // a faint gold glint circles the true way now and then
          float ga = t*.9, on = smoothstep(.2, .9, sin(t*.7)*.5 + .5);
          vec2 gp = vec2(cos(ga), sin(ga))*.95, d = abs(q - gp);
          float glint = exp(-length(d)*14.)*1.5 + (exp(-d.x*60.) + exp(-d.y*60.))*exp(-length(d)*6.);
          float trail = ring(r, .95, .03)*smoothstep(1.2, 0., mod(ga - a, 6.2832));
          outc += ${glc(0xffc850)}*(glint*1.6 + trail*.9)*on;
        }
        gl_FragColor = vec4(hdDim(outc)*vis, alpha*vis);
      }`,
  }));
  m.renderOrder = 4; m.frustumCulled = false;
  return m;
}

/** One reusable burst of rings, light and sparks. */
export function buildBurst(u) {
  const R = rng(9), n = count(90, 40), rings = 5;
  const pos = [], d = [], idx = [];
  const quad = (p, k, s) => { const b = pos.length / 3; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(...p); d.push(x, y, k, s); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  for (let i = 0; i < rings; i++) quad([0, 0, 0], 0, i / rings);
  quad([0, 0, 0], 1, 0); // column
  quad([0, 0, 0], 3, 0); // flash
  for (let i = 0; i < n; i++) quad([R(), R(), R()], 2, R());
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aD', new THREE.Float32BufferAttribute(d, 4)); g.setIndex(idx);
  const U = { ...u, uB: { value: new THREE.Vector4(0, 0, 0, 9) }, uBC: { value: new THREE.Color(C.magenta) }, uBC2: { value: new THREE.Color(C.cyan) } };
  const m = new THREE.Mesh(g, shader({
    uniforms: U, ...ADD, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      attribute vec4 aD; uniform vec4 uB; uniform vec3 uBC; uniform vec3 uBC2; varying vec2 vQ; varying vec3 vC; varying float vK;
      void main(){
        float k = aD.z, s = aD.w, T = uB.w, sc = uB.z; vec3 o = vec3(uB.x, 0., uB.y);
        vec4 mv; float a = 1.; vec3 c = mix(uBC, uBC2, fract(s*3.7));
        if (k < .5) {
          float i = s*5., t = clamp((T - i*.09)/(.9 + i*.08), 0., 1.), e = 1. - pow(1. - t, 3.);
          float r = (i < .5 ? 4.2 : 2.6 - i*.3)*e*sc + .2;
          float y = i < .5 ? .08 : .3 + i*.45 + e*(.6 + i*.35);
          if (i > 3.5) { r = 6.*e*sc + .2; y = .1; }
          mv = viewMatrix*vec4(o + vec3(aD.x*r, y*mix(1., sc, .5), aD.y*r), 1.);
          a = (1. - t*t)*step(.001, t)*2.2; c = mod(i, 2.) < .5 ? uBC : uBC2;
        } else if (k < 1.5) {
          float t = clamp(T/.8, 0., 1.);
          vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
          float w = (1.3 - t)*sc;
          mv = viewMatrix*vec4(o + right*aD.x*w + vec3(0., (aD.y*.5 + .5)*7.*sc, 0.), 1.);
          a = (1. - t)*(1. - t)*1.3; c = mix(uBC, uBC2, .4);
        } else if (k < 2.5) {
          float t = clamp(T/(1. + position.z*.8), 0., 1.), e = 1. - pow(1. - t, 2.5);
          float an = position.x*6.283 + e*2.5, rr = (.3 + e*(1.2 + position.y*2.8))*sc;
          vec3 p = o + vec3(cos(an)*rr, .2 + e*(.5 + s*3.5)*sc - t*t*.8, sin(an)*rr);
          mv = viewMatrix*vec4(p, 1.); mv.xy += aD.xy*(.12 + position.z*.18)*(1. - t*.6)*sc;
          a = (1. - t)*2.5;
        } else {
          float t = clamp(T/.5, 0., 1.);
          mv = viewMatrix*vec4(o + vec3(0., 1., 0.), 1.); mv.xy += aD.xy*(2. + t*2.5)*sc;
          a = (1. - t)*.9; c = mix(uBC, vec3(1.), .3);
        }
        vQ = aD.xy; vC = c*a; vK = k; gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vQ; varying vec3 vC; varying float vK;
      void main(){
        float r = length(vQ), a;
        if (vK < .5) { a = smoothstep(.7, .93, r)*(1. - smoothstep(.93, 1., r)); a = a*a*1.5 + smoothstep(.3, .95, r)*step(r, .95)*.12; }
        else if (vK < 1.5) { float x = 1. - abs(vQ.x), h = vQ.y*.5 + .5; a = x*x*(1. - h)*(.6 + .6*texture2D(uNoise, vec2(vQ.x*.5, h*.3 - uTime)).r); }
        else if (vK < 2.5) { vec2 q = abs(vQ); a = max(1. - r*1.8, 0.) + max(1. - q.x*6. - q.y, 0.)*.7 + max(1. - q.y*6. - q.x, 0.)*.7; }
        else { a = max(1. - r, 0.); a *= a; }
        gl_FragColor = vec4(vC*a, 1.);
      }`,
  }));
  m.frustumCulled = false; m.renderOrder = 14; m.visible = false;
  const b = U.uB.value;
  return {
    mesh: m,
    fire(x, z, kind = 'two', scale = 1) { const [c1, c2] = LOOK[kind] || LOOK.two; U.uBC.value.set(c1); U.uBC2.value.set(c2); b.set(x, z, scale, 0); m.visible = true; },
    stop() { b.w = 9; m.visible = false; },
    update(dt) {
      if (!m.visible) { u.uLand.value.w = 0; return; }
      b.w += dt; const t = b.w;
      u.uLand.value.set(b.x, b.y, 1 + t * 7, Math.max(0, 1 - t / 1.2));
      if (t > 2) { m.visible = false; u.uLand.value.w = 0; }
    },
  };
}

/** Rings of the telepathic pulse sweeping through the void. */
export function buildPulse(u) {
  const g = new THREE.RingGeometry(0.001, 1, 96, 1).rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, shader({
    uniforms: u, ...ADD, side: THREE.DoubleSide,
    vertexShader: STATE_GLSL + `varying vec2 vP; void main(){ float R = uPulseW.z + 6.; vP = uPulseW.xy + position.xz*R; gl_Position = projectionMatrix*viewMatrix*vec4(vP.x, -1.2, vP.y, 1.); }`,
    fragmentShader: STATE_GLSL + /* glsl */`
      varying vec2 vP;
      void main(){
        float d = length(vP - uPulseW.xy) - uPulseW.z;
        float a = 0.;
        for (int i = 0; i < 3; i++) { float e = d + float(i)*7.5; a += (exp(-e*e*2.)*1.1 + exp(min(e, 0.)*.6)*step(e, 0.)*.18)*(1. - float(i)*.28); }
        float n = texture2D(uNoise, vP*.03 + uTime*.05).r;
        vec3 c = mix(${glc(C.magenta)}, ${glc(C.cyan)}, n*.6);
        gl_FragColor = vec4(c*a*uPulseW.w*(.6 + n*.8), 1.);
      }`,
  }));
  m.frustumCulled = false; m.renderOrder = 10; m.visible = false;
  return m;
}
