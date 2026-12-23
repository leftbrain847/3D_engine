"""The balcony: wrought iron cafe table and chair, a run of stone balustrade and a striped awning. The planted urn,
garden bench, wall lantern and shutters are written here too but sit on their own sheet (balcony_garden) for budget."""
import math, random
from parts import *


def iron(): return paint('#1d2321', over='#5a3a26', chips=.3, rough=.42, key='wrought', metal=.35)
def stone(): return mat('stone', '#b7ab93', rough=.82, spots=.22, spot_color='#877a62', spot_scale=11, noise_bump=.45, noise_scale=55, grime=.85, grime_color='#4a4232', grime_dist=.09, bevel=.006, blotch=.25)


def scroll(o, m, cu, cv, r, a0, turns, at, rt=.007, seg=6, tight=.35):
    """A spiral of bar in a flat plane: at(u, v) -> xyz."""
    n = max(8, int(abs(turns) * 14))
    pts = [at(cu + r * (1 - (1 - tight) * i / n) * math.cos(a0 + turns * 2 * math.pi * i / n), cv + r * (1 - (1 - tight) * i / n) * math.sin(a0 + turns * 2 * math.pi * i / n)) for i in range(n + 1)]
    o.append(tube(m, pts, rt, seg))
    o.append(lathe(m, [(0, -rt * 1.5), (rt * 1.5, 0), (0, rt * 1.5)], 8, *pts[-1]))


def bar(o, m, pts, at, r=.009, seg=6, sm=5):
    o.append(tube(m, [at(u, v) for u, v in pts], r, seg, smooth_path=sm))


def circle(m, r, z, rt, n=36, seg=8, x=0, y=0):
    return tube(m, [(x + r * math.cos(a), y + r * math.sin(a), z) for a in (i * 2 * math.pi / n for i in range(n))], rt, seg, closed=True)


def iron_table():
    """A bistro table: round veined marble top in an iron band, three S-scrolled legs tied by a ring."""
    ir = iron(); o = []; R, H = .35, .74
    marble = mat('table_marble', '#d6d1c4', rough=.14, spots=.3, spot_color='#8d897f', spot_scale=4, grime=.45)
    o.append(lathe(marble, [(0, 0), (R - .008, 0), (R, .006), (R, .022), (R - .008, .028), (0, .028)], 44, 0, 0, H - .028))
    o.append(circle(ir, R + .008, H - .016, .013, 44))
    o.append(circle(ir, R - .05, H - .036, .009, 36, 6))
    for k in range(3):
        a = k * 2 * math.pi / 3 - math.pi / 2; c, s = math.cos(a), math.sin(a)
        at = lambda u, v, c=c, s=s: (c * u, s * u, v)
        bar(o, ir, [(.29, H - .035), (.2, H - .1), (.08, H - .22), (.055, .4), (.1, .25), (.21, .13), (.31, .035), (.35, .016)], at, .014, 8)
        scroll(o, ir, .25, H - .1, .05, math.pi * .75, -1.5, at, .008)
        scroll(o, ir, .165, .06, .048, math.pi * .35, 1.5, at, .008)
        scroll(o, ir, .13, H - .24, .046, math.pi * 1.1, 1.4, at, .0065)
        o.append(lathe(ir, [(.028, 0), (.03, .008), (.016, .018), (0, .02)], 12, c * .35, s * .35, 0))
    o.append(circle(ir, .075, .34, .01, 24))
    o.append(lathe(ir, [(0, .26), (.012, .27), (.03, .31), (.018, .34), (.022, .38), (.038, .42), (.02, .46), (.02, H - .08), (.05, H - .04), (0, H - .04)], 16))
    return o


def iron_chair():
    """The matching chair: a lattice seat in an iron hoop, a heart of scrolls in its back."""
    ir = iron(); o = []; S = .46; R = .2
    o.append(circle(ir, R, S, .013, 36))
    o.append(circle(ir, R * .55, S + .001, .006, 24, 6))
    for k in range(-4, 5):
        x = k * .043; h = math.sqrt(max(0, R * R - x * x))
        o.append(box(ir, .016, 2 * h - .006, .006, x, 0, S - .004, bevel=.0018))
    o.append(box(ir, 2 * R - .02, .016, .006, 0, 0, S - .011, bevel=.0018))
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = sx * .135, sy * .135
            pts = [(x, y, S - .01), (x * 1.06, y * 1.08, .3), (x * 1.16, y * 1.2, .12), (x * 1.34, y * 1.4, .012)]
            o.append(tube(ir, pts, .012, 8, smooth_path=5))
            o.append(lathe(ir, [(.017, 0), (.018, .008), (.011, .016)], 10, x * 1.34, y * 1.4, 0))
    o.append(circle(ir, .178, .19, .007, 28, 6))
    lean = lambda u, v: (u, .15 + (v - S) * .2 + .9 * u * u, v)
    bar(o, ir, [(-.165, S - .01), (-.175, .65), (-.165, .8), (-.1, .9), (0, .925), (.1, .9), (.165, .8), (.175, .65), (.165, S - .01)], lean, .013, 8, 6)
    for s in (-1, 1):
        at = lambda u, v, s=s: lean(s * u, v)
        bar(o, ir, [(.004, .57), (.04, .64), (.1, .7), (.13, .77), (.1, .84), (.05, .845), (.02, .81), (.035, .775), (.062, .785)], at, .0075)
        scroll(o, ir, .105, .555, .055, math.pi * .5, 1.5 * 1, at, .0065)
        o.append(tube(ir, [at(.004, .57), at(.004, S)], .0065, 6))
    o.append(tube(ir, [lean(0, .81), lean(0, .925)], .0065, 6))
    o.append(move(lathe(ir, [(.022, 0), (.018, .008), (.008, .012), (0, .013)], 12), 0, lean(0, .7)[1] - .008, .7, rx=math.pi / 2))
    o.append(tube(ir, [lean(-.17, .57), lean(.17, .57)], .007, 6))
    return o


def balustrade():
    """Two metres of turned stone balusters between a plinth and a moulded rail; the ends are flush so runs join."""
    st = stone(); o = []; L_ = 2.0; n = 9
    def run(prof, z=0):  # a moulding run along x, flat ends
        o.append(extrude(st, prof, L_, 'x', 0, 0, z, smooth=35, grain='x'))
    run([(-.14, 0), (.14, 0), (.14, .09), (.125, .105), (.11, .11), (.105, .13), (-.105, .13), (-.11, .11), (-.125, .105), (-.14, .09)])
    run([(-.095, .72), (.095, .72), (.1, .74), (.125, .755), (.13, .79), (.15, .8), (.15, .84), (.13, .862), (0, .875), (-.13, .862), (-.15, .84), (-.15, .8), (-.13, .79), (-.125, .755), (-.1, .74)])
    for i in range(n):
        x = -L_ / 2 + (i + .5) * L_ / n
        o.append(box(st, .13, .13, .045, x, 0, .128, bevel=.008))
        o.append(lathe(st, [(.045, .17), (.062, .185), (.062, .2), (.046, .215), (.052, .235), (.072, .28), (.078, .32), (.068, .37), (.045, .43), (.03, .5), (.028, .55), (.035, .6), (.048, .615), (.034, .63), (.04, .65), (.058, .665), (.058, .68)], 20, x, 0, 0))
        o.append(box(st, .125, .125, .045, x, 0, .678, bevel=.008))
    return o


def striped(key, a, b_, every=.3, kind='canvas'):
    m = cloth(kind, a, key=key)
    if '_striped' not in m:
        m['_striped'] = 1; N, L = m.node_tree.nodes, m.node_tree.links; bs = next(n for n in N if n.type == 'BSDF_PRINCIPLED'); was = bs.inputs[0].links[0].from_socket
        t = N.new('ShaderNodeTexCoord'); x = N.new('ShaderNodeSeparateXYZ'); L.new(t.outputs['Object'], x.inputs[0])

        def math_(op, p, q):
            n = N.new('ShaderNodeMath'); n.operation = op
            for i, v in enumerate((p, q)):
                if hasattr(v, 'links'): L.new(v, n.inputs[i])
                else: n.inputs[i].default_value = v
            return n.outputs[0]
        u = math_('DIVIDE', math_('PINGPONG', math_('ADD', x.outputs[0], every * 10 + every * .25), every / 2), every / 2)
        f = math_('LESS_THAN', u, .5)
        second = cloth(kind, b_, key=key + '_b')
        n2 = next(n for n in second.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        # the second colour, built from the same weave so both stripes keep their texture
        c = srgb(b_); c0 = srgb(a)
        ratio = N.new('ShaderNodeMix'); ratio.data_type = 'RGBA'; ratio.blend_type = 'MULTIPLY'; ratio.inputs[0].default_value = 1; L.new(was, ratio.inputs[6]); ratio.inputs[7].default_value = (c[0] / c0[0], c[1] / c0[1], c[2] / c0[2], 1)
        mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; L.new(f, mx.inputs[0]); L.new(was, mx.inputs[6]); L.new(ratio.outputs[2], mx.inputs[7]); L.new(mx.outputs[2], bs.inputs[0])
    return m


def awning():
    """A wall awning, 2.4 m: striped canvas sagging between iron arms, side cheeks and a scalloped edge."""
    ir = iron(); o = []; W, D = 2.4, .95; zb, zf = .82, .34; yb, yf = .45, -.5
    canvas = striped('awning', '#d8cbaa', '#8a2a22', every=.3)

    def roof(u, v):  # v 0 at the wall, 1 at the front bar
        x = (u - .5) * W; bay = abs(math.sin(u * math.pi * 3))
        sag = .055 * bay * math.sin(v * math.pi * .9) + .03 * math.sin(v * math.pi) + .004 * math.sin(31 * u) * v
        return (x, yb + (yf - yb) * v, zb + (zf - zb) * v - sag + .012)
    o.append(grid(canvas, 1, 1, 48, 14, roof, thick=.006))
    drop = lambda u: .12 + .06 * abs(math.sin(u * math.pi * 12)) ** .6

    def valance(u, v):
        p = roof(u, 1); return (p[0], p[1] - .012 - .012 * math.sin(u * math.pi * 36) * v, p[2] + .008 - drop(u) * v)
    o.append(grid(canvas, 1, 1, 96, 3, valance, thick=.005))
    hem = cloth('cotton', '#7a241e', key='hem')
    o.append(tube(hem, [valance(i / 96, 1) for i in range(97)], .008, 5))
    for s in (-1, 1):
        u = .5 + s * .5

        def cheek(a, b, u=u, s=s):
            top = roof(u, a); low = top[2] - (.02 + (zb - zf - .02) * 0 + (top[2] - (zf - .05)) * 1) * b
            return (top[0] + s * .004, top[1], top[2] * (1 - b) + min(top[2], zf - .02 - .035 * abs(math.sin(a * math.pi * 5))) * b)
        o.append(grid(canvas, 1, 1, 20, 8, (lambda a, b, c=cheek, s=s: c(a, b) if s > 0 else c(1 - a, b)), thick=.005))
        x = s * (W / 2 - .02)
        o.append(tube(ir, [(x, yb, zb), (x, yf, zf)], .013, 8))
        o.append(tube(ir, [(x, yb, .02), (x, yf + .03, zf - .03)], .013, 8))
        o.append(box(ir, .045, .02, .16, x, yb + .018, -.04, bevel=.006)); o.append(box(ir, .045, .02, .11, x, yb + .018, zb - .06, bevel=.006))
        at = lambda u_, v, x=x: (x, u_, v)
        scroll(o, ir, yb - .14, .15, .09, math.pi * .2, 1.5, at, .008)
        for a in (.02, zb): o.append(lathe(ir, [(.016, 0), (.012, .008), (0, .012)], 10, x, yb, a, axis='y'))
    o.append(tube(ir, [(-W / 2 - .02, yf, zf), (W / 2 + .02, yf, zf)], .015, 10))
    o.append(tube(ir, [(-W / 2 - .02, yb, zb + .015), (W / 2 + .02, yb, zb + .015)], .022, 10))
    for s in (-1, 1): o.append(lathe(ir, [(0, -.03), (.02, -.02), (.026, 0), (.02, .012), (0, .016)], 12, s * (W / 2 + .03), yf, zf, axis='x'))
    for x in (-.4, .4): o.append(tube(ir, [(x, yb, zb), (x, (yb + yf) / 2, (zb + zf) / 2 - .06), (x, yf, zf)], .01, 8, smooth_path=4))
    return o


def leaf(m, r, rnd, p, tilt, turn):
    """A round scalloped geranium leaf, cupped."""
    n = 14
    pts = [(r * (1 + .09 * math.cos(a * 7)) * math.cos(a), r * (1 + .09 * math.cos(a * 7)) * math.sin(a)) for a in (.35 + i * (2 * math.pi - .7) / (n - 1) for i in range(n))] + [(r * .12, 0)]
    o = extrude(m, pts, .0016, 'z', smooth=60)
    for v in o.data.vertices: v.co.z += .28 * (v.co.x ** 2 + v.co.y ** 2) / r
    return move(o, *p, rx=tilt, rz=turn)


def bloom(o, m, p, rnd):
    for k in range(9):
        a = rnd.uniform(0, 6.3); rr = .028 * math.sqrt(k / 8); c = Vector(p) + Vector((rr * math.cos(a), rr * math.sin(a), .018 * (1 - k / 9) + rnd.uniform(-.004, .004)))
        pts = [(.015 * (.55 + .45 * abs(math.cos(t * 2.5))) * math.cos(t), .015 * (.55 + .45 * abs(math.cos(t * 2.5))) * math.sin(t)) for t in (i * 2 * math.pi / 10 for i in range(10))]
        q = extrude(m, pts, .002, 'z', smooth=60); move(q, c.x, c.y, c.z, rx=(c.y - p[1]) * -14, ry=(c.x - p[0]) * 14, rz=rnd.uniform(0, 1.2)); o.append(q)


def stone_urn():
    """A carved stone urn on its pedestal block, planted with a red geranium."""
    st = stone(); o = []
    o.append(box(st, .36, .36, .06, 0, 0, 0, bevel=.01)); o.append(box(st, .3, .3, .17, 0, 0, .06, bevel=.008))
    for k in range(4):
        h_ = [box(st, .21, .012, .1, 0, -.152, .095, bevel=.005), box(st, .16, .012, .06, 0, -.158, .115, bevel=.004)]; move(h_, rz=k * math.pi / 2); o += h_
    o.append(box(st, .34, .34, .035, 0, 0, .23, bevel=.012, seg=2))
    o.append(lathe(st, [(.12, .265), (.12, .285), (.075, .31), (.055, .345), (.07, .365), (.085, .375), (.165, .42), (.2, .48), (.212, .55), (.19, .57), (.19, .585), (.205, .61), (.245, .655), (.262, .66), (.262, .685), (.23, .692), (.205, .67), (.19, .64), (0, .64)], 40, smooth=45))
    for k in range(16):  # gadrooning round the belly
        a = k * math.pi / 8
        o.append(tube(st, [(math.cos(a) * r, math.sin(a) * r, z) for r, z in ((.09, .385), (.165, .43), (.198, .485), (.207, .545))], .016, 8, smooth_path=3, radii=[.006, .018, .022, .01]))
    for s in (-1, 1): o.append(tube(st, [(s * .19, 0, .59), (s * .28, 0, .6), (s * .29, 0, .53), (s * .22, 0, .5)], .018, 8, smooth_path=4))
    o.append(lathe(mat('soil', '#2a1d13', rough=1, noise_bump=1.0, noise_scale=40, spots=.3, spot_color='#171009'), [(.195, 0), (.12, .02), (0, .028)], 24, 0, 0, .645))
    rnd = random.Random(7)
    g = [mat('leaf%d' % i, c, rough=.6, spots=.25, spot_color=s, spot_scale=40, grime=.4, noise_bump=.3, noise_scale=90) for i, (c, s) in enumerate((('#41672c', '#2a4a20'), ('#567c34', '#6b5a2a'), ('#2f5224', '#1e3818')))]
    stem = mat('stem', '#4f6a2c', rough=.7)
    for i in range(62):
        a = i * 2.39996; rr = .03 + .235 * math.sqrt(i / 62); z = .83 - rr * .5 + rnd.uniform(-.045, .04)
        p = (rr * math.cos(a), rr * math.sin(a), z)
        o.append(leaf(g[i % 3], rnd.uniform(.043, .062), rnd, p, rnd.uniform(.15, .75), a + math.pi / 2))
        if i % 3 == 0: o.append(tube(stem, [(p[0] * .3, p[1] * .3, .65), (p[0] * .75, p[1] * .75, z - .05), p], .004, 4, smooth_path=3))
    red = [mat('petal%d' % i, c, rough=.5, grime=.3) for i, c in enumerate(('#b3161a', '#cf2a20'))]
    for i in range(13):
        a = i * 2.39996 + .8; rr = .02 + .18 * math.sqrt(i / 13); p = (rr * math.cos(a), rr * math.sin(a), .925 - rr * .45 + rnd.uniform(-.025, .03))
        o.append(tube(stem, [(p[0] * .25, p[1] * .25, .65), (p[0] * .7, p[1] * .7, p[2] - .12), p], .005, 5, smooth_path=4))
        bloom(o, red[i % 2], p, rnd)
    return o


def garden_bench():
    """A park bench: scrolled wrought-iron ends, weathered slats for seat and back, bolt heads."""
    ir = iron(); o = []; W = 1.55
    slat = paint('#3f5a44', over='#8a6c48', chips=.55, rough=.55, key='slat')
    for x in (-W / 2 + .04, 0, W / 2 - .04):
        at = lambda u, v, x=x: (x, u, v)
        bar(o, ir, [(-.25, .012), (-.21, .1), (-.2, .25), (-.235, .38), (-.21, .42), (0, .41), (.17, .4), (.2, .43), (.245, .6), (.3, .86), (.29, .9), (.25, .895)], at, .016, 8, 5)
        bar(o, ir, [(.27, .012), (.21, .12), (.16, .25), (.17, .4)], at, .016, 8, 5)
        bar(o, ir, [(-.19, .2), (-.05, .27), (.08, .27), (.17, .2)], at, .01, 6, 5)
        scroll(o, ir, -.09, .34, .055, math.pi * .2, 1.5, at, .008); scroll(o, ir, .07, .34, .055, math.pi * .8, -1.5, at, .008)
        for y in (-.25, .27): o.append(lathe(ir, [(.028, 0), (.03, .008), (.018, .018), (0, .02)], 12, x, y, 0))
        if x:
            bar(o, ir, [(.2, .63), (.02, .66), (-.17, .65), (-.245, .6), (-.225, .55), (-.18, .56), (-.18, .59)], at, .017, 8, 5)
            bar(o, ir, [(-.19, .42), (-.215, .52), (-.19, .63)], at, .012, 8, 4)
            scroll(o, ir, -.09, .53, .075, -math.pi * .6, 1.6, at, .008)
    r = random.Random(3)
    for k in range(5):
        y = -.19 + k * .087; o.append(box(slat, W + .03, .068, .026, 0, y, .418 - .004 * k + r.uniform(-.002, .002), bevel=.008, grain='x'))
    for k in range(4):
        z = .5 + k * .105; y = .205 + (z - .47) * .21
        o.append(box(slat, W + .03, .024, .082, 0, y - .018, z, bevel=.008, grain='x', rot=Matrix.Rotation(-.2, 3, 'X')))
    for x in (-W / 2 + .04, 0, W / 2 - .04):
        for k in range(5): o.append(lathe(ir, [(.011, 0), (.008, .005), (0, .007)], 8, x, -.19 + k * .087, .444 - .004 * k))
        for k in range(4): z = .541 + k * .105; o.append(move(lathe(ir, [(.011, 0), (.008, .005), (0, .007)], 8), x, .205 + (z - .47) * .21 - .033, z, rx=math.pi / 2))
    return o


def wall_lantern():
    """A four-pane iron lantern on a scrolled wall bracket, milk glass, ventilated cap."""
    ir = iron(); br = metal('brass'); o = []; y0 = -.2
    glass = mat('milk_glass', '#f0e3bd', rough=.14, grime=.45, grime_color='#7a5c30', grime_dist=.03)
    plate = [(-.05, .1), (.05, .1), (.065, .16), (.055, .4), (.065, .5), (0, .55), (-.065, .5), (-.055, .4), (-.065, .16)]
    o.append(extrude(ir, plate, .018, 'y', 0, .13, 0, bevel=.005))
    for z in (.15, .48): o.append(move(lathe(br, [(.012, 0), (.009, .006), (0, .009)], 10), 0, .12, z, rx=math.pi / 2))
    at = lambda u, v: (0, u, v)
    bar(o, ir, [(.12, .45), (.0, .53), (-.12, .545), (y0, .52), (y0, .49)], at, .012, 8, 6)
    bar(o, ir, [(.12, .18), (.03, .25), (-.05, .4), (-.11, .535)], at, .009, 6, 6)
    scroll(o, ir, .03, .46, .05, math.pi * .5, 1.5, at, .0065)
    scroll(o, ir, .07, .2, .042, math.pi * 1.2, 1.4, at, .0065)
    sq = lambda w, z: [(sx * w, y0 + sy * w, z) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    wb, wt, zb, zt = .072, .105, .17, .4
    # panes
    for k in range(4):
        h_ = [extrude(glass, [(-wb + .006, zb), (wb - .006, zb), (wt - .006, zt), (-wt + .006, zt)], .004, 'y', 0, 0, 0)]
        for v in h_[0].data.vertices: v.co.y -= wb + (wt - wb) * (v.co.z - zb) / (zt - zb)
        move(h_, rz=k * math.pi / 2); move(h_, 0, y0, 0); o += h_
    B_, T_ = sq(wb, zb), sq(wt, zt)
    for i in range(4):
        o.append(tube(ir, [B_[i], T_[i]], .0095, 8))
        o.append(tube(ir, [B_[i], B_[(i + 1) % 4]], .0095, 8)); o.append(tube(ir, [T_[i], T_[(i + 1) % 4]], .0095, 8))
        m0 = [(a + b) / 2 for a, b in zip(T_[i], T_[(i + 1) % 4])]; m1 = [(a + b) / 2 for a, b in zip(B_[i], B_[(i + 1) % 4])]
        o.append(tube(ir, [m1, m0], .0045, 6))
    # cap: a flared pyramid roof, chimney and finial
    o.append(move(lathe(ir, [(.168, 0), (.17, .008), (.1, .04), (.05, .075), (.045, .085)], 4, smooth=20), 0, y0, zt + .002, rz=0)); o[-1].data.transform(Matrix.Translation((0, y0, 0)) @ Matrix.Rotation(math.pi / 4, 4, 'Z') @ Matrix.Translation((0, -y0, 0)))
    o.append(lathe(ir, [(.04, 0), (.04, .028), (.062, .03), (.035, .052), (.012, .06), (.02, .075), (.012, .088), (0, .1)], 20, 0, y0, zt + .083))
    o.append(tube(ir, [(0, y0, zt + .18), (0, y0, .5)], .007, 8))
    # base and drip
    o.append(lathe(ir, [(0, .075), (.008, .08), (.018, .1), (.008, .115), (.04, .135), (.085, .158), (.1, .17), (0, .17)], 20, 0, y0, 0))
    o.append(lathe(br, [(.024, 0), (.026, .02), (.012, .032), (.01, .045), (0, .046)], 14, 0, y0, zb))
    o.append(lathe(mat('flame_glass', '#ffd98a', rough=.1, grime=0), [(.012, 0), (.022, .028), (.016, .055), (.005, .08), (0, .086)], 14, 0, y0, zb + .045))
    return o


def large_shutters():
    """A pair of tall louvred shutters in weathered green, with strap hinges, a latch and stays."""
    pt = paint('#35604e', over='#8a7458', chips=.6, rough=.5, key='shutter'); ir = iron(); o = []; W, H, t = .56, 1.7, .045
    for s in (-1, 1):
        leaf_ = []; cx = s * (W / 2 + .006)
        for dx in (-W / 2 + .035, W / 2 - .035): leaf_.append(box(pt, .07, t, H, cx + dx, 0, 0, bevel=.006, grain='z'))
        for z, h in ((0, .12), (.72, .085), (H - .085, .085)): leaf_.append(box(pt, W - .13, t - .004, h, cx, 0, z, bevel=.005, grain='x'))
        for z0, z1 in ((.12, .72), (.805, H - .085)):
            n = int((z1 - z0) / .052)
            for i in range(n):
                z = z0 + (i + .5) * (z1 - z0) / n
                leaf_.append(box(pt, W - .13, .012, .056, cx, 0, z - .028, bevel=.003, grain='x', rot=Matrix.Rotation(.75, 3, 'X')))
            for dz in (z0 + .002, z1 - .016): leaf_.append(box(pt, W - .13, .012, .014, cx, -t / 2, dz, bevel=.005, grain='x'))
        leaf_.append(box(pt, .02, .012, (.72 - .12) * .8, cx, -t / 2 - .016, .18, bevel=.004, grain='z'))
        hx = s * (W + .006)
        for z in (.2, H - .24):
            leaf_.append(extrude(ir, [(0, -.025), (-s * .2, -.012), (-s * .235, 0), (-s * .2, .012), (0, .025)], .006, 'y', hx, -t / 2 - .003, z, bevel=.0015))
            for k in (.035, .1, .17): leaf_.append(move(lathe(ir, [(.01, 0), (.008, .005), (0, .007)], 8), hx - s * k, -t / 2 - .006, z, rx=math.pi / 2))
            leaf_.append(rod(ir, .014, .085, hx + s * .008, -t / 2 - .006, z - .042))
        o += leaf_
    o.append(box(ir, .11, .01, .024, .0, -t / 2 - .016, .775, bevel=.003))
    for x in (-.04, .045): o.append(box(ir, .018, .02, .042, x, -t / 2 - .008, .766, bevel=.004))
    o.append(tube(ir, [(.04, -t / 2 - .02, .787), (.04, -t / 2 - .04, .8), (.04, -t / 2 - .03, .825)], .005, 6, smooth_path=3))
    return o


ITEMS = {
    'iron_table': dict(build=iron_table, label='Iron cafe table', tris=3600, density=1.1, spots=[dict(verb='drink', at=[0, 0, .65], face=180)]),
    'iron_chair': dict(build=iron_chair, label='Iron cafe chair', tris=4200, density=1.1, spots=[dict(verb='sit', at=[0, .46, .02], face=0)]),
    'balustrade': dict(build=balustrade, label='Stone balustrade', tris=3600, density=.85),
    'awning': dict(build=awning, label='Striped awning', tris=4200, density=.8, solid=False),
}
