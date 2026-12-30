import * as THREE from 'three';
import { rng } from '../../../../../core.js';
import { shader } from '../../../../../hd/shared.js';
import { count } from '../elite/kit.js';
import { col3 } from '../elite/mat.js';
import { quads, fxMesh, ADD, PREMUL } from '../elite/fx.js';

// Fireworks, confetti and searchlights for the crowning. Each is one draw call driven by a clock uniform `uT`.

const PALETTE = [0xffc040, 0xff4a6a, 0x50c8ff, 0x70f090, 0xc070ff, 0xff8a40, 0xffffff];

/** shells: [{x,y,z,t,r,c,c2,kind}] where t is the burst time in seconds. Positions are local to the mesh. */
export function fireworks(shells, { per = 90, life = 1.6, size = 0.12 } = {}) {
  const R = rng(17); per = count(per, 30);
  const list = [];
  shells.forEach((s, si) => {
    const r = s.r || 5, c1 = col3(s.c ?? PALETTE[si % 6], 1).toArray(), c2 = col3(s.c2 ?? 0xfff0c0, 1).toArray();
    const tilt = new THREE.Euler((R() - 0.5) * 1.2, (R() - 0.5) * 1.2, 0);
    const n = s.kind === 1 ? Math.round(per * 0.6) : per;
    for (let i = 0; i < n; i++) {
      let d;
      if (s.kind === 1) { const a = (i / n) * 6.283; d = new THREE.Vector3(Math.cos(a), Math.sin(a), (R() - 0.5) * 0.06).applyEuler(tilt); }
      else { const y = 1 - (2 * (i + 0.5)) / n, q = Math.sqrt(1 - y * y), a = i * 2.39996; d = new THREE.Vector3(Math.cos(a) * q, y, Math.sin(a) * q); }
      const inner = s.kind === 2 && i % 3 === 0, sp = r * (inner ? 0.55 : 0.92 + R() * 0.12);
      list.push({ p: [s.x, s.y, s.z], aV: [d.x * sp, d.y * sp, d.z * sp, s.t], aC: inner || (s.kind !== 2 && i % 5 === 0) ? c2 : c1, aE: [r, R(), s.kind === 3 ? 1 : 0, 0] });
    }
    list.push({ p: [s.x, s.y, s.z], aV: [0, s.rise || 10, 0, s.t], aC: [1, 0.7, 0.35], aE: [r, R(), 0, 1] });
    list.push({ p: [s.x, s.y, s.z], aV: [0, 0, 0, s.t], aC: c1, aE: [r, R(), 0, 2] });
  });
  const g = quads(list.length, { aV: 4, aC: 3, aE: 4 }, (i) => list[i]);
  const m = shader({
    ...PREMUL, uniforms: { uT: { value: -10 }, uP: { value: new THREE.Vector2(life, size) } },
    vertexShader: /* glsl */`
      attribute vec2 aQ; attribute vec4 aV, aE; attribute vec3 aC; uniform float uT; uniform vec2 uP;
      varying vec2 vQ; varying vec4 vC; varying float vK;
      vec3 at(float t){ t = max(t,0.); vec3 o = aV.xyz*(1.-exp(-t*3.)); o.y -= t*t*aE.x*(.12+aE.z*.2); return o; }
      void main(){
        float t = uT - aV.w, a, w = uP.y; vec3 head = position, tail = position, col = aC;
        vK = 0.;
        if (aE.w > 1.5) { a = t > 0. ? exp(-t*5.)*.5 : 0.; w = aE.x*1.3; vK = 1.; }
        else if (aE.w > .5) {
          float k = (t + .55)/.55; a = step(0.,k)*step(k,1.);
          head.y -= aV.y*(1.-k)*(1.-k*.4); tail = head - vec3(0., aE.x*.5, 0.);
        } else {
          float L = uP.x*(.75+.35*aE.y)*(1.+aE.z*.4), k = clamp(t/L,0.,1.);
          head += at(t); tail += at(t - .16 - aE.z*.14);
          a = step(0.,t)*(1.-smoothstep(.5,1.,k));
          a *= mix(1., .55+.45*sin(uT*35.+aE.y*90.), smoothstep(.55,.85,k));
          w *= 1.-k*.4;
          col = mix(vec3(1.), col, smoothstep(0.,.12,k));
        }
        vec4 h = modelViewMatrix*vec4(head,1.), e = modelViewMatrix*vec4(tail,1.);
        w = max(w, -h.z*.0035);
        vec2 ax = h.xy-e.xy; float l = length(ax); ax = l > 1e-4 ? ax/l : vec2(0.,1.);
        vec4 mv = aQ.y > 0. ? h : e;
        mv.xy += ax*aQ.y*w + vec2(-ax.y,ax.x)*aQ.x*w*(aQ.y > 0. ? 1. : .6);
        vQ = aQ; vC = vec4(col, a);
        gl_Position = a <= .001 ? vec4(2.,2.,2.,1.) : projectionMatrix*mv;
      }`,
    fragmentShader: `varying vec2 vQ; varying vec4 vC; varying float vK; void main(){
      if (vK > .5) { float r = max(1.-length(vQ),0.); gl_FragColor = vec4(vC.rgb*r*r*vC.a, 0.); return; }
      float e = max(1.-abs(vQ.x),0.), along = smoothstep(-1.,.7,vQ.y)*(1.-smoothstep(.8,1.,vQ.y)*.7);
      float a = smoothstep(0.,.6,e)*along*vC.a;
      vec3 c = mix(vC.rgb*1.8, vec3(2.6), e*e*smoothstep(.6,.9,vQ.y)*.5);
      gl_FragColor = vec4(c*a, a*.85); }`,
  });
  const o = fxMesh(g, m, 9); o.visible = false; return o;
}

/** Confetti fired from cannons [{x,y,z,dx,dz,t}] plus a gentle fall over `box` [cx,cz,r,top]. */
export function confetti(cannons, { per = 160, rain = 500, box = [0, 0, 10, 12], life = 7, cols = PALETTE } = {}) {
  const R = rng(23); per = count(per, 40); rain = count(rain, 100);
  const C = cols.map((c) => col3(c, 1.1).toArray());
  const n = cannons.length * per + rain;
  const g = quads(n, { aV: 4, aC: 3, aE: 4 }, (i) => {
    const col = C[i % C.length], seed = [R(), R(), R()];
    if (i < cannons.length * per) {
      const c = cannons[Math.floor(i / per)], sp = 8 + R() * 8;
      return { p: [c.x, c.y, c.z], aV: [c.dx * sp + (R() - 0.5) * 7, sp * (0.8 + R() * 0.6), c.dz * sp + (R() - 0.5) * 7, (c.t || 0) + R() * 0.15], aC: col, aE: [...seed, 0] };
    }
    const a = R() * 6.283, r = Math.sqrt(R()) * box[2];
    return { p: [box[0] + Math.cos(a) * r, box[3] * (0.6 + R() * 0.5), box[1] + Math.sin(a) * r], aV: [0, 0, 0, 0.3 + R() * 2.5], aC: col, aE: [...seed, 1] };
  });
  const m = shader({
    side: THREE.DoubleSide, uniforms: { uT: { value: -10 }, uL: { value: life } },
    vertexShader: /* glsl */`
      attribute vec2 aQ; attribute vec4 aV, aE; attribute vec3 aC; uniform float uT, uL; varying vec3 vC;
      void main(){
        float t = uT - aV.w, tt = max(t,0.);
        float drag = 2.2, e = (1.-exp(-tt*drag))/drag;
        vec3 c = position + aV.xyz*e;
        float fall = 1.3+aE.x*1.2;
        c.y -= fall*max(tt - (aE.w > .5 ? 0. : .35), 0.);
        float fl = smoothstep(0.,1.,tt);
        c.x += sin(tt*2.5+aE.y*30.)*.5*fl; c.z += cos(tt*2.1+aE.z*30.)*.5*fl;
        float landed = step(c.y, .03); c.y = max(c.y, .03);
        float a = tt*(5.+aE.y*6.)+aE.z*20., b = tt*3.+aE.x*20.;
        float s = (.035+aE.z*.03)*step(0.,t)*(1.-smoothstep(uL-1.2,uL,uT))*smoothstep(4.,8.,length(c-cameraPosition));
        vec3 o = vec3(aQ.x*s, aQ.y*s*(aE.y > .7 ? 2.2 : 1.3), 0.);
        o.yz = mat2(cos(a),sin(a),-sin(a),cos(a))*o.yz; o.xz = mat2(cos(b),sin(b),-sin(b),cos(b))*o.xz;
        if (landed > .5) o = vec3(aQ.x*s, 0., aQ.y*s*1.3);
        vC = aC*(.7+.5*abs(sin(a)))*(uAmbSky*.6+uSunCol*.6+.2);
        gl_Position = s <= 0. ? vec4(2.,2.,2.,1.) : projectionMatrix*viewMatrix*vec4(c+o,1.);
      }`,
    fragmentShader: 'varying vec3 vC; void main(){ gl_FragColor = vec4(vC,1.); }',
  });
  return fxMesh(g, m, 0);
}

/** Sweeping searchlights. list: [{x,y,z,c,lean,ph}] */
export function searchlights(list, { len = 60, w = 4, gain = 0.25 } = {}) {
  const g = quads(list.length, { aC: 3, aD: 4 }, (i) => { const l = list[i]; return { p: [l.x, l.y, l.z], aC: col3(l.c ?? 0xfff0d0).toArray(), aD: [l.lean ?? 0, l.ph ?? i * 1.7, l.back ?? -0.2, l.amp ?? 0.35] }; });
  const m = shader({
    ...ADD, uniforms: { uG: { value: gain }, uP: { value: new THREE.Vector2(len, w) }, uPh: { value: 0 } },
    vertexShader: /* glsl */`
      attribute vec2 aQ; attribute vec3 aC; attribute vec4 aD; uniform vec2 uP; uniform float uPh; varying vec2 vQ; varying vec3 vC;
      void main(){
        float t = aQ.y*.5+.5;
        float an = aD.x + sin(uPh*.8+aD.y)*aD.w;
        vec3 ax = normalize(vec3(sin(an), cos(an), aD.z + cos(uPh*.6+aD.y)*.15));
        vec3 c = position + ax*t*uP.x;
        vec3 sd = normalize(cross(ax, normalize(cameraPosition-c)));
        c += sd*aQ.x*mix(.4, uP.y, t);
        vQ = vec2(aQ.x,t); vC = aC;
        gl_Position = projectionMatrix*viewMatrix*vec4(c,1.);
      }`,
    fragmentShader: `uniform float uG; varying vec2 vQ; varying vec3 vC; void main(){ float e = max(1.-abs(vQ.x),0.); float a = e*e*(1.-vQ.y)*(1.-vQ.y)*smoothstep(0.,.05,vQ.y); gl_FragColor = vec4(vC*a*uG,1.); }`,
  });
  return fxMesh(g, m, 8);
}

/** Fountains of golden sparks. list: [[x,y,z]]. uG fades them in and out. */
export function fountains(list, { per = 70, h = 6, col = 0xffc050 } = {}) {
  const R = rng(31); per = count(per, 24);
  const c = col3(col, 2.2).toArray(), w = [2.4, 2, 1.4];
  const g = quads(list.length * per, { aV: 4, aC: 3 }, (i) => { const a = R() * 6.283, s = R() * 1.6; return { p: list[Math.floor(i / per)], aV: [Math.cos(a) * s, 0.75 + R() * 0.35, Math.sin(a) * s, R()], aC: i % 3 ? c : w }; });
  const m = shader({
    ...ADD, uniforms: { uG: { value: 0 }, uH: { value: h } },
    vertexShader: `attribute vec2 aQ; attribute vec4 aV; attribute vec3 aC; uniform float uG, uH; varying vec2 vQ; varying vec3 vC;
      void main(){ float k = fract(uTime*.9+aV.w); float t = k*1.1;
        vec3 p = position + vec3(aV.x*t, uH*uG*aV.y*4.*k*(1.-k*.75), aV.z*t);
        vec4 mv = viewMatrix*vec4(p,1.); mv.xy += aQ*vec2(.05,.16)*(1.-k*.5);
        vQ = aQ; vC = aC*(1.-k)*uG*(.6+.4*sin(uTime*30.+aV.w*50.));
        gl_Position = projectionMatrix*mv; }`,
    fragmentShader: 'varying vec2 vQ; varying vec3 vC; void main(){ float r = max(1.-length(vQ),0.); gl_FragColor = vec4(vC*r,1.); }',
  });
  const o = fxMesh(g, m, 9); o.visible = false; return o;
}
