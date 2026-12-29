// Minimal SDF meshing toolkit for the Squirtle baker: vec3, SDF ops, surface nets, QEM decimation.
#pragma once
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <vector>
#include <array>
#include <queue>
#include <functional>
#include <algorithm>
#include <string>
#include <unordered_map>

struct V {
  float x = 0, y = 0, z = 0;
  V() {}
  V(float a, float b, float c) : x(a), y(b), z(c) {}
  float operator[](int i) const { return i == 0 ? x : i == 1 ? y : z; }
};
inline V operator+(V a, V b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; }
inline V operator-(V a, V b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }
inline V operator*(V a, float s) { return {a.x * s, a.y * s, a.z * s}; }
inline V operator*(V a, V b) { return {a.x * b.x, a.y * b.y, a.z * b.z}; }
inline V operator/(V a, V b) { return {a.x / b.x, a.y / b.y, a.z / b.z}; }
inline V operator/(V a, float s) { return a * (1 / s); }
inline float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
inline V cross(V a, V b) { return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }
inline float len(V a) { return std::sqrt(dot(a, a)); }
inline V norm(V a) { float l = len(a); return l > 1e-12f ? a / l : V(0, 1, 0); }
inline V mix(V a, V b, float t) { return a + (b - a) * t; }
inline float mix(float a, float b, float t) { return a + (b - a) * t; }
inline float sat(float v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
inline float clampf(float v, float a, float b) { return v < a ? a : v > b ? b : v; }
inline float sstep(float a, float b, float v) { float t = sat((v - a) / (b - a)); return t * t * (3 - 2 * t); }
inline float len2(float x, float y) { return std::sqrt(x * x + y * y); }
inline V mirror(V p) { p.x = std::fabs(p.x); return p; }

inline float smin(float a, float b, float k) { float h = std::max(k - std::fabs(a - b), 0.f) / k; return std::min(a, b) - h * h * k * 0.25f; }
inline float smax(float a, float b, float k) { return -smin(-a, -b, k); }
inline float sdEll(V p, V r) { float k0 = len(p / r), k1 = len(p / (r * r)); return k1 < 1e-9f ? -std::min(r.x, std::min(r.y, r.z)) : k0 * (k0 - 1) / k1; }
inline float sdSph(V p, float r) { return len(p) - r; }
inline float segT(V p, V a, V b) { V ab = b - a; return sat(dot(p - a, ab) / dot(ab, ab)); }
inline float sdCap(V p, V a, V b, float ra, float rb) { float t = segT(p, a, b); return len(p - mix(a, b, t)) - mix(ra, rb, t); }
// Exact round cone (iq)
inline float sdCone(V p, V a, V b, float r1, float r2) {
  V ba = b - a; float l2 = dot(ba, ba), rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2;
  V pa = p - a; float y = dot(pa, ba), z = y - l2; V xv = pa * l2 - ba * y; float x2 = dot(xv, xv);
  float y2 = y * y * l2, z2 = z * z * l2, k = (rr < 0 ? -1.f : 1.f) * rr * rr * x2;
  if ((z < 0 ? -1.f : 1.f) * a2 * z2 > k) return std::sqrt(x2 + z2) * il2 - r2;
  if ((y < 0 ? -1.f : 1.f) * a2 * y2 < k) return std::sqrt(x2 + y2) * il2 - r1;
  return (std::sqrt(x2 * a2 * il2) + y * rr) * il2 - r1;
}

typedef std::function<float(V)> SDF;
inline V grad(const SDF& f, V p, float e = 0.0015f) {
  return norm({f(p + V(e, 0, 0)) - f(p - V(e, 0, 0)), f(p + V(0, e, 0)) - f(p - V(0, e, 0)), f(p + V(0, 0, e)) - f(p - V(0, 0, e))});
}
inline V project(const SDF& f, V p, int it = 3) {
  for (int i = 0; i < it; i++) { float d = f(p); if (std::fabs(d) < 1e-5f) break; p = p - grad(f, p) * d; }
  return p;
}

struct Mesh { std::vector<V> v; std::vector<std::array<int, 3>> t; };

inline Mesh surfaceNets(const SDF& f, V lo, V hi, float h) {
  int nx = (int)std::ceil((hi.x - lo.x) / h) + 1, ny = (int)std::ceil((hi.y - lo.y) / h) + 1, nz = (int)std::ceil((hi.z - lo.z) / h) + 1;
  std::vector<float> g((size_t)nx * ny * nz);
  auto I = [&](int i, int j, int k) { return ((size_t)k * ny + j) * nx + i; };
  auto P = [&](int i, int j, int k) { return V(lo.x + i * h, lo.y + j * h, lo.z + k * h); };
  // coarse-to-fine sampling
  const int B = 4;
#pragma omp parallel for schedule(dynamic)
  for (int bk = 0; bk < nz; bk += B) for (int bj = 0; bj < ny; bj += B) for (int bi = 0; bi < nx; bi += B) {
    float c = f(P(bi, bj, bk) + V(1.5f * h, 1.5f * h, 1.5f * h));
    bool far = std::fabs(c) > h * 8;
    for (int k = bk; k < std::min(nz, bk + B); k++) for (int j = bj; j < std::min(ny, bj + B); j++) for (int i = bi; i < std::min(nx, bi + B); i++) {
      float d = far ? c : f(P(i, j, k));
      if (i == 0 || j == 0 || k == 0 || i == nx - 1 || j == ny - 1 || k == nz - 1) d = std::max(d, 1e-4f);
      g[I(i, j, k)] = d == 0 ? 1e-7f : d;
    }
  }
  std::vector<int> cell(g.size(), -1);
  Mesh m;
  static const int E[12][2] = {{0,1},{2,3},{4,5},{6,7},{0,2},{1,3},{4,6},{5,7},{0,4},{1,5},{2,6},{3,7}};
  for (int k = 0; k < nz - 1; k++) for (int j = 0; j < ny - 1; j++) for (int i = 0; i < nx - 1; i++) {
    float c[8]; int mask = 0;
    for (int n = 0; n < 8; n++) { c[n] = g[I(i + (n & 1), j + ((n >> 1) & 1), k + (n >> 2))]; if (c[n] < 0) mask |= 1 << n; }
    if (mask == 0 || mask == 255) continue;
    V s; int cnt = 0;
    for (auto& e : E) {
      float a = c[e[0]], b = c[e[1]]; if ((a < 0) == (b < 0)) continue;
      float t = a / (a - b);
      V pa(e[0] & 1, (e[0] >> 1) & 1, e[0] >> 2), pb(e[1] & 1, (e[1] >> 1) & 1, e[1] >> 2);
      s = s + mix(pa, pb, t); cnt++;
    }
    cell[I(i, j, k)] = m.v.size(); m.v.push_back(P(i, j, k) + s * (h / cnt));
  }
  auto quad = [&](int a, int b, int c, int d, bool flip) {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) std::swap(b, d);
    m.t.push_back({a, b, c}); m.t.push_back({a, c, d});
  };
  for (int k = 1; k < nz - 1; k++) for (int j = 1; j < ny - 1; j++) for (int i = 1; i < nx - 1; i++) {
    bool in = g[I(i, j, k)] < 0;
    if (in != (g[I(i + 1, j, k)] < 0)) quad(cell[I(i, j - 1, k - 1)], cell[I(i, j, k - 1)], cell[I(i, j, k)], cell[I(i, j - 1, k)], !in);
    if (in != (g[I(i, j + 1, k)] < 0)) quad(cell[I(i - 1, j, k - 1)], cell[I(i - 1, j, k)], cell[I(i, j, k)], cell[I(i, j, k - 1)], !in);
    if (in != (g[I(i, j, k + 1)] < 0)) quad(cell[I(i - 1, j - 1, k)], cell[I(i, j - 1, k)], cell[I(i, j, k)], cell[I(i - 1, j, k)], !in);
  }
  return m;
}

inline void relax(Mesh& m, const SDF& f, int iters) {
  size_t n = m.v.size();
  for (int it = 0; it < iters; it++) {
    std::vector<V> acc(n); std::vector<int> cnt(n, 0);
    for (auto& t : m.t) for (int e = 0; e < 3; e++) { int a = t[e], b = t[(e + 1) % 3]; acc[a] = acc[a] + m.v[b]; cnt[a]++; acc[b] = acc[b] + m.v[a]; cnt[b]++; }
#pragma omp parallel for
    for (size_t i = 0; i < n; i++) if (cnt[i]) m.v[i] = project(f, mix(m.v[i], acc[i] / (float)cnt[i], 0.5f), 2);
  }
}

// Quadric edge-collapse decimation.
struct Q {
  double a[10] = {0};
  void add(double x, double y, double z, double d, double w) {
    a[0] += w * x * x; a[1] += w * x * y; a[2] += w * x * z; a[3] += w * x * d; a[4] += w * y * y; a[5] += w * y * z; a[6] += w * y * d; a[7] += w * z * z; a[8] += w * z * d; a[9] += w * d * d;
  }
  Q operator+(const Q& o) const { Q r; for (int i = 0; i < 10; i++) r.a[i] = a[i] + o.a[i]; return r; }
  double err(V p) const { double x = p.x, y = p.y, z = p.z; return a[0]*x*x + 2*a[1]*x*y + 2*a[2]*x*z + 2*a[3]*x + a[4]*y*y + 2*a[5]*y*z + 2*a[6]*y + a[7]*z*z + 2*a[8]*z + a[9]; }
};

inline Mesh decimate(const Mesh& in, int target, float maxEdge, std::function<float(V)> weight = nullptr) {
  std::vector<V> v = in.v; auto T = in.t; int nv = v.size(), nt = T.size();
  std::vector<char> alive(nt, 1); std::vector<std::vector<int>> vt(nv); std::vector<Q> q(nv); std::vector<int> ver(nv, 0);
  std::vector<float> w(nv, 1);
  if (weight) for (int i = 0; i < nv; i++) w[i] = weight(v[i]);
  for (int i = 0; i < nt; i++) {
    auto& t = T[i]; V c = cross(v[t[1]] - v[t[0]], v[t[2]] - v[t[0]]); float ar = len(c); V n = norm(c);
    for (int k = 0; k < 3; k++) { vt[t[k]].push_back(i); q[t[k]].add(n.x, n.y, n.z, -dot(n, v[t[0]]), ar * 1e4 * w[t[k]]); }
  }
  struct C { double e; int a, b, va, vb; V p; bool operator<(const C& o) const { return e > o.e; } };
  std::priority_queue<C> pq;
  auto push = [&](int a, int b) {
    Q s = q[a] + q[b]; V cands[3] = {mix(v[a], v[b], .5f), v[a], v[b]};
    double best = 1e30; V bp;
    for (V c : cands) { double e = s.err(c); if (e < best) { best = e; bp = c; } }
    float l = len(v[a] - v[b]); float me = maxEdge / std::sqrt(std::max(0.3f, 0.5f * (w[a] + w[b])));
    double pen = l > me ? 1e3 * l : 0;
    pq.push({std::max(0.0, best) + pen + 1e-7 * l * l * 1e4, a, b, ver[a], ver[b], bp});
  };
  int live = nt; std::vector<int> mark(nv, -1); int stamp = 0;
  for (int pass = 0; pass < 4 && live > target; pass++) {
  while (!pq.empty()) pq.pop();
  for (int i = 0; i < nt; i++) if (alive[i]) for (int e = 0; e < 3; e++) { int a = T[i][e], b = T[i][(e + 1) % 3]; if (a < b) push(a, b); }
  float minQ = pass == 0 ? 0.2f : pass == 1 ? 0.12f : 0.05f;
  if (pass == 3) maxEdge *= 1.6f;
  while (live > target && !pq.empty()) {
    C c = pq.top(); pq.pop();
    if (c.va != ver[c.a] || c.vb != ver[c.b]) continue;
    int a = c.a, b = c.b, shared = 0;
    stamp++;
    for (int t : vt[a]) for (int k : T[t]) mark[k] = stamp;
    int common = 0; stamp++;
    for (int t : vt[b]) { bool sh = false; for (int k : T[t]) { if (k == a) sh = true; if (k != a && k != b && mark[k] == stamp - 1) { common++; mark[k] = stamp; } } shared += sh; }
    if (shared != 2 || common != 2) continue;
    auto valid = [&](V np) {
      for (int s : {a, b}) for (int t : vt[s]) {
        auto& tr = T[t]; bool ha = false, hb = false; for (int k : tr) { ha |= k == a; hb |= k == b; }
        if (ha && hb) continue;
        V p0[3], p1[3]; for (int i = 0; i < 3; i++) { p0[i] = v[tr[i]]; p1[i] = (tr[i] == a || tr[i] == b) ? np : p0[i]; }
        V c0 = cross(p0[1] - p0[0], p0[2] - p0[0]), cr = cross(p1[1] - p1[0], p1[2] - p1[0]);
        float ar = len(cr); if (ar < 1e-13f) return false;
        if (dot(norm(c0), cr / ar) < 0.3f) return false;
        float l2 = std::max(dot(p1[1]-p1[0],p1[1]-p1[0]), std::max(dot(p1[2]-p1[1],p1[2]-p1[1]), dot(p1[0]-p1[2],p1[0]-p1[2])));
        if (ar / l2 < minQ) {
          float m2 = std::max(dot(p0[1]-p0[0],p0[1]-p0[0]), std::max(dot(p0[2]-p0[1],p0[2]-p0[1]), dot(p0[0]-p0[2],p0[0]-p0[2])));
          if (ar / l2 < len(c0) / m2) return false;
        }
      }
      return true;
    };
    bool ok = valid(c.p);
    if (!ok) for (V np : {mix(v[a], v[b], .5f), v[a], v[b]}) if (valid(np)) { c.p = np; ok = true; break; }
    if (!ok) continue;
    v[a] = c.p; q[a] = q[a] + q[b]; w[a] = std::max(w[a], w[b]); ver[a]++; ver[b]++;
    std::vector<int> nl;
    for (int t : vt[a]) { bool hb = false; for (int k : T[t]) hb |= k == b; if (hb) { alive[t] = 0; live--; for (int k : T[t]) if (k != a && k != b) vt[k].erase(std::find(vt[k].begin(), vt[k].end(), t)); } else nl.push_back(t); }
    for (int t : vt[b]) if (alive[t]) { for (int& k : T[t]) if (k == b) k = a; nl.push_back(t); }
    vt[a] = nl; vt[b].clear();
    stamp++;
    for (int t : vt[a]) for (int k : T[t]) if (k != a && mark[k] != stamp) { mark[k] = stamp; push(a, k); }
  }
  }
  Mesh o; std::vector<int> re(nv, -1);
  for (int i = 0; i < nt; i++) if (alive[i]) { std::array<int, 3> t; for (int k = 0; k < 3; k++) { int s = T[i][k]; if (re[s] < 0) { re[s] = o.v.size(); o.v.push_back(v[s]); } t[k] = re[s]; } o.t.push_back(t); }
  return o;
}
