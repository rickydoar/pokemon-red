import * as THREE from 'three';
import { glowTex, rand, clamp } from './core.js';

const VS = `attribute float size; attribute vec4 col; varying vec4 vC; uniform float scale;
void main(){ vC=col; vec4 mv=modelViewMatrix*vec4(position,1.); gl_PointSize=clamp(size*scale/max(-mv.z,.1),0.,600.); gl_Position=projectionMatrix*mv; }`;
const FS = `uniform sampler2D map; varying vec4 vC; void main(){ vec4 t=texture2D(map,gl_PointCoord); gl_FragColor=vec4(vC.rgb*t.rgb, vC.a*t.a); }`;

class Pool {
  constructor(scene, n, tex, add, fogless) {
    this.n = n; this.i = 0; this.items = Array.from({ length: n }, () => ({ life: 0 }));
    this.pos = new Float32Array(n * 3); this.col = new Float32Array(n * 4); this.size = new Float32Array(n);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('col', new THREE.BufferAttribute(this.col, 4)); g.setAttribute('size', new THREE.BufferAttribute(this.size, 1));
    this.mat = new THREE.ShaderMaterial({ uniforms: { map: { value: glowTex(tex) }, scale: { value: 600 } }, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending });
    this.pts = new THREE.Points(g, this.mat); this.pts.frustumCulled = false; this.pts.renderOrder = add ? 5 : 4; scene.add(this.pts); this.fogless = fogless;
    // Idle pools are skipped. The first draw still happens so the program is compiled early.
    this.live = false; this.top = 0; this.warm = false; this.pts.onAfterRender = () => { this.warm = true; };
  }
  spawn(p, v, o) {
    const it = this.items[this.i]; this.live = true; if (this.i >= this.top) this.top = this.i + 1; this.i = (this.i + 1) % this.n;
    it.x = p.x; it.y = p.y; it.z = p.z; it.vx = v.x; it.vy = v.y; it.vz = v.z;
    it.max = it.life = o.life || 0.8; it.s0 = o.size || 0.5; it.s1 = o.size1 ?? 0; it.g = o.g || 0; it.drag = o.drag || 0; it.a = o.a ?? 1;
    const I = (o.I ?? 3) > 1.7 ? Math.min((o.I ?? 3) * 0.45, 2.4) : (o.I ?? 3); _c.set(o.c ?? 0xffffff).multiplyScalar(I); it.r = _c.r; it.gg = _c.g; it.b = _c.b;
    if (o.c2) { _c.set(o.c2).multiplyScalar(I); } it.r2 = _c.r; it.g2 = _c.g; it.b2 = _c.b;
    it.att = o.att || 0.05;
    return it;
  }
  update(dt) {
    if (!this.live) { if (this.warm) this.pts.visible = false; return; }
    this.pts.visible = true; let top = 0;
    for (let i = 0; i < this.top; i++) {
      const it = this.items[i];
      if (it.life <= 0) { this.size[i] = 0; continue; }
      top = i + 1;
      it.life -= dt; const k = clamp(1 - it.life / it.max, 0, 1);
      const d = Math.exp(-it.drag * dt); it.vx *= d; it.vy = it.vy * d - it.g * dt; it.vz *= d;
      it.x += it.vx * dt; it.y += it.vy * dt; it.z += it.vz * dt;
      this.pos[i * 3] = it.x; this.pos[i * 3 + 1] = it.y; this.pos[i * 3 + 2] = it.z;
      this.size[i] = it.s0 + (it.s1 - it.s0) * k;
      const j = i * 4; this.col[j] = it.r + (it.r2 - it.r) * k; this.col[j + 1] = it.gg + (it.g2 - it.gg) * k; this.col[j + 2] = it.b + (it.b2 - it.b) * k;
      this.col[j + 3] = it.a * Math.min(1, k / it.att + 0.2) * (1 - k * k);
    }
    const g = this.pts.geometry, A = g.attributes;
    for (const a of [A.position, A.col, A.size]) { const n = Math.max(this.top * a.itemSize, a.updateRanges[0]?.count || 0); a.clearUpdateRanges(); a.addUpdateRange(0, n); a.needsUpdate = true; }
    g.setDrawRange(0, this.top);
    this.top = top; this.live = top > 0;
  }
  clear() { for (let i = 0; i < this.top; i++) { this.items[i].life = 0; this.size[i] = 0; } this.top = 0; this.live = false; this.pts.geometry.setDrawRange(0, this.warm ? 0 : Infinity); }
}
const _c = new THREE.Color(), _v = new THREE.Vector3(), _p = new THREE.Vector3();
export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const rv = (s) => V3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize().multiplyScalar(s);

export class FX {
  constructor(scene) {
    this.scene = scene;
    this.glow = new Pool(scene, 3000, 'soft', true); this.star = new Pool(scene, 600, 'star', true);
    this.smoke = new Pool(scene, 800, 'smoke', false); this.leaf = new Pool(scene, 600, 'leaf', false); this.fire = new Pool(scene, 1500, 'smoke', false);
    this.pools = [this.glow, this.star, this.smoke, this.leaf, this.fire]; this.objs = [];
  }
  add(mesh, life, fn, dispose = true) { this.scene.add(mesh); mesh.userData.fx = { t: 0, life, fn, dispose }; this.objs.push(mesh); fn?.(mesh, 0, 0); return mesh; }
  update(dt, cam, h) {
    const sc = h / (2 * Math.tan((cam.fov * Math.PI) / 360));
    for (const p of this.pools) { p.mat.uniforms.scale.value = sc; p.update(dt); }
    if (this.objs.length) this.objs = this.objs.filter((m) => { const f = m.userData.fx; f.t += dt; const k = Math.min(1, f.t / f.life); f.fn?.(m, k, dt); if (k >= 1) { this.kill(m); return false; } return true; });
  }
  kill(m) { m.removeFromParent(); if (m.userData.fx.dispose) m.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); }
  clear() { this.pools.forEach((p) => p.clear()); this.objs.forEach((m) => this.kill(m)); this.objs = []; }
  burst(p, c, n = 40, sp = 8, o = {}) { const pool = this[o.pool || 'glow']; for (let i = 0; i < n; i++) pool.spawn(p, rv(sp * rand(0.3, 1)), { c, size: rand(0.2, 0.5) * (o.s || 1), life: rand(0.3, 0.8) * (o.l || 1), drag: 3, I: 4, ...o, c2: o.c2 }); }
  dust(p, n = 12, c = 0x9a8a70, r = 1, s = 1) { for (let i = 0; i < n; i++) { const a = rand(0, 6.28); this.smoke.spawn(_p.set(p.x + Math.cos(a) * r * 0.5, p.y + 0.2, p.z + Math.sin(a) * r * 0.5), _v.set(Math.cos(a) * 3 * s, rand(0.3, 1.2), Math.sin(a) * 3 * s), { c, I: 1, size: 0.8 * s, size1: 2.2 * s, life: rand(0.7, 1.3), drag: 2.5, a: 0.5, att: 0.15 }); } }
  puff(p, c, o = {}) { this.smoke.spawn(p, o.v || V3(0, 1, 0), { c, I: 1, size: 1, size1: 2.5, life: 1, a: 0.5, att: 0.2, drag: 1, ...o }); }
  ring(p, c, r = 4, life = 0.5, face) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: glowTex('ring'), color: new THREE.Color(c).multiplyScalar(1.5), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    m.position.copy(p); if (face) m.lookAt(face); else m.rotation.x = -Math.PI / 2;
    return this.add(m, life, (q, k) => { q.scale.setScalar(0.2 + r * (1 - (1 - k) ** 3)); q.material.opacity = 1 - k; });
  }
  sprite(p, c, s, life, I = 5, tex = 'soft') {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(tex), color: new THREE.Color(c).multiplyScalar(Math.min(I * 0.35, 2)), blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, fog: false })); m.position.copy(p); m.material.rotation = rand(0, 3);
    return this.add(m, life, (q, k) => { q.scale.setScalar(s * (1 - k * 0.6)); q.material.opacity = 1 - k; });
  }
  slash(p, c, cam, ang = rand(-1, 1), s = 1.6) {
    const g = new THREE.RingGeometry(1.2, 1.45, 32, 1, -1, 2); const pa = g.attributes.position;
    for (let i = 0; i < pa.count; i++) { const outer = i > 32, t = ((i % 33) / 32) * 2 - 1, w = Math.sin(((t + 1) / 2) * Math.PI), a = t * 0.75, r = 1.6 + (outer ? 0.09 : -0.09) * w; pa.setXY(i, Math.cos(a) * r - 1.6, Math.sin(a) * r); }
    const m = new THREE.Mesh(g, addMat(c, 3.2)); m.position.copy(p).lerp(cam.position, 0.12); m.lookAt(cam.position); m.rotateZ(ang);
    return this.add(m, 0.35, (q, k) => { q.scale.setScalar(s * (0.7 + k * 0.5)); q.geometry.setDrawRange(0, Math.floor(Math.min(1, k * 3) * 192)); q.material.opacity = 1 - k * k; });
  }
  bolt(a, b, c, life = 0.25, w = 1) {
    const grp = new THREE.Group(); const pts = []; const L = a.distanceTo(b);
    for (let i = 0; i <= 12; i++) { const q = a.clone().lerp(b, i / 12); if (i && i < 12) q.add(rv(L * 0.06 * rand())); pts.push(q); }
    const path = new THREE.CurvePath(); for (let i = 0; i < 12; i++) path.add(new THREE.LineCurve3(pts[i], pts[i + 1]));
    grp.add(new THREE.Mesh(new THREE.TubeGeometry(path, 48, 0.06 * w, 5), addMat(0xffffff, 4)), new THREE.Mesh(new THREE.TubeGeometry(path, 48, 0.18 * w, 6), addMat(c, 3, 0.5)));
    return this.add(grp, life, (q, k) => { q.visible = k < 0.5 || Math.random() > k * 0.6; });
  }
  beam(a, b, c, life = 0.8, w = 0.5) {
    const grp = new THREE.Group(), L = a.distanceTo(b); grp.position.copy(a); grp.lookAt(b);
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.NormalBlending, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, c: { value: new THREE.Color(c) }, o: { value: 1 } },
      vertexShader: 'varying vec2 vU; varying vec3 vN; varying vec3 vV; void main(){vU=uv; vN=normalMatrix*normal; vec4 mv=modelViewMatrix*vec4(position,1.); vV=-mv.xyz; gl_Position=projectionMatrix*mv;}',
      fragmentShader: 'uniform float t; uniform vec3 c; uniform float o; varying vec2 vU; varying vec3 vN; varying vec3 vV; void main(){ float f=pow(abs(dot(normalize(vN),normalize(vV))),1.5); float s=.6+.4*sin(vU.y*40.+t*40.+sin(vU.x*18.85)*2.); float s2=.7+.3*sin(vU.x*12.566+vU.y*20.+t*20.); float n=.65+.35*sin(vU.y*23.-t*-30.+sin(vU.x*31.4+vU.y*9.+t*12.)*2.5); gl_FragColor=vec4(c*1.6*(.7+.7*s*s2*n)+vec3(1.)*pow(f,14.)*(.4+s), clamp(f*f*1.2*o*(.5+.7*s2*n),0.,.85)); }' });
    const geo = new THREE.CylinderGeometry(w, w * 0.6, L, 20, 1, true).rotateX(-Math.PI / 2).translate(0, 0, L / 2);
    grp.add(new THREE.Mesh(geo, mat), new THREE.Mesh(new THREE.CylinderGeometry(w * 1.7, w, L, 20, 1, true).rotateX(-Math.PI / 2).translate(0, 0, L / 2), mat));
    return this.add(grp, life, (q, k) => { mat.uniforms.t.value = k * life; const e = Math.min(1, k * 6) * Math.min(1, (1 - k) * 4); q.scale.set(e * (1 + Math.sin(k * 60) * 0.1), e, Math.min(1, k * 5) + 0.01); mat.uniforms.o.value = e; });
  }
  pillar(p, c, r = 1.5, life = 1, h = 14) {
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, c: { value: new THREE.Color(c) }, o: { value: 1 } },
      vertexShader: 'varying vec2 vU; varying vec3 vN; varying vec3 vV; void main(){vU=uv; vN=normalMatrix*normal; vec4 mv=modelViewMatrix*vec4(position,1.); vV=-mv.xyz; gl_Position=projectionMatrix*mv;}',
      fragmentShader: 'uniform float t; uniform vec3 c; uniform float o; varying vec2 vU; varying vec3 vN; varying vec3 vV; void main(){ float f=abs(dot(normalize(vN),normalize(vV))); float s=.5+.5*sin(vU.x*31.4+sin(vU.y*6.-t*5.)); float y=pow(1.-vU.y,1.6)*smoothstep(0.,.08,vU.y); gl_FragColor=vec4(c*1.1*f*f*y*(.3+.7*s)*(.7+.3*sin(vU.y*25.-t*20.))*o,1.); }' });
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 32, 1, true).translate(0, h / 2, 0), mat); m.position.copy(p);
    return this.add(m, life, (q, k) => { mat.uniforms.t.value = k * life; mat.uniforms.o.value = Math.sin(k * Math.PI); q.scale.set(1 + k * 0.3, 1, 1 + k * 0.3); });
  }
}
export const addMat = (c, I = 3, o = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(Math.min(I * 0.5, 2.2)), transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
