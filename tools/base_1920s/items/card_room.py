"""The card room: a baize card table, a bentwood chair, stacked chips, a fanned hand of cards, the bar counter and stool,
a row of bottles, the billiard table and cue rack, an upright piano and a spittoon. Nothing carries a name or a maker."""
import math, random
from mathutils import Vector, Matrix
from parts import *

TAU = 2 * math.pi


def ring(r, z, n=32, x=0, y=0):
    return [(x + r * math.cos(TAU * k / n), y + r * math.sin(TAU * k / n), z) for k in range(n)]


def baize():
    return mat('baize', '#1f5c3a', rough=.92, noise_bump=.5, noise_scale=420, grime=.35, grime_color='#10301e', blotch=.22, rough_var=.04)


def disc(m, r, z, n=32, x=0, y=0):
    """A flat face looking up (the profile runs inward)."""
    return lathe(m, [(r, 0), (0, 0)], n, x, y, z)


# --- round card table ----------------------------------------------------------------------------------------------
def card_table():
    wd = wood('mahogany'); br = metal('brass'); o = []; R, H = .55, .76
    o.append(lathe(wd, [(R - .09, H - .08), (R - .085, H - .035), (R - .01, H - .032), (R, H - .022), (R, H - .006), (R - .012, H), (R - .075, H + .006), (R - .09, H - .006), (R - .1, H - .012)], 48))
    o.append(disc(baize(), R - .095, H - .012, 48))
    o.append(lathe(br, [(R - .001, H - .02), (R + .004, H - .015), (R - .001, H - .01)], 48))
    o.append(lathe(wd, [(0, .17), (.085, .19), (.095, .22), (.055, .26), (.045, .34), (.06, .42), (.075, .48), (.05, .56), (.042, .64), (.09, .68), (.16, H - .08), (R - .09, H - .08)], 24))
    for k in range(4):  # four swept feet
        a = math.pi / 4 + k * math.pi / 2; c, s = math.cos(a), math.sin(a)
        o.append(tube(wd, [(c * .05, s * .05, .25), (c * .16, s * .16, .2), (c * .27, s * .27, .09), (c * .34, s * .34, .035), (c * .39, s * .39, .028)], .03, 10, smooth_path=3, radii=[.042, .036, .028, .024, .022]))
        o.append(lathe(br, [(0, 0), (.022, 0), (.024, .012), (.018, .026), (0, .028)], 12, c * .39, s * .39, 0))
    return o


# --- bentwood chair --------------------------------------------------------------------------------------------------
def bentwood_chair():
    wd = wood('ebony', key='beech_black', color='#3a2416', rough=.3, wear=.75, wear_color='#8a6038'); o = []
    cane = cloth('canvas', '#b58f52', key='cane', scale=5, rough=.55, bump=1.0, contrast=2.0); S = .462
    o.append(lathe(wd, [(.17, S - .03), (.205, S - .024), (.212, S - .006), (.203, S + .008), (.182, S + .008), (.175, S - .002)], 36))
    o.append(disc(cane, .178, S - .001, 36))
    for sx in (-1, 1):  # front legs, splayed a little
        o.append(tube(wd, [(sx * .165, -.19, .0), (sx * .148, -.16, .2), (sx * .135, -.135, S - .02)], .019, 9, smooth_path=4, radii=[.014, .018, .021]))
    # back legs and the outer hoop are one bent rod
    half = [(.19, .235, 0), (.162, .185, .2), (.145, .15, S - .02), (.158, .165, .62), (.18, .19, .76), (.15, .215, .87), (.085, .228, .925)]
    path = [(-x, y, z) for x, y, z in half] + [(0, .232, .94)] + half[::-1]
    o.append(tube(wd, path, .018, 9, smooth_path=4))
    inner = [(-.075, .15, S), (-.095, .19, .66), (-.098, .208, .78), (-.06, .22, .855), (0, .224, .875), (.06, .22, .855), (.098, .208, .78), (.095, .19, .66), (.075, .15, S)]
    o.append(tube(wd, inner, .012, 8, smooth_path=4))
    o.append(tube(wd, ring(.158, .2, 36, 0, .012), .011, 8, closed=True))
    return o


# --- chips -----------------------------------------------------------------------------------------------------------
def chips():
    cols = [paint(c, over='#c8bfa8', chips=.3, rough=.35, noise_bump=.05, key='chip_' + k) for k, c in (('red', '#8a2018'), ('blue', '#1f3468'), ('green', '#1e5238'), ('black', '#17130f'), ('ivory', '#d8cfb4'))]
    white = cols[4]; o = []; r, t = .02, .0036; rnd = random.Random(2)

    def chip(x, y, z, c, a, tilt=0):
        q = lathe(cols[c], [(0, 0), (r - .0008, 0), (r, .0008), (r, t - .0008), (r - .0008, t), (0, t)], 12)
        q.data.materials.append(white if c != 4 else cols[0])
        for p in q.data.polygons:
            v = p.center
            if math.hypot(v.x, v.y) > r * .9 and int((math.atan2(v.y, v.x) % TAU) / TAU * 12) % 3 == 0: p.material_index = 1
        move(q, x, y, z, ry=tilt, rz=a); o.append(q)
    for x, y, c, n in ((-.05, .0, 0, 10), (-.005, .012, 1, 8), (.042, -.004, 3, 6), (.0, -.045, 2, 4)):
        for i in range(n): chip(x + rnd.uniform(-.0012, .0012), y + rnd.uniform(-.0012, .0012), i * t, c, rnd.random() * 1.6)
    chip(.048, -.05, 0, 4, .3); chip(.062, -.031, .0022, 0, .9, -.18); chip(-.052, -.048, 0, 1, .2)
    return o


# --- a fanned hand ---------------------------------------------------------------------------------------------------
def pip(m, kind, x, y, z, s):
    """A suit mark, point towards -y."""
    if kind == 'diamond': pts = [(0, -s), (s * .72, 0), (0, s), (-s * .72, 0)]
    elif kind == 'heart': pts = [(0, -s), (s * .55, -s * .35), (s * .85, s * .2), (s * .72, s * .65), (s * .35, s * .78), (0, s * .45), (-s * .35, s * .78), (-s * .72, s * .65), (-s * .85, s * .2), (-s * .55, -s * .35)]
    elif kind == 'spade': pts = [(-s * .12, -s * .45), (-s * .28, -s * .9), (s * .28, -s * .9), (s * .12, -s * .45), (s * .5, -s * .55), (s * .82, -s * .2), (s * .6, s * .3), (0, s), (-s * .6, s * .3), (-s * .82, -s * .2), (-s * .5, -s * .55)]
    else: pts = [(-s * .12, -s * .35), (-s * .28, -s * .9), (s * .28, -s * .9), (s * .12, -s * .35), (s * .5, -s * .6), (s * .85, -s * .2), (s * .55, s * .2), (s * .15, s * .1), (s * .38, s * .5), (s * .2, s * .92), (-s * .2, s * .92), (-s * .38, s * .5), (-s * .15, s * .1), (-s * .55, s * .2), (-s * .85, -s * .2), (-s * .5, -s * .6)]
    return extrude(m, pts, .0002, 'z', x, y, z)


def card_hand():
    face = mat('card', '#e4dcc4', rough=.45, grime=.3, grime_color='#6a5230'); red = mat('card_red', '#9a1c14', rough=.4, grime=0); ink = mat('card_ink', '#14100e', rough=.4, grime=0)
    back = mat('card_back', '#5c2420', rough=.4, grime=.3, spots=.45, spot_color='#d8ccb0', spot_scale=160)
    o = []; W, H, t = .063, .089, .0005
    outline = []
    for cx, cy, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for k in range(4): a = math.radians(a0 + 30 * k); outline.append((cx * (W / 2 - .004) + .004 * math.cos(a), cy * (H / 2 - .004) + .004 * math.sin(a)))
    hand = [('spade', ink, 1), ('heart', red, 3), ('diamond', red, 4), ('club', ink, 2), ('heart', red, 5)]
    for i, (suit, m, n) in enumerate(hand):
        z = i * (t + .0004); got = [extrude(face, outline, t, 'z', 0, 0, z + t / 2)]; top = z + t + .0001
        for sx, sy in ((-1, 1),): got.append(pip(m, suit, sx * (W / 2 - .0085), sy * (H / 2 - .011), top, .0052)); got.append(box(m, .0016, .0075, .0002, sx * (W / 2 - .0085), sy * (H / 2 - .0225), top - .0001))
        spots = {1: [(0, 0)], 2: [(0, .022), (0, -.022)], 3: [(0, .024), (0, 0), (0, -.024)], 4: [(x, y) for x in (-.013, .013) for y in (.022, -.022)], 5: [(x, y) for x in (-.013, .013) for y in (.024, -.024)] + [(0, 0)]}[n]
        got += [pip(m, suit, x, y, top, .012 if n == 1 else .0072) for x, y in spots]
        a = math.radians(30 - i * 15); px, py = 0, -.07  # they fan from below their bottom edge
        move(got, 0, .07); move(got, px, py, 0, rz=a); o.extend(got)
    b = [extrude(back, outline, t, 'z', 0, 0, t / 2), extrude(face, [(x * .9, y * .93) for x, y in outline], .0002, 'z', 0, 0, t + .0001), extrude(back, [(x * .8, y * .86) for x, y in outline], .0002, 'z', 0, 0, t + .0003)]
    move(b, .098, -.012, 0, rz=-.35); o.extend(b)
    return o


# --- bar counter and stool -------------------------------------------------------------------------------------------
def bar_counter():
    wd = wood('mahogany', key='bar_wood', wear=.55); dk = wood('dark'); br = metal('brass'); o = []
    top = mat('marble', '#c9c4b8', rough=.12, spots=.34, spot_color='#85817a', spot_scale=5, blotch=.3, grime=.4, grime_color='#4a4036')
    W, D, H = 2.5, .66, 1.08
    o.append(box(dk, W - .02, D - .2, .1, 0, .02, 0, bevel=.008, grain='x'))
    o.append(box(wd, W - .08, .05, H - .2, 0, -D / 2 + .13, .1, bevel=.004, grain='x'))
    for sx in (-1, 1): o.append(box(wd, .05, D - .16, H - .2, sx * (W / 2 - .065), .03, .1, bevel=.006, grain='z'))
    f = -D / 2 + .1
    for i in range(4):  # pilasters with a turned column on each
        x = -W / 2 + .1 + i * (W - .2) / 3
        o.append(box(wd, .13, .03, H - .2, x, f - .006, .1, bevel=.008, grain='z'))
        o.append(lathe(wd, [(0, .13), (.036, .14), (.028, .2), (.022, .24), (.029, .5), (.022, .8), (.032, .84), (.026, .88), (.038, .92), (0, .93)], 12, x, f - .03, 0))
    for i in range(3):
        x = -W / 2 + .1 + (i + .5) * (W - .2) / 3; w = (W - .2) / 3 - .19
        o.append(box(dk, w, .016, .66, x, f - .002, .24, bevel=.012, grain='z'))
        o.append(box(wd, w - .1, .02, .54, x, f - .012, .3, bevel=.016, seg=2, grain='z'))
    for z, h in ((.1, .06), (H - .17, .07)): o.append(box(wd, W - .04, .05, h, 0, f, z, bevel=.012, seg=2, grain='x'))
    o.append(box(wd, W + .02, D - .06, .04, 0, -.005, H - .1, bevel=.012, seg=2, grain='x'))
    o.append(box(dk, W + .05, D - .02, .02, 0, -.01, H - .06, bevel=.006, grain='x'))
    o.append(box(top, W + .08, D, .04, 0, -.01, H - .04, bevel=.012, seg=2))
    o.append(tube(br, [(-W / 2 + .03, -D / 2 - .05, .19), (W / 2 - .03, -D / 2 - .05, .19)], .022, 10))
    for x in (-W / 2 + .1, -.4, .4, W / 2 - .1): o.append(tube(br, [(x, f, .12), (x, -D / 2 - .02, .13), (x, -D / 2 - .05, .185)], .01, 7, smooth_path=3))
    for sx in (-1, 1): o.append(lathe(br, [(0, -.024), (.022, -.018), (.028, 0), (.022, .018), (0, .024)], 10, sx * (W / 2 - .02), -D / 2 - .05, .19, axis='x'))
    o.append(box(wd, W - .14, D - .26, .025, 0, .07, .55, bevel=.004, grain='x'))  # the barman's shelf
    return o


def bar_stool():
    wd = wood('walnut', wear=.7); br = metal('brass'); lt = leather('#5a2014'); o = []; H = .76
    o.append(lathe(wd, [(0, H - .07), (.165, H - .065), (.175, H - .045), (.17, H - .025), (0, H - .025)], 28))
    o.append(lathe(lt, [(.166, H - .028), (.172, H - .012), (.162, H + .006), (.12, H + .022), (.06, H + .028), (0, H + .029)], 28))
    for k in range(30): a = TAU * k / 30; o.append(lathe(br, [(0, 0), (.0065, 0), (.0055, .0026), (0, .0045)], 8, .172 * math.cos(a), .172 * math.sin(a), H - .02))
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2; c, s = math.cos(a), math.sin(a)
        o.append(tube(wd, [(c * .19, s * .19, 0), (c * .165, s * .165, .18), (c * .145, s * .145, .36), (c * .125, s * .125, .55), (c * .11, s * .11, H - .06)], .022, 9, smooth_path=2, radii=[.015, .022, .018, .024, .022]))
    o.append(tube(br, ring(.168, .24, 32), .012, 8, closed=True)); o.append(tube(wd, ring(.128, .52, 32), .011, 8, closed=True))
    return o


# --- bottles ---------------------------------------------------------------------------------------------------------
def bottles():
    wd = wood('dark'); o = []; paper = mat('label', '#d8cba4', rough=.8, grime=.45, grime_color='#5a4020', spots=.15, spot_color='#9a7a44')
    band = [mat(f'band{i}', c, rough=.6, grime=.2) for i, c in enumerate(('#7a1f18', '#1f3a5a', '#2c4a2a'))]; cork = mat('cork', '#9a6c3c', rough=.85, noise_bump=.6, noise_scale=200)
    foil = metal('tin', key='foil', color='#b09a5a', rough=.3)

    def glass(k, c): return mat('bottle_' + k, c, rough=.06, grime=.35, grime_color='#141008', blotch=.2, rough_var=.04)
    G, B, A, C = glass('green', '#14331c'), glass('brown', '#3a1c08'), glass('amber', '#8a4a0c'), glass('clear', '#9fb0a8')
    o.append(box(wd, .86, .13, .018, 0, 0, 0, bevel=.004, grain='x'))
    # (glass, body radius, shoulder height, neck radius, top, label band, square)
    kinds = [(G, .042, .19, .014, .31, 0, False), (B, .04, .17, .015, .28, 1, False), (C, .038, .2, .013, .30, 2, False), (A, .05, .13, .016, .245, 0, False),
             (G, .037, .21, .012, .33, 1, False), (B, .046, .15, .015, .26, 2, False), (A, .036, .2, .013, .295, 1, False), (C, .044, .16, .016, .27, 0, False)]
    for i, (m, r, sh, nr, top, b, _) in enumerate(kinds):
        x = -.375 + i * .107; y = (.012 if i % 2 else -.008); z = .018
        o.append(lathe(m, [(0, .006), (r - .006, 0), (r, .008), (r, sh), (r * .82, sh + .025), (nr * 1.25, sh + .048), (nr, sh + .065), (nr, top - .022), (nr * 1.18, top - .016), (nr * 1.18, top - .004), (0, top - .004)], 12, x, y, z))
        o.append(lathe(paper, [(r + .0006, sh * .28), (r + .0006, sh * .8)], 12, x, y, z))
        o.append(lathe(band[b], [(r + .0011, sh * .6), (r + .0011, sh * .69)], 12, x, y, z))
        if i % 3: o.append(lathe(cork, [(nr * .95, 0), (nr * .9, .014), (0, .015)], 8, x, y, z + top - .005))
        else: o.append(lathe(foil, [(nr * 1.22, -.035), (nr * 1.24, .002), (0, .005)], 8, x, y, z + top - .004))
    for x in (-.28, .12):  # two tots in front
        o.append(lathe(C, [(0, .004), (.019, 0), (.02, .006), (.026, .062), (.023, .062), (.018, .012), (0, .01)], 10, x, -.095, 0))
    return o


# --- billiard table --------------------------------------------------------------------------------------------------
def billiard_table():
    wd = wood('mahogany', key='billiard_wood', wear=.5); dk = wood('dark'); br = metal('brass'); lt = leather('#4a2a14'); g = baize(); o = []
    L, W, H, rail = 2.5, 1.38, .82, .13
    il, iw = L / 2 - rail, W / 2 - rail
    o.append(box(g, L - .2, W - .2, .03, 0, 0, H - .072, bevel=.002))  # the bed
    hole = mat('pocket', '#060504', rough=.8, grime=0)
    pockets = [(sx * (il + .012), sy * (iw + .012)) for sx in (-1, 1) for sy in (-1, 1)] + [(0, sy * (iw + .03)) for sy in (-1, 1)]
    # rails: wooden caps between the pockets, each with its cushion
    for sy in (-1, 1):
        for sx in (-1, 1):
            a, b = sx * .075, sx * (L / 2 - .15)
            o.append(box(wd, abs(b - a), rail - .035, .048, (a + b) / 2, sy * (W / 2 - (rail - .035) / 2), H - .045, bevel=.01, seg=2, grain='x'))
            o.append(extrude(g, [(a - sx * .025, H - .04), (b + sx * .025, H - .04), (b + sx * .01, H - .002), (a - sx * .01, H - .002)], .045, 'y', 0, sy * (iw + .018), 0, bevel=.006))
            for k in (1, 2, 3): o.append(disc(mat('sight', '#d8cfb4', rough=.3, grime=0), .007, H + .0035, 8, a + (b - a) * k / 4, sy * (W / 2 - .045)))
    for sx in (-1, 1):
        o.append(box(wd, rail - .035, W - .3, .048, sx * (L / 2 - (rail - .035) / 2), 0, H - .045, bevel=.01, seg=2, grain='y'))
        o.append(extrude(g, [(-iw + .07, H - .04), (iw - .07, H - .04), (iw - .085, H - .002), (-iw + .085, H - .002)], .045, 'x', sx * (il + .018), 0, 0, bevel=.006))
    for x, y in pockets:
        sx, sy = (1 if x > 0 else -1 if x < 0 else 0), (1 if y > 0 else -1)
        o.append(disc(hole, .058, H - .0415, 18, x, y))
        cx, cy = x + sx * .034, y + sy * .034
        arc = [a for a in (TAU * k / 24 for k in range(24))]
        pts = [(x + .07 * math.cos(a), y + .07 * math.sin(a), H - .004) for a in arc if math.cos(a) * sx + math.sin(a) * sy > (-.2 if sx else .15)]
        pts.sort(key=lambda p: (math.atan2(p[1] - y, p[0] - x) - math.atan2(sy, sx or 0) + math.pi) % TAU)
        o.append(tube(br, pts, .017, 8, smooth_path=2))
        o.append(lathe(lt, [(.028, H - .19), (.05, H - .15), (.062, H - .1), (.064, H - .045)], 12, x, y, 0))
    # apron, frame and six heavy turned legs
    for sy in (-1, 1): o.append(box(wd, L - .2, .045, .13, 0, sy * (W / 2 - .06), H - .2, bevel=.012, seg=2, grain='x')); o.append(box(dk, L - .34, .012, .07, 0, sy * (W / 2 - .036), H - .17, bevel=.005, grain='x'))
    for sx in (-1, 1): o.append(box(wd, .045, W - .2, .13, sx * (L / 2 - .08), 0, H - .2, bevel=.012, seg=2, grain='y'))
    for x in (-L / 2 + .17, 0, L / 2 - .17):
        for y in (-W / 2 + .14, W / 2 - .14):
            o.append(box(wd, .15, .15, .16, x, y, H - .22, bevel=.014, seg=2, grain='z'))
            o.append(lathe(wd, [(0, .02), (.052, .03), (.06, .07), (.038, .1), (.048, .13), (.078, .24), (.072, .34), (.046, .5), (.066, .545), (.05, .58), (.062, H - .22), (0, H - .22)], 16, x, y, 0))
            o.append(lathe(br, [(0, 0), (.04, 0), (.046, .02), (.052, .035), (0, .036)], 12, x, y, 0))
    ball = [paint(c, over=c, chips=0, rough=.06, noise_bump=0, grime=.15, key='ball_' + k) for k, c in (('ivory', '#e8dfc0'), ('red', '#9a1a12'), ('spot', '#d8b040'))]
    R = .03
    for m, x, y in ((ball[0], -.6, .08), (ball[1], .55, -.12), (ball[2], .3, .25)):
        o.append(lathe(m, [(0, 0)] + [(R * math.sin(math.pi * k / 8), R - R * math.cos(math.pi * k / 8)) for k in range(1, 8)] + [(0, 2 * R)], 14, x, y, H - .042))
    return o


# --- cue rack --------------------------------------------------------------------------------------------------------
def cue_rack():
    wd = wood('mahogany'); br = metal('brass'); o = []; W = .72
    shaft = wood('pine', key='cue_ash', color='#c89a5c', wear=.4, rough=.3); butt = wood('ebony', key='cue_butt', rough=.22); tip = mat('cue_tip', '#2a4a6a', rough=.8)
    for sx in (-1, 1): o.append(extrude(wd, [(-.11, 0), (.1, 0), (.1, 1.5), (.06, 1.55), (0, 1.5), (0, .14), (-.11, .07)], .04, 'x', sx * (W / 2), 0, 0, bevel=.008, seg=2, grain='z'))
    o.append(box(wd, W - .02, .2, .035, 0, -.005, .04, bevel=.008, grain='x', seg=2))
    xs = [-.25 + i * .1 for i in range(6)]
    for x in xs: o.append(lathe(br, [(.016, 0), (.026, 0), (.028, .008), (.02, .01), (.016, .004)], 14, x, -.045, .075))
    # the upper rail is slotted: a slot for each cue
    pts = [(-W / 2 + .015, .085), (-W / 2 + .015, -.075)]
    for x in xs: pts += [(x - .019, -.075), (x - .016, -.04), (x, -.026), (x + .016, -.04), (x + .019, -.075)]
    pts += [(W / 2 - .015, -.075), (W / 2 - .015, .085)]
    o.append(extrude(wd, pts, .035, 'z', 0, 0, 1.1, bevel=.004, grain='x'))
    o.append(box(wd, W - .02, .02, .1, 0, .08, 1.4, bevel=.006, grain='x')); o.append(box(wd, W + .06, .12, .03, 0, .045, 1.5, bevel=.009, grain='x', seg=2))
    for i, x in enumerate(xs):
        if i == 4: continue
        z = .078
        o.append(lathe(butt, [(0, 0), (.015, .002), (.0165, .03), (.0142, .4), (0, .4)], 10, x, -.045, z))
        o.append(lathe(br, [(.0145, .4), (.0145, .418)], 10, x, -.045, z))
        o.append(lathe(shaft, [(.0138, .418), (.0062, 1.425)], 10, x, -.045, z))
        o.append(lathe(mat('ferrule', '#e4dcc4', rough=.3), [(.0064, 1.425), (.0064, 1.45)], 10, x, -.045, z)); o.append(lathe(tip, [(.0062, 1.45), (.005, 1.458), (0, 1.46)], 10, x, -.045, z))
    for x in (-.2, -.12): o.append(box(mat('chalk', '#3a6a8a', rough=.95, noise_bump=.6), .024, .024, .022, x, .055, 1.515, bevel=.002))
    return o


# --- upright piano ---------------------------------------------------------------------------------------------------
def piano():
    wd = wood('walnut', key='piano_wood', rough=.24, wear=.45); br = metal('brass'); o = []
    iv = mat('ivory', '#ded4b4', rough=.22, grime=.5, grime_color='#6a5028'); eb = wood('ebony', key='black_key', rough=.18, wear=.3)
    W, H = 1.5, 1.3; back, front = .3, -.02; key_front = -.3
    o.append(box(wd, W - .04, back - front, H - .14, 0, (back + front) / 2, .09, bevel=.006, grain='x'))
    o.append(box(wd, W + .04, back - front + .06, .04, 0, (back + front) / 2 - .01, H - .05, bevel=.014, seg=2, grain='x'))
    o.append(box(wd, W, back - front + .02, .03, 0, (back + front) / 2, H - .075, bevel=.01, grain='x'))
    for sx in (-1, 1):
        x = sx * (W / 2 - .03)
        o.append(extrude(wd, [(front, .05), (back, .05), (back, H - .06), (front, H - .06), (front, .8), (-.2, .78), (key_front - .01, .74), (key_front - .01, .66), (front - .05, .62), (front, .5)], .06, 'x', x, 0, 0, bevel=.01, seg=2, grain='z'))
        o.append(box(wd, .075, .34, .075, x, -.13, 0, bevel=.012, seg=2, grain='y'))  # toe blocks
        o.append(lathe(wd, [(0, .075), (.036, .08), (.026, .12), (.042, .19), (.022, .28), (.032, .55), (.022, .6), (.034, .64), (0, .66)], 12, x, -.24, 0))
    o.append(box(wd, W - .1, .29, .06, 0, -.16, .65, bevel=.008, grain='x', seg=2))  # keybed
    o.append(box(wd, W - .1, .035, .055, 0, key_front, .695, bevel=.01, seg=2, grain='x'))  # key slip
    n = 52; kw = (W - .2) / n; x0 = -(W - .2) / 2
    for i in range(n): o.append(box(iv, kw - .0022, .148, .022, x0 + (i + .5) * kw, key_front + .09, .712, bevel=.0015))
    for i in range(n - 1):
        if i % 7 not in (1, 4): o.append(box(eb, kw * .58, .095, .018, x0 + (i + 1) * kw, key_front + .118, .732, bevel=.002, taper=(.82, .94)))
    o.append(box(mat('felt', '#5a1a16', rough=.95), W - .18, .012, .008, 0, front - .012, .735))
    for sx in (-1, 1): o.append(box(wd, .05, .19, .06, sx * (W / 2 - .083), -.2, .71, bevel=.012, seg=2))
    o.append(box(wd, W - .12, .03, .075, 0, front - .022, .755, bevel=.01, seg=2, grain='x'))  # fallboard rolled back
    # upper panel: three framed fields, the middle one carries the music desk
    for x, w in ((-.46, .36), (0, .48), (.46, .36)):
        for z in (.87, 1.15): o.append(box(wd, w, .016, .03, x, front - .006, z, bevel=.007, grain='x'))
        for sx in (-1, 1): o.append(box(wd, .03, .016, .25, x + sx * (w / 2 - .015), front - .006, .9, bevel=.007, grain='z'))
    o.append(box(wd, .56, .03, .022, 0, front - .03, .9, bevel=.008, grain='x'))
    sheet = mat('music', '#ded3b0', rough=.8, grime=.4, grime_color='#5a4526'); ink = mat('notes', '#1c160f', rough=.7, grime=0)
    for sx in (-1, 1):
        o.append(box(sheet, .2, .004, .24, sx * .103, front - .024, .922, bevel=.001))
        for r in range(4):
            z = 1.115 - r * .052
            for l in range(3): o.append(box(ink, .165, .001, .0012, sx * .103, front - .0265, z + l * .008))
            rnd = random.Random(r * 2 + sx)
            for k in range(6): o.append(box(ink, .007, .001, .006, sx * .103 - .07 + k * .027, front - .027, z + rnd.randrange(4) * .005))
        x = sx * .52  # candle sconces
        o.append(rod(br, .03, .008, x, front - .012, 1.0, axis='y', seg=14))
        o.append(tube(br, [(x, front - .01, 1.0), (x, front - .09, .975), (x, front - .12, 1.01)], .006, 7, smooth_path=4))
        o.append(lathe(br, [(0, 0), (.024, .004), (.026, .014), (.012, .016), (.012, .03), (0, .03)], 12, x, front - .12, 1.008))
        o.append(lathe(mat('wax', '#e8dcc0', rough=.4), [(.01, 0), (.009, .09), (0, .093)], 10, x, front - .12, 1.035))
    o.append(box(wd, W - .12, .02, .4, 0, front - .004, .16, bevel=.006, grain='x'))  # lower panel
    for x in (-.35, .35): o.append(box(wd, .56, .012, .3, x, front - .018, .21, bevel=.012, seg=2, grain='x'))
    o.append(box(wd, W - .08, .1, .09, 0, .01, .04, bevel=.01, grain='x'))
    for x in (-.07, .07): o.append(tube(br, [(x, front - .02, .09), (x, front - .1, .07), (x, front - .15, .075)], .011, 8, smooth_path=3, flat=.55))
    return o


# --- spittoon --------------------------------------------------------------------------------------------------------
def spittoon():
    br = metal('brass', key='spit_brass', spots=.35, rough=.3, grime=.9); o = []
    o.append(lathe(br, [(0, 0), (.095, 0), (.103, .008), (.096, .018), (.085, .024), (.11, .05), (.122, .08), (.11, .11), (.075, .135), (.055, .155), (.058, .175), (.085, .2), (.128, .217), (.136, .226), (.128, .232), (.09, .22), (.05, .196), (.042, .17), (.04, .13), (0, .12)], 32))
    for r, z in ((.121, .08), (.06, .165)): o.append(tube(br, ring(r + .002, z, 32), .0042, 6, closed=True))
    return o


ITEMS = {
    'card_table': dict(build=card_table, tris=2900, lod1=700, label='Baize card table', spots=[dict(verb='play', at=[0, 0, .75], face=180)]),
    'bentwood_chair': dict(build=bentwood_chair, tris=2200, lod1=600, label='Bentwood chair', spots=[dict(verb='sit', at=[0, 0, 0], face=0)]),
    'chip_stacks': dict(build=chips, tris=3300, lod1=650, density=1.4, label='Stacked chips', solid=False),
    'card_hand': dict(build=card_hand, tris=1400, lod1=500, density=1.7, label='Fanned hand of cards', solid=False, spots=[dict(verb='play', at=[0, 0, .45], face=180)]),
    'bar_counter': dict(build=bar_counter, tris=2400, lod1=650, density=1.1, label='Bar counter', spots=[dict(verb='serve', at=[0, 0, -.65], face=0), dict(verb='drink', at=[.5, 0, .65], face=180)]),
    'bar_stool': dict(build=bar_stool, tris=1500, lod1=450, label='Bar stool', spots=[dict(verb='sit', at=[0, 0, 0], face=0)]),
    'bottle_row': dict(build=bottles, tris=3600, lod1=800, density=1.3, label='Row of bottles', solid=False, spots=[dict(verb='serve', at=[0, 0, .45], face=180)]),
    'billiard_table': dict(build=billiard_table, tris=3400, lod1=900, density=1.1, label='Billiard table', spots=[dict(verb='play', at=[0, 0, 1.0], face=180), dict(verb='play', at=[1.6, 0, 0], face=270)]),
    'cue_rack': dict(build=cue_rack, tris=1700, lod1=500, label='Cue rack', spots=[dict(verb='take', at=[0, 0, .55], face=180)]),
    'upright_piano': dict(build=piano, tris=3900, lod1=900, label='Upright piano', spots=[dict(verb='play', at=[0, 0, .65], face=180), dict(verb='sit', at=[0, 0, .65], face=180)]),
    'spittoon': dict(build=spittoon, tris=1950, lod1=450, label='Brass spittoon', solid=False),
}
