// CSG distance-field mesher for Onix's head and Geodude. Driven by tools/bake/onix-csg.mjs.
//   onix mesh <scene> <out>        dense surface-nets mesh per shell
//   onix norm <scene> <in> <out>   normal at each probe point
//   onix attr <scene> <in> <out>   normal, occlusion, curvature and paint per vertex
#include <cmath>
#include <cstdio>
#include <cstdint>
#include <cstdlib>
#include <vector>
#include <algorithm>
using namespace std;

struct V { float x = 0, y = 0, z = 0; V() {} V(float a, float b, float c) : x(a), y(b), z(c) {} };
static inline V operator+(V a, V b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; }
static inline V operator-(V a, V b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }
static inline V operator*(V a, float s) { return {a.x * s, a.y * s, a.z * s}; }
static inline V operator/(V a, V b) { return {a.x / b.x, a.y / b.y, a.z / b.z}; }
static inline float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline V cross(V a, V b) { return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }
static inline float len(V a) { return sqrtf(dot(a, a)); }
static inline V nrm(V a) { float l = len(a); return l > 1e-12f ? a * (1 / l) : V(0, 1, 0); }
static inline float cl(float v, float a, float b) { return v < a ? a : v > b ? b : v; }
static inline float smin(float a, float b, float k) { if (k <= 1e-7f) return min(a, b); float h = max(k - fabsf(a - b), 0.f) / k; return min(a, b) - h * h * k * .25f; }
static inline float smax(float a, float b, float k) { return -smin(-a, -b, k); }

enum { GROUP, POLY, ELL, CONE, BOX, PLANE };
struct Plane { V n; float d; };
struct Node {
  int type, op, mirror, nch; // op: 0 union, 1 subtract, 2 intersect (applied within the parent group)
  float k, round, grow;
  V a, b, r, ax, ay, az;
  vector<Plane> planes; vector<int> ch;
};
struct Shell { int root; float h, reach; V lo, hi; vector<int> paint; };
vector<Node> nodes; vector<Shell> shells;

static float ell(V q, V r) { V s = q / r; float k0 = len(s), k1 = len(s / r); return k1 < 1e-6f ? -min(r.x, min(r.y, r.z)) : k0 * (k0 - 1) / k1; }
// Round cone, evaluated in double precision so the quartic terms stay accurate.
static float cone(V p, V a, V b, float ra, float rb) {
  double bx = b.x - a.x, by = b.y - a.y, bz = b.z - a.z, l2 = bx * bx + by * by + bz * bz;
  if (l2 < 1e-12) return len(p - a) - max(ra, rb);
  double rr = ra - rb, a2 = l2 - rr * rr, il2 = 1 / l2;
  if (a2 <= 1e-10) return ra > rb ? len(p - a) - ra : len(p - b) - rb;
  double px = p.x - a.x, py = p.y - a.y, pz = p.z - a.z, y = px * bx + py * by + pz * bz, z = y - l2;
  double xx = px * l2 - bx * y, xy = py * l2 - by * y, xz = pz * l2 - bz * y, x2 = xx * xx + xy * xy + xz * xz;
  double y2 = y * y * l2, z2 = z * z * l2, k = (rr < 0 ? -1. : 1.) * rr * rr * x2;
  if ((z < 0 ? -1. : 1.) * a2 * z2 > k) return sqrt(x2 + z2) * il2 - rb;
  if ((y < 0 ? -1. : 1.) * a2 * y2 < k) return sqrt(x2 + y2) * il2 - ra;
  return (sqrt(x2 * a2 * il2) + y * rr) * il2 - ra;
}

// Convex polyhedron with rounded edges. An exponential smooth maximum keeps the field
// continuous; the slight inset it adds on flat faces is negligible away from the edges.
static float poly(const Node &N, V p) {
  int n = N.planes.size(); float m = -1e3f, d[96];
  for (int i = 0; i < n; i++) { d[i] = dot(N.planes[i].n, p) - N.planes[i].d; m = max(m, d[i]); }
  float r = N.round * .3f;
  if (r <= 1e-7f) return m;
  float s = 0;
  for (int i = 0; i < n; i++) { float t = (d[i] - m) / r; if (t > -12) s += expf(t); }
  return m + r * logf(s);
}

static float ev(int id, V p) {
  const Node &N = nodes[id];
  if (N.mirror) p.x = fabsf(p.x);
  float d = 1e3f;
  switch (N.type) {
    case GROUP:
      for (int c : N.ch) {
        const Node &C = nodes[c]; float e = ev(c, p);
        d = C.op == 0 ? smin(d, e, C.k) : C.op == 1 ? smax(d, -e, C.k) : smax(d, e, C.k);
      }
      break;
    case POLY: d = poly(N, p); break;
    case CONE:
      if (N.r.z > 0) { V w = p - N.a; float h = dot(w, N.ay); d = cone(p + N.ay * (h * (1 / N.r.z - 1)), N.a, N.b, N.r.x, N.r.y) * min(1.f, N.r.z); }
      else d = cone(p, N.a, N.b, N.r.x, N.r.y);
      break;
    case PLANE: d = dot(p - N.a, N.ay); break;
    default: {
      V w = p - N.a, q(dot(w, N.ax), dot(w, N.ay), dot(w, N.az));
      if (N.type == ELL) d = ell(q, N.r);
      else { V e(fabsf(q.x) - N.r.x + N.round, fabsf(q.y) - N.r.y + N.round, fabsf(q.z) - N.r.z + N.round); d = len(V(max(e.x, 0.f), max(e.y, 0.f), max(e.z, 0.f))) + min(max(e.x, max(e.y, e.z)), 0.f) - N.round; }
    }
  }
  return d - N.grow;
}
static V grad(int s, V p, float e) { return nrm(V(ev(s, p + V(e, 0, 0)) - ev(s, p - V(e, 0, 0)), ev(s, p + V(0, e, 0)) - ev(s, p - V(0, e, 0)), ev(s, p + V(0, 0, e)) - ev(s, p - V(0, 0, e)))); }

template <class T> T rd(FILE *f) { T v; if (fread(&v, sizeof(T), 1, f) != 1) { fprintf(stderr, "short read\n"); exit(1); } return v; }
template <class T> void wv(FILE *f, const vector<T> &v) { fwrite(v.data(), sizeof(T), v.size(), f); }
template <class T> void wr(FILE *f, T v) { fwrite(&v, sizeof(T), 1, f); }

static void load(const char *fn) {
  FILE *f = fopen(fn, "rb");
  nodes.resize(rd<int>(f)); shells.resize(rd<int>(f));
  for (auto &N : nodes) {
    N.type = rd<int>(f); N.op = rd<int>(f); N.mirror = rd<int>(f); N.nch = rd<int>(f);
    N.k = rd<float>(f); N.round = rd<float>(f); N.grow = rd<float>(f);
    N.a = rd<V>(f); N.b = rd<V>(f); N.r = rd<V>(f); N.ax = rd<V>(f); N.ay = rd<V>(f); N.az = rd<V>(f);
    if (N.type == POLY) { if (N.nch > 96) { fprintf(stderr, "too many planes\n"); exit(1); } for (int i = 0; i < N.nch; i++) { Plane q; q.n = rd<V>(f); q.d = rd<float>(f); N.planes.push_back(q); } }
    else for (int i = 0; i < N.nch; i++) N.ch.push_back(rd<int>(f));
  }
  for (auto &S : shells) { S.root = rd<int>(f); int np = rd<int>(f); S.h = rd<float>(f); S.reach = rd<float>(f); S.lo = rd<V>(f); S.hi = rd<V>(f); for (int i = 0; i < np; i++) S.paint.push_back(rd<int>(f)); }
  fclose(f);
}

static void meshShell(const Shell &S, FILE *out) {
  float h = S.h; V lo = S.lo; int nx = (S.hi.x - lo.x) / h + 2, ny = (S.hi.y - lo.y) / h + 2, nz = (S.hi.z - lo.z) / h + 2;
  vector<float> g((size_t)nx * ny * nz);
  auto I = [&](int x, int y, int z) { return ((size_t)z * ny + y) * nx + x; };
  auto Pt = [&](int x, int y, int z) { return lo + V(x * h, y * h, z * h); };
  const int B = 8;
#pragma omp parallel for schedule(dynamic)
  for (int bz = 0; bz < nz; bz += B) for (int by = 0; by < ny; by += B) for (int bx = 0; bx < nx; bx += B) {
    float c = ev(S.root, Pt(bx + B / 2, by + B / 2, bz + B / 2)); bool far = fabsf(c) > h * B * 2.f;
    for (int z = bz; z < min(nz, bz + B); z++) for (int y = by; y < min(ny, by + B); y++) for (int x = bx; x < min(nx, bx + B); x++) g[I(x, y, z)] = far ? c : ev(S.root, Pt(x, y, z));
  }
  vector<int> cell(g.size(), -1); vector<V> vs; vector<uint32_t> is;
  for (int z = 0; z < nz - 1; z++) for (int y = 0; y < ny - 1; y++) for (int x = 1; x < nx - 1; x++) {
    float c[8]; int mask = 0;
    for (int i = 0; i < 8; i++) { c[i] = g[I(x + (i & 1), y + ((i >> 1) & 1), z + ((i >> 2) & 1))]; if (c[i] < 0) mask |= 1 << i; }
    if (!mask || mask == 255) continue;
    V acc; int n = 0;
    for (int i = 0; i < 8; i++) for (int a = 1; a < 8; a <<= 1) if (!(i & a)) { int j = i | a; if ((c[i] < 0) == (c[j] < 0)) continue; float t = c[i] / (c[i] - c[j]); V A(i & 1, (i >> 1) & 1, (i >> 2) & 1), Bv(j & 1, (j >> 1) & 1, (j >> 2) & 1); acc = acc + A + (Bv - A) * t; n++; }
    cell[I(x, y, z)] = vs.size(); vs.push_back(Pt(x, y, z) + acc * (h / n));
  }
  auto quad = [&](int a, int b, int c, int d, bool fl) { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (fl) swap(b, d); for (int v : {a, b, c, a, c, d}) is.push_back(v); };
  for (int z = 1; z < nz - 1; z++) for (int y = 1; y < ny - 1; y++) for (int x = 1; x < nx - 1; x++) {
    bool s = g[I(x, y, z)] < 0;
    if (s != (g[I(x + 1, y, z)] < 0)) quad(cell[I(x, y - 1, z - 1)], cell[I(x, y, z - 1)], cell[I(x, y, z)], cell[I(x, y - 1, z)], !s);
    if (s != (g[I(x, y + 1, z)] < 0)) quad(cell[I(x - 1, y, z - 1)], cell[I(x - 1, y, z)], cell[I(x, y, z)], cell[I(x, y, z - 1)], !s);
    if (s != (g[I(x, y, z + 1)] < 0)) quad(cell[I(x - 1, y - 1, z)], cell[I(x, y - 1, z)], cell[I(x, y, z)], cell[I(x - 1, y, z)], !s);
  }
#pragma omp parallel for
  for (size_t i = 0; i < vs.size(); i++) for (int it = 0; it < 4; it++) { float d = ev(S.root, vs[i]); if (fabsf(d) < h * .01f) break; vs[i] = vs[i] - grad(S.root, vs[i], h * .5f) * cl(d, -h, h); }
  wr<uint32_t>(out, vs.size()); wr<uint32_t>(out, is.size()); wv(out, vs); wv(out, is);
}

static float ao(const Shell &S, V p, V n) {
  float occ = 0, tot = 0, R = S.reach; const int N = 48;
  // Fixed world-space directions keep neighbouring vertices coherent.
  for (int i = 0; i < N; i++) {
    float y = 1 - 2 * (i + .5f) / N, r = sqrtf(1 - y * y), a = i * 2.39996f; V d(cosf(a) * r, y, sinf(a) * r);
    float w = dot(d, n); if (w < .2f) continue;
    float s = R * .05f, vis = 1;
    for (int k = 0; k < 24 && s < R; k++) { float h = ev(S.root, p + n * (R * .04f) + d * s); if (h < R * .005f) { vis = min(vis, .6f * s / R); break; } vis = min(vis, 3 * h / s + .3f * s / R); s += max(h, R * .03f); }
    occ += vis * w; tot += w;
  }
  return tot > 0 ? occ / tot : 1;
}

// Mean curvature from the field's Laplacian: positive on convex edges.
static float curv(const Shell &S, V p) {
  float e = S.reach * .15f, c = ev(S.root, p);
  float l = ev(S.root, p + V(e, 0, 0)) + ev(S.root, p - V(e, 0, 0)) + ev(S.root, p + V(0, e, 0)) + ev(S.root, p - V(0, e, 0)) + ev(S.root, p + V(0, 0, e)) + ev(S.root, p - V(0, 0, e)) - 6 * c;
  return l / e;
}

static void attrs(const char *in, const char *outp) {
  FILE *f = fopen(in, "rb"), *o = fopen(outp, "wb");
  for (auto &S : shells) {
    uint32_t nv = rd<uint32_t>(f); vector<V> vs(nv); if (fread(vs.data(), 12, nv, f) != nv) exit(1);
    int st = 5 + S.paint.size(); vector<float> buf((size_t)nv * st);
#pragma omp parallel for schedule(dynamic, 64)
    for (uint32_t i = 0; i < nv; i++) {
      V p = vs[i], n = grad(S.root, p, S.h * 1.2f); float *q = &buf[(size_t)i * st];
      q[0] = n.x; q[1] = n.y; q[2] = n.z; q[3] = ao(S, p, n); q[4] = curv(S, p);
      for (size_t j = 0; j < S.paint.size(); j++) q[5 + j] = ev(S.paint[j], p);
    }
    wv(o, buf);
  }
  fclose(f); fclose(o);
}

int main(int argc, char **argv) {
  if (argc < 4) return 1;
  load(argv[2]);
  if (argv[1][0] == 'm') { FILE *o = fopen(argv[3], "wb"); for (auto &S : shells) meshShell(S, o); fclose(o); }
  else if (argv[1][0] == 'n') {
    FILE *f = fopen(argv[3], "rb"), *o = fopen(argv[4], "wb");
    for (auto &S : shells) {
      uint32_t nv = rd<uint32_t>(f); vector<V> vs(nv), ns(nv); if (nv && fread(vs.data(), 12, nv, f) != nv) exit(1);
#pragma omp parallel for schedule(dynamic, 256)
      for (uint32_t i = 0; i < nv; i++) { V p = vs[i]; for (int it = 0; it < 3; it++) p = p - grad(S.root, p, S.h * .5f) * cl(ev(S.root, p), -S.h * 3, S.h * 3); ns[i] = grad(S.root, p, S.h * .8f); }
      wv(o, ns);
    }
    fclose(f); fclose(o);
  }
  else attrs(argv[3], argv[4]);
  return 0;
}
