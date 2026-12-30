import * as THREE from 'three';
import { rng, smooth, anim, ease, wait, clock } from '../../../../../core.js';
import { G } from '../../../../../state.js';
import { shader, U, POST } from '../../../../../hd/shared.js';
import { makeEnv, mixEnv } from '../../../../../hd/light.js';
import { makeGlows } from '../../../../../hd/world/regions/pewter/fx.js';
import { ROUTE23, SCENERY } from '../../layout/route23.js';
import { has } from '../../shared.js';
import { makeLights, sockets } from './checks.js';
import { badgeGlow } from './badges.js';
import { count, rgb } from './kit.js';

// Living parts of Route 23: the light that cools with altitude and the answers to story events.

// ---------------- mood ----------------
const HIGH = { sunDir: [0.55, 0.62, 0.55], sunColor: 0xfff4ea, sunPower: 2.9, ambSky: [0.42, 0.5, 0.72], ambGround: [0.36, 0.36, 0.42], zenith: 0x1450c0, horizon: 0xc4dcf4, fog: 0xa8c4e8, fogDensity: 0.0021, cloudShadow: 0.3, wind: 1.5, bloom: 1.15, shafts: 1.3, vignette: 0.06, tint: [0.97, 0.99, 1.04] };
const GARDEN = { sunDir: [0.55, 0.75, 0.4], sunColor: 0xfff0c8, sunPower: 2.6, ambSky: [0.36, 0.5, 0.5], ambGround: [0.3, 0.36, 0.26], zenith: 0x2a78c8, horizon: 0xc8ecd8, fog: 0xa8d4c0, fogDensity: 0.0035, bloom: 1.15, shafts: 1.2, wind: 0.6, vignette: 0.1 };

export function createMood(B) {
  const env = B.A.light.env, low = makeEnv(B.D.env), high = makeEnv(HIGH), garden = makeEnv(GARDEN), target = makeEnv();
  const H = SCENERY.hollow;
  let last = null;
  return (dt, t, cam) => {
    if (!cam) return 0;
    const { x, z } = cam.position, g = smooth(30, 12, Math.hypot(x - H.x, z - H.z));
    mixEnv(target, low, high, smooth(60, -120, z));
    if (g > 0) mixEnv(target, target, garden, g);
    const jump = !last || Math.hypot(x - last[0], z - last[1]) > 30;
    mixEnv(env, env, target, jump ? 1 : 1 - Math.exp(-Math.max(dt, 0) * 2));
    last = [x, z];
    return g;
  };
}

// ---------------- bursts ----------------
/** One reusable burst of glowing motes, plus a ring running over the ground. */
function createBurst() {
  const n = count(160), R = rng(5), a = new Float32Array(n * 4);
  for (let i = 0; i < n * 4; i++) a[i] = R();
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('aS', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
  const u = { uT: { value: 1 }, uA: { value: new THREE.Vector3() }, uB: { value: new THREE.Vector3() }, uCa: { value: new THREE.Color() }, uCb: { value: new THREE.Color() }, uMode: { value: 0 } };
  const motes = new THREE.Mesh(g, shader({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute vec4 aS; uniform float uT, uMode; uniform vec3 uA, uB, uCa, uCb; varying vec2 vQ; varying vec3 vC;
      void main(){
        float side = step(.5, aS.w), t = clamp(uT*1.3 - aS.z*.3, 0., 1.), e = 1.-(1.-t)*(1.-t);
        float ang = aS.x*6.2832, el = aS.y*2.-1.;
        vec3 d = vec3(cos(ang)*sqrt(1.-el*el), el, sin(ang)*sqrt(1.-el*el));
        vec3 c = mix(uA, uB, side);
        if (uMode < .5) { d = normalize(vec3(cos(ang), sin(ang), el*.4+.3)); c += d*(1.2+e*(1.+aS.z*2.2)); c.y += t*.8; }
        else { float r = 1.+e*(5.+aS.y*5.); float w = ang + e*2.5; c += vec3(cos(w)*r, .2+aS.y*1.5+sin(t*3.14)*1.2, sin(w)*r); }
        vec4 mv = viewMatrix*vec4(c,1.); mv.xy += position.xy*(.1+fract(aS.w*7.3)*.12)*(1.-t*.6);
        vQ = position.xy; vC = (mix(uCa, uCb, side)*1.5+.35)*(1.-t*t)*step(.001,t)*2.;
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: 'varying vec2 vQ; varying vec3 vC; void main(){ float a = max(1.-length(vQ),0.); gl_FragColor = vec4(vC*a*a, 1.); }',
  }));
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), shader({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vQ; void main(){ vQ = position.xz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform float uT; uniform vec3 uCa, uCb; varying vec2 vQ; void main(){ float r = length(vQ), e = 1.-(1.-uT)*(1.-uT); float q = (r-e)*12., a = exp(-q*q)*(1.-uT); gl_FragColor = vec4(mix(uCa,uCb,.5)*a*1.5, 1.); }',
  }));
  const object = new THREE.Group(); object.add(motes, ring); object.visible = false;
  for (const m of [motes, ring]) { m.frustumCulled = false; m.renderOrder = 7; m.userData.noReflect = true; }
  return {
    object,
    play(A, Bp, ca, cb, { mode = 0, dur = 1.4, at = A, radius = 8 } = {}) {
      u.uA.value.set(...A); u.uB.value.set(...Bp); u.uCa.value.setRGB(...ca); u.uCb.value.setRGB(...cb); u.uMode.value = mode;
      ring.position.set(at[0], at[1] + 0.12, at[2]); ring.scale.setScalar(radius);
      object.visible = true;
      return anim(dur, (k) => { u.uT.value = k; if (mode) U.uWave.value.set(at[0], at[1], at[2], k * radius * 1.4); }, ease.lin).then(() => { object.visible = false; U.uWave.value.w = 0; });
    },
  };
}

// ---------------- drifting life ----------------
/** Petals over the garden, or snow flurries around the camera high on the climb. */
export function createDrift(mode, x = 0, y = 0, z = 0) {
  const n = count(mode ? 260 : 180), R = rng(mode ? 17 : 99), a = new Float32Array(n * 4);
  for (let i = 0; i < n * 4; i++) a[i] = R();
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('aS', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
  const u = { uAmt: { value: 1 }, uO: { value: new THREE.Vector3(x, y, z) }, uMode: { value: mode } };
  const m = new THREE.Mesh(g, shader({
    uniforms: u, transparent: true, depthWrite: false,
    vertexShader: /* glsl */`
      attribute vec4 aS; uniform float uAmt, uMode; uniform vec3 uO; varying vec2 vQ; varying float vA; varying float vS;
      void main(){
        float life = 8.+aS.z*6., k = fract(uTime/life + aS.w), ph = aS.z*40.;
        vec3 c;
        if (uMode < .5) { c = uO + vec3((aS.x-.5)*30., mix(9., .1, k), (aS.y-.5)*30.); c.xz += uWind.xy*(k-.5)*8.; }
        else {
          vec3 S = vec3(40., 16., 40.);
          vec3 p = aS.xyz*S + vec3(uWind.x*5., -1.6, uWind.y*5.)*uTime*(.7+aS.w*.6);
          c = cameraPosition + mod(p - cameraPosition, S) - S*.5;
        }
        c.xz += vec2(sin(uTime*.9+ph), cos(uTime*.7+ph))*.5;
        float d = distance(c, cameraPosition);
        vA = uAmt*smoothstep(1., 3., d)*(1.-smoothstep(14., 20., d)*uMode)*(uMode > .5 ? .8 : smoothstep(0.,.1,k)*(1.-smoothstep(.85,1.,k)));
        float r = uTime*2.+ph; vec2 q = mat2(cos(r),sin(r),-sin(r),cos(r))*(position.xy*(uMode > .5 ? vec2(.035+.03*aS.w) : vec2(.08,.055)));
        vec4 mv = viewMatrix*vec4(c,1.); mv.xy += q; vQ = position.xy; vS = aS.w;
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: /* glsl */`
      uniform float uMode; varying vec2 vQ; varying float vA; varying float vS;
      void main(){ float a = smoothstep(1.,.5,length(vQ))*vA; if (a < .02) discard;
        vec3 c = uMode > .5 ? vec3(1.) : mix(vec3(1.,.5,.66), vec3(1.,.8,.86), vS);
        gl_FragColor = vec4(hdDim(c*(uAmbSky*.9+uSunCol*.8)), a); }`,
  }));
  m.frustumCulled = false; m.renderOrder = 5; m.userData.noReflect = true; m.visible = false;
  return { object: m, set(v) { u.uAmt.value = v; m.visible = v > 0.01; } };
}

// ---------------- events ----------------
const quick = () => G.noRender || G.auto || clock.skip;

export function installEvents(B) {
  const { A, D } = B, burst = createBurst();
  A.scene.add(burst.object);
  let live = false; // false while state is being restored on arrival

  const checks = ROUTE23.checks.map((c) => {
    const b = D.blocks.find((q) => q.id === c.id), socks = sockets(c);
    const lights = makeLights(c);
    const glow = makeGlows(socks.map((q) => ({ x: c.at[0] + q.x, y: c.y + q.y, z: c.at[1] + q.z + 0.8, r: q.r * 2.6, c: badgeGlow(q.id, 0.45), motes: 8 })));
    A.scene.add(lights, glow);
    const s = { c, b, socks, lit: false, held: false, opening: null, grace: 0, view: null };
    const isOpen = (s.isOpen = () => !!(has(c.flag) || (b && has(b.key))));
    s.show = (on) => { s.lit = on; lights.visible = glow.visible = on; };
    // Obstacle views are created after the scenery, so they are taken over on first use.
    s.bind = () => {
      const view = s.view || !b ? null : A.blockViews?.get(b);
      if (!view?.obj.userData.swing) return s;
      const reset = view.reset, swing = view.obj.userData.swing;
      s.view = view;
      s.set = (open) => { s.opening = null; swing(0); reset(open); };
      s.swing = (dur = 1.1) => {
        if (s.opening) return s.opening;
        if (clock.skip) { if (isOpen() || s.held) s.set(true); return Promise.resolve(); }
        reset(false);
        const run = (s.opening = anim(dur, (k) => { if (s.opening === run) swing(k); }, ease.io).then(() => {
          if (s.opening !== run) return;
          s.opening = null;
          if (isOpen() || s.held) s.set(true);
        }));
        return run;
      };
      // The story may open the block without playing `clear`; swing the leaves either way.
      view.reset = (open) => {
        if (s.opening) return;
        if (open && live && view.obj.visible && !quick() && G.area === A) { s.show(true); s.swing(); return; }
        s.set(open || s.grace > 0);
      };
      view.clear = async () => { s.held = true; await s.swing(); s.held = false; };
      return s;
    };
    return s;
  });

  const sync = () => {
    live = false;
    for (const s of checks) { s.bind(); s.held = s.busy = false; s.grace = 0; s.show(s.isOpen()); s.set?.(s.isOpen()); }
    live = true;
  };
  sync();
  A.arrive = sync;
  let tick = 0;
  A.updaters.push((dt) => {
    if ((tick -= dt) > 0) return; tick = 0.25;
    for (const s of checks) {
      const on = s.isOpen();
      if (s.busy) continue;
      // stay open while the story finishes talking and records the flag
      if (s.grace > 0) { s.grace = on ? 0 : s.grace - 0.25; if (s.grace > 0) continue; }
      if (on !== s.lit) { s.show(on); s.bind().view?.reset(on); }
    }
  });

  const find = (arg) => {
    const key = arg && typeof arg === 'object' ? arg.i ?? arg.check ?? arg.id ?? arg.flag : arg;
    return typeof key === 'number' ? checks[key] : checks.find((s) => s.c.id === key || s.c.flag === key);
  };

  const handlers = {
    /** A gust tears across the meadow as the rival drops in. */
    async ambush(arg) {
      if (quick()) return;
      const p = Array.isArray(arg) ? arg : arg?.at || (arg?.x !== undefined ? [arg.x, arg.z] : ROUTE23.spots.rival);
      const at = [p[0], A.ground(p[0], p[1]), p[1]];
      POST.radialBlur = 0.2; POST.flash = 0.12; POST.flashColor.setRGB(1, 0.9, 0.8);
      burst.play(at, at, [1, 0.75, 0.45], [0.6, 0.9, 0.5], { mode: 1, dur: 1.3, radius: 9 });
      await wait(0.6);
    },
    /** Both badges flare and the barrier swings open. */
    async check(arg) {
      const s = find(arg) || checks.find((q) => !q.isOpen());
      if (!s || quick()) return;
      s.bind(); s.busy = true;
      const { c } = s, [p, q] = s.socks.map((k) => [c.at[0] + k.x, c.y + k.y, c.at[1] + k.z + 1.2]);
      s.show(true);
      POST.flash = 0.15; POST.flashColor.setRGB(...rgb(0xffe8b0));
      burst.play(p, q, badgeGlow(c.badges[0], 1.2), badgeGlow(c.badges[1], 1.2), { at: [c.at[0], c.y, c.at[1] + 4], radius: 10, dur: 1.8 });
      await wait(0.35);
      if (s.view && (s.view.obj.visible || s.opening)) { s.held = true; await s.swing(1.2); s.held = false; }
      else await wait(0.6);
      s.busy = false; s.grace = 20;
    },
  };
  A.onEvent = (name, arg) => handlers[name]?.(arg);
}
