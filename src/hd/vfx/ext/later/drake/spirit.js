import { CARD_VS } from '../../mind/core.js';
import { defMat, fx } from './core.js';
import { artTex, RANGE, HINGE } from './art.js';

// Spectral dragon parts shaded from the baked distance fields.
// uA: part (0 head, 1 claw, 2 wing), mirror, jaw opening, flash. uB: accent rgb, body opacity.
const FS = /* glsl */`
uniform sampler2D uArt;
vec4 art(float tile, vec2 p){
  vec2 q = clamp(p*.5+.5, .004, .996);
  vec4 d = (.5-texture2D(uArt, vec2((q.x+tile)/3., q.y)))*${(RANGE * 2).toFixed(3)};
  vec2 o = max(abs(p)-1., 0.);
  return d + length(o);
}
void main(){
  vec2 p0 = vUv*2.-1.; vec2 p = p0*1.18; p.x *= uA.y;
  int part = int(uA.x+.5); float T = uEro.z; float I = uEro.w; vec3 acc = uB.rgb;
  vec4 n = texture2D(uTex, vec2(p.x*.35+T*1.1, p.y*.5));
  vec4 n2 = texture2D(uTex, vec2(p.y*.6, p.x*.3+T*1.6));
  float body, hard, mark = 1., eye = 1., cav = 0., fade = 1., glowIn = 0.;
  if (part==0) {
    vec2 h = vec2(${HINGE[0].toFixed(3)}, ${HINGE[1].toFixed(3)});
    float op = uA.z;
    vec2 pu = h + rot(-op*.16)*(p-h), pl = h + rot(op*.62)*(p-h);
    vec4 A = art(0., pu), B = art(1., pu), J = art(0., pl), F = art(1., pl);
    // the neck streams away into flame
    float back = smoothstep(-.3, -.95, p.x);
    float lick = (n2.b-.5)*.16*back;
    body = min(A.x+lick, J.y);
    hard = min(A.z, F.x);
    mark = B.y; eye = A.w;
    fade = 1.-smoothstep(-.45, -1., p.x+(n.r-.5)*.3);
    // throat between the jaws
    vec2 m = p-h; float an = atan(m.y, m.x+1e-5);
    float inside = step(-op*.62-.05, an)*step(an, op*.16)*(1.-smoothstep(.45,.8,length(m)));
    cav = inside*smoothstep(.05,.3,op);
    glowIn = cav*(1.-smoothstep(.1,.75,length(m)));
  } else if (part==1) {
    vec4 A = art(2., p);
    float back = smoothstep(.45, 1.2, (p.y-p.x)*.75);
    body = A.x+(n.r-.5)*.14*back; hard = A.y; mark = A.z;
    fade = 1.-smoothstep(.7, 1.35, (p.y-p.x)*.75+(n.r-.5)*.3);
  } else {
    vec4 A = art(1., p); body = A.z; hard = A.w;
  }
  float d = min(body, hard);
  float bm = fill(body), hm = fill(hard);
  float flow = n.r*.6+n2.b*.4;
  float rim = 1.-aa(.024, -body);
  float inner = smoothstep(.02, .14, -body);
  vec3 c = mix(uC1, uC0*.8, inner*.85);
  c = mix(c, uC1, aa(.58, flow)*.6);
  c = mix(c, uC2, rim);
  c = mix(c, acc, fill(mark)*.85);
  float a = bm*mix(uB.w, .97, rim);
  vec3 g = (uC2*rim*.55 + uC1*.12 + acc*fill(mark)*.4)*bm;
  // throat
  float cv = cav*(1.-bm);
  c = mix(c, mix(acc, uC3, glowIn), cv); a = max(a, cv*(.35+.6*glowIn)); g += mix(acc,uC3,.4)*glowIn*1.2*(1.-bm);
  // horns, fangs and talons
  float hr = aa(.025, -hard);
  vec3 hc = part==1 ? mix(acc*.8, uC3, hr*.6) : mix(uC2*.85, uC3, hr*.7);
  if (part==2) hc = mix(uC2, uC3, hr*.4);
  c = mix(c, hc, hm); a = max(a, hm*.97);
  g = mix(g, (part==1 ? acc : uC2)*.35, hm);
  float em = fill(eye);
  c = mix(c, mix(acc, uC3, .45), em); a = max(a, em);
  g += acc*(em*1.6 + exp(-max(eye,0.)*30.)*.5);
  c = mix(c, uC3, uA.w*.5);
  float edge = 1.-smoothstep(.8,1.,max(abs(p0.x),abs(p0.y)));
  g += uC1*exp(-max(d,0.)*16.)*.6*(1.-max(bm,hm))*edge;
  g *= I;
  float keep = 1.;
  if (uEro.x>0.) { float f = n.r*.8+.15-uEro.x*1.05; keep = aa(0.,f); g += acc*(1.-smoothstep(0.,.1,f))*a*1.3; }
  float o = uEro.y*keep*fade;
  gl_FragColor = outc(c, a*o, g*o);
}`;
defMat('spirit', CARD_VS, FS, {}, () => ({ uArt: { value: artTex() } }));

export const SPIRIT = { head: 0, claw: 1, wing: 2 };
// The art spans 1/1.18 of the card, so callers scale by 1.18.
export const spirit = (S, part, o = {}) => {
  const f = fx(S, 'spirit', null, { order: 18, glow: 1, ...o, a: [part, o.flip || 1, o.open || 0, 0], fn: null });
  const c = f.u.uC2.value.clone().set(o.acc ?? 0x50f0c8);
  f.B.set(c.r, c.g, c.b, o.body ?? 0.88);
  f.fn = o.fn; f.fn?.(f, 0, 0); return f;
};
