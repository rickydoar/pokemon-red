import * as THREE from 'three';
import { toon } from '../shared.js';

// A close-up quality Poké Ball: hinged lid, lit interior, glowing button. Built at radius 1 and scaled.

const LOOKS = { pokeball: [0xe8322c, 0xe8322c, 0], greatball: [0x2a62d8, 0xe8322c, 1], ultraball: [0x2c2c34, 0xf2c230, 2], masterball: [0x7a3cc0, 0xf070b0, 3] };
let geo;
function geos() {
  if (geo) return geo;
  const half = new THREE.SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2);
  const inner = new THREE.SphereGeometry(0.93, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  const lip = new THREE.RingGeometry(0.9, 1, 40).rotateX(Math.PI / 2);
  const btn = new THREE.CylinderGeometry(0.3, 0.32, 0.16, 32).rotateX(Math.PI / 2).translate(0, 0, 0.95);
  const knob = new THREE.SphereGeometry(0.19, 24, 12).scale(1, 1, 0.45).translate(0, 0, 1.03);
  const core = new THREE.SphereGeometry(0.8, 20, 12);
  return (geo = { half, inner, lip, btn, knob, core });
}

function shell(top, acc, stripe, lower) {
  return toon({
    key: 'btl-ball', color: 0xffffff, rim: 0.6, spec: 0.9, gloss: 60, soft: 0.1, character: true, shade: 0xd8dcf0,
    uniforms: { uTop: { value: new THREE.Color(top) }, uAcc: { value: new THREE.Color(acc) }, uBall: { value: new THREE.Vector4(stripe, lower ? 1 : 0, 0, 0) }, uGlowC: { value: new THREE.Color(1, 0.2, 0.1) } },
    fhead: 'uniform vec3 uTop; uniform vec3 uAcc; uniform vec4 uBall; uniform vec3 uGlowC;',
    frag: `vec3 bp = normalize(vHdL); float w = .012;
      vec3 bc = uBall.y > .5 ? vec3(.93,.93,.95) : uTop;
      if (uBall.x > 2.5 && uBall.y < .5) {
        // Master Ball: two pink domes and a white M
        float dome = length(bp - normalize(vec3(sign(bp.x)*.62, .62, .3))) - .27;
        bc = mix(bc, vec3(.03,.02,.06), 1.-smoothstep(-w,w,dome-.04)); bc = mix(bc, uAcc, 1.-smoothstep(-w,w,dome));
        vec2 q = vec2(abs(bp.x), bp.y-.66); float leg = max(abs(q.x-.15)-.04, abs(q.y)-.15);
        float vee = max(abs(q.y - (q.x*.9-.02))-.055, q.x-.15);
        bc = mix(bc, vec3(1.), (1.-smoothstep(-w,w,min(leg,vee)))*step(0.,bp.z));
      } else if (uBall.x > 1.5 && uBall.y < .5) {
        // Ultra Ball: an H over the crown
        float st = min(abs(abs(bp.x)-.46)-.13, max(abs(bp.z-.45)-.1, abs(bp.x)-.46)); bc = mix(bc, uAcc, (1.-smoothstep(-w,w,st))*smoothstep(.12,.16,bp.y));
      } else if (uBall.x > .5 && uBall.y < .5) { float st = abs(abs(bp.x)-.5)-.13; bc = mix(bc, uAcc, (1.-smoothstep(-w,w,st))*smoothstep(.2,.24,bp.y)); }
      float band = 1.-smoothstep(.085-w,.085+w,bp.y);
      float ringd = length(bp.xy);
      band = max(band, (1.-smoothstep(.36-w,.36+w,ringd))*step(0.,bp.z));
      diffuseColor.rgb = mix(bc, vec3(.025,.025,.035), band);`,
    outc: `vec3 vn = normalize(normal);
      float hl = smoothstep(.16,.12,length((vn.xy-vec2(-.42,.5))*vec2(1.,1.7)));
      float fr = pow(1.-clamp(vn.z,0.,1.),3.);
      outgoingLight += vec3(.9)*hl*(1.-uBall.y*.6) + uSkyHorizon*fr*.35 + uGlowC*uBall.z*(.25+fr*2.);`,
  });
}

const pool = {};
// Returns a pooled ball. ball.open(k), ball.light(color, v), ball.glow(color, v), ball.release().
export function takeBall(kind = 'pokeball', r = 0.22) {
  kind = LOOKS[kind] ? kind : 'pokeball';
  const b = pool[kind]?.pop() || build(kind);
  b.r = r; b.obj.scale.setScalar(r); b.obj.rotation.set(0, 0, 0); b.obj.position.set(0, 0, 0); b.body.rotation.set(0, 0, 0); b.body.scale.setScalar(1); b.body.position.set(0, 0, 0);
  b.obj.visible = true; b.open(0); b.light(0xffffff, 0.15); b.glow(0xffffff, 0); b.out = true;
  return b;
}
function build(kind) {
  const G = geos(), [top, acc, st] = LOOKS[kind];
  const obj = new THREE.Group(), body = new THREE.Group(), lid = new THREE.Group(); obj.add(body);
  const up = shell(top, acc, st, false), lo = shell(top, acc, st, true);
  const dark = new THREE.MeshBasicMaterial({ color: 0x1c1c24, side: THREE.DoubleSide });
  const inside = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.5, 1.5), side: THREE.BackSide });
  const coreM = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 3, 3.4) });
  const knobM = new THREE.MeshBasicMaterial({ color: 0xffffff });
  lid.position.z = -0.95; body.add(lid);
  const add = (par, g, m, z = 0, flip = false) => { const o = new THREE.Mesh(g, m); o.position.z = z; if (flip) o.rotation.z = Math.PI; par.add(o); return o; };
  add(lid, G.half, up, 0.95).castShadow = true; add(lid, G.inner, inside, 0.95); add(lid, G.lip, dark, 0.95);
  add(body, G.half, lo, 0, true).castShadow = true; add(body, G.inner, inside, 0, true); add(body, G.lip, dark);
  add(body, G.btn, dark); add(body, G.knob, knobM);
  const core = add(body, G.core, coreM);
  const b = {
    obj, body, lid, r: 1,
    open(k) { lid.rotation.x = -1.15 * k; core.visible = k > 0.02; core.scale.setScalar(0.6 + 0.4 * Math.min(1, k)); },
    core(c, v = 3) { coreM.color.set(c).multiplyScalar(v); inside.color.set(c).multiplyScalar(v * 0.5); },
    light(c, v) { knobM.color.set(0xd8d8dc).lerp(_c.set(c), Math.min(1, v)).multiplyScalar(0.8 + v * 1.6); },
    glow(c, v) { for (const m of [up, lo]) { m.userData.u.uGlowC.value.set(c); m.userData.u.uBall.value.z = v; } },
    release() { if (!b.out) return; b.out = false; obj.removeFromParent(); (pool[kind] ||= []).push(b); },
  };
  return b;
}
const _c = new THREE.Color();
