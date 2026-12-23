"""The pipeline's proof: five very different things (varnished wood with a glass dial, hammered metal, a machined gun,
an iron bunk with bedding, a cast iron range)."""
import math, random
from parts import *
from bake import ph_model


def clock(): return ph_model('vintage_grandfather_clock_01')
def pot(): return ph_model('brass_pot_01')
def rifle(): return ph_model('bolt_action_rifle_7_62', pick=lambda n: not any(k in n for k in ('scope', 'wrap', 'bullet')))


def bunk():
    """Army bunk: painted tube frame, wire springs, a striped mattress, a grey blanket folded down, a pillow."""
    fr = paint('#4c5646', over='#5a4433', chips=.8, rough=.45); W, L_, H = .82, 1.95, .46; o = []
    for sy, h in ((-1, .82), (1, 1.12)):
        y = sy * L_ / 2; r = .017; k = .09
        o.append(tube(fr, [(-W / 2, y, .012), *[(-W / 2 + k - k * math.cos(a), y, h - k + k * math.sin(a)) for a in (i * math.pi / 10 for i in range(6))], *[(W / 2 - k + k * math.sin(a), y, h - k + k * math.cos(a)) for a in (i * math.pi / 10 for i in range(6))], (W / 2, y, .012)], r, 10))
        o.append(tube(fr, [(-W / 2, y, h - .28), (W / 2, y, h - .28)], .011, 8))
        for i in range(1, 6): o.append(tube(fr, [(-W / 2 + W * i / 6, y, h - .28), (-W / 2 + W * i / 6, y, h - .005)], .008, 6))
        for sx in (-1, 1): o.append(lathe(metal('iron'), [(0, 0), (.026, 0), (.024, .02), (.018, .028)], 12, sx * W / 2, y, 0)); o.append(box(fr, .05, .05, .07, sx * W / 2, y - sy * .012, H - .09, bevel=.006))
    for sx in (-1, 1): o.append(box(fr, .035, L_ - .03, .045, sx * W / 2, 0, H - .075, bevel=.004)); o.append(box(fr, .006, L_ - .05, .03, sx * (W / 2 - .015), 0, H - .06))
    for i in range(15): y = -L_ / 2 + .1 + i * (L_ - .2) / 14; o.append(tube(metal('steel'), [(-W / 2 + .02, y, H - .05), (0, y, H - .062), (W / 2 - .02, y, H - .05)], .004, 5))
    tick = ticking(); o.append(cushion(tick, W - .02, L_ - .06, .12, 0, 0, H - .05, puff=.3, n=12))
    wool = cloth('wool', '#565c55', bump=.8); rnd = random.Random(3); top = H + .084

    def blanket(u, v):  # hangs over both sides and the foot, tucked and a little rumpled
        x = (u - .5) * 2; y = -L_ / 2 - .005 + v * 1.36; a = abs(x) * .62; e = W / 2 + .006; w = .006 * math.sin(9 * y + 3 * x) + .004 * math.sin(23 * x + 5 * y)
        if a <= e - .03: return (math.copysign(a, x), y, top + w * .8)
        d = a - (e - .03); q = min(d / .05, math.pi / 2)
        return (math.copysign(e - .03 + .035 * math.sin(q) + .01 * math.sin(14 * y) * max(0, d - .07) * 6, x), y, top - .035 * (1 - math.cos(q)) - max(0, d - .05 * math.pi / 2) + w * .5 * math.cos(q))
    o.append(grid(wool, 1, 1, 30, 30, blanket, thick=.008))
    o.append(grid(wool, 1, 1, 30, 6, lambda u, v: (lambda p: (p[0] * 1.012, -L_ / 2 + 1.12 + .24 * v, p[2] + .012 + .012 * math.sin(math.pi * v)))(blanket(u, .8)), thick=.012))
    sheet = cloth('linen', '#d9d3c2'); o.append(grid(sheet, 1, 1, 30, 5, lambda u, v: (lambda p: (p[0] * 1.02, -L_ / 2 + 1.34 + .14 * v, p[2] + .006 - .01 * v))(blanket(u, .8)), thick=.004))
    p = cushion(sheet, .62, .36, .13, 0, L_ / 2 - .24, H + .055, puff=.75, n=12, square=4, sag=.03); move(p); o.append(p)
    return o


def range_():
    """A cast iron cooking range: six lids, oven and fire doors with nickel handles and hinges, warming shelf, rail, cabriole legs."""
    ci, ni, br = metal('cast'), metal('nickel'), metal('brass'); W, D = 1.36, .74; o = []
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = sx * (W / 2 - .07), sy * (D / 2 - .07)
            o.append(tube(ci, [(x + sx * .045, y + sy * .045, .012), (x + sx * .03, y + sy * .03, .05), (x - sx * .005, y - sy * .005, .12), (x + sx * .02, y + sy * .02, .2), (x, y, .245)], .03, 10, smooth_path=3, radii=[.034, .022, .024, .045, .055]))
    o.append(box(ci, W, D, .035, 0, 0, .225, bevel=.012, seg=2)); o.append(box(ci, W - .05, D - .05, .5, 0, 0, .255, bevel=.012, seg=2))
    o.append(box(ci, W + .05, D + .05, .022, 0, 0, .752, bevel=.008, seg=2)); o.append(box(ci, W + .03, D + .03, .02, 0, 0, .735, bevel=.008))
    f = -(D - .05) / 2

    def door(x, z, w, h, hinge=-1, vent=False):
        o.append(box(ci, w, .022, h, x, f - .008, z, bevel=.009, seg=2)); o.append(box(ci, w - .05, .014, h - .05, x, f - .022, z + .025, bevel=.006))
        o.append(box(ci, w - .11, .012, h - .11, x, f - .03, z + .055, bevel=.005))
        for dz in (.18, .82): o.append(rod(ci, .011, .06, x + hinge * (w / 2 + .004), f - .02, z + h * dz - .03)); o.append(box(ci, .09, .008, .018, x + hinge * (w / 2 - .045), f - .026, z + h * dz - .009, bevel=.002))
        hx = x - hinge * (w / 2 - .035); o.append(rod(ni, .008, .035, hx, f - .055, z + h * .5, axis='y')); o.append(tube(ni, [(hx, f - .06, z + h * .5 + .05), (hx, f - .066, z + h * .5), (hx, f - .06, z + h * .5 - .05)], .009, 10, smooth_path=3, radii=[.006, .01, .006]))
        if vent:
            o.append(lathe(ni, [(0, 0), (.04, 0), (.042, .004), (.036, .008), (.012, .009), (.01, .02), (0, .022)], 20, x, f - .034, z + h * .5, axis='y')); o[-1].data.transform(Matrix.Translation((0, f - .034, 0)) @ Matrix.Scale(-1, 4, (0, 1, 0)) @ Matrix.Translation((0, -(f - .034), 0))); o[-1].data.flip_normals()
    door(.02, .31, .52, .4); door(-.47, .5, .3, .21, vent=True); door(-.47, .29, .3, .17); door(.49, .31, .3, .4, hinge=1)
    # the oven's thermometer dial
    o.append(rod(ni, .038, .012, .02, f - .042, .56, axis='y', seg=24)); o.append(rod(mat('dial', '#e6dfca', rough=.35, grime=.4), .032, .004, .02, f - .046, .56, axis='y', seg=24))
    for i, (x, y) in enumerate((x, y) for y in (-.15, .15) for x in (-.42, -.08, .26)):
        o.append(lathe(ci, [(.118, 0), (.118, .006), (.112, .009), (.108, .006), (.104, .006), (.1, .01), (.05, .011), (.046, .008), (.042, .011), (0, .011)], 28, x, y, .7735)); o.append(box(metal('steel'), .03, .008, .004, x + .07, y, .7815))
    o.append(box(ci, .24, .5, .012, .53, 0, .772, bevel=.004)); [o.append(box(ci, .2, .012, .008, .53, -.2 + i * .05, .782, bevel=.003)) for i in range(9)]
    # rail
    o.append(tube(ni, [(-W / 2 + .03, -D / 2 - .075, .735), (W / 2 - .03, -D / 2 - .075, .735)], .013, 12))
    for x in (-W / 2 + .06, 0, W / 2 - .06): o.append(tube(ci, [(x, -D / 2, .74), (x, -D / 2 - .075, .735)], .009, 8)); o.append(rod(ci, .019, .024, x - .012, -D / 2 - .075, .735, axis='x'))
    for x in (-W / 2 + .03, W / 2 - .03): o.append(lathe(br, [(0, -.018), (.014, -.012), (.018, 0), (.014, .012), (0, .018)], 14, x, -D / 2 - .075, .735, axis='x'))
    # back plate, warming shelf and flue
    o.append(extrude(ci, [(-W / 2, 0), (W / 2, 0), (W / 2, .5), (W / 2 - .06, .56), (.25, .57), (.18, .62), (-.18, .62), (-.25, .57), (-W / 2 + .06, .56), (-W / 2, .5)], .025, 'y', 0, D / 2 - .03, .77, bevel=.006))
    o.append(box(ci, W - .02, .24, .02, 0, D / 2 - .15, 1.16, bevel=.006)); o.append(tube(ni, [(-W / 2 + .03, D / 2 - .26, 1.21), (W / 2 - .03, D / 2 - .26, 1.21)], .006, 8))
    for x in (-W / 2 + .05, 0, W / 2 - .05): o.append(rod(ni, .005, .035, x, D / 2 - .26, 1.178)); o.append(tube(ci, [(x, D / 2 - .05, .98), (x, D / 2 - .1, 1.05), (x, D / 2 - .23, 1.155)], .012, 8, smooth_path=4)) if x else None
    o.append(lathe(ci, [(.095, 0), (.095, .02), (.078, .035), (.075, .05), (.075, 1.05)], 24, -.42, D / 2 - .13, 1.17)); o.append(lathe(metal('tin'), [(.079, 0), (.081, .01), (.079, .02)], 24, -.42, D / 2 - .13, 1.75))
    return o


ITEMS = {
    'grandfather_clock': dict(build=clock, tris=3000, label='Grandfather clock'),
    'copper_pot': dict(build=pot, tris=3400, density=1.5, label='Copper stewpot', solid=False, spots=[dict(verb='open', at=[0, 0, .55], face=180)]),
    'bolt_rifle': dict(build=rifle, tris=4200, density=1.6, label='Bolt-action rifle', solid=False),
    'army_bunk': dict(build=bunk, tris=4800, density=.9, label='Army bunk', spots=[dict(verb='lie', at=[0, .53, 0], face=0), dict(verb='sit', at=[.3, .53, .1], face=90)]),
    'iron_range': dict(build=range_, tris=4900, density=1.2, label='Cast iron range', spots=[dict(verb='cook', at=[0, 0, .8], face=180)]),
}
