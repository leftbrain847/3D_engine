"""Sewing patterns: flat pieces (metres, u across, v up the grain) with named edges, meshed at any spacing so that the two
sides of a seam always carry the same number of points. A garment is pieces + seams; drape() sews and hangs it on the rig."""
import ctypes, numpy as np, os, subprocess
from scipy.spatial import Delaunay

def bez(p0, c0, c1, p1, n=24):
    t = np.linspace(0, 1, n)[:, None]; p0, c0, c1, p1 = map(np.asarray, (p0, c0, c1, p1))
    return (1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * c0 + 3 * (1 - t) * t ** 2 * c1 + t ** 3 * p1
def line(*p): return np.array(p, float)
def length(p): return float(np.linalg.norm(np.diff(p, axis=0), axis=1).sum())
def resample(p, n):
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; s = np.linspace(0, d[-1], n + 1)
    return np.c_[np.interp(s, d, p[:, 0]), np.interp(s, d, p[:, 1])]
def inside(P, poly):
    x, y = P[:, 0], P[:, 1]; a = poly; b = np.roll(poly, -1, 0); r = np.zeros(len(P), bool)
    for (x0, y0), (x1, y1) in zip(a, b):
        c = (y0 > y) != (y1 > y)
        with np.errstate(divide='ignore', invalid='ignore'): r ^= c & (x < (x1 - x0) * (y - y0) / (y1 - y0 + 1e-30) + x0)
    return r
def edge_dist(P, poly, closed=True):
    a = poly if closed else poly[:-1]; b = np.roll(poly, -1, 0) if closed else poly[1:]; out = np.full(len(P), 1e9)
    for p, q in zip(a, b):
        d = q - p; L = d @ d; t = np.clip((P - p) @ d / (L + 1e-30), 0, 1); out = np.minimum(out, np.linalg.norm(P - p - t[:, None] * d, axis=1))
    return out

class Piece:
    """edges: [(name, polyline)] head to tail, counter-clockwise seen from outside. place(uv) -> xyz where it starts, round the body."""
    def __init__(self, name, edges, place, layer=0, part=None, **kw):
        self.name, self.place, self.layer, self.part, self.kw = name, place, layer, part or name, kw
        poly = np.vstack([e[:-1] for _, e in edges]); a = np.roll(poly, -1, 0)
        if ((poly[:, 0] * a[:, 1] - a[:, 0] * poly[:, 1]).sum()) < 0: edges = [(n, e[::-1]) for n, e in edges[::-1]]
        self.edges = edges; self.poly = np.vstack([e[:-1] for _, e in edges])
    def mirror(self, name, place, swap=lambda s: s):
        p = Piece(name, [(swap(n), e * [-1, 1]) for n, e in self.edges], place, self.layer, self.part, **self.kw); return p
    def mesh(self, h, counts):
        """-> uv, triangles, { edge: vertex indices along it, in the direction it was given (counter-clockwise) }"""
        B, idx = [], {}; n = 0
        for name, e in self.edges:
            k = counts.get((self.name, name)) or max(1, round(length(e) / h)); B.append(resample(e, k)[:-1]); idx[name] = np.arange(n, n + k + 1); n += k
        B = np.vstack(B); last = self.edges[-1][0]; idx[last] = idx[last].copy(); idx[last][-1] = 0
        lo, hi = B.min(0), B.max(0); ys = np.arange(lo[1] + h * .4, hi[1], h * .866); G = []
        for i, y in enumerate(ys): x = np.arange(lo[0] + (h * .5 if i % 2 else 0), hi[0], h); G.append(np.c_[x, np.full(len(x), y)])
        G = np.vstack(G); G = G[inside(G, B)]; G = G[edge_dist(G, B) > h * .6]
        P = np.vstack([B, G]); D = Delaunay(P); T = D.simplices; c = P[T].mean(1); T = T[inside(c, B)]
        a = P[T]; ar = np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]) if False else ((a[:, 1, 0] - a[:, 0, 0]) * (a[:, 2, 1] - a[:, 0, 1]) - (a[:, 1, 1] - a[:, 0, 1]) * (a[:, 2, 0] - a[:, 0, 0]))
        T = T[np.abs(ar) > 1e-9]; ar = ar[np.abs(ar) > 1e-9]; T[ar < 0] = T[ar < 0][:, ::-1]
        return P, T.astype(np.int32), idx

class Sewn:
    """A garment meshed at one spacing: every piece in one set of arrays."""
    def __init__(self, pieces, seams, h, out, coarse=False):
        self.pieces, self.seams, self.h = pieces, seams, h; counts = {}; E = {(p.name, n): e for p in pieces for n, e in p.edges}
        fine = {p.name: p.kw.get('fine', 1.) if coarse else 1. for p in pieces}
        for s in seams: k = max(1, round(max(length(E[s[0]]), length(E[s[1]])) / h / min(fine[s[0][0]], fine[s[1][0]]))); counts[s[0]] = max(k, counts.get(s[0], 0)); counts[s[1]] = max(k, counts.get(s[1], 0))
        for _ in range(3):
            for s in seams: k = max(counts[s[0]], counts[s[1]]); counts[s[0]] = counts[s[1]] = k
        uv, tri, self.edge, self.start, X, lay, pid = [], [], {}, {}, [], [], []; n = 0
        for i, p in enumerate(pieces):
            P, T, idx = p.mesh(h * fine[p.name], counts); uv.append(P); tri.append(T + n); self.start[p.name] = (n, n + len(P)); X.append(p.place(P)); lay.append(np.full(len(P), p.layer, np.uint8)); pid.append(np.full(len(P), i))
            for k, v in idx.items(): self.edge[(p.name, k)] = v + n
            n += len(P)
        self.uv = np.vstack(uv); self.tri = np.vstack(tri).astype(np.int32); self.x0 = np.vstack(X).astype(np.float32); self.layer = np.concatenate(lay); self.pid = np.concatenate(pid); self.n = n
        # which way each piece faces: its placed triangles against the way out from the bones (rig segments)
        self.flip = {}
        for p in pieces:
            a, b = self.start[p.name]; T = self.tri[(self.tri[:, 0] >= a) & (self.tri[:, 0] < b)]
            if p.kw.get('fold'): T = T[self.uv[T][:, :, 1].max(1) < p.kw['fold'] * .95]
            q = self.x0[T]; m = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]); self.flip[p.name] = float((m * out(q.mean(1))).sum()) < 0
        S = []
        for s in seams: a, b = self.edge[s[0]], self.edge[s[1]]; b = b if self.flip[s[0][0]] != self.flip[s[1][0]] else b[::-1]; S.append(np.c_[a, b])
        self.seam = np.vstack(S).astype(np.int32) if S else np.zeros((0, 2), np.int32)
        self.seam = self.seam[self.seam[:, 0] != self.seam[:, 1]]
        # weld groups: seam points are one point of the finished garment
        par = np.arange(n)
        def f(i):
            while par[i] != i: par[i] = par[par[i]]; i = par[i]
            return i
        for a, b in self.seam: par[f(a)] = f(b)
        self.weld = np.array([f(i) for i in range(n)])
def unfold(tri, tuv):
    """Every inner edge's two opposite vertices and their distance with the two triangles laid flat."""
    e = {}
    for a, b, c in ((0, 1, 2), (1, 2, 0), (2, 0, 1)):
        for t in range(len(tri)): i, j = tri[t, a], tri[t, b]; e.setdefault((min(i, j), max(i, j)), []).append((t, a, b, c))
    P, L, E = [], [], []
    for (i, j), v in e.items():
        if len(v) != 2: continue
        q = []
        for t, a, b, c in v:
            A, B, C = tuv[t, a], tuv[t, b], tuv[t, c]
            if tri[t, a] != i: A, B = B, A
            d = B - A; l = np.hypot(*d) + 1e-12; s = (C - A) @ d / l; q.append((s, abs(d[0] * (C - A)[1] - d[1] * (C - A)[0]) / l, tri[t, c]))
        P.append((q[0][2], q[1][2])); L.append(np.hypot(q[0][0] - q[1][0], q[0][1] + q[1][1])); E.append((i, j))
    return np.array(P, np.int32), np.array(L, np.float32), np.array(E, np.int32)

_lib = None
def lib():
    global _lib
    if _lib is None:
        d = os.path.dirname(os.path.abspath(__file__)); so, c = f'{d}/libdrape.so', f'{d}/drape.c'
        if not os.path.exists(so) or os.path.getmtime(so) < os.path.getmtime(c): subprocess.run(['gcc', '-O3', '-march=native', '-ffast-math', '-fopenmp', '-shared', '-fPIC', '-o', so, c, '-lm'], check=True)
        _lib = ctypes.CDLL(so); _lib.drape.restype = ctypes.c_float
    return _lib
_p = lambda a: a.ctypes.data_as(ctypes.c_void_p)
class _Cloth(ctypes.Structure): _fields_ = [(k, ctypes.c_int) for k in ('n', 'nt', 'nb', 'ns', 'np')] + [(k, ctypes.c_void_p) for k in ('x', 'v', 'w', 'tri', 'uv', 'tuv', 'bend', 'bendL', 'bendK', 'seam', 'seamK', 'pin', 'pinB', 'pinT', 'pinO', 'pinK', 'thick', 'stretch', 'rest0', 'layer')]
class _Body(ctypes.Structure): _fields_ = [('nv', ctypes.c_int), ('nt', ctypes.c_int), ('tri', ctypes.c_void_p)]
class _Par(ctypes.Structure): _fields_ = [('dt', ctypes.c_float), ('sub', ctypes.c_int)] + [(k, ctypes.c_float) for k in ('g', 'damp', 'mu', 'selfD', 'ks', 'kw', 'kb', 'maxv')] + [('self', ctypes.c_int), ('seamPull', ctypes.c_float)]

class Sim:
    """The state of a garment being draped (x: per pattern point). mass: kg/m2; stiff(uv, pid) / rest / thick per point;
    bendk(edge points' uv, pid) -> compliance scale per inner edge (small: a stiff collar; big: a crease or a fold line)."""
    def __init__(self, G, mass=0.2, thick=0.004, stiff=None, bendk=None, rest=None):
        self.G, self.mass, self.bendk = G, mass, bendk; n = G.n; self.x = G.x0.copy(); f = lambda v, w: np.broadcast_to(np.asarray(1. if v is None else v, np.float32), (n, w) if w else (n,)).copy()
        self.thick, self.stretch, self.rest = f(thick, 0), f(stiff, 3), f(rest, 2); self.pins = None; self.arm(np.arange(n))
    def arm(self, weld):
        """Build the solver's arrays with seam points merged by `weld` (point -> its group)."""
        G = self.G; u, first, inv = np.unique(weld, return_index=True, return_inverse=True); self.map = inv; n = len(u); cnt = np.bincount(inv, minlength=n)
        mean = lambda a: np.stack([np.bincount(inv, a[:, k], n) / cnt for k in range(a.shape[1])], 1).astype(np.float32)
        self.cx = np.ascontiguousarray(mean(self.x)); self.cv = np.zeros_like(self.cx); self.ctri = np.ascontiguousarray(inv[G.tri].astype(np.int32)); self.tuv = np.ascontiguousarray(G.uv[G.tri], np.float32)
        a = self.tuv; ar = np.abs((a[:, 1, 0] - a[:, 0, 0]) * (a[:, 2, 1] - a[:, 0, 1]) - (a[:, 1, 1] - a[:, 0, 1]) * (a[:, 2, 0] - a[:, 0, 0])) / 2; m = np.zeros(n); [np.add.at(m, self.ctri[:, k], ar * self.mass / 3) for k in range(3)]
        self.w = (1 / np.maximum(m, 1e-9)).astype(np.float32); self.cuv = np.ascontiguousarray(G.uv[first], np.float32); self.clay = np.ascontiguousarray(G.layer[first]); self.cthick = np.ascontiguousarray(mean(self.thick[:, None])[:, 0]); self.cst = np.ascontiguousarray(mean(self.stretch)); self.crest = np.ascontiguousarray(mean(self.rest))
        self.bend, self.bendL, E = unfold(self.ctri, self.tuv); self.bend = np.ascontiguousarray(self.bend); self.bendL = np.ascontiguousarray(self.bendL); self.bk = np.ones(len(E), np.float32)
        self.bk0 = None
        for i, pc in enumerate(G.pieces): # a turned collar keeps its turn: each point of the leaf stays by the stand it covers
            st = pc.kw.get('fold')
            if not st: continue
            q = np.where(G.pid == i)[0]; u = G.uv[q]; leaf = q[(u[:, 1] > st + G.h * .9) & (u[:, 1] < 2 * st - .001)]; from scipy.spatial import cKDTree; tr = cKDTree(u); d = G.uv[leaf, 1] - st; j = q[tr.query(np.c_[G.uv[leaf, 0], st - d])[1]]
            self.bk0 = (np.c_[inv[leaf], inv[j]].astype(np.int32), (.0055 + .22 * d).astype(np.float32), pc.kw.get('hold', .02))
        if self.bendk: self.bk = np.ascontiguousarray(self.bendk((self.cuv[E[:, 0]] + self.cuv[E[:, 1]]) / 2, G.pid[first][E[:, 0]], G.pid[first][E[:, 1]]), np.float32)
        if self.bk0: self.bend = np.ascontiguousarray(np.r_[self.bend, self.bk0[0]]); self.bendL = np.ascontiguousarray(np.r_[self.bendL, self.bk0[1]]); self.bk = np.ascontiguousarray(np.r_[self.bk, np.full(len(self.bk0[1]), self.bk0[2], np.float32)])
        s = inv[G.seam]; s = s[s[:, 0] != s[:, 1]]; self.seam = np.ascontiguousarray(s.astype(np.int32).reshape(-1, 2)); self.seamK = np.full(len(self.seam), 1e-8, np.float32)
    def weld(self): self.arm(self.G.weld)
    def pin(self, pts=None, tri=None, bary=None, off=None, comp=None):
        """Hold pattern points to the body: a triangle, barycentric weights, a stand-off (m) and how softly (compliance)."""
        self.pins = None if pts is None else [np.ascontiguousarray(q) for q in (self.map[pts].astype(np.int32), tri.astype(np.int32), bary.astype(np.float32), np.asarray(off, np.float32), np.asarray(comp, np.float32))]
    def run(self, poses, tri, frames, sub=16, g=9.81, damp=1.5, mu=0.4, selfD=0.004, ks=2e-5, kw=6e-4, kb=3e-3, maxv=3.0, selfc=2, pull=1.2):
        poses = np.ascontiguousarray(np.stack(poses), np.float32); tri = np.ascontiguousarray(tri, np.int32); z = np.zeros(1, np.float32)
        pi, pt, pb, po, pk = self.pins or (z, z, z, z, z); np_ = len(pi) if self.pins else 0
        C = _Cloth(len(self.cx), len(self.ctri), len(self.bend), len(self.seam), np_, *[_p(q) for q in (self.cx, self.cv, self.w, self.ctri, self.cuv, self.tuv, self.bend, self.bendL, self.bk, self.seam, self.seamK, pi, pb, pt, po, pk, self.cthick, self.cst, self.crest, self.clay)])
        B = _Body(poses.shape[1], len(tri), _p(tri)); P = _Par(1 / 60, sub, g, damp, mu, selfD, ks, kw, kb, maxv, selfc, pull)
        e = lib().drape(ctypes.byref(C), ctypes.byref(B), _p(poses), len(poses), frames, ctypes.byref(P)); self.x = self.cx[self.map]; return e
    def gap(self): d = np.linalg.norm(self.x[self.G.seam[:, 0]] - self.x[self.G.seam[:, 1]], axis=1); return float(d.max()) if len(d) else 0.
def nearest(P, V, T, R=0.08):
    P = np.ascontiguousarray(P, np.float32); V = np.ascontiguousarray(V, np.float32); T = np.ascontiguousarray(T, np.int32); n = len(P); t = np.zeros(n, np.int32); b = np.zeros((n, 3), np.float32); d = np.zeros(n, np.float32)
    lib().nearest(_p(P), n, _p(V), len(V), _p(T), len(T), ctypes.c_float(R), _p(t), _p(b), _p(d)); return t, b, d
def rays(O, D, V, T, R):
    O, D, V = (np.ascontiguousarray(a, np.float32) for a in (O, D, V)); T = np.ascontiguousarray(T, np.int32); r = np.zeros(len(O), np.float32); lib().rays(_p(O), _p(D), len(O), _p(V), _p(T), len(T), ctypes.c_float(R), _p(r)); return r
