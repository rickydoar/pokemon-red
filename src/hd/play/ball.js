import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toon, QUALITY } from '../shared.js';
import { lathe, seg } from './kit.js';

// Glossy, cel-shaded Poké Ball. Unit geometry, scaled per instance.
// Contract kept from the classic model: centered at the origin, button toward +Z,
// userData.top swings open about X and userData.btn exposes emissive / emissiveIntensity.

const KINDS = {
  pokeball: { top: 0xe8382e, acc: 0xe8382e, pat: 0 },
  greatball: { top: 0x2f6fe0, acc: 0xef4436, pat: 1 },
  ultraball: { top: 0x2c3040, acc: 0xf6c02e, pat: 2 },
  masterball: { top: 0x7a3cc0, acc: 0xff6aa8, pat: 3 },
  treasure: { top: 0xf0a820, acc: 0xfff2c0, pat: 2 },
  item: { top: 0xe8382e, acc: 0xe8382e, pat: 0 },
};

// aPart: 0 shell, 1 dark trim, 2 inner lining, 3 metal
function part(g, id) {
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  g.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(id), 1));
  return g;
}
const arc = (r, a0, a1, n, sgn = 1) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [Math.max(0.0001, Math.cos(a) * r), Math.sin(a) * r * sgn]; });

let G;
function geos() {
  if (G) return G;
  const n = seg(40, 20), m = seg(14, 8), lip = 0.075;
  const half = (s) => {
    // profile runs bottom to top so normals face out
    const prof = [[0.9, 0.05], [0.965, 0.055], [0.992, lip], ...arc(1, 0.11, Math.PI / 2, m)];
    const shell = part(lathe(s > 0 ? prof : prof.map(([r, y]) => [r, -y]).reverse(), n), 0);
    const inner = [[0.9, 0.05], ...arc(0.9, 0.2, Math.PI / 2, 5)].reverse();
    const lining = part(lathe(s > 0 ? inner : inner.map(([r, y]) => [r, -y]).reverse(), Math.round(n / 2)), 2);
    return [shell, lining];
  };
  const band = part(lathe([[0.9, -0.07], [0.955, -0.06], [0.96, 0], [0.955, 0.06], [0.9, 0.07]], n), 1);
  const collar = part(lathe([[0.36, 0.0], [0.35, 0.1], [0.31, 0.16], [0.24, 0.17], [0.22, 0.12]], 28).rotateX(Math.PI / 2).translate(0, 0, 0.88), 1);
  const hinge = part(new THREE.CylinderGeometry(0.09, 0.09, 0.4, 10).rotateZ(Math.PI / 2).translate(0, 0, -0.95), 3);
  const top = mergeGeometries(half(1)), bot = mergeGeometries([...half(-1), band, collar, hinge]);
  const btn = lathe([[0.23, 0.0], [0.225, 0.06], [0.2, 0.085], [0.15, 0.09], [0.13, 0.075], [0.115, 0.09], [0.06, 0.11], [0.0001, 0.115]], 28).rotateX(Math.PI / 2).translate(0, 0, 0.97);
  const line = new THREE.SphereGeometry(1, 28, 9, 0, Math.PI * 2, 0, Math.PI / 2);
  return (G = { top, bot, btn, line });
}

const mats = {};
function shellMat(kind) {
  const K = KINDS[kind] || KINDS.pokeball;
  return (mats[kind] ||= toon({
    character: true, key: 'play-ball', soft: 0.1, ramp: 0.0, rim: 0.35, amb: 1.1,
    uniforms: { uTop: { value: new THREE.Color(K.top) }, uAcc: { value: new THREE.Color(K.acc) }, uPat: { value: K.pat } },
    vhead: 'attribute float aPart; varying float vPart;', vert: 'vPart = aPart;',
    fhead: `uniform vec3 uTop; uniform vec3 uAcc; uniform float uPat; varying float vPart;
      float pbEdge(float d){ float w = max(fwidth(d), 1e-4); return smoothstep(-w, w, d); }`,
    frag: `{
      vec3 p = normalize(vHdL + vec3(0.,1e-5,0.));
      vec3 c = vec3(.86,.85,.82);
      if (vHdL.y > 0.) {
        c = uTop;
        float ax = abs(p.x);
        if (uPat > .5 && uPat < 1.5) {
          // two tapered red fins sweeping over the crown
          float along = atan(p.z, p.y);
          float u = clamp(1.-abs(along-.1)/1.05, 0., 1.);
          float d = .15*pow(u,.7) - abs(ax - .5) - .01;
          c = mix(c, vec3(.03,.035,.06), pbEdge(d+.03)*step(.0001,u));
          c = mix(c, uAcc, pbEdge(d)*step(.0001,u));
        } else if (uPat > 1.5 && uPat < 2.5) {
          float d = max(.11-abs(ax-.42), (.1-abs(p.z))*step(ax,.42));
          c = mix(c, uAcc, pbEdge(d));
        } else if (uPat > 2.5) {
          float d = .24-length(p - normalize(vec3(sign(p.x)*.62, .62, .3)));
          c = mix(c, vec3(.03,.02,.06), pbEdge(d+.035));
          c = mix(c, uAcc, pbEdge(d));
          vec2 q = vec2(ax, p.y-.64)*1.15; float leg = max(abs(q.x-.15)-.045, abs(q.y)-.15);
          float vee = max(abs(q.y - (q.x*.9-.02))-.06, q.x-.15);
          c = mix(c, vec3(.9), pbEdge(-min(leg,vee))*step(0.,p.z));
        }
      }
      if (vPart > .5) c = vPart < 1.5 ? vec3(.025,.028,.045) : vPart < 2.5 ? vec3(.62,.68,.8) : vec3(.3,.32,.38);
      diffuseColor.rgb = c;
    }`,
    outc: `{
      vec3 V = normalize(vViewPosition);
      vec3 N = normal;
      outgoingLight = max(outgoingLight, diffuseColor.rgb*.38 + vec3(.01,.012,.02));
      if (vPart < .5) {
        // view-locked lacquer highlight, the way an animator paints it
        vec3 R = reflect(-V, N);
        vec2 h = (N.xy - vec2(-.36,.46))*vec2(1.,1.35);
        float hl = smoothstep(.2,.17,length(h));
        float hl2 = smoothstep(.07,.055,length(N.xy-vec2(-.12,.66)));
        float fr = 1.-max(dot(N,V),0.);
        outgoingLight += vec3(1.,.98,.95)*(hl*.75+hl2*.6);
        outgoingLight += mix(vec3(.25,.3,.45), vec3(.6,.75,1.), smoothstep(-.2,.6,R.y))*smoothstep(.55,.8,fr)*.35;
        outgoingLight += diffuseColor.rgb*.25*smoothstep(-.45,-.8,N.y)*smoothstep(.2,.6,fr);
      } else if (vPart < 1.5) {
        outgoingLight += vec3(.12,.14,.2)*smoothstep(.75,.8,dot(N, normalize(vec3(-.4,.6,.7))));
      } else if (vPart < 2.5) outgoingLight = vec3(.75,.9,1.2)*(.7+.5*max(dot(N,V),0.));
    }`,
  }));
}
let lineM;
const outline = () => (lineM ||= toon({
  character: true, side: THREE.BackSide, key: 'play-ballline',
  vert: '{ vec4 mv = modelViewMatrix*vec4(transformed,1.); transformed += objectNormal*clamp(-mv.z*.012,.03,.09); }',
  outc: 'outgoingLight = vec3(.03,.025,.05);',
}));

export function makeHDBall(kind = 'pokeball', r = 0.12) {
  const g = geos(), mat = shellMat(KINDS[kind] ? kind : 'pokeball');
  const root = new THREE.Group(), inner = new THREE.Group(), top = new THREE.Group();
  inner.scale.setScalar(r); root.add(inner);
  // the lid hinges at the back
  top.position.z = -0.9; inner.add(top);
  const tm = new THREE.Mesh(g.top, mat); tm.position.z = 0.9; top.add(tm);
  const bm = new THREE.Mesh(g.bot, mat); inner.add(bm);
  const btn = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.3, roughness: 0.3 });
  inner.add(new THREE.Mesh(g.btn, btn));
  tm.castShadow = bm.castShadow = true;
  if (!QUALITY.low) {
    const l1 = new THREE.Mesh(g.line, outline()), l2 = new THREE.Mesh(g.line, outline()); l2.rotation.x = Math.PI;
    l1.userData.noReflect = l2.userData.noReflect = true; tm.add(l1); bm.add(l2);
  }
  root.userData = { top, btn };
  return root;
}
