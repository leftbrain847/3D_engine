"""The two motor vehicles of the garrison, about 1923: the general's touring car with its hood folded, and a light army truck
with a canvas tilt. Front toward -y. The wheels are part of each body (they are parked); a driven one needs them as parts."""
import math, random
from mathutils import Vector, Matrix
from parts import *

CAR = dict(front=-1.42, rear=1.46, track=.70, r=.385, width=.105)
TRUCK = dict(front=-1.62, rear=1.55, track=.74, r=.43, width=.125)


def green(): return paint('#1d2b22', over='#5a5244', chips=.22, rough=.2, key='staff_green', noise_bump=.02, grime=.45)
def olive(): return paint('#4d5234', over='#7d6b4a', chips=.7, rough=.62, key='army_olive', grime=.7)
def black(): return paint('#131315', over='#4d4640', chips=.35, rough=.3, key='car_black', metal=.25, grime=.5)
def rubber(): return mat('rubber', '#2a2826', rough=.88, noise_bump=.35, noise_scale=90, blotch=.3, grime=.8, grime_color='#6b5a42', grime_dist=.03)
def nickel(): return metal('nickel')
def dust(): return mat('underbody', '#26231f', rough=.92, blotch=.4, grime=.7)


def curve(P, n=6):
    """Smooth points through P (any dimension)."""
    P = [tuple(p) for p in P]; Q = [P[0]] + P + [P[-1]]; out = []
    for i in range(1, len(Q) - 2):
        for j in range(n): t = j / n; a, b, c, d = Q[i - 1:i + 3]; out.append(tuple(.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3) for k in range(len(P[0]))))
    return out + [P[-1]]


def at(path, t):
    q = t * (len(path) - 1); i = min(int(q), len(path) - 2); f = q - i; return tuple(a + (b - a) * f for a, b in zip(path[i], path[i + 1]))


def tyre_wheel(V, m_spoke, m_rim, twin=False, spokes=12):
    """Rubber tyre, painted rim, wooden spokes, hub with its cap toward +x."""
    r, w = V['r'], V['width']; h = w * .5; o = []; t = r - w * .92; ru = rubber()
    prof = [(t, -h * .62), (t + w * .22, -h * .93), (t + w * .5, -h), (r - w * .16, -h * .86), (r - .006, -h * .60), (r, -h * .5), (r, h * .5), (r - .006, h * .60), (r - w * .16, h * .86), (t + w * .5, h), (t + w * .22, h * .93), (t, h * .62)]
    for dx in ((0, -w * 1.25) if twin else (0,)):
        o.append(lathe(ru, prof, 40, dx, 0, 0, axis='x'))
        for i in range(40):  # tread blocks
            a = 2 * math.pi * i / 40
            for s in (-1, 1): b = box(ru, h * .62, .026, .009, s * h * .36 + dx, 0, r - .003, bevel=0); move(b, rx=a + s * .04); o.append(b)
        o.append(lathe(m_rim, [(t - .028, -h * .5), (t - .004, -h * .66), (t + .012, -h * .70), (t + .012, h * .70), (t - .004, h * .66), (t - .028, h * .5), (t - .028, -h * .5)], 40, dx, 0, 0, axis='x'))
    for i in range(spokes):
        a = 2 * math.pi * i / spokes; s = lathe(m_spoke, [(.016, .055), (.021, .09), (.0165, .16), (.015, t - .05), (.019, t - .02)], 8); move(s, rx=a); o.append(s)
    br = nickel(); o.append(lathe(m_rim, [(0, -.05), (.085, -.048), (.09, -.03), (.088, .026), (.07, .040), (.05, .05), (0, .05)], 24, axis='x')); o.append(lathe(br, [(.044, .048), (.046, .055), (.043, .085), (.032, .094), (0, .096)], 18, axis='x'))
    for i in range(6): a = 2 * math.pi * i / 6; o.append(rod(br, .007, .012, .036, math.cos(a) * .068, math.sin(a) * .068, axis='x', seg=6))
    return o


def wheels(V, spoke, rim, twin=False):
    o = []
    for y, tw in ((V['front'], False), (V['rear'], twin)):
        w = tyre_wheel(V, spoke, rim, tw)
        o += move(copy(w, mirror='x'), -V['track'], y, V['r']); o += move(w, V['track'], y, V['r'])
    return o


def wing(m, path, x, w, dome=.035, lip=.022, n=26):
    """A mudguard: a strip along (y, z) points, domed across, with a rolled edge. x: its inner side; w > 0 goes outward by sign."""
    P = curve(path, 6); s = 1 if w > 0 else -1
    def f(u, v):
        y, z = at(P, v); y2, z2 = at(P, min(1, v + .02)); y1, z1 = at(P, max(0, v - .02)); L = math.hypot(y2 - y1, z2 - z1) or 1; ny, nz = -(z2 - z1) / L, (y2 - y1) / L
        if nz < 0: ny, nz = -ny, -nz
        q = dome * (1 - (2 * u - 1) ** 2) - (lip * max(0, (u - .86) / .14)); return (x + w * u, y + ny * q, z + nz * q)
    edge = [f(1, i / 30) for i in range(31)]; return [grid(m, 1, 1, 8, n, f, thick=.008), tube(m, edge, .008, 6)]


def springs(m, x, y, z, L=.95):
    o = []
    for k in range(5): l = L * (1 - .17 * k); o.append(move(tube(m, [(0, (t - .5) * l, -.10 * (1 - (2 * (t - .5) * l / L) ** 2) - k * .009) for t in [i / 10 for i in range(11)]], .024, 6, flat=.2), x, y, z))
    return o + [box(m, .07, .07, .06, x, y, z - .155, bevel=.004)]


def nose(m, y0, y1, w0, w1, z0, h0, h1, shell, louvres=11):
    """Radiator in its shell, bonnet in four panels with louvres, up to the scuttle at y1."""
    o = []; bk = black(); core = mat('radiator_core', '#1b1a18', rough=.6, metal=.4, bump=.5)
    def ring(w, h, t):  # a rounded arch: flat sides, curved top
        a = math.pi * t; return (-w / 2 * math.copysign(abs(math.cos(a)) ** .42, math.cos(a)), h * (.62 + .38 * math.sin(a) ** .62) if .0 < t < 1 else h * .62)
    def arch(w, h, k=18): return [(-w / 2, 0)] + [ring(w, h, i / k) for i in range(k + 1)] + [(w / 2, 0)]
    A = arch(w0, h0); o.append(extrude(shell, [(x, z + z0) for x, z in A], .085, axis='y', y=y0, bevel=.012, seg=2, smooth=40))
    B = arch(w0 - .085, h0 - .085); o.append(extrude(core, [(x, z + z0 + .035) for x, z in B], .012, axis='y', y=y0 - .040, bevel=0))
    for i in range(15): x = -w0 / 2 + .055 + (w0 - .11) * i / 14; o.append(box(bk, .003, .006, (h0 - .10) * (.66 + .34 * math.sqrt(max(0, 1 - (x / (w0 / 2 - .03)) ** 2))), x, y0 - .049, z0 + .035))
    for i in range(9): o.append(box(bk, w0 - .10, .004, .003, 0, y0 - .049, z0 + .06 + i * (h0 * .62) / 9))
    o.append(lathe(shell, [(.032, 0), (.032, .02), (.040, .024), (.040, .042), (.03, .05), (.012, .054), (.009, .085), (0, .09)], 18, 0, y0, z0 + h0 - .004))
    def skin(u, v): w, h = w0 - .02 + (w1 - w0 + .02) * v, h0 - .012 + (h1 - h0 + .012) * v; x, z = ring(w, h, u); return (x, y0 + .045 + (y1 - y0 - .045) * v, z0 + z)
    o.append(grid(m, 1, 1, 30, 8, skin, thick=.008))
    for s in (-1, 1):
        def side(u, v, s=s): w, h = w0 - .02 + (w1 - w0 + .02) * v, h0 - .012 + (h1 - h0 + .012) * v; return (s * w / 2, y0 + .045 + (y1 - y0 - .045) * v, z0 + h * .62 * u)
        o.append(grid(m, 1, 1, 3, 8, side, thick=.008))
        for i in range(louvres):
            v = .16 + .68 * i / (louvres - 1); x, y, z = side(.22, v); hh = side(.84, v)[2] - z
            o.append(tube(m, [(x + s * .004, y, z), (x + s * .012, y, z + .012), (x + s * .012, y, z + hh - .012), (x + s * .004, y, z + hh)], .010, 6, flat=.55)); o.append(box(core, .004, .010, hh - .02, x + s * .008, y + .013, z + .01))
        hinge = [skin(.5 + s * .355, v / 8) for v in range(9)]; o.append(tube(m, hinge, .006, 6))
        for v in (.22, .78): x, y, z = side(.02, v); o.append(box(nickel(), .014, .022, .06, x + s * .012, y, z + .01, bevel=.004))
    o.append(tube(m, [skin(.5, v / 8) for v in range(9)], .006, 6)); return o


def headlamp(shell, x, y, z, r=.115):
    gl = mat('headlamp_glass', '#d9d5c4', rough=.06, metal=.35, grime=.2); o = [lathe(shell, [(0, .16), (.03, .155), (r * .62, .12), (r * .92, .06), (r, .01), (r + .008, 0), (r + .008, -.018), (r - .008, -.022)][::-1], 28, x, y, z, axis='y')]
    o.append(lathe(gl, [(r - .008, -.016), (r * .6, -.026), (0, -.031)][::-1], 28, x, y, z, axis='y')); return o


def bars(m, y, x, z0, z1): return [tube(m, [(s * x, y, z0), (s * x, y, z1)], .014, 8) for s in (-1, 1)]


def buttoned_seat(m, w, d, h, x, y, z, back, lean=.16, rolls=9):
    """A bench: a cushion in rolls and a back in rolls with a fat top."""
    def base(u, v): r = abs(math.sin(math.pi * rolls * u)) ** .45; e = min(1, 6 * u, 6 * (1 - u)) * min(1, 5 * v, 7 * (1 - v)); return (x + (u - .5) * w, y - d / 2 + d * v, z + h * (.62 + .30 * r) * max(.0, e) ** .35)
    def rear(u, v): r = abs(math.sin(math.pi * rolls * u)) ** .45; e = min(1, 6 * u, 6 * (1 - u)); t = .5 + .5 * math.sin(math.pi * min(1, v * 1.06) ** .8); return (x + (u - .5) * w, y + d / 2 + lean * v - (.05 + .075 * r * t) * e ** .4, z + h * .5 + back * v)
    return [grid(m, 1, 1, rolls * 4, 8, base), grid(m, 1, 1, rolls * 4, 10, rear), box(m, w, d, h * .6, x, y, z, bevel=.02, seg=2), box(m, w, .06, back, x, y + d / 2 + .07, z + h * .5, bevel=.02, seg=2, rot=Matrix.Rotation(-math.atan2(lean, back), 3, 'X')), tube(m, [(x - w / 2, y + d / 2 + lean + .01, z + h * .5 + back), (x + w / 2, y + d / 2 + lean + .01, z + h * .5 + back)], .035, 12)]


def steering(x, y, z, lean=.62, r=.20):
    wd, bk = wood('walnut', rough=.25), black(); P = [(math.cos(2 * math.pi * i / 28) * r, math.sin(2 * math.pi * i / 28) * r, 0) for i in range(28)]
    w = [tube(wd, P, .014, 8, closed=True), lathe(nickel(), [(0, -.02), (.035, -.015), (.035, .008), (.02, .016), (0, .018)], 16)] + [tube(bk, [(0, 0, 0), (math.cos(a) * r, math.sin(a) * r, 0)], .009, 6, flat=.6) for a in (.4, .4 + math.pi / 2, .4 + math.pi, .4 + 3 * math.pi / 2)]
    w.append(rod(bk, .017, .62, 0, 0, -.62)); return move(w, x, y, z, rx=lean)


def staff_car():
    g, bk, ni, le, wd = green(), black(), nickel(), leather('#5c3420', key='car_hide', rough=.4), wood('walnut'); V = CAR; o = []
    o += wheels(V, paint('#8a7a4e', over='#5e5148', chips=.3, rough=.35, key='car_spokes'), g)
    for s in (-1, 1): o.append(tube(bk, [(s * .40, -1.93, .50), (s * .40, -1.70, .545), (s * .40, -.4, .55), (s * .42, .9, .55), (s * .42, 1.46, .64), (s * .42, 1.95, .56)], .045, 8, flat=.55, smooth_path=4)); o += springs(bk, s * .42, V['front'], .55); o += springs(bk, s * .44, V['rear'], .60, 1.05)
    o.append(tube(bk, [(-V['track'] + .04, V['front'], V['r']), (-.4, V['front'], V['r'] - .05), (.4, V['front'], V['r'] - .05), (V['track'] - .04, V['front'], V['r'])], .024, 10, smooth_path=4)); o.append(rod(bk, .035, 2 * V['track'] - .06, -V['track'] + .03, V['rear'], V['r'], axis='x')); o.append(lathe(bk, [(0, -.12), (.07, -.10), (.125, -.03), (.125, .03), (.07, .10), (0, .12)], 20, 0, V['rear'], V['r'], axis='x')); o.append(rod(bk, .022, 2.3, 0, -.85, .42, axis='y')); o.append(box(dust(), .74, 3.2, .05, 0, .1, .50)); o.append(tube(bk, [(.24, -.9, .42), (.26, .6, .38), (.30, 1.9, .40)], .025, 10, smooth_path=4))
    o += nose(g, -1.62, -.62, .50, .86, .58, .60, .62, ni)
    # scuttle: from the bonnet's arch out to the body
    def scut(u, v):
        a = math.pi * u; w = .86 + (1.26 - .86) * v ** 1.3; h = .62 + .035 * v; c = abs(math.cos(a)) ** .42 * (1 if math.cos(a) >= 0 else -1); return (-w / 2 * c, -.62 + .30 * v, .58 + (h * (.62 + .38 * math.sin(a) ** .62) if 0 < u < 1 else h * .62))
    o.append(grid(g, 1, 1, 30, 6, scut, thick=.01))
    for s in (-1, 1): o.append(grid(g, 1, 1, 3, 6, lambda u, v, s=s: (s * (.86 + .40 * v ** 1.3) / 2, -.62 + .30 * v, .58 + (.62 + .035 * v) * .62 * u), thick=.01))
    # the tub: one skin round the back, fuller at the waist
    R = .24; half, y0, y1 = .63, -.34, 1.86; plan = [(-half, y0)] + [(-half, y0 + (y1 - R - y0) * i / 20) for i in range(1, 21)] + [(-half + R - R * math.cos(a), y1 - R + R * math.sin(a)) for a in [math.pi / 2 * i / 10 for i in range(1, 11)]]; plan = plan + [(-x, y) for x, y in plan[::-1][0:]]
    def top(y): return 1.19 + (.0 if y > .62 else 0) - .055 * math.exp(-((y - .05) / .20) ** 2) - .045 * math.exp(-((y - 1.0) / .20) ** 2) + .04 * max(0, (y - 1.4) / .5)
    def tub(u, v): x, y = at(plan, u); z = .575 + (top(y) - .575) * v; k = 1 + .045 * math.sin(math.pi * (v * .8 + .1)) - .035 * (1 - v) ** 3; return (x * k, y if y < .5 else .5 + (y - .5) * (1 + .03 * math.sin(math.pi * v) - .05 * (1 - v) ** 3), z)
    o.append(grid(g, 1, 1, 84, 9, tub, thick=.016)); rim = [tub(i / 90, 1) for i in range(91)]; o.append(tube(le, [(x * .985, y, z + .006) for x, y, z in rim], .021, 9)); o.append(tube(g, [tub(i / 90, .80) for i in range(91)], .006, 6))
    o.append(box(dust(), 1.18, 2.1, .03, 0, .76, .585)); mat_ = cloth('wool', '#3b352c', key='car_mat'); o.append(box(mat_, 1.12, .62, .012, 0, .0, .617)); o.append(box(mat_, 1.12, .5, .012, 0, 1.0, .617))
    for s in (-1, 1):  # doors: a fine gap, hinges and a handle
        for a, b in ((-.18, .28), (.76, 1.24)):
            for y in (a, b): u = next(i for i in range(200) if (plan[0][0] * s < 0) or True) and 0; pts = []; k = (y - y0) / (y1 - R - y0) * 20 / (len(plan) - 1); k = k if s < 0 else 1 - k; pts = [tub(k, v / 6) for v in range(7)]; o.append(tube(bk, [(x * 1.004, yy, z) for x, yy, z in pts], .0035, 5))
            k = (b - .07 - y0) / (y1 - R - y0) * 20 / (len(plan) - 1); k = k if s < 0 else 1 - k; x, yy, z = tub(k, .86); o.append(tube(ni, [(x, yy, z), (x + s * .035, yy, z), (x + s * .038, yy - .09, z - .004)], .009, 8, smooth_path=3)); k = (a + .005 - y0) / (y1 - R - y0) * 20 / (len(plan) - 1); k = k if s < 0 else 1 - k
            for v in (.25, .75): x, yy, z = tub(k, v); o.append(rod(bk, .010, .05, x + s * .006, yy, z - .025))
    o += buttoned_seat(le, 1.10, .48, .17, 0, .22, .72, .46); o.append(box(g, 1.14, .5, .14, 0, .22, .60, bevel=.01)); o.append(box(g, 1.16, .05, .56, 0, .60, .64, bevel=.02, seg=2)); o += buttoned_seat(le, 1.08, .52, .18, 0, 1.36, .72, .50, lean=.14); o.append(box(g, 1.1, .5, .13, 0, 1.36, .60, bevel=.01))
    o.append(tube(ni, [(-.50, .64, 1.10), (-.46, .68, 1.13), (.46, .68, 1.13), (.50, .64, 1.10)], .011, 8, smooth_path=4))
    o.append(box(wd, 1.16, .03, .20, 0, -.30, .985, bevel=.006, grain='x')); 
    for x, r in ((-.12, .045), (0, .055), (.12, .045)): o.append(lathe(ni, [(r, 0), (r + .006, .004), (r + .004, .012), (r - .004, .012)], 20, x, -.283, 1.085, axis='y')); o.append(lathe(mat('dial', '#e6dfc8', rough=.3), [(0, .007), (r - .003, .006)], 20, x, -.283, 1.085, axis='y'))
    o += steering(-.30, .02, 1.14); o += [tube(bk, [(.02, -.02, .62), (.02, .02, .92)], .009, 7), lathe(bk, [(0, 0), (.018, .006), (.02, .02), (.012, .034), (0, .037)], 12, .02, .02, .915)]
    # windscreen: two frames, the upper one tipped out a little (the panes are left out: clear glass)
    for s in (-1, 1): o.append(tube(ni, [(s * .60, -.33, 1.10), (s * .585, -.31, 1.30), (s * .57, -.29, 1.62)], .013, 8, smooth_path=3)); o.append(lathe(ni, [(0, -.02), (.022, -.018), (.022, .018), (0, .02)], 14, s * .588, -.312, 1.335, axis='x'))
    for a, b in (((1.24, -.318), (1.41, -.305)), ((1.425, -.315), (1.61, -.36))): o.append(tube(ni, [(-.57, a[1], a[0]), (.57, a[1], a[0]), (.565, b[1], b[0]), (-.565, b[1], b[0])], .009, 7, closed=True))
    # hood folded on its irons under a cover, strapped
    cv = cloth('linen', '#4a4334', key='hood_cover', scale=3.2, contrast=1.1)
    def bag(u, v):
        t = (u - .5) * 2; a = -math.pi * 2 * v; r = 1 + .10 * math.sin(t * 9 + 1) * math.sin(a) + .05 * math.sin(t * 23); w = .70 - .02 * abs(t) ** 6; ends = (1 - abs(t) ** 8) ** .4; y = 1.86 - .36 * abs(t) ** 5; return (t * w, y + math.cos(a) * .15 * r * ends, 1.33 + math.sin(a) * .105 * r * ends - .02 * math.cos(math.pi * t))
    o.append(grid(cv, 1, 1, 40, 14, bag))
    for x in (-.42, 0, .42): o.append(tube(le, [(x, 1.86 + math.cos(a) * .165 - .02, 1.33 + math.sin(a) * .118 + .012) for a in [2 * math.pi * i / 16 for i in range(16)]], .013, 6, closed=True, flat=.3)); o.append(box(ni, .034, .012, .036, x, 2.012, 1.32, bevel=.003))
    for s in (-1, 1): o.append(tube(bk, [(s * .665, .95, 1.17), (s * .69, 1.25, 1.27), (s * .69, 1.62, 1.33)], .010, 7, flat=.6, smooth_path=3))
    # wings and running boards in black, lamps, spare, pennant
    for s in (-1, 1):
        o += wing(bk, [(-1.90, .60), (-1.80, .76), (-1.44, .855), (-1.08, .74), (-.86, .53), (-.66, .455)], s * .555, s * .28); o += wing(bk, [(.93, .455), (1.02, .60), (1.18, .78), (1.48, .86), (1.80, .76), (1.93, .56)], s * .585, s * .26)
        o.append(box(bk, .29, 1.62, .022, s * .70, .135, .435, bevel=.005)); [o.append(box(ni, .012, 1.56, .006, s * (.60 + .045 * k), .135, .456)) for k in range(5)]; o.append(box(ni, .012, 1.62, .03, s * .848, .135, .431, bevel=.002)); o.append(grid(bk, 1, 1, 2, 8, lambda u, v, s=s: (s * (.575 - .03 * u), -.62 + 1.56 * v, .45 + .13 * u), thick=.008))
        o += headlamp(ni, s * .365, -1.70, .93); o.append(tube(bk, [(s * .365, -1.62, .82), (s * .365, -1.62, .55)], .014, 8)); o.append(lathe(ni, [(0, .05), (.03, .045), (.042, .01), (.044, -.01), (.036, -.016), (0, -.02)][::-1], 16, s * .60, -.42, 1.06, axis='y')); o.append(tube(bk, [(s * .40, -1.95, .50), (s * .40, -2.02, .47)], .02, 8))
    o.append(tube(ni, [(-.365, -1.63, .82), (.365, -1.63, .82)], .012, 8)); o.append(box(ni, .34, .008, .11, 0, -1.70, .60, bevel=.002)); o.append(tube(bk, [(0, -1.80, .44), (0, -1.70, .44)], .018, 8)); o.append(tube(bk, [(0, -1.80, .44), (.14, -1.81, .43), (.15, -1.87, .43), (.24, -1.88, .42)], .011, 7))
    sp = tyre_wheel(V, bk, g); o += move(sp, 0, 2.07, .82, rz=math.pi / 2); o.append(tube(bk, [(-.18, 1.9, .62), (0, 1.98, .72), (.18, 1.9, .62)], .018, 8, smooth_path=4)); o.append(box(paint('#d8d0b8', chips=.4, key='plate'), .30, .010, .10, -.40, 1.965, .66, bevel=.002)); o.append(lathe(paint('#7a1512', key='tail_red', rough=.15, chips=.05), [(0, .03), (.02, .026), (.032, .01), (.032, 0)][::-1], 14, -.56, 1.955, .74, axis='y'))
    flag, trim = cloth('cotton', '#7f1f1a', key='pennant'), cloth('cotton', '#d9c27a', key='pennant_gold')
    for s in (-1, 1): o.append(rod(ni, .006, .36, s * .66, -1.50, .885)); o.append(lathe(ni, [(0, 0), (.012, .008), (0, .03)], 10, s * .66, -1.50, 1.243)); o.append(grid(flag, 1, 1, 14, 8, lambda u, v, s=s: (s * .66 + .020 * math.sin(u * 7 + s) * u, -1.49 + .25 * u, 1.225 - .16 * v * (1 - .75 * u) - .08 * u * .5 - .01 * math.sin(u * 5)), thick=.003)); o.append(grid(trim, 1, 1, 14, 2, lambda u, v, s=s: (s * .66 + .020 * math.sin(u * 7 + s) * u, -1.49 + .25 * u, 1.225 - .16 * (.42 + .16 * v) * (1 - .75 * u) - .04 * u - .01 * math.sin(u * 5)), thick=.006))
    return o


def army_truck():
    g, bk, wd, st = olive(), black(), wood('raw'), metal('steel', rough=.5, spots=.3); V = TRUCK; o = []; cv = cloth('linen', '#857c5c', key='tilt', scale=3.2, contrast=1.1, blotch=.35, grime=.6, bump=.5)
    o += wheels(V, g, g, twin=True)
    for s in (-1, 1): o.append(box(bk, .07, 4.60, .13, s * .40, .30, .58, bevel=.006)); o += springs(bk, s * .40, V['front'], .60); o += springs(bk, s * .42, V['rear'], .62, 1.2)
    o.append(tube(bk, [(-V['track'] + .04, V['front'], V['r']), (-.4, V['front'], V['r'] - .04), (.4, V['front'], V['r'] - .04), (V['track'] - .04, V['front'], V['r'])], .03, 10, smooth_path=4)); o.append(rod(bk, .045, 2 * V['track'] - .1, -V['track'] + .05, V['rear'], V['r'], axis='x')); o.append(lathe(bk, [(0, -.14), (.08, -.12), (.15, -.03), (.15, .03), (.08, .12), (0, .14)], 20, 0, V['rear'], V['r'], axis='x')); o.append(rod(bk, .026, 2.6, 0, -1.0, .47, axis='y'))
    for y in (-1.9, -.6, .5, 1.6, 2.55): o.append(box(bk, .80, .07, .09, 0, y, .60))
    o += nose(g, -1.86, -.86, .56, .82, .68, .64, .66, paint('#4d5234', over='#8d8a7d', chips=.9, rough=.5, key='army_shell'), louvres=8)
    # scuttle, dash, cab floor, seat on its box, two half doors and a roof on posts that runs into the tilt
    o.append(box(g, 1.30, .05, .70, 0, -.84, .68, bevel=.02, seg=2)); o.append(box(g, 1.30, .30, .035, 0, -.71, 1.355, bevel=.01, rot=Matrix.Rotation(-.12, 3, 'X'))); o.append(box(wd, 1.34, 1.0, .04, 0, -.32, .70, bevel=.004))
    for s in (-1, 1):
        o.append(extrude(g, [(-.84, .72), (.18, .72), (.18, 1.32), (.02, 1.30), (-.12, 1.10), (-.42, 1.04), (-.60, 1.10), (-.72, 1.36), (-.84, 1.38)], .03, axis='x', x=s * .66, bevel=.006, seg=1)); P = curve([(-.84, 1.385), (-.72, 1.365), (-.60, 1.105), (-.42, 1.045), (-.12, 1.105), (.02, 1.305), (.18, 1.325)], 4); o.append(tube(g, [(s * .66, y, z) for y, z in P], .018, 8))
        o.append(tube(bk, [(s * .64, -.80, 1.36), (s * .64, -.76, 2.02)], .018, 8)); o.append(tube(bk, [(s * .64, .16, 1.32), (s * .64, .18, 2.03)], .018, 8)); o.append(tube(bk, [(s * .682, -.55, 1.14), (s * .70, -.60, 1.35), (s * .69, -.66, 1.56)], .009, 7, smooth_path=3))
    o.append(grid(cv, 1, 1, 16, 10, lambda u, v: ((u - .5) * 1.42, -.98 + 1.22 * v, 2.03 + .10 * math.sin(math.pi * u) ** .7 - .012 * math.sin(math.pi * 3 * v) ** 2 - .05 * max(0, .1 - v) / .1), thick=.012)); o.append(grid(cv, 1, 1, 16, 3, lambda u, v: ((u - .5) * 1.42, -.98 + .012 * math.sin(u * 40), 1.99 + .10 * math.sin(math.pi * u) ** .7 - .10 * v - .012 * math.sin(u * 25) ** 2 * v), thick=.008))
    for a, b in ((1.42, 1.66), (1.68, 1.96)): o.append(tube(bk, [(-.60, -.80, a), (.60, -.80, a), (.60, -.775, b), (-.60, -.775, b)], .010, 7, closed=True))
    o += buttoned_seat(leather('#3a2c20', key='truck_hide', rough=.6, wear=.6), 1.18, .44, .14, 0, -.06, 1.0, .44, rolls=7); o.append(box(g, 1.24, .46, .30, 0, -.06, .72, bevel=.01)); o.append(box(wd, 1.30, .04, .62, 0, .22, 1.0, bevel=.004)); o += steering(-.32, -.36, 1.40, lean=.42, r=.215)
    # the bed: planks on bearers, stake sides, tailboard on chains, a bench down each side
    y0, y1, W, z = .30, 2.78, 1.72, 1.06; r = random.Random(3)
    for y in (.45, 1.0, 1.55, 2.1, 2.65): o.append(box(wd, W - .1, .07, .09, 0, y, z - .13, bevel=.005))
    for s in (-1, 1): o.append(box(wd, .09, y1 - y0, .13, s * .40, (y0 + y1) / 2, z - .26, bevel=.006))
    for i in range(9): o.append(box(wd, W / 9 - .006, y1 - y0, .035, -W / 2 + W / 9 * (i + .5), (y0 + y1) / 2, z - .04, bevel=.003))
    for s in (-1, 1):
        for k in range(3): o.append(box(g, .025, y1 - y0, .135, s * (W / 2 + .012), (y0 + y1) / 2, z + .03 + k * .165, bevel=.004))
        for y in (y0 + .08, 1.12, 1.96, y1 - .08): o.append(box(g, .05, .06, .66, s * (W / 2 + .045), y, z - .13, bevel=.005)); [o.append(rod(st, .008, .012, s * (W / 2 + .07) - (0 if s > 0 else .012), y, z + .10 + k * .165, axis='x', seg=6)) for k in range(3)]
        o.append(box(wd, .30, y1 - y0 - .2, .03, s * (W / 2 - .18), (y0 + y1) / 2, z + .40, bevel=.004)); [o.append(box(wd, .05, .05, .40, s * (W / 2 - .30), y, z, bevel=.003)) for y in (.55, 1.55, 2.5)]
        o.append(tube(st, [(s * (W / 2 + .02), y1, z + .42), (s * (W / 2 - .02), y1 + .06, z + .24), (s * (W / 2 - .08), y1 + .035, z + .08)], .007, 6, smooth_path=3))
    for k in range(3): o.append(box(g, W + .02, .025, .135, 0, y1 + .012, z + .03 + k * .165, bevel=.004)); o.append(box(g, W + .02, .025, .135, 0, y0 - .012, z + .03 + k * .165, bevel=.004))
    for x in (-.6, 0, .6): o.append(box(st, .05, .012, .46, x, y1 + .03, z + .04, bevel=.002))
    # tilt: canvas over five hoops, sagging between them, drawn down over the sides and tied; open behind with the flap rolled up
    H, side = 1.36, .30
    def arch(u): a = math.pi * u; c, s_ = math.cos(a), math.sin(a); return (-(W / 2 + .05) * math.copysign(abs(c) ** .5, c), z + side + (H - side) * s_ ** .55 if 0 < u < 1 else z + side)
    def tilt(u, v): x, zz = arch(u); sag = abs(math.sin(math.pi * 4 * v)) ** 1.4; k = 1 - .035 * sag * math.sin(math.pi * u); return (x * (1 - .02 * sag), y0 - .04 + (y1 - y0 + .10) * v, z + side + (zz - z - side) * k + .004 * math.sin(u * 60 + v * 9))
    o.append(grid(cv, 1, 1, 36, 32, tilt, thick=.010))
    for s in (0, 1):
        def skirt(u, v, s=s): x, y, zz = tilt(s, v); k = u; return (x + (1 if s else -1) * (.018 + .012 * math.sin(v * 58)) * k, y, zz - .26 * k - .018 * k * math.sin(v * 41) ** 2)
        o.append(grid(cv, 1, 1, 4, 40, skirt, thick=.008)); rope = mat('rope', '#a8905f', rough=.95, bump=.6, noise_bump=.6, noise_scale=200)
        for i in range(9): v = .06 + .11 * i; x, y, zz = skirt(.86, v); q = 1 if s else -1; o.append(lathe(st, [(.008, -.003), (.014, -.003), (.014, .003), (.008, .003)], 10, x + q * .006, y, zz, axis='x')); o.append(tube(rope, [(x + q * .008, y, zz), (q * (W / 2 + .055), y + .03, z + .02 - .10), (q * (W / 2 + .03), y + .05, z - .10)], .005, 5))
    for i in range(5): v = i / 4; o.append(tube(wd, [(x * .985, y0 + (y1 - y0) * v, zz - .022) for x, zz in [arch(t / 18) for t in range(19)]], .014, 7))
    o.append(grid(cv, 1, 1, 36, 6, lambda u, v: (arch(u)[0] * (1 - .004 * v), y0 - .04, z + .42 + (arch(u)[1] - z - .42) * (1 - v) if True else 0), thick=.008))
    P = [tilt(.16 + .68 * i / 20, 1) for i in range(21)]; o.append(tube(cv, [(x * .94, y + .015, zz - .055 - .006 * math.sin(i * 2.1)) for i, (x, y, zz) in enumerate(P)], .045, 10)); [o.append(tube(rope, [(P[i][0] * .94 + math.cos(a) * 0, P[i][1] + .015 + math.cos(a) * .052, P[i][2] - .055 + math.sin(a) * .052) for a in [2 * math.pi * k / 10 for k in range(10)]], .005, 5, closed=True)) for i in (4, 10, 16)]
    for s in (-1, 1):
        o += wing(bk, [(-2.12, .72), (-2.00, .90), (-1.64, .975), (-1.24, .86), (-1.02, .62), (-.86, .52)], s * .60, s * .30); o.append(box(wd, .30, 1.10, .035, s * .75, -.32, .49, bevel=.005)); [o.append(tube(bk, [(s * .42, y, .60), (s * .74, y, .485)], .014, 7)) for y in (-.7, .05)]
        o += headlamp(bk, s * .37, -1.93, 1.10, .10); o.append(tube(bk, [(s * .37, -1.85, 1.0), (s * .37, -1.82, .68)], .014, 8))
    o.append(tube(bk, [(-.37, -1.86, .99), (.37, -1.86, .99)], .012, 8)); o.append(box(bk, 1.30, .06, .10, 0, -2.24, .56, bevel=.01)); [o.append(box(bk, .07, .30, .08, s * .40, -2.08, .57)) for s in (-1, 1)]; o.append(tube(bk, [(0, -2.28, .52), (0, -2.10, .52)], .018, 8)); o.append(tube(bk, [(0, -2.29, .52), (.15, -2.30, .51), (.16, -2.36, .51), (.26, -2.37, .50)], .012, 7))
    # on board: jerry-can era fuel tin, shovel and pick on the side, a stencilled number
    o.append(box(paint('#7d1f18', chips=.8, rough=.5, key='fuel_tin'), .13, .24, .34, -.78, -.05, .525, bevel=.012)); o.append(tube(st, [(-.78, -.12, .875), (-.78, -.12, .90), (-.78, .02, .90), (-.78, .02, .875)], .006, 6))
    q = W / 2 + .085; o.append(rod(wood('pine'), .016, 1.05, q, 1.15, z + .30, axis='y')); o.append(extrude(metal('iron'), [(1.0, .22), (1.16, .20), (1.17, .40), (1.0, .38), (.86, .30)], .008, axis='x', x=q, z=z, bevel=0))
    star = paint('#d9d2b6', over='#4d5234', chips=.9, key='stencil'); a = [(math.sin(math.pi * i / 5) * (.085 if i % 2 == 0 else .036), math.cos(math.pi * i / 5) * (.085 if i % 2 == 0 else .036) + 1.16) for i in range(10)]
    for s in (-1, 1): o.append(extrude(star, [(y - .56, zz - .23) for y, zz in a], .004, axis='x', x=s * .678, bevel=0))
    return o


ITEMS = {
    'staff_car': dict(build=staff_car, tris=9000, hero=True, density=1.0, label="The general's touring car", spots=[dict(verb='drive', at=[.30, .80, -.02], face=0), dict(verb='sit', at=[-.28, .88, -1.25], face=0), dict(verb='sit', at=[.28, .88, -1.25], face=0)]),
    'army_truck': dict(build=army_truck, tris=9000, hero=True, density=.95, label='Army truck', spots=[dict(verb='drive', at=[.32, 1.1, .2], face=0), dict(verb='board', at=[0, 0, -3.2], face=0), dict(verb='sit', at=[.66, 1.46, -1.5], face=-90), dict(verb='sit', at=[-.66, 1.46, -1.5], face=90)]),
}
