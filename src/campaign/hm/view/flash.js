import * as THREE from 'three';
import { G } from '../../../state.js';
import { anim, ease, clamp, lerp, smooth, rand } from '../../../core.js';
import { sfx } from '../../../audio.js';
import { shader, POST, QUALITY } from '../../../hd/shared.js';
import { PlayFX } from '../../../hd/play/fx.js';
import { count, seg, TAU } from '../../build/traversal/kit.js';
import { quiet, PREMULT } from '../../build/traversal/fx.js';
import { dropUpdater, fxMesh, headless } from './common.js';

// Flash: the burst of light and the darkness it clears.

const DARK_ORDER = 5000, BURST_ORDER = 5010;
const PEAK = 0.6, DUR = 1.6;
const GOLD = 0xffe9a0, WHITE = 0xfffbe8;

const FULL_VS = 'varying vec2 vN; void main(){ vN = position.xy; gl_Position = vec4(position.xy, 0., 1.); }';
const fullGeo = () => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  return g;
};

// ---------------------------------------------------------------- burst

const CORE_VS = `uniform float uS; varying vec2 vU;
  void main(){ vU = position.xy; vec4 mv = modelViewMatrix*vec4(0.,0.,0.,1.); mv.xy += position.xy*uS; gl_Position = projectionMatrix*mv; }`;
const CORE_FS = `uniform float uT; uniform float uRays; varying vec2 vU;
  void main(){
    float r = length(vU), an = atan(vU.y, vU.x);
    float ch = clamp(uT/${PEAK.toFixed(2)}, 0., 1.);
    float b = clamp((uT-${PEAK.toFixed(2)})/${(DUR - PEAK).toFixed(2)}, 0., 1.);
    float on = step(${PEAK.toFixed(2)}, uT);
    float fade = 1.-smoothstep(.1, .8, b);
    vec3 gold = vec3(1., .78, .36), hot = vec3(1., .98, .9);
    vec3 c = vec3(0.);
    // gathering orb
    float cr = mix(.03, .09, ch*ch) * (1. + .12*sin(uT*50.));
    float pre = 1.-on;
    c += pre*(hot*2.5*smoothstep(cr, cr*.5, r) + gold*.9*exp(-r/(cr*1.3))*(.4+ch));
    // rings drawn inward while charging
    for (int i = 0; i < 3; i++) {
      float k = fract(ch*1.6 + float(i)/3.);
      float rr = mix(.4, .05, k*k);
      c += pre*gold*1.4*smoothstep(.01, 0., abs(r-rr))*sin(k*3.1416)*smoothstep(0.,.2,ch);
    }
    // four-point glint
    vec2 q = abs(vU);
    float glint = (exp(-q.y*90.)*exp(-q.x*5.) + exp(-q.x*90.)*exp(-q.y*7.));
    c += hot*glint*(pre*ch*1.2 + on*fade*1.5);
    // the burst
    float e = 1.-pow(1.-b, 3.);
    float core = exp(-r*mix(9., 5., e))*(1.-smoothstep(0., .8, b));
    c += on*(hot*3.*core + gold*.6*exp(-r*5.)*fade);
    float ring = mix(.05, .92, e), w = mix(.03, .008, e);
    c += on*mix(hot, gold, b)*1.8*smoothstep(w, 0., abs(r-ring))*(1.-b);
    float e2 = 1.-pow(1.-clamp(b*1.3-.2,0.,1.), 3.);
    c += on*gold*1.*smoothstep(.012, 0., abs(r-mix(.05,.7,e2)))*(1.-e2)*step(.15,b);
    // rays
    float a1 = an*uRays/6.2832 + uT*.25;
    float id = floor(a1), f = fract(a1)-.5;
    float h = fract(sin(mod(id, uRays)*91.7)*4375.85);
    float len = mix(.35, .95, h)*mix(.25, 1., mix(ch*.4, e, on));
    float width = mix(.2, .01, clamp(r/len, 0., 1.));
    float ray = smoothstep(width, width*.4, abs(f))*smoothstep(len, len*.3, r);
    float a2 = an*uRays*.5/6.2832 - uT*.15;
    float ray2 = pow(max(0., cos(a2*6.2832)), 12.)*smoothstep(.9, .1, r);
    c += mix(gold, hot, .4)*(ray*.9 + ray2*.35)*mix(ch*ch*.35, fade, on);
    c *= smoothstep(1., .8, r);
    gl_FragColor = vec4(c, 0.);
  }`;

const WAVE_VS = `uniform float uR; varying vec2 vU; varying vec3 vW;
  void main(){ vU = position.xz; vec4 w = modelMatrix*vec4(position*uR, 1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`;
const WAVE_FS = `uniform float uB; uniform float uR; varying vec2 vU; varying vec3 vW;
  void main(){
    float r = length(vU), m = (1.-r)*uR;
    float n = texture2D(uNoise, vW.xz*.12).r;
    float edge = smoothstep(.0, .15, m)*exp(-m*3.);
    float wake = exp(-m*.9)*(.3+.5*n)*step(r, 1.);
    float a = (1.-smoothstep(.4, 1., uB));
    vec3 c = (vec3(1.,.95,.8)*edge*1.5 + vec3(1.,.75,.35)*wake*.35)*a;
    gl_FragColor = vec4(c, 0.);
  }`;

const VEIL_FS = `uniform float uA; uniform vec2 uC; uniform float uAsp; varying vec2 vN;
  void main(){ vec2 d = (vN-uC)*vec2(uAsp, 1.); float g = .3+.7*exp(-length(d)*1.5);
    gl_FragColor = vec4(vec3(1.,.93,.75)*uA*g, 0.); }`;

const OVER = { ...PREMULT, depthTest: false };

/** A brilliant burst of light. onPeak() runs at the moment it breaks. */
export async function flashBurst(A, x, y, z, onPeak) {
  let fired = false;
  const peak = () => { if (fired) return; fired = true; onPeak?.(); };
  if (quiet() || !A?.scene || headless()) { peak(); return; }

  const root = new THREE.Group(); root.name = 'hm-flash'; root.position.set(x, y, z);
  const cu = { uT: { value: 0 }, uS: { value: 9 }, uRays: { value: QUALITY.k < 0.6 ? 12 : 18 } };
  const core = fxMesh(new THREE.PlaneGeometry(2, 2), shader({ ...OVER, uniforms: cu, vertexShader: CORE_VS, fragmentShader: CORE_FS }), 'hm-flash-core', BURST_ORDER + 1);
  core.frustumCulled = false;
  const gy = A.ground ? A.ground(x, z) : y - 1;
  const wu = { uR: { value: 0.1 }, uB: { value: 0 } };
  const wave = fxMesh(new THREE.CircleGeometry(1, seg(64, 32)).rotateX(-Math.PI / 2), shader({ ...OVER, uniforms: wu, vertexShader: WAVE_VS, fragmentShader: WAVE_FS }), 'hm-flash-wave', BURST_ORDER);
  wave.position.y = (Number.isFinite(gy) ? Math.min(gy, y) : y - 1) - y + 0.1; wave.frustumCulled = false; wave.visible = false;
  const vu = { uA: { value: 0 }, uC: { value: new THREE.Vector2() }, uAsp: { value: 1 } };
  const veil = fxMesh(fullGeo(), shader({ ...OVER, uniforms: vu, vertexShader: FULL_VS, fragmentShader: VEIL_FS }), 'hm-flash-veil', BURST_ORDER + 3);
  veil.frustumCulled = false;
  root.add(wave, core, veil);
  A.scene.add(root);

  // its own pool, so the motes show over the darkness
  const fx = new PlayFX(Math.round(160 * clamp(QUALITY.k, 0.5, 1.2)));
  fx.attach(A.scene); fx.mesh.renderOrder = BURST_ORDER + 2; fx.mesh.material.depthTest = false; fx.mesh.name = 'hm-flash-motes';

  for (let i = 0, n = count(36, 14); i < n; i++) {
    const a = rand(TAU), u = rand(-0.5, 1), s = Math.sqrt(1 - u * u), r = rand(2.2, 4), life = rand(0.3, 0.42);
    const dx = Math.cos(a) * s, dz = Math.sin(a) * s, v = r / life;
    fx.spawn(i % 3 ? 'streak' : 'spark', x + dx * r, y + u * r, z + dz * r, { vx: -dx * v, vy: -u * v, vz: -dz * v, c: i % 2 ? GOLD : WHITE, I: 2, s: i % 3 ? 0.09 : 0.22, s1: 0.05, life, delay: rand(0, PEAK - life), fin: 0.3, fout: 0.2 });
  }
  sfx('surge');

  const burst = () => {
    sfx('whoosh'); sfx('level');
    for (let i = 0, n = count(70, 24); i < n; i++) {
      const a = rand(TAU), u = rand(-0.3, 1), s = Math.sqrt(1 - u * u), v = rand(4, 13);
      const dx = Math.cos(a) * s, dz = Math.sin(a) * s, kind = i % 4 === 0 ? 'spark' : i % 4 === 1 ? 'streak' : 'mote';
      fx.spawn(kind, x, y, z, { vx: dx * v, vy: u * v * 0.8 + 0.5, vz: dz * v, drag: 3.2, g: -0.6, flut: kind === 'mote' ? 0.8 : 0, c: i % 3 ? GOLD : WHITE, I: 2.2,
        s: kind === 'streak' ? 0.14 : kind === 'spark' ? rand(0.25, 0.45) : rand(0.12, 0.26), s1: 0.03, life: rand(0.6, 1.0), fin: 0, fout: 0.5, spin: rand(-4, 4) });
    }
    const cam = G.camera;
    let cx = 0.5, cy = 0.5;
    if (cam) { const p = new THREE.Vector3(x, y, z).project(cam); if (p.z < 1) { cx = clamp(p.x * 0.5 + 0.5, 0, 1); cy = clamp(p.y * 0.5 + 0.5, 0, 1); } vu.uC.value.set(cx * 2 - 1, cy * 2 - 1); vu.uAsp.value = cam.aspect || 1; }
    POST.shockwave(0.6, cx, cy);
    POST.radialBlur = Math.max(POST.radialBlur, 0.35);
    wave.visible = true;
  };

  let last = 0, err = null;
  try {
    await anim(DUR, (k) => {
      const t = k * DUR, dt = t - last; last = t;
      if (t >= PEAK && !fired) { burst(); try { peak(); } catch (e) { err = e; } }
      cu.uT.value = t;
      const b = clamp((t - PEAK) / (DUR - PEAK), 0, 1);
      cu.uS.value = t < PEAK ? 7 : lerp(9, 13, ease.out(b));
      if (t >= PEAK) {
        wu.uB.value = b; wu.uR.value = lerp(0.5, 22, ease.out(b));
        vu.uA.value = 0.45 * (1 - smooth(0, 0.3, b));
      }
      fx.update(dt);
    }, ease.lin);
  } finally {
    root.removeFromParent(); fx.mesh.removeFromParent();
    for (const m of [core, wave, veil, fx.mesh]) { m.geometry.dispose(); m.material.dispose(); }
  }
  peak();
  if (err) throw err;
}

// ---------------------------------------------------------------- darkness

const DARK_FS = `uniform mat4 uInvVP; uniform vec4 uP; uniform vec4 uW; uniform float uK; varying vec2 vN;
  vec3 unproj(float z){ vec4 p = uInvVP*vec4(vN, z, 1.); return p.xyz/p.w; }
  void main(){
    vec3 o = unproj(-1.), d = normalize(unproj(1.)-o);
    // where this ray meets the floor around the player
    float ty = d.y < -1e-3 ? (uP.y - o.y)/d.y : 1e4;
    ty = clamp(ty, 0., 400.);
    vec3 g = o + d*ty;
    float n = texture2D(uNoise, g.xz*.09 + uTime*.012).r;
    float flick = 1. + .025*sin(uTime*7.3) + .02*sin(uTime*3.1+1.);
    float R = uP.w*flick;
    float dg = length(g.xz-uP.xz) + (n-.5)*.7;
    // keep the player's own figure clear: distance from the ray to an upright capsule
    vec3 a = uP.xyz + vec3(0., .2, 0.), b = uP.xyz + vec3(0., 1.7, 0.);
    vec3 ab = b-a, ao = o-a;
    float dd = dot(d, ab), L = dot(ab, ab), den = max(L - dd*dd, 1e-4);
    float s = clamp((dot(ao, ab) - dd*dot(ao, d))/den, 0., 1.);
    vec3 c = a + ab*s; float tc = max(dot(c-o, d), 0.);
    float dc = length(o + d*tc - c);
    float pool = 1.-smoothstep(R*.45, R*1.25, dg);
    pool = max(pool, 1.-smoothstep(R*.3, R*.95, dc));
    // soft toon steps in the falloff
    float lit = mix(pool, smoothstep(.15,.3,pool)*.35 + smoothstep(.45,.6,pool)*.35 + smoothstep(.75,.9,pool)*.3, .35);
    vec3 col = vec3(0.);
    float alpha = 1.-lit;
    // a faint warm cast at the heart of the pool
    col += vec3(.05,.035,.015)*pool*pool*uK;

    if (uW.w > 0.) {
      float tw = d.y < -1e-3 ? clamp((uW.y - o.y)/d.y, 0., 400.) : 400.;
      vec3 w = o + d*tw;
      float n2 = texture2D(uNoise, w.xz*.06 - uTime*.05).g;
      float dw = length(w.xz-uW.xz) + (n2-.5)*min(2., uW.w*.25);
      float soft = clamp(uW.w*.25, .6, 3.);
      float open = 1.-smoothstep(uW.w-soft, uW.w, dw);
      alpha *= 1.-open;
      float e = dw-uW.w;
      float rim = exp(-abs(e)*4.)*.8 + exp(-max(-e,0.)*1.)*step(e,0.)*.15 + exp(-max(e,0.)*1.8)*step(0.,e)*.2;
      col += vec3(1.6,1.25,.6)*rim*smoothstep(0., 1.5, uW.w)*(.7+.6*n2)*uK;
    }
    alpha *= 1.-(1.-uK)*(1.-uK);
    gl_FragColor = vec4(col, alpha);
  }`;

/**
 * Darkness over an area with a small pool of sight around the player.
 * o.radius (optional) sets the pool's radius in metres.
 */
export function createDarkness(A, o = {}) {
  const state = { k: 1 };
  if (!A?.scene || headless()) return { set(k) { state.k = k; }, wave() {}, dispose() {} };
  const u = { uInvVP: { value: new THREE.Matrix4() }, uP: { value: new THREE.Vector4(0, 0, 0, o.radius ?? 3.5) }, uW: { value: new THREE.Vector4() }, uK: { value: 1 } };
  const mat = shader({ ...OVER, uniforms: u, vertexShader: FULL_VS, fragmentShader: DARK_FS });
  const m = fxMesh(fullGeo(), mat, 'hm-darkness', DARK_ORDER);
  m.frustumCulled = false;
  const floor = (x, z) => { const y = A.ground ? A.ground(x, z) : 0; return Number.isFinite(y) ? y : 0; };
  const follow = () => {
    const P = G.player; if (!P) return;
    const y = P.h?.obj ? P.h.obj.position.y : floor(P.x, P.z);
    u.uP.value.set(P.x, Number.isFinite(y) ? y : floor(P.x, P.z), P.z, u.uP.value.w);
  };
  m.onBeforeRender = (r, s, cam) => {
    follow();
    u.uInvVP.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse);
    mat.uniformsNeedUpdate = true;
  };
  follow();
  A.scene.add(m);
  const tick = () => follow();
  A.updaters.push(tick);
  const show = () => { m.visible = u.uK.value > 0.001; };

  return {
    set(k) { u.uK.value = clamp(+k || 0, 0, 1); show(); },
    wave(x, z, r) {
      if (!(r > 0)) { u.uW.value.w = 0; return; }
      u.uW.value.set(x, floor(x, z), z, r);
    },
    dispose() { dropUpdater(A, tick); m.removeFromParent(); m.geometry.dispose(); mat.dispose(); },
  };
}
