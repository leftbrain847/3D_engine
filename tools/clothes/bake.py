"""From a draped garment to what the game loads: a light mesh per detail level, skin weights, the shapes a bent joint
gives the cloth, and two small maps (the hanging folds; the folds of a bent joint) with every seam and stitch."""
import numpy as np, scipy.sparse as sp
from scipy.spatial import Delaunay
from rig import POSES
from pattern import Sewn, nearest, edge_dist, lib, _p, inside
import ctypes

KEYS = ['elbow', 'arm_fwd', 'arm_back', 'arm_out', 'knee', 'hip']  # per side: driver = 2 * key + (0 left | 1 right); the order src/garments.js reads
SLOTS = 3
def drives(p):
    """How far each joint shape is in for a pose's angles (as GARMENTS.full in src/garments.js)."""
    f = lambda x, a, b: float(np.clip((x - a) / (b - a), 0, 1)); return dict(elbow=f(p['elbow'], 22, 105), arm_fwd=f(p['fwd'], 0, 70), arm_back=f(-p['fwd'], 0, 50), arm_out=f(p['out'], 8, 80), knee=f(p['knee'], 8, 95), hip=f(p['hip'], 2, 80))

def norm(v): return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-20)
def vnormals(P, T, flip=None):
    m = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); m = m if flip is None else np.where(flip[:, None], -m, m); n = np.zeros_like(P); [np.add.at(n, T[:, k], m) for k in range(3)]; return n
def laplacian(n, T, weld=None):
    e = np.vstack([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); e = e if weld is None else weld[e]; A = sp.coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)).tocsr(); A = ((A + A.T) > 0).astype(float); A = A + sp.eye(n); return sp.diags(1 / np.asarray(A.sum(1)).ravel()) @ A
def smooth(V, L, k, weld=None):
    for _ in range(k): V = L @ V
    return V if weld is None else V[weld]

class Mesh:
    """What is being built, row by row: rest place, normal, tangent, atlas place, part, weights, joint shapes, looseness."""
    F = dict(P=3, N=3, Tn=4, uv=2, part=0, hang=0, W=-1, D=-2, M=-3)
    def __init__(self): self.v = {k: [] for k in self.F}; self.t = []; self.n = 0
    def add(self, tri, **a):
        n = len(a['P']); self.t.append(np.asarray(tri) + self.n); self.n += n
        for k in self.F: self.v[k].append(np.broadcast_to(np.asarray(a[k], np.float32), (n,) + np.shape(a[k])[1:] if np.ndim(a[k]) else (n,)))
    def done(self): return {k: np.concatenate(v) for k, v in self.v.items()} | {'tri': np.vstack(self.t).astype(np.int32)}

def pack(sizes, pad):
    """Shelf packing of (w, h) metres into a square: -> places, side (m)."""
    order = np.argsort([-h for _, h in sizes]); S = np.sqrt(sum((w + 2 * pad) * (h + 2 * pad) for w, h in sizes)) * 1.02
    while True:
        at = [None] * len(sizes); shelves = []; y = 0; ok = True   # shelves: [y, height, x used]
        for i in order:
            w, h = sizes[i][0] + 2 * pad, sizes[i][1] + 2 * pad
            for s in shelves:
                # stack short pieces on top of each other inside a shelf column
                for c in s[3]:
                    if w <= c[1] and c[2] + h <= s[1]: at[i] = (c[0] + pad, s[0] + c[2] + pad); c[2] += h; break
                if at[i]: break
                if s[2] + w <= S and h <= s[1]: at[i] = (s[2] + pad, s[0] + pad); s[3].append([s[2], w, h]); s[2] += w; break
            if at[i]: continue
            if y + h > S or w > S: ok = False; break
            shelves.append([y, h, w, [[0, w, h]]]); at[i] = (pad, y + pad); y += h
        if ok: return at, S
        S *= 1.015

def noise2(P, seed=0):
    i = np.floor(P).astype(np.int64); f = P - i; f = f * f * (3 - 2 * f)
    def h(a, b): x = (a * 374761393 + b * 668265263 + seed * 982451653) & 0xffffffff; x = ((x ^ (x >> 13)) * 1274126177) & 0xffffffff; return ((x ^ (x >> 16)) & 0xffff) / 65535.
    return (h(i[:, 0], i[:, 1]) * (1 - f[:, 0]) + h(i[:, 0] + 1, i[:, 1]) * f[:, 0]) * (1 - f[:, 1]) + (h(i[:, 0], i[:, 1] + 1) * (1 - f[:, 0]) + h(i[:, 0] + 1, i[:, 1] + 1) * f[:, 0]) * f[:, 1]

class Baker:
    def __init__(self, rig, B, G, states, mats, spec, size=1024):
        """G: the fine Sewn; states: { pose: positions } incl. 'stand'; mats: { pose: bone matrices }; spec: parts, bands, trims, details, bones (which skin each part may follow)."""
        self.rig, self.B, self.G, self.S, self.M, self.spec, self.size = rig, B, G, states, mats, spec, size; W = G.weld; n = G.n
        self.L = laplacian(n, G.tri, W); flip = np.array([G.flip[p.name] for p in G.pieces])[G.pid[G.tri[:, 0]]]; self.fl = flip; self.wtri = W[G.tri]
        if spec.get('calm'): # cloth cut to lie flat (a tunic's back, a yoke): the fine gathers a belt sets off above it are smoothed away, the broad folds stay
            m = np.zeros(n); lay = states['stand'][:, 1]; ramp = lambda a, b_, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b_ - a), 0, 1))
            for i, p in enumerate(G.pieces):
                if p.name in spec['calm']: k_, y_ = spec['calm'][p.name]; m[G.pid == i] = (k_ * ramp(y_ - .06, y_ + .10, lay))[G.pid == i]
            m = np.maximum.reduceat(m[np.argsort(W, kind='stable')], np.r_[0, np.where(np.diff(np.sort(W)))[0] + 1])[np.searchsorted(np.unique(W), W)]; it = int((.036 / G.h) ** 2)
            states = {k: v + (smooth(v.astype(float), self.L, it, W) - v) * m[:, None] for k, v in states.items()}; self.S = states
        stand = states['stand'].astype(float); body = rig.skin(B['P'], B['W'], mats['stand'])
        # weights: the nearest skin's (of the bones this part may follow), smoothed over the cloth
        w = np.zeros((n, B['W'].shape[1])); self.near = {}
        for i, p in enumerate(G.pieces):
            ok = np.ones(len(B['T']), bool)
            for b, lim in (spec.get('avoid', {}).get(p.name) or spec.get('avoid', {}).get(p.part) or {}).items(): ok &= B['W'][B['T']][:, :, [k for k, q in enumerate(rig.bones) if b in q]].sum(-1).mean(1) < lim
            q = np.where(G.pid == i)[0]; T = B['T'][ok]; t, bc, d = nearest(stand[q], body, T, 1.2); w[q] = np.einsum('ij,ijk->ik', bc, B['W'][T[t]])
        w = np.stack([np.bincount(W, w[:, k], n) for k in range(w.shape[1])], 1) / np.maximum(np.bincount(W, minlength=n), 1)[:, None]; w = w[W]
        sm = spec.get('weight_smooth', .035); self.w = smooth(w, self.L, int((sm / G.h) ** 2 * 2) + 1, W); self.w[self.w < .004] = 0; self.w /= self.w.sum(1, keepdims=True)
        if spec.get('skirt'): # a skirt spans the legs: each side follows its own leg, the middle hangs between them
            ix = rig.index; X = stand; y0 = spec['skirt']; ramp = lambda a, b_, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b_ - a), 0, 1)); t = ramp(y0, y0 - .28, X[:, 1]); sg = np.sign(rig.J['LeftUpLeg'][0]); l = ramp(-.2, .2, X[:, 0] * sg); a_ = spec.get('skirt_legs', .12) * ramp(y0, y0 - .3, X[:, 1]); kn = 0 # mostly the hips: the raised knee's own shape carries the front forward, and nothing drags it back between the legs
            v = np.zeros_like(self.w); up_ = ramp(1.0, 1.3, X[:, 1]); v[:, ix['Hips']] = (1 - a_) * (1 - up_); v[:, ix['Spine1' if 'Spine1' in ix else 'Spine']] = (1 - a_) * up_
            for s_, q in (('Left', l), ('Right', 1 - l)): v[:, ix[s_ + 'UpLeg']] = a_ * q * (1 - kn); v[:, ix[s_ + 'Leg']] = a_ * q * kn
            self.w = self.w * (1 - t[:, None]) + v * t[:, None]
        self.w = self.top4(self.w)
        self.rest = rig.unskin(stand, self.w, mats['stand']); self.nw = {k: norm(vnormals(v[W].astype(float), self.wtri, flip))[W] for k, v in states.items()}
        self.nr = {k: self.to_rest(v, k) for k, v in self.nw.items()}
        self.base = norm(smooth(self.nr['stand'], self.L, int((spec.get('base_smooth', .03) / G.h) ** 2 * 2), W)); fo = np.array([bool(p.kw.get('fold')) for p in G.pieces])[G.pid]; self.base[fo] = norm(smooth(self.nr['stand'], self.L, 3, W))[fo] # a folded collar: its two faces look opposite ways, so nothing is averaged over the fold
        # joint shapes, rest space, per side
        self.keys = [k for k in KEYS if k in states]; D = np.zeros((n, 2 * len(KEYS), 3)); left = self.rest[:, 0] > 0; mid = np.clip(self.rest[:, 0] / .06, -1, 1) * .5 + .5; own = {}
        for k in self.keys:
            d = rig.unskin(states[k].astype(float), self.w, mats[k]) - self.rest
            for j, t in drives(POSES[k]).items(): # what the pose's other bent joints already give (a raised thigh was draped with a bent knee)
                if j != k and t > 0 and j in own: d = d - own[j] * t
            own[k] = d; d = smooth(d, self.L, 2, W); a = 2 * KEYS.index(k)
            D[:, a] = d * mid[:, None]; D[:, a + 1] = d * (1 - mid[:, None])
        self.D = D; m = np.linalg.norm(D, axis=2); m = smooth(m, self.L, int((.02 / G.h) ** 2 * 2), W)
        dn = np.zeros_like(m)
        for k in self.keys: a = 2 * KEYS.index(k); q = 1 - (self.nr[k] * self.nr['stand']).sum(1); q = smooth(q, self.L, int((.03 / G.h) ** 2 * 2), W); dn[:, a] = q * mid; dn[:, a + 1] = q * (1 - mid)
        self.mask = np.clip(m / .012, 0, 1) * np.clip(dn / .05, 0, 1); self.imp = m + dn * .05
        # keep the strongest SLOTS per point (over a neighbourhood, so neighbours agree)
        self.pid_seed = 7
    def top4(self, w):
        k = np.argsort(-w, 1)[:, 4:]; w = w.copy(); np.put_along_axis(w, k, 0, 1); return w / w.sum(1, keepdims=True)
    def to_rest(self, nw, pose):
        return norm(self.rig.turn_back(nw, self.w, self.M[pose]))
    def layout(self):
        G = self.G; sizes = []; self.box = []
        for p in G.pieces: lo, hi = p.poly.min(0), p.poly.max(0); self.box.append(lo); sizes.append(tuple(hi - lo))
        self.bandsz = []
        for b in self.spec.get('bands', []): L = b['len'] = self.loop_len(b); h = 2.2 * (b['st'] + b.get('lf', 0)) + .01 if b.get('kind') == 'collar' else sum(np.hypot(*np.subtract(q, p)) for p, q in zip(b['profile'][:-1], b['profile'][1:])); b['h'] = h; sizes.append((L, h))
        self.at, self.side = pack(sizes, .008)
    def atlas(self, i, uv): return (uv - self.box[i] + self.at[i]) / self.side
    def loop(self, G, b):
        """The band's edges as one ordered run of points (closed: ends where it starts)."""
        E = [G.edge[(p, e)] for p, e, *_ in b['edges']]; w = G.weld; r = E[0]
        if len(E) > 1 and w[r[-1]] not in (w[E[1][0]], w[E[1][-1]]): r = r[::-1]
        elif len(E) == 2 and w[r[0]] == w[E[1][0]] and w[r[-1]] == w[E[1][-1]]: pass
        for q in E[1:]: q = q if w[q[0]] == w[r[-1]] else q[::-1]; r = np.r_[r, q[1:]]
        return r
    def loop_len(self, b):
        n = 0
        for piece, e, *_ in b['edges']: q = self.G.edge[(piece, e)]; n += np.linalg.norm(np.diff(self.G.uv[q], axis=0), axis=1).sum()
        return n
    def sampler(self, Gl):
        """Low points -> (fine indices, weights): where each lies in the fine pattern."""
        I = np.zeros((Gl.n, 3), int); K = np.zeros((Gl.n, 3))
        for i, p in enumerate(self.G.pieces):
            a, b = self.G.start[p.name]; c, d = Gl.start[p.name]; D = Delaunay(self.G.uv[a:b]); q = Gl.uv[c:d]; s = D.find_simplex(q, tol=1e-3); bad = s < 0
            X = D.transform[s, :2]; Y = q - D.transform[s, 2]; bc = np.einsum('ijk,ik->ij', X, Y); bc = np.c_[bc, 1 - bc.sum(1)]; I[c:d] = D.simplices[s] + a; K[c:d] = bc
            if bad.any(): from scipy.spatial import cKDTree; j = cKDTree(self.G.uv[a:b]).query(q[bad])[1]; r = np.where(bad)[0] + c; I[r] = (j + a)[:, None]; K[r] = [1, 0, 0]
        return lambda V: np.einsum('ij,ij...->i...', K, V[I])
    def tangents(self, P, N, uv, T, sgn):
        a = P[T]; u = uv[T]; e1, e2 = a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]; d1, d2 = u[:, 1] - u[:, 0], u[:, 2] - u[:, 0]; det = d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]; det = np.where(np.abs(det) < 1e-14, 1e-14, det); t = (e1 * d2[:, 1:2] - e2 * d1[:, 1:2]) * np.sign(det)[:, None]
        t_ = np.zeros_like(P); [np.add.at(t_, T[:, k], t) for k in range(3)]; t_ = norm(t_ - N * (t_ * N).sum(1, keepdims=True)); return np.c_[t_, sgn]
    def on_arm(self, c):
        """The point of the forearm's own line nearest c, and the way up it."""
        e, h = min(((self.rig.J[s + 'ForeArm'], self.rig.J[s + 'Hand']) for s in ('Left', 'Right')), key=lambda q: np.linalg.norm(q[1] - c)); ax = (h - e) / np.linalg.norm(h - e); return e + ax * ((c - e) @ ax), -ax
    def snug(self, P, D, Gl, R, up):
        """A buttoned cuff: the end of a long sleeve (up: how much, m) gathered in to a ring of radius R round the forearm."""
        P, D = P.copy(), D.copy(); names = [p.name for p in Gl.pieces]
        for nm, sd in (('sleeveL', 'Left'), ('sleeveR', 'Right')):
            if nm not in names: continue
            q = np.where(Gl.pid == names.index(nm))[0]; e, h = self.rig.J[sd + 'ForeArm'], self.rig.J[sd + 'Hand']; ax = (h - e) / np.linalg.norm(h - e); s = (P[q] - e) @ ax; end = np.median((P[Gl.edge[(nm, 'hem')]] - e) @ ax)
            f = np.clip((s - (end - up - .07)) / .05, 0, 1); f = f * f * (3 - 2 * f); o = P[q] - e - s[:, None] * ax; r = np.linalg.norm(o, axis=1); r2 = r + (np.minimum(r, R + .10 * (r - R)) - r) * f
            P[q] = e + s[:, None] * ax + o * (r2 / np.maximum(r, 1e-6))[:, None]; D[q] *= (1 - .85 * f).reshape((-1,) + (1,) * (D.ndim - 1))
        return P, D
    def cloth(self, h, m):
        """The cloth itself at spacing h into mesh m. -> the low Sewn (for bands)"""
        G = self.G; fs = self.spec.get('far_sleeve') if self.lod == 2 else None; keep_ = [p.kw.get('fine') for p in G.pieces]
        if fs: [p.kw.update(fine=fs) for p in G.pieces if p.name.startswith('sleeve')] # a robe's coarse cloth leaves a sleeve two points round: it gets its own
        Gl = Sewn(G.pieces, G.seams, h, self.out, coarse=True); [p.kw.update(fine=f) if f else p.kw.pop('fine', None) for p, f in zip(G.pieces, keep_)]; s = self.sampler(Gl); W = Gl.weld; av = lambda V: (np.stack([np.bincount(W, V.reshape(Gl.n, -1)[:, k], Gl.n) for k in range(V.reshape(Gl.n, -1).shape[1])], 1) / np.maximum(np.bincount(W, minlength=Gl.n), 1)[:, None])[W].reshape(V.shape)
        k = max(0, int((h * .22 / G.h) ** 2)); P = av(s(smooth(self.rest, self.L, k, G.weld))); N = norm(av(s(self.base))); w = self.top4(av(s(self.w))); D = av(s(smooth(self.D.reshape(G.n, -1), self.L, k, G.weld).reshape(self.D.shape))); M = av(s(self.mask)); imp = av(s(self.imp))
        for i, p in enumerate(G.pieces): # a turned collar's leaf lies clear of the cloth under it (coarse triangles would cut through)
            if p.kw.get('fold'): q = Gl.pid == i; st = p.kw['fold']; P[q] -= N[q] * (.0028 * np.clip((Gl.uv[q, 1] - st) / .012, 0, 1))[:, None]
        lift = self.spec.get('lift', (0, 0, 0))[self.lod] # worn over other clothes: a coarse mesh stands a little further off, or theirs cut through
        if lift: P = P + N * lift
        if self.spec.get('snug'): P, D = self.snug(P, D, Gl, *self.spec['snug'])
        fl = np.array([Gl.flip[p.name] for p in G.pieces]); T = Gl.tri.copy(); f = fl[Gl.pid[T[:, 0]]]; T[f] = T[f][:, ::-1]; uv = np.vstack([self.atlas(i, Gl.uv[Gl.start[p.name][0]:Gl.start[p.name][1]]) for i, p in enumerate(G.pieces)])
        Tn = self.tangents(P, N, Gl.uv, Gl.tri, np.where(fl[Gl.pid], -1., 1.)); part = np.array([self.spec['part'].get(p.name, self.spec['part'].get(p.part, 0)) for p in G.pieces])[Gl.pid]
        hang = av(s(self.hang)) if getattr(self, 'hang', None) is not None else np.zeros(Gl.n)
        cy = self.spec.get('cut_low'); cut = None if cy is None else (lambda X: (X[:, 1] < cy))
        if cut is not None: X = self.rig.skin(P, w, self.M["stand"]); arm = w[:, [i for i, b in enumerate(self.rig.bones) if "Arm" in b or "Hand" in b]].sum(1); keep = ~(cut(X[T].mean(1)) & (arm[T].mean(1) < .5)); T = T[keep]
        if cut is not None and self.lod: X = self.rig.skin(P, w, self.M['stand']); lo_ = (X[:, 1] < cy + .010) & (arm < .5) & ~np.isin(Gl.pid, [i for i, p in enumerate(G.pieces) if p.name.startswith('sleeve')]); X[lo_, 1] = cy + .010; P = P.copy(); P[lo_] = self.rig.unskin(X[lo_], w[lo_], self.M['stand']) # a coarse level's tail ends at the belt too, not in spikes below it
        if self.spec.get('cut_band'): X = self.rig.skin(P, w, self.M['stand']); lo, hi = self.spec['cut_band']; arm = w[:, [i for i, b_ in enumerate(self.rig.bones) if 'Arm' in b_ or 'Hand' in b_]].sum(1); T = T[~((X[T][:, :, 1].min(1) > lo) & (X[T][:, :, 1].max(1) < np.where(np.abs(X[T][:, :, 0]).min(1) > .095, hi + .09, hi)) & (arm[T].max(1) < .5) & (np.abs(X[T][:, :, 0]).max(1) < .24))] # what a waistcoat covers completely isn't there
        if self.spec.get('cut_arms'): arm = w[:, [i for i, b_ in enumerate(self.rig.bones) if 'Arm' in b_ or 'Hand' in b_]].sum(1); X = self.rig.skin(P, w, self.M['stand']); T = T[(arm[T].min(1) < .35) & (np.abs(X[T][:, :, 0]).max(1) < .15)] # only what shows in a jacket's opening
        if self.spec.get('cut_leg'): X = self.rig.skin(P, w, self.M['stand']); T = T[X[T][:, :, 1].max(1) > self.spec['cut_leg']]
        used = np.unique(T); remap = np.full(Gl.n, -1); remap[used] = np.arange(len(used))
        D2 = D * 1.; self.low = dict(tri_all=Gl.tri, G=Gl, P=P, N=N, W=w, D=D, M=M, imp=imp, uv=uv, hang=hang)
        m.add(remap[T], P=P[used], N=N[used], Tn=Tn[used], uv=uv[used], part=part[used], hang=hang[used], W=w[used], D=D[used], M=np.stack([M, imp], 2)[used]); return Gl
    def bands(self, m, lod):
        Lw = self.low; G = Lw['G']
        for bi, b in enumerate(self.spec.get('bands', [])):
            if b.get('lod', 9) < lod: continue
            if b.get('kind') == 'collar': self.collar(m, lod, bi, b); continue
            q = self.loop(G, b); q = q[::b['step']] if False else q; P, N = Lw['P'][q], Lw['N'][q]; closed = G.weld[q[0]] == G.weld[q[-1]]; n = len(q)
            d = np.roll(P, -1, 0) - np.roll(P, 1, 0)
            if closed: d[0] = d[-1] = P[1] - P[-2]
            else: d[0] = P[1] - P[0]; d[-1] = P[-1] - P[-2]
            d = norm(d); N = norm(N - d * (N * d).sum(1, keepdims=True)); U = np.cross(N, d); A = b.get('axis')
            # up = away from the edge, into the cloth: toward the piece's own inside
            c = np.array([Lw['P'][G.start[p][0]:G.start[p][1]].mean(0) for p, *_ in b['edges']]).mean(0); 
            if ((c - P) * U).sum() < 0: U = -U
            k = max(1, b.get('smooth', 2))
            for _ in range(k):
                for V in (N, U): V[1:-1] = (V[:-2] + 2 * V[1:-1] + V[2:]) / 4
                if closed:
                    for V in (N, U): V[0] = V[-1] = (V[1] + 2 * V[0] + V[-2]) / 4
                N, U = norm(N), norm(U)
            if b.get('level') and closed: # a cuff runs square round the sleeve and clears all of it that it covers, whatever its edge does at the seam
                ax = norm(U[:-1].mean(0)[None])[0]; c0 = P[:-1].mean(0)
                if self.spec.get('snug'): c0, ax = self.on_arm(c0) # up the arm, whatever a coarse edge says
                up_ = max(p_[0] for p_ in b['profile']); f1 = norm(np.cross(ax, [.3, .2, .9])[None])[0]; f2 = np.cross(ax, f1); ang = lambda V: np.arctan2(V @ f2, V @ f1)
                own = np.concatenate([np.arange(*G.start[p][:2]) for p, *_ in b['edges']]); V = Lw['P'][own] - c0; s_ = V @ ax; V = V[(s_ > -.02) & (s_ < up_ + .01)]; av_, rv = ang(V), np.hypot(V @ f1, V @ f2); lo_ = np.quantile((P - c0) @ ax, .3); t_ = ang(P - c0); g_ = np.unwrap(ang(P - P[:-1].mean(0))); l_ = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; t_ = t_[0] + (1 if g_[-1] >= g_[0] else -1) * 2 * np.pi * l_ / l_[-1] # evenly round, or a crumpled edge doubles back on itself
                R_ = np.array([rv[np.abs((av_ - a + np.pi) % (2 * np.pi) - np.pi) < .25].max(initial=.02) for a in t_[:-1]])
                for _ in range(3): R_ = np.maximum(R_, (np.roll(R_, 1) + np.roll(R_, -1)) / 2)
                for _ in range(2): R_ = (np.roll(R_, 1) + 2 * R_ + np.roll(R_, -1)) / 4
                N = np.cos(t_)[:, None] * f1 + np.sin(t_)[:, None] * f2; P = c0 + ax * lo_ + N * np.r_[R_, R_[0]][:, None]; U = np.tile(ax, (n, 1)); d_ = np.cross(U, N); d = d_ * np.sign((d_ * d).sum())
            pr = np.array(b['profile'], float); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pr, axis=0), axis=1))]; r = len(pr); along = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
            if along[-1] < .01: continue # a cuff so coarse that its ring has closed to a point
            along *= b['len'] / along[-1]
            if lod == 2: keep = [0, r // 2, r - 1]; pr, s, r = pr[keep], s[keep], 3
            X = (P[:, None] + U[:, None] * pr[None, :, :1] + N[:, None] * pr[None, :, 1:]).reshape(-1, 3); org = np.array(self.at[len(self.G.pieces) + bi]); uv = (np.stack(np.broadcast_arrays(along[:, None], s[None]), 2).reshape(-1, 2) + org) / self.side
            I = np.arange(n * r).reshape(n, r); t = np.concatenate([np.stack([I[:-1, :-1], I[1:, :-1], I[1:, 1:]], -1).reshape(-1, 3), np.stack([I[:-1, :-1], I[1:, 1:], I[:-1, 1:]], -1).reshape(-1, 3)])
            pd = np.gradient(pr, axis=0); nn = norm(np.c_[-pd[:, 1], pd[:, 0]]); NN = norm((U[:, None] * nn[None, :, :1] + N[:, None] * nn[None, :, 1:]).reshape(-1, 3))
            fn = np.cross(X[t[:, 1]] - X[t[:, 0]], X[t[:, 2]] - X[t[:, 0]])
            if (fn * NN[t[:, 0]]).sum() < 0: t = t[:, ::-1]
            if b.get('invert'): NN = -NN; t = t[:, ::-1]
            q2 = np.repeat(q, r); B_ = norm(np.repeat(d, r, 0)); sg = np.sign((np.cross(NN, B_) * (U[:, None] * norm(pd)[None, :, :1] + N[:, None] * norm(pd)[None, :, 1:]).reshape(-1, 3)).sum(1)); 
            m.add(t, P=X, N=NN, Tn=np.c_[B_, sg], uv=uv, part=np.full(n * r, b['part']), hang=Lw['hang'][q2], W=Lw['W'][q2], D=Lw['D'][q2], M=np.stack([Lw['M'], Lw['imp']], 2)[q2])
    def collar(self, m, lod, bi, b):
        """A collar built along the draped neckline: a stand rising from it and, turned down, a leaf that comes to rest just over the
        cloth, its points drawn forward. Stiffened collars don't fall like cloth: they are shaped, so this one is too."""
        from pattern import rays
        Lw = self.low; G = Lw['G']; q = self.loop(G, b); X0 = self.rig.skin(Lw['P'], Lw['W'], self.M['stand']); P = X0[q]; n = len(q); st, lf = b['st'], b.get('lf', 0)
        for _ in range(3): P[1:-1] = (P[:-2] + 2 * P[1:-1] + P[2:]) / 4
        if b.get('closed'): P[0] = P[-1] = (P[1] + P[-2]) / 2 # a band knitted in one, with no opening
        along = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; s = along / along[-1]; e = np.minimum(s, 1 - s) * along[-1] # metres from the nearer end (the throat)
        c = np.array([0, 0, P[:, 2].mean() - .004]); o = (P - c) * [1, 0, 1]; o = norm(o); d = norm(np.gradient(P, axis=0)); up = np.array([0, 1., 0]) + o * b.get('lean', -.12); up = norm(up)
        h = st * (1 - .30 * np.exp(-(e / .03) ** 2) * bool(lf)); base = P - up * .004; top = base + up * (h + .004)[:, None]; t = .0026; rows = [base - o * .001, base + up * (h * .55)[:, None] - o * .001, top - up * .002 - o * .0008]
        B_ = self.rig.meshes['body']; bx = self.rig.skin(B_['P'], B_['W'], self.M['stand']); nk = bx[np.abs(bx[:, 1] - P[:, 1].mean()) < .14] # it clears the neck inside it
        push = np.zeros(n)
        for x in rows:
            for j in range(n): v_ = nk[np.abs(nk[:, 1] - x[j, 1]) < .014] - x[j]; side = np.abs(v_ @ np.cross(o[j], [0, 1., 0])) < .010; e_ = (v_[side] @ o[j]).max(initial=-1); push[j] = max(push[j], min(e_ + .003, .016) if e_ < .025 else 0)
        push = np.array([push[max(0, j - 2):j + 3].max() for j in range(n)])
        for _ in range(3): push[1:-1] = (push[:-2] + 2 * push[1:-1] + push[2:]) / 4
        if b.get('closed'): push[0] = push[-1] = max(push[0], push[-1])
        rows = [x + o * (push * f_)[:, None] for x, f_ in zip(rows, (.5, 1, 1))]
        top = rows[2] + up * .002 + o * .0008
        T = Lw['tri_all']; torso = np.isin(G.pid[T[:, 0]], [i for i, p in enumerate(G.pieces) if p.part == 'body']); T = T[torso]
        if lf:
            pt = np.exp(-(e / .030) ** 2); W = lf * (1 + b.get('point', .18) * pt); fwd = d * np.where(s < .5, -1, 1)[:, None]; crest = top + o * .0022 + up * .0012
            def leaf(phi, k): f = k[..., None] if np.ndim(k) else k; r = (W * k if np.ndim(k) == 0 else W * k); return crest + o * (np.cos(phi) * r + .0018 * np.sin(np.pi * min(1, float(np.max(k)))))[:, None] - np.array([0, 1., 0]) * (np.sin(phi) * r)[:, None] + fwd * (b.get('flare', .02) * pt * float(np.max(k)) ** 1.5)[:, None]
            lo, hi = np.zeros(n) - .2, np.full(n, 1.45)
            for _ in range(18): # how far it can fall before it rests on the shirt
                mid = (lo + hi) / 2; ok = np.ones(n, bool)
                for k in (.35, .7, 1.): Q = leaf(mid, k); g = rays(Q + [0, .25, 0], np.tile([0, -1., 0], (n, 1)), X0, T, .6); ok &= (g > .25 + .0035) | (g > .59)
                lo = np.where(ok, mid, lo); hi = np.where(ok, hi, mid)
            phi = lo
            for _ in range(4): phi[1:-1] = np.minimum(phi[1:-1], (phi[:-2] + phi[2:]) / 2)
            for _ in range(2): phi[1:-1] = (phi[:-2] + 2 * phi[1:-1] + phi[2:]) / 4
            K = (.12, .4, .7, .96, 1.) if lod == 0 else (.2, .65, 1.) if lod == 1 else (.5, 1.); L = [leaf(phi, k) for k in K]; nr = norm(np.cross(d, L[-1] - L[0])); nr *= np.sign((nr * (o + [0, .6, 0])).sum(1))[:, None]
            rows += [top + up * .0012 + o * .0006] + [x + nr * t * .3 for x in L[:-1]] + [L[-1] + nr * .0002, L[-1] - nr * t + (L[-2] - L[-1]) * .03, L[0] * .45 + L[-1] * .55 - nr * t]
        else: rows += [top + o * .0008, top - up * .0015 + o * t, base + up * (h * .5)[:, None] + o * t, base + o * t + up * .003]
        if lod == 2 and not lf: rows = [rows[0], rows[3], rows[-1]]
        R = np.stack(rows, 1); r = R.shape[1]; sr = np.r_[0, np.cumsum(np.linalg.norm(np.diff(R, axis=1), axis=2).mean(0))]; sr *= b['h'] / sr[-1]; al = along * b['len'] / along[-1]
        from pattern import nearest; w0 = Lw['W'][q]; Z = R.reshape(-1, 3); W_ = np.repeat(w0, r, 0); I = np.arange(n * r).reshape(n, r); tr = np.concatenate([np.stack([I[:-1, :-1], I[1:, :-1], I[1:, 1:]], -1).reshape(-1, 3), np.stack([I[:-1, :-1], I[1:, 1:], I[:-1, 1:]], -1).reshape(-1, 3)])
        N = norm(vnormals(Z, tr)); mid = I[:, min(r - 1, 5 if lf and lod == 0 else r - 2)] # which way is out
        if (N[mid] * (o + [0, .6, 0])).sum() < 0: N = -N; tr = tr[:, ::-1]
        rest = self.rig.unskin(Z, W_, self.M['stand']); Nr = norm(self.rig.turn_back(N, W_, self.M['stand'])); along_ = norm(self.rig.turn_back(np.repeat(d, r, 0), W_, self.M['stand'])); Tn = norm(along_ - Nr * (along_ * Nr).sum(1, keepdims=True)); dv = norm(np.gradient(R, axis=1).reshape(-1, 3)); dv = self.rig.turn_back(dv, W_, self.M['stand']); sg = np.sign((np.cross(Nr, Tn) * dv).sum(1)); sg[sg == 0] = 1
        org = np.array(self.at[len(self.G.pieces) + bi]); uv = (np.stack(np.broadcast_arrays(al[:, None], sr[None]), 2).reshape(-1, 2) + org) / self.side; q2 = np.repeat(q, r); b['edge'] = float(sr[-3]) if lf else float(sr[min(3, r - 1)])
        m.add(tr, P=rest, N=Nr, Tn=np.c_[Tn, sg], uv=uv, part=np.full(n * r, b['part']), hang=np.zeros(n * r), W=W_, D=Lw['D'][q2], M=np.stack([Lw['M'], Lw['imp']], 2)[q2])
    def frame(self, piece, uv):
        """The surface at a pattern point: rest place, normal, across, down the cloth, and a function that samples point data there."""
        i = [p.name for p in self.G.pieces].index(piece); a, b = self.G.start[piece]; j = a + np.linalg.norm(self.G.uv[a:b] - uv, axis=1).argmin(); return j
    def trims(self, m, lod):
        """Buttons: small domed discs set on the cloth."""
        if lod > 1: return
        for t in self.spec.get('trims', []):
            j = self.frame(t['piece'], np.array(t['at'])); c, N = self.rest[j], norm(self.nr['stand'][j] * .5 + self.base[j]); x = norm(np.cross([0, 1., 0], N)); y = np.cross(N, x); r, k = t.get('r', .0058), (12 if lod == 0 else 6); h = t.get('h', .0028); c = c + N * t.get('z', 0); th = np.arange(k) / k * 2 * np.pi; ring = lambda R, z: c + (np.cos(th)[:, None] * x + np.sin(th)[:, None] * y) * R + N * z
            P = np.vstack([ring(r, .0005), ring(r, h * .7), ring(r * .72, h), ring(r * .6, h * .72), (c + N * h * .66)[None]]); o = norm(np.cos(th)[:, None] * x + np.sin(th)[:, None] * y); NN = np.vstack([o, norm(o + N * .5), norm(N + o * .1), norm(N - o * .35), N[None]]); T = []
            for a in range(3):
                for q in range(k): u, v = a * k + q, a * k + (q + 1) % k; T += [[u, v, v + k], [u, v + k, u + k]]
            for q in range(k): T.append([3 * k + q, 3 * k + (q + 1) % k, 4 * k])
            n = len(P); m.add(T, P=P, N=NN, Tn=np.tile(np.r_[x, 1], (n, 1)), uv=np.zeros((n, 2)) - 1, part=np.full(n, t['part']), hang=np.full(n, self.hang[j] if getattr(self, 'hang', None) is not None else 0.), W=np.tile(self.w[j], (n, 1)), D=np.tile(self.D[j], (n, 1, 1)), M=np.tile(np.stack([self.mask[j], self.imp[j]], 1), (n, 1, 1)))
    def mesh(self, h, lod): self.lod = lod; m = Mesh(); self.cloth(h, m); self.bands(m, lod); self.trims(m, lod); return m.done()

    # ---- the maps ----
    def raster(self, uv, T, size):
        t = np.zeros(size * size, np.int32); b = np.zeros((size * size, 3), np.float32); u = np.ascontiguousarray(uv * size, np.float32); T = np.ascontiguousarray(T, np.int32); lib().raster(_p(u), _p(T), len(T), size, size, _p(t), _p(b)); return t, b
    def maps(self, low, size):
        """-> hanging normals, joint normals (tangent space of the light mesh), shade (hollows), wear; float images size x size."""
        G = self.G; uvh = np.vstack([self.atlas(i, G.uv[G.start[p.name][0]:G.start[p.name][1]]) for i, p in enumerate(G.pieces)]); t, b = self.raster(uvh, G.tri, size); lt, lb = self.raster(low['uv'], low['tri'], size); on = (t >= 0) & (lt >= 0); I = np.where(on)[0]; hv = G.tri[t[I]]; hb = b[I]; lv = low['tri'][lt[I]]; l_ = lb[I]
        ip = lambda V: np.einsum('ij,ij...->i...', hb, V[hv]); N = norm(np.einsum('ij,ijk->ik', l_, low['N'][lv])); Tn = np.einsum('ij,ijk->ik', l_, low['Tn'][lv]); sg = np.sign(Tn[:, 3]); Tx = norm(Tn[:, :3] - N * (Tn[:, :3] * N).sum(1, keepdims=True)); By = np.cross(N, Tx) * sg[:, None]
        uv = ip(G.uv); pid = G.pid[hv[:, 0]]; H = np.zeros(size * size); W_ = np.zeros(size * size); A_ = np.ones(size * size)
        for i, p in enumerate(G.pieces):
            q = pid == i
            if q.any(): h, w, a = self.detail(p, uv[q]); H[I[q]] = h; W_[I[q]] = w; A_[I[q]] = a
        H = H.reshape(size, size); px = self.side / size; gx = (np.roll(H, -1, 1) - np.roll(H, 1, 1)) / (2 * px); gy = (np.roll(H, -1, 0) - np.roll(H, 1, 0)) / (2 * px); gx, gy = gx.ravel()[I], gy.ravel()[I]; lim = 1.2; gx, gy = np.clip(gx, -lim, lim), np.clip(gy, -lim, lim)
        def tan(n): q = norm(ip(n)); v = np.c_[(q * Tx).sum(1), (q * By).sum(1), (q * N).sum(1)]; v[:, 2] = np.maximum(v[:, 2], .15); v = norm(v); return norm(np.c_[v[:, 0] - gx * v[:, 2], v[:, 1] - gy * v[:, 2], v[:, 2]])
        w = np.maximum(self.mask, 1e-4) ** 2; fx = np.zeros((G.n, 3))
        for k in self.keys: a = 2 * KEYS.index(k); fx += self.nr[k] * (w[:, a] + w[:, a + 1])[:, None]
        fx = norm(fx + self.nr['stand'] * .02)
        # hollows: how far a point lies under its neighbourhood's own surface, at two reaches
        P = self.S['stand'].astype(float); n = self.nw['stand']; cav = 0
        for r, k in ((.012, .0022), (.035, .009)): s = smooth(P, self.L, int((r / G.h) ** 2 * 2), G.weld); cav = cav + np.clip(((s - P) * norm(smooth(n, self.L, int((r / G.h) ** 2), G.weld))).sum(1) / k, -.6, 2) * .5
        cav = cav * np.array([.25 if p.kw.get('fold') else 1. for p in G.pieces])[G.pid]; ao = np.exp(-np.maximum(0, ip(cav)) * .55) * A_[I]; crest = np.clip(-ip(cav), 0, 1)
        out = [np.tile(np.array([0, 0, 1.]), (size * size, 1)) for _ in range(2)] + [np.ones(size * size), np.zeros(size * size)]
        out[0][I] = tan(self.nr['stand']); out[1][I] = tan(fx); out[2][I] = ao; out[3][I] = np.clip(W_[I] + crest * .25, 0, 1); used = on.copy()
        for bi, bd in enumerate(self.spec.get('bands', [])): # the bands' own strips: stitches along them
            o = np.array(self.at[len(G.pieces) + bi]) / px; x0, y0 = o.astype(int) - 3; x1, y1 = (o + np.array([bd['len'], bd['h']]) / px).astype(int) + 4; yy, xx = np.mgrid[y0:y1, x0:x1]; s = (yy + .5) * px - self.at[len(G.pieces) + bi][1]; a = (xx + .5) * px - self.at[len(G.pieces) + bi][0]; h = np.zeros(s.shape)
            for st in (list(bd.get('stitch', [])) + ([bd['edge'] - .0055] if bd.get('edge') and bd.get('kind') == 'collar' and bd.get('lf') else [])): h += .0005 * np.exp(-((s - st) / .0009) ** 2) * (np.mod(a, .0034) < .0024) - .0004 * np.exp(-((s - st) / .0022) ** 2)
            c = noise2(np.c_[a.ravel() / .021, s.ravel() / .03], 5).reshape(s.shape); h += bd.get('crumple', .0006) * c; gy_, gx_ = np.gradient(h, px); J = (yy * size + xx).ravel(); v = norm(np.stack([-gx_, -gy_, np.ones_like(h)], -1).reshape(-1, 3)); out[0][J] = v; out[1][J] = v; sh = np.interp(s.ravel(), *bd.get('shade', ([0, 1], [1, 1]))); out[2][J] = sh; out[3][J] = np.clip(bd.get('wear', .35) * (.5 + c.ravel()), 0, 1); used[J] = True
        # fill round the islands so mips don't bleed
        from scipy.ndimage import distance_transform_edt; j = distance_transform_edt(~used.reshape(size, size), return_distances=False, return_indices=True); j = (j[0] * size + j[1]).ravel(); return [o[j].reshape((size, size) + o.shape[1:]) for o in out]
    def detail(self, p, uv):
        """Seams, stitches, patches on a piece, as a height (m), wear (0..1) and shade, at pattern points."""
        h = np.zeros(len(uv)); w = np.zeros(len(uv)); a = np.ones(len(uv)); sp_ = self.spec; E = dict(p.edges); sewn = {e for s in self.G.seams for (q, e) in s[:2] if q == p.name}
        cr = sp_.get('crumple', .0004)
        if cr: # a worn cloth's small creases: ridged noise, two sizes
            q = uv + .012 * np.c_[noise2(uv / .05, 3), noise2(uv / .05, 4)]
            for s, k in ((.045, 1.), (.02, .45)): h += cr * k * (1 - np.abs(2 * noise2(q / s, int(1000 * s) + len(p.name)) - 1)) ** 2 * noise2(uv / .11, 9)
        for e, line in E.items():
            if e in sp_.get('noseam', {}).get(p.name, ()): continue
            d = edge_dist(uv, line, False)
            if e in sewn:
                s = uv @ np.array([1., .7]); h += -.0007 * np.exp(-(d / .0014) ** 2) + .0004 * np.exp(-((d - .004) / .003) ** 2) + sp_.get('pucker', .0005) * .45 * np.exp(-d / .010) * np.sin(s * 2 * np.pi / .023 + 9 * noise2(uv / .035, 2)) * noise2(uv / .06, 4); a *= 1 - .35 * np.exp(-(d / .0022) ** 2); w += .18 * np.exp(-(d / .006) ** 2)
            for r in sp_.get('topstitch', {}).get((p.name, e), sp_.get('topstitch', {}).get(e, ())): h, a = self.stitch(h, a, d, uv, r)
        if sp_.get('crease'): c0 = .1225 if p.part == 'front' else .12; d = np.abs(np.abs(uv[:, 0]) - c0); k = np.clip((-.18 - uv[:, 1]) / .12, 0, 1); h += .0016 * np.exp(-d / .006) * k; w += .15 * np.exp(-(d / .003) ** 2) * k
        for f in sp_.get('details', []):
            if f['piece'] not in (p.name, p.part): continue
            g = np.array(f['at'], float); g = g * [f.get('mx', 1), 1] if False else g; q = inside(uv, g); d = edge_dist(uv, g) * np.where(q, 1, -1); r = f.get('raise', .0015); h += r * np.clip(d / .0018 + .5, 0, 1); a *= 1 - f.get('shadow', .45) * np.exp(-(np.minimum(0, d + .0005) / .003) ** 2) * (d < .001); w += .45 * np.exp(-((d - .002) / .003) ** 2)
            for s in f.get('stitch', (.0035,)): h, a = self.stitch(h, a, np.where(q, d, 1), uv, s)
        for x, y, r, k in sp_.get('worn', {}).get(p.part, ()): w += k * np.exp(-(((uv[:, 0] - x) ** 2 + (uv[:, 1] - y) ** 2) / r ** 2))
        return h, w * (.55 + .9 * noise2(uv / .014, 6)), a
    def stitch(self, h, a, d, uv, r): s = uv[:, 0] + uv[:, 1]; k = np.exp(-((d - r) / .0009) ** 2); return h + .0005 * k * (np.mod(s, .0034) < .0023) - .0005 * np.exp(-((d - r) / .0024) ** 2), a * (1 - .12 * k)
