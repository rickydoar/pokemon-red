import * as THREE from 'three';
import { clock, hit, input } from '../../core.js';
import { DEX, typeColor } from '../../data.js';
import { cry } from '../../audio.js';
import { el, esc, types, fade } from '../../ui.js';
import { shader, POST, QUALITY, ctx } from '../shared.js';
import { createIndoorLight } from '../light.js';
import { stageOf, dropStage } from '../vfx/stage.js';
import { V, TAU, cnt, seg, rdir, anim, wait, ease, clamp, lerp, rand, SH, PAL, CARD, GEO, play, typePal, sigil, helices, sweep, implode } from './fx.js';
import { snd, ring, groundRing, flare, glowAt, sparks, glints, gather, streak, pillar, leaves, drops, embers } from '../vfx/kit.js';
import { GL, glyph, rays, shaft } from './glyphs.js';
import { extents } from './framing.js';
import { CREST } from './ceremony.js';

// The evolution showpiece: a starlit sanctuary where the old form dissolves into light and the new one steps out.

let stage;
function buildStage() {
  const scene = new THREE.Scene();
  const light = createIndoorLight(scene, { background: 0x050818, sunDir: [0.5, 0.7, 0.6], sunColor: 0xfff2e4, sunPower: 2.3, ambSky: [0.55, 0.6, 0.85], ambGround: [0.3, 0.28, 0.45], charFill: [0.12, 0.12, 0.18], bloom: 1.25, vignette: 0.15, ao: 0.5, grade: 0.7, far: 30 });
  const U = { uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uE: { value: new THREE.Vector4() } }; // uE: energy, reveal, time, burst
  const dome = new THREE.Mesh(new THREE.SphereGeometry(120, 48, 24), shader({ side: THREE.BackSide, depthWrite: false, uniforms: U,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform vec3 uA; uniform vec3 uB; uniform vec4 uE; varying vec3 vD;
      float stars(vec2 p, float sc){ vec2 g = p*sc; vec2 i = floor(g); vec2 f = fract(g)-.5; float h = hdHash(i); vec2 o = vec2(hdHash(i+3.1), hdHash(i+7.7))-.5; float d = length(f-o*.6); return step(.82,h)*smoothstep(.12,0.,d)*(.5+.5*sin(uE.z*2.+h*90.)); }
      void main(){
        vec3 d = normalize(vD); float y = abs(d.y); float an = atan(d.z,d.x)/6.28318;
        vec2 uv = vec2(an*2., d.y*.8);
        float n = textureLod(uNoise, uv*vec2(1.,.8)+vec2(uE.z*.004,0.), 1.).r;
        float n2 = textureLod(uNoise, uv*vec2(2.,1.6)+n*.4-vec2(uE.z*.006,0.), 1.).g;
        vec3 c = mix(vec3(.03,.04,.12), vec3(.006,.008,.03), smoothstep(0.,.7,y));
        c = mix(c, mix(uA*.35, uA*.08, smoothstep(0.,.8,y)), uE.y*.8);
        float neb = smoothstep(.35,.85,n*.6+n2*.6)*smoothstep(.02,.3,y);
        c += mix(uA, uB, n2)*neb*(.22+.25*uE.x+.2*uE.y);
        // aurora curtains
        for (int i=0;i<2;i++){ float fi=float(i); float w = .22+fi*.14+.07*sin(an*6.28318*(3.+fi)+uE.z*.2+fi*2.)+.05*(n-.5);
          float band = exp(-max(d.y-w,0.)*7.)*smoothstep(w-.03,w+.01,d.y);
          float stri = textureLod(uNoise, vec2(an*12.+uE.z*.01, fi*.3), 1.).r;
          c += mix(uB,uA,fi)*band*smoothstep(.3,.8,stri)*(.35+.6*uE.x); }
        vec2 sp = d.xz/(d.y+.6);
        c += vec3(.8,.9,1.2)*(stars(sp, 22.)+stars(sp+3., 41.)*.6)*smoothstep(.03,.2,y)*(1.-uE.y*.5);
        float hz = exp(-y*9.);
        c += mix(uA, vec3(.5,.6,1.), .3)*hz*(.25+.4*uE.x+.5*uE.y);
        float ray = textureLod(uNoise, vec2(an*5., uE.z*.02), 1.).r;
        c += mix(uA, vec3(1.,.9,.75), .5)*smoothstep(.45,.8,ray)*exp(-y*3.)*uE.y*.35;
        c += uA*uE.w*.6;
        if (d.y<0.) c *= .6;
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
        c += mix(uA, vec3(.4,.5,1.), .4)*fr*(.12+.3*uE.y)*(.7+.6*n);
        c += uA*exp(-r*.35)*(.12+.5*E+.25*uE.y);
        // mandala
        float a1 = an+T*.15, a2 = an-T*.25;
        float m = ln(r-4.2,.025)+ln(r-4.5,.012)+ln(r-2.6,.02);
        float pet = 2.6+1.3*abs(cos(a1*4.)); m += ln(r-pet,.02)*.8;
        float pet2 = 1.2+1.2*abs(cos(a2*6.)); m += ln(r-pet2,.015)*.6;
        float tk = step(.6, fract(a2/6.28318*48.))*step(4.25,r)*step(r,4.45); m += tk*.5;
        float rip = 0.; for (int i=0;i<3;i++){ float ph = fract(T*(.18+.3*E)+float(i)/3.); rip += ln(r-ph*22., .03+ph*.1)*(1.-ph); }
        c += mix(uA, vec3(1.), .35)*m*(.35+1.4*E+.6*uE.y) + mix(uB,uA,.5)*rip*(.25+.8*E);
        c += uA*uE.w*exp(-r*.1);
        gl_FragColor = vec4(c, 1.-smoothstep(18.,55.,r));
      }` }));
  floor.renderOrder = -5; scene.add(floor);
  // A ring of drifting crystal shards far out in the dark.
  const N = Math.round(46 * Math.max(0.5, QUALITY.k));
  const cm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
  const crystals = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0).scale(0.3, 1, 0.3), cm, N); crystals.frustumCulled = false; scene.add(crystals);
  const seeds = Array.from({ length: N }, (_, i) => ({ a: i * 2.399, r: 16 + ((i * 7.3) % 22), y: 1 + ((i * 3.7) % 14), s: 0.3 + ((i * 0.61) % 1) * 0.9 }));
  const sil = new THREE.MeshBasicMaterial({ color: 0xffffff });
  return { scene, light, U, crystals, seeds, cm, sil };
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
  if (type === 'water') drops(S, p, 70, 10 * K, { up: 5 });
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
  const { scene, light, U, crystals, seeds, cm, sil } = stage, cam = G.camera;
  const type = DEX[to].types[0], pal = typePal(type), colA = new THREE.Color(pal[1]), colB = new THREE.Color(pal[1]).offsetHSL(0.12, 0, 0);
  U.uA.value.copy(colA); U.uB.value.copy(colB); U.uE.value.set(0, 0, 0, 0); cm.color.copy(colA).lerp(new THREE.Color(1, 1, 1), 0.3).multiplyScalar(0.5);
  const E = U.uE.value;
  const host = { scene, camera: cam, arena: {}, sh: 0, shake(v) { this.sh = Math.max(this.sh, v); } };
  POST.reset();
  const S = stageOf(host);
  const ea = extents({ ...A, home: V() }), eb = extents({ ...Bm, home: V() });
  const fitOf = (e) => Math.max(e.body + e.lo * 0.5, e.w * 1.25, e.len * 0.55, 1.3);
  const sa = fitOf(ea), sb = fitOf(eb), big = Math.max(sa, sb), K = clamp(big / 1.8, 0.8, 1.8);
  const oa = A.c.obj, ob = Bm.c.obj;
  oa.scale.setScalar(A.s); ob.scale.setScalar(Bm.s); ob.visible = false;
  oa.position.set(0, 0, -ea.zc * 0.6); ob.position.set(0, 0, -eb.zc * 0.6);
  scene.add(oa, ob); A.c.update(0); Bm.c.update(0);
  const silA = silhouette(A.c, sil), silB = silhouette(Bm.c, sil);
  const ctr = V(0, Math.max(A.cy, Bm.cy) * 0.95, 0);

  // camera rig
  const R = { a: -0.7, d: sa * 3.2 + 1.5, y: A.cy + 0.2, ly: A.cy, fov: 38, roll: 0, ox: 0, lift: 0, spin: 0 };
  const dummy = new THREE.Object3D(), look = V();
  let t = 0, spinAcc = 0;
  const prev = G.view;
  const view = { scene, fx: null, update(dt) {
    t += dt; E.z = t; E.w = Math.max(0, E.w - dt * 1.5);
    A.c.update(dt); Bm.c.update(dt);
    spinAcc += dt * (0.03 + E.x * 0.5);
    seeds.forEach((q, i) => { const a = q.a + spinAcc * (20 / q.r); dummy.position.set(Math.cos(a) * q.r, q.y + Math.sin(t * 0.5 + i) * 0.6, Math.sin(a) * q.r); dummy.rotation.set(0.3 * Math.sin(i), t * 0.4 + i, 0.2); dummy.scale.setScalar(q.s); dummy.updateMatrix(); crystals.setMatrixAt(i, dummy.matrix); });
    crystals.instanceMatrix.needsUpdate = true;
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
    light.env.sunDir.set(Math.sin(R.a + 0.7), 0.8, Math.cos(R.a + 0.7)).normalize();
    S.update(Math.min(dt, 0.1));
  } };
  G.view = view; view.update(0);
  try { ctx.renderer?.compile(scene, cam); } catch (e) { /* optional */ }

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
    move(2.4, { a: -0.35, d: sa * 2.5 + 1.2 }, ease.out);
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
    sil.color.set(pal[2]).lerp(new THREE.Color(1, 1, 1), 0.6).multiplyScalar(2.2);
    A.c.flash(); silA(true); silB(true);
    flare(S, ctr.clone().setY(ctr.y + 0.5), 3 * K, { pal, life: 0.4, sx: 1.6 }); S.post({ flash: 0.25, col: pal[2] });

    // III. The two forms trade places ever faster
    const total = 3.6, c2 = ctr.clone().setY(ctr.y + 0.5 * K);
    helices(S, V(), big * 0.75 + 0.6, big + 3, total + 0.3, pal, 4, 0.16 * K, { spin: 5, turns: 1.4 });
    helices(S, V(), big * 0.9 + 1.2, big + 2, total + 0.3, [pal[0], colB.getHex(), pal[2], pal[3]], 2, 0.1 * K, { spin: -4, turns: 1.2 });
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
        if (gap > 0.12) ring(S, c2, big * 1.6, { pal, face: 'cam', life: 0.4, w: 0.15, op: 0.6 });
      }
      const pop = 1 + 0.12 * Math.max(0, 1 - (tt - since) / 0.15);
      oa.scale.setScalar(A.s * pop * (1 + k * 0.1)); ob.scale.setScalar(Bm.s * pop * (0.85 + k * 0.15));
      oa.rotation.y = ob.rotation.y = ease.in(k) * 2.5;
      E.x = 0.6 + k * 0.4; host.sh = k * 0.35;
      R.a = a0 + ease.io(k) * 2.6; R.d = (big * 2.6 + 1.5) * lerp(1, 0.85, k); R.y = lerp(0.6 + big * 0.2, ctr.y + big * 0.3, ease.io(k)); R.roll = Math.sin(k * Math.PI) * 0.08; R.fov = lerp(40, 46, k);
      sil.color.set(pal[2]).lerp(_w, 0.6 + k * 0.4).multiplyScalar(2.2 + k * 1.5);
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
    E.x = 0.15; E.y = 1; E.w = 1; R.roll = 0; R.lift = 0; ob.rotation.y = 0; ob.scale.setScalar(Bm.s);
    Object.assign(R, { a: 0.75, d: sb * 3.4 + 2, y: 0.5 + sb * 0.25, ly: Bm.cy, fov: 42 });
    view.update(0);
    const cb = V(0, Bm.cy, 0);
    S.post({ ab: 0.6, blur: 0.6, shock: 1, at: cb }); host.sh = 0.8;
    for (let i = 0; i < 3; i++) S.after(i * 0.12, () => { ring(S, cb, (4 + i * 2.5) * K, { pal, face: 'cam', life: 0.7, w: 0.2 }); groundRing(S, V(), (8 + i * 5) * K, { pal, life: 1.1 }); });
    pillar(S, V(), sb * 0.8, 20, { pal, life: 1.4 });
    sparks(S, cb, 90, 22 * K, { pal, g: 1, l: 2.2, s: 0.06 });
    for (let i = 0; i < 12; i++) { const d = rdir(7 * K); d.y = Math.abs(d.y); streak(S, cb, cb.clone().add(d), { c1: cb.clone().addScaledVector(d, 0.5).add(V(-d.z, 1, d.x).multiplyScalar(0.4)), pal, r: 0.2 * K, life: 0.8, len: 0.6 }); }
    motif(S, type, cb, K, pal);
    rays(S, cb, sb * 2.6, pal[1], 5, 0.7);
    anim(0.9, (k) => (white.style.opacity = 0.9 * (1 - k)), ease.out);
    await wait(0.25);
    silB(false);

    // V. Reveal
    cry(DEX[to].no);
    play(Bm, 'intro', { dur: 1.6 });
    glints(S, cb, 50, sb * 1.3, { pal, over: 3, rise: 0.8, s: 0.25 });
    sweep(S, V(), sb * 0.7, 0.1, Bm.h + 0.5, pal, 1.2);
    await move(1.3, { a: 0.4, d: sb * 2.7 + 1.4, y: Bm.cy * 0.9 + 0.2, fov: 38 }, ease.out, (k, r) => {
      Bm.c.flash(pal[2], (1 - ease.out(seg(r, 0, 0.7))) * 3);
      ob.scale.setScalar(Bm.s * (0.9 + 0.1 * ease.back(seg(r, 0, 0.5))));
    });
    Bm.c.flash(); ob.scale.setScalar(Bm.s);
    snd('badge');
    card.innerHTML = `<small>Evolution</small><h1>${esc(DEX[to].name)}</h1>${CREST}<div class="evo-types">${types(DEX[to].types)}</div><p>${esc(DEX[to].dex || '')}</p>`;
    card.classList.add('on');
    say(`Congratulations! ${old} evolved into ${DEX[to].name}!`);
    move(1.4, { ox: -sb * 0.55, a: 0.15 }, ease.io).then(() => { R.spin = -0.05; });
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
