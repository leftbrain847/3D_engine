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
    def chart(self, W, H, at, grid, weights, height=None, wear=None, shade=None, part=0, mirror=True, close=False, only=9, inner=False, shape=None, hang=None): self.c.append(dict(shape=shape, hang=hang, W=W, H=H, at=at, grid=grid, w=weights, h=height, wear=wear, shade=shade, part=part, mirror=mirror, close=close, only=only, inner=inner))
    def solid(self, P, T, W, part, mirror=False, only=0, D=None): self.solids.append((np.asarray(P, float), np.asarray(T), W, part, mirror, only, D))
    def layout(self): pass # the sheet places the charts of every piece together
    def flipx(self, P): return P * [-1, 1, 1]
    def swap(self, W): r = self.rig; k = [r.index[b.replace('Left', 'R_').replace('Right', 'Left').replace('R_', 'Right') if ('Left' in b or 'Right' in b) else {'LThumb': 'RThumb', 'RThumb': 'LThumb', 'LHipJoint': 'RHipJoint', 'RHipJoint': 'LHipJoint'}.get(b, b)] for b in r.bones]; return W[:, k]
    def mesh(self, lod):
        out = {k: [] for k in ('P', 'N', 'Tn', 'uv', 'part', 'hang', 'W', 'tri', 'D')}; n = 0
        def put(P, N, Tn, uv, part, W, T, D=None, hang=None):
            nonlocal n; k = len(P); [out[a].append(b) for a, b in (('P', P), ('N', N), ('Tn', Tn), ('uv', uv), ('part', np.full(k, part)), ('hang', np.zeros(k) if hang is None else hang), ('W', W), ('tri', T + n), ('D', np.zeros((k, 2 * len(KEYS), 3)) if D is None else D))]; n += k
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
            t = norm(du - N * (du * N).sum(1, keepdims=True)); s = np.sign((np.cross(N, t) * dv).sum(1)); s[s == 0] = 1; uv = (np.c_[u * c['W'], v * c['H']] + self.at[i]) / self.side; W = c['w'](P, u, v); W = W / W.sum(1, keepdims=True); put(P, N, np.c_[t, s], uv, c['part'], W, T, c['shape'] and c['shape'](u, v), c['hang'] and c['hang'](u, v))
            if c['mirror']: put(self.flipx(P), self.flipx(N), np.c_[self.flipx(t), -s], uv, c['part'], self.swap(W), T[:, ::-1])
        for P, T, W, part, mir, only, D in self.solids:
            if only < lod: continue
            Q = P[T].reshape(-1, 3); T2 = np.arange(len(Q)).reshape(-1, 3); N = norm(np.repeat(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]), 3, 0)); vn = norm(vnormals(P, T))[T].reshape(-1, 3); N = norm(np.where((N * vn).sum(1, keepdims=True) > .8, vn, N)); t = norm(np.cross([.13, .97, .2], N)); Wq = W[T].reshape(-1, W.shape[1]); uv = np.full((len(Q), 2), -1.); put(Q, N, np.c_[t, np.ones(len(Q))], uv, part, Wq, T2, None if D is None else D[T].reshape(-1, D.shape[1], 3))
            if mir: put(self.flipx(Q), self.flipx(N), np.c_[self.flipx(t), np.ones(len(Q))], uv, part, self.swap(Wq), T2[:, ::-1])
        r = {k: np.concatenate(v) for k, v in out.items()}; r['M'] = np.stack([np.zeros((n, 2 * len(KEYS))), np.linalg.norm(r['D'], axis=2)], 2); r['tri'] = r['tri'].astype(np.int32); return r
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
        ease = .012; f0, b0_, c0_ = fz, bz, calf; T_ = lambda y: sm(.12, .20, y); I = lambda y, k: np.interp(y, ys, mid[:, k]); fz = lambda v: f0(v) * (1 - T_(fy(v))) + (I(fy(v), 3) + ease) * T_(fy(v)); bz = lambda y: b0_(np.minimum(y, .4)) * (1 - T_(y)) + (I(y, 2) - ease) * T_(y); calf = lambda y: c0_(np.minimum(y, .4)) * (1 - T_(y)) + (I(y, 1) + ease) * T_(y); shift = lambda y: I(y, 0) * T_(y)
    def local(u, v):
        th = u * 2 * np.pi; c, s_ = np.cos(th), np.sin(th) # u = 0 behind (the back seam), 1/2 at the front
        zf, yf = fz(v), fy(v); yb = by(v); zb = bz(yb); k = .5 - .5 * c; e = np.sign(-c) * np.abs(c) ** .9 * .5 + .5; z = zb + (zf - zb) * e; y = yb + (yf - yb) * sm(0, 1, e) if height > .1 else yb + (yf - yb) * e
        w = np.where(s_ >= 0, lat(z), med(z)); hz = np.where(z < .06, .2, np.maximum(y0 + .004, topy(np.clip(z, .06, .226)))); r = np.clip((y - y0) / (hz - y0), 0, 1); foot = w * np.maximum(0, 1 - r ** 3) ** (1 / 2.2); foot = np.where(z < .06, w, foot)
        zc, hl = (zf + zb) / 2, (zf - zb) / 2; ell = calf(np.maximum(y, .06)) * np.sqrt(np.maximum(0, 1 - ((z - zc) / hl) ** 2)); t = sm(.055, .115, y) * sm(.09, .055, z); endr = np.maximum(0, 1 - np.abs(2 * e - 1) ** 5) ** .5; endr = endr + (1 - endr) * sm(.040, .056, yf) * (e > .5); x = foot * (1 - t) * endr + ell * t; return np.c_[x * np.sign(s_ + 1e-9) + (shift(y) if tall else 0), y, z]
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
            lo = .064; g = np.abs(x); on = sm(lo - .006, lo, y) * sm(.02, .035, z); h += on * (.0014 * sm(.0085, .0105, g) * sm(.034, .031, g) + stitch(g, y * 1.2, .0125) - .0018 * sm(.0095, .008, g))
            for yy in np.arange(.066, min(height - .008, .156), .0145): h += .0013 * bump(np.hypot(x_ := g - .0148, (y - yy) * 1.15), .0026, .0011) - .0010 * bump(np.hypot(g - .0148, (y - yy) * 1.15), 0, .0014)
        return h
    wearf = lambda u, v: (lambda q: np.clip(.75 * sm(.17, .225, q[:, 2]) * (.4 + noise2(np.c_[u * 40, v * 40], 4)) + .5 * bump(q[:, 2], .12, .025) * sm(.3, .15, abs(u - .5)) + .35 * sm(.045, .02, q[:, 1]) * noise2(np.c_[u * 60, v * 30], 5) + .3 * bump(q[:, 2], -.075, .012), 0, 1))(local(u, v))
    rows = lambda n: np.unique(np.r_[0, .035, .075, np.linspace(.12, 1, n - 2)]); H.chart(per, L, lambda u, v: W2(local(u, v)), ((34, max(9, round(L * (29 if tall else 46)))), rows), wts, feat, wearf, lambda u, v: 1 - .35 * sm(.02, 0, v), close=True)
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
        n = 6 if height > .12 else 3; ys = np.linspace(.0665, min(height - .012, .150), n); ft = lambda y: np.interp(y, F[4:, 1], F[4:, 0]); 
        for i in range(n):
            for m in ((-1, 1) if i < n - 1 else (1,)):
                y1 = ys[i]; y2 = ys[i + 1] if i < n - 1 else ys[i]; r = 5; X = np.linspace(-.014, .014, r); yy = y1 + (y2 - y1) * (X * m / .028 + .5); zz = ft(yy) + .0035 + (.0008 if m > 0 else 0) - (X / .014) ** 2 * .0045; c = np.c_[X, yy, zz]; w_ = .0021; up = np.array([0, .75, -.65]) if y1 < .11 else np.array([0, 1., 0]); nr = np.array([0, .65, .75]) if y1 < .11 else np.array([0, 0, 1.]); P = np.vstack([c - up * w_, c + nr * .0013, c + up * w_]); T = []
                for j in range(r - 1): T += [[j, j + 1, j + 1 + r], [j, j + 1 + r, j + r], [j + r, j + 1 + r, j + 1 + 2 * r], [j + r, j + 1 + 2 * r, j + 2 * r]]
                Pw = W2(P); T = np.array(T); nn = np.cross(Pw[T[:, 1]] - Pw[T[:, 0]], Pw[T[:, 2]] - Pw[T[:, 0]]).sum(0); T = T if nn @ d > 0 else T[:, ::-1]; H.solid(Pw, T, wts(Pw, None, None), 2, mirror=True)
    H.layout(); H.parts = ['leather', 'sole', 'lace']; return H

def belt(rig, under, y=1.068, width=.042, buckle='frame', off=.0025, tail=True, plain=False, **k):
    """A leather belt round the waist, over what is worn there (under: [(points, weights)] standing)."""
    H = Hard(rig); M = under['M']; armb = [k for k, b in enumerate(rig.bones) if 'Arm' in b or 'Hand' in b]; P = np.vstack([p[w[:, armb].sum(1) < .4] for p, w in zip(under['P'], under['W'])]); q = P[np.abs(P[:, 1] - y) < width * .55]; c = np.array([0, (q[:, 2].min() + q[:, 2].max()) / 2]); th = np.arctan2(q[:, 0], q[:, 2] - c[1]); r = np.hypot(q[:, 0], q[:, 2] - c[1]); K = 72; R = np.zeros(K)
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
    if plain: H.layout(); H.parts = ['cloth']; return H # an apron's tape
    # the buckle: a rounded frame, its bar and prong
    def box(cx, cy, w, h, d, z): x = np.array([-1, 1]) * w / 2 + cx; yy = np.array([-1, 1]) * h / 2 + cy; b = min(w, h, d) * .3; P = []; [P.append((x[i], yy[j], z)) for j in (0, 1) for i in (0, 1)]; [P.append((x[i] + (b if i == 0 else -b), yy[j] + (b if j == 0 else -b), z + d)) for j in (0, 1) for i in (0, 1)]; T = [[4, 5, 7], [4, 7, 6], [0, 1, 5], [0, 5, 4], [1, 3, 7], [1, 7, 5], [3, 2, 6], [3, 6, 7], [2, 0, 4], [2, 4, 6]]; return np.array(P), np.array(T)
    bh, bw, t = width + .012, .046 if buckle == 'frame' else .05, .0055; z = off + .0042; parts = [box(0, bh / 2 - t / 2, bw, t, .0045, z), box(0, -bh / 2 + t / 2, bw, t, .0045, z), box(bw / 2 - t / 2, 0, t, bh - 2 * t, .0045, z), box(-bw / 2 + t / 2, 0, t, bh - 2 * t, .0045, z), box(.002, 0, bw - .004, .0035, .003, z + .0035)] if buckle == 'frame' else [box(0, 0, bw, bh, .004, z), box(0, 0, bw * .72, bh * .72, .003, z + .003)]
    for P_, T in parts: a = P_[:, 0] / float(rad(0.)); rr = rad(a) + P_[:, 2]; X = np.c_[np.sin(a) * rr, tilt(a) + P_[:, 1], np.cos(a) * rr + c[1]]; Wq = W_at(X); H.solid(rig.unskin(X, Wq, M0), T, Wq, 1, only=1)
    for a in (.55, 1.55, np.pi, -1.55, -.55): # the trousers' loops over it
        P_, T = _box(0, 0, .012, width + .016, .0022, off + .0034); q = a + P_[:, 0] / float(rad(np.array(a))); rr = rad(q) + P_[:, 2]; X = np.c_[np.sin(q) * rr, tilt(q) + P_[:, 1], np.cos(q) * rr + c[1]]; Wq = W_at(X); H.solid(rig.unskin(X, Wq, M0), T, Wq, 2, only=1)
    H.layout(); H.parts = ['leather', 'metal', 'loop']; return H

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

def sock(rig, lo=.072, hi=.27, **k):
    """A knitted sock over the ankle, for low shoes."""
    H = Hard(rig); at = limb(rig, 'LeftLeg', 'LeftFoot', lo, hi, .0028); L = hi - lo; per = at.per
    H.chart(per, L, lambda u, v: at(u, v, .0006 * np.sin(v * 21) * sm(.4, .8, v)), ((16, 8), 5), lambda P, u, v: weights(rig, len(P), LeftLeg=sm(1, .8, v) * .6 + .4, LeftFoot=.6 - sm(1, .8, v) * .6), lambda u, v: .0005 * np.sin(u * per / .0032 * 2 * np.pi), lambda u, v: .2 + 0 * u, None, close=True, only=1) # from afar the trousers stand for it
    H.chart(per, L * .18, lambda u, v: at(u, .82 + .18 * v, -.0012), ((10, 2), 2), lambda P, u, v: weights(rig, len(P), LeftLeg=.4 + 0 * u, LeftFoot=.6 + 0 * u), None, None, None, close=True) # all that shows from afar
    H.layout(); H.parts = ['cloth']; return H

def puttee(rig, lo=.115, hi=.455, pitch=.043, **k):
    """A wool strip wound up the shin, each turn lying over the last, tied off under the knee."""
    H = Hard(rig); at = limb(rig, 'LeftLeg', 'LeftFoot', lo, hi, .0075); L = hi - lo; per = at.per
    def turn(u, v): return (v * L / pitch - u + .06 * np.sin(u * 2 * np.pi)) # a spiral: one turn down per turn round
    def hf(u, v): t = np.mod(turn(u, v), 1); n = noise2(np.c_[u * per / .02, v * L / .01], 3); return .0024 * (1 - t) ** .8 + .0012 * bump(t, .97, .05) * 0 + stitch(t * pitch, u * per, .003) * .6 + .0006 * n * (t > .05)
    def sh(u, v): t = np.mod(turn(u, v), 1); return 1 - .55 * np.exp(-((1 - t) / .10)) # the shade under each turn's edge
    lift = lambda u, v: .0022 * (1 - np.mod(turn(u, v), 1)) + .004 * sm(.06, .0, v) * 0
    w = lambda P, u, v: weights(rig, len(P), LeftLeg=np.ones(len(P)))
    H.chart(per, L, lambda u, v: at(u, v, .001 * np.sin(v * L / pitch * 2 * np.pi) + .009 * sm(.16, 0, v)), ((20, 14), 14), w, hf, lambda u, v: .35 * noise2(np.c_[u * 14, v * 20], 4) + .3 * sm(.75, 1, v), sh, close=True)
    H.chart(per, .03, lambda u, v: at(u, -.004 + v * .085, .0120 - .003 * v), ((20, 2), 2), w, lambda u, v: stitch(v * .03, u * per, .003) + stitch(v * .03, u * per, .027) + .0005 * bump(v, .5, .1), None, lambda u, v: 1 - .3 * sm(.8, 1, v), part=1, close=True, only=1) # its tape
    H.layout(); H.parts = ['cloth', 'tape']; return H

# ---- on the tunic ------------------------------------------------------------------------------------------------------
class Under:
    """What is worn already, standing: cast points onto it, and take its weights and joint shapes so a strap moves as the cloth does."""
    def __init__(self, u, i=0, rig=None, arms=False, drop=()):
        self.P, self.W, self.T, self.D, self.M = u['P'][i], u['W'][i], u['T'][i], u['D'][i], u['M']
        if not arms: self.T = self.T[self.W[:, [k for k, b in enumerate(rig.bones) if any(q in b for q in ('Arm', 'Hand'))]].sum(1)[self.T].max(1) < .45] # a belt goes round the body, not over the arm hanging by it
        if drop: self.T = self.T[~np.isin(u['part'][i][self.T[:, 0]], drop)] # what it goes under (a board under the collar)
        q = self.P[self.T]; self.n = norm(vnormals(self.P, self.T))
    def cast(self, O, D, R=.6):
        from pattern import rays; D = norm(D); t = rays(O, D, self.P, self.T, R); return O + D * t[:, None], t < R - 1e-3
    def at(self, X):
        """-> weights, joint shapes, outward normal of the nearest cloth"""
        from pattern import nearest; t, b, _ = nearest(X, self.P, self.T, .2); v = self.T[t]; g = lambda V: np.einsum('ij,ij...->i...', b, V[v]); W = g(self.W); k = np.argsort(-W, 1)[:, 4:]; np.put_along_axis(W, k, 0, 1); return W / W.sum(1, keepdims=True), g(self.D), norm(g(self.n))

def strip(H, U, line, width, part, lift=.0035, thick=.0022, nu=24, height=None, wear=None, only=9, up=None):
    """A flat strap laid along a run of points on the cloth (standing place), its edges turned down to it: line (n x 3), across = up x along."""
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]; ln = L[-1]; W0, D0, N0 = U.at(line)
    for _ in range(3): N0[1:-1] = norm(N0[:-2] + 2 * N0[1:-1] + N0[2:])
    d = norm(np.gradient(line, axis=0)); A = norm(np.cross(N0, d)); pr = np.array([(-width / 2, -.001), (-width / 2 + .0004, thick * .7), (-width / 2 + .003, thick), (0, thick * 1.1), (width / 2 - .003, thick), (width / 2 - .0004, thick * .7), (width / 2, -.001)]); pl = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pr, axis=0), axis=1))]; HH = pl[-1]; pl /= HH; I = lambda V, u: np.stack([np.interp(u * ln, L, V[:, k]) for k in range(V.shape[1])], 1)
    def stand(u, v): return I(line, u) + norm(I(N0, u)) * (lift + np.interp(v, pl, pr[:, 1]))[:, None] + norm(I(A, u)) * np.interp(v, pl, pr[:, 0])[:, None]
    def at(u, v): X = stand(u, v); return H.rig.unskin(X, np.apply_along_axis(lambda w: w, 1, I(W0, u)) / I(W0, u).sum(1, keepdims=True), U.M['stand'])
    H.chart(ln, HH, at, ((nu, 6), lambda n: pl if n > 4 else np.array([0, .12, .88, 1.])), lambda P, u, v: I(W0, u), height and (lambda u, v: height(u * ln, np.interp(v, pl, pr[:, 0]))), wear, None, part=part, mirror=False, only=only, shape=lambda u, v: np.stack([I(D0[:, k], u) for k in range(D0.shape[1])], 1)); return ln

def loop(U, c, n, a0, a1, k, r=.45, smooth=4):
    """Where a plane (through c, normal n) cuts the outside of the cloth: points from angle a0 to a1 (0: front, going to the wearer's left)."""
    n = norm(np.array(n, float)); f = norm(np.array([0, 0, 1.]) - n * n[2]); s = np.cross(n, f); s *= np.sign(s[0] + 1e-9) if abs(s[0]) > .1 else 1; a = np.linspace(a0, a1, k); D = np.cos(a)[:, None] * f + np.sin(a)[:, None] * s; X, ok = U.cast(c + D * r, -D, r); R = np.where(ok, np.linalg.norm(X - c, axis=1), np.nan); R = np.interp(np.arange(k), np.where(ok)[0], R[ok])
    for _ in range(smooth): m = R.copy(); m[1:-1] = np.maximum(R[1:-1], (R[:-2] + R[2:]) / 2); R = m
    for _ in range(2): R[1:-1] = (R[:-2] + 2 * R[1:-1] + R[2:]) / 4
    return c + D * R[:, None]

def boards(rig, under, length=.112, width=.05, **k):
    """Shoulder boards, laid along the tops of the tunic's shoulders, buttoned by the collar. Two parts so a rank can be drawn on them."""
    H = Hard(rig); U = Under(under, rig=rig, arms=True, drop=(2,)); arm = [k for k, b in enumerate(rig.bones) if any(q in b for q in ('Arm', 'Hand'))]; at0 = U.at
    def at(X): W, D, N = at0(X); W[:, arm] *= .45; return W / W.sum(1, keepdims=True), D * .4, N # stiff: it rides the shoulder, not the arm
    U.at = at
    for sg in (1, -1):
        x = np.linspace(.090, .090 + length, 12) * sg; z0 = rig.J['LeftArm'][2] - .012; O = np.c_[x, np.full(12, 1.9), np.full(12, z0)]; X, ok = U.cast(O, np.tile([0, -1., 0], (12, 1)), .6); y = np.interp(np.arange(12), np.where(ok)[0], X[ok][:, 1])
        for _ in range(3): y[1:-1] = np.maximum(y[1:-1], (y[:-2] + y[2:]) / 2)
        line = np.c_[x, y, O[:, 2]]; strip(H, U, line, width, 0 if sg > 0 else 1, lift=.0025, thick=.005, nu=9, height=lambda s, e: .0007 * sm(.0225, .0205, np.abs(e)) + .0004 * bump(np.abs(e), .0205, .0009))
        p = line[1] + [0, .0125, 0]; B = dome(p, [0, 1., .1], .0075, .005); Wq, Dq, _ = U.at(B[0]); H.solid(rig.unskin(B[0], Wq, U.M['stand']), B[1], Wq, 2, only=1, D=Dq)
    H.parts = ['board', 'board_r', 'button']; return H

def necktie(rig, under, kind='tie', y=1.495, **k):
    """Something tied at the throat: 'bow' (a bow tie), 'tie' (a long tie down the shirt front) or 'scarf' (a cook's kerchief, knotted)."""
    H = Hard(rig); U = Under(under, rig=rig); c = np.array([0, 0, 0.]); 
    def front(y, x=0., out=.002): X, ok = U.cast(np.array([[x, y, .5]]), np.array([[0, 0, -1.]]), .6); return X[0] + [0, 0, out]
    def cloth(P, T, only=9): W, D, _ = U.at(P); H.solid(rig.unskin(P, W, U.M['stand']), T, W, 0, only=only, D=D * .5)
    def pillow(c, a, b, n, w0, w1, hh0, hh1, t, m=6, r=8): # a soft tapering tube from c along a, across b, bulging along n
        s = np.linspace(0, 1, m)[:, None, None]; th = np.arange(r) / r * 2 * np.pi; x = np.cos(th)[None, :, None]; z = np.sin(th)[None, :, None]; L = np.linalg.norm(a); hh = hh0 + (hh1 - hh0) * s; pinch = 1 - .12 * np.sin(s * np.pi)
        P = (c + a * s + b * np.sign(x) * np.abs(x) ** .8 * hh * pinch + n * (z * t * (1 - .35 * s) + .0009 * np.sin(x * 9 + 2) * (z > 0))).reshape(-1, 3); T = []
        for i in range(m - 1):
            for q in range(r): u, v = i * r + q, i * r + (q + 1) % r; T += [[u, v, v + r], [u, v + r, u + r]]
        for e, f in ((0, 0), ((m - 1) * r, 1)):
            for q in range(1, r - 1): T.append([e, e + q, e + q + 1] if f else [e, e + q + 1, e + q])
        return P, np.array(T)
    f = front(y, out=.004); up = np.array([0, 1., 0]); n = norm(np.array([0, .25, 1.])); bi = norm(np.cross(np.array([1., 0, 0]), n)) * -1
    if kind == 'bow':
        for sg in (1, -1): P, T = pillow(f + n * .004, np.array([.056 * sg, -.002, -.010]), bi, n, 0, 0, .0075, .021, .0065); cloth(P, T if sg > 0 else T[:, ::-1])
        P, T = pillow(f + n * .005 + [-.008, 0, 0], np.array([.016, 0, 0]), bi, n, 0, 0, .0095, .0095, .008, m=4); cloth(P, T, 1)
    elif kind == 'tie':
        P, T = pillow(f + n * .004 + [0, .014, 0], np.array([0, -.034, .004]), np.array([1., 0, 0]), n, 0, 0, .0165, .0095, .008, m=6); cloth(P, T[:, ::-1])
        ys = np.linspace(y - .018, y - k.get('len', .38), 14); X = np.array([front(q, out=.0025) for q in ys]); X[:, 2] = np.convolve(np.pad(X[:, 2], 2, 'edge'), np.ones(5) / 5, 'valid'); w = np.interp(np.arange(14), [0, 10, 12, 13], [.010, .032, .034, .001]); e = np.linspace(-1, 1, 5); G_ = X[:, None] + np.stack([e[None] * w[:, None], 0 * e[None] * w[:, None], .0035 * (1 - e[None] ** 2) + 0 * w[:, None]], -1); B_ = G_ - [0, 0, .003]; P = np.vstack([G_.reshape(-1, 3), B_.reshape(-1, 3)]); T = []
        for i in range(13):
            for j in range(4): a = i * 5 + j; T += [[a, a + 5, a + 6], [a, a + 6, a + 1]]
            for j in (0, 4): a = i * 5 + j; o = 14 * 5; q = [[a, o + a, o + a + 5], [a, o + a + 5, a + 5]]; T += q if j == 0 else [t[::-1] for t in q]
        cloth(P, np.array(T))
    else:
        th = np.linspace(-np.pi, np.pi, 21)[:-1]; J = rig.J['Neck']; O = np.c_[np.sin(th) * .4, y + .012 + .030 * (1 - np.cos(th)) / 2 + 0 * th, np.cos(th) * .4 + .005]; X, ok = U.cast(O, np.c_[-np.sin(th), 0 * th, -np.cos(th)], .5); rr = np.linalg.norm(X[:, [0, 2]] - [0, .005], axis=1); rr = np.convolve(np.r_[rr[-3:], rr, rr[:3]], np.ones(7) / 7, 'valid') + .003; rr = np.minimum(rr, .083 + .010 * np.abs(np.sin(th))); d = np.c_[np.sin(th), 0 * th, np.cos(th)]; X = np.c_[d[:, 0] * rr, O[:, 1], d[:, 2] * rr + .005]; r = 6; ph = np.arange(r) / r * 2 * np.pi; P = (X[:, None] + d[:, None] * np.cos(ph)[None, :, None] * .008 + up * (np.sin(ph)[None, :, None] * .014) + d[:, None] * (.0015 * np.sin(3 * ph + np.sin(th * 5)[:, None]))[..., None]).reshape(-1, 3); T = []
        for i in range(20):
            for q in range(r): u, v, u2, v2 = i * r + q, i * r + (q + 1) % r, (i + 1) % 20 * r + q, (i + 1) % 20 * r + (q + 1) % r; T += [[u, v, v2], [u, v2, u2]]
        cloth(P, np.array(T)); f = front(y + .004, out=.010); P, T = pillow(f + [-.011, 0, 0], np.array([.022, -.004, 0]), bi, n, 0, 0, .013, .012, .010, m=5); cloth(P, T, 1)
        for sg in (1, -1): P, T = pillow(f + [.004 * sg, -.006, 0], np.array([.030 * sg, -.062, -.004]), np.array([.9, .35 * sg, 0]), n, 0, 0, .008, .021, .004, m=5); cloth(P, T[:, ::-1], 1)
    H.layout(); H.parts = ['cloth']; return H

def clasp(rig, under, y=1.475, **k):
    """A cape's fastening: a gold boss on each front edge at the collarbone and two cords slung between them."""
    H = Hard(rig); U = Under(under, rig=rig, arms=True); P = U.P; M0 = U.M['stand']; ends = []
    for sg in (1, -1): q = P[(np.abs(P[:, 1] - y) < .02) & (P[:, 2] > 0) & (P[:, 0] * sg > 0)]; e = q[np.argmin(np.abs(q[:, 0]))]; ends.append(e + [.016 * sg, 0, .006])
    def put(P_, T, part, only): W, D, _ = U.at(P_); i = [rig.index[b] for b in ('Spine1',)]; W = np.zeros_like(W); W[:, i] = 1; H.solid(rig.unskin(P_, W, M0), T, W, part, only=only, D=D * 0)
    for e in ends: put(*dome(e, [0, .1, 1.], .015, .008, 12), 1, 9); put(*dome(e + [0, 0, .007], [0, .1, 1.], .007, .004, 8), 1, 0)
    for sag in (.018, .040):
        t = np.linspace(0, 1, 11); X = ends[0] + (ends[1] - ends[0]) * t[:, None] + np.c_[0 * t, -sag * 4 * t * (1 - t), .030 * 4 * t * (1 - t) ** 1 * .9]; d = norm(np.gradient(X, axis=0)); u = norm(np.cross(d, [0, 0, 1.])); v = np.cross(d, u); ph = np.arange(5) / 5 * 2 * np.pi; R = (X[:, None] + (np.cos(ph)[None, :, None] * u[:, None] + np.sin(ph)[None, :, None] * v[:, None]) * .0034).reshape(-1, 3); T = []
        for a in range(10):
            for q in range(5): m, n = a * 5 + q, a * 5 + (q + 1) % 5; T += [[m, n + 5, n], [m, m + 5, n + 5]]
        T = np.array(T); N = np.cross(R[T[:, 1]] - R[T[:, 0]], R[T[:, 2]] - R[T[:, 0]]); T = T if (N * (R[T[:, 0]] - X[T[:, 0] // 5])).sum() > 0 else T[:, ::-1]; put(R, T, 0, 1 if sag < .03 else 0)
    H.layout(); H.parts = ['cord', 'metal']; return H

def armband(rig, under, side='Left', at=.42, width=.10, **k):
    """A band round the upper arm over the sleeve: a military policeman's, a medic's."""
    H = Hard(rig); U = Under(under, rig=rig, arms=True); P0 = {b: U.M['stand'][i][:3] @ np.r_[rig.J[b], 1] if U.M['stand'].ndim == 3 and U.M['stand'].shape[1] >= 3 else rig.JS[b] for i, b in enumerate(rig.bones) if b in (side + 'Arm', side + 'ForeArm')}; a, e = P0[side + 'Arm'], P0[side + 'ForeArm']; ax = norm(e - a); L = np.linalg.norm(e - a); f = norm(np.array([0, 0, 1.]) - ax * ax[2]); s_ = np.cross(ax, f); th = np.arange(25) / 24 * 2 * np.pi; d = np.cos(th)[:, None] * f + np.sin(th)[:, None] * s_; rows = []
    for q in np.linspace(-width / 2, width / 2, 6):
        o = a + ax * (L * at + q); X, ok = U.cast(o + d * .16, -d, .16); r = np.linalg.norm(X - o, axis=1); r = np.where(ok & (r < .11), r, np.nan); r = np.where(r < 1.22 * np.nanmedian(r), r, np.nan) if (~np.isnan(r)).any() else r; r = np.interp(np.arange(25), np.where(~np.isnan(r))[0], r[~np.isnan(r)]); r = np.minimum(r, 1.16 * np.median(r)); r = np.maximum(r, np.convolve(np.r_[r[-3:-1], r, r[1:3]], np.ones(5) / 5, 'valid')); rows.append(o + d * (r + .0048)[:, None])
    R = np.stack(rows); lip = lambda q, v: q - d * .007 + ax * v; R = np.concatenate([lip(R[:1], .0005), R, lip(R[-1:], -.0005)]); m, n = R.shape[:2]; P = R.reshape(-1, 3); T = []
    for i in range(m - 1):
        for j in range(n - 1): u = i * n + j; T += [[u, u + n, u + n + 1], [u, u + n + 1, u + 1]]
    T = np.array(T); N = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); T = T if (N * np.repeat(d[None], m, 0).reshape(-1, 3)[T[:, 0]]).sum() > 0 else T[:, ::-1]; W, D, _ = U.at(P); H.solid(rig.unskin(P, W, U.M['stand']), T, W, 0, only=9, D=D); H.layout(); H.parts = ['cloth']; return H

def dome(c, n, r, h, k=10):
    n = norm(np.array(n, float)); x = norm(np.cross([.1, .2, 1.], n)); y = np.cross(n, x); th = np.arange(k) / k * 2 * np.pi; ring = lambda R, z: np.asarray(c) + (np.cos(th)[:, None] * x + np.sin(th)[:, None] * y) * R + n * z
    P = np.vstack([ring(r, 0), ring(r * .92, h * .55), ring(r * .6, h * .88), [np.asarray(c) + n * h]]); T = []
    for a in range(2):
        for q in range(k): u, v = a * k + q, a * k + (q + 1) % k; T += [[u, v, v + k], [u, v + k, u + k]]
    for q in range(k): T.append([2 * k + q, 2 * k + (q + 1) % k, 3 * k])
    return P, np.array(T)

def sam_browne(rig, under, y=1.055, width=.05, cross=True, holster=True, pouches=False, plate=False, **k):
    """A wide leather belt over a tunic, with a cross strap over the right shoulder, a holster, or cartridge pouches."""
    H = Hard(rig); U = Under(under, rig=rig); st = lambda s, e: stitch(np.abs(e), s, width / 2 - .004) + .0005 * noise2(np.c_[s / .03, e / .01], 4); wr = lambda u, v: .25 + .5 * noise2(np.c_[u * 20, v * 5], 7); c = np.array([0, y, .02])
    ring = loop(U, c, [0, 1, .03], -np.pi, np.pi, 49); ring[-1] = ring[0]; strip(H, U, ring, width, 0, lift=.004, thick=.0035, nu=40, height=st, wear=wr); front = ring[24]
    def put(P_, T, part, at, only=1, face=None): # a solid set on the belt at a point: local x across, y up, z out
        _, _, n = U.at(at[None]); n = norm((n[0] * [1, 0, 1]) if face is None else np.array(face, float)); x = np.cross([0, 1., 0], n); X = at + P_[:, :1] * x + P_[:, 1:2] * [0, 1, 0] + P_[:, 2:] * n; Wq, Dq, _ = U.at(np.tile(at, (len(X), 1))); H.solid(rig.unskin(X, Wq, U.M['stand']), T, Wq, part, only=only, D=Dq)
    for P_, T in (plate_(.05, width + .004, .004) if plate else frame_(.05, width + .014)): put(P_ + [0, 0, .0085], T, 1, front)
    if cross: # from the left hip behind, over the right shoulder, to the left hip in front... worn right shoulder to left hip
        a, b = np.array([-.115, 1.56, .015]), np.array([.155, y, .015]); m = (a + b) / 2; n = np.cross(b - a, [0, 0, 1.]); pts = loop(U, m, n, -np.pi, np.pi, 61); keep = pts[:, 1] > y - .005; i = np.where(keep)[0]; i = np.r_[i[np.argmax(np.diff(i) > 1) + 1:], i[:np.argmax(np.diff(i) > 1) + 1]] if (np.diff(i) > 1).any() else i; strip(H, U, pts[i], .026, 0, lift=.0042, thick=.0026, nu=30, height=lambda s, e: stitch(np.abs(e), s, .0095), wear=wr)
        q = pts[i]; j = np.argmin(np.abs(q[:, 1] - 1.36) + (q[:, 2] < 0) * 9); [put(P_ + [0, 0, .006], T, 1, q[j], face=[0, .1, 1]) for P_, T in frame_(.03, .034)]
    if holster: # on the right hip, flap and all
        at = ring[np.argmin(np.linalg.norm(ring - [-.19, y, .03], axis=1))]; [put(P_, T, 0, at - [0, .055, 0]) for P_, T in (block(.075, .115, .036, .014, 0), block(.082, .055, .041, .014, .042), block(.05, .075, .030, .012, -.085))]; put(*dome([0, .022, .048], [0, 0, 1], .006, .004), 1, at - [0, .055, 0])
    if pouches:
        for a in (.62, 1.02, -.62, -1.02): at = ring[24 + round(a / (2 * np.pi) * 48)]; [put(P_, T, 0, at - [0, .012, 0], only=l) for l, (P_, T) in ((1, block(.062, .072, .032, .008, 0)), (0, block(.066, .034, .036, .008, .021)))]; put(*dome([0, .008, .041], [0, 0, 1], .005, .003), 1, at - [0, .012, 0], only=0)
    H.parts = ['leather', 'metal']; return H

def block(w, h, d, r, cy):
    """A rounded box standing out of a belt: a leather pouch. Local x across, y up, z out."""
    k = 3; P, T = [], []; prof = [(1., 0.), (1., d - r * .7), (1 - r / w * .6, d - r * .15), (1 - 2.2 * r / w, d)]; th = np.linspace(0, 2 * np.pi, 4 * k, endpoint=False) + np.pi / (4 * k)
    for s, z in prof: c, q = np.cos(th), np.sin(th); e = .32; P.append(np.c_[np.sign(c) * np.abs(c) ** e * w / 2 * s, np.sign(q) * np.abs(q) ** e * h / 2 * (1 - (1 - s) * w / h) + cy, np.full(4 * k, z + .004)])
    n = 4 * k; P = np.vstack(P + [[[0, cy, d + .0045]]])
    for a in range(len(prof) - 1):
        for q in range(n): u, v = a * n + q, a * n + (q + 1) % n; T += [[u, v, v + n], [u, v + n, u + n]]
    a = (len(prof) - 1) * n; T += [[a + q, a + (q + 1) % n, len(P) - 1] for q in range(n)]; return P, np.array(T)
def _box(cx, cy, w, h, d, z): x = np.array([-1, 1]) * w / 2 + cx; yy = np.array([-1, 1]) * h / 2 + cy; b = min(w, h, d) * .3; P = [(x[i], yy[j], z) for j in (0, 1) for i in (0, 1)] + [(x[i] + (b if i == 0 else -b), yy[j] + (b if j == 0 else -b), z + d) for j in (0, 1) for i in (0, 1)]; return np.array(P), np.array([[4, 5, 7], [4, 7, 6], [0, 1, 5], [0, 5, 4], [1, 3, 7], [1, 7, 5], [3, 2, 6], [3, 6, 7], [2, 0, 4], [2, 4, 6]])
def frame_(w, h, t=.0055, d=.0045): return [_box(0, h / 2 - t / 2, w, t, d, 0), _box(0, -h / 2 + t / 2, w, t, d, 0), _box(w / 2 - t / 2, 0, t, h - 2 * t, d, 0), _box(-w / 2 + t / 2, 0, t, h - 2 * t, d, 0), _box(.002, 0, w - .004, .0035, .003, .0035)]
def plate_(w, h, d): return [_box(0, 0, w, h, d, 0), _box(0, 0, w * .72, h * .72, .003, d), dome([0, 0, d + .002], [0, 0, 1], h * .24, .004)]

def sash(rig, under, width=.095, **k):
    """A silk sash from the right shoulder to the left hip, a knot and two fringed ends at the hip."""
    H = Hard(rig); U = Under(under, rig=rig); a, b = np.array([-.105, 1.565, .01]), np.array([.160, 1.01, -.035]); m = (a + b) / 2; n = np.cross(b - a, [0, 0, 1.]); pts = loop(U, m, n, -np.pi, np.pi, 73, smooth=8); i = np.arange(len(pts) - 1); j = np.argmin(pts[:-1, 1]); pts = np.r_[pts[j:-1], pts[:j + 1]]
    fold = lambda s, e: .0010 * np.sin(e / width * 2 * np.pi * 2.5 + 2 * noise2(np.c_[s / .15, e * 0], 3)) + .0008 * noise2(np.c_[s / .12, e / .012], 6); strip(H, U, pts, width, 0, lift=.0055, thick=.0035, nu=48, height=fold)
    p0 = pts[0]; _, _, n0 = U.at(p0[None]); n0 = norm(n0[0] * [1, 0, 1]); x = np.cross([0, 1., 0], n0)
    for q, (dx, L) in enumerate(((-.022, .24), (.024, .20))): s = np.linspace(0, 1, 8); line = p0 + np.outer(s, [0, -L, 0]) + np.outer(np.full(8, dx) + .018 * s * (1 if dx > 0 else -1), x) + np.outer(.016 + .012 * s, n0); X = line; Wq, Dq, _ = U.at(np.tile(p0, (8, 1))); tail(H, U, X, .07, n0, Wq[0], Dq[0], 0, 1)
    B = block(.075, .055, .03, .02, 0); X = p0 + B[0][:, :1] * x + B[0][:, 1:2] * [0, 1, 0] + B[0][:, 2:] * n0; Wq, Dq, _ = U.at(np.tile(p0, (len(X), 1))); H.solid(rig.unskin(X, Wq, U.M['stand']), B[1], Wq, 0, only=1, D=Dq); H.parts = ['silk', 'fringe']; return H
def tail(H, U, line, width, n, W, D, part, fringe):
    x = norm(np.cross([0, 1., 0], n)); ln = np.linalg.norm(line[-1] - line[0]); I = lambda u: np.stack([np.interp(u, np.linspace(0, 1, len(line)), line[:, k]) for k in range(3)], 1); Wr = lambda P, u=None, v=None: np.tile(W, (len(P), 1))
    def at(a, b): return lambda u, v: H.rig.unskin(I(a + (b - a) * u) + (v[:, None] - .5) * width * (.7 + .3 * (a + (b - a) * u))[:, None] * x + (.004 * np.sin(v * 9))[:, None] * n, Wr(u), U.M['stand'])
    H.chart(ln * .82, width, at(0, .82), ((7, 5), 5), Wr, lambda u, v: .0012 * np.sin(v * 22), None, None, part=part, mirror=False, shape=lambda u, v: np.tile(D, (len(u), 1, 1)), hang=lambda u, v: .4 * u); H.chart(ln * .18, width, at(.82, 1), ((2, 5), 5), Wr, lambda u, v: .0012 * np.abs(np.sin(v * 90)), None, None, part=fringe, mirror=False, shape=lambda u, v: np.tile(D, (len(u), 1, 1)), hang=lambda u, v: .4 + .2 * u)

# ---- on the head -------------------------------------------------------------------------------------------------------
class Skull:
    """The head's own size round a level ring at any height: what a cap sits on (as a waistband fits a waist)."""
    def __init__(self, rig, tilt=.09):
        B = rig.meshes['body']; self.rig = rig; w = B['W'][:, rig.index['Head']]; T = B['T'][(w > .5)[B['T']].all(1)]; q = B['P'][np.unique(T)]; self.c = np.array([0, 0, (q[:, 2].min() + q[:, 2].max()) / 2 - .008]); self.top = q[:, 1].max(); self.B, self.T, self.tilt = B, T, tilt; self.memo = {}
    def ring(self, y): # radius by angle (0 behind, 1/2 in front), ears and nose bridged
        k = round(y * 500)
        if k not in self.memo:
            from pattern import rays; th = np.arange(48) / 48 * 2 * np.pi; D = np.c_[np.sin(th), 0 * th, -np.cos(th)]; O = self.c + [0, y, 0] + D * .25; O[:, 1] = y + self.tilt * (O[:, 2] - self.c[2]) * .0; r = .25 - rays(O, -D, self.B['P'], self.T, .25); r = np.where(r < .02, .02, r)
            for _ in range(6): r = np.maximum(r, (np.roll(r, 1) + np.roll(r, -1)) / 2)
            for _ in range(2): r = (np.roll(r, 1) + 2 * r + np.roll(r, -1)) / 4
            self.memo[k] = np.r_[r, r[:1]]
        return self.memo[k]
    def R(self, u, y): y = np.broadcast_to(y, np.shape(u)) + self.tilt * .095 * FR(np.asarray(u, float)); lo = np.floor(y * 500); f = y * 500 - lo; g = lambda k: np.array([np.interp(a % 1, np.arange(49) / 48, self.ring(b / 500)) for a, b in zip(np.ravel(u), np.ravel(k))]); return (g(lo) * (1 - f) + g(lo + 1) * f).reshape(np.shape(u))
    def pt(self, u, r, y): th = u * 2 * np.pi; return np.c_[self.c[0] + np.sin(th) * r, y - self.tilt * np.cos(th) * r, self.c[2] - np.cos(th) * r]
def head_w(rig): return lambda P, u=None, v=None: weights(rig, len(P), Head=np.ones(len(P)))
FR = lambda u: np.cos((u - .5) * 2 * np.pi) # 1 in front, -1 behind

def peaked_cap(rig, rise=.066, flare=.030, soft=.35, peak=.058, strap=True, **k):
    """An officer's peaked cap: a banded base, a crown flaring to a piped edge, stiff in front and easing behind, a patent peak."""
    H = Hard(rig); S = Skull(rig); w = head_w(rig); y0 = S.top - .092; bh = .038; R0 = lambda u: np.maximum(S.R(u, y0 + .012), S.R(u, y0 + .03)) + .0045
    per = float(2 * np.pi * R0(np.linspace(0, 1, 40)).mean()); P = lambda u, r, y: S.pt(u, r, y)
    H.chart(per, bh, lambda u, v: P(u, R0(u) + .001 * v, y0 + bh * v), ((40, 2), 2), w, lambda u, v: .0009 * bump(v, 0, .06) + .0009 * bump(v, 1, .06) + .0002 * noise2(np.c_[u * 60, v * 9], 3), None, lambda u, v: .8 + .2 * v, part=1, mirror=False, close=True)
    edge = lambda u: R0(u) + flare * (.72 + .28 * FR(u)) + .004 * soft * np.sin(u * 2 * np.pi * 3 + 1); top = lambda u: y0 + bh + rise * (.62 + .38 * (FR(u) * .5 + .5) ** .8) - .004 * soft * (1 - FR(u)) * (.5 + .5 * np.sin(u * 17))
    side = lambda u, v: P(u, R0(u) + (edge(u) - R0(u)) * np.sin(v * np.pi / 2) ** 1.25, y0 + bh + (top(u) - y0 - bh) * v)
    H.chart(per * 1.12, rise * 1.15, side, ((40, 5), 5), w, lambda u, v: .0010 * soft * 3 * np.sin(u * 2 * np.pi * 11 + 4 * noise2(np.c_[u * 9, v], 2)) * sm(0, .5, v) * sm(1, .8, v) * (1.2 - FR(u)) + .0004 * bump(np.mod(u * 4 + .5, 1), .5, .012), None, lambda u, v: .72 + .28 * sm(0, .35, v), part=0, mirror=False, close=True)
    # the piping, then the top
    H.chart(per * 1.2, .009, lambda u, v: P(u, edge(u) + .0024 * np.sin(v * np.pi), top(u) - .0005 + .0045 * v), ((40, 2), 2), w, None, None, None, part=2, mirror=False, close=True, only=1)
    cy = lambda u, v: (lambda e: top(u) * (1 - v) + (y0 + bh + rise * .80) * v + .004 * (1 - e) - .0045 * np.sin(v * np.pi))(1 - v)
    H.chart(.27, .27, lambda s, t: (lambda a, b: (lambda r, th: P(np.mod(th / (2 * np.pi) + .5, 1), edge(np.mod(th / (2 * np.pi) + .5, 1)) * np.minimum(r, 1), cy(np.mod(th / (2 * np.pi) + .5, 1), 1 - np.minimum(r, 1)) + .004))(np.maximum(np.abs(a), np.abs(b)), np.arctan2(np.where(np.abs(a) + np.abs(b) < 1e-9, 1e-9, a) * np.sqrt(np.maximum(1 - b * b / 2, 0)), b * np.sqrt(np.maximum(1 - a * a / 2, 0)))))(s * 2 - 1, t * 2 - 1), ((12, 12), 12), w, lambda s, t: .0009 * soft * 2 * noise2(np.c_[s * 7, t * 7], 5) + .0003 * bump(np.hypot(s - .5, t - .5), .47, .012), None, None, part=0, mirror=False)
    visor(H, S, R0, y0, peak, .98, .50, w, 3)
    if strap: # a cord over the peak, a button at each end
        arc = lambda u: .5 + (u - .5) * .58; H.chart(.24, .0085, lambda u, v: P(arc(u), R0(arc(u)) + .0045 + .0030 * np.sin(v * np.pi), y0 + .0075 + .0075 * v - .004 * np.sin(u * np.pi)), ((16, 2), 2), w, lambda u, v: .0007 * np.sin((u * .24 / .0042 + v * .8) * 2 * np.pi), None, None, part=4, mirror=False, only=1)
        for a in (.21, .79): B = dome(P(np.array([a]), R0(np.array([a])) + .003, y0 + .012)[0], [np.sin(a * 2 * np.pi), 0, -np.cos(a * 2 * np.pi)], .0058, .0045); H.solid(B[0], B[1], w(B[0]), 5, only=1)
    b = P(np.array([.5]), R0(np.array([.5])) + .006, y0 + bh + .013)[0]; badge(H, b, [0, .22, 1], .0165, w, 5); H.parts = ['cloth', 'band', 'piping', 'peak', 'strap', 'metal']; return H

def visor(H, S, R0, y0, reach, wide, droop, w, part, thick=.0022, y=.004):
    """A peak: from the band's foot out over the brow and down, curved both ways, its edge bound."""
    a = lambda u: .5 + (u - .5) * .44 * wide; r_ = lambda u: reach * np.maximum(0, 1 - np.abs(2 * u - 1) ** 2.4) ** .62
    def at(z): return lambda u, v: S.pt(a(u), R0(a(u)) - .001 + r_(u) * v * np.cos(droop), y0 + y - r_(u) * v * np.sin(droop) * (.75 + .35 * v) - .012 * np.abs(2 * u - 1) ** 2 * v + z * (1 - .25 * v))
    H.chart(.19, .062, at(thick), ((18, 4), 4), w, lambda u, v: .0011 * sm(.93, .97, v) + .00025 * noise2(np.c_[u * 14, v * 5], 3), lambda u, v: .5 * sm(.9, 1, v), None, part=part, mirror=False); H.chart(.19, .062, at(0), ((18, 3), 3), w, None, None, lambda u, v: .55 + 0 * u, part=part, mirror=False, inner=True)
    H.chart(.21, .005, lambda u, v: at(0)(u, 1 + 0 * u) * (1 - v[:, None]) + at(thick)(u, 1 + 0 * u) * v[:, None], ((18, 1), 1), w, None, None, None, part=part, mirror=False, only=1)
def badge(H, at, n, r, w, part): # a rayed sun round a boss
    n = norm(np.array(n, float)); x = norm(np.cross([0, 1., 0], n)); y = np.cross(n, x); P, T = [np.asarray(at) + n * .0028], []; k = 32
    for i in range(k): t = i / k * 2 * np.pi; s = r * (1 if i % 2 == 0 else .62) * (1 if i % 4 else 1.12); P.append(np.asarray(at) + (np.cos(t) * x + np.sin(t) * y) * s)
    T = [[0, i + 1, (i + 1) % k + 1] for i in range(k)]; P = np.array(P); H.solid(P, np.array(T), w(P), part, only=1); B = dome(np.asarray(at) + n * .002, n, r * .42, .004); H.solid(B[0], B[1], w(B[0]), part, only=1)

def field_cap(rig, **k):
    """An enlisted man's soft field cap: a cloth band, a low crown that slumps, a stitched cloth peak."""
    H = Hard(rig); S = Skull(rig); w = head_w(rig); y0 = S.top - .092; bh = .036; R0 = lambda u: np.maximum(S.R(u, y0 + .012), S.R(u, y0 + .03)) + .005; per = float(2 * np.pi * R0(np.linspace(0, 1, 40)).mean()); P = S.pt
    H.chart(per, bh, lambda u, v: P(u, R0(u) + .0015 * v, y0 + bh * v), ((36, 2), 2), w, lambda u, v: stitch(v * bh, u * per, .004) + stitch(v * bh, u * per, bh - .005) + .0009 * sm(.97, .93, v) + .0004 * noise2(np.c_[u * 40, v * 5], 3), lambda u, v: .4 * bump(v, 0, .2), lambda u, v: .82 + .18 * v, part=0, mirror=False, close=True)
    edge = lambda u: R0(u) + .012 + .005 * np.sin(u * 2 * np.pi * 2 + .6) + .004 * np.sin(u * 2 * np.pi * 5); top = lambda u: y0 + bh + .062 + .008 * FR(u) + .004 * np.sin(u * 2 * np.pi * 3 + 2)
    fold = lambda u, v: .0024 * np.sin(u * 2 * np.pi * 9 + 5 * noise2(np.c_[u * 7, v * 1.5], 2)) * sm(0, .35, v) * sm(1, .7, v) + .0012 * noise2(np.c_[u * 24, v * 4], 6)
    H.chart(per * 1.06, .062, lambda u, v: P(u, R0(u) + (edge(u) - R0(u)) * np.sin(v * np.pi / 2) - .010 * sm(.8, 1, v), y0 + bh + (top(u) - y0 - bh) * v ** .9 + .006 * sm(.8, 1, v)), ((36, 6), 6), w, fold, None, lambda u, v: .75 + .25 * sm(0, .3, v), part=0, mirror=False, close=True)
    e2 = lambda u: edge(u) - .010
    H.chart(.25, .25, lambda s, t: (lambda a, b: (lambda r, u: P(u, e2(u) * np.minimum(r, 1), (top(u) + .006) * r ** 2 + (y0 + bh + .067) * (1 - r ** 2)))(np.maximum(np.abs(a), np.abs(b)), np.mod(np.arctan2(np.where(np.abs(a) + np.abs(b) < 1e-9, 1e-9, a) * np.sqrt(np.maximum(1 - b * b / 2, 0)), b * np.sqrt(np.maximum(1 - a * a / 2, 0))) / (2 * np.pi) + .5, 1)))(s * 2 - 1, t * 2 - 1), ((10, 10), 10), w, lambda s, t: .002 * noise2(np.c_[s * 6, t * 6], 5) + .0009 * bump(s, .5, .01), None, None, part=0, mirror=False)
    visor(H, S, R0, y0, .050, .96, .42, w, 0, thick=.0032); b = P(np.array([.5]), R0(np.array([.5])) + .0035, y0 + bh * .55)[0]; badge(H, b, [0, .12, 1], .012, w, 1); H.parts = ['cloth', 'metal']; return H

def toque(rig, rise=.17, **k):
    """A chef's toque: a starched band, a tall pleated wall, its crown fallen a little to one side."""
    H = Hard(rig); S = Skull(rig); w = head_w(rig); y0 = S.top - .095; bh = .055; R0 = lambda u: np.maximum(S.R(u, y0 + .012), S.R(u, y0 + .03)) + .005; per = float(2 * np.pi * R0(np.linspace(0, 1, 40)).mean()); lean = lambda P, y: P + np.c_[.10 * np.maximum(0, y - y0 - bh), 0 * y, -.12 * np.maximum(0, y - y0 - bh)] * np.maximum(0, (y - y0 - bh) / rise)[:, None]
    H.chart(per, bh, lambda u, v: S.pt(u, R0(u) + .002 * v, y0 + bh * v), ((40, 2), 2), w, lambda u, v: .0008 * bump(v, .04, .03) + .0008 * bump(v, .97, .03) + .0002 * noise2(np.c_[u * 40, v * 5], 3), None, None, part=0, mirror=False, close=True)
    n = 26; pl = lambda u: np.abs(np.sin(u * np.pi * n)) ** .7; Rw = lambda u, v: R0(u) - .003 + .030 * v ** 1.2 + .0035 * np.sin(u * 2 * np.pi * 3) * v
    H.chart(per * 1.2, rise, lambda u, v: (lambda y: lean(S.pt(u, Rw(u, v), y), y))(y0 + bh - .002 + rise * v), ((48, 8), 8), w, lambda u, v: .0042 * pl(u) * (1 - .35 * v) + .0010 * noise2(np.c_[u * 30, v * 6], 4), None, lambda u, v: (.62 + .38 * pl(u)) * (.8 + .2 * v), part=0, mirror=False, close=True)
    yt = y0 + bh + rise; H.chart(.32, .32, lambda s, t: (lambda a, b: (lambda r, u: (lambda y: lean(S.pt(u, (Rw(u, 1.) + .014 * np.sin(np.minimum(1, (1 - r) * 3) * np.pi)) * np.minimum(r, 1), y), y))(yt + .030 * np.sqrt(np.maximum(0, 1 - r ** 2.4))) - .002)(np.maximum(np.abs(a), np.abs(b)), np.mod(np.arctan2(np.where(np.abs(a) + np.abs(b) < 1e-9, 1e-9, a) * np.sqrt(np.maximum(1 - b * b / 2, 0)), b * np.sqrt(np.maximum(1 - a * a / 2, 0))) / (2 * np.pi) + .5, 1)))(s * 2 - 1, t * 2 - 1), ((14, 14), 14), w, lambda s, t: (lambda r, u: .0035 * pl(u) * sm(.25, .9, r) + .0014 * noise2(np.c_[s * 8, t * 8], 5))(np.hypot(s - .5, t - .5) * 2, np.arctan2(s - .5, t - .5) / (2 * np.pi)), None, None, part=0, mirror=False)
    H.parts = ['cloth']; return H
