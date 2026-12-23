"""The horse's body as a distance field, sculpted from measurements: a 15.1-hand (1.55 m) carriage horse standing square.
Author-time only. Frame here: x across (+ his right), y forward, z up, metres. field() -> marching cubes -> body.ply-like arrays.
Bones, muscles and skin folds are tapered limbs, lofts and pads joined with smooth unions; the head comes from Poly Haven's
CC0 horse_head sculpture (head.py) and is joined in build.py."""
import os
import numpy as np
H = float(os.environ.get('VOX', .007))  # voxel, m
LO, HI = np.array([-.36, -1.0, -.02]), np.array([.36, 1.55, 2.0])


def smin(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)


class Field:
    def __init__(s):
        s.n = np.ceil((HI - LO) / H).astype(int) + 1; s.ax = [LO[i] + H * np.arange(s.n[i]) for i in range(3)]; s.d = np.full(s.n, 1.0, np.float32)

    def sub(s, lo, hi, pad):
        ix = [slice(max(0, int((lo[i] - pad - LO[i]) / H)), min(s.n[i], int((hi[i] + pad - LO[i]) / H) + 2)) for i in range(3)]
        g = np.meshgrid(*[s.ax[i][ix[i]].astype(np.float32) for i in range(3)], indexing='ij', sparse=True); return tuple(ix), g

    def put(s, ix, d, k):
        s.d[ix] = smin(s.d[ix], d, k).astype(np.float32)

    def dent(s, pts, depth, width, n=8):
        """A soft furrow (depth m at its line, fading over width m) along points; negative depth raises a ridge."""
        P = catmull(np.array(pts, float), n); lo, hi = P.min(0), P.max(0); ix, (x, y, z) = s.sub(lo, hi, width * 3); D = s.d[ix]; m = np.abs(D) < .04; X, Y, Z = (np.broadcast_to(v, D.shape)[m] for v in (x, y, z)); best = np.full(X.shape, 9., np.float32)
        for a, b in zip(P, P[1:]):
            e = b - a; t = np.clip(((X - a[0]) * e[0] + (Y - a[1]) * e[1] + (Z - a[2]) * e[2]) / (e @ e + 1e-12), 0, 1); best = np.minimum(best, (X - a[0] - e[0] * t) ** 2 + (Y - a[1] - e[1] * t) ** 2 + (Z - a[2] - e[2] * t) ** 2)
        E = D.copy(); E[m] += depth * np.exp(-best / width ** 2); s.d[ix] = E

    def ball(s, c, r, k=.03, R=None):
        """An ellipsoid: centre, radii (x, y, z), R: pitch in degrees about x (nose up +)."""
        c, r = np.array(c, float), np.array(r, float); m = r.max(); ix, (x, y, z) = s.sub(c - m, c + m, k * 2 + .03); x, y, z = x - c[0], y - c[1], z - c[2]
        if R: a = np.radians(R); y, z = y * np.cos(a) + z * np.sin(a), -y * np.sin(a) + z * np.cos(a)
        q = np.sqrt((x / r[0]) ** 2 + (y / r[1]) ** 2 + (z / r[2]) ** 2); g = np.sqrt((x / r[0] ** 2) ** 2 + (y / r[1] ** 2) ** 2 + (z / r[2] ** 2) ** 2) + 1e-9
        s.put(ix, q * (q - 1) / g, k)

    def limb(s, pts, k=.03, n=8):
        """A swept tube. pts: (x, y, z, ra, rb): ra across the body, rb fore and aft. Smooth between points."""
        P = catmull(np.array(pts, float), n); lo, hi = P[:, :3].min(0) - P[:, 3:].max(), P[:, :3].max(0) + P[:, 3:].max(); ix, (x, y, z) = s.sub(lo, hi, k * 2 + .03)
        shape = np.broadcast_shapes(x.shape, y.shape, z.shape); best = np.full(shape, 9., np.float32)
        for a, b in zip(P, P[1:]):
            e = b[:3] - a[:3]; L = e @ e
            if L < 1e-10: continue
            m = max(a[3:].max(), b[3:].max()) + k * 2 + .03; l2, h2 = np.minimum(a[:3], b[:3]) - m, np.maximum(a[:3], b[:3]) + m
            j = tuple(slice(*np.searchsorted(v.ravel(), [l2[i], h2[i]])) for i, v in enumerate((x, y, z))); X, Y, Z = x[j[0]], y[:, j[1]], z[:, :, j[2]]
            if 0 in np.broadcast_shapes(X.shape, Y.shape, Z.shape): continue
            t = np.clip(((X - a[0]) * e[0] + (Y - a[1]) * e[1] + (Z - a[2]) * e[2]) / L, 0, 1); ra, rb = a[3] + (b[3] - a[3]) * t, a[4] + (b[4] - a[4]) * t
            u = np.array([1., 0, 0]); f = e / np.sqrt(L); u -= f * (u @ f); u /= np.linalg.norm(u); w = np.cross(f, u); dx, dy, dz = X - a[0] - e[0] * t, Y - a[1] - e[1] * t, Z - a[2] - e[2] * t
            pu, pw, pf = dx * u[0] + dy * u[1] + dz * u[2], dx * w[0] + dy * w[1] + dz * w[2], dx * f[0] + dy * f[1] + dz * f[2]
            rm = np.minimum(ra, rb); q = np.sqrt((pu / ra) ** 2 + (pw / rb) ** 2 + (pf / rm) ** 2); d = (q - 1) * np.where(q > 1, rm, rm)
            best[j] = np.minimum(best[j], d)
        s.put(ix, best, k)


def catmull(P, n):
    out = []; m = len(P)
    for i in range(m - 1):
        a, b, c, d = P[max(0, i - 1)], P[i], P[i + 1], P[min(m - 1, i + 2)]
        for j in range(n): t = j / n; out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    out.append(P[-1]); return np.array(out)


# the trunk by stations along the horse: y, top z, bottom z, half width, height of the widest point (0 bottom .. 1 top)
TRUNK = [(.66, 1.30, .98, .13, .45), (.60, 1.40, .90, .175, .45), (.50, 1.50, .83, .205, .5), (.40, 1.545, .795, .225, .5), (.30, 1.525, .775, .25, .5), (.15, 1.475, .765, .285, .5), (0, 1.455, .765, .30, .5), (-.15, 1.46, .785, .302, .52),
         (-.28, 1.485, .83, .29, .56), (-.40, 1.52, .90, .275, .62), (-.52, 1.525, .97, .262, .64), (-.64, 1.485, 1.02, .235, .62), (-.74, 1.42, 1.07, .19, .6), (-.82, 1.33, 1.13, .12, .55)]


def trunk(F):
    T = np.array(TRUNK)[::-1]; from scipy.interpolate import PchipInterpolator
    f = PchipInterpolator(T[:, 0], T[:, 1:]); ix, (x, y, z) = F.sub((-.36, -.90, .7), (.36, .74, 1.6), .05); Y = y.ravel(); v = f(np.clip(Y, T[0, 0], T[-1, 0]))
    top, bot, hw, wz = (v[:, i][None, :, None].astype(np.float32) for i in range(4)); c = bot + (top - bot) * wz; up = z > c; b = np.where(up, top - c, c - bot)
    e = np.where(up, 1.75, 2.25)  # the back is roofed by the spine and long muscles, the belly is round
    q = (np.abs(x / hw) ** e + np.abs((z - c) / b) ** e) ** (1 / e); d = (q - 1) * np.minimum(hw, b)
    over = np.maximum(y - T[-1, 0], T[0, 0] - y); F.put(ix, np.where(over > 0, np.sqrt(np.maximum(d, 0) ** 2 + over ** 2), d), .01)


# joint centres (x for his left side, y, z), standing square; build.py makes the skeleton from these
J = dict(
    withers=(0, .40, 1.50), chest=(0, .30, 1.18), back=(0, .02, 1.36), loin=(0, -.26, 1.38), pelvis=(0, -.46, 1.38), dock=(0, -.79, 1.385),
    neck0=(0, .50, 1.33), neck1=(0, .66, 1.45), neck2=(0, .80, 1.58), neck3=(0, .90, 1.70), poll=(0, .955, 1.80),
    scapula=(.13, .40, 1.42), shoulder=(.165, .565, 1.07), elbow=(.165, .40, .93), knee=(.155, .425, .515), f_fetlock=(.15, .425, .215), f_coronet=(.15, .485, .095), f_toe=(.15, .545, .0),
    hip=(.14, -.60, 1.25), stifle=(.19, -.395, .935), hock=(.155, -.775, .575), h_fetlock=(.145, -.745, .235), h_coronet=(.145, -.685, .1), h_toe=(.145, -.625, 0.))


def both(f):
    for s in (1, -1): f(s)


def build(head=None):
    F = Field(); trunk(F)
    # neck: deep where it meets the chest, narrow at the throat; a crest along the top, the jugular groove below
    F.limb([(0, .44, 1.24, .15, .27), (0, .58, 1.33, .115, .225), (0, .72, 1.46, .085, .175), (0, .84, 1.60, .080, .150), (0, .92, 1.67, .082, .135)], .07, n=20)
    both(lambda s: F.limb([(s * .10, .60, 1.12, .035, .05), (s * .075, .72, 1.27, .03, .045), (s * .05, .85, 1.43, .025, .04), (s * .04, .91, 1.54, .02, .03)], .04))       # brachiocephalic
    both(lambda s: F.limb([(s * .05, .40, 1.47, .04, .06), (s * .055, .58, 1.52, .035, .05), (s * .05, .75, 1.66, .03, .04), (s * .045, .85, 1.76, .025, .03)], .04))          # splenius and crest
    F.limb([(0, -.05, 1.428, .03, .03), (0, .14, 1.462, .03, .032), (0, .30, 1.508, .032, .036), (0, .43, 1.522, .034, .04), (0, .57, 1.52, .03, .05)], .08)                                                                              # withers' ridge
    def fore(s):
        x = lambda v: s * v
        F.limb([(x(.115), .37, 1.47, .035, .07), (x(.165), .46, 1.28, .05, .085), (x(.185), .56, 1.09, .055, .075)], .05)          # shoulder blade and its muscles
        F.ball((x(.175), .395, 1.08), (.07, .125, .14), .07, 25)                                                                  # triceps
        F.ball((x(.185), .565, 1.06), (.05, .065, .08), .06)                                                                      # point of the shoulder
        F.ball((x(.085), .635, 1.02), (.08, .06, .12), .08)                                                                       # breast (pectorals)
        F.ball((x(.10), .50, .87), (.08, .13, .075), .08)
        F.limb([(x(.165), .40, .97, .066, .088), (x(.168), .405, .87, .06, .078), (x(.165), .415, .74, .046, .058), (x(.16), .42, .62, .037, .042), (x(.157), .425, .55, .037, .04)], .03)  # forearm
        F.limb([(x(.185), .445, .90, .03, .035), (x(.182), .45, .78, .027, .03), (x(.168), .45, .64, .016, .018)], .02)             # extensor carpi, front and outside
        F.limb([(x(.155), .36, .90, .035, .03), (x(.155), .372, .76, .026, .022), (x(.155), .388, .60, .015, .015)], .02)           # flexors behind
        F.ball((x(.155), .335, .945), (.026, .034, .036), .02)                                                                      # point of the elbow
        F.ball((x(.155), .43, .515), (.043, .043, .05), .015); F.ball((x(.155), .392, .525), (.02, .02, .034), .014)                # knee and the bone behind it
        F.limb([(x(.154), .43, .48, .033, .034), (x(.152), .43, .42, .024, .025), (x(.151), .43, .32, .0225, .0235), (x(.15), .43, .25, .027, .028)], .016)  # cannon
        F.limb([(x(.153), .397, .49, .015, .016), (x(.151), .394, .40, .0145, .0145), (x(.15), .394, .30, .015, .015), (x(.15), .40, .235, .018, .018)], .02)  # tendons
        F.ball((x(.15), .428, .215), (.034, .037, .037), .012); F.ball((x(.15), .393, .205), (.023, .021, .025), .012)              # fetlock and ergot
        F.limb([(x(.15), .43, .205, .029, .03), (x(.15), .458, .15, .0265, .027), (x(.15), .485, .10, .036, .038)], .012)            # pastern
        hoof(F, x(.15), .485, 1)
    both(fore)
    def hind(s):
        x = lambda v: s * v
        F.ball((x(.15), -.46, 1.36), (.12, .19, .13), .09, -8)                                                                      # gluteals
        F.ball((x(.215), -.345, 1.375), (.034, .05, .04), .035)                                                                     # point of the hip
        F.limb([(x(.145), -.62, 1.28, .11, .16), (x(.175), -.56, 1.12, .10, .175), (x(.185), -.50, .98, .085, .15), (x(.18), -.49, .86, .062, .10)], .09)  # thigh
        F.limb([(x(.10), -.80, 1.24, .055, .055), (x(.13), -.775, 1.08, .06, .06), (x(.15), -.70, .92, .05, .05), (x(.158), -.66, .80, .03, .035)], .035)   # hamstrings down the back
        F.ball((x(.195), -.385, .955), (.05, .055, .07), .03)                                                                       # stifle
        F.ball((x(.13), -.36, 1.0), (.10, .10, .10), .06)                                                                           # flank fold
        F.limb([(x(.18), -.455, .92, .062, .085), (x(.18), -.53, .82, .058, .075), (x(.17), -.635, .72, .042, .052), (x(.16), -.715, .645, .033, .038)], .03)  # gaskin
        F.limb([(x(.158), -.65, .82, .024, .026), (x(.156), -.725, .72, .018, .022), (x(.155), -.805, .64, .019, .021)], .035)      # the big hock tendon
        F.limb([(x(.155), -.835, .645, .019, .022), (x(.155), -.815, .59, .025, .03), (x(.153), -.795, .54, .023, .026)], .014)     # point of the hock
        F.ball((x(.155), -.755, .585), (.04, .047, .062), .018, -12); F.ball((x(.135), -.735, .565), (.022, .028, .04), .015)
        F.limb([(x(.152), -.755, .53, .032, .036), (x(.15), -.752, .46, .0255, .028), (x(.147), -.748, .34, .0235, .026), (x(.145), -.742, .265, .028, .03)], .012)
        F.limb([(x(.152), -.794, .53, .015, .017), (x(.149), -.788, .43, .0145, .015), (x(.146), -.784, .32, .015, .015), (x(.145), -.776, .255, .018, .018)], .02)
        F.ball((x(.145), -.744, .235), (.0345, .038, .038), .012); F.ball((x(.145), -.78, .225), (.023, .021, .025), .012)
        F.limb([(x(.145), -.742, .225, .029, .03), (x(.145), -.714, .16, .0265, .027), (x(.145), -.685, .105, .0355, .037)], .012)
        hoof(F, x(.145), -.685, .94)
    both(hind)
    both(lambda s: F.limb([(s * .155, -.70, 1.0, .05, .07), (s * .16, -.67, .90, .042, .06), (s * .16, -.68, .81, .03, .045), (s * .157, -.74, .72, .018, .03)], .05))  # skin between the thigh and the hamstrings
    # what lies between: groin, girth line, dock
    F.limb([(0, -.72, 1.385, .045, .045), (0, -.80, 1.36, .03, .032), (0, -.86, 1.30, .024, .025), (0, -.90, 1.18, .018, .018), (0, -.915, 1.05, .01, .01)], .03)
    F.dent([(0, -.86, 1.34), (0, -.88, 1.2), (0, -.80, 1.02)], .03, .028)                                                              # the cleft under the tail
    both(lambda s: F.dent([(s * .13, -.84, 1.2), (s * .19, -.74, 1.02), (s * .20, -.67, .88)], .012, .02))                             # groove between the hamstrings
    both(lambda s: F.dent([(s * .16, .50, 1.42), (s * .22, .47, 1.2), (s * .22, .50, 1.1)], .008, .018))                               # the shoulder blade's spine
    both(lambda s: F.dent([(s * .17, .31, 1.42), (s * .235, .29, 1.2), (s * .235, .29, 1.0)], .008, .034))                             # behind the shoulder
    both(lambda s: F.dent([(s * .28, -.26, 1.33), (s * .29, -.25, 1.2), (s * .27, -.24, 1.06)], .012, .045))                           # hollow of the flank
    both(lambda s: F.dent([(s * .24, .24, 1.0), (s * .2, .22, .86), (s * .1, .22, .78)], .008, .03))                                   # where the girth lies
    for i in range(7): both(lambda s: F.dent([(s * .28, .13 - i * .058, 1.32), (s * .305, .10 - i * .06, 1.12), (s * .28, .09 - i * .06, .96)], .0022, .011))  # ribs, barely
    both(lambda s: F.dent([(s * .05, .60, 1.06), (s * .055, .74, 1.24), (s * .05, .87, 1.43), (s * .05, .945, 1.58)], .009, .014))     # jugular groove
    both(lambda s: F.dent([(s * .205, .47, .90), (s * .20, .455, .76), (s * .18, .44, .62)], .004, .009))                              # between the forearm muscles
    both(lambda s: F.dent([(s * .21, -.50, .90), (s * .21, -.58, .78), (s * .19, -.68, .68)], .004, .010))                             # and the gaskin's
    F.dent([(0, .70, 1.10), (0, .66, .98), (0, .58, .86)], .018, .022)                                                                 # between the breasts
    F.dent([(0, .20, 1.50), (0, -.1, 1.47), (0, -.40, 1.54), (0, -.66, 1.50)], .004, .02)                                              # the back's midline
    if head:
        import head as Head; F.marks = Head.field(F, head, smin)
    from scipy.ndimage import gaussian_filter
    z0 = int((.11 - LO[2]) / H); y1 = int((.98 - LO[1]) / H); F.d[:, :y1, z0:] = gaussian_filter(F.d[:, :y1 + 12, z0 - 8:], .006 / H)[:, :-12, 8:]  # skin over it all; hooves and face stay crisp
    return F


def hoof(F, x, y, k):
    """A hoof: sloped wall at 50 degrees, rounder in front, open heels, flat on the floor."""
    ix, (X, Y, Z) = F.sub((x - .09, y - .10, -.02), (x + .09, y + .14, .115), .0); t = np.clip(Z / .098, 0, 1); cy = y + .035 - .042 * t + .0; r = (.066 - .024 * t) * k
    dx, dy = (X - x) / r, (Y - cy) / (r * (1.16 - .1 * t)); q = np.sqrt(dx ** 2 + np.where(dy > 0, dy, dy * .98) ** 2); d = np.maximum((q - 1) * r, np.maximum(Z - .098, -Z)); d = np.maximum(d, -(np.sqrt(((X - x) / .016) ** 2 + ((Y - (y - .055)) / .04) ** 2) - 1) * .014 - np.maximum(0, Z - .02) * 3)
    F.put(ix, d.astype(np.float32), .006)


def mesh(F):
    from skimage.measure import marching_cubes
    v, f, _, _ = marching_cubes(np.pad(F.d, 1, constant_values=1), 0); return v * H + LO - H, f[:, ::-1]


if __name__ == '__main__':
    import sys, time
    t = time.time(); F = build(sys.argv[2] if len(sys.argv) > 2 else None); v, f = mesh(F); print(len(v), len(f), v.min(0).round(3), v.max(0).round(3), f'{time.time() - t:.0f}s', getattr(F, 'marks', None)); np.savez(sys.argv[1], v=v, f=f, **getattr(F, 'marks', {}))
