"""The officers' dining room: the long table under its linen, a carved high-backed chair, the sideboard and the
chandelier."""
import math, random
import bmesh
from mathutils import Vector
from parts import *
from bake import ph_model

PI = math.pi


def front(m, prof, x, y, z, seg=8):
    o = lathe(m, prof, seg); move(o, rx=PI / 2); return move(o, x, y, z)


def nail(m, x, y, z, rz=0.0, up=False, r=.008):
    """A domed brass upholstery nail facing out (or up)."""
    o = lathe(m, [(r, 0), (r * .7, r * .45), (0, r * .6)], 6, smooth=80)
    if not up: move(o, rx=PI / 2); move(o, rz=rz)
    return move(o, x, y, z)


def dining_table():
    mah = wood('mahogany', wear=.25); br = metal('brass'); o = []; L, W, H = 4.0, 1.34, .765
    lin = cloth('linen', '#e8e3d4', bump=.45, grime=.25, grime_color='#8a7656', scale=7, bevel=0)
    red = cloth('velvet', '#6e1a20', bump=.5, grime=.3); gold = cloth('linen', '#b08a3c', key='goldthread', scale=14, rough=.5)
    for x in (-1.35, 0, 1.35):  # three turned pedestals, each on four swept feet with brass toes
        o.append(lathe(mah, [(0, .17), (.1, .17), (.115, .2), (.085, .24), (.125, .3), (.13, .37), (.075, .47), (.055, .54), (.06, .6), (.09, .63), (.07, .66), (.1, .68), (.1, .705), (0, .705)], 24, x, 0, 0))
        o.append(box(mah, .5, .7, .045, x, 0, .68, bevel=.008, grain='y'))
        for k in range(4):
            a = PI / 4 + k * PI / 2; c, s = math.cos(a), math.sin(a)
            pts = [(x + c * r, s * r, z) for r, z in ((.07, .23), (.17, .24), (.27, .16), (.36, .075), (.45, .04), (.5, .045))]
            o.append(tube(mah, pts, .04, 8, smooth_path=4, radii=[.055, .046, .036, .03, .028, .03], flat=1.0))
            o.append(lathe(br, [(0, 0), (.032, 0), (.037, .014), (.03, .034), (0, .04)], 10, x + c * .505, s * .505, .008))
            o.append(rod(metal('cast'), .016, .018, x + c * .505, s * .505, 0, seg=8))
    o.append(box(mah, L - .1, W - .1, .045, 0, 0, H - .045, bevel=.008, grain='x'))
    # the cloth: a flat top, then a skirt that hangs in folds, deeper at the corners
    r = .07; a, b = L / 2 - .03, W / 2 - .03
    def outline(t):  # t in 0..1 round the rounded rectangle: point and outward normal
        sides = [2 * (a - r), PI * r / 2, 2 * (b - r), PI * r / 2] * 2; total = sum(sides); d = t * total
        for k, l in enumerate(sides):
            if d <= l or k == 7: break
            d -= l
        f = d / l
        if k == 0: return (-(a - r) + 2 * (a - r) * f, -b), (0, -1)
        if k == 2: return (a, -(b - r) + 2 * (b - r) * f), (1, 0)
        if k == 4: return ((a - r) - 2 * (a - r) * f, b), (0, 1)
        if k == 6: return (-a, (b - r) - 2 * (b - r) * f), (-1, 0)
        cx, cy, a0 = {1: (a - r, -(b - r), -PI / 2), 3: (a - r, b - r, 0), 5: (-(a - r), b - r, PI / 2), 7: (-(a - r), -(b - r), PI)}[k]
        q = a0 + f * PI / 2; return (cx + r * math.cos(q), cy + r * math.sin(q)), (math.cos(q), math.sin(q))
    def skirt(u, v):
        (x, y), (nx, ny) = outline(u % 1.0)
        corner = max(0, 1 - math.hypot(abs(x) - a, abs(y) - b) / .3)
        fold = math.sin(u * 2 * PI * 34 + 1.4 * math.sin(u * 2 * PI * 9)); deep = v ** 1.4
        out = .006 + .012 * math.sin(min(v * 3, 1) * PI / 2) + deep * (.032 * fold + .012 * math.sin(u * 2 * PI * 13 + 2) + .045 * corner)
        drop = .29 + .1 * corner + .012 * math.sin(u * 2 * PI * 7)
        return (x + nx * out, y + ny * out, H + .006 - drop * v - .008 * (1 - math.cos(min(v * 5, 1) * PI / 2)) * 0)
    o.append(grid(lin, 1, 1, 230, 5, skirt, thick=.004))
    top = [outline(i / 120)[0] for i in range(120)]
    o.append(extrude(lin, [(x + .006 * (x / a), y + .006 * (y / b)) for x, y in top], .006, 'z', 0, 0, H + .005, bevel=.002))
    hem = [skirt(i / 230, .9) for i in range(230)]
    o.append(tube(lin, hem, .0035, 3, closed=True))
    # a velvet runner with gold braid, hanging over both ends, with tassels
    def run(y0, y1, m, lift):
        e = a + .075
        def f(u, v):
            s = u * (2 * e + .5) - (e + .25); q = abs(s) - (a - .02)
            if q <= 0: x, z = s, H + .009 + lift
            else:
                k = min(q / .1, 1); x = math.copysign(a - .02 + .1 * math.sin(k * PI / 2) + max(0, q - .1) * .06, s); z = H + .009 + lift - .07 * (1 - math.cos(k * PI / 2)) - max(0, q - .1)
            y = y0 + (y1 - y0) * v
            return (x, y, z + (.002 * math.sin(s * 11) if q <= 0 else 0))
        return grid(m, 1, 1, 70, 2 if y1 - y0 > .1 else 1, f, thick=.004)
    o.append(run(-.19, .19, red, .006))
    for y in (-.165, .14): o.append(run(y, y + .025, gold, .0085))
    for sx in (-1, 1):
        for i in range(9):
            y = -.17 + i * .0425; x = sx * (a + .098); z = H + .015 - .07 - .15
            o.append(lathe(gold, [(.001, -.06), (.012, -.055), (.007, -.02), (.009, -.01), (.004, 0), (.001, .012)], 6, x, y, z))
    return o


def dining_chair():
    mah = wood('mahogany', wear=.25); red = leather('#6e1c17', key='red_leather', rough=.45, wear=.2, wear_color='#8a4632', contrast=.45, grime=.5); br = metal('brass'); o = []
    W, D, sh = .52, .5, .47; f = -D / 2
    leg = [(0, 0), (.02, 0), (.026, .016), (.018, .035), (.015, .05), (.023, .065), (.02, .08), (.025, .16), (.031, .28), (.02, .31), (.033, .325), (.021, .34), (.031, .355), (0, .355)]
    for sx in (-1, 1):
        x = sx * (W / 2 - .035)
        o.append(lathe(mah, leg, 14, x, f + .04, 0)); o.append(box(mah, .062, .062, .09, x, f + .04, .352, bevel=.004, grain='z'))
        o.append(front(br, [(.014, 0), (.011, .004), (.005, .006), (0, .007)], x, f + .008, .397, 8))
        # back leg running up into the raked post
        xb = sx * (W / 2 - .04)
        o.append(tube(mah, [(xb, D / 2 + .045, .012), (xb, D / 2 - .025, .24), (xb, D / 2 - .045, .46), (xb, D / 2 - .03, .7), (xb, D / 2 + .02, .97), (xb, D / 2 + .055, 1.13)], .03, 8, smooth_path=4, radii=[.022, .029, .033, .029, .027, .025]))
        o.append(lathe(mah, [(0, 0), (.028, 0), (.033, .012), (.016, .025), (.029, .05), (.018, .072), (.006, .085), (0, .1)], 12, xb, D / 2 + .056, 1.125))
        o.append(box(mah, .028, D - .11, .03, sx * (W / 2 - .038), 0, .16, bevel=.008, grain='y'))
    o.append(box(mah, W - .09, .028, .03, 0, 0, .16, bevel=.008, grain='x'))
    # seat rails and the stuffed seat with its row of nails
    for y in (f + .035, D / 2 - .055): o.append(box(mah, W - .09, .03, .065, 0, y, .375, bevel=.006, grain='x'))
    for sx in (-1, 1): o.append(box(mah, .03, D - .1, .065, sx * (W / 2 - .035), 0, .375, bevel=.006, grain='y'))
    o.append(box(mah, W, D - .02, .022, 0, -.008, .436, bevel=.007, seg=2, grain='x'))
    o.append(cushion(red, W - .03, D - .05, .075, 0, -.01, .452, puff=.55, n=8, sag=.008, square=5))
    for i in range(17): o.append(nail(br, -W / 2 + .035 + i * (W - .07) / 16, -D / 2 + .012, .466))
    for sx in (-1, 1):
        for i in range(14): o.append(nail(br, sx * (W / 2 - .017), -D / 2 + .045 + i * (D - .12) / 13, .466, rz=sx * PI / 2))
    # the back: lower rail, padded panel in a frame, carved and pierced crest
    def yb(z): return D / 2 - .045 + max(0, z - .55) * .17
    back = []
    back.append(box(mah, W - .12, .03, .05, 0, 0, .6, bevel=.008, grain='x'))
    back.append(box(mah, W - .14, .03, .035, 0, 0, .985, bevel=.008, grain='x'))
    for sx in (-1, 1): back.append(box(mah, .035, .028, .35, sx * .165, 0, .64, bevel=.006, grain='z'))
    pad = cushion(red, .31, .345, .045, 0, 0, 0, puff=.6, n=8, square=5); move(pad, z=-.022); move(pad, rx=PI / 2); move(pad, 0, -.008, .815); back.append(pad)
    for i in range(12):
        z = .655 + i * .029
        for sx in (-1, 1): back.append(nail(br, sx * .148, -.028, z))
    for i in range(1, 10):
        x = -.148 + i * .0296
        for z in (.652, .976): back.append(nail(br, x, -.028, z))
    crest = [(-.21, 1.015), (.21, 1.015), (.215, 1.06), (.19, 1.085), (.15, 1.075), (.13, 1.1), (.085, 1.11), (.06, 1.15), (.028, 1.165), (0, 1.195), (-.028, 1.165), (-.06, 1.15), (-.085, 1.11), (-.13, 1.1), (-.15, 1.075), (-.19, 1.085), (-.215, 1.06)]
    holes = [[(sx * (.085 + .038 * math.cos(2 * PI * i / 12)), 1.062 + .022 * math.sin(2 * PI * i / 12)) for i in range(12)] for sx in (-1, 1)]
    back.append(extrude(mah, crest, .028, 'y', 0, 0, 0, bevel=.006, holes=holes, grain='x'))
    for sx in (-1, 1):  # carved scrolls, raised
        back.append(tube(mah, [(sx * (.19 - .03 * math.cos(q) * (1 - q / 12)), -.017, 1.05 + .026 * math.sin(q) * (1 - q / 12)) for q in (i * .55 for i in range(15))], .007, 5, radii=[.008 - .0004 * i for i in range(15)]))
        back.append(tube(mah, [(sx * .14, -.016, 1.03), (sx * .075, -.018, 1.035), (sx * .04, -.018, 1.085), (sx * .012, -.018, 1.13)], .008, 5, smooth_path=4, radii=[.004, .009, .007, .003]))
    for k in range(7):  # a fan shell at the top
        q = PI * (k + .5) / 7
        back.append(tube(mah, [(0, -.015, 1.085), (.052 * math.cos(q), -.021, 1.085 + .068 * math.sin(q))], .007, 5, radii=[.003, .01]))
    back.append(front(br, [(.014, 0), (.011, .006), (0, .009)], 0, -.02, 1.085, 10))
    for q in back:
        for v in q.data.vertices: v.co.y += yb(v.co.z)
    o += back
    return o


def knob(m, x, y, z, r=.024):
    o = lathe(m, [(r * .55, 0), (r * .6, .004), (r * .32, .009), (r * .3, .016), (r * .9, .022), (r, .028), (r * .75, .035), (0, .038)], 14); move(o, rx=PI / 2); return move(o, x, y, z)


def panel_door(o, m, x, z, w, h, y, rail=.065, t=.024):
    """Frame, bead and raised field; y is the outer face."""
    for sx in (-1, 1): o.append(box(m, rail, t, h, x + sx * (w - rail) / 2, y + t / 2, z, bevel=.005, grain='z'))
    for zz in (z, z + h - rail): o.append(box(m, w - 2 * rail, t, rail, x, y + t / 2, zz, bevel=.005, grain='x'))
    iw, ih = w - 2 * rail, h - 2 * rail
    o.append(box(m, iw + .004, t * .4, ih + .004, x, y + t * .75, z + rail - .002, grain='z'))
    o.append(box(m, iw - .06, t * .6, ih - .06, x, y + t * .4, z + rail + .03, bevel=.012, grain='z'))
    for sx in (-1, 1): o.append(box(m, .012, .01, ih, x + sx * (iw / 2 - .006), y + .008, z + rail, bevel=.004, grain='z'))
    for zz in (z + rail, z + h - rail - .012): o.append(box(m, iw - .024, .01, .012, x, y + .008, zz, bevel=.004, grain='x'))


def sideboard():
    """A mahogany dining sideboard: two cellarets and a drawer front between, turned feet, a shaped back with a shelf."""
    mah = wood('mahogany', key='sideboard_wood', color='#74402a', rough=.34, wear=.12, grime=.4)
    br = metal('brass'); sil = metal('nickel', key='side_silver', color='#d6d1c4', rough=.2, wear=.2); o = []
    W, D = 2.0, .6; f = -D / 2
    foot = [(0, 0), (.03, 0), (.042, .018), (.03, .045), (.026, .06), (.05, .09), (.058, .12), (.04, .15), (.05, .16), (.055, .18), (0, .18)]
    for x in (-W / 2 + .07, -.4, .4, W / 2 - .07):
        for y in (f + .06, D / 2 - .07):
            o.append(lathe(mah, foot, 14, x, y, 0))
    o.append(box(mah, W - .02, D - .02, .04, 0, 0, .18, bevel=.012, seg=2, grain='x'))
    o.append(box(mah, W - .06, D - .06, .65, 0, .015, .22, bevel=.005, grain='x'))
    for x in (-W / 2 + .045, -.34, .34, W / 2 - .045):  # pilasters with reeding
        o.append(box(mah, .075, .03, .65, x, f + .025, .22, bevel=.006, grain='z'))
        for dx in (-.018, 0, .018): o.append(rod(mah, .0075, .5, x + dx, f + .011, .29, seg=6))
        for z in (.235, .805): o.append(box(mah, .06, .016, .05, x, f + .008, z, bevel=.006, grain='x'))
    for sx in (-1, 1):
        panel_door(o, mah, sx * .65, .235, .52, .62, f + .002)
        o.append(knob(br, sx * .44, f + .002, .56)); o.append(front(br, [(.015, 0), (.015, .003), (0, .004)], sx * .44, f + .002, .49, 10))
        for z in (.31, .76): o.append(rod(br, .008, .07, sx * .915, f + .004, z, seg=8))
    for z, h in ((.235, .24), (.49, .18), (.685, .17)):  # the middle drawers
        o.append(box(mah, .6, .03, h - .012, 0, f + .02, z, bevel=.006, grain='x')); o.append(box(mah, .53, .014, h - .075, 0, f + .001, z + .032, bevel=.008, grain='x'))
        for sx in (-1, 1):
            x = sx * .15; zz = z + h / 2 - .005
            for dx in (-.045, .045): o.append(front(br, [(.014, 0), (.012, .006), (.005, .012), (0, .013)], x + dx, f - .006, zz, 10))
            o.append(tube(br, [(x - .045, f - .014, zz), (x - .03, f - .028, zz - .025), (x, f - .032, zz - .032), (x + .03, f - .028, zz - .025), (x + .045, f - .014, zz)], .005, 6, smooth_path=3))
    for sx in (-1, 1):  # framed ends
        x = sx * (W / 2 - .028)
        for yy in (f + .07, D / 2 - .055): o.append(box(mah, .018, .07, .62, x, yy, .235, bevel=.005, grain='z'))
        for zz in (.235, .785): o.append(box(mah, .016, D - .19, .07, x, .007, zz, bevel=.005, grain='y'))
    o.append(box(mah, W - .02, D - .02, .025, 0, 0, .87, bevel=.008, grain='x')); o.append(box(mah, W + .06, D + .05, .04, 0, -.008, .895, bevel=.015, seg=2, grain='x'))
    # the back: a panelled upstand, a shelf on turned columns and a shaped crest
    yb = D / 2 - .03; top = .935
    o.append(box(mah, W - .08, .025, .44, 0, yb + .008, top, bevel=.004, grain='x'))
    for x, w in ((-.66, .56), (0, .6), (.66, .56)): panel_door(o, mah, x, top + .03, w, .33, yb - .022, rail=.045, t=.02)
    col = [(0, 0), (.026, 0), (.026, .02), (.014, .035), (.022, .07), (.024, .12), (.014, .25), (.012, .3), (.022, .32), (.014, .335), (.026, .35), (0, .35)]
    for x in (-.95, -.33, .33, .95): o.append(lathe(mah, col, 14, x, yb - .11, top)); o.append(box(mah, .06, .11, .03, x, yb - .055, top + .35, bevel=.006))
    o.append(box(mah, W - .02, .17, .028, 0, yb - .07, top + .38, bevel=.01, seg=2, grain='x'))
    crest = [(-.95, 0), (.95, 0), (.95, .04)] + [(.95 - 1.9 * i / 48, .04 + (.13 * math.sin(PI * i / 48) ** 4) + .02 * abs(math.sin(PI * i / 8))) for i in range(1, 48)] + [(-.95, .04)]
    o.append(extrude(mah, crest, .024, 'y', 0, yb, top + .408, bevel=.006, grain='x'))
    o.append(front(br, [(.035, 0), (.03, .008), (.014, .012), (.012, .018), (0, .02)], 0, yb - .012, top + .5, 20))
    # silver on top: a salver on its edge, two lidded urns, a cloth mat
    s = lathe(sil, [(0, -.004), (.13, -.004), (.175, .008), (.18, .016), (.168, .017), (.135, .006), (.07, .004), (0, .006)], 32); move(s, rx=PI / 2 - .17); o.append(move(s, 0, yb - .085, top + .178))
    for sx in (-1, 1):
        o.append(lathe(sil, [(0, 0), (.065, 0), (.068, .012), (.026, .028), (.018, .06), (.05, .085), (.082, .14), (.085, .19), (.072, .2), (.078, .21), (.06, .235), (.022, .255), (.012, .27), (.022, .29), (0, .305)], 20, sx * .7, -.02, top))
    o.append(box(cloth('linen', '#e2dccb', scale=6, grime=.2), .7, .34, .004, 0, -.06, top, bevel=.001))
    return o


def chandelier():
    """Poly Haven's chandelier, its cord-wrapped hanger swapped for a turned brass stem."""
    q = ph_model('Chandelier_03'); bm = bmesh.new(); bm.from_mesh(q.data)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if all(math.hypot(v.co.x, v.co.y) < .032 and .59 < v.co.z < .955 for v in f.verts)], context='FACES')
    bm.to_mesh(q.data); bm.free()
    br = metal('brass', key='stem_brass', color='#9a7538', rough=.32)
    o = [q, rod(br, .009, .42, 0, 0, .565, seg=8)]
    for z in (.62, .76, .9): o.append(lathe(br, [(.009, -.035), (.016, -.02), (.026, 0), (.016, .02), (.009, .035)], 12, 0, 0, z))
    return o


ITEMS = {
    'dining_table': dict(build=dining_table, tris=8200, hero=True, density=.9, label='Long dining table', spots=[dict(verb='use', at=[0, 0, 1.0], face=180)]),
    'dining_chair': dict(build=dining_chair, tris=4200, density=1.2, label='Carved dining chair', spots=[dict(verb='sit', at=[0, .53, .02], face=0)]),
    'sideboard': dict(build=sideboard, tris=7600, hero=True, density=1.1, label='Sideboard', spots=[dict(verb='open', at=[0, 0, .85], face=180)]),
    'chandelier': dict(build=chandelier, tris=5200, hero=True, density=1.3, label='Brass chandelier', solid=False),
}
