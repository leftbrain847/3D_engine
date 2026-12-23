"""The town's places of business, part one: a bank counter and vault door, a print shop's platen press and type case, a
barber's chair and mirror."""
import math, random
from mathutils import Vector
from parts import *


def oak(): return wood('oak', color='#6e4524', key='shop_oak')
def top(): return wood('oak', color='#86582f', key='shop_top', wear=.9, rough=.34)
def walnut(): return wood('walnut', color='#4e2c19', key='shop_walnut')
def field(): return wood('walnut', color='#6a3a22', key='shop_field')
def brass(): return metal('brass', key='shop_brass')
def cast(): return metal('cast', key='shop_cast', color='#35342f', wear=.95, wear_color='#8b867d', rough=.42)
def steel(): return metal('steel', key='shop_steel', wear=.6)
def marble(): return mat('marble', '#d5cfc2', rough=.16, spots=.22, spot_color='#8d8a86', spot_scale=6, wear=.3, wear_color='#eae6da', grime=.5, grime_color='#5a5042', bevel=.006)
def stone(): return mat('fountain_stone', '#a99f8c', rough=.86, noise_bump=.6, noise_scale=80, spots=.08, spot_color='#7a7258', spot_scale=14, bevel=.01, wear=.45, wear_color='#cfc7b4', grime=.85, grime_color='#343a24', grime_dist=.14)
def white(): return paint('#d7d2c2', over='#2b2724', chips=.45, rough=.18, key='barber_enamel', noise_bump=0, grime=.7, grime_color='#4a3a24')


def raised(o, w, h, x, z, y):
    m = walnut(); t = .045
    for dz in (z, z + h - t): o.append(box(m, w, .02, t, x, y - .01, dz, bevel=.007, grain='x'))
    for dx in (x - w / 2 + t / 2, x + w / 2 - t / 2): o.append(box(m, t, .02, h - 2 * t, dx, y - .01, z + t, bevel=.007, grain='z'))
    o.append(box(field(), w - 2 * t - .045, .016, h - 2 * t - .045, x, y - .006, z + t + .022, bevel=.008, grain='z'))


def wheel(m, R, r, n, x, y, z, spoke=None, bend=.0):
    """A spoked wheel in the x-z plane (axle along y)."""
    q = [tube(m, [(x + R * math.cos(a), y, z + R * math.sin(a)) for a in (i * math.pi / 16 for i in range(32))], r, 8, closed=True)]
    for k in range(n):
        a = 2 * math.pi * k / n
        q.append(tube(spoke or m, [(x, y, z), (x + R * .5 * math.cos(a + bend), y, z + R * .5 * math.sin(a + bend)), (x + R * math.cos(a), y, z + R * math.sin(a))], r * .6, 6, smooth_path=3))
    q.append(rod(m, R * .14, r * 3.4, x, y - r * 1.7, z, axis='y', seg=14))
    return q


def bank_counter():
    """A panelled counter with a marble top and a brass grille, one arched wicket with a worn tray."""
    o = []; W, D, H = 2.4, .66, 1.08; br = brass()
    o.append(box(walnut(), W + .06, D + .04, .1, 0, 0, 0, bevel=.012))
    o.append(box(oak(), W, .05, H - .15, 0, -D / 2 + .06, .1, bevel=.004, grain='z'))
    for x in (-W / 2 + .03, W / 2 - .03): o.append(box(oak(), .05, D - .1, H - .15, x, .02, .1, bevel=.004, grain='z'))
    for x in (-.89, -.3, .3, .89): raised(o, .5, H - .33, x, .19, -D / 2 + .035)
    for x in (-1.19, -.595, 0, .595, 1.19): o.append(box(walnut(), .075, .05, H - .2, x, -D / 2 + .015, .1, bevel=.012, grain='z'))
    o.append(box(walnut(), W + .02, D, .05, 0, 0, H - .06, bevel=.012)); o.append(box(marble(), W + .14, D + .1, .045, 0, 0, H - .012, bevel=.014, seg=2))
    o.append(box(oak(), W - .1, .3, .03, 0, D / 2 - .2, .74, bevel=.005))
    z0 = H + .033; y = -D / 2 + .1
    for x in (-W / 2 + .02, -.27, .27, W / 2 - .02):
        o.append(box(walnut(), .06, .06, .86, x, y, z0, bevel=.012, grain='z')); o.append(lathe(br, [(.02, 0), (.034, .02), (.02, .04), (.028, .06), (0, .08)], 10, x, y, z0 + .94))
    o.append(box(walnut(), W + .06, .085, .08, 0, y, z0 + .86, bevel=.018))
    xs = [-W / 2 + .05 + i * (W - .1) / 26 for i in range(27)]
    for x in xs:
        if abs(x) < .24: o.append(tube(br, [(x, y, z0 + .42 + .14 * math.cos(x / .24 * math.pi / 2)), (x, y, z0 + .86)], .007, 6, cap=False))
        elif min(abs(abs(x) - .27), abs(abs(x) - W / 2)) > .05: o.append(tube(br, [(x, y, z0), (x, y, z0 + .86)], .007, 6, cap=False))
    for x0, x1 in ((-W / 2 + .03, -.27), (.27, W / 2 - .03)):
        for z in (z0 + .03, z0 + .4, z0 + .76): o.append(box(br, x1 - x0, .018, .022, (x0 + x1) / 2, y, z, bevel=.003))
        for k in range(3):
            cx = x0 + (k + .5) * (x1 - x0) / 3
            o.append(tube(br, [(cx + .07 * math.cos(a), y - .008, z0 + .58 + .1 * math.sin(a)) for a in (i * math.pi / 8 for i in range(16))], .006, 5, closed=True))
    o.append(tube(br, [(-.24, y, z0 + .42), *[(.24 * math.cos(a), y, z0 + .42 + .16 * math.sin(a)) for a in (math.pi - i * math.pi / 10 for i in range(11))], (.24, y, z0 + .42)], .014, 8))
    o.append(box(br, .44, .24, .008, 0, y - .02, z0, bevel=.003)); o.append(box(marble(), .34, .17, .004, 0, y - .02, z0 + .008, bevel=.001))
    for i in range(3): o.append(lathe(br, [(0, 0), (.017, 0), (.017, .004 * (4 - i)), (0, .004 * (4 - i))], 12, .5 + i * .045, -.02, z0))
    o.append(box(mat('note', '#c9c7a4', rough=.8, spots=.1, spot_color='#7d8a62'), .16, .08, .012, -.55, -.04, z0, bevel=.002))
    return o


def vault_frame():
    """A steel surround set in the wall: a stepped jamb, rivets and two heavy hinge posts."""
    st = paint('#2f3538', over='#5a4a3a', chips=.5, rough=.34, key='vault_paint'); o = []
    W, H = 1.5, 2.25
    for x in (-W / 2 + .12, W / 2 - .12):
        o.append(box(st, .24, .2, H, x, 0, 0, bevel=.016, grain='z'))
        for i in range(9): o.append(lathe(steel(), [(.018, -.008), (.015, .006), (0, .012)], 8, x, -.104, .14 + i * .245, axis='y'))
    for z, h in ((H - .2, .2), (0, .07)): o.append(box(st, W - .44, .2, h, 0, 0, z, bevel=.012, grain='x'))
    for x in (-.51, -.34, -.17, 0, .17, .34, .51): o.append(lathe(steel(), [(.018, -.008), (.015, .006), (0, .012)], 8, x, -.104, H - .1, axis='y'))
    for z in (.45, 1.65): o.append(rod(steel(), .034, .2, -.54, -.11, z - .1, seg=14))
    return o


def vault_leaf():
    """The door, built about its hinge: a thick slab, a spoked bolt wheel, a combination dial and a lever."""
    st = paint('#39423f', over='#5a4a3a', chips=.4, rough=.3, key='vault_door_paint'); br = brass(); s = steel(); o = []; W, H = 1.04, 1.96
    o.append(box(st, W, .14, H, W / 2, .0, 0, bevel=.03, seg=2, grain='z')); o.append(box(st, W - .16, .03, H - .16, W / 2, -.08, .08, bevel=.014))
    for z in (.14, H - .14):
        for i in range(7): o.append(lathe(s, [(.015, -.006), (.012, .005), (0, .01)], 8, .14 + i * .127, -.098, z, axis='y'))
    for x in (.14, W - .14):
        for i in range(1, 9): o.append(lathe(s, [(.015, -.006), (.012, .005), (0, .01)], 8, x, -.098, .14 + i * .187, axis='y'))
    o.extend(wheel(s, .2, .018, 5, .56, -.165, .92)); o.append(rod(s, .035, .09, .56, -.17, .92, axis='y', seg=14))
    o.append(rod(br, .095, .03, .56, -.125, 1.42, axis='y', seg=32)); o.append(rod(mat('dial', '#1b1a18', rough=.3, grime=.3), .07, .012, .56, -.137, 1.42, axis='y', seg=32))
    for i in range(20):
        a = i * math.pi / 10; o.append(box(br, .004, .003, .016 if i % 5 == 0 else .009, .56 + .057 * math.sin(a), -.1385, 1.42 + .057 * math.cos(a) - .006))
    o.append(rod(br, .028, .035, .56, -.17, 1.42, axis='y', seg=14))
    o.append(tube(br, [(.82, -.1, 1.18), (.82, -.16, 1.18), (.82, -.165, 1.02)], .018, 8, smooth_path=3))
    o.append(box(br, .3, .008, .11, .56, -.099, 1.66, bevel=.003)); o.append(box(st, .26, .006, .07, .56, -.104, 1.68, bevel=.002))
    for z in (.4, 1.6): o.append(box(s, .3, .03, .11, .12, -.11, z - .055, bevel=.01))
    # the back, seen when it stands open: the bolt work
    for z in (.3, .96, 1.62):
        o.append(rod(s, .03, W - .1, .1, .1, z, axis='x', seg=12))
        for x in (.24, .72): o.append(box(cast(), .09, .05, .11, x, .09, z - .055, bevel=.01))
    o.append(box(s, .05, .02, 1.36, .48, .12, .29, bevel=.006)); o.append(rod(cast(), .13, .04, .48, .07, .96, axis='y', seg=20))
    return o


def press():
    """A treadle platen press: a cast frame, a great flywheel, the ink disc, rollers, the type bed and the platen."""
    ci, st = cast(), steel(); o = []; ink = mat('printer_ink', '#111015', rough=.18, grime=.2, spots=.2, spot_color='#3a1c1c')
    for s in (-1, 1):
        x = s * .3
        o.append(tube(ci, [(x, -.3, .03), (x, -.18, .42), (x, -.06, .72), (x, .0, .9)], .035, 8, smooth_path=4))
        o.append(tube(ci, [(x, .32, .03), (x, .22, .42), (x, .12, .72), (x, .06, .9)], .035, 8, smooth_path=4))
        o.append(box(ci, .09, .74, .045, x, 0, 0, bevel=.014)); o.append(box(ci, .07, .36, .06, x, .03, .66, bevel=.012))
    for y, z in ((-.2, .3), (.24, .3), (.03, .69)): o.append(tube(ci, [(-.3, y, z), (.3, y, z)], .022, 8))
    o.append(rod(st, .022, .82, -.41, .08, .72, axis='x', seg=10))
    fw = wheel(ci, .34, .028, 6, 0, 0, 0, bend=.45); move(fw, rz=math.pi / 2); move(fw, .43, .08, .72); o.extend(fw)
    # bed upright at the back, platen tilted toward the printer
    tilt = Matrix.Rotation(-math.radians(8), 3, 'X')
    o.append(box(ci, .52, .07, .4, 0, .06, .82, bevel=.016, rot=tilt)); o.append(box(st, .42, .012, .31, 0, .018, .865, bevel=.004, rot=tilt))
    lead = mat('type_metal', '#6f6e6a', metal=.85, rough=.38, grime=.8); rnd = random.Random(7)
    for k in range(9):
        x = -.16
        while x < .15:
            l = rnd.uniform(.02, .06); o.append(box(lead, min(l, .17 - x), .008, .016, x + l / 2, .006 + k * .0032, .9 + k * .027)); x += l + .012
    q = [box(ci, .46, .04, .34, 0, 0, 0, bevel=.014), box(mat('tympan', '#cdbc94', rough=.75, spots=.25, spot_color='#3a3430', grime=.6), .38, .006, .27, 0, .023, .035, bevel=.002)]
    for x in (-.17, .17): q.append(box(st, .012, .008, .29, x, .029, .025, bevel=.002))
    move(q, rx=math.radians(38)); move(q, 0, -.24, .73); o.extend(q)
    o.append(rod(ci, .2, .03, 0, .09, 1.29, axis='y', seg=32)); o.append(rod(ink, .185, .006, 0, .084, 1.29, axis='y', seg=32))
    for i, z in enumerate((1.24, 1.165)):
        o.append(rod(ink, .026, .42, -.21, .01 - i * .012, z, axis='x', seg=12))
        for s in (-1, 1):
            o.append(rod(st, .032, .018, s * .225 - .009, .01 - i * .012, z, axis='x', seg=10)); o.append(tube(ci, [(s * .25, .01 - i * .012, z), (s * .28, .05, .9), (s * .3, .06, .76)], .012, 6))
    o.append(box(top(), .3, .26, .03, -.45, -.14, .8, bevel=.008)); o.append(tube(ci, [(-.32, -.1, .72), (-.44, -.14, .8)], .016, 6))
    paper = mat('press_paper', '#e0d8c0', rough=.82, spots=.08, spot_color='#97804f', grime=.2)
    for k in range(4): o.append(box(paper, .2, .18, .007, -.45 + .005 * math.sin(k * 2), -.14, .83 + k * .0075))
    o.append(box(ci, .34, .15, .022, 0, -.3, .13, bevel=.008, rot=Matrix.Rotation(math.radians(12), 3, 'X')))
    for i in range(5): o.append(box(st, .3, .008, .005, 0, -.35 + i * .025, .151 + i * .0053))
    for x in (-.13, .13): o.append(tube(ci, [(x, -.24, .14), (x, .05, .2), (x, .24, .3)], .012, 6))
    o.append(tube(st, [(.2, .2, .29), (.36, .1, .6), (.38, .08, .72)], .011, 6))
    return o


def type_case():
    """A printer's stand: a sloped shallow case of compartments full of type above, spare cases in runners below."""
    w, br = oak(), brass(); o = []; W = .96
    lead = mat('type_metal', '#77756f', metal=.85, rough=.4, grime=.85); rnd = random.Random(11)
    for x in (-W / 2 + .02, W / 2 - .02):
        for y, h in ((-.28, .9), (.28, 1.06)): o.append(box(w, .05, .05, h, x, y, 0, bevel=.01, grain='z'))
        o.append(box(w, .022, .52, .05, x, 0, .1, bevel=.005))
    o.append(box(w, W - .06, .022, .05, 0, .28, .1, bevel=.005))
    for i in range(5):
        z = .24 + i * .12
        o.append(box(walnut(), W - .1, .56, .08, 0, -.005 - (.03 if i == 2 else 0), z, bevel=.005, grain='x'))
        o.append(box(br, .09, .006, .03, 0, -.29 - (.03 if i == 2 else 0), z + .026, bevel=.002))
        for x in (-W / 2 + .05, W / 2 - .05): o.append(box(w, .03, .54, .014, x, 0, z - .018))
    q = [box(w, W, .66, .012, 0, 0, 0, bevel=.003, grain='x')]
    for x in (-W / 2 + .011, W / 2 - .011): q.append(box(w, .022, .66, .05, x, 0, .008, bevel=.005))
    for y in (-.319, .319): q.append(box(w, W, .022, .05, 0, y, .008, bevel=.005))
    xs = [-W / 2 + .022 + i * (W - .044) / 8 for i in range(9)]; ys = [-.308, -.185, -.062, .061, .184, .308]
    for x in xs[1:-1]: q.append(box(w, .008, .62, .03, x, 0, .012))
    for y in ys[1:-1]: q.append(box(w, W - .044, .008, .03, 0, y, .012))
    for i in range(8):
        for j in range(5):
            cx, cy = (xs[i] + xs[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2
            for _ in range(rnd.randint(3, 6)):
                q.append(box(lead, .012, .032, .012, cx + rnd.uniform(-.038, .038), cy + rnd.uniform(-.035, .035), .012 + rnd.uniform(0, .008), rot=Matrix.Rotation(rnd.uniform(-1.5, 1.5), 3, 'Z')))
    move(q, rx=math.radians(17)); move(q, 0, 0, 1.0); o.extend(q)
    o.append(box(steel(), .24, .05, .012, .16, -.27, .985, bevel=.003, rot=Matrix.Rotation(math.radians(17), 3, 'X')))
    return o


def barber_chair():
    """A barber's chair: a heavy round base and pump, white enamel arms, red leather seat, back and headrest, a footrest."""
    en, ch = white(), metal('nickel', key='barber_nickel'); lt = leather('#6a1c16', key='barber_leather', wear=.75); o = []
    o.append(lathe(en, [(0, 0), (.31, 0), (.31, .025), (.27, .05), (.16, .08), (.1, .12), (.085, .2), (0, .2)], 32))
    o.append(tube(ch, [(.29 * math.cos(a), .29 * math.sin(a), .035) for a in (i * math.pi / 16 for i in range(32))], .012, 6, closed=True))
    o.append(lathe(ch, [(.062, .2), (.062, .36), (.085, .37), (.085, .4), (.05, .42), (.05, .46), (0, .46)], 20))
    o.append(tube(ch, [(.07, 0, .24), (.3, .05, .22), (.36, .06, .27)], .014, 8, smooth_path=4)); o.append(rod(mat('pump_grip', '#161312', rough=.4), .022, .09, .34, .06, .27, seg=10))
    o.append(box(en, .56, .52, .07, 0, 0, .46, bevel=.02, seg=2)); o.append(cushion(lt, .5, .48, .11, 0, -.01, .52, puff=.45, n=6, sag=.012))
    back = cushion(lt, .48, .66, .11, 0, 0, 0, puff=.45, n=6, square=5); back.data.transform(Matrix.Translation((0, .3, .93)) @ Matrix.Rotation(math.radians(78), 4, 'X') @ Matrix.Translation((0, 0, -.055))); o.append(back)
    o.append(box(en, .52, .04, .62, 0, .385, .62, bevel=.018, rot=Matrix.Rotation(-math.radians(12), 3, 'X')))
    for x in (-.07, .07): o.append(rod(ch, .009, .16, x, .43, 1.2, seg=8))
    hr = cushion(lt, .26, .15, .1, 0, 0, 0, puff=.6, n=5, square=4); hr.data.transform(Matrix.Translation((0, .41, 1.4)) @ Matrix.Rotation(math.radians(82), 4, 'X') @ Matrix.Translation((0, 0, -.05))); o.append(hr)
    for s in (-1, 1):
        x = s * .31
        o.append(tube(en, [(x, -.2, .5), (x, -.23, .62), (x, -.2, .73)], .025, 8, smooth_path=4)); o.append(tube(en, [(x, .22, .5), (x, .24, .72)], .025, 8))
        o.append(box(en, .085, .48, .04, x, .01, .73, bevel=.018, seg=2)); o.append(cushion(lt, .07, .34, .035, x, .02, .765, puff=.4, n=4))
        o.append(tube(ch, [(x, -.22, .72), (x * 1.04, -.28, .66), (x, -.22, .57), (x, -.19, .61)], .01, 6, smooth_path=4))
        o.append(tube(ch, [(s * .2, -.22, .48), (s * .2, -.42, .32), (s * .19, -.5, .24)], .018, 8, smooth_path=3))
    o.append(box(en, .44, .17, .03, 0, -.51, .22, bevel=.012, rot=Matrix.Rotation(math.radians(16), 3, 'X')))
    for i in range(5): o.append(box(ch, .36, .012, .008, 0, -.565 + i * .028, .236 + i * .0082, bevel=.002))
    return o


def barber_mirror():
    """A wall mirror in a moulded frame over a marble shelf of bottles, mug, brush, razor, comb and strop; it stands on a cupboard."""
    w = walnut(); br = brass(); o = []; W = 1.0
    o.append(box(oak(), W, .34, .76, 0, 0, 0, bevel=.008, grain='z'))
    for x in (-.24, .24): raised(o, .44, .6, x, .08, -.17); o.append(lathe(br, [(0, -.014), (.014, -.006), (.012, .006), (0, .014)], 10, x - math.copysign(.16, x), -.2, .4, axis='y'))
    o.append(box(marble(), W + .08, .4, .04, 0, -.01, .76, bevel=.012, seg=2))
    o.append(box(mat('mirror_silver', '#dfe4e2', metal=1, rough=.02, grime=0, rough_var=0), .76, .01, .8, 0, .15, .98, bevel=.001))
    for z in (.91, 1.78): o.append(box(w, .9, .05, .075, 0, .145, z, bevel=.022, seg=2, grain='x'))
    for x in (-.42, .42): o.append(box(w, .075, .05, .8, x, .145, .98, bevel=.022, seg=2, grain='z'))
    o.append(box(w, .9, .03, .13, 0, .16, .8, bevel=.006))
    o.append(extrude(w, [(-.46, 0), (.46, 0), (.3, .07), (.1, .1), (0, .14), (-.1, .1), (-.3, .07)], .04, 'y', 0, .15, 1.855, bevel=.012))
    z = .8
    for x, y, h, col in ((-.4, .06, .2, '#2f6b4a'), (-.31, .08, .17, '#7a4a18'), (-.22, .05, .14, '#244a6e')):
        g = mat('tonic' + col, col, rough=.06, grime=.3)
        o.append(lathe(g, [(0, 0), (.033, 0), (.036, .01), (.036, h * .62), (.014, h * .76), (.011, h * .94), (.015, h * .96), (0, h * .96)], 14, x, y, z)); o.append(rod(br, .009, .03, x, y, z + h * .94, seg=8))
        o.append(box(mat('label', '#d8cbab', rough=.8, spots=.2, spot_color='#97804f'), .034, .004, h * .26, x, y - .035, z + h * .22))
    china = mat('china', '#e2ded0', rough=.12, grime=.5, grime_color='#4a3a24')
    o.append(lathe(china, [(0, 0), (.04, 0), (.045, .09), (.04, .09), (.035, .012), (0, .012)], 18, .04, -.02, z)); o.append(tube(china, [(.085, -.02, z + .07), (.108, -.02, z + .048), (.084, -.02, z + .022)], .008, 8, smooth_path=4))
    o.append(lathe(top(), [(0, 0), (.015, 0), (.013, .02), (.019, .045), (.012, .055), (0, .056)], 12, .16, 0, z)); o.append(lathe(mat('bristle', '#cbb68c', rough=.9, noise_bump=.9, noise_scale=300), [(.012, .054), (.024, .08), (.02, .095), (0, .1)], 12, .16, 0, z))
    o.append(box(steel(), .12, .006, .022, .28, -.1, z, bevel=.001, rot=Matrix.Rotation(.25, 3, 'Z'))); o.append(tube(mat('horn', '#2b1c12', rough=.25), [(.22, -.115, z + .008), (.3, -.13, z + .01), (.4, -.12, z + .008)], .008, 8, flat=.5))
    o.append(box(mat('comb', '#1c1512', rough=.3), .17, .014, .006, .32, .02, z))
    for i in range(20): o.append(box(mat('comb', '#1c1512', rough=.3), .003, .02, .004, .24 + i * .0084, .001, z))
    o.append(box(leather('#4a2a14', key='strop'), .055, .012, .5, .49, -.06, .3, bevel=.004)); o.append(tube(br, [(.49, -.06, .8), (.49, -.11, .775), (.49, -.075, .76)], .006, 6, smooth_path=3))
    o.append(cushion(cloth('towel', '#e0dbcb', key='towel'), .17, .22, .05, -.04, -.08, z, puff=.3, n=5))
    return o


ITEMS = {
    'bank_counter': dict(build=bank_counter, tris=4999, lod1=600, density=.85, label='Bank counter with brass grille', spots=[dict(verb='stand', at=[0, 0, .75], face=180), dict(verb='serve', at=[0, 0, -.65], face=0)]),
    'vault_door': dict(build=vault_frame, tris=3000, lod1=400, density=.75, label='Vault door', solid=True, parts=dict(door=dict(item='vault_door_leaf', at=[-.52, .08, .07], turn=dict(axis='y', deg=-100))), spots=[dict(verb='open', at=[.2, 0, .8], face=180)]),
    'vault_door_leaf': dict(build=vault_leaf, ground=False, tris=4999, lod1=500, density=.8, label='Vault door leaf', solid=False, partOf='vault_door'),
    'platen_press': dict(build=press, hero=True, tris=7000, lod1=650, density=1.0, label='Platen printing press', spots=[dict(verb='print', at=[0, 0, .7], face=180)]),
    'type_case': dict(build=type_case, hero=True, tris=6000, lod1=450, density=.95, label='Type case', spots=[dict(verb='stand', at=[0, 0, .65], face=180)]),
    'barber_chair': dict(build=barber_chair, tris=4999, lod1=550, density=1.0, label="Barber's chair", spots=[dict(verb='sit', at=[0, .62, .02], face=0), dict(verb='stand', at=[.55, 0, 0], face=270)]),
    'barber_mirror': dict(build=barber_mirror, tris=4999, lod1=500, density=1.0, label="Barber's mirror and shelf", spots=[dict(verb='stand', at=[0, 0, .6], face=180)]),
}
