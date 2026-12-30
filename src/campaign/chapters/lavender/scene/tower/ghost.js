import * as THREE from 'three';
import { clamp, smooth, damp, ease, rng } from '../../../../../core.js';
import { shader, POST } from '../../../../../hd/shared.js';
import { G } from '../../../../../state.js';
import { ghostState, player } from '../../layout/flags.js';
import { Sprites, fxMesh, ADD, count, burst, column, ring } from './fx.js';
import { sigil } from './sigil.js';
import { LOW } from './core.js';

// The unidentifiable ghost that bars the passage on the top floor, the aura around the unmasked
// Marowak, and the spirit's ascent.

/**
 * The body of the apparition: a camera-facing mass of warped smoke, pale at the crown and sinking
 * into dark violet tatters. Layers sit at different depths so it keeps volume as the camera orbits.
 */
function massMat(u, layer) {
  return shader({
    uniforms: { ...u, uLayer: { value: layer } }, transparent: true, depthWrite: false,
    vertexShader: /* glsl */`uniform float uLayer; varying vec2 vU; varying float vY;
      void main(){
        vU = position.xy;
        float s = length(modelMatrix[0].xyz);
        // keep the mass upright: turn about Y only, leaning back a little toward a high camera
        vec3 right = normalize(vec3(viewMatrix[0][0], 0., viewMatrix[2][0]));
        vec3 upv = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vec3 up = normalize(mix(vec3(0.,1.,0.), upv, .55));
        vec3 toC = normalize(cameraPosition - (modelMatrix*vec4(0.,0.,0.,1.)).xyz);
        float k = uLayer < .5 ? 1.25 : uLayer < 1.5 ? 1. : .92;
        vec3 c = (modelMatrix*vec4(0.,0.,0.,1.)).xyz + toC*(uLayer-1.)*.5;
        vec3 w = c + (right*position.x*3.6 + up*position.y*3.4)*s*k;
        vY = w.y;
        gl_Position = projectionMatrix*viewMatrix*vec4(w,1.);
      }`,
    fragmentShader: /* glsl */`uniform float uLayer; uniform float uRage; uniform float uPh; uniform float uFade; uniform float uDis; uniform float uSwell; uniform vec3 uRim; uniform vec3 uCore;
      varying vec2 vU; varying float vY;
      float N(vec2 p){ return texture2D(uNoise, p).r; }
      float M(vec2 p){ return texture2D(uNoise, p).g; }
      void main(){
        float t = uPh*.16 + uLayer*3.1;
        vec2 q = vU;
        // domain-warped smoke rising through the body
        vec2 w1 = vec2(N(q*.32+vec2(t, -t*.8)), M(q*.32+vec2(-t*.7, -t))) - .5;
        vec2 p = q + w1*(.16+.22*(1.-smoothstep(-.8,.3,q.y)));
        float n = N(p*vec2(.55,.4)+vec2(uLayer, -t*1.6))*.6 + M(p*vec2(1.2,.8)+vec2(.3, -t*2.4))*.4;
        // lumpy crown over a flaring skirt
        float y = p.y;
        float crown = length((p-vec2(.03*sin(uPh),.22))/vec2(.40+uSwell*.05,.40));
        float lobe = min(length((p-vec2(-.30,.02+sin(uPh*1.3)*.05))/vec2(.24,.26)), length((p-vec2(.31,.08+cos(uPh*1.1)*.05))/vec2(.22,.27)));
        float skirtW = mix(.6,.36,smoothstep(-.7,.2,y)) + uSwell*.04;
        float skirt = max(abs(p.x+sin(y*4.+uPh*2.)*.05)/skirtW, max((y-.2)*4., 0.));
        float d = min(min(crown, lobe), skirt);
        d += (n-.5)*mix(.75,.35,smoothstep(-.5,.4,y));
        // tatters
        float strand = N(vec2(p.x*1.6+uLayer, p.y*.25-t*2.));
        float hem = smoothstep(-.95,-.25, y + (strand-.5)*1.1);
        float body = (1.-smoothstep(.7,1.15,d))*hem;
        float edge = smoothstep(.5,.95,d)*body;
        // dissolve
        float dv = n*.8 + (y*.5+.5)*.4 + .1 - uDis*1.45;
        float keep = smoothstep(0.,.06,dv);
        float burn = (1.-smoothstep(0.,.09,dv))*step(.001,uDis)*keep;
        float fade = uFade*keep*smoothstep(-.1,.6,vY)*(1.-smoothstep(.85,1.,max(abs(vU.x),abs(vU.y))));
        vec3 rim = mix(uRim, vec3(1.1,.25,.7), uRage*.55);
        if (uLayer < .5) {
          float g = (1.-smoothstep(.5,1.5,d))*hem;
          gl_FragColor = vec4(rim*.55, g*.45*fade); return;
        }
        if (uLayer > 1.5) {
          float f = smoothstep(.55,.8,n)*body*(1.-smoothstep(.1,.5,y)*.6);
          gl_FragColor = vec4(mix(rim, vec3(.8,.75,1.), .4)*.8, f*.35*fade); return;
        }
        float top = smoothstep(-.55,.45,y+(n-.5)*.5);
        vec3 pale = mix(rim*.5, vec3(.55,.5,.9), .45);
        vec3 c = mix(uCore, pale, top*(.22+.6*n));
        // hollow under the brow
        float hollow = 1.-smoothstep(.3,.9,length((p-vec2(0.,.1))/vec2(.46,.5)));
        c = mix(c, uCore*1.4+rim*.06*n, hollow*.85);
        c += rim*edge*1.3*(.5+n);
        c += rim*smoothstep(.6,.85,strand)*(1.-top)*.5;
        c += vec3(1.,1.3,2.2)*burn*1.2;
        gl_FragColor = vec4(c, clamp(body*(.8+.2*n),0.,1.)*fade);
      }`,
  });
}

/** Slanted hollow eyes and a wavering maw. */
function faceMat(u) {
  return shader({
    uniforms: u, transparent: true, depthWrite: false,
    vertexShader: /* glsl */`varying vec2 vU; void main(){
        vU = position.xy; float s = length(modelMatrix[0].xyz);
        vec3 right = normalize(vec3(viewMatrix[0][0], 0., viewMatrix[2][0]));
        vec3 upv = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vec3 up = normalize(mix(vec3(0.,1.,0.), upv, .55));
        vec3 c = (modelMatrix*vec4(0.,0.,0.,1.)).xyz;
        vec3 w = c + (right*position.x*1.7 + up*(position.y*1.7+.45))*s;
        vec4 mv = viewMatrix*vec4(w,1.); mv.xyz *= 1.-1.5/length(mv.xyz);
        gl_Position = projectionMatrix*mv; }`,
    fragmentShader: /* glsl */`uniform float uRage; uniform float uFade; uniform float uDis; uniform float uPh; uniform vec3 uRim; varying vec2 vU;
      void main(){
        vec2 q = vU; float t = uPh;
        q += (vec2(texture2D(uNoise, q*.5+t*.08).r, texture2D(uNoise, q*.5-t*.07+.5).g)-.5)*.07;
        vec2 e = vec2(abs(q.x)-.36, q.y-.2);
        float tilt = .42+uRage*.25; e = mat2(cos(tilt),-sin(tilt),sin(tilt),cos(tilt))*e;
        float open = smoothstep(.0,.04,abs(fract(uTime*.17)-.5));
        // almond eye
        float ex = e.x/.27; float eh = (.11+uRage*.05)*max(1.-ex*ex,0.)*open;
        float eye = abs(ex) > 1. ? 9. : abs(e.y)/max(eh,.002);
        float eyeD = length(e/vec2(.27,.13));
        vec2 m = q-vec2(0.,-.36);
        m.x += sin(m.y*14.+t*5.)*.015;
        float mw = .24+uRage*.12, mh = .1+uRage*.2+.03*sin(t*3.);
        m.y += (m.x*m.x)*2.6 - abs(sin(m.x*28.))*.03*sign(m.y);
        float mouth = length(m/vec2(mw, mh));
        float eIn = 1.-smoothstep(.8,1.15,eye), mIn = 1.-smoothstep(.85,1.1,mouth);
        float glow = exp(-eyeD*eyeD*1.2);
        float pin = exp(-dot(e,e)*500.);
        vec3 hot = mix(vec3(.85,.7,1.6), vec3(1.8,.6,1.2), uRage);
        vec3 c = hot*glow*.5;
        float a = glow*.35;
        c = mix(c, vec3(.02,0.,.05)+hot*.25*smoothstep(.5,1.,mouth), mIn); a = max(a, mIn*.9);
        c = mix(c, hot*(1.+uRage*1.)*(1.3-eye*.7)+vec3(1.,.9,1.)*pin*3., eIn); a = max(a, eIn);
        a *= uFade*(1.-smoothstep(0.,.3,uDis))*(1.-smoothstep(.8,1.,length(vU)));
        gl_FragColor = vec4(c, a);
      }`,
  });
}

/** Smoke that churns around the shroud. */
function churn(u, n) {
  const S = new Sprites(), R = rng(5);
  for (let i = 0; i < n; i++) S.add(0, 0, 0, 0, 0.6 + R() * 0.7, 0xffffff, 1, [R() * 6.283, R(), R(), R()]);
  return fxMesh(S.geometry(), shader({
    uniforms: u, transparent: true, depthWrite: false,
    vertexShader: /* glsl */`uniform float uRage; uniform float uFade; uniform float uDis; uniform float uSwell; uniform vec3 uRim; uniform vec3 uCore;
      attribute vec4 aD; attribute vec4 aE; varying vec2 vQ; varying vec4 vC; varying float vS;
      void main(){
        float life = fract(uTime*(.12+aE.w*.1) + aE.y);
        float a = aE.x + uTime*.3 + life*1.5;
        float r = (1.2+aE.z*1.1)*(1.-life*.6) + uSwell*.6 + uDis*2.5;
        vec3 p = vec3(cos(a)*r*1.15, life*4.2+.1, sin(a)*r*.7);
        vec4 mv = modelViewMatrix*vec4(p,1.);
        mv.xy += aD.xy*aD.z*(1.2-life*.6)*(1.+uDis);
        vC = vec4(mix(uCore*1.5, uRim*.7, smoothstep(.2,1.,life)*(.4+aE.w*.6)), sin(life*3.1416)*.32*uFade*(1.-uDis*.6));
        vQ = aD.xy; vS = aE.x; gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: /* glsl */`varying vec2 vQ; varying vec4 vC; varying float vS;
      void main(){ float r = length(vQ); float n = texture2D(uNoise, vQ*.25+vS+uTime*.03).r;
        float a = (1.-smoothstep(.1,1.,r+(n-.5)*.9))*(1.-smoothstep(.7,1.,r));
        gl_FragColor = vec4(vC.rgb*(.7+.6*n), a*vC.a); }`,
  }), 13);
}

/** Tendrils that reach out to both walls of the passage. */
function tendrils(u, reach) {
  const P = [], D = [], I = [], R = rng(9); let n = 0;
  const arms = LOW ? 8 : 14, segs = 14;
  for (let i = 0; i < arms; i++) {
    const side = i % 2 ? 1 : -1, h = 0.4 + R() * 2.6, dz = (R() - 0.5) * 2.2, len = reach * (0.8 + R() * 0.4), seed = R(), lift = (R() - 0.3) * 1.6;
    for (let k = 0; k <= segs; k++) for (const s of [-1, 1]) { P.push(side * len, h, dz); D.push(k / segs, s, seed, lift); }
    for (let k = 0; k < segs; k++) { const b = n + k * 2; I.push(b, b + 1, b + 3, b, b + 3, b + 2); }
    n += (segs + 1) * 2;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aD', new THREE.Float32BufferAttribute(D, 4)); g.setIndex(I);
  return fxMesh(g, shader({
    uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: /* glsl */`uniform float uPh; uniform float uSwell; attribute vec4 aD; varying vec3 vD;
      vec3 at(float t){
        float ph = aD.z*20., sp = uPh*3.2;
        float L = position.x*(.85+.15*sin(uTime*.9+ph)+uSwell*.25);
        return vec3(L*(.25+.75*t), position.y + aD.w*t*t + sin(t*5.-sp+ph)*.3*t, position.z*t + cos(t*4.-sp*.8+ph)*.35*t);
      }
      void main(){
        vec3 a = (modelViewMatrix*vec4(at(aD.x),1.)).xyz, b = (modelViewMatrix*vec4(at(aD.x+.05),1.)).xyz;
        vec2 d = normalize(b.xy-a.xy+1e-5); float w = .5*(1.-aD.x*.85);
        a.xy += vec2(-d.y,d.x)*aD.y*w; vD = aD.xyz; gl_Position = projectionMatrix*vec4(a,1.);
      }`,
    fragmentShader: /* glsl */`uniform float uFade; uniform float uDis; uniform float uRage; uniform vec3 uRim; uniform vec3 uCore; varying vec3 vD;
      void main(){
        float e = abs(vD.y); float n = texture2D(uNoise, vec2(vD.x*.6-uTime*.15, vD.z+vD.y*.1)).r;
        float a = (1.-smoothstep(.3,1.,e+(n-.5)*.8))*(1.-smoothstep(.6,1.,vD.x))*smoothstep(0.,.15,vD.x);
        vec3 rim = mix(uRim, vec3(1.,.35,.75), uRage*.6);
        vec3 c = mix(uCore*2., rim*.9, smoothstep(.1,.9,e)*.7 + n*.3);
        gl_FragColor = vec4(c, a*.6*uFade*(1.-smoothstep(0.,.5,uDis)));
      }`,
  }), 12);
}

/** A soft rising soul: bright core in a teardrop glow. */
function soul() {
  const u = { uK: { value: 0 } };
  const m = fxMesh(new THREE.PlaneGeometry(2, 2), shader({
    uniforms: u, ...ADD, depthTest: false,
    vertexShader: 'varying vec2 vU; void main(){ vU = position.xy; vec4 mv = modelViewMatrix*vec4(0.,0.,0.,1.); mv.xy += position.xy*vec2(1.6,2.2)*length(modelMatrix[0].xyz); gl_Position = projectionMatrix*mv; }',
    fragmentShader: /* glsl */`uniform float uK; varying vec2 vU;
      void main(){ vec2 q = vU; q.x += sin(q.y*5.-uTime*3.)*.05; q.x /= mix(.5,1.,smoothstep(-1.,.2,q.y));
        float r = length(q-vec2(0.,.15)); float n = texture2D(uNoise, q*.3+vec2(0.,-uTime*.2)).r;
        float a = exp(-r*r*5.)*(.7+.6*n)*(1.-smoothstep(.7,1.,length(vU)));
        float core = exp(-r*r*40.);
        gl_FragColor = vec4((vec3(.55,.75,1.3)*a*1.4 + vec3(1.,.97,.9)*core*4.)*uK, 1.); }`,
  }), 16);
  m.userData.k = u.uK; m.visible = false;
  return m;
}

const DUR = { haunt: 1.8, reveal: 1.9, calm: 4.5 };

export function buildGhost(C, [gx, gz], [mx, mz], halfW) {
  const u = {
    uRage: { value: 0 }, uPh: { value: 0 }, uSwell: { value: 0 }, uFade: { value: 1 }, uDis: { value: 0 },
    uRim: { value: new THREE.Color().setRGB(0.55, 0.32, 1.3) }, uCore: { value: new THREE.Color().setRGB(0.035, 0.015, 0.09) },
  };
  const root = C.add(new THREE.Group()); root.position.set(gx, 0.3, gz);
  const quad = new THREE.PlaneGeometry(2, 2);
  const layers = [0, 1, 2].map((i) => { const m = fxMesh(quad, massMat(u, i), 13 + i); m.position.y = 2.1; return m; });
  const face = fxMesh(quad, faceMat(u), 16); face.position.y = 2.1;
  root.add(tendrils(u, halfW + 0.5), churn(u, count(36)), ...layers, face);
  const pool = C.add(sigil(3.2, 0x6a30ff, 0xc080ff, 1)); pool.position.set(gx, 0.04, gz);

  // Marowak's aura
  const auraRing = C.add(sigil(1.7, 0x8060ff, 0xa0d0ff, 1)); auraRing.position.set(mx, 0.04, mz);
  const auraCol = C.add(column(1.1, 0.7, 3.2, 0x9070ff, 0.5)); auraCol.position.set(mx, 0, mz);

  // flourishes
  const shock = C.add(ring(0xa060ff, 14)); shock.position.set(gx, 0.06, gz);
  const shreds = C.add(burst({ n: 110, col: 0xb0a0ff, r: 1.6, rise: 4, spread: 3, size: 0.12, swirl: 2 })); shreds.position.set(gx, 0.5, gz);
  const flash = C.add(ring(0xc0e0ff, 10)); flash.position.set(gx, 0.06, gz);
  const spirit = C.add(soul());
  const calmCol = C.add(column(1.6, 1.2, 12, 0xc8d8ff, 0)); calmCol.position.set(mx, 0, mz); calmCol.visible = false;
  const calmRing = C.add(ring(0xc8d8ff, 12)); calmRing.position.set(mx, 0.06, mz);
  const motes = C.add(burst({ n: 140, col: 0xd8e4ff, r: 1.2, rise: 9, spread: 1.5, size: 0.11, swirl: 4, seed: 7 })); motes.position.set(mx, 0, mz);
  const motes2 = C.add(burst({ n: 80, col: 0xfff0d0, r: 0.6, rise: 7, spread: 2.5, size: 0.1, swirl: -3, seed: 11 })); motes2.position.set(mx, 1, mz);

  // `shown` is what is drawn. An event may run ahead of its flag, sometimes by a whole dialogue,
  // so `held` keeps that lead for as long as the script runs.
  const st = { shown: 'ghost', fx: null, t: 0, held: 0, aura: 0, dir: new THREE.Vector2(0, 1), dist: 3, peace: 0, recent: null, since: 0 };
  const AFTER = { reveal: 'marowak', calm: 'gone' };

  const start = (name) => {
    if (AFTER[name] ? st.recent === name && st.shown === AFTER[name] : st.fx === name && st.t < 0.5) return; // already playing
    st.fx = name; st.t = 0;
    if (AFTER[name]) { st.shown = AFTER[name]; st.held = 4; st.recent = name; st.since = 0; }
    if (name === 'haunt') {
      const P = player(); st.dir.set(P.x - gx, P.z - gz); st.dist = st.dir.length(); if (st.dist > 0.01) st.dir.divideScalar(st.dist); else st.dir.set(0, 1);
      C.play(shock, 1.1, 0.35); POST.aberration = 0.5; POST.radialBlur = 0.35;
    } else if (name === 'reveal') { C.play(shreds, 2.0, 0.2); C.play(flash, 1.2, 0.1); }
    else { C.play(motes, 4.2, 0.2); C.play(motes2, 3.4, 1.0); C.play(calmRing, 2.2, 0.1); }
  };
  for (const k in DUR) C.events[k] = () => start(k);

  const settle = () => { st.shown = ghostState(); st.fx = null; st.held = 0; st.recent = null; st.aura = st.shown === 'marowak' ? 1 : 0; st.peace = st.shown === 'gone' ? 1 : 0; };
  settle(); C.arrivals.push(settle);

  C.ups.push((dt, t, cam, P) => {
    const real = ghostState();
    st.since += dt; if (st.since > 10 && st.held <= 0) st.recent = null;
    if (real === st.shown) st.held = 0;
    else if (st.held > 0) { if (!G.busy) st.held -= dt; if (st.held <= 0) { st.shown = real; st.recent = null; } }
    else if (st.shown === 'ghost' && real === 'marowak') start('reveal');
    else if (real === 'gone') start('calm');
    else { st.shown = real; st.fx = null; st.recent = null; }
    if (st.fx) { st.t += dt; if (st.t >= DUR[st.fx]) st.fx = null; }
    const k = st.fx ? st.t / DUR[st.fx] : 1;

    // ghost
    C.focus = st.shown !== 'gone' || st.fx ? [gx, gz] : null;
    let vis = st.shown === 'ghost' ? 1 : 0, dis = 0, rage = 0, swell = 0, lunge = 0;
    const near = 1 - smooth(3, 12, Math.hypot(P.x - gx, P.z - gz));
    if (st.fx === 'haunt') {
      vis = st.shown === 'ghost' ? 1 : 1 - smooth(0.7, 1, k);
      rage = smooth(0, 0.15, k) * (1 - smooth(0.6, 1, k));
      lunge = k < 0.18 ? -0.25 * Math.sin((k / 0.18) * Math.PI) : Math.sin(Math.min(1, (k - 0.18) / 0.6) * Math.PI);
      swell = rage * 1.2;
      if (k > 0.3 && k < 0.6) POST.aberration = Math.max(POST.aberration, 0.35);
    } else if (st.fx === 'reveal') {
      vis = 1; dis = ease.io(clamp((k - 0.05) / 0.85, 0, 1)); rage = (1 - smooth(0, 0.4, k)) * 0.6; swell = Math.sin(k * Math.PI) * 0.8;
    }
    root.visible = vis > 0.01 && dis < 0.999;
    if (root.visible) {
      const reach = Math.min(3, Math.max(1.2, (st.dist || 3) - 1.6)) * lunge;
      const shake = rage * 0.06;
      root.position.set(gx + st.dir.x * reach + Math.sin(t * 50) * shake, 0.35 + Math.sin(t * 1.3) * 0.18 + Math.max(0, lunge) * 0.3, gz + st.dir.y * reach);
      const s = 1 + Math.max(0, lunge) * 0.15 + Math.sin(t * 1.7) * 0.02;
      root.scale.set(s, s * (1 + swell * 0.05), s);
      u.uPh.value += dt * (0.5 + rage * 1.5); u.uFade.value = vis; u.uDis.value = dis; u.uSwell.value = swell;
      u.uRage.value = Math.max(rage, near * 0.25);
    }
    const gv = vis * (1 - dis);
    pool.visible = gv > 0.01; pool.userData.u.uK.value = gv * 0.9; pool.userData.u.uP.value = rage; pool.userData.spin(dt);

    // aura
    const wantA = st.shown === 'marowak' ? (st.fx === 'reveal' ? smooth(0.4, 1, k) : 1) : 0;
    st.aura = st.fx === 'reveal' ? wantA : damp(st.aura, wantA, 3, dt);
    auraRing.visible = auraCol.visible = st.aura > 0.01;
    auraRing.userData.u.uK.value = st.aura; auraRing.userData.spin(dt); auraCol.userData.k.value = st.aura * (0.3 + 0.1 * Math.sin(t * 2));

    // ascent
    let calm = 0;
    if (st.fx === 'calm') {
      calm = smooth(0, 0.15, k) * (1 - smooth(0.6, 1, k));
      const rise = ease.io(clamp((k - 0.1) / 0.9, 0, 1));
      spirit.position.set(mx + Math.sin(k * 7) * 0.4 * rise, 1.0 + rise * 8, mz);
      spirit.scale.setScalar(0.8 + Math.sin(k * Math.PI) * 0.5);
      spirit.userData.k.value = smooth(0, 0.12, k) * (1 - smooth(0.65, 1, k));
    }
    spirit.visible = calmCol.visible = st.fx === 'calm'; calmCol.userData.k.value = calm * 0.45;
    st.peace = damp(st.peace, st.shown === 'gone' ? 1 : 0, 0.8, dt);

    // light thrown on the surroundings
    const L = C.U.uTwDynC.value, D = C.U.uTwDyn.value;
    if (calm > 0) { D.set(mx, 2 + spirit.position.y * 0.4, mz, 16); L.setRGB(1.0 * calm, 1.1 * calm, 1.6 * calm); }
    else if (gv > 0.01) { const f = (0.8 + rage * 1.2 + (st.fx === 'reveal' ? 1.5 : 0)) * gv * (0.9 + 0.1 * Math.sin(t * 3)); D.set(root.position.x, 2.5, root.position.z + 0.8, 11); L.setRGB(0.6 * f, 0.3 * f, 1.3 * f); }
    else { D.set(mx, 1.8, mz + 0.5, 7); L.setRGB(0.6 * st.aura, 0.5 * st.aura, 1.3 * st.aura); }
  });
  return st;
}
