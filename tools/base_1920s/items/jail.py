"""The cells and the warden's room: iron cot, bucket, barred door, keys, the warden's desk, ledger and swivel chair, a stool, shackles, lantern and a
prisoner's plate and cup. The ledger carries no readable words."""
import math, random
from mathutils import Vector
from parts import *


def iron(**o): return metal('iron', key='jail_iron', wear=.6, **o)
def black(): return paint('#23231f', over='#57402e', chips=.7, rough=.42, key='jail_black')
def oak(): return wood('oak', color='#7a5230', key='warden_oak')
def top(): return wood('oak', color='#8a5a31', key='warden_top', wear=.85, rough=.34)


def cot():
    """An angle-iron cot with flat straps, a thin stained mattress, a flat pillow and a folded blanket."""
    fr = black(); o = []; W, L = .76, 1.9
    for sx in (-1, 1):
        o.append(box(fr, .035, L, .045, sx * (W / 2 - .018), 0, .31, bevel=.004))
        for sy in (-1, 1):
            h = .62 if sy > 0 else .46; o.append(tube(fr, [(sx * (W / 2 - .018), sy * (L / 2 - .018), 0), (sx * (W / 2 - .018), sy * (L / 2 - .018), h)], .018, 8))
            o.append(lathe(iron(), [(0, 0), (.026, 0), (.024, .012), (.018, .016)], 8, sx * (W / 2 - .018), sy * (L / 2 - .018), 0))
    for sy in (-1, 1):
        y = sy * (L / 2 - .018); o.append(box(fr, W - .05, .035, .045, 0, y, .31, bevel=.004))
        o.append(tube(fr, [(-W / 2 + .018, y, .6 if sy > 0 else .44), (W / 2 - .018, y, .6 if sy > 0 else .44)], .014, 8))
        for i in (1, 2, 3): o.append(tube(fr, [(-W / 2 + W * i / 4, y, .34), (-W / 2 + W * i / 4, y, .6 if sy > 0 else .44)], .008, 6))
    for i in range(9): o.append(box(iron(), W - .05, .045, .005, 0, -L / 2 + .14 + i * (L - .28) / 8, .338))
    tick = ticking('#b9b09a', '#5a5a52', .07)
    o.append(cushion(tick, W - .08, L - .07, .075, 0, 0, .345, puff=.3, n=9, sag=.012))
    o.append(cushion(cloth('linen', '#b3aa94', grime=.8, key='jail_pillow'), .48, .28, .07, .03, L / 2 - .2, .41, puff=.75, n=6, square=4, sag=.014))
    wool = cloth('wool', '#6a5742', bump=.8, key='jail_wool')
    def blanket(u, v):  # thrown across the foot: hangs down both sides, wrinkled where it was pulled
        x = (u - .5) * 1.12; y = -L / 2 + .07 + v * .58 + .018 * math.sin(7 * u + 2) * (v - .5); e = W / 2 - .035; top = .432
        w = .007 * math.sin(31 * y + 9 * x) + .005 * math.sin(23 * x - 41 * y) + .004 * math.sin(67 * y + 3 * x)
        a = abs(x)
        if a <= e: return (x, y, top + abs(w) - .006 * (a / e) ** 4)
        d = a - e; q = min(d / .05, math.pi / 2)
        return (math.copysign(e + .045 * math.sin(q) + w * min(1, d * 12), x), y + .015 * math.sin(20 * d + 5 * v), top - .05 * (1 - math.cos(q)) - max(0, d - .05 * math.pi / 2) - .006)
    o.append(grid(wool, 1, 1, 30, 18, blanket, thick=.009))
    for v0 in (.78, .87): o.append(grid(cloth('wool', '#8f3f2a', key='jail_stripe'), 1, 1, 30, 1, lambda u, v: (lambda p: (p[0] * 1.004, p[1], p[2] + .0016))(blanket(u, v0 + .04 * v))))
    return o


def bucket():
    """A white enamel pail, chipped to black iron, with a blue rim, a wire bail and a turned grip."""
    white = paint('#d9d6c8', over='#1d1b19', chips=.55, rough=.16, key='enamel', noise_bump=0, grime=.7, grime_color='#4a3a24')
    blue = paint('#1f3252', over='#1d1b19', chips=.8, rough=.18, key='enamel_blue'); o = []
    o.append(lathe(white, [(0, .008), (.118, .008), (.122, 0), (.128, .004), (.13, .02), (.156, .278), (.149, .279), (.124, .026), (.115, .019), (0, .019)], 36))
    o.append(tube(blue, [(.155 * math.cos(a), .155 * math.sin(a), .28) for a in (i * math.pi / 18 for i in range(36))], .007, 8, closed=True))
    for s in (-1, 1):
        o.append(lathe(iron(), [(0, 0), (.02, 0), (.018, .006), (0, .008)], 10, s * .153, 0, .252, axis='x'))
        o.append(tube(iron(), [(s * .163 + .007 * math.cos(a), 0, .255 + .011 * math.sin(a)) for a in (i * math.pi / 4 for i in range(8))], .003, 5, closed=True))
    # the bail has dropped to one side
    tilt = math.radians(52); pts = []
    for i in range(13):
        a = math.pi * i / 12; r = .17 * math.sin(a); pts.append((.167 * math.cos(a), -r * math.sin(tilt), .256 + r * math.cos(tilt)))
    o.append(tube(iron(), pts, .0038, 6, smooth_path=2))
    mid = pts[6]; o.append(lathe(wood('dark', key='grip', wear=.85), [(0, -.045), (.009, -.043), (.014, -.02), (.0145, 0), (.014, .02), (.009, .043), (0, .045)], 12, *mid, axis='x'))
    return o


def door_frame():
    """The jamb a barred door hangs in: flat iron posts and lintel, a low sill, hinge pins and the strike."""
    fr = black(); ir = iron(); o = []; W, H = 1.14, 2.2
    for x in (-W / 2 + .045, W / 2 - .045):
        o.append(box(fr, .09, .09, H, x, 0, 0, bevel=.008, grain='z'))
        for z in (.2, .7, 1.2, 1.7, 2.1): o.append(lathe(ir, [(.014, 0), (.012, .006), (.006, .009), (0, .01)], 8, x, -.045, z, axis='y')); o[-1].data.transform(Matrix.Translation((0, -.045, 0)) @ Matrix.Scale(-1, 4, (0, 1, 0)) @ Matrix.Translation((0, .045, 0))); o[-1].data.flip_normals()
    o.append(box(fr, W, .1, .1, 0, 0, H - .1, bevel=.008, grain='x')); o.append(box(ir, W - .16, .09, .012, 0, 0, 0, bevel=.003))
    for z in (.3, 1.8): o.append(box(ir, .05, .035, .09, -.486, -.052, z - .045, bevel=.004)); o.append(rod(ir, .012, .13, -.475, -.068, z - .065, seg=10))
    o.append(box(ir, .045, .04, .18, .478, -.045, .99, bevel=.004))
    return o


def door_leaf():
    """The swinging half, built about its hinge (x = 0): round bars through flat rails, a lock box worn bright round the keyhole."""
    fr = black(); ir = iron(); o = []; W = .945; z0, z1 = .045, 2.075
    for x in (.02, W - .02): o.append(box(fr, .04, .036, z1 - z0, x, 0, z0, bevel=.005, grain='z'))
    for z in (z0, .52, 1.04, 1.56, z1 - .055): o.append(box(fr, W - .03, .03, .055, W / 2, 0, z, bevel=.005, grain='x'))
    for i in range(1, 8):
        x = .02 + i * (W - .04) / 8; o.append(tube(fr, [(x, 0, z0 + .03), (x, 0, z1 - .03)], .012, 8, cap=False))
        for z in (.55, 1.59): o.append(lathe(ir, [(.012, -.022), (.019, -.014), (.019, .014), (.012, .022)], 8, x, 0, z))
    lock = metal('cast', key='lock_iron', wear=.9)
    o.append(box(lock, .17, .085, .24, W - .1, 0, .95, bevel=.012, seg=2))
    for s in (-1, 1):
        o.append(lathe(metal('steel', key='lock_plate', wear=.8), [(0, 0), (.034, 0), (.03, .006), (0, .007)], 16, W - .11, s * .043, 1.08, axis='y'))
        o.append(box(mat('hole', '#070605', rough=.9), .01, .004, .03, W - .11, s * .05, 1.063)); o.append(rod(mat('hole', '#070605', rough=.9), .008, .004, W - .11, s * .048 - .002, 1.095, axis='y', seg=10))
        for dx in (-.065, .065):
            for dz in (.97, 1.165): o.append(rod(ir, .008, .006, W - .1 + dx, s * .042 - .003, dz, axis='y', seg=8))
    for z in (.3, 1.8):
        o.append(rod(ir, .022, .11, -.005, -.002, z - .055, seg=10)); o.append(box(ir, .22, .012, .045, .11, -.022, z - .022, bevel=.003))
    return o


def key_rack():
    """An oak board of hooks, hung with iron keys on rings."""
    w, br, ir = wood('oak', color='#6e4a2b', key='key_oak'), metal('brass'), iron(); o = []; rnd = random.Random(6)
    o.append(box(w, .66, .024, .24, 0, 0, .18, bevel=.008, grain='x')); o.append(box(w, .7, .04, .03, 0, -.006, .415, bevel=.009, grain='x')); o.append(box(w, .7, .035, .022, 0, -.004, .162, bevel=.006, grain='x'))
    for i in range(5):
        x = -.25 + i * .125; z = .35
        o.append(lathe(br, [(0, 0), (.014, 0), (.012, .004), (0, .006)], 8, x, -.018, z, axis='y'))
        o.append(tube(br, [(x, -.012, z), (x, -.04, z - .004), (x, -.046, z + .014)], .0035, 6, smooth_path=2))
        for k in range(rnd.choice((1, 2, 1))):
            R = .028; rz = z - R - .002; yy = -.034 - k * .006
            o.append(tube(ir, [(x + R * math.sin(a), yy, rz + R * math.cos(a)) for a in (j * math.pi / 7 for j in range(14))], .0032, 5, closed=True))
            a = rnd.uniform(-.14, .14) + (k * 2 - .5) * .12 if k else rnd.uniform(-.1, .1); L = rnd.uniform(.11, .15); m = br if i == 3 else ir
            q = [tube(m, [(.015 * math.sin(t), 0, -.015 + .015 * math.cos(t)) for t in (j * math.pi / 5 for j in range(10))], .0042, 5, closed=True),
                 rod(m, .0052, L, 0, 0, -.03 - L, seg=8), rod(m, .0085, .008, 0, 0, -.05, seg=8),
                 extrude(m, [(0, 0), (.026, 0), (.026, .011), (.014, .011), (.014, .019), (.026, .019), (.026, .032), (0, .032)], .005, 'y', .003, 0, -.028 - L, bevel=0)]
            move(q, x + R * math.sin(a), yy - .004, rz - R * math.cos(a) + .006, ry=a); o.extend(q)
    return o


def warden_desk():
    """A two-pedestal oak desk. The warden sits behind it (+y), where the drawers open; the prisoner sees panels."""
    w, p, br, lt = oak(), top(), metal('brass'), leather('#2c3f2c', key='desk_leather'); o = []; W, D, H = 1.6, .82, .78
    o.append(box(p, W, D, .04, 0, 0, H - .04, bevel=.012, seg=2, grain='x')); o.append(box(w, W - .08, D - .08, .022, 0, 0, H - .062, bevel=.005))
    for s in (-1, 1):
        x = s * (W / 2 - .28)
        o.append(box(w, .46, D - .1, H - .14, x, 0, .08, bevel=.006, grain='z')); o.append(box(w, .49, D - .07, .08, x, 0, 0, bevel=.01))
        for i, (z, h) in enumerate(((.1, .24), (.355, .17), (.54, .15))):
            o.append(box(p, .4, .02, h, x, D / 2 - .045, z, bevel=.006, grain='x'))
            for dx in ((-.0,) if i else (0,)): o.append(tube(br, [(x - .045, D / 2 - .035, z + h * .55), (x - .03, D / 2 - .01, z + h * .55), (x + .03, D / 2 - .01, z + h * .55), (x + .045, D / 2 - .035, z + h * .55)], .007, 6, smooth_path=2))
            o.append(rod(br, .009, .004, x, D / 2 - .035, z + h * .84, axis='y', seg=8))
        for dz, hh in ((.13, .52),):
            for z in (dz, dz + hh - .035): o.append(box(w, .34, .016, .035, x, -D / 2 + .044, z, bevel=.006))
            for dx in (-.155, .155): o.append(box(w, .035, .016, hh - .07, x + dx, -D / 2 + .044, dz + .035, bevel=.006))
    o.append(box(w, W - 1.0, .022, .5, 0, -D / 2 + .1, .22, bevel=.004, grain='z')); o.append(box(p, .52, .02, .08, 0, D / 2 - .06, H - .145, bevel=.005, grain='x'))
    o.append(box(lt, .7, .46, .005, 0, .08, H, bevel=.002))
    for x in (-.29, .29): o.append(box(leather('#3a2014'), .06, .46, .009, x, .08, H + .004, bevel=.003))
    pg = mat('file_paper', '#d9cfb0', rough=.8, spots=.18, spot_color='#93794f')
    for k in range(5): o.append(box(pg, .21, .29, .0022, .52 + .006 * math.sin(k * 2.1), .02 + .005 * math.cos(k * 3), H + k * .0024))
    o.append(lathe(iron(), [(0, 0), (.045, 0), (.04, .012), (0, .016)], 16, .52, .03, H + .012)); o.append(lathe(br, [(.05, 0), (.048, .014), (.036, .034), (.014, .046), (.006, .05), (.009, .062), (0, .066)], 18, .57, -.22, H))
    return o


def swivel_chair():
    """An oak office chair: four splayed legs on casters, a screw post, a dished seat and a bent back rail on spindles."""
    w, p, ir = oak(), top(), iron(); o = []
    for i in range(4):
        a = math.pi / 4 + i * math.pi / 2; c, s = math.cos(a), math.sin(a)
        o.append(tube(w, [(.03 * c, .03 * s, .2), (.15 * c, .15 * s, .18), (.27 * c, .27 * s, .11), (.31 * c, .31 * s, .075)], .028, 8, smooth_path=3, radii=[.034, .032, .024, .022], flat=.9))
        o.append(rod(ir, .012, .035, .31 * c, .31 * s, .045, seg=8)); o.append(lathe(mat('caster', '#1a1512', rough=.4, wear=.4), [(0, -.012), (.026, -.011), (.03, 0), (.026, .011), (0, .012)], 12, .31 * c, .31 * s, .03, axis='x'))
    o.append(lathe(w, [(0, 0), (.055, 0), (.05, .03), (.036, .05), (.04, .09), (.03, .11), (0, .11)], 14, 0, 0, .15)); o.append(rod(ir, .022, .19, 0, 0, .24, seg=10))
    for k in range(7): o.append(lathe(ir, [(.022, 0), (.028, .006), (.022, .012)], 10, 0, 0, .265 + k * .02))
    o.append(box(ir, .22, .22, .016, 0, 0, .415, bevel=.004))
    seat = []
    for i in range(20):
        a = 2 * math.pi * i / 20; c, s = math.cos(a), math.sin(a); r = 1 / (abs(c) ** 4 + abs(s) ** 4) ** .25
        seat.append((.245 * r * c * (1.0 if s < 0 else .93), .235 * r * s))
    o.append(extrude(p, seat, .045, 'z', 0, 0, .453, bevel=.012, seg=2, grain='y'))
    def rail(t, r, z): a = math.radians(t); return (r * math.sin(a), r * math.cos(a) * .9 + .0, z)
    arc = [rail(t, .27, .665 + .17 * max(0, math.cos(math.radians(t))) ** 2) for t in range(-105, 106, 15)]
    o.append(tube(p, [rail(-118, .25, .655)] + arc + [rail(118, .25, .655)], .024, 8, smooth_path=2, flat=1.6))
    for t in (-105, -78, -30, -10, 10, 30, 78, 105):
        hi = .665 + .17 * max(0, math.cos(math.radians(t))) ** 2
        o.append(tube(w, [rail(t, .225, .47), rail(t, .272 if abs(t) < 60 else .268, (hi + .47) / 2), rail(t, .27, hi)], .013, 6, smooth_path=3, radii=[.013, .016, .011]))
    return o


def shackles():
    """Two bolted wall plates, each with a staple, a run of chain and an open wrist iron."""
    ir = metal('iron', key='chain_iron', spots=.45, wear=.7); o = []

    def link(c, turn, l=.026, r=.014, th=.0052):
        pts = []
        for i in range(10):
            a = 2 * math.pi * i / 10; u, v = r * math.cos(a), l * math.sin(a); pts.append((c[0] + (u if turn else 0), c[1] + (0 if turn else u), c[2] + v))
        return tube(ir, pts, th, 5, closed=True)
    for s, n in ((-1, 9), (1, 7)):
        x = s * .34; z = .72
        o.append(box(ir, .13, .016, .17, x, 0, z - .085, bevel=.005))
        for dx in (-.042, .042):
            for dz in (-.062, .062): o.append(lathe(ir, [(.015, -.006), (.013, .004), (0, .008)], 8, x + dx, -.012, z + dz, axis='y'))
        o.append(tube(ir, [(x, 0, z + .03), (x, -.048, z + .02), (x, -.048, z - .025), (x, 0, z - .035)], .009, 6, smooth_path=3))
        for i in range(n): o.append(link((x + .004 * math.sin(i * 1.7) + s * .002 * i, -.04, z - .025 - i * .04), i % 2 == 0))
        ez = z - .025 - n * .04 - .035; ex = x + s * .002 * n
        for side, open_ in ((-1, 0), (1, .5)):
            pts = [(ex + side * .048 * math.sin(a), -.04 - .012 * open_ * math.sin(a), ez + .048 * math.cos(a)) for a in (math.pi * i / 8 for i in range(9))]
            if open_:
                pts = [(px + .028 * (1 - math.cos(math.pi * i / 8)) / 2, py, pz) for i, (px, py, pz) in enumerate(pts)]
            o.append(tube(ir, pts, .009, 8, flat=1.8))
        o.append(rod(ir, .013, .05, ex, -.065, ez + .048, axis='y', seg=8)); o.append(box(ir, .03, .034, .018, ex, -.04, ez - .06, bevel=.004))
    return o


def lantern():
    """A hand lantern: an oil fount, a burner and wick, wire guards round the glass, a vented tin cap and a wire bail."""
    body = paint('#3d4a3c', over='#4b362a', chips=.85, rough=.36, key='lantern_paint'); br, ir = metal('brass'), iron(); o = []
    o.append(lathe(body, [(0, .006), (.07, .006), (.074, 0), (.085, .004), (.086, .018), (.082, .022), (.084, .05), (.07, .068), (.035, .074), (.035, .09), (0, .09)], 24))
    o.append(lathe(br, [(.018, 0), (.02, .012), (.012, .015), (.012, .024), (0, .024)], 12, .048, 0, .066))
    o.append(lathe(br, [(.035, 0), (.05, .006), (.048, .016), (.026, .026), (.014, .03), (0, .03)], 18, 0, 0, .088)); o.append(box(cloth('cotton', '#d8cbab', key='wick'), .02, .004, .024, 0, 0, .116))
    o.append(rod(br, .004, .05, .04, 0, .102, axis='x', seg=6)); o.append(rod(br, .011, .005, .09, 0, .102, axis='x', seg=10))
    o.append(tube(body, [(.052 * math.cos(a), .052 * math.sin(a), .12) for a in (i * math.pi / 8 for i in range(16))], .0045, 6, closed=True))
    o.append(lathe(body, [(.034, 0), (.052, .004), (.056, .014), (.042, .022), (.042, .036), (.064, .042), (.062, .048), (.034, .066), (.016, .07), (.018, .086), (0, .09)], 24, 0, 0, .235))
    for s in (-1, 1):
        o.append(tube(body, [(s * .07, 0, .04), (s * .094, 0, .07), (s * .096, 0, .2), (s * .08, 0, .26), (s * .052, 0, .285)], .0075, 6, smooth_path=3))
        o.append(tube(ir, [(0, s * r, z) for r, z in ((.052, .12), (.066, .158), (.066, .2), (.052, .238))], .0026, 4))
        o.append(tube(ir, [(s * r, 0, z) for r, z in ((.052, .12), (.066, .158), (.066, .2), (.052, .238))], .0026, 4))
    for z in (.158, .2): o.append(tube(ir, [(.066 * math.cos(a), .066 * math.sin(a), z) for a in (i * math.pi / 8 for i in range(16))], .002, 4, closed=True))
    o.append(tube(ir, [(-.088, 0, .265), (-.082, .02, .34), (-.04, .045, .385), (0, .052, .395), (.04, .045, .385), (.082, .02, .34), (.088, 0, .265)], .003, 5, smooth_path=3))
    return o


def lantern_glass():
    g = mat('lantern_pane', '#e8efe9', rough=.08, grime=0, rough_var=.02)
    return [lathe(g, [(.038, 0), (.058, .025), (.062, .055), (.05, .09), (.036, .114)], 20, 0, 0, .12)]


def ledger():
    """The warden's register lying open, ruled and filled, beside an inkstand with two wells and a steel pen."""
    br, w = metal('brass'), wood('walnut', key='stand_wood', wear=.8); o = []
    pg = mat('ledger_page', '#d9cfb0', rough=.8, spots=.16, spot_color='#93794f', grime=.3); cover = leather('#48221a', scale=5, wear=.7)
    ink = mat('entry_ink', '#2f2a36', rough=.6, grime=0); rule = mat('rule_red', '#9a4a3a', rough=.8, grime=0); rnd = random.Random(9)
    o.append(box(cover, .46, .32, .006, 0, 0, 0, bevel=.0025)); o.append(box(cover, .05, .32, .01, 0, 0, .002, bevel=.004))
    for s in (-1, 1):
        def lift(u): return .012 + .02 * math.sin(math.pi * min(1, u * 1.25)) * (1 - .55 * u)
        g = grid(pg, 1, 1, 10, 1, lambda u, v: (s * (.002 + u * .212), -.148 + v * .296, lift(u))); o.append(g)
        if s < 0: g.data.flip_normals()
        for y in (-.148, .148):
            o.append(extrude(pg, [(s * (.002 + u * .212), .006) for u in (0, .5, 1)] + [(s * (.002 + u * .212), lift(u) - .0004) for u in (1, .75, .5, .25, .05)], .0008, 'y', 0, y, 0))
        o.append(box(pg, .001, .296, lift(1) - .006, s * .214, 0, .006))
        for u in (.16, .78): o.append(box(rule, .0012, .27, .0004, s * (.002 + u * .212), 0, lift(u) + .0004))
        for k in range(13):
            u = .2; y = .12 - k * .0195
            while u < .74 and not (s > 0 and k > 8):
                du = rnd.uniform(.05, .17); u1 = min(.76, u + du); a, b = u, u1
                o.append(tube(ink, [(s * (.002 + q * .212), y + rnd.uniform(-.0012, .0012), lift(q) + .0006) for q in (a, (a + b) / 2, b)], .0014, 3, cap=False, flat=.3)); u = u1 + .045
    o.append(tube(cloth('cotton', '#7c2a24', key='marker'), [(.004, .14, .016), (.006, -.1, .016), (.012, -.158, .008), (.02, -.19, .002)], .006, 5, smooth_path=3, flat=.2))
    # inkstand
    x = .38
    o.append(box(w, .2, .15, .022, x, .01, 0, bevel=.008, seg=2)); o.append(box(w, .17, .028, .006, x, -.04, .022, bevel=.002))
    glass = mat('well', '#202a2c', rough=.08, grime=.3)
    for dx, tint in ((-.047, br), (.047, br)):
        o.append(lathe(glass, [(0, 0), (.03, 0), (.033, .006), (.032, .038), (.018, .048), (.016, .056), (0, .056)], 16, x + dx, .035, .022)); o.append(lathe(tint, [(.019, 0), (.021, .006), (.016, .014), (.006, .018), (.008, .026), (0, .028)], 14, x + dx, .035, .076))
    o.append(tube(mat('holder', '#3a1c12', rough=.25), [(x - .06, -.04, .034), (x + .045, -.04, .034)], .0048, 8, radii=[.0032, .0055])); o.append(tube(metal('steel'), [(x + .045, -.04, .034), (x + .082, -.04, .031)], .004, 6, radii=[.0045, .0006]))
    return o


def stool():
    """A plain guardroom stool: a dished round seat polished by use, splayed turned legs and a ring of stretchers."""
    w, p = wood('oak', color='#6f4826', key='stool_leg'), wood('oak', color='#8d5d33', key='stool_seat', wear=.9, rough=.36); o = []
    o.append(lathe(p, [(0, .432), (.14, .432), (.162, .44), (.17, .455), (.165, .472), (.15, .478), (.11, .473), (.05, .467), (0, .466)], 32))
    feet = []
    for i in range(4):
        a = math.pi / 4 + i * math.pi / 2; c, s = math.cos(a), math.sin(a); top, bot = Vector((.1 * c, .1 * s, .445)), Vector((.175 * c, .175 * s, 0))
        q = lathe(w, [(0, 0), (.017, 0), (.022, .05), (.018, .09), (.026, .14), (.025, .28), (.019, .34), (.024, .36), (.02, .45), (0, .45)], 12)
        d = top - bot; q.data.transform(Matrix.Translation(bot) @ Vector((0, 0, 1)).rotation_difference(d.normalized()).to_matrix().to_4x4() @ Matrix.Scale(d.length / .45, 4, (0, 0, 1))); o.append(q)
        feet.append(bot.lerp(top, .3))
    for i in range(4):
        a, b = feet[i], feet[(i + 1) % 4]; up = Vector((0, 0, .03 * (i % 2)))
        o.append(tube(w, [a + up, (a + b) / 2 + up, b + up], .012, 8, radii=[.01, .015, .01]))
    return o


def plate_cup():
    """A tin plate with a rolled rim, a dented cup and a spoon."""
    tin = metal('tin', key='mess_tin', spots=.4, wear=.6); o = []
    o.append(lathe(tin, [(0, .004), (.082, .004), (.085, 0), (.09, .002), (.112, .022), (.124, .026), (.124, .029), (.11, .027), (.088, .008), (.08, .009), (0, .009)], 32, -.05, 0, 0))
    o.append(tube(tin, [(-.05 + .124 * math.cos(a), .124 * math.sin(a), .028) for a in (i * math.pi / 16 for i in range(32))], .0035, 6, closed=True))
    cx, cy = .135, .05
    o.append(lathe(tin, [(0, .003), (.037, .003), (.04, 0), (.043, .003), (.047, .095), (.044, .095), (.04, .01), (0, .01)], 28, cx, cy, 0))
    o.append(tube(tin, [(cx + .047 * math.cos(a), cy + .047 * math.sin(a), .096) for a in (i * math.pi / 14 for i in range(28))], .0028, 6, closed=True))
    o.append(tube(tin, [(cx + .045, cy, .08), (cx + .075, cy, .078), (cx + .08, cy, .048), (cx + .062, cy, .025), (cx + .042, cy, .022)], .006, 8, smooth_path=4, flat=.45))
    o.append(tube(tin, [(-.11, -.035, .016), (-.06, -.02, .012), (-.02, -.006, .016), (.04, .015, .034)], .004, 6, smooth_path=4, radii=[.0035, .003, .0038, .0055], flat=.55))
    bowl = lathe(tin, [(0, 0), (.011, .0025), (.018, .0095), (.0195, .016), (.0172, .015), (.0145, .0085), (.008, .005), (0, .0042)], 16)
    bowl.data.transform(Matrix.Translation((-.132, -.042, .008)) @ Matrix.Rotation(math.radians(17), 4, 'Z') @ Matrix.Scale(1.45, 4, (1, 0, 0)) @ Matrix.Scale(1.12, 4)); o.append(bowl)
    return o


ITEMS = {
    'cell_bunk': dict(lod1=440, build=cot, tris=4999, density=.95, label='Cell cot', spots=[dict(verb='lie', at=[0, .43, 0], face=0), dict(verb='sit', at=[.3, .43, .1], face=90)]),
    'enamel_bucket': dict(lod1=440, build=bucket, tris=3000, density=1.0, label='Enamel bucket', solid=False),
    # not solid: the doorway must stay walkable when the leaf is open; the game blocks it while shut
    'cell_door': dict(build=door_frame, tris=2000, density=.8, label='Barred cell door', solid=False, parts=dict(door=dict(item='cell_door_leaf', at=[-.475, 0, .068], turn=dict(axis='y', deg=-100))), spots=[dict(verb='open', at=[.3, 0, .55], face=180)]),
    'cell_door_leaf': dict(lod1=440, build=door_leaf, ground=False, tris=4900, density=.8, label='Cell door leaf', solid=False, partOf='cell_door'),
    'key_rack': dict(lod1=440, build=key_rack, tris=4900, density=1.0, label='Key rack', solid=False, spots=[dict(verb='take', at=[0, 0, .5], face=180)]),
    'warden_desk': dict(lod1=440, build=warden_desk, tris=4900, density=1.0, label="Warden's desk", spots=[dict(verb='sit', at=[0, .46, -.65], face=0), dict(verb='open', at=[.52, 0, -.75], face=0)]),
    'swivel_chair': dict(lod1=440, build=swivel_chair, tris=4900, density=1.0, label='Swivel chair', spots=[dict(verb='sit', at=[0, .48, 0], face=0)]),
    'wall_shackles': dict(lod1=440, build=shackles, tris=4900, density=1.0, label='Wall shackles', solid=False),
    'oil_lantern': dict(lod1=440, build=lantern, tris=4900, density=1.1, label='Oil lantern', solid=False, parts=dict(glass=dict(item='oil_lantern_glass', at=[0, .12, 0]))),
    'oil_lantern_glass': dict(build=lantern_glass, ground=False, tris=300, density=.4, label='Lantern glass', solid=False, partOf='oil_lantern'),
    'warden_ledger': dict(lod1=440, build=ledger, tris=4900, density=1.0, label="Warden's ledger and inkstand", solid=False),
    'wooden_stool': dict(build=stool, tris=3000, density=1.0, label='Wooden stool', spots=[dict(verb='sit', at=[0, .47, 0], face=0)]),
    'tin_plate_cup': dict(lod1=440, build=plate_cup, tris=3000, density=1.0, label='Tin plate and cup', solid=False),
}
