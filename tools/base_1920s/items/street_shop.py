"""The shop fronts: a cast iron bench, a roller awning, a pavement cafe table with two bentwood chairs, a planted box
and a hand water cart."""
import math, random
from parts import *
from items.balcony import striped, scroll, bloom


def iron(): return paint('#1d2321', over='#5a3a26', chips=.3, rough=.42, key='wrought', metal=.35)
def brass(): return metal('brass', wear=.35)


def ring(m, r, z, rt, n=28, seg=8, x=0, y=0):
    return tube(m, [(x + r * math.cos(a), y + r * math.sin(a), z) for a in (i * 2 * math.pi / n for i in range(n))], rt, seg, closed=True)


def iron_bench():
    """A cast iron bench: scrolled ends, a back of interlaced rings, a slatted iron seat."""
    ir = paint('#d8d2c0', over='#4a3a2c', chips=.4, rough=.42, key='bench_cream'); o = []; W = 1.3
    for s in (-1, 1):
        x = s * W / 2
        at = lambda u, v, x=x: (x, u, v)
        o.append(tube(ir, [at(-.25, .012), at(-.19, .14), at(-.21, .38), at(-.22, .56), at(-.2, .63)], .022, 8, smooth_path=4))
        o.append(tube(ir, [at(.27, .012), at(.19, .15), at(.17, .42), at(.21, .66), at(.27, .9)], .022, 8, smooth_path=4))
        o.append(tube(ir, [at(-.2, .63), at(-.14, .67), at(0, .645), at(.2, .65)], .022, 8, smooth_path=5))
        o.append(tube(ir, [at(-.2, .4), at(.17, .4)], .018, 8))
        scroll(o, ir, -.16, .595, .06, math.pi * .6, 1.5, at, .011)
        scroll(o, ir, -.07, .3, .075, math.pi * .5, 1.5, at, .01); scroll(o, ir, .07, .3, .075, math.pi * .5, -1.5, at, .01)
        scroll(o, ir, .0, .53, .085, -math.pi * .5, 1.6, at, .01)
        for y in (-.25, .27): o.append(lathe(ir, [(.032, 0), (.034, .01), (.02, .022), (0, .024)], 12, x, y, 0))
    for k in range(7): y = -.205 + k * .06; o.append(box(ir, W, .042, .016, 0, y, .405, bevel=.006))
    o.append(tube(ir, [(-W / 2, -.235, .4), (W / 2, -.235, .4)], .02, 10))
    lean = lambda x, v: (x, .172 + (v - .45) * .2, v)
    o.append(tube(ir, [lean(-W / 2, .52), lean(W / 2, .52)], .016, 8))
    top = [lean(x, .84 + .08 * math.cos(x / (W / 2) * math.pi / 2)) for x in (-W / 2 + W * i / 14 for i in range(15))]
    o.append(tube(ir, top, .022, 8, smooth_path=3))
    for i in range(6):
        x = -W / 2 + (i + .5) * W / 6
        o.append(tube(ir, [lean(x + .11 * math.cos(a), .68 + .13 * math.sin(a)) for a in (j * math.pi / 10 for j in range(20))], .0095, 6, closed=True))
        o.append(tube(ir, [lean(x + .045 * math.cos(a), .68 + .045 * math.sin(a)) for a in (j * math.pi / 6 for j in range(12))], .0085, 6, closed=True))
        o.append(tube(ir, [lean(x, .52), lean(x, .635)], .008, 6)); o.append(tube(ir, [lean(x, .725), lean(x, .84 + .08 * math.cos(x / (W / 2) * math.pi / 2))], .008, 6))
        o.append(move(lathe(ir, [(.02, 0), (.014, .01), (0, .014)], 10), x, lean(x, .68)[1] - .006, .68, rx=math.pi / 2))
    return o


def shop_awning():
    """A shop's roller awning: striped canvas off a wooden box, folding arms, a deep valance with a painted band."""
    ir = iron(); br = brass(); o = []; W = 2.8; zb, zf = 1.0, .42; yb, yf = .5, -.6
    canvas = striped('shop_canvas', '#d8cbaa', '#2a4f44', every=.36)
    wood_ = paint('#2a4f44', over='#8a6c48', chips=.45, rough=.45, key='awning_box')
    o.append(box(wood_, W + .16, .2, .17, 0, yb - .02, zb - .03, bevel=.014))
    o.append(box(wood_, W + .22, .24, .035, 0, yb - .02, zb + .14, bevel=.012))
    for s in (-1, 1): o.append(box(wood_, .07, .23, .3, s * (W / 2 + .11), yb - .02, zb - .16, bevel=.02))

    def roof(u, v):
        x = (u - .5) * W; return (x, yb - .1 + (yf - yb + .1) * v, zb - .01 + (zf - zb) * v - .05 * math.sin(v * math.pi) - .012 * abs(math.sin(u * math.pi * 4)) * math.sin(v * math.pi))
    o.append(grid(canvas, 1, 1, 42, 10, roof, thick=.006))

    def valance(u, v):
        p = roof(u, 1); return (p[0], p[1] - .016 - .012 * math.sin(u * math.pi * 22) * v, p[2] - .005 - .24 * v - (.018 * abs(math.sin(u * math.pi * 16)) if v > .99 else 0))
    o.append(grid(canvas, 1, 1, 80, 3, valance, thick=.005))
    cream = cloth('canvas', '#e4d8b4', key='band')
    o.append(grid(cream, 1, 1, 30, 1, lambda u, v: (lambda p: (p[0], p[1] - .032, p[2] - .065 - .11 * v))(valance(.14 + .72 * u, 0)), thick=.004))
    ink = mat('band_ink', '#3a1a14', rough=.6, grime=0); r = random.Random(8); x = -.85
    while x < .85:
        w = r.choice((.05, .07, .09))
        if r.random() < .82: o.append(box(ink, w, .004, .065, x + w / 2, yf - .065, zf - .15, bevel=.0015))
        x += w + .03
    o.append(tube(ir, [(-W / 2 - .03, yf, zf - .012), (W / 2 + .03, yf, zf - .012)], .02, 10))
    for s in (-1, 1):
        x = s * (W / 2 - .06); elbow = (x, (yb + yf) / 2 + .16, .28)
        o.append(tube(ir, [(x, yb, .06), elbow, (x, yf, zf - .02)], .017, 8))
        o.append(lathe(br, [(0, -.03), (.03, -.015), (.03, .015), (0, .03)], 12, x, elbow[1], elbow[2], axis='x'))
        o.append(box(ir, .05, .025, .2, x, yb + .06, -.02, bevel=.008))
        o.append(lathe(br, [(0, -.026), (.026, -.012), (.026, .012), (0, .026)], 12, s * (W / 2 + .05), yf, zf - .012, axis='x'))
    o.append(tube(ir, [(W / 2 + .1, yb - .1, zb), (W / 2 + .12, yb - .13, .4), (W / 2 + .12, yb - .1, .25)], .007, 6))
    return o


def bentwood_chair():
    bw = wood('dark', color='#3a1f12', key='bentwood', rough=.3, wear=.3, wear_color='#86502e'); o = []
    cane = mat('cane', '#b8935a', rough=.55, spots=.45, spot_color='#6a4a22', spot_scale=70, noise_bump=.8, noise_scale=110)
    o.append(ring(bw, .2, .45, .022, 24, 8))
    o.append(lathe(cane, [(0, -.004), (.19, -.006), (.19, .004), (.12, .008), (0, .008)], 24, 0, 0, .456))
    for sx, sy in ((-1, -1), (1, -1)): o.append(tube(bw, [(sx * .14, sy * .14, .44), (sx * .165, sy * .17, .22), (sx * .17, sy * .2, .012)], .018, 8, smooth_path=3, radii=[.022, .018, .015]))
    hoop = [(-.21, .25, .012), (-.165, .17, .25), (-.15, .15, .45), (-.165, .19, .68), (-.13, .22, .84), (0, .235, .9), (.13, .22, .84), (.165, .19, .68), (.15, .15, .45), (.165, .17, .25), (.21, .25, .012)]
    o.append(tube(bw, hoop, .019, 8, smooth_path=3))
    o.append(tube(bw, [(-.07, .16, .46), (-.1, .2, .66), (-.06, .215, .77), (0, .22, .79), (.06, .215, .77), (.1, .2, .66), (.07, .16, .46)], .013, 6, smooth_path=3))
    o.append(ring(bw, .15, .2, .011, 20, 6))
    return o


def cafe_table_set():
    """A pavement table with two bentwood chairs: marble top, brass edge, cups, saucers, a carafe and a folded paper."""
    ir = iron(); br = brass(); o = []; H = .74
    marble = mat('cafe_marble', '#d6d1c4', rough=.14, spots=.3, spot_color='#8d897f', spot_scale=4, grime=.4)
    o.append(lathe(marble, [(0, 0), (.33, 0), (.34, .008), (.34, .02), (.33, .028), (0, .028)], 32, 0, 0, H - .028))
    o.append(ring(br, .342, H - .014, .011, 32, 6))
    o.append(lathe(ir, [(0, .03), (.05, .05), (.03, .1), (.024, .3), (.045, .34), (.024, .38), (.022, H - .08), (.07, H - .03), (0, H - .03)], 14))
    for k in range(3):
        a = k * 2 * math.pi / 3 + .5; c, s = math.cos(a), math.sin(a)
        o.append(tube(ir, [(c * .02, s * .02, .2), (c * .1, s * .1, .14), (c * .22, s * .22, .045), (c * .3, s * .3, .02)], .02, 8, smooth_path=4, radii=[.022, .02, .016, .022]))
    for s, rz in ((-1, -math.pi / 2), (1, math.pi / 2)):
        ch = bentwood_chair(); move(ch, rz=rz); move(ch, s * .56, .03 * s, 0); o += ch
    china = mat('cup_china', '#e8e2d2', rough=.1, grime=.4, grime_dist=.02); coffee = mat('coffee', '#2a140a', rough=.08, grime=0)
    for x, y, a in ((-.17, -.05, 3.6), (.16, .08, .5)):
        o.append(lathe(china, [(0, 0), (.045, 0), (.062, .008), (.06, .011), (.04, .007), (0, .006)], 16, x, y, H))
        o.append(lathe(china, [(.022, .007), (.035, .04), (.037, .055), (.032, .055), (.03, .045), (0, .02)], 14, x, y, H))
        o.append(lathe(coffee, [(.031, 0), (0, .001)], 12, x, y, H + .046))
        c, s = math.cos(a), math.sin(a); o.append(tube(china, [(x + c * .033, y + s * .033, H + .046), (x + c * .058, y + s * .058, H + .042), (x + c * .055, y + s * .055, H + .022), (x + c * .03, y + s * .03, H + .018)], .0048, 5, smooth_path=3))
    o.append(lathe(mat('carafe', '#3a5a50', rough=.04, grime=.2), [(0, 0), (.05, 0), (.062, .02), (.064, .09), (.04, .14), (.018, .17), (.018, .22), (.025, .235), (0, .235)], 16, .02, -.15, H))
    paper = mat('newsprint', '#d5ccb2', rough=.9, spots=.15, spot_color='#9a8a66')
    p = [box(paper, .2, .15, .012, 0, 0, 0, bevel=.002)] + [box(mat('news_ink', '#2a261f', grime=0), .16 - .02 * (i % 3), .006, .001, 0, .055 - i * .018, .012) for i in range(7)]
    move(p, -.02, .17, H, rz=.3); o += p
    return o


def planter_box():
    """A wooden planter on iron-bound corners, brim full of ferns and marigolds."""
    pt = paint('#34584a', over='#8a6c48', chips=.55, rough=.55, key='planter_green'); ir = iron(); o = []; W, D, H = 1.1, .4, .4
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = sx * (W / 2 - .03), sy * (D / 2 - .03)
            o.append(box(pt, .075, .075, H + .03, x, y, 0, bevel=.01, grain='z'))
            o.append(lathe(ir, [(.03, 0), (.026, .012), (.012, .018), (.018, .03), (.012, .042), (0, .046)], 10, x, y, H + .03))
    for k in range(3):
        z = .05 + k * .116
        for s in (-1, 1): o.append(box(pt, W - .1, .026, .11, 0, s * (D / 2 - .03), z, bevel=.008, grain='x')); o.append(box(pt, .026, D - .1, .11, s * (W / 2 - .03), 0, z, bevel=.008, grain='y'))
    for z in (.075, H - .07):
        for s in (-1, 1):
            o.append(box(ir, W - .06, .006, .028, 0, s * (D / 2 - .012), z, bevel=.0015))
            for i in range(7): o.append(move(lathe(ir, [(.009, 0), (.007, .005), (0, .007)], 8), -.45 + i * .15, s * (D / 2 - .009), z + .014, rx=-s * math.pi / 2))
    o.append(box(mat('soil', '#2a1d13', rough=1, noise_bump=1.0, noise_scale=40), W - .1, D - .1, .03, 0, 0, H - .05))
    rnd = random.Random(5)
    greens = [mat('frond%d' % i, c, rough=.65, spots=.2, spot_color='#24401a', spot_scale=30) for i, c in enumerate(('#46702c', '#5d8434', '#355c26'))]
    for i in range(34):
        x = -.45 + .9 * (i % 17) / 16 + rnd.uniform(-.03, .03); y = (-1 if i < 17 else 1) * rnd.uniform(.02, .11)
        a = rnd.uniform(0, 6.3); L_ = rnd.uniform(.14, .24); g = greens[i % 3]; n = 12
        out = [(t / n * L_, .034 * math.sin(math.pi * (t / n) ** .7) * (1 if t % 2 else .45)) for t in range(n + 1)]
        p = extrude(g, out + [(u, -v) for u, v in out[-2:0:-1]], .0016, 'z', smooth=60)
        for v in p.data.vertices: t = v.co.x / L_; v.co.z += L_ * (1.2 * t - .85 * t * t)
        move(p, x, y, H - .03, rz=a); o.append(p)
    gold_ = [mat('marigold%d' % i, c, rough=.55, grime=.3) for i, c in enumerate(('#e2941a', '#e8b420'))]
    stem = mat('stem', '#4f6a2c', rough=.7)
    for i in range(12):
        x = -.44 + i * .08 + rnd.uniform(-.02, .02); y = rnd.uniform(-.11, .11); z = H + rnd.uniform(.08, .17)
        o.append(tube(stem, [(x, y, H - .04), (x, y, z)], .005, 4))
        bloom(o, gold_[i % 2], (x, y, z), rnd)
    return o


def hand_water_cart():
    """A water carrier's cart: a hooped barrel on two spoked wheels, shafts, a prop leg, a tap and a tin pail."""
    m = wood('oak', color='#7a5230', rough=.65, wear=.3, key='cart_oak'); red = paint('#7a2a1c', over='#8a6c48', chips=.6, rough=.55, key='cart_red'); ir = metal('iron'); br = brass(); o = []
    R = .42
    for s in (-1, 1):
        x = s * .48
        o.append(tube(ir, [(x, R * math.cos(a), R + R * math.sin(a)) for a in (i * math.pi / 16 for i in range(32))], .02, 8, closed=True))
        o.append(tube(red, [(x, (R - .04) * math.cos(a), R + (R - .04) * math.sin(a)) for a in (i * math.pi / 16 for i in range(32))], .027, 8, closed=True))
        for k in range(10): a = k * math.pi / 5; o.append(tube(red, [(x, .05 * math.cos(a), R + .05 * math.sin(a)), (x, (R - .05) * math.cos(a), R + (R - .05) * math.sin(a))], .019, 8, radii=[.024, .015]))
        o.append(lathe(red, [(0, -.07), (.05, -.065), (.07, -.02), (.07, .02), (.05, .065), (0, .07)], 16, x, 0, R, axis='x'))
        o.append(lathe(br, [(0, -.02), (.026, -.008), (.026, .008), (0, .02)], 12, x + s * .07, 0, R, axis='x'))
    o.append(tube(ir, [(-.5, 0, R), (.5, 0, R)], .026, 10))
    for s in (-1, 1):
        o.append(tube(red, [(s * .29, .5, .47), (s * .29, -.45, .5), (s * .27, -.9, .66), (s * .27, -1.08, .68)], .03, 8, smooth_path=3))
        o.append(lathe(m, [(.026, 0), (.034, .02), (.03, .13), (.02, .15), (0, .15)], 10, s * .27, -1.19, .68, axis='y'))
    for y in (-.42, .34): o.append(box(red, .66, .08, .06, 0, y, .46, bevel=.012, grain='x'))
    o.append(tube(red, [(0, -.45, .46), (0, -.55, .02)], .028, 8)); o.append(box(ir, .11, .07, .025, 0, -.555, 0, bevel=.006))
    L_, cz = .9, .77
    prof = lambda t: .24 + .055 * math.sin(math.pi * t)
    staves = 16
    for k in range(staves):
        a0, a1 = k * 2 * math.pi / staves + .012, (k + 1) * 2 * math.pi / staves - .012
        o.append(grid(m, 1, 1, 2, 6, lambda u, v, a0=a0, a1=a1: (prof(v) * math.cos(a0 + (a1 - a0) * u), (v - .5) * L_, cz + prof(v) * math.sin(a0 + (a1 - a0) * u)), thick=.014, smooth=True))
    for t in (.06, .25, .75, .94): o.append(tube(ir, [(prof(t) * 1.02 * math.cos(a), (t - .5) * L_, cz + prof(t) * 1.02 * math.sin(a)) for a in (i * math.pi / 16 for i in range(32))], .012, 6, closed=True))
    for s in (-1, 1): o.append(lathe(m, [(0, -.012), (.228, -.012), (.228, .012), (0, .012)], 28, 0, s * (L_ / 2 - .03), cz, axis='y'))
    for y in (-.28, .28): o.append(box(red, .52, .09, .09, 0, y, .49, bevel=.016))
    o.append(box(m, .17, .17, .05, 0, 0, cz + prof(.5) - .02, bevel=.012)); o.append(lathe(ir, [(.04, 0), (.035, .02), (.012, .03), (0, .032)], 12, 0, 0, cz + prof(.5) + .03))
    o.append(tube(br, [(0, L_ / 2 - .03, cz - .13), (0, L_ / 2 + .07, cz - .13), (0, L_ / 2 + .09, cz - .18)], .019, 10, smooth_path=3))
    o.append(tube(br, [(-.045, L_ / 2 + .06, cz - .09), (.045, L_ / 2 + .06, cz - .09)], .008, 8))
    tin = metal('tin'); px, py = -.2, .52
    o.append(lathe(tin, [(0, 0), (.09, 0), (.115, .2), (.122, .205), (.108, .205), (.085, .02), (0, .018)], 20, px, py, .28))
    o.append(tube(ir, [(px - .115, py, .47), (px - .08, py, .57), (px, py, .6), (px + .08, py, .57), (px + .115, py, .47)], .006, 6, smooth_path=4))
    o.append(tube(ir, [(px, py, .6), (px, .45, .66)], .006, 6))
    return o


ITEMS = {
    'iron_bench': dict(build=iron_bench, label='Cast iron bench', tris=4600, density=1.0, spots=[dict(verb='sit', at=[-.3, .42, 0], face=0), dict(verb='sit', at=[.3, .42, 0], face=0)]),
    'shop_awning': dict(build=shop_awning, label='Shop awning', tris=3600, density=.8, solid=False),
    'cafe_table_set': dict(build=cafe_table_set, label='Pavement cafe table', tris=4900, density=1.2, spots=[dict(verb='sit', at=[-.56, .46, -.03], face=90), dict(verb='sit', at=[.56, .46, .03], face=270), dict(verb='drink', at=[0, 0, .75], face=180)]),
    'planter_box': dict(build=planter_box, label='Planter box', tris=4200, density=1.1),
    'hand_water_cart': dict(build=hand_water_cart, label='Water cart', tris=4600, density=1.0, spots=[dict(verb='use', at=[0, 0, 1.3], face=180)]),
}
