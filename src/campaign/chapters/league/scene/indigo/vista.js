import * as THREE from 'three';
import { rng, fbm, noise, smooth, lerp, clamp } from '../../../../../core.js';
import { shader, QUALITY } from '../../../../../hd/shared.js';
import { atmosFor } from '../../../../../hd/sky.js';
import { ATMOS_GLSL } from '../../../../../hd/sky/atmos.js';
import { cloudAtlas, COLS, ROWS, ASPECT } from '../../../../../hd/sky/clouds.js';
import { massifTexture } from '../../../../../hd/terrain/massif-tex.js';
import { CLOUD_Y } from './plan.js';

// Everything beyond the rim: the great peak behind the League, lesser summits and a sea of clouds.

const TAU = Math.PI * 2;
const glc = (hex, k = 1) => { const c = new THREE.Color(hex); return `vec3(${(c.r * k).toFixed(3)},${(c.g * k).toFixed(3)},${(c.b * k).toFixed(3)})`; };
const OVER = { side: THREE.DoubleSide, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };

const CLOUD_COL = /* glsl */`
vec3 cloudShade(float k){ return mix(vec3(.27,.34,.66), vec3(.52,.62,.92), k)*uSkyShade; }
vec3 cloudSun(float k){ return mix(vec3(1.04,1.02,1.04), vec3(1.32,1.24,1.14), k)*uSkyLit; }
`;

// ---------------------------------------------------------------- mountains
/** Appends a ridged summit to G. */
function summit(G, R, { x, z, y0, h, rx, rz = rx, aretes = 6, pw = 1.25, lean = [0, 0], snow = 0.55, seg = 96, rows = 36, rough = 1 }) {
  const ar = Array.from({ length: aretes }, (_, i) => ({ a: ((i + (R() - 0.5) * 0.6) / aretes) * TAU, k: 0.8 + R() * 0.45, tw: (R() - 0.5) * 0.7 }));
  const seed = R() * 60;
  const shape = (a, t) => {
    let best = 0;
    for (const q of ar) { const d = Math.abs((((a - q.a - q.tw * t) % TAU) + TAU * 1.5) % TAU - Math.PI); best = Math.max(best, q.k * Math.max(0, 1 - d / ((Math.PI / aretes) * 1.4))); }
    const ca = Math.cos(a), sa = Math.sin(a);
    const g1 = 1 - Math.abs(noise(ca * 3 + seed, sa * 3 + t * 1.6) * 2 - 1), g2 = 1 - Math.abs(noise(ca * 9 + seed, sa * 9 + t * 4) * 2 - 1), g3 = noise(ca * 20 + seed, sa * 20 + t * 9);
    return [0.6 + best * 0.48 + ((g1 - 0.5) * 0.3 + (g2 - 0.5) * 0.16 + (g3 - 0.5) * 0.06) * rough, best];
  };
  const base = G.p.length / 3, grid = [];
  for (let j = 0; j <= rows; j++) {
    const t = j / rows, row = [];
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * TAU, [s, k] = shape(a, t);
      const q = t * 6 + s * 1.5, fr = q - Math.floor(q), tt = t + (smooth(0.35, 0.8, fr) - fr) * 0.06 * (1 - t);
      const r = Math.pow(Math.max(0, 1 - tt), pw) * lerp(s, 1, smooth(0.85, 1, t)) * (1 + 0.25 * smooth(0.6, 0.95, t)) + 0.004;
      row.push([x + Math.cos(a) * r * rx + lean[0] * t * t, y0 + h * t + (s - 0.9) * h * 0.1 * Math.sin(t * Math.PI), z + Math.sin(a) * r * rz + lean[1] * t * t, s, t]);
    }
    grid.push(row);
  }
  const at = (i, j) => grid[clamp(j, 0, rows)][(i + seg) % seg];
  for (let j = 0; j <= rows; j++) for (let i = 0; i < seg; i++) {
    const p = at(i, j), a = at(i + 1, j), b = at(i - 1, j), c = at(i, j + 1), d = at(i, j - 1);
    const ux = a[0] - b[0], uy = a[1] - b[1], uz = a[2] - b[2], vx = c[0] - d[0], vy = c[1] - d[1], vz = c[2] - d[2];
    let nx = vy * uz - vz * uy, ny = vz * ux - vx * uz, nz = vx * uy - vy * ux;
    if (nx * (p[0] - x) + nz * (p[2] - z) + ny * 0.1 < 0) { nx = -nx; ny = -ny; nz = -nz; }
    if (j === rows) { nx = 0; ny = 1; nz = 0; }
    const l = Math.hypot(nx, ny, nz) || 1;
    G.p.push(p[0], p[1], p[2]); G.n.push(nx / l, ny / l, nz / l);
    // x: ridge exposure, y: snow, z: green
    G.a.push(smooth(0.65, 1.1, p[3]), (p[4] - snow) * 3, 1 - smooth(0.05, 0.4, p[4]));
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const a = base + j * seg + i, b = base + j * seg + ((i + 1) % seg); G.i.push(a, a + seg, b, b, a + seg, b + seg); }
}

function mountains(atmos) {
  const G = { p: [], n: [], a: [], i: [] }, R = rng(1777), k = clamp(QUALITY.k, 0.5, 1.2);
  const hi = { seg: Math.round(128 * k), rows: Math.round(44 * k) }, lo = { seg: Math.round(64 * k), rows: Math.round(22 * k) };
  /** A main summit with lesser shoulders around it. */
  const massif = (x, z, h, r, o = {}, n = 3, q = lo) => {
    summit(G, R, { x, z, y0: -45, h, rx: r, rz: r * 0.85, aretes: 6, pw: 1.05, snow: 0.58, ...q, ...o });
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + R() * 1.5, d = r * (0.4 + R() * 0.2);
      summit(G, R, { x: x + Math.cos(a) * d, z: z + Math.sin(a) * d * 0.7, y0: -45, h: h * (0.5 + R() * 0.25), rx: r * 0.6, rz: r * 0.5, aretes: 5, pw: 1.1, snow: (o.snow ?? 0.58) + 0.25, ...lo });
    }
  };
  // the crown behind the League
  massif(45, -290, 215, 180, { aretes: 7, lean: [-14, 8], snow: 0.52, pw: 1.08 }, 4, hi);
  massif(-125, -240, 150, 125, { lean: [10, 0], snow: 0.6 }, 3, hi);
  massif(170, -220, 140, 120, { lean: [-10, 4], snow: 0.6 }, 3, hi);
  summit(G, R, { x: -60, z: -165, y0: -40, h: 80, rx: 75, rz: 55, aretes: 6, pw: 1.0, snow: 3, ...lo });
  summit(G, R, { x: 65, z: -160, y0: -40, h: 74, rx: 70, rz: 55, aretes: 6, pw: 1.0, snow: 3, ...lo });
  summit(G, R, { x: 0, z: -150, y0: -40, h: 66, rx: 80, rz: 55, aretes: 7, pw: 0.9, snow: 3, ...lo });
  massif(-300, -330, 120, 130, { snow: 0.65 }, 2);
  massif(320, -320, 125, 130, { snow: 0.65 }, 2);
  // summits rising out of the clouds around the plateau
  for (const [az, d, h, r] of [[68, 480, 120, 140], [112, 560, 100, 140], [150, 430, 85, 110], [185, 620, 140, 170], [222, 450, 105, 130], [262, 560, 145, 170], [296, 430, 105, 120]]) {
    const a = (az * Math.PI) / 180;
    massif(Math.sin(a) * d, -Math.cos(a) * d, h, r, { snow: h > 110 ? 0.62 : 0.8 }, 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(G.p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(G.n, 3));
  g.setAttribute('aM', new THREE.Float32BufferAttribute(G.a, 3));
  g.setIndex(G.i); g.computeBoundingSphere();
  const m = new THREE.Mesh(g, shader({
    side: THREE.DoubleSide,
    uniforms: { ...atmos, uCliff: { value: massifTexture() } },
    vertexShader: 'attribute vec3 aM; varying vec3 vW; varying vec3 vN; varying vec3 vM; void main(){ vW = position; vN = normal; vM = aM; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: ATMOS_GLSL + CLOUD_COL + /* glsl */`
      uniform sampler2D uCliff; varying vec3 vW; varying vec3 vN; varying vec3 vM;
      void main(){
        vec3 V = vW-cameraPosition; float dist = length(V); vec3 d = V/dist;
        vec3 N = normalize(vN);
        vec2 bw = pow(abs(N.xz)+1e-3, vec2(3.)); bw /= bw.x+bw.y;
        vec4 c1 = texture2D(uCliff, vW.zy/vec2(150.,170.))*bw.x + texture2D(uCliff, vW.xy/vec2(150.,170.)+.37)*bw.y;
        vec4 c2 = texture2D(uCliff, vW.zy/vec2(55.,60.)+.2)*bw.x + texture2D(uCliff, vW.xy/vec2(55.,60.)+.71)*bw.y;
        vec2 t = (c1.rg*2.-1.)*.8 + (c2.rg*2.-1.)*.45;
        vec3 tilt = vec3(t.x*bw.y, t.y, t.x*bw.x);
        float relief = c1.b*.65+c2.b*.35;
        vec4 n1 = texture2D(uNoise, (vW.xz+vW.y*.6)/260.), n2 = texture2D(uNoise, vec2(vW.x+vW.z, vW.y*.5)/90.);
        vec3 Nn = normalize(N + tilt*.75);
        float l = dot(Nn, uSunDir) + (vM.x-.5)*.35 + .12;
        float lit = smoothstep(-.08,.22,l);
        lit = mix(lit, clamp(l*.8+.4,0.,1.), .3);
        vec3 rock = mix(${glc(0x46487e)}, ${glc(0xb8a0a0)}, lit);
        rock = mix(rock, mix(${glc(0x56548a)}, ${glc(0xd0b4a0)}, lit), smoothstep(.4,.7,n1.r)*.6);
        rock *= .82 + .3*relief;
        rock *= 1.-.25*max(c1.a,c2.a*.6);
        // wooded skirts
        float green = smoothstep(.35,.5, vM.z + (n1.g-.5)*.8 + (N.y-.6)*.8 - vM.x*.2);
        float crowns = texture2D(uNoise, vW.xz/40.+vW.y/60.).b;
        vec3 wood = mix(${glc(0x2c4c62)}, ${glc(0x6c9a58)}, clamp(lit*.85+(crowns-.5)*.6,0.,1.));
        vec3 c = mix(rock, wood, green);
        // snow lies in the gullies and on gentler faces
        float sn = vM.y + (N.y-.55)*1.6 + (.5-vM.x)*.7 + (n2.r-.5)*.7 + (relief-.5)*.8 + (n1.r-.5)*.5;
        float snow = smoothstep(0.,.08,sn);
        c = mix(c, mix(vec3(.50,.58,.90)*uSkyShade, vec3(1.35,1.28,1.2)*uSkyLit, lit)*(.94+.1*relief), snow);
        // aerial perspective
        vec3 hd = normalize(vec3(d.x, max(d.y,0.)+1e-3, d.z));
        vec3 air = mix(skyHaze(d), skyBase(hd), .5)*vec3(.86,.92,1.08);
        float haze = clamp((1.-exp(-dist*.0012))*.85, 0., .75);
        float mist = 1.-smoothstep(${(CLOUD_Y - 5).toFixed(1)}, ${(CLOUD_Y + 45).toFixed(1)}, vW.y + (n1.g-.5)*30.);
        c = mix(c, air, haze);
        c = mix(c, mix(air, cloudSun(.2), .35), mist*.85);
        gl_FragColor = vec4(hdDim(c),1.);
      }`,
  }));
  m.name = 'indigo-peaks'; m.userData.noReflect = true;
  return m;
}

// ---------------------------------------------------------------- cloud sea
/** Height of the billows above the cloud floor. */
function billow(x, z) {
  const d = Math.hypot(x, z - 10);
  const big = fbm(x * 0.004 + 7, z * 0.004 + 3, 3);
  const mid = 1 - Math.abs(noise(x * 0.016 + 1, z * 0.016) * 2 - 1);
  const sm = noise(x * 0.045, z * 0.045 + 9);
  const swell = smooth(0.38, 0.68, big) * 26 * smooth(90, 400, d);
  return swell + (mid * 7 + sm * 3) * smooth(60, 160, d) * (0.6 + swell / 30) + smooth(400, 2600, d) * 40;
}

function cloudSea(atmos) {
  const k = clamp(QUALITY.k, 0.5, 1.2), S = Math.round(220 * k), NR = Math.round(90 * k), pos = [], idx = [];
  for (let j = 0; j <= NR; j++) {
    const r = j === 0 ? 0 : 30 * Math.pow(3400 / 30, (j - 1) / (NR - 1));
    for (let i = 0; i < S; i++) {
      const a = ((i + (j % 2) * 0.5) / S) * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r + 10;
      pos.push(x, CLOUD_Y - 4 + billow(x, z), z);
    }
  }
  for (let j = 0; j < NR; j++) for (let i = 0; i < S; i++) { const a = j * S + i, b = j * S + ((i + 1) % S); idx.push(a, b, a + S, b, b + S, a + S); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, shader({
    side: THREE.DoubleSide, uniforms: { ...atmos },
    vertexShader: 'varying vec3 vW; varying vec3 vN; void main(){ vW = position; vN = normal; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: ATMOS_GLSL + CLOUD_COL + /* glsl */`
      varying vec3 vW; varying vec3 vN;
      float dome(float v){ return sqrt(max(v,0.)); }
      float puff(vec2 p, vec2 dr, float det){
        vec4 a = texture2D(uNoise, p/700.+dr);
        vec2 w = p + (a.rg-.5)*70.;
        float b = dome(texture2D(uNoise, w/300.+dr*1.6).b);
        float c = dome(texture2D(uNoise, mat2(.8,.6,-.6,.8)*w/120.+dr*2.4+.3).b);
        float e = dome(texture2D(uNoise, mat2(.6,-.8,.8,.6)*w/48.+dr*3.).b);
        return a.g*.3 + b*.4 + mix(.3,c,.4+.6*det)*.2 + mix(.3,e,det)*.1;
      }
      void main(){
        vec3 V = vW-cameraPosition; float dist = length(V); vec3 d = V/dist;
        vec2 dr = uWind.xy*uTime*.002, sd = normalize(uSunDir.xz+1e-4);
        float det = 1.-smoothstep(250.,1100.,dist);
        float h = puff(vW.xz, dr, det), h2 = puff(vW.xz+sd*9., dr, det);
        vec3 N = normalize(vN); if (N.y < 0.) N = -N;
        float macro = dot(N, uSunDir) - uSunDir.y;
        float l = .58 + macro*2.4 + (h-h2)*4.0 + (h-.5)*1.4 + (vW.y-(${CLOUD_Y.toFixed(1)}))*.008;
        float ramp = smoothstep(.3,.85,l);
        vec3 c = mix(cloudShade(smoothstep(.25,.75,h)), cloudSun(smoothstep(.7,1.2,l)), ramp);
        c += vec3(.07,.025,0.)*(1.-abs(ramp*2.-1.));
        float s = pow(max(dot(d,uSunDir),0.),5.);
        c += uSunCol*s*.2;
        vec3 hd = normalize(vec3(d.x, 1e-3, d.z));
        vec3 air = mix(skyHaze(d), skyBase(hd), .4);
        float f = 1.-exp(-dist*.0007);
        c = mix(c, air, clamp(f*.8 + smoothstep(1800.,3300.,length(vW.xz)), 0., 1.));
        gl_FragColor = vec4(hdDim(c),1.);
      }`,
  }));
  m.name = 'indigo-cloudsea'; m.frustumCulled = false; m.userData.noReflect = true;
  return m;
}

/** Billowing cloud banks standing in the world, drawn with the sky's cumulus atlas. */
function cloudBanks(atmos) {
  if (!cloudAtlas) return null;
  const R = rng(404), list = [];
  const add = (x, y, z, h, haze) => list.push({ x, y, z, h, haze, s: [3, 5, 6, 1, 3, 6, 2][Math.floor(R() * 7)], flip: R() < 0.5 ? -1 : 1, seed: R() });
  const ring = (n, d0, d1, h0, h1, y, haze, skipNorth = 0) => {
    n = Math.round(n * clamp(QUALITY.k, 0.6, 1.2));
    for (let i = 0; i < n; i++) {
      const a = ((i + R() * 0.8) / n) * TAU, d = lerp(d0, d1, R()), h = lerp(h0, h1, R());
      const north = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
      if (north < skipNorth) continue;
      const x = Math.sin(a) * d, z = -Math.cos(a) * d + 10; add(x, Math.max(y, CLOUD_Y - 4 + billow(x, z)) - h * 0.25, z, h, haze);
    }
  };
  ring(26, 900, 1300, 160, 300, CLOUD_Y + 5, 0.5);
  ring(24, 480, 700, 70, 140, CLOUD_Y, 0.32, 0.5);
  ring(30, 230, 380, 30, 60, CLOUD_Y - 2, 0.15, 0.6);
  ring(40, 105, 220, 18, 36, CLOUD_Y - 4, 0.06, 0.7);
  // wreaths around the great peak
  for (const [x, y, z, h] of [[-150, 30, -170, 50], [160, 40, -180, 55], [-70, 70, -175, 30], [90, 85, -190, 34], [-230, 10, -200, 70], [240, 15, -210, 70]]) add(x, y, z, h, 0.15);
  list.sort((a, b) => Math.hypot(b.x, b.z) - Math.hypot(a.x, a.z));
  const pos = [], C = [], Sx = [], idx = [];
  for (const q of list) {
    const o = pos.length / 3;
    for (const [u, v] of [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]]) { pos.push(u, v, 0); C.push(q.x, q.y, q.z, q.h); Sx.push(q.s % COLS, Math.floor(q.s / COLS), q.flip, q.haze + q.seed * 0.001); }
    idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 4)); g.setAttribute('aS', new THREE.Float32BufferAttribute(Sx, 4)); g.setIndex(idx);
  const m = new THREE.Mesh(g, shader({
    ...OVER, uniforms: { ...atmos, tA: { value: cloudAtlas.a }, tB: { value: cloudAtlas.b } },
    vertexShader: /* glsl */`
      attribute vec4 aC; attribute vec4 aS; varying vec2 vUv; varying vec3 vW; varying vec3 vL; varying vec2 vK;
      void main(){
        vec3 c = aC.xyz; c.xz += vec2(sin(uTime*.02+aC.x), cos(uTime*.017+aC.z))*aC.w*.12;
        vec3 f = normalize(vec3(c.x-cameraPosition.x, 0., c.z-cameraPosition.z)+1e-4), r = vec3(-f.z, 0., f.x);
        vW = c + r*position.x*aC.w*${ASPECT.toFixed(4)}*1.25 + vec3(0., position.y*aC.w, 0.);
        vL = vec3(dot(uSunDir,r)*aS.z, uSunDir.y, -dot(uSunDir,f));
        vUv = (aS.xy+vec2(position.x*aS.z+.5, position.y))/vec2(${COLS}.,${ROWS}.);
        vK = vec2(aS.w, position.y);
        gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.);
      }`,
    fragmentShader: ATMOS_GLSL + CLOUD_COL + /* glsl */`
      uniform sampler2D tA; uniform sampler2D tB; varying vec2 vUv; varying vec3 vW; varying vec3 vL; varying vec2 vK;
      void main(){
        vec3 B = texture2D(tB,vUv).rgb; B.b = clamp((B.b-.02)/.98,0.,1.);
        if (B.b < .004) discard;
        vec3 A = texture2D(tA,vUv).rgb, L = normalize(vL), d = normalize(vW-cameraPosition);
        float side = L.x < 0. ? A.r : A.g;
        float ws = abs(L.x)*1.2+.6, wt = max(L.y,0.)*.6, wf = max(L.z,0.)*.45, wb = max(-L.z,0.);
        float lit = (side*ws + A.b*wt + B.r*wf + (side*.55+A.b*.2)*wb)/(ws+wt+wf+wb);
        lit *= mix(.75,1.1,smoothstep(.15,.8,vK.y));
        float ramp = mix(smoothstep(.24,.6,lit), clamp(lit*1.25,0.,1.), .35);
        vec3 c = mix(cloudShade(smoothstep(.05,.85,B.g)), cloudSun(smoothstep(.5,.95,lit)), ramp);
        c += vec3(.1,.035,0.)*(1.-abs(ramp*2.-1.));
        float s = max(dot(d,uSunDir),0.);
        c += vec3(1.,.9,.75)*uSkyLit*pow(s,8.)*.3;
        vec3 air = mix(skyHaze(d), skyBase(normalize(vec3(d.x,max(d.y,0.)+1e-3,d.z))), .4);
        c = mix(c, air, vK.x);
        gl_FragColor = vec4(hdDim(c), B.b*smoothstep(.02,.3,vK.y));
      }`,
  }));
  m.name = 'indigo-banks'; m.frustumCulled = false; m.renderOrder = 960; m.userData.noReflect = true;
  return m;
}

/** Soft wisps drifting just below the rim. */
function wisps(atmos, spots) {
  const R = rng(55), pos = [], C = [], idx = [];
  for (const [x, y, z, r] of spots) {
    const o = pos.length / 3, s = R();
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(u, v, s); C.push(x, y, z, r); }
    idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 4)); g.setIndex(idx);
  const m = new THREE.Mesh(g, shader({
    transparent: true, depthWrite: false, uniforms: { ...atmos },
    vertexShader: /* glsl */`attribute vec4 aC; varying vec3 vQ; varying vec3 vW; varying float vF;
      void main(){ vec3 c = aC.xyz; c.x += sin(uTime*.05+position.z*20.)*8.; c.z += cos(uTime*.04+position.z*13.)*6.;
        vec4 mv = viewMatrix*vec4(c,1.); mv.xy += position.xy*vec2(aC.w*1.8, aC.w*.55);
        vQ = position; vW = c; vF = smoothstep(aC.w, aC.w*3., -mv.z); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: ATMOS_GLSL + CLOUD_COL + /* glsl */`varying vec3 vQ; varying vec3 vW; varying float vF;
      void main(){ float r = length(vQ.xy);
        float n = texture2D(uNoise, vQ.xy*vec2(.3,.15)+vQ.z*7.+vec2(uTime*.005,0.)).r;
        float a = smoothstep(1.,.1,r+(n-.5)*.9)*smoothstep(1.,.6,r);
        vec3 c = mix(cloudShade(.8), cloudSun(.3), smoothstep(-.6,.6,vQ.y+(n-.5)));
        gl_FragColor = vec4(hdDim(c), a*.55*vF); }`,
  }));
  m.frustumCulled = false; m.renderOrder = 2; m.name = 'indigo-wisps'; m.userData.noReflect = true;
  return m;
}

export function buildVista(A) {
  const atmos = atmosFor(A.scene), g = new THREE.Group(); g.name = 'indigo-vista';
  g.add(cloudSea(atmos), mountains(atmos));
  const banks = cloudBanks(atmos); if (banks) g.add(banks);
  const R = rng(9), spots = [];
  const n = Math.round(26 * clamp(QUALITY.k, 0.5, 1.2));
  for (let i = 0; i < n; i++) {
    const a = 0.7 + (i / n) * (TAU - 1.4) + R() * 0.1, d = 85 + R() * 70;
    spots.push([Math.sin(a) * d, CLOUD_Y + 6 + R() * 8, -Math.cos(a) * d * 1.1 + 15, 14 + R() * 14]);
  }
  g.add(wisps(atmos, spots));
  A.scene.add(g);
  return g;
}
