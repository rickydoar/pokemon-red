// Offline baker for the hero Squirtle. Run: sh tools/bake/squirtle.sh
#include "squirtle_mesh.h"
#include <cstdint>
#include <cstring>

const float PI = 3.14159265f;

// ---------------- rig ----------------
enum Bone { ROOT, HIPS, HEAD, JAW, ARM_L, FORE_L, HAND_L, ARM_R, FORE_R, HAND_R, LEG_L, SHIN_L, FOOT_L, LEG_R, SHIN_R, FOOT_R, TAIL0, NB = TAIL0 + 6 };
const char* BN[NB] = {"root","hips","head","jaw","armL","foreL","handL","armR","foreR","handR","legL","shinL","footL","legR","shinR","footR","tail0","tail1","tail2","tail3","tail4","tail5"};
int BP[NB] = {-1, ROOT, HIPS, HEAD, HIPS, ARM_L, FORE_L, HIPS, ARM_R, FORE_R, ROOT, LEG_L, SHIN_L, ROOT, LEG_R, SHIN_R, HIPS, TAIL0, TAIL0+1, TAIL0+2, TAIL0+3, TAIL0+4};
V BPOS[NB];

// ---------------- head ----------------
const V HC(0, 0.778f, 0.06f);
const V HR(0.232f, 0.222f, 0.218f);

float headSDF(V p) {
  V q = p - HC;
  // Domed cranium, a little wider than tall, with gentle fullness in the cheeks.
  V c = q;
  c.x /= 1 + 0.035f * sstep(0.06f, -0.12f, q.y);
  float ry = HR.y * mix(1.0f, 0.95f, sstep(0.05f, -0.1f, q.y));
  float d = sdEll(c, V(HR.x, ry, HR.z));
  // gently protruding rounded snout
  float snout = sdEll(q - V(0, -0.082f, 0.118f), V(0.148f, 0.096f, 0.138f));
  d = smin(d, snout, 0.065f);
  return d;
}

// ---------------- shell ----------------
const V SC(0, 0.375f, -0.02f);
const float SA = 0.228f, SB = 0.236f, RIMR = 0.023f;
const float DEPTH_B = 0.265f, DEPTH_F = 0.185f;

// in-plane signed distance to the rim centerline (negative inside)
float rimPlane(V q) {
  float egg = 1 - 0.03f * (q.y / SB);
  float a = SA * egg, b = SB;
  float ex = q.x / a, ey = q.y / b; float r = len2(ex, ey);
  if (r < 1e-4f) return -a;
  float g = len2(ex / a, ey / b) / r;
  return (r - 1) / g;
}
float rimZ(V q) { float u = q.x / SA, v = q.y / SB; return 0.045f * u * u - 0.03f * v; }

float rimSDF(V q) {
  float dp = rimPlane(q), dz = q.z - rimZ(q);
  // slightly flattened band
  return len2(dp, dz * 1.05f) - RIMR;
}

// Carapace unwrap: azimuthal projection
void shellUV(V q, float& u, float& v) {
  V d = norm(V(q.x / SA, q.y / SB, (q.z - 0.06f) / (DEPTH_B + 0.06f)));
  float th = std::acos(clampf(-d.z, -1, 1)); float l = std::max(len2(d.x, d.y), 1e-5f);
  u = d.x / l * th * 0.22f; v = d.y / l * th * 0.22f;
}
const float SCUTES[7][2] = {{0, 0}, {0, 0.215f}, {0, -0.215f}, {0.19f, 0.108f}, {-0.19f, 0.108f}, {0.19f, -0.108f}, {-0.19f, -0.108f}};
float scuteEdge(float u, float v) {
  float best = 1e9; int bi = 0;
  for (int i = 0; i < 7; i++) { float d = (u - SCUTES[i][0]) * (u - SCUTES[i][0]) + (v - SCUTES[i][1]) * (v - SCUTES[i][1]); if (d < best) { best = d; bi = i; } }
  float e = 1e9;
  for (int i = 0; i < 7; i++) if (i != bi) {
    float dx = SCUTES[i][0] - SCUTES[bi][0], dy = SCUTES[i][1] - SCUTES[bi][1], l = len2(dx, dy);
    float mx = (SCUTES[i][0] + SCUTES[bi][0]) / 2, my = (SCUTES[i][1] + SCUTES[bi][1]) / 2;
    e = std::min(e, -((u - mx) * dx + (v - my) * dy) / l);
  }
  return e;
}

float domeSDF(V q, bool grooves) {
  float egg = 1 - 0.03f * (q.y / SB);
  V c = q; c.z -= rimZ(q);
  // the dome swells just past the rim behind it, so the carapace reads from the front
  float sw = sstep(0.0f, -0.09f, c.z);
  float d = sdEll(c, V(SA * egg * (0.99f + 0.13f * sw), SB * (0.99f + 0.07f * sw), c.z < 0 ? DEPTH_B : 0.05f));
  if (grooves && c.z < 0.01f) {
    float u, v; shellUV(q, u, v); float e = scuteEdge(u, v);
    float fade = sstep(-0.01f, -0.06f, c.z);
    d -= fade * (0.006f * sstep(0.0f, 0.09f, e) - 0.003f);
  }
  return d;
}

// front body
float frontSDF(V q) {
  V c = q; c.z -= rimZ(q);
  float egg = 1 - 0.03f * (q.y / SB);
  // narrower toward top and bottom
  float v = q.y / SB;
  float a = SA * egg * (0.97f - 0.08f * v * v);
  float d = sdEll(c - V(0, -0.006f, 0), V(a, SB * 0.98f, c.z < 0 ? 0.06f : DEPTH_F));
  // fuller upper chest under the chin
  float chest = sdEll(c - V(0, 0.115f, 0.02f), V(0.16f, 0.12f, 0.12f));
  return smin(d, chest, 0.05f);
}

// limb anchors (left = +x)
const V SH(0.168f, 0.48f, 0.08f);   // shoulder
const V AD = norm(V(0.70f, -0.62f, 0.36f)); // arm direction
const float AL = 0.15f;
const V HIP(0.122f, 0.20f, 0.05f);
const V KNEE(0.142f, 0.128f, 0.072f);
const V ANK(0.148f, 0.064f, 0.06f);
const V TB(0, 0.205f, -0.10f);

float shellSDF(V p) {
  V q = p - SC;
  float dome = domeSDF(q, true), front = frontSDF(q), rim = rimSDF(q);
  return smin(smin(dome, front, 0.02f), rim, 0.008f);
}

// ---------------- arm ----------------
V AU, AV; // arm frame: AU across the fingers, AV palm normal
void armFrame() {
  // fan the fingers in a plane that reads from the front three-quarter
  V up = norm(V(0.5f, 0.7f, 0.55f));
  AU = norm(up - AD * dot(up, AD)); AV = norm(cross(AD, AU));
}

float armSDF(V p) {
  V q = mirror(p) - SH;
  V l(dot(q, AU), dot(q, AV), dot(q, AD));
  float d = sdCone(l, V(0, 0, -0.06f), V(0, 0, 0.045f), 0.058f, 0.071f);
  d = smin(d, sdCone(l, V(0, 0, 0.045f), V(0, 0, AL - 0.03f), 0.071f, 0.058f), 0.03f);
  float palm = sdEll(l - V(0, 0, AL - 0.022f), V(0.06f, 0.054f, 0.048f));
  d = smin(d, palm, 0.03f);
  float f = 1e9;
  for (int i = -1; i <= 1; i++) {
    V a(i * 0.029f, 0, AL - 0.005f), b(i * 0.047f, 0.004f, AL + (i == 0 ? 0.044f : 0.034f));
    f = smin(f, sdCone(l, a, b, 0.023f, 0.0145f), 0.004f);
  }
  return smin(d, f, 0.014f);
}

// ---------------- leg ----------------
const float FOOT_YAW = 0.28f;
V footLocal(V m) { V q = m - V(ANK.x, 0, ANK.z); float c = std::cos(FOOT_YAW), s = std::sin(FOOT_YAW); return V(c * q.x - s * q.z, q.y, s * q.x + c * q.z); }
float legSDF(V p) {
  V m = mirror(p);
  float d = sdCone(m, HIP + V(-0.03f, 0.06f, -0.025f), HIP, 0.06f, 0.08f);
  // one plump, gently tapering form
  d = smin(d, sdCone(m, HIP + V(0.01f, -0.02f, 0.008f), ANK + V(0, 0.008f, 0.01f), 0.093f, 0.076f), 0.04f);
  V l = footLocal(m);
  float foot = sdEll(l - V(0, 0.045f, 0.022f), V(0.077f, 0.056f, 0.086f));
  d = smin(d, foot, 0.045f);
  float f = 1e9;
  for (int i = -1; i <= 1; i++) {
    V a(i * 0.036f, 0.03f, 0.07f), b(i * 0.048f, 0.018f, i == 0 ? 0.122f : 0.11f);
    f = smin(f, sdCone(l, a, b, 0.025f, 0.016f), 0.004f);
  }
  d = smin(d, f, 0.014f);
  return smax(d, -p.y, 0.012f);
}

// ---------------- tail ----------------
// Centerline in the YZ plane. s = backward distance, h = height.
struct TP { float s, h, r, w; };
std::vector<TP> TAIL;
const float TC_S = 0.29f, TC_H = 0.09f; // curl center relative to TB
void buildTail() {
  int n0 = 24;
  float R0 = 0.105f;
  float p0s = -0.06f, p0h = 0.05f, p1s = 0.10f, p1h = TC_H - R0 - 0.01f, p2s = TC_S, p2h = TC_H - R0;
  for (int i = 0; i < n0; i++) {
    float t = (float)i / n0, a = (1 - t) * (1 - t), b = 2 * t * (1 - t), c = t * t;
    float k = sstep(0, 0.85f, t);
    TAIL.push_back({a * p0s + b * p1s + c * p2s, a * p0h + b * p1h + c * p2h, mix(0.05f, 0.095f, k), mix(0.055f, 0.092f, k)});
  }
  int n1 = 90; float turns = 1.1f;
  for (int i = 0; i <= n1; i++) {
    float t = (float)i / n1, ang = -PI / 2 + t * turns * 2 * PI;
    float R = R0 * (1 - 0.7f * t);
    float r = mix(0.095f, 0.055f, std::pow(t, 1.4f));
    TAIL.push_back({TC_S + R * std::cos(ang), TC_H + R * std::sin(ang), r, mix(0.092f, 0.082f, t)});
  }
}
// Spiral crease. t runs 0 (center) .. 1.2 (outer end, opening toward the body).
float grooveD(float s, float h) {
  float ds = s - TC_S, dh = h - TC_H; float r = len2(ds, dh);
  float ang = std::atan2(dh, ds);
  float best = 1e9;
  for (int k = -1; k <= 2; k++) {
    float t = (ang + 2 * PI * k) / (2 * PI) + 0.62f;
    if (t < 0.0f || t > 1.2f) continue;
    float R = 0.008f + 0.125f * std::pow(t / 1.2f, 0.85f);
    float taper = sstep(0.0f, 0.1f, t) * sstep(1.2f, 1.0f, t);
    best = std::min(best, std::fabs(r - R) * 0.9f + (1 - taper) * 0.02f);
  }
  return best;
}
float tailSDF(V p) {
  V q = p - TB; float s = -q.z, h = q.y, x = q.x;
  float d = 1e9;
  for (size_t i = 0; i + 1 < TAIL.size(); i++) {
    const TP &A = TAIL[i], &B = TAIL[i + 1];
    float es = B.s - A.s, eh = B.h - A.h; float t = sat(((s - A.s) * es + (h - A.h) * eh) / (es * es + eh * eh));
    float dd = len2(s - A.s - es * t, h - A.h - eh * t), r = mix(A.r, B.r, t), w = mix(A.w, B.w, t);
    float k = len2(dd / r, x / w);
    d = std::min(d, (k - 1) * std::min(r, w));
  }
  float core = len2(s - TC_S, h - TC_H);
  float disc = (len2(core / 0.14f, x / 0.092f) - 1) * 0.09f;
  d = smin(d, disc, 0.05f);
  float g = grooveD(s, h);
  d += 0.008f * (1 - sstep(0.0f, 0.022f, g)) * sstep(0.03f, 0.07f, std::fabs(x));
  return d;
}
float allSDF(V p) {
  return std::min(std::min(headSDF(p), shellSDF(p)), std::min(std::min(armSDF(p), legSDF(p)), tailSDF(p)));
}

// ---------------- output ----------------
struct Vert { V p, n; float ao; int part; float x1, x2; int bi[4]; float bw[4]; };
std::vector<Vert> OV; std::vector<uint32_t> OI;

void setW(Vert& v, std::vector<std::pair<int, float>> w) {
  std::sort(w.begin(), w.end(), [](auto& a, auto& b) { return a.second > b.second; });
  float s = 0; for (int i = 0; i < 4; i++) { v.bi[i] = 0; v.bw[i] = 0; }
  for (size_t i = 0; i < w.size() && i < 4; i++) { v.bi[i] = w[i].first; v.bw[i] = std::max(0.f, w[i].second); s += v.bw[i]; }
  for (int i = 0; i < 4; i++) v.bw[i] /= s;
}

float bakeAO(const SDF& self, V p, V n, float cross_) {
  V t = norm(cross(n, std::fabs(n.y) < 0.9f ? V(0, 1, 0) : V(1, 0, 0))), b = cross(n, t);
  const int N = 24; float occ = 0, wsum = 0;
  for (int i = 0; i < N; i++) {
    float u = (i + 0.5f) / N, r = std::sqrt(u) * 0.95f, a = i * 2.39996f;
    V d = t * (r * std::cos(a)) + b * (r * std::sin(a)) + n * std::sqrt(1 - r * r);
    float o = 0, dist = 0.006f;
    for (int k = 0; k < 14 && dist < 0.16f; k++) {
      V s = p + n * 0.003f + d * dist;
      float ds = self(s), da = allSDF(s);
      if (ds < 0.0015f) { o = 1 - dist / 0.16f; break; }
      if (da < 0.0015f) { o = std::max(o, cross_ * (1 - dist / 0.16f)); da = 0.01f; }
      dist += std::max(0.004f, std::min(ds, da));
    }
    occ += o; wsum += 1;
  }
  return 1 - occ / wsum;
}

void emit(const char* name, int part, SDF f, V lo, V hi, float h, int target, float maxEdge, float crossAO,
          std::function<void(Vert&)> skin, bool mirrored, std::function<float(V)> wt = nullptr) {
  Mesh m = surfaceNets(f, lo, hi, h);
  size_t raw = m.t.size();
  relax(m, f, 2);
  m = decimate(m, target, maxEdge, wt);
  std::vector<Vert> vs(m.v.size());
#pragma omp parallel for schedule(dynamic, 64)
  for (size_t i = 0; i < m.v.size(); i++) {
    Vert& v = vs[i]; v.p = project(f, m.v[i], 2); v.n = grad(f, v.p, 0.002f); v.part = part; v.x1 = v.x2 = 0;
    v.ao = bakeAO(f, v.p, v.n, crossAO);
  }
  // smooth AO a little
  for (int it = 0; it < 2; it++) {
    std::vector<float> acc(vs.size(), 0); std::vector<int> c(vs.size(), 0);
    for (auto& t : m.t) for (int e = 0; e < 3; e++) { acc[t[e]] += vs[t[(e + 1) % 3]].ao; c[t[e]]++; }
    for (size_t i = 0; i < vs.size(); i++) if (c[i]) vs[i].ao = mix(vs[i].ao, acc[i] / c[i], 0.5f);
  }
  for (auto& v : vs) skin(v);
  fprintf(stderr, "%s: %zu -> %zu tris, %zu verts\n", name, raw, m.t.size(), vs.size());
  uint32_t base = OV.size();
  for (auto& v : vs) OV.push_back(v);
  for (auto& t : m.t) for (int k : t) OI.push_back(base + k);
  if (mirrored) {
    base = OV.size();
    for (Vert v : vs) { v.p.x = -v.p.x; v.n.x = -v.n.x; for (int& b : v.bi) if (b >= ARM_L) b += 3; OV.push_back(v); }
    for (auto& t : m.t) { OI.push_back(base + t[0]); OI.push_back(base + t[2]); OI.push_back(base + t[1]); }
  }
}

V onHead(V dir) { // march from outside toward HC
  dir = norm(dir); float t = 0.5f;
  for (int i = 0; i < 100; i++) t -= headSDF(HC + dir * t);
  return HC + dir * t;
}
std::string js(V v) { char b[96]; snprintf(b, 96, "[%.4f, %.4f, %.4f]", v.x, v.y, v.z); return b; }

int main(int argc, char** argv) {
  float q = argc > 3 ? atof(argv[3]) : 1;
  armFrame(); buildTail();
  auto X = [](V v) { return V(-v.x, v.y, v.z); };
  BPOS[ROOT] = V(0, 0, 0); BPOS[HIPS] = SC; BPOS[HEAD] = V(0, 0.62f, 0.055f); BPOS[JAW] = HC + V(0, -0.08f, -0.02f);
  BPOS[ARM_L] = SH; BPOS[FORE_L] = SH + AD * 0.075f; BPOS[HAND_L] = SH + AD * (AL - 0.03f);
  BPOS[LEG_L] = HIP; BPOS[SHIN_L] = KNEE; BPOS[FOOT_L] = ANK;
  for (int i = 0; i < 3; i++) { BPOS[ARM_R + i] = X(BPOS[ARM_L + i]); BPOS[LEG_R + i] = X(BPOS[LEG_L + i]); }

  auto T = [&](int n) { return (int)(n * q); };
  // head
  emit("head", 0, headSDF, HC - V(0.27f, 0.3f, 0.26f), HC + V(0.27f, 0.26f, 0.3f), 0.005f, T(8000), 0.03f, 0.6f, [](Vert& v) {
    V q = v.p - HC;
    float jw = sstep(-0.09f, -0.16f, q.y) * sstep(0.04f, 0.16f, q.z);
    setW(v, {{HEAD, 1 - jw}, {JAW, jw}});
  }, false, [](V p) { return p.z > HC.z + 0.08f && p.y < HC.y ? 1.6f : 1.f; });

  emit("shell", 1, shellSDF, SC - V(0.32f, 0.32f, 0.33f), SC + V(0.32f, 0.32f, 0.27f), 0.004f, T(11000), 0.028f, 0.55f, [](Vert& v) {
    setW(v, {{HIPS, 1}});
    V q = v.p - SC;
    float rim = rimSDF(q), dome = domeSDF(q, true), front = frontSDF(q);
    v.x1 = rim - smin(dome, front, 0.02f);          // <0 => rim
  }, false);

  V a0 = SH - V(0.14f, 0.22f, 0.14f), a1 = SH + V(0.28f, 0.14f, 0.22f);
  emit("arm", 2, armSDF, a0, a1, 0.003f, T(2600), 0.022f, 0.5f, [](Vert& v) {
    float t = dot(v.p - SH, AD);
    float f = sstep(0.035f, 0.115f, t), hnd = sstep(AL - 0.06f, AL + 0.0f, t);
    setW(v, {{ARM_L, 1 - f}, {FORE_L, f * (1 - hnd)}, {HAND_L, f * hnd}});
  }, true);

  emit("leg", 2, legSDF, V(-0.01f, -0.01f, -0.1f), V(0.32f, 0.36f, 0.26f), 0.003f, T(2800), 0.022f, 0.5f, [](Vert& v) {
    float y = v.p.y;
    float s = sstep(KNEE.y + 0.04f, KNEE.y - 0.04f, y), f = sstep(ANK.y + 0.035f, ANK.y - 0.02f, y);
    setW(v, {{LEG_L, 1 - s}, {SHIN_L, s * (1 - f)}, {FOOT_L, s * f}});
  }, true);

  emit("tail", 3, tailSDF, TB - V(0.13f, 0.16f, 0.56f), TB + V(0.13f, 0.34f, 0.15f), 0.004f, T(5000), 0.025f, 0.5f, [](Vert& v) {
    // weights run along the lead-in; the curl rides the last bones as one mass
    V q = v.p - TB; float s = -q.z, h = q.y;
    float c = clampf(s / 0.25f, 0, 1) * 3;
    c = mix(c, 3.0f + 1.5f * sstep(TC_H - 0.15f, TC_H + 0.15f, h), sstep(0.16f, 0.28f, s));
    std::vector<std::pair<int, float>> w;
    for (int i = 0; i < 6; i++) w.push_back({TAIL0 + i, std::max(0.f, 1 - std::fabs(c - i))});
    setW(v, w);
  }, false);

  // tail bones follow the weight coordinate above
  BPOS[TAIL0] = TB; BPOS[TAIL0 + 1] = TB + V(0, -0.0f, -0.083f); BPOS[TAIL0 + 2] = TB + V(0, 0.0f, -0.166f);
  BPOS[TAIL0 + 3] = TB + V(0, 0.02f, -0.27f); BPOS[TAIL0 + 4] = TB + V(0, TC_H - 0.05f, -TC_S); BPOS[TAIL0 + 5] = TB + V(0, TC_H + 0.05f, -TC_S);

  // binary: header, then quantized attributes
  FILE* f = fopen(argv[1], "wb");
  uint32_t nv = OV.size(), ni = OI.size();
  uint32_t hdr[4] = {0x31545153, nv, ni, 0}; fwrite(hdr, 4, 4, f);
  for (auto& v : OV) { int16_t a[3] = {(int16_t)lrint(v.p.x * 30000), (int16_t)lrint(v.p.y * 30000), (int16_t)lrint(v.p.z * 30000)}; fwrite(a, 2, 3, f); }
  for (auto& v : OV) { int16_t a[2] = {(int16_t)lrint(clampf(v.x1, -0.1f, 0.1f) * 300000), (int16_t)lrint(clampf(v.x2, -0.1f, 0.1f) * 300000)}; fwrite(a, 2, 2, f); }
  for (auto& v : OV) { int8_t a[4] = {(int8_t)lrint(v.n.x * 127), (int8_t)lrint(v.n.y * 127), (int8_t)lrint(v.n.z * 127), (int8_t)v.part}; fwrite(a, 1, 4, f); }
  for (auto& v : OV) { uint8_t a = lrint(sat(v.ao) * 255); fwrite(&a, 1, 1, f); }
  for (auto& v : OV) { uint8_t a[4]; for (int i = 0; i < 4; i++) a[i] = v.bi[i]; fwrite(a, 1, 4, f); }
  for (auto& v : OV) { uint8_t a[4]; int s = 0; for (int i = 1; i < 4; i++) { a[i] = lrint(v.bw[i] * 255); s += a[i]; } a[0] = 255 - s; fwrite(a, 1, 4, f); }
  if (nv < 65536) for (auto i : OI) { uint16_t s = i; fwrite(&s, 2, 1, f); } else fwrite(OI.data(), 4, ni, f);
  fclose(f);
  fprintf(stderr, "total %u verts %u tris\n", nv, ni / 3);

  // rig metadata
  FILE* o = fopen(argv[2], "w");
  fprintf(o, "// Generated by tools/bake/squirtle.cpp. Do not edit.\nexport const BONES = [\n");
  for (int i = 0; i < NB; i++) fprintf(o, "  ['%s', %d, %s],\n", BN[i], BP[i], js(BPOS[i]).c_str());
  fprintf(o, "];\n");
  float yaw = 0.53f, pitch = 0.02f;
  V eye = onHead(V(std::sin(yaw) * std::cos(pitch), std::sin(pitch), std::cos(yaw) * std::cos(pitch)));
  V eyeN = norm(mix(grad(headSDF, eye), norm(eye - HC), 0.3f));
  V mouth = onHead(V(0, -0.10f, 0.235f));
  fprintf(o, "export const RIG = {\n  head: %s, headR: %s, eye: %s, eyeN: %s, mouth: %s,\n", js(HC).c_str(), js(HR).c_str(), js(eye).c_str(), js(eyeN).c_str(), js(mouth).c_str());
  fprintf(o, "  shell: %s, shellAB: [%.4f, %.4f], depth: [%.4f, %.4f], rimR: %.4f,\n", js(SC).c_str(), SA, SB, DEPTH_B, DEPTH_F, RIMR);
  fprintf(o, "  armDir: %s, tailBase: %s, curl: [%.4f, %.4f],\n  scutes: [", js(AD).c_str(), js(TB).c_str(), TC_S, TC_H);
  for (int i = 0; i < 7; i++) fprintf(o, "[%.4f, %.4f]%s", SCUTES[i][0], SCUTES[i][1], i < 6 ? ", " : "");
  fprintf(o, "],\n};\n");
  fclose(o);
}
