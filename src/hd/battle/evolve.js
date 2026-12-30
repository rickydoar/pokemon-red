import * as THREE from 'three';
import { clock, hit, input } from '../../core.js';
import { DEX, typeColor } from '../../data.js';
import { cry } from '../../audio.js';
import { el, esc, types, fade } from '../../ui.js';
import { shader, POST, QUALITY, ctx } from '../shared.js';
import { createIndoorLight } from '../light.js';
import { stageOf, dropStage } from '../vfx/stage.js';
import { V, TAU, cnt, seg, rdir, anim, wait, ease, clamp, lerp, rand, SH, play, typePal, helices, implode } from './fx.js';
import { snd, ring, groundRing, flare, sparks, glints, gather, streak, pillar, leaves, drops, embers } from '../vfx/kit.js';
import { GL, glyph, rays, shaft } from './glyphs.js';
import { extents, standIn } from './framing.js';
import { posedShape, clipHull } from '../creatures/shape.js';
import { CREST } from './ceremony.js';

// The evolution showpiece: a starlit sanctuary where the old form dissolves into light and the new one steps out.

let stage;
function buildStage() {
  const scene = new THREE.Scene();
  const light = createIndoorLight(scene, { background: 0x050818, sunDir: [0.5, 0.7, 0.6], sunColor: 0xfff2e4, sunPower: 2.8, ambSky: [0.85, 0.88, 1.05], ambGround: [0.5, 0.48, 0.6], charFill: [0.25, 0.25, 0.3], bloom: 1.25, vignette: 0.15, ao: 0.5, grade: 0.7, far: 30 });
  const U = { uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uE: { value: new THREE.Vector4() } }; // uE: energy, reveal, time, burst
  const dome = new THREE.Mesh(new THREE.SphereGeometry(120, 48, 24), shader({ side: THREE.BackSide, depthWrite: false, uniforms: U,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform vec3 uA; uniform vec3 uB; uniform vec4 uE; varying vec3 vD;
      float stars(vec2 p, float sc, float th){ vec2 g = p*sc; vec2 i = floor(g); vec2 f = fract(g)-.5; float h = hdHash(i); vec2 o = vec2(hdHash(i+3.1), hdHash(i+7.7))-.5; float d = length(f-o*.6); return step(th,h)*smoothstep(.07+.06*fract(h*37.),0.,d)*(.55+.45*sin(uE.z*2.+h*90.)); }
      void main(){
        vec3 d = normalize(vD); float y = abs(d.y); float an = atan(d.z,d.x)/6.28318;
        vec2 uv = vec2(an*2., d.y*.9);
        float n = textureLod(uNoise, uv+vec2(uE.z*.004,0.), 1.).r;
        float n2 = textureLod(uNoise, uv*vec2(2.,1.6)+n*.35-vec2(uE.z*.006,0.), 1.).g;
        float n3 = textureLod(uNoise, uv*vec2(5.,4.)+n2*.3, 0.).r;
        vec3 c = mix(vec3(.025,.03,.10), vec3(.004,.005,.022), smoothstep(0.,.55,y));
        c += uA*.10*uE.y*(1.-smoothstep(0.,.6,y));
        // nebula band
        float belt = exp(-pow((d.y-.28-.12*sin(an*6.28318*2.))*4.,2.));
        float neb = smoothstep(.4,.95,n*.55+n2*.55+n3*.25)*(.25+belt);
        c += mix(uA, uB, smoothstep(.3,.7,n2))*neb*(.16+.2*uE.x+.18*uE.y);
        c += mix(uB, vec3(1.), .4)*smoothstep(.75,1.1,n2*.6+n3*.6)*belt*.12;
        // aurora curtains
        for (int i=0;i<2;i++){ float fi=float(i); float w = .16+fi*.12+.06*sin(an*6.28318*(3.+fi)+uE.z*.2+fi*2.)+.06*(n-.5);
          float band = exp(-max(d.y-w,0.)*9.)*smoothstep(w-.02,w+.01,d.y);
          float stri = textureLod(uNoise, vec2(an*16.+uE.z*.01, fi*.3+d.y*.05), 0.).r;
          c += mix(uB,uA,fi)*band*smoothstep(.35,.8,stri)*(.2+.4*uE.x+.12*uE.y); }
        vec2 sp = vec2(an*6.28318, d.y*1.1);
        c += vec3(.85,.92,1.3)*(stars(sp, 16., .8)*1.4+stars(sp+3., 34., .75)*.8)*smoothstep(.03,.15,y);
        float hz = exp(-y*14.);
        c += mix(uA, vec3(.5,.6,1.), .35)*hz*(.22+.35*uE.x+.35*uE.y);
        float ray = textureLod(uNoise, vec2(an*6., uE.z*.02), 1.).r;
        c += mix(uA, vec3(1.,.9,.75), .45)*smoothstep(.5,.85,ray)*exp(-y*4.)*uE.y*.3;
        c += uA*uE.w*.5;
        gl_FragColor = vec4(c,1.);
      }` }));
  dome.renderOrder = -10; dome.frustumCulled = false; scene.add(dome);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(60, 64).rotateX(-Math.PI / 2), shader({ transparent: true, depthWrite: false, uniforms: U,
    vertexShader: 'varying vec3 vW; void main(){ vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }',
    fragmentShader: `uniform vec3 uA; uniform vec3 uB; uniform vec4 uE; varying vec3 vW;
      float ln(float d, float w){ float f = fwidth(d)*1.2+.002; return 1.-smoothstep(w, w+f, abs(d)); }
      void main(){
        vec2 p = vW.xz; float r = length(p); float an = atan(p.y,p.x);
        float T = uE.z; float E = uE.x;
        vec3 V = normalize(cameraPosition-vW); float fr = pow(1.-clamp(V.y,0.,1.),4.);
        float n = texture2D(uNoise, p*.04+T*.01).r;
        vec3 c = vec3(.012,.016,.05) + uA*.05*(1.-smoothstep(0.,14.,r));
        c += mix(uA, vec3(.4,.5,1.), .4)*fr*(.08+.12*uE.y)*(.6+.8*n);
        c += uA*exp(-r*.4)*(.1+.35*E+.2*uE.y);
        // mandala
        float a1 = an+T*.15, a2 = an-T*.25;
        float m = ln(r-4.2,.025)+ln(r-4.5,.012)+ln(r-2.6,.02);
        float pet = 2.6+1.3*abs(cos(a1*4.)); m += ln(r-pet,.02)*.8;
        float pet2 = 1.2+1.2*abs(cos(a2*6.)); m += ln(r-pet2,.015)*.6;
        float tk = step(.6, fract(a2/6.28318*48.))*step(4.25,r)*step(r,4.45); m += tk*.5;
        float rip = 0.; for (int i=0;i<3;i++){ float ph = fract(T*(.18+.3*E)+float(i)/3.); rip += ln(r-ph*22., .03+ph*.1)*(1.-ph); }
        c += mix(uA, vec3(1.), .35)*m*(.3+1.0*E+.35*uE.y) + mix(uB,uA,.5)*rip*(.15+.6*E);
        c += uA*uE.w*exp(-r*.1);
        gl_FragColor = vec4(c, 1.-smoothstep(18.,55.,r));
      }` }));
  floor.renderOrder = -5; scene.add(floor);
  // Motes of light hanging in the distance.
  const N = Math.round(160 * Math.max(0.5, QUALITY.k)), pos = new Float32Array(N * 3), sd = new Float32Array(N);
  for (let i = 0; i < N; i++) { const a = i * 2.399, r = 9 + ((i * 7.31) % 30); pos.set([Math.cos(a) * r, 0.3 + ((i * 3.77) % 13), Math.sin(a) * r], i * 3); sd[i] = (i * 0.618) % 1; }
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); mg.setAttribute('sd', new THREE.BufferAttribute(sd, 1));
  const motes = new THREE.Points(mg, shader({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: U,
    vertexShader: `attribute float sd; uniform vec4 uE; varying float vS; void main(){ vec3 p = position; float a = uE.z*(.02+sd*.03)+uE.x*.4; p.xz = mat2(cos(a),sin(a),-sin(a),cos(a))*p.xz; p.y += sin(uE.z*.6+sd*40.)*.8; vec4 mv = modelViewMatrix*vec4(p,1.); vS = sd; gl_PointSize = clamp((60.+sd*120.)*(.7+.3*sin(uE.z*2.+sd*50.))/max(-mv.z,.5), 1., 40.); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 uA; uniform vec3 uB; varying float vS; void main(){ float r = length(gl_PointCoord-.5)*2.; float g = max(0.,1.-r); gl_FragColor = vec4(mix(mix(uA,uB,vS), vec3(1.), .5)*g*g*1.6, 1.); }` }));
  motes.frustumCulled = false; scene.add(motes);
  // Pure light with a colored rim, so the form still reads.
  const sil = shader({ uniforms: { uCol: { value: new THREE.Color() }, uI: { value: 1 } },
    vertexShader: `#include <common>
      #include <skinning_pars_vertex>
      varying vec3 vN; varying vec3 vV; varying float vY;
      void main(){
        #include <beginnormal_vertex>
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        #include <project_vertex>
        vN = normalize(normalMatrix*objectNormal); vV = -mvPosition.xyz; vY = (modelMatrix*vec4(transformed,1.)).y;
      }`,
    fragmentShader: `uniform vec3 uCol; uniform float uI; varying vec3 vN; varying vec3 vV; varying float vY;
      void main(){ float f = clamp(dot(normalize(vN), normalize(vV)),0.,1.); float w = .5+.5*sin(vY*6.-uTime*8.);
        vec3 c = mix(uCol*1.3, vec3(1.)*1.5, smoothstep(.15,.75,f)); gl_FragColor = vec4(c*uI*(.92+.12*w), 1.); }` });
  return { scene, light, U, sil };
}

// Swap a creature's surfaces for pure light. Returns a function to toggle it.
function silhouette(c, mat) {
  const saved = [];
  c.obj.traverse((m) => { if (m.isMesh || m.isPoints || m.isSprite || m.isLine) saved.push({ m, mat: m.material, vis: m.visible }); });
  const solid = (s) => { const mt = s.mat; return s.m.isMesh && mt && !Array.isArray(mt) && mt.side !== THREE.BackSide && !(mt.transparent && !mt.depthWrite) && mt.blending !== THREE.AdditiveBlending && mt.colorWrite !== false; };
  const any = saved.some(solid);
  let on = false;
  return (v) => {
    if (v === on) return; on = v;
    if (!any) { c.flash(0xd8ecff, v ? 4 : 0); return; }
    for (const s of saved) {
      if (solid(s)) s.m.material = v ? mat : s.mat;
      else s.m.visible = v ? false : s.vis;
    }
  };
}

function motif(S, type, p, K, pal) {
  if (type === 'water') drops(S, p, 50, 9 * K, { up: 5, s: 0.05 });
  else if (type === 'fire') embers(S, p, 90, 10 * K, { s: 1.5, l: 1.5 });
  else if (type === 'grass' || type === 'bug') leaves(S, p, 60, 10 * K, { cols: [pal[1], pal[2], 0xffb0d0], s: 0.18 });
  else if (type === 'flying') leaves(S, p, 40, 9 * K, { sh: SH.feather, cols: [0xffffff, 0xe8dcc8], s: 0.28 });
  else for (let i = 0; i < cnt(60); i++) S.P.add(i % 2 ? SH.shard : SH.glint, p, rdir(rand(5, 13) * K), { c: pal[1 + (i % 2)], s: i % 2 ? 0.12 : 0.35, s1: 0.05, life: rand(1, 2), drag: 2.5, spin: 6, I: 1.5 });
}

/**
 * Plays the sequence. host: { G, A, Bm, from, to, old, commit } where A and Bm are fitted creatures.
 * commit() applies the evolution at the moment of the reveal.
 */
export async function playEvolution({ G, A, Bm, to, old, commit }) {
  stage ||= buildStage();
  const { scene, light, U, sil } = stage, cam = G.camera;
  const type = DEX[to].types[0], pal = typePal(type), colA = new THREE.Color(pal[1]), colB = new THREE.Color(pal[1]).offsetHSL(-0.14, 0, 0.05);
  U.uA.value.copy(colA); U.uB.value.copy(colB); U.uE.value.set(0, 0, 0, 0);
  const E = U.uE.value;
  const host = { scene, camera: cam, arena: {}, sh: 0, shake(v) { this.sh = Math.max(this.sh, v); } };
  POST.reset();
  const S = stageOf(host);
  const ea = extents({ ...A, home: V() }), eb = extents({ ...Bm, home: V() });
  const fitOf = (e) => Math.max(e.body + e.lo * 0.5, e.w * 1.25, e.len * 0.55, 1.3);
  // Camera distance and aim height that seat a body in the band between the letterbox and the caption.
  const seat = (e, fill = 0.56) => {
    const tv = Math.tan((19 * Math.PI) / 180), th = tv * Math.max(1.2, cam.aspect || 1.78);
    const d = Math.max((e.body + e.lo * 0.4) / (fill * 2 * tv), (Math.max(e.w, e.len * 0.4) * 2) / (0.4 * 2 * th), 4.6) + Math.min(e.front, 2) * 0.5;
    return { d, ly: Math.max(e.mid, e.lo + e.body * 0.5) - d * tv * 0.14 };
  };
  const sa = fitOf(ea), sb = fitOf(eb), big = Math.max(sa, sb), K = clamp(big / 1.8, 0.8, 1.8);
  const oa = A.c.obj, ob = Bm.c.obj;
  oa.scale.setScalar(A.s); ob.scale.setScalar(Bm.s); ob.visible = false;
  oa.position.set(0, 0, -ea.zc * 0.6); ob.position.set(0, 0, -eb.zc * 0.6);
  scene.add(oa, ob); A.c.update(0); Bm.c.update(0);
  const silA = silhouette(A.c, sil), silB = silhouette(Bm.c, sil);
  const ctr = V(0, Math.max(A.cy, Bm.cy) * 0.95, 0);

  // camera rig
  const fa = seat(ea), fb = seat(eb, 0.54);
  // Extents come from the battle stance. The reveal shows the resting and cheering poses, so long bodies are
  // judged by those and the camera leaves room for raised arms and hops between the caption and the frame's edge.
  const rest = posedShape(Bm.c, to), rw = rest ? (rest.box.max.x - rest.box.min.x) * Bm.s : eb.w * 2, rl = rest ? (rest.box.max.z - rest.box.min.z) * Bm.s : eb.len;
  const flank = eb.len > eb.w * 3 || rl > rw * 2.4;
  let slide = 0.44;
  if (rest && (cam.aspect || 1.78) > 1.3) {
    const tv = Math.tan((19 * Math.PI) / 180), th = tv * (cam.aspect || 1.78), yaw = (flank ? -0.6 : 0) - 0.1, cs = Math.cos(yaw), sn = Math.sin(yaw);
    const pts = [...rest.hull, ...clipHull(() => standIn(to), to, 'happy', 1.5)].map((p) => V((p.x * cs + p.z * sn) * Bm.s, p.y * Bm.s, (p.z * cs - p.x * sn) * Bm.s + ob.position.z));
    const d0 = fb.d;
    for (let i = 0; i < 4; i++) {
      let l = 9, r = -9, top = -9;
      for (const p of pts) { const far = Math.max(0.5, fb.d - p.z); l = Math.min(l, p.x / far / th); r = Math.max(r, p.x / far / th); top = Math.max(top, (p.y - fb.ly) / far / tv); }
      // In NDC the caption ends near -0.06 and the letterbox starts at 0.9.
      const k = Math.max((r - l) / 1.0, top / 0.9);
      if (k <= 1.01) break;
      const d = Math.min(fb.d * k, d0 * 1.25); fb.ly -= (d - fb.d) * tv * 0.14; fb.d = d;
    }
    let l = 9, r = -9;
    for (const p of pts) { const far = Math.max(0.5, fb.d - p.z); l = Math.min(l, p.x / far / th); r = Math.max(r, p.x / far / th); }
    slide = clamp(0.92 - r, Math.min(0.44, Math.max(0.3, -0.1 - l)), 0.44);
  }
  const R = { a: -0.7, d: fa.d * 1.25, y: A.cy + 0.2, ly: fa.ly, fov: 38, roll: 0, ox: 0, lift: 0, spin: 0 };
  const look = V();
  let t = 0;
  const prev = G.view;
  const view = { scene, fx: null, update(dt) {
    t += dt; E.z = t; E.w = Math.max(0, E.w - dt * 1.5);
    A.c.update(dt); Bm.c.update(dt);
    R.a += R.spin * dt;
    oa.position.y = ob.position.y = R.lift + (R.lift > 0.01 ? Math.sin(t * 2.5) * 0.06 : 0);
    const narrow = cam.aspect < 1.3 ? 1.3 / Math.max(0.5, cam.aspect) : 1, d = R.d * Math.min(1.8, narrow);
    cam.position.set(Math.sin(R.a) * d, Math.max(0.25, R.y + R.lift * 0.6), Math.cos(R.a) * d);
    look.set(0, R.ly + R.lift, 0);
    if (R.ox) look.add(V(Math.cos(R.a), 0, -Math.sin(R.a)).multiplyScalar(R.ox * (cam.aspect > 1.2 ? 1 : 0)));
    cam.lookAt(look);
    host.sh = Math.max(0, host.sh - dt * 1.5);
    if (host.sh > 0) { cam.translateX(Math.sin(t * 61) * host.sh * 0.05); cam.translateY(Math.cos(t * 53) * host.sh * 0.05); }
    cam.rotateZ(R.roll); cam.fov = R.fov; if (cam.view?.enabled) cam.clearViewOffset(); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    // keep the key light on the camera side so the reveal is always well lit
    light.env.sunDir.set(Math.sin(R.a + 0.6), 0.65, Math.cos(R.a + 0.6)).normalize();
    S.update(Math.min(dt, 0.1));
  } };
  G.view = view; view.update(0);
  try { if (G.pipe?.compile) G.pipe.compile(scene, cam); else ctx.renderer?.compile(scene, cam); } catch (e) { /* optional */ }

  const ui = el('<div class="evo-bars"></div><div class="bmsg panel evo-msg"></div><div class="evo-card"></div><div class="evo-white"></div>', 'evo');
  ui.style.setProperty('--c', typeColor(type));
  const [, msg, card, white] = ui.children;
  const say = (s) => { msg.textContent = s; };
  // Skippable holds: a press hurries the sequence along.
  let hurry = false; const click = () => (hurry = true); addEventListener('pointerdown', click); input.pressed.clear();
  const pressed = () => { const p = hurry || hit('Enter', 'Space', 'KeyE', 'Escape'); hurry = false; return p; };
  const hold = (dur) => (clock.skip ? Promise.resolve() : new Promise((res) => { let n = 0; hurry = false; const tk = { t: 0, dur: 1e9, fn: (k, dt) => { n += dt; if (n >= dur || (n > 0.4 && pressed())) { tk.fn = null; res(); } } }; S.tasks.push(tk); }));
  const move = (dur, to2, e = ease.io, fn) => { const f = {}; for (const k in to2) f[k] = R[k]; return anim(dur, (k, r) => { for (const key in to2) R[key] = lerp(f[key], to2[key], k); fn?.(k, r); }, e); };
  let committed = false; const doCommit = () => { if (!committed) { committed = true; commit(); } };

  try {
    S.emit(30, 10, () => S.P.add(SH.glow, V(rand(-9, 9), rand(0, 6), rand(-9, 9)), V(0, rand(0.2, 0.6), 0), { c: rand() < 0.5 ? pal[2] : 0xaabbff, s: rand(0.06, 0.14), s1: 0.02, life: 3, I: 1.5, att: 0.3 }));
    // I. Something is happening
    fade(0, '#000', 600);
    move(2.4, { a: -0.35, d: fa.d }, ease.out);
    await wait(0.5);
    snd('alert'); say(`What? ${old} is evolving!`);
    if (!play(A, 'look', { dur: 1.4 })) A.c.wobble = 0.5;
    glints(S, V(0, A.cy, 0), 14, sa * 0.8, { pal, over: 1.2, rise: 0.8 });
    await hold(1.6); say('');

    // II. Awakening
    snd('surge');
    shaft(S, V(), 8 * K, sa * 0.9, pal[1], 6, 0.35);
    groundRing(S, V(), 8 * K, { pal, life: 1 });
    gather(S, ctr, 80, 6 * K, { pal, over: 1.2, life: 0.5, s: 0.05 });
    play(A, 'charge', { dur: 1.4 });
    await move(1.4, { a: 0.1, d: big * 2.6 + 1.5, y: 0.6 + big * 0.2, ly: ctr.y, lift: 0.5 * K, fov: 40 }, ease.io, (k) => { E.x = k * 0.6; A.c.flash(pal[2], k * k * 3); });
    sil.uniforms.uCol.value.set(pal[1]); sil.uniforms.uI.value = 1;
    A.c.flash(); silA(true); silB(true);
    flare(S, ctr.clone().setY(ctr.y + 0.5), 3 * K, { pal, life: 0.4, sx: 1.6 }); S.post({ flash: 0.25, col: pal[2] });

    // III. The two forms trade places ever faster
    const total = 3.6, c2 = ctr.clone().setY(ctr.y + 0.5 * K);
    helices(S, V(), big * 0.6 + 0.5, big + 2.5, total + 0.3, pal, 3, 0.09 * K, { spin: 5, turns: 1.6, glow: 0.8 });
    const palB = [colB.clone().multiplyScalar(0.5).getHex(), colB.getHex(), colB.clone().lerp(_w, 0.5).getHex(), 0xffffff];
    helices(S, V(), big * 0.8 + 0.9, big + 1.5, total + 0.3, palB, 2, 0.06 * K, { spin: -4, turns: 1.3, glow: 0.8 });
    const halo = glyph(S, GL.rays, c2, { back: true, c: pal[1], life: total + 0.4, I: 0.9, fn: (it, k, dt) => { it.rot += dt * (0.3 + k); it.size = big * (1.6 + k); it.a = Math.min(1, k * 4); } });
    S.emit(total, 70, (k) => S.P.add(SH.spark, V(0, rand(0, big + 1), 0), V(0, rand(0.5, 3), 0), { orb: { x: 0, z: 0, r: big * 2 + 3, r1: 0.3, a: rand(0, TAU), w: 4 + k * 4, ease: true }, c: pal[1], c2: pal[3], s: 0.05, life: 0.8, str: 0.05, I: 2 }));
    let swaps = 0, next = 0, gap = 0.55, showB = false, since = 0;
    const a0 = R.a;
    await anim(total, (k) => {
      const tt = k * total;
      if (tt >= next) {
        showB = !showB; oa.visible = !showB; ob.visible = showB; swaps++; since = tt;
        gap = Math.max(0.07, gap * 0.8); next = tt + gap;
        if (swaps % 2 || gap > 0.15) snd('blip');
        if (swaps === 7) snd('surge');
        if (gap > 0.12) ring(S, c2, big * 1.3, { pal, face: 'cam', life: 0.4, w: 0.12, op: 0.5, glow: 0.6 });
      }
      const pop = 1 + 0.12 * Math.max(0, 1 - (tt - since) / 0.15);
      oa.scale.setScalar(A.s * pop * (1 + k * 0.1)); ob.scale.setScalar(Bm.s * pop * (0.85 + k * 0.15));
      oa.rotation.y = ob.rotation.y = ease.in(k) * 2.5;
      E.x = 0.6 + k * 0.4; host.sh = k * 0.35;
      R.a = a0 + ease.io(k) * 2.6; R.d = (big * 2.6 + 1.5) * lerp(1, 0.92, k); R.y = lerp(0.6 + big * 0.2, ctr.y + big * 0.3, ease.io(k)); R.roll = Math.sin(k * Math.PI) * 0.08; R.fov = lerp(40, 46, k);
      sil.uniforms.uCol.value.set(pal[1]).lerp(_w, k * k * 0.6); sil.uniforms.uI.value = 1 + k * 0.8;
      POST.radialBlur = Math.max(POST.radialBlur, k * 0.25);
    }, ease.lin);

    // IV. Held breath, then release
    implode(S, c2, big * 2.5, pal, 0.35); gather(S, c2, 60, 5 * K, { pal, life: 0.3, s: 0.06 });
    oa.visible = false; ob.visible = true;
    await anim(0.35, (k) => { ob.scale.setScalar(Bm.s * (1 - k * 0.35)); R.fov = lerp(46, 38, k); white.style.opacity = k * k * 0.9; }, ease.in);
    halo.dead = true;
    for (const f of S.list) if (f.life < 1e8) f.kill();
    S.P.clear();
    doCommit();
    snd('bighit');
    E.x = 0.15; E.y = 1; E.w = 1; R.roll = 0; R.lift = 0; ob.rotation.y = flank ? -0.6 : 0; ob.scale.setScalar(Bm.s);
    Object.assign(R, { a: 0.75, d: fb.d * 1.3, y: 0.5 + sb * 0.25, ly: fb.ly, fov: 42 });
    view.update(0);
    const cb = V(0, Bm.cy, 0);
    S.post({ ab: 0.6, blur: 0.6, shock: 1, at: cb }); host.sh = 0.8;
    for (let i = 0; i < 3; i++) S.after(i * 0.12, () => { if (i < 2) ring(S, cb, (3 + i * 1.5) * K, { pal, face: 'cam', life: 0.6, w: 0.15 }); groundRing(S, V(), (8 + i * 5) * K, { pal, life: 1.1 }); });
    pillar(S, V(), sb * 0.8, 20, { pal, life: 1.4 });
    sparks(S, cb, 70, 18 * K, { pal, g: 1, l: 1.8, s: 0.05 });
    for (let i = 0; i < 12; i++) { const d = rdir(7 * K); d.y = Math.abs(d.y); streak(S, cb, cb.clone().add(d), { c1: cb.clone().addScaledVector(d, 0.5).add(V(-d.z, 1, d.x).multiplyScalar(0.4)), pal, r: 0.2 * K, life: 0.8, len: 0.6 }); }
    motif(S, type, cb, K, pal);
    rays(S, cb, sb * 2.6, pal[1], 5, 0.6);
    glyph(S, GL.rays, cb.clone().add(V(-0.5, 0, -1.5)), { back: true, c: pal[1], life: 8, I: 0.35, fn: (it, k, dt) => { it.rot -= dt * 0.12; it.size = sb * 2.2; it.a = Math.min(1, it.t); } });
    anim(0.9, (k) => (white.style.opacity = 0.9 * (1 - k)), ease.out);
    await wait(0.25);
    silB(false);

    // V. Reveal
    cry(DEX[to].no);
    play(Bm, 'intro', { dur: 1.6 });
    glints(S, cb, 50, sb * 1.3, { pal, over: 3, rise: 0.8, s: 0.25 });
    await move(1.3, { a: 0.4, d: fb.d, y: eb.mid + 0.25, ly: fb.ly, fov: 38 }, ease.out, (k, r) => {
      Bm.c.flash(pal[2], (1 - ease.out(seg(r, 0, 0.7))) * 3);
      ob.scale.setScalar(Bm.s * (0.9 + 0.1 * ease.back(seg(r, 0, 0.5))));
    });
    Bm.c.flash(); ob.scale.setScalar(Bm.s);
    snd('badge');
    card.innerHTML = `<small>Evolution</small><h1>${esc(DEX[to].name)}</h1>${CREST}<div class="evo-types">${types(DEX[to].types)}</div><p>${esc(DEX[to].dex || '')}</p>`;
    card.classList.add('on');
    say(`Congratulations! ${old} evolved into ${DEX[to].name}!`);
    card.style.setProperty('--len', Math.max(7, DEX[to].name.length));
    move(1.4, { ox: -fb.d * 0.344 * (cam.aspect || 1.78) * slide, a: 0.15 }, ease.io).then(() => { R.spin = -0.05; });
    S.after(1.2, () => play(Bm, 'happy', { dur: 1.5 }));
    await hold(3.6);
    await fade(1, '#000', 450);
  } finally {
    doCommit();
    removeEventListener('pointerdown', click);
    silA(false); silB(false);
    ui.remove(); dropStage(host); POST.reset();
    oa.removeFromParent(); ob.removeFromParent();
    G.view = prev;
  }
}
const _w = new THREE.Color(1, 1, 1);
