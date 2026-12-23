"""Small barracks kit: a pair of army boots, the canvas kit bag, tin plates and cups, the boot brush box, a hurricane
lantern, a bugle, folded blankets, a field drum and a water pail."""
import math, random
from mathutils import Vector, Matrix
from parts import *

TAU = 2 * math.pi


# --- army boots ----------------------------------------------------------------------------------------------------
def boot():
    """One boot, toe to -y, sole on the floor."""
    lt = leather('#4a2a18', key='boot_leather', rough=.38, wear=.6, wear_color='#8a5a36'); sole = leather('#2a1a10', key='boot_sole', rough=.7)
    ir = metal('iron'); br = metal('brass'); lace = leather('#20140c', key='boot_lace'); o = []; N = 26
    # the foot: cross sections from heel (y=+.13) to toe (y=-.15); (y, half width, top height, centre x)
    S = [(.135, .030, .07, 0), (.128, .043, .10, 0), (.105, .050, .118, 0), (.07, .049, .122, 0), (.035, .046, .118, 0), (0, .047, .105, -.001), (-.04, .053, .086, -.003), (-.08, .056, .07, -.004), (-.115, .052, .065, -.004), (-.14, .041, .057, -.003), (-.153, .024, .043, -.002)]

    def ring(y, w, top, cx, z0=.026, sq=2.6):
        pts = []
        for k in range(N):
            a = 2 * math.pi * k / N; c, s = math.cos(a), math.sin(a); e = 2 / (sq if s < 0 else 2.0)
            px = w * math.copysign(abs(c) ** e, c); mid = z0 + (top - z0) * .38
            pz = mid + (math.copysign(abs(s) ** (2 / sq), s) * (mid - z0) if s < 0 else s * (top - mid))
            pts.append((cx + px, y, pz))
        return pts
    o.append(loft(lt, [ring(y, w, t, c) for y, w, t, c in S]))
    # shaft rising from the ankle, open at the top
    def cyl(z, rx, ry, cy, lean=0): return [(rx * math.cos(a), cy + ry * math.sin(a), z + lean * math.sin(a)) for a in (2 * math.pi * k / N for k in range(N))]
    prof = [(.07, .048, .06, .066), (.105, .044, .052, .072), (.135, .044, .05, .074), (.175, .048, .055, .074), (.2, .05, .058, .075)]
    o.append(loft(lt, [cyl(z, rx, ry, cy, .006 if z > .15 else 0) for z, rx, ry, cy in prof] + [cyl(.2, .038, .046, .075, .006), cyl(.11, .032, .04, .072)], cap=(True, True)))
    o.append(tube(lt, cyl(.201, .048, .056, .075, .006), .005, 6, closed=True))
    # sole, welt and heel with hobnails
    out = [(c + w * 1.07 * sx, y) for sx in (1,) for y, w, t, c in S] + [(c - w * 1.07, y) for y, w, t, c in S[::-1]]
    out = [(x, y * 1.03) for x, y in out]
    V = [Vector((x, y, 0)) for x, y in out]; n = len(V); out = []
    for i in range(n):  # Catmull-Rom: a round sole, not a cut polygon
        a, b, c, d = (V[(i + j - 1) % n] for j in range(4))
        for t in (0, .5):
            q = .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)
            if not out or (Vector((*out[-1], 0)) - q).length > .002: out.append((q.x, q.y))
    o.append(extrude(sole, out, .014, 'z', 0, 0, .021, bevel=.003, seg=2))
    o.append(extrude(sole, [p for p in out if p[1] < .02], .012, 'z', 0, 0, .009, bevel=.002))
    o.append(extrude(sole, [p for p in out if p[1] > .045], .026, 'z', 0, 0, .014, bevel=.003))
    for y, w, t, c in S[1:-1]:
        if .02 < y < .05: continue
        for sx in (-1, 1): o.append(nail(ir, c + sx * (w * 1.07 + .0005), y * 1.03, .02 if y < .02 else .012, .0035, 'x') if sx > 0 else move(nail(ir, 0, 0, 0, .0035, 'x'), c - w * 1.07 - .0005, y * 1.03, .02 if y < .02 else .012, rz=math.pi))
    # toe cap seam and heel counter stitching
    def seam(y, w, t, c, lift=.0012): return [p for p in ring(y, w + lift, t + lift, c) if p[2] > .032]
    s = seam(-.092, .055, .069, -.004); s.sort(key=lambda p: math.atan2(p[2] - .04, p[0])); o.append(tube(lace, s, .0016, 5))
    s = seam(.09, .05, .121, 0); s.sort(key=lambda p: math.atan2(p[2] - .04, p[0])); o.append(tube(lace, s, .0018, 5))
    # quarters, eyelets and crossed laces up the front
    front = [(-.055, .082), (-.022, .1), (.006, .116), (.016, .14), (.018, .162), (.017, .186)]
    o.append(tube(lt, [(0, y + .012, z - .012) for y, z in front], .019, 10, smooth_path=3, flat=.4))  # tongue
    for sx in (-1, 1):
        o.append(tube(lt, [(sx * .02, y + .004, z + .001) for y, z in front], .0065, 6, smooth_path=2, flat=.6))
        for y, z in front: o.append(lathe(br, [(.0022, 0), (.0046, 0), (.0046, .003), (.0022, .003)], 8, sx * .02, y - .001, z + .004))
    for (y0, z0), (y1, z1) in zip(front, front[1:]):
        for sx in (-1, 1): o.append(tube(lace, [(sx * .019, y0 - .002, z0 + .007), (0, (y0 + y1) / 2 - .008, (z0 + z1) / 2 + .009), (-sx * .019, y1 - .002, z1 + .007)], .0024, 5, smooth_path=3))
    y, z = front[-1]
    for sx in (-1, 1):
        o.append(tube(lace, [(sx * .004, y - .006, z + .008), (sx * .028, y - .02, z + .022), (sx * .043, y - .012, z + .004), (sx * .012, y - .008, z + .006)], .0024, 5, smooth_path=4))
        o.append(tube(lace, [(sx * .004, y - .006, z + .008), (sx * .02, y - .03, z - .02), (sx * .03, y - .04, z - .055)], .0024, 5, smooth_path=4))
    return o


def boots():
    a = join(boot(), 'boot_a'); b = copy(a, mirror='x')
    move(a, -.07, -.004, 0, rz=math.radians(5)); move(b, .072, .018, 0, rz=math.radians(-11))
    return [a, b]


# --- kit bag -------------------------------------------------------------------------------------------------------
def kit_bag():
    cv = cloth('canvas', '#776844', key='bag_canvas', bump=1.0, grime=.35, rough_var=.02); seam = cloth('canvas', '#6f6143', key='bag_seam')
    rope = cloth('canvas', '#b3a37c', key='bag_rope', scale=20); br = metal('brass'); lt = leather('#5a371f')
    N = 48; rnd = random.Random(7); H = .8
    #        z,    r,    folds, lean
    prof = [(.0, .12, 0, 0), (.012, .165, .01, 0), (.05, .183, .03, 0), (.12, .185, .05, 0), (.2, .172, .04, .004), (.32, .165, .03, .01), (.44, .168, .035, .016), (.54, .158, .05, .022),
            (.62, .135, .09, .03), (.68, .095, .18, .036), (.715, .052, .28, .04), (.735, .045, .14, .042), (.755, .062, .2, .046), (.775, .08, .22, .052), (.79, .09, .24, .056)]

    def R(z, r, f, a): return r * (1 + f * (.55 * math.sin(11 * a + z * 9) + .45 * math.sin(5 * a - z * 21 + 1.3)) + .018 * math.sin(31 * z + 3 * a) * math.sin(2 * a + 17 * z)) - .009 * math.exp(-((z - .2 - .02 * math.sin(2 * a)) / .016) ** 2) * max(0, math.sin(a * 2 + .7)) - .008 * math.exp(-((z - .43 - .03 * math.sin(a + 2)) / .018) ** 2) * max(0, math.sin(a * 3))
    dense = []
    for (z0, r0, f0, l0), (z1, r1, f1, l1) in zip(prof, prof[1:]):
        for s in range(3): t = s / 3; dense.append(tuple(a + (b - a) * t for a, b in zip((z0, r0, f0, l0), (z1, r1, f1, l1))))
    dense.append(prof[-1])

    def pt(z, r, f, l, a, off=0): q = R(z, r, f, a) + off; return (q * math.cos(a), q * math.sin(a) + l, z + (.006 * math.sin(5 * a + 1) if z > .77 else 0))
    rings = [[pt(z, r, f, l, 2 * math.pi * k / N) for k in range(N)] for z, r, f, l in dense]
    inner = [[pt(z, r, f, l, 2 * math.pi * k / N, -.008) for k in range(N)] for z, r, f, l in ((.79, .09, .24, .056), (.755, .062, .2, .046), (.74, .045, .14, .042))]
    o = [loft(cv, rings + inner, smooth=75)]
    for j, k in enumerate((-math.pi / 2 - .5, math.pi / 2 + .2)):  # two sewn seams
        o.append(tube(seam, [pt(z, r, f, l, k, .001) for z, r, f, l in dense[3:-12]], .006, 6, flat=.6))
    o.append(tube(seam, [pt(.05, .183, .03, 0, 2 * math.pi * k / N, .001) for k in range(N)], .006, 6, closed=True))
    for dz, tilt in ((0, 0), (.012, .006)):  # the cord wound round the neck
        o.append(tube(rope, [(.058 * math.cos(a), .058 * math.sin(a) + .042, .72 + dz + tilt * math.sin(a)) for a in (2 * math.pi * k / 24 for k in range(24))], .0065, 7, closed=True))
    for sx, L in ((-1, .24), (1, .17)):
        o.append(tube(rope, [(sx * .012, -.016, .73), (sx * .04, -.075, .71), (sx * .06, -.125, .66), (sx * .055, -.17, .73 - L)], .006, 7, smooth_path=5))
        o.append(lathe(rope, [(0, 0), (.012, .004), (.01, .025), (.006, .03), (0, .032)], 8, sx * .055, -.17, .73 - L - .025))
    # carrying strap down the front, riveted to a leather tab
    path = [pt(z, r, f, l, -math.pi / 2, .029 + .022 * math.sin(math.pi * min(1, max(0, (z - .2) / .42)))) for z, r, f, l in dense if .14 < z < .63]
    o.append(tube(lt, path, .02, 8, smooth_path=3, flat=.16))
    for p in (path[0], path[-1]):
        o.append(box(lt, .065, .02, .07, p[0], p[1] + .008, p[2] - .035, bevel=.007))
        for dx in (-.015, .015): o.append(move(nail(br, 0, 0, 0, .007, 'y'), p[0] + dx, p[1] - .004, p[2], rz=math.pi))
    return o


# --- tin plates and cups -------------------------------------------------------------------------------------------
def tin_plate(o, x, y, z, rz=0, tin=None):
    body, rim = tin
    o.append(lathe(body, [(0, .002), (.07, 0), (.088, .004), (.11, .022), (.122, .024), (.122, .027), (.108, .027), (.086, .009), (.07, .006), (0, .007)], 24, x, y, z))
    o.append(tube(rim, [(x + .121 * math.cos(a), y + .121 * math.sin(a), z + .0258) for a in (2 * math.pi * k / 24 for k in range(24))], .0032, 5, closed=True))


def tin_cup(o, x, y, z, rz, m):
    body, rim = m; a = []
    a.append(lathe(body, [(0, 0), (.04, 0), (.043, .006), (.047, .085), (.044, .087), (.038, .08), (.033, .012), (0, .009)], 20))
    a.append(tube(rim, [(.046 * math.cos(t), .046 * math.sin(t), .086) for t in (2 * math.pi * k / 20 for k in range(20))], .0032, 5, closed=True))
    a.append(tube(body, [(.044, 0, .07), (.068, 0, .072), (.075, 0, .05), (.066, 0, .025), (.042, 0, .017)], .006, 7, smooth_path=3, flat=1))
    a.append(lathe(mat('coffee', '#22120a', rough=.08, grime=0), [(.034, 0), (0, 0)], 20, 0, 0, .022))
    move(a, x, y, z, rz=rz); o += a


def tin_stack():
    e = enamel(); o = []; r = random.Random(5)
    for i in range(6): tin_plate(o, -.08 + r.uniform(-.004, .004), .02 + r.uniform(-.004, .004), i * .0125, 0, e)
    tin_cup(o, .12, -.04, 0, -.5, e); tin_cup(o, .12, -.04, .089, .9, e); tin_cup(o, .1, .09, 0, 2.2, e)
    st = metal('tin', key='cutlery', rough=.3)
    for dx, a in ((-.02, .5), (.025, .75)):
        s = [extrude(st, [(-.005, -.08), (.005, -.08), (.004, .02), (.013, .055), (.011, .085), (0, .095), (-.011, .085), (-.013, .055), (-.004, .02)], .0025, 'z', 0, 0, 0, bevel=.001)]
        move(s, .0 + dx * 1.6, -.135, .0015, rz=a + .9); o += s
    return o


# --- boot brush box ------------------------------------------------------------------------------------------------
def brush_box():
    wd = wood('walnut', key='box_wood', wear=.85, rough=.55, spots=.2, spot_color='#24140a', spot_scale=14); br = metal('brass'); o = []; W, D, H = .42, .22, .19
    o.append(box(wd, W, D, .016, 0, 0, .012, bevel=.004, grain='x'))
    for sx in (-1, 1):
        for sy in (-1, 1): o.append(box(wd, .03, .03, .014, sx * (W / 2 - .025), sy * (D / 2 - .025), 0, bevel=.006))
    for sy in (-1, 1): o.append(box(wd, W - .02, .016, H - .03, 0, sy * (D / 2 - .016), .028, bevel=.004, grain='x', seg=2))
    for sx in (-1, 1):
        o.append(extrude(wd, [(-D / 2 + .01, .028), (D / 2 - .01, .028), (D / 2 - .01, H), (.04, H + .03), (-.04, H + .03), (-D / 2 + .01, H)], .018, 'x', sx * (W / 2 - .02), 0, 0, bevel=.005, seg=2, grain='y'))
        for y in (-.085, .085):
            for z in (.05, .15): o.append(nail(br, sx * (W / 2 - .011), y, z, .006, 'x') if sx > 0 else move(nail(br, 0, 0, 0, .006, 'x'), -(W / 2 - .011), y, z, rz=math.pi))
    for sy in (-1, 1):  # a framed panel on each long side
        y = sy * (D / 2 - .005)
        for z in (.045, H - .05): o.append(box(wd, W - .09, .01, .022, 0, y, z, bevel=.004, grain='x'))
        for sx in (-1, 1): o.append(box(wd, .022, .01, H - .117, sx * (W / 2 - .056), y, .067, bevel=.004, grain='z'))
        o.append(box(br, .05, .004, .018, 0, sy * (D / 2 - .001), H - .045, bevel=.002))
    # lid and the foot rest the boot goes on
    o.append(box(wd, W - .05, D - .03, .016, 0, 0, H - .004, bevel=.004, grain='x', seg=2))
    o.append(box(wd, .05, .05, .06, 0, 0, H + .012, bevel=.01, seg=2))
    foot = [(-.035, -.11), (.035, -.11), (.046, -.075), (.04, -.02), (.028, .02), (.036, .08), (.028, .108), (0, .118), (-.028, .108), (-.036, .08), (-.028, .02), (-.04, -.02), (-.046, -.075)]
    o.append(extrude(wd, foot, .022, 'z', 0, 0, H + .083, bevel=.008, seg=2, grain='y'))
    br_w = wood('pine', key='brush_back', color='#8a5a2e'); hair = cloth('towel', '#2b1d12', key='horsehair', scale=40)

    def brush(x, y, z, rz):
        b = [extrude(br_w, [(-.075, -.012), (-.062, -.026), (.062, -.026), (.075, -.012), (.075, .012), (.062, .026), (-.062, .026), (-.075, .012)], .022, 'z', 0, 0, .04, bevel=.007, seg=2)]
        r = random.Random(int(abs(x) * 100) + 3)
        for i in range(11):
            for j in range(3): b.append(lathe(hair, [(0, 0), (.0075 + r.random() * .001, .004), (.006, .03)], 6, -.062 + i * .0124 + r.uniform(-.001, .001), -.015 + j * .015, 0))
        move(b, x, y, z, rz=rz); o.extend(b)
    brush(-.11, -.005, H + .012, 1.45); brush(.12, .0, H + .012, 1.75)
    # polish tin with its lid off, and a rag over the front
    o.append(lathe(metal('tin'), [(0, 0), (.044, 0), (.045, .024), (.041, .025), (.039, .008), (0, .008)], 28, .275, -.02, 0))
    o.append(lathe(mat('polish', '#1c120c', rough=.3, noise_bump=.5, grime=0), [(.039, 0), (0, 0)], 28, .275, -.02, .016))
    o.append(lathe(paint('#6e241c', over='#9a9a96', chips=.6, key='tin_lid'), [(0, 0), (.046, 0), (.047, .012), (.042, .016), (0, .017)], 28, .285, .08, 0))
    rag = cloth('cotton', '#a89a7c', grime=.8, grime_color='#1c120c')
    o.append(grid(rag, 1, 1, 14, 18, lambda u, v: (-.14 + u * .11 + .006 * math.sin(v * 9), -D / 2 - .006 - .006 * math.sin(u * 14) * v if v > .35 else -D / 2 + .09 - v * .275, H + .016 if v <= .35 else H + .012 - (v - .35) * .2 + .008 * math.sin(u * 8) * (v - .35)), thick=.004))
    return o


# --- hurricane lantern ----------------------------------------------------------------------------------------------
def lantern():
    """A tubular kerosene lantern in worn green paint: oil fount, two side tubes, burner, wire guard, vented cap, bail."""
    pt = paint('#3f4a38', over='#6b5a44', chips=.8, rough=.4, key='lantern_paint'); br = metal('brass'); st = metal('iron'); wd = wood('dark'); o = []
    o.append(lathe(pt, [(0, 0), (.07, 0), (.078, .006), (.08, .016), (.076, .022), (.082, .03), (.084, .048), (.076, .066), (.05, .078), (.034, .082), (0, .082)], 32))
    o.append(lathe(br, [(0, .072), (.017, .074), (.017, .092), (.012, .096), (0, .096)], 16, -.038, -.036, 0))  # filler cap
    o.append(lathe(br, [(.036, .08), (.042, .09), (.04, .104), (.05, .108), (.052, .116), (.044, .118), (.022, .12), (0, .12)], 28))  # burner
    o.append(box(mat('wick', '#1a120a', rough=.9, grime=0), .022, .006, .016, 0, 0, .118, bevel=.0015))
    o.append(rod(br, .0028, .05, .035, 0, .098, axis='x', seg=8)); o.append(rod(br, .014, .006, .083, 0, .098, axis='x', seg=16))
    for sx in (-1, 1):  # the side tubes that feed air round to the burner
        o.append(tube(pt, [(sx * .07, 0, .055), (sx * .098, 0, .085), (sx * .1, 0, .17), (sx * .098, 0, .25), (sx * .078, 0, .29), (sx * .03, 0, .3)], .012, 10, smooth_path=5))
        o.append(tube(pt, [(sx * .098, 0, .235), (sx * .06, 0, .245)], .005, 6))
    o.append(lathe(pt, [(.052, .25), (.06, .256), (.058, .268), (.03, .278), (.028, .3), (.045, .304), (.062, .312), (.06, .318), (.036, .33), (.032, .342), (.044, .347), (.043, .354), (.02, .366), (0, .368)], 32))
    for k in range(10): a = TAU * k / 10; o.append(rod(mat('vent', '#0c0a08', rough=.6, grime=0), .0045, .006, .029 * math.cos(a), .029 * math.sin(a), .286, seg=8))
    for z, r in ((.15, .07), (.21, .067)): o.append(tube(st, [(r * math.cos(TAU * k / 28), r * math.sin(TAU * k / 28), z) for k in range(28)], .0022, 5, closed=True))
    for sy in (-1, 1): o.append(tube(st, [(0, sy * .045, .11), (0, sy * .072, .15), (0, sy * .069, .21), (0, sy * .056, .256)], .0022, 5, smooth_path=4))
    # the bail, swung back to rest, with its wooden grip
    bail = [(-.104, 0, .262), (-.11, .03, .34), (-.07, .085, .405), (0, .1, .418), (.07, .085, .405), (.11, .03, .34), (.104, 0, .262)]
    o.append(tube(st, bail, .0033, 8, smooth_path=6)); o.append(lathe(wd, [(0, -.03), (.007, -.029), (.0105, -.012), (.0105, .012), (.007, .029), (0, .03)], 14, 0, .1, .418, axis='x'))
    return o


def lantern_glass():
    return [lathe(mat('glass', '#dfe8e4', rough=.05, grime=0), [(.042, .116), (.05, .128), (.064, .155), (.066, .175), (.058, .212), (.046, .238), (.046, .252)], 28)]


# --- bugle -----------------------------------------------------------------------------------------------------------
def bugle():
    """A field bugle lying on its side: two turns of brass tube, a flared bell, a mouthpiece and a braided cord."""
    br = metal('brass', key='bugle_brass', spots=.16, rough=.2, wear=.7); ni = metal('nickel'); cord = cloth('cotton', '#8a1f1a', key='bugle_cord', scale=40, rough=.6); o = []
    z = .062
    def turn(y0, y1, x0, x1, dz):  # a racetrack loop
        r = (y1 - y0) / 2; cy = (y0 + y1) / 2
        right = [(x1 + r * math.sin(a), cy - r * math.cos(a), z + dz) for a in (math.pi * k / 8 for k in range(9))]
        left = [(x0 - r * math.sin(a), cy + r * math.cos(a), z + dz) for a in (math.pi * k / 8 for k in range(9))]
        return right + left
    # mouthpipe -> round twice -> bell
    path = [(-.2, -.05, z), (-.06, -.05, z - .004)] + turn(-.05, .05, -.085, .095, -.004)[:] + [(.0, -.05, z + .006)] + turn(-.052, .048, -.08, .09, .012) + [(-.01, -.052, z + .016), (.05, -.053, z + .012)]
    n = len(path); o.append(tube(br, path, .0085, 10, smooth_path=3, radii=[.006 + .0045 * i / (n - 1) for i in range(n)]))
    bell = lathe(br, [(.0105, 0), (.012, .04), (.016, .08), (.023, .11), (.036, .135), (.054, .15), (.062, .153), (.061, .156), (.05, .153), (.032, .137), (.019, .11), (.012, .08), (.0085, .04), (.007, 0)], 36, axis='x'); move(bell, .045, -.053, z + .012); o.append(bell)
    o.append(tube(br, [(.045 + .153, -.053 + .0625 * math.cos(TAU * k / 36), z + .012 + .0625 * math.sin(TAU * k / 36)) for k in range(36)], .0028, 6, closed=True))
    mp = lathe(ni, [(.004, 0), (.015, .001), (.016, .006), (.01, .012), (.0065, .022), (.0068, .04), (.005, .042)], 18, axis='x'); move(mp, -.238, -.05, z); o.append(mp)
    for x in (-.045, .055): o.append(box(br, .012, .11, .006, x, -.001, z + .014, bevel=.002))
    for x in (-.105, -.02, .06): o.append(tube(br, [(x, -.05 + .011 * math.cos(TAU * k / 16), z + .011 * math.sin(TAU * k / 16)) for k in range(16)], .0032, 6, closed=True))
    for dy, L in ((0, 1), (.012, .8)):
        o.append(tube(cord, [(-.105, -.05, z + .012), (-.09, -.085 - dy, .03), (-.04, -.115 - dy, .006), (.02, -.095 - dy * 2, .006), (.06, -.066, z + .016)], .0046, 7, smooth_path=8))
    for x, y in ((-.04, -.125), (-.015, -.135)):
        o.append(lathe(cord, [(0, 0), (.006, .003), (.008, .012), (.004, .016), (.011, .05), (0, .052)], 12, 0, 0, 0, axis='x')); move(o[-1], 0, 0, 0, rz=-1.9); move(o[-1], x, y, .011)
    return o


# --- folded blankets -------------------------------------------------------------------------------------------------
def blankets():
    """Three wool blankets folded square and stacked: the fold is round at the front, the layers part at the back. Each is one
    sweep of its side view across its width, so it is made at its own triangle count and nothing has to be thinned."""
    o = []; rnd = random.Random(4)
    cols = [('#5c6150', 'wool_olive'), ('#6c675e', 'wool_grey'), ('#585c48', 'wool_green')]
    band = cloth('wool', '#8c2f22', key='wool_band', bump=.9)
    z = 0
    for i, ((c, k), h) in enumerate(zip(cols, (.096, .09, .084))):
        w, d = .56 - i * .012, .42 - i * .008; m = cloth('wool', c, key=k, bump=1.0, grime=.3); r = h / 2
        side = [(d / 2, .004), (d * .2, 0), (-d / 2 + r, 0)]  # along the bottom to the fold
        side += [(-d / 2 + r - r * math.sin(a), r - r * math.cos(a)) for a in (math.pi * q / 8 for q in range(1, 8))]
        side += [(-d / 2 + r, h), (-d * .2, h * 1.015), (d * .2, h), (d / 2 - .006, h * .96), (d / 2, h * .8), (d / 2 - .012, h * .56),
                 (d / 2 - .06, h * .5), (d / 2 - .012, h * .44), (d / 2, h * .2)]  # the back, parted between the two layers
        rz, dx, dy = rnd.uniform(-.045, .045), rnd.uniform(-.008, .008), rnd.uniform(-.008, .008)

        def ring(u, grow=0.0):
            x = (u - .5) * w; edge = 1 - .16 * abs(2 * u - 1) ** 12
            sag = .005 * math.sin(math.pi * u) + .0025 * math.sin(17 * u + i * 2)
            return [(x, y * (1 - .012 * math.sin(math.pi * u)) + (grow if y > 0 else -grow), h / 2 + (zz - h / 2) * edge + (grow if zz > h / 2 else -grow) + sag * (zz / h)) for y, zz in side]
        got = [loft(m, [ring(u) for u in (0, .03, .1, .25, .4, .55, .7, .84, .93, .98, 1)], smooth=55)]
        if i == 2:
            for u0 in (.12, .2): got.append(loft(band, [ring(u0, .0022), ring(u0 + .035, .0022)], cap=(True, True), smooth=55))
        move(got, dx, dy, z, rz=rz); o.extend(got); z += h * .96
    return o


# --- field drum ------------------------------------------------------------------------------------------------------
def drum():
    shell = wood('mahogany', key='drum_shell', wear=.5); hoop = paint('#7a1f18', over='#8a6a44', chips=.65, key='drum_hoop', rough=.35)
    skin = mat('drum_skin', '#d8cba8', rough=.6, noise_bump=.2, noise_scale=40, grime=.5, grime_color='#6a5230', spots=.14, spot_color='#a88c5c', spot_scale=9)
    rope = cloth('canvas', '#cdbd92', key='drum_rope', scale=30); lt = leather('#6a3c1e'); br = metal('brass'); o = []
    R, H = .19, .28
    o.append(lathe(shell, [(R - .012, .03), (R - .004, .035), (R - .004, H - .035), (R - .012, H - .03)], 48))
    for z in (.0, H - .035): o.append(lathe(hoop, [(R - .012, z), (R + .008, z + .002), (R + .012, z + .008), (R + .012, z + .028), (R + .008, z + .034), (R - .012, z + .035)], 48))
    o.append(lathe(skin, [(R - .013, H - .006), (R * .8, H - .013), (0, H - .012)], 48)); o.append(lathe(skin, [(0, .012), (R - .013, .006)], 48))
    n = 10; pts = []
    for i in range(n):
        for k, z in enumerate((H - .016, .016)):
            a = TAU * (i + k * .5) / n; pts.append(((R + .016) * math.cos(a), (R + .016) * math.sin(a), z))
    o.append(tube(rope, pts, .0042, 7, closed=True))
    for i in range(n):  # leather ears that tension the cord
        a = TAU * (i + .5) / n
        e = box(lt, .012, .03, .052, 0, 0, 0, bevel=.004); move(e, R + .016, 0, .06 + .02 * (i % 2), rz=a); o.append(e)
        for z in (.004, H - .004): o.append(nail(br, (R + .012) * math.cos(a + .31), (R + .012) * math.sin(a + .31), z - .003, .005))
    st = wood('pine', key='stick', color='#9a6c3c', wear=.5, rough=.4)
    for y, rz in ((-.035, .18), (.045, -.12)):
        s = tube(st, [(-.2, 0, 0), (-.1, 0, 0), (.14, 0, 0), (.185, 0, 0), (.196, 0, 0), (.21, 0, 0)], .008, 10, radii=[.0085, .0085, .006, .0035, .0075, .004]); move(s, 0, y, H + .001 + (.016 if rz < 0 else 0), rz=rz); o.append(s)
    return o


# --- water pail ------------------------------------------------------------------------------------------------------
def pail():
    """A galvanised pail with its bail down to one side, water in it and a dipper hooked over the rim."""
    zn = metal('tin', key='galv', color='#9ba09c', rough=.4, spots=.24, spot_color='#77746a', spot_scale=16, wear=.55, noise_bump=.2); st = metal('iron'); wd = wood('pine', wear=.8); o = []
    r0, r1, H = .115, .15, .29
    rr = lambda z: r0 + (r1 - r0) * z / H
    prof = [(0, .012), (r0 - .008, .012), (r0 - .004, 0), (r0 + .002, 0), (r0 + .004, .012)]
    for z in (.05, .2): prof += [(rr(z - .012), z - .012), (rr(z) + .006, z), (rr(z + .012), z + .012)]
    prof += [(r1, H), (r1 - .004, H + .002), (rr(.2) - .006, .2), (r0 - .006, .02), (0, .018)]
    o.append(lathe(zn, prof, 36))
    o.append(tube(zn, [((r1 + .001) * math.cos(TAU * k / 36), (r1 + .001) * math.sin(TAU * k / 36), H + .002) for k in range(36)], .0055, 7, closed=True))
    o.append(lathe(mat('water', '#5d6c68', rough=.02, grime=0, rough_var=0), [(rr(.22) - .005, 0), (0, 0)], 36, 0, 0, .22))
    for sx in (-1, 1):
        o.append(box(zn, .014, .04, .055, sx * (r1 - .001), 0, H - .055, bevel=.004)); o.append(rod(st, .007, .012, sx * r1 - .006, 0, H - .024, axis='x', seg=10))
    a = math.radians(62)  # the bail leans back
    bail = [((r1 + .012) * math.cos(t), (r1 + .01) * math.sin(t) * math.cos(a), H - .024 + (r1 + .01) * math.sin(t) * math.sin(a)) for t in (math.pi * k / 16 for k in range(17))]
    o.append(tube(st, bail, .004, 8))
    o.append(lathe(wd, [(0, -.045), (.01, -.043), (.015, -.02), (.015, .02), (.01, .043), (0, .045)], 16, 0, (r1 + .01) * math.cos(a), H - .024 + (r1 + .01) * math.sin(a), axis='x'))
    cup = lathe(zn, [(0, 0), (.035, .004), (.048, .026), (.05, .045), (.047, .046), (.044, .03), (.03, .011), (0, .008)], 24); move(cup, 0, -.09, .205, rx=.15); o.append(cup)
    o.append(tube(zn, [(0, -.125, .245), (0, -.15, .31), (0, -.166, .335), (0, -.185, .322), (0, -.19, .3)], .006, 8, smooth_path=5, flat=.5))
    return o


ITEMS = {
    'army_boots': dict(build=boots, rays=False, tris=3100, lod1=750, density=1.4, label='Army boots', solid=False),
    'kit_bag': dict(build=kit_bag, rays=False, tris=2100, lod1=600, label='Canvas kit bag', spots=[dict(verb='open', at=[0, 0, .55], face=180)]),
    'tin_plates': dict(build=tin_stack, tris=3350, lod1=800, density=1.4, label='Tin plates and cups', solid=False),
    'boot_brush_box': dict(build=brush_box, tris=1900, lod1=600, density=1.4, label='Boot brush box', solid=False, spots=[dict(verb='polish', at=[0, 0, .4], face=180)]),
    'lantern': dict(build=lantern, tris=3100, lod1=800, density=1.3, label='Hurricane lantern', solid=False, spots=[dict(verb='light', at=[0, 0, .4], face=180)], parts=dict(glass=dict(item='lantern_glass', at=[0, 0, 0]))),
    'lantern_glass': dict(build=lantern_glass, tris=300, lod1=150, density=.25, label='Lantern globe', partOf='lantern', ground=False, solid=False),
    'bugle': dict(build=bugle, tris=3000, lod1=800, density=1.3, label='Bugle', solid=False, spots=[dict(verb='play', at=[0, 0, .5], face=180)]),
    'folded_blankets': dict(build=blankets, tris=2600, lod1=700, label='Folded blankets', solid=False),
    'field_drum': dict(build=drum, tris=2500, lod1=750, label='Field drum', spots=[dict(verb='play', at=[0, 0, .5], face=180)]),
    'water_pail': dict(build=pail, tris=2300, lod1=700, density=1.1, label='Water pail', spots=[dict(verb='draw', at=[0, 0, .45], face=180)]),
}
