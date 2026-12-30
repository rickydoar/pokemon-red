import * as THREE from 'three';
import { DEX } from '../../data.js';
import { cry } from '../../audio.js';
import { makeCreature, makeHuman } from '../../models.js';
import { shader, toon, POST, QUALITY, ctx } from '../../hd/shared.js';
import { createIndoorLight } from '../../hd/light.js';
import { Parts, lathe, seg, glow } from '../../hd/play/kit.js';
import { stageOf, dropStage } from '../../hd/vfx/stage.js';
import { V, TAU, cnt, seg as span, ease, clamp, lerp, rand, SH, PAL, play, act, typePal, helices, sigil } from '../../hd/battle/fx.js';
import { snd, ring, groundRing, sparks, glints, pillar } from '../../hd/vfx/kit.js';
import { sunburst } from './sprites.js';
import { fitScale, extents, setShapeSource } from '../../hd/battle/framing.js';

// The Hall of Fame: a round colonnade under a starlit sky where each champion steps into the light.

const GOLD = 0xf0c050, MARBLE = 0xe8e0d4, R0 = 20;
let hall;

function build() {
  const scene = new THREE.Scene();
  const light = createIndoorLight(scene, { background: 0x0a0c24, sunDir: [0.5, 0.75, 0.6], sunColor: 0xfff0dc, sunPower: 2.6, ambSky: [0.7, 0.72, 0.95], ambGround: [0.5, 0.42, 0.45], charFill: [0.22, 0.2, 0.24], bloom: 1.15, vignette: 0.15, ao: 0.5, grade: 0.6, far: 40, shadows: !QUALITY.low });
  const U = { uA: { value: new THREE.Color(0xffb52e) }, uE: { value: new THREE.Vector4() } }; // uE: energy, burst, time

  const dome = new THREE.Mesh(new THREE.SphereGeometry(140, 48, 24), shader({ side: THREE.BackSide, depthWrite: false, uniforms: U,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform vec3 uA; uniform vec4 uE; varying vec3 vD;
      float stars(vec2 p, float sc, float th){ vec2 g = p*sc; vec2 i = floor(g); vec2 f = fract(g)-.5; float h = hdHash(i); vec2 o = vec2(hdHash(i+3.1), hdHash(i+7.7))-.5; float d = length(f-o*.6); return step(th,h)*smoothstep(.08+.06*fract(h*37.),0.,d)*(.55+.45*sin(uE.z*2.+h*90.)); }
      void main(){
        vec3 d = normalize(vD); float y = max(d.y, 0.); float an = atan(d.z,d.x)/6.28318;
        float n = textureLod(uNoise, vec2(an*2.+uE.z*.003, d.y*.8), 1.).r;
        float n2 = textureLod(uNoise, vec2(an*5., d.y*2.)+n*.3, 0.).g;
        vec3 c = mix(vec3(.20,.08,.14), vec3(.05,.04,.16), smoothstep(0.,.2,y));
        c = mix(c, vec3(.008,.012,.05), smoothstep(.15,.7,y));
        c += mix(vec3(.9,.45,.15), uA, .4)*exp(-y*14.)*.3;
        float belt = exp(-pow((d.y-.35-.1*sin(an*12.566))*5.,2.));
        c += mix(vec3(.25,.2,.7), uA, .35)*smoothstep(.45,1.,n*.6+n2*.6)*belt*.22;
        // slow curtains of light
        float w = .3+.07*sin(an*18.85+uE.z*.15)+.05*(n-.5);
        float stri = textureLod(uNoise, vec2(an*18.+uE.z*.008, d.y*.05), 0.).r;
        c += mix(uA, vec3(1.,.75,.35), .5)*exp(-max(d.y-w,0.)*10.)*smoothstep(w-.02,w+.01,d.y)*smoothstep(.4,.85,stri)*(.12+.2*uE.x);
        vec2 sp = vec2(an*6.28318, d.y*1.1);
        c += vec3(1.,.95,.9)*(stars(sp, 16., .82)*1.3+stars(sp+3., 34., .78)*.7)*smoothstep(.08,.3,y);
        c += uA*uE.y*.25;
        gl_FragColor = vec4(c,1.);
      }` }));
  dome.renderOrder = -10; dome.frustumCulled = false; scene.add(dome);

  const floor = new THREE.Mesh(new THREE.CircleGeometry(70, 64).rotateX(-Math.PI / 2), shader({ uniforms: U,
    vertexShader: 'varying vec3 vW; void main(){ vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }',
    fragmentShader: `uniform vec3 uA; uniform vec4 uE; varying vec3 vW;
      float ln(float d, float w){ float f = fwidth(d)*1.2+.002; return 1.-smoothstep(w, w+f, abs(d)); }
      void main(){
        vec2 p = vW.xz; float r = length(p); float an = atan(p.y,p.x); float T = uE.z;
        vec3 V = normalize(cameraPosition-vW); float fr = pow(1.-clamp(V.y,0.,1.),4.);
        float n = texture2D(uNoise, p*.05).r;
        // polished tiles
        vec2 tile = vec2(an/6.28318*32., r/2.); vec2 tf = abs(fract(tile)-.5);
        float seam = max(smoothstep(.48,.5,tf.x), smoothstep(.47,.5,tf.y))*step(6.,r);
        float chk = mod(floor(tile.x)+floor(tile.y),2.);
        vec3 c = mix(vec3(.025,.03,.08), vec3(.04,.045,.11), chk*step(6.,r)) + n*.02;
        c *= 1.-seam*.5;
        c += vec3(.5,.3,.3)*fr*.1*(.6+.8*n);
        c += uA*exp(-r*.35)*(.12+.25*uE.x);
        float m = ln(r-3.,.03)+ln(r-3.3,.012)+ln(r-5.6,.03)+ln(r-6.,.015)+ln(r-15.,.05);
        float a1 = an+T*.08;
        m += ln(r-(4.4+.9*abs(cos(a1*6.))),.02)*.8;
        m += step(.55, fract((an-T*.1)/6.28318*64.))*step(5.65,r)*step(r,5.95)*.5;
        float spoke = ln((fract(an/6.28318*16.)-.5)*r*.39,.02)*step(6.2,r)*step(r,15.); m += spoke*.35;
        float rip = 0.; for (int i=0;i<2;i++){ float ph = fract(T*.15+float(i)*.5); rip += ln(r-3.-ph*14., .04)*(1.-ph); }
        vec3 gold = vec3(1.,.68,.25);
        c += mix(gold, uA, .3)*m*(.22+.25*uE.x) + uA*rip*.18;
        c += uA*uE.y*exp(-r*.15)*.6;
        c = mix(c, vec3(.14,.07,.12), smoothstep(22.,65.,r));
        gl_FragColor = vec4(c,1.);
      }` }));
  scene.add(floor);

  // Colonnade, dais and banners in one mesh.
  const B = new Parts(), N = 18, R = R0, H = 1.5;
  const col = lathe([[0, 0], [0.75, 0], [0.75, 0.4], [0.6, 0.5], [0.55, 0.8], [0.45, 0.9], [0.4, 7.6], [0.5, 7.7], [0.7, 8.1], [0.75, 8.4], [0, 8.4]], seg(16, 10));
  const lamps = [];
  for (let i = 0; i < N; i++) {
    const a = ((i + 0.5) / N) * TAU, x = Math.sin(a) * R, z = Math.cos(a) * R;
    B.add(col, MARBLE, { p: [x, 0, z], s: H, grad: [0x8a80a8, 13, 0] });
    for (const y of [0.85, 7.65]) B.add(new THREE.TorusGeometry(0.5, 0.07, 6, 20).rotateX(Math.PI / 2), GOLD, { p: [x, y * H, z], s: H, glow: 0.5 });
    // banner between columns
    const b = (i / N) * TAU, bx = Math.sin(b) * (R - 0.2), bz = Math.cos(b) * (R - 0.2);
    const s = new THREE.Shape(); s.moveTo(-0.8, 0); s.lineTo(0.8, 0); s.lineTo(0.8, -4); s.lineTo(0, -4.8); s.lineTo(-0.8, -4); s.closePath();
    const flag = new THREE.ShapeGeometry(s);
    B.add(flag, i % 2 ? 0xb02a3a : 0x3448a0, { p: [bx, 8.2 * H, bz], r: [0, b + Math.PI, 0], s: H, grad: [0x401838, 5, 12] });
    B.add(new THREE.RingGeometry(0.3, 0.42, 24), GOLD, { p: [bx * 0.996, 6.3 * H, bz * 0.996], r: [0, b + Math.PI, 0], s: H, glow: 0.6 });
    B.add(new THREE.CircleGeometry(0.14, 16), GOLD, { p: [bx * 0.996, 6.3 * H, bz * 0.996], r: [0, b + Math.PI, 0], s: H, glow: 0.6 });
    // brazier
    const lx = Math.sin(b) * 16, lz = Math.cos(b) * 16;
    B.add(lathe([[0, 0], [0.3, 0], [0.12, 0.3], [0.1, 1.1], [0.4, 1.35], [0.42, 1.5], [0, 1.45]], 12), GOLD, { p: [lx, 0, lz] });
    B.add(new THREE.SphereGeometry(0.24, 12, 8), 0xffd080, { p: [lx, 1.62, lz], glow: 1.6 });
    lamps.push([lx, 1.7, lz]);
  }
  B.add(new THREE.CylinderGeometry(R + 0.7, R + 0.7, 0.9, 56, 1, true), MARBLE, { p: [0, 8.85 * H, 0], s: [1, H, 1] });
  B.add(new THREE.TorusGeometry(R - 0.1, 0.12, 6, 72).rotateX(Math.PI / 2), GOLD, { p: [0, 8.5 * H, 0], glow: 0.5 });
  B.add(new THREE.RingGeometry(R - 0.7, R + 0.7, 56).rotateX(Math.PI / 2), MARBLE, { p: [0, 8.4 * H, 0] });
  // low dais, kept shallow so ground effects still sit on it
  B.add(new THREE.TorusGeometry(2.9, 0.06, 8, 72).rotateX(Math.PI / 2), GOLD, { p: [0, 0.03, 0], glow: 0.6 });
  const mat = toon({ vertexColors: true, side: THREE.DoubleSide, key: 'hof-stone', soft: 0.2, rim: 0.3, amb: 0.8,
    vhead: 'attribute float aGlow; varying float vGlow;', vert: 'vGlow = aGlow;', fhead: 'varying float vGlow; uniform vec3 uA;', uniforms: { uA: U.uA },
    outc: 'outgoingLight = outgoingLight*.55 + uA*.03; outgoingLight += diffuseColor.rgb*vGlow*1.3;' });
  const stone = new THREE.Mesh(B.build(), mat); scene.add(stone);
  for (const [x, y, z] of lamps) { const g = glow('halo', 0xffb050, 1.3, { power: 1.1, a: 0.6 }); g.position.set(x, y, z); scene.add(g); }

  // Golden motes drifting upward.
  const M = Math.round(180 * Math.max(0.5, QUALITY.k)), pos = new Float32Array(M * 3), sd = new Float32Array(M);
  for (let i = 0; i < M; i++) { const a = i * 2.399, r = 3.5 + ((i * 7.31) % 16); pos.set([Math.cos(a) * r, (i * 3.77) % 12, Math.sin(a) * r], i * 3); sd[i] = (i * 0.618) % 1; }
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); mg.setAttribute('sd', new THREE.BufferAttribute(sd, 1));
  const motes = new THREE.Points(mg, shader({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: U,
    vertexShader: `attribute float sd; uniform vec4 uE; varying float vS; void main(){ vec3 p = position; p.y = mod(p.y+uE.z*(.2+sd*.4), 12.); p.x += sin(uE.z*.5+sd*40.)*.5; vec4 mv = modelViewMatrix*vec4(p,1.); vS = sd; gl_PointSize = clamp((50.+sd*110.)*(.7+.3*sin(uE.z*2.+sd*50.))/max(-mv.z,.5), 1., 36.); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 uA; varying float vS; void main(){ float r = length(gl_PointCoord-.5)*2.; float g = max(0.,1.-r); gl_FragColor = vec4(mix(vec3(1.,.75,.35), uA, vS*.5)*g*g*1.5, 1.); }` }));
  motes.frustumCulled = false; scene.add(motes);
  return { scene, light, U };
}

const CONF = [0xff5a6a, 0xffc83a, 0x4ac0ff, 0x7ad860, 0xc080ff, 0xffffff];

function fit(m, maxH = 3.2) {
  const c = makeCreature(m.id, m.shiny);
  const s = { c, id: m.id, m, ...fitScale(c, m.id, 1.8, maxH) };
  c.obj.scale.setScalar(s.s); c.obj.position.set(0, 0, 0); c.obj.rotation.set(0, 0, 0); c.update(0);
  s.e = extents({ ...s, home: V() });
  return s;
}

/** Opens the hall for one showing. The caller drives `view` and calls the beats. */
export function openHall(G, team) {
  hall ||= build();
  setShapeSource(makeCreature);
  const { scene, light, U } = hall, cam = G.camera, E = U.uE.value;
  E.set(0, 0, 0, 0);
  const host = { scene, camera: cam, arena: {}, sh: 0, shake(v) { this.sh = Math.max(this.sh, v); } };
  const S = stageOf(host);
  const cast = team.map((m) => { try { const s = fit(m); s.c.obj.visible = false; scene.add(s.c.obj); return s; } catch (e) { console.error('hall of fame', m.id, e); return null; } });
  let trainer = null;
  try { trainer = makeHuman('red'); trainer.obj.visible = false; scene.add(trainer.obj); } catch (e) { console.error('hall of fame trainer', e); }

  const gold = new THREE.Color(0xffb52e), want = gold.clone();
  U.uA.value.copy(gold);
  // Camera: orbit angle, distance, height, aim height, and where on screen the subject sits (-1..1).
  const R = { a: 0.6, d: 16, y: 5, ly: 2, sx: 0, sy: 0, fov: 38 };
  let from = { ...R }, to = { ...R }, mv = 1, mvDur = 1, t = 0, drift = 0.04, cur = null, born = 9, nextCheer = 3, mode = 'intro', live = [];
  const look = V();
  const go = (o, dur = 1.4, cut = false) => { from = { ...R }; to = { ...to, fov: 38, ...o }; mvDur = dur; mv = 0; if (cut) { Object.assign(R, to); from = { ...R }; mv = 1; } };

  const tall = () => (cam.aspect || 1.78) < 1.1;
  // Distance that fits a box of w x h meters into a fraction of the frame.
  const distFor = (w, h, fw, fh, fov = 38) => { const tv = Math.tan((fov * Math.PI) / 360), th = tv * (cam.aspect || 1.78); return Math.max(h / (fh * 2 * tv), w / (fw * 2 * th)); };

  const clearFx = () => { for (const f of live) { if (f.kill) f.kill(); else { f.dead = true; f.fn = null; f.end = null; } } live = []; };
  const keep = (f) => { if (Array.isArray(f)) live.push(...f); else if (f) live.push(f); return f; };
  const confetti = (n, spread = 6) => { for (let i = 0; i < cnt(n); i++) S.P.add(SH.shard, V(rand(-spread, spread), rand(4, 10), rand(-spread, spread * 0.6)), V(rand(-0.5, 0.5), -1, 0), { c: CONF[i % 6], s: 0.08, s1: 0.08, life: 6, g: 0.5, drag: 1, wob: 3, spin: rand(-8, 8), I: 0.3 }); };
  const firework = (p, pal) => { sparks(S, p, 60, 10, { pal, g: 3, l: 2.6, s: 0.1, drag: 2.2 }); for (let i = 0; i < cnt(24); i++) { const a = rand(0, TAU), v = rand(3, 7); S.P.add(SH.glow, p, V(Math.cos(a) * v, Math.sin(a) * v, rand(-2, 2)), { c: pal[2], c2: pal[1], s: 0.25, s1: 0.02, life: 1.3, drag: 2, g: 2, I: 1.6 }); } };

  const hideAll = () => { for (const s of cast) if (s) { s.c.obj.visible = false; s.c.flash(); } if (trainer) trainer.obj.visible = false; cur = null; };

  const api = {
    view: { scene, fx: null, update(dt) {
      t += dt; E.z = t; E.y = Math.max(0, E.y - dt * 1.6);
      U.uA.value.lerp(want, 1 - Math.exp(-4 * dt));
      if (mv < 1) { mv = Math.min(1, mv + dt / mvDur); const k = ease.out(mv); for (const key in to) R[key] = lerp(from[key], to[key], k); }
      else { R.a += drift * dt; to.a = R.a; }
      for (const s of cast) if (s?.c.obj.visible) s.c.update(dt);
      if (trainer?.obj.visible) trainer.update(dt);
      if (cur && born < 1) {
        born = Math.min(1, born + dt / 0.7);
        cur.c.obj.scale.setScalar(cur.s * Math.max(0.01, 0.3 + 0.7 * ease.back(span(born, 0, 0.6))));
        cur.c.flash(0xfff0c0, (1 - ease.out(born)) * 3);
        if (born >= 1) { cur.c.flash(); cur.c.obj.scale.setScalar(cur.s); }
      }
      if (mode === 'team' && (nextCheer -= dt) < 0) {
        nextCheer = rand(0.8, 1.6); const s = cast[Math.floor(rand(0, cast.length))];
        if (s && !play(s, 'happy', { dur: 1.4 })) s.c.wobble = 0.3;
        if (rand() < 0.3) act(trainer, 'cheer', { dur: 1.5 });
      }
      const d = R.d;
      cam.position.set(Math.sin(R.a) * d, Math.max(0.3, R.y), Math.cos(R.a) * d);
      cam.lookAt(look.set(0, R.ly, 0));
      host.sh = Math.max(0, host.sh - dt * 1.5);
      if (host.sh > 0) cam.translateY(Math.sin(t * 50) * host.sh * 0.04);
      cam.fov = R.fov;
      // Shift the projection so the subject lands beside the caption.
      const W = 1000, H = 1000 / (cam.aspect || 1.78);
      cam.setViewOffset(W, H, (-R.sx * W) / 2, (R.sy * H) / 2, W, H);
      cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      light.env.sunDir.set(Math.sin(R.a + 0.6), 0.7, Math.cos(R.a + 0.6)).normalize();
      S.update(Math.min(dt, 0.1));
    } },

    intro() {
      mode = 'intro'; hideAll(); clearFx(); want.copy(gold); E.x = 0.6; drift = 0.05;
      go({ a: 0.5, d: 12, y: 4.5, ly: 2.5, sx: 0, sy: 0 }, 0, true); go({ a: 0.15, d: 10, y: 2.4, ly: 2.2 }, 3.5);
      keep(pillar(S, V(), 1.6, 20, { pal: PAL.gold, life: 2.4, glow: 0.8 }));
      keep(sigil(S, V(), 3, PAL.gold, 5, 0.8, { glow: 0.3, op: 0.35 }));
      for (let i = 0; i < 4; i++) keep(S.after(0.4 + i * 0.5, () => firework(V((i % 2 ? 1 : -1) * rand(3, 8), rand(6, 8.5), -12), i % 2 ? PAL.cute : PAL.gold)));
      confetti(90, 8);
    },

    /** Presents team member `i`. */
    present(i) {
      mode = 'one'; hideAll(); clearFx();
      const s = cast[i]; if (!s) return;
      const e = s.e, pal = typePal(DEX[s.id].types[0]), side = i % 2 ? -1 : 1;
      want.set(pal[1]).lerp(gold, 0.25); E.x = 0.5; E.y = 1;
      cur = s; born = 0;
      const o = s.c.obj; o.visible = true; o.scale.setScalar(s.s * 0.3);
      const long = e.len > e.w * 3;
      o.rotation.y = long ? -0.7 : -0.25;
      o.position.set(0, 0, 0).add(V(0, 0, -e.zc * 0.7).applyAxisAngle(V(0, 1, 0), o.rotation.y));
      const w = Math.max(e.w * 2.2, e.len * (long ? 0.8 : 0.5), 1.2), h = Math.max(e.hi, 1.2), ly = Math.max(e.mid, h * 0.5);
      const port = tall();
      const d = clamp(distFor(w, h, port ? 0.72 : 0.4, port ? 0.36 : 0.58) + Math.min(e.front, 1.5) * 0.4, 4.5, 14);
      const fr = { d, y: ly + 0.35, ly, sx: port ? 0 : 0.36, sy: port ? 0.3 : 0.04 };
      go({ ...fr, a: side * 0.7, d: Math.min(15, d * 1.35), y: ly + 1.2 }, 0, true); go({ ...fr, a: side * 0.2 }, 1.8);
      drift = -side * 0.05;
      const c = V(0, ly, 0), K = clamp(Math.max(w, h) / 2.2, 0.8, 1.8);
      snd('pop'); snd('level');
      keep(S.after(0.25, () => { cry(DEX[s.id].no); if (!play(s, 'intro', { dur: 1.5 })) play(s, 'happy'); }));
      keep(S.after(2.3, () => play(s, 'happy', { dur: 1.5 })));
      keep(pillar(S, V(), Math.min(e.w, 2) + 0.6, 14, { pal: PAL.gold, life: 1.1, glow: 0.8 }));
      keep(helices(S, V(), Math.min(e.w, 2) + 0.5, h + 1.5, 1.3, pal, 3, 0.1, { spin: 5 }));
      keep(groundRing(S, V(), 7, { pal: PAL.gold, life: 0.9 }));
      keep(ring(S, c, 3 * K, { pal, face: 'cam', life: 0.6, w: 0.12, op: 0.6 }));
      keep(sigil(S, V(), 2.8, pal, 8, 0.8, { glow: 0.3, op: 0.3 }));
      keep(sunburst(S, c, Math.max(w, h) * 1.3 + 1.2, pal[1], 30, 0.7, (o) => o.set(-Math.sin(R.a) * 1.5, ly, -Math.cos(R.a) * 1.5)));
      sparks(S, c, 40, 10 * K, { pal: PAL.gold, g: 2, l: 1.6, s: 0.04 });
      keep(S.emit(20, 10, () => glints(S, c, Math.max(w, h) * 0.7, 1.2, { pal: rand() < 0.5 ? PAL.gold : pal, s: 0.16, rise: 0.5 })));
      S.post({ flash: 0.2, col: 0xfff0d0 });
    },

    /** The whole team with their trainer. */
    group(celebrate = true) {
      mode = 'team'; hideAll(); clearFx(); want.copy(gold); E.x = 0.8; E.y = celebrate ? 1 : 0;
      const list = cast.filter(Boolean), port = tall(), k = port ? 0.66 : 0.75, cap = port ? 1.05 : 1.5;
      // Size each member so giants don't swallow the line-up.
      const mem = list.map((s) => {
        const w0 = Math.max(s.e.w, s.e.len * 0.32), q = k * Math.min(1, cap / (w0 * k), (port ? 2.3 : 2.6) / (s.e.hi * k));
        return { s, q, w: clamp(w0 * q, 0.5, cap), h: s.e.hi * q };
      }).sort((a, b) => b.h + b.w - (a.h + a.w));
      // Tall members stand behind and between the short ones; the trainer takes the middle of the front row.
      const nBack = mem.length > 3 ? mem.length - 2 : 0;
      const back = mem.slice(0, nBack), front = mem.slice(nBack);
      const spread = (row) => { const out = []; row.forEach((m, i) => (i % 2 ? out.push(m) : out.unshift(m))); return out; };
      let half = 1.5, top = 2.3;
      const lay = (row, z, mid) => {
        const L = row.slice(0, Math.ceil(row.length / 2)), Rr = row.slice(L.length);
        for (const [side, arr] of [[-1, [...L].reverse()], [1, Rr]]) {
          let x = mid;
          for (const m of arr) {
            const cx = side * (x + m.w), o = m.s.c.obj, zz = z + (x * 0.1);
            o.visible = true; o.scale.setScalar(m.s.s * m.q); o.rotation.y = -side * 0.25;
            o.position.set(cx, 0, zz).sub(V(0, 0, m.s.e.zc * m.q * 0.6));
            x += m.w * 2 + 0.15; half = Math.max(half, x); top = Math.max(top, m.h);
          }
        }
      };
      if (port) {
        // Pairs stepping back on either side of the trainer.
        const pairs = [...mem].reverse();
        for (let i = 0; i < pairs.length; i += 2) lay(pairs.slice(i, i + 2), 1.4 - i * 1.7, [0.6, 0.1, 0.9][i / 2]);
      } else {
        lay(spread(back), -2.2, back.length % 2 ? -back[0].w * 0.6 : 0.3);
        lay(spread(front), 0.9, 0.75);
      }
      if (trainer) { trainer.obj.visible = true; trainer.obj.position.set(0, 0, 1.9); trainer.obj.rotation.y = 0; trainer.obj.scale.setScalar(1.2); trainer.update(0); act(trainer, 'cheer', { dur: 2 }); }
      let fov = 38, d = distFor(half * 2, top + 1, port ? 0.95 : 0.86, port ? 0.4 : 0.56) + (port ? 1.2 : 0);
      // Stay inside the colonnade by widening the lens.
      if (d > 14) { fov = Math.min(70, (Math.atan((Math.tan((19 * Math.PI) / 180) * d) / 14) * 360) / Math.PI); d = 14; }
      d = Math.max(7, d);
      const fr = { d, fov, y: top * 0.75 + (port ? 3.4 : 1.4), ly: top * 0.4, sx: 0, sy: port ? 0.1 : 0.24 };
      go({ ...fr, a: -0.2, d: Math.min(15, d * 1.15) }, 0, !celebrate); go({ ...fr, a: 0.08 }, celebrate ? 2.2 : 0.01, !celebrate);
      drift = 0.02;
      keep(sunburst(S, V(0, top * 0.6, -5), half * 1.4 + 3, PAL.gold[1], 8, 0.6));
      if (celebrate) {
        snd('badge'); S.post({ flash: 0.3, col: 0xfff0c8 });
        confetti(160, half + 3);
        list.forEach((s, i) => keep(S.after(0.3 + i * 0.15, () => play(s, 'happy', { dur: 1.6 }))));
        for (let i = 0; i < 6; i++) keep(S.after(0.3 + i * 0.55, () => { firework(V(rand(-9, 9), rand(6, 9), rand(-14, -10)), [PAL.gold, PAL.cute, PAL.guard, PAL.red][i % 4]); if (i % 2 === 0) snd('pop'); }));
        keep(S.emit(8, 14, () => confetti(1, half + 3)));
      }
    },

    compile() { try { if (G.pipe?.compile) G.pipe.compile(scene, cam); else ctx.renderer?.compile(scene, cam); } catch (e) { /* optional */ } },
    dispose() {
      clearFx(); dropStage(host); POST.reset();
      for (const s of cast) if (s) { s.c.obj.removeFromParent(); s.c.dispose(); }
      trainer?.obj.removeFromParent(); trainer?.dispose?.();
      cam.clearViewOffset();
    },
  };
  return api;
}
