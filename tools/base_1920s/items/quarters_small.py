"""The small things of the officer's quarters: washstand, humidor, sabre on its stand, valve wireless with its horn,
field glasses and luggage. (Globe, ashtray, map and lamp are quarters_desk.)"""
import math, random
from parts import *
import bake as B


def dwood(**o): return wood('mahogany', **{'color': '#4a2016', 'wear': .25, 'wear_color': '#86502e', 'rough': .3, 'rough_var': .05, 'grime': .4, **o})
def brass(): return metal('brass', spots=.12, wear=.35)


def mottled(key, a, b_, scale=5, lo=.48, hi=.52, rough=.4, veins=False, detail=9, distort=0.0):
    """Two colours laid by noise in space: sea and land, or the veins of a marble."""
    m = mat(key, a, rough=rough, grime=.35)
    if '_mottled' not in m:
        m['_mottled'] = 1; N, L = m.node_tree.nodes, m.node_tree.links; bs = next(n for n in N if n.type == 'BSDF_PRINCIPLED'); was = bs.inputs[0].links[0].from_socket
        t = N.new('ShaderNodeTexCoord'); n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; n.inputs['Distortion'].default_value = distort; L.new(t.outputs['Object'], n.inputs['Vector'])
        r = N.new('ShaderNodeValToRGB'); e = r.color_ramp.elements
        e[0].position = lo; e[0].color = (0, 0, 0, 1); e[1].position = (lo + hi) / 2 if veins else hi; e[1].color = (1, 1, 1, 1)
        if veins: k = e.new(hi); k.color = (0, 0, 0, 1)
        L.new(n.outputs[0], r.inputs[0])
        mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; L.new(r.outputs[0], mx.inputs[0]); L.new(was, mx.inputs[6]); mx.inputs[7].default_value = srgb(b_); L.new(mx.outputs[2], bs.inputs[0])
    return m


def ring(m, r, x, y, z, rt, plane='z', n=28, seg=8):
    p = [(r * math.cos(a), r * math.sin(a)) for a in (i * 2 * math.pi / n for i in range(n))]
    pts = [(x + u, y + v, z) if plane == 'z' else (x + u, y, z + v) if plane == 'y' else (x, y + u, z + v) for u, v in p]
    return tube(m, pts, rt, seg, closed=True)


def turned_leg(m, x, y, h, r=.028):
    return lathe(m, [(0, 0), (r * .55, 0), (r * .8, .03), (r * .5, .06), (r * .75, .09), (r, h * .32), (r * .6, h * .55), (r * 1.05, h * .7), (r * .65, h * .74), (r * .9, h * .8), (r * .9, h)], 12, x, y, 0)


def washstand():
    """Marble-topped washstand: basin and flowered jug, splashback, a towel over the side rail, soap dish."""
    m = dwood(); br = brass(); o = []; W, D, H = .82, .46, .8
    marble = mottled('marble', '#d8d4ca', '#8d8a86', scale=3.2, lo=.47, hi=.55, rough=.16, veins=True, distort=1.6)
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = sx * (W / 2 - .045), sy * (D / 2 - .045)
            o.append(turned_leg(m, x, y, H - .17, .028)); o.append(box(m, .06, .06, .15, x, y, H - .17, bevel=.005))
    for s in (-1, 1): o.append(box(m, W - .14, .022, .13, 0, s * (D / 2 - .045), H - .155, bevel=.003, grain='x')); o.append(box(m, .022, D - .14, .13, s * (W / 2 - .045), 0, H - .155, bevel=.003, grain='y'))
    f = -D / 2 + .034
    o.append(box(m, W - .2, .014, .09, 0, f - .006, H - .137, bevel=.004, grain='x'))
    for s in (-1, 1):
        o.append(lathe(br, [(.017, 0), (.014, .006), (.007, .01), (.008, .02), (.016, .028), (.012, .036), (0, .038)], 14, s * .17, 0, 0, axis='y')); o[-1].data.transform(Matrix.Scale(-1, 4, (0, 1, 0))); o[-1].data.flip_normals(); move(o[-1], 0, f - .012, H - .092)
    o.append(box(m, W - .1, D - .1, .022, 0, 0, .22, bevel=.006, grain='x'))
    o.append(box(marble, W + .03, D + .03, .032, 0, 0, H - .022, bevel=.01, seg=2))
    top = H + .01
    back = [(-W / 2, 0), (W / 2, 0), (W / 2, .12), (W / 2 - .06, .14), (.22, .15), (.12, .21), (0, .23), (-.12, .21), (-.22, .15), (-W / 2 + .06, .14), (-W / 2, .12)]
    o.append(extrude(marble, back, .026, 'y', 0, D / 2 - .012, top, bevel=.006))
    china = mat('china', '#e4ded0', rough=.12, grime=.5, grime_dist=.03)
    blue = mat('china_blue', '#32496e', rough=.15)
    bx = -.12
    o.append(lathe(china, [(0, 0), (.09, 0), (.1, .012), (.15, .055), (.18, .1), (.192, .108), (.188, .116), (.172, .11), (.14, .065), (.09, .028), (0, .022)], 36, bx, -.03, top, smooth=50))
    o.append(ring(blue, .1855, bx, -.03, top + .1125, .0036, 'z', 36, 6)); o.append(ring(blue, .158, bx, -.03, top + .076, .002, 'z', 36, 5))
    jug = B.ph_model('jug_01'); move(jug, .23, .05, top, rz=math.radians(200)); o.append(jug)
    o.append(lathe(china, [(0, 0), (.05, 0), (.062, .02), (.055, .022), (.046, .01), (0, .008)], 24, .24, -.14, top))
    o.append(cushion(mat('soap', '#c9b36a', rough=.35), .07, .045, .024, .24, -.14, top + .008, puff=.6, n=5, square=4))
    # the towel rail and its towel
    rx = W / 2 + .07
    for y in (-D / 2 + .06, D / 2 - .06):
        o.append(tube(br, [(W / 2 - .045, y, H - .09), (rx, y, H - .09)], .009, 8)); o.append(lathe(br, [(0, -.016), (.014, -.006), (.014, .006), (0, .016)], 12, rx, y, H - .09))
    o.append(tube(br, [(rx, -D / 2 + .06, H - .09), (rx, D / 2 - .06, H - .09)], .008, 10))

    def towel(u, v):
        y = -.14 + .28 * u + .006 * math.sin(9 * v); r = .016
        s = v * .86  # front hang .5, over the bar, back .3
        fold = .008 * math.sin(u * math.pi * 5) * min(1, abs(s - .5) * 6)
        if s < .48: return (rx + r + fold, y, H - .09 - (.48 - s))
        if s < .53: a = (s - .48) / .05 * math.pi; return (rx + r * math.cos(a), y, H - .09 + r * math.sin(a))
        return (rx - r - fold * .4, y, H - .09 - (s - .53))
    o.append(grid(cloth('towel', '#d8d2c0'), 1, 1, 20, 44, towel, thick=.006))
    for k in (.05, .09):
        o.append(grid(cloth('cotton', '#7a2a24', key='towel_band'), 1, 1, 20, 2, lambda u, v: (lambda p: (p[0] + .0015, p[1], p[2]))(towel(u, k + v * .02))))
    return o


def cigar(o, x, y, z, rz, L_=.14, r=.0095, lit=False, key='cigar'):
    leaf = mat('cigar_leaf', '#5c341c', rough=.65, spots=.3, spot_color='#3a1e0e', spot_scale=60, noise_bump=.5, noise_scale=90, grime=.3)
    body = [(0, -L_ / 2), (r * .75, -L_ / 2 + .001), (r, -L_ / 2 + .012), (r, L_ / 2 - .02), (r * .8, L_ / 2 - .006), (0, L_ / 2)]
    if lit: body = [(0, -L_ / 2), (r * .96, -L_ / 2), (r, L_ / 2 - .02), (r * .8, L_ / 2 - .006), (0, L_ / 2)]
    p = [lathe(leaf, body, 10, axis='x'), lathe(metal('gold', key='band', wear=.2), [(r + .0008, -.008), (r + .0012, 0), (r + .0008, .008)], 10, axis='x')]
    move(p[1], L_ * .2); p.append(move(lathe(mat('band_red', '#8a1c14', rough=.4), [(r + .0016, -.003), (r + .0016, .003)], 10, axis='x'), L_ * .2))
    if lit:
        p.append(move(lathe(mat('ember', '#d9561a', rough=.8, spots=.4, spot_color='#20100a', spot_scale=200), [(r * .95, 0), (r * .9, .006)], 10, axis='x'), -L_ / 2 - .006))
        p.append(move(lathe(mat('ash', '#a9a49a', rough=1, spots=.4, spot_color='#55524c', spot_scale=150, noise_bump=.8, noise_scale=200), [(0, -.022), (r * .55, -.021), (r * .9, -.012), (r * .95, 0), (0, 0)], 10, axis='x'), -L_ / 2 - .006))
    move(p, x, y, z, rz=rz); o.extend(p)


def humidor():
    """An open cedar-lined cigar box: two layers of banded cigars, brass corners, hinges and lock."""
    m = dwood(); cedar = wood('pine', key='cedar', color='#9a5c34', rough=.6, wear=.1); br = brass(); o = []; W, D, H, t = .36, .23, .095, .014
    o.append(box(m, W, D, .016, 0, 0, 0, bevel=.004, grain='x'))
    for s in (-1, 1):
        o.append(box(m, W - .008, t, H - .016, 0, s * (D / 2 - .004 - t / 2), .016, bevel=.0025, grain='x'))
        o.append(box(m, t, D - .008 - 2 * t, H - .016, s * (W / 2 - .004 - t / 2), 0, .016, bevel=.0025, grain='y'))
        o.append(box(cedar, W - .04, .005, H - .006, 0, s * (D / 2 - .022), .016, grain='x')); o.append(box(cedar, .005, D - .05, H - .006, s * (W / 2 - .022), 0, .016, grain='y'))
    o.append(box(cedar, W - .04, D - .04, .004, 0, 0, .016, grain='x'))
    r = random.Random(4)
    for layer in (0, 1):
        for i in range(12 if layer == 0 else 8):
            y_ = -D / 2 + .034 + i * .0196 if layer == 0 else -D / 2 + .044 + i * .0196 + .02
            x_ = -W / 2 + .04 + i * .0196 if False else None
            cigar(o, r.uniform(-.008, .008), y_ - (0 if layer == 0 else .012), .05 + layer * .02, 0 if i % 5 else .012, L_=.29, r=.0096)
    o.append(box(cedar, .007, D - .05, .074, -W * .19, 0, .019, grain='y')) if False else None
    # the lid, thrown back
    lid = [box(m, W, D, .02, 0, 0, 0, bevel=.006, seg=2, grain='x'), box(cedar, W - .045, D - .045, .006, 0, 0, -.004, grain='x')]
    for ins in (.028,):
        for s in (-1, 1): lid.append(box(br, W - 2 * ins, .003, .0012, 0, s * (D / 2 - ins), .0198)); lid.append(box(br, .003, D - 2 * ins, .0012, s * (W / 2 - ins), 0, .0198))
    lid.append(extrude(br, [(-.04, -.018), (.04, -.018), (.05, 0), (.04, .018), (-.04, .018), (-.05, 0)], .002, 'z', 0, 0, .021, bevel=.0006))
    a = math.radians(105)
    M = Matrix.Translation((0, D / 2 - .002, H + .004)) @ Matrix.Rotation(-a, 4, 'X') @ Matrix.Translation((0, D / 2, 0)) @ Matrix.Rotation(0, 4, 'X')
    Mclosed = Matrix.Translation((0, -D, 0))
    for q in lid: q.data.transform(Matrix.Translation((0, D / 2 - .002, H + .002)) @ Matrix.Rotation(-a, 4, 'X') @ Matrix.Translation((0, -D / 2, 0)))
    o += lid
    for s in (-1, 1): o.append(rod(br, .006, .05, s * W * .3 - .025, D / 2 - .002, H + .001, axis='x')); o.append(box(br, .05, .003, .03, s * W * .3, D / 2 - .002, H - .032))
    o.append(box(br, .04, .004, .032, 0, -D / 2 + .001, H - .04, bevel=.001)); o.append(box(mat('hole', '#0d0a08'), .005, .003, .012, 0, -D / 2 - .002, H - .031))
    for sx in (-1, 1):
        for sy in (-1, 1):
            o.append(box(br, .028, .003, .03, sx * (W / 2 - .016), sy * (D / 2 - .0035), .002, bevel=.001)); o.append(box(br, .003, .028, .03, sx * (W / 2 - .0035), sy * (D / 2 - .016), .002, bevel=.001))
    return o


def sword_stand():
    """A sabre in its black scabbard and gilt fittings, resting on a two-cradle mahogany stand."""
    m = dwood(); gilt = metal('gold', wear=.35); o = []; L_ = 1.02
    o.append(box(m, .86, .2, .035, 0, 0, 0, bevel=.012, seg=2, grain='x')); o.append(box(m, .8, .16, .018, 0, 0, .035, bevel=.007, grain='x'))
    for sx in (-1, 1):
        x = sx * .27
        up = [(-.07, 0), (.07, 0), (.045, .04), (.025, .09), (.028, .15), (.055, .2), (.05, .225), (.028, .215), (.012, .185), (-.012, .185), (-.028, .215), (-.05, .225), (-.055, .2), (-.028, .15), (-.025, .09), (-.045, .04)]
        o.append(extrude(m, up, .035, 'x', x, 0, .05, bevel=.007))
        o.append(lathe(gilt, [(.012, 0), (.008, .006), (0, .009)], 10, x + sx * .02, 0, .1, axis='x') if sx > 0 else lathe(gilt, [(0, -.009), (.008, -.006), (.012, 0)], 10, x - .02, 0, .1, axis='x'))
    o.append(extrude(gilt, [(-.07, -.012), (.07, -.012), (.08, 0), (.07, .012), (-.07, .012), (-.08, 0)], .002, 'y', 0, -.101, .018))
    lea = leather('#14100e', key='scabbard', rough=.3, wear=.3, wear_color='#4a3a30', bump=.25)
    sag = lambda t: -.055 * (t - .45) ** 2 * 1.4
    Z = .254
    pts = [(-.44 + .72 * t, 0, Z + .018 + sag(t) + .012) for t in (i / 16 for i in range(17))]
    o.append(tube(lea, pts, .019, 12, radii=[.012] + [.016 + .003 * i / 16 for i in range(1, 17)], flat=1.0))
    o.append(tube(gilt, pts[:2] + [pts[2]], .017, 12, radii=[.011, .0185, .019]))
    o.append(lathe(gilt, [(0, -.028), (.006, -.022), (.012, -.008), (.0125, .004)], 10, pts[0][0], 0, pts[0][2], axis='x'))
    for i in (5, 12):
        p, q = pts[i], pts[i + 1]; o.append(tube(gilt, [p, q], .0215, 14)); o.append(ring(gilt, .011, p[0] + .02, 0, p[2] - .027, .0028, 'y', 14, 6))
    end = Vector(pts[-1])
    o.append(tube(gilt, [end - Vector((.03, 0, 0)), end + Vector((.004, 0, 0))], .022, 14))
    gx = end.x + .012; gz = end.z
    o.append(move(lathe(gilt, [(0, -.008), (.03, -.006), (.036, 0), (.03, .006), (0, .008)], 20, axis='x'), gx, 0, gz))
    o.append(tube(gilt, [(gx, 0, gz + .03), (gx - .012, 0, gz + .052), (gx - .028, 0, gz + .06)], .007, 8, radii=[.009, .007, .009], smooth_path=3))
    grip = mat('grip', '#d8cfb6', rough=.3, grime=.7, grime_dist=.01)
    gp = [(gx + .008 + .11 * t, 0, gz - .012 * t * t) for t in (i / 6 for i in range(7))]
    o.append(tube(grip, gp, .016, 12, radii=[.017, .015, .0155, .016, .0155, .015, .016]))
    for i in range(1, 12): p = Vector(gp[0]).lerp(Vector(gp[-1]), i / 12); o.append(ring(gilt, .0165, p.x, 0, gz - .012 * (i / 12) ** 2, .0022, 'x', 12, 5))
    pe = Vector(gp[-1])
    o.append(move(lathe(gilt, [(.017, 0), (.022, .012), (.018, .03), (.008, .037), (.009, .045), (0, .048)], 16, axis='x'), pe.x, 0, pe.z))
    o.append(tube(gilt, [(pe.x + .032, 0, pe.z - .012), (pe.x + .012, 0, pe.z - .06), (pe.x - .055, 0, pe.z - .068), (gx + .012, 0, gz - .052), (gx, 0, gz - .03)], .0058, 8, smooth_path=5))
    cord = cloth('cotton', '#a8842e', key='cord', rough=.5)
    o.append(tube(cord, [(pe.x + .025, -.012, pe.z - .02), (pe.x + .02, -.04, pe.z - .07), (pe.x + .03, -.06, pe.z - .14)], .0042, 6, smooth_path=5))
    o.append(lathe(cord, [(0, -.075), (.018, -.07), (.012, -.025), (.005, -.018), (.011, -.008), (0, 0)], 12, pe.x + .03, -.06, pe.z - .138))
    return o


def radio_set():
    """A breadboard wireless: ebonite panel with three dials, valves and coils on the board, and its swan-neck horn."""
    m = dwood(); br = brass(); eb = mat('ebonite', '#171312', rough=.22, spots=.06, spot_color='#3a2c22', grime=.5); ni = metal('nickel'); o = []
    bx = -.14
    o.append(box(m, .46, .26, .03, bx, 0, .012, bevel=.008, seg=2, grain='x'))
    for sx in (-1, 1):
        for sy in (-1, 1): o.append(lathe(eb, [(.018, 0), (.02, .008), (.014, .012)], 10, bx + sx * .2, sy * .1, 0))
    o.append(box(eb, .44, .014, .19, bx, -.105, .042, bevel=.005, seg=2))
    for sx in (-1, 1): o.append(extrude(br, [(0, 0), (.09, 0), (0, .12)], .006, 'x', bx + sx * .2, -.098, .042))
    for i, x in enumerate((-.14, 0, .14)):
        x += bx; z = .15 if i != 1 else .165; R = .05 if i != 1 else .044
        o.append(move(lathe(ni, [(R, 0), (R, .006), (R * .9, .009), (0, .009)], 28), x, -.112, z, rx=math.pi / 2))
        for k in range(21):
            a = -2.1 + k * .21
            o.append(move(box(mat('tick', '#15120f', grime=0), .0018, .001, .012 if k % 5 == 0 else .007, 0, 0, R * .9 - (.012 if k % 5 == 0 else .007) - .002), x, -.1216, z, ry=a))
        o.append(move(lathe(eb, [(R * .52, 0), (R * .55, .006), (R * .42, .012), (R * .38, .028), (R * .32, .033), (0, .034)], 20), x, -.121, z, rx=math.pi / 2))
        o.append(box(mat('mark', '#e8e2d0', grime=0), .003, .002, R * .35, x, -.156, z))
    for i, x in enumerate((-.17, -.11, -.05, .05, .11, .17)):
        o.append(lathe(br, [(.008, 0), (.008, .008), (.004, .01), (.005, .018), (0, .02)], 10, 0, 0, 0, axis='y')); o[-1].data.transform(Matrix.Scale(-1, 4, (0, 1, 0))); o[-1].data.flip_normals(); move(o[-1], bx + x, -.112, .066)
    glass = mat('valve_glass', '#4a4038', rough=.04, metal=.6, grime=.1)
    for x in (-.11, 0, .11):
        x += bx
        o.append(lathe(eb, [(.03, 0), (.03, .014), (.026, .018)], 20, x, .03, .042))
        o.append(lathe(br, [(.021, 0), (.022, .024), (.019, .028)], 20, x, .03, .058))
        o.append(lathe(glass, [(.018, 0), (.026, .02), (.028, .045), (.022, .068), (.01, .08), (.003, .088), (0, .09)], 20, x, .03, .086, smooth=180))
    cop = metal('copper')
    for x in (-.19, .19):
        o.append(rod(m, .027, .09, bx + x, .06, .042))
        for k in range(9): o.append(ring(cop, .029, bx + x, .06, .055 + k * .008, .0032, 'z', 16, 5))
    wire = cloth('cotton', '#7a1f16', key='wire_red', rough=.5)
    for a, b in (((-.19, .06), (-.11, .03)), ((0, .03), (.11, .03)), ((.11, .03), (.19, .06))):
        o.append(tube(wire, [(bx + a[0], a[1], .06), (bx + (a[0] + b[0]) / 2, a[1] + .06, .048), (bx + b[0], b[1], .06)], .0035, 6, smooth_path=6))
    # the horn
    hx = .26
    o.append(lathe(eb, [(0, 0), (.075, 0), (.08, .012), (.05, .03), (.03, .045), (.028, .075), (0, .075)], 28, hx, .03, 0))
    black = paint('#17161a', over='#8a6a3a', chips=.3, rough=.22, key='horn_paint')
    path = [(hx, .03, .07), (hx, .045, .15), (hx, .07, .24), (hx, .06, .32), (hx, .015, .355), (hx, -.04, .35)]
    o.append(tube(black, path, .02, 20, smooth_path=6, radii=[.016, .018, .022, .03, .042, .055], cap=False))
    bell = [(.055, 0), (.062, .03), (.078, .06), (.108, .088), (.14, .1), (.142, .104), (.134, .104), (.104, .094), (.072, .066), (.054, .03), (.046, 0)]
    hn = lathe(black, bell + [(0, -.008)], 36, smooth=60)  # the throat is closed
    hn.data.transform(Matrix.Translation((hx, -.036, .35)) @ Matrix.Rotation(math.radians(93), 4, 'X')); o.append(hn)
    o.append(move(ring(br, .141, 0, 0, .104, .0042, 'z', 40, 6), 0)); o[-1].data.transform(Matrix.Translation((hx, -.036, .35)) @ Matrix.Rotation(math.radians(93), 4, 'X'))
    o.append(ring(br, .022, hx, .037, .11, .007, 'z', 20, 8))
    o.append(tube(wire, [(hx - .06, .05, .01), (.14, .11, .006), (bx + .17, .105, .045)], .0035, 6, smooth_path=8))
    return o


def binoculars():
    """Field glasses lying on the table: two tapered barrels in black leather with brass rims and dark lenses, eyecups,
    a hinge bridge with its two knurled wheels, and a flat neck strap. Built at its final triangle count (no collapsing)."""
    br = brass(); lea = leather('#17120f', key='bino_lea', rough=.38, wear=.25, wear_color='#4a3a2e', bump=.5)
    blk = paint('#121214', over='#8a7048', chips=.25, rough=.28, key='bino_enamel'); glass = mat('bino_glass', '#1a2c34', rough=.03, metal=.6, grime=0, blotch=0)
    eb = mat('bino_eyecup', '#0e0c0c', rough=.45, grime=.3); o = []; z = .033
    for s in (-1, 1):
        x = s * .046
        # lathes run along y: h is measured from the objective (front, -y) to the eyepiece
        def along(m, prof, seg=16): o.append(lathe(m, prof, seg, x, -.068, z, axis='y', smooth=40))
        along(glass, [(0, .006), (.0255, .004)])
        along(br, [(.0255, .005), (.027, 0), (.031, 0), (.0325, .004), (.0325, .01)])
        along(blk, [(.0325, .01), (.033, .02), (.031, .022)])
        along(lea, [(.031, .022), (.028, .058), (.0245, .078)])
        along(br, [(.0245, .078), (.0262, .08), (.0262, .086), (.022, .088)])
        along(blk, [(.022, .088), (.018, .096), (.018, .108)])
        along(br, [(.018, .108), (.019, .11), (.019, .113), (.0165, .115)])
        along(eb, [(.0165, .115), (.0205, .122), (.0215, .132), (.019, .136), (.012, .132)])
        along(glass, [(.012, .132), (0, .133)])
        for y in (-.03, .024): o.append(box(blk, .03, .016, .012, s * .026, y, z + .006, bevel=.003))
    o.append(rod(blk, .0085, .1, 0, -.045, z + .016, axis='y', seg=14))
    for y, r, t in ((-.052, .011, .007), (.016, .017, .016)):
        o.append(rod(br, r, t, 0, y, z + .016, axis='y', seg=16, chamfer=.0016))
        for k in range(8): a = k * math.pi / 4; o.append(box(blk, .0022, t * .66, .0022, (r + .0002) * math.cos(a), y + t / 2, z + .016 + (r + .0002) * math.sin(a) - .0011))
    strap = leather('#6a3a1c', key='bino_strap', rough=.5)
    for s in (-1, 1): o.append(move(tube(br, [(.0042 * math.cos(a), 0, .0052 * math.sin(a)) for a in (i * math.pi / 4 for i in range(8))], .0012, 4, closed=True), s * .08, .005, z))
    o.append(tube(strap, [(-.083, .005, z), (-.103, .03, .012), (-.098, .075, .0035), (-.05, .112, .0035), (.02, .1, .0035), (.075, .122, .0035), (.108, .085, .0035), (.104, .032, .012), (.083, .005, z)], .0065, 4, smooth_path=4, flat=.3))
    return o


def hatbox_and_suitcase():
    """A stickered suitcase laid flat, a striped round hatbox on it with its strap."""
    case = B.ph_model('vintage_suitcase', pick=lambda n: '_01_' in n)
    case.data.transform(Matrix.Rotation(-math.pi / 2, 4, 'X')); B.ground(case)
    top = max(v.co.z for v in case.data.vertices); o = [case]; cx = -.08
    paper_ = mat('hat_paper', '#b9a67e', rough=.7, spots=.2, spot_color='#6a5434', spot_scale=16); stripe = mat('hat_stripe', '#2f4a44', rough=.7, spots=.15, spot_color='#6a5434')
    lea = leather('#5a3018', key='hat_strap', rough=.4); br = brass(); R, h = .19, .17
    o.append(lathe(paper_, [(0, 0), (R - .006, 0), (R, .008), (R, h - .012), (R - .004, h)], 40, cx, 0, top))
    o.append(lathe(paper_, [(R + .006, 0), (R + .008, .008), (R + .008, .044), (R - .004, .054), (0, .06)], 40, cx, 0, top + h - .01))
    for k in range(20):
        a = k * math.pi / 10
        o.append(move(box(stripe, .026, .002, h - .03, 0, -R - .0008, .012), cx, 0, top, rz=a))
    for z in (top + .006, top + h - .012): o.append(ring(lea, R + .001, cx, 0, z, .0055, 'z', 40, 6))
    o.append(ring(lea, R + .008, cx, 0, top + h + .034, .0055, 'z', 40, 6))
    o.append(tube(lea, [(cx - R - .012, 0, top + .01), (cx - R - .016, 0, top + h + .03), (cx - R * .6, 0, top + h + .062), (cx, 0, top + h + .056), (cx + R * .6, 0, top + h + .062), (cx + R + .016, 0, top + h + .03), (cx + R + .012, 0, top + .01)], .012, 8, smooth_path=4, flat=.3))
    o.append(tube(lea, [(cx - .06, 0, top + h + .06), (cx - .04, 0, top + h + .095), (cx + .04, 0, top + h + .095), (cx + .06, 0, top + h + .06)], .009, 8, smooth_path=5))
    for x in (cx - .06, cx + .06): o.append(ring(br, .011, x, 0, top + h + .062, .003, 'y', 14, 6))
    for s in (-1, 1): o.append(box(br, .008, .034, .03, cx + s * (R + .018), 0, top + h - .07, bevel=.002))
    return o


ITEMS = {
    'washstand': dict(build=washstand, label='Washstand', tris=3300, density=1.0, spots=[dict(verb='wash', at=[0, 0, .6], face=180)]),
    'humidor': dict(build=humidor, label='Cigar humidor', tris=1400, rays=True, density=1.7, solid=False, spots=[dict(verb='open', at=[0, 0, .5], face=180)]),
    'sword_stand': dict(build=sword_stand, label='Sabre on its stand', tris=2000, density=1.5, solid=False, spots=[dict(verb='take', at=[0, 0, .5], face=180)]),
    'radio_set': dict(build=radio_set, label='Valve wireless and horn', tris=3100, density=1.3, solid=False, spots=[dict(verb='use', at=[0, 0, .5], face=180)]),
    'binoculars': dict(build=binoculars, label='Field glasses', tris=2500, density=1.3, solid=False, spots=[dict(verb='take', at=[0, 0, .4], face=180)]),
    'hatbox_and_suitcase': dict(build=hatbox_and_suitcase, label='Suitcase and hatbox', tris=2000, density=1.0, spots=[dict(verb='open', at=[0, 0, .65], face=180)]),
}
