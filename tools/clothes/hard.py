"""Leather and metal: boots, shoes, belts, straps. Each is a smooth surface over a flat chart (metres), with its detail (creases,
toe caps, eyelets, stitches) as height on the chart, baked to the same two maps as cloth. No draping."""
import numpy as np
from bake import norm, pack, noise2, KEYS, vnormals
from rig import outward
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
bump = lambda x, c, w: np.exp(-((x - c) / w) ** 2)
def cr(xs, ys):
    from scipy.interpolate import PchipInterpolator; return PchipInterpolator(xs, ys, extrapolate=True)

class Hard:
    """Charts of a hard garment: add(name, W, H, at(u, v) -> xyz, height(u, v), weights(xyz, u, v), part, grid) then build(lod)."""
    def __init__(self, rig): self.rig, self.c, self.solids = rig, [], []; self.out = outward(rig.J)
    def chart(self, W, H, at, grid, weights, height=None, wear=None, shade=None, part=0, mirror=True, close=False, only=9, inner=False): self.c.append(dict(W=W, H=H, at=at, grid=grid, w=weights, h=height, wear=wear, shade=shade, part=part, mirror=mirror, close=close, only=only, inner=inner))
    def solid(self, P, T, W, part, mirror=False, only=0): self.solids.append((np.asarray(P, float), np.asarray(T), W, part, mirror, only))
    def layout(self): pass # the sheet places the charts of every piece together
    def flipx(self, P): return P * [-1, 1, 1]
    def swap(self, W): r = self.rig; k = [r.index[b.replace('Left', 'R_').replace('Right', 'Left').replace('R_', 'Right') if ('Left' in b or 'Right' in b) else {'LThumb': 'RThumb', 'RThumb': 'LThumb', 'LHipJoint': 'RHipJoint', 'RHipJoint': 'LHipJoint'}.get(b, b)] for b in r.bones]; return W[:, k]
    def mesh(self, lod):
        out = {k: [] for k in ('P', 'N', 'Tn', 'uv', 'part', 'hang', 'W', 'tri')}; n = 0
        def put(P, N, Tn, uv, part, W, T):
            nonlocal n; k = len(P); [out[a].append(b) for a, b in (('P', P), ('N', N), ('Tn', Tn), ('uv', uv), ('part', np.full(k, part)), ('hang', np.zeros(k)), ('W', W), ('tri', T + n))]; n += k
        for i, c in enumerate(self.c):
            if c['only'] < lod: continue
            gu, gv = c['grid'] if isinstance(c['grid'][0], int) else c['grid'][0]; f = (1, .6, .34)[lod]; gu, gv = max(3 if not c['close'] else 6, round(gu * f)), max(1, round(gv * f)); sv = c['grid'][1](gv) if not isinstance(c['grid'][1], int) else np.linspace(0, 1, gv + 1); gv = len(sv) - 1; su = np.linspace(0, 1, gu + 1)
            U, V = np.meshgrid(su, sv, indexing='ij'); u, v = U.ravel(), V.ravel(); P = c['at'](u, v); e = 1e-3; du = c['at'](np.minimum(u + e, 1), v) - c['at'](np.maximum(u - e, 0), v); dv = c['at'](u, np.minimum(v + e, 1)) - c['at'](u, np.maximum(v - e, 0))
            if c['close']: a = c['at']((u + e) % 1, v) - c['at']((u - e) % 1, v); du = a
            N = norm(np.cross(du, dv)); bad = np.linalg.norm(np.cross(du, dv), axis=1) < 1e-14
            if bad.any(): j = np.where(~bad)[0]; from scipy.spatial import cKDTree; N[bad] = N[j[cKDTree(P[j]).query(P[bad])[1]]]
            I = np.arange((gu + 1) * (gv + 1)).reshape(gu + 1, gv + 1); T = np.concatenate([np.stack([I[:-1, :-1], I[1:, :-1], I[1:, 1:]], -1).reshape(-1, 3), np.stack([I[:-1, :-1], I[1:, 1:], I[:-1, 1:]], -1).reshape(-1, 3)])
            fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); T = T[np.linalg.norm(fn, axis=1) > 1e-10]
            # face out: away from the bone (the inside of a boot's top: toward it)
            if ((N * self.out(P)).sum(1).mean() < 0) != bool(c['inner']): N = -N; T = T[:, ::-1]
            t = norm(du - N * (du * N).sum(1, keepdims=True)); s = np.sign((np.cross(N, t) * dv).sum(1)); s[s == 0] = 1; uv = (np.c_[u * c['W'], v * c['H']] + self.at[i]) / self.side; W = c['w'](P, u, v); W = W / W.sum(1, keepdims=True); put(P, N, np.c_[t, s], uv, c['part'], W, T)
            if c['mirror']: put(self.flipx(P), self.flipx(N), np.c_[self.flipx(t), -s], uv, c['part'], self.swap(W), T[:, ::-1])
        for P, T, W, part, mir, only in self.solids:
            if only < lod: continue
            Q = P[T].reshape(-1, 3); T2 = np.arange(len(Q)).reshape(-1, 3); N = norm(np.repeat(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]), 3, 0)); vn = norm(vnormals(P, T))[T].reshape(-1, 3); N = norm(np.where((N * vn).sum(1, keepdims=True) > .8, vn, N)); t = norm(np.cross([.13, .97, .2], N)); Wq = W[T].reshape(-1, W.shape[1]); uv = np.full((len(Q), 2), -1.); put(Q, N, np.c_[t, np.ones(len(Q))], uv, part, Wq, T2)
            if mir: put(self.flipx(Q), self.flipx(N), np.c_[self.flipx(t), np.ones(len(Q))], uv, part, self.swap(Wq), T2[:, ::-1])
        r = {k: np.concatenate(v) for k, v in out.items()}; r['D'] = np.zeros((n, 2 * len(KEYS), 3)); r['M'] = np.zeros((n, 2 * len(KEYS), 2)); r['tri'] = r['tri'].astype(np.int32); return r
    def maps(self, size, A, ao, wear):
        px = self.side / size
        for i, c in enumerate(self.c):
            x0, y0 = (np.array(self.at[i]) / px).astype(int) - 3; x1, y1 = ((np.array(self.at[i]) + [c['W'], c['H']]) / px).astype(int) + 4; x0, y0 = max(0, x0), max(0, y0); yy, xx = np.mgrid[y0:min(size, y1), x0:min(size, x1)]; u = ((xx + .5) * px - self.at[i][0]) / c['W']; v = ((yy + .5) * px - self.at[i][1]) / c['H']; sh = u.shape; u, v = np.clip(u, 0, 1).ravel(), np.clip(v, 0, 1).ravel()
            h = c['h'](u, v).reshape(sh) if c['h'] else np.zeros(sh); gy, gx = np.gradient(h, px); s = np.s_[yy[0, 0]:yy[-1, 0] + 1, xx[0, 0]:xx[0, -1] + 1]; A[s] = norm(np.stack([-gx, -gy, np.ones(sh)], -1))
            from scipy.ndimage import gaussian_filter; cav = (gaussian_filter(h, .004 / px) - h) / .0012; ao[s] = np.exp(-np.clip(cav, 0, 3) * .5) * (c['shade'](u, v).reshape(sh) if c['shade'] else 1); wear[s] = np.clip((c['wear'](u, v).reshape(sh) if c['wear'] else .2) + np.clip(-cav, 0, 1) * .35, 0, 1)

def sheet(H):
    """One sheet for every piece's charts. -> places, side (m)"""
    sizes = [(c['W'], c['H']) for h in H for c in h.c]; at, side = pack(sizes, .006); k = 0
    for h in H: h.at = at[k:k + len(h.c)]; h.side = side; k += len(h.c)
    return at, side
def sheet_maps(H, size):
    A = np.zeros((size, size, 3)); A[..., 2] = 1; ao, wear = np.ones((size, size)), np.zeros((size, size))
    for h in H: h.maps(size, A, ao, wear)
    return A, A.copy(), ao, wear

def weights(rig, n, **w):
    W = np.zeros((n, len(rig.bones))); 
    for b, v in w.items(): W[:, rig.index[b]] += v
    return W

def stitch(x, along, at, pitch=.0032): return .0005 * bump(x, at, .0007) * (np.mod(along, pitch) < pitch * .7) - .0004 * bump(x, at, .002)

def boot(rig, height=.17, toe='cap', lace=True, sole=.022, dress=False, crease=1., **k):
    """A leather boot or shoe on the rest foot: rings that ride up the front from the toe over the vamp to the top of the shaft."""
    H = Hard(rig); A = rig.J['LeftFoot']; d = (rig.J['LeftToeBase'] - A) * [1, 0, 1]; d /= np.linalg.norm(d); a = np.array([d[2], 0, -d[0]]); y0 = sole; tp = .006 if dress else 0
    F = np.array([(.219 + tp, y0), (.226 + tp, y0 + .008), (.225 + tp, y0 + .017), (.215 + tp, .050), (.196, .0585), (.17, .063), (.14, .070), (.11, .083), (.085, .098), (.068, .114), (.0585, .135), (.055, .165), (.057, .21), (.064, .27), (.070, .33), (.073, .40)])
    F = F[F[:, 1] <= height + .001]; q = np.array([(.0585, .135), (.055, .165), (.057, .21), (.064, .27), (.070, .33), (.073, .40)]); 
    zt = float(np.interp(height, *np.array([(y, z) for z, y in F.tolist() + q.tolist()]).T)) if height > .1 else F[-1][0]; F = np.vstack([F, [zt, height]]) if height - F[-1][1] > .002 else F
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(F, axis=0), axis=1))]; L = s[-1]; fz, fy = cr(s / L, F[:, 0]), cr(s / L, F[:, 1])
    # the back of each ring: it climbs the heel as the front climbs the vamp
    top = height + (0 if height > .1 else .012); by = lambda t: y0 + (top - y0) * (np.clip(t, 0, 1) ** (1.25 if height > .12 else 1.05)); bz = cr([y0, .035, .055, .08, .115, .15, .2, .25, .3, .4], [-.069, -.0745, -.0745, -.070, -.0615, -.058, -.066, -.078, -.088, -.090])
    med = cr([-.08, -.066, -.045, -.01, .03, .07, .105, .135, .165, .195, .215, .235], [0, .023, .034, .035, .036, .045, .057, .0625, .0635, .057, .038, 0]); lat = cr([-.08, -.066, -.045, -.01, .03, .07, .105, .135, .165, .195, .215, .235], [0, .022, .034, .039, .042, .046, .0495, .0495, .045, .034, .020, 0])
    if dress: m0, l0 = med, lat; med = lambda z: m0(z) * (.97 - .05 * sm(.1, .2, z)); lat = lambda z: l0(z) * (.95 - .05 * sm(.1, .2, z))
    if height > .24: # a tall boot fits the calf it was made for
        B = rig.meshes['body']; lw = B['W'][:, [rig.index['LeftLeg'], rig.index['LeftFoot']]].sum(1) > .6; X = (B['P'] - A * [1, 0, 1])[lw]; X = np.c_[X @ a, X[:, 1], X @ d]; ys = np.arange(.16, height + .01, .03); rows_ = [X[np.abs(X[:, 1] - y) < .03] for y in ys]; mid = np.array([[(q[:, 0].min() + q[:, 0].max()) / 2, np.ptp(q[:, 0]) / 2, q[:, 2].min(), q[:, 2].max()] for q in rows_]); mid = np.vstack([(mid[max(0, i - 1)] + 2 * mid[i] + mid[min(len(mid) - 1, i + 1)]) / 4 for i in range(len(mid))])
    calf = cr([.05, .1, .13, .16, .2, .25, .3, .4], [.040, .0385, .037, .0385, .045, .055, .0605, .061]); topy = cr(F[::-1][-8:][:, 0] if False else np.array(sorted({float(z): float(y) for z, y in F[3:min(len(F), 11)]}.items()))[:, 0], np.array(sorted({float(z): float(y) for z, y in F[3:min(len(F), 11)]}.items()))[:, 1])
    tall = height > .24
    if tall:
        ease = .009; f0, b0_, c0_ = fz, bz, calf; T_ = lambda y: sm(.12, .20, y); I = lambda y, k: np.interp(y, ys, mid[:, k]); fz = lambda v: f0(v) * (1 - T_(fy(v))) + (I(fy(v), 3) + ease) * T_(fy(v)); bz = lambda y: b0_(np.minimum(y, .4)) * (1 - T_(y)) + (I(y, 2) - ease) * T_(y); calf = lambda y: c0_(np.minimum(y, .4)) * (1 - T_(y)) + (I(y, 1) + ease) * T_(y); shift = lambda y: I(y, 0) * T_(y)
    def local(u, v):
        th = u * 2 * np.pi; c, s_ = np.cos(th), np.sin(th) # u = 0 behind (the back seam), 1/2 at the front
        zf, yf = fz(v), fy(v); yb = by(v); zb = bz(yb); k = .5 - .5 * c; e = np.sign(-c) * np.abs(c) ** .9 * .5 + .5; z = zb + (zf - zb) * e; y = yb + (yf - yb) * sm(0, 1, e) if height > .1 else yb + (yf - yb) * e
        w = np.where(s_ >= 0, lat(z), med(z)); hz = np.where(z < .06, .2, np.maximum(y0 + .004, topy(np.clip(z, .06, .226)))); r = np.clip((y - y0) / (hz - y0), 0, 1); foot = w * np.maximum(0, 1 - r ** 3) ** (1 / 2.2); foot = np.where(z < .06, w, foot)
        zc, hl = (zf + zb) / 2, (zf - zb) / 2; ell = calf(np.maximum(y, .06)) * np.sqrt(np.maximum(0, 1 - ((z - zc) / hl) ** 2)); t = sm(.055, .115, y) * sm(.09, .055, z); endr = np.sqrt(np.maximum(0, 1 - np.abs(2 * e - 1) ** 6)); x = foot * (1 - t) * endr + ell * t; return np.c_[x * np.sign(s_ + 1e-9) + (shift(y) if tall else 0), y, z]
    W2 = lambda q: A * [1, 0, 1] + q[:, :1] * a + q[:, 1:2] * [0, 1, 0] + q[:, 2:3] * d
    def wts(P, u, v): q = P - A * [1, 0, 1]; z = q @ d; y = P[:, 1]; toe_ = sm(.085, .165, z) * sm(.10, .07, y); leg = sm(.085, .165, y); return weights(rig, len(P), LeftToeBase=toe_ * (1 - leg), LeftFoot=(1 - toe_) * (1 - leg), LeftLeg=leg)
    per = .52
    def feat(u, v):
        q = local(u, v); x, y, z = q.T; al = u * per; h = 0. * x; dc = np.abs(u - .5) # leather
        n = noise2(np.c_[al / .03, v * L / .012], 3); n2 = noise2(np.c_[al / .012, v * L / .006], 8); fr = sm(.30, .17, dc)
        if tall: h += crease * .0011 * (1 - np.abs(2 * noise2(np.c_[al / .10 + y * 3, y / .03], 12) - 1)) ** 3 * sm(.10, .16, y) * sm(height - .02, height - .12, y)
        h += crease * (-.0016 * bump(z + .004 * n, .128, .004) - .0013 * bump(z + .006 * n2, .114, .0035) - .0009 * bump(z + .005 * n, .101, .003)) * fr * sm(.045, .06, y) # where the toes bend
        if height > .1: h += crease * .0017 * (np.sin((y + .014 * n + .008 * np.sin(al * 30)) * 2 * np.pi / .021) * bump(y, .125, .03) + .7 * np.sin((y + .02 * n) * 2 * np.pi / .034) * sm(.15, .19, y) * sm(height, height - .06, y)) # the ankle's folds, the shaft's slouch
        if toe == 'cap': e = z - (.168 + .010 * (dc / .25) ** 2); f = sm(.05, .02, y - .02) * 0 + 1; h += f * (.0009 * sm(-.0006, .0006, e) + stitch(e, al, .003) + stitch(e, al, .0055)) * (z > .1)
        # the quarters lie over the vamp; the back stay; the top's rolled edge
        if height > .06: e = z - (.082 - .055 * sm(.05, .11, np.abs(x) / .05 * .05 + (.09 - y)) + .0 * y); on = (z < .13) & (y < .115); h += on * (.0011 * sm(.0006, -.0006, e) + stitch(-e, y + al, .003) + stitch(-e, y + al, .0058))
        h += .0008 * sm(.022, .019, np.minimum(u, 1 - u) * per) + stitch(np.minimum(u, 1 - u) * per, v * L, .0165); d1 = (1 - v) * L; h += .0012 * sm(.007, .004, d1) + stitch(d1, al, .0095)
        if lace: # the eyelet stays, their eyelets, and the tongue between them
            lo = .078; g = np.abs(x); on = sm(lo - .006, lo, y) * sm(.02, .035, z); h += on * (.0014 * sm(.0085, .0105, g) * sm(.034, .031, g) + stitch(g, y * 1.2, .0125) - .0018 * sm(.0095, .008, g))
        return h
    wearf = lambda u, v: (lambda q: np.clip(.75 * sm(.17, .225, q[:, 2]) * (.4 + noise2(np.c_[u * 40, v * 40], 4)) + .5 * bump(q[:, 2], .12, .025) * sm(.3, .15, abs(u - .5)) + .35 * sm(.045, .02, q[:, 1]) * noise2(np.c_[u * 60, v * 30], 5) + .3 * bump(q[:, 2], -.075, .012), 0, 1))(local(u, v))
    rows = lambda n: np.unique(np.r_[0, .035, .075, np.linspace(.12, 1, n - 2)]); H.chart(per, L, lambda u, v: W2(local(u, v)), ((34, max(9, round(L * 46))), rows), wts, feat, wearf, lambda u, v: 1 - .35 * sm(.02, 0, v), close=True)
    # inside of the shaft's top: a short dark return
    H.chart(per, .03, lambda u, v: W2(local(u, np.full_like(u, 1.)) * (1 - np.array([.10, 0, 0]) * v[:, None]) - np.array([0, .03, 0]) * v[:, None] + np.c_[0 * v, 0 * v, -(local(u, np.full_like(u, 1.))[:, 2] - .0) * .06 * v]), (34, 1), wts, None, None, lambda u, v: .35 - .25 * v, close=True, only=0, inner=True)
    # welt, sole and heel: the outline at the sole, stepped out, down and under
    base = lambda u: local(u, np.zeros_like(u)); yb_ = lambda z: np.where(z < -.012, 0., np.where(z < .0, .009, .008 * bump(z, .03, .03) + .011 * np.maximum(0, (z - .15) / .075) ** 2))
    prof = [(0, 1.0), (.0042, 1.), (.0052, .9), (.0048, .55), (.0052, .5), (.0042, .06), (.002, 0.)]; pl = np.array([0, .0045, .008, .016, .0175, .027, .03]) / .03
    def soleat(u, v):
        q = base(u); o = np.interp(v, pl, [p[0] for p in prof]) * (.75 if dress else 1); f = np.interp(v, pl, [p[1] for p in prof]); c = np.array([0, 0, .07]); n = norm((base(np.mod(u + .004, 1)) - base(np.mod(u - .004, 1)))[:, [0, 2]]); out_ = np.c_[-n[:, 1], n[:, 0]] * -1.; g = (out_ * (q[:, [0, 2]] - [0, .07])).sum(1); out_ *= np.sign(g)[:, None]; y = yb_(q[:, 2]); return W2(np.c_[q[:, 0] + out_[:, 0] * o, y + (y0 + .001 - y) * f, q[:, 2] + out_[:, 1] * o])
    H.chart(per, .03, soleat, ((34, 6), lambda n: pl if n >= 5 else np.array([0, .15, .9, 1.])), wts, lambda u, v: stitch(v * .03, u * per, .0024, .004) - .0006 * bump(v * .03, .0172, .0008), lambda u, v: .3 + .5 * noise2(np.c_[u * 50, v * 4], 2), lambda u, v: np.interp(v, [0, .1, .2, 1], [.5, .9, 1, .75]), part=1, close=True)
    H.chart(.3, .1, lambda u, v: (lambda P0, m: P0 + (m - P0) * v[:, None])(soleat(u, np.ones_like(u)), W2(np.c_[0 * u, yb_(base(u)[:, 2] * (1 - .0 * v)) + .0002, base(u)[:, 2]])), (34, 1), wts, None, None, lambda u, v: .6 + 0 * u, part=1, close=True, only=1)
    if lace: # laces crossing over the tongue, and a bow
        n = 5 if height > .12 else 3; ys = np.linspace(.083, min(height - .012, .150), n); ft = lambda y: np.interp(y, F[4:, 1], F[4:, 0]); 
        for i in range(n):
            for m in ((-1, 1) if i < n - 1 else (1,)):
                y1 = ys[i]; y2 = ys[i + 1] if i < n - 1 else ys[i]; r = 5; X = np.linspace(-.014, .014, r); yy = y1 + (y2 - y1) * (X * m / .028 + .5); zz = ft(yy) + .0035 + (.0008 if m > 0 else 0) - (X / .014) ** 2 * .0045; c = np.c_[X, yy, zz]; w_ = .0021; up = np.array([0, .75, -.65]) if y1 < .11 else np.array([0, 1., 0]); nr = np.array([0, .65, .75]) if y1 < .11 else np.array([0, 0, 1.]); P = np.vstack([c - up * w_, c + nr * .0013, c + up * w_]); T = []
                for j in range(r - 1): T += [[j, j + 1, j + 1 + r], [j, j + 1 + r, j + r], [j + r, j + 1 + r, j + 1 + 2 * r], [j + r, j + 1 + 2 * r, j + 2 * r]]
                Pw = W2(P); T = np.array(T); nn = np.cross(Pw[T[:, 1]] - Pw[T[:, 0]], Pw[T[:, 2]] - Pw[T[:, 0]]).sum(0); T = T if nn @ d > 0 else T[:, ::-1]; H.solid(Pw, T, wts(Pw, None, None), 2, mirror=True)
    H.layout(); H.parts = ['leather', 'sole', 'lace']; return H

def belt(rig, under, y=1.068, width=.042, buckle='frame', off=.0045, tail=True, **k):
    """A leather belt round the waist, over what is worn there (under: [(points, weights)] standing)."""
    H = Hard(rig); M = under['M']; P = np.vstack([p for p in under['P']]); q = P[np.abs(P[:, 1] - y) < width * .55]; c = np.array([0, (q[:, 2].min() + q[:, 2].max()) / 2]); th = np.arctan2(q[:, 0], q[:, 2] - c[1]); r = np.hypot(q[:, 0], q[:, 2] - c[1]); K = 72; R = np.zeros(K)
    for i in range(K): a = (i + .5) / K * 2 * np.pi - np.pi; m = np.abs((th - a + np.pi) % (2 * np.pi) - np.pi) < .09; R[i] = np.quantile(r[m], .97) if m.any() else 0
    for _ in range(4): R = np.maximum(R, (np.roll(R, 1) + np.roll(R, -1)) / 2 * .998)
    for _ in range(3): R = (np.roll(R, 1) + 2 * R + np.roll(R, -1)) / 4
    ang = (np.arange(K) + .5) / K * 2 * np.pi - np.pi; rad = lambda a: np.interp((a + np.pi) % (2 * np.pi) - np.pi, np.r_[ang[-1] - 2 * np.pi, ang, ang[0] + 2 * np.pi], np.r_[R[-1], R, R[0]]); per = float(np.sum(R) * 2 * np.pi / K)
    B = under['B']; body = under['body']; from pattern import nearest
    tor = B['T'][(B['W'][:, [rig.index[k] for k in ('Hips', 'LowerBack', 'Spine')]].sum(1) > .55)[B['T']].all(1)]; W_at = lambda X: (lambda t, b: np.einsum('ij,ijk->ik', b, B['W'][tor[t]]))(*nearest(X, body, tor, .4)[:2]); M0 = M['stand']
    tilt = lambda a: y + .006 * -np.cos(a) # a little lower in front
    pr = np.array([(-width / 2 + .001, -.001), (-width / 2, .0006), (-width / 2 + .002, .0026), (0, .0034), (width / 2 - .002, .0026), (width / 2, .0006), (width / 2 - .001, -.001)]); pl = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pr, axis=0), axis=1))]; HH = pl[-1]; pl /= HH
    def at(u, v, lift=0, a0=0, a1=2 * np.pi): a = a0 + u * (a1 - a0) + np.pi * 0; e = np.interp(v, pl, pr[:, 0]); o = np.interp(v, pl, pr[:, 1]) + off + lift; rr = rad(a) + o; X = np.c_[np.sin(a) * rr, tilt(a) + e, np.cos(a) * rr + c[1]]; return X
    def rest(f): return lambda u, v: (lambda X: rig.unskin(X, W_at(X), M0))(f(u, v))
    hf = lambda L: lambda u, v: (lambda e: stitch(np.abs(e), u * L, width / 2 - .0045) + .0006 * noise2(np.c_[u * L / .03, v * 3], 4) - .0004 * bump(np.abs(e), width / 2 - .008, .0012))(np.interp(v, pl, pr[:, 0])); wf = lambda L: lambda u, v: .25 + .5 * noise2(np.c_[u * L / .05, v * 5], 7)
    ws = lambda P_, u, v: W_at(rig.skin(P_, W_at(P_), M0)); H.chart(per, HH, rest(lambda u, v: at(u, v)), ((52, 6), lambda n: pl if n > 4 else np.array([0, .12, .88, 1.])), ws, hf(per), wf(per), mirror=False, close=True)
    if tail: a1 = .115 / rad(0.); H.chart(.16, HH, rest(lambda u, v: at(u, v, .0036, -.02, -.02 + .16 / float(rad(0.))) * 1.), ((7, 6), lambda n: pl if n > 4 else np.array([0, .12, .88, 1.])), ws, lambda u, v: hf(.16)(u, v) - .0014 * sum(bump(np.hypot((u - q_) * .16, np.interp(v, pl, pr[:, 0])), 0, .0024) for q_ in (.35, .5, .65, .8)), wf(.16), mirror=False, only=1)
    # the buckle: a rounded frame, its bar and prong
    def box(cx, cy, w, h, d, z): x = np.array([-1, 1]) * w / 2 + cx; yy = np.array([-1, 1]) * h / 2 + cy; b = min(w, h, d) * .3; P = []; [P.append((x[i], yy[j], z)) for j in (0, 1) for i in (0, 1)]; [P.append((x[i] + (b if i == 0 else -b), yy[j] + (b if j == 0 else -b), z + d)) for j in (0, 1) for i in (0, 1)]; T = [[4, 5, 7], [4, 7, 6], [0, 1, 5], [0, 5, 4], [1, 3, 7], [1, 7, 5], [3, 2, 6], [3, 6, 7], [2, 0, 4], [2, 4, 6]]; return np.array(P), np.array(T)
    bh, bw, t = width + .012, .046 if buckle == 'frame' else .05, .0055; z = off + .0042; parts = [box(0, bh / 2 - t / 2, bw, t, .0045, z), box(0, -bh / 2 + t / 2, bw, t, .0045, z), box(bw / 2 - t / 2, 0, t, bh - 2 * t, .0045, z), box(-bw / 2 + t / 2, 0, t, bh - 2 * t, .0045, z), box(.002, 0, bw - .004, .0035, .003, z + .0035)] if buckle == 'frame' else [box(0, 0, bw, bh, .004, z), box(0, 0, bw * .72, bh * .72, .003, z + .003)]
    for P_, T in parts: a = P_[:, 0] / float(rad(0.)); rr = rad(a) + P_[:, 2]; X = np.c_[np.sin(a) * rr, tilt(a) + P_[:, 1], np.cos(a) * rr + c[1]]; Wq = W_at(X); H.solid(rig.unskin(X, Wq, M0), T, Wq, 1, only=1)
    H.layout(); H.parts = ['leather', 'metal']; return H

def limb(rig, a, b, lo, hi, off, nu=28, body='body'):
    """The skin round a bone between heights lo and hi (rest pose), smoothed: radius by angle and height -> at(u, v, lift)."""
    B = rig.meshes[body]; A, C = rig.J[a], rig.J[b]; ax = C - A; ax /= np.linalg.norm(ax); f = norm(np.array([0, 0, 1.]) - ax * ax[2]); s = np.cross(ax, f); from pattern import rays
    U, V = np.meshgrid(np.arange(nu) / nu, np.linspace(0, 1, 24), indexing='ij'); y = hi + (lo - hi) * V; O = A + ax * ((y - A[1]) / ax[1])[..., None]; th = U * 2 * np.pi; D = -np.cos(th)[..., None] * f + np.sin(th)[..., None] * s; keep = B['T'][(B['W'][:, [rig.index[a], rig.index[b]]].sum(1) > .5)[B['T']].any(1)]
    R = rays((O + D * .25).reshape(-1, 3), -D.reshape(-1, 3), B['P'], keep, .25).reshape(U.shape); R = np.where(R < .249, .25 - R, np.nan); m = np.nanmedian(R, 0); R = np.where(np.isnan(R), m, R)
    for _ in range(4): R = np.maximum(R, (np.roll(R, 1, 0) + np.roll(R, -1, 0)) / 2 - .0005)
    for _ in range(3): R = (np.roll(R, 1, 0) + 2 * R + np.roll(R, -1, 0)) / 4; R[:, 1:-1] = (R[:, :-2] + 2 * R[:, 1:-1] + R[:, 2:]) / 4
    from scipy.interpolate import RegularGridInterpolator; g = RegularGridInterpolator((np.arange(nu + 1) / nu, np.linspace(0, 1, 24)), np.vstack([R, R[:1]]))
    def at(u, v, lift=0): r = g(np.c_[np.mod(u, 1.0), np.clip(v, 0, 1)]) + off + lift; y = hi + (lo - hi) * v; th = u * 2 * np.pi; return A + ax * ((y - A[1]) / ax[1])[:, None] + (-np.cos(th)[:, None] * f + np.sin(th)[:, None] * s) * np.asarray(r)[:, None]
    at.per = float(2 * np.pi * R.mean() + 2 * np.pi * off); return at

def puttee(rig, lo=.115, hi=.455, pitch=.043, **k):
    """A wool strip wound up the shin, each turn lying over the last, tied off under the knee."""
    H = Hard(rig); at = limb(rig, 'LeftLeg', 'LeftFoot', lo, hi, .0075); L = hi - lo; per = at.per
    def turn(u, v): return (v * L / pitch - u + .06 * np.sin(u * 2 * np.pi)) # a spiral: one turn down per turn round
    def hf(u, v): t = np.mod(turn(u, v), 1); n = noise2(np.c_[u * per / .02, v * L / .01], 3); return .0024 * (1 - t) ** .8 + .0012 * bump(t, .97, .05) * 0 + stitch(t * pitch, u * per, .003) * .6 + .0006 * n * (t > .05)
    def sh(u, v): t = np.mod(turn(u, v), 1); return 1 - .55 * np.exp(-((1 - t) / .10)) # the shade under each turn's edge
    lift = lambda u, v: .0022 * (1 - np.mod(turn(u, v), 1)) + .004 * sm(.06, .0, v) * 0
    w = lambda P, u, v: weights(rig, len(P), LeftLeg=np.ones(len(P)))
    H.chart(per, L, lambda u, v: at(u, v, .001 * np.sin(v * L / pitch * 2 * np.pi)), ((20, 14), 14), w, hf, lambda u, v: .35 * noise2(np.c_[u * 14, v * 20], 4) + .3 * sm(.75, 1, v), sh, close=True)
    H.chart(per, .03, lambda u, v: at(u, -.004 + v * .085, .0032), ((20, 2), 2), w, lambda u, v: stitch(v * .03, u * per, .003) + stitch(v * .03, u * per, .027) + .0005 * bump(v, .5, .1), None, lambda u, v: 1 - .3 * sm(.8, 1, v), part=1, close=True, only=1) # its tape
    H.layout(); H.parts = ['cloth', 'tape']; return H
