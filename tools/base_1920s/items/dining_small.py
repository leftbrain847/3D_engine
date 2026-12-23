"""The dining room's small things: a place setting, the candelabra, decanters on their tray, the mantel clock, a gilt
mirror, a marble bust on its column, the coat stand, the rug, the tea service and the goblets."""
import math, random
import numpy as np
from mathutils import Vector
from parts import *
from bake import ph_model, by_material

PI = math.pi


def front(m, prof, x, y, z, seg=10):
    o = lathe(m, prof, seg); move(o, rx=PI / 2); return move(o, x, y, z)


def silver(): return metal('nickel', key='table_silver', color='#d6d1c4', rough=.2, wear=.25, wear_color='#b09a6a', grime=.55)


def china(): return mat('dinner_china', '#e8e3d4', rough=.14, grime=.3, wear=.15, wear_color='#b9ac90', rough_var=.03, bevel=.001)


def crystal(): return mat('crystal', '#aeb6b4', rough=.04, metal=.55, grime=.25, rough_var=.02, blotch=.05, bevel=.001)


def place_setting():
    w = china(); gold = metal('gold', key='rim_gold', wear=.15, spots=0); sil = silver(); o = []
    def ring(r, z, m=gold, t=.0022, seg=36): o.append(tube(m, [(r * math.cos(a), r * math.sin(a), z) for a in (2 * PI * i / seg for i in range(seg))], t, 4, closed=True))
    o.append(lathe(w, [(0, .003), (.075, .002), (.08, 0), (.09, .002), (.14, .018), (.142, .022), (.136, .023), (.092, .011), (.08, .009), (0, .01)], 36))
    ring(.14, .0225); ring(.094, .0125, t=.0014)
    o.append(lathe(w, [(0, .012), (.045, .01), (.05, .012), (.082, .035), (.098, .048), (.1, .052), (.094, .052), (.078, .04), (.05, .02), (0, .018)], 36))
    ring(.098, .052)
    nap = cloth('linen', '#ded6c2', bump=.5, grime=.2, scale=8)
    for k, (s, rz, z) in enumerate(((1.0, 0, 0), (.9, .04, .006), (.78, -.03, .012))):  # folded to a fan of points
        p = extrude(nap, [(-.062 * s, -.085), (.062 * s, -.085), (.045 * s, .02), (0, .095 * s), (-.045 * s, .02)], .007, 'z', bevel=.0025, seg=2); move(p, rz=rz); o.append(move(p, -.235, 0, .0035 + z))
    o.append(tube(gold, [(-.265, -.035, .024), (-.235, -.032, .027), (-.205, -.035, .024)], .008, 8, smooth_path=4, flat=.45))
    def handle(x, y0, y1): o.append(tube(sil, [(x, y0, .004), (x, y0 + .012, .0055), (x, y0 + .06, .004), (x, y1, .0045)], .006, 8, flat=.45, radii=[.006, .0095, .0058, .0032], smooth_path=3))
    # fork to the left of the plate, knife and spoon to the right
    handle(-.168, -.11, .018)
    o.append(extrude(sil, [(-.003, .015), (.003, .015), (.012, .045), (.012, .055), (-.012, .055), (-.012, .045)], .0022, 'z', -.168, 0, .005))
    for k in range(4): o.append(tube(sil, [(-.168 - .0093 + k * .0062, .053, .005), (-.168 - .0093 + k * .0062, .085, .007), (-.168 - .0093 + k * .0062, .105, .01)], .0019, 4, radii=[.002, .0019, .0007]))
    handle(.172, -.11, -.01)
    o.append(extrude(sil, [(-.004, -.012), (.008, -.012), (.012, .02), (.011, .085), (.003, .11), (-.005, .095), (-.004, .02)], .0022, 'z', .172, 0, .0048, bevel=.0006))
    handle(.212, -.11, .05)
    b = lathe(sil, [(0, -.006), (.012, -.004), (.017, .002), (.0155, .003), (.01, -.002), (0, -.0035)], 18); b.data.transform(Matrix.Scale(1.6, 4, (0, 1, 0))); o.append(move(b, .212, .075, .009))
    # the wine glass, a little red left in it
    x, y = .175, .185
    wine = mat('claret', '#3a060c', rough=.05, grime=0, rough_var=.02, blotch=.05)
    o.append(lathe(crystal(), [(0, 0), (.036, 0), (.034, .003), (.008, .008), (.0045, .016), (.004, .08), (.008, .09), (.026, .1), (.034, .11)], 24, x, y, 0))
    o.append(lathe(wine, [(.034, .11), (.0385, .128), (.0378, .138)], 24, x, y, 0))
    o.append(lathe(crystal(), [(.0378, .138), (.033, .178), (.0315, .18), (.0305, .177), (.035, .14), (0, .137)], 24, x, y, 0))
    return o


def candelabra():
    o = ph_model('brass_candleholders', pick=lambda n: n.startswith('brass_candleholder_03')); by_material(o, lambda m: 'flame' not in m)
    return o


def tray(o, a, b, m):
    """An oval silver tray with a raised gallery rim and two handles."""
    def oval(x, y, z, n=40): return [(x * math.cos(t), y * math.sin(t), z) for t in (2 * PI * i / n for i in range(n))]
    base = lathe(m, [(0, .004), (.985, .004), (1.0, .002), (1.0, .008), (.96, .01), (0, .01)], 40); base.data.transform(Matrix.Diagonal((a, b, 1, 1))); o.append(base)
    o.append(tube(m, oval(a, b, .026), .0055, 6, closed=True)); o.append(tube(m, oval(a, b, .009), .004, 4, closed=True))
    for i in range(28):
        t = 2 * PI * i / 28; o.append(rod(m, .0025, .018, a * math.cos(t), b * math.sin(t), .008, seg=4))
    for sx in (-1, 1):
        o.append(tube(m, [(sx * a * .99, -.05, .028), (sx * (a + .03), -.038, .042), (sx * (a + .038), 0, .046), (sx * (a + .03), .038, .042), (sx * a * .99, .05, .028)], .0055, 6, smooth_path=4))
    for sx in (-1, 1):
        for sy in (-1, 1): o.append(lathe(m, [(0, 0), (.008, 0), (.01, .004), (0, .007)], 8, sx * a * .55, sy * b * .55, -.002))


def decanter_set():
    sil = silver(); cr = crystal(); o = []; tray(o, .25, .17, sil)
    port = mat('port', '#2e050a', rough=.04, grime=0, rough_var=.02, blotch=.05); amber = mat('brandy', '#5a2a06', rough=.04, grime=0, rough_var=.02, blotch=.05)
    def decanter(x, y, liquor, square):
        seg = 8 if square else 28; z = .01
        o.append(lathe(liquor, [(0, 0), (.042, 0), (.05, .008), (.055, .05), (.05, .09), (.036, .118)], seg, x, y, z, smooth=25 if square else 50))
        o.append(lathe(cr, [(.036, .118), (.02, .14), (.014, .155), (.0135, .2), (.02, .208), (.018, .213), (0, .213)], seg, x, y, z, smooth=25 if square else 50))
        o.append(lathe(cr, [(.011, .212), (.012, .224), (.024, .238), (.027, .252), (.018, .268), (0, .272)], seg, x, y, z, smooth=20))
        for r, h in ((.0565, .045), (.0185, .152)): o.append(tube(sil, [(x + r * math.cos(a), y + r * math.sin(a), z + h) for a in (2 * PI * i / 20 for i in range(20))], .0022, 4, closed=True))
        o.append(box(sil, .036, .003, .018, x, y - .058, z + .058, bevel=.001))  # the hanging label
        o.append(tube(sil, [(x - .016, y - .056, z + .074), (x, y - .03, z + .13), (x + .016, y - .056, z + .074)], .0009, 3, smooth_path=4))
    decanter(-.135, .03, port, False); decanter(-.01, .055, amber, True)
    for x, y, full in ((.1, .055, 0), (.17, -.005, 1), (.075, -.07, 0), (-.085, -.09, 1)):
        o.append(lathe(cr, [(0, .01), (.022, .01), (.024, .016), (.023, .022)], 18, x, y, 0))
        o.append(lathe(amber if full else cr, [(.023, .022), (.0265, .045)], 18, x, y, 0))
        o.append(lathe(cr, [(.0265, .045), (.03, .082), (.028, .084), (.026, .08), (.022, .03), (0, .028)], 18, x, y, 0))
    return o


def arch_pts(w, h, n=14):
    """A round-headed outline: straight sides, a half-circle top, standing on z = 0."""
    r = w / 2
    return [(-r, 0), (r, 0)] + [(r * math.cos(PI * i / n), h - r + r * math.sin(PI * i / n)) for i in range(n + 1)]


def mantel_clock():
    """A tambour mantel clock: humped walnut case on a stepped plinth, brass bezel, enamel dial, black hands."""
    wd = wood('walnut', key='clock_case', color='#5a2e18', rough=.3, wear=.15, contrast=1.2); br = metal('brass'); o = []
    W = .36
    o.append(box(wd, W, .13, .016, 0, 0, 0, bevel=.005)); o.append(box(wd, W - .022, .116, .014, 0, 0, .016, bevel=.004))
    def hump(x): return .03 + .112 * math.exp(-(x / .078) ** 4) + .012 * max(0, 1 - (x / .16) ** 2)
    out = [(-.16, .03), (.16, .03)] + [(.16 - .32 * i / 36, .03 + hump(.16 - .32 * i / 36)) for i in range(37)]
    o.append(extrude(wd, out, .09, 'y', 0, 0, 0, bevel=.004))
    o.append(tube(br, [(x, -.046, z - .006) for x, z in out[2:]], .0022, 4))
    cz = .104; f = -.045
    o.append(front(br, [(.058, 0), (.062, .006), (.058, .012), (.052, .012), (.05, .007)], 0, f, cz, 32))
    o.append(front(mat('clock_dial', '#e9e2cc', rough=.25, grime=.2, blotch=.08), [(.051, 0), (.051, .006), (0, .006)], 0, f, cz, 32))
    ink = mat('clock_ink', '#15120f', rough=.4, grime=0)
    for k in range(12):
        a = k * PI / 6; q = box(ink, .0028, .001, .011 if k % 3 == 0 else .007, 0, 0, .033 if k % 3 == 0 else .037); move(q, ry=a); o.append(move(q, 0, f - .0066, cz))
    for a, ln, wdt in ((-PI / 3, .026, .0052), (PI / 3, .04, .0034)):
        q = extrude(ink, [(-wdt / 2, -.006), (wdt / 2, -.006), (.0006, ln), (-.0006, ln)], .0012, 'y'); move(q, ry=a); o.append(move(q, 0, f - .0078, cz))
    o.append(front(br, [(.0055, 0), (.004, .004), (0, .005)], 0, f - .0075, cz, 12))
    for sx in (-1, 1):
        o.append(front(br, [(.011, 0), (.009, .004), (.004, .006), (0, .007)], sx * .115, -.045, .048, 12))
        o.append(lathe(br, [(0, 0), (.012, 0), (.008, .008), (0, .01)], 12, sx * .15, -.04, -.008))
    return o


def wall_mirror():
    """A round-headed gilt mirror: a moulded frame with two beads and a carved crest, over silvered glass."""
    gold = metal('gold', key='mirror_gilt', rough=.34, wear=.4, spots=.1); o = []; W, H, t = .62, .92, .055
    o.append(extrude(gold, arch_pts(W, H, 24), .03, 'y', 0, 0, 0, bevel=.008, holes=[[(x, z + t) for x, z in arch_pts(W - 2 * t, H - 2 * t, 24)]]))
    for d, r in ((.008, .007), (t - .006, .0055)): o.append(tube(gold, [(x, -.018, z + d) for x, z in arch_pts(W - 2 * d, H - 2 * d, 24)], r, 6, closed=True))
    glass = mat('silvered', '#c3c9c8', rough=.06, metal=1, grime=0, rough_var=0, blotch=0, bevel=0)
    o.append(extrude(glass, [(x, z + t - .004) for x, z in arch_pts(W - 2 * t + .008, H - 2 * t + .008, 24)], .004, 'y', 0, .004, 0))
    o.append(front(gold, [(.042, 0), (.036, .012), (.018, .018), (.012, .028), (0, .03)], 0, -.014, H - .012, 20))
    for sx in (-1, 1):
        o.append(tube(gold, [(sx * .02, -.02, H + .012), (sx * .07, -.022, H + .03), (sx * .12, -.022, H + .006), (sx * .115, -.022, H - .02), (sx * .09, -.022, H - .012)], .009, 6, smooth_path=4, radii=[.012, .011, .009, .006, .004]))
        for k in range(3): o.append(front(gold, [(.011 - k * .002, 0), (.007, .006), (0, .008)], sx * (.045 + .03 * k), -.016, H - .004 - .011 * k, 10))
    return o


def marble_bust():
    stone = mat('column_marble', '#3b4a42', rough=.14, grime=.5, spots=.55, spot_color='#9aa89a', spot_scale=9, rough_var=.04, wear=.3, wear_color='#8a948a', bevel=.003)
    br = metal('brass'); o = [box(stone, .36, .36, .07, 0, 0, 0, bevel=.008)]
    o.append(lathe(stone, [(0, .07), (.16, .07), (.165, .09), (.14, .11), (.15, .13), (.12, .15), (.105, .18), (.092, .55), (.086, .86), (.1, .88), (.095, .9), (.125, .93), (.13, .95), (0, .95)], 28))
    o.append(box(stone, .31, .31, .05, 0, 0, .95, bevel=.008))
    for k in range(14):  # flutes standing on the shaft
        a = 2 * PI * k / 14; o.append(tube(stone, [(.106 * math.cos(a), .106 * math.sin(a), .2), (.094 * math.cos(a), .094 * math.sin(a), .55), (.087 * math.cos(a), .087 * math.sin(a), .84)], .009, 5, radii=[.01, .009, .0085]))
    for r, z in ((.108, .172), (.092, .862)): o.append(tube(br, [(r * math.cos(a), r * math.sin(a), z) for a in (2 * PI * i / 28 for i in range(28))], .006, 4, closed=True))
    b = ph_model('marble_bust_01'); o.append(move(b, z=.999))
    return o


def coat_stand():
    wd = wood('mahogany', key='bentwood', color='#4a2416', rough=.28, wear=.25, contrast=.9); br = metal('brass'); o = []
    o.append(lathe(wd, [(0, .16), (.026, .16), (.032, .2), (.022, .24), (.027, .28), (.024, 1.0), (.03, 1.03), (.022, 1.06), (.02, 1.68), (.028, 1.71), (.018, 1.74), (.03, 1.77), (.038, 1.81), (.022, 1.85), (0, 1.86)], 20))
    for k in range(4):  # steam-bent feet
        a = k * PI / 2 + PI / 4; c, s = math.cos(a), math.sin(a)
        o.append(tube(wd, [(r * c, r * s, z) for r, z in ((.015, .52), (.05, .4), (.14, .22), (.22, .08), (.28, .025), (.32, .032), (.335, .06))], .018, 8, smooth_path=4, radii=[.012, .018, .02, .019, .018, .016, .014]))
    o.append(tube(wd, [(.17 * math.cos(a), .17 * math.sin(a), .66) for a in (2 * PI * i / 32 for i in range(32))], .012, 6, closed=True))  # umbrella ring
    for k in range(4):
        a = k * PI / 2 + PI / 4; o.append(rod(wd, .009, .15, 0, 0, .66, axis='x')); o[-1].data.transform(Matrix.Translation((0, 0, .66)) @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Translation((.018, 0, -.66)))
    for k in range(6):  # hooks: an upper arm that curls, a lower peg
        a = k * PI / 3; c, s = math.cos(a), math.sin(a)
        o.append(tube(wd, [(r * c, r * s, z) for r, z in ((.015, 1.55), (.1, 1.57), (.17, 1.64), (.19, 1.73), (.165, 1.77), (.14, 1.745))], .011, 6, smooth_path=4))
        o.append(lathe(br, [(0, -.016), (.012, -.011), (.016, 0), (.012, .011), (0, .016)], 10, .143 * c, .143 * s, 1.742))
        o.append(tube(wd, [(r * c, r * s, z) for r, z in ((.018, 1.56), (.09, 1.5), (.14, 1.5), (.155, 1.535))], .008, 6, smooth_path=4))
    for z in (.27, 1.55): o.append(lathe(br, [(.03, z - .02), (.034, z - .012), (.034, z + .012), (.03, z + .02)], 20))
    # an officer's peaked cap on a front hook
    olive = cloth('wool', '#4d5236', grime=.25, scale=9); band = cloth('velvet', '#6e1a1c', grime=.25); black = mat('patent', '#0e0d0d', rough=.12, grime=.3, rough_var=.03); gold = metal('gold', key='cap_gold', wear=.2)
    cap = [lathe(black, [(.096, 0), (.099, .005), (.096, .012)], 30), lathe(band, [(.096, .012), (.097, .045)], 30),
           lathe(olive, [(.097, .045), (.112, .062), (.135, .086), (.138, .097), (.128, .105), (.07, .11), (0, .108)], 30),
           tube(gold, [(.137 * math.cos(a), .137 * math.sin(a), .092) for a in (2 * PI * i / 30 for i in range(30))], .0028, 4, closed=True),
           tube(gold, [(.102 * math.cos(a), .102 * math.sin(a), .024) for a in (PI * 1.2 + .6 * PI * i / 12 for i in range(13))], .0035, 5),
           grid(black, 1, 1, 14, 4, lambda u, v: ((.096 + .058 * v * math.sin(PI * (.08 + .84 * u)) ** .6) * math.cos(PI * 1.22 + .56 * PI * u), (.096 + .058 * v * math.sin(PI * (.08 + .84 * u)) ** .6) * math.sin(PI * 1.22 + .56 * PI * u), .012 - .026 * v), thick=.004),
           front(gold, [(.017, 0), (.014, .005), (.006, .008), (0, .009)], 0, -.102, .048, 12)]
    for k in range(7): a = 2 * PI * k / 7; cap.append(front(gold, [(.005, 0), (0, .004)], .019 * math.cos(a), -.101, .048 + .019 * math.sin(a), 6))
    move(cap, rx=.55); move(cap, 0, -.165, 1.7); o += cap
    # a cane hooked over the umbrella ring
    cane = wood('dark', key='cane', color='#2c160c', rough=.22, wear=.2)
    o.append(tube(cane, [(.19, -.09, .03), (.165, -.075, .45), (.14, -.06, .9), (.138, -.058, .945), (.165, -.045, .975), (.195, -.035, .955), (.2, -.033, .91)], .011, 8, smooth_path=4, radii=[.009, .011, .013, .013, .014, .014, .013]))
    o.append(rod(br, .012, .04, .19, -.09, .004, seg=10))
    return o


def rug_image():
    """A knotted rug: madder field with a medallion, indigo main border of rosettes, ivory guard stripes."""
    W, H = 768, 512; y, x = np.mgrid[0:H, 0:W].astype(float); X = x / W * 3.0 - 1.5; Y = y / H * 2.0 - 1.0  # metres
    col = lambda c: np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)]) / 255
    red, deep, blue, ivory, gold, green = col('#7c2220'), col('#4e1214'), col('#1f2a4a'), col('#cdbd96'), col('#b0843a'), col('#3f5a44')
    img = np.zeros((H, W, 3)); img[:] = red
    def put(mask, c): img[mask] = c
    edge = np.minimum(1.5 - np.abs(X), 1.0 - np.abs(Y))  # distance in from the rug's edge
    # field: a lattice of small flowers
    s = .14; u = (X / s + .5) % 1 - .5; v = (Y / s + .5) % 1 - .5; odd = (np.floor(X / s + .5) + np.floor(Y / s + .5)) % 2
    put((np.abs(u) + np.abs(v) < .22) & (odd == 0), deep); put((np.abs(u) + np.abs(v) < .12) & (odd == 0), gold)
    put((np.hypot(np.abs(u) - .16, v) < .06) | (np.hypot(u, np.abs(v) - .16) < .06), np.array(green) * (1) if False else green)
    put((np.hypot(u, v) < .08) & (odd == 1), ivory)
    # central medallion with pendants, and quarter medallions in the corners
    def star(cx, cy, a, b, lobes):
        r = np.hypot((X - cx) / a, (Y - cy) / b); t = np.arctan2((Y - cy) / b, (X - cx) / a); return r / (1 + .09 * np.cos(lobes * t) + .03 * np.sign(np.cos(lobes * 3 * t)))
    d = star(0, 0, .62, .43, 8)
    for lim, c in ((1.0, ivory), (.93, blue), (.74, gold), (.69, red), (.5, ivory), (.45, deep), (.3, gold), (.24, blue), (.11, ivory), (.06, red)): put(d < lim, c)
    for k in range(8):
        a = k * PI / 4; put(np.hypot((X - .37 * math.cos(a)) / 1.3, Y - .25 * math.sin(a)) < .035, gold if k % 2 else green)
    for sx in (-1, 1):
        d = star(sx * .74, 0, .12, .1, 6); put(d < 1, ivory); put(d < .78, blue); put(d < .35, gold)
    inner = edge < .36
    for sx in (-1, 1):
        for sy in (-1, 1):
            d = star(sx * 1.14, sy * .64, .36, .28, 8)
            for lim, c in ((1.0, ivory), (.9, blue), (.6, gold), (.52, deep), (.25, ivory)): put((d < lim) & ~inner, c)
    # borders: guards, the wide one with rosettes and diamonds, a saw-tooth edge
    along = np.where(1.5 - np.abs(X) < 1.0 - np.abs(Y), Y, X); across = edge
    saw = np.abs((along / .05) % 1 - .5) * 2
    put((edge < .36) & (edge >= .29), ivory); put((edge < .345) & (edge >= .305) & (saw < .5), red)
    put((edge < .29) & (edge >= .11), blue)
    q = (along / .2 + .5) % 1 - .5; r = np.hypot(q * .2, across - .2); t = np.arctan2(across - .2, q * .2)
    band = (edge < .29) & (edge >= .11)
    for lim, c in ((.066, ivory), (.052, red), (.032, gold), (.014, deep)): put(band & (r < lim * (1 + .14 * np.cos(8 * t))), c)
    q2 = (along / .2) % 1 - .5; put(band & (np.abs(q2 * .2) / .03 + np.abs(across - .2) / .055 < 1), green); put(band & (np.abs(q2 * .2) / .014 + np.abs(across - .2) / .025 < 1), gold)
    put((edge < .11) & (edge >= .045), ivory); put((edge < .095) & (edge >= .06) & (saw < .55), blue)
    put(edge < .045, deep); put((edge < .03) & (saw < .6), gold)
    for lim in (.36, .29, .11, .045): put(np.abs(edge - lim) < .005, deep)
    # knots, abrash (dye lots) and wear down the middle
    rnd = np.random.default_rng(8)
    knot = rnd.random((H // 3 + 1, W // 3 + 1)).repeat(3, 0).repeat(3, 1)[:H, :W]; lots = np.interp(np.arange(H), np.linspace(0, H, 40), rnd.random(40))
    img *= (.82 + .36 * knot + .14 * (lots[:, None] - .5))[..., None]
    worn = np.exp(-((X / .9) ** 2 + (Y / .35) ** 2)) * .22
    img += (col('#a08a6a') - img) * worn[..., None]
    return np.clip(img, 0, 1)


def rug():
    a = rug_image(); H, W = a.shape[:2]
    img = bpy.data.images.new('rug_weave', W, H); rgba = np.ones((H, W, 4), np.float32); rgba[..., :3] = a; img.pixels.foreach_set(rgba.ravel()); img.pack()
    m = bpy.data.materials.new('rug'); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; b = next(n for n in N if n.type == 'BSDF_PRINCIPLED')
    uv = N.new('ShaderNodeUVMap'); uv.uv_map = 'src'; t = N.new('ShaderNodeTexImage'); t.image = img; t.extension = 'EXTEND'; L.new(uv.outputs[0], t.inputs[0]); L.new(t.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = .95
    bp = N.new('ShaderNodeBump'); bp.inputs['Distance'].default_value = .004; bp.inputs['Strength'].default_value = .8; L.new(t.outputs[0], bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal'])
    Wm, Hm = 3.0, 2.0
    def wave(px, py):
        ex, ey = abs(px) / (Wm / 2), abs(py) / (Hm / 2)
        x = px + .009 * math.sin(py * 7.3 + px) * ex ** 6; y = py + .009 * math.sin(px * 6.1 + 1) * ey ** 6
        z = .012 + .006 * max(ex, ey) ** 8 * math.sin(px * 9 + py * 11) + .0025 * math.sin(px * 3.7) * math.sin(py * 4.9)
        return x, y, z
    q = grid(m, 1, 1, 30, 20, lambda u, v: wave((u - .5) * Wm, (v - .5) * Hm))
    D = q.data.uv_layers['src']
    for p in q.data.polygons:
        for i in p.loop_indices:
            j = q.data.loops[i].vertex_index; D.data[i].uv = ((j % 31) / 30, (j // 31) / 20)
    o = [q]; bind = cloth('wool', '#4e1214', scale=20)
    loop = [wave(-Wm / 2 + Wm * i / 30, -Hm / 2) for i in range(31)] + [wave(Wm / 2, -Hm / 2 + Hm * i / 20) for i in range(1, 21)] + [wave(Wm / 2 - Wm * i / 30, Hm / 2) for i in range(1, 31)] + [wave(-Wm / 2, Hm / 2 - Hm * i / 20) for i in range(1, 20)]
    o.append(tube(bind, [(x, y, z - .005) for x, y, z in loop], .008, 5, closed=True, flat=.75))
    fr = cloth('linen', '#cbbd98', key='fringe', scale=20); rnd = random.Random(4)
    for sx in (-1, 1):
        for i in range(84):
            y = -Hm / 2 + .015 + i * (Hm - .03) / 83; x0 = sx * (Wm / 2 - .002); dy = rnd.uniform(-.012, .012); ln = rnd.uniform(.07, .095)
            o.append(grid(fr, 1, 1, 1, 2, lambda u, v: (x0 + sx * ln * v, y + dy * v * v + (u - .5) * .011 * (1 - .45 * v), .011 - .009 * min(1, v * 1.6)), smooth=False))
            if sx < 0: o[-1].data.flip_normals()
    return o


def tea_service():
    sil = silver(); w = china(); gold = metal('gold', key='rim_gold', wear=.15, spots=0); blue = mat('tea_blue', '#33508a', rough=.16, grime=.2); o = []
    tray(o, .3, .22, sil)
    def ring(m, r, x, y, z, t=.0022, seg=24): o.append(tube(m, [(x + r * math.cos(a), y + r * math.sin(a), z) for a in (2 * PI * i / seg for i in range(seg))], t, 4, closed=True))
    def sprigs(x, y, z, r, n):
        for k in range(n):
            a = 2 * PI * k / n - PI / 2; q = front(blue, [(.009, 0), (.005, .0025), (0, .003)], 0, 0, 0, 7); move(q, rz=a + PI / 2); o.append(move(q, x + r * math.cos(a), y + r * math.sin(a), z))
    def pot(x, y, s, spout):
        z = .01
        o.append(lathe(w, [(0, 0), (.04 * s, 0), (.045 * s, .008 * s), (.072 * s, .035 * s), (.078 * s, .062 * s), (.066 * s, .092 * s), (.044 * s, .108 * s), (.046 * s, .114 * s), (0, .114 * s)], 24, x, y, z, smooth=60))
        o.append(lathe(w, [(.044 * s, .114 * s), (.038 * s, .126 * s), (.016 * s, .136 * s), (.008 * s, .14 * s), (.014 * s, .152 * s), (.009 * s, .16 * s), (0, .162 * s)], 20, x, y, z))
        ring(gold, .046 * s, x, y, z + .113 * s); ring(gold, .044 * s, x, y, z + .004); sprigs(x, y, z + .062 * s, .078 * s, 8)
        o.append(tube(w, [(x - .068 * s, y, z + .088 * s), (x - .11 * s, y, z + .092 * s), (x - .118 * s, y, z + .056 * s), (x - .098 * s, y, z + .03 * s), (x - .068 * s, y, z + .032 * s)], .008 * s, 8, smooth_path=4))
        if spout: o.append(tube(w, [(x + .066 * s, y, z + .038 * s), (x + .102 * s, y, z + .055 * s), (x + .112 * s, y, z + .09 * s), (x + .134 * s, y, z + .112 * s)], .011 * s, 10, smooth_path=4, radii=[.02 * s, .013 * s, .009 * s, .0065 * s]))
        else: o.append(tube(w, [(x + .068 * s, y, z + .088 * s), (x + .108 * s, y, z + .08 * s), (x + .102 * s, y, z + .04 * s), (x + .068 * s, y, z + .032 * s)], .008 * s, 8, smooth_path=4))
    pot(-.105, .045, 1.0, True); pot(.105, .075, .68, False)
    for x, y, a in ((.135, -.07, .5), (-.07, -.115, 2.7)):
        o.append(lathe(w, [(0, .012), (.03, .011), (.036, .012), (.068, .021), (.07, .024), (.064, .025), (.036, .017), (0, .016)], 24, x, y, 0))
        ring(gold, .069, x, y, .0245, .0017)
        o.append(lathe(w, [(0, .017), (.022, .017), (.026, .022), (.036, .045), (.043, .068), (.04, .069), (.033, .046), (.022, .026), (0, .025)], 24, x, y, 0, smooth=60))
        ring(gold, .0418, x, y, .069, .0015); sprigs(x, y, .05, .038, 6)
        h = tube(w, [(.035, 0, .06), (.058, 0, .057), (.056, 0, .037), (.031, 0, .033)], .0045, 8, smooth_path=4); move(h, rz=a); o.append(move(h, x, y, 0))
    return o


def goblets():
    """Three chased brass goblets with gilt insides."""
    br = metal('brass', key='goblet_brass', color='#b58a40', rough=.24, spots=.1); inner = metal('gold', key='goblet_gilt', color='#d9a850', rough=.3, wear=.1, spots=0); o = []
    for x, y in ((-.085, .02), (.085, .035), (.005, -.065)):
        o.append(lathe(br, [(0, 0), (.042, 0), (.044, .006), (.03, .012), (.012, .022), (.008, .045), (.017, .056), (.008, .067), (.01, .085), (.02, .092), (.036, .11), (.043, .14), (.044, .175), (.047, .18), (.044, .184)], 16, x, y, 0, smooth=60))
        o.append(lathe(inner, [(.044, .184), (.0405, .175), (.039, .14), (.032, .115), (0, .1)], 16, x, y, 0, smooth=60))
        for r, z in ((.0445, .165), (.043, .006)): o.append(tube(br, [(x + r * math.cos(a), y + r * math.sin(a), z) for a in (2 * PI * i / 16 for i in range(16))], .0022, 4, closed=True))
    return o


def small(build, tris, label, density=1.8, **o):
    return dict(build=build, tris=tris, density=density, label=label, solid=False, **o)


ITEMS = {
    'place_setting': small(place_setting, 1500, 'Place setting', density=2.0),
    'candelabra': small(candelabra, 2400, 'Brass candelabra', density=1.4),
    'decanter_set': small(decanter_set, 2000, 'Decanters on a silver tray', density=2.0, spots=[dict(verb='drink', at=[0, 0, .55], face=180)]),
    'mantel_clock': small(mantel_clock, 1500, 'Mantel clock'),
    'wall_mirror': small(wall_mirror, 1500, 'Gilt wall mirror', density=1.3),
    'marble_bust': dict(build=marble_bust, tris=2800, density=1.3, label='Marble bust on a column'),
    'coat_stand': dict(build=coat_stand, tris=2700, density=1.3, label='Bentwood coat stand', spots=[dict(verb='take', at=[0, 0, .6], face=180)]),
    'rug': dict(build=rug, tris=2900, density=2.0, rays=False, label='Persian rug', solid=False),
    'tea_service': small(tea_service, 3000, 'Tea service', density=2.0, spots=[dict(verb='drink', at=[0, 0, .55], face=180)]),
    'goblets': small(goblets, 2000, 'Brass goblets'),
}
