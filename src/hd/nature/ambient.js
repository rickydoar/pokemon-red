import * as THREE from 'three';
import { shader, U, QUALITY } from '../shared.js';
import { makeField, FIELD_GLSL } from '../field.js';
import { rng } from '../../core.js';
import { sourcesNear, getSources } from './sources.js';
import { createBiomeAmbient, BIOME_GLSL, MOODS, LEAF_SRC } from './ambient2.js';

const NS = 6;
function quads(n, fill, size = 4) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const a = new Float32Array(n * size); for (let i = 0; i < n; i++) fill(a, i * size, i);
  g.setAttribute('aS', new THREE.InstancedBufferAttribute(a, size));
  g.instanceCount = n; return g;
}
const mesh = (g, m, order = 5) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; return o; };

const WRAP = `vec2 wrapXZ(vec2 p, vec2 c, float S){ return c + mod(p - c + S*.5, S) - S*.5; }`;

export function createAmbient(F, opts = {}) {
  opts = opts || {};
  const mood = typeof opts.mood === 'string' && Object.hasOwn(MOODS, opts.mood.toLowerCase()) ? opts.mood.toLowerCase() : null;
  // moods are meant for arenas, so a small field around the origin counts as one
  const arena = opts.arena ?? !!(mood && (!F || !F.uniforms || (F.w <= 400 && Math.abs(F.x0 + F.w / 2) < 40 && Math.abs(F.z0 + F.d / 2) < 40)));
  const k = QUALITY.k * (Number.isFinite(opts.density) ? Math.max(0, opts.density) : 1);
  const field = F && F.uniforms ? F : makeField({ x0: -50, z0: -50, w: 100, d: 100, step: 10, waterY: -100, sample: () => {} });
  const R = rng(arena ? 77 : 1234);
  const root = new THREE.Group(); root.name = 'ambient';
  const uC = { value: new THREE.Vector3() };
  const uSrc = { value: Array.from({ length: NS }, () => new THREE.Vector4(0, -1000, 0, 0)) };
  const hasC = !!field.C && !!field.uniforms.uFieldC;
  const biome = !!mood || hasC || getSources(F).some((s) => LEAF_SRC[s.kind]?.[0] > 2);
  const base = { ...field.uniforms, uC, uSrc, uMood: { value: new THREE.Vector4(...(MOODS[mood] || [0, 0, 0, 0])) }, uMoodOn: { value: mood ? 1 : 0 } };
  // Injected only when biomes are in play, so plain fields render exactly as before.
  const B = (src) => (biome && mood !== 'meadow' ? src : '');

  // ---- petals and leaves ----
  const nP = Math.round((arena ? 110 : 180) * k);
  const petals = mesh(quads(nP, (a, o, i) => { a[o] = R(); a[o + 1] = R(); a[o + 2] = R(); a[o + 3] = i % (NS + 2); }), shader({
    uniforms: base, side: THREE.DoubleSide, transparent: true, depthWrite: false,
    vertexShader: FIELD_GLSL + WRAP + B(BIOME_GLSL) + `
      attribute vec4 aS; uniform vec3 uC; uniform vec4 uSrc[${NS}];
      varying vec2 vUv; varying vec3 vCol; varying float vA; varying float vKind;
      void main(){
        vUv = position.xy;
        float life = 9. + aS.x*6.;
        float tt = uTime/life + aS.y*10.; float t = fract(tt); float cyc = floor(tt);
        float h1 = hdHash(vec2(cyc, aS.z*91.)), h2 = hdHash(vec2(aS.x*57., cyc));
        int si = int(aS.w+.5);
        vec3 p; float kind; float vis = 1.;
        vec4 s = si < ${NS} ? uSrc[min(si, ${NS - 1})] : vec4(0.);
        if (s.w > .5 && s.w < 2.5) {
          kind = s.w; vis = kind > 1.5 ? step(aS.x, .75) : step(aS.x, .25);
          float ang = h1*6.283, rr = .8+h2*3.;
          p = s.xyz + vec3(cos(ang)*rr, (aS.z-.5)*2., sin(ang)*rr);
          p.xz += uWind.xy*t*(4.+aS.x*7.)*(.6+.6*uWind.z);
          float gy = max(fieldH(p.xz), uWaterY);
          p.y = mix(p.y, gy+.05, t*t*.4+t*.6);
        } else {
          kind = h1 < .55 ? 2. : 1.;
          vec2 w = vec2(h1,h2)*400. + uWind.xy*uTime*1.1;
          p.xz = wrapXZ(w, uC.xz, 30.);
          float gy = max(fieldH(p.xz), uWaterY);
          p.y = gy + mix(3.5+aS.z*2.5, .2, t);
          vis = (1.-smoothstep(10.,15.,length(p.xz-uC.xz)))*step(aS.x, si < ${NS} ? .12 : .6);
          ${B(`vec4 bm = ambBiome(p.xz); if (bm.x > .3) { kind = 1.; vis *= 1.-.4*bm.x; } vis *= 1.-max(max(bm.y, bm.w), bm.z*.7);`)}
        }
        float ph = aS.z*30.;
        p.x += sin(uTime*1.3+ph)*.5; p.z += cos(uTime*1.1+ph*1.3)*.4; p.y += sin(uTime*2.1+ph)*.12;
        // tumble
        float a1 = uTime*(1.5+aS.x*2.)+ph, a2 = uTime*(1.+h2*2.)+ph*2.;
        vec3 ax = normalize(vec3(cos(a1), sin(a2)*.8, sin(a1)));
        vec3 ay = normalize(cross(ax, vec3(sin(a2), cos(a2*.7)+1.2, cos(a1))));
        vec3 n = cross(ax, ay);
        float sz = (kind > 1.5 ? .055 : .07)*(.8+aS.x*.5);
        vec3 w = p + (ax*position.x + ay*position.y*1.3)*sz;
        vec3 V = normalize(cameraPosition-w); float d = length(cameraPosition-w);
        vec3 alb = kind > 1.5 ? mix(vec3(1.,.55,.7), vec3(1.,.8,.86), h2) : mix(vec3(.35,.55,.08), vec3(.75,.62,.12), step(.7,h2)*.8+h1*.2);
        float lit = .55+.45*abs(dot(n,uSunDir));
        float back = pow(max(dot(V,-uSunDir),0.),3.);
        vCol = hdDim(hdFog(alb*(uAmbSky*.9 + uSunCol*(lit*.85+back*.6)*hdCloud(w.xz)), w));
        vA = vis*smoothstep(0.,.12,t)*(1.-smoothstep(.85,1.,t))*smoothstep(1.2,3.,d)*(1.-smoothstep(28.,40.,d));
        vKind = kind;
        gl_Position = projectionMatrix*viewMatrix*vec4(w,1.);
        if (vA < .01) gl_Position = vec4(2.,2.,2.,1.);
      }`,
    fragmentShader: `varying vec2 vUv; varying vec3 vCol; varying float vA; varying float vKind;
      void main(){
        vec2 q = vUv; float wdt = vKind > 1.5 ? .85 : .6;
        float prof = wdt*sqrt(max(1.-q.y*q.y,0.))*(vKind>1.5 ? .75+.35*q.y : 1.-.3*q.y);
        float a = 1.-smoothstep(prof-.15, prof, abs(q.x));
        if (vKind > 1.5) a *= smoothstep(.0,.25, length(q-vec2(0.,1.05)));
        a *= vA; if (a < .02) discard;
        gl_FragColor = vec4(vCol*(.9+.15*q.x), a);
      }`,
  }));

  // ---- pollen motes ----
  const nM = Math.round((arena ? 160 : 220) * k);
  const motes = mesh(quads(nM, (a, o) => { a[o] = R(); a[o + 1] = R(); a[o + 2] = R(); a[o + 3] = R(); }), shader({
    uniforms: base, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: FIELD_GLSL + WRAP + B(BIOME_GLSL) + `
      attribute vec4 aS; uniform vec3 uC; varying vec2 vUv; varying vec3 vCol;
      void main(){
        vUv = position.xy; float ph = aS.w*50.;
        vec2 w = aS.xy*300. + uWind.xy*uTime*(.25+aS.z*.3) + vec2(sin(uTime*.5+ph), cos(uTime*.43+ph*1.7))*.6;
        vec2 xz = wrapXZ(w, uC.xz, 30.);
        float gy = max(fieldH(xz), uWaterY);
        vec3 p = vec3(xz.x, gy + .3 + aS.z*aS.z*4. + sin(uTime*.7+ph)*.3, xz.y);
        vec3 V = cameraPosition-p; float d = length(V); V /= max(d,1e-3);
        float back = pow(max(dot(V,-uSunDir),0.),4.);
        float tw = pow(.5+.5*sin(uTime*(1.2+aS.x*2.)+ph), 3.);
        float g = hdGust(xz);
        float fade = smoothstep(.8,2.5,d)*(1.-smoothstep(10.,15.,length(xz-uC.xz)));
        float I = (.3 + tw*1.1 + back*2. + g*.3)*fade*hdCloud(xz)*(1.-uDim);
        vCol = mix(vec3(1.,.85,.5), vec3(1.,.97,.85), aS.y)*uSunCol*I;
        ${B(`vec4 bm = ambBiome(xz); vCol *= 1.-.8*bm.x; vCol = mix(vCol, vCol*vec3(1.1,.8,.5), bm.y); vCol = mix(vCol, vec3(.75,.95,1.)*uSunCol*I*(.6+tw), bm.w);`)}
        vec4 mv = viewMatrix*vec4(p,1.);
        float sz = max(.035+aS.w*.03, d*.004);
        mv.xy += position.xy*sz;
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: `varying vec2 vUv; varying vec3 vCol; void main(){ float r = max(1.-length(vUv),0.); gl_FragColor = vec4(vCol*(r*r*r + r*r*.15), 1.); }`,
  }), 6);

  // ---- butterflies ----
  const nB = Math.max(4, Math.round((arena ? 8 : 16) * k));
  const bg = new THREE.InstancedBufferGeometry();
  bg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -1, 1, 0, -1, 1, 0, 1, 0, 0, 1, 0, 0, -1, -1, 0, -1, -1, 0, 1, 0, 0, 1], 3));
  bg.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  const bs = new Float32Array(nB * 4); for (let i = 0; i < bs.length; i++) bs[i] = R();
  bg.setAttribute('aS', new THREE.InstancedBufferAttribute(bs, 4)); bg.instanceCount = nB;
  const bfly = mesh(bg, shader({
    uniforms: { ...base, uArena: { value: arena ? 1 : 0 } }, side: THREE.DoubleSide,
    vertexShader: FIELD_GLSL + WRAP + B(BIOME_GLSL) + `
      attribute vec4 aS; uniform vec3 uC; uniform float uArena; varying vec2 vUv; varying vec3 vCol; varying float vL;
      vec2 path(float t, float s){ return vec2(sin(t*.31+s*20.)*3.+sin(t*.83+s*7.)*.8, cos(t*.27+s*13.)*3.+sin(t*.71+s*3.)*.8); }
      void main(){
        float s = aS.z, t = uTime*(.8+aS.w*.5);
        vec2 home = aS.xy*500.;
        vec2 c = wrapXZ(home, uC.xz, 32.);
        if (uArena > .5) { float a = aS.x*6.283; c = vec2(cos(a),sin(a))*(9.+aS.y*8.); }
        vec2 o = path(t,s), o2 = path(t+.15,s);
        vec2 xz = c+o; vec2 f = normalize(o2-o+1e-4);
        float gy = fieldH(xz); float grass = fieldB(c).x;
        float vis = (uArena>.5 ? 1. : 1.-smoothstep(11.,15.5,length(c-uC.xz))) * step(uWaterY+.2, gy) * step(.3, grass);
        ${B(`vec4 bm = ambBiome(c); vis *= step(aS.w, 1.-max(max(bm.x*.75, bm.y*.8), max(bm.z, bm.w)));`)}
        float y = gy + .7 + aS.w*.6 + sin(t*1.7+s*9.)*.25 + sin(t*5.+s)*.04;
        float glide = smoothstep(.6,.9,sin(t*.9+s*30.));
        float flap = mix(sin(uTime*20.+s*40.)*.7+.45, .35+sin(uTime*4.)*.1, glide);
        float side = sign(position.x);
        vec3 c0 = vec3(xz.x,y,xz.y);
        // tilt the body toward the viewer so the wings stay readable
        vec3 toC = normalize(cameraPosition-c0+vec3(0.,1e-3,0.));
        vec3 upv = normalize(mix(vec3(0.,1.,0.), toC, .55));
        vec3 fw = normalize(vec3(f.x,0.,f.y) - upv*dot(vec3(f.x,0.,f.y),upv) + 1e-4), rt = normalize(cross(upv,fw));
        float sz = .17*vis;
        vec3 w = c0 + (rt*side*cos(flap) + upv*sin(flap))*abs(position.x)*sz + fw*position.z*sz;
        vUv = vec2(abs(position.x), position.z);
        float pick = fract(s*7.31);
        vec3 alb = pick<.3 ? vec3(1.,.95,.85) : pick<.55 ? vec3(1.,.75,.15) : pick<.8 ? vec3(.25,.6,1.) : vec3(1.,.45,.12);
        vCol = hdDim(hdFog(alb*(uAmbSky + uSunCol*.8), w));
        vL = .8+.2*cos(flap);
        gl_Position = projectionMatrix*viewMatrix*vec4(w,1.);
      }`,
    fragmentShader: `varying vec2 vUv; varying vec3 vCol; varying float vL;
      void main(){
        vec2 a = (vUv-vec2(.5,.3))/vec2(.52,.5); a.y -= a.x*.35;
        vec2 b = (vUv-vec2(.36,-.42))/vec2(.36,.4);
        float d = min(length(a), length(b));
        if (d > 1. && !(vUv.x<.05 && abs(vUv.y)<.6)) discard;
        vec3 c = vCol*vL*mix(1.1,.75,vUv.x);
        c = mix(c, vCol*.25, smoothstep(.72,.85,d)*.7);
        if (vUv.x<.06) c = vec3(.05,.04,.04);
        gl_FragColor = vec4(c,1.);
      }`,
  }), 0);

  // ---- birds ----
  const flocks = arena ? 2 : 3, per = Math.max(3, Math.round(6 * Math.min(k, 1.2)));
  const nBird = flocks * per;
  // body + two-segment wings. x span -1..1, z forward
  const bp = [], push = (...v) => bp.push(...v);
  for (const s of [-1, 1]) {
    push(0, 0, 0.22, s * 0.45, 0, 0.28, s * 0.45, 0, -0.14, 0, 0, 0.22, s * 0.45, 0, -0.14, 0, 0, -0.2);
    push(s * 0.45, 0, 0.28, s * 1, 0, -0.15, s * 0.45, 0, -0.14);
  }
  push(0, 0.03, 0.4, 0.07, 0, 0, -0.07, 0, 0, 0.07, 0, 0, 0, 0, -0.4, -0.07, 0, 0, 0, 0, -0.25, 0.12, 0, -0.48, -0.12, 0, -0.48);
  const birdG = new THREE.InstancedBufferGeometry(); birdG.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3));
  const bd = new Float32Array(nBird * 4);
  for (let f = 0; f < flocks; f++) for (let i = 0; i < per; i++) {
    const row = Math.ceil(i / 2), sd = i % 2 ? 1 : -1;
    bd.set([f, sd * row * 1.8 + (R() - 0.5) * 0.8, -row * 1.7 + (R() - 0.5), R()], (f * per + i) * 4);
  }
  birdG.setAttribute('aS', new THREE.InstancedBufferAttribute(bd, 4)); birdG.instanceCount = nBird;
  const uFlock = { value: Array.from({ length: 3 }, () => new THREE.Vector4()) }; // center xyz, heading
  const birds = mesh(birdG, shader({
    uniforms: { uFlock, uGull: { value: mood === 'coast' ? 1 : 0 } }, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aS; uniform vec4 uFlock[3]; uniform float uGull; varying vec3 vCol;
      void main(){
        vec4 F = uFlock[int(aS.x+.5)];
        vec3 fw = vec3(cos(F.w),0.,sin(F.w)), rt = vec3(-fw.z,0.,fw.x);
        float s = aS.w*40.;
        vec3 c = F.xyz + rt*(aS.y+sin(uTime*.6+s)*.5) + fw*(aS.z+sin(uTime*.4+s*2.)*.6) + vec3(0.,(aS.w-.5)*1.5+sin(uTime*.8+s)*.4,0.);
        float burst = smoothstep(-.2,.4,sin(uTime*.7+s+aS.x));
        float ph = uTime*11.+s;
        float x = abs(position.x);
        float inner = min(x,.45), outer = max(x-.45,0.);
        float a1 = mix(.18, sin(ph)*.6, burst), a2 = mix(-.1, sin(ph-1.)*.9, burst);
        vec3 l = vec3(sign(position.x)*(inner*cos(a1)+outer*cos(a2)), inner*sin(a1)+outer*sin(a2), position.z)*1.05;
        vec3 w = c + rt*l.x + vec3(0.,l.y,0.) + fw*l.z;
        vec3 alb = aS.x < .5 || uGull > .5 ? vec3(.9,.9,.88) : vec3(.2,.2,.26);
        vCol = hdDim(hdFog(alb*(uAmbSky*1.1+uSunCol*.5), w));
        gl_Position = projectionMatrix*viewMatrix*vec4(w,1.);
      }`,
    fragmentShader: `varying vec3 vCol; void main(){ gl_FragColor = vec4(vCol,1.); }`,
  }), 0);

  root.add(petals, motes, bfly, birds);
  const gain = opts.shafts === undefined ? 1 : Math.max(0, +opts.shafts || 0);
  const extra = biome && k > 0 ? createBiomeAmbient({ base, NS, k, arena, mood, shafts: gain }) : {};
  const amount = (v) => (v === undefined ? 1 : Math.max(0, +v || 0));
  const flies = amount(opts.fireflies), spores = amount(opts.spores);
  if (extra.flies) { extra.flies.geometry.instanceCount = Math.round(extra.flies.geometry.instanceCount * Math.min(1, flies)); extra.spores.geometry.instanceCount = Math.round(extra.spores.geometry.instanceCount * Math.min(1, spores)); extra.flies.visible = flies > 0; extra.spores.visible = spores > 0; }
  for (const m of Object.values(extra)) root.add(m);
  if (mood === 'coast') { petals.visible = false; bfly.visible = false; }
  if (mood === 'forest') birds.visible = false;
  // Strongest biome weight around the camera, used to switch whole layers off.
  const around = (name, c) => {
    let m = 0;
    if (!hasC) return 0;
    for (let i = 0; i < 9; i++) { const a = i * 0.785, r = i ? 30 : 0; m = Math.max(m, field.mask(name, c.x + Math.cos(a) * r, c.z + Math.sin(a) * r)); }
    return m;
  };

  // flock anchors drift lazily after the camera
  const anchor = new THREE.Vector3(); let init = false, srcT = -1;
  const lastSrc = new THREE.Vector3(1e9, 0, 0);
  const tmp = new THREE.Vector3(), fwd = new THREE.Vector3();
  const slots = new Array(NS).fill(null);
  const score = (s, c) => Math.hypot(s.x - c.x, s.z - c.z) * (s.kind === 'blossom' ? 0.6 : LEAF_SRC[s.kind]?.[1] || 1);
  // Other modules may dress the same forest with their own beams and fireflies; step back so they don't pile up.
  let shared = null;
  function share() {
    let s = root; while (s.parent) s = s.parent;
    if (!s.isScene) return;
    shared = { shafts: false, flies: false };
    s.traverse((o) => { if (o.parent === root || !o.name) return; if (/shafts|-rays$/.test(o.name)) shared.shafts = true; else if (/-fireflies$/.test(o.name)) shared.flies = true; });
    if (shared.shafts && opts.shafts === undefined) extra.shafts.material.uniforms.uGain.value = 0.4;
    if (shared.flies && opts.fireflies === undefined && opts.spores === undefined) for (const m of [extra.flies, extra.spores]) m.geometry.instanceCount = Math.round(m.geometry.instanceCount * 0.5);
  }
  function pickSources(c) {
    const near = sourcesNear(F, c.x, c.z, 38).filter((s) => (s.kind === 'tree' || s.kind === 'blossom' || s.kind === 'great' || (LEAF_SRC[s.kind] && (biome || LEAF_SRC[s.kind][0] < 3))) && Math.hypot(s.x - c.x, s.z - c.z) < 38).sort((p, q) => score(p, c) - score(q, c));
    if (!mood && extra.leaves) {
      const fo = around('forest', c) > 0.02, au = around('autumn', c) > 0.02 || near.some((s) => LEAF_SRC[s.kind]?.[0] > 2);
      if (fo && !shared) share();
      extra.leaves.visible = au; extra.flies.visible = fo && flies > 0; extra.spores.visible = fo && spores > 0; extra.shafts.visible = fo && gain > 0;
    }
    // blossom trees may take several slots
    const want = [];
    for (const s of near) { for (let i = 0; i < (s.kind === 'blossom' ? 3 : LEAF_SRC[s.kind]?.[2] || 1) && want.length < NS; i++) want.push(s); if (want.length >= NS) break; }
    // keep slots whose tree is still wanted so petals don't jump
    const rest = want.slice();
    for (let i = 0; i < NS; i++) { const j = rest.indexOf(slots[i]); if (slots[i] && j >= 0) rest.splice(j, 1); else slots[i] = null; }
    for (let i = 0; i < NS; i++) {
      if (!slots[i]) slots[i] = rest.shift() || null;
      const s = slots[i];
      if (s) uSrc.value[i].set(s.x, s.y + (s.kind === 'great' ? 0 : s.kind === 'canopy' || s.kind === 'ancient' ? 2.5 * s.s : 0.5), s.z, s.kind === 'blossom' ? 2 : LEAF_SRC[s.kind]?.[0] || 1); else uSrc.value[i].set(0, -1000, 0, 0);
    }
  }
  function place(dt, t, camera) {
    if (!camera) return;
    camera.getWorldDirection(fwd);
    const cp = camera.position;
    uC.value.set(cp.x + fwd.x * 8, cp.y, cp.z + fwd.z * 8);
    if (arena) uC.value.lerp(tmp.set(0, 0, 0), 0.5);
    if (lastSrc.distanceToSquared(uC.value) > 100 || srcT < 0) { pickSources(uC.value); lastSrc.copy(uC.value); srcT = 1; }
    const target = arena ? tmp.set(0, 0, -20) : tmp.set(cp.x, 0, cp.z);
    if (!init || anchor.distanceTo(target) > 150) { anchor.copy(target); init = true; } else anchor.lerp(target, 1 - Math.exp(-0.15 * Math.max(dt, 0)));
    for (let f = 0; f < flocks; f++) {
      const rad = (arena ? 40 : 45) + f * 16, sp = (7 / rad) * (f % 2 ? -1 : 1), a = t * sp + f * 2.3;
      const cx = anchor.x + Math.cos(f * 2) * 15, cz = anchor.z + Math.sin(f * 2) * 15;
      const x = cx + Math.cos(a) * rad, z = cz + Math.sin(a) * rad;
      const gy = Math.max(field.height(x, z), field.waterY, 0);
      uFlock.value[f].set(x, gy * (hasC && !arena ? 1 : 0.5) + (mood === 'coast' ? 12 : 22) + f * 7 + Math.sin(t * 0.2 + f) * 3, z, a + (sp > 0 ? Math.PI / 2 : -Math.PI / 2));
    }
  }
  return { object: root, update(dt, t, camera) { place(dt || 0, Number.isFinite(t) ? t : U.uTime.value, camera); } };
}
