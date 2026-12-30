import * as THREE from 'three';
import { POST, QUALITY, U } from './shared.js';
import * as S from './post/shaders.js';
import { outdoorScenes } from './post/registry.js';
import { applyEnv } from './light.js';

const TIERS = {
  low: { msaa: 0, fxaa: true, ao: 0, dof: 16, mips: 4, shafts: 0, cheap: true },
  medium: { msaa: 2, fxaa: true, ao: 8, dof: 24, mips: 5, shafts: 12, cheap: true },
  balanced: { msaa: 2, fxaa: true, ao: 8, dof: 28, mips: 5, shafts: 16, cheap: false },
  high: { msaa: 4, fxaa: true, ao: 12, dof: 36, mips: 6, shafts: 20, cheap: false },
  ultra: { msaa: 4, fxaa: true, ao: 16, dof: 48, mips: 6, shafts: 28, cheap: false },
  off: { msaa: 0, fxaa: true, ao: 0, dof: 0, mips: 0, shafts: 0, cheap: true },
};
const AA = { off: [0, false], fxaa: [0, true], '2x': [2, true], '4x': [4, true] };

const num = (v, d = 0) => (Number.isFinite(v) ? v : d);
const sat = (v) => Math.min(1, Math.max(0, num(v)));

function decay(dt) {
  if (!(dt > 0)) return;
  const fall = (k, rate, lin) => { const v = num(POST[k]); POST[k] = v > 0 ? Math.max(0, v * Math.exp(-rate * dt) - lin * dt) : 0; if (POST[k] < 0.002) POST[k] = 0; };
  fall('aberration', 5, 0.3); fall('radialBlur', 5, 0.3); fall('flash', 7, 0.4); fall('impact', 12, 2.0);
  POST.wet = Math.max(0, num(POST.wet) - dt / 3.5);
  const s = POST.shock;
  if (s) { if (s.t < 1 && s.strength > 0) { s.t = Math.min(1, num(s.t, 1) + dt / 0.6); if (s.t >= 1) s.strength = 0; } else { s.t = 1; s.strength = 0; } }
}

// Owns the frame. setSize takes CSS pixels and a pixel ratio.
export function createPipeline(renderer) {
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  let T = { ...(TIERS[QUALITY.level] || TIERS.high) };
  const hdr = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
  const type = hdr ? THREE.HalfFloatType : THREE.UnsignedByteType;

  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const quad = new THREE.Mesh(geo); quad.frustumCulled = false;
  const qcam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const mats = [];
  const pass = (fs, u, defines = {}) => {
    const uniforms = {}; for (const k in u) uniforms[k] = u[k] && u[k].shared ? u[k] : { value: u[k] };
    const m = new THREE.ShaderMaterial({ vertexShader: S.VERT, fragmentShader: fs, uniforms, defines, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
    mats.push(m); return m;
  };
  const draw = (m, target) => { quad.material = m; renderer.setRenderTarget(target); renderer.render(quad, qcam); };
  const shared = (value) => ({ value, shared: true });
  const V2 = () => new THREE.Vector2();

  const depth = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
  const sceneRT = new THREE.WebGLRenderTarget(4, 4, { type, samples: Math.min(T.msaa, renderer.capabilities.maxSamples), depthTexture: depth });
  const targets = [sceneRT];
  const rt = (div, o = {}) => { const t = new THREE.WebGLRenderTarget(4, 4, { type, depthBuffer: false, ...o }); t.div = div; targets.push(t); if (W) fit(t); return t; };
  const fit = (t) => { const d = t.div || 1; t.setSize(Math.max(1, Math.round(W / d)), Math.max(1, Math.round(H / d))); };
  let W = 0, H = 0, time = 0;
  // One material per sample count, so switching quality back and forth reuses programs.
  const cache = new Map();
  const cached = (key, make) => { let m = cache.get(key); if (!m) cache.set(key, (m = make())); return m; };

  const uDepth = shared(depth), uProj = shared(new THREE.Vector4()), uSrc = shared(sceneRT.texture), uFull = shared(V2()), uHalf = shared(V2());

  // AO
  let aoA, aoB, pAO, pAOB;
  // DOF
  const dofA = rt(2), dofB = rt(2), dofT = rt(12), uDof = shared(new THREE.Vector3()), uDofTx = shared(V2());
  const pPre = pass(S.DOF_PRE, { tSrc: uSrc, tDepth: uDepth, uProj, uDof, uTexel: uFull });
  const pTile = pass(S.DOF_TILE, { tSrc: dofA.texture, uStep: V2() });
  let pGather;
  const pFill = pass(S.DOF_FILL, { tSrc: dofB.texture, uTexel: uDofTx });
  // Bloom
  const down = [], up = [];
  const pBP = pass(S.BLOOM_PRE, { tSrc: null, uTexel: uFull, uThr: new THREE.Vector3(1.4, 0.5, 1) });
  let pBD;
  const pBU = pass(S.BLOOM_UP, { tSrc: null, tBase: null, uTexel: V2(), uMix: 0.62 });
  // Shafts
  let shA, shB, pSM, pSB; const uSun = shared(new THREE.Vector3());
  // FXAA
  let ldr, pFX;

  function build() {
    if (T.ao && hdr) {
      if (!aoA) {
        const o = { format: THREE.RGFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter };
        aoA = rt(2, o); aoB = rt(2, o);
        pAOB = pass(S.AO_BLUR, { tSrc: null, uDir: V2() });
      }
      pAO = cached('ao' + T.ao, () => pass(S.AO, { tDepth: uDepth, uProj, uTexel: uHalf, uAO: new THREE.Vector2(0.9, 70) }, { SAMPLES: T.ao }));
    } else pAO = null;
    const dofDiv = T.dof && T.dof <= 16 ? 3 : 2;
    dofA.div = dofB.div = dofDiv; dofT.div = dofDiv * 6;
    if (W) { fit(dofA); fit(dofB); fit(dofT); }
    pGather = T.dof ? cached('dof' + T.dof, () => pass(S.DOF_GATHER, { tSrc: dofA.texture, tTile: dofT.texture, uDof, uTexel: uDofTx }, { SAMPLES: T.dof })) : null;
    for (let i = 0; i < T.mips; i++) { down[i] ||= rt(2 << i); if (i < T.mips - 1) up[i] ||= rt(2 << i); }
    pBD = cached('bd' + T.cheap, () => pass(S.BLOOM_DOWN, { tSrc: null, uTexel: V2() }, T.cheap ? { CHEAP: 1 } : {}));
    if (T.shafts) {
      if (!shA) { shA = rt(4); shB = rt(4); pSM = pass(S.SHAFT_MASK, { tSrc: uSrc, tDepth: uDepth, uProj, uSun }); }
      pSB = cached('sh' + T.shafts, () => pass(S.SHAFT_BLUR, { tSrc: null, uSun, uLen: 0.5 }, { SAMPLES: T.shafts }));
    } else pSB = null;
    if (T.fxaa && !ldr) { ldr = rt(1, { type: THREE.UnsignedByteType }); pFX = pass(S.FXAA, { tSrc: ldr.texture, uTexel: uFull }); }
    if (W) texels();
  }
  function texels() {
    if (aoA) uHalf.value.set(1 / aoA.width, 1 / aoA.height);
    uDofTx.value.set(1 / dofA.width, 1 / dofA.height);
  }
  build();
  // Composite, one variant per feature set sharing uniforms
  const cu = {
    tSrc: uSrc, tDepth: uDepth, uProj, tAO: shared(aoA ? aoA.texture : null), tDof: shared(dofA.texture), tBloom: shared(up[0] ? up[0].texture : null), tShaft: shared(shA ? shA.texture : null),
    uRes: shared(V2()), uAmt: shared(new THREE.Vector4()), uFx: shared(new THREE.Vector4()), uFx2: shared(new THREE.Vector4()), uMisc: shared(new THREE.Vector4()),
    uCenter: shared(V2()), uTint: shared(new THREE.Color()), uFlash: shared(new THREE.Color()), uSunCol: shared(new THREE.Color(1, 0.9, 0.75)),
  };
  const variants = new Map();
  const variant = (bits) => {
    let m = variants.get(bits);
    if (!m) { const d = {}; ['USE_AO', 'USE_DOF', 'USE_SHAFTS', 'USE_FX'].forEach((k, i) => { if (bits & (1 << i)) d[k] = 1; }); variants.set(bits, (m = pass(S.COMPOSITE, cu, d))); }
    return m;
  };

  const tmp = new THREE.Vector3(), fwd = new THREE.Vector3(), size = V2();

  function alloc() {
    renderer.getDrawingBufferSize(size);
    const w = Math.max(1, Math.floor(size.x)), h = Math.max(1, Math.floor(size.y));
    if (w === W && h === H) return;
    W = w; H = h;
    for (const t of targets) fit(t);
    uFull.value.set(1 / w, 1 / h); cu.uRes.value.set(w, h);
    texels();
  }

  // Programs depend on whether they draw offscreen, so compile against the target they will use.
  function compileFor(target, obj, cam, scene) {
    const prev = renderer.getRenderTarget(); renderer.setRenderTarget(target);
    try { return renderer.compile(obj, cam, scene); } finally { renderer.setRenderTarget(prev); }
  }
  // Compile the effect variants up front so the first hit does not hitch.
  let warmed = false;
  function warm() {
    warmed = true;
    const base = pAO ? 1 : 0, dof = pGather ? 2 : 0;
    for (const b of new Set([base, base | 8, base | dof, base | dof | 8])) compileFor(T.fxaa ? ldr : null, new THREE.Mesh(geo, variant(b)), qcam);
    if (pGather) for (const m of [pPre, pTile, pGather, pFill]) compileFor(dofA, new THREE.Mesh(geo, m), qcam);
  }

  const api = {
    // Optional tuning knobs.
    settings: { ao: 0.75, bloom: 0.5, shafts: 0.3, threshold: 1.4, dofScale: 0.016 },
    setSize(w, h, pr = renderer.getPixelRatio()) {
      renderer.setPixelRatio(pr); renderer.setSize(w, h); alloc();
    },
    // Live quality. tier: off|low|medium|balanced|high|ultra. aa: off|fxaa|2x|4x.
    configure(tier, aa) {
      const next = { ...(TIERS[tier] || TIERS.high) };
      if (AA[aa]) [next.msaa, next.fxaa] = AA[aa];
      if (Object.keys(next).every((k) => next[k] === T[k])) return;
      T = next; build(); warmed = false;
      cu.tAO.value = aoA ? aoA.texture : null; cu.tShaft.value = shA ? shA.texture : null; cu.tBloom.value = up[0] ? up[0].texture : null;
      const n = Math.min(T.msaa, renderer.capabilities.maxSamples);
      if (n !== sceneRT.samples) { sceneRT.dispose(); sceneRT.samples = n; }
    },
    // Compile materials of `obj` as they will be drawn inside `scene`.
    compile(obj, camera, scene = obj) { return compileFor(sceneRT, obj, camera, scene); },
    render(scene, camera, dt = 0) {
      dt = Math.max(0, num(dt)); time += dt;
      alloc();
      if (!warmed) warm();
      applyEnv(scene);
      const env = outdoorScenes.get(scene)?.env;
      const cfg = api.settings;
      const prevAuto = renderer.autoClear; renderer.autoClear = true;
      renderer.setRenderTarget(sceneRT); renderer.render(scene, camera);
      renderer.autoClear = false;

      const out = outdoorScenes.get(scene), outdoor = out ? (env ? env.grade : 1) : 0;
      const persp = !!camera.isPerspectiveCamera;
      const e = camera.projectionMatrix.elements;
      uProj.value.set(camera.near || 0.1, camera.far || 1000, 1 / e[0], 1 / e[5]);
      const exposure = Math.max(0, num(POST.exposure, 1)) * (env ? env.exposure : 1);
      let bits = 0;

      if (pAO && persp && cfg.ao > 0) {
        pAO.uniforms.uAO.value.set(out ? 1.0 : 0.7, out ? 60 : 50);
        draw(pAO, aoA);
        pAOB.uniforms.tSrc.value = aoA.texture; pAOB.uniforms.uDir.value.set(uHalf.value.x * 1.5, 0); draw(pAOB, aoB);
        pAOB.uniforms.tSrc.value = aoB.texture; pAOB.uniforms.uDir.value.set(0, uHalf.value.y * 1.5); draw(pAOB, aoA);
        bits |= 1;
      }

      const focus = num(POST.focus), ap = sat(POST.aperture);
      if (pGather && persp && focus > 0 && ap > 0.001) {
        // part of the strength widens the in-focus falloff, part grows the disc
        const R = Math.max(1, dofA.height * cfg.dofScale * (0.45 + 0.55 * ap));
        uDof.value.set(focus, Math.min(1.6, ap * 1.8), R);
        pTile.uniforms.uStep.value.set((R * 0.5) / dofA.width, (R * 0.5) / dofA.height);
        draw(pPre, dofA); draw(pTile, dofT); draw(pGather, dofB); draw(pFill, dofA);
        bits |= 2;
      }

      if (T.mips) {
        pBP.uniforms.tSrc.value = sceneRT.texture; pBP.uniforms.uThr.value.set(out ? cfg.threshold : Math.max(cfg.threshold, 1.6), 0.5, exposure);
        draw(pBP, down[0]);
        for (let i = 1; i < T.mips; i++) { pBD.uniforms.tSrc.value = down[i - 1].texture; pBD.uniforms.uTexel.value.set(1 / down[i - 1].width, 1 / down[i - 1].height); draw(pBD, down[i]); }
        let src = down[T.mips - 1];
        for (let i = T.mips - 2; i >= 0; i--) { const u = pBU.uniforms; u.tSrc.value = src.texture; u.tBase.value = down[i].texture; u.uTexel.value.set(1 / src.width, 1 / src.height); draw(pBU, up[i]); src = up[i]; }
      }

      let shaft = 0;
      if (pSB && out && persp && cfg.shafts > 0 && (!env || env.shafts > 0)) {
        const sd = U.uSunDir.value; camera.getWorldDirection(fwd);
        const facing = fwd.dot(sd);
        shaft = THREE.MathUtils.smoothstep(facing, 0.35, 0.8) * (1 - sat(U.uDim.value)) * (1 - sat(out.mist ? out.mist() : 0) * 0.5);
        if (shaft > 0.01) {
          tmp.setFromMatrixPosition(camera.matrixWorld).addScaledVector(sd, 1000).project(camera);
          uSun.value.set(tmp.x * 0.5 + 0.5, tmp.y * 0.5 + 0.5, W / H);
          draw(pSM, shA);
          pSB.uniforms.tSrc.value = shA.texture; pSB.uniforms.uLen.value = 0.6; draw(pSB, shB);
          pSB.uniforms.tSrc.value = shB.texture; pSB.uniforms.uLen.value = 0.6 / T.shafts * 1.5; draw(pSB, shA);
          bits |= 4;
        }
      }

      const fx = cu.uFx.value.set(sat(POST.aberration), sat(POST.radialBlur), sat(POST.impact), sat(POST.flash));
      const sh = POST.shock || {}, st = Math.min(1, Math.max(0, num(sh.t, 1)));
      const fx2 = cu.uFx2.value.set(Math.pow(sat(POST.wet), 0.8), st, st < 1 ? Math.min(2, Math.max(0, num(sh.strength))) : 0, time % 1000);
      if (fx.x + fx.y + fx.z + fx.w + fx2.x + fx2.z > 0.001) bits |= 8;
      cu.uAmt.value.set(cfg.ao * (out ? 1 : 0.8) * (env ? env.ao : 1), T.mips ? cfg.bloom * (env ? env.bloom : 1) : 0, cfg.shafts * shaft * (env ? env.shafts : 1), outdoor);
      cu.uMisc.value.set(Math.max(0, num(POST.vignette, 0.25)) + (env ? env.vignette : 0), exposure, 0, 0);
      if (POST.center) cu.uCenter.value.set(num(POST.center.x, 0.5), num(POST.center.y, 0.5));
      if (POST.tint) cu.uTint.value.copy(POST.tint);
      if (env) cu.uTint.value.multiply(env.tint);
      if (POST.flashColor) cu.uFlash.value.copy(POST.flashColor);

      if (T.fxaa) { draw(variant(bits), ldr); draw(pFX, null); } else draw(variant(bits), null);
      renderer.autoClear = prevAuto;
      decay(dt);
    },
    dispose() { targets.forEach((t) => t.dispose()); depth.dispose(); mats.forEach((m) => m.dispose()); geo.dispose(); },
  };
  return api;
}
