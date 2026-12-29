// Charmander offline baker: SDF sculpt -> surface nets -> (simplify via charmander.mjs) -> attributes.
// Usage: charmander mesh <dense.bin> | charmander bake <simple.bin> <out.bin>
#include <bits/stdc++.h>
#include <omp.h>
using namespace std;

struct V { float x = 0, y = 0, z = 0; V() {} V(float a, float b, float c) : x(a), y(b), z(c) {} };
static inline V operator+(V a, V b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; }
static inline V operator-(V a, V b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }
static inline V operator*(V a, float s) { return {a.x * s, a.y * s, a.z * s}; }
static inline V operator*(V a, V b) { return {a.x * b.x, a.y * b.y, a.z * b.z}; }
static inline V operator/(V a, V b) { return {a.x / b.x, a.y / b.y, a.z / b.z}; }
static inline float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline V cross(V a, V b) { return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }
static inline float len(V a) { return sqrtf(dot(a, a)); }
static inline V nrm(V a) { float l = len(a); return l > 1e-9f ? a * (1 / l) : V(0, 1, 0); }
static inline float clampf(float v, float a, float b) { return v < a ? a : v > b ? b : v; }
static inline float mixf(float a, float b, float t) { return a + (b - a) * t; }
static inline V mixv(V a, V b, float t) { return a + (b - a) * t; }
static inline float ss(float a, float b, float v) { float t = clampf((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }

static inline float smin(float a, float b, float k) { float h = max(k - fabsf(a - b), 0.f) / k; return min(a, b) - h * h * k * .25f; }
static inline float smax(float a, float b, float k) { return -smin(-a, -b, k); }
static inline float sph(V p, V c, float r) { return len(p - c) - r; }
static inline float ell(V p, V c, V r) {
  V q = p - c; float k0 = len(q / r), k1 = len(q / (r * r));
  return k1 < 1e-6f ? -min(r.x, min(r.y, r.z)) : k0 * (k0 - 1) / k1;
}
static inline V rotX(V p, float a) { float c = cosf(a), s = sinf(a); return {p.x, c * p.y - s * p.z, s * p.y + c * p.z}; }
static inline V rotY(V p, float a) { float c = cosf(a), s = sinf(a); return {c * p.x + s * p.z, p.y, -s * p.x + c * p.z}; }
static inline V rotZ(V p, float a) { float c = cosf(a), s = sinf(a); return {c * p.x - s * p.y, s * p.x + c * p.y, p.z}; }
static inline float ellX(V p, V c, V r, float a) { return ell(rotX(p - c, -a), V(), r); }
static inline float cone(V p, V a, V b, float ra, float rb) {
  V ba = b - a; float l2 = dot(ba, ba), rr = ra - rb, a2 = l2 - rr * rr, il2 = 1 / l2;
  V pa = p - a; float y = dot(pa, ba), z = y - l2; V xv = pa * l2 - ba * y; float x2 = dot(xv, xv);
  float y2 = y * y * l2, z2 = z * z * l2, k = (rr < 0 ? -1.f : 1.f) * rr * rr * x2;
  if ((z < 0 ? -1.f : 1.f) * a2 * z2 > k) return sqrtf(x2 + z2) * il2 - rb;
  if ((y < 0 ? -1.f : 1.f) * a2 * y2 < k) return sqrtf(x2 + y2) * il2 - ra;
  return (sqrtf(x2 * a2 * il2) + y * rr) * il2 - ra;
}

// ---------------- layout ----------------
const V SHOULDER(0.11f, 0.50f, 0.015f), ELBOW(0.215f, 0.465f, 0.035f), WRIST(0.29f, 0.435f, 0.085f);
const V HIP(0.11f, 0.25f, 0.0f), KNEE(0.15f, 0.15f, 0.055f), ANKLE(0.155f, 0.07f, 0.01f);
const V NECK(0, 0.555f, 0.0f), HEAD(0, 0.62f, 0.0f), JAW(0, 0.685f, 0.05f);
const V HIPS(0, 0.26f, 0), SPINE(0, 0.36f, 0.005f), CHEST(0, 0.46f, 0.01f);

// tail control points and radii
const int NT = 8;
const V TP[NT] = {{0, .26f, -.06f}, {0, .205f, -.18f}, {0, .165f, -.30f}, {0, .16f, -.41f}, {0, .19f, -.505f}, {0, .25f, -.575f}, {0, .325f, -.61f}, {0, .40f, -.62f}};
const float TR[NT] = {.13f, .118f, .10f, .082f, .066f, .052f, .040f, .028f};

struct TS { V p, t; float r, u; };
vector<TS> tailS;
V catmull(int i, float t) {
  V p0 = TP[max(i - 1, 0)], p1 = TP[i], p2 = TP[i + 1], p3 = TP[min(i + 2, NT - 1)];
  if (i == 0) p0 = p1 * 2 - p2; if (i + 2 >= NT) p3 = p2 * 2 - p1;
  float t2 = t * t, t3 = t2 * t;
  return (p1 * 2 + (p2 - p0) * t + (p0 * 2 - p1 * 5 + p2 * 4 - p3) * t2 + (p1 * 3 - p0 - p2 * 3 + p3) * t3) * .5f;
}
const int SUB = 6;
void initTail() {
  for (int i = 0; i < NT - 1; i++) for (int j = 0; j < SUB; j++) { float t = j / (float)SUB; tailS.push_back({catmull(i, t), V(), mixf(TR[i], TR[i + 1], t), (i + t) / (NT - 1)}); }
  tailS.push_back({TP[NT - 1], V(), TR[NT - 1], 1});
  int n = tailS.size();
  for (int i = 0; i < n; i++) tailS[i].t = nrm(tailS[min(i + 1, n - 1)].p - tailS[max(i - 1, 0)].p);
}
float tailD(V p) {
  if (p.z > 0.15f) return p.z - 0.1f;
  float d = 1e9;
  for (size_t i = 0; i + 1 < tailS.size(); i++) {
    d = min(d, cone(p, tailS[i].p, tailS[i + 1].p, tailS[i].r, tailS[i + 1].r));
  }
  return d;
}
TS tailAt(V p) {
  float best = 1e9; TS o{};
  for (size_t i = 0; i + 1 < tailS.size(); i++) {
    auto &A = tailS[i], &B = tailS[i + 1]; V ba = B.p - A.p;
    float h = clampf(dot(p - A.p, ba) / dot(ba, ba), 0, 1);
    V c = A.p + ba * h; float r = mixf(A.r, B.r, h), d = len(p - c) - r;
    if (d < best) { best = d; o = {c, nrm(mixv(A.t, B.t, h)), r, mixf(A.u, B.u, h)}; }
  }
  return o;
}

// hand frame
V handDir() { return nrm(WRIST - ELBOW); }
V handSide() { return nrm(cross(handDir(), V(0, 1, 0))); } // across palm
V handUp() { return nrm(cross(handSide(), handDir())); }
V fingerBase(int k) { return WRIST + handDir() * 0.03f + handSide() * (k * 0.017f); }
V fingerDir(int k) { return nrm(handDir() + handSide() * (k * 0.42f) - handUp() * 0.12f); }
V fingerTip(int k) { return fingerBase(k) + fingerDir(k) * 0.034f; }

const float FOOTYAW = 0.18f;
V footC() { return V(0.158f, 0.048f, 0.055f); }
V footW(V l) { return footC() + rotY(l, FOOTYAW); }
V toeBase(int k) { return footW(V(k * 0.03f, -0.012f, 0.04f)); }
V toeDir(int k) { return nrm(rotY(V(k * 0.3f, -0.05f, 1), FOOTYAW)); }
V toeTip(int k) { return toeBase(k) + toeDir(k) * (k ? 0.062f : 0.072f); }

// ---------------- sculpt ----------------
float headD(V p) { // p.x >= 0
  if (p.y < 0.42f) return 0.6f - p.y;
  V q = p - V(0, 0.80f, -0.01f);
  float taper = 1 + 0.05f * clampf(-q.y / 0.2f, -1, 1);
  float d = ell(V(q.x / taper, q.y, q.z), V(), V(0.197f, 0.198f, 0.195f));
  // cheeks
  d = smin(d, ell(p, V(0.06f, 0.71f, 0.04f), V(0.135f, 0.105f, 0.15f)), 0.07f);
  // muzzle
  d = smin(d, ellX(p, V(0, 0.712f, 0.145f), V(0.125f, 0.095f, 0.125f), 0.10f), 0.075f);
  // forehead slope
  d = smin(d, ellX(p, V(0, 0.78f, 0.12f), V(0.08f, 0.07f, 0.095f), 0.55f), 0.07f);
  // chin
  d = smin(d, ell(p, V(0, 0.662f, 0.12f), V(0.105f, 0.058f, 0.122f)), 0.05f);
  return d;
}
float torsoD(V p) {
  float d = ell(p, V(0, 0.31f, 0.01f), V(0.19f, 0.18f, 0.175f));
  d = smin(d, ell(p, V(0, 0.45f, 0.01f), V(0.135f, 0.15f, 0.128f)), 0.09f);
  d = smin(d, ell(p, V(0, 0.29f, 0.055f), V(0.16f, 0.145f, 0.15f)), 0.06f);
  d = smin(d, cone(p, V(0, 0.50f, 0.0f), V(0, 0.67f, 0.0f), 0.12f, 0.128f), 0.06f);
  d = smin(d, ell(p, V(0, 0.585f, 0.05f), V(0.09f, 0.07f, 0.09f)), 0.05f); // throat
  return d;
}
float armD(V p) {
  if (p.y < 0.25f || p.y > 0.7f || p.z < -0.2f) return 0.2f;
  float d = cone(p, SHOULDER, ELBOW, 0.055f, 0.045f);
  d = smin(d, cone(p, ELBOW, WRIST, 0.045f, 0.038f), 0.02f);
  V hc = WRIST + handDir() * 0.022f;
  if (len(p - hc) < 0.15f) {
    V q = p - hc; V l(dot(q, handSide()), dot(q, handUp()), dot(q, handDir()));
    d = smin(d, ell(l, V(), V(0.045f, 0.033f, 0.042f)), 0.02f);
    for (int k = -1; k <= 1; k++) d = smin(d, cone(p, fingerBase(k), fingerTip(k), 0.018f, 0.014f), 0.008f);
  }
  return d;
}
float legD(V p) {
  if (p.y > 0.5f || p.z < -0.3f) return 0.2f;
  V q = rotX(p - V(0.138f, 0.195f, 0.025f), 0.4f);
  float d = ell(q, V(), V(0.088f, 0.11f, 0.105f));
  d = smin(d, cone(p, KNEE, ANKLE, 0.068f, 0.058f), 0.04f);
  V l = rotY(p - footC(), -FOOTYAW);
  d = smin(d, ell(l, V(), V(0.07f, 0.055f, 0.095f)), 0.035f);
  for (int k = -1; k <= 1; k++) d = smin(d, cone(p, toeBase(k), toeTip(k), 0.027f, 0.022f), 0.012f);
  return d;
}
float bodyD(V p) { // core without limbs
  V m(fabsf(p.x), p.y, p.z);
  float d = smin(torsoD(m), headD(m), 0.07f);
  return smin(d, tailD(p), 0.07f);
}
float sdf(V p) {
  V m(fabsf(p.x), p.y, p.z);
  float d = bodyD(p);
  d = smin(d, armD(m), 0.03f);
  d = smin(d, legD(m), 0.035f);
  d = smax(d, -p.y + 0.002f, 0.012f);
  return d;
}
V grad(V p, float e = 0.002f) {
  return nrm(V(sdf(p + V(e, 0, 0)) - sdf(p - V(e, 0, 0)), sdf(p + V(0, e, 0)) - sdf(p - V(0, e, 0)), sdf(p + V(0, 0, e)) - sdf(p - V(0, 0, e))));
}

// ---------------- face layout (mirrored in GLSL from header) ----------------
// mouth height as a function of angle around a vertical axis inside the head
const float MCZ = 0.08f, MY0 = 0.674f, MSMILE = 0.030f, MEND = 1.18f;
float mouthA(V p) { return atan2f(fabsf(p.x), p.z - MCZ); }
float mouthY(float a) { float t = clampf(a / MEND, 0, 1.3f); return MY0 + MSMILE * t * t; }

// ---------------- IO ----------------
template <class T> void wr(FILE *f, const T &v) { fwrite(&v, sizeof(T), 1, f); }
template <class T> void wv(FILE *f, const vector<T> &v) { fwrite(v.data(), sizeof(T), v.size(), f); }

void doMesh(const char *out) {
  const float h = 0.0036f;
  V lo(-0.42f, -0.02f, -0.70f), hi(0.42f, 1.03f, 0.32f);
  int nx = (hi.x - lo.x) / h + 1, ny = (hi.y - lo.y) / h + 1, nz = (hi.z - lo.z) / h + 1;
  vector<float> g((size_t)nx * ny * nz);
  auto I = [&](int x, int y, int z) { return ((size_t)z * ny + y) * nx + x; };
  auto P = [&](int x, int y, int z) { return lo + V(x * h, y * h, z * h); };
  const int B = 8;
#pragma omp parallel for schedule(dynamic)
  for (int bz = 0; bz < nz; bz += B) for (int by = 0; by < ny; by += B) for (int bx = 0; bx < nx; bx += B) {
    float c = sdf(P(bx + B / 2, by + B / 2, bz + B / 2));
    bool far = fabsf(c) > h * B * 1.6f;
    for (int z = bz; z < min(nz, bz + B); z++) for (int y = by; y < min(ny, by + B); y++) for (int x = bx; x < min(nx, bx + B); x++)
      g[I(x, y, z)] = far ? c : sdf(P(x, y, z));
  }
  vector<int> cell(g.size(), -1); vector<V> vs; vector<uint32_t> is;
  for (int z = 0; z < nz - 1; z++) for (int y = 0; y < ny - 1; y++) for (int x = 0; x < nx - 1; x++) {
    float c[8]; int mask = 0;
    for (int i = 0; i < 8; i++) { c[i] = g[I(x + (i & 1), y + ((i >> 1) & 1), z + ((i >> 2) & 1))]; if (c[i] < 0) mask |= 1 << i; }
    if (mask == 0 || mask == 255) continue;
    V acc; int n = 0;
    for (int i = 0; i < 8; i++) for (int a = 1; a < 8; a <<= 1) if (!(i & a)) {
      int j = i | a; if ((c[i] < 0) == (c[j] < 0)) continue;
      float t = c[i] / (c[i] - c[j]);
      V A(i & 1, (i >> 1) & 1, (i >> 2) & 1), Bv(j & 1, (j >> 1) & 1, (j >> 2) & 1);
      acc = acc + mixv(A, Bv, t); n++;
    }
    cell[I(x, y, z)] = vs.size(); vs.push_back(P(x, y, z) + acc * (h / n));
  }
  int st[3] = {1, nx, nx * ny};
  for (int z = 1; z < nz - 1; z++) for (int y = 1; y < ny - 1; y++) for (int x = 1; x < nx - 1; x++) {
    size_t i = I(x, y, z);
    for (int a = 0; a < 3; a++) {
      float c0 = g[i], c1 = g[i + st[a]];
      if ((c0 < 0) == (c1 < 0)) continue;
      int u = st[(a + 1) % 3], v = st[(a + 2) % 3];
      uint32_t q[4] = {(uint32_t)cell[i - u - v], (uint32_t)cell[i - v], (uint32_t)cell[i], (uint32_t)cell[i - u]};
      if (c0 >= 0) swap(q[1], q[3]);
      if (len(vs[q[0]] - vs[q[2]]) < len(vs[q[1]] - vs[q[3]])) is.insert(is.end(), {q[0], q[1], q[2], q[0], q[2], q[3]});
      else is.insert(is.end(), {q[0], q[1], q[3], q[1], q[2], q[3]});
    }
  }
  // relax + project
  vector<vector<int>> adj(vs.size());
  for (size_t i = 0; i < is.size(); i += 3) for (int k = 0; k < 3; k++) adj[is[i + k]].push_back(is[i + (k + 1) % 3]);
  for (int it = 0; it < 3; it++) {
    vector<V> nv(vs.size());
#pragma omp parallel for
    for (size_t i = 0; i < vs.size(); i++) {
      V a; for (int j : adj[i]) a = a + vs[j];
      V p = adj[i].empty() ? vs[i] : mixv(vs[i], a * (1.f / adj[i].size()), .5f);
      for (int k = 0; k < 2; k++) p = p - grad(p) * clampf(sdf(p), -h, h);
      nv[i] = p;
    }
    vs.swap(nv);
  }
  FILE *f = fopen(out, "wb"); uint32_t a = vs.size(), b = is.size(); wr(f, a); wr(f, b); wv(f, vs); wv(f, is); fclose(f);
  fprintf(stderr, "dense: %u verts %u tris\n", a, b / 3);
}

// ---------------- skeleton ----------------
struct Bone { string n; int par; V p; };
vector<Bone> bones; map<string, int> bi;
int addB(string n, string par, V p) { bi[n] = bones.size(); bones.push_back({n, par.empty() ? -1 : bi[par], p}); return bones.size() - 1; }
V mir(V p) { return V(-p.x, p.y, p.z); }
void initBones() {
  addB("root", "", V()); addB("hips", "root", HIPS); addB("spine", "hips", SPINE); addB("chest", "spine", CHEST);
  addB("neck", "chest", NECK); addB("head", "neck", HEAD); addB("jaw", "head", JAW);
  for (int s = 0; s < 2; s++) {
    string S = s ? "R" : "L"; auto M = [&](V p) { return s ? mir(p) : p; };
    addB("arm" + S, "chest", M(SHOULDER)); addB("fore" + S, "arm" + S, M(ELBOW)); addB("hand" + S, "fore" + S, M(WRIST));
    addB("thigh" + S, "hips", M(HIP)); addB("shin" + S, "thigh" + S, M(KNEE)); addB("foot" + S, "shin" + S, M(ANKLE));
  }
  for (int i = 0; i < NT - 1; i++) addB("tail" + to_string(i), i ? "tail" + to_string(i - 1) : "hips", TP[i]);
}

struct Vert { V p, n; float ao = 1, kind = 0, a = 0, b = 0; vector<float> w; };

float segT(V p, V a, V b) { V ba = b - a; return dot(p - a, ba) / dot(ba, ba); }

// jaw influence: 1 on the lower jaw
const float MB = 0.006f;
float jawW(V p) {
  float a = mouthA(p), s = p.y - mouthY(a);
  float open = 1 - ss(MEND * 0.9f, MEND * 1.1f, a);
  float band = mixf(0.025f, MB, open);
  float below = clampf(0.5f - s / (2 * band), 0, 1);
  float front = 1 - ss(MEND * 0.3f, MEND * 0.93f, a);
  float low = max(ss(0.55f, 0.63f, p.y), ss(0.13f, 0.2f, p.z) * ss(0.5f, 0.56f, p.y));
  return below * front * low;
}

void weights(Vert &v) {
  v.w.assign(bones.size(), 0);
  V p = v.p, m(fabsf(p.x), p.y, p.z); string S = p.x < 0 ? "R" : "L";
  float dT = torsoD(m), dH = headD(m), dTl = tailD(p), dA = armD(m), dL = legD(m);
  float dCore = min(min(dT, dH), dTl);
  float wa = ss(-0.015f, 0.015f, dCore - dA) * ss(0.0f, 0.35f, segT(m, SHOULDER, ELBOW) + 0.1f) * (1 - ss(0.03f, 0.06f, dA));
  float wl = ss(-0.03f, 0.03f, dCore - dL) * (1 - ss(0.03f, 0.07f, dL));
  wl = max(wl, (1 - ss(0.10f, 0.16f, p.y)) * (1 - ss(0.0f, 0.03f, dL)));
  float wc = max(0.f, 1 - wa - wl);
  // core
  float wt = ss(-0.03f, 0.04f, min(dT, dH) - dTl) * ss(-0.06f, -0.16f, p.z);
  float wh = ss(-0.02f, 0.03f, dT - dH);
  wh = max(wh, ss(0.60f, 0.68f, p.y));
  float wcore = wc * (1 - wt);
  float wHead = wcore * wh, wTorso = wcore * (1 - wh);
  float jw = jawW(p);
  v.w[bi["jaw"]] += wHead * jw; v.w[bi["head"]] += wHead * (1 - jw);
  // torso chain
  float y = p.y;
  float t1 = ss(0.27f, 0.40f, y), t2 = ss(0.38f, 0.50f, y), t3 = ss(0.52f, 0.62f, y);
  v.w[bi["hips"]] += wTorso * (1 - t1);
  v.w[bi["spine"]] += wTorso * t1 * (1 - t2);
  v.w[bi["chest"]] += wTorso * t2 * (1 - t3);
  v.w[bi["neck"]] += wTorso * t3;
  if (wa > 0) {
    float e = ss(0.7f, 1.3f, segT(m, SHOULDER, ELBOW)), hnd = ss(0.8f, 1.15f, segT(m, ELBOW, WRIST));
    v.w[bi["arm" + S]] += wa * (1 - e); v.w[bi["fore" + S]] += wa * e * (1 - hnd); v.w[bi["hand" + S]] += wa * e * hnd;
  }
  if (wl > 0) {
    float k = (1 - ss(0.11f, 0.19f, p.y)) * ss(0.04f, 0.09f, m.x), f = 1 - ss(0.05f, 0.11f, p.y);
    f = max(f, ss(0.07f, 0.12f, p.z) * (1 - ss(0.09f, 0.13f, p.y)));
    k = max(k, f);
    v.w[bi["thigh" + S]] += wl * (1 - k); v.w[bi["shin" + S]] += wl * k * (1 - f); v.w[bi["foot" + S]] += wl * k * f;
  }
  if (wt > 0) {
    TS t = tailAt(p); float u = t.u * (NT - 1) - 0.5f; // bone centers
    int i0 = (int)floorf(u); float fr = u - i0;
    auto add = [&](int i, float w) { if (i < 0) v.w[bi["hips"]] += w; else v.w[bi["tail" + to_string(min(i, NT - 2))]] += w; };
    add(i0, wc * wt * (1 - fr)); add(i0 + 1, wc * wt * fr);
  }
}

float bakeAO(V p, V n) {
  // cosine-ish hemisphere of rays against the SDF plus a ground plane
  V t = nrm(cross(n, fabsf(n.y) < .9f ? V(0, 1, 0) : V(1, 0, 0))), b = cross(n, t);
  const int N = 24; float occ = 0;
  for (int i = 0; i < N; i++) {
    float r = sqrtf((i + .5f) / N), a = i * 2.39996f;
    V d = nrm(t * (r * cosf(a)) + b * (r * sinf(a)) + n * sqrtf(1 - r * r));
    float s = 0.006f, hit = 0;
    for (int k = 0; k < 20 && s < 0.22f; k++) {
      V q = p + n * 0.003f + d * s; float dd = min(sdf(q), q.y + 0.01f);
      if (dd < 0.0015f) { hit = 1 - s / 0.22f; break; }
      s += max(dd, 0.004f);
    }
    occ += hit;
  }
  return 1 - occ / N;
}

// Split every triangle crossing iso 0 of field f inside region.
template <class F, class R> void splitIso(vector<V> &vs, vector<uint32_t> &is, F f, R region) {
  vector<float> val(vs.size());
  for (size_t i = 0; i < vs.size(); i++) { val[i] = f(vs[i]); if (fabsf(val[i]) < 1e-5f) val[i] = 1e-5f; }
  map<pair<uint32_t, uint32_t>, uint32_t> cut;
  // mark edges to cut: any edge of a crossing triangle in region
  set<pair<uint32_t, uint32_t>> want;
  auto key = [](uint32_t a, uint32_t b) { return make_pair(min(a, b), max(a, b)); };
  for (size_t i = 0; i < is.size(); i += 3) {
    V c = (vs[is[i]] + vs[is[i + 1]] + vs[is[i + 2]]) * (1 / 3.f);
    if (!region(c)) continue;
    for (int k = 0; k < 3; k++) { uint32_t a = is[i + k], b = is[i + (k + 1) % 3]; if ((val[a] < 0) != (val[b] < 0)) want.insert(key(a, b)); }
  }
  auto mid = [&](uint32_t a, uint32_t b) {
    auto k = key(a, b); auto it = cut.find(k); if (it != cut.end()) return it->second;
    float t = clampf(val[a] / (val[a] - val[b]), 0.02f, 0.98f);
    V p = mixv(vs[a], vs[b], t); p = p - grad(p) * clampf(sdf(p), -0.003f, 0.003f);
    uint32_t id = vs.size(); vs.push_back(p); val.push_back(0); cut[k] = id; return id;
  };
  vector<uint32_t> out;
  for (size_t i = 0; i < is.size(); i += 3) {
    uint32_t t[3] = {is[i], is[i + 1], is[i + 2]};
    bool c[3]; int n = 0;
    for (int k = 0; k < 3; k++) { c[k] = want.count(key(t[k], t[(k + 1) % 3])); n += c[k]; }
    if (n == 0) { out.insert(out.end(), {t[0], t[1], t[2]}); continue; }
    if (n == 2) {
      int k = 0; while (!(c[k] && c[(k + 2) % 3])) k++;
      uint32_t a = t[k], b = t[(k + 1) % 3], d = t[(k + 2) % 3], ab = mid(a, b), ad = mid(a, d);
      out.insert(out.end(), {a, ab, ad, ab, b, d, ab, d, ad});
    } else {
      int k = 0; while (!c[k]) k++;
      uint32_t a = t[k], b = t[(k + 1) % 3], d = t[(k + 2) % 3], ab = mid(a, b);
      out.insert(out.end(), {a, ab, d, ab, b, d});
    }
  }
  is.swap(out);
}

string js(V v) { char b[96]; snprintf(b, 96, "[%.5f,%.5f,%.5f]", v.x, v.y, v.z); return b; }

V surf(V from, V dir) { // march outward from inside to the surface
  dir = nrm(dir); float t = 0; for (int i = 0; i < 400; i++) { float d = sdf(from + dir * t); if (d > 0) break; t += max(-d * .7f, 0.0005f); }
  return from + dir * t;
}

void doBake(const char *in, const char *out) {
  initBones();
  FILE *f = fopen(in, "rb"); uint32_t nv, ni; if (fread(&nv, 4, 1, f) + fread(&ni, 4, 1, f) != 2) exit(1);
  vector<V> vs(nv); vector<uint32_t> is(ni);
  if (fread(vs.data(), 12, nv, f) != nv || fread(is.data(), 4, ni, f) != ni) exit(1); fclose(f);

  auto inMouth = [&](V c) { return c.y > 0.62f && c.y < 0.8f && mouthA(c) < MEND * 1.15f && c.z > -0.02f; };
  splitIso(vs, is, [&](V p) { return p.y - mouthY(mouthA(p)) - MB; }, inMouth);
  splitIso(vs, is, [&](V p) { return p.y - mouthY(mouthA(p)) + MB; }, inMouth);
  for (float o : {-0.5f, 0.f, 0.5f}) splitIso(vs, is, [&](V p) { return p.y - mouthY(mouthA(p)) + MB * o; }, inMouth);

  vector<Vert> V_(vs.size());
#pragma omp parallel for schedule(dynamic, 64)
  for (size_t i = 0; i < vs.size(); i++) { V_[i].p = vs[i]; V_[i].n = grad(vs[i], 0.004f); V_[i].ao = bakeAO(vs[i], V_[i].n); }
  for (auto &v : V_) weights(v);

  vector<vector<int>> adj(vs.size());
  for (size_t i = 0; i < is.size(); i += 3) for (int k = 0; k < 3; k++) { adj[is[i + k]].push_back(is[i + (k + 1) % 3]); adj[is[i + (k + 1) % 3]].push_back(is[i + k]); }
  int nb = bones.size(), jb = bi["jaw"], hb = bi["head"];
  for (int it = 0; it < 12; it++) {
    vector<vector<float>> nw(vs.size(), vector<float>(nb)); vector<float> na(vs.size());
#pragma omp parallel for
    for (size_t i = 0; i < vs.size(); i++) {
      float ao = 0; for (int j : adj[i]) { ao += V_[j].ao; for (int b = 0; b < nb; b++) nw[i][b] += V_[j].w[b]; }
      float inv = 1.f / max<size_t>(1, adj[i].size());
      for (int b = 0; b < nb; b++) nw[i][b] = mixf(V_[i].w[b], nw[i][b] * inv, .5f);
      // keep the jaw split crisp
      float tot = nw[i][jb] + nw[i][hb], jw = jawW(V_[i].p); nw[i][jb] = tot * jw; nw[i][hb] = tot * (1 - jw);
      na[i] = it < 2 ? mixf(V_[i].ao, ao * inv, .5f) : V_[i].ao;
    }
    for (size_t i = 0; i < vs.size(); i++) { V_[i].w.swap(nw[i]); V_[i].ao = na[i]; }
  }

  // claws: kind 1
  auto claw = [&](V base, V dir, V down, float L, float r, int bone, float sharp = 0.6f, float bend = 0.28f) {
    dir = nrm(dir); V side = nrm(cross(dir, down)); V up = cross(side, dir);
    const int R = 10, S = 6; uint32_t o = V_.size();
    auto C = [&](float t) { return base + dir * (L * t) - up * (L * bend * t * t); };
    for (int s = 0; s <= S; s++) {
      float t = s / (float)S; V c = C(t); V tg = nrm(C(min(1.f, t + .05f)) - C(max(0.f, t - .05f)));
      V u2 = nrm(cross(side, tg)); float rad = r * powf(max(0.f, 1 - t), sharp) * (1 + 0.25f * t);
      for (int k = 0; k < R; k++) {
        float a = k * 6.2831853f / R; V rd = side * cosf(a) + u2 * sinf(a);
        Vert v; v.p = c + rd * rad; v.n = nrm(rd + tg * (0.35f + t)); v.kind = 1; v.a = t; v.ao = mixf(0.7f, 1, ss(0, .5f, t));
        v.w.assign(nb, 0); v.w[bone] = 1; V_.push_back(v);
      }
    }
    for (int s = 0; s < S; s++) for (int k = 0; k < R; k++) {
      uint32_t a = o + s * R + k, b = o + s * R + (k + 1) % R, c = a + R, d = b + R;
      is.insert(is.end(), {a, b, c, b, d, c});
    }
  };
  for (int s = 0; s < 2; s++) {
    string S = s ? "R" : "L"; auto M = [&](V p) { return s ? mir(p) : p; };
    for (int k = -1; k <= 1; k++) {
      claw(M(fingerTip(k) + fingerDir(k) * 0.002f), M(fingerDir(k)), M(handUp() * -1), 0.03f, 0.0115f, bi["hand" + S]);
      claw(M(toeTip(k) + toeDir(k) * 0.008f + V(0, 0.002f, 0)), M(toeDir(k)), V(0, -1, 0), 0.036f, 0.0165f, bi["foot" + S]);
    }
  }
  for (int s = 0; s < 2; s++) {
    float a = 0.56f; V dir(sinf(a) * (s ? -1 : 1), 0, cosf(a));
    V sp = surf(V(0, mouthY(a) + MB, MCZ), dir);
    V n = grad(sp, 0.005f); n.y = 0; n = nrm(n);
    size_t o = V_.size();
    claw(sp - n * 0.0045f + V(0, 0.002f, 0), nrm(V(0, -1, 0) + n * 0.16f), n * -1, 0.027f, 0.0115f, bi["head"], 0.9f, 0.05f);
    V side = nrm(cross(n, V(0, 1, 0)));
    for (size_t i = o; i < V_.size(); i++) { V d = V_[i].p - sp; V_[i].p = V_[i].p - n * (dot(d, n) * 0.45f) + side * (dot(d, side) * 0.1f); V_[i].ao = 1; }
  }
  // fix winding of claws using normals
  for (size_t i = 0; i < is.size(); i += 3) {
    if (V_[is[i]].kind < .5f) continue;
    V fn = cross(V_[is[i + 1]].p - V_[is[i]].p, V_[is[i + 2]].p - V_[is[i]].p);
    if (dot(fn, V_[is[i]].n + V_[is[i + 1]].n + V_[is[i + 2]].n) < 0) swap(is[i + 1], is[i + 2]);
  }

  // landmarks
  V hc(0, 0.785f, 0.02f);
  float eyaw = 0.63f, epit = 0.02f;
  V eye = surf(hc, V(sinf(eyaw) * cosf(epit), sinf(epit), cosf(eyaw) * cosf(epit)));
  V eyeN = nrm(mixv(grad(eye, 0.01f), nrm(eye - hc), 0.4f));
  V nos = surf(V(0, 0.715f, 0.13f), V(0.28f, 0.42f, 1));

  ostringstream J;
  J << "{\"nv\":" << V_.size() << ",\"ni\":" << is.size() << ",\"bones\":[";
  for (int i = 0; i < nb; i++) J << (i ? "," : "") << "[\"" << bones[i].n << "\"," << bones[i].par << "," << js(bones[i].p) << "]";
  J << "],\"tail\":[";
  for (int i = 0; i < NT; i++) J << (i ? "," : "") << "[" << TP[i].x << "," << TP[i].y << "," << TP[i].z << "," << TR[i] << "]";
  J << "],\"tailS\":[";
  for (size_t i = 0; i < tailS.size(); i += 3) { auto &t = tailS[i]; J << (i ? "," : "") << "[" << t.p.y << "," << t.p.z << "," << t.r << "," << t.u << "," << t.t.y << "," << t.t.z << "]"; }
  J << "],\"eye\":" << js(eye) << ",\"eyeN\":" << js(eyeN) << ",\"nose\":" << js(nos) << ",\"noseN\":" << js(grad(nos, .005f));
  J << ",\"mouth\":[" << MCZ << "," << MY0 << "," << MSMILE << "," << MEND << "," << MB << "]";
  V mp = surf(V(0, MY0, MCZ), V(0, 0, 1));
  J << ",\"mouthP\":" << js(mp) << "}";
  string hdr = J.str(); while (hdr.size() % 4) hdr += ' ';

  // layout: u32 hdrLen, hdr, pos i16x3, nrm i8x4(w=ao), attr u8x4, skinIdx u8x4, skinW u8x4, idx u16
  size_t N = V_.size(); if (N > 65535) { fprintf(stderr, "too many verts\n"); exit(1); }
  FILE *o = fopen(out, "wb"); uint32_t hl = hdr.size(); wr(o, hl); fwrite(hdr.data(), 1, hl, o);
  // auxiliary paint field: negative on the legs
  vector<float> legF(N, .2f);
  for (size_t i = 0; i < vs.size(); i++) {
    V p = vs[i], m(fabsf(p.x), p.y, p.z);
    legF[i] = clampf(legD(m) - min(torsoD(m), tailD(p)), -.12f, .12f);
  }
  vector<int16_t> P(N * 3); vector<int8_t> Nn(N * 4); vector<uint8_t> A(N * 4), SI(N * 4), SW(N * 4);
  for (size_t i = 0; i < N; i++) {
    auto &v = V_[i];
    P[i * 3] = lroundf(v.p.x * 32000); P[i * 3 + 1] = lroundf(v.p.y * 32000); P[i * 3 + 2] = lroundf(v.p.z * 32000);
    Nn[i * 4] = lroundf(v.n.x * 127); Nn[i * 4 + 1] = lroundf(v.n.y * 127); Nn[i * 4 + 2] = lroundf(v.n.z * 127); Nn[i * 4 + 3] = lroundf(clampf(v.ao, 0, 1) * 127);
    // limb mask for paint exclusion
    V m(fabsf(v.p.x), v.p.y, v.p.z);
    float limb = 0;
    for (int b = 0; b < nb; b++) { auto &n = bones[b].n; if (n.rfind("arm", 0) == 0 || n.rfind("fore", 0) == 0 || n.rfind("hand", 0) == 0) limb += v.w[b]; }
    A[i * 4] = v.kind * 100; A[i * 4 + 1] = lroundf(clampf(v.a, 0, 1) * 255); A[i * 4 + 2] = lroundf(clampf(limb, 0, 1) * 200); A[i * 4 + 3] = lroundf(clampf(legF[i] * 4 + .5f, 0, 1) * 255);
    vector<pair<float, int>> ws; for (int b = 0; b < nb; b++) if (v.w[b] > 1e-4f) ws.push_back({-v.w[b], b});
    sort(ws.begin(), ws.end()); if (ws.empty()) ws.push_back({-1, 1}); ws.resize(min<size_t>(4, ws.size()));
    float tot = 0; for (auto &w : ws) tot -= w.first;
    int acc = 0; for (size_t k = 0; k < ws.size(); k++) { SI[i * 4 + k] = ws[k].second; SW[i * 4 + k] = lroundf(-ws[k].first / tot * 255); acc += SW[i * 4 + k]; }
    SW[i * 4] += 255 - acc;
  }
  if (P.size() % 2) P.push_back(0);
  vector<uint16_t> I(is.begin(), is.end());
  wv(o, P); wv(o, Nn); wv(o, A); wv(o, SI); wv(o, SW); wv(o, I); fclose(o);
  fprintf(stderr, "baked: %zu verts %zu tris\n", N, is.size() / 3);
}

int main(int c, char **a) {
  initTail();
  if (c > 2 && string(a[1]) == "mesh") doMesh(a[2]);
  else if (c > 3 && string(a[1]) == "bake") doBake(a[2], a[3]);
  else { fprintf(stderr, "usage\n"); return 1; }
}
