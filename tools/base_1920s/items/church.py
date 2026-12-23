"""A small mission church: pew, dressed altar, confessional, pulpit, baptismal font, votive stand and a bell in its frame.
Plain furnishings with a plain cross; no real church's emblem."""
import math, random
from mathutils import Vector
from parts import *


def oak(): return wood('oak', color='#6b4222', key='nave_oak')
def seat(): return wood('oak', color='#835530', key='nave_seat', wear=.9, rough=.34)
def walnut(): return wood('walnut', color='#4e2c19', key='nave_walnut')
def field(): return wood('walnut', color='#633620', key='nave_field')
def brass(): return metal('brass', key='altar_brass')
def stone(): return mat('limestone', '#b7ad99', rough=.84, noise_bump=.55, noise_scale=90, spots=.14, spot_color='#948873', spot_scale=22, bevel=.007, wear=.45, wear_color='#d6cfbf', grime=.75, grime_color='#4a3f2e', grime_dist=.09)
def linen(): return cloth('linen', '#e4dfd0', grime=.25, key='altar_linen')
def wax(): return mat('candle_wax', '#e8dcb8', rough=.42, grime=.35, grime_color='#8a6a3a', bevel=.001)
def flame(): return mat('candle_flame', '#ffb347', rough=1, grime=0, rough_var=0)


def cross(m, h, x, y, z, t=.028):
    return [box(m, t, t, h, x, y, z, bevel=t * .2), box(m, h * .56, t, t, x, y, z + h * .66, bevel=t * .2)]


def raised(o, w, h, x, z, y, out=-1):
    """A framed raised panel on a face at depth y; out: the way the face looks along y."""
    m = walnut(); t = .045
    for dz in (z, z + h - t): o.append(box(m, w, .02, t, x, y + out * .01, dz, bevel=.007, grain='x'))
    for dx in (x - w / 2 + t / 2, x + w / 2 - t / 2): o.append(box(m, t, .02, h - 2 * t, dx, y + out * .01, z + t, bevel=.007, grain='z'))
    o.append(box(field(), w - 2 * t - .045, .016, h - 2 * t - .045, x, y + out * .006, z + t + .022, bevel=.008, grain='z'))


def pew():
    """A church pew: arched end boards pierced by nothing but wear, a hollowed seat, a panelled back with a book ledge and
    a kneeler for the row behind."""
    w, p = oak(), seat(); o = []; W = 2.2
    end = [(-.27, 0), (.29, 0), (.29, .6), (.33, .86)] + [(.33 - .14 + .14 * math.cos(a), .9 + .12 * math.sin(a)) for a in (i * math.pi / 8 for i in range(9))] + [(.19, .9), (.17, .68), (-.16, .66), (-.24, .63), (-.27, .55)]
    for x in (-W / 2, W / 2):
        o.append(extrude(w, end, .06, 'x', x, 0, 0, bevel=.01, grain='z')); s = 1 if x > 0 else -1
        o.append(extrude(walnut(), [(-.19, .12), (.21, .12), (.22, .5), (-.19, .5)], .012, 'x', x + s * .034, 0, 0, bevel=.004, grain='z'))
        for q in cross(walnut(), .17, 0, 0, 0, .022): move(q, rz=math.pi / 2); move(q, x + s * .032, .25, .78); o.append(q)
        o.append(box(w, .09, .62, .04, x, .02, 0, bevel=.01))
    o.append(box(p, W - .05, .36, .04, 0, -.07, .42, bevel=.014, seg=2, grain='x')); o.append(box(w, W - .06, .03, .07, 0, -.2, .35, bevel=.006))
    tilt = Matrix.Rotation(-math.radians(7), 3, 'X')
    o.append(box(w, W - .06, .032, .44, 0, .165, .46, bevel=.008, grain='x', rot=tilt)); o.append(box(p, W - .02, .062, .045, 0, .195, .9, bevel=.018, grain='x'))
    o.append(box(w, W - .06, .11, .022, 0, .27, .74, bevel=.006)); o.append(box(w, W - .06, .018, .035, 0, .318, .755, bevel=.005))
    o.append(box(w, .05, .3, .4, 0, -.03, 0, bevel=.008, grain='z'))
    o.append(box(p, W - .1, .13, .035, 0, .36, .12, bevel=.012, grain='x'))
    for x in (-W / 2 + .06, 0, W / 2 - .06): o.append(box(w, .04, .2, .035, x, .3, .09, bevel=.006))
    return o


def altar():
    """A panelled altar on a stone step, dressed with a hanging linen cloth, a plain cross and three pairs of candles."""
    o = []; W, D, H = 1.9, .74, .98; br = brass()
    o.append(box(stone(), W + .5, D + .42, .14, 0, -.04, 0, bevel=.02, seg=2))
    z0 = .14; o.append(box(walnut(), W, D, .08, 0, 0, z0, bevel=.012)); o.append(box(oak(), W - .08, D - .08, H - .16, 0, 0, z0 + .08, bevel=.006, grain='z'))
    for x, wd in ((-.62, .5), (0, .62), (.62, .5)): raised(o, wd, H - .28, x, z0 + .13, -(D - .08) / 2)
    for q in cross(br, .34, 0, -(D - .08) / 2 - .035, z0 + .33, .034): o.append(q)
    top = z0 + H; o.append(box(walnut(), W + .06, D + .05, .06, 0, 0, top - .06, bevel=.014))

    def drape(u, v):  # u along the altar and over both ends, v from the back edge to the front
        half = W / 2 + .045; a = (u - .5) * 2 * (half + .5); y = D / 2 - v * (D + .04)
        if abs(a) <= half: return (a, y, top + .004 + .0015 * math.sin(23 * a + 9 * y))
        d = abs(a) - half; q = min(d / .03, math.pi / 2); fold = math.sin(y * 34) * .018 * min(1, d / .2)
        return (math.copysign(half + .03 * math.sin(q) + max(0, fold), a), y + .012 * math.sin(d * 11), top + .004 - .03 * (1 - math.cos(q)) - max(0, d - .048))
    o.append(grid(linen(), 1, 1, 36, 6, drape, thick=.005))

    def apron(u, v):  # the front fall of the cloth
        x = (u - .5) * (W - .1); y0 = -D / 2 - .03; d = v * .2
        return (x, y0 - .006 - .012 * abs(math.sin(u * 40)) * min(1, v * 2) - .008 * v, top + .006 - d - .022 * abs(math.sin(u * 40)) * (v > .9))
    o.append(grid(linen(), 1, 1, 48, 3, apron, thick=.004))
    lace = cloth('linen', '#cbbf9e', grime=.2, key='altar_lace')
    o.append(grid(lace, 1, 1, 48, 1, lambda u, v: (lambda p: (p[0], p[1] - .004, p[2]))(apron(u, .72 + .14 * v))))
    for q in cross(br, .42, 0, .2, top + .08, .03): o.append(q)
    o.append(lathe(br, [(0, 0), (.09, 0), (.08, .03), (.035, .05), (.028, .085), (0, .085)], 18, 0, .2, top + .006))
    for x, h in ((-.72, .34), (-.52, .26), (-.33, .19)):
        for s in (-1, 1):
            o.append(lathe(br, [(0, 0), (.055, 0), (.05, .014), (.018, .03), (.012, h * .4), (.024, h * .48), (.01, h * .56), (.009, h * .92), (.032, h), (.012, h + .012), (0, h + .012)], 10, s * x, .16, top + .006))
            o.append(rod(wax(), .013, h * .9, s * x, .16, top + h + .012, seg=9)); o.append(lathe(flame(), [(0, 0), (.006, .008), (.0035, .022), (0, .034)], 6, s * x, .16, top + h * 1.9 + .02))
    return o


def confessional():
    """Three stalls under one cornice: the priest's in the middle with a half door and curtain, a kneeler each side behind
    a curtain drawn part way, pierced screens between."""
    w, f, p = walnut(), field(), seat(); o = []; D, H = .92, 2.1; xs = (-1.06, -.4, .4, 1.06)
    o.append(box(w, 2.24, D + .08, .08, 0, 0, 0, bevel=.012))
    o.append(box(oak(), 2.14, .03, H - .08, 0, D / 2 - .02, .08, bevel=.004, grain='z'))
    for x in xs:
        o.append(box(w, .07, .07, H - .08, x, -D / 2 + .035, .08, bevel=.012, grain='z')); o.append(box(w, .07, .07, H - .08, x, D / 2 - .035, .08, bevel=.012, grain='z'))
    for x in (xs[0], xs[3]):
        o.append(box(oak(), .03, D - .12, H - .08, x, 0, .08, grain='z'))
        for z, h in ((.2, .72), (1.02, .88)):
            q = []; raised(q, D - .2, h, 0, z, 0, -1); move(q, rz=math.copysign(math.pi / 2, x)); move(q, x + math.copysign(.016, x), 0, 0); o.extend(q)
    for x in (xs[1], xs[2]):  # the screens: solid below and above, a lattice at the height of a kneeling head
        o.append(box(oak(), .028, D - .12, .92, x, 0, .08, grain='z')); o.append(box(oak(), .028, D - .12, .72, x, 0, H - .72, grain='z'))
        o.append(box(mat('screen_dark', '#0e0906', rough=.9), .006, .34, .38, x, 0, 1.0))
        for i in range(7):
            for s in (-1, 1): o.append(box(p, .007, .012, .5, x + s * .012, -.15 + i * .05, .94, rot=Matrix.Rotation(math.radians(s * 40), 3, 'X')))
        o.append(box(w, .05, D - .12, .045, x, 0, .96, bevel=.01)); o.append(box(w, .05, D - .12, .045, x, 0, 1.38, bevel=.01))
    for x in (xs[1], xs[2]):
        for dy in (-.2, .2): o.append(box(w, .05, .045, .42, x, dy, .98, bevel=.01))
    # middle: half door
    q = [box(oak(), .72, .035, .9, 0, 0, .1, bevel=.008, grain='z')]; raised(q, .62, .74, 0, .18, -.018); move(q, 0, -D / 2 + .03, 0); o.extend(q)
    o.append(box(p, .76, .06, .045, 0, -D / 2 + .025, 1.0, bevel=.014)); o.append(lathe(brass(), [(0, -.02), (.018, -.012), (.02, 0), (.012, .016), (0, .02)], 10, .26, -D / 2 - .03, .86, axis='y'))
    o.append(box(p, .6, .34, .04, 0, .2, .5, bevel=.01))
    plum = cloth('velvet', '#4a1730', key='confess_velvet', rough=.82)

    def curtain(cx, wd, top, bot, gather=0.0):
        def f_(u, v):
            k = 1 - gather * math.sin(math.pi * min(1, v * 1.3) / 2)
            return (cx - wd / 2 + wd * u * k + .006 * math.sin(9 * v + u * 4), -D / 2 + .075 + .032 * math.sin(u * 38 + math.sin(v * 3)) * (.5 + .5 * v), top - v * (top - bot) - .012 * math.sin(u * 19) * v)
        o.append(grid(plum, 1, 1, 26, 5, f_, thick=.006))
        o.append(tube(brass(), [(cx - wd / 2 - .02, -D / 2 + .075, top + .015), (cx + wd / 2 + .02, -D / 2 + .075, top + .015)], .009, 6))
    curtain(0, .7, 1.9, 1.08); curtain(-.73, .57, 1.9, .42, .36); curtain(.73, .57, 1.9, .42, .36)
    for s in (-1, 1):
        o.append(box(p, .56, .22, .05, s * .73, .12, .2, bevel=.016)); o.append(box(cloth('velvet', '#4a1730', key='confess_pad'), .5, .18, .025, s * .73, .12, .25, bevel=.01))
        o.append(box(w, .05, .18, .12, s * .52, .12, .08)); o.append(box(w, .05, .18, .12, s * .94, .12, .08))
    o.append(box(w, 2.2, D + .03, .1, 0, 0, H, bevel=.014)); o.append(box(w, 2.3, D + .12, .055, 0, -.01, H + .1, bevel=.022, seg=2))
    for x in (-.73, 0, .73): o.append(box(f, .5 if x else .62, .012, .055, x, -D / 2 - .02, H + .022, bevel=.004))
    o.append(extrude(w, [(-.46, 0), (.46, 0), (.3, .09), (.1, .17), (0, .2), (-.1, .17), (-.3, .09)], .05, 'y', 0, -D / 2 + .02, H + .15, bevel=.012))
    o.extend(cross(w, .26, 0, -D / 2 + .02, H + .34, .034))
    return o


def pulpit():
    """An eight-sided preaching box on a turned stem, reached by five steps with a rail."""
    w, p, br = walnut(), seat(), brass(); o = []; R = .52; zf = 1.0
    o.append(lathe(stone(), [(0, 0), (.36, 0), (.36, .08), (.3, .12), (0, .12)], 8, smooth=20))
    o.append(lathe(w, [(.2, .12), (.13, .2), (.11, .5), (.16, .56), (.12, .64), (.2, .82), (.4, .94), (.5, zf - .02), (R + .03, zf - .02), (R + .03, zf + .04), (0, zf + .04)], 8, smooth=25))
    a8 = [i * math.pi / 4 for i in range(8)]; side = 2 * R * math.tan(math.pi / 8) * .97
    for i in range(8):
        a = a8[i] + math.pi / 8; 
        if i == 7: continue  # the way in, to the right
        ang = a
        cx, cy = R * .93 * math.cos(ang), R * .93 * math.sin(ang)
        q = [box(oak(), side, .035, .88, 0, 0, 0, bevel=.004, grain='z')]; raised(q, side - .07, .7, 0, .09, -.018)
        q.append(box(p, side + .035, .085, .045, 0, -.01, .88, bevel=.016)); q.append(box(w, side + .02, .06, .05, 0, -.008, 0, bevel=.012))
        move(q, rz=ang + math.pi / 2); move(q, cx, cy, zf + .04); o.extend(q)
    for i in range(8):
        a = a8[i]; rr = R * .93 / math.cos(math.pi / 8)
        o.append(rod(w, .028, .9, rr * math.cos(a), rr * math.sin(a), zf + .04, seg=8))
    # the book desk, facing the nave (-y)
    o.append(box(p, .44, .28, .025, 0, -R - .02, zf + .98, bevel=.008, rot=Matrix.Rotation(math.radians(18), 3, 'X')))
    o.append(box(w, .44, .025, .03, 0, -R - .15, zf + .945, bevel=.006)); o.append(box(leather('#4a1a1c', scale=4), .3, .2, .045, 0, -R - .02, zf + 1.012, bevel=.008, rot=Matrix.Rotation(math.radians(18), 3, 'X')))
    # five steps up from the right, their open side railed
    a = a8[7] + math.pi / 8; dx, dy = math.cos(a), math.sin(a); n = 5
    for i in range(n):
        h = zf * (n - i) / (n + 1) + .03; r = R * .95 + .13 + i * .22
        q = [box(oak(), .23, .56, h, 0, 0, 0, bevel=.006, grain='z'), box(p, .26, .6, .035, 0, 0, h, bevel=.012, grain='y')]
        move(q, rz=a); move(q, r * dx, r * dy, 0); o.extend(q)
        for s in (-1, 1):
            px, py = r * dx - s * .27 * dy, r * dy + s * .27 * dx; o.append(rod(w, .016, .82, px, py, h + .03, seg=8))
    for s in (-1, 1):
        pts = [(r * dx - s * .27 * dy, r * dy + s * .27 * dx, zf * (n - i) / (n + 1) + .03 + .86) for i, r in ((i, R * .95 + .13 + i * .22) for i in range(n))]
        pts = [(R * .9 * dx - s * .27 * dy, R * .9 * dy + s * .27 * dx, zf + .98)] + pts
        o.append(tube(p, pts, .03, 8, flat=.8))
        o.append(box(w, .075, .075, pts[-1][2] - .02, pts[-1][0], pts[-1][1], 0, bevel=.014, grain='z'))
    return o


def font():
    """A stone font: an eight-sided bowl on a moulded stem and stepped foot, holding water, its rim polished."""
    s = stone(); o = []
    o.append(lathe(s, [(0, 0), (.36, 0), (.36, .07), (.31, .085), (.28, .085), (.28, .14), (.2, .17), (0, .17)], 8, smooth=25))
    o.append(lathe(s, [(.17, .17), (.19, .2), (.13, .24), (.11, .5), (.12, .66), (.18, .7), (.15, .74), (.2, .78), (0, .78)], 16, smooth=35))
    o.append(lathe(s, [(.16, .77), (.3, .83), (.38, .9), (.4, .93), (.4, 1.0), (.385, 1.015), (.355, 1.022), (.325, 1.01), (.31, .97), (.27, .9), (.16, .86), (0, .855)], 8, smooth=25))
    o.append(lathe(mat('font_water', '#5d8278', rough=.08, grime=0, rough_var=0), [(.34, 0), (.17, 0), (0, 0)], 8, 0, 0, .962))
    for i in range(8):
        a = i * math.pi / 4 + math.pi / 8; r = .4 * math.cos(math.pi / 8)
        q = cross(s, .085, 0, 0, 0, .018) if i % 2 == 0 else [lathe(s, [(0, -.01), (.03, -.006), (.028, .006), (0, .012)], 10, 0, 0, .04, axis='y')]
        move(q, rz=a + math.pi / 2); move(q, r * math.cos(a), r * math.sin(a), .895); o.extend(q)
    o.append(lathe(brass(), [(0, 0), (.045, .002), (.062, .02), (.064, .024), (.058, .022), (.04, .008), (0, .006)], 16, .29, -.12, 1.012))
    return o


def votive_stand():
    """Three stepped shelves of red glass lights on an iron frame, some burning, a tray for spent tapers and an alms box."""
    ir = metal('iron', key='votive_iron', wear=.7); br = brass(); o = []; rnd = random.Random(5)
    red = mat('ruby_glass', '#8e1b14', rough=.1, grime=.4, wear=0, rough_var=.02)
    W = .84
    for x in (-W / 2, W / 2):
        for y, h in ((-.2, .78), (.2, 1.04)): o.append(box(ir, .025, .025, h, x, y, 0, bevel=.004, grain='z'))
        o.append(tube(ir, [(x, -.2, .1), (x, 0, .24), (x, .2, .1)], .007, 6, smooth_path=4))
        o.append(tube(ir, [(x, -.2, .8), (x, .0, .9), (x, .2, 1.05)], .009, 6))
        o.append(lathe(br, [(0, 0), (.02, .004), (.015, .02), (.022, .034), (0, .05)], 8, x, .2, 1.04))
    for y in (-.2, .2): o.append(box(ir, W, .015, .02, 0, y, .16))
    for k, (y, z) in enumerate(((-.14, .76), (0, .86), (.14, .96))):
        o.append(box(ir, W + .02, .13, .012, 0, y, z, bevel=.003)); o.append(box(ir, W + .02, .008, .026, 0, y - .066, z, bevel=.002))
        for i in range(9):
            x = -.36 + i * .09
            o.append(lathe(red, [(0, 0), (.024, 0), (.031, .05), (.028, .05), (.022, .008), (0, .008)], 8, x, y, z + .012))
            h = rnd.uniform(.022, .042); o.append(rod(wax(), .019, h, x, y, z + .02, seg=8, chamfer=.002))
            if rnd.random() < .55: o.append(lathe(flame(), [(0, 0), (.0055, .007), (.003, .02), (0, .03)], 6, x, y, z + .022 + h))
    o.append(box(ir, W, .022, .022, 0, -.2, .482, bevel=.004)); o.append(box(ir, .016, .016, .2, 0, -.19, .3))
    for x in (-.2, .2): o.append(tube(ir, [(x, -.2, .36), (x, -.2, .49)], .008, 6))
    for s in (-1, 1): o.append(tube(ir, [(s * W / 2, -.2, .36), (s * .2, -.2, .485)], .007, 6))
    o.append(box(ir, W * .7, .12, .03, 0, -.21, .5, bevel=.006)); o.append(box(mat('sand', '#b39d6c', rough=.95, noise_bump=.6, noise_scale=200), W * .7 - .02, .1, .006, 0, -.21, .528))
    for i in range(5): o.append(tube(wax(), [(-.2 + i * .08, -.22, .54), (-.12 + i * .08 + rnd.uniform(-.03, .03), -.19, .546)], .004, 5))
    o.append(box(wood('walnut', key='alms'), .2, .15, .17, 0, -.19, .31, bevel=.012)); o.append(box(br, .09, .012, .003, 0, -.19, .48, bevel=.001)); o.append(box(br, .045, .006, .06, 0, -.268, .37, bevel=.002))
    return o


BELL_AXLE = 1.52


def bell_frame():
    """A timber frame on two sleepers, braced, with iron bearings for the headstock."""
    w = wood('dark', color='#4a3220', key='bell_oak', rough=.7, wear=.5); ir = metal('iron', key='bell_iron'); o = []
    for x in (-.55, .55):
        o.append(box(w, .13, 1.1, .11, x, 0, 0, bevel=.012, grain='y'))
        for s in (-1, 1): o.append(tube(w, [(x, s * .44, .08), (x, s * .07, BELL_AXLE - .06)], .06, 4))
        o.append(box(w, .14, .24, .1, x, 0, BELL_AXLE - .12, bevel=.014))
        o.append(box(ir, .15, .12, .035, x, 0, BELL_AXLE - .02, bevel=.008))
        o.append(box(w, .09, .62, .08, x, 0, .55, bevel=.01, grain='y'))
        for y in (-.2, .2): o.append(rod(ir, .014, .02, x + math.copysign(.055, x), y, .59, axis='x', seg=8))
    o.append(box(w, 1.0, .09, .09, 0, .3, .55, bevel=.012, grain='x'))
    return o


def bell():
    """The bronze bell, its yoke, clapper and pull lever, built about the axle so it swings."""
    bz = mat('bell_bronze', '#8a6a3a', metal=1, rough=.34, spots=.4, spot_color='#3f5a48', spot_scale=12, wear=.5, wear_color='#c9a568', grime=.8, grime_color='#1d2a20', bevel=.003)
    w = wood('dark', color='#4a3220', key='bell_oak', rough=.7, wear=.5); ir = metal('iron', key='bell_iron'); o = []
    o.append(box(w, .9, .16, .15, 0, 0, -.06, bevel=.025, seg=2, grain='x'))
    o.append(rod(ir, .028, 1.2, -.6, 0, 0, axis='x', seg=10))
    for x in (-.14, .14): o.append(box(ir, .045, .175, .175, x, 0, -.073, bevel=.006))
    o.append(lathe(bz, [(0, -.11), (.09, -.115), (.13, -.14), (.15, -.19), (.165, -.34), (.2, -.46), (.26, -.54), (.285, -.575), (.275, -.6), (.25, -.6), (.235, -.56), (.18, -.47), (.14, -.34), (.12, -.19), (0, -.16)][::-1], 36))
    for z, r in ((-.2, .1535), (-.215, .155), (-.5, .2295), (-.565, .281)): o.append(tube(bz, [(r * math.cos(a), r * math.sin(a), z) for a in (i * math.pi / 16 for i in range(32))], .005, 5, closed=True))
    o.append(tube(ir, [(0, 0, -.2), (0, 0, -.6)], .012, 8)); o.append(lathe(ir, [(0, -.05), (.035, -.035), (.042, 0), (.025, .03), (0, .04)], 12, 0, 0, -.6))
    o.append(tube(ir, [(.45, 0, 0), (.45, -.2, -.02), (.45, -.34, -.05)], .016, 6))
    o.append(tube(cloth('canvas', '#a58a5c', key='bell_rope'), [(.45, -.34, -.05), (.455, -.35, -.5), (.46, -.345, -.95)], .012, 7, smooth_path=4))
    o.append(tube(cloth('wool', '#7c2a24', key='sally'), [(.46, -.345, -.78), (.461, -.346, -.93)], .028, 9))
    return o


ITEMS = {
    'church_pew': dict(build=pew, tris=4999, lod1=500, density=1.0, label='Church pew', spots=[dict(verb='sit', at=[x, .46, .08], face=0) for x in (-.68, 0, .68)]),
    'church_altar': dict(build=altar, hero=True, tris=6800, lod1=600, density=.9, label='Altar with cloth and candlesticks', spots=[dict(verb='stand', at=[0, 0, -.7], face=0), dict(verb='kneel', at=[0, .14, .55], face=180)]),
    'confessional': dict(build=confessional, hero=True, tris=6800, lod1=600, density=.9, label='Confessional', spots=[dict(verb='hide', at=[0, .08, 0], face=0), dict(verb='kneel', at=[-.73, .08, .1], face=90), dict(verb='kneel', at=[.73, .08, .1], face=270)]),
    'church_pulpit': dict(build=pulpit, centre=True, tris=4999, lod1=600, density=.9, label='Pulpit', spots=[dict(verb='stand', at=[0, 1.04, 0], face=0)]),
    'baptismal_font': dict(build=font, tris=4999, lod1=450, density=1.0, label='Baptismal font', spots=[dict(verb='stand', at=[0, 0, .65], face=180)]),
    'votive_stand': dict(build=votive_stand, tris=4999, lod1=500, density=1.0, label='Votive candle stand', spots=[dict(verb='light', at=[0, 0, .55], face=180), dict(verb='kneel', at=[0, 0, .6], face=180)]),
    'bell_frame': dict(build=bell_frame, tris=2000, lod1=400, density=.8, label='Bell in a frame', parts=dict(bell=dict(item='bell_swing', at=[0, BELL_AXLE, 0], turn=dict(axis='x', deg=38))), spots=[dict(verb='ring', at=[.46, 0, .75], face=180)]),
    'bell_swing': dict(build=bell, ground=False, tris=4999, lod1=500, density=.9, label='Church bell', solid=False, partOf='bell_frame'),
}
