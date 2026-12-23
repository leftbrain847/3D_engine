"""The tribunal room: the judge's bench and chair, witness stand, public bench, flag, law books, scales, gavel, the
clerk's desk, typewriter and filing cabinet. The flag's three bands are invented; papers carry no readable words."""
import math, random
from mathutils import Vector
from parts import *


def panelled(m, o, w, h, x, z, y, field=None):
    """A raised panel on a face at depth y that looks toward -y: four mouldings and a chamfered field."""
    t = .045
    for dz in (z, z + h - t): o.append(box(m, w, .022, t, x, y - .011, dz, bevel=.007, grain='x'))
    for dx in (x - w / 2 + t / 2, x + w / 2 - t / 2): o.append(box(m, t, .022, h - 2 * t, dx, y - .011, z + t, bevel=.007, grain='z'))
    o.append(box(field or m, w - 2 * t - .05, .018, h - 2 * t - .05, x, y - .006, z + t + .025, bevel=.008, grain='z'))


def dark(): return wood('walnut', color='#55301c', key='court_wood')
def deep(): return wood('mahogany', color='#5c2416', key='court_field')
def polished(): return wood('mahogany', color='#7a3a1e', key='court_polished', rough=.26, wear=.9, wear_color='#b98a55')


def turned(m, h, r, x, y, z=0, seg=9):
    """A turned leg or baluster: square-ish foot, swelling shaft, collar."""
    return lathe(m, [(0, 0), (r * .7, 0), (r * .85, .03 * h), (r * .55, .09 * h), (r, .16 * h), (r * .92, .32 * h), (r * .58, .66 * h), (r * .8, .7 * h), (r * .55, .74 * h), (r, .8 * h), (r, h), (0, h)], seg, x, y, z)


def judge_bench():
    """Three panelled sides, a moulded cornice and a sloped writing top; the judge sits behind."""
    w, f, br = dark(), deep(), metal('brass'); o = []; W, D, H = 2.3, .86, 1.22
    o.append(box(w, W + .1, D + .08, .11, 0, 0, 0, bevel=.012))
    o.append(box(w, W, .05, H - .17, 0, -D / 2 + .05, .11, bevel=.004, grain='z'))
    for s in (-1, 1): o.append(box(w, .05, D - .1, H - .17, s * (W / 2 - .03), .02, .11, bevel=.004, grain='z'))
    for x, wd in ((-.76, .62), (0, .76), (.76, .62)): panelled(w, o, wd, H - .34, x, .2, -D / 2 + .025, f)
    for x in (-1.11, -.41, .41, 1.11):
        o.append(box(w, .09, .05, H - .2, x, -D / 2 + .005, .11, bevel=.012, grain='z'))
        o.append(box(w, .11, .07, .09, x, -D / 2, H - .15, bevel=.014))
        o.append(lathe(br, [(0, 0), (.022, .002), (.018, .012), (0, .016)], 10, x, -D / 2 - .034, H - .105, axis='y'))
    o.append(box(w, W + .06, D + .02, .04, 0, 0, H - .065, bevel=.014)); o.append(box(polished(), W + .14, D + .1, .045, 0, 0, H - .025, bevel=.016, seg=2))
    o.append(box(w, W - .2, .05, .09, 0, -D / 2 + .1, H + .02, bevel=.012)); o.append(box(polished(), W - .14, .09, .025, 0, -D / 2 + .1, H + .11, bevel=.009))
    o.append(box(leather('#27402c'), .78, .44, .006, 0, .12, H + .02, bevel=.002))
    for s in (-1, 1): o.append(box(leather('#3a2014'), .07, .46, .012, s * .41, .12, H + .019, bevel=.004))
    o.append(box(w, W - .12, .32, .03, 0, D / 2 - .22, .76, bevel=.006))
    return o


def gavel():
    w, p, br = wood('walnut', color='#5a2f18', key='gavel_wood', rough=.3, bevel=.0015), polished(), metal('brass'); o = []
    o.append(lathe(w, [(0, 0), (.062, 0), (.066, .006), (.066, .014), (.056, .019), (.056, .027), (.05, .034), (0, .034)], 32))
    z = .034 + .031; head = [(0, -.058), (.022, -.058), (.028, -.052), (.028, -.04), (.022, -.035), (.031, -.022), (.031, .022), (.022, .035), (.028, .04), (.028, .052), (.022, .058), (0, .058)]
    o.append(lathe(w, head, 28, -.006, 0, z, axis='y'))
    for s in (-1, 1): o.append(lathe(br, [(.0312, -.004), (.0325, 0), (.0312, .004)], 24, -.006, s * .016, z, axis='y'))
    h = lathe(p, [(0, 0), (.011, 0), (.009, .03), (.0085, .09), (.012, .14), (.015, .175), (.012, .2), (.014, .212), (0, .216)], 16, 0, 0, 0, axis='x')
    move(h, ry=math.radians(14.5)); move(h, .02, 0, z); o.append(h)
    return o


def witness_stand():
    """A step up into a panelled box, open at the back, with a rail worn by hands and a small seat."""
    w, f, p = dark(), deep(), polished(); o = []; W, D = 1.0, .92
    o.append(box(w, W + .08, D + .08, .17, 0, 0, 0, bevel=.012)); o.append(box(wood('oak', color='#7b5530'), W - .08, D - .08, .012, 0, 0, .17, bevel=.003, grain='y'))
    o.append(box(w, .62, .24, .085, 0, D / 2 + .15, 0, bevel=.012))
    def side(wd, cx, cy, ang):
        q = [box(w, wd, .04, .86, 0, 0, .17, bevel=.004, grain='z')]; panelled(w, q, wd - .1, .68, 0, .26, -.02, f)
        q.append(box(w, wd + .01, .06, .04, 0, 0, 1.03, bevel=.012)); move(q, cx, cy, 0, rz=ang); o.extend(q)
    side(W - .06, 0, -D / 2 + .05, 0); side(D - .1, -W / 2 + .05, .02, -math.pi / 2); side(D - .1, W / 2 - .05, .02, math.pi / 2)
    o.append(tube(p, [(-W / 2 + .05, D / 2 - .03, 1.095), (-W / 2 + .05, -D / 2 + .05, 1.095), (W / 2 - .05, -D / 2 + .05, 1.095), (W / 2 - .05, D / 2 - .03, 1.095)], .034, 12, flat=.75))
    for x in (-W / 2 + .05, W / 2 - .05):
        for y in (-D / 2 + .05, D / 2 - .03):
            o.append(box(w, .085, .085, .92, x, y, .17, bevel=.014, grain='z')); o.append(lathe(p, [(0, 0), (.035, 0), (.04, .02), (.025, .045), (0, .055)], 12, x, y, 1.115 if y > 0 else 1.11))
    o.append(box(p, .56, .28, .04, 0, -.02, .6, bevel=.012))
    for x in (-.24, .24): o.append(box(w, .05, .22, .43, x, -.02, .17, bevel=.008, grain='z'))
    return o


def court_bench():
    """A public bench: shaped end boards, a plank seat hollowed by use and a slatted back."""
    w, p = wood('oak', color='#79492a', key='bench_oak'), wood('oak', color='#8d5a32', key='bench_seat', wear=.9, rough=.34); o = []; W = 2.1
    end = [(-.27, 0), (-.17, 0), (-.13, .07), (.13, .07), (.19, 0), (.31, 0), (.27, .42), (.33, .9), (.32, .95), (.26, .97), (.21, .93), (.17, .66), (.13, .5), (-.2, .66), (-.27, .65), (-.29, .6), (-.25, .56), (-.25, .1)]
    for x in (-W / 2 + .03, 0, W / 2 - .03): o.append(extrude(w, end, .055 if x else .04, 'x', x, 0, 0, bevel=.008, grain='z'))
    for x in (-W / 2 + .03, W / 2 - .03): o.append(box(p, .09, .09, .035, x, -.22, .652, bevel=.014))
    for i, y in enumerate((-.2, -.055, .09)): o.append(box(p, W - .02, .14, .038, 0, y, .42 - (.006 if i == 1 else 0), bevel=.009, grain='x'))
    o.append(box(w, W - .05, .03, .07, 0, -.21, .35, bevel=.006))
    tilt = Matrix.Rotation(-math.radians(8), 3, 'X')
    for z, y, h in ((.53, .165, .09), (.66, .183, .09), (.84, .215, .12)): o.append(box(p if h > .1 else w, W - .02, .028, h, 0, y, z, bevel=.008, grain='x', rot=tilt))
    o.append(box(w, W - .06, .03, .08, 0, 0, .1, bevel=.006))
    return o


def flag_stand():
    """A brass-tipped pole in a weighted stand, its cloth hanging in folds. Three invented bands: petrol blue, ochre, plum."""
    br, p, w = metal('brass'), wood('mahogany', color='#4c2014', key='pole'), dark(); o = []
    o.append(lathe(w, [(0, 0), (.19, 0), (.2, .025), (.17, .045), (.12, .055), (.11, .085), (.06, .1), (.045, .16), (0, .16)], 28))
    o.append(lathe(br, [(.047, .15), (.038, .17), (.036, .21), (.024, .22)], 16))
    o.append(rod(p, .019, 2.12, 0, 0, .14, seg=12))
    o.append(lathe(br, [(0, 0), (.024, 0), (.028, .02), (.012, .04), (.035, .075), (.03, .11), (.008, .14), (.004, .2), (0, .215)], 16, 0, 0, 2.25))
    bands = [cloth('cotton', c, key='flag' + c, grime=.45, bump=.3, rough=.72) for c in ('#1f4750', '#a8772c', '#4c2038')]

    def drape(u, v):  # u: out from the pole, v: down the hoist
        k = min(1, u * 2.2); fold = math.sin(u * 17 + v * 2.2) * .055 * k * (1 - .35 * v) + math.sin(u * 31 - v * 6) * .012 * k
        x = .022 + .36 * math.sin(u * math.pi * .62) * (1 - .28 * v) + .025 * math.sin(v * 7 + u * 9) * k
        z = 2.21 - v * .92 * (1 - .28 * u) - u ** 1.15 * .86 - .03 * math.sin(u * 17 + v * 2.2) * k
        return (x, fold - .004, z)
    g = grid(bands[0], 1, 1, 28, 12, drape, thick=.004)
    g.data.materials.append(bands[1]); g.data.materials.append(bands[2])
    n = 28 * 12  # solidify repeats the faces for the back, in the same order; the rim comes last
    for q in g.data.polygons: q.material_index = (q.index % n) // 28 // 4 if q.index < 2 * n else 1
    o.append(g)
    for z in (2.2, 1.3): o.append(lathe(br, [(.0205, -.012), (.025, 0), (.0205, .012)], 12, 0, 0, z))
    o.append(tube(br, [(.02, 0, 2.23), (.07, -.02, 2.16), (.09, -.03, 1.93), (.08, -.04, 1.82)], .004, 5, smooth_path=3))
    o.append(lathe(br, [(0, -.07), (.022, -.065), (.016, -.02), (.01, 0), (0, .008)], 10, .08, -.04, 1.82))
    return o


def law_books():
    """A shelf row of bound volumes, gilt bands, the last one leaning."""
    rnd = random.Random(8); o = []; gold = metal('gold', key='gilt', wear=.4); paper = mat('pages', '#c9b98f', rough=.85, spots=.1, spot_color='#8a6d45', noise_bump=.6, noise_scale=500, grime=.5)
    cols = ['#5b2317', '#22382a', '#6d4a26', '#2a1c18', '#4a1a1c', '#1f2a40']

    def book(t, h, d, col, label):
        L = leather(col, scale=5, bevel=.002); q = []
        for s in (-1, 1): q.append(box(L, .0045, d - .006, h, s * (t / 2 - .0023), .003, 0))
        arc = [(-t / 2, -d / 2 + .012)] + [(t / 2 * math.sin(a), -d / 2 + .012 - .014 * math.cos(a)) for a in (-math.pi / 2 + math.pi * i / 5 for i in range(1, 5))] + [(t / 2, -d / 2 + .012)]
        q.append(extrude(L, arc, h, 'z', 0, 0, h / 2))
        q.append(box(paper, t - .009, d - .022, h - .012, 0, .002, .006))
        for z, hh in ((.035, .005), (h - .045, .005), (h - .065, .003)):
            q.append(tube(gold, [(t / 2 * 1.03 * math.sin(a), -d / 2 + .012 - .0148 * math.cos(a), z) for a in (-math.pi / 2 + math.pi * i / 5 for i in range(6))], hh / 2, 4, cap=False, flat=2.0))
        q.append(extrude(leather(label, scale=8), [(t / 2 * 1.02 * math.sin(a), -d / 2 + .012 - .0145 * math.cos(a)) for a in (-1.2 + 2.4 * i / 5 for i in range(6))] + [(0, -d / 2 + .012)], .042, 'z', 0, 0, h - .105))
        return q
    x = -.27
    for i in range(10):
        t, h, d = rnd.uniform(.036, .058), rnd.uniform(.25, .3), rnd.uniform(.17, .2)
        col = cols[(i * 5 // 2) % len(cols)] if i not in (2, 3, 4) else '#5b2317'
        if i in (2, 3, 4): h, t, d = .285, .048, .19
        q = book(t, h, d, col, '#2a1c18' if col != '#2a1c18' else '#5b2317'); move(q, x + t / 2, rnd.uniform(-.006, .006), 0); o.extend(q); x += t + .0015
    q = book(.045, .27, .18, cols[1], '#5b2317'); move(q, .0225, 0, 0); move(q, ry=math.radians(-17)); move(q, x + .002, 0, .0136); o.extend(q)
    br = metal('brass')
    for bx, s in ((-.278, 1), (x + .092, -1)):
        o.append(box(br, .006, .13, .16, bx, 0, 0, bevel=.002)); o.append(box(br, .08, .13, .004, bx + s * .04, 0, 0, bevel=.0012)); o.append(lathe(br, [(0, 0), (.013, .006), (.01, .022), (0, .026)], 10, bx, 0, .16))
    return o


def scales():
    """A brass beam balance: column, pointer, two pans on chains, a stack of weights on the base."""
    br, w, st = metal('brass'), dark(), metal('cast'); o = []
    o.append(box(w, .5, .2, .045, 0, 0, 0, bevel=.012, seg=2))
    o.append(lathe(br, [(0, 0), (.07, 0), (.066, .014), (.03, .026), (.018, .05), (.013, .09), (.011, .4), (.019, .42), (.013, .44), (.008, .47), (0, .47)], 20, 0, 0, .045))
    o.append(lathe(br, [(0, 0), (.02, .012), (.008, .035), (.012, .055), (0, .075)], 12, 0, 0, .51))
    zb = .48; o.append(tube(br, [(-.23, 0, zb - .006), (-.11, 0, zb + .004), (0, 0, zb + .02), (.11, 0, zb + .004), (.23, 0, zb - .006)], .008, 8, radii=[.0055, .008, .012, .008, .0055], smooth_path=3))
    o.append(tube(br, [(0, -.018, zb), (0, -.018, zb - .17)], .0028, 5, radii=[.004, .001]))
    o.append(extrude(br, [(-.045, 0), (.045, 0), (.032, .016), (0, .022), (-.032, .016)], .003, 'y', 0, -.014, zb - .2))
    for s in (-1, 1):
        x = s * .225
        o.append(tube(br, [(x + .008 * math.cos(a), 0, zb - .012 + .008 * math.sin(a)) for a in (i * math.pi / 5 for i in range(10))], .0022, 5, closed=True))
        for a in (math.pi / 2, math.pi * 7 / 6, math.pi * 11 / 6):
            o.append(tube(br, [(x, 0, zb - .02), (x + .082 * math.cos(a), .082 * math.sin(a), .2)], .0018, 4))
        o.append(lathe(br, [(0, 0), (.04, .002), (.07, .011), (.088, .024), (.092, .027), (.089, .029), (.07, .018), (.04, .008), (0, .006)], 22, x, 0, .175))
    for i, (r, x) in enumerate(((.026, .14), (.021, .2), (.016, -.19), (.013, -.15))):
        o.append(lathe(br if i < 2 else st, [(0, 0), (r, 0), (r, r * 1.3), (r * .8, r * 1.45), (r * .3, r * 1.5), (r * .32, r * 1.9), (r * .5, r * 2.05), (0, r * 2.15)], 14, x, -.055, .045))
    return o


def typewriter():
    """A black upright typewriter: four banks of round keys, type basket, platen with a sheet in it."""
    body, ni, rub, cap = paint('#161514', over='#6b625a', chips=.35, rough=.24, key='tw_black', noise_bump=0), metal('nickel'), mat('rubber', '#1b1a19', rough=.62, grime=.5), mat('keycap', '#d9cfae', rough=.3, grime=.7, spots=.1, spot_color='#8a7650')
    o = []
    side = [(-.158, .022), (.165, .022), (.17, .14), (.12, .165), (.04, .14), (-.085, .062), (-.158, .04)]
    for s in (-1, 1): o.append(extrude(body, side, .035, 'x', s * .145, 0, 0, bevel=.007, seg=2))
    o.append(box(body, .3, .31, .02, 0, .008, .018, bevel=.004)); o.append(box(body, .27, .03, .085, 0, .15, .045, bevel=.006))
    o.append(box(body, .26, .05, .018, 0, .06, .128, bevel=.005)); o.append(box(metal('gold', key='tw_gilt'), .09, .001, .006, 0, .0345, .134))
    for r in range(4):
        n = 11 - (r % 2); y, z = -.14 + r * .033, .048 + r * .019
        for i in range(n):
            x = (i - (n - 1) / 2) * .0235 + (r - 1.5) * .004
            o.append(lathe(ni, [(.008, 0), (.0103, .001), (.0103, .0058), (.0082, .0064)], 8, x, y, z)); o.append(lathe(cap, [(.0082, .0064), (.0068, .0082), (0, .0085)], 8, x, y, z))
            if r == 0: o.append(tube(ni, [(x, y, z), (x, y + .03, z - .02)], .0017, 3, cap=False))
    o.append(box(rub, .17, .016, .01, 0, -.172, .032, bevel=.004))
    for s in (-1, 1): o.append(tube(ni, [(s * .06, -.172, .036), (s * .09, -.1, .03)], .003, 4))
    for i in range(23):
        a = math.radians(-66 + i * 6); o.append(tube(ni, [(.028 * math.sin(a), .035 - .012 * math.cos(a), .108), (.09 * math.sin(a), .035 - .055 * math.cos(a), .098)], .0016, 3, cap=False))
    for s in (-1, 1):
        o.append(lathe(body, [(0, 0), (.036, 0), (.038, .008), (.03, .012), (0, .012)], 18, s * .09, .075, .138)); o.append(rod(ni, .007, .012, s * .09, .075, .148, seg=8))
    zc = .2
    o.append(box(body, .36, .045, .018, .012, .135, .162, bevel=.005))
    o.append(rod(rub, .026, .31, -.143, .13, zc, axis='x', seg=14))
    for x in (-.158, .167): o.append(box(body, .016, .06, .062, x, .134, .172, bevel=.006))
    for x, l in ((-.188, .022), (.175, .022)): o.append(rod(ni, .024, l, x, .13, zc, axis='x', seg=16))
    o.append(tube(ni, [(-.17, .11, .2), (-.19, .07, .225), (-.2, .035, .235)], .004, 6, smooth_path=3))
    o.append(tube(ni, [(-.14, .098, .212), (.15, .098, .212)], .0028, 5))
    for x in (-.07, .08): o.append(rod(rub, .0065, .018, x, .098, .212, axis='x', seg=8))
    paper = mat('typing_paper', '#e4dcc4', rough=.8, grime=.15, spots=.05)
    ink = mat('typed', '#4a453c', rough=.8, grime=0)

    def sheet(u, v):
        z = zc + .02 + v * .15; return ((u - .5) * .22, .156 + .006 * v + .03 * v * v, z)
    o.append(grid(paper, 1, 1, 8, 10, sheet, thick=.0006))
    rnd = random.Random(4)
    for k in range(9):
        v = .88 - k * .085; x = .1
        while x < .9 - (.3 if k % 4 == 3 else 0):
            l = rnd.uniform(.03, .11); a, b = sheet(x, v), sheet(min(.92, x + l), v); o.append(box(ink, b[0] - a[0], .0008, .0028, (a[0] + b[0]) / 2, a[1] - .0012, a[2])); x += l + .025
    for x in (-.125, .125):
        for y in (-.06, .15): o.append(rod(rub, .014, .025, x, y, 0, seg=7))
    return o


def filing_cabinet():
    """Four oak drawers in a framed case, brass card holders and cup pulls darkened where hands go."""
    w, f, br = wood('oak', color='#8a5a30', key='file_oak'), wood('oak', color='#996636', key='file_front', wear=.75), metal('brass'); o = []
    card = mat('card', '#d8cfb4', rough=.7, spots=.3, spot_color='#8c7750')
    W, D, H = .5, .66, 1.38
    for s in (-1, 1):
        o.append(box(w, .022, D - .03, H - .09, s * (W / 2 - .011), .012, .06, bevel=.004, grain='z'))
        panelled_side = [box(w, D - .14, .008, .025, 0, 0, z, bevel=.003) for z in (.13, H - .14)] + [box(w, .025, .008, H - .29, x, 0, .13, bevel=.003) for x in (-D / 2 + .08, D / 2 - .08)]
        move(panelled_side, s * (W / 2 + .003), .012, 0, rz=math.pi / 2); o.extend(panelled_side)
    o.append(box(w, W - .04, .02, H - .09, 0, D / 2 - .02, .06, grain='z'))
    o.append(box(w, W + .01, D + .01, .06, 0, 0, 0, bevel=.008)); o.append(box(w, W + .04, D + .04, .03, 0, 0, H - .03, bevel=.01, seg=2))
    dh = (H - .1) / 4
    for i in range(4):
        z = .065 + i * dh
        o.append(box(w, W - .04, .025, .014, 0, -D / 2 + .025, z - .006))
        o.append(box(f, W - .055, .024, dh - .018, 0, -D / 2 + .012, z + .01, bevel=.006, grain='x'))
        y = -D / 2 - .002
        o.append(box(br, .1, .004, .052, 0, y, z + dh * .58, bevel=.001)); o.append(box(card, .078, .002, .034, 0, y - .0028, z + dh * .58 + .009))
        o.append(tube(br, [(-.055, y, z + dh * .34), (-.035, y - .03, z + dh * .34), (.035, y - .03, z + dh * .34), (.055, y, z + dh * .34)], .008, 8, smooth_path=3, flat=.8))
        o.append(rod(br, .008, .006, 0, y - .006, z + dh * .84, axis='y', seg=10))
    return o


def clerk_desk():
    """A plain writing desk with a drawer pedestal, turned legs, a leather pad, inkwell, pen and papers."""
    w, p, br, lt = wood('oak', color='#7c4f2a', key='desk_oak'), wood('oak', color='#8b5a30', key='desk_top', wear=.85, rough=.36), metal('brass'), leather('#27402c')
    paper = mat('desk_paper', '#ddd3b8', rough=.8, spots=.15, spot_color='#9a8258', grime=.2); ink = mat('ink', '#141319', rough=.2, grime=.2)
    o = []; W, D, H = 1.25, .68, .77
    o.append(box(p, W, D, .038, 0, 0, H - .038, bevel=.01, seg=2, grain='x'))
    o.append(box(w, .38, D - .07, .5, W / 2 - .23, 0, .2, bevel=.006, grain='z'))
    for i in range(3):
        z = .215 + i * .163
        o.append(box(p, .33, .018, .14, W / 2 - .23, -D / 2 + .03, z, bevel=.005, grain='x'))
        o.append(lathe(br, [(0, 0), (.008, .004), (.007, .012), (.017, .022), (.013, .03), (0, .032)], 12, W / 2 - .23, -D / 2 + .022 - 0, z + .07, axis='y'))
        q = o[-1]; q.data.transform(Matrix.Translation((0, -D / 2 + .022, 0)) @ Matrix.Scale(-1, 4, (0, 1, 0)) @ Matrix.Translation((0, D / 2 - .022, 0))); q.data.flip_normals()
    for x in (-W / 2 + .06, W / 2 - .39, W / 2 - .07):
        for y in (-D / 2 + .06, D / 2 - .06):
            if x == W / 2 - .39: o.append(turned(w, .2, .028, x + .02, y))
            elif x > 0: o.append(turned(w, .2, .028, x, y))
            else: o.append(turned(w, H - .14, .033, x, y)); o.append(box(w, .062, .062, .11, x, y, H - .145, bevel=.006, grain='z'))
    o.append(box(w, W - .55, .022, .09, -.2, D / 2 - .06, H - .128, bevel=.003))
    o.append(box(w, .022, D - .16, .09, -W / 2 + .06, 0, H - .128, bevel=.003))
    o.append(box(w, W - .55, .022, .08, -.2, -D / 2 + .05, H - .118, bevel=.003))
    o.append(lathe(br, [(0, 0), (.014, .004), (.012, .016), (0, .018)], 10, -.2, -D / 2 + .022, H - .08, axis='y'))
    o.append(box(lt, .56, .4, .006, -.12, -.06, H, bevel=.002))
    for k, (x, y, a) in enumerate(((-.14, -.05, .03), (-.12, -.04, -.06), (.35, .06, .2))):
        q = [box(paper, .2, .28, .0016, 0, 0, H + .0065 + k * .0017)]
        if k == 1:
            rnd = random.Random(2)
            for j in range(11):
                xx = -.08
                while xx < .07: l = rnd.uniform(.012, .04); q.append(box(mat('script', '#4a4238', rough=.8, grime=0), l, .0025, .0005, xx + l / 2, .1 - j * .019, H + .0065 + k * .0017 + .0016)); xx += l + .008
        move(q, x, y, 0, rz=a) if False else [m.data.transform(Matrix.Translation((x, y, 0)) @ Matrix.Rotation(a, 4, 'Z')) for m in q]; o.extend(q)
    o.append(box(w, .2, .1, .02, -.42, .2, H, bevel=.006))
    for x in (-.47, -.37):
        o.append(lathe(br, [(.028, 0), (.03, .006), (.026, .012)], 14, x, .2, H + .02)); o.append(lathe(mat('well_glass', '#2a3638', rough=.08, grime=.3), [(0, 0), (.025, 0), (.026, .032), (.015, .04), (.013, .046), (0, .046)], 14, x, .2, H + .022)); o.append(rod(br, .012, .012, x, .2, H + .066, seg=12))
    o.append(tube(mat('pen', '#2b1810', rough=.25), [(.06, -.2, H + .014), (.2, -.14, H + .012)], .005, 8, radii=[.0028, .0055])); o.append(tube(br, [(.04, -.2086, H + .013), (.06, -.2, H + .014)], .003, 6, radii=[.0006, .0028]))
    for i in range(3): o.append(box(leather(('#5b2317', '#22382a', '#6d4a26')[i], scale=5), .2 - i * .012, .26 - i * .01, .034, .36, .08, H + .011 + i * .035, bevel=.006))
    return o


def judge_chair():
    """A high carved-crest armchair with a tufted leather back and seat, brass nails, arm ends rubbed pale."""
    w, p, lt, br = dark(), polished(), leather('#5e2016', wear=.7, key='judge_leather'), metal('brass', key='nail'); o = []
    for x in (-.29, .29):
        o.append(turned(w, .44, .036, x, -.25)); o.append(box(w, .065, .065, .12, x, -.25, .42, bevel=.008, grain='z'))
        o.append(tube(w, [(x, .31, 0), (x, .24, .2), (x, .23, .46), (x, .28, .95), (x, .31, 1.42)], .034, 8, smooth_path=3))
        o.append(lathe(p, [(0, 0), (.042, 0), (.03, .025), (.045, .065), (.025, .1), (0, .115)], 14, x, .31, 1.41))
        o.append(turned(w, .2, .026, x, -.21, .52))
        o.append(tube(p, [(x, .25, .72), (x, .02, .715), (x, -.19, .73), (x, -.26, .735), (x, -.3, .71)], .034, 10, smooth_path=3, flat=.6, radii=[.028, .032, .04, .044, .03]))
        o.append(box(w, .025, .46, .03, x, 0, .13, bevel=.006))
    o.append(box(w, .58, .025, .03, 0, 0, .13, bevel=.006))
    o.append(box(w, .66, .57, .08, 0, -.005, .43, bevel=.012, seg=2))
    o.append(cushion(lt, .58, .5, .085, 0, -.025, .5, puff=.45, n=5, sag=.012))
    q = [box(w, .56, .04, .1, 0, .255, .62, bevel=.01), box(w, .56, .045, .09, 0, .298, 1.24, bevel=.012)]
    crest = [(-.29, 0), (.29, 0), (.29, .04), (.2, .06), (.14, .045), (.09, .1), (.04, .14), (0, .165), (-.04, .14), (-.09, .1), (-.14, .045), (-.2, .06), (-.29, .04)]
    q.append(extrude(w, crest, .04, 'y', 0, .305, 1.325, bevel=.01)); q.append(lathe(br, [(0, -.01), (.03, -.004), (.026, .006), (0, .014)], 14, 0, .276, 1.405, axis='y'))
    o.extend(q)
    back = cushion(lt, .46, .56, .075, 0, 0, 0, puff=.5, n=5, square=5)
    back.data.transform(Matrix.Translation((0, .275, .985)) @ Matrix.Rotation(math.radians(86), 4, 'X') @ Matrix.Translation((0, 0, -.037))); o.append(back)
    nail = [(0, 0), (.009, .001), (.006, .006), (0, .008)]
    for i in range(11):
        x = -.265 + i * .053; o.append(lathe(br, nail, 6, x, -.292, .475, axis='y')); o[-1].data.transform(Matrix.Translation((0, -.292, 0)) @ Matrix.Scale(-1, 4, (0, 1, 0)) @ Matrix.Translation((0, .292, 0))); o[-1].data.flip_normals()
    return o


ITEMS = {
    'judge_bench': dict(lod1=440, build=judge_bench, tris=4900, density=.9, label="Judge's bench", spots=[dict(verb='sit', at=[0, 0, -.62], face=0)]),
    'gavel_block': dict(lod1=340, build=gavel, tris=3000, density=.9, label='Gavel and block', solid=False),
    'witness_stand': dict(lod1=440, build=witness_stand, tris=4900, density=1.0, label='Witness stand', spots=[dict(verb='sit', at=[0, .64, 0], face=0), dict(verb='stand', at=[0, .18, .2], face=0)]),
    'courtroom_bench': dict(build=court_bench, tris=3000, density=1.0, label='Courtroom bench', spots=[dict(verb='sit', at=[x, .46, .02], face=0) for x in (-.65, 0, .65)]),
    'flag_on_stand': dict(lod1=440, build=flag_stand, tris=4900, density=1.0, label='Flag on a stand'),
    'law_books': dict(lod1=440, build=law_books, tris=4900, density=1.0, label='Row of law books', solid=False),
    'brass_scales': dict(lod1=440, build=scales, tris=4900, density=1.0, label='Brass scales', solid=False),
    'office_typewriter': dict(lod1=440, build=typewriter, tris=6600, density=1.1, label='Typewriter', solid=False, hero=True),
    'filing_cabinet': dict(lod1=420, build=filing_cabinet, tris=3000, density=1.0, label='Wooden filing cabinet', spots=[dict(verb='open', at=[0, 0, .75], face=180)]),
    'clerk_desk': dict(lod1=440, build=clerk_desk, tris=4900, density=1.0, label="Clerk's desk", spots=[dict(verb='sit', at=[-.2, .46, .55], face=180), dict(verb='open', at=[.4, 0, .7], face=180)]),
    'judge_chair': dict(lod1=440, build=judge_chair, tris=4900, density=1.0, label="Judge's chair", spots=[dict(verb='sit', at=[0, .56, .03], face=0)]),
}
