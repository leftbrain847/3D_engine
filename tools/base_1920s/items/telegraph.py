"""The telegraph and radio room: a key and a sounder, a tray of glass wet cells, the telephone switchboard and its
cords, a candlestick telephone, a pigeonhole cabinet, a wall clock, the operator's desk, a paper tape reel and a desk lamp."""
import math, random
from mathutils import Vector, Matrix
from parts import *

TAU = 2 * math.pi


def circle(r, z, n=24, x=0, y=0):
    return [(x + r * math.cos(TAU * k / n), y + r * math.sin(TAU * k / n), z) for k in range(n)]


def post(o, m, x, y, z, s=1.0):
    """A binding post: collar, waist and a knurled thumb nut."""
    o.append(lathe(m, [(0, 0), (.008 * s, 0), (.008 * s, .004 * s), (.004 * s, .006 * s), (.004 * s, .014 * s), (.0075 * s, .016 * s), (.0075 * s, .022 * s), (.003 * s, .024 * s), (0, .024 * s)], 12, x, y, z))


def screw(o, m, x, y, z, r=.004):
    o.append(lathe(m, [(0, 0), (r, 0), (r * .8, r * .45), (0, r * .55)], 8, x, y, z)); o.append(box(mat('slot', '#14100a', rough=.6), r * 1.5, r * .25, r * .2, x, y, z + r * .42))


def silk(color, key):
    return cloth('cotton', color, key=key, scale=40, rough=.55, bump=.3)


def coil(o, x, y, z, r=.02, h=.04):
    """A wound electromagnet: ebonite cheeks, silk-covered winding showing its turns, an iron pole on top."""
    eb = wood('ebony', key='ebonite', rough=.25, wear=.3); w = silk('#2f4d38', 'winding')
    o.append(lathe(eb, [(0, 0), (r * 1.15, 0), (r * 1.15, .005), (r * .8, .006), (0, .006)], 20, x, y, z))
    prof = [(r * .8, .006)] + [(r * (1 if i % 2 else .94), .006 + (h - .012) * i / 16) for i in range(1, 16)] + [(r * .8, h - .006)]
    o.append(lathe(w, prof, 20, x, y, z))
    o.append(lathe(eb, [(0, h - .006), (r * .8, h - .006), (r * 1.15, h - .005), (r * 1.15, h), (0, h)], 20, x, y, z))
    o.append(rod(metal('steel'), r * .32, .009, x, y, z + h, seg=12))


# --- telegraph key -------------------------------------------------------------------------------------------------
def telegraph_key():
    wd = wood('mahogany'); br = metal('brass'); st = metal('steel'); eb = wood('ebony', key='knob', rough=.2, wear=.35); o = []
    o.append(box(wd, .14, .24, .024, 0, 0, 0, bevel=.006, seg=2, grain='y'))
    z = .024
    o.append(extrude(br, [(-.038, -.02), (-.022, -.055), (.022, -.055), (.038, -.02), (.038, .06), (.022, .085), (-.022, .085), (-.038, .06)], .008, 'z', 0, .005, z + .004, bevel=.002))
    for sx in (-1, 1):  # trunnion posts
        o.append(box(br, .012, .022, .034, sx * .026, .012, z + .006, bevel=.003, seg=2)); o.append(rod(st, .005, .01, sx * .033 - (.005 if sx > 0 else .005), .012, z + .034, axis='x', seg=10))
    o.append(rod(st, .0035, .056, -.028, .012, z + .034, axis='x', seg=8))
    # the lever: a tapered bar, raised to the knob at the front
    o.append(tube(br, [(0, .082, z + .034), (0, .04, z + .036), (0, .012, z + .036), (0, -.03, z + .042), (0, -.075, z + .044), (0, -.092, z + .044)], .007, 10, smooth_path=4, radii=[.005, .007, .01, .007, .0055, .0055], flat=.8))
    o.append(lathe(eb, [(0, 0), (.006, 0), (.007, .012), (.024, .016), (.025, .021), (.018, .026), (.006, .03), (0, .031)], 24, 0, -.09, z + .046))
    o.append(rod(br, .006, .012, 0, -.09, z + .04, seg=10))
    # contacts, return spring, adjusting screws
    for y in (-.052, .072): o.append(lathe(br, [(0, 0), (.009, 0), (.009, .004), (.004, .006), (.003, .016), (0, .017)], 12, 0, y, z + .012 if y < 0 else z + .008))
    o.append(tube(st, [(.006 * math.cos(i * 1.7), .05 + .006 * math.sin(i * 1.7), z + .012 + i * .00055) for i in range(36)], .0011, 5))
    o.append(lathe(br, [(0, 0), (.0035, 0), (.0035, .022), (.008, .023), (.008, .029), (0, .03)], 12, 0, .072, z + .028))
    for x in (-.043, .043): post(o, br, x, .093, z, 1.25); screw(o, br, x * .9, -.095, z)
    o.append(tube(silk('#6a2e1e', 'wire_red'), [(-.043, .097, z + .01), (-.06, .11, z + .006), (-.072, .09, .006), (-.078, .03, .004), (-.072, -.04, .004)], .0028, 6, smooth_path=6))
    o.append(tube(silk('#2f4d38', 'wire_green'), [(.043, .097, z + .01), (.058, .116, z + .006), (.072, .12, .004), (.084, .08, .004)], .0028, 6, smooth_path=6))
    return o


# --- sounder -------------------------------------------------------------------------------------------------------
def sounder():
    wd = wood('mahogany'); br = metal('brass'); st = metal('steel'); o = []
    o.append(box(wd, .12, .2, .022, 0, 0, 0, bevel=.006, seg=2, grain='y')); o.append(box(wd, .095, .17, .012, 0, 0, .022, bevel=.004, grain='y'))
    z = .034
    o.append(box(br, .075, .12, .007, 0, 0, z, bevel=.0025))
    for x in (-.019, .019): coil(o, x, -.022, z + .007, r=.0165, h=.05)
    for sx in (-1, 1): o.append(box(br, .009, .02, .082, sx * .034, .038, z, bevel=.0025))
    o.append(rod(st, .004, .082, -.041, .038, z + .072, axis='x', seg=8))
    o.append(box(br, .014, .11, .009, 0, -.006, z + .068, bevel=.003))  # the lever
    o.append(box(st, .058, .016, .008, 0, -.022, z + .069, bevel=.002))  # armature over the poles
    # the arch at the front with the stop screw the lever clicks against
    o.append(tube(br, [(-.026, -.056, z + .006), (-.026, -.056, z + .076), (-.015, -.056, z + .092), (.015, -.056, z + .092), (.026, -.056, z + .076), (.026, -.056, z + .006)], .0055, 8, smooth_path=4))
    for dz, L in ((.092, .024), (.05, .016)): o.append(lathe(br, [(0, 0), (.0035, 0), (.0035, L - .006), (.008, L - .005), (.008, L), (0, L)], 12, 0, -.056, z + dz - .014))
    o.append(tube(st, [(.0055 * math.cos(i * 1.7), .025 + .0055 * math.sin(i * 1.7), z + .012 + i * .0015) for i in range(36)], .001, 5))
    for x in (-.035, .035): post(o, br, x, .075, .022, 1.2)
    for x in (-.036, .036): screw(o, br, x, -.072, .034)
    return o


# --- wet cells -----------------------------------------------------------------------------------------------------
CELL = dict(n=4, pitch=.14, r=.058, h=.19)


def wet_cells():
    wd = wood('pine', wear=.7); zn = metal('tin', key='zinc_plate', color='#8b8f8c', spots=.45, spot_color='#d8d6c8'); cu = metal('copper'); br = metal('brass'); o = []
    L = CELL['n'] * CELL['pitch'] + .03; W = .17
    o.append(box(wd, L, W, .016, 0, 0, 0, bevel=.004, grain='x'))
    for sy in (-1, 1): o.append(box(wd, L, .016, .06, 0, sy * (W / 2 - .008), .012, bevel=.004, grain='x', seg=2))
    for sx in (-1, 1):
        o.append(box(wd, .018, W - .03, .085, sx * (L / 2 - .009), 0, .012, bevel=.004, grain='y'))
        o.append(tube(wd, [(sx * (L / 2 - .009), -.04, .09), (sx * (L / 2 - .009), -.03, .115), (sx * (L / 2 - .009), .03, .115), (sx * (L / 2 - .009), .04, .09)], .008, 8, smooth_path=4))
    blue = mat('copper_sulfate', '#1d4e8c', rough=.12, grime=.3, grime_color='#0a1c30'); crystals = mat('crystals', '#3a78b4', rough=.3, noise_bump=.8, noise_scale=90)
    liquor = mat('liquor', '#7a8f8a', rough=.08, grime=.4, grime_color='#3a4038')
    xs = [(-(CELL['n'] - 1) / 2 + i) * CELL['pitch'] for i in range(CELL['n'])]
    for i, x in enumerate(xs):
        r = CELL['r']
        o.append(lathe(blue, [(0, .02), (r - .006, .02), (r - .006, .07), (0, .07)], 16, x, 0, 0))
        o.append(lathe(liquor, [(0, .07), (r - .0065, .07), (r - .0065, .098), (0, .098)], 16, x, 0, 0))
        rnd = random.Random(i)
        for k in range(4): o.append(box(crystals, .016, .014, .009, x + rnd.uniform(-.03, .03), rnd.uniform(-.03, .03), .065))
        # the zinc "crowfoot" hung from the rim, and the copper strip standing from the bottom
        o.append(box(zn, .016, r * 2 + .014, .006, x, 0, CELL['h'] + .02, bevel=.002))
        o.append(box(zn, .008, .008, .065, x, 0, .142 - .02, bevel=.002))
        for a in (.5, 1.57, 2.64): o.append(box(zn, .07, .012, .022, 0, 0, 0, bevel=.003)); move(o[-1], x, 0, .112, rz=a)
        o.append(tube(cu, [(x + .03, .02, .03), (x + .032, .022, .12), (x + .034, .02, CELL['h'] + .045)], .0045, 6, smooth_path=2, flat=.45))
        post(o, br, x, -.02, CELL['h'] + .026, 1.1)
    for a, b in zip(xs, xs[1:]):
        o.append(tube(silk('#6a2e1e', 'wire_red'), [(a, -.02, CELL['h'] + .044), ((a + b) / 2, -.035, CELL['h'] + .08), (b + .034, .02, CELL['h'] + .046)], .0032, 5, smooth_path=4))
    o.append(tube(silk('#2f4d38', 'wire_green'), [(xs[-1], -.02, CELL['h'] + .044), (xs[-1] + .08, -.04, CELL['h'] + .05), (L / 2 + .045, -.04, .12), (L / 2 + .04, -.02, .004)], .0032, 5, smooth_path=4))
    return o


def wet_cells_glass():
    o = []; r, h = CELL['r'], CELL['h']; g = mat('glass', '#dfe8e4', rough=.05, grime=0)
    for i in range(CELL['n']):
        x = (-(CELL['n'] - 1) / 2 + i) * CELL['pitch']
        o.append(lathe(g, [(0, .017), (r - .006, .017), (r, .026), (r, h - .008), (r + .005, h), (r + .002, h + .004), (r - .003, h)], 24, x, 0, 0))
    return o


# --- switchboard ---------------------------------------------------------------------------------------------------
def switchboard():
    wd = wood('walnut'); dk = wood('dark'); br = metal('brass'); ni = metal('nickel'); eb = wood('ebony', key='ebonite', rough=.25, wear=.3); o = []
    W, D = .96, .66; black = mat('jack_hole', '#080706', rough=.5, grime=0)
    for sx in (-1, 1):  # side cheeks, floor to crown
        o.append(extrude(wd, [(-.33, 0), (.3, 0), (.3, 1.58), (.06, 1.58), (.06, .84), (-.1, .78), (-.33, .76)], .045, 'x', sx * (W / 2 - .022), 0, 0, bevel=.008, seg=2, grain='z'))
    o.append(box(wd, W - .08, .04, .7, 0, .26, .06, bevel=.004, grain='z'))  # back of the knee well
    o.append(box(dk, W - .08, .03, .09, 0, .06, .05, bevel=.006, grain='x'))  # foot board
    # key shelf
    o.append(box(dk, W - .08, .42, .05, 0, -.1, .72, bevel=.008, grain='x', seg=2)); o.append(box(br, W - .09, .012, .012, 0, -.316, .745, bevel=.003))
    xs = [-.33 + i * .11 for i in range(7)]
    for i, x in enumerate(xs):
        for y, lever in ((-.24, True), (-.155, False)):
            if lever:
                o.append(box(ni, .03, .05, .006, x, y, .77, bevel=.002)); tilt = (.45, -.4, 0, 0, .45, 0, -.4)[i]
                o.append(tube(ni, [(x, y, .772), (x, y - math.sin(tilt) * .03, .772 + math.cos(tilt) * .03)], .0035, 6)); o.append(rod(eb, .008, .018, x, y - math.sin(tilt) * .034, .772 + math.cos(tilt) * .028, seg=10))
            else:
                o.append(lathe(br, [(0, 0), (.014, 0), (.014, .006), (.01, .008), (0, .008)], 14, x, y, .77))
    # plugs standing in the shelf, some lifted into jacks with their cords sagging across
    cords = [silk('#6a2e1e', 'cord_red'), silk('#2f4d38', 'cord_green'), silk('#3a3128', 'cord_brown')]
    jack = lambda c, r: (-.375 + c * .083, .075, .92 + r * .075)
    used = {0: (1, 2), 2: (5, 1), 5: (3, 3)}
    for i, x in enumerate(xs):
        y = -.075; cm = cords[i % 3]
        if i in used:
            jx, jy, jz = jack(*used[i])
            o.append(rod(br, .011, .035, jx, jy - .052, jz, axis='y', seg=12)); o.append(rod(eb, .009, .055, jx, jy - .105, jz, axis='y', seg=12))
            o.append(tube(cm, [(jx, jy - .105, jz), (jx, jy - .16, jz - .03), ((jx + x) / 2, -.17, (jz + .78) / 2 - .06), (x, y - .03, .83), (x, y, .77)], .0065, 5, smooth_path=4))
        else:
            o.append(lathe(br, [(0, 0), (.01, 0), (.011, .03), (.006, .034), (.006, .045), (.009, .05), (.004, .062), (0, .063)], 8, x, y, .815)); o.append(rod(eb, .0095, .048, x, y, .769, seg=12))
    # loops of spare cord under the shelf
    for i, x in enumerate(xs): o.append(tube(cords[i % 3], [(x, -.06, .72), (x + .012, -.04, .52 - (i % 3) * .06), (x + .05, .03, .45 - (i % 3) * .05), (x + .055, .08, .6), (x + .04, .08, .72)], .0065, 5, smooth_path=4))
    # the face: jack field, drop shutters above, crown
    o.append(box(dk, W - .08, .05, .72, 0, .105, .77, bevel=.004, grain='x'))
    o.append(box(eb, W - .14, .012, .34, 0, .078, .87, bevel=.004))
    for c in range(10):
        for r in range(4):
            jx, jy, jz = jack(c, r)
            o.append(lathe(br, [(0, 0), (.015, 0), (.014, .006), (.009, .008), (.008, .002), (0, .002)], 8, jx, .072, jz, axis='y')); b = o[-1]; b.data.transform(Matrix.Translation((0, .072, 0)) @ Matrix.Scale(-1, 4, (0, 1, 0)) @ Matrix.Translation((0, -.072, 0))); b.data.flip_normals()
            o.append(rod(black, .0075, .003, jx, .066, jz, axis='y', seg=6, chamfer=0))
    o.append(box(eb, W - .14, .01, .19, 0, .079, 1.24, bevel=.003))
    for c in range(8):
        for r in range(2):
            x, z = -.343 + c * .098, 1.255 + r * .085; drop = (c, r) in ((2, 0), (6, 1))
            o.append(box(br, .06, .006, .062, x, .072, z, bevel=.006))
            if drop: o.append(box(br, .05, .05, .005, x, .045, z - .002, bevel=.0015)); o.append(rod(mat('drop_white', '#e4dcc4', rough=.5), .012, .003, x, .068, z + .034, axis='y', seg=12))
            else: o.append(box(br, .05, .006, .05, x, .067, z + .006, bevel=.004)); o.append(rod(eb, .005, .006, x, .06, z + .045, axis='y', seg=8))
    o.append(box(wd, W + .02, .3, .03, 0, .17, 1.58, bevel=.009, grain='x', seg=2)); o.append(box(wd, W - .02, .26, .025, 0, .175, 1.556, bevel=.008, grain='x'))
    o.append(box(wd, W - .08, .02, .1, 0, .08, 1.455, bevel=.006, grain='x', seg=2))
    # the hand generator's crank on the right and a headset on its hook
    o.append(rod(ni, .02, .03, W / 2, -.02, .66, axis='x')); o.append(tube(ni, [(W / 2 + .025, -.02, .66), (W / 2 + .03, -.07, .62), (W / 2 + .032, -.1, .595)], .007, 8)); o.append(rod(eb, .012, .06, W / 2 + .03, -.1, .595, axis='x'))
    hx = -W / 2 - .045
    o.append(tube(br, [(-W / 2, .02, 1.12), (hx - .02, .02, 1.12), (hx - .025, .02, 1.14)], .006, 8))
    o.append(tube(ni, [(hx, -.055, 1.02), (hx, -.06, 1.09), (hx, 0, 1.128), (hx, .07, 1.09), (hx, .08, 1.02)], .006, 8, smooth_path=6, flat=.6))
    for y in (-.055, .08): o.append(lathe(eb, [(0, -.018), (.03, -.016), (.042, 0), (.042, .012), (.03, .018), (0, .018)], 20, hx, y, .985, axis='y'))
    o.append(tube(cords[2], [(hx, -.055, .945), (hx - .02, -.08, .7), (hx + .01, -.07, .55), (-W / 2 + .03, -.02, .66)], .005, 6, smooth_path=8))
    return o


# --- candlestick telephone -----------------------------------------------------------------------------------------
def candlestick_phone():
    bk = mat('jappan', '#14110f', metal=.1, rough=.24, wear=.65, wear_color='#b08a50', wear_metal=1, wear_rough=.25, grime=.5, noise_bump=.06)
    ni = metal('nickel'); eb = wood('ebony', key='ebonite', rough=.25, wear=.3); o = []
    o.append(lathe(bk, [(0, 0), (.072, 0), (.075, .006), (.068, .016), (.045, .026), (.028, .034), (.022, .048), (.014, .056), (.013, .22), (.019, .228), (.019, .244), (.012, .25), (.011, .262), (.022, .27), (.022, .292), (0, .298)], 32))
    for z in (.062, .212): o.append(lathe(ni, [(.0135, z), (.0175, z + .003), (.0175, z + .008), (.0135, z + .012)], 20))
    # transmitter on its arm, the mouthpiece flaring toward the speaker
    o.append(rod(bk, .03, .045, 0, -.035, .292, axis='y', seg=24))
    horn = lathe(eb, [(.022, 0), (.014, .008), (.014, .018), (.022, .03), (.033, .042), (.035, .046), (.031, .046), (.018, .03), (.01, .016), (0, .016)], 28, axis='y')
    move(horn, 0, -.035, .292, rz=math.pi); o.append(horn)
    o.append(lathe(ni, [(.03, 0), (.033, .003), (.03, .007)], 24, 0, -.038, .292, axis='y'))
    # the switch hook and the receiver hanging in it
    o.append(tube(ni, [(-.012, 0, .175), (-.045, 0, .178), (-.062, 0, .19), (-.062, 0, .2)], .0042, 8, smooth_path=4))
    o.append(tube(ni, [(-.062, -.018, .212), (-.062, -.012, .198), (-.062, 0, .192), (-.062, .012, .198), (-.062, .018, .212)], .004, 8, smooth_path=4))
    o.append(lathe(eb, [(0, .055), (.018, .056), (.031, .062), (.033, .07), (.027, .078), (.017, .09), (.0135, .11), (.013, .19), (.018, .2), (.018, .222), (.009, .23), (.006, .24), (0, .242)], 24, -.066, 0, 0))
    o.append(lathe(ni, [(.033, .068), (.0345, .071), (.033, .074)], 24, -.066, 0, 0))
    o.append(tube(silk('#3a3128', 'cord_brown'), [(-.066, 0, .24), (-.082, .012, .27), (-.095, .035, .2), (-.085, .06, .06), (-.06, .07, .006), (-.01, .085, .006), (.012, .06, .01)], .0042, 7, smooth_path=8))
    return o


# --- pigeonhole cabinet --------------------------------------------------------------------------------------------
def pigeonholes():
    wd = wood('oak', key='pigeon_oak', color='#8c5c30', wear=.65); br = metal('brass'); o = []; W, D, H = 1.02, .32, 1.42
    paper = [mat(f'paper{i}', c, rough=.85, grime=.45, grime_color='#5a4526', spots=.18, spot_color='#a88a58', noise_bump=.1) for i, c in enumerate(('#d9ceae', '#c9b88e', '#e2dac2'))]
    red = silk('#6a2e1e', 'tape_red')
    o.append(box(wd, W - .06, D - .05, .08, 0, .012, 0, bevel=.006, grain='x'))
    o.append(box(wd, W + .02, D + .01, .025, 0, 0, .08, bevel=.007, grain='x', seg=2))
    for sx in (-1, 1): o.append(box(wd, .028, D - .01, H - .14, sx * (W / 2 - .014), 0, .1, bevel=.005, grain='z', seg=2))
    o.append(box(wd, W - .03, .012, H - .14, 0, D / 2 - .012, .1, bevel=.002, grain='z'))
    # two drawers below, then five columns by six rows of holes
    for sx in (-1, 1):
        x = sx * (W - .056) / 4
        o.append(box(wd, (W - .056) / 2 - .014, .022, .15, x, -D / 2 + .016, .118, bevel=.008, grain='x', seg=2))
        o.append(tube(br, [(x - .04, -D / 2 + .006, .2), (x - .03, -D / 2 - .016, .192), (x + .03, -D / 2 - .016, .192), (x + .04, -D / 2 + .006, .2)], .006, 8, smooth_path=4))
        for dx in (-.04, .04): o.append(lathe(br, [(0, 0), (.012, 0), (.008, .005), (0, .006)], 12, x + dx, -D / 2 + .005, .2, axis='y'))
    z0, rows, cols = .285, 6, 5; zh = (H - .04 - z0) / rows; cw = (W - .056) / cols
    for r in range(rows + 1): o.append(box(wd, W - .05, D - .03, .014, 0, .004, z0 + r * zh - .007, bevel=.003, grain='x'))
    for c in range(1, cols): o.append(box(wd, .01, D - .034, rows * zh, -(W - .056) / 2 + c * cw, .006, z0, bevel=.0025, grain='z'))
    rnd = random.Random(11)
    for r in range(rows):
        for c in range(cols):
            x = -(W - .056) / 2 + (c + .5) * cw; z = z0 + r * zh + .007; k = rnd.random()
            o.append(box(br, .05, .004, .018, x, -D / 2 + .01, z - .019, bevel=.0015))
            if k < .28: continue
            if k < .62:  # a sheaf of forms, a little fanned
                for j in range(rnd.randint(2, 5)):
                    p = box(paper[rnd.randrange(3)], cw - .05 - rnd.random() * .03, .2 + rnd.random() * .05, .006, 0, 0, 0, bevel=.001); move(p, x + rnd.uniform(-.012, .012), -.01 + rnd.uniform(-.02, .02), z + j * .007, rz=rnd.uniform(-.07, .07)); o.append(p)
            elif k < .86:  # rolled messages
                for j in range(rnd.randint(1, 4)):
                    px = x - cw / 2 + .032 + j * .045; rr = .017 + rnd.random() * .004; yy = -.13 + rnd.random() * .04
                    o.append(rod(paper[rnd.randrange(3)], rr, .24, px, yy, z + rr, axis='y', seg=8, chamfer=0)); o.append(lathe(red, [(rr + .0012, 0), (rr + .0012, .012)], 8, px, yy + .05, z + rr, axis='y'))
            else:  # a tied bundle standing on edge
                p = box(paper[1], .03, .22, zh - .05, x - .02, -.01, z, bevel=.004); o.append(p); o.append(box(red, .034, .016, zh - .046, x - .02, -.06, z - .002, bevel=.002))
                p = box(paper[0], .012, .2, zh - .065, 0, 0, 0, bevel=.002); move(p, x + .025, .0, z + .001, ry=.22); o.append(p)
    o.append(box(wd, W + .03, D + .015, .03, 0, 0, H - .04, bevel=.009, grain='x', seg=2))
    o.append(extrude(wd, [(-W / 2, 0), (W / 2, 0), (W / 2, .05), (.3, .06), (.15, .1), (-.15, .1), (-.3, .06), (-W / 2, .05)], .02, 'y', 0, D / 2 - .02, H - .012, bevel=.006, seg=2, grain='x'))
    return o


# --- wall clock ----------------------------------------------------------------------------------------------------
CLOCK = dict(r=.21, dial=.155)


def wall_clock():
    """A round station clock; its back is +y, the dial looks to -y."""
    wd = wood('mahogany', wear=.3); br = metal('brass'); ink = mat('ink', '#100c0a', rough=.35, grime=0); R, r = CLOCK['r'], CLOCK['dial']; o = []
    case = lathe(wd, [(0, 0), (R - .025, 0), (R - .02, .03), (R - .004, .04), (R, .055), (R - .006, .07), (R - .022, .078), (R - .03, .074), (r + .012, .066), (r + .01, .06), (0, .06)], 56, axis='y')
    move(case, 0, .05, R, rz=math.pi); o.append(case)
    bez = tube(br, [(x, -.022, R + y) for x, y, _ in circle(r + .008, 0, 56)], .0075, 10, closed=True); o.append(bez)
    face = lathe(mat('dial', '#e6dfca', rough=.4, grime=.55, grime_color='#7a6238', spots=.06, spot_color='#9a7a48'), [(r + .006, 0), (0, 0)], 56, axis='y'); move(face, 0, -.012, R, rz=math.pi); o.append(face)

    def mark(a, inner, outer, w, y=-.0135, m=ink):
        p = box(m, w, .002, outer - inner, 0, 0, inner, bevel=0); move(p, ry=a); move(p, 0, y, R); o.append(p)
    for i in range(60): mark(TAU * i / 60, r - .014, r - .006, .0016)
    # roman hours, drawn as strokes: no lettering that could be read as a maker's
    NUM = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']
    for h, s in enumerate(NUM):
        a = TAU * h / 12; widths = dict(I=.007, V=.017, X=.017); total = sum(widths[c] for c in s); u = -total / 2
        for c in s:
            w = widths[c]; cx = u + w / 2; u += w
            strokes = {'I': [(0, 0)], 'V': [(-.0045, -.27), (.0045, .27)], 'X': [(0, .5), (0, -.5)]}[c]
            for dx, lean in strokes:
                p = box(ink, .0032, .002, .033 if not lean else .0335, 0, 0, -.0165, bevel=0); move(p, ry=lean); move(p, cx + dx, 0, r - .036); move(p, ry=a); move(p, 0, -.0138, R); o.append(p)
    def hand(a, L, w, y):
        h = extrude(ink, [(-w * .5, -.03), (w * .5, -.03), (w, .0), (w * .45, .02), (w * .35, L - .025), (w * 1.1, L - .017), (0, L), (-w * 1.1, L - .017), (-w * .35, L - .025), (-w * .45, .02), (-w, 0)], .0025, 'y', 0, 0, 0)
        move(h, ry=a); move(h, 0, y, R); o.append(h)
    hand(TAU * (10 + 8 / 60) / 12, .088, .0075, -.018); hand(TAU * 8 / 60, .13, .0055, -.022)
    cap = lathe(br, [(0, 0), (.011, 0), (.008, .006), (0, .009)], 16, axis='y'); move(cap, 0, -.022, R, rz=math.pi); o.append(cap)
    return o


def wall_clock_glass():
    r = CLOCK['dial']
    d = lathe(mat('glass', '#dfe8e4', rough=.05, grime=0), [(r + .005, 0), (r * .8, .012), (r * .4, .019), (0, .021)], 40, axis='y'); move(d, 0, -.024, CLOCK['r'], rz=math.pi)
    return [d]


# --- operator's desk -----------------------------------------------------------------------------------------------
def operator_desk():
    wd = wood('walnut', key='desk_wood', wear=.65); br = metal('brass'); o = []; W, D, H = 1.36, .72, .78
    o.append(box(wd, W, D, .035, 0, 0, H - .035, bevel=.01, grain='x', seg=2)); o.append(box(wd, W - .025, D - .025, .016, 0, 0, H - .05, bevel=.005, grain='x'))
    o.append(box(leather('#2c3e2a', key='desk_green', wear=.55, wear_color='#5d6a4a', grime=.6), W - .2, D - .18, .004, 0, -.01, H - .001, bevel=.0015))
    o.append(box(wd, W - .08, D - .08, .09, 0, 0, H - .14, bevel=.006, grain='x'))  # apron
    for x in (-W / 2 + .06,):  # the left legs: turned and square
        for y in (-D / 2 + .06, D / 2 - .06):
            o.append(box(wd, .065, .065, .16, x, y, H - .21, bevel=.007, seg=2))
            o.append(lathe(wd, [(0, 0), (.022, 0), (.028, .02), (.02, .05), (.026, .2), (.034, .5), (.026, .53), (.034, .555), (.028, .58), (0, .58)], 14, x, y, 0))
    o.append(box(wd, .04, D - .16, .045, -W / 2 + .06, 0, .1, bevel=.008, grain='y'))
    px, pw = W / 2 - .24, .4  # the drawer pedestal on the right
    o.append(box(wd, pw, D - .08, .06, px, 0, 0, bevel=.006, grain='x')); o.append(box(wd, pw - .03, D - .1, .6, px, 0, .06, bevel=.005, grain='z'))
    for z, h in ((.08, .24), (.335, .17), (.52, .12)):
        o.append(box(wd, pw - .07, .022, h, px, -(D - .1) / 2 - .006, z, bevel=.009, grain='x', seg=2))
        o.append(tube(br, [(px - .05, -D / 2 + .032, z + h / 2 + .008), (px - .035, -D / 2 + .008, z + h / 2 - .006), (px + .035, -D / 2 + .008, z + h / 2 - .006), (px + .05, -D / 2 + .032, z + h / 2 + .008)], .0065, 8, smooth_path=4))
        o.append(lathe(br, [(0, 0), (.009, 0), (.007, .004), (.002, .005)], 10, px, -D / 2 + .033, z + h - .028, axis='y'))
    o.append(box(wd, W - .12 - pw, .02, .3, -.2, D / 2 - .09, .34, bevel=.005, grain='x'))  # modesty board
    # what lies on it: a blotter, a form pad and a pencil
    o.append(box(leather('#4a2a1a'), .36, .26, .008, -.14, -.12, H + .003, bevel=.003))
    o.append(box(mat('blot', '#b9a67e', rough=.95, spots=.35, spot_color='#3a3550', spot_scale=30), .31, .24, .003, -.14, -.12, H + .01, bevel=.001))
    p = box(mat('paper0', '#d9ceae', rough=.85, grime=.4, grime_color='#5a4526'), .15, .21, .012, 0, 0, 0, bevel=.0015); move(p, .2, -.1, H + .003, rz=-.18); o.append(p)
    for k in range(7): q = box(mat('rule', '#5a6a80', rough=.8, grime=0), .12, .0016, .0006, 0, -.07 + k * .022, 0); move(q, .2, -.1, H + .0151, rz=-.18); o.append(q)
    pen = [rod(paint('#a86a1c', over='#c9a070', chips=.4), .0042, .15, -.075, 0, 0, axis='x', seg=6), lathe(wood('pine'), [(.0042, 0), (.001, .016), (0, .017)], 6, .075, 0, 0, axis='x')]
    move(pen, .06, -.24, H + .0075, rz=.5); o += pen
    return o


# --- paper tape reel -----------------------------------------------------------------------------------------------
def tape_reel():
    wd = wood('mahogany'); br = metal('brass'); o = []; tp = mat('tape', '#cdb67e', rough=.92, grime=.45, grime_color='#5a4020', spots=.12, spot_color='#8a6a3a', noise_bump=.35, noise_scale=300)
    lap = mat('tape_lap', '#8a744a', rough=.95, grime=.3); core = wood('pine', key='tape_core', color='#9a6c3c')
    o.append(box(wd, .12, .2, .024, 0, 0, 0, bevel=.007, seg=2, grain='y'))
    zc, y = .19, .02
    for sx in (-1, 1):
        o.append(tube(br, [(sx * .034, y + .05, .026), (sx * .034, y + .005, zc - .02), (sx * .034, y, zc)], .006, 8, smooth_path=4))
        o.append(tube(br, [(sx * .034, y - .05, .026), (sx * .034, y - .005, zc - .02), (sx * .034, y, zc)], .006, 8, smooth_path=4))
        o.append(lathe(br, [(0, -.006), (.009, -.004), (.009, .004), (0, .006)], 12, sx * .04, y, zc, axis='x'))
        x = sx * .016  # a spoked flange
        o.append(tube(br, [(x, y + .09 * math.cos(TAU * k / 40), zc + .09 * math.sin(TAU * k / 40)) for k in range(40)], .0042, 8, closed=True))
        for k in range(6): a = TAU * k / 6 + .3; o.append(tube(br, [(x, y, zc), (x, y + .088 * math.cos(a), zc + .088 * math.sin(a))], .0033, 6))
    o.append(rod(br, .006, .09, -.045, y, zc, axis='x', seg=10))
    prof = [(.018, 0), (.07, 0)] + [(.07 + (.0008 if i % 2 else 0), .024 * i / 8) for i in range(1, 8)] + [(.07, .024), (.018, .024)]
    o.append(lathe(tp, prof, 40, -.012, y, zc, axis='x'))
    for x in (-.0122, .0122):  # the laps of the wound tape show on both faces, round a wooden core
        for rr in (.032, .043, .053, .063): o.append(tube(lap, [(x, y + rr * math.cos(TAU * k / 24), zc + rr * math.sin(TAU * k / 24)) for k in range(18)], .0008, 3, closed=True))
        o.append(lathe(core, [(.019, 0), (.021, .0015), (.016, .003), (0, .0035)] if x > 0 else [(0, -.0035), (.016, -.003), (.021, -.0015), (.019, 0)], 16, x, y, zc, axis='x'))
    path = [(0, y - .07, zc), (0, y - .082, zc - .08), (.0, -.075, .034), (.005, -.11, .028), (.02, -.16, .004), (.06, -.175, .004), (.08, -.14, .004), (.055, -.115, .006), (.03, -.135, .012)]
    o.append(tube(tp, path, .0105, 8, smooth_path=8, flat=.08))
    o.append(rod(br, .009, .05, -.025, -.075, .03, axis='x', seg=12))
    for sx in (-1, 1): o.append(box(br, .006, .02, .016, sx * .028, -.075, .022, bevel=.002)); screw(o, br, sx * .045, .082, .024); screw(o, br, sx * .045, -.082, .024)
    return o


# --- desk lamp -----------------------------------------------------------------------------------------------------
def desk_lamp():
    br = metal('brass', key='lamp_brass', spots=.12, rough=.24); o = []
    glass = mat('green_glass', '#14563a', rough=.07, grime=.25, grime_color='#06180e', rough_var=.03)
    white = mat('milk_glass', '#f0e2b4', rough=.18, grime=.2)
    o.append(lathe(br, [(0, 0), (.095, 0), (.098, .008), (.09, .016), (.07, .02), (.06, .03), (.03, .036), (0, .038)], 36))
    o.append(lathe(br, [(.016, .034), (.011, .05), (.009, .17), (.016, .18), (.016, .19), (.009, .2), (.008, .3), (0, .31)], 18, 0, .025, 0))
    o.append(rod(br, .006, .3, -.15, .025, .31, axis='x', seg=10))
    for sx in (-1, 1): o.append(lathe(br, [(0, -.012), (.011, -.008), (.011, .008), (0, .012)], 14, sx * .155, .012, .318, axis='x')); o.append(tube(br, [(sx * .15, .025, .31), (sx * .155, .012, .318)], .006, 8))
    # the shade: a half round trough, green outside, milk white within, ends closed
    L, R = .3, .072

    def shade(rad, a):
        def f(u, v):
            x = (u - .5) * L; end = 1 - .28 * abs(2 * u - 1) ** 6; q = -.25 + v * (math.pi + .42)
            return (x, -.02 - rad * end * math.cos(q) * 1.08, .312 + rad * end * math.sin(q) * .9)
        return grid(a, 1, 1, 24, 20, f)
    for rad, m in ((R, glass), (R - .006, white)): o.append(shade(rad, m))
    for u in (0, 1):
        for rad, m in ((R, glass),):
            x = (u - .5) * L; qs = [-.25 + k / 20 * (math.pi + .42) for k in range(21)]
            o.append(extrude(m, [(-.02 - rad * .72 * math.cos(q) * 1.08, .312 + rad * .72 * math.sin(q) * .9) for q in qs], .004, 'x', x, 0, 0, smooth=30))
            o.append(tube(br, [(x, -.02 - rad * .72 * math.cos(q) * 1.08, .312 + rad * .72 * math.sin(q) * .9) for q in qs], .0032, 6))
    for q in (-.25, math.pi + .17): o.append(tube(br, [((u / 16 - .5) * L, -.02 - R * (1 - .28 * abs(u / 8 - 1) ** 6) * math.cos(q) * 1.08, .312 + R * (1 - .28 * abs(u / 8 - 1) ** 6) * math.sin(q) * .9) for u in range(17)], .0032, 6))
    o.append(lathe(white, [(0, 0), (.012, .005), (.02, .03), (.014, .05), (0, .055)], 14, -.028, -.02, .325, axis='x'))
    for k in range(14): o.append(lathe(br, [(0, -.0032), (.0032, 0), (0, .0032)], 8, .07, -.055, .298 - k * .0068))
    o.append(lathe(br, [(0, 0), (.006, .004), (.004, .018), (0, .02)], 10, .07, -.055, .182))
    o.append(tube(silk('#3a3128', 'cord_brown'), [(0, .08, .014), (.01, .12, .005), (.06, .14, .004), (.13, .11, .004)], .0042, 7, smooth_path=6))
    return o


ITEMS = {
    'telegraph_key': dict(build=telegraph_key, tris=1800, lod1=500, density=1.5, label='Telegraph key', solid=False, spots=[dict(verb='send', at=[0, 0, .4], face=180)]),
    'telegraph_sounder': dict(build=sounder, tris=1800, lod1=500, density=1.5, label='Telegraph sounder', solid=False),
    'wet_cells': dict(build=wet_cells, tris=2000, lod1=600, density=1.1, label='Glass wet cells', solid=False, parts=dict(glass=dict(item='wet_cells_glass', at=[0, 0, 0]))),
    'wet_cells_glass': dict(build=wet_cells_glass, tris=600, lod1=200, density=.25, label='Battery jars', partOf='wet_cells', ground=False, solid=False),
    'switchboard': dict(build=switchboard, tris=4300, lod1=900, density=1.1, label='Telephone switchboard', spots=[dict(verb='sit', at=[0, 0, .75], face=180), dict(verb='operate', at=[0, 0, .65], face=180)]),
    'candlestick_phone': dict(build=candlestick_phone, tris=1900, lod1=550, density=1.5, label='Candlestick telephone', solid=False, spots=[dict(verb='call', at=[0, 0, .45], face=180)]),
    'pigeonhole_cabinet': dict(build=pigeonholes, tris=2200, lod1=650, label='Pigeonhole cabinet', spots=[dict(verb='open', at=[0, 0, .6], face=180)]),
    'wall_clock': dict(build=wall_clock, tris=2200, lod1=600, density=1.3, label='Round wall clock', solid=False, parts=dict(glass=dict(item='wall_clock_glass', at=[0, 0, 0]))),
    'wall_clock_glass': dict(build=wall_clock_glass, tris=200, lod1=100, density=.25, label='Clock glass', partOf='wall_clock', ground=False, solid=False),
    'operator_desk': dict(build=operator_desk, tris=1900, lod1=550, density=1.1, label="Operator's desk", spots=[dict(verb='sit', at=[-.2, 0, .6], face=180)]),
    'tape_reel': dict(build=tape_reel, tris=2000, lod1=550, rays=True, density=1.4, label='Paper tape reel', solid=False),
    'desk_lamp': dict(build=desk_lamp, tris=1800, lod1=550, density=1.4, label='Green-shade desk lamp', solid=False, spots=[dict(verb='switch', at=[0, 0, .35], face=180)]),
}
